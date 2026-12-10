/**
 * Turbo Dasher (throttling): a reindeer racer. Goggles with cyan lenses, a
 * rocket cooling pack with finned twin exhausts behind his shoulders, lime
 * gloves, and a cranberry racing suit with a plain roundel.
 */
import { FLOOR, M, cell, type FighterArt } from "../lib/kit";
import { flat, material, type Sprite } from "../lib/sprite";

const FUR = material("dasher-fur", "#9a6238");
const MUZZLE = M.ivory;
const ANTLER = M.ivory;
const SUIT = M.cranberry;
/** Brass trim in two tones only, to stay inside the colour budget. */
const TRIM = material("dasher-trim", [
  "#a8742c",
  "#a8742c",
  "#f5c66a",
  "#f5c66a",
  "#f5c66a",
]);
const LIME = material("dasher-lime", "#a9ed72", { shiny: true });
const PIPE = M.obsidian;
const DARK = M.eye;
const LENS = flat("#65dde5");
const FLAME = flat("#65dde5", { bare: true });
const FLAME_HOT = flat("#ffffff", { bare: true });
const SMOKE = flat("#6f7f9a", { bare: true });

type Pose = "idle" | "hit" | "defeated" | "attack";

function glove(s: Sprite, cx: number, cy: number, thumb: 1 | -1, r = 9) {
  const k = r / 9;
  s.part(() => {
    s.ball(cx, cy, r, r === 9 ? 8.6 : r * 0.955, LIME);
    s.ball(cx + thumb * 5.6 * k, cy - 4.8 * k, 3.8 * k, 3.8 * k, LIME);
  });
  s.shift(
    (x, y) => Math.abs(y - (cy + 4 * k)) < 0.6 && Math.abs(x - cx) < r - 2,
    -1,
    LIME,
  );
}

/** One exhaust stack: a finned brass pipe rising behind a shoulder. */
function exhaust(
  s: Sprite,
  x: number,
  y: number,
  side: -1 | 1,
  state: "burn" | "boost" | "sputter" | "dead",
) {
  const tx = x + side * 11;
  const ty = y - 21;
  // Swept fin on the outside of the stack.
  s.poly(
    [
      [x + side * 2, y - 1],
      [x + side * 14, y - 2],
      [x + side * 12, y - 9],
      [x + side * 5, y - 9],
    ],
    SUIT,
    { shade: "flat", tone: side < 0 ? 3 : 1 },
  );
  s.limb(x, y, tx, ty, 4.2, 3.6, TRIM);
  // One dark clamp band and the open mouth of the pipe.
  const bx = x + (tx - x) * 0.62;
  const by = y + (ty - y) * 0.62;
  s.line(bx - 4, by - side * 2, bx + 4, by + side * 2, DARK, 2, 1, TRIM);
  s.ball(tx, ty - 0.5, 2.8, 1.9, DARK, { contour: "none" });
  const fx = Math.round(tx + side);
  const fy = Math.round(ty - 2);
  if (state === "boost") {
    // Full burn: a long blue-white tongue with sparks shaken loose.
    s.stamp(
      fx - 3,
      fy - 16,
      [
        "...#...",
        "...#...",
        "..###..",
        "..###..",
        "..###..",
        ".#####.",
        ".#####.",
        ".#####.",
        "#######",
        "#######",
        "#######",
        "#######",
        ".#####.",
        ".#####.",
        "..###..",
        "..###..",
      ],
      { "#": FLAME },
    );
    s.stamp(
      fx - 1,
      fy - 9,
      [".#.", ".#.", "###", "###", "###", "###", "###", ".#.", ".#."],
      { "#": FLAME_HOT },
    );
    s.px(fx - side * 5, fy - 13, FLAME).px(fx + side * 5, fy - 9, FLAME);
    s.px(fx + side * 4, fy - 17, FLAME_HOT);
  } else if (state === "burn") {
    s.stamp(
      fx - 2,
      fy - 9,
      ["..#..", "..#..", ".###.", ".###.", "#####", "#####", "#####", ".###.", ".###."],
      { "#": FLAME },
    );
    s.stamp(fx - 1, fy - 4, [".#.", "###", "###", ".#."], { "#": FLAME_HOT });
  } else if (state === "sputter") {
    // The flame is out; two puffs of smoke and one last spark.
    s.ball(fx + side, fy - 3, 3, 2.6, SMOKE, { contour: "none" });
    s.ball(fx - side * 2, fy - 8, 2.2, 2, SMOKE, { contour: "none" });
    s.px(fx, fy + 1, FLAME).px(fx + side * 3, fy - 10, FLAME);
  } else {
    s.ball(fx, fy - 3, 2.4, 2, SMOKE, { contour: "none" });
    s.px(fx + side, fy - 7, SMOKE);
  }
}

