/** Per-round dialogue from CHARACTER_ROSTER. Coach hints at the primitive. */

export type RoundLines = {
  taunt: string;
  coach: string;
  outcome: string;
  ref?: string;
};

export const ROUND_LINES: Record<number, RoundLines> = {
  1: {
    taunt: "They don't make 'em durable like me anymore.",
    coach: "Kid, that hit sticks. Watch the follow-through retry without a second punch.",
    outcome: "One hit. Two attempts. Same durable step.",
  },
  2: {
    taunt: "You've been permanently naughty.",
    coach: "Pick the illegal move. Fail fast — no retries, just the DQ.",
    outcome: "NonRetriableError. One attempt. OnFailure rang the bell.",
    ref: "Execution terminated.",
  },
  3: {
    taunt: "I'll circle back with my elves.",
    coach: "Delegate to the corner. His playbook flakes twice, then returns a tip.",
    outcome: "Invoke returned. Tip locked in for Flurry.",
  },
  4: {
    taunt: "I'm listening. Take your time.",
    coach: "Wait for the telegraph. Block or dodge — the tip from the coach is real.",
    outcome: "Wait woke on the matching event (or the ledger after a miss).",
  },
  5: {
    taunt: "Wake me up after the holidays.",
    coach: "He's sleeping on a six-second haymaker. Ring the alarm to cancel it.",
    outcome: "CancelOn killed the sleeping run. Zero damage from that one.",
  },
  6: {
    taunt: "It's my turn on the worker!",
    coach: "Two heads, one concurrency key each. Parallel across heads, serial within.",
    outcome: "Six jobs. No overlap in a lane. Cross-lane overlap observed.",
  },
  7: {
    taunt: "Same-day delivery. Eventually.",
    coach: "Mash jab. Every tap is accepted; starts land on the throttle.",
    outcome: "Accepted taps paced at about one start per second.",
  },
  8: {
    taunt: "WHY WON'T THEY TURN ON?!",
    coach: "Mash charge, then stop. Debounce waits for quiet before one release.",
    outcome: "Many taps, one run — the last charge counted.",
  },
  9: {
    taunt: "Some assembly required. In parallel.",
    coach: "Four clones fan out. One fails and retries on its own budget.",
    outcome: "Four runs. One second attempt. Four unique results.",
  },
  10: {
    taunt: "I paid for express shipping!",
    coach: "Pick standard or express. Priority reorders the queue under concurrency 1.",
    outcome: "Observed start order recorded — express jumps when chosen.",
  },
  11: {
    taunt: "Minimum order quantity: five.",
    coach: "Five punches, one batch. Cassidy won't wrap fewer.",
    outcome: "Five events, one run, one aggregate write.",
  },
  12: {
    taunt: "Your holiday spirit score is statistically insignificant.",
    coach: "Two pep talks. One experiment. Then the mystery move needs your approval.",
    outcome: "Scores sent. Variant recorded. Damage from the hug: zero.",
  },
};

export const COACH_DEFAULT = "Kid, watch your throughput.";
export const REF_MERCY = "Mercy pass. The Ref acts so the primitive still runs.";
export const AUTOPLAY_LABEL = "autoplay";
