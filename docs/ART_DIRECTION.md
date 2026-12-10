# Art direction: Holiday Industrial Arcade

Modern retro pixel art in a late-1990s arcade style. Absurd engineering satire set in a North Pole data center. Original assets only.

## Who makes it, and with what

Claude Fable 5.2 (`claude-fable-5-2`) draws every production asset in code. Each sprite is a TypeScript file under `art/src/` that builds the image from shapes filled with shared materials and lit by one shared light. `pnpm art` regenerates the whole set from those sources, byte for byte. No image model is used, and nothing is traced or sampled from existing art.

This replaced the first plan (the owner generating images with Nano Banana and the agent post-processing them). The generate-and-pixelate path still works for any file that is not flagged `pixelPerfect`; see `art/raw/README.md`.

Art is P1. The game is complete with the placeholder renderer, and any missing asset falls back to it.

## Style

- **References, for study only:** Super Punch-Out (silhouettes and camera), Metal Slug (mechanical comedy), Scott Pilgrim vs. the World: The Game (modern pixel style), Street Fighter III (action poses), Eastward (warm and cool environments), Balatro (UI feedback). No ripped sprites, no existing character likenesses.
- **Palette:** midnight `#111827`, slate `#25344A`, steel `#4B627D`, snow `#DCEAF2`, cranberry `#B93646`, evergreen `#246B56`, gold `#F5C66A`, ivory `#F5E6CB`.
- **Runtime panel colours:** cyan `#65DDE5`, success `#A9ED72`, retry `#F2A94B`, failure `#F16B85`.
- **Lighting:** warm key from the upper left, cool rim from the right, navy shadows.
- **Rendering:** crisp pixel clusters, three or four tones per material, 16 to 32 colours per fighter, selective outlines.
- **Camera:** Mike from behind at three-quarters, opponents nearly frontal, fixed camera, shared baseline. No gore.

## The brief every sprite is drawn to

> Original modern retro arcade pixel art for a holiday boxing tournament in an overengineered North Pole data center. Exaggerated, readable, unique silhouette, oversized gloves, expressive body language, crisp pixel clusters, restrained palette, warm upper-left key light and cool winter-blue right rim light, dark navy shadows. Holiday and computing motifs integrated naturally. Same camera, scale and lighting across the set. No existing character likeness, logos, text or watermarks. No clipped limbs.

## Asset list

The floor is 34 images. Everything else is a stretch.

| Set | Images | Count |
|---|---|---|
| Mike | idle from behind, punch from behind, hug from the front | 3 |
| Opponents | idle and hit for each of the twelve | 24 |
| Support | Coach Orch portrait, Ref Scheduler portrait | 2 |
| Arena | one background: the North Pole Runtime, a frozen server palace | 1 |
| Hug | open arms, embrace, mutual embrace | 3 |
| Title | key art | 1 |

All 34 are drawn. Stretch, in order: a defeated pose per opponent (drawn for the eleven who are knocked out; S.A.N.T.A. is hugged, never knocked out, so he has none); round-specific extras (Carl's four clones, the Twins' two heads reacting separately, Snooze asleep: all drawn); two more arenas (Winter Circuit for rounds 1 to 4, Workshop for 5 to 8: not drawn).

Twelve more poses were drawn for the title screen. They are extras: the fight stage never asks for them, so they are fetched by file stem, not through the pose list.

| Set | Images | Count |
|---|---|---|
| Mike, from behind | `block` (high guard) and `dodge` (ducked under a swing) | 2 |
| Attract-loop opponents | `attack` for Frank N. Checkpoint, Turbo Dasher, Mash Kraken and Batch Cassidy: the near glove thrown low and large at the camera | 4 |
| Signature moves | Cole Hardstop `pound`, Don Delegato `delegate`, Flurry the Listener `telegraph`, Mutex Twins `argue`, King Queue `decree`, S.A.N.T.A. `scan` | 6 |

Every opponent now has one frame that shows what they do. Snooze Bruise reuses `asleep` and Copycat Carl reuses `clones`. Each new pose shares its drawing code with the fighter's idle, so the two frames register and can be swapped in place. Mike has no hug pose in this set on purpose, and S.A.N.T.A.'s frame gives nothing away: the title screen must not show how the last round ends.

## Pipeline

