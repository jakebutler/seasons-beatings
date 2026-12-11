/**
 * The hug: three 128×128 frames of Mike and S.A.N.T.A. from the fight camera.
 * Mike is seen from behind, in front; S.A.N.T.A. faces us, behind and taller.
 *
 *   open     Mike throws his arms wide. S.A.N.T.A. is surprised.
 *   embrace  Mike hugs him round the belt. S.A.N.T.A.'s arms hang in the air.
 *   mutual   S.A.N.T.A. hugs back: arms round Mike's shoulders, head tipped
 *            down, visor and circuits gone warm gold, a small heart.
 *
 * Each figure is drawn in its own 96 cell with the same code as the fight
 * sprites, finished on its own so it keeps its outline, then layered in depth
 * order. Gold light and snow are added by the frontend, not baked in.
 */
import { FLOOR } from "./lib/kit";
import { Sprite, flat } from "./lib/sprite";
import { mikeRearOpen, mikeRearWrap } from "./fighters/mike-retry";
import {
  EYE_WARM,
  santaArm,
  santaBody,
  santaLegs,
} from "./fighters/santa";

export const HUG_SIZE = 128;
/** Feet rows inside the frame, matching the fight stage's depth offset. */
export const HUG_SANTA_FLOOR = 106;
export const HUG_MIKE_FLOOR = 122;

const SANTA_DX = 18;
const SANTA_DY = HUG_SANTA_FLOOR - FLOOR;
const MIKE_DY = HUG_MIKE_FLOOR - FLOOR;
/** Mike's spine sits at x = 46.5 in his cell; S.A.N.T.A.'s at 48. */
const MIKE_APART_DX = 0;
const MIKE_CLOSE_DX = SANTA_DX + 2;

type Pt = readonly [number, number];

function santaBehind(
  mood: "surprised" | "happy",
  left: readonly [Pt, Pt, Pt] | null,
  right: readonly [Pt, Pt, Pt] | null,
  o: { nod?: number; warm?: boolean } = {},
): Sprite {
  const s = new Sprite(96, 96);
  santaLegs(s);
  if (left) santaArm(s, left[0], left[1], left[2]);
  if (right) santaArm(s, right[0], right[1], right[2]);
  santaBody(s, mood, {
    nod: o.nod,
    circuit: o.warm ? EYE_WARM : undefined,
  });
  return s.finish();
}

function heart(): Sprite {
  const s = new Sprite(11, 10);
  const fill = flat("#f16b85");
  const hot = flat("#ffd9df");
  s.stamp(
    1,
    1,
    [".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."],
    { "#": fill },
  );
  s.px(2, 2, hot).px(3, 2, hot).px(2, 3, hot);
  return s.finish({ rim: false });
}

export function hugOpen(): Sprite {
  const c = new Sprite(HUG_SIZE, HUG_SIZE);
  const santa = santaBehind(
    "surprised",
    [
      [25, 47],
      [15, 56],
      [12, 45],
    ],
    [
      [71, 47],
      [81, 56],
      [84, 45],
    ],
  );
  c.blit(santa, SANTA_DX, SANTA_DY);
  c.blit(mikeRearOpen(), MIKE_APART_DX, MIKE_DY);
  return c;
}

export function hugEmbrace(): Sprite {
  const c = new Sprite(HUG_SIZE, HUG_SIZE);
  const mike = mikeRearWrap();
  const santa = santaBehind(
    "surprised",
    [
      [25, 47],
      [14, 43],
      [12, 30],
    ],
    [
      [71, 47],
      [82, 43],
      [84, 30],
    ],
  );
  c.blit(mike.gloves, MIKE_CLOSE_DX, MIKE_DY);
  c.blit(santa, SANTA_DX, SANTA_DY);
  c.blit(mike.body, MIKE_CLOSE_DX, MIKE_DY);
  return c;
}

export function hugMutual(): Sprite {
  const c = new Sprite(HUG_SIZE, HUG_SIZE);
  const mike = mikeRearWrap();
  const santa = santaBehind("happy", null, null, { nod: 3, warm: true });
  // His arms come round in front of Mike, gloves resting on Mike's shoulders.
  const arms = new Sprite(96, 96);
  santaArm(arms, [25, 48], [16, 61], [28, 72]);
  santaArm(arms, [71, 48], [80, 61], [68, 72]);
  arms.finish();

  c.blit(mike.gloves, MIKE_CLOSE_DX, MIKE_DY);
  c.blit(santa, SANTA_DX, SANTA_DY);
  c.blit(mike.body, MIKE_CLOSE_DX, MIKE_DY);
  c.blit(arms, SANTA_DX, SANTA_DY);
  c.blit(heart(), 88, 50);
  return c;
}
