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
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { Button, Card, CardHeader, IconButton, Segmented } from "@/components/ds";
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
      <div className="skeleton h-80 sm:h-96 !rounded-2xl" aria-hidden="true" />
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

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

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
  currentLocation?: { lat: number; lng: number } | null;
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
  currentLocation = null,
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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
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

  const snapping =
    Boolean(snapKey) && snappedResult?.key !== snapKey && snappingKey === snapKey;
  const activeSnap =
    snapKey && snappedResult?.key === snapKey ? snappedResult : null;
  const activePolyline =
    activeSnap && activeSnap.points.length >= 2 ? activeSnap.points : waypoints;
  const distanceM = useMemo(() => {
    if (waypoints.length < 2) return 0;
    if (activeSnap) return activeSnap.distanceM;
    return totalDistanceM(waypoints);
  }, [waypoints, activeSnap]);
  const snapFallbackNotice = Boolean(activeSnap && !activeSnap.snapped);

  const handleAddPoint = useCallback(
    (coord: RouteCoord) => {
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
    },
    [routingMode, snapProfile]
  );

  const handleMovePoint = useCallback(
    (idx: number, coord: RouteCoord) => {
      setWaypoints((prev) => {
        const next = prev.map((p, i) => (i === idx ? coord : p));
        if (routingMode === "road" && next.length >= 2) {
          setSnappingKey(
            `${snapProfile}:${next.map((w) => `${w.lat.toFixed(5)},${w.lng.toFixed(5)}`).join(";")}`
          );
        }
        return next;
      });
    },
    [routingMode, snapProfile]
  );

  const handleUndo = () => setWaypoints((prev) => prev.slice(0, -1));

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
      const stepMs = Math.max(
        1000,
        Math.round((sec * 1000) / Math.max(1, pts.length - 1))
      );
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
      setConfirmDeleteId(null);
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
    const pts =
      r.waypoints.length >= 2 ? r.waypoints : r.route_points.slice(0, 20);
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
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Buat rute lari sendiri"
          description="Tap titik di peta untuk membentuk jalur (pin bisa digeser)."
          action={
            <Segmented
              value={routingMode}
              onChange={setRoutingMode}
              label="Mode jalur peta"
              size="sm"
              options={[
                { value: "road", label: "Ikuti jalan" },
                { value: "freehand", label: "Garis bebas" },
              ]}
            />
          }
        />

        {/* Activity Type Pills + Map Toolbar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Jenis olahraga rute">
            {ROUTE_TYPES.map((t) => {
              const active = activityType === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActivityType(t)}
                  className={`press inline-flex h-9 items-center rounded-full px-3.5 text-[12px] font-semibold transition-colors cursor-pointer ${FOCUS} ${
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

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={waypoints.length === 0}
              onClick={handleUndo}
              className={`press inline-flex h-9 items-center gap-1 rounded-full bg-surface px-3 text-[12px] font-semibold text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50 cursor-pointer disabled:opacity-40 ${FOCUS}`}
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo
            </button>
            <button
              type="button"
              disabled={waypoints.length < 2}
              onClick={handleCloseLoop}
              className={`press inline-flex h-9 items-center gap-1 rounded-full bg-surface px-3 text-[12px] font-semibold text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50 cursor-pointer disabled:opacity-40 ${FOCUS}`}
            >
              <CornerUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Tutup loop
            </button>
            <button
              type="button"
              disabled={waypoints.length === 0}
              onClick={handleReset}
              className={`press inline-flex h-9 items-center gap-1 rounded-full bg-coral-soft px-3 text-[12px] font-semibold text-coral-deep hover:brightness-95 cursor-pointer disabled:opacity-40 ${FOCUS}`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <RouteBuilderMap
          center={center}
          currentLocation={currentLocation}
          waypoints={waypoints}
          routePoints={activePolyline}
          onAddPoint={handleAddPoint}
          onMovePoint={handleMovePoint}
        />

        {snapping && (
          <p role="status" className="mt-3 flex items-center gap-1.5 text-[12px] font-medium text-brand">
            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            Menyesuaikan jalur mengikuti jalan…
          </p>
        )}
        {snapFallbackNotice && !snapping && (
          <p className="mt-3 rounded-2xl bg-lime-soft px-3.5 py-2.5 text-[12px] text-ink-800">
            Server routing jalan sedang sibuk — rute sementara memakai garis lurus antar titik
            (tetap bisa disimpan &amp; dipakai).
          </p>
        )}

        {/* Live Route Stats */}
        <dl className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
            <dt className="flex items-center gap-1 text-[11px] font-medium text-ink-600">
              <Footprints className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Jarak rute
            </dt>
            <dd className="num mt-0.5 text-[18px] font-semibold text-ink-950 sm:text-[22px]">
              {distanceKm.toFixed(2)}{" "}
              <span className="text-[12px] font-normal text-ink-600">km</span>
            </dd>
          </div>
          <div className="rounded-2xl bg-ink-50 px-3.5 py-3">
            <dt className="text-[11px] font-medium text-ink-600">Est. durasi</dt>
            <dd className="num mt-0.5 text-[18px] font-semibold text-ink-950 sm:text-[22px]">
              {estSec > 0 ? formatDurationClock(estSec) : "--:--"}
            </dd>
          </div>
          <div className="rounded-2xl bg-brand-soft/65 px-3.5 py-3">
            <dt className="flex items-center gap-1 text-[11px] font-medium text-ink-700">
              <Flame className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
              Est. kalori
            </dt>
            <dd className="num mt-0.5 text-[18px] font-semibold text-forest sm:text-[22px]">
              ~{estKcal}{" "}
              <span className="text-[12px] font-normal text-ink-700">kkal</span>
            </dd>
          </div>
        </dl>

        {estKcal > 0 && burnTargetKcal > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-mint-soft px-3.5 py-2.5 text-[12px] text-ink-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
            <span>
              {estKcal >= burnTargetKcal
                ? `Rute ${distanceKm.toFixed(2)} km ini sudah menutup 100% target gerak hari ini (${burnTargetKcal} kkal).`
                : `Rute ini membakar ~${Math.round((estKcal / burnTargetKcal) * 100)}% dari target gerak hari ini (${burnTargetKcal} kkal).`}
            </span>
          </div>
        )}

        {/* Save & Action Controls */}
        <div className="mt-4 space-y-2.5 border-t border-ink-100 pt-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="custom-route-name" className="sr-only">
              Nama rute
            </label>
            <input
              id="custom-route-name"
              type="text"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              placeholder={`Nama rute (mis. Loop ${locationLabel.split(",")[0]} ${distanceKm > 0 ? distanceKm.toFixed(1) : "3.0"}K)`}
              className="h-11 flex-1 rounded-full bg-ink-50 px-4 text-sm text-ink-950 ring-1 ring-inset ring-ink-100 placeholder:text-ink-500 hover:ring-ink-200 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            />
            <Button
              variant="secondary"
              size="md"
              disabled={savingRoute || activePolyline.length < 2}
              onClick={handleSaveRoute}
              className="shrink-0"
            >
              {savingRoute ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Bookmark className="h-4 w-4 text-brand" aria-hidden="true" />
              )}
              Simpan rute
            </Button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="primary"
              size="md"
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
              className="flex-1"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              Ikuti rute &amp; rekam GPS
            </Button>
            <Button
              variant="brand"
              size="md"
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
            >
              {loggingComplete ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Camera className="h-4 w-4" aria-hidden="true" />
              )}
              Catat selesai &amp; kartu foto
            </Button>
          </div>
        </div>
      </Card>

      {/* Saved Routes Library */}
      <Card>
        <CardHeader
          title={`Rute tersimpan (${savedRoutes.length})`}
        />

        {savedRoutes.length === 0 ? (
          <div className="rounded-2xl bg-ink-50 p-6 text-center text-sm text-ink-600">
            Belum ada rute tersimpan. Gambar rute di peta atas lalu klik{" "}
            <strong className="font-semibold text-ink-900">Simpan rute</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {savedRoutes.map((r) => {
              const confirming = confirmDeleteId === r.id;
              const busy = deletingId === r.id;
              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl bg-canvas p-4 ring-1 ring-ink-100"
                >
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 rounded-2xl bg-surface p-1 ring-1 ring-ink-100">
                      <RouteMiniPreview
                        points={toTrackPoints(r.route_points)}
                        className="h-16 w-16"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-deep">
                          {r.activity_label}
                        </span>
                        <span className="text-[11px] text-ink-500">
                          {r.routing_mode === "road" ? "Ikuti jalan" : "Bebas"}
                        </span>
                      </div>
                      <h3 className="mt-1 truncate text-[15px] font-semibold text-ink-950">
                        {r.name}
                      </h3>
                      <p className="num mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-ink-700">
                        <span className="font-semibold text-ink-950">
                          {r.distance_km.toFixed(2)} km
                        </span>
                        <span>≈ {formatDurationClock(r.estimated_sec)}</span>
                        <span className="font-semibold text-brand-deep">
                          ~{r.estimated_kcal} kkal
                        </span>
                      </p>
                      {r.location_label && (
                        <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-ink-500">
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {r.location_label}
                        </p>
                      )}
                    </div>

                    {confirming ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteRoute(r.id)}
                          aria-label={`Ya, hapus rute ${r.name}`}
                          className="press inline-flex h-9 items-center gap-1 rounded-full bg-coral-deep px-3 text-[12px] font-semibold text-white hover:brightness-95 cursor-pointer disabled:opacity-60"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                          ) : (
                            "Hapus"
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
                        label={`Hapus rute ${r.name}`}
                        onClick={() => setConfirmDeleteId(r.id)}
                        className="hover:text-coral-deep"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </IconButton>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-3">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        onFollowRoute({
                          name: r.name,
                          activityType: r.activity_type,
                          distanceKm: r.distance_km,
                          points: r.route_points,
                        })
                      }
                      className="flex-1"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Ikuti &amp; rekam
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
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
                    >
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      Selesai
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => loadRouteIntoBuilder(r)}
                    >
                      Edit
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
