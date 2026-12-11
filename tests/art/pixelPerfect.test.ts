/** @vitest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { runPipeline } from "@/scripts/art/pipeline";

type Px = [number, number, number, number];

async function writeRgba(
  file: string,
  width: number,
  height: number,
  at: (x: number, y: number) => Px,
) {
  const buf = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      buf.set(at(x, y), (y * width + x) * 4);
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(buf, { raw: { width, height, channels: 4 } }).png().toFile(file);
  return buf;
}

async function readRgba(file: string) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, info };
}

function sidecar(image: string, meta: Record<string, unknown>) {
  fs.writeFileSync(image.replace(/\.png$/, ".json"), JSON.stringify(meta));
}

describe("art pipeline: pixel-perfect sources", () => {
  let root: string;
  let rawRoot: string;
  let outRoot: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "sb-art-pp-"));
    rawRoot = path.join(root, "art", "raw");
    outRoot = path.join(root, "public", "fighters");
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  // A small sprite with near-black ink on a transparent ground: the flat
  // background remover would eat the ink, and the trim-and-fit step would
  // rescale it. Neither may happen.
  const sprite = (x: number, y: number): Px => {
    if (x >= 10 && x < 20 && y >= 30 && y < 44) {
      if (x === 10 || y === 43) return [11, 14, 31, 255];
      return (x + y) % 2 ? [185, 54, 70, 255] : [245, 230, 203, 255];
    }
    return [0, 0, 0, 0];
  };

  it("copies a flagged sprite without changing a pixel", async () => {
    const src = path.join(rawRoot, "mike-retry", "idle.png");
    const original = await writeRgba(src, 48, 48, sprite);
    sidecar(src, {
      model: "claude-fable-5-2",
      date: "2026-12-10",
      method: "drawn by code",
      pixelPerfect: true,
      anchor: { x: 24, y: 44 },
    });

    const result = await runPipeline({ rawRoot, outRoot, cellSize: 96 });
    expect(result.processed).toBe(1);
    expect(result.skipped).toBe(0);

    const out = await readRgba(path.join(outRoot, "mike-retry", "idle.png"));
    expect(out.info.width).toBe(48);
    expect(out.info.height).toBe(48);
    expect(Buffer.compare(out.data, original)).toBe(0);

    // The cell comes from the file, not from the default; the anchor from
    // the sidecar.
    const pose = result.manifest?.fighters["mike-retry"]?.poses.idle;
    expect(pose?.cell).toBe(48);
    expect(pose?.anchor).toEqual({ x: 24, y: 44 });

    const provenance = fs.readFileSync(
      path.join(outRoot, "PROVENANCE.md"),
      "utf8",
    );
    expect(provenance).toContain("claude-fable-5-2");
    expect(provenance).toContain("drawn by code");
  });

  it("still post-processes an unflagged export", async () => {
    const src = path.join(rawRoot, "santa", "idle.png");
    await writeRgba(src, 200, 200, (x, y) =>
      x > 60 && x < 140 && y > 40 && y < 180
        ? [40, 180, 90, 255]
        : [240, 40, 200, 255],
    );
    const result = await runPipeline({ rawRoot, outRoot, cellSize: 64 });
    const pose = result.manifest?.fighters.santa?.poses.idle;
    expect(pose?.cell).toBe(64);
    const out = await readRgba(path.join(outRoot, "santa", "idle.png"));
    expect(out.info.width).toBe(64);
    // Background removed.
    expect(out.data[3]).toBe(0);
  });

  it("rejects a flagged sprite with soft alpha", async () => {
    const src = path.join(rawRoot, "santa", "idle.png");
    await writeRgba(src, 16, 16, (x) =>
      x < 8 ? [200, 200, 200, 255] : [200, 200, 200, 128],
    );
    sidecar(src, { pixelPerfect: true });
    const result = await runPipeline({ rawRoot, outRoot });
    expect(result.processed).toBe(0);
    expect(result.rows[0]?.status).toBe("skipped");
    expect(result.rows[0]?.reason).toMatch(/soft alpha/);
    expect(fs.existsSync(path.join(outRoot, "santa", "idle.png"))).toBe(false);
  });

  it("rejects a flagged sprite over the colour budget", async () => {
    const src = path.join(rawRoot, "santa", "idle.png");
    await writeRgba(src, 16, 16, (x, y) => [x * 16, y * 16, 90, 255]);
    sidecar(src, { pixelPerfect: true });
    const result = await runPipeline({ rawRoot, outRoot, maxColors: 32 });
    expect(result.rows[0]?.status).toBe("skipped");
    expect(result.rows[0]?.reason).toMatch(/256 colours \(max 32\)/);
  });

  it("rejects a flagged fighter sprite that is not square", async () => {
    const src = path.join(rawRoot, "santa", "idle.png");
    await writeRgba(src, 16, 24, () => [10, 20, 30, 255]);
    sidecar(src, { pixelPerfect: true });
    const result = await runPipeline({ rawRoot, outRoot });
    expect(result.rows[0]?.reason).toMatch(/must be square/);
  });

  it("copies a pixel-perfect arena and title art at their own sizes", async () => {
    const arena = path.join(rawRoot, "arena", "north-pole-runtime.png");
    const arenaPixels = await writeRgba(arena, 40, 12, (x, y) => [
      x * 6,
      y * 20,
      (x * y) % 255,
      255,
    ]);
    sidecar(arena, { pixelPerfect: true });
    const title = path.join(rawRoot, "title", "key-art.png");
    await writeRgba(title, 30, 10, (x) =>
      x % 3 === 0 ? [0, 0, 0, 0] : [245, 198, 106, 255],
    );

    const result = await runPipeline({ rawRoot, outRoot });
    expect(result.processed).toBe(2);
    expect(result.manifest?.arena).toEqual({
      file: "/fighters/arena/north-pole-runtime.png",
      width: 40,
      height: 12,
    });
    expect(result.manifest?.title).toEqual({
      file: "/fighters/title/key-art.png",
      width: 30,
      height: 10,
    });
    const out = await readRgba(
      path.join(outRoot, "arena", "north-pole-runtime.png"),
    );
    // More than 32 colours is fine for a background; nothing is quantized.
    expect(Buffer.compare(out.data, arenaPixels)).toBe(0);
    // Title art is not a fighter.
    expect(result.manifest?.fighters.title).toBeUndefined();
  });

  it("gives hug frames a double colour budget, and still enforces it", async () => {
    // The outermost row and column stay clear: hug frames and fighters may
    // not touch their cell edge, and this test is about colours.
    const colours = (n: number) => (x: number, y: number): Px => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return [0, 0, 0, 0];
      const i = (y * 16 + x) % n;
      return [i * 3, 255 - i * 3, 90, 255];
    };
    const ok = path.join(rawRoot, "hug", "open.png");
    await writeRgba(ok, 16, 16, colours(50));
    sidecar(ok, { pixelPerfect: true });
    const tooMany = path.join(rawRoot, "hug", "mutual.png");
    await writeRgba(tooMany, 16, 16, colours(70));
    sidecar(tooMany, { pixelPerfect: true });
    // The same 50 colours are too many for a single fighter.
    const fighter = path.join(rawRoot, "santa", "idle.png");
    await writeRgba(fighter, 16, 16, colours(50));
    sidecar(fighter, { pixelPerfect: true });

    const result = await runPipeline({ rawRoot, outRoot });
    const byOutput = new Map(result.rows.map((r) => [path.basename(r.source), r]));
    expect(byOutput.get("open.png")?.status).toBe("processed");
    expect(byOutput.get("mutual.png")?.reason).toMatch(/70 colours \(max 64\)/);
    expect(byOutput.get("idle.png")?.reason).toMatch(/50 colours \(max 32\)/);
  });

  it("keeps pixel-perfect hug frames at their own cell", async () => {
    const src = path.join(rawRoot, "hug", "open.png");
    await writeRgba(src, 128, 128, (x, y) =>
      x > 40 && x < 90 && y > 30 && y < 120
        ? [223, 232, 243, 255]
        : [0, 0, 0, 0],
    );
    sidecar(src, { pixelPerfect: true });
    const result = await runPipeline({ rawRoot, outRoot });
    expect(result.manifest?.hug).toEqual([
      { id: "open", file: "/fighters/hug/open.png", cell: 128 },
    ]);
  });
});
