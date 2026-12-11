/** Every sprite drawn by code. Fighters are in round order after Mike. */
import { ART_REVISED, type FighterArt } from "./lib/kit";
import type { Sprite } from "./lib/sprite";
import { batchCassidy } from "./fighters/batch-cassidy";
import { coleHardstop } from "./fighters/cole-hardstop";
import { copycatCarl } from "./fighters/copycat-carl";
import { donDelegato } from "./fighters/don-delegato";
import { flurryTheListener } from "./fighters/flurry-the-listener";
import { frankNCheckpoint } from "./fighters/frank-n-checkpoint";
import { kingQueue } from "./fighters/king-queue";
import { mashKraken } from "./fighters/mash-kraken";
import { mikeRetry } from "./fighters/mike-retry";
import { mutexTwins } from "./fighters/mutex-twins";
import { santa } from "./fighters/santa";
import { snoozeBruise } from "./fighters/snooze-bruise";
import { turboDasher } from "./fighters/turbo-dasher";
import { hugEmbrace, hugMutual, hugOpen } from "./hug";
import { coachPortrait, refPortrait } from "./support";

/** The twelve opponents in round order. */
export const OPPONENTS: FighterArt[] = [
  frankNCheckpoint,
  coleHardstop,
  donDelegato,
  flurryTheListener,
  snoozeBruise,
  mutexTwins,
  turboDasher,
  mashKraken,
  copycatCarl,
  kingQueue,
  batchCassidy,
  santa,
];

export const FIGHTERS: FighterArt[] = [mikeRetry, ...OPPONENTS];

/** Non-fighter art: portraits and hug frames. */
export type ExtraArt = {
  /** Path under art/raw without the extension, e.g. "hug/open". */
  path: string;
  method: string;
  source: string;
  /** The day it was last redrawn, when that is later than ART_DATE. */
  date?: string;
  /** Colour budget; hug frames hold two characters, so they get double. */
  budget?: number;
  draw: () => Sprite;
};

const PORTRAIT_METHOD =
  "Procedural pixel drawing: a 40px bust in the fighters' materials and light, with hand-placed pixels for the face.";
const HUG_METHOD =
  "Procedural pixel drawing: Mike and S.A.N.T.A. drawn as separate layers with their own helpers, then composited in depth order.";

export const EXTRAS: ExtraArt[] = [
  { path: "coach-orch/portrait", method: PORTRAIT_METHOD, source: "art/src/support.ts", date: ART_REVISED, budget: 32, draw: coachPortrait },
  { path: "ref-scheduler/portrait", method: PORTRAIT_METHOD, source: "art/src/support.ts", date: ART_REVISED, budget: 32, draw: refPortrait },
  { path: "hug/open", method: HUG_METHOD, source: "art/src/hug.ts", date: ART_REVISED, budget: 64, draw: hugOpen },
  { path: "hug/embrace", method: HUG_METHOD, source: "art/src/hug.ts", date: ART_REVISED, budget: 64, draw: hugEmbrace },
  { path: "hug/mutual", method: HUG_METHOD, source: "art/src/hug.ts", date: ART_REVISED, budget: 64, draw: hugMutual },
];
