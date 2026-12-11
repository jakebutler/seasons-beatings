/**
 * Mash Kraken (debounce): a magenta octopus tangled in a string of holiday
 * lights that will not turn on. Four tentacles wear blue gloves, the rest
 * stand on the floor. When he is hit, the lights finally come on.
 */
import { ART_REVISED, cell, type FighterArt, FLOOR, M } from "../lib/kit";
import { flat, material, type Material, type Sprite } from "../lib/sprite";

const SKIN = material("kraken-skin", "#c43c9b");
const GLOVE = material("kraken-glove", "#3f7ed8", { shiny: true });
const WIRE = flat("#1d4a3c");
const PLUG = M.ivory;
const MOUTH = flat("#4a1238");
const DEAD = ["#8a5560", "#8f7d55", "#4f7568", "#55737f"].map((c) => flat(c));
const LIVE = ["#f0506a", "#f5c66a", "#7fe08a", "#65dde5"].map((c) => flat(c));
const GLINT = flat("#fff6e0", { bare: true });

type P2 = readonly [number, number];

function tentacle(s: Sprite, pts: readonly P2[], r0: number, r1: number) {
  s.part(() => {
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = r0 + ((r1 - r0) * i) / n;
      const b = r0 + ((r1 - r0) * (i + 1)) / n;
      s.limb(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], a, b, SKIN);
    }
  });
}

function glove(s: Sprite, cx: number, cy: number, r: number, thumb: -1 | 1) {
  s.part(() => {
    s.ball(cx, cy, r, r * 0.95, GLOVE);
    s.ball(cx + thumb * r * 0.6, cy - r * 0.55, r * 0.42, r * 0.42, GLOVE);
  });
  s.shift(
    (x, y) => Math.abs(y - Math.round(cy + r * 0.5)) < 0.6 && Math.abs(x - cx) < r - 2,
    -1,
    GLOVE,
  );
}

/** A wire with a bulb hanging every few pixels. */
function lights(s: Sprite, pts: readonly P2[], bulbs: Material[], start: number, lit: boolean) {
  let travelled = 0;
  let k = start;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[i + 1]!;
    s.line(ax, ay, bx, by, WIRE);
    const len = Math.hypot(bx - ax, by - ay);
    const from = travelled;
    travelled += len;
    for (let d = Math.ceil(from / 7) * 7; d < travelled; d += 7) {
      if (d < 3) continue;
      const u = (d - from) / len;
      const x = Math.round(ax + (bx - ax) * u);
      const y = Math.round(ay + (by - ay) * u);
      const b = bulbs[k++ % bulbs.length]!;
      s.px(x, y + 1, b).px(x + 1, y + 1, b).px(x, y + 2, b).px(x + 1, y + 2, b);
      s.px(x, y + 3, b).px(x + 1, y + 3, b);
      if (lit) s.px(x, y + 1, GLINT);
    }
  }
}

