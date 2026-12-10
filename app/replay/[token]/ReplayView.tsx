"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { Arena } from "@/app/components/fight/Arena";
import { RoundPresentation } from "@/app/components/fight/RoundPresentation";
import { Receipt } from "@/app/components/receipt/Receipt";
import { RuntimePanel } from "@/app/components/runtime/RuntimePanel";
import { StatusBanner } from "@/app/components/StatusBanner";
import { ROUND_TABLE } from "@/src/domain/rounds";
import type { CampaignView, RuntimeFeedEvent } from "@/src/ui/types";

type Props = {
  featuredToken?: string | null;
};

type Bounds = { start: number; end: number };

function evidenceFromFeed(
  full: CampaignView,
  visibleFeed: RuntimeFeedEvent[],
): CampaignView["evidence"] {
  const written = new Set<number>();
  for (const e of visibleFeed) {
    if (e.kind !== "evidence.written") continue;
    // Evidence events are filed under their primitive's round.
    if (e.round >= 1 && e.round <= 12) written.add(e.round);
  }
  return full.evidence.filter((row) => written.has(row.primitive));
}

function sliceView(
  full: CampaignView,
  visibleFeed: RuntimeFeedEvent[],
  cursorAt: number,
): CampaignView {
  const maxRound =
    visibleFeed.reduce((m, e) => Math.max(m, e.round), 0) || 1;
  const useFullEvidence =
    full.status === "completed" && visibleFeed.length === full.feed.length;
  const hugSeen = visibleFeed.some((e) => e.kind === "hug.committed");

  const jobs = (full.jobs ?? []).map((j) => {
    if (j.startedAt != null && j.startedAt > cursorAt) {
      return {
        ...j,
        status: "pending" as const,
        startedAt: undefined,
        endedAt: undefined,
        attempts: 0,
      };
    }
    if (j.endedAt != null && j.endedAt > cursorAt) {
      return {
        ...j,
        status: "running" as const,
        endedAt: undefined,
      };
    }
    return j;
  });

  const roundsSeen = new Set(visibleFeed.map((e) => e.round));
  const inputsVisible = (full.inputs ?? []).filter((row) =>
    roundsSeen.has(row.round),
  );

  const releaseDone = jobs.some(
    (j) => j.kind === "charge-release" && j.status === "done",
  );
  const inputs = inputsVisible.map((row) => {
    if (row.kind !== "charge" || releaseDone) return row;
    if (row.status === "superseded" || row.status === "applied") {
      return { ...row, status: "accepted" as const };
    }
    return row;
  });

  const round = Math.min(Math.max(1, maxRound), 12);
  // Who stands in the ring is fixed per round. Their health and Mike's spirit
  // at this moment are not in the stored feed, so the HUD leaves them out
  // until the slice reaches the end (see `meters` below).
  const def = ROUND_TABLE.find((r) => r.n === round);

  return {
    ...full,
    status: hugSeen || useFullEvidence ? "completed" : "active",
    round,
    opponent: def
      ? { ...full.opponent, id: def.opponentId, name: def.opponentName }
      : full.opponent,
    control: hugSeen ? { type: "react" } : { type: "watch" },
    feed: visibleFeed,
    evidence: useFullEvidence
      ? full.evidence
      : evidenceFromFeed(full, visibleFeed),
    jobs,
    inputs,
    finale: hugSeen ? full.finale : undefined,
  };
}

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
  const [runtimeOpen, setRuntimeOpen] = useState(false);

  const duration = Math.max(1, bounds.end - bounds.start);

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

  const cursorAt = bounds.start + Math.min(duration, elapsedMs);
  const dateLabel = replayDateLabel(view);
  const visibleFeed = view.feed.filter((e) => e.at <= cursorAt);
  const sliced = sliceView(view, visibleFeed, cursorAt);
  const hugDone =
    sliced.status === "completed" ||
    sliced.feed.some((e) => e.kind === "hug.committed");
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
          </span>
        </p>

        <div className="tape__row" role="group" aria-label="Replay controls">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (elapsedMs >= duration) {
                setElapsedMs(0);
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
            meters={visibleFeed.length === view.feed.length}
          />
          <RoundPresentation view={sliced} hugMoment={hugDone} />
          {hugDone ? (
            <Receipt
              view={view}
              token={token}
              pending
              onReact={() => {}}
              onThrowAnother={() => router.push("/")}
              sharePathPrefix="replay"
            />
          ) : (
            <div className="panel controls" aria-live="polite">
              <p className="flex items-center gap-2 text-dim">
                <span className="led led-on" aria-hidden />
                Watching stored events…
              </p>
            </div>
          )}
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
