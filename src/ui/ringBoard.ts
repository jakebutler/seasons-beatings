/**
 * The board under the ring: each round's flow-control mechanic, drawn from
 * what the run has stored. A token exists because an event, a job or an input
 * exists. Nothing here predicts: attempts appear as they happen, and a queue
 * is shown in the order its runs really started.
 */
import {
  PARENT_ATTEMPTS,
  illegalMoveConfig,
  santaConfig,
} from "@/src/inngest/config";
import type { CampaignJob, CampaignView, RuntimeFeedEvent } from "./types";

export type TokenState =
  | "waiting"
  | "running"
  | "done"
  | "failed"
  | "cancelled"
  | "skipped";

export type BoardToken = {
  id: string;
  label: string;
  state: TokenState;
  /** Mike's own token in a line of others. */
  hero?: boolean;
};

export type BoardLane = {
  id: string;
  label: string;
  tokens: BoardToken[];
  /** What the lane says while it has no tokens. */
  empty?: string;
  /** A marker after the nth token (1-based). */
  mark?: { after: number; label: string };
};

export type RingBoard = {
  round: number;
  /** One live sentence: what just happened and why it matters. */
  headline: string;
  lanes: BoardLane[];
  readout: { label: string; value: string } | null;
  /** Round 5: the readout is a countdown to this stored time. */
  landsAt?: number;
};

type Ctx = {
  view: CampaignView;
  /** This round's events. */
  events: RuntimeFeedEvent[];
  /** This attempt's jobs. */
  jobs: CampaignJob[];
};

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/**
 * Jobs of this round and attempt, matched on the stored round key. A paced or
 * replayed view carries the round's whole ledger, so a job that has not
 * started only counts once the event that created it is on screen. (Jabs are
 * created by the player's own tap and have no such event.)
 */
export function attemptJobs(view: CampaignView): CampaignJob[] {
  const suffix = `:r${view.round}:a${view.attempt}`;
  const created = new Set(
    view.feed
      .filter((e) => e.kind === "job.created")
      .map((e) => e.data?.jobId),
  );
  return (view.jobs ?? []).filter(
    (j) =>
      j.roundKey.endsWith(suffix) &&
      (j.startedAt != null ||
        j.endedAt != null ||
        j.kind === "jab" ||
        created.has(j.jobId)),
  );
}

function jobState(job: CampaignJob): TokenState {
  return job.status === "pending" ? "waiting" : job.status;
}

function byStart(a: CampaignJob, b: CampaignJob): number {
  return (
    (a.startedAt ?? Number.POSITIVE_INFINITY) -
      (b.startedAt ?? Number.POSITIVE_INFINITY) || 0
  );
}

/** Started runs in the order they started, then the ones still waiting. */
function startOrder(jobs: CampaignJob[]): CampaignJob[] {
  return [
    ...jobs.filter((j) => j.startedAt != null).sort(byStart),
    ...jobs.filter((j) => j.startedAt == null),
  ];
}

function accepted(view: CampaignView, kind: "jab" | "charge" | "combo"): number {
  if (view.control.type === "mash" && view.control.kind === kind) {
    return view.control.accepted;
  }
  return attemptInputs(view, kind).length;
}

function attemptInputs(view: CampaignView, kind: string) {
  const suffix = `:r${view.round}:a${view.attempt}`;
  // In a replay the inputs table runs ahead of the feed; the stored
  // `input.accepted` events say which taps have been seen so far.
  const seen = new Set(
    view.feed
      .filter((e) => e.round === view.round && e.kind === "input.accepted")
      .map((e) => e.data?.inputId)
      .filter((id) => typeof id === "string"),
  );
  return (view.inputs ?? []).filter(
    (i) =>
      i.round === view.round &&
      i.kind === kind &&
      i.status !== "rejected" &&
      (seen.size === 0 || seen.has(i.inputId)) &&
      (typeof i.payload?.roundKey !== "string" ||
        i.payload.roundKey.endsWith(suffix)),
  );
}

