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
        return `wind-up ran ${wind}× across ${follow} follow-through attempts; hits=${hits}`;
      }
      break;
    }
    case 2: {
      const attempts = num(facts.childAttempts);
      const onFailure = bool(facts.onFailureRan);
      if (attempts != null && onFailure != null) {
        return `${attempts} attempt, onFailure ${onFailure ? "ran" : "did not run"} (3 retries configured)`;
      }
      break;
    }
    case 3: {
      const child = num(facts.childAttempts);
      const parent = num(facts.parentInvokeCount);
      const tip = str(facts.tip);
      if (child != null && parent != null) {
        return `${child} child attempts, parent invoke ×${parent}${tip ? `, tip=${tip}` : ""}`;
      }
      break;
    }
    case 4: {
      const woke = str(facts.wokeBy);
      const ms = num(facts.waitDurationMs);
      const correct = bool(facts.correct);
      if (woke != null) {
        const parts = [`woke by ${woke}`];
        if (ms != null) parts.push(`wait ${ms}ms`);
        if (correct != null) parts.push(correct ? "correct" : "wrong");
        return parts.join(", ");
      }
      break;
    }
    case 5: {
      const dmg = num(facts.damageFromCancelled);
      const applied = num(facts.damageApplied);
      const cleared = bool(facts.clearedByCancel);
      if (dmg != null && cleared != null) {
        return `cancelled run damage=${dmg}, damage applied=${applied ?? "?"}, cleared by cancel=${cleared}`;
      }
      break;
    }
    case 6: {
      const jobs = num(facts.jobCount);
      const noOverlap = bool(facts.noOverlapWithinLane);
      const cross = bool(facts.someCrossLaneOverlap);
      if (jobs != null && noOverlap != null && cross != null) {
        return `${jobs} jobs; lane overlap=${!noOverlap}; cross-lane overlap=${cross}`;
      }
      break;
    }
    case 7: {
      const taps = num(facts.tapsAccepted);
      const gaps = Array.isArray(facts.gaps)
        ? (facts.gaps as unknown[]).filter((g): g is number => typeof g === "number")
        : [];
      if (taps != null) {
        const gapText =
          gaps.length > 0
            ? ` gaps ${gaps.map((g) => `${Math.round(g)}ms`).join(", ")}`
            : "";
        return `${taps} taps accepted, starts spread${gapText}`;
      }
      break;
    }
    case 8: {
      const events = num(facts.eventsAccepted);
      const runs = num(facts.runCount);
      const last = num(facts.lastTapCount);
      if (events != null && runs != null) {
        return `${events} events, ${runs} run, last tap count=${last ?? "?"}`;
      }
      break;
    }
    case 9: {
      const second = num(facts.jobsWithSecondAttempt);
      const unique = num(facts.uniqueResults);
      const runs = Array.isArray(facts.runIds) ? facts.runIds.length : undefined;
      if (second != null && unique != null) {
        return `${runs ?? "?"} runs, ${second} with a second attempt, ${unique} unique results`;
      }
      break;
    }
    case 10: {
      const jumped = bool(facts.expressJumped);
      const chosen = bool(facts.expressChosen);
      const order = Array.isArray(facts.startOrder)
        ? (facts.startOrder as unknown[]).length
        : undefined;
      if (order != null) {
        return `start order length ${order}; express chosen=${chosen ?? "?"}, jumped=${jumped ?? "?"}`;
      }
      break;
    }
    case 11: {
      const events = num(facts.eventCount);
      const runs = num(facts.runCount);
      const writes = num(facts.writeCount);
      if (events != null && runs != null && writes != null) {
        return `${events} events, ${runs} run, ${writes} aggregate write`;
      }
      break;
    }
    case 12: {
      const variant = str(facts.variant);
      const name = str(facts.experimentName);
      if (variant != null && name != null) {
        return `experiment ${name}, variant ${variant}`;
      }
      break;
    }
  }

  // Fallback: list known fact keys without inventing meaning.
  const keys = Object.keys(facts).slice(0, 6);
  return keys.length > 0
    ? `recorded: ${keys.join(", ")}`
    : "observed (no fact summary)";
}
