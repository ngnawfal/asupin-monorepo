"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  CalendarClock,
  Camera,
  Compass,
  Egg,
  ExternalLink,
  Flame,
  Footprints,
  Plus,
  RefreshCw,
  Route as RouteIcon,
  Search,
  SlidersHorizontal,
  Smile,
  UtensilsCrossed,
  Wallet,
  Zap,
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
  Segmented,
  StatCard,
} from "@/components/ds";
import { FirstRunTour, StartChecklist } from "@/components/guide/FirstRun";
import {
  DataSourceBadge,
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  PlaceRatingBadge,
} from "@/components/ui/MedicalBadge";
import { MealTimeline } from "@/components/ui/MealTimeline";
import { MoodCheckIn } from "@/components/ui/MoodCheckIn";
import { MOOD_LABELS, type MoodLevel } from "@/components/ui/MoodFace";
import { PickForMe } from "@/components/ui/PickForMe";
import { PlaceImage } from "@/components/ui/PlaceImage";
import { PlateChart } from "@/components/ui/PlateChart";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { MenuDetailModal } from "@/components/ui/MenuDetailModal";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABELS, formatDistance, formatRupiah, getMapsUrl } from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";

const QUICK_BUDGETS = [10000, 15000, 20000, 30000];

type DetailTab = "gizi" | "budget" | "gerak";

const QUICK_ACTIONS = [
  {
    href: "/scan-makanan",
    label: "Scan Foto",
    sub: "Foto piring",
    icon: Camera,
    iconBg: "bg-lime text-forest",
  },
  {
    href: "/tracker",
    label: "Catat Makan",
    sub: "Manual / teks",
    icon: UtensilsCrossed,
    iconBg: "bg-brand-soft text-brand-deep",
  },
  {
    href: "/lokamakan",
    label: "Cari Warung",
    sub: "Maps & Grab",
    icon: Compass,
    iconBg: "bg-teal-soft text-teal-deep",
  },
  {
    href: "/aktivitas",
    label: "Rekam Lari",
    sub: "GPS & rute",
    icon: Footprints,
    iconBg: "bg-telang-soft text-forest",
  },
] as const;

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";
const TEXT_LINK = `inline-flex items-center gap-1 rounded-full font-medium text-brand hover:text-brand-deep ${FOCUS}`;
const OPEN_LINK = `press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 ${FOCUS}`;

const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

