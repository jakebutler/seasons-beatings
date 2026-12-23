/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  HOLD_MS,
  NO_CUES,
  StageDirector,
  classifyFeedEvent,
  cuesAfter,
  jobKindIndex,
  latestImpact,
  type DirectorClock,
} from "@/src/ui/stageDirector";
import type { CampaignJob } from "@/src/ui/types";
import { ev } from "./fixtures";

/** The data convex/evidence.ts writes on `evidence.written`. */
const OBSERVED = { status: "observed", facts: {} };
const MISSING = { status: "missing", facts: {} };

function job(jobId: string, kind: string): CampaignJob {
  return { jobId, roundKey: "r", kind, status: "done", attempts: 1 };
}

/** A clock the test advances by hand. */
function fakeClock() {
  let now = 0;
  let pending: { at: number; fn: () => void; id: number }[] = [];
  let id = 0;
  const clock: DirectorClock = {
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
    pendingCount: () => pending.length,
  };
}

describe("classifyFeedEvent", () => {
  const kinds = jobKindIndex([
    job("jab-1", "jab"),
    job("twin-1", "twin"),
    job("entrance-1", "entrance"),
  ]);

  it("a completed step that reports hits is an impact", () => {
    expect(
      classifyFeedEvent(
        ev(5, 1, "step.completed", { step: "r1-a1-wind-up", data: { hits: 1 } }),
        kinds,
      ),
    ).toEqual({ type: "impact", seq: 5, round: 1 });
  });

  it("a completed step without hits is nothing on a first attempt", () => {
    expect(classifyFeedEvent(ev(5, 1, "step.completed"), kinds)).toBeNull();
    expect(
      classifyFeedEvent(ev(5, 1, "step.completed", { attempt: 1 }), kinds),
    ).toBeNull();
  });

  it("a step that completed on a later attempt is a retry, with the event's attempt", () => {
    expect(
      classifyFeedEvent(ev(6, 1, "step.completed", { attempt: 2 }), kinds),
    ).toMatchObject({ type: "retry", seq: 6, round: 1, attempt: 2, failed: false });
  });

  it("a tripped fault is a failed attempt, numbered by the event", () => {
    expect(
      classifyFeedEvent(
        ev(7, 1, "fault.tripped", { data: { executionAttempt: 1 } }),
        kinds,
      ),
    ).toMatchObject({ type: "retry", seq: 7, round: 1, attempt: 1, failed: true });
  });

  it("a failed step alone is never shown as a retry", () => {
    expect(
      classifyFeedEvent(ev(8, 2, "step.failed", { attempt: 1 }), kinds),
    ).toBeNull();
  });

  it("jabs land when they start; lane jobs land when they finish done", () => {
    expect(
      classifyFeedEvent(ev(9, 7, "job.started", { data: { jobId: "jab-1" } }), kinds),
    ).toEqual({ type: "impact", seq: 9, round: 7, jobId: "jab-1" });
    expect(
      classifyFeedEvent(
        ev(10, 6, "job.finished", { data: { jobId: "twin-1", status: "done" } }),
        kinds,
      ),
    ).toEqual({ type: "impact", seq: 10, round: 6, jobId: "twin-1" });
    expect(
      classifyFeedEvent(
        ev(11, 6, "job.finished", {
          data: { jobId: "twin-1", status: "cancelled" },
        }),
        kinds,
      ),
    ).toBeNull();
    expect(
      classifyFeedEvent(
        ev(12, 12, "job.finished", {
          data: { jobId: "entrance-1", status: "done" },
        }),
        kinds,
      ),
    ).toBeNull();
  });

  it.each([
    ["mike", "done", "impact"], ["blocker", "done", null], ["courtier", "done", null],
    ["mike", "failed", null], ["mike", "cancelled", null],
  ])("entrance finish for %s (%s) raises %s", (role, status, cue) => {
    const event = ev(16, 10, "job.finished", { data: {
      jobId: `fixture:r10:a1:${role}`, kind: "entrance", role, status, endedAt: 1420, attempts: 1,
    } });
    expect(classifyFeedEvent(event, kinds)?.type ?? null).toBe(cue);
  });

  it("hits Mike on the resolved wrong choice", () => {
    const event = ev(15, 4, "step.failed", { step: "r4-a1-resolve", roundAttempt: 1,
      data: { choice: "dodge", correct: false, wokeBy: "ledger" },
    });
    expect(classifyFeedEvent(event, kinds)).toEqual({ type: "mike-hit", seq: 15, round: 4 });
  });

  it("a job with an unknown kind never becomes a punch", () => {
    expect(
      classifyFeedEvent(
        ev(13, 6, "job.finished", { data: { jobId: "nope", status: "done" } }),
        kinds,
      ),
    ).toBeNull();
  });

  it("a job started again is a retry numbered by the event", () => {
    expect(
      classifyFeedEvent(
        ev(14, 6, "job.started", { data: { jobId: "twin-1", attempts: 3 } }),
        kinds,
      ),
    ).toMatchObject({ type: "retry", seq: 14, round: 6, attempt: 3, failed: false });
  });

  it("the opponent's haymaker landing hits Mike", () => {
    expect(classifyFeedEvent(ev(15, 5, "windup.landed"), kinds)).toEqual({
      type: "mike-hit",
      seq: 15,
      round: 5,
    });
  });

  it("evidence clears rounds 1 to 11 only; the hug is its own cue", () => {
    expect(
      classifyFeedEvent(
        ev(16, 3, "evidence.written", { data: OBSERVED }),
        kinds,
      ),
    ).toEqual({ type: "cleared", seq: 16, round: 3 });
    expect(
      classifyFeedEvent(
        ev(17, 12, "evidence.written", { data: OBSERVED }),
        kinds,
      ),
    ).toBeNull();
    expect(classifyFeedEvent(ev(18, 12, "hug.committed"), kinds)).toEqual({
      type: "hug",
      seq: 18,
      round: 12,
    });
  });

  it("evidence written as missing never clears a round", () => {
    expect(
      classifyFeedEvent(ev(19, 4, "evidence.written", { data: MISSING }), kinds),
    ).toBeNull();
    // No status at all is not an observation either.
    expect(classifyFeedEvent(ev(20, 4, "evidence.written"), kinds)).toBeNull();
  });

  it("a retry cue names the step from the event", () => {
    expect(
      classifyFeedEvent(
        ev(21, 3, "fault.tripped", {
          step: "consult-playbook",
          data: { executionAttempt: 2 },
        }),
        kinds,
      ),
    ).toEqual({
      type: "retry",
      seq: 21,
      round: 3,
      attempt: 2,
      failed: true,
      step: "consult-playbook",
    });
  });
});