/* ------------------------------------------------------------ the rounds */

function durableSteps({ events }: Ctx): RingBoard {
  const step = (e: RuntimeFeedEvent) => e.data?.step ?? e.step;
  const wind = events.filter(
    (e) => e.kind === "step.completed" && step(e) === "wind-up",
  );
  const faults = events.filter((e) => e.kind === "fault.tripped");
  const follow = events.some(
    (e) => e.kind === "step.completed" && step(e) === "follow-through",
  );
  const hits = num(wind[wind.length - 1]?.data?.hits) ?? 0;
  const tries: BoardToken[] = faults.map((_, i) => ({
    id: `f${i}`,
    label: `try ${i + 1}`,
    state: "failed",
  }));
  if (follow || faults.length > 0 || wind.length > 0) {
    tries.push({
      id: "last",
      label: `try ${faults.length + 1}`,
      state: follow ? "done" : "running",
    });
  }
  return {
    round: 1,
    headline: follow
      ? "Only step 2 was run again. Step 1 was saved, so Frank was hit once."
      : faults.length > 0
        ? "Step 2 failed. Step 1 is saved, so only step 2 runs again."
        : wind.length > 0
          ? "Step 1 landed, and its result is saved."
          : "One punch, two steps. Each step is saved when it succeeds.",
    lanes: [
      {
        id: "wind-up",
        label: "1 Wind-up",
        tokens: [
          wind.length > 0
            ? { id: "w", label: "saved", state: "done" }
            : { id: "w", label: "not yet", state: "waiting" },
        ],
      },
      {
        id: "follow",
        label: "2 Follow-through",
        tokens: tries.length
          ? tries
          : [{ id: "t", label: "not yet", state: "waiting" }],
      },
    ],
    readout: { label: "Hits", value: String(hits) },
  };
}

function failFast({ events }: Ctx): RingBoard {
  const allowed = illegalMoveConfig.retries + 1;
  const failed = events.filter((e) => e.kind === "step.failed").length;
  const cleaned = events.some((e) => e.kind === "onFailure.disqualified");
  return {
    round: 2,
    headline: cleaned
      ? `Thrown out on attempt ${failed || 1}. onFailure cleaned up, and the fight goes on.`
      : failed > 0
        ? "This can never work, so the retries that were left are skipped."
        : "Cole has banned both punches. How long should Mike keep trying?",
    lanes: [
      {
        id: "attempts",
        label: "Attempts",
        tokens: Array.from({ length: allowed }, (_, i) => ({
          id: `a${i}`,
          label: String(i + 1),
          state: i < failed ? "failed" : failed > 0 ? "skipped" : "waiting",
        })),
      },
      {
        id: "cleanup",
        label: "onFailure",
        tokens: [
          cleaned
            ? { id: "c", label: "ran once", state: "done" }
            : { id: "c", label: "standing by", state: "waiting" },
        ],
      },
    ],
    readout: { label: "Attempts used", value: `${failed}/${allowed}` },
  };
}

function invoke({ events }: Ctx): RingBoard {
  const faults = events.filter((e) => e.kind === "fault.tripped").length;
  const done = events.find(
    (e) => e.kind === "step.completed" && e.data?.tip != null,
  );
  const tries = num(done?.data?.childAttempts) ?? faults + 1;
  const begun = events.some((e) => e.kind === "round.begun");
  return {
    round: 3,
    headline: done
      ? `Answered on try ${tries}: “${String(done.data?.tip)}”. Mike asked once.`
      : faults >= PARENT_ATTEMPTS
        ? `${faults} lost messages. Mike's own ${PARENT_ATTEMPTS} attempts would be gone. The corner has more.`
        : faults > 0
          ? `Don's office lost the message${faults > 1 ? ` ${faults} times` : ""}. The corner asks again; Mike just waits.`
          : "Mike hands the question to his corner, which has its own retries.",
    lanes: [
      {
        id: "parent",
        label: "Mike",
        tokens: [
          {
            id: "p",
            label: done ? "asked once" : "asked, waiting",
            state: done ? "done" : begun ? "running" : "waiting",
            hero: true,
          },
        ],
      },
      {
        id: "child",
        label: "His corner",
        tokens: Array.from({ length: begun ? Math.max(tries, 1) : 0 }, (_, i) => ({
          id: `c${i}`,
          label: `try ${i + 1}`,
          state:
            i < (done ? tries - 1 : faults)
              ? ("failed" as const)
              : done
                ? ("done" as const)
                : ("running" as const),
        })),
        empty: "not asked yet",
        mark:
          tries > PARENT_ATTEMPTS
            ? { after: PARENT_ATTEMPTS, label: "Mike's limit" }
            : undefined,
      },
    ],
    readout: { label: "Mike asked", value: begun ? "1×" : "0×" },
  };
}

