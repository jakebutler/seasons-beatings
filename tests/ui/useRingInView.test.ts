import { afterEach, describe, expect, it, vi } from "vitest";
import { returnToRing } from "@/src/ui/useRingInView";

function stage(top: number, bottom: number, reduced = false) {
  vi.stubGlobal("window", {
    innerHeight: 667,
    matchMedia: () => ({ matches: reduced }),
  });
  return {
    getBoundingClientRect: () => ({ top, bottom }),
    scrollIntoView: vi.fn(),
  } as unknown as HTMLElement;
}

describe("returning to the ring", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([false, true])(
    "scrolls once when the expected round begins (reduced=%s)",
    (reduced) => {
      const ring = stage(-320, -10, reduced);
      returnToRing(ring, undefined, 1, 1); // corner opens
      returnToRing(ring, 1, 1, 1); // bell accepted, still reading
      expect(ring.scrollIntoView).not.toHaveBeenCalled();
      returnToRing(ring, 1, undefined, 1); // first round starts
      returnToRing(ring, undefined, undefined, 1); // subsequent feed update
      expect(ring.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(ring.scrollIntoView).toHaveBeenCalledWith({
        block: "start",
        behavior: reduced ? "instant" : "smooth",
      });
    },
  );

  it("leaves a visible ring and a terminated campaign alone", () => {
    const ring = stage(-100, 120);
    returnToRing(ring, 2, undefined, 2);
    expect(ring.scrollIntoView).not.toHaveBeenCalled();
    const offscreen = stage(700, 950);
    returnToRing(offscreen, 2, undefined, null);
    expect(offscreen.scrollIntoView).not.toHaveBeenCalled();
  });
});
