import { spikes } from "./client";
import { s5Answered, s5Requested } from "./events";
import { spikeSyncWrite } from "./sync";

/**
 * S5: How soon after the preceding step completes is waitForEvent registered?
 * Driver sends s5.answered at controlled delays after the mark sync write.
 */
export const s5WaitRegistration = spikes.createFunction(
  {
    id: "spike-s5-wait-registration",
    triggers: [s5Requested],
    retries: 0,
  },
  async ({ event, step }) => {
    const trialId = event.data.trialId;

    const marked = await step.run("mark-before-wait", () => {
      const at = Date.now();
      spikeSyncWrite(`s5:${trialId}:marked`, { at });
      return { at };
    });

    const answered = await step.waitForEvent("wait-answer", {
      event: s5Answered,
      if: `async.data.trialId == "${trialId}"`,
      timeout: "8s",
    });

    const result = {
      trialId,
      markedAt: marked.at,
      caught: answered !== null,
      sentAt: answered?.data.sentAt ?? null,
      gapMs:
        answered?.data.sentAt !== undefined ? answered.data.sentAt - marked.at : null,
    };
    spikeSyncWrite(`s5:${trialId}:result`, result);
    return result;
  },
);
