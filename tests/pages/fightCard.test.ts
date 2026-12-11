import { describe, expect, it } from "vitest";
import { anchorPlacement, buildFightCard } from "@/src/ui/fightCard";

describe("buildFightCard", () => {
  it("lists the twelve opponents in round order with their primitives", () => {
    const card = buildFightCard(() => null);
    expect(card).toHaveLength(12);
    expect(card.map((c) => c.round)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(card[0]).toMatchObject({
      fighterId: "frank-n-checkpoint",
      name: "Frank N. Checkpoint",
      primitive: "Durable steps",
    });
    expect(card[11]).toMatchObject({
      fighterId: "santa",
      name: "S.A.N.T.A.",
      primitive: "Agent evals",
    });
  });

  it("attaches a sprite only where the resolver has one", () => {
    const sprite = {
      file: "/fighters/santa/idle.png",
      cell: 96,
      anchor: { x: 48, y: 91 },
    };
    const card = buildFightCard((id) => (id === "santa" ? sprite : null));
    expect(card.filter((c) => c.sprite).map((c) => c.fighterId)).toEqual([
      "santa",
    ]);
    expect(card[11]?.sprite).toBe(sprite);
    expect(card[0]?.sprite).toBeNull();
  });
});

describe("anchorPlacement", () => {
  it("puts the sprite's anchor on the floor row", () => {
    const sprite = { cell: 96, anchor: { x: 48, y: 91 } };
    // Opponent floor at y=106 on a 128-tall stage: 22px above the bottom,
    // minus the 5 empty rows under the anchor.
    expect(anchorPlacement(sprite, 106, 128)).toEqual({
      marginLeft: -48,
      bottom: 17,
    });
    // Mike stands closer to the camera.
    expect(anchorPlacement(sprite, 122, 128)).toEqual({
      marginLeft: -48,
      bottom: 1,
    });
  });

  it("keeps the floor fixed when the stage is cropped from the top", () => {
    const sprite = { cell: 96, anchor: { x: 48, y: 91 } };
    // A 112-tall crop of the same arena: the floor row moves up by 16.
    expect(anchorPlacement(sprite, 106 - 16, 112).bottom).toBe(17);
  });
});
