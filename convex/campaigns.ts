import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  appendRuntimeEvent,
  findKeyedEvent,
  requireServiceSecret,
  type StepMeta,
} from "./service";

const RULES_VERSION = "m0";

export const create = mutation({
  args: {
    secret: v.string(),
    token: v.string(),
    mode: v.union(v.literal("play"), v.literal("autoplay")),
    seed: v.string(),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const campaignId = await ctx.db.insert("campaigns", {
      token: args.token,
      status: "active",
      mode: args.mode,
      seed: args.seed,
      rulesVersion: RULES_VERSION,
      round: 0,
      attempt: 1,
      roundState: {},
      spirit: 100,
      seq: 0,
      mercyPasses: 0,
    });
    return { campaignId };
  },
});

/**
 * Idempotent step recorder for Inngest. Same key twice: state and feed change once.
 */
export const recordStep = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    key: v.string(),
    kind: v.string(),
    meta: v.object({
      fn: v.string(),
      runId: v.string(),
      step: v.string(),
      attempt: v.number(),
    }),
    data: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      throw new Error("Campaign not found");
    }

    const existing = await findKeyedEvent(ctx, args.campaignId, args.key);
    if (existing) {
      return { applied: false as const, seq: existing.seq };
    }

    if (args.key === "start" && !campaign.runId) {
      await ctx.db.patch(args.campaignId, { runId: args.meta.runId, round: 1 });
    }
    const round = args.key === "start" && !campaign.runId ? 1 : campaign.round;

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round,
      source: "inngest",
      kind: args.kind,
      meta: args.meta as StepMeta,
      data: args.data,
      key: args.key,
    });

    return { applied: true as const, seq };
  },
});

export const view = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const campaign = await ctx.db
      .query("campaigns")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();

    if (!campaign) {
      return null;
    }

    // The latest 200, returned oldest first
    const events = (
      await ctx.db
        .query("runtimeEvents")
        .withIndex("by_campaign_seq", (q) => q.eq("campaignId", campaign._id))
        .order("desc")
        .take(200)
    ).reverse();

    return {
      status: campaign.status,
      abandonedReason: campaign.abandonedReason,
      mode: campaign.mode,
      round: campaign.round,
      attempt: campaign.attempt,
      mercy: campaign.attempt === 3,
      spirit: campaign.spirit,
      opponent: { id: "placeholder", health: 100 },
      control: { type: "watch" as const },
      feed: events.map((e) => ({
        seq: e.seq,
        at: e.at,
        round: e.round,
        source: e.source,
        kind: e.kind,
        fn: e.fn,
        runId: e.runId,
        step: e.step,
        attempt: e.attempt,
        data: e.data as Record<string, unknown> | undefined,
      })),
      evidence: [] as {
        primitive: number;
        status: "observed" | "missing";
        facts: Record<string, unknown>;
        runIds: string[];
      }[],
    };
  },
});
