/**
 * Twelve arenas, one for each opponent: the same ring, wheeled into the place
 * each of them comes from. Every arena is three layers so the stage can put
 * a moving crowd inside it:
 *
 *   back   the wall and its set pieces, down to the floor line
 *   crowd  one sheet for all twelve, two frames (see drawCrowd)
 *   ring   the mat, ropes and posts, transparent above the floor
 *
 * 480×128 logical pixels, cropped from the centre by the stage: 171 pixels
 * show on a phone, about 320 on a laptop. The middle piece of each back is
 * what a phone sees, so it alone has to say where we are.
 */
import { PAL } from "./lib/color";
import { Sprite, flat, material, type Material } from "./lib/sprite";

export const ARENA_W = 480;
export const ARENA_H = 128;
/** The ring floor starts on this row. */
export const HORIZON = 84;
export const CROWD_H = 28;
const CX = ARENA_W / 2;

type Ramp = [string, string, string, string, string];
type Theme = {
  id: string;
  /** One line for PROVENANCE.md and the alt text. */
  place: string;
  wall: Ramp;
  floor: Ramp;
  rope: Ramp;
  /** The post stripe and the lamp's metal. */
  post: Ramp;
  draw: (s: Sprite, wall: Material) => void;
};

/* ------------------------------------------------------------- materials */

const ICE = material("arena-ice", ["#16233f", "#22395f", "#335684", "#527fab", "#8dbbd9"], { shiny: true });
const BRASS = material("arena-brass", ["#2e2118", "#553a20", "#8a6228", "#b98a3c", "#e8bd62"], { shiny: true });
const WOOD = material("arena-wood", ["#18100f", "#271a17", "#3a2822", "#523a2e", "#6f5140"]);
const RACK = material("arena-rack", ["#0b1022", "#11182d", "#19233c", "#22314c", "#2f4365"]);
const GLASS = material("arena-glass", ["#0b1b2b", "#0f2c3a", "#164750", "#226c6c", "#3aa3a0"], { shiny: true });
const SNOWY = material("arena-snow", ["#26375a", "#3c5680", "#5f81ab", "#92b4d0", "#d3e6f0"], { shiny: true });
const PINE = material("arena-pine", ["#07141a", "#0b2024", "#113032", "#1a4643", "#2a6157"]);
const RED = material("arena-red", ["#2a0d18", "#481523", "#6b2030", "#8f2f3f", "#bb4c56"], { shiny: true });
const GREEN = material("arena-green", ["#08201c", "#0e322b", "#17493d", "#226353", "#36876f"]);
const IRON = material("arena-iron", ["#0f1016", "#191b24", "#262a36", "#383e4d", "#535b6c"], { shiny: true });
const PURPLE = material("arena-purple", ["#160f33", "#231a4c", "#332869", "#473b89", "#6457ad"], { shiny: true });
const PAPER = material("arena-paper", ["#3b3a4a", "#5a5866", "#7e7a80", "#a7a093", "#d3c8ac"]);
const GOLDCLOTH = material("arena-goldcloth", ["#33230f", "#5a3d18", "#8a6226", "#b78a3a", "#e3b95d"], { shiny: true });
const CANDY = material("arena-candy", ["#4d2038", "#7a3353", "#a94f72", "#d07d97", "#f0b6c0"], { shiny: true });
const BISCUIT = material("arena-biscuit", ["#27140f", "#3e2217", "#5b3522", "#7a4c31", "#9c6a45"]);
const ICING = material("arena-icing", ["#5a5570", "#827d95", "#ada8b8", "#d3ced4", "#f3ecea"], { shiny: true });
const KELP = material("arena-kelp", ["#04201c", "#07302a", "#0c463a", "#14614d", "#218264"]);
const SAND = material("arena-sand", ["#2c1524", "#4a2230", "#70343a", "#985044", "#c67a53"]);

const c = {
  cyan: flat(PAL.cyan),
  lime: flat(PAL.success),
  amber: flat(PAL.retry),
  rose: flat(PAL.failure),
  gold: flat(PAL.gold),
  hot: flat("#fff6e0"),
  glow: flat("#ffe3ae"),
  red: flat("#c9404f"),
  green: flat("#3aa37f"),
  ember: flat("#e2622e"),
  flame: flat("#f59a35"),
  deepEmber: flat("#8c2c1f"),
  wire: flat("#1d4a3c"),
  violet: flat("#9a7cf0"),
  dimViolet: flat("#4c3d8f"),
  star: flat("#b9d6ec"),
  dimStar: flat("#4d6b93"),
  pink: flat("#f08fb0"),
  off: flat("#5a6b7c"),
};
const LEDS = [c.cyan, c.lime, c.amber, c.rose];
const BULBS = [c.red, c.gold, c.green, c.cyan];

/* --------------------------------------------------------------- helpers */

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (x: number, y: number, amount: number) => BAYER[y & 3]![x & 3]! / 16 < amount;

/** Deterministic hash, so nothing "random" changes between builds. */
function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Lighten (or darken) one material inside a soft ellipse. */
function pool(s: Sprite, x: number, y: number, rx: number, ry: number, on: Material | Material[], delta = 1, strength = 1) {
  s.shift((px, py) => dither(px, py, strength - Math.hypot((px - x) / rx, (py - y) / ry)), delta, on);
}

function gear(s: Sprite, x: number, y: number, r: number, teeth: number, mat: Material, tone = 2, turn = 0) {
  for (let i = 0; i < teeth; i++) {
    const a = turn + (i / teeth) * Math.PI * 2;
    const w = Math.max(2, r * 0.17);
    s.limb(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a) * (r + 3.5), y + Math.sin(a) * (r + 3.5), w, w * 0.8, mat, { tone, contour: "none" });
  }
  s.ball(x, y, r, r, mat, { tone, contour: "none" });
  s.arc(x, y, r - 1, 150, 300, mat, Math.min(4, tone + 1));
  s.arc(x, y, r - 1, -30, 110, mat, Math.max(0, tone - 1));
}

/** Holes through a gear, so the wall shows between its spokes. */
function spokes(s: Sprite, x: number, y: number, r: number, n: number, wall: Material, turn = 0) {
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + 0.5) / n) * Math.PI * 2;
    s.ball(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, r * 0.21, r * 0.21, wall, { tone: 0, contour: "none" });
  }
}

function garland(s: Sprite, x0: number, x1: number, y: number, sag: number, lit: (i: number) => Material = (i) => BULBS[i % BULBS.length]!) {
  const n = x1 - x0;
  const at = (i: number) => Math.round(y + Math.sin((i / n) * Math.PI) * sag);
  for (let i = 0; i <= n; i++) s.px(x0 + i, at(i), c.wire);
  let k = 0;
  for (let i = 8; i < n; i += 16) {
    const x = x0 + i;
    const b = lit(k++);
    const top = at(i) + 1;
    s.px(x, top, c.wire);
    s.px(x, top + 1, b);
    s.rect(x - 1, top + 2, 3, 2, b);
    s.px(x, top + 4, b);
    if (b !== c.off) s.px(x - 1, top + 2, c.hot);
  }
}

function icicles(s: Sprite, x0: number, x1: number, y: number, max = 6) {
  for (let x = x0; x < x1; x += 3) {
    const len = 1 + Math.floor(hash(x, y) * hash(x, 9) * max * 1.6);
    s.rect(x, y, 1, len, ICE, { tone: len > 3 ? 2 : 1 });
    if (len > 3) s.px(x, y + len - 1, ICE, 3);
  }
}

function pine(s: Sprite, x: number, base: number, h: number, mat: Material, tone: number, snowy = false) {
  s.rect(x - 1, base - 3, 2, 3, WOOD, { tone: 1 });
  const tiers = Math.max(3, Math.round(h / 7));
  for (let i = 0; i < tiers; i++) {
    const y1 = base - 3 - (i * (h - 3)) / tiers;
    const y0 = y1 - (h / tiers) * 1.5;
    const w = (h * 0.34 * (tiers - i)) / tiers + 1;
    s.poly([[x, y0], [x + w, y1], [x - w, y1]], mat, { shade: "flat", tone, contour: "none" });
    if (snowy) s.poly([[x, y0], [x + w * 0.42, y0 + (y1 - y0) * 0.45], [x - w * 0.62, y0 + (y1 - y0) * 0.62]], SNOWY, { shade: "flat", tone: 1, contour: "none" });
  }
}

/** Gold pendant with a pool of light under it. */
function lamp(s: Sprite, x: number, y: number, wall: Material | Material[], w = 13) {
  s.shift((px, py) => {
    const d = py - (y + 12);
    return d >= 0 && py < HORIZON && Math.abs(px + 0.5 - x) < w + d * 0.5 && dither(px, py, 0.72 - d / 90);
  }, 1, wall);
  s.rect(x - 1, 0, 2, y + 4, IRON, { tone: 0 });
  s.rect(x - 3, y + 3, 6, 2, BRASS, { tone: 1 });
  s.poly([[x - 5, y + 5], [x + 5, y + 5], [x + w, y + 11], [x - w, y + 11]], BRASS, { shade: "flat", tone: 2, contour: "none" });
  s.shift((px, py) => py >= y + 5 && py < y + 11 && px < x - 2, 1, BRASS);
  s.shift((px, py) => py >= y + 5 && py < y + 11 && px > x + 4, -1, BRASS);
  s.rect(x - w, y + 11, w * 2, 1, BRASS, { tone: 4 });
  s.rect(x - w + 3, y + 12, w * 2 - 6, 2, c.glow);
  s.rect(x - w + 5, y + 12, w * 2 - 10, 1, c.hot);
}

