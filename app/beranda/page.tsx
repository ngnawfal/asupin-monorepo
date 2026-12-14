"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  CalendarClock,
  Egg,
  ExternalLink,
  Flame,
  Footprints,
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
  buttonClass,
  ButtonLink,
  Card,
  CardHeader,
  Gauge,
  IconButton,
  ProgressBar,
  StatCard,
} from "@/components/ds";
import { FirstRunTour, StartChecklist } from "@/components/guide/FirstRun";
import {
  DataSourceBadge,
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
  PlaceRatingBadge,
} from "@/components/ui/MedicalBadge";
import { MealTimeline } from "@/components/ui/MealTimeline";
import { MoodCheckIn } from "@/components/ui/MoodCheckIn";
import { MOOD_LABELS, type MoodLevel } from "@/components/ui/MoodFace";
import { PickForMe } from "@/components/ui/PickForMe";
import { PlaceCoverCard } from "@/components/ui/PlaceImage";
import { PlateChart } from "@/components/ui/PlateChart";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { MenuDetailModal } from "@/components/ui/MenuDetailModal";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABELS, formatDistance, formatRupiah, getMapsUrl } from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";

const QUICK_BUDGETS = [10000, 15000, 20000, 30000];

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";
const TEXT_LINK = `inline-flex items-center gap-1 rounded-full font-medium text-brand hover:text-brand-deep ${FOCUS}`;
/** Round 40 px "open" link in a card header (the IconButton look, as a link). */
const OPEN_LINK = `press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 ${FOCUS}`;

const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

