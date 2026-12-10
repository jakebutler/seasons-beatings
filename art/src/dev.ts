/**
 * Quick look at sprites while drawing them.
 *   pnpm exec tsx art/src/dev.ts mike-retry frank-n-checkpoint
 *   pnpm exec tsx art/src/dev.ts hug#hugOpen support#coachPortrait
 *   pnpm exec tsx art/src/dev.ts santa --scale=6
 *
 * A bare id loads art/src/fighters/<id>.ts and draws every pose.
 * `file#export` loads art/src/<file>.ts and calls that export (a function
 * returning a Sprite). Writes .cache/art/dev-<first argument>.png.
 */
import path from "node:path";
import { MAX_COLOURS, type FighterArt } from "./lib/kit";
import { writeSheet, type SheetCell } from "./lib/sheet";
import type { Sprite } from "./lib/sprite";

function isFighter(v: unknown): v is FighterArt {
  return Boolean(v && typeof v === "object" && "poses" in (v as object));
}

async function main() {
  const flags = process.argv.slice(2).filter((a) => a.startsWith("--"));
  const targets = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const scaleFlag = flags.find((f) => f.startsWith("--scale="));
  const colsFlag = flags.find((f) => f.startsWith("--cols="));
  const scale = scaleFlag ? Number(scaleFlag.split("=")[1]) : 4;
  if (targets.length === 0) {
    const { FIGHTERS } = await import("./roster");
    targets.push(...FIGHTERS.map((f) => f.id));
  }
  const cells: SheetCell[] = [];
  const report = (label: string, sprite: Sprite) => {
    const b = sprite.bounds();
    console.log(
      `${label}: ${sprite.colours().size} colours, bounds ${b ? `${b.x0},${b.y0} to ${b.x1},${b.y1}` : "empty"}`,
    );
    cells.push({ sprite, label });
  };
  for (const target of targets) {
    if (target.includes("#")) {
      const [file, name] = target.split("#") as [string, string];
      const mod = (await import(`./${file}.ts`)) as Record<string, unknown>;
      const fn = mod[name];
      if (typeof fn !== "function") throw new Error(`${target}: not a function`);
      report(target, (fn as () => Sprite)());
      continue;
    }
    const mod = (await import(`./fighters/${target}.ts`)) as Record<string, unknown>;
    const art = Object.values(mod).find(isFighter);
    if (!art) throw new Error(`${target}: no FighterArt export`);
    for (const [pose, draw] of Object.entries(art.poses)) {
      const sprite = draw();
      const before = sprite.colours().size;
      // Show what ships: the build folds strays down to the budget.
      sprite.budget(MAX_COLOURS);
      if (before > MAX_COLOURS) {
        console.log(`${art.id}/${pose}: ${before} colours before the budget`);
      }
      report(`${art.id}/${pose}`, sprite);
    }
  }
  const slug = (targets[0] ?? "all").replace(/[^a-z0-9-]/gi, "-");
  const out = path.join(process.cwd(), ".cache", "art", `dev-${slug}.png`);
  await writeSheet(out, cells, {
    scale,
    cols: colsFlag ? Number(colsFlag.split("=")[1]) : Math.min(cells.length, 4),
  });
  console.log("wrote", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
