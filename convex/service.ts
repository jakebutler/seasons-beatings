import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

export type StepMeta = {
  fn: string;
  runId: string;
  step: string;
  attempt: number;
};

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
  await ctx.db.insert("runtimeEvents", {
    campaignId: args.campaignId,
    seq,
    round: args.round,
    at: Date.now(),
    source: args.source,
    kind: args.kind,
    fn: args.meta?.fn,
    runId: args.meta?.runId,
    step: args.meta?.step,
    attempt: args.meta?.attempt,
    data: args.data,
    key: args.key,
  });
  await ctx.db.patch(args.campaignId, { seq });
  return { seq };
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
