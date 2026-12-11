"use client";

import { useEffect, useState } from "react";
import type { AdminDailyPoint } from "@/lib/types";
import { fmtNum } from "./format";

export type DailyMetric = "active_users" | "food_logs";

const METRIC_UNIT: Record<DailyMetric, string> = {
  active_users: "pengguna aktif",
  food_logs: "catatan makan",
};

const PLOT_H = 168;
const LABEL_H = 40;

function dayInfo(date: string) {
  const d = new Date(`${date}T00:00:00`);
  return {
    short: d.toLocaleDateString("id-ID", { weekday: "short" }),
    long: d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" }),
    dayNum: d.getDate(),
  };
}

/**
 * 14 pill bars (oldest left). Days with activity are hatched mint, empty days a short hatched stub,
 * the selected day (latest by default) is solid forest with a floating value pill.
 */
export function DailyChart({ daily, metric }: { daily: AdminDailyPoint[]; metric: DailyMetric }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const last = daily.length - 1;
  const active = hover ?? picked ?? (last >= 0 ? last : null);
  const focus = active === null ? null : daily[active];
  const top = Math.max(4, ...daily.map((d) => d[metric]));
  const unit = METRIC_UNIT[metric];
  const isEmpty = daily.every((d) => d[metric] === 0);

  return (
    <figure>
      <figcaption className="sr-only">
        {unit} per hari selama 14 hari terakhir.
        <ul>
          {daily.map((d) => (
            <li key={d.date}>
              {dayInfo(d.date).long}: {d[metric]} {unit}
            </li>
          ))}
        </ul>
      </figcaption>

      <div className="mt-8 grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1 sm:gap-2" onMouseLeave={() => setHover(null)}>
        {daily.map((d, i) => {
          const value = d[metric];
          const has = value > 0;
          const h = has ? Math.max(8, (value / top) * 100) : 0;
          const isActive = active === i;
          const info = dayInfo(d.date);
          const pillPos = i < 2 ? "left-0" : i > daily.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2";
          return (
            <button
              key={d.date}
              type="button"
              aria-label={`${info.long}: ${fmtNum(value)} ${unit}`}
              aria-pressed={isActive}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => setPicked(i)}
              className="group flex min-w-0 flex-col items-center rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span className="relative flex w-full items-end justify-center" style={{ height: PLOT_H }}>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={`anim-pop absolute z-20 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-float ${pillPos} ${
                      has ? "bg-forest text-white" : "bg-surface text-ink-700 ring-1 ring-ink-200"
                    }`}
                    style={{ bottom: has ? `calc(${h}% + 8px)` : 32 }}
                  >
                    <span className="num">{fmtNum(value)}</span>
                  </span>
                )}
                {has ? (
                  <span
                    className={`block w-full max-w-8 rounded-full transition-[height] duration-700 ease-out motion-reduce:transition-none ${
                      isActive ? "bg-forest" : "hatch group-hover:brightness-95"
                    }`}
                    style={{
                      height: mounted ? `${h}%` : "0%",
                      transitionDelay: `${i * 30}ms`,
                      ...(isActive ? {} : { backgroundColor: "var(--mint)" }),
                    }}
                  />
                ) : (
                  <span
                    className={`hatch block h-6 w-full max-w-8 rounded-full ${isActive ? "ring-2 ring-inset ring-ink-300" : ""}`}
                  />
                )}
              </span>
              <span className="flex flex-col items-center justify-center gap-0.5" style={{ height: LABEL_H }} aria-hidden="true">
                <span
                  className={`hidden text-[11px] capitalize sm:block ${
                    isActive ? "font-semibold text-ink-950" : "font-medium text-ink-500"
                  }`}
                >
                  {info.short}
                </span>
                <span
                  className={`num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] ${
                    i === last ? "bg-lime font-semibold text-forest" : isActive ? "font-semibold text-ink-950" : "text-ink-500"
                  }`}
                >
                  {info.dayNum}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-1 rounded-2xl bg-ink-50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between" aria-hidden="true">
        <p className="text-[12px] font-medium capitalize text-ink-600">{focus ? dayInfo(focus.date).long : "Pilih satu hari"}</p>
        {focus && (
          <p className="num text-sm text-ink-600">
            <span className="font-semibold text-ink-950">{fmtNum(focus.active_users)}</span> aktif ·{" "}
            <span className="font-semibold text-ink-950">{fmtNum(focus.food_logs)}</span> catatan ·{" "}
            <span className="font-semibold text-ink-950">{fmtNum(focus.signups)}</span> daftar baru
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-500" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <span className="hatch h-3 w-3 rounded-full" style={{ backgroundColor: "var(--mint)" }} />
          Ada aktivitas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="hatch h-3 w-3 rounded-full" />
          Kosong
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-forest" />
          Hari dipilih
        </span>
      </div>

      {isEmpty && (
        <p className="mt-4 border-t border-ink-100 pt-4 text-sm text-ink-600">
          Belum ada {unit} dalam 14 hari terakhir. Grafik terisi sendiri begitu pengguna mulai memakai Asupin.
        </p>
      )}
    </figure>
  );
}
