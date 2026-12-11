"use client";

import { useQuery } from "convex/react";
import { useParams, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { api } from "@/convex/_generated/api";
import { FightScreen } from "@/app/components/fight/FightScreen";
import { StatusBanner } from "@/app/components/StatusBanner";
import { startPunch } from "@/src/ui/startPunch";
import { clearContinueToken, writeContinueToken } from "@/src/ui/tokenStorage";
import type { CampaignView } from "@/src/ui/types";
import { useAutoplay } from "@/src/ui/useAutoplay";
import { useCampaignInput } from "@/src/ui/useCampaignInput";
import { usePacedView } from "@/src/ui/usePacedView";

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

function useFightData() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const router = useRouter();
  const live = useQuery(api.campaigns.view, token ? { token } : "skip") as
    CampaignView | null | undefined;
  // What the screen shows: the stored feed at reading pace. Everything below
  // renders from it, and autoplay acts on it, so nothing is answered before
  // it has been on screen.
  const view = usePacedView(live);

  const { submit, pending, error, rejected, clearError } =
    useCampaignInput(token);
  const [anticipateAfterSeq, setAnticipateAfterSeq] = useState<number | null>(
    null,
  );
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

  return {
    view,
    token,
    pending,
    anticipation,
    error,
    rejected,
    connectionLost,
    clearError,
    onAnswer,
    onCancel,
    onMash,
    onRing,
    onReact,
    throwAnother,
  };
}

export function PunchView({ featuredToken }: Props) {
  const { view, ...screen } = useFightData();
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

  return <FightScreen view={view} featuredToken={featuredToken} {...screen} />;
}
