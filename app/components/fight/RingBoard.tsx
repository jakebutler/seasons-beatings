"use client";

import { useEffect, useState } from "react";
import { PixelIcon, type PixelGlyph } from "@/app/components/PixelIcon";
import { comparisonFor } from "@/src/ui/comparison";
import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { lessonFor } from "@/src/ui/lessons";
import {
  ringBoard,
  type BoardLane,
  type TokenState,
} from "@/src/ui/ringBoard";
import { roundIsCleared } from "@/src/ui/stageScene";
import type { CampaignView } from "@/src/ui/types";
import { Versus } from "./Versus";

/** State is a glyph and a word as well as a colour. */
const GLYPH: Record<TokenState, PixelGlyph> = {
  waiting: "dots",
  running: "play",
  done: "check",
  failed: "cross",
  cancelled: "stop",
  skipped: "skip",
};

function Lane({ lane }: { lane: BoardLane }) {
  return (
    <div className="board__lane">
      <span className="board__lane-name" id={`lane-${lane.id}`}>
        {lane.label}
      </span>
      {lane.tokens.length === 0 ? (
        <p className="board__empty">{lane.empty}</p>
      ) : (
        <ol className="board__tokens" aria-labelledby={`lane-${lane.id}`}>
          {lane.tokens.map((t, i) => (
            <li
              key={t.id}
              className="token"
              data-state={t.state}
              data-hero={t.hero ? "true" : undefined}
              data-mark={lane.mark?.after === i + 1 ? lane.mark.label : undefined}
            >
              <PixelIcon name={GLYPH[t.state]} className="token__glyph" />
              <span className="token__label">{t.label}</span>
              <span className="sr-only">
                {" "}
                {t.state}
                {lane.mark?.after === i + 1 ? `, ${lane.mark.label}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Seconds to a stored landing time, counted on the viewer's clock. */
function Countdown({ to }: { to: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  return <>{Math.max(0, Math.ceil((to - now) / 1000))}s</>;
}

/**
 * The scoreboard bolted to the front of the ring. It shows the round's
 * mechanic (attempts, lanes, queues, orders) from stored events only; see
 * src/ui/ringBoard.ts.
 */
export function RingBoard({
  view,
  live = true,
}: {
  view: CampaignView;
  /** false in a replay: the stored landing time is long past. */
  live?: boolean;
}) {
  const board = ringBoard(view);
  if (!board) return null;
  const lesson = lessonFor(board.round);
  const countdown = live ? board.landsAt : undefined;
  // Once the round's evidence is in, the live line gives way to what the
  // technique was worth.
  const row = roundIsCleared(view)
    ? view.evidence.find((e) => e.primitive === board.round)
    : undefined;
  const settled = row != null && comparisonFor(row.primitive, row.facts) != null;

  return (
    <section
      className="board"
      aria-label={`Round ${board.round}: ${primitiveLabel(board.round)}`}
      data-testid="ring-board"
      data-round={board.round}
    >
      <header className="board__head">
        <p className="board__name">{primitiveLabel(board.round)}</p>
        {lesson ? <code className="board__api">{lesson.api}</code> : null}
      </header>
      <div className="board__headline" role="status">
        {settled ? (
          <Versus round={row.primitive} facts={row.facts} />
        ) : (
          <p>{board.headline}</p>
        )}
      </div>
      <div className="board__lanes">
        {board.lanes.map((lane) => (
          <Lane key={lane.id} lane={lane} />
        ))}
      </div>
      {board.readout ? (
        <p className="board__readout" data-tone={countdown ? "clock" : undefined}>
          <b key={countdown ? "clock" : board.readout.value}>
            {countdown ? <Countdown to={countdown} /> : board.readout.value}
          </b>
          <span>{countdown ? "Lands in" : board.readout.label}</span>
        </p>
      ) : null}
    </section>
  );
}
