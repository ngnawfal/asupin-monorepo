"use client";

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";

function useInView<T extends Element>(options: IntersectionObserverInit) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  const { rootMargin, threshold } = options;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin, threshold]);

  return [ref, inView] as const;
}

/** Fades and lifts its content in once, when it scrolls into view. Reduced motion: shown as is. */
export function Reveal({
  children,
  className = "",
  delay = 0,
  as = "div",
  id,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li" | "article" | "ul";
  id?: string;
}) {
  const [ref, shown] = useInView<HTMLElement>({ rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
  const Tag = as as ElementType;
  return (
    <Tag ref={ref} id={id} data-shown={shown} className={`reveal ${className}`} style={{ "--d": `${delay}ms` } as CSSProperties}>
      {children}
    </Tag>
  );
}

const fmt = new Intl.NumberFormat("id-ID");

/**
 * Counts up to `value` the first time it is seen. The server renders the final number, so it is
 * correct without JavaScript and for reduced-motion users.
 */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [ref, inView] = useInView<HTMLSpanElement>({ rootMargin: "0px", threshold: 0 });
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const duration = 1100;
    let start: number | null = null;
    let frame = requestAnimationFrame(function step(t) {
      start ??= t;
      const p = Math.min(1, (t - start) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [inView, value]);

  return (
    <span ref={ref} className="num">
      {fmt.format(shown)}
      {suffix}
    </span>
  );
}
