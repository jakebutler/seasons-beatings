"use client";

import { useCallback, useRef, useState } from "react";

export type InputKind =
  | "answer"
  | "cancel"
  | "jab"
  | "charge"
  | "combo"
  | "react"
  | "bell";

/**
 * Submit player input through /api/input. One UUID per click, reused on retry.
 * Mash taps always mint a fresh id.
 */
export function useCampaignInput(token: string | undefined) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [rejected, setRejected] = useState(false);
  const inputIdRef = useRef<string | null>(null);

  const submit = useCallback(
    async (kind: InputKind, choice?: string, opts?: { freshId?: boolean }) => {
      if (!token) return { ok: false as const };
      if (opts?.freshId || !inputIdRef.current) {
        inputIdRef.current = crypto.randomUUID();
      }
      const inputId = inputIdRef.current;
      setPending(true);
      setError(null);
      setRejected(false);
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
          const reason = body.reason ?? `input failed: ${res.status}`;
          setRejected(true);
          setError(reason);
          return { ok: false as const, reason };
        }
        inputIdRef.current = null;
        return { ok: true as const };
      } catch (err) {
        const message = err instanceof Error ? err.message : "connection lost";
        setError(message);
        return { ok: false as const, reason: message };
      } finally {
        setPending(false);
      }
    },
    [token],
  );

  const clearError = useCallback(() => {
    setError(null);
    setRejected(false);
  }, []);

  return { submit, pending, error, rejected, clearError };
}
