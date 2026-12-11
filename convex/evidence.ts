import { v } from "convex/values";
import { mutation } from "./_generated/server";
import {
  appendRuntimeEvent,
  findKeyedEvent,
  metaArg,
  requireServiceSecret,
  type StepMeta,
} from "./service";

/**
 * Write (or replace) the evidence row for one primitive.
 * Idempotent per round attempt. A replay can repair missing evidence, but
 * can never downgrade an observation already committed by another attempt.
 */
export const write = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    primitive: v.number(),
    status: v.union(v.literal("observed"), v.literal("missing")),
    facts: v.any(),
    runIds: v.array(v.string()),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `evidence:r${args.primitive}:a${args.meta.roundAttempt}`;
    const keyed = await findKeyedEvent(ctx, args.campaignId, key);
    // Preserve idempotency for a response lost across the key-format deploy.
    const legacy = keyed ? null : await findKeyedEvent(
      ctx, args.campaignId, `evidence:r${args.primitive}`,
    );
    const existing = keyed ?? (legacy?.roundAttempt === args.meta.roundAttempt ? legacy : null);
    if (existing) {
      const row = await ctx.db
        .query("evidence")
        .withIndex("by_campaign_primitive", (q) =>
          q.eq("campaignId", args.campaignId).eq("primitive", args.primitive),
        )
        .unique();
      return {
        applied: false as const,
        seq: existing.seq,
        status: row?.status ?? args.status,
      };
    }

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { applied: false as const, reason: "missing" as const };
    }

    const prior = await ctx.db
      .query("evidence")
      .withIndex("by_campaign_primitive", (q) =>
        q.eq("campaignId", args.campaignId).eq("primitive", args.primitive),
      )
      .unique();
    if (prior?.status === "observed" && args.status === "missing") {
      return { applied: false as const, status: prior.status };
    }
    if (prior) {
      await ctx.db.patch(prior._id, {
        status: args.status,
        facts: args.facts,
        runIds: args.runIds,
        key,
      });
    } else {
      await ctx.db.insert("evidence", {
        campaignId: args.campaignId,
        primitive: args.primitive,
        status: args.status,
        facts: args.facts,
        runIds: args.runIds,
        key,
      });
    }

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.primitive,
      source: "inngest",
      kind: "evidence.written",
      meta: args.meta as StepMeta,
      data: { status: args.status, facts: args.facts, runIds: args.runIds },
      key,
    });
    return { applied: true as const, seq, status: args.status };
  },
});
