"use client";

import Link from "next/link";
import { REF_ID, portrait } from "@/src/ui/fightersManifest";
import { PixelSprite } from "./title/PixelSprite";

type Props = {
  title: string;
  body: string;
  featuredToken?: string | null;
  primaryHref?: string;
  primaryLabel?: string;
  onRetry?: () => void;
  retryLabel?: string;
};

export function StatusBanner({
  title,
  body,
  featuredToken,
  primaryHref = "/",
  primaryLabel = "Throw another",
  onRetry,
  retryLabel = "Try again",
}: Props) {
  // The referee announces stoppages when his portrait exists.
  const ref = portrait(REF_ID);
  return (
    <section
      className="status-banner panel"
      role="status"
      aria-live="polite"
    >
      <div className="status-banner__bar" aria-hidden>
        <span className="led led-warn" />
        <span className="led" />
        <span className="led" />
        <span className="status-banner__rule" />
      </div>
      {ref ? (
        <div className="status-banner__ref" aria-hidden>
          <PixelSprite src={ref.file} width={ref.cell} height={ref.cell} />
        </div>
      ) : null}
      <h2 className="status-banner__title font-display">{title}</h2>
      <p className="status-banner__body">{body}</p>
      <div className="status-banner__actions">
        {onRetry ? (
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            {retryLabel}
          </button>
        ) : (
          <Link href={primaryHref} className="btn btn-primary">
            {primaryLabel}
          </Link>
        )}
        {featuredToken ? (
          <Link href={`/replay/${featuredToken}`} className="btn btn-secondary">
            Watch a real run
          </Link>
        ) : null}
      </div>
    </section>
  );
}