function giftBox(s: Sprite, x: number, base: number, w: number, h: number, box: Material, ribbon: Material, tone = 2) {
  s.rect(x, base - h, w, h, box, { tone });
  s.rect(x, base - h, 1, h, box, { tone: Math.min(4, tone + 1) });
  s.rect(x + w - 1, base - h, 1, h, box, { tone: Math.max(0, tone - 1) });
  s.rect(x - 1, base - h - 2, w + 2, 3, box, { tone: Math.min(4, tone + 1) });
  s.rect(x + Math.floor(w / 2) - 1, base - h - 2, 2, h + 2, ribbon, { tone: 3 });
  s.rect(x + Math.floor(w / 2) - 4, base - h - 5, 3, 3, ribbon, { tone: 3 });
  s.rect(x + Math.floor(w / 2) + 1, base - h - 5, 3, 3, ribbon, { tone: 2 });
}

function stars(s: Sprite, n: number, y0: number, y1: number, seed: number, over: Material) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash(i, seed) * ARENA_W);
    const y = Math.floor(y0 + hash(i, seed + 7) * (y1 - y0));
    if (s.matAt(x, y) !== over) continue;
    s.px(x, y, hash(i, seed + 3) > 0.6 ? c.star : c.dimStar);
  }
}

/** A framed row of the floor's own light along the foot of the wall. */
function skirting(s: Sprite, mat: Material) {
  s.rect(0, HORIZON - 5, ARENA_W, 5, mat, { tone: 1 });
  s.rect(0, HORIZON - 5, ARENA_W, 1, mat, { tone: 2 });
}

/* ---------------------------------------------------------- the 12 places */

/** 1. A clockmaker's workshop where every shelf is a wall of save cartridges. */
function workshop(s: Sprite, wall: Material) {
  for (let x = 0; x < ARENA_W; x += 20) s.rect(x, 0, 1, HORIZON, wall, { tone: 0 });
  pool(s, CX, 34, 90, 60, wall);
  // The movement: three meshed gears behind a clock face.
  gear(s, CX - 45, 52, 18, 12, BRASS, 1, 0.1);
  spokes(s, CX - 45, 52, 18, 5, wall, 0.3);
  gear(s, CX + 46, 24, 15, 10, BRASS, 1, 0.2);
  spokes(s, CX + 46, 24, 15, 5, wall);
  gear(s, CX, 36, 31, 22, BRASS, 2);
  s.ball(CX, 36, 25, 25, WOOD, { tone: 0, contour: "none" });
  s.ball(CX, 36, 23, 23, PAPER, { tone: 2, contour: "none" });
  s.shift((x, y) => Math.hypot(x - CX, y - 36) < 23 && x + y > CX + 44, -1, PAPER);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    s.rect(Math.round(CX + Math.cos(a) * 19) - 1, Math.round(36 + Math.sin(a) * 19) - 1, 2, 2, WOOD, { tone: 1 });
  }
  s.line(CX, 36, CX - 9, 24, WOOD, 0, 2);
  s.line(CX, 36, CX + 13, 28, WOOD, 0, 2);
  s.ball(CX, 36, 3, 3, BRASS, { tone: 3, contour: "none" });
  // Shelves of cartridges either side: each one a finished step.
  const labels = [RED, GREEN, PAPER, GOLDCLOTH, PURPLE];
  for (const x0 of [24, 88, 312, 376]) {
    s.rect(x0, 16, 58, 60, WOOD, { tone: 1 });
    s.rect(x0, 16, 58, 2, WOOD, { tone: 3 });
    s.rect(x0, 16, 2, 60, WOOD, { tone: 2 });
    for (let row = 0; row < 4; row++) {
      const y = 20 + row * 14;
      s.rect(x0 + 3, y, 52, 11, WOOD, { tone: 0 });
      for (let i = 0; i < 6; i++) {
        const x = x0 + 5 + i * 8;
        if (hash(x, y) < 0.14) continue;
        const h = 7 + Math.floor(hash(x, y + 1) * 3);
        s.rect(x, y + 11 - h, 6, h, IRON, { tone: 3 });
        s.rect(x, y + 11 - h, 1, h, IRON, { tone: 4 });
        s.rect(x + 1, y + 13 - h, 4, 3, labels[Math.floor(hash(x + 5, y) * labels.length)]!, { tone: 3 });
        if (hash(x, y + 9) > 0.55) s.px(x + 4, y + 10, c.lime);
      }
      s.rect(x0 + 2, y + 11, 54, 2, WOOD, { tone: 3 });
    }
  }
  lamp(s, CX - 78, 6, [wall, WOOD, BRASS]);
  garland(s, 0, 160, 5, 7);
  garland(s, 320, 480, 5, 7);
}

/** 2. The boiler room under the naughty list. */
function boilerRoom(s: Sprite, wall: Material) {
  for (let y = 4; y < HORIZON; y += 7) {
    s.rect(0, y, ARENA_W, 1, wall, { tone: 0 });
    for (let x = (y % 2) * 8; x < ARENA_W; x += 16) s.rect(x, y - 6, 1, 6, wall, { tone: 0 });
  }
  pool(s, CX, 56, 130, 66, wall, 1, 1.25);
  pool(s, CX, 60, 76, 44, wall, 1, 1.05);
  // The furnace: an iron arch with a fire in it.
  s.rect(CX - 46, 22, 92, 62, IRON, { tone: 2 });
  s.ball(CX, 24, 46, 20, IRON, { tone: 2, contour: "none" });
  s.rect(CX - 46, 22, 3, 62, IRON, { tone: 4 });
  s.rect(CX + 43, 22, 3, 62, IRON, { tone: 0 });
  s.rect(CX - 8, 0, 16, 10, IRON, { tone: 1 });
  s.rect(CX - 8, 0, 3, 10, IRON, { tone: 3 });
  for (let i = -5; i <= 5; i++) s.px(CX + i * 8, 20, IRON, 4);
  s.ball(CX, 52, 32, 26, IRON, { tone: 0, contour: "none" });
  s.rect(CX - 32, 52, 64, 32, IRON, { tone: 0 });
  for (let y = 26; y < HORIZON; y++) {
    for (let x = CX - 29; x < CX + 29; x++) {
      const dx = (x - CX) / 29;
      const top = 52 - Math.sqrt(Math.max(0, 1 - dx * dx)) * 23;
      if (y < top) continue;
      const lick = Math.sin(x * 0.55) * 5 + Math.sin(x * 0.23 + 1) * 6 + hash(x, 3) * 5;
      const v = y - 44 + lick - Math.abs(dx) * 8;
      if (v < 0) s.px(x, y, c.deepEmber);
      else if (v < 10) s.px(x, y, dither(x, y, v / 10) ? c.ember : c.deepEmber);
      else if (v < 24) s.px(x, y, dither(x, y, (v - 10) / 14) ? c.flame : c.ember);
      else s.px(x, y, dither(x, y, (v - 24) / 18) ? c.glow : c.flame);
    }
  }
  for (let x = CX - 24; x <= CX + 24; x += 12) s.rect(x - 1, 34 + Math.abs(x - CX) * 0.3, 2, 52, IRON, { tone: 0 });
  // Pipes and gauges.
  for (const side of [-1, 1]) {
    const x = CX + side * 74;
    s.rect(x - 4, 0, 8, 84, IRON, { tone: 2 });
    s.rect(x - 4, 0, 2, 84, IRON, { tone: 3 });
    s.rect(x + 2, 0, 2, 84, IRON, { tone: 0 });
    for (const y of [12, 40, 66]) s.rect(x - 6, y, 12, 4, IRON, { tone: 3 });
    s.rect(Math.min(x, CX + side * 46), 28, 30, 6, IRON, { tone: 1 });
    s.ball(x, 28, 10, 10, BRASS, { tone: 2, contour: "none" });
    s.ball(x, 28, 8, 8, PAPER, { tone: 3, contour: "none" });
    s.line(x, 28, x + side * 5, 24, RED, 2, 2);
  }
  // Coal, heaped at both ends.
  for (const [x0, n] of [[24, 26], [352, 26]] as const) {
    for (let i = 0; i < n * 3; i++) {
      const row = Math.floor(i / n);
      const x = x0 + (i % n) * 4 + row * 5;
      const y = 80 - row * 8 - hash(i, x0) * 10 - Math.sin(((i % n) / n) * Math.PI) * 26;
      const r = 4 + hash(i, 5) * 4;
      s.ball(x, Math.max(20, y), r, r * 0.9, IRON, { bias: -0.35 });
      if (hash(i, 11) > 0.82) s.px(x - 1, Math.max(20, y), c.ember);
    }
  }
  s.rect(0, 0, ARENA_W, 3, IRON, { tone: 0 });
  for (let i = 0; i < 46; i++) {
    const x = CX + (hash(i, 40) - 0.5) * 220;
    const y = 6 + hash(i, 41) * 56;
    if (s.matAt(Math.round(x), Math.round(y)) === wall) s.px(x, y, hash(i, 42) > 0.5 ? c.ember : c.flame);
  }
}

