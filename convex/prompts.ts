import { v } from "convex/values";
import type { PromptState, RoundState } from "../src/domain/roundState";
import { mutation } from "./_generated/server";
import {
  appendExecution,
  appendRuntimeEvent,
  findKeyedEvent,
  guardActiveCampaign,
  metaArg,
  requireServiceSecret,
  type StepMeta,
} from "./service";

/**
 * Decide once per fault key whether this step should throw.
 * Every call is recorded in the execution log with a timestamp (append-only).
 * First call returns { trip: true }; later calls { trip: false }.
 */
export const tripFault = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    faultKey: v.string(),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const execKey = `fault:${args.faultKey}`;
    const exec = await appendExecution(ctx, {
      campaignId: args.campaignId,
      key: execKey,
      meta: args.meta as StepMeta,
    });

    const key = `fault:${args.faultKey}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return {
        trip: false as const,
        applied: false as const,
        seq: existing.seq,
        at: exec.at,
        executionAttempt: exec.attempt,
      };
    }

    const guard = await guardActiveCampaign(ctx, {
      campaignId: args.campaignId,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
    });
    if (!guard.ok) {
      // Stale/inactive: do not trip; let the step succeed as a no-op.
      return {
        trip: false as const,
        applied: false as const,
        reason: guard.reason,
        at: exec.at,
        executionAttempt: exec.attempt,
      };
    }

    // A step with several scripted faults has one fault key for each, so the
    // count for this key is always 1. The caller's own count of the step's
    // executions is the attempt that failed.
    const failedAttempt = Math.max(
      exec.attempt,
      (args.meta as StepMeta).attempt ?? 1,
    );
    const meta: StepMeta = {
      ...(args.meta as StepMeta),
      attempt: failedAttempt,
    };

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "fault.tripped",
      meta,
      data: { faultKey: args.faultKey, at: exec.at, executionAttempt: failedAttempt },
      key,
    });
    return {
      trip: true as const,
      applied: true as const,
      seq,
      at: exec.at,
      executionAttempt: exec.attempt,
    };
  },
});

export const openPrompt = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    promptId: v.string(),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    options: v.array(v.object({ id: v.string(), label: v.string() })),
    hint: v.optional(v.string()),
    /** Base roundState fields merged under the prompt. */
    baseState: v.any(),
    meta: metaArg,
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const key = `prompt-open:${args.promptId}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      const campaign = await ctx.db.get(args.campaignId);
      return {
        applied: false as const,
        seq: existing.seq,
        openedAt: (existing.data as { openedAt?: number } | undefined)?.openedAt,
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
    const prompt: PromptState = {
      promptId: args.promptId,
      options: args.options,
      hint: args.hint,
      openedAt,
    };
    const roundState = {
      ...(args.baseState as Record<string, unknown>),
      prompt,
    };

    await ctx.db.patch(args.campaignId, { roundState });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "prompt.opened",
      meta: args.meta as StepMeta,
      data: { promptId: args.promptId, openedAt },
      key,
    });
    return { applied: true as const, seq, openedAt, roundState };
  },
});

/** Read the answer for a prompt from the ledger (events wake, ledger decides). */
export const readAnswer = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    promptId: v.string(),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { answer: null };
    }
    const state = campaign.roundState as RoundState;
    if (!state || typeof state !== "object" || !("prompt" in state)) {
      return { answer: null };
    }
    const prompt = (state as { prompt?: PromptState }).prompt;
    if (!prompt || prompt.promptId !== args.promptId || !prompt.answer) {
      return { answer: null };
    }
    return {
      answer: {
        choice: prompt.answer.choice,
        inputId: prompt.answer.inputId,
        at: prompt.answer.at,
        eventId: `game/prompt.answered:${prompt.promptId}`,
      },
    };
  },
});
