"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { hugFrames } from "@/src/ui/fightersManifest";

type Props = {
  /**
   * The hug event arrived while this page was open. Only then do the frames
   * play in order; a hug that was already in the feed is shown on its final
   * frame, like every other event from before the page loaded.
   */
  fresh: boolean;
  reducedMotion: boolean;
};

const FRAME_MS = 950;

/**
 * The three hug frames (open, embrace, mutual), drawn as one 128px slice of
 * the stage and laid over it 1:1, so the pair stand on the same floor.
 * Reduced motion: the final frame at once, no sequence.
 */
export function HugCinematic({ fresh, reducedMotion }: Props) {
  const frames = hugFrames();
  const last = frames.length - 1;
  const [step, setStep] = useState(0);
  const animate = fresh && !reducedMotion;

  useEffect(() => {
    if (!animate) return;
    const id = window.setInterval(() => {
      setStep((i) => Math.min(i + 1, last));
    }, FRAME_MS);
    return () => window.clearInterval(id);
  }, [animate, last]);

  const index = animate ? Math.min(step, last) : last;

  return (
    <div className="hug" data-frame={frames[index]?.id}>
      {frames.map((frame, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- pixel frames; next/image would resample them
        <img
          key={frame.id}
          src={frame.file}
          alt=""
          width={frame.cell}
          height={frame.cell}
          draggable={false}
          className="hug__frame"
          data-active={i === index}
          style={
            {
              "--cell": frame.cell,
              imageRendering: "pixelated",
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
