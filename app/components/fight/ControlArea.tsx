"use client";

import { useEffect, useState } from "react";
import type { CampaignControl } from "@/src/ui/types";

type Props = {
  control: CampaignControl;
  pending: boolean;
  onAnswer: (choice: string) => void;
  onCancel: () => void;
  onMash: (kind: "jab" | "charge" | "combo") => void;
  onReact: (choice: "loved" | "humbug") => void;
  anticipation?: boolean;
};

export function ControlArea({
  control,
  pending,
  onAnswer,
  onCancel,
  onMash,
  onReact,
  anticipation,
}: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (control.type === "prompt") {
        if (e.key === "1" && control.options[0]) {
          e.preventDefault();
          if (!pending && now >= control.enabledAt) onAnswer(control.options[0].id);
        }
        if (e.key === "2" && control.options[1]) {
          e.preventDefault();
          if (!pending && now >= control.enabledAt) onAnswer(control.options[1].id);
        }
      }
      if (
        (e.key === " " || e.key === "Enter") &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        if (control.type === "mash" && !pending && control.accepted < control.cap) {
          e.preventDefault();
          onMash(control.kind);
        }
        if (control.type === "cancel" && !pending && now < control.landsAt) {
          e.preventDefault();
          onCancel();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [control, pending, now, onAnswer, onCancel, onMash]);

  if (control.type === "watch") {
    return (
      <p className="text-snow/80" aria-live="polite">
        Watching the workflow…
        {anticipation ? " (wind-up)" : ""}
      </p>
    );
  }

  if (control.type === "prompt") {
    const enabled = now >= control.enabledAt && !pending;
    return (
      <div>
        {control.hint ? (
          <p className="mb-3 text-sm text-cyan">{control.hint}</p>
        ) : null}
        {!enabled && now < control.enabledAt ? (
          <p className="mb-2 text-xs text-steel">Buttons enable shortly…</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {control.options.map((opt, i) => (
            <button
              key={opt.id}
              type="button"
              className="btn btn-primary"
              disabled={!enabled}
              onClick={() => onAnswer(opt.id)}
              aria-keyshortcuts={i < 2 ? String(i + 1) : undefined}
            >
              <span className="text-xs text-ivory/70" aria-hidden>
                {i < 2 ? `${i + 1}. ` : ""}
              </span>
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (control.type === "cancel") {
    const secs = Math.max(0, Math.ceil((control.landsAt - now) / 1000));
    const canCancel = !pending && now < control.landsAt;
    return (
      <div>
        <p className="mb-2 text-sm text-snow/85">
          Haymaker lands in <strong className="text-gold">{secs}s</strong>
          <span className="text-steel"> · observed by the app</span>
        </p>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!canCancel}
          onClick={onCancel}
        >
          Ring the alarm
        </button>
      </div>
    );
  }

  if (control.type === "mash") {
    const closes =
      control.closesAt != null
        ? Math.max(0, Math.ceil((control.closesAt - now) / 1000))
        : null;
    const canMash = !pending && control.accepted < control.cap;
    const labels = {
      jab: "JAB",
      charge: "CHARGE",
      combo: "PUNCH",
    } as const;
    return (
      <div>
        <p className="mb-2 text-sm text-snow/85">
          {control.accepted} of {control.cap} accepted
          {closes != null ? ` · closes in ${closes}s` : ""}
          {anticipation ? " · anticipating…" : ""}
        </p>
        <button
          type="button"
          className="btn btn-primary min-w-[8rem]"
          disabled={!canMash}
          onClick={() => onMash(control.kind)}
        >
          {labels[control.kind]}
        </button>
        <p className="mt-2 text-xs text-steel">Space or Enter to mash</p>
      </div>
    );
  }

  if (control.type === "react") {
    return (
      <div>
        <p className="mb-3">Did you love the hug?</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={() => onReact("loved")}
          >
            Aww
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={pending}
            onClick={() => onReact("humbug")}
          >
            Bah humbug
          </button>
        </div>
      </div>
    );
  }

  return null;
}
