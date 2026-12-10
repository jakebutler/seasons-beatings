"use client";

import { useQuery } from "convex/react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";

export default function PunchPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const view = useQuery(api.campaigns.view, token ? { token } : "skip");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // One UUID per click, reused on retry
  const inputIdRef = useRef<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  async function submitInput(
    kind: "answer" | "cancel" | "jab" | "charge" | "combo" | "react",
    choice?: string,
  ) {
    if (!token) return;
    if (!inputIdRef.current) {
      inputIdRef.current = crypto.randomUUID();
    }
    const inputId = inputIdRef.current;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/input", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token,
          inputId,
          kind,
          ...(choice != null ? { choice } : {}),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          reason?: string;
        };
        throw new Error(body.reason ?? `input failed: ${res.status}`);
      }
      inputIdRef.current = null;
    } catch (err) {
      setError(err instanceof Error ? err.message : "unknown error");
    } finally {
      setPending(false);
    }
  }

  async function submitAnswer(choice: string) {
    return submitInput("answer", choice);
  }

  async function submitCancel() {
    return submitInput("cancel");
  }

  async function submitMash(kind: "jab" | "charge" | "combo") {
    // Fresh inputId every mash tap.
    inputIdRef.current = crypto.randomUUID();
    return submitInput(kind);
  }

  async function submitReact(choice: "loved" | "humbug") {
    inputIdRef.current = crypto.randomUUID();
    return submitInput("react", choice);
  }

  if (view === undefined) {
    return (
      <main style={{ fontFamily: "system-ui", padding: 24 }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (view === null) {
    return (
      <main style={{ fontFamily: "system-ui", padding: 24 }}>
        <p>No campaign for this token.</p>
      </main>
    );
  }

  const control = view.control;
  const promptEnabled =
    control.type === "prompt" && now >= control.enabledAt;

  return (
    <main style={{ fontFamily: "system-ui", padding: 24, maxWidth: 720 }}>
      <h1>Season&apos;s Beatings</h1>
      <p>
        Round {view.round}: {view.opponent.name}{" "}
        {view.mercy ? "(mercy)" : `attempt ${view.attempt}`}
      </p>
      <p>
        status={view.status}
        {view.abandonedReason ? ` (${view.abandonedReason})` : ""} spirit=
        {view.spirit} opponentHP={view.opponent.health}
      </p>

      <section>
        <h2>Control</h2>
        {control.type === "watch" ? <p>Watching…</p> : null}
        {control.type === "prompt" ? (
          <div>
            {control.hint ? <p>{control.hint}</p> : null}
            {!promptEnabled ? <p>Buttons enable shortly…</p> : null}
            <div style={{ display: "flex", gap: 8 }}>
              {control.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!promptEnabled || pending}
                  onClick={() => submitAnswer(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {control.type === "cancel" ? (
          <div>
            <p>
              Haymaker lands at{" "}
              {new Date(control.landsAt).toLocaleTimeString()} (
              {Math.max(0, Math.ceil((control.landsAt - now) / 1000))}s)
            </p>
            <button
              type="button"
              disabled={pending || now >= control.landsAt}
              onClick={() => submitCancel()}
            >
              Ring the alarm
            </button>
          </div>
        ) : null}
        {control.type === "mash" ? (
          <div>
            <p>
              Mash {control.kind}: {control.accepted}/{control.cap}
              {control.closesAt
                ? ` · closes in ${Math.max(0, Math.ceil((control.closesAt - now) / 1000))}s`
                : ""}
            </p>
            <button
              type="button"
              disabled={pending || control.accepted >= control.cap}
              onClick={() => submitMash(control.kind)}
            >
              {control.kind}
            </button>
          </div>
        ) : null}
        {control.type === "react" ? (
          <div>
            <p>Did you love the hug?</p>
            {view.finale ? (
              <p>
                Coach ({view.finale.variant}): {view.finale.pepTalk}
              </p>
            ) : null}
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                disabled={pending}
                onClick={() => submitReact("loved")}
              >
                Aww
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => submitReact("humbug")}
              >
                Bah humbug
              </button>
            </div>
          </div>
        ) : null}
        {error ? <p role="alert">{error}</p> : null}
      </section>

      <section>
        <h2>Evidence</h2>
        {view.evidence.length === 0 ? <p>None yet.</p> : null}
        <ul>
          {view.evidence.map((e) => (
            <li key={e.primitive}>
              r{e.primitive}: {e.status}{" "}
              <code>{JSON.stringify(e.facts)}</code>
              {e.runIds.length ? ` runs=${e.runIds.join(",")}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Feed</h2>
        <ol>
          {view.feed.map((event) => (
            <li key={event.seq}>
              #{event.seq} r{event.round} {event.kind}
              {event.step ? ` / ${event.step}` : ""}
              {event.runId ? ` run=${event.runId}` : ""}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