describe("the round card", () => {
  it("opens with a round's first bell and not with a replayed attempt", () => {
    const kinds = new Map<string, string>();
    expect(
      classifyFeedEvent(ev(4, 3, "round.begun", { data: { attempt: 1 } }), kinds),
    ).toEqual({ type: "intro", seq: 4, round: 3 });
    expect(
      classifyFeedEvent(ev(9, 4, "round.begun", { data: { attempt: 2 } }), kinds),
    ).toBeNull();
  });
});

describe("cuesAfter / latestImpact", () => {
  const feed = [
    ev(3, 1, "step.completed", { data: { hits: 1 } }),
    ev(1, 1, "round.begun"),
    ev(2, 1, "fault.tripped", { data: { executionAttempt: 1 } }),
    ev(4, 1, "step.completed", { data: { hits: 1 } }),
  ];

  it("returns cues newer than the cursor, oldest first", () => {
    expect(cuesAfter(feed, undefined, 0).map((c) => [c.type, c.seq])).toEqual([
      ["intro", 1],
      ["retry", 2],
      ["impact", 3],
      ["impact", 4],
    ]);
    expect(cuesAfter(feed, undefined, 3).map((c) => c.seq)).toEqual([4]);
    expect(cuesAfter(feed, undefined, 4)).toEqual([]);
  });

  it("latestImpact is the newest landed punch after the cursor, or null", () => {
    expect(latestImpact(feed, undefined, 0)?.seq).toBe(4);
    expect(latestImpact(feed, undefined, 3)?.seq).toBe(4);
    expect(latestImpact(feed, undefined, 4)).toBeNull();
    expect(latestImpact([ev(1, 1, "round.begun")], undefined, 0)).toBeNull();
  });
});

