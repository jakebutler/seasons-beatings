import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  campaigns: defineTable({
    token: v.string(),
    status: v.union(
      v.literal("active"),
      v.literal("completed"),
      v.literal("abandoned"),
    ),
    mode: v.union(v.literal("play"), v.literal("autoplay")),
    seed: v.string(),
    rulesVersion: v.string(),
    round: v.number(),
    attempt: v.number(),
    roundState: v.any(),
    spirit: v.number(),
    /** Present only on campaigns using stored runtime meters. */
    health: v.optional(v.number()),
    seq: v.number(),
    runId: v.optional(v.string()),
    variant: v.optional(v.union(v.literal("classic"), v.literal("warm"))),
    pepTalk: v.optional(v.string()),
    huggedAt: v.optional(v.number()),
    reaction: v.optional(v.union(v.literal("loved"), v.literal("humbug"))),
    /** Scores recorded for the receipt (immediate + deferred). */
    scores: v.optional(
      v.array(
        v.object({
          name: v.string(),
          value: v.any(),
          at: v.number(),
        }),
      ),
    ),
    mercyPasses: v.number(),
    abandonedReason: v.optional(
      v.union(v.literal("idle"), v.literal("outage")),
    ),
    /** Tip from round 3, consumed by round 4. */
    coachTip: v.optional(v.union(v.literal("block"), v.literal("dodge"))),
    /** The bell before the next round (see src/domain/bell.ts). */
    bell: v.optional(
      v.object({
        bellId: v.string(),
        forRound: v.number(),
        openedAt: v.number(),
        rungAt: v.optional(v.number()),
        inputId: v.optional(v.string()),
        closedAt: v.optional(v.number()),
      }),
    ),
  }).index("by_token", ["token"]),

  inputs: defineTable({
    campaignId: v.id("campaigns"),
    inputId: v.string(),
    round: v.number(),
    attempt: v.number(),
    kind: v.string(),
    payload: v.any(),
    status: v.union(
      v.literal("accepted"),
      v.literal("applied"),
      v.literal("superseded"),
      v.literal("rejected"),
    ),
  })
    .index("by_campaign_input", ["campaignId", "inputId"])
    .index("by_campaign_round", ["campaignId", "round"]),

  jobs: defineTable({
    campaignId: v.id("campaigns"),
    roundKey: v.string(),
    jobId: v.string(),
    kind: v.string(),
    lane: v.optional(v.string()),
    status: v.union(
      v.literal("pending"),
      v.literal("running"),
      v.literal("done"),
      v.literal("cancelled"),
      v.literal("failed"),
    ),
    startedAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
    runId: v.optional(v.string()),
    attempts: v.number(),
    result: v.optional(v.any()),
  })
    .index("by_job", ["jobId"])
    .index("by_round", ["roundKey"])
    .index("by_campaign", ["campaignId"]),

  runtimeEvents: defineTable({
    campaignId: v.id("campaigns"),
    seq: v.number(),
    round: v.number(),
    at: v.number(),
    source: v.union(v.literal("app"), v.literal("inngest")),
    kind: v.string(),
    fn: v.optional(v.string()),
    runId: v.optional(v.string()),
    step: v.optional(v.string()),
    /** Execution attempt (from the execution log or SDK), not the round replay. */
    attempt: v.optional(v.number()),
    /** Round replay number (1–3). */
    roundAttempt: v.optional(v.number()),
    health: v.optional(v.number()),
    spirit: v.optional(v.number()),
    data: v.optional(v.any()),
    key: v.optional(v.string()),
  })
    .index("by_campaign_seq", ["campaignId", "seq"])
    .index("by_campaign_key", ["campaignId", "key"]),

  /**
   * Append-only log of step-body / fault executions. Not idempotent: each call
   * inserts a row so evidence can count real runs (including retries).
   */
  executions: defineTable({
    campaignId: v.id("campaigns"),
    key: v.string(),
    at: v.number(),
    fn: v.optional(v.string()),
    runId: v.optional(v.string()),
    step: v.optional(v.string()),
    roundAttempt: v.optional(v.number()),
  }).index("by_campaign_key", ["campaignId", "key"]),

  evidence: defineTable({
    campaignId: v.id("campaigns"),
    primitive: v.number(),
    status: v.union(v.literal("observed"), v.literal("missing")),
    facts: v.any(),
    runIds: v.array(v.string()),
    key: v.optional(v.string()),
  })
    .index("by_campaign", ["campaignId"])
    .index("by_campaign_primitive", ["campaignId", "primitive"]),

  settings: defineTable({
    name: v.literal("dailyCampaignCap"),
    cap: v.number(),
  }).index("by_name", ["name"]),

  limits: defineTable({
    key: v.string(),
    windowStart: v.number(),
    count: v.number(),
  }).index("by_key", ["key"]),
});
