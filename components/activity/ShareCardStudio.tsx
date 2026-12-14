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
import { Button, Eyebrow, IconButton } from "@/components/ds";
import { useFocusTrap } from "@/lib/useFocusTrap";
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

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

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
  const dialogRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useFocusTrap(open, dialogRef, onClose);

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
      grad.addColorStop(0, "#0f2a1d");
      grad.addColorStop(0.5, "#173b2a");
      grad.addColorStop(1, "#091b12");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const rad = ctx.createRadialGradient(
        w * 0.8,
        h * 0.24,
        40,
        w * 0.8,
        h * 0.24,
        w * 0.72
      );
      rad.addColorStop(0, "rgba(212, 243, 106, 0.22)");
      rad.addColorStop(1, "rgba(212, 243, 106, 0)");
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Vertical anchor (top / center / bottom)
    const blockH = aspect === "9:16" ? 560 : aspect === "4:5" ? 500 : 470;
    const bandY =
      position === "top"
        ? Math.round(h * (aspect === "9:16" ? 0.22 : 0.14))
        : position === "center"
          ? Math.round((h - blockH) / 2)
          : Math.round(h - blockH - h * (aspect === "9:16" ? 0.12 : 0.09));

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

    const primaryColor =
      inkTheme === "white"
        ? "#FFFFFF"
        : inkTheme === "emerald"
          ? "#D4F36A"
          : "#0E1511";
    const labelColor =
      inkTheme === "white"
        ? "rgba(255,255,255,0.82)"
        : inkTheme === "emerald"
          ? "rgba(242,251,210,0.90)"
          : "rgba(14,21,17,0.74)";
    const routeStroke =
      inkTheme === "white"
        ? "rgba(255,255,255,0.95)"
        : inkTheme === "emerald"
          ? "#D4F36A"
          : "#0E1511";
    const shadowColor =
      inkTheme === "dark" ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.58)";

    ctx.save();
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = bgMode === "transparent" ? 6 : 16;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3;

    // 3. Left 2-Column Stat Grid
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

    // 4. Right Side Floating Route Polyline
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

        const startPt = pts[0];
        const endPt = pts[pts.length - 1];

        ctx.beginPath();
        ctx.arc(startPt.x, startPt.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = inkTheme === "dark" ? "#1b7a56" : "#d4f36a";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = primaryColor;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(endPt.x, endPt.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = primaryColor;
        ctx.fill();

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

    // 5. Minimalist Brand & Date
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
      ctx.fillText(`${session.title} • ${dateStr}`.slice(0, 42), w - padSide, brandY);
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
    if (open) renderCanvas();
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
        onNotify?.("Browser belum mendukung share langsung — file diunduh.", "info");
        await handleDownload();
      }
    } finally {
      setExporting(false);
    }
  };

  const optionPill = (active: boolean) =>
    `press inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer ${FOCUS} ${
      active
        ? "bg-forest text-white shadow-xs"
        : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-ink-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-studio-title"
        className="anim-rise relative flex max-h-[93dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-surface shadow-float outline-none pb-[env(safe-area-inset-bottom)] sm:max-h-[90dvh] sm:rounded-3xl"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-ink-200 sm:hidden" aria-hidden="true" />

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-ink-100 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <Eyebrow className="mb-1">Bagikan aktivitas</Eyebrow>
            <h2
              id="share-studio-title"
              className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950"
            >
              Studio Kartu Foto &amp; Jalur Lari
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-500">
              Foto diproses 100% di perangkatmu — aman &amp; langsung HD PNG.
            </p>
          </div>
          <IconButton label="Tutup studio foto" onClick={onClose}>
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </IconButton>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 md:grid-cols-12 sm:p-6">
          {/* Live Canvas Preview */}
          <div className="flex flex-col items-center justify-center md:col-span-6">
            <div
              className="relative flex items-center justify-center overflow-hidden rounded-2xl ring-1 ring-ink-200 shadow-card"
              style={{
                backgroundImage:
                  bgMode === "transparent"
                    ? "linear-gradient(45deg, #d7dfda 25%, transparent 25%), linear-gradient(-45deg, #d7dfda 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d7dfda 75%), linear-gradient(-45deg, transparent 75%, #d7dfda 75%)"
                    : undefined,
                backgroundSize: "18px 18px",
                backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0px",
                backgroundColor: bgMode === "transparent" ? "#f4f6f5" : "#0f2a1d",
              }}
            >
              <canvas
                ref={canvasRef}
                aria-label="Pratinjau kartu foto lari"
                className="block max-h-[54dvh] w-auto max-w-full object-contain"
              />
            </div>
            <p className="mt-2.5 text-center text-[12px] text-ink-500">
              {bgMode === "transparent"
                ? "Mode Stiker Transparan: tempel langsung di atas foto/video IG Story."
                : "Geser Posisi Overlay agar teks & rute pas di area kosong fotomu."}
            </p>
          </div>

          {/* Controls */}
          <div className="space-y-4 md:col-span-6">
            {/* Background Picker */}
            <div className="space-y-2.5 rounded-2xl bg-canvas p-3.5 ring-1 ring-ink-100">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-900">
                  <ImageIcon className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Background Foto / Stiker
                </span>
                {photoName && (
                  <span className="max-w-[140px] truncate text-[11px] text-ink-500">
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
                  className={optionPill(bgMode === "photo")}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  Pilih Foto
                </button>
                <button
                  type="button"
                  onClick={() => setBgMode("gradient")}
                  className={optionPill(bgMode === "gradient")}
                >
                  Gelap Elegan
                </button>
                <button
                  type="button"
                  onClick={() => setBgMode("transparent")}
                  className={optionPill(bgMode === "transparent")}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Stiker PNG
                </button>
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <p className="mb-1.5 text-[12px] font-semibold text-ink-900">Rasio Gambar</p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ASPECT_DIMS) as AspectKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={aspect === key}
                    onClick={() => setAspect(key)}
                    className={optionPill(aspect === key)}
                  >
                    {ASPECT_DIMS[key].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Vertical Position */}
            <div>
              <p className="mb-1.5 text-[12px] font-semibold text-ink-900">
                Posisi Statistik &amp; Jalur
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "top", label: "Atas" },
                    { key: "center", label: "Tengah" },
                    { key: "bottom", label: "Bawah" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={position === item.key}
                    onClick={() => setPosition(item.key)}
                    className={optionPill(position === item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Ink Theme */}
            <div>
              <p className="mb-1.5 text-[12px] font-semibold text-ink-900">
                Warna Teks &amp; Garis Rute
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "white", label: "Putih" },
                    { key: "emerald", label: "Lime Asupin" },
                    { key: "dark", label: "Gelap" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={inkTheme === item.key}
                    onClick={() => setInkTheme(item.key)}
                    className={optionPill(inkTheme === item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Toggles */}
            <div className="flex flex-wrap gap-2">
              {[
                {
                  active: showLocation,
                  toggle: () => setShowLocation((v) => !v),
                  label: "Label lokasi rute",
                },
                {
                  active: showBrand,
                  toggle: () => setShowBrand((v) => !v),
                  label: "Watermark Asupin",
                },
                {
                  active: showNutritionTag,
                  toggle: () => setShowNutritionTag((v) => !v),
                  label: "Target bakar gizi",
                },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  aria-pressed={t.active}
                  onClick={t.toggle}
                  className={`press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition-colors cursor-pointer ${FOCUS} ${
                    t.active
                      ? "bg-brand-soft text-brand-deep ring-1 ring-brand/40"
                      : "bg-surface text-ink-600 ring-1 ring-ink-200 hover:bg-ink-50"
                  }`}
                >
                  {t.active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  {t.label}
                </button>
              ))}
            </div>

            {!hasRoute && (
              <div className="flex items-start gap-2 rounded-2xl bg-lime-soft px-3.5 py-2.5 text-[12px] leading-relaxed text-ink-800">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                <span>
                  Sesi manual tidak punya jalur GPS, jadi kartu menampilkan statistik lengkap.
                  Rekam GPS Live atau Buat Rute untuk memunculkan garis jalur!
                </span>
              </div>
            )}

            {/* Export Actions */}
            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button
                variant="primary"
                size="md"
                disabled={exporting}
                onClick={handleDownload}
                className="flex-1"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {bgMode === "transparent" ? "Unduh Stiker PNG" : "Unduh Foto HD"}
              </Button>
              <Button
                variant="secondary"
                size="md"
                disabled={exporting}
                onClick={handleShare}
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                Bagikan
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
