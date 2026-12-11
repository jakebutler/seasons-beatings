import { describe, expect, it } from "vitest";
import {
  ATTRACT_CAST,
  ATTRACT_MIKE_POSES,
  ATTRACT_OPPONENT_POSES,
  attractCycleMs,
  attractSceneAt,
  attractScenes,
} from "@/src/ui/attractLoop";
import { fightersManifest } from "@/src/ui/fightersManifest";
import { ROUND_TABLE } from "@/src/domain/rounds";

describe("attract loop timeline", () => {
  it("is a pure function of time", () => {
    for (const t of [0, 1, 599, 600, 4321, 12345.5]) {
      expect(attractSceneAt(t)).toEqual(attractSceneAt(t));
    }
  });

  it("opens with the first opponent walking on while Mike waits", () => {
    expect(attractSceneAt(0)).toMatchObject({
      opponentId: ATTRACT_CAST[0],
      castIndex: 0,
      beat: "enter",
      beatIndex: 0,
      mike: "idle",
      opponent: "idle",
      impact: false,
      blocked: false,
      startedAt: 0,
    });
  });

  it("wraps at the cycle length, in both directions", () => {
    const cycle = attractCycleMs();
    expect(cycle).toBeGreaterThan(0);
    expect(attractSceneAt(cycle)).toEqual(attractSceneAt(0));
    expect(attractSceneAt(cycle * 3 + 2500)).toEqual(attractSceneAt(2500));
    expect(attractSceneAt(-1).opponentId).toBe(ATTRACT_CAST.at(-1));
    expect(attractSceneAt(-1).beat).toBe("exit");
    expect(attractSceneAt(Number.NaN)).toEqual(attractSceneAt(0));
  });

  it("holds a scene for its whole beat and hands over exactly at the boundary", () => {
    const first = attractSceneAt(0);
    const justBefore = attractSceneAt(first.nextIn - 1);
    expect(justBefore.key).toBe(first.key);
    expect(justBefore.nextIn).toBe(1);
    const next = attractSceneAt(first.nextIn);
    expect(next.key).not.toBe(first.key);
    expect(next.startedAt).toBe(first.nextIn);
  });

  it("covers the cycle with no gap: stepping by nextIn visits every beat once", () => {
    const scenes = attractScenes();
    expect(new Set(scenes.map((s) => s.key)).size).toBe(scenes.length);
    let t = 0;
    for (const s of scenes) {
      expect(s.startedAt).toBe(t);
      expect(s.nextIn).toBeGreaterThan(0);
      t += s.nextIn;
    }
    expect(t).toBe(attractCycleMs());
  });

  it("never repeats a beat back to back, so each beat's CSS animation restarts", () => {
    const scenes = attractScenes();
    scenes.forEach((s, i) => {
      const next = scenes[(i + 1) % scenes.length]!;
      expect(next.beat, `after beat ${i}`).not.toBe(s.beat);
    });
  });

  it("puts every opponent in the cast through a whole bout, in order", () => {
    const scenes = attractScenes();
    expect(ATTRACT_CAST.length).toBeGreaterThanOrEqual(4);
    expect([...new Set(scenes.map((s) => s.opponentId))]).toEqual([
      ...ATTRACT_CAST,
    ]);
    for (const id of ATTRACT_CAST) {
      const beats = scenes.filter((s) => s.opponentId === id).map((s) => s.beat);
      expect(beats[0]).toBe("enter");
      expect(beats.at(-1)).toBe("exit");
      // Both of Mike's answers, at least two landed punches, one knockout.
      expect(beats).toContain("swing-dodge");
      expect(beats).toContain("swing-block");
      expect(beats.filter((b) => b === "punch").length).toBeGreaterThanOrEqual(2);
      expect(beats.filter((b) => b === "knockout")).toHaveLength(1);
      expect(beats.indexOf("knockout")).toBeLessThan(beats.indexOf("down"));
    }
  });

  it("pairs the poses with what each beat means", () => {
    for (const s of attractScenes()) {
      switch (s.beat) {
        case "swing-dodge":
          expect([s.mike, s.opponent]).toEqual(["dodge", "attack"]);
          break;
        case "swing-block":
          expect([s.mike, s.opponent]).toEqual(["block", "attack"]);
          expect(s.blocked).toBe(true);
          break;
        case "punch":
          expect([s.mike, s.opponent, s.impact]).toEqual(["punch", "hit", true]);
          break;
        case "knockout":
          expect([s.mike, s.opponent, s.impact]).toEqual([
            "punch",
            "defeated",
            true,
          ]);
          break;
        case "down":
        case "exit":
          expect([s.mike, s.opponent]).toEqual(["idle", "defeated"]);
          break;
        default:
          expect([s.mike, s.opponent]).toEqual(["idle", "idle"]);
          expect(s.impact).toBe(false);
      }
      if (s.beat !== "swing-block") expect(s.blocked).toBe(false);
    }
  });

  it("every swing is telegraphed first", () => {
    const scenes = attractScenes();
    scenes.forEach((s, i) => {
      if (s.beat.startsWith("swing")) expect(scenes[i - 1]?.beat).toBe("tell");
    });
  });

  it("stays a short loop: under forty seconds, no beat too brief to see", () => {
    expect(attractCycleMs()).toBeLessThan(40_000);
    for (const s of attractScenes()) expect(s.nextIn).toBeGreaterThanOrEqual(150);
  });

  it("accepts another cast, and refuses an empty one", () => {
    const two = ["a", "b"];
    expect(attractScenes(two).map((s) => s.opponentId)).toContain("b");
    expect(attractCycleMs(two)).toBeLessThan(attractCycleMs());
    expect(() => attractSceneAt(0, [])).toThrow();
  });
});

describe("attract loop art", () => {
  it("has a drawing in the manifest for every pose it can show", () => {
    const mike = fightersManifest.fighters["mike-retry"]!.poses;
    for (const pose of ATTRACT_MIKE_POSES) {
      expect(mike[pose], `mike ${pose}`).toBeDefined();
    }
    for (const id of ATTRACT_CAST) {
      const poses = fightersManifest.fighters[id]!.poses;
      for (const pose of ATTRACT_OPPONENT_POSES) {
        expect(poses[pose], `${id} ${pose}`).toBeDefined();
      }
    }
  });

  it("only shows poses from its two lists, and never the hug", () => {
    for (const s of attractScenes()) {
      expect(ATTRACT_MIKE_POSES).toContain(s.mike);
      expect(ATTRACT_OPPONENT_POSES).toContain(s.opponent);
    }
    expect(ATTRACT_MIKE_POSES).not.toContain("hug");
    expect(ATTRACT_CAST).not.toContain("santa");
  });

  it("casts real opponents, in round order", () => {
    const rounds = ATTRACT_CAST.map(
      (id) => ROUND_TABLE.find((r) => r.opponentId === id)?.n,
    );
    expect(rounds.every((n) => typeof n === "number")).toBe(true);
    expect(rounds).toEqual([...rounds].sort((a, b) => a! - b!));
  });
});
