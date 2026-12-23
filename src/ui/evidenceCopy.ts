import { ROUND_TABLE } from "@/src/domain/rounds";

/** Plain-English receipt lines from evidence facts — never invent measurements. */

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function bool(v: unknown): boolean | undefined {
  return typeof v === "boolean" ? v : undefined;
}

export function primitiveLabel(n: number): string {
  const row = ROUND_TABLE.find((r) => r.n === n);
  if (!row) return `Primitive ${n}`;
  const labels: Record<string, string> = {
    "durable-steps": "Durable steps",
    "fail-fast": "Fail fast",
    invoke: "Invoke",
    "wait-for-event": "Wait for event",
    "sleep-cancel": "Sleep and cancel",
    concurrency: "Concurrency keys",
    throttle: "Throttling",
    debounce: "Debounce",
    "fan-out": "Fan-out",
    priority: "Priority",
    batch: "Batching",
    "agent-evals": "Agent evals",
  };
  return labels[row.primitive] ?? row.primitive;
}

/** Compact engineer-facing fact dump for expand/hover. */
export function evidenceFactSummary(facts: Record<string, unknown>): string {
  const keys = Object.keys(facts);
  if (keys.length === 0) return "no facts recorded";
  return keys
    .slice(0, 10)
    .map((k) => {
      const v = facts[k];
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
        return `${k}=${v}`;
      }
      if (Array.isArray(v)) return `${k}=[${v.length}]`;
      return `${k}={…}`;
    })
    .join(", ");
}

