import { RetryAfterError } from "inngest";
import type { GetStepTools } from "inngest";
import { BELL_CHUNK_SEC, BELL_CHUNKS, bellIdFor } from "../domain/bell";
import { promptIdFor, roundKey } from "../domain/rounds";
import type { PromptOption } from "../domain/roundState";
import type { inngest } from "./client";
import { bellRung, promptAnswered, roundResolved } from "./events";
import { store, type StepMeta } from "./store";

export type RoundOutcome = "cleared" | "retry" | "abandoned";

export type RoundPlayArgs = {
  attempt: number;
  mercy: boolean;
};

type ParentHandlerArgs = Parameters<
  Parameters<typeof inngest.createFunction>[1]
>[0];

export type RoundCtx = {
  campaignId: string;
  runId: string;
  step: GetStepTools<typeof inngest>;
  /** Present on the parent; required by round 12. */
  group?: ParentHandlerArgs["group"];
  /** Present on the parent; required by round 12. */
  defer?: ParentHandlerArgs["defer"];
  /**
   * Build StepMeta. `roundAttempt` is the round replay (1–3).
   * `executionAttempt` is the step-body attempt (from the execution log or SDK).
   */
  meta: (
    stepName: string,
    roundAttempt: number,
    executionAttempt?: number,
  ) => StepMeta;
};

export type RoundModule = {
  n: number;
  play: (ctx: RoundCtx, args: RoundPlayArgs) => Promise<RoundOutcome>;
};

/** Idle prompt wait: 10s chunks, ledger read after each. Override with PROMPT_IDLE_CHUNKS. */
export function promptIdleChunks(): number {
  const raw = process.env.PROMPT_IDLE_CHUNKS;
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  return 9; // 9 × 10s = 90s
}

/**
 * Test-only: skip round-1 scripted fault so follow-through runs once and
 * evidence becomes "missing". Documented in DECISIONS.md; leave unset in play.
 */
export function round1FaultDisabled(): boolean {
  return process.env.DISABLE_ROUND1_FAULT === "1";
}

export type PromptAnswer = {
  choice: string;
  inputId: string;
  eventId: string;
  at: number;
  wokeBy: "event" | "ledger";
};

/**
 * Open a prompt, wait in 10s chunks, read the ledger after every chunk.
 * Returns the answer (with wokeBy) or null on idle timeout.
 */
export async function prompt(
  ctx: RoundCtx,
  args: {
    round: number;
    attempt: number;
    options: PromptOption[];
    hint?: string;
    baseState: unknown;
  },
): Promise<PromptAnswer | null> {
  const { step, campaignId } = ctx;
  const id = promptIdFor(campaignId, args.round, args.attempt);
  const prefix = `r${args.round}-a${args.attempt}`;

  await step.run(`${prefix}-open-prompt`, () =>
    store.openPrompt({
      campaignId,
      promptId: id,
      expectedRound: args.round,
      expectedAttempt: args.attempt,
      options: args.options,
      hint: args.hint,
      baseState: args.baseState,
      meta: ctx.meta(`${prefix}-open-prompt`, args.attempt, 1),
    }),
  );

  const chunks = promptIdleChunks();
  for (let chunk = 0; chunk < chunks; chunk++) {
    const matched = await step.waitForEvent(`${prefix}-wait-${chunk}`, {
      event: promptAnswered,
      if: `async.data.promptId == "${id}"`,
      timeout: "10s",
    });
    const read = await step.run(`${prefix}-read-${chunk}`, () =>
      store.readAnswer({ campaignId, promptId: id }),
    );
    if (read.answer) {
      const wokeBy: "event" | "ledger" = matched != null ? "event" : "ledger";
      const matchedId =
        matched != null &&
        typeof matched === "object" &&
        "id" in matched &&
        typeof (matched as { id?: unknown }).id === "string"
          ? (matched as { id: string }).id
          : read.answer.eventId;
      return {
        choice: read.answer.choice,
        inputId: read.answer.inputId,
        eventId: wokeBy === "event" ? matchedId : read.answer.eventId,
        at: read.answer.at,
        wokeBy,
      };
    }
  }
  return null;
}

/**
 * Run a step that may throw RetryAfterError once, decided by tripFault.
 * Records each body execution in the append-only log before the fault check.
 * The step body after the fault check must be idempotent.
 */
export async function withFault(
  ctx: RoundCtx,
  args: {
    round: number;
    attempt: number;
    stepId: string;
    executionKey: string;
    faultKey: string;
    message: string;
    run: (exec: { count: number; at: number; attempt: number }) => Promise<unknown>;
  },
): Promise<unknown> {
  return ctx.step.run(args.stepId, async () => {
    const exec = await store.recordExecution({
      campaignId: ctx.campaignId,
      key: args.executionKey,
      meta: ctx.meta(args.stepId, args.attempt, 1),
    });
    const meta = ctx.meta(args.stepId, args.attempt, exec.attempt);

    const skipFault =
      args.round === 1 && round1FaultDisabled();
    if (!skipFault) {
      const decision = await store.tripFault({
        campaignId: ctx.campaignId,
        faultKey: args.faultKey,
        expectedRound: args.round,
        expectedAttempt: args.attempt,
        meta,
      });
      if (decision.trip) {
        throw new RetryAfterError(args.message, 1000);
      }
    }
    return args.run(exec);
  });
}

