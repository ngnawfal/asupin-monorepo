"use client";

import React from "react";
import {
  AlertTriangle,
  HelpCircle,
  Info,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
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
