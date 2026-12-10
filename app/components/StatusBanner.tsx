"use client";

import Link from "next/link";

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
  return (
    <section
      className="panel mx-auto max-w-xl p-6 text-center"
      role="status"
      aria-live="polite"
    >
      <h2 className="font-display text-sm text-gold mb-3">{title}</h2>
      <p className="text-snow/90 mb-5">{body}</p>
      <div className="flex flex-wrap justify-center gap-3">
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
