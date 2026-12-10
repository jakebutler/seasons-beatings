import { RetryAfterError } from "inngest";
import { spikes } from "./client";
import { s1Requested } from "./events";
import { spikeSyncWrite } from "./sync";

/**
 * S1: Does RetryAfterError(1000) retry in about a second?
 * Throws once on attempt 0, succeeds on retry. Timestamps via sync + return.
 */
export const s1RetryAfter = spikes.createFunction(
  {
    id: "spike-s1-retry-after",
    triggers: [s1Requested],
    retries: 2,
  },
  async ({ event, step, attempt }) => {
    const trialId = event.data.trialId;

    const result = await step.run("maybe-fail", () => {
      const now = Date.now();
      spikeSyncWrite(`s1:${trialId}:attempt:${attempt}`, { attempt, at: now });
      if (attempt === 0) {
        spikeSyncWrite(`s1:${trialId}:threw`, { at: now });
        throw new RetryAfterError("spike s1 forced retry", 1000);
      }
      spikeSyncWrite(`s1:${trialId}:ok`, { attempt, at: now });
      return { attempt, at: now };
    });

    return {
      trialId,
      successAttempt: result.attempt,
      successAt: result.at,
    };
  },
);
