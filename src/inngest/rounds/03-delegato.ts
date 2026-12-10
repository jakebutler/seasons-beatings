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
  async ({ event, step, runId, attempt }) => {
    const data = event.data;
    // Fail twice (attempts 0 and 1), succeed on the third (attempt 2).
    const tip = await step.run("consult-playbook", async () => {
      if (attempt < 2) {
        await store.patchRoundState({
          campaignId: data.campaignId,
          key: `r3-a${data.attempt}-consult-fail-${attempt}`,
          expectedRound: data.round,
          expectedAttempt: data.attempt,
          roundState: {
            kind: "delegato",
            childRunId: runId,
            childAttempts: attempt + 1,
          } satisfies Round3State,
          kind: "step.failed",
          meta: {
            fn: "coach-corner",
            runId,
            step: "consult-playbook",
            attempt: attempt + 1,
          },
          data: { childAttempt: attempt + 1 },
        });
        throw new RetryAfterError("Coach dropped the playbook", 1000);
      }

      const tipValue: CoachTip = coachTip(data.seed, 3, data.attempt);
      await store.patchRoundState({
        campaignId: data.campaignId,
        key: `r3-a${data.attempt}-consult-ok`,
        expectedRound: data.round,
        expectedAttempt: data.attempt,
        roundState: {
          kind: "delegato",
          tip: tipValue,
          childRunId: runId,
          childAttempts: attempt + 1,
        } satisfies Round3State,
        kind: "step.completed",
        meta: {
          fn: "coach-corner",
          runId,
          step: "consult-playbook",
          attempt: attempt + 1,
        },
        data: { tip: tipValue, childAttempts: attempt + 1 },
        coachTip: tipValue,
      });
      return tipValue;
    });

    return { tip, childRunId: runId, childAttempts: attempt + 1 };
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

    const tip = (result as { tip: CoachTip; childRunId: string; childAttempts: number })
      .tip;
    const childRunId = (result as { childRunId: string }).childRunId;
    const childAttempts = (result as { childAttempts: number }).childAttempts;

    const facts: Round3Facts = {
      childAttempts,
      parentInvokeCount: 1,
      childRunId,
      tip,
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 3,
        status: round3Observed(facts) ? "observed" : "missing",
        facts,
        runIds: [ctx.runId, childRunId],
        meta: ctx.meta(`${prefix}-evidence`, attempt),
      }),
    );

    return "cleared";
  },
};
