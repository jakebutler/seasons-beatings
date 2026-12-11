/**
 * King Queue (priority): a pompous mouse king. Snout in the air, eyes half
 * shut, an oversized crown, a burgundy robe trimmed with ermine and gold
 * gloves studded with jewels. The crown comes off when he is hit.
 */
import { ART_REVISED, cell, type FighterArt, FLOOR, M } from "../lib/kit";
import { flat, material, type Sprite } from "../lib/sprite";

const FUR = material("king-fur", "#a3a1bd");
const ROBE = material("king-robe", "#8a2346");
const PINK = material("king-pink", "#e79aa6");
const GOLD = M.gold;
const ERMINE = M.snow;
const GEMS = ["#65dde5", "#f0506a", "#7fe08a"].map((c) => flat(c));
const FLECK = M.eye;

type Pose = "idle" | "hit" | "decree";
type P2 = readonly [number, number];

function glove(s: Sprite, cx: number, cy: number, r: number, thumb: -1 | 1) {
  s.part(() => {
    s.ball(cx, cy, r, r * 0.95, GOLD);
    s.ball(cx + thumb * r * 0.6, cy - r * 0.55, r * 0.42, r * 0.42, GOLD);
  });
  // Jewels set into the knuckles.
  const gx = Math.round(cx - thumb * 1);
  const gy = Math.round(cy);
  s.rect(gx - 4, gy - 2, 2, 2, GEMS[0]!);
  s.rect(gx, gy + 1, 2, 2, GEMS[1]!);
  s.rect(gx + 3, gy - 3, 2, 2, GEMS[2]!);
}

/**
 * The crown, drawn about its base centre. `lean` shears it sideways so it
 * can sit straight on his head or tumble through the air.
 */
function crown(s: Sprite, cx: number, base: number, lean: number) {
  const t = (x: number, y: number): P2 => [cx + x - y * lean, base + y];
  s.part(() => {
    // Band.
    s.poly([t(-13, -6), t(13, -6), t(12, 0), t(-12, 0)], GOLD, { curve: 0.8 });
    // Five points.
    for (const [x, h] of [
      [-11, 9],
      [-5.5, 12],
      [0, 15],
      [5.5, 12],
      [11, 9],
    ] as const) {
      s.poly([t(x - 3.2, -6), t(x + 3.2, -6), t(x, -6 - h)], GOLD, { curve: 0.8 });
    }
  });
  for (const [x, h, g] of [
    [-11, 9, 1],
    [-5.5, 12, 0],
    [0, 15, 1],
    [5.5, 12, 2],
    [11, 9, 1],
  ] as const) {
    const [bx, by] = t(x, -7 - h);
    s.ball(bx, by, 1.8, 1.8, GEMS[g]!);
  }
  // Jewels on the band.
  const [j0x, j0y] = t(-8, -4);
  const [j1x, j1y] = t(-1, -4);
  const [j2x, j2y] = t(6, -4);
  s.rect(j0x, j0y, 2, 2, GEMS[0]!);
  s.rect(j1x, j1y, 3, 3, GEMS[1]!);
  s.rect(j2x, j2y, 2, 2, GEMS[2]!);
}

function ermine(s: Sprite, x0: number, y0: number, x1: number, y1: number) {
  // Dark flecks, staggered.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (s.matAt(x, y) !== ERMINE) continue;
      if ((x * 5 + y * 3) % 13 === 0 && y % 2 === 0) s.px(x, y, FLECK);
    }
  }
}

