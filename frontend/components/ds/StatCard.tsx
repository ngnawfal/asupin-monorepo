import type { LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

export type StatTint = "mint" | "lime" | "teal" | "coral" | "sky" | "white";

/**
 * Pastel stat card: white icon disc, label, big light number with unit, optional trend/context.
 * Stacks icon above text on narrow phones (<640px) so numbers and Rupiah amounts never truncate.
 */
export function StatCard({
  icon: Icon,
  tint = "mint",
  label,
  value,
  unit,
  context,
  trend,
  className = "",
  style,
}: {
  icon: LucideIcon;
  tint?: StatTint;
  label: string;
  value: ReactNode;
  unit?: string;
  context?: ReactNode;
  /** short delta like "+3%"; positive = brand-deep, negative = coral-deep (WCAG AA >= 4.5:1) */
  trend?: { text: string; good: boolean };
  className?: string;
  style?: CSSProperties;
}) {
  const bg = tint === "white" ? "bg-surface card-raise" : `tint-${tint}`;
  return (
    <div
      className={`flex flex-col items-start gap-2.5 rounded-3xl p-3.5 sm:flex-row sm:items-center sm:gap-3.5 sm:p-4 ${bg} ${className}`}
      style={style}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-forest shadow-[0_4px_12px_-6px_rgba(15,42,29,0.35)] sm:h-11 sm:w-11"
        aria-hidden="true"
      >
        <Icon className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2} />
      </span>
      <div className="min-w-0 w-full">
        <p className="truncate text-[12px] font-medium text-ink-700">{label}</p>
        <p className="num mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[19px] font-semibold leading-tight tracking-[-0.025em] text-ink-950 sm:text-[22px] sm:font-medium">
          <span className="break-words">{value}</span>
          {unit && (
            <span className="text-[12px] font-normal tracking-normal text-ink-600 sm:text-[13px]">
              {unit}
            </span>
          )}
          {trend && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tracking-normal ${
                trend.good
                  ? "bg-brand-soft/80 text-brand-deep"
                  : "bg-coral-soft text-coral-deep"
              }`}
            >
              {trend.text}
            </span>
          )}
        </p>
        {context && (
          <div className="mt-0.5 text-[12px] leading-snug text-ink-600">
            {context}
          </div>
        )}
      </div>
    </div>
  );
}
