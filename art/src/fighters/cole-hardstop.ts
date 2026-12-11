/**
 * Cole Hardstop (fail fast): a huge charcoal coal golem with glowing
 * cranberry cracks and a warning emblem on his chest. He fills the cell.
 * When the referee stops the fight after one attempt he has braced for three
 * more, and topples flat.
 */
import { ART_REVISED, cell, type FighterArt, FLOOR, M, MAX_COLOURS } from "../lib/kit";
import { flat, material, type Pt, type Sprite } from "../lib/sprite";

// Charcoal, one step lighter than the arena's racks and wall in every tone,
// so his mass separates from the machine room behind him.
const COAL = material("cole-coal", [
  "#161a36",
  "#2c3150",
  "#4a5072",
  "#6f7799",
  "#a3abc9",
]);
const WRAP = M.cranberry;
const SIGN = M.gold;
const CRACK = flat("#f16b85");
const EMBER = flat("#f2a94b");
const HOT = M.hot;

function inPoly(pts: readonly Pt[]) {
  return (x: number, y: number) => {
    const px = x + 0.5;
    const py = y + 0.5;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!;
      const [xj, yj] = pts[j]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  };
}

/** A jagged crack: a polyline that only paints over coal. */
function crack(s: Sprite, pts: readonly Pt[], hot: boolean) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[i + 1]!;
    s.line(ax, ay, bx, by, hot ? EMBER : CRACK, 2, 1, COAL);
  }
  if (hot) {
    const [mx, my] = pts[Math.floor(pts.length / 2)]!;
    if (s.matAt(Math.round(mx), Math.round(my)) === EMBER) s.px(mx, my, HOT);
  }
}

/** A rocky fist with a cranberry hand wrap that keeps the rock's shading. */
function fist(s: Sprite, cx: number, cy: number, r = 12) {
  const shape: Pt[] = [
    [cx - r, cy - r * 0.35],
    [cx - r * 0.55, cy - r * 0.95],
    [cx + r * 0.5, cy - r],
    [cx + r, cy - r * 0.3],
    [cx + r * 0.9, cy + r * 0.6],
    [cx + r * 0.3, cy + r],
    [cx - r * 0.6, cy + r * 0.9],
    [cx - r, cy + r * 0.3],
  ];
  s.poly(shape, COAL);
  const within = inPoly(shape);
  // The wrap is a band across the knuckles; rock shows above and below it.
  s.recolor(
    COAL,
    WRAP,
    (x, y) => within(x, y) && y >= cy - r * 0.3 && y <= cy + r * 0.4,
  );
  s.shift(
    (x, y) => within(x, y) && y === Math.round(cy + r * 0.05) && x % 4 !== 0,
    -1,
    WRAP,
  );
  // Knuckle seams above the wrap, finger seams below.
  for (const k of [-0.45, 0, 0.45]) {
    s.shift(
      (x, y) =>
        within(x, y) &&
        x === Math.round(cx + r * k) &&
        (y < cy - r * 0.3 - 1 || y > cy + r * 0.4 + 1),
      -1,
      COAL,
    );
  }
}

function emblem(s: Sprite, cx: number, cy: number) {
  // Warning triangle: bar and dot, no lettering.
  s.poly(
    [
      [cx, cy - 9],
      [cx + 10, cy + 8],
      [cx - 10, cy + 8],
    ],
    SIGN,
    { shade: "flat", tone: 2, contour: "full" },
  );
  s.rect(cx - 1, cy - 4, 2, 6, M.eye);
  s.rect(cx - 1, cy + 4, 2, 2, M.eye);
}

function face(s: Sprite, hx: number, hy: number, mood: "glare" | "hit" | "out") {
  if (mood === "glare") {
    s.rect(hx - 8, hy - 1, 5, 3, EMBER).px(hx - 6, hy, HOT).px(hx - 5, hy, HOT);
    s.rect(hx + 3, hy - 1, 5, 3, EMBER).px(hx + 4, hy, HOT).px(hx + 5, hy, HOT);
    // Heavy slanted brow.
    s.line(hx - 9, hy - 4, hx - 3, hy - 2, COAL, 0).line(hx - 9, hy - 3, hx - 3, hy - 1, COAL, 0);
    s.line(hx + 8, hy - 4, hx + 2, hy - 2, COAL, 0).line(hx + 8, hy - 3, hx + 2, hy - 1, COAL, 0);
    s.stamp(hx - 5, hy + 5, ["#.#.#.#.#.", ".#.#.#.#.#"], { "#": CRACK });
  } else if (mood === "hit") {
    const ring = [".###.", "#...#", "#.#.#", "#...#", ".###."];
    s.stamp(hx - 9, hy - 3, ring, { "#": EMBER });
    s.stamp(hx + 3, hy - 3, ring, { "#": EMBER });
    s.px(hx - 7, hy - 1, HOT).px(hx + 5, hy - 1, HOT);
    s.rect(hx - 3, hy + 4, 6, 4, M.eye);
    s.rect(hx - 2, hy + 5, 4, 2, EMBER);
  } else {
    const x5 = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];
    s.stamp(hx - 9, hy - 3, x5, { "#": EMBER });
    s.stamp(hx + 3, hy - 3, x5, { "#": EMBER });
    s.stamp(hx - 4, hy + 5, [".##..##.", "#..##..#"], { "#": CRACK });
  }
}

