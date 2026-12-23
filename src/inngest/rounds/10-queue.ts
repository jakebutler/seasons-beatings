import {
  expressBeatQueuedStandards,
  observedStartOrder,
  round10Observed,
  type Round10Facts,
  type StartOrderEntry,
} from "../../domain/evidence";
import { jobWorkKey } from "../../domain/executionKeys";
import { attemptFromRoundKey, roundKey } from "../../domain/rounds";
import { QUEUE_LANE, type Round10State } from "../../domain/roundState";
import { inngest } from "../client";
import {
  EXPRESS_PRIORITY,
  ringEntranceConfig,
  STANDARD_PRIORITY,
} from "../config";
import { queueEntryRequested, roundResolved } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { prompt, waitForRound } from "../patterns";
import { store } from "../store";

async function hold(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

export const ringEntrance = inngest.createFunction(
  {
    id: ringEntranceConfig.id,
    triggers: [queueEntryRequested],
    retries: ringEntranceConfig.retries,
    concurrency: ringEntranceConfig.concurrency,
    priority: ringEntranceConfig.priority,
  },
  async ({ event, step, runId }) => {
    const { campaignId, roundKey: rk, jobId, express, role } = event.data;
    const attempt = attemptFromRoundKey(rk);
    const execKey = jobWorkKey(jobId);
    const workMs =
      role === "blocker"
        ? ringEntranceConfig.blockerWorkMs
        : ringEntranceConfig.courtierWorkMs;

    const done = await step.run("enter", async () => {
      const exec = await store.recordExecution({
        campaignId,
        key: execKey,
        meta: {
          fn: ringEntranceConfig.id,
          runId,
          step: "enter",
          attempt: 1,
          roundAttempt: attempt,
        },
      });
      await store.startJob({
        campaignId,
        jobId,
        expectedRound: 10,
        expectedAttempt: attempt,
        meta: {
          fn: ringEntranceConfig.id,
          runId,
          step: "enter",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });

      await hold(workMs);

      return store.finishJob({
        campaignId,
        jobId,
        status: "done",
        result: { express, role, runId },
        expectedRound: 10,
        expectedAttempt: attempt,
        meta: {
          fn: ringEntranceConfig.id,
          runId,
          step: "enter",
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

    return { jobId, express, roundComplete: done.roundComplete };
  },
);

export const round10Queue: RoundModule = {
  n: 10,
  async play(ctx, { attempt, mercy }): Promise<RoundOutcome> {
    const prefix = `r10-a${attempt}`;
    const key = roundKey(ctx.campaignId, 10, attempt);

    const baseState: Round10State = {
      kind: "queue",
      roundKey: key,
    };

    const answer = await prompt(ctx, {
      round: 10,
      attempt,
      options: mercy
        ? QUEUE_LANE.filter((lane) => lane.id === "express")
        : QUEUE_LANE,
      hint: mercy
        ? "The Ref holds the express gate open for you."
        : "Three courtiers are already in line. Which entrance?",
      baseState,
    });

    if (!answer) {
      await ctx.step.run(`${prefix}-evidence-timeout`, () =>
        store.writeEvidence({
          campaignId: ctx.campaignId,
          primitive: 10,
          status: "missing",
          facts: { timedOut: true },
          runIds: [ctx.runId],
          meta: ctx.meta(`${prefix}-evidence-timeout`, attempt, 1),
        }),
      );
      return "abandoned";
    }

    // On the mercy attempt only the express entrance is offered.
    const express = answer.choice === "express" || mercy;

    if (mercy) {
      await ctx.step.run(`${prefix}-mercy`, () =>
        store.recordMercy({
          campaignId: ctx.campaignId,
          round: 10,
          attempt,
          meta: ctx.meta(`${prefix}-mercy`, attempt, 1),
        }),
      );
    }

    const blocker = {
      jobId: `${key}:blocker`,
      express: false,
      role: "blocker" as const,
      priority: STANDARD_PRIORITY,
    };
    const courtiers = [1, 2, 3].map((n) => ({
      jobId: `${key}:courtier-${n}`,
      express: false,
      role: "courtier" as const,
      priority: STANDARD_PRIORITY,
    }));
    const mike = {
      jobId: `${key}:mike`,
      express,
      role: "mike" as const,
      priority: express ? EXPRESS_PRIORITY : STANDARD_PRIORITY,
    };

    await ctx.step.run(`${prefix}-create`, async () => {
      for (const job of [blocker, ...courtiers, mike]) {
        await store.createJob({
          campaignId: ctx.campaignId,
          jobId: job.jobId,
          roundKey: key,
          kind: "entrance",
          expectedRound: 10,
          expectedAttempt: attempt,
          meta: ctx.meta(`${prefix}-create`, attempt, 1),
          result: { role: job.role, express: job.express, priority: job.priority },
        });
      }
      await store.patchRoundState({
        campaignId: ctx.campaignId,
        key: `${prefix}-create`,
        expectedRound: 10,
        expectedAttempt: attempt,
        roundState: {
          kind: "queue",
          roundKey: key,
          express,
          jobIds: [blocker, ...courtiers, mike].map((j) => j.jobId),
        } satisfies Round10State,
        kind: "step.completed",
        meta: ctx.meta(`${prefix}-create`, attempt, 1),
        data: { express, choice: answer.choice },
      });
    });

    // Blocker in its own step first so a queue exists (M0 S7 / matrix).
    await ctx.step.sendEvent(
      `${prefix}-blocker`,
      queueEntryRequested.create(
        {
          campaignId: ctx.campaignId,
          roundKey: key,
          jobId: blocker.jobId,
          express: false,
          priority: blocker.priority,
          role: blocker.role,
        },
        { id: `game/queue.entry.requested:${blocker.jobId}` },
      ),
    );

    // Pause so the blocker holds the concurrency slot before the rest queue.
    await ctx.step.sleep(`${prefix}-queue-gap`, "800ms");

    await ctx.step.sendEvent(
      `${prefix}-queue`,
      [...courtiers, mike].map((job) =>
        queueEntryRequested.create(
          {
            campaignId: ctx.campaignId,
            roundKey: key,
            jobId: job.jobId,
            express: job.express,
            priority: job.priority,
            role: job.role,
          },
          { id: `game/queue.entry.requested:${job.jobId}` },
        ),
      ),
    );

    const summary = await waitForRound(ctx, {
      round: 10,
      attempt,
      timeoutSec: 40,
    });

    const entries: StartOrderEntry[] = summary.jobs
      .filter((j) => typeof j.startedAt === "number")
      .map((j) => {
        const result = j.result as
          | { express?: boolean; role?: string }
          | undefined;
        return {
          jobId: j.jobId,
          startedAt: j.startedAt as number,
          express: result?.express === true || j.jobId.endsWith(":mike") && express,
        };
      });

    const startOrder = observedStartOrder(entries);
    const expressJumped = express
      ? expressBeatQueuedStandards(entries, blocker.jobId)
      : false;

    const facts: Round10Facts = {
      startOrder,
      expressChosen: express,
      expressJumped,
      jobCount: summary.jobs.length,
    };

    const verdict = await ctx.step.run(`${prefix}-evidence`, async () => {
      await store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 10,
        status:
          summary.roundComplete && round10Observed(facts)
            ? "observed"
            : "missing",
        facts: {
          ...facts,
          intervals: summary.jobs.map((j) => ({
            jobId: j.jobId,
            startedAt: j.startedAt,
            endedAt: j.endedAt,
            runId: j.runId,
            result: j.result,
          })),
          choice: answer.choice,
          mercy,
        },
        runIds: summary.jobs
          .map((j) => j.runId)
          .filter((id): id is string => typeof id === "string"),
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      });
      return { priorityProved: round10Observed(facts) };
    });

    if (!summary.roundComplete) {
      return "retry";
    }
    // Waiting behind the whole court costs the attempt: the round is only won
    // by using priority. The stored result decides, so a run that finished
    // this round before the rule changed (no `priorityProved`) still clears.
    if (verdict?.priorityProved === false && !mercy) {
      return "retry";
    }
    return "cleared";
  },
};
