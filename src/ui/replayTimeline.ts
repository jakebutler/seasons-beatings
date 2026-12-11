/**
 * Playback clock for a replay. Events keep their stored order and spacing,
 * except that a quiet stretch longer than `maxGapMs` (a player reading in the
 * corner, say) is played as `maxGapMs`. The replay banner says so.
 */
import type { RuntimeFeedEvent } from "./types";

export const REPLAY_MAX_GAP_MS = 8_000;

export type ReplayTimeline = {
  /** Playback length in milliseconds. */
  duration: number;
  /** Whether any stretch was shortened. */
  shortened: boolean;
  /** The stored timestamp the playback has reached after `elapsedMs`. */
  realTimeAt: (elapsedMs: number) => number;
};

export function replayTimeline(
  feed: readonly RuntimeFeedEvent[],
  maxGapMs: number = REPLAY_MAX_GAP_MS,
): ReplayTimeline {
  const times = [...new Set(feed.map((e) => e.at))].sort((a, b) => a - b);
  if (times.length === 0) {
    return { duration: 0, shortened: false, realTimeAt: () => 0 };
  }
  // play[i] is the playback time at which stored time times[i] is reached.
  const play: number[] = [0];
  let shortened = false;
  for (let i = 1; i < times.length; i++) {
    const gap = times[i]! - times[i - 1]!;
    if (gap > maxGapMs) shortened = true;
    play.push(play[i - 1]! + Math.min(gap, maxGapMs));
  }
  const duration = play[play.length - 1]!;

  return {
    duration,
    shortened,
    realTimeAt(elapsedMs: number): number {
      if (elapsedMs <= 0) return times[0]!;
      if (elapsedMs >= duration) return times[times.length - 1]!;
      // The last event already reached.
      let lo = 0;
      let hi = play.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (play[mid]! <= elapsedMs) lo = mid;
        else hi = mid - 1;
      }
      const into = elapsedMs - play[lo]!;
      const next = times[lo + 1] ?? times[lo]!;
      // Inside a shortened stretch the stored clock stays short of the next
      // event until the playback reaches it.
      return Math.min(times[lo]! + into, next - 1);
    },
  };
}
