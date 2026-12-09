"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { Nutrition } from "@/lib/types";
import { useApp } from "@/components/providers/AppProvider";

export interface LoggableMenu {
  menu_id?: string;
  name: string;
  vendor_name?: string;
  price_idr: number;
  nutrition: Nutrition;
  recommendation_id?: string;
}

const PORTION_PRESETS = [0.5, 1, 1.5, 2];

const FIELD =
  "w-full rounded-xl border border-ink-200 bg-surface px-3.5 py-2.5 text-sm text-ink-950 placeholder:text-ink-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function LogMenuModal({
  menu,
  onClose,
  onLogged,
}: {
  menu: LoggableMenu | null;
  onClose: () => void;
  onLogged?: () => void;
}) {
  const { toast } = useApp();
  const [portion, setPortion] = useState<number>(1);
  const [priceStr, setPriceStr] = useState<string>(
    menu ? String(menu.price_idr) : ""
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!menu) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, onClose]);

  if (!menu) return null;

  const estimatedCalories = Math.round(menu.nutrition.calories * portion);
  const estimatedProtein = (menu.nutrition.protein_g * portion).toFixed(1);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!menu) return;
    setSubmitting(true);
    try {
      const parsedPrice = priceStr.trim() ? Number(priceStr) : undefined;
      const validPrice =
        parsedPrice !== undefined && !Number.isNaN(parsedPrice)
          ? parsedPrice
          : undefined;
      if (menu.menu_id) {
        await api.logMeal({
          source: "menu",
          menu_id: menu.menu_id,
          recommendation_id: menu.recommendation_id,
          portion_multiplier: portion,
          price_idr: validPrice,
        });
      } else {
        await api.logMeal({
          source: "manual",
          title: menu.vendor_name
            ? `${menu.name} (${menu.vendor_name})`.slice(0, 120)
            : menu.name.slice(0, 120),
          price_idr: validPrice ?? menu.price_idr,
          nutrition: {
            calories: Math.round(menu.nutrition.calories * portion),
            protein_g: Number((menu.nutrition.protein_g * portion).toFixed(1)),
            carbs_g: Number((menu.nutrition.carbs_g * portion).toFixed(1)),
            fat_g: Number((menu.nutrition.fat_g * portion).toFixed(1)),
          },
        });
      }
      toast(`"${menu.name}" berhasil dicatat ke Tracker!`, "success");
      onLogged?.();
      onClose();
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal mencatat makanan",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-4">
      <div className="fixed inset-0 bg-ink-950/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-menu-title"
        className="anim-rise relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-ink-100 bg-surface shadow-[0_24px_60px_-24px_rgba(24,23,19,0.35)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id="log-menu-title" className="text-base font-medium tracking-[-0.01em] text-ink-950">
              Catat ke tracker
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-500">
              Gizi dihitung otomatis oleh server sesuai porsi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="-mr-1.5 rounded-xl p-1.5 text-ink-500 hover:bg-ink-50 hover:text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          <div className="border-b border-dashed border-ink-200 pb-4">
            <p className="text-[15px] font-medium text-ink-950">{menu.name}</p>
            {menu.vendor_name && (
              <p className="mt-0.5 text-[13px] text-ink-500">{menu.vendor_name}</p>
            )}
            <div className="mt-3 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="text-ink-500">Estimasi gizi ({portion}×)</span>
              <span className="num font-mono text-ink-900">
                {estimatedCalories} kkal · {estimatedProtein} g protein
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="log-portion"
              className="mb-1.5 block text-[13px] font-medium text-ink-900"
            >
              Jumlah porsi <span className="font-normal text-ink-500">(0,25–5)</span>
            </label>
            <div
              role="group"
              aria-label="Pilihan porsi cepat"
              className="mb-2 grid grid-cols-4 gap-1 rounded-xl bg-ink-50 p-1"
            >
              {PORTION_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={portion === p}
                  onClick={() => {
                    setPortion(p);
                    setPriceStr(String(Math.round(menu.price_idr * p)));
                  }}
                  className={`press rounded-xl py-1.5 font-mono text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer ${
                    portion === p
                      ? "bg-surface text-ink-950 shadow-[0_1px_2px_rgba(24,23,19,0.08)] ring-1 ring-ink-200"
                      : "text-ink-600 hover:text-ink-950"
                  }`}
                >
                  {p}×
                </button>
              ))}
            </div>
            <input
              id="log-portion"
              type="number"
              step="0.25"
              min="0.25"
              max="5"
              value={portion}
              onChange={(e) => setPortion(Number(e.target.value) || 1)}
              className={`${FIELD} num font-mono`}
            />
          </div>

          <div>
            <label
              htmlFor="log-price"
              className="mb-1.5 block text-[13px] font-medium text-ink-900"
            >
              Harga dibayar{" "}
              <span className="font-normal text-ink-500">
                (bawaan {formatRupiah(menu.price_idr)})
              </span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-500">
                Rp
              </span>
              <input
                id="log-price"
                type="number"
                min="0"
                step="500"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                placeholder={String(menu.price_idr)}
                className={`${FIELD} num pl-10 font-mono`}
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="press flex-1 rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-medium text-ink-900 hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="press flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Simpan catatan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
