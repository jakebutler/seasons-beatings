/** @vitest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { runPipeline } from "@/scripts/art/pipeline";
import { countOpaqueColours } from "@/scripts/art/processImage";
import { writeSyntheticRaw } from "./makeFixture";

describe("art pipeline", () => {
  let root: string;
  let rawRoot: string;
  let outRoot: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "sb-art-"));
    rawRoot = path.join(root, "art", "raw");
    outRoot = path.join(root, "public", "fighters");
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("prints nothing to process when raw is empty", async () => {
    fs.mkdirSync(rawRoot, { recursive: true });
    const result = await runPipeline({ rawRoot, outRoot });
    expect(result.nothingToProcess).toBe(true);
    expect(fs.existsSync(path.join(outRoot, "manifest.json"))).toBe(false);
  });

  it("removes flat background, sizes to cell, quantizes, writes manifest", async () => {
    const mikeIdle = path.join(rawRoot, "mike-retry", "idle.png");
    const frankIdle = path.join(rawRoot, "frank-n-checkpoint", "idle.png");
    const frankHit = path.join(rawRoot, "frank-n-checkpoint", "hit.png");

    await writeSyntheticRaw(mikeIdle, {
      fill: { r: 185, g: 54, b: 70 },
      bg: { r: 30, g: 200, b: 30 },
    });
    await writeSyntheticRaw(frankIdle, {
      fill: { r: 70, g: 100, b: 40 },
      bg: { r: 200, g: 50, b: 200 },
      shape: "circle",
    });
    await writeSyntheticRaw(frankHit, {
      fill: { r: 20, g: 40, b: 180 },
      bg: { r: 200, g: 50, b: 200 },
    });

    fs.writeFileSync(
      path.join(rawRoot, "mike-retry", "idle.json"),
      JSON.stringify({
        model: "test-model",
        date: "2026-12-10",
        prompt: "synthetic fixture",
      }),
    );

    const cell = 64;
    const result = await runPipeline({
      rawRoot,
      outRoot,
      cellSize: cell,
      bgTolerance: 40,
      maxColors: 32,
      baselinePad: 2,
    });

    expect(result.nothingToProcess).toBe(false);
    expect(result.processed).toBe(3);

    const outMike = path.join(outRoot, "mike-retry", "idle.png");
    expect(fs.existsSync(outMike)).toBe(true);

    const meta = await sharp(outMike).metadata();
    expect(meta.width).toBe(cell);
    expect(meta.height).toBe(cell);

    const colours = await countOpaqueColours(outMike);
    expect(colours).toBeLessThanOrEqual(32);
    expect(colours).toBeGreaterThan(0);

    // Corner of output should be transparent (background removed).
    const { data, info } = await sharp(outMike)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(data[3]).toBe(0);
    expect(info.width).toBe(cell);

    const manifestPath = path.join(outRoot, "manifest.json");
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      fighters: Record<string, { poses: Record<string, { file: string; cell: number }> }>;
    };
    expect(manifest.fighters["mike-retry"]?.poses.idle?.cell).toBe(cell);
    expect(manifest.fighters["frank-n-checkpoint"]?.poses.hit?.file).toContain(
      "/fighters/frank-n-checkpoint/hit.png",
    );

    const provenance = fs.readFileSync(
      path.join(outRoot, "PROVENANCE.md"),
      "utf8",
    );
    expect(provenance).toContain("test-model");
    expect(provenance).toContain("synthetic fixture");
  });
});
