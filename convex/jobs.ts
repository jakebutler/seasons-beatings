import { v } from "convex/values";
import { mutation } from "./_generated/server";
import {
  appendRuntimeEvent,
  findKeyedEvent,
  guardActiveCampaign,
  metaArg,
  requireServiceSecret,
  summarizeExecutions,
  type StepMeta,
} from "./service";

const terminal = new Set(["done", "cancelled", "failed"]);

/**
 * Create a job row. Idempotent by jobId: a repeat returns the existing row
 * without changing status or appending another feed event.
 */
export const create = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    jobId: v.string(),
    roundKey: v.string(),
    kind: v.string(),
    lane: v.optional(v.string()),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    meta: metaArg,
    result: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const existing = await ctx.db
      .query("jobs")
      .withIndex("by_job", (q) => q.eq("jobId", args.jobId))
      .unique();
    if (existing) {
      return {
        applied: false as const,
        jobId: existing.jobId,
        status: existing.status,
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

    await ctx.db.insert("jobs", {
      campaignId: args.campaignId,
      roundKey: args.roundKey,
      jobId: args.jobId,
      kind: args.kind,
      lane: args.lane,
      status: "pending",
      attempts: 0,
      result: args.result,
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "job.created",
      meta: args.meta as StepMeta,
      data: {
        jobId: args.jobId,
        roundKey: args.roundKey,
        kind: args.kind,
        lane: args.lane,
      },
      key: `job-create:${args.jobId}`,
    });

    return {
      applied: true as const,
      jobId: args.jobId,
      status: "pending" as const,
      seq,
    };
  },
});

/**
 * Mark a job running. Idempotent per runId: a second start for the same run
 * keeps the first startedAt.
 */
