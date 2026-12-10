import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

const SECRET = "test-service-secret";

describe("limits.consumeStart", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });

  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("allows starts under the per-IP window and bumps the count", async () => {
    const t = convexTest(schema, modules);
    const windowStart = 1_700_000_000_000;

    const first = await t.mutation(api.limits.consumeStart, {
      secret: SECRET,
      ipKey: "ip:abc",
      ipWindowStart: windowStart,
      ipLimit: 3,
      dailyKey: "daily:2026-12-10",
      dailyWindowStart: windowStart,
      dailyLimit: 40,
    });
    expect(first).toEqual({ ok: true, ipCount: 1, dailyCount: 1 });

    const second = await t.mutation(api.limits.consumeStart, {
      secret: SECRET,
      ipKey: "ip:abc",
      ipWindowStart: windowStart,
      ipLimit: 3,
      dailyKey: "daily:2026-12-10",
      dailyWindowStart: windowStart,
      dailyLimit: 40,
    });
    expect(second).toEqual({ ok: true, ipCount: 2, dailyCount: 2 });
  });

  it("rejects with rate when the per-IP window is full", async () => {
    const t = convexTest(schema, modules);
    const windowStart = 1_700_000_100_000;

    for (let i = 0; i < 3; i++) {
      const r = await t.mutation(api.limits.consumeStart, {
        secret: SECRET,
        ipKey: "ip:rate",
        ipWindowStart: windowStart,
        ipLimit: 3,
        dailyKey: "daily:rate",
        dailyWindowStart: windowStart,
        dailyLimit: 40,
      });
      expect(r.ok).toBe(true);
    }

    const blocked = await t.mutation(api.limits.consumeStart, {
      secret: SECRET,
      ipKey: "ip:rate",
      ipWindowStart: windowStart,
      ipLimit: 3,
      dailyKey: "daily:rate",
      dailyWindowStart: windowStart,
      dailyLimit: 40,
    });
    expect(blocked).toEqual({ ok: false, reason: "rate" });
  });

  it("rejects with capacity when the daily cap is full", async () => {
    const t = convexTest(schema, modules);
    const windowStart = 1_700_000_200_000;

    for (let i = 0; i < 2; i++) {
      const r = await t.mutation(api.limits.consumeStart, {
        secret: SECRET,
        ipKey: `ip:cap-${i}`,
        ipWindowStart: windowStart,
        ipLimit: 3,
        dailyKey: "daily:cap",
        dailyWindowStart: windowStart,
        dailyLimit: 2,
      });
      expect(r.ok).toBe(true);
    }

    const blocked = await t.mutation(api.limits.consumeStart, {
      secret: SECRET,
      ipKey: "ip:cap-new",
      ipWindowStart: windowStart,
      ipLimit: 3,
      dailyKey: "daily:cap",
      dailyWindowStart: windowStart,
      dailyLimit: 2,
    });
    expect(blocked).toEqual({ ok: false, reason: "capacity" });
  });

  it("rolls over when the window start changes", async () => {
    const t = convexTest(schema, modules);
    const hour1 = 1_700_000_300_000;
    const hour2 = hour1 + 3_600_000;

    for (let i = 0; i < 3; i++) {
      await t.mutation(api.limits.consumeStart, {
        secret: SECRET,
        ipKey: "ip:roll",
        ipWindowStart: hour1,
        ipLimit: 3,
        dailyKey: "daily:roll-a",
        dailyWindowStart: hour1,
        dailyLimit: 40,
      });
    }

    const nextHour = await t.mutation(api.limits.consumeStart, {
      secret: SECRET,
      ipKey: "ip:roll",
      ipWindowStart: hour2,
      ipLimit: 3,
      dailyKey: "daily:roll-b",
      dailyWindowStart: hour2,
      dailyLimit: 40,
    });
    expect(nextHour).toEqual({ ok: true, ipCount: 1, dailyCount: 1 });
  });

  it("does not bump either counter when a limit blocks", async () => {
    const t = convexTest(schema, modules);
    const windowStart = 1_700_000_400_000;

    await t.mutation(api.limits.consumeStart, {
      secret: SECRET,
      ipKey: "ip:nobump",
      ipWindowStart: windowStart,
      ipLimit: 1,
      dailyKey: "daily:nobump",
      dailyWindowStart: windowStart,
      dailyLimit: 40,
    });

    const blocked = await t.mutation(api.limits.consumeStart, {
      secret: SECRET,
      ipKey: "ip:nobump",
      ipWindowStart: windowStart,
      ipLimit: 1,
      dailyKey: "daily:nobump",
      dailyWindowStart: windowStart,
      dailyLimit: 40,
    });
    expect(blocked).toEqual({ ok: false, reason: "rate" });

    // A different IP still sees the daily count at 1 (not bumped on the reject).
    const other = await t.mutation(api.limits.consumeStart, {
      secret: SECRET,
      ipKey: "ip:other",
      ipWindowStart: windowStart,
      ipLimit: 3,
      dailyKey: "daily:nobump",
      dailyWindowStart: windowStart,
      dailyLimit: 40,
    });
    expect(other).toEqual({ ok: true, ipCount: 1, dailyCount: 2 });
  });
});
