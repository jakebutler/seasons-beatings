import { mkdirSync, readFileSync, unlinkSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

/** Same-machine side channel for spike drivers (local Next and connect worker). */
const DIR = join(tmpdir(), "seasons-beatings-spikes");

function pathFor(key: string): string {
  return join(DIR, encodeURIComponent(key));
}

export function spikeSyncWrite(key: string, value: unknown): void {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(pathFor(key), JSON.stringify({ at: Date.now(), value }), "utf8");
}

export function spikeSyncRead<T = unknown>(
  key: string,
): { at: number; value: T } | null {
  const p = pathFor(key);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8")) as { at: number; value: T };
  } catch {
    return null;
  }
}

export function spikeSyncClear(key: string): void {
  const p = pathFor(key);
  if (existsSync(p)) unlinkSync(p);
}

export async function spikeSyncWait<T = unknown>(
  key: string,
  timeoutMs = 30_000,
  pollMs = 25,
): Promise<{ at: number; value: T }> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const hit = spikeSyncRead<T>(key);
    if (hit) return hit;
    await new Promise((r) => setTimeout(r, pollMs));
  }
  throw new Error(`spike sync timed out waiting for ${key}`);
}
