import { ROUND_TABLE } from "@/src/domain/rounds";
import { ROUND_FUNCTION_CARDS } from "@/src/inngest/config";
import { primitiveLabel } from "./evidenceCopy";
import {
  resolveSprite,
  variantSprite,
  type PoseEntry,
} from "./fightersManifest";
import { LESSONS } from "./lessons";
import { ROUND_LINES } from "./lines";

/**
 * The tale of the tape: everything the title screen says about one opponent.
 * Static copy and static config, joined by round number. Nothing here comes
 * from a run, and nothing here may give away how round 12 ends.
 */

/**
 * The drawing each opponent alternates with their idle stance when a card is
 * hovered or their dossier is open: an attack, a signature move, or the
 * round's own gag. File stems in `public/fighters/<id>/`.
 */
export const SIGNATURE_MOVES: Record<string, { stem: string; what: string }> = {
  "frank-n-checkpoint": { stem: "attack", what: "a straight right" },
  "cole-hardstop": { stem: "pound", what: "fists pounded together" },
  "don-delegato": { stem: "delegate", what: "his assistants throwing the jab" },
  "flurry-the-listener": { stem: "telegraph", what: "a slow wind-up" },
  "snooze-bruise": { stem: "asleep", what: "a nap" },
  "mutex-twins": { stem: "argue", what: "an argument over whose turn it is" },
  "turbo-dasher": { stem: "attack", what: "a rocket-assisted jab" },
  "mash-kraken": { stem: "attack", what: "a flurry of gloves" },
  "copycat-carl": { stem: "clones", what: "four copies of himself" },
  "king-queue": { stem: "decree", what: "a royal decree" },
  "batch-cassidy": { stem: "attack", what: "a piston punch" },
  santa: { stem: "scan", what: "a visor scan with his guard up" },
};

/** How the two frames are paced. Sleepers breathe; everyone else bounces. */
export type LoopTempo = "bounce" | "slow";

export type DossierLoop = {
  /** The idle stance, or null while the fighter has no art at all. */
  idle: PoseEntry | null;
  /** The second frame, or null when it is not drawn (the idle then bobs). */
  move: PoseEntry | null;
  tempo: LoopTempo;
};

export type Dossier = {
  round: number;
  fighterId: string;
  name: string;
  /** "Durable steps". */
  primitive: string;
  /** "step.run()". */
  api: string;
  /** The day's complaint, as the 12 Days of Workflows prints it. */
  door: string;
  taunt: string;
  definition: string;
  useFor: string[];
  inTheRing: string;
  tape: { stance: string; signature: string; edge: string; answer: string; catch?: string; bio: string };
  /** The config this round's function really runs with. */
  fn: { title: string; config: Record<string, unknown> } | null;
  loop: DossierLoop;
};

export type DossierSprites = (fighterId: string) => DossierLoop;

const TEMPO: Record<string, LoopTempo> = { "snooze-bruise": "slow" };

export const manifestLoop: DossierSprites = (fighterId) => ({
  idle: resolveSprite(fighterId, "idle"),
  move: variantSprite(fighterId, SIGNATURE_MOVES[fighterId]?.stem),
  tempo: TEMPO[fighterId] ?? "bounce",
});

export function buildDossiers(sprites: DossierSprites = manifestLoop): Dossier[] {
  return [...ROUND_TABLE]
    .sort((a, b) => a.n - b.n)
    .map((row) => {
      const lesson = LESSONS[row.n];
      const lines = ROUND_LINES[row.n];
      if (!lesson || !lines) {
        throw new Error(`round ${row.n} has no lesson or no lines`);
      }
      const card = ROUND_FUNCTION_CARDS[row.n];
      return {
        round: row.n,
        fighterId: row.opponentId,
        name: row.opponentName,
        primitive: primitiveLabel(row.n),
        api: lesson.api,
        door: lesson.door,
        taunt: lines.taunt,
        definition: lesson.definition,
        useFor: [...lesson.useFor],
        inTheRing: lesson.inTheRing,
        tape: { ...lesson.tape },
        fn: card
          ? { title: card.title, config: card.config }
          : null,
        loop: sprites(row.opponentId),
      };
    });
}

/** Index of the neighbour `step` places along, wrapping at both ends. */
export function wrapIndex(index: number, step: number, length: number): number {
  if (length <= 0) return 0;
  return (((index + step) % length) + length) % length;
}

/** "03" for round 3: the two-digit round number used on the cards. */
export function roundLabel(round: number): string {
  return String(round).padStart(2, "0");
}
