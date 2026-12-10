/**
 * Mutex Twins (concurrency keys): two gingerbread heads sharing one body.
 * The left head is iced cranberry, the right evergreen; each has one glove
 * and they glare at each other over a gold padlock. The sprite is never
 * mirrored, so red stays on the viewer's left.
 */
import { M, cell, type FighterArt } from "../lib/kit";
import { flat, material, type Material, type Sprite } from "../lib/sprite";

const BREAD = material("twins-bread", "#b06a34");
const RED = M.cranberry;
const GREEN = material("twins-green", "#2f8a6c", { shiny: true });
const ICING = M.ivory;
const LOCK = M.gold;
const DARK = M.eye;
const CRUMB = flat("#c98a4d", { bare: true });

type Mood = "glare" | "shout" | "hurt" | "shock" | "smug" | "dizzy";
type Arms = "guard" | "shake" | "flung" | "down";

type Look = {
  left: Mood;
  right: Mood;
  /** Head offsets from the rest position. */
  headL: readonly [number, number];
  headR: readonly [number, number];
  arms: Arms;
  lean: number;
  lockOpen: boolean;
  sit: boolean;
  crumbs: boolean;
};

/** Piped icing: a two-row zigzag that only lands on gingerbread. */
function piping(s: Sprite, x0: number, x1: number, y: number) {
  for (let x = x0; x <= x1; x++) {
    const yy = y + (x % 2);
    if (s.matAt(x, yy) === BREAD) s.px(x, yy, ICING, 3);
  }
}

function glove(s: Sprite, cx: number, cy: number, mat: Material, thumb: 1 | -1) {
  s.part(() => {
    s.ball(cx, cy, 9, 8.6, mat);
    s.ball(cx + thumb * 5.6, cy - 4.6, 3.8, 3.8, mat);
  });
  s.shift(
    (x, y) => Math.abs(y - (cy + 4)) < 0.6 && Math.abs(x - cx) < 7,
    -1,
    mat,
  );
}

/**
 * One head. `side` is -1 for the left (red) head and 1 for the right; the
 * pupils and brows point towards the other head.
 */
function head(
  s: Sprite,
  cx: number,
  cy: number,
  icing: Material,
  side: -1 | 1,
  mood: Mood,
) {
  s.ball(cx, cy, 13, 12, BREAD, { flatten: 0.25 });
  // Icing cap with a scalloped drip edge.
  s.recolor(BREAD, icing, (x, y) => {
    const drip = cy - 5 + (Math.floor((x - cx + 40) / 3) % 2 ? 2 : 0);
    return Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.08) < 13.2 && y < drip;
  });
  const inward = -side;
  const L = cx - 8;
  const R = cx + 3;
  const ey = cy - 2;
  const W = M.white;
  if (mood === "shout") {
    // The glare, nose to nose, with the mouth wide open.
    for (const ex of [L, R]) {
      s.stamp(ex, ey, [".ooo.", "ooooo", "ooooo", ".ooo."], { o: W });
      s.rect(ex + (inward > 0 ? 3 : 0), ey + 1, 2, 2, DARK);
    }
    s.line(L - 1, ey - 4, L + 4, ey - 1, DARK).line(L - 1, ey - 3, L + 4, ey, DARK);
    s.line(R + 5, ey - 4, R, ey - 1, DARK).line(R + 5, ey - 3, R, ey, DARK);
    s.rect(cx - 3 + inward, cy + 4, 7, 5, DARK);
    s.rect(cx - 3 + inward, cy + 4, 7, 1, ICING, { tone: 3 });
    s.rect(cx - 1 + inward, cy + 7, 3, 2, RED, { tone: 2 });
  } else if (mood === "glare") {
    // Round icing eyes, pupils hard over towards the other twin.
    for (const ex of [L, R]) {
      s.stamp(ex, ey, [".ooo.", "ooooo", "ooooo", ".ooo."], { o: W });
      s.rect(ex + (inward > 0 ? 3 : 0), ey + 1, 2, 2, DARK);
    }
    // Brows slant down towards the middle of the face.
    s.line(L - 1, ey - 3, L + 4, ey - 1, DARK);
    s.line(R + 5, ey - 3, R, ey - 1, DARK);
    s.stamp(cx - 4, cy + 6, [".######.", "#......#"], { "#": ICING });
  } else if (mood === "hurt") {
    const x5 = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];
    s.stamp(L, ey - 1, x5, { "#": DARK });
    s.stamp(R, ey - 1, x5, { "#": DARK });
    s.stamp(cx - 4, cy + 5, ["#.#.#.#.", ".#.#.#.#"], { "#": ICING });
  } else if (mood === "shock") {
    const wide = [".ooo.", "ooooo", "oo#oo", "ooooo", ".ooo."];
    s.stamp(L, ey - 1, wide, { o: W, "#": DARK });
    s.stamp(R, ey - 1, wide, { o: W, "#": DARK });
    s.rect(cx - 2, cy + 5, 4, 4, DARK);
    s.rect(cx - 2, cy + 5, 4, 1, ICING, { tone: 3 });
  } else if (mood === "smug") {
    // Eyes shut in a grin at the other twin's bad luck.
    const shut = [".###.", "#...#"];
    s.stamp(L, ey, shut, { "#": DARK });
    s.stamp(R, ey, shut, { "#": DARK });
    s.stamp(cx - 4, cy + 5, ["#......#", ".######."], { "#": ICING });
  } else {
    const swirl = [".###.", "#...#", "#.#.#", "#.###", ".#..."];
    s.stamp(L, ey - 1, swirl, { "#": DARK });
    s.stamp(R, ey - 1, swirl, { "#": DARK }, { flip: true });
    s.stamp(cx - 3, cy + 6, ["#.#.#.", ".#.#.#"], { "#": ICING });
  }
  // A gumdrop on the icing cap.
  s.ball(cx + side * 2, cy - 12, 2.6, 2.2, icing === RED ? GREEN : RED);
}