function standing(pose: "idle" | "hit" | "pound"): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const pound = pose === "pound";
  /** The cracks burn orange when he is struck, and when he strikes. */
  const hot = hit || pound;
  const sx = (y: number) => (hit ? Math.round((80 - y) / 10) : 0);

  // Stumpy legs and slab feet.
  s.slab(30, 68, 15, 22, 4, COAL);
  s.slab(51, 68, 15, 22, 4, COAL);
  s.slab(25, FLOOR - 8, 21, 9, 3, COAL);
  s.slab(50, FLOOR - 8, 21, 9, 3, COAL);

  // Shoulder boulders behind the torso.
  const st = sx(36);
  const shoulderL: Pt[] = [
    [7 + st, 36],
    [15 + st, 25],
    [30 + st, 24],
    [36 + st, 38],
    [28 + st, 51],
    [11 + st, 49],
  ];
  const shoulderR: Pt[] = shoulderL.map(([x, y]) => [96 - x + 2 * st, y] as Pt);
  // Jagged outcrops so the silhouette reads as rock, not armour.
  s.poly([[12 + st, 29], [15 + st, 19], [21 + st, 26]], COAL);
  s.poly([[22 + st, 26], [27 + st, 18], [31 + st, 26]], COAL);
  s.poly([[66 + st, 26], [71 + st, 17], [75 + st, 26]], COAL);
  s.poly([[76 + st, 27], [83 + st, 20], [85 + st, 30]], COAL);
  s.poly(shoulderL, COAL);
  s.poly(shoulderR, COAL);

  // Torso: one faceted boulder.
  const top = sx(28);
  const mid = sx(56);
  const body: Pt[] = [
    [23 + top, 36],
    [34 + top, 24],
    [62 + top, 24],
    [73 + top, 36],
    [77 + mid, 56],
    [68 + sx(76), 77],
    [28 + sx(76), 77],
    [19 + mid, 56],
  ];
  s.poly(body, COAL, { curve: 0.9 });
  // Facets: a lit plane upper left, a dropped plane lower right.
  s.shift(
    inPoly([
      [24 + top, 37],
      [35 + top, 28],
      [47 + top, 28],
      [36 + mid, 52],
      [22 + mid, 54],
    ]),
    1,
    COAL,
  );
  s.shift(
    inPoly([
      [60 + mid, 50],
      [76 + mid, 57],
      [68, 76],
      [52, 76],
    ]),
    -1,
    COAL,
  );

  // Glowing cracks.
  crack(s, [[27 + mid, 40], [31 + mid, 46], [28 + mid, 53], [32 + mid, 58]], hot);
  crack(s, [[68 + mid, 44], [64 + mid, 50], [67 + mid, 55]], hot);
  crack(s, [[58, 66], [62, 71], [59, 75]], hot);
  crack(s, [[36, 67], [33, 72]], hot);
  crack(s, [[12 + st, 34], [16 + st, 39], [13 + st, 44]], hot);
  crack(s, [[82 + st, 30], [79 + st, 36], [83 + st, 41]], hot);
  crack(s, [[35, 80], [37, 85]], hot);
  crack(s, [[60, 79], [58, 86]], hot);
  if (hit) {
    crack(s, [[40 + mid, 60], [44 + mid, 66], [41 + mid, 71]], true);
    crack(s, [[53 + top, 30], [56 + top, 36], [52 + top, 40]], true);
    crack(s, [[20 + st, 28], [24 + st, 33]], true);
  }

  emblem(s, 48 + sx(50), 49);

  // Small head sunk between the shoulders.
  const hx = 48 + sx(20);
  const hy = hit ? 17 : 18;
  s.poly(
    [
      [hx - 11, hy - 5],
      [hx - 6, hy - 10],
      [hx + 6, hy - 10],
      [hx + 11, hy - 5],
      [hx + 12, hy + 7],
      [hx + 6, hy + 12],
      [hx - 6, hy + 12],
      [hx - 12, hy + 7],
    ],
    COAL,
    { curve: 0.9 },
  );
  crack(s, [[hx + 2, hy - 9], [hx + 5, hy - 6]], hot);
  face(s, hx, hy, hit ? "hit" : "glare");

  // Arms and fists.
  if (hit) {
    s.limb(14 + st, 40, 12, 30, 8, 7, COAL);
    // The far arm stays two pixels inside the cell: the shoulders have
    // already rocked right, and nothing may reach the outer column.
    s.limb(82 + st, 40, 82, 50, 8, 7, COAL);
    fist(s, 13, 19, 11);
    fist(s, 81, 58, 11);
    // Rock chips knocked loose.
    s.poly([[68, 6], [73, 4], [72, 10]], COAL);
    s.poly([[78, 14], [82, 13], [80, 18]], COAL);
    s.poly([[30, 6], [34, 8], [31, 11]], COAL);
    s.px(76, 8, EMBER).px(85, 20, CRACK);
  } else if (pound) {
    // Fists driven together under the warning sign, hard enough to spark.
    s.limb(14, 42, 24, 60, 8, 7.5, COAL);
    s.limb(82, 42, 72, 60, 8, 7.5, COAL);
    fist(s, 35, 68, 12);
    fist(s, 61, 68, 12);
    const spark = flat("#f2a94b", { bare: true });
    const white = flat("#fff6e0", { bare: true });
    s.stamp(44, 61, ["...#....", "#..#..#.", ".#.#.#..", "..###...", "########", "..###...", ".#.#.#..", "#..#..#."], {
      "#": spark,
    });
    s.stamp(46, 64, [".#.", "###", ".#."], { "#": white });
    s.px(40, 56, spark).px(57, 55, spark).px(48, 57, white);
  } else {
    s.limb(14, 42, 16, 56, 8, 7.5, COAL);
    s.limb(82, 42, 80, 54, 8, 7.5, COAL);
    fist(s, 16, 63, 12);
    fist(s, 80, 61, 12);
  }

  return s.finish().budget(MAX_COLOURS);
}

