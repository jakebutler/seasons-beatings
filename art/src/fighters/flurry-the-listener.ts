/**
 * Flurry the Listener (wait for event): a tall, patient snowman with an
 * hourglass figure, a teal scarf, ivory gloves and earmuffs. One glove is
 * always cupped to the side of his head: he is waiting to hear from you.
 */
import { M, MAX_COLOURS, cell, type FighterArt } from "../lib/kit";
import { flat, material, type Sprite } from "../lib/sprite";

const SNOW = M.snow;
const SCARF = material("flurry-scarf", "#2c9c94");
const GLOVE = M.ivory;
const TWIG = material("flurry-twig", "#7d5338");
const BAND = M.steel;
const GOLD = M.gold;
const COAL = M.eye;
const SAND = flat("#65dde5");

function glove(s: Sprite, cx: number, cy: number, r: number, thumb: -1 | 1) {
  s.part(() => {
    s.ball(cx, cy, r, r, GLOVE);
    s.ball(cx + thumb * r * 0.65, cy - r * 0.45, r * 0.42, r * 0.42, GLOVE);
  });
  // Cuff seam.
  s.shift(
    (x, y) => y === Math.round(cy + r * 0.5) && Math.abs(x - cx) < r - 1.5,
    -1,
    GLOVE,
  );
}

/** Hourglass brooch: gold frame, sand running through. Seven by nine. */
function hourglass(s: Sprite, x: number, y: number) {
  s.stamp(
    x,
    y,
    [
      "GGGGGGG",
      "G.....G",
      ".GsssG.",
      "..GsG..",
      "...s...",
      "..G.G..",
      ".G.s.G.",
      "GsssssG",
      "GGGGGGG",
    ],
    { G: [GOLD, 2], s: SAND },
  );
  s.px(x + 1, y, GOLD, 3).px(x + 2, y, GOLD, 3);
}

function earmuffs(s: Sprite, hx: number, hy: number, tilt = 0) {
  // Band over the crown, then a muff on each side.
  s.arc(hx, hy, 12, 205 + tilt, 335 + tilt, BAND, 2, 11.5);
  s.arc(hx, hy, 13, 205 + tilt, 335 + tilt, BAND, 3, 12.5);
  const a = (tilt * Math.PI) / 180;
  const lx = hx - Math.cos(a) * 11.5;
  const ly = hy + 1 - Math.sin(a) * 11.5;
  const rx = hx + Math.cos(a) * 11.5;
  const ry = hy + 1 + Math.sin(a) * 11.5;
  s.ball(lx, ly, 4.4, 5.6, SCARF);
  s.ball(rx, ry, 4.4, 5.6, SCARF);
}

function face(
  s: Sprite,
  hx: number,
  hy: number,
  mood: "calm" | "wait" | "hit" | "out",
) {
  if (mood === "wait") {
    // Eyes shut, brows up, the same small smile: he can do this all winter.
    for (const ox of [-7, 3]) {
      s.stamp(hx + ox, hy - 2, ["#...#", ".###."], { "#": COAL });
    }
    s.rect(hx - 7, hy - 7, 4, 1, SNOW, { tone: 0 });
    s.rect(hx + 3, hy - 7, 4, 1, SNOW, { tone: 0 });
    s.rect(hx - 1, hy + 2, 2, 2, COAL);
    s.stamp(hx - 4, hy + 5, ["#......#", ".#....#.", "..####.."], { "#": COAL });
  } else if (mood === "calm") {
    // Calm coal eyes, relaxed brows set high, and a small patient smile.
    for (const ox of [-6, 3]) {
      s.rect(hx + ox, hy - 3, 3, 4, COAL);
      s.px(hx + ox, hy - 3, M.white);
    }
    s.rect(hx - 7, hy - 7, 4, 1, SNOW, { tone: 0 });
    s.rect(hx + 3, hy - 7, 4, 1, SNOW, { tone: 0 });
    s.rect(hx - 1, hy + 2, 2, 2, COAL);
    s.stamp(hx - 4, hy + 5, ["#......#", ".#....#.", "..####.."], { "#": COAL });
  } else if (mood === "hit") {
    s.stamp(hx - 7, hy - 3, ["#...", ".#..", "..#.", ".#..", "#..."], { "#": COAL });
    s.stamp(hx + 3, hy - 3, ["...#", "..#.", ".#..", "..#.", "...#"], { "#": COAL });
    s.rect(hx - 1, hy + 2, 2, 2, COAL);
    s.stamp(hx - 2, hy + 5, [".##.", "#..#", "#..#", ".##."], { "#": COAL });
  } else {
    const x5 = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];
    s.stamp(hx - 8, hy - 3, x5, { "#": COAL });
    s.stamp(hx + 3, hy - 3, x5, { "#": COAL });
    s.rect(hx - 1, hy + 3, 2, 2, COAL);
    s.stamp(hx - 4, hy + 7, ["..####..", ".#....#."], { "#": COAL });
  }
}

function scarf(s: Sprite, x: number, y: number, fling: number) {
  // Tail first, then the wrap over it.
  s.poly(
    [
      [x, y + 3],
      [x + 6, y + 4],
      [x + 4 - fling, y + 20 - Math.abs(fling) * 0.5],
      [x - 2 - fling, y + 19 - Math.abs(fling) * 0.5],
    ],
    SCARF,
  );
  s.slab(x, y, 22, 7, 3.2, SCARF);
  // Knit bands.
  s.shift((px, py) => py >= y && py <= y + 22 && (px + py) % 4 === 0, -1, SCARF);
  // Fringe.
  const fy = Math.round(y + 20 - Math.abs(fling) * 0.5);
  for (let i = 0; i < 3; i++) s.px(Math.round(x - 1 - fling + i * 2), fy, SCARF, 1);
}

