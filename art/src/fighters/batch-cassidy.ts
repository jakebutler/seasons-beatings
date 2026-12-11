/**
 * Batch Cassidy (batching): a rust-orange gift-wrapping robot cowboy. The
 * glass chamber in his chest holds exactly five energy cells, because he only
 * accepts orders of five. An ivory gift ribbon is slung like a bandolier and
 * his gloves ride on hydraulic pistons.
 */
import { ART_REVISED, cell, type FighterArt, FLOOR, M } from "../lib/kit";
import { flat, material, type Sprite } from "../lib/sprite";

const RUST = material("cassidy-rust", "#c9622e");
const LEATHER = material("cassidy-leather", "#7d4526");
const STEEL = material("cassidy-chrome", "#8fa3b8", { shiny: true });
const RIBBON = M.ivory;
const BANDANA = M.cranberry;
const GOLD = M.gold;
const GLASS = M.obsidian;
const CELL_ON = flat("#65dde5");
const CELL_HOT = flat("#e9fbff");
const CELL_OFF = flat("#25506a");
const EYE = flat("#f5c66a");
const EYE_HIT = flat("#f16b85");

function glove(s: Sprite, cx: number, cy: number, r: number) {
  s.part(() => {
    s.ball(cx, cy, r, r * 0.95, STEEL);
    s.ball(
      cx + (cx < 48 ? r * 0.6 : -r * 0.6),
      cy - r * 0.55,
      r * 0.42,
      r * 0.42,
      STEEL,
    );
  });
  // Knuckle seam.
  s.shift(
    (x, y) => Math.abs(y - (cy - r * 0.1)) < 0.6 && Math.abs(x - cx) < r - 3,
    -1,
    STEEL,
  );
}

/** Upper arm, an exposed piston rod, a gold cuff and the glove. */
function arm(
  s: Sprite,
  shoulder: readonly [number, number],
  elbow: readonly [number, number],
  hand: readonly [number, number],
  r = 9,
) {
  s.limb(shoulder[0], shoulder[1], elbow[0], elbow[1], 4.6, 4.2, RUST);
  const dx = hand[0] - elbow[0];
  const dy = hand[1] - elbow[1];
  const len = Math.hypot(dx, dy) || 1;
  const wx = hand[0] - (dx / len) * (r - 1);
  const wy = hand[1] - (dy / len) * (r - 1);
  s.limb(elbow[0], elbow[1], wx, wy, 2.2, 2.2, GLASS);
  s.ball(elbow[0], elbow[1], 3.4, 3.4, STEEL);
  s.ball(wx, wy, 4.6, 3.6, GOLD);
  glove(s, hand[0], hand[1], r);
}

function hat(s: Sprite, x: number, y: number, deg = 0) {
  // x, y: centre of the brim. `deg` tips the hat (negative lifts its left).
  const c = Math.cos((deg * Math.PI) / 180);
  const n = Math.sin((deg * Math.PI) / 180);
  const at = (dx: number, dy: number): [number, number] => [
    x + dx * c - dy * n,
    y + dx * n + dy * c,
  ];
  s.part(() => {
    if (deg === 0) {
      s.ball(x, y, 23, 4.2, LEATHER);
    } else {
      // A tipped brim: thick at the crown, tapering to each curled end.
      s.limb(...at(0, 0), ...at(-21, 0), 4.4, 2.6, LEATHER);
      s.limb(...at(0, 0), ...at(21, 0), 4.4, 2.6, LEATHER);
    }
    s.ball(...at(-21, -2), 4, 3, LEATHER);
    s.ball(...at(21, -2), 4, 3, LEATHER);
  });
  s.poly(
    [at(-9, -13), at(-3, -11), at(3, -11), at(9, -13), at(11, -1), at(-11, -1)],
    LEATHER,
    { curve: 0.9 },
  );
  s.poly([at(-11, -4), at(11, -4), at(11, -1), at(-11, -1)], GOLD, {
    over: LEATHER,
  });
  const [gx, gy] = at(0, -3);
  s.stamp(Math.round(gx) - 1, Math.round(gy) - 1, [".#.", "###", ".#."], {
    "#": [BANDANA, 2],
  });
}

function chamber(s: Sprite, x: number, y: number, lit: readonly boolean[]) {
  s.slab(x, y, 24, 13, 2.5, STEEL);
  s.rect(x + 2, y + 2, 20, 9, GLASS, { tone: 0 });
  s.rect(x + 2, y + 2, 20, 1, GLASS, { tone: 2 });
  for (let i = 0; i < 5; i++) {
    const cx = x + 3 + i * 4;
    const on = lit[i];
    s.rect(cx, y + 4, 2, 6, on ? CELL_ON : CELL_OFF);
    if (on) s.px(cx, y + 4, CELL_HOT).px(cx + 1, y + 4, CELL_HOT);
  }
}

