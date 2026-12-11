import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { ProcessOptions, SidecarMeta } from "./types";

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

export function isImageFile(filePath: string): boolean {
  return IMAGE_EXTS.has(path.extname(filePath).toLowerCase());
}

export function readSidecar(imagePath: string): SidecarMeta | null {
  const sidecar = imagePath.replace(/\.(png|jpe?g|webp)$/i, ".json");
  if (!fs.existsSync(sidecar)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(sidecar, "utf8")) as SidecarMeta;
    const anchor =
      raw.anchor &&
      typeof raw.anchor.x === "number" &&
      typeof raw.anchor.y === "number"
        ? { x: raw.anchor.x, y: raw.anchor.y }
        : undefined;
    return {
      model: typeof raw.model === "string" ? raw.model : undefined,
      date: typeof raw.date === "string" ? raw.date : undefined,
      prompt:
        typeof raw.prompt === "string"
          ? raw.prompt
          : typeof raw.method === "string"
            ? raw.method
            : undefined,
      pixelPerfect: raw.pixelPerfect === true,
      anchor,
    };
  } catch {
    return null;
  }
}

function colourDistance(
  r: number,
  g: number,
  b: number,
  tr: number,
  tg: number,
  tb: number,
): number {
  const dr = r - tr;
  const dg = g - tg;
  const db = b - tb;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** Sample the four corner pixels and average them as the flat background. */
export function sampleCornerBackground(
  data: Buffer,
  width: number,
  height: number,
  channels: number,
): { r: number; g: number; b: number } {
  const at = (x: number, y: number) => {
    const i = (y * width + x) * channels;
    return { r: data[i]!, g: data[i + 1]!, b: data[i + 2]! };
  };
  const corners = [
    at(0, 0),
    at(width - 1, 0),
    at(0, height - 1),
    at(width - 1, height - 1),
  ];
  return {
    r: Math.round(corners.reduce((s, c) => s + c.r, 0) / 4),
    g: Math.round(corners.reduce((s, c) => s + c.g, 0) / 4),
    b: Math.round(corners.reduce((s, c) => s + c.b, 0) / 4),
  };
}

export function removeFlatBackground(
  data: Buffer,
  width: number,
  height: number,
  channels: number,
  tolerance: number,
): { data: Buffer; channels: 4 } {
  const bg = sampleCornerBackground(data, width, height, channels);
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const si = (y * width + x) * channels;
      const di = (y * width + x) * 4;
      const r = data[si]!;
      const g = data[si + 1]!;
      const b = data[si + 2]!;
      const a = channels === 4 ? data[si + 3]! : 255;
      const dist = colourDistance(r, g, b, bg.r, bg.g, bg.b);
      out[di] = r;
      out[di + 1] = g;
      out[di + 2] = b;
      out[di + 3] = dist <= tolerance ? 0 : a;
    }
  }
  return { data: out, channels: 4 };
}

