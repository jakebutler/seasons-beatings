import { experiment } from "inngest";
import { createScorer } from "inngest/experimental";
import { z } from "zod";
import { round12Observed, type Round12Facts } from "../../domain/evidence";
import {
  ULTIMATE_APPROVE,
  type Round12State,
} from "../../domain/roundState";
import { inngest } from "../client";
import { finaleReacted } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { prompt } from "../patterns";
import { store } from "../store";

export const scoreReaction = createScorer(
  inngest,
  {
    id: "score-reaction",
    schema: z.object({ campaignId: z.string() }),
  },
  async ({ step, event, runId }) => {
    const campaignId = event.data.campaignId;

    // A reaction sent before the scorer waits would otherwise be lost.
    const existing = await step.run("read-finale", () =>
      store.readFinale({ campaignId }),
    );

    let loved: boolean | null = null;
    if (existing?.reaction === "loved") loved = true;
    else if (existing?.reaction === "humbug") loved = false;

    if (loved === null) {
      const reaction = await step.waitForEvent("wait-reaction", {
        event: finaleReacted,
        timeout: "120s",
        if: `async.data.campaignId == "${campaignId}"`,
      });

      // Ledger decides either way.
      const again = await step.run("read-finale-after-wait", () =>
        store.readFinale({ campaignId }),
      );
      if (again?.reaction === "loved") loved = true;
      else if (again?.reaction === "humbug") loved = false;
      else if (reaction != null) {
        loved = reaction.data.loved;
      }
    }

    if (loved === null) {
      return null;
    }

    const score = { name: "player-loved-the-ending", value: loved };

    await step.run("record-deferred-score", () =>
      store.recordScore({
        campaignId,
        name: score.name,
        value: score.value,
        meta: {
          fn: "score-reaction",
          runId,
          step: "record-deferred-score",
          attempt: 1,
          roundAttempt: 1,
        },
      }),
    );

    return score;
  },
);

export const round12Santa: RoundModule = {
  n: 12,
  async play(ctx, { attempt, mercy }): Promise<RoundOutcome> {
    const prefix = `r12-a${attempt}`;
    const group = ctx.group;
    const defer = ctx.defer;
    if (!group || !defer) {
      throw new Error("Round 12 requires group.experiment and defer on ctx");
    }

    const { result: pep, variant, experimentRef } = await group.experiment(
      "coach-pep-talk",
      {
        variants: {
          classic: () =>
            ctx.step.run(`${prefix}-pep-classic`, () =>
              store.pepTalk({
                campaignId: ctx.campaignId,
                variant: "classic",
                expectedRound: 12,
                expectedAttempt: attempt,
                meta: ctx.meta(`${prefix}-pep-classic`, attempt, 1),
              }),
            ),
          warm: () =>
            ctx.step.run(`${prefix}-pep-warm`, () =>
              store.pepTalk({
                campaignId: ctx.campaignId,
                variant: "warm",
                expectedRound: 12,
                expectedAttempt: attempt,
                meta: ctx.meta(`${prefix}-pep-warm`, attempt, 1),
              }),
            ),
        },
        select: experiment.weighted({ classic: 50, warm: 50 }),
      },
    );

    const pepTalk =
      typeof pep === "object" &&
      pep != null &&
      "pepTalk" in pep &&
      typeof (pep as { pepTalk?: unknown }).pepTalk === "string"
        ? (pep as { pepTalk: string }).pepTalk
        : "";

    const baseState: Round12State = {
      kind: "santa",
      variant: variant as "classic" | "warm",
      pepTalk,
    };

    const answer = await prompt(ctx, {
      round: 12,
      attempt,
      options: ULTIMATE_APPROVE,
      hint: mercy
        ? "Mercy: approve the mystery move."
        : `Coach: ${pepTalk}`,
      baseState,
    });

    if (!answer) {
      await ctx.step.run(`${prefix}-evidence-idle`, () =>
        store.writeEvidence({
          campaignId: ctx.campaignId,
          primitive: 12,
          status: "missing",
          facts: {
            experimentName: "coach-pep-talk",
            variant,
            idle: true,
          },
          runIds: [ctx.runId],
          meta: ctx.meta(`${prefix}-evidence-idle`, attempt, 1),
        }),
      );
      return "abandoned";
    }

    if (answer.choice !== "approve" && !mercy) {
      // Keep an unapproved move out of the receipt; the approved attempt writes evidence.
      return "retry";
    }

    if (mercy && answer.choice !== "approve") {
      await ctx.step.run(`${prefix}-mercy-mark`, () =>
        store.recordMercy({
          campaignId: ctx.campaignId,
          round: 12,
          attempt,
          meta: ctx.meta(`${prefix}-mercy-mark`, attempt, 1),
        }),
      );
    }

    const hug = await ctx.step.run(`${prefix}-hug`, () =>
      store.commitHug({
        campaignId: ctx.campaignId,
        expectedRound: 12,
        expectedAttempt: attempt,
        meta: ctx.meta(`${prefix}-hug`, attempt, 1),
      }),
    );

    const mercyPasses =
      typeof hug === "object" &&
      hug != null &&
      "mercyPasses" in hug &&
      typeof (hug as { mercyPasses?: unknown }).mercyPasses === "number"
        ? (hug as { mercyPasses: number }).mercyPasses
        : 0;

    const clearedWithoutMercy = mercyPasses === 0;
    await ctx.step.score(`${prefix}-score-mercy`, {
      name: "cleared-without-mercy",
      value: clearedWithoutMercy,
    });

    await ctx.step.run(`${prefix}-record-immediate-score`, () =>
      store.recordScore({
        campaignId: ctx.campaignId,
        name: "cleared-without-mercy",
        value: clearedWithoutMercy,
        meta: ctx.meta(`${prefix}-record-immediate-score`, attempt, 1),
      }),
    );

    defer("score-reaction", {
      function: scoreReaction,
      data: { campaignId: ctx.campaignId },
      experiment: experimentRef,
    });

    const facts: Round12Facts = {
      experimentName: "coach-pep-talk",
      variant: String(variant),
      scores: [
        { name: "cleared-without-mercy", value: clearedWithoutMercy },
      ],
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 12,
        status: round12Observed(facts) ? "observed" : "missing",
        facts: {
          ...facts,
          pepTalk,
          mercyPasses,
          experimentRef: experimentRef ?? null,
        },
        runIds: [ctx.runId],
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      }),
    );

    return "cleared";
  },
};
