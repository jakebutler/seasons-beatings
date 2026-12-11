/**
 * Frank N. Checkpoint (durable steps): a patchwork bronze and evergreen
 * mechanical nutcracker. Memory cartridges are slotted into his back and his
 * seams have been repaired more than once.
 */
import { ART_REVISED, cell, type FighterArt, FLOOR, M } from "../lib/kit";
import { INK_MAT, flat, material, type Sprite } from "../lib/sprite";

const COAT = M.evergreen;
// Matte bronze: no specular tone, which keeps Frank inside 32 colours.
const BRONZE = material("frank-bronze", "#b8783f");
const GOLD = M.gold;
const FUR = M.ivory;
// Cartridge shells share the ivory of his whiskers; trousers share the boots.
const CART = M.ivory;
const TROUSER = M.obsidian;
const BOOT = M.obsidian;
const LED = flat("#65dde5");
const STITCH = flat("#f5c66a");

function cartridge(s: Sprite, x: number, y: number, label: string) {
  s.slab(x, y, 9, 15, 1.5, CART);
  s.rect(x + 2, y + 2, 5, 5, flat(label));
  s.px(x + 2, y + 9, LED).px(x + 4, y + 9, INK_MAT).px(x + 6, y + 9, INK_MAT);
}

function glove(s: Sprite, cx: number, cy: number, r: number) {
  s.part(() => {
    s.ball(cx, cy, r, r * 0.95, GOLD);
    s.ball(cx + (cx < 48 ? r * 0.6 : -r * 0.6), cy - r * 0.55, r * 0.42, r * 0.42, GOLD);
  });
  // Lace line across the cuff side.
  s.shift((x, y) => Math.abs(y - (cy + r * 0.45)) < 0.6 && Math.abs(x - cx) < r - 2, -1, GOLD);
}

