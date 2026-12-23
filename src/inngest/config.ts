import { windupCancelled } from "./events";

/**
 * Flow-control config for each Inngest function.
 * Function definitions and the runtime panel both import these so the
 * config shown to the player is the config that ran.
 */

export const APP_ID = "seasons-beatings";

/** App-prefixed id Inngest puts on inngest/function.cancelled (M0 S3). */
export const SNOOZE_HAYMAKER_FUNCTION_ID = `${APP_ID}-snooze-haymaker`;

export const SNOOZE_SLEEP_MS = 6_000;

export const holidayPunchConfig = {
  id: "holiday-punch",
  retries: 3 as const,
};

/** Round 1 runs inline in the parent; display-only card. */
export const durableStepsConfig = {
  id: "holiday-punch",
  label: "durable-steps",
  retries: holidayPunchConfig.retries,
  steps: ["wind-up", "follow-through"] as const,
};

export const illegalMoveConfig = {
  id: "throw-illegal-move",
  retries: 3 as const,
};

/**
 * The corner's own retry budget, bigger than the parent's on purpose: the
 * scripted service fails once more than `holiday-punch` could have survived
 * by itself, so the invoke is what keeps the tournament alive.
 */
export const coachCornerConfig = {
  id: "coach-corner",
  retries: 10 as const,
};

/** Attempts one of the parent's own steps gets: the first plus its retries. */
export const PARENT_ATTEMPTS = holidayPunchConfig.retries + 1;

/** Don's office fails this often, then answers. */
export const CORNER_FAILURES = PARENT_ATTEMPTS;

/** Round 4 waits inline in the parent; display-only card. */
export const waitForEventConfig = {
  id: "holiday-punch",
  label: "wait-for-event",
  waitChunks: "10s × up to idle limit",
  event: "prompt.answered",
};

export const snoozeHaymakerConfig = {
  id: "snooze-haymaker",
  retries: 0 as const,
  cancelOn: [{ event: windupCancelled, match: "data.windupId" as const }],
  sleepMs: SNOOZE_SLEEP_MS,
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

/** M0 S10: limit 1 / 1s with default burst → ~1.05s gaps. */
export const throttledJabConfig = {
  id: "throttled-jab",
  retries: 1 as const,
  throttle: {
    limit: 1 as const,
    period: "1s" as const,
    key: "event.data.campaignId",
  },
};

export const releaseChargeConfig = {
  id: "release-charge",
  retries: 1 as const,
  debounce: {
    key: "event.data.roundKey",
    period: "2s" as const,
    timeout: "8s" as const,
  },
};

export const wrapComboConfig = {
  id: "wrap-combo",
  retries: 1 as const,
  batchEvents: {
    maxSize: 5 as const,
    timeout: "5s" as const,
    key: "event.data.roundKey",
  },
  /** Optional concurrency is allowed with batching; keep players isolated. */
  concurrency: {
    key: "event.data.campaignId",
    limit: 1 as const,
  },
};

export const santaConfig = {
  id: "holiday-punch",
  label: "agent-evals",
  experiment: "coach-pep-talk",
  variants: ["classic", "warm"] as const,
};

export const JAB_WINDOW_MS = 4_000;
export const CHARGE_WINDOW_MS = 10_000;
export const COMBO_WINDOW_MS = 8_000;

/** What the runtime panel shows for the current round. */
export const ROUND_FUNCTION_CARDS: Record<
  number,
  { title: string; config: Record<string, unknown> }
> = {
  1: {
    title: durableStepsConfig.label,
    config: {
      fn: durableStepsConfig.id,
      retries: durableStepsConfig.retries,
      steps: durableStepsConfig.steps,
    },
  },
  2: {
    title: illegalMoveConfig.id,
    config: {
      retries: illegalMoveConfig.retries,
      error: "NonRetriableError",
      onFailure: true,
    },
  },
  3: {
    title: coachCornerConfig.id,
    config: {
      retries: coachCornerConfig.retries,
      invoke: "step.invoke(coachCorner)",
      parentRetries: holidayPunchConfig.retries,
    },
  },
  4: {
    title: waitForEventConfig.label,
    config: {
      fn: waitForEventConfig.id,
      event: waitForEventConfig.event,
      wait: waitForEventConfig.waitChunks,
    },
  },
  5: {
    title: snoozeHaymakerConfig.id,
    config: {
      retries: snoozeHaymakerConfig.retries,
      sleepUntil: "event.data.landsAt",
      cancelOn: [{ event: "game/windup.cancelled", match: "data.windupId" }],
      listener: onHaymakerCancelledConfig.id,
    },
  },
  6: {
    title: twinPunchConfig.id,
    config: {
      retries: twinPunchConfig.retries,
      concurrency: twinPunchConfig.concurrency,
      workMs: twinPunchConfig.workMs,
    },
  },
  7: {
    title: throttledJabConfig.id,
    config: {
      retries: throttledJabConfig.retries,
      throttle: throttledJabConfig.throttle,
    },
  },
  8: {
    title: releaseChargeConfig.id,
    config: {
      retries: releaseChargeConfig.retries,
      debounce: releaseChargeConfig.debounce,
    },
  },
  9: {
    title: clonePunchConfig.id,
    config: {
      retries: clonePunchConfig.retries,
      fanOut: 4,
    },
  },
  10: {
    title: ringEntranceConfig.id,
    config: {
      retries: ringEntranceConfig.retries,
      concurrency: ringEntranceConfig.concurrency,
      priority: ringEntranceConfig.priority,
    },
  },
  11: {
    title: wrapComboConfig.id,
    config: {
      retries: wrapComboConfig.retries,
      batchEvents: wrapComboConfig.batchEvents,
      concurrency: wrapComboConfig.concurrency,
    },
  },
  12: {
    title: santaConfig.label,
    config: {
      experiment: santaConfig.experiment,
      variants: santaConfig.variants,
      scores: ["cleared-without-mercy", "player-loved-the-ending"],
    },
  },
};
