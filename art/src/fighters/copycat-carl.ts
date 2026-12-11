/**
 * Copycat Carl (fan-out): an icy cyan enchanted toy soldier. One strap on
 * his chest branches into four, a wind-up key sticks out of his back, and
 * faint copies of him hang in the air on either side.
 */
import { ART_REVISED, CELL, cell, type FighterArt, FLOOR, M } from "../lib/kit";
import { Sprite, flat, material, type Material } from "../lib/sprite";

const ICE = material("carl-ice", "#7fd3ea", { shiny: true });
const TUNIC = material("carl-tunic", "#2f74c0");
const FACE = material("carl-face", "#f3dcc6");
const WHITE = M.snow;
const GOLD = M.gold;
const BOOT = M.obsidian;
const CHEEK = flat("#f08c9a");
const GHOST_NEAR = flat("#3f8fae", { bare: true });
const GHOST_FAR = flat("#27587a", { bare: true });

type Pose = "idle" | "hit" | "defeated";

function glove(s: Sprite, cx: number, cy: number, r: number, thumb: -1 | 1) {
  s.part(() => {
    s.ball(cx, cy, r, r * 0.95, ICE);
    s.ball(cx + thumb * r * 0.6, cy - r * 0.55, r * 0.42, r * 0.42, ICE);
  });
  s.shift(
    (x, y) => Math.abs(y - Math.round(cy + r * 0.5)) < 0.6 && Math.abs(x - cx) < r - 2,
    -1,
    ICE,
  );
}

/** The wind-up key: a shaft rising behind the shoulder with a two-loop bow. */
function key(s: Sprite, x: number, y: number, turned: boolean) {
  s.rect(x, y, 2, 10, GOLD, { tone: 2 });
  if (turned) {
    // Edge-on mid-turn.
    s.rect(x - 1, y - 7, 4, 8, GOLD, { tone: 2 });
    s.rect(x, y - 5, 2, 4, BOOT, { tone: 1 });
  } else {
    s.ball(x - 2.5, y - 3, 3.6, 3.6, GOLD, { tone: 2 });
    s.ball(x + 4.5, y - 3, 3.6, 3.6, GOLD, { tone: 2 });
    s.rect(x - 3, y - 4, 2, 2, BOOT, { tone: 1 });
    s.rect(x + 4, y - 4, 2, 2, BOOT, { tone: 1 });
  }
}

