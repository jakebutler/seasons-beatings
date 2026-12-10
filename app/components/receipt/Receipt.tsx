"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import {
  evidenceFactSummary,
  evidencePlainEnglish,
  primitiveLabel,
} from "@/src/ui/evidenceCopy";
import { shortRunId } from "@/src/ui/runId";
import type { CampaignView } from "@/src/ui/types";

const GITHUB = "https://github.com/jakebutler/seasons-beatings";

type Props = {
  view: CampaignView;
  token: string;
  pending: boolean;
  onReact: (choice: "loved" | "humbug") => void;
  onThrowAnother: () => void;
  /** Share/replay links use this path prefix (default punch). */
  sharePathPrefix?: "punch" | "replay";
};

export function Receipt({
  view,
  token,
  pending,
  onReact,
  onThrowAnother,
  sharePathPrefix = "punch",
}: Props) {
  const tally = useQuery(api.campaigns.reactionTally);
  const observed = view.evidence.filter((e) => e.status === "observed").length;
  const hugEvent = view.feed.find((e) => e.kind === "hug.committed");
  const hugDamage =
    hugEvent &&
    typeof hugEvent.data?.damage === "number"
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
    <section className="panel space-y-4 p-4" aria-label="Receipt">
      <header>
        <h2 className="font-display text-sm text-gold">
          One punch, delivered as a hug.
        </h2>
        <p className="mt-2 text-sm text-snow/85">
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
      </header>

      <ol className="space-y-2 text-sm">
        {view.evidence.map((e) => (
          <li
            key={e.primitive}
            className="grid gap-1 border-b border-steel/30 pb-2 sm:grid-cols-[9rem_1fr]"
          >
            <span className="text-cyan">
              {e.primitive}. {primitiveLabel(e.primitive)}
            </span>
            <details className="min-w-0">
              <summary
                className={
                  e.status === "observed"
                    ? "cursor-pointer text-snow/90"
                    : "cursor-pointer text-failure"
                }
              >
                {evidencePlainEnglish(e.primitive, e.facts, e.status)}
              </summary>
              <p className="mt-1 font-mono text-[0.65rem] text-steel">
                {evidenceFactSummary(e.facts)}
              </p>
            </details>
            <span className="font-mono text-xs text-gold sm:col-start-2">
              {e.runIds.length === 0
                ? "—"
                : e.runIds.map((id) => (
                    <abbr
                      key={id}
                      title={id}
                      className="mr-1 cursor-help no-underline"
                    >
                      {shortRunId(id)}
                    </abbr>
                  ))}
            </span>
          </li>
        ))}
      </ol>

      {view.finale ? (
        <div className="space-y-2">
          <p>
            Your coach&apos;s pep talk:{" "}
            <strong className="text-gold">{view.finale.variant}</strong>
          </p>
          <p className="text-sm italic text-ivory/90">
            “{view.finale.pepTalk}”
          </p>
          {!view.finale.reaction ? (
            <div>
              <p className="mb-2">Did you love the hug?</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={pending}
                  onClick={() => onReact("loved")}
                >
                  Aww
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={pending}
                  onClick={() => onReact("humbug")}
                >
                  Bah humbug
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-success">
              You said: {view.finale.reaction === "loved" ? "Aww" : "Bah humbug"}
            </p>
          )}
        </div>
      ) : null}

      {tally ? (
        <p className="text-sm text-snow/80" aria-live="polite">
          Players so far: warm {tally.warm.loved} of {tally.warm.total} loved
          it, classic {tally.classic.loved} of {tally.classic.total}.
        </p>
      ) : (
        <p className="text-sm text-steel">Loading tally…</p>
      )}

      <div className="flex flex-wrap gap-2 pt-2">
        <button type="button" className="btn btn-secondary" onClick={share}>
          Share this run
        </button>
        <Link
          href={`/replay/${token}`}
          className="btn btn-secondary"
        >
          Replay
        </Link>
        <button type="button" className="btn btn-primary" onClick={onThrowAnother}>
          Throw another
        </button>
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
