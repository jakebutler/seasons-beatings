import { RetryAfterError } from "inngest";
import {
  round3Observed,
  type Round3Facts,
} from "../../domain/evidence";
import type { CoachTip, Round3State } from "../../domain/roundState";
import { coachTip } from "../../domain/seed";
import { inngest } from "../client";
import { invokeCoachCorner } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { store } from "../store";

type CoachCornerData = {
  campaignId: string;
  round: number;
  attempt: number;
  seed: string;
};

export const coachCorner = inngest.createFunction(
  {
    id: "coach-corner",
    retries: 4,
    triggers: [invokeCoachCorner],
  },
  async ({ event, step, runId }) => {
    const data = event.data;
    // Fail twice via tripFault (RetryAfterError retries the step in place;
    // function-level `attempt` does not bump — same pattern as round 1).
    const tip = await step.run("consult-playbook", async () => {
      const fail1 = await store.tripFault({
        campaignId: data.campaignId,
        faultKey: `${data.campaignId}:r3:a${data.attempt}:fail1`,
        expectedRound: data.round,
        expectedAttempt: data.attempt,
        meta: {
          fn: "coach-corner",
          runId,
          step: "consult-playbook",
          attempt: 1,
        },
      });
      if (fail1.trip) {
        throw new RetryAfterError("Coach dropped the playbook", 1000);
      }

      const fail2 = await store.tripFault({
        campaignId: data.campaignId,
        faultKey: `${data.campaignId}:r3:a${data.attempt}:fail2`,
        expectedRound: data.round,
        expectedAttempt: data.attempt,
        meta: {
          fn: "coach-corner",
          runId,
          step: "consult-playbook",
          attempt: 2,
        },
      });
      if (fail2.trip) {
        throw new RetryAfterError("Coach dropped the playbook again", 1000);
      }

      const tipValue: CoachTip = coachTip(data.seed, 3, data.attempt);
      // Third try of this step: two faults already recorded.
      const childAttempts = 3;
      await store.patchRoundState({
        campaignId: data.campaignId,
        key: `r3-a${data.attempt}-consult-ok`,
        expectedRound: data.round,
        expectedAttempt: data.attempt,
        roundState: {
          kind: "delegato",
          tip: tipValue,
          childRunId: runId,
          childAttempts,
        } satisfies Round3State,
        kind: "step.completed",
        meta: {
          fn: "coach-corner",
          runId,
          step: "consult-playbook",
          attempt: childAttempts,
        },
        data: { tip: tipValue, childAttempts },
        coachTip: tipValue,
      });
      return { tip: tipValue, childAttempts };
    });

    return {
      tip: tip.tip,
      childRunId: runId,
      childAttempts: tip.childAttempts,
    };
  },
);

export const round3Delegato: RoundModule = {
  n: 3,
  async play(ctx, { attempt }): Promise<RoundOutcome> {
    const prefix = `r3-a${attempt}`;

    const campaign = await ctx.step.run(`${prefix}-load`, () =>
      store.getCampaign({ campaignId: ctx.campaignId }),
    );
    if (!campaign) {
      return "abandoned";
    }

    const result = await ctx.step.invoke(`${prefix}-invoke`, {
      function: coachCorner,
      data: {
        campaignId: ctx.campaignId,
        round: 3,
        attempt,
        seed: campaign.seed,
      } satisfies CoachCornerData,
      timeout: "30s",
    });

    const typed = result as {
      tip: CoachTip;
      childRunId: string;
      childAttempts: number;
    };

    const facts: Round3Facts = {
      childAttempts: typed.childAttempts,
      parentInvokeCount: 1,
      childRunId: typed.childRunId,
      tip: typed.tip,
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 3,
        status: round3Observed(facts) ? "observed" : "missing",
        facts,
        runIds: [ctx.runId, typed.childRunId],
        meta: ctx.meta(`${prefix}-evidence`, attempt),
      }),
    );

    return "cleared";
  },
};
