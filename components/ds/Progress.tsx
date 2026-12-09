import { TONE_VAR, type Tone } from "./tones";

/** Thin rounded progress bar with an optional label row (like the references' metric bars). */
export function ProgressBar({
  value,
  max = 100,
  tone = "daun",
  label,
  valueLabel,
  className = "",
}: {
  value: number;
  max?: number;
  tone?: Tone;
  label?: string;
  valueLabel?: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={className}>
      {(label || valueLabel) && (
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[12px]">
          {label && <span className="text-ink-600">{label}</span>}
          {valueLabel && <span className="num font-medium text-ink-900">{valueLabel}</span>}
        </div>
      )}
      <div
        className="h-2 overflow-hidden rounded-full bg-ink-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
        aria-label={label}
      >
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${pct}%`, background: TONE_VAR[tone] }}
        />
      </div>
    </div>
  );
}

/** Half-circle gauge (step-tracker style) with the value in the middle. */
export function Gauge({
  value,
  max,
  tone = "daun",
  center,
  sub,
  size = 180,
  label,
}: {
  value: number;
  max: number;
  tone?: Tone;
  center: string;
  sub?: string;
  size?: number;
  label: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const r = 70;
  const len = Math.PI * r;
  return (
    <div className="relative mx-auto" style={{ width: size, height: size * 0.62 }} role="img" aria-label={label}>
      <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
        <path d="M20 100 A70 70 0 0 1 160 100" fill="none" stroke="var(--color-ink-100)" strokeWidth="16" strokeLinecap="round" />
        <path
          d="M20 100 A70 70 0 0 1 160 100"
          fill="none"
          stroke={TONE_VAR[tone]}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={len * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none"
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="num text-[26px] font-medium leading-none tracking-[-0.03em] text-ink-950">{center}</p>
        {sub && <p className="mt-1 text-[12px] text-ink-500">{sub}</p>}
      </div>
    </div>
  );
}