/** 3. The corner office, forty floors above anyone who could help. */
function cornerOffice(s: Sprite, wall: Material) {
  // Floor-to-ceiling windows on a snowing city.
  const NIGHT = material("arena-night", ["#070b1c", "#0b1229", "#111c3a", "#1a2950", "#253a68"]);
  const TOWER = material("arena-tower", ["#050812", "#0a0f1f", "#10182c", "#18233b", "#22314f"]);
  s.rect(CX - 116, 10, 232, 74, NIGHT, { tone: 1 });
  pool(s, CX, 80, 130, 50, NIGHT, 1, 1.2);
  for (let i = 0; i < 26; i++) {
    const w = 10 + Math.floor(hash(i, 60) * 12);
    const x = CX - 116 + i * 9;
    const h = 18 + Math.floor(hash(i, 61) * 44);
    s.rect(x, 84 - h, w, h, TOWER, { tone: i % 2 ? 2 : 1 });
    for (let wy = 84 - h + 3; wy < 80; wy += 4) {
      for (let wx = x + 2; wx < x + w - 1; wx += 3) {
        const r = hash(wx, wy);
        if (r > 0.72) s.px(wx, wy, r > 0.9 ? c.glow : flat("#8a6a3a"));
      }
    }
    if (hash(i, 63) > 0.75) s.rect(x + w / 2, 84 - h - 6, 1, 6, TOWER, { tone: 3 });
  }
  for (let i = 0; i < 90; i++) {
    const x = CX - 114 + hash(i, 70) * 228;
    const y = 12 + hash(i, 71) * 68;
    s.px(x, y, hash(i, 72) > 0.5 ? c.star : c.dimStar);
  }
  // Mullions, then the walls that frame them.
  for (let x = CX - 116; x <= CX + 116; x += 58) {
    s.rect(x - 2, 8, 4, 76, wall, { tone: 1 });
    s.rect(x - 2, 8, 1, 76, wall, { tone: 3 });
  }
  s.rect(CX - 118, 8, 236, 3, wall, { tone: 3 });
  s.rect(CX - 116, 34, 232, 2, wall, { tone: 2 });
  // Filing cabinets with the paperwork he is not reading.
  for (const x of [70, 96, 356, 382]) {
    s.rect(x, 26, 24, 58, IRON, { tone: 2 });
    s.rect(x, 26, 1, 58, IRON, { tone: 4 });
    for (let y = 28; y < 82; y += 14) {
      s.rect(x + 2, y, 20, 12, IRON, { tone: 3 });
      s.rect(x + 2, y + 11, 20, 1, IRON, { tone: 1 });
      s.rect(x + 9, y + 5, 6, 2, BRASS, { tone: 3 });
    }
    let y = 26;
    for (let i = 0; i < 6 + hash(x, 1) * 5; i++) {
      s.rect(x + 2 + Math.floor(hash(x, i) * 4), y - 2, 17, 2, PAPER, { tone: 2 + (i % 2) });
      y -= 2;
    }
  }
  // Pneumatic tubes: how a question reaches him.
  for (const [x, dir] of [[52, 1], [428, -1]] as const) {
    s.rect(x - 5, 0, 10, 84, GLASS, { tone: 1 });
    s.rect(x - 5, 0, 1, 84, GLASS, { tone: 3 });
    s.rect(x + 3, 0, 2, 84, GLASS, { tone: 0 });
    for (const y of [16, 46, 72]) s.rect(x - 6, y, 12, 3, BRASS, { tone: 3 });
    s.slab(x - 3, 28 + dir * 6, 6, 12, 2, BRASS, { contour: "none" });
    s.rect(x - 3, 33 + dir * 6, 6, 2, RED, { tone: 3 });
  }
  s.rect(0, 0, ARENA_W, 6, wall, { tone: 0 });
  s.rect(0, 6, ARENA_W, 1, wall, { tone: 3 });
  lamp(s, CX - 84, 4, [wall, NIGHT, TOWER], 11);
  lamp(s, CX + 84, 4, [wall, NIGHT, TOWER], 11);
}

/** 4. A frozen lake under the aurora, a long way from anybody. */
function frozenLake(s: Sprite, wall: Material) {
  const AURORA = material("arena-aurora", ["#0c2a3c", "#114a4d", "#1a705f", "#33a078", "#7fdca0"], { shiny: true });
  const MOUNT = material("arena-mount", ["#0d1834", "#142449", "#1d3463", "#2c4c86", "#6f9cc6"], { shiny: true });
  s.shift((x, y) => dither(x, y, (y - 20) / 70), 1, wall);
  stars(s, 150, 2, 58, 21, wall);
  // Curtains: bright along the hem, fading as they rise, in uneven rays.
  for (const [base, amp, len, k, from, to] of [[30, 7, 30, 0, 0, 300], [44, 5, 26, 2.1, 190, 480]] as const) {
    for (let x = from; x < to; x++) {
      const edge = Math.min(1, (x - from) / 60, (to - x) / 60);
      const hem = base + Math.sin(x / 37 + k) * amp + Math.sin(x / 13 + k) * 2.4;
      const ray = 0.45 + 0.55 * Math.abs(Math.sin(x / 4.3 + Math.sin(x / 19) * 3 + k));
      const l = len * ray * edge;
      for (let i = 0; i < l; i++) {
        const v = i / l;
        const y = Math.round(hem - i);
        if (!dither(x, y, (0.95 - v) * (0.45 + 0.55 * ray))) continue;
        s.px(x, y, AURORA, v < 0.12 ? 4 : v < 0.35 ? 3 : v < 0.65 ? 2 : 1);
      }
    }
  }
  // A low moon over the peaks.
  s.ball(CX + 62, 20, 12, 12, SNOWY, { tone: 4, contour: "none" });
  s.ball(CX + 58, 17, 3, 3, SNOWY, { tone: 3, contour: "none" });
  s.ball(CX + 66, 24, 2, 2, SNOWY, { tone: 3, contour: "none" });
  for (const [x, h, w] of [[36, 40, 62], [120, 34, 56], [CX - 20, 47, 74], [CX + 76, 36, 58], [402, 44, 66], [470, 30, 40]] as const) {
    s.poly([[x, 80 - h], [x + w, 84], [x - w, 84]], MOUNT, { shade: "flat", tone: 1, contour: "none" });
    s.poly([[x, 80 - h], [x, 84], [x - w, 84]], MOUNT, { shade: "flat", tone: 2, contour: "none" });
    s.poly([[x, 80 - h], [x + w * 0.24, 80 - h + 11], [x + 4, 80 - h + 9], [x - 3, 80 - h + 15], [x - 8, 80 - h + 10], [x - w * 0.27, 80 - h + 13]], MOUNT, { shade: "flat", tone: 4, contour: "none" });
  }
  for (let i = 0; i < 34; i++) {
    const x = i * 15 + hash(i, 80) * 9;
    pine(s, Math.round(x), 84, 14 + hash(i, 81) * 12, PINE, 1);
  }
  for (const [x, h] of [[74, 56], [100, 44], [126, 50], [350, 48], [376, 60], [404, 46], [40, 52], [440, 54]] as const) {
    pine(s, x, 84, h, PINE, 2, true);
  }
  s.rect(0, 80, ARENA_W, 4, SNOWY, { tone: 2 });
  s.rect(0, 80, ARENA_W, 1, SNOWY, { tone: 4 });
}

/** 5. A bedroom at the wrong end of the night. */
function bedroom(s: Sprite, wall: Material) {
  for (let y = 6; y < 80; y += 12) {
    for (let x = ((y / 12) & 1) * 10 + 4; x < ARENA_W; x += 20) {
      s.px(x, y, wall, 3);
      s.px(x - 1, y, wall, 2);
      s.px(x + 1, y, wall, 2);
      s.px(x, y - 1, wall, 2);
      s.px(x, y + 1, wall, 2);
    }
  }
  const SKY = material("arena-bedsky", ["#0a1030", "#101a47", "#192862", "#263b83", "#3d59a8"]);
  pool(s, CX, 40, 120, 56, wall);
  // The window: a crescent moon the size of a bear.
  s.ball(CX, 40, 40, 38, WOOD, { tone: 3, contour: "none" });
  s.ball(CX, 40, 38, 36, WOOD, { tone: 1, contour: "none" });
  s.ball(CX, 40, 35, 33, SKY, { tone: 1, contour: "none" });
  pool(s, CX - 6, 34, 34, 30, SKY);
  stars(s, 260, 8, 72, 31, SKY);
  s.ball(CX - 4, 34, 19, 19, c.glow, { contour: "none" });
  s.ball(CX + 5, 29, 17, 17, SKY, { tone: 2, contour: "none" });
  s.rect(CX - 35, 39, 70, 3, WOOD, { tone: 2 });
  s.rect(CX - 35, 39, 70, 1, WOOD, { tone: 4 });
  // Curtains.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = CX + side * (39 + i * 5);
      s.limb(x, 2, x + side * 3, 76, 3.2, 4.2, PURPLE, { contour: "shadow" });
    }
    s.rect(CX + side * 50 - 14, 50, 28, 3, GOLDCLOTH, { tone: 3 });
  }
  s.rect(CX - 72, 0, 144, 4, WOOD, { tone: 3 });
  // Bunks with a patchwork quilt.
  const patches = [PURPLE, RED, GREEN, GOLDCLOTH, ICE];
  for (const x0 of [36, 330]) {
    s.rect(x0, 18, 4, 66, WOOD, { tone: 3 });
    s.rect(x0 + 80, 18, 4, 66, WOOD, { tone: 1 });
    for (const y of [36, 66]) {
      s.slab(x0 + 5, y - 9, 20, 8, 3, SNOWY, { contour: "shadow" });
      for (let i = 0; i < 9; i++) {
        for (let r = 0; r < 2; r++) {
          s.rect(x0 + 23 + i * 7 - (i > 7 ? 1 : 0), y - 8 + r * 5, 7, 5, patches[Math.floor(hash(x0 + i, y + r) * patches.length)]!, { tone: 2 + ((i + r) % 2) });
        }
      }
      s.rect(x0, y + 2, 84, 4, WOOD, { tone: 2 });
      s.rect(x0, y + 2, 84, 1, WOOD, { tone: 4 });
    }
    // A night light.
    s.ball(x0 + 42, 12, 4, 4, c.gold, { contour: "none" });
    pool(s, x0 + 42, 12, 26, 22, wall);
  }
  // A mobile of alarm clocks.
  for (const [x, len] of [[CX - 58, 10], [CX - 86, 20], [CX + 62, 14], [CX + 88, 8]] as const) {
    s.rect(x, 0, 1, len, IRON, { tone: 3 });
    s.ball(x, len + 6, 6, 6, BRASS, { contour: "none" });
    s.ball(x, len + 6, 4.4, 4.4, PAPER, { tone: 4, contour: "none" });
    s.line(x, len + 6, x, len + 3, WOOD, 0);
    s.line(x, len + 6, x + 2, len + 6, WOOD, 0);
    s.px(x - 4, len, BRASS, 4);
    s.px(x + 4, len, BRASS, 3);
  }
  skirting(s, WOOD);
}

