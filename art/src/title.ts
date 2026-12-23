/**
 * Title key art: the gauntlet. Mike, from behind, faces S.A.N.T.A. with the
 * other eleven opponents waiting in the dark behind him. Everything is the
 * game's own sprites at 1:1, so the key art can never drift from the roster.
 */
import { ARENA_H, ARENA_W, drawComposite } from "./arenas";
import { CELL, FLOOR } from "./lib/kit";
import { Sprite, material } from "./lib/sprite";
import { mikeRetry } from "./fighters/mike-retry";
import { santa } from "./fighters/santa";
import { OPPONENTS } from "./roster";

export const TITLE_W = 384;
export const TITLE_H = 112;
const CROP = ARENA_H - TITLE_H;
const BACK_FLOOR = 106 - CROP;
const MIKE_FLOOR = 122 - CROP;

const SHADE = material("title-shade", [
  "#121a33",
  "#182446",
  "#20305c",
  "#2a3f73",
  "#36518c",
]);

/**
 * A fighter standing in the dark: every lit surface falls to navy, while the
 * rim light, outline and anything that glows (eyes, LEDs, cracks) stay.
 */
function inTheDark(src: Sprite): Sprite {
  const out = src.clone();
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      const m = src.matAt(x, y);
      if (!m || m.glow) continue;
      const i = y * src.w + x;
      out.m[i] = SHADE.id;
      out.t[i] = Math.max(0, src.t[i]! - 1);
    }
  }
  return out;
}

export function drawTitle(): Sprite {
  const s = new Sprite(TITLE_W, TITLE_H);
  s.blit(drawComposite("santa"), (TITLE_W - ARENA_W) / 2, -CROP);

  const waiting = OPPONENTS.filter((f) => f.id !== "santa");
  const left = waiting.slice(0, 5);
  const right = waiting.slice(5);
  const top = BACK_FLOOR - FLOOR;
  // Outermost first so the fighters nearest the champion overlap the rest.
  left.forEach((f, i) => s.blit(inTheDark(f.poses.idle!()), -18 + i * 27, top - (i % 2)));
  [...right].reverse().forEach((f, i) => {
    const k = right.length - 1 - i;
    s.blit(inTheDark(f.poses.idle!()), 204 + k * 24, top - (k % 2));
  });

  s.blit(santa.poses.idle!(), TITLE_W / 2 - CELL / 2 + 8, top);
  s.blit(mikeRetry.poses.idle!(), TITLE_W / 2 - CELL / 2 - 54, MIKE_FLOOR - FLOOR);
  return s;
}