/** Carl himself, finished, on a transparent cell. */
function figure(pose: Pose): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const sx = (y: number) => (hit ? Math.round((76 - y) / 9) : 0);

  // Key in the back, rising behind the right shoulder.
  key(s, 64 + sx(40), 38, hit);

  // Legs: white trousers with an ice stripe, dark boots.
  s.slab(41, 67, 7, 18, 1, ICE);
  s.slab(49, 67, 7, 18, 1, ICE);
  s.rect(42, 70, 1, 13, WHITE, { tone: 3 });
  s.rect(54, 70, 1, 13, WHITE, { tone: 3 });
  s.slab(37, FLOOR - 7, 11, 8, 3, BOOT);
  s.slab(49, FLOOR - 7, 11, 8, 3, BOOT);

  // Tunic: slim, flared at the hem.
  s.poly(
    [
      [38 + sx(46), 46],
      [58 + sx(46), 46],
      [56 + sx(60), 60],
      [59 + sx(70), 70],
      [37 + sx(70), 70],
      [40 + sx(60), 60],
    ],
    TUNIC,
    { curve: 0.9 },
  );
  // A dark plastron carries the fan-out: one white line rises from the
  // buckle and splits into four.
  const tx = sx(56);
  s.recolor(
    TUNIC,
    BOOT,
    (x, y) => y >= 47 && y <= 63 && Math.abs(x - 48 - tx) <= 9 - Math.max(0, y - 57),
  );
  s.shift((x, y) => y >= 47 && y <= 63 && Math.abs(x - 48 - tx) <= 9, -1, BOOT);
  const trunkTop = 58;
  s.rect(48 + tx, trunkTop, 1, 5, WHITE, { tone: 3 });
  for (const end of [-7, -3, 3, 7]) {
    s.line(48 + tx, trunkTop, 48 + tx + end, 50, WHITE, 3);
    s.px(48 + tx + end, 49, GOLD, 2).px(48 + tx + end, 48, GOLD, 2);
  }
  // Belt and buckle.
  s.rect(38 + sx(66), 65, 20, 3, WHITE, { over: TUNIC, keepTone: false, tone: 3 });
  s.rect(46 + sx(66), 64, 5, 5, GOLD, { tone: 2 });
  s.px(48 + sx(66), 66, BOOT, 1);
  // Epaulettes.
  s.ball(37 + sx(47), 47, 4.5, 2.8, GOLD, { tone: 2 });
  s.ball(59 + sx(47), 47, 4.5, 2.8, GOLD, { tone: 2 });

  // Head: a round porcelain face.
  const hx = sx(36);
  s.ball(48 + hx, 37, 10, 9.5, FACE, { bias: 0.22 });
  s.rect(39 + hx, 39, 4, 3, CHEEK);
  s.rect(54 + hx, 39, 4, 3, CHEEK);
  if (hit) {
    s.stamp(41 + hx, 33, [".###.", "#...#", "#.#.#", "#...#", ".###."], { "#": M.eye });
    s.stamp(50 + hx, 33, [".###.", "#...#", "#.#.#", "#...#", ".###."], { "#": M.eye });
    s.px(42 + hx, 34, M.white).px(43 + hx, 34, M.white).px(44 + hx, 34, M.white);
    s.px(51 + hx, 34, M.white).px(52 + hx, 34, M.white).px(53 + hx, 34, M.white);
    s.rect(46 + hx, 41, 4, 4, M.eye);
  } else {
    s.rect(43 + hx, 33, 3, 5, M.eye).px(43 + hx, 33, M.white);
    s.rect(51 + hx, 33, 3, 5, M.eye).px(51 + hx, 33, M.white);
    s.stamp(45 + hx, 41, ["#....#", ".####."], { "#": M.eye });
  }

  // Bearskin: tall, rounded, icy, with a gold chin chain.
  const cx = sx(14);
  s.part(() => {
    s.limb(48 + cx, 15, 48 + hx, 23, 10.5, 11, ICE);
    s.ball(41 + cx, 7, 3, 2.6, ICE);
    s.ball(48 + cx, 5.5, 3.4, 2.8, ICE);
    s.ball(55 + cx, 7, 3, 2.6, ICE);
  });
  // Frost flecks in the fur.
  s.shift(
    (x, y) => y < 30 && (x * 7 + y * 13) % 11 === 0,
    1,
    ICE,
  );
  s.rect(37 + hx, 28, 22, 2, GOLD, { over: ICE, keepTone: false, tone: 2 });
  s.px(38 + hx, 31, GOLD, 2).px(39 + hx, 34, GOLD, 2).px(58 + hx, 31, GOLD, 2).px(57 + hx, 34, GOLD, 2);

  // Arms and gloves.
  if (hit) {
    s.limb(38 + sx(49), 50, 26, 42, 3.6, 3.2, TUNIC);
    s.limb(58 + sx(49), 50, 74, 44, 3.6, 3.2, TUNIC);
    glove(s, 21, 36, 8, 1);
    glove(s, 79, 38, 8, -1);
  } else {
    s.limb(38, 50, 32, 60, 3.6, 3.2, TUNIC);
    s.limb(58, 50, 64, 60, 3.6, 3.2, TUNIC);
    glove(s, 31, 60, 8.5, 1);
    glove(s, 65, 58, 8.5, -1);
  }

  return s.finish();
}

/**
 * Paint only the edge of a silhouette. `covered` remembers where nearer
 * copies already stand, so a farther copy never draws inside a nearer one.
 */
