import { experiment } from "inngest";
import { createScorer } from "inngest/experimental";
import { z } from "zod";
import { spikes } from "./client";
import { s8Reacted, s8Requested } from "./events";
import { spikeSyncWrite } from "./sync";

export const s8ReactionScorer = createScorer(
  spikes,
  { id: "spike-s8-score-reaction", schema: z.object({ trialId: z.string() }) },
  async ({ step, event }) => {
    const trialId = event.data.trialId;
    spikeSyncWrite(`s8:${trialId}:scorer-started`, { at: Date.now() });

    const reaction = await step.waitForEvent("wait-reaction", {
      event: s8Reacted,
      timeout: "60s",
      if: `async.data.trialId == "${trialId}"`,
    });

    if (reaction === null) {
      spikeSyncWrite(`s8:${trialId}:scorer-timeout`, { at: Date.now() });
      return null;
    }

    const score = { name: "spike-loved-it", value: reaction.data.loved };
    spikeSyncWrite(`s8:${trialId}:scorer-done`, { at: Date.now(), score });
    return score;
  },
);

/**
 * S8: group.experiment, step.score, defer + createScorer on free plan.
 */
export const s8Experiment = spikes.createFunction(
  {
    id: "spike-s8-experiment",
    triggers: [s8Requested],
    retries: 0,
  },
  async ({ event, step, group, defer }) => {
    const trialId = event.data.trialId;

    const { result, variant, experimentRef } = await group.experiment("spike-pep", {
      variants: {
        classic: () =>
          step.run("pep-classic", () => {
            const payload = { variant: "classic" as const, at: Date.now(), trialId };
            spikeSyncWrite(`s8:${trialId}:variant`, payload);
            return payload;
          }),
        warm: () =>
          step.run("pep-warm", () => {
            const payload = { variant: "warm" as const, at: Date.now(), trialId };
            spikeSyncWrite(`s8:${trialId}:variant`, payload);
            return payload;
          }),
      },
      select: experiment.weighted({ classic: 50, warm: 50 }),
    });

    await step.score("score-now", {
      name: "spike-immediate",
      value: 1,
    });
    spikeSyncWrite(`s8:${trialId}:scored-now`, { at: Date.now(), variant });

    const parentBeforeDefer = Date.now();
    defer("score-reaction", {
      function: s8ReactionScorer,
      data: { trialId },
      experiment: experimentRef,
    });
    spikeSyncWrite(`s8:${trialId}:deferred`, { at: Date.now() });

    // Finish quickly after defer to see whether the parent stays open.
    const finishedAt = Date.now();
    const out = {
      trialId,
      variant,
      result,
      parentBeforeDefer,
      finishedAt,
      experimentRef: experimentRef ?? null,
    };
    spikeSyncWrite(`s8:${trialId}:parent-done`, out);
    return out;
  },
);