/** 6. A gingerbread semi: two front doors, two locks, one address. */
function gingerbread(s: Sprite, wall: Material) {
  s.shift((x, y) => dither(x, y, (y - 10) / 80), 1, wall);
  stars(s, 120, 2, 50, 41, wall);
  const house = (x: number, w: number, h: number, tone: number, doors: Array<[number, Material]>) => {
    s.rect(x, 84 - h, w, h, BISCUIT, { tone });
    s.rect(x, 84 - h, 2, h, BISCUIT, { tone: tone + 1 });
    s.poly([[x - 7, 84 - h], [x + w / 2, 84 - h - w * 0.36], [x + w + 7, 84 - h]], BISCUIT, { shade: "flat", tone: tone - 1, contour: "none" });
    // Icing on the roof, with drips.
    for (let i = -7; i <= w + 7; i++) {
      const t = Math.abs(i - w / 2) / (w / 2 + 7);
      const y = 84 - h - w * 0.36 * (1 - t);
      const drip = 3 + Math.round(Math.max(0, Math.sin(i * 0.7)) * 4);
      s.rect(x + i, y, 1, drip, ICING, { tone: i < w / 2 ? 4 : 3 });
    }
    for (const [dx, m] of doors) {
      s.ball(x + dx, 66, 8, 10, ICING, { tone: 3, contour: "none" });
      s.rect(x + dx - 8, 66, 16, 18, ICING, { tone: 3 });
      s.ball(x + dx, 66, 6, 8, m, { tone: 2, contour: "none" });
      s.rect(x + dx - 6, 66, 12, 18, m, { tone: 2 });
      s.rect(x + dx - 6, 66, 1, 18, m, { tone: 4 });
      s.rect(x + dx - 2, 72, 4, 4, BRASS, { tone: 3 });
      s.rect(x + dx - 1, 70, 2, 2, BRASS, { tone: 4 });
    }
  };
  house(66, 64, 38, 2, [[32, RED]]);
  house(350, 64, 38, 2, [[32, GREEN]]);
  house(CX - 48, 96, 44, 3, [[24, RED], [72, GREEN]]);
  for (const x of [CX - 24, CX, CX + 24]) {
    s.slab(x - 6, 45, 12, 9, 2, ICING, { contour: "none" });
    s.rect(x - 4, 46, 8, 7, c.glow);
    s.rect(x - 1, 46, 1, 7, ICING, { tone: 2 });
  }
  // Candy canes, lollipops and gumdrops.
  for (const [x, flip] of [[CX - 68, 1], [CX + 68, -1], [46, 1], [434, -1]] as const) {
    for (let i = 0; i < 40; i++) {
      const y = 84 - i;
      s.rect(x - 2, y, 5, 1, Math.floor((i + x) / 4) % 2 ? RED : ICING, { tone: 3 });
    }
    for (let a = 0; a <= 180; a += 6) {
      const r = (a * Math.PI) / 180;
      s.rect(x + flip * 8 - Math.cos(r) * 8 * flip - 2, 44 - Math.sin(r) * 8, 4, 4, Math.floor(a / 30) % 2 ? RED : ICING, { tone: 3 });
    }
  }
  for (const [x, y, r, m] of [[144, 40, 11, CANDY], [336, 36, 12, PURPLE], [26, 46, 12, GREEN], [456, 44, 11, CANDY]] as const) {
    s.rect(x - 1, y, 2, 84 - y, ICING, { tone: 2 });
    s.ball(x, y, r, r, m, { contour: "shadow" });
    s.arc(x, y, r * 0.62, -90, 180, ICING, 4);
    s.arc(x, y, r * 0.3, 60, 330, ICING, 4);
  }
  for (let i = 0; i < 40; i++) {
    const x = i * 12 + hash(i, 90) * 6;
    s.ball(x, 83, 5, 5, [CANDY, GREEN, GOLDCLOTH, PURPLE][i % 4]!, { contour: "shadow" });
  }
  garland(s, CX - 62, CX + 62, 6, 9);
  garland(s, 20, CX - 62, 4, 8);
  garland(s, CX + 62, 460, 4, 8);
}

/** 7. A night runway with one slot a second and a lot of sleighs. */
function runway(s: Sprite, wall: Material) {
  s.shift((x, y) => dither(x, y, (y - 14) / 72), 1, wall);
  stars(s, 130, 2, 46, 51, wall);
  const HANGAR = material("arena-hangar", ["#0a141c", "#11202b", "#1a3140", "#27475a", "#3a6379"], { shiny: true });
  // The hangar mouth, ribs receding to a landing light.
  s.ball(CX, 64, 78, 56, HANGAR, { tone: 2, contour: "none" });
  for (let k = 0; k < 6; k++) {
    const rx = 74 - k * 11;
    const ry = 53 - k * 8;
    s.ball(CX, 66, rx, ry, HANGAR, { tone: k % 2 ? 1 : 0, contour: "none" });
    s.arc(CX, 66, rx, 185, 355, HANGAR, 4 - Math.min(3, Math.floor(k / 2)), ry);
  }
  s.ball(CX, 60, 13, 11, c.lime, { contour: "none" });
  s.ball(CX, 60, 9, 7, c.hot, { contour: "none" });
  for (let k = 0; k < 7; k++) {
    const y = 62 + k * 3.4;
    const w = 6 + k * 9;
    for (const side of [-1, 1]) s.rect(CX + side * w - 1, y, 2 + k * 0.4, 2, k % 2 ? c.lime : c.amber);
  }
  // The control tower.
  for (const [x, h] of [[106, 58], [388, 46]] as const) {
    s.poly([[x - 6, 84], [x - 4, 84 - h], [x + 4, 84 - h], [x + 6, 84]], IRON, { shade: "flat", tone: 2, contour: "none" });
    s.rect(x - 6, 84 - h, 2, h, IRON, { tone: 3 });
    s.poly([[x - 15, 84 - h - 13], [x + 15, 84 - h - 13], [x + 10, 84 - h], [x - 10, 84 - h]], GLASS, { shade: "flat", tone: 3, contour: "none" });
    for (let i = -10; i <= 10; i += 5) s.line(x + i * 1.2, 84 - h - 13, x + i * 0.8, 84 - h, IRON, 1);
    s.rect(x - 16, 84 - h - 16, 32, 3, IRON, { tone: 3 });
    s.rect(x, 84 - h - 24, 1, 8, IRON, { tone: 4 });
    s.ball(x + 0.5, 84 - h - 25, 2, 2, c.rose, { contour: "none" });
  }
  // Sleighs in the holding pattern, one behind the other.
  for (let i = 0; i < 5; i++) {
    const x = 150 - i * 31;
    const y = 16 + i * 5;
    if (x < 10) break;
    s.line(x - 6, y + 3, x + 6, y + 3, RED, 3, 1);
    s.rect(x - 5, y, 9, 3, RED, { tone: 3 });
    s.px(x + 7, y + 2, RED, 3);
    s.px(x + 9, y, c.lime);
    s.px(x - 7, y + 1, c.rose);
  }
  // Fuel drums and a rocket on its stand.
  for (const x of [320, 336, 424, 440, 40, 56]) {
    s.slab(x, 62, 13, 22, 2, x % 3 ? RED : GREEN, { contour: "shadow" });
    s.rect(x, 68, 13, 2, BRASS, { tone: 3 });
    s.rect(x, 76, 13, 2, BRASS, { tone: 2 });
  }
  s.slab(350, 22, 14, 56, 6, ICING, { contour: "shadow" });
  s.poly([[350, 28], [357, 8], [364, 28]], RED, { curve: 0.9 });
  s.poly([[350, 62], [342, 82], [350, 76]], RED, { shade: "flat", tone: 3 });
  s.poly([[364, 62], [372, 82], [364, 76]], RED, { shade: "flat", tone: 1 });
  s.ball(357, 40, 4, 4, GLASS, { contour: "shadow" });
  // Chevron boards along the apron.
  for (let x = 0; x < ARENA_W; x += 12) {
    s.poly([[x, 80], [x + 6, 80], [x + 2, 84], [x - 4, 84]], BRASS, { shade: "flat", tone: 3, contour: "none" });
    s.poly([[x + 6, 80], [x + 12, 80], [x + 8, 84], [x + 2, 84]], IRON, { shade: "flat", tone: 1, contour: "none" });
  }
}

