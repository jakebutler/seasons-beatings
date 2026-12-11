"use client";

import { useMemo, useState } from "react";
import { buildDossiers, roundLabel } from "@/src/ui/dossier";
import { DossierDialog } from "./DossierDialog";
import { FighterLoop } from "./FighterLoop";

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
          Twelve rounds, one workflow run. Each opponent is a workflow
          production incident wearing gloves. Pick one to read the tale of the tape.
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
              <span className="fight-card__art" aria-hidden>
                {d.loop.idle ? (
                  <FighterLoop loop={d.loop} scale="--card-px" />
                ) : (
                  <span className="fight-card__blank font-display">
                    {roundLabel(d.round)}
                  </span>
                )}
              </span>
              <span className="fight-card__round font-data">
                <span className="sr-only">Round </span>
                <span aria-hidden>R</span>
                {d.round}
                <span className="sr-only">: </span>
              </span>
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
