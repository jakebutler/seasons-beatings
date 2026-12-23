/** Preview the arenas: `pnpm exec tsx art/src/arenaPreview.ts [out.png] [crop width]`. */
import path from "node:path";
import sharp from "sharp";
import { ARENAS, ARENA_H, ARENA_W, drawComposite } from "./arenas";
import { CELL, FLOOR } from "./lib/kit";
import { FIGHTERS } from "./roster";
import { Sprite } from "./lib/sprite";

async function main() {
  const out = process.argv[2] ?? path.join(process.cwd(), ".cache", "art", "arenas.png");
  const width = Number(process.argv[3] ?? 324);
  const only = process.argv[4];
  const scale = only ? 3 : 2;
  const themes = only ? ARENAS.filter((t) => t.id === only) : ARENAS;
  const cols = only ? 1 : 2;
  const tiles = await Promise.all(themes.map(async (t, i) => {
    const s = drawComposite(t.id);
    const get = (id: string, pose: string) => FIGHTERS.find((f) => f.id === id)!.poses[pose]!();
    s.blit(get(t.id, "idle"), ARENA_W / 2 + 31 - CELL / 2, 105 - FLOOR);
    s.blit(get("mike-retry", "idle"), ARENA_W / 2 - 44 - CELL / 2, 121 - FLOOR);
    const crop = new Sprite(width, ARENA_H);
    crop.blit(s, -Math.floor((ARENA_W - width) / 2), 0);
    const input = await sharp(crop.toRGBA(), { raw: { width, height: ARENA_H, channels: 4 } })
      .resize(width * scale, ARENA_H * scale, { kernel: "nearest" }).png().toBuffer();
    return { input, left: (i % cols) * (width * scale + 8), top: Math.floor(i / cols) * (ARENA_H * scale + 8) };
  }));
  await sharp({ create: { width: cols * (width * scale + 8), height: Math.ceil(themes.length / cols) * (ARENA_H * scale + 8), channels: 4, background: "#ff00ff" } })
    .composite(tiles).png().toFile(out);
  console.log(out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
