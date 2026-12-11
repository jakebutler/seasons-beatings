/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  liveControlSeq,
  metersFromFeed,
  presentView,
  sliceView,
  urgentControlSeq,
} from "@/src/ui/sliceView";
import { ev, makeView } from "./fixtures";

const observed = (primitive: number) => ({
  primitive,
  status: "observed" as const,
  facts: {},
  runIds: [],
});
const evidence = (seq: number, round: number) =>
  ev(seq, round, "evidence.written", { data: { status: "observed", facts: {} } });

describe("presentView", () => {
  it("is the live view itself when nothing is held back", () => {
    const view = makeView({ feed: [ev(1, 1, "round.begun"), evidence(2, 1)] });
    expect(presentView(view, 2)).toBe(view);
    expect(presentView(view, Number.POSITIVE_INFINITY)).toBe(view);
  });

  it("holds back the feed, the evidence and the round that the screen has not reached", () => {
    const view = makeView({
      round: 2,
      opponent: { id: "cole-hardstop", name: "Cole Hardstop", health: 92 },
      feed: [
        ev(1, 1, "round.begun", { data: { attempt: 1 } }),
        evidence(2, 1),
        ev(3, 1, "bell.opened", { data: { forRound: 2 } }),
        ev(4, 2, "round.begun", { data: { attempt: 1 } }),
      ],
      evidence: [observed(1)],
    });
    const shown = presentView(view, 1);
    expect(shown.feed.map((e) => e.seq)).toEqual([1]);
    expect(shown.evidence).toEqual([]);
    expect(shown.round).toBe(1);
    expect(shown.opponent.id).toBe("frank-n-checkpoint");
    expect(shown.status).toBe("active");

    // The bell is filed under the round just fought, so the corner still
    // shows that round.
    const corner = presentView(view, 3);
    expect(corner.round).toBe(1);
    expect(corner.evidence).toEqual([observed(1)]);
  });

  it("shows a round's evidence as it stood on screen, not as a later replay repaired it", () => {
    const repaired = {
      primitive: 7,
      status: "observed" as const,
      facts: { gaps: [1050, 1050] },
      runIds: ["second-a", "second-b"],
    };
    const view = makeView({
      round: 8,
      feed: [
        ev(1, 7, "round.begun", { data: { attempt: 1 } }),
        ev(2, 7, "evidence.written", {
          data: { status: "missing", facts: { gaps: [250] }, runIds: ["first"] },
        }),
        ev(3, 7, "round.begun", { data: { attempt: 2 } }),
        ev(4, 7, "evidence.written", {
          data: { status: "observed", facts: repaired.facts, runIds: repaired.runIds },
        }),
        ev(5, 8, "round.begun", { data: { attempt: 1 } }),
      ],
      evidence: [repaired],
    });
    expect(presentView(view, 1).evidence).toEqual([]);
    expect(presentView(view, 3).evidence).toEqual([
      { primitive: 7, status: "missing", facts: { gaps: [250] }, runIds: ["first"] },
    ]);
    expect(presentView(view, 4).evidence).toEqual([repaired]);
  });

  it("uses the stored row for an evidence event written before events carried their status", () => {
    const row = { primitive: 1, status: "observed" as const, facts: { runs: 2 }, runIds: ["a"] };
    const view = makeView({
      feed: [ev(1, 1, "evidence.written"), ev(2, 1, "bell.opened")],
      evidence: [row],
    });
    expect(presentView(view, 1).evidence).toEqual([row]);
  });

  it("shows the meters stored on the newest event on screen, zero included", () => {
    const view = makeView({
      round: 7,
      spirit: 80,
      opponent: { id: "turbo-dasher", name: "Turbo Dasher", health: 100 },
      feed: [
        ev(1, 6, "round.begun", { data: { attempt: 1 }, health: 100, spirit: 100 }),
        ev(2, 6, "job.finished", { data: { kind: "twin", status: "done" }, health: 84, spirit: 100 }),
        ev(3, 6, "evidence.written", { data: { status: "observed", facts: {} }, health: 0, spirit: 100 }),
        ev(4, 6, "bell.opened", { data: { forRound: 7 }, health: 0, spirit: 100 }),
        ev(5, 7, "round.begun", { data: { attempt: 1 }, health: 100, spirit: 80 }),
      ],
      evidence: [observed(6)],
    });
    const hit = presentView(view, 2);
    expect(hit.opponent).toMatchObject({ id: "mutex-twins", health: 84 });
    expect(hit.spirit).toBe(100);
    expect(presentView(view, 4).opponent.health).toBe(0);
    expect(metersFromFeed(view.feed.slice(0, 3))).toEqual({ health: 0, spirit: 100 });
  });

  it("keeps the live spirit for a fight stored before events carried meters", () => {
    const view = makeView({
      round: 2,
      spirit: 100,
      feed: [ev(1, 1, "round.begun"), ev(2, 1, "bell.opened"), ev(3, 2, "round.begun")],
    });
    expect(metersFromFeed(view.feed)).toBeNull();
    expect(presentView(view, 1).spirit).toBe(100);
    expect(presentView(view, 1).opponent.health).toBe(view.opponent.health);
  });

  it("keeps the player's control live once the event that opened it is on screen", () => {
    const control = { type: "prompt" as const, options: [], enabledAt: 0 };
    const view = makeView({
      round: 2,
      control,
      feed: [
        ev(1, 2, "round.begun", { data: { attempt: 1 }, roundAttempt: 1 }),
        ev(2, 2, "prompt.opened", { roundAttempt: 1 }),
        ev(3, 2, "input.accepted"),
      ],
    });
    expect(presentView(view, 1).control).toEqual({ type: "watch" });
    expect(presentView(view, 2).control).toBe(control);
  });

  it("does not show the receipt before the ending has been on screen", () => {
    const view = makeView({
      status: "completed",
      round: 12,
      feed: [ev(1, 12, "round.begun"), ev(2, 12, "hug.committed")],
      finale: { variant: "warm", pepTalk: "You've got this." },
    });
    expect(presentView(view, 1).status).toBe("active");
    expect(presentView(view, 1).finale).toBeUndefined();
    expect(presentView(view, 2)).toBe(view);
  });

  it("leaves an abandoned campaign alone", () => {
    const view = makeView({
      status: "abandoned",
      feed: [ev(1, 1, "round.begun"), ev(2, 1, "campaign.abandoned")],
    });
    expect(presentView(view, 1)).toBe(view);
  });
});

