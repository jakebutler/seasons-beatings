/**
 * Don Delegato (invoke): a corporate elf executive in a purple pinstripe
 * robe. His own arms stay folded; four tiny assistant arms sprout from behind
 * him and do the work: two box, one takes notes, one is on the phone.
 */
import { FLOOR, M, MAX_COLOURS, cell, type FighterArt } from "../lib/kit";
import { material, type Sprite } from "../lib/sprite";

const ROBE = material("don-robe", "#6b3fa6");
// Pinstripes are the robe ramp moved up one step, so a stripe is always one
// tone lighter than the cloth under it and adds a single new colour.
const STRIPE = material("don-stripe", [
  ROBE.ramp[1]!,
  ROBE.ramp[2]!,
  ROBE.ramp[3]!,
  "#c9b0ee",
  "#c9b0ee",
]);
const SLEEVE = M.evergreen;
const LENS = M.snow;
const SKIN = M.skin;
const HAIR = M.obsidian;
const GLOVE = M.cranberry;
const PAPER = M.ivory;
const GOLD = M.gold;

type Hand = "glove" | "clipboard" | "phone" | "open";

/** One tiny assistant arm from the Don's back out to a hand at (hx, hy). */
function tinyArm(
  s: Sprite,
  from: readonly [number, number],
  elbow: readonly [number, number],
  hand: readonly [number, number],
  holds: Hand,
  /** Glove size; a glove thrown at the camera is drawn larger. */
  k = 1,
) {
  s.part(() => {
    s.limb(from[0], from[1], elbow[0], elbow[1], 2.6, 2.4, SLEEVE, { tone: 2 });
    s.limb(elbow[0], elbow[1], hand[0], hand[1], 2.4, 2.2, SLEEVE, { tone: 2 });
  });
  const [hx, hy] = hand;
  if (holds === "glove") {
    if (k === 1) {
      s.ball(hx, hy + 3.5, 3, 2, PAPER);
      s.part(() => {
        s.ball(hx, hy - 1, 5.2, 5, GLOVE);
        s.ball(hx + (hx < 48 ? 3.2 : -3.2), hy - 3.6, 2.2, 2.2, GLOVE);
      });
    } else {
      s.ball(hx + 3.5 * k, hy - 3 * k, 3, 2.4, PAPER);
      s.part(() => {
        s.ball(hx, hy, 5.2 * k, 5 * k, GLOVE);
        s.ball(hx + 3.2 * k, hy - 3 * k, 2.2 * k, 2.2 * k, GLOVE);
      });
    }
  } else if (holds === "clipboard") {
    const x = hx - 6;
    const y = hy - 9;
    s.slab(x, y, 11, 14, 1, PAPER);
    s.rect(x + 3, y - 1, 5, 3, GOLD, { tone: 2 });
    for (const ly of [5, 8, 11]) s.rect(x + 2, y + ly, 7, 1, PAPER, { tone: 0 });
    s.ball(hx, hy + 3, 2.4, 2.2, SKIN);
  } else if (holds === "phone") {
    const x = hx - 3;
    const y = hy - 9;
    s.slab(x, y, 7, 12, 1.5, HAIR);
    s.rect(x + 1, y + 2, 5, 6, M.cyan);
    s.px(x + 3, y + 10, M.white);
    s.ball(hx, hy + 2, 2.4, 2.2, SKIN);
  } else {
    s.ball(hx, hy, 2.6, 2.6, SKIN);
    s.px(hx - 2, hy - 3, SKIN, 2).px(hx, hy - 3, SKIN, 2).px(hx + 2, hy - 3, SKIN, 2);
  }
}

function shoe(s: Sprite, x: number, dir: -1 | 1) {
  s.slab(x, FLOOR - 5, 10, 6, 2.5, HAIR);
  // Curled elf toe with a gold bell.
  const tx = dir < 0 ? x - 2 : x + 12;
  s.limb(dir < 0 ? x + 2 : x + 8, FLOOR - 2, tx, FLOOR - 5, 2.4, 1.6, HAIR);
  s.px(tx, FLOOR - 8, GOLD, 3).px(tx, FLOOR - 7, GOLD, 2);
}

