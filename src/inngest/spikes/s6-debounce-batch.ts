import { spikes } from "./client";
import { s6BatchRequested, s6DebounceRequested } from "./events";
import { spikeSyncWrite } from "./sync";

/**
 * S6: debounce with key+timeout, and batchEvents with key — compare Dev Server vs Cloud.
 */
export const s6Debounced = spikes.createFunction(
  {
    id: "spike-s6-debounce",
    triggers: [s6DebounceRequested],
    debounce: {
      key: "event.data.key",
      period: "2s",
      timeout: "8s",
    },
    retries: 0,
  },
  async ({ event, step }) => {
    const result = await step.run("record-debounce", () => {
      const payload = {
        at: Date.now(),
        trialId: event.data.trialId,
        key: event.data.key,
        n: event.data.n,
        eventId: event.id,
      };
      spikeSyncWrite(`s6:debounce:${event.data.key}`, payload);
      spikeSyncWrite(`s6:debounce:last`, payload);
      return payload;
    });
    return result;
  },
);

export const s6Batched = spikes.createFunction(
  {
    id: "spike-s6-batch",
    triggers: [s6BatchRequested],
    batchEvents: {
      maxSize: 5,
      timeout: "5s",
      key: "event.data.key",
    },
    retries: 0,
  },
  async ({ events, step }) => {
    const result = await step.run("record-batch", () => {
      const payload = {
        at: Date.now(),
        key: events[0]?.data.key,
        trialId: events[0]?.data.trialId,
        count: events.length,
        ns: events.map((e) => e.data.n),
        eventIds: events.map((e) => e.id),
      };
      spikeSyncWrite(`s6:batch:${payload.key}`, payload);
      spikeSyncWrite(`s6:batch:last`, payload);
      return payload;
    });
    return result;
  },
);
