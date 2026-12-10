import { NonRetriableError } from "inngest";
import {
  round2Observed,
  type Round2Facts,
} from "../../domain/evidence";
import { checkNaughtyListKey } from "../../domain/executionKeys";
import { ILLEGAL_MOVES, type Round2State } from "../../domain/roundState";
import { inngest } from "../client";
import { illegalMoveConfig } from "../config";
import { invokeIllegalMove } from "../events";
import type { RoundModule, RoundOutcome } from "../patterns";
import { prompt } from "../patterns";
import { store } from "../store";

type IllegalMoveData = {
  campaignId: string;
  round: number;
  attempt: number;
  choice: string;
};

export const throwIllegalMove = inngest.createFunction(
  {
    id: illegalMoveConfig.id,
    // Invoked only; retries configured so evidence can show NonRetriableError
    // stopped after one attempt despite three retries.
    retries: illegalMoveConfig.retries,
    triggers: [invokeIllegalMove],
    onFailure: async ({ event, step, runId }) => {
      const original = event.data.event?.data as IllegalMoveData | undefined;
      if (!original?.campaignId) return;
      // event.data.run_id is the failed child run; handler runId is the onFailure run.
      const failedRunId = event.data.run_id ?? runId;
      await step.run("record-dq", () =>
        store.patchRoundState({
          campaignId: original.campaignId,
          key: `r${original.round}-a${original.attempt}-dq`,
          expectedRound: original.round,
          expectedAttempt: original.attempt,
          roundState: {
            kind: "hardstop",
            onFailureRecorded: true,
            disqualified: true,
            childRunId: failedRunId,
          } satisfies Round2State,
          kind: "onFailure.disqualified",
          meta: {
            fn: "throw-illegal-move",
            runId: failedRunId,
            step: "record-dq",
            attempt: 1,
            roundAttempt: original.attempt,
          },
          data: {
            choice: original.choice,
            childRunId: failedRunId,
            onFailureRunId: runId,
            onFailure: true,
          },
        }),
      );
    },
  },
  async ({ event, step, runId, attempt }) => {
    const data = event.data;
    const execKey = checkNaughtyListKey(
      data.campaignId,
      data.round,
      data.attempt,
    );
    await step.run("check-naughty-list", async () => {
      const exec = await store.recordExecution({
        campaignId: data.campaignId,
        key: execKey,
        meta: {
          fn: "throw-illegal-move",
          runId,
          step: "check-naughty-list",
          attempt: attempt + 1,
          roundAttempt: data.attempt,
        },
      });
      await store.patchRoundState({
        campaignId: data.campaignId,
        key: `r${data.round}-a${data.attempt}-naughty`,
        expectedRound: data.round,
        expectedAttempt: data.attempt,
        roundState: {
          kind: "hardstop",
          onFailureRecorded: false,
          disqualified: false,
          childRunId: runId,
        } satisfies Round2State,
        kind: "step.failed",
        meta: {
          fn: "throw-illegal-move",
          runId,
          step: "check-naughty-list",
          attempt: exec.attempt,
          roundAttempt: data.attempt,
        },
        data: { choice: data.choice, executionAttempt: exec.attempt },
      });
    });
    throw new NonRetriableError(
      `Illegal move on the naughty list: ${data.choice}`,
    );
  },
);

export const round2Hardstop: RoundModule = {
  n: 2,
  async play(ctx, { attempt }): Promise<RoundOutcome> {
    const prefix = `r2-a${attempt}`;
    const answer = await prompt(ctx, {
      round: 2,
      attempt,
      options: ILLEGAL_MOVES,
      hint: "Coach insists: pick an illegal move.",
      baseState: {
        kind: "hardstop",
        onFailureRecorded: false,
        disqualified: false,
      } satisfies Round2State,
    });

    if (!answer) {
      return "abandoned";
    }

    let caught = false;

    try {
      await ctx.step.invoke(`${prefix}-invoke`, {
        function: throwIllegalMove,
        data: {
          campaignId: ctx.campaignId,
          round: 2,
          attempt,
          choice: answer.choice,
        } satisfies IllegalMoveData,
      });
    } catch (error) {
      caught = true;
      const name =
        error instanceof Error ? error.name : "unknown";
      // StepError.name is NonRetriableError (M0 S2)
      if (name !== "NonRetriableError") {
        throw error;
      }
    }

    // Give onFailure a moment to land, then read ledger.
    await ctx.step.sleep(`${prefix}-settle-dq`, "2s");

    await ctx.step.run(`${prefix}-evidence`, async () => {
      const snap = await store.getCampaign({ campaignId: ctx.campaignId });
      const state = (snap?.roundState ?? {}) as Round2State;
      const childRunId = state.childRunId;
      const onFailureRan = state.onFailureRecorded === true;
      const childExec = await store.summarizeExecutions({
        campaignId: ctx.campaignId,
        key: checkNaughtyListKey(ctx.campaignId, 2, attempt),
      });

      const facts: Round2Facts = {
        childAttempts: childExec.count,
        onFailureRan,
        childRunId,
      };

      await store.writeEvidence({
        campaignId: ctx.campaignId,
        primitive: 2,
        status:
          caught && round2Observed(facts) ? "observed" : "missing",
        facts: {
          ...facts,
          caught,
          choice: answer.choice,
          childAts: childExec.ats,
        },
        runIds: [ctx.runId, ...(childRunId ? [childRunId] : [])],
        meta: ctx.meta(`${prefix}-evidence`, attempt, 1),
      });
    });

    return caught ? "cleared" : "retry";
  },
};
