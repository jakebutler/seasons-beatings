"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";

export function PunchStarter() {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const view = useQuery(
    api.campaigns.view,
    token ? { token } : "skip",
  );

  async function startPunch() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/punch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "play" }),
      });
      if (!res.ok) {
        throw new Error(`punch failed: ${res.status}`);
      }
      const body = (await res.json()) as { token: string };
      setToken(body.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "unknown error");
    } finally {
      setPending(false);
    }
  }

  return (
    <main style={{ fontFamily: "system-ui", padding: 24, maxWidth: 640 }}>
      <h1>Season&apos;s Beatings</h1>
      <p>M0 foundation: start a punch and watch the runtime feed.</p>
      <button type="button" onClick={startPunch} disabled={pending}>
        {pending ? "Throwing…" : "Throw a punch"}
      </button>
      {error ? <p role="alert">{error}</p> : null}
      {token ? (
        <p>
          token: <code>{token}</code>
        </p>
      ) : null}
      {view === undefined && token ? <p>Loading feed…</p> : null}
      {view === null ? <p>No campaign for this token.</p> : null}
      {view ? (
        <section>
          <h2>Runtime feed</h2>
          <p>
            status={view.status} round={view.round} mode={view.mode}
          </p>
          <ol>
            {view.feed.map((event) => (
              <li key={event.seq}>
                #{event.seq} {event.kind}
                {event.step ? ` / ${event.step}` : ""}
                {event.runId ? ` run=${event.runId}` : ""}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </main>
  );
}
