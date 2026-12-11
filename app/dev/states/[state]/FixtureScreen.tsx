"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { FightScreen } from "@/app/components/fight/FightScreen";
import { TitleGate } from "@/app/components/TitleScreen";
import {
  sceneStates,
  fightStates,
  statusStates,
  type FixtureState,
} from "@/src/ui/fixtures/states";
import type { CampaignView } from "@/src/ui/types";

import "./fixtures.css";

const noop = () => {};
const subscribe = () => noop;
const client = () => true;
const server = () => false;

function Snapshot({
  state,
  view,
  backToTitle,
}: {
  state: Exclude<FixtureState, "capacity" | "rate-limit">;
  view: CampaignView;
  backToTitle: () => void;
}) {
  const [rejected, setRejected] = useState(state === "input-rejected");
  const [bellCalls, setBellCalls] = useState(0);
  return (
    <div data-fixture-bell-calls={bellCalls}>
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
      onRing={() => setBellCalls((n) => n + 1)}
      throwAnother={backToTitle}
    />
    </div>
  );
}

export function FixtureScreen({
  state,
  view,
}: {
  state: FixtureState;
  view: CampaignView | null;
}) {
  const ready = useSyncExternalStore(subscribe, client, server);
  const router = useRouter();
  const backToTitle = () => router.push("/");
  return (
    <>
      <p className="fixture-label">Fixture, not a run</p>
      {state === "capacity" || state === "rate-limit" ? (
        <TitleGate
          kind={state === "capacity" ? "capacity" : "rate"}
          onBack={backToTitle}
        />
      ) : (
        ready &&
        view && <Snapshot view={view} state={state} backToTitle={backToTitle} />
      )}
      <details className="fixture-index">
        <summary>Browse fixture states</summary>
        <nav aria-label="Fixture states">
          <ul>
            {[...fightStates, ...sceneStates, ...statusStates].map((name) => (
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
