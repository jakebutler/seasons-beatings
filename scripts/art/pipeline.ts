import fs from "node:fs";
import path from "node:path";
import {
  ensureDir,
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
  cellSize: 128,
  arenaWidth: 512,
  arenaHeight: 288,
  bgTolerance: 28,
  maxColors: 32,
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
  hug: string[];
} {
  const fighters = new Map<string, string[]>();
  const arena: string[] = [];
  const hug: string[] = [];

  if (!fs.existsSync(rawRoot)) {
    return { fighters, arena, hug };
  }

  for (const entry of fs.readdirSync(rawRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const id = entry.name;
    const dir = path.join(rawRoot, id);
    const images = listImageFiles(dir);
    if (images.length === 0) continue;
    if (id === "arena") {
      arena.push(...images);
    } else if (id === "hug") {
      hug.push(...images);
    } else {
      fighters.set(id, images);
    }
  }

  return { fighters, arena, hug };
}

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
    hug: [],
  };
}

/** Rebuild manifest by scanning public/fighters outputs. */
export function buildManifestFromOutputs(
  outRoot: string,
  options: ProcessOptions,
): FightersManifest {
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
        manifest.arena = {
          file: publicUrl(outRoot, first),
          width: options.arenaWidth,
          height: options.arenaHeight,
        };
      }
      continue;
    }

    if (id === "hug") {
      for (const file of listImageFiles(dir)) {
        const frameId = poseIdFromFilename(file);
        manifest.hug.push({
          id: frameId,
          file: publicUrl(outRoot, file),
          cell: options.cellSize,
        });
      }
      continue;
    }

    const poses: Record<string, PoseEntry> = {};
    for (const file of listImageFiles(dir)) {
      const pose = poseIdFromFilename(file);
      poses[pose] = {
        file: publicUrl(outRoot, file),
        cell: options.cellSize,
        anchor: { x: Math.floor(options.cellSize / 2), y: options.cellSize },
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
    "Model, date and prompt for each shipped file. Sidecar JSON under `art/raw/` fills these when present; otherwise leave blank for the owner.\n\n" +
    "| File | Model | Date | Prompt |\n" +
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
  const { fighters, arena, hug } = collectRawSets(options.rawRoot);

  const total =
    [...fighters.values()].reduce((n, a) => n + a.length, 0) +
    arena.length +
    hug.length;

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
        const { cell } = await processFighterSprite(source, dest, options);
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "processed",
          cell,
        });
        const meta: SidecarMeta | null = readSidecar(source);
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
        await processArenaImage(
          source,
          dest,
          options.arenaWidth,
          options.arenaHeight,
        );
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "processed",
          cell: options.arenaWidth,
        });
        const meta = readSidecar(source);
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
    };
    for (const source of hug) {
      const frame = poseIdFromFilename(source);
      const dest = path.join(outDir, `${frame}.png`);
      try {
        const { cell } = await processHugFrame(source, dest, hugOpts);
        rows.push({
          source: relSource(source),
          output: relSource(dest),
          status: "processed",
          cell,
        });
        const meta = readSidecar(source);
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

  const manifest = buildManifestFromOutputs(options.outRoot, options);
  // Hug cells in manifest should reflect actual hug cell size.
  for (const frame of manifest.hug) {
    frame.cell = options.cellSize * 2;
  }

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
