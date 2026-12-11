import { expect, test, type Page } from "@playwright/test";
import path from "node:path";
import { fightStates, statusStates } from "../src/ui/fixtures";

const sizes = [
  { width: 1440, height: 760 },
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
  { width: 375, height: 667 },
];
const shots = path.join(process.cwd(), "docs/screenshots/primetime");

test.beforeAll(async ({ request }) => {
  const response = await request.get("/dev/states/watch");
  test.skip(response.status() === 404, "Fixture harness disabled");
  expect(response.ok()).toBe(true);
});

async function show(page: Page, state: string) {
  await page.goto(`/dev/states/${state}`);
  await expect(
    page.getByText("Fixture, not a run", { exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

function primary(page: Page, state: (typeof fightStates)[number]) {
  const bar = page.getByTestId("action-bar");
  switch (state) {
    case "corner-play":
    case "corner-autoplay":
      return page.getByTestId("ring-bell");
    case "prompt":
      return bar.getByRole("button", { name: "Approve the mystery move" });
    case "mash":
      return bar.getByRole("button", { name: "JAB" });
    case "alarm":
      return page.getByRole("button", { name: "Ring the alarm" });
    case "receipt":
      return bar.getByRole("button", { name: "Aww" });
    case "watch":
      return bar.locator(".watch-line");
  }
}

async function screenshot(page: Page, folder: string, name: string) {
  // Exclude only the local Next dev indicator and wait for the walk-on pose.
  await page.locator(".stage").evaluateAll(async (stages) => {
    await Promise.all(
      stages
        .flatMap((stage) => stage.getAnimations({ subtree: true }))
        .filter(
          (a) =>
            a instanceof CSSAnimation &&
            /^(opp-enter|ko-|gold-in)/.test(a.animationName),
        )
        .map((a) => a.finished.catch(() => {})),
    );
  });
  await page.screenshot({
    path: path.join(shots, folder, name + ".png"),
    style: "nextjs-portal { display: none !important }",
  });
}

for (const size of sizes) {
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: size });
    for (const state of fightStates) {
      test(state, async ({ page }) => {
        await show(page, state);
        const action = primary(page, state);
        const bar = page.getByTestId("action-bar");
        await expect(action).toBeInViewport({ ratio: 1 });
        if (state !== "watch") await expect(action).toBeEnabled();
        await expect(bar).toHaveAttribute("data-docked", "false");
        await expect(bar).toBeInViewport({ ratio: 1 });
        for (const button of await bar.getByRole("button").all()) {
          await expect(button).toBeInViewport({ ratio: 1 });
        }
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        console.log(
          `bar bottom ${size.width}×${size.height} ${state}: ${await bar.evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom))}px`,
        );
        await screenshot(
          page,
          "layout",
          `${state}-${size.width}x${size.height}`,
        );

        if (state === "corner-play" || state === "alarm") {
          const original = await action.elementHandle();
          // Even the shortest snapshot has something to scroll to in the fixture index.
          await page
            .getByText("Browse fixture states", { exact: true })
            .click();
          await page.evaluate(() =>
            window.scrollTo(0, document.documentElement.scrollHeight),
          );
          await expect(bar).toHaveAttribute("data-docked", "true");
          await expect(bar).toBeInViewport({ ratio: 1 });
          await expect(action).toHaveCount(1);
          expect(
            await action.evaluate((el, before) => el === before, original),
          ).toBe(true);
          await bar.getByRole("button", { name: "Back to the ring" }).click();
          await expect(bar).toHaveAttribute("data-docked", "false");
          await expect(page.getByTestId("stage")).toBeInViewport({ ratio: 1 });
        }
      });
    }

    if (size.width === 1280 || size.width === 375) {
      const messages = {
        "abandoned-idle": "Abandoned — idle",
        "abandoned-outage": "Abandoned — outage",
        "connection-lost": "Connection lost.",
        "input-rejected": "Input rejected: not-open",
        capacity: "The North Pole is at capacity",
        "rate-limit": "Slow down, champ",
      };
      for (const state of statusStates) {
        test(state, async ({ page }) => {
          await show(page, state);
          await expect(
            page.getByText(messages[state], {
              exact: state !== "connection-lost",
            }),
          ).toBeVisible();
          await screenshot(
            page,
            "status",
            `${state}-${size.width}x${size.height}`,
          );
        });
      }
    }
  });
}

test("the 3× stage leaves the full bar visible at the measured height boundary", async ({
  page,
}) => {
  for (const width of [640, 1024]) {
    await page.setViewportSize({ width, height: 672 });
    for (const state of fightStates) {
      await show(page, state);
      await expect(page.locator(":root")).toHaveCSS("--px", "3");
      await expect(page.getByTestId("action-bar")).toBeInViewport({ ratio: 1 });
    }
    await page.setViewportSize({ width, height: 671 });
    await expect(page.locator(":root")).toHaveCSS("--px", "2");
  }
});

test("the corner remembers an explicit disclosure choice", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await show(page, "corner-play");
  const details = page.locator(".corner details");
  await expect(details).toHaveJSProperty("open", false);
  await details.locator("summary").press("Enter");
  await expect(details).toHaveJSProperty("open", true);
  await page.reload();
  await expect(details).toHaveJSProperty("open", true);
  await details.locator("summary").press("Enter");
  await page.reload();
  await expect(details).toHaveJSProperty("open", false);
});

test("reduced motion still clears the taunt after four seconds", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await show(page, "watch");
  const bubble = page.locator(".stage__taunt");
  await expect(bubble).toBeVisible();
  await expect(bubble).toHaveCSS("animation-name", "bubble-leave");
  await expect(bubble).toHaveCSS("animation-delay", "4s");
  await expect(bubble).toBeHidden({ timeout: 5500 });
});

for (const reason of ["capacity", "rate"] as const) {
  test(`title handles POST /api/punch 429 ${reason}`, async ({ page }) => {
    await page.route("**/api/punch", async (route) => {
      expect(route.request().method()).toBe("POST");
      await route.fulfill({ status: 429, json: { reason } });
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Throw the punch" }).click();
    await expect(
      page.getByRole("heading", {
        name:
          reason === "capacity"
            ? "The North Pole is at capacity"
            : "Slow down, champ",
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Back to title" }).click();
    await expect(
      page.getByRole("button", { name: "Throw the punch" }),
    ).toBeVisible();
  });
}
