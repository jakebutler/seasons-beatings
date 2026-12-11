import {
  measuredGaps,
  round7Observed,
  startsAreSpread,
  type Round7Facts,
} from "../../domain/evidence";
import { jobWorkKey } from "../../domain/executionKeys";
import {
  attemptFromRoundKey,
  replaysUnobservedRound,
  roundKey,
} from "../../domain/rounds";
import { JAB_CAP, type Round7State } from "../../domain/roundState";
import { inngest } from "../client";
import { JAB_WINDOW_MS, throttledJabConfig } from "../config";
import { jabThrown, roundResolved } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { waitForRound } from "../patterns";
import { store } from "../store";

export const throttledJab = inngest.createFunction(
  {
    id: throttledJabConfig.id,
    triggers: [jabThrown],
    retries: throttledJabConfig.retries,
    throttle: throttledJabConfig.throttle,
  },
  async ({ event, step, runId }) => {
    const { campaignId, roundKey: rk, jobId } = event.data;
    const attempt = attemptFromRoundKey(rk);
    const execKey = jobWorkKey(jobId);

    const done = await step.run("jab", async () => {
      const exec = await store.recordExecution({
        campaignId,
        key: execKey,
        meta: {
          fn: throttledJabConfig.id,
          runId,
          step: "jab",
          attempt: 1,
          roundAttempt: attempt,
        },
      });
      await store.startJob({
        campaignId,
        jobId,
        expectedRound: 7,
        expectedAttempt: attempt,
        meta: {
          fn: throttledJabConfig.id,
          runId,
          step: "jab",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });

      return store.finishJob({
        campaignId,
        jobId,
        status: "done",
        result: { runId },
        expectedRound: 7,
        expectedAttempt: attempt,
        meta: {
          fn: throttledJabConfig.id,
          runId,
          step: "jab",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });
    });

    if (done.roundComplete) {
      await step.sendEvent(
        "wake-parent",
        roundResolved.create({ campaignId, roundKey: rk }),
      );
    }

    return { jobId, roundComplete: done.roundComplete };
  },
);

export const round7Dasher: RoundModule = {
  n: 7,
  async play(ctx, { attempt, mercy }): Promise<RoundOutcome> {
    const prefix = `r7-a${attempt}`;
    const key = roundKey(ctx.campaignId, 7, attempt);

    await ctx.step.run(`${prefix}-open`, () =>
      store.openWindow({
        campaignId: ctx.campaignId,
        key: `${prefix}-open`,
        expectedRound: 7,
        expectedAttempt: attempt,
        kind: "jab",
        cap: JAB_CAP,
        durationMs: JAB_WINDOW_MS,
        roundKey: key,
        baseState: {
          kind: "dasher",
          roundKey: key,
        } satisfies Omit<Round7State, "window">,
        meta: ctx.meta(`${prefix}-open`, attempt, 1),
      }),
    );

    await ctx.step.sleep(`${prefix}-window`, `${JAB_WINDOW_MS}ms`);

    // Mercy: Ref throws remaining jabs through the same accept path while
    // the window is still open (before close).
    if (mercy) {
      const snap = await ctx.step.run(`${prefix}-mercy-read`, () =>
        store.readWindow({ campaignId: ctx.campaignId }),
      );
      const accepted = snap.window?.accepted ?? 0;
      if (accepted > 0 && accepted < JAB_CAP) {
        const events = await ctx.step.run(`${prefix}-mercy-inject`, async () => {
          const out: Array<{
            name: string;
            data: Record<string, unknown>;
            id: string;
          }> = [];
          for (let i = accepted; i < JAB_CAP; i++) {
            const inputId = crypto.randomUUID();
            const result = await store.serviceAcceptMash({
              campaignId: ctx.campaignId,
              inputId,
              kind: "jab",
            });
            if (result.status === "accepted") {
              out.push(...result.events);
            }
          }
          return out;
        });
        if (events.length > 0) {
          await ctx.step.sendEvent(
            `${prefix}-mercy-send`,
            events.map((e) =>
              jabThrown.create(
                e.data as {
                  campaignId: string;
                  roundKey: string;
                  jobId: string;
                },
                { id: e.id },
              ),
            ),
          );
        }
        await ctx.step.run(`${prefix}-mercy-mark`, () =>
          store.recordMercy({
            campaignId: ctx.campaignId,
            round: 7,
            attempt,
            meta: ctx.meta(`${prefix}-mercy-mark`, attempt, 1),
          }),
        );
      }
    }

    const closed = await ctx.step.run(`${prefix}-close`, () =>
      store.closeWindow({
        campaignId: ctx.campaignId,
        key: `${prefix}-close`,
        expectedRound: 7,
        expectedAttempt: attempt,
        meta: ctx.meta(`${prefix}-close`, attempt, 1),
      }),
    );

    const tapsAccepted =
      closed &&
      typeof closed === "object" &&
      "accepted" in closed &&
      typeof closed.accepted === "number"
        ? closed.accepted
        : 0;
    // Read from the stored close result, so a run that passed this round
    // before the replay rule existed still clears it when it resumes.
    const replayUnobserved =
      closed && typeof closed === "object" && "rulesVersion" in closed
        ? replaysUnobservedRound(closed.rulesVersion)
        : false;

    if (tapsAccepted === 0) {
      await ctx.step.run(`${prefix}-evidence-idle`, () =>
        store.writeEvidence({
          campaignId: ctx.campaignId,
          primitive: 7,
          status: "missing",
          facts: { clock: "app", tapsAccepted: 0, idle: true },
          runIds: [ctx.runId],
          meta: ctx.meta(`${prefix}-evidence-idle`, attempt, 1),
        }),
      );
      return "abandoned";
    }

    const summary = await waitForRound(ctx, {
      round: 7,
      attempt,
      timeoutSec: 30,
    });

    const starts = summary.jobs
      .map((j) => j.startedAt)
      .filter((t): t is number => typeof t === "number");
    const gaps = measuredGaps(starts);
    const facts: Round7Facts = {
      clock: "app",
      tapsAccepted,
      starts,
      gaps,
      startsSpread: startsAreSpread(starts),
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 7,
        status:
          summary.roundComplete && round7Observed(facts)
            ? "observed"
            : "missing",
        facts: {
          ...facts,
          runIds: summary.jobs
            .map((j) => j.runId)
            .filter((id): id is string => typeof id === "string"),
          mercy,
        },
        runIds: summary.jobs
          .map((j) => j.runId)
          .filter((id): id is string => typeof id === "string"),
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      }),
    );

    if (
      !summary.roundComplete ||
      (replayUnobserved && !round7Observed(facts) && !mercy)
    ) {
      return "retry";
    }
    return "cleared";
  },
};
