"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ACTIVITY_TILES } from "@/lib/mapTiles";
import type { RouteCoord, TrackPoint } from "@/lib/types";

export interface LivePosition {
  lat: number;
  lng: number;
  acc?: number;
}

interface RunMapProps {
  points: TrackPoint[];
  guidePoints?: RouteCoord[];
  /** Part of the guide route already covered, drawn faded over it. */
  guidePassed?: RouteCoord[];
  /** Nearest point of the guide route; a dashed line leads there from the user when set. */
  guideTarget?: RouteCoord | null;
  /** Live user GPS position (shown as a pulsing blue dot even before recording starts). */
  currentLocation?: LivePosition | null;
  center?: [number, number];
  live?: boolean;
  heightClass?: string;
  /** Border and rounding of the map frame. Pass "" for an edge-to-edge map. */
  frameClass?: string;
  /** Show Leaflet +/- buttons. Off for full-bleed maps where touch zoom is enough. */
  zoomControl?: boolean;
  /** Increment to force the map to pan/center onto the user's current position. */
  recenterNonce?: number;
}

function makeUserDotIcon(recording: boolean): L.DivIcon {
  const fill = recording ? "#ef4444" : "#2563eb";
  const ring = recording
    ? "rgba(239, 68, 68, 0.28)"
    : "rgba(37, 99, 235, 0.28)";
  return L.divIcon({
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:${ring};animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
      <span style="position:relative;width:16px;height:16px;border-radius:9999px;background:${fill};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></span>
    </div>`,
  });
}

export function RunMap({
  points,
  guidePoints,
  guidePassed,
  guideTarget = null,
  currentLocation = null,
  center = [-6.9932, 110.4203],
  live = false,
  heightClass = "h-72 sm:h-80",
  frameClass = "rounded-2xl border border-emerald-200/80",
  zoomControl = true,
  recenterNonce = 0,
}: RunMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const guideBgRef = useRef<L.Polyline | null>(null);
  const guideFgRef = useRef<L.Polyline | null>(null);
  const guidePassedRef = useRef<L.Polyline | null>(null);
  const guideLeadRef = useRef<L.Polyline | null>(null);
  const fittedGuideRef = useRef<RouteCoord[] | null>(null);
  const bgPolylineRef = useRef<L.Polyline | null>(null);
  const fgPolylineRef = useRef<L.Polyline | null>(null);
  const startMarkerRef = useRef<L.CircleMarker | null>(null);
  const endMarkerRef = useRef<L.CircleMarker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const userAccCircleRef = useRef<L.Circle | null>(null);
  const lastUserLiveRef = useRef<boolean | null>(null);
  const didInitialCenterRef = useRef(false);

  const centerLat = center[0];
  const centerLng = center[1];
  const curLat = currentLocation?.lat ?? null;
  const curLng = currentLocation?.lng ?? null;
  const curAcc = currentLocation?.acc ?? null;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 16,
      zoomControl,
      attributionControl: true,
    });

    L.tileLayer(ACTIVITY_TILES.url, { ...ACTIVITY_TILES.options }).addTo(map);

    guideBgRef.current = L.polyline([], {
      color: "#ffffff",
      weight: 8,
      opacity: 0.85,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    guideFgRef.current = L.polyline([], {
      color: "#0284c7",
      weight: 4,
      opacity: 0.9,
      dashArray: "9 8",
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    guidePassedRef.current = L.polyline([], {
      color: "#94a3b8",
      weight: 4,
      opacity: 0.95,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    guideLeadRef.current = L.polyline([], {
      color: "#f97316",
      weight: 4,
      opacity: 0.95,
      dashArray: "2 9",
      lineCap: "round",
    }).addTo(map);

    bgPolylineRef.current = L.polyline([], {
      color: "#ffffff",
      weight: 9,
      opacity: 0.95,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    fgPolylineRef.current = L.polyline([], {
      color: "#16a34a",
      weight: 5,
      opacity: 1,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    mapRef.current = map;

    // Full-height maps (recorder screen) can change size after mount; keep tiles filling the frame.
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => map.invalidateSize())
        : null;
    ro?.observe(containerRef.current);

    return () => {
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
      guideBgRef.current = null;
      guideFgRef.current = null;
      guidePassedRef.current = null;
      guideLeadRef.current = null;
      fittedGuideRef.current = null;
      bgPolylineRef.current = null;
      fgPolylineRef.current = null;
      startMarkerRef.current = null;
      endMarkerRef.current = null;
      userMarkerRef.current = null;
      userAccCircleRef.current = null;
      lastUserLiveRef.current = null;
      didInitialCenterRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update guide polyline, recorded route polyline, and Start/Finish markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const guideLatLngs: [number, number][] = (guidePoints || []).map((p) => [
      p.lat,
      p.lng,
    ]);
    guideBgRef.current?.setLatLngs(guideLatLngs);
    guideFgRef.current?.setLatLngs(guideLatLngs);
    guidePassedRef.current?.setLatLngs((guidePassed ?? []).map((p) => [p.lat, p.lng]));
    guideLeadRef.current?.setLatLngs(
      guideTarget && curLat !== null && curLng !== null
        ? [
            [curLat, curLng],
            [guideTarget.lat, guideTarget.lng],
          ]
        : []
    );
    if (guideLatLngs.length < 2) fittedGuideRef.current = null;

    const latLngs: [number, number][] = points.map((p) => [p.lat, p.lng]);
    // While actively recording, connect the last kept point to the live GPS position so the trail looks immediate
    const displayLatLngs: [number, number][] =
      live && latLngs.length >= 1 && curLat !== null && curLng !== null
        ? [...latLngs, [curLat, curLng]]
        : latLngs;

    bgPolylineRef.current?.setLatLngs(displayLatLngs);
    fgPolylineRef.current?.setLatLngs(displayLatLngs);
    bgPolylineRef.current?.bringToFront();
    fgPolylineRef.current?.bringToFront();

    if (latLngs.length >= 1) {
      const first = latLngs[0];
      const last = latLngs[latLngs.length - 1];

      if (!startMarkerRef.current) {
        startMarkerRef.current = L.circleMarker(first, {
          radius: 7,
          color: "#ffffff",
          weight: 2.5,
          fillColor: "#10b981",
          fillOpacity: 1,
        }).addTo(map);
      } else {
        startMarkerRef.current.setLatLng(first);
      }
      startMarkerRef.current.bringToFront();

      // Show Finish dot when viewing a completed/paused route (while live, the pulsing user dot acts as head)
      if (!live || curLat === null || curLng === null) {
        if (!endMarkerRef.current) {
          endMarkerRef.current = L.circleMarker(last, {
            radius: 8,
            color: "#ffffff",
            weight: 3,
            fillColor: live ? "#ef4444" : "#0f291e",
            fillOpacity: 1,
          }).addTo(map);
        } else {
          endMarkerRef.current.setLatLng(last);
          endMarkerRef.current.setStyle({
            fillColor: live ? "#ef4444" : "#0f291e",
          });
        }
        endMarkerRef.current.bringToFront();
      } else if (endMarkerRef.current) {
        endMarkerRef.current.remove();
        endMarkerRef.current = null;
      }

      if (live) {
        const head: [number, number] =
          curLat !== null && curLng !== null ? [curLat, curLng] : last;
        map.panTo(head, { animate: true, duration: 0.45 });
      } else if (latLngs.length >= 2) {
        const bounds = L.latLngBounds(latLngs);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
      } else {
        map.setView(first, 16);
      }
    } else {
      // Clean up old markers after discard/reset
      if (startMarkerRef.current) {
        startMarkerRef.current.remove();
        startMarkerRef.current = null;
      }
      if (endMarkerRef.current) {
        endMarkerRef.current.remove();
        endMarkerRef.current = null;
      }

      if (guideLatLngs.length >= 2 && fittedGuideRef.current !== guidePoints) {
        // Frame the whole route once, plus the user so the way to the start is visible.
        // Not on every GPS tick, or the map would snap back while the user pans it.
        fittedGuideRef.current = guidePoints ?? null;
        const bounds = L.latLngBounds(guideLatLngs);
        if (curLat !== null && curLng !== null) bounds.extend([curLat, curLng]);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
      } else if (guideLatLngs.length >= 2 && !live) {
        // Route already framed: leave the viewport to the user.
      } else if (curLat !== null && curLng !== null) {
        if (!didInitialCenterRef.current || live) {
          didInitialCenterRef.current = true;
          map.setView([curLat, curLng], Math.max(map.getZoom(), 16), {
            animate: true,
          });
        }
      } else if (!didInitialCenterRef.current) {
        didInitialCenterRef.current = true;
        map.setView([centerLat, centerLng], 15);
      }
    }
  }, [points, guidePoints, guidePassed, guideTarget, centerLat, centerLng, curLat, curLng, live]);

  // Update pulsing "My Location" dot & accuracy halo whenever GPS position updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (curLat === null || curLng === null) {
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      if (userAccCircleRef.current) {
        userAccCircleRef.current.remove();
        userAccCircleRef.current = null;
      }
      return;
    }

    const pos: [number, number] = [curLat, curLng];
    const accRadius = curAcc !== null && curAcc > 0 ? Math.min(curAcc, 180) : 18;

    if (!userAccCircleRef.current) {
      userAccCircleRef.current = L.circle(pos, {
        radius: accRadius,
        color: live ? "#ef4444" : "#2563eb",
        weight: 1,
        opacity: 0.35,
        fillColor: live ? "#ef4444" : "#3b82f6",
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(map);
    } else {
      userAccCircleRef.current.setLatLng(pos);
      userAccCircleRef.current.setRadius(accRadius);
      userAccCircleRef.current.setStyle({
        color: live ? "#ef4444" : "#2563eb",
        fillColor: live ? "#ef4444" : "#3b82f6",
      });
    }

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker(pos, {
        icon: makeUserDotIcon(live),
        zIndexOffset: 1000,
        interactive: false,
      }).addTo(map);
      lastUserLiveRef.current = live;
    } else {
      userMarkerRef.current.setLatLng(pos);
      if (lastUserLiveRef.current !== live) {
        userMarkerRef.current.setIcon(makeUserDotIcon(live));
        lastUserLiveRef.current = live;
      }
    }
  }, [curLat, curLng, curAcc, live]);

  // Explicit recenter trigger (when user taps "Pusatkan ke posisi saya")
  useEffect(() => {
    if (!recenterNonce) return;
    const map = mapRef.current;
    if (!map) return;
    if (curLat !== null && curLng !== null) {
      map.setView([curLat, curLng], Math.max(map.getZoom(), 17), {
        animate: true,
      });
    } else {
      map.setView([centerLat, centerLng], 16, { animate: true });
    }
  }, [recenterNonce, curLat, curLng, centerLat, centerLng]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} ${frameClass} overflow-hidden z-0`}
    />
  );
}
