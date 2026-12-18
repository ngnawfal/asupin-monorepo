import { haversineMeters } from "./activityFormat";
import type { RouteCoord } from "./types";

/** Metres from the line before we call it "keluar jalur" (GPS accuracy widens it). */
const OFF_ROUTE_M = 35;
/** Metres from the finish at which the route counts as reached. */
const ARRIVE_M = 30;
/** Only turns closer than this are announced. */
const TURN_LOOKAHEAD_M = 250;
/** Smallest heading change that counts as a turn. */
const TURN_MIN_DEG = 40;
/** Distance each side of a point used to measure the heading, so curves do not read as turns. */
const TURN_WINDOW_M = 25;

export type GuideState = "approach" | "on" | "off" | "arrived";

export interface RouteGuide {
  state: GuideState;
  /** Distance from the user to the nearest point on the route. */
  offsetM: number;
  /** Nearest point on the route; the target to walk to while approaching or off route. */
  target: RouteCoord;
  /** Route metres already covered (nearest point's position along the line). */
  progressM: number;
  remainingM: number;
  totalM: number;
  /** Upcoming turn within `TURN_LOOKAHEAD_M` while on route. */
  turn: { direction: "kiri" | "kanan" | "putar"; inM: number } | null;
  /** Compass heading from the user to `target`, degrees clockwise from north. */
  bearingToTargetDeg: number;
  /** Route up to the nearest point, drawn faded on the map. */
  passed: RouteCoord[];
}

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

