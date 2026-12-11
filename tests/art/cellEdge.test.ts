/** @vitest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { EXTRAS, FIGHTERS } from "@/art/src/roster";
import { runPipeline } from "@/scripts/art/pipeline";
import {
  FIGHTER_CLEAR_EDGES,
  PORTRAIT_CLEAR_EDGES,
  cellEdgesTouched,
} from "@/scripts/art/processImage";

type Px = [number, number, number, number];
const INK: Px = [11, 14, 31, 255];
const CLEAR: Px = [0, 0, 0, 0];

async function writeRgba(
  file: string,
  size: number,
  at: (x: number, y: number) => Px,
) {
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) buf.set(at(x, y), (y * size + x) * 4);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(buf, { raw: { width: size, height: size, channels: 4 } })
    .png()
    .toFile(file);
  fs.writeFileSync(
    file.replace(/\.png$/, ".json"),
    JSON.stringify({ pixelPerfect: true }),
  );
}

/** A block of ink from (x0, y0) to (x1, y1) inclusive. */
const block =
  (x0: number, y0: number, x1: number, y1: number) =>
  (x: number, y: number): Px =>
    x >= x0 && x <= x1 && y >= y0 && y <= y1 ? INK : CLEAR;

describe("cellEdgesTouched", () => {
  const image = (size: number, at: (x: number, y: number) => Px) => {
    const buf = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) buf.set(at(x, y), (y * size + x) * 4);
    }
    return buf;
  };

  it("names each edge that holds an opaque pixel", () => {
    expect(cellEdgesTouched(image(8, block(1, 1, 6, 6)), 8, 8)).toEqual([]);
    expect(cellEdgesTouched(image(8, block(3, 0, 4, 4)), 8, 8)).toEqual(["top"]);
    expect(cellEdgesTouched(image(8, block(3, 3, 7, 4)), 8, 8)).toEqual(["right"]);
    expect(cellEdgesTouched(image(8, block(3, 3, 4, 7)), 8, 8)).toEqual(["bottom"]);
    expect(cellEdgesTouched(image(8, block(0, 3, 4, 4)), 8, 8)).toEqual(["left"]);
    expect(cellEdgesTouched(image(8, block(0, 0, 7, 7)), 8, 8)).toEqual([
      "top",
      "right",
      "bottom",
      "left",
    ]);
  });

  it("is satisfied by a single clear pixel of margin", () => {
    expect(cellEdgesTouched(image(8, block(1, 1, 6, 6)), 8, 8)).toEqual([]);
    expect(cellEdgesTouched(image(8, block(1, 1, 7, 6)), 8, 8)).toEqual(["right"]);
  });
});

