import { spikes } from "./client";
import { s4Answered, s4Requested } from "./events";
import { spikeSyncWrite } from "./sync";

/**
 * S4: Does waitForEvent accept an `if` comparing async.data to a string literal?
 */
export const s4WaitIfLiteral = spikes.createFunction(
  {
    id: "spike-s4-wait-if",
    triggers: [s4Requested],
    retries: 0,
  },
  async ({ event, step }) => {
    const promptId = event.data.promptId;

    await step.run("open-prompt", () => {
      spikeSyncWrite(`s4:${event.data.trialId}:open`, { promptId, at: Date.now() });
      return { promptId };
    });

    // Intentionally a literal in the expression (the design's unverified pattern).
    const answered = await step.waitForEvent("wait-answer", {
      event: s4Answered,
      if: `async.data.promptId == "${promptId}"`,
      timeout: "15s",
    });

    const result = {
      trialId: event.data.trialId,
      promptId,
      matched: answered !== null,
      choice: answered?.data.choice ?? null,
      answeredEventId: answered?.id ?? null,
    };
    spikeSyncWrite(`s4:${event.data.trialId}:result`, result);
    return result;
  },
);
