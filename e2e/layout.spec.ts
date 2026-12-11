import { expect, test, type Locator, type Page } from "@playwright/test";
import path from "node:path";
import { fightStates, statusStates } from "../src/ui/fixtures/states";

const sizes = [
  { width: 1440, height: 760 },
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
  { width: 375, height: 667 },
  { width: 844, height: 390 },
];
const shots = path.join(process.cwd(), "docs/screenshots/primetime");

test.beforeAll(async ({ request }) => {
  const response = await request.get("/dev/states/watch");
  expect(response.ok()).toBe(true);
});

const paused = new WeakSet<Page>();
const fixtureTime = new Date("2026-12-11T12:00:00Z");

async function show(page: Page, state: string) {
  if (!paused.has(page)) {
    if (state === "alarm" || state === "mash") {
      // Freeze the actual four- and six-second windows, including their expiry timers.
      await page.clock.install({ time: new Date(fixtureTime.getTime() - 60_000) });
      await page.clock.pauseAt(fixtureTime);
      paused.add(page);
    } else {
      await page.clock.setFixedTime(fixtureTime);
    }
  }
  await page.goto(`/dev/states/${state}`);
  if (paused.has(page)) {
    // A streamed Suspense boundary can arrive after the first animation frame.
    await expect.poll(async () => {
      await page.clock.runFor(32);
      return page.getByTestId("action-bar").isVisible();
    }).toBe(true);
  }
  await expect(
    page.getByText("Fixture, not a run", { exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // The Next development indicator is absent in the deployed UI.
  await page.addStyleTag({
    content: "nextjs-portal { display: none !important }",
  });
}

const barStates = [
  ...fightStates,
  "connection-lost",
  "input-rejected",
] as const;
function primary(page: Page, state: (typeof barStates)[number]) {
  const bar = page.getByTestId("action-bar");
  switch (state) {
    case "corner-play":
    case "corner-autoplay":
      return page.getByTestId("ring-bell");
    case "prompt":
      return bar.getByRole("button", { name: "Approve the mystery move" });
    case "connection-lost":
    case "input-rejected":
      return bar.getByRole("button", { name: "Block" });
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

async function expectUncovered(action: Locator) {
  await expect(action).toBeInViewport({ ratio: 1 });
  // Hit-test in place. A trial click could scroll a clipped action into view.
  await expect
    .poll(() =>
      action.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
          ),
        );
      }),
    )
    .toBe(true);
}

async function expectAligned(page: Page) {
  const slot = await page.locator(".action-slot").boundingBox();
  const bar = await page.getByTestId("action-bar").boundingBox();
  expect(bar!.x).toBe(slot!.x);
  expect(bar!.width).toBe(slot!.width);
  const side = await page.locator(".fight-side").boundingBox();
  if (side) expect(bar!.x + bar!.width).toBeLessThanOrEqual(side.x);
}

async function screenshot(page: Page, folder: string, name: string) {
  if (process.env.LAYOUT_AUTOPLAY_SHOTS_ONLY && !name.startsWith("corner-autoplay-")) return;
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
  });
}

