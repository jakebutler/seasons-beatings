/**
 * The title screen's attract loop: a fixed programme, like the demo an
 * arcade cabinet plays while nobody is at the stick. Mike trades punches
 * with a rotation of opponents, one bout each, then it starts again.
 *
 * It is a pure function of time, so the hero shows the same thing for the
 * same clock on every machine, and it never reads a run: nothing here is a
 * result, a retry or a score. Only opponents whose rounds really are won
 * with punches are in the cast.
 */

/** File stems of the drawings the loop uses. Mike's hug pose is never one. */
export type AttractMikePose = "idle" | "punch" | "block" | "dodge";
export type AttractOpponentPose = "idle" | "attack" | "hit" | "defeated";

export const ATTRACT_MIKE_POSES: readonly AttractMikePose[] = [
  "idle",
  "punch",
  "block",
  "dodge",
];
export const ATTRACT_OPPONENT_POSES: readonly AttractOpponentPose[] = [
  "idle",
  "attack",
  "hit",
  "defeated",
];

/** Round order. Each has an `attack` drawing as well as hit and defeated. */
export const ATTRACT_CAST: readonly string[] = [
  "frank-n-checkpoint",
  "turbo-dasher",
  "mash-kraken",
  "batch-cassidy",
];

export type AttractBeatKind =
  /** The opponent walks on from the right. */
  | "enter"
  /** Both on their marks, bouncing. */
  | "ready"
  /** The opponent draws a glove back: the tell before a swing. */
  | "tell"
  /** The opponent swings; Mike ducks under it. */
  | "swing-dodge"
  /** The opponent swings; Mike takes it on the gloves. */
  | "swing-block"
  /** A breath between a swing and the counter. */
  | "recover"
  /** Mike's punch lands. */
  | "punch"
  /** Mike's last punch: the opponent goes down. */
  | "knockout"
  /** The opponent is on the canvas. */
  | "down"
  /** The fallen opponent blinks out, as arcade sprites do. */
  | "exit";

type Beat = {
  kind: AttractBeatKind;
  ms: number;
  mike: AttractMikePose;
  opponent: AttractOpponentPose;
};

const b = (
  kind: AttractBeatKind,
  ms: number,
  mike: AttractMikePose,
  opponent: AttractOpponentPose,
): Beat => ({ kind, ms, mike, opponent });

/**
 * One bout. `first` and `second` are how Mike answers the two swings; they
 * swap from one opponent to the next so the loop does not read as a tape.
 */
function bout(
  first: "swing-dodge" | "swing-block",
  second: "swing-dodge" | "swing-block",
): Beat[] {
  const answer = (k: "swing-dodge" | "swing-block"): AttractMikePose =>
    k === "swing-dodge" ? "dodge" : "block";
  return [
    b("enter", 600, "idle", "idle"),
    b("ready", 640, "idle", "idle"),
    b("tell", 220, "idle", "idle"),
    b(first, 520, answer(first), "attack"),
    b("recover", 200, "idle", "idle"),
    b("punch", 460, "punch", "hit"),
    b("ready", 420, "idle", "idle"),
    b("tell", 220, "idle", "idle"),
    b(second, 520, answer(second), "attack"),
    b("recover", 200, "idle", "idle"),
    b("punch", 440, "punch", "hit"),
    b("recover", 180, "idle", "idle"),
    b("knockout", 520, "punch", "defeated"),
    b("down", 1100, "idle", "defeated"),
    b("exit", 420, "idle", "defeated"),
  ];
}

const BOUTS: readonly Beat[][] = [
  bout("swing-dodge", "swing-block"),
  bout("swing-block", "swing-dodge"),
];

function boutFor(castIndex: number): Beat[] {
  return BOUTS[castIndex % BOUTS.length]!;
}

function boutMs(beats: readonly Beat[]): number {
  return beats.reduce((sum, beat) => sum + beat.ms, 0);
}

/** Length of one whole cycle through the cast, in milliseconds. */
export function attractCycleMs(cast: readonly string[] = ATTRACT_CAST): number {
  return cast.reduce((sum, _id, i) => sum + boutMs(boutFor(i)), 0);
}

export type AttractScene = {
  /** Which opponent is in the ring, and its position in the cast. */
  opponentId: string;
  castIndex: number;
  /** The beat within this opponent's bout. */
  beat: AttractBeatKind;
  beatIndex: number;
  /**
   * Unique within a cycle and stable for the whole beat: the component keys
   * its animated elements on it so each beat's motion starts from frame one.
   */
  key: string;
  mike: AttractMikePose;
  opponent: AttractOpponentPose;
  /** The hit flash, burst and stage shake: a punch of Mike's has landed. */
  impact: boolean;
  /** A spark on Mike's gloves: he has blocked a swing. */
  blocked: boolean;
  /** Milliseconds into the cycle at which this beat started. */
  startedAt: number;
  /** Milliseconds from `t` until the next beat begins. Always positive. */
  nextIn: number;
};

/**
 * The scene at `tMs` milliseconds into the loop. Time wraps at the cycle
 * length; negative and fractional times are accepted.
 */
export function attractSceneAt(
  tMs: number,
  cast: readonly string[] = ATTRACT_CAST,
): AttractScene {
  if (cast.length === 0) throw new Error("attract loop needs a cast");
  const cycle = attractCycleMs(cast);
  const safe = Number.isFinite(tMs) ? tMs : 0;
  const t = ((safe % cycle) + cycle) % cycle;

  let cursor = 0;
  for (let castIndex = 0; castIndex < cast.length; castIndex++) {
    const beats = boutFor(castIndex);
    for (let beatIndex = 0; beatIndex < beats.length; beatIndex++) {
      const beat = beats[beatIndex]!;
      const end = cursor + beat.ms;
      if (t < end) {
        return {
          opponentId: cast[castIndex]!,
          castIndex,
          beat: beat.kind,
          beatIndex,
          key: `${castIndex}:${beatIndex}`,
          mike: beat.mike,
          opponent: beat.opponent,
          impact: beat.kind === "punch" || beat.kind === "knockout",
          blocked: beat.kind === "swing-block",
          startedAt: cursor,
          nextIn: end - t,
        };
      }
      cursor = end;
    }
  }
  // Unreachable: t is always below the cycle length.
  throw new Error("attract loop: time fell off the end of the cycle");
}

/** Every scene of one cycle, in order. For tests and frame strips. */
export function attractScenes(
  cast: readonly string[] = ATTRACT_CAST,
): AttractScene[] {
  const out: AttractScene[] = [];
  const cycle = attractCycleMs(cast);
  for (let t = 0; t < cycle; ) {
    const scene = attractSceneAt(t, cast);
    out.push(scene);
    t += scene.nextIn;
  }
  return out;
}
