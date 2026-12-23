import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SHOT_DIR = path.join(process.cwd(), ".cache", "m2b");

test.describe("autoplay campaign", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test("Watch it throw itself reaches 12 of 12 observed", async ({ page }) => {
    test.setTimeout(480_000);
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: /Watch it throw itself/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Watch it throw itself/i }).click();
    await page.waitForURL(/\/punch\//, { timeout: 30_000 });

    // The workflow waits for a bell before every round. The first one is
    // left to autoplay's own countdown; the rest are rung here ("Ring now")
    // so the run does not sit through eleven more countdowns.
    const firstCorner = page.locator('[data-testid="corner"][data-for-round="1"]');
    await expect(firstCorner).toBeVisible({ timeout: 30_000 });
    await expect(firstCorner.getByTestId("ring-bell")).toBeInViewport({ ratio: 1 });
    await expect(firstCorner).toContainText("step.waitForEvent");
    await expect(firstCorner).toContainText(/Autoplay rings in \d+s/);
    await expect(page.getByTestId("ring-board")).toBeVisible({ timeout: 30_000 });

    // Mid-run screenshots per round when the door / round label advances.
    const seen = new Set<number>();
    const corners = new Set<number>();
    const deadline = Date.now() + 330_000;
    while (Date.now() < deadline) {
      const corner = page.getByTestId("corner");
      if (await corner.count()) {
        const forRound = Number(await corner.getAttribute("data-for-round"));
        const ring = page.getByTestId("ring-bell");
        if (forRound > 1 && !corners.has(forRound) && (await ring.isEnabled())) {
          await expect(ring).toBeInViewport({ ratio: 1 });
          corners.add(forRound);
          // The recap is the stored evidence of the round just fought.
          await expect(page.getByTestId("corner-evidence")).not.toContainText(
            "No evidence is stored",
          );
          if (forRound === 2) {
            await page.screenshot({
              path: path.join(SHOT_DIR, "corner-02.png"),
              fullPage: true,
            });
          }
          await ring.click();
          continue;
        }
      }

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
      await page.waitForTimeout(500);
    }

    // Every round after the first was started by a bell rung from this page.
    expect([...corners].sort((x, y) => x - y)).toEqual([
      2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);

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

    // Ring the first bell and let round 1 get going.
    await page.getByTestId("ring-bell").click();
    await expect(page.getByTestId("ring-board")).toBeVisible({ timeout: 30_000 });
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
