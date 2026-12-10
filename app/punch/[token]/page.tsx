import { Suspense } from "react";
import { PunchView } from "./PunchView";

// The token is only known at request time, so the client view streams in under Suspense
// (Next 16 Cache Components refuses to prerender useParams() outside a boundary).
export default function PunchPage() {
  const featuredToken = process.env.FEATURED_REPLAY_TOKEN ?? null;
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center p-8">
          <p className="text-steel">Loading the punch…</p>
        </main>
      }
    >
      <PunchView featuredToken={featuredToken} />
    </Suspense>
  );
}
