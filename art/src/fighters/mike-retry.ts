/**
 * Mike Retry: a short, scrappy rookie who boxes in his winter woollies. A
 * cranberry bobble hat with a big pom, a cream cable-knit jumper, a cranberry
 * scarf whose striped tails hang down his back, cranberry mittens with the
 * retry arrow on each, and blue Fair Isle knit trunks. Seen from behind at
 * three-quarters, turned towards the opponent on his right.
 *
 * The pom, the hat brim and the scarf tails are the silhouette: no bare
 * shoulders, no hair on show beyond a ginger tuft at the nape.
 */
import { ART_REVISED, cell, type FighterArt, FLOOR, M, RETRY_MARK } from "../lib/kit";
import { material, type Pt, type Sprite } from "../lib/sprite";

const HAIR = material("mike-hair", "#c8683a");
const TRUNKS = material("mike-trunks", "#3f5fae");
const HAT = TRUNKS;
const KNIT = M.ivory;
const WOOL = M.cranberry;
const SKIN = M.skin;
const DOT = M.gold;

// ------------------------------------------------------------------ pieces

function boot(s: Sprite, x: number, w = 12) {
  s.slab(x, FLOOR - 7, w, 8, 3, WOOL);
  // Sock top, ribbed.
  s.rect(x + 1, FLOOR - 8, w - 2, 2, KNIT, { tone: 2 });
  s.shift((px, py) => py >= FLOOR - 8 && py <= FLOOR - 7 && px > x && px < x + w - 1 && px % 2 === 0, -1, KNIT);
}

/**
 * A mitten, not a boxing glove: a tall rounded paddle with the thumb out to
 * one side, low down. `thumb` is the side the thumb is on.
 */
function mitten(s: Sprite, cx: number, cy: number, r: number, thumb: -1 | 1, mark = true) {
  s.part(() => {
    s.slab(cx - r, cy - r - 1, 2 * r, 2 * r + 2, r * 0.78, WOOL);
    s.ball(cx + thumb * r * 0.98, cy + r * 0.3, r * 0.46, r * 0.52, WOOL);
  });
  if (mark) s.stamp(cx - 3, cy - 3, RETRY_MARK, { "#": [KNIT, 3] });
}

/** A ribbed sleeve cuff where the jumper meets the mitten. */
function cuff(s: Sprite, x: number, y: number, w: number, h: number) {
  s.slab(x, y, w, h, 2, KNIT);
  const across = w >= h;
  s.shift(
    (px, py) =>
      px >= x && px < x + w && py >= y && py < y + h && (across ? px : py) % 2 === 0,
    -1,
    KNIT,
  );
}

/** A jumper sleeve: one capsule of cream knit. */
function sleeve(s: Sprite, x0: number, y0: number, x1: number, y1: number, r0 = 3.9, r1 = 3.5) {
  s.limb(x0, y0, x1, y1, r0, r1, KNIT);
}

function rearLegs(s: Sprite, lx: number, nearFoot: number, farFoot: number) {
  s.limb(41 + lx, 77, nearFoot + 5, FLOOR - 6, 3.8, 3.2, SKIN);
  s.limb(51 + lx, 77, farFoot + 5, FLOOR - 6, 3.6, 3, SKIN);
  boot(s, nearFoot);
  boot(s, farFoot);
}

/** Fair Isle on the trunks: a zigzag, a row of gold dots, a zigzag. */
function fairIsle(s: Sprite, x0: number, x1: number, y: number) {
  const inRow = (px: number) => px >= x0 && px <= x1;
  s.recolor(TRUNKS, KNIT, (px, py) => inRow(px) && py === y && (px - x0) % 4 === 0);
  s.recolor(TRUNKS, KNIT, (px, py) => inRow(px) && py === y + 1 && (px - x0) % 2 === 1);
  for (let px = x0 + 2; px <= x1; px += 4) {
    if (s.matAt(px, y + 3) === TRUNKS) s.px(px, y + 3, DOT, 2);
  }
  s.recolor(TRUNKS, KNIT, (px, py) => inRow(px) && py === y + 5 && (px - x0) % 2 === 1);
  s.recolor(TRUNKS, KNIT, (px, py) => inRow(px) && py === y + 6 && (px - x0) % 4 === 2);
}

/** Trunks, then the jumper over them, from behind. */
function rearTorso(s: Sprite, lx: number, ly: number) {
  s.slab(36 + lx, 70, 21, 10, 3, TRUNKS);
  fairIsle(s, 36 + lx, 57 + lx, 73);

  // Jumper back: a little wider than the boy inside it, ribbed at the hem.
  s.slab(36 + lx, 55 + ly, 21, 18, 5, KNIT);
  // Cable columns down the back.
  s.shift(
    (x, y) => y >= 60 + ly && y <= 69 && (x - lx) % 5 === 2 && y % 2 === 0,
    -1,
    KNIT,
  );
  // Hem rib.
  s.shift((x, y) => y >= 71 && y <= 72 && x >= 36 + lx && x <= 57 + lx && x % 2 === 0, -1, KNIT);
}

