import { spikes } from "./client";
import { s10Requested } from "./events";
import { spikeSyncRead, spikeSyncWrite } from "./sync";

type ThrottleConfig = {
  limit: number;
  period: `${number}s`;
  burst?: number;
};

/**
 * Several throttle configs as separate functions. Trigger `if` selects by config name.
 */
function makeThrottled(id: string, configName: string, throttle: ThrottleConfig) {
  return spikes.createFunction(
    {
      id,
      triggers: [
        {
          event: s10Requested,
          if: `event.data.config == "${configName}"`,
        },
      ],
      throttle: {
        limit: throttle.limit,
        period: throttle.period,
        ...(throttle.burst !== undefined ? { burst: throttle.burst } : {}),
        key: "event.data.trialId",
      },
      retries: 0,
    },
    async ({ event, step }) => {
      const startedAt = await step.run("jab", () => {
        const at = Date.now();
        const payload = {
          at,
          trialId: event.data.trialId,
          config: event.data.config,
          seq: event.data.seq,
        };
        spikeSyncWrite(`s10:${event.data.trialId}:${event.data.seq}`, payload);
        const logKey = `s10:${event.data.trialId}:order`;
        const prev = spikeSyncRead<Array<typeof payload>>(logKey);
        spikeSyncWrite(logKey, [...(prev?.value ?? []), payload]);
        return at;
      });
      return {
        trialId: event.data.trialId,
        config: event.data.config,
        seq: event.data.seq,
        startedAt,
      };
    },
  );
}

export const s10Limit1Period1s = makeThrottled("spike-s10-t-1-1s", "limit1-period1s", {
  limit: 1,
  period: "1s",
});

export const s10Limit1Period1sBurst3 = makeThrottled(
  "spike-s10-t-1-1s-b3",
  "limit1-period1s-burst3",
  { limit: 1, period: "1s", burst: 3 },
);

export const s10Limit2Period2s = makeThrottled("spike-s10-t-2-2s", "limit2-period2s", {
  limit: 2,
  period: "2s",
});

export const s10Limit1Period1sBurst1 = makeThrottled(
  "spike-s10-t-1-1s-b1",
  "limit1-period1s-burst1",
  { limit: 1, period: "1s", burst: 1 },
);
