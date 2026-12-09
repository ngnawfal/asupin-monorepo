"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ChefHat,
  Compass,
  ExternalLink,
  Footprints,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Card, CardHeader, SlotChip, SLOT_TONE, TONE, type Tone } from "@/components/ds";
import {
  DataAttribution,
  DataSourceBadge,
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
  PlaceRatingBadge,
} from "@/components/ui/MedicalBadge";
import { PlaceCoverCard } from "@/components/ui/PlaceImage";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { MenuDetailModal } from "@/components/ui/MenuDetailModal";
import { api, ApiError } from "@/lib/api";
import {
  formatDistance,
  formatRupiah,
  getMapsUrl,
  RULE_KEY_LABELS,
  VENDOR_TYPE_LABELS,
} from "@/lib/format";
import type { MealSlot, Nutrition, RecommendationResponse } from "@/lib/types";

const SLOT_OPTIONS: { value: "" | MealSlot; label: string }[] = [
  { value: "", label: "Otomatis" },
  { value: "Pagi", label: "Pagi" },
  { value: "Siang", label: "Siang" },
  { value: "Malam", label: "Malam" },
];

const FIELD =
  "w-full rounded-xl border border-ink-200 bg-surface px-3.5 py-2.5 text-sm text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const LABEL = "mb-1.5 block text-[13px] font-medium text-ink-900";

const MACROS: { key: "carbs_g" | "protein_g" | "fat_g"; label: string; tone: Tone; kcalPerG: number }[] = [
  { key: "carbs_g", label: "Karbo", tone: "daun", kcalPerG: 4 },
  { key: "protein_g", label: "Protein", tone: "tempe", kcalPerG: 4 },
  { key: "fat_g", label: "Lemak", tone: "kunyit", kcalPerG: 9 },
];

