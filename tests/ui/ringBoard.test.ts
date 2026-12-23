/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { comparisonFor } from "@/src/ui/comparison";
import { campaignFixture, ev, makeView } from "@/src/ui/fixtures";
import { ordinal, ringBoard } from "@/src/ui/ringBoard";
import type { CampaignJob } from "@/src/ui/types";

const job = (over: Partial<CampaignJob> & { jobId: string }): CampaignJob => ({
  roundKey: "c:r6:a1",
  kind: "twin",
  status: "pending",
  attempts: 0,
  ...over,
});

const lane = (board: ReturnType<typeof ringBoard>, id: string) =>
  board!.lanes.find((l) => l.id === id)!;

describe("ringBoard", () => {
  it("draws every round before anything has happened, and claims nothing", () => {
    for (let round = 1; round <= 12; round++) {
      const board = ringBoard(makeView({ round }));
      expect(board, `round ${round}`).not.toBeNull();
      expect(board!.headline.length).toBeGreaterThan(10);
      expect(board!.lanes.length).toBeGreaterThan(0);
      const states = board!.lanes.flatMap((l) => l.tokens.map((t) => t.state));
      expect(states, `round ${round}`).not.toContain("done");
      expect(states, `round ${round}`).not.toContain("failed");
    }
    expect(ringBoard(makeView({ round: 13 }))).toBeNull();
  });

  it("round 1 keeps the saved step and counts only stored failures", () => {
    const feed = [
      ev(1, 1, "round.begun"),
      ev(2, 1, "step.completed", { data: { step: "wind-up", hits: 1 } }),
      ev(3, 1, "fault.tripped", { data: { executionAttempt: 1 } }),
    ];
    const failing = ringBoard(makeView({ feed }));
    expect(lane(failing, "wind-up").tokens[0]!.state).toBe("done");
    expect(lane(failing, "follow").tokens.map((t) => t.state)).toEqual([
      "failed",
      "running",
    ]);
    const done = ringBoard(
      makeView({
        feed: [
          ...feed,
          ev(4, 1, "step.completed", { data: { step: "follow-through" } }),
        ],
      }),
    );
    expect(lane(done, "follow").tokens.map((t) => t.state)).toEqual([
      "failed",
      "done",
    ]);
    expect(done!.readout).toEqual({ label: "Hits", value: "1" });
  });

  it("round 3 marks where Mike's own attempts would have run out", () => {
    const feed = [ev(1, 3, "round.begun")];
    for (let i = 1; i <= 4; i++) {
      feed.push(ev(1 + i, 3, "fault.tripped", { data: { executionAttempt: i } }));
    }
    const board = ringBoard(makeView({ round: 3, feed }));
    const corner = lane(board, "child");
    expect(corner.tokens.map((t) => t.state)).toEqual([
      "failed",
      "failed",
      "failed",
      "failed",
      "running",
    ]);
    expect(corner.mark?.after).toBe(4);
    expect(board!.readout?.value).toBe("1×");
  });

  it("round 6 shows the quiet head skipping the busy head's line", () => {
    const board = ringBoard(campaignFixture("twins-midfight", 10_000));
    expect(lane(board, "left").tokens).toHaveLength(5);
    expect(lane(board, "right").tokens.map((t) => t.state)).toEqual(["done"]);
    expect(board!.headline).toMatch(/still queued/);
  });

  it("shows a queue in the order its runs really started", () => {
    const entrance = (who: string, startedAt?: number) =>
      job({
        jobId: `c:r10:a1:${who}`,
        roundKey: "c:r10:a1",
        kind: "entrance",
        startedAt,
        status: startedAt ? "done" : "pending",
      });
    const jobs = [
      entrance("blocker", 1),
      entrance("courtier-1", 40),
      entrance("courtier-2", 30),
      entrance("mike", 20),
    ];
    const feed = jobs.map((j, i) =>
      ev(i + 1, 10, "job.created", { data: { jobId: j.jobId } }),
    );
    const board = ringBoard(makeView({ round: 10, jobs, feed }));
    expect(lane(board, "line").tokens.map((t) => t.label)).toEqual([
      "In ring",
      "Mike",
      "Court 1",
      "Court 2",
    ]);
    expect(board!.readout).toEqual({ label: "Mike went in", value: "2nd" });
  });

  it("does not show a job before the event that created it is on screen", () => {
    const jobs = [job({ jobId: "c:r6:a1:left:1", lane: "left" })];
    const before = ringBoard(makeView({ round: 6, jobs }));
    expect(lane(before, "left").tokens).toHaveLength(0);
    const after = ringBoard(
      makeView({
        round: 6,
        jobs,
        feed: [ev(1, 6, "job.created", { data: { jobId: jobs[0]!.jobId } })],
      }),
    );
    expect(lane(after, "left").tokens).toHaveLength(1);
  });

  it("ignores another attempt's jobs", () => {
    const jobs = [
      job({ jobId: "c:r6:a1:left:1", lane: "left", startedAt: 5, status: "done" }),
    ];
    expect(
      lane(ringBoard(makeView({ round: 6, attempt: 2, jobs })), "left").tokens,
    ).toHaveLength(0);
  });

  it("round 12 gives nothing away before the ending", () => {
    const before = ringBoard(
      makeView({ round: 12, finale: { variant: "warm", pepTalk: "x" } }),
    );
    expect(JSON.stringify(before)).not.toMatch(/hug|embrace/i);
  });
});

