"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { ScanCorrection } from "@/components/ui/ScanCorrection";
import { api, ApiError } from "@/lib/api";
import { foodName } from "@/lib/format";
import type { AiFoodChoice, AiFoodScanResponse } from "@/lib/types";

const NUM_INPUT =
  "num h-10 rounded-full bg-white px-3.5 text-[13px] font-medium text-ink-950 ring-1 ring-ink-200 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand";

/** Real upload progress is not available from fetch, so the stages follow typical timings (3-6 s in all). */
const SCAN_STAGES = [
  { from: 0, label: "Mengunggah foto" },
  { from: 1.5, label: "Menghapus metadata dan menyiapkan gambar" },
  { from: 3, label: "Mengenali makanan di foto" },
  { from: 7, label: "Menghitung gizi dan mengecek Medical Guard" },
];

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
  const [elapsed, setElapsed] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  const previewUrl = useMemo(() => (scanFile ? URL.createObjectURL(scanFile) : null), [scanFile]);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!scanLoading) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed((Date.now() - started) / 1000), 200);
    return () => clearInterval(timer);
  }, [scanLoading]);

  // Below xl the result sits under the upload card: bring progress and result into view.
  useEffect(() => {
    if ((scanLoading || scanResult || scanError) && !window.matchMedia("(min-width: 1280px)").matches) {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [scanLoading, scanResult, scanError]);

  async function handleUploadScan(e: React.FormEvent) {
    e.preventDefault();
    if (!scanFile) return;
    setScanLoading(true);
    setElapsed(0);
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
            ? "Layanan Scan Makanan sedang tidak tersedia sementara. Kamu tetap bisa catat lewat teks otomatis di halaman Catatan Makan."
            : err.message
          : "Gagal memindai foto makanan."
      );
    } finally {
      setScanLoading(false);
    }
  }

  /** Replaces a detection with the food the user picked, keeping the grams they have set. */
  function swapScanItem(oldId: string, choice: AiFoodChoice) {
    if (!scanResult) return;
    const grams = scanGrams[oldId] ?? scanResult.items.find((i) => i.item_id === oldId)?.estimated_grams ?? choice.default_portion_g;
    const k = grams / 100;
    const items = scanResult.items.map((it) => {
      if (it.item_id !== oldId) return it;
      const per100 = it.estimated_grams > 0 ? 100 / it.estimated_grams : 0;
      const previous: AiFoodChoice = {
        item_id: it.item_id,
        name: it.name,
        confidence: it.confidence,
        default_portion_g: it.estimated_grams,
        per_100g: {
          calories: Math.round(it.nutrition.calories * per100),
          protein_g: it.nutrition.protein_g * per100,
          carbs_g: it.nutrition.carbs_g * per100,
          fat_g: it.nutrition.fat_g * per100,
        },
        medical_safe: it.medical_safe,
        medical_warnings: it.medical_warnings,
      };
      return {
        ...it,
        item_id: choice.item_id,
        name: choice.name,
        label: "",
        confidence: 1,
        low_confidence: false,
        estimated_grams: grams,
        nutrition: {
          calories: Math.round(choice.per_100g.calories * k),
          protein_g: choice.per_100g.protein_g * k,
          carbs_g: choice.per_100g.carbs_g * k,
          fat_g: choice.per_100g.fat_g * k,
        },
        medical_safe: choice.medical_safe,
        medical_warnings: choice.medical_warnings,
        alternatives: [previous, ...(it.alternatives ?? []).filter((a) => a.item_id !== choice.item_id)].slice(0, 5),
      };
    });
    setScanResult({ ...scanResult, items });
    setScanGrams((prev) => {
      const next = { ...prev, [choice.item_id]: grams };
      delete next[oldId];
      return next;
    });
    setRemovedScanIds((prev) => prev.map((id) => (id === oldId ? choice.item_id : id)));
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
      toast("Hasil Scan Makanan berhasil disimpan ke Catatan Makan!", "success");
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
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Pratinjau foto yang dipilih"
                  className="h-48 w-full max-w-sm rounded-2xl object-cover shadow-card"
                />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-brand shadow-card transition-transform group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-y-0">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </span>
              )}
              <span className="mt-3 break-all text-sm font-semibold text-ink-950">
                {scanFile ? `${scanFile.name} · ketuk untuk ganti` : "Pilih foto makanan dari galeri"}
              </span>
              <span className="mt-1 text-[12px] text-ink-500">
                Maksimal 5 MB · Format JPG, PNG, atau WebP
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file && file.size > 5 * 1024 * 1024) {
                    setScanError("Ukuran foto melebihi batas 5 MB. Pilih foto yang lebih kecil.");
                    setScanFile(null);
                    e.target.value = "";
                    return;
                  }
                  setScanError(null);
                  setScanFile(file);
                }}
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

        <div ref={resultRef} className="scroll-mt-24 space-y-5">
          {scanLoading && (
            <Card className="anim-rise" role="status" aria-live="polite">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Loader2 className="h-[18px] w-[18px] animate-spin motion-reduce:animate-none" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-950">
                    {[...SCAN_STAGES].reverse().find((st) => elapsed >= st.from)?.label}
                  </p>
                  <p className="num text-[12px] text-ink-500">
                    {Math.floor(elapsed)} detik · biasanya 3 sampai 8 detik
                  </p>
                </div>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                <div className="bar-indeterminate h-full w-2/5 rounded-full bg-brand" />
              </div>
              <ol className="mt-4 space-y-1.5">
                {SCAN_STAGES.map((st) => {
                  const done = elapsed >= st.from;
                  return (
                    <li
                      key={st.label}
                      className={`flex items-center gap-2 text-[13px] ${done ? "text-ink-800" : "text-ink-400"}`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                          done ? "bg-brand text-white" : "bg-ink-100"
                        }`}
                        aria-hidden="true"
                      >
                        {done && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      {st.label}
                    </li>
                  );
                })}
              </ol>
            </Card>
          )}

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
                          <li key={it.item_id} className="rounded-2xl bg-ink-50 p-3.5">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink-950">
                                {foodName(it.name)}{" "}
                                <span className="num text-[12px] font-normal text-ink-500">
                                  {it.label ? `(porsi ${it.portion} · yakin ${Math.round(it.confidence * 100)}%)` : "(pilihanmu)"}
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
                            </div>
                            {it.medical_warnings.length > 0 && (
                              <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-[color-mix(in_oklab,var(--coral),black_38%)]">
                                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                {it.medical_warnings[0].message}
                              </p>
                            )}
                            <div className="mt-2">
                              <ScanCorrection
                                alternatives={it.alternatives ?? []}
                                onPick={(choice) => swapScanItem(it.item_id, choice)}
                              />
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
