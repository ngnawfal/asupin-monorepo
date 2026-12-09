"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Shuffle,
  Utensils,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import {
  DataSourceBadge,
  EstimateBadge,
  MedicalSafeBadge,
  MedicalWarningsList,
} from "@/components/ui/MedicalBadge";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { api, ApiError } from "@/lib/api";
import { formatDistance, formatRupiah, getMapsUrl } from "@/lib/format";
import type { RecommendationItem, RecommendationResponse } from "@/lib/types";

const MIN_THINKING_MS = 700;
const FETCH_LIMIT = 5;

type Status = "idle" | "loading" | "ready" | "empty" | "error";

interface PickResult {
  items: RecommendationItem[];
  response: RecommendationResponse;
  /** Lokasi saat data diambil; hasil basi (lokasi berubah) tidak ditampilkan. */
  locKey: string;
}

/** Makanan utuh (bukan lauk/porsi setengah): cukup energi dan protein. */
function isFullMeal(i: RecommendationItem): boolean {
  return i.nutrition.calories >= 300 && i.nutrition.protein_g >= 10;
}

/**
 * Urutan pilihan: menu terverifikasi lebih dulu, estimasi di belakang; di tiap kelompok,
 * makanan utuh sebelum porsi kecil (mis. "nasi putih 1/2 porsi" tidak jadi pilihan utama).
 * Urutan asli server dipertahankan di dalam tiap kelompok. Menu yang ditandai tidak aman
 * tidak pernah dipilih.
 */
function orderCandidates(items: RecommendationItem[]): RecommendationItem[] {
  const usable = items.filter((i) => i.medical_safe !== false);
  const group = (estimate: boolean) => {
    const g = usable.filter((i) => i.is_estimate === estimate);
    return [...g.filter(isFullMeal), ...g.filter((i) => !isFullMeal(i))];
  };
  return [...group(false), ...group(true)];
}

function buildReasons(
  item: RecommendationItem,
  res: RecommendationResponse,
  locationLabel: string
): string[] {
  const reasons: string[] = [];
  if (!item.is_estimate && item.medical_safe === true) {
    reasons.push("Lolos Medical Guard untuk kondisi dan alergimu.");
  } else if (item.is_estimate) {
    reasons.push(
      "Ini estimasi dari jenis warung, bukan menu terverifikasi. Cek bahan dan alergi langsung ke penjual."
    );
  }
  const budget = res.context?.budget_idr;
  if (budget > 0 && item.budget_left_idr >= 0) {
    reasons.push(
      `${item.is_estimate ? "Perkiraan " : ""}${formatRupiah(item.price_idr)} dari budget makan ${formatRupiah(budget)}, sisa ${formatRupiah(item.budget_left_idr)}.`
    );
  } else if (item.budget_left_idr >= 0) {
    reasons.push(`Sisa budget ${formatRupiah(item.budget_left_idr)}.`);
  }
  reasons.push(
    `${formatDistance(item.distance_m)} dari ${locationLabel}, sekitar ${item.walk_minutes} menit jalan kaki.`
  );
  if (item.is_open_now) reasons.push("Sedang buka sekarang.");
  if (item.reason && item.reason.trim()) reasons.push(item.reason.trim());
  return reasons;
}

