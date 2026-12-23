import {
  round5Observed,
  type Round5Facts,
} from "../../domain/evidence";
import { jobWorkKey } from "../../domain/executionKeys";
import { attemptFromRoundKey, roundKey } from "../../domain/rounds";
import type { Round5State } from "../../domain/roundState";
import { inngest } from "../client";
import {
  onHaymakerCancelledConfig,
  SNOOZE_SLEEP_MS,
  snoozeHaymakerConfig,
} from "../config";
import {
  roundResolved,
  windupCancelled,
  windupRequested,
} from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { waitForRound } from "../patterns";
import { store } from "../store";

type CancelledPayload = {
  function_id?: string;
  run_id?: string;
  event?: { data?: { campaignId?: string; windupId?: string } };
  events?: Array<{ data?: { campaignId?: string; windupId?: string } }>;
};

export const snoozeHaymaker = inngest.createFunction(
  {
    id: snoozeHaymakerConfig.id,
    triggers: [windupRequested],
    retries: snoozeHaymakerConfig.retries,
    cancelOn: snoozeHaymakerConfig.cancelOn,
  },
  async ({ event, step, runId }) => {
    const { campaignId, windupId, landsAt } = event.data;
    // Parent creates both ids from the same round key; no live state read.
    const rk = windupId.slice(0, -":windup".length);
    const attempt = attemptFromRoundKey(rk);
    const jobId = `${rk}:haymaker`;
    const execKey = jobWorkKey(jobId);

    // Asleep until an exact moment, the one the countdown shows. Runs sent
    // before the event carried it sleep for a duration instead.
    if (typeof landsAt === "number") {
      await step.sleepUntil("wind-up", new Date(landsAt));
    } else {
      await step.sleep("wind-up", `${SNOOZE_SLEEP_MS / 1000}s`);
    }

    const land = await step.run("land", async () => {
      await store.recordExecution({
        campaignId,
        key: execKey,
        meta: {
          fn: snoozeHaymakerConfig.id,
          runId,
          step: "land",
          attempt: 1,
          roundAttempt: attempt,
        },
      });
      await store.startJob({
        campaignId,
        jobId,
        expectedRound: 5,
        expectedAttempt: attempt,
        meta: {
          fn: snoozeHaymakerConfig.id,
          runId,
          step: "land",
          attempt: 1,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });
      const result = await store.landHaymaker({
        campaignId,
        windupId,
        expectedRound: 5,
        expectedAttempt: attempt,
        meta: {
          fn: snoozeHaymakerConfig.id,
          runId,
          step: "land",
          attempt: 1,
          roundAttempt: attempt,
        },
      });
      if (!result.landed) {
        // Cancel won the Convex race. Finish as cancelled so the join
        // proceeds even if the platform cancelled-event is late.
        const done = await store.finishJob({
          campaignId,
          jobId,
          status: "cancelled",
          result: {
            landed: false,
            damage: 0,
            cancelledByRace: true,
            runId,
          },
          expectedRound: 5,
          expectedAttempt: attempt,
          meta: {
            fn: snoozeHaymakerConfig.id,
            runId,
            step: "land",
            attempt: 1,
            roundAttempt: attempt,
          },
          executionKey: execKey,
        });
        return {
          landed: false as const,
          damage: 0,
          roundComplete: done.roundComplete,
          roundKey: done.roundKey,
        };
      }
      const done = await store.finishJob({
        campaignId,
        jobId,
        status: "done",
        result: { landed: true, damage: result.damage, runId },
        expectedRound: 5,
        expectedAttempt: attempt,
        meta: {
          fn: snoozeHaymakerConfig.id,
          runId,
          step: "land",
          attempt: 1,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });
      return {
        landed: true as const,
        damage: result.damage,
        roundComplete: done.roundComplete,
        roundKey: done.roundKey,
      };
    });

    if (land.roundComplete && land.roundKey) {
      await step.sendEvent(
        "wake-parent",
        roundResolved.create({
          campaignId,
          roundKey: land.roundKey,
        }),
      );
    }

    return land;
  },
);

export const onHaymakerCancelled = inngest.createFunction(
  {
    id: onHaymakerCancelledConfig.id,
    retries: onHaymakerCancelledConfig.retries,
    triggers: [
      {
        event: "inngest/function.cancelled",
        if: onHaymakerCancelledConfig.cancelledIf,
      },
    ],
  },
  async ({ event, step, runId }) => {
    const data = event.data as CancelledPayload;
    const original = data.event?.data ?? data.events?.[0]?.data;
    const campaignId = original?.campaignId;
    const windupId = original?.windupId;
    const cancelledRunId =
      typeof data.run_id === "string" ? data.run_id : runId;

    if (!campaignId || !windupId) {
      return { ignored: true as const, reason: "missing-original" as const };
    }

    const confirmed = await step.run("confirm-cancel", async () => {
      const result = await store.confirmCancel({
        campaignId,
        windupId,
        cancelledRunId,
        meta: {
          fn: onHaymakerCancelledConfig.id,
          runId,
          step: "confirm-cancel",
          attempt: 1,
          roundAttempt: 1,
        },
      });
      if (!result.confirmed || !result.jobId) {
        return {
          confirmed: false as const,
          roundComplete: false as const,
          jobId: result.jobId,
        };
      }

      const campaign = await store.getCampaign({ campaignId });
      const done = await store.finishJob({
        campaignId,
        jobId: result.jobId,
        status: "cancelled",
        result: {
          cancelled: true,
          cancelledRunId,
          damage: 0,
        },
        expectedRound: campaign?.round,
        expectedAttempt: campaign?.attempt,
        meta: {
          fn: onHaymakerCancelledConfig.id,
          runId,
          step: "confirm-cancel",
          attempt: 1,
          roundAttempt: campaign?.attempt ?? 1,
        },
      });
      return {
        confirmed: true as const,
        roundComplete: done.roundComplete,
        roundKey: done.roundKey,
        jobId: result.jobId,
        cancelledRunId,
      };
    });

    if (confirmed.roundComplete && confirmed.roundKey) {
      await step.sendEvent(
        "wake-parent",
        roundResolved.create({
          campaignId,
          roundKey: confirmed.roundKey,
        }),
      );
    }

    return confirmed;
  },
);

export const round5Snooze: RoundModule = {
  n: 5,
  async play(ctx, { attempt, mercy }): Promise<RoundOutcome> {
    const prefix = `r5-a${attempt}`;
    const key = roundKey(ctx.campaignId, 5, attempt);
    const windupId = `${key}:windup`;
    const jobId = `${key}:haymaker`;

    const opened = await ctx.step.run(`${prefix}-open`, async () => {
      await store.createJob({
        campaignId: ctx.campaignId,
        jobId,
        roundKey: key,
        kind: "haymaker",
        expectedRound: 5,
        expectedAttempt: attempt,
        meta: ctx.meta(`${prefix}-open`, attempt, 1),
      });
      const windup = await store.openWindup({
        campaignId: ctx.campaignId,
        windupId,
        jobId,
        expectedRound: 5,
        expectedAttempt: attempt,
        sleepMs: SNOOZE_SLEEP_MS,
        meta: ctx.meta(`${prefix}-open`, attempt, 1),
      });
      return { landsAt: windup.landsAt };
    });
    // The stored result of a step decides: a run whose open step finished
    // before it returned a time carries on with the plain sleep.
    const landsAt = opened?.landsAt;

    await ctx.step.sendEvent(
      `${prefix}-request`,
      windupRequested.create(
        {
          campaignId: ctx.campaignId,
          windupId,
          ...(typeof landsAt === "number" ? { landsAt } : {}),
        },
        { id: `game/windup.requested:${windupId}` },
      ),
    );

    if (mercy) {
      // Ref rings the alarm through the same cancel path.
      await ctx.step.run(`${prefix}-mercy-cancel`, async () => {
        await store.cancelWindup({
          campaignId: ctx.campaignId,
          windupId,
          expectedRound: 5,
          expectedAttempt: attempt,
          meta: ctx.meta(`${prefix}-mercy-cancel`, attempt, 1),
          source: "inngest",
        });
        await store.recordMercy({
          campaignId: ctx.campaignId,
          round: 5,
          attempt,
          meta: ctx.meta(`${prefix}-mercy-cancel`, attempt, 1),
        });
      });
      await ctx.step.sendEvent(
        `${prefix}-mercy-alarm`,
        windupCancelled.create(
          { campaignId: ctx.campaignId, windupId },
          { id: `game/windup.cancelled:${windupId}` },
        ),
      );
    }

    const summary = await waitForRound(ctx, {
      round: 5,
      attempt,
      timeoutSec: 30,
    });

    const campaign = await ctx.step.run(`${prefix}-read`, () =>
      store.getCampaign({ campaignId: ctx.campaignId }),
    );
    const state = (campaign?.roundState ?? {}) as Partial<Round5State>;
    const cancelled =
      state.windupStatus === "cancel-confirmed" ||
      state.windupStatus === "cancelled";
    const landed = state.windupStatus === "landed";

    if (landed && !mercy) {
      // Haymaker applied once — replay so a cancel can still clear the round.
      return "retry";
    }

    const allHaymakers = await ctx.step.run(`${prefix}-history`, () =>
      store.listJobs({ campaignId: ctx.campaignId, kind: "haymaker" }),
    );

    const cancelledJobs = allHaymakers.jobs.filter(
      (j) => j.status === "cancelled",
    );
    const landedJobs = allHaymakers.jobs.filter((j) => j.status === "done");
    const cancelledRunId =
      state.cancelledRunId ??
      cancelledJobs.map((j) => j.runId).find((id): id is string => !!id);
    const damageApplied = landedJobs.reduce((sum, j) => {
      const d = (j.result as { damage?: number } | undefined)?.damage ?? 0;
      return sum + d;
    }, 0);

    const facts: Round5Facts = {
      cancelledRunId,
      damageFromCancelled: 0,
      damageApplied,
      clearedByCancel: Boolean(cancelled && cancelledRunId),
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 5,
        status: round5Observed(facts) ? "observed" : "missing",
        facts: {
          ...facts,
          windupStatus: state.windupStatus,
          roundComplete: summary.roundComplete,
          jobStatuses: allHaymakers.jobs.map((j) => ({
            jobId: j.jobId,
            status: j.status,
            runId: j.runId,
            result: j.result,
          })),
          mercy,
        },
        runIds: [
          ctx.runId,
          ...cancelledJobs
            .map((j) => j.runId)
            .filter((id): id is string => typeof id === "string"),
          ...landedJobs
            .map((j) => j.runId)
            .filter((id): id is string => typeof id === "string"),
        ],
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      }),
    );

    if (!summary.roundComplete && !mercy) {
      return "retry";
    }

    return "cleared";
  },
};
