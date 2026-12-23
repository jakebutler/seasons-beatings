/**
 * Record one real autoplay campaign as source footage for the demo video.
 *
 * Runs a headed Chromium inside Xvfb and grabs the display with ffmpeg, which
 * keeps small pixel text sharp. Beside the video it writes a log of
 * everything that changed on screen, with times in seconds from the first
 * frame, so clips can be cut by event instead of by eye.
 *
 * Usage (needs the three dev processes, Xvfb and ffmpeg):
 *   pnpm exec tsx scripts/video/record.ts --out /some/dir/take1
 *   ... --width 390 --height 693 --scale 3   (portrait, phone layout)
 *   ... --probe 12                           (title screen only, 12 seconds)
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const BASE = arg("--base", "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(arg("--out", ".cache/video/take"));
const WIDTH = Number(arg("--width", "1280"));
const HEIGHT = Number(arg("--height", "720"));
const SCALE = Number(arg("--scale", "2"));
const FPS = arg("--fps", "30");
const PROBE = Number(arg("--probe", "0"));
const PACE = arg("--pace", "relaxed");
const DISPLAY = arg("--display", ":97");

if (!/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(BASE)) {
  throw new Error("Record against the local stack only.");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const w = WIDTH * SCALE;
  const h = HEIGHT * SCALE;
  const xvfb = spawn("Xvfb", [DISPLAY, "-screen", "0", `${w}x${h}x24`, "-nocursor"], {
    stdio: "ignore",
  });
  await sleep(1000);
  // A persistent context is the only way to get one window that obeys --kiosk.
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "record-"));
  const context = await chromium.launchPersistentContext(profile, {
    headless: false,
    viewport: null,
    env: { ...process.env, DISPLAY },
    ignoreDefaultArgs: ["--enable-automation"],
    args: [
      "--kiosk",
      "--window-position=0,0",
      `--window-size=${WIDTH},${HEIGHT}`,
      `--force-device-scale-factor=${SCALE}`,
      "--hide-scrollbars",
      "--disable-infobars",
    ],
  });
  // tsx wraps named functions in a helper the browser does not have.
  await context.addInitScript("globalThis.__name = (f) => f");
  await context.addInitScript(() => {
    const style = document.createElement("style");
    style.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(style));
  });
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(`${BASE}/${PACE === "brisk" ? "?pace=brisk" : ""}`);
  const start = page.getByRole("button", { name: /Watch it throw itself/i });
  await start.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await sleep(1500);

  const ff = spawn(
    "ffmpeg",
    [
      "-y", "-f", "x11grab", "-framerate", FPS, "-draw_mouse", "0",
      "-thread_queue_size", "512", "-video_size", `${w}x${h}`, "-i", DISPLAY,
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "12",
      "-pix_fmt", "yuv444p", `${OUT}.mkv`,
    ],
    { stdio: ["pipe", "ignore", "pipe"] },
  );
  // x11grab stamps frames with the wall clock and prints the first one.
  let ffLog = "";
  const t0 = await new Promise<number>((resolve) => {
    ff.stderr.on("data", (d: Buffer) => {
      ffLog += d.toString();
      const m = /start: (\d+\.\d+)/.exec(ffLog);
      if (m) resolve(Number(m[1]) * 1000);
    });
  });

  const log: Array<Record<string, unknown>> = [];
  const mark = (kind: string, extra: Record<string, unknown> = {}) => {
    const row = { t: +((Date.now() - t0) / 1000).toFixed(2), kind, ...extra };
    log.push(row);
    console.log(JSON.stringify(row));
  };

  if (PROBE > 0) {
    await sleep(PROBE * 1000);
  } else {
    mark("title");
    await sleep(6000);
    await start.click();
    mark("start");
    let last = "";
    const deadline = Date.now() + 360_000;
    while (Date.now() < deadline) {
      const s = await page
        .evaluate(() => {
          const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
          const flat = (e: HTMLElement | null) => e?.innerText.replace(/\s+/g, " ").trim() ?? null;
          return {
            boardRound: q("ring-board")?.dataset.round ?? null,
            corner: q("corner")?.dataset.forRound ?? null,
            board: flat(q("ring-board")),
            hug: !!document.querySelector('[data-testid="hug-stage"], .hug-moment'),
            receipt: flat(q("receipt-observed")),
          };
        })
        .catch((err: Error) => {
          // Only a navigation in progress is expected.
          if (!/context was destroyed|navigation/i.test(err.message)) throw err;
          return null;
        });
      if (s) {
        const key = JSON.stringify(s);
        if (key !== last) {
          last = key;
          mark("screen", s);
        }
        if (s.receipt) break;
      }
      await sleep(60);
    }
    mark("receipt");
    await sleep(8000);
    await page.screenshot({ path: `${OUT}-receipt.png`, fullPage: true });
    mark("scroll-start");
    await page.evaluate(async () => {
      const end = document.documentElement.scrollHeight - innerHeight;
      const from = scrollY;
      const ms = 14_000;
      const t = performance.now();
      await new Promise<void>((done) => {
        const step = (now: number) => {
          const p = Math.min(1, (now - t) / ms);
          scrollTo({ top: from + (end - from) * p, behavior: "instant" });
          if (p < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
    });
    mark("scroll-end", { url: page.url() });
    await sleep(2000);
  }

  const closed = new Promise((r) => ff.on("close", r));
  ff.stdin.write("q");
  await closed;
  fs.writeFileSync(`${OUT}.json`, JSON.stringify(log, null, 1));
  console.log(ffLog.trim().split(/[\r\n]+/).filter((l) => /frame=/.test(l)).pop());
  await context.close();
  fs.rmSync(profile, { recursive: true, force: true });
  xvfb.kill();
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
