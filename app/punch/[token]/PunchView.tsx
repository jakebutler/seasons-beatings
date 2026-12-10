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
import { RoundPresentation } from "@/app/components/fight/RoundPresentation";
import { Receipt } from "@/app/components/receipt/Receipt";
import { RuntimePanel } from "@/app/components/runtime/RuntimePanel";
import { StatusBanner } from "@/app/components/StatusBanner";
import { startPunch } from "@/src/ui/startPunch";
import {
  clearContinueToken,
  writeContinueToken,
} from "@/src/ui/tokenStorage";
import type { CampaignView } from "@/src/ui/types";
import { useAutoplay } from "@/src/ui/useAutoplay";
import { useCampaignInput } from "@/src/ui/useCampaignInput";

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
  const view = useQuery(
    api.campaigns.view,
    token ? { token } : "skip",
  ) as CampaignView | null | undefined;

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

  const maxSeq = useMemo(() => {
    if (!view) return 0;
    return view.feed.reduce((m, e) => Math.max(m, e.seq), 0);
  }, [view]);

  const anticipation =
    anticipateAfterSeq != null && maxSeq <= anticipateAfterSeq;

  useEffect(() => {
    if (token) writeContinueToken(token);
  }, [token]);

  useEffect(() => {
    if (view === null) clearContinueToken();
  }, [view]);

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
    setAnticipateAfterSeq(maxSeq);
  }, [maxSeq]);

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

  if (view === undefined) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <p className="text-steel" role="status">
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
        <div className="w-full max-w-3xl">
          <RuntimePanel view={view} />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 p-3 md:p-4">
      <div ref={liveRef} className="sr-only" aria-live="polite" aria-atomic="true" />

      {connectionLost ? (
        <div
          className="rounded border border-failure/60 bg-failure/10 px-3 py-2 text-sm text-failure"
          role="alert"
        >
          Connection lost. Reconnecting when the network returns…
          <Link href="/" className="ml-2 underline">
            Title
          </Link>
        </div>
      ) : null}

      {rejected || error ? (
        <div
          className="rounded border border-retry/60 bg-retry/10 px-3 py-2 text-sm text-retry"
          role="alert"
        >
          {rejected ? `Input rejected: ${error}` : error}
          <button
            type="button"
            className="ml-3 underline"
            onClick={clearError}
          >
            Dismiss
          </button>
          <Link href="/" className="ml-3 underline">
            Throw another
          </Link>
        </div>
      ) : null}

      <div className="grid flex-1 gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-h-0 flex-col gap-3">
          <Arena view={view} anticipation={anticipation} />
          {!hugDone ? <RoundPresentation view={view} hugMoment={false} /> : null}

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
          ) : (
            <div
              className="panel p-4"
              ref={controlRef}
              tabIndex={-1}
              aria-label="Controls"
            >
              <ControlArea
                control={view.control}
                pending={pending}
                onAnswer={onAnswer}
                onCancel={onCancel}
                onMash={onMash}
                onReact={onReact}
                anticipation={anticipation}
              />
            </div>
          )}
        </div>

        <div className="hidden min-h-[28rem] lg:block">
          <RuntimePanel view={view} />
        </div>
      </div>

      <div className="lg:hidden">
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
          <div id="runtime-drawer" className="mt-2 max-h-[55dvh] overflow-y-auto">
            <RuntimePanel view={view} />
          </div>
        ) : null}
      </div>
    </main>
  );
}
