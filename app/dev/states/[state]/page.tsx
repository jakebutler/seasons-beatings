import { Suspense } from "react";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ state: string }> };

async function State({ params }: Props) {
  if (process.env.NODE_ENV !== "development") return notFound();
  const { isFixtureState } = await import("@/src/ui/fixtures");
  const { state } = await params;
  if (!isFixtureState(state)) notFound();
  const { FixtureScreen } = await import("./FixtureScreen");
  return <FixtureScreen key={state} state={state} />;
}

export default function FixturePage(props: Props) {
  // Fail before the Suspense boundary can stream a successful response.
  if (process.env.NODE_ENV !== "development") return notFound();
  return (
    <Suspense fallback={null}>
      <State {...props} />
    </Suspense>
  );
}
