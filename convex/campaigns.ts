import { v } from "convex/values";
import { BELL_WAIT_MS, bellIsOpen, type BellState } from "../src/domain/bell";
import { ROUND_TABLE, stampsRuntimeMeters } from "../src/domain/rounds";
import type { InputWindow, RoundState } from "../src/domain/roundState";
import { mutation, query } from "./_generated/server";
import {
  appendRuntimeEvent,
  findKeyedEvent,
  guardActiveCampaign,
  metaArg,
  requireServiceSecret,
  type StepMeta,
} from "./service";

const RULES_VERSION = "m4-primetime";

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
 * Idempotent step recorder kept for M0 compat / generic feed rows.
 * Same key twice: state and feed change once.
 */
export const recordStep = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    key: v.string(),
    kind: v.string(),
    meta: metaArg,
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
    const round =
      args.key === "start" && !campaign.runId ? 1 : campaign.round;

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

/** Bind the parent run id and move the campaign onto round 1. */
export const startCampaign = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = "start";
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return { applied: false as const, seq: existing.seq };
    }

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign || campaign.status !== "active") {
      return { applied: false as const, reason: "inactive" as const };
    }

    await ctx.db.patch(args.campaignId, {
      runId: args.meta.runId,
      round: 1,
      attempt: 1,
      roundState: {},
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: 1,
      source: "inngest",
      kind: "step.completed",
      meta: args.meta as StepMeta,
      data: { message: "Campaign started" },
      key,
    });
    return { applied: true as const, seq };
  },
});

/** Set round/attempt/roundState at the start of an attempt. */
export const beginRound = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    round: v.number(),
    attempt: v.number(),
    roundState: v.any(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `begin:r${args.round}:a${args.attempt}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return { applied: false as const, seq: existing.seq };
    }

    const guard = await guardActiveCampaign(ctx, {
      campaignId: args.campaignId,
    });
    if (!guard.ok) {
      return { applied: false as const, reason: guard.reason };
    }

    await ctx.db.patch(args.campaignId, {
      round: args.round,
      attempt: args.attempt,
      roundState: args.roundState,
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.round,
      source: "inngest",
      kind: "round.begun",
      meta: args.meta as StepMeta,
      data: { attempt: args.attempt },
      key,
    });
    return { applied: true as const, seq };
  },
});

export const completeCampaign = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = "complete";
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return { applied: false as const, seq: existing.seq };
    }

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign || campaign.status !== "active") {
      return { applied: false as const, reason: "inactive" as const };
    }

    await ctx.db.patch(args.campaignId, {
      status: "completed",
      roundState: {},
      spirit: Math.min(100, campaign.spirit + 20),
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: campaign.round,
      source: "inngest",
      kind: "campaign.completed",
      meta: args.meta as StepMeta,
      key,
    });
    return { applied: true as const, seq };
  },
});

export const abandonCampaign = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    reason: v.union(v.literal("idle"), v.literal("outage")),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `abandon:${args.reason}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return { applied: false as const, seq: existing.seq };
    }

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { applied: false as const, reason: "missing" as const };
    }
    if (campaign.status !== "active") {
      return { applied: false as const, reason: "inactive" as const };
    }

    await ctx.db.patch(args.campaignId, {
      status: "abandoned",
      abandonedReason: args.reason,
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: campaign.round,
      source: "inngest",
      kind: "campaign.abandoned",
      meta: args.meta as StepMeta,
      data: { reason: args.reason },
      key,
    });
    return { applied: true as const, seq };
  },
});