function draw(pose: Pose): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const decree = pose === "decree";
  const sx = (y: number) => (hit ? Math.round((84 - y) / 11) : 0);

  // Tail, behind the robe.
  s.part(() => {
    s.limb(66, 84, 78, 82, 1.8, 1.6, PINK);
    s.limb(78, 82, 84, 74, 1.6, 1.4, PINK);
    s.limb(84, 74, hit || decree ? 88 : 80, hit ? 64 : decree ? 63 : 66, 1.4, 1.2, PINK);
  });

  // Feet peeking out under the hem.
  s.ball(40, FLOOR - 2, 5.5, 3, PINK);
  s.ball(56, FLOOR - 2, 5.5, 3, PINK);

  // Robe: a heavy bell.
  s.poly(
    [
      [37 + sx(47), 47],
      [59 + sx(47), 47],
      [66 + sx(66), 66],
      [71, 87],
      [25, 87],
      [30 + sx(66), 66],
    ],
    ROBE,
    { curve: 0.92, bias: -0.16 },
  );
  // Ermine: front band, hem and collar, keeping the robe's shading.
  const fx = (y: number) => 48 + sx(y);
  s.recolor(ROBE, ERMINE, (x, y) => y > 50 && y < 82 && Math.abs(x - fx(y)) <= 3);
  s.recolor(ROBE, ERMINE, (_x, y) => y >= 81);
  s.shift((_x, y) => y >= 81, 1, ERMINE);
  s.shift((x, y) => y > 50 && y < 82 && Math.abs(x - fx(y)) <= 3, 1, ERMINE);
  ermine(s, 20, 50, 76, 88);

  // Collar: a fat fur roll round the shoulders.
  s.part(() => {
    s.ball(48 + sx(49), 49, 14, 5, ERMINE);
    s.ball(37 + sx(49), 50, 5, 4.5, ERMINE);
    s.ball(59 + sx(49), 50, 5, 4.5, ERMINE);
  });
  ermine(s, 30, 44, 66, 55);

  // Ears.
  const hx = sx(34);
  const earY = hit ? 27 : 25;
  for (const side of [-1, 1] as const) {
    const ex = 48 + hx + side * 16;
    s.ball(ex, earY, 9, 9, FUR);
    s.ball(ex + side * -0.5, earY + 0.5, 5.6, 5.8, PINK, { contour: "none" });
  }

  // Head, with the snout tipped up.
  s.ball(48 + hx, 36, 13, 10.5, FUR);
  s.ball(48 + hx, 40, 7, 5.5, FUR, { bias: 0.35, contour: "none" });
  s.ball(48 + hx, 36.5, 2.6, 2.2, PINK);
  // Whiskers.
  for (const side of [-1, 1] as const) {
    const wx = 48 + hx + side * 6;
    const far = 48 + hx + side * 19;
    if (hit) {
      s.line(wx, 40, far, 37, ERMINE, 3).line(wx, 42, far, 45, ERMINE, 3);
    } else {
      s.line(wx, 40, far, 38, ERMINE, 3).line(wx, 42, far, 43, ERMINE, 3);
    }
  }
  if (hit) {
    // Eyes wide, mouth open, two front teeth.
    for (const ex of [40, 51]) {
      s.rect(ex + hx, 29, 6, 6, M.white);
      s.rect(ex + hx + 2, 31, 2, 2, M.eye);
    }
    s.rect(45 + hx, 42, 7, 4, M.eye);
    s.rect(47 + hx, 42, 3, 2, M.white);
    s.px(48 + hx, 43, M.eye);
  } else if (decree) {
    // Eyes open at last, brows down, mouth wide: he is giving an order.
    for (const ex of [39, 52]) {
      s.rect(ex, 30, 6, 4, M.white);
      s.rect(ex + 2, 31, 2, 3, M.eye);
    }
    s.line(38, 26, 44, 28, FUR, 0).line(38, 27, 44, 29, FUR, 0);
    s.line(57, 26, 51, 28, FUR, 0).line(57, 27, 51, 29, FUR, 0);
    s.rect(45, 42, 7, 5, M.eye);
    s.rect(47, 42, 3, 2, M.white);
    s.px(48, 43, M.eye);
    s.rect(46, 45, 5, 2, PINK, { tone: 2 });
  } else {
    // Half-shut, looking down his nose.
    for (const ex of [39, 52]) {
      s.rect(ex + hx, 31, 6, 1, FUR, { tone: 0 });
      s.rect(ex + hx, 32, 6, 2, M.white);
      s.rect(ex + hx + 2, 32, 2, 2, M.eye);
    }
    // Arched brows and a small sour mouth.
    s.line(38 + hx, 28, 44 + hx, 27, FUR, 0).line(57 + hx, 28, 51 + hx, 27, FUR, 0);
    s.stamp(45 + hx, 44, [".####.", "#....#"], { "#": [FUR, 0] });
  }

  // Crown: far too big, or airborne.
  if (hit) {
    crown(s, 71, 28, -0.4);
    // Motion ticks where it left his head.
    s.px(51 + hx, 22, GEMS[0]!).px(54 + hx, 20, GEMS[0]!).px(48 + hx, 24, GEMS[0]!);
  } else if (decree) {
    // The crown rocks with the shout. It stays on the idle's base row: the
    // idle crown already ends one pixel under the top of the cell.
    crown(s, 48, 26, 0.14);
    s.px(34, 21, GEMS[0]!).px(33, 24, GEMS[0]!).px(63, 20, GEMS[0]!).px(64, 23, GEMS[0]!);
  } else {
    crown(s, 48, 26, 0);
  }

  // Arms and jewelled gloves.
  if (hit) {
    s.limb(35 + sx(52), 53, 23, 46, 4.2, 3.8, ROBE);
    s.limb(61 + sx(52), 53, 76, 50, 4.2, 3.8, ROBE);
    s.ball(21, 45, 4.5, 4, ERMINE);
    s.ball(78, 49, 4.5, 4, ERMINE);
    glove(s, 15, 39, 8.5, 1);
    glove(s, 84, 43, 8.5, -1);
  } else if (decree) {
    // One jewelled glove thrust at the front of the queue, the other on his hip.
    s.limb(61, 53, 67, 61, 4.2, 3.8, ROBE);
    s.ball(67, 65, 5, 3.6, ERMINE);
    glove(s, 69, 58, 9, -1);
    s.limb(35, 53, 23, 45, 4.2, 3.8, ROBE);
    s.ball(21, 43, 4.5, 4, ERMINE);
    glove(s, 14, 35, 10, 1);
  } else {
    s.limb(35, 53, 29, 62, 4.2, 3.8, ROBE);
    s.limb(61, 53, 67, 61, 4.2, 3.8, ROBE);
    s.ball(29, 66, 5, 3.6, ERMINE);
    s.ball(67, 65, 5, 3.6, ERMINE);
    glove(s, 27, 60, 9, 1);
    glove(s, 69, 58, 9, -1);
  }

  return s.finish();
}

