import type { PunchStartError } from "./types";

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
