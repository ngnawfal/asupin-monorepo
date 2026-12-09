"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Drumstick,
  Flame,
  Lightbulb,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader, KpiTile } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { MoodCheckIn } from "@/components/ui/MoodCheckIn";
import { WellbeingPanel } from "@/components/ui/WellbeingPanel";
import { api, ApiError } from "@/lib/api";
import { formatDateID, formatRupiah, getMondayISO } from "@/lib/format";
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

interface ChartDay {
  date: string;
  short: string;
  long: string;
  dayNum: number;
  data: WeeklyReportDay | null;
}

function describeDay(d: ChartDay): string {
  if (!d.data || d.data.entries === 0) return `${d.long}: belum ada catatan`;
  return `${d.long}: ${kcal(d.data.calories)} kkal, ${grams(d.data.protein_g)} g protein, ${formatRupiah(d.data.spent_idr)}, ${d.data.entries} kali makan`;
}

/** Seven bars Monday to Sunday: consumed kcal against a dashed daily target line. */
function WeekChart({ report }: { report: WeeklyReportResponse }) {
  const [active, setActive] = useState<number | null>(null);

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

  const top = Math.max(
    report.target_kcal * 1.2,
    ...days.map((d) => d.data?.calories ?? 0),
    100
  );
  const targetPct = (report.target_kcal / top) * 100;
  const isEmpty = days.every((d) => !d.data || d.data.entries === 0);
  const focus = active === null ? null : days[active];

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

      {/* Readout: exact values for the hovered or focused bar */}
      <div
        className="num mb-4 min-h-15 font-mono sm:min-h-10 text-[12px] leading-5 text-ink-700"
        aria-hidden="true"
      >
        {focus ? (
          focus.data && focus.data.entries > 0 ? (
            <>
              <span className="uppercase tracking-[0.12em] text-ink-500">{focus.long}</span>
              <br />
              <span className="text-ink-950">{kcal(focus.data.calories)} kkal</span>
              {" · "}
              {grams(focus.data.protein_g)} g protein · {formatRupiah(focus.data.spent_idr)}
              {" · "}
              {focus.data.entries}× makan
            </>
          ) : (
            <>
              <span className="uppercase tracking-[0.12em] text-ink-500">{focus.long}</span>
              <br />
              Belum ada catatan
            </>
          )
        ) : (
          <>
            <span className="uppercase tracking-[0.12em] text-ink-500">Rata-rata</span>
            <br />
            <span className="text-ink-950">{kcal(report.avg_calories)} kkal</span> per hari ·
            sentuh batang untuk rinciannya
          </>
        )}
      </div>

      <div className="relative pr-12" onMouseLeave={() => setActive(null)}>
        {/* Plot */}
        <div className="relative h-44 border-b border-ink-200">
          <div
            className="pointer-events-none absolute left-0 -right-12 border-t border-dashed border-ink-400"
            style={{ bottom: `${targetPct}%` }}
            aria-hidden="true"
          >
            <span className="absolute right-0 -translate-y-1/2 bg-surface pl-1.5 text-right font-mono text-[10px] uppercase leading-tight tracking-[0.08em] text-ink-500">
              Target
              <br />
              <span className="num text-ink-700">{kcal(report.target_kcal)}</span>
            </span>
          </div>

          <div className="absolute inset-0 grid grid-cols-7 items-end gap-2 sm:gap-4">
            {days.map((d, i) => {
              const cal = d.data?.calories ?? 0;
              const has = !!d.data && d.data.entries > 0 && cal > 0;
              const dim = active !== null && active !== i;
              return (
                <button
                  key={d.date}
                  type="button"
                  aria-label={describeDay(d)}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive(i)}
                  className="group flex h-full items-end justify-center rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                >
                  {has ? (
                    <span
                      className={`block w-full max-w-10 rounded-t-xl bg-kunyit transition-opacity ${dim ? "opacity-40" : ""}`}
                      style={{ height: `${Math.max(3, (cal / top) * 100)}%` }}
                    />
                  ) : (
                    <span
                      className={`block h-0.5 w-full max-w-10 rounded-full bg-ink-300 ${dim ? "opacity-40" : ""}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Day labels */}
        <div className="mt-2 grid grid-cols-7 gap-2 text-center sm:gap-4" aria-hidden="true">
          {days.map((d, i) => (
            <div key={d.date} className="font-mono leading-tight">
              <span
                className={`block text-[11px] uppercase tracking-[0.12em] ${active === i ? "text-ink-950" : "text-ink-500"}`}
              >
                {d.short}
              </span>
              <span className="num block text-[11px] text-ink-500">{d.dayNum}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-ink-500" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-kunyit" />
          Kalori masuk
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t border-dashed border-ink-400" />
          Target harian
        </span>
      </div>

      {isEmpty && (
        <div className="mt-5 flex flex-col items-start gap-3 border-t border-ink-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-700">Belum ada catatan makan pada minggu ini.</p>
          <Link
            href="/tracker"
            className="press inline-flex items-center rounded-xl border border-ink-200 px-3.5 py-2 text-xs font-medium text-ink-900 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Catat makan
          </Link>
        </div>
      )}
    </figure>
  );
}

export default function LaporanPage() {
  const { isAuthenticated, authReady } = useApp();
  const [weekStart, setWeekStart] = useState("");
  const [report, setReport] = useState<WeeklyReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Tanggal dihitung di client agar tidak mismatch saat prerender.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWeekStart(getMondayISO());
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

  const navBtn =
    "inline-flex h-8 w-8 items-center justify-center rounded-xl text-ink-700 hover:bg-ink-50 hover:text-ink-950 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

  return (
    <AppShell
      title="Laporan mingguan"
      subtitle="Ringkasan seminggu: kalori, protein, belanja, dan seberapa rutin kamu mencatat."
      action={
        <div className="inline-flex items-center gap-1 rounded-xl border border-ink-200 bg-surface p-1">
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftDays(w, -7))}
            className={navBtn}
            title="Minggu sebelumnya"
            aria-label="Minggu sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="num px-2 font-mono text-[12px] text-ink-950" aria-live="polite">
            {report
              ? formatWeekRange(report.week_start, report.week_end)
              : formatDateID(weekStart)}
          </span>
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftDays(w, 7))}
            className={navBtn}
            title="Minggu berikutnya"
            aria-label="Minggu berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-6" aria-busy="true" aria-label="Menghitung laporan mingguan">
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="skeleton h-64 rounded-2xl!" />
              <div className="skeleton h-64 rounded-2xl!" />
            </div>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-[92px] rounded-2xl!" />
              ))}
            </div>
            <div className="skeleton h-72 rounded-2xl!" />
          </div>
        ) : (
          report && (
            <>
              {/* Wellbeing */}
              {report.wellbeing && (
                <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                  <div className="min-w-0">
                    <WellbeingPanel wellbeing={report.wellbeing} />
                  </div>
                  <div id="check-in" className="min-w-0 scroll-mt-24">
                    <MoodCheckIn onSaved={() => fetchReport(true)} />
                  </div>
                </div>
              )}

              {/* KPI */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiTile
                  icon={Flame}
                  tone="kunyit"
                  label="Rata-rata kalori"
                  value={kcal(report.avg_calories)}
                  unit="kkal/hr"
                  context={`${report.avg_calories_pct_of_target}% dari target ${kcal(report.target_kcal)}`}
                  className="max-sm:flex-col"
                />
                <KpiTile
                  icon={Drumstick}
                  tone="tempe"
                  label="Rata-rata protein"
                  value={grams(report.avg_protein_g)}
                  unit="g/hr"
                  context={`Target ${report.target_protein_g} g/hari`}
                  className="max-sm:flex-col"
                />
                <KpiTile
                  icon={Wallet}
                  tone="sambal"
                  label="Total belanja"
                  value={formatRupiah(report.total_spent_idr)}
                  context={`Budget ${formatRupiah(report.weekly_budget_idr)}`}
                  className="max-sm:flex-col"
                />
                <KpiTile
                  icon={CalendarCheck}
                  tone="daun"
                  label="Skor konsistensi"
                  value={report.consistency_score}
                  unit="/100"
                  context={`Tercatat ${report.logged_days} dari 7 hari`}
                  className="max-sm:flex-col"
                />
              </div>

              {/* Daily chart + advice */}
              <div
                className={`grid grid-cols-1 items-start gap-6 ${report.advice?.length ? "xl:grid-cols-[minmax(0,1fr)_340px]" : ""}`}
              >
                <Card className="min-w-0">
                  <CardHeader
                    title="Kalori per hari"
                    description={`Target ${kcal(report.target_kcal)} kkal per hari.`}
                  />
                  <WeekChart report={report} />
                </Card>

                {report.advice && report.advice.length > 0 && (
                  <Card className="min-w-0">
                    <CardHeader title="Saran minggu ini" />
                    <ul className="divide-y divide-ink-100">
                      {report.advice.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <Lightbulb
                            className="mt-0.5 h-4 w-4 shrink-0 text-kunyit"
                            aria-hidden="true"
                          />
                          <span className="text-sm leading-relaxed text-ink-800">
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
