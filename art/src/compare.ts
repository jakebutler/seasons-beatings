/**
 * Before-and-after strips for a redraw, at game size.
 *   pnpm exec tsx art/src/compare.ts <git-rev> <name> [--ring] [--scale=3] <sprite>...
 *
 * <sprite> is a path under public/fighters without its extension, for example
 * `mike-retry/idle`, `hug/open` or `arena/north-pole-runtime`. The top row is
 * the file as it was at <git-rev>; the bottom row is the file on disk now, so
 * run `pnpm art` first. Sprites run left to right in the order given.
 *
 * With --ring every sprite is stood in the ring as the fight stage crops it
 * (221 pixels of arena, the desktop view): Mike's poses face Frank's idle, any
 * other fighter faces Mike's idle, and each row uses its own version of the
 * arena and of the fighter opposite.
 *
 * Writes docs/screenshots/primetime/art/<name>.png. Nothing is labelled in the
 * image; the order is printed.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { hexToRgb } from "./lib/color";
import { CELL, FLOOR } from "./lib/kit";
import { MIKE_FLOOR, OPPONENT_FLOOR } from "./lock";

type Img = { w: number; h: number; data: Buffer };

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "docs", "screenshots", "primetime", "art");
const BACKDROP = "#141c2e";
const GAP = 3;
const RING_W = 221;
const ARENA = "arena/north-pole-runtime";

async function decode(input: Buffer | string): Promise<Img> {
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, data };
}

function loader(rev: string | null) {
  const cache = new Map<string, Promise<Img>>();
  return (rel: string): Promise<Img> => {
    let hit = cache.get(rel);
    if (!hit) {
      const file = `public/fighters/${rel}.png`;
      hit = rev
        ? decode(
            execFileSync("git", ["show", `${rev}:${file}`], {
              cwd: ROOT,
              maxBuffer: 1 << 26,
            }),
          )
        : decode(path.join(ROOT, file));
      cache.set(rel, hit);
    }
    return hit;
  };
}

function canvas(w: number, h: number): Img {
  const [r, g, b] = hexToRgb(BACKDROP);
  const data = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { w, h, data };
}

/** Copy `src` onto `dst`, skipping transparent pixels; `sx0` crops from the left. */
function paste(dst: Img, src: Img, ox: number, oy: number, sx0 = 0, sw = src.w) {
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < sw; x++) {
      const si = (y * src.w + x + sx0) * 4;
      if (!src.data[si + 3]) continue;
      const tx = ox + x;
      const ty = oy + y;
      if (tx < 0 || ty < 0 || tx >= dst.w || ty >= dst.h) continue;
      const di = (ty * dst.w + tx) * 4;
      dst.data[di] = src.data[si]!;
      dst.data[di + 1] = src.data[si + 1]!;
      dst.data[di + 2] = src.data[si + 2]!;
      dst.data[di + 3] = 255;
    }
  }
}

function shadow(dst: Img, cx: number, cy: number, rx: number) {
  const [r, g, b] = hexToRgb("#0b0e1f");
  for (let y = cy - 3; y <= cy + 3; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / 3.2) ** 2;
      if (d > 1 || x < 0 || x >= dst.w || y < 0 || y >= dst.h) continue;
      const di = (y * dst.w + x) * 4;
      dst.data[di] = Math.round(dst.data[di]! * 0.45 + r * 0.55);
      dst.data[di + 1] = Math.round(dst.data[di + 1]! * 0.45 + g * 0.55);
      dst.data[di + 2] = Math.round(dst.data[di + 2]! * 0.45 + b * 0.55);
    }
  }
}

/** One fighter in the ring, placed as art/src/lock.ts places the style lock. */
async function inRing(load: (rel: string) => Promise<Img>, rel: string): Promise<Img> {
  const arena = await load(ARENA);
  const view = canvas(RING_W, arena.h);
  paste(view, arena, 0, 0, Math.floor((arena.w - RING_W) / 2), RING_W);
  const isMike = rel.startsWith("mike-retry/");
  const mike = await load(isMike ? rel : "mike-retry/idle");
  const opponent = await load(isMike ? "frank-n-checkpoint/idle" : rel);
  const oppX = Math.round(RING_W * 0.64) - CELL / 2;
  const mikeX = Math.round(RING_W * 0.3) - CELL / 2;
  shadow(view, oppX + 48, OPPONENT_FLOOR + 1, 26);
  paste(view, opponent, oppX, OPPONENT_FLOOR - FLOOR);
  shadow(view, mikeX + 46, MIKE_FLOOR + 1, 20);
  paste(view, mike, mikeX, MIKE_FLOOR - FLOOR);
  return view;
}

async function main() {
  const args = process.argv.slice(2);
  const flags = args.filter((a) => a.startsWith("--"));
  const [rev, name, ...sprites] = args.filter((a) => !a.startsWith("--"));
  if (!rev || !name || sprites.length === 0) {
    throw new Error("usage: compare.ts <git-rev> <name> [--ring] [--scale=3] <sprite>...");
  }
  // The name becomes a file name in the output folder and the revision an
  // argument to git: neither may be a path or an option.
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) || name.includes("..")) {
    throw new Error(`name must be a plain file name, got "${name}"`);
  }
  if (rev.startsWith("-")) throw new Error(`not a git revision: "${rev}"`);
  for (const rel of sprites) {
    if (rel.startsWith("-") || rel.startsWith("/") || rel.split("/").includes("..")) {
      throw new Error(`not a sprite path: "${rel}"`);
    }
  }
  const ring = flags.includes("--ring");
  const scale = Number(flags.find((f) => f.startsWith("--scale="))?.split("=")[1] ?? 3);

  const rows: Img[][] = [];
  for (const load of [loader(rev), loader(null)]) {
    const row: Img[] = [];
    for (const rel of sprites) row.push(ring ? await inRing(load, rel) : await load(rel));
    rows.push(row);
  }

  const colW = sprites.map((_, i) => Math.max(...rows.map((r) => r[i]!.w)));
  const rowH = rows.map((r) => Math.max(...r.map((c) => c.h)));
  const W = colW.reduce((a, b) => a + b, 0) + GAP * (sprites.length + 1);
  const H = rowH.reduce((a, b) => a + b, 0) + GAP * (rows.length + 1);
  const sheet = canvas(W, H);
  let oy = GAP;
  rows.forEach((row, r) => {
    let ox = GAP;
    row.forEach((img, i) => {
      paste(sheet, img, ox + Math.floor((colW[i]! - img.w) / 2), oy + rowH[r]! - img.h);
      ox += colW[i]! + GAP;
    });
    oy += rowH[r]! + GAP;
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const out = path.join(OUT_DIR, `${name}.png`);
  await sharp(sheet.data, { raw: { width: W, height: H, channels: 4 } })
    .resize(W * scale, H * scale, { kernel: sharp.kernel.nearest })
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log(`wrote ${out}`);
  console.log(`top: ${rev}   bottom: working tree   scale: ${scale}×${ring ? "   in the ring" : ""}`);
  console.log(sprites.map((s, i) => `${i + 1}. ${s}`).join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
