"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  Check,
  Info,
  Loader2,
  ScanLine,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, ButtonLink, Card, CardHeader, IconButton } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { MedicalDisclaimer } from "@/components/ui/MedicalBadge";
import { api, ApiError } from "@/lib/api";
import type { AiFoodScanResponse } from "@/lib/types";

const NUM_INPUT =
  "num h-10 rounded-full bg-white px-3.5 text-[13px] font-medium text-ink-950 ring-1 ring-ink-200 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand";

export default function ScanMakananPage() {
  const { toast } = useApp();

  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanResult, setScanResult] = useState<AiFoodScanResponse | null>(null);
  const [scanGrams, setScanGrams] = useState<Record<string, number>>({});
  const [removedScanIds, setRemovedScanIds] = useState<string[]>([]);
  const [scanPrice, setScanPrice] = useState("12000");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [confirmingScan, setConfirmingScan] = useState(false);

  async function handleUploadScan(e: React.FormEvent) {
    e.preventDefault();
    if (!scanFile) return;
    setScanLoading(true);
    setScanError(null);
    setScanResult(null);
    setRemovedScanIds([]);
    try {
      const res = await api.aiFoodScan(scanFile);
      setScanResult(res);
      const initialGrams: Record<string, number> = {};
      res.items.forEach((it) => {
        initialGrams[it.item_id] = it.estimated_grams;
      });
      setScanGrams(initialGrams);
    } catch (err) {
      setScanError(
        err instanceof ApiError
          ? err.status === 503
            ? "Quick Food Scan belum aktif di server dev (DETECTOR=none / 503 UNAVAILABLE). Kamu bisa catat lewat teks otomatis di halaman Catatan Makan."
            : err.message
          : "Gagal memindai foto makanan."
      );
    } finally {
      setScanLoading(false);
    }
  }

  async function handleConfirmScan() {
    if (!scanResult) return;
    const keptItems = scanResult.items.filter(
      (it) => !removedScanIds.includes(it.item_id)
    );
    if (keptItems.length === 0) {
      toast("Pilih minimal satu item makanan untuk disimpan.", "error");
      return;
    }
    setConfirmingScan(true);
    try {
      await api.confirmFoodScan(scanResult.scan_id, {
        items: keptItems.map((it) => ({
          item_id: it.item_id,
          grams: scanGrams[it.item_id] ?? it.estimated_grams,
        })),
        price_idr: Number(scanPrice) || 0,
      });
      toast("Hasil Scan Makanan dikonfirmasi ke Tracker!", "success");
      setScanResult(null);
      setScanFile(null);
      setRemovedScanIds([]);
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal mengonfirmasi scan.",
        "error"
      );
    } finally {
      setConfirmingScan(false);
    }
  }

  return (
    <AppShell
      title="Scan Makanan"
      subtitle="Foto makananmu untuk deteksi porsi, estimasi gizi, dan cek Medical Guard."
      action={
        <ButtonLink href="/tracker" variant="secondary">
          Lihat Catatan Makan
        </ButtonLink>
      }
    >
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card as="div" className="anim-rise">
          <form onSubmit={handleUploadScan}>
            <CardHeader
              title="Upload Foto Makanan (JPEG/PNG/WebP, maks 5 MB)"
              description="Metadata EXIF/GPS otomatis dihapus server demi privasi. Porsi 2D adalah estimasi dan wajib dikonfirmasi sebelum disimpan."
              action={
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand"
                  aria-hidden="true"
                >
                  <Camera className="h-[18px] w-[18px]" />
                </span>
              }
            />

            <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink-200 bg-ink-50 px-6 py-10 text-center transition-colors hover:border-brand hover:bg-mint-soft focus-within:border-brand focus-within:bg-mint-soft">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-brand shadow-card transition-transform group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-y-0">
                <Upload className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="mt-3 break-all text-sm font-semibold text-ink-950">
                {scanFile ? scanFile.name : "Pilih foto makanan dari galeri"}
              </span>
              <span className="mt-1 text-[12px] text-ink-500">
                Maksimal 5 MB · Format JPG, PNG, atau WebP
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => setScanFile(e.target.files?.[0] || null)}
              />
            </label>

            <div className="mt-4 flex justify-end">
              <Button type="submit" disabled={!scanFile || scanLoading} className="w-full sm:w-auto">
                {scanLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Camera className="h-4 w-4" aria-hidden="true" />
                )}
                Pindai Foto
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          {scanError && (
            <div className="flex items-start gap-2.5 rounded-3xl bg-coral-soft px-5 py-4 text-sm leading-relaxed text-ink-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
              <div>
                <p>{scanError}</p>
                <Link
                  href="/tracker"
                  className="mt-1.5 inline-block text-xs font-semibold text-brand underline underline-offset-2"
                >
                  Ke halaman Catatan Makan →
                </Link>
              </div>
            </div>
          )}

          {scanResult ? (
            (() => {
              const keptItems = scanResult.items.filter(
                (it) => !removedScanIds.includes(it.item_id)
              );
              const totalKcal = keptItems.reduce((sum, it) => {
                const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                const scale = it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                return sum + it.nutrition.calories * scale;
              }, 0);
              const totalProtein = keptItems.reduce((sum, it) => {
                const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                const scale = it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                return sum + it.nutrition.protein_g * scale;
              }, 0);
              return (
                <Card className="anim-rise">
                  <CardHeader title="Hasil scan" description="Sesuaikan gram tiap item, lalu simpan." />
                  <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-amber-950 ring-1 ring-amber-200/80">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    {scanResult.limitations}
                  </p>

                  {keptItems.length === 0 ? (
                    <div className="hatch mt-4 rounded-2xl px-5 py-8 text-center">
                      <p className="text-sm font-semibold text-ink-950">Tidak ada item makanan terpilih</p>
                      <p className="mt-1 text-[13px] text-ink-600">
                        Coba foto lebih jelas atau gunakan fitur Catat Otomatis di Catatan Makan.
                      </p>
                    </div>
                  ) : (
                    <ul className="mt-4 space-y-2.5">
                      {keptItems.map((it) => {
                        const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                        const scale = it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                        return (
                          <li
                            key={it.item_id}
                            className="flex flex-col gap-3 rounded-2xl bg-ink-50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink-950">
                                {it.name}{" "}
                                <span className="num text-[12px] font-normal text-ink-500">
                                  (porsi {it.portion} · yakin {Math.round(it.confidence * 100)}%)
                                </span>
                              </p>
                              <p className="num mt-0.5 text-[12px] text-ink-600">
                                {Math.round(it.nutrition.calories * scale)} kkal · P{" "}
                                {(it.nutrition.protein_g * scale).toFixed(1)}g
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="flex items-center gap-2 text-[12px] font-medium text-ink-600">
                                Gram
                                <input
                                  type="number"
                                  min={5}
                                  max={2000}
                                  step={5}
                                  value={grams}
                                  onChange={(e) =>
                                    setScanGrams((prev) => ({
                                      ...prev,
                                      [it.item_id]: Number(e.target.value) || 0,
                                    }))
                                  }
                                  className={`${NUM_INPUT} w-24`}
                                />
                              </label>
                              <IconButton
                                label="Hapus item ini"
                                onClick={() => setRemovedScanIds((prev) => [...prev, it.item_id])}
                                className="hover:bg-coral-soft hover:text-coral"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </IconButton>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="tint-mint mt-4 rounded-2xl p-4">
                    <p className="text-[12px] font-medium text-ink-600">Total</p>
                    <p className="num mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[32px] font-medium leading-tight tracking-[-0.03em] text-ink-950">
                      <span>
                        {Math.round(totalKcal)}
                        <span className="ml-1.5 text-[13px] font-normal tracking-normal text-ink-500">kkal</span>
                      </span>
                      <span className="text-[15px] tracking-normal text-ink-700">
                        P {totalProtein.toFixed(1)}g
                      </span>
                    </p>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label className="flex items-center gap-2 text-[12px] font-medium text-ink-600">
                        Harga Rp
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={scanPrice}
                          onChange={(e) => setScanPrice(e.target.value)}
                          className={`${NUM_INPUT} w-32 flex-1 sm:flex-none`}
                        />
                      </label>
                      <Button
                        disabled={confirmingScan || keptItems.length === 0}
                        onClick={handleConfirmScan}
                        className="sm:ml-auto"
                      >
                        {confirmingScan ? (
                          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        ) : (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        )}
                        Konfirmasi & Simpan ke Tracker
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <MedicalDisclaimer text={scanResult.disclaimer} />
                  </div>
                </Card>
              );
            })()
          ) : (
            !scanError && (
              <div className="hatch hidden flex-col items-center justify-center rounded-3xl px-6 py-14 text-center xl:flex">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink-500 shadow-card">
                  <ScanLine className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 max-w-xs text-sm text-ink-600">
                  Hasil scan muncul di sini. Kamu bisa ubah gram tiap item sebelum menyimpan.
                </p>
              </div>
            )
          )}
        </div>
      </div>
    </AppShell>
  );
}
