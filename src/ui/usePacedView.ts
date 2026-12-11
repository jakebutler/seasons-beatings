"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { FeedPacer } from "./pacing";
import { presentView, urgentControlSeq } from "./sliceView";
import type { CampaignView } from "./types";

const serverSnapshot = () => Number.POSITIVE_INFINITY;

/**
 * The view at reading pace: the stored feed, released to the screen one beat
 * at a time (see FeedPacer). Returns the live view itself whenever nothing is
 * being held back.
 */
export function usePacedView<V extends CampaignView | null | undefined>(
  view: V,
  opts: { speed?: number; enabled?: boolean } = {},
): V {
  const [pacer] = useState(() => new FeedPacer());
  const { speed, enabled } = opts;

  useEffect(() => {
    if (!view) return;
    pacer.ingest({
      feed: view.feed,
      jobs: view.jobs,
      urgentSeq: urgentControlSeq(view),
      speed,
      enabled,
    });
  }, [pacer, view, speed, enabled]);

  useEffect(() => () => pacer.dispose(), [pacer]);

  const shownSeq = useSyncExternalStore(
    pacer.subscribe,
    pacer.getSnapshot,
    serverSnapshot,
  );

  return useMemo(
    () => (view ? (presentView(view, shownSeq) as V) : view),
    [view, shownSeq],
  );
}
