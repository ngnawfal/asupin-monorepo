"use client";

import React from "react";
import {
  AlertTriangle,
  Check,
  CircleHelp,
  Database,
  Info,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { DATA_SOURCE_LABELS, RULE_KEY_LABELS } from "@/lib/format";
import type { MedicalWarning } from "@/lib/types";

/** Shared pill geometry: compact for dense cards, regular for detail views. */
function pill(compact: boolean) {
  return `inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap ${
    compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
  }`;
}

export function MedicalSafeBadge({
  safe,
  compact = false,
}: {
  safe: boolean | null | undefined;
  compact?: boolean;
}) {
  if (safe === true) {
    return (
      <span className={`${pill(compact)} bg-brand-soft text-ink-900`}>
        <Check className="h-3.5 w-3.5 text-brand" strokeWidth={2.25} aria-hidden="true" />
        Aman medis
      </span>
    );
  }
  if (safe === false) {
    return (
      <span className={`${pill(compact)} bg-sambal-soft text-sambal`}>
        <X className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
        Tidak disarankan
      </span>
    );
  }
  return (
    <span className={`${pill(compact)} bg-ink-50 text-ink-700`}>
      <CircleHelp className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
      Belum terverifikasi
    </span>
  );
}

/** Medical Guard notes: one compact line per rule, labelled with the rule it comes from. */
export function MedicalWarningsList({
  warnings,
}: {
  warnings?: MedicalWarning[] | null;
}) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <ul className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
      {warnings.map((w, idx) => (
        <li
          key={`${w.rule_key}-${idx}`}
          className="flex items-start gap-2 text-xs leading-relaxed text-ink-800"
        >
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <p className="min-w-0">
            <span className="mr-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-amber-800">
              {RULE_KEY_LABELS[w.rule_key] || w.condition}
            </span>
            {w.message}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function EstimateBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title="Menu, harga, dan gizi merupakan estimasi otomatis berdasarkan jenis warung."
      className={`${pill(compact)} bg-ink-50 text-ink-700`}
    >
      <Sparkles className="h-3 w-3 text-ink-500" aria-hidden="true" />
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
      className={`inline-flex items-center gap-1 rounded-full border border-ink-100 bg-surface font-medium whitespace-nowrap text-ink-700 ${
        compact ? "px-2 py-0.5 text-[10.5px]" : "px-2.5 py-0.5 text-[11px]"
      }`}
    >
      <Database className="h-3 w-3 text-ink-400" aria-hidden="true" />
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
    <span className="inline-flex items-center gap-1 text-xs text-ink-800">
      <Star className="h-3.5 w-3.5 fill-kunyit text-kunyit" aria-hidden="true" />
      <span className="num font-mono">{rating.toFixed(1)}</span>
      {reviewsCount !== null && reviewsCount !== undefined && (
        <span className="num font-mono text-ink-500">
          ({reviewsCount.toLocaleString("id-ID")})
        </span>
      )}
    </span>
  );
}

export function DataAttribution({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-500">
      <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
      <span>{text}</span>
    </p>
  );
}

export function MedicalDisclaimer({ text }: { text?: string | null }) {
  return (
    <p className="flex items-start gap-2 border-t border-ink-100 pt-3 text-xs leading-relaxed text-ink-500">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
      <span>
        {text ||
          "Informasi gizi dan Medical Guard bukan pengganti saran dokter atau ahli gizi."}
      </span>
    </p>
  );
}
