import {
  round4Observed,
  type Round4Facts,
} from "../../domain/evidence";
import {
  BLOCK_DODGE,
  type CoachTip,
  type Round4State,
} from "../../domain/roundState";
import { flurryTelegraph } from "../../domain/seed";
import type { RoundModule, RoundOutcome } from "../patterns";
import { prompt } from "../patterns";
import { store } from "../store";

export const round4Listener: RoundModule = {
  n: 4,
  async play(ctx, { attempt, mercy }): Promise<RoundOutcome> {
    const prefix = `r4-a${attempt}`;

    const campaign = await ctx.step.run(`${prefix}-load`, () =>
      store.getCampaign({ campaignId: ctx.campaignId }),
    );
    if (!campaign) {
      return "abandoned";
    }

    const tip: CoachTip = campaign.coachTip ?? "block";
    const telegraph = flurryTelegraph(campaign.seed, 4, attempt);

    const baseState: Round4State = {
      kind: "listener",
      telegraph,
      tip,
    };

    const telegraphResult = await ctx.step.run(`${prefix}-telegraph`, async () => {
      const waitStartedAt = Date.now();
      const state: Round4State = { ...baseState, waitStartedAt };
      await store.patchRoundState({
        campaignId: ctx.campaignId,
        key: `${prefix}-telegraph`,
        expectedRound: 4,
        expectedAttempt: attempt,
        roundState: state,
        kind: "step.completed",
        meta: ctx.meta(`${prefix}-telegraph`, attempt, 1),
        data: { telegraph, tip, waitStartedAt },
      });
      return { waitStartedAt, state };
    });

    const answer = await prompt(ctx, {
      round: 4,
      attempt,
      options: BLOCK_DODGE,
      hint: mercy
        ? `Mercy: the coach says ${tip}.`
        : `Flurry telegraphs ${telegraph}. Coach said: ${tip}.`,
      baseState: telegraphResult.state,
    });

    if (!answer) {
      const facts: Round4Facts = {
        promptId: `${ctx.campaignId}:r4:a${attempt}`,
        timedOut: true,
      };
      await ctx.step.run(`${prefix}-evidence-timeout`, () =>
        store.writeEvidence({
          campaignId: ctx.campaignId,
          primitive: 4,
          status: "missing",
          facts,
          runIds: [ctx.runId],
          meta: ctx.meta(`${prefix}-evidence-timeout`, attempt, 1),
        }),
      );
      return "abandoned";
    }

    const correct = answer.choice === tip;
    const matchedEventId =
      answer.wokeBy === "event" ? answer.eventId : undefined;

    const resolveResult = await ctx.step.run(`${prefix}-resolve`, async () => {
      const waitEndedAt = Date.now();
      await store.patchRoundState({
        campaignId: ctx.campaignId,
        key: `${prefix}-resolve`,
        expectedRound: 4,
        expectedAttempt: attempt,
        roundState: {
          ...telegraphResult.state,
          correct,
          waitEndedAt,
          matchedEventId,
          timedOut: false,
          wokeBy: answer.wokeBy,
        } satisfies Round4State,
        kind: correct ? "step.completed" : "step.failed",
        meta: ctx.meta(`${prefix}-resolve`, attempt, 1),
        data: {
          choice: answer.choice,
          correct,
          wokeBy: answer.wokeBy,
          ...(matchedEventId ? { eventId: matchedEventId } : {}),
        },
      });
      return { waitEndedAt };
    });

    if (!correct && !mercy) {
      return "retry";
    }

    if (!correct && mercy) {
      await ctx.step.run(`${prefix}-mercy`, () =>
        store.recordMercy({
          campaignId: ctx.campaignId,
          round: 4,
          attempt,
          meta: ctx.meta(`${prefix}-mercy`, attempt, 1),
        }),
      );
    }

    const facts: Round4Facts = {
      promptId: `${ctx.campaignId}:r4:a${attempt}`,
      timedOut: false,
      wokeBy: answer.wokeBy,
      ...(matchedEventId ? { matchedEventId } : {}),
      waitDurationMs:
        resolveResult.waitEndedAt - telegraphResult.waitStartedAt,
      correct: correct || mercy,
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 4,
        status: round4Observed({ ...facts, correct: true })
          ? "observed"
          : "missing",
        facts: {
          ...facts,
          choice: answer.choice,
          tip,
          telegraph,
          mercy: mercy && !correct,
        },
        runIds: [ctx.runId],
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      }),
    );

    return "cleared";
  },
};
