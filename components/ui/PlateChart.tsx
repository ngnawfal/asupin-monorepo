"use client";

import { useEffect, useState } from "react";

import { TONE, TONE_VAR, type Tone } from "@/components/ds";

type Amount = { value: number; target: number };

const SIZE = 220;
const C = SIZE / 2;
const STROKE = 9;

/** Three rings inside the plate well, outermost first. */
const RINGS: { key: "carbs" | "protein" | "fat"; label: string; tone: Tone; r: number }[] = [
  { key: "carbs", label: "Karbo", tone: "daun", r: 68 },
  { key: "protein", label: "Protein", tone: "tempe", r: 55 },
  { key: "fat", label: "Lemak", tone: "kunyit", r: 42 },
];

function ratio({ value, target }: Amount): number {
  if (!(target > 0) || !(value > 0)) return 0;
  return Math.min(1, value / target);
}

const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

/**
 * "Piring hari ini": a top-down plate whose rings fill with today's carbs, protein and fat
 * against their targets. Rings draw from zero on mount; the kcal total sits in the middle.
 */
export function PlateChart({
  carbs,
  protein,
  fat,
  kcal,
}: {
  carbs: Amount;
  protein: Amount;
  fat: Amount;
  kcal: Amount;
}) {
  const amounts = { carbs, protein, fat };
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const summary =
    `Piring hari ini: ${fmt(kcal.value)} dari ${fmt(kcal.target)} kkal. ` +
    RINGS.map((r) => `${r.label} ${fmt(amounts[r.key].value)} dari ${fmt(amounts[r.key].target)} gram`).join(", ") +
    ".";

  return (
    <div>
      <div role="img" aria-label={summary} className="relative mx-auto aspect-square w-full max-w-[232px]">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full" aria-hidden="true">
          {/* Rim, then the plate well. */}
          <circle cx={C} cy={C} r={106} fill="var(--color-ink-100)" stroke="var(--color-ink-200)" strokeWidth={1} />
          <circle cx={C} cy={C} r={88} fill="var(--surface)" stroke="var(--color-ink-200)" strokeWidth={1} />
          <circle cx={C} cy={C} r={81} fill="none" stroke="var(--color-ink-100)" strokeWidth={1} />

          <g transform={`rotate(-90 ${C} ${C})`}>
            {RINGS.map((ring) => {
              const len = 2 * Math.PI * ring.r;
              const p = ratio(amounts[ring.key]);
              return (
                <g key={ring.key}>
                  <circle
                    cx={C}
                    cy={C}
                    r={ring.r}
                    fill="none"
                    stroke="var(--color-ink-100)"
                    strokeOpacity={0.6}
                    strokeWidth={STROKE}
                  />
                  <circle
                    cx={C}
                    cy={C}
                    r={ring.r}
                    fill="none"
                    stroke={TONE_VAR[ring.tone]}
                    strokeWidth={STROKE}
                    strokeLinecap="round"
                    strokeDasharray={len}
                    strokeDashoffset={drawn ? len * (1 - p) : len}
                    opacity={p > 0 ? 1 : 0}
                    className="transition-[stroke-dashoffset] duration-[900ms] ease-[cubic-bezier(0.19,1,0.22,1)] motion-reduce:transition-none"
                  />
                </g>
              );
            })}
          </g>
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
          <p className="num text-[28px] font-medium leading-none tracking-[-0.03em] text-ink-950">
            {fmt(kcal.value)}
          </p>
          <p className="mt-1.5 font-mono text-[11px] text-ink-500">dari {fmt(kcal.target)} kkal</p>
        </div>
      </div>

      <ul className="mt-5 divide-y divide-ink-100 border-t border-ink-100">
        {RINGS.map((ring) => {
          const a = amounts[ring.key];
          const over = a.target > 0 && a.value > a.target;
          return (
            <li key={ring.key} className="flex items-center gap-2.5 py-2 text-sm">
              <span className={`h-2 w-2 shrink-0 rounded-full ${TONE[ring.tone].solid}`} aria-hidden="true" />
              <span className="text-ink-700">{ring.label}</span>
              {over && (
                <span className="rounded-full bg-sambal-soft px-2 py-0.5 text-[11px] text-ink-900">lewat target</span>
              )}
              <span className="num ml-auto font-mono text-[13px] text-ink-900">
                {fmt(a.value)} g <span className="text-ink-500">/ {fmt(a.target)} g</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
