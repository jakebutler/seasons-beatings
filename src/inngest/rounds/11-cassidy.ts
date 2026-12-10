import { round11Observed, type Round11Facts } from "../../domain/evidence";
import { batchAggregateKey, jobWorkKey } from "../../domain/executionKeys";
import { roundKey } from "../../domain/rounds";
import { COMBO_CAP, type Round11State } from "../../domain/roundState";
import { inngest } from "../client";
import { COMBO_WINDOW_MS, wrapComboConfig } from "../config";
import { comboPunch, roundResolved } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { waitForRound } from "../patterns";
import { store } from "../store";

export const wrapCombo = inngest.createFunction(
  {
    id: wrapComboConfig.id,
    triggers: [comboPunch],
    retries: wrapComboConfig.retries,
    batchEvents: wrapComboConfig.batchEvents,
    concurrency: wrapComboConfig.concurrency,
  },
  async ({ events, step, runId }) => {
    // Do not rely on batch array order (S6).
    const first = events[0]!;
    const campaignId = first.data.campaignId;
    const rk = first.data.roundKey;
    const campaign = await step.run("load", () =>
      store.getCampaign({ campaignId }),
    );
    const attempt = campaign?.attempt ?? 1;
    const state = campaign?.roundState as Round11State | undefined;
    const jobId = state?.batchJobId ?? `${rk}:batch`;
    const execKey = jobWorkKey(jobId);
    const inputIds = events.map((e) => e.data.inputId);
    const eventCount = events.length;

    const done = await step.run("wrap", async () => {
      const exec = await store.recordExecution({
        campaignId,
        key: execKey,
        meta: {
          fn: wrapComboConfig.id,
          runId,
          step: "wrap",
          attempt: 1,
          roundAttempt: attempt,
        },
      });

      // Also record the aggregate-write key so evidence can count writes.
      await store.recordExecution({
        campaignId,
        key: batchAggregateKey(rk),
        meta: {
          fn: wrapComboConfig.id,
          runId,
          step: "wrap",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
      });

      const write = await store.applyComboBatch({
        campaignId,
        roundKey: rk,
        eventCount,
        inputIds,
        expectedRound: 11,
        expectedAttempt: attempt,
        meta: {
          fn: wrapComboConfig.id,
          runId,
          step: "wrap",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
      });

      await store.startJob({
        campaignId,
        jobId,
        expectedRound: 11,
        expectedAttempt: attempt,
        meta: {
          fn: wrapComboConfig.id,
          runId,
          step: "wrap",
          attempt: exec.attempt,
          roundAttempt: attempt,
        },
        executionKey: execKey,
      });

      return store.finishJob({
        campaignId,
        jobId,
        status: "done",
        result: {
          eventCount,
          writeCount: write.writeCount ?? 1,
          inputIds,
          runId,
        },
        expectedRound: 11,
        expectedAttempt: attempt,
        meta: {
          fn: wrapComboConfig.id,
          runId,
          step: "wrap",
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

    return {
      eventCount,
      roundComplete: done.roundComplete,
      runId,
    };
  },
);

export const round11Cassidy: RoundModule = {
  n: 11,
  async play(ctx, { attempt, mercy }): Promise<RoundOutcome> {
    const prefix = `r11-a${attempt}`;
    const key = roundKey(ctx.campaignId, 11, attempt);
    const batchJobId = `${key}:batch`;

    await ctx.step.run(`${prefix}-create`, () =>
      store.createJob({
        campaignId: ctx.campaignId,
        jobId: batchJobId,
        roundKey: key,
        kind: "combo-batch",
        expectedRound: 11,
        expectedAttempt: attempt,
        meta: ctx.meta(`${prefix}-create`, attempt, 1),
      }),
    );

    await ctx.step.run(`${prefix}-open`, () =>
      store.openWindow({
        campaignId: ctx.campaignId,
        key: `${prefix}-open`,
        expectedRound: 11,
        expectedAttempt: attempt,
        kind: "combo",
        cap: COMBO_CAP,
        durationMs: COMBO_WINDOW_MS,
        roundKey: key,
        baseState: {
          kind: "cassidy",
          roundKey: key,
          inputIds: [],
          batchJobId,
        } satisfies Omit<Round11State, "window">,
        meta: ctx.meta(`${prefix}-open`, attempt, 1),
      }),
    );

    // Mercy: top the batch up to five through the same event path.
    if (mercy) {
      const snap = await ctx.step.run(`${prefix}-mercy-read`, () =>
        store.readWindow({ campaignId: ctx.campaignId }),
      );
      const accepted = snap.window?.accepted ?? 0;
      if (accepted > 0 && accepted < COMBO_CAP) {
        const events = await ctx.step.run(`${prefix}-mercy-inject`, async () => {
          const out: Array<{
            name: string;
            data: Record<string, unknown>;
            id: string;
          }> = [];
          for (let i = accepted; i < COMBO_CAP; i++) {
            const inputId = crypto.randomUUID();
            const result = await store.serviceAcceptMash({
              campaignId: ctx.campaignId,
              inputId,
              kind: "combo",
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
              comboPunch.create(
                e.data as {
                  campaignId: string;
                  roundKey: string;
                  inputId: string;
                },
                { id: e.id },
              ),
            ),
          );
        }
        await ctx.step.run(`${prefix}-mercy-mark`, () =>
          store.recordMercy({
            campaignId: ctx.campaignId,
            round: 11,
            attempt,
            meta: ctx.meta(`${prefix}-mercy-mark`, attempt, 1),
          }),
        );
      }
    }

    const summary = await waitForRound(ctx, {
      round: 11,
      attempt,
      timeoutSec: 20,
      chunkSec: 5,
    });

    await ctx.step.run(`${prefix}-close`, () =>
      store.closeWindow({
        campaignId: ctx.campaignId,
        key: `${prefix}-close`,
        expectedRound: 11,
        expectedAttempt: attempt,
        meta: ctx.meta(`${prefix}-close`, attempt, 1),
      }),
    );

    const campaign = await ctx.step.run(`${prefix}-snap`, () =>
      store.getCampaign({ campaignId: ctx.campaignId }),
    );
    const state = campaign?.roundState as Round11State | undefined;
    const accepted = state?.window?.accepted ?? state?.inputIds?.length ?? 0;

    if (accepted === 0) {
      await ctx.step.run(`${prefix}-evidence-idle`, () =>
        store.writeEvidence({
          campaignId: ctx.campaignId,
          primitive: 11,
          status: "missing",
          facts: { eventCount: 0, idle: true },
          runIds: [ctx.runId],
          meta: ctx.meta(`${prefix}-evidence-idle`, attempt, 1),
        }),
      );
      return "abandoned";
    }

    // Partial batch (fewer than five) without a full flush → retry.
    // Do not write evidence yet: evidence:r11 is idempotent and a "missing"
    // row from the partial attempt would lock out the clearing write.
    if (!summary.roundComplete || accepted < COMBO_CAP) {
      return "retry";
    }

    const doneJob = summary.jobs.find((j) => j.status === "done");
    const result = doneJob?.result as
      | { eventCount?: number; writeCount?: number }
      | undefined;
    const facts: Round11Facts = {
      eventCount: result?.eventCount ?? accepted,
      runCount: doneJob ? 1 : 0,
      writeCount:
        result?.writeCount ??
        (state?.aggregateWriteAt != null ? 1 : 0),
      expectedSize: COMBO_CAP,
    };

    await ctx.step.run(`${prefix}-evidence`, () =>
      store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 11,
        status:
          summary.roundComplete && round11Observed(facts)
            ? "observed"
            : "missing",
        facts: {
          ...facts,
          runId: doneJob?.runId,
          mercy,
        },
        runIds: doneJob?.runId ? [doneJob.runId] : [],
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      }),
    );

    return "cleared";
  },
};
