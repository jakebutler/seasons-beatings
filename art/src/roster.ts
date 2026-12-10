/** Every sprite drawn by code. Fighters are in round order after Mike. */
import type { FighterArt } from "./lib/kit";
import type { Sprite } from "./lib/sprite";
import { frankNCheckpoint } from "./fighters/frank-n-checkpoint";
import { mikeRetry } from "./fighters/mike-retry";
import { santa } from "./fighters/santa";

export const FIGHTERS: FighterArt[] = [mikeRetry, frankNCheckpoint, santa];

/** Non-fighter art: portraits, hug frames, title key art. */
export type ExtraArt = {
  /** Path under art/raw without the extension, e.g. "hug/open". */
  path: string;
  method: string;
  source: string;
  budget?: number;
  draw: () => Sprite;
};

export const EXTRAS: ExtraArt[] = [];
