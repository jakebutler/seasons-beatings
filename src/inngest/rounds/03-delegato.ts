import { RetryAfterError } from "inngest";
import {
  round3Observed,
  type Round3Facts,
} from "../../domain/evidence";
import {
  consultPlaybookKey,
  parentInvokeKey,
} from "../../domain/executionKeys";
import type { CoachTip, Round3State } from "../../domain/roundState";
import { coachTip } from "../../domain/seed";
import { inngest } from "../client";
import {
  coachCornerConfig,
  CORNER_FAILURES,
  PARENT_ATTEMPTS,
} from "../config";
import { invokeCoachCorner } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { store } from "../store";

type CoachCornerData = {
  campaignId: string;
  round: number;
  attempt: number;
  seed: string;
  failures?: number;
};

/** What a run sent before the event carried `failures` was scripted to do. */
const LEGACY_FAILURES = 2;

export const coachCorner = inngest.createFunction(
  {
    id: coachCornerConfig.id,
    retries: coachCornerConfig.retries,
    triggers: [invokeCoachCorner],
  },
  async ({ event, step, runId }) => {
    const data = event.data;
    const execKey = consultPlaybookKey(data.campaignId, data.attempt);
    const failures = data.failures ?? LEGACY_FAILURES;
    // Each scripted failure trips once in the ledger (RetryAfterError retries
    // the step in place; function-level `attempt` does not bump — same pattern
    // as round 1). Real errors on top only add attempts, never lose the tip.
    const tip = await step.run("consult-playbook", async () => {
      const exec = await store.recordExecution({
        campaignId: data.campaignId,
        key: execKey,
        meta: {
          fn: "coach-corner",
          runId,
          step: "consult-playbook",
          attempt: 1,
          roundAttempt: data.attempt,
        },
      });
      const meta = {
        fn: "coach-corner" as const,
        runId,
        step: "consult-playbook",
        attempt: exec.attempt,
        roundAttempt: data.attempt,
      };

      for (let n = 1; n <= failures; n++) {
        const fault = await store.tripFault({
          campaignId: data.campaignId,
          faultKey: `${data.campaignId}:r3:a${data.attempt}:fail${n}`,
          expectedRound: data.round,
          expectedAttempt: data.attempt,
          meta,
        });
        if (fault.trip) {
          throw new RetryAfterError("Don's office lost the message", 1000);
        }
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
          childAttempts: exec.attempt,
        } satisfies Round3State,
        kind: "step.completed",
        meta,
        data: { tip: tipValue, childAttempts: exec.attempt },
        coachTip: tipValue,
      });
      return { tip: tipValue, childAttempts: exec.attempt };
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
    const invokeKey = parentInvokeKey(ctx.campaignId, 3, attempt);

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
        failures: CORNER_FAILURES,
      } satisfies CoachCornerData,
      timeout: "30s",
    });

    // Record that the parent invoke step completed (once if memoized).
    await ctx.step.run(`${prefix}-record-invoke`, () =>
      store.recordExecution({
        campaignId: ctx.campaignId,
        key: invokeKey,
        meta: ctx.meta(`${prefix}-invoke`, attempt, 1),
      }),
    );

    const typed = result as {
      tip: CoachTip;
      childRunId: string;
      childAttempts: number;
    };

    await ctx.step.run(`${prefix}-evidence`, async () => {
      const childExec = await store.summarizeExecutions({
        campaignId: ctx.campaignId,
        key: consultPlaybookKey(ctx.campaignId, attempt),
      });
      const parentExec = await store.summarizeExecutions({
        campaignId: ctx.campaignId,
        key: invokeKey,
      });

      const facts: Round3Facts = {
        childAttempts: childExec.count,
        parentAttemptsAllowed: PARENT_ATTEMPTS,
        parentInvokeCount: parentExec.count,
        childRunId: typed.childRunId,
        tip: typed.tip,
      };

      await store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 3,
        status: round3Observed(facts) ? "observed" : "missing",
        facts: {
          ...facts,
          childAts: childExec.ats,
          parentInvokeAts: parentExec.ats,
        },
        runIds: [ctx.runId, typed.childRunId],
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      });
    });

    return "cleared";
  },
};
