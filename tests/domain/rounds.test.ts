import { describe, expect, it } from "vitest";
import {
  attemptFromRoundKey,
  roundKey,
  coachTip,
  expressBeatQueuedStandards,
  failingClone,
  flurryTelegraph,
  noOverlapWithinLane,
  observedStartOrder,
  measuredGaps,
  oneWritePerBatch,
  ROUND_TABLE,
  round1Observed,
  round2Observed,
  round3Observed,
  round4Observed,
  round5Observed,
  round6Observed,
  round7Observed,
  round8Observed,
  round9Observed,
  round10Observed,
  round11Observed,
  round12Observed,
  someCrossLaneOverlap,
  startsAreSpread,
} from "@/src/domain";

describe("ROUND_TABLE", () => {
  it("has twelve rounds with unique numbers and opponent ids", () => {
    expect(ROUND_TABLE).toHaveLength(12);
    const ns = new Set(ROUND_TABLE.map((r) => r.n));
    const ids = new Set(ROUND_TABLE.map((r) => r.opponentId));
    expect(ns.size).toBe(12);
    expect(ids.size).toBe(12);
  });
});

describe("seeded choices", () => {
  it("are stable for the same seed/round/attempt", () => {
    expect(flurryTelegraph("abc", 4, 1)).toBe(flurryTelegraph("abc", 4, 1));
    expect(coachTip("abc", 3, 1)).toBe(coachTip("abc", 3, 1));
    expect(failingClone("abc", 9, 1)).toBe(failingClone("abc", 9, 1));
  });

  it("vary across seeds", () => {
    const tips = new Set(
      ["a", "b", "c", "d", "e", "f", "g", "h"].map((s) => coachTip(s, 3, 1)),
    );
    expect(tips.size).toBeGreaterThan(1);
  });
});

