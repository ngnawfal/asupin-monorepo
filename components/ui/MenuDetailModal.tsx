"use client";

import React, { useEffect, useState } from "react";
import { Info, Plus, Store, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { MenuDetail } from "@/lib/types";
import { Eyebrow } from "@/components/ds";
import {
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
} from "./MedicalBadge";
import type { LoggableMenu } from "./LogMenuModal";

export function MenuDetailModal({
  menuId,
  onClose,
  onSelectLog,
}: {
  menuId: string | null;
  onClose: () => void;
  onSelectLog?: (menu: LoggableMenu) => void;
}) {
  const [detail, setDetail] = useState<MenuDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!menuId) {
      setDetail(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getMenuDetail(menuId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Gagal memuat detail menu"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [menuId]);

  useEffect(() => {
    if (!menuId) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuId, onClose]);

  if (!menuId) return null;

  const macros = detail
    ? [
        { label: "Kalori", value: String(Math.round(detail.nutrition.calories)), unit: "kkal" },
        { label: "Protein", value: detail.nutrition.protein_g.toFixed(1), unit: "g" },
        { label: "Karbo", value: detail.nutrition.carbs_g.toFixed(1), unit: "g" },
        { label: "Lemak", value: detail.nutrition.fat_g.toFixed(1), unit: "g" },
      ]
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-4">
      <div className="fixed inset-0 bg-ink-950/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-detail-title"
        className="anim-rise relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-ink-100 bg-surface shadow-[0_24px_60px_-24px_rgba(24,23,19,0.35)]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-ink-100 bg-surface px-5 py-4">
          <h2
            id="menu-detail-title"
            className="text-base font-medium tracking-[-0.01em] text-ink-950"
          >
            Detail menu
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="-mr-1.5 rounded-xl p-1.5 text-ink-500 hover:bg-ink-50 hover:text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {loading && (
            <div className="space-y-3" aria-live="polite">
              <div className="skeleton h-6 w-2/3" />
              <div className="skeleton h-4 w-1/3" />
              <div className="skeleton h-16 w-full" />
              <p className="text-[13px] text-ink-500">Memuat komposisi menu…</p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {detail && !loading && (
            <div className="space-y-5">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xl font-medium tracking-[-0.02em] text-ink-950">
                      {detail.name}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-500">
                      <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{detail.vendor_name}</span>
                    </p>
                  </div>
                  <p className="num shrink-0 font-mono text-lg text-ink-950">
                    {detail.is_estimate ? "~" : ""}
                    {formatRupiah(detail.price_idr)}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <MedicalSafeBadge safe={detail.medical_safe} />
                  {detail.is_estimate && <EstimateBadge />}
                  {detail.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-ink-50 px-2.5 py-1 text-xs text-ink-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {detail.is_estimate && (
                <p className="flex items-start gap-2 rounded-xl bg-ink-50 px-3.5 py-2.5 text-xs leading-relaxed text-ink-700">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
                  <span>
                    Menu, harga, dan gizi ini merupakan estimasi otomatis untuk
                    jenis warung terkait. Pastikan kembali bahan dan harga asli
                    di tempat, terutama jika kamu memiliki alergi.
                  </span>
                </p>
              )}

              <MedicalWarningsList warnings={detail.medical_warnings} />

              <dl className="grid grid-cols-4 divide-x divide-ink-100 border-y border-ink-100 py-3">
                {macros.map((m) => (
                  <div key={m.label} className="px-2 text-center first:pl-0 last:pr-0">
                    <dt className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-500">
                      {m.label}
                    </dt>
                    <dd className="num mt-1 text-lg font-medium tracking-[-0.02em] text-ink-950">
                      {m.value}
                      <span className="ml-0.5 text-[11px] font-normal tracking-normal text-ink-500">
                        {m.unit}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>

              <div>
                <Eyebrow className="mb-2">Komposisi bahan</Eyebrow>
                {detail.components.length === 0 ? (
                  <p className="text-[13px] text-ink-500">
                    Belum ada data rincian bahan.
                  </p>
                ) : (
                  <ul className="divide-y divide-ink-100 border-y border-ink-100">
                    {detail.components.map((c, idx) => (
                      <li
                        key={`${c.name}-${idx}`}
                        className="flex items-baseline justify-between gap-3 py-2 text-sm"
                      >
                        <span className="text-ink-900">{c.name}</span>
                        <span className="num shrink-0 font-mono text-[13px] text-ink-500">
                          {c.grams} g
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <MedicalDisclaimer text={detail.disclaimer} />

              {onSelectLog && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectLog({
                      menu_id: detail.menu_id,
                      name: detail.name,
                      vendor_name: detail.vendor_name,
                      price_idr: detail.price_idr,
                      nutrition: detail.nutrition,
                    });
                    onClose();
                  }}
                  className="press flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Catat menu ini ke tracker
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
