/**
 * Post-process raw fighter / arena / hug art into public/fighters.
 *
 * Usage:
 *   pnpm art:process
 *   pnpm art:process --cell 128 --tolerance 28
 */
import path from "node:path";
import { DEFAULT_OPTIONS, runPipeline } from "./art/pipeline";

function argNum(name: string, fallback: number): number {
  const idx = process.argv.indexOf(name);
  if (idx >= 0 && process.argv[idx + 1]) {
    const n = Number(process.argv[idx + 1]);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return fallback;
}

async function main() {
  const result = await runPipeline({
    rawRoot: path.join(process.cwd(), "art", "raw"),
    outRoot: path.join(process.cwd(), "public", "fighters"),
    cellSize: argNum("--cell", DEFAULT_OPTIONS.cellSize),
    arenaWidth: argNum("--arena-width", DEFAULT_OPTIONS.arenaWidth),
    arenaHeight: argNum("--arena-height", DEFAULT_OPTIONS.arenaHeight),
    bgTolerance: argNum("--tolerance", DEFAULT_OPTIONS.bgTolerance),
    maxColors: argNum("--colors", DEFAULT_OPTIONS.maxColors),
    hugMaxColors: argNum("--hug-colors", DEFAULT_OPTIONS.hugMaxColors),
    baselinePad: argNum("--baseline-pad", DEFAULT_OPTIONS.baselinePad),
  });

  if (result.nothingToProcess) {
    console.log("nothing to process");
    return;
  }

  console.log(result.table);
  console.log(
    `\nprocessed ${result.processed}, skipped ${result.skipped}`,
  );
  console.log(
    `wrote public/fighters/manifest.json (${Object.keys(result.manifest?.fighters ?? {}).length} fighters, hug×${result.manifest?.hug.length ?? 0})`,
  );

  // A rejected source means an asset did not ship (or an old copy of it is
  // still in public/fighters), so the run fails and names each one.
  const rejected = result.rows.filter((r) => r.status === "skipped");
  if (rejected.length > 0) {
    console.error(`\n${rejected.length} rejected:`);
    for (const r of rejected) console.error(`  ${r.source}: ${r.reason ?? ""}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
