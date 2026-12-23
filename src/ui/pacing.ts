/**
 * Reading pace for the fight screen. The workflow commits events in bursts
 * (a retry and its success can land in the same second), which is faster
 * than anyone can follow. The pacer releases committed events to the screen
 * one beat at a time. It never shows an event that is not in the stored
 * feed, never reorders them, and never holds back the event that opens a
 * control the player needs: it only decides how long each one stays the
 * newest thing on screen.
 */
import { classifyFeedEvent, jobKindIndex } from "./stageDirector";
import type { CampaignJob, RuntimeFeedEvent } from "./types";

/** How long an event stays the newest one before the next may appear. */
export function dwellMs(
  e: RuntimeFeedEvent,
  jobKinds: ReadonlyMap<string, string>,
): number {
  const cue = classifyFeedEvent(e, jobKinds);
  if (cue) {
    switch (cue.type) {
      case "impact":
        return 560;
      case "mike-hit":
        return 1400;
      case "retry":
        // A failed attempt is the thing to read; the later "attempt 2 ran"
        // marker is shorter. In round 3 the failures come as a string of
        // four, and the count is the point.
        return cue.failed ? (e.round === 3 ? 1100 : 1800) : 1000;
      case "intro":
        // The opponent's card, their complaint and the walk-on.
        return 2600;
      case "cleared":
        // Long enough for the K.O. before the corner takes over.
        return 2000;
      case "hug":
        return 0;
    }
  }
  switch (e.kind) {
    case "round.begun":
      // A replayed attempt: a short reset before the round goes again.
      return 1000;
    case "step.failed":
    case "onFailure.disqualified":
    case "mercy.granted":
      return 1600;
    case "run.cancelled":
    case "windup.cancelled":
    case "pep.talk":
      return 1200;
    case "evidence.written":
      // Evidence that was not observed: no K.O., but still a beat.
      return 1200;
    case "job.finished":
      return 500;
    case "step.completed":
      return 600;
    case "job.started":
      return 220;
    case "window.closed":
    case "batch.aggregate":
    case "score.recorded":
      return 400;
    case "input.accepted":
      return 100;
    case "bell.opened":
    case "prompt.opened":
    case "window.opened":
    case "windup.opened":
      // Nothing follows these until the player acts.
      return 0;
    case "job.created":
      return 70;
    default:
      return 150;
  }
}

/** A long queue is played faster so the screen never falls far behind. */
export function catchUpFactor(pending: number): number {
  if (pending > 16) return 0.25;
  if (pending > 8) return 0.5;
  return 1;
}

/** More than this many held events is a seek (a replay skip), not a stream. */
export const SEEK_THRESHOLD = 60;

export type PacerClock = {
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

const REAL_CLOCK: PacerClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export type PacerInput = {
  feed: readonly RuntimeFeedEvent[];
  jobs?: readonly CampaignJob[];
  /**
   * Show everything up to this seq at once: the event that opened a control
   * the player can use now (see liveControlSeq).
   */
  urgentSeq?: number | null;
  /** Playback speed (the replay's 2x). Dwell times are divided by it. */
  speed?: number;
  /** false: show everything at once (reduced motion, or pacing switched off). */
  enabled?: boolean;
};

/** External store holding the newest seq on screen. */
export class FeedPacer {
  private shown: number | null = null;
  private pending: RuntimeFeedEvent[] = [];
  private kinds: ReadonlyMap<string, string> = new Map();
  private nextAt = 0;
  private speed = 1;
  private timer: unknown = null;
  private listeners = new Set<() => void>();

  constructor(private readonly clock: PacerClock = REAL_CLOCK) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** The newest seq on screen; Infinity until the first feed is seen. */
  getSnapshot = (): number => this.shown ?? Number.POSITIVE_INFINITY;

  dispose(): void {
    if (this.timer != null) this.clock.clearTimeout(this.timer);
    this.timer = null;
    this.listeners.clear();
  }

  ingest(input: PacerInput): void {
    const maxSeq = input.feed.reduce((m, e) => Math.max(m, e.seq), 0);
    this.kinds = jobKindIndex(input.jobs);
    this.speed = input.speed && input.speed > 0 ? input.speed : 1;

    // First sight of the feed, or it went backwards (a replay restarted):
    // what is there is history and is shown as it stands.
    if (this.shown == null || maxSeq < this.shown) {
      this.snapTo(maxSeq);
      return;
    }

    const shown = this.shown;
    this.pending = input.feed
      .filter((e) => e.seq > shown)
      .sort((a, b) => a.seq - b.seq);

    if (input.enabled === false || this.pending.length > SEEK_THRESHOLD) {
      this.snapTo(maxSeq);
      return;
    }

    const urgent = input.urgentSeq ?? null;
    if (urgent != null && urgent > shown) {
      this.releaseThrough(urgent);
    }
    this.pump();
  }

  private snapTo(seq: number): void {
    this.pending = [];
    this.nextAt = 0;
    if (this.timer != null) this.clock.clearTimeout(this.timer);
    this.timer = null;
    this.commit(seq);
  }

  private releaseThrough(seq: number): void {
    let last: RuntimeFeedEvent | null = null;
    while (this.pending.length > 0 && this.pending[0]!.seq <= seq) {
      last = this.pending.shift()!;
    }
    if (!last) return;
    // The control is on screen now; nothing after it needs to wait for the
    // events it jumped over.
    this.nextAt = this.clock.now();
    this.commit(last.seq);
  }

  /** Release every event whose turn has come, then sleep until the next. */
  private pump(): void {
    if (this.timer != null) {
      this.clock.clearTimeout(this.timer);
      this.timer = null;
    }
    let released: number | null = null;
    while (this.pending.length > 0) {
      const now = this.clock.now();
      if (now < this.nextAt) break;
      const e = this.pending.shift()!;
      const factor = catchUpFactor(this.pending.length) / this.speed;
      this.nextAt = now + dwellMs(e, this.kinds) * factor;
      released = e.seq;
    }
    if (released != null) this.commit(released);
    if (this.pending.length === 0) return;
    const wait = Math.max(0, this.nextAt - this.clock.now());
    this.timer = this.clock.setTimeout(() => {
      this.timer = null;
      this.pump();
    }, wait);
  }

  private commit(seq: number): void {
    if (this.shown === seq) return;
    this.shown = seq;
    for (const l of this.listeners) l();
  }
}
