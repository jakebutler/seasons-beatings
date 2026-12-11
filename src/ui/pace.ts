"use client";

import { useSyncExternalStore } from "react";

export type Pace = "relaxed" | "brisk";
export const PACE_KEY = "seasons-beatings:pace";

function valid(value: string | null): value is Pace {
  return value === "relaxed" || value === "brisk";
}

export function resolvePace(query: string | null, stored: string | null): Pace {
  return valid(query) ? query : valid(stored) ? stored : "relaxed";
}

let current: Pace | undefined;
const listeners = new Set<() => void>();
function snapshot(): Pace {
  if (current === undefined) {
    let stored: string | null = null;
    try { stored = localStorage.getItem(PACE_KEY); } catch { /* Storage is optional. */ }
    current = resolvePace(new URLSearchParams(window.location.search).get("pace"), stored);
  }
  return current;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === PACE_KEY) {
      current = resolvePace(null, event.newValue);
      listeners.forEach((notify) => notify());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}
export function setPace(pace: Pace) {
  current = pace;
  try { localStorage.setItem(PACE_KEY, pace); } catch { /* Storage is optional. */ }
  listeners.forEach((notify) => notify());
}
export function usePace(): Pace {
  return useSyncExternalStore(subscribe, snapshot, () => "relaxed");
}
