"use client";

import { useEffect, useState } from "react";

import { ProgressBar, TONE_VAR, type Tone } from "@/components/ds";

type Amount = { value: number; target: number };

const SIZE = 220;
const C = SIZE / 2;
const STROKE = 16;

/** Three concentric activity rings, outermost first. */
const RINGS: { key: "carbs" | "protein" | "fat"; label: string; tone: Tone; r: number }[] = [
  { key: "carbs", label: "Karbo", tone: "daun", r: 98 },
  { key: "protein", label: "Protein", tone: "teal", r: 78 },
  { key: "fat", label: "Lemak", tone: "lime", r: 58 },
];

function ratio({ value, target }: Amount): number {
  if (!(target > 0) || !(value > 0)) return 0;
  return Math.min(1, value / target);
}

const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

/**
 * "Asupan hari ini": Apple-activity-style rings for today's carbs, protein and fat against their
 * targets on ink tracks, the kcal total big and light in the middle, and a legend of thin bars.
 * Rings draw from zero on mount.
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
    `Asupan hari ini: ${fmt(kcal.value)} dari ${fmt(kcal.target)} kkal. ` +
    RINGS.map((r) => `${r.label} ${fmt(amounts[r.key].value)} dari ${fmt(amounts[r.key].target)} gram`).join(", ") +
    ".";

  return (
    <div>
      <div role="img" aria-label={summary} className="relative mx-auto aspect-square w-full max-w-[216px]">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full" aria-hidden="true">
          <g transform={`rotate(-90 ${C} ${C})`}>
            {RINGS.map((ring) => {
              const len = 2 * Math.PI * ring.r;
              const p = ratio(amounts[ring.key]);
              return (
                <g key={ring.key}>
                  <circle cx={C} cy={C} r={ring.r} fill="none" stroke="var(--color-ink-100)" strokeWidth={STROKE} />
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
                    className="transition-[stroke-dashoffset] duration-[1100ms] ease-[cubic-bezier(0.19,1,0.22,1)] motion-reduce:transition-none"
                  />
                </g>
              );
            })}
          </g>
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
          <p className="num text-[30px] font-medium leading-none tracking-[-0.03em] text-ink-950">
            {fmt(kcal.value)}
          </p>
          <p className="mt-1 text-[12px] text-ink-500">dari {fmt(kcal.target)} kkal</p>
        </div>
      </div>

      <ul className="mt-6 space-y-3.5">
        {RINGS.map((ring) => {
          const a = amounts[ring.key];
          const over = a.target > 0 && a.value > a.target;
          return (
            <li key={ring.key}>
              <ProgressBar
                value={a.value}
                max={a.target}
                tone={over ? "coral" : ring.tone}
                label={over ? `${ring.label} · lewat target` : ring.label}
                valueLabel={`${fmt(a.value)} / ${fmt(a.target)} g`}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