function spectacles(s: Sprite, x: number, y: number) {
  const ring = [".####.", "#....#", "#....#", "#....#", ".####."];
  for (const ox of [0, 8]) {
    s.rect(x + ox + 1, y + 1, 4, 3, LENS, { tone: 3 });
    s.stamp(x + ox, y, ring, { "#": [GOLD, 2] });
  }
  s.px(x + 6, y + 2, GOLD, 2).px(x + 7, y + 2, GOLD, 2);
}

function head(s: Sprite, hx: number, hy: number, mood: "smug" | "hit" | "out") {
  // Pointed ears.
  s.poly(
    [
      [hx - 9, hy - 4],
      [hx - 21, hy - 8],
      [hx - 16, hy],
      [hx - 9, hy + 4],
    ],
    SKIN,
  );
  s.poly(
    [
      [hx + 9, hy - 4],
      [hx + 21, hy - 8],
      [hx + 16, hy],
      [hx + 9, hy + 4],
    ],
    SKIN,
  );
  s.part(() => {
    s.ball(hx, hy, 12, 11, SKIN);
    s.poly(
      [
        [hx - 8, hy + 7],
        [hx + 8, hy + 7],
        [hx + 2, hy + 14],
        [hx - 2, hy + 14],
      ],
      SKIN,
    );
  });
  // Slicked-back hair: a swept quiff over a high forehead, short sides.
  s.part(() => {
    s.ball(hx, hy - 8, 12, 4.6, HAIR);
    s.ball(hx - 2, hy - 11.5, 8, 3.6, HAIR);
    s.rect(hx - 12, hy - 8, 3, 6, HAIR, { shade: "round" });
    s.rect(hx + 9, hy - 8, 3, 6, HAIR, { shade: "round" });
  });

  if (mood === "smug") {
    spectacles(s, hx - 7, hy - 3);
    // Heavy lids and pupils looking down the nose.
    for (const ox of [-6, 2]) {
      s.rect(hx + ox, hy - 2, 4, 1, M.eye);
      s.rect(hx + ox + 1, hy - 1, 2, 2, M.eye);
    }
    // One raised brow.
    s.line(hx - 7, hy - 5, hx - 3, hy - 5, M.eye).line(hx + 2, hy - 6, hx + 6, hy - 7, M.eye);
    s.px(hx, hy + 4, SKIN, 0).px(hx - 1, hy + 4, SKIN, 0);
    // A one-sided smirk.
    s.stamp(hx - 4, hy + 7, [".......#", ".######.", "........"], { "#": M.eye });
  } else if (mood === "hit") {
    const o = [".###.", "#...#", "#...#", "#...#", ".###."];
    for (const ox of [-7, 2]) {
      s.rect(hx + ox + 1, hy - 2, 3, 3, M.white);
      s.stamp(hx + ox, hy - 3, o, { "#": M.eye });
      s.px(hx + ox + 2, hy - 1, M.eye);
    }
    s.line(hx - 8, hy - 6, hx - 3, hy - 5, M.eye).line(hx + 2, hy - 5, hx + 7, hy - 6, M.eye);
    s.rect(hx - 2, hy + 5, 5, 5, M.eye);
    s.rect(hx - 1, hy + 8, 3, 2, GLOVE, { tone: 2 });
  } else {
    const x5 = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];
    s.stamp(hx - 7, hy - 3, x5, { "#": M.eye });
    s.stamp(hx + 2, hy - 3, x5, { "#": M.eye });
    s.stamp(hx - 3, hy + 7, [".####.", "#....#"], { "#": M.eye });
  }
}

