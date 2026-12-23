/**
 * Style lock: Mike, Frank, S.A.N.T.A. and the arena composed at game size.
 *   pnpm exec tsx art/src/lock.ts [opponentId] [pose]
 * Writes .cache/art/lock-desktop.png (221×128 at 3×) and lock-mobile.png
 * (171×128 at 2×), the two crops the fight stage uses.
 */
import path from "node:path";
import sharp from "sharp";
import { ARENAS, ARENA_H, ARENA_W, drawComposite } from "./arenas";
import { hexToRgb } from "./lib/color";
import { CELL, FLOOR } from "./lib/kit";
import { Sprite } from "./lib/sprite";
import { FIGHTERS } from "./roster";

export const OPPONENT_FLOOR = 106;
export const MIKE_FLOOR = 122;

function over(base: Buffer, w: number, s: Sprite, ox: number, oy: number) {
  const src = s.toRGBA();
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const si = (y * s.w + x) * 4;
      if (!src[si + 3]) continue;
      const tx = ox + x;
      const ty = oy + y;
      if (tx < 0 || ty < 0 || tx >= w || ty >= ARENA_H) continue;
      const di = (ty * w + tx) * 4;
      base[di] = src[si]!;
      base[di + 1] = src[si + 1]!;
      base[di + 2] = src[si + 2]!;
      base[di + 3] = 255;
    }
  }
}

function shadow(base: Buffer, w: number, cx: number, cy: number, rx: number) {
  const [r, g, b] = hexToRgb("#0b0e1f");
  for (let y = cy - 3; y <= cy + 3; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / 3.2) ** 2;
      if (d > 1 || x < 0 || x >= w || y < 0 || y >= ARENA_H) continue;
      const di = (y * w + x) * 4;
      base[di] = Math.round(base[di]! * 0.45 + r * 0.55);
      base[di + 1] = Math.round(base[di + 1]! * 0.45 + g * 0.55);
      base[di + 2] = Math.round(base[di + 2]! * 0.45 + b * 0.55);
    }
  }
}

export async function compose(
  file: string,
  o: { width: number; scale: number; opponent: string; pose: string; mikePose: string },
) {
  const themed = ARENAS.some((t) => t.id === o.opponent);
  const arena = drawComposite(themed ? o.opponent : "santa");
  const full = arena.toRGBA();
  const x0 = Math.floor((ARENA_W - o.width) / 2);
  const view = Buffer.alloc(o.width * ARENA_H * 4);
  for (let y = 0; y < ARENA_H; y++) {
    full.copy(view, y * o.width * 4, (y * ARENA_W + x0) * 4, (y * ARENA_W + x0 + o.width) * 4);
  }
  const get = (id: string, pose: string) => {
    const f = FIGHTERS.find((x) => x.id === id);
    if (!f) throw new Error(`no fighter ${id}`);
    return (f.poses[pose] ?? f.poses.idle!)();
  };
  const oppX = Math.round(o.width * 0.64) - CELL / 2;
  const mikeX = Math.round(o.width * 0.3) - CELL / 2;
  shadow(view, o.width, oppX + 48, OPPONENT_FLOOR + 1, 26);
  over(view, o.width, get(o.opponent, o.pose), oppX, OPPONENT_FLOOR - FLOOR);
  shadow(view, o.width, mikeX + 46, MIKE_FLOOR + 1, 20);
  over(view, o.width, get("mike-retry", o.mikePose), mikeX, MIKE_FLOOR - FLOOR);
  await sharp(view, { raw: { width: o.width, height: ARENA_H, channels: 4 } })
    .resize(o.width * o.scale, ARENA_H * o.scale, { kernel: sharp.kernel.nearest })
    .png()
    .toFile(file);
}

async function main() {
  const opponent = process.argv[2] ?? "frank-n-checkpoint";
  const pose = process.argv[3] ?? "idle";
  const mikePose = pose === "hit" ? "punch" : "idle";
  const dir = path.join(process.cwd(), ".cache", "art");
  await compose(path.join(dir, "lock-desktop.png"), { width: 221, scale: 3, opponent, pose, mikePose });
  await compose(path.join(dir, "lock-mobile.png"), { width: 171, scale: 2, opponent, pose, mikePose });
  console.log("wrote lock-desktop.png, lock-mobile.png in", dir);
}

if (process.argv[1]?.endsWith("lock.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