/**
 * Head from behind: a ginger tuft at the nape, the far ear, then the bobble
 * hat. `lag` slides the pom sideways when the head has just moved.
 */
function rearHead(s: Sprite, lx: number, ly: number, lag = 0) {
  const hx = 47 + lx * 1.5;
  const hy = 44 + ly;
  s.ball(hx, hy, 10.4, 9.8, SKIN);
  // A sliver of cheek on the right: he is turned towards the ring.
  s.ball(hx + 8.5, hy + 5.5, 3, 3, SKIN, { contour: "none" });
  s.ball(hx + 9.8, hy + 6, 2.2, 2.8, SKIN);
  s.ball(hx - 2.5, hy + 6.4, 7.6, 3.8, HAIR);
  bobbleHat(s, hx, hy, lag);
}

function bobbleHat(s: Sprite, hx: number, hy: number, lag = 0) {
  // The crown is the trunks' blue knit, so the hat never merges with the
  // cranberry mittens that ride beside it.
  s.ball(hx - 0.5, hy - 3.5, 11, 8.8, HAT);
  // The same Fair Isle as the trunks: a zigzag over a row of gold dots.
  const row = Math.round(hy - 7);
  const on = (x: number) => Math.abs(x - hx) < 12;
  s.recolor(HAT, KNIT, (x, y) => on(x) && y === row && x % 4 === 0);
  s.recolor(HAT, KNIT, (x, y) => on(x) && y === row + 1 && x % 2 === 1);
  for (let x = Math.round(hx - 10); x <= hx + 10; x++) {
    if (x % 4 === 2 && s.matAt(x, row + 3) === HAT) s.px(x, row + 3, DOT, 2);
  }
  // Turned-up brim, ribbed.
  const bx = Math.round(hx - 12);
  const by = Math.round(hy + 1);
  s.slab(bx, by, 24, 4, 2, KNIT);
  s.shift((x, y) => y >= by && y < by + 4 && x >= bx && x < bx + 24 && x % 2 === 0, -1, KNIT);
  // The pom: big, and never quite centred.
  const px = hx - 2.5 + lag;
  const py = hy - 13.4;
  s.ball(px, py, 4.8, 4.6, KNIT);
  s.shift((x, y) => (x - px) ** 2 + (y - py) ** 2 < 30 && (x * 3 + y * 5) % 7 === 0, -1, KNIT);
}

