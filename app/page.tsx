"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  CalendarClock,
  Egg,
  ExternalLink,
  Flame,
  Footprints,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Smile,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import {
  Card,
  CardHeader,
  Eyebrow,
  KpiTile,
  Receipt,
  ReceiptLine,
  ReceiptRule,
} from "@/components/ds";
import {
  DataSourceBadge,
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
  PlaceRatingBadge,
} from "@/components/ui/MedicalBadge";
import { MoodCheckIn } from "@/components/ui/MoodCheckIn";
import { MOOD_LABELS, type MoodLevel } from "@/components/ui/MoodFace";
import { PickForMe } from "@/components/ui/PickForMe";
import { PlaceCoverCard } from "@/components/ui/PlaceImage";
import { PlateChart } from "@/components/ui/PlateChart";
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

const QUICK_BUDGETS = [10000, 15000, 20000, 30000];

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";
const BTN_SECONDARY = `press inline-flex items-center justify-center gap-1.5 rounded-xl border border-ink-200 bg-surface px-3 py-2 text-[13px] font-medium text-ink-900 transition-colors hover:bg-ink-50 cursor-pointer ${FOCUS}`;
const TEXT_LINK = `inline-flex items-center gap-1 rounded-sm text-[13px] font-medium text-brand hover:text-brand-deep ${FOCUS}`;
/** KPI tiles stack their icon above the number where the tile is narrow. */
const TILE = "h-full flex-col sm:flex-row lg:flex-col xl:flex-row";

const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