export const recordMercy = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    round: v.number(),
    attempt: v.number(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `mercy:r${args.round}:a${args.attempt}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return { applied: false as const, seq: existing.seq };
    }

    const guard = await guardActiveCampaign(ctx, {
      campaignId: args.campaignId,
      expectedRound: args.round,
      expectedAttempt: args.attempt,
    });
    if (!guard.ok) {
      return { applied: false as const, reason: guard.reason };
    }

    await ctx.db.patch(args.campaignId, {
      mercyPasses: guard.campaign.mercyPasses + 1,
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.round,
      source: "inngest",
      kind: "mercy.granted",
      meta: args.meta as StepMeta,
      key,
    });
    return { applied: true as const, seq };
  },
});

/** Patch roundState for the current round/attempt (idempotent by key). */
export const patchRoundState = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    key: v.string(),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    roundState: v.any(),
    kind: v.string(),
    meta: metaArg,
    data: v.optional(v.any()),
    coachTip: v.optional(v.union(v.literal("block"), v.literal("dodge"))),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const existing = await findKeyedEvent(ctx, args.campaignId, args.key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      return {
        applied: false as const,
        seq: existing.seq,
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

    const patch: Record<string, unknown> = {
      roundState: args.roundState,
    };
    if (args.coachTip) {
      patch.coachTip = args.coachTip;
    }
    await ctx.db.patch(args.campaignId, patch);

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: args.kind,
      meta: args.meta as StepMeta,
      data: args.data,
      key: args.key,
    });
    return { applied: true as const, seq, roundState: args.roundState };
  },
});

/** Service-only snapshot for Inngest steps (seed, tip, roundState). */
export const getCampaign = mutation({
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
      seed: campaign.seed,
      status: campaign.status,
      round: campaign.round,
      attempt: campaign.attempt,
      roundState: campaign.roundState,
      coachTip: campaign.coachTip,
      runId: campaign.runId,
      mercyPasses: campaign.mercyPasses,
      mode: campaign.mode,
      variant: campaign.variant,
      pepTalk: campaign.pepTalk,
      reaction: campaign.reaction,
      huggedAt: campaign.huggedAt,
      scores: campaign.scores ?? [],
    };
  },
});

/**
 * Public aggregate of experiment variant vs reaction for the receipt tally.
 * Returns counts only — never tokens, seeds, or run ids.
 */
export const reactionTally = query({
  args: {},
  handler: async (ctx) => {
    const empty = { loved: 0, humbug: 0, total: 0 };
    const tallies = {
      warm: { ...empty },
      classic: { ...empty },
    };

    const campaigns = await ctx.db.query("campaigns").collect();
    for (const c of campaigns) {
      if (c.variant !== "warm" && c.variant !== "classic") continue;
      if (c.reaction !== "loved" && c.reaction !== "humbug") continue;
      const bucket = tallies[c.variant];
      bucket[c.reaction] += 1;
      bucket.total += 1;
    }

    return tallies;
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

    const events = (
      await ctx.db
        .query("runtimeEvents")
        .withIndex("by_campaign_seq", (q) => q.eq("campaignId", campaign._id))
        .order("desc")
        .take(400)
    ).reverse();

    const evidenceRows = await ctx.db
      .query("evidence")
      .withIndex("by_campaign", (q) => q.eq("campaignId", campaign._id))
      .collect();
    evidenceRows.sort((a, b) => a.primitive - b.primitive);

    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_campaign", (q) => q.eq("campaignId", campaign._id))
      .collect();
    jobs.sort((a, b) => a.jobId.localeCompare(b.jobId));

    const inputRows = await ctx.db
      .query("inputs")
      .withIndex("by_campaign_round", (q) => q.eq("campaignId", campaign._id))
      .collect();
    inputRows.sort((a, b) => a._creationTime - b._creationTime);

    const def =
      campaign.round >= 1 && campaign.round <= 12
        ? ROUND_TABLE.find((r) => r.n === campaign.round)
        : undefined;

    const roundState = campaign.roundState as RoundState;
    const control = buildControl(campaign, roundState);

    const healthFromRound = Math.max(
      0,
      100 - Math.max(0, campaign.round - 1) * (100 / 12),
    );

    return {
      status: campaign.status,
      abandonedReason: campaign.abandonedReason,
      mode: campaign.mode,
      round: campaign.round,
      attempt: campaign.attempt,
      mercy: campaign.attempt === 3,
      spirit: campaign.spirit,
      opponent: {
        id: def?.opponentId ?? "unknown",
        name: def?.opponentName ?? "Unknown",
        health: stampsRuntimeMeters(campaign.rulesVersion) && campaign.health != null
          ? campaign.health
          : Math.round(healthFromRound),
      },
      control,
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
        roundAttempt: e.roundAttempt,
        ...(e.health != null ? { health: e.health } : {}),
        ...(e.spirit != null ? { spirit: e.spirit } : {}),
        data: e.data as Record<string, unknown> | undefined,
      })),
      evidence: evidenceRows.map((e) => ({
        primitive: e.primitive,
        status: e.status,
        facts: e.facts as Record<string, unknown>,
        runIds: e.runIds,
      })),
      // Read-only ledger for queue strips / clone lanes / charge status (M2b).
      jobs: jobs.map((j) => ({
        jobId: j.jobId,
        roundKey: j.roundKey,
        kind: j.kind,
        lane: j.lane,
        status: j.status,
        startedAt: j.startedAt,
        endedAt: j.endedAt,
        runId: j.runId,
        attempts: j.attempts,
        result: j.result as Record<string, unknown> | undefined,
      })),
      inputs: inputRows.map((row) => ({
        inputId: row.inputId,
        round: row.round,
        kind: row.kind,
        status: row.status,
        payload: row.payload as Record<string, unknown> | undefined,
      })),
      finale:
        campaign.variant != null
          ? {
              variant: campaign.variant,
              pepTalk: campaign.pepTalk ?? "",
              reaction: campaign.reaction,
            }
          : undefined,
      scores: campaign.scores ?? [],
      // seed stays server-only — clients must not compute the right answer
      coachTip: campaign.coachTip,
      runId: campaign.runId,
      createdAt: campaign._creationTime,
      huggedAt: campaign.huggedAt,
    };
  },
});

const PROMPT_ENABLE_DELAY_MS = 800;

function buildControl(
  campaign: {
    status: string;
    reaction?: "loved" | "humbug";
    bell?: BellState;
  },
  roundState: RoundState,
):
  | { type: "watch" }
  | {
      type: "bell";
      /** The round that starts when the bell is rung. */
      forRound: number;
      openedAt: number;
      enabledAt: number;
      /** When the workflow stops waiting and starts the round anyway. */
      closesAt: number;
    }
  | {
      type: "prompt";
      options: { id: string; label: string }[];
      hint?: string;
      enabledAt: number;
    }
  | { type: "mash"; kind: "jab" | "charge" | "combo"; accepted: number; cap: number; closesAt?: number }
  | { type: "cancel"; landsAt: number }
  | { type: "react" } {
  if (campaign.status === "completed" && !campaign.reaction) {
    return { type: "react" };
  }
  if (campaign.status !== "active") {
    return { type: "watch" };
  }

  if (bellIsOpen(campaign.bell)) {
    const bell = campaign.bell;
    return {
      type: "bell",
      forRound: bell.forRound,
      openedAt: bell.openedAt,
      // Same delay as prompts: it covers the gap before the wait registers.
      enabledAt: bell.openedAt + PROMPT_ENABLE_DELAY_MS,
      closesAt: bell.openedAt + BELL_WAIT_MS,
    };
  }

  if (
    roundState &&
    typeof roundState === "object" &&
    "kind" in roundState
  ) {
    if (
      roundState.kind === "hardstop" ||
      roundState.kind === "listener" ||
      roundState.kind === "queue"
    ) {
      const prompt = roundState.prompt;
      if (prompt && !prompt.answer) {
        return {
          type: "prompt",
          options: prompt.options,
          hint: prompt.hint,
          enabledAt: prompt.openedAt + PROMPT_ENABLE_DELAY_MS,
        };
      }
    }

    if (
      roundState.kind === "snooze" &&
      roundState.windupStatus === "pending"
    ) {
      return { type: "cancel", landsAt: roundState.landsAt };
    }

    if (
      (roundState.kind === "dasher" ||
        roundState.kind === "kraken" ||
        roundState.kind === "cassidy") &&
      "window" in roundState
    ) {
      const window = roundState.window as InputWindow | undefined;
      if (window && !window.closed && Date.now() <= window.closesAt) {
        return {
          type: "mash",
          kind: window.kind,
          accepted: window.accepted,
          cap: window.cap,
          closesAt: window.closesAt,
        };
      }
    }

    if (roundState.kind === "santa") {
      const prompt = roundState.prompt;
      if (prompt && !prompt.answer) {
        return {
          type: "prompt",
          options: prompt.options,
          hint: prompt.hint,
          enabledAt: prompt.openedAt + PROMPT_ENABLE_DELAY_MS,
        };
      }
    }
  }

  return { type: "watch" };
}
