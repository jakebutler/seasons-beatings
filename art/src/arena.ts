/**
 * The North Pole Runtime: a frozen server palace with a boxing ring on the
 * machine-room floor. Deliberately low in contrast so fighters read in front
 * of it. 384×128 logical pixels; the stage crops it from the centre.
 */
import { PAL } from "./lib/color";
import { Sprite, flat, material } from "./lib/sprite";

export const ARENA_W = 384;
export const ARENA_H = 128;
/** The ring floor starts on this row. */
export const HORIZON = 84;

const WALL = material("arena-wall", ["#0a0d1c", "#0e1426", "#131b31", "#19243d", "#212f4c"]);
const RACK = material("arena-rack", ["#0b1022", "#11182d", "#19233c", "#22314c", "#2f4365"]);
const ICE = material("arena-ice", ["#16233f", "#22395f", "#335684", "#527fab", "#8dbbd9"]);
const FLOOR_MAT = material("arena-floor", ["#111930", "#18233e", "#203152", "#2a4068", "#375480"]);
const ROPE = material("arena-rope", ["#2b1020", "#4a1a2c", "#70263a", "#963045", "#c05060"]);
const GLASS = material("arena-glass", ["#0b1b2b", "#0f2c3a", "#164750", "#226c6c", "#3aa3a0"]);
const BRASS = material("arena-brass", ["#3a2a1c", "#6b4a26", "#a9792f", "#d9a84a", "#f5c66a"]);

const LEDS = [PAL.cyan, PAL.success, PAL.retry, PAL.failure].map((c) => flat(c));
const BULBS = [PAL.cranberry, PAL.gold, "#3aa37f", PAL.cyan].map((c) => flat(c));
const BULB_GLINT = flat("#fff6e0");
const WIRE = flat("#1d4a3c");
const LAMP_GLOW = flat("#ffe3ae");
const LAMP_HOT = flat("#fff6e0");

/**
 * The key lamp hangs here. The fight stage only shows the middle of the arena
 * (221 pixels on a desktop, 171 on a phone), so the lamp sits inside both
 * crops, upper left of the ring, where the roster's key light comes from.
 */
export const LAMP_X = 128;
const LAMP_TOP = 6;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (x: number, y: number, amount: number) =>
  BAYER[y & 3]![x & 3]! / 16 < amount;

/** Deterministic hash so the "random" LEDs never change between builds. */
function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rack(s: Sprite, x: number, top: number, w: number) {
  const h = HORIZON - top;
  s.rect(x, top, w, h, RACK, { tone: 2 });
  s.rect(x, top, 1, h, RACK, { tone: 3 });
  s.rect(x + w - 1, top, 1, h, RACK, { tone: 0 });
  for (let y = top + 3; y < HORIZON - 2; y += 6) {
    s.rect(x + 2, y, w - 4, 4, RACK, { tone: 1 });
    s.rect(x + 2, y + 4, w - 4, 1, RACK, { tone: 0 });
    // Drive bays and status lights.
    for (let lx = x + 3; lx < x + w - 3; lx += 2) {
      const r = hash(lx, y);
      if (r < 0.2) s.px(lx, y + 1, LEDS[Math.floor(hash(lx + 7, y) * LEDS.length)]!);
      else if (r < 0.5) s.px(lx, y + 2, RACK, 3);
    }
  }
  // Frost cap and a couple of icicles.
  s.rect(x - 1, top - 2, w + 2, 3, ICE, { tone: 2 });
  s.rect(x, top - 3, w - 3, 1, ICE, { tone: 3 });
  for (let ix = x + 2; ix < x + w - 1; ix += 5) {
    const len = 2 + Math.floor(hash(ix, top) * 5);
    s.rect(ix, top + 1, 1, len, ICE, { tone: 2 });
    s.px(ix, top + len, ICE, 3);
  }
}

