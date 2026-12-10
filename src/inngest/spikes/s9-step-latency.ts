import { spikes } from "./client";
import { s9Requested } from "./events";
import { spikeSyncWrite } from "./sync";

/**
 * S9: Per-step latency with checkpointing on.
 * Vercel deploy is out of scope for this spike task; measure local / connect host.
 */
export const s9StepLatency = spikes.createFunction(
  {
    id: "spike-s9-step-latency",
    triggers: [{ event: s9Requested, if: 'event.data.mode == "checkpoint"' }],
    checkpointing: true,
    retries: 0,
  },
  async ({ event, step }) => {
    const trialId = event.data.trialId;
    const marks: { step: string; at: number }[] = [];

    for (let i = 1; i <= 5; i++) {
      const mark = await step.run(`step-${i}`, () => {
        const at = Date.now();
        return { step: `step-${i}`, at };
      });
      marks.push(mark);
    }

    const gaps = marks.slice(1).map((m, i) => m.at - marks[i]!.at);
    const result = {
      trialId,
      checkpointing: true,
      marks,
      gapsMs: gaps,
      meanGapMs: gaps.reduce((a, b) => a + b, 0) / gaps.length,
      maxGapMs: Math.max(...gaps),
      minGapMs: Math.min(...gaps),
    };
    spikeSyncWrite(`s9:${trialId}:result`, result);
    return result;
  },
);

export const s9StepLatencyNoCheckpoint = spikes.createFunction(
  {
    id: "spike-s9-step-latency-plain",
    triggers: [{ event: s9Requested, if: 'event.data.mode == "plain"' }],
    checkpointing: false,
    retries: 0,
  },
  async ({ event, step }) => {
    const trialId = event.data.trialId;
    const marks: { step: string; at: number }[] = [];
    for (let i = 1; i <= 5; i++) {
      const mark = await step.run(`step-${i}`, () => {
        const at = Date.now();
        return { step: `step-${i}`, at };
      });
      marks.push(mark);
    }
    const gaps = marks.slice(1).map((m, i) => m.at - marks[i]!.at);
    const result = {
      trialId,
      checkpointing: false,
      marks,
      gapsMs: gaps,
      meanGapMs: gaps.reduce((a, b) => a + b, 0) / gaps.length,
      maxGapMs: Math.max(...gaps),
      minGapMs: Math.min(...gaps),
    };
    spikeSyncWrite(`s9:${trialId}:result`, result);
    return result;
  },
);
