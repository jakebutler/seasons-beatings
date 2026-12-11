/**
 * Snooze Bruise (sleep and cancel): a sleepy, chubby polar bear in lavender
 * pajamas and a nightcap, with pillows strapped to his paws and a brass
 * twin-bell alarm clock on a strap at his belly.
 */
import { ART_REVISED, cell, type FighterArt, M } from "../lib/kit";
import { flat, material, type Sprite } from "../lib/sprite";

const PJ = material("snooze-pj", "#9383cf");
/** Pajama print: two tones only, so it follows the shading cheaply. */
const PRINT = material("snooze-print", [
  "#7f72bb",
  "#7f72bb",
  "#ece6ff",
  "#ece6ff",
  "#ece6ff",
]);
const FUR = M.snow;
const PILLOW = M.ivory;
const BRASS = M.gold;
const DARK = M.eye;
const BLUSH = flat("#e3a6c4");
const SPARK = flat("#fff6e0", { bare: true });
const BUBBLE = flat("#bfeef5", { bare: true });

type Pose = "idle" | "hit" | "defeated" | "asleep";

/** Paint one print pixel, keeping the pajama's shading underneath. */
function print(s: Sprite, x: number, y: number) {
  if (s.matAt(x, y) === PJ) s.px(x, y, PRINT, s.t[y * s.w + x]!);
}

function dots(s: Sprite, x0: number, y0: number, x1: number, y1: number) {
  let row = 0;
  for (let y = y0; y <= y1; y += 6, row++) {
    for (let x = x0 + (row % 2 ? 5 : 0); x <= x1; x += 10) {
      // A two-pixel polka dot, with a single speck between dots.
      print(s, x, y);
      print(s, x + 1, y);
      print(s, x, y + 1);
      print(s, x + 1, y + 1);
      print(s, x + 5, y + 3);
    }
  }
}

function pillow(s: Sprite, cx: number, cy: number) {
  s.part(() => {
    s.slab(cx - 9, cy - 8, 18, 16, 5, PILLOW);
    for (const [dx, dy] of [
      [-8, -7],
      [8, -7],
      [-8, 7],
      [8, 7],
    ] as const) {
      s.ball(cx + dx, cy + dy, 2.6, 2.6, PILLOW);
    }
  });
  // The strap that ties it to the paw, and the dent it makes.
  s.rect(cx - 9, cy - 1, 18, 3, PJ, { over: PILLOW, keepTone: false, tone: 1 });
  s.shift(
    (x, y) => (y === cy - 2 || y === cy + 2) && Math.abs(x - cx) < 8,
    -1,
    PILLOW,
  );
}

function clock(s: Sprite, cx: number, cy: number, ringing: boolean) {
  const spread = ringing ? 1 : 0;
  s.ball(cx - 6 - spread, cy - 10, 4.4, 3.8, BRASS);
  s.ball(cx + 6 + spread, cy - 10, 4.4, 3.8, BRASS);
  s.rect(cx - 1 + (ringing ? 2 : 0), cy - 14, 2, 4, BRASS, { tone: 1 });
  s.ball(cx, cy, 10, 10, BRASS);
  s.ball(cx, cy, 7.4, 7.4, PILLOW, { contour: "none", bias: 0.3 });
  // Ticks at the quarters and two hands. No numerals.
  s.px(cx, cy - 6, DARK).px(cx, cy + 6, DARK).px(cx - 6, cy, DARK).px(cx + 6, cy, DARK);
  s.line(cx, cy, cx, cy - 4, DARK);
  s.line(cx, cy, cx + 3, cy + 2, DARK);
  s.px(cx, cy, BRASS, 1);
  if (ringing) {
    const ray = (x0: number, y0: number, x1: number, y1: number) =>
      s.line(cx + x0, cy + y0, cx + x1, cy + y1, SPARK);
    ray(-12, -15, -16, -19);
    ray(-13, -11, -19, -13);
    ray(-13, -7, -18, -6);
    ray(12, -15, 16, -19);
    ray(13, -11, 19, -13);
    ray(13, -7, 18, -6);
    ray(-2, -17, -3, -21);
    ray(3, -17, 4, -21);
  }
}