for (const size of sizes) {
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: size });
    for (const state of barStates) {
      if (
        size.width === 844 &&
        !["corner-play", "corner-autoplay", "prompt"].includes(state)
      )
        continue;
      test(state, async ({ page }) => {
        await show(page, state);
        const alert = state === "connection-lost" || state === "input-rejected";
        if (alert) {
          await expect(page.getByRole("main").getByRole("alert")).toContainText(
            state === "connection-lost" ? "Connection lost" : "Input rejected",
          );
        }
        const action = primary(page, state);
        const bar = page.getByTestId("action-bar");
        const back = bar.getByRole("button", { name: "Back to the ring" });
        await expectUncovered(action);
        if (state !== "watch") await expect(action).toBeEnabled();
        const slot = await page.locator(".action-slot").boundingBox();
        const fits = slot!.y >= 0 && slot!.y + slot!.height <= size.height;
        if (!alert && size.width !== 844) expect(fits).toBe(true);
        await expect(bar).toHaveAttribute("data-docked", String(!fits));
        await expect(bar).toBeInViewport({ ratio: 1 });
        await expect(back).toHaveCount(0);
        await expectAligned(page);
        if (size.width === 844) {
          const stage = await page.getByTestId("stage").boundingBox();
          expect((await bar.boundingBox())!.y).toBeGreaterThan(
            stage!.y + stage!.height,
          );
        }
        for (const button of await bar.getByRole("button").all()) {
          await expectUncovered(button);
        }
        if (state === "corner-autoplay") {
          const pace = bar.getByRole("group", { name: "Autoplay pace" });
          const brisk = pace.getByRole("button", { name: "Brisk" });
          const relaxed = pace.getByRole("button", { name: "Relaxed" });
          for (const button of [brisk, relaxed]) {
            await expectUncovered(button);
            expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          }
          await expect(relaxed).toHaveAttribute("aria-pressed", "true");
          const countdown = bar.locator(".corner__auto-bar");
          expect(Number(await countdown.getAttribute("data-duration-ms"))).toBeGreaterThanOrEqual(4000);
          await brisk.press("Enter");
          await expect(countdown).toHaveAttribute("data-duration-ms", "3000");
          await page.reload();
          await expect(brisk).toHaveAttribute("aria-pressed", "true");
          await relaxed.click();
          await page.addStyleTag({ content: "nextjs-portal { display: none !important }" });
        }
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        console.log(
          `bar bottom ${size.width}×${size.height} ${state}: ${await bar.evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom))}px`,
        );
        const suffix = `${size.width}x${size.height}`;
        await screenshot(
          page,
          alert ? "status" : "layout",
          `${state}-${suffix}`,
        );

        if (state === "corner-play" || state === "alarm") {
          const original = await action.elementHandle();
          // Open the reading material without Playwright scrolling a control into view.
          await page
            .locator(".fixture-index, .corner details")
            .evaluateAll((items) => {
              for (const item of items)
                (item as HTMLDetailsElement).open = true;
            });
          await page
            .locator(".action-slot")
            .evaluate((el) =>
              window.scrollBy(0, el.getBoundingClientRect().bottom + 8),
            );
          await expect(bar).toHaveAttribute("data-docked", "true");
          await expectUncovered(action);
          await expectUncovered(back);
          expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          await expectAligned(page);
          await expect(action).toHaveCount(1);
          expect(
            await action.evaluate((el, before) => el === before, original),
          ).toBe(true);
          if (
            state === "corner-play" &&
            (size.width === 1440 || size.width === 375)
          ) {
            await screenshot(page, "layout", `corner-play-docked-${suffix}`);
          }
          await back.click();
          await expect(back).toHaveCount(0);
          await expect(page.getByTestId("stage")).toBeInViewport({ ratio: 1 });
          await expectAligned(page);
        }
      });
    }

    if (size.width === 1280 || size.width === 375) {
      const messages = {
        "abandoned-idle": "Abandoned — idle",
        "abandoned-outage": "Abandoned — outage",
        capacity: "The North Pole is at capacity",
        "rate-limit": "Slow down, champ",
      };
      for (const state of statusStates) {
        if (state === "input-rejected" || state === "connection-lost") continue;
        test(state, async ({ page }) => {
          await show(page, state);
          await expect(
            page.getByText(messages[state], { exact: true }),
          ).toBeVisible();
          await expectUncovered(
            page.getByRole("button", {
              name: state.startsWith("abandoned")
                ? "Throw another"
                : "Back to title",
            }),
          );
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

test("pace URL wins and opening the corner holds autoplay", async ({ page }) => {
  await page.clock.setFixedTime(fixtureTime);
  await page.addInitScript(() => localStorage.setItem("seasons-beatings:pace", "relaxed"));
  await page.goto("/dev/states/corner-autoplay?pace=brisk");
  const bar = page.getByTestId("action-bar");
  await expect(bar.getByRole("button", { name: "Brisk" })).toHaveAttribute("aria-pressed", "true");
  const details = page.locator(".corner details");
  if (await details.evaluate((el: HTMLDetailsElement) => el.open)) await details.locator("summary").click();
  await details.locator("summary").click();
  await expect(bar.getByRole("button", { name: "Resume autoplay" })).toBeVisible();
  await bar.getByRole("button", { name: "Resume autoplay" }).click();
  await expect(bar.getByRole("button", { name: "Hold here" })).toBeVisible();
});

test("autoplay sends the bell once after the deadline", async ({ page }) => {
  await page.clock.install({ time: fixtureTime });
  await page.goto("/dev/states/corner-autoplay?pace=brisk");
  const fixture = page.locator("[data-fixture-bell-calls]");
  await expect(page.getByRole("button", { name: "Brisk" })).toHaveAttribute("aria-pressed", "true");
  await page.clock.runFor(2500);
  await expect(fixture).toHaveAttribute("data-fixture-bell-calls", "0");
  await page.clock.runFor(8000);
  await expect(fixture).toHaveAttribute("data-fixture-bell-calls", "1");
});

test("a shared title pace survives starting autoplay", async ({ page }) => {
  await page.route("**/api/punch", (route) => route.fulfill({ json: { token: "fixture-token" } }));
  await page.goto("/?pace=brisk");
  await page.getByRole("button", { name: "Watch it throw itself (autoplay)" }).click();
  // The link sets the pace for the fight it starts, in the URL. It does not
  // overwrite what this visitor chose before.
  await page.waitForURL("**/punch/fixture-token?pace=brisk");
  expect(await page.evaluate(() => localStorage.getItem("seasons-beatings:pace"))).toBeNull();
});

test("a bar crossing the bottom edge docks until its whole slot fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await show(page, "input-rejected");
  const bar = page.getByTestId("action-bar");
  const bottom = await bar.evaluate((el) =>
    Math.ceil(el.getBoundingClientRect().bottom),
  );
  await page.setViewportSize({ width: 375, height: bottom - 12 });
  await expect(bar).toHaveAttribute("data-docked", "true");
  await expectUncovered(primary(page, "input-rejected"));
  await expect(bar.getByText("Back to the ring")).toHaveCount(0);
  const slot = await page.locator(".action-slot").boundingBox();
  await page.setViewportSize({ width: 375, height: Math.floor(slot!.y) - 12 });
  await expect(bar).toHaveAttribute("data-docked", "true");
  await expectUncovered(primary(page, "input-rejected"));
  await expect(bar.getByText("Back to the ring")).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: bottom + 12 });
  await expect(bar).toHaveAttribute("data-docked", "false");
  await expectAligned(page);
});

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
  expect(
    (await details.locator("summary").boundingBox())!.height,
  ).toBeGreaterThanOrEqual(44);
  await details.locator("summary").press("Enter");
  await expect(details).toHaveJSProperty("open", true);
  await page.reload();
  await expect(details).toHaveJSProperty("open", true);
  await details.locator("summary").press("Enter");
  await page.reload();
  await expect(details).toHaveJSProperty("open", false);
});

