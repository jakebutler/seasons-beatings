/** Per-round dialogue from CHARACTER_ROSTER. Coach hints at the primitive. */

export type RoundLines = {
  taunt: string;
  coach: string;
  outcome: string;
  ref?: string;
};

export const ROUND_LINES: Record<number, RoundLines> = {
  1: {
    taunt: "Go on, hit me again. From the top.",
    coach: "Kid, save the wind-up. Only the follow-through retries.",
    outcome: "One hit. Two attempts. Same durable step.",
  },
  2: {
    taunt: "You've been permanently naughty.",
    coach: "Pick your punch. Cole banned both. One attempt, then cleanup.",
    outcome: "One attempt. The move is thrown out. The fight goes on.",
    ref: "Execution terminated.",
  },
  3: {
    taunt: "I'll circle back with my elves.",
    coach: "Ask the corner. Don's office loses the message twice.",
    outcome: "Invoke returned. Tip locked in for Flurry.",
  },
  4: {
    taunt: "I'm listening. Take your time.",
    coach: "Wait for the telegraph. Block or dodge as the tip said.",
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
    coach: "Mash jab. Every tap lines up and starts at the throttle pace.",
    outcome: "Accepted taps paced at about one start per second.",
  },
  8: {
    taunt: "WHY WON'T THEY TURN ON?!",
    coach: "Mash charge, then stop. Debounce waits for quiet before one release.",
    outcome: "Many taps, one run. The last charge counted.",
  },
  9: {
    taunt: "Some assembly required. In parallel.",
    coach: "Split the punch. One run retries on its own budget.",
    outcome: "Four runs. One second attempt. Four unique results.",
  },
  10: {
    taunt: "Take a number. My court got here first.",
    coach: "Pick standard or express. Express cuts the line. It can't pull anyone out of the ring.",
    outcome: "The receipt shows the order they started.",
  },
  11: {
    taunt: "Minimum order quantity: five.",
    coach: "Five punches, one batch. Cassidy sends short orders back.",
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