function pillar(s: Sprite, x: number) {
  s.rect(x, 6, 12, HORIZON - 6, ICE, { tone: 1 });
  s.rect(x + 1, 6, 3, HORIZON - 6, ICE, { tone: 2 });
  s.rect(x + 2, 6, 1, HORIZON - 6, ICE, { tone: 3 });
  s.rect(x + 10, 6, 2, HORIZON - 6, ICE, { tone: 0 });
  s.rect(x - 2, HORIZON - 5, 16, 5, ICE, { tone: 1 });
  s.rect(x - 2, HORIZON - 5, 16, 1, ICE, { tone: 2 });
  s.rect(x - 2, 6, 16, 4, ICE, { tone: 1 });
}

function roseWindow(s: Sprite, cx: number, cy: number, r: number) {
  s.ball(cx, cy, r + 4, r + 4, ICE, { tone: 1, contour: "none" });
  s.ball(cx, cy, r + 2, r + 2, ICE, { tone: 0, contour: "none" });
  // Aurora behind the glass: banded, wavering.
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const band = Math.sin(x / 9 + 1.2) * 6 + Math.sin(x / 4) * 2;
      const v = (y - (cy - r) + band) / (2 * r);
      let tone = v < 0.25 ? 1 : v < 0.42 ? 3 : v < 0.55 ? 2 : v < 0.7 ? 1 : 0;
      if (tone === 3 && dither(x, y, 0.3)) tone = 4;
      if (tone === 1 && v < 0.25 && dither(x, y, 0.25)) tone = 0;
      s.px(x, y, GLASS, tone);
    }
  }
  // Stars.
  for (let i = 0; i < 9; i++) {
    const a = hash(i, 91) * Math.PI * 2;
    const d = hash(i, 17) * (r - 4);
    const x = Math.round(cx + Math.cos(a) * d);
    const y = Math.round(cy - Math.abs(Math.sin(a) * d) * 0.9 - 2);
    if (s.matAt(x, y) === GLASS) s.px(x, y, ICE, 4);
  }
  // Tracery: one mullion and one transom, three pixels wide and dead straight,
  // so they read as stone bars. Anything thinner or off-axis reads as a crack.
  const bar = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (s.matAt(x, y) !== GLASS) continue;
        // Lit on the left and top faces, shadowed on the right and bottom.
        const lit = w < h ? x === x0 : y === y0;
        const dark = w < h ? x === x0 + w - 1 : y === y0 + h - 1;
        s.px(x, y, ICE, lit ? 2 : dark ? 0 : 1);
      }
    }
  };
  bar(cx - 1, Math.floor(cy - r), 3, 2 * r);
  bar(Math.floor(cx - r), cy - 1, 2 * r, 3);
  // The boss where they cross: a small snowflake-gear hub.
  s.ball(cx + 0.5, cy + 0.5, 6, 6, ICE, { tone: 0, contour: "none" });
  s.ball(cx + 0.5, cy + 0.5, 5, 5, ICE, { tone: 1, contour: "none" });
  s.ball(cx + 0.5, cy + 0.5, 2.5, 2.5, ICE, { tone: 3, contour: "none" });
  s.px(cx - 1, cy - 1, ICE, 4);
  s.arc(cx, cy, r + 1, 0, 360, ICE, 2);
  s.arc(cx, cy, r + 1, 180, 290, ICE, 3);
}

/**
 * One swag of lights: a visible wire and four bulbs, each three pixels wide
 * and four tall with a glint, so every bulb is a shape and not a speck.
 */
function garland(s: Sprite, x0: number, x1: number, y: number, sag: number) {
  const n = x1 - x0;
  const at = (i: number) => Math.round(y + Math.sin((i / n) * Math.PI) * sag);
  for (let i = 0; i <= n; i++) s.px(x0 + i, at(i), WIRE);
  for (let i = 8; i < n; i += 16) {
    const x = x0 + i;
    // The lamp hangs where two swags meet; no bulb is drawn behind its shade.
    if (Math.abs(x - LAMP_X) < 20) continue;
    const b = BULBS[Math.floor(x / 16) % BULBS.length]!;
    const top = at(i) + 1;
    s.px(x, top, WIRE);
    s.px(x, top + 1, b);
    s.rect(x - 1, top + 2, 3, 2, b);
    s.px(x, top + 4, b);
    s.px(x - 1, top + 2, BULB_GLINT);
  }
}