describe("StageDirector", () => {
  it("does not animate events that were already in the feed at load", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    d.ingest({
      round: 12,
      feed: [
        ev(1, 1, "step.completed", { data: { hits: 1 } }),
        ev(2, 1, "evidence.written", { data: OBSERVED }),
        ev(3, 12, "hug.committed"),
      ],
    });
    expect(d.getSnapshot()).toBe(NO_CUES);
    expect(t.pendingCount()).toBe(0);
  });

  it("an impact that arrives later shows, then expires on the clock", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 1, "round.begun")];
    d.ingest({ round: 1, feed });
    feed.push(ev(2, 1, "step.completed", { data: { hits: 1 } }));
    d.ingest({ round: 1, feed });
    expect(d.getSnapshot().impact).toEqual({ seq: 2 });
    t.advance(HOLD_MS.impact - 1);
    expect(d.getSnapshot().impact).toEqual({ seq: 2 });
    t.advance(1);
    expect(d.getSnapshot().impact).toBeNull();
    expect(t.pendingCount()).toBe(0);
  });

  it("re-triggers on a second hit by keying on seq, and notifies each time", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    let calls = 0;
    d.subscribe(() => {
      calls += 1;
    });
    const feed = [ev(1, 7, "round.begun")];
    const jobs = [job("a", "jab"), job("b", "jab")];
    d.ingest({ round: 7, feed, jobs });
    feed.push(ev(2, 7, "job.started", { data: { jobId: "a" } }));
    d.ingest({ round: 7, feed, jobs });
    t.advance(100);
    feed.push(ev(3, 7, "job.started", { data: { jobId: "b" } }));
    d.ingest({ round: 7, feed, jobs });
    expect(d.getSnapshot().impact).toEqual({ seq: 3, jobId: "b" });
    expect(calls).toBe(2);
    // The second hit gets its own full hold.
    t.advance(HOLD_MS.impact - 1);
    expect(d.getSnapshot().impact).toEqual({ seq: 3, jobId: "b" });
    t.advance(1);
    expect(d.getSnapshot().impact).toBeNull();
  });

  it("the same feed ingested twice changes nothing", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 1, "round.begun")];
    d.ingest({ round: 1, feed });
    feed.push(ev(2, 1, "step.completed", { data: { hits: 1 } }));
    d.ingest({ round: 1, feed });
    const snap = d.getSnapshot();
    d.ingest({ round: 1, feed: [...feed] });
    expect(d.getSnapshot()).toBe(snap);
  });

  it("shows the retry chip with the attempt from the event and outlasts the impact", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 1, "round.begun")];
    d.ingest({ round: 1, feed });
    feed.push(
      ev(2, 1, "step.completed", { data: { hits: 1 } }),
      ev(3, 1, "fault.tripped", { data: { executionAttempt: 1 } }),
    );
    d.ingest({ round: 1, feed });
    expect(d.getSnapshot().retry).toMatchObject({
      seq: 3,
      round: 1,
      attempt: 1,
      failed: true,
    });
    t.advance(HOLD_MS.impact);
    expect(d.getSnapshot().impact).toBeNull();
    expect(d.getSnapshot().retry).not.toBeNull();
    t.advance(HOLD_MS.retry);
    expect(d.getSnapshot()).toEqual(NO_CUES);
  });

  it("ignores impacts and retries from a round that is not the current one", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 3, "round.begun")];
    d.ingest({ round: 3, feed });
    feed.push(
      ev(2, 2, "step.completed", { data: { hits: 1 } }),
      ev(3, 2, "fault.tripped"),
    );
    d.ingest({ round: 3, feed });
    expect(d.getSnapshot()).toBe(NO_CUES);
  });

  it("holds the K.O. when evidence lands, even if the round already advanced", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 1, "round.begun")];
    d.ingest({ round: 1, feed });
    feed.push(
      ev(2, 1, "evidence.written", { data: OBSERVED }),
      ev(3, 2, "round.begun"),
    );
    d.ingest({ round: 2, feed });
    expect(d.getSnapshot().cleared).toEqual({ seq: 2, round: 1 });
    t.advance(HOLD_MS.cleared);
    expect(d.getSnapshot().cleared).toBeNull();
  });

  it("a round that timed out (evidence missing) shows no K.O.", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 4, "round.begun")];
    d.ingest({ round: 4, feed });
    feed.push(ev(2, 4, "evidence.written", { data: MISSING }));
    d.ingest({ round: 4, feed });
    expect(d.getSnapshot()).toBe(NO_CUES);
    expect(t.pendingCount()).toBe(0);
  });

  it("the retry chip does not outlive its round or a cleared round", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 3, "round.begun")];
    d.ingest({ round: 3, feed });
    feed.push(ev(2, 3, "fault.tripped", { data: { executionAttempt: 2 } }));
    d.ingest({ round: 3, feed });
    expect(d.getSnapshot().retry).not.toBeNull();
    feed.push(ev(3, 3, "evidence.written", { data: OBSERVED }));
    d.ingest({ round: 3, feed });
    expect(d.getSnapshot().retry).toBeNull();

    // Without evidence in between, a round change alone also drops it.
    feed.push(ev(4, 4, "round.begun"));
    d.ingest({ round: 4, feed });
    feed.push(ev(5, 4, "fault.tripped", { data: { executionAttempt: 1 } }));
    d.ingest({ round: 4, feed });
    expect(d.getSnapshot().retry?.round).toBe(4);
    feed.push(ev(6, 5, "round.begun"));
    d.ingest({ round: 5, feed });
    expect(d.getSnapshot().retry).toBeNull();
  });

  it("a punch in the next round ends the K.O. hold early", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 1, "round.begun")];
    d.ingest({ round: 1, feed });
    feed.push(ev(2, 1, "evidence.written", { data: OBSERVED }));
    d.ingest({ round: 2, feed });
    feed.push(ev(3, 2, "step.completed", { data: { hits: 2 } }));
    d.ingest({ round: 2, feed });
    expect(d.getSnapshot().cleared).toBeNull();
    expect(d.getSnapshot().impact).toEqual({ seq: 3 });
  });

  it("skipping ahead does not K.O. rounds that are long gone", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 1, "round.begun")];
    d.ingest({ round: 1, feed });
    feed.push(
      ev(2, 1, "evidence.written", { data: OBSERVED }),
      ev(3, 2, "evidence.written", { data: OBSERVED }),
      ev(4, 9, "round.begun"),
    );
    d.ingest({ round: 9, feed });
    expect(d.getSnapshot().cleared).toBeNull();
  });

  it("a hug that arrives live is fresh and clears the other cues", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 12, "round.begun")];
    d.ingest({ round: 12, feed });
    feed.push(ev(2, 12, "hug.committed"));
    d.ingest({ round: 12, feed });
    expect(d.getSnapshot().hugFresh).toBe(true);
    expect(d.getSnapshot().impact).toBeNull();
  });

  it("a feed that goes backwards (replay restarted) resets to a new baseline", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const full = [
      ev(1, 1, "round.begun"),
      ev(2, 1, "step.completed", { data: { hits: 1 } }),
      ev(3, 12, "hug.committed"),
    ];
    d.ingest({ round: 1, feed: full.slice(0, 1) });
    d.ingest({ round: 12, feed: full });
    expect(d.getSnapshot().hugFresh).toBe(true);
    d.ingest({ round: 1, feed: full.slice(0, 1) });
    expect(d.getSnapshot()).toBe(NO_CUES);
    // Playing forward again animates again: these are stored events replayed.
    d.ingest({ round: 1, feed: full.slice(0, 2) });
    expect(d.getSnapshot().impact).toEqual({ seq: 2 });
  });

  it("dispose cancels the pending timer", () => {
    const t = fakeClock();
    const d = new StageDirector(t.clock);
    const feed = [ev(1, 1, "round.begun")];
    d.ingest({ round: 1, feed });
    feed.push(ev(2, 1, "step.completed", { data: { hits: 1 } }));
    d.ingest({ round: 1, feed });
    expect(t.pendingCount()).toBe(1);
    d.dispose();
    expect(t.pendingCount()).toBe(0);
  });
});

describe("event-first job classification", () => {
  it("classifies new events without a job lookup and prefers the event over stale lookup data", () => {
    const kinds = new Map([["jab-1", "haymaker"]]);
    const e = ev(1, 7, "job.started", { data: { jobId: "jab-1", kind: "jab" } });
    expect(classifyFeedEvent(e, new Map())).toMatchObject({ type: "impact", jobId: "jab-1" });
    expect(classifyFeedEvent(e, kinds)?.type).toBe("impact");
    expect(classifyFeedEvent(ev(2, 6, "job.finished", { data: { jobId: "twin-1", kind: "twin", status: "done" } }), new Map())?.type).toBe("impact");
  });
  it("falls back to the job ledger for historical events", () => {
    expect(classifyFeedEvent(ev(1, 7, "job.started", { data: { jobId: "jab-1" } }), new Map([["jab-1", "jab"]]))?.type).toBe("impact");
  });
  it("clears only on the repaired observation after a missing attempt", () => {
    const feed = [ev(1, 7, "evidence.written", { data: MISSING }), ev(2, 7, "evidence.written", { data: OBSERVED })];
    expect(cuesAfter(feed, undefined, 0)).toEqual([{ type: "cleared", seq: 2, round: 7 }]);
  });
});
