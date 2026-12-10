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
 */
export function useAutoplay(
  enabled: boolean,
  view: CampaignView | null | undefined,
  submit: Submit,
) {
  const mashSent = useRef(new Map<string, number>());
  const busy = useRef(false);

  useEffect(() => {
    if (!enabled || !view) return;
    if (busy.current) return;

    let cancelled = false;

    async function tick() {
      if (!view || cancelled) return;
      busy.current = true;
      try {
        const control = view.control;

        if (control.type === "cancel") {
          await sleep(600);
          if (cancelled) return;
          await submit("cancel");
          return;
        }

        if (control.type === "mash") {
          const mashKey = `${view.round}:${view.attempt}:${control.kind}`;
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
          await submit(control.kind, undefined, { freshId: true });
          mashSent.current.set(mashKey, already + 1);
          await sleep(control.kind === "charge" ? 80 : 40);
          return;
        }

        if (control.type === "prompt") {
          const wait = Math.max(0, control.enabledAt - Date.now());
          if (wait > 0) {
            await sleep(wait + 50);
            return;
          }
          let choice = control.options[0]?.id;
          if (!choice) return;
          const hinted = choiceFromHint(control.hint, control.options);
          if (view.round === 4) {
            choice = view.coachTip ?? hinted ?? choice;
          } else if (view.round === 10) {
            choice =
              control.options.find((o) => o.id === "express")?.id ??
              hinted ??
              choice;
          } else if (view.round === 12) {
            choice =
              control.options.find((o) => o.id === "approve")?.id ?? choice;
          } else if (hinted) {
            choice = hinted;
          }
          await submit("answer", choice);
          await sleep(350);
          return;
        }

        if (control.type === "react") {
          await submit("react", "loved", { freshId: true });
          await sleep(400);
          return;
        }

        await sleep(350);
      } finally {
        busy.current = false;
      }
    }

    const id = window.setTimeout(() => {
      void tick();
    }, 80);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [enabled, view, submit]);
}
