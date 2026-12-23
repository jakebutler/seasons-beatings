/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

import { metadata } from "@/app/layout";
import { TitleScreen } from "@/app/components/TitleScreen";
import { DossierDialog } from "@/app/components/title/DossierDialog";
import { buildDossiers } from "@/src/ui/dossier";
import { FightCard } from "@/app/components/title/FightCard";
import { HeroStage } from "@/app/components/title/HeroStage";
import { ATTRACT_CAST } from "@/src/ui/attractLoop";

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font", className: "font" });
  return { IBM_Plex_Mono: font, Jersey_20: font, Press_Start_2P: font };
});
vi.mock("@/app/components/ConvexClientProvider", () => ({
  ConvexClientProvider: ({ children }: { children: React.ReactNode }) => children,
}));

/** Text a reader or a screen reader gets: tags dropped, attributes kept. */
const SPOILER = /\bhug|embrace/i;

describe("title screen, as served", () => {
  const html = renderToStaticMarkup(<TitleScreen />);

  it("does not say how the punch lands, anywhere in the markup", () => {
    expect(html).not.toMatch(SPOILER);
    expect(String(metadata.description)).not.toMatch(SPOILER);
    expect(html).not.toContain("/fighters/hug/");
    expect(html).not.toContain("/fighters/mike-retry/hug.png");
  });

  it("carries the new pitch", () => {
    expect(html).toContain("One durable workflow. Twelve real primitives.");
    expect(html).toContain(
      "Find out what it really takes to stop the baddies trying to spoil the holidays.",
    );
  });
});

describe("HeroStage, as served", () => {
  const html = renderToStaticMarkup(<HeroStage />);

  it("is one labelled image with everything inside hidden from assistive tech", () => {
    expect(html.match(/role="img"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-label="Mike Retry, seen from behind/);
    expect(html).toMatch(/class="hero-ring"[^>]*aria-hidden="true"/);
  });

  it("serves the key art over a ring that is not yet live", () => {
    expect(html).toContain('data-live="false"');
    expect(html).toContain('data-show="true"');
    expect(html).toContain("/fighters/title/key-art.png");
    expect(html).not.toContain("data-beat=");
    expect(html).not.toContain(">Demo<");
  });

  it("has every drawing of the loop in the document from the start", () => {
    for (const pose of ["idle", "punch", "block", "dodge"]) {
      expect(html).toContain(`/fighters/mike-retry/${pose}.png`);
    }
    for (const id of ATTRACT_CAST) {
      for (const pose of ["idle", "attack", "hit", "defeated"]) {
        expect(html).toContain(`/fighters/${id}/${pose}.png`);
      }
    }
    expect(html.match(/class="hero-ring__frame"/g)).toHaveLength(
      4 + ATTRACT_CAST.length * 4,
    );
    // Exactly one drawing per fighter is switched on.
    expect(html.match(/class="hero-ring__frame" data-on="true"/g)).toHaveLength(2);
    // Every opponent's own arena is there too, and one of them shows.
    for (const id of ATTRACT_CAST) {
      expect(html).toContain(`/fighters/arenas/${id}-back.png`);
    }
    expect(html.match(/class="hero-ring__arena" data-on="true"/g)).toHaveLength(2);
  });

  it("shows nothing that reads as data from a run", () => {
    // No text at all inside the ring, and a label that describes a picture.
    expect(html.replace(/<[^>]+>/g, "").trim()).toBe("");
    const label = /aria-label="([^"]+)"/.exec(html)![1]!;
    expect(label).not.toMatch(/K\.O\.|attempt|score|round \d|\d+\s?ms/i);
  });
});

describe("FightCard, as served", () => {
  const html = renderToStaticMarkup(<FightCard />);

  it("makes each of the twelve cards a button that opens a dialog", () => {
    expect(html.match(/<button type="button" class="fight-card__item"/g)).toHaveLength(12);
    expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(12);
    expect(html).toMatch(/<ol class="fight-card__list" aria-label="Tonight&#x27;s card/);
    expect(html).not.toMatch(/<ol[^>]*tabindex/i);
  });

  it("states the frame: each opponent is a production incident, not a primitive", () => {
    const text = html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
    expect(text).toContain("Each opponent is a production incident wearing gloves.");
    expect(text).toContain("Twelve doors, twelve complaints, one workflow run.");
    expect(text).not.toMatch(/primitive wearing gloves|workflow production incident/i);
  });

  it("names each button with the round, the fighter and the primitive", () => {
    const text = html.replace(/<[^>]+>/g, "");
    expect(text).toContain("Round 1: Frank N. Checkpoint, Durable steps. Open the tale of the tape.");
    expect(text).toContain("Round 12: S.A.N.T.A., Agent evals. Open the tale of the tape.");
  });

  it("stacks the idle and signature frames in every card", () => {
    expect(html.match(/fighter-loop__frame--idle/g)).toHaveLength(12);
    expect(html.match(/fighter-loop__frame--move/g)).toHaveLength(12);
    expect(html).toContain("/fighters/snooze-bruise/asleep.png");
    expect(html).toContain("/fighters/copycat-carl/clones.png");
    expect(html).toContain('data-tempo="slow"');
  });

  it("serves a closed, empty dialog and no spoiler", () => {
    expect(html).toMatch(/<dialog class="dossier" aria-label="Tale of the tape"><\/dialog>/);
    expect(html).not.toMatch(SPOILER);
    expect(html).not.toMatch(/weakness/i);
  });
});


describe("open dossier", () => {
  it("shows the edge, answer and optional catch without weakness", () => {
    const dossiers = buildDossiers();
    const render = (index: number) => renderToStaticMarkup(
      <DossierDialog dossiers={dossiers} index={index} onIndex={() => {}} onClose={() => {}} />,
    );
    const withCatch = render(1);
    expect(withCatch).toContain("Their edge");
    expect(withCatch).toContain("Your answer");
    expect(withCatch).toContain("The catch");
    expect(withCatch).not.toMatch(/weakness/i);
    expect(render(0)).not.toContain("The catch");
  });
});
