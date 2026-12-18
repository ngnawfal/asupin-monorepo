"use client";

import React from "react";
import {
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Navigation,
  Undo2,
  ArrowUp,
  LocateOff,
  X,
} from "lucide-react";
import { IconButton } from "@/components/ds";
import { compassLabel, formatGuideDistance, type RouteGuide } from "@/lib/routeGuide";

/**
 * Turn-by-turn style guidance for a saved route: where to go now, the next turn, and how much is
 * left. `guide` is null until the first GPS fix.
 */
export function RouteGuideCard({
  name,
  guide,
  gpsDenied,
  onClose,
  className = "",
}: {
  name: string;
  guide: RouteGuide | null;
  gpsDenied?: boolean;
  onClose: () => void;
  className?: string;
}) {
  let icon: React.ReactNode;
  let title: string;
  let detail: string | null = null;
  let tone = "bg-surface/95 text-ink-900";

  if (!guide) {
    icon = <LocateOff className="h-5 w-5" aria-hidden="true" />;
    title = gpsDenied ? "Lokasi belum bisa dibaca" : "Mencari sinyal GPS…";
    detail = gpsDenied
      ? "Aktifkan izin lokasi agar arah rute muncul."
      : `Rute ${name} siap. Arahan muncul begitu posisimu ketemu.`;
  } else if (guide.state === "arrived") {
    icon = <Flag className="h-5 w-5" aria-hidden="true" />;
    title = "Kamu sampai di ujung rute";
    detail = `Total ${formatGuideDistance(guide.totalM)}.`;
    tone = "bg-brand-soft text-brand-deep";
  } else if (guide.state === "approach") {
    icon = (
      <Navigation
        className="h-5 w-5"
        style={{ transform: `rotate(${Math.round(guide.bearingToTargetDeg - 45)}deg)` }}
        aria-hidden="true"
      />
    );
    title = `Menuju titik awal · ${formatGuideDistance(guide.offsetM)}`;
    detail = `Jalan ke arah ${compassLabel(guide.bearingToTargetDeg)}, ikuti garis oranye.`;
  } else if (guide.state === "off") {
    icon = (
      <Navigation
        className="h-5 w-5"
        style={{ transform: `rotate(${Math.round(guide.bearingToTargetDeg - 45)}deg)` }}
        aria-hidden="true"
      />
    );
    title = `Keluar jalur ${formatGuideDistance(guide.offsetM)}`;
    detail = `Kembali ke garis biru ke arah ${compassLabel(guide.bearingToTargetDeg)}.`;
    tone = "bg-coral-soft text-coral-deep";
  } else if (guide.turn) {
    const { direction, inM } = guide.turn;
    icon =
      direction === "kanan" ? (
        <CornerUpRight className="h-5 w-5" aria-hidden="true" />
      ) : direction === "kiri" ? (
        <CornerUpLeft className="h-5 w-5" aria-hidden="true" />
      ) : (
        <Undo2 className="h-5 w-5" aria-hidden="true" />
      );
    title =
      direction === "putar"
        ? `Putar balik dalam ${formatGuideDistance(inM)}`
        : `Belok ${direction} dalam ${formatGuideDistance(inM)}`;
    detail = `Sisa ${formatGuideDistance(guide.remainingM)} dari ${formatGuideDistance(guide.totalM)}.`;
  } else {
    icon = <ArrowUp className="h-5 w-5" aria-hidden="true" />;
    title = "Lurus, ikuti rute";
    detail = `Sisa ${formatGuideDistance(guide.remainingM)} dari ${formatGuideDistance(guide.totalM)}.`;
  }

  const pct = guide ? Math.min(100, Math.round((guide.progressM / guide.totalM) * 100)) : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto rounded-2xl p-1.5 shadow-card ${tone} ${className}`}
    >
      <div className="flex items-center gap-3 py-1 pl-2.5 pr-1">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/70">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold leading-tight">{title}</p>
          {detail && <p className="mt-0.5 truncate text-[12px] opacity-80">{detail}</p>}
        </div>
        <IconButton label="Lepas panduan rute" onClick={onClose} className="!h-8 !w-8 shrink-0">
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </IconButton>
      </div>
      {guide && (
        <div className="mx-2.5 mb-1.5 mt-1 h-1 overflow-hidden rounded-full bg-black/10" aria-hidden="true">
          <div className="h-full rounded-full bg-current opacity-70" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
