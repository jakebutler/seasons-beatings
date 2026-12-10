"use client";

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

type Props = {
  featuredToken?: string | null;
};

function subscribeNoop() {
  return () => {};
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
    router.push(`/punch/${result.token}`);
  }

  if (gate?.kind === "capacity") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <StatusBanner
          title="The North Pole is at capacity"
          body="The daily campaign budget is spent. You can still watch a completed real run."
          featuredToken={featuredToken}
          onRetry={() => setGate(null)}
          retryLabel="Back to title"
        />
      </main>
    );
  }

  if (gate?.kind === "rate") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <StatusBanner
          title="Slow down, champ"
          body="This IP has started too many campaigns this hour. Wait a bit, or watch a real run."
          featuredToken={featuredToken}
          onRetry={() => setGate(null)}
          retryLabel="Back to title"
        />
      </main>
    );
  }

  return (
    <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(37,52,74,0.35) 3px, rgba(37,52,74,0.35) 4px)",
        }}
      />
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        <p className="mb-3 text-xs uppercase tracking-[0.25em] text-cyan">
          Inngest&apos;s Most Difficult Holiday Punch
        </p>
        <h1 className="font-display text-2xl text-gold sm:text-3xl md:text-4xl">
          Season&apos;s Beatings
        </h1>
        <p className="mt-4 max-w-md text-snow/85">
          One durable workflow. Twelve real primitives. The punch lands as a
          hug.
        </p>

        <div className="mt-8 flex w-full max-w-md flex-col gap-3">
          <button
            type="button"
            className="btn btn-primary w-full py-3 text-base"
            disabled={pending}
            onClick={() => begin("play")}
            autoFocus
          >
            {pending ? "Throwing…" : "Throw the punch"}
          </button>
          <div className="flex flex-col gap-3 sm:flex-row">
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
          <p className="mt-4 text-failure" role="alert">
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

        <p className="mt-10 text-sm text-steel">
          Independent hackathon entry, not an official Inngest product.
        </p>
        <p className="mt-2 text-xs text-steel/80">
          Autoplay submits through the same input route and is labelled on the
          fight screen.
        </p>
      </div>
    </main>
  );
}
