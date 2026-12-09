"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lightbulb,
  Loader2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MoodCheckIn } from "@/components/ui/MoodCheckIn";
import { WellbeingPanel } from "@/components/ui/WellbeingPanel";
import { api, ApiError } from "@/lib/api";
import { formatDateID, formatRupiah, getMondayISO } from "@/lib/format";
import type { WeeklyReportResponse } from "@/lib/types";

function shiftDays(isoDate: string, delta: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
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

  const maxCal = report
    ? Math.max(
        report.target_kcal,
        ...report.days.map((d) => d.calories),
        100
      )
    : 2000;

  return (
    <AppShell
      title="Laporan Mingguan"
      subtitle="Evaluasi rata-rata kalori, protein, pengeluaran, dan konsistensi catatan makanmu."
      action={
        <div className="inline-flex items-center gap-1 bg-white border border-emerald-200 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftDays(w, -7))}
            className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-800 cursor-pointer"
            title="Minggu sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2.5 text-xs font-semibold text-emerald-950">
            {report
              ? `${formatDateID(report.week_start)} – ${formatDateID(report.week_end)}`
              : formatDateID(weekStart)}
          </span>
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftDays(w, 7))}
            className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-800 cursor-pointer"
            title="Minggu berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-2 text-emerald-800">
            <Loader2 className="h-7 w-7 animate-spin text-[#1b7a56]" />
            <p className="text-sm">Menghitung laporan mingguan...</p>
          </div>
        ) : (
          report && (
            <>
              {/* Wellbeing */}
              {report.wellbeing && (
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
                  <div className="lg:col-span-3 min-w-0">
                    <WellbeingPanel wellbeing={report.wellbeing} />
                  </div>
                  <div id="check-in" className="lg:col-span-2 min-w-0 scroll-mt-24">
                    <MoodCheckIn onSaved={() => fetchReport(true)} />
                  </div>
                </div>
              )}

              {/* KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-emerald-700">
                      Rata-rata Kalori
                    </span>
                    <Flame className="h-4 w-4 text-[#1b7a56]" />
                  </div>
                  <p className="text-2xl font-bold text-emerald-950">
                    {Math.round(report.avg_calories)}{" "}
                    <span className="text-xs font-normal text-emerald-700">
                      kkal/hr
                    </span>
                  </p>
                  <p className="text-xs text-emerald-700 mt-1">
                    {report.avg_calories_pct_of_target}% dari target (
                    {report.target_kcal} kkal)
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-emerald-700">
                      Rata-rata Protein
                    </span>
                    <TrendingUp className="h-4 w-4 text-[#1b7a56]" />
                  </div>
                  <p className="text-2xl font-bold text-emerald-950">
                    {report.avg_protein_g.toFixed(1)}{" "}
                    <span className="text-xs font-normal text-emerald-700">
                      g/hr
                    </span>
                  </p>
                  <p className="text-xs text-emerald-700 mt-1">
                    Target: {report.target_protein_g} g/hari
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-emerald-700">
                      Total Belanja
                    </span>
                    <Wallet className="h-4 w-4 text-[#1b7a56]" />
                  </div>
                  <p className="text-2xl font-bold text-[#1b7a56]">
                    {formatRupiah(report.total_spent_idr)}
                  </p>
                  <p className="text-xs text-emerald-700 mt-1">
                    Budget mingguan: {formatRupiah(report.weekly_budget_idr)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-emerald-700">
                      Skor Konsistensi
                    </span>
                    <Award className="h-4 w-4 text-[#1b7a56]" />
                  </div>
                  <p className="text-2xl font-bold text-emerald-950">
                    {report.consistency_score}
                    <span className="text-xs font-normal text-emerald-700">
                      /100
                    </span>
                  </p>
                  <p className="text-xs text-emerald-700 mt-1">
                    Tercatat {report.logged_days} dari 7 hari
                  </p>
                </div>
              </div>

              {/* Daily Breakdown */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-emerald-950 text-base">
                    Rincian Harian
                  </h2>
                  <span className="text-xs text-emerald-700">
                    Target: {report.target_kcal} kkal/hari
                  </span>
                </div>

                {report.days.length === 0 ? (
                  <p className="text-sm text-emerald-800/70 py-8 text-center">
                    Belum ada catatan makan pada minggu ini.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {report.days.map((d) => {
                      const pct = Math.min(100, (d.calories / maxCal) * 100);
                      return (
                        <div
                          key={d.date}
                          className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-emerald-950">
                              {formatDateID(d.date)}
                            </span>
                            <div className="flex items-center gap-3 text-emerald-800">
                              <span>{d.entries} makan</span>
                              <span>
                                <strong>{Math.round(d.calories)}</strong> kkal
                              </span>
                              <span>
                                <strong>{d.protein_g.toFixed(1)}g</strong> P
                              </span>
                              <span className="font-bold text-[#1b7a56]">
                                {formatRupiah(d.spent_idr)}
                              </span>
                            </div>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#1b7a56] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Advice */}
              {report.advice && report.advice.length > 0 && (
                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-3">
                  <h2 className="font-bold text-emerald-950 text-base flex items-center gap-2">
                    <Lightbulb className="h-5 w-5 text-[#1b7a56]" />
                    Saran Evaluasi Mingguan
                  </h2>
                  <ul className="space-y-2">
                    {report.advice.map((item, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl bg-emerald-50/70 border border-emerald-100 px-4 py-3 text-sm text-emerald-950"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )
        )}
      </div>
    </AppShell>
  );
}
