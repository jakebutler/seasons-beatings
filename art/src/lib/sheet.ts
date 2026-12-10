/** Contact sheets and scaled previews for inspecting sprites at game size. */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { hexToRgb } from "./color";
import type { Sprite } from "./sprite";

export type SheetCell = { sprite: Sprite; label?: string };

/**
 * Lay sprites out in a grid at an integer scale over a flat backdrop.
 * Labels are not drawn into the image (sprites stay text-free); the caller
 * prints the order.
 */
export async function writeSheet(
  file: string,
  cells: SheetCell[],
  o: { cols?: number; scale?: number; bg?: string; gap?: number } = {},
): Promise<void> {
  const scale = o.scale ?? 3;
  const gap = o.gap ?? 2;
  const cols = o.cols ?? Math.min(cells.length, 6);
  const rows = Math.ceil(cells.length / cols);
  const cw = Math.max(...cells.map((c) => c.sprite.w));
  const ch = Math.max(...cells.map((c) => c.sprite.h));
  const W = cols * cw + (cols + 1) * gap;
  const H = rows * ch + (rows + 1) * gap;
  const [br, bgG, bb] = hexToRgb(o.bg ?? "#1a2436");
  const buf = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    buf[i * 4] = br;
    buf[i * 4 + 1] = bgG;
    buf[i * 4 + 2] = bb;
    buf[i * 4 + 3] = 255;
  }
  cells.forEach((cell, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = gap + col * (cw + gap) + Math.floor((cw - cell.sprite.w) / 2);
    const oy = gap + row * (ch + gap) + (ch - cell.sprite.h);
    const src = cell.sprite.toRGBA();
    for (let y = 0; y < cell.sprite.h; y++) {
      for (let x = 0; x < cell.sprite.w; x++) {
        const si = (y * cell.sprite.w + x) * 4;
        if (src[si + 3] === 0) continue;
        const di = ((oy + y) * W + ox + x) * 4;
        buf[di] = src[si]!;
        buf[di + 1] = src[si + 1]!;
        buf[di + 2] = src[si + 2]!;
      }
    }
  });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } })
    .resize(W * scale, H * scale, { kernel: sharp.kernel.nearest })
    .png()
    .toFile(file);
}
