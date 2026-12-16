"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bike,
  Flame,
  Footprints,
  Route as RouteIcon,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Drawer } from "@/components/admin/Dialogs";
import { Button, buttonClass } from "@/components/ds";
import { api } from "@/lib/api";
import { getTodayISO } from "@/lib/format";
import type { ActivityRecommendation, ActivityType } from "@/lib/types";

const MUTE_KEY = "asupin_surplus_exercise_muted_date";

function isMutedToday(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_KEY) === getTodayISO();
  } catch {
    return false;
  }
}

function muteToday() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_KEY, getTodayISO());
  } catch {
    // ignore storage quota errors
  }
}

function optionIcon(type: ActivityType) {
  switch (type) {
    case "cycle":
      return Bike;
    case "workout":
      return Activity;
    default:
      return Footprints;
  }
}

/**
 * Global warning popup that appears right after logging a meal when today's
 * calories, carbs, or fat exceed the user's targets — with personalized
 * running/walking suggestions from GET /activity/recommendation.
 */
export function SurplusExerciseModal({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [rec, setRec] = useState<ActivityRecommendation | null>(null);
  const [open, setOpen] = useState(false);

  const lastShownBurnRef = useRef<number | null>(null);
  const lastShownDateRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const checkSeqRef = useRef(0);

  const checkSurplus = useCallback(
    async (localDate?: string) => {
      if (!isAuthenticated) return;
      if (pathname?.startsWith("/aktivitas") || pathname?.startsWith("/admin")) {
        return;
      }
      const today = getTodayISO();
      if (localDate && localDate !== today) return;
      if (isMutedToday()) return;

      const seq = ++checkSeqRef.current;
      try {
        const data = await api.getActivityRecommendation();
        if (seq !== checkSeqRef.current) return;
        const isSurplus =
          data.status === "surplus_calories" || data.status === "surplus_macro";
        if (!isSurplus) return;

        // Avoid nagging on back-to-back logs unless surplus climbed meaningfully (+60 kkal).
        if (
          lastShownDateRef.current === today &&
          lastShownBurnRef.current !== null &&
          data.burn_target_kcal < lastShownBurnRef.current + 60
        ) {
          return;
        }

        lastShownDateRef.current = today;
        lastShownBurnRef.current = data.burn_target_kcal;
        setRec(data);
        setOpen(true);
      } catch {
        // Non-critical helper popup: never interrupt the meal-logging flow on network errors.
      }
    },
    [isAuthenticated, pathname]
  );

  useEffect(() => {
    const onMealLogged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ local_date?: string }>).detail;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      // Slight delay lets any page modal (e.g. LogMenuModal) finish closing first.
      timerRef.current = window.setTimeout(() => {
        void checkSurplus(detail?.local_date);
      }, 280);
    };

    window.addEventListener("asupin:meal-logged", onMealLogged);
    return () => {
      window.removeEventListener("asupin:meal-logged", onMealLogged);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [checkSurplus]);

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  const handleMuteToday = useCallback(() => {
    muteToday();
    setOpen(false);
  }, []);

  const goTo = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router]
  );

  if (!rec) return null;

  const overages: string[] = [];
  if (rec.calorie_surplus_kcal > 0) {
    overages.push(`Kalori +${Math.round(rec.calorie_surplus_kcal).toLocaleString("id-ID")} kkal`);
  }
  if (rec.carbs_surplus_g >= 35) {
    overages.push(`Karbo +${Math.round(rec.carbs_surplus_g)} g`);
  }
  if (rec.fat_surplus_g >= 18) {
    overages.push(`Lemak +${Math.round(rec.fat_surplus_g)} g`);
  }

  const topOptions = [...rec.options]
    .sort((a, b) => Number(b.recommended) - Number(a.recommended))
    .slice(0, 3);

  return (
    <Drawer
      open={open}
      placement="center"
      title="Asupan hari ini melebihi target"
      description={rec.headline}
      onClose={handleClose}
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleMuteToday}
            className="text-left text-[12px] font-medium text-ink-500 hover:text-ink-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-md px-1 py-1 sm:text-center"
          >
            Jangan ingatkan lagi hari ini
          </button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" onClick={() => goTo("/aktivitas?tab=routes")}>
              <RouteIcon className="h-4 w-4 text-brand" aria-hidden="true" />
              Buat rute
            </Button>
            <Button onClick={() => goTo("/aktivitas")}>
              <Footprints className="h-4 w-4" aria-hidden="true" />
              Mulai rekam lari
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Surplus summary callout */}
        <div className="rounded-2xl bg-coral-soft p-4">
          <div className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/80 text-coral-deep"
              aria-hidden="true"
            >
              <Zap className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              {overages.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {overages.map((tag) => (
                    <span
                      key={tag}
                      className="num inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold text-coral-deep"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-[13px] leading-relaxed text-ink-900">
                {rec.summary}
              </p>
            </div>
          </div>
        </div>

        {/* Today's net vs burn target */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
            <p className="text-[11px] font-medium text-ink-600">Kalori bersih hari ini</p>
            <p className="num mt-0.5 text-[17px] font-semibold text-ink-950">
              {Math.round(rec.net_kcal).toLocaleString("id-ID")}
              <span className="ml-1 text-[12px] font-normal text-ink-500">
                / {Math.round(rec.target_kcal).toLocaleString("id-ID")} kkal
              </span>
            </p>
          </div>
          <div className="rounded-2xl bg-brand-soft/60 px-3.5 py-3">
            <p className="flex items-center gap-1 text-[11px] font-medium text-forest">
              <Flame className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Target bakar
            </p>
            <p className="num mt-0.5 text-[17px] font-semibold text-forest">
              ~{Math.round(rec.burn_target_kcal).toLocaleString("id-ID")}
              <span className="ml-1 text-[12px] font-normal text-ink-700">kkal</span>
            </p>
          </div>
        </div>

        {/* Recommended exercise options */}
        {topOptions.length > 0 && (
          <div className="space-y-2">
            <p className="text-[13px] font-semibold text-ink-950">
              Saran olahraga untuk menyeimbangkan
            </p>
            <ul className="space-y-2">
              {topOptions.map((opt) => {
                const Icon = optionIcon(opt.activity_type);
                return (
                  <li key={`${opt.activity_type}-${opt.label}`}>
                    <button
                      type="button"
                      onClick={() => goTo("/aktivitas")}
                      className={`press flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                        opt.recommended
                          ? "bg-forest text-white hover:bg-forest-2"
                          : "bg-ink-50 text-ink-950 hover:bg-ink-100/80"
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          opt.recommended
                            ? "bg-white/15 text-lime"
                            : "bg-surface text-brand-deep ring-1 ring-ink-100"
                        }`}
                        aria-hidden="true"
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold">{opt.label}</span>
                          {opt.recommended && (
                            <span className="rounded-full bg-lime px-2 py-0.5 text-[10px] font-semibold text-forest">
                              Paling pas
                            </span>
                          )}
                        </div>
                        <p
                          className={`num mt-0.5 text-[12px] ${
                            opt.recommended ? "text-white/80" : "text-ink-600"
                          }`}
                        >
                          {opt.duration_min} mnt
                          {opt.estimated_distance_km > 0
                            ? ` · ~${opt.estimated_distance_km.toFixed(1)} km`
                            : ""}
                          {opt.target_pace_label ? ` · ${opt.target_pace_label}` : ""}
                        </p>
                      </div>
                      <span
                        className={`num shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                          opt.recommended
                            ? "bg-white/15 text-lime"
                            : "bg-brand-soft text-brand-deep"
                        }`}
                      >
                        −{opt.estimated_kcal} kkal
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Medical Guard exercise safety notes */}
        {rec.medical_notes.length > 0 && (
          <div className="rounded-2xl bg-teal-soft/70 p-3.5 text-[12px] leading-relaxed text-ink-800">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-teal-deep">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Catatan Medical Guard
            </p>
            <ul className="space-y-1">
              {rec.medical_notes.map((note, idx) => (
                <li key={idx}>• {note}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex justify-end sm:hidden">
          <button
            type="button"
            onClick={handleClose}
            className={buttonClass("ghost", "sm", "w-full")}
          >
            Nanti dulu
          </button>
        </div>
      </div>
    </Drawer>
  );
}
