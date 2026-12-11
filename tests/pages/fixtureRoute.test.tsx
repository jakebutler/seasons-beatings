/** @vitest-environment node */
import { afterEach, describe, expect, it, vi } from "vitest";
import FixturePage from "@/app/dev/states/[state]/page";

vi.mock("@/app/dev/states/[state]/FixtureScreen", () => ({
  FixtureScreen: () => null,
}));
const props = { params: Promise.resolve({ state: "watch" }) };

describe("fixture route", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns Next's not-found response in a normal production build", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("E2E_FIXTURES", "");
    expect(() => FixturePage(props)).toThrow(/404/);
  });

  it.each([
    ["development", ""],
    ["production", "1"],
  ])("labels the page in %s with E2E_FIXTURES=%s", (env, flag) => {
    vi.stubEnv("NODE_ENV", env);
    vi.stubEnv("E2E_FIXTURES", flag);
    expect(FixturePage(props).props.children[0].props.children).toBe(
      "Fixture, not a run",
    );
  });
});
