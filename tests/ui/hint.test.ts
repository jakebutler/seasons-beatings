/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOCK_DODGE, ILLEGAL_MOVES } from "@/src/domain/roundState";
import { evidencePlainEnglish } from "@/src/ui/evidenceCopy";
import { choiceFromHint } from "@/src/ui/hint";

/** The hint strings as round 4 really builds them. */
const round4Source = readFileSync("src/inngest/rounds/04-listener.ts", "utf8");

describe("choiceFromHint", () => {
  it("still matches the two hints round 4 writes", () => {
    expect(round4Source).toContain("`Mercy: the coach says ${tip}.`");
    expect(round4Source).toContain("`Flurry telegraphs ${telegraph}. Coach said: ${tip}.`");
  });

  it.each(["block", "dodge"])("reads %s from the telegraph hint and the mercy hint", (tip) => {
    expect(choiceFromHint(`Flurry telegraphs high. Coach said: ${tip}.`, BLOCK_DODGE)).toBe(tip);
    expect(choiceFromHint(`Mercy: the coach says ${tip}.`, BLOCK_DODGE)).toBe(tip);
  });

  it("finds no tip in round 2's hint, so autoplay takes the first punch", () => {
    expect(choiceFromHint("Pick your punch.", ILLEGAL_MOVES)).toBeUndefined();
    expect(choiceFromHint(undefined, ILLEGAL_MOVES)).toBeUndefined();
  });

  it("ignores a tip that is not one of the options", () => {
    expect(choiceFromHint("Coach said: duck.", BLOCK_DODGE)).toBeUndefined();
  });
});

describe("round 2's evidence line", () => {
  it("says the punch was thrown out, not that a move was illegal", () => {
    const line = evidencePlainEnglish(
      2,
      { childAttempts: 1, onFailureRan: true },
      "observed",
    );
    expect(line).toContain("threw the punch out after 1 of 4 allowed attempts");
    expect(line).not.toMatch(/disqualif|illegal|DQ/i);
  });
});
