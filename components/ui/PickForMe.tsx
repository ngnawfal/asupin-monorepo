"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CircleHelp,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Shuffle,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { buttonClass, Card, Eyebrow } from "@/components/ds";
import { markPickTried } from "@/components/guide/FirstRun";
import { useApp } from "@/components/providers/AppProvider";
import { DataSourceBadge, MedicalWarningsList } from "@/components/ui/MedicalBadge";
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

/** Translucent pill for secondary actions on the forest hero. */
const GLASS_BTN =
  "press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white/10 px-5 text-sm font-semibold text-white ring-1 ring-inset ring-white/20 backdrop-blur-md transition-colors hover:bg-white/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime";
/** Small pill on the hero's glass result panel. */
const GLASS_PILL =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium whitespace-nowrap";

/** Decorative floating glass chips beside the idle headline: what a pick looks at. */
const HERO_CHIPS: { icon: LucideIcon; text: string; pos: string; accent?: boolean }[] = [
  { icon: Wallet, text: "Rp15.000", pos: "left-2 top-3" },
  { icon: ShieldCheck, text: "Aman untuk maag", pos: "right-0 top-[64px]", accent: true },
  { icon: MapPin, text: "350 m", pos: "left-8 bottom-2" },
];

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
      if (items.length > 0) markPickTried();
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
    <Card
      tone="forest"
      data-tour="pick"
      aria-labelledby="pick-for-me-title"
      className={`@container relative overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between gap-6">
        <div className="min-w-0">
          <Eyebrow className="!text-lime">Pilihkan aku</Eyebrow>
          <h2
            id="pick-for-me-title"
            className={`mt-2 font-medium text-white ${
              idle
                ? "text-[28px] leading-[1.1] tracking-[-0.03em] @lg:text-[36px]"
                : "text-[20px] leading-tight tracking-[-0.02em]"
            }`}
          >
            Bingung mau makan apa?
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/70">
            Satu ketukan, satu menu dekat yang pas budget dan aman untuk kondisimu.
          </p>
          {idle && (
            <button type="button" onClick={pick} className={buttonClass("lime", "lg", "anim-glow mt-6")}>
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              Pilihkan aku
            </button>
          )}
        </div>

        {idle && (
          <div className="relative hidden h-[168px] w-[232px] shrink-0 @lg:block" aria-hidden="true">
            <span className="absolute left-1/2 top-1/2 h-[150px] w-[150px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
            <span className="absolute left-1/2 top-1/2 h-[96px] w-[96px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/15" />
            {HERO_CHIPS.map(({ icon: Icon, text, pos, accent }, i) => (
              <span
                key={text}
                className={`glass anim-rise absolute flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[13px] font-medium text-white shadow-float ${pos}`}
                style={{ "--d": `${120 + i * 90}ms` } as React.CSSProperties}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full ${
                    accent ? "bg-lime text-forest" : "bg-white/15 text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
                </span>
                <span className="num">{text}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div aria-live="polite" role="status">
        {effectiveStatus === "loading" && (
          <div className="glass mt-5 space-y-3 rounded-2xl p-4 @lg:p-5" aria-busy="true">
            <p className="inline-flex items-center gap-2 text-sm text-white/85">
              <Loader2 className="h-4 w-4 animate-spin text-lime motion-reduce:animate-none" aria-hidden="true" />
              Memilih yang aman untuk kamu...
            </p>
            <div className="h-5 w-3/5 animate-pulse rounded-full bg-white/10 motion-reduce:animate-none" />
            <div className="h-3.5 w-2/5 animate-pulse rounded-full bg-white/10 motion-reduce:animate-none" />
            <div className="h-3.5 w-4/5 animate-pulse rounded-full bg-white/10 motion-reduce:animate-none" />
            <div className="flex gap-2 pt-1">
              <div className="h-11 flex-1 animate-pulse rounded-full bg-white/10 motion-reduce:animate-none" />
              <div className="h-11 flex-1 animate-pulse rounded-full bg-white/10 motion-reduce:animate-none" />
            </div>
          </div>
        )}

        {effectiveStatus === "error" && (
          <div className="anim-rise mt-5 flex flex-col gap-3 rounded-2xl bg-coral-soft p-4 @md:flex-row @md:items-center @md:justify-between">
            <p className="flex items-start gap-2 text-sm text-ink-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
              {errorMsg}
            </p>
            <button type="button" onClick={pick} className={buttonClass("secondary", "sm", "shrink-0 self-start @md:self-auto")}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Coba lagi
            </button>
          </div>
        )}

        {effectiveStatus === "empty" && result && (
          <div className="anim-rise mt-5 space-y-4 rounded-2xl bg-surface p-4 text-ink-900 @lg:p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                <AlertCircle className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div className="space-y-1 text-sm leading-relaxed text-ink-600">
                <p className="font-semibold text-ink-950">Belum ada menu yang cocok sekarang</p>
                {result.response.fallback === "budget_too_low" &&
                result.response.min_price_nearby_idr !== null ? (
                  <p>
                    Budget makanmu belum cukup untuk menu aman di sekitar sini. Yang termurah mulai dari{" "}
                    <span className="num font-medium text-ink-950">
                      {formatRupiah(result.response.min_price_nearby_idr)}
                    </span>
                    .
                  </p>
                ) : result.response.items.length > 0 ? (
                  <p>Menu di sekitar sini ditandai tidak disarankan untuk kondisimu, jadi tidak dipilihkan.</p>
                ) : (
                  <p>
                    Belum ditemukan warung dalam radius {formatDistance(result.response.context?.searched_radius_m)}{" "}
                    yang sesuai budget, jam buka, dan profil medismu.
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/lokamakan" className={buttonClass("primary", "sm")}>
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Cari warung di Lokamakan
              </Link>
              <button type="button" onClick={pick} className={buttonClass("secondary", "sm")}>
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
            className="glass anim-rise mt-5 space-y-4 rounded-2xl p-4 @lg:p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13px] text-white/70 break-words">
                  {item.is_estimate
                    ? item.menu_name.trim().toLowerCase() !== item.vendor_name.trim().toLowerCase()
                      ? `Perkiraan porsi: ${item.menu_name}`
                      : "Menu perkiraan"
                    : item.vendor_name}
                </p>
                <h3 className="mt-1 text-[20px] font-medium leading-snug tracking-[-0.02em] text-white break-words">
                  {item.is_estimate ? item.vendor_name : item.menu_name}
                </h3>
              </div>
              <p className="num shrink-0 text-[24px] font-medium leading-tight tracking-[-0.03em] text-white">
                {item.is_estimate && (
                  <span className="text-white/60" title="Harga perkiraan">
                    ~
                  </span>
                )}
                {formatRupiah(item.price_idr)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {item.is_estimate ? (
                <span
                  className={`${GLASS_PILL} bg-amber-300/15 text-amber-100 ring-1 ring-inset ring-amber-200/40`}
                  title="Menu, harga, dan gizi merupakan estimasi otomatis berdasarkan jenis warung. Belum terverifikasi Medical Guard."
                >
                  <TriangleAlert className="h-3.5 w-3.5 text-amber-300" strokeWidth={2.25} aria-hidden="true" />
                  Estimasi
                </span>
              ) : item.medical_safe === true ? (
                <span className={`${GLASS_PILL} bg-lime text-forest`} title="Lolos Medical Guard">
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                  Aman untuk kondisimu
                </span>
              ) : (
                <span className={`${GLASS_PILL} bg-white/10 text-white/85 ring-1 ring-inset ring-white/20`}>
                  <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
                  Belum terverifikasi
                </span>
              )}
              <DataSourceBadge source={item.data_source} compact />
              <span className={`${GLASS_PILL} bg-white/10 text-white/85 ring-1 ring-inset ring-white/20`}>
                <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="num">
                  {formatDistance(item.distance_m)} · {item.walk_minutes} mnt jalan
                </span>
              </span>
            </div>

            <MedicalWarningsList warnings={item.medical_warnings} />

            <div className="border-t border-white/10 pt-4">
              <Eyebrow className="!text-white/60">Kenapa ini?</Eyebrow>
              <ul className="mt-2.5 space-y-2">
                {buildReasons(item, result.response, location.label).map((r) => (
                  <li
                    key={r.text}
                    className={`flex items-start gap-2.5 text-[13px] leading-relaxed ${
                      r.caution ? "text-amber-100" : "text-white/85"
                    }`}
                  >
                    {r.caution ? (
                      <TriangleAlert
                        className="mt-[3px] h-3.5 w-3.5 shrink-0 text-amber-300"
                        strokeWidth={2.25}
                        aria-hidden="true"
                      />
                    ) : (
                      <Check className="mt-[3px] h-3.5 w-3.5 shrink-0 text-lime" strokeWidth={2.5} aria-hidden="true" />
                    )}
                    <span className="min-w-0">{r.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => openLog(item)}
                className={buttonClass("lime", "md", "w-full @md:w-auto")}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Catat makan ini
              </button>
              <a
                href={getMapsUrl(item.lat, item.lng, item.vendor_name, item.maps_url)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${GLASS_BTN} flex-1 @md:flex-none`}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Buka Maps
              </a>
              {canShuffle && (
                <button
                  type="button"
                  onClick={() => setIndex((i) => i + 1)}
                  className={`${GLASS_BTN} flex-1 @md:flex-none`}
                >
                  <Shuffle className="h-4 w-4" aria-hidden="true" />
                  Pilih lain
                </button>
              )}
            </div>
          </article>
        )}
      </div>

      {footer && <div className="mt-6 border-t border-white/10 pt-5">{footer}</div>}

      <LogMenuModal menu={logMenu} onClose={() => setLogMenu(null)} onLogged={onLogged} />
    </Card>
  );
}
