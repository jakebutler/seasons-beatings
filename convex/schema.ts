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
    seq: v.number(),
    runId: v.optional(v.string()),
    variant: v.optional(v.union(v.literal("classic"), v.literal("warm"))),
    reaction: v.optional(v.union(v.literal("loved"), v.literal("humbug"))),
    mercyPasses: v.number(),
    abandonedReason: v.optional(
      v.union(v.literal("idle"), v.literal("outage")),
    ),
  }).index("by_token", ["token"]),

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
    attempt: v.optional(v.number()),
    data: v.optional(v.any()),
    // Idempotency key for events written by service mutations; absent for app events
    key: v.optional(v.string()),
  })
    .index("by_campaign_seq", ["campaignId", "seq"])
    .index("by_campaign_key", ["campaignId", "key"]),
});
