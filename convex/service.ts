import { v } from "convex/values";
import { nextMeters } from "../src/domain/meters";
import { stampsRuntimeMeters } from "../src/domain/rounds";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

export type StepMeta = {
  fn: string;
  runId: string;
  step: string;
  /** Execution attempt from the log count or SDK `attempt` where meaningful. */
  attempt: number;
  /** Round replay number (1–3). */
  roundAttempt: number;
};

/** Shared Convex validator for service-mutation meta. */
export const metaArg = v.object({
  fn: v.string(),
  runId: v.string(),
  step: v.string(),
  attempt: v.number(),
  roundAttempt: v.number(),
});

export type GuardResult =
  | { ok: true; campaign: Doc<"campaigns"> }
  | { ok: false; reason: "missing" | "inactive" | "stale"; campaign?: Doc<"campaigns"> };

export function requireServiceSecret(secret: string): void {
  const expected = process.env.SERVICE_SECRET;
  if (!expected || secret !== expected) {
    throw new Error("Unauthorized");
  }
}

/**
 * Append a runtime event and bump the campaign seq in the same transaction.
 * Caller is responsible for idempotency checks before calling.
 */
export async function appendRuntimeEvent(
  ctx: MutationCtx,
  args: {
    campaignId: Id<"campaigns">;
    round: number;
    source: "app" | "inngest";
    kind: string;
    meta?: StepMeta;
    data?: Record<string, unknown>;
    key?: string;
  },
): Promise<{ seq: number }> {
  const campaign = await ctx.db.get(args.campaignId);
  if (!campaign) {
    throw new Error("Campaign not found");
  }

  const seq = campaign.seq + 1;
  const meters = stampsRuntimeMeters(campaign.rulesVersion)
    ? nextMeters({ health: campaign.health ?? 100, spirit: campaign.spirit }, args)
    : {};
  await ctx.db.insert("runtimeEvents", {
    campaignId: args.campaignId,
    seq,
    ...meters,
    round: args.round,
    at: Date.now(),
    source: args.source,
    kind: args.kind,
    fn: args.meta?.fn,
    runId: args.meta?.runId,
    step: args.meta?.step,
    attempt: args.meta?.attempt,
    roundAttempt: args.meta?.roundAttempt,
    data: args.data,
    key: args.key,
  });
  await ctx.db.patch(args.campaignId, { seq, ...meters });
  return { seq };
}

/**
 * Append one execution-log row for `key` and return the new count.
 * Not idempotent — a re-executed step body must call this again.
 */
export async function appendExecution(
  ctx: MutationCtx,
  args: {
    campaignId: Id<"campaigns">;
    key: string;
    meta?: StepMeta;
  },
): Promise<{ count: number; at: number; attempt: number }> {
  const at = Date.now();
  await ctx.db.insert("executions", {
    campaignId: args.campaignId,
    key: args.key,
    at,
    fn: args.meta?.fn,
    runId: args.meta?.runId,
    step: args.meta?.step,
    roundAttempt: args.meta?.roundAttempt,
  });
  const rows = await ctx.db
    .query("executions")
    .withIndex("by_campaign_key", (q) =>
      q.eq("campaignId", args.campaignId).eq("key", args.key),
    )
    .collect();
  const count = rows.length;
  return { count, at, attempt: count };
}

/** Count and timestamps for one execution key (evidence close steps). */
export async function summarizeExecutions(
  ctx: MutationCtx,
  args: { campaignId: Id<"campaigns">; key: string },
): Promise<{ count: number; ats: number[] }> {
  const rows = await ctx.db
    .query("executions")
    .withIndex("by_campaign_key", (q) =>
      q.eq("campaignId", args.campaignId).eq("key", args.key),
    )
    .collect();
  rows.sort((a, b) => a.at - b.at);
  return { count: rows.length, ats: rows.map((r) => r.at) };
}

/** The runtime event already written under this idempotency key, if any. */
export async function findKeyedEvent(
  ctx: MutationCtx,
  campaignId: Id<"campaigns">,
  key: string,
) {
  return ctx.db
    .query("runtimeEvents")
    .withIndex("by_campaign_key", (q) =>
      q.eq("campaignId", campaignId).eq("key", key),
    )
    .unique();
}

/**
 * Active campaign on the expected round/attempt, or a no-op reason.
 * Pass expectedRound/expectedAttempt as null to skip that check.
 */
export async function guardActiveCampaign(
  ctx: MutationCtx,
  args: {
    campaignId: Id<"campaigns">;
    expectedRound?: number | null;
    expectedAttempt?: number | null;
  },
): Promise<GuardResult> {
  const campaign = await ctx.db.get(args.campaignId);
  if (!campaign) {
    return { ok: false, reason: "missing" };
  }
  if (campaign.status !== "active") {
    return { ok: false, reason: "inactive", campaign };
  }
  if (
    args.expectedRound != null &&
    campaign.round !== args.expectedRound
  ) {
    return { ok: false, reason: "stale", campaign };
  }
  if (
    args.expectedAttempt != null &&
    campaign.attempt !== args.expectedAttempt
  ) {
    return { ok: false, reason: "stale", campaign };
  }
  return { ok: true, campaign };
}

export const metaValidator = {
  fn: "string" as const,
  // used with v.object in mutations
};
