"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChefHat,
  Loader2,
  Plus,
  Sparkles,
  Store,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MedicalDisclaimer } from "@/components/ui/MedicalBadge";
import { api, ApiError } from "@/lib/api";
import { formatDateID, formatRupiah } from "@/lib/format";
import type { SurvivalMeal, SurvivalPlanResponse } from "@/lib/types";

export default function TanggalTuaPage() {
  const { location, isAuthenticated, authReady, toast } = useApp();

  const [budgetIdr, setBudgetIdr] = useState("60000");
  const [daysCount, setDaysCount] = useState("3");
  const [hasRiceCooker, setHasRiceCooker] = useState(true);
  const [radiusM, setRadiusM] = useState("2000");

  const [plan, setPlan] = useState<SurvivalPlanResponse | null>(null);
  const [loadingLatest, setLoadingLatest] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [minBudgetNeeded, setMinBudgetNeeded] = useState<number | null>(null);
  const [loggingKey, setLoggingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    api
      .getLatestSurvivalPlan()
      .then((res) => setPlan(res))
      .catch(() => {
        // 404 if user hasn't created a plan yet
      })
      .finally(() => setLoadingLatest(false));
  }, [authReady, isAuthenticated]);

  async function generatePlan(overrideBudget?: number) {
    setGenerating(true);
    setError(null);
    setMinBudgetNeeded(null);
    try {
      const res = await api.createSurvivalPlan({
        remaining_budget_idr: overrideBudget ?? Number(budgetIdr),
        days_count: Number(daysCount),
        has_rice_cooker: hasRiceCooker,
        lat: location.lat,
        lng: location.lng,
        radius_m: Number(radiusM) || 2000,
      });
      setPlan(res);
      toast(
        `Rencana ${res.days.length} hari selesai disusun (${formatRupiah(res.total_cost_idr)})!`,
        "success"
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (
          err.code === "INFEASIBLE_PLAN" &&
          err.details?.min_budget_needed_idr
        ) {
          setMinBudgetNeeded(err.details.min_budget_needed_idr);
        }
      } else {
        setError("Gagal menyusun rencana Mode Tanggal Tua.");
      }
    } finally {
      setGenerating(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    generatePlan();
  }

  async function handleLogSurvivalMeal(meal: SurvivalMeal, key: string) {
    setLoggingKey(key);
    try {
      if (meal.kind === "menu") {
        await api.logMeal({
          source: "menu",
          menu_id: meal.id,
          portion_multiplier: 1,
          price_idr: meal.price_idr,
        });
      } else {
        await api.logMeal({
          source: "plan",
          title: meal.title,
          price_idr: meal.price_idr,
          nutrition: meal.nutrition,
        });
      }
      toast(`"${meal.title}" dicatat ke Tracker!`, "success");
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal mencatat menu.",
        "error"
      );
    } finally {
      setLoggingKey(null);
    }
  }

  return (
    <AppShell
      title="Mode Tanggal Tua"
      subtitle="Solver ILP menyusun rencana makan 1–14 hari dari warung sekitar & resep kos tanpa mengorbankan BMR dan Medical Guard."
    >
      <div className="space-y-6">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                Sisa Uang Makan (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-700">
                  Rp
                </span>
                <input
                  type="number"
                  required
                  min={5000}
                  step={1000}
                  value={budgetIdr}
                  onChange={(e) => setBudgetIdr(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 pl-9 pr-3.5 py-2.5 text-sm font-semibold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                Jumlah Hari (1–14 hari)
              </label>
              <input
                type="number"
                required
                min={1}
                max={14}
                value={daysCount}
                onChange={(e) => setDaysCount(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm font-semibold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                Radius Warung
              </label>
              <select
                value={radiusM}
                onChange={(e) => setRadiusM(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm bg-white text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
              >
                <option value="1000">1 km</option>
                <option value="2000">2 km (Default)</option>
                <option value="3000">3 km</option>
                <option value="5000">5 km</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Susun Rencana
            </button>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setHasRiceCooker((v) => !v)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                hasRiceCooker
                  ? "bg-emerald-50 border-[#1b7a56] text-emerald-950"
                  : "bg-white border-emerald-200 text-emerald-800"
              }`}
            >
              <span
                className={`h-4 w-4 rounded flex items-center justify-center border ${
                  hasRiceCooker
                    ? "bg-[#1b7a56] border-[#1b7a56] text-white"
                    : "border-emerald-300"
                }`}
              >
                {hasRiceCooker && <Check className="h-3 w-3" />}
              </span>
              Punya Rice Cooker di Kos (aktifkan resep masak hemat)
            </button>
          </div>
        </form>

        {/* Error / Infeasible Plan */}
        {error && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-950">
                  Rencana Belum Bisa Disusun
                </p>
                <p className="text-sm text-amber-900 mt-0.5">{error}</p>
              </div>
            </div>
            {minBudgetNeeded && (
              <button
                type="button"
                onClick={() => {
                  setBudgetIdr(String(minBudgetNeeded));
                  generatePlan(minBudgetNeeded);
                }}
                className="px-4 py-2 rounded-xl bg-[#1b7a56] text-white text-xs font-semibold cursor-pointer"
              >
                Gunakan Budget Minimal ({formatRupiah(minBudgetNeeded)})
              </button>
            )}
          </div>
        )}

        {loadingLatest && !plan && (
          <div className="py-12 flex flex-col items-center gap-2 text-emerald-800">
            <Loader2 className="h-6 w-6 animate-spin text-[#1b7a56]" />
            <p className="text-sm">Memuat rencana terakhir...</p>
          </div>
        )}

        {/* Plan Result */}
        {plan && (
          <div className="space-y-5">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs">
                <p className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                  <Wallet className="h-3.5 w-3.5 text-[#1b7a56]" /> Total Biaya
                </p>
                <p className="text-xl font-bold text-[#1b7a56] mt-1">
                  {formatRupiah(plan.total_cost_idr)}
                </p>
                <p className="text-[11px] text-emerald-700/80 mt-0.5">
                  dari {formatRupiah(plan.remaining_budget_idr)}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs">
                <p className="text-xs text-emerald-700 font-medium">
                  Sisa Uang
                </p>
                <p className="text-xl font-bold text-emerald-950 mt-1">
                  {formatRupiah(plan.budget_left_idr)}
                </p>
                <p className="text-[11px] text-emerald-700/80 mt-0.5">
                  Untuk {plan.days.length} hari
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs">
                <p className="text-xs text-emerald-700 font-medium">
                  Skor Gizi Minimal
                </p>
                <p className="text-xl font-bold text-emerald-950 mt-1">
                  {plan.min_nutrition_score.toFixed(1)}
                </p>
                <p className="text-[11px] text-emerald-700/80 mt-0.5">
                  {plan.relaxed ? "Dengan relaksasi batas" : "Target optimal"}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs">
                <p className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                  <CalendarClock className="h-3.5 w-3.5 text-[#1b7a56]" /> Dibuat
                </p>
                <p className="text-sm font-bold text-emerald-950 mt-1.5">
                  {formatDateID(plan.created_at)}
                </p>
                <p className="text-[11px] text-emerald-700/80 mt-0.5">
                  Tersimpan otomatis
                </p>
              </div>
            </div>

            {plan.relaxed && plan.notes && plan.notes.length > 0 && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-1 text-xs text-amber-900">
                <p className="font-bold">Catatan Relaksasi Solver:</p>
                {plan.notes.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
              </div>
            )}

            {/* Day-by-Day Cards */}
            <div className="space-y-4">
              {plan.days.map((day) => (
                <div
                  key={day.day}
                  className="bg-white rounded-2xl border border-emerald-100 overflow-hidden shadow-xs"
                >
                  <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-emerald-950">
                      Hari ke-{day.day}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-800">
                      <span>
                        <strong>{Math.round(day.total_calories)}</strong> kkal
                      </span>
                      <span>
                        <strong>{day.total_protein_g.toFixed(1)}g</strong>{" "}
                        protein
                      </span>
                      <span className="font-bold text-[#1b7a56]">
                        {formatRupiah(day.total_cost_idr)}
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-emerald-50">
                    {day.meals.map((meal, idx) => {
                      const key = `${day.day}-${meal.slot}-${idx}`;
                      return (
                        <div
                          key={key}
                          className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-[#1b7a56] text-white text-[11px] font-bold">
                                {meal.slot}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-semibold">
                                {meal.kind === "recipe" ? (
                                  <>
                                    <ChefHat className="h-3 w-3" /> Masak Kos
                                  </>
                                ) : (
                                  <>
                                    <Store className="h-3 w-3" /> Warung
                                  </>
                                )}
                              </span>
                            </div>
                            <p className="font-bold text-emerald-950 text-sm">
                              {meal.title}
                            </p>
                            <p className="text-xs text-emerald-700">
                              {Math.round(meal.nutrition.calories)} kkal · P{" "}
                              {meal.nutrition.protein_g.toFixed(1)}g · K{" "}
                              {meal.nutrition.carbs_g.toFixed(1)}g · L{" "}
                              {meal.nutrition.fat_g.toFixed(1)}g
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3">
                            <span className="font-bold text-[#1b7a56] text-sm">
                              {formatRupiah(meal.price_idr)}
                            </span>
                            <button
                              type="button"
                              disabled={loggingKey === key}
                              onClick={() => handleLogSurvivalMeal(meal, key)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-[#1b7a56] hover:text-white text-[#1b7a56] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {loggingKey === key ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )}
                              Catat
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <MedicalDisclaimer text={plan.disclaimer} />
          </div>
        )}
      </div>
    </AppShell>
  );
}
