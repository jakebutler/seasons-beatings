# Raw art drop folder

Everything here is written by `pnpm art:build` from the drawing code under
`art/src/`. Do not edit these files by hand: change the source and rebuild.
Run `pnpm art:process` to write `public/fighters/` (`pnpm art` does both).
Raw files are committed; do not gitignore this tree.

## Layout

```
art/raw/
  mike-retry/
    idle.png          # Mike from behind
    punch.png         # Mike punch from behind (maps from pose "attack")
    hug.png           # Mike hug (front)
    idle.json         # sidecar: model, date, method, pixelPerfect, anchor
  frank-n-checkpoint/
    idle.png
    hit.png
    defeated.png      # every opponent except santa
  cole-hardstop/ …
  don-delegato/ …
  flurry-the-listener/ …
  snooze-bruise/ …
  mutex-twins/ …
  turbo-dasher/ …
  mash-kraken/ …
  copycat-carl/ …
  king-queue/ …
  batch-cassidy/ …
  santa/
    idle.png
    hit.png
  coach-orch/
    portrait.png      # 40×40
  ref-scheduler/
    portrait.png
  arena/
    north-pole-runtime.png   # one flat arena, the fallback
  arenas/
    crowd.png                # animated crowd sheet every arena shares
    <opponent-id>-back.png   # wall, set piece and light, 480×128
    <opponent-id>-ring.png   # ropes, floor and apron
  hug/
    open.png          # Mike opens arms
    embrace.png       # the embrace
    mutual.png        # robot hugs back
  title/
    key-art.png       # landing page, 384×112
```

Accepted extensions: `.png`, `.jpg`, `.jpeg`, `.webp`. Outputs are always PNG.

Fighter ids match `src/domain/rounds.ts` (`opponentId`) plus `mike-retry`.
Pose file stems become manifest pose keys (`idle`, `hit`, `punch`, …).

Sidecar next to each image, `pose.json`:

```json
{
  "model": "claude-fable-5-2",
  "date": "2026-12-10",
  "method": "How it was drawn, and the source file.",
  "pixelPerfect": true,
  "anchor": { "x": 48, "y": 91 }
}
```

`model`, `date` and `method` (or `prompt`, for a generated image) are copied
into `public/fighters/PROVENANCE.md`. `anchor` goes into the manifest.

`pixelPerfect: true` means the file is already finished pixel art. The pipeline
copies it byte for byte and refuses it if it has soft alpha, is not a square
cell (fighters), or is over its colour budget (32 for fighters and portraits,
64 for hug frames, which hold two characters; the arena and title art have no
budget). Without the flag, a file is treated as an image-model export: the
background is removed, and it is trimmed, padded, downscaled and quantized.
