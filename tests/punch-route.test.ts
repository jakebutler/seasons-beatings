/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { mutation, send } = vi.hoisted(() => ({ mutation: vi.fn(), send: vi.fn() }));
vi.mock("convex/browser", () => ({ ConvexHttpClient: class { mutation = mutation; } }));
vi.mock("../src/inngest/client", () => ({ inngest: { send } }));
import { POST } from "../app/api/punch/route";
import { api } from "../convex/_generated/api";

describe("punch route daily environment cap", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "https://example.convex.cloud");
    vi.stubEnv("SERVICE_SECRET", "test");
    mutation.mockReset(); send.mockReset();
    mutation.mockResolvedValue({ ok: false, reason: "capacity" });
  });
  afterEach(() => { vi.unstubAllEnvs(); });
  it.each([["0", 0], [undefined, 40], ["nonsense", 40], ["", 40], ["-1", 40], ["2.5", 40], ["0x10", 40], ["1e2", 40], ["120", 120]])("passes %s as %s and returns capacity without starting a campaign", async (raw, expected) => {
    vi.stubEnv("DAILY_CAMPAIGN_CAP", raw);
    const response = await POST(new Request("http://localhost/api/punch", { method: "POST", body: JSON.stringify({ mode: "play" }) }));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ reason: "capacity" });
    expect(mutation).toHaveBeenCalledExactlyOnceWith(api.limits.consumeStart, expect.objectContaining({ dailyLimit: expected }));
    expect(send).not.toHaveBeenCalled();
  });
});
