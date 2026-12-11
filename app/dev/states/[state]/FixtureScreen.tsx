"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { FightScreen } from "@/app/components/fight/FightScreen";
import { TitleGate } from "@/app/components/TitleScreen";
import {
  campaignFixture,
  fightStates,
  statusStates,
  type FixtureState,
} from "@/src/ui/fixtures";

import "./fixtures.css";

const noop = () => {};
const subscribe = () => noop;
const client = () => true;
const server = () => false;

function Snapshot({
  state,
  backToTitle,
}: {
  state: Exclude<FixtureState, "capacity" | "rate-limit">;
  backToTitle: () => void;
}) {
  const [view] = useState(() => campaignFixture(state, Date.now()));
  const [rejected, setRejected] = useState(state === "input-rejected");
  return (
    <FightScreen
      view={view}
      connectionLost={state === "connection-lost"}
      rejected={rejected}
      error={rejected ? "not-open" : null}
      clearError={() => setRejected(false)}
      onAnswer={noop}
      onReact={noop}
      onCancel={noop}
      onMash={noop}
      onRing={noop}
      throwAnother={backToTitle}
    />
  );
}

export function FixtureScreen({ state }: { state: FixtureState }) {
  const router = useRouter();
  const backToTitle = () => router.push("/");
  // Start fixture clocks when a browser opens the page, including after a cached navigation.
  const ready = useSyncExternalStore(subscribe, client, server);
  return (
    <>
      <p className="fixture-label">Fixture, not a run</p>
      {state === "capacity" || state === "rate-limit" ? (
        <TitleGate
          kind={state === "capacity" ? "capacity" : "rate"}
          onBack={backToTitle}
        />
      ) : (
        ready && <Snapshot state={state} backToTitle={backToTitle} />
      )}
      <details className="fixture-index">
        <summary>Browse fixture states</summary>
        <nav aria-label="Fixture states">
          <ul>
            {[...fightStates, ...statusStates].map((name) => (
              <li key={name}>
                <Link href={`/dev/states/${name}`} prefetch={false}>
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </details>
    </>
  );
}
