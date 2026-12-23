"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { Face } from "@/app/components/fight/Face";
import { PixelSprite } from "@/app/components/title/PixelSprite";
import { ROUND_TABLE } from "@/src/domain/rounds";
import { comparisonFor } from "@/src/ui/comparison";
import {
  evidenceFactSummary,
  evidencePlainEnglish,
  primitiveLabel,
} from "@/src/ui/evidenceCopy";
import {
  MIKE_ID,
  fightersManifest,
  hugFrames,
} from "@/src/ui/fightersManifest";
import { shortRunId } from "@/src/ui/runId";
import type { CampaignView } from "@/src/ui/types";

const GITHUB = "https://github.com/jakebutler/seasons-beatings";

type Props = {
  view: CampaignView;
  token?: string;
  onThrowAnother: () => void;
  /** Share/replay links use this path prefix (default punch). */
  sharePathPrefix?: "punch" | "replay";
};

/** The hug as a small print on the receipt: last hug frame, else Mike's hug. */
function HugStamp() {
  const frames = hugFrames();
  const last = frames[frames.length - 1];
  const mike = fightersManifest.fighters[MIKE_ID]?.poses.hug;
  const art = last
    ? { file: last.file, size: last.cell }
    : mike
      ? { file: mike.file, size: mike.cell }
      : null;
  if (!art) return null;
  return (
    <div className="receipt__stamp" aria-hidden>
      <PixelSprite
        src={art.file}
        width={art.size}
        height={art.size}
        scale={1}
      />
    </div>
  );
}

/** Totals counted from the stored run: nothing here is estimated. */
function totals(view: CampaignView): Array<{ label: string; value: string }> {
  const runs = new Set(view.evidence.flatMap((e) => e.runIds)).size;
  const failed = view.feed.filter(
    (e) => e.kind === "fault.tripped" || e.kind === "step.failed",
  ).length;
  const ats = view.feed.map((e) => e.at);
  const seconds = ats.length
    ? Math.round((Math.max(...ats) - Math.min(...ats)) / 1000)
    : 0;
  return [
    { label: "function runs on file", value: String(runs) },
    { label: "events stored", value: String(view.feed.length) },
    { label: "failures survived", value: String(failed) },
    {
      label: "start to finish",
      value: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
    },
  ];
}

function ReactionTally() {
  const tally = useQuery(api.campaigns.reactionTally);
  return tally ? (
    <p className="receipt__tally" aria-live="polite">
      Players so far: warm {tally.warm.loved} of {tally.warm.total} loved it,
      classic {tally.classic.loved} of {tally.classic.total}.
    </p>
  ) : (
    <p className="receipt__tally receipt__tally--loading">Loading tally…</p>
  );
}

