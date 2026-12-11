/** Static round table. Behaviour lives in Inngest round modules; this is metadata only. */

export type PrimitiveName =
  | "durable-steps"
  | "fail-fast"
  | "invoke"
  | "wait-for-event"
  | "sleep-cancel"
  | "concurrency"
  | "throttle"
  | "debounce"
  | "fan-out"
  | "priority"
  | "batch"
  | "agent-evals";

export type RoundDef = {
  n: number;
  opponentId: string;
  opponentName: string;
  primitive: PrimitiveName;
  /** Max accepted inputs for mash windows; prompts use 1. */
  inputCap: number;
  /** Idle wait for prompts / windows, in seconds. */
  idleTimeoutSec: number;
};

export const ROUND_TABLE: readonly RoundDef[] = [
  {
    n: 1,
    opponentId: "frank-n-checkpoint",
    opponentName: "Frank N. Checkpoint",
    primitive: "durable-steps",
    inputCap: 0,
    idleTimeoutSec: 90,
  },
  {
    n: 2,
    opponentId: "cole-hardstop",
    opponentName: "Cole Hardstop",
    primitive: "fail-fast",
    inputCap: 1,
    idleTimeoutSec: 90,
  },
  {
    n: 3,
    opponentId: "don-delegato",
    opponentName: "Don Delegato",
    primitive: "invoke",
    inputCap: 0,
    idleTimeoutSec: 90,
  },
  {
    n: 4,
    opponentId: "flurry-the-listener",
    opponentName: "Flurry the Listener",
    primitive: "wait-for-event",
    inputCap: 1,
    idleTimeoutSec: 90,
  },
  {
    n: 5,
    opponentId: "snooze-bruise",
    opponentName: "Snooze Bruise",
    primitive: "sleep-cancel",
    inputCap: 1,
    idleTimeoutSec: 90,
  },
  {
    n: 6,
    opponentId: "mutex-twins",
    opponentName: "Mutex Twins",
    primitive: "concurrency",
    inputCap: 0,
    idleTimeoutSec: 90,
  },
  {
    n: 7,
    opponentId: "turbo-dasher",
    opponentName: "Turbo Dasher",
    primitive: "throttle",
    inputCap: 6,
    idleTimeoutSec: 90,
  },
  {
    n: 8,
    opponentId: "mash-kraken",
    opponentName: "Mash Kraken",
    primitive: "debounce",
    inputCap: 12,
    idleTimeoutSec: 90,
  },
  {
    n: 9,
    opponentId: "copycat-carl",
    opponentName: "Copycat Carl",
    primitive: "fan-out",
    inputCap: 0,
    idleTimeoutSec: 90,
  },
  {
    n: 10,
    opponentId: "king-queue",
    opponentName: "King Queue",
    primitive: "priority",
    inputCap: 1,
    idleTimeoutSec: 90,
  },
  {
    n: 11,
    opponentId: "batch-cassidy",
    opponentName: "Batch Cassidy",
    primitive: "batch",
    inputCap: 5,
    idleTimeoutSec: 90,
  },
  {
    n: 12,
    opponentId: "santa",
    opponentName: "S.A.N.T.A.",
    primitive: "agent-evals",
    inputCap: 2,
    idleTimeoutSec: 90,
  },
] as const;

export function roundDef(n: number): RoundDef {
  const row = ROUND_TABLE.find((r) => r.n === n);
  if (!row) {
    throw new Error(`Unknown round ${n}`);
  }
  return row;
}

export function roundKey(campaignId: string, round: number, attempt: number): string {
  return `${campaignId}:r${round}:a${attempt}`;
}

/** Rules versions from before a round could be replayed to repair missing evidence. */
const RULES_BEFORE_EVIDENCE_REPLAY = new Set(["m0", "m1a", "m1b", "m1c", "m3-bell"]);

/**
 * Whether a round that finished without observing its primitive is replayed.
 * A campaign started under older rules keeps the older outcome, and so does a
 * run whose stored step result carries no rules version: a run that was in
 * flight across the deploy must take the same branch it took the first time.
 */
export function replaysUnobservedRound(rulesVersion: unknown): boolean {
  return (
    typeof rulesVersion === "string" &&
    !RULES_BEFORE_EVIDENCE_REPLAY.has(rulesVersion)
  );
}

/** Read the immutable event's replay attempt, never the campaign's live attempt. */
export function attemptFromRoundKey(key: string): number {
  const match = /^.+:r([1-9]\d*):a([1-9]\d*)$/.exec(key);
  const round = Number(match?.[1]);
  const attempt = Number(match?.[2]);
  if (!match || !Number.isSafeInteger(attempt) || round > 12) {
    throw new Error(`Invalid round key: ${key}`);
  }
  return attempt;
}

export function promptIdFor(
  campaignId: string,
  round: number,
  attempt: number,
): string {
  return `${campaignId}:r${round}:a${attempt}`;
}
