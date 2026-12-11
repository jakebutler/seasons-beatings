/**
 * Mike Retry: a short, scrappy rookie. Cranberry gloves with retry arrows,
 * navy shorts, an ivory knitted scarf. Seen from behind at three-quarters,
 * turned towards the opponent on his right.
 */
import { FLOOR, M, RETRY_MARK, cell, type FighterArt } from "../lib/kit";
import { material, type Sprite } from "../lib/sprite";

const HAIR = material("mike-hair", "#8f4d31");
const SHORTS = material("mike-shorts", "#3a519a");
const KNIT = M.ivory;
const GLOVE = M.cranberry;
const SKIN = M.skin;

function boot(s: Sprite, x: number, w = 12) {
  s.slab(x, FLOOR - 7, w, 8, 3, GLOVE);
  s.rect(x + 1, FLOOR - 8, w - 2, 2, KNIT, { tone: 2 });
}

function glove(s: Sprite, cx: number, cy: number, r: number, mark = true) {
  s.part(() => {
    s.ball(cx, cy, r, r, GLOVE);
    s.ball(cx + r * 0.55, cy - r * 0.5, r * 0.45, r * 0.45, GLOVE);
  });
  if (mark) {
    s.stamp(cx - 3, cy - 2, RETRY_MARK, { "#": [KNIT, 3] });
  }
}

