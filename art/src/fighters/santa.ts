/**
 * S.A.N.T.A. (agent evals): a white ceramic robotic Santa with obsidian
 * joints, violet circuits, an expressive visor and a championship belt.
 * The visor carries the acting: cold cyan slits, pink crosses when hit, and
 * warm gold arcs once he has been hugged.
 */
import { ART_REVISED, cell, type FighterArt, FLOOR, M } from "../lib/kit";
import { flat, material, type Sprite } from "../lib/sprite";

export const CERAMIC = material("ceramic", "#dfe8f3", { shiny: true });
export const JOINT = M.obsidian;
const HAT = M.cranberry;
const FUR = M.snow;
const BELT = M.gold;
export const CIRCUIT = flat("#a987f5");
export const CIRCUIT_HOT = flat("#e6dcff");
const EYE_COLD = flat("#65dde5");
const EYE_HIT = flat("#f16b85");
export const EYE_WARM = flat("#f5c66a");

export type SantaMood = "stern" | "scan" | "hit" | "surprised" | "happy";

/** The visor and its eyes, shared with the hug frames. */
export function visor(s: Sprite, x: number, y: number, mood: SantaMood) {
  s.slab(x, y, 24, 9, 4, JOINT, { bias: -0.15 });
  const L = x + 4;
  const R = x + 14;
  if (mood === "stern") {
    s.stamp(L, y + 3, ["##....", "#####.", ".####."], { "#": EYE_COLD });
    s.stamp(R, y + 3, ["##....", "#####.", ".####."], { "#": EYE_COLD }, { flip: true });
    s.px(L + 2, y + 4, M.white).px(R + 3, y + 4, M.white);
  } else if (mood === "scan") {
    // Evaluating: the eyes widen into one scan line with a hot centre and
    // a row of readout ticks under it.
    s.rect(x + 3, y + 3, 18, 2, EYE_COLD);
    s.rect(x + 9, y + 3, 6, 2, M.white);
    for (const tx of [4, 7, 12, 16, 19]) s.px(x + tx, y + 6, EYE_COLD);
  } else if (mood === "hit") {
    const x5 = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];
    s.stamp(L, y + 2, x5, { "#": EYE_HIT });
    s.stamp(R + 1, y + 2, x5, { "#": EYE_HIT });
  } else if (mood === "surprised") {
    const o = [".###.", "#...#", "#...#", "#...#", ".###."];
    s.stamp(L, y + 2, o, { "#": EYE_COLD });
    s.stamp(R + 1, y + 2, o, { "#": EYE_COLD });
  } else {
    const arc = [".###.", "#...#", "#...#"];
    s.stamp(L, y + 3, arc, { "#": EYE_WARM });
    s.stamp(R + 1, y + 3, arc, { "#": EYE_WARM });
  }
}

export function santaGlove(s: Sprite, cx: number, cy: number, r = 9.5) {
  s.part(() => {
    s.ball(cx, cy, r, r * 0.95, HAT);
    s.ball(cx + (cx < 48 ? r * 0.62 : -r * 0.62), cy - r * 0.5, r * 0.42, r * 0.42, HAT);
  });
}

/** One arm: obsidian shoulder and elbow, ceramic plates, fur cuff, glove. */
export function santaArm(
  s: Sprite,
  shoulder: readonly [number, number],
  elbow: readonly [number, number],
  hand: readonly [number, number],
  o: { glove?: boolean } = {},
) {
  s.limb(shoulder[0], shoulder[1], elbow[0], elbow[1], 5, 4.4, CERAMIC);
  s.ball(elbow[0], elbow[1], 3.8, 3.8, JOINT);
  const fx = hand[0] - elbow[0];
  const fy = hand[1] - elbow[1];
  const len = Math.hypot(fx, fy) || 1;
  const wx = hand[0] - (fx / len) * 8;
  const wy = hand[1] - (fy / len) * 8;
  s.limb(elbow[0], elbow[1], wx, wy, 4.2, 4.6, CERAMIC);
  s.px(Math.round((elbow[0] + wx) / 2), Math.round((elbow[1] + wy) / 2), CIRCUIT);
  s.ball(wx, wy, 5.2, 4, FUR);
  if (o.glove !== false) santaGlove(s, hand[0], hand[1]);
  s.ball(shoulder[0], shoulder[1], 5.6, 5.6, JOINT);
}

export function santaLegs(s: Sprite) {
  s.limb(40, 75, 39, FLOOR - 8, 4.6, 4.2, JOINT);
  s.limb(56, 75, 57, FLOOR - 8, 4.6, 4.2, JOINT);
  s.slab(31, FLOOR - 8, 16, 9, 3.5, JOINT);
  s.slab(49, FLOOR - 8, 16, 9, 3.5, JOINT);
  s.slab(32, FLOOR - 10, 14, 4, 2, FUR);
  s.slab(50, FLOOR - 10, 14, 4, 2, FUR);
}

/**
 * Torso, belt, beard, head and hat. `lean` rocks the top to the right;
 * `nod` lowers the head and hat by that many pixels (he looks down).
 */
