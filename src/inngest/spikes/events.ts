import { eventType, staticSchema } from "inngest";

export const s1Requested = eventType("spike/s1.requested", {
  schema: staticSchema<{ trialId: string }>(),
});

export const s2Requested = eventType("spike/s2.requested", {
  schema: staticSchema<{ trialId: string }>(),
});

export const s2ChildRequested = eventType("spike/s2.child", {
  schema: staticSchema<{ trialId: string }>(),
});

export const s3Requested = eventType("spike/s3.requested", {
  schema: staticSchema<{ trialId: string; windupId: string }>(),
});

export const s3Cancel = eventType("spike/s3.cancel", {
  schema: staticSchema<{ trialId: string; windupId: string }>(),
});

export const s4Requested = eventType("spike/s4.requested", {
  schema: staticSchema<{ trialId: string; promptId: string }>(),
});

export const s4Answered = eventType("spike/s4.answered", {
  schema: staticSchema<{ trialId: string; promptId: string; choice: string }>(),
});

export const s5Requested = eventType("spike/s5.requested", {
  schema: staticSchema<{ trialId: string }>(),
});

export const s5Answered = eventType("spike/s5.answered", {
  schema: staticSchema<{ trialId: string; sentAt: number }>(),
});

export const s6DebounceRequested = eventType("spike/s6.debounce", {
  schema: staticSchema<{ trialId: string; key: string; n: number }>(),
});

export const s6BatchRequested = eventType("spike/s6.batch", {
  schema: staticSchema<{ trialId: string; key: string; n: number }>(),
});

export const s7Requested = eventType("spike/s7.requested", {
  schema: staticSchema<{
    trialId: string;
    lane: string;
    mode: "keyed" | "unkeyed";
    role: "blocker" | "standard" | "express";
    seq: number;
  }>(),
});

export const s8Requested = eventType("spike/s8.requested", {
  schema: staticSchema<{ trialId: string }>(),
});

export const s8Reacted = eventType("spike/s8.reacted", {
  schema: staticSchema<{ trialId: string; loved: boolean }>(),
});

export const s9Requested = eventType("spike/s9.requested", {
  schema: staticSchema<{ trialId: string; mode: "checkpoint" | "plain" }>(),
});

export const s10Requested = eventType("spike/s10.requested", {
  schema: staticSchema<{
    trialId: string;
    config: string;
    seq: number;
  }>(),
});
