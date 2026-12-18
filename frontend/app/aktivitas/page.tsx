"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import {
  Activity,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Flame,
  Footprints,
  History,
  Loader2,
  LocateFixed,
  MapPin,
  Mountain,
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
  IconButton,
  StatCard,
} from "@/components/ds";
import { RouteBuilderPanel } from "@/components/activity/RouteBuilderPanel";
import { RouteMiniPreview } from "@/components/activity/RouteMiniPreview";
import { RouteGuideCard } from "@/components/activity/RouteGuideCard";
import { analyzeRoute, type RouteGuide } from "@/lib/routeGuide";
import {
  clearActivityDraft,
  loadActivityDraft,
  saveActivityDraft,
  type ActivityDraft,
} from "@/lib/activityDraft";
import { ShareCardStudio } from "@/components/activity/ShareCardStudio";
import { Drawer } from "@/components/admin/Dialogs";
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
  KmSplit,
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
  const [livePos, setLivePos] = useState<{ lat: number; lng: number; acc: number; ts: number } | null>(null);
  const [routeGuide, setRouteGuide] = useState<RouteGuide | null>(null);
  const guideProgressRef = useRef(0);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [sessionTitle, setSessionTitle] = useState("");
  const [sessionNotes, setSessionNotes] = useState("");
  const [savingSession, setSavingSession] = useState(false);
  const [justSavedSession, setJustSavedSession] =
    useState<ActivitySession | null>(null);
  const [draft, setDraft] = useState<ActivityDraft | null>(null);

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
  const livePosRef = useRef<{ lat: number; lng: number; acc: number; ts: number } | null>(null);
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

  // A recording that was never saved (reload, killed phone tab) is offered back.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(loadActivityDraft());
  }, []);

  // Mirror the live recording to storage every 5 s and whenever it pauses, so nothing is lost.
  const liveRef = useRef({ points, distanceM, elevationGainM, elapsedSec, movingSec, activityType });
  useEffect(() => {
    liveRef.current = { points, distanceM, elevationGainM, elapsedSec, movingSec, activityType };
  });
  useEffect(() => {
    if (recState === "idle") return;
    const persist = () =>
      saveActivityDraft({ ...liveRef.current, startedAt: startedAtRef.current });
    persist();
    const id = window.setInterval(persist, 5000);
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", persist);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", persist);
    };
  }, [recState]);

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

  // Guidance for the followed route: recomputed on every GPS fix. The previous progress is kept so
  // loop routes (start = finish) do not jump to the wrong end.
  useEffect(() => {
    if (!guideRoute || !livePos) {
      guideProgressRef.current = 0;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRouteGuide(null);
      return;
    }
    const next = analyzeRoute(guideRoute.points, livePos, guideProgressRef.current);
    if (next) guideProgressRef.current = next.progressM;
    setRouteGuide(next);
  }, [guideRoute, livePos]);

  // Passive live GPS lock while idle on Record or Routes tab so the user immediately sees
  // their pulsing blue dot on the map before pressing MULAI.
  useEffect(() => {
    if (recState !== "idle" || (tab !== "record" && tab !== "routes")) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          acc: pos.coords.accuracy,
          ts: pos.timestamp,
        };
        livePosRef.current = next;
        setLivePos(next);
        setGpsAccuracy(Math.round(pos.coords.accuracy));
        setGpsError(null);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            "Izin lokasi ditolak. Aktifkan izin GPS di browser agar titik & jalur lari terlihat di peta."
          );
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );

    return () => {
      navigator.geolocation.clearWatch(id);
    };
  }, [recState, tab]);

  const startRecording = (overrideType?: ActivityType) => {
    if (overrideType) {
      setActivityType(overrideType);
      activityTypeRef.current = overrideType;
    }
    setSaveSheetOpen(false);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Browser ini tidak mendukung GPS Geolocation.");
      return;
    }

    setTab("record");
    setJustSavedSession(null);
    setGpsError(null);
    setDistanceM(0);
    setElevationGainM(0);
    setElapsedSec(0);
    setMovingSec(0);
    lastRefAltRef.current = null;
    startedAtRef.current = new Date().toISOString();

    // Seed initial Start point immediately if we already have a passive GPS lock
    const existing = livePosRef.current;
    if (existing && existing.acc <= 250) {
      const seedPt: TrackPoint = {
        lat: existing.lat,
        lng: existing.lng,
        alt: null,
        acc: existing.acc,
        ts: existing.ts,
      };
      lastKeptPointRef.current = seedPt;
      setPoints([seedPt]);
    } else {
      lastKeptPointRef.current = null;
      setPoints([]);
    }

    setRecState("recording");
    recStateRef.current = "recording";
    acquireWakeLock();

    stopGpsWatch();
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, altitude, accuracy } = pos.coords;
        const nextLive = { lat: latitude, lng: longitude, acc: accuracy, ts: pos.timestamp };
        livePosRef.current = nextLive;
        setLivePos(nextLive);
        setGpsAccuracy(Math.round(accuracy));

        if (recStateRef.current !== "recording") return;

        const prev = lastKeptPointRef.current;
        const maxAcc = prev ? 120 : 250;
        if (accuracy > maxAcc) {
          setGpsError(
            `Sinyal GPS lemah (±${Math.round(accuracy)}m). Pindah ke area terbuka agar jalur terekam akurat.`
          );
          return;
        }
        setGpsError(null);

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

        if (!prev) {
          lastKeptPointRef.current = pt;
          if (pt.alt !== null && pt.alt !== undefined) {
            lastRefAltRef.current = pt.alt;
          }
          setPoints([pt]);
          return;
        }

        const segM = haversineMeters(prev.lat, prev.lng, pt.lat, pt.lng);
        const minSegM = accuracy <= 25 ? 1.5 : 3.0;
        if (segM < minSegM) return;

        const dtSec = Math.max(0.5, (pt.ts - prev.ts) / 1000);
        const maxSpeed = ACTIVITY_META[activityTypeRef.current].maxSpeedMps;
        if (segM / dtSec > maxSpeed && segM > 30) return;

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
  const [saveSheetOpen, setSaveSheetOpen] = useState(false);
  const [sportSheetOpen, setSportSheetOpen] = useState(false);

  const restoreDraft = () => {
    if (!draft) return;
    stopGpsWatch();
    setActivityType(draft.activityType);
    activityTypeRef.current = draft.activityType;
    startedAtRef.current = draft.startedAt;
    lastKeptPointRef.current = draft.points[draft.points.length - 1] ?? null;
    setPoints(draft.points);
    setDistanceM(draft.distanceM);
    setElevationGainM(draft.elevationGainM);
    setElapsedSec(draft.elapsedSec);
    setMovingSec(draft.movingSec);
    setJustSavedSession(null);
    setTab("record");
    setRecState("paused");
    recStateRef.current = "paused";
    setSaveSheetOpen(true);
    setDraft(null);
  };

  const discardDraft = () => {
    clearActivityDraft();
    setDraft(null);
  };

  const discardRecording = () => {
    clearActivityDraft();
    stopGpsWatch();
    releaseWakeLock();
    setRecState("idle");
    setConfirmDiscard(false);
    setSaveSheetOpen(false);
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

      clearActivityDraft();
      setRecState("idle");
      setSaveSheetOpen(false);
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
          ? `${err.message} Data rekaman aman — tekan Simpan aktivitas untuk coba lagi.`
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
      actionBesideTitle
      action={
        <Button
          variant="secondary"
          size="md"
          onClick={openSampleStudio}
          aria-label="Coba studio foto"
          className="max-sm:h-10 max-sm:w-10 max-sm:px-0"
        >
          <Camera className="h-4 w-4 text-brand" aria-hidden="true" />
          <span className="hidden sm:inline">Coba studio foto</span>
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

        {/* Unsaved recording found in storage */}
        {draft && recState === "idle" && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-3xl bg-lime-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div>
              <p className="text-[15px] font-semibold text-ink-950">Ada rekaman yang belum tersimpan</p>
              <p className="mt-0.5 text-sm text-ink-700">
                {ACTIVITY_META[draft.activityType].label} · {(draft.distanceM / 1000).toFixed(2)} km ·{" "}
                {formatDurationClock(draft.movingSec)}. Simpan sekarang supaya masuk Riwayat.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="primary" size="sm" onClick={restoreDraft}>
                Simpan rekaman
              </Button>
              <Button variant="secondary" size="sm" onClick={discardDraft}>
                Buang
              </Button>
            </div>
          </div>
        )}

        {/* Just Saved Session Banner */}
        {justSavedSession && tab !== "record" && (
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

        {/* Mode tabs: four equal columns so nothing is cut off at 390px */}
        <div
          role="tablist"
          aria-label="Mode aktivitas"
          className="grid grid-cols-4 gap-1 rounded-full bg-ink-100/70 p-1 sm:inline-grid sm:w-auto sm:min-w-[520px]"
        >
          {(
            [
              { value: "record", label: "Rekam", Icon: Radio, count: undefined },
              {
                value: "routes",
                label: "Rute",
                Icon: RouteIcon,
                count: savedRoutes.length > 0 ? savedRoutes.length : undefined,
              },
              { value: "manual", label: "Manual", Icon: Plus, count: undefined },
              {
                value: "history",
                label: "Riwayat",
                Icon: History,
                count: history?.items.length || undefined,
              },
            ] as { value: TabKey; label: string; Icon: typeof Radio; count?: number }[]
          ).map(({ value, label, Icon, count }) => {
            const active = tab === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(value)}
                className={`press relative inline-flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-[12.5px] font-semibold transition-colors cursor-pointer ${FOCUS} ${
                  active
                    ? "bg-surface text-ink-950 shadow-[0_1px_3px_rgba(15,41,30,0.12)]"
                    : "text-ink-600 hover:text-ink-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 max-[360px]:hidden" aria-hidden="true" />
                <span className="truncate">{label}</span>
                {count !== undefined && (
                  <span className="num rounded-full bg-ink-100 px-1.5 text-[10px] leading-4 text-ink-600 max-sm:hidden">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: RECORD. Idle = map with a round start button (like common run apps).
            While recording or paused, a full-screen recorder takes over (see below). */}
        {tab === "record" && recState === "idle" && justSavedSession && (
          <section
            aria-label="Ringkasan aktivitas"
            className="-mx-4 overflow-hidden bg-surface sm:mx-0 sm:rounded-3xl sm:shadow-card"
          >
            {justSavedSession.route_points.length >= 2 && (
              <RunMap
                points={justSavedSession.route_points}
                heightClass="h-[40dvh] min-h-[240px] sm:h-[360px]"
                frameClass=""
                zoomControl={false}
              />
            )}
            <div
              className={`relative z-10 space-y-5 bg-surface px-5 pb-6 pt-5 sm:px-6 ${
                justSavedSession.route_points.length >= 2 ? "-mt-6 rounded-t-[28px]" : ""
              }`}
            >
              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-brand-deep">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Aktivitas tersimpan
                </p>
                <h2 className="mt-1 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">
                  {justSavedSession.title}
                </h2>
                <p className="mt-0.5 text-[12px] text-ink-500">
                  {justSavedSession.activity_label}
                  {justSavedSession.location_label ? ` · ${justSavedSession.location_label}` : ""}
                </p>
              </div>

              <dl className="grid grid-cols-3 gap-y-4 border-y border-ink-100 py-4">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Jarak</dt>
                  <dd className="num mt-1 text-[22px] font-semibold text-ink-950">
                    {justSavedSession.distance_km.toFixed(2)}
                    <span className="ml-0.5 text-[12px] font-normal text-ink-500">km</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                    {justSavedSession.activity_type === "cycle" ? "Kecepatan" : "Pace"}
                  </dt>
                  <dd className="num mt-1 text-[22px] font-semibold text-ink-950">
                    {justSavedSession.activity_type === "cycle"
                      ? (justSavedSession.avg_speed_kmh ?? 0).toFixed(1)
                      : formatPaceWithUnit(justSavedSession.avg_pace_sec_per_km).replace(" /km", "")}
                    <span className="ml-0.5 text-[12px] font-normal text-ink-500">
                      {justSavedSession.activity_type === "cycle" ? "km/j" : "/km"}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Waktu</dt>
                  <dd className="num mt-1 text-[22px] font-semibold text-ink-950">
                    {formatDurationClock(justSavedSession.moving_sec)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Kalori</dt>
                  <dd className="num mt-1 text-[18px] font-semibold text-ink-950">
                    {justSavedSession.calories_burned}
                    <span className="ml-0.5 text-[12px] font-normal text-ink-500">kkal</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Elevasi</dt>
                  <dd className="num mt-1 text-[18px] font-semibold text-ink-950">
                    {Math.round(justSavedSession.elevation_gain_m)}
                    <span className="ml-0.5 text-[12px] font-normal text-ink-500">m</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Total</dt>
                  <dd className="num mt-1 text-[18px] font-semibold text-ink-950">
                    {formatDurationClock(justSavedSession.duration_sec)}
                  </dd>
                </div>
              </dl>

              {justSavedSession.splits && justSavedSession.splits.length > 0 && (
                <SplitsTable splits={justSavedSession.splits} />
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => setShareSession(justSavedSession)}
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Kartu foto
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => setJustSavedSession(null)}
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Rekam lagi
                </Button>
              </div>
            </div>
          </section>
        )}

        {tab === "record" && !(recState === "idle" && justSavedSession) && (
          <section
            aria-label="Rekam aktivitas"
            className="-mx-4 overflow-hidden bg-surface sm:mx-0 sm:rounded-3xl sm:shadow-card"
          >
            <div className="relative">
              {recState === "idle" && (
                <RunMap
                  points={points}
                  guidePoints={guideRoute?.points}
                  guidePassed={routeGuide?.passed}
                  guideTarget={routeGuide && routeGuide.state !== "on" && routeGuide.state !== "arrived" ? routeGuide.target : null}
                  currentLocation={livePos}
                  center={[location.lat, location.lng]}
                  recenterNonce={recenterNonce}
                  heightClass="h-[52dvh] min-h-[320px] max-h-[560px] sm:h-[440px]"
                  frameClass=""
                  zoomControl={false}
                />
              )}
              {recState === "idle" && (
                <button
                  type="button"
                  onClick={() => setRecenterNonce((n) => n + 1)}
                  aria-label="Pusatkan peta ke posisi saya"
                  title="Pusatkan ke posisi saya"
                  className={`press absolute right-3 bottom-9 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-surface/95 text-ink-900 shadow-card ring-1 ring-ink-100 hover:bg-surface cursor-pointer ${FOCUS}`}
                >
                  <LocateFixed className="h-[18px] w-[18px] text-brand" aria-hidden="true" />
                </button>
              )}
              <div className="pointer-events-none absolute inset-x-3 top-3 z-10 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface/95 px-3 text-[12px] font-semibold text-ink-900 shadow-card">
                    <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    <span className="max-w-[180px] truncate">{location.label}</span>
                  </span>
                  {gpsAccuracy !== null && (
                    <span className={`inline-flex h-8 items-center rounded-full px-3 text-[12px] font-semibold shadow-card ${
                      gpsAccuracy <= 20 ? "bg-brand-soft text-brand-deep" : "bg-coral-soft text-coral-deep"
                    }`}>
                      GPS ±{gpsAccuracy}m
                    </span>
                  )}
                </div>
                {gpsError && (
                  <p role="alert" className="pointer-events-auto rounded-2xl bg-coral-soft/95 px-4 py-2.5 text-[13px] text-ink-900 shadow-card">
                    {gpsError}
                  </p>
                )}
                {guideRoute && (
                  <RouteGuideCard
                    name={guideRoute.name}
                    guide={routeGuide}
                    gpsDenied={Boolean(gpsError)}
                    onClose={() => setGuideRoute(null)}
                  />
                )}
              </div>
            </div>

            {/* Start bar: sport picker, big round start, route shortcut */}
            <div className="relative z-10 -mt-6 rounded-t-[28px] bg-surface px-5 pb-5 pt-5 sm:px-6">
              <div className="grid grid-cols-3 items-center">
                <button
                  type="button"
                  onClick={() => setSportSheetOpen(true)}
                  className={`press flex flex-col items-center gap-1 justify-self-start cursor-pointer ${FOCUS} rounded-2xl`}
                  aria-label={`Jenis olahraga: ${ACTIVITY_META[activityType].label}. Ganti`}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink-50 text-ink-900 ring-1 ring-ink-100">
                    <Footprints className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="max-w-[96px] truncate text-[11px] font-semibold text-ink-700">
                    {ACTIVITY_META[activityType].label}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={savingSession}
                  onClick={() => startRecording()}
                  aria-label={`Mulai rekam ${ACTIVITY_META[activityType].label}`}
                  className={`press mx-auto flex h-[84px] w-[84px] flex-col items-center justify-center rounded-full bg-forest text-white shadow-float transition-transform hover:brightness-110 disabled:opacity-60 cursor-pointer ${FOCUS}`}
                >
                  <Play className="h-7 w-7 translate-x-0.5 fill-current" aria-hidden="true" />
                  <span className="mt-0.5 text-[11px] font-semibold tracking-[0.06em]">MULAI</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab("routes")}
                  className={`press flex flex-col items-center gap-1 justify-self-end cursor-pointer ${FOCUS} rounded-2xl`}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink-50 text-ink-900 ring-1 ring-ink-100">
                    <RouteIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-semibold text-ink-700">Rute</span>
                </button>
              </div>
              <p className="mt-4 text-center text-[11px] leading-relaxed text-ink-500">
                Biarkan halaman ini tetap terbuka selama berolahraga supaya jalurmu terekam utuh.
              </p>
            </div>
          </section>
        )}

        {/* Full-screen recorder while a session is running or paused */}
        {recState !== "idle" && createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Sedang merekam aktivitas"
            className="fixed inset-0 z-40 flex flex-col bg-surface"
          >
            <div className="relative min-h-0 flex-1">
              <RunMap
                points={points}
                guidePoints={guideRoute?.points}
                guidePassed={routeGuide?.passed}
                guideTarget={routeGuide && routeGuide.state !== "on" && routeGuide.state !== "arrived" ? routeGuide.target : null}
                currentLocation={livePos}
                center={[location.lat, location.lng]}
                recenterNonce={recenterNonce}
                live={recState === "recording"}
                heightClass="h-full"
                frameClass=""
                zoomControl={false}
              />
              <button
                type="button"
                onClick={() => setRecenterNonce((n) => n + 1)}
                aria-label="Pusatkan peta ke posisi saya"
                title="Pusatkan ke posisi saya"
                className={`press absolute right-3 bottom-10 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-surface/95 text-ink-900 shadow-card ring-1 ring-ink-100 hover:bg-surface cursor-pointer ${FOCUS}`}
              >
                <LocateFixed className="h-5 w-5 text-brand" aria-hidden="true" />
              </button>
              <div className="pointer-events-none absolute inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-10 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold shadow-card ${
                    recState === "recording" ? "bg-forest text-white" : "bg-surface text-ink-900"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      recState === "recording" ? "bg-lime animate-pulse motion-reduce:animate-none" : "bg-ink-400"
                    }`}
                    aria-hidden="true"
                  />
                  {recState === "recording" ? "Merekam" : "Dijeda"} · {ACTIVITY_META[activityType].label}
                </span>
                <span className="flex items-center gap-1.5">
                  {gpsAccuracy !== null && (
                    <span className={`inline-flex h-9 items-center rounded-full px-3 text-[12px] font-semibold shadow-card ${
                      gpsAccuracy <= 20 ? "bg-brand-soft text-brand-deep" : "bg-coral-soft text-coral-deep"
                    }`}>
                      GPS ±{gpsAccuracy}m
                    </span>
                  )}
                </span>
              </div>
              {guideRoute && (
                <RouteGuideCard
                  name={guideRoute.name}
                  guide={routeGuide}
                  gpsDenied={Boolean(gpsError)}
                  onClose={() => setGuideRoute(null)}
                  className="absolute inset-x-3 top-[calc(max(12px,env(safe-area-inset-top))+48px)] z-10"
                />
              )}
              {gpsError && !guideRoute && (
                <p role="alert" className="absolute inset-x-3 top-[calc(max(12px,env(safe-area-inset-top))+44px)] z-10 rounded-2xl bg-coral-soft/95 px-4 py-2.5 text-[13px] text-ink-900 shadow-card">
                  {gpsError}
                </p>
              )}
            </div>

            <div className="relative z-10 -mt-6 rounded-t-[28px] bg-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-5 shadow-[0_-8px_24px_rgba(15,41,30,0.08)]">
              <dl className="mx-auto max-w-md">
                <div className="text-center">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Waktu</dt>
                  <dd className="num mt-0.5 text-[48px] font-semibold leading-none tracking-[-0.03em] text-ink-950">
                    {formatDurationClock(movingSec)}
                  </dd>
                </div>
                <div className="mt-4 grid grid-cols-2 divide-x divide-ink-100 border-t border-ink-100 pt-4 text-center">
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                      {activityType === "cycle" ? "Kecepatan (km/j)" : "Pace (/km)"}
                    </dt>
                    <dd className="num mt-0.5 text-[34px] font-semibold leading-none tracking-[-0.02em] text-ink-950">
                      {activityType === "cycle"
                        ? liveSpeedKmh
                          ? liveSpeedKmh.toFixed(1)
                          : "--.-"
                        : formatPaceWithUnit(livePaceSecPerKm).replace(" /km", "")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Jarak (km)</dt>
                    <dd className="num mt-0.5 text-[34px] font-semibold leading-none tracking-[-0.02em] text-ink-950">
                      {liveDistanceKm.toFixed(2)}
                    </dd>
                  </div>
                </div>
                <p className="num mt-3 text-center text-[12px] text-ink-500">
                  {liveCalories} kkal · elevasi +{Math.round(elevationGainM)} m
                  {wakeLockActive ? " · layar tetap menyala" : ""}
                </p>
              </dl>

              <div className="mx-auto mt-5 flex max-w-md items-start justify-center gap-8">
                {recState === "recording" ? (
                  <button
                    type="button"
                    onClick={togglePause}
                    className={`press flex flex-col items-center gap-1.5 cursor-pointer rounded-2xl ${FOCUS}`}
                  >
                    <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-forest text-white shadow-float">
                      <Pause className="h-7 w-7 fill-current" aria-hidden="true" />
                    </span>
                    <span className="text-[12px] font-semibold text-ink-800">Jeda</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={togglePause}
                      className={`press flex flex-col items-center gap-1.5 cursor-pointer rounded-2xl ${FOCUS}`}
                    >
                      <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-surface text-forest ring-2 ring-forest">
                        <Play className="h-7 w-7 translate-x-0.5 fill-current" aria-hidden="true" />
                      </span>
                      <span className="text-[12px] font-semibold text-ink-800">Lanjutkan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSaveSheetOpen(true)}
                      className={`press flex flex-col items-center gap-1.5 cursor-pointer rounded-2xl ${FOCUS}`}
                    >
                      <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-forest text-white shadow-float">
                        <Square className="h-6 w-6 fill-current" aria-hidden="true" />
                      </span>
                      <span className="text-[12px] font-semibold text-ink-800">Selesai</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Save screen */}
            {saveSheetOpen && (
              <div className="absolute inset-0 z-20 flex flex-col bg-surface" role="dialog" aria-modal="true" aria-labelledby="save-activity-title">
                <div className="grid grid-cols-[44px_1fr_44px] items-center border-b border-ink-100 px-3 pb-2 pt-[max(10px,env(safe-area-inset-top))]">
                  <IconButton
                    label="Kembali, lanjutkan rekam"
                    onClick={() => {
                      setSaveSheetOpen(false);
                      setConfirmDiscard(false);
                    }}
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </IconButton>
                  <h2 id="save-activity-title" className="text-center text-[16px] font-semibold text-ink-950">
                    Simpan aktivitas
                  </h2>
                  <span aria-hidden="true" />
                </div>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
                  <dl className="grid grid-cols-3 rounded-3xl bg-ink-50 px-2 py-3.5 text-center">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Jarak</dt>
                      <dd className="num mt-0.5 text-[20px] font-semibold text-ink-950">{liveDistanceKm.toFixed(2)} <span className="text-[11px] font-normal text-ink-500">km</span></dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Waktu</dt>
                      <dd className="num mt-0.5 text-[20px] font-semibold text-ink-950">{formatDurationClock(movingSec)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Kalori</dt>
                      <dd className="num mt-0.5 text-[20px] font-semibold text-ink-950">{liveCalories}</dd>
                    </div>
                  </dl>

                  <div className="space-y-1.5">
                    <label htmlFor="live-session-title" className="text-[12px] font-semibold text-ink-700">Judul</label>
                    <input
                      id="live-session-title"
                      type="text"
                      value={sessionTitle}
                      onChange={(e) => setSessionTitle(e.target.value)}
                      placeholder={`${ACTIVITY_META[activityType].label} ${new Date().getHours() < 11 ? "Pagi" : new Date().getHours() < 15 ? "Siang" : new Date().getHours() < 18 ? "Sore" : "Malam"}`}
                      className={FIELD}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="live-session-notes" className="text-[12px] font-semibold text-ink-700">Catatan</label>
                    <textarea
                      id="live-session-notes"
                      value={sessionNotes}
                      onChange={(e) => setSessionNotes(e.target.value)}
                      rows={3}
                      placeholder="Gimana rasanya hari ini?"
                      className="w-full resize-none rounded-3xl bg-ink-50 px-4 py-3 text-sm text-ink-950 ring-1 ring-inset ring-ink-100 placeholder:text-ink-500 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[12px] font-semibold text-ink-700">Jenis olahraga</p>
                    <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0" role="group" aria-label="Jenis olahraga">
                      {RECORDABLE_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          aria-pressed={activityType === t}
                          onClick={() => setActivityType(t)}
                          className={`press h-9 rounded-full px-3.5 text-[12px] font-semibold transition-colors cursor-pointer ${FOCUS} ${
                            activityType === t ? "bg-forest text-white" : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
                          }`}
                        >
                          {ACTIVITY_META[t].label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 border-t border-ink-100 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={savingSession}
                    onClick={async () => {
                      await finishAndSave();
                    }}
                    className="w-full"
                  >
                    {savingSession ? (
                      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    Simpan aktivitas
                  </Button>
                  {confirmDiscard ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="danger" size="lg" onClick={discardRecording}>Ya, buang</Button>
                      <Button variant="secondary" size="lg" onClick={() => setConfirmDiscard(false)}>Jangan</Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(true)}
                      className={`press h-11 w-full rounded-full text-[14px] font-semibold text-coral-deep hover:bg-coral-soft cursor-pointer ${FOCUS}`}
                    >
                      Buang aktivitas
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>,
          document.body
        )}

        {/* Sport picker sheet */}
        <Drawer
          open={sportSheetOpen}
          placement="center"
          title="Pilih olahraga"
          onClose={() => setSportSheetOpen(false)}
        >
          <ul className="space-y-1.5" role="list">
            {RECORDABLE_TYPES.map((t) => {
              const active = activityType === t;
              return (
                <li key={t}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setActivityType(t);
                      setSportSheetOpen(false);
                    }}
                    className={`press flex h-12 w-full items-center justify-between rounded-2xl px-4 text-left text-[14px] font-semibold transition-colors cursor-pointer ${FOCUS} ${
                      active ? "bg-forest text-white" : "bg-ink-50 text-ink-900 hover:bg-ink-100"
                    }`}
                  >
                    {ACTIVITY_META[t].label}
                    {active && <CheckCircle2 className="h-4 w-4 text-lime" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </Drawer>

        {/* TAB 2: CUSTOM ROUTE BUILDER */}
        {tab === "routes" && (
          <RouteBuilderPanel
            center={[location.lat, location.lng]}
            currentLocation={livePos}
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
                <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden [&>*]:shrink-0" role="group" aria-label="Jenis olahraga manual">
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

        {/* Nutrition vs movement summary: sits below the recorder so the map stays first on mobile */}
        {loading && !rec ? (
          <div className="skeleton h-36 !rounded-3xl" aria-hidden="true" />
        ) : (
          rec && (
            <section className="space-y-3" aria-label="Keseimbangan kalori dan saran gerak">
              <Card tone="forest">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 max-w-xl space-y-1.5">
                    <p>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/15 px-2.5 py-1 text-[12px] font-semibold text-lime">
                        <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                        {rec.calorie_surplus_kcal > 0
                          ? `Surplus kalori +${rec.calorie_surplus_kcal} kkal`
                          : rec.carbs_surplus_g >= 35
                            ? `Surplus karbo +${Math.round(rec.carbs_surplus_g)} g`
                            : "Keseimbangan gizi & gerak"}
                      </span>
                    </p>
                    <h2 className="text-[17px] font-semibold leading-snug tracking-[-0.02em] text-white sm:text-[22px]">
                      {rec.headline}
                    </h2>
                    <p className="text-[13px] leading-relaxed text-white/80 max-sm:line-clamp-2">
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

function SplitsTable({ splits }: { splits: KmSplit[] }) {
  const fastest = Math.min(...splits.map((sp) => sp.pace_sec_per_km));
  const slowest = Math.max(...splits.map((sp) => sp.pace_sec_per_km));
  return (
    <section aria-label="Split per kilometer">
      <h3 className="text-[14px] font-semibold text-ink-950">Split</h3>
      <table className="mt-2 w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
            <th scope="col" className="w-12 py-1.5 font-semibold">Km</th>
            <th scope="col" className="w-20 py-1.5 font-semibold">Pace</th>
            <th scope="col" className="py-1.5"><span className="sr-only">Perbandingan</span></th>
          </tr>
        </thead>
        <tbody className="num">
          {splits.map((sp) => {
            // Faster km gets a longer bar.
            const span = Math.max(1, slowest - fastest);
            const pct = 45 + ((slowest - sp.pace_sec_per_km) / span) * 55;
            return (
              <tr key={sp.km} className="border-t border-ink-100">
                <td className="py-2 font-medium text-ink-700">{sp.km}</td>
                <td className="py-2 font-semibold text-ink-950">
                  {formatPaceWithUnit(sp.pace_sec_per_km).replace(" /km", "")}
                </td>
                <td className="py-2">
                  <span
                    className={`block h-2.5 rounded-full ${sp.pace_sec_per_km === fastest ? "bg-brand" : "bg-brand/35"}`}
                    style={{ width: `${pct}%` }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
