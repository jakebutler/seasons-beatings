"use client";

import { useState, type CSSProperties } from "react";
import type { DossierLoop } from "@/src/ui/dossier";

type Props = {
  loop: DossierLoop;
  /** CSS custom property holding the integer pixel scale. */
  scale: `--${string}`;
  /**
   * Play without waiting for hover or focus (the open dossier, where a touch
   * screen has no hover). Cards leave this off and let CSS start the loop.
   */
  playing?: boolean;
  className?: string;
};

/**
 * A fighter's two-frame loop: the idle stance and one signature drawing,
 * stacked in the same cell and swapped by CSS in whole-pixel steps. Both
 * frames are in the document from the start, so the swap never waits on the
 * network. Decorative: the caller names the fighter in text.
 */
export function FighterLoop({ loop, scale, playing = false, className = "" }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  const { idle, move } = loop;
  if (!idle || failed === idle.file) return null;
  const moveOk = move && failed !== move.file ? move : null;
  const frame = (file: string, kind: "idle" | "move") => (
    // eslint-disable-next-line @next/next/no-img-element -- pixel art needs nearest-neighbour scaling; next/image resamples
    <img
      key={kind}
      src={file}
      alt=""
      width={idle.cell}
      height={idle.cell}
      draggable={false}
      decoding="sync"
      className={`fighter-loop__frame fighter-loop__frame--${kind}`}
      onError={() => setFailed(file)}
    />
  );
  return (
    <span
      className={`fighter-loop pixelated ${className}`}
      data-tempo={loop.tempo}
      data-move={moveOk ? "drawn" : "none"}
      data-playing={playing ? "true" : undefined}
      style={{ "--cell": idle.cell, "--s": `var(${scale})` } as CSSProperties}
      aria-hidden
    >
      <span className="fighter-loop__bob">
        {frame(idle.file, "idle")}
        {moveOk ? frame(moveOk.file, "move") : null}
      </span>
    </span>
  );
}
