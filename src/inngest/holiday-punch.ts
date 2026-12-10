import { inngest } from "./client";
import { punchRequested } from "./events";
import { store } from "./store";

export const holidayPunch = inngest.createFunction(
  {
    id: "holiday-punch",
    triggers: [punchRequested],
    retries: 3,
  },
  async ({ event, step, runId, attempt }) => {
    const campaignId = event.data.campaignId;
    const metaBase = {
      fn: "holiday-punch",
      runId,
      // Inngest's attempt is zero-indexed; the feed shows 1 for the first try
      attempt: attempt + 1,
    };

    await step.run("start", () =>
      store.recordStep({
        campaignId,
        key: "start",
        kind: "step.completed",
        meta: { ...metaBase, step: "start" },
        data: { message: "Campaign started" },
      }),
    );

    await step.run("hello", () =>
      store.recordStep({
        campaignId,
        key: "hello",
        kind: "step.completed",
        meta: { ...metaBase, step: "hello" },
        data: { message: "Hello from holiday-punch" },
      }),
    );

    return { status: "started", campaignId };
  },
);
