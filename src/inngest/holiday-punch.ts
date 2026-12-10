import { inngest } from "./client";
import { punchRequested } from "./events";
import {
  playRound,
  type RoundCtx,
  type RoundModule,
} from "./patterns";
import { round1Checkpoint } from "./rounds/01-checkpoint";
import { round2Hardstop } from "./rounds/02-hardstop";
import { round3Delegato } from "./rounds/03-delegato";
import { round4Listener } from "./rounds/04-listener";
import { round5Snooze } from "./rounds/05-snooze";
import { round6Twins } from "./rounds/06-twins";
import { round9Carl } from "./rounds/09-carl";
import { round10Queue } from "./rounds/10-queue";
import { store } from "./store";

/**
 * Rounds present in this build. Order is 1–6, 9, 10 so 7, 8, 11, 12 slot in later.
 */
export const ROUNDS: RoundModule[] = [
  round1Checkpoint,
  round2Hardstop,
  round3Delegato,
  round4Listener,
  round5Snooze,
  round6Twins,
  round9Carl,
  round10Queue,
];

export const holidayPunch = inngest.createFunction(
  {
    id: "holiday-punch",
    triggers: [punchRequested],
    retries: 3,
    onFailure: async ({ event, step, runId }) => {
      const campaignId = (
        event.data.event?.data as { campaignId?: string } | undefined
      )?.campaignId;
      if (!campaignId) return;
      await step.run("mark-outage", () =>
        store.abandonCampaign({
          campaignId,
          reason: "outage",
          meta: {
            fn: "holiday-punch",
            runId,
            step: "mark-outage",
            attempt: 1,
            roundAttempt: 1,
          },
        }),
      );
    },
  },
  async ({ event, step, runId }) => {
    const campaignId = event.data.campaignId;
    const ctx: RoundCtx = {
      campaignId,
      runId,
      step,
      meta: (stepName, roundAttempt, executionAttempt) => ({
        fn: "holiday-punch",
        runId,
        step: stepName,
        roundAttempt,
        attempt: executionAttempt ?? 1,
      }),
    };

    await step.run("start", () =>
      store.startCampaign({
        campaignId,
        meta: ctx.meta("start", 1, 1),
      }),
    );

    for (const round of ROUNDS) {
      const outcome = await playRound(ctx, round);
      if (outcome === "abandoned") {
        return { status: "abandoned" as const, round: round.n };
      }
    }

    await step.run("complete", () =>
      store.completeCampaign({
        campaignId,
        meta: ctx.meta("complete", 1, 1),
      }),
    );

    return { status: "completed" as const, rounds: ROUNDS.length };
  },
);