function draw(pose: "idle" | "hit" | "attack"): Sprite {
  const s = cell();
  const hit = pose === "hit";
  const atk = pose === "attack";
  /**
   * Upper body rocks back to the right when hit and drives down to the left
   * behind a punch; feet stay planted.
   */
  const sx = (y: number) =>
    hit ? Math.round((74 - y) / 9) : atk ? -Math.round((74 - y) / 5.2) : 0;
  const hy = hit ? -1 : 0;

  // Cartridges behind the shoulders; one is knocked loose when hit.
  cartridge(s, 25 + sx(40) - (hit ? 4 : 0), 34 - (hit ? 9 : 0), "#b93646");
  cartridge(s, 62 + sx(40), 33, "#f5c66a");

  // Legs and boots.
  s.slab(38, 71, 9, 14, 1, TROUSER, { bias: 0.35 });
  s.slab(50, 71, 9, 14, 1, TROUSER, { bias: 0.35 });
  s.slab(34, FLOOR - 7, 14, 8, 3, BOOT);
  s.slab(49, FLOOR - 7, 14, 8, 3, BOOT);
  s.rect(36, FLOOR - 8, 10, 2, GOLD, { tone: 2 });
  s.rect(51, FLOOR - 8, 10, 2, GOLD, { tone: 2 });

  // Coat.
  const top = 47 + hy;
  s.poly(
    [
      [30 + sx(top), top],
      [66 + sx(top), top],
      [64 + sx(72), 73],
      [33 + sx(72), 73],
    ],
    COAT,
    { curve: 0.9 },
  );
  // Patchwork: bronze plates riveted over old damage, keeping the shading.
  const t = sx(58);
  s.recolor(COAT, BRONZE, (x, y) => x >= 51 + t && x <= 61 + t && y >= 50 && y <= 60);
  s.recolor(COAT, BRONZE, (x, y) => x >= 33 + t && x <= 41 + t && y >= 61 && y <= 69);
  for (let i = 0; i < 6; i++) {
    s.px(50 + t, 50 + i * 2, STITCH);
    s.px(42 + t, 61 + Math.min(i, 4) * 2, STITCH);
  }
  for (let i = 0; i < 5; i++) {
    s.px(52 + t + i * 2, 61, STITCH);
    s.px(34 + t + Math.min(i, 3) * 2, 60, STITCH);
  }
  // Buttons and belt.
  for (const by of [51, 57, 63]) {
    s.rect(46 + sx(by), by, 2, 2, GOLD, { tone: 3 });
  }
  s.rect(33 + sx(70), 68, 31, 4, BOOT, { tone: 1 });
  s.rect(45 + sx(70), 67, 6, 6, GOLD, { tone: 3 });
  s.rect(47 + sx(70), 69, 2, 2, BOOT, { tone: 1 });

  // Epaulettes.
  s.ball(30 + sx(48), 48 + hy, 6, 3.5, GOLD);
  s.ball(66 + sx(48), 48 + hy, 6, 3.5, GOLD);

  // Head: side tufts, bronze face, hinged jaw.
  const hx = sx(30);
  const jaw = hit ? 4 : 0;
  s.ball(35 + hx, 33 + hy, 4, 7, FUR);
  s.ball(61 + hx, 33 + hy, 4, 7, FUR);
  if (hit) s.rect(40 + hx, 40 + hy, 16, 5, INK_MAT, { tone: 2 });
  s.slab(39 + hx, 39 + hy + jaw, 18, 9, 2, BRONZE, { bias: -0.2 });
  s.slab(36 + hx, 24 + hy, 24, 18, 4, BRONZE);
  // Teeth along the jaw line.
  s.rect(40 + hx, 39 + hy + jaw, 16, 3, FUR, { tone: 3 });
  for (let i = 0; i < 4; i++) s.px(43 + hx + i * 4, 40 + hy + jaw, FUR, 0).px(43 + hx + i * 4, 41 + hy + jaw, FUR, 0);
  // Moustache and nose.
  s.ball(43 + hx, 37 + hy, 4, 2, FUR);
  s.ball(53 + hx, 37 + hy, 4, 2, FUR);
  s.ball(48 + hx, 35 + hy, 2.2, 2.2, BRONZE, { bias: 0.25 });
  // Eyes and brows.
  if (hit) {
    s.stamp(40 + hx, 28 + hy, ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], { "#": INK_MAT });
    s.stamp(51 + hx, 28 + hy, ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], { "#": INK_MAT });
  } else {
    s.rect(40 + hx, 29, 5, 5, M.white);
    s.rect(51 + hx, 29, 5, 5, M.white);
    s.rect(42 + hx, 30, 3, 4, INK_MAT).px(43 + hx, 30, M.white);
    s.rect(51 + hx, 30, 3, 4, INK_MAT).px(52 + hx, 30, M.white);
    s.line(39 + hx, 26, 45 + hx, 28, INK_MAT).line(39 + hx, 27, 45 + hx, 29, INK_MAT);
    s.line(56 + hx, 26, 50 + hx, 28, INK_MAT).line(56 + hx, 27, 50 + hx, 29, INK_MAT);
    if (atk) {
      // Brows right down over the eyes.
      s.line(40 + hx, 29, 45 + hx, 30, INK_MAT).line(56 + hx, 29, 51 + hx, 30, INK_MAT);
    }
  }
  // A welded seam across the brow.
  s.shift((x, y) => y === 25 + hy && x > 37 + hx && x < 59 + hx && x % 2 === 0, -1, BRONZE);

  // Shako: evergreen with gold bands and a bronze repair plate.
  const cx = sx(14);
  s.poly(
    [
      [37 + cx, 7 + hy],
      [59 + cx, 7 + hy],
      [60 + hx, 25 + hy],
      [36 + hx, 25 + hy],
    ],
    COAT,
    { curve: 0.9 },
  );
  s.recolor(COAT, BRONZE, (x, y) => x >= 38 + cx && x <= 45 + cx && y >= 12 + hy && y <= 18 + hy);
  for (let i = 0; i < 4; i++) s.px(46 + cx, 12 + hy + i * 2, STITCH);
  s.rect(36 + hx, 22 + hy, 24, 3, GOLD, { over: [COAT, BRONZE] });
  s.rect(37 + cx, 7 + hy, 22, 2, GOLD, { over: [COAT, BRONZE] });
  s.stamp(50 + cx, 12 + hy, [".#.", "###", ".#."], { "#": [GOLD, 3] });

  // Arms and gloves in front.
  if (hit) {
    s.limb(31 + sx(50), 51, 20, 44, 4.5, 4, COAT);
    s.limb(65 + sx(50), 51, 80, 46, 4.5, 4, COAT);
    glove(s, 15, 38, 8.5);
    glove(s, 84, 40, 8.5);
  } else if (atk) {
    // A straight right, thrown down at the camera: the glove comes forward
    // and grows. The other one is cocked at the chin.
    s.limb(65 + sx(50), 51, 67, 58, 4.5, 4, COAT);
    glove(s, 63, 49, 8);
    s.limb(31 + sx(50), 52, 21, 60, 5, 5.5, COAT);
    s.slab(13, 57, 9, 6, 2, FUR);
    glove(s, 15, 68, 12.5);
  } else {
    s.limb(31, 51, 26, 62, 4.5, 4, COAT);
    s.limb(65, 51, 70, 62, 4.5, 4, COAT);
    glove(s, 27, 63, 9);
    glove(s, 69, 61, 9);
  }

  return s.finish();
}

