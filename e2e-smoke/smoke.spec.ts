import { expect, test } from "@playwright/test";

const replayToken = process.env.FEATURED_REPLAY_TOKEN;

test("title page shows its start buttons", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Throw the punch/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Watch it throw itself/i })).toBeVisible();
});

test(`featured replay reaches its recorded receipt${replayToken ? "" : " (skipped: FEATURED_REPLAY_TOKEN is not set)"}`, async ({ page }) => {
  test.skip(!replayToken, "FEATURED_REPLAY_TOKEN is not set; skipping replay smoke test");
  await page.goto(`/replay/${encodeURIComponent(replayToken!)}`);
  await expect(page.getByTestId("replay-banner")).toBeVisible();
  await page.getByRole("button", { name: "Skip to end" }).click();
  await expect(page.getByTestId("receipt-observed")).toContainText("12 of 12");
});
