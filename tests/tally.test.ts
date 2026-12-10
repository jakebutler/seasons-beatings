import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

const SECRET = "test-service-secret";

describe("campaigns.reactionTally", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });

  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("returns aggregate counts only, with no tokens", async () => {
    const t = convexTest(schema, modules);

    const a = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-tally-aaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      mode: "play",
      seed: "seed-a",
    });
    const b = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-tally-bbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      mode: "play",
      seed: "seed-b",
    });
    const c = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-tally-cccccccccccccccccccccccccccc",
      mode: "autoplay",
      seed: "seed-c",
    });

    // Patch campaigns with variant + reaction via the DB (service helpers).
    await t.run(async (ctx) => {
      await ctx.db.patch(a.campaignId, {
        status: "completed",
        variant: "warm",
        pepTalk: "warm talk",
        reaction: "loved",
        huggedAt: Date.now(),
      });
      await ctx.db.patch(b.campaignId, {
        status: "completed",
        variant: "warm",
        pepTalk: "warm talk",
        reaction: "humbug",
        huggedAt: Date.now(),
      });
      await ctx.db.patch(c.campaignId, {
        status: "completed",
        variant: "classic",
        pepTalk: "classic talk",
        reaction: "loved",
        huggedAt: Date.now(),
      });
    });

    const tally = await t.query(api.campaigns.reactionTally, {});
    expect(tally).toEqual({
      warm: { loved: 1, humbug: 1, total: 2 },
      classic: { loved: 1, humbug: 0, total: 1 },
    });
    expect(JSON.stringify(tally)).not.toMatch(/token/i);
  });

  it("ignores campaigns without a reaction", async () => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: "token-tally-dddddddddddddddddddddddddddd",
      mode: "play",
      seed: "seed-d",
    });
    await t.run(async (ctx) => {
      await ctx.db.patch(campaignId, {
        status: "completed",
        variant: "classic",
        pepTalk: "classic talk",
      });
    });

    const tally = await t.query(api.campaigns.reactionTally, {});
    expect(tally).toEqual({
      warm: { loved: 0, humbug: 0, total: 0 },
      classic: { loved: 0, humbug: 0, total: 0 },
    });
  });
});