function waitForEvent({ view, events }: Ctx): RingBoard {
  const here = events.filter((e) => (e.roundAttempt ?? 1) === view.attempt);
  const opened = here.some((e) => e.kind === "prompt.opened");
  const resolved = here.findLast(
    (e) => e.data?.wokeBy != null && e.data?.correct != null,
  );
  const answered =
    resolved != null ||
    events.some(
      (e) =>
        e.kind === "input.accepted" &&
        e.data?.kind === "answer" &&
        typeof e.data.promptId === "string" &&
        e.data.promptId.endsWith(`:a${view.attempt}`),
    );
  const right = resolved?.data?.correct === true;
  return {
    round: 4,
    headline: resolved
      ? resolved.data?.wokeBy === "event"
        ? `Your answer was the event it was waiting for. ${right ? "Right call." : "Wrong call."}`
        : "The wait timed out, and the ledger already had your answer."
      : opened
        ? "The run is parked here, using no compute, until you answer."
        : "Flurry is about to throw. The run will stop and wait for you.",
    lanes: [
      {
        id: "run",
        label: "The run",
        tokens: [
          { id: "t", label: "telegraph", state: opened ? "done" : "running" },
          {
            id: "w",
            label: resolved ? "woken" : "paused",
            state: resolved ? "done" : opened ? "running" : "waiting",
          },
          {
            id: "r",
            label: resolved ? (right ? "right" : "wrong") : "react",
            state: resolved ? (right ? "done" : "failed") : "waiting",
          },
        ],
      },
      {
        id: "you",
        label: "Your answer",
        tokens: [
          {
            id: "a",
            label: answered ? "sent" : "whenever you like",
            state: answered ? "done" : "waiting",
            hero: true,
          },
        ],
      },
    ],
    readout: { label: "Times it checked", value: "0" },
  };
}

function sleepAndCancel({ events, jobs }: Ctx): RingBoard {
  const job = jobs.find((j) => j.kind === "haymaker");
  const opened = events.findLast((e) => e.kind === "windup.opened");
  const landsAt = num(opened?.data?.landsAt);
  const cancelled = job?.status === "cancelled";
  const landed = job?.status === "done" || job?.status === "running";
  const damage = num(job?.result?.damage) ?? (landed ? 1 : 0);
  return {
    round: 5,
    headline: cancelled
      ? "One event called it off. The haymaker never woke up."
      : landed
        ? "Nobody cancelled it, so it landed right on time."
        : job
          ? "The haymaker is scheduled and asleep. Cancel it before it wakes."
          : "Snooze is about to schedule a punch for later.",
    lanes: [
      {
        id: "haymaker",
        label: "Haymaker",
        tokens: job
          ? [
              {
                id: "h",
                label: cancelled
                  ? "cancelled asleep"
                  : landed
                    ? "landed"
                    : "asleep",
                state: cancelled ? "cancelled" : landed ? "failed" : "running",
              },
            ]
          : [],
        empty: "not scheduled yet",
      },
      {
        id: "alarm",
        label: "Cancel event",
        tokens: [
          cancelled
            ? { id: "c", label: "matched", state: "done", hero: true }
            : {
                id: "c",
                label: landed ? "too late" : "yours to send",
                state: landed ? "skipped" : "waiting",
                hero: true,
              },
        ],
      },
    ],
    readout: { label: "Damage", value: String(damage) },
    landsAt: job && !cancelled && !landed ? landsAt : undefined,
  };
}

