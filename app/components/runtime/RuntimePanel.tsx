"use client";

import { ROUND_FUNCTION_CARDS } from "@/src/inngest/config";
import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { feedTag } from "@/src/ui/feedTags";
import { shortRunId } from "@/src/ui/runId";
import type { CampaignView, RuntimeFeedEvent } from "@/src/ui/types";
import { ConfigCode } from "@/app/components/ConfigCode";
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

  const statusWord =
    view.status === "active"
      ? "running"
      : view.status === "completed"
        ? "completed"
        : "abandoned";
  const statusLed =
    view.status === "active"
      ? "led-live"
      : view.status === "completed"
        ? "led-on"
        : "led-fail";

  return (
    <aside className="panel runtime" aria-label="Runtime">
      <header className="runtime__head">
        <h2 className="runtime__name">North Pole Runtime</h2>
        <span className="runtime__status">
          <span className={`led ${statusLed}`} aria-hidden />
          {statusWord}
        </span>
      </header>

      <DoorStrip currentRound={view.round} status={view.status} />

      {completed ? (
        <section aria-label="Campaign summary">
          <h3 className="rt-title">Campaign summary</h3>
          <ul className="rt-list">
            {view.evidence.map((e) => (
              <li key={e.primitive}>
                <span>
                  {e.primitive}. {primitiveLabel(e.primitive)}
                </span>
                <span
                  className={e.status === "observed" ? "tone-ok" : "tone-fail"}
                >
                  {e.status === "observed" ? "✓ " : "✕ "}
                  {e.status}
                </span>
              </li>
            ))}
          </ul>
          {view.evidence.length === 0 ? (
            <p className="text-sm text-faint">No evidence rows yet.</p>
          ) : null}
        </section>
      ) : (
        <section aria-label="Function config">
          <h3 className="rt-title">Function config</h3>
          <div className="rt-card">
            <p className="rt-card__fn">{card?.title ?? `round-${view.round}`}</p>
            {card ? (
              <ConfigCode config={card.config} round={view.round} />
            ) : (
              <pre>Waiting for round…</pre>
            )}
          </div>
          <p className="rt-note">Config imported from src/inngest/config.ts</p>
        </section>
      )}

      <section aria-label="Steps">
        <h3 className="rt-title">
          {completed
            ? `Steps (round ${focusRound}, last with activity)`
            : "Steps (this round)"}
        </h3>
        {steps.length === 0 ? (
          <p className="font-data text-[0.8rem] text-faint">
            No step events yet.
          </p>
        ) : (
          <ul className="rt-list">
            {steps.map(([step, count]) => (
              <li key={step}>
                <span className="truncate text-snow">{step}</span>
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
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <h3 className="rt-title">Feed</h3>
          <span className="rt-note mb-2">
            timings observed by the app · newest {newestFirst ? "first" : "last"}
          </span>
        </div>
        <ol
          className="rt-feed"
          tabIndex={0}
          aria-label="Runtime events"
          aria-live={mashQuiet ? "off" : "polite"}
          aria-relevant="additions"
          aria-atomic="false"
        >
          {feed.map((e) => {
            const tag = feedTag(e.kind, e.data);
            return (
              <li key={e.seq}>
                <span className="rt-feed__time">{formatTime(e.at)}</span>
                <span className={`rt-feed__tag tone-${tag.tone}`}>{tag.word}</span>
                <span className="rt-feed__what">
                  <span className="rt-feed__round">r{e.round}</span> {e.kind}
                  {e.step ? ` / ${e.step}` : ""}
                  {e.runId ? (
                    <>
                      {" "}
                      <abbr title={e.runId}>{shortRunId(e.runId)}</abbr>
                    </>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </aside>
  );
}
