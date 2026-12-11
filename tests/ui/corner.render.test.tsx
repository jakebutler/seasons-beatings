/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";

vi.mock("@/src/ui/fightersManifest", () => ({
  resolveSprite: (id: string, pose: string) => ({
    file: `/fighters/${id}/${pose}.png`,
    cell: 96,
    anchor: { x: 48, y: 91 },
  }),
}));

import { BellControl } from "@/app/components/fight/BellControl";
import { Corner } from "@/app/components/fight/Corner";
import type { CornerState } from "@/src/ui/corner";
import { lessonFor } from "@/src/ui/lessons";
import { makeView } from "./fixtures";

const corner = (over: Partial<CornerState> = {}): CornerState => ({
  forRound: 3,
  recapRound: 2,
  openedAt: 0,
  rungAt: null,
  timedOut: false,
  bell: { enabledAt: 0, closesAt: Date.now() + 170_000 },
  ...over,
});

const view = makeView({
  round: 2,
  mode: "play",
  evidence: [
    {
      primitive: 2,
      status: "observed",
      facts: { childAttempts: 1, onFailureRan: true },
      runIds: [],
    },
  ],
});

describe("Corner", () => {
  it("ties the round just fought to its lesson, using the stored evidence", () => {
    const html = renderToStaticMarkup(
      <Corner view={view} corner={corner()} />,
    );
    expect(html).toContain("Round 2 · Fail fast");
    expect(html).toContain("Read the corner");
    expect(html).toContain("after 1 of 4 allowed attempts");
    expect(html).toContain(lessonFor(2)!.takeaway);
    expect(html).toContain("observed");
  });

  it("introduces the next opponent, the primitive and the player's move", () => {
    const html = renderToStaticMarkup(
      <Corner view={view} corner={corner()} />,
    );
    expect(html).toContain("Don Delegato");
    expect(html).toContain("Invoke");
    expect(html).toContain("step.invoke()");
    expect(lessonFor(3)!.yourMove).toMatch(/^Ring the bell to send the question/);
    expect(html).toContain("Ring the bell to send the question");
    expect(html).toContain("/fighters/don-delegato/idle.png");
  });

  it("says what the workflow is really doing and offers the bell", () => {
    const html = renderToStaticMarkup(
      <BellControl corner={corner()} mode="play" onRing={() => {}} />,
    );
    expect(html).toContain("step.waitForEvent(&quot;game/bell.rung&quot;)");
    expect(html.replace(/<[^>]+>/g, "")).toContain("Ring the bell · send the question");
    expect(html).not.toContain("disabled");
  });

  it.each([[1, " · throw the punch"], [2, ""], [6, " · throw six"], [9, " · split the punch"]] as const)(
    "names the action that starts round %i", (forRound, suffix) => {
      const html = renderToStaticMarkup(<BellControl corner={corner({ forRound })} mode="play" />);
      expect(html.replace(/<[^>]+>/g, "")).toContain(`Ring the bell${suffix}Space`);
    },
  );

  it("does not claim evidence that is not stored", () => {
    const html = renderToStaticMarkup(
      <Corner
        view={makeView({ round: 2, evidence: [] })}
        corner={corner()}
      />,
    );
    expect(html).toContain("No evidence is stored for this round yet.");
    expect(html).not.toContain("corner__status");
  });

  it("reports missing evidence as missing", () => {
    const html = renderToStaticMarkup(
      <Corner
        view={makeView({
          round: 2,
          evidence: [{ primitive: 2, status: "missing", facts: {}, runIds: [] }],
        })}
        corner={corner()}
      />,
    );
    expect(html).toContain("corner__status--missing");
    expect(html).toContain("Evidence missing");
  });

  it("opens with how the game works before round 1", () => {
    const html = renderToStaticMarkup(
      <Corner
        view={makeView()}
        corner={corner({ forRound: 1, recapRound: null })}
      />,
    );
    expect(html).toContain("How this works");
    expect(html).toContain("Frank N. Checkpoint");
    expect(html).not.toContain("scorecard");
  });

  it("shows autoplay's countdown with a way to hold or ring now", () => {
    const html = renderToStaticMarkup(
      <BellControl corner={corner()} mode="autoplay" onRing={() => {}} />,
    );
    expect(html).toMatch(/Autoplay rings in \d+s/);
    expect(html).toContain("Ring now");
    expect(html).toContain("Hold here");
  });

  it("has no bell in a replay and prints the wait that was stored", () => {
    const html = renderToStaticMarkup(
      <BellControl
        corner={corner({ bell: null })}
        mode="replay"
        waitedMs={12_400}
      />,
    );
    expect(html).not.toContain("<button");
    expect(html).toContain("waited here for 0:12");
  });

  it("locks the bell once it is rung, and says when the workflow gave up waiting", () => {
    const rung = renderToStaticMarkup(
      <BellControl
        corner={corner({ rungAt: 5, bell: null })}
        mode="play"
        onRing={() => {}}
      />,
    );
    expect(rung).toContain("Bell rung");
    expect(rung).toContain("disabled");
    const timedOut = renderToStaticMarkup(
      <BellControl
        corner={corner({ timedOut: true, bell: null })}
        mode="play"
        onRing={() => {}}
      />,
    );
    expect(timedOut).toContain("Nobody rang within 3:00");
  });
});