function concurrencyKeys({ jobs }: Ctx): RingBoard {
  const twins = jobs.filter((j) => j.kind === "twin");
  const lane = (id: string) => startOrder(twins.filter((j) => j.lane === id));
  const left = lane("left");
  const right = lane("right");
  const landed = twins.filter((j) => j.status === "done").length;
  const quietStart = right[0]?.startedAt;
  const stillQueued =
    quietStart == null
      ? 0
      : left.filter((j) => j.startedAt == null || j.startedAt > quietStart)
          .length;
  const tokens = (row: CampaignJob[]): BoardToken[] =>
    row.map((j, i) => ({
      id: j.jobId,
      label: String(i + 1),
      state: jobState(j),
    }));
  return {
    round: 6,
    headline:
      twins.length === 0
        ? "Each head is a key, and each key is its own queue."
        : quietStart == null
          ? `${left.length} for the left head, then ${right.length} for the right, sent last.`
          : stillQueued > 0
            ? `Right went straight in with ${stillQueued} of Left's still queued. Separate keys, separate lines.`
            : "One punch at a time for each head.",
    lanes: [
      { id: "left", label: "Left head", tokens: tokens(left), empty: "no punches yet" },
      { id: "right", label: "Right head", tokens: tokens(right), empty: "no punches yet" },
    ],
    readout: { label: "Landed", value: `${landed}/${twins.length || 6}` },
  };
}

function throttling({ view, jobs }: Ctx): RingBoard {
  const taps = accepted(view, "jab");
  const started = jobs
    .filter((j) => j.kind === "jab" && j.startedAt != null)
    .sort(byStart);
  const waiting = Math.max(0, taps - started.length);
  return {
    round: 7,
    headline:
      taps === 0
        ? "Tap as fast as you like. Dasher takes one hit a second."
        : waiting > 0
          ? `${plural(waiting, "jab")} waiting for a turn. None dropped, none bounced.`
          : `All ${taps} landed, about one a second.`,
    lanes: [
      {
        id: "taps",
        label: "Your taps",
        tokens: Array.from({ length: taps }, (_, i) => ({
          id: `t${i}`,
          label: String(i + 1),
          state: "done",
          hero: true,
        })),
        empty: "none yet",
      },
      {
        id: "landed",
        label: "Let through",
        tokens: started.map((j, i) => ({
          id: j.jobId,
          label:
            i === 0
              ? "go"
              : `+${((j.startedAt! - started[i - 1]!.startedAt!) / 1000).toFixed(1)}s`,
          state: j.status === "running" ? "running" : "done",
        })),
        empty: "none yet",
      },
    ],
    readout: {
      label: "Landed",
      value: taps === 0 ? "0" : `${started.length}/${taps}`,
    },
  };
}

function debounce({ view, jobs }: Ctx): RingBoard {
  const charges = attemptInputs(view, "charge").sort(
    (a, b) => (num(a.payload?.count) ?? 0) - (num(b.payload?.count) ?? 0),
  );
  const release = jobs.find((j) => j.kind === "charge-release");
  const fired = release?.startedAt != null;
  const count = num(release?.result?.count);
  const taps = Math.max(charges.length, accepted(view, "charge"));
  return {
    round: 8,
    headline: fired
      ? `Two quiet seconds, then one release${count != null ? `, carrying tap ${count}` : ""}.`
      : taps > 0
        ? "Every tap starts the two-second clock again. Stop, and it fires."
        : "Tap to charge. Nothing fires until you stop.",
    lanes: [
      {
        id: "taps",
        label: "Your taps",
        tokens: Array.from({ length: taps }, (_, i) => {
          const status = charges[i]?.status;
          return {
            id: `c${i}`,
            label: String(i + 1),
            state:
              status === "superseded"
                ? ("cancelled" as const)
                : status === "applied" || (fired && i === taps - 1)
                  ? ("done" as const)
                  : ("waiting" as const),
            hero: status === "applied" || (fired && i === taps - 1),
          };
        }),
        empty: "none yet",
      },
      {
        id: "runs",
        label: "Releases",
        tokens: fired
          ? [
              {
                id: "r",
                label: `with tap ${count ?? taps}`,
                state: release?.status === "running" ? "running" : "done",
              },
            ]
          : [{ id: "r", label: "waiting for quiet", state: "waiting" }],
      },
    ],
    readout: { label: "Runs", value: fired ? "1" : "0" },
  };
}

