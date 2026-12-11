import type { CampaignView, RuntimeFeedEvent } from "@/src/ui/types";

import { BELL_WAIT_MS } from "@/src/domain/bell";
import { ROUND_TABLE } from "@/src/domain/rounds";
import {
  BLOCK_DODGE,
  JAB_CAP,
  ULTIMATE_APPROVE,
  WARM_PEP,
} from "@/src/domain/roundState";
import { JAB_WINDOW_MS, SNOOZE_SLEEP_MS } from "@/src/inngest/config";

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

export const fightStates = [
  "corner-play",
  "corner-autoplay",
  "prompt",
  "mash",
  "alarm",
  "watch",
  "receipt",
] as const;
export const statusStates = [
  "abandoned-idle",
  "abandoned-outage",
  "connection-lost",
  "input-rejected",
  "capacity",
  "rate-limit",
] as const;
export type FixtureState =
  (typeof fightStates)[number] | (typeof statusStates)[number];
type CampaignState = Exclude<FixtureState, "capacity" | "rate-limit">;

export function isFixtureState(state: string): state is FixtureState {
  return [...fightStates, ...statusStates].some((name) => name === state);
}

const frankFacts = { windUpExecutions: 1, followThroughAttempts: 2, hits: 1 };
const cloneIds = [
  "fixture-clone-1",
  "fixture-clone-2",
  "fixture-clone-3",
  "fixture-clone-4",
];
const immediateScore = { name: "cleared-without-mercy", value: true };
const evidenceFacts: Record<string, unknown>[] = [
  frankFacts,
  { childAttempts: 1, onFailureRan: true, childRunId: "fixture-ref" },
  {
    childAttempts: 3,
    parentInvokeCount: 1,
    childRunId: "fixture-coach",
    tip: "block",
  },
  {
    promptId: "fixture:r4:a1",
    timedOut: false,
    wokeBy: "event",
    matchedEventId: "fixture-answer",
    correct: true,
  },
  {
    cancelledRunId: "fixture-snooze",
    damageFromCancelled: 0,
    damageApplied: 0,
    clearedByCancel: true,
  },
  { jobCount: 6, noOverlapWithinLane: true, someCrossLaneOverlap: true },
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
    startOrder: ["blocker", "mike", "courtier-1", "courtier-2", "courtier-3"],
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
    "corner-play": 1,
    "corner-autoplay": 1,
    prompt: 12,
    mash: 7,
    alarm: 5,
    watch: 1,
    receipt: 12,
    "abandoned-idle": 4,
    "abandoned-outage": 1,
    "connection-lost": 1,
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
      health: Math.round(100 - ((round - 1) * 100) / 12),
    },
    evidence: evidenceFacts
      .slice(0, state === "receipt" ? 12 : round - 1)
      .map((facts, i) => ({
        primitive: i + 1,
        status: "observed",
        facts,
        runIds: ["fixture-parent"],
      })),
    runId: "fixture-parent",
    createdAt: now - 60_000,
  });
  function record(
    kind: string,
    at: number,
    data?: Record<string, unknown>,
    step?: string,
    attempt = 1,
  ) {
    view.feed.push(
      ev(view.feed.length + 1, round, kind, {
        at,
        data,
        step,
        roundAttempt: 1,
        attempt,
        fn: "holiday-punch",
        runId: view.runId,
      }),
    );
  }
  record("round.begun", now - 5000, { attempt: 1 });
  switch (state) {
    case "corner-play":
    case "corner-autoplay": {
      const facts = frankFacts;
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
      record("evidence.written", now - 1500, {
        primitive: 1,
        status: "observed",
        facts,
      });
      view.evidence = [
        { primitive: 1, status: "observed", facts, runIds: ["fixture-parent"] },
      ];
      record("bell.opened", openedAt, {
        forRound: 2,
        bellId: "fixture:bell:r2",
        openedAt,
      });
      view.control = {
        type: "bell",
        forRound: 2,
        openedAt,
        enabledAt: openedAt + 800,
        closesAt: openedAt + BELL_WAIT_MS,
      };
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
  return view;
}
