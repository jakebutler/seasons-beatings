import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { round1Observed } from "../src/domain/evidence";
import { followThroughKey, windUpKey } from "../src/domain/executionKeys";

const modules = import.meta.glob("../convex/**/*.ts");
const SECRET = "test-service-secret";

describe("execution log", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("records a body twice as count 2 and summarizes per key", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-exec-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "s",
    });
    const key = followThroughKey(campaignId, 1);
    const meta = {
      fn: "holiday-punch",
      runId: "r",
      step: "follow-through",
      attempt: 1,
      roundAttempt: 1,
    };

    const first = await t.mutation(api.executions.record, {
      secret: SECRET,
      campaignId,
      key,
      meta,
    });
    expect(first.count).toBe(1);
    expect(first.at).toBeGreaterThan(0);

    const second = await t.mutation(api.executions.record, {
      secret: SECRET,
      campaignId,
      key,
      meta: { ...meta, attempt: 2 },
    });
    expect(second.count).toBe(2);
    expect(second.at).toBeGreaterThanOrEqual(first.at);

    const otherKey = windUpKey(campaignId, 1);
    await t.mutation(api.executions.record, {
      secret: SECRET,
      campaignId,
      key: otherKey,
      meta: { ...meta, step: "wind-up" },
    });

    const follow = await t.mutation(api.executions.summarize, {
      secret: SECRET,
      campaignId,
      key,
    });
    expect(follow.count).toBe(2);
    expect(follow.ats).toHaveLength(2);

    const wind = await t.mutation(api.executions.summarize, {
      secret: SECRET,
      campaignId,
      key: otherKey,
    });
    expect(wind.count).toBe(1);
  });

  it("marks round 1 missing when follow-through ran once", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-exec2-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "s",
    });
    await t.mutation(api.campaigns.beginRound, {
      secret: SECRET,
      campaignId,
      round: 1,
      attempt: 1,
      roundState: {
        kind: "checkpoint",
        windUpDone: true,
        hitCount: 1,
        followThroughAttempts: 1,
      },
      meta: {
        fn: "t",
        runId: "r",
        step: "b",
        attempt: 1,
        roundAttempt: 1,
      },
    });

    const wKey = windUpKey(campaignId, 1);
    const fKey = followThroughKey(campaignId, 1);
    const meta = {
      fn: "holiday-punch",
      runId: "r",
      step: "s",
      attempt: 1,
      roundAttempt: 1,
    };
    await t.mutation(api.executions.record, {
      secret: SECRET,
      campaignId,
      key: wKey,
      meta: { ...meta, step: "wind-up" },
    });
    await t.mutation(api.executions.record, {
      secret: SECRET,
      campaignId,
      key: fKey,
      meta: { ...meta, step: "follow-through" },
    });

    const windUp = await t.mutation(api.executions.summarize, {
      secret: SECRET,
      campaignId,
      key: wKey,
    });
    const follow = await t.mutation(api.executions.summarize, {
      secret: SECRET,
      campaignId,
      key: fKey,
    });
    const facts = {
      windUpExecutions: windUp.count,
      followThroughAttempts: follow.count,
      hits: 1,
    };
    expect(round1Observed(facts)).toBe(false);

    await t.mutation(api.evidence.write, {
      secret: SECRET,
      campaignId,
      primitive: 1,
      status: round1Observed(facts) ? "observed" : "missing",
      facts,
      runIds: ["r"],
      meta: { ...meta, step: "evidence" },
    });

    const view = await t.query(api.campaigns.view, {
      token: "token-exec2-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    });
    expect(view?.evidence[0]?.status).toBe("missing");
    expect(view?.evidence[0]?.facts).toMatchObject({
      windUpExecutions: 1,
      followThroughAttempts: 1,
      hits: 1,
    });
  });

  it("tripFault records every call with a timestamp", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-fault-ts-aaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "s",
    });
    await t.mutation(api.campaigns.beginRound, {
      secret: SECRET,
      campaignId,
      round: 1,
      attempt: 1,
      roundState: {},
      meta: {
        fn: "t",
        runId: "r",
        step: "b",
        attempt: 1,
        roundAttempt: 1,
      },
    });

    const meta = {
      fn: "t",
      runId: "r",
      step: "ft",
      attempt: 1,
      roundAttempt: 1,
    };
    const first = await t.mutation(api.prompts.tripFault, {
      secret: SECRET,
      campaignId,
      faultKey: "f-ts",
      expectedRound: 1,
      expectedAttempt: 1,
      meta,
    });
    expect(first.trip).toBe(true);
    expect(first.at).toBeGreaterThan(0);
    expect(first.executionAttempt).toBe(1);

    const second = await t.mutation(api.prompts.tripFault, {
      secret: SECRET,
      campaignId,
      faultKey: "f-ts",
      expectedRound: 1,
      expectedAttempt: 1,
      meta: { ...meta, attempt: 2 },
    });
    expect(second.trip).toBe(false);
    expect(second.at).toBeGreaterThanOrEqual(first.at);
    expect(second.executionAttempt).toBe(2);

    const summary = await t.mutation(api.executions.summarize, {
      secret: SECRET,
      campaignId,
      key: "fault:f-ts",
    });
    expect(summary.count).toBe(2);
    expect(summary.ats).toHaveLength(2);
  });
});