/** Three thin bars: how the menu's energy splits over carbs, protein and fat. */
function MacroBars({ nutrition }: { nutrition: Nutrition }) {
  const energy = MACROS.reduce((sum, m) => sum + nutrition[m.key] * m.kcalPerG, 0);
  return (
    <div className="grid grid-cols-3 gap-3">
      {MACROS.map((m) => {
        const share = energy > 0 ? Math.round(((nutrition[m.key] * m.kcalPerG) / energy) * 100) : 0;
        return (
          <div key={m.key} className="min-w-0">
            <div className="flex items-baseline justify-between gap-1 text-[11px]">
              <span className="text-ink-500">{m.label}</span>
              <span className="num font-mono text-ink-800">{nutrition[m.key].toFixed(1)} g</span>
            </div>
            <div
              className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-50"
              role="img"
              aria-label={`${m.label} ${share}% energi`}
            >
              <div className={`h-full rounded-full ${TONE[m.tone].solid}`} style={{ width: `${share}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Calm inline notice for fallbacks: hairline, muted icon, optional action. */
function Notice({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: typeof Info;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-ink-100 bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
        <div className="text-[13px] leading-relaxed text-ink-700">
          {title && <p className="text-sm font-medium text-ink-950">{title}</p>}
          <div className={title ? "mt-0.5" : ""}>{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0 pl-7 sm:pl-0">{action}</div>}
    </div>
  );
}

function RekomendasiContent() {
  const searchParams = useSearchParams();
  const initialBudget = searchParams.get("budget") || "20000";

  const { location, isAuthenticated, authReady } = useApp();

  const [mode, setMode] = useState<"search" | "today">("search");
  const [budgetIdr, setBudgetIdr] = useState(initialBudget);
  const [mealSlot, setMealSlot] = useState<"" | MealSlot>("");
  const [radiusM, setRadiusM] = useState("1500");
  const [limit, setLimit] = useState("5");

  const [result, setResult] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [logMenu, setLogMenu] = useState<LoggableMenu | null>(null);
  const [detailMenuId, setDetailMenuId] = useState<string | null>(null);

  const runSearch = useCallback(
    async (overrideBudget?: number) => {
      setLoading(true);
      setError(null);
      setFieldErrors({});
      try {
        const res = await api.searchRecommendations({
          budget_idr: overrideBudget ?? Number(budgetIdr),
          lat: location.lat,
          lng: location.lng,
          meal_slot: mealSlot || undefined,
          radius_m: Number(radiusM) || 1500,
          limit: Number(limit) || 5,
        });
        setResult(res);
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
          if (err.fields) setFieldErrors(err.fields);
        } else {
          setError("Gagal mencari rekomendasi.");
        }
      } finally {
        setLoading(false);
      }
    },
    [budgetIdr, limit, location.lat, location.lng, mealSlot, radiusM]
  );

  const runToday = useCallback(async () => {
    setLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      const res = await api.getTodayRecommendations(
        location.lat,
        location.lng,
        Number(limit) || 5
      );
      setResult(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal memuat rekomendasi sisa budget hari ini."
      );
    } finally {
      setLoading(false);
    }
  }, [limit, location.lat, location.lng]);

  useEffect(() => {
    if (authReady && isAuthenticated) {
      runSearch(Number(initialBudget) || 20000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAuthenticated, location.lat, location.lng]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMode("search");
    runSearch();
  }

  const modeButton = (active: boolean) =>
    `press inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] sm:px-3.5 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer sm:flex-none ${
      active
        ? "bg-surface text-ink-950 shadow-[0_1px_2px_rgba(24,23,19,0.08)] ring-1 ring-ink-200"
        : "text-ink-600 hover:text-ink-950"
    }`;

  return (
    <AppShell
      title="Rekomendasi menu"
      subtitle="Disaring berdasarkan radius, budget, Medical Guard, dan kecocokan gizi harianmu."
    >
      <div className="space-y-6">
        {/* Toolbar */}
        <Card className="space-y-5">
          <div
            role="group"
            aria-label="Cara mencari"
            className="flex w-full gap-1 rounded-xl bg-ink-50 p-1 sm:w-auto sm:inline-flex"
          >
            <button
              type="button"
              aria-pressed={mode === "search"}
              onClick={() => setMode("search")}
              className={modeButton(mode === "search")}
            >
              <Search className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
              Sesuai budget
            </button>
            <button
              type="button"
              aria-pressed={mode === "today"}
              onClick={() => {
                setMode("today");
                runToday();
              }}
              className={modeButton(mode === "today")}
            >
              <Wallet className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
              Sisa budget hari ini
            </button>
          </div>

          {mode === "search" && (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_auto]"
            >
              <div>
                <label
                  htmlFor="rec-budget"
                  className={`${LABEL} flex items-baseline justify-between gap-2`}
                >
                  Budget makan
                  <span id="rec-budget-hint" className="font-mono text-[11px] font-normal text-ink-500">
                    Rp3.000–500.000
                  </span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-500">
                    Rp
                  </span>
                  <input
                    id="rec-budget"
                    type="number"
                    min={3000}
                    max={500000}
                    step={500}
                    required
                    value={budgetIdr}
                    onChange={(e) => setBudgetIdr(e.target.value)}
                    aria-describedby={fieldErrors.budget_idr ? "rec-budget-error" : "rec-budget-hint"}
                    className={`${FIELD} num pl-10 font-mono`}
                  />
                </div>
                {fieldErrors.budget_idr && (
                  <p id="rec-budget-error" className="mt-1 text-xs text-red-600">
                    {fieldErrors.budget_idr}
                  </p>
                )}
              </div>

              <div className="min-w-0">
                <p id="rec-slot-label" className={LABEL}>
                  Waktu makan
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="rec-slot-label"
                  className="grid grid-cols-4 gap-1 rounded-xl bg-ink-50 p-1"
                >
                  {SLOT_OPTIONS.map((opt) => {
                    const active = mealSlot === opt.value;
                    const tone = opt.value ? SLOT_TONE[opt.value] : "ink";
                    return (
                      <button
                        key={opt.value || "auto"}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setMealSlot(opt.value)}
                        title={opt.value ? undefined : "Mengikuti jam lokal"}
                        className={`press inline-flex items-center justify-center gap-1.5 rounded-xl px-1.5 py-[9px] text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer ${
                          active
                            ? `${opt.value ? TONE[tone].soft : "bg-surface"} text-ink-950 ring-1 ring-ink-200`
                            : "text-ink-600 hover:text-ink-950"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${opt.value ? TONE[tone].solid : "bg-ink-300"}`}
                          aria-hidden="true"
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="rec-radius" className={LABEL}>
                  Radius
                </label>
                <select
                  id="rec-radius"
                  value={radiusM}
                  onChange={(e) => setRadiusM(e.target.value)}
                  className={FIELD}
                >
                  <option value="500">500 m</option>
                  <option value="1500">1,5 km (bawaan)</option>
                  <option value="3000">3 km</option>
                  <option value="5000">5 km (maks)</option>
                </select>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="press flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Cari menu
                </button>
              </div>
            </form>
          )}

          {mode === "today" && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-700">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
                Rekomendasi otomatis dari sisa budget harian di profilmu.
              </p>
              <div className="flex items-center gap-2">
                <label htmlFor="rec-limit" className="sr-only">
                  Jumlah menu
                </label>
                <select
                  id="rec-limit"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="rounded-xl border border-ink-200 bg-surface px-3 py-2 text-[13px] text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <option value="5">5 menu</option>
                  <option value="10">10 menu</option>
                  <option value="15">15 menu</option>
                </select>
                <button
                  type="button"
                  onClick={runToday}
                  disabled={loading}
                  className="press inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-[13px] font-medium text-white hover:bg-brand-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Muat ulang
                </button>
              </div>
            </div>
          )}
        </Card>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {loading && (
          <div className="space-y-4" aria-live="polite">
            <p className="text-[13px] text-ink-500">
              Menjalankan Medical Guard dan menghitung skor menu…
            </p>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex flex-col gap-4 rounded-2xl border border-ink-100 bg-surface p-4 sm:flex-row"
              >
                <div className="skeleton h-32 w-full sm:h-36 sm:w-44" />
                <div className="flex-1 space-y-3 py-1">
                  <div className="skeleton h-4 w-1/3" />
                  <div className="skeleton h-5 w-2/3" />
                  <div className="skeleton h-3 w-1/2" />
                  <div className="skeleton h-8 w-full" />
                </div>
              </div>
            ))}
          </div>
        )}

        {result && !loading && (
          <>
            {/* Context line */}
            <div className="space-y-3 border-b border-ink-100 pb-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-700">
                <SlotChip slot={result.context.meal_slot} />
                <span>
                  Budget{" "}
                  <span className="num font-mono text-ink-950">
                    {formatRupiah(result.context.budget_idr)}
                  </span>
                </span>
                <span>
                  Kebutuhan makan ini{" "}
                  <span className="num font-mono text-ink-950">
                    {Math.round(result.context.needs_this_meal.calories)} kkal ·{" "}
                    {result.context.needs_this_meal.protein_g} g protein
                  </span>
                </span>
                <span>
                  Radius{" "}
                  <span className="num font-mono text-ink-950">
                    {formatDistance(result.context.searched_radius_m)}
                  </span>
                </span>
              </div>

              {result.context.active_guard_rules.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 inline-flex items-center gap-1 text-xs text-ink-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    Guard aktif
                  </span>
                  {result.context.active_guard_rules.map((r) => (
                    <span
                      key={r}
                      className="rounded-full bg-ink-50 px-2 py-0.5 text-[11px] text-ink-700"
                    >
                      {RULE_KEY_LABELS[r] || r}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Fallback notices */}
            {result.fallback === "radius_expanded" && (
              <Notice icon={Compass}>
                Menu di radius awal sedikit, jadi radius otomatis diperluas ke{" "}
                <span className="num font-mono text-ink-950">
                  {formatDistance(result.context.searched_radius_m)}
                </span>
                .
              </Notice>
            )}

            {result.fallback === "budget_too_low" &&
              result.min_price_nearby_idr !== null && (
                <Notice
                  icon={Wallet}
                  title="Budget belum cukup untuk warung terdekat"
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        const minP = result.min_price_nearby_idr!;
                        setBudgetIdr(String(minP));
                        runSearch(minP);
                      }}
                      className="press rounded-xl border border-ink-200 px-3.5 py-2 text-[13px] font-medium text-ink-900 hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
                    >
                      Cari dengan{" "}
                      <span className="num font-mono">
                        {formatRupiah(result.min_price_nearby_idr)}
                      </span>
                    </button>
                  }
                >
                  Menu termurah yang aman untuk profil medismu di sekitar sini
                  mulai dari{" "}
                  <span className="num font-mono text-ink-950">
                    {formatRupiah(result.min_price_nearby_idr)}
                  </span>
                  .
                </Notice>
              )}

            {result.items.length === 0 &&
              result.min_price_nearby_idr === null && (
                <Notice icon={Info} title="Belum ada warung yang cocok di sekitarmu">
                  Belum ditemukan warung dalam radius{" "}
                  <span className="num font-mono text-ink-950">
                    {formatDistance(result.context.searched_radius_m)}
                  </span>{" "}
                  yang sesuai budget, jam buka, dan profil medismu. Coba perluas
                  radius atau lihat ide masak kos di bawah.
                </Notice>
              )}

            {/* Home recipes */}
            {result.home_recipes && result.home_recipes.length > 0 && (
              <Card>
                <CardHeader
                  eyebrow="Masak kos"
                  title="Alternatif resep hemat"
                  description="Kalau warung sekitar belum cocok, ini pilihan masak sendiri."
                  action={<ChefHat className="h-5 w-5 text-ink-400" aria-hidden="true" />}
                />
                <ul className="divide-y divide-ink-100 border-t border-ink-100">
                  {result.home_recipes.map((recipe) => {
                    const stepsList = Array.isArray(recipe.steps)
                      ? recipe.steps.filter(
                          (s): s is string => typeof s === "string"
                        )
                      : [];
                    return (
                      <li key={recipe.recipe_id} className="space-y-2 py-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ink-950">
                              {recipe.title}
                            </p>
                            <p className="num mt-0.5 font-mono text-xs text-ink-500">
                              {Math.round(recipe.nutrition.calories)} kkal ·{" "}
                              {recipe.nutrition.protein_g.toFixed(1)} g protein
                            </p>
                          </div>
                          <span className="num shrink-0 font-mono text-sm text-ink-950">
                            {formatRupiah(recipe.cost_idr)}
                          </span>
                        </div>
                        {(recipe.needs_rice_cooker || recipe.tags.length > 0) && (
                          <div className="flex flex-wrap gap-1">
                            {recipe.needs_rice_cooker && (
                              <span className="rounded-full border border-ink-200 px-2 py-0.5 text-[11px] text-ink-700">
                                Pakai rice cooker
                              </span>
                            )}
                            {recipe.tags.map((t) => (
                              <span
                                key={t}
                                className="rounded-full bg-ink-50 px-2 py-0.5 text-[11px] text-ink-700"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                        {stepsList.length > 0 && (
                          <details className="group">
                            <summary className="cursor-pointer list-none text-xs text-brand hover:text-brand-deep focus:outline-none focus-visible:underline">
                              <span className="group-open:hidden">
                                Lihat {stepsList.length} langkah
                              </span>
                              <span className="hidden group-open:inline">
                                Sembunyikan langkah
                              </span>
                            </summary>
                            <ol className="mt-2 list-inside list-decimal space-y-1 text-xs leading-relaxed text-ink-700">
                              {stepsList.map((step, i) => (
                                <li key={i}>{step}</li>
                              ))}
                            </ol>
                          </details>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}

            {/* Results */}
            {result.items.length > 0 && (
              <ol className="space-y-4" aria-label="Hasil rekomendasi">
                {result.items.map((item, idx) => {
                  const vendorLabel =
                    item.category ||
                    VENDOR_TYPE_LABELS[item.vendor_type] ||
                    item.vendor_type;
                  return (
                    <li
                      key={item.menu_id}
                      className="anim-rise"
                      style={{ "--d": `${Math.min(idx, 6) * 60}ms` } as React.CSSProperties}
                    >
                      <article className="flex flex-col gap-4 rounded-2xl border border-ink-100 bg-surface p-4 transition-colors hover:border-ink-200 sm:flex-row sm:p-5">
                        <div className="shrink-0 sm:w-44">
                          <PlaceCoverCard
                            src={item.photo_url}
                            name={item.vendor_name}
                            category={vendorLabel}
                            rating={item.rating}
                            reviewsCount={item.reviews_count}
                            isOpen={item.is_open_now}
                            distanceLabel={formatDistance(item.distance_m)}
                            lat={item.lat}
                            lng={item.lng}
                            heightClass="h-36 sm:h-full sm:min-h-40"
                          />
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col gap-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="num mr-1 font-mono text-xs text-ink-500">
                              #{item.rank} · skor {Math.round(item.score * 100)}
                            </span>
                            <MedicalSafeBadge safe={item.medical_safe} compact />
                            {item.is_estimate && <EstimateBadge compact />}
                            <DataSourceBadge source={item.data_source} compact />
                          </div>

                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <h3 className="text-base font-medium tracking-[-0.01em] text-ink-950">
                                {item.is_estimate ? item.vendor_name : item.menu_name}
                              </h3>
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-500">
                                {!item.is_estimate && (
                                  <>
                                    <span className="text-ink-700">{item.vendor_name}</span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span>{vendorLabel}</span>
                                {item.price_range && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{item.price_range}</span>
                                  </>
                                )}
                              </p>
                              {item.is_estimate &&
                                item.menu_name.trim().toLowerCase() !==
                                  item.vendor_name.trim().toLowerCase() && (
                                  <p className="mt-0.5 text-xs text-ink-500">
                                    Perkiraan porsi: {item.menu_name}
                                  </p>
                                )}
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="num font-mono text-lg text-ink-950">
                                {item.is_estimate ? "~" : ""}
                                {formatRupiah(item.price_idr)}
                              </p>
                              <p className="num font-mono text-[11px] text-ink-500">
                                sisa {formatRupiah(item.budget_left_idr)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-700">
                            <span className="inline-flex items-center gap-1">
                              <Footprints className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
                              <span className="num font-mono">{formatDistance(item.distance_m)}</span>
                              <span className="text-ink-500">· {item.walk_minutes} mnt jalan</span>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${item.is_open_now ? "bg-brand" : "bg-red-600"}`}
                                aria-hidden="true"
                              />
                              <span className={item.is_open_now ? "" : "text-red-700"}>
                                {item.is_open_now ? "Buka" : "Tutup"}
                              </span>
                            </span>
                            <span className="num font-mono text-ink-500">
                              {Math.round(item.nutrition.calories)} kkal
                            </span>
                            {item.rating !== null && (
                              <PlaceRatingBadge
                                rating={item.rating}
                                reviewsCount={item.reviews_count}
                              />
                            )}
                          </div>

                          <MacroBars nutrition={item.nutrition} />

                          {item.reason && (
                            <p className="border-l-2 border-ink-100 pl-3 text-[13px] leading-relaxed text-ink-700">
                              {item.reason}
                            </p>
                          )}

                          {item.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {item.tags.map((t) => (
                                <span
                                  key={t}
                                  className="rounded-full bg-ink-50 px-2 py-0.5 text-[11px] text-ink-700"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}

                          <MedicalWarningsList warnings={item.medical_warnings} />

                          <div className="mt-auto flex items-center gap-2 border-t border-ink-100 pt-3">
                            <button
                              type="button"
                              onClick={() =>
                                setLogMenu({
                                  menu_id: item.menu_id,
                                  name: item.menu_name,
                                  vendor_name: item.vendor_name,
                                  price_idr: item.price_idr,
                                  nutrition: item.nutrition,
                                  recommendation_id: result.request_id ?? undefined,
                                })
                              }
                              className="press inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-soft px-3.5 py-2 text-[13px] font-medium text-brand-deep hover:bg-brand hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:flex-none cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              Catat makan
                            </button>
                            <button
                              type="button"
                              onClick={() => setDetailMenuId(item.menu_id)}
                              className="press rounded-xl border border-ink-200 px-3.5 py-2 text-[13px] font-medium text-ink-900 hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
                            >
                              Detail
                            </button>
                            <a
                              href={getMapsUrl(
                                item.lat,
                                item.lng,
                                item.vendor_name,
                                item.maps_url
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Buka ${item.vendor_name} di Google Maps`}
                              className="press inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-[13px] text-ink-800 hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="hidden sm:inline">Maps</span>
                            </a>
                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            )}

            <div className="space-y-3">
              <DataAttribution text={result.attribution} />
              <MedicalDisclaimer text={result.disclaimer} />
            </div>
          </>
        )}
      </div>

      <LogMenuModal menu={logMenu} onClose={() => setLogMenu(null)} />
      <MenuDetailModal
        menuId={detailMenuId}
        onClose={() => setDetailMenuId(null)}
        onSelectLog={(m) =>
          setLogMenu({
            ...m,
            recommendation_id: result?.request_id ?? undefined,
          })
        }
      />
    </AppShell>
  );
}

export default function RekomendasiPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-paper">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
        </div>
      }
    >
      <RekomendasiContent />
    </Suspense>
  );
}