/** 8. A sunken grotto, strung with fairy lights that will not come on. */
function grotto(s: Sprite, wall: Material) {
  const WATER = material("arena-water", ["#052430", "#083845", "#0d5160", "#167180", "#2f9fa6"], { shiny: true });
  s.rect(CX - 128, 0, 256, 84, WATER, { tone: 1 });
  pool(s, CX, 4, 120, 70, WATER);
  pool(s, CX, 0, 70, 44, WATER);
  // Light falling through the water.
  for (let k = -3; k <= 3; k++) {
    s.shift((x, y) => {
      const centre = CX + k * 30 + (y - 0) * k * 0.22;
      return y < 80 && Math.abs(x - centre) < 4 + y * 0.05 && dither(x, y, 0.75 - y / 110);
    }, 1, WATER);
  }
  // Rock arch: a dark mass with rounded boulders along its lip.
  const roofAt = (x: number) => {
    const d = Math.abs(x - CX);
    return d > 112 ? 84 : 4 + Math.max(0, d - 34) * 0.32 + Math.max(0, d - 92) ** 2 * 0.17;
  };
  for (let x = 0; x < ARENA_W; x++) s.rect(x, 0, 1, Math.min(84, roofAt(x)), wall, { tone: 1 });
  for (let i = 0; i < 150; i++) {
    const x = hash(i, 201) * ARENA_W;
    const y = hash(i, 202) * 84;
    if (y > roofAt(x) - 6) continue;
    s.ball(x, y, 7 + hash(i, 203) * 9, 5 + hash(i, 204) * 6, wall, { bias: -0.42, contour: "none" });
  }
  for (let i = 0; i < 40; i++) {
    const x = CX - 116 + i * 5.9;
    s.ball(x, Math.min(82, roofAt(x)) - 1, 5 + hash(i, 205) * 3, 4 + hash(i, 206) * 4, wall, { bias: -0.1, contour: "shadow" });
  }
  for (let i = 0; i < 24; i++) s.ball(i * 21 + hash(i, 3) * 8, 84, 9 + hash(i, 4) * 6, 5 + hash(i, 5) * 9, wall, { bias: -0.15, contour: "shadow" });
  // Kelp.
  for (const [x, h, m] of [[126, 56, KELP], [140, 40, KELP], [344, 50, KELP], [356, 62, KELP], [CX - 62, 30, KELP], [CX + 58, 34, KELP], [72, 44, KELP], [412, 48, KELP]] as const) {
    for (let i = 0; i < h; i++) {
      const px = x + Math.sin(i / 6 + x) * 3;
      s.rect(px, 84 - i, 2, 1, m, { tone: 2 });
      if (i % 7 === 3) s.poly([[px, 84 - i], [px + 8, 80 - i], [px + 2, 86 - i]], m, { shade: "flat", tone: 3, contour: "none" });
      if (i % 7 === 6) s.poly([[px, 84 - i], [px - 7, 80 - i], [px, 86 - i]], m, { shade: "flat", tone: 1, contour: "none" });
    }
  }
  // A sunken chest of tangled bulbs, and bubbles.
  for (let i = 0; i < 46; i++) {
    const x = CX - 100 + hash(i, 6) * 200;
    const y = 8 + hash(i, 7) * 70;
    if (s.matAt(Math.round(x), Math.round(y)) !== WATER) continue;
    const r = hash(i, 8) > 0.75 ? 2.6 : 1.2;
    s.arc(x, y, r, 0, 360, WATER, 4);
  }
  // The lights: nearly all of them dead.
  const maybe = (n: number) => (i: number) => (hash(i, n) > 0.78 ? BULBS[i % 4]! : c.off);
  garland(s, CX - 100, CX - 14, 9, 17, maybe(3));
  garland(s, CX - 40, CX + 52, 5, 25, maybe(5));
  garland(s, CX + 10, CX + 108, 8, 14, maybe(9));
  garland(s, 60, 150, 26, 12, maybe(12));
  garland(s, 334, 430, 24, 13, maybe(14));
}

/** 9. A toy factory that only makes one toy. */
function toyFactory(s: Sprite, wall: Material) {
  const STEEL = material("arena-steelblue", ["#141b2a", "#1f2a3d", "#2d3d55", "#415673", "#6885a5"], { shiny: true });
  for (let x = 0; x < ARENA_W; x += 30) s.rect(x, 0, 2, HORIZON, wall, { tone: 0 });
  pool(s, CX, 30, 130, 60, wall);
  const soldier = (x: number, base: number, k = 1) => {
    s.rect(x - 2 * k, base - 5 * k, 4 * k, 5 * k, IRON, { tone: 1 });
    s.rect(x - 3 * k, base - 11 * k, 6 * k, 6 * k, STEEL, { tone: 3 });
    s.rect(x - 1, base - 11 * k, 2, 6 * k, BRASS, { tone: 3 });
    s.rect(x - 2 * k, base - 15 * k, 4 * k, 4 * k, PAPER, { tone: 4 });
    s.rect(x - 2 * k, base - 21 * k, 4 * k, 6 * k, STEEL, { tone: 1 });
    s.rect(x - 2 * k, base - 16 * k, 4 * k, 1 * k, BRASS, { tone: 3 });
  };
  // The press that stamps them out.
  s.rect(CX - 44, 0, 88, 26, STEEL, { tone: 2 });
  s.rect(CX - 44, 0, 3, 26, STEEL, { tone: 4 });
  s.rect(CX + 41, 0, 3, 26, STEEL, { tone: 0 });
  s.rect(CX - 48, 24, 96, 6, STEEL, { tone: 3 });
  s.rect(CX - 48, 29, 96, 1, STEEL, { tone: 0 });
  for (let i = -3; i <= 3; i++) s.ball(CX + i * 12, 14, 3, 3, [c.lime, c.amber, c.lime, c.rose, c.lime, c.amber, c.lime][i + 3]!, { contour: "none" });
  for (const x of [CX - 28, CX, CX + 28]) {
    s.rect(x - 3, 30, 6, 8, STEEL, { tone: 3 });
    s.rect(x - 9, 37, 18, 4, STEEL, { tone: 4 });
  }
  // Two conveyors of identical soldiers.
  for (const [y, off] of [[78, 0], [44, 11]] as const) {
    for (let x = off; x < ARENA_W; x += 22) {
      if (y === 44 && Math.abs(x - CX) < 66) continue;
      soldier(x, y);
    }
    const span: Array<[number, number]> = y === 44 ? [[0, CX - 62], [CX + 62, CX - 62]] : [[0, ARENA_W]];
    for (const [x0, w] of span) {
      s.rect(x0, y, w, 5, IRON, { tone: 1 });
      s.rect(x0, y, w, 1, STEEL, { tone: 4 });
      for (let x = x0 + 4; x < x0 + w; x += 9) s.ball(x, y + 3, 2, 2, STEEL, { tone: 3, contour: "none" });
    }
  }
  // Boxes ready to ship.
  for (const [x, w, h] of [[20, 20, 18], [44, 24, 24], [404, 26, 26], [434, 20, 18]] as const) giftBox(s, x, 44, w, h, RED, GOLDCLOTH);
  for (let x = 6; x < ARENA_W; x += 52) if (Math.abs(x + 20 - CX) > 70) lamp(s, x + 20, 1, [wall, STEEL], 9);
}