export default function DashboardPage() {
  const router = useRouter();
  const { location, isAuthenticated, authReady, toast, user } = useApp();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  // true once the first summary request has finished (success or failure).
  const [settled, setSettled] = useState(false);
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
      setSettled(true);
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
  const overToday = (summary?.budget.remaining_today_idr ?? 0) < 0;
  const name = summary?.name || user?.name;

  const quickSearch = (
    <form onSubmit={handleQuickSearch} className="space-y-3">
      <div className="flex flex-col gap-2.5 @2xl:flex-row @2xl:items-center @2xl:gap-4">
        <label htmlFor="quick-budget" className="shrink-0 text-[13px] font-medium text-white/80">
          Atau cari sesuai budget
        </label>
        <div className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-white/10 pl-4 pr-1 ring-1 ring-inset ring-white/20 backdrop-blur-md transition-shadow focus-within:ring-2 focus-within:ring-lime">
          <span className="text-[13px] text-white/60" aria-hidden="true">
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
            className="num min-w-0 flex-1 bg-transparent px-2 text-[15px] text-white placeholder:text-white/40 focus:outline-none"
            placeholder="15000"
          />
          <button
            type="submit"
            className="press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-forest transition-colors hover:bg-mint cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Cari
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {QUICK_BUDGETS.map((val) => {
          const active = Number(quickBudget) === val;
          return (
            <button
              key={val}
              type="button"
              aria-pressed={active}
              onClick={() => setQuickBudget(String(val))}
              className={`press num h-10 rounded-full px-3.5 text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime ${
                active
                  ? "bg-lime text-forest"
                  : "bg-white/10 text-white/90 ring-1 ring-inset ring-white/20 hover:bg-white/20"
              }`}
            >
              {formatRupiah(val)}
            </button>
          );
        })}
        <span id="quick-budget-range" className="num ml-auto text-[11px] text-white/75">
          Rp3.000–Rp500.000
        </span>
      </div>
    </form>
  );

  const moodValue =
    todayMood === undefined ? (
      <span className="text-ink-400">–</span>
    ) : todayMood === null ? (
      <span className="text-[17px] tracking-[-0.01em] text-ink-600">Belum check-in</span>
    ) : (
      <span className="text-[19px] tracking-[-0.02em]">{MOOD_LABELS[todayMood]}</span>
    );

  return (
    <AppShell
      title={`Halo${name ? `, ${name}` : ""}`}
      subtitle="Ini ringkasan makan dan budgetmu hari ini."
      action={
        <ButtonLink href="/tracker">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Catat makan
        </ButtonLink>
      }
    >
      <div className="space-y-5">
        {settled && (summary || !error) && (
          <StartChecklist summary={summary} moodCheckedIn={typeof todayMood === "number"} />
        )}

        {error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-3xl bg-coral-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:pl-5"
          >
            <p className="text-sm text-ink-900">{error}</p>
            <button type="button" onClick={fetchSummary} className={buttonClass("secondary", "sm", "self-start sm:self-auto")}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Coba lagi
            </button>
          </div>
        )}

        {summary ? (
          <div data-tour="stats" className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            <StatCard
              icon={Flame}
              tint="lime"
              label="Kalori"
              value={fmt(summary.consumed.calories)}
              unit="kkal"
              context={`dari ${fmt(summary.targets.calories)} kkal`}
              className="anim-rise min-w-0"
              style={{ "--d": "0ms" } as React.CSSProperties}
            />
            <StatCard
              icon={Egg}
              tint="teal"
              label="Protein"
              value={fmt(summary.consumed.protein_g)}
              unit="g"
              context={`dari ${fmt(summary.targets.protein_g)} g`}
              className="anim-rise min-w-0"
              style={{ "--d": "60ms" } as React.CSSProperties}
            />
            <StatCard
              icon={Wallet}
              tint="mint"
              label="Sisa budget"
              value={formatRupiah(summary.budget.remaining_today_idr)}
              trend={overToday ? { text: "lewat", good: false } : undefined}
              context={
                overToday
                  ? "Melewati budget harian"
                  : `dari ${formatRupiah(summary.budget.daily_budget_idr)}`
              }
              className="anim-rise min-w-0"
              style={{ "--d": "120ms" } as React.CSSProperties}
            />
            <StatCard
              icon={Smile}
              tint="sky"
              label="Mood"
              value={moodValue}
              context={
                todayMood === null ? (
                  <a
                    href="#mood"
                    className={`inline-flex items-center gap-1 rounded-full py-1 -my-1 font-semibold text-brand-deep underline-offset-2 hover:underline ${FOCUS}`}
                  >
                    Check-in sekarang
                  </a>
                ) : todayMood ? (
                  "Tercatat hari ini"
                ) : undefined
              }
              className="anim-rise min-w-0"
              style={{ "--d": "180ms" } as React.CSSProperties}
            />
          </div>
        ) : (
          loading && (
            <div data-tour="stats" className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4" aria-hidden="true">
              {QUICK_BUDGETS.map((k) => (
                <div key={k} className="skeleton h-[84px] !rounded-3xl" />
              ))}
            </div>
          )
        )}

        {loading && !summary && (
          <p role="status" className="sr-only">
            Memuat ringkasan harian...
          </p>
        )}

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-5">
            <PickForMe onLogged={fetchSummary} footer={quickSearch} />

            <MealTimeline refreshKey={summary?.consumed.entries} />

            {summary ? (
              <Card className="@container">
                <CardHeader
                  title="Rekomendasi teratas"
                  description="Pilihan terbaik di sekitarmu saat ini."
                  action={
                    <Link href="/rekomendasi" aria-label="Lihat semua rekomendasi" title="Lihat semua rekomendasi" className={OPEN_LINK}>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  }
                />

                {topRec ? (
                  <div className="grid items-start gap-5 @xl:grid-cols-[220px_minmax(0,1fr)]">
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
                      heightClass="h-44 @xl:h-60"
                    />

                    <div className="min-w-0 space-y-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full bg-forest px-2.5 py-0.5 text-[11px] font-medium text-white">
                          #{topRec.rank} pilihan terbaik
                        </span>
                        <MedicalSafeBadge safe={topRec.is_estimate ? null : topRec.medical_safe} compact />
                        {topRec.is_estimate && <EstimateBadge compact />}
                        <DataSourceBadge source={topRec.data_source} compact />
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-ink-900 ${
                            topRec.is_open_now ? "bg-brand-soft" : "bg-coral-soft"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${topRec.is_open_now ? "bg-brand" : "bg-coral"}`}
                            aria-hidden="true"
                          />
                          {topRec.is_open_now ? "Buka sekarang" : "Sedang tutup"}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2 @sm:flex-row @sm:items-start @sm:justify-between @sm:gap-4">
                        <div className="min-w-0">
                          <h3 className="text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink-950 break-words">
                            {topRec.is_estimate ? topRec.vendor_name : topRec.menu_name}
                          </h3>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-500">
                            {!topRec.is_estimate && (
                              <>
                                <span className="text-ink-700">{topRec.vendor_name}</span>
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
                              <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                              {formatDistance(topRec.distance_m)} (~{topRec.walk_minutes} mnt jalan)
                            </span>
                            {topRec.rating !== null && (
                              <>
                                <span aria-hidden="true">·</span>
                                <PlaceRatingBadge rating={topRec.rating} reviewsCount={topRec.reviews_count} />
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
                            topRec.menu_name.trim().toLowerCase() !== topRec.vendor_name.trim().toLowerCase() && (
                              <p className="mt-1 text-[13px] text-ink-500">Perkiraan porsi: {topRec.menu_name}</p>
                            )}
                        </div>

                        <div className="shrink-0 @sm:text-right">
                          <p className="num text-[22px] font-medium leading-tight tracking-[-0.03em] text-ink-950 @sm:text-[24px]">
                            {formatRupiah(topRec.price_idr)}
                          </p>
                          <p className="num mt-0.5 text-[12px] text-ink-500">
                            sisa {formatRupiah(topRec.budget_left_idr)}
                          </p>
                        </div>
                      </div>

                      {topRec.reason && (
                        <p className="rounded-2xl bg-mint-soft px-4 py-3 text-sm leading-relaxed text-ink-700">
                          {topRec.reason}
                        </p>
                      )}

                      <dl className="grid grid-cols-2 gap-2 @md:grid-cols-4">
                        {(
                          [
                            ["Kalori", fmt(topRec.nutrition.calories), "kkal"],
                            ["Protein", topRec.nutrition.protein_g.toFixed(1), "g"],
                            ["Karbo", topRec.nutrition.carbs_g.toFixed(1), "g"],
                            ["Lemak", topRec.nutrition.fat_g.toFixed(1), "g"],
                          ] as const
                        ).map(([label, value, unit]) => (
                          <div key={label} className="min-w-0 rounded-2xl bg-ink-50 px-3 py-2.5">
                            <dt className="text-[11px] font-medium text-ink-500">{label}</dt>
                            <dd className="num mt-0.5 truncate text-[15px] font-medium text-ink-950">
                              {value} <span className="text-[12px] font-normal text-ink-500">{unit}</span>
                            </dd>
                          </div>
                        ))}
                      </dl>

                      {topRec.tags.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5" aria-label="Tag menu">
                          {topRec.tags.map((tag) => (
                            <li key={tag} className="rounded-full bg-ink-50 px-2.5 py-1 text-[12px] text-ink-700">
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
                          className={buttonClass("primary", "sm")}
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Catat makan
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailMenuId(topRec.menu_id)}
                          className={buttonClass("secondary", "sm")}
                        >
                          Detail bahan
                        </button>
                        <a
                          href={getMapsUrl(topRec.lat, topRec.lng, topRec.vendor_name, topRec.maps_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonClass("secondary", "sm")}
                        >
                          Google Maps
                          <ExternalLink className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="hatch h-24 rounded-2xl" aria-hidden="true" />
                    <p className="text-sm leading-relaxed text-ink-600">
                      Belum ada rekomendasi otomatis di sekitarmu. Cari manual sesuai budget, atau pindah ke
                      Area Demo (Semarang).
                    </p>
                    <ButtonLink href="/rekomendasi" size="sm">
                      <Search className="h-4 w-4" aria-hidden="true" />
                      Cari rekomendasi
                    </ButtonLink>
                  </div>
                )}
              </Card>
            ) : (
              loading && <div className="skeleton h-72 !rounded-3xl" aria-hidden="true" />
            )}

            {summary && <MedicalDisclaimer />}
          </div>

          <aside
            aria-label="Ringkasan hari ini"
            className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 md:items-start xl:grid-cols-1"
          >
            {summary ? (
              <>
                <Card>
                  <CardHeader
                    title="Asupan hari ini"
                    description={`${summary.consumed.entries} catatan makan hari ini`}
                    action={
                      <Link
                        href="/tracker"
                        aria-label="Buka detail asupan di catatan makan"
                        title="Buka detail asupan di catatan makan"
                        className={OPEN_LINK}
                      >
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    }
                  />
                  <PlateChart
                    carbs={{ value: summary.consumed.carbs_g, target: summary.targets.carbs_g }}
                    protein={{ value: summary.consumed.protein_g, target: summary.targets.protein_g }}
                    fat={{ value: summary.consumed.fat_g, target: summary.targets.fat_g }}
                    kcal={{ value: summary.consumed.calories, target: summary.targets.calories }}
                  />
                </Card>

                <Card>
                  <CardHeader
                    eyebrow={
                      summary.exercise_recommendation?.calorie_surplus_kcal &&
                      summary.exercise_recommendation.calorie_surplus_kcal > 0
                        ? `Surplus +${summary.exercise_recommendation.calorie_surplus_kcal} kkal`
                        : "Aktivitas & Lari"
                    }
                    title="Kalori terbakar & gerak"
                    description={
                      summary.activity_today && summary.activity_today.sessions > 0
                        ? `${summary.activity_today.sessions} sesi • ${summary.activity_today.distance_km} km hari ini`
                        : "Rekam lari GPS ala Strava & seimbangkan gizi."
                    }
                    action={
                      <Link
                        href="/aktivitas"
                        aria-label="Buka Aktivitas dan Lari"
                        title="Buka Aktivitas & Lari"
                        className={OPEN_LINK}
                      >
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    }
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-brand-soft/60 px-3.5 py-2.5">
                      <p className="text-[11px] font-medium text-ink-600">Terbakar hari ini</p>
                      <p className="num mt-0.5 text-lg font-semibold text-forest">
                        {fmt(summary.activity_today?.calories_burned ?? 0)}{" "}
                        <span className="text-xs font-normal text-ink-600">kkal</span>
                      </p>
                    </div>
                    <div className="rounded-2xl bg-ink-50 px-3.5 py-2.5">
                      <p className="text-[11px] font-medium text-ink-600">Net kalori</p>
                      <p className="num mt-0.5 text-lg font-semibold text-ink-950">
                        {fmt(summary.net_calories ?? summary.consumed.calories)}{" "}
                        <span className="text-xs font-normal text-ink-500">
                          / {fmt(summary.targets.calories)}
                        </span>
                      </p>
                    </div>
                  </div>
                  {summary.exercise_recommendation && (
                    <p className="mt-3 text-xs leading-relaxed text-ink-600">
                      {summary.exercise_recommendation.summary}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <ButtonLink href="/aktivitas" size="sm">
                      <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                      {summary.exercise_recommendation?.calorie_surplus_kcal &&
                      summary.exercise_recommendation.calorie_surplus_kcal > 0
                        ? "Yuk Rekam Lari"
                        : "Buka Rekam Lari"}
                    </ButtonLink>
                  </div>
                </Card>

                <Card>
                  <CardHeader title="Budget hari ini" description="Uang makan yang sudah terpakai hari ini." />
                  <Gauge
                    value={summary.budget.spent_today_idr}
                    max={summary.budget.daily_budget_idr}
                    tone={overToday ? "coral" : "daun"}
                    center={formatRupiah(summary.budget.spent_today_idr)}
                    sub={overToday ? "melewati budget harian" : "terpakai hari ini"}
                    label={`Terpakai ${formatRupiah(summary.budget.spent_today_idr)} dari budget harian ${formatRupiah(summary.budget.daily_budget_idr)}`}
                  />
                  <dl className="mt-5 divide-y divide-ink-100 border-y border-ink-100 text-sm">
                    {(
                      [
                        ["Budget harian", summary.budget.daily_budget_idr],
                        ["Terpakai", summary.budget.spent_today_idr],
                        ["Sisa minggu ini", summary.budget.remaining_week_idr],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-ink-600">{label}</dt>
                        <dd
                          className={`num font-medium text-ink-950 ${
                            value < 0 ? "rounded-full bg-coral-soft px-2.5 py-0.5" : ""
                          }`}
                        >
                          {formatRupiah(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <ProgressBar
                    className="mt-4"
                    value={summary.budget.spent_week_idr}
                    max={summary.budget.weekly_budget_idr}
                    tone={summary.budget.remaining_week_idr < 0 ? "coral" : "teal"}
                    label="Terpakai minggu ini"
                    valueLabel={`${formatRupiah(summary.budget.spent_week_idr)} / ${formatRupiah(summary.budget.weekly_budget_idr)}`}
                  />
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link href="/profil" className={buttonClass("secondary", "sm", "px-3")}>
                      <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
                      Ubah budget
                    </Link>
                    <Link href="/tanggal-tua" className={buttonClass("secondary", "sm", "px-3")}>
                      <CalendarClock className="h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
                      Mode Tanggal Tua
                    </Link>
                  </div>
                </Card>
              </>
            ) : (
              loading && (
                <div className="contents xl:block xl:space-y-5" aria-hidden="true">
                  <div className="skeleton h-[420px] !rounded-3xl" />
                  <div className="skeleton h-[380px] !rounded-3xl" />
                </div>
              )
            )}

            <div id="mood" data-tour="mood" className="scroll-mt-24">
              <MoodCheckIn onSaved={refreshMood} />
            </div>

            {summary?.tip && (
              <Card>
                <CardHeader
                  eyebrow={CATEGORY_LABELS[summary.tip.category] || summary.tip.category}
                  title="Tips gizi hari ini"
                  action={
                    <IconButton
                      label={summary.tip.bookmarked ? "Hapus dari tersimpan" : "Simpan tips"}
                      active={summary.tip.bookmarked}
                      aria-pressed={summary.tip.bookmarked}
                      disabled={bookmarking}
                      onClick={toggleTipBookmark}
                      className="disabled:opacity-60"
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={summary.tip.bookmarked ? "currentColor" : "none"}
                        aria-hidden="true"
                      />
                    </IconButton>
                  }
                />
                <h3 className="text-[15px] font-semibold leading-snug text-ink-950">{summary.tip.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{summary.tip.body_md}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
                  <p className="text-[12px] text-ink-500">Baca {summary.tip.read_seconds} detik</p>
                  <Link href="/edukasi" className={`${TEXT_LINK} py-1.5 -my-1.5 text-[13px]`}>
                    Semua tips
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            )}
          </aside>
        </div>
      </div>

      <FirstRunTour />
      <LogMenuModal menu={logMenu} onClose={() => setLogMenu(null)} onLogged={fetchSummary} />
      <MenuDetailModal
        menuId={detailMenuId}
        onClose={() => setDetailMenuId(null)}
        onSelectLog={(m) => setLogMenu(m)}
      />
    </AppShell>
  );
}
