import {
  round9Observed,
  type Round9Facts,
} from "../../domain/evidence";
import { clonePunchKey } from "../../domain/executionKeys";
import { roundKey } from "../../domain/rounds";
import type { Round9State } from "../../domain/roundState";
import { inngest } from "../client";
import { clonePunchConfig } from "../config";
import { cloneRequested, roundResolved } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { waitForRound, withFault } from "../patterns";
import { store } from "../store";

/** Matrix/task: clone 3 fails once via a Convex-decided fault. */
const FAILING_CLONE = 3;

export const clonePunch = inngest.createFunction(
  {
    id: clonePunchConfig.id,
    triggers: [cloneRequested],
    retries: clonePunchConfig.retries,
  },
  async ({ event, step, runId }) => {
    const { campaignId, roundKey: rk, jobId, cloneNo } = event.data;
    const campaign = await step.run("load", () =>
      store.getCampaign({ campaignId }),
    );
    const attempt = campaign?.attempt ?? 1;
    const execKey = clonePunchKey(jobId);

    const ctx = {
      campaignId,
      runId,
      step,
      meta: (stepName: string, roundAttempt: number, executionAttempt?: number) => ({
        fn: clonePunchConfig.id,
        runId,
        step: stepName,
        roundAttempt,
        attempt: executionAttempt ?? 1,
      }),
    };

    const result = await (async () => {
      if (cloneNo === FAILING_CLONE) {
        return withFault(ctx, {
          round: 9,
          attempt,
          stepId: "punch",
          executionKey: execKey,
          faultKey: `${campaignId}:r9:a${attempt}:clone-${cloneNo}`,
          message: "Copycat Carl's clone 3 glitched",
          run: async (exec) => {
            await store.startJob({
              campaignId,
              jobId,
              expectedRound: 9,
              expectedAttempt: attempt,
              meta: ctx.meta("punch", attempt, exec.attempt),
              executionKey: execKey,
            });
            const unique = `clone-${cloneNo}-ok-${runId.slice(-6)}`;
            const done = await store.finishJob({
              campaignId,
              jobId,
              status: "done",
              result: { cloneNo, unique, runId },
              expectedRound: 9,
              expectedAttempt: attempt,
              meta: ctx.meta("punch", attempt, exec.attempt),
              executionKey: execKey,
            });
            return { unique, roundComplete: done.roundComplete, roundKey: rk };
          },
        });
      }

      return step.run("punch", async () => {
        const exec = await store.recordExecution({
          campaignId,
          key: execKey,
          meta: ctx.meta("punch", attempt, 1),
        });
        await store.startJob({
          campaignId,
          jobId,
          expectedRound: 9,
          expectedAttempt: attempt,
          meta: ctx.meta("punch", attempt, exec.attempt),
          executionKey: execKey,
        });
        const unique = `clone-${cloneNo}-ok-${runId.slice(-6)}`;
        const done = await store.finishJob({
          campaignId,
          jobId,
          status: "done",
          result: { cloneNo, unique, runId },
          expectedRound: 9,
          expectedAttempt: attempt,
          meta: ctx.meta("punch", attempt, exec.attempt),
          executionKey: execKey,
        });
        return { unique, roundComplete: done.roundComplete, roundKey: rk };
      });
    })();

    const typed = result as {
      unique: string;
      roundComplete: boolean;
      roundKey: string;
    };

    if (typed.roundComplete) {
      await step.sendEvent(
        "wake-parent",
        roundResolved.create({ campaignId, roundKey: rk }),
      );
    }

    return typed;
  },
);

export const round9Carl: RoundModule = {
  n: 9,
  async play(ctx, { attempt }): Promise<RoundOutcome> {
    const prefix = `r9-a${attempt}`;
    const key = roundKey(ctx.campaignId, 9, attempt);
    const clones = [1, 2, 3, 4].map((cloneNo) => ({
      cloneNo,
      jobId: `${key}:clone-${cloneNo}`,
    }));

    await ctx.step.run(`${prefix}-create`, async () => {
      for (const clone of clones) {
        await store.createJob({
          campaignId: ctx.campaignId,
          jobId: clone.jobId,
          roundKey: key,
          kind: "clone",
          expectedRound: 9,
          expectedAttempt: attempt,
          meta: ctx.meta(`${prefix}-create`, attempt, 1),
          result: { cloneNo: clone.cloneNo },
        });
      }
      await store.patchRoundState({
        campaignId: ctx.campaignId,
        key: `${prefix}-create`,
        expectedRound: 9,
        expectedAttempt: attempt,
        roundState: {
          kind: "carl",
          roundKey: key,
          jobIds: clones.map((c) => c.jobId),
          failingClone: FAILING_CLONE,
        } satisfies Round9State,
        kind: "step.completed",
        meta: ctx.meta(`${prefix}-create`, attempt, 1),
        data: { failingClone: FAILING_CLONE },
      });
    });

    await ctx.step.sendEvent(
      `${prefix}-fan-out`,
      clones.map((clone) =>
        cloneRequested.create(
          {
            campaignId: ctx.campaignId,
            roundKey: key,
            jobId: clone.jobId,
            cloneNo: clone.cloneNo,
          },
          { id: `game/clone.requested:${clone.jobId}` },
        ),
      ),
    );

    const summary = await waitForRound(ctx, {
      round: 9,
      attempt,
      timeoutSec: 40,
    });

    const runIds = summary.jobs
      .map((j) => j.runId)
      .filter((id): id is string => typeof id === "string");
    const jobsWithSecondAttempt = summary.jobs.filter(
      (j) => j.attempts >= 2,
    ).length;
    const uniqueResults = new Set(
      summary.jobs.map((j) => {
        const r = j.result as { unique?: string } | undefined;
        return r?.unique ?? j.jobId;
      }),
    ).size;

    const facts: Round9Facts = {
      runIds,
      jobsWithSecondAttempt,
      uniqueResults,
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 9,
        status:
          summary.roundComplete && round9Observed(facts)
            ? "observed"
            : "missing",
        facts: {
          ...facts,
          attempts: summary.jobs.map((j) => ({
            jobId: j.jobId,
            attempts: j.attempts,
            runId: j.runId,
            result: j.result,
          })),
          failingClone: FAILING_CLONE,
        },
        runIds,
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      }),
    );

    if (!summary.roundComplete) {
      return "retry";
    }
    return "cleared";
  },
};
