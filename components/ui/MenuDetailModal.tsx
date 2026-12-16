"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info, Plus, Store, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { useFocusTrap } from "@/lib/useFocusTrap";
import type { MenuDetail } from "@/lib/types";
import { Button, Eyebrow, IconButton } from "@/components/ds";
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
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(Boolean(menuId), dialogRef, onClose);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      if (!menuId) {
        setDetail(null);
        setLoading(false);
        return;
      }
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
    });
    return () => {
      active = false;
    };
  }, [menuId]);

  if (!menuId || typeof document === "undefined") return null;

  const macros = detail
    ? [
        { label: "Kalori", value: String(Math.round(detail.nutrition.calories)), unit: "kkal", tint: "tint-lime" },
        { label: "Protein", value: detail.nutrition.protein_g.toFixed(1), unit: "g", tint: "tint-teal" },
        { label: "Karbo", value: detail.nutrition.carbs_g.toFixed(1), unit: "g", tint: "tint-mint" },
        { label: "Lemak", value: detail.nutrition.fat_g.toFixed(1), unit: "g", tint: "tint-sky" },
      ]
    : [];

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center pt-12 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-forest/35 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-detail-title"
        className="anim-rise relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-surface shadow-float outline-none sm:max-h-[88dvh] sm:rounded-3xl"
      >
        <div className="shrink-0 border-b border-ink-100 bg-surface">
          <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ink-200 sm:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-4 px-5 pb-3 pt-2.5 sm:px-6 sm:pt-4">
            <h2
              id="menu-detail-title"
              className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950"
            >
              Detail menu
            </h2>
            <IconButton
              label="Tutup"
              onClick={onClose}
              className="shrink-0 bg-ink-100 text-ink-900 hover:bg-ink-200"
            >
              <X className="h-[18px] w-[18px]" />
            </IconButton>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-4 sm:px-6 sm:pb-6">
          {loading && (
            <div className="space-y-3" aria-live="polite">
              <div className="skeleton h-6 w-2/3" />
              <div className="skeleton h-4 w-1/3" />
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="skeleton h-16 rounded-2xl" />
                ))}
              </div>
              <p className="text-[13px] text-ink-500">Memuat komposisi menu…</p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-coral-soft px-4 py-3 text-sm text-ink-900"
            >
              {error}
            </div>
          )}

          {detail && !loading && (
            <div className="space-y-5">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xl font-semibold leading-snug tracking-[-0.02em] text-ink-950">
                      {detail.name}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-500">
                      <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{detail.vendor_name}</span>
                    </p>
                  </div>
                  <p className="num shrink-0 text-[22px] sm:text-[26px] font-medium leading-none tracking-[-0.03em] text-ink-950">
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
                      className="inline-flex h-7 items-center rounded-full bg-ink-50 px-3 text-xs text-ink-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {detail.is_estimate && (
                <p className="flex items-start gap-2.5 rounded-2xl bg-ink-50 px-4 py-3 text-xs leading-relaxed text-ink-700">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
                  <span>
                    Menu, harga, dan gizi ini merupakan estimasi otomatis untuk
                    jenis warung terkait. Pastikan kembali bahan dan harga asli
                    di tempat, terutama jika kamu memiliki alergi.
                  </span>
                </p>
              )}

              <MedicalWarningsList warnings={detail.medical_warnings} />

              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {macros.map((m) => (
                  <div key={m.label} className={`rounded-2xl px-3 py-3 ${m.tint}`}>
                    <dt className="text-[12px] font-medium text-ink-600">{m.label}</dt>
                    <dd className="num mt-1 text-[22px] font-medium leading-none tracking-[-0.03em] text-ink-950">
                      {m.value}
                      <span className="ml-1 text-[12px] font-normal tracking-normal text-ink-500">
                        {m.unit}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>

              <div>
                <Eyebrow className="mb-2">Komposisi bahan</Eyebrow>
                {detail.components.length === 0 ? (
                  <p className="rounded-2xl hatch px-4 py-3 text-[13px] text-ink-600">
                    Belum ada data rincian bahan.
                  </p>
                ) : (
                  <ul className="divide-y divide-ink-100 rounded-2xl bg-ink-50 px-4">
                    {detail.components.map((c, idx) => (
                      <li
                        key={`${c.name}-${idx}`}
                        className="flex items-baseline justify-between gap-3 py-2.5 text-sm"
                      >
                        <span className="text-ink-900">{c.name}</span>
                        <span className="num shrink-0 text-[13px] text-ink-500">
                          {c.grams} g
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <MedicalDisclaimer text={detail.disclaimer} />

              {onSelectLog && (
                <Button
                  size="lg"
                  className="w-full"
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
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Catat menu ini
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
