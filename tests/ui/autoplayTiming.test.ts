/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { JAB_CAP, COMBO_CAP } from "@/src/domain/roundState";
import {
  COMBO_WINDOW_MS,
  JAB_WINDOW_MS,
  SNOOZE_SLEEP_MS,
} from "@/src/inngest/config";
import { MASH_TAP_MS, cancelAtMs, promptReadMs } from "@/src/ui/useAutoplay";

describe("autoplay timing", () => {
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