export function PickForMe({
  onLogged,
  className = "",
}: {
  onLogged?: () => void;
  className?: string;
}) {
  const { location } = useApp();
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<PickResult | null>(null);
  const [index, setIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logMenu, setLogMenu] = useState<LoggableMenu | null>(null);
  const requestId = useRef(0);

  const locKey = `${location.lat},${location.lng}`;
  // Lokasi berubah setelah memilih: hasil lama tidak lagi relevan, kembali ke awal.
  const stale = result !== null && result.locKey !== locKey;
  const effectiveStatus: Status =
    stale && (status === "ready" || status === "empty") ? "idle" : status;

  const pick = useCallback(async () => {
    const id = ++requestId.current;
    setStatus("loading");
    setErrorMsg(null);
    try {
      const [response] = await Promise.all([
        api.getTodayRecommendations(location.lat, location.lng, FETCH_LIMIT),
        // Executor form: Promise.withResolvers is missing in older mobile browsers.
        new Promise<void>((resolve) => setTimeout(resolve, MIN_THINKING_MS)),
      ]);
      if (id !== requestId.current) return;
      const items = orderCandidates(response.items ?? []);
      setResult({ items, response, locKey });
      setIndex(0);
      setStatus(items.length > 0 ? "ready" : "empty");
    } catch (err) {
      if (id !== requestId.current) return;
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Belum bisa memilihkan menu. Coba lagi sebentar."
      );
      setStatus("error");
    }
  }, [location.lat, location.lng, locKey]);

  const item =
    effectiveStatus === "ready" && result
      ? result.items[index % result.items.length]
      : null;
  const canShuffle = (result?.items.length ?? 0) > 1;

  function openLog(it: RecommendationItem) {
    setLogMenu({
      menu_id: it.menu_id,
      name: it.is_estimate ? it.vendor_name : it.menu_name,
      vendor_name: it.is_estimate ? undefined : it.vendor_name,
      price_idr: it.price_idr,
      nutrition: it.nutrition,
      recommendation_id: result?.response.request_id ?? undefined,
    });
  }

  return (
    <section
      aria-labelledby="pick-for-me-title"
      className={`rounded-3xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-xs ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 shrink-0 rounded-2xl bg-[#e6f5ee] text-[#1b7a56] flex items-center justify-center">
          <Utensils className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2
            id="pick-for-me-title"
            className="text-lg sm:text-xl font-bold text-emerald-950 tracking-tight"
          >
            Bingung mau makan apa?
          </h2>
          <p className="text-sm text-emerald-800/80 mt-0.5">
            Satu ketukan, Asupin pilihkan satu menu dekat yang pas budget dan
            sudah dicek Medical Guard.
          </p>
        </div>
      </div>

      <div aria-live="polite" role="status" className="mt-4">
        {effectiveStatus === "idle" && (
          <button
            type="button"
            onClick={pick}
            className="press anim-glow w-full rounded-2xl bg-[#1b7a56] hover:bg-[#146345] text-white font-bold text-base py-4 px-5 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
          >
            <Shuffle className="h-5 w-5" />
            Pilihkan aku
          </button>
        )}

        {effectiveStatus === "loading" && (
          <div className="space-y-3" aria-busy="true">
            <p className="text-sm font-medium text-emerald-800 inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none text-[#1b7a56]" />
              Memilih yang aman untuk kamu...
            </p>
            <div className="rounded-2xl border border-emerald-100 p-4 space-y-3">
              <div className="skeleton h-5 w-3/5" />
              <div className="skeleton h-3.5 w-2/5" />
              <div className="skeleton h-3.5 w-4/5" />
              <div className="flex gap-2 pt-1">
                <div className="skeleton h-10 flex-1" />
                <div className="skeleton h-10 flex-1" />
              </div>
            </div>
          </div>
        )}

        {effectiveStatus === "error" && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 space-y-3">
            <p className="text-sm text-red-700">{errorMsg}</p>
            <button
              type="button"
              onClick={pick}
              className="press px-3.5 py-2 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba lagi
            </button>
          </div>
        )}

        {effectiveStatus === "empty" && result && (
          <div className="anim-rise rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900 space-y-1">
                <p className="font-bold text-amber-950">
                  Belum ada menu yang cocok sekarang
                </p>
                {result.response.fallback === "budget_too_low" &&
                result.response.min_price_nearby_idr !== null ? (
                  <p>
                    Budget makanmu belum cukup untuk menu aman di sekitar sini.
                    Yang termurah mulai dari{" "}
                    <strong>
                      {formatRupiah(result.response.min_price_nearby_idr)}
                    </strong>
                    .
                  </p>
                ) : result.response.items.length > 0 ? (
                  <p>
                    Menu di sekitar sini ditandai tidak disarankan untuk
                    kondisimu, jadi tidak dipilihkan.
                  </p>
                ) : (
                  <p>
                    Belum ditemukan warung dalam radius{" "}
                    {formatDistance(result.response.context?.searched_radius_m)}{" "}
                    yang sesuai budget, jam buka, dan profil medismu.
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/lokamakan"
                className="press px-3.5 py-2 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
              >
                <MapPin className="h-3.5 w-3.5" />
                Cari warung di Lokamakan
              </Link>
              <button
                type="button"
                onClick={pick}
                className="press px-3.5 py-2 rounded-xl bg-white border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba lagi
              </button>
            </div>
          </div>
        )}

        {item && result && (
          <article
            key={`${item.menu_id}-${index}`}
            className="anim-rise rounded-2xl border border-emerald-200 bg-[#f4faf7] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {item.is_estimate ? (
                <>
                  <EstimateBadge compact />
                  <MedicalSafeBadge safe={null} compact />
                </>
              ) : (
                <MedicalSafeBadge safe={item.medical_safe} compact />
              )}
              <DataSourceBadge source={item.data_source} compact />
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-emerald-950 leading-snug break-words">
                  {item.is_estimate ? item.vendor_name : item.menu_name}
                </h3>
                <p className="text-sm text-emerald-800/85 break-words">
                  {item.is_estimate
                    ? item.menu_name.trim().toLowerCase() !==
                      item.vendor_name.trim().toLowerCase()
                      ? `Perkiraan porsi: ${item.menu_name}`
                      : "Menu perkiraan"
                    : item.vendor_name}
                </p>
              </div>
              <p className="text-lg font-bold text-[#1b7a56] shrink-0">
                {item.is_estimate ? "~" : ""}
                {formatRupiah(item.price_idr)}
              </p>
            </div>

            <p className="text-xs text-emerald-700 inline-flex items-center gap-1.5">
              <Footprints className="h-3.5 w-3.5 text-[#1b7a56]" />
              {formatDistance(item.distance_m)} · {item.walk_minutes} menit jalan
            </p>

            <MedicalWarningsList warnings={item.medical_warnings} />

            <div className="rounded-xl bg-white border border-emerald-100 p-3">
              <p className="text-xs font-bold text-emerald-950 mb-1.5">
                Kenapa ini?
              </p>
              <ul className="space-y-1 text-xs text-emerald-800/90 list-disc pl-4">
                {buildReasons(item, result.response, location.label).map(
                  (r) => (
                    <li key={r}>{r}</li>
                  )
                )}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => openLog(item)}
                className="press col-span-2 sm:col-span-1 py-2.5 px-3 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
              >
                <Plus className="h-4 w-4" />
                Catat makan ini
              </button>
              <a
                href={getMapsUrl(
                  item.lat,
                  item.lng,
                  item.vendor_name,
                  item.maps_url
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="press py-2.5 px-3 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
              >
                <ExternalLink className="h-4 w-4" />
                Buka di Maps
              </a>
              {canShuffle && (
                <button
                  type="button"
                  onClick={() => setIndex((i) => i + 1)}
                  className="press py-2.5 px-3 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
                >
                  <Shuffle className="h-4 w-4" />
                  Pilih lain
                </button>
              )}
            </div>
          </article>
        )}
      </div>

      <LogMenuModal
        menu={logMenu}
        onClose={() => setLogMenu(null)}
        onLogged={onLogged}
      />
    </section>
  );
}