function ghost(
  dst: Sprite,
  covered: Uint8Array,
  src: Sprite,
  dx: number,
  dy: number,
  edge: Material,
) {
  const marks: number[] = [];
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      if (!src.filled(x, y)) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (tx < 1 || ty < 1 || tx > CELL - 2 || ty > CELL - 2) continue;
      const i = ty * CELL + tx;
      if (covered[i]) continue;
      marks.push(i);
      const isEdge =
        !src.filled(x - 1, y) ||
        !src.filled(x + 1, y) ||
        !src.filled(x, y - 1) ||
        !src.filled(x, y + 1);
      if (isEdge) dst.px(tx, ty, edge);
    }
  }
  for (const i of marks) covered[i] = 1;
}

function draw(pose: Pose): Sprite {
  const carl = figure(pose);
  const s = cell();
  s.blit(carl);
  const covered = new Uint8Array(CELL * CELL);
  for (let i = 0; i < covered.length; i++) covered[i] = carl.m[i]! >= 0 ? 1 : 0;
  const copies: Array<[number, number, Material]> =
    pose === "hit"
      ? [
          [-11, -2, GHOST_NEAR],
          [10, -3, GHOST_NEAR],
          [-21, 0, GHOST_FAR],
          [18, -1, GHOST_FAR],
        ]
      : [
          [-7, 0, GHOST_NEAR],
          [7, 0, GHOST_NEAR],
          [-14, 0, GHOST_FAR],
          [14, 0, GHOST_FAR],
        ];
  for (const [dx, dy, mat] of copies) ghost(s, covered, carl, dx, dy, mat);
  return s;
}

/** Sat down hard: hat off, legs out, the copies drifting away upwards. */
function down(): Sprite {
  const body = cell();
  const s = body;
  const cross = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];

  // Bearskin, rolled away to the right.
  s.part(() => {
    s.limb(74, 82, 84, 82, 7.5, 7, ICE);
    s.ball(90, 80, 2.6, 3, ICE);
    s.ball(90, 85, 2.6, 3, ICE);
  });
  s.shift((x, y) => x > 64 && (x * 7 + y * 13) % 11 === 0, 1, ICE);
  s.rect(67, 75, 2, 15, GOLD, { over: ICE, keepTone: false, tone: 2 });

  // Key, still in his back.
  key(s, 60, 52, false);

  // Tunic, slumped.
  s.poly(
    [
      [38, 60],
      [58, 60],
      [60, 82],
      [36, 82],
    ],
    TUNIC,
    { curve: 0.9 },
  );
  s.recolor(TUNIC, BOOT, (x, y) => y >= 61 && y <= 75 && Math.abs(x - 48) <= 9 - Math.max(0, y - 70));
  s.shift((x, y) => y >= 61 && y <= 75 && Math.abs(x - 48) <= 9, -1, BOOT);
  s.rect(48, 70, 1, 5, WHITE, { tone: 3 });
  for (const end of [-7, -3, 3, 7]) {
    s.line(48, 70, 48 + end, 63, WHITE, 3);
    s.px(48 + end, 62, GOLD, 2);
  }
  s.ball(37, 61, 4.5, 2.8, GOLD, { tone: 2 });
  s.ball(59, 61, 4.5, 2.8, GOLD, { tone: 2 });

  // Legs straight out towards us: short trousers, big boot soles.
  s.slab(37, 78, 9, 8, 2, ICE);
  s.slab(50, 78, 9, 8, 2, ICE);
  s.ball(37, FLOOR - 5, 6.5, 6, BOOT);
  s.ball(59, FLOOR - 5, 6.5, 6, BOOT);
  s.shift((x, y) => (x - 37) ** 2 + (y - (FLOOR - 5)) ** 2 < 9, 1, BOOT);
  s.shift((x, y) => (x - 59) ** 2 + (y - (FLOOR - 5)) ** 2 < 9, 1, BOOT);

  // Head, bare, tipped to one side.
  s.ball(46, 50, 10, 9.5, FACE, { bias: 0.22 });
  s.rect(37, 52, 4, 3, CHEEK);
  s.rect(52, 52, 4, 3, CHEEK);
  s.stamp(39, 46, cross, { "#": M.eye });
  s.stamp(48, 46, cross, { "#": M.eye });
  s.stamp(43, 55, [".####.", "#....#"], { "#": M.eye });
  // A tuft of hair now that the hat is gone.
  s.part(() => {
    s.ball(46, 42, 8, 3.2, TUNIC);
    s.ball(50, 39.5, 2.2, 2.2, TUNIC);
  });

  // Arms down, gloves on the floor.
  s.limb(38, 63, 28, 76, 3.6, 3.2, TUNIC);
  s.limb(58, 63, 64, 74, 3.6, 3.2, TUNIC);
  glove(s, 23, 82, 8, 1);
  glove(s, 66, 76, 7.5, -1);

  s.finish();

  const out = cell();
  out.blit(body);
  const covered = new Uint8Array(CELL * CELL);
  for (let i = 0; i < covered.length; i++) covered[i] = body.m[i]! >= 0 ? 1 : 0;
  // One copy is left, still on its feet behind him: the standing soldier in
  // outline, a full shoulder to the left so it never crosses his own edge.
  // (Two offset copies of the seated body crossed each other and read as
  // noise.)
  ghost(out, covered, figure("idle"), -18, 0, GHOST_NEAR);
  return out;
}

