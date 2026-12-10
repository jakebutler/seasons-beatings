import { round8Observed, type Round8Facts } from "../../domain/evidence";
import { jobWorkKey } from "../../domain/executionKeys";
import { roundKey } from "../../domain/rounds";
import { CHARGE_CAP, type Round8State } from "../../domain/roundState";
import { inngest } from "../client";
import { CHARGE_WINDOW_MS, releaseChargeConfig } from "../config";
import { chargeRequested, roundResolved } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { waitForRound } from "../patterns";
import { store } from "../store";

export const releaseCharge = inngest.createFunction(
  {
    id: releaseChargeConfig.id,
    triggers: [chargeRequested],
    retries: releaseChargeConfig.retries,
    debounce: releaseChargeConfig.debounce,
  },
  async ({ event, step, runId }) => {
    const { campaignId, roundKey: rk, count } = event.data;
    const campaign = await step.run("load", () =>
      store.getCampaign({ campaignId }),
    );
    const attempt = campaign?.attempt ?? 1;
    const state = campaign?.roundState as Round8State | undefined;
    const jobId = state?.releaseJobId ?? `${rk}:release`;
    const execKey = jobWorkKey(jobId);

    const done = await step.run("release", async () => {
      const exec = await store.recordExecution({
        campaignId,
        key: execKey,
        meta: {
          fn: releaseChargeConfig.id,
          runId,
          step: "release",
          attempt: 1,
          roundAttempt: attempt,
        },
      });

      await store.supersedeCharges({
        campaignId,
        roundKey: rk,
        keepCount: count,
        meta: {
          fn: releaseChargeConfig.id,
          runId,
          step: "release",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
      });

      await store.startJob({
        campaignId,
        jobId,
        expectedRound: 8,
        expectedAttempt: attempt,
        meta: {
          fn: releaseChargeConfig.id,
          runId,
          step: "release",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });

      return store.finishJob({
        campaignId,
        jobId,
        status: "done",
        result: { count, runId },
        expectedRound: 8,
        expectedAttempt: attempt,
        meta: {
          fn: releaseChargeConfig.id,
          runId,
          step: "release",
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

    return { count, roundComplete: done.roundComplete };
  },
);

export const round8Kraken: RoundModule = {
  n: 8,
  async play(ctx, { attempt }): Promise<RoundOutcome> {
    const prefix = `r8-a${attempt}`;
    const key = roundKey(ctx.campaignId, 8, attempt);
    const releaseJobId = `${key}:release`;

    await ctx.step.run(`${prefix}-create`, () =>
      store.createJob({
        campaignId: ctx.campaignId,
        jobId: releaseJobId,
        roundKey: key,
        kind: "charge-release",
        expectedRound: 8,
        expectedAttempt: attempt,
        meta: ctx.meta(`${prefix}-create`, attempt, 1),
      }),
    );

    await ctx.step.run(`${prefix}-open`, () =>
      store.openWindow({
        campaignId: ctx.campaignId,
        key: `${prefix}-open`,
        expectedRound: 8,
        expectedAttempt: attempt,
        kind: "charge",
        cap: CHARGE_CAP,
        durationMs: CHARGE_WINDOW_MS,
        roundKey: key,
        baseState: {
          kind: "kraken",
          roundKey: key,
          count: 0,
          releaseJobId,
        } satisfies Omit<Round8State, "window">,
        meta: ctx.meta(`${prefix}-open`, attempt, 1),
      }),
    );

    // Wait for the debounced release (or window idle). Events wake; ledger decides.
    const summary = await waitForRound(ctx, {
      round: 8,
      attempt,
      timeoutSec: 25,
      chunkSec: 5,
    });

    await ctx.step.run(`${prefix}-close`, () =>
      store.closeWindow({
        campaignId: ctx.campaignId,
        key: `${prefix}-close`,
        expectedRound: 8,
        expectedAttempt: attempt,
        meta: ctx.meta(`${prefix}-close`, attempt, 1),
      }),
    );

    const campaign = await ctx.step.run(`${prefix}-snap`, () =>
      store.getCampaign({ campaignId: ctx.campaignId }),
    );
    const state = campaign?.roundState as Round8State | undefined;
    const eventsAccepted = state?.window?.accepted ?? state?.count ?? 0;
    const lastTapCount = state?.count ?? 0;

    if (eventsAccepted === 0) {
      await ctx.step.run(`${prefix}-evidence-idle`, () =>
        store.writeEvidence({
          campaignId: ctx.campaignId,
          primitive: 8,
          status: "missing",
          facts: { eventsAccepted: 0, idle: true },
          runIds: [ctx.runId],
          meta: ctx.meta(`${prefix}-evidence-idle`, attempt, 1),
        }),
      );
      return "abandoned";
    }

    const doneJobs = summary.jobs.filter((j) => j.status === "done");
    const runCount = doneJobs.length;
    const runCountValue =
      typeof (doneJobs[0]?.result as { count?: number } | undefined)?.count ===
      "number"
        ? (doneJobs[0]!.result as { count: number }).count
        : -1;

    const facts: Round8Facts = {
      eventsAccepted,
      runCount,
      runCountValue,
      lastTapCount,
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 8,
        status:
          summary.roundComplete && round8Observed(facts)
            ? "observed"
            : "missing",
        facts: {
          ...facts,
          runIds: doneJobs
            .map((j) => j.runId)
            .filter((id): id is string => typeof id === "string"),
        },
        runIds: doneJobs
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
