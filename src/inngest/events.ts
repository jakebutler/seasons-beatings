import { eventType, invoke, staticSchema } from "inngest";

export const punchRequested = eventType("game/punch.requested", {
  schema: staticSchema<{ campaignId: string }>(),
});

/** Invoke-only triggers for child functions (course Day 3 pattern). */
export const invokeIllegalMove = invoke(
  staticSchema<{
    campaignId: string;
    round: number;
    attempt: number;
    choice: string;
  }>(),
);

export const invokeCoachCorner = invoke(
  staticSchema<{
    campaignId: string;
    round: number;
    attempt: number;
    seed: string;
    /** Scripted failures before the corner answers. Absent on older runs (2). */
    failures?: number;
  }>(),
);

export const promptAnswered = eventType("game/prompt.answered", {
  schema: staticSchema<{
    campaignId: string;
    promptId: string;
    choice: string;
  }>(),
});

/** The player rang the bell that starts a round. */
export const bellRung = eventType("game/bell.rung", {
  schema: staticSchema<{ campaignId: string; bellId: string }>(),
});

export const roundResolved = eventType("game/round.resolved", {
  schema: staticSchema<{ campaignId: string; roundKey: string }>(),
});

export const windupRequested = eventType("game/windup.requested", {
  schema: staticSchema<{
    campaignId: string;
    windupId: string;
    /** When the haymaker lands (epoch ms). Absent on older runs. */
    landsAt?: number;
  }>(),
});

export const windupCancelled = eventType("game/windup.cancelled", {
  schema: staticSchema<{ campaignId: string; windupId: string }>(),
});

export const twinPunchRequested = eventType("game/twin.punch.requested", {
  schema: staticSchema<{
    campaignId: string;
    roundKey: string;
    jobId: string;
    lane: string;
    /** `${campaignId}:${lane}` — server-assigned so players do not share lanes. */
    concurrencyKey: string;
  }>(),
});

export const jabThrown = eventType("game/jab.thrown", {
  schema: staticSchema<{
    campaignId: string;
    roundKey: string;
    jobId: string;
  }>(),
});

export const chargeRequested = eventType("game/charge.requested", {
  schema: staticSchema<{
    campaignId: string;
    roundKey: string;
    count: number;
  }>(),
});

export const cloneRequested = eventType("game/clone.requested", {
  schema: staticSchema<{
    campaignId: string;
    roundKey: string;
    jobId: string;
    cloneNo: number;
  }>(),
});

export const queueEntryRequested = eventType("game/queue.entry.requested", {
  schema: staticSchema<{
    campaignId: string;
    roundKey: string;
    jobId: string;
    express: boolean;
    /** Server-assigned priority for `priority: { run }` (not client-supplied). */
    priority: number;
    role: "blocker" | "courtier" | "mike";
  }>(),
});

export const comboPunch = eventType("game/combo.punch", {
  schema: staticSchema<{
    campaignId: string;
    roundKey: string;
    inputId: string;
  }>(),
});

export const finaleReacted = eventType("game/finale.reacted", {
  schema: staticSchema<{ campaignId: string; loved: boolean }>(),
});
