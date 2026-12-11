"use client";

import { useState, type CSSProperties } from "react";

type Props = {
  src: string;
  /** Logical size in sprite pixels. */
  width: number;
  height: number;
  /**
   * Integer scale, "px" to follow the shared --px stage scale, or the name
   * of another CSS custom property holding an integer (e.g. "--card-px").
   */
  scale?: number | "px" | `--${string}`;
  className?: string;
  style?: CSSProperties;
  alt?: string;
};

/**
 * A sprite at an integer scale with nearest-neighbour rendering. Renders
 * nothing if the file fails to load, so callers fall back cleanly.
 */
export function PixelSprite({
  src,
  width,
  height,
  scale = "px",
  className = "",
  style,
  alt = "",
}: Props) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const k =
    scale === "px"
      ? "var(--px)"
      : typeof scale === "string"
        ? `var(${scale})`
        : String(Math.max(1, Math.round(scale)));
  return (
    // eslint-disable-next-line @next/next/no-img-element -- pixel art needs nearest-neighbour scaling; next/image resamples
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      draggable={false}
      className={`pixelated block max-w-none select-none ${className}`}
      style={{
        width: `calc(${width}px * ${k})`,
        height: `calc(${height}px * ${k})`,
        ...style,
      }}
      onError={() => setFailed(true)}
    />
  );
}