export function Receipt({
  view,
  token,
  onThrowAnother,
  sharePathPrefix = "punch",
}: Props) {
  const [openRun, setOpenRun] = useState<string | null>(null);
  const observed = view.evidence.filter((e) => e.status === "observed").length;
  const hugEvent = view.feed.find((e) => e.kind === "hug.committed");
  const hugDamage =
    hugEvent && typeof hugEvent.data?.damage === "number"
      ? hugEvent.data.damage
      : null;

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/${sharePathPrefix}/${token}`
      : `/${sharePathPrefix}/${token}`;

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Season's Beatings",
          text: "One punch through twelve Inngest primitives.",
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // user cancelled share
    }
  }

  return (
    <section className="receipt" aria-label="Receipt">
      <div className="receipt__paper font-data">
        <header className="receipt__head">
          <HugStamp />
          <div className="min-w-0">
            <p className="receipt__kicker">
              North Pole Runtime · proof of delivery
            </p>
            <h2 className="receipt__title font-display">
              One punch, delivered as a hug.
            </h2>
            <p className="receipt__summary">
              <span data-testid="receipt-observed">
                {observed} of 12 primitives observed.
              </span>
              {hugDamage === 0 ? (
                <>
                  {" "}
                  Damage dealt by the final move: <strong>0</strong>.
                </>
              ) : null}
            </p>
          </div>
        </header>

        <dl className="receipt__totals">
          {totals(view).map((t) => (
            <div key={t.label}>
              <dt>{t.label}</dt>
              <dd className="font-display">{t.value}</dd>
            </div>
          ))}
        </dl>

        <ol className="receipt__rows">
          {view.evidence.map((e) => {
            const ok = e.status === "observed";
            const versus = ok ? comparisonFor(e.primitive, e.facts) : null;
            const fighter = ROUND_TABLE.find((r) => r.n === e.primitive);
            return (
              <li key={e.primitive} className="receipt__row">
                {fighter ? <Face fighterId={fighter.opponentId} /> : null}
                <div className="receipt__entry">
                <div className="receipt__line">
                  <span className="receipt__num" aria-hidden>
                    {String(e.primitive).padStart(2, "0")}
                  </span>
                  <span className="receipt__name">
                    <span className="sr-only">{e.primitive}. </span>
                    {primitiveLabel(e.primitive)}
                  </span>
                  <span className="receipt__leader" aria-hidden />
                  <span
                    className={`receipt__status ${ok ? "receipt__status--ok" : "receipt__status--missing"}`}
                  >
                    <span aria-hidden>{ok ? "✓ " : "✗ "}</span>
                    {e.status}
                  </span>
                </div>
                {versus ? (
                  <dl className="receipt__versus">
                    <div>
                      <dt>Without it</dt>
                      <dd>{versus.without}</dd>
                    </div>
                    <div data-side="here">
                      <dt>This run</dt>
                      <dd>{versus.here}</dd>
                    </div>
                  </dl>
                ) : null}
                <details className="receipt__details" open={!versus}>
                  <summary>Proof</summary>
                  <p>{evidencePlainEnglish(e.primitive, e.facts, e.status)}</p>
                  <p className="receipt__facts">
                    {evidenceFactSummary(e.facts)}
                  </p>
                <div className="receipt__runs">
                  <span className="receipt__runs-label">
                    {e.runIds.length === 1 ? "run" : "runs"}
                  </span>
                  {e.runIds.length === 0 ? (
                    <span>—</span>
                  ) : (
                    e.runIds.map((id) => {
                      const key = `${e.primitive}:${id}`;
                      const open = openRun === key;
                      return (
                        <button
                          key={id}
                          type="button"
                          className="receipt__run"
                          title={id}
                          aria-expanded={open}
                          aria-label={`Run ${id}`}
                          onClick={() => setOpenRun(open ? null : key)}
                        >
                          {shortRunId(id)}
                        </button>
                      );
                    })
                  )}
                </div>
                {e.runIds.some((id) => openRun === `${e.primitive}:${id}`) ? (
                  <p className="receipt__run-full">
                    {openRun?.slice(String(e.primitive).length + 1)}
                  </p>
                ) : null}
                </details>
                </div>
              </li>
            );
          })}
        </ol>

        {view.finale ? (
          <div className="receipt__finale">
            <p>
              Your coach&apos;s pep talk:{" "}
              <strong className="receipt__variant">
                {view.finale.variant}
              </strong>
            </p>
            <p className="receipt__pep">“{view.finale.pepTalk}”</p>
            {view.finale.reaction && (
              <p className="receipt__said">
                You said:{" "}
                <strong>
                  {view.finale.reaction === "loved" ? "Aww" : "Bah humbug"}
                </strong>
              </p>
            )}
          </div>
        ) : null}

        {token && <ReactionTally />}
      </div>

      <div className="receipt__actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={onThrowAnother}
        >
          Throw another
        </button>
        {token && (
          <>
            <button type="button" className="btn btn-secondary" onClick={share}>
              Share this run
            </button>
            <Link href={`/replay/${token}`} className="btn btn-secondary">
              Replay
            </Link>
          </>
        )}
        <a
          href={GITHUB}
          className="btn btn-secondary"
          target="_blank"
          rel="noreferrer"
        >
          View the code
        </a>
        <Link href="/" className="btn btn-secondary">
          Title
        </Link>
      </div>
    </section>
  );
}
