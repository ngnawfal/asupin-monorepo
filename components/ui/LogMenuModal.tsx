"use client";

import React, { useState } from "react";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-emerald-100 flex items-center justify-between bg-emerald-50/50">
          <div>
            <h3 className="font-bold text-emerald-950">Catat ke Tracker</h3>
            <p className="text-xs text-emerald-700/80">
              Gizi dihitung otomatis oleh server berdasarkan porsi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3.5">
            <p className="font-semibold text-emerald-950">{menu.name}</p>
            {menu.vendor_name && (
              <p className="text-xs text-emerald-700 mt-0.5">
                {menu.vendor_name}
              </p>
            )}
            <div className="mt-2.5 flex items-center justify-between text-xs text-emerald-900">
              <span>Estimasi gizi ({portion}×):</span>
              <span className="font-semibold text-[#1b7a56]">
                {estimatedCalories} kkal · {estimatedProtein}g protein
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
              Jumlah Porsi (0.25 – 5)
            </label>
            <div className="flex gap-2 mb-2">
              {PORTION_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPortion(p);
                    setPriceStr(String(Math.round(menu.price_idr * p)));
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    portion === p
                      ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                  }`}
                >
                  {p}×
                </button>
              ))}
            </div>
            <input
              type="number"
              step="0.25"
              min="0.25"
              max="5"
              value={portion}
              onChange={(e) => setPortion(Number(e.target.value) || 1)}
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
              Harga Dibayar (Rp) — default {formatRupiah(menu.price_idr)}
            </label>
            <input
              type="number"
              min="0"
              step="500"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
              placeholder={String(menu.price_idr)}
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-emerald-200 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Simpan Catatan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