function robe(s: Sprite, sx: (y: number) => number) {
  const t = sx(46);
  s.part(() => {
    s.slab(33 + t, 44, 30, 9, 4, ROBE);
    s.poly(
      [
        [36 + t, 47],
        [60 + t, 47],
        [66, FLOOR - 2],
        [30, FLOOR - 2],
      ],
      ROBE,
    );
  });
  // Pinstripes painted over the robe so they keep its shading.
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const top = 48 + t + i * 3;
    const bottom = 48 + i * 4;
    s.poly(
      [
        [top, 44],
        [top + 1, 44],
        [bottom + 1, FLOOR - 2],
        [bottom, FLOOR - 2],
      ],
      STRIPE,
      { over: ROBE },
    );
  }
  // Gold hem.
  s.rect(30, FLOOR - 5, 37, 2, GOLD, { over: [ROBE, STRIPE], keepTone: false, tone: 2 });
  // Shirt, tie and pin.
  s.poly(
    [
      [43 + t, 44],
      [53 + t, 44],
      [48 + t, 56],
    ],
    PAPER,
    { shade: "flat", tone: 3, contour: "none" },
  );
  s.poly(
    [
      [47 + t, 46],
      [49 + t, 46],
      [50.5 + t, 55],
      [48 + t, 59],
      [45.5 + t, 55],
    ],
    GLOVE,
    { contour: "none" },
  );
  s.rect(47 + t, 52, 2, 1, GOLD, { tone: 3 });
  // Lapels: the robe a tone darker.
  s.shift(
    (x, y) => {
      const d = Math.abs(x + 0.5 - (48 + t));
      const edge = 6 - (y - 44) * 0.42;
      return y >= 44 && y <= 58 && d >= edge && d <= edge + 4;
    },
    -1,
    [ROBE, STRIPE],
  );
}

function standing(pose: "idle" | "hit" | "delegate"): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const delegate = pose === "delegate";
  const sx = (y: number) => (hit ? Math.round((80 - y) / 9) : 0);
  const b = sx(56);

  // Assistant arms, behind everything.
  if (hit) {
    tinyArm(s, [40 + b, 54], [30, 44], [22, 30], "open");
    tinyArm(s, [58 + b, 54], [72, 46], [82, 34], "glove");
    tinyArm(s, [38 + b, 62], [26, 62], [15, 54], "glove");
    tinyArm(s, [60 + b, 62], [74, 64], [84, 58], "open");
    // The clipboard and phone go flying.
    s.slab(8, 14, 11, 14, 1, PAPER);
    s.rect(11, 13, 5, 3, GOLD, { tone: 2 });
    for (const ly of [5, 8, 11]) s.rect(10, 14 + ly, 7, 1, PAPER, { tone: 0 });
    s.slab(84, 66, 7, 12, 1.5, HAIR);
    s.rect(85, 68, 5, 6, M.cyan);
  } else if (delegate) {
    // The assistants go to work: one jab thrown at the camera, one glove
    // wound up, the notes held high and the phone brought to his ear.
    tinyArm(s, [58, 54], [70, 44], [78, 29], "glove");
    tinyArm(s, [38, 62], [27, 70], [20, 74], "clipboard");
    tinyArm(s, [60, 62], [73, 56], [71, 42], "phone");
    tinyArm(s, [40, 54], [28, 53], [14, 50], "glove", 1.6);
  } else {
    tinyArm(s, [40, 54], [30, 50], [24, 40], "glove");
    tinyArm(s, [58, 54], [68, 50], [74, 38], "glove");
    tinyArm(s, [38, 62], [28, 66], [20, 62], "clipboard");
    tinyArm(s, [60, 62], [70, 66], [78, 60], "phone");
  }

  shoe(s, 36, -1);
  shoe(s, 50, 1);
  robe(s, sx);

  // His own arms: folded when idle, thrown wide when hit.
  if (hit) {
    s.limb(36 + b, 50, 24, 58, 4, 3.6, ROBE);
    s.limb(60 + b, 50, 76, 50, 4, 3.6, ROBE);
    s.ball(22, 60, 3, 3, SKIN);
    s.ball(79, 50, 3, 3, SKIN);
  } else {
    s.limb(37, 58, 55, 64, 4.2, 3.8, ROBE);
    s.ball(57, 65, 2.8, 2.6, SKIN);
    s.limb(59, 58, 41, 64, 4.2, 3.8, ROBE);
    s.ball(39, 65, 2.8, 2.6, SKIN);
    s.rect(42, 62, 1, 4, GOLD, { tone: 3 });
  }

  head(s, 48 + sx(30), hit ? 30 : 31, hit ? "hit" : "smug");
  if (delegate) {
    // Mid-sentence: the smirk opens.
    s.rect(46, 38, 5, 3, M.eye);
    s.rect(47, 40, 3, 1, GLOVE, { tone: 2 });
  }
  if (hit) {
    // Spectacles knocked clean off.
    spectacles(s, 72, 9);
    s.px(69, 16, M.white).px(89, 8, M.white);
  }

  return s.finish().budget(MAX_COLOURS);
}

