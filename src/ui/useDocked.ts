"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** The slot stays in flow, including while its bar is fixed. */
export function useDocked(actionPending: boolean, expiresAt?: number) {
  const slot = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<
    "visible" | "above" | "partial-or-below"
  >("visible");
  const [height, setHeight] = useState(0);
  const [expiredAt, setExpiredAt] = useState<number>();
  const docked =
    actionPending &&
    position !== "visible" &&
    (expiresAt == null || expiredAt !== expiresAt);

  // A timed window can close before the next Convex update arrives.
  useEffect(() => {
    if (expiresAt == null) return;
    const timer = window.setTimeout(
      () => setExpiredAt(expiresAt),
      Math.max(0, expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt]);

  useLayoutEffect(() => {
    const inFlow = slot.current;
    const control = bar.current;
    if (!inFlow || !control) return;
    const locate = () => {
      const rect = inFlow.getBoundingClientRect();
      if (rect.bottom <= 0) setPosition("above");
      else if (rect.top >= 0 && rect.bottom <= window.innerHeight)
        setPosition("visible");
      else setPosition("partial-or-below");
    };
    const measure = () => {
      const { width } = inFlow.getBoundingClientRect();
      inFlow.style.setProperty("--dock-width", `${width}px`);
      setHeight(control.getBoundingClientRect().height);
      locate();
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(inFlow);
    resize.observe(control);
    const visibility = new IntersectionObserver(locate, { threshold: [0, 1] });
    visibility.observe(inFlow);
    // A scroll jump can skip the whole slot between observer notifications.
    window.addEventListener("scroll", locate, { passive: true });
    window.addEventListener("resize", locate);
    return () => {
      resize.disconnect();
      visibility.disconnect();
      window.removeEventListener("scroll", locate);
      window.removeEventListener("resize", locate);
    };
  }, []);

  return { slot, bar, docked, pastSlot: position === "above", height };
}
