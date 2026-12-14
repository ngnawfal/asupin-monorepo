"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Bookmark,
  Camera,
  CheckCircle2,
  CornerUpLeft,
  Flame,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Play,
  RotateCcw,
  Route as RouteIcon,
  Trash2,
  Undo2,
} from "lucide-react";
import { RouteMiniPreview } from "@/components/activity/RouteMiniPreview";
import { api, ApiError } from "@/lib/api";
import {
  ACTIVITY_META,
  estimateLiveCalories,
  formatDurationClock,
  haversineMeters,
} from "@/lib/activityFormat";
import type {
  ActivityRoute,
  ActivitySession,
  ActivityType,
  RouteCoord,
  TrackPoint,
} from "@/lib/types";

const RouteBuilderMap = dynamic(
  () =>
    import("@/components/activity/RouteBuilderMap").then(
      (m) => m.RouteBuilderMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-80 sm:h-96 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-xs text-emerald-800">
        Memuat peta Route Builder...
      </div>
    ),
  }
);

const ROUTE_TYPES: ActivityType[] = [
  "run",
  "jog",
  "brisk_walk",
  "walk",
  "cycle",
];

const TYPICAL_SPEED_KMH: Record<ActivityType, number> = {
  walk: 4.5,
  brisk_walk: 5.8,
  jog: 8.0,
  run: 10.0,
  cycle: 17.0,
  workout: 5.0,
};

function totalDistanceM(pts: RouteCoord[]): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    sum += haversineMeters(pts[i - 1].lat, pts[i - 1].lng, pts[i].lat, pts[i].lng);
  }
  return sum;
}

function toTrackPoints(pts: RouteCoord[]): TrackPoint[] {
  const now = Date.now();
  return pts.map((p, i) => ({
    lat: p.lat,
    lng: p.lng,
    ts: now + i * 5000,
  }));
}

interface RouteBuilderPanelProps {
  center: [number, number];
  locationLabel: string;
  weightKg: number;
  burnTargetKcal: number;
  savedRoutes: ActivityRoute[];
  onRoutesChanged: () => Promise<void>;
  onFollowRoute: (route: {
    name: string;
    activityType: ActivityType;
    distanceKm: number;
    points: RouteCoord[];
  }) => void;
  onRouteLoggedAsSession: (session: ActivitySession) => void;
  onNotify: (msg: string, type?: "success" | "error" | "info") => void;
}