function defeated(): Sprite {
  // Toppled flat on his back: head left, soles of both feet towards us right.
  const s = cell();

  // Far arm thrown up behind the body.
  s.limb(38, 64, 42, 46, 8, 7, COAL);
  fist(s, 43, 36, 11);

  // Feet in the air at the right.
  s.slab(72, 52, 9, 22, 3, COAL);
  s.slab(83, 56, 9, 20, 3, COAL);
  s.slab(69, 46, 14, 10, 3, COAL);
  s.slab(81, 50, 13, 10, 3, COAL);

  // The body, a boulder on its back.
  const body: Pt[] = [
    [20, 68],
    [30, 58],
    [62, 56],
    [80, 62],
    [88, 76],
    [84, 91],
    [18, 91],
    [14, 80],
  ];
  s.poly(body, COAL, { curve: 0.85 });
  s.shift(inPoly([[22, 68], [31, 59], [50, 58], [40, 72], [20, 76]]), 1, COAL);
  s.shift(inPoly([[62, 74], [86, 78], [84, 90], [56, 90]]), -1, COAL);
  crack(s, [[34, 64], [38, 70], [35, 76], [39, 82]], false);
  crack(s, [[66, 62], [62, 68], [66, 74]], false);
  crack(s, [[74, 80], [78, 86]], false);
  // The emblem, on its side.
  s.poly([[45, 71], [62, 62], [62, 80]], SIGN, { shade: "flat", tone: 2, contour: "full" });
  s.rect(53, 70, 6, 2, M.eye);
  s.rect(49, 70, 2, 2, M.eye);

  // Head resting on the floor at the left.
  const hx = 15;
  const hy = 78;
  s.poly(
    [
      [hx - 11, hy - 6],
      [hx - 5, hy - 11],
      [hx + 7, hy - 10],
      [hx + 12, hy - 4],
      [hx + 11, hy + 8],
      [hx + 5, hy + 13],
      [hx - 7, hy + 13],
      [hx - 12, hy + 6],
    ],
    COAL,
    { curve: 0.9 },
  );
  face(s, hx, hy, "out");

  // Near fist flopped on the floor in front.
  s.limb(30, 80, 38, 84, 6, 5.5, COAL);
  fist(s, 44, 82, 8.5);

  // Dizzy sparks above the head.
  s.stamp(8, 54, [".#.", "###", ".#."], { "#": EMBER });
  s.stamp(22, 48, [".#.", "###", ".#."], { "#": CRACK });
  s.px(16, 58, HOT);

  return s.finish().budget(MAX_COLOURS);
}

export const coleHardstop: FighterArt = {
  id: "cole-hardstop",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: faceted polygons lit as rock, hand wraps recoloured in place over the fists, hand-placed ember eyes, cracks and warning emblem.",
  poses: {
    idle: () => standing("idle"),
    hit: () => standing("hit"),
    defeated,
    pound: () => standing("pound"),
  },
};
