"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { buildDossiers, roundLabel } from "@/src/ui/dossier";
import { arenaFor } from "@/src/ui/fightersManifest";
import { DossierDialog } from "./DossierDialog";
import { FighterLoop } from "./FighterLoop";

/** The opponent's own arena behind them, or nothing when it is not drawn. */
function place(fighterId: string): CSSProperties | undefined {
  const arena = arenaFor(fighterId);
  return arena
    ? { backgroundImage: `url(${arena.ring}), url(${arena.back})` }
    : undefined;
}

/**
 * "Tonight's card": the twelve opponents in order. Each card is a button
 * that opens that opponent's tale of the tape. A fixed programme from the
 * round table; it says nothing about any run.
 */
export function FightCard() {
  const dossiers = useMemo(() => buildDossiers(), []);
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className="fight-card" aria-labelledby="fight-card-title">
      <div className="fight-card__head">
        <h2 id="fight-card-title" className="font-display text-gold">
          Tonight&apos;s card
        </h2>
        <p className="text-dim">
          Twelve doors, twelve complaints, one workflow run. Each opponent is a
          production incident wearing gloves. Open a door for the tale of the
          tape.
        </p>
      </div>
      <ol
        className="fight-card__list"
        aria-label="Tonight's card: twelve opponents in round order"
      >
        {dossiers.map((d, i) => (
          <li key={d.fighterId} className="fight-card__slot">
            <button
              type="button"
              className="fight-card__item"
              aria-haspopup="dialog"
              onClick={() => setOpen(i)}
            >
              <span
                className="fight-card__art"
                style={place(d.fighterId)}
                aria-hidden
              >
                <span className="fight-card__door font-display">{d.round}</span>
                {d.loop.idle ? (
                  <FighterLoop loop={d.loop} scale="--card-px" />
                ) : (
                  <span className="fight-card__blank font-display">
                    {roundLabel(d.round)}
                  </span>
                )}
              </span>
              <span className="sr-only">Round {d.round}: </span>
              <span className="fight-card__name">{d.name}</span>
              <span className="sr-only">, </span>
              <span className="fight-card__primitive font-data">
                {d.primitive}
              </span>
              <span className="sr-only">. Open the tale of the tape.</span>
            </button>
          </li>
        ))}
      </ol>
      <DossierDialog
        dossiers={dossiers}
        index={open}
        onIndex={setOpen}
        onClose={() => setOpen(null)}
      />
    </section>
  );
}
