import { holidayPunch } from "./holiday-punch";
import { throwIllegalMove } from "./rounds/02-hardstop";
import { coachCorner } from "./rounds/03-delegato";
import {
  onHaymakerCancelled,
  snoozeHaymaker,
} from "./rounds/05-snooze";
import { twinPunch } from "./rounds/06-twins";
import { clonePunch } from "./rounds/09-carl";
import { ringEntrance } from "./rounds/10-queue";

export const functions = [
  holidayPunch,
  throwIllegalMove,
  coachCorner,
  snoozeHaymaker,
  onHaymakerCancelled,
  twinPunch,
  clonePunch,
  ringEntrance,
];