function fanOut({ events, jobs }: Ctx): RingBoard {
  const clones = jobs
    .filter((j) => j.kind === "clone")
    .sort((a, b) => a.jobId.localeCompare(b.jobId));
  const missed = new Set(
    events
      .filter((e) => e.kind === "fault.tripped")
      .map((e) => String(e.data?.faultKey ?? "")),
  );
  const again = clones.filter((j) => j.attempts > 1).length;
  const done = clones.filter((j) => j.status === "done").length;
  return {
    round: 9,
    headline:
      clones.length === 0
        ? "One step will send four punches, one for each Carl."
        : done === clones.length && again > 0
          ? `${plural(again, "Carl")} needed a second go. The other ${clones.length - again} were left alone.`
          : missed.size > 0
            ? "One missed. Only that run tries again."
            : "Four events, four runs, each with its own retries.",
    lanes: [
      {
        id: "send",
        label: "One step",
        tokens: [
          clones.length
            ? { id: "s", label: "sent 4 events", state: "done", hero: true }
            : { id: "s", label: "sendEvent", state: "waiting", hero: true },
        ],
      },
      {
        id: "runs",
        label: "Four runs",
        tokens: clones.map((j, i) => {
          const failing =
            j.status !== "done" && j.attempts <= 1 && missed.has(j.jobId);
          return {
            id: j.jobId,
            label: `Carl ${i + 1}${j.attempts > 1 ? ` ×${j.attempts}` : ""}`,
            state: failing ? ("failed" as const) : jobState(j),
          };
        }),
        empty: "none yet",
      },
    ],
    readout: { label: "Thrown again", value: `${again}/${clones.length || 4}` },
  };
}

function priority({ events, jobs, view }: Ctx): RingBoard {
  const line = startOrder(jobs.filter((j) => j.kind === "entrance"));
  const isMike = (j: CampaignJob) => j.jobId.endsWith(":mike");
  const mike = line.find(isMike);
  const place = line.findIndex(isMike) + 1;
  const started = mike?.startedAt != null;
  const passed = started
    ? line.filter(
        (j) =>
          j.jobId.includes("courtier") &&
          (j.startedAt == null || j.startedAt > mike!.startedAt!),
      ).length
    : 0;
  const created = events.findLast(
    (e) =>
      e.data?.express != null &&
      e.kind === "step.completed" &&
      (e.roundAttempt ?? 1) === view.attempt,
  );
  const express = created?.data?.express === true;
  let n = 0;
  return {
    round: 10,
    headline: started
      ? passed > 0
        ? `Mike went in ahead of ${plural(passed, "courtier")} who got here first.`
        : "Mike waited behind the whole court."
      : line.length === 0
        ? "One at a time in the ring. Three courtiers got to the line first."
        : express
          ? "Mike joined last, with a priority of 100. The one in the ring is left alone."
          : "Mike joined last, with no priority. First come, first served.",
    lanes: [
      {
        id: "line",
        label: "Into the ring",
        tokens: line.map((j) => ({
          id: j.jobId,
          label: isMike(j)
            ? "Mike"
            : j.jobId.includes("courtier")
              ? `Court ${++n}`
              : "In ring",
          state: jobState(j),
          hero: isMike(j),
        })),
        empty: "pick an entrance",
      },
    ],
    readout: {
      label: started ? "Mike went in" : "Mike's place",
      value: place > 0 ? ordinal(place) : "–",
    },
  };
}

