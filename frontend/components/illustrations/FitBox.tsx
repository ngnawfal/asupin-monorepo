"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Scales a fixed-size illustration to fit the space its parent leaves, without ever taking layout
 * space itself (`transform: scale` alone keeps the original box, which pushed siblings out of
 * short viewports). Hidden when it would have to shrink below `minScale`.
 */
export function FitBox({
  width,
  height,
  maxScale = 1,
  minScale = 0.5,
  children,
}: {
  width: number;
  height: number;
  maxScale?: number;
  minScale?: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      setScale(Math.min(maxScale, w / width, h / height));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [width, height, maxScale]);

  const visible = scale !== null && scale >= minScale;

  return (
    <div ref={ref} className="absolute inset-0 flex items-center justify-center">
      <div
        className="shrink-0 transition-opacity duration-300"
        style={{
          width,
          height,
          transform: `scale(${scale ?? 1})`,
          opacity: visible ? 1 : 0,
          visibility: visible ? "visible" : "hidden",
        }}
      >
        {children}
      </div>
    </div>
  );
}
