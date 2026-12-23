/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { MIKE_ID, resolveSprite } from "@/src/ui/fightersManifest";
import { NO_CUES, type StageCues } from "@/src/ui/stageDirector";
import {
  hugCommitted,
  receiptIsReady,
  roundIsCleared,
  stageScene,
} from "@/src/ui/stageScene";
import { ev, makeView } from "./fixtures";

const cues = (over: Partial<StageCues>): StageCues => ({ ...NO_CUES, ...over });

describe("stageScene", () => {
  it("is two idle fighters when nothing is happening", () => {
    const s = stageScene(makeView(), NO_CUES, false);
    expect(s).toMatchObject({
      mode: "fight",
      mike: "idle",
      opponent: { id: "frank-n-checkpoint", pose: "idle" },
      round: 1,
      finish: null,
    });
  });

  it("an impact cue puts Mike in attack and the opponent in hit", () => {
    const s = stageScene(makeView(), cues({ impact: { seq: 4 } }), false);
    expect(s.mike).toBe("attack");
    expect(s.opponent.pose).toBe("hit");
    expect(s.finish).toBeNull();
  });

  it("the opponent's landed attack puts Mike in hit", () => {
    const s = stageScene(makeView(), cues({ mikeHit: { seq: 4 } }), false);
    expect(s.mike).toBe("hit");
    expect(s.opponent.pose).toBe("attack");
  });

  it("winds up only while the campaign is active and something is charging", () => {
    expect(stageScene(makeView(), NO_CUES, true).mike).toBe("windup");
    expect(
      stageScene(
        makeView({ control: { type: "cancel", landsAt: 5 } }),
        NO_CUES,
        false,
      ).mike,
    ).toBe("windup");
    expect(
      stageScene(makeView({ status: "abandoned" }), NO_CUES, true).mike,
    ).toBe("idle");
  });

  it("a cleared cue keeps the outgoing opponent on stage, defeated", () => {
    const view = makeView({
      round: 2,
      opponent: { id: "cole-hardstop", name: "Cole Hardstop", health: 92 },
    });
    const s = stageScene(view, cues({ cleared: { seq: 9, round: 1 } }), false);
    expect(s.opponent).toEqual({
      id: "frank-n-checkpoint",
      name: "Frank N. Checkpoint",
      pose: "defeated",
    });
    expect(s.round).toBe(1);
    expect(s.finish?.kind).toBe("ko");
    expect(s.mike).toBe("idle");

  });

  it("keeps a cleared opponent down while the workflow waits for the bell", () => {
    const observed = { primitive: 1, status: "observed" as const, facts: {}, runIds: [] };
    const view = makeView({
      evidence: [observed],
      feed: [
        ev(1, 1, "step.completed", { data: { hits: 1 } }),
        ev(2, 1, "evidence.written", { data: { status: "observed" } }),
        ev(3, 1, "bell.opened", { data: { forRound: 2 } }),
      ],
    });
    // No cue: the page was reloaded mid-corner, or the cue's time ran out.
    const s = stageScene(view, NO_CUES, false);
    expect(s.opponent.pose).toBe("defeated");
    expect(s.opponent.id).toBe("frank-n-checkpoint");
    expect(s.finish?.kind).toBe("ko");
    expect(roundIsCleared(view)).toBe(true);

    // Evidence that was not observed is not a knockout.
    const missing = makeView({
      evidence: [{ ...observed, status: "missing" }],
    });
    expect(stageScene(missing, NO_CUES, false).opponent.pose).toBe("idle");
    // Round 12 ends in the hug, never in a knockout.
    const last = makeView({ round: 12, evidence: [{ ...observed, primitive: 12 }] });
    expect(roundIsCleared(last)).toBe(false);
  });

  it.each([[2, "contained"], [3, "cleared"], [4, "cleared"], [5, "cleared"]] as const)(
    "leaves the round %i opponent standing after observed evidence", (round, kind) => {
      const view = makeView({ round, evidence: [{ primitive: round, status: "observed", facts: {}, runIds: [] }] });
      expect(stageScene(view, NO_CUES, false)).toMatchObject({
        finish: { kind }, opponent: { pose: "idle" }, mike: "idle",
      });
    },
  );

  it("does not say Mike read him when the stored answer was wrong", () => {
    const evidence = [{ primitive: 4, status: "observed" as const, facts: { mercy: true }, runIds: [] }];
    const wrong = makeView({
      round: 4,
      attempt: 3,
      evidence,
      feed: [ev(5, 4, "step.failed", { step: "r4-a3-resolve", roundAttempt: 3, data: { choice: "block", correct: false } })],
    });
    expect(stageScene(wrong, NO_CUES, false)).toMatchObject({
      finish: { kind: "cleared", label: "Mercy pass" }, mike: "idle", opponent: { pose: "idle" },
    });
    const right = makeView({
      round: 4,
      evidence,
      feed: [ev(5, 4, "step.completed", { step: "r4-a1-resolve", roundAttempt: 1, data: { choice: "block", correct: true } })],
    });
    expect(stageScene(right, NO_CUES, false).finish).toMatchObject({ kind: "cleared", label: "Read him" });
  });

  it.each(["block", "dodge"] as const)("shows a resolved %s on this attempt, including after observation", (choice) => {
    const feed = [ev(5, 4, "step.completed", { step: "r4-a1-resolve", roundAttempt: 1,
      data: { choice, correct: true, wokeBy: "event", eventId: "game/prompt.answered:fixture:r4:a1" },
    })];
    expect(stageScene(makeView({ round: 4, feed }), NO_CUES, false).mike).toBe(choice);
    expect(resolveSprite(MIKE_ID, choice)?.file).toBe(`/fighters/mike-retry/${choice}.png`);
    const view = makeView({ round: 4, feed, evidence: [{ primitive: 4, status: "observed", facts: {}, runIds: [] }] });
    expect(stageScene(view, NO_CUES, false).mike).toBe(choice);
    expect(stageScene({ ...view, attempt: 2 }, NO_CUES, false).mike).toBe("idle");
    expect(stageScene(makeView({ round: 4, feed: [ev(1, 4, "input.accepted", {data: { choice }})] }), NO_CUES, false).mike).toBe("idle");
  });

  it("never invents a K.O.: without a cleared cue the opponent stands, whatever the health bar says", () => {
    for (const health of [1, 0]) {
      const s = stageScene(
        makeView({
          opponent: { id: "frank-n-checkpoint", name: "Frank", health },
        }),
        NO_CUES,
        false,
      );
      expect(s.finish).toBeNull();
      expect(s.opponent.pose).toBe("idle");
    }
  });

  it("Snooze is asleep from windup.opened until the wind-up is cancelled or lands", () => {
    const snooze = { id: "snooze-bruise", name: "Snooze Bruise", health: 67 };
    const variant = (kinds: string[], round = 5) =>
      stageScene(
        makeView({
          round,
          opponent: snooze,
          feed: kinds.map((kind, i) => ev(i + 1, 5, kind)),
        }),
        NO_CUES,
        false,
      ).opponent.variant;
    expect(variant(["round.begun"])).toBeUndefined();
    expect(variant(["round.begun", "windup.opened"])).toBe("asleep");
    expect(
      variant(["round.begun", "windup.opened", "windup.cancelled"]),
    ).toBeUndefined();
    expect(
      variant(["round.begun", "windup.opened", "windup.landed"]),
    ).toBeUndefined();
    // A later round never borrows round 5's wind-up.
    expect(variant(["round.begun", "windup.opened"], 6)).toBeUndefined();
  });

  it("the Twins' hit head is the lane of the job that landed", () => {
    const twins = { id: "mutex-twins", name: "Mutex Twins", health: 58 };
    const view = makeView({
      round: 6,
      opponent: twins,
      jobs: [
        { jobId: "a", roundKey: "r6", kind: "twin", lane: "left", status: "done", attempts: 1 },
        { jobId: "b", roundKey: "r6", kind: "twin", lane: "right", status: "done", attempts: 1 },
      ],
    });
    const hit = (jobId?: string) =>
      stageScene(view, cues({ impact: { seq: 4, jobId } }), false).opponent;
    expect(hit("a")).toMatchObject({ pose: "hit", variant: "hit-left" });
    expect(hit("b")).toMatchObject({ pose: "hit", variant: "hit-right" });
    // A job the ledger does not know gets the plain hit pose.
    expect(hit("zzz").variant).toBeUndefined();
    expect(hit().variant).toBeUndefined();
  });

  it("Carl is his clones only while a clone job is running", () => {
    const carl = { id: "copycat-carl", name: "Copycat Carl", health: 33 };
    const clone = (jobId: string, status: "pending" | "running" | "done") => ({
      jobId,
      roundKey: "r9",
      kind: "clone",
      status,
      attempts: 1,
    });
    const variant = (...jobs: ReturnType<typeof clone>[]) =>
      stageScene(makeView({ round: 9, opponent: carl, jobs }), NO_CUES, false)
        .opponent.variant;
    expect(variant(clone("1", "running"), clone("2", "done"))).toBe("clones");
    expect(variant(clone("1", "done"), clone("2", "done"))).toBeUndefined();
    expect(variant(clone("1", "pending"))).toBeUndefined();
    expect(variant()).toBeUndefined();
  });

  it("the hug wins over every cue once it is committed", () => {
    const view = makeView({ round: 12, feed: [ev(1, 12, "hug.committed")] });
    expect(hugCommitted(view)).toBe(true);
    const s = stageScene(view, cues({ impact: { seq: 2 } }), true);
    expect(s).toMatchObject({ mode: "hug", mike: "hug", finish: null });
    expect(s.opponent.pose).toBe("hug");
    expect(hugCommitted(makeView({ round: 12 }))).toBe(false);
    expect(hugCommitted(makeView({ status: "completed" }))).toBe(true);
  });
});

describe("receiptIsReady", () => {
  const hug = ev(1, 12, "hug.committed");
  const row = {
    primitive: 12,
    status: "observed" as const,
    facts: {},
    runIds: [],
  };

  it("waits for round 12's own row after the hug", () => {
    expect(receiptIsReady(makeView({ round: 12, feed: [hug] }))).toBe(false);
    expect(
      receiptIsReady(makeView({ round: 12, feed: [hug], evidence: [row] })),
    ).toBe(true);
  });

  it("opens on a finished campaign even if that row never arrived", () => {
    const feed = [hug, ev(2, 12, "campaign.completed")];
    expect(receiptIsReady(makeView({ round: 12, feed }))).toBe(true);
  });

  it("does not open before the hug", () => {
    expect(receiptIsReady(makeView({ round: 12, evidence: [row] }))).toBe(false);
  });
});
