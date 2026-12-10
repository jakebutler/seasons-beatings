"use client";

import { buildFightCard } from "@/src/ui/fightCard";
import { PixelSprite } from "./PixelSprite";

/**
 * "Tonight's card": the twelve opponents in order. A fixed programme from the
 * round table; it says nothing about any run.
 */
export function FightCard() {
  const card = buildFightCard();
  return (
    <section className="fight-card" aria-labelledby="fight-card-title">
      <div className="fight-card__head">
        <h2 id="fight-card-title" className="font-display text-gold">
          Tonight&apos;s card
        </h2>
        <p className="text-dim">
          Twelve rounds, one workflow run. Each opponent is a workflow
          primitive wearing gloves.
        </p>
      </div>
      <ol
        className="fight-card__list"
        tabIndex={0}
        aria-label="Tonight's card: twelve opponents in round order"
      >
        {card.map((c) => (
          <li key={c.fighterId} className="fight-card__item">
            <div className="fight-card__art" aria-hidden>
              {c.sprite ? (
                <PixelSprite
                  src={c.sprite.file}
                  width={c.sprite.cell}
                  height={c.sprite.cell}
                  scale="--card-px"
                  className="fight-card__sprite"
                />
              ) : (
                <span className="fight-card__blank font-display">
                  {String(c.round).padStart(2, "0")}
                </span>
              )}
            </div>
            <p className="fight-card__round font-data">
              <span className="sr-only">Round </span>
              <span aria-hidden>R</span>
              {c.round}
            </p>
            <p className="fight-card__name">{c.name}</p>
            <p className="fight-card__primitive font-data">{c.primitive}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
