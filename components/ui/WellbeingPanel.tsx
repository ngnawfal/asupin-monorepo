"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  HeartPulse,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";
import { Card, Eyebrow, TONE_VAR } from "@/components/ds";
import type { Wellbeing, WellbeingLevel } from "@/lib/types";

/** Level badge: outline only, meaning carried by the icon colour. */
const LEVEL_STYLE: Record<
  WellbeingLevel,
  { label: string; icon: string; Icon: LucideIcon }
> = {
  seimbang: { label: "Seimbang", icon: "text-brand", Icon: CheckCircle2 },
  cukup: { label: "Cukup", icon: "text-amber-600", Icon: AlertCircle },
  perlu_perhatian: {
    label: "Perlu perhatian",
    icon: "text-sambal",
    Icon: HeartPulse,
  },
};

const RING_SIZE = 128;
const RING_STROKE = 10;
const RING_R = (RING_SIZE - RING_STROKE) / 2;
const RING_C = 2 * Math.PI * RING_R;

function clampPct(v: number): number {
  return Math.min(100, Math.max(0, v));
}

function Bar({
  label,
  value,
  index,
  mounted,
  color,
  hint,
}: {
  label: string;
  value: number | null;
  index: number;
  mounted: boolean;
  color: string;
  hint?: string;
}) {
  const pct = value === null ? 0 : clampPct(value);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[13px] text-ink-800">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
            aria-hidden="true"
          />
          {label}
        </span>
        {value === null ? (
          <span className="text-xs text-ink-500">{hint}</span>
        ) : (
          <span className="num font-mono text-[13px] text-ink-950">
            {Math.round(pct)}
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === null ? undefined : Math.round(pct)}
        aria-valuetext={value === null ? hint : undefined}
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-ink-100"
      >
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{
            width: mounted ? `${pct}%` : "0%",
            backgroundColor: color,
            transitionDelay: `${index * 90}ms`,
          }}
        />
      </div>
    </div>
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
        <Eyebrow>Skor kesejahteraan</Eyebrow>
        <h3 className="mt-1 text-base font-medium text-ink-950">
          Skor kesejahteraanmu belum muncul
        </h3>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-700">
          {wellbeing.mood_logged_days > 0
            ? "Check-in moodmu sudah tercatat. "
            : ""}
          Skor tampil setelah ada cukup data: catat minimal 2 kali makan hari
          ini, atau lanjutkan besok. Hari yang belum selesai tidak dinilai.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/tracker"
            className="press inline-flex items-center rounded-xl bg-brand px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-deep cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            Catat makan
          </Link>
          <Link
            href="#check-in"
            className="press inline-flex items-center rounded-xl border border-ink-200 px-3.5 py-2 text-xs font-medium text-ink-800 hover:bg-ink-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Check-in mood
          </Link>
        </div>
      </Card>
    );
  }

  const style = LEVEL_STYLE[level ?? "cukup"];
  const shown = mounted ? clampPct(score) : 0;
  const offset = RING_C * (1 - shown / 100);

  return (
    <Card aria-label="Skor kesejahteraan">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center sm:w-40">
          <Eyebrow className="mb-3 self-start sm:self-center">
            Skor kesejahteraan
          </Eyebrow>
          <div
            className="relative"
            style={{ width: RING_SIZE, height: RING_SIZE }}
            role="img"
            aria-label={`Skor kesejahteraan ${Math.round(score)} dari 100, ${style.label}`}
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
              <span className="num text-4xl font-medium leading-none tracking-[-0.03em] text-ink-950">
                {Math.round(score)}
              </span>
              <span className="mt-1 font-mono text-[11px] text-ink-500">
                dari 100
              </span>
            </div>
          </div>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-ink-200 px-2.5 py-1 text-xs font-medium text-ink-800">
            <style.Icon className={`h-3.5 w-3.5 ${style.icon}`} aria-hidden="true" />
            {style.label}
          </span>
          <p className="mt-2 max-w-[11rem] text-center text-xs leading-snug text-ink-500">
            Skor ini membantu refleksi, bukan diagnosis.
          </p>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-4 sm:border-l sm:border-ink-100 sm:pl-6">
          <Eyebrow>Yang membentuk skormu</Eyebrow>
          <Bar
            label="Keteraturan makan"
            value={components.regularity}
            index={0}
            mounted={mounted}
            color={TONE_VAR.daun}
            hint="Belum cukup data"
          />
          <Bar
            label="Gizi"
            value={components.nutrition}
            index={1}
            mounted={mounted}
            color={TONE_VAR.kunyit}
            hint="Dinilai setelah harinya selesai"
          />
          <Bar
            label="Budget"
            value={components.budget}
            index={2}
            mounted={mounted}
            color={TONE_VAR.sambal}
          />
          <Bar
            label="Mood"
            value={components.mood}
            index={3}
            mounted={mounted}
            color={TONE_VAR.telang}
            hint="Belum ada check-in"
          />
        </div>
      </div>

      {insights.length > 0 && (
        <ul className="mt-6 divide-y divide-ink-100 border-t border-ink-100">
          {insights.map((text, i) => (
            <li
              key={i}
              className="anim-rise flex items-start gap-3 py-3 last:pb-0 text-sm text-ink-800"
              style={{ "--d": `${300 + i * 80}ms` } as React.CSSProperties}
            >
              <Lightbulb
                className="mt-0.5 h-4 w-4 shrink-0 text-kunyit"
                aria-hidden="true"
              />
              <span className="leading-relaxed">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
