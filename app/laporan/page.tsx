"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Drumstick,
  Flame,
  Lightbulb,
  Plus,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  ButtonLink,
  Card,
  CardHeader,
  StatCard,
} from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { MoodCheckIn } from "@/components/ui/MoodCheckIn";
import { WellbeingPanel } from "@/components/ui/WellbeingPanel";
import { api, ApiError } from "@/lib/api";
import {
  formatDateID,
  formatRupiah,
  getMondayISO,
  getTodayISO,
} from "@/lib/format";
import type { WeeklyReportDay, WeeklyReportResponse } from "@/lib/types";

function shiftDays(isoDate: string, delta: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "8 Des – 14 Des 2026": short enough for the header at 390 px. */
function formatWeekRange(start: string, end: string): string {
  const a = new Date(`${start}T00:00:00`);
  const b = new Date(`${end}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) {
    return formatDateID(start);
  }
  const left = a.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  const right = b.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${left} – ${right}`;
}

const kcal = (n: number) => Math.round(n).toLocaleString("id-ID");
const grams = (n: number) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

const NAV_BTN =
  "press inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-ink-50 hover:text-ink-950 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-40";

/** Chart geometry (px): bar plot height and the day-label strip under it. */
const PLOT_H = 192;
const LABEL_H = 48;

interface ChartDay {
  date: string;
  short: string;
  long: string;
  dayNum: number;
  data: WeeklyReportDay | null;
}

function hasEntries(d: ChartDay): d is ChartDay & { data: WeeklyReportDay } {
  return !!d.data && d.data.entries > 0;
}

function describeDay(d: ChartDay): string {
  if (!hasEntries(d)) return `${d.long}: belum ada catatan`;
  return `${d.long}: ${kcal(d.data.calories)} kkal, ${grams(d.data.protein_g)} g protein, ${formatRupiah(d.data.spent_idr)}, ${d.data.entries} kali makan`;
}

/**
 * Seven pill bars Monday to Sunday against a dashed daily target line.
 * Logged days are hatched; the selected day (today by default) is solid forest
 * with a floating value pill. Hover, focus or tap selects a bar.
 */
function WeekChart({ report }: { report: WeeklyReportResponse }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Satu frame setelah mount agar batang tumbuh dari 0.
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const todayIso = getTodayISO();
  const days: ChartDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDays(report.week_start, i);
    const dt = new Date(`${date}T00:00:00`);
    return {
      date,
      short: dt.toLocaleDateString("id-ID", { weekday: "short" }),
      long: dt.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "short",
      }),
      dayNum: dt.getDate(),
      data: report.days.find((x) => x.date === date) ?? null,
    };
  });

  const todayIdx = days.findIndex((d) => d.date === todayIso);
  const lastLogged = days.findLastIndex(hasEntries);
  const fallback = todayIdx >= 0 ? todayIdx : lastLogged >= 0 ? lastLogged : null;
  const active = hover ?? picked ?? fallback;
  const focus = active === null ? null : days[active];

  const top = Math.max(
    report.target_kcal * 1.2,
    ...days.map((d) => d.data?.calories ?? 0),
    100
  );
  const targetPct = (report.target_kcal / top) * 100;
  const isEmpty = !days.some(hasEntries);

  return (
    <figure>
      <figcaption className="sr-only">
        Kalori harian minggu ini dibanding target {kcal(report.target_kcal)} kkal per hari.
        <ul>
          {days.map((d) => (
            <li key={d.date}>{describeDay(d)}</li>
          ))}
        </ul>
      </figcaption>

      <div className="relative mt-10" onMouseLeave={() => setHover(null)}>
        {/* Dashed target line with its pill in the right gutter */}
        <div
          className="pointer-events-none absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-coral/70"
          style={{ bottom: LABEL_H + (targetPct / 100) * PLOT_H }}
          aria-hidden="true"
        >
          <span className="absolute right-0 top-0 -translate-y-1/2 rounded-full bg-coral-soft px-2 py-0.5 text-[11px] font-semibold text-ink-900">
            target
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1 pr-14 sm:gap-3">
          {days.map((d, i) => {
            const has = hasEntries(d);
            const cal = d.data?.calories ?? 0;
            const h = has ? Math.max(8, (cal / top) * 100) : 0;
            const isActive = active === i;
            const isToday = i === todayIdx;
            const pillPos =
              i === 0 ? "left-0" : i === 6 ? "right-0" : "left-1/2 -translate-x-1/2";
            return (
              <button
                key={d.date}
                type="button"
                aria-label={describeDay(d)}
                aria-pressed={isActive}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => setPicked(i)}
                className="group flex min-w-0 flex-col items-center rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <span
                  className="relative flex w-full items-end justify-center"
                  style={{ height: PLOT_H }}
                >
                  {isActive && (
                    <span
                      className={`anim-pop absolute z-20 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-float ${pillPos} ${
                        has ? "bg-forest text-white" : "bg-surface text-ink-700 ring-1 ring-ink-200"
                      }`}
                      style={{ bottom: has ? `calc(${h}% + 8px)` : 32 }}
                      aria-hidden="true"
                    >
                      {has ? (
                        <>
                          <span className="num">{kcal(cal)}</span> kkal
                        </>
                      ) : (
                        "Kosong"
                      )}
                    </span>
                  )}
                  {has ? (
                    <span
                      className={`block w-full max-w-11 rounded-full transition-[height] duration-700 ease-out motion-reduce:transition-none ${
                        isActive ? "bg-forest" : "hatch group-hover:brightness-95"
                      }`}
                      style={{
                        height: mounted ? `${h}%` : "0%",
                        transitionDelay: `${i * 50}ms`,
                        ...(isActive ? {} : { backgroundColor: "var(--mint)" }),
                      }}
                    />
                  ) : (
                    <span
                      className={`hatch block h-6 w-full max-w-11 rounded-full ${
                        isActive ? "ring-2 ring-inset ring-ink-300" : ""
                      }`}
                    />
                  )}
                </span>
                <span
                  className="flex flex-col items-center justify-center gap-0.5"
                  style={{ height: LABEL_H }}
                  aria-hidden="true"
                >
                  <span
                    className={`text-[12px] capitalize ${
                      isActive ? "font-semibold text-ink-950" : "font-medium text-ink-500"
                    }`}
                  >
                    {d.short}
                  </span>
                  <span
                    className={`num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] ${
                      isToday ? "bg-lime font-semibold text-forest" : "text-ink-500"
                    }`}
                  >
                    {d.dayNum}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary */}
      <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-ink-50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0" aria-hidden="true">
          <p className="text-[12px] font-medium capitalize text-ink-500">
            {focus ? focus.long : "Pilih satu hari"}
          </p>
          <p className="num mt-0.5 text-sm text-ink-950">
            {focus && hasEntries(focus) ? (
              <>
                <span className="font-semibold">{kcal(focus.data.calories)} kkal</span>
                <span className="text-ink-600">
                  {" "}
                  · {grams(focus.data.protein_g)} g protein ·{" "}
                  {formatRupiah(focus.data.spent_idr)} · {focus.data.entries}× makan
                  {focus.data.burned_calories && focus.data.burned_calories > 0
                    ? ` · −${kcal(focus.data.burned_calories)} kkal aktivitas`
                    : ""}
                </span>
              </>
            ) : (
              <span className="text-ink-600">Belum ada catatan</span>
            )}
          </p>
        </div>
        <p className="text-[13px] text-ink-600 sm:text-right">
          Rata-rata{" "}
          <span className="num font-semibold text-ink-950">
            {kcal(report.avg_calories)} kkal
          </span>{" "}
          per hari
          <span className="num"> · {report.avg_calories_pct_of_target}% dari target</span>
        </p>
      </div>

      <div
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-500"
        aria-hidden="true"
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="hatch h-3 w-3 rounded-full" style={{ backgroundColor: "var(--mint)" }} />
          Kalori masuk
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-forest" />
          Hari dipilih
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-[1.5px] border-dashed border-coral" />
          Target harian
        </span>
      </div>

      {isEmpty && (
        <div className="mt-5 flex flex-col items-start gap-3 border-t border-ink-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-600">
            Belum ada catatan makan pada minggu ini. Mulai catat, grafiknya terisi sendiri.
          </p>
          <ButtonLink href="/tracker" variant="primary" size="sm">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Catat makan
          </ButtonLink>
        </div>
      )}
    </figure>
  );
}

export default function LaporanPage() {
  const { isAuthenticated, authReady } = useApp();
  const [weekStart, setWeekStart] = useState("");
  const [thisMonday, setThisMonday] = useState("");
  const [report, setReport] = useState<WeeklyReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Tanggal dihitung di client agar tidak mismatch saat prerender.
    const monday = getMondayISO();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThisMonday(monday);
    setWeekStart(monday);
  }, []);

  const fetchReport = useCallback(async (silent = false) => {
    if (!weekStart) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await api.getWeeklyReport(weekStart);
      setReport(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal memuat laporan mingguan."
      );
    } finally {
      setLoading(false);
    }
  }, [weekStart]);

  useEffect(() => {
    if (authReady && isAuthenticated && weekStart) {
      // Sinkronisasi dengan server saat auth siap / minggu berganti.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchReport();
    }
  }, [authReady, isAuthenticated, weekStart, fetchReport]);

  const isThisWeek = !!thisMonday && weekStart === thisMonday;
  const overBudget =
    !!report &&
    report.weekly_budget_idr > 0 &&
    report.total_spent_idr > report.weekly_budget_idr;

  return (
    <AppShell
      title="Laporan mingguan"
      subtitle="Lihat pola makan, budget, dan suasana hatimu minggu ini."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <div className="card-raise inline-flex items-center gap-1 rounded-full bg-surface p-1">
            <button
              type="button"
              disabled={!weekStart}
              onClick={() => setWeekStart((w) => shiftDays(w, -7))}
              className={NAV_BTN}
              title="Minggu sebelumnya"
              aria-label="Minggu sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span
              className="flex h-10 items-center gap-2 px-2 text-sm font-semibold text-ink-950"
              aria-live="polite"
            >
              <CalendarRange className="h-4 w-4 text-brand" aria-hidden="true" />
              <span className="num whitespace-nowrap">
                {weekStart
                  ? formatWeekRange(weekStart, shiftDays(weekStart, 6))
                  : formatDateID(weekStart)}
              </span>
            </span>
            <button
              type="button"
              disabled={!weekStart || isThisWeek}
              onClick={() => setWeekStart((w) => shiftDays(w, 7))}
              className={NAV_BTN}
              title="Minggu berikutnya"
              aria-label="Minggu berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => thisMonday && setWeekStart(thisMonday)}
            aria-pressed={isThisWeek}
            disabled={!thisMonday}
            className={`press inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
              isThisWeek
                ? "bg-lime text-forest"
                : "bg-surface text-ink-900 ring-1 ring-ink-200 hover:bg-ink-50"
            }`}
          >
            {isThisWeek && (
              <span className="h-1.5 w-1.5 rounded-full bg-forest" aria-hidden="true" />
            )}
            Minggu ini
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-2xl bg-coral-soft px-4 py-3 text-sm text-ink-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
            <span className="min-w-0 flex-1">{error}</span>
            <Button variant="secondary" size="sm" onClick={() => fetchReport()}>
              Coba lagi
            </Button>
          </div>
        )}

        {loading ? (
          <div className="space-y-5" aria-busy="true" aria-label="Menghitung laporan mingguan">
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="skeleton h-72 rounded-3xl!" />
              <div className="skeleton h-72 rounded-3xl!" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-[84px] rounded-3xl!" />
              ))}
            </div>
            <div className="skeleton h-96 rounded-3xl!" />
          </div>
        ) : (
          report && (
            <>
              {/* Wellbeing + mood */}
              {report.wellbeing && (
                <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                  <div className="anim-rise min-w-0">
                    <WellbeingPanel wellbeing={report.wellbeing} />
                  </div>
                  <div
                    id="check-in"
                    className="anim-rise min-w-0 scroll-mt-24"
                    style={{ "--d": "80ms" } as React.CSSProperties}
                  >
                    <MoodCheckIn onSaved={() => fetchReport(true)} />
                  </div>
                </div>
              )}

              {/* Week at a glance */}
              <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
                <StatCard
                  icon={Flame}
                  tint="lime"
                  label="Rata-rata kalori"
                  value={kcal(report.avg_calories)}
                  unit="kkal/hr"
                  context={`${report.avg_calories_pct_of_target}% dari target ${kcal(report.target_kcal)}`}
                  className="anim-rise max-sm:flex-col max-sm:items-start"
                />
                <StatCard
                  icon={Drumstick}
                  tint="teal"
                  label="Rata-rata protein"
                  value={grams(report.avg_protein_g)}
                  unit="g/hr"
                  context={`Target ${report.target_protein_g} g/hari`}
                  className="anim-rise max-sm:flex-col max-sm:items-start"
                  style={{ "--d": "60ms" } as React.CSSProperties}
                />
                <StatCard
                  icon={Wallet}
                  tint={overBudget ? "coral" : "mint"}
                  label="Total belanja"
                  value={formatRupiah(report.total_spent_idr)}
                  context={
                    overBudget
                      ? `Lewat ${formatRupiah(report.total_spent_idr - report.weekly_budget_idr)} dari budget`
                      : `Budget ${formatRupiah(report.weekly_budget_idr)}`
                  }
                  className="anim-rise max-sm:flex-col max-sm:items-start"
                  style={{ "--d": "120ms" } as React.CSSProperties}
                />
                <StatCard
                  icon={CalendarCheck}
                  tint="sky"
                  label="Skor konsistensi"
                  value={report.consistency_score}
                  unit="/100"
                  context={
                    (report.total_burned_calories ?? 0) > 0
                      ? `${report.logged_days}/7 hari · Terbakar ${kcal(report.total_burned_calories ?? 0)} kkal (${(report.total_distance_km ?? 0).toFixed(1)} km)`
                      : `Tercatat ${report.logged_days} dari 7 hari`
                  }
                  className="anim-rise max-sm:flex-col max-sm:items-start"
                  style={{ "--d": "180ms" } as React.CSSProperties}
                />
              </div>

              {/* Daily chart + advice */}
              <div
                className={`grid grid-cols-1 items-start gap-5 ${report.advice?.length ? "xl:grid-cols-[minmax(0,1fr)_360px]" : ""}`}
              >
                <Card className="min-w-0">
                  <CardHeader
                    title="Kalori per hari"
                    description={`Target ${kcal(report.target_kcal)} kkal per hari. Sentuh batang untuk rinciannya.`}
                  />
                  <WeekChart key={report.week_start} report={report} />
                </Card>

                {report.advice && report.advice.length > 0 && (
                  <Card className="min-w-0">
                    <CardHeader
                      title="Saran minggu ini"
                      description="Langkah kecil dari pola makanmu."
                    />
                    <ul className="divide-y divide-ink-100">
                      {report.advice.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-soft text-forest"
                            aria-hidden="true"
                          >
                            <Lightbulb className="h-4 w-4" />
                          </span>
                          <span className="pt-1 text-sm leading-relaxed text-ink-800">
                            {item}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
              </div>
            </>
          )
        )}
      </div>
    </AppShell>
  );
}
