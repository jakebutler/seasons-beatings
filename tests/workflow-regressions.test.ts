/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoundCtx } from "../src/inngest/patterns";
const { store } = vi.hoisted(() => ({ store: {
  getCampaign: vi.fn(), recordExecution: vi.fn(), startJob: vi.fn(), finishJob: vi.fn(),
  landHaymaker: vi.fn(), supersedeCharges: vi.fn(), applyComboBatch: vi.fn(), tripFault: vi.fn(),
  openWindow: vi.fn(), closeWindow: vi.fn(), closeRound: vi.fn(), writeEvidence: vi.fn(), readWindow: vi.fn(),
  readFinale: vi.fn(), recordScore: vi.fn(),
} }));
vi.mock("../src/inngest/store", () => ({ store }));
vi.mock("../src/inngest/client", () => ({ inngest: { createFunction: (config: unknown, handler: unknown) => ({ config, handler }) } }));
vi.mock("inngest/experimental", () => ({ createScorer: (_client: unknown, _config: unknown, handler: unknown) => ({ handler }) }));
import { snoozeHaymaker } from "../src/inngest/rounds/05-snooze";
import { twinPunch } from "../src/inngest/rounds/06-twins";
import { throttledJab, round7Dasher } from "../src/inngest/rounds/07-dasher";
import { releaseCharge } from "../src/inngest/rounds/08-kraken";
import { clonePunch } from "../src/inngest/rounds/09-carl";
import { ringEntrance } from "../src/inngest/rounds/10-queue";
import { wrapCombo } from "../src/inngest/rounds/11-cassidy";
import { scoreReaction } from "../src/inngest/rounds/12-santa";
import { ROUND_FUNCTION_CARDS } from "../src/inngest/config";

type Handler = (args: { event: { data: Record<string, unknown> }; events?: Array<{ data: Record<string, unknown> }>; step: ReturnType<typeof steps>; runId: string }) => Promise<unknown>;
function handler(fn: unknown): Handler { return (fn as { handler: Handler }).handler; }
function steps() {
  return {
    run: vi.fn(async (_id: string, body: () => unknown) => body()),
    sleep: vi.fn(async () => {}),
    sendEvent: vi.fn(async () => {}),
    waitForEvent: vi.fn(async () => null),
  };
}
function ctx(step = steps()): RoundCtx {
  return { campaignId: "campaign", runId: "parent", step: step as unknown as RoundCtx["step"],
    meta: (step, roundAttempt, attempt = 1) => ({ fn: "parent", runId: "parent", step, roundAttempt, attempt }) };
}
beforeEach(() => {
  vi.resetAllMocks();
  store.getCampaign.mockRejectedValue(new Error("child must use event identity"));
  store.recordExecution.mockResolvedValue({ attempt: 1, count: 1, at: 0 });
  store.startJob.mockResolvedValue({ applied: true });
  store.finishJob.mockResolvedValue({ roundComplete: true, roundKey: "campaign:r5:a2" });
  store.landHaymaker.mockResolvedValue({ landed: true, damage: 1 });
  store.applyComboBatch.mockResolvedValue({ writeCount: 1 });
  store.tripFault.mockResolvedValue({ trip: false });
  vi.useFakeTimers();
});
afterEach(() => { vi.useRealTimers(); });

