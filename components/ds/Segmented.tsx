"use client";

import type { ReactNode } from "react";

/** Pill segmented control (tabs, view switches). Active segment = forest pill. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
  className = "",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; count?: number }[];
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`inline-flex items-center gap-1 rounded-full bg-ink-100/70 p-1 ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`press inline-flex items-center gap-1.5 rounded-full font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              size === "sm" ? "h-8 px-3 text-[12px]" : "h-9 px-4 text-[13px]"
            } ${active ? "bg-forest text-white shadow-sm" : "text-ink-600 hover:text-ink-900"}`}
          >
            {o.label}
            {o.count !== undefined && (
              <span
                className={`num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] ${
                  active ? "bg-lime text-forest" : "bg-white text-ink-600"
                }`}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
