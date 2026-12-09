"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Bot,
  CalendarClock,
  Compass,
  ExternalLink,
  Flame,
  Footprints,
  Loader2,
  MapPin,
  PieChart,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import {
  DataSourceBadge,
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
  PlaceRatingBadge,
} from "@/components/ui/MedicalBadge";
import { MoodCheckIn } from "@/components/ui/MoodCheckIn";
import { PickForMe } from "@/components/ui/PickForMe";
import { PlaceCoverCard } from "@/components/ui/PlaceImage";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { MenuDetailModal } from "@/components/ui/MenuDetailModal";
import { api, ApiError } from "@/lib/api";
import {
  CATEGORY_LABELS,
  formatDateID,
  formatDistance,
  formatRupiah,
  getMapsUrl,
} from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";

function ProgressBar({
  value,
  max,
  colorClass = "bg-[#1b7a56]",
}: {
  value: number;
  max: number;
  colorClass?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full rounded-full bg-emerald-100/80 overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { location, isAuthenticated, authReady, toast } = useApp();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickBudget, setQuickBudget] = useState("15000");
  const [bookmarking, setBookmarking] = useState(false);

  const [logMenu, setLogMenu] = useState<LoggableMenu | null>(null);
  const [detailMenuId, setDetailMenuId] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboardSummary(location.lat, location.lng);
      setSummary(data);
    } catch (err) {
      if (err instanceof ApiError && err.code === "PROFILE_REQUIRED") {
        router.replace("/onboarding");
        return;
      }
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat ringkasan beranda."
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, location.lat, location.lng, router]);

  useEffect(() => {
    if (authReady && isAuthenticated) {
      fetchSummary();
    }
  }, [authReady, isAuthenticated, fetchSummary]);

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(quickBudget);
    if (num >= 3000 && num <= 500000) {
      router.push(`/rekomendasi?budget=${num}`);
    } else {
      router.push("/rekomendasi");
    }
  }

  async function toggleTipBookmark() {
    if (!summary?.tip) return;
    setBookmarking(true);
    try {
      if (summary.tip.bookmarked) {
        await api.unbookmarkTip(summary.tip.id);
        setSummary((prev) =>
          prev && prev.tip
            ? { ...prev, tip: { ...prev.tip, bookmarked: false } }
            : prev
        );
        toast("Bookmark tips dihapus.", "info");
      } else {
        await api.bookmarkTip(summary.tip.id);
        setSummary((prev) =>
          prev && prev.tip
            ? { ...prev, tip: { ...prev.tip, bookmarked: true } }
            : prev
        );
        toast("Tips disimpan ke bookmark!", "success");
      }
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal memperbarui bookmark",
        "error"
      );
    } finally {
      setBookmarking(false);
    }
  }

  const topRec = summary?.top_recommendation;

  return (
    <AppShell>
      <div className="space-y-6">
        <PickForMe onLogged={fetchSummary} />

        <MoodCheckIn />

        {/* Hero Quick Search Card */}
        <section className="rounded-3xl bg-gradient-to-br from-[#1b7a56] via-[#176c4c] to-[#0f5138] text-white p-6 sm:p-7 shadow-sm relative overflow-hidden">
          <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-50 mb-3">
                <MapPin className="h-3.5 w-3.5" />
                <span>{location.label}</span>
                {summary?.date && (
                  <>
                    <span className="opacity-50">•</span>
                    <span>{formatDateID(summary.date)}</span>
                  </>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Halo, {summary?.name || "Mahasiswa"}!
              </h1>
              <p className="text-emerald-100 text-sm sm:text-base mt-1.5">
                Punya budget berapa untuk makan sekarang? Asupin carikan menu
                terdekat yang pas di kantong dan aman untuk kesehatanmu.
              </p>
            </div>

            <form
              onSubmit={handleQuickSearch}
              className="w-full lg:w-[390px] bg-white/12 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 space-y-2.5"
            >
              <label className="block text-xs font-semibold text-emerald-50">
                Cari Rekomendasi Cepat (Rp3.000 – Rp500.000)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-800">
                    Rp
                  </span>
                  <input
                    type="number"
                    min={3000}
                    max={500000}
                    step={500}
                    value={quickBudget}
                    onChange={(e) => setQuickBudget(e.target.value)}
                    className="w-full rounded-xl bg-white text-emerald-950 pl-9 pr-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-300"
                    placeholder="15000"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                  Cari
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[10000, 15000, 20000, 30000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setQuickBudget(String(val))}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      Number(quickBudget) === val
                        ? "bg-white text-[#1b7a56]"
                        : "bg-white/15 text-emerald-50 hover:bg-white/25"
                    }`}
                  >
                    {formatRupiah(val)}
                  </button>
                ))}
              </div>
            </form>
          </div>
        </section>

        {/* Loading / Error */}
        {loading && !summary && (
          <div className="py-16 flex flex-col items-center gap-3 text-emerald-800">
            <Loader2 className="h-7 w-7 animate-spin text-[#1b7a56]" />
            <p className="text-sm font-medium">Memuat ringkasan harian...</p>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center justify-between gap-4">
            <p className="text-sm text-red-700">{error}</p>
            <button
              type="button"
              onClick={fetchSummary}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba Lagi
            </button>
          </div>
        )}

        {summary && (
          <>
            {/* Nutrition & Budget Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Nutrition Today */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="h-9 w-9 rounded-xl bg-emerald-50 text-[#1b7a56] flex items-center justify-center">
                        <Flame className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="font-bold text-emerald-950 text-base">
                          Asupan Gizi Hari Ini
                        </h2>
                        <p className="text-xs text-emerald-700/80">
                          {summary.consumed.entries} catatan makan hari ini
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/tracker"
                      className="text-xs font-semibold text-[#1b7a56] hover:underline inline-flex items-center gap-1"
                    >
                      Tracker
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {/* Main Calories */}
                  <div className="mb-4">
                    <div className="flex items-baseline justify-between mb-1.5">
                      <span className="text-2xl font-bold text-emerald-950">
                        {Math.round(summary.consumed.calories)}{" "}
                        <span className="text-sm font-normal text-emerald-700">
                          / {Math.round(summary.targets.calories)} kkal
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-[#1b7a56]">
                        Sisa {Math.max(0, Math.round(summary.remaining.calories))}{" "}
                        kkal
                      </span>
                    </div>
                    <ProgressBar
                      value={summary.consumed.calories}
                      max={summary.targets.calories}
                    />
                  </div>

                  {/* Macros */}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="rounded-xl bg-[#f4faf7] border border-emerald-100/80 p-3">
                      <p className="text-[11px] font-semibold text-emerald-800">
                        Protein
                      </p>
                      <p className="text-sm font-bold text-emerald-950 mt-0.5">
                        {summary.consumed.protein_g.toFixed(0)}g{" "}
                        <span className="text-[11px] font-normal text-emerald-700">
                          / {summary.targets.protein_g.toFixed(0)}g
                        </span>
                      </p>
                      <div className="mt-1.5">
                        <ProgressBar
                          value={summary.consumed.protein_g}
                          max={summary.targets.protein_g}
                          colorClass="bg-emerald-600"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#f4faf7] border border-emerald-100/80 p-3">
                      <p className="text-[11px] font-semibold text-emerald-800">
                        Karbo
                      </p>
                      <p className="text-sm font-bold text-emerald-950 mt-0.5">
                        {summary.consumed.carbs_g.toFixed(0)}g{" "}
                        <span className="text-[11px] font-normal text-emerald-700">
                          / {summary.targets.carbs_g.toFixed(0)}g
                        </span>
                      </p>
                      <div className="mt-1.5">
                        <ProgressBar
                          value={summary.consumed.carbs_g}
                          max={summary.targets.carbs_g}
                          colorClass="bg-teal-600"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#f4faf7] border border-emerald-100/80 p-3">
                      <p className="text-[11px] font-semibold text-emerald-800">
                        Lemak
                      </p>
                      <p className="text-sm font-bold text-emerald-950 mt-0.5">
                        {summary.consumed.fat_g.toFixed(0)}g{" "}
                        <span className="text-[11px] font-normal text-emerald-700">
                          / {summary.targets.fat_g.toFixed(0)}g
                        </span>
                      </p>
                      <div className="mt-1.5">
                        <ProgressBar
                          value={summary.consumed.fat_g}
                          max={summary.targets.fat_g}
                          colorClass="bg-amber-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Budget Summary */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="h-9 w-9 rounded-xl bg-emerald-50 text-[#1b7a56] flex items-center justify-center">
                        <Wallet className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="font-bold text-emerald-950 text-base">
                          Budget Makan
                        </h2>
                        <p className="text-xs text-emerald-700/80">
                          Terpakai hari ini{" "}
                          {formatRupiah(summary.budget.spent_today_idr)}
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/profil"
                      className="text-xs font-semibold text-[#1b7a56] hover:underline"
                    >
                      Ubah Budget
                    </Link>
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-4">
                      <div className="flex items-baseline justify-between mb-1.5">
                        <span className="text-xs font-semibold text-emerald-800">
                          Sisa Budget Hari Ini
                        </span>
                        <span className="text-xs text-emerald-700">
                          dari {formatRupiah(summary.budget.daily_budget_idr)}
                        </span>
                      </div>
                      <p
                        className={`text-2xl font-bold mb-2 ${
                          summary.budget.remaining_today_idr < 0
                            ? "text-red-600"
                            : "text-[#1b7a56]"
                        }`}
                      >
                        {formatRupiah(summary.budget.remaining_today_idr)}
                      </p>
                      <ProgressBar
                        value={summary.budget.spent_today_idr}
                        max={summary.budget.daily_budget_idr}
                        colorClass={
                          summary.budget.remaining_today_idr < 0
                            ? "bg-red-500"
                            : "bg-[#1b7a56]"
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs px-1">
                      <div>
                        <p className="text-emerald-700/80">
                          Sisa Budget Mingguan
                        </p>
                        <p className="text-sm font-bold text-emerald-950 mt-0.5">
                          {formatRupiah(summary.budget.remaining_week_idr)}{" "}
                          <span className="font-normal text-emerald-700">
                            / {formatRupiah(summary.budget.weekly_budget_idr)}
                          </span>
                        </p>
                      </div>
                      <Link
                        href="/tanggal-tua"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b7a56] font-semibold transition-colors"
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Mode Tanggal Tua
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Feature Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Link
                href="/lokamakan"
                className="bg-white rounded-2xl border border-emerald-100 p-4 hover:border-[#1b7a56] hover:shadow-xs transition-all group"
              >
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-[#1b7a56] flex items-center justify-center mb-2.5 group-hover:bg-[#1b7a56] group-hover:text-white transition-colors">
                  <Compass className="h-4 w-4" />
                </div>
                <p className="font-bold text-sm text-emerald-950">LokaMakan</p>
                <p className="text-xs text-emerald-700/75 mt-0.5">
                  Warung terdekat & aman
                </p>
              </Link>

              <Link
                href="/tanggal-tua"
                className="bg-white rounded-2xl border border-emerald-100 p-4 hover:border-[#1b7a56] hover:shadow-xs transition-all group"
              >
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-[#1b7a56] flex items-center justify-center mb-2.5 group-hover:bg-[#1b7a56] group-hover:text-white transition-colors">
                  <CalendarClock className="h-4 w-4" />
                </div>
                <p className="font-bold text-sm text-emerald-950">
                  Mode Tanggal Tua
                </p>
                <p className="text-xs text-emerald-700/75 mt-0.5">
                  Rencana hemat 1–14 hari
                </p>
              </Link>

              <Link
                href="/asisten"
                className="bg-white rounded-2xl border border-emerald-100 p-4 hover:border-[#1b7a56] hover:shadow-xs transition-all group"
              >
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-[#1b7a56] flex items-center justify-center mb-2.5 group-hover:bg-[#1b7a56] group-hover:text-white transition-colors">
                  <Bot className="h-4 w-4" />
                </div>
                <p className="font-bold text-sm text-emerald-950">Asisten AI</p>
                <p className="text-xs text-emerald-700/75 mt-0.5">
                  Chat menu & urai teks
                </p>
              </Link>

              <Link
                href="/laporan"
                className="bg-white rounded-2xl border border-emerald-100 p-4 hover:border-[#1b7a56] hover:shadow-xs transition-all group"
              >
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-[#1b7a56] flex items-center justify-center mb-2.5 group-hover:bg-[#1b7a56] group-hover:text-white transition-colors">
                  <PieChart className="h-4 w-4" />
                </div>
                <p className="font-bold text-sm text-emerald-950">
                  Laporan Mingguan
                </p>
                <p className="text-xs text-emerald-700/75 mt-0.5">
                  Skor konsistensi & tren
                </p>
              </Link>
            </div>

            {/* Bottom Two Columns: Top Recommendation & Daily Tip */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Top Recommendation */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-[#1b7a56]" />
                    <h2 className="font-bold text-emerald-950 text-base">
                      Rekomendasi Teratas Untukmu
                    </h2>
                  </div>
                  <Link
                    href="/rekomendasi"
                    className="text-xs font-semibold text-[#1b7a56] hover:underline inline-flex items-center gap-1"
                  >
                    Lihat Semua
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {topRec ? (
                  <div className="rounded-2xl bg-[#f4faf7] border border-emerald-100 p-4 sm:p-5 space-y-3.5">
                    <PlaceCoverCard
                      src={topRec.photo_url}
                      name={topRec.vendor_name}
                      category={topRec.category}
                      rating={topRec.rating}
                      reviewsCount={topRec.reviews_count}
                      isOpen={topRec.is_open_now}
                      distanceLabel={formatDistance(topRec.distance_m)}
                      lat={topRec.lat}
                      lng={topRec.lng}
                      heightClass="h-40"
                    />
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-[#1b7a56] text-white text-[11px] font-bold">
                            #{topRec.rank} Pilihan Terbaik
                          </span>
                          <MedicalSafeBadge safe={topRec.medical_safe} compact />
                          {topRec.is_estimate && <EstimateBadge compact />}
                          <DataSourceBadge source={topRec.data_source} compact />
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              topRec.is_open_now
                                ? "bg-white border border-emerald-200 text-emerald-700"
                                : "bg-red-50 border border-red-200 text-red-700"
                            }`}
                          >
                            {topRec.is_open_now
                              ? "Buka Sekarang"
                              : "Sedang Tutup"}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-emerald-950">
                          {topRec.is_estimate
                            ? topRec.vendor_name
                            : topRec.menu_name}
                        </h3>
                        <p className="text-xs text-emerald-800/80 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          {!topRec.is_estimate && (
                            <>
                              <span className="font-semibold">
                                {topRec.vendor_name}
                              </span>
                              <span>•</span>
                            </>
                          )}
                          {topRec.category && (
                            <>
                              <span>{topRec.category}</span>
                              <span>•</span>
                            </>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Footprints className="h-3.5 w-3.5 text-[#1b7a56]" />
                            {formatDistance(topRec.distance_m)} (~
                            {topRec.walk_minutes} mnt jalan)
                          </span>
                          {topRec.rating !== null && (
                            <>
                              <span>•</span>
                              <PlaceRatingBadge
                                rating={topRec.rating}
                                reviewsCount={topRec.reviews_count}
                              />
                            </>
                          )}
                          {topRec.price_range && (
                            <>
                              <span>•</span>
                              <span>{topRec.price_range}</span>
                            </>
                          )}
                        </p>
                        {topRec.is_estimate &&
                          topRec.menu_name.trim().toLowerCase() !==
                            topRec.vendor_name.trim().toLowerCase() && (
                            <p className="text-[11px] text-emerald-700/85 mt-0.5">
                              Perkiraan porsi: {topRec.menu_name}
                            </p>
                          )}
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-xl font-bold text-[#1b7a56]">
                          {formatRupiah(topRec.price_idr)}
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          Sisa budget {formatRupiah(topRec.budget_left_idr)}
                        </p>
                      </div>
                    </div>

                    {topRec.reason && (
                      <p className="text-xs sm:text-sm text-emerald-900 bg-white rounded-xl border border-emerald-100 px-3.5 py-2.5">
                        {topRec.reason}
                      </p>
                    )}

                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="rounded-xl bg-white border border-emerald-100 py-2">
                        <p className="text-[10px] text-emerald-700">Kalori</p>
                        <p className="text-xs font-bold text-emerald-950">
                          {Math.round(topRec.nutrition.calories)} kkal
                        </p>
                      </div>
                      <div className="rounded-xl bg-white border border-emerald-100 py-2">
                        <p className="text-[10px] text-emerald-700">Protein</p>
                        <p className="text-xs font-bold text-emerald-950">
                          {topRec.nutrition.protein_g.toFixed(1)} g
                        </p>
                      </div>
                      <div className="rounded-xl bg-white border border-emerald-100 py-2">
                        <p className="text-[10px] text-emerald-700">Karbo</p>
                        <p className="text-xs font-bold text-emerald-950">
                          {topRec.nutrition.carbs_g.toFixed(1)} g
                        </p>
                      </div>
                      <div className="rounded-xl bg-white border border-emerald-100 py-2">
                        <p className="text-[10px] text-emerald-700">Lemak</p>
                        <p className="text-xs font-bold text-emerald-950">
                          {topRec.nutrition.fat_g.toFixed(1)} g
                        </p>
                      </div>
                    </div>

                    {topRec.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {topRec.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-0.5 rounded-full bg-emerald-100/70 text-emerald-900 text-[11px] font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <MedicalWarningsList warnings={topRec.medical_warnings} />

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setLogMenu({
                            menu_id: topRec.menu_id,
                            name: topRec.menu_name,
                            vendor_name: topRec.vendor_name,
                            price_idr: topRec.price_idr,
                            nutrition: topRec.nutrition,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        Catat Makan
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailMenuId(topRec.menu_id)}
                        className="px-3.5 py-2 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold cursor-pointer"
                      >
                        Detail Bahan
                      </button>
                      <a
                        href={getMapsUrl(
                          topRec.lat,
                          topRec.lng,
                          topRec.vendor_name,
                          topRec.maps_url
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        Google Maps
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#f4faf7] border border-emerald-100 p-6 text-center space-y-2">
                    <p className="text-sm font-semibold text-emerald-950">
                      Belum ada rekomendasi otomatis untuk lokasimu saat ini.
                    </p>
                    <p className="text-xs text-emerald-700">
                      Coba cari menu manual berdasarkan budget atau beralih ke
                      Area Demo (Semarang).
                    </p>
                    <Link
                      href="/rekomendasi"
                      className="inline-flex items-center gap-1.5 mt-2 px-4 py-2 rounded-xl bg-[#1b7a56] text-white text-xs font-semibold"
                    >
                      Cari Rekomendasi
                    </Link>
                  </div>
                )}
              </div>

              {/* Daily Tip */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-[#1b7a56]" />
                      <h2 className="font-bold text-emerald-950 text-base">
                        Tips Gizi Hari Ini
                      </h2>
                    </div>
                    {summary.tip && (
                      <button
                        type="button"
                        disabled={bookmarking}
                        onClick={toggleTipBookmark}
                        title={
                          summary.tip.bookmarked
                            ? "Hapus dari tersimpan"
                            : "Simpan tips"
                        }
                        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                          summary.tip.bookmarked
                            ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                            : "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        }`}
                      >
                        <Bookmark className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {summary.tip ? (
                    <div className="space-y-3">
                      <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-50 text-[#1b7a56] text-[11px] font-semibold">
                        {CATEGORY_LABELS[summary.tip.category] ||
                          summary.tip.category}
                      </span>
                      <h3 className="font-bold text-emerald-950 text-base leading-snug">
                        {summary.tip.title}
                      </h3>
                      <p className="text-sm text-emerald-900/80 leading-relaxed">
                        {summary.tip.body_md}
                      </p>
                      <p className="text-[11px] text-emerald-700/70">
                        Estimasi baca {summary.tip.read_seconds} detik
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-emerald-800/70">
                      Belum ada tips hari ini.
                    </p>
                  )}
                </div>

                <Link
                  href="/edukasi"
                  className="mt-5 w-full py-2.5 rounded-xl border border-emerald-200 hover:bg-emerald-50 text-center text-xs font-semibold text-[#1b7a56] transition-colors block"
                >
                  Jelajahi Semua Tips Edukasi
                </Link>
              </div>
            </div>

            <MedicalDisclaimer />
          </>
        )}
      </div>

      <LogMenuModal
        menu={logMenu}
        onClose={() => setLogMenu(null)}
        onLogged={fetchSummary}
      />
      <MenuDetailModal
        menuId={detailMenuId}
        onClose={() => setDetailMenuId(null)}
        onSelectLog={(m) => setLogMenu(m)}
      />
    </AppShell>
  );
}
