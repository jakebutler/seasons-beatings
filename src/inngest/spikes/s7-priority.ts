import { spikes } from "./client";
import { s7Requested } from "./events";
import { spikeSyncRead, spikeSyncWrite } from "./sync";

/**
 * S7: Does priority reorder queued runs under concurrency limit 1?
 * Keyed and unkeyed are separate functions, gated by trigger `if` on mode.
 */
async function hold(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

export const s7Keyed = spikes.createFunction(
  {
    id: "spike-s7-keyed",
    triggers: [{ event: s7Requested, if: 'event.data.mode == "keyed"' }],
    concurrency: { key: "event.data.lane", limit: 1 },
    priority: {
      run: "event.data.role == 'express' ? 100 : 0",
    },
    retries: 0,
  },
  async ({ event, step }) => {
    const startedAt = await step.run("work", async () => {
      const at = Date.now();
      const payload = {
        at,
        trialId: event.data.trialId,
        role: event.data.role,
        seq: event.data.seq,
        lane: event.data.lane,
        mode: "keyed" as const,
      };
      spikeSyncWrite(
        `s7:${event.data.trialId}:start:${event.data.role}:${event.data.seq}`,
        payload,
      );
      const logKey = `s7:${event.data.trialId}:order`;
      const prev = spikeSyncRead<Array<typeof payload>>(logKey);
      spikeSyncWrite(logKey, [...(prev?.value ?? []), payload]);
      await hold(event.data.role === "blocker" ? 3000 : 400);
      return at;
    });
    return {
      trialId: event.data.trialId,
      role: event.data.role,
      seq: event.data.seq,
      startedAt,
      mode: "keyed" as const,
    };
  },
);

export const s7Unkeyed = spikes.createFunction(
  {
    id: "spike-s7-unkeyed",
    triggers: [{ event: s7Requested, if: 'event.data.mode == "unkeyed"' }],
    concurrency: { limit: 1 },
    priority: {
      run: "event.data.role == 'express' ? 100 : 0",
    },
    retries: 0,
  },
  async ({ event, step }) => {
    const startedAt = await step.run("work", async () => {
      const at = Date.now();
      const payload = {
        at,
        trialId: event.data.trialId,
        role: event.data.role,
        seq: event.data.seq,
        lane: event.data.lane,
        mode: "unkeyed" as const,
      };
      spikeSyncWrite(
        `s7:${event.data.trialId}:start:${event.data.role}:${event.data.seq}`,
        payload,
      );
      const logKey = `s7:${event.data.trialId}:order`;
      const prev = spikeSyncRead<Array<typeof payload>>(logKey);
      spikeSyncWrite(logKey, [...(prev?.value ?? []), payload]);
      await hold(event.data.role === "blocker" ? 3000 : 400);
      return at;
    });
    return {
      trialId: event.data.trialId,
      role: event.data.role,
      seq: event.data.seq,
      startedAt,
      mode: "unkeyed" as const,
    };
  },
);