/** A wide brass pendant with a hot bulb under it and its light on the wall. */
function lamp(s: Sprite) {
  const x = LAMP_X;
  const y = LAMP_TOP;
  // The pool it throws on the racks and wall below, widening as it falls.
  s.shift(
    (px, py) => {
      const d = py - (y + 15);
      if (d < 0 || py >= HORIZON) return false;
      if (Math.abs(px + 0.5 - x) > 15 + d * 0.5) return false;
      return dither(px, py, 0.8 - d / 80);
    },
    1,
    [WALL, RACK],
  );
  // Cable and cap.
  s.rect(x - 1, y, 2, 4, RACK, { tone: 0 });
  s.rect(x - 4, y + 3, 8, 2, BRASS, { tone: 1 });
  // Shade: lit on the left slope, dark on the right, a bright lip.
  const shade = [
    [x - 6, y + 5],
    [x + 6, y + 5],
    [x + 16, y + 13],
    [x - 16, y + 13],
  ] as const;
  s.poly(shade, BRASS, { shade: "flat", tone: 2, contour: "none" });
  s.shift((px, py) => py >= y + 5 && py < y + 13 && px < x - 2 - (py - y - 5) * 0.4, 1, BRASS);
  s.shift((px, py) => py >= y + 5 && py < y + 13 && px > x + 3 + (py - y - 5) * 0.5, -1, BRASS);
  s.line(x - 7, y + 5, x - 16, y + 12, BRASS, 4);
  s.rect(x - 17, y + 13, 34, 2, BRASS, { tone: 3 });
  s.rect(x + 6, y + 13, 11, 2, BRASS, { tone: 1 });
  s.rect(x - 17, y + 13, 8, 1, BRASS, { tone: 4 });
  // The bulb, showing under the lip.
  s.rect(x - 11, y + 15, 22, 1, LAMP_GLOW);
  s.rect(x - 8, y + 15, 16, 1, LAMP_HOT);
  s.rect(x - 7, y + 16, 14, 1, LAMP_GLOW);
  s.rect(x - 4, y + 16, 8, 1, LAMP_HOT);
  s.rect(x - 3, y + 17, 6, 1, LAMP_GLOW);
}

function post(s: Sprite, x: number) {
  for (let y = 46; y < 96; y++) {
    for (let dx = 0; dx < 6; dx++) {
      const stripe = Math.floor((y + dx) / 4) % 2 === 0;
      const tone = dx === 0 ? 3 : dx >= 4 ? 1 : 2;
      s.px(x + dx, y, stripe ? ROPE : ICE, stripe ? tone : Math.min(4, tone + 1));
    }
  }
  s.ball(x + 3, 44, 4.5, 4.5, BRASS, { contour: "none" });
  s.rect(x - 1, 94, 8, 3, RACK, { tone: 0 });
}

