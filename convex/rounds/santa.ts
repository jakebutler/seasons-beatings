import { v } from "convex/values";
import {
  CLASSIC_PEP,
  WARM_PEP,
  type PepVariant,
  type Round12State,
} from "../../src/domain/roundState";
import { stampsRuntimeMeters } from "../../src/domain/rounds";
import { mutation } from "../_generated/server";
import {
  appendRuntimeEvent,
  findKeyedEvent,
  guardActiveCampaign,
  metaArg,
  requireServiceSecret,
  type StepMeta,
} from "../service";

export const pepTalk = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    variant: v.union(v.literal("classic"), v.literal("warm")),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `pep-talk:${args.variant}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      return {
        applied: false as const,
        variant: args.variant,
        pepTalk: campaign?.pepTalk ?? pepText(args.variant),
        seq: existing.seq,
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

    const text = pepText(args.variant);
    const prior = (guard.campaign.roundState ?? {}) as Round12State;
    const roundState: Round12State = {
      ...prior,
      kind: "santa",
      variant: args.variant,
      pepTalk: text,
    };

    await ctx.db.patch(args.campaignId, {
      variant: args.variant,
      pepTalk: text,
      roundState,
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: 12,
      source: "inngest",
      kind: "pep.talk",
      meta: args.meta as StepMeta,
      data: { variant: args.variant, pepTalk: text },
      key,
    });

    return {
      applied: true as const,
      variant: args.variant as PepVariant,
      pepTalk: text,
      seq,
    };
  },
});

export const commitHug = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = "hug";
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      const data = existing.data as
        | { huggedAt?: number; damage?: number }
        | undefined;
      return {
        applied: false as const,
        seq: existing.seq,
        mercyPasses: campaign?.mercyPasses ?? 0,
        huggedAt: data?.huggedAt,
        damage: data?.damage ?? 0,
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

    const huggedAt = Date.now();
    const prior = (guard.campaign.roundState ?? {}) as Round12State;
    const roundState: Round12State = {
      ...prior,
      kind: "santa",
      hugged: true,
    };

    await ctx.db.patch(args.campaignId, {
      roundState,
      huggedAt,
      // Keep the historical hug reset only for campaigns without meter rules.
      ...(!stampsRuntimeMeters(guard.campaign.rulesVersion) ? { spirit: 100 } : {}),
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: 12,
      source: "inngest",
      kind: "hug.committed",
      meta: args.meta as StepMeta,
      data: {
        huggedAt,
        mercyPasses: guard.campaign.mercyPasses,
        /** Honest receipt line: the hug dealt no damage. */
        damage: 0,
      },
      key,
    });

    return {
      applied: true as const,
      seq,
      mercyPasses: guard.campaign.mercyPasses,
      huggedAt,
      damage: 0 as const,
    };
  },
});

/**
 * Record a score fact for the receipt / verify:campaign.
 * Idempotent by (campaignId, name).
 */
export const recordScore = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    name: v.string(),
    value: v.any(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `score:${args.name}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return {
        applied: false as const,
        seq: existing.seq,
        name: args.name,
        value: (existing.data as { value?: unknown })?.value ?? args.value,
      };
    }

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { applied: false as const, reason: "missing" as const };
    }

    const priorScores =
      (campaign.scores as Array<{ name: string; value: unknown; at: number }>) ??
      [];
    const at = Date.now();
    const scores = [
      ...priorScores.filter((s) => s.name !== args.name),
      { name: args.name, value: args.value, at },
    ];
    await ctx.db.patch(args.campaignId, { scores });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: campaign.round,
      source: "inngest",
      kind: "score.recorded",
      meta: args.meta as StepMeta,
      data: { name: args.name, value: args.value, at },
      key,
    });

    return {
      applied: true as const,
      seq,
      name: args.name,
      value: args.value,
    };
  },
});

/** Read reaction + scores for the deferred scorer (ledger before wait). */
export const readFinale = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return null;
    }
    return {
      status: campaign.status,
      reaction: campaign.reaction ?? null,
      variant: campaign.variant ?? null,
      pepTalk: campaign.pepTalk ?? null,
      huggedAt: campaign.huggedAt ?? null,
      scores: campaign.scores ?? [],
      mercyPasses: campaign.mercyPasses,
    };
  },
});

function pepText(variant: "classic" | "warm"): string {
  return variant === "classic" ? CLASSIC_PEP : WARM_PEP;
}
