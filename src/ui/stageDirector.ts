/**
 * Turns committed feed events into short-lived stage cues (impact, retry,
 * round cleared, hug). Nothing here decides an outcome: a cue exists only
 * because a stored runtime event arrived, and the only thing a timer does is
 * end the cue's time on screen.
 *
 * Events already in the feed when the page loads form the baseline and are
 * never animated (WIREFRAMES: "shown in the feed but not animated").
 */
import type { CampaignJob, RuntimeFeedEvent } from "./types";

export type FeedCue =
  | {
      type: "impact";
      seq: number;
      round: number;
      /** The job whose event this was, when the punch came from a job. */
      jobId?: string;
    }
  | { type: "mike-hit"; seq: number; round: number }
  | {
      type: "retry";
      seq: number;
      round: number;
      /** Execution attempt taken from the event itself. */
      attempt: number;
      /** true: this attempt failed and Inngest will retry. false: a later attempt ran. */
      failed: boolean;
      /** The step that retried, from the event, when it names one. */
      step?: string;
    }
  | { type: "cleared"; seq: number; round: number }
  | { type: "intro"; seq: number; round: number }
  | { type: "hug"; seq: number; round: number };

/** Job kinds whose successful finish is a punch landing on the opponent. */
const LANDS_ON_FINISH = new Set(["twin", "clone", "charge-release", "combo-batch"]);
/** Job kinds whose start is a punch landing (round 7: jabs land at the throttle's pace). */
const LANDS_ON_START = new Set(["jab"]);

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export function jobKindIndex(
  jobs: readonly CampaignJob[] | undefined,
): Map<string, string> {
  const map = new Map<string, string>();
  for (const j of jobs ?? []) map.set(j.jobId, j.kind);
  return map;
}

/** What, if anything, one stored event should make the stage do. */
export function classifyFeedEvent(
  e: RuntimeFeedEvent,
  jobKinds: ReadonlyMap<string, string>,
): FeedCue | null {
  const base = { seq: e.seq, round: e.round };
  const jobId = typeof e.data?.jobId === "string" ? e.data.jobId : undefined;
  const jobKind = typeof e.data?.kind === "string"
    ? e.data.kind
    : jobId ? jobKinds.get(jobId) : undefined;

  switch (e.kind) {
    case "hug.committed":
      return { type: "hug", ...base };
    case "round.begun":
      // The first bell of a round announces its opponent; a replayed attempt
      // goes straight back to the fight.
      return (num(e.data?.attempt) ?? e.roundAttempt ?? 1) === 1
        ? { type: "intro", ...base }
        : null;
    case "evidence.written":
      // Evidence is also written with status "missing" when a round times
      // out or its primitive was not seen. Only "observed" clears a round.
      return e.data?.status === "observed" && e.round >= 1 && e.round <= 11
        ? { type: "cleared", ...base }
        : null;
    case "fault.tripped":
      return {
        type: "retry",
        ...base,
        attempt: num(e.data?.executionAttempt) ?? e.attempt ?? 1,
        failed: true,
        step: e.step,
      };
    case "step.failed":
      return e.round === 4 && e.data?.correct === false ? { type: "mike-hit", ...base } : null;
    case "windup.landed":
      return { type: "mike-hit", ...base };
    case "job.started": {
      if (jobKind && LANDS_ON_START.has(jobKind)) {
        return { type: "impact", ...base, jobId };
      }
      const attempts = num(e.data?.attempts) ?? 1;
      return attempts > 1
        ? { type: "retry", ...base, attempt: attempts, failed: false, step: e.step }
        : null;
    }
    case "job.finished":
      if (e.round === 10 && e.data?.kind === "entrance" && e.data.role === "mike" && e.data.status === "done") {
        return { type: "impact", ...base, jobId };
      }
      return e.data?.status === "done" && jobKind && LANDS_ON_FINISH.has(jobKind)
        ? { type: "impact", ...base, jobId }
        : null;
    case "step.completed": {
      const hits = num(e.data?.hits);
      if (hits != null && hits > 0) return { type: "impact", ...base };
      return (e.attempt ?? 1) > 1
        ? { type: "retry", ...base, attempt: e.attempt!, failed: false, step: e.step }
        : null;
    }
    default:
      return null;
  }
}

/** Cues for every event newer than `afterSeq`, oldest first. */
export function cuesAfter(
  feed: readonly RuntimeFeedEvent[],
  jobs: readonly CampaignJob[] | undefined,
  afterSeq: number,
): FeedCue[] {
  const kinds = jobKindIndex(jobs);
  const out: FeedCue[] = [];
  for (const e of [...feed].sort((a, b) => a.seq - b.seq)) {
    if (e.seq <= afterSeq) continue;
    const cue = classifyFeedEvent(e, kinds);
    if (cue) out.push(cue);
  }
  return out;
}

/** The newest punch that landed after `afterSeq`, or null. */
export function latestImpact(
  feed: readonly RuntimeFeedEvent[],
  jobs: readonly CampaignJob[] | undefined,
  afterSeq: number,
): Extract<FeedCue, { type: "impact" }> | null {
  const impacts = cuesAfter(feed, jobs, afterSeq).filter(
    (c): c is Extract<FeedCue, { type: "impact" }> => c.type === "impact",
  );
  return impacts[impacts.length - 1] ?? null;
}

export type StageCues = {
  /** A punch landed on the opponent. Keyed by seq so repeats re-trigger. */
  impact: { seq: number; jobId?: string } | null;
  /** The opponent's attack landed on Mike. */
  mikeHit: { seq: number } | null;
  retry: {
    seq: number;
    round: number;
    attempt: number;
    failed: boolean;
    step?: string;
  } | null;
  /** A round has just begun: who it is against, and which door this is. */
  intro: { seq: number; round: number } | null;
  /** Newly observed evidence may hold the outgoing round briefly. */
  cleared: { seq: number; round: number } | null;
  /** The hug arrived after this page loaded, so its cinematic may play. */
  hugFresh: boolean;
};

