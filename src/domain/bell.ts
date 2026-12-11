/**
 * The bell between rounds. Before every round the workflow opens a bell and
 * waits (step.waitForEvent) for the player to ring it, so nobody is rushed
 * past a recap. It is a real wait in the parent run, not a UI pause.
 */

/** One waitForEvent chunk. Long, because a ring is nearly always caught. */
export const BELL_CHUNK_SEC = 20;
/** Chunks before the workflow stops waiting and starts the round anyway. */
export const BELL_CHUNKS = 9;
/** Total time the workflow will wait at one bell. */
export const BELL_WAIT_MS = BELL_CHUNK_SEC * BELL_CHUNKS * 1000;

export function bellIdFor(campaignId: string, forRound: number): string {
  return `${campaignId}:bell:r${forRound}`;
}

export type BellState = {
  bellId: string;
  /** The round that starts when this bell is rung. */
  forRound: number;
  openedAt: number;
  /** Set by the player's (or autoplay's) input. */
  rungAt?: number;
  inputId?: string;
  /** Set by the workflow if nobody rang in time. */
  closedAt?: number;
};

export function bellIsOpen(bell: BellState | undefined | null): bell is BellState {
  return bell != null && bell.rungAt == null && bell.closedAt == null;
}
