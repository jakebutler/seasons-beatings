import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { appendRuntimeEvent, requireServiceSecret, type StepMeta } from "./service";

type RoundState = {
  recordedKeys?: string[];
};

const RULES_VERSION = "m0";

export const create = mutation({
  args: {
    token: v.string(),
    mode: v.union(v.literal("play"), v.literal("autoplay")),
    seed: v.string(),
  },
  handler: async (ctx, args) => {
    const campaignId = await ctx.db.insert("campaigns", {
      token: args.token,
      status: "active",
      mode: args.mode,
      seed: args.seed,
      rulesVersion: RULES_VERSION,
      round: 0,
      attempt: 1,
      roundState: { recordedKeys: [] } satisfies RoundState,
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

    const roundState = (campaign.roundState ?? {}) as RoundState;
    const recordedKeys = roundState.recordedKeys ?? [];
    if (recordedKeys.includes(args.key)) {
      return { applied: false as const, seq: campaign.seq };
    }

    const patch: {
      roundState: RoundState;
      runId?: string;
      round?: number;
    } = {
      roundState: {
        ...roundState,
        recordedKeys: [...recordedKeys, args.key],
      },
    };

    if (args.key === "start" && !campaign.runId) {
      patch.runId = args.meta.runId;
      patch.round = 1;
    }

    await ctx.db.patch(args.campaignId, patch);

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: patch.round ?? campaign.round,
      source: "inngest",
      kind: args.kind,
      meta: args.meta as StepMeta,
      data: { ...(args.data ?? {}), key: args.key },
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

    const events = await ctx.db
      .query("runtimeEvents")
      .withIndex("by_campaign_seq", (q) => q.eq("campaignId", campaign._id))
      .order("asc")
      .take(200);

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
