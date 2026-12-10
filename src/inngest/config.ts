import { windupCancelled } from "./events";

/**
 * Flow-control config for each Inngest function.
 * Function definitions and (later) the runtime panel both import these so the
 * config shown to the player is the config that ran.
 */

export const APP_ID = "seasons-beatings";

/** App-prefixed id Inngest puts on inngest/function.cancelled (M0 S3). */
export const SNOOZE_HAYMAKER_FUNCTION_ID = `${APP_ID}-snooze-haymaker`;

export const SNOOZE_SLEEP_MS = 6_000;

export const snoozeHaymakerConfig = {
  id: "snooze-haymaker",
  retries: 0 as const,
  cancelOn: [{ event: windupCancelled, match: "data.windupId" as const }],
};

export const onHaymakerCancelledConfig = {
  id: "on-haymaker-cancelled",
  retries: 1 as const,
  /** Filter on the app-prefixed function id (M0 S3). */
  cancelledIf: `event.data.function_id == "${SNOOZE_HAYMAKER_FUNCTION_ID}"`,
};

export const twinPunchConfig = {
  id: "twin-punch",
  retries: 1 as const,
  /** Campaign + head so players do not share lanes. */
  concurrency: {
    key: "event.data.concurrencyKey",
    limit: 1 as const,
  },
  workMs: 600,
};

export const clonePunchConfig = {
  id: "clone-punch",
  retries: 3 as const,
};

export const ringEntranceConfig = {
  id: "ring-entrance",
  retries: 1 as const,
  concurrency: {
    key: "event.data.campaignId",
    limit: 1 as const,
  },
  /**
   * Priority from a server-assigned field on the event (not client-supplied).
   * Match M0 S7 spike shape (ternary), not a bare number field — Dev Server
   * reordered reliably with this form under concurrency limit 1.
   */
  priority: {
    run: "event.data.express == true ? 100 : 0",
  },
  blockerWorkMs: 2_500,
  courtierWorkMs: 400,
};

export const EXPRESS_PRIORITY = 100;
export const STANDARD_PRIORITY = 0;
