"use client";

import { useState, type CSSProperties } from "react";
import type { FighterPose } from "@/src/ui/types";
import { resolveSprite, variantSprite } from "@/src/ui/fightersManifest";
import { FighterPlaceholder } from "./FighterPlaceholder";

export type FighterSpriteProps = {
  fighterId: string;
  name: string;
  pose: FighterPose;
  /** A round-specific drawing to use instead of `pose` when it exists. */
  variant?: string;
  facing: "front" | "rear";
  accent?: "opponent" | "mike";
};

/**
 * Manifest-backed fighter art. The sprite is always `cell × --px` CSS pixels
 * (an integer scale) with pixelated rendering; inside a stage slot it hangs
 * off its manifest anchor so every fighter stands on the same floor line.
 * Falls back to idle, then to FighterPlaceholder when the image is missing
 * or fails to load. Motion is CSS-only (see app/styles/fight.css).
 */
export function FighterSprite({
  fighterId,
  name,
  pose,
  variant,
  facing,
  accent = "opponent",
}: FighterSpriteProps) {
  const drawnVariant = variantSprite(fighterId, variant);
  const entry = drawnVariant ?? resolveSprite(fighterId, pose);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(entry && failedSrc === entry.file);

  if (!entry || failed) {
    return (
      <FighterPlaceholder
        name={name}
        pose={pose}
        facing={facing}
        accent={accent}
      />
    );
  }

  // Opponents are drawn nearly frontal (ART_DIRECTION), so they are never
  // mirrored: flipping would swap asymmetric designs such as the twins' heads.
  return (
    <div
      className="fighter-sprite"
      data-pose={pose}
      data-facing={facing}
      data-fighter={fighterId}
      role="img"
      aria-label={`${name}, ${drawnVariant ? variant : pose} pose, facing ${facing}`}
      style={
        {
          "--cell": entry.cell,
          "--ax": entry.anchor.x,
          "--ay": entry.anchor.y,
        } as CSSProperties
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- pixel art needs crisp nearest-neighbour; next/image resampling softens clusters */}
      <img
        src={entry.file}
        alt=""
        width={entry.cell}
        height={entry.cell}
        draggable={false}
        className="fighter-sprite__img"
        style={{ imageRendering: "pixelated" }}
        onError={() => setFailedSrc(entry.file)}
      />
    </div>
  );
}
