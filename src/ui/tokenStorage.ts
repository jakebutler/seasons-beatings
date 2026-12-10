const KEY = "seasons-beatings:continue-token";

export function readContinueToken(): string | null {
  try {
    if (typeof window === "undefined") return null;
    const v = window.localStorage.getItem(KEY);
    return v && v.length > 0 ? v : null;
  } catch {
    return null;
  }
}

export function writeContinueToken(token: string): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(KEY, token);
  } catch {
    // private mode / quota — Continue simply won't appear
  }
}

export function clearContinueToken(): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
