"use client";

import { useEffect, useRef, useState } from "react";
import { ROUND_TABLE } from "@/src/domain/rounds";
import { BELL_WAIT_MS } from "@/src/domain/bell";
import type { CornerState } from "@/src/ui/corner";
import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { lessonFor } from "@/src/ui/lessons";

const AUTO_RING_MS = 10_000;

type Props = {
  corner: CornerState;
  mode: "play" | "autoplay" | "replay";
  pending?: boolean;
  onRing?: () => void;
  waitedMs?: number;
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
}: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [held, setHeld] = useState(false);
  // Autoplay counts from the moment this corner reached the screen.
  const [shownAt] = useState(() => Date.now());
  const lastTry = useRef(0);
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
  const autoRingAt =
    bell != null ? Math.max(shownAt + AUTO_RING_MS, bell.enabledAt) : null;
  const auto = mode === "autoplay" && !held;

  // Autoplay rings through the same /api/input route a player uses.
  useEffect(() => {
    if (!auto || !canRing || autoRingAt == null || !onRing) return;
    if (now < autoRingAt || now - lastTry.current < 2000) return;
    lastTry.current = now;
    onRing();
  }, [auto, canRing, autoRingAt, now, onRing]);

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
      ? Math.min(1, Math.max(0, 1 - (autoRingAt - now) / AUTO_RING_MS))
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
  const next = ROUND_TABLE.find((r) => r.n === corner.forRound);
  return (
    <div
      className="bell-control"
      data-testid="corner"
      data-for-round={corner.forRound}
    >
      <p className="bell-control__next">
        Next: round {corner.forRound} · {next?.opponentName} ·{" "}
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
                · <span className="bell-control__action">{action}</span>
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
              onClick={onRing}
              data-testid="ring-bell"
            >
              {rung ? "Bell rung" : "Ring now"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              aria-pressed={held}
              disabled={rung || bell == null}
              onClick={() => setHeld((h) => !h)}
            >
              {held ? "Resume autoplay" : "Hold here"}
            </button>
            <p className="corner__auto-note" role="status">
              {rung
                ? "Round starting…"
                : held
                  ? "Holding. Ring when you have read it."
                  : `Autoplay rings in ${autoLeft}s`}
            </p>
          </div>
          {!rung && !held ? (
            <div className="corner__auto-bar" aria-hidden>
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
