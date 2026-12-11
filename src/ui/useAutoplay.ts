"use client";

import { useEffect, useRef } from "react";
import { choiceFromHint } from "./hint";
import type { CampaignView } from "./types";

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

type Submit = (
  kind: "answer" | "cancel" | "jab" | "charge" | "combo" | "react",
  choice?: string,
  opts?: { freshId?: boolean },
) => Promise<{ ok: boolean }>;

/**
 * How long autoplay leaves a prompt on screen before answering it: long
 * enough to read the hint and the options.
 */
export function promptReadMs(hint: string | undefined): number {
  return Math.min(6500, 2600 + (hint?.length ?? 0) * 35);
}

export function cornerReadMs(text: string, pace: "relaxed" | "brisk"): number {
  return pace === "brisk" ? 3000 : Math.min(8000, Math.max(4000, 2600 + text.length * 35));
}

export function cornerRingAt(shownAt: number, duration: number, enabledAt: number): number {
  return Math.max(shownAt + duration, enabledAt);
}

/**
 * When autoplay rings the alarm: after the countdown has been on screen for
 * a moment, but never inside the last three seconds, so the cancel always
 * reaches the sleeping run in time.
 */
export function cancelAtMs(firstSeenAt: number, landsAt: number): number {
  return Math.max(firstSeenAt, Math.min(firstSeenAt + 2500, landsAt - 3000));
}

/** Pause between autoplay's mash taps, per window. All fit their window. */
export const MASH_TAP_MS = { jab: 180, charge: 300, combo: 400 } as const;

/**
 * Browser autoplay: same /api/input route as a human, happy-path choices
 * (correct answers, timely cancel, full mash) so the showcase stays watchable.
 * It is given the view the screen is showing, and waits a reading beat before
 * each answer, so nothing is answered before a viewer could have seen it.
 * The bell between rounds is rung by the corner panel, which shows the
 * countdown.
 *
 * Polls via interval + view ref so Convex feed updates do not cancel an
 * in-flight enabledAt wait (that race left campaigns idle-abandoned on r2).
 */
export function useAutoplay(
  enabled: boolean,
  view: CampaignView | null | undefined,
  submit: Submit,
) {
  const mashSent = useRef(new Map<string, number>());
  const seenAt = useRef(new Map<string, number>());
  const busy = useRef(false);
  const viewRef = useRef(view);
  const submitRef = useRef(submit);

  useEffect(() => {
    viewRef.current = view;
    submitRef.current = submit;
  }, [view, submit]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    /** When this control first reached the screen. */
    function firstSeen(key: string): number {
      const known = seenAt.current.get(key);
      if (known != null) return known;
      const now = Date.now();
      seenAt.current.set(key, now);
      return now;
    }

    async function tick() {
      const current = viewRef.current;
      if (!current || cancelled || busy.current) return;
      if (current.status !== "active") return;

      busy.current = true;
      try {
        const control = current.control;
        const submitFn = submitRef.current;
        const roundKey = `${current.round}:${current.attempt}`;

        if (control.type === "cancel") {
          const seen = firstSeen(`cancel:${roundKey}:${control.landsAt}`);
          const wait = cancelAtMs(seen, control.landsAt) - Date.now();
          if (wait > 0) {
            await sleep(wait);
            if (cancelled) return;
          }
          if (viewRef.current?.control.type !== "cancel") return;
          await submitFn("cancel");
          await sleep(400);
          return;
        }

        if (control.type === "mash") {
          const mashKey = `${roundKey}:${control.kind}`;
          const already = mashSent.current.get(mashKey) ?? 0;
          const target =
            control.kind === "charge"
              ? Math.min(5, control.cap)
              : control.cap;
          if (already >= target || control.accepted >= target) {
            await sleep(200);
            return;
          }
          if (already === 0) await sleep(300);
          // Tap through the window in one go: waiting for the next poll
          // between taps would spend most of a four-second window.
          let sent = already;
          while (!cancelled && sent < target) {
            const latest = viewRef.current;
            if (
              !latest ||
              latest.status !== "active" ||
              latest.control.type !== "mash" ||
              latest.control.kind !== control.kind ||
              `${latest.round}:${latest.attempt}` !== roundKey
            ) {
              break;
            }
            await submitFn(control.kind, undefined, { freshId: true });
            sent += 1;
            mashSent.current.set(mashKey, sent);
            await sleep(MASH_TAP_MS[control.kind]);
          }
          return;
        }

        if (control.type === "prompt") {
          const seen = firstSeen(`prompt:${roundKey}:${control.enabledAt}`);
          const answerAt = Math.max(
            control.enabledAt + 50,
            seen + promptReadMs(control.hint),
          );
          const wait = answerAt - Date.now();
          if (wait > 0) {
            await sleep(wait);
            if (cancelled) return;
          }
          // Re-read in case the prompt changed while it was being read.
          const latest = viewRef.current;
          if (!latest || latest.control.type !== "prompt") return;
          if (latest.control.enabledAt !== control.enabledAt) return;
          const prompt = latest.control;
          let choice = prompt.options[0]?.id;
          if (!choice) return;
          const hinted = choiceFromHint(prompt.hint, prompt.options);
          if (latest.round === 4) {
            choice = latest.coachTip ?? hinted ?? choice;
          } else if (latest.round === 10) {
            choice =
              prompt.options.find((o) => o.id === "express")?.id ??
              hinted ??
              choice;
          } else if (latest.round === 12) {
            choice =
              prompt.options.find((o) => o.id === "approve")?.id ?? choice;
          } else if (hinted) {
            choice = hinted;
          }
          await submitFn("answer", choice);
          await sleep(350);
          return;
        }

        if (control.type === "react") {
          // Let the ending play before the verdict is sent.
          const seen = firstSeen("react");
          const wait = seen + 3500 - Date.now();
          if (wait > 0) {
            await sleep(wait);
            if (cancelled) return;
          }
          await submitFn("react", "loved", { freshId: true });
          await sleep(400);
          return;
        }

        await sleep(200);
      } finally {
        busy.current = false;
      }
    }

    const id = window.setInterval(() => {
      void tick();
    }, 200);
    void tick();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [enabled]);
}