describe("comparisonFor", () => {
  const receipt = campaignFixture("receipt", 50_000);

  it("has both lines for every observed round, and never claims the other way happened", () => {
    expect(receipt.evidence).toHaveLength(12);
    for (const row of receipt.evidence) {
      const c = comparisonFor(row.primitive, row.facts);
      expect(c, `round ${row.primitive}`).not.toBeNull();
      expect(c!.without).toMatch(/\bwould\b/);
      expect(c!.here).not.toMatch(/\bwould\b/);
    }
  });

  it("counts from the stored facts", () => {
    expect(comparisonFor(3, { childAttempts: 5, parentInvokeCount: 1, parentAttemptsAllowed: 4 })).toEqual({
      without: "Mike's own 4 attempts would run out, and the fight with them.",
      here: "Answered on try 5. Mike asked once.",
    });
    expect(comparisonFor(8, { eventsAccepted: 7, runCount: 1, lastTapCount: 7 })?.here).toBe(
      "1 run, carrying tap 7.",
    );
  });

  it("says nothing when the facts are missing", () => {
    for (let round = 1; round <= 13; round++) {
      if (round === 4) continue;
      expect(comparisonFor(round, {}), `round ${round}`).toBeNull();
    }
  });
});

// The featured replay was recorded before `m5-lessons`, so rounds 3, 5, 6 and
// 10 hold the facts the earlier rules stored.
describe("a run recorded under the earlier rules", () => {
  const at = (jobId: string, startedAt: number, lane?: string) => ({
    jobId, lane, startedAt, finishedAt: startedAt + 600,
  });
  const stored: Record<number, Record<string, unknown>> = {
    3: { childAttempts: 3, parentInvokeCount: 1, childRunId: "run", tip: "block" },
    5: { cancelledRunId: "run", damageFromCancelled: 0, damageApplied: 0, clearedByCancel: true },
    6: {
      jobCount: 6,
      noOverlapWithinLane: true,
      someCrossLaneOverlap: true,
      intervals: [0, 1, 2].flatMap((i) => [
        at(`l${i}`, i * 700, "left"),
        at(`r${i}`, i * 700 + 20, "right"),
      ]),
    },
    10: {
      startOrder: ["blocker", "mike", "c1", "c2", "c3"],
      expressChosen: true,
      expressJumped: true,
      jobCount: 5,
    },
  };

  it("still draws every board", () => {
    for (const [round, facts] of Object.entries(stored)) {
      const primitive = Number(round);
      const view = makeView({
        round: primitive,
        evidence: [{ primitive, status: "observed", facts, runIds: ["run"] }],
      });
      expect(ringBoard(view)?.headline, `round ${round}`).toBeTruthy();
    }
  });

  it("compares only what that run stored", () => {
    expect(comparisonFor(3, stored[3])).toEqual({
      without: "Mike would have to chase the answer himself.",
      here: "Answered on try 3. Mike asked once.",
    });
    expect(comparisonFor(5, stored[5])?.here).toBe("Cancelled in its sleep. 0 damage.");
    // Three punches a head: the quiet head never jumped a queue, so say nothing.
    expect(comparisonFor(6, stored[6])).toBeNull();
    expect(comparisonFor(10, stored[10])).toBeNull();
  });
});

describe("ordinal", () => {
  it("handles the teens", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st",
    ]);
  });
});
