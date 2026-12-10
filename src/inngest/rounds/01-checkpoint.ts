import {
  round1Observed,
  type Round1Facts,
} from "../../domain/evidence";
import {
  followThroughKey,
  windUpKey,
} from "../../domain/executionKeys";
import type { Round1State } from "../../domain/roundState";
import type { RoundModule, RoundOutcome } from "../patterns";
import { withFault } from "../patterns";
import { store } from "../store";

export const round1Checkpoint: RoundModule = {
  n: 1,
  async play(ctx, { attempt }): Promise<RoundOutcome> {
    const prefix = `r1-a${attempt}`;
    const wKey = windUpKey(ctx.campaignId, attempt);
    const fKey = followThroughKey(ctx.campaignId, attempt);

    await ctx.step.run(`${prefix}-wind-up`, async () => {
      const exec = await store.recordExecution({
        campaignId: ctx.campaignId,
        key: wKey,
        meta: ctx.meta(`${prefix}-wind-up`, attempt, 1),
      });
      const state: Round1State = {
        kind: "checkpoint",
        windUpDone: true,
        hitCount: 1,
        followThroughAttempts: 0,
      };
      await store.patchRoundState({
        campaignId: ctx.campaignId,
        key: `${prefix}-wind-up`,
        expectedRound: 1,
        expectedAttempt: attempt,
        roundState: state,
        kind: "step.completed",
        meta: ctx.meta(`${prefix}-wind-up`, attempt, exec.attempt),
        data: { step: "wind-up", hits: 1, executionAttempt: exec.attempt },
      });
      return { ok: true, executionAttempt: exec.attempt };
    });

    await withFault(ctx, {
      round: 1,
      attempt,
      stepId: `${prefix}-follow-through`,
      executionKey: fKey,
      faultKey: `${ctx.campaignId}:r1:a${attempt}`,
      message: "Frank short-circuited the bell",
      run: async (exec) => {
        await store.patchRoundState({
          campaignId: ctx.campaignId,
          key: `${prefix}-follow-through`,
          expectedRound: 1,
          expectedAttempt: attempt,
          roundState: {
            kind: "checkpoint",
            windUpDone: true,
            hitCount: 1,
            followThroughAttempts: exec.count,
          } satisfies Round1State,
          kind: "step.completed",
          meta: ctx.meta(`${prefix}-follow-through`, attempt, exec.attempt),
          data: {
            step: "follow-through",
            followThroughAttempts: exec.count,
          },
        });
        return { ok: true };
      },
    });

    await ctx.step.run(`${prefix}-evidence`, async () => {
      const windUp = await store.summarizeExecutions({
        campaignId: ctx.campaignId,
        key: wKey,
      });
      const follow = await store.summarizeExecutions({
        campaignId: ctx.campaignId,
        key: fKey,
      });
      const campaign = await store.getCampaign({ campaignId: ctx.campaignId });
      const state = (campaign?.roundState ?? {}) as Partial<Round1State>;
      const facts: Round1Facts = {
        windUpExecutions: windUp.count,
        followThroughAttempts: follow.count,
        hits: state.hitCount ?? 0,
      };
      await store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 1,
        status: round1Observed(facts) ? "observed" : "missing",
        facts: {
          ...facts,
          windUpAts: windUp.ats,
          followThroughAts: follow.ats,
        },
        runIds: [ctx.runId],
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      });
    });

    return "cleared";
  },
};
