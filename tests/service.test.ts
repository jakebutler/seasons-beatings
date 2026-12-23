import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const SECRET = "test-service-secret";

describe("service mutations", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("tripFault trips once then returns false", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-fault-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "s",
    });
    await t.mutation(api.campaigns.beginRound, {
      secret: SECRET,
      campaignId,
      round: 1,
      attempt: 1,
      roundState: {},
      meta: { fn: "t", runId: "r", step: "b", attempt: 1, roundAttempt: 1 },
    });

    const first = await t.mutation(api.prompts.tripFault, {
      secret: SECRET,
      campaignId,
      faultKey: "f1",
      expectedRound: 1,
      expectedAttempt: 1,
      meta: { fn: "t", runId: "r", step: "ft", attempt: 1, roundAttempt: 1 },
    });
    expect(first.trip).toBe(true);

    const second = await t.mutation(api.prompts.tripFault, {
      secret: SECRET,
      campaignId,
      faultKey: "f1",
      expectedRound: 1,
      expectedAttempt: 1,
      meta: { fn: "t", runId: "r", step: "ft", attempt: 1, roundAttempt: 1 },
    });
    expect(second.trip).toBe(false);
  });

  it("numbers four faults on one step as attempts one to four", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-attempts-aaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "s",
    });
    const meta = {
      fn: "coach-corner",
      runId: "r",
      step: "consult-playbook",
      roundAttempt: 1,
    };
    await t.mutation(api.campaigns.beginRound, {
      secret: SECRET,
      campaignId,
      round: 3,
      attempt: 1,
      roundState: {},
      meta: { ...meta, attempt: 1 },
    });
    // Each attempt of the step looks for its own fault, as round 3 does.
    for (let attempt = 1; attempt <= 4; attempt++) {
      const { trip } = await t.mutation(api.prompts.tripFault, {
        secret: SECRET,
        campaignId,
        faultKey: `corner-fail-${attempt}`,
        expectedRound: 3,
        expectedAttempt: 1,
        meta: { ...meta, attempt },
      });
      expect(trip).toBe(true);
    }
    const faults = await t.run(async (ctx) =>
      (await ctx.db.query("runtimeEvents").collect())
        .filter((e) => e.kind === "fault.tripped")
        .map((e) => [e.attempt, e.data?.executionAttempt]),
    );
    expect(faults).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
    ]);
  });

  it("stale round/attempt is a no-op", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-stale-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "s",
    });
    await t.mutation(api.campaigns.beginRound, {
      secret: SECRET,
      campaignId,
      round: 2,
      attempt: 1,
      roundState: {},
      meta: { fn: "t", runId: "r", step: "b", attempt: 1, roundAttempt: 1 },
    });

    const result = await t.mutation(api.prompts.openPrompt, {
      secret: SECRET,
      campaignId,
      promptId: "p",
      expectedRound: 1,
      expectedAttempt: 1,
      options: [{ id: "a", label: "A" }],
      baseState: { kind: "hardstop" },
      meta: { fn: "t", runId: "r", step: "o", attempt: 1, roundAttempt: 1 },
    });
    expect(result.applied).toBe(false);
    expect("reason" in result && result.reason).toBe("stale");
  });

  it("rejects wrong secret", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-sec2-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "s",
    });
    await expect(
      t.mutation(api.prompts.tripFault, {
        secret: "wrong",
        campaignId,
        faultKey: "x",
        expectedRound: 1,
        expectedAttempt: 1,
        meta: { fn: "t", runId: "r", step: "s", attempt: 1, roundAttempt: 1 },
      }),
    ).rejects.toThrow(/Unauthorized/);
  });

  it("openPrompt + readAnswer round-trip", async () => {
    const t = convexTest(schema, modules);
    const token = "token-prompt-aaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token,
      mode: "play",
      seed: "s",
    });
    await t.mutation(api.campaigns.beginRound, {
      secret: SECRET,
      campaignId,
      round: 2,
      attempt: 1,
      roundState: {
        kind: "hardstop",
        onFailureRecorded: false,
        disqualified: false,
      },
      meta: { fn: "t", runId: "r", step: "b", attempt: 1, roundAttempt: 1 },
    });

    await t.mutation(api.prompts.openPrompt, {
      secret: SECRET,
      campaignId,
      promptId: "prompt-x",
      expectedRound: 2,
      expectedAttempt: 1,
      options: [{ id: "left-hook", label: "Left hook" }],
      baseState: {
        kind: "hardstop",
        onFailureRecorded: false,
        disqualified: false,
      },
      meta: { fn: "t", runId: "r", step: "o", attempt: 1, roundAttempt: 1 },
    });

    const empty = await t.mutation(api.prompts.readAnswer, {
      secret: SECRET,
      campaignId,
      promptId: "prompt-x",
    });
    expect(empty.answer).toBeNull();

    await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token,
      inputId: "44444444-4444-4444-8444-444444444444",
      kind: "answer",
      choice: "left-hook",
    });

    const filled = await t.mutation(api.prompts.readAnswer, {
      secret: SECRET,
      campaignId,
      promptId: "prompt-x",
    });
    expect(filled.answer?.choice).toBe("left-hook");
  });

  it("evidence write is idempotent", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-ev-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "s",
    });
    const meta = { fn: "t", runId: "r", step: "e", attempt: 1, roundAttempt: 1 };
    const first = await t.mutation(api.evidence.write, {
      secret: SECRET,
      campaignId,
      primitive: 1,
      status: "observed",
      facts: { hits: 1 },
      runIds: ["r"],
      meta,
    });
    expect(first.applied).toBe(true);
    const second = await t.mutation(api.evidence.write, {
      secret: SECRET,
      campaignId,
      primitive: 1,
      status: "missing",
      facts: { hits: 99 },
      runIds: ["r"],
      meta,
    });
    expect(second.applied).toBe(false);

    const view = await t.query(api.campaigns.view, {
      token: "token-ev-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    });
    expect(view?.evidence).toHaveLength(1);
    expect(view?.evidence[0]?.status).toBe("observed");
    expect(view?.evidence[0]?.facts).toEqual({ hits: 1 });
  });
});
