"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Download,
  Image as ImageIcon,
  Layers,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import type { ActivitySession, TrackPoint } from "@/lib/types";
import {
  ACTIVITY_META,
  formatDurationClock,
  formatPaceWithUnit,
} from "@/lib/activityFormat";

type AspectKey = "9:16" | "4:5" | "1:1";
type BgMode = "photo" | "gradient" | "transparent";
type PositionKey = "top" | "center" | "bottom";
type InkTheme = "white" | "emerald" | "dark";

const ASPECT_DIMS: Record<AspectKey, { w: number; h: number; label: string }> = {
  "9:16": { w: 1080, h: 1920, label: "9:16 Story" },
  "4:5": { w: 1080, h: 1350, label: "4:5 Feed" },
  "1:1": { w: 1080, h: 1080, label: "1:1 Square" },
};

interface ShareCardStudioProps {
  session: ActivitySession;
  open: boolean;
  onClose: () => void;
  surplusKcal?: number;
  onNotify?: (msg: string, type?: "success" | "error" | "info") => void;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > canvasRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = (w - drawW) / 2;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetY = (h - drawH) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function projectRoute(
  points: TrackPoint[],
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
): { x: number; y: number }[] {
  if (points.length < 2) return [];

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
  const scale = Math.min(boxW / rawW, boxH / rawH);

  const usedW = rawW * scale;
  const usedH = rawH * scale;
  const padX = boxX + (boxW - usedW) / 2;
  const padY = boxY + (boxH - usedH) / 2;

  return points.map((p) => ({
    x: padX + (p.lng - minLng) * cosLat * scale,
    y: padY + (maxLat - p.lat) * scale,
  }));
}

export function ShareCardStudio({
  session,
  open,
  onClose,
  surplusKcal = 0,
  onNotify,
}: ShareCardStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [aspect, setAspect] = useState<AspectKey>("9:16");
  const [bgMode, setBgMode] = useState<BgMode>("gradient");
  const [position, setPosition] = useState<PositionKey>("top");
  const [inkTheme, setInkTheme] = useState<InkTheme>("white");
  const [showLocation, setShowLocation] = useState(true);
  const [showBrand, setShowBrand] = useState(true);
  const [showNutritionTag, setShowNutritionTag] = useState(false);

  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const hasRoute = session.route_points && session.route_points.length >= 2;

  const bestSplitPace = useMemo(() => {
    if (!session.splits || session.splits.length === 0) return null;
    const valid = session.splits.filter(
      (s) => s.distance_m >= 500 && s.pace_sec_per_km > 0
    );
    if (valid.length === 0) return null;
    return Math.min(...valid.map((s) => s.pace_sec_per_km));
  }, [session.splits]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      setPhotoImg(img);
      setPhotoName(file.name);
      setBgMode("photo");
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      onNotify?.("Gagal membaca foto. Coba format JPG/PNG lain.", "error");
    };
    img.src = url;
  };

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = ASPECT_DIMS[aspect];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);

    // 1. Background
    if (bgMode === "photo" && photoImg) {
      drawCoverImage(ctx, photoImg, w, h);
    } else if (bgMode === "gradient") {
      const grad = ctx.createLinearGradient(0, 0, w * 0.4, h);
      grad.addColorStop(0, "#0b241c");
      grad.addColorStop(0.5, "#113d2e");
      grad.addColorStop(1, "#071812");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle editorial light glow
      const rad = ctx.createRadialGradient(
        w * 0.78,
        h * 0.28,
        40,
        w * 0.78,
        h * 0.28,
        w * 0.75
      );
      rad.addColorStop(0, "rgba(52, 211, 153, 0.22)");
      rad.addColorStop(1, "rgba(52, 211, 153, 0)");
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);
    }
    // bgMode === "transparent" leaves alpha = 0

    // 2. Vertical anchor matching the editorial floating style (top / center / bottom)
    const blockH = aspect === "9:16" ? 560 : aspect === "4:5" ? 500 : 470;
    const bandY =
      position === "top"
        ? Math.round(h * (aspect === "9:16" ? 0.22 : 0.14))
        : position === "center"
          ? Math.round((h - blockH) / 2)
          : Math.round(h - blockH - h * (aspect === "9:16" ? 0.12 : 0.09));

    // Soft invisible scrim ONLY on photo mode (never a boxy card!) so white/light text is readable on bright sky/trees
    if (bgMode === "photo" && photoImg && inkTheme !== "dark") {
      const scrim = ctx.createLinearGradient(
        0,
        bandY - 140,
        0,
        bandY + blockH + 140
      );
      scrim.addColorStop(0, "rgba(0,0,0,0)");
      scrim.addColorStop(0.32, "rgba(0,0,0,0.28)");
      scrim.addColorStop(0.68, "rgba(0,0,0,0.28)");
      scrim.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, bandY - 140, w, blockH + 280);
    }

    // Ink palette
    const primaryColor =
      inkTheme === "white"
        ? "#FFFFFF"
        : inkTheme === "emerald"
          ? "#6EE7B7"
          : "#0F172A";
    const labelColor =
      inkTheme === "white"
        ? "rgba(255,255,255,0.82)"
        : inkTheme === "emerald"
          ? "rgba(236,253,245,0.88)"
          : "rgba(15,23,42,0.72)";
    const routeStroke =
      inkTheme === "white"
        ? "rgba(255,255,255,0.95)"
        : inkTheme === "emerald"
          ? "#34D399"
          : "#0F172A";
    const shadowColor =
      inkTheme === "dark"
        ? "rgba(255,255,255,0.45)"
        : "rgba(0,0,0,0.58)";

    ctx.save();
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = bgMode === "transparent" ? 6 : 16;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3;

    // 3. Build Left 2-Column Stat Grid (exact Strava editorial hierarchy from reference image)
    const isCycle = session.activity_type === "cycle";
    const distanceVal =
      session.distance_km > 0 ? `${session.distance_km.toFixed(2)} km` : "—";
    const timeVal = formatDurationClock(
      session.moving_sec || session.duration_sec
    );
    const paceOrSpeedLabel = isCycle ? "Avg Speed" : "Avg Pace";
    const paceOrSpeedVal = isCycle
      ? session.avg_speed_kmh
        ? `${session.avg_speed_kmh.toFixed(1)} km/h`
        : "— km/h"
      : formatPaceWithUnit(session.avg_pace_sec_per_km);

    const elevVal =
      session.elevation_gain_m > 0
        ? `${Math.round(session.elevation_gain_m)} m`
        : bestSplitPace
          ? formatPaceWithUnit(bestSplitPace)
          : `${ACTIVITY_META[session.activity_type]?.shortLabel || "Lari"}`;
    const elevLabel =
      session.elevation_gain_m > 0
        ? "Elevation Gain"
        : bestSplitPace
          ? "Best Split"
          : "Activity";

    const caloriesVal = `${session.calories_burned.toLocaleString("id-ID")} kkal`;

    const col1: { label: string; value: string }[] = [
      { label: "Distance", value: distanceVal },
      { label: "Moving Time", value: timeVal },
      { label: paceOrSpeedLabel, value: paceOrSpeedVal },
    ];

    const col2: { label: string; value: string }[] = [
      { label: elevLabel, value: elevVal },
      { label: "Calories", value: caloriesVal },
    ];

    if (showNutritionTag) {
      col2.push({
        label: surplusKcal > 0 ? "Target Bakar" : "Energi",
        value:
          surplusKcal > 0
            ? `${Math.min(100, Math.round((session.calories_burned / surplusKcal) * 100))}% Tuntas`
            : `−${session.calories_burned} kkal`,
      });
    } else if (session.avg_speed_kmh && !isCycle) {
      col2.push({
        label: "Avg Speed",
        value: `${session.avg_speed_kmh.toFixed(1)} km/h`,
      });
    }

    const padSide = 68;
    const statsAreaW = hasRoute ? 520 : w - padSide * 2;
    const col1X = padSide;
    const col2X = hasRoute ? padSide + 265 : padSide + 380;
    const rowStartY = bandY + 55;
    const rowGap = 152;

    const drawStatColumn = (
      items: { label: string; value: string }[],
      x: number
    ) => {
      items.forEach((item, idx) => {
        const y = rowStartY + idx * rowGap;
        ctx.fillStyle = labelColor;
        ctx.font = "500 28px Inter, system-ui, -apple-system, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(item.label, x, y);

        ctx.fillStyle = primaryColor;
        ctx.font = "700 46px Inter, system-ui, -apple-system, sans-serif";
        ctx.fillText(item.value, x, y + 54);
      });
    };

    drawStatColumn(col1, col1X);
    drawStatColumn(col2, col2X);

    // 4. Right Side — Floating Route Polyline (just like reference image!)
    if (hasRoute) {
      const routeBoxX = padSide + statsAreaW + 20;
      const routeBoxY = bandY + 12;
      const routeBoxW = w - routeBoxX - padSide;
      const routeBoxH = blockH - 44;

      const pts = projectRoute(
        session.route_points,
        routeBoxX,
        routeBoxY,
        routeBoxW,
        routeBoxH
      );

      if (pts.length >= 2) {
        // Subtle glow under route line
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.strokeStyle = routeStroke;
        ctx.lineWidth = 8.5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();

        // Start dot (subtle filled dot)
        const startPt = pts[0];
        const endPt = pts[pts.length - 1];

        ctx.beginPath();
        ctx.arc(startPt.x, startPt.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = inkTheme === "dark" ? "#1b7a56" : "#34D399";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = primaryColor;
        ctx.stroke();

        // End dot
        ctx.beginPath();
        ctx.arc(endPt.x, endPt.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = primaryColor;
        ctx.fill();

        // Optional clean tiny route labels like reference image (Thônes / Faverges style)
        if (showLocation) {
          ctx.font = "500 24px Inter, system-ui, -apple-system, sans-serif";
          ctx.fillStyle = labelColor;
          ctx.textAlign = "center";

          const locLabel = session.location_label?.trim();
          if (locLabel) {
            const topPt = pts.reduce((a, b) => (a.y < b.y ? a : b));
            ctx.fillText(
              locLabel.slice(0, 24),
              Math.min(w - 110, Math.max(routeBoxX + 60, topPt.x)),
              Math.max(routeBoxY - 8, topPt.y - 20)
            );
          }

          const bottomPt = pts.reduce((a, b) => (a.y > b.y ? a : b));
          ctx.fillText(
            `${session.distance_km.toFixed(1)} km`,
            Math.min(w - 90, Math.max(routeBoxX + 50, bottomPt.x)),
            Math.min(routeBoxY + routeBoxH + 34, bottomPt.y + 38)
          );
        }
        ctx.restore();
      }
    }

    // 5. Minimalist Brand & Date Footer/Header
    if (showBrand) {
      const dateStr = new Date(session.started_at).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      const brandY = position === "bottom" ? 84 : h - 76;

      ctx.textAlign = "left";
      ctx.fillStyle = primaryColor;
      ctx.font = "700 32px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("asupin", padSide, brandY);

      ctx.fillStyle = labelColor;
      ctx.font = "500 24px Inter, system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      const metaRight =
        showLocation && session.location_label
          ? `${session.title} • ${dateStr}`
          : `${session.title} • ${dateStr}`;
      ctx.fillText(metaRight.slice(0, 42), w - padSide, brandY);
    }

    ctx.restore();
  }, [
    aspect,
    bgMode,
    bestSplitPace,
    hasRoute,
    inkTheme,
    photoImg,
    position,
    session,
    showBrand,
    showLocation,
    showNutritionTag,
    surplusKcal,
  ]);

  useEffect(() => {
    if (open) {
      renderCanvas();
    }
  }, [open, renderCanvas]);

  if (!open) return null;

  const getPngBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => {
      canvasRef.current?.toBlob((blob) => resolve(blob), "image/png", 1.0);
    });

  const handleDownload = async () => {
    setExporting(true);
    try {
      const blob = await getPngBlob();
      if (!blob) throw new Error("Gagal membuat gambar");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const suffix = bgMode === "transparent" ? "stiker" : aspect.replace(":", "x");
      a.href = url;
      a.download = `asupin-run-${session.local_date}-${suffix}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify?.(
        bgMode === "transparent"
          ? "Stiker transparan PNG berhasil diunduh!"
          : "Kartu foto lari HD berhasil diunduh!",
        "success"
      );
    } catch {
      onNotify?.("Gagal mengunduh gambar.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    setExporting(true);
    try {
      const blob = await getPngBlob();
      if (!blob) throw new Error("Gagal membuat gambar");
      const file = new File([blob], `asupin-${session.local_date}.png`, {
        type: "image/png",
      });
      if (
        typeof navigator !== "undefined" &&
        "canShare" in navigator &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: session.title,
          text: `${session.title} — ${session.distance_km.toFixed(2)} km • ${formatPaceWithUnit(session.avg_pace_sec_per_km)} • ${session.calories_burned} kkal via Asupin`,
          files: [file],
        });
        onNotify?.("Berhasil dibagikan!", "success");
      } else {
        await handleDownload();
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        onNotify?.("Fitur share tidak didukung browser ini, file diunduh.", "info");
        await handleDownload();
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-emerald-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#1b7a56] text-white flex items-center justify-center">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-bold text-emerald-950 text-base leading-tight">
                Studio Kartu Foto &amp; Jalur Lari
              </h3>
              <p className="text-xs text-emerald-700/80">
                Foto diproses 100% di perangkatmu — aman &amp; langsung HD PNG
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-emerald-800 hover:bg-emerald-50 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5 p-5">
          {/* Live Canvas Preview */}
          <div className="md:col-span-6 flex flex-col items-center justify-center">
            <div
              className="relative rounded-2xl overflow-hidden border border-emerald-200 shadow-lg flex items-center justify-center"
              style={{
                backgroundImage:
                  bgMode === "transparent"
                    ? "linear-gradient(45deg, #d1d5db 25%, transparent 25%), linear-gradient(-45deg, #d1d5db 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d1d5db 75%), linear-gradient(-45deg, transparent 75%, #d1d5db 75%)"
                    : undefined,
                backgroundSize: "18px 18px",
                backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0px",
                backgroundColor: bgMode === "transparent" ? "#f3f4f6" : "#0b241c",
              }}
            >
              <canvas
                ref={canvasRef}
                className="block max-h-[58vh] w-auto max-w-full object-contain"
              />
            </div>
            <p className="text-[11px] text-emerald-700/75 mt-2 text-center">
              {bgMode === "transparent"
                ? "Mode Stiker Transparan: tempel langsung di atas foto/video IG Story!"
                : "Tips: pakai tombol Posisi Overlay agar teks & rute pas di area kosong fotomu."}
            </p>
          </div>

          {/* Controls */}
          <div className="md:col-span-6 space-y-4">
            {/* Background Photo Picker */}
            <div className="rounded-2xl bg-emerald-50/60 border border-emerald-100 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-[#1b7a56]" />
                  Background Foto / Stiker
                </span>
                {photoName && (
                  <span className="text-[11px] text-emerald-700 truncate max-w-[140px]">
                    {photoName}
                  </span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    bgMode === "photo"
                      ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  Pilih Foto
                </button>
                <button
                  type="button"
                  onClick={() => setBgMode("gradient")}
                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    bgMode === "gradient"
                      ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                  }`}
                >
                  Gelap Elegan
                </button>
                <button
                  type="button"
                  onClick={() => setBgMode("transparent")}
                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                    bgMode === "transparent"
                      ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Stiker PNG
                </button>
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                Rasio Gambar
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ASPECT_DIMS) as AspectKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAspect(key)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      aspect === key
                        ? "bg-emerald-950 text-white border-emerald-950"
                        : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                    }`}
                  >
                    {ASPECT_DIMS[key].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Overlay Vertical Position */}
            <div>
              <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                Posisi Statistik &amp; Jalur
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "top", label: "Atas (Ala Strava)" },
                    { key: "center", label: "Tengah" },
                    { key: "bottom", label: "Bawah" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setPosition(item.key)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      position === item.key
                        ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                        : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Ink Theme */}
            <div>
              <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                Warna Teks &amp; Garis Rute
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "white", label: "Putih Klasik" },
                    { key: "emerald", label: "Hijau Asupin" },
                    { key: "dark", label: "Gelap (Langit Terang)" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setInkTheme(item.key)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      inkTheme === item.key
                        ? "bg-emerald-950 text-white border-emerald-950"
                        : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <div className="flex flex-wrap gap-2">
              {[
                {
                  active: showLocation,
                  toggle: () => setShowLocation((v) => !v),
                  label: "Label Lokasi Rute",
                },
                {
                  active: showBrand,
                  toggle: () => setShowBrand((v) => !v),
                  label: "Watermark Asupin",
                },
                {
                  active: showNutritionTag,
                  toggle: () => setShowNutritionTag((v) => !v),
                  label: "Target Bakar Gizi",
                },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={t.toggle}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                    t.active
                      ? "bg-emerald-50 text-[#1b7a56] border-[#1b7a56]"
                      : "bg-white text-emerald-800/70 border-emerald-200"
                  }`}
                >
                  {t.active && <Check className="h-3 w-3" />}
                  {t.label}
                </button>
              ))}
            </div>

            {!hasRoute && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 flex items-start gap-2">
                <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Sesi ini dicatat manual tanpa jalur GPS, jadi kartu menampilkan
                  statistik lengkap saja. Rekam pakai GPS Live untuk menampilkan
                  jalur rute otomatis!
                </span>
              </div>
            )}

            {/* Download / Share Actions */}
            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownload}
                className="flex-1 py-3 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#156546] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {bgMode === "transparent" ? "Unduh Stiker PNG" : "Unduh Foto HD"}
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleShare}
                className="py-3 px-4 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Share2 className="h-4 w-4" />
                Bagikan
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
