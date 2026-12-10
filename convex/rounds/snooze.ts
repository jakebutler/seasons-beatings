import { v } from "convex/values";
import type { Round5State } from "../../src/domain/roundState";
import { mutation } from "../_generated/server";
import {
  appendRuntimeEvent,
  findKeyedEvent,
  guardActiveCampaign,
  metaArg,
  requireServiceSecret,
  type StepMeta,
} from "../service";

/**
 * Open the round-5 windup: pending in Convex, cancel control visible, landsAt set.
 * Idempotent by windupId.
 */
export const openWindup = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    windupId: v.string(),
    jobId: v.string(),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    sleepMs: v.number(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `windup-open:${args.windupId}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      const state = campaign?.roundState as Round5State | undefined;
      return {
        applied: false as const,
        seq: existing.seq,
        landsAt: state?.landsAt,
        roundState: campaign?.roundState,
      };
    }

    const guard = await guardActiveCampaign(ctx, {
      campaignId: args.campaignId,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
    });
    if (!guard.ok) {
      return { applied: false as const, reason: guard.reason };
    }

    const openedAt = Date.now();
    const landsAt = openedAt + args.sleepMs;
    const roundState: Round5State = {
      kind: "snooze",
      windupId: args.windupId,
      jobId: args.jobId,
      windupStatus: "pending",
      openedAt,
      landsAt,
    };
    await ctx.db.patch(args.campaignId, { roundState });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "windup.opened",
      meta: args.meta as StepMeta,
      data: {
        windupId: args.windupId,
        jobId: args.jobId,
        landsAt,
      },
      key,
    });
    return { applied: true as const, seq, landsAt, roundState };
  },
});

/**
 * Player (or mercy) cancel. Succeeds only while windup is pending.
 * Marks cancelled before the caller sends windup.cancelled.
 */
export const cancelWindup = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    windupId: v.string(),
    expectedRound: v.optional(v.number()),
    expectedAttempt: v.optional(v.number()),
    meta: v.optional(metaArg),
    /** When called from inputs.accept there is no step meta. */
    source: v.optional(v.union(v.literal("input"), v.literal("inngest"))),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign || campaign.status !== "active") {
      return { ok: false as const, reason: "inactive" as const };
    }

    const state = campaign.roundState as Round5State | undefined;
    if (
      !state ||
      state.kind !== "snooze" ||
      state.windupId !== args.windupId
    ) {
      return { ok: false as const, reason: "not-open" as const };
    }

    if (state.windupStatus === "cancelled" || state.windupStatus === "cancel-confirmed") {
      return {
        ok: true as const,
        already: true as const,
        windupStatus: state.windupStatus,
        landsAt: state.landsAt,
      };
    }

    if (state.windupStatus !== "pending") {
      // Landed first — cancel loses the race.
      return {
        ok: false as const,
        reason: "already-landed" as const,
        windupStatus: state.windupStatus,
      };
    }

    if (
      args.expectedRound != null &&
      campaign.round !== args.expectedRound
    ) {
      return { ok: false as const, reason: "stale" as const };
    }
    if (
      args.expectedAttempt != null &&
      campaign.attempt !== args.expectedAttempt
    ) {
      return { ok: false as const, reason: "stale" as const };
    }

    const next: Round5State = {
      ...state,
      windupStatus: "cancelled",
      cancelledAt: Date.now(),
    };
    await ctx.db.patch(args.campaignId, { roundState: next });

    await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: campaign.round,
      source: args.source === "input" ? "app" : "inngest",
      kind: "windup.cancelled",
      meta: args.meta as StepMeta | undefined,
      data: { windupId: args.windupId },
      key: `windup-cancel:${args.windupId}`,
    });

    return {
      ok: true as const,
      already: false as const,
      windupStatus: "cancelled" as const,
      landsAt: state.landsAt,
      jobId: state.jobId,
    };
  },
});

/**
 * Haymaker landing. Applies damage only if windup is still pending.
 * Cancel vs land: whichever write commits first wins.
 */
export const landHaymaker = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    windupId: v.string(),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const key = `windup-land:${args.windupId}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      const state = campaign?.roundState as Round5State | undefined;
      return {
        applied: false as const,
        landed: state?.windupStatus === "landed",
        damage: state?.damage ?? 0,
        windupStatus: state?.windupStatus,
        seq: existing.seq,
      };
    }

    const guard = await guardActiveCampaign(ctx, {
      campaignId: args.campaignId,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
    });
    if (!guard.ok) {
      return { applied: false as const, reason: guard.reason, landed: false as const };
    }

    const state = guard.campaign.roundState as Round5State | undefined;
    if (
      !state ||
      state.kind !== "snooze" ||
      state.windupId !== args.windupId
    ) {
      return { applied: false as const, reason: "not-open" as const, landed: false as const };
    }

    if (state.windupStatus !== "pending") {
      // Cancel (or prior land) won.
      const { seq } = await appendRuntimeEvent(ctx, {
        campaignId: args.campaignId,
        round: args.expectedRound,
        source: "inngest",
        kind: "windup.land-skipped",
        meta: args.meta as StepMeta,
        data: {
          windupId: args.windupId,
          windupStatus: state.windupStatus,
        },
        key,
      });
      return {
        applied: true as const,
        landed: false as const,
        damage: 0,
        windupStatus: state.windupStatus,
        seq,
      };
    }

    const next: Round5State = {
      ...state,
      windupStatus: "landed",
      damage: 1,
      landedRunId: args.meta.runId,
      landedAt: Date.now(),
    };
    await ctx.db.patch(args.campaignId, { roundState: next });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "windup.landed",
      meta: args.meta as StepMeta,
      data: {
        windupId: args.windupId,
        damage: 1,
        runId: args.meta.runId,
      },
      key,
    });

    return {
      applied: true as const,
      landed: true as const,
      damage: 1,
      windupStatus: "landed" as const,
      jobId: state.jobId,
      seq,
    };
  },
});

