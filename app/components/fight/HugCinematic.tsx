"use client";

import { useEffect, useState } from "react";
import { hasHugFrames, hugFrames } from "@/src/ui/fightersManifest";

type Props = {
  active: boolean;
};

const FRAME_MS = 700;

/**
 * Plays the three hug frames in order when art exists; otherwise the gold
 * CSS moment (caller still wraps snow / copy). Remount (key) to restart.
 * Reduced motion: stay on the first frame (no interval).
 */
export function HugCinematic({ active }: Props) {
  const frames = hugFrames();
  const useArt = hasHugFrames();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!active || !useArt) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const id = window.setInterval(() => {
      setIndex((i) => Math.min(i + 1, frames.length - 1));
    }, FRAME_MS);
    return () => window.clearInterval(id);
  }, [active, useArt, frames.length]);

  if (!active) return null;

  if (!useArt) {
    return (
      <>
        <div className="snow-layer" aria-hidden />
        <p className="font-display text-sm text-gold">Hug</p>
        <p className="mt-1 text-xs text-ivory/90">Ultimate move delivered.</p>
      </>
    );
  }

  const frame = frames[Math.min(index, frames.length - 1)]!;
  const size = frame.cell * 2;

  return (
    <>
      <div className="snow-layer" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element -- pixel frames; avoid next/image resampling */}
      <img
        src={frame.file}
        alt=""
        width={size}
        height={size}
        className="mx-auto"
        style={{
          width: Math.min(size, 320),
          height: "auto",
          imageRendering: "pixelated",
        }}
        draggable={false}
      />
      <p className="mt-2 font-display text-sm text-gold">Hug</p>
      <p className="mt-1 text-xs text-ivory/90">Ultimate move delivered.</p>
    </>
  );
}