function batching({ view, events, jobs }: Ctx): RingBoard {
  const cap = view.control.type === "mash" ? view.control.cap : 5;
  const job = jobs.find((j) => j.kind === "combo-batch");
  const shipped = job?.startedAt != null;
  const inOrder = shipped
    ? (num(job?.result?.eventCount) ?? accepted(view, "combo"))
    : accepted(view, "combo");
  const writes = events.filter(
    (e) =>
      e.kind === "batch.aggregate" && (e.roundAttempt ?? 1) === view.attempt,
  ).length;
  const short = shipped && inOrder < cap;
  return {
    round: 11,
    headline: short
      ? `The order timed out with ${inOrder} of ${cap}. Cassidy sends short orders back.`
      : shipped
        ? `${inOrder} punches, one delivery, one write.`
        : inOrder >= cap
          ? "The order is full. It ships now."
          : inOrder > 0
            ? `${plural(cap - inOrder, "slot")} left. Nothing ships until it is full or times out.`
            : "Cassidy charges by the delivery. Fill one order.",
    lanes: [
      {
        id: "order",
        label: "Order form",
        tokens: Array.from({ length: cap }, (_, i) => ({
          id: `o${i}`,
          label: i < inOrder ? "punch" : "empty",
          state: i < inOrder ? (shipped ? "done" : "running") : "waiting",
        })),
      },
      {
        id: "writes",
        label: "Deliveries",
        tokens: shipped
          ? [
              {
                id: "w",
                label: short ? "sent back" : "one run, one write",
                state: short ? "failed" : "done",
              },
            ]
          : [{ id: "w", label: "waiting for the order", state: "waiting" }],
      },
    ],
    readout: { label: "Writes", value: String(writes) },
  };
}

const SCORE_LABEL: Record<string, string> = {
  "cleared-without-mercy": "no mercy passes",
  "player-loved-the-ending": "loved the ending",
};

function agentEvals({ view, events }: Ctx): RingBoard {
  const variant = view.finale?.variant;
  const scores = events
    .filter((e) => e.kind === "score.recorded")
    .map((e) => ({ name: String(e.data?.name), value: e.data?.value }));
  return {
    round: 12,
    headline:
      scores.length > 0
        ? `${plural(scores.length, "score")} attached to the “${variant ?? "chosen"}” talk. That is how you find out which one works.`
        : variant
          ? `This run got the “${variant}” talk. The result will be scored.`
          : "Two pep talks. An experiment picks one for this run.",
    lanes: [
      {
        id: "variants",
        label: "Pep talk",
        tokens: santaConfig.variants.map((v) => ({
          id: v,
          label: v,
          state: variant ? (variant === v ? "done" : "skipped") : "waiting",
          hero: variant === v,
        })),
      },
      {
        id: "scores",
        label: "Scores",
        tokens: scores.map((s) => ({
          id: s.name,
          label: `${SCORE_LABEL[s.name] ?? s.name}: ${s.value === true ? "yes" : s.value === false ? "no" : String(s.value)}`,
          state: "done",
        })),
        empty: "after your move",
      },
    ],
    readout: { label: "Variant", value: variant ?? "?" },
  };
}

const BOARDS: Record<number, (ctx: Ctx) => RingBoard> = {
  1: durableSteps,
  2: failFast,
  3: invoke,
  4: waitForEvent,
  5: sleepAndCancel,
  6: concurrencyKeys,
  7: throttling,
  8: debounce,
  9: fanOut,
  10: priority,
  11: batching,
  12: agentEvals,
};

export function ringBoard(view: CampaignView): RingBoard | null {
  const build = BOARDS[view.round];
  if (!build) return null;
  return build({
    view,
    events: view.feed.filter((e) => e.round === view.round),
    jobs: attemptJobs(view),
  });
}
