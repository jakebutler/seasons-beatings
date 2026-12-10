import { Suspense } from "react";
import { PunchView } from "./PunchView";

// The token is only known at request time, so the client view streams in under Suspense
// (Next 16 Cache Components refuses to prerender useParams() outside a boundary).
export default function PunchPage() {
  return (
    <Suspense fallback={<p>Loading the punch…</p>}>
      <PunchView />
    </Suspense>
  );
}