export function santaBody(
  s: Sprite,
  mood: SantaMood,
  o: {
    lean?: number;
    circuit?: typeof CIRCUIT;
    pom?: "right" | "left";
    nod?: number;
  } = {},
) {
  const lean = o.lean ?? 0;
  const nod = o.nod ?? 0;
  const sx = (y: number) => Math.round(((76 - y) / 12) * lean);
  const wire = o.circuit ?? CIRCUIT;

  // Torso.
  const tx = sx(58);
  s.ball(48 + tx, 58, 22, 20, CERAMIC);
  // Plate seams.
  s.shift((x, y) => y === 50 && Math.abs(x - 48 - tx) < 17 && x % 2 === 0, -1, CERAMIC);
  // Circuits: two traces down the chest with bright nodes.
  for (const side of [-1, 1]) {
    const cx = 48 + tx + side * 12;
    s.line(cx, 51, cx, 58, wire, 2, 1, CERAMIC);
    s.line(cx, 58, cx + side * 4, 62, wire, 2, 1, CERAMIC);
    s.px(cx, 51, CIRCUIT_HOT).px(cx + side * 4, 62, CIRCUIT_HOT);
    s.line(cx - side * 4, 54, cx, 54, wire, 2, 1, CERAMIC);
  }
  // Championship belt: a gold band that keeps the belly's shading.
  s.rect(24 + tx, 64, 48, 8, BELT, { over: CERAMIC });
  s.shift((x, y) => (y === 64 || y === 71) && x > 24 && x < 72, -1, BELT);
  s.ball(48 + tx, 68, 9.5, 8.5, BELT);
  s.ball(48 + tx, 68, 5.6, 5, HAT);
  s.stamp(46 + tx, 66, ["..#..", ".###.", "#####", ".###.", "..#.."], { "#": [BELT, 4] });
  s.rect(31 + tx, 66, 4, 4, BELT, { tone: 4 });
  s.rect(62 + tx, 66, 4, 4, BELT, { tone: 4 });

  // Beard bib of layered plates.
  const bx = sx(44);
  s.poly(
    [
      [36 + bx, 35],
      [60 + bx, 35],
      [60 + bx, 44],
      [55 + bx, 51],
      [48 + bx, 54],
      [41 + bx, 51],
      [36 + bx, 44],
    ],
    FUR,
  );
  s.shift((x, y) => (y === 43 || y === 48) && x % 3 !== 0, -1, FUR);

  // Head.
  const hx = sx(28);
  s.ball(48 + hx, 29 + nod, 13.5, 12.5, CERAMIC);
  visor(s, 36 + hx, 24 + nod, mood);
  s.ball(43 + hx, 37 + nod, 5.2, 3, FUR);
  s.ball(53 + hx, 37 + nod, 5.2, 3, FUR);
  s.ball(48 + hx, 35 + nod, 2.2, 2.2, HAT);

  // Hat: cranberry cone, fur brim, pom on a drooping tip.
  const cx = sx(10);
  const pomLeft = o.pom === "left";
  s.poly(
    [
      [36 + hx, 19 + nod],
      [60 + hx, 19 + nod],
      [57 + cx, 9 + nod],
      [50 + cx, 4 + nod],
      [41 + cx, 7 + nod],
    ],
    HAT,
  );
  if (pomLeft) {
    s.limb(46 + cx, 6 + nod, 33 + cx, 8 + nod, 4, 3, HAT);
    s.ball(29 + cx, 10 + nod, 4.6, 4.6, FUR);
  } else {
    s.limb(51 + cx, 6 + nod, 65 + cx, 10 + nod, 4, 3, HAT);
    s.ball(69 + cx, 13 + nod, 4.6, 4.6, FUR);
  }
  s.slab(33 + hx, 16 + nod, 30, 7, 3.5, FUR);
}

function draw(pose: "idle" | "hit" | "scan"): Sprite {
  const s = cell();
  santaLegs(s);
  if (pose === "hit") {
    santaArm(s, [27, 47], [17, 42], [12, 30]);
    santaArm(s, [75, 47], [83, 44], [84, 31]);
    santaBody(s, "hit", { lean: 4, pom: "left" });
    // Static on the visor.
    s.px(54, 23, M.cyan).px(40, 31, M.cyan);
  } else if (pose === "scan") {
    // The champion's guard comes up while he runs the numbers: circuits
    // bright, visor scanning.
    santaBody(s, "scan", { circuit: CIRCUIT_HOT });
    s.px(34, 22, M.cyan).px(62, 22, M.cyan).px(33, 30, M.cyan).px(63, 29, M.cyan);
    santaArm(s, [25, 47], [15, 58], [19, 44], { glove: false });
    santaArm(s, [71, 47], [81, 58], [77, 43], { glove: false });
    santaGlove(s, 19, 41);
    santaGlove(s, 77, 40);
  } else {
    santaArm(s, [25, 47], [19, 59], [19, 73]);
    santaArm(s, [71, 47], [77, 59], [77, 73]);
    santaBody(s, "stern");
  }
  return s.finish();
}

export const santa: FighterArt = {
  id: "santa",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: lit ellipsoids for ceramic plates, the belt painted over the belly so it keeps its shading, hand-placed visor eyes and circuit traces.",
  poses: {
    idle: () => draw("idle"),
    hit: () => draw("hit"),
    scan: () => draw("scan"),
  },
};
