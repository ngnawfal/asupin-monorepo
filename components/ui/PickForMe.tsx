"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  TriangleAlert,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Shuffle,
} from "lucide-react";
import { Card, Eyebrow } from "@/components/ds";
import { Piring } from "@/components/illustrations/Piring";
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
): Reason[] {
  const reasons: Reason[] = [];
  const ok = (text: string) => reasons.push({ text, caution: false });
  if (!item.is_estimate && item.medical_safe === true) {
    ok("Lolos Medical Guard untuk kondisi dan alergimu.");
  } else if (item.is_estimate) {
    // a caution, never shown with a check mark
    reasons.push({
      text: "Ini estimasi dari jenis warung, bukan menu terverifikasi. Cek bahan dan alergi langsung ke penjual.",
      caution: true,
    });
  }
  const budget = res.context?.budget_idr;
  if (budget > 0 && item.budget_left_idr >= 0) {
    ok(
      `${item.is_estimate ? "Perkiraan " : ""}${formatRupiah(item.price_idr)} dari budget makan ${formatRupiah(budget)}, sisa ${formatRupiah(item.budget_left_idr)}.`
    );
  } else if (item.budget_left_idr >= 0) {
    ok(`Sisa budget ${formatRupiah(item.budget_left_idr)}.`);
  }
  ok(
    `${formatDistance(item.distance_m)} dari ${locationLabel}, sekitar ${item.walk_minutes} menit jalan kaki.`
  );
  if (item.is_open_now) ok("Sedang buka sekarang.");
  if (item.reason && item.reason.trim()) ok(item.reason.trim());
  return reasons;
}