export default function DashboardPage() {
  const router = useRouter();
  const { location, isAuthenticated, authReady, toast } = useApp();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickBudget, setQuickBudget] = useState("15000");
  const [bookmarking, setBookmarking] = useState(false);

  // undefined: belum diketahui, null: belum check-in hari ini.
  const [todayMood, setTodayMood] = useState<MoodLevel | null | undefined>(
    undefined
  );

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

  const refreshMood = useCallback(() => {
    // days=1 hanya berisi check-in hari ini, terbaru lebih dulu.
    api.getMoods(1).then(
      (res) => setTodayMood((res.checkins[0]?.mood as MoodLevel) ?? null),
      () => setTodayMood(undefined)
    );
  }, []);

  useEffect(() => {
    if (authReady && isAuthenticated) refreshMood();
  }, [authReady, isAuthenticated, refreshMood]);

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

  const quickSearch = (
    <form onSubmit={handleQuickSearch} className="space-y-2.5">
      <div className="flex flex-col gap-2 @md:flex-row @md:items-center @md:gap-3">
        <label
          htmlFor="quick-budget"
          className="shrink-0 text-[13px] text-ink-700"
        >
          Atau cari sesuai budget
        </label>
        <div className="flex min-w-0 flex-1 overflow-hidden rounded-xl border border-ink-200 bg-surface focus-within:ring-2 focus-within:ring-brand">
          <span
            className="flex items-center pl-3 font-mono text-[13px] text-ink-500"
            aria-hidden="true"
          >
            Rp
          </span>
          <input
            id="quick-budget"
            type="number"
            inputMode="numeric"
            min={3000}
            max={500000}
            step={500}
            value={quickBudget}
            onChange={(e) => setQuickBudget(e.target.value)}
            aria-describedby="quick-budget-range"
            className="num min-w-0 flex-1 bg-transparent px-2 py-2 font-mono text-sm text-ink-950 focus:outline-none"
            placeholder="15000"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 border-l border-ink-200 px-3.5 text-[13px] font-medium text-ink-900 transition-colors hover:bg-ink-50 cursor-pointer focus-visible:bg-ink-50 focus-visible:outline-none"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Cari
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_BUDGETS.map((val) => {
          const active = Number(quickBudget) === val;
          return (
            <button
              key={val}
              type="button"
              aria-pressed={active}
              onClick={() => setQuickBudget(String(val))}
              className={`num rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${FOCUS} ${
                active
                  ? "border-brand bg-brand-soft text-ink-950"
                  : "border-ink-200 bg-surface text-ink-700 hover:bg-ink-50"
              }`}
            >
              {formatRupiah(val)}
            </button>
          );
        })}
        <span
          id="quick-budget-range"
          className="ml-auto font-mono text-[11px] text-ink-500"
        >
          Rp3.000–Rp500.000
        </span>
      </div>
    </form>
  );

  const moodTile =
    todayMood === undefined ? (
      <span className="text-ink-400">–</span>
    ) : todayMood === null ? (
      <span className="text-base tracking-normal text-ink-500">
        Belum check-in
      </span>
    ) : (
      <span className="text-xl">{MOOD_LABELS[todayMood]}</span>
    );

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <Eyebrow>{summary ? formatDateID(summary.date) : "Beranda"}</Eyebrow>
            <h1 className="mt-1.5 text-2xl font-medium tracking-[-0.02em] text-ink-950 sm:text-[28px]">
              Halo{summary?.name ? `, ${summary.name}` : ""}
            </h1>
            <p className="mt-1 text-[13px] text-ink-500">
              Ringkasan makan dan budgetmu hari ini.
            </p>
          </div>
          <span className="inline-flex max-w-full items-center gap-1.5 self-start rounded-full border border-ink-100 bg-surface px-3 py-1.5 text-xs text-ink-700 sm:self-auto">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            <span className="sr-only">Lokasi: </span>
            <span className="truncate">{location.label}</span>
          </span>
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-4"
          >
            <p className="text-sm text-red-700">{error}</p>
            <button
              type="button"
              onClick={fetchSummary}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-red-200 bg-surface px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer ${FOCUS}`}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Coba lagi
            </button>
          </div>
        )}

        {summary ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div
              className="anim-rise min-w-0"
              style={{ "--d": "0ms" } as React.CSSProperties}
            >
              <KpiTile
                icon={Flame}
                tone="kunyit"
                label="Kalori hari ini"
                value={fmt(summary.consumed.calories)}
                unit="kkal"
                context={`dari ${fmt(summary.targets.calories)} kkal`}
                className={TILE}
              />
            </div>
            <div
              className="anim-rise min-w-0"
              style={{ "--d": "60ms" } as React.CSSProperties}
            >
              <KpiTile
                icon={Egg}
                tone="tempe"
                label="Protein"
                value={fmt(summary.consumed.protein_g)}
                unit="g"
                context={`dari ${fmt(summary.targets.protein_g)} g`}
                className={TILE}
              />
            </div>
            <div
              className="anim-rise min-w-0"
              style={{ "--d": "120ms" } as React.CSSProperties}
            >
              <KpiTile
                icon={Wallet}
                tone="daun"
                label="Sisa budget hari ini"
                value={
                  <span
                    className={
                      summary.budget.remaining_today_idr < 0 ? "text-sambal" : ""
                    }
                  >
                    {formatRupiah(summary.budget.remaining_today_idr)}
                  </span>
                }
                context={
                  summary.budget.remaining_today_idr < 0
                    ? "Melewati budget harian"
                    : `dari ${formatRupiah(summary.budget.daily_budget_idr)}`
                }
                className={TILE}
              />
            </div>
            <div
              className="anim-rise min-w-0"
              style={{ "--d": "180ms" } as React.CSSProperties}
            >
              <KpiTile
                icon={Smile}
                tone="telang"
                label="Mood"
                value={moodTile}
                context={
                  todayMood === null ? (
                    <a href="#mood" className={TEXT_LINK}>
                      Check-in sekarang
                    </a>
                  ) : todayMood ? (
                    "Tercatat hari ini"
                  ) : undefined
                }
                className={TILE}
              />
            </div>
          </div>
        ) : (
          loading && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden="true">
              {QUICK_BUDGETS.map((k) => (
                <div key={k} className="skeleton h-[92px]" />
              ))}
            </div>
          )
        )}

        {loading && !summary && (
          <p role="status" className="sr-only">
            Memuat ringkasan harian...
          </p>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
          <PickForMe
            onLogged={fetchSummary}
            footer={quickSearch}
            className="min-w-0 lg:col-start-1 lg:row-start-1"
          />

          <aside
            aria-label="Ringkasan hari ini"
            className="min-w-0 space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
          >
            {summary ? (
              <>
                <Card>
                  <CardHeader
                    title="Piring hari ini"
                    description={`${summary.consumed.entries} catatan makan hari ini`}
                    action={
                      <Link href="/tracker" className={TEXT_LINK}>
                        Tracker
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    }
                  />
                  <PlateChart
                    carbs={{
                      value: summary.consumed.carbs_g,
                      target: summary.targets.carbs_g,
                    }}
                    protein={{
                      value: summary.consumed.protein_g,
                      target: summary.targets.protein_g,
                    }}
                    fat={{
                      value: summary.consumed.fat_g,
                      target: summary.targets.fat_g,
                    }}
                    kcal={{
                      value: summary.consumed.calories,
                      target: summary.targets.calories,
                    }}
                  />
                </Card>

                <section aria-label="Nota budget">
                  <Receipt title="Nota budget">
                    <ReceiptLine
                      label="Budget harian"
                      value={formatRupiah(summary.budget.daily_budget_idr)}
                    />
                    <ReceiptLine
                      label="Terpakai hari ini"
                      value={formatRupiah(summary.budget.spent_today_idr)}
                    />
                    <ReceiptLine
                      label="Sisa hari ini"
                      strong
                      value={
                        <span
                          className={
                            summary.budget.remaining_today_idr < 0
                              ? "text-sambal"
                              : ""
                          }
                        >
                          {formatRupiah(summary.budget.remaining_today_idr)}
                        </span>
                      }
                    />
                    <ReceiptRule />
                    <ReceiptLine
                      label="Budget mingguan"
                      value={formatRupiah(summary.budget.weekly_budget_idr)}
                    />
                    <ReceiptLine
                      label="Terpakai minggu ini"
                      value={formatRupiah(summary.budget.spent_week_idr)}
                    />
                    <ReceiptLine
                      label="Sisa minggu ini"
                      value={
                        <span
                          className={
                            summary.budget.remaining_week_idr < 0
                              ? "text-sambal"
                              : ""
                          }
                        >
                          {formatRupiah(summary.budget.remaining_week_idr)}
                        </span>
                      }
                    />
                  </Receipt>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Link href="/profil" className={BTN_SECONDARY}>
                      <SlidersHorizontal
                        className="h-3.5 w-3.5 shrink-0 text-ink-500"
                        aria-hidden="true"
                      />
                      Ubah budget
                    </Link>
                    <Link href="/tanggal-tua" className={BTN_SECONDARY}>
                      <CalendarClock
                        className="h-3.5 w-3.5 shrink-0 text-ink-500"
                        aria-hidden="true"
                      />
                      Mode Tanggal Tua
                    </Link>
                  </div>
                </section>
              </>
            ) : (
              loading && (
                <div className="space-y-6" aria-hidden="true">
                  <div className="skeleton h-[400px]" />
                  <div className="skeleton h-[260px]" />
                </div>
              )
            )}

            <div id="mood" className="scroll-mt-24">
              <MoodCheckIn onSaved={refreshMood} />
            </div>
          </aside>

          <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
            {summary ? (
              <>
                <Card className="@container">
                  <CardHeader
                    title="Rekomendasi teratas"
                    action={
                      <Link href="/rekomendasi" className={TEXT_LINK}>
                        Lihat semua
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    }
                  />

                  {topRec ? (
                    <div className="grid items-start gap-5 @xl:grid-cols-[200px_minmax(0,1fr)]">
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
                        heightClass="h-40 @xl:h-56"
                      />

                      <div className="min-w-0 space-y-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center rounded-full bg-ink-900 px-2 py-0.5 font-mono text-[11px] text-white">
                            #{topRec.rank} pilihan terbaik
                          </span>
                          <MedicalSafeBadge safe={topRec.medical_safe} compact />
                          {topRec.is_estimate && <EstimateBadge compact />}
                          <DataSourceBadge source={topRec.data_source} compact />
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              topRec.is_open_now
                                ? "bg-ink-50 text-ink-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                topRec.is_open_now ? "bg-brand" : "bg-red-500"
                              }`}
                              aria-hidden="true"
                            />
                            {topRec.is_open_now ? "Buka sekarang" : "Sedang tutup"}
                          </span>
                        </div>

                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="text-[17px] font-medium leading-snug tracking-[-0.01em] text-ink-950 break-words">
                              {topRec.is_estimate
                                ? topRec.vendor_name
                                : topRec.menu_name}
                            </h3>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-500">
                              {!topRec.is_estimate && (
                                <>
                                  <span className="text-ink-700">
                                    {topRec.vendor_name}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                </>
                              )}
                              {topRec.category && (
                                <>
                                  <span>{topRec.category}</span>
                                  <span aria-hidden="true">·</span>
                                </>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <Footprints
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                {formatDistance(topRec.distance_m)} (~
                                {topRec.walk_minutes} mnt jalan)
                              </span>
                              {topRec.rating !== null && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <PlaceRatingBadge
                                    rating={topRec.rating}
                                    reviewsCount={topRec.reviews_count}
                                  />
                                </>
                              )}
                              {topRec.price_range && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{topRec.price_range}</span>
                                </>
                              )}
                            </p>
                            {topRec.is_estimate &&
                              topRec.menu_name.trim().toLowerCase() !==
                                topRec.vendor_name.trim().toLowerCase() && (
                                <p className="mt-1 text-[13px] text-ink-500">
                                  Perkiraan porsi: {topRec.menu_name}
                                </p>
                              )}
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="num font-mono text-lg text-ink-950">
                              {formatRupiah(topRec.price_idr)}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-ink-500">
                              sisa {formatRupiah(topRec.budget_left_idr)}
                            </p>
                          </div>
                        </div>

                        {topRec.reason && (
                          <p className="border-l-2 border-brand-soft pl-3 text-sm leading-relaxed text-ink-700">
                            {topRec.reason}
                          </p>
                        )}

                        <dl className="grid grid-cols-4 divide-x divide-ink-100 border-y border-ink-100 py-2.5">
                          {(
                            [
                              ["Kalori", `${fmt(topRec.nutrition.calories)} kkal`],
                              ["Protein", `${topRec.nutrition.protein_g.toFixed(1)} g`],
                              ["Karbo", `${topRec.nutrition.carbs_g.toFixed(1)} g`],
                              ["Lemak", `${topRec.nutrition.fat_g.toFixed(1)} g`],
                            ] as const
                          ).map(([label, value]) => (
                            <div key={label} className="min-w-0 px-2 first:pl-0">
                              <dt className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-500">
                                {label}
                              </dt>
                              <dd className="num mt-0.5 truncate text-[13px] text-ink-950">
                                {value}
                              </dd>
                            </div>
                          ))}
                        </dl>

                        {topRec.tags.length > 0 && (
                          <ul className="flex flex-wrap gap-1.5" aria-label="Tag menu">
                            {topRec.tags.map((tag) => (
                              <li
                                key={tag}
                                className="rounded-full bg-ink-50 px-2.5 py-0.5 text-[11px] text-ink-700"
                              >
                                {tag}
                              </li>
                            ))}
                          </ul>
                        )}

                        <MedicalWarningsList warnings={topRec.medical_warnings} />

                        <div className="flex flex-wrap gap-2">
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
                            className={BTN_SECONDARY}
                          >
                            <Plus className="h-4 w-4 text-brand" aria-hidden="true" />
                            Catat makan
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailMenuId(topRec.menu_id)}
                            className={BTN_SECONDARY}
                          >
                            Detail bahan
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
                            className={BTN_SECONDARY}
                          >
                            Google Maps
                            <ExternalLink
                              className="h-3.5 w-3.5 text-ink-500"
                              aria-hidden="true"
                            />
                          </a>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-ink-100 pt-4">
                      <p className="text-sm text-ink-700">
                        Belum ada rekomendasi otomatis di sekitarmu. Cari
                        manual sesuai budget, atau pindah ke Area Demo
                        (Semarang).
                      </p>
                      <Link
                        href="/rekomendasi"
                        className={`${BTN_SECONDARY} mt-3`}
                      >
                        <Search className="h-4 w-4 text-ink-500" aria-hidden="true" />
                        Cari rekomendasi
                      </Link>
                    </div>
                  )}
                </Card>

                {summary.tip && (
                  <Card>
                    <CardHeader
                      eyebrow={
                        CATEGORY_LABELS[summary.tip.category] ||
                        summary.tip.category
                      }
                      title="Tips gizi hari ini"
                      action={
                        <button
                          type="button"
                          disabled={bookmarking}
                          onClick={toggleTipBookmark}
                          aria-pressed={summary.tip.bookmarked}
                          aria-label={
                            summary.tip.bookmarked
                              ? "Hapus dari tersimpan"
                              : "Simpan tips"
                          }
                          title={
                            summary.tip.bookmarked
                              ? "Hapus dari tersimpan"
                              : "Simpan tips"
                          }
                          className={`press inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer disabled:opacity-60 ${FOCUS} ${
                            summary.tip.bookmarked
                              ? "border-brand bg-brand-soft text-brand"
                              : "border-ink-200 bg-surface text-ink-500 hover:bg-ink-50"
                          }`}
                        >
                          <Bookmark
                            className="h-4 w-4"
                            fill={summary.tip.bookmarked ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                        </button>
                      }
                    />
                    <h3 className="text-[15px] font-medium leading-snug text-ink-950">
                      {summary.tip.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-700">
                      {summary.tip.body_md}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-3">
                      <p className="font-mono text-[11px] text-ink-500">
                        Baca {summary.tip.read_seconds} detik
                      </p>
                      <Link href="/edukasi" className={TEXT_LINK}>
                        Jelajahi semua tips
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </Card>
                )}

                <MedicalDisclaimer />
              </>
            ) : (
              loading && <div className="skeleton h-72" aria-hidden="true" />
            )}
          </div>
        </div>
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