export function evidencePlainEnglish(
  primitive: number,
  facts: Record<string, unknown>,
  status: "observed" | "missing",
): string {
  if (status === "missing") {
    return "Evidence missing — this run did not observe the primitive.";
  }

  switch (primitive) {
    case 1: {
      const wind = num(facts.windUpExecutions);
      const follow = num(facts.followThroughAttempts);
      const hits = num(facts.hits);
      if (wind != null && follow != null && hits != null) {
        return `Frank was hit ${hits === 1 ? "once" : `${hits} times`}. The follow-through failed and was retried (${follow} attempts), and the wind-up ran ${wind === 1 ? "only once" : `${wind} times`}.`;
      }
      break;
    }
    case 2: {
      const attempts = num(facts.childAttempts);
      const onFailure = bool(facts.onFailureRan);
      if (attempts != null && onFailure != null) {
        return `The referee threw the punch out after ${attempts} of 4 allowed attempts (3 retries configured). ${onFailure ? "onFailure ran the cleanup once." : "onFailure did not run."}`;
      }
      break;
    }
    case 3: {
      const child = num(facts.childAttempts);
      const parent = num(facts.parentInvokeCount);
      const tip = str(facts.tip);
      const allowed = num(facts.parentAttemptsAllowed);
      if (child != null && parent != null) {
        const past =
          allowed != null && child > allowed
            ? `, past the ${allowed} that Mike's own steps get`
            : "";
        return `The corner retried on its own (${child} attempts${past}) while Mike asked ${parent === 1 ? "once" : `${parent} times`}.${tip ? ` Tip returned: ${tip}.` : ""}`;
      }
      break;
    }
    case 4: {
      const woke = str(facts.wokeBy);
      const ms = num(facts.waitDurationMs);
      const correct = bool(facts.correct);
      if (woke != null) {
        const how =
          woke === "event"
            ? "the matching answer event"
            : "the ledger after the wait timed out";
        const wait =
          ms != null ? ` Wait lasted about ${Math.round(ms / 100) / 10}s.` : "";
        const ok =
          correct === true
            ? " The answer was correct."
            : correct === false
              ? " The answer was wrong."
              : "";
        return `Flurry's telegraph waited; the answer arrived by ${how}.${wait}${ok}`;
      }
      break;
    }
    case 5: {
      const dmg = num(facts.damageFromCancelled);
      const applied = num(facts.damageApplied);
      const cleared = bool(facts.clearedByCancel);
      if (dmg != null && cleared != null) {
        return cleared
          ? `The haymaker sleep was cancelled. The cancelled run dealt ${dmg} damage; applied damage was ${applied ?? "unknown"}.`
          : `Cancel did not clear the round. Cancelled-run damage ${dmg}; applied ${applied ?? "?"}.`;
      }
      break;
    }
    case 6: {
      const jobs = num(facts.jobCount);
      const noOverlap = bool(facts.noOverlapWithinLane);
      const cross = bool(facts.someCrossLaneOverlap);
      const skipped = bool(facts.quietLaneSkippedQueue);
      if (jobs != null && noOverlap != null && cross != null) {
        const heads =
          skipped == null
            ? `the two heads ${cross ? "overlapped in time" : "did not overlap"}`
            : skipped
              ? "the quiet head's punch started while the busy head still had a line"
              : "the quiet head's punch had to wait";
        return `${jobs} punches across two heads. ${noOverlap ? "No overlap in a lane" : "Lane overlap detected"}, and ${heads}.`;
      }
      break;
    }
    case 7: {
      const taps = num(facts.tapsAccepted);
      const starts = Array.isArray(facts.starts) ? facts.starts.length : undefined;
      const gaps = Array.isArray(facts.gaps)
        ? (facts.gaps as unknown[]).filter((g): g is number => typeof g === "number")
        : [];
      if (taps != null) {
        const pace =
          gaps.length > 0
            ? ` Pace between starts: ${gaps.map((g) => `${Math.round(g)}ms`).join(", ")}.`
            : "";
        return `${taps} taps accepted${starts != null ? `; ${starts} jab runs started` : ""}. Starts spread at throttle pace${facts.clock === "app" ? " on the app clock" : ""}.${pace}`;
      }
      break;
    }
    case 8: {
      const events = num(facts.eventsAccepted);
      const runs = num(facts.runCount);
      const last = num(facts.lastTapCount);
      if (events != null && runs != null) {
        return `Waiting for quiet: ${events} charges arrived, then ${runs === 1 ? "one" : runs} release fired${last != null ? ` with count ${last}` : ""}. Earlier charges were superseded.`;
      }
      break;
    }
    case 9: {
      const second = num(facts.jobsWithSecondAttempt);
      const unique = num(facts.uniqueResults);
      const runs = Array.isArray(facts.runIds) ? facts.runIds.length : undefined;
      if (second != null && unique != null) {
        return `${runs ?? "?"} punches fanned out, one run for each clone. ${second} ${second === 1 ? "clone" : "clones"} retried on its own budget. ${unique} unique results.`;
      }
      break;
    }
    case 10: {
      const jumped = bool(facts.expressJumped);
      const chosen = bool(facts.expressChosen);
      const order = Array.isArray(facts.startOrder)
        ? (facts.startOrder as unknown[])
        : undefined;
      if (order != null) {
        const jump =
          jumped === true
            ? " Mike's express entrance jumped ahead of the courtiers."
            : jumped === false
              ? " Express did not jump ahead this time."
              : "";
        const choice =
          chosen === true
            ? " Express was chosen."
            : chosen === false
              ? " Standard entrance was chosen."
              : "";
        return `Queue start order recorded (${order.length} entrants).${choice}${jump}`;
      }
      break;
    }
    case 11: {
      const events = num(facts.eventCount);
      const runs = num(facts.runCount);
      const writes = num(facts.writeCount);
      if (events != null && runs != null && writes != null) {
        return `Order form filled with ${events} punches; they arrived as ${runs === 1 ? "one batch run" : `${runs} runs`} with ${writes} aggregate write.`;
      }
      break;
    }
    case 12: {
      const variant = str(facts.variant);
      const name = str(facts.experimentName);
      if (variant != null && name != null) {
        return `Pep talk variant “${variant}” from experiment ${name}. The ultimate move was a hug.`;
      }
      break;
    }
  }

  const keys = Object.keys(facts).slice(0, 6);
  return keys.length > 0
    ? `recorded: ${keys.join(", ")}`
    : "observed (no fact summary)";
}
