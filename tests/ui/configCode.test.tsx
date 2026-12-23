/** @vitest-environment node */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConfigCode } from "@/app/components/ConfigCode";
import { ROUND_FUNCTION_CARDS } from "@/src/inngest/config";
import { LIT_KEYS, configLines } from "@/src/ui/configCode";

const text = (config: Record<string, unknown>) =>
  configLines(config)
    .map((l) => l.pieces.map((p) => p.text).join(""))
    .join("\n");

describe("the config card", () => {
  it("prints exactly the config object it was given", () => {
    for (let round = 1; round <= 12; round++) {
      const { config } = ROUND_FUNCTION_CARDS[round]!;
      // The literal is valid code for the same object.
      const parsed: unknown = new Function(`return (${text(config)})`)();
      expect(parsed, `round ${round}`).toEqual(JSON.parse(JSON.stringify(config)));
    }
  });

  it("lights a setting that really is in each round's config", () => {
    for (let round = 1; round <= 12; round++) {
      const { config } = ROUND_FUNCTION_CARDS[round]!;
      for (const key of LIT_KEYS[round]!) expect(config).toHaveProperty(key);
      const html = renderToStaticMarkup(<ConfigCode config={config} round={round} />);
      expect(html, `round ${round}`).toContain('data-lit="true"');
    }
  });
});
