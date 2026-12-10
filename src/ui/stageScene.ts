/** Pure derivation of what the stage shows from the view and live cues. */
import { ROUND_TABLE } from "@/src/domain/rounds";
import { roundHadImpact, type StageCues } from "./stageDirector";
import type { CampaignView, FighterPose } from "./types";

export type StageScene = {
  mode: "fight" | "hug";
  mike: FighterPose;
  opponent: {
    id: string;
    name: string;
    pose: FighterPose;
    /**
     * A round-specific drawing that stands in for `pose` when the fighter has
     * one (Snooze asleep, the Twins hit on one head, Carl's clones). Chosen
     * from stored jobs only; see `opponentVariant`.
     */
    variant?: string;
  };
  /** The round whose opponent is on stage (may trail view.round during a K.O.). */
  round: number;
  /** A round was just cleared and its opponent is going down. */
  ko: boolean;
  /** A punch landed in the cleared round, per the feed: it may be called a K.O. */
  koLanded: boolean;
};

/** Round 5: the newest wind-up event says the sleep is still open. */
function windupSleeping(view: CampaignView): boolean {
  let newest: { seq: number; kind: string } | null = null;
  for (const e of view.feed) {
    if (e.round !== 5 || !e.kind.startsWith("windup.")) continue;
    if (!newest || e.seq > newest.seq) newest = e;
  }
  return newest?.kind === "windup.opened";
}

/**
 * Round-specific art, picked from stored events and the stored job ledger:
 * - round 5: Snooze is asleep from `windup.opened` until the wind-up is
 *   cancelled or lands (the haymaker function is inside its `step.sleep`);
 * - round 6: the head that was hit is the lane of the job that just finished;
 * - round 9: Carl is four clones while any clone job is running.
 */
export function opponentVariant(
  view: CampaignView,
  pose: FighterPose,
  cues: StageCues,
): string | undefined {
  const jobs = view.jobs ?? [];
  if (pose === "hit" && view.round === 6 && cues.impact?.jobId) {
    const lane = jobs.find((j) => j.jobId === cues.impact!.jobId)?.lane;
    return lane === "left" || lane === "right" ? `hit-${lane}` : undefined;
  }
  if (pose !== "idle" || view.status !== "active") return undefined;
  if (view.round === 5 && windupSleeping(view)) return "asleep";
  if (
    view.round === 9 &&
    jobs.some((j) => j.kind === "clone" && j.status === "running")
  ) {
    return "clones";
  }
  return undefined;
}

export function hugCommitted(view: CampaignView): boolean {
  return (
    view.status === "completed" ||
    view.feed.some((e) => e.kind === "hug.committed")
  );
}

/** The current round's evidence is stored as observed (rounds 1 to 11). */
export function roundIsCleared(view: CampaignView): boolean {
  if (view.status !== "active" || view.round > 11) return false;
  return view.evidence.some(
    (row) => row.primitive === view.round && row.status === "observed",
  );
}

export function stageScene(
  view: CampaignView,
  cues: StageCues,
  anticipation: boolean,
): StageScene {
  const current = {
    id: view.opponent.id,
    name: view.opponent.name,
  };

  if (hugCommitted(view)) {
    return {
      mode: "hug",
      mike: "hug",
      opponent: { ...current, pose: "hug" },
      round: view.round,
      ko: false,
      koLanded: false,
    };
  }

  if (cues.cleared) {
    const def = ROUND_TABLE.find((r) => r.n === cues.cleared!.round);
    return {
      mode: "fight",
      mike: "idle",
      opponent: {
        id: def?.opponentId ?? current.id,
        name: def?.opponentName ?? current.name,
        pose: "defeated",
      },
      round: cues.cleared.round,
      ko: true,
      koLanded: cues.cleared.landed,
    };
  }

  // Between rounds the workflow waits for the bell with the campaign still on
  // the round just fought. If its evidence was observed, the opponent stays
  // down until the next one walks on.
  if (roundIsCleared(view)) {
    return {
      mode: "fight",
      mike: "idle",
      opponent: { ...current, pose: "defeated" },
      round: view.round,
      ko: true,
      koLanded: roundHadImpact(view.feed, view.jobs, view.round),
    };
  }

  if (cues.impact) {
    return {
      mode: "fight",
      mike: "attack",
      opponent: {
        ...current,
        pose: "hit",
        variant: opponentVariant(view, "hit", cues),
      },
      round: view.round,
      ko: false,
      koLanded: false,
    };
  }

  if (cues.mikeHit) {
    return {
      mode: "fight",
      mike: "hit",
      opponent: { ...current, pose: "attack" },
      round: view.round,
      ko: false,
      koLanded: false,
    };
  }

  const winding =
    view.status === "active" &&
    (anticipation ||
      view.control.type === "cancel" ||
      view.control.type === "mash");

  return {
    mode: "fight",
    mike: winding ? "windup" : "idle",
    opponent: {
      ...current,
      pose: "idle",
      variant: opponentVariant(view, "idle", cues),
    },
    round: view.round,
    ko: false,
    koLanded: false,
  };
}