/** Job row as returned from closeRound / listJobs (after Convex jsonify). */
export type LedgerJob = {
  jobId: string;
  kind: string;
  lane?: string;
  status: "pending" | "running" | "done" | "cancelled" | "failed";
  startedAt?: number;
  endedAt?: number;
  runId?: string;
  attempts: number;
  result?: unknown;
  roundKey?: string;
};

export type RoundLedgerSummary = {
  roundKey: string;
  roundComplete: boolean;
  jobCount: number;
  jobs: LedgerJob[];
};

/**
 * Wait for child jobs to finish a round. Events wake; the ledger decides.
 * Checks the ledger first (in case the wake arrived early), then waits in
 * chunks, reading the ledger after every chunk whether or not the event matched.
 */
export async function waitForRound(
  ctx: RoundCtx,
  args: {
    round: number;
    attempt: number;
    /** Total wait budget in whole seconds (default 30). */
    timeoutSec?: number;
    chunkSec?: number;
  },
): Promise<RoundLedgerSummary> {
  const { step, campaignId } = ctx;
  const key = roundKey(campaignId, args.round, args.attempt);
  const prefix = `r${args.round}-a${args.attempt}`;
  const timeoutSec = args.timeoutSec ?? 30;
  const chunkSec = args.chunkSec ?? 10;
  const chunks = Math.max(1, Math.ceil(timeoutSec / chunkSec));

  let summary = (await step.run(`${prefix}-ledger-0`, () =>
    store.closeRound({ campaignId, roundKey: key }),
  )) as RoundLedgerSummary;
  if (summary.roundComplete) {
    return summary;
  }

  for (let chunk = 0; chunk < chunks; chunk++) {
    await step.waitForEvent(`${prefix}-wait-round-${chunk}`, {
      event: roundResolved,
      if: `async.data.roundKey == "${key}"`,
      timeout: `${chunkSec}s`,
    });
    summary = (await step.run(`${prefix}-ledger-${chunk + 1}`, () =>
      store.closeRound({ campaignId, roundKey: key }),
    )) as RoundLedgerSummary;
    if (summary.roundComplete) {
      return summary;
    }
  }
  return summary;
}

/** Bell wait chunks. Override with BELL_IDLE_CHUNKS (tests, load checks). */
export function bellChunks(): number {
  const raw = process.env.BELL_IDLE_CHUNKS;
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  return BELL_CHUNKS;
}

/**
 * The bell before a round: open it, then wait for the player to ring it.
 *
 * A matched event means the ring is already in the ledger (the input route
 * writes Convex before it sends), so that case skips the ledger read. Only a
 * chunk that times out reads the ledger, which recovers a ring that was sent
 * before the wait registered. If nobody rings at all the bell is closed and
 * the round starts anyway: an empty tab is caught by the next prompt's idle
 * timeout, and a round that needs no input should not hang the show.
 */
export async function bell(
  ctx: RoundCtx,
  forRound: number,
): Promise<"rung" | "timeout" | "gone"> {
  const { step, campaignId } = ctx;
  const id = bellIdFor(campaignId, forRound);
  const prefix = `bell-r${forRound}`;

  const opened = await step.run(`${prefix}-open`, () =>
    store.openBell({
      campaignId,
      bellId: id,
      forRound,
      meta: ctx.meta(`${prefix}-open`, 1, 1),
    }),
  );
  if (!opened.waiting) {
    return "gone";
  }

  const chunks = bellChunks();
  for (let chunk = 0; chunk < chunks; chunk++) {
    const matched = await step.waitForEvent(`${prefix}-wait-${chunk}`, {
      event: bellRung,
      if: `async.data.bellId == "${id}"`,
      timeout: `${BELL_CHUNK_SEC}s`,
    });
    if (matched != null) {
      return "rung";
    }
    const read = await step.run(`${prefix}-read-${chunk}`, () =>
      store.readBell({ campaignId, bellId: id }),
    );
    if (read.rung) {
      return "rung";
    }
    if (read.gone) {
      return "gone";
    }
  }

  await step.run(`${prefix}-close`, () =>
    store.closeBell({
      campaignId,
      bellId: id,
      meta: ctx.meta(`${prefix}-close`, 1, 1),
    }),
  );
  return "timeout";
}

/**
 * Three-attempt mercy loop. Idle abandonment is returned from round.play.
 */
export async function playRound(
  ctx: RoundCtx,
  round: RoundModule,
): Promise<RoundOutcome> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await ctx.step.run(`r${round.n}-a${attempt}-begin`, () =>
      store.beginRound({
        campaignId: ctx.campaignId,
        round: round.n,
        attempt,
        roundState: {},
        meta: ctx.meta(`r${round.n}-a${attempt}-begin`, attempt, 1),
      }),
    );

    const outcome = await round.play(ctx, {
      attempt,
      mercy: attempt === 3,
    });

    if (outcome === "retry") {
      continue;
    }
    if (outcome === "abandoned") {
      await ctx.step.run(`r${round.n}-a${attempt}-abandon`, () =>
        store.abandonCampaign({
          campaignId: ctx.campaignId,
          reason: "idle",
          meta: ctx.meta(`r${round.n}-a${attempt}-abandon`, attempt, 1),
        }),
      );
      return "abandoned";
    }
    return "cleared";
  }
  return "cleared";
}
