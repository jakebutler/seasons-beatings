import type { CampaignView, RuntimeFeedEvent } from "@/src/ui/types";

import { nextMeters } from "@/src/domain/meters";
import { BELL_WAIT_MS } from "@/src/domain/bell";
import { ROUND_TABLE } from "@/src/domain/rounds";
import {
  BLOCK_DODGE,
  JAB_CAP,
  ULTIMATE_APPROVE,
  WARM_PEP,
} from "@/src/domain/roundState";
import {
  CORNER_FAILURES,
  JAB_WINDOW_MS,
  PARENT_ATTEMPTS,
  SNOOZE_SLEEP_MS,
  twinPunchConfig,
} from "@/src/inngest/config";

import type { CampaignState } from "./states";

export * from "./states";

export function ev(
  seq: number,
  round: number,
  kind: string,
  extra: Partial<RuntimeFeedEvent> = {},
): RuntimeFeedEvent {
  return {
    seq,
    at: 1_000 + seq * 10,
    round,
    source: "inngest",
    kind,
    ...extra,
  };
}

export function makeView(over: Partial<CampaignView> = {}): CampaignView {
  return {
    status: "active",
    mode: "autoplay",
    round: 1,
    attempt: 1,
    mercy: false,
    spirit: 100,
    opponent: {
      id: "frank-n-checkpoint",
      name: "Frank N. Checkpoint",
      health: 100,
    },
    control: { type: "watch" },
    feed: [],
    evidence: [],
    jobs: [],
    inputs: [],
    scores: [],
    ...over,
  };
}

const frankFacts = { windUpExecutions: 1, followThroughAttempts: 2, hits: 1 };
const cloneIds = ["fixture-c1", "fixture-c2", "fixture-c3", "fixture-c4"];
const immediateScore = { name: "cleared-without-mercy", value: true };
const evidenceFacts: Record<string, unknown>[] = [
  frankFacts,
  { childAttempts: 1, onFailureRan: true, childRunId: "fixture-r" },
  {
    childAttempts: CORNER_FAILURES + 1,
    parentInvokeCount: 1,
    parentAttemptsAllowed: PARENT_ATTEMPTS,
    childRunId: "fixture-h",
    tip: "block",
  },
  {
    promptId: "fixture:r4:a1",
    timedOut: false,
    wokeBy: "event",
    waitDurationMs: 8_000,
    matchedEventId: "fixture-answer",
    correct: true,
  },
  {
    cancelledRunId: "fixture-s",
    damageFromCancelled: 0,
    damageApplied: 0,
    clearedByCancel: true,
  },
  {
    jobCount: 6,
    noOverlapWithinLane: true,
    someCrossLaneOverlap: true,
    quietLaneSkippedQueue: true,
    intervals: [
      ...[1000, 1700, 2400, 3100, 3800].map((startedAt) => ({
        lane: "left",
        startedAt,
        endedAt: startedAt + 600,
      })),
      { lane: "right", startedAt: 1060, endedAt: 1660 },
    ],
  },
  {
    clock: "app",
    tapsAccepted: 3,
    starts: [1000, 2100, 3150],
    gaps: [1100, 1050],
    startsSpread: true,
  },
  { eventsAccepted: 5, runCount: 1, lastTapCount: 5, runCountValue: 5 },
  { runIds: cloneIds, jobsWithSecondAttempt: 1, uniqueResults: 4 },
  {
    jobCount: 5,
    intervals: ["blocker", "mike", "courtier-1", "courtier-2", "courtier-3"].map(
      (who, i) => ({ jobId: `fixture:r10:a1:${who}`, startedAt: 1000 + i * 600 }),
    ),
    expressChosen: true,
    expressJumped: true,
  },
  { eventCount: 5, runCount: 1, writeCount: 1, expectedSize: 5 },
  {
    experimentName: "coach-pep-talk",
    variant: "warm",
    scores: [immediateScore],
  },
];

