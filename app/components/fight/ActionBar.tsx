"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDocked } from "@/src/ui/useDocked";

export function ActionBar({
  actionPending = false,
  expiresAt,
  children,
}: {
  actionPending?: boolean;
  expiresAt?: number;
  children: ReactNode;
}) {
  const { slot, bar, docked, pastSlot, height } = useDocked(
    actionPending,
    expiresAt,
  );
  return (
    <div
      ref={slot}
      className="action-slot"
      style={docked ? { height } : undefined}
    >
      <div
        ref={bar}
        className="panel action-bar"
        data-testid="action-bar"
        data-docked={docked}
      >
        {children}
        {docked && pastSlot && (
          <button
            className="action-bar__back"
            type="button"
            onClick={() => {
              const stage = bar.current
                ?.closest("section")
                ?.querySelector<HTMLElement>(".stage");
              stage?.scrollIntoView({ block: "start" });
              stage?.focus({ preventScroll: true });
            }}
          >
            Back to the ring
          </button>
        )}
      </div>
      {/* Leave the last feed row or link reachable above the fixed control. */}
      {docked &&
        createPortal(
          <div aria-hidden style={{ height: height + 48, flexShrink: 0 }} />,
          document.body,
        )}
    </div>
  );
}