1. **Renderer.** `art/src/lib/sprite.ts` fills shapes (balls, capsule limbs, polygons, slabs, hand-placed pixel stamps) with a material. A material is a five-tone ramp: deep shadow, shadow, base, light, highlight. Every pixel's tone comes from its surface normal against one light, upper left and warm. There is no anti-aliasing.
2. **Shared passes.** `rim()` paints the cool rim on edges that face right, `outline()` draws the selective outline (ink below and right, the neighbour's deep shadow above and left), and `budget()` holds a fighter to 32 colours. Because every sprite goes through the same passes with the same light, the set is consistent by construction.
3. **Shared kit.** `art/src/lib/kit.ts` holds the cell, the floor row and the materials (cranberry, evergreen, gold, ivory, snow, steel and so on, all from the palette above) that the whole roster draws from.
4. **Dimensions.** Fighter cell 96 by 96, feet on row 90, anchor at (48, 91). Arena 384 by 128. Hug frames 128 by 128. Portraits 40 by 40. Title key art 384 by 112.
5. **Style lock.** Mike, Frank N. Checkpoint, S.A.N.T.A. and the arena were drawn first and approved together in one composition at game size (`art/src/lock.ts`) before the rest of the roster.
6. **Build.** `pnpm art:build` writes each PNG and a sidecar JSON into `art/raw/`. `pnpm art:process` copies files flagged `pixelPerfect` into `public/fighters/` unchanged, after checking them: hard alpha only, square cell, colour budget. `pnpm art` runs both.
7. **Manifest.** `public/fighters/manifest.json` maps `fighterId` and pose to a file, with its real size, anchor X and Y, and a fallback to idle. Files live at `public/fighters/<id>/<pose>.png`.
8. **Display** at integer scale with `image-rendering: pixelated`: 2× below 640 px wide, 3× from 640 px.
9. **Inspect at actual size.** `pnpm exec tsx art/src/contact.ts` writes the contact sheet (`docs/screenshots/m3/contact-sheet.png`) and side-by-side lineups; `pnpm exec tsx art/src/dev.ts <id>` previews one fighter.

Motion comes from the frontend: shakes, squashes, flashes and slides on static poses. There is no frame-by-frame animation in the fight. The title screen goes one step further and swaps whole poses on a timer, always in stepped time so nothing tweens between pixels:

- **Attract loop.** `src/ui/attractLoop.ts` is a pure function from elapsed time to a scene (who is in the ring, each fighter's pose, whether a punch landed). The hero stacks every sprite it will need, decodes them all before the first beat, and shows one at a time. If any drawing is missing, or the viewer prefers reduced motion, the key art stays up instead.
- **Two-frame loops.** `src/ui/dossier.ts` names each opponent's signature frame (`SIGNATURE_MOVES`). A fight card or dossier alternates idle and that frame. To give an opponent a new move, add the pose to their file in `art/src/fighters/`, run `pnpm art`, and point `SIGNATURE_MOVES` at the stem.

## The hug

Three frames of Mike and S.A.N.T.A., composed from the same drawing code as their fight sprites: Mike opens his arms; the embrace; the robot hugs back. Same camera and scale, no background, both characters fully in frame. Gold lighting and snow are added in the frontend. Consent is established in the story before the embrace: S.A.N.T.A. signals he will accept it.

## Checks before an asset ships

Matches the style lock; readable silhouette at game size; palette and lighting consistent with the set; shared baseline; clean transparency; no clipped limbs; no text or watermark; nothing resembling an existing character. `public/fighters/PROVENANCE.md` records the model, date and method for each file; the pipeline writes it from the sidecars.

## How to add or change art

1. Edit or add a file under `art/src/fighters/` and list it in `art/src/roster.ts`. Fighter ids match `src/domain/rounds.ts`, plus `mike-retry`. Draw with the kit's materials so the new sprite shares the set's light.
2. Preview it: `pnpm exec tsx art/src/dev.ts <id>` writes `.cache/art/dev-<id>.png`.
3. Run `pnpm art`. It redraws everything into `art/raw/`, checks and copies it into `public/fighters/`, and rewrites the manifest and `PROVENANCE.md`.
4. Run `pnpm exec tsx art/src/contact.ts` and look at the new sprite beside the others at game size.
5. Check it in a fight (`pnpm dev` and throw a punch). A fighter with no file stays on the placeholder; round 12 plays the three hug frames when present, otherwise the gold CSS moment.

An export from an image model can still be dropped under `art/raw/` without the `pixelPerfect` flag; `pnpm art:process` then removes its background, pads, downscales and quantizes it as before.
