/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  FeedPacer,
  SEEK_THRESHOLD,
  catchUpFactor,
  dwellMs,
  type PacerClock,
} from "@/src/ui/pacing";
import type { RuntimeFeedEvent } from "@/src/ui/types";
import { ev } from "./fixtures";

const NO_JOBS = new Map<string, string>();

/** A clock the test advances by hand. */
function fakeClock() {
  let now = 0;
  let pending: { at: number; fn: () => void; id: number }[] = [];
  let id = 0;
  const clock: PacerClock = {
    now: () => now,
    setTimeout: (fn, ms) => {
      id += 1;
      pending.push({ at: now + ms, fn, id });
      return id;
    },
    clearTimeout: (h) => {
      pending = pending.filter((p) => p.id !== h);
    },
  };
  return {
    clock,
    advance(ms: number) {
      const target = now + ms;
      for (;;) {
        const due = pending
          .filter((p) => p.at <= target)
          .sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        pending = pending.filter((p) => p !== due);
        now = due.at;
        due.fn();
      }
      now = target;
    },
  };
}

const fault = (seq: number) =>
  ev(seq, 1, "fault.tripped", { step: "follow-through", data: { executionAttempt: 1 } });
const evidence = (seq: number, round = 1) =>
  ev(seq, round, "evidence.written", { data: { status: "observed", facts: {} } });

describe("dwellMs", () => {
  it("gives a failed attempt and a cleared round time to be read", () => {
    expect(dwellMs(fault(1), NO_JOBS)).toBeGreaterThanOrEqual(1500);
    expect(dwellMs(evidence(2), NO_JOBS)).toBeGreaterThanOrEqual(1500);
    expect(dwellMs(ev(3, 1, "round.begun"), NO_JOBS)).toBeGreaterThanOrEqual(1500);
  });

  it("does not hold anything back behind an event that waits for the player", () => {
    for (const kind of ["bell.opened", "prompt.opened", "window.opened", "windup.opened"]) {
      expect(dwellMs(ev(1, 1, kind), NO_JOBS)).toBe(0);
    }
  });

  it("keeps bookkeeping events short", () => {
    expect(dwellMs(ev(1, 1, "job.created"), NO_JOBS)).toBeLessThan(200);
    expect(dwellMs(ev(1, 1, "input.accepted"), NO_JOBS)).toBeLessThan(200);
  });
});

describe("catchUpFactor", () => {
  it("plays a long queue faster", () => {
    expect(catchUpFactor(0)).toBe(1);
    expect(catchUpFactor(8)).toBe(1);
    expect(catchUpFactor(9)).toBe(0.5);
    expect(catchUpFactor(30)).toBe(0.25);
  });
});

describe("FeedPacer", () => {
  it("shows everything until it has seen a feed, then treats that feed as history", () => {
    const { clock } = fakeClock();
    const pacer = new FeedPacer(clock);
    expect(pacer.getSnapshot()).toBe(Number.POSITIVE_INFINITY);
    pacer.ingest({ feed: [ev(1, 1, "round.begun"), fault(2), evidence(3)] });
    expect(pacer.getSnapshot()).toBe(3);
  });

  it("releases new events one at a time, in order, each after the last one's dwell", () => {
    const { clock, advance } = fakeClock();
    const pacer = new FeedPacer(clock);
    const base = [ev(1, 1, "bell.opened")];
    pacer.ingest({ feed: base });

    const begun = ev(2, 1, "round.begun");
    const failed = fault(3);
    const done = evidence(4);
    const feed: RuntimeFeedEvent[] = [...base, begun, failed, done];
    const seen: number[] = [];
    pacer.subscribe(() => seen.push(pacer.getSnapshot()));
    pacer.ingest({ feed });

    // The first new event is on screen at once; the rest wait their turn.
    expect(pacer.getSnapshot()).toBe(2);
    advance(dwellMs(begun, NO_JOBS) - 1);
    expect(pacer.getSnapshot()).toBe(2);
    advance(1);
    expect(pacer.getSnapshot()).toBe(3);
    advance(dwellMs(failed, NO_JOBS) - 1);
    expect(pacer.getSnapshot()).toBe(3);
    advance(1);
    expect(pacer.getSnapshot()).toBe(4);
    expect(seen).toEqual([2, 3, 4]);
  });

  it("keeps its place when the same feed arrives again mid-wait", () => {
    const { clock, advance } = fakeClock();
    const pacer = new FeedPacer(clock);
    pacer.ingest({ feed: [] });
    const feed = [ev(1, 1, "round.begun"), fault(2)];
    pacer.ingest({ feed });
    advance(500);
    pacer.ingest({ feed: [...feed] });
    expect(pacer.getSnapshot()).toBe(1);
    advance(dwellMs(feed[0]!, NO_JOBS) - 500);
    expect(pacer.getSnapshot()).toBe(2);
  });

  it("jumps straight to the event that opened a control on the workflow's clock", () => {
    const { clock } = fakeClock();
    const pacer = new FeedPacer(clock);
    pacer.ingest({ feed: [] });
    const feed = [
      ev(1, 5, "round.begun"),
      ev(2, 5, "windup.opened"),
      ev(3, 5, "step.completed"),
    ];
    pacer.ingest({ feed, urgentSeq: 2 });
    // The alarm is on screen now; the later event still waits.
    expect(pacer.getSnapshot()).toBeGreaterThanOrEqual(2);
  });

  it("shows a whole jump at once: a replay seek is not replayed beat by beat", () => {
    const { clock } = fakeClock();
    const pacer = new FeedPacer(clock);
    pacer.ingest({ feed: [] });
    const feed = Array.from({ length: SEEK_THRESHOLD + 1 }, (_, i) =>
      ev(i + 1, 1, "job.created"),
    );
    pacer.ingest({ feed });
    expect(pacer.getSnapshot()).toBe(SEEK_THRESHOLD + 1);
  });

  it("starts over when the feed goes backwards (a replay restarted)", () => {
    const { clock } = fakeClock();
    const pacer = new FeedPacer(clock);
    pacer.ingest({ feed: [ev(1, 1, "a"), ev(2, 1, "b"), ev(3, 1, "c")] });
    pacer.ingest({ feed: [ev(1, 1, "a")] });
    expect(pacer.getSnapshot()).toBe(1);
  });

  it("halves the wait at double speed and shows everything when switched off", () => {
    const { clock, advance } = fakeClock();
    const pacer = new FeedPacer(clock);
    pacer.ingest({ feed: [] });
    const begun = ev(1, 1, "round.begun");
    const feed = [begun, fault(2), evidence(3)];
    pacer.ingest({ feed, speed: 2 });
    advance(dwellMs(begun, NO_JOBS) / 2);
    expect(pacer.getSnapshot()).toBe(2);
    pacer.ingest({ feed, enabled: false });
    expect(pacer.getSnapshot()).toBe(3);
  });

  it("never shows a seq that is not in the feed", () => {
    const { clock, advance } = fakeClock();
    const pacer = new FeedPacer(clock);
    pacer.ingest({ feed: [] });
    const feed = [ev(4, 1, "round.begun"), fault(9), evidence(12)];
    const seen: number[] = [];
    pacer.subscribe(() => seen.push(pacer.getSnapshot()));
    pacer.ingest({ feed });
    advance(60_000);
    expect(seen).toEqual([4, 9, 12]);
  });
});
