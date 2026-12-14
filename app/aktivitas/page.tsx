"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  Camera,
  CheckCircle2,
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
      <div className="h-72 sm:h-80 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-xs text-emerald-800">
        Memuat peta jalur...
      </div>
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

  // History detail & Share Card Studio
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [shareSession, setShareSession] = useState<ActivitySession | null>(
    null
  );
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
    recStateRef.current = recState;
  }, [recState]);

  useEffect(() => {
    activityTypeRef.current = activityType;
  }, [activityType]);

  const weightKg = profile?.body?.weight_kg || 65;

  const fetchAll = useCallback(async () => {
    setLoading(true);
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
      toast(
        err instanceof ApiError
          ? err.message
          : "Gagal memuat data aktivitas.",
        "error"
      );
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
      })
      .catch((err) => {
        if (cancelled) return;
        toast(
          err instanceof ApiError
            ? err.message
            : "Gagal memuat data aktivitas.",
          "error"
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, isAuthenticated, toast]);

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
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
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
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  // Cleanup on unmount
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
          alt: typeof altitude === "number" && Number.isFinite(altitude) ? altitude : null,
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
        if (segM < 2.5) return; // stationary jitter filter

        const dtSec = Math.max(0.5, (pt.ts - prev.ts) / 1000);
        const maxSpeed = ACTIVITY_META[activityTypeRef.current].maxSpeedMps;
        if (segM / dtSec > maxSpeed && segM > 25) return; // teleport jump filter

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
          setGpsError("Mencari sinyal GPS... pastikan berada di area terbuka.");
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

  const discardRecording = () => {
    stopGpsWatch();
    releaseWakeLock();
    setRecState("idle");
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
    setRecState("idle");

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
        err instanceof ApiError ? err.message : "Gagal menyimpan aktivitas.",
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

  // Live computed metrics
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

  const statusTone =
    rec?.status === "surplus_calories"
      ? "from-amber-500 via-orange-500 to-emerald-700"
      : rec?.status === "surplus_macro"
        ? "from-teal-600 via-[#1b7a56] to-emerald-800"
        : "from-[#1b7a56] via-[#156949] to-[#0f4c34]";

  return (
    <AppShell
      title="Aktivitas & Lari"
      subtitle="Seimbangkan surplus gizi dengan rekam lari GPS ala Strava & kartu foto rute"
      action={
        <button
          type="button"
          onClick={openSampleStudio}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-emerald-200 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
        >
          <Camera className="h-4 w-4 text-[#1b7a56]" />
          Coba Studio Foto
        </button>
      }
    >
      <div className="space-y-6">
        {/* Nutrition-Surplus Exercise Recommendation Banner */}
        {loading && !rec ? (
          <div className="rounded-3xl bg-white border border-emerald-100 p-8 flex items-center justify-center gap-3 text-emerald-800">
            <Loader2 className="h-5 w-5 animate-spin text-[#1b7a56]" />
            <span className="text-sm font-medium">
              Menganalisis keseimbangan gizi hari ini...
            </span>
          </div>
        ) : (
          rec && (
            <section className="space-y-4">
              <div
                className={`rounded-3xl bg-gradient-to-br ${statusTone} text-white p-5 sm:p-6 shadow-sm relative overflow-hidden`}
              >
                <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                  <div className="max-w-xl space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
                      <Zap className="h-3.5 w-3.5" />
                      <span>
                        {rec.calorie_surplus_kcal > 0
                          ? `Surplus Kalori +${rec.calorie_surplus_kcal} kkal`
                          : rec.carbs_surplus_g >= 35
                            ? `Surplus Karbo +${Math.round(rec.carbs_surplus_g)} g`
                            : "Keseimbangan Gizi & Gerak"}
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                      {rec.headline}
                    </h2>
                    <p className="text-sm text-white/90 leading-relaxed">
                      {rec.summary}
                    </p>
                  </div>

                  {/* Net Calorie Snapshot */}
                  <div className="grid grid-cols-3 gap-2.5 shrink-0">
                    <div className="rounded-2xl bg-white/15 backdrop-blur-xs px-3.5 py-2.5 text-center">
                      <p className="text-[11px] text-white/80">Asupan</p>
                      <p className="text-base sm:text-lg font-bold">
                        {rec.consumed_kcal}
                      </p>
                      <p className="text-[10px] text-white/75">kkal</p>
                    </div>
                    <div className="rounded-2xl bg-white/15 backdrop-blur-xs px-3.5 py-2.5 text-center">
                      <p className="text-[11px] text-white/80">Terbakar</p>
                      <p className="text-base sm:text-lg font-bold text-emerald-200">
                        −{rec.burned_today_kcal}
                      </p>
                      <p className="text-[10px] text-white/75">kkal</p>
                    </div>
                    <div className="rounded-2xl bg-white/20 backdrop-blur-xs px-3.5 py-2.5 text-center border border-white/20">
                      <p className="text-[11px] text-white/85">Net Kalori</p>
                      <p className="text-base sm:text-lg font-bold">
                        {rec.net_kcal}
                      </p>
                      <p className="text-[10px] text-white/80">
                        / {rec.target_kcal}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Exercise Medical Guard Notes */}
              {rec.medical_notes.length > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200/80 p-4 space-y-1.5">
                  <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
                    Exercise Medical Guard (Sesuai Profil Medismu)
                  </p>
                  <ul className="space-y-1 text-xs text-amber-900/90 list-disc pl-5">
                    {rec.medical_notes.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 3 Recommended Exercise Options */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {rec.options.map((opt) => (
                  <div
                    key={opt.activity_type}
                    className={`rounded-2xl bg-white p-4 border transition-all flex flex-col justify-between gap-3 ${
                      opt.recommended
                        ? "border-[#1b7a56] ring-1 ring-[#1b7a56]/20 shadow-xs"
                        : "border-emerald-100"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-emerald-950 text-sm">
                          {opt.label}
                        </span>
                        {opt.recommended ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#1b7a56] text-[10px] font-bold">
                            Paling Pas
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-700/75 font-medium">
                            {opt.intensity}
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline gap-3 text-emerald-950">
                        <span className="text-xl font-bold">
                          {opt.duration_min} mnt
                        </span>
                        {opt.estimated_distance_km > 0 && (
                          <span className="text-xs font-semibold text-emerald-700">
                            ≈ {opt.estimated_distance_km} km
                          </span>
                        )}
                        <span className="ml-auto text-xs font-bold text-orange-600">
                          ~{opt.estimated_kcal} kkal
                        </span>
                      </div>

                      <p className="text-xs text-emerald-800/80 leading-relaxed">
                        {opt.reason}
                      </p>
                      <p className="text-[11px] text-emerald-700/70">
                        Target ritme: {opt.target_pace_label}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={recState !== "idle"}
                      onClick={() => startRecording(opt.activity_type)}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                        opt.recommended
                          ? "bg-[#1b7a56] hover:bg-[#156546] text-white"
                          : "bg-emerald-50 hover:bg-emerald-100 text-[#1b7a56]"
                      }`}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Mulai Rekam {opt.label}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )
        )}

        {/* Just Saved Banner with 1-Tap Share Card Studio CTA */}
        {justSavedSession && (
          <div className="rounded-2xl bg-emerald-950 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="font-bold text-sm sm:text-base">
                  {justSavedSession.title} tersimpan!
                </p>
                <p className="text-xs text-emerald-200/90 mt-0.5">
                  {justSavedSession.distance_km.toFixed(2)} km •{" "}
                  {formatDurationClock(justSavedSession.moving_sec)} •{" "}
                  {formatPaceWithUnit(justSavedSession.avg_pace_sec_per_km)} •{" "}
                  {justSavedSession.calories_burned} kkal
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShareSession(justSavedSession)}
              className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              Buat Kartu Foto &amp; Jalur
            </button>
          </div>
        )}

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-emerald-100 w-full sm:w-fit">
          {(
            [
              { key: "record", label: "Rekam GPS Live", icon: Radio },
              {
                key: "routes",
                label: `Buat Rute${savedRoutes.length > 0 ? ` (${savedRoutes.length})` : ""}`,
                icon: RouteIcon,
              },
              { key: "manual", label: "Catat Manual", icon: Plus },
              {
                key: "history",
                label: `Riwayat (${history?.items.length ?? 0})`,
                icon: History,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1b7a56] text-white shadow-xs"
                    : "text-emerald-900/75 hover:bg-emerald-50"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: LIVE GPS RUN RECORDER */}
        {tab === "record" && (
          <section className="bg-white rounded-3xl border border-emerald-100 p-4 sm:p-6 shadow-xs space-y-5">
            {/* Activity Type Pills */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {RECORDABLE_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={recState !== "idle"}
                    onClick={() => setActivityType(t)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-55 ${
                      activityType === t
                        ? "bg-emerald-950 text-white border-emerald-950"
                        : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                    }`}
                  >
                    {ACTIVITY_META[t].label}
                  </button>
                ))}
              </div>

              {/* GPS & WakeLock Status */}
              <div className="flex items-center gap-2 text-[11px] font-medium">
                {gpsAccuracy !== null && (
                  <span
                    className={`px-2.5 py-1 rounded-full border ${
                      gpsAccuracy <= 20
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    GPS ±{gpsAccuracy}m
                  </span>
                )}
                {wakeLockActive && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-[#1b7a56] border border-emerald-200">
                    Layar Aktif
                  </span>
                )}
              </div>
            </div>

            {gpsError && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                {gpsError}
              </div>
            )}

            {guideRoute && (
              <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-sky-950">
                <div className="flex items-center gap-2 min-w-0">
                  <Navigation className="h-4 w-4 text-sky-600 shrink-0" />
                  <span className="truncate">
                    Panduan Rute Aktif: <strong>{guideRoute.name}</strong> (
                    {guideRoute.distanceKm.toFixed(2)} km — garis putus-putus
                    biru)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideRoute(null)}
                  className="p-1 rounded-lg text-sky-700 hover:bg-sky-100 cursor-pointer shrink-0"
                  title="Lepas panduan rute"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Live Map */}
            <RunMap
              points={points}
              guidePoints={guideRoute?.points}
              center={[location.lat, location.lng]}
              live={recState === "recording"}
            />

            {/* Live Strava-style Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
                <p className="text-[11px] font-medium text-emerald-800/75 flex items-center gap-1">
                  <Footprints className="h-3.5 w-3.5 text-[#1b7a56]" />
                  Jarak
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-emerald-950 tabular-nums mt-0.5">
                  {liveDistanceKm.toFixed(2)}
                  <span className="text-xs font-semibold text-emerald-700 ml-1">
                    km
                  </span>
                </p>
              </div>

              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
                <p className="text-[11px] font-medium text-emerald-800/75 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#1b7a56]" />
                  Waktu Gerak
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-emerald-950 tabular-nums mt-0.5">
                  {formatDurationClock(movingSec)}
                </p>
              </div>

              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
                <p className="text-[11px] font-medium text-emerald-800/75 flex items-center gap-1">
                  <Activity className="h-3.5 w-3.5 text-[#1b7a56]" />
                  {activityType === "cycle" ? "Kecepatan" : "Pace Rata-rata"}
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-emerald-950 tabular-nums mt-0.5">
                  {activityType === "cycle"
                    ? liveSpeedKmh
                      ? `${liveSpeedKmh.toFixed(1)}`
                      : "--.-"
                    : formatPaceWithUnit(livePaceSecPerKm).replace(" /km", "")}
                  <span className="text-xs font-semibold text-emerald-700 ml-1">
                    {activityType === "cycle" ? "km/j" : "/km"}
                  </span>
                </p>
              </div>

              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
                <p className="text-[11px] font-medium text-emerald-800/75 flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5 text-orange-500" />
                  Kalori Terbakar
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-emerald-950 tabular-nums mt-0.5">
                  {liveCalories}
                  <span className="text-xs font-semibold text-emerald-700 ml-1">
                    kkal
                  </span>
                </p>
              </div>
            </div>

            {/* Optional title & notes when recording/paused */}
            {recState !== "idle" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  placeholder="Judul aktivitas (opsional, mis. Lari Sore Simpang Lima)"
                  className="rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]/30"
                />
                <input
                  type="text"
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="Catatan singkat (opsional)"
                  className="rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]/30"
                />
              </div>
            )}

            {/* Recorder Controls */}
            <div className="flex flex-wrap items-center gap-3">
              {recState === "idle" ? (
                <button
                  type="button"
                  disabled={savingSession}
                  onClick={() => startRecording()}
                  className="flex-1 sm:flex-initial px-7 py-3.5 rounded-2xl bg-[#1b7a56] hover:bg-[#156546] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Mulai Rekam {ACTIVITY_META[activityType].label}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={togglePause}
                    className={`px-5 py-3.5 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer ${
                      recState === "recording"
                        ? "bg-amber-500 hover:bg-amber-600 text-white"
                        : "bg-[#1b7a56] hover:bg-[#156546] text-white"
                    }`}
                  >
                    {recState === "recording" ? (
                      <>
                        <Pause className="h-4 w-4" /> Jeda
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" /> Lanjut
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={savingSession}
                    onClick={finishAndSave}
                    className="flex-1 sm:flex-initial px-6 py-3.5 rounded-2xl bg-emerald-950 hover:bg-emerald-900 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {savingSession ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Square className="h-4 w-4 fill-current" />
                    )}
                    Selesai &amp; Simpan
                  </button>

                  <button
                    type="button"
                    onClick={discardRecording}
                    className="px-4 py-3.5 rounded-2xl border border-red-200 text-red-600 hover:bg-red-50 font-semibold text-sm cursor-pointer"
                  >
                    Batal
                  </button>
                </>
              )}
            </div>

            <p className="text-[11px] text-emerald-700/75 leading-relaxed">
              Tips GPS Web: biarkan layar browser tetap terbuka saat berlari
              agar sinyal GPS &amp; jalur terekam mulus ({points.length} titik
              rute terekam, elevasi +{Math.round(elevationGainM)} m).{" "}
              {rec?.disclaimer}
            </p>
          </section>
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
                `Rute "${r.name}" dipasang di peta live! Klik Mulai Rekam saat siap berlari.`,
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
          <section className="bg-white rounded-3xl border border-emerald-100 p-5 sm:p-6 shadow-xs max-w-2xl">
            <h3 className="font-bold text-emerald-950 text-base mb-1">
              Catat Aktivitas Manual / Indoor
            </h3>
            <p className="text-xs text-emerald-700/80 mb-5">
              Cocok untuk treadmill, gym, sepeda statis, atau olahraga yang lupa
              direkam GPS. Kalori dihitung otomatis pakai standar MET &amp;
              berat badan profilmu ({Math.round(weightKg)} kg).
            </p>

            <form onSubmit={handleSaveManual} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Jenis Olahraga
                </label>
                <div className="flex flex-wrap gap-2">
                  {MANUAL_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setManualType(t)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                        manualType === t
                          ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                          : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                      }`}
                    >
                      {ACTIVITY_META[t].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    Durasi (menit)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    required
                    value={manualMinutes}
                    onChange={(e) => setManualMinutes(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm font-semibold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    Jarak (km, opsional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={250}
                    step={0.1}
                    value={manualKm}
                    onChange={(e) => setManualKm(e.target.value)}
                    placeholder="mis. 3.5"
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm font-semibold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1">
                  Judul Aktivitas (opsional)
                </label>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="mis. Treadmill sore habis makan nasi padang"
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="mis. Badan terasa jauh lebih enteng"
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]/30"
                />
              </div>

              <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-3.5 flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-900">
                  Estimasi Kalori Terbakar
                </span>
                <span className="text-lg font-bold text-[#1b7a56]">
                  ~{manualEstimatedKcal} kkal
                </span>
              </div>

              <button
                type="submit"
                disabled={savingManual}
                className="w-full py-3 rounded-xl bg-[#1b7a56] hover:bg-[#156546] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingManual ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Simpan Aktivitas
              </button>
            </form>
          </section>
        )}

        {/* TAB 3: ACTIVITY HISTORY & SHARE STUDIO */}
        {tab === "history" && (
          <section className="space-y-4">
            {history && history.summary.total_sessions > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl border border-emerald-100 p-3.5">
                  <p className="text-[11px] text-emerald-700/80">Total Sesi</p>
                  <p className="text-xl font-bold text-emerald-950">
                    {history.summary.total_sessions}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-100 p-3.5">
                  <p className="text-[11px] text-emerald-700/80">Total Jarak</p>
                  <p className="text-xl font-bold text-emerald-950">
                    {history.summary.total_distance_km.toFixed(2)} km
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-100 p-3.5">
                  <p className="text-[11px] text-emerald-700/80">
                    Total Terbakar
                  </p>
                  <p className="text-xl font-bold text-[#1b7a56]">
                    {history.summary.total_calories_burned.toLocaleString("id-ID")}{" "}
                    kkal
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-100 p-3.5">
                  <p className="text-[11px] text-emerald-700/80">
                    Total Durasi
                  </p>
                  <p className="text-xl font-bold text-emerald-950">
                    {Math.round(history.summary.total_duration_sec / 60)} mnt
                  </p>
                </div>
              </div>
            )}

            {!history || history.items.length === 0 ? (
              <div className="bg-white rounded-3xl border border-emerald-100 p-10 text-center space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-[#1b7a56] flex items-center justify-center mx-auto">
                  <Footprints className="h-6 w-6" />
                </div>
                <h3 className="font-bold text-emerald-950 text-base">
                  Belum ada aktivitas terekam
                </h3>
                <p className="text-xs text-emerald-800/75 max-w-md mx-auto">
                  Mulai rekam lari GPS atau catat jalan cepat pertamamu untuk
                  menyeimbangkan asupan harian dan bikin kartu foto rute ala
                  Strava!
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setTab("record")}
                    className="px-4 py-2 rounded-xl bg-[#1b7a56] text-white text-xs font-semibold cursor-pointer"
                  >
                    Rekam GPS Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={openSampleStudio}
                    className="px-4 py-2 rounded-xl bg-emerald-50 text-[#1b7a56] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Lihat Pratinjau Kartu Foto
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {history.items.map((item) => {
                  const isExpanded = expandedId === item.id;
                  const hasPts = item.route_points && item.route_points.length >= 2;
                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          {hasPts ? (
                            <div className="rounded-xl bg-emerald-50/80 border border-emerald-100 p-1 shrink-0">
                              <RouteMiniPreview
                                points={item.route_points}
                                className="w-16 h-16"
                              />
                            </div>
                          ) : (
                            <div className="h-14 w-14 rounded-xl bg-emerald-50 text-[#1b7a56] flex items-center justify-center shrink-0">
                              <Footprints className="h-6 w-6" />
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#1b7a56] text-[10px] font-bold">
                                {item.activity_label}
                              </span>
                              <span className="text-[11px] text-emerald-700/75">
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
                                <span className="text-[11px] text-emerald-700/75 inline-flex items-center gap-0.5">
                                  <MapPin className="h-3 w-3" />
                                  {item.location_label}
                                </span>
                              )}
                            </div>

                            <h4 className="font-bold text-emerald-950 text-base truncate mt-0.5">
                              {item.title}
                            </h4>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-emerald-900 mt-1.5">
                              {item.distance_km > 0 && (
                                <span className="font-bold">
                                  {item.distance_km.toFixed(2)} km
                                </span>
                              )}
                              <span>
                                {formatDurationClock(item.moving_sec)}
                              </span>
                              {item.avg_pace_sec_per_km && (
                                <span className="font-semibold text-[#1b7a56]">
                                  {formatPaceWithUnit(item.avg_pace_sec_per_km)}
                                </span>
                              )}
                              <span className="font-bold text-orange-600">
                                {item.calories_burned} kkal
                              </span>
                              {item.elevation_gain_m > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-emerald-700/80">
                                  <Mountain className="h-3 w-3" />+
                                  {Math.round(item.elevation_gain_m)} m
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setShareSession(item)}
                            className="px-3 py-2 rounded-xl bg-[#1b7a56] hover:bg-[#156546] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Kartu Foto</span>
                          </button>
                          {hasPts && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(isExpanded ? null : item.id)
                              }
                              className="px-2.5 py-2 rounded-xl border border-emerald-200 text-emerald-900 hover:bg-emerald-50 text-xs font-semibold cursor-pointer"
                            >
                              {isExpanded ? "Tutup" : "Peta"}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleDeleteSession(item.id)}
                            title="Hapus sesi"
                            className="p-2 rounded-xl text-emerald-700 hover:bg-red-50 hover:text-red-600 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {item.notes && (
                        <p className="text-xs text-emerald-800/80 bg-emerald-50/50 rounded-xl px-3 py-2">
                          {item.notes}
                        </p>
                      )}

                      {isExpanded && hasPts && (
                        <div className="pt-2 space-y-3 border-t border-emerald-100">
                          <RunMap
                            points={item.route_points}
                            heightClass="h-64"
                          />
                          {item.splits && item.splits.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-bold text-emerald-950">
                                Split per Kilometer
                              </p>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {item.splits.map((sp) => (
                                  <div
                                    key={sp.km}
                                    className="rounded-xl bg-emerald-50/70 px-3 py-2 text-xs flex items-center justify-between"
                                  >
                                    <span className="font-semibold text-emerald-800">
                                      KM {sp.km}
                                    </span>
                                    <span className="font-bold text-emerald-950">
                                      {formatPaceWithUnit(sp.pace_sec_per_km)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Strava-style Share Card Studio Modal */}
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
