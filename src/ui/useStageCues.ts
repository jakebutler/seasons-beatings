"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { NO_CUES, StageDirector, type StageCues } from "./stageDirector";
import type { CampaignView } from "./types";

const serverSnapshot = () => NO_CUES;

/** Stage cues for a campaign view (live or a replay slice). */
export function useStageCues(view: CampaignView): StageCues {
  const [director] = useState(() => new StageDirector());

  useEffect(() => {
    director.ingest({ feed: view.feed, jobs: view.jobs, round: view.round });
  }, [director, view]);

  useEffect(() => () => director.dispose(), [director]);

  return useSyncExternalStore(
    director.subscribe,
    director.getSnapshot,
    serverSnapshot,
  );
}

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}
