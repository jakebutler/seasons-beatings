"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CampaignView } from "@/src/ui/types";
import { hugCommitted, receiptIsReady } from "@/src/ui/stageScene";
import { ActionBar } from "./ActionBar";
import { BellControl } from "./BellControl";
import { Arena } from "@/app/components/fight/Arena";
import { ControlArea } from "@/app/components/fight/ControlArea";
import { Corner } from "@/app/components/fight/Corner";
import { Receipt } from "@/app/components/receipt/Receipt";
import { RuntimePanel } from "@/app/components/runtime/RuntimePanel";
import { StatusBanner } from "@/app/components/StatusBanner";
import { useRingInView } from "@/src/ui/useRingInView";
import { comparisonFor } from "@/src/ui/comparison";
import { cornerFor } from "@/src/ui/corner";

type Props = {
  view: CampaignView;
  token?: string;
  featuredToken?: string | null;
  pending?: boolean;
  anticipation?: boolean;
  connectionLost?: boolean;
  rejected?: boolean;
  error?: string | null;
  onAnswer: (choice: string) => void;
  onCancel: () => void;
  onMash: (kind: "jab" | "charge" | "combo") => void;
  onReact: (choice: "loved" | "humbug") => void;
  onRing: () => void | Promise<{ ok: boolean } | void>;
  clearError: () => void;
  throwAnother: () => void;
};

export function FightScreen({
  view,
  token,
  featuredToken,
  pending = false,
  anticipation = false,
  connectionLost,
  rejected,
  error,
  clearError,
  onAnswer,
  onCancel,
  onMash,
  onReact,
  onRing,
  throwAnother,
}: Props) {
  const [runtimeOpen, setRuntimeOpen] = useState(false);
  const [holdRequest, setHoldRequest] = useState(0);
  const controlRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLDivElement>(null);
  const prevRoundRef = useRef<number | null>(null);
  const hugDone = hugCommitted(view);
  const awaitingReaction =
    hugDone && Boolean(view.finale && !view.finale.reaction);
  const corner = cornerFor(view);
  const cornerRound = corner?.forRound;
  const fightMain = useRingInView(
    cornerRound,
    view.status === "active" ? view.round : null,
  );
  const recapRow =
    corner?.recapRound != null
      ? view.evidence.find(
          (e) => e.primitive === corner.recapRound && e.status === "observed",
        )
      : undefined;
  const recap = recapRow
    ? comparisonFor(recapRow.primitive, recapRow.facts)
    : null;
  const control = view.control;
  const actionPending = corner
    ? corner.bell != null && corner.rungAt == null && !corner.timedOut
    : awaitingReaction ||
      control.type === "prompt" ||
      control.type === "cancel" ||
      (control.type === "mash" && control.accepted < control.cap);
  const expiresAt =
    control.type === "cancel"
      ? control.landsAt
      : control.type === "mash"
        ? control.closesAt
        : undefined;

  // Focus + polite announcement on round change (not every feed line).
  useEffect(() => {
    if (view.status !== "active") return;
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

  // The corner is announced once, when it opens.
  useEffect(() => {
    if (cornerRound == null || !liveRef.current) return;
    liveRef.current.textContent =
      cornerRound === 1
        ? "The workflow is waiting for the bell before round 1."
        : `Round ${cornerRound - 1} is over. The workflow is waiting for the bell before round ${cornerRound}.`;
  }, [cornerRound]);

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
      <div
        ref={liveRef}
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
      />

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
        <div className="fight-main" ref={fightMain}>
          <Arena
            view={view}
            anticipation={anticipation}
            commentary={!corner || hugDone}
          >
            <ActionBar actionPending={actionPending} expiresAt={expiresAt}>
              <div
                ref={controlRef}
                tabIndex={-1}
                aria-label="Controls"
                role="group"
              >
                {corner ? (
                  <BellControl
                    key={corner.forRound}
                    corner={corner}
                    mode={view.mode}
                    pending={pending}
                    holdRequest={holdRequest}
                    recap={recap ? recap.without + recap.here : ""}
                    onRing={onRing}
                  />
                ) : hugDone && !awaitingReaction ? (
                  <p>Hug delivered.</p>
                ) : (
                  <ControlArea
                    control={
                      awaitingReaction ? { type: "react" } : view.control
                    }
                    round={view.round}
                    pending={pending}
                    onAnswer={onAnswer}
                    onCancel={onCancel}
                    onMash={onMash}
                    onReact={onReact}
                    anticipation={anticipation}
                  />
                )}
              </div>
            </ActionBar>
            {corner && (
              <Corner key={corner.forRound} view={view} corner={corner} onExpand={view.mode === "autoplay" ? () => setHoldRequest((n) => n + 1) : undefined} />
            )}
          </Arena>

          {receiptIsReady(view) ? (
            <Receipt
              view={view}
              token={token}
              onThrowAnother={() => void throwAnother()}
            />
          ) : null}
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
