"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Observe the bar's original position even while the bar itself is fixed. */
export function useDocked(actionPending: boolean, expiresAt?: number) {
  const sentinel = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [outside, setOutside] = useState(false);
  const [height, setHeight] = useState(0);
  const [expiredAt, setExpiredAt] = useState<number>();
  const docked =
    actionPending && outside && (expiresAt == null || expiredAt !== expiresAt);

  // A timed window can close before the next Convex update arrives.
  useEffect(() => {
    if (expiresAt == null) return;
    const timer = window.setTimeout(
      () => setExpiredAt(expiresAt),
      Math.max(0, expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt]);

  useEffect(() => {
    if (!sentinel.current) return;
    const observer = new IntersectionObserver(([entry]) =>
      setOutside(!entry.isIntersecting),
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = bar.current;
    const slot = element?.parentElement;
    if (!element || !slot) return;
    const matchWidth = () =>
      slot.style.setProperty("--dock-width", `${slot.clientWidth}px`);
    matchWidth();
    const widthObserver = new ResizeObserver(matchWidth);
    widthObserver.observe(slot);
    const measure = () => setHeight(element.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      widthObserver.disconnect();
    };
  }, []);

  return { sentinel, bar, docked, height };
}
