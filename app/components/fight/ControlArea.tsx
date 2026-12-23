"use client";

import { useEffect, useState } from "react";
import type { CampaignControl } from "@/src/ui/types";
import { WatchLine } from "./WatchLine";

type Props = {
  control: CampaignControl;
  /** The round on screen, for the "watch for" line when nothing can be pressed. */
  round: number;
  pending: boolean;
  onAnswer: (choice: string) => void;
  onCancel: () => void;
  onMash: (kind: "jab" | "charge" | "combo") => void;
  onReact: (choice: "loved" | "humbug") => void;
  anticipation?: boolean;
};

export function ControlArea({
  control,
  round,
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
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (control.type === "prompt") {
        if (e.key === "1" && control.options[0]) {
          e.preventDefault();
          if (!pending && now >= control.enabledAt)
            onAnswer(control.options[0].id);
        }
        if (e.key === "2" && control.options[1]) {
          e.preventDefault();
          if (!pending && now >= control.enabledAt)
            onAnswer(control.options[1].id);
        }
      }
      if (
        (e.key === " " || e.key === "Enter") &&
        !(
          e.target instanceof Element &&
          e.target.closest("button, a, summary, dialog")
        )
      ) {
        if (
          control.type === "mash" &&
          !pending &&
          control.accepted < control.cap &&
          (control.closesAt == null || now < control.closesAt)
        ) {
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

  if (control.type === "watch" || control.type === "bell") {
    return (
      <WatchLine
        round={round}
        source="live"
        note={anticipation ? "(wind-up)" : undefined}
      />
    );
  }

  if (control.type === "prompt") {
    const enabled = now >= control.enabledAt && !pending;
    return (
      <div className="control-prompt">
        <p className="control-prompt__say">
          {control.hint ?? "Your move."}
          {!enabled && now < control.enabledAt ? (
            <small>Buttons enable shortly…</small>
          ) : null}
        </p>
        <div className="control-options">
          {control.options.map((opt, i) => (
            <button
              key={opt.id}
              type="button"
              className="btn btn-primary"
              disabled={!enabled}
              onClick={() => onAnswer(opt.id)}
              aria-keyshortcuts={i < 2 ? String(i + 1) : undefined}
            >
              {i < 2 ? (
                <span className="keycap" aria-hidden>
                  {i + 1}
                </span>
              ) : null}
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
      <div className="control-prompt">
        <p className="control-prompt__say">
          Haymaker lands in <strong className="countdown">{secs}s</strong>
        </p>
        <button
          type="button"
          className="btn btn-gold control-big"
          aria-keyshortcuts="Space Enter"
          disabled={!canCancel}
          onClick={onCancel}
        >
          Ring the alarm{" "}
          <kbd className="keycap" aria-hidden>
            Space
          </kbd>
        </button>
      </div>
    );
  }

  if (control.type === "mash") {
    const closes =
      control.closesAt != null
        ? Math.max(0, Math.ceil((control.closesAt - now) / 1000))
        : null;
    const canMash = !pending && control.accepted < control.cap && closes !== 0;
    const labels = {
      jab: "JAB",
      charge: "CHARGE",
      combo: "PUNCH",
    } as const;
    return (
      <div className="control-prompt">
        <p className="control-prompt__say">
          <strong className="countdown">
            {control.accepted}/{control.cap}
          </strong>{" "}
          accepted
          <small>
            {closes != null ? `closes in ${closes}s` : ""}
            {anticipation ? " · sending…" : ""}
          </small>
        </p>
        <button
          type="button"
          className="btn btn-primary control-big"
          aria-keyshortcuts="Space Enter"
          disabled={!canMash}
          onClick={() => onMash(control.kind)}
        >
          {labels[control.kind]}{" "}
          <kbd className="keycap" aria-hidden>
            Space
          </kbd>
        </button>
      </div>
    );
  }

  if (control.type === "react") {
    return (
      <div className="control-prompt">
        <p className="control-prompt__say">
          Did you love the hug?
          <small>Your answer is scored against the pep talk you got.</small>
        </p>
        <div className="control-options">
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
