/** Pure derivation of what the stage shows from the view and live cues. */
import { ROUND_TABLE } from "@/src/domain/rounds";
import type { StageCues } from "./stageDirector";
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
  finish: (typeof ROUND_TABLE)[number]["finish"] | null;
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

/**
 * The receipt waits for round 12's own row, which lands a moment after the
 * hug. Without this it would open a row short and then correct itself.
 */
export function receiptIsReady(view: CampaignView): boolean {
  return (
    hugCommitted(view) &&
    (view.evidence.some((e) => e.primitive === 12) ||
      view.feed.some((e) => e.kind === "campaign.completed"))
  );
}

/** The current round's evidence is stored as observed (rounds 1 to 11). */
export function roundIsCleared(view: CampaignView): boolean {
  if (view.status !== "active" || view.round > 11) return false;
  return view.evidence.some(
    (row) => row.primitive === view.round && row.status === "observed",
  );
}

/** A resolved defence is a stance, including when the replay opens on it. */
function defencePose(view: CampaignView): "block" | "dodge" | undefined {
  if (view.round !== 4) return;
  const resolve = view.feed.findLast(
    (e) =>
      e.round === 4 &&
      e.roundAttempt === view.attempt &&
      (e.kind === "step.completed" || e.kind === "step.failed") &&
      typeof e.data?.correct === "boolean",
  );
  const answer = resolve?.data;
  if (
    resolve?.kind === "step.completed" &&
    answer?.correct === true &&
    (answer.choice === "block" || answer.choice === "dodge")
  )
    return answer.choice;
}

/**
 * How the finished round is labelled. Round 4's "Read him" is only true when
 * the stored answer was right: on a mercy pass the round is cleared after a
 * wrong answer, and the label says so.
 */
function finishFor(
  view: CampaignView,
  def: (typeof ROUND_TABLE)[number],
): (typeof ROUND_TABLE)[number]["finish"] {
  if (def.n !== 4) return def.finish;
  const resolve = view.feed.findLast(
    (e) =>
      e.round === 4 &&
      (e.kind === "step.completed" || e.kind === "step.failed") &&
      typeof e.data?.correct === "boolean",
  );
  return resolve?.data?.correct === false
    ? { ...def.finish, label: "Mercy pass" }
    : def.finish;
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
      finish: null,
    };
  }

  const finishedRound =
    cues.cleared?.round ?? (roundIsCleared(view) ? view.round : null);
  const def = ROUND_TABLE.find((r) => r.n === finishedRound);
  const defence = defencePose(view);
  if (def && def.finish.kind !== "hug") {
    return {
      mode: "fight",
      mike: def.n === view.round ? (defence ?? "idle") : "idle",
      opponent: {
        id: def.opponentId,
        name: def.opponentName,
        pose: def.finish.kind === "ko" ? "defeated" : "idle",
      },
      round: def.n,
      finish: finishFor(view, def),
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
      finish: null,
    };
  }

  if (cues.mikeHit) {
    return {
      mode: "fight",
      mike: "hit",
      opponent: { ...current, pose: "attack" },
      round: view.round,
      finish: null,
    };
  }

  const winding =
    view.status === "active" &&
    (anticipation ||
      view.control.type === "cancel" ||
      view.control.type === "mash");

  return {
    mode: "fight",
    mike: defence ?? (winding ? "windup" : "idle"),
    opponent: {
      ...current,
      pose: "idle",
      variant: opponentVariant(view, "idle", cues),
    },
    round: view.round,
    finish: null,
  };
}
