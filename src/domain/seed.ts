import type { CoachTip } from "./roundState";

/**
 * Tiny deterministic hash so seeded choices stay stable across replays
 * without pulling a crypto dependency into domain code.
 */
export function hashSeed(...parts: Array<string | number>): number {
  const s = parts.join(":");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Flurry's telegraph for round 4. Independent of the coach tip. */
export function flurryTelegraph(
  seed: string,
  round: number,
  attempt: number,
): "high" | "low" {
  return hashSeed(seed, round, attempt, "telegraph") % 2 === 0 ? "high" : "low";
}

/** Coach tip returned by round 3 and judged in round 4. */
export function coachTip(seed: string, round: number, attempt: number): CoachTip {
  // Tip is chosen when round 3 runs (round=3). Round 4 reuses the stored tip;
  // this helper is for generating it and for tests.
  return hashSeed(seed, round, attempt, "tip") % 2 === 0 ? "block" : "dodge";
}

/** Which of four clones fails once in round 9 (1–4). Ready for M1b. */
export function failingClone(
  seed: string,
  round: number,
  attempt: number,
): 1 | 2 | 3 | 4 {
  return ((hashSeed(seed, round, attempt, "clone") % 4) + 1) as 1 | 2 | 3 | 4;
}
