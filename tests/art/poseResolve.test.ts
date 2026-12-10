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