function draw(pose: "idle" | "hit" | "attack"): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const atk = pose === "attack";
  const sx = (y: number) =>
    hit ? Math.round((80 - y) / 10) : atk ? -Math.round((80 - y) / 9) : 0;
  const p = (x: number, y: number): P2 => [x + sx(y), y];

  // Outer legs, behind everything.
  tentacle(s, [p(34, 62), p(22, 72), p(14, 84), [10, FLOOR - 3]], 5.5, 3);
  tentacle(s, [p(62, 62), p(74, 72), p(82, 84), [86, FLOOR - 3]], 5.5, 3);
  s.ball(8, FLOOR - 4, 3.2, 3.2, SKIN);
  s.ball(88, FLOOR - 4, 3.2, 3.2, SKIN);

  // Upper arms, raised behind the head.
  if (hit) {
    tentacle(s, [p(32, 44), p(20, 34), p(14, 22)], 5, 3.6);
    tentacle(s, [p(64, 44), p(78, 32), p(84, 20)], 5, 3.6);
    glove(s, 12 + sx(16), 14, 7, 1);
    glove(s, 85, 13, 7, -1);
  } else if (atk) {
    // One upper arm chops down on the left, the other is wound up high.
    tentacle(s, [p(32, 46), p(20, 44), p(13, 38)], 5, 3.6);
    tentacle(s, [p(64, 44), p(76, 30), p(80, 18)], 5, 3.6);
    glove(s, 11, 31, 8, 1);
    glove(s, 81, 11, 7.5, -1);
  } else {
    tentacle(s, [p(32, 46), p(21, 42), p(15, 34)], 5, 3.6);
    tentacle(s, [p(64, 46), p(75, 42), p(81, 34)], 5, 3.6);
    glove(s, 13, 27, 7.5, 1);
    glove(s, 83, 27, 7.5, -1);
  }

  // Mantle: a tall dome that narrows into the skirt.
  const hx = sx(38);
  s.part(() => {
    s.ball(48 + hx, 38, 22, 21, SKIN);
    s.ball(48 + sx(56), 56, 17, 12, SKIN);
  });
  // Spots on the brow.
  s.shift((x, y) => (x - 34 - hx) ** 2 + (y - 23) ** 2 < 5, 1, SKIN);
  s.shift((x, y) => (x - 60 - hx) ** 2 + (y - 22) ** 2 < 3, -1, SKIN);
  s.shift((x, y) => (x - 53 - hx) ** 2 + (y - 19) ** 2 < 2, -1, SKIN);

  // Inner legs, planted in front.
  tentacle(s, [p(41, 64), p(36, 76), [31, FLOOR - 3]], 5.5, 3.6);
  tentacle(s, [p(55, 64), p(60, 76), [65, FLOOR - 3]], 5.5, 3.6);
  s.ball(28, FLOOR - 3, 3.6, 3.4, SKIN);
  s.ball(68, FLOOR - 3, 3.6, 3.4, SKIN);
  s.ball(48 + sx(72), 70, 4.5, 6, SKIN);
  // Suckers.
  for (const [x, y] of [p(37, 72), p(34, 80), p(59, 72), p(62, 80), p(48, 72)]) {
    s.px(x, y, SKIN, 4).px(x + 1, y, SKIN, 4);
  }

  // Face.
  const ex = sx(42);
  if (hit) {
    s.ball(38 + ex, 41, 7.5, 7.5, M.snow, { tone: 3, contour: "full" });
    s.ball(58 + ex, 41, 7.5, 7.5, M.snow, { tone: 3, contour: "full" });
    s.stamp(35 + ex, 38, ["#....", ".##..", "...##", ".##..", "#...."], { "#": M.eye });
    s.stamp(56 + ex, 38, ["....#", "..##.", "##...", "..##.", "....#"], { "#": M.eye });
    s.ball(48 + ex, 54, 5, 4.5, MOUTH, { tone: 2 });
    s.rect(45 + ex, 50, 6, 2, M.white);
  } else if (atk) {
    s.ball(38 + ex, 41, 8, 8, M.snow, { tone: 3, contour: "full" });
    s.ball(58 + ex, 41, 8, 8, M.snow, { tone: 3, contour: "full" });
    // Both pupils locked on the target, down and to the left.
    s.rect(33 + ex, 43, 3, 3, M.eye).px(33 + ex, 43, M.white);
    s.rect(53 + ex, 43, 3, 3, M.eye).px(53 + ex, 43, M.white);
    // Brows crashed together.
    s.line(31 + ex, 30, 43 + ex, 34, MOUTH).line(31 + ex, 31, 43 + ex, 35, MOUTH);
    s.line(65 + ex, 30, 53 + ex, 34, MOUTH).line(65 + ex, 31, 53 + ex, 35, MOUTH);
    // Yelling.
    s.ball(48 + ex, 55, 6, 4.5, MOUTH, { tone: 2 });
    s.rect(44 + ex, 51, 8, 2, M.white);
    s.rect(46 + ex, 57, 4, 2, flat("#f08c9a"));
  } else {
    s.ball(38, 41, 8, 8, M.snow, { tone: 3, contour: "full" });
    s.ball(58, 41, 8, 8, M.snow, { tone: 3, contour: "full" });
    // Tiny pupils looking different ways.
    s.rect(34, 38, 3, 3, M.eye).px(34, 38, M.white);
    s.rect(60, 43, 3, 3, M.eye).px(60, 43, M.white);
    // Worried brows.
    s.line(30, 32, 37, 29, MOUTH).line(30, 33, 37, 30, MOUTH);
    s.line(66, 32, 59, 29, MOUTH).line(66, 33, 59, 30, MOUTH);
    // Gritted teeth.
    s.rect(42, 52, 13, 5, MOUTH);
    s.rect(43, 53, 11, 3, M.white);
    s.px(46, 53, MOUTH).px(46, 54, MOUTH).px(46, 55, MOUTH);
    s.px(50, 53, MOUTH).px(50, 54, MOUTH).px(50, 55, MOUTH);
  }

  // Lower arms in front, with the big gloves.
  if (hit) {
    tentacle(s, [p(33, 58), p(22, 54), p(13, 46)], 5, 3.8);
    tentacle(s, [p(63, 58), p(76, 56), p(85, 50)], 5, 3.8);
    glove(s, 9, 40, 7.5, 1);
    glove(s, 87, 43, 7.5, -1);
  } else if (atk) {
    // The big one: a lower glove thrown straight down at the camera.
    tentacle(s, [p(63, 58), p(72, 60), p(76, 54)], 5, 3.8);
    glove(s, 77, 47, 8, -1);
    tentacle(s, [p(33, 58), p(24, 60), p(20, 64)], 5.5, 5);
    glove(s, 16, 69, 12.5, 1);
  } else {
    tentacle(s, [p(33, 58), p(24, 64), p(18, 62)], 5, 3.8);
    tentacle(s, [p(63, 58), p(72, 64), p(78, 62)], 5, 3.8);
    glove(s, 16, 56, 8.5, 1);
    glove(s, 80, 56, 8.5, -1);
  }

  // The tangle of lights and the dangling plug.
  const bulbs = hit ? LIVE : DEAD;
  lights(s, [p(26, 33), p(36, 27), p(48, 30), p(60, 25), p(70, 32)], bulbs, 0, hit);
  lights(s, [p(27, 47), p(33, 60), p(44, 65), p(57, 62), p(68, 66)], bulbs, 2, hit);
  lights(s, [p(70, 32), p(73, 48), p(68, 66), p(73, 76)], bulbs, 1, hit);
  if (hit) {
    lights(s, [p(26, 33), p(20, 30), p(15, 24)], bulbs, 3, hit);
  } else if (atk) {
    lights(s, [p(26, 33), p(19, 37), p(14, 40)], bulbs, 3, hit);
  } else {
    lights(s, [p(26, 33), p(21, 38), p(18, 46), p(22, 52)], bulbs, 3, hit);
  }
  const [qx, qy] = p(73, 76);
  s.line(qx, qy, qx + 2, qy + 4, WIRE);
  s.rect(qx + 1, qy + 4, 4, 4, PLUG, { tone: 2 });
  s.px(qx + 2, qy + 8, M.steel, 3).px(qx + 4, qy + 8, M.steel, 3);
  s.px(qx + 2, qy + 9, M.steel, 3).px(qx + 4, qy + 9, M.steel, 3);

  return s.finish();
}

