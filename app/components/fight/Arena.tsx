"use client";

import type { ReactNode } from "react";
import { tauntFor } from "@/src/ui/commentary";
import { stageScene } from "@/src/ui/stageScene";
import type { CampaignView } from "@/src/ui/types";
import { useStageCues } from "@/src/ui/useStageCues";
import { Commentary } from "./Commentary";
import { Hud } from "./Hud";
import { RingBoard } from "./RingBoard";
import { Stage } from "./Stage";

type Props = {
  view: CampaignView;
  /** The player just pressed something and the committed event is pending. */
  anticipation: boolean;
  /** false for a replay slice of a past moment (no stored meter readings). */
  meters?: boolean;
  /** false in a replay: stored times are past, so nothing counts down. */
  live?: boolean;
  /**
   * What the player acts on (the controls, or the corner between rounds).
   * It sits directly under the ring so it is on screen without scrolling.
   */
  children?: ReactNode;
  /** false while the corner is up: its recap says what the coach would. */
  commentary?: boolean;
};

/**
 * HUD, ring and corner. Poses and effects come from the view and from feed
 * events that arrived while the page was open (useStageCues); the browser
 * never decides that anything landed.
 */
export function Arena({
  view,
  anticipation,
  meters = true,
  live = true,
  children,
  commentary = true,
}: Props) {
  const cues = useStageCues(view);
  const scene = stageScene(view, cues, anticipation);

  return (
    <section className="arena" aria-label="Arena">
      <Hud view={view} meters={meters} />

      <Stage
        scene={scene}
        cues={cues}
        taunt={tauntFor(view)}
        promptOpen={view.control.type === "prompt"}
        hurry={view.control.type === "mash" || view.control.type === "cancel"}
      />
      <RingBoard view={view} live={live} />

      {children}

      {commentary ? <Commentary view={view} /> : null}
    </section>
  );
}
