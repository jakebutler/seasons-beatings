/**
 * Frank N. Checkpoint (durable steps): a patchwork bronze and evergreen
 * mechanical nutcracker. Memory cartridges are slotted into his back and his
 * seams have been repaired more than once.
 */
import { FLOOR, M, cell, type FighterArt } from "../lib/kit";
import { flat, material, type Sprite } from "../lib/sprite";

const COAT = M.evergreen;
const BRONZE = M.bronze;
const GOLD = M.gold;
const FUR = M.ivory;
const CART = material("frank-cart", "#8fa3b8", { shiny: true });
const TROUSER = material("frank-trouser", "#2c3a5c");
const BOOT = M.obsidian;
const LED = flat("#65dde5");
const STITCH = flat("#f5c66a");

function cartridge(s: Sprite, x: number, y: number, label: string) {
  s.slab(x, y, 9, 15, 1.5, CART);
  s.rect(x + 2, y + 2, 5, 5, material(`cart-label-${label}`, label), {
    tone: 2,
  });
  s.px(x + 2, y + 9, LED).px(x + 4, y + 9, M.eye).px(x + 6, y + 9, M.eye);
}

function glove(s: Sprite, cx: number, cy: number, r: number) {
  s.part(() => {
    s.ball(cx, cy, r, r * 0.95, GOLD);
    s.ball(cx + (cx < 48 ? r * 0.6 : -r * 0.6), cy - r * 0.55, r * 0.42, r * 0.42, GOLD);
  });
  // Lace line across the cuff side.
  s.shift((x, y) => Math.abs(y - (cy + r * 0.45)) < 0.6 && Math.abs(x - cx) < r - 2, -1, GOLD);
}

function draw(pose: "idle" | "hit"): Sprite {
  const s = cell();
  const hit = pose === "hit";
  /** Upper body rocks back to the right when hit; feet stay planted. */
  const sx = (y: number) => (hit ? Math.round((74 - y) / 9) : 0);
  const hy = hit ? -1 : 0;

  // Cartridges behind the shoulders; one is knocked loose when hit.
  cartridge(s, 25 + sx(40) - (hit ? 4 : 0), 34 - (hit ? 9 : 0), "#b93646");
  cartridge(s, 62 + sx(40), 33, "#f5c66a");

  // Legs and boots.
  s.slab(38, 71, 9, 14, 1, TROUSER);
  s.slab(50, 71, 9, 14, 1, TROUSER);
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
  if (hit) s.rect(40 + hx, 40 + hy, 16, 5, M.eye, { tone: 2 });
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
    s.stamp(40 + hx, 28 + hy, ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], { "#": M.eye });
    s.stamp(51 + hx, 28 + hy, ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], { "#": M.eye });
  } else {
    s.rect(40 + hx, 29, 5, 5, M.white);
    s.rect(51 + hx, 29, 5, 5, M.white);
    s.rect(42 + hx, 30, 3, 4, M.eye).px(43 + hx, 30, M.white);
    s.rect(51 + hx, 30, 3, 4, M.eye).px(52 + hx, 30, M.white);
    s.line(39 + hx, 26, 45 + hx, 28, M.eye).line(39 + hx, 27, 45 + hx, 29, M.eye);
    s.line(56 + hx, 26, 50 + hx, 28, M.eye).line(56 + hx, 27, 50 + hx, 29, M.eye);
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
  } else {
    s.limb(31, 51, 26, 62, 4.5, 4, COAT);
    s.limb(65, 51, 70, 62, 4.5, 4, COAT);
    glove(s, 27, 63, 9);
    glove(s, 69, 61, 9);
  }

  return s.finish();
}

export const frankNCheckpoint: FighterArt = {
  id: "frank-n-checkpoint",
  method:
    "Procedural pixel drawing: lit slabs and polygons, patch plates recoloured in place so they keep the coat's shading, hand-placed stitches and face.",
  poses: { idle: () => draw("idle"), hit: () => draw("hit") },
};
