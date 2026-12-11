/**
 * Contact sheets of every sprite at game size.
 *   pnpm exec tsx art/src/contact.ts
 * Writes docs/screenshots/primetime/art/contact-sheet.png (every pose, 3×)
 * and, for consistency checks while drawing, .cache/art/lineup-<pose>.png
 * (2×). The sheet under docs/screenshots/m3/ is the roster as it shipped in
 * M3 and is no longer rewritten.
 */
import path from "node:path";
import { MAX_COLOURS } from "./lib/kit";
import { writeSheet, type SheetCell } from "./lib/sheet";
import { EXTRAS, FIGHTERS } from "./roster";

async function main() {
  const all: SheetCell[] = [];
  for (const f of FIGHTERS) {
    for (const [pose, draw] of Object.entries(f.poses)) {
      // Budgeted exactly as the build ships them.
      all.push({ sprite: draw().budget(MAX_COLOURS), label: `${f.id}/${pose}` });
    }
  }
  for (const x of EXTRAS) {
    const sprite = x.draw();
    if (x.budget) sprite.budget(x.budget);
    all.push({ sprite, label: x.path });
  }
  const out = path.join(
    process.cwd(),
    "docs",
    "screenshots",
    "primetime",
    "art",
    "contact-sheet.png",
  );
  await writeSheet(out, all, { cols: 8, scale: 3, bg: "#141c2e", gap: 3 });
  console.log("wrote", out, `(${all.length} sprites)`);
  console.log(all.map((c, i) => `${i + 1}. ${c.label}`).join("\n"));

  for (const pose of ["idle", "hit", "defeated"]) {
    const cells = FIGHTERS.filter((f) => f.poses[pose]).map((f) => ({
      sprite: f.poses[pose]!().budget(MAX_COLOURS),
    }));
    await writeSheet(
      path.join(process.cwd(), ".cache", "art", `lineup-${pose}.png`),
      cells,
      { cols: 7, scale: 2, bg: "#141c2e" },
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
