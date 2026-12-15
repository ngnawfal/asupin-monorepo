"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Footprints,
  History,
  Loader2,
  MapPin,
  Mountain,
  Navigation,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Route as RouteIcon,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import {
  Button,
  Card,
  CardHeader,
  Eyebrow,
  IconButton,
  Segmented,
  StatCard,
} from "@/components/ds";
import { RouteBuilderPanel } from "@/components/activity/RouteBuilderPanel";
import { RouteMiniPreview } from "@/components/activity/RouteMiniPreview";
import { ShareCardStudio } from "@/components/activity/ShareCardStudio";
import { api, ApiError } from "@/lib/api";
import {
  ACTIVITY_META,
  buildSampleRoutePoints,
  estimateLiveCalories,
  formatDurationClock,
  formatPaceWithUnit,
  haversineMeters,
} from "@/lib/activityFormat";
import type {
  ActivityListResponse,
  ActivityRecommendation,
  ActivityRoute,
  ActivitySession,
  ActivityType,
  RouteCoord,
  TrackPoint,
} from "@/lib/types";

const RunMap = dynamic(
  () => import("@/components/activity/RunMap").then((m) => m.RunMap),
  {
    ssr: false,
    loading: () => (
      <div className="skeleton h-72 sm:h-80 !rounded-2xl" aria-hidden="true" />
    ),
  }
);

type TabKey = "record" | "routes" | "manual" | "history";
type RecorderState = "idle" | "recording" | "paused";

const RECORDABLE_TYPES: ActivityType[] = [
  "run",
  "jog",
  "brisk_walk",
  "walk",
  "cycle",
];

const MANUAL_TYPES: ActivityType[] = [
  "run",
  "jog",
  "brisk_walk",
  "walk",
  "cycle",
  "workout",
];

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

