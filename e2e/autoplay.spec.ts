import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SHOT_DIR = path.join(process.cwd(), ".cache", "m2b");

test.describe("autoplay campaign", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test("Watch it throw itself reaches 12 of 12 observed", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: /Watch it throw itself/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Watch it throw itself/i }).click();
    await page.waitForURL(/\/punch\//, { timeout: 30_000 });

    // Mid-run screenshots per round when the door / round label advances.
    const seen = new Set<number>();
    const deadline = Date.now() + 200_000;
    while (Date.now() < deadline) {
      const label = page.getByText(/Round \d+ of 12/);
      if (await label.count()) {
        const text = await label.first().innerText();
        const m = text.match(/Round (\d+)/);
        const n = m ? Number(m[1]) : 0;
        if (n >= 1 && n <= 12 && !seen.has(n)) {
          seen.add(n);
          await page.screenshot({
            path: path.join(SHOT_DIR, `round-${String(n).padStart(2, "0")}.png`),
            fullPage: true,
          });
        }
      }

      const receipt = page.getByTestId("receipt-observed");
      if (await receipt.count()) {
        const copy = await receipt.innerText();
        if (/12 of 12/.test(copy)) break;
      }
      await page.waitForTimeout(1500);
    }

    await expect(page.getByTestId("receipt-observed")).toContainText(
      "12 of 12",
      { timeout: 60_000 },
    );
    await page.screenshot({
      path: path.join(SHOT_DIR, "receipt.png"),
      fullPage: true,
    });

    // Mobile fight-width capture (receipt still up; resize and grab layout).
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({
      path: path.join(SHOT_DIR, "fight-375.png"),
      fullPage: true,
    });

    // Replay page for the same token.
    const url = page.url();
    const token = url.split("/punch/")[1]?.split(/[?#]/)[0];
    expect(token).toBeTruthy();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/replay/${token}`);
    await expect(page.getByTestId("replay-banner")).toContainText(
      /Replay of a real run from/i,
    );
    await page.getByRole("button", { name: "Skip to end" }).click();
    await page.screenshot({
      path: path.join(SHOT_DIR, "replay.png"),
      fullPage: true,
    });
  });

  test("refresh mid-run restores the fight screen", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Watch it throw itself/i }).click();
    await page.waitForURL(/\/punch\//, { timeout: 30_000 });

    await expect(page.getByText(/Round \d+ of 12/)).toBeVisible({
      timeout: 60_000,
    });

    // Wait until we are past the title of round 1 starting.
    await page.waitForTimeout(4000);
    const before = page.url();
    await page.reload();
    await expect(page).toHaveURL(before);
    await expect(page.getByText(/Round \d+ of 12/)).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page.getByRole("button", { name: /Watch it throw itself/i }),
    ).toHaveCount(0);
  });
});
