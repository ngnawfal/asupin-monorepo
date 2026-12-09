"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { Nutrition } from "@/lib/types";
import { useApp } from "@/components/providers/AppProvider";
import { Button, IconButton } from "@/components/ds";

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
  "h-11 rounded-full bg-ink-50 px-4 text-sm text-ink-950 ring-1 ring-inset ring-ink-100 transition-colors placeholder:text-ink-500 hover:ring-ink-200 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const LABEL = "mb-1.5 block text-[13px] font-medium text-ink-900";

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
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-forest/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-menu-title"
        className="anim-rise relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface pb-[env(safe-area-inset-bottom)] shadow-float sm:max-h-[90vh] sm:rounded-3xl"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ink-200 sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-3 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <h2
              id="log-menu-title"
              className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950"
            >
              Catat makan
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-500">
              Gizi dihitung otomatis sesuai porsi.
            </p>
          </div>
          <IconButton label="Tutup" onClick={onClose}>
            <X className="h-[18px] w-[18px]" />
          </IconButton>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-5 pb-5 pt-3 sm:px-6 sm:pb-6">
          <div className="rounded-2xl tint-mint p-4">
            <p className="text-[15px] font-semibold leading-snug text-ink-950">{menu.name}</p>
            {menu.vendor_name && (
              <p className="mt-0.5 text-[13px] text-ink-600">{menu.vendor_name}</p>
            )}
            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="num text-[26px] font-medium leading-none tracking-[-0.03em] text-ink-950">
                {estimatedCalories}
                <span className="ml-1 text-[13px] font-normal tracking-normal text-ink-500">kkal</span>
              </p>
              <p className="num text-[26px] font-medium leading-none tracking-[-0.03em] text-ink-950">
                {estimatedProtein}
                <span className="ml-1 text-[13px] font-normal tracking-normal text-ink-500">
                  g protein
                </span>
              </p>
              <span className="num ml-auto text-[12px] text-ink-600">untuk {portion}× porsi</span>
            </div>
          </div>

          <div>
            <label htmlFor="log-portion" className={LABEL}>
              Jumlah porsi <span className="font-normal text-ink-500">(0,25–5)</span>
            </label>
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Pilihan porsi cepat"
                className="grid flex-1 grid-cols-4 gap-1 rounded-full bg-ink-100/70 p-1"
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
                    className={`press num h-9 rounded-full text-[13px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer ${
                      portion === p
                        ? "bg-forest text-white shadow-sm"
                        : "text-ink-600 hover:text-ink-900"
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
                className={`${FIELD} num w-24 shrink-0 text-center`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="log-price" className={LABEL}>
              Harga dibayar{" "}
              <span className="font-normal text-ink-500">
                (bawaan {formatRupiah(menu.price_idr)})
              </span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[13px] font-medium text-ink-500">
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
                className={`${FIELD} num w-full pl-11`}
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <Button variant="secondary" className="flex-1" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              Simpan catatan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