describe("child identity without load steps", () => {
  it.each([
    { fn: snoozeHaymaker, round: 5, jobId: "campaign:r5:a2:haymaker", data: { windupId: "campaign:r5:a2:windup" }, work: "land", sleep: 1 },
    { fn: twinPunch, round: 6, jobId: "job-6", data: { roundKey: "campaign:r6:a2", jobId: "job-6", lane: "left" }, work: "work", sleep: 0 },
    { fn: throttledJab, round: 7, jobId: "job-7", data: { roundKey: "campaign:r7:a2", jobId: "job-7" }, work: "jab", sleep: 0 },
    { fn: releaseCharge, round: 8, jobId: "campaign:r8:a2:release", data: { roundKey: "campaign:r8:a2", count: 4 }, work: "release", sleep: 0 },
    { fn: clonePunch, round: 9, jobId: "job-9", data: { roundKey: "campaign:r9:a2", jobId: "job-9", cloneNo: 3 }, work: "punch", sleep: 0 },
    { fn: ringEntrance, round: 10, jobId: "job-10", data: { roundKey: "campaign:r10:a2", jobId: "job-10", express: true, role: "mike" }, work: "enter", sleep: 0 },
    { fn: wrapCombo, round: 11, jobId: "campaign:r11:a2:batch", data: { roundKey: "campaign:r11:a2", inputId: "input" }, work: "wrap", sleep: 0 },
  ])("round $round uses attempt 2 from its immutable event", async ({ fn, round, jobId, data, work, sleep }) => {
    const step = steps();
    const event = { data: { campaignId: "campaign", ...data } };
    const result = handler(fn)({ event, events: [event], step, runId: "child" });
    await vi.runAllTimersAsync();
    await result;
    expect(store.getCampaign).not.toHaveBeenCalled();
    expect(step.run.mock.calls.map(([id]) => id)).toEqual([work]);
    expect(step.sleep).toHaveBeenCalledTimes(sleep);
    expect(step.sendEvent).toHaveBeenCalledTimes(1);
    expect(store.startJob).toHaveBeenCalledWith(expect.objectContaining({ jobId, expectedRound: round, expectedAttempt: 2, meta: expect.objectContaining({ roundAttempt: 2 }) }));
    expect(store.finishJob).toHaveBeenCalledWith(expect.objectContaining({ jobId, expectedAttempt: 2 }));
  });
});

describe("round 7 retries unobserved app measurements", () => {
  it.each([
    { starts: [0, 2000, 2250, 2680], mercy: false, rules: "m4-primetime", outcome: "retry", status: "missing" },
    { starts: [0, 2000, 2250, 2680], mercy: true, rules: "m4-primetime", outcome: "cleared", status: "missing" },
    { starts: [0, 1050, 2100, 3150], mercy: false, rules: "m4-primetime", outcome: "cleared", status: "observed" },
    // A run in flight across the deploy: its stored close result has no rules
    // version, or an older one, and it must clear the round as it did before.
    { starts: [0, 2000, 2250, 2680], mercy: false, rules: undefined, outcome: "cleared", status: "missing" },
    { starts: [0, 2000, 2250, 2680], mercy: false, rules: "m3-bell", outcome: "cleared", status: "missing" },
  ])("returns $outcome with mercy=$mercy, rules=$rules and $starts", async ({ starts, mercy, rules, outcome, status }) => {
    store.closeWindow.mockResolvedValue({ accepted: starts.length, ...(rules ? { rulesVersion: rules } : {}) });
    store.readWindow.mockResolvedValue({ window: { accepted: 6 } });
    store.closeRound.mockResolvedValue({ roundComplete: true, jobs: starts.map((startedAt) => ({ startedAt })) });
    expect(await round7Dasher.play(ctx(), { attempt: mercy ? 3 : 1, mercy })).toBe(outcome);
    expect(store.writeEvidence).toHaveBeenCalledWith(expect.objectContaining({ status, facts: expect.objectContaining({ clock: "app", starts }) }));
  });
});

describe("spoiler-free deferred score", () => {
  it("returns and records the renamed score in the actual scorer", async () => {
    store.readFinale.mockResolvedValue({ reaction: "loved" });
    const result = await handler(scoreReaction)({ event: { data: { campaignId: "campaign" } }, step: steps(), runId: "scorer" });
    expect(result).toEqual({ name: "player-loved-the-ending", value: true });
    expect(store.recordScore).toHaveBeenCalledWith(expect.objectContaining(result));
  });
  it("has no ending spoiler in cards available before round 12", () => {
    for (let round = 1; round < 12; round++) expect(JSON.stringify(ROUND_FUNCTION_CARDS[round])).not.toMatch(/hug/i);
    expect(ROUND_FUNCTION_CARDS[12]?.config.scores).toContain("player-loved-the-ending");
  });
});
