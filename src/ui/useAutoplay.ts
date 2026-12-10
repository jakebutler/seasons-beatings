"use client";

import { useEffect, useRef } from "react";
import type { CampaignView } from "./types";

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function choiceFromHint(
  hint: string | undefined,
  options: { id: string }[],
): string | undefined {
  if (!hint) return undefined;
  const m =
    /(?:Coach said:|coach says)\s+(\w+)/i.exec(hint) ??
    /says\s+(\w+)/i.exec(hint);
  const id = m?.[1]?.toLowerCase();
  if (id && options.some((o) => o.id === id)) return id;
  return undefined;
}

type Submit = (
  kind: "answer" | "cancel" | "jab" | "charge" | "combo" | "react",
  choice?: string,
  opts?: { freshId?: boolean },
) => Promise<{ ok: boolean }>;

/**
 * Browser autoplay: same /api/input route as a human, happy-path choices
 * (correct answers, timely cancel, full mash) so the showcase stays watchable.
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

    async function tick() {
      const current = viewRef.current;
      if (!current || cancelled || busy.current) return;
      if (current.status !== "active") return;

      busy.current = true;
      try {
        const control = current.control;
        const submitFn = submitRef.current;

        if (control.type === "cancel") {
          await sleep(600);
          if (cancelled) return;
          await submitFn("cancel");
          return;
        }

        if (control.type === "mash") {
          const mashKey = `${current.round}:${current.attempt}:${control.kind}`;
          const already = mashSent.current.get(mashKey) ?? 0;
          const target =
            control.kind === "charge"
              ? Math.min(5, control.cap)
              : control.cap;
          if (already >= target || control.accepted >= target) {
            await sleep(200);
            return;
          }
          if (already === 0) await sleep(250);
          if (cancelled) return;
          await submitFn(control.kind, undefined, { freshId: true });
          mashSent.current.set(mashKey, already + 1);
          await sleep(control.kind === "charge" ? 80 : 40);
          return;
        }

        if (control.type === "prompt") {
          const wait = Math.max(0, control.enabledAt - Date.now());
          if (wait > 0) {
            await sleep(wait + 50);
            if (cancelled) return;
          }
          // Re-read in case the prompt changed during the enable delay.
          const latest = viewRef.current;
          if (!latest || latest.control.type !== "prompt") return;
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