function boots(s: Sprite, left: number, right: number) {
  for (const [bx, spur] of [
    [left, left - 2],
    [right, right + 15],
  ] as const) {
    s.slab(bx, FLOOR - 8, 14, 9, 3, LEATHER);
    s.rect(bx + 2, FLOOR - 9, 10, 2, GOLD, { tone: 2 });
    s.stamp(spur - 1, FLOOR - 5, [".#.", "###", ".#."], { "#": [GOLD, 3] });
    s.px(spur < 48 ? spur + 1 : spur - 1, FLOOR - 4, GOLD, 1);
  }
}

function draw(pose: "idle" | "hit" | "defeated" | "attack"): Sprite {
  const out = cell();
  const hit = pose === "hit";
  const down = pose === "defeated";
  const atk = pose === "attack";
  /**
   * Upper body rocks back to the right when hit and drives left behind a
   * punch; feet stay planted.
   */
  const sx = (y: number) =>
    hit ? Math.round((76 - y) / 9) : atk ? -Math.round((76 - y) / 5.2) : 0;
  /** Defeated: he sits down hard, so everything above the legs drops. */
  const drop = down ? 14 : 0;

  // Legs, boots and spurs.
  if (down) {
    out.limb(40, 85, 22, FLOOR - 3, 3.6, 3.4, STEEL);
    out.limb(56, 85, 74, FLOOR - 3, 3.6, 3.4, STEEL);
    boots(out, 9, 73);
  } else {
    out.limb(41, 72, 40, FLOOR - 8, 3.6, 3.4, STEEL);
    out.limb(55, 72, 56, FLOOR - 8, 3.6, 3.4, STEEL);
    boots(out, 33, 50);
  }

  // Everything from the hips up is drawn in its own layer and set down on
  // the legs, so the seated pose is the same drawing, lowered.
  const s = cell();

  // Hips and belt.
  s.slab(35, 66, 26, 9, 3, RUST, { bias: -0.25 });

  // Torso.
  const top = 42;
  s.poly(
    [
      [31 + sx(top), top],
      [65 + sx(top), top],
      [62 + sx(68), 69],
      [34 + sx(68), 69],
    ],
    RUST,
    { curve: 0.9 },
  );
  // Panel seam and rivets down each flank.
  const tx = sx(56);
  for (let y = 46; y < 66; y += 4) {
    s.px(34 + tx + Math.round((y - 42) / 12), y, RUST, 0);
    s.px(61 + tx - Math.round((y - 42) / 12), y, RUST, 0);
  }

  // Gift ribbon, bandolier style, keeping the torso's shading.
  s.poly(
    [
      [54 + sx(43), 42],
      [63 + sx(43), 42],
      [41 + sx(68), 69],
      [33 + sx(68), 65],
    ],
    RIBBON,
    { over: RUST },
  );
  s.rect(33 + sx(68), 65, 30, 3, LEATHER, { tone: 1 });
  s.rect(45 + sx(68), 64, 6, 5, GOLD, { tone: 3 });
  s.rect(47 + sx(68), 66, 2, 1, LEATHER, { tone: 0 });

  // Energy chamber: five cells. It flickers when he is hit.
  chamber(
    s,
    36 + sx(54),
    45,
    down
      ? [false, false, false, false, false]
      : hit
        ? [true, false, true, false, false]
        : [true, true, true, true, true],
  );
  if (hit) {
    s.px(61 + sx(54), 44, CELL_HOT).px(63 + sx(54), 42, CELL_ON);
    s.px(34 + sx(54), 44, CELL_ON);
  }
  if (atk) {
    // All five cells discharging at once: every one burns white.
    for (let i = 0; i < 5; i++) {
      s.rect(39 + sx(54) + i * 4, 49, 2, 4, CELL_HOT);
    }
  }

  // Head: a rust box with a dark visor, ear bolts and a jaw grille.
  const hx = sx(28);
  const hy = hit ? -1 : down ? 2 : 0;
  s.ball(36 + hx, 29 + hy, 2.4, 2.8, STEEL);
  s.ball(60 + hx, 29 + hy, 2.4, 2.8, STEEL);
  s.slab(37 + hx, 20 + hy, 22, 18, 3.5, RUST);
  s.rect(39 + hx, 25 + hy, 18, 6, GLASS, { tone: 0 });
  s.rect(39 + hx, 25 + hy, 18, 1, GLASS, { tone: 2 });
  if (hit) {
    const x3 = ["#.#", ".#.", "#.#"];
    s.stamp(41 + hx, 27 + hy, x3, { "#": EYE_HIT });
    s.stamp(52 + hx, 27 + hy, x3, { "#": EYE_HIT });
  } else if (down) {
    // Powered down: two dim dashes under the brim.
    s.rect(41, 30, 5, 1, CELL_OFF);
    s.rect(50, 30, 5, 1, CELL_OFF);
  } else {
    s.rect(41 + hx, 27, 5, 3, EYE);
    s.rect(50 + hx, 27, 5, 3, EYE);
    s.px(42 + hx, 27, M.hot).px(51 + hx, 27, M.hot);
    // Heavy lids: a squint under the brim.
    s.px(41 + hx, 27, GLASS, 0).px(54 + hx, 27, GLASS, 0);
  }
  s.rect(42 + hx, 33 + hy, 12, 3, STEEL, { tone: 1 });
  for (let i = 0; i < 4; i++) s.rect(43 + hx + i * 3, 33 + hy, 1, 3, GLASS, { tone: 0 });

  // Bandana knotted at the neck.
  const nx = sx(40);
  s.poly(
    [
      [39 + nx, 38],
      [57 + nx, 38],
      [48 + nx, 47],
    ],
    BANDANA,
  );
  s.slab(36 + nx, 36, 24, 5, 2.5, BANDANA);
  s.px(42 + nx, 38, RIBBON, 3).px(48 + nx, 38, RIBBON, 3).px(54 + nx, 38, RIBBON, 3);
  s.px(45 + nx, 41, RIBBON, 3).px(51 + nx, 41, RIBBON, 3).px(48 + nx, 44, RIBBON, 3);

  // Hat: on his head, or knocked clean off.
  if (hit) hat(s, 40, 17, -16);
  else if (atk) hat(s, 48 + hx, 21, -5);
  else if (down) hat(s, 48, 26);
  else hat(s, 48, 20);
  out.blit(s, 0, drop);

  // Shoulders, pistons and gloves in front.
  if (hit) {
    arm(out, [32 + sx(46), 46], [22, 42], [13, 33], 8.5);
    arm(out, [64 + sx(46), 46], [78, 44], [85, 34], 8.5);
  } else if (atk) {
    // The right glove is cocked; the left fires down at the camera on a
    // fully extended piston.
    arm(out, [64 + sx(46), 46], [72, 53], [66, 47], 8);
    arm(out, [32 + sx(46), 47], [24, 51], [16, 68], 12.5);
    const spark = flat("#e9fbff", { bare: true });
    const jet = flat("#65dde5", { bare: true });
    out.px(31, 58, spark).px(33, 61, jet).px(29, 62, jet).px(35, 57, jet);
  } else if (down) {
    // Arms slack, gloves resting on the canvas.
    arm(out, [32, 46 + drop], [26, 71], [29, 82], 8);
    arm(out, [64, 46 + drop], [70, 71], [67, 82], 8);
  } else {
    arm(out, [32, 46], [25, 55], [27, 64]);
    arm(out, [64, 46], [71, 55], [69, 62]);
  }
  s.m.fill(-1);
  s.ball(32 + sx(46), 45, 4.6, 4.2, STEEL);
  s.ball(64 + sx(46), 45, 4.6, 4.2, STEEL);

  // Bow where the ribbon crosses the shoulder, with two short tails.
  const bx = 61 + sx(43);
  const by = hit ? 41 : 42;
  s.poly(
    [
      [bx - 2, by],
      [bx + 1, by],
      [bx - 1, by + 8],
      [bx - 5, by + 7],
    ],
    RIBBON,
  );
  s.poly(
    [
      [bx, by],
      [bx + 3, by],
      [bx + 6, by + 7],
      [bx + 2, by + 8],
    ],
    RIBBON,
  );
  s.part(() => {
    s.ball(bx - 5, by - 1, 4.4, 3.4, RIBBON);
    s.ball(bx + 5, by - 2, 4.4, 3.4, RIBBON);
  });
  s.rect(bx - 1, by - 3, 3, 4, RIBBON, { tone: 1 });
  out.blit(s, 0, drop);

  return out.finish();
}

export const batchCassidy: FighterArt = {
  id: "batch-cassidy",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: lit slabs and capsules, the ribbon painted over the torso so it keeps its shading, hand-placed energy cells, spurs and visor eyes.",
  poses: {
    idle: () => draw("idle"),
    hit: () => draw("hit"),
    defeated: () => draw("defeated"),
    attack: () => draw("attack"),
  },
};