export const start = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    jobId: v.string(),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    meta: metaArg,
    executionKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const job = await ctx.db
      .query("jobs")
      .withIndex("by_job", (q) => q.eq("jobId", args.jobId))
      .unique();
    if (!job || job.campaignId !== args.campaignId) {
      return { applied: false as const, reason: "missing" as const };
    }

    if (terminal.has(job.status)) {
      return {
        applied: false as const,
        reason: "terminal" as const,
        startedAt: job.startedAt,
        runId: job.runId,
        attempts: job.attempts,
        status: job.status,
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

    const key = `job-start:${args.jobId}:${args.meta.runId}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      return {
        applied: false as const,
        startedAt: job.startedAt,
        runId: job.runId,
        attempts: job.attempts,
        status: job.status,
        seq: existing.seq,
      };
    }

    const startedAt = job.startedAt ?? Date.now();
    let attempts = job.attempts;
    if (args.executionKey) {
      const summary = await summarizeExecutions(ctx, {
        campaignId: args.campaignId,
        key: args.executionKey,
      });
      attempts = Math.max(attempts, summary.count, 1);
    } else {
      attempts = Math.max(job.attempts + 1, 1);
    }

    await ctx.db.patch(job._id, {
      status: "running",
      startedAt,
      runId: job.runId ?? args.meta.runId,
      attempts,
    });

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "job.started",
      meta: args.meta as StepMeta,
      data: {
        jobId: args.jobId,
        kind: job.kind,
        lane: job.lane,
        role: job.result?.role,
        express: job.result?.express,
        startedAt,
        attempts,
      },
      key,
    });

    return {
      applied: true as const,
      startedAt,
      runId: args.meta.runId,
      attempts,
      status: "running" as const,
      seq,
    };
  },
});

/**
 * Finish a job. When every job for the roundKey is terminal, exactly one
 * finishing call (and its retries) get `roundComplete: true`.
 */
export const finish = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    jobId: v.string(),
    status: v.union(
      v.literal("done"),
      v.literal("cancelled"),
      v.literal("failed"),
    ),
    result: v.optional(v.any()),
    expectedRound: v.optional(v.number()),
    expectedAttempt: v.optional(v.number()),
    meta: metaArg,
    executionKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const job = await ctx.db
      .query("jobs")
      .withIndex("by_job", (q) => q.eq("jobId", args.jobId))
      .unique();
    if (!job || job.campaignId !== args.campaignId) {
      return {
        applied: false as const,
        reason: "missing" as const,
        roundComplete: false as const,
        roundKey: "",
      };
    }

    const roundKey = job.roundKey;
    const completeKey = `round-complete:${roundKey}`;

    if (!terminal.has(job.status)) {
      if (args.expectedRound != null || args.expectedAttempt != null) {
        const guard = await guardActiveCampaign(ctx, {
          campaignId: args.campaignId,
          expectedRound: args.expectedRound,
          expectedAttempt: args.expectedAttempt,
        });
        if (!guard.ok) {
          return {
            applied: false as const,
            reason: guard.reason,
            roundComplete: false as const,
            roundKey,
          };
        }
      }

      let attempts = job.attempts;
      if (args.executionKey) {
        const summary = await summarizeExecutions(ctx, {
          campaignId: args.campaignId,
          key: args.executionKey,
        });
        attempts = Math.max(attempts, summary.count, 1);
      }

      const endedAt = Date.now();
      await ctx.db.patch(job._id, {
        status: args.status,
        endedAt,
        attempts,
        result: args.result ?? job.result,
        runId: job.runId ?? args.meta.runId,
        startedAt: job.startedAt ?? endedAt,
      });

      const finishKey = `job-finish:${args.jobId}`;
      const priorFinish = await findKeyedEvent(ctx, args.campaignId, finishKey);
      if (!priorFinish) {
        await appendRuntimeEvent(ctx, {
          campaignId: args.campaignId,
          round: args.expectedRound ?? 0,
          source: "inngest",
          kind: "job.finished",
          meta: args.meta as StepMeta,
          data: {
            jobId: args.jobId,
            kind: job.kind,
            lane: job.lane,
            role: (args.result ?? job.result)?.role,
            express: (args.result ?? job.result)?.express,
            status: args.status,
            endedAt,
            attempts,
          },
          key: finishKey,
        });
      }
    }

    const siblings = await ctx.db
      .query("jobs")
      .withIndex("by_round", (q) => q.eq("roundKey", roundKey))
      .collect();

    if (siblings.length === 0) {
      return {
        applied: true as const,
        roundComplete: false as const,
        roundKey,
      };
    }

    const allTerminal = siblings.every((s) => terminal.has(s.status));
    if (!allTerminal) {
      return {
        applied: true as const,
        roundComplete: false as const,
        roundKey,
      };
    }

    const existingComplete = await findKeyedEvent(
      ctx,
      args.campaignId,
      completeKey,
    );
    if (existingComplete) {
      const completer = (existingComplete.data as { jobId?: string } | undefined)
        ?.jobId;
      return {
        applied: false as const,
        roundComplete: completer === args.jobId,
        roundKey,
        seq: existingComplete.seq,
      };
    }

    const { seq } = await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound ?? 0,
      source: "inngest",
      kind: "round.complete",
      meta: args.meta as StepMeta,
      data: { roundKey, jobId: args.jobId },
      key: completeKey,
    });

    return {
      applied: true as const,
      roundComplete: true as const,
      roundKey,
      seq,
    };
  },
});

/**
 * Read the ledger for a roundKey. Used after waitForRound whether or not the
 * wake event arrived — events wake, the ledger decides.
 */
export const closeRound = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    roundKey: v.string(),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_round", (q) => q.eq("roundKey", args.roundKey))
      .collect();

    jobs.sort((a, b) => a.jobId.localeCompare(b.jobId));

    const completeKey = `round-complete:${args.roundKey}`;
    const completeEvent = await findKeyedEvent(
      ctx,
      args.campaignId,
      completeKey,
    );

    const allTerminal =
      jobs.length > 0 && jobs.every((j) => terminal.has(j.status));

    return {
      roundKey: args.roundKey,
      roundComplete: allTerminal && completeEvent != null,
      jobCount: jobs.length,
      jobs: jobs.map((j) => ({
        jobId: j.jobId,
        kind: j.kind,
        lane: j.lane,
        status: j.status,
        startedAt: j.startedAt,
        endedAt: j.endedAt,
        runId: j.runId,
        attempts: j.attempts,
        result: j.result,
      })),
    };
  },
});

/** List every job for a campaign (used when evidence spans attempts). */
export const listForCampaign = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    kind: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_campaign", (q) => q.eq("campaignId", args.campaignId))
      .collect();
    const filtered =
      args.kind == null ? jobs : jobs.filter((j) => j.kind === args.kind);
    filtered.sort((a, b) => a.jobId.localeCompare(b.jobId));
    return {
      jobs: filtered.map((j) => ({
        jobId: j.jobId,
        roundKey: j.roundKey,
        kind: j.kind,
        lane: j.lane,
        status: j.status,
        startedAt: j.startedAt,
        endedAt: j.endedAt,
        runId: j.runId,
        attempts: j.attempts,
        result: j.result,
      })),
    };
  },
});
