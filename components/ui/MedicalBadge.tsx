"use client";

import React from "react";
import {
  AlertTriangle,
  Database,
  HelpCircle,
  Info,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { DATA_SOURCE_LABELS } from "@/lib/format";
import type { MedicalWarning } from "@/lib/types";

export function MedicalSafeBadge({
  safe,
  compact = false,
}: {
  safe: boolean | null | undefined;
  compact?: boolean;
}) {
  if (safe === true) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold ${
          compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5 text-[#1b7a56]" />
        Aman Medis
      </span>
    );
  }
  if (safe === false) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 text-red-700 font-semibold ${
          compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
        }`}
      >
        <ShieldAlert className="h-3.5 w-3.5 text-red-600" />
        Tidak Disarankan
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-medium ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
      Belum Terverifikasi
    </span>
  );
}

export function MedicalWarningsList({
  warnings,
}: {
  warnings?: MedicalWarning[] | null;
}) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {warnings.map((w, idx) => (
        <div
          key={`${w.rule_key}-${idx}`}
          className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-xs text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold uppercase tracking-wide text-[10px] text-amber-700 mr-1.5">
              {w.condition}
            </span>
            <span>{w.message}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function EstimateBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title="Menu, harga, dan gizi merupakan estimasi otomatis berdasarkan jenis warung."
      className={`inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <Sparkles className="h-3 w-3 text-amber-600" />
      Estimasi
    </span>
  );
}

export function DataSourceBadge({
  source,
  hasGrab = false,
  compact = false,
}: {
  source?: string | null;
  hasGrab?: boolean;
  compact?: boolean;
}) {
  if ((!source || source === "manual") && !hasGrab) return null;
  const isGrab = source === "grab" || hasGrab;
  const label =
    source === "grab"
      ? "GrabFood"
      : hasGrab && source && source !== "manual"
        ? `${DATA_SOURCE_LABELS[source] || source} · GrabFood`
        : hasGrab
          ? "GrabFood"
          : DATA_SOURCE_LABELS[source!] || source;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium ${
        isGrab
          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
          : "bg-slate-100 border-slate-200 text-slate-700"
      } ${compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"}`}
    >
      <Database
        className={`h-3 w-3 ${isGrab ? "text-[#1b7a56]" : "text-slate-500"}`}
      />
      {label}
    </span>
  );
}

export function PlaceRatingBadge({
  rating,
  reviewsCount,
}: {
  rating?: number | null;
  reviewsCount?: number | null;
}) {
  if (rating === null || rating === undefined) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
      <span>{rating.toFixed(1)}</span>
      {reviewsCount !== null && reviewsCount !== undefined && (
        <span className="font-normal text-emerald-700/80">
          ({reviewsCount.toLocaleString("id-ID")})
        </span>
      )}
    </span>
  );
}

export function DataAttribution({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2 text-[11px] text-slate-600">
      <Database className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
      <p>{text}</p>
    </div>
  );
}

export function MedicalDisclaimer({ text }: { text?: string | null }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-white border border-emerald-100 px-3.5 py-2.5 text-xs text-emerald-800/80">
      <Info className="h-4 w-4 text-[#1b7a56] shrink-0 mt-0.5" />
      <p>
        {text ||
          "Informasi gizi dan Medical Guard bukan pengganti saran dokter atau ahli gizi."}
      </p>
    </div>
  );
}
