import { Suspense } from "react";
import { ReplayView } from "./ReplayView";

export default function ReplayPage() {
  const featuredToken = process.env.FEATURED_REPLAY_TOKEN ?? null;
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center p-8">
          <p className="text-steel">Loading replay…</p>
        </main>
      }
    >
      <ReplayView featuredToken={featuredToken} />
    </Suspense>
  );
}