test("reduced motion gives taunts reading time and holds them during a prompt", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await show(page, "watch");
  const bubble = page.locator(".stage__taunt");
  await expect(bubble).toBeVisible();
  await expect(bubble).toHaveCSS("animation-name", "bubble-leave");
  const delay = await bubble.evaluate((el) =>
    parseFloat(getComputedStyle(el).animationDelay),
  );
  expect(delay).toBeGreaterThanOrEqual(4);
  await bubble.evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
  await expect(bubble).toBeHidden();
  await show(page, "prompt");
  await expect(bubble).toHaveCSS("animation-name", "none");
  await expect(bubble).toBeVisible();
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

const sceneChecks = [
  { state: "twins-midfight", health: 52, opponent: "idle" },
  { state: "ko", health: 0, opponent: "defeated", banner: "K.O." },
  { state: "contained", health: 100, opponent: "idle", banner: "Contained", detail: "Move thrown out. The fight goes on." },
  { state: "cleared", health: 100, opponent: "idle", banner: "Cleared", detail: "Tip secured" },
  { state: "dodge", health: 100, opponent: "idle", mike: "dodge" },
];

for (const { state, health, opponent, banner, detail, mike } of sceneChecks) {
  test(`stored scene · ${state}`, async ({ page }) => {
    await page.setViewportSize(sizes[1]!);
    await show(page, state);
    await expect(page.getByRole("progressbar", { name: /health$/ })).toHaveAttribute("aria-valuenow", String(health));
    await expect(page.locator(".stage__slot--opponent")).toHaveAttribute("data-pose", opponent);
    await expect(page.locator(".stage__slot--mike")).toHaveAttribute("data-pose", mike ?? "idle");
    if (state === "twins-midfight") {
      const fill = page.locator(".bar-fill--health");
      await expect(fill).toHaveCSS("transition-property", "width");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(fill).toHaveCSS("transition-duration", "0s");
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
    if (banner) await expect(page.locator(".stage__finish")).toContainText(banner);
    if (detail) await expect(page.locator(".stage__finish small")).toHaveText(detail);
    await screenshot(page, "layout", `${state}-1280x720`);
  });
}

test("the first bell and its keycap fit on a phone", async ({ page }) => {
  await page.setViewportSize(sizes[3]!);
  await show(page, "first-bell");
  const bell = page.getByRole("button", { name: "Ring the bell · throw the punch" });
  await expectUncovered(bell);
  await expectUncovered(bell.locator("kbd"));
  expect(await bell.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await screenshot(page, "layout", "first-bell-375x667");
});

for (const size of [sizes[0]!, sizes[1]!, sizes[3]!]) {
  test(`round 2 dossier · ${size.width}×${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await page.getByRole("button", { name: /Cole Hardstop/ }).click();
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: "nextjs-portal { display: none !important }" });
    const dialog = page.getByRole("dialog");
    const body = dialog.getByRole("region");
    const close = dialog.getByRole("button", { name: "Close" });
    await expect(close).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(body).toBeFocused();
    await body.press("End");
    await expect(dialog.locator(".dossier__note")).toBeInViewport({ ratio: 1 });
    const tape = dialog.locator(".dossier__tape");
    await tape.evaluate((e) => e.scrollIntoView({ block: "center" }));
    const rows = tape.locator("dt");
    await expect(rows).toHaveText(["Stance", "Signature", "Their edge", "Your answer", "The catch"]);
    for (const row of await tape.locator(":scope > div").all()) await expectUncovered(row);
    for (const label of await rows.all()) {
      expect(await label.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects().length;
      })).toBe(1);
    }
    await expectUncovered(close);
    const next = dialog.getByRole("button", { name: /Next opponent: round 3, Don Delegato/ });
    if (size.width === 375) await expect(next.locator(".dossier__step-name")).toBeHidden();
    await screenshot(page, "layout", `dossier-2-${size.width}x${size.height}`);
    await next.click();
    await expect(dialog.getByRole("heading", { name: "Don Delegato" })).toBeInViewport();
    await close.click();
  });
}
