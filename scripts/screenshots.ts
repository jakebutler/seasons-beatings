/**
 * Capture the PR screenshot set by playing real autoplay campaigns in a
 * browser: landing, rounds 1/4/7/12, the hug sequence, the receipt and the
 * replay page, at 1280px and 375px.
 *
 * Each viewport plays one real campaign through the normal routes. Nothing
 * is mocked; the shots show whatever the workflow did.
 *
 * Usage (needs the three dev processes):
 *   pnpm exec tsx scripts/screenshots.ts --out docs/screenshots/m3/after
 *   pnpm exec tsx scripts/screenshots.ts --base http://localhost:3000 --only 375
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "@playwright/test";

function arg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(name);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1]!;
  return fallback;
}

const BASE = arg("--base", "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(arg("--out", ".cache/screenshots"));
const ONLY = arg("--only", "");
const ROUNDS = new Set(
  arg("--rounds", "1,4,7,12")
    .split(",")
    .map((n) => Number(n)),
);

type Viewport = { width: number; height: number; dpr: number };
const VIEWPORTS: Viewport[] = [
  { width: 1280, height: 800, dpr: 1 },
  { width: 375, height: 812, dpr: 2 },
];

async function shot(page: Page, name: string, fullPage = true) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage });
  console.log("wrote", path.relative(process.cwd(), file));
}

async function currentRound(page: Page): Promise<number> {
  const text = await page.evaluate(() => document.body.innerText);
  const m = /Round\s+(\d+)\s+of\s+12/i.exec(text);
  return m ? Number(m[1]) : 0;
}

async function hugVisible(page: Page): Promise<boolean> {
  return (
    (await page.locator('[data-testid="hug-stage"], .hug-moment').count()) > 0
  );
}

async function capture(browser: Browser, vp: Viewport) {
  const tag = String(vp.width);
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.dpr,
  });
  // Hide the Next.js dev badge; it is not part of the app.
  await context.addInitScript(() => {
    const style = document.createElement("style");
    style.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () =>
      document.head.appendChild(style),
    );
  });
  const page = await context.newPage();

  await page.goto(`${BASE}/`);
  await page.getByRole("button", { name: /Watch it throw itself/i }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  await shot(page, `landing-${tag}.png`);

  await page.getByRole("button", { name: /Watch it throw itself/i }).click();
  await page.waitForURL(/\/punch\//, { timeout: 30_000 });
  const token = page.url().split("/punch/")[1]?.split(/[?#]/)[0] ?? "";

  const firstSeen = new Map<number, number>();
  const taken = new Set<string>();
  let hugAt: number | null = null;
  const hugOffsets = [0, 800, 1600, 2600, 4200];
  const deadline = Date.now() + 280_000;

  while (Date.now() < deadline) {
    const now = Date.now();
    const round = await currentRound(page);
    if (round > 0 && !firstSeen.has(round)) firstSeen.set(round, now);

    if (ROUNDS.has(round) && hugAt == null) {
      const age = now - (firstSeen.get(round) ?? now);
      const nn = String(round).padStart(2, "0");
      const marks: Array<[string, number]> = [
        ["a", 500],
        ["b", 2400],
        ["c", 5000],
      ];
      for (const [suffix, at] of marks) {
        const key = `${nn}${suffix}`;
        if (age >= at && !taken.has(key)) {
          taken.add(key);
          await shot(page, `round-${nn}${suffix}-${tag}.png`);
        }
      }
    }

    if (hugAt == null && (await hugVisible(page))) {
      hugAt = Date.now();
      await page
        .locator('[data-testid="hug-stage"], .hug-moment')
        .first()
        .scrollIntoViewIfNeeded()
        .catch(() => {});
    }
    if (hugAt != null) {
      const age = Date.now() - hugAt;
      for (let i = 0; i < hugOffsets.length; i++) {
        const key = `hug${i}`;
        if (age >= hugOffsets[i]! && !taken.has(key)) {
          taken.add(key);
          await shot(page, `hug-${i + 1}-${tag}.png`, false);
        }
      }
      if (taken.has(`hug${hugOffsets.length - 1}`)) break;
    }
    await page.waitForTimeout(150);
  }

  const receipt = page.getByTestId("receipt-observed");
  await receipt.waitFor({ timeout: 90_000 });
  // Let the react/score steps settle so the receipt shows its final state.
  await page.waitForTimeout(6000);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, `receipt-${tag}.png`);
  console.log(`[${tag}] receipt says:`, await receipt.innerText());

  await page.goto(`${BASE}/replay/${token}`);
  await page.getByTestId("replay-banner").waitFor({ timeout: 30_000 });
  await page.waitForTimeout(5000);
  await shot(page, `replay-${tag}.png`);
  await page.getByRole("button", { name: "Skip to end" }).click();
  await page.waitForTimeout(3500);
  await shot(page, `replay-end-${tag}.png`);

  await context.close();
  return token;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const targets = VIEWPORTS.filter(
    (v) => !ONLY || String(v.width) === ONLY,
  );
  try {
    const tokens = await Promise.all(targets.map((v) => capture(browser, v)));
    console.log("campaign tokens:", tokens.join(", "));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
