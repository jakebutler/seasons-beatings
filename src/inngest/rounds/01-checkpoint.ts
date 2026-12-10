import {
  round1Observed,
  type Round1Facts,
} from "../../domain/evidence";
import type { Round1State } from "../../domain/roundState";
import type { RoundModule, RoundOutcome } from "../patterns";
import { withFault } from "../patterns";
import { store } from "../store";

export const round1Checkpoint: RoundModule = {
  n: 1,
  async play(ctx, { attempt }): Promise<RoundOutcome> {
    const prefix = `r1-a${attempt}`;
    const state: Round1State = {
      kind: "checkpoint",
      windUpDone: false,
      hitCount: 0,
      followThroughAttempts: 0,
    };

    await ctx.step.run(`${prefix}-wind-up`, () =>
      store.patchRoundState({
        campaignId: ctx.campaignId,
        key: `${prefix}-wind-up`,
        expectedRound: 1,
        expectedAttempt: attempt,
        roundState: {
          ...state,
          windUpDone: true,
          hitCount: 1,
        } satisfies Round1State,
        kind: "step.completed",
        meta: ctx.meta(`${prefix}-wind-up`, attempt),
        data: { step: "wind-up", hits: 1 },
      }),
    );

    await withFault(ctx, {
      round: 1,
      attempt,
      stepId: `${prefix}-follow-through`,
      faultKey: `${ctx.campaignId}:r1:a${attempt}`,
      message: "Frank short-circuited the bell",
      run: async () => {
        await store.patchRoundState({
          campaignId: ctx.campaignId,
          key: `${prefix}-follow-through`,
          expectedRound: 1,
          expectedAttempt: attempt,
          roundState: {
            kind: "checkpoint",
            windUpDone: true,
            hitCount: 1,
            followThroughAttempts: 2,
          } satisfies Round1State,
          kind: "step.completed",
          meta: ctx.meta(`${prefix}-follow-through`, attempt),
          data: { step: "follow-through" },
        });
        return { ok: true };
      },
    });

    const facts: Round1Facts = {
      windUpExecutions: 1,
      followThroughAttempts: 2,
      hits: 1,
    };
    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 1,
        status: round1Observed(facts) ? "observed" : "missing",
        facts,
        runIds: [ctx.runId],
        meta: ctx.meta(`${prefix}-evidence`, attempt),
      }),
    );

    return "cleared";
  },
};
