import { describe, expect, it } from "vitest";
import { CONTACT_HEALTH_FLOOR, METER_TABLE, nextMeters, type MeterEvent } from "../../src/domain/meters";
import { ROUND_TABLE, stampsRuntimeMeters } from "../../src/domain/rounds";

const full = { health: 100, spirit: 100 };
// Data shapes from 01-checkpoint/04-listener, rounds/snooze, jobs and evidence.
const windUp = { step: "wind-up", hits: 1, executionAttempt: 1 };
const started = (kind: string) => ({ jobId: "j", kind, startedAt: 1000, attempts: 1 });
const finished = (kind: string, role?: string) => ({ jobId: "j", kind, role, status: "done", endedAt: 2000, attempts: 1 });
const evidence = { status: "observed", facts: {}, runIds: ["run"] };
const contacts: { round: number; kind: string; data: Record<string, unknown>; hits: number; health: number[] }[] = [
  { round: 1, kind: "step.completed", data: windUp, hits: 1, health: [20] },
  { round: 6, kind: "job.finished", data: finished("twin"), hits: 6, health: [84, 68, 52, 36, 20, 4] },
  { round: 7, kind: "job.started", data: started("jab"), hits: 6, health: [84, 68, 52, 36, 20, 4] },
  { round: 8, kind: "job.finished", data: finished("charge-release"), hits: 1, health: [20] },
  { round: 9, kind: "job.finished", data: finished("clone"), hits: 4, health: [76, 52, 28, 4] },
  { round: 10, kind: "job.finished", data: { ...finished("entrance", "mike"), express: true }, hits: 1, health: [20] },
  { round: 11, kind: "job.finished", data: finished("combo-batch"), hits: 1, health: [20] },
];

