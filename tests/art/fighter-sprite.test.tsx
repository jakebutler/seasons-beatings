/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";

vi.mock("@/src/ui/fightersManifest", () => ({
  variantSprite: () => null,
  resolveSprite: (fighterId: string, pose: string) => {
    if (fighterId === "mike-retry" && (pose === "idle" || pose === "attack")) {
      return {
        file: "/fighters/mike-retry/idle.png",
        cell: 128,
        anchor: { x: 64, y: 128 },
      };
    }
    if (fighterId === "mike-retry" && pose === "attack") {
      return {
        file: "/fighters/mike-retry/punch.png",
        cell: 128,
        anchor: { x: 64, y: 128 },
      };
    }
    return null;
  },
  MIKE_ID: "mike-retry",
  fightersManifest: {
    version: 1,
    cellSize: 128,
    arenaSize: { width: 512, height: 288 },
    fighters: {
      "mike-retry": {
        poses: {
          idle: {
            file: "/fighters/mike-retry/idle.png",
            cell: 128,
            anchor: { x: 64, y: 128 },
          },
        },
        fallback: "idle",
      },
    },
    arena: null,
    hug: [],
  },
  hasHugFrames: () => false,
  hugFrames: () => [],
  arenaBackground: () => null,
  poseFileKey: (id: string, pose: string) =>
    id === "mike-retry" && pose === "attack" ? "punch" : pose,
}));

import { FighterSprite } from "@/app/components/fight/FighterSprite";
import {
  poseFileKey,
  resolveSprite,
} from "@/src/ui/fightersManifest";

describe("FighterSprite", () => {
  it("maps Mike attack pose to punch file key", () => {
    expect(poseFileKey("mike-retry", "attack")).toBe("punch");
    expect(poseFileKey("frank-n-checkpoint", "hit")).toBe("hit");
  });

  it("renders an img for Mike when the manifest has art", () => {
    const html = renderToStaticMarkup(
      <FighterSprite
        fighterId="mike-retry"
        name="Mike Retry"
        pose="idle"
        facing="rear"
        accent="mike"
      />,
    );
    expect(html).toContain("/fighters/mike-retry/idle.png");
    expect(html).toContain("image-rendering:pixelated");
    expect(html).not.toContain("from behind");
  });

  it("falls back to the placeholder when the opponent has no art", () => {
    expect(resolveSprite("frank-n-checkpoint", "idle")).toBeNull();
    const html = renderToStaticMarkup(
      <FighterSprite
        fighterId="frank-n-checkpoint"
        name="Frank N. Checkpoint"
        pose="idle"
        facing="front"
      />,
    );
    expect(html).toContain("front");
    expect(html).toContain("Frank N. Checkpoint");
    expect(html).not.toContain("<img");
  });
});
