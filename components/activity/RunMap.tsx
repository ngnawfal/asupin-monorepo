"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ACTIVITY_TILES } from "@/lib/mapTiles";
import type { RouteCoord, TrackPoint } from "@/lib/types";

interface RunMapProps {
  points: TrackPoint[];
  guidePoints?: RouteCoord[];
  center?: [number, number];
  live?: boolean;
  heightClass?: string;
  /** Border and rounding of the map frame. Pass "" for an edge-to-edge map. */
  frameClass?: string;
  /** Show Leaflet +/- buttons. Off for full-bleed maps where touch zoom is enough. */
  zoomControl?: boolean;
}

export function RunMap({
  points,
  guidePoints,
  center = [-6.9932, 110.4203],
  live = false,
  heightClass = "h-72 sm:h-80",
  frameClass = "rounded-2xl border border-emerald-200/80",
  zoomControl = true,
}: RunMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const guideBgRef = useRef<L.Polyline | null>(null);
  const guideFgRef = useRef<L.Polyline | null>(null);
  const bgPolylineRef = useRef<L.Polyline | null>(null);
  const fgPolylineRef = useRef<L.Polyline | null>(null);
  const startMarkerRef = useRef<L.CircleMarker | null>(null);
  const endMarkerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom: 16,
      zoomControl,
      attributionControl: true,
    });

    L.tileLayer(ACTIVITY_TILES.url, { ...ACTIVITY_TILES.options }).addTo(map);

    guideBgRef.current = L.polyline([], {
      color: "#ffffff",
      weight: 7,
      opacity: 0.75,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    guideFgRef.current = L.polyline([], {
      color: "#0284c7",
      weight: 4,
      opacity: 0.85,
      dashArray: "9 8",
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    bgPolylineRef.current = L.polyline([], {
      color: "#ffffff",
      weight: 8,
      opacity: 0.9,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    fgPolylineRef.current = L.polyline([], {
      color: "#1b7a56",
      weight: 4.5,
      opacity: 0.98,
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
      bgPolylineRef.current = null;
      fgPolylineRef.current = null;
      startMarkerRef.current = null;
      endMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const guideLatLngs: [number, number][] = (guidePoints || []).map((p) => [
      p.lat,
      p.lng,
    ]);
    guideBgRef.current?.setLatLngs(guideLatLngs);
    guideFgRef.current?.setLatLngs(guideLatLngs);

    const latLngs: [number, number][] = points.map((p) => [p.lat, p.lng]);
    bgPolylineRef.current?.setLatLngs(latLngs);
    fgPolylineRef.current?.setLatLngs(latLngs);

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

      if (live) {
        map.panTo(last, { animate: true, duration: 0.5 });
      } else if (latLngs.length >= 2) {
        const bounds = L.latLngBounds(latLngs);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
      } else {
        map.setView(first, 16);
      }
    } else if (guideLatLngs.length >= 2) {
      const bounds = L.latLngBounds(guideLatLngs);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
    } else if (center) {
      map.setView(center, 15);
    }
  }, [points, guidePoints, center, live]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} ${frameClass} overflow-hidden z-0`}
    />
  );
}
