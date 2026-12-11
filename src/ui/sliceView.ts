/**
 * A campaign view as it stood at an earlier point of its own stored feed.
 * Used by the replay (cursor moves through time) and by the paced fight
 * screen (cursor trails the live feed by a beat or two). Nothing here invents
 * data: every field is the stored value, or is left out when the feed does
 * not say what it was at that moment.
 */
import { ROUND_TABLE } from "@/src/domain/rounds";
import type { CampaignView, RuntimeFeedEvent } from "./types";

type EvidenceRow = CampaignView["evidence"][number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The evidence as the visible feed had it. A round replayed after a `missing`
 * result writes a second evidence event, so the campaign's final row can be
 * newer than the moment on screen: each row is rebuilt from the latest
 * visible `evidence.written` event of its primitive. Events stored before
 * they carried their own status were the only write for their round, so the
 * final row is that write.
 */
function evidenceFromFeed(
  full: CampaignView,
  visibleFeed: readonly RuntimeFeedEvent[],
): CampaignView["evidence"] {
  const latest = new Map<number, RuntimeFeedEvent>();
  for (const e of visibleFeed) {
    if (e.kind !== "evidence.written") continue;
    // Evidence events are filed under their primitive's round.
    if (e.round >= 1 && e.round <= 12) latest.set(e.round, e);
  }
  const rows: EvidenceRow[] = [];
  for (const row of full.evidence) {
    const event = latest.get(row.primitive);
    if (!event) continue;
    const status = event.data?.status;
    if (status !== "observed" && status !== "missing") {
      rows.push(row);
      continue;
    }
    const facts = event.data?.facts;
    const runIds = event.data?.runIds;
    rows.push({
      primitive: row.primitive,
      status,
      facts: isRecord(facts) ? facts : row.facts,
      runIds: Array.isArray(runIds)
        ? runIds.filter((id): id is string => typeof id === "string")
        : row.runIds,
    });
  }
  return rows;
}

/**
 * The opponent's health and Mike's spirit as stored on the newest visible
 * event that carries them. Each stamp is the value after that event. A
 * campaign from before meters were stored has no stamps at all.
 */
export function metersFromFeed(
  visibleFeed: readonly RuntimeFeedEvent[],
): { health: number; spirit: number } | null {
  for (let i = visibleFeed.length - 1; i >= 0; i--) {
    const e = visibleFeed[i]!;
    if (typeof e.health === "number" && typeof e.spirit === "number") {
      return { health: e.health, spirit: e.spirit };
    }
  }
  return null;
}

/** The round attempt on screen: the newest `round.begun` of that round. */
function attemptFromFeed(
  visibleFeed: readonly RuntimeFeedEvent[],
  round: number,
): number | undefined {
  for (let i = visibleFeed.length - 1; i >= 0; i--) {
    const e = visibleFeed[i]!;
    if (e.kind !== "round.begun" || e.round !== round) continue;
    const attempt = e.data?.attempt;
    return typeof attempt === "number" ? attempt : e.roundAttempt;
  }
  return undefined;
}

export function sliceView(
  full: CampaignView,
  visibleFeed: RuntimeFeedEvent[],
  cursorAt: number,
): CampaignView {
  const maxRound =
    visibleFeed.reduce((m, e) => Math.max(m, e.round), 0) || 1;
  const useFullEvidence =
    full.status === "completed" && visibleFeed.length === full.feed.length;
  const hugSeen = visibleFeed.some((e) => e.kind === "hug.committed");
  // The pep talk is on screen from the stored event that chose it.
  const pepSeen = visibleFeed.some((e) => e.kind === "pep.talk");

  const jobs = (full.jobs ?? []).map((j) => {
    if (j.startedAt != null && j.startedAt > cursorAt) {
      return {
        ...j,
        status: "pending" as const,
        startedAt: undefined,
        endedAt: undefined,
        attempts: 0,
      };
    }
    if (j.endedAt != null && j.endedAt > cursorAt) {
      return {
        ...j,
        status: "running" as const,
        endedAt: undefined,
      };
    }
    return j;
  });

  const roundsSeen = new Set(visibleFeed.map((e) => e.round));
  const inputsVisible = (full.inputs ?? []).filter((row) =>
    roundsSeen.has(row.round),
  );

  const releaseDone = jobs.some(
    (j) => j.kind === "charge-release" && j.status === "done",
  );
  const inputs = inputsVisible.map((row) => {
    if (row.kind !== "charge" || releaseDone) return row;
    if (row.status === "superseded" || row.status === "applied") {
      return { ...row, status: "accepted" as const };
    }
    return row;
  });

  const round = Math.min(Math.max(1, maxRound), 12);
  const attempt = attemptFromFeed(visibleFeed, round) ?? full.attempt;
  // Who stands in the ring is fixed per round. Their health and Mike's spirit
  // at this moment are the stamps on the newest visible event. A campaign
  // stored before events carried them has none, and a replay's HUD then
  // leaves the meters out until the slice reaches the end.
  const def = ROUND_TABLE.find((r) => r.n === round);
  const meters = metersFromFeed(visibleFeed);
  const opponent = def
    ? { ...full.opponent, id: def.opponentId, name: def.opponentName }
    : full.opponent;

  return {
    ...full,
    status: hugSeen || useFullEvidence ? "completed" : "active",
    round,
    attempt,
    mercy: attempt === 3,
    spirit: meters ? meters.spirit : full.spirit,
    opponent: meters ? { ...opponent, health: meters.health } : opponent,
    control: hugSeen ? { type: "react" } : { type: "watch" },
    feed: visibleFeed,
    evidence: useFullEvidence
      ? full.evidence
      : evidenceFromFeed(full, visibleFeed),
    jobs,
    inputs,
    finale: hugSeen
      ? full.finale
      : pepSeen && full.finale
        ? { variant: full.finale.variant, pepTalk: full.finale.pepTalk }
        : undefined,
  };
}

const CONTROL_OPENERS = new Set([
  "prompt.opened",
  "window.opened",
  "windup.opened",
]);

/**
 * The seq of the event that opened the control the player can use right now
 * (a prompt, a mash window or the alarm), or null.
 */
export function liveControlSeq(full: CampaignView): number | null {
  if (full.status !== "active") return null;
  const type = full.control.type;
  if (type !== "prompt" && type !== "mash" && type !== "cancel") return null;
  let seq: number | null = null;
  for (const e of full.feed) {
    if (!CONTROL_OPENERS.has(e.kind) || e.round !== full.round) continue;
    if (e.roundAttempt != null && e.roundAttempt !== full.attempt) continue;
    if (seq == null || e.seq > seq) seq = e.seq;
  }
  return seq;
}

/**
 * The same, but only for controls that run on the workflow's clock: a mash
 * window closes and the haymaker lands whether or not the screen has caught
 * up, so the paced screen jumps straight to them. A prompt waits 90 seconds,
 * so it can wait its turn.
 */
export function urgentControlSeq(full: CampaignView): number | null {
  const type = full.control.type;
  return type === "mash" || type === "cancel" ? liveControlSeq(full) : null;
}

/**
 * The live view with its feed held back to `shownSeq`. When nothing is held
 * back it is the live view itself. While events are held back, the player's
 * control stays live as long as the event that opened it is on screen.
 */
export function presentView(full: CampaignView, shownSeq: number): CampaignView {
  const maxSeq = full.feed.reduce((m, e) => Math.max(m, e.seq), 0);
  if (shownSeq >= maxSeq) return full;
  if (full.status === "abandoned") return full;

  const visible = full.feed.filter((e) => e.seq <= shownSeq);
  const cursorAt = visible.reduce((m, e) => Math.max(m, e.at), 0);
  const sliced = sliceView(full, visible, cursorAt);
  const opener = liveControlSeq(full);
  const controlOnScreen =
    opener != null && opener <= shownSeq && sliced.round === full.round;
  return {
    ...sliced,
    // The meters follow the events on screen. A fight stored before events
    // carried them shows the live spirit instead.
    spirit: metersFromFeed(visible) ? sliced.spirit : full.spirit,
    control: controlOnScreen ? full.control : sliced.control,
  };
}
