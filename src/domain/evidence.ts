/** Pure evidence checks. Used when closing rounds; never mark observed without passing. */

export type JobInterval = {
  lane: string;
  startedAt: number;
  endedAt: number;
  jobId: string;
};

/** True when no two intervals in the same lane overlap. */
export function noOverlapWithinLane(jobs: JobInterval[]): boolean {
  const byLane = new Map<string, JobInterval[]>();
  for (const job of jobs) {
    const list = byLane.get(job.lane) ?? [];
    list.push(job);
    byLane.set(job.lane, list);
  }
  for (const list of byLane.values()) {
    const sorted = [...list].sort((a, b) => a.startedAt - b.startedAt);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      if (cur.startedAt < prev.endedAt) {
        return false;
      }
    }
  }
  return true;
}

/** True when at least one pair of jobs in different lanes overlap in time. */
export function someCrossLaneOverlap(jobs: JobInterval[]): boolean {
  for (let i = 0; i < jobs.length; i++) {
    for (let j = i + 1; j < jobs.length; j++) {
      const a = jobs[i]!;
      const b = jobs[j]!;
      if (a.lane === b.lane) continue;
      if (a.startedAt < b.endedAt && b.startedAt < a.endedAt) {
        return true;
      }
    }
  }
  return false;
}

export type StartOrderEntry = { jobId: string; startedAt: number; express?: boolean };

/**
 * Returns the observed start order (job ids ascending by startedAt).
 * Does not assert correctness — rounds report what happened.
 */
export function observedStartOrder(entries: StartOrderEntry[]): string[] {
  return [...entries]
    .sort((a, b) => a.startedAt - b.startedAt || a.jobId.localeCompare(b.jobId))
    .map((e) => e.jobId);
}

/** True when an express job started before every queued standard job that was already waiting. */
export function expressBeatQueuedStandards(
  entries: StartOrderEntry[],
  blockerJobId: string,
): boolean {
  const sorted = [...entries].sort((a, b) => a.startedAt - b.startedAt);
  const blockerIdx = sorted.findIndex((e) => e.jobId === blockerJobId);
  if (blockerIdx < 0) return false;
  const afterBlocker = sorted.slice(blockerIdx + 1);
  const express = afterBlocker.find((e) => e.express);
  if (!express) return false;
  const standardsQueued = afterBlocker.filter(
    (e) => !e.express && e.jobId !== express.jobId,
  );
  // Express wins if it starts before all remaining standards.
  return standardsQueued.every((s) => express.startedAt <= s.startedAt);
}

/** Batch evidence: exactly one aggregate write for N events. */
export function oneWritePerBatch(args: {
  eventCount: number;
  writeCount: number;
  expectedSize: number;
}): boolean {
  return (
    args.eventCount === args.expectedSize &&
    args.writeCount === 1 &&
    args.eventCount > 0
  );
}

export type Round1Facts = {
  windUpExecutions: number;
  followThroughAttempts: number;
  hits: number;
};

export function round1Observed(facts: Round1Facts): boolean {
  return (
    facts.windUpExecutions === 1 &&
    facts.followThroughAttempts >= 2 &&
    facts.hits === 1
  );
}

export type Round2Facts = {
  childAttempts: number;
  onFailureRan: boolean;
  childRunId?: string;
};

export function round2Observed(facts: Round2Facts): boolean {
  return (
    facts.childAttempts === 1 &&
    facts.onFailureRan === true &&
    typeof facts.childRunId === "string" &&
    facts.childRunId.length > 0
  );
}

export type Round3Facts = {
  childAttempts: number;
  /** What one of the parent's own steps would have been allowed. */
  parentAttemptsAllowed?: number;
  parentInvokeCount: number;
  childRunId?: string;
  tip?: string;
};

/**
 * The corner really needed its own budget: it made more attempts than the
 * parent would have had, and the parent still asked only once.
 */
export function round3Observed(facts: Round3Facts): boolean {
  return (
    facts.childAttempts > (facts.parentAttemptsAllowed ?? 2) &&
    facts.parentInvokeCount === 1 &&
    typeof facts.childRunId === "string" &&
    facts.childRunId.length > 0 &&
    (facts.tip === "block" || facts.tip === "dodge")
  );
}

export type Round4Facts = {
  promptId: string;
  timedOut: boolean;
  /** How the wait resolved: matching event vs ledger read after timeout. */
  wokeBy?: "event" | "ledger";
  matchedEventId?: string;
  waitDurationMs?: number;
  correct?: boolean;
};

export function round4Observed(facts: Round4Facts): boolean {
  if (facts.timedOut) return false;
  if (facts.correct !== true) return false;
  if (!facts.promptId || facts.promptId.length === 0) return false;
  if (facts.wokeBy === "event") {
    return (
      typeof facts.matchedEventId === "string" &&
      facts.matchedEventId.length > 0
    );
  }
  if (facts.wokeBy === "ledger") {
    // Ledger recovery: answer found after timeout; no matched event id.
    return true;
  }
  return false;
}