export const NO_CUES: StageCues = Object.freeze({
  impact: null,
  mikeHit: null,
  retry: null,
  intro: null,
  cleared: null,
  hugFresh: false,
});

/** How long each cue stays on screen. Presentation only. */
export const HOLD_MS = {
  impact: 480,
  mikeHit: 520,
  retry: 1900,
  intro: 2600,
  cleared: 1500,
} as const;

type TimedKey = keyof typeof HOLD_MS;
const TIMED: TimedKey[] = ["impact", "mikeHit", "retry", "intro", "cleared"];

export type DirectorClock = {
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

const REAL_CLOCK: DirectorClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export type DirectorInput = {
  feed: readonly RuntimeFeedEvent[];
  jobs?: readonly CampaignJob[];
  /** The campaign's current round. */
  round: number;
};

/** External store for the stage; subscribe with useSyncExternalStore. */
export class StageDirector {
  private baseline: number | null = null;
  private seen = 0;
  private cues: StageCues = NO_CUES;
  private expiry: Record<TimedKey, number> = {
    impact: 0,
    mikeHit: 0,
    retry: 0,
    intro: 0,
    cleared: 0,
  };
  private listeners = new Set<() => void>();
  private timer: unknown = null;

  constructor(private readonly clock: DirectorClock = REAL_CLOCK) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): StageCues => this.cues;

  dispose(): void {
    if (this.timer != null) this.clock.clearTimeout(this.timer);
    this.timer = null;
    this.listeners.clear();
  }

  ingest(input: DirectorInput): void {
    const maxSeq = input.feed.reduce((m, e) => Math.max(m, e.seq), 0);

    // First sight of the feed, or the feed went backwards (a replay
    // restarted): everything visible is history, nothing animates.
    if (this.baseline == null || maxSeq < this.seen) {
      this.baseline = maxSeq;
      this.seen = maxSeq;
      this.commit(NO_CUES);
      return;
    }
    if (maxSeq === this.seen) return;

    const fresh = cuesAfter(input.feed, input.jobs, this.seen);
    this.seen = maxSeq;
    const now = this.clock.now();
    const next: StageCues = { ...this.cues };

    // A retry belongs to the round it happened in; it never follows the
    // campaign into the next one.
    if (next.retry && next.retry.round !== input.round) next.retry = null;
    if (next.intro && next.intro.round !== input.round) next.intro = null;

    for (const cue of fresh) {
      switch (cue.type) {
        case "hug":
          next.hugFresh = true;
          next.impact = null;
          next.mikeHit = null;
          next.retry = null;
          next.intro = null;
          next.cleared = null;
          break;
        case "intro":
          if (cue.round !== input.round) break;
          next.intro = { seq: cue.seq, round: cue.round };
          this.expiry.intro = now + HOLD_MS.intro;
          break;
        case "impact":
          if (cue.round !== input.round) break;
          next.impact =
            cue.jobId == null
              ? { seq: cue.seq }
              : { seq: cue.seq, jobId: cue.jobId };
          next.cleared = null;
          this.expiry.impact = now + HOLD_MS.impact;
          break;
        case "mike-hit":
          if (cue.round !== input.round) break;
          next.mikeHit = { seq: cue.seq };
          next.cleared = null;
          this.expiry.mikeHit = now + HOLD_MS.mikeHit;
          break;
        case "retry":
          if (cue.round !== input.round) break;
          next.retry = {
            seq: cue.seq,
            round: cue.round,
            attempt: cue.attempt,
            failed: cue.failed,
            step: cue.step,
          };
          this.expiry.retry = now + HOLD_MS.retry;
          break;
        case "cleared":
          // The campaign may already have moved to the next round.
          if (cue.round !== input.round && cue.round !== input.round - 1) break;
          next.cleared = {
            seq: cue.seq,
            round: cue.round,
          };
          next.impact = null;
          next.retry = null;
          next.intro = null;
          this.expiry.cleared = now + HOLD_MS.cleared;
          break;
      }
    }

    this.commit(next);
    this.schedule();
  }

  private commit(next: StageCues): void {
    const same =
      next.impact?.seq === this.cues.impact?.seq &&
      next.mikeHit?.seq === this.cues.mikeHit?.seq &&
      next.retry?.seq === this.cues.retry?.seq &&
      next.intro?.seq === this.cues.intro?.seq &&
      next.cleared?.seq === this.cues.cleared?.seq &&
      next.hugFresh === this.cues.hugFresh;
    if (same) return;
    this.cues = next === NO_CUES ? NO_CUES : Object.freeze({ ...next });
    for (const l of this.listeners) l();
  }

  private schedule(): void {
    if (this.timer != null) this.clock.clearTimeout(this.timer);
    this.timer = null;
    let soonest = Infinity;
    for (const key of TIMED) {
      if (this.cues[key]) soonest = Math.min(soonest, this.expiry[key]);
    }
    if (!Number.isFinite(soonest)) return;
    const wait = Math.max(0, soonest - this.clock.now());
    this.timer = this.clock.setTimeout(() => {
      this.timer = null;
      this.expire();
    }, wait);
  }

  private expire(): void {
    const now = this.clock.now();
    const next: StageCues = { ...this.cues };
    for (const key of TIMED) {
      if (next[key] && this.expiry[key] <= now) {
        next[key] = null;
      }
    }
    this.commit(next);
    this.schedule();
  }
}