function padlock(s: Sprite, cx: number, cy: number, open: boolean) {
  // Shackle first, then the body over its feet.
  if (open) {
    s.arc(cx + 3, cy - 6, 4, 180, 360, LOCK, 3);
    s.arc(cx + 3, cy - 6, 3, 180, 360, LOCK, 1);
    s.rect(cx + 6, cy - 6, 2, 4, LOCK, { tone: 2 });
  } else {
    s.arc(cx, cy - 4, 4, 180, 360, LOCK, 3);
    s.arc(cx, cy - 4, 3, 180, 360, LOCK, 1);
    s.rect(cx - 4, cy - 4, 2, 3, LOCK, { tone: 3 });
    s.rect(cx + 3, cy - 4, 2, 3, LOCK, { tone: 1 });
  }
  s.slab(cx - 6, cy - 2, 12, 10, 2, LOCK);
  s.rect(cx - 1, cy + 1, 2, 2, DARK);
  s.rect(cx - 0.5, cy + 3, 1, 2, DARK);
}

function draw(o: Look): Sprite {
  const s = cell();
  const dy = o.sit ? 10 : 0;
  const sx = (y: number) => Math.round(((80 - y) / 11) * o.lean);

  // Legs.
  if (!o.sit) {
    s.limb(40, 74, 37, 84.4, 6.6, 6.2, BREAD);
    s.limb(56, 74, 59, 84.4, 6.6, 6.2, BREAD);
    piping(s, 31, 43, 81);
    piping(s, 53, 65, 81);
  }

  // Arms behind the body.
  const ay = 52 + dy;
  const hands: Record<Arms, readonly [readonly [number, number], readonly [number, number]]> = {
    guard: [
      [19, 56],
      [77, 55],
    ],
    shake: [
      [15, 38],
      [81, 36],
    ],
    flung: [
      [12, 40],
      [84, 43],
    ],
    down: [
      [14, 80],
      [82, 80],
    ],
  };
  const [handL, handR] = hands[o.arms];
  s.limb(32 + sx(ay), ay, handL[0] + 4, handL[1] + 2, 5.6, 5.2, BREAD);
  s.limb(64 + sx(ay), ay, handR[0] - 4, handR[1] + 2, 5.6, 5.2, BREAD);

  // Two necks into one shared body: a thick cookie.
  const bx = sx(60);
  const hx = sx(28);
  const headL = [35 + hx + o.headL[0], 30 + dy + o.headL[1]] as const;
  const headR = [61 + hx + o.headR[0], 30 + dy + o.headR[1]] as const;
  s.limb(headL[0], headL[1] + 8, 39 + bx, 47 + dy, 5.4, 6, BREAD);
  s.limb(headR[0], headR[1] + 8, 57 + bx, 47 + dy, 5.4, 6, BREAD);
  s.slab(29 + bx, 42 + dy, 38, o.sit ? 30 : 36, 11, BREAD, { curve: 0.62 });
  if (o.sit) {
    // Sat down: legs stick out towards the viewer, over the body.
    s.limb(40, 80, 27, 85, 6.6, 6.2, BREAD);
    s.limb(56, 80, 69, 85, 6.6, 6.2, BREAD);
    piping(s, 20, 28, 81);
    piping(s, 68, 76, 81);
  }
  // Icing: a seam down the middle and a gumdrop button on each half.
  for (let y = 69 + dy; y < 78 + dy; y += 2) {
    if (s.matAt(48 + bx, y) === BREAD) s.px(48 + bx, y, ICING, 3);
  }
  s.ball(38 + bx, 68 + dy, 2.6, 2.4, RED);
  s.ball(58 + bx, 68 + dy, 2.6, 2.4, GREEN);
  piping(s, 33 + bx, 63 + bx, 49 + dy);

  // Heads.
  head(s, headL[0], headL[1], RED, -1, o.left);
  head(s, headR[0], headR[1], GREEN, 1, o.right);

  padlock(s, 48 + bx, 58 + dy, o.lockOpen);

  // Gloves in front, one each.
  glove(s, handL[0], handL[1], RED, 1);
  glove(s, handR[0], handR[1], GREEN, -1);
  // Wrist piping peeks out behind each glove.
  piping(s, handL[0] + 6, handL[0] + 12, handL[1] + 6);
  piping(s, handR[0] - 12, handR[0] - 6, handR[1] + 6);

  if (o.crumbs) {
    for (const [x, y] of [
      [70, 8],
      [76, 12],
      [82, 20],
      [24, 6],
      [16, 16],
      [50, 6],
    ] as const) {
      s.px(x, y, CRUMB).px(x + 1, y, CRUMB).px(x, y + 1, CRUMB);
    }
  }

  return s.finish();
}

