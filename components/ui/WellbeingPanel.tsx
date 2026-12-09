"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  HeartPulse,
  Lightbulb,
  Sprout,
  type LucideIcon,
} from "lucide-react";
import type { Wellbeing, WellbeingLevel } from "@/lib/types";

const LEVEL_STYLE: Record<
  WellbeingLevel,
  { label: string; stroke: string; text: string; badge: string; Icon: LucideIcon }
> = {
  seimbang: {
    label: "Seimbang",
    stroke: "#1b7a56",
    text: "text-emerald-800",
    badge: "bg-emerald-50 border-emerald-200",
    Icon: CheckCircle2,
  },
  cukup: {
    label: "Cukup",
    stroke: "#c98a1d",
    text: "text-amber-800",
    badge: "bg-amber-50 border-amber-200",
    Icon: AlertCircle,
  },
  perlu_perhatian: {
    label: "Perlu perhatian",
    stroke: "#c2553f",
    text: "text-rose-800",
    badge: "bg-rose-50 border-rose-200",
    Icon: HeartPulse,
  },
};

const RING_SIZE = 128;
const RING_STROKE = 11;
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
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-emerald-900">{label}</span>
        <span className="text-emerald-700">
          {value === null ? hint : Math.round(pct)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === null ? undefined : Math.round(pct)}
        aria-valuetext={value === null ? hint : undefined}
        className="mt-1 h-2 w-full overflow-hidden rounded-full bg-emerald-100"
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
      <section
        className="bg-white rounded-2xl border border-emerald-100 shadow-xs p-5"
        aria-label="Skor kesejahteraan"
      >
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 shrink-0 rounded-full bg-[#e6f5ee] text-[#1b7a56] flex items-center justify-center">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-emerald-950">
              Skor kesejahteraanmu belum muncul
            </h3>
            <p className="mt-1 text-sm text-emerald-800 leading-relaxed">
              {wellbeing.mood_logged_days > 0
                ? "Check-in moodmu sudah tercatat. "
                : ""}
              Skor tampil setelah ada cukup data: catat minimal 2 kali makan
              hari ini, atau lanjutkan besok. Hari yang belum selesai tidak
              dinilai.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/tracker"
                className="press inline-flex items-center rounded-xl bg-[#1b7a56] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#146345] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
              >
                Catat makan
              </Link>
              <Link
                href="#check-in"
                className="press inline-flex items-center rounded-xl border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
              >
                Check-in mood
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const style = LEVEL_STYLE[level ?? "cukup"];
  const shown = mounted ? clampPct(score) : 0;
  const offset = RING_C * (1 - shown / 100);

  return (
    <section
      className="bg-white rounded-2xl border border-emerald-100 shadow-xs p-5"
      aria-label="Skor kesejahteraan"
    >
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center">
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
                stroke="#e3f1ea"
                strokeWidth={RING_STROKE}
              />
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_R}
                fill="none"
                stroke={style.stroke}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={offset}
                className="transition-[stroke-dashoffset] duration-[900ms] ease-out motion-reduce:transition-none"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-emerald-950 leading-none">
                {Math.round(score)}
              </span>
              <span className="mt-0.5 text-[11px] text-emerald-700">dari 100</span>
            </div>
          </div>
          <span
            className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${style.badge} ${style.text}`}
          >
            <style.Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {style.label}
          </span>
          <p className="mt-2 max-w-[11rem] text-center text-[11px] leading-snug text-emerald-700">
            Skor ini membantu refleksi, bukan diagnosis.
          </p>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-3.5">
          <h3 className="text-sm font-bold text-emerald-950">
            Yang membentuk skormu
          </h3>
          <Bar
            label="Keteraturan makan"
            value={components.regularity}
            index={0}
            mounted={mounted}
            color="#1b7a56"
            hint="Belum cukup data"
          />
          <Bar
            label="Gizi"
            value={components.nutrition}
            index={1}
            mounted={mounted}
            color="#3fa57a"
            hint="Dinilai setelah harinya selesai"
          />
          <Bar
            label="Budget"
            value={components.budget}
            index={2}
            mounted={mounted}
            color="#c98a1d"
          />
          <Bar
            label="Mood"
            value={components.mood}
            index={3}
            mounted={mounted}
            color="#6a9fc4"
            hint="Belum ada check-in"
          />
        </div>
      </div>

      {insights.length > 0 && (
        <ul className="mt-5 space-y-2 border-t border-emerald-100 pt-4">
          {insights.map((text, i) => (
            <li
              key={i}
              className="anim-rise flex items-start gap-2 text-sm text-emerald-900"
              style={{ "--d": `${300 + i * 80}ms` } as React.CSSProperties}
            >
              <Lightbulb
                className="mt-0.5 h-4 w-4 shrink-0 text-[#c98a1d]"
                aria-hidden="true"
              />
              <span className="leading-relaxed">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
