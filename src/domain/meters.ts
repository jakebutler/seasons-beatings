/** Deterministic presentation meters derived only from committed runtime events. */
export type Meters = { health: number; spirit: number };
export type MeterEvent = { round: number; kind: string; data?: unknown };

type Contact = {
  kind: string;
  /** Required subset of the stored event data, not an inferred job lookup. */
  data: Readonly<Record<string, unknown>>;
  damage: number;
};
type RoundMeters = {
  round: number;
  contact: Contact | null;
  spiritContact?: Contact;
  clearOnObserved: boolean;
};

/** Keep a visible remainder until observed evidence actually clears a K.O. */
export const CONTACT_HEALTH_FLOOR = 4;

/** Six hits remove 96 points; four hits remove 96 points; single hits remove 80. */
export const METER_TABLE: readonly RoundMeters[] = [
  { round: 1, contact: { kind: "step.completed", data: { step: "wind-up", hits: 1 }, damage: 80 }, clearOnObserved: true },
  { round: 2, contact: null, clearOnObserved: false },
  { round: 3, contact: null, clearOnObserved: false },
  { round: 4, contact: null, spiritContact: { kind: "step.failed", data: { correct: false }, damage: 20 }, clearOnObserved: false },
  { round: 5, contact: null, spiritContact: { kind: "windup.landed", data: { damage: 1 }, damage: 20 }, clearOnObserved: false },
  { round: 6, contact: { kind: "job.finished", data: { kind: "twin", status: "done" }, damage: 16 }, clearOnObserved: true },
  // The jab starts are the stored pacing ticks; job.started carries no status.
  { round: 7, contact: { kind: "job.started", data: { kind: "jab" }, damage: 16 }, clearOnObserved: true },
  { round: 8, contact: { kind: "job.finished", data: { kind: "charge-release", status: "done" }, damage: 80 }, clearOnObserved: true },
  { round: 9, contact: { kind: "job.finished", data: { kind: "clone", status: "done" }, damage: 24 }, clearOnObserved: true },
  // Only the express entrance arrives in time to land the punch. Standing in
  // line behind the whole court wears Mike out instead.
  { round: 10, contact: { kind: "job.finished", data: { kind: "entrance", role: "mike", status: "done", express: true }, damage: 80 }, spiritContact: { kind: "job.finished", data: { kind: "entrance", role: "mike", status: "done", express: false }, damage: 20 }, clearOnObserved: true },
  { round: 11, contact: { kind: "job.finished", data: { kind: "combo-batch", status: "done" }, damage: 80 }, clearOnObserved: true },
  { round: 12, contact: null, clearOnObserved: false },
];

export function nextMeters(prev: Meters, event: MeterEvent): Meters {
  const rule = METER_TABLE.find((row) => row.round === event.round);
  const data = event.data;
  if (!rule || !data || typeof data !== "object" || Array.isArray(data)) return prev;
  const fields = data as Record<string, unknown>;
  if (event.kind === "round.begun") return { ...prev, health: 100 };
  if (rule.clearOnObserved && event.kind === "evidence.written" && fields.status === "observed") {
    return { ...prev, health: 0 };
  }
  const matches = (contact: Contact | null | undefined) => contact != null &&
    contact.kind === event.kind && Object.entries(contact.data).every(([key, value]) => fields[key] === value);
  if (matches(rule.contact)) {
    // A late contact cannot refill a bar already cleared by evidence.
    return { ...prev, health: Math.min(prev.health, Math.max(CONTACT_HEALTH_FLOOR, prev.health - rule.contact!.damage)) };
  }
  if (matches(rule.spiritContact)) {
    return { ...prev, spirit: Math.max(0, prev.spirit - rule.spiritContact!.damage) };
  }
  return prev;
}
