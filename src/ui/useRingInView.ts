"use client";

import { useEffect, useRef } from "react";

export function returnToRing(
  ring: HTMLElement | null,
  previousCorner: number | undefined,
  corner: number | undefined,
  activeRound: number | null,
) {
  if (!ring || previousCorner !== activeRound || corner != null) return;
  const { top, bottom } = ring.getBoundingClientRect();
  if (bottom > 0 && top < window.innerHeight) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  ring.scrollIntoView({
    block: "start",
    behavior: reduced ? "instant" : "smooth",
  });
}

/** A round start ends the reading pause, even before round one's number changes. */
export function useRingInView(
  corner: number | undefined,
  activeRound: number | null,
) {
  const main = useRef<HTMLDivElement>(null);
  const previous = useRef(corner);
  useEffect(() => {
    returnToRing(
      main.current?.querySelector(".stage") ?? null,
      previous.current,
      corner,
      activeRound,
    );
    previous.current = corner;
  }, [corner, activeRound]);
  return main;
}
