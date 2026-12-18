"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChefHat,
  ChevronDown,
  Loader2,
  Plus,
  Sparkles,
  Store,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button, Card, CardHeader, SlotChip } from "@/components/ds";
import { MedicalDisclaimer } from "@/components/ui/MedicalBadge";
import { api, ApiError } from "@/lib/api";
import { formatDateID, formatRupiah } from "@/lib/format";
import type { SurvivalMeal, SurvivalPlanResponse } from "@/lib/types";

const FIELD =
  "num h-12 w-full rounded-full bg-ink-50 px-5 text-[15px] font-medium text-ink-950 ring-1 ring-inset ring-ink-100 transition-colors hover:ring-ink-200 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const LABEL = "mb-2 block text-[12px] font-medium text-ink-600";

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
  /** Id of the recipe whose steps are open; only one at a time. */
  const [openRecipe, setOpenRecipe] = useState<string | null>(null);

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
    >
      <div className="space-y-5">
        {/* Form */}
        <Card as="div">
          <CardHeader
            title="Atur rencana"
          />
          <form id="tt-form" onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,1fr)_auto]">
              <div>
                <label htmlFor="tt-budget" className={LABEL}>
                  Sisa uang makan
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[15px] font-medium text-ink-500">
                    Rp
                  </span>
                  <input
                    id="tt-budget"
                    type="number"
                    inputMode="numeric"
                    required
                    min={5000}
                    step={1000}
                    value={budgetIdr}
                    onChange={(e) => setBudgetIdr(e.target.value)}
                    className={`${FIELD} pl-12`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tt-days" className={`${LABEL} flex items-baseline justify-between gap-2`}>
                  Jumlah hari
                  <span className="text-[11px] font-normal text-ink-500">1–14</span>
                </label>
                <input
                  id="tt-days"
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  max={14}
                  value={daysCount}
                  onChange={(e) => setDaysCount(e.target.value)}
                  className={FIELD}
                />
              </div>

              <div>
                <label htmlFor="tt-radius" className={LABEL}>
                  Radius warung
                </label>
                <div className="relative">
                  <select
                    id="tt-radius"
                    value={radiusM}
                    onChange={(e) => setRadiusM(e.target.value)}
                    className={`${FIELD} cursor-pointer appearance-none pr-11`}
                  >
                    <option value="1000">1 km</option>
                    <option value="2000">2 km (bawaan)</option>
                    <option value="3000">3 km</option>
                    <option value="5000">5 km</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={generating}
                className={`w-full xl:w-auto ${!plan && !loadingLatest && !generating ? "anim-glow" : ""}`}
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                Susun rencana
              </Button>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl bg-ink-50 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-forest shadow-card"
                  aria-hidden="true"
                >
                  <ChefHat className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p id="tt-rice-label" className="text-[13px] font-semibold text-ink-900">
                    Punya rice cooker di kos
                  </p>
                  <p id="tt-rice-hint" className="text-[12px] text-ink-500">
                    Aktifkan supaya resep masak hemat ikut dihitung.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hasRiceCooker}
                aria-labelledby="tt-rice-label"
                aria-describedby="tt-rice-hint"
                onClick={() => setHasRiceCooker((v) => !v)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 cursor-pointer ${
                  hasRiceCooker ? "bg-forest" : "bg-ink-200"
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full shadow-sm transition-transform ${
                    hasRiceCooker ? "translate-x-6 bg-lime" : "translate-x-1 bg-surface"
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
            className="flex flex-col gap-3 rounded-2xl bg-amber-50 px-4 py-3.5 ring-1 ring-inset ring-amber-200/70 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700"
                aria-hidden="true"
              >
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="self-center text-[13px] leading-relaxed text-ink-800">
                <p className="text-sm font-semibold text-ink-950">Rencana belum bisa disusun</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
            {minBudgetNeeded && (
              <Button
                variant="secondary"
                size="sm"
                className="shrink-0 self-start sm:self-center"
                onClick={() => {
                  setBudgetIdr(String(minBudgetNeeded));
                  generatePlan(minBudgetNeeded);
                }}
              >
                Pakai budget minimal <span className="num">{formatRupiah(minBudgetNeeded)}</span>
              </Button>
            )}
          </div>
        )}

        {loadingLatest && !plan && (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]" aria-live="polite">
            <div className="skeleton h-64 rounded-3xl xl:order-2" />
            <div className="space-y-3 xl:order-1">
              <p className="text-[13px] text-ink-500">Memuat rencana terakhir…</p>
              <div className="skeleton h-40 w-full rounded-3xl" />
              <div className="skeleton h-40 w-full rounded-3xl" />
            </div>
          </div>
        )}

        {!loadingLatest && !plan && !error && (
          <div className="flex flex-col items-center gap-4 rounded-3xl hatch px-6 py-10 text-center">
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="h-3 w-16 rounded-full bg-lime" />
              <span className="h-3 w-10 rounded-full bg-brand/70" />
              <span className="h-3 w-12 rounded-full bg-teal/70" />
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-ink-700">
              Belum ada rencana. Isi sisa uang dan jumlah hari, Asupin susun menunya per hari.
            </p>
            <Button
              onClick={() => {
                const input = document.getElementById("tt-budget") as HTMLInputElement | null;
                input?.focus();
                input?.select();
              }}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Mulai isi rencana
            </Button>
          </div>
        )}

        {/* Plan */}
        {plan && (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <aside className="space-y-4 xl:sticky xl:top-24 xl:order-2">
              <Card tone="forest" className="anim-rise">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-[15px] font-semibold text-white">Ringkasan rencana</h2>
                  <span className="glass inline-flex h-7 items-center rounded-full px-3 text-[11px] font-medium text-white">
                    {plan.relaxed ? "Dengan relaksasi" : "Target optimal"}
                  </span>
                </div>

                <p className="mt-4 text-[13px] text-white/70">Sisa uang</p>
                <p className="num text-[40px] font-medium leading-none tracking-[-0.03em] text-white">
                  {formatRupiah(plan.remaining_budget_idr)}
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-white/15 pt-4">
                  <div>
                    <dt className="text-[12px] text-white/70">Total rencana</dt>
                    <dd className="num mt-1 text-[24px] font-medium leading-none tracking-[-0.03em] text-white">
                      {formatRupiah(plan.total_cost_idr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-white/70">Sisa setelah rencana</dt>
                    <dd className="num mt-1 text-[24px] font-medium leading-none tracking-[-0.03em] text-lime">
                      {formatRupiah(plan.budget_left_idr)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="glass inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] text-white">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="num font-semibold">{plan.days.length}</span> hari
                  </span>
                  <span
                    className="glass inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] text-white"
                    title="Skor gizi terendah di antara hari-hari dalam rencana"
                  >
                    Skor gizi min.
                    <span className="num font-semibold text-lime">
                      {plan.min_nutrition_score.toFixed(1)}
                    </span>
                  </span>
                </div>

                <p className="mt-4 text-[12px] text-white/60">
                  Dibuat {formatDateID(plan.created_at)} · tersimpan otomatis
                </p>
              </Card>

              {plan.relaxed && plan.notes && plan.notes.length > 0 && (
                <div className="rounded-2xl bg-amber-50 px-4 py-3.5 ring-1 ring-inset ring-amber-200/70">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-ink-950">
                    <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    Batas yang dilonggarkan
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-6 text-xs leading-relaxed text-ink-800">
                    {plan.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>

            <Card className="xl:order-1">
              <CardHeader
                title="Rencana per hari"
                action={
                  <span className="num inline-flex h-8 items-center rounded-full bg-lime px-3 text-[12px] font-semibold text-forest">
                    {plan.days.length} hari
                  </span>
                }
              />
              <ol className="relative">
                {plan.days.map((day, dayIdx) => {
                  const isLast = dayIdx === plan.days.length - 1;
                  return (
                    <li
                      key={day.day}
                      className={`anim-rise relative pl-12 sm:pl-14 ${isLast ? "" : "pb-5"}`}
                      style={{ "--d": `${Math.min(dayIdx, 6) * 50}ms` } as React.CSSProperties}
                    >
                      {!isLast && (
                        <span
                          className="absolute bottom-0 left-[17px] top-10 border-l-2 border-dashed border-ink-200 sm:left-[19px]"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`num absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-semibold sm:h-10 sm:w-10 ${
                          dayIdx === 0 ? "bg-forest text-lime" : "bg-mint text-forest"
                        }`}
                        aria-hidden="true"
                      >
                        {day.day}
                      </span>

                      <section aria-labelledby={`tt-day-${day.day}`} className="rounded-2xl bg-canvas p-3 sm:p-4">
                        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
                          <h3 id={`tt-day-${day.day}`} className="text-[15px] font-semibold text-ink-950">
                            Hari ke-{day.day}
                          </h3>
                          <p className="num text-[12px] text-ink-500">
                            {Math.round(day.total_calories)} kkal · {day.total_protein_g.toFixed(1)} g protein ·{" "}
                            <span className="font-semibold text-ink-950">{formatRupiah(day.total_cost_idr)}</span>
                          </p>
                        </div>

                        <ul className="space-y-2">
                          {day.meals.map((meal, idx) => {
                            const key = `${day.day}-${meal.slot}-${idx}`;
                            const steps = meal.kind === "recipe" ? (meal.steps ?? []) : [];
                            const recipeId = `${plan.plan_id}-${key}`;
                            const recipeOpen = openRecipe === recipeId;
                            return (
                              <li key={key}>
                              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl bg-surface p-3 shadow-card sm:grid-cols-[8.5rem_minmax(0,1fr)_auto_auto] sm:gap-x-4 sm:rounded-full sm:py-2 sm:pl-2 sm:pr-2">
                                <div className="order-1">
                                  <SlotChip slot={meal.slot} />
                                </div>
                                <div className="order-3 col-span-2 min-w-0 sm:order-2 sm:col-span-1">
                                  <p className="text-sm font-medium leading-snug text-ink-950">{meal.title}</p>
                                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px] text-ink-500">
                                    <span className="inline-flex items-center gap-1">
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
                                    <span className="num whitespace-nowrap">
                                      {Math.round(meal.nutrition.calories)} kkal
                                    </span>
                                    <span className="num whitespace-nowrap">
                                      P {meal.nutrition.protein_g.toFixed(1)} · K{" "}
                                      {meal.nutrition.carbs_g.toFixed(1)} · L{" "}
                                      {meal.nutrition.fat_g.toFixed(1)} g
                                    </span>
                                    {steps.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setOpenRecipe(recipeOpen ? null : recipeId)}
                                        aria-expanded={recipeOpen}
                                        aria-controls={`resep-${recipeId}`}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold text-brand-deep transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                                      >
                                        {recipeOpen ? "Tutup resep" : "Lihat resep"}
                                        <ChevronDown
                                          className={`h-3.5 w-3.5 transition-transform ${recipeOpen ? "rotate-180" : ""}`}
                                          aria-hidden="true"
                                        />
                                      </button>
                                    )}
                                  </p>
                                </div>
                                <span className="num order-2 text-right text-[17px] font-medium tracking-[-0.02em] text-ink-950 sm:order-3">
                                  {formatRupiah(meal.price_idr)}
                                </span>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={loggingKey === key}
                                  onClick={() => handleLogSurvivalMeal(meal, key)}
                                  aria-label={`Catat ${meal.title}`}
                                  className="order-4 col-span-2 sm:col-span-1"
                                >
                                  {loggingKey === key ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                  Catat
                                </Button>
                              </div>
                              {recipeOpen && (
                                <div
                                  id={`resep-${recipeId}`}
                                  className="anim-rise mt-2 rounded-2xl bg-mint-soft p-4 sm:ml-[9.5rem]"
                                >
                                  <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-ink-800">
                                    <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />
                                    Cara masak
                                    {meal.needs_rice_cooker && (
                                      <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-600">
                                        Pakai rice cooker
                                      </span>
                                    )}
                                  </p>
                                  <ol className="space-y-2.5">
                                    {steps.map((step, stepIdx) => (
                                      <li key={stepIdx} className="flex gap-3 text-[13px] leading-snug text-ink-800">
                                        <span
                                          className="num mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-forest text-[11px] font-semibold text-lime"
                                          aria-hidden="true"
                                        >
                                          {stepIdx + 1}
                                        </span>
                                        <span>{step}</span>
                                      </li>
                                    ))}
                                  </ol>
                                  <p className="mt-3 text-[11px] text-ink-500">
                                    Takaran, harga, dan gizi adalah perkiraan.
                                  </p>
                                </div>
                              )}
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    </li>
                  );
                })}
              </ol>
            </Card>

            <div className="xl:order-3 xl:col-span-2">
              <MedicalDisclaimer text={plan.disclaimer} />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
