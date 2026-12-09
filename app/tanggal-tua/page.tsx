"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ChefHat, Loader2, Plus, Sparkles, Store } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Card, CardHeader, Receipt, ReceiptLine, ReceiptRule, SlotChip } from "@/components/ds";
import { MedicalDisclaimer } from "@/components/ui/MedicalBadge";
import { api, ApiError } from "@/lib/api";
import { formatDateID, formatRupiah } from "@/lib/format";
import type { SurvivalMeal, SurvivalPlanResponse } from "@/lib/types";

const FIELD =
  "w-full rounded-xl border border-ink-200 bg-surface px-3.5 py-2.5 text-sm text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const LABEL = "mb-1.5 block text-[13px] font-medium text-ink-900";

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
      title="Mode tanggal tua"
      subtitle="Solver ILP menyusun rencana makan 1–14 hari dari warung sekitar dan resep kos tanpa mengorbankan BMR dan Medical Guard."
    >
      <div className="space-y-6">
        {/* Form */}
        <Card as="div">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <div>
                <label htmlFor="tt-budget" className={LABEL}>
                  Sisa uang makan
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-500">
                    Rp
                  </span>
                  <input
                    id="tt-budget"
                    type="number"
                    required
                    min={5000}
                    step={1000}
                    value={budgetIdr}
                    onChange={(e) => setBudgetIdr(e.target.value)}
                    className={`${FIELD} num pl-10 font-mono`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tt-days"
                  className={`${LABEL} flex items-baseline justify-between gap-2`}
                >
                  Jumlah hari
                  <span className="font-mono text-[11px] font-normal text-ink-500">1–14</span>
                </label>
                <input
                  id="tt-days"
                  type="number"
                  required
                  min={1}
                  max={14}
                  value={daysCount}
                  onChange={(e) => setDaysCount(e.target.value)}
                  className={`${FIELD} num font-mono`}
                />
              </div>

              <div>
                <label htmlFor="tt-radius" className={LABEL}>
                  Radius warung
                </label>
                <select
                  id="tt-radius"
                  value={radiusM}
                  onChange={(e) => setRadiusM(e.target.value)}
                  className={FIELD}
                >
                  <option value="1000">1 km</option>
                  <option value="2000">2 km (bawaan)</option>
                  <option value="3000">3 km</option>
                  <option value="5000">5 km</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={generating}
                className={`press flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60 cursor-pointer ${
                  !plan && !loadingLatest && !generating ? "anim-glow" : ""
                }`}
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Susun rencana
              </button>
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-ink-100 pt-4">
              <div className="min-w-0">
                <p id="tt-rice-label" className="text-[13px] font-medium text-ink-900">
                  Punya rice cooker di kos
                </p>
                <p id="tt-rice-hint" className="mt-0.5 text-[13px] text-ink-500">
                  Aktifkan supaya resep masak hemat ikut dihitung.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hasRiceCooker}
                aria-labelledby="tt-rice-label"
                aria-describedby="tt-rice-hint"
                onClick={() => setHasRiceCooker((v) => !v)}
                className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 cursor-pointer ${
                  hasRiceCooker ? "bg-brand" : "bg-ink-200"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-surface shadow-[0_1px_2px_rgba(24,23,19,0.2)] transition-transform ${
                    hasRiceCooker ? "translate-x-[22px]" : "translate-x-0.5"
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </form>
        </Card>

        {/* Error / infeasible plan */}
        {error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div className="text-[13px] leading-relaxed text-ink-800">
                <p className="text-sm font-medium text-ink-950">Rencana belum bisa disusun</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
            {minBudgetNeeded && (
              <button
                type="button"
                onClick={() => {
                  setBudgetIdr(String(minBudgetNeeded));
                  generatePlan(minBudgetNeeded);
                }}
                className="press shrink-0 rounded-xl border border-ink-200 bg-surface px-3.5 py-2 text-[13px] font-medium text-ink-900 hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
              >
                Pakai budget minimal{" "}
                <span className="num font-mono">{formatRupiah(minBudgetNeeded)}</span>
              </button>
            )}
          </div>
        )}

        {loadingLatest && !plan && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" aria-live="polite">
            <div className="space-y-3">
              <p className="text-[13px] text-ink-500">Memuat rencana terakhir…</p>
              <div className="skeleton h-40 w-full" />
              <div className="skeleton h-40 w-full" />
            </div>
            <div className="skeleton h-56 w-full" />
          </div>
        )}

        {!loadingLatest && !plan && !error && (
          <p className="text-[13px] text-ink-500">
            Belum ada rencana. Isi sisa uang dan jumlah hari, lalu tekan Susun rencana.
          </p>
        )}

        {/* Plan */}
        {plan && (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <aside className="space-y-4 lg:sticky lg:top-6 lg:order-2">
              <Receipt title="Nota rencana">
                <ReceiptLine label="Sisa uang" value={formatRupiah(plan.remaining_budget_idr)} />
                <ReceiptLine label="Total rencana" value={`-${formatRupiah(plan.total_cost_idr)}`} />
                <ReceiptRule />
                <ReceiptLine
                  label="Sisa setelah rencana"
                  value={formatRupiah(plan.budget_left_idr)}
                  strong
                />
                <ReceiptLine label="Jumlah hari" value={`${plan.days.length} hari`} />
                <ReceiptRule />
                <ReceiptLine
                  label="Skor gizi min."
                  value={plan.min_nutrition_score.toFixed(1)}
                />
                <p className="pt-1 text-[11px] text-ink-500">
                  {plan.relaxed ? "Dengan relaksasi batas" : "Target optimal"} · dibuat{" "}
                  {formatDateID(plan.created_at)} · tersimpan otomatis
                </p>
              </Receipt>

              {plan.relaxed && plan.notes && plan.notes.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="flex items-center gap-2 text-[13px] font-medium text-ink-950">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    Catatan relaksasi solver
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink-800">
                    {plan.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>

            <Card className="lg:order-1">
              <CardHeader
                eyebrow={`${plan.days.length} hari`}
                title="Rencana per hari"
                description="Catat tiap menu saat kamu benar-benar memakannya."
              />
              <div className="divide-y divide-ink-100 border-t border-ink-100">
                {plan.days.map((day) => (
                  <section
                    key={day.day}
                    aria-labelledby={`tt-day-${day.day}`}
                    className="py-4 last:pb-0"
                  >
                    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h3
                        id={`tt-day-${day.day}`}
                        className="text-[15px] font-medium text-ink-950"
                      >
                        Hari ke-{day.day}
                      </h3>
                      <p className="num font-mono text-xs text-ink-500">
                        {Math.round(day.total_calories)} kkal ·{" "}
                        {day.total_protein_g.toFixed(1)} g protein ·{" "}
                        <span className="text-ink-950">{formatRupiah(day.total_cost_idr)}</span>
                      </p>
                    </div>

                    <ul className="space-y-1">
                      {day.meals.map((meal, idx) => {
                        const key = `${day.day}-${meal.slot}-${idx}`;
                        return (
                          <li
                            key={key}
                            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-xl py-2.5 sm:grid-cols-[8rem_minmax(0,1fr)_auto_auto] sm:gap-x-4 sm:px-2 sm:py-2 sm:hover:bg-paper"
                          >
                            <div className="order-1">
                              <SlotChip slot={meal.slot} />
                            </div>
                            <div className="order-3 min-w-0 sm:order-2">
                              <p className="text-sm text-ink-950">{meal.title}</p>
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px] text-ink-500">
                                <span className="inline-flex items-center gap-1 text-xs">
                                  {meal.kind === "recipe" ? (
                                    <>
                                      <ChefHat className="h-3 w-3" aria-hidden="true" /> Masak kos
                                    </>
                                  ) : (
                                    <>
                                      <Store className="h-3 w-3" aria-hidden="true" /> Warung
                                    </>
                                  )}
                                </span>
                                <span className="num whitespace-nowrap font-mono">
                                  {Math.round(meal.nutrition.calories)} kkal
                                </span>
                                <span className="num whitespace-nowrap font-mono">
                                  P {meal.nutrition.protein_g.toFixed(1)} · K{" "}
                                  {meal.nutrition.carbs_g.toFixed(1)} · L{" "}
                                  {meal.nutrition.fat_g.toFixed(1)} g
                                </span>
                              </p>
                            </div>
                            <span className="num order-2 text-right font-mono text-sm text-ink-950 sm:order-3">
                              {formatRupiah(meal.price_idr)}
                            </span>
                            <button
                              type="button"
                              disabled={loggingKey === key}
                              onClick={() => handleLogSurvivalMeal(meal, key)}
                              aria-label={`Catat ${meal.title}`}
                              className="press order-4 inline-flex items-center gap-1 self-end rounded-xl border border-ink-200 px-3 py-1.5 text-xs font-medium text-ink-900 hover:border-brand hover:bg-brand-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50 cursor-pointer sm:self-center"
                            >
                              {loggingKey === key ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )}
                              Catat
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </Card>

            <div className="lg:order-3 lg:col-span-2">
              <MedicalDisclaimer text={plan.disclaimer} />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
