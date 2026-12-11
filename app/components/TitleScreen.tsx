"use client";

import { paceQuery } from "@/src/ui/pace";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { startPunch } from "@/src/ui/startPunch";
import {
  clearContinueToken,
  readContinueToken,
  writeContinueToken,
} from "@/src/ui/tokenStorage";
import type { PunchStartError } from "@/src/ui/types";
import { StatusBanner } from "./StatusBanner";
import { FightCard } from "./title/FightCard";
import { HeroStage } from "./title/HeroStage";

type Props = {
  featuredToken?: string | null;
};

function subscribeNoop() {
  return () => {};
}

function Snow() {
  return (
    <div className="title-snow" aria-hidden>
      <div className="title-snow__layer title-snow__layer--far" />
      <div className="title-snow__layer title-snow__layer--near" />
    </div>
  );
}

export function TitleScreen({ featuredToken }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [storageEpoch, setStorageEpoch] = useState(0);
  const continueToken = useSyncExternalStore(
    subscribeNoop,
    () => {
      void storageEpoch;
      return readContinueToken();
    },
    () => null,
  );
  const [gate, setGate] = useState<PunchStartError | null>(null);

  async function begin(mode: "play" | "autoplay") {
    setPending(true);
    setGate(null);
    const result = await startPunch(mode);
    setPending(false);
    if ("error" in result) {
      setGate(result.error);
      return;
    }
    writeContinueToken(result.token);
    setStorageEpoch((n) => n + 1);
    const pace = mode === "autoplay" ? paceQuery(window.location.search) : "";
    router.push(`/punch/${result.token}${pace}`);
  }

  if (gate?.kind === "capacity" || gate?.kind === "rate") {
    return <TitleGate kind={gate.kind} featuredToken={featuredToken} onBack={() => setGate(null)} />;
  }

  return (
    <main className="title-screen">
      <Snow />
      <div className="title-screen__inner">
        <p className="title-eyebrow font-data">
          Inngest&apos;s Most Difficult Holiday Punch
        </p>
        <h1 className="wordmark">
          <span>Season&apos;s</span> <span>Beatings</span>
        </h1>

        <HeroStage />

        <p className="title-pitch">
          <span>One durable workflow. Twelve real primitives.</span>{" "}
          <span className="title-pitch__hook">
            Find out what it really takes to stop the baddies trying to spoil
            the holidays.
          </span>
        </p>

        <div className="title-actions">
          <button
            type="button"
            className="btn btn-primary title-actions__primary"
            disabled={pending}
            onClick={() => begin("play")}
            autoFocus
          >
            {pending ? "Throwing…" : "Throw the punch"}
          </button>
          <div className="title-actions__row">
            <button
              type="button"
              className="btn btn-secondary flex-1"
              disabled={pending}
              onClick={() => begin("autoplay")}
              aria-label="Watch it throw itself (autoplay)"
            >
              Watch it throw itself
            </button>
            {continueToken ? (
              <Link
                href={`/punch/${continueToken}`}
                className="btn btn-secondary flex-1"
              >
                Continue
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn-secondary flex-1"
                disabled
                title="No saved run in this browser"
              >
                Continue
              </button>
            )}
          </div>
        </div>

        {gate?.kind === "network" || gate?.kind === "other" ? (
          <p className="title-error" role="alert">
            <span className="led led-fail" aria-hidden />{" "}
            {gate.message}
            {continueToken ? (
              <>
                {" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    clearContinueToken();
                    setStorageEpoch((n) => n + 1);
                  }}
                >
                  Clear saved run
                </button>
              </>
            ) : null}
          </p>
        ) : null}

        <FightCard />

        <footer className="title-foot">
          <p>Independent hackathon entry, not an official Inngest product.</p>
          <p className="text-faint">
            Autoplay submits through the same input route and is labelled on
            the fight screen.
          </p>
        </footer>
      </div>
    </main>
  );
}

export function TitleGate({ kind, featuredToken, onBack }: {
  kind: "capacity" | "rate";
  featuredToken?: string | null;
  onBack: () => void;
}) {
  const capacity = kind === "capacity";
  return (
    <main className="title-screen title-screen--gate">
      <Snow />
      <StatusBanner
        title={capacity ? "The North Pole is at capacity" : "Slow down, champ"}
        body={capacity
          ? "The daily campaign budget is spent. You can still watch a completed real run."
          : "This IP has started too many campaigns this hour. Wait a bit, or watch a real run."}
        featuredToken={featuredToken}
        onRetry={onBack}
        retryLabel="Back to title"
      />
    </main>
  );
}
