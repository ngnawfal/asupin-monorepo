"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Plus, Store, Utensils, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { MenuDetail } from "@/lib/types";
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

  if (!menuId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-emerald-100">
        <div className="sticky top-0 px-5 py-4 border-b border-emerald-100 flex items-center justify-between bg-white/95 backdrop-blur z-10">
          <h3 className="font-bold text-emerald-950">Detail Menu & Komposisi</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-50 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {loading && (
            <div className="py-12 flex flex-col items-center gap-2 text-emerald-800">
              <Loader2 className="h-6 w-6 animate-spin text-[#1b7a56]" />
              <p className="text-sm">Memuat komposisi menu...</p>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {detail && !loading && (
            <div className="space-y-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-lg font-bold text-emerald-950">
                      {detail.name}
                    </h4>
                    <p className="text-xs text-emerald-700 flex items-center gap-1.5 mt-1">
                      <Store className="h-3.5 w-3.5" />
                      {detail.vendor_name}
                    </p>
                  </div>
                  <span className="text-lg font-bold text-[#1b7a56] shrink-0">
                    {formatRupiah(detail.price_idr)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <MedicalSafeBadge safe={detail.medical_safe} />
                  {detail.is_estimate && <EstimateBadge />}
                  {detail.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-medium"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {detail.is_estimate && (
                <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                  Menu, harga, dan gizi ini merupakan estimasi otomatis untuk
                  jenis warung terkait. Pastikan kembali bahan dan harga asli di
                  tempat, terutama jika kamu memiliki alergi.
                </p>
              )}

              <MedicalWarningsList warnings={detail.medical_warnings} />

              {/* Nutrition Grid */}
              <div className="grid grid-cols-4 gap-2">
                <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3 text-center">
                  <p className="text-[11px] text-emerald-700 font-medium">
                    Kalori
                  </p>
                  <p className="text-base font-bold text-emerald-950 mt-0.5">
                    {Math.round(detail.nutrition.calories)}
                  </p>
                  <p className="text-[10px] text-emerald-600">kkal</p>
                </div>
                <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3 text-center">
                  <p className="text-[11px] text-emerald-700 font-medium">
                    Protein
                  </p>
                  <p className="text-base font-bold text-emerald-950 mt-0.5">
                    {detail.nutrition.protein_g.toFixed(1)}
                  </p>
                  <p className="text-[10px] text-emerald-600">gram</p>
                </div>
                <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3 text-center">
                  <p className="text-[11px] text-emerald-700 font-medium">
                    Karbo
                  </p>
                  <p className="text-base font-bold text-emerald-950 mt-0.5">
                    {detail.nutrition.carbs_g.toFixed(1)}
                  </p>
                  <p className="text-[10px] text-emerald-600">gram</p>
                </div>
                <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3 text-center">
                  <p className="text-[11px] text-emerald-700 font-medium">
                    Lemak
                  </p>
                  <p className="text-base font-bold text-emerald-950 mt-0.5">
                    {detail.nutrition.fat_g.toFixed(1)}
                  </p>
                  <p className="text-[10px] text-emerald-600">gram</p>
                </div>
              </div>

              {/* Components */}
              <div>
                <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-800 mb-2 flex items-center gap-1.5">
                  <Utensils className="h-3.5 w-3.5" />
                  Komposisi Bahan
                </h5>
                {detail.components.length === 0 ? (
                  <p className="text-xs text-emerald-700/70 italic">
                    Belum ada data rincian bahan.
                  </p>
                ) : (
                  <ul className="divide-y divide-emerald-100 rounded-xl border border-emerald-100 bg-white">
                    {detail.components.map((c, idx) => (
                      <li
                        key={`${c.name}-${idx}`}
                        className="px-3.5 py-2.5 flex items-center justify-between text-sm"
                      >
                        <span className="text-emerald-950">{c.name}</span>
                        <span className="font-medium text-emerald-700">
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
                  className="w-full py-2.5 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Catat Menu Ini ke Tracker
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
