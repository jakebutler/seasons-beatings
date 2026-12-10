/** Every fighter drawn by code, in round order after Mike. */
import type { FighterArt } from "./lib/kit";
import { frankNCheckpoint } from "./fighters/frank-n-checkpoint";
import { mikeRetry } from "./fighters/mike-retry";
import { santa } from "./fighters/santa";

export const FIGHTERS: FighterArt[] = [mikeRetry, frankNCheckpoint, santa];
