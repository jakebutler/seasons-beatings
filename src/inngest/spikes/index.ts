import { s1RetryAfter } from "./s1-retry-after";
import { s2ChildIllegal, s2ParentInvoke } from "./s2-invoke-failure";
import { s3OnCancelled, s3Sleeping } from "./s3-cancel-on";
import { s4WaitIfLiteral } from "./s4-wait-if-literal";
import { s5WaitRegistration } from "./s5-wait-registration";
import { s6Batched, s6Debounced } from "./s6-debounce-batch";
import { s7Keyed, s7Unkeyed } from "./s7-priority";
import { s8Experiment, s8ReactionScorer } from "./s8-experiment";
import { s9StepLatency, s9StepLatencyNoCheckpoint } from "./s9-step-latency";
import {
  s10Limit1Period1s,
  s10Limit1Period1sBurst1,
  s10Limit1Period1sBurst3,
  s10Limit2Period2s,
} from "./s10-throttle";

export const spikeFunctions = [
  s1RetryAfter,
  s2ChildIllegal,
  s2ParentInvoke,
  s3Sleeping,
  s3OnCancelled,
  s4WaitIfLiteral,
  s5WaitRegistration,
  s6Debounced,
  s6Batched,
  s7Keyed,
  s7Unkeyed,
  s8Experiment,
  s8ReactionScorer,
  s9StepLatency,
  s9StepLatencyNoCheckpoint,
  s10Limit1Period1s,
  s10Limit1Period1sBurst1,
  s10Limit1Period1sBurst3,
  s10Limit2Period2s,
];
