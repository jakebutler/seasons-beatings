import { describe, expect, it } from "vitest";
import { ROUND_TABLE } from "@/src/domain/rounds";
import { ROUND_FUNCTION_CARDS } from "@/src/inngest/config";
import {
  SIGNATURE_MOVES,
  buildDossiers,
  manifestLoop,
  roundLabel,
  wrapIndex,
} from "@/src/ui/dossier";
import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { fightersManifest } from "@/src/ui/fightersManifest";
import { LESSONS } from "@/src/ui/lessons";
import { ROUND_LINES } from "@/src/ui/lines";

const none = () => ({ idle: null, move: null, tempo: "bounce" as const });

describe("buildDossiers", () => {
  it("has one dossier per round, in round order", () => {
    const all = buildDossiers(none);
    expect(all.map((d) => d.round)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(all.map((d) => d.fighterId)).toEqual(
      [...ROUND_TABLE].sort((a, b) => a.n - b.n).map((r) => r.opponentId),
    );
  });

  it("joins the round table, the lines, the lesson and the function card", () => {
    for (const d of buildDossiers(none)) {
      const row = ROUND_TABLE.find((r) => r.n === d.round)!;
      const lesson = LESSONS[d.round]!;
      expect(d.name).toBe(row.opponentName);
      expect(d.primitive).toBe(primitiveLabel(d.round));
      expect(d.taunt).toBe(ROUND_LINES[d.round]!.taunt);
      expect(d.api).toBe(lesson.api);
      expect(d.definition).toBe(lesson.definition);
      expect(d.useFor).toEqual(lesson.useFor);
      expect(d.inTheRing).toBe(lesson.inTheRing);
      expect(d.tape).toEqual(lesson.tape);
    }
  });

  it("shows the config each function really runs with, unchanged", () => {
    for (const d of buildDossiers(none)) {
      const card = ROUND_FUNCTION_CARDS[d.round]!;
      expect(d.fn).not.toBeNull();
      expect(d.fn!.title).toBe(card.title);
      expect(JSON.parse(d.fn!.json)).toEqual(
        JSON.parse(JSON.stringify(card.config)),
      );
    }
  });

  it("copies the lesson's lists instead of sharing them", () => {
    const [first] = buildDossiers(none);
    first!.useFor.push("mutated");
    first!.tape.weakness = "mutated";
    expect(LESSONS[1]!.useFor).not.toContain("mutated");
    expect(LESSONS[1]!.tape.weakness).not.toBe("mutated");
  });

  it("never gives away the ending, in any field of any dossier", () => {
    const text = JSON.stringify([buildDossiers(none), SIGNATURE_MOVES]);
    expect(text.toLowerCase()).not.toMatch(/\bhug|embrace/);
    const santa = buildDossiers(none)[11]!;
    expect(santa.tape.weakness).toBe("Classified");
  });

  it("takes its sprites from the resolver it is given", () => {
    const sprite = { file: "/x.png", cell: 96, anchor: { x: 48, y: 91 } };
    const all = buildDossiers((id) =>
      id === "santa" ? { idle: sprite, move: null, tempo: "slow" } : none(),
    );
    expect(all[11]!.loop).toEqual({ idle: sprite, move: null, tempo: "slow" });
    expect(all[0]!.loop.idle).toBeNull();
  });
});

describe("signature loops", () => {
  it("names a second frame for every opponent, and each one is drawn", () => {
    for (const row of ROUND_TABLE) {
      const move = SIGNATURE_MOVES[row.opponentId];
      expect(move, row.opponentId).toBeDefined();
      const poses = fightersManifest.fighters[row.opponentId]!.poses;
      expect(poses[move!.stem], `${row.opponentId}/${move!.stem}`).toBeDefined();
      expect(move!.stem).not.toBe("idle");
      // A loop must not read as a result: no hit or knockout drawings.
      expect(move!.stem).not.toMatch(/^(hit|defeated)/);
    }
    expect(Object.keys(SIGNATURE_MOVES)).toHaveLength(ROUND_TABLE.length);
  });

  it("resolves both frames from the manifest, in the same cell", () => {
    for (const row of ROUND_TABLE) {
      const loop = manifestLoop(row.opponentId);
      expect(loop.idle?.file).toBe(`/fighters/${row.opponentId}/idle.png`);
      expect(loop.move?.file).toBe(
        `/fighters/${row.opponentId}/${SIGNATURE_MOVES[row.opponentId]!.stem}.png`,
      );
      expect(loop.move!.cell).toBe(loop.idle!.cell);
      expect(loop.move!.anchor).toEqual(loop.idle!.anchor);
    }
  });

  it("lets the sleeper breathe and everyone else bounce", () => {
    expect(manifestLoop("snooze-bruise").tempo).toBe("slow");
    expect(manifestLoop("frank-n-checkpoint").tempo).toBe("bounce");
    expect(manifestLoop("nobody")).toEqual({
      idle: null,
      move: null,
      tempo: "bounce",
    });
  });
});

describe("dossier helpers", () => {
  it("wraps previous and next at both ends", () => {
    expect(wrapIndex(0, -1, 12)).toBe(11);
    expect(wrapIndex(11, 1, 12)).toBe(0);
    expect(wrapIndex(5, 1, 12)).toBe(6);
    expect(wrapIndex(5, -13, 12)).toBe(4);
    expect(wrapIndex(3, 1, 0)).toBe(0);
  });

  it("pads the round number to two digits", () => {
    expect(roundLabel(3)).toBe("03");
    expect(roundLabel(12)).toBe("12");
  });
});
