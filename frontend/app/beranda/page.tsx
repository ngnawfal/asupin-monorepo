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
  Drumstick,
  Flame,
  Footprints,
  Plus,
  RefreshCw,
  Route as RouteIcon,
  Search,
  SlidersHorizontal,
  UtensilsCrossed,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import {
  buttonClass,
  ButtonLink,
  Card,
  Gauge,
  IconButton,
  ProgressBar,
  Segmented,
} from "@/components/ds";
import { FirstRunTour, StartChecklist } from "@/components/guide/FirstRun";
import { MedicalDisclaimer } from "@/components/ui/MedicalBadge";
import { MealTimeline } from "@/components/ui/MealTimeline";
import { MoodCheckIn } from "@/components/ui/MoodCheckIn";
import type { MoodLevel } from "@/components/ui/MoodFace";
import { PickForMe } from "@/components/ui/PickForMe";
import { PlateChart } from "@/components/ui/PlateChart";
import { RecentMeals } from "@/components/ui/RecentMeals";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";

const QUICK_BUDGETS = [10000, 15000, 20000, 30000];

type DetailTab = "gizi" | "budget" | "gerak" | "mood";

const QUICK_ACTIONS = [
  { href: "/tracker", label: "Catat makan", hint: "Tambah menu", icon: UtensilsCrossed },
  { href: "/scan-makanan", label: "Scan foto", hint: "Kenali gizi", icon: Camera },
  { href: "/lokamakan", label: "Cari warung", hint: "Di sekitarmu", icon: Compass },
  { href: "/aktivitas", label: "Rekam lari", hint: "Bakar kalori", icon: Footprints },
] as const;

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";
const OPEN_LINK = `press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 ${FOCUS}`;

const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

const KPI_TONE = {
  brand: "bg-brand-soft text-brand-deep",
  teal: "bg-teal-soft text-teal-deep",
  lime: "bg-lime-soft text-lime-deep",
  coral: "bg-coral-soft text-coral-deep",
} as const;

