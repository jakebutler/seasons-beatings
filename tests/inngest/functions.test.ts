import { describe, expect, it } from "vitest";
import { functions } from "@/src/inngest";

describe("registered Inngest functions", () => {
  it("pins the function count and unique IDs", () => {
    // .github/workflows/post-deploy.yml depends on this registration count.
    expect(functions).toHaveLength(12);
    const ids = functions.map((fn) => fn.id());
    expect(new Set(ids).size).toBe(ids.length);
    // The SDK registers a separate configuration for each failure handler.
    const configs = functions.flatMap((fn) =>
      (fn as unknown as { getConfig: (options: { baseUrl: URL; appPrefix: string }) => unknown[] }).getConfig({
        baseUrl: new URL("https://example.com/api/inngest"),
        appPrefix: "test",
      }),
    );
    expect(configs).toHaveLength(14);
  });
});