/**
 * Listener confirms cancel after inngest/function.cancelled.
 * Idempotent by windupId.
 */
export const confirmCancel = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    windupId: v.string(),
    cancelledRunId: v.string(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const key = `windup-confirm:${args.windupId}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      const state = campaign?.roundState as Round5State | undefined;
      return {
        applied: false as const,
        seq: existing.seq,
        jobId: state?.jobId,
        windupStatus: state?.windupStatus,
      };
    }

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { applied: false as const, reason: "missing" as const };
    }

    const state = campaign.roundState as Round5State | undefined;
    if (
      !state ||
      state.kind !== "snooze" ||
      state.windupId !== args.windupId
    ) {
      return { applied: false as const, reason: "not-open" as const };
    }

    // Only confirm if cancel won (or is still pending — cancelOn can beat the
    // Convex cancel mark in theory; treat pending+cancelled-run as cancel win).
    if (state.windupStatus === "landed") {
      const { seq } = await appendRuntimeEvent(ctx, {
        campaignId: args.campaignId,
        round: campaign.round,
        source: "inngest",
        kind: "windup.cancel-ignored",
        meta: args.meta as StepMeta,
        data: {
          windupId: args.windupId,
          cancelledRunId: args.cancelledRunId,
        },
        key,
      });
      return {
        applied: true as const,
        confirmed: false as const,
        windupStatus: "landed" as const,
        jobId: state.jobId,
        seq,
      };
    }

    const next: Round5State = {
      ...state,
      windupStatus: "cancel-confirmed",
      cancelledRunId: args.cancelledRunId,
      confirmedAt: Date.now(),
      damage: 0,
    };
    await ctx.db.patch(args.campaignId, { roundState: next });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: campaign.round,
      source: "inngest",
      kind: "run.cancelled",
      meta: args.meta as StepMeta,
      data: {
        windupId: args.windupId,
        cancelledRunId: args.cancelledRunId,
      },
      key,
    });

    return {
      applied: true as const,
      confirmed: true as const,
      windupStatus: "cancel-confirmed" as const,
      jobId: state.jobId,
      seq,
    };
  },
});
