/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoundCtx } from "../src/inngest/patterns";
const { store } = vi.hoisted(() => ({ store: {
  getCampaign: vi.fn(), recordExecution: vi.fn(), startJob: vi.fn(), finishJob: vi.fn(),
  landHaymaker: vi.fn(), supersedeCharges: vi.fn(), applyComboBatch: vi.fn(), tripFault: vi.fn(),
  openWindow: vi.fn(), closeWindow: vi.fn(), closeRound: vi.fn(), writeEvidence: vi.fn(), readWindow: vi.fn(),
  readFinale: vi.fn(), recordScore: vi.fn(), createJob: vi.fn(), patchRoundState: vi.fn(),
  openPrompt: vi.fn(), readAnswer: vi.fn(), recordMercy: vi.fn(),
} }));
vi.mock("../src/inngest/store", () => ({ store }));
vi.mock("../src/inngest/client", () => ({ inngest: { createFunction: (config: unknown, handler: unknown) => ({ config, handler }) } }));
vi.mock("inngest/experimental", () => ({ createScorer: (_client: unknown, _config: unknown, handler: unknown) => ({ handler }) }));
import { coachCorner } from "../src/inngest/rounds/03-delegato";
import { snoozeHaymaker } from "../src/inngest/rounds/05-snooze";
import { round6Twins, twinPunch } from "../src/inngest/rounds/06-twins";
import { throttledJab, round7Dasher } from "../src/inngest/rounds/07-dasher";
import { releaseCharge } from "../src/inngest/rounds/08-kraken";
import { clonePunch } from "../src/inngest/rounds/09-carl";
import { ringEntrance, round10Queue } from "../src/inngest/rounds/10-queue";
import { wrapCombo } from "../src/inngest/rounds/11-cassidy";
import { scoreReaction } from "../src/inngest/rounds/12-santa";
import { ROUND_FUNCTION_CARDS } from "../src/inngest/config";

type Handler = (args: { event: { data: Record<string, unknown> }; events?: Array<{ data: Record<string, unknown> }>; step: ReturnType<typeof steps>; runId: string }) => Promise<unknown>;
function handler(fn: unknown): Handler { return (fn as { handler: Handler }).handler; }
function steps() {
  return {
    run: vi.fn(async (_id: string, body: () => unknown) => body()),
    sleep: vi.fn(async () => {}),
    sleepUntil: vi.fn(async () => {}),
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

describe("round 3: the corner outlasts the parent's budget", () => {
  const event = (failures?: number) => ({ data: { campaignId: "campaign", round: 3, attempt: 1, seed: "s", ...(failures ? { failures } : {}) } });
  it.each([
    { failures: 4, expected: 4 },
    // A corner invoked before the event carried the number keeps failing twice.
    { failures: undefined, expected: 2 },
  ])("checks $expected scripted failures", async ({ failures, expected }) => {
    const result = await handler(coachCorner)({ event: event(failures), step: steps(), runId: "child" });
    expect(store.tripFault).toHaveBeenCalledTimes(expected);
    expect(result).toMatchObject({ childRunId: "child", childAttempts: 1 });
  });
  it("throws a retriable error while a scripted failure is left", async () => {
    store.tripFault.mockResolvedValueOnce({ trip: false }).mockResolvedValueOnce({ trip: true });
    await expect(handler(coachCorner)({ event: event(4), step: steps(), runId: "child" })).rejects.toThrow("lost the message");
    expect(store.patchRoundState).not.toHaveBeenCalled();
  });
});

describe("round 5: the haymaker sleeps until the moment on screen", () => {
  it("uses sleepUntil when the event carries the time", async () => {
    const step = steps();
    const landsAt = Date.UTC(2026, 11, 25, 6);
    await handler(snoozeHaymaker)({ event: { data: { campaignId: "campaign", windupId: "campaign:r5:a1:windup", landsAt } }, step, runId: "child" });
    expect(step.sleepUntil).toHaveBeenCalledWith("wind-up", new Date(landsAt));
    expect(step.sleep).not.toHaveBeenCalled();
  });
});

describe("round 6: one noisy lane, one quiet lane", () => {
  async function sent(createResult: unknown) {
    const step = steps();
    if (createResult !== "run") step.run.mockImplementation(async (id: string, body: () => unknown) => id.endsWith("-create") ? createResult : body());
    store.closeRound.mockResolvedValue({ roundComplete: true, jobs: [] });
    await round6Twins.play(ctx(step), { attempt: 1, mercy: false });
    const events = (step.sendEvent.mock.calls as unknown as Array<[string, Array<{ data: { lane: string } }>]>)[0]![1];
    return events.map((e) => e.data.lane);
  }
  it("queues five for the left head and sends the right head's punch last", async () => {
    expect(await sent("run")).toEqual(["left", "left", "left", "left", "left", "right"]);
    expect(store.createJob).toHaveBeenCalledTimes(6);
  });
  it("keeps the even split for a run that already created its jobs", async () => {
    expect(await sent(null)).toEqual(["left", "left", "left", "right", "right", "right"]);
  });
});

describe("round 10: only the express entrance wins the round", () => {
  const order = (express: boolean) => (express ? ["blocker", "mike", "courtier-1", "courtier-2", "courtier-3"] : ["blocker", "courtier-1", "courtier-2", "courtier-3", "mike"])
    .map((name, i) => ({ jobId: `campaign:r10:a1:${name}`, startedAt: i * 100, endedAt: i * 100 + 90, runId: name, result: { role: name.split("-")[0], express: name === "mike" && express } }));
  async function play(choice: string, mercy: boolean, evidence?: unknown) {
    const step = steps();
    if (evidence !== undefined) step.run.mockImplementation(async (id: string, body: () => unknown) => id.endsWith("-evidence") ? evidence : body());
    store.readAnswer.mockResolvedValue({ answer: { choice, inputId: "i", eventId: "e", at: 0 } });
    store.closeRound.mockResolvedValue({ roundComplete: true, jobs: order(choice === "express" || mercy) });
    return round10Queue.play(ctx(step), { attempt: mercy ? 3 : 1, mercy });
  }
  it("clears on express and records the jump", async () => {
    expect(await play("express", false)).toBe("cleared");
    expect(store.writeEvidence).toHaveBeenCalledWith(expect.objectContaining({ status: "observed" }));
  });
  it("costs the attempt when Mike waits in line", async () => {
    expect(await play("standard", false)).toBe("retry");
    expect(store.writeEvidence).toHaveBeenCalledWith(expect.objectContaining({ status: "missing" }));
  });
  it("offers only the express entrance on the mercy attempt", async () => {
    expect(await play("express", true)).toBe("cleared");
    expect(store.openPrompt).toHaveBeenCalledWith(expect.objectContaining({ options: [expect.objectContaining({ id: "express" })] }));
    expect(store.recordMercy).toHaveBeenCalledWith(expect.objectContaining({ round: 10, attempt: 3 }));
  });
  it("still clears a run that finished the round before the rule changed", async () => {
    expect(await play("standard", false, { applied: true })).toBe("cleared");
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