/** Sat in a heap of robe with the crown slipped down over his eyes. */
function down(): Sprite {
  const s = cell();
  const STAR = flat("#f5c66a", { bare: true });

  // Tail, limp on the floor.
  s.part(() => {
    s.limb(70, 87, 82, 88, 1.8, 1.6, PINK);
    s.limb(82, 88, 90, 85, 1.6, 1.2, PINK);
  });

  // Robe, pooled wide.
  s.poly(
    [
      [36, 62],
      [60, 62],
      [72, 76],
      [78, 88],
      [18, 88],
      [24, 76],
    ],
    ROBE,
    { curve: 0.92, bias: -0.16 },
  );
  s.recolor(ROBE, ERMINE, (x, y) => y > 64 && y < 83 && Math.abs(x - 48) <= 3);
  s.recolor(ROBE, ERMINE, (_x, y) => y >= 82);
  s.shift((_x, y) => y >= 82, 1, ERMINE);
  s.shift((x, y) => y > 64 && y < 83 && Math.abs(x - 48) <= 3, 1, ERMINE);
  ermine(s, 14, 62, 82, 90);

  // Feet sticking out in front.
  s.ball(39, FLOOR - 3, 5, 4.5, PINK);
  s.ball(57, FLOOR - 3, 5, 4.5, PINK);

  // Collar.
  s.part(() => {
    s.ball(48, 63, 14, 5, ERMINE);
    s.ball(37, 64, 5, 4.5, ERMINE);
    s.ball(59, 64, 5, 4.5, ERMINE);
  });
  ermine(s, 30, 58, 66, 69);

  // Ears, drooping.
  for (const side of [-1, 1] as const) {
    const ex = 48 + side * 17;
    s.ball(ex, 45, 8.5, 8, FUR);
    s.ball(ex - side * 0.5, 45.5, 5.2, 5, PINK, { contour: "none" });
  }

  // Head.
  s.ball(48, 51, 13, 10.5, FUR);
  s.ball(48, 55, 7, 5.5, FUR, { bias: 0.35, contour: "none" });
  s.ball(48, 51.5, 2.6, 2.2, PINK);
  for (const side of [-1, 1] as const) {
    s.line(48 + side * 6, 55, 48 + side * 19, 57, ERMINE, 3);
    s.line(48 + side * 6, 57, 48 + side * 18, 61, ERMINE, 3);
  }
  // Mouth open, tongue out.
  s.rect(45, 58, 7, 3, M.eye);
  s.rect(47, 59, 3, 3, PINK, { tone: 2 });

  // Crown, slipped over his eyes.
  crown(s, 47, 50, 0.18);

  // Arms slack, gloves on the floor.
  s.limb(35, 67, 24, 76, 4.2, 3.8, ROBE);
  s.limb(61, 67, 72, 76, 4.2, 3.8, ROBE);
  s.ball(22, 77, 4.5, 3.6, ERMINE);
  s.ball(74, 77, 4.5, 3.6, ERMINE);
  glove(s, 17, 82, 8, 1);
  glove(s, 79, 82, 8, -1);

  // Dizzy stars.
  for (const [x, y] of [[30, 24], [46, 17], [62, 23]] as const) {
    s.stamp(x, y, [".#.", "###", ".#."], { "#": STAR });
  }

  return s.finish();
}

export const kingQueue: FighterArt = {
  id: "king-queue",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: a lit polygon robe with ermine recoloured in place and flecked by a fixed pattern, a sheared polygon crown, hand-placed eyes, whiskers and jewels.",
  poses: {
    idle: () => draw("idle"),
    hit: () => draw("hit"),
    defeated: down,
    decree: () => draw("decree"),
  },
};