export function drawArena(): Sprite {
  const s = new Sprite(ARENA_W, ARENA_H);
  const cx = ARENA_W / 2;

  // Back wall, with a warm pool from the lamp upper left and a cool one right.
  s.rect(0, 0, ARENA_W, HORIZON, WALL, { tone: 1 });
  s.shift((x, y) => y < HORIZON && dither(x, y, 0.9 - Math.hypot((x - LAMP_X) / 150, (y - 14) / 70)), 1, WALL);
  s.shift((x, y) => y < HORIZON && dither(x, y, 0.75 - Math.hypot((x - LAMP_X) / 90, (y - 14) / 45)), 1, WALL);
  s.shift((x, y) => y < HORIZON && y < 14 && dither(x, y, 0.6), -1, WALL);
  // Wall panel seams.
  for (let x = 0; x < ARENA_W; x += 24) s.rect(x, 0, 1, HORIZON, WALL, { tone: 0 });

  roseWindow(s, cx, 38, 27);

  for (const x of [8, 34]) rack(s, x, 24, 22);
  pillar(s, 62);
  for (const x of [82, 108, 134]) rack(s, x, 18 + ((x / 26) % 2 ? 0 : 4), 22);
  for (const x of [228, 254, 280]) rack(s, x, 18 + ((x / 26) % 2 ? 4 : 0), 22);
  pillar(s, 310);
  for (const x of [328, 354]) rack(s, x, 24, 22);

  // Ceiling beam, icicles and a garland of lights.
  s.rect(0, 0, ARENA_W, 6, RACK, { tone: 0 });
  s.rect(0, 6, ARENA_W, 1, ICE, { tone: 1 });
  for (let x = 3; x < ARENA_W; x += 4) {
    // Short, so they stay a fringe on the beam and leave the garland clear.
    const len = 1 + Math.floor(hash(x, 3) * hash(x, 9) * 6);
    s.rect(x, 7, 1, len, ICE, { tone: len > 3 ? 2 : 1 });
    if (len > 3) s.px(x, 7 + len - 1, ICE, 3);
  }
  for (let x = 0; x < ARENA_W; x += 64) garland(s, x, x + 64, 9, 7);

  // Ring floor: a frosted machine-room deck.
  s.rect(0, HORIZON, ARENA_W, ARENA_H - HORIZON, FLOOR_MAT, { tone: 2 });
  s.shift(
    (x, y) =>
      y >= HORIZON &&
      dither(x, y, 1.15 - Math.hypot((x - cx + 30) / 150, (y - 100) / 22)),
    1,
    FLOOR_MAT,
  );
  s.shift(
    (x, y) => y >= HORIZON && dither(x, y, Math.hypot((x - cx) / 200, (y - 96) / 40) - 0.55),
    -1,
    FLOOR_MAT,
  );
  // Deck plates converge on a vanishing point behind the window.
  for (let k = -8; k <= 8; k++) {
    const xb = cx + k * 44;
    const xt = cx + k * 22;
    s.line(xt, HORIZON + 2, xb, ARENA_H - 1, FLOOR_MAT, 1, 1, FLOOR_MAT);
  }
  for (const y of [HORIZON + 7, HORIZON + 18, HORIZON + 33]) {
    s.line(0, y, ARENA_W, y, FLOOR_MAT, 1, 1, FLOOR_MAT);
  }
  // A snowflake-gear emblem on the mat.
  s.arc(cx, 106, 52, 0, 360, FLOOR_MAT, 4, 11);
  s.arc(cx, 106, 44, 0, 360, FLOOR_MAT, 3, 9);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    s.line(cx + Math.cos(a) * 10, 106 + Math.sin(a) * 2, cx + Math.cos(a) * 44, 106 + Math.sin(a) * 9, FLOOR_MAT, 3);
  }
  // Apron edge.
  s.rect(0, HORIZON, ARENA_W, 1, ICE, { tone: 3 });
  s.rect(0, HORIZON + 1, ARENA_W, 1, ICE, { tone: 1 });

  // Ropes and corner posts behind the fighters.
  for (const [i, y] of [58, 66, 74].entries()) {
    for (let x = 30; x < ARENA_W - 30; x++) {
      const stripe = Math.floor((x + i * 3) / 5) % 3 === 0;
      s.px(x, y, stripe ? ICE : ROPE, stripe ? 3 : 3);
      s.px(x, y + 1, stripe ? ICE : ROPE, stripe ? 1 : 1);
    }
  }
  post(s, 28);
  post(s, ARENA_W - 34);

  // Lamp, upper left of the ring: the warm key every sprite is lit by.
  lamp(s);

  return s;
}
