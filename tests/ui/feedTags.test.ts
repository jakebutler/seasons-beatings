/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { feedTag } from "@/src/ui/feedTags";

describe("feedTag", () => {
  it("labels each tone with a word, never colour alone", () => {
    expect(feedTag("step.completed")).toEqual({ tone: "ok", word: "OK" });
    expect(feedTag("fault.tripped")).toEqual({ tone: "retry", word: "RETRY" });
    expect(feedTag("step.failed")).toEqual({ tone: "fail", word: "FAIL" });
    expect(feedTag("run.cancelled")).toEqual({ tone: "stop", word: "STOP" });
    expect(feedTag("round.begun")).toEqual({ tone: "info", word: "ROUND" });
  });

  it("reads a finished job's stored status", () => {
    expect(feedTag("job.finished", { status: "done" }).tone).toBe("ok");
    expect(feedTag("job.finished", { status: "cancelled" })).toEqual({
      tone: "stop",
      word: "STOP",
    });
    expect(feedTag("job.finished", { status: "failed" })).toEqual({
      tone: "fail",
      word: "FAIL",
    });
  });

  it("an unknown kind is a neutral log line", () => {
    expect(feedTag("something.new")).toEqual({ tone: "info", word: "LOG" });
  });
});
