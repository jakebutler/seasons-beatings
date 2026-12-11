"use client";

import { useEffect, useRef } from "react";

/**
 * When the corner closes (a round is starting), bring the ring back on screen
 * if reading the corner scrolled it away. The corner scrolls itself into view
 * when it opens; this is the way back.
 */
export function useRingInView(cornerRound: number | null): void {
  const prev = useRef(cornerRound);

  useEffect(() => {
    const was = prev.current;
    prev.current = cornerRound;
    if (was == null || cornerRound != null) return;
    const ring = document.querySelector<HTMLElement>(
      '[data-testid="stage"], [data-testid="hug-stage"]',
    );
    if (!ring) return;
    const rect = ring.getBoundingClientRect();
    if (rect.top >= 0 && rect.bottom <= window.innerHeight) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const page = ring.closest("main") ?? ring;
    page.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }, [cornerRound]);
}
