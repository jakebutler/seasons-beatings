/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { JAB_CAP, COMBO_CAP } from "@/src/domain/roundState";
import {
  COMBO_WINDOW_MS,
  JAB_WINDOW_MS,
  SNOOZE_SLEEP_MS,
} from "@/src/inngest/config";
import { MASH_TAP_MS, cancelAtMs, cornerReadMs, cornerRingAt, promptReadMs } from "@/src/ui/useAutoplay";
import { resolvePace, paceQuery } from "@/src/ui/pace";

describe("autoplay timing", () => {
  it("sets the corner reading time within its bounds", () => {
    expect(cornerReadMs("short", "relaxed")).toBe(4000);
    expect(cornerReadMs("x".repeat(1000), "relaxed")).toBe(8000);
    expect(cornerReadMs("x".repeat(1000), "brisk")).toBe(3000);
    expect(cornerRingAt(1000, 3000, 9000)).toBe(9000);
  });

  it("resolves the URL before storage and ignores invalid values", () => {
    expect(resolvePace(null, null)).toBe("relaxed");
    expect(resolvePace(null, "brisk")).toBe("brisk");
    expect(resolvePace("relaxed", "brisk")).toBe("relaxed");
    expect(resolvePace("invalid", "brisk")).toBe("brisk");
    expect(resolvePace("invalid", "invalid")).toBe("relaxed");
  });
  it("leaves a prompt up long enough to read, longer for a longer hint", () => {
    expect(promptReadMs(undefined)).toBeGreaterThanOrEqual(2500);
    expect(promptReadMs("x".repeat(60))).toBeGreaterThan(promptReadMs("x".repeat(10)));
    expect(promptReadMs("x".repeat(5000))).toBeLessThanOrEqual(6500);
  });

  it("rings the alarm after a beat but never inside the last three seconds", () => {
    const opened = 10_000;
    const landsAt = opened + SNOOZE_SLEEP_MS;
    // Seen as soon as it opened: let the countdown show for a beat.
    expect(cancelAtMs(opened, landsAt)).toBe(opened + 2500);
    // Seen a little late: still three seconds of margin for the cancel.
    expect(cancelAtMs(opened + 1500, landsAt)).toBe(landsAt - 3000);
    // Seen late: ring at once rather than wait any longer.
    expect(cancelAtMs(landsAt - 1000, landsAt)).toBe(landsAt - 1000);
  });

  it("fits a full mash inside each window with room for the network", () => {
    const perTapNetwork = 300;
    expect(400 + JAB_CAP * (MASH_TAP_MS.jab + perTapNetwork)).toBeLessThan(JAB_WINDOW_MS);
    expect(400 + COMBO_CAP * (MASH_TAP_MS.combo + perTapNetwork)).toBeLessThan(COMBO_WINDOW_MS);
    // Charge taps must stay inside the two-second debounce.
    expect(MASH_TAP_MS.charge + perTapNetwork).toBeLessThan(2000);
  });
});

describe("a shared link's pace", () => {
  it("is carried to the fight in the URL, and only when it is a real pace", () => {
    expect(paceQuery("?pace=brisk")).toBe("?pace=brisk");
    expect(paceQuery("?utm=x&pace=relaxed")).toBe("?pace=relaxed");
    expect(paceQuery("?pace=ludicrous")).toBe("");
    expect(paceQuery("")).toBe("");
  });
});