/** One small Carl, 24 by 48, for the fan-out pose. */
function mini(lift: number): Sprite {
  const s = new Sprite(24, 48);
  const f = 46;
  s.slab(8, f - 13, 4, 10, 1, ICE);
  s.slab(12, f - 13, 4, 10, 1, ICE);
  s.slab(6, f - 4, 6, 5, 2, BOOT);
  s.slab(12, f - 4, 6, 5, 2, BOOT);
  s.poly(
    [
      [7, f - 23],
      [17, f - 23],
      [18, f - 12],
      [6, f - 12],
    ],
    TUNIC,
    { curve: 0.9 },
  );
  s.recolor(TUNIC, BOOT, (x, y) => y >= f - 22 && y <= f - 15 && Math.abs(x - 11.5) < 3);
  s.px(11, f - 17, WHITE, 3).px(12, f - 17, WHITE, 3);
  s.px(10, f - 19, WHITE, 3).px(13, f - 19, WHITE, 3);
  s.px(9, f - 21, WHITE, 3).px(11, f - 21, WHITE, 3).px(12, f - 21, WHITE, 3).px(14, f - 21, WHITE, 3);
  s.rect(7, f - 14, 10, 1, WHITE, { tone: 3 });
  s.ball(12, f - 28, 5.4, 5, FACE, { bias: 0.22 });
  s.rect(9, f - 29, 2, 3, M.eye);
  s.rect(13, f - 29, 2, 3, M.eye);
  s.px(8, f - 26, CHEEK).px(15, f - 26, CHEEK);
  s.part(() => {
    s.limb(12, f - 39, 12, f - 34, 5.4, 5.6, ICE);
    s.ball(12, f - 44, 2.2, 1.6, ICE);
  });
  s.rect(7, f - 32, 10, 1, GOLD, { over: ICE, keepTone: false, tone: 2 });
  s.ball(5, f - 17 - lift, 4, 3.8, ICE);
  s.ball(19, f - 18 - lift, 4, 3.8, ICE);
  return s.finish();
}

/** Four clones in a row: the fan-out. */
function clones(): Sprite {
  const s = cell();
  // Each clone is 24 wide; a 23-pixel pitch shares one outline column between
  // neighbours and leaves the outer columns of the cell empty.
  for (let i = 0; i < 4; i++) {
    s.blit(mini(i % 2), 2 + i * 23, FLOOR - 46 - (i % 2 ? 4 : 0), { behind: i > 0 });
  }
  return s;
}

export const copycatCarl: FighterArt = {
  id: "copycat-carl",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: the soldier is drawn and finished once, then stamped behind himself as dim outline-only copies for the duplicate ghosts.",
  poses: {
    idle: () => draw("idle"),
    hit: () => draw("hit"),
    defeated: down,
    clones,
  },
};
