import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

const SECRET = "test-service-secret";

describe("campaigns service mutations", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });

  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("recordStep is idempotent for the same key", async () => {
    const t = convexTest(schema, modules);

    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-idempotent-aaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "seed-1",
    });

    const meta = {
      fn: "holiday-punch",
      runId: "run-1",
      step: "start",
      attempt: 1,
      roundAttempt: 1,
    };

    const first = await t.mutation(api.campaigns.recordStep, {
      secret: SECRET,
      campaignId,
      key: "start",
      kind: "step.completed",
      meta,
      data: { message: "once" },
    });
    expect(first.applied).toBe(true);
    expect(first.seq).toBe(1);

    const second = await t.mutation(api.campaigns.recordStep, {
      secret: SECRET,
      campaignId,
      key: "start",
      kind: "step.completed",
      meta,
      data: { message: "twice" },
    });
    expect(second.applied).toBe(false);
    expect(second.seq).toBe(1);

    const view = await t.query(api.campaigns.view, {
      token: "token-idempotent-aaaaaaaaaaaaaaaaaaaaaaaa",
    });
    expect(view).not.toBeNull();
    expect(view!.feed).toHaveLength(1);
    expect(view!.feed[0]?.step).toBe("start");
    expect(view!.feed[0]?.roundAttempt).toBe(1);
    expect(view!.round).toBe(1);
    expect(view!).not.toHaveProperty("seed");
  });

  it("recordStep rejects a wrong secret", async () => {
    const t = convexTest(schema, modules);

    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-secret-bbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      mode: "play",
      seed: "seed-2",
    });

    await expect(
      t.mutation(api.campaigns.recordStep, {
        secret: "wrong-secret",
        campaignId,
        key: "start",
        kind: "step.completed",
        meta: {
          fn: "holiday-punch",
          runId: "run-2",
          step: "start",
          attempt: 1,
          roundAttempt: 1,
        },
      }),
    ).rejects.toThrow(/Unauthorized/);
  });

  it("view returns null for an unknown token", async () => {
    const t = convexTest(schema, modules);
    const view = await t.query(api.campaigns.view, {
      token: "unknown-token-cccccccccccccccccccccccccccc",
    });
    expect(view).toBeNull();
  });
});

describe("campaigns.create", () => {
  it("rejects callers without the service secret", async () => {
    process.env.SERVICE_SECRET = SECRET;
    const t = convexTest(schema, modules);
    await expect(
      t.mutation(api.campaigns.create, {
        secret: "wrong",
        token: "token-unauthorised-aaaaaaaaaaaaaaaaaaaaaa",
        mode: "play",
        seed: "seed-x",
      }),
    ).rejects.toThrow(/Unauthorized/);
    delete process.env.SERVICE_SECRET;
  });
});

describe("primetime rules", () => {
  it("tags new campaigns without changing existing rules versions", async () => {
    process.env.SERVICE_SECRET = SECRET;
    try {
      const t = convexTest(schema, modules);
      const oldId = await t.run((ctx) => ctx.db.insert("campaigns", {
        token: "legacy", status: "active", mode: "play", seed: "s", rulesVersion: "m3-bell",
        round: 0, attempt: 1, roundState: {}, spirit: 100, seq: 0, mercyPasses: 0,
      }));
      const { campaignId } = await t.mutation(api.campaigns.create, { secret: SECRET, token: "primetime", mode: "play", seed: "s" });
      expect((await t.run((ctx) => ctx.db.get(campaignId)))?.rulesVersion).toBe("m4-primetime");
      expect((await t.run((ctx) => ctx.db.get(oldId)))?.rulesVersion).toBe("m3-bell");
    } finally { delete process.env.SERVICE_SECRET; }
  });
});
