import { v } from "convex/values";
import type { InputWindow, MashKind, RoundState } from "../src/domain/roundState";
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
 * Open a mash input window on the current roundState.
 * Idempotent by key: a repeat returns the existing window.
 */
export const openWindow = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    key: v.string(),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    kind: v.union(
      v.literal("jab"),
      v.literal("charge"),
      v.literal("combo"),
    ),
    cap: v.number(),
    durationMs: v.number(),
    roundKey: v.string(),
    /** Extra roundState fields merged with the window (releaseJobId, etc.). */
    baseState: v.any(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const existing = await findKeyedEvent(ctx, args.campaignId, args.key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      const state = campaign?.roundState as RoundState;
      const window = getWindow(state);
      return {
        applied: false as const,
        seq: existing.seq,
        window,
        roundState: state,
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

    const now = Date.now();
    const window: InputWindow = {
      kind: args.kind as MashKind,
      cap: args.cap,
      accepted: 0,
      openedAt: now,
      closesAt: now + args.durationMs,
      closed: false,
      roundKey: args.roundKey,
    };

    const roundState = {
      ...(args.baseState as object),
      window,
    };

    await ctx.db.patch(args.campaignId, { roundState });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "window.opened",
      meta: args.meta as StepMeta,
      data: {
        mashKind: args.kind,
        cap: args.cap,
        closesAt: window.closesAt,
        roundKey: args.roundKey,
      },
      key: args.key,
    });

    return {
      applied: true as const,
      seq,
      window,
      roundState,
    };
  },
});

/**
 * Close the open mash window. Inputs after this are rejected as not-open.
 * Idempotent by key.
 */
export const closeWindow = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    key: v.string(),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const existing = await findKeyedEvent(ctx, args.campaignId, args.key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      const state = campaign?.roundState as RoundState;
      return {
        applied: false as const,
        seq: existing.seq,
        accepted: getWindow(state)?.accepted ?? 0,
        roundState: state,
        rulesVersion: campaign?.rulesVersion,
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

    const state = guard.campaign.roundState as RoundState & {
      window?: InputWindow;
    };
    const window = state.window;
    if (!window) {
      return { applied: false as const, reason: "no-window" as const };
    }

    const nextWindow: InputWindow = { ...window, closed: true };
    const roundState = { ...state, window: nextWindow };
    await ctx.db.patch(args.campaignId, { roundState });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "window.closed",
      meta: args.meta as StepMeta,
      data: {
        mashKind: window.kind,
        accepted: window.accepted,
        roundKey: window.roundKey,
      },
      key: args.key,
    });

    return {
      applied: true as const,
      seq,
      accepted: window.accepted,
      roundState,
      rulesVersion: guard.campaign.rulesVersion,
    };
  },
});

/** Read the current window without mutating (used by parent after close). */
export const readWindow = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { window: null };
    }
    return { window: getWindow(campaign.roundState as RoundState) };
  },
});

function getWindow(state: RoundState | undefined): InputWindow | null {
  if (!state || typeof state !== "object" || !("window" in state)) {
    return null;
  }
  const window = (state as { window?: InputWindow }).window;
  return window ?? null;
}
