import { ROUND_TABLE } from "@/src/domain/rounds";
import { primitiveLabel } from "./evidenceCopy";
import { resolveSprite, type PoseEntry } from "./fightersManifest";

/**
 * "Tonight's card": the fixed programme of twelve opponents shown on the
 * title screen. This is static metadata from the round table, never run data.
 */
export type FightCardEntry = {
  round: number;
  fighterId: string;
  name: string;
  primitive: string;
  /** Idle sprite, or null while that fighter's art is missing. */
  sprite: PoseEntry | null;
};

export type SpriteResolver = (fighterId: string) => PoseEntry | null;

const manifestIdle: SpriteResolver = (fighterId) => {
  const entry = resolveSprite(fighterId, "idle");
  return entry ?? null;
};

export function buildFightCard(
  resolve: SpriteResolver = manifestIdle,
): FightCardEntry[] {
  return [...ROUND_TABLE]
    .sort((a, b) => a.n - b.n)
    .map((row) => ({
      round: row.n,
      fighterId: row.opponentId,
      name: row.opponentName,
      primitive: primitiveLabel(row.n),
      sprite: resolve(row.opponentId),
    }));
}

/**
 * Where a sprite cell sits on a stage, in logical (sprite) pixels: the cell's
 * anchor lands on `floorY`, measured from the top of a stage `stageHeight`
 * tall. Returns offsets for `margin-left` (from the anchor's x position) and
 * `bottom`, both to be multiplied by the pixel scale.
 */
export function anchorPlacement(
  sprite: Pick<PoseEntry, "cell" | "anchor">,
  floorY: number,
  stageHeight: number,
): { marginLeft: number; bottom: number } {
  return {
    marginLeft: -sprite.anchor.x,
    bottom: stageHeight - floorY - (sprite.cell - sprite.anchor.y),
  };
}
