import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Inngest } from "inngest";

export const DEV_API = "http://localhost:8288";
export const CLOUD_API = "https://api.inngest.com";

export type Mode = "local" | "cloud";

// Must be set before any Inngest client is constructed for local sends.
if (!process.argv.includes("--cloud")) {
  process.env.INNGEST_DEV = process.env.INNGEST_DEV || "1";
  if (!process.env.INNGEST_EVENT_KEY) process.env.INNGEST_EVENT_KEY = "local";
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Load only the two Inngest Cloud keys from .env.cloud. Never log values. */
export function loadCloudKeys(envPath = resolve(process.cwd(), ".env.cloud")): {
  eventKey: string;
  signingKey: string;
} {
  const raw = readFileSync(envPath, "utf8");
  const map = new Map<string, string>();
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key === "INNGEST_EVENT_KEY" || key === "INNGEST_SIGNING_KEY") {
      map.set(key, value);
    }
  }
  const eventKey = map.get("INNGEST_EVENT_KEY");
  const signingKey = map.get("INNGEST_SIGNING_KEY");
  if (!eventKey || !signingKey) {
    throw new Error(".env.cloud must define INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY");
  }
  return { eventKey, signingKey };
}

export function makeClient(mode: Mode): Inngest {
  if (mode === "local") {
    process.env.INNGEST_DEV = "1";
    process.env.INNGEST_EVENT_KEY = process.env.INNGEST_EVENT_KEY || "local";
    // Fresh client so mode/env are picked up for this process.
    return new Inngest({ id: "seasons-beatings-spikes", isDev: true });
  }
  const { eventKey, signingKey } = loadCloudKeys();
  process.env.INNGEST_EVENT_KEY = eventKey;
  process.env.INNGEST_SIGNING_KEY = signingKey;
  delete process.env.INNGEST_DEV;
  return new Inngest({ id: "seasons-beatings-spikes", eventKey });
}

type RunSummary = {
  run_id?: string;
  runId?: string;
  status?: string;
  Status?: string;
  output?: unknown;
  Output?: unknown;
  started_at?: string;
  startedAt?: string;
  ended_at?: string;
  endedAt?: string;
  function_id?: string;
  function?: { id?: string };
  [key: string]: unknown;
};

function normalizeRun(r: RunSummary): {
  runId: string;
  status: string;
  output?: unknown;
  startedAt?: string;
  endedAt?: string;
  functionId?: string;
  raw: RunSummary;
} {
  const runId = String(r.run_id ?? r.runId ?? r.id ?? "");
  const status = String(r.status ?? r.Status ?? "UNKNOWN").toUpperCase();
  return {
    runId,
    status,
    output: r.output ?? r.Output,
    startedAt: (r.started_at ?? r.startedAt) as string | undefined,
    endedAt: (r.ended_at ?? r.endedAt) as string | undefined,
    functionId: (r.function_id ?? r.function?.id) as string | undefined,
    raw: r,
  };
}

async function fetchJson(
  url: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; body: unknown }> {
  const res = await fetch(url, init);
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* keep text */
  }
  return { ok: res.ok, status: res.status, body };
}

