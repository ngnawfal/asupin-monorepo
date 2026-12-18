"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  Footprints,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import {
  Button,
  Card,
  CardHeader,
  ProgressBar,
  Segmented,
  type Tone,
} from "@/components/ds";
import {
  DataAttribution,
  DataSourceBadge,
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
} from "@/components/ui/MedicalBadge";
import { PlaceCoverCard } from "@/components/ui/PlaceImage";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { MenuDetailModal } from "@/components/ui/MenuDetailModal";
import { GuardSettingsDrawer } from "@/components/ui/GuardSettings";
import { isGuardOff, setGuardOff } from "@/lib/guardPref";
import { api, ApiError } from "@/lib/api";
import {
  formatDistance,
  formatRupiah,
  getMapsUrl,
  VENDOR_TYPE_LABELS,
} from "@/lib/format";
import type { MealSlot, Nutrition, RecommendationResponse } from "@/lib/types";

type Mode = "search" | "today";
type SlotValue = "auto" | MealSlot;

const MODE_OPTIONS: { value: Mode; label: React.ReactNode }[] = [
  {
    value: "search",
    label: (
      <>
        <Search className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
        Sesuai budget
      </>
    ),
  },
  {
    value: "today",
    label: (
      <>
        <Wallet className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
        Sisa budget hari ini
      </>
    ),
  },
];

const SLOT_OPTIONS: { value: SlotValue; label: string }[] = [
  { value: "auto", label: "Otomatis" },
  { value: "Pagi", label: "Pagi" },
  { value: "Siang", label: "Siang" },
  { value: "Malam", label: "Malam" },
];

const LABEL = "mb-2 block text-[12px] font-medium text-ink-600";

const PILL_SELECT =
  "h-11 w-full cursor-pointer appearance-none rounded-full bg-ink-50 pl-4 pr-10 text-sm font-medium text-ink-900 ring-1 ring-inset ring-ink-100 transition-colors hover:ring-ink-200 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const SLOT_LABELS: Record<string, string> = {
  Pagi: "Sarapan",
  Siang: "Makan siang",
  Malam: "Makan malam",
  Camilan: "Camilan",
};

const MACROS: { key: "carbs_g" | "protein_g" | "fat_g"; label: string; tone: Tone; kcalPerG: number }[] = [
  { key: "carbs_g", label: "Karbo", tone: "daun", kcalPerG: 4 },
  { key: "protein_g", label: "Protein", tone: "teal", kcalPerG: 4 },
  { key: "fat_g", label: "Lemak", tone: "lime", kcalPerG: 9 },
];

/** Pill select with its own chevron (native select keeps keyboard + mobile pickers). */
function PillSelect({
  className = "",
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={`relative ${className}`}>
      <select className={PILL_SELECT} {...rest}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
        aria-hidden="true"
      />
    </div>
  );
}

/** Three thin bars: how the menu's energy splits over carbs, protein and fat. */
function MacroBars({ nutrition }: { nutrition: Nutrition }) {
  const energy = MACROS.reduce((sum, m) => sum + nutrition[m.key] * m.kcalPerG, 0);
  return (
    <div className="grid grid-cols-3 gap-3">
      {MACROS.map((m) => {
        const share = energy > 0 ? Math.round(((nutrition[m.key] * m.kcalPerG) / energy) * 100) : 0;
        return (
          <ProgressBar
            key={m.key}
            value={share}
            max={100}
            tone={m.tone}
            label={m.label}
            valueLabel={`${nutrition[m.key].toFixed(1)} g`}
            className="min-w-0"
          />
        );
      })}
    </div>
  );
}

const NOTICE_TINT = {
  teal: "bg-teal-soft",
  lime: "bg-lime-soft",
  ink: "bg-ink-100/70",
} as const;

