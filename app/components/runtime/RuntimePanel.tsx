"use client";

import { ROUND_FUNCTION_CARDS } from "@/src/inngest/config";
import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { shortRunId } from "@/src/ui/runId";
import type { CampaignView, RuntimeFeedEvent } from "@/src/ui/types";
import { DoorStrip } from "./DoorStrip";

const FEED_CAP = 40;

function stepCounts(feed: RuntimeFeedEvent[], round: number) {
  const map = new Map<string, number>();
  for (const e of feed) {
    if (e.round !== round) continue;
    if (!e.step) continue;
    if (e.kind !== "step.completed" && e.kind !== "step.failed") continue;
    map.set(e.step, (map.get(e.step) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

/** Prefer the latest round that has step events; else the campaign round. */
function stepsRound(view: CampaignView): number {
  if (view.status === "active") return view.round;
  for (let r = 12; r >= 1; r--) {
    if (stepCounts(view.feed, r).length > 0) return r;
  }
  return view.round > 0 ? view.round : 12;
}

function formatTime(at: number): string {
  try {
    return new Date(at).toLocaleTimeString(undefined, {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

type Props = {
  view: CampaignView;
  /** When true, feed is newest-first (default). */
  newestFirst?: boolean;
  /** Soften live announcements during mash (replay / autoplay mash rounds). */
  quietFeedLiveRegion?: boolean;
};

export function RuntimePanel({
  view,
  newestFirst = true,
  quietFeedLiveRegion = false,
}: Props) {
  const completed = view.status === "completed" || view.status === "abandoned";
  const focusRound = stepsRound(view);
  const card = ROUND_FUNCTION_CARDS[completed ? focusRound : view.round];
  const steps = stepCounts(view.feed, focusRound);
  const feed = newestFirst
    ? [...view.feed].reverse().slice(0, FEED_CAP)
    : view.feed.slice(-FEED_CAP);

  const mashQuiet =
    quietFeedLiveRegion ||
    (view.control.type === "mash" && view.status === "active");

  return (
    <aside className="panel flex h-full min-h-0 flex-col gap-3 p-3" aria-label="Runtime">
      <DoorStrip currentRound={view.round} status={view.status} />

      {completed ? (
        <section aria-label="Campaign summary">
          <h2 className="font-display mb-1 text-[0.55rem] text-cyan">
            Campaign summary
          </h2>
          <ul className="space-y-1 text-xs text-snow/85">
            {view.evidence.map((e) => (
              <li key={e.primitive} className="flex justify-between gap-2">
                <span>
                  {e.primitive}. {primitiveLabel(e.primitive)}
                </span>
                <span
                  className={
                    e.status === "observed" ? "text-success" : "text-failure"
                  }
                >
                  {e.status}
                </span>
              </li>
            ))}
          </ul>
          {view.evidence.length === 0 ? (
            <p className="text-sm text-steel">No evidence rows yet.</p>
          ) : null}
        </section>
      ) : (
        <section aria-label="Function config">
          <h2 className="font-display mb-1 text-[0.55rem] text-cyan">
            {card?.title ?? `round-${view.round}`}
          </h2>
          <pre className="overflow-x-auto rounded bg-midnight/60 p-2 text-[0.7rem] leading-relaxed text-snow/85">
            {card
              ? JSON.stringify(card.config, null, 2)
              : "Waiting for round…"}
          </pre>
          <p className="mt-1 text-[0.65rem] text-steel">
            Config imported from src/inngest/config.ts
          </p>
        </section>
      )}

      <section aria-label="Steps">
        <h3 className="mb-1 text-xs uppercase tracking-wide text-steel">
          {completed
            ? `Steps (round ${focusRound}, last with activity)`
            : "Steps (this round)"}
        </h3>
        {steps.length === 0 ? (
          <p className="text-sm text-steel">No step events yet.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {steps.map(([step, count]) => (
              <li key={step} className="flex justify-between gap-2">
                <span className="truncate text-snow/90">{step}</span>
                <span className="shrink-0 text-retry">
                  ×{count}
                  <span className="sr-only"> executions observed by the app</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex min-h-0 flex-1 flex-col" aria-label="Event feed">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <h3 className="text-xs uppercase tracking-wide text-steel">Feed</h3>
          <span className="text-[0.65rem] text-steel">
            timings observed by the app · newest {newestFirst ? "first" : "last"}
          </span>
        </div>
        <ol
          className="min-h-0 flex-1 space-y-1 overflow-y-auto text-xs"
          aria-live={mashQuiet ? "off" : "polite"}
          aria-relevant="additions"
          aria-atomic="false"
        >
          {feed.map((e) => (
            <li
              key={e.seq}
              className="border-b border-steel/30 py-1 font-mono text-[0.7rem] text-snow/80"
            >
              <span className="text-steel">{formatTime(e.at)}</span>{" "}
              <span className="text-cyan">r{e.round}</span> {e.kind}
              {e.step ? ` / ${e.step}` : ""}
              {e.runId ? (
                <>
                  {" "}
                  <abbr title={e.runId} className="cursor-help text-gold no-underline">
                    {shortRunId(e.runId)}
                  </abbr>
                </>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
}