function cap(s: Sprite, x: number, y: number) {
  // Cone, a tip that droops to the left, a pom, and an ivory brim.
  s.poly(
    [
      [x - 13, y + 13],
      [x + 13, y + 13],
      [x + 7, y + 3],
      [x - 3, y],
    ],
    PJ,
  );
  s.limb(x - 3, y + 2, x - 20, y + 8, 4, 3, PJ);
  for (const [dx, dy] of [
    [-4, 7],
    [5, 8],
    [-12, 6],
  ] as const) {
    print(s, x + dx, y + dy);
    print(s, x + dx + 1, y + dy + 1);
  }
  s.ball(x - 24, y + 11, 4.6, 4.6, FUR);
  s.slab(x - 16, y + 11, 32, 6, 3, PILLOW);
}

function face(s: Sprite, hx: number, hy: number, pose: Pose) {
  // Muzzle, nose and mouth.
  s.ball(hx, hy + 6, 8.5, 6, FUR, { bias: 0.3 });
  s.ball(hx, hy + 3.5, 3.2, 2.3, M.obsidian);
  s.px(hx - 1, hy + 2, M.white);
  if (pose === "hit") {
    s.rect(hx - 2, hy + 7, 4, 4, DARK);
    s.rect(hx - 1, hy + 9, 2, 2, BLUSH);
  } else if (pose === "defeated") {
    s.stamp(hx - 3, hy + 8, ["#.#.#.#", ".#.#.#."], { "#": DARK });
  } else {
    s.px(hx, hy + 6, DARK);
    s.stamp(hx - 2, hy + 7, ["#...#", ".###."], { "#": DARK });
  }
  // Cheeks.
  s.rect(hx - 13, hy + 4, 3, 2, BLUSH);
  s.rect(hx + 10, hy + 4, 3, 2, BLUSH);

  const L = hx - 11;
  const R = hx + 5;
  if (pose === "hit") {
    const wide = [".###.", "#ooo#", "#o#o#", "#ooo#", ".###."];
    const legend = { "#": DARK, o: M.white };
    s.stamp(L, hy - 5, wide, legend);
    s.stamp(R + 1, hy - 5, wide, legend);
  } else if (pose === "defeated") {
    const swirl = [".###.", "#...#", "#.#.#", "#.###", ".#..."];
    s.stamp(L, hy - 5, swirl, { "#": DARK });
    s.stamp(R + 1, hy - 5, swirl, { "#": DARK }, { flip: true });
  } else if (pose === "asleep") {
    const shut = ["#....#", ".####."];
    s.stamp(L, hy - 2, shut, { "#": DARK });
    s.stamp(R, hy - 2, shut, { "#": DARK });
  } else {
    // Half-closed: a heavy lid over half an eye.
    // Half-closed: a heavy lid that droops at the outer corner.
    const lid = ["llllll", "llllll", "######", "#o##o.", "#....."];
    const legend = { "#": DARK, o: M.white, l: [FUR, 1] as const };
    s.stamp(L, hy - 5, lid, legend);
    s.stamp(R, hy - 5, lid, legend, { flip: true });
  }
}

