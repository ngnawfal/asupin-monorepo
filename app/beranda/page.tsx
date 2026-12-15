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
  Footprints,
  Plus,
  RefreshCw,
  Route as RouteIcon,
  Search,
  SlidersHorizontal,
  UtensilsCrossed,
  Zap,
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
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABELS, formatRupiah } from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";

const QUICK_BUDGETS = [10000, 15000, 20000, 30000];

type DetailTab = "gizi" | "budget" | "gerak" | "mood";

const QUICK_ACTIONS = [
  { href: "/scan-makanan", label: "Scan foto", icon: Camera },
  { href: "/tracker", label: "Catat makan", icon: UtensilsCrossed },
  { href: "/lokamakan", label: "Cari warung", icon: Compass },
  { href: "/aktivitas", label: "Rekam lari", icon: Footprints },
] as const;

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";
const OPEN_LINK = `press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 ${FOCUS}`;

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

  const overToday = (summary?.budget.remaining_today_idr ?? 0) < 0;
  const burnedToday = summary?.activity_today?.calories_burned ?? 0;
  const surplusKcal =
    summary?.exercise_recommendation?.calorie_surplus_kcal ?? 0;
  const name = summary?.name || user?.name;
  const netKcal = summary
    ? (summary.net_calories ?? summary.consumed.calories)
    : 0;

  const quickSearch = (
    <form onSubmit={handleQuickSearch} className="space-y-2.5">
      <div className="flex flex-col gap-2 @xl:flex-row @xl:items-center @xl:gap-3">
        <label htmlFor="quick-budget" className="shrink-0 text-[13px] font-medium text-white/85">
          Cari sesuai budget
        </label>
        <div className="flex h-11 min-w-0 flex-1 items-center rounded-full bg-white/10 pl-4 pr-1 ring-1 ring-inset ring-white/20 backdrop-blur-md transition-shadow focus-within:ring-2 focus-within:ring-lime">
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
            placeholder="15000"
          />
          <button
            type="submit"
            className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-forest transition-colors hover:bg-mint cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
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
              className={`press num h-9 rounded-full px-3 text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime ${
                active
                  ? "bg-lime text-forest"
                  : "bg-white/10 text-white/90 ring-1 ring-inset ring-white/20 hover:bg-white/20"
              }`}
            >
              {formatRupiah(val)}
            </button>
          );
        })}
        <span id="quick-budget-range" className="num ml-auto text-[11px] text-white/70">
          Rp3.000–Rp500.000
        </span>
      </div>
    </form>
  );

  return (
    <AppShell
      title={`Halo${name ? `, ${name}` : ""}`}
      subtitle="Ringkasan makan, budget, dan gerakmu hari ini."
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

        {/* 1. ONE Calm Top Card: Today's 3 Core Numbers + 4 Quick Actions */}
        {summary ? (
          <Card data-tour="stats" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                Ringkasan hari ini
              </p>
              {surplusKcal > 0 && (
                <Link
                  href="/aktivitas"
                  className={`inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[12px] font-semibold text-brand-deep transition-colors hover:bg-mint ${FOCUS}`}
                >
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  Surplus +{fmt(surplusKcal)} kkal · Yuk gerak
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:divide-x sm:divide-ink-100">
              <div className="min-w-0 space-y-2">
                <p className="text-[12px] font-medium text-ink-500">
                  {burnedToday > 0 ? "Kalori bersih" : "Kalori masuk"}
                </p>
                <p className="num text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink-950">
                  {fmt(netKcal)}{" "}
                  <span className="text-sm font-normal text-ink-500">
                    / {fmt(summary.targets.calories)} kkal
                  </span>
                </p>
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
              </div>

              <div className="min-w-0 space-y-2 sm:pl-5">
                <p className="text-[12px] font-medium text-ink-500">Protein</p>
                <p className="num text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink-950">
                  {fmt(summary.consumed.protein_g)}{" "}
                  <span className="text-sm font-normal text-ink-500">
                    / {fmt(summary.targets.protein_g)} g
                  </span>
                </p>
                <ProgressBar
                  value={summary.consumed.protein_g}
                  max={summary.targets.protein_g}
                  tone="teal"
                  label={
                    summary.remaining.protein_g > 0
                      ? `Kurang ${fmt(summary.remaining.protein_g)} g lagi`
                      : "Target protein tercapai"
                  }
                />
              </div>

              <div className="min-w-0 space-y-2 sm:pl-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-medium text-ink-500">Sisa budget hari ini</p>
                  {overToday && (
                    <span className="rounded-full bg-coral-soft px-2 py-0.5 text-[11px] font-semibold text-coral-deep">
                      Lewat
                    </span>
                  )}
                </div>
                <p className="num text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink-950">
                  {formatRupiah(summary.budget.remaining_today_idr)}
                </p>
                <ProgressBar
                  value={summary.budget.spent_today_idr}
                  max={summary.budget.daily_budget_idr}
                  tone={overToday ? "coral" : "daun"}
                  label={`Terpakai ${formatRupiah(summary.budget.spent_today_idr)} dari ${formatRupiah(summary.budget.daily_budget_idr)}`}
                />
              </div>
            </div>

            {/* Clean Quick Actions row */}
            <nav
              aria-label="Aksi cepat"
              className="grid grid-cols-2 gap-2 border-t border-ink-100 pt-4 sm:grid-cols-4"
            >
              {QUICK_ACTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-canvas px-3 text-[13px] font-semibold text-ink-900 ring-1 ring-ink-100 transition-colors hover:bg-brand-soft hover:text-forest ${FOCUS}`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </Card>
        ) : (
          loading && <div className="skeleton h-48 !rounded-3xl" aria-hidden="true" />
        )}

        {loading && !summary && (
          <p role="status" className="sr-only">
            Memuat ringkasan harian...
          </p>
        )}

        {/* 2. Two Balanced Cards Side-by-Side: PickForMe + Tabbed Daily Details */}
        <div className="grid items-start gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <PickForMe onLogged={fetchSummary} footer={quickSearch} />
          </div>

          <div id="mood" data-tour="mood" className="min-w-0 scroll-mt-24 lg:col-span-5">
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
                          ["Budget harian", summary.budget.daily_budget_idr],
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
        </div>

        {/* 3. Full-Width Meal Timeline — roomy, zero cramped horizontal scroll on desktop */}
        <MealTimeline refreshKey={summary?.consumed.entries} />

        {/* 4. Compact Nutrition Tip Strip + Medical Disclaimer */}
        {summary?.tip && (
          <Card tight>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                  Tips hari ini · {CATEGORY_LABELS[summary.tip.category] || summary.tip.category}
                </p>
                <h2 className="text-[15px] font-semibold text-ink-950">
                  {summary.tip.title}
                </h2>
                <p className="text-[13px] leading-relaxed text-ink-600">
                  {summary.tip.body_md}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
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
                <Link href="/edukasi" className={buttonClass("secondary", "sm")}>
                  Semua tips
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Card>
        )}

        {summary && <MedicalDisclaimer />}
      </div>

      <FirstRunTour />
    </AppShell>
  );
}