/** 10. The throne hall, with a velvet rope for everyone else. */
function throneHall(s: Sprite, wall: Material) {
  const MARBLE = material("arena-marble", ["#182a26", "#243f38", "#375a50", "#55806f", "#8fb39b"], { shiny: true });
  pool(s, CX, 36, 100, 60, wall);
  // Stained glass behind the throne.
  s.ball(CX, 30, 34, 30, BRASS, { tone: 2, contour: "none" });
  s.rect(CX - 34, 30, 68, 54, BRASS, { tone: 2 });
  const panes = [RED, GREEN, GOLDCLOTH, PURPLE, ICE];
  for (let y = 2; y < 84; y++) {
    for (let x = CX - 31; x < CX + 31; x++) {
      const dx = (x - CX) / 31;
      if (y < 30 && dx * dx + ((y - 30) / 27) ** 2 > 1) continue;
      const a = Math.atan2(y - 34, x - CX);
      const r = Math.hypot(x - CX, y - 34);
      const wedge = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12);
      const ring = Math.floor(r / 10);
      const edge = r % 10 < 1.1 || Math.abs((((a + Math.PI) / (Math.PI * 2)) * 12) % 1) * r < 1.6;
      if (edge) s.px(x, y, IRON, 0);
      else s.px(x, y, panes[(wedge * 2 + ring * 3) % panes.length]!, 2 + ((wedge + ring) % 2));
    }
  }
  // Columns.
  for (const x of [CX - 62, CX + 62, CX - 122, CX + 122, 60, 420]) {
    s.rect(x - 8, 8, 16, 76, MARBLE, { tone: 2 });
    s.rect(x - 8, 8, 3, 76, MARBLE, { tone: 3 });
    s.rect(x - 4, 8, 1, 76, MARBLE, { tone: 1 });
    s.rect(x + 1, 8, 1, 76, MARBLE, { tone: 1 });
    s.rect(x + 5, 8, 3, 76, MARBLE, { tone: 0 });
    s.rect(x - 11, 4, 22, 5, BRASS, { tone: 3 });
    s.rect(x - 11, 78, 22, 6, BRASS, { tone: 2 });
    s.rect(x - 11, 4, 22, 1, BRASS, { tone: 4 });
  }
  // Banners between them, a wedge of cheese on each.
  for (const x of [CX - 92, CX + 92, 32, 448]) {
    s.poly([[x - 13, 6], [x + 13, 6], [x + 13, 52], [x, 60], [x - 13, 52]], RED, { shade: "flat", tone: 2, contour: "none" });
    s.rect(x - 13, 6, 2, 46, RED, { tone: 3 });
    s.rect(x - 13, 6, 26, 3, GOLDCLOTH, { tone: 3 });
    s.line(x - 13, 52, x, 60, GOLDCLOTH, 3);
    s.line(x, 60, x + 13, 52, GOLDCLOTH, 2);
    s.poly([[x - 9, 36], [x + 8, 24], [x + 9, 36]], GOLDCLOTH, { shade: "flat", tone: 4, contour: "none" });
    s.rect(x - 9, 36, 18, 5, GOLDCLOTH, { tone: 3 });
    s.ball(x + 3, 33, 1.6, 1.6, GOLDCLOTH, { tone: 1, contour: "none" });
    s.ball(x - 3, 39, 1.4, 1.4, GOLDCLOTH, { tone: 1, contour: "none" });
  }
  // Drapes and a chandelier.
  for (let i = 0; i < 9; i++) {
    const x0 = i * 60 - 30;
    for (let x = 0; x < 60; x++) s.rect(x0 + x, 0, 1, 2 + Math.sin((x / 60) * Math.PI) * 6, RED, { tone: x % 10 < 5 ? 2 : 1 });
  }
  // The velvet rope everyone else stands behind.
  for (let x = 14; x < ARENA_W; x += 36) {
    s.rect(x - 1, 58, 3, 26, BRASS, { tone: 3 });
    s.ball(x + 0.5, 56, 3, 3, BRASS, { contour: "none" });
    for (let i = 0; i < 36; i++) s.rect(x + i, 60 + Math.sin((i / 36) * Math.PI) * 9, 1, 3, RED, { tone: 3 });
  }
}

/** 11. The Wrapping Saloon at sundown. */
function saloon(s: Sprite, wall: Material) {
  const bands: Array<[number, string]> = [[0, "#1a1233"], [16, "#2b1a45"], [32, "#46234f"], [46, "#6d2f50"], [58, "#9a4549"], [68, "#c76646"], [76, "#e08d4f"]];
  const mats = bands.map(([, hex]) => flat(hex));
  for (let y = 0; y < HORIZON; y++) {
    for (let x = 0; x < ARENA_W; x++) {
      let i = 0;
      while (i + 1 < bands.length && y >= bands[i + 1]![0]) i++;
      const next = bands[i + 1];
      const v = next ? (y - bands[i]![0]) / (next[0] - bands[i]![0]) : 0;
      s.px(x, y, next && dither(x, y, v) ? mats[i + 1]! : mats[i]!);
    }
  }
  for (let i = 0; i < 60; i++) {
    const y = hash(i, 101) * 30;
    s.px(hash(i, 100) * ARENA_W, y, hash(i, 102) > 0.5 ? c.star : c.pink);
  }
  // The sun, banded, going down.
  for (let y = 26; y < 84; y++) {
    const w = Math.sqrt(Math.max(0, 1 - ((y - 58) / 30) ** 2)) * 30;
    if (y > 56 && (y - 56) % 6 < Math.min(3, (y - 50) / 8)) continue;
    if (w > 0) s.rect(CX - w, y, w * 2, 1, y < 46 ? c.glow : y < 60 ? c.gold : c.flame);
  }
  for (const [x, w, h] of [[CX - 92, 44, 26], [CX + 96, 52, 30], [10, 60, 22], [470, 50, 24]] as const) {
    s.poly([[x - w / 2, 84], [x - w * 0.36, 84 - h], [x + w * 0.34, 84 - h], [x + w / 2, 84]], SAND, { shade: "flat", tone: 1, contour: "none" });
    s.poly([[x - w / 2, 84], [x - w * 0.36, 84 - h], [x - w * 0.1, 84 - h], [x - w * 0.16, 84]], SAND, { shade: "flat", tone: 2, contour: "none" });
  }
  s.rect(0, 79, ARENA_W, 5, SAND, { tone: 1 });
  s.rect(0, 79, ARENA_W, 1, SAND, { tone: 3 });
  // Cacti wearing the lights.
  for (const [x, h] of [[CX - 58, 42], [CX + 64, 36], [160, 26], [318, 30]] as const) {
    s.limb(x, 84, x, 84 - h, 5, 4.4, PINE, { bias: 0.1 });
    s.limb(x, 84 - h * 0.45, x - 11, 84 - h * 0.5, 2.8, 2.8, PINE, { bias: 0.1 });
    s.limb(x - 11, 84 - h * 0.5, x - 11, 84 - h * 0.78, 2.8, 2.4, PINE, { bias: 0.1 });
    s.limb(x, 84 - h * 0.6, x + 10, 84 - h * 0.62, 2.6, 2.6, PINE, { bias: 0.05 });
    s.limb(x + 10, 84 - h * 0.62, x + 10, 84 - h * 0.92, 2.6, 2.2, PINE, { bias: 0.05 });
    for (let i = 3; i < h; i += 7) s.rect(x - 2 + ((i / 7) & 1) * 3, 84 - i, 2, 2, BULBS[Math.floor(i / 7) % 4]!);
    s.ball(x, 84 - h - 5, 3, 3, c.gold, { contour: "none" });
  }
  // The shopfronts.
  for (const [x0, w, m] of [[70, 74, WOOD], [348, 76, WOOD]] as const) {
    s.rect(x0, 18, w, 66, m, { tone: 2 });
    for (let y = 22; y < 84; y += 5) s.rect(x0, y, w, 1, m, { tone: 1 });
    s.rect(x0, 18, 2, 66, m, { tone: 4 });
    s.poly([[x0 - 4, 18], [x0 + 10, 6], [x0 + w - 10, 6], [x0 + w + 4, 18]], m, { shade: "flat", tone: 3, contour: "none" });
    s.rect(x0 - 5, 17, w + 10, 3, m, { tone: 4 });
    s.rect(x0 + 8, 26, 18, 16, c.glow);
    s.rect(x0 + w - 26, 26, 18, 16, c.glow);
    for (const wx of [x0 + 8, x0 + w - 26]) {
      s.rect(wx + 8, 26, 2, 16, m, { tone: 1 });
      s.rect(wx, 33, 18, 2, m, { tone: 1 });
    }
    // Batwing doors.
    s.rect(x0 + w / 2 - 12, 48, 24, 36, m, { tone: 0 });
    s.slab(x0 + w / 2 - 12, 54, 11, 20, 3, BISCUIT, { contour: "shadow" });
    s.slab(x0 + w / 2 + 1, 54, 11, 20, 3, BISCUIT, { contour: "shadow" });
    garland(s, x0, x0 + w, 20, 5);
  }
  for (const [x, w, h, b, r] of [[34, 26, 22, RED, GOLDCLOTH], [16, 16, 14, GREEN, RED], [146, 15, 12, GREEN, GOLDCLOTH], [330, 14, 13, RED, ICING], [430, 26, 24, GREEN, GOLDCLOTH], [458, 16, 15, RED, ICING]] as const) giftBox(s, x, 84, w, h, b, r, 2);
  void wall;
}

