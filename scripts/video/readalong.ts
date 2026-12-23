/**
 * Build a silent read-along draft from a recorded take: every line of
 * script.json over the clips picked for it in cuts.json, at the line's
 * estimated length, with the words, a progress bar and the clock underneath.
 * It is for rehearsing and for judging the cut, not for publishing.
 *
 *   pnpm exec tsx scripts/video/readalong.ts --take /dir/take1.mkv --out /dir/readalong.mp4
 *
 * cuts.json maps a line id to source spans, [from, to] in seconds of the take.
 * A line's spans play in order; if they are longer or shorter than the line
 * they are sped up or slowed evenly, and the factor is printed.
 */
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { chromium } from "@playwright/test";

const run = promisify(execFile);

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

type Line = { id: string; say: string; screen: string; pad: number };
type Span = [number, number];

const WORDS_PER_SECOND = 2.75;
const FPS = 30;
const HERE = __dirname;
const TAKE = path.resolve(arg("--take", ""));
const OUT = path.resolve(arg("--out", "readalong.mp4"));

const lines = JSON.parse(fs.readFileSync(path.join(HERE, "script.json"), "utf8")) as Line[];
const cuts = JSON.parse(
  fs.readFileSync(arg("--cuts", path.join(HERE, "cuts.json")), "utf8"),
) as Record<string, Span[]>;

const frames = (l: Line) =>
  Math.round((l.say.split(/\s+/).length / WORDS_PER_SECOND + l.pad) * FPS);
const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "readalong-"));
  const total = lines.reduce((n, l) => n + frames(l), 0) / FPS;

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 240 } });
  let at = 0;
  const starts: number[] = [];
  for (const [i, l] of lines.entries()) {
    starts.push(at);
    await page.setContent(`<body style="margin:0;background:#0b1020;color:#f6ead2;font:44px/1.25 'DejaVu Sans',sans-serif">
      <div style="height:240px;padding:22px 60px;box-sizing:border-box;display:flex;gap:40px;align-items:center">
        <div style="font-size:26px;color:#5fd7e0;width:170px;flex:none">${l.id}<br>${clock(at)} / ${clock(total)}</div>
        <div>${l.say}</div></div></body>`);
    await page.screenshot({ path: path.join(tmp, `cap${i}.png`) });
    at += frames(l) / FPS;
  }
  await browser.close();

  const jobs = lines.map((l, i) => async () => {
    const n = frames(l);
    const len = n / FPS;
    const spans = cuts[l.id];
    if (!spans?.length) throw new Error(`cuts.json has no clip for "${l.id}"`);
    const src = spans.reduce((s, [a, b]) => s + b - a, 0);
    const speed = src / len;
    console.log(`${clock(starts[i]!)}  ${l.id.padEnd(6)} ${len.toFixed(1)}s from ${src.toFixed(1)}s, ${speed.toFixed(2)}x`);
    const inputs = spans.flatMap(([a, b]) => ["-ss", String(a), "-t", String(b - a), "-i", TAKE]);
    const vids = spans.map((_, k) => `[${k}:v]setpts=PTS-STARTPTS[v${k}]`).join(";");
    const join = spans.map((_, k) => `[v${k}]`).join("");
    await run("ffmpeg", [
      "-v", "error", "-y", "-threads", "2", ...inputs,
      "-loop", "1", "-framerate", String(FPS), "-t", String(len), "-i", path.join(tmp, `cap${i}.png`),
      "-filter_complex",
      `${vids};${join}concat=n=${spans.length}:v=1,setpts=PTS/${speed},fps=${FPS},` +
        `scale=1493:840:flags=lanczos,pad=1920:840:(ow-iw)/2:0:0x0b1020,tpad=stop_mode=clone:stop_duration=1[top];` +
        `[${spans.length}:v]drawbox=x=0:y=0:w=iw:h=4:color=0x24304a:t=fill[band];` +
        `color=0xf3b84b:s=1920x6:r=${FPS}:d=${len}[bar];` +
        `[top][band]vstack=shortest=1[full];[full][bar]overlay=x='-W+W*t/${len}':y=840,format=yuv420p[out]`,
      "-map", "[out]", "-frames:v", String(n), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
      path.join(tmp, `seg${i}.mp4`),
    ]);
  });
  // Two at a time: each decodes and scales 1440p.
  const queue = [...jobs];
  await Promise.all([0, 1].map(async () => {
    for (let j = queue.shift(); j; j = queue.shift()) await j();
  }));

  const list = path.join(tmp, "list.txt");
  fs.writeFileSync(list, lines.map((_, i) => `file 'seg${i}.mp4'`).join("\n"));
  await run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", OUT]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`${OUT}: ${total.toFixed(1)}s`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
