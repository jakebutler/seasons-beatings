/** Pure derivation of what the stage shows from the view and live cues. */
import { ROUND_TABLE } from "@/src/domain/rounds";
import type { StageCues } from "./stageDirector";
import type { CampaignView, FighterPose } from "./types";

export type StageScene = {
  mode: "fight" | "hug";
  mike: FighterPose;
  opponent: { id: string; name: string; pose: FighterPose };
  /** The round whose opponent is on stage (may trail view.round during a K.O.). */
  round: number;
  /** A round was just cleared and its opponent is going down. */
  ko: boolean;
};

export function hugCommitted(view: CampaignView): boolean {
  return (
    view.status === "completed" ||
    view.feed.some((e) => e.kind === "hug.committed")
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
    };
  }

  // Health is server state; at zero the opponent is down however we got here.
  if (view.opponent.health <= 0) {
    return {
      mode: "fight",
      mike: "idle",
      opponent: { ...current, pose: "defeated" },
      round: view.round,
      ko: true,
    };
  }

  if (cues.impact) {
    return {
      mode: "fight",
      mike: "attack",
      opponent: { ...current, pose: "hit" },
      round: view.round,
      ko: false,
    };
  }

  if (cues.mikeHit) {
    return {
      mode: "fight",
      mike: "hit",
      opponent: { ...current, pose: "attack" },
      round: view.round,
      ko: false,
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
    opponent: { ...current, pose: "idle" },
    round: view.round,
    ko: false,
  };
}