/** 12. The North Pole Runtime itself: the server palace at the end of the run. */
function runtimePalace(s: Sprite, wall: Material) {
  for (let x = 0; x < ARENA_W; x += 24) s.rect(x, 0, 1, HORIZON, wall, { tone: 0 });
  pool(s, CX, 34, 130, 62, wall, 1, 1.2);
  // The rose window, a snowflake gear with the aurora behind it.
  const r = 34;
  const cy = 38;
  s.ball(CX, cy, r + 5, r + 5, ICE, { tone: 2, contour: "none" });
  s.ball(CX, cy, r + 3, r + 3, ICE, { tone: 0, contour: "none" });
  const AUR = material("arena-violet", ["#120f33", "#1f1a52", "#352c80", "#5746b8", "#8f7af0"], { shiny: true });
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = CX - r; x <= CX + r; x++) {
      const dx = x + 0.5 - CX;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const v = (y - (cy - r) + Math.sin(x / 9 + 1.2) * 6 + Math.sin(x / 4) * 2) / (2 * r);
      let tone = v < 0.22 ? 1 : v < 0.4 ? 3 : v < 0.54 ? 2 : v < 0.7 ? 1 : 0;
      if (tone === 3 && dither(x, y, 0.35)) tone = 4;
      s.px(x, y, v < 0.3 || v > 0.62 ? AUR : GLASS, tone);
    }
  }
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    s.line(CX, cy, CX + Math.cos(a) * r, cy + Math.sin(a) * r, ICE, 2, 2);
    for (const d of [0.5, 0.74]) {
      const bx = CX + Math.cos(a) * r * d;
      const by = cy + Math.sin(a) * r * d;
      for (const t of [-0.8, 0.8]) s.line(bx, by, bx + Math.cos(a + t) * 7, by + Math.sin(a + t) * 7, ICE, 3, 1);
    }
  }
  s.ball(CX, cy, 6, 6, ICE, { tone: 1, contour: "none" });
  s.ball(CX, cy, 4, 4, c.violet, { contour: "none" });
  s.arc(CX, cy, r + 4, 180, 300, ICE, 4);
  // Racks, wall to wall.
  const rack = (x: number, top: number, w: number) => {
    const h = HORIZON - top;
    s.rect(x, top, w, h, RACK, { tone: 2 });
    s.rect(x, top, 1, h, RACK, { tone: 4 });
    s.rect(x + w - 1, top, 1, h, RACK, { tone: 0 });
    for (let y = top + 3; y < HORIZON - 2; y += 6) {
      s.rect(x + 2, y, w - 4, 4, RACK, { tone: 1 });
      s.rect(x + 2, y + 4, w - 4, 1, RACK, { tone: 0 });
      for (let lx = x + 3; lx < x + w - 3; lx += 2) {
        const v = hash(lx, y);
        if (v < 0.2) s.px(lx, y + 1, hash(lx + 7, y) > 0.7 ? c.violet : LEDS[Math.floor(hash(lx + 7, y) * 4)]!);
        else if (v < 0.5) s.px(lx, y + 2, RACK, 3);
      }
    }
    s.rect(x - 1, top - 2, w + 2, 3, ICE, { tone: 2 });
    s.rect(x, top - 3, w - 3, 1, ICE, { tone: 4 });
    icicles(s, x + 2, x + w - 1, top + 1);
  };
  for (const x of [8, 34, 60, 92, 118, 144, 172]) rack(x, 18 + ((x / 2) % 3) * 3, 24);
  for (const x of [284, 312, 338, 364, 396, 422, 448]) rack(x, 18 + ((x / 2) % 3) * 3, 24);
  // Two searchlights finding the ring.
  for (const side of [-1, 1]) {
    s.shift((x, y) => {
      const centre = CX + side * (150 - y * 0.95);
      return y < HORIZON && Math.abs(x - centre) < 5 + y * 0.16 && dither(x, y, 0.62);
    }, 1, [wall, RACK, ICE]);
    s.rect(CX + side * 150 - 6, 0, 12, 7, IRON, { tone: 2 });
    s.rect(CX + side * 150 - 5, 7, 10, 2, c.hot);
  }
  s.rect(0, 0, ARENA_W, 4, RACK, { tone: 0 });
  icicles(s, 2, ARENA_W, 4, 7);
}

/* ------------------------------------------------------------- the themes */

export const ARENAS: readonly Theme[] = [
  { id: "frank-n-checkpoint", place: "a clockmaker's workshop with shelves of save cartridges", wall: ["#0a0f22", "#101833", "#182346", "#22305c", "#2f4176"], floor: ["#171a2e", "#21253f", "#2d3252", "#3b4168", "#4d5480"], rope: ["#2b1020", "#4a1a2c", "#70263a", "#963045", "#c05060"], post: ["#3a2a1c", "#6b4a26", "#a9792f", "#d9a84a", "#f5c66a"], draw: workshop },
  { id: "cole-hardstop", place: "the boiler room under the naughty list, furnace lit", wall: ["#120a0e", "#1e1014", "#2f181b", "#452422", "#613529"], floor: ["#1a1116", "#28181d", "#392225", "#50302e", "#6d4438"], rope: ["#33180d", "#5c2a12", "#8f4419", "#c7682a", "#f2a94b"], post: ["#15161d", "#242732", "#394050", "#566073", "#8390a3"], draw: boilerRoom },
  { id: "don-delegato", place: "a corner office with a night skyline", wall: ["#0a1a1d", "#10282b", "#183a3d", "#235254", "#347070"], floor: ["#0f2023", "#173034", "#214347", "#2e5a5d", "#427676"], rope: ["#3a2a14", "#64491c", "#967028", "#c79a41", "#f5c66a"], post: ["#2a1d49", "#403070", "#5b4797", "#7c65bd", "#a893df"], draw: cornerOffice },
  { id: "flurry-the-listener", place: "a frozen lake under the aurora", wall: ["#060b1d", "#0a1330", "#101d45", "#192c5f", "#25407e"], floor: ["#1d3556", "#2c4e76", "#41709b", "#639ac0", "#9fcbe0"], rope: ["#0d3a3f", "#14585a", "#1f7f7a", "#38aba0", "#7fdccb"], post: ["#26375a", "#3c5680", "#5f81ab", "#92b4d0", "#e4f1f6"], draw: frozenLake },
  { id: "snooze-bruise", place: "a bedroom at midnight with a crescent moon in the window", wall: ["#0d0b24", "#151237", "#201b4d", "#2d2766", "#3f3783"], floor: ["#1b1536", "#28204d", "#392f69", "#4d4188", "#675aa8"], rope: ["#2c2350", "#47397a", "#6654a4", "#8c78cc", "#bba9ee"], post: ["#3a2a1c", "#6b4a26", "#a9792f", "#d9a84a", "#f5c66a"], draw: bedroom },
  { id: "mutex-twins", place: "a gingerbread street, two front doors on one house", wall: ["#120a24", "#1c1036", "#2a194c", "#3c2565", "#523480"], floor: ["#3a2038", "#55304e", "#764767", "#9a6581", "#c08fa1"], rope: ["#4a1220", "#7a1e30", "#b32f44", "#dc5b66", "#f49c9c"], post: ["#6b6478", "#918a9b", "#b8b1bd", "#dad4d8", "#f7f1ee"], draw: gingerbread },
  { id: "turbo-dasher", place: "a night runway with sleighs in the holding pattern", wall: ["#050f1a", "#08192a", "#0d273d", "#143a54", "#1f526f"], floor: ["#0c161e", "#14232d", "#1e333f", "#2b4754", "#3d606e"], rope: ["#23350f", "#3b5a17", "#5c8a24", "#86bf3d", "#b9ed72"], post: ["#33240f", "#5a3f18", "#8f6726", "#c9963d", "#f5c66a"], draw: runway },
  { id: "mash-kraken", place: "a sunken grotto strung with fairy lights that will not come on", wall: ["#041318", "#071e25", "#0c2d35", "#134049", "#1e5a62"], floor: ["#07242b", "#0c363e", "#144d55", "#1f6a70", "#339090"], rope: ["#33123a", "#571e5c", "#832f82", "#b04da6", "#dc84cb"], post: ["#0b3a36", "#12564d", "#1c7a69", "#33a389", "#6fd4b3"], draw: grotto },
  { id: "copycat-carl", place: "a toy factory that only makes one toy", wall: ["#1a0a10", "#291019", "#3d1924", "#562633", "#743846"], floor: ["#1f1a26", "#2d2736", "#3f3849", "#554c60", "#71677c"], rope: ["#0f3040", "#17495e", "#236b85", "#3b97b0", "#79cfe0"], post: ["#3a2a1c", "#6b4a26", "#a9792f", "#d9a84a", "#f5c66a"], draw: toyFactory },
  { id: "king-queue", place: "a throne hall with a velvet rope for everyone else", wall: ["#07130f", "#0c2019", "#133025", "#1d4535", "#2b5f49"], floor: ["#12241d", "#1b372c", "#284f3f", "#3a6b56", "#548d72"], rope: ["#33230f", "#5a3d18", "#8a6226", "#c2933c", "#f5c66a"], post: ["#3a1220", "#5f1d30", "#8c2d42", "#b94759", "#e07c81"], draw: throneHall },
  { id: "batch-cassidy", place: "the Wrapping Saloon at sundown", wall: ["#1a1233", "#2b1a45", "#46234f", "#6d2f50", "#9a4549"], floor: ["#2d1a26", "#432735", "#5e3843", "#7e4e50", "#a26d62"], rope: ["#2a1a10", "#4a2f1a", "#744c28", "#a3713d", "#d3a25f"], post: ["#0b2a25", "#124036", "#1c5b4b", "#2c7d66", "#4aa587"], draw: saloon },
  { id: "santa", place: "the North Pole Runtime, a frozen server palace", wall: ["#0a0a1f", "#110f30", "#1a1846", "#26235f", "#363180"], floor: ["#131534", "#1c204a", "#293065", "#3a4583", "#5262a5"], rope: ["#2b1020", "#4a1a2c", "#7c2a40", "#b93646", "#e06a72"], post: ["#33240f", "#5a3f18", "#a9792f", "#d9a84a", "#f5c66a"], draw: runtimePalace },
];