/** Soft tinted row for fallbacks: white icon disc, short text, optional action. */
function Notice({
  icon: Icon,
  title,
  children,
  action,
  tint = "ink",
}: {
  icon: typeof Info;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  tint?: keyof typeof NOTICE_TINT;
}) {
  return (
    <div
      className={`anim-rise flex flex-col gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${NOTICE_TINT[tint]}`}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-forest shadow-card"
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="self-center text-[13px] leading-relaxed text-ink-700">
          {title && <p className="text-sm font-semibold text-ink-950">{title}</p>}
          <div className={title ? "mt-0.5" : ""}>{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0 pl-12 sm:pl-0">{action}</div>}
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div className="rounded-3xl bg-surface p-3 card-raise">
      <div className="skeleton h-44 rounded-2xl" />
      <div className="space-y-3 px-2 pb-2 pt-4">
        <div className="flex gap-1.5">
          <div className="skeleton h-6 w-24 rounded-full" />
          <div className="skeleton h-6 w-20 rounded-full" />
        </div>
        <div className="skeleton h-5 w-2/3" />
        <div className="skeleton h-3.5 w-1/2" />
        <div className="skeleton h-8 w-1/3" />
        <div className="grid grid-cols-3 gap-3">
          <div className="skeleton h-6" />
          <div className="skeleton h-6" />
          <div className="skeleton h-6" />
        </div>
        <div className="flex gap-2 pt-1">
          <div className="skeleton h-9 w-32 rounded-full" />
          <div className="skeleton h-9 w-20 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function RekomendasiContent() {
  const searchParams = useSearchParams();
  const initialBudget = searchParams.get("budget") || "20000";

  const { location, isAuthenticated, authReady } = useApp();

  const [mode, setMode] = useState<Mode>("search");
  const [budgetIdr, setBudgetIdr] = useState(initialBudget);
  const [mealSlot, setMealSlot] = useState<SlotValue>("auto");
  const [radiusM, setRadiusM] = useState("1500");
  const [limit, setLimit] = useState("5");

  const [result, setResult] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [logMenu, setLogMenu] = useState<LoggableMenu | null>(null);
  const [detailMenuId, setDetailMenuId] = useState<string | null>(null);
  const [guardOn, setGuardOn] = useState(true);
  const [guardSheetOpen, setGuardSheetOpen] = useState(false);

  // The on/off choice lives on this device; read it after mount to avoid a hydration mismatch.
  useEffect(() => {
    void Promise.resolve().then(() => setGuardOn(!isGuardOff()));
  }, []);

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
          meal_slot: mealSlot === "auto" ? undefined : mealSlot,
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
    if (!authReady || !isAuthenticated) return;
    if (mode === "today") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      runToday();
    } else {
      runSearch(Number(budgetIdr) || Number(initialBudget) || 20000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAuthenticated, location.lat, location.lng, mode, limit]);

  function rerun() {
    if (mode === "today") runToday();
    else runSearch();
  }

  function changeGuard(on: boolean) {
    setGuardOn(on);
    setGuardOff(!on);
    rerun();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMode("search");
    runSearch();
  }

  function changeMode(next: Mode) {
    setMode(next);
    if (next === "today") runToday();
  }

  return (
    <AppShell
      title="Rekomendasi menu"
    >
      <div className="space-y-5">
        {/* Toolbar */}
        <Card className="space-y-5">
          <Segmented
            value={mode}
            onChange={changeMode}
            options={MODE_OPTIONS}
            label="Cara mencari"
            className="w-full sm:w-auto [&>button]:flex-1 [&>button]:justify-center [&>button]:px-3 sm:[&>button]:flex-none sm:[&>button]:px-4"
          />

          {mode === "search" && (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 items-end gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,180px)_auto]"
            >
              <div>
                <label htmlFor="rec-budget" className={`${LABEL} flex items-baseline justify-between gap-2`}>
                  Budget sekali makan
                  <span id="rec-budget-hint" className="text-[11px] font-normal text-ink-500">
                    Rp3.000–500.000
                  </span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[15px] font-medium text-ink-500">
                    Rp
                  </span>
                  <input
                    id="rec-budget"
                    type="number"
                    inputMode="numeric"
                    min={3000}
                    max={500000}
                    step={500}
                    required
                    value={budgetIdr}
                    onChange={(e) => setBudgetIdr(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.budget_idr)}
                    aria-describedby={fieldErrors.budget_idr ? "rec-budget-error" : "rec-budget-hint"}
                    className="num h-14 w-full rounded-full bg-ink-50 pl-12 pr-5 text-[22px] font-medium tracking-[-0.02em] text-ink-950 ring-1 ring-inset ring-ink-100 transition-colors hover:ring-ink-200 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand aria-[invalid=true]:ring-coral"
                  />
                </div>
                {fieldErrors.budget_idr && (
                  <p id="rec-budget-error" className="mt-1.5 pl-4 text-xs text-coral">
                    {fieldErrors.budget_idr}
                  </p>
                )}
              </div>

              <div className="min-w-0">
                <p className={LABEL} aria-hidden="true" title="Otomatis mengikuti jam lokal">
                  Waktu makan
                </p>
                <Segmented
                  value={mealSlot}
                  onChange={setMealSlot}
                  options={SLOT_OPTIONS}
                  label="Waktu makan"
                  className="w-full [&>button]:h-12 [&>button]:flex-1 [&>button]:justify-center [&>button]:px-2 sm:[&>button]:px-3.5"
                />
              </div>

              <div>
                <label htmlFor="rec-radius" className={LABEL}>
                  Radius
                </label>
                <PillSelect
                  id="rec-radius"
                  value={radiusM}
                  onChange={(e) => setRadiusM(e.target.value)}
                  className="[&>select]:h-14"
                >
                  <option value="500">500 m</option>
                  <option value="1500">1,5 km (bawaan)</option>
                  <option value="3000">3 km</option>
                  <option value="5000">5 km (maks)</option>
                </PillSelect>
              </div>

              <Button type="submit" size="lg" disabled={loading} className="h-14 w-full px-7 xl:w-auto">
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                Cari menu
              </Button>
            </form>
          )}

          {mode === "today" && (
            <div className="flex flex-col gap-4 rounded-2xl bg-mint-soft p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-3 text-[13px] leading-relaxed text-ink-700">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-forest shadow-card"
                  aria-hidden="true"
                >
                  <Wallet className="h-4 w-4" />
                </span>
                Rekomendasi otomatis dari sisa budget harian di profilmu.
              </p>
              <div className="flex items-center gap-2">
                <label htmlFor="rec-limit" className="sr-only">
                  Jumlah menu
                </label>
                <PillSelect
                  id="rec-limit"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="w-32 [&>select]:bg-surface"
                >
                  <option value="5">5 menu</option>
                  <option value="10">10 menu</option>
                  <option value="15">15 menu</option>
                </PillSelect>
                <Button onClick={runToday} disabled={loading}>
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Muat ulang
                </Button>
              </div>
            </div>
          )}
        </Card>

        {error && (
          <div role="alert" className="rounded-2xl bg-coral-soft px-4 py-3 text-sm text-ink-900">
            {error}
          </div>
        )}

        {loading && (
          <div className="space-y-4" aria-live="polite">
            <p className="flex items-center gap-2 text-[13px] text-ink-500">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              Mengecek Medical Guard dan menghitung skor menu…
            </p>
            <div className="grid gap-5 xl:grid-cols-2">
              <ResultSkeleton />
              <ResultSkeleton />
              <ResultSkeleton />
              <ResultSkeleton />
            </div>
          </div>
        )}

        {result && !loading && (
          <>
            {/* Context summary + Medical Guard */}
            <section
              aria-label="Konteks pencarian"
              className="overflow-hidden rounded-3xl bg-surface shadow-card ring-1 ring-ink-100"
            >
              <div className="grid grid-cols-2 gap-px bg-ink-100 sm:grid-cols-4 xl:grid-cols-5">
                <dl className="contents">
                  {[
                    { icon: Clock, label: "Waktu", value: SLOT_LABELS[result.context.meal_slot] ?? result.context.meal_slot },
                    { icon: Wallet, label: "Budget", value: formatRupiah(result.context.budget_idr) },
                    {
                      icon: Flame,
                      label: "Kebutuhan",
                      value: `${Math.round(result.context.needs_this_meal.calories)} kkal · ${result.context.needs_this_meal.protein_g} g protein`,
                    },
                    { icon: Compass, label: "Radius", value: formatDistance(result.context.searched_radius_m) },
                  ].map((c) => (
                    <div key={c.label} className="min-w-0 bg-surface px-4 py-3">
                      <dt className="flex items-center gap-1.5 text-[12px] text-ink-500">
                        <c.icon className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
                        {c.label}
                      </dt>
                      <dd className="num mt-0.5 truncate text-sm font-semibold text-ink-950">{c.value}</dd>
                    </div>
                  ))}
                </dl>

                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => setGuardSheetOpen(true)}
                  className="group col-span-2 flex min-w-0 cursor-pointer items-center gap-3 bg-surface px-4 py-3 text-left transition-colors hover:bg-ink-50 focus-visible:relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand sm:col-span-4 xl:col-span-1"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[12px] text-ink-500">
                      {guardOn ? (
                        <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                      ) : (
                        <ShieldOff className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
                      )}
                      Medical Guard
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-ink-950">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${guardOn ? "bg-brand" : "bg-ink-300"}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {guardOn
                          ? `Aktif · ${result.context.active_guard_rules.length} aturan`
                          : "Mati"}
                      </span>
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </section>

            {/* Fallback notices */}
            {result.fallback === "radius_expanded" && (
              <Notice icon={Compass} tint="teal">
                Menu di radius awal sedikit, jadi radius otomatis diperluas ke{" "}
                <span className="num font-medium text-ink-950">
                  {formatDistance(result.context.searched_radius_m)}
                </span>
                .
              </Notice>
            )}

            {result.fallback === "budget_too_low" &&
              result.min_price_nearby_idr !== null && (
                <Notice
                  icon={Wallet}
                  tint="lime"
                  title="Budget belum cukup untuk warung terdekat"
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const minP = result.min_price_nearby_idr!;
                        setBudgetIdr(String(minP));
                        runSearch(minP);
                      }}
                    >
                      Cari dengan{" "}
                      <span className="num">{formatRupiah(result.min_price_nearby_idr)}</span>
                    </Button>
                  }
                >
                  Menu termurah yang aman untuk profil medismu di sekitar sini mulai dari{" "}
                  <span className="num font-medium text-ink-950">
                    {formatRupiah(result.min_price_nearby_idr)}
                  </span>
                  .
                </Notice>
              )}

            {result.items.length === 0 && result.min_price_nearby_idr === null && (
              <Notice icon={Info} title="Belum ada warung yang cocok di sekitarmu">
                Belum ditemukan warung dalam radius{" "}
                <span className="num font-medium text-ink-950">
                  {formatDistance(result.context.searched_radius_m)}
                </span>{" "}
                yang sesuai budget, jam buka, dan profil medismu. Coba perluas radius atau lihat
                ide masak kos di bawah.
              </Notice>
            )}

            {/* Results */}
            {result.items.length > 0 && (
              <ol className="grid gap-5 xl:grid-cols-2" aria-label="Hasil rekomendasi">
                {result.items.map((item, idx) => {
                  const vendorLabel =
                    item.category || VENDOR_TYPE_LABELS[item.vendor_type] || item.vendor_type;
                  return (
                    <li
                      key={item.menu_id}
                      className="anim-rise min-w-0"
                      style={{ "--d": `${Math.min(idx, 6) * 60}ms` } as React.CSSProperties}
                    >
                      <article className="flex h-full flex-col rounded-3xl bg-surface p-3 card-raise transition hover:-translate-y-0.5 hover:shadow-float motion-reduce:hover:translate-y-0">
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
                          heightClass="h-44"
                        />

                        <div className="flex min-w-0 flex-1 flex-col gap-4 px-2 pb-2 pt-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="num inline-flex h-6 items-center rounded-full bg-forest px-2.5 text-[11px] font-semibold text-white"
                              title={`Peringkat ${item.rank}, skor kecocokan ${Math.round(item.score * 100)}`}
                            >
                              #{item.rank}
                              <span className="ml-1.5 font-medium text-lime">
                                {Math.round(item.score * 100)}
                              </span>
                            </span>
                            <MedicalSafeBadge safe={item.medical_safe} compact />
                            {item.is_estimate && <EstimateBadge compact />}
                            <DataSourceBadge source={item.data_source} compact />
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink-950">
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

                          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                            <p className="num text-[32px] font-medium leading-none tracking-[-0.03em] text-ink-950">
                              {item.is_estimate && (
                                <span className="text-ink-400" title="Harga perkiraan">
                                  ~
                                </span>
                              )}
                              {formatRupiah(item.price_idr)}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-500">
                              <span className="inline-flex items-center gap-1">
                                <Footprints className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
                                <span className="num">{item.walk_minutes} mnt jalan</span>
                              </span>
                              <span className="num">{Math.round(item.nutrition.calories)} kkal</span>
                              <span className="num">
                                sisa{" "}
                                <span className="font-medium text-ink-800">
                                  {formatRupiah(item.budget_left_idr)}
                                </span>
                              </span>
                            </div>
                          </div>

                          <MacroBars nutrition={item.nutrition} />

                          {item.reason && (
                            <p className="flex items-start gap-2.5 rounded-2xl bg-mint-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-700">
                              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                              <span>{item.reason}</span>
                            </p>
                          )}

                          {item.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {item.tags.map((t) => (
                                <span
                                  key={t}
                                  className="inline-flex h-6 items-center rounded-full bg-ink-50 px-2.5 text-[11px] text-ink-700"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}

                          <MedicalWarningsList warnings={item.medical_warnings} />

                          <div className="mt-auto flex items-center gap-2 pt-1">
                            <Button
                              size="sm"
                              className="flex-1 sm:flex-none"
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
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              Catat makan
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setDetailMenuId(item.menu_id)}
                            >
                              Detail
                            </Button>
                            <a
                              href={getMapsUrl(item.lat, item.lng, item.vendor_name, item.maps_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Buka ${item.vendor_name} di Google Maps`}
                              title="Buka di Google Maps"
                              className="press ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                            >
                              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </a>
                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            )}

            {/* Home recipes */}
            {result.home_recipes && result.home_recipes.length > 0 && (
              <Card>
                <CardHeader
                  title="Alternatif resep hemat"
                  action={
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-lime-soft text-forest"
                      aria-hidden="true"
                    >
                      <ChefHat className="h-[18px] w-[18px]" />
                    </span>
                  }
                />
                <ul className="grid gap-3 md:grid-cols-2">
                  {result.home_recipes.map((recipe) => {
                    const stepsList = Array.isArray(recipe.steps)
                      ? recipe.steps.filter((s): s is string => typeof s === "string")
                      : [];
                    return (
                      <li key={recipe.recipe_id} className="space-y-2.5 rounded-2xl bg-ink-50 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink-950">{recipe.title}</p>
                            <p className="num mt-0.5 text-xs text-ink-500">
                              {Math.round(recipe.nutrition.calories)} kkal ·{" "}
                              {recipe.nutrition.protein_g.toFixed(1)} g protein
                            </p>
                          </div>
                          <span className="num shrink-0 text-lg font-medium tracking-[-0.02em] text-ink-950">
                            {formatRupiah(recipe.cost_idr)}
                          </span>
                        </div>
                        {(recipe.needs_rice_cooker || recipe.tags.length > 0) && (
                          <div className="flex flex-wrap gap-1.5">
                            {recipe.needs_rice_cooker && (
                              <span className="inline-flex h-6 items-center rounded-full bg-lime-soft px-2.5 text-[11px] font-medium text-ink-800">
                                Pakai rice cooker
                              </span>
                            )}
                            {recipe.tags.map((t) => (
                              <span
                                key={t}
                                className="inline-flex h-6 items-center rounded-full bg-surface px-2.5 text-[11px] text-ink-700"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                        {stepsList.length > 0 && (
                          <details className="group">
                            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-full text-xs font-medium text-brand hover:text-brand-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                              <span className="group-open:hidden">Lihat {stepsList.length} langkah</span>
                              <span className="hidden group-open:inline">Sembunyikan langkah</span>
                              <ChevronDown
                                className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
                                aria-hidden="true"
                              />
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

            <div className="space-y-2.5 pt-1">
              <DataAttribution text={result.attribution} />
              <MedicalDisclaimer text={result.disclaimer} />
            </div>
          </>
        )}
      </div>

      <LogMenuModal menu={logMenu} onClose={() => setLogMenu(null)} />
      <GuardSettingsDrawer
        open={guardSheetOpen}
        guardOn={guardOn}
        rules={result?.context.active_guard_rules ?? []}
        onGuardChange={changeGuard}
        onClose={() => setGuardSheetOpen(false)}
        onSaved={rerun}
      />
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
        <div className="flex min-h-screen items-center justify-center bg-canvas">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
        </div>
      }
    >
      <RekomendasiContent />
    </Suspense>
  );
}