const FIELD =
  "h-11 w-full rounded-full bg-ink-50 px-4 text-sm text-ink-950 ring-1 ring-inset ring-ink-100 transition-colors placeholder:text-ink-500 hover:ring-ink-200 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export default function AktivitasPage() {
  const { isAuthenticated, authReady, profile, location, toast } = useApp();

  const [tab, setTab] = useState<TabKey>("record");
  const [rec, setRec] = useState<ActivityRecommendation | null>(null);
  const [history, setHistory] = useState<ActivityListResponse | null>(null);
  const [savedRoutes, setSavedRoutes] = useState<ActivityRoute[]>([]);
  const [guideRoute, setGuideRoute] = useState<{
    name: string;
    activityType: ActivityType;
    distanceKm: number;
    points: RouteCoord[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Live GPS Recorder state
  const [activityType, setActivityType] = useState<ActivityType>("jog");
  const [recState, setRecState] = useState<RecorderState>("idle");
  const [points, setPoints] = useState<TrackPoint[]>([]);
  const [distanceM, setDistanceM] = useState(0);
  const [elevationGainM, setElevationGainM] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [movingSec, setMovingSec] = useState(0);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [sessionTitle, setSessionTitle] = useState("");
  const [sessionNotes, setSessionNotes] = useState("");
  const [savingSession, setSavingSession] = useState(false);
  const [justSavedSession, setJustSavedSession] =
    useState<ActivitySession | null>(null);

  // Manual form state
  const [manualType, setManualType] = useState<ActivityType>("brisk_walk");
  const [manualMinutes, setManualMinutes] = useState("25");
  const [manualKm, setManualKm] = useState("2.4");
  const [manualTitle, setManualTitle] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [savingManual, setSavingManual] = useState(false);

  // History detail, 2-step delete & Share Card Studio
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [shareSession, setShareSession] = useState<ActivitySession | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Refs for stable GPS callbacks
  const startedAtRef = useRef<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const lastKeptPointRef = useRef<TrackPoint | null>(null);
  const lastRefAltRef = useRef<number | null>(null);
  const recStateRef = useRef<RecorderState>("idle");
  const activityTypeRef = useRef<ActivityType>("jog");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "routes" || t === "manual" || t === "history" || t === "record") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTab(t);
    }
  }, []);

  useEffect(() => {
    recStateRef.current = recState;
  }, [recState]);

  useEffect(() => {
    activityTypeRef.current = activityType;
  }, [activityType]);

  const weightKg = profile?.body?.weight_kg || 65;

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [recData, listData, routesData] = await Promise.all([
        api.getActivityRecommendation(),
        api.getActivitySessions({ limit: 30 }),
        api.getActivityRoutes().catch(() => ({ items: [] as ActivityRoute[] })),
      ]);
      setRec(recData);
      setHistory(listData);
      setSavedRoutes(routesData.items);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Gagal memuat data aktivitas.";
      setLoadError(msg);
      toast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    let cancelled = false;
    Promise.all([
      api.getActivityRecommendation(),
      api.getActivitySessions({ limit: 30 }),
      api.getActivityRoutes().catch(() => ({ items: [] as ActivityRoute[] })),
    ])
      .then(([recData, listData, routesData]) => {
        if (cancelled) return;
        setRec(recData);
        setHistory(listData);
        setSavedRoutes(routesData.items);
        setLoadError(null);
        // Auto-expand exercise options only when user actually has a nutrition surplus
        if (
          recData.status === "surplus_calories" ||
          recData.status === "surplus_macro"
        ) {
          setShowSuggestions(true);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : "Gagal memuat data aktivitas.";
        setLoadError(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, isAuthenticated]);

  // Live 1-second timer while recording/paused
  useEffect(() => {
    if (recState === "idle") return;
    const id = window.setInterval(() => {
      setElapsedSec((v) => v + 1);
      if (recStateRef.current === "recording") {
        setMovingSec((v) => v + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [recState]);

  const releaseWakeLock = useCallback(async () => {
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch {
      // ignore
    } finally {
      setWakeLockActive(false);
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: {
          request: (type: "screen") => Promise<WakeLockSentinelLike>;
        };
      };
      if (nav.wakeLock) {
        wakeLockRef.current = await nav.wakeLock.request("screen");
        setWakeLockActive(true);
      }
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const stopGpsWatch = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopGpsWatch();
      releaseWakeLock();
    };
  }, [stopGpsWatch, releaseWakeLock]);

  const startRecording = (overrideType?: ActivityType) => {
    if (overrideType) {
      setActivityType(overrideType);
      activityTypeRef.current = overrideType;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Browser ini tidak mendukung GPS Geolocation.");
      return;
    }

    setTab("record");
    setJustSavedSession(null);
    setGpsError(null);
    setPoints([]);
    setDistanceM(0);
    setElevationGainM(0);
    setElapsedSec(0);
    setMovingSec(0);
    lastKeptPointRef.current = null;
    lastRefAltRef.current = null;
    startedAtRef.current = new Date().toISOString();
    setRecState("recording");
    recStateRef.current = "recording";
    acquireWakeLock();

    stopGpsWatch();
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, altitude, accuracy } = pos.coords;
        setGpsAccuracy(Math.round(accuracy));
        setGpsError(null);

        if (recStateRef.current !== "recording") return;
        if (accuracy > 55) return;

        const pt: TrackPoint = {
          lat: latitude,
          lng: longitude,
          alt:
            typeof altitude === "number" && Number.isFinite(altitude)
              ? altitude
              : null,
          acc: accuracy,
          ts: pos.timestamp || Date.now(),
        };

        const prev = lastKeptPointRef.current;
        if (!prev) {
          lastKeptPointRef.current = pt;
          if (pt.alt !== null && pt.alt !== undefined) {
            lastRefAltRef.current = pt.alt;
          }
          setPoints([pt]);
          return;
        }

        const segM = haversineMeters(prev.lat, prev.lng, pt.lat, pt.lng);
        if (segM < 2.5) return;

        const dtSec = Math.max(0.5, (pt.ts - prev.ts) / 1000);
        const maxSpeed = ACTIVITY_META[activityTypeRef.current].maxSpeedMps;
        if (segM / dtSec > maxSpeed && segM > 25) return;

        lastKeptPointRef.current = pt;
        setDistanceM((d) => d + segM);
        setPoints((arr) => [...arr, pt]);

        if (pt.alt !== null && pt.alt !== undefined) {
          if (lastRefAltRef.current === null) {
            lastRefAltRef.current = pt.alt;
          } else {
            const diff = pt.alt - lastRefAltRef.current;
            if (diff >= 2.0) {
              setElevationGainM((e) => e + diff);
              lastRefAltRef.current = pt.alt;
            } else if (diff <= -2.0) {
              lastRefAltRef.current = pt.alt;
            }
          }
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            "Izin lokasi ditolak. Aktifkan izin GPS di browser untuk merekam jalur lari."
          );
        } else {
          setGpsError("Mencari sinyal GPS… pastikan berada di area terbuka.");
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1500,
        timeout: 15000,
      }
    );
  };

  const togglePause = () => {
    if (recState === "recording") {
      setRecState("paused");
      releaseWakeLock();
    } else if (recState === "paused") {
      setRecState("recording");
      acquireWakeLock();
    }
  };

  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const discardRecording = () => {
    stopGpsWatch();
    releaseWakeLock();
    setRecState("idle");
    setConfirmDiscard(false);
    setPoints([]);
    setDistanceM(0);
    setElevationGainM(0);
    setElapsedSec(0);
    setMovingSec(0);
    setGpsError(null);
  };

  const finishAndSave = async () => {
    stopGpsWatch();
    releaseWakeLock();
    // Pause (don't reset to idle) while saving so if the network fails outdoors, GPS data stays intact for retry.
    setRecState("paused");
    setConfirmDiscard(false);

    const finalDuration = Math.max(10, elapsedSec);
    const finalMoving = Math.max(10, movingSec || elapsedSec);

    setSavingSession(true);
    try {
      const saved = await api.createActivitySession({
        activity_type: activityType,
        source: points.length >= 2 ? "gps" : "manual",
        title: sessionTitle.trim() || undefined,
        started_at: startedAtRef.current || undefined,
        ended_at: new Date().toISOString(),
        duration_sec: finalDuration,
        moving_sec: finalMoving,
        distance_m: Math.round(distanceM),
        elevation_gain_m: Math.round(elevationGainM),
        route_points: points,
        location_label: location.label,
        notes: sessionNotes.trim() || undefined,
      });

      setRecState("idle");
      setJustSavedSession(saved);
      setSessionTitle("");
      setSessionNotes("");
      setPoints([]);
      setDistanceM(0);
      setElevationGainM(0);
      setElapsedSec(0);
      setMovingSec(0);
      toast(
        `Aktivitas tersimpan! ${saved.calories_burned} kkal terbakar.`,
        "success"
      );
      await fetchAll();
    } catch (err) {
      toast(
        err instanceof ApiError
          ? `${err.message} Data rekaman aman — tekan Selesai & simpan untuk coba lagi.`
          : "Gagal menyimpan aktivitas. Data rekaman tetap aman — coba simpan lagi.",
        "error"
      );
    } finally {
      setSavingSession(false);
    }
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(manualMinutes);
    if (!Number.isFinite(mins) || mins < 1 || mins > 720) {
      toast("Durasi harus antara 1 – 720 menit.", "error");
      return;
    }
    const km = Number(manualKm);
    setSavingManual(true);
    try {
      const saved = await api.createActivitySession({
        activity_type: manualType,
        source: "manual",
        title: manualTitle.trim() || undefined,
        duration_sec: Math.round(mins * 60),
        moving_sec: Math.round(mins * 60),
        distance_m:
          Number.isFinite(km) && km > 0 ? Math.round(km * 1000) : undefined,
        location_label: location.label,
        notes: manualNotes.trim() || undefined,
      });
      setManualTitle("");
      setManualNotes("");
      setJustSavedSession(saved);
      setTab("history");
      toast(
        `Berhasil dicatat! ${saved.calories_burned} kkal terbakar.`,
        "success"
      );
      await fetchAll();
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal mencatat aktivitas.",
        "error"
      );
    } finally {
      setSavingManual(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    setDeletingId(id);
    try {
      await api.deleteActivitySession(id);
      setConfirmDeleteId(null);
      toast("Sesi aktivitas dihapus.", "info");
      if (justSavedSession?.id === id) setJustSavedSession(null);
      await fetchAll();
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal menghapus sesi.",
        "error"
      );
    } finally {
      setDeletingId(null);
    }
  };

  const openSampleStudio = () => {
    const samplePts = buildSampleRoutePoints(location.lat, location.lng);
    const sample: ActivitySession = {
      id: "preview",
      local_date: new Date().toISOString().slice(0, 10),
      activity_type: "run",
      activity_label: "Lari",
      source: "gps",
      title: "Lari Sore",
      started_at: new Date().toISOString(),
      ended_at: new Date().toISOString(),
      duration_sec: 1752,
      moving_sec: 1752,
      distance_m: 4820,
      distance_km: 4.82,
      elevation_gain_m: 38,
      avg_pace_sec_per_km: 363.5,
      avg_speed_kmh: 9.9,
      calories_burned: estimateLiveCalories("run", weightKg, 1752, 4820),
      route_points: samplePts,
      splits: [
        { km: 1, distance_m: 1000, duration_sec: 372, pace_sec_per_km: 372 },
        { km: 2, distance_m: 1000, duration_sec: 360, pace_sec_per_km: 360 },
        { km: 3, distance_m: 1000, duration_sec: 355, pace_sec_per_km: 355 },
        { km: 4, distance_m: 1000, duration_sec: 364, pace_sec_per_km: 364 },
      ],
      location_label: location.label,
      notes: "Contoh pratinjau kartu foto",
    };
    setShareSession(sample);
  };

  const liveDistanceKm = distanceM / 1000;
  const livePaceSecPerKm =
    distanceM >= 30 && movingSec > 0 ? movingSec / liveDistanceKm : null;
  const liveSpeedKmh =
    distanceM >= 30 && movingSec > 0
      ? liveDistanceKm / (movingSec / 3600)
      : null;
  const liveCalories = estimateLiveCalories(
    activityType,
    weightKg,
    movingSec,
    distanceM
  );

  const manualEstimatedKcal = useMemo(() => {
    const mins = Number(manualMinutes) || 0;
    const km = Number(manualKm) || 0;
    return estimateLiveCalories(
      manualType,
      weightKg,
      Math.max(0, Math.round(mins * 60)),
      Math.max(0, km * 1000)
    );
  }, [manualType, manualMinutes, manualKm, weightKg]);

  const hasSurplus =
    rec?.status === "surplus_calories" || rec?.status === "surplus_macro";

  return (
    <AppShell
      title="Aktivitas & Lari"
      subtitle="Rekam lari GPS, gambar rute sendiri, dan seimbangkan surplus kalori."
      action={
        <Button variant="secondary" size="md" onClick={openSampleStudio}>
          <Camera className="h-4 w-4 text-brand" aria-hidden="true" />
          Coba studio foto
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Inline Error Retry State */}
        {loadError && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-3xl bg-coral-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:pl-5"
          >
            <p className="text-sm text-ink-900">{loadError}</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={fetchAll}
              className="self-start sm:self-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Coba lagi
            </Button>
          </div>
        )}

        {/* Compact Forest Hero Strip — keeps Primary Tabs + Map near top on mobile */}
        {loading && !rec ? (
          <div className="skeleton h-36 !rounded-3xl" aria-hidden="true" />
        ) : (
          rec && (
            <section className="space-y-3" aria-label="Keseimbangan kalori dan saran gerak">
              <Card tone="forest">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 max-w-xl space-y-1.5">
                    <Eyebrow className="!text-lime">
                      <span className="inline-flex items-center gap-1.5">
                        <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                        {rec.calorie_surplus_kcal > 0
                          ? `Surplus kalori +${rec.calorie_surplus_kcal} kkal`
                          : rec.carbs_surplus_g >= 35
                            ? `Surplus karbo +${Math.round(rec.carbs_surplus_g)} g`
                            : "Keseimbangan gizi & gerak"}
                      </span>
                    </Eyebrow>
                    <h2 className="text-[20px] font-semibold leading-snug tracking-[-0.02em] text-white sm:text-[22px]">
                      {rec.headline}
                    </h2>
                    <p className="text-[13px] leading-relaxed text-white/80">
                      {rec.summary}
                    </p>
                  </div>

                  {/* Compact Net Calories + Toggle Suggestions */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
                    <dl className="grid grid-cols-3 gap-2">
                      <div className="glass rounded-2xl px-3 py-2 text-center">
                        <dt className="text-[11px] text-white/75">Asupan</dt>
                        <dd className="num text-[15px] font-semibold text-white sm:text-[17px]">
                          {rec.consumed_kcal}
                        </dd>
                      </div>
                      <div className="glass rounded-2xl px-3 py-2 text-center">
                        <dt className="text-[11px] text-white/75">Terbakar</dt>
                        <dd className="num text-[15px] font-semibold text-lime sm:text-[17px]">
                          −{rec.burned_today_kcal}
                        </dd>
                      </div>
                      <div className="glass rounded-2xl px-3 py-2 text-center">
                        <dt className="text-[11px] text-white/80">Net</dt>
                        <dd className="num text-[15px] font-semibold text-white sm:text-[17px]">
                          {rec.net_kcal}
                          <span className="block text-[10px] font-normal text-white/70">
                            /{rec.target_kcal}
                          </span>
                        </dd>
                      </div>
                    </dl>

                    <button
                      type="button"
                      aria-expanded={showSuggestions}
                      onClick={() => setShowSuggestions((v) => !v)}
                      className={`press inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-[12px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime ${
                        hasSurplus
                          ? "bg-lime text-forest hover:brightness-95"
                          : "bg-white/15 text-white ring-1 ring-inset ring-white/25 hover:bg-white/25"
                      }`}
                    >
                      <span>
                        {showSuggestions
                          ? "Sembunyikan saran olahraga"
                          : `Lihat ${rec.options.length} saran olahraga`}
                      </span>
                      {showSuggestions ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </Card>

              {/* Expandable Medical Guard + 3 Recommended Options */}
              {showSuggestions && (
                <div className="anim-rise space-y-3">
                  {rec.medical_notes.length > 0 && (
                    <div className="rounded-3xl bg-coral-soft p-4">
                      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-coral-deep">
                        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Exercise Medical Guard (sesuai profil medismu)
                      </p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[12px] leading-relaxed text-ink-800">
                        {rec.medical_notes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {rec.options.map((opt) => (
                      <Card
                        key={opt.activity_type}
                        tight
                        className={`flex flex-col justify-between gap-3 ${
                          opt.recommended ? "ring-2 ring-brand" : ""
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[15px] font-semibold text-ink-950">
                              {opt.label}
                            </span>
                            {opt.recommended ? (
                              <span className="rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                                Paling pas
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-ink-500">
                                {opt.intensity}
                              </span>
                            )}
                          </div>

                          <p className="num flex items-baseline gap-2.5 text-ink-950">
                            <span className="text-[20px] font-semibold">
                              {opt.duration_min} mnt
                            </span>
                            {opt.estimated_distance_km > 0 && (
                              <span className="text-[12px] font-medium text-ink-600">
                                ≈ {opt.estimated_distance_km} km
                              </span>
                            )}
                            <span className="ml-auto text-[12px] font-semibold text-brand-deep">
                              ~{opt.estimated_kcal} kkal
                            </span>
                          </p>

                          <p className="text-[12px] leading-relaxed text-ink-600">
                            {opt.reason}
                          </p>
                          <p className="text-[11px] text-ink-500">
                            Target ritme: {opt.target_pace_label}
                          </p>
                        </div>

                        <Button
                          variant={opt.recommended ? "primary" : "secondary"}
                          size="sm"
                          disabled={recState !== "idle"}
                          onClick={() => startRecording(opt.activity_type)}
                          className="w-full"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Mulai rekam {opt.label}
                        </Button>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )
        )}

        {/* Just Saved Session Banner */}
        {justSavedSession && (
          <div
            role="status"
            className="surface-forest flex flex-col justify-between gap-3 rounded-3xl p-4 shadow-float sm:flex-row sm:items-center sm:p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-lime">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white sm:text-base">
                  {justSavedSession.title} tersimpan!
                </p>
                <p className="num mt-0.5 text-[12px] text-white/80">
                  {justSavedSession.distance_km.toFixed(2)} km ·{" "}
                  {formatDurationClock(justSavedSession.moving_sec)} ·{" "}
                  {formatPaceWithUnit(justSavedSession.avg_pace_sec_per_km)} ·{" "}
                  {justSavedSession.calories_burned} kkal
                </p>
              </div>
            </div>
            <Button
              variant="lime"
              size="md"
              onClick={() => setShareSession(justSavedSession)}
              className="shrink-0"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Buat kartu foto
            </Button>
          </div>
        )}

        {/* Primary Mode Switcher (Soft Future Segmented Control) */}
        <div className="overflow-x-auto pb-1">
          <Segmented
            value={tab}
            onChange={setTab}
            label="Mode aktivitas"
            className="w-max min-w-full sm:w-auto sm:min-w-0"
            options={[
              {
                value: "record",
                label: (
                  <>
                    <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                    Rekam GPS
                  </>
                ),
              },
              {
                value: "routes",
                label: (
                  <>
                    <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    Buat rute
                  </>
                ),
                count: savedRoutes.length > 0 ? savedRoutes.length : undefined,
              },
              {
                value: "manual",
                label: (
                  <>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Manual
                  </>
                ),
              },
              {
                value: "history",
                label: (
                  <>
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    Riwayat
                  </>
                ),
                count: history?.items.length ?? 0,
              },
            ]}
          />
        </div>

        {/* TAB 1: LIVE GPS RUN RECORDER */}
        {tab === "record" && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="Pilih jenis olahraga"
              >
                {RECORDABLE_TYPES.map((t) => {
                  const active = activityType === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      disabled={recState !== "idle"}
                      aria-pressed={active}
                      onClick={() => setActivityType(t)}
                      className={`press inline-flex h-9 items-center rounded-full px-3.5 text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-55 ${FOCUS} ${
                        active
                          ? "bg-forest text-white"
                          : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
                      }`}
                    >
                      {ACTIVITY_META[t].label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                {gpsAccuracy !== null && (
                  <span
                    className={`rounded-full px-2.5 py-1 ${
                      gpsAccuracy <= 20
                        ? "bg-brand-soft text-brand-deep"
                        : "bg-coral-soft text-coral-deep"
                    }`}
                  >
                    GPS ±{gpsAccuracy}m
                  </span>
                )}
                {wakeLockActive && (
                  <span className="rounded-full bg-mint-soft px-2.5 py-1 text-forest">
                    Layar aktif
                  </span>
                )}
              </div>
            </div>

            {gpsError && (
              <p
                role="alert"
                className="rounded-2xl bg-coral-soft px-4 py-2.5 text-[13px] text-ink-900"
              >
                {gpsError}
              </p>
            )}

            {guideRoute && (
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-teal-soft px-4 py-2.5 text-[12px] text-ink-900">
                <div className="flex min-w-0 items-center gap-2">
                  <Navigation
                    className="h-4 w-4 shrink-0 text-teal-deep"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    Panduan rute: <strong>{guideRoute.name}</strong> (
                    {guideRoute.distanceKm.toFixed(2)} km · garis biru)
                  </span>
                </div>
                <IconButton
                  label="Lepas panduan rute"
                  onClick={() => setGuideRoute(null)}
                  className="!h-8 !w-8"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
              </div>
            )}

            <RunMap
              points={points}
              guidePoints={guideRoute?.points}
              center={[location.lat, location.lng]}
              live={recState === "recording"}
            />

            {/* Live Strava-style Stats */}
            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
                <dt className="flex items-center gap-1 text-[11px] font-medium text-ink-600">
                  <Footprints className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Jarak
                </dt>
                <dd className="num mt-0.5 text-[22px] font-semibold text-ink-950 sm:text-[26px]">
                  {liveDistanceKm.toFixed(2)}
                  <span className="ml-1 text-[12px] font-normal text-ink-600">
                    km
                  </span>
                </dd>
              </div>

              <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
                <dt className="flex items-center gap-1 text-[11px] font-medium text-ink-600">
                  <Clock className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Waktu gerak
                </dt>
                <dd className="num mt-0.5 text-[22px] font-semibold text-ink-950 sm:text-[26px]">
                  {formatDurationClock(movingSec)}
                </dd>
              </div>

              <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
                <dt className="flex items-center gap-1 text-[11px] font-medium text-ink-600">
                  <Activity className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  {activityType === "cycle" ? "Kecepatan" : "Pace"}
                </dt>
                <dd className="num mt-0.5 text-[22px] font-semibold text-ink-950 sm:text-[26px]">
                  {activityType === "cycle"
                    ? liveSpeedKmh
                      ? liveSpeedKmh.toFixed(1)
                      : "--.-"
                    : formatPaceWithUnit(livePaceSecPerKm).replace(" /km", "")}
                  <span className="ml-1 text-[12px] font-normal text-ink-600">
                    {activityType === "cycle" ? "km/j" : "/km"}
                  </span>
                </dd>
              </div>

              <div className="rounded-2xl bg-brand-soft/65 px-3.5 py-3">
                <dt className="flex items-center gap-1 text-[11px] font-medium text-ink-700">
                  <Flame className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
                  Terbakar
                </dt>
                <dd className="num mt-0.5 text-[22px] font-semibold text-forest sm:text-[26px]">
                  {liveCalories}
                  <span className="ml-1 text-[12px] font-normal text-ink-700">
                    kkal
                  </span>
                </dd>
              </div>
            </dl>

            {recState !== "idle" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label htmlFor="live-session-title" className="sr-only">
                  Judul aktivitas
                </label>
                <input
                  id="live-session-title"
                  type="text"
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  placeholder="Judul aktivitas (opsional, mis. Lari Sore Simpang Lima)"
                  className={FIELD}
                />
                <label htmlFor="live-session-notes" className="sr-only">
                  Catatan singkat
                </label>
                <input
                  id="live-session-notes"
                  type="text"
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="Catatan singkat (opsional)"
                  className={FIELD}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {recState === "idle" ? (
                <>
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={savingSession}
                    onClick={() => startRecording()}
                    className="flex-1 sm:flex-initial"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    Mulai rekam {ACTIVITY_META[activityType].label}
                  </Button>
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => setTab("routes")}
                  >
                    <RouteIcon className="h-4 w-4 text-brand" aria-hidden="true" />
                    Buat rute dulu
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant={recState === "recording" ? "secondary" : "brand"}
                    size="lg"
                    onClick={togglePause}
                  >
                    {recState === "recording" ? (
                      <>
                        <Pause className="h-4 w-4" aria-hidden="true" /> Jeda
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" aria-hidden="true" /> Lanjut
                      </>
                    )}
                  </Button>

                  <Button
                    variant="primary"
                    size="lg"
                    disabled={savingSession}
                    onClick={finishAndSave}
                    className="flex-1 sm:flex-initial"
                  >
                    {savingSession ? (
                      <Loader2
                        className="h-4 w-4 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                    ) : (
                      <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                    )}
                    Selesai &amp; simpan
                  </Button>

                  {confirmDiscard ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="danger"
                        size="lg"
                        onClick={discardRecording}
                      >
                        Ya, buang
                      </Button>
                      <Button
                        variant="secondary"
                        size="lg"
                        onClick={() => setConfirmDiscard(false)}
                      >
                        Jangan
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="danger"
                      size="lg"
                      onClick={() => {
                        if (points.length > 0 || elapsedSec >= 10) {
                          setConfirmDiscard(true);
                        } else {
                          discardRecording();
                        }
                      }}
                    >
                      Batal
                    </Button>
                  )}
                </>
              )}
            </div>

            <p className="text-[12px] leading-relaxed text-ink-500">
              Tips GPS: biarkan browser tetap terbuka saat berlari agar jalur
              terekam mulus ({points.length} titik, elevasi +
              {Math.round(elevationGainM)} m). {rec?.disclaimer}
            </p>
          </Card>
        )}

        {/* TAB 2: CUSTOM ROUTE BUILDER */}
        {tab === "routes" && (
          <RouteBuilderPanel
            center={[location.lat, location.lng]}
            locationLabel={location.label}
            weightKg={weightKg}
            burnTargetKcal={rec?.burn_target_kcal || 0}
            savedRoutes={savedRoutes}
            onRoutesChanged={async () => {
              const r = await api
                .getActivityRoutes()
                .catch(() => ({ items: [] as ActivityRoute[] }));
              setSavedRoutes(r.items);
            }}
            onFollowRoute={(r) => {
              setGuideRoute(r);
              setActivityType(r.activityType);
              setSessionTitle(r.name);
              setTab("record");
              toast(
                `Rute "${r.name}" dipasang di peta live! Klik Mulai rekam saat siap.`,
                "success"
              );
            }}
            onRouteLoggedAsSession={async (saved) => {
              setJustSavedSession(saved);
              setShareSession(saved);
              setTab("history");
              await fetchAll();
            }}
            onNotify={toast}
          />
        )}

        {/* TAB 3: QUICK MANUAL / INDOOR LOG */}
        {tab === "manual" && (
          <Card className="max-w-2xl">
            <CardHeader
              title="Catat aktivitas manual / indoor"
              description={`Untuk treadmill, gym, atau aktivitas tanpa GPS. Dihitung otomatis sesuai berat profil (${Math.round(weightKg)} kg).`}
            />

            <form onSubmit={handleSaveManual} className="space-y-4">
              <div>
                <p className="mb-2 text-[12px] font-semibold text-ink-700">
                  Jenis olahraga
                </p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Jenis olahraga manual">
                  {MANUAL_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={manualType === t}
                      onClick={() => setManualType(t)}
                      className={`press inline-flex h-9 items-center rounded-full px-3.5 text-[12px] font-semibold transition-colors cursor-pointer ${FOCUS} ${
                        manualType === t
                          ? "bg-forest text-white"
                          : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
                      }`}
                    >
                      {ACTIVITY_META[t].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="manual-duration"
                    className="mb-1.5 block text-[12px] font-semibold text-ink-700"
                  >
                    Durasi (menit)
                  </label>
                  <input
                    id="manual-duration"
                    type="number"
                    min={1}
                    max={720}
                    required
                    value={manualMinutes}
                    onChange={(e) => setManualMinutes(e.target.value)}
                    className={`num ${FIELD}`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="manual-distance"
                    className="mb-1.5 block text-[12px] font-semibold text-ink-700"
                  >
                    Jarak (km, opsional)
                  </label>
                  <input
                    id="manual-distance"
                    type="number"
                    min={0}
                    max={250}
                    step={0.1}
                    value={manualKm}
                    onChange={(e) => setManualKm(e.target.value)}
                    placeholder="mis. 3.5"
                    className={`num ${FIELD}`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="manual-title"
                  className="mb-1.5 block text-[12px] font-semibold text-ink-700"
                >
                  Judul aktivitas (opsional)
                </label>
                <input
                  id="manual-title"
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="mis. Treadmill sore habis makan nasi padang"
                  className={FIELD}
                />
              </div>

              <div>
                <label
                  htmlFor="manual-notes"
                  className="mb-1.5 block text-[12px] font-semibold text-ink-700"
                >
                  Catatan (opsional)
                </label>
                <input
                  id="manual-notes"
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="mis. Badan terasa jauh lebih segar"
                  className={FIELD}
                />
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-brand-soft/65 px-4 py-3">
                <span className="text-[13px] font-medium text-ink-800">
                  Estimasi kalori terbakar
                </span>
                <span className="num text-[18px] font-semibold text-forest">
                  ~{manualEstimatedKcal} kkal
                </span>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={savingManual}
                className="w-full"
              >
                {savingManual ? (
                  <Loader2
                    className="h-4 w-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                Simpan aktivitas
              </Button>
            </form>
          </Card>
        )}

        {/* TAB 4: ACTIVITY HISTORY & SHARE STUDIO */}
        {tab === "history" && (
          <section className="space-y-4" aria-label="Riwayat aktivitas">
            {history && history.summary.total_sessions > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <StatCard
                  icon={Activity}
                  tint="mint"
                  label="Total sesi"
                  value={history.summary.total_sessions}
                  unit="sesi"
                />
                <StatCard
                  icon={Footprints}
                  tint="lime"
                  label="Total jarak"
                  value={history.summary.total_distance_km.toFixed(2)}
                  unit="km"
                />
                <StatCard
                  icon={Flame}
                  tint="teal"
                  label="Total terbakar"
                  value={history.summary.total_calories_burned.toLocaleString("id-ID")}
                  unit="kkal"
                />
                <StatCard
                  icon={Clock}
                  tint="sky"
                  label="Total durasi"
                  value={Math.round(history.summary.total_duration_sec / 60)}
                  unit="mnt"
                />
              </div>
            )}

            {loading && !history ? (
              <div className="space-y-3" aria-hidden="true">
                <div className="skeleton h-28 !rounded-3xl" />
                <div className="skeleton h-28 !rounded-3xl" />
              </div>
            ) : !history || history.items.length === 0 ? (
              <Card className="py-10 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-deep">
                  <Footprints className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-base font-semibold text-ink-950">
                  Belum ada aktivitas terekam
                </h3>
                <p className="mx-auto mt-1 max-w-md text-sm text-ink-600">
                  Mulai rekam lari GPS, gambar rute sendiri, atau catat jalan
                  cepat pertamamu untuk menyeimbangkan asupan harian.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Button variant="primary" size="sm" onClick={() => setTab("record")}>
                    Rekam GPS sekarang
                  </Button>
                  <Button variant="secondary" size="sm" onClick={openSampleStudio}>
                    <Sparkles className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    Pratinjau kartu foto
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="space-y-3">
                {history.items.map((item) => {
                  const isExpanded = expandedId === item.id;
                  const hasPts = item.route_points && item.route_points.length >= 2;
                  const confirming = confirmDeleteId === item.id;
                  const busy = deletingId === item.id;

                  return (
                    <Card key={item.id} tight className="space-y-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                          {hasPts ? (
                            <div className="shrink-0 rounded-2xl bg-canvas p-1 ring-1 ring-ink-100">
                              <RouteMiniPreview
                                points={item.route_points}
                                className="h-16 w-16"
                              />
                            </div>
                          ) : (
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-deep">
                              <Footprints className="h-6 w-6" aria-hidden="true" />
                            </span>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-deep">
                                {item.activity_label}
                              </span>
                              <span className="text-[12px] text-ink-500">
                                {new Date(item.started_at).toLocaleDateString(
                                  "id-ID",
                                  {
                                    weekday: "short",
                                    day: "numeric",
                                    month: "short",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  }
                                )}
                              </span>
                              {item.location_label && (
                                <span className="inline-flex items-center gap-0.5 text-[12px] text-ink-500">
                                  <MapPin className="h-3 w-3" aria-hidden="true" />
                                  {item.location_label}
                                </span>
                              )}
                            </div>

                            <h3 className="mt-1 truncate text-base font-semibold text-ink-950">
                              {item.title}
                            </h3>

                            <div className="num mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] text-ink-700">
                              {item.distance_km > 0 && (
                                <span className="font-semibold text-ink-950">
                                  {item.distance_km.toFixed(2)} km
                                </span>
                              )}
                              <span>{formatDurationClock(item.moving_sec)}</span>
                              {item.avg_pace_sec_per_km && (
                                <span className="font-semibold text-brand-deep">
                                  {formatPaceWithUnit(item.avg_pace_sec_per_km)}
                                </span>
                              )}
                              <span className="font-semibold text-ink-950">
                                {item.calories_burned} kkal
                              </span>
                              {item.elevation_gain_m > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-ink-500">
                                  <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
                                  +{Math.round(item.elevation_gain_m)} m
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setShareSession(item)}
                          >
                            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                            Kartu foto
                          </Button>
                          {hasPts && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                setExpandedId(isExpanded ? null : item.id)
                              }
                            >
                              {isExpanded ? "Tutup peta" : "Lihat peta"}
                            </Button>
                          )}
                          {confirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteSession(item.id)}
                                aria-label={`Ya, hapus ${item.title}`}
                                className="press inline-flex h-9 items-center rounded-full bg-coral-deep px-3 text-[12px] font-semibold text-white hover:brightness-95 cursor-pointer disabled:opacity-60"
                              >
                                {busy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                                ) : (
                                  "Ya, hapus"
                                )}
                              </button>
                              <IconButton
                                label="Batal hapus"
                                disabled={busy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="!h-9 !w-9"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </IconButton>
                            </div>
                          ) : (
                            <IconButton
                              label={`Hapus ${item.title}`}
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="hover:text-coral-deep"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </IconButton>
                          )}
                        </div>
                      </div>

                      {item.notes && (
                        <p className="rounded-2xl bg-ink-50 px-3.5 py-2 text-[12px] text-ink-700">
                          {item.notes}
                        </p>
                      )}

                      {isExpanded && hasPts && (
                        <div className="space-y-3 border-t border-ink-100 pt-3">
                          <RunMap
                            points={item.route_points}
                            heightClass="h-64"
                          />
                          {item.splits && item.splits.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[12px] font-semibold text-ink-900">
                                Split per kilometer
                              </p>
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {item.splits.map((sp) => (
                                  <div
                                    key={sp.km}
                                    className="flex items-center justify-between rounded-2xl bg-ink-50 px-3 py-2 text-[12px]"
                                  >
                                    <span className="font-medium text-ink-600">
                                      KM {sp.km}
                                    </span>
                                    <span className="num font-semibold text-ink-950">
                                      {formatPaceWithUnit(sp.pace_sec_per_km)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {shareSession && (
        <ShareCardStudio
          session={shareSession}
          open={Boolean(shareSession)}
          onClose={() => setShareSession(null)}
          surplusKcal={rec?.burn_target_kcal || 0}
          onNotify={toast}
        />
      )}
    </AppShell>
  );
}
