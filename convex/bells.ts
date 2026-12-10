import { v } from "convex/values";
import { bellIsOpen, type BellState } from "../src/domain/bell";
import { mutation } from "./_generated/server";
import {
  appendRuntimeEvent,
  findKeyedEvent,
  guardActiveCampaign,
  metaArg,
  requireServiceSecret,
  type StepMeta,
} from "./service";

/**
 * Open the bell for a round. Idempotent per bell id: a retried step finds the
 * event it already wrote and changes nothing.
 */
export const openBell = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    bellId: v.string(),
    forRound: v.number(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `bell-open:${args.bellId}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return {
        applied: false as const,
        waiting: true as const,
        seq: existing.seq,
      };
    }

    const guard = await guardActiveCampaign(ctx, {
      campaignId: args.campaignId,
    });
    if (!guard.ok) {
      return {
        applied: false as const,
        waiting: false as const,
        reason: guard.reason,
      };
    }

    const openedAt = Date.now();
    const bell: BellState = {
      bellId: args.bellId,
      forRound: args.forRound,
      openedAt,
    };
    await ctx.db.patch(args.campaignId, { bell });

    // Filed under the round on screen while the bell waits: the one that
    // just ended (or round 1, before the first bell).
    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: guard.campaign.round,
      source: "inngest",
      kind: "bell.opened",
      meta: args.meta as StepMeta,
      data: { bellId: args.bellId, forRound: args.forRound, openedAt },
      key,
    });
    return { applied: true as const, waiting: true as const, seq, openedAt };
  },
});

/** Read the bell from the ledger (events wake, the ledger decides). */
export const readBell = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    bellId: v.string(),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const campaign = await ctx.db.get(args.campaignId);
    const bell = campaign?.bell;
    if (!campaign || campaign.status !== "active") {
      // Nothing left to wait for.
      return { rung: false as const, gone: true as const };
    }
    if (!bell || bell.bellId !== args.bellId || bell.rungAt == null) {
      return { rung: false as const, gone: false as const };
    }
    return { rung: true as const, gone: false as const, rungAt: bell.rungAt };
  },
});

/**
 * Nobody rang in time: close the bell so the control goes away, and say so
 * in the feed. The round then starts anyway. Idempotent per bell id.
 */
export const closeBell = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    bellId: v.string(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `bell-close:${args.bellId}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return { applied: false as const, seq: existing.seq };
    }
    const campaign = await ctx.db.get(args.campaignId);
    const bell = campaign?.bell;
    if (!campaign || !bell || bell.bellId !== args.bellId || !bellIsOpen(bell)) {
      return { applied: false as const };
    }
    const closedAt = Date.now();
    await ctx.db.patch(args.campaignId, { bell: { ...bell, closedAt } });
    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: campaign.round,
      source: "inngest",
      kind: "bell.timeout",
      meta: args.meta as StepMeta,
      data: { bellId: args.bellId, forRound: bell.forRound, closedAt },
      key,
    });
    return { applied: true as const, seq };
  },
});
