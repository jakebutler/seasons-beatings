import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

/** Coloured shape on a flat background for pipeline unit tests. */
export async function writeSyntheticRaw(
  destPath: string,
  opts: {
    width?: number;
    height?: number;
    bg?: { r: number; g: number; b: number };
    fill?: { r: number; g: number; b: number };
    shape?: "rect" | "circle";
  } = {},
): Promise<void> {
  const width = opts.width ?? 256;
  const height = opts.height ?? 256;
  const bg = opts.bg ?? { r: 240, g: 40, b: 200 };
  const fill = opts.fill ?? { r: 40, g: 180, b: 90 };
  const shape = opts.shape ?? "rect";

  fs.mkdirSync(path.dirname(destPath), { recursive: true });

  const base = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: bg,
    },
  });

  const inset = 48;
  const shapeSvg =
    shape === "circle"
      ? `<circle cx="${width / 2}" cy="${height / 2 + 20}" r="${width / 4}" fill="rgb(${fill.r},${fill.g},${fill.b})" />`
      : `<rect x="${inset}" y="${inset}" width="${width - inset * 2}" height="${height - inset * 2}" fill="rgb(${fill.r},${fill.g},${fill.b})" />`;

  await base
    .composite([
      {
        input: Buffer.from(
          `<svg width="${width}" height="${height}">${shapeSvg}</svg>`,
        ),
        top: 0,
        left: 0,
      },
    ])
    .png()
    .toFile(destPath);
}
