/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { ControlArea } from "@/app/components/fight/ControlArea";
import { WatchLine } from "@/app/components/fight/WatchLine";
import { lessonFor } from "@/src/ui/lessons";

const noop = () => {};

describe("WatchLine", () => {
  it("names the primitive on show and what to look at", () => {
    const html = renderToStaticMarkup(<WatchLine round={6} source="live" />);
    expect(html).toContain("Watching the workflow · Concurrency keys");
    expect(html).toContain(lessonFor(6)!.watchFor);
  });

  it("says when the events are stored ones", () => {
    const html = renderToStaticMarkup(<WatchLine round={6} source="stored" />);
    expect(html).toContain("Watching stored events");
  });

  it("is what the controls show when there is nothing to press", () => {
    const html = renderToStaticMarkup(
      <ControlArea
        control={{ type: "watch" }}
        round={9}
        pending={false}
        onAnswer={noop}
        onCancel={noop}
        onMash={noop}
        onReact={noop}
      />,
    );
    expect(html).toContain("Fan-out");
    expect(html).toContain("Watch for");
    expect(html).not.toContain("<button");
  });

  it("gives way to the buttons when a prompt opens", () => {
    const html = renderToStaticMarkup(
      <ControlArea
        control={{
          type: "prompt",
          options: [{ id: "block", label: "Block" }],
          enabledAt: 0,
        }}
        round={4}
        pending={false}
        onAnswer={noop}
        onCancel={noop}
        onMash={noop}
        onReact={noop}
      />,
    );
    expect(html).toContain("Block");
    expect(html).not.toContain("Watch for");
  });
});
