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
    coach: "Kid, the wind-up is saved the second it lands. If the rest falls apart, just throw the rest.",
    outcome: "The follow-through went again. The wind-up didn't have to. One hit on Frank.",
  },
  2: {
    taunt: "You've been permanently naughty.",
    coach: "Pick your punch. Cole banned both, so don't keep swinging. One try, then we clean up.",
    outcome: "One attempt, three saved. You can't win that one, so you lost it fast.",
    ref: "That will never be legal. No more attempts.",
  },
  3: {
    taunt: "I'll circle back with my elves.",
    coach: "Don't chase him yourself, kid. You've got four tries. I've got eleven.",
    outcome: "Four lost messages, and we still got an answer. You asked once. Remember that tip for Flurry.",
  },
  4: {
    taunt: "I'm listening. Take your time.",
    coach: "No rush. The whole workflow is stopped until you say something. Block or dodge, like the tip said.",
    outcome: "Nobody kept checking. The run slept till your answer came in.",
    ref: "Wrong guess. Reset, and go again.",
  },
  5: {
    taunt: "Wake me up after the holidays.",
    coach: "That haymaker is booked for six seconds from now. Ring the alarm and it never happens.",
    outcome: "Cancelled in its sleep. That punch did no damage at all.",
    ref: "Called off. That punch never happened.",
  },
  6: {
    taunt: "It's my turn on the worker!",
    coach: "Five for the greedy one, one for the quiet one. Separate lines, so nobody waits on the other.",
    outcome: "The quiet head never waited behind the greedy one. One at a time, each.",
  },
  7: {
    taunt: "Same-day delivery. Eventually.",
    coach: "Mash it! He only takes one a second, so the rest line up. Nothing gets dropped.",
    outcome: "Every jab landed, one a second. Not one bounced.",
  },
  8: {
    taunt: "WHY WON'T THEY TURN ON?!",
    coach: "Mash it, then hands off! Nothing fires till you've been quiet for two seconds.",
    outcome: "All that tapping, one release. Only the last tap counted.",
  },
  9: {
    taunt: "Some assembly required. In parallel.",
    coach: "Four of him, so four punches. If one misses, only that one goes again.",
    outcome: "One missed and went again. The other three never knew about it.",
  },
  10: {
    taunt: "Take a number. My court got here first.",
    coach: "Three of his court beat you to the line. Express gets you past them, but nobody comes out of the ring early.",
    outcome: "Last to join, first of the line to go in. Nobody got pulled out of the ring.",
  },
  11: {
    taunt: "Minimum order quantity: five.",
    coach: "Cassidy charges by the delivery, kid. Five punches, one box. Short orders come back.",
    outcome: "The whole order in one delivery. One write, not five.",
  },
  12: {
    taunt: "Your holiday spirit score is statistically insignificant.",
    coach: "I've got two pep talks and no idea which works. We'll try one and score it.",
    outcome: "Scores sent. Variant recorded. Damage from the hug: zero.",
  },
};

export const COACH_DEFAULT = "Kid, watch your throughput.";
export const REF_MERCY = "Mercy pass. The Ref acts so the primitive still runs.";
export const AUTOPLAY_LABEL = "autoplay";