function bearingDeg(a: RouteCoord, b: RouteCoord): number {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Signed smallest angle from heading a to heading b, in (-180, 180]; positive = clockwise (right). */
function turnDeg(a: number, b: number): number {
  let d = (b - a + 540) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

function dist(a: RouteCoord, b: RouteCoord): number {
  return haversineMeters(a.lat, a.lng, b.lat, b.lng);
}

/** Cumulative metres at each vertex of a polyline with consecutive duplicates removed. */
function prepare(points: RouteCoord[]): { pts: RouteCoord[]; cum: number[] } {
  const pts: RouteCoord[] = [];
  for (const p of points) {
    const prev = pts[pts.length - 1];
    if (!prev || prev.lat !== p.lat || prev.lng !== p.lng) pts.push(p);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  return { pts, cum };
}

function pointAt(pts: RouteCoord[], cum: number[], s: number): RouteCoord {
  const total = cum[cum.length - 1];
  const t = Math.min(Math.max(s, 0), total);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < t) i++;
  const span = cum[i] - cum[i - 1] || 1;
  const f = (t - cum[i - 1]) / span;
  return {
    lat: pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * f,
    lng: pts[i - 1].lng + (pts[i].lng - pts[i - 1].lng) * f,
  };
}

interface Candidate {
  point: RouteCoord;
  offsetM: number;
  progressM: number;
}

/** Closest point of every segment to the user, flat-earth projection (fine at route scale). */
function candidates(pts: RouteCoord[], cum: number[], user: RouteCoord): Candidate[] {
  const kx = Math.cos(toRad(user.lat)) * 111_320;
  const ky = 110_540;
  const out: Candidate[] = [];
  for (let i = 1; i < pts.length; i++) {
    const ax = (pts[i - 1].lng - user.lng) * kx;
    const ay = (pts[i - 1].lat - user.lat) * ky;
    const bx = (pts[i].lng - user.lng) * kx;
    const by = (pts[i].lat - user.lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2));
    const px = ax + dx * t;
    const py = ay + dy * t;
    out.push({
      point: {
        lat: pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * t,
        lng: pts[i - 1].lng + (pts[i].lng - pts[i - 1].lng) * t,
      },
      offsetM: Math.hypot(px, py),
      progressM: cum[i - 1] + (cum[i] - cum[i - 1]) * t,
    });
  }
  return out;
}

/** First turn of at least `TURN_MIN_DEG` within the lookahead, measured over a smoothing window. */
function nextTurn(
  pts: RouteCoord[],
  cum: number[],
  progressM: number
): RouteGuide["turn"] {
  const total = cum[cum.length - 1];
  const limit = Math.min(total - TURN_WINDOW_M, progressM + TURN_LOOKAHEAD_M);
  for (let s = progressM + 10; s <= limit; s += 5) {
    const before = pointAt(pts, cum, s - TURN_WINDOW_M);
    const here = pointAt(pts, cum, s);
    const after = pointAt(pts, cum, s + TURN_WINDOW_M);
    if (dist(before, here) < 1 || dist(here, after) < 1) continue;
    const delta = turnDeg(bearingDeg(before, here), bearingDeg(here, after));
    if (Math.abs(delta) < TURN_MIN_DEG) continue;
    // Walk on while the bend keeps sharpening so the distance points at its apex.
    let apex = s;
    let best = Math.abs(delta);
    for (let t = s + 5; t <= s + 30 && t <= total - TURN_WINDOW_M; t += 5) {
      const d = Math.abs(
        turnDeg(
          bearingDeg(pointAt(pts, cum, t - TURN_WINDOW_M), pointAt(pts, cum, t)),
          bearingDeg(pointAt(pts, cum, t), pointAt(pts, cum, t + TURN_WINDOW_M))
        )
      );
      if (d > best) {
        best = d;
        apex = t;
      }
    }
    const signed = turnDeg(
      bearingDeg(pointAt(pts, cum, apex - TURN_WINDOW_M), pointAt(pts, cum, apex)),
      bearingDeg(pointAt(pts, cum, apex), pointAt(pts, cum, apex + TURN_WINDOW_M))
    );
    return {
      direction: Math.abs(signed) > 150 ? "putar" : signed > 0 ? "kanan" : "kiri",
      inM: Math.max(0, apex - progressM),
    };
  }
  return null;
}

/**
 * Where the user is relative to a saved route, and what to do next.
 *
 * `lastProgressM` keeps loop routes (start = finish) from snapping to the wrong end: among points
 * that are about equally close, the one nearest the previous progress wins.
 */
export function analyzeRoute(
  route: RouteCoord[],
  user: { lat: number; lng: number; acc?: number },
  lastProgressM = 0
): RouteGuide | null {
  const { pts, cum } = prepare(route);
  if (pts.length < 2) return null;
  const total = cum[cum.length - 1];
  if (total < 1) return null;

  const all = candidates(pts, cum, user);
  const minOffset = Math.min(...all.map((c) => c.offsetM));
  const tolerance = Math.max(minOffset * 0.25, 12);
  const closest = all.reduce((a, b) => (a.offsetM <= b.offsetM ? a : b));
  // A different stretch of the route (e.g. the finish of a loop) that is about as close wins only
  // when it is nearer to where the user already was; neighbouring segments never count.
  const alternatives = all.filter(
    (c) =>
      c.offsetM <= minOffset + tolerance &&
      Math.abs(c.progressM - closest.progressM) > 3 * OFF_ROUTE_M
  );
  const best = alternatives.reduce(
    (a, b) => (Math.abs(b.progressM - lastProgressM) < Math.abs(a.progressM - lastProgressM) ? b : a),
    closest
  );

  const progressM = best.progressM;
  const remainingM = Math.max(0, total - progressM);
  const slack = Math.max(OFF_ROUTE_M, (user.acc ?? 0) * 1.5);
  const offRoute = best.offsetM > slack;

  let state: GuideState;
  if (!offRoute && remainingM <= ARRIVE_M && progressM > total * 0.5) state = "arrived";
  else if (offRoute && progressM < Math.min(40, total * 0.05)) state = "approach";
  else if (offRoute) state = "off";
  else state = "on";

  const passed: RouteCoord[] = [];
  for (let i = 0; i < pts.length && cum[i] <= progressM; i++) passed.push(pts[i]);
  passed.push(best.point);

  return {
    state,
    offsetM: best.offsetM,
    target: best.point,
    progressM,
    remainingM,
    totalM: total,
    turn: state === "on" ? nextTurn(pts, cum, progressM) : null,
    bearingToTargetDeg: bearingDeg({ lat: user.lat, lng: user.lng }, best.point),
    passed,
  };
}

const COMPASS = ["utara", "timur laut", "timur", "tenggara", "selatan", "barat daya", "barat", "barat laut"];

export function compassLabel(deg: number): string {
  return COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

export function formatGuideDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10 || Math.round(m)} m`;
  return `${(m / 1000).toFixed(m < 10_000 ? 2 : 1)} km`;
}
