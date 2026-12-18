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
    compact ? "h-6 px-2.5 text-[11px]" : "h-7 px-3 text-xs"
  }`;
}

/**
 * Medical Guard verdict for one menu. Only a verified `true` reads as safe; `null` (estimates and
 * unchecked menus) is always "Belum terverifikasi".
 */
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
        title="Lolos Medical Guard untuk profil kesehatanmu"
        className={`${pill(compact)} bg-brand-soft text-brand-deep`}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        Aman untuk kondisimu
      </span>
    );
  }
  if (safe === false) {
    return (
      <span
        title="Medical Guard menandai menu ini tidak cocok untuk profil kesehatanmu"
        className={`${pill(compact)} bg-coral-soft text-ink-900`}
      >
        <X className="h-3.5 w-3.5 text-coral" strokeWidth={2.5} aria-hidden="true" />
        Tidak disarankan
      </span>
    );
  }
  return (
    <span
      title="Belum dicek Medical Guard dengan data bahan yang lengkap"
      className={`${pill(compact)} bg-ink-100 text-ink-700`}
    >
      <CircleHelp className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
      Belum terverifikasi
    </span>
  );
}

/** Medical Guard notes: one compact amber row per rule, labelled with the rule it comes from. */
export function MedicalWarningsList({
  warnings,
}: {
  warnings?: MedicalWarning[] | null;
}) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <ul className="space-y-1.5" aria-label="Catatan Medical Guard">
      {warnings.map((w, idx) => (
        <li
          key={`${w.rule_key}-${idx}`}
          className="flex items-start gap-2.5 rounded-2xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-ink-800 ring-1 ring-inset ring-amber-200/70"
        >
          <span
            className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700"
            aria-hidden="true"
          >
            <AlertTriangle className="h-3 w-3" strokeWidth={2.25} />
          </span>
          <p className="min-w-0">
            <span className="mr-1.5 font-semibold text-amber-900">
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
      className={`${pill(compact)} bg-ink-100 text-ink-700`}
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
      title="Sumber data tempat makan"
      className={`${pill(compact)} bg-surface text-ink-600 ring-1 ring-inset ring-ink-100`}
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
      <Star className="h-3.5 w-3.5 fill-lime-deep text-lime-deep" aria-hidden="true" />
      <span className="num font-medium">{rating.toFixed(1)}</span>
      {reviewsCount !== null && reviewsCount !== undefined && (
        <span className="num text-ink-500">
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
    <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-500">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
      <span>
        {text ||
          "Informasi gizi dan Medical Guard bukan pengganti saran dokter atau ahli gizi."}
      </span>
    </p>
  );
}
