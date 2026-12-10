"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { api } from "@/convex/_generated/api";
import { Arena } from "@/app/components/fight/Arena";
import { ControlArea } from "@/app/components/fight/ControlArea";
import { Corner } from "@/app/components/fight/Corner";
import { RoundPresentation } from "@/app/components/fight/RoundPresentation";
import { Receipt } from "@/app/components/receipt/Receipt";
import { RuntimePanel } from "@/app/components/runtime/RuntimePanel";
import { StatusBanner } from "@/app/components/StatusBanner";
import { cornerFor } from "@/src/ui/corner";
import { startPunch } from "@/src/ui/startPunch";
import {
  clearContinueToken,
  writeContinueToken,
} from "@/src/ui/tokenStorage";
import type { CampaignView } from "@/src/ui/types";
import { useAutoplay } from "@/src/ui/useAutoplay";
import { useCampaignInput } from "@/src/ui/useCampaignInput";
import { usePacedView } from "@/src/ui/usePacedView";
import { useRingInView } from "@/src/ui/useRingInView";

type Props = {
  featuredToken?: string | null;
};

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function PunchView({ featuredToken }: Props) {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const router = useRouter();
  const live = useQuery(
    api.campaigns.view,
    token ? { token } : "skip",
  ) as CampaignView | null | undefined;
  // What the screen shows: the stored feed at reading pace. Everything below
  // renders from it, and autoplay acts on it, so nothing is answered before
  // it has been on screen.
  const view = usePacedView(live);

  const { submit, pending, error, rejected, clearError } =
    useCampaignInput(token);
  const [anticipateAfterSeq, setAnticipateAfterSeq] = useState<number | null>(
    null,
  );
  const [runtimeOpen, setRuntimeOpen] = useState(false);
  const controlRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLDivElement>(null);
  const prevRoundRef = useRef<number | null>(null);

  const connectionLost = useSyncExternalStore(
    subscribeOnline,
    () => !navigator.onLine,
    () => false,
  );

  const liveMaxSeq = useMemo(() => {
    if (!live) return 0;
    return live.feed.reduce((m, e) => Math.max(m, e.seq), 0);
  }, [live]);
  const shownMaxSeq = useMemo(() => {
    if (!view) return 0;
    return view.feed.reduce((m, e) => Math.max(m, e.seq), 0);
  }, [view]);

  // From the press until an event stored after it reaches the screen.
  const anticipation =
    anticipateAfterSeq != null && shownMaxSeq <= anticipateAfterSeq;

  useEffect(() => {
    if (token) writeContinueToken(token);
  }, [token]);

  useEffect(() => {
    if (live === null) clearContinueToken();
  }, [live]);

  const autoplayOn = view?.mode === "autoplay" && view.status === "active";
  useAutoplay(Boolean(autoplayOn), view ?? null, submit);

  // Focus + polite announcement on round change (not every feed line).
  useEffect(() => {
    if (!view || view.status !== "active") return;
    if (prevRoundRef.current === view.round) return;
    const prev = prevRoundRef.current;
    prevRoundRef.current = view.round;
    if (prev == null) return;
    controlRef.current?.focus({ preventScroll: true });
    if (liveRef.current) {
      liveRef.current.textContent = `Round ${view.round} of 12 — ${view.opponent.name}`;
    }
  }, [view]);

  useEffect(() => {
    if (!view) return;
    const cleared = view.feed.some(
      (e) =>
        e.round === view.round &&
        (e.kind === "evidence.written" || e.kind === "round.cleared"),
    );
    if (cleared && liveRef.current) {
      const row = view.evidence.find((e) => e.primitive === view.round);
      if (row) {
        liveRef.current.textContent = `Round ${view.round} ${row.status}`;
      }
    }
  }, [view]);

  const markAnticipate = useCallback(() => {
    setAnticipateAfterSeq(liveMaxSeq);
  }, [liveMaxSeq]);

  const onAnswer = useCallback(
    async (choice: string) => {
      markAnticipate();
      await submit("answer", choice);
    },
    [submit, markAnticipate],
  );
  const onCancel = useCallback(async () => {
    markAnticipate();
    await submit("cancel");
  }, [submit, markAnticipate]);
  const onMash = useCallback(
    async (kind: "jab" | "charge" | "combo") => {
      markAnticipate();
      await submit(kind, undefined, { freshId: true });
    },
    [submit, markAnticipate],
  );
  const onRing = useCallback(async () => {
    await submit("bell");
  }, [submit]);
  const onReact = useCallback(
    async (choice: "loved" | "humbug") => {
      await submit("react", choice, { freshId: true });
    },
    [submit],
  );

  const throwAnother = useCallback(async () => {
    const result = await startPunch("play");
    if ("token" in result) {
      writeContinueToken(result.token);
      router.push(`/punch/${result.token}`);
      return;
    }
    router.push("/");
  }, [router]);

  const hugDone = useMemo(() => {
    if (!view) return false;
    return (
      view.status === "completed" ||
      view.feed.some((e) => e.kind === "hug.committed")
    );
  }, [view]);

  const corner = useMemo(() => (view ? cornerFor(view) : null), [view]);
  const cornerRound = corner?.forRound ?? null;
  useRingInView(cornerRound);

  // The corner is announced once, when it opens.
  useEffect(() => {
    if (cornerRound == null || !liveRef.current) return;
    liveRef.current.textContent =
      cornerRound === 1
        ? "The workflow is waiting for the bell before round 1."
        : `Round ${cornerRound - 1} is over. The workflow is waiting for the bell before round ${cornerRound}.`;
  }, [cornerRound]);

  if (view === undefined) {
    return (
      <main className="fight-loading">
        <div className="fight-loading__dots" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <p className="font-display text-[0.625rem] uppercase" role="status">
          Loading the punch…
        </p>
      </main>
    );
  }

  if (view === null) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <StatusBanner
          title="Unknown token"
          body="No campaign matches this link. It may be mistyped or from another deployment."
          featuredToken={featuredToken}
          primaryHref="/"
          primaryLabel="Throw another"
        />
      </main>
    );
  }

  if (view.status === "abandoned") {
    const idle = view.abandonedReason === "idle";
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
        <StatusBanner
          title={idle ? "Abandoned — idle" : "Abandoned — outage"}
          body={
            idle
              ? "No input for too long. The run stopped so idle tabs do not burn quota."
              : "The workflow failed for good. The onFailure handler marked this campaign abandoned."
          }
          featuredToken={featuredToken}
          onRetry={() => void throwAnother()}
          retryLabel="Throw another"
        />
        <div className="fight-drawer-body w-full max-w-3xl">
          <RuntimePanel view={view} />
        </div>
      </main>
    );
  }

  return (
    <main className="fight-page">
      <h1 className="sr-only">Season&apos;s Beatings: the fight</h1>
      <div ref={liveRef} className="sr-only" aria-live="polite" aria-atomic="true" />

      {connectionLost ? (
        <div className="pixel-frame fight-alert fight-alert--fail" role="alert">
          <span>Connection lost. Reconnecting when the network returns…</span>
          <Link href="/">Title</Link>
        </div>
      ) : null}

      {rejected || error ? (
        <div className="pixel-frame fight-alert" role="alert">
          <span>{rejected ? `Input rejected: ${error}` : error}</span>
          <button type="button" onClick={clearError}>
            Dismiss
          </button>
          <Link href="/">Throw another</Link>
        </div>
      ) : null}

      <div className="fight-grid">
        <div className="fight-main">
          <Arena
            view={view}
            anticipation={anticipation}
            commentary={!corner || hugDone}
          >
            {hugDone ? null : corner ? (
              <Corner
                key={corner.forRound}
                view={view}
                corner={corner}
                mode={view.mode === "autoplay" ? "autoplay" : "play"}
                pending={pending}
                onRing={onRing}
              />
            ) : (
              <div
                className="panel controls"
                ref={controlRef}
                tabIndex={-1}
                aria-label="Controls"
              >
                <ControlArea
                  control={view.control}
                  round={view.round}
                  pending={pending}
                  onAnswer={onAnswer}
                  onCancel={onCancel}
                  onMash={onMash}
                  onReact={onReact}
                  anticipation={anticipation}
                />
              </div>
            )}
          </Arena>

          {hugDone ? (
            <>
              <RoundPresentation view={view} hugMoment />
              <Receipt
                view={view}
                token={token}
                pending={pending}
                onReact={onReact}
                onThrowAnother={() => void throwAnother()}
              />
            </>
          ) : corner ? null : (
            <RoundPresentation view={view} hugMoment={false} />
          )}
        </div>

        <div className="fight-side">
          <RuntimePanel view={view} />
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
            <RuntimePanel view={view} />
          </div>
        ) : null}
      </div>
    </main>
  );
}