export type Round5Facts = {
  cancelledRunId?: string;
  damageFromCancelled: number;
  /** Haymaker damage across attempts (should be 0 or 1). */
  damageApplied: number;
  clearedByCancel: boolean;
};

export function round5Observed(facts: Round5Facts): boolean {
  return (
    typeof facts.cancelledRunId === "string" &&
    facts.cancelledRunId.length > 0 &&
    facts.damageFromCancelled === 0 &&
    facts.clearedByCancel === true &&
    facts.damageApplied <= 1
  );
}

/**
 * True when the quiet lane's only job started while the busy lane still had
 * jobs waiting: the noisy neighbour did not hold it up.
 */
export function quietLaneSkippedQueue(
  jobs: JobInterval[],
  busyLane: string,
  quietLane: string,
): boolean {
  const quiet = jobs.filter((j) => j.lane === quietLane);
  const busy = jobs.filter((j) => j.lane === busyLane);
  if (quiet.length === 0 || busy.length < 2) return false;
  const lastBusyStart = Math.max(...busy.map((j) => j.startedAt));
  return quiet.every((j) => j.startedAt < lastBusyStart);
}

export type Round6Facts = {
  jobCount: number;
  noOverlapWithinLane: boolean;
  someCrossLaneOverlap: boolean;
  /** One noisy lane, one quiet lane. Absent on runs with even lanes. */
  quietLaneSkippedQueue?: boolean;
};

export function round6Observed(facts: Round6Facts): boolean {
  return (
    facts.jobCount === 6 &&
    facts.noOverlapWithinLane === true &&
    (facts.quietLaneSkippedQueue ?? facts.someCrossLaneOverlap) === true
  );
}

export type Round9Facts = {
  runIds: string[];
  jobsWithSecondAttempt: number;
  uniqueResults: number;
};

export function round9Observed(facts: Round9Facts): boolean {
  const distinctRuns = new Set(facts.runIds.filter((id) => id.length > 0));
  return (
    distinctRuns.size === 4 &&
    facts.jobsWithSecondAttempt === 1 &&
    facts.uniqueResults === 4
  );
}

export type Round10Facts = {
  startOrder: string[];
  expressChosen: boolean;
  expressJumped: boolean;
  jobCount: number;
};

export function round10Observed(facts: Round10Facts): boolean {
  // Priority is only proved when somebody used it: a real start order for all
  // five runs (blocker, three courtiers, Mike) with the express run first out
  // of the queue. A standard entrance shows the wait and proves nothing.
  return (
    facts.jobCount === 5 &&
    facts.startOrder.length === 5 &&
    new Set(facts.startOrder).size === 5 &&
    facts.expressChosen === true &&
    facts.expressJumped === true
  );
}

/**
 * True when consecutive starts are spread (not simultaneous).
 * Default min gap is half a second — below throttle's ~1s but above clock skew.
 */
export function startsAreSpread(
  starts: number[],
  minGapMs = 500,
): boolean {
  if (starts.length < 2) return false;
  const sorted = [...starts].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]! - sorted[i - 1]! < minGapMs) {
      return false;
    }
  }
  return true;
}

/** Gaps between sorted starts (ms). Empty when fewer than two starts. */
export function measuredGaps(starts: number[]): number[] {
  const sorted = [...starts].sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    gaps.push(sorted[i]! - sorted[i - 1]!);
  }
  return gaps;
}

export type Round7Facts = {
  /** Discriminator for future platform-clock measurements; currently app only. */
  clock: "app" | "inngest";
  tapsAccepted: number;
  starts: number[];
  gaps: number[];
  startsSpread: boolean;
};

export function round7Observed(facts: Round7Facts): boolean {
  return (
    facts.clock === "app" &&
    facts.tapsAccepted >= 1 &&
    facts.starts.length === facts.tapsAccepted &&
    facts.startsSpread === true &&
    startsAreSpread(facts.starts, 500)
  );
}

export type Round8Facts = {
  eventsAccepted: number;
  runCount: number;
  runCountValue: number;
  lastTapCount: number;
};

export function round8Observed(facts: Round8Facts): boolean {
  return (
    facts.eventsAccepted >= 2 &&
    facts.runCount === 1 &&
    facts.runCountValue === facts.lastTapCount &&
    facts.lastTapCount === facts.eventsAccepted
  );
}

export type Round11Facts = {
  eventCount: number;
  runCount: number;
  writeCount: number;
  expectedSize: number;
};

export function round11Observed(facts: Round11Facts): boolean {
  return (
    facts.runCount === 1 &&
    oneWritePerBatch({
      eventCount: facts.eventCount,
      writeCount: facts.writeCount,
      expectedSize: facts.expectedSize,
    })
  );
}

export type ScoreFact = { name: string; value: unknown };

export type Round12Facts = {
  experimentName: string;
  variant: string;
  scores: ScoreFact[];
};

export function round12Observed(facts: Round12Facts): boolean {
  const hasImmediate = facts.scores.some(
    (s) => s.name === "cleared-without-mercy" && typeof s.value === "boolean",
  );
  return (
    facts.experimentName === "coach-pep-talk" &&
    (facts.variant === "classic" || facts.variant === "warm") &&
    hasImmediate
  );
}
