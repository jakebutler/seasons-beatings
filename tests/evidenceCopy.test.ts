import { describe, expect, it } from "vitest";
import {
  evidenceFactSummary,
  evidencePlainEnglish,
} from "../src/ui/evidenceCopy";

describe("evidencePlainEnglish", () => {
  it("names the app clock while retaining historical facts support", () => {
    const facts = { tapsAccepted: 2, starts: [0, 1050], gaps: [1050] };
    expect(evidencePlainEnglish(7, { ...facts, clock: "app" }, "observed")).toContain("on the app clock");
    expect(evidencePlainEnglish(7, facts, "observed")).toContain("1050ms");
  });
  it("explains round 1 without engineer jargon", () => {
    const line = evidencePlainEnglish(
      1,
      { windUpExecutions: 1, followThroughAttempts: 2, hits: 1 },
      "observed",
    );
    expect(line).toMatch(/hit once/i);
    expect(line).toMatch(/follow-through/i);
    expect(line).not.toMatch(/lane overlap/i);
  });

  it("explains round 2 as 1 of 4 allowed", () => {
    const line = evidencePlainEnglish(
      2,
      { childAttempts: 1, onFailureRan: true },
      "observed",
    );
    expect(line).toMatch(/after 1 of 4 allowed attempts/);
  });

  it("keeps facts available for engineers", () => {
    expect(
      evidenceFactSummary({ windUpExecutions: 1, hits: 1 }),
    ).toMatch(/windUpExecutions=1/);
  });
});