/** Down and dizzy: sat on the canvas, shako knocked off, a cartridge spilled. */
function down(): Sprite {
  const s = cell();

  // The cartridge still in his back, and the one that fell out.
  cartridge(s, 60, 44, "#f5c66a");
  s.slab(3, FLOOR - 8, 15, 9, 1.5, CART);
  s.rect(5, FLOOR - 6, 5, 5, flat("#b93646"));
  s.px(12, FLOOR - 6, LED).px(12, FLOOR - 4, INK_MAT).px(12, FLOOR - 2, INK_MAT);

  // The shako, on its side to the right.
  s.poly(
    [
      [72, FLOOR - 15],
      [92, FLOOR - 12],
      [91, FLOOR],
      [70, FLOOR],
    ],
    COAT,
    { curve: 0.6 },
  );
  s.rect(71, FLOOR - 14, 3, 14, GOLD, { over: COAT });
  s.rect(89, FLOOR - 12, 2, 12, GOLD, { over: COAT });
  s.recolor(COAT, BRONZE, (x, y) => x >= 77 && x <= 84 && y >= FLOOR - 10 && y <= FLOOR - 4);

  // Legs out in front.
  s.limb(41, 80, 30, 84, 4.5, 4.2, TROUSER, { bias: 0.35 });
  s.limb(55, 80, 62, 84, 4.5, 4.2, TROUSER, { bias: 0.35 });
  s.slab(20, FLOOR - 9, 12, 10, 3, BOOT);
  s.slab(58, FLOOR - 9, 12, 10, 3, BOOT);
  s.rect(21, FLOOR - 10, 10, 2, GOLD, { tone: 2 });
  s.rect(59, FLOOR - 10, 10, 2, GOLD, { tone: 2 });

  // Slumped coat.
  s.poly(
    [
      [33, 58],
      [63, 58],
      [65, 85],
      [31, 85],
    ],
    COAT,
    { curve: 0.9 },
  );
  s.recolor(COAT, BRONZE, (x, y) => x >= 51 && x <= 61 && y >= 61 && y <= 71);
  s.recolor(COAT, BRONZE, (x, y) => x >= 34 && x <= 42 && y >= 72 && y <= 80);
  for (let i = 0; i < 6; i++) s.px(50, 61 + i * 2, STITCH);
  for (let i = 0; i < 5; i++) s.px(43, 72 + i * 2, STITCH);
  for (const by of [62, 68, 74]) s.rect(46, by, 2, 2, GOLD, { tone: 3 });
  s.rect(32, 80, 32, 4, BOOT, { tone: 1 });
  s.rect(45, 79, 6, 6, GOLD, { tone: 3 });
  s.ball(32, 59, 6, 3.5, GOLD);
  s.ball(64, 59, 6, 3.5, GOLD);

  // Head, bare without the hat, jaw hanging open.
  s.ball(35, 45, 4, 7, FUR);
  s.ball(61, 45, 4, 7, FUR);
  s.rect(40, 52, 16, 5, INK_MAT, { tone: 2 });
  s.slab(39, 55, 18, 8, 2, BRONZE, { bias: -0.2 });
  s.slab(36, 34, 24, 20, 4, BRONZE);
  s.rect(40, 55, 16, 3, FUR, { tone: 3 });
  for (let i = 0; i < 4; i++) s.px(43 + i * 4, 56, FUR, 0).px(43 + i * 4, 57, FUR, 0);
  s.ball(43, 49, 4, 2, FUR);
  s.ball(53, 49, 4, 2, FUR);
  s.ball(48, 47, 2.2, 2.2, BRONZE, { bias: 0.25 });
  const x5 = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];
  s.stamp(40, 40, x5, { "#": INK_MAT });
  s.stamp(51, 40, x5, { "#": INK_MAT });
  // The seam where the hat used to sit.
  s.shift((x, y) => y === 35 && x > 37 && x < 59 && x % 2 === 0, -1, BRONZE);

  // Arms limp, gloves on the canvas.
  s.limb(31, 62, 24, 76, 4.5, 4, COAT);
  s.limb(65, 62, 72, 74, 4.5, 4, COAT);
  glove(s, 22, 80, 8.5);
  glove(s, 74, 78, 8.5);

  // Dizzy sparks.
  const spark = flat("#f5c66a", { bare: true });
  s.px(42, 27, spark).px(48, 24, spark).px(55, 28, spark).px(48, 30, flat("#65dde5", { bare: true }));

  return s.finish();
}

export const frankNCheckpoint: FighterArt = {
  id: "frank-n-checkpoint",
  date: ART_REVISED,
  method:
    "Procedural pixel drawing: lit slabs and polygons, patch plates recoloured in place so they keep the coat's shading, hand-placed stitches and face.",
  poses: {
    idle: () => draw("idle"),
    hit: () => draw("hit"),
    defeated: down,
    attack: () => draw("attack"),
  },
};
