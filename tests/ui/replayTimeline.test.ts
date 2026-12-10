/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { replayTimeline } from "@/src/ui/replayTimeline";
import { ev } from "./fixtures";

const at = (seq: number, t: number) => ev(seq, 1, "x", { at: t });

describe("replayTimeline", () => {
  it("plays stored spacing as it is when no stretch is long", () => {
    const tl = replayTimeline([at(1, 1_000), at(2, 3_000), at(3, 4_000)], 8_000);
    expect(tl.duration).toBe(3_000);
    expect(tl.shortened).toBe(false);
    expect(tl.realTimeAt(0)).toBe(1_000);
    expect(tl.realTimeAt(1_500)).toBe(2_500);
    expect(tl.realTimeAt(2_000)).toBe(3_000);
    expect(tl.realTimeAt(99_000)).toBe(4_000);
  });

  it("shortens a long quiet stretch without reaching the next event early", () => {
    const feed = [at(1, 0), at(2, 60_000), at(3, 61_000)];
    const tl = replayTimeline(feed, 8_000);
    expect(tl.duration).toBe(9_000);
    expect(tl.shortened).toBe(true);
    // Just before the shortened stretch ends the second event is not visible.
    expect(tl.realTimeAt(7_999)).toBeLessThan(60_000);
    expect(tl.realTimeAt(8_000)).toBe(60_000);
    expect(tl.realTimeAt(8_500)).toBe(60_500);
  });

  it("never runs backwards and keeps event order", () => {
    const feed = [at(1, 0), at(2, 20_000), at(3, 20_000), at(4, 45_000), at(5, 46_000)];
    const tl = replayTimeline(feed, 8_000);
    let last = -1;
    for (let t = 0; t <= tl.duration; t += 250) {
      const real = tl.realTimeAt(t);
      expect(real).toBeGreaterThanOrEqual(last);
      last = real;
    }
    expect(last).toBe(46_000);
  });

  it("handles an empty feed", () => {
    expect(replayTimeline([]).duration).toBe(0);
  });
});
