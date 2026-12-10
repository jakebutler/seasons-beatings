import { spikes } from "./client";
import { s3Cancel, s3Requested } from "./events";
import { spikeSyncWrite } from "./sync";

/**
 * S3: cancelOn → inngest/function.cancelled payload shape and if-filter by function id.
 */
export const s3Sleeping = spikes.createFunction(
  {
    id: "spike-s3-sleeping",
    triggers: [s3Requested],
    cancelOn: [{ event: s3Cancel, match: "data.windupId" }],
    retries: 0,
  },
  async ({ event, step }) => {
    spikeSyncWrite(`s3:${event.data.trialId}:sleeping`, {
      at: Date.now(),
      windupId: event.data.windupId,
    });
    await step.sleep("long-windup", "30s");
    await step.run("land", () => {
      spikeSyncWrite(`s3:${event.data.trialId}:landed`, { at: Date.now() });
      return { landed: true };
    });
    return { landed: true };
  },
);

export const s3OnCancelled = spikes.createFunction(
  {
    id: "spike-s3-on-cancelled",
    triggers: [
      {
        event: "inngest/function.cancelled",
        // Prefer the app-prefixed id; also accept the bare function id if that is what Cloud sends.
        if: 'event.data.function_id == "seasons-beatings-spikes-spike-s3-sleeping" || event.data.function_id == "spike-s3-sleeping"',
      },
    ],
    retries: 0,
  },
  async ({ event, step }) => {
    const recorded = await step.run("record-cancelled", () => {
      const raw = JSON.parse(JSON.stringify(event)) as Record<string, unknown>;
      const data = event.data as Record<string, unknown>;
      const payload = {
        at: Date.now(),
        name: event.name,
        data,
        eventKeys: Object.keys(event),
        raw,
      };
      spikeSyncWrite(`s3:listener`, payload);
      const runId = typeof data.run_id === "string" ? data.run_id : null;
      if (runId) spikeSyncWrite(`s3:cancelled-run:${runId}`, payload);
      const fnId = typeof data.function_id === "string" ? data.function_id : "fn";
      spikeSyncWrite(`s3:cancelled:${fnId}`, payload);
      return payload;
    });
    return recorded;
  },
);
