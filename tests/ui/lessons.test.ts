import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROUND_TABLE } from "@/src/domain/rounds";
import { ROUND_LINES } from "@/src/ui/lines";
import { ILLEGAL_MOVES } from "@/src/domain/roundState";
import { LESSONS, lessonFor } from "@/src/ui/lessons";

describe("lessons", () => {
  it("has a complete entry for every round in the round table", () => {
    for (const row of ROUND_TABLE) {
      const lesson = lessonFor(row.n);
      expect(lesson, `round ${row.n}`).not.toBeNull();
      expect(lesson!.round).toBe(row.n);
      for (const text of [
        lesson!.api,
        lesson!.definition,
        lesson!.inTheRing,
        lesson!.watchFor,
        lesson!.takeaway,
        lesson!.tape.stance,
        lesson!.tape.signature,
        lesson!.tape.edge,
        lesson!.tape.answer,
        lesson!.tape.bio,
        ...lesson!.useFor,
      ]) {
        expect(text.trim().length, `round ${row.n}`).toBeGreaterThan(3);
      }
      if (row.n !== 12) {
        for (const api of lesson!.api.split(" + ")) {
          expect(lesson!.tape.answer).toContain(api);
        }
      } else {
        expect(lesson!.tape.answer).toBe("Classified");
      }
      expect(lesson!.useFor.length).toBeGreaterThanOrEqual(2);
    }
    expect(Object.keys(LESSONS)).toHaveLength(ROUND_TABLE.length);
    expect(lessonFor(13)).toBeNull();
  });

  it("keeps the old frame and banned descriptions out of player copy", () => {
    const copy = JSON.stringify([LESSONS, ROUND_LINES, ILLEGAL_MOVES]);
    expect(copy).not.toMatch(new RegExp(["primitive wearing " + "gloves", "illegal " + "move", "dropped the " + "playbook"].join("|"), "i"));
    const hardstop = readFileSync("src/inngest/rounds/02-hardstop.ts", "utf8");
    const delegato = readFileSync("src/inngest/rounds/03-delegato.ts", "utf8");
    expect(hardstop).toContain('hint: "Pick your punch."');
    expect(hardstop.match(/hint: [^\n]+/)?.[0]).not.toMatch(/illegal\s+move/i);
    expect(delegato).not.toMatch(new RegExp("dropped the " + "playbook", "i"));
    expect(ILLEGAL_MOVES).toEqual([
      { id: "left-hook", label: "Left hook" },
      { id: "right-cross", label: "Right cross" },
    ]);
  });

  it("never gives away the ending", () => {
    expect(JSON.stringify(LESSONS).toLowerCase()).not.toMatch(/\bhug/);
  });
});
