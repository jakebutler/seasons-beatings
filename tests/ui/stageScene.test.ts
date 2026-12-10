/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { NO_CUES, type StageCues } from "@/src/ui/stageDirector";
import { hugCommitted, stageScene } from "@/src/ui/stageScene";
import { ev, makeView } from "./fixtures";

const cues = (over: Partial<StageCues>): StageCues => ({ ...NO_CUES, ...over });

describe("stageScene", () => {
  it("is two idle fighters when nothing is happening", () => {
    const s = stageScene(makeView(), NO_CUES, false);
    expect(s).toMatchObject({
      mode: "fight",
      mike: "idle",
      opponent: { id: "frank-n-checkpoint", pose: "idle" },
      round: 1,
      ko: false,
    });
  });

  it("an impact cue puts Mike in attack and the opponent in hit", () => {
    const s = stageScene(makeView(), cues({ impact: { seq: 4 } }), false);
    expect(s.mike).toBe("attack");
    expect(s.opponent.pose).toBe("hit");
    expect(s.ko).toBe(false);
  });

  it("the opponent's landed attack puts Mike in hit", () => {
    const s = stageScene(makeView(), cues({ mikeHit: { seq: 4 } }), false);
    expect(s.mike).toBe("hit");
    expect(s.opponent.pose).toBe("attack");
  });

  it("winds up only while the campaign is active and something is charging", () => {
    expect(stageScene(makeView(), NO_CUES, true).mike).toBe("windup");
    expect(
      stageScene(
        makeView({ control: { type: "cancel", landsAt: 5 } }),
        NO_CUES,
        false,
      ).mike,
    ).toBe("windup");
    expect(
      stageScene(makeView({ status: "abandoned" }), NO_CUES, true).mike,
    ).toBe("idle");
  });

  it("a cleared cue keeps the outgoing opponent on stage, defeated", () => {
    const view = makeView({
      round: 2,
      opponent: { id: "cole-hardstop", name: "Cole Hardstop", health: 92 },
    });
    const s = stageScene(view, cues({ cleared: { seq: 9, round: 1 } }), false);
    expect(s.opponent).toEqual({
      id: "frank-n-checkpoint",
      name: "Frank N. Checkpoint",
      pose: "defeated",
    });
    expect(s.round).toBe(1);
    expect(s.ko).toBe(true);
    expect(s.mike).toBe("idle");
  });

  it("never invents a K.O.: no cue and health above zero means standing", () => {
    const s = stageScene(
      makeView({
        opponent: { id: "frank-n-checkpoint", name: "Frank", health: 1 },
      }),
      NO_CUES,
      false,
    );
    expect(s.ko).toBe(false);
    expect(s.opponent.pose).toBe("idle");
  });

  it("server health at zero is a K.O. without a cue", () => {
    const s = stageScene(
      makeView({
        opponent: { id: "frank-n-checkpoint", name: "Frank", health: 0 },
      }),
      NO_CUES,
      false,
    );
    expect(s.ko).toBe(true);
    expect(s.opponent.pose).toBe("defeated");
  });

  it("the hug wins over every cue once it is committed", () => {
    const view = makeView({ round: 12, feed: [ev(1, 12, "hug.committed")] });
    expect(hugCommitted(view)).toBe(true);
    const s = stageScene(view, cues({ impact: { seq: 2 } }), true);
    expect(s).toMatchObject({ mode: "hug", mike: "hug", ko: false });
    expect(s.opponent.pose).toBe("hug");
    expect(hugCommitted(makeView({ round: 12 }))).toBe(false);
    expect(hugCommitted(makeView({ status: "completed" }))).toBe(true);
  });
});
