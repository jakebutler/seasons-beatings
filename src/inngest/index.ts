import { holidayPunch } from "./holiday-punch";
import { throwIllegalMove } from "./rounds/02-hardstop";
import { coachCorner } from "./rounds/03-delegato";
import {
  onHaymakerCancelled,
  snoozeHaymaker,
} from "./rounds/05-snooze";
import { twinPunch } from "./rounds/06-twins";
import { throttledJab } from "./rounds/07-dasher";
import { releaseCharge } from "./rounds/08-kraken";
import { clonePunch } from "./rounds/09-carl";
import { ringEntrance } from "./rounds/10-queue";
import { wrapCombo } from "./rounds/11-cassidy";
import { scoreReaction } from "./rounds/12-santa";

export const functions = [
  holidayPunch,
  throwIllegalMove,
  coachCorner,
  snoozeHaymaker,
  onHaymakerCancelled,
  twinPunch,
  throttledJab,
  releaseCharge,
  clonePunch,
  ringEntrance,
  wrapCombo,
  scoreReaction,
];
