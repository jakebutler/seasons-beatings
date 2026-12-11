/**
 * A word and a tone for each feed event kind, so the runtime panel never
 * relies on colour alone. Purely a label for a stored event.
 */
export type FeedTone = "ok" | "retry" | "fail" | "stop" | "info";

export type FeedTag = { tone: FeedTone; word: string };

const TAGS: Record<string, FeedTag> = {
  "step.completed": { tone: "ok", word: "OK" },
  "evidence.written": { tone: "ok", word: "PROOF" },
  "round.complete": { tone: "ok", word: "DONE" },
  "campaign.completed": { tone: "ok", word: "DONE" },
  "hug.committed": { tone: "ok", word: "HUG" },
  "score.recorded": { tone: "ok", word: "SCORE" },
  "windup.cancelled": { tone: "stop", word: "STOP" },
  "run.cancelled": { tone: "stop", word: "STOP" },
  "window.closed": { tone: "stop", word: "SHUT" },
  "fault.tripped": { tone: "retry", word: "RETRY" },
  "mercy.granted": { tone: "retry", word: "MERCY" },
  "windup.land-skipped": { tone: "retry", word: "SKIP" },
  "windup.cancel-ignored": { tone: "retry", word: "SKIP" },
  "step.failed": { tone: "fail", word: "FAIL" },
  "onFailure.disqualified": { tone: "fail", word: "OUT" },
  "campaign.abandoned": { tone: "fail", word: "GONE" },
  "windup.landed": { tone: "fail", word: "HIT" },
  "input.accepted": { tone: "info", word: "IN" },
  "round.begun": { tone: "info", word: "ROUND" },
  "prompt.opened": { tone: "info", word: "ASK" },
  "bell.opened": { tone: "info", word: "WAIT" },
  "bell.timeout": { tone: "retry", word: "SKIP" },
  "window.opened": { tone: "info", word: "OPEN" },
  "windup.opened": { tone: "info", word: "SLEEP" },
  "pep.talk": { tone: "info", word: "PEP" },
  "job.created": { tone: "info", word: "QUEUE" },
  "job.started": { tone: "info", word: "RUN" },
  "batch.aggregate": { tone: "ok", word: "BATCH" },
};

export function feedTag(
  kind: string,
  data?: Record<string, unknown>,
): FeedTag {
  if (kind === "job.finished") {
    const status = data?.status;
    if (status === "failed") return { tone: "fail", word: "FAIL" };
    if (status === "cancelled") return { tone: "stop", word: "STOP" };
    return { tone: "ok", word: "OK" };
  }
  return TAGS[kind] ?? { tone: "info", word: "LOG" };
}
