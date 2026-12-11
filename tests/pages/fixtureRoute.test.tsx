/** @vitest-environment node */
import { afterEach, describe, expect, it, vi } from "vitest";
import FixturePage from "@/app/dev/states/[state]/page";

const props = { params: Promise.resolve({ state: "watch" }) };

describe("fixture route", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns Next's not-found response in a normal production build", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(() => FixturePage(props)).toThrow(/404/);
  });

  it("renders the harness in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(FixturePage(props)).toBeDefined();
  });
});
