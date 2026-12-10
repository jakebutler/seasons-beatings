import { NonRetriableError } from "inngest";
import { spikes } from "./client";
import { s2ChildRequested, s2Requested } from "./events";
import { spikeSyncWrite } from "./sync";

function serializeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      constructor: error.constructor?.name,
      // NonRetriableError / StepError may carry extras
      ...(typeof error === "object" && error !== null
        ? Object.fromEntries(
            Object.entries(error as unknown as Record<string, unknown>).filter(
              ([k]) => !["name", "message", "stack", "constructor"].includes(k),
            ),
          )
        : {}),
    };
  }
  return { value: error };
}

let onFailureRan = false;

export const s2ChildIllegal = spikes.createFunction(
  {
    id: "spike-s2-child",
    triggers: [s2ChildRequested],
    retries: 0,
    onFailure: async ({ event, error, step }) => {
      onFailureRan = true;
      const payload = {
        at: Date.now(),
        errorMessage: error.message,
        errorName: error.name,
        // FailureEventPayload nests the original event under data.event
        originalEventName: event.data.event?.name,
        originalTrialId: (event.data.event?.data as { trialId?: string } | undefined)
          ?.trialId,
        functionId: event.data.function_id,
        runId: event.data.run_id,
      };
      await step.run("record-on-failure", () => {
        spikeSyncWrite(`s2:${payload.originalTrialId ?? "unknown"}:onFailure`, payload);
        return payload;
      });
    },
  },
  async ({ event, step }) => {
    await step.run("throw-non-retriable", () => {
      spikeSyncWrite(`s2:${event.data.trialId}:child-threw`, { at: Date.now() });
      throw new NonRetriableError("spike s2 illegal move");
    });
  },
);

export const s2ParentInvoke = spikes.createFunction(
  {
    id: "spike-s2-parent",
    triggers: [s2Requested],
    retries: 0,
  },
  async ({ event, step }) => {
    const trialId = event.data.trialId;
    let caught = false;
    let errorShape: Record<string, unknown> | null = null;

    try {
      await step.invoke("invoke-child", {
        function: s2ChildIllegal,
        data: { trialId },
      });
    } catch (error) {
      caught = true;
      errorShape = serializeError(error);
      spikeSyncWrite(`s2:${trialId}:parent-caught`, { at: Date.now(), errorShape });
    }

    // Give onFailure a moment to land before we return (driver also polls sync).
    await step.sleep("settle-on-failure", "2s");

    return {
      trialId,
      caught,
      errorShape,
      // Module flag is only meaningful within the same process; sync file is authoritative.
      onFailureFlagInProcess: onFailureRan,
    };
  },
);
