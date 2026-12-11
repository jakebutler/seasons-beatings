"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { Arena } from "@/app/components/fight/Arena";
import { Corner } from "@/app/components/fight/Corner";
import { WatchLine } from "@/app/components/fight/WatchLine";
import { RoundPresentation } from "@/app/components/fight/RoundPresentation";
import { Receipt } from "@/app/components/receipt/Receipt";
import { RuntimePanel } from "@/app/components/runtime/RuntimePanel";
import { StatusBanner } from "@/app/components/StatusBanner";
import { bellWaits, cornerFor } from "@/src/ui/corner";
import { REPLAY_MAX_GAP_MS, replayTimeline } from "@/src/ui/replayTimeline";
import { metersFromFeed, sliceView } from "@/src/ui/sliceView";
import type { CampaignView } from "@/src/ui/types";
import { usePacedView } from "@/src/ui/usePacedView";
import { ActionBar } from "@/app/components/fight/ActionBar";
import { BellControl } from "@/app/components/fight/BellControl";

type Props = {
  featuredToken?: string | null;
};

type Bounds = { start: number; end: number };

function replayDateLabel(view: CampaignView): string {
  const at = view.huggedAt ?? view.createdAt ?? view.feed[0]?.at ?? 0;
  return new Date(at).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function ReplayPlayer({
  view,
  token,
  bounds,
}: {
  view: CampaignView;
  token: string;
  bounds: Bounds;
}) {
  const router = useRouter();
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [playing, setPlaying] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const [runtimeOpen, setRuntimeOpen] = useState(false);

  // Stored order and spacing, with long quiet stretches shortened.
  const timeline = useMemo(() => replayTimeline(view.feed), [view.feed]);
  const waits = useMemo(() => bellWaits(view.feed), [view.feed]);
  const duration = Math.max(1, timeline.duration);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let stopped = false;
    const tick = (now: number) => {
      const dt = (now - last) * speed;
      last = now;
      setElapsedMs((prev) => {
        const next = Math.min(duration, prev + dt);
        if (next >= duration && !stopped) {
          stopped = true;
          queueMicrotask(() => setPlaying(false));
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, duration]);

  const atEnd = elapsedMs >= duration;
  const cursorAt = atEnd ? bounds.end : timeline.realTimeAt(elapsedMs);
  const dateLabel = replayDateLabel(view);
  const visibleCount = view.feed.filter((e) => e.at <= cursorAt).length;
  // Job bars move with the clock between events; four updates a second is
  // enough for them.
  const cursorStep = Math.floor(cursorAt / 250);
  const timed = useMemo(() => {
    const at = atEnd ? bounds.end : (cursorStep + 1) * 250 - 1;
    return sliceView(
      view,
      view.feed.filter((e) => e.at <= at),
      at,
    );
    // visibleCount changes exactly when the visible events do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, visibleCount, cursorStep, atEnd, bounds.end]);
  // The same reading pace as the live screen; "Skip to end" turns it off.
  const sliced = usePacedView(timed, { speed, enabled: !skipped });
  const hugDone =
    sliced.status === "completed" ||
    sliced.feed.some((e) => e.kind === "hug.committed");
  const corner = cornerFor(sliced);
  const progress = Math.min(1, elapsedMs / duration);

  return (
    <main className="fight-page">
      <h1 className="sr-only">Season&apos;s Beatings: replay of a stored run</h1>
      <div className="pixel-frame tape">
        <p className="tape__label" role="status" data-testid="replay-banner">
          <b aria-hidden>REPLAY</b>
          Replay of a real run from {dateLabel}
          <span>
            {view.runId ? (
              <>
                run <abbr title={view.runId}>{view.runId.slice(0, 10)}…</abbr>
                {" · "}
              </>
            ) : null}
            stored feed only — nothing re-runs
            {timeline.shortened
              ? ` · waits over ${REPLAY_MAX_GAP_MS / 1000}s are shortened`
              : ""}
          </span>
        </p>

        <div className="tape__row" role="group" aria-label="Replay controls">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (elapsedMs >= duration) {
                setElapsedMs(0);
                setSkipped(false);
                setPlaying(true);
                return;
              }
              setPlaying((p) => !p);
            }}
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setSpeed(1)}
            aria-pressed={speed === 1}
          >
            1×
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setSpeed(2)}
            aria-pressed={speed === 2}
          >
            2×
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setPlaying(false);
              setSkipped(true);
              setElapsedMs(duration);
            }}
          >
            Skip to end
          </button>
          <div
            className="tape__progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            aria-label="Replay progress"
          >
            <div style={{ width: `${progress * 100}%` }} />
          </div>
          <Link href={`/punch/${token}`} className="btn btn-secondary">
            Live receipt
          </Link>
          <Link href="/" className="btn btn-secondary">
            Title
          </Link>
        </div>
      </div>

      <div className="fight-grid">
        <div className="fight-main">
          <Arena
            view={sliced}
            anticipation={false}
            meters={
              sliced.feed.length === view.feed.length ||
              metersFromFeed(sliced.feed) != null
            }
            commentary={!corner}
          >
            <ActionBar>
              {corner ? (
                <BellControl key={corner.forRound} corner={corner} mode="replay" waitedMs={waits.get(corner.forRound)} />
              ) : hugDone ? <p>Hug delivered · replay</p> : (
                <WatchLine round={sliced.round} source="stored" />
              )}
            </ActionBar>
            {corner && <Corner key={corner.forRound} view={sliced} corner={corner} />}
          </Arena>
          {corner ? null : (
            <RoundPresentation view={sliced} hugMoment={hugDone} />
          )}
          {hugDone ? (
            <Receipt
              view={view}
              token={token}
              onThrowAnother={() => router.push("/")}
              sharePathPrefix="replay"
            />
          ) : null}
        </div>
        <div className="fight-side">
          <RuntimePanel view={sliced} quietFeedLiveRegion />
        </div>
      </div>

      <div className="fight-drawer">
        <button
          type="button"
          className="btn btn-secondary w-full"
          aria-expanded={runtimeOpen}
          aria-controls="runtime-drawer"
          onClick={() => setRuntimeOpen((o) => !o)}
        >
          {runtimeOpen ? "Hide runtime panel" : "Show runtime panel"}
        </button>
        {runtimeOpen ? (
          <div id="runtime-drawer" className="fight-drawer-body mt-3">
            <RuntimePanel view={sliced} quietFeedLiveRegion />
          </div>
        ) : null}
      </div>
    </main>
  );
}

