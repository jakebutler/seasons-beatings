/**
 * Rate-limit / budget counters. Wired in M2 for /api/punch caps;
 * table exists now so later rounds and routes share one schema.
 */
import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireServiceSecret } from "./service";

export const bump = mutation({
  args: {
    secret: v.string(),
    key: v.string(),
    windowStart: v.number(),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);
    const existing = await ctx.db
      .query("limits")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .unique();
    if (existing && existing.windowStart === args.windowStart) {
      await ctx.db.patch(existing._id, { count: existing.count + 1 });
      return { count: existing.count + 1 };
    }
    if (existing) {
      await ctx.db.patch(existing._id, {
        windowStart: args.windowStart,
        count: 1,
      });
      return { count: 1 };
    }
    await ctx.db.insert("limits", {
      key: args.key,
      windowStart: args.windowStart,
      count: 1,
    });
    return { count: 1 };
  },
});
