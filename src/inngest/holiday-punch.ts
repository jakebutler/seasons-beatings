import { inngest } from "./client";
import { holidayPunchConfig } from "./config";
import { punchRequested } from "./events";
import {
  bell,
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
import { round7Dasher } from "./rounds/07-dasher";
import { round8Kraken } from "./rounds/08-kraken";
import { round9Carl } from "./rounds/09-carl";
import { round10Queue } from "./rounds/10-queue";
import { round11Cassidy } from "./rounds/11-cassidy";
import { round12Santa } from "./rounds/12-santa";
import { store } from "./store";

/** All twelve rounds, in order. */
export const ROUNDS: RoundModule[] = [
  round1Checkpoint,
  round2Hardstop,
  round3Delegato,
  round4Listener,
  round5Snooze,
  round6Twins,
  round7Dasher,
  round8Kraken,
  round9Carl,
  round10Queue,
  round11Cassidy,
  round12Santa,
];

export const holidayPunch = inngest.createFunction(
  {
    id: holidayPunchConfig.id,
    triggers: [punchRequested],
    retries: holidayPunchConfig.retries,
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
  async ({ event, step, runId, group, defer }) => {
    const campaignId = event.data.campaignId;
    const ctx: RoundCtx = {
      campaignId,
      runId,
      step,
      group,
      defer,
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
      // The workflow really waits here until the player is ready.
      await bell(ctx, round.n);
      const outcome = await playRound(ctx, round);
      if (outcome === "abandoned") {
        return { status: "abandoned" as const, round: round.n };
      }
    }

    // Completes after round 12's hug; reaction may arrive afterward.
    await step.run("complete", () =>
      store.completeCampaign({
        campaignId,
        meta: ctx.meta("complete", 1, 1),
      }),
    );

    return { status: "completed" as const, rounds: ROUNDS.length };
  },
);
