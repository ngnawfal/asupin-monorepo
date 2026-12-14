import type { ActivityType, TrackPoint } from "./types";

export const ACTIVITY_META: Record<
  ActivityType,
  { label: string; shortLabel: string; baseMet: number; maxSpeedMps: number }
> = {
  run: { label: "Lari", shortLabel: "Lari", baseMet: 9.8, maxSpeedMps: 11.5 },
  jog: {
    label: "Jogging Santai",
    shortLabel: "Jogging",
    baseMet: 7.0,
    maxSpeedMps: 11.5,
  },
  brisk_walk: {
    label: "Jalan Cepat",
    shortLabel: "Jalan Cepat",
    baseMet: 4.3,
    maxSpeedMps: 6.5,
  },
  walk: {
    label: "Jalan Santai",
    shortLabel: "Jalan",
    baseMet: 3.3,
    maxSpeedMps: 6.5,
  },
  cycle: {
    label: "Bersepeda",
    shortLabel: "Sepeda",
    baseMet: 6.8,
    maxSpeedMps: 22.0,
  },
  workout: {
    label: "Latihan Kardio",
    shortLabel: "Kardio",
    baseMet: 5.0,
    maxSpeedMps: 6.5,
  },
};

export function formatDurationClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  if (hrs > 0) {
    return `${hrs}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatPace(secPerKm: number | null | undefined): string {
  if (!secPerKm || !Number.isFinite(secPerKm) || secPerKm <= 0) {
    return "--:--";
  }
  const total = Math.round(secPerKm);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatPaceWithUnit(
  secPerKm: number | null | undefined
): string {
  const p = formatPace(secPerKm);
  return p === "--:--" ? "--:-- /km" : `${p} /km`;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

export function estimateLiveMet(
  activityType: ActivityType,
  avgSpeedKmh: number | null
): number {
  if (!avgSpeedKmh || !Number.isFinite(avgSpeedKmh) || avgSpeedKmh <= 0.5) {
    return ACTIVITY_META[activityType].baseMet;
  }
  if (activityType === "run" || activityType === "jog") {
    if (avgSpeedKmh < 6.0) return 4.5;
    if (avgSpeedKmh < 7.5) return 6.5;
    if (avgSpeedKmh < 8.8) return 8.3;
    if (avgSpeedKmh < 10.5) return 9.8;
    if (avgSpeedKmh < 12.0) return 11.0;
    return 12.5;
  }
  if (activityType === "walk" || activityType === "brisk_walk") {
    if (avgSpeedKmh < 4.0) return 2.8;
    if (avgSpeedKmh < 5.0) return 3.5;
    if (avgSpeedKmh < 6.0) return 4.3;
    return 5.0;
  }
  if (activityType === "cycle") {
    if (avgSpeedKmh < 13.0) return 4.0;
    if (avgSpeedKmh < 16.0) return 5.8;
    if (avgSpeedKmh < 19.5) return 6.8;
    if (avgSpeedKmh < 23.0) return 8.0;
    return 10.0;
  }
  return ACTIVITY_META[activityType].baseMet;
}

export function estimateLiveCalories(
  activityType: ActivityType,
  weightKg: number,
  movingSec: number,
  distanceM: number
): number {
  if (movingSec <= 0) return 0;
  const w = Math.min(220, Math.max(30, weightKg || 65));
  const hours = movingSec / 3600;
  const speed = distanceM >= 50 ? distanceM / 1000 / hours : null;
  const met = estimateLiveMet(activityType, speed);
  return Math.round(met * w * hours);
}

/** Generate a realistic sample GPS loop near a coordinate for previewing the Share Card if needed. */
export function buildSampleRoutePoints(
  centerLat: number,
  centerLng: number
): TrackPoint[] {
  const offsets: [number, number][] = [
    [0.0, 0.0],
    [0.0012, 0.0004],
    [0.0025, 0.0011],
    [0.0036, 0.0024],
    [0.0041, 0.0040],
    [0.0034, 0.0053],
    [0.0021, 0.0057],
    [0.0008, 0.0048],
    [-0.0003, 0.0035],
    [-0.0007, 0.0018],
    [-0.0002, 0.0005],
    [0.0, 0.0],
  ];
  const now = Date.now();
  return offsets.map(([dLat, dLng], i) => ({
    lat: centerLat + dLat,
    lng: centerLng + dLng,
    alt: 18 + Math.sin(i * 0.6) * 6,
    acc: 6,
    ts: now + i * 60_000,
  }));
}