function draw(pose: Pose): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const down = pose === "defeated";
  const asleep = pose === "asleep";
  /** Sitting drops the whole upper body. */
  const dy = down ? 9 : 0;
  const lean = hit ? 1 : 0;
  const sx = (y: number) => Math.round(((78 - y) / 10) * lean);

  // Legs and paws.
  if (down) {
    // Sat on the floor, legs out towards the viewer.
    s.limb(38, 80, 26, 84, 7, 6.5, PJ);
    s.limb(58, 80, 70, 84, 7, 6.5, PJ);
    s.ball(22, 84, 7, 6.4, FUR);
    s.ball(74, 84, 7, 6.4, FUR);
    for (const cx of [22, 74]) {
      s.ball(cx, 85.5, 3, 2.6, BLUSH, { contour: "none" });
      s.px(cx - 3, 81, BLUSH).px(cx, 80, BLUSH).px(cx + 3, 81, BLUSH);
    }
  } else {
    s.slab(33, 72, 14, 14, 4, PJ);
    s.slab(49, 72, 14, 14, 4, PJ);
    s.ball(39.5, 86.6, 9, 4.2, FUR);
    s.ball(56.5, 86.6, 9, 4.2, FUR);
  }

  // Sleeves, behind the body.
  const armY = 51 + dy;
  if (hit) {
    s.limb(30 + sx(armY), armY, 17, 40, 6, 5.5, PJ);
    s.limb(66 + sx(armY), armY, 80, 44, 6, 5.5, PJ);
  } else if (down) {
    s.limb(29, armY, 16, 72, 6, 5.5, PJ);
    s.limb(67, armY, 80, 72, 6, 5.5, PJ);
  } else {
    s.limb(29, armY, 22, 60, 6, 5.5, PJ);
    s.limb(67, armY, 75, 59, 6, 5.5, PJ);
  }

  // Pajama body with a polka-dot print.
  const bx = sx(60);
  s.ball(48 + bx, 60 + dy, 22, down ? 18 : 19.5, PJ);
  dots(s, 27 + bx, 43 + dy, 69 + bx, 78 + dy);
  // Collar.
  s.poly(
    [
      [40 + sx(44), 43 + dy],
      [48 + sx(44), 48 + dy],
      [56 + sx(44), 43 + dy],
      [56 + sx(44), 46 + dy],
      [48 + sx(44), 51 + dy],
      [40 + sx(44), 46 + dy],
    ],
    PILLOW,
    { shade: "flat", tone: 2 },
  );

  // Head: ears, skull, face.
  const hx = 48 + sx(32) + (down ? 3 : 0);
  const hy = 33 + dy + (asleep ? 2 : 0);
  s.ball(hx - 15, hy - 9, 5.5, 5.5, FUR);
  s.ball(hx + 15, hy - 9, 5.5, 5.5, FUR);
  s.ball(hx - 15, hy - 8.5, 2.6, 2.6, BLUSH, { contour: "none" });
  s.ball(hx + 15, hy - 8.5, 2.6, 2.6, BLUSH, { contour: "none" });
  s.ball(hx, hy, 17, 14.5, FUR);
  face(s, hx, hy, pose);

  // Nightcap: on his head, flying off when hit, slipped when down.
  // Kept clear of the top and left of the cell, pom included.
  if (hit) cap(s, 31, 4);
  else if (down) cap(s, hx - 4, hy - 23);
  else cap(s, hx, hy - 27);

  // The alarm clock on its strap.
  const cy = 65 + dy;
  s.rect(26 + bx, cy - 2, 44, 3, PJ, { over: PJ, keepTone: false, tone: 0 });
  clock(s, 48 + bx, cy, hit);

  // Pillow gloves in front.
  if (hit) {
    pillow(s, 14, 33);
    pillow(s, 83, 38);
  } else if (down) {
    pillow(s, 13, 80);
    pillow(s, 83, 80);
  } else if (asleep) {
    pillow(s, 21, 66);
    pillow(s, 75, 66);
  } else {
    pillow(s, 22, 55);
    pillow(s, 75, 53);
  }

  if (asleep) {
    // A sleep bubble swelling from his nose.
    s.ball(hx + 8, hy + 8, 5.4, 5.4, BUBBLE, { contour: "none" });
    s.ball(hx + 8, hy + 8, 4, 4, FUR, { contour: "none", tone: 3 });
    s.px(hx + 6, hy + 6, M.white).px(hx + 7, hy + 5, M.white);
  }

  return s.finish();
}

export const snoozeBruise: FighterArt = {
  id: "snooze-bruise",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: lit ellipsoids for the bear and pajamas, a polka-dot print painted over the cloth so it keeps the shading, hand-placed face, clock hands and bell sparks.",
  poses: {
    idle: () => draw("idle"),
    hit: () => draw("hit"),
    defeated: () => draw("defeated"),
    asleep: () => draw("asleep"),
  },
};
