import type { PunchStartError } from "./types";
import { setPace } from "./pace";

export async function startPunch(
  mode: "play" | "autoplay",
): Promise<{ token: string } | { error: PunchStartError }> {
  try {
    const res = await fetch("/api/punch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode }),
    });
    if (res.status === 429) {
      const body = (await res.json().catch(() => ({}))) as { reason?: string };
      if (body.reason === "capacity") {
        return { error: { kind: "capacity" } };
      }
      if (body.reason === "rate") {
        return { error: { kind: "rate" } };
      }
      return { error: { kind: "rate" } };
    }
    if (!res.ok) {
      return {
        error: {
          kind: "other",
          message: `Could not start: ${res.status}`,
        },
      };
    }
    const body = (await res.json()) as { token: string };
    // The title navigates to a new URL after starting; carry a shared pace
    // into that fight before the query string is discarded.
    if (mode === "autoplay" && typeof window !== "undefined") {
      const pace = new URLSearchParams(window.location.search).get("pace");
      if (pace === "brisk" || pace === "relaxed") setPace(pace);
    }
    return { token: body.token };
  } catch (err) {
    return {
      error: {
        kind: "network",
        message: err instanceof Error ? err.message : "connection lost",
      },
    };
  }
}
