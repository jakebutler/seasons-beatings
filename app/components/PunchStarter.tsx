"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function PunchStarter() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function startPunch(mode: "play" | "autoplay") {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/punch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (!res.ok) {
        throw new Error(`punch failed: ${res.status}`);
      }
      const body = (await res.json()) as { token: string };
      router.push(`/punch/${body.token}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "unknown error");
    } finally {
      setPending(false);
    }
  }

  return (
    <main style={{ fontFamily: "system-ui", padding: 24, maxWidth: 640 }}>
      <h1>Season&apos;s Beatings</h1>
      <p>One punch through the workflow rounds.</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          onClick={() => startPunch("play")}
          disabled={pending}
        >
          {pending ? "Throwing…" : "Throw a punch"}
        </button>
        <button
          type="button"
          onClick={() => startPunch("autoplay")}
          disabled={pending}
        >
          Watch it throw itself
        </button>
      </div>
      {error ? <p role="alert">{error}</p> : null}
    </main>
  );
}
