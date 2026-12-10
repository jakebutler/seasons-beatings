/**
 * The corner: the pause between rounds while the workflow waits on
 * `step.waitForEvent("game/bell.rung")`. Derived from stored feed events, so
 * it reads the same live and in a replay.
 */
import type { CampaignView, RuntimeFeedEvent } from "./types";

export type CornerState = {
  /** The round that starts when the bell rings. */
  forRound: number;
  /** The round just fought, or null before round 1. */
  recapRound: number | null;
  /** When the workflow opened the bell (stored). */
  openedAt: number;
  /** The stored input that rang it, once there is one. */
  rungAt: number | null;
  /** The workflow gave up waiting and started the round itself. */
  timedOut: boolean;
  /** Set when the bell can be rung from this screen right now. */
  bell: { enabledAt: number; closesAt: number } | null;
};

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export function cornerFor(view: CampaignView): CornerState | null {
  if (view.status !== "active") return null;

  let opened: RuntimeFeedEvent | null = null;
  for (const e of view.feed) {
    if (e.kind === "hug.committed") return null;
    if (e.kind === "bell.opened" && (!opened || e.seq > opened.seq)) opened = e;
  }
  if (!opened) return null;
  const forRound = num(opened.data?.forRound);
  if (forRound == null || forRound < 1 || forRound > 12) return null;

  let rungAt: number | null = null;
  let timedOut = false;
  for (const e of view.feed) {
    if (e.seq <= opened.seq) continue;
    // The round has started: the corner is over.
    if (e.kind === "round.begun") return null;
    if (
      e.kind === "input.accepted" &&
      e.data?.kind === "bell" &&
      num(e.data?.forRound) === forRound
    ) {
      rungAt = e.at;
    }
    if (e.kind === "bell.timeout") timedOut = true;
  }

  const control = view.control;
  const live = control.type === "bell" && control.forRound === forRound;

  return {
    forRound,
    recapRound: forRound > 1 ? forRound - 1 : null,
    openedAt: num(opened.data?.openedAt) ?? opened.at,
    rungAt,
    timedOut,
    bell: live
      ? { enabledAt: control.enabledAt, closesAt: control.closesAt }
      : null,
  };
}

/**
 * How long the workflow really waited at each bell, from the stored feed:
 * the time between `bell.opened` and the `round.begun` that followed it.
 */
export function bellWaits(
  feed: readonly RuntimeFeedEvent[],
): Map<number, number> {
  const waits = new Map<number, number>();
  const openedAt = new Map<number, number>();
  for (const e of [...feed].sort((a, b) => a.seq - b.seq)) {
    if (e.kind === "bell.opened") {
      const n = num(e.data?.forRound);
      if (n != null) openedAt.set(n, e.at);
    } else if (e.kind === "round.begun") {
      const start = openedAt.get(e.round);
      if (start != null && !waits.has(e.round)) {
        waits.set(e.round, Math.max(0, e.at - start));
      }
    }
  }
  return waits;
}
