import { v } from "convex/values";
import { mutation } from "./_generated/server";
import {
  appendExecution,
  metaArg,
  requireServiceSecret,
  summarizeExecutions,
  type StepMeta,
} from "./service";

/**
 * Append-only: each call inserts a row. Returns the count for this key so far
 * (usable as the execution `attempt` in StepMeta).
 */
export const record = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    key: v.string(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { count: 0, at: 0, attempt: 0, reason: "missing" as const };
    }
    return appendExecution(ctx, {
      campaignId: args.campaignId,
      key: args.key,
      meta: args.meta as StepMeta,
    });
  },
});

/** Summarize recorded executions for one key (count + timestamps). */
export const summarize = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    key: v.string(),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    return summarizeExecutions(ctx, {
      campaignId: args.campaignId,
      key: args.key,
    });
  },
});

/** Total append-only execution-log rows for a campaign (verification). */
export const countForCampaign = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const rows = await ctx.db
      .query("executions")
      .withIndex("by_campaign_key", (q) => q.eq("campaignId", args.campaignId))
      .collect();
    return { count: rows.length };
  },
});
