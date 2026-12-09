import type { LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { TONE, type Tone } from "./tones";

/**
 * Stat tile: a bumbu-coloured icon square, a mono label, one big number with its unit, and one
 * line of context. Used in rows of 2 (mobile) to 4 (desktop).
 */
export function KpiTile({
  icon: Icon,
  tone,
  label,
  value,
  unit,
  context,
  className = "",
  style,
}: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: ReactNode;
  unit?: string;
  context?: ReactNode;
  className?: string;
  /** e.g. `{ "--d": "80ms" }` for a staggered `.anim-rise`. */
  style?: CSSProperties;
}) {
  const t = TONE[tone];
  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-ink-100 bg-surface p-4 sm:flex-row sm:items-start ${className}`}
      style={style}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.solid} text-white`}
        aria-hidden="true"
      >
        <Icon className="h-5 w-5" strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">{label}</p>
        <p className="num mt-0.5 text-2xl font-medium tracking-[-0.03em] text-ink-950">
          {value}
          {unit && <span className="ml-1 text-sm font-normal tracking-normal text-ink-500">{unit}</span>}
        </p>
        {context && <p className="mt-0.5 text-xs text-ink-500">{context}</p>}
      </div>
    </div>
  );
}