/** One headline number for today, in its own card so the three read as equals. */
function KpiCard({
  icon: Icon,
  tone,
  label,
  badge,
  value,
  unit,
  children,
  className = "",
}: {
  icon: LucideIcon;
  tone: keyof typeof KPI_TONE;
  label: string;
  badge?: React.ReactNode;
  value: React.ReactNode;
  unit?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card tight className={`flex min-w-0 flex-col gap-3 sm:p-5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${KPI_TONE[tone]}`}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <p className="truncate text-[13px] font-medium text-ink-600">{label}</p>
        </div>
        {badge}
      </div>
      <p className="num text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink-950 sm:text-[28px]">
        {value}
        {unit && <span className="ml-1 text-[13px] font-normal tracking-normal text-ink-500">{unit}</span>}
      </p>
      <div className="mt-auto">{children}</div>
    </Card>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { isAuthenticated, toast, user } = useApp();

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
  const [timelineVersion, setTimelineVersion] = useState(0);
  const [recentVersion, setRecentVersion] = useState(0);

  const fetchSummary = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboardSummary();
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
  }, [isAuthenticated, router]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    api
      .getDashboardSummary()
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
  }, [isAuthenticated, router]);

  const refreshMood = useCallback(() => {
    api.getMoods(1).then(
      (res) => setTodayMood((res.checkins[0]?.mood as MoodLevel) ?? null),
      () => setTodayMood(undefined)
    );
  }, []);

  useEffect(() => {
    if (isAuthenticated) refreshMood();
  }, [isAuthenticated, refreshMood]);

  const handlePickLogged = useCallback(() => {
    setTimelineVersion((v) => v + 1);
    setRecentVersion((v) => v + 1);
    void fetchSummary();
  }, [fetchSummary]);

  const handleRecentLogged = useCallback(() => {
    setTimelineVersion((v) => v + 1);
    void fetchSummary();
  }, [fetchSummary]);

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

  const overToday = (summary?.budget.remaining_today_idr ?? 0) < 0;
  const burnedToday = summary?.activity_today?.calories_burned ?? 0;
  const exerciseRec = summary?.exercise_recommendation;
  const surplusKcal = exerciseRec?.calorie_surplus_kcal ?? 0;
  const surplusCarbs = exerciseRec?.carbs_surplus_g ?? 0;
  const surplusFat = exerciseRec?.fat_surplus_g ?? 0;
  const hasNutritionSurplus =
    exerciseRec?.status === "surplus_calories" ||
    exerciseRec?.status === "surplus_macro";
  const name = summary?.name || user?.name;
  const netKcal = summary
    ? (summary.net_calories ?? summary.consumed.calories)
    : 0;

  const quickSearch = (
    <form
      onSubmit={handleQuickSearch}
      className="flex flex-col gap-2.5 @2xl:flex-row @2xl:items-center @2xl:gap-3"
    >
      <label htmlFor="quick-budget" className="sr-only">
        Cari menu sesuai budget
      </label>
      <div className="flex h-11 min-w-0 items-center rounded-full bg-white/10 pl-4 pr-1 ring-1 ring-inset ring-white/20 backdrop-blur-md transition-shadow focus-within:ring-2 focus-within:ring-lime @2xl:w-[300px] @2xl:shrink-0">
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
          className="num min-w-0 flex-1 bg-transparent px-2 text-sm text-white placeholder:text-white/40 focus:outline-none"
          placeholder="Budget"
        />
        <button
          type="submit"
          className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-forest transition-colors hover:bg-mint cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          Cari
        </button>
      </div>
      <span id="quick-budget-range" className="sr-only">
        Budget antara Rp3.000 dan Rp500.000
      </span>
      <div
        role="group"
        aria-label="Pilihan budget cepat"
        className="-mx-4 flex min-w-0 gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-5 sm:px-5 @2xl:mx-0 @2xl:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {QUICK_BUDGETS.map((val) => {
          const active = Number(quickBudget) === val;
          return (
            <button
              key={val}
              type="button"
              aria-pressed={active}
              onClick={() => setQuickBudget(String(val))}
              className={`press num h-9 shrink-0 rounded-full px-3 text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime ${
                active
                  ? "bg-lime text-forest"
                  : "bg-white/10 text-white/90 ring-1 ring-inset ring-white/20 hover:bg-white/20"
              }`}
            >
              {formatRupiah(val)}
            </button>
          );
        })}
      </div>
    </form>
  );

  return (
    <AppShell
      title={`Halo${name ? `, ${name}` : ""}`}
      hideActionOnMobile
      action={
        <ButtonLink href="/tracker">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Catat makan
        </ButtonLink>
      }
    >
      <div className="space-y-6">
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

        {/* 1. Today at a glance: three equal KPI cards */}
        {summary ? (
          <section data-tour="stats" aria-labelledby="today-title" className="flex flex-col gap-3">
            <h2 id="today-title" className="sr-only">
              Ringkasan hari ini
            </h2>
            {hasNutritionSurplus && (
              <Link
                href="/aktivitas"
                className={`inline-flex items-center gap-1.5 self-start rounded-full bg-coral-soft px-3 py-1 text-[12px] font-semibold text-coral-deep transition-colors hover:bg-coral/20 ${FOCUS}`}
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                {surplusKcal > 0
                  ? `Surplus +${fmt(surplusKcal)} kkal · Yuk lari`
                  : surplusCarbs >= 35
                    ? `Karbo +${fmt(surplusCarbs)} g · Yuk gerak`
                    : `Lemak +${fmt(surplusFat)} g · Yuk gerak`}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}

            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              <KpiCard
                className="col-span-2 lg:col-span-1"
                icon={Flame}
                tone={netKcal > summary.targets.calories ? "coral" : "brand"}
                label={burnedToday > 0 ? "Kalori bersih" : "Kalori masuk"}
                value={fmt(netKcal)}
                unit={`/ ${fmt(summary.targets.calories)} kkal`}
              >
                <ProgressBar
                  value={netKcal}
                  max={summary.targets.calories}
                  tone={netKcal > summary.targets.calories ? "coral" : "daun"}
                  label={
                    burnedToday > 0
                      ? `Makan ${fmt(summary.consumed.calories)} · Gerak −${fmt(burnedToday)}`
                      : `${summary.consumed.entries} catatan makan`
                  }
                />
              </KpiCard>

              <KpiCard
                icon={Drumstick}
                tone="teal"
                label="Protein"
                value={fmt(summary.consumed.protein_g)}
                unit={`/ ${fmt(summary.targets.protein_g)} g`}
              >
                <ProgressBar
                  value={summary.consumed.protein_g}
                  max={summary.targets.protein_g}
                  tone="teal"
                  label={
                    summary.remaining.protein_g > 0
                      ? `Kurang ${fmt(summary.remaining.protein_g)} g`
                      : "Target tercapai"
                  }
                />
              </KpiCard>

              <KpiCard
                icon={Wallet}
                tone={overToday ? "coral" : "lime"}
                label="Sisa budget"
                badge={
                  overToday && (
                    <span className="shrink-0 rounded-full bg-coral-soft px-2 py-0.5 text-[11px] font-semibold text-coral-deep">
                      Lewat
                    </span>
                  )
                }
                value={formatRupiah(summary.budget.remaining_today_idr)}
              >
                <ProgressBar
                  value={summary.budget.spent_today_idr}
                  max={summary.budget.daily_budget_idr}
                  tone={overToday ? "coral" : "daun"}
                  label={`Terpakai ${formatRupiah(summary.budget.spent_today_idr)} dari ${formatRupiah(summary.budget.daily_budget_idr)}`}
                />
              </KpiCard>
            </div>
          </section>
        ) : (
          loading && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3" aria-hidden="true">
              <div className="skeleton col-span-2 h-[148px] !rounded-3xl lg:col-span-1" />
              <div className="skeleton h-[148px] !rounded-3xl" />
              <div className="skeleton h-[148px] !rounded-3xl" />
            </div>
          )
        )}

        {loading && !summary && (
          <p role="status" className="sr-only">
            Memuat ringkasan harian...
          </p>
        )}

        {/* 2. Quick actions: four equal tiles */}
        <nav aria-label="Aksi cepat" className="grid grid-cols-4 gap-2 sm:gap-4">
          {QUICK_ACTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`press group flex min-w-0 flex-col items-center gap-2 rounded-2xl bg-surface px-1 py-3 text-center card-raise transition-colors hover:bg-brand-soft/60 sm:flex-row sm:gap-3 sm:rounded-3xl sm:px-4 sm:py-4 sm:text-left ${FOCUS}`}
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-deep transition-colors group-hover:bg-brand group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold leading-tight text-ink-900 sm:truncate sm:text-sm">
                    {item.label}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>

        {/*
          3. Main area. Desktop (xl): main column (8) + side column (4).
          Below xl the two columns dissolve (`contents`) and `order-*` sets one tidy stack.
        */}
        <div className="flex flex-col gap-6 xl:grid xl:grid-cols-12 xl:items-start">
          <div className="contents xl:col-span-8 xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
            <div className="order-1 min-w-0 xl:order-none">
              <PickForMe onLogged={handlePickLogged} footer={quickSearch} />
            </div>
            <div className="order-4 min-w-0 xl:order-none">
              <MealTimeline refreshKey={timelineVersion} />
            </div>

            {summary?.tip && (
              <Card tight className="order-5 sm:p-5 xl:order-none">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 pt-1.5 text-[15px] font-semibold text-ink-950">{summary.tip.title}</h2>
                  <IconButton
                    label={summary.tip.bookmarked ? "Hapus dari tersimpan" : "Simpan tips"}
                    active={summary.tip.bookmarked}
                    aria-pressed={summary.tip.bookmarked}
                    disabled={bookmarking}
                    onClick={toggleTipBookmark}
                    className="shrink-0 disabled:opacity-60"
                  >
                    <Bookmark
                      className="h-4 w-4"
                      fill={summary.tip.bookmarked ? "currentColor" : "none"}
                      aria-hidden="true"
                    />
                  </IconButton>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-600">{summary.tip.body_md}</p>
                <Link
                  href="/edukasi"
                  className={`mt-3 inline-flex items-center gap-1 rounded-full text-[13px] font-semibold text-brand-deep hover:underline ${FOCUS}`}
                >
                  Semua tips
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Card>
            )}

            <RecentMeals
              className="order-6 xl:order-none"
              refreshKey={recentVersion}
              onLogged={handleRecentLogged}
            />
          </div>

          <aside
            aria-label="Detail harian"
            className="contents xl:col-span-4 xl:flex xl:min-w-0 xl:flex-col xl:gap-6"
          >
            {settled && (summary || !error) && (
              <div className="order-2 min-w-0 xl:order-none">
                <StartChecklist summary={summary} moodCheckedIn={typeof todayMood === "number"} />
              </div>
            )}

            <div id="mood" data-tour="mood" className="order-3 min-w-0 scroll-mt-24 xl:order-none">
              {summary ? (
                <Card>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="min-w-0 overflow-x-auto">
                      <Segmented
                        value={detailTab}
                        onChange={setDetailTab}
                        label="Detail harian"
                        size="sm"
                        options={[
                          { value: "gizi", label: "Gizi" },
                          { value: "budget", label: "Budget" },
                          { value: "gerak", label: "Gerak" },
                          {
                            value: "mood",
                            label: (
                              <span className="inline-flex items-center gap-1">
                                Mood
                                {todayMood === null && (
                                  <span
                                    className="h-1.5 w-1.5 rounded-full bg-coral"
                                    aria-label="Belum check-in"
                                  />
                                )}
                              </span>
                            ),
                          },
                        ]}
                      />
                    </div>
                    {detailTab !== "mood" && (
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
                    )}
                  </div>
                  {detailTab === "gizi" && (
                    <div className="anim-rise">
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
                            [
                              summary.budget.is_default ? "Budget harian (bawaan)" : "Budget harian",
                              summary.budget.daily_budget_idr,
                            ],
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
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link href="/profil" className={buttonClass("secondary", "sm", "px-3")}>
                          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
                          Ubah budget
                        </Link>
                        <Link href="/tanggal-tua" className={buttonClass("secondary", "sm", "px-3")}>
                          <CalendarClock className="h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
                          Tanggal Tua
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
                            {fmt(netKcal)}{" "}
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
                          Rekam lari
                        </ButtonLink>
                        <Link href="/aktivitas?tab=routes" className={buttonClass("secondary", "sm", "px-3")}>
                          <RouteIcon className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                          Buat rute
                        </Link>
                      </div>
                    </div>
                  )}

                  {detailTab === "mood" && (
                    <div className="anim-rise -m-1">
                      <MoodCheckIn
                        onSaved={refreshMood}
                        className="!shadow-none !p-1 !bg-transparent"
                      />
                    </div>
                  )}
                </Card>
              ) : (
                loading && <div className="skeleton h-[360px] !rounded-3xl" aria-hidden="true" />
              )}
            </div>

          </aside>
        </div>

        {summary && <MedicalDisclaimer />}
      </div>

      <FirstRunTour />
    </AppShell>
  );
}