/** Bounding box of non-transparent pixels. */
export function contentBounds(
  data: Buffer,
  width: number,
  height: number,
): { left: number; top: number; width: number; height: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3]!;
      if (a > 0) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return {
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

/**
 * Pad trimmed content into a square so the feet sit on a shared baseline
 * (bottom of content aligned to cellHeight - baselinePad).
 */
export async function padToSquareBaseline(
  input: sharp.Sharp,
  cell: number,
  baselinePad: number,
): Promise<Buffer> {
  const { data, info } = await input
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bounds = contentBounds(data, info.width, info.height);
  if (!bounds) {
    // Fully transparent — emit empty cell.
    return sharp({
      create: {
        width: cell,
        height: cell,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer();
  }

  const cropped = await sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  })
    .extract(bounds)
    .png()
    .toBuffer();

  const meta = await sharp(cropped).metadata();
  const cw = meta.width ?? bounds.width;
  const ch = meta.height ?? bounds.height;

  // Fit inside (cell - baselinePad) height and full cell width, nearest later.
  const usableH = Math.max(1, cell - baselinePad);
  const scale = Math.min(cell / cw, usableH / ch);
  const tw = Math.max(1, Math.round(cw * scale));
  const th = Math.max(1, Math.round(ch * scale));

  const resized = await sharp(cropped)
    .resize(tw, th, { kernel: sharp.kernel.nearest, fit: "fill" })
    .ensureAlpha()
    .png()
    .toBuffer();

  const left = Math.floor((cell - tw) / 2);
  const top = cell - baselinePad - th;

  return sharp({
    create: {
      width: cell,
      height: cell,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: resized, left, top }])
    .png()
    .toBuffer();
}

export type PixelPerfectResult = {
  width: number;
  height: number;
  colours: number;
};

export type CellEdge = "top" | "right" | "bottom" | "left";

/** A fighter pose must stay clear of all four edges of its cell. */
export const FIGHTER_CLEAR_EDGES: readonly CellEdge[] = [
  "top",
  "right",
  "bottom",
  "left",
];
/** A portrait is a bust: the shoulders run off the bottom on purpose. */
export const PORTRAIT_CLEAR_EDGES: readonly CellEdge[] = ["top", "right", "left"];

/**
 * Which outer rows and columns of an RGBA image hold an opaque pixel, in the
 * order top, right, bottom, left. A fighter that reaches the edge of its cell
 * has lost its outline there and is cut off when the stage slides or shakes
 * it, so the pipeline refuses it.
 */
export function cellEdgesTouched(
  data: Uint8Array,
  width: number,
  height: number,
): CellEdge[] {
  const opaque = (x: number, y: number) => data[(y * width + x) * 4 + 3]! > 0;
  const row = (y: number) => {
    for (let x = 0; x < width; x++) if (opaque(x, y)) return true;
    return false;
  };
  const col = (x: number) => {
    for (let y = 0; y < height; y++) if (opaque(x, y)) return true;
    return false;
  };
  const edges: CellEdge[] = [];
  if (height > 0 && row(0)) edges.push("top");
  if (width > 0 && col(width - 1)) edges.push("right");
  if (height > 0 && row(height - 1)) edges.push("bottom");
  if (width > 0 && col(0)) edges.push("left");
  return edges;
}

/**
 * Copy finished pixel art without touching a pixel. Rejects sources that are
 * not really pixel-perfect: soft alpha, or more colours than the budget.
 * `maxColors` of 0 skips the colour check (backgrounds). `clearEdges`
 * lists the cell edges that must stay empty: a sprite with an opaque pixel in
 * one of those outermost rows or columns is rejected, and `label` names it in
 * the message.
 */
export async function copyPixelPerfect(
  sourcePath: string,
  destPath: string,
  o: {
    maxColors: number;
    square?: boolean;
    clearEdges?: readonly CellEdge[];
    label?: string;
  },
): Promise<PixelPerfectResult> {
  const { data, info } = await sharp(sourcePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (o.square && info.width !== info.height) {
    throw new Error(
      `pixel-perfect sprite must be square, got ${info.width}x${info.height}`,
    );
  }
  const colours = new Set<number>();
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]!;
    if (a === 0) continue;
    if (a !== 255) {
      throw new Error("pixel-perfect source has soft alpha (expected 0 or 255)");
    }
    colours.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
  }
  if (o.maxColors > 0 && colours.size > o.maxColors) {
    throw new Error(
      `pixel-perfect source has ${colours.size} colours (max ${o.maxColors})`,
    );
  }
  if (o.clearEdges && o.clearEdges.length > 0) {
    const edges = cellEdgesTouched(data, info.width, info.height).filter((e) =>
      o.clearEdges!.includes(e),
    );
    if (edges.length > 0) {
      const name = o.label ?? path.basename(sourcePath);
      throw new Error(
        `${name} touches the ${edges.join(" and ")} ${edges.length > 1 ? "edges" : "edge"} of its cell: no opaque pixel may sit in the outermost row or column`,
      );
    }
  }
  // Transparent pixels are normalised to rgba(0,0,0,0); opaque ones are
  // written back exactly as read.
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
    }
  }
  // No `effort`/`colours` here: in sharp those switch on palette
  // quantization, which is exactly what this path must never do.
  await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png({ compressionLevel: 9, palette: false })
    .toFile(destPath);
  return { width: info.width, height: info.height, colours: colours.size };
}

export async function imageSize(
  filePath: string,
): Promise<{ width: number; height: number }> {
  const meta = await sharp(filePath).metadata();
  return { width: meta.width ?? 0, height: meta.height ?? 0 };
}

export async function processFighterSprite(
  sourcePath: string,
  destPath: string,
  options: Pick<
    ProcessOptions,
    "cellSize" | "bgTolerance" | "maxColors" | "baselinePad"
  >,
): Promise<{ cell: number }> {
  const cell = options.cellSize;
  const img = sharp(sourcePath).ensureAlpha();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });

  const cleared = removeFlatBackground(
    data,
    info.width,
    info.height,
    info.channels,
    options.bgTolerance,
  );

  const transparent = sharp(cleared.data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  });

  const squared = await padToSquareBaseline(
    transparent,
    cell,
    options.baselinePad,
  );

  // Re-assert nearest scale (pad already sized) then quantize without dither.
  await sharp(squared)
    .resize(cell, cell, { kernel: sharp.kernel.nearest, fit: "fill" })
    .png({
      palette: true,
      colours: options.maxColors,
      effort: 10,
      dither: 0,
    })
    .toFile(destPath);

  return { cell };
}

export async function processArenaImage(
  sourcePath: string,
  destPath: string,
  width: number,
  height: number,
): Promise<{ width: number; height: number }> {
  await sharp(sourcePath)
    .resize(width, height, { kernel: sharp.kernel.nearest, fit: "fill" })
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(destPath);
  return { width, height };
}

/** Hug frames: same fighter treatment (bg remove + pad + quantize). */
export async function processHugFrame(
  sourcePath: string,
  destPath: string,
  options: Pick<
    ProcessOptions,
    "cellSize" | "bgTolerance" | "maxColors" | "baselinePad"
  >,
): Promise<{ cell: number }> {
  // Hug needs both characters; use a larger default cell if options.cellSize
  // is the fighter cell — callers may pass 2× for hug. Keep as given.
  return processFighterSprite(sourcePath, destPath, options);
}

export function listImageFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => isImageFile(name))
    .map((name) => path.join(dir, name))
    .sort();
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

/** Count unique opaque colours in a PNG (upper bound check for tests). */
export async function countOpaqueColours(filePath: string): Promise<number> {
  const { data, info } = await sharp(filePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const set = new Set<string>();
  for (let i = 0; i < data.length; i += info.channels) {
    const a = data[i + 3]!;
    if (a === 0) continue;
    set.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
  }
  return set.size;
}
