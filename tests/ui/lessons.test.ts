import { describe, expect, it } from "vitest";
import { ROUND_TABLE } from "@/src/domain/rounds";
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
        lesson!.tape.weakness,
        lesson!.tape.bio,
        ...lesson!.useFor,
      ]) {
        expect(text.trim().length, `round ${row.n}`).toBeGreaterThan(3);
      }
      expect(lesson!.useFor.length).toBeGreaterThanOrEqual(2);
    }
    expect(Object.keys(LESSONS)).toHaveLength(ROUND_TABLE.length);
    expect(lessonFor(13)).toBeNull();
  });

  it("never gives away the ending", () => {
    expect(JSON.stringify(LESSONS).toLowerCase()).not.toMatch(/\bhug/);
  });
});