export default function DashboardPage() {
  const router = useRouter();
  const { location, isAuthenticated, authReady, toast, user } = useApp();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [settled, setSettled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickBudget, setQuickBudget] = useState("15000");
  const [bookmarking, setBookmarking] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>("gizi");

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
    if (!authReady || !isAuthenticated) return;
    let cancelled = false;
    api
      .getDashboardSummary(location.lat, location.lng)
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.code === "PROFILE_REQUIRED") {
          router.replace("/onboarding");
          return;
        }
        setError(
          err instanceof ApiError ? err.message : "Gagal memuat ringkasan beranda."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setSettled(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, isAuthenticated, location.lat, location.lng, router]);

  const refreshMood = useCallback(() => {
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
  const burnedToday = summary?.activity_today?.calories_burned ?? 0;
  const surplusKcal =
    summary?.exercise_recommendation?.calorie_surplus_kcal ?? 0;
  const name = summary?.name || user?.name;

  const quickSearch = (
    <form onSubmit={handleQuickSearch} className="space-y-3">
      <div className="flex flex-col gap-2.5 @2xl:flex-row @2xl:items-center @2xl:gap-4">
        <label htmlFor="quick-budget" className="shrink-0 text-[13px] font-medium text-white/85">
          Atau cari sesuai budget
        </label>
        <div className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-white/10 pl-4 pr-1 ring-1 ring-inset ring-white/20 backdrop-blur-md transition-shadow focus-within:ring-2 focus-within:ring-lime">
          <span className="text-[13px] text-white/70" aria-hidden="true">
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
      <span className="text-[16px] tracking-[-0.01em] text-ink-700">Belum</span>
    ) : (
      <span className="text-[18px] tracking-[-0.02em]">{MOOD_LABELS[todayMood]}</span>
    );

  return (
    <AppShell
      title={`Halo${name ? `, ${name}` : ""}`}
      subtitle="Mau makan, catat, atau gerak apa hari ini?"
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

        {/* 1. Quick Actions — instant 1-tap access to the 4 daily tasks */}
        <nav aria-label="Aksi cepat" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3.5">
          {QUICK_ACTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`press card-raise group flex items-center gap-3 rounded-2xl bg-surface p-3 transition hover:-translate-y-0.5 hover:shadow-float motion-reduce:hover:translate-y-0 sm:p-3.5 ${FOCUS}`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${item.iconBg}`}
                  aria-hidden="true"
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={2} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-ink-950 sm:text-sm">
                    {item.label}
                  </span>
                  <span className="block truncate text-[11px] text-ink-500">
                    {item.sub}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>

        {error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-3xl bg-coral-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:pl-5"
          >
            <p className="text-sm text-ink-900">{error}</p>
            <button
              type="button"
              onClick={fetchSummary}
              className={buttonClass("secondary", "sm", "self-start sm:self-auto")}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Coba lagi
            </button>
          </div>
        )}

        {/* 2. Today's 4 Core Numbers */}
        {summary ? (
          <div data-tour="stats" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard
              icon={Flame}
              tint="lime"
              label={burnedToday > 0 ? "Net kalori" : "Kalori"}
              value={fmt(
                burnedToday > 0
                  ? (summary.net_calories ?? summary.consumed.calories)
                  : summary.consumed.calories
              )}
              unit="kkal"
              context={
                burnedToday > 0
                  ? `dari ${fmt(summary.targets.calories)} · −${fmt(burnedToday)} gerak`
                  : `dari ${fmt(summary.targets.calories)} kkal`
              }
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
            <div data-tour="stats" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-hidden="true">
              {QUICK_BUDGETS.map((k) => (
                <div key={k} className="skeleton h-[96px] !rounded-3xl" />
              ))}
            </div>
          )
        )}

        {loading && !summary && (
          <p role="status" className="sr-only">
            Memuat ringkasan harian...
          </p>
        )}

        {/* Contextual Surplus Exercise Strip — only shown when calories are over target */}
        {surplusKcal > 0 && (
          <div className="card-raise flex flex-col justify-between gap-3 rounded-3xl bg-mint-soft px-5 py-4 ring-1 ring-brand/25 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-lime">
                <Zap className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-950">
                  Surplus +{fmt(surplusKcal)} kkal hari ini
                </p>
                <p className="text-[13px] text-ink-600">
                  Yuk seimbangkan dengan jalan cepat atau jogging santai yang ramah kondisimu.
                </p>
              </div>
            </div>
            <ButtonLink href="/aktivitas" size="sm" className="shrink-0 self-start sm:self-auto">
              <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
              Lihat saran lari
            </ButtonLink>
          </div>
        )}

        {/* 3. Balanced 2-Column Main Area — zero redundant stacked cards */}
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
          <div className="min-w-0 space-y-5">
            <PickForMe onLogged={fetchSummary} footer={quickSearch} />

            {/* Compact Top Pick Nearby — complements PickForMe without competing as a second giant hero */}
            {summary && topRec && (
              <Card tight>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                      Terdekat &amp; pas budget sekarang
                    </p>
                  </div>
                  <Link
                    href="/lokamakan"
                    className={`${TEXT_LINK} py-1 -my-1 text-[12px]`}
                  >
                    Lihat semua warung
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
                  <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-2xl hatch sm:h-24 sm:w-28">
                    {topRec.photo_url ? (
                      <PlaceImage
                        src={topRec.photo_url}
                        alt={topRec.vendor_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-ink-400">
                        <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <MedicalSafeBadge safe={topRec.is_estimate ? null : topRec.medical_safe} compact />
                      {topRec.is_estimate && <EstimateBadge compact />}
                      <DataSourceBadge source={topRec.data_source} compact />
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="min-w-0 truncate text-[16px] font-semibold text-ink-950">
                        {topRec.is_estimate ? topRec.vendor_name : topRec.menu_name}
                      </h2>
                      <p className="num shrink-0 text-[17px] font-semibold text-ink-950">
                        {formatRupiah(topRec.price_idr)}
                      </p>
                    </div>

                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink-500">
                      {!topRec.is_estimate && (
                        <span className="font-medium text-ink-700">{topRec.vendor_name}</span>
                      )}
                      <span>{formatDistance(topRec.distance_m)} (~{topRec.walk_minutes} mnt)</span>
                      <span aria-hidden="true">·</span>
                      <span className="num">{fmt(topRec.nutrition.calories)} kkal · {topRec.nutrition.protein_g.toFixed(0)}g P</span>
                      {topRec.rating !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <PlaceRatingBadge rating={topRec.rating} reviewsCount={topRec.reviews_count} />
                        </>
                      )}
                    </p>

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
                        className={buttonClass("primary", "sm")}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Catat
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailMenuId(topRec.menu_id)}
                        className={buttonClass("secondary", "sm")}
                      >
                        Detail
                      </button>
                      <a
                        href={getMapsUrl(topRec.lat, topRec.lng, topRec.vendor_name, topRec.maps_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClass("secondary", "sm")}
                      >
                        Maps
                        <ExternalLink className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              </Card>
            )}

            <MealTimeline refreshKey={summary?.consumed.entries} />

            {summary && <MedicalDisclaimer />}
          </div>

          {/* Right Panel: 1 Tabbed Detail Card (Gizi | Budget | Gerak) + Mood + Tips */}
          <aside
            aria-label="Ringkasan detail hari ini"
            className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 md:items-start xl:grid-cols-1"
          >
            {summary ? (
              <Card>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <Segmented
                    value={detailTab}
                    onChange={setDetailTab}
                    label="Detail ringkasan harian"
                    size="sm"
                    options={[
                      { value: "gizi", label: "Gizi" },
                      { value: "budget", label: "Budget" },
                      { value: "gerak", label: "Gerak" },
                    ]}
                  />
                  <Link
                    href={
                      detailTab === "gizi"
                        ? "/tracker"
                        : detailTab === "budget"
                          ? "/tanggal-tua"
                          : "/aktivitas"
                    }
                    aria-label={
                      detailTab === "gizi"
                        ? "Buka detail gizi di catatan makan"
                        : detailTab === "budget"
                          ? "Buka Mode Tanggal Tua"
                          : "Buka Aktivitas dan Lari"
                    }
                    className={OPEN_LINK}
                  >
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                {detailTab === "gizi" && (
                  <div className="anim-rise">
                    <p className="mb-4 text-[13px] text-ink-500">
                      {summary.consumed.entries} catatan makan hari ini
                    </p>
                    <PlateChart
                      carbs={{ value: summary.consumed.carbs_g, target: summary.targets.carbs_g }}
                      protein={{ value: summary.consumed.protein_g, target: summary.targets.protein_g }}
                      fat={{ value: summary.consumed.fat_g, target: summary.targets.fat_g }}
                      kcal={{ value: summary.consumed.calories, target: summary.targets.calories }}
                    />
                  </div>
                )}

                {detailTab === "budget" && (
                  <div className="anim-rise">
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
                          ["Terpakai hari ini", summary.budget.spent_today_idr],
                          ["Sisa minggu ini", summary.budget.remaining_week_idr],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label} className="flex items-center justify-between gap-3 py-2.5">
                          <dt className="text-ink-600">{label}</dt>
                          <dd
                            className={`num font-medium text-ink-950 ${
                              value < 0 ? "rounded-full bg-coral-soft px-2.5 py-0.5 text-coral-deep" : ""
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
                  </div>
                )}

                {detailTab === "gerak" && (
                  <div className="anim-rise space-y-4">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl bg-brand-soft/60 px-3.5 py-3">
                        <p className="text-[11px] font-medium text-ink-700">Terbakar hari ini</p>
                        <p className="num mt-0.5 text-lg font-semibold text-forest">
                          {fmt(burnedToday)}{" "}
                          <span className="text-xs font-normal text-ink-700">kkal</span>
                        </p>
                      </div>
                      <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
                        <p className="text-[11px] font-medium text-ink-600">Net kalori</p>
                        <p className="num mt-0.5 text-lg font-semibold text-ink-950">
                          {fmt(summary.net_calories ?? summary.consumed.calories)}{" "}
                          <span className="text-xs font-normal text-ink-500">
                            / {fmt(summary.targets.calories)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <p className="text-[13px] leading-relaxed text-ink-600">
                      {summary.exercise_recommendation?.summary ||
                        "Rekam lari GPS ala Strava atau buat rute sendiri untuk bantu jaga keseimbangan energi."}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <ButtonLink href="/aktivitas" size="sm">
                        <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                        Rekam lari GPS
                      </ButtonLink>
                      <Link href="/aktivitas" className={buttonClass("secondary", "sm", "px-3")}>
                        <RouteIcon className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                        Buat rute
                      </Link>
                    </div>
                  </div>
                )}
              </Card>
            ) : (
              loading && <div className="skeleton h-[380px] !rounded-3xl" aria-hidden="true" />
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
                <h3 className="text-[15px] font-semibold leading-snug text-ink-950">
                  {summary.tip.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-600">
                  {summary.tip.body_md}
                </p>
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
