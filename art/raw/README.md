# Raw art drop folder

Put Nano Banana (or other) exports here. Run `pnpm art:process` to write
`public/fighters/`. Raw files are committed; do not gitignore this tree.

## Layout

```
art/raw/
  mike-retry/
    idle.png          # Mike from behind
    punch.png         # Mike punch from behind (maps from pose "attack")
    hug.png           # Mike hug (front)
    idle.json         # optional sidecar: { "model", "date", "prompt" }
  frank-n-checkpoint/
    idle.png
    hit.png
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
    portrait.png      # optional support
  ref-scheduler/
    portrait.png
  arena/
    north-pole-runtime.png
  hug/
    open.png          # Mike opens arms
    embrace.png       # the embrace
    mutual.png        # robot hugs back
```

Accepted extensions: `.png`, `.jpg`, `.jpeg`, `.webp`. Outputs are always PNG.

Fighter ids match `src/domain/rounds.ts` (`opponentId`) plus `mike-retry`.
Pose file stems become manifest pose keys (`idle`, `hit`, `punch`, …).

Optional sidecar next to each image: `pose.json` with
`{ "model": "…", "date": "YYYY-MM-DD", "prompt": "…" }` — copied into
`public/fighters/PROVENANCE.md`.
