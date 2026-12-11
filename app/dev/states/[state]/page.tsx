import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ state: string }> };

async function fixtureTime() {
  await connection();
  const configured = process.env.LAYOUT_FIXTURE_TIME;
  return configured ? Date.parse(configured) : Date.now();
}

async function State({ params }: Props) {
  if (process.env.NODE_ENV !== "development") return notFound();
  const { campaignFixture, isFixtureState } = await import("@/src/ui/fixtures");
  const { state } = await params;
  if (!isFixtureState(state)) notFound();
  const { FixtureScreen } = await import("./FixtureScreen");
  const view =
    state === "capacity" || state === "rate-limit"
      ? null
      : campaignFixture(state, await fixtureTime());
  return <FixtureScreen key={state} state={state} view={view} />;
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
