"use client";

import React from "react";
import type { TrackPoint } from "@/lib/types";

export function RouteMiniPreview({
  points,
  className = "w-20 h-20",
  stroke = "#1b7a56",
}: {
  points: TrackPoint[];
  className?: string;
  stroke?: string;
}) {
  if (!points || points.length < 2) {
    return null;
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const cosLat = Math.max(0.2, Math.cos(midLatRad));
  const rawW = Math.max(1e-6, (maxLng - minLng) * cosLat);
  const rawH = Math.max(1e-6, maxLat - minLat);

  const box = 80;
  const pad = 10;
  const usable = box - pad * 2;
  const scale = Math.min(usable / rawW, usable / rawH);
  const offX = pad + (usable - rawW * scale) / 2;
  const offY = pad + (usable - rawH * scale) / 2;

  const coords = points.map((p) => {
    const x = offX + (p.lng - minLng) * cosLat * scale;
    const y = offY + (maxLat - p.lat) * scale;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const [sx, sy] = coords[0].split(",");
  const [ex, ey] = coords[coords.length - 1].split(",");

  return (
    <svg
      viewBox={`0 0 ${box} ${box}`}
      className={className}
      aria-label="Pratinjau jalur lari"
    >
      <polyline
        points={coords.join(" ")}
        fill="none"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={sx} cy={sy} r="3.8" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
      <circle cx={ex} cy={ey} r="3.4" fill="#0f291e" stroke="#ffffff" strokeWidth="1.5" />
    </svg>
  );
}