export function RouteBuilderPanel({
  center,
  locationLabel,
  weightKg,
  burnTargetKcal,
  savedRoutes,
  onRoutesChanged,
  onFollowRoute,
  onRouteLoggedAsSession,
  onNotify,
}: RouteBuilderPanelProps) {
  const [activityType, setActivityType] = useState<ActivityType>("jog");
  const [routingMode, setRoutingMode] = useState<"road" | "freehand">("road");
  const [waypoints, setWaypoints] = useState<RouteCoord[]>([]);
  const [snappedResult, setSnappedResult] = useState<{
    key: string;
    points: RouteCoord[];
    distanceM: number;
    snapped: boolean;
  } | null>(null);
  const [snappingKey, setSnappingKey] = useState<string | null>(null);

  const [routeName, setRouteName] = useState("");
  const [savingRoute, setSavingRoute] = useState(false);
  const [loggingComplete, setLoggingComplete] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const snapProfile: "foot" | "bike" =
    activityType === "cycle" ? "bike" : "foot";
  const snapKey = useMemo(
    () =>
      routingMode === "road" && waypoints.length >= 2
        ? `${snapProfile}:${waypoints.map((w) => `${w.lat.toFixed(5)},${w.lng.toFixed(5)}`).join(";")}`
        : "",
    [routingMode, snapProfile, waypoints]
  );

  // Async OSRM snap only when in road mode with >= 2 waypoints
  useEffect(() => {
    if (!snapKey) return;
    let cancelled = false;

    api
      .snapActivityRoute(waypoints, snapProfile)
      .then((res) => {
        if (cancelled) return;
        setSnappedResult({
          key: snapKey,
          points: res.route_points,
          distanceM: res.distance_m,
          snapped: res.snapped,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setSnappedResult({
          key: snapKey,
          points: waypoints,
          distanceM: totalDistanceM(waypoints),
          snapped: false,
        });
      })
      .finally(() => {
        if (!cancelled) setSnappingKey(null);
      });

    return () => {
      cancelled = true;
    };
  }, [snapKey, snapProfile, waypoints]);

  const snapping = Boolean(snapKey) && snappedResult?.key !== snapKey && snappingKey === snapKey;
  const activeSnap = snapKey && snappedResult?.key === snapKey ? snappedResult : null;
  const activePolyline =
    activeSnap && activeSnap.points.length >= 2 ? activeSnap.points : waypoints;
  const distanceM = useMemo(() => {
    if (waypoints.length < 2) return 0;
    if (activeSnap) return activeSnap.distanceM;
    return totalDistanceM(waypoints);
  }, [waypoints, activeSnap]);
  const snapFallbackNotice = Boolean(activeSnap && !activeSnap.snapped);

  const handleAddPoint = useCallback((coord: RouteCoord) => {
    setWaypoints((prev) => {
      if (prev.length >= 40) return prev;
      const next = [...prev, coord];
      if (routingMode === "road" && next.length >= 2) {
        setSnappingKey(
          `${snapProfile}:${next.map((w) => `${w.lat.toFixed(5)},${w.lng.toFixed(5)}`).join(";")}`
        );
      }
      return next;
    });
  }, [routingMode, snapProfile]);

  const handleMovePoint = useCallback((idx: number, coord: RouteCoord) => {
    setWaypoints((prev) => {
      const next = prev.map((p, i) => (i === idx ? coord : p));
      if (routingMode === "road" && next.length >= 2) {
        setSnappingKey(
          `${snapProfile}:${next.map((w) => `${w.lat.toFixed(5)},${w.lng.toFixed(5)}`).join(";")}`
        );
      }
      return next;
    });
  }, [routingMode, snapProfile]);

  const handleUndo = () => {
    setWaypoints((prev) => prev.slice(0, -1));
  };

  const handleCloseLoop = () => {
    if (waypoints.length < 2) return;
    const first = waypoints[0];
    const last = waypoints[waypoints.length - 1];
    if (haversineMeters(first.lat, first.lng, last.lat, last.lng) < 10) {
      onNotify("Titik akhir sudah dekat dengan titik Start.", "info");
      return;
    }
    setWaypoints((prev) => [...prev, { lat: first.lat, lng: first.lng }]);
  };

  const handleReset = () => {
    setWaypoints([]);
    setSnappedResult(null);
    setSnappingKey(null);
  };

  const distanceKm = distanceM / 1000;
  const estSec = useMemo(() => {
    if (distanceM < 20) return 0;
    const speed = TYPICAL_SPEED_KMH[activityType] || 8.0;
    return Math.max(30, Math.round((distanceKm / speed) * 3600));
  }, [distanceM, distanceKm, activityType]);

  const estKcal = useMemo(
    () => estimateLiveCalories(activityType, weightKg, estSec, distanceM),
    [activityType, weightKg, estSec, distanceM]
  );

  const handleSaveRoute = async () => {
    if (activePolyline.length < 2) {
      onNotify("Tambahkan minimal 2 titik di peta dulu.", "error");
      return;
    }
    const name =
      routeName.trim() ||
      `Rute ${ACTIVITY_META[activityType].shortLabel} ${distanceKm.toFixed(1)} km`;
    setSavingRoute(true);
    try {
      await api.createActivityRoute({
        name,
        activity_type: activityType,
        routing_mode: routingMode,
        waypoints,
        route_points: activePolyline,
        location_label: locationLabel,
      });
      setRouteName("");
      onNotify(`Rute "${name}" berhasil disimpan!`, "success");
      await onRoutesChanged();
    } catch (err) {
      onNotify(
        err instanceof ApiError ? err.message : "Gagal menyimpan rute.",
        "error"
      );
    } finally {
      setSavingRoute(false);
    }
  };

  const handleLogCompletedRoute = async (
    pts: RouteCoord[],
    act: ActivityType,
    distM: number,
    sec: number,
    title: string
  ) => {
    if (pts.length < 2 || distM < 20) {
      onNotify("Rute terlalu pendek untuk dicatat.", "error");
      return;
    }
    setLoggingComplete(true);
    try {
      const now = Date.now();
      const stepMs = Math.max(1000, Math.round((sec * 1000) / Math.max(1, pts.length - 1)));
      const startedMs = now - sec * 1000;
      const trackPts: TrackPoint[] = pts.map((p, i) => ({
        lat: p.lat,
        lng: p.lng,
        ts: startedMs + i * stepMs,
      }));
      const saved = await api.createActivitySession({
        activity_type: act,
        source: "gps",
        title,
        started_at: new Date(startedMs).toISOString(),
        ended_at: new Date(now).toISOString(),
        duration_sec: Math.max(30, sec),
        moving_sec: Math.max(30, sec),
        distance_m: Math.round(distM),
        route_points: trackPts,
        location_label: locationLabel,
        notes: "Dicatat dari rute buatan sendiri",
      });
      onNotify(
        `Rute selesai dicatat! ${saved.calories_burned} kkal terbakar.`,
        "success"
      );
      onRouteLoggedAsSession(saved);
    } catch (err) {
      onNotify(
        err instanceof ApiError ? err.message : "Gagal mencatat sesi rute.",
        "error"
      );
    } finally {
      setLoggingComplete(false);
    }
  };

  const handleDeleteRoute = async (id: string) => {
    setDeletingId(id);
    try {
      await api.deleteActivityRoute(id);
      onNotify("Rute tersimpan dihapus.", "info");
      await onRoutesChanged();
    } catch (err) {
      onNotify(
        err instanceof ApiError ? err.message : "Gagal menghapus rute.",
        "error"
      );
    } finally {
      setDeletingId(null);
    }
  };

  const loadRouteIntoBuilder = (r: ActivityRoute) => {
    const pts = r.waypoints.length >= 2 ? r.waypoints : r.route_points.slice(0, 20);
    const prof = r.activity_type === "cycle" ? "bike" : "foot";
    const key =
      r.routing_mode === "road" && pts.length >= 2
        ? `${prof}:${pts.map((w) => `${w.lat.toFixed(5)},${w.lng.toFixed(5)}`).join(";")}`
        : "";
    setActivityType(r.activity_type);
    setRoutingMode(r.routing_mode);
    setWaypoints(pts);
    if (key) {
      setSnappedResult({
        key,
        points: r.route_points,
        distanceM: r.distance_m,
        snapped: true,
      });
    } else {
      setSnappedResult(null);
    }
    setRouteName(r.name);
    onNotify(`Rute "${r.name}" dimuat ke peta. Geser pin untuk mengubah!`, "info");
  };

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-emerald-100 p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-emerald-950 text-base flex items-center gap-2">
              <RouteIcon className="h-4 w-4 text-[#1b7a56]" />
              Buat Rute Lari Sendiri
            </h3>
            <p className="text-xs text-emerald-700/80 mt-0.5">
              Tap titik di peta untuk bikin rute (pin bisa digeser). Bisa ikuti
              jalan otomatis atau bebas di lapangan/taman.
            </p>
          </div>

          {/* Routing mode toggle */}
          <div className="inline-flex rounded-xl bg-emerald-50 p-1 border border-emerald-100 shrink-0">
            <button
              type="button"
              onClick={() => setRoutingMode("road")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                routingMode === "road"
                  ? "bg-[#1b7a56] text-white shadow-xs"
                  : "text-emerald-900 hover:bg-emerald-100/70"
              }`}
            >
              Ikuti Jalan
            </button>
            <button
              type="button"
              onClick={() => setRoutingMode("freehand")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                routingMode === "freehand"
                  ? "bg-[#1b7a56] text-white shadow-xs"
                  : "text-emerald-900 hover:bg-emerald-100/70"
              }`}
            >
              Garis Bebas
            </button>
          </div>
        </div>

        {/* Activity Type Pills + Map Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {ROUTE_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActivityType(t)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  activityType === t
                    ? "bg-emerald-950 text-white border-emerald-950"
                    : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                }`}
              >
                {ACTIVITY_META[t].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={waypoints.length === 0}
              onClick={handleUndo}
              className="px-2.5 py-1.5 rounded-xl border border-emerald-200 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              disabled={waypoints.length < 2}
              onClick={handleCloseLoop}
              className="px-2.5 py-1.5 rounded-xl border border-emerald-200 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <CornerUpLeft className="h-3.5 w-3.5" />
              Tutup Loop
            </button>
            <button
              type="button"
              disabled={waypoints.length === 0}
              onClick={handleReset}
              className="px-2.5 py-1.5 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Interactive Map */}
        <RouteBuilderMap
          center={center}
          waypoints={waypoints}
          routePoints={activePolyline}
          onAddPoint={handleAddPoint}
          onMovePoint={handleMovePoint}
        />

        {snapping && (
          <p className="text-xs text-[#1b7a56] flex items-center gap-1.5">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Menyesuaikan jalur mengikuti jalan...
          </p>
        )}
        {snapFallbackNotice && !snapping && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            Server routing jalan sedang sibuk — rute sementara memakai garis
            lurus antar titik (tetap bisa disimpan &amp; dipakai).
          </p>
        )}

        {/* Live Route Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3">
            <p className="text-[11px] text-emerald-800/75 flex items-center gap-1">
              <Footprints className="h-3.5 w-3.5 text-[#1b7a56]" />
              Jarak Rute
            </p>
            <p className="text-xl sm:text-2xl font-bold text-emerald-950 tabular-nums mt-0.5">
              {distanceKm.toFixed(2)}{" "}
              <span className="text-xs font-semibold text-emerald-700">km</span>
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3">
            <p className="text-[11px] text-emerald-800/75">Est. Durasi</p>
            <p className="text-xl sm:text-2xl font-bold text-emerald-950 tabular-nums mt-0.5">
              {estSec > 0 ? formatDurationClock(estSec) : "--:--"}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3">
            <p className="text-[11px] text-emerald-800/75 flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              Est. Kalori
            </p>
            <p className="text-xl sm:text-2xl font-bold text-[#1b7a56] tabular-nums mt-0.5">
              ~{estKcal}{" "}
              <span className="text-xs font-semibold text-emerald-700">
                kkal
              </span>
            </p>
          </div>
        </div>

        {/* Nutrition Target Match Banner */}
        {estKcal > 0 && burnTargetKcal > 0 && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200/70 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#1b7a56] shrink-0" />
            <span>
              {estKcal >= burnTargetKcal
                ? `Mantap! Rute ${distanceKm.toFixed(2)} km ini sudah cukup menutup 100% target gerak hari ini (${burnTargetKcal} kkal).`
                : `Rute ini membakar sekitar ${Math.round((estKcal / burnTargetKcal) * 100)}% dari target gerak hari ini (${burnTargetKcal} kkal). Tambah titik lagi bila ingin lebih jauh!`}
            </span>
          </div>
        )}

        {/* Save & Action Controls */}
        <div className="pt-1 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              placeholder={`Nama rute (mis. Loop ${locationLabel.split(",")[0]} ${distanceKm > 0 ? distanceKm.toFixed(1) : "3.0"}K)`}
              className="flex-1 rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]/30"
            />
            <button
              type="button"
              disabled={savingRoute || activePolyline.length < 2}
              onClick={handleSaveRoute}
              className="px-4 py-2.5 rounded-xl bg-white border border-emerald-300 text-emerald-950 hover:bg-emerald-50 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
            >
              {savingRoute ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Bookmark className="h-4 w-4 text-[#1b7a56]" />
              )}
              Simpan Rute
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={activePolyline.length < 2}
              onClick={() =>
                onFollowRoute({
                  name:
                    routeName.trim() ||
                    `Rute ${ACTIVITY_META[activityType].shortLabel} ${distanceKm.toFixed(1)} km`,
                  activityType,
                  distanceKm,
                  points: activePolyline,
                })
              }
              className="flex-1 py-3 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#156546] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-45"
            >
              <Navigation className="h-4 w-4" />
              Ikuti Rute &amp; Rekam GPS
            </button>
            <button
              type="button"
              disabled={loggingComplete || activePolyline.length < 2}
              onClick={() =>
                handleLogCompletedRoute(
                  activePolyline,
                  activityType,
                  distanceM,
                  estSec,
                  routeName.trim() ||
                    `${ACTIVITY_META[activityType].label} ${distanceKm.toFixed(1)} km`
                )
              }
              className="py-3 px-4 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
            >
              {loggingComplete ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              Catat Selesai &amp; Buat Kartu Foto
            </button>
          </div>
        </div>
      </section>

      {/* Saved Routes Library */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-emerald-950 text-sm sm:text-base">
            Rute Tersimpan ({savedRoutes.length})
          </h4>
        </div>

        {savedRoutes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-emerald-100 p-6 text-center text-xs text-emerald-800/75">
            Belum ada rute tersimpan. Gambar rute favoritmu di peta atas lalu
            klik <strong>Simpan Rute</strong> agar bisa dipakai ulang kapan
            saja!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {savedRoutes.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-emerald-50/80 border border-emerald-100 p-1 shrink-0">
                    <RouteMiniPreview
                      points={toTrackPoints(r.route_points)}
                      className="w-16 h-16"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#1b7a56] text-[10px] font-bold">
                        {r.activity_label}
                      </span>
                      <span className="text-[10px] text-emerald-700/75 font-medium">
                        {r.routing_mode === "road" ? "Ikuti Jalan" : "Bebas"}
                      </span>
                    </div>
                    <h5 className="font-bold text-emerald-950 text-sm truncate mt-1">
                      {r.name}
                    </h5>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-emerald-900 mt-1">
                      <span className="font-bold">
                        {r.distance_km.toFixed(2)} km
                      </span>
                      <span>≈ {formatDurationClock(r.estimated_sec)}</span>
                      <span className="font-semibold text-orange-600">
                        ~{r.estimated_kcal} kkal
                      </span>
                    </div>
                    {r.location_label && (
                      <p className="text-[11px] text-emerald-700/75 flex items-center gap-1 mt-1 truncate">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {r.location_label}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={deletingId === r.id}
                    onClick={() => handleDeleteRoute(r.id)}
                    title="Hapus rute"
                    className="p-1.5 rounded-lg text-emerald-700 hover:bg-red-50 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-1 border-t border-emerald-50">
                  <button
                    type="button"
                    onClick={() =>
                      onFollowRoute({
                        name: r.name,
                        activityType: r.activity_type,
                        distanceKm: r.distance_km,
                        points: r.route_points,
                      })
                    }
                    className="flex-1 py-2 px-3 rounded-xl bg-[#1b7a56] hover:bg-[#156546] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Ikuti &amp; Rekam
                  </button>
                  <button
                    type="button"
                    disabled={loggingComplete}
                    onClick={() =>
                      handleLogCompletedRoute(
                        r.route_points,
                        r.activity_type,
                        r.distance_m,
                        r.estimated_sec,
                        r.name
                      )
                    }
                    className="py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b7a56] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Selesai
                  </button>
                  <button
                    type="button"
                    onClick={() => loadRouteIntoBuilder(r)}
                    className="py-2 px-3 rounded-xl border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