function scarfKnit(s: Sprite, x0: number, y0: number, x1: number, y1: number) {
  // Purl stitches: every other pixel drops a tone, offset per row.
  s.shift(
    (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && (x + y * 2) % 4 === 0,
    -1,
    KNIT,
  );
}

function rearLegs(s: Sprite, lx: number, nearFoot: number, farFoot: number) {
  s.limb(41 + lx, 77, nearFoot + 5, FLOOR - 6, 3.8, 3.2, SKIN);
  s.limb(51 + lx, 77, farFoot + 5, FLOOR - 6, 3.6, 3, SKIN);
  boot(s, nearFoot);
  boot(s, farFoot);
}

function rearTorso(s: Sprite, lx: number, ly: number) {
  // Back.
  s.slab(37 + lx, 56 + ly, 19, 17, 5, SKIN);
  s.shift((x, y) => x === 47 + lx && y >= 61 && y <= 68, -1, SKIN);

  // Shorts with an ivory waistband and a gold side stripe.
  s.slab(36 + lx, 69, 21, 11, 3, SHORTS);
  s.rect(37 + lx, 69, 19, 2, KNIT, { tone: 2, over: SHORTS, keepTone: false });
  s.rect(39 + lx, 71, 2, 8, M.gold, { over: SHORTS });
}

/** Head from behind: ears, then hair over the crown. */
function rearHead(s: Sprite, lx: number, ly: number) {
  const hx = 47 + lx * 1.5;
  const hy = 44 + ly;
  s.ball(hx + 10, hy + 2, 2.4, 3, SKIN);
  s.ball(hx, hy, 10.4, 9.8, SKIN);
  // A sliver of cheek and brow on the right: he is turned towards the ring.
  s.ball(hx + 8.5, hy + 4.5, 3, 3, SKIN, { contour: "none" });
  s.part(() => {
    s.ball(hx - 1.6, hy - 1.6, 10, 8.8, HAIR);
    s.poly(
      [
        [hx - 8, hy - 7],
        [hx - 5, hy - 14],
        [hx - 2, hy - 8],
      ],
      HAIR,
    );
    s.poly(
      [
        [hx - 3, hy - 8],
        [hx + 2, hy - 15],
        [hx + 4, hy - 7],
      ],
      HAIR,
    );
    s.poly(
      [
        [hx + 2, hy - 7],
        [hx + 8, hy - 12],
        [hx + 7, hy - 4],
      ],
      HAIR,
    );
  });
}

/** Scarf: a wrap at the neck and two tails down the back. */
function rearScarf(s: Sprite, lx: number, ly: number, flying: boolean) {
  const sway = flying ? -7 : 0;
  s.poly(
    [
      [40 + lx, 57],
      [45 + lx, 57],
      [44 + lx + sway, 70 + (flying ? -5 : 0)],
      [39 + lx + sway, 70 + (flying ? -6 : 0)],
    ],
    KNIT,
  );
  s.poly(
    [
      [37 + lx, 56],
      [41 + lx, 57],
      [36 + lx + sway, 66 + (flying ? -6 : 0)],
      [32 + lx + sway, 65 + (flying ? -7 : 0)],
    ],
    KNIT,
  );
  s.slab(37 + lx, 53 + ly, 19, 6, 3, KNIT);
  scarfKnit(s, 28, 52, 60, 72);
}

function rear(pose: "idle" | "punch"): Sprite {
  const s = cell();
  const punch = pose === "punch";
  const lx = punch ? 4 : 0;
  const ly = punch ? -1 : 0;

  // Far arm: towards the opponent, so it is drawn first.
  if (punch) {
    s.limb(56 + lx, 59, 68, 47, 3.6, 3.2, SKIN);
    s.slab(65, 43, 8, 5, 2, KNIT);
    glove(s, 76, 38, 9);
  } else {
    s.limb(55, 60, 61, 66, 3.4, 3.1, SKIN);
    s.limb(61, 66, 63, 61, 3.1, 3, SKIN);
    s.slab(59, 58, 9, 4, 2, KNIT);
    glove(s, 65, 52, 7.5);
  }

  rearLegs(s, lx, punch ? 29 : 33, punch ? 53 : 50);
  rearTorso(s, lx, ly);
  rearHead(s, lx, ly);
  rearScarf(s, lx, ly, punch);

  // Near arm and glove: closest to the camera.
  if (punch) {
    s.limb(40 + lx, 60, 36 + lx, 67, 3.8, 3.4, SKIN);
    s.limb(36 + lx, 67, 35 + lx, 62, 3.4, 3.2, SKIN);
    s.slab(30 + lx, 59, 9, 4, 2, KNIT);
    glove(s, 34 + lx, 53, 8);
  } else {
    s.limb(39, 60, 32, 68, 3.8, 3.4, SKIN);
    s.limb(32, 68, 30, 63, 3.4, 3.2, SKIN);
    s.slab(25, 60, 10, 4, 2, KNIT);
    glove(s, 29, 53, 8.5);
  }

  return s.finish();
}

/**
 * High guard: both gloves up beside his ears, elbows in, chin tucked. The
 * silhouette is the opposite of the idle stance, where the gloves ride at
 * chest height.
 */
function rearBlock(): Sprite {
  const s = cell();

  // Far arm: elbow out, forearm straight up, glove beside the far ear.
  s.limb(55, 61, 63, 63, 3.4, 3.2, SKIN);
  s.limb(63, 63, 64, 53, 3.2, 3, SKIN);
  s.slab(60, 48, 9, 4, 2, KNIT);
  glove(s, 65, 41, 8);

  rearLegs(s, -1, 30, 52);
  rearTorso(s, -1, 1);
  rearHead(s, -1, 2);
  rearScarf(s, -1, 1, false);

  // Near arm and glove, closest to the camera.
  s.limb(38, 61, 30, 64, 3.8, 3.4, SKIN);
  s.limb(30, 64, 30, 54, 3.4, 3.2, SKIN);
  s.slab(25, 49, 10, 4, 2, KNIT);
  glove(s, 30, 42, 8.5);

  return s.finish();
}

/**
 * Duck: knees bent, the whole upper body dropped and slipped to the left,
 * under a swing. The scarf tails are still on their way down.
 */
function rearDodge(): Sprite {
  const s = cell();
  const dx = -6;
  const dy = 9;

  // Far arm: glove tucked against the far cheek.
  s.limb(55 + dx, 60 + dy, 60 + dx, 65 + dy, 3.4, 3.1, SKIN);
  s.limb(60 + dx, 65 + dy, 62 + dx, 60 + dy, 3.1, 3, SKIN);
  s.slab(57 + dx, 57 + dy, 9, 4, 2, KNIT);
  glove(s, 63 + dx, 52 + dy, 7.5);

  // Legs: feet planted wide, knees taking the drop.
  s.limb(37, 84, 29, FLOOR - 6, 3.8, 3.4, SKIN);
  s.limb(48, 84, 58, FLOOR - 6, 3.6, 3.2, SKIN);
  boot(s, 22);
  boot(s, 53);

  // The idle torso and head, moved as one piece so the drawing stays his.
  const upper = cell();
  rearTorso(upper, 0, 0);
  rearHead(upper, -1, 1);
  s.blit(upper, dx, dy);

  // Scarf: the wrap, and two tails lifted up and to the right by the drop.
  s.poly(
    [
      [44 + dx, 57 + dy],
      [49 + dx, 58 + dy],
      [58 + dx, 46 + dy],
      [53 + dx, 44 + dy],
    ],
    KNIT,
  );
  s.poly(
    [
      [40 + dx, 56 + dy],
      [44 + dx, 57 + dy],
      [47 + dx, 42 + dy],
      [42 + dx, 41 + dy],
    ],
    KNIT,
    { behind: true },
  );
  s.slab(37 + dx, 53 + dy, 19, 6, 3, KNIT);
  scarfKnit(s, 28, 44, 62, 72);

  // Near arm and glove: up beside the near ear.
  s.limb(39 + dx, 60 + dy, 32 + dx, 67 + dy, 3.8, 3.4, SKIN);
  s.limb(32 + dx, 67 + dy, 30 + dx, 61 + dy, 3.4, 3.2, SKIN);
  s.slab(25 + dx, 58 + dy, 10, 4, 2, KNIT);
  glove(s, 29 + dx, 51 + dy, 8.5);

  return s.finish();
}

/**
 * Mike from behind with both arms thrown wide: the first hug frame.
 * Same body as the fight sprite, so the cut from the ring is seamless.
 */
export function mikeRearOpen(): Sprite {
  const s = cell();
  s.limb(40, 60, 27, 53, 3.6, 3.2, SKIN);
  s.limb(55, 60, 68, 53, 3.6, 3.2, SKIN);
  s.slab(21, 47, 5, 8, 2, KNIT);
  s.slab(69, 47, 5, 8, 2, KNIT);
  glove(s, 16, 48, 8);
  glove(s, 79, 48, 8);
  rearLegs(s, 0, 32, 51);
  rearTorso(s, 0, 0);
  rearHead(s, 0, 0);
  rearScarf(s, 0, 0, false);
  return s.finish();
}

/**
 * Mike from behind with his arms wrapped round someone bigger. Returned in
 * two layers so the other figure can be drawn between them: the gloves go
 * behind it, the arms and body in front.
 */
export function mikeRearWrap(): { gloves: Sprite; body: Sprite } {
  const gloves = cell();
  glove(gloves, 27, 53, 7.5, false);
  glove(gloves, 66, 53, 7.5, false);
  gloves.finish();

  const body = cell();
  body.limb(40, 60, 31, 55, 3.8, 3.4, SKIN);
  body.limb(55, 60, 63, 55, 3.8, 3.4, SKIN);
  rearLegs(body, 0, 34, 49);
  rearTorso(body, 0, 0);
  rearHead(body, 1, 0);
  rearScarf(body, 0, 0, false);
  body.finish();
  return { gloves, body };
}

function hug(): Sprite {
  // Front view, arms open, eyes shut in a grin. Used once the hug has landed.
  const s = cell();
  const face = material("mike-blush", "#d9796b");

  // Arms out wide behind the body.
  s.limb(40, 61, 27, 55, 3.6, 3.2, SKIN);
  s.limb(56, 61, 69, 55, 3.6, 3.2, SKIN);
  s.slab(21, 50, 5, 8, 2, KNIT);
  s.slab(70, 50, 5, 8, 2, KNIT);
  glove(s, 17, 50, 8, false);
  glove(s, 79, 50, 8, false);

  s.limb(43, 77, 40, FLOOR - 6, 3.8, 3.2, SKIN);
  s.limb(53, 77, 56, FLOOR - 6, 3.8, 3.2, SKIN);
  boot(s, 34);
  boot(s, 52);

  s.slab(38, 56, 20, 17, 5, SKIN);
  s.slab(37, 69, 22, 11, 3, SHORTS);
  s.rect(38, 69, 20, 2, KNIT, { tone: 2, over: SHORTS, keepTone: false });
  s.rect(54, 71, 2, 8, M.gold, { over: SHORTS });

  s.ball(37.5, 46, 2.4, 3, SKIN);
  s.ball(58.5, 46, 2.4, 3, SKIN);
  s.ball(48, 44, 10.4, 9.8, SKIN);
  s.part(() => {
    s.ball(48, 38, 10.4, 4.6, HAIR);
    s.poly(
      [
        [41, 37],
        [44, 30],
        [47, 36],
      ],
      HAIR,
    );
    s.poly(
      [
        [46, 36],
        [51, 29],
        [53, 37],
      ],
      HAIR,
    );
    s.poly(
      [
        [52, 37],
        [57, 32],
        [57, 39],
      ],
      HAIR,
    );
  });
  // Happy closed eyes, a grin and two warm cheeks.
  s.stamp(42, 44, [".##.", "#..#"], { "#": M.eye });
  s.stamp(50, 44, [".##.", "#..#"], { "#": M.eye });
  s.stamp(44, 48, ["#......#", ".#....#.", "..####.."], { "#": M.eye });
  s.stamp(46, 49, ["####"], { "#": M.white });
  s.px(40, 48, face).px(41, 48, face).px(54, 48, face).px(55, 48, face);

  s.poly(
    [
      [43, 58],
      [48, 58],
      [47, 69],
      [42, 69],
    ],
    KNIT,
  );
  s.slab(38, 53, 20, 6, 3, KNIT);
  scarfKnit(s, 36, 52, 60, 70);

  return s.finish();
}

export const mikeRetry: FighterArt = {
  id: "mike-retry",
  method:
    "Procedural pixel drawing: lit ellipsoids and capsules plus hand-placed pixels for the retry mark, hair and scarf knit.",
  poses: {
    idle: () => rear("idle"),
    punch: () => rear("punch"),
    block: rearBlock,
    dodge: rearDodge,
    hug,
  },
};
