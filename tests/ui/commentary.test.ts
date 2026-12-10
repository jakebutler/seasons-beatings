/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { REF_TERMINATED, commentaryFor, tauntFor } from "@/src/ui/commentary";
import { COACH_DEFAULT, REF_MERCY, ROUND_LINES } from "@/src/ui/lines";
import { ev, makeView } from "./fixtures";

describe("commentaryFor", () => {
  it("is the coach's hint alone while a round is running", () => {
    const c = commentaryFor(makeView({ feed: [ev(1, 1, "round.begun")] }));
    expect(c).toEqual({ coach: { line: ROUND_LINES[1]!.coach } });
  });

  it("switches to the outcome line once the round's evidence is observed", () => {
    const c = commentaryFor(
      makeView({
        feed: [
          ev(1, 1, "round.begun"),
          ev(2, 1, "evidence.written", { data: { status: "observed", facts: {} } }),
        ],
      }),
    );
    expect(c).toEqual({ coach: { line: ROUND_LINES[1]!.outcome } });
  });

  it("keeps the hint when the evidence was written as missing", () => {
    const c = commentaryFor(
      makeView({
        feed: [
          ev(1, 1, "round.begun"),
          ev(2, 1, "evidence.written", { data: { status: "missing", facts: {} } }),
        ],
      }),
    );
    expect(c).toEqual({ coach: { line: ROUND_LINES[1]!.coach } });
  });

  it("the referee speaks only after a failure event of this round and attempt", () => {
    const quiet = commentaryFor(
      makeView({ round: 2, feed: [ev(1, 2, "round.begun")] }),
    );
    expect(quiet.ref).toBeUndefined();

    const called = commentaryFor(
      makeView({
        round: 2,
        feed: [
          ev(1, 2, "round.begun"),
          ev(2, 2, "step.failed", { roundAttempt: 1 }),
        ],
      }),
    );
    expect(called.ref).toEqual({ line: ROUND_LINES[2]!.ref });
    expect(called.coach.line).toBe(ROUND_LINES[2]!.coach);
  });

  it("ignores a failure from an earlier attempt or another round", () => {
    const view = makeView({
      round: 4,
      attempt: 2,
      feed: [
        ev(1, 2, "step.failed", { roundAttempt: 1 }),
        ev(2, 4, "step.failed", { roundAttempt: 1 }),
        ev(3, 4, "round.begun", { roundAttempt: 2 }),
      ],
    });
    expect(commentaryFor(view).ref).toBeUndefined();
  });

  it("uses the generic referee line when the round has none of its own", () => {
    const c = commentaryFor(
      makeView({
        round: 5,
        feed: [ev(1, 5, "run.cancelled", { roundAttempt: 1 })],
      }),
    );
    expect(c.ref?.line).toBe(ROUND_LINES[5]!.ref ?? REF_TERMINATED);
  });

  it("the mercy pass is the referee's line", () => {
    expect(commentaryFor(makeView({ mercy: true })).ref).toEqual({
      line: REF_MERCY,
    });
    expect(
      commentaryFor(makeView({ feed: [ev(1, 1, "mercy.granted")] })).ref,
    ).toEqual({ line: REF_MERCY });
  });

  it("round 12 says the pep talk the campaign actually stored, labelled with its variant", () => {
    const c = commentaryFor(
      makeView({
        round: 12,
        finale: { variant: "warm", pepTalk: "Go on, kid. Arms open." },
      }),
    );
    expect(c.coach).toEqual({
      line: "Go on, kid. Arms open.",
      label: "pep talk · warm",
    });
  });

  it("round 12 without a stored pep talk falls back to the hint, unlabelled", () => {
    const c = commentaryFor(makeView({ round: 12 }));
    expect(c.coach.label).toBeUndefined();
    expect(c.coach.line).toBe(ROUND_LINES[12]?.coach ?? COACH_DEFAULT);
  });
});

describe("tauntFor", () => {
  it("taunts on the first attempt of an active round", () => {
    expect(tauntFor(makeView({ feed: [ev(1, 1, "round.begun")] }))).toBe(
      ROUND_LINES[1]!.taunt,
    );
  });

  it("is silent on later attempts, replays, and finished campaigns", () => {
    expect(tauntFor(makeView({ attempt: 2 }))).toBeNull();
    expect(
      tauntFor(
        makeView({ feed: [ev(1, 1, "round.begun"), ev(2, 1, "round.begun")] }),
      ),
    ).toBeNull();
    expect(tauntFor(makeView({ status: "completed" }))).toBeNull();
  });
});
