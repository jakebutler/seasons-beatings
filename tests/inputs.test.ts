import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const SECRET = "test-service-secret";
const TOKEN = "token-input-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

async function seedCampaign(
  t: ReturnType<typeof convexTest>,
  roundState: unknown,
  round = 2,
  attempt = 1,
) {
  process.env.SERVICE_SECRET = SECRET;
  const { campaignId } = await t.mutation(api.campaigns.create, {
    secret: SECRET,
    token: TOKEN,
    mode: "play",
    seed: "seed-input",
  });
  await t.mutation(api.campaigns.beginRound, {
    secret: SECRET,
    campaignId,
    round,
    attempt,
    roundState,
    meta: { fn: "test", runId: "r", step: "begin", attempt, roundAttempt: attempt },
  });
  return campaignId;
}

describe("inputs.accept", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("accepts an answer for an open prompt and repeats by inputId", async () => {
    const t = convexTest(schema, modules);
    await seedCampaign(t, {
      kind: "hardstop",
      onFailureRecorded: false,
      disqualified: false,
      prompt: {
        promptId: "p1",
        options: [
          { id: "left-hook", label: "Left hook" },
          { id: "right-cross", label: "Right cross" },
        ],
        openedAt: Date.now(),
      },
    });

    const inputId = "11111111-1111-4111-8111-111111111111";
    const first = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId,
      kind: "answer",
      choice: "left-hook",
    });
    expect(first.status).toBe("accepted");
    if (first.status === "accepted") {
      expect(first.events[0]?.name).toBe("game/prompt.answered");
      expect(first.events[0]?.id).toBe("game/prompt.answered:p1");
    }

    const repeat = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId,
      kind: "answer",
      choice: "left-hook",
    });
    expect(repeat.status).toBe("accepted");
    if (repeat.status === "accepted") {
      expect(repeat.events[0]?.id).toBe("game/prompt.answered:p1");
    }
  });

  it("rejects same inputId with a different payload", async () => {
    const t = convexTest(schema, modules);
    await seedCampaign(t, {
      kind: "hardstop",
      onFailureRecorded: false,
      disqualified: false,
      prompt: {
        promptId: "p2",
        options: [
          { id: "left-hook", label: "Left hook" },
          { id: "right-cross", label: "Right cross" },
        ],
        openedAt: Date.now(),
      },
    });
    const inputId = "22222222-2222-4222-8222-222222222222";
    await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId,
      kind: "answer",
      choice: "left-hook",
    });
    const mismatch = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId,
      kind: "answer",
      choice: "right-cross",
    });
    expect(mismatch.status).toBe("invalid");
  });

  it("rejects wrong kind with not-open", async () => {
    const t = convexTest(schema, modules);
    await seedCampaign(t, {
      kind: "hardstop",
      onFailureRecorded: false,
      disqualified: false,
      prompt: {
        promptId: "p3",
        options: [{ id: "left-hook", label: "Left hook" }],
        openedAt: Date.now(),
      },
    });
    const result = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: "33333333-3333-4333-8333-333333333333",
      kind: "jab",
    });
    expect(result.status).toBe("not-open");
  });

  it("rejects cancel/jab/charge/combo when those controls are not open", async () => {
    const t = convexTest(schema, modules);
    await seedCampaign(t, {}, 1, 1);
    for (const kind of ["cancel", "jab", "charge", "combo"] as const) {
      const result = await t.mutation(api.inputs.accept, {
        secret: SECRET,
        token: TOKEN,
        inputId: crypto.randomUUID(),
        kind,
      });
      expect(result.status).toBe("not-open");
    }
  });
});
