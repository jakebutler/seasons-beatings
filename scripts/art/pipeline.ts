import fs from "node:fs";
import path from "node:path";
import {
  FIGHTER_CLEAR_EDGES,
  PORTRAIT_CLEAR_EDGES,
  copyPixelPerfect,
  ensureDir,
  imageSize,
  isImageFile,
  listImageFiles,
  processArenaImage,
  processFighterSprite,
  processHugFrame,
  readSidecar,
} from "./processImage";
import type {
  FightersManifest,
  PoseEntry,
  ProcessOptions,
  ProcessRow,
  SidecarMeta,
} from "./types";

export const DEFAULT_OPTIONS: ProcessOptions = {
  rawRoot: path.join(process.cwd(), "art", "raw"),
  outRoot: path.join(process.cwd(), "public", "fighters"),
  cellSize: 96,
  arenaWidth: 384,
  arenaHeight: 128,
  bgTolerance: 28,
  maxColors: 32,
  hugMaxColors: 64,
  baselinePad: 4,
};

export type ProvenanceRow = {
  file: string;
  model: string;
  date: string;
  prompt: string;
};

function poseIdFromFilename(filePath: string): string {
  return path.basename(filePath, path.extname(filePath)).toLowerCase();
}

function collectRawSets(rawRoot: string): {
  fighters: Map<string, string[]>;
  arena: string[];
  arenas: string[];
  hug: string[];
  title: string[];
} {
  const fighters = new Map<string, string[]>();
  const arena: string[] = [];
  const arenas: string[] = [];
  const hug: string[] = [];
  const title: string[] = [];

  if (!fs.existsSync(rawRoot)) {
    return { fighters, arena, arenas, hug, title };
  }

  for (const entry of fs.readdirSync(rawRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const id = entry.name;
    const dir = path.join(rawRoot, id);
    const images = listImageFiles(dir);
    if (images.length === 0) continue;
    if (id === "arena") {
      arena.push(...images);
    } else if (id === "arenas") {
      arenas.push(...images);
    } else if (id === "hug") {
      hug.push(...images);
    } else if (id === "title") {
      title.push(...images);
    } else {
      fighters.set(id, images);
    }
  }

  return { fighters, arena, arenas, hug, title };
}

/** Frames in the crowd sheet, stacked top to bottom. */
const CROWD_FRAMES = 2;

function publicUrl(outRoot: string, absPath: string): string {
  // outRoot is …/public/fighters → URLs are /fighters/…
  const fromPublic = path.relative(path.dirname(outRoot), absPath);
  return "/" + fromPublic.split(path.sep).join("/");
}

function emptyManifest(options: ProcessOptions): FightersManifest {
  return {
    version: 1,
    cellSize: options.cellSize,
    arenaSize: { width: options.arenaWidth, height: options.arenaHeight },
    fighters: {},
    arena: null,
    arenas: {},
    crowd: null,
    hug: [],
    title: null,
  };
}

export type AnchorMap = Map<string, { x: number; y: number }>;

/**
 * Rebuild the manifest by scanning public/fighters outputs. Sizes are read
 * from the files themselves, so pixel-perfect art keeps whatever cell it was
 * drawn at. `anchors` maps a public URL to a sidecar anchor.
 */
export async function buildManifestFromOutputs(
  outRoot: string,
  options: ProcessOptions,
  anchors: AnchorMap = new Map(),
): Promise<FightersManifest> {
  const manifest = emptyManifest(options);

  if (!fs.existsSync(outRoot)) return manifest;

  for (const entry of fs.readdirSync(outRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const id = entry.name;
    const dir = path.join(outRoot, id);

    if (id === "arena") {
      const files = listImageFiles(dir);
      const first = files[0];
      if (first) {
        const size = await imageSize(first);
        manifest.arena = {
          file: publicUrl(outRoot, first),
          width: size.width,
          height: size.height,
        };
      }
      continue;
    }

    if (id === "arenas") {
      const files = new Map(
        listImageFiles(dir).map((f) => [poseIdFromFilename(f), f]),
      );
      for (const [name, back] of files) {
        if (name === "crowd") {
          const size = await imageSize(back);
          manifest.crowd = {
            file: publicUrl(outRoot, back),
            width: size.width,
            height: size.height / CROWD_FRAMES,
            frames: CROWD_FRAMES,
          };
          continue;
        }
        if (!name.endsWith("-back")) continue;
        const opponent = name.slice(0, -"-back".length);
        const ring = files.get(`${opponent}-ring`);
        if (!ring) continue;
        const size = await imageSize(back);
        manifest.arenas[opponent] = {
          back: publicUrl(outRoot, back),
          ring: publicUrl(outRoot, ring),
          width: size.width,
          height: size.height,
        };
      }
      continue;
    }

    if (id === "title") {
      const first = listImageFiles(dir)[0];
      if (first) {
        const size = await imageSize(first);
        manifest.title = {
          file: publicUrl(outRoot, first),
          width: size.width,
          height: size.height,
        };
      }
      continue;
    }

    if (id === "hug") {
      for (const file of listImageFiles(dir)) {
        const frameId = poseIdFromFilename(file);
        const size = await imageSize(file);
        manifest.hug.push({
          id: frameId,
          file: publicUrl(outRoot, file),
          cell: size.width,
        });
      }
      continue;
    }

    const poses: Record<string, PoseEntry> = {};
    for (const file of listImageFiles(dir)) {
      const pose = poseIdFromFilename(file);
      const url = publicUrl(outRoot, file);
      const size = await imageSize(file);
      poses[pose] = {
        file: url,
        cell: size.width,
        anchor: anchors.get(url) ?? {
          x: Math.floor(size.width / 2),
          y: size.height,
        },
      };
    }
    if (Object.keys(poses).length === 0) continue;
    manifest.fighters[id] = {
      poses,
      fallback: poses.idle ? "idle" : Object.keys(poses).sort()[0]!,
    };
  }

  // Stable hug order: open → embrace → mutual, then remaining alpha.
  const hugOrder = ["open", "embrace", "mutual"];
  manifest.hug.sort((a, b) => {
    const ai = hugOrder.indexOf(a.id);
    const bi = hugOrder.indexOf(b.id);
    if (ai === -1 && bi === -1) return a.id.localeCompare(b.id);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  return manifest;
}

function formatTable(rows: ProcessRow[]): string {
  if (rows.length === 0) return "";
  const cols = ["status", "source", "output", "reason"] as const;
  const widths = cols.map((c) =>
    Math.max(
      c.length,
      ...rows.map((r) => String(r[c] ?? "").length),
    ),
  );
  const line = (cells: string[]) =>
    cells.map((cell, i) => cell.padEnd(widths[i]!)).join("  ");
  const header = line([...cols]);
  const sep = widths.map((w) => "-".repeat(w)).join("  ");
  const body = rows.map((r) =>
    line([r.status, r.source, r.output, r.reason ?? ""]),
  );
  return [header, sep, ...body].join("\n");
}

export function renderProvenanceMd(
  existing: string | null,
  updates: ProvenanceRow[],
): string {
  const header =
    "# Fighter art provenance\n\n" +
    "Model, date and method (or prompt) for each shipped file, copied from the sidecar JSON next to each source under `art/raw/`. Sprites drawn by code name their source file under `art/src/`; run `pnpm art` to regenerate them.\n\n" +
    "| File | Model | Date | Method or prompt |\n" +
    "|---|---|---|---|\n";

  const byFile = new Map<string, ProvenanceRow>();

  if (existing) {
    const rowRe =
      /^\|\s*`?([^|`]+?)`?\s*\|\s*([^|]*)\|\s*([^|]*)\|\s*([^|]*)\|$/gm;
    let m: RegExpExecArray | null;
    while ((m = rowRe.exec(existing)) !== null) {
      const file = m[1]!.trim();
      if (file === "File" || file.startsWith("---")) continue;
      byFile.set(file, {
        file,
        model: m[2]!.trim(),
        date: m[3]!.trim(),
        prompt: m[4]!.trim(),
      });
    }
  }

  for (const row of updates) {
    const prev = byFile.get(row.file);
    byFile.set(row.file, {
      file: row.file,
      model: row.model || prev?.model || "",
      date: row.date || prev?.date || "",
      prompt: row.prompt || prev?.prompt || "",
    });
  }

  const lines = [...byFile.values()]
    .sort((a, b) => a.file.localeCompare(b.file))
    .map(
      (r) =>
        `| \`${r.file}\` | ${r.model} | ${r.date} | ${r.prompt.replace(/\|/g, "\\|")} |`,
    );

  return header + lines.join("\n") + (lines.length ? "\n" : "");
}

export type PipelineResult = {
  rows: ProcessRow[];
  processed: number;
  skipped: number;
  nothingToProcess: boolean;
  manifest: FightersManifest | null;
  table: string;
};

/**
 * Process every image under art/raw. When there are no images, returns
 * nothingToProcess and does not write outputs or the manifest.
 */
export async function runPipeline(
  partial: Partial<ProcessOptions> = {},
): Promise<PipelineResult> {
  const options: ProcessOptions = { ...DEFAULT_OPTIONS, ...partial };
  const { fighters, arena, arenas, hug, title } = collectRawSets(options.rawRoot);

  const total =
    [...fighters.values()].reduce((n, a) => n + a.length, 0) +
    arena.length +
    arenas.length +
    hug.length +
    title.length;

  if (total === 0) {
    return {
      rows: [],
      processed: 0,
      skipped: 0,
      nothingToProcess: true,
      manifest: null,
      table: "",
    };
  }

  const rows: ProcessRow[] = [];
  const provenance: ProvenanceRow[] = [];
  const anchors: AnchorMap = new Map();

  const relSource = (abs: string) =>
    path.relative(process.cwd(), abs).split(path.sep).join("/");

  for (const [fighterId, images] of [...fighters.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const outDir = path.join(options.outRoot, fighterId);
    ensureDir(outDir);
    for (const source of images) {
      if (!isImageFile(source)) {
        rows.push({
          source: relSource(source),
          output: "",
          status: "skipped",
          reason: "not an image",
        });
        continue;
      }
      const pose = poseIdFromFilename(source);
      const dest = path.join(outDir, `${pose}.png`);
      try {
        const meta: SidecarMeta | null = readSidecar(source);
        let cell: number;
        if (meta?.pixelPerfect) {
          // Fighter cells only. The arena and title art fill their frame
          // and hug frames are full compositions, so those are not checked.
          const copied = await copyPixelPerfect(source, dest, {
            maxColors: options.maxColors,
            square: true,
            clearEdges:
              pose === "portrait" ? PORTRAIT_CLEAR_EDGES : FIGHTER_CLEAR_EDGES,
            label: `${fighterId}/${pose}`,
          });
          cell = copied.width;
        } else {
          ({ cell } = await processFighterSprite(source, dest, options));
        }
        if (meta?.anchor) {
          anchors.set(publicUrl(options.outRoot, dest), meta.anchor);
        }
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "processed",
          cell,
          reason: meta?.pixelPerfect ? "pixel-perfect copy" : undefined,
        });
        provenance.push({
          file: publicUrl(options.outRoot, dest),
          model: meta?.model ?? "",
          date: meta?.date ?? "",
          prompt: meta?.prompt ?? "",
        });
      } catch (err) {
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "skipped",
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  if (arena.length > 0) {
    const outDir = path.join(options.outRoot, "arena");
    ensureDir(outDir);
    for (const source of arena) {
      const base = poseIdFromFilename(source);
      const dest = path.join(outDir, `${base}.png`);
      try {
        const meta = readSidecar(source);
        let width = options.arenaWidth;
        if (meta?.pixelPerfect) {
          width = (await copyPixelPerfect(source, dest, { maxColors: 0 })).width;
        } else {
          await processArenaImage(
            source,
            dest,
            options.arenaWidth,
            options.arenaHeight,
          );
        }
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "processed",
          cell: width,
          reason: meta?.pixelPerfect ? "pixel-perfect copy" : undefined,
        });
        provenance.push({
          file: publicUrl(options.outRoot, dest),
          model: meta?.model ?? "",
          date: meta?.date ?? "",
          prompt: meta?.prompt ?? "",
        });
      } catch (err) {
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "skipped",
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  if (hug.length > 0) {
    const outDir = path.join(options.outRoot, "hug");
    ensureDir(outDir);
    // Hug frames are wider compositions; use 2× fighter cell by default.
    const hugOpts = {
      ...options,
      cellSize: options.cellSize * 2,
      maxColors: options.hugMaxColors,
    };
    for (const source of hug) {
      const frame = poseIdFromFilename(source);
      const dest = path.join(outDir, `${frame}.png`);
      try {
        const meta = readSidecar(source);
        let cell: number;
        if (meta?.pixelPerfect) {
          const copied = await copyPixelPerfect(source, dest, {
            maxColors: options.hugMaxColors,
            square: true,
            // Hug frames are drawn on the fight stage like any fighter.
            clearEdges: FIGHTER_CLEAR_EDGES,
            label: `hug/${frame}`,
          });
          cell = copied.width;
        } else {
          ({ cell } = await processHugFrame(source, dest, hugOpts));
        }
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "processed",
          cell,
          reason: meta?.pixelPerfect ? "pixel-perfect copy" : undefined,
        });
        provenance.push({
          file: publicUrl(options.outRoot, dest),
          model: meta?.model ?? "",
          date: meta?.date ?? "",
          prompt: meta?.prompt ?? "",
        });
      } catch (err) {
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "skipped",
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  // Layered arenas and title art are drawn at their final size: copied,
  // never scaled.
  for (const [dir, sources] of [
    ["arenas", arenas],
    ["title", title],
  ] as const) {
    if (sources.length === 0) continue;
    const outDir = path.join(options.outRoot, dir);
    ensureDir(outDir);
    for (const source of sources) {
      const base = poseIdFromFilename(source);
      const dest = path.join(outDir, `${base}.png`);
      try {
        const meta = readSidecar(source);
        const copied = await copyPixelPerfect(source, dest, { maxColors: 0 });
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "processed",
          cell: copied.width,
          reason: "pixel-perfect copy",
        });
        provenance.push({
          file: publicUrl(options.outRoot, dest),
          model: meta?.model ?? "",
          date: meta?.date ?? "",
          prompt: meta?.prompt ?? "",
        });
      } catch (err) {
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "skipped",
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  // A rejected source leaves its previous output in place and records no
  // anchor, so a manifest built now would describe art that did not ship.
  // Leave the manifest and the provenance as they were; the caller fails.
  const rejected = rows.filter(
    (r) => r.status === "skipped" && r.reason !== "not an image",
  );
  if (rejected.length > 0) {
    return {
      rows,
      processed: rows.filter((r) => r.status === "processed").length,
      skipped: rows.filter((r) => r.status === "skipped").length,
      nothingToProcess: false,
      manifest: null,
      table: formatTable(rows),
    };
  }

  const manifest = await buildManifestFromOutputs(
    options.outRoot,
    options,
    anchors,
  );

  ensureDir(options.outRoot);
  fs.writeFileSync(
    path.join(options.outRoot, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8",
  );

  const provenancePath = path.join(options.outRoot, "PROVENANCE.md");
  const existing = fs.existsSync(provenancePath)
    ? fs.readFileSync(provenancePath, "utf8")
    : null;
  fs.writeFileSync(
    provenancePath,
    renderProvenanceMd(existing, provenance),
    "utf8",
  );

  const processed = rows.filter((r) => r.status === "processed").length;
  const skipped = rows.filter((r) => r.status === "skipped").length;

  return {
    rows,
    processed,
    skipped,
    nothingToProcess: false,
    manifest,
    table: formatTable(rows),
  };
}
