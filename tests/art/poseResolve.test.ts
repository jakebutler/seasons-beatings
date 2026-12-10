import { describe, expect, it } from "vitest";
import { poseFileKey } from "@/src/ui/fightersManifest";

describe("poseFileKey", () => {
  it("maps Mike attack to punch", () => {
    expect(poseFileKey("mike-retry", "attack")).toBe("punch");
    expect(poseFileKey("mike-retry", "idle")).toBe("idle");
    expect(poseFileKey("mike-retry", "hug")).toBe("hug");
  });

  it("leaves opponent poses unchanged", () => {
    expect(poseFileKey("santa", "hit")).toBe("hit");
    expect(poseFileKey("santa", "idle")).toBe("idle");
    expect(poseFileKey("santa", "defeated")).toBe("defeated");
  });
});

describe("spriteFiles", () => {
  it("lists every drawing a fighter has, variants included, and nothing for a stranger", async () => {
    const { spriteFiles } = await import("@/src/ui/fightersManifest");
    expect(spriteFiles("mutex-twins")).toEqual([
      "/fighters/mutex-twins/argue.png",
      "/fighters/mutex-twins/defeated.png",
      "/fighters/mutex-twins/hit-left.png",
      "/fighters/mutex-twins/hit-right.png",
      "/fighters/mutex-twins/hit.png",
      "/fighters/mutex-twins/idle.png",
    ]);
    expect(spriteFiles("nobody")).toEqual([]);
  });
});
