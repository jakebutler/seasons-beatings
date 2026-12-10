import { RetryAfterError } from "inngest";
import type { GetStepTools } from "inngest";
import { promptIdFor } from "../domain/rounds";
import type { PromptOption } from "../domain/roundState";
import type { inngest } from "./client";
import { promptAnswered } from "./events";
import { store, type StepMeta } from "./store";

export type RoundOutcome = "cleared" | "retry" | "abandoned";

export type RoundPlayArgs = {
  attempt: number;
  mercy: boolean;
};

export type RoundCtx = {
  campaignId: string;
  runId: string;
  step: GetStepTools<typeof inngest>;
  meta: (stepName: string, attempt: number) => StepMeta;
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
 * Open a prompt, wait in 10s chunks, read the ledger after every chunk.
 * Returns the answer or null on idle timeout.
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
): Promise<{
  choice: string;
  inputId: string;
  eventId: string;
  at: number;
} | null> {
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
      meta: ctx.meta(`${prefix}-open-prompt`, args.attempt),
    }),
  );

  const chunks = promptIdleChunks();
  for (let chunk = 0; chunk < chunks; chunk++) {
    await step.waitForEvent(`${prefix}-wait-${chunk}`, {
      event: promptAnswered,
      if: `async.data.promptId == "${id}"`,
      timeout: "10s",
    });
    const read = await step.run(`${prefix}-read-${chunk}`, () =>
      store.readAnswer({ campaignId, promptId: id }),
    );
    if (read.answer) {
      return {
        choice: read.answer.choice,
        inputId: read.answer.inputId,
        eventId: read.answer.eventId,
        at: read.answer.at,
      };
    }
  }
  return null;
}

/**
 * Run a step that may throw RetryAfterError once, decided by tripFault.
 * The step body after the fault check must be idempotent.
 */
export async function withFault(
  ctx: RoundCtx,
  args: {
    round: number;
    attempt: number;
    stepId: string;
    faultKey: string;
    message: string;
    run: () => Promise<unknown>;
  },
): Promise<unknown> {
  return ctx.step.run(args.stepId, async () => {
    const decision = await store.tripFault({
      campaignId: ctx.campaignId,
      faultKey: args.faultKey,
      expectedRound: args.round,
      expectedAttempt: args.attempt,
      meta: ctx.meta(args.stepId, args.attempt),
    });
    if (decision.trip) {
      throw new RetryAfterError(args.message, 1000);
    }
    return args.run();
  });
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
        meta: ctx.meta(`r${round.n}-a${attempt}-begin`, attempt),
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
          meta: ctx.meta(`r${round.n}-a${attempt}-abandon`, attempt),
        }),
      );
      return "abandoned";
    }
    return "cleared";
  }
  return "cleared";
}
