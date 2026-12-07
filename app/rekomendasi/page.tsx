"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChefHat,
  ExternalLink,
  Footprints,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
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
import type { MealSlot, RecommendationResponse } from "@/lib/types";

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

  return (
    <AppShell
      title="Rekomendasi Menu"
      subtitle="Disaring berdasarkan radius, budget, Medical Guard, dan kecocokan gizi harianmu."
    >
      <div className="space-y-6">
        {/* Mode Switch & Form */}
        <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-emerald-100 pb-3">
            <button
              type="button"
              onClick={() => {
                setMode("search");
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                mode === "search"
                  ? "bg-[#1b7a56] text-white"
                  : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              Cari dari Budget Input
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("today");
                runToday();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                mode === "today"
                  ? "bg-[#1b7a56] text-white"
                  : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Otomatis Sisa Budget Hari Ini
            </button>
          </div>

          {mode === "search" && (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Budget Makan (Rp3.000 – Rp500.000)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-700">
                    Rp
                  </span>
                  <input
                    type="number"
                    min={3000}
                    max={500000}
                    step={500}
                    required
                    value={budgetIdr}
                    onChange={(e) => setBudgetIdr(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 pl-9 pr-3.5 py-2.5 text-sm font-semibold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                  />
                </div>
                {fieldErrors.budget_idr && (
                  <p className="text-xs text-red-600 mt-1">
                    {fieldErrors.budget_idr}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Waktu Makan
                </label>
                <select
                  value={mealSlot}
                  onChange={(e) => setMealSlot(e.target.value as "" | MealSlot)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm bg-white text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                >
                  <option value="">Otomatis (Jam Lokal)</option>
                  <option value="Pagi">Pagi</option>
                  <option value="Siang">Siang</option>
                  <option value="Malam">Malam</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Radius Pencarian
                </label>
                <select
                  value={radiusM}
                  onChange={(e) => setRadiusM(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm bg-white text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                >
                  <option value="500">500 meter</option>
                  <option value="1500">1,5 km (Default)</option>
                  <option value="3000">3 km</option>
                  <option value="5000">5 km (Maks)</option>
                </select>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Cari Menu
                </button>
              </div>
            </form>
          )}

          {mode === "today" && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f4faf7] rounded-xl p-3.5 border border-emerald-100">
              <div className="flex items-center gap-2 text-sm text-emerald-900">
                <Wallet className="h-4 w-4 text-[#1b7a56]" />
                <span>
                  Menampilkan rekomendasi otomatis berdasarkan sisa budget harian
                  profilmu.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="5">5 menu</option>
                  <option value="10">10 menu</option>
                  <option value="15">15 menu</option>
                </select>
                <button
                  type="button"
                  onClick={runToday}
                  disabled={loading}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1b7a56] text-white text-xs font-semibold cursor-pointer"
                >
                  Muat Ulang
                </button>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading && (
          <div className="py-12 flex flex-col items-center gap-2 text-emerald-800">
            <Loader2 className="h-7 w-7 animate-spin text-[#1b7a56]" />
            <p className="text-sm font-medium">
              Menjalankan Medical Guard & menghitung skor menu...
            </p>
          </div>
        )}

        {result && !loading && (
          <>
            {/* Context Bar */}
            <div className="bg-white rounded-2xl border border-emerald-100 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-[#1b7a56] font-bold">
                  Slot: {result.context.meal_slot}
                </span>
                <span className="text-emerald-900">
                  Budget:{" "}
                  <strong>{formatRupiah(result.context.budget_idr)}</strong>
                </span>
                <span className="text-emerald-900">
                  Kebutuhan makan ini:{" "}
                  <strong>
                    {Math.round(result.context.needs_this_meal.calories)} kkal ·{" "}
                    {result.context.needs_this_meal.protein_g}g protein
                  </strong>
                </span>
                <span className="text-emerald-700">
                  Radius: {formatDistance(result.context.searched_radius_m)}
                </span>
              </div>

              {result.context.active_guard_rules.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-emerald-800 inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#1b7a56]" />
                    Guard Aktif:
                  </span>
                  {result.context.active_guard_rules.map((r) => (
                    <span
                      key={r}
                      className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-900"
                    >
                      {RULE_KEY_LABELS[r] || r}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Fallback Banners */}
            {result.fallback === "radius_expanded" && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-sm text-amber-900">
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  Menu di radius awal sedikit, jadi radius otomatis diperluas ke{" "}
                  <strong>
                    {formatDistance(result.context.searched_radius_m)}
                  </strong>
                  .
                </p>
              </div>
            )}

            {result.fallback === "budget_too_low" &&
              result.min_price_nearby_idr !== null && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-amber-950">
                        Budget terlalu rendah untuk menu warung terdekat
                      </p>
                      <p className="text-sm text-amber-900 mt-0.5">
                        Menu termurah yang aman untuk profil medismu di sekitar
                        sini mulai dari{" "}
                        <strong>
                          {formatRupiah(result.min_price_nearby_idr)}
                        </strong>
                        .
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const minP = result.min_price_nearby_idr!;
                      setBudgetIdr(String(minP));
                      runSearch(minP);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#1b7a56] text-white text-xs font-semibold cursor-pointer"
                  >
                    Cari dengan {formatRupiah(result.min_price_nearby_idr)}
                  </button>
                </div>
              )}

            {result.items.length === 0 &&
              result.min_price_nearby_idr === null && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-amber-950">
                      Belum ada warung yang cocok di sekitar lokasimu
                    </p>
                    <p className="text-sm text-amber-900 mt-0.5">
                      Belum ditemukan warung dalam radius{" "}
                      <strong>
                        {formatDistance(result.context.searched_radius_m)}
                      </strong>{" "}
                      yang sesuai budget, jam buka, dan profil medismu. Coba
                      perluas radius atau lihat ide masak kos di bawah.
                    </p>
                  </div>
                </div>
              )}

            {/* Home Recipes Fallback */}
            {result.home_recipes && result.home_recipes.length > 0 && (
              <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-3">
                <div className="flex items-center gap-2 text-emerald-950 font-bold">
                  <ChefHat className="h-5 w-5 text-[#1b7a56]" />
                  <span>Alternatif Resep Masak Kos Hemat</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {result.home_recipes.map((recipe) => {
                    const stepsList = Array.isArray(recipe.steps)
                      ? recipe.steps.filter(
                          (s): s is string => typeof s === "string"
                        )
                      : [];
                    return (
                      <div
                        key={recipe.recipe_id}
                        className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-sm text-emerald-950">
                              {recipe.title}
                            </p>
                            <p className="text-xs text-emerald-700 mt-0.5">
                              {Math.round(recipe.nutrition.calories)} kkal ·{" "}
                              {recipe.nutrition.protein_g.toFixed(1)}g protein
                            </p>
                          </div>
                          <span className="font-bold text-sm text-[#1b7a56] shrink-0">
                            {formatRupiah(recipe.cost_idr)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {recipe.needs_rice_cooker && (
                            <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-semibold text-emerald-800">
                              Pakai Rice Cooker
                            </span>
                          )}
                          {recipe.tags.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-full bg-emerald-50 text-[10px] font-medium text-emerald-800"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                        {stepsList.length > 0 && (
                          <ol className="list-decimal list-inside text-[11px] text-emerald-900/80 space-y-0.5 pt-1 border-t border-emerald-100">
                            {stepsList.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Menu Cards */}
            {result.items.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.items.map((item) => (
                  <article
                    key={item.menu_id}
                    className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-emerald-300 transition-colors"
                  >
                    <div className="space-y-3">
                      <PlaceCoverCard
                        src={item.photo_url}
                        name={item.vendor_name}
                        category={
                          item.category ||
                          VENDOR_TYPE_LABELS[item.vendor_type] ||
                          item.vendor_type
                        }
                        rating={item.rating}
                        reviewsCount={item.reviews_count}
                        isOpen={item.is_open_now}
                        distanceLabel={formatDistance(item.distance_m)}
                        lat={item.lat}
                        lng={item.lng}
                        heightClass="h-36"
                      />
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-[#1b7a56] text-white text-[11px] font-bold">
                              #{item.rank}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-semibold">
                              Skor {Math.round(item.score * 100)}%
                            </span>
                            <MedicalSafeBadge
                              safe={item.medical_safe}
                              compact
                            />
                            {item.is_estimate && <EstimateBadge compact />}
                            <DataSourceBadge
                              source={item.data_source}
                              compact
                            />
                          </div>
                          <h3 className="font-bold text-base text-emerald-950">
                            {item.is_estimate
                              ? item.vendor_name
                              : item.menu_name}
                          </h3>
                          <p className="text-xs text-emerald-800/80 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            {!item.is_estimate && (
                              <>
                                <span className="font-semibold">
                                  {item.vendor_name}
                                </span>
                                <span>·</span>
                              </>
                            )}
                            <span>
                              {item.category ||
                                VENDOR_TYPE_LABELS[item.vendor_type] ||
                                item.vendor_type}
                            </span>
                            {item.price_range && (
                              <>
                                <span>·</span>
                                <span>{item.price_range}</span>
                              </>
                            )}
                          </p>
                          {item.is_estimate &&
                            item.menu_name.trim().toLowerCase() !==
                              item.vendor_name.trim().toLowerCase() && (
                              <p className="text-[11px] text-emerald-700/80 mt-0.5">
                                Perkiraan porsi: {item.menu_name}
                              </p>
                            )}
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-lg font-bold text-[#1b7a56]">
                            {item.is_estimate ? "~" : ""}
                            {formatRupiah(item.price_idr)}
                          </p>
                          <p className="text-[11px] text-emerald-700">
                            Sisa {formatRupiah(item.budget_left_idr)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-700">
                        <span className="inline-flex items-center gap-1">
                          <Footprints className="h-3.5 w-3.5 text-[#1b7a56]" />
                          {formatDistance(item.distance_m)} ({item.walk_minutes}{" "}
                          mnt)
                        </span>
                        <span>•</span>
                        <span
                          className={
                            item.is_open_now
                              ? "text-emerald-700 font-semibold"
                              : "text-red-600 font-semibold"
                          }
                        >
                          {item.is_open_now ? "Buka" : "Tutup"}
                        </span>
                        {item.rating !== null && (
                          <>
                            <span>•</span>
                            <PlaceRatingBadge
                              rating={item.rating}
                              reviewsCount={item.reviews_count}
                            />
                          </>
                        )}
                      </div>

                      {item.reason && (
                        <p className="text-xs text-emerald-900 bg-[#f4faf7] border border-emerald-100 rounded-xl px-3 py-2">
                          {item.reason}
                        </p>
                      )}

                      <div className="grid grid-cols-4 gap-1.5 text-center">
                        <div className="rounded-lg bg-emerald-50/60 py-1.5">
                          <p className="text-[10px] text-emerald-700">Kalori</p>
                          <p className="text-xs font-bold text-emerald-950">
                            {Math.round(item.nutrition.calories)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-emerald-50/60 py-1.5">
                          <p className="text-[10px] text-emerald-700">
                            Protein
                          </p>
                          <p className="text-xs font-bold text-emerald-950">
                            {item.nutrition.protein_g.toFixed(1)}g
                          </p>
                        </div>
                        <div className="rounded-lg bg-emerald-50/60 py-1.5">
                          <p className="text-[10px] text-emerald-700">Karbo</p>
                          <p className="text-xs font-bold text-emerald-950">
                            {item.nutrition.carbs_g.toFixed(1)}g
                          </p>
                        </div>
                        <div className="rounded-lg bg-emerald-50/60 py-1.5">
                          <p className="text-[10px] text-emerald-700">Lemak</p>
                          <p className="text-xs font-bold text-emerald-950">
                            {item.nutrition.fat_g.toFixed(1)}g
                          </p>
                        </div>
                      </div>

                      {item.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {item.tags.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-medium"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}

                      <MedicalWarningsList warnings={item.medical_warnings} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-50">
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
                        className="flex-1 py-2 px-3 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Catat Makan
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailMenuId(item.menu_id)}
                        className="py-2 px-3 rounded-xl border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold cursor-pointer"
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
                        title="Buka di Google Maps"
                        className="p-2 rounded-xl border border-emerald-200 hover:bg-emerald-50 text-emerald-800"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <DataAttribution text={result.attribution} />
            <MedicalDisclaimer text={result.disclaimer} />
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
        <div className="min-h-screen flex items-center justify-center bg-[#f4faf7]">
          <Loader2 className="h-6 w-6 animate-spin text-[#1b7a56]" />
        </div>
      }
    >
      <RekomendasiContent />
    </Suspense>
  );
}
