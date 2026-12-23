"use client";

import {
  useEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { roundLabel, wrapIndex, type Dossier } from "@/src/ui/dossier";
import { ConfigCode } from "@/app/components/ConfigCode";
import { arenaFor } from "@/src/ui/fightersManifest";
import { FighterLoop } from "./FighterLoop";

type Props = {
  dossiers: Dossier[];
  /** The opponent on show, or null while the dialog is closed. */
  index: number | null;
  onIndex: (index: number) => void;
  onClose: () => void;
};

function Arrow({ dir }: { dir: "prev" | "next" }) {
  return (
    <svg
      className="dossier__arrow"
      viewBox="0 0 7 9"
      shapeRendering="crispEdges"
      aria-hidden
      style={dir === "next" ? { transform: "scaleX(-1)" } : undefined}
    >
      <g fill="currentColor">
        <rect x="4" y="0" width="2" height="1" />
        <rect x="3" y="1" width="2" height="1" />
        <rect x="2" y="2" width="2" height="1" />
        <rect x="1" y="3" width="2" height="1" />
        <rect x="0" y="4" width="2" height="1" />
        <rect x="1" y="5" width="2" height="1" />
        <rect x="2" y="6" width="2" height="1" />
        <rect x="3" y="7" width="2" height="1" />
        <rect x="4" y="8" width="2" height="1" />
      </g>
    </svg>
  );
}

function TapeAnswer({ answer, api }: { answer: string; api: string }) {
  // Match the API as written in the lesson, including compound APIs joined by " + ".
  const tokens = api
    .split(" + ")
    .map((part) => part.match(/^\w+\.\w+\(\)/)?.[0] ?? part);
  const escaped = tokens.map((part) =>
    part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  return answer
    .split(new RegExp(`(${escaped.join("|")})`, "g"))
    .map((part, i) =>
      tokens.includes(part) ? (
        <code className="font-data" key={i}>
          {part}
        </code>
      ) : (
        part
      ),
    );
}

/**
 * The tale of the tape for one opponent, in a native modal dialog: the
 * browser traps focus, makes the page behind it inert and closes on Escape.
 * Left and right arrows (or the two buttons) move through the card without
 * closing. Everything shown is fixed copy and the round's real function
 * config; none of it is a result.
 */
export function DossierDialog({ dossiers, index, onIndex, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const open = index != null;

  // Open and close with the native API so the top layer, the backdrop and
  // focus handling are the browser's own.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      dialog.showModal();
      // Start on the close button, not on whatever the browser finds first
      // (in some, the scrolling sheet itself).
      closeButton.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // A new opponent starts at the top of the sheet.
  useEffect(() => {
    if (index != null) body.current?.scrollTo({ top: 0 });
  }, [index]);

  if (index == null) {
    return (
      <dialog
        ref={ref}
        className="dossier"
        aria-label="Tale of the tape"
        onClose={onClose}
      />
    );
  }

  const d = dossiers[index]!;
  const arena = arenaFor(d.fighterId);
  const prev = dossiers[wrapIndex(index, -1, dossiers.length)]!;
  const next = dossiers[wrapIndex(index, 1, dossiers.length)]!;
  const step = (by: number) => onIndex(wrapIndex(index, by, dossiers.length));

  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    }
  };

  // A click on the backdrop lands on the dialog element itself.
  const onBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  };

  const handleClose = () => {
    onClose();
    // Browsers restore focus themselves; this covers the ones that do not.
    const el = opener.current;
    opener.current = null;
    if (el && el.isConnected && document.activeElement !== el) el.focus();
  };

  return (
    <dialog
      ref={ref}
      className="dossier"
      aria-labelledby="dossier-kicker dossier-name"
      onClose={handleClose}
      onKeyDown={onKeyDown}
      onClick={onBackdrop}
    >
      <div className="dossier__sheet">
        <header className="dossier__bar">
          <p id="dossier-kicker" className="dossier__kicker font-display">
            Tale of the tape
          </p>
          <p className="dossier__count font-data">
            Round {roundLabel(d.round)}
            <span aria-hidden> / </span>
            <span className="sr-only"> of </span>
            {dossiers.length}
          </p>
          <button
            type="button"
            className="btn btn-secondary dossier__close"
            ref={closeButton}
            onClick={() => ref.current?.close()}
          >
            <svg viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden>
              <g fill="currentColor">
                <rect x="0" y="0" width="1" height="1" />
                <rect x="6" y="0" width="1" height="1" />
                <rect x="1" y="1" width="1" height="1" />
                <rect x="5" y="1" width="1" height="1" />
                <rect x="2" y="2" width="1" height="1" />
                <rect x="4" y="2" width="1" height="1" />
                <rect x="3" y="3" width="1" height="1" />
                <rect x="2" y="4" width="1" height="1" />
                <rect x="4" y="4" width="1" height="1" />
                <rect x="1" y="5" width="1" height="1" />
                <rect x="5" y="5" width="1" height="1" />
                <rect x="0" y="6" width="1" height="1" />
                <rect x="6" y="6" width="1" height="1" />
              </g>
            </svg>
            Close
          </button>
        </header>

        {/* Announces the opponent when the arrows change it. */}
        <p className="sr-only" role="status">
          Round {d.round} of {dossiers.length}: {d.name}, {d.primitive}.
        </p>

        <div
          className="dossier__body"
          ref={body}
          tabIndex={0}
          role="region"
          aria-labelledby="dossier-name"
        >
          <div className="dossier__title">
            <h2 id="dossier-name" className="dossier__name">
              {d.name}
            </h2>
            <p className="dossier__primitive">
              <span className="dossier__primitive-label">{d.primitive}</span>
              <code className="font-data">{d.api}</code>
            </p>
            <p className="dossier__door">
              <b>Door {d.round}</b> “{d.door}”
            </p>
          </div>

          <div className="dossier__corner">
            <div
              className="dossier__stage"
              style={
                arena
                  ? ({
                      "--arena": `url(${arena.ring}), url(${arena.back})`,
                    } as CSSProperties)
                  : undefined
              }
            >
              <FighterLoop loop={d.loop} scale="--dossier-px" playing />
              {d.loop.idle ? null : (
                <span className="dossier__blank font-display" aria-hidden>
                  {roundLabel(d.round)}
                </span>
              )}
            </div>
            <blockquote className="dossier__taunt">
              <p>“{d.taunt}”</p>
            </blockquote>
            <dl className="dossier__tape">
              <div>
                <dt>Stance</dt>
                <dd>{d.tape.stance}</dd>
              </div>
              <div>
                <dt>Signature</dt>
                <dd>{d.tape.signature}</dd>
              </div>
              <div>
                <dt>Their edge</dt>
                <dd>{d.tape.edge}</dd>
              </div>
              <div>
                <dt>Your answer</dt>
                <dd>
                  <TapeAnswer answer={d.tape.answer} api={d.api} />
                </dd>
              </div>
              {d.tape.catch && (
                <div>
                  <dt>The catch</dt>
                  <dd>{d.tape.catch}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="dossier__main">
            <p className="dossier__bio">{d.tape.bio}</p>

            <div className="dossier__lesson">
              <section className="dossier__section">
                <h3>The primitive</h3>
                <p>{d.definition}</p>
              </section>

              <section className="dossier__section">
                <h3>Use it for</h3>
                <ul className="dossier__uses">
                  {d.useFor.map((use) => (
                    <li key={use}>{use}</li>
                  ))}
                </ul>
              </section>

              <section className="dossier__section">
                <h3>In the ring</h3>
                <p>{d.inTheRing}</p>
              </section>

              {d.fn ? (
                <section className="dossier__section">
                  <h3>Function config</h3>
                  <div className="dossier__fn">
                    <p className="dossier__fn-name font-data">{d.fn.title}</p>
                    <ConfigCode config={d.fn.config} round={d.round} />
                  </div>
                  <p className="dossier__note font-data">
                    The config this round&apos;s function really runs with,
                    imported from src/inngest/config.ts.
                  </p>
                </section>
              ) : null}
            </div>
          </div>
        </div>

        <nav className="dossier__nav" aria-label="Opponents">
          <button
            type="button"
            className="btn btn-secondary dossier__step"
            onClick={() => step(-1)}
            aria-label={`Previous opponent: round ${prev.round}, ${prev.name}`}
            aria-keyshortcuts="ArrowLeft"
          >
            <Arrow dir="prev" />
            <span className="dossier__step-round font-data" aria-hidden>
              R{prev.round}
            </span>
            <span className="dossier__step-name">{prev.name}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary dossier__step dossier__step--next"
            onClick={() => step(1)}
            aria-label={`Next opponent: round ${next.round}, ${next.name}`}
            aria-keyshortcuts="ArrowRight"
          >
            <span className="dossier__step-round font-data" aria-hidden>
              R{next.round}
            </span>
            <span className="dossier__step-name">{next.name}</span>
            <Arrow dir="next" />
          </button>
        </nav>
      </div>
    </dialog>
  );
}