/**
 * Flat on the floor: mantle squashed, gloves down, and one tentacle still up,
 * curled over like a question mark. That hook is the silhouette.
 */
function down(): Sprite {
  const s = cell();
  const STAR = flat("#f5c66a", { bare: true });

  // Far tentacles splayed along the floor.
  tentacle(s, [[30, 78], [20, 82], [13, 84]], 5, 3.6);
  tentacle(s, [[66, 78], [76, 82], [83, 84]], 5, 3.6);
  glove(s, 9, 83, 6.5, 1);
  glove(s, 87, 83, 6.5, -1);
  // The one tentacle left standing: up from behind the mantle, over, and
  // drooping back down at the tip.
  tentacle(s, [[66, 70], [77, 60], [82, 46], [79, 33], [70, 27], [61, 31], [59, 39]], 5.5, 2.6);
  s.ball(59.5, 41, 3, 3, SKIN);
  // Suckers along the inside of the curl.
  for (const [x, y] of [[76, 52], [77, 44], [74, 36], [68, 32]] as const) {
    s.px(x, y, SKIN, 4).px(x, y + 1, SKIN, 4);
  }

  // Squashed mantle.
  s.ball(48, 71, 25, 17, SKIN);
  s.shift((x, y) => (x - 36) ** 2 + (y - 58) ** 2 < 5, 1, SKIN);
  s.shift((x, y) => (x - 61) ** 2 + (y - 59) ** 2 < 3, -1, SKIN);

  // Face: crossed-out eyes, tongue out.
  s.ball(38, 69, 7, 7, M.snow, { tone: 3, contour: "full" });
  s.ball(58, 69, 7, 7, M.snow, { tone: 3, contour: "full" });
  const cross = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];
  s.stamp(36, 67, cross, { "#": M.eye });
  s.stamp(56, 67, cross, { "#": M.eye });
  s.rect(44, 79, 9, 2, MOUTH);
  s.rect(47, 81, 4, 3, flat("#f08c9a"));

  // Front tentacles flopped forward with the big gloves.
  tentacle(s, [[38, 84], [33, 87]], 4.5, 3.6);
  tentacle(s, [[58, 84], [63, 87]], 4.5, 3.6);
  glove(s, 27, 83, 7.5, 1);
  glove(s, 69, 83, 7.5, -1);

  // The lights, dead again, draped over him; the plug lies unplugged.
  lights(s, [[25, 66], [35, 58], [48, 56], [61, 58], [71, 66]], DEAD, 0, false);
  lights(s, [[71, 66], [76, 74], [74, 80]], DEAD, 2, false);
  s.line(25, 66, 20, 74, WIRE);
  s.line(20, 74, 17, 76, WIRE);
  s.rect(14, 75, 4, 4, PLUG, { tone: 2 });
  s.px(13, 76, M.steel, 3).px(13, 78, M.steel, 3);

  // Dizzy stars.
  for (const [x, y] of [[22, 47], [35, 41], [47, 46]] as const) {
    s.stamp(x, y, [".#.", "###", ".#."], { "#": STAR });
  }

  return s.finish();
}

export const mashKraken: FighterArt = {
  id: "mash-kraken",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: lit ellipsoids for the mantle, chained capsules for tentacles, hand-placed eyes, teeth and light bulbs along polyline wires.",
  poses: {
    idle: () => draw("idle"),
    hit: () => draw("hit"),
    defeated: down,
    attack: () => draw("attack"),
  },
};
