/**
 * What the technique bought in this run: one line for what would have
 * happened without it, one for what the run stored. The second line only ever
 * reads evidence facts. The first is arithmetic on the same facts, or a plain
 * description of the alternative, and always says "would".
 */
import { ordinal, plural } from "./ringBoard";

export type Comparison = { without: string; here: string };

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

type Interval = { lane?: string; jobId?: string; startedAt: number };

function intervals(v: unknown): Interval[] {
  if (!Array.isArray(v)) return [];
  return v.filter(
    (i): i is Interval =>
      typeof i === "object" && i !== null && num(i.startedAt) != null,
  );
}

function times(n: number): string {
  return n === 1 ? "once" : n === 2 ? "twice" : `${n} times`;
}

export function comparisonFor(
  round: number,
  facts: Record<string, unknown>,
): Comparison | null {
  switch (round) {
    case 1: {
      const hits = num(facts.hits);
      const follow = num(facts.followThroughAttempts);
      const wind = num(facts.windUpExecutions);
      if (hits == null || follow == null || wind == null) return null;
      return {
        without: `Every try would start from the top: ${plural(follow, "hit")} on Frank.`,
        here: `${plural(hits, "hit")}. Step 1 ran ${times(wind)}, step 2 ran ${times(follow)}.`,
      };
    }
    case 2: {
      const attempts = num(facts.childAttempts);
      if (attempts == null) return null;
      return {
        without: "The same banned punch would be thrown and refused four times.",
        here: `${plural(attempts, "attempt")}, then ${facts.onFailureRan === true ? "onFailure cleaned up" : "it stopped"}.`,
      };
    }
    case 3: {
      const child = num(facts.childAttempts);
      const parent = num(facts.parentInvokeCount);
      const allowed = num(facts.parentAttemptsAllowed);
      if (child == null || parent == null) return null;
      return {
        without:
          allowed != null && child > allowed
            ? `Mike's own ${allowed} attempts would run out, and the fight with them.`
            : "Mike would have to chase the answer himself.",
        here: `Answered on try ${child}. Mike asked ${times(parent)}.`,
      };
    }
    case 4: {
      const ms = num(facts.waitDurationMs);
      const checks = ms == null ? null : Math.max(1, Math.round(ms / 1000));
      return {
        without:
          checks == null
            ? "Something would have to keep asking whether you had answered."
            : `Asking once a second would take ${plural(checks, "check")}.`,
        here:
          facts.wokeBy === "event"
            ? "No checks. Your answer woke the run."
            : "No checks. The wait ran out, and the ledger had your answer.",
      };
    }
    case 5: {
      const damage = num(facts.damageFromCancelled);
      if (damage == null || facts.clearedByCancel !== true) return null;
      return {
        without: "The haymaker would land on time, wanted or not.",
        here: `Cancelled in its sleep. ${damage} damage.`,
      };
    }
    case 6: {
      const all = intervals(facts.intervals);
      const quiet = all.find((i) => i.lane === "right");
      const busy = all.filter((i) => i.lane === "left");
      if (!quiet || busy.length === 0 || facts.quietLaneSkippedQueue == null) {
        return null;
      }
      const queued = busy.filter((i) => i.startedAt > quiet.startedAt).length;
      return {
        without: `In one line, the quiet head's punch would wait behind ${busy.length}.`,
        here: `It started with ${queued} of the busy head's still queued.`,
      };
    }
    case 7: {
      const taps = num(facts.tapsAccepted);
      const gaps = Array.isArray(facts.gaps)
        ? facts.gaps.filter((g): g is number => num(g) != null)
        : [];
      const starts = Array.isArray(facts.starts) ? facts.starts.length : null;
      if (taps == null || gaps.length === 0) return null;
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length / 1000;
      return {
        without: `${taps} jabs would hit the limit at once, and bounce.`,
        here: `One every ${mean.toFixed(1)}s.${starts === taps ? ` All ${taps} landed.` : ""}`,
      };
    }
    case 8: {
      const events = num(facts.eventsAccepted);
      const runs = num(facts.runCount);
      const last = num(facts.runCountValue) ?? num(facts.lastTapCount);
      if (events == null || runs == null) return null;
      return {
        without: `${plural(events, "tap")} would be ${plural(events, "run")}, all of them paid for.`,
        here: `${plural(runs, "run")}${last != null ? `, carrying tap ${last}` : ""}.`,
      };
    }
    case 9: {
      const total = num(facts.uniqueResults);
      const again = num(facts.jobsWithSecondAttempt);
      if (total == null || again == null) return null;
      return {
        without: `One miss, and all ${total} would be thrown again.`,
        here: `${again} thrown again. The other ${total - again} landed once.`,
      };
    }
    case 10: {
      const order = [...intervals(facts.intervals)].sort(
        (a, b) => a.startedAt - b.startedAt,
      );
      const place = order.findIndex((i) => i.jobId?.endsWith(":mike")) + 1;
      if (place === 0 || facts.expressJumped !== true) return null;
      return {
        without: `First come, first served: Mike would go in ${ordinal(order.length)}.`,
        here: `Mike went in ${ordinal(place)}. The one already in the ring stayed.`,
      };
    }
    case 11: {
      const events = num(facts.eventCount);
      const runs = num(facts.runCount);
      const writes = num(facts.writeCount);
      if (events == null || runs == null || writes == null) return null;
      return {
        without: `${plural(events, "punch", "punches")} would be ${plural(events, "delivery", "deliveries")} and ${plural(events, "write")}.`,
        here: `${plural(runs, "delivery", "deliveries")}, ${plural(writes, "write")}.`,
      };
    }
    case 12: {
      if (typeof facts.variant !== "string") return null;
      return {
        without: "The pep talk would be picked on a hunch.",
        here: `This run drew “${facts.variant}”, and its results are scored.`,
      };
    }
    default:
      return null;
  }
}
