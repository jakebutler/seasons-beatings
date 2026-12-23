/**
 * Draw every sprite and write it to art/raw with a provenance sidecar.
 *   pnpm art:build      # draw into art/raw
 *   pnpm art:process    # copy into public/fighters and write the manifest
 *   pnpm art            # both
 */
import fs from "node:fs";
import path from "node:path";
import { ARENAS, drawBack, drawComposite, drawCrowd, drawRing } from "./arenas";
import { ARENA_DATE, ARENA_MODEL, ART_DATE, ART_MODEL, CELL, FLOOR, MAX_COLOURS } from "./lib/kit";
import type { Sprite } from "./lib/sprite";
import { EXTRAS, FIGHTERS } from "./roster";
import { drawTitle } from "./title";

const RAW = path.join(process.cwd(), "art", "raw");

async function emit(
  rel: string,
  sprite: Sprite,
  o: {
    method: string;
    source: string;
    model?: string;
    date?: string;
    anchor?: { x: number; y: number };
    budget?: number;
  },
) {
  if (o.budget) sprite.budget(o.budget);
  const file = path.join(RAW, `${rel}.png`);
  await sprite.save(file);
  fs.writeFileSync(
    path.join(RAW, `${rel}.json`),
    JSON.stringify(
      {
        model: o.model ?? ART_MODEL,
        date: o.date ?? ART_DATE,
        method: `${o.method} Source: ${o.source}.`,
        pixelPerfect: true,
        ...(o.anchor ? { anchor: o.anchor } : {}),
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    `${rel}.png  ${sprite.w}x${sprite.h}  ${sprite.colours().size} colours`,
  );
}

async function main() {
  for (const f of FIGHTERS) {
    for (const [pose, draw] of Object.entries(f.poses)) {
      await emit(`${f.id}/${pose}`, draw(), {
        method: f.method,
        date: f.date,
        source: `art/src/fighters/${f.id}.ts`,
        anchor: { x: CELL / 2, y: FLOOR + 1 },
        budget: MAX_COLOURS,
      });
    }
  }
  for (const x of EXTRAS) {
    await emit(x.path, x.draw(), {
      method: x.method,
      date: x.date,
      source: x.source,
      budget: x.budget,
    });
  }
  const arenaArt = {
    model: ARENA_MODEL,
    date: ARENA_DATE,
    source: "art/src/arenas.ts",
  };
  for (const theme of ARENAS) {
    await emit(`arenas/${theme.id}-back`, drawBack(theme), {
      ...arenaArt,
      method: `Procedural pixel drawing: ${theme.place}.`,
    });
    await emit(`arenas/${theme.id}-ring`, drawRing(theme), {
      ...arenaArt,
      method: "Procedural pixel drawing: mat, ropes and posts in the arena's own colours.",
    });
  }
  await emit("arenas/crowd", drawCrowd(), {
    ...arenaArt,
    method: "Procedural pixel drawing: a holiday crowd in two frames, one above the other.",
  });
  await emit("arena/north-pole-runtime", drawComposite("santa"), {
    ...arenaArt,
    method: "The North Pole Runtime with its crowd and ring in one image, for the title screen.",
  });
  await emit("title/key-art", drawTitle(), {
    method:
      "Composited by code from the game's own sprites at 1:1: the arena, eleven opponents relit as silhouettes that keep their rim light and glows, S.A.N.T.A. and Mike.",
    source: "art/src/title.ts",
    date: ARENA_DATE,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
