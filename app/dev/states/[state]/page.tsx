import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isFixtureState } from "@/src/ui/fixtures";
import { FixtureScreen } from "./FixtureScreen";
import "./fixtures.css";

type Props = { params: Promise<{ state: string }> };

async function State({ params }: Props) {
  const { state } = await params;
  if (!isFixtureState(state)) notFound();
  return <FixtureScreen key={state} state={state} />;
}

export default function FixturePage(props: Props) {
  if (
    process.env.NODE_ENV !== "development" &&
    process.env.E2E_FIXTURES !== "1"
  )
    notFound();
  return (
    <>
      <p className="fixture-label">Fixture, not a run</p>
      <Suspense fallback={null}>
        <State {...props} />
      </Suspense>
    </>
  );
}
