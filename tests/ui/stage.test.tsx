/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";

const sprite = (file: string) => ({ file, cell: 96, anchor: { x: 48, y: 91 } });

vi.mock("@/src/ui/fightersManifest", () => ({
  MIKE_ID: "mike-retry",
  resolveSprite: (id: string, pose: string) =>
    id === "mike-retry" ? sprite(`/fighters/mike-retry/${pose}.png`) : null,
  variantSprite: (id: string, variant?: string) =>
    id === "snooze-bruise" && variant === "asleep"
      ? sprite("/fighters/snooze-bruise/asleep.png")
      : null,
  hasPose: () => false,
  hasHugFrames: () => false,
  hugFrames: () => [{ id: "open", file: "/fighters/hug/open.png", cell: 128 }],
  spriteFiles: (id: string) =>
    id === "mike-retry"
      ? ["/fighters/mike-retry/idle.png", "/fighters/mike-retry/punch.png"]
      : [`/fighters/${id}/defeated.png`, `/fighters/${id}/hit.png`],
  arenaBackground: () => null,
}));

const preloadSpy = vi.hoisted(() => vi.fn());
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  preload: preloadSpy,
}));

import { Stage } from "@/app/components/fight/Stage";
import { NO_CUES } from "@/src/ui/stageDirector";
import type { StageScene } from "@/src/ui/stageScene";

const scene = (over: Partial<StageScene> = {}): StageScene => ({
  mode: "fight",
  mike: "idle",
  opponent: { id: "frank-n-checkpoint", name: "Frank N. Checkpoint", pose: "idle" },
  round: 1,
  ko: false,
  koLanded: false,
  ...over,
});

describe("Stage", () => {
  it("shows no retry chip, burst or K.O. without a cue", () => {
    const html = renderToStaticMarkup(
      <Stage scene={scene()} cues={NO_CUES} taunt={null} />,
    );
    expect(html).toContain('data-testid="stage"');
    expect(html).not.toContain("RETRY");
    expect(html).not.toContain("stage__burst");
    expect(html).not.toContain("K.O.");
  });

  it("allows more reading time for a longer taunt", () => {
    const html = renderToStaticMarkup(
      <Stage scene={scene()} cues={NO_CUES} taunt={"x".repeat(72)} />,
    );
    expect(html).toContain("--taunt-duration:6s");
  });

  it("prints the retry attempt carried by the cue", () => {
    const html = renderToStaticMarkup(
      <Stage
        scene={scene()}
        cues={{
          ...NO_CUES,
          retry: { seq: 7, round: 1, attempt: 2, failed: false, step: "consult-playbook" },
        }}
        taunt={null}
      />,
    );
    expect(html).toContain("RETRY");
    expect(html).toContain("attempt 2");
    expect(html).toContain("consult-playbook");
    expect(html).not.toContain("failed");
  });

  it("draws the burst only with an impact cue, and swaps both poses", () => {
    const html = renderToStaticMarkup(
      <Stage
        scene={scene({
          mike: "attack",
          opponent: { id: "frank-n-checkpoint", name: "Frank", pose: "hit" },
        })}
        cues={{ ...NO_CUES, impact: { seq: 3 } }}
        taunt={null}
      />,
    );
    expect(html).toContain("stage__burst");
    expect(html).toContain("/fighters/mike-retry/attack.png");
    expect(html).toContain('data-pose="hit"');
  });

  it("labels a K.O. with the opponent and round, and hides the taunt", () => {
    const html = renderToStaticMarkup(
      <Stage
        scene={scene({
          ko: true,
          koLanded: true,
          opponent: { id: "frank-n-checkpoint", name: "Frank", pose: "defeated" },
        })}
        cues={{ ...NO_CUES, cleared: { seq: 9, round: 1, landed: true } }}
        taunt="They don't make 'em durable like me anymore."
      />,
    );
    expect(html).toContain("K.O.");
    expect(html).toContain("round 1 cleared");
    expect(html).not.toContain("durable like me");
  });

  it("draws a round-specific variant when the fighter has one, else the pose", () => {
    const withVariant = (id: string) =>
      renderToStaticMarkup(
        <Stage
          scene={scene({
            round: 5,
            opponent: { id, name: "Opponent", pose: "idle", variant: "asleep" },
          })}
          cues={NO_CUES}
          taunt={null}
        />,
      );
    expect(withVariant("snooze-bruise")).toContain(
      "/fighters/snooze-bruise/asleep.png",
    );
    // No such drawing for this fighter: the labelled card for the pose shows.
    expect(withVariant("frank-n-checkpoint")).not.toContain("asleep.png");
  });

  it("does not call a round a K.O. when no punch landed in it", () => {
    const html = renderToStaticMarkup(
      <Stage
        scene={scene({
          ko: true,
          koLanded: false,
          round: 2,
          opponent: { id: "cole-hardstop", name: "Cole Hardstop", pose: "defeated" },
        })}
        cues={{ ...NO_CUES, cleared: { seq: 9, round: 2, landed: false } }}
        taunt={null}
      />,
    );
    expect(html).not.toContain("K.O.");
    expect(html).toContain("Cleared");
    expect(html).toContain("round 2 cleared");
  });

  it("the hug stage carries its test id and falls back to Mike's hug pose without frames", () => {
    const html = renderToStaticMarkup(
      <Stage
        scene={scene({
          mode: "hug",
          mike: "hug",
          round: 12,
          opponent: { id: "santa", name: "S.A.N.T.A.", pose: "hug" },
        })}
        cues={NO_CUES}
        taunt={null}
      />,
    );
    expect(html).toContain('data-testid="hug-stage"');
    expect(html).toContain("/fighters/mike-retry/hug.png");
    expect(html).toContain("stage__gold");
    expect(html).toContain("Ultimate move delivered.");
  });

  it("preloads both fighters, the next opponent, and the hug frames from round 11", () => {
    const preloaded = (over: Partial<StageScene> = {}) => {
      preloadSpy.mockClear();
      renderToStaticMarkup(
        <Stage scene={scene(over)} cues={NO_CUES} taunt={null} />,
      );
      expect(
        preloadSpy.mock.calls.every(([, opts]) => opts?.as === "image"),
      ).toBe(true);
      return preloadSpy.mock.calls.map(([href]) => href);
    };
    expect(preloaded()).toEqual([
      "/fighters/mike-retry/idle.png",
      "/fighters/mike-retry/punch.png",
      "/fighters/frank-n-checkpoint/defeated.png",
      "/fighters/frank-n-checkpoint/hit.png",
      "/fighters/cole-hardstop/defeated.png",
      "/fighters/cole-hardstop/hit.png",
    ]);
    expect(preloaded({ round: 11 })).toContain("/fighters/hug/open.png");
  });

  it("skips the walk-on only for an opponent whose first frame is a hit", () => {
    const walk = renderToStaticMarkup(
      <Stage scene={scene()} cues={NO_CUES} taunt={null} />,
    );
    expect(walk).toContain('data-entrance="walk"');
    const hit = renderToStaticMarkup(
      <Stage
        scene={scene({
          mike: "attack",
          opponent: { id: "copycat-carl", name: "Copycat Carl", pose: "hit" },
        })}
        cues={{ ...NO_CUES, impact: { seq: 3 } }}
        taunt={null}
      />,
    );
    expect(hit).toContain('data-entrance="skip"');
  });
});
