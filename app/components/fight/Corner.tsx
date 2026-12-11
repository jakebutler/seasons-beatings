"use client";

import { useEffect, useRef, useState } from "react";
import { ROUND_TABLE } from "@/src/domain/rounds";
import { BELL_WAIT_MS } from "@/src/domain/bell";
import { PixelSprite } from "@/app/components/title/PixelSprite";
import type { CornerState } from "@/src/ui/corner";
import { evidencePlainEnglish, primitiveLabel } from "@/src/ui/evidenceCopy";
import { resolveSprite } from "@/src/ui/fightersManifest";
import { lessonFor } from "@/src/ui/lessons";
import type { CampaignView } from "@/src/ui/types";

/** How long autoplay leaves the corner on screen before it rings the bell. */
export const AUTO_RING_MS = 10_000;

type Props = {
  /** The view on screen (paced), for the stored evidence of the last round. */
  view: CampaignView;
  corner: CornerState;
  /** play: the player rings. autoplay: the page rings after a pause. replay: nobody can. */
  mode: "play" | "autoplay" | "replay";
  pending?: boolean;
  onRing?: () => void;
  /** Replay only: how long the workflow really waited at this bell. */
  waitedMs?: number;
};

function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function Recap({ view, round }: { view: CampaignView; round: number }) {
  const def = ROUND_TABLE.find((r) => r.n === round);
  const lesson = lessonFor(round);
  const row = view.evidence.find((e) => e.primitive === round);
  const observed = row?.status === "observed";

  return (
    <div className="corner__col corner__col--recap">
      <p className="corner__kicker">
        Round {round} scorecard · {def?.opponentName}
      </p>
      <h4 className="corner__title">
        {primitiveLabel(round)}
        {row ? (
          <span
            className={`corner__status ${observed ? "corner__status--ok" : "corner__status--missing"}`}
          >
            <span aria-hidden>{observed ? "✓ " : "✗ "}</span>
            {row.status}
          </span>
        ) : null}
      </h4>
      <p className="corner__label">What this run did</p>
      <p className="corner__text" data-testid="corner-evidence">
        {row
          ? evidencePlainEnglish(round, row.facts, row.status)
          : "No evidence is stored for this round yet."}
      </p>
      {lesson ? (
        <>
          <p className="corner__label">The lesson</p>
          <p className="corner__takeaway">{lesson.takeaway}</p>
        </>
      ) : null}
    </div>
  );
}

function Intro() {
  return (
    <div className="corner__col corner__col--recap">
      <p className="corner__kicker">Before the first bell</p>
      <h4 className="corner__title">How this works</h4>
      <p className="corner__text">
        Twelve opponents, one workflow. Each opponent stands for one thing a
        durable workflow can do, and each round runs it for real on Inngest.
      </p>
      <p className="corner__text">
        Between rounds the workflow stops and waits for you, so read at your
        own speed. The runtime panel lists every event as it is stored.
      </p>
    </div>
  );
}

function NextUp({ round }: { round: number }) {
  const def = ROUND_TABLE.find((r) => r.n === round);
  const lesson = lessonFor(round);
  const art = def ? resolveSprite(def.opponentId, "idle") : null;
  if (!def || !lesson) return null;

  return (
    <div className="corner__col corner__col--next">
      <div className="corner__next-head">
        <div className="min-w-0">
          <p className="corner__kicker">Next · round {round} of 12</p>
          <h4 className="corner__title">{def.opponentName}</h4>
          <p className="corner__teaches">
            teaches <b>{primitiveLabel(round)}</b>
          </p>
        </div>
        {art ? (
          <div className="corner__sprite" aria-hidden>
            <PixelSprite
              src={art.file}
              width={art.cell}
              height={art.cell}
              scale={1}
            />
          </div>
        ) : null}
      </div>
      <p className="corner__api-row">
        <code className="corner__api">{lesson.api}</code>
      </p>
      <p className="corner__text">{lesson.definition}</p>
      <p className="corner__label">Your move</p>
      <p className="corner__move">{lesson.yourMove}</p>
    </div>
  );
}

export function Corner({
  view,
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
  const rootRef = useRef<HTMLElement>(null);

  // Bring the corner on screen when it opens: on a laptop or a phone it
  // starts below the fold, and it is the only thing to read or press.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.top >= 0 && rect.bottom <= window.innerHeight) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      block: rect.height > window.innerHeight ? "start" : "end",
      behavior: calm ? "auto" : "smooth",
    });
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const bell = corner.bell;
  const rung = corner.rungAt != null;
  const canRing =
    mode !== "replay" && bell != null && !rung && !pending && now >= bell.enabledAt;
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
    status = `The workflow is paused on step.waitForEvent("game/bell.rung"). If nobody rings, it starts the round itself in ${clock(bell.closesAt - now)}.`;
  } else {
    status = "The workflow is opening the bell…";
  }

  return (
    <section
      ref={rootRef}
      className="panel corner"
      aria-label={`Corner before round ${corner.forRound}`}
      data-testid="corner"
      data-for-round={corner.forRound}
    >
      <h3 className="round-panel__title">
        <span className={`led ${rung ? "led-on" : "led-warn"}`} aria-hidden />
        In the corner · the workflow is waiting for the bell
      </h3>

      <div className="corner__cols">
        {corner.recapRound != null ? (
          <Recap view={view} round={corner.recapRound} />
        ) : (
          <Intro />
        )}
        <NextUp round={corner.forRound} />
      </div>

      <div className="corner__bell">
        {mode === "play" ? (
          <button
            type="button"
            className="btn btn-gold btn-mash corner__ring"
            disabled={!canRing}
            onClick={onRing}
            data-testid="ring-bell"
          >
            {rung ? "Bell rung" : `Ring the bell · round ${corner.forRound}`}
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
          {mode === "play" && canRing ? (
            <span className="corner__keys"> Space or Enter rings it.</span>
          ) : null}
        </p>
      </div>
    </section>
  );
}
