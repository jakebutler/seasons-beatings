"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ROUND_TABLE } from "@/src/domain/rounds";
import { BELL_WAIT_MS } from "@/src/domain/bell";
import type { CornerState } from "@/src/ui/corner";
import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { lessonFor } from "@/src/ui/lessons";
import { cornerReadMs, cornerRingAt } from "@/src/ui/useAutoplay";
import { setPace, usePace } from "@/src/ui/pace";


type Props = {
  corner: CornerState;
  mode: "play" | "autoplay" | "replay";
  pending?: boolean;
  /** Sends the bell. Resolves with `ok: false` when the request failed. */
  onRing?: () => void | Promise<{ ok: boolean } | void>;
  waitedMs?: number;
  holdRequest?: number;
  /** The comparison the corner shows, so autoplay leaves time to read it. */
  recap?: string;
};

function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function BellControl({
  corner,
  mode,
  pending = false,
  onRing,
  waitedMs,
  holdRequest = 0,
  recap = "",
}: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [held, setHeld] = useState(false);
  // Autoplay counts from the moment this corner reached the screen.
  const [shownAt] = useState(() => Date.now());
  // One send per corner. A request that fails releases the guard after a
  // short pause, so autoplay tries again instead of stalling until the
  // workflow's own bell timeout. The route reuses the input id until a send
  // succeeds, so a repeat cannot ring twice.
  const sent = useRef(false);
  const [bellSent, setBellSent] = useState(false);
  const ring = useCallback(() => {
    if (sent.current || !onRing) return;
    sent.current = true;
    setBellSent(true);
    void Promise.resolve(onRing()).then((result) => {
      if (result && result.ok === false) {
        setTimeout(() => {
          sent.current = false;
          setBellSent(false);
        }, 2000);
      }
    });
  }, [onRing]);
  const lastHoldRequest = useRef(holdRequest);
  const pace = usePace();
  useEffect(() => {
    if (holdRequest !== lastHoldRequest.current) {
      lastHoldRequest.current = holdRequest;
      // Nothing to hold once the bell has gone.
      if (!sent.current) setHeld(true);
    }
  }, [holdRequest]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const bell = corner.bell;
  const rung = corner.rungAt != null;
  const canRing =
    mode !== "replay" &&
    bell != null &&
    !rung &&
    !pending &&
    now >= bell.enabledAt;
  const next = ROUND_TABLE.find((r) => r.n === corner.forRound);
  const nextLine = `Next: round ${corner.forRound} · ${next?.opponentName} · ${primitiveLabel(corner.forRound)}`;
  const takeaway = corner.recapRound == null ? "Before the first bell" : lessonFor(corner.recapRound)?.takeaway ?? "";
  // Autoplay waits for as long as the corner's always-visible lines take to
  // read: the takeaway, the comparison and who is next.
  const duration = cornerReadMs(takeaway + recap + nextLine, pace);
  const autoRingAt =
    bell != null ? cornerRingAt(shownAt, duration, bell.enabledAt) : null;
  const auto = mode === "autoplay" && !held;

  // Autoplay rings through the same /api/input route a player uses.
  useEffect(() => {
    if (!auto || !canRing || autoRingAt == null || !onRing) return;
    if (now < autoRingAt || sent.current) return;
    ring();
  }, [auto, canRing, autoRingAt, now, onRing, ring]);

  useEffect(() => {
    if (mode !== "play" || !onRing) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== " " && e.key !== "Enter") return;
      if (
        e.target instanceof HTMLButtonElement ||
        e.target instanceof HTMLAnchorElement ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement &&
          e.target.closest("summary, dialog") != null)
      ) {
        return;
      }
      if (!canRing) return;
      e.preventDefault();
      onRing?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, canRing, onRing]);

  const autoLeft =
    autoRingAt != null ? Math.max(0, Math.ceil((autoRingAt - now) / 1000)) : 0;
  const autoProgress =
    autoRingAt != null
      ? Math.min(1, Math.max(0, 1 - (autoRingAt - now) / Math.max(duration, autoRingAt - shownAt)))
      : 0;

  let status: string;
  if (mode === "replay") {
    status =
      waitedMs != null
        ? `The workflow waited here for ${clock(waitedMs)} on step.waitForEvent("game/bell.rung") before round ${corner.forRound} began.`
        : `The workflow waited here on step.waitForEvent("game/bell.rung").`;
  } else if (corner.timedOut) {
    status = `Nobody rang within ${clock(BELL_WAIT_MS)}, so the workflow is starting round ${corner.forRound} itself.`;
  } else if (rung) {
    status = `Bell rung. The event woke the workflow; round ${corner.forRound} is starting.`;
  } else if (bell) {
    status = `step.waitForEvent("game/bell.rung") · Auto-start in ${clock(bell.closesAt - now)}.`;
  } else {
    status = "The workflow is opening the bell…";
  }

  const action = lessonFor(corner.forRound)?.bellAction;
  return (
    <div
      className="bell-control"
      data-testid="corner"
      data-for-round={corner.forRound}
    >
      <p className="bell-control__next">
        <span>Next · round {corner.forRound}</span> {next?.opponentName} ·{" "}
        {primitiveLabel(corner.forRound)}
      </p>
      {mode === "play" ? (
        <button
          type="button"
          className="btn btn-gold"
          disabled={!canRing}
          onClick={onRing}
          data-testid="ring-bell"
        >
          <span>
            {rung ? "Bell rung" : "Ring the bell"}
            {!rung && action && (
              <>
                {" "}
                <span className="bell-control__dot">·</span>{" "}
                <span className="bell-control__action">{action}</span>
              </>
            )}
          </span>
          <kbd className="keycap" aria-hidden>
            Space
          </kbd>
        </button>
      ) : null}

      {mode === "autoplay" ? (
        <div className="corner__auto">
          <div className="corner__auto-row">
            <button
              type="button"
              className="btn btn-gold"
              disabled={!canRing}
              onClick={ring}
              data-testid="ring-bell"
            >
              {rung ? "Bell rung" : "Ring now"}
            </button>
            <div className="corner__pace" role="group" aria-label="Autoplay pace">
              {(["relaxed", "brisk"] as const).map((choice) => (
                <button key={choice} type="button" aria-pressed={pace === choice} onClick={() => setPace(choice)}>
                  {choice === "relaxed" ? "Relaxed" : "Brisk"}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              aria-pressed={held}
              disabled={rung || bellSent || bell == null}
              onClick={() => setHeld((h) => !h)}
            >
              {held ? "Resume autoplay" : "Hold here"}
            </button>
            <p className="corner__auto-note" role="status">
              {rung
                ? "Round starting…"
                : bellSent
                  ? "Bell sent…"
                  : held
                    ? "Holding. Ring when you have read it."
                  : `Autoplay rings in ${autoLeft}s`}
            </p>
          </div>
          {!rung && !held && !bellSent ? (
            <div className="corner__auto-bar" aria-hidden data-duration-ms={duration}>
              <div style={{ width: `${autoProgress * 100}%` }} />
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="corner__wait" data-testid="corner-wait">
        {status}
      </p>
    </div>
  );
}