function antler(s: Sprite, x: number, y: number, side: -1 | 1, bent = false) {
  const k = side;
  s.part(() => {
    if (bent) {
      // Snapped over halfway up.
      s.limb(x, y, x + k * 6, y - 7, 2.2, 1.9, ANTLER);
      s.limb(x + k * 6, y - 7, x + k * 13, y - 4, 1.9, 1.4, ANTLER);
      s.limb(x + k * 3, y - 4, x + k * 8, y - 2, 1.6, 1.2, ANTLER);
      return;
    }
    s.limb(x, y, x + k * 7, y - 9, 2.2, 1.9, ANTLER);
    s.limb(x + k * 7, y - 9, x + k * 5, y - 16, 1.9, 1.3, ANTLER);
    s.limb(x + k * 4, y - 5, x + k * 11, y - 6, 1.7, 1.2, ANTLER);
    s.limb(x + k * 7, y - 9, x + k * 12, y - 13, 1.7, 1.2, ANTLER);
  });
}

function goggleLens(s: Sprite, cx: number, cy: number, eye: "open" | "dizzy" | null) {
  s.ball(cx, cy, 5, 4.6, TRIM, { contour: "none" });
  s.ball(cx, cy, 3.6, 3.2, LENS, { contour: "none" });
  if (eye === "open") {
    s.rect(cx - 1, cy - 1, 2, 3, DARK);
    s.px(cx - 2, cy - 2, M.white);
  } else if (eye === "dizzy") {
    s.stamp(cx - 2, cy - 2, ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], { "#": DARK });
  } else {
    s.px(cx - 2, cy - 2, M.white).px(cx - 1, cy - 2, M.white);
  }
}