describe("stored runtime meters", () => {
  it("makes a standard entrance cost spirit instead of landing the punch", () => {
    const late = { ...finished("entrance", "mike"), express: false };
    expect(nextMeters(full, { round: 10, kind: "job.finished", data: late })).toEqual({ health: 100, spirit: 80 });
  });

  it("covers all rounds and clears exactly the K.O. finishes", () => {
    expect(METER_TABLE.map((row) => row.round)).toEqual(ROUND_TABLE.map((row) => row.n));
    for (const row of METER_TABLE) {
      expect(row.clearOnObserved).toBe(ROUND_TABLE.find((r) => r.n === row.round)?.finish.kind === "ko");
      expect(nextMeters(full, { round: row.round, kind: "evidence.written", data: evidence }).health)
        .toBe(row.clearOnObserved ? 0 : 100);
    }
    expect(ROUND_TABLE[11]?.finish).toEqual({ kind: "hug", label: "Final bell" });
  });

  it.each(contacts)("round $round changes visibly on its stored contacts, then clears on observed evidence", ({ round, kind, data, hits, health }) => {
    let meters = full;
    for (let i = 0; i < hits; i++) {
      meters = nextMeters(meters, { round, kind, data });
      expect(meters).toEqual({ health: health[i], spirit: 100 });
      expect(Number.isInteger(meters.health)).toBe(true);
    }
    const missing = nextMeters(meters, { round, kind: "evidence.written", data: { ...evidence, status: "missing" } });
    expect(missing).toBe(meters);
    for (let i = 0; i < 20; i++) meters = nextMeters(meters, { round, kind, data });
    expect(meters.health).toBe(CONTACT_HEALTH_FLOOR);
    meters = nextMeters(meters, { round, kind: "evidence.written", data: evidence });
    expect(meters.health).toBe(0);
    expect(nextMeters(meters, { round, kind, data }).health).toBe(0);
  });

  it.each([2, 3, 4, 5, 12])("round %i does not damage the opponent on jobs or evidence", (round) => {
    for (const kind of ["twin", "jab", "clone", "charge-release", "entrance", "combo-batch"]) {
      expect(nextMeters(full, { round, kind: "job.finished", data: finished(kind, "mike") })).toBe(full);
      expect(nextMeters(full, { round, kind: "job.started", data: started(kind) })).toBe(full);
    }
    expect(nextMeters(full, { round, kind: "evidence.written", data: evidence })).toBe(full);
  });

  it.each(contacts.filter((c) => c.kind === "job.finished"))("round $round rejects failed, cancelled or absent job status", ({ round, kind, data }) => {
    for (const status of ["failed", "cancelled", "pending", undefined, null, 1]) {
      expect(nextMeters(full, { round, kind, data: { ...data, status } })).toBe(full);
    }
  });

  it("only Mike's entrance finishing is contact", () => {
    for (const role of ["courtier", "blocker", undefined, null]) {
      expect(nextMeters(full, { round: 10, kind: "job.finished", data: finished("entrance", role ?? undefined) })).toBe(full);
    }
    expect(nextMeters(full, { round: 10, kind: "job.started", data: { ...started("entrance"), role: "mike" } })).toBe(full);
  });

  it("wind-up is one contact; faults, follow-through retries and missing hits are not", () => {
    const hit = nextMeters(full, { round: 1, kind: "step.completed", data: windUp });
    expect(nextMeters(hit, { round: 1, kind: "fault.tripped", data: { faultKey: "fault", at: 1, executionAttempt: 1 } })).toBe(hit);
    expect(nextMeters(hit, { round: 1, kind: "step.completed", data: { step: "follow-through", followThroughAttempts: 2 } })).toBe(hit);
    for (const data of [{ hits: 1 }, { step: "wind-up", hits: "1" }, { step: "wind-up", hits: 0 }]) {
      expect(nextMeters(full, { round: 1, kind: "step.completed", data })).toBe(full);
    }
  });

  it("only the stored wrong-answer resolution and landed haymaker reduce spirit", () => {
    const wrong: MeterEvent = { round: 4, kind: "step.failed", data: { choice: "dodge", correct: false, wokeBy: "ledger" } };
    const landed: MeterEvent = { round: 5, kind: "windup.landed", data: { windupId: "w", damage: 1, runId: "r" } };
    const hurt = nextMeters(nextMeters(full, wrong), landed);
    expect(hurt).toEqual({ health: 100, spirit: 60 });
    for (const event of [
      { ...wrong, kind: "step.completed", data: { correct: true } },
      { ...wrong, data: { correct: "false" } },
      { ...wrong, round: 2 },
      { ...landed, kind: "windup.land-skipped" },
      { ...landed, data: { damage: 0 } },
      { ...landed, kind: "windup.cancelled" },
      { round: 12, kind: "hug.committed", data: { damage: 0, huggedAt: 1, mercyPasses: 0 } },
    ]) expect(nextMeters(hurt, event)).toBe(hurt);
    let exhausted = hurt;
    for (let i = 0; i < 10; i++) exhausted = nextMeters(exhausted, wrong);
    expect(exhausted.spirit).toBe(0);
    for (const { n: round } of ROUND_TABLE) {
      expect(nextMeters({ health: 0, spirit: 60 }, { round, kind: "round.begun", data: { attempt: 2 } })).toEqual({ health: 100, spirit: 60 });
    }
  });

  it("leaves unknown events and malformed data unchanged", () => {
    for (const data of [undefined, null, [], "done", 1, false, {}, { status: "OBSERVED" }]) {
      expect(nextMeters(full, { round: 6, kind: "job.finished", data })).toBe(full);
    }
    expect(nextMeters(full, { round: 6, kind: "unknown", data: finished("twin") })).toBe(full);
    expect(nextMeters(full, { round: 0, kind: "round.begun", data: {} })).toBe(full);
    expect(nextMeters(full, { round: 13, kind: "evidence.written", data: evidence })).toBe(full);
    expect(nextMeters(full, { round: 6, kind: "job.finished", data: finished("clone") })).toBe(full);
  });

  it("replays a clean twelve-round event path with the same meters at every event", () => {
    const sequence: MeterEvent[] = [];
    const expectedEnds = [0, 100, 100, 100, 100, 0, 0, 0, 0, 0, 0, 100];
    for (let round = 1; round <= 12; round++) {
      sequence.push({ round, kind: "round.begun", data: { attempt: 1 } });
      const contact = contacts.find((c) => c.round === round);
      if (contact) for (let i = 0; i < contact.hits; i++) sequence.push({ round, kind: contact.kind, data: contact.data });
      if (round === 1 || round === 3 || round === 9) sequence.push({ round, kind: "fault.tripped", data: { faultKey: "f", executionAttempt: 1, at: 1 } });
      if (round === 4) sequence.push({ round, kind: "step.completed", data: { choice: "block", correct: true, wokeBy: "event", eventId: "answer" } });
      if (round === 5) sequence.push({ round, kind: "run.cancelled", data: { windupId: "w", cancelledRunId: "run" } });
      if (round === 10) sequence.push({ round, kind: "job.finished", data: finished("entrance", "courtier") });
      if (round === 12) sequence.push({ round, kind: "hug.committed", data: { damage: 0, huggedAt: 1, mercyPasses: 0 } });
      sequence.push({ round, kind: "evidence.written", data: evidence });
    }
    const replay = () => {
      let meters = full;
      return sequence.map((event) => {
        meters = nextMeters(meters, event);
        expect(meters.spirit).toBe(100);
        if (event.kind === "evidence.written") expect(meters.health).toBe(expectedEnds[event.round - 1]);
        return meters;
      });
    };
    expect(replay()).toEqual(replay());
  });

  it("shares the primetime rules boundary and never enables known older rules", () => {
    for (const version of [undefined, null, "m0", "m1a", "m1b", "m1c", "m3-bell"]) expect(stampsRuntimeMeters(version)).toBe(false);
    for (const version of ["m4-primetime", "m5-next"]) expect(stampsRuntimeMeters(version)).toBe(true);
  });
});