/** Purl stitches: every fourth pixel drops a tone, offset per row. */
function purl(s: Sprite, x0: number, y0: number, x1: number, y1: number) {
  s.shift(
    (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && (x + y * 2) % 4 === 0,
    -1,
    WOOL,
  );
}

/**
 * One scarf tail: a strip `w` wide along the line from `from` to `to`, with a
 * gold stripe just short of the end so it reads as a tail and not a strap.
 */
function tail(s: Sprite, from: Pt, to: Pt, w: number) {
  const vx = to[0] - from[0];
  const vy = to[1] - from[1];
  const len = Math.hypot(vx, vy) || 1;
  const nx = (-vy / len) * (w / 2);
  const ny = (vx / len) * (w / 2);
  const before = s.clone();
  s.poly(
    [
      [from[0] + nx, from[1] + ny],
      [from[0] - nx, from[1] - ny],
      [to[0] - nx, to[1] - ny],
      [to[0] + nx, to[1] + ny],
    ],
    WOOL,
  );
  // Distance from the end, measured along the tail.
  const fromEnd = (x: number, y: number) =>
    len - ((x + 0.5 - from[0]) * vx + (y + 0.5 - from[1]) * vy) / len;
  s.recolor(WOOL, DOT, (x, y) => {
    if (before.matAt(x, y) === WOOL) return false;
    const d = fromEnd(x, y);
    return d >= 2.2 && d < 4;
  });
}

/** Scarf from behind: the wrap at the neck and two tails splayed down the back. */
function rearScarf(s: Sprite, lx: number, ly: number, flying: boolean) {
  // Thrown left by a punch, far enough for one tail to clear the near elbow.
  const sway = flying ? -13 : 0;
  const lift = flying ? -4 : 0;
  tail(s, [44 + lx, 57 + ly], [40.5 + lx + sway, 74 + lift], 4.6);
  tail(s, [49 + lx, 57 + ly], [52 + lx + sway * 0.8, 72 + lift], 4.6);
  s.slab(37 + lx, 53 + ly, 19, 6, 3, WOOL);
  purl(s, 20, 50, 62, 80);
}

// ------------------------------------------------------------------- poses

function rear(pose: "idle" | "punch"): Sprite {
  const s = cell();
  const punch = pose === "punch";
  const lx = punch ? 4 : 0;
  const ly = punch ? -1 : 0;

  // Far arm: towards the opponent, so it is drawn first.
  if (punch) {
    sleeve(s, 56 + lx, 59, 68, 47);
    cuff(s, 65, 43, 8, 5);
    mitten(s, 76, 37, 9, 1);
  } else {
    sleeve(s, 55, 60, 61, 66, 3.6, 3.3);
    sleeve(s, 61, 66, 63, 61, 3.3, 3.2);
    cuff(s, 59, 58, 9, 4);
    mitten(s, 65, 51, 7.5, 1);
  }

  rearLegs(s, lx, punch ? 29 : 33, punch ? 53 : 50);
  rearTorso(s, lx, ly);
  rearHead(s, lx, ly, punch ? -2 : 0);
  rearScarf(s, lx, ly, punch);

  // Near arm and mitten: closest to the camera.
  if (punch) {
    sleeve(s, 40 + lx, 60, 36 + lx, 67);
    sleeve(s, 36 + lx, 67, 35 + lx, 62, 3.5, 3.3);
    cuff(s, 30 + lx, 59, 9, 4);
    mitten(s, 34 + lx, 52, 8, -1);
  } else {
    sleeve(s, 39, 60, 32, 68);
    sleeve(s, 32, 68, 30, 63, 3.5, 3.3);
    cuff(s, 25, 60, 10, 4);
    mitten(s, 29, 52, 8.5, -1);
  }

  return s.finish();
}

/**
 * High guard: both mittens up beside the hat, elbows in, chin tucked. The
 * silhouette is the opposite of the idle stance, where the mittens ride at
 * chest height. The feet are the idle's feet, so the two frames register.
 */
function rearBlock(): Sprite {
  const s = cell();

  // Far arm: elbow out, forearm straight up, mitten beside the far ear.
  sleeve(s, 55, 61, 63, 63, 3.6, 3.3);
  sleeve(s, 63, 63, 64, 53, 3.3, 3.1);
  cuff(s, 60, 48, 9, 4);
  mitten(s, 65, 40, 8, 1);

  rearLegs(s, 0, 33, 50);
  rearTorso(s, 0, 1);
  rearHead(s, -1, 2);
  rearScarf(s, 0, 1, false);

  // Near arm and mitten, closest to the camera.
  sleeve(s, 38, 61, 30, 64);
  sleeve(s, 30, 64, 30, 54, 3.5, 3.3);
  cuff(s, 25, 49, 10, 4);
  mitten(s, 30, 41, 8.5, -1);

  return s.finish();
}

/**
 * Sidestep: the far foot stays where the idle left it, the near foot has
 * stepped out wide, and the whole upper body has gone with it. The head is a
 * full head-width left of the centre line and barely lower; the pom and the
 * scarf tails are still where he was.
 */
function rearDodge(): Sprite {
  const s = cell();
  const dx = -12;
  const dy = 2;

  // Far arm: mitten tucked up against the far cheek.
  sleeve(s, 55 + dx, 60 + dy, 60 + dx, 63 + dy, 3.6, 3.3);
  sleeve(s, 60 + dx, 63 + dy, 62 + dx, 57 + dy, 3.3, 3.2);
  cuff(s, 58 + dx, 53 + dy, 9, 4);
  mitten(s, 64 + dx, 46 + dy, 7.5, 1);

  // Legs: the far leg is a long straight line back to the planted foot, the
  // near leg is bent under him.
  s.limb(52 + dx, 78 + dy, 55, FLOOR - 6, 3.6, 3, SKIN);
  s.limb(40 + dx, 78 + dy, 22, FLOOR - 6, 3.8, 3.2, SKIN);
  boot(s, 17);
  boot(s, 50);

  // The idle torso and head, moved as one piece so the drawing stays his.
  const upper = cell();
  rearTorso(upper, 0, 0);
  rearHead(upper, -1, 0, 3);
  s.blit(upper, dx, dy);

  // Scarf: the wrap, and both tails streaming out to the right, where he
  // was standing a moment ago.
  tail(s, [46 + dx, 56 + dy], [68 + dx, 61 + dy], 4.6);
  tail(s, [45 + dx, 58 + dy], [63 + dx, 69 + dy], 4.6);
  s.slab(37 + dx, 53 + dy, 19, 6, 3, WOOL);
  purl(s, 20, 44, 70, 76);

  // Near arm and mitten: up beside the near ear.
  sleeve(s, 39 + dx, 60 + dy, 32 + dx, 67 + dy);
  sleeve(s, 32 + dx, 67 + dy, 30 + dx, 61 + dy, 3.5, 3.3);
  cuff(s, 25 + dx, 58 + dy, 10, 4);
  mitten(s, 29 + dx, 50 + dy, 8.5, -1);

  return s.finish();
}

/**
 * Mike from behind with both arms thrown wide: the first hug frame.
 * Same body as the fight sprite, so the cut from the ring is seamless.
 */
export function mikeRearOpen(): Sprite {
  const s = cell();
  sleeve(s, 40, 60, 27, 53);
  sleeve(s, 55, 60, 68, 53);
  cuff(s, 21, 47, 5, 8);
  cuff(s, 69, 47, 5, 8);
  mitten(s, 15, 48, 7.5, -1);
  mitten(s, 80, 48, 7.5, 1);
  rearLegs(s, 0, 32, 51);
  rearTorso(s, 0, 0);
  rearHead(s, 0, 0);
  rearScarf(s, 0, 0, false);
  return s.finish();
}

/**
 * Mike from behind with his arms wrapped round someone bigger. Returned in
 * two layers so the other figure can be drawn between them: the mittens go
 * behind it, the arms and body in front.
 */
export function mikeRearWrap(): { gloves: Sprite; body: Sprite } {
  const gloves = cell();
  mitten(gloves, 27, 53, 7.5, -1, false);
  mitten(gloves, 66, 53, 7.5, 1, false);
  gloves.finish();

  const body = cell();
  sleeve(body, 40, 60, 31, 55, 4, 3.6);
  sleeve(body, 55, 60, 63, 55, 4, 3.6);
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
  sleeve(s, 40, 61, 27, 55);
  sleeve(s, 56, 61, 69, 55);
  cuff(s, 21, 50, 5, 8);
  cuff(s, 70, 50, 5, 8);
  mitten(s, 16, 50, 7.5, -1, false);
  mitten(s, 80, 50, 7.5, 1, false);

  s.limb(43, 77, 40, FLOOR - 6, 3.8, 3.2, SKIN);
  s.limb(53, 77, 56, FLOOR - 6, 3.8, 3.2, SKIN);
  boot(s, 34);
  boot(s, 52);

  // Trunks, then the jumper front with the retry arrow knitted into it.
  s.slab(37, 70, 22, 10, 3, TRUNKS);
  fairIsle(s, 37, 58, 73);
  s.slab(37, 55, 22, 18, 5, KNIT);
  s.shift((x, y) => y >= 60 && y <= 69 && x % 5 === 2 && y % 2 === 0, -1, KNIT);
  s.shift((x, y) => y >= 71 && y <= 72 && x >= 37 && x <= 58 && x % 2 === 0, -1, KNIT);
  s.stamp(47, 62, RETRY_MARK, { "#": [WOOL, 2] }, { over: KNIT });

  // Head: ears, face, a ginger fringe, then the hat.
  s.ball(37.5, 47, 2.4, 3, SKIN);
  s.ball(58.5, 47, 2.4, 3, SKIN);
  s.ball(48, 44, 10.4, 9.8, SKIN);
  s.part(() => {
    s.ball(48, 41.5, 9.6, 3.4, HAIR);
    s.ball(42, 43.5, 2.6, 2.2, HAIR);
    s.ball(53.5, 43.2, 2.4, 2, HAIR);
  });
  bobbleHat(s, 48.5, 39, 1.5);
  // Happy closed eyes, a grin and two warm cheeks.
  s.stamp(42, 46, [".##.", "#..#"], { "#": M.eye });
  s.stamp(50, 46, [".##.", "#..#"], { "#": M.eye });
  s.stamp(44, 49, ["#......#", ".#....#.", "..####.."], { "#": M.eye });
  s.stamp(46, 50, ["####"], { "#": M.white });
  s.px(40, 49, face).px(41, 49, face).px(54, 49, face).px(55, 49, face);

  // Scarf: the wrap, and one tail down the front, clear of the arrow.
  tail(s, [41.5, 58], [40.5, 72], 4.6);
  s.slab(38, 53, 20, 6, 3, WOOL);
  purl(s, 30, 52, 60, 74);

  return s.finish();
}

export const mikeRetry: FighterArt = {
  id: "mike-retry",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: lit ellipsoids, capsules and slabs for the body and knitwear, patterns recoloured in place so they keep the wool's shading, hand-placed pixels for the retry mark and face.",
  poses: {
    idle: () => rear("idle"),
    punch: () => rear("punch"),
    block: rearBlock,
    dodge: rearDodge,
    hug,
  },
};