export function ReplayView({ featuredToken }: Props) {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const view = useQuery(
    api.campaigns.view,
    token ? { token } : "skip",
  ) as CampaignView | null | undefined;

  const bounds = useMemo(() => {
    if (!view?.feed.length) return null;
    const times = view.feed.map((e) => e.at);
    return { start: Math.min(...times), end: Math.max(...times) };
  }, [view]);

  if (view === undefined) {
    return (
      <main className="fight-loading">
        <div className="fight-loading__dots" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <p className="font-display text-[0.625rem] uppercase" role="status">
          Loading replay…
        </p>
      </main>
    );
  }

  if (view === null) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <StatusBanner
          title="Unknown replay"
          body="No campaign matches this link."
          featuredToken={featuredToken}
          primaryHref="/"
          primaryLabel="Title"
        />
      </main>
    );
  }

  if (view.status !== "completed") {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <StatusBanner
          title="Run not finished"
          body="Replay only plays completed campaigns. Open the live fight link instead."
          featuredToken={featuredToken}
          primaryHref={`/punch/${token}`}
          primaryLabel="Open live run"
        />
      </main>
    );
  }

  if (!bounds) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <StatusBanner
          title="Empty feed"
          body="This completed campaign has no runtime events to replay."
          featuredToken={featuredToken}
          primaryHref="/"
          primaryLabel="Title"
        />
      </main>
    );
  }

  return (
    <ReplayPlayer
      key={`${token}:${bounds.start}:${bounds.end}`}
      view={view}
      token={token}
      bounds={bounds}
    />
  );
}