describe("sliceView", () => {
  it("shows the pep talk from the stored event that chose it, without the verdict", () => {
    const full = makeView({
      status: "completed",
      round: 12,
      finale: { variant: "classic", pepTalk: "Go.", reaction: "loved" },
      feed: [ev(1, 12, "round.begun"), ev(2, 12, "pep.talk"), ev(3, 12, "hug.committed")],
    });
    expect(sliceView(full, full.feed.slice(0, 1), 0).finale).toBeUndefined();
    expect(sliceView(full, full.feed.slice(0, 2), 0).finale).toEqual({
      variant: "classic",
      pepTalk: "Go.",
    });
    expect(sliceView(full, full.feed, 0).finale).toBe(full.finale);
  });

  it("reads the round attempt from the newest round.begun on screen", () => {
    const full = makeView({
      round: 4,
      attempt: 3,
      feed: [
        ev(1, 4, "round.begun", { data: { attempt: 1 } }),
        ev(2, 4, "round.begun", { data: { attempt: 2 } }),
        ev(3, 4, "round.begun", { data: { attempt: 3 } }),
      ],
    });
    const second = sliceView(full, full.feed.slice(0, 2), 0);
    expect(second.attempt).toBe(2);
    expect(second.mercy).toBe(false);
    expect(sliceView(full, full.feed, 0).mercy).toBe(true);
  });
});

describe("liveControlSeq and urgentControlSeq", () => {
  const feed = [
    ev(1, 7, "round.begun", { roundAttempt: 1 }),
    ev(2, 7, "window.opened", { roundAttempt: 1 }),
  ];

  it("finds the event that opened the live control", () => {
    const mash = makeView({
      round: 7,
      feed,
      control: { type: "mash", kind: "jab", accepted: 0, cap: 6 },
    });
    expect(liveControlSeq(mash)).toBe(2);
    expect(urgentControlSeq(mash)).toBe(2);
  });

  it("treats only clocked controls as urgent: a prompt waits its turn", () => {
    const prompt = makeView({
      round: 2,
      feed: [ev(1, 2, "round.begun"), ev(2, 2, "prompt.opened")],
      control: { type: "prompt", options: [], enabledAt: 0 },
    });
    expect(liveControlSeq(prompt)).toBe(2);
    expect(urgentControlSeq(prompt)).toBeNull();
    expect(urgentControlSeq(makeView({ feed }))).toBeNull();
  });

  it("ignores an opener from an earlier attempt of the round", () => {
    const view = makeView({
      round: 7,
      attempt: 2,
      feed,
      control: { type: "mash", kind: "jab", accepted: 0, cap: 6 },
    });
    expect(liveControlSeq(view)).toBeNull();
  });
});