const REST: Look = {
  left: "glare",
  right: "glare",
  headL: [0, 0],
  headR: [0, 0],
  arms: "guard",
  lean: 0,
  lockOpen: false,
  sit: false,
  crumbs: false,
};

export const mutexTwins: FighterArt = {
  id: "mutex-twins",
  method:
    "Procedural pixel drawing: a lit cookie slab and two ellipsoid heads, icing recoloured in place so it keeps the gingerbread's shading, hand-placed faces, piping and padlock.",
  poses: {
    idle: () => draw(REST),
    hit: () =>
      draw({
        ...REST,
        left: "hurt",
        right: "shock",
        headL: [-4, -3],
        headR: [5, -4],
        arms: "flung",
        lean: 1,
        lockOpen: true,
        crumbs: true,
      }),
    // Whose turn is it? Heads together, fists up, both shouting.
    argue: () =>
      draw({
        ...REST,
        left: "shout",
        right: "shout",
        headL: [3, 1],
        headR: [-3, -1],
        arms: "shake",
      }),
    "hit-left": () =>
      draw({ ...REST, left: "hurt", right: "smug", headL: [-5, -3], crumbs: false }),
    "hit-right": () =>
      draw({ ...REST, left: "smug", right: "hurt", headR: [5, -3], crumbs: false }),
    defeated: () =>
      draw({
        ...REST,
        left: "dizzy",
        right: "dizzy",
        headL: [-3, 2],
        headR: [3, 2],
        arms: "down",
        lockOpen: true,
        sit: true,
      }),
  },
};