interface Reason {
  text: string;
  /** true for warnings (estimates): rendered with an alert icon, not a check. */
  caution: boolean;
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";
const BTN_PRIMARY = `press inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-deep cursor-pointer ${FOCUS}`;
const BTN_SECONDARY = `press inline-flex items-center justify-center gap-1.5 rounded-xl border border-ink-200 bg-surface px-3.5 py-2.5 text-sm font-medium text-ink-900 transition-colors hover:bg-ink-50 cursor-pointer ${FOCUS}`;

export function PickForMe({
  onLogged,
  footer,
  className = "",
}: {
  onLogged?: () => void;
  /** Optional compact row under a hairline at the bottom of the card. */
  footer?: React.ReactNode;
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
  const idle = effectiveStatus === "idle";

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
    <Card aria-labelledby="pick-for-me-title" className={`@container ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Eyebrow>Pilihkan aku</Eyebrow>
          <h2
            id="pick-for-me-title"
            className="mt-1.5 text-lg font-medium tracking-[-0.015em] text-ink-950 @lg:text-xl"
          >
            Bingung mau makan apa?
          </h2>
          <p className="mt-1 max-w-md text-[13px] leading-relaxed text-ink-500">
            Satu ketukan, satu menu dekat yang pas budget dan sudah dicek
            Medical Guard.
          </p>
          {idle && (
            <button
              type="button"
              onClick={pick}
              className={`${BTN_PRIMARY} anim-glow mt-5 px-5 py-3 text-[15px]`}
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              Pilihkan aku
            </button>
          )}
        </div>
        {idle && (
          <Piring className="-mr-1 -mt-1 w-24 shrink-0 @md:w-36 @xl:w-48" />
        )}
      </div>

      <div aria-live="polite" role="status">
        {effectiveStatus === "loading" && (
          <div className="mt-5 space-y-3 border-t border-ink-100 pt-5" aria-busy="true">
            <p className="inline-flex items-center gap-2 text-sm text-ink-700">
              <Loader2 className="h-4 w-4 animate-spin text-brand motion-reduce:animate-none" />
              Memilih yang aman untuk kamu...
            </p>
            <div className="skeleton h-5 w-3/5" />
            <div className="skeleton h-3.5 w-2/5" />
            <div className="skeleton h-3.5 w-4/5" />
            <div className="flex gap-2 pt-1">
              <div className="skeleton h-10 flex-1" />
              <div className="skeleton h-10 flex-1" />
            </div>
          </div>
        )}

        {effectiveStatus === "error" && (
          <div className="mt-5 space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">{errorMsg}</p>
            <button
              type="button"
              onClick={pick}
              className={`press inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-surface px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer ${FOCUS}`}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Coba lagi
            </button>
          </div>
        )}

        {effectiveStatus === "empty" && result && (
          <div className="anim-rise mt-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
              <div className="space-y-1 text-sm text-amber-900">
                <p className="font-medium text-amber-950">
                  Belum ada menu yang cocok sekarang
                </p>
                {result.response.fallback === "budget_too_low" &&
                result.response.min_price_nearby_idr !== null ? (
                  <p>
                    Budget makanmu belum cukup untuk menu aman di sekitar sini.
                    Yang termurah mulai dari{" "}
                    <span className="num font-mono font-medium">
                      {formatRupiah(result.response.min_price_nearby_idr)}
                    </span>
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
              <Link href="/lokamakan" className={`${BTN_PRIMARY} px-3.5 py-2 text-xs`}>
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Cari warung di Lokamakan
              </Link>
              <button
                type="button"
                onClick={pick}
                className={`press inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-surface px-3.5 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer ${FOCUS}`}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Coba lagi
              </button>
            </div>
          </div>
        )}

        {item && result && (
          <article
            key={`${item.menu_id}-${index}`}
            aria-label="Pilihan menu untukmu"
            className="anim-rise mt-5 space-y-4 border-t border-ink-100 pt-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13px] text-ink-500 break-words">
                  {item.is_estimate
                    ? item.menu_name.trim().toLowerCase() !==
                      item.vendor_name.trim().toLowerCase()
                      ? `Perkiraan porsi: ${item.menu_name}`
                      : "Menu perkiraan"
                    : item.vendor_name}
                </p>
                <h3 className="mt-0.5 text-lg font-medium leading-snug tracking-[-0.01em] text-ink-950 break-words">
                  {item.is_estimate ? item.vendor_name : item.menu_name}
                </h3>
              </div>
              <p className="num shrink-0 font-mono text-lg text-ink-950">
                {item.is_estimate && (
                  <span className="text-ink-500" title="Harga perkiraan">
                    ~
                  </span>
                )}
                {formatRupiah(item.price_idr)}
              </p>
            </div>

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
              <span className="inline-flex items-center gap-1 pl-1 font-mono text-[11px] text-ink-500">
                <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDistance(item.distance_m)} · {item.walk_minutes} mnt jalan
              </span>
            </div>

            <MedicalWarningsList warnings={item.medical_warnings} />

            <div>
              <Eyebrow>Kenapa ini?</Eyebrow>
              <ul className="mt-2 space-y-1.5">
                {buildReasons(item, result.response, location.label).map(
                  (r) => (
                    <li
                      key={r.text}
                      className={`flex items-start gap-2 text-[13px] leading-relaxed ${r.caution ? "text-amber-900" : "text-ink-700"}`}
                    >
                      {r.caution ? (
                        <TriangleAlert
                          className="mt-[3px] h-3.5 w-3.5 shrink-0 text-amber-600"
                          strokeWidth={2.25}
                          aria-hidden="true"
                        />
                      ) : (
                        <Check
                          className="mt-[3px] h-3.5 w-3.5 shrink-0 text-brand"
                          strokeWidth={2.25}
                          aria-hidden="true"
                        />
                      )}
                      <span className="min-w-0">{r.text}</span>
                    </li>
                  )
                )}
              </ul>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openLog(item)}
                className={`${BTN_PRIMARY} w-full @md:w-auto`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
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
                className={`${BTN_SECONDARY} flex-1 @md:flex-none`}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Buka di Maps
              </a>
              {canShuffle && (
                <button
                  type="button"
                  onClick={() => setIndex((i) => i + 1)}
                  className={`${BTN_SECONDARY} flex-1 @md:flex-none`}
                >
                  <Shuffle className="h-4 w-4" aria-hidden="true" />
                  Pilih lain
                </button>
              )}
            </div>
          </article>
        )}
      </div>

      {footer && (
        <div className="mt-5 border-t border-ink-100 pt-4">{footer}</div>
      )}

      <LogMenuModal
        menu={logMenu}
        onClose={() => setLogMenu(null)}
        onLogged={onLogged}
      />
    </Card>
  );
}