describe("art pipeline: a fighter never touches its cell edge", () => {
  let root: string;
  let rawRoot: string;
  let outRoot: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "sb-art-edge-"));
    rawRoot = path.join(root, "art", "raw");
    outRoot = path.join(root, "public", "fighters");
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("rejects a fighter pose that reaches the edge, naming the sprite and the edge", async () => {
    await writeRgba(path.join(rawRoot, "king-queue", "decree.png"), 24, block(8, 0, 14, 20));
    await writeRgba(path.join(rawRoot, "king-queue", "idle.png"), 24, block(8, 1, 14, 20));
    await writeRgba(path.join(rawRoot, "copycat-carl", "clones.png"), 24, block(0, 6, 23, 20));

    const result = await runPipeline({ rawRoot, outRoot });
    const reason = (name: string) =>
      result.rows.find((r) => r.source.endsWith(name))?.reason ?? "";

    expect(reason("king-queue/decree.png")).toMatch(
      /^king-queue\/decree touches the top edge of its cell/,
    );
    expect(reason("copycat-carl/clones.png")).toMatch(
      /^copycat-carl\/clones touches the right and left edges of its cell/,
    );
    expect(result.rows.find((r) => r.source.endsWith("king-queue/idle.png"))?.status).toBe(
      "processed",
    );
    expect(result.skipped).toBe(2);
    expect(fs.existsSync(path.join(outRoot, "king-queue", "decree.png"))).toBe(false);
    // A build with a rejected sprite writes no manifest: the one on disk
    // would otherwise be rewritten around art that did not ship.
    expect(result.manifest).toBeNull();
    expect(fs.existsSync(path.join(outRoot, "manifest.json"))).toBe(false);
  });

  it("leaves the last good manifest alone when a later build rejects a sprite", async () => {
    await writeRgba(path.join(rawRoot, "king-queue", "idle.png"), 24, block(8, 1, 14, 20));
    await runPipeline({ rawRoot, outRoot });
    const manifestPath = path.join(outRoot, "manifest.json");
    const good = fs.readFileSync(manifestPath, "utf8");

    await writeRgba(path.join(rawRoot, "king-queue", "idle.png"), 24, block(0, 1, 14, 20));
    const result = await runPipeline({ rawRoot, outRoot });
    expect(result.skipped).toBe(1);
    expect(fs.readFileSync(manifestPath, "utf8")).toBe(good);
  });

  it("lets a portrait run off the bottom of its frame, and nowhere else", async () => {
    await writeRgba(path.join(rawRoot, "coach-orch", "portrait.png"), 16, block(2, 3, 13, 15));
    await writeRgba(path.join(rawRoot, "ref-scheduler", "portrait.png"), 16, block(2, 0, 13, 15));

    const result = await runPipeline({ rawRoot, outRoot });
    const row = (name: string) => result.rows.find((r) => r.source.endsWith(name));

    expect(row("coach-orch/portrait.png")?.status).toBe("processed");
    expect(row("ref-scheduler/portrait.png")?.reason).toMatch(
      /^ref-scheduler\/portrait touches the top edge of its cell/,
    );
  });

  it("does not apply to the arena or the title art, which fill their frame", async () => {
    await writeRgba(path.join(rawRoot, "arena", "north-pole-runtime.png"), 16, block(0, 0, 15, 15));
    await writeRgba(path.join(rawRoot, "title", "key-art.png"), 16, block(0, 0, 15, 15));
    await writeRgba(path.join(rawRoot, "hug", "open.png"), 16, block(1, 1, 14, 14));

    const result = await runPipeline({ rawRoot, outRoot });
    expect(result.processed).toBe(3);
    expect(result.skipped).toBe(0);
  });

  it("applies to hug frames, which stand on the fight stage like a fighter", async () => {
    await writeRgba(path.join(rawRoot, "hug", "open.png"), 16, block(0, 1, 14, 14));
    const result = await runPipeline({ rawRoot, outRoot });
    expect(result.rows[0]?.reason).toMatch(/^hug\/open touches the left edge of its cell/);
  });
});

describe("the drawn roster", () => {
  const rgba = (s: { toRGBA(): Buffer }) => new Uint8Array(s.toRGBA());

  it.each(
    FIGHTERS.flatMap((f) =>
      Object.entries(f.poses).map(([pose, draw]) => [`${f.id}/${pose}`, draw] as const),
    ),
  )("%s stays clear of every edge of its cell", (_name, draw) => {
    const s = draw();
    const touched = cellEdgesTouched(rgba(s), s.w, s.h).filter((e) =>
      FIGHTER_CLEAR_EDGES.includes(e),
    );
    expect(touched).toEqual([]);
  });

  it.each(
    EXTRAS.filter((x) => x.path.endsWith("/portrait")).map((x) => [x.path, x.draw] as const),
  )("%s only runs off the bottom of its frame", (_name, draw) => {
    const s = draw();
    const touched = cellEdgesTouched(rgba(s), s.w, s.h).filter((e) =>
      PORTRAIT_CLEAR_EDGES.includes(e),
    );
    expect(touched).toEqual([]);
  });
});
