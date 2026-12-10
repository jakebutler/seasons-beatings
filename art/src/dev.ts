/**
 * Quick look at fighters while drawing them.
 *   pnpm exec tsx art/src/dev.ts mike-retry frank-n-checkpoint
 * Writes .cache/art/dev.png (every pose, on the arena's dark backdrop).
 */
import path from "node:path";
import { writeSheet, type SheetCell } from "./lib/sheet";
import { FIGHTERS } from "./roster";

async function main() {
  const flags = process.argv.slice(2).filter((a) => a.startsWith("--"));
  const ids = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const scaleFlag = flags.find((f) => f.startsWith("--scale="));
  const scale = scaleFlag ? Number(scaleFlag.split("=")[1]) : 4;
  const picked = ids.length
    ? FIGHTERS.filter((f) => ids.includes(f.id))
    : FIGHTERS;
  const cells: SheetCell[] = [];
  for (const f of picked) {
    for (const [pose, draw] of Object.entries(f.poses)) {
      const sprite = draw();
      const b = sprite.bounds();
      console.log(
        `${f.id}/${pose}: ${sprite.colours().size} colours, bounds ${b ? `${b.x0},${b.y0}–${b.x1},${b.y1}` : "empty"}`,
      );
      cells.push({ sprite, label: `${f.id}/${pose}` });
    }
  }
  const out = path.join(process.cwd(), ".cache", "art", "dev.png");
  await writeSheet(out, cells, { scale, cols: Math.min(cells.length, 4) });
  console.log("wrote", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