function standing(pose: "idle" | "hit" | "telegraph"): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const tele = pose === "telegraph";
  const lean = hit ? 2 : 0;

  // Twig arms behind the body. His left (our right) is cupped to his ear.
  if (hit) {
    s.limb(38 + lean, 45, 24, 36, 1.8, 1.5, TWIG);
    s.limb(60 + lean, 46, 78, 50, 1.8, 1.5, TWIG);
  } else if (tele) {
    // The telegraph: his right glove drawn back and up, in no hurry at all.
    s.limb(38, 46, 26, 43, 1.8, 1.6, TWIG);
    s.limb(26, 43, 19, 32, 1.6, 1.5, TWIG);
    s.limb(59, 45, 71, 37, 1.8, 1.6, TWIG);
    s.limb(71, 37, 72, 26, 1.6, 1.5, TWIG);
  } else {
    s.limb(38, 47, 27, 53, 1.8, 1.6, TWIG);
    s.limb(27, 53, 25, 48, 1.6, 1.5, TWIG);
    s.limb(59, 45, 70, 36, 1.8, 1.6, TWIG);
    s.limb(70, 36, 70, 25, 1.6, 1.5, TWIG);
  }

  // Hourglass figure: wide base, pinched waist, round chest.
  s.ball(48, 75.5, 14.8, 15.2, SNOW);
  s.ball(48 + lean, 48, 12, 13.6, SNOW);
  for (const by of [69, 76, 83]) s.rect(47, by, 2, 2, COAL);
  hourglass(s, 46 + lean, 43);

  // Telegraphing, he tips his head into the cupped glove to listen harder.
  const hx = hit ? 60 : tele ? 51 : 48;
  const hy = hit ? 15 : 18;
  if (hit) {
    // Snow bursts from the neck where the head has come loose.
    s.ball(51, 29, 3, 2.6, SNOW);
    s.ball(45, 26, 2.2, 2, SNOW);
    s.ball(56, 31, 1.8, 1.6, SNOW);
    s.px(40, 23, M.white).px(53, 22, M.white).px(43, 29, M.white);
  }
  scarf(s, 37 + lean, 29, hit ? -6 : 0);

  s.ball(hx, hy, 11.5, 11, SNOW);
  earmuffs(s, hx, hy, hit ? 16 : tele ? 9 : 0);
  // When hit the head has spun towards us a little; keep both eyes in the light.
  face(s, hit ? hx - 2 : hx, hy, hit ? "hit" : tele ? "wait" : "calm");

  // Gloves in front.
  if (hit) {
    glove(s, 21, 31, 7.5, 1);
    glove(s, 83, 52, 7.5, -1);
  } else if (tele) {
    glove(s, 17, 24, 8.6, 1);
    glove(s, 73, 19, 7, -1);
    // Louder now: two rings of ticks instead of one.
    s.px(83, 11, SAND).px(85, 16, SAND).px(83, 21, SAND);
    s.px(87, 7, SAND).px(90, 12, SAND).px(91, 17, SAND).px(89, 22, SAND).px(86, 26, SAND);
  } else {
    glove(s, 24, 43, 7.8, 1);
    // Cupped behind the ear, palm towards the head.
    glove(s, 70, 18, 7, -1);
    // Sound arriving: three small ticks, not letters.
    s.px(81, 10, SAND).px(83, 15, SAND).px(81, 20, SAND);
  }

  return s.finish().budget(MAX_COLOURS);
}

function defeated(): Sprite {
  // A heap of snow with the head on top, still wearing one earmuff.
  const s = cell();
  s.limb(22, 76, 10, 66, 1.8, 1.5, TWIG);
  s.limb(74, 78, 86, 70, 1.8, 1.5, TWIG);
  s.part(() => {
    s.ball(48, 82, 28, 9.5, SNOW);
    s.ball(36, 76, 13, 9, SNOW);
    s.ball(60, 78, 12, 8, SNOW);
  });
  s.rect(40, 80, 2, 2, COAL).rect(58, 84, 2, 2, COAL).rect(49, 86, 2, 2, COAL);
  // Scarf draped across the heap.
  s.poly(
    [
      [22, 74],
      [44, 66],
      [48, 71],
      [26, 80],
    ],
    SCARF,
  );
  s.shift((px, py) => py >= 64 && py <= 82 && (px + py) % 4 === 0, -1, SCARF);

  const hx = 56;
  const hy = 62;
  s.ball(hx, hy, 11.5, 11, SNOW);
  s.arc(hx, hy, 12, 230, 320, BAND, 2, 11.5);
  s.ball(hx + 11.5, hy + 2, 4.4, 5.6, SCARF);
  face(s, hx, hy, "out");

  glove(s, 9, 62, 7, 1);
  glove(s, 87, 67, 7, -1);
  // The other earmuff and the brooch have come off.
  s.ball(18, 86, 4.4, 4.2, SCARF);
  hourglass(s, 74, 82);
  s.stamp(40, 44, [".#.", "###", ".#."], { "#": SAND });
  s.stamp(68, 42, [".#.", "###", ".#."], { "#": [GOLD, 3] });
  s.px(54, 42, M.white);

  return s.finish().budget(MAX_COLOURS);
}

export const flurryTheListener: FighterArt = {
  id: "flurry-the-listener",
  method:
    "Procedural pixel drawing: three lit ellipsoids for the hourglass figure, capsule twig arms, hand-placed coal face, hourglass brooch and scarf knit.",
  poses: {
    idle: () => standing("idle"),
    hit: () => standing("hit"),
    defeated,
    telegraph: () => standing("telegraph"),
  },
};
