"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ACTIVITY_TILES } from "@/lib/mapTiles";
import type { RouteCoord } from "@/lib/types";

interface RouteBuilderMapProps {
  center: [number, number];
  currentLocation?: { lat: number; lng: number } | null;
  waypoints: RouteCoord[];
  routePoints: RouteCoord[];
  onAddPoint: (coord: RouteCoord) => void;
  onMovePoint: (index: number, coord: RouteCoord) => void;
  heightClass?: string;
}

function makePinIcon(index: number, total: number): L.DivIcon {
  const isStart = index === 0;
  const isEnd = index === total - 1 && total > 1;
  const bg = isStart ? "#10b981" : isEnd ? "#0f291e" : "#1b7a56";
  const label = isStart ? "S" : isEnd ? "F" : String(index + 1);
  return L.divIcon({
    className: "",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};color:#fff;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;cursor:grab;">${label}</div>`,
  });
}

export function RouteBuilderMap({
  center,
  currentLocation = null,
  waypoints,
  routePoints,
  onAddPoint,
  onMovePoint,
  heightClass = "h-80 sm:h-96",
}: RouteBuilderMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const bgPolyRef = useRef<L.Polyline | null>(null);
  const fgPolyRef = useRef<L.Polyline | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const userDotRef = useRef<L.CircleMarker | null>(null);
  const onAddRef = useRef(onAddPoint);
  const onMoveRef = useRef(onMovePoint);
  const didInitialFitRef = useRef(false);
  const centerLat = center[0];
  const centerLng = center[1];
  const curLat = currentLocation?.lat ?? null;
  const curLng = currentLocation?.lng ?? null;

  useEffect(() => {
    onAddRef.current = onAddPoint;
  }, [onAddPoint]);

  useEffect(() => {
    onMoveRef.current = onMovePoint;
  }, [onMovePoint]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom: 15,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer(ACTIVITY_TILES.url, { ...ACTIVITY_TILES.options }).addTo(map);

    bgPolyRef.current = L.polyline([], {
      color: "#ffffff",
      weight: 8,
      opacity: 0.9,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    fgPolyRef.current = L.polyline([], {
      color: "#1b7a56",
      weight: 4.5,
      opacity: 0.98,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      onAddRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      bgPolyRef.current = null;
      fgPolyRef.current = null;
      markersRef.current = [];
      userDotRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-center when user changes location and hasn't drawn points yet
  useEffect(() => {
    const map = mapRef.current;
    if (!map || waypoints.length > 0) return;
    const target: [number, number] =
      curLat !== null && curLng !== null ? [curLat, curLng] : [centerLat, centerLng];
    map.setView(target, 15);
  }, [centerLat, centerLng, curLat, curLng, waypoints.length]);

  // Show user's current blue dot while drawing a route
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (curLat === null || curLng === null) {
      if (userDotRef.current) {
        userDotRef.current.remove();
        userDotRef.current = null;
      }
      return;
    }
    if (!userDotRef.current) {
      userDotRef.current = L.circleMarker([curLat, curLng], {
        radius: 7,
        color: "#ffffff",
        weight: 2.5,
        fillColor: "#2563eb",
        fillOpacity: 1,
        interactive: false,
      }).addTo(map);
    } else {
      userDotRef.current.setLatLng([curLat, curLng]);
    }
  }, [curLat, curLng]);

  // Update polyline + draggable waypoint pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const polyCoords: [number, number][] = (
      routePoints.length >= 2 ? routePoints : waypoints
    ).map((p) => [p.lat, p.lng]);

    bgPolyRef.current?.setLatLngs(polyCoords);
    fgPolyRef.current?.setLatLngs(polyCoords);

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = waypoints.map((wp, idx) => {
      const marker = L.marker([wp.lat, wp.lng], {
        draggable: true,
        icon: makePinIcon(idx, waypoints.length),
      }).addTo(map);

      marker.on("dragend", () => {
        const ll = marker.getLatLng();
        onMoveRef.current(idx, { lat: ll.lat, lng: ll.lng });
      });

      return marker;
    });

    // If a saved route was loaded cleanly (several points at once), fit bounds
    if (polyCoords.length >= 2 && !didInitialFitRef.current && waypoints.length >= 2) {
      didInitialFitRef.current = true;
    } else if (waypoints.length === 0) {
      didInitialFitRef.current = false;
    }
  }, [waypoints, routePoints]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-emerald-200/80 z-0 cursor-crosshair`}
      />
      {waypoints.length < 2 && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[400] px-3.5 py-1.5 rounded-full bg-emerald-950/85 text-white text-xs font-medium shadow-md whitespace-nowrap">
          {waypoints.length === 0
            ? "Tap / klik di peta untuk titik Start"
            : "Tap titik berikutnya di peta untuk membentuk jalur"}
        </div>
      )}
    </div>
  );
}
