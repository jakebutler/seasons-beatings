/** Which line the coach and the referee are saying, from the feed. */
import { COACH_DEFAULT, REF_MERCY, ROUND_LINES } from "./lines";
import type { CampaignView, RuntimeFeedEvent } from "./types";

export const REF_TERMINATED = "Execution terminated.";

export type Commentary = {
  coach: { line: string; label?: string };
  ref?: { line: string };
};

const OUTCOME_KINDS = new Set([
  "evidence.written",
  "round.complete",
  "hug.committed",
]);

/**
 * Evidence is also written with status "missing" when a round times out or
 * its primitive was not seen; that is not an outcome the coach celebrates.
 */
function isOutcome(e: RuntimeFeedEvent): boolean {
  if (!OUTCOME_KINDS.has(e.kind)) return false;
  return e.kind !== "evidence.written" || e.data?.status === "observed";
}
const REF_KINDS = new Set([
  "step.failed",
  "onFailure.disqualified",
  "run.cancelled",
  "campaign.abandoned",
]);

/** Newest event of the current round and attempt that changes who is talking. */
function latestCall(view: CampaignView): RuntimeFeedEvent | undefined {
  for (let i = view.feed.length - 1; i >= 0; i--) {
    const e = view.feed[i]!;
    if (e.round !== view.round) continue;
    if (e.roundAttempt != null && e.roundAttempt !== view.attempt) continue;
    if (
      isOutcome(e) ||
      REF_KINDS.has(e.kind) ||
      e.kind === "mercy.granted"
    ) {
      return e;
    }
  }
  return undefined;
}

export function commentaryFor(view: CampaignView): Commentary {
  const lines = ROUND_LINES[view.round];
  const hint = lines?.coach ?? COACH_DEFAULT;
  const call = latestCall(view);

  if (call && isOutcome(call)) {
    return { coach: { line: lines?.outcome ?? hint } };
  }

  // Round 12: the coach's line is the pep talk the experiment actually chose.
  const pep =
    view.round === 12 && view.finale?.pepTalk
      ? {
          line: view.finale.pepTalk,
          label: `pep talk · ${view.finale.variant}`,
        }
      : null;
  const coach = pep ?? { line: hint };

  if (view.mercy || call?.kind === "mercy.granted") {
    return { coach, ref: { line: REF_MERCY } };
  }
  if (call && REF_KINDS.has(call.kind)) {
    return { coach, ref: { line: lines?.ref ?? REF_TERMINATED } };
  }
  return { coach };
}

/** The opponent taunts once, on the first attempt, as the round begins. */
export function tauntFor(view: CampaignView): string | null {
  if (view.status !== "active" || view.attempt !== 1) return null;
  const begun = view.feed.filter(
    (e) => e.round === view.round && e.kind === "round.begun",
  ).length;
  if (begun > 1) return null;
  return ROUND_LINES[view.round]?.taunt ?? null;
}
