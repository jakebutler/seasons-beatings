# Art direction: Holiday Industrial Arcade

Modern retro pixel art in a late-1990s arcade style. Absurd engineering satire set in a North Pole data center. Original assets only.

## Who makes it, and with what

The owner generates images with Google's Nano Banana models (Nano Banana 3, or Nano Banana 2). The coding agent writes prompts, post-processes the results, builds the manifest and integrates. The agent does not generate production art unless the owner asks and supplies API access.

Art is P1. The game is complete with the placeholder renderer, and any missing asset falls back to it.

## Style

- **References, for study only:** Super Punch-Out (silhouettes and camera), Metal Slug (mechanical comedy), Scott Pilgrim vs. the World: The Game (modern pixel style), Street Fighter III (action poses), Eastward (warm and cool environments), Balatro (UI feedback). No ripped sprites, no existing character likenesses.
- **Palette:** midnight `#111827`, slate `#25344A`, steel `#4B627D`, snow `#DCEAF2`, cranberry `#B93646`, evergreen `#246B56`, gold `#F5C66A`, ivory `#F5E6CB`.
- **Runtime panel colours:** cyan `#65DDE5`, success `#A9ED72`, retry `#F2A94B`, failure `#F16B85`.
- **Lighting:** warm key from the upper left, cool rim from the right, navy shadows.
- **Rendering:** crisp pixel clusters, three or four tones per material, 16 to 32 colours per fighter, selective outlines.
- **Camera:** Mike from behind at three-quarters, opponents nearly frontal, fixed camera, shared baseline. No gore.

## Master generation prompt

> Create original modern retro arcade pixel art for a holiday boxing tournament in an overengineered North Pole data center. Exaggerated, readable, unique silhouette, oversized gloves, expressive body language, crisp pixel clusters, restrained palette, warm upper-left key light and cool winter-blue right rim light, dark navy shadows. Integrate holiday and computing motifs naturally. Match the approved reference sheet, camera, scale and lighting exactly. No existing character likeness, logos, text or watermarks. Plain flat background for extraction; no clipped limbs.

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

Stretch, in order: a defeated pose per opponent; round-specific extras (Carl's four clones, the Twins' two heads reacting separately, Snooze asleep); two more arenas (Winter Circuit for rounds 1 to 4, Workshop for 5 to 8).

## Pipeline

1. **Style lock, by Dec 13.** Generate canonical sheets for Mike, Frank N. Checkpoint and S.A.N.T.A., plus the arena. Approve them together in one composition at game size before generating anything else.
2. **Canonical sheet per character.** Prompt: front view, three-quarter guard, face close-up, accessories and palette swatches, consistent anatomy.
3. **Poses.** Generate each pose as its own image using the canonical sheet as a reference image. Do not ask for a grid; image models do not hold one reliably.
4. **Post-process** with `scripts/pixelate.ts`: remove the background, trim, pad to a square, downscale with nearest-neighbour to the logical cell, and quantize to the fighter's palette. Start with a 128 by 128 cell and confirm it reads at game size before processing the roster.
5. **Inspect at actual size.** Generated "pixel art" has uneven pixel sizes and soft edges; the downscale and quantize step is what makes the set consistent. Reject anything that still looks filtered.
6. **Manifest.** `public/fighters/manifest.json` maps `fighterId` and pose to a file, with anchor X and Y and a fallback to idle. Files live at `public/fighters/<id>/<pose>.png`.
7. **Display** at integer scale with `image-rendering: pixelated`.

Motion comes from the frontend: shakes, squashes, flashes and slides on static poses. No frame-by-frame animation is planned.

## The hug

Three frames of Mike and S.A.N.T.A. using both approved sheets as references: Mike opens his arms; the embrace; the robot hugs back. Same camera and scale, no background, both characters fully in frame. Gold lighting and snow are added in the frontend. Consent is established in the story before the embrace: S.A.N.T.A. signals he will accept it.

## Checks before an asset ships

Matches its canonical sheet; readable silhouette at game size; palette and lighting consistent with the set; shared baseline; clean transparency; no clipped limbs; no text or watermark; nothing resembling an existing character. Keep a provenance log in `public/fighters/PROVENANCE.md`: model, date and prompt for each file.

## How to add art

1. Drop exports under `art/raw/` using the folder and file names in `art/raw/README.md` (fighter ids match `src/domain/rounds.ts`, plus `mike-retry`). Optional sidecar: `art/raw/<id>/<pose>.json` with `{ "model", "date", "prompt" }`.
2. Mike: `idle.png`, `punch.png`, `hug.png`. Opponents: `idle.png`, `hit.png`. Arena: `art/raw/arena/*.png`. Hug frames: `art/raw/hug/open.png`, `embrace.png`, `mutual.png`.
3. Run one command: `pnpm art:process`.
4. Check: open a fight (`pnpm dev` + punch); Mike/opponents with files show pixel sprites, missing ones stay on the placeholder; round 12 hug plays the three frames when present, otherwise the gold CSS moment. Inspect `public/fighters/manifest.json` and `PROVENANCE.md` (fill any blank model/prompt rows).
