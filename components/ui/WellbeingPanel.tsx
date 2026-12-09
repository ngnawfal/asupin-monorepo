"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  HeartPulse,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";
import {
  ButtonLink,
  Card,
  CardHeader,
  Eyebrow,
  ProgressBar,
  TONE_VAR,
  type Tone,
} from "@/components/ds";
import type { Wellbeing, WellbeingLevel } from "@/lib/types";

/** Level pill: soft fill, meaning carried by colour and icon. */
const LEVEL_STYLE: Record<
  WellbeingLevel,
  { label: string; pill: string; icon: string; Icon: LucideIcon }
> = {
  seimbang: {
    label: "Seimbang",
    pill: "bg-brand-soft text-brand-deep",
    icon: "text-brand",
    Icon: CheckCircle2,
  },
  cukup: {
    label: "Cukup",
    pill: "bg-lime-soft text-forest",
    icon: "text-lime-deep",
    Icon: AlertCircle,
  },
  perlu_perhatian: {
    label: "Perlu perhatian",
    pill: "bg-coral-soft text-ink-900",
    icon: "text-coral",
    Icon: HeartPulse,
  },
};

const RING_SIZE = 176;
const RING_STROKE = 14;
const RING_R = (RING_SIZE - RING_STROKE) / 2;
const RING_C = 2 * Math.PI * RING_R;

function clampPct(v: number): number {
  return Math.min(100, Math.max(0, v));
}

/** One score component: a thin bar, or a hatched track with a hint while data is missing. */
function Component({
  label,
  value,
  tone,
  mounted,
  hint,
}: {
  label: string;
  value: number | null;
  tone: Tone;
  mounted: boolean;
  hint?: string;
}) {
  if (value === null) {
    return (
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[12px]">
          <span className="text-ink-600">{label}</span>
          <span className="text-ink-500">{hint}</span>
        </div>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={hint}
          className="hatch h-2 rounded-full"
        />
      </div>
    );
  }
  const pct = clampPct(value);
  return (
    <ProgressBar
      label={label}
      value={mounted ? pct : 0}
      max={100}
      tone={tone}
      valueLabel={String(Math.round(pct))}
    />
  );
}

/** Empty ring placeholder for the "not enough data yet" state. */
function RingPlaceholder() {
  return (
    <svg
      width={112}
      height={112}
      viewBox="0 0 112 112"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle
        cx={56}
        cy={56}
        r={48}
        fill="none"
        stroke="var(--color-ink-100)"
        strokeWidth={12}
      />
      <circle
        cx={56}
        cy={56}
        r={48}
        fill="none"
        stroke="var(--color-ink-200)"
        strokeWidth={12}
        strokeDasharray="4 6"
      />
      <text
        x={56}
        y={62}
        textAnchor="middle"
        className="fill-ink-400 text-[20px] font-medium"
      >
        –
      </text>
    </svg>
  );
}

export function WellbeingPanel({ wellbeing }: { wellbeing: Wellbeing }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Satu frame setelah mount agar transisi dari 0 benar-benar berjalan.
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const { score, level, components, insights } = wellbeing;

  if (score === null) {
    return (
      <Card aria-label="Skor kesejahteraan">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <RingPlaceholder />
          <div className="min-w-0">
            <Eyebrow>Skor kesejahteraan</Eyebrow>
            <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
              Skor kesejahteraanmu belum muncul
            </h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-600">
              {wellbeing.mood_logged_days > 0
                ? "Check-in moodmu sudah tercatat. "
                : ""}
              Skor tampil setelah ada cukup data: catat minimal 2 kali makan hari
              ini, atau lanjutkan besok. Hari yang belum selesai tidak dinilai.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/tracker" variant="primary" size="sm">
                Catat makan
              </ButtonLink>
              <ButtonLink href="#check-in" variant="secondary" size="sm">
                Check-in mood
              </ButtonLink>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  const style = LEVEL_STYLE[level ?? "cukup"];
  const rounded = Math.round(score);
  const shown = mounted ? clampPct(score) : 0;
  const offset = RING_C * (1 - shown / 100);

  return (
    <Card aria-label="Skor kesejahteraan">
      <CardHeader
        title="Skor kesejahteraan"
        description="Membantu refleksi, bukan diagnosis."
      />

      <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-8">
        {/* Ring */}
        <div className="flex flex-col items-center">
          <div
            className="relative"
            style={{ width: RING_SIZE, height: RING_SIZE }}
            role="img"
            aria-label={`Skor kesejahteraan ${rounded} dari 100, ${style.label}`}
          >
            <svg
              width={RING_SIZE}
              height={RING_SIZE}
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_R}
                fill="none"
                stroke="var(--color-ink-100)"
                strokeWidth={RING_STROKE}
              />
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_R}
                fill="none"
                stroke={TONE_VAR.daun}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={offset}
                className="transition-[stroke-dashoffset] duration-[900ms] ease-out motion-reduce:transition-none"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="num text-[48px] font-medium leading-none tracking-[-0.04em] text-ink-950">
                {rounded}
              </span>
              <span className="mt-1.5 text-[12px] text-ink-500">dari 100</span>
            </div>
          </div>
          <span
            className={`mt-4 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold ${style.pill}`}
          >
            <style.Icon className={`h-3.5 w-3.5 ${style.icon}`} aria-hidden="true" />
            {style.label}
          </span>
        </div>

        {/* Components */}
        <div className="min-w-0 space-y-4 sm:border-l sm:border-ink-100 sm:pl-8">
          <p className="text-[13px] font-semibold text-ink-950">
            Yang membentuk skormu
          </p>
          <Component
            label="Keteraturan makan"
            value={components.regularity}
            tone="daun"
            mounted={mounted}
            hint="Belum cukup data"
          />
          <Component
            label="Gizi"
            value={components.nutrition}
            tone="lime"
            mounted={mounted}
            hint="Dinilai setelah harinya selesai"
          />
          <Component
            label="Budget"
            value={components.budget}
            tone="coral"
            mounted={mounted}
          />
          <Component
            label="Mood"
            value={components.mood}
            tone="teal"
            mounted={mounted}
            hint="Belum ada check-in"
          />
        </div>
      </div>

      {insights.length > 0 && (
        <ul className="mt-6 space-y-1 border-t border-ink-100 pt-4">
          {insights.map((text, i) => (
            <li
              key={i}
              className="anim-rise flex items-start gap-3 py-2 text-sm text-ink-800"
              style={{ "--d": `${300 + i * 80}ms` } as React.CSSProperties}
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-soft text-forest"
                aria-hidden="true"
              >
                <Lightbulb className="h-4 w-4" />
              </span>
              <span className="pt-1 leading-relaxed">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