/** The wall and set pieces, floor line and below left empty. */
export function drawBack(theme: Theme): Sprite {
  const s = new Sprite(ARENA_W, ARENA_H);
  const wall = material(`wall-${theme.id}`, theme.wall);
  s.rect(0, 0, ARENA_W, HORIZON, wall, { tone: 1 });
  theme.draw(s, wall);
  // Set pieces may hang below the floor line; the ring layer covers it, but
  // the file should not carry pixels nobody can see.
  for (let y = HORIZON; y < ARENA_H; y++) for (let x = 0; x < ARENA_W; x++) s.erase(x, y);
  return s;
}

/** The mat, ropes and posts: everything in front of the crowd. */
export function drawRing(theme: Theme): Sprite {
  const s = new Sprite(ARENA_W, ARENA_H);
  const FLOOR = material(`floor-${theme.id}`, theme.floor);
  const ROPE = material(`rope-${theme.id}`, theme.rope, { shiny: true });
  const POST = material(`post-${theme.id}`, theme.post, { shiny: true });
  s.rect(0, HORIZON, ARENA_W, ARENA_H - HORIZON, FLOOR, { tone: 1 });
  s.shift((x, y) => dither(x, y, 1.35 - Math.hypot((x - CX) / 170, (y - 104) / 26)), 1, FLOOR);
  s.shift((x, y) => dither(x, y, 0.95 - Math.hypot((x - CX + 6) / 96, (y - 106) / 17)), 1, FLOOR);
  for (let k = -12; k <= 12; k++) s.line(CX + k * 22, HORIZON + 3, CX + k * 44, ARENA_H - 1, FLOOR, 1, 1, FLOOR);
  for (const y of [HORIZON + 8, HORIZON + 19, HORIZON + 34]) s.line(0, y, ARENA_W, y, FLOOR, 1, 1, FLOOR);
  // The snowflake-gear emblem on the mat.
  for (const [rx, ry, tone] of [[64, 13, 4], [62, 12.4, 3], [52, 10.5, 3]] as const) s.arc(CX, 107, rx, 0, 360, FLOOR, Math.min(3, tone), ry);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    s.line(CX + Math.cos(a) * 9, 107 + Math.sin(a) * 2, CX + Math.cos(a) * 52, 107 + Math.sin(a) * 10.5, FLOOR, 3, 1);
    for (const t of [-0.6, 0.6]) s.line(CX + Math.cos(a) * 34, 107 + Math.sin(a) * 6.9, CX + Math.cos(a + t * 0.4) * 46, 107 + Math.sin(a + t * 0.4) * 9.3, FLOOR, 3, 1);
  }
  // Apron.
  s.rect(0, HORIZON, ARENA_W, 1, POST, { tone: 4 });
  s.rect(0, HORIZON + 1, ARENA_W, 1, POST, { tone: 2 });
  s.rect(0, HORIZON + 2, ARENA_W, 1, FLOOR, { tone: 0 });
  // Ropes: lit above, dark below, with a slight sag between the posts.
  for (const [i, y] of [57, 66, 75].entries()) {
    for (let x = 0; x < ARENA_W; x++) {
      const t = ((x - 56) % 184) / 184;
      const sag = x > 56 && x < 424 ? Math.sin(Math.max(0, t) * Math.PI) * 1.4 : 0;
      const yy = Math.round(y + sag);
      const wrap = (x + i * 17) % 46 < 3;
      s.px(x, yy, wrap ? POST : ROPE, 4);
      s.px(x, yy + 1, wrap ? POST : ROPE, 2);
      s.px(x, yy + 2, ROPE, 0);
    }
  }
  for (const x of [54, 420]) {
    for (let y = 48; y < 96; y++) {
      for (let dx = 0; dx < 7; dx++) {
        const stripe = Math.floor((y + dx) / 4) % 2 === 0;
        s.px(x + dx, y, stripe ? ROPE : POST, dx === 0 ? 4 : dx >= 5 ? 0 : dx < 3 ? 3 : 2);
      }
    }
    s.ball(x + 3.5, 45, 5, 5, POST, { contour: "none" });
    s.rect(x - 1, 95, 9, 3, FLOOR, { tone: 0 });
  }
  return s;
}

/**
 * The crowd: two frames side by side vertically in one sheet, so a CSS step
 * can make them bounce. Elves, penguins, snowmen, gingerbread people and
 * reindeer, dark enough to stay behind the fighters.
 */
export function drawCrowd(): Sprite {
  const s = new Sprite(ARENA_W, CROWD_H * 2);
  const FUR = [
    material("crowd-a", ["#090c1c", "#0f152c", "#18213f", "#263458", "#3b4f7a"]),
    material("crowd-b", ["#0b0a1a", "#14122a", "#201d3f", "#302c58", "#484279"]),
    material("crowd-c", ["#080f18", "#0d1a27", "#152839", "#213b50", "#33566f"]),
  ];
  const HAT = [
    material("crowd-red", ["#1a0b18", "#2a1022", "#40182c", "#5b2438", "#7d3a48"]),
    material("crowd-green", ["#09181a", "#0d2526", "#143734", "#1e5047", "#306c5c"]),
    material("crowd-gold", ["#1f1818", "#33261e", "#4e3a26", "#6f5532", "#977748"]),
  ];
  const TRIM = material("crowd-trim", ["#202a45", "#303e5e", "#46587c", "#66799b", "#90a3bb"]);
  for (let frame = 0; frame < 2; frame++) {
    const base = (frame + 1) * CROWD_H;
    for (const [row, y0, step, k] of [[0, -13, 13, 0.86], [1, 0, 14, 1]] as const) {
      for (let i = -1; i * step < ARENA_W + step; i++) {
        const seed = i + row * 100;
        const x = i * step + (row ? 0 : 6) + Math.round(hash(seed, 1) * 3);
        const up = (hash(seed, 2) > 0.5) === (frame === 1) ? 2 : 0;
        const y = base + y0 - 5 - up;
        const fur = FUR[Math.floor(hash(seed, 3) * 3)]!;
        const hat = HAT[Math.floor(hash(seed, 4) * 3)]!;
        const kind = Math.floor(hash(seed, 5) * 5);
        const r = 4.6 * k;
        const clip = (fn: () => void) => fn();
        clip(() => {
          s.ball(x, y + 8, 6.4 * k, 7, fur, { bias: -0.3, contour: "none" });
          s.ball(x, y, r, r, kind === 2 ? TRIM : fur, { bias: kind === 2 ? -0.55 : -0.1, contour: "none" });
          if (kind === 0 || kind === 2) {
            s.poly([[x - r, y - 2], [x + r, y - 2], [x + 3 + (seed % 2 ? -5 : 2), y - 11 * k]], hat, { shade: "flat", tone: 2, contour: "none" });
            s.rect(x - r, y - 3, r * 2, 2, TRIM, { tone: 2 });
            s.ball(x + 3 + (seed % 2 ? -5 : 2), y - 11 * k, 1.5, 1.5, TRIM, { tone: 3, contour: "none" });
          } else if (kind === 1) {
            for (const d of [-1, 1]) {
              s.line(x + d * 3, y - 4, x + d * 6, y - 10, HAT[2]!, 2, 1);
              s.line(x + d * 5, y - 8, x + d * 8, y - 9, HAT[2]!, 2, 1);
            }
          } else if (kind === 3) {
            s.poly([[x - r - 4, y], [x - r + 1, y - 3], [x - r + 1, y + 2]], fur, { shade: "flat", tone: 3, contour: "none" });
            s.poly([[x + r + 4, y], [x + r - 1, y - 3], [x + r - 1, y + 2]], fur, { shade: "flat", tone: 2, contour: "none" });
            s.rect(x - r, y - 5, r * 2, 3, hat, { tone: 2 });
          } else {
            s.rect(x - r, y - 6, r * 2, 3, hat, { tone: 3 });
            s.rect(x - r + 1, y - 9, r * 2 - 2, 3, hat, { tone: 2 });
          }
          // Hands up on the beat.
          if (up && hash(seed, 6) > 0.45) {
            for (const d of [-1, 1]) {
              s.limb(x + d * 5, y + 6, x + d * 7.5, y - 3, 1.5, 1.3, fur, { bias: 0.1, contour: "none" });
              s.ball(x + d * 7.5, y - 4, 1.8, 1.8, hat, { tone: 3, contour: "none" });
            }
          }
        });
      }
      // The back row sits in the dark.
      if (row === 0) s.shift((_x, y) => y >= base - CROWD_H && y < base, -1);
    }
    // Nothing may leak into the other frame.
    if (frame === 0) for (let y = CROWD_H; y < CROWD_H * 2; y++) for (let x = 0; x < ARENA_W; x++) s.erase(x, y);
  }
  return s;
}

/** All three layers in one image, for the title art, the dossier and previews. */
export function drawComposite(id: string): Sprite {
  const theme = ARENAS.find((t) => t.id === id);
  if (!theme) throw new Error(`no arena ${id}`);
  const s = drawBack(theme);
  const crowd = drawCrowd();
  for (let y = 0; y < CROWD_H; y++) {
    for (let x = 0; x < ARENA_W; x++) {
      const m = crowd.matAt(x, y);
      if (m) s.px(x, HORIZON - CROWD_H + y, m, crowd.t[y * crowd.w + x]!);
    }
  }
  s.blit(drawRing(theme));
  return s;
}