function draw(pose: Pose): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const down = pose === "defeated";
  const atk = pose === "attack";
  const dy = down ? 12 : 0;
  const lean = hit ? 1 : atk ? -1.3 : 0;
  const sx = (y: number) => Math.round(((78 - y) / 9) * lean);

  // Cooling pack: twin exhausts behind the shoulders.
  const ey = 52 + dy;
  const state = hit ? "sputter" : down ? "dead" : atk ? "boost" : "burn";
  exhaust(s, 34 + sx(ey), ey, -1, state);
  exhaust(s, 62 + sx(ey), ey, 1, state);

  // Legs and hooves.
  if (down) {
    s.limb(40, 82, 26, 85, 5.4, 5, SUIT);
    s.limb(56, 82, 70, 85, 5.4, 5, SUIT);
    s.slab(15, 79, 10, 12, 3, PIPE);
    s.slab(71, 79, 10, 12, 3, PIPE);
  } else {
    s.slab(37, 70, 10, 15, 2, SUIT);
    s.slab(49, 70, 10, 15, 2, SUIT);
    s.rect(37, 80, 10, 2, TRIM, { over: SUIT });
    s.rect(49, 80, 10, 2, TRIM, { over: SUIT });
    s.slab(34, FLOOR - 7, 14, 8, 3, PIPE);
    s.slab(48, FLOOR - 7, 14, 8, 3, PIPE);
    // Cloven toe.
    s.rect(40, FLOOR - 3, 1, 4, DARK);
    s.rect(55, FLOOR - 3, 1, 4, DARK);
  }

  // Arms behind the torso.
  const ay = 51 + dy;
  // Attacking, the left glove is thrown down at the camera and the right is
  // cocked beside the jaw.
  const handL: readonly [number, number] = hit
    ? [12, 44]
    : down
      ? [13, 81]
      : atk
        ? [15, 67]
        : [26, 60];
  const handR: readonly [number, number] = hit
    ? [84, 47]
    : down
      ? [83, 81]
      : atk
        ? [64, 50]
        : [70, 58];
  s.limb(33 + sx(ay), ay, handL[0] + 3, handL[1] - 2, 5, 4.6, FUR);
  s.limb(63 + sx(ay), ay, handR[0] - 3, handR[1] - 2, 5, 4.6, FUR);

  // Racing suit: a gold V collar, a zip and a plain roundel.
  const top = 45 + dy;
  const bot = down ? 86 : 73;
  s.poly(
    [
      [32 + sx(top), top + 4],
      [38 + sx(top), top],
      [58 + sx(top), top],
      [64 + sx(top), top + 4],
      [60 + sx(bot), bot],
      [36 + sx(bot), bot],
    ],
    SUIT,
    { curve: 0.9 },
  );
  const cxm = 48 + sx(58 + dy);
  const ctop = 48 + sx(top);
  s.line(ctop - 8, top, cxm, top + 8, TRIM, 2, 2, SUIT);
  s.line(ctop + 7, top, cxm, top + 8, TRIM, 2, 2, SUIT);
  s.line(cxm, top + 9, 48 + sx(bot), bot - 1, TRIM, 1, 1, SUIT);
  // Shoulder flashes.
  s.rect(33 + sx(top), top + 5, 5, 2, TRIM, { over: SUIT });
  s.rect(58 + sx(top), top + 5, 5, 2, TRIM, { over: SUIT });
  s.ball(cxm, 61 + dy, 6, 6, TRIM, { contour: "none" });
  s.ball(cxm, 61 + dy, 4.4, 4.4, MUZZLE, { contour: "none", tone: 3 });
  // Belt.
  if (!down) {
    s.rect(35 + sx(70), 69, 26, 3, PIPE, { over: [SUIT, TRIM], keepTone: false, tone: 1 });
  }

  // Neck ruff.
  const hx = 48 + sx(30) + (down ? 2 : 0);
  const hy = 30 + dy;
  s.ball(hx, hy + 13, 9, 5, MUZZLE);

  // Antlers and ears behind the head.
  antler(s, hx - 6, hy - 9, -1);
  antler(s, hx + 6, hy - 9, 1, down);
  s.poly(
    [
      [hx - 9, hy - 3],
      [hx - 19, hy - 7],
      [hx - 16, hy + 1],
      [hx - 10, hy + 3],
    ],
    FUR,
  );
  s.poly(
    [
      [hx + 9, hy - 3],
      [hx + 19, hy - 7],
      [hx + 16, hy + 1],
      [hx + 10, hy + 3],
    ],
    FUR,
  );
  s.px(hx - 15, hy - 3, MUZZLE, 2).px(hx - 14, hy - 2, MUZZLE, 2);
  s.px(hx + 14, hy - 3, MUZZLE, 2).px(hx + 13, hy - 2, MUZZLE, 2);

  // Head: a long face that widens into a cream muzzle.
  s.part(() => {
    s.ball(hx, hy - 2, 11, 10, FUR);
    s.ball(hx, hy + 6, 8.6, 7, FUR);
  });
  s.ball(hx, hy + 8, 7.4, 5.6, MUZZLE);
  // Dark nose (not red) and a mouth.
  s.ball(hx, hy + 5.5, 3.4, 2.4, PIPE);
  s.px(hx - 1, hy + 4, M.white);
  if (hit) {
    s.rect(hx - 2, hy + 9, 4, 3, DARK);
  } else if (down) {
    s.stamp(hx - 3, hy + 10, ["#.#.#.#", ".#.#.#."], { "#": DARK });
  } else {
    // A cocky sideways grin.
    s.stamp(hx - 3, hy + 9, ["#.....#", ".#####.", "...##.."], { "#": DARK });
    s.px(hx + 1, hy + 10, M.white);
  }

  // Goggles: a strap and two lenses.
  if (hit) {
    // Knocked askew: one lens shoved up onto the forehead.
    s.line(hx - 11, hy - 3, hx + 10, hy - 9, DARK, 2, 2, FUR);
    goggleLens(s, hx - 5, hy - 3, "dizzy");
    goggleLens(s, hx + 6, hy - 8, null);
    s.stamp(hx + 3, hy - 3, [".###.", "#ooo#", "#o#o#", "#ooo#", ".###."], {
      "#": DARK,
      o: M.white,
    });
  } else if (down) {
    // Hanging round his neck.
    s.line(hx - 9, hy + 11, hx + 9, hy + 11, DARK, 2, 2);
    goggleLens(s, hx - 5, hy + 14, null);
    goggleLens(s, hx + 5, hy + 14, null);
    const swirl = [".###.", "#...#", "#.#.#", "#.###", ".#..."];
    s.stamp(hx - 8, hy - 5, swirl, { "#": M.white });
    s.stamp(hx + 3, hy - 5, swirl, { "#": M.white }, { flip: true });
  } else {
    s.rect(hx - 11, hy - 5, 22, 3, DARK, { over: FUR, keepTone: false, tone: 2 });
    goggleLens(s, hx - 5, hy - 3, "open");
    goggleLens(s, hx + 5, hy - 3, "open");
    s.rect(hx - 1, hy - 4, 2, 2, TRIM, { tone: 1 });
  }

  // Gloves in front.
  glove(s, handL[0], handL[1], 1, atk ? 12.5 : 9);
  glove(s, handR[0], handR[1], -1, atk ? 8 : 9);

  if (atk) {
    // Slipstream off his right side: he is moving left, fast.
    const streak = flat("#65dde5", { bare: true });
    s.rect(78, 44, 9, 1, streak).rect(81, 57, 11, 1, streak);
    s.rect(76, 68, 7, 1, streak).rect(84, 50, 5, 1, FLAME_HOT);
  }

  return s.finish();
}

export const turboDasher: FighterArt = {
  id: "turbo-dasher",
  method:
    "Procedural pixel drawing: lit ellipsoids and capsules for fur, antlers and exhaust stacks, gold piping painted over the suit so it keeps the shading, hand-placed goggles, flames and face.",
  poses: {
    idle: () => draw("idle"),
    hit: () => draw("hit"),
    defeated: () => draw("defeated"),
    attack: () => draw("attack"),
  },
};
