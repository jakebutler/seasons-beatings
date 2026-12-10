/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { bellWaits, cornerFor } from "@/src/ui/corner";
import { ev, makeView } from "./fixtures";

const bell = (seq: number, round: number, forRound: number, at?: number) =>
  ev(seq, round, "bell.opened", {
    data: { bellId: `c:bell:r${forRound}`, forRound, openedAt: at ?? 5_000 },
    ...(at != null ? { at } : {}),
  });

describe("cornerFor", () => {
  it("is null while a round is being fought", () => {
    expect(cornerFor(makeView())).toBeNull();
    expect(
      cornerFor(
        makeView({ feed: [bell(1, 1, 1), ev(2, 1, "round.begun")] }),
      ),
    ).toBeNull();
  });

  it("opens before round 1 with nothing to recap", () => {
    const view = makeView({
      feed: [bell(1, 1, 1)],
      control: { type: "bell", forRound: 1, openedAt: 5_000, enabledAt: 5_800, closesAt: 185_000 },
    });
    expect(cornerFor(view)).toEqual({
      forRound: 1,
      recapRound: null,
      openedAt: 5_000,
      rungAt: null,
      timedOut: false,
      bell: { enabledAt: 5_800, closesAt: 185_000 },
    });
  });

  it("recaps the round just fought and names the next one", () => {
    const view = makeView({
      round: 3,
      feed: [ev(1, 3, "round.begun"), ev(2, 3, "evidence.written"), bell(3, 3, 4)],
      control: { type: "bell", forRound: 4, openedAt: 5_000, enabledAt: 5_800, closesAt: 185_000 },
    });
    const corner = cornerFor(view);
    expect(corner?.forRound).toBe(4);
    expect(corner?.recapRound).toBe(3);
    expect(corner?.bell).not.toBeNull();
  });

  it("cannot be rung from a screen whose control is not this bell", () => {
    const stale = makeView({
      feed: [bell(1, 1, 2)],
      control: { type: "bell", forRound: 3, openedAt: 0, enabledAt: 0, closesAt: 0 },
    });
    expect(cornerFor(stale)?.bell).toBeNull();
    expect(cornerFor(makeView({ feed: [bell(1, 1, 2)] }))?.bell).toBeNull();
  });

  it("knows the bell was rung from the stored input, and stays up until the round begins", () => {
    const rung = ev(2, 1, "input.accepted", {
      data: { inputId: "i", kind: "bell", forRound: 2 },
    });
    const view = makeView({ feed: [bell(1, 1, 2), rung] });
    expect(cornerFor(view)?.rungAt).toBe(rung.at);
    expect(
      cornerFor(makeView({ round: 2, feed: [...view.feed, ev(3, 2, "round.begun")] })),
    ).toBeNull();
  });

  it("says when the workflow stopped waiting", () => {
    const view = makeView({ feed: [bell(1, 1, 2), ev(2, 1, "bell.timeout")] });
    expect(cornerFor(view)?.timedOut).toBe(true);
  });

  it("is over once the run is, or once the ending is stored", () => {
    expect(cornerFor(makeView({ status: "completed", feed: [bell(1, 1, 2)] }))).toBeNull();
    expect(cornerFor(makeView({ status: "abandoned", feed: [bell(1, 1, 2)] }))).toBeNull();
    expect(
      cornerFor(makeView({ feed: [bell(1, 11, 12), ev(2, 12, "hug.committed")] })),
    ).toBeNull();
  });

  it("ignores a bell event without a usable round", () => {
    expect(
      cornerFor(makeView({ feed: [ev(1, 1, "bell.opened", { data: {} })] })),
    ).toBeNull();
  });
});

describe("bellWaits", () => {
  it("measures each wait from stored timestamps only", () => {
    const feed = [
      bell(1, 1, 1, 1_000),
      ev(2, 1, "round.begun", { at: 4_500 }),
      bell(3, 1, 2, 9_000),
      ev(4, 2, "round.begun", { at: 21_000 }),
      // A retry of round 2 is not a second wait.
      ev(5, 2, "round.begun", { at: 30_000 }),
      bell(6, 2, 3, 40_000),
    ];
    const waits = bellWaits(feed);
    expect(waits.get(1)).toBe(3_500);
    expect(waits.get(2)).toBe(12_000);
    expect(waits.has(3)).toBe(false);
  });
});
