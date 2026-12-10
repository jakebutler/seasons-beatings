/**
 * Fixed-window counters for campaign-start rate limits and the daily budget.
 * Keys never store a raw IP — callers pass a hash.
 */
import { v } from "convex/values";
import { mutation, type MutationCtx } from "./_generated/server";
import { requireServiceSecret } from "./service";

async function readCount(
  ctx: MutationCtx,
  key: string,
  windowStart: number,
): Promise<number> {
  const existing = await ctx.db
    .query("limits")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  if (!existing || existing.windowStart !== windowStart) {
    return 0;
  }
  return existing.count;
}

async function setCount(
  ctx: MutationCtx,
  key: string,
  windowStart: number,
  count: number,
): Promise<void> {
  const existing = await ctx.db
    .query("limits")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  if (existing) {
    await ctx.db.patch(existing._id, { windowStart, count });
  } else {
    await ctx.db.insert("limits", { key, windowStart, count });
  }
}

/**
 * Atomically consume one campaign start against the per-IP hour window and the
 * global daily cap. On reject, neither counter is bumped.
 */
export const consumeStart = mutation({
  args: {
    secret: v.string(),
    ipKey: v.string(),
    ipWindowStart: v.number(),
    ipLimit: v.number(),
    dailyKey: v.string(),
    dailyWindowStart: v.number(),
    dailyLimit: v.number(),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    if (args.ipLimit < 1 || args.dailyLimit < 1) {
      throw new Error("limits must be at least 1");
    }

    const ipCount = await readCount(ctx, args.ipKey, args.ipWindowStart);
    if (ipCount >= args.ipLimit) {
      return { ok: false as const, reason: "rate" as const };
    }

    const dailyCount = await readCount(
      ctx,
      args.dailyKey,
      args.dailyWindowStart,
    );
    if (dailyCount >= args.dailyLimit) {
      return { ok: false as const, reason: "capacity" as const };
    }

    const nextIp = ipCount + 1;
    const nextDaily = dailyCount + 1;
    await setCount(ctx, args.ipKey, args.ipWindowStart, nextIp);
    await setCount(ctx, args.dailyKey, args.dailyWindowStart, nextDaily);

    return {
      ok: true as const,
      ipCount: nextIp,
      dailyCount: nextDaily,
    };
  },
});

/** Low-level bump kept for tests / future callers. */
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
    } else {
      await ctx.db.insert("limits", {
        key: args.key,
        windowStart: args.windowStart,
        count: 1,
      });
    }
    return { count: 1 };
  },
});
