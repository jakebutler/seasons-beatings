"use client";

import { useState } from "react";
import type { FighterPose } from "@/src/ui/types";
import { resolveSprite } from "@/src/ui/fightersManifest";
import { FighterPlaceholder } from "./FighterPlaceholder";

export type FighterSpriteProps = {
  fighterId: string;
  name: string;
  pose: FighterPose;
  facing: "front" | "rear";
  health?: number;
  accent?: "opponent" | "mike";
  /** Display scale multiplier (integer). Default 2 → 256px from 128 cell. */
  scale?: number;
};

/**
 * Manifest-backed fighter art at integer scale with pixelated rendering.
 * Falls back to idle, then to FighterPlaceholder when the image is missing
 * or fails to load. Motion is CSS-only (see globals.css).
 */
export function FighterSprite({
  fighterId,
  name,
  pose,
  facing,
  health,
  accent = "opponent",
  scale = 2,
}: FighterSpriteProps) {
  const entry = resolveSprite(fighterId, pose);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(entry && failedSrc === entry.file);

  if (!entry || failed) {
    return (
      <FighterPlaceholder
        name={name}
        pose={pose}
        facing={facing}
        health={health}
        accent={accent}
      />
    );
  }

  const size = entry.cell * Math.max(1, Math.round(scale));
  // Front-facing fighters sit on the right of the ring and face Mike.
  // Opponents are drawn nearly frontal (ART_DIRECTION), so they are never mirrored:
  // flipping would swap asymmetric designs such as the twins' red and green heads.
  const mirror = false as boolean;

  return (
    <div
      className="fighter-sprite"
      data-pose={pose}
      data-facing={facing}
      data-fighter={fighterId}
      style={{ width: size, maxWidth: "100%" }}
      aria-label={`${name}, ${pose} pose, facing ${facing}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- pixel art needs crisp nearest-neighbour; next/image resampling softens clusters */}
      <img
        src={entry.file}
        alt=""
        width={size}
        height={size}
        draggable={false}
        className={`fighter-sprite__img${mirror ? " fighter-sprite__img--mirror" : ""}`}
        style={{
          width: size,
          height: size,
          imageRendering: "pixelated",
        }}
        onError={() => setFailedSrc(entry.file)}
      />
      {health != null ? (
        <div className="mt-1 w-full">
          <div className="mb-1 flex justify-between text-[0.65rem] text-snow/70">
            <span>HP</span>
            <span aria-hidden>{Math.round(health)}</span>
          </div>
          <div
            className="bar-track"
            role="progressbar"
            aria-valuenow={Math.round(health)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${name} health`}
          >
            <div
              className="bar-fill bg-evergreen"
              style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
