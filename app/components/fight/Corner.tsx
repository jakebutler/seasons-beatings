"use client";

import { useLayoutEffect, useRef } from "react";
import { ROUND_TABLE } from "@/src/domain/rounds";
import { PixelSprite } from "@/app/components/title/PixelSprite";
import type { CornerState } from "@/src/ui/corner";
import { evidencePlainEnglish, primitiveLabel } from "@/src/ui/evidenceCopy";
import { resolveSprite } from "@/src/ui/fightersManifest";
import { lessonFor } from "@/src/ui/lessons";
import type { CampaignView } from "@/src/ui/types";

const preference = "seasons-beatings:read-corner";

function Intro() {
  return (
    <div className="corner__col corner__col--recap">
      <p className="corner__kicker">Before the first bell</p>
      <h4 className="corner__title">How this works</h4>
      <p className="corner__text">
        Twelve opponents, one workflow. Each opponent is a hazard. Mike answers
        each one with a real Inngest workflow technique.
      </p>
      <p className="corner__text">
        Between rounds the workflow stops and waits for you, so read at your own
        speed. The runtime panel lists every event as it is stored.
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
          <p className="corner__teaches">{primitiveLabel(round)}</p>
          <p className="corner__door">
            <b>Door {round}</b> “{lesson.door}”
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
      <dl>
        <dt className="corner__label">Their edge</dt>
        <dd className="corner__text">{lesson.tape.edge}</dd>
        <dt className="corner__label">Your answer</dt>
        <dd className="corner__text">{lesson.tape.answer}</dd>
        {lesson.tape.catch && (
          <>
            <dt className="corner__label">The catch</dt>
            <dd className="corner__text">{lesson.tape.catch}</dd>
          </>
        )}
      </dl>
      <p className="corner__label">Your move</p>
      <p className="corner__move">{lesson.yourMove}</p>
      <p className="corner__api-row">
        <code className="corner__api">{lesson.api}</code>
      </p>
      <p className="corner__text">{lesson.definition}</p>
    </div>
  );
}

export function Corner({
  view,
  corner,
  onExpand,
}: {
  view: CampaignView;
  corner: CornerState;
  onExpand?: () => void;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const round = corner.recapRound;
  const row = view.evidence.find((e) => e.primitive === round);
  const observed = row?.status === "observed";

  useLayoutEffect(() => {
    const el = details.current;
    if (!el) return;
    try {
      const choice = localStorage.getItem(preference);
      if (choice !== null) {
        el.open = choice === "open";
        return;
      }
    } catch {
      /* Storage can be unavailable. */
    }
    // Measure the expanded disclosure in its actual column before painting.
    el.open = true;
    const slot = el
      .closest("[aria-label='Arena']")
      ?.querySelector(".action-slot");
    el.open =
      el.getBoundingClientRect().bottom + 16 <= window.innerHeight &&
      (slot?.getBoundingClientRect().top ?? 0) >= 0;
  }, [corner.forRound]);

  return (
    <section
      className="panel corner"
      aria-label={`Corner before round ${corner.forRound}`}
    >
      {round != null ? (
        <>
          <h3 className="corner__title">
            Round {round} · {primitiveLabel(round)}
            {row && (
              <span
                className={`corner__status corner__status--${observed ? "ok" : "missing"}`}
              >
                <span aria-hidden>{observed ? "✓ " : "✗ "}</span>
                {row.status}
              </span>
            )}
          </h3>
          <p className="corner__takeaway">{lessonFor(round)?.takeaway}</p>
        </>
      ) : (
        <p className="corner__takeaway">Before the first bell</p>
      )}
      <details ref={details}>
        <summary
          onClick={() => {
            if (!details.current?.open) onExpand?.();
            try {
              localStorage.setItem(
                preference,
                details.current?.open ? "closed" : "open",
              );
            } catch {
              /* Keep the native disclosure usable without storage. */
            }
          }}
        >
          Read the corner
        </summary>
        <div className="corner__cols">
          {round != null ? (
            <div>
              <h4 className="corner__label">What this run did</h4>
              <p className="corner__text" data-testid="corner-evidence">
                {row
                  ? evidencePlainEnglish(round, row.facts, row.status)
                  : "No evidence is stored for this round yet."}
              </p>
            </div>
          ) : (
            <Intro />
          )}
          <NextUp round={corner.forRound} />
        </div>
      </details>
    </section>
  );
}
