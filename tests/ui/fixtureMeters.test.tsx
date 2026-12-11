/** @vitest-environment node */
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Hud } from "@/app/components/fight/Hud";
import { nextMeters } from "@/src/domain/meters";
import {
  campaignFixture,
  fightStates,
  sceneStates,
  statusStates,
} from "@/src/ui/fixtures";

const campaignStates = [...fightStates, ...sceneStates, ...statusStates].filter(
  (state) => state !== "capacity" && state !== "rate-limit",
);

it.each(campaignStates)("checks every %s fixture stamp", (state) => {
  const view = campaignFixture(state, 20_000);
  let meters = { health: 100, spirit: 100 };
  for (const event of view.feed) {
    meters = nextMeters(meters, event);
    expect(event).toMatchObject(meters);
  }
  expect(view.opponent.health).toBe(meters.health);
  expect(view.spirit).toBe(meters.spirit);
});

it("uses the view meters even with observed evidence and different feed readings", () => {
  const view = campaignFixture("contained", 20_000);
  view.opponent.health = 37;
  view.spirit = 80;
  const hud = renderToStaticMarkup(<Hud view={view} />);
  expect(hud).toContain('aria-valuenow="37"');
  expect(hud).toContain('aria-valuenow="80"');

  // A campaign stored before meters: the bar empties on the clearing
  // evidence only where the round ends in a knockout. Cole stays standing in
  // round 2, so his bar must not read "down".
  view.feed = [];
  const legacyContained = renderToStaticMarkup(<Hud view={view} />);
  expect(legacyContained).not.toContain(">down<");
  expect(legacyContained).toContain('aria-valuenow="37"');
  const ko = campaignFixture("ko", 20_000);
  ko.feed = [];
  ko.opponent.health = 92;
  expect(renderToStaticMarkup(<Hud view={ko} />)).toContain(">down<");
  const replay = renderToStaticMarkup(<Hud view={view} meters={false} />);
  expect(replay).toContain("not stored per event");
  expect(replay).not.toContain("progressbar");
});

it.each([
  {
    state: "input-rejected" as const,
    kind: "step.failed",
    data: { choice: "dodge", correct: false, wokeBy: "ledger" },
  },
  { state: "alarm" as const, kind: "windup.landed", data: { damage: 1 } },
])("reflects the stored spirit loss on $kind", ({ state, kind, data }) => {
  const view = campaignFixture(state, 20_000);
  view.feed.push({
    seq: view.feed.length + 1,
    at: 21_000,
    round: view.round,
    source: "inngest",
    kind,
    data,
    health: 100,
    spirit: 80,
  });
  view.spirit = 80;
  const hud = renderToStaticMarkup(<Hud view={view} />);
  expect(hud).toMatch(/aria-valuenow="80"[^>]*aria-label="Mike spirit"/);
  expect(hud).toContain('bar-fill--spirit" style="width:80%"');
});