/** Prefer v1 (task-specified); fall back to v2 envelope. */
export async function getEventRuns(
  mode: Mode,
  eventId: string,
  signingKey?: string,
): Promise<ReturnType<typeof normalizeRun>[]> {
  if (mode === "local") {
    const v1 = await fetchJson(`${DEV_API}/v1/events/${eventId}/runs`);
    if (v1.ok) {
      const body = v1.body as { data?: RunSummary[] } | RunSummary[];
      const rows = Array.isArray(body) ? body : (body.data ?? []);
      return rows.map(normalizeRun);
    }
    const v2 = await fetchJson(
      `${DEV_API}/api/v2/events/${eventId}/runs?includeOutput=true`,
    );
    if (v2.ok) {
      const body = v2.body as { data?: RunSummary[] };
      return (body.data ?? []).map(normalizeRun);
    }
    return [];
  }

  const key = signingKey ?? loadCloudKeys().signingKey;
  const v1 = await fetchJson(`${CLOUD_API}/v1/events/${eventId}/runs`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (v1.ok) {
    const body = v1.body as { data?: RunSummary[] } | RunSummary[];
    const rows = Array.isArray(body) ? body : (body.data ?? []);
    return rows.map(normalizeRun);
  }
  const v2 = await fetchJson(
    `${CLOUD_API}/v2/events/${eventId}/runs?includeOutput=true`,
    { headers: { Authorization: `Bearer ${key}` } },
  );
  if (v2.ok) {
    const body = v2.body as { data?: RunSummary[] };
    return (body.data ?? []).map(normalizeRun);
  }
  return [];
}

export async function getRun(
  mode: Mode,
  runId: string,
  signingKey?: string,
): Promise<ReturnType<typeof normalizeRun> | null> {
  if (mode === "local") {
    const v2 = await fetchJson(
      `${DEV_API}/api/v2/runs/${runId}?includeOutput=true`,
    );
    if (v2.ok) {
      const body = v2.body as { data?: RunSummary };
      return body.data ? normalizeRun(body.data) : null;
    }
    const v1 = await fetchJson(`${DEV_API}/v1/runs/${runId}`);
    if (v1.ok) {
      const body = v1.body as { data?: RunSummary } | RunSummary;
      const row = "data" in (body as object) ? (body as { data: RunSummary }).data : (body as RunSummary);
      return normalizeRun(row);
    }
    return null;
  }
  const key = signingKey ?? loadCloudKeys().signingKey;
  const v1 = await fetchJson(`${CLOUD_API}/v1/runs/${runId}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (v1.ok) {
    const body = v1.body as { data?: RunSummary } | RunSummary;
    const row = "data" in (body as object) ? (body as { data?: RunSummary }).data : (body as RunSummary);
    return row ? normalizeRun(row) : null;
  }
  const v2 = await fetchJson(`${CLOUD_API}/v2/runs/${runId}?includeOutput=true`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (v2.ok) {
    const body = v2.body as { data?: RunSummary };
    return body.data ? normalizeRun(body.data) : null;
  }
  return null;
}

/** Dev Server GraphQL — more accurate mid-retry than REST. */
export async function gqlDev<T = unknown>(query: string, variables?: Record<string, unknown>): Promise<T | null> {
  const res = await fetchJson(`${DEV_API}/v0/gql`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) return null;
  const body = res.body as { data?: T; errors?: unknown };
  if (body.errors) {
    console.warn("gql errors", body.errors);
  }
  return body.data ?? null;
}

const TERMINAL = new Set(["COMPLETED", "FAILED", "CANCELLED", "CANCELED"]);

export async function waitForEventRun(
  mode: Mode,
  eventId: string,
  opts: {
    timeoutMs?: number;
    accept?: (run: ReturnType<typeof normalizeRun>) => boolean;
    signingKey?: string;
  } = {},
): Promise<ReturnType<typeof normalizeRun>> {
  const timeoutMs = opts.timeoutMs ?? 60_000;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const runs = await getEventRuns(mode, eventId, opts.signingKey);
    const hit = runs.find((r) => (opts.accept ? opts.accept(r) : TERMINAL.has(r.status)));
    if (hit && (!opts.accept ? TERMINAL.has(hit.status) : true)) {
      // Refresh with includeOutput when possible
      if (hit.runId) {
        const full = await getRun(mode, hit.runId, opts.signingKey);
        if (full) return full;
      }
      return hit;
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for run of event ${eventId}`);
}

export function parseMode(argv = process.argv): Mode {
  return argv.includes("--cloud") ? "cloud" : "local";
}

export function trialId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function printJson(label: string, value: unknown): void {
  console.log(`\n=== ${label} ===`);
  console.log(JSON.stringify(value, null, 2));
}