function defeated(): Sprite {
  // Sat on the floor in a heap of robe, assistants signalling for a timeout.
  const s = cell();
  tinyArm(s, [42, 66], [32, 56], [28, 44], "open");
  tinyArm(s, [56, 66], [66, 58], [70, 46], "open");
  s.slab(6, 76, 11, 14, 1, PAPER);
  for (const ly of [4, 7, 10]) s.rect(8, 76 + ly, 7, 1, PAPER, { tone: 0 });
  s.slab(80, FLOOR - 6, 12, 7, 1.5, HAIR);
  s.rect(82, FLOOR - 5, 6, 4, M.cyan);

  s.part(() => {
    s.poly(
      [
        [36, 62],
        [60, 62],
        [76, FLOOR + 1],
        [20, FLOOR + 1],
      ],
      ROBE,
    );
    s.slab(33, 58, 30, 9, 4, ROBE);
  });
  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue;
    s.poly(
      [
        [48 + i * 3, 58],
        [49 + i * 3, 58],
        [49 + i * 5, FLOOR + 1],
        [48 + i * 5, FLOOR + 1],
      ],
      STRIPE,
      { over: ROBE },
    );
  }
  s.rect(21, FLOOR - 2, 55, 2, GOLD, { over: [ROBE, STRIPE], keepTone: false, tone: 2 });
  s.poly(
    [
      [43, 58],
      [53, 58],
      [48, 68],
    ],
    PAPER,
    { shade: "flat", tone: 3, contour: "none" },
  );
  s.poly(
    [
      [47, 60],
      [49, 60],
      [51, 68],
      [48, 72],
      [46, 68],
    ],
    GLOVE,
    { contour: "none" },
  );
  // Arms limp at his sides.
  s.limb(36, 64, 26, 80, 4, 3.6, ROBE);
  s.limb(60, 64, 70, 80, 4, 3.6, ROBE);
  s.ball(25, 83, 3, 3, SKIN);
  s.ball(71, 83, 3, 3, SKIN);

  head(s, 50, 46, "out");
  // Spectacles hanging off one ear.
  spectacles(s, 53, 49);
  s.stamp(30, 26, [".#.", "###", ".#."], { "#": [GOLD, 3] });
  s.stamp(64, 22, [".#.", "###", ".#."], { "#": [GOLD, 3] });
  s.px(47, 22, M.white);

  return s.finish().budget(MAX_COLOURS);
}

export const donDelegato: FighterArt = {
  id: "don-delegato",
  method:
    "Procedural pixel drawing: lit polygons for the robe with pinstripes painted over it so they inherit its shading, capsule assistant arms, hand-placed face, spectacles and props.",
  poses: {
    idle: () => standing("idle"),
    hit: () => standing("hit"),
    defeated,
    delegate: () => standing("delegate"),
  },
};
