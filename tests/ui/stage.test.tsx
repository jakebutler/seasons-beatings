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
  arenaFor: () => null,
  crowdSheet: () => null,
}));

import { Stage, stageFiles } from "@/app/components/fight/Stage";
import { NO_CUES } from "@/src/ui/stageDirector";
import type { StageScene } from "@/src/ui/stageScene";

const scene = (over: Partial<StageScene> = {}): StageScene => ({
  mode: "fight",
  mike: "idle",
  opponent: { id: "frank-n-checkpoint", name: "Frank N. Checkpoint", pose: "idle" },
  round: 1,
  finish: null,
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
          finish: { kind: "ko", label: "K.O." },
          opponent: { id: "frank-n-checkpoint", name: "Frank", pose: "defeated" },
        })}
        cues={{ ...NO_CUES, cleared: { seq: 9, round: 1 } }}
        taunt="They don't make 'em durable like me anymore."
      />,
    );
    expect(html).toContain("K.O.");
    expect(html).toContain("round 1 cleared");
    expect(html).not.toContain("durable like me");
  });

  it("opens a round with the opponent's card, and holds the taunt until it leaves", () => {
    const introduced = { ...NO_CUES, intro: { seq: 2, round: 1 } };
    const card = renderToStaticMarkup(
      <Stage scene={scene()} cues={introduced} taunt="Go on, hit me again." />,
    );
    expect(card).toContain('data-testid="round-card"');
    expect(card).toContain("Frank N. Checkpoint");
    expect(card).toContain("My LLM call failed and took the whole request down with it.");
    expect(card).not.toContain("hit me again");
    // The card belongs to its own round, and a finish outranks it.
    const later = renderToStaticMarkup(
      <Stage scene={scene({ round: 2 })} cues={introduced} taunt={null} />,
    );
    expect(later).not.toContain('data-testid="round-card"');
    const finished = renderToStaticMarkup(
      <Stage
        scene={scene({ finish: { kind: "ko", label: "K.O." } })}
        cues={introduced}
        taunt={null}
      />,
    );
    expect(finished).not.toContain('data-testid="round-card"');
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
          finish: { kind: "contained", label: "Contained" },
          round: 2,
          opponent: { id: "cole-hardstop", name: "Cole Hardstop", pose: "idle" },
        })}
        cues={{ ...NO_CUES, cleared: { seq: 9, round: 2 } }}
        taunt={null}
      />,
    );
    expect(html).not.toContain("K.O.");
    expect(html).toContain("Move thrown out. The fight goes on.");
    expect(html).toContain("round 2 contained");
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

  it("knows every drawing this round and the next can need", () => {
    expect(stageFiles(1, "frank-n-checkpoint")).toEqual([
      "/fighters/mike-retry/idle.png",
      "/fighters/mike-retry/punch.png",
      "/fighters/frank-n-checkpoint/defeated.png",
      "/fighters/frank-n-checkpoint/hit.png",
      "/fighters/cole-hardstop/defeated.png",
      "/fighters/cole-hardstop/hit.png",
    ]);
    expect(stageFiles(10, "king-queue")).not.toContain("/fighters/hug/open.png");
    expect(stageFiles(11, "batch-cassidy")).toContain("/fighters/hug/open.png");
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
