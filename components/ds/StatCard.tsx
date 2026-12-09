import type { LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

export type StatTint = "mint" | "lime" | "teal" | "coral" | "sky" | "white";

/**
 * Pastel stat card: white icon disc, label, big light number with unit, optional trend/context.
 * Rows of 2 (mobile) to 4 (desktop).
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
  /** short delta like "+3%"; positive = brand, negative = coral */
  trend?: { text: string; good: boolean };
  className?: string;
  style?: CSSProperties;
}) {
  const bg = tint === "white" ? "bg-surface card-raise" : `tint-${tint}`;
  return (
    <div className={`flex items-center gap-3.5 rounded-3xl p-4 ${bg} ${className}`} style={style}>
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-forest shadow-[0_4px_12px_-6px_rgba(15,42,29,0.35)]"
        aria-hidden="true"
      >
        <Icon className="h-5 w-5" strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12px] font-medium text-ink-600">{label}</p>
        <p className="num flex items-baseline gap-1.5 text-[22px] font-medium leading-tight tracking-[-0.03em] text-ink-950">
          <span className="truncate">{value}</span>
          {unit && <span className="text-[13px] font-normal tracking-normal text-ink-500">{unit}</span>}
          {trend && (
            <span className={`text-[11px] font-semibold tracking-normal ${trend.good ? "text-brand" : "text-coral"}`}>
              {trend.text}
            </span>
          )}
        </p>
        {context && <p className="truncate text-[12px] text-ink-500">{context}</p>}
      </div>
    </div>
  );
}
