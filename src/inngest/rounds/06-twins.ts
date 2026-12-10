import {
  noOverlapWithinLane,
  round6Observed,
  someCrossLaneOverlap,
  type JobInterval,
  type Round6Facts,
} from "../../domain/evidence";
import { jobWorkKey } from "../../domain/executionKeys";
import { roundKey } from "../../domain/rounds";
import type { Round6State } from "../../domain/roundState";
import { inngest } from "../client";
import { twinPunchConfig } from "../config";
import { roundResolved, twinPunchRequested } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { waitForRound } from "../patterns";
import { store } from "../store";

async function hold(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

const LANES = ["left", "right"] as const;

export const twinPunch = inngest.createFunction(
  {
    id: twinPunchConfig.id,
    triggers: [twinPunchRequested],
    retries: twinPunchConfig.retries,
    concurrency: twinPunchConfig.concurrency,
  },
  async ({ event, step, runId }) => {
    const { campaignId, roundKey: rk, jobId, lane } = event.data;
    const campaign = await step.run("load", () =>
      store.getCampaign({ campaignId }),
    );
    const attempt = campaign?.attempt ?? 1;
    const execKey = jobWorkKey(jobId);

    const done = await step.run("work", async () => {
      const exec = await store.recordExecution({
        campaignId,
        key: execKey,
        meta: {
          fn: twinPunchConfig.id,
          runId,
          step: "work",
          attempt: 1,
          roundAttempt: attempt,
        },
      });
      await store.startJob({
        campaignId,
        jobId,
        expectedRound: 6,
        expectedAttempt: attempt,
        meta: {
          fn: twinPunchConfig.id,
          runId,
          step: "work",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });

      // Real awaited work so concurrency holds a slot (sleep would not).
      await hold(twinPunchConfig.workMs);

      return store.finishJob({
        campaignId,
        jobId,
        status: "done",
        result: { lane, runId },
        expectedRound: 6,
        expectedAttempt: attempt,
        meta: {
          fn: twinPunchConfig.id,
          runId,
          step: "work",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });
    });

    if (done.roundComplete) {
      await step.sendEvent(
        "wake-parent",
        roundResolved.create({ campaignId, roundKey: rk }),
      );
    }

    return { jobId, lane, roundComplete: done.roundComplete };
  },
);

export const round6Twins: RoundModule = {
  n: 6,
  async play(ctx, { attempt }): Promise<RoundOutcome> {
    const prefix = `r6-a${attempt}`;
    const key = roundKey(ctx.campaignId, 6, attempt);

    const jobs = LANES.flatMap((lane) =>
      [1, 2, 3].map((n) => ({
        jobId: `${key}:${lane}:${n}`,
        lane,
      })),
    );

    await ctx.step.run(`${prefix}-create`, async () => {
      for (const job of jobs) {
        await store.createJob({
          campaignId: ctx.campaignId,
          jobId: job.jobId,
          roundKey: key,
          kind: "twin",
          lane: job.lane,
          expectedRound: 6,
          expectedAttempt: attempt,
          meta: ctx.meta(`${prefix}-create`, attempt, 1),
        });
      }
      await store.patchRoundState({
        campaignId: ctx.campaignId,
        key: `${prefix}-create`,
        expectedRound: 6,
        expectedAttempt: attempt,
        roundState: {
          kind: "twins",
          roundKey: key,
          jobIds: jobs.map((j) => j.jobId),
        } satisfies Round6State,
        kind: "step.completed",
        meta: ctx.meta(`${prefix}-create`, attempt, 1),
        data: { jobCount: jobs.length },
      });
    });

    await ctx.step.sendEvent(
      `${prefix}-fan-out`,
      jobs.map((job) =>
        twinPunchRequested.create(
          {
            campaignId: ctx.campaignId,
            roundKey: key,
            jobId: job.jobId,
            lane: job.lane,
            concurrencyKey: `${ctx.campaignId}:${job.lane}`,
          },
          { id: `game/twin.punch.requested:${job.jobId}` },
        ),
      ),
    );

    const summary = await waitForRound(ctx, {
      round: 6,
      attempt,
      timeoutSec: 40,
    });

    const intervals: JobInterval[] = summary.jobs
      .filter(
        (j) =>
          typeof j.startedAt === "number" &&
          typeof j.endedAt === "number" &&
          typeof j.lane === "string",
      )
      .map((j) => ({
        lane: j.lane as string,
        startedAt: j.startedAt as number,
        endedAt: j.endedAt as number,
        jobId: j.jobId,
      }));

    const facts: Round6Facts = {
      jobCount: summary.jobs.length,
      noOverlapWithinLane: noOverlapWithinLane(intervals),
      someCrossLaneOverlap: someCrossLaneOverlap(intervals),
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 6,
        status:
          summary.roundComplete && round6Observed(facts)
            ? "observed"
            : "missing",
        facts: {
          ...facts,
          intervals,
          runIds: summary.jobs
            .map((j) => j.runId)
            .filter((id): id is string => typeof id === "string"),
        },
        runIds: summary.jobs
          .map((j) => j.runId)
          .filter((id): id is string => typeof id === "string"),
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      }),
    );

    if (!summary.roundComplete) {
      return "retry";
    }
    return "cleared";
  },
};