describe("evidence checks", () => {
  it("detects lane overlap", () => {
    expect(
      noOverlapWithinLane([
        { lane: "L", startedAt: 0, endedAt: 10, jobId: "a" },
        { lane: "L", startedAt: 10, endedAt: 20, jobId: "b" },
      ]),
    ).toBe(true);
    expect(
      noOverlapWithinLane([
        { lane: "L", startedAt: 0, endedAt: 10, jobId: "a" },
        { lane: "L", startedAt: 5, endedAt: 15, jobId: "b" },
      ]),
    ).toBe(false);
  });

  it("detects cross-lane overlap", () => {
    expect(
      someCrossLaneOverlap([
        { lane: "A", startedAt: 0, endedAt: 10, jobId: "a" },
        { lane: "B", startedAt: 5, endedAt: 15, jobId: "b" },
      ]),
    ).toBe(true);
    expect(
      someCrossLaneOverlap([
        { lane: "A", startedAt: 0, endedAt: 10, jobId: "a" },
        { lane: "B", startedAt: 10, endedAt: 20, jobId: "b" },
      ]),
    ).toBe(false);
  });

  it("orders starts and checks express", () => {
    expect(
      observedStartOrder([
        { jobId: "b", startedAt: 2 },
        { jobId: "a", startedAt: 1 },
      ]),
    ).toEqual(["a", "b"]);
    expect(
      expressBeatQueuedStandards(
        [
          { jobId: "blocker", startedAt: 0 },
          { jobId: "std1", startedAt: 20 },
          { jobId: "mike", startedAt: 10, express: true },
          { jobId: "std2", startedAt: 30 },
        ],
        "blocker",
      ),
    ).toBe(true);
  });

  it("checks one write per batch", () => {
    expect(
      oneWritePerBatch({ eventCount: 5, writeCount: 1, expectedSize: 5 }),
    ).toBe(true);
    expect(
      oneWritePerBatch({ eventCount: 5, writeCount: 2, expectedSize: 5 }),
    ).toBe(false);
  });

  it("judges round 5–6–9–10 observed facts", () => {
    expect(
      round5Observed({
        cancelledRunId: "run-c",
        damageFromCancelled: 0,
        damageApplied: 1,
        clearedByCancel: true,
      }),
    ).toBe(true);
    expect(
      round5Observed({
        cancelledRunId: "run-c",
        damageFromCancelled: 0,
        damageApplied: 0,
        clearedByCancel: false,
      }),
    ).toBe(false);

    expect(
      round6Observed({
        jobCount: 6,
        noOverlapWithinLane: true,
        someCrossLaneOverlap: true,
      }),
    ).toBe(true);
    expect(
      round6Observed({
        jobCount: 6,
        noOverlapWithinLane: true,
        someCrossLaneOverlap: false,
      }),
    ).toBe(false);

    expect(
      round9Observed({
        runIds: ["a", "b", "c", "d"],
        jobsWithSecondAttempt: 1,
        uniqueResults: 4,
      }),
    ).toBe(true);
    expect(
      round9Observed({
        runIds: ["a", "b", "c", "d"],
        jobsWithSecondAttempt: 0,
        uniqueResults: 4,
      }),
    ).toBe(false);

    expect(
      round10Observed({
        startOrder: ["b", "c1", "c2", "c3", "m"],
        expressChosen: true,
        expressJumped: true,
        jobCount: 5,
      }),
    ).toBe(true);
    expect(
      round10Observed({
        startOrder: ["b", "c1"],
        expressChosen: false,
        expressJumped: false,
        jobCount: 2,
      }),
    ).toBe(false);
  });

  it("judges round 7–8–11–12 observed facts", () => {
    expect(
      startsAreSpread([0, 1050, 2100, 3150, 4200, 5250]),
    ).toBe(true);
    expect(startsAreSpread([0, 10, 20])).toBe(false);
    expect(measuredGaps([0, 1000, 2500])).toEqual([1000, 1500]);

    expect(
      round7Observed({
        clock: "app",
        tapsAccepted: 6,
        starts: [0, 1050, 2100, 3150, 4200, 5250],
        gaps: [1050, 1050, 1050, 1050, 1050],
        startsSpread: true,
      }),
    ).toBe(true);
    expect(
      round7Observed({
        clock: "app",
        tapsAccepted: 6,
        starts: [0, 1, 2, 3, 4, 5],
        gaps: [1, 1, 1, 1, 1],
        startsSpread: false,
      }),
    ).toBe(false);

    expect(
      round8Observed({
        eventsAccepted: 5,
        runCount: 1,
        runCountValue: 5,
        lastTapCount: 5,
      }),
    ).toBe(true);
    expect(
      round8Observed({
        eventsAccepted: 5,
        runCount: 2,
        runCountValue: 5,
        lastTapCount: 5,
      }),
    ).toBe(false);

    expect(
      round11Observed({
        eventCount: 5,
        runCount: 1,
        writeCount: 1,
        expectedSize: 5,
      }),
    ).toBe(true);
    expect(
      round11Observed({
        eventCount: 3,
        runCount: 1,
        writeCount: 1,
        expectedSize: 5,
      }),
    ).toBe(false);

    expect(
      round12Observed({
        experimentName: "coach-pep-talk",
        variant: "warm",
        scores: [{ name: "cleared-without-mercy", value: true }],
      }),
    ).toBe(true);
    expect(
      round12Observed({
        experimentName: "other",
        variant: "warm",
        scores: [{ name: "cleared-without-mercy", value: true }],
      }),
    ).toBe(false);
  });

  it("judges round 1–4 observed facts", () => {
    expect(
      round1Observed({
        windUpExecutions: 1,
        followThroughAttempts: 2,
        hits: 1,
      }),
    ).toBe(true);
    expect(
      round1Observed({
        windUpExecutions: 1,
        followThroughAttempts: 1,
        hits: 1,
      }),
    ).toBe(false);
    expect(
      round2Observed({
        childAttempts: 1,
        onFailureRan: true,
        childRunId: "run-x",
      }),
    ).toBe(true);
    expect(
      round3Observed({
        childAttempts: 3,
        parentInvokeCount: 1,
        childRunId: "run-y",
        tip: "block",
      }),
    ).toBe(true);
    expect(
      round4Observed({
        promptId: "p",
        timedOut: false,
        wokeBy: "event",
        matchedEventId: "ev",
        correct: true,
      }),
    ).toBe(true);
    expect(
      round4Observed({
        promptId: "p",
        timedOut: false,
        wokeBy: "ledger",
        correct: true,
      }),
    ).toBe(true);
    expect(
      round4Observed({
        promptId: "p",
        timedOut: false,
        matchedEventId: "ev",
        correct: true,
      }),
    ).toBe(false);
    expect(
      round4Observed({
        promptId: "p",
        timedOut: true,
      }),
    ).toBe(false);
  });
});


describe("attemptFromRoundKey", () => {
  it("uses the immutable attempt encoded by the parent, including windup-derived keys", () => {
    expect(attemptFromRoundKey(roundKey("campaign", 7, 2))).toBe(2);
    const windupId = `${roundKey("campaign", 5, 3)}:windup`;
    expect(attemptFromRoundKey(windupId.slice(0, -":windup".length))).toBe(3);
  });
  it.each(["", "campaign:r7:a0", "campaign:r13:a1", "campaign:r7:a-1", "campaign:r7:a1:job", "campaign:r7:a1.5", "campaign:r7:a9007199254740992"])("rejects malformed key %s", (key) => {
    expect(() => attemptFromRoundKey(key)).toThrow("Invalid round key");
  });
});

describe("round 7 app clock", () => {
  it.each([
    { starts: [0, 2000, 2250, 2680], observed: false },
    { starts: [0, 1050, 2100, 3150, 4200, 5250], observed: true },
    { starts: [1000], observed: false },
    { starts: [0, 500, 1000], observed: true },
    { starts: [0, 499], observed: false },
  ])("judges $starts as $observed", ({ starts, observed }) => {
    expect(round7Observed({ clock: "app", tapsAccepted: starts.length, starts,
      gaps: measuredGaps(starts), startsSpread: startsAreSpread(starts) })).toBe(observed);
  });
  it("does not apply the app rule to an unimplemented platform clock", () => {
    expect(round7Observed({ clock: "inngest", tapsAccepted: 2, starts: [0, 1050],
      gaps: [1050], startsSpread: true })).toBe(false);
  });
});
