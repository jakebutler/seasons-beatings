"use client";

import type { CSSProperties } from "react";
import { anchorPlacement } from "@/src/ui/fightCard";
import {
  MIKE_ID,
  arenaBackground,
  resolveSprite,
  titleArt,
} from "@/src/ui/fightersManifest";
import { PixelSprite } from "./PixelSprite";

/** Floor rows in arena pixels (same as the fight stage). */
const ARENA_HEIGHT = 128;
const OPPONENT_FLOOR = 106;
const MIKE_FLOOR = 122;
/** The hero shows the bottom 112 rows of the arena. */
const STAGE_HEIGHT = 112;
const CROP = ARENA_HEIGHT - STAGE_HEIGHT;

const LABEL =
  "Mike Retry, seen from behind, squares up to S.A.N.T.A. in the North Pole Runtime";

/**
 * Title hero. Uses the key art when the manifest has it; otherwise builds the
 * same scene from the arena and two idle sprites, at the shared pixel scale.
 */
export function HeroStage() {
  const art = titleArt();
  if (art) {
    return (
      <div className="hero-frame" role="img" aria-label={LABEL}>
        <div className="hero-art">
          <PixelSprite src={art.file} width={art.width} height={art.height} />
        </div>
      </div>
    );
  }

  const arena = arenaBackground();
  const mike = resolveSprite(MIKE_ID, "idle");
  const santa = resolveSprite("santa", "idle");
  if (!arena && !mike && !santa) return null;

  const place = (
    sprite: NonNullable<typeof mike>,
    floor: number,
    left: string,
  ): CSSProperties => {
    const p = anchorPlacement(sprite, floor - CROP, STAGE_HEIGHT);
    return {
      position: "absolute",
      left,
      marginLeft: `calc(${p.marginLeft}px * var(--px))`,
      bottom: `calc(${p.bottom}px * var(--px))`,
    };
  };

  return (
    <div className="hero-frame" role="img" aria-label={LABEL}>
      <div
        className="hero-stage pixelated"
        style={
          {
            "--stage-h": STAGE_HEIGHT,
            ...(arena
              ? {
                  backgroundImage: `url(${arena.file})`,
                  "--arena-w": arena.width,
                  "--arena-h": arena.height,
                }
              : {}),
          } as CSSProperties
        }
      >
        {santa ? (
          <>
            <span
              className="hero-shadow"
              style={{
                left: "65%",
                bottom: `calc(${ARENA_HEIGHT - OPPONENT_FLOOR - 3}px * var(--px))`,
                width: "calc(54px * var(--px))",
              }}
              aria-hidden
            />
            <PixelSprite
              src={santa.file}
              width={santa.cell}
              height={santa.cell}
              style={place(santa, OPPONENT_FLOOR, "65%")}
            />
          </>
        ) : null}
        {mike ? (
          <>
            <span
              className="hero-shadow"
              style={{
                left: "31%",
                bottom: `calc(${ARENA_HEIGHT - MIKE_FLOOR - 3}px * var(--px))`,
                width: "calc(40px * var(--px))",
              }}
              aria-hidden
            />
            <PixelSprite
              src={mike.file}
              width={mike.cell}
              height={mike.cell}
              style={place(mike, MIKE_FLOOR, "31%")}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