/** Canned snapshots for the labelled harness. No fixture handler calls an API. */
export function campaignFixture(
  state: CampaignState,
  now: number,
): CampaignView {
  const rounds: Record<CampaignState, number> = {
    "first-bell": 1,
    "twins-midfight": 6,
    ko: 1,
    contained: 2,
    cleared: 3,
    dodge: 4,
    "corner-play": 1,
    "corner-autoplay": 1,
    prompt: 12,
    mash: 7,
    alarm: 5,
    watch: 1,
    receipt: 12,
    "abandoned-idle": 4,
    "abandoned-outage": 1,
    "connection-lost": 4,
    "input-rejected": 4,
  };
  const round = rounds[state];
  const def = ROUND_TABLE.find((r) => r.n === round)!;
  const openedAt = now - 1000;
  const view = makeView({
    round,
    mode: state === "corner-autoplay" ? "autoplay" : "play",
    opponent: {
      id: def.opponentId,
      name: def.opponentName,
      health: 100,
    },
    evidence: evidenceFacts
      .slice(0, state === "receipt" ? 12 : round - 1)
      .map((facts, i) => ({
        primitive: i + 1,
        status: "observed",
        facts,
        runIds: ["fixture"],
      })),
    runId: "fixture",
    createdAt: now - 60_000,
  });
  function record(
    kind: string,
    at: number,
    data?: Record<string, unknown>,
    step?: string,
    attempt = 1,
    fn = "holiday-punch",
    runId = view.runId,
  ) {
    view.feed.push(
      ev(view.feed.length + 1, round, kind, {
        at,
        data,
        step,
        roundAttempt: 1,
        attempt,
        fn,
        runId,
      }),
    );
  }
  function observe() {
    const row = {
      primitive: round,
      status: "observed" as const,
      facts: evidenceFacts[round - 1]!,
      runIds: ["fixture"],
    };
    record("evidence.written", now - 1500, row);
    view.evidence.push(row);
  }
  function openBell(forRound: number) {
    record("bell.opened", openedAt, {
      forRound,
      bellId: `fixture:bell:r${forRound}`,
      openedAt,
    });
    view.control = {
      type: "bell",
      forRound,
      openedAt,
      enabledAt: openedAt + 800,
      closesAt: openedAt + BELL_WAIT_MS,
    };
  }
  if (state !== "first-bell") record("round.begun", now - 5000, { attempt: 1 });
  switch (state) {
    case "first-bell":
      openBell(1);
      break;
    case "twins-midfight": {
      const roundKey = "fixture:r6:a1";
      // Left's first and right's only punch have landed; left's second is in
      // the ring and three more are in its queue.
      for (let i = 0; i < 6; i++) {
        const lane = i < 5 ? "left" : "right";
        const jobId = `${roundKey}:${lane}:${i < 5 ? i + 1 : 1}`;
        record("job.created", now - 3200, { jobId, kind: "twin", lane }, "create");
        const done = i === 0 || i === 5;
        const running = i === 1;
        const runId = done || running ? `fixture-twin-${i + 1}` : undefined;
        const endedAt = done ? now - 2000 + 12 * i : undefined;
        const startedAt =
          endedAt != null
            ? endedAt - twinPunchConfig.workMs
            : running
              ? now - 1800
              : undefined;
        view.jobs!.push({
          roundKey,
          jobId,
          kind: "twin",
          lane,
          runId,
          status: done ? "done" : running ? "running" : "pending",
          startedAt,
          endedAt,
          attempts: done || running ? 1 : 0,
        });
        if (endedAt != null) {
          record(
            "job.finished",
            endedAt,
            { jobId, kind: "twin", lane, status: "done", endedAt, attempts: 1 },
            "work",
            1,
            twinPunchConfig.id,
            runId,
          );
        }
      }
      break;
    }
    case "dodge":
      view.coachTip = "dodge";
      view.evidence[2]!.facts = { ...view.evidence[2]!.facts, tip: "dodge" };
      record(
        "step.completed",
        now - 4000,
        { telegraph: "low", tip: "dodge", waitStartedAt: now - 4000 },
        "r4-a1-telegraph",
      );
      record(
        "step.completed",
        now,
        {
          choice: "dodge",
          correct: true,
          wokeBy: "event",
          eventId: "game/prompt.answered:fixture:r4:a1",
        },
        "r4-a1-resolve",
      );
      break;
    case "contained":
      record(
        "step.failed",
        now - 3500,
        { choice: "left-hook", executionAttempt: 1 },
        "check-naughty-list",
        1,
        "throw-illegal-move",
        "fixture-r",
      );
      record(
        "onFailure.disqualified",
        now - 2500,
        {
          choice: "left-hook",
          childRunId: "fixture-r",
          onFailureRunId: "fixture-cleanup",
          onFailure: true,
        },
        "record-dq",
        1,
        "throw-illegal-move",
        "fixture-r",
      );
      observe();
      break;
    case "cleared":
      view.coachTip = "block";
      for (let attempt = 1; attempt <= CORNER_FAILURES; attempt++) {
        record(
          "fault.tripped",
          now - 5000 + attempt * 600,
          { executionAttempt: attempt },
          "consult-playbook",
          attempt,
          "coach-corner",
          "fixture-h",
        );
      }
      record(
        "step.completed",
        now - 2000,
        { tip: "block", childAttempts: CORNER_FAILURES + 1 },
        "consult-playbook",
        CORNER_FAILURES + 1,
        "coach-corner",
        "fixture-h",
      );
      observe();
      break;
    case "ko":
    case "corner-play":
    case "corner-autoplay": {
      record(
        "step.completed",
        now - 4000,
        { step: "wind-up", hits: 1, executionAttempt: 1 },
        "r1-a1-wind-up",
      );
      record(
        "step.completed",
        now - 2000,
        { step: "follow-through", followThroughAttempts: 2 },
        "r1-a1-follow-through",
        2,
      );
      observe();
      if (state !== "ko") openBell(2);
      break;
    }
    case "prompt":
      view.finale = { variant: "warm", pepTalk: WARM_PEP };
      record("pep.talk", now - 1200, { ...view.finale }, "r12-a1-pep-warm");
      record("prompt.opened", openedAt, {
        openedAt,
        promptId: "fixture:r12:a1",
      });
      view.control = {
        type: "prompt",
        options: ULTIMATE_APPROVE,
        hint: `Coach: ${WARM_PEP}`,
        enabledAt: openedAt + 800,
      };
      break;
    case "connection-lost":
    case "input-rejected":
      view.coachTip = "block";
      record(
        "step.completed",
        now - 1200,
        { telegraph: "high", tip: "block", waitStartedAt: now - 1200 },
        "r4-a1-telegraph",
      );
      record("prompt.opened", openedAt, {
        openedAt,
        promptId: "fixture:r4:a1",
      });
      view.control = {
        type: "prompt",
        hint: "Flurry telegraphs high. Coach said: block.",
        options: BLOCK_DODGE,
        enabledAt: openedAt + 800,
      };
      break;
    case "mash": {
      const closesAt = now + JAB_WINDOW_MS;
      record("window.opened", now, {
        mashKind: "jab",
        cap: JAB_CAP,
        closesAt,
        roundKey: "fixture:r7:a1",
      });
      view.control = {
        type: "mash",
        kind: "jab",
        accepted: 0,
        cap: JAB_CAP,
        closesAt,
      };
      break;
    }
    case "alarm": {
      const landsAt = now + SNOOZE_SLEEP_MS;
      record("windup.opened", now, {
        windupId: "fixture:windup",
        jobId: "fixture:haymaker",
        landsAt,
      });
      view.control = { type: "cancel", landsAt };
      break;
    }
    case "receipt":
      view.huggedAt = openedAt;
      view.status = "completed";
      view.finale = { variant: "warm", pepTalk: WARM_PEP };
      record("hug.committed", openedAt, {
        huggedAt: openedAt,
        mercyPasses: 0,
        damage: 0,
      });
      view.scores = [{ ...immediateScore, at: now }];
      record("campaign.completed", now);
      view.control = { type: "react" };
      break;
    case "abandoned-idle":
    case "abandoned-outage":
      view.status = "abandoned";
      view.abandonedReason = state === "abandoned-idle" ? "idle" : "outage";
      record("campaign.abandoned", now, { reason: view.abandonedReason });
      break;
  }
  let meters = { health: 100, spirit: 100 };
  for (const event of view.feed) {
    meters = nextMeters(meters, event);
    Object.assign(event, meters);
  }
  view.spirit = meters.spirit;
  view.opponent.health = meters.health;
  return view;
}
