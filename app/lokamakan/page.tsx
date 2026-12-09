"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  Clock,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import {
  DataAttribution,
  DataSourceBadge,
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
  PlaceRatingBadge,
} from "@/components/ui/MedicalBadge";
import { PlaceCoverCard, PlaceImage } from "@/components/ui/PlaceImage";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { MenuDetailModal } from "@/components/ui/MenuDetailModal";
import { api, ApiError } from "@/lib/api";
import {
  formatDistance,
  formatRupiah,
  getMapsUrl,
  VENDOR_TYPE_LABELS,
} from "@/lib/format";
import type { NearbyVendor, VendorDetail } from "@/lib/types";

const FILTER_TAGS = [
  { code: "high_protein", label: "Tinggi Protein (≥20g)" },
  { code: "budget", label: "Ramah Budget (≤15rb)" },
  { code: "warteg", label: "Warteg" },
  { code: "penyetan", label: "Penyetan" },
  { code: "warung_makan", label: "Warung Makan" },
  { code: "katering", label: "Katering" },
  { code: "lainnya", label: "Lainnya" },
];

const DAY_LABELS: Record<string, string> = {
  mon: "Senin",
  tue: "Selasa",
  wed: "Rabu",
  thu: "Kamis",
  fri: "Jumat",
  sat: "Sabtu",
  sun: "Minggu",
};

export default function LokaMakanPage() {
  const { location, isAuthenticated, authReady } = useApp();

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [radiusM, setRadiusM] = useState("1500");
  const [safeOnly, setSafeOnly] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const [vendors, setVendors] = useState<NearbyVendor[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [attribution, setAttribution] = useState<string | null>(null);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Vendor detail modal
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [vendorDetail, setVendorDetail] = useState<VendorDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [grabCategoryIdx, setGrabCategoryIdx] = useState(0);

  const [logMenu, setLogMenu] = useState<LoggableMenu | null>(null);
  const [detailMenuId, setDetailMenuId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 450);
    return () => clearTimeout(t);
  }, [q]);

  const fetchVendors = useCallback(
    async (cursor?: string) => {
      if (cursor) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await api.getNearbyVendors({
          lat: location.lat,
          lng: location.lng,
          radius_m: Number(radiusM) || 1500,
          max_price: maxPrice ? Number(maxPrice) : undefined,
          safe_only: safeOnly || undefined,
          tags: selectedTags.length > 0 ? selectedTags.join(",") : undefined,
          q: debouncedQ || undefined,
          limit: 12,
          cursor,
        });
        setVendors((prev) => (cursor ? [...prev, ...res.items] : res.items));
        setNextCursor(res.next_cursor);
        setAttribution(res.attribution);
        setDisclaimer(res.disclaimer);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Gagal memuat daftar warung terdekat."
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [location.lat, location.lng, maxPrice, debouncedQ, radiusM, safeOnly, selectedTags]
  );

  useEffect(() => {
    if (authReady && isAuthenticated) {
      fetchVendors();
    }
  }, [authReady, isAuthenticated, fetchVendors]);

  useEffect(() => {
    if (!selectedVendorId) {
      setVendorDetail(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setGrabCategoryIdx(0);
    api
      .getVendorDetail(selectedVendorId, location.lat, location.lng)
      .then((data) => {
        if (active) setVendorDetail(data);
      })
      .catch(() => {
        if (active) setVendorDetail(null);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedVendorId, location.lat, location.lng]);

  function toggleTag(code: string) {
    setSelectedTags((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  return (
    <AppShell
      title="LokaMakan"
      subtitle="Jelajahi warung dan tempat makan terdekat lengkap dengan label Medical Guard per menu."
    >
      <div className="space-y-5">
        {/* Search & Filter Panel */}
        <div className="bg-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="h-4 w-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama warung atau menu (misal: ayam, warteg)..."
                className="w-full rounded-xl border border-emerald-200 pl-10 pr-4 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
              />
            </div>

            <div>
              <input
                type="number"
                min={3000}
                step={1000}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Maks harga (Rp)"
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
              />
            </div>

            <div>
              <select
                value={radiusM}
                onChange={(e) => setRadiusM(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm bg-white text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
              >
                <option value="500">Radius 500 m</option>
                <option value="1500">Radius 1,5 km</option>
                <option value="3000">Radius 3 km</option>
                <option value="5000">Radius 5 km</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSafeOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                safeOnly
                  ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                  : "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Hanya Aman Medis
            </button>

            {FILTER_TAGS.map((tag) => {
              const active = selectedTags.includes(tag.code);
              return (
                <button
                  key={tag.code}
                  type="button"
                  onClick={() => toggleTag(tag.code)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-2 text-emerald-800">
            <Loader2 className="h-7 w-7 animate-spin text-[#1b7a56]" />
            <p className="text-sm">Mencari warung terdekat...</p>
          </div>
        ) : vendors.length === 0 ? (
          <div className="bg-white rounded-2xl border border-emerald-100 p-10 text-center space-y-3">
            <Store className="h-10 w-10 text-emerald-300 mx-auto" />
            <p className="font-bold text-emerald-950">
              Tidak ada warung yang cocok dengan filter
            </p>
            <p className="text-xs text-emerald-700 max-w-md mx-auto">
              Coba perluas radius pencarian, hapus filter harga, atau reset
              filter yang sedang aktif.
            </p>
            {(safeOnly || maxPrice || q.trim() || selectedTags.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setSafeOnly(false);
                  setMaxPrice("");
                  setQ("");
                  setSelectedTags([]);
                }}
                className="px-4 py-2 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Semua Filter
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {vendors.map((v) => (
                <div
                  key={v.vendor_id}
                  onClick={() => setSelectedVendorId(v.vendor_id)}
                  className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs hover:border-[#1b7a56] hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <PlaceCoverCard
                      src={v.photo_url}
                      name={v.name}
                      category={
                        v.category ||
                        VENDOR_TYPE_LABELS[v.vendor_type] ||
                        v.vendor_type
                      }
                      rating={v.rating}
                      reviewsCount={v.reviews_count}
                      isOpen={v.is_open_now}
                      distanceLabel={formatDistance(v.distance_m)}
                      lat={v.lat}
                      lng={v.lng}
                      heightClass="h-36"
                    />
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#1b7a56] text-[10px] font-bold uppercase">
                            {v.category ||
                              VENDOR_TYPE_LABELS[v.vendor_type] ||
                              v.vendor_type}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              v.is_open_now
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {v.is_open_now ? "Buka" : "Tutup"}
                          </span>
                          <DataSourceBadge
                            source={v.data_source}
                            hasGrab={Boolean(v.grab_merchant_id)}
                            compact
                          />
                        </div>
                        <h3 className="font-bold text-emerald-950 text-base mt-1.5 flex items-center gap-1 truncate">
                          <span className="truncate">{v.name}</span>
                          {v.verified && (
                            <BadgeCheck className="h-4 w-4 text-[#1b7a56] shrink-0" />
                          )}
                        </h3>
                      </div>
                    </div>

                    {(v.rating !== null || v.price_range) && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-800">
                        <PlaceRatingBadge
                          rating={v.rating}
                          reviewsCount={v.reviews_count}
                        />
                        {v.rating !== null && v.price_range && <span>•</span>}
                        {v.price_range && (
                          <span className="text-emerald-700 font-medium">
                            {v.price_range}
                          </span>
                        )}
                      </div>
                    )}

                    {v.address && (
                      <p className="text-xs text-emerald-800/75 flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#1b7a56] shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{v.address}</span>
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                        <Footprints className="h-3.5 w-3.5 text-[#1b7a56]" />
                        {formatDistance(v.distance_m)} ({v.walk_minutes} mnt)
                      </span>
                      <span className="font-bold text-[#1b7a56]">
                        Mulai {formatRupiah(v.min_price_idr)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {v.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-full bg-[#f4faf7] border border-emerald-100 text-[11px] text-emerald-800 font-medium"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-emerald-50 flex items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-700">
                      {v.verified || v.safe_menu_count > 0 ? (
                        <>
                          <strong className="text-emerald-950">
                            {v.safe_menu_count}
                          </strong>{" "}
                          / {v.menu_count} menu aman medis
                        </>
                      ) : safeOnly ? (
                        <>
                          <strong className="text-emerald-950">
                            {v.menu_count}
                          </strong>{" "}
                          menu bebas peringatan (estimasi)
                        </>
                      ) : (
                        <>
                          <strong className="text-emerald-950">
                            {v.menu_count}
                          </strong>{" "}
                          menu estimasi
                        </>
                      )}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={getMapsUrl(v.lat, v.lng, v.name, v.maps_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title="Buka di Google Maps"
                        className="p-1.5 rounded-lg border border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <span className="font-semibold text-[#1b7a56]">
                        Lihat Menu →
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {nextCursor && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => fetchVendors(nextCursor)}
                  className="px-5 py-2.5 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-sm font-semibold text-[#1b7a56] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                  Muat Lebih Banyak
                </button>
              </div>
            )}

            <DataAttribution text={attribution} />
            <MedicalDisclaimer text={disclaimer} />
          </>
        )}
      </div>

      {/* Vendor Detail Modal */}
      {selectedVendorId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <div
            className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px]"
            onClick={() => setSelectedVendorId(null)}
          />
          <div className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-emerald-100">
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-5 py-4 border-b border-emerald-100 flex items-center justify-between">
              <h2 className="font-bold text-emerald-950 text-base">
                {vendorDetail?.name || "Detail Warung"}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedVendorId(null)}
                className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {detailLoading ? (
                <div className="py-12 flex flex-col items-center gap-2 text-emerald-800">
                  <Loader2 className="h-6 w-6 animate-spin text-[#1b7a56]" />
                  <p className="text-sm">Memuat daftar menu warung...</p>
                </div>
              ) : vendorDetail ? (
                <>
                  <div className="rounded-2xl bg-[#f4faf7] border border-emerald-100 p-4 space-y-2.5">
                    <PlaceCoverCard
                      src={vendorDetail.photo_url}
                      name={vendorDetail.name}
                      category={
                        vendorDetail.category ||
                        VENDOR_TYPE_LABELS[vendorDetail.vendor_type] ||
                        vendorDetail.vendor_type
                      }
                      rating={vendorDetail.rating}
                      reviewsCount={vendorDetail.reviews_count}
                      isOpen={vendorDetail.is_open_now}
                      distanceLabel={
                        vendorDetail.distance_m != null
                          ? formatDistance(vendorDetail.distance_m)
                          : undefined
                      }
                      lat={vendorDetail.lat}
                      lng={vendorDetail.lng}
                      heightClass="h-44"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#1b7a56] text-white text-xs font-semibold">
                          {vendorDetail.category ||
                            VENDOR_TYPE_LABELS[vendorDetail.vendor_type] ||
                            vendorDetail.vendor_type}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            vendorDetail.is_open_now
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {vendorDetail.is_open_now
                            ? "Buka Sekarang"
                            : "Sedang Tutup"}
                        </span>
                        <DataSourceBadge
                          source={vendorDetail.data_source}
                          hasGrab={Boolean(vendorDetail.grab_merchant_id)}
                        />
                      </div>
                      <a
                        href={getMapsUrl(
                          vendorDetail.lat,
                          vendorDetail.lng,
                          vendorDetail.name,
                          vendorDetail.maps_url
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b7a56] hover:underline"
                      >
                        Buka Google Maps
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    {(vendorDetail.rating !== null ||
                      vendorDetail.price_range) && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-800">
                        <PlaceRatingBadge
                          rating={vendorDetail.rating}
                          reviewsCount={vendorDetail.reviews_count}
                        />
                        {vendorDetail.rating !== null &&
                          vendorDetail.price_range && <span>•</span>}
                        {vendorDetail.price_range && (
                          <span className="font-medium text-emerald-700">
                            {vendorDetail.price_range}
                          </span>
                        )}
                      </div>
                    )}

                    {vendorDetail.description && (
                      <p className="text-xs text-emerald-900/85 leading-relaxed">
                        {vendorDetail.description}
                      </p>
                    )}

                    {vendorDetail.address && (
                      <p className="text-sm text-emerald-900 flex items-start gap-2">
                        <MapPin className="h-4 w-4 text-[#1b7a56] shrink-0 mt-0.5" />
                        {vendorDetail.address}
                      </p>
                    )}

                    {vendorDetail.distance_m !== undefined &&
                      vendorDetail.distance_m !== null && (
                        <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                          <Footprints className="h-3.5 w-3.5 text-[#1b7a56]" />
                          {formatDistance(vendorDetail.distance_m)} (~
                          {vendorDetail.walk_minutes} menit jalan kaki)
                        </p>
                      )}

                    {vendorDetail.open_hours &&
                      Object.keys(vendorDetail.open_hours).length > 0 && (
                        <div className="pt-2 border-t border-emerald-100">
                          <p className="text-[11px] font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Jam Buka
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                            {(
                              [
                                "mon",
                                "tue",
                                "wed",
                                "thu",
                                "fri",
                                "sat",
                                "sun",
                              ] as const
                            ).map((d) => {
                              const slots = vendorDetail.open_hours?.[d];
                              return (
                                <div
                                  key={d}
                                  className="bg-white rounded-lg px-2 py-1 border border-emerald-100"
                                >
                                  <span className="font-semibold text-emerald-950">
                                    {DAY_LABELS[d]}:{" "}
                                  </span>
                                  <span className="text-emerald-700">
                                    {slots && slots.length > 0
                                      ? slots
                                          .map((s) => `${s[0]}–${s[1]}`)
                                          .join(", ")
                                      : "Tutup"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </div>

                  {/* Unified GrabFood Live Menu (when restaurant is also on GrabFood) */}
                  {vendorDetail.grab_menu &&
                    vendorDetail.grab_menu.categories.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-bold text-emerald-950 text-sm">
                            Menu & Harga Asli GrabFood (
                            {vendorDetail.grab_menu.item_count} item)
                          </h3>
                          <span className="text-[11px] text-emerald-700 font-medium">
                            {vendorDetail.grab_menu.attribution}
                          </span>
                        </div>

                        {vendorDetail.grab_menu.categories.length > 1 && (
                          <div className="flex flex-wrap gap-1.5">
                            {vendorDetail.grab_menu.categories.map(
                              (cat, idx) => (
                                <button
                                  key={`${cat.name}-${idx}`}
                                  type="button"
                                  onClick={() => setGrabCategoryIdx(idx)}
                                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                                    grabCategoryIdx === idx
                                      ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                                  }`}
                                >
                                  {cat.name} ({cat.items.length})
                                </button>
                              )
                            )}
                          </div>
                        )}

                        <div className="space-y-2.5">
                          {(
                            vendorDetail.grab_menu.categories[
                              grabCategoryIdx
                            ] ?? vendorDetail.grab_menu.categories[0]
                          )?.items.map((dish) => {
                            const effectivePrice =
                              dish.discounted_price_idr ?? dish.price_idr;
                            const matchedDbMenu = vendorDetail.menus.find(
                              (m) =>
                                m.name.trim().toLowerCase() ===
                                dish.name.trim().toLowerCase()
                            );
                            return (
                              <div
                                key={dish.id}
                                className={`rounded-2xl border border-emerald-100 p-3.5 bg-white flex gap-3 items-start ${
                                  !dish.available ? "opacity-60" : ""
                                }`}
                              >
                                {dish.photo_url && (
                                  <PlaceImage
                                    src={dish.photo_url}
                                    alt={dish.name}
                                    className="h-20 w-20 rounded-xl object-cover shrink-0 border border-emerald-100"
                                  />
                                )}
                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <h4 className="font-bold text-emerald-950 text-sm leading-snug">
                                        {dish.name}
                                      </h4>
                                      {dish.description && (
                                        <p className="text-xs text-emerald-800/75 line-clamp-2 mt-0.5">
                                          {dish.description}
                                        </p>
                                      )}
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="font-bold text-[#1b7a56] text-sm block">
                                        {dish.discounted_price_display ||
                                          dish.price_display}
                                      </span>
                                      {dish.discounted_price_display && (
                                        <span className="text-[11px] text-slate-400 line-through block">
                                          {dish.price_display}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {dish.promo && (
                                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                                        {dish.promo}
                                      </span>
                                    )}
                                    {!dish.available && (
                                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                        Habis
                                      </span>
                                    )}
                                    {matchedDbMenu && (
                                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-medium">
                                        ~
                                        {Math.round(
                                          matchedDbMenu.nutrition.calories
                                        )}{" "}
                                        kkal · P{" "}
                                        {matchedDbMenu.nutrition.protein_g.toFixed(
                                          1
                                        )}
                                        g
                                      </span>
                                    )}
                                  </div>

                                  {matchedDbMenu &&
                                    matchedDbMenu.medical_warnings.length >
                                      0 && (
                                      <MedicalWarningsList
                                        warnings={
                                          matchedDbMenu.medical_warnings
                                        }
                                      />
                                    )}

                                  {dish.available && (
                                    <div className="pt-0.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setLogMenu({
                                            menu_id: matchedDbMenu?.menu_id,
                                            name: dish.name,
                                            vendor_name: vendorDetail.name,
                                            price_idr: effectivePrice,
                                            nutrition: matchedDbMenu?.nutrition ?? {
                                              calories: 450,
                                              protein_g: 20,
                                              carbs_g: 55,
                                              fat_g: 15,
                                            },
                                          })
                                        }
                                        className="px-3 py-1.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                        Catat Makan
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* Menus List (Medical Guard / Verified / Cached) */}
                  {(!vendorDetail.grab_menu ||
                    vendorDetail.grab_menu.categories.length === 0 ||
                    vendorDetail.verified) && (
                  <div className="space-y-3">
                    <h3 className="font-bold text-emerald-950 text-sm">
                      {vendorDetail.verified
                        ? `Menu Terverifikasi (${vendorDetail.menus.length})`
                        : `Daftar Menu (${vendorDetail.menus.length})`}
                    </h3>
                    {vendorDetail.menus.map((m) => (
                      <div
                        key={m.menu_id}
                        className="rounded-2xl border border-emerald-100 p-4 space-y-2.5 bg-white"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {m.photo_url && (
                              <PlaceImage
                                src={m.photo_url}
                                alt={m.name}
                                className="h-16 w-16 rounded-xl object-cover shrink-0 border border-emerald-100"
                              />
                            )}
                            <div className="min-w-0">
                              <h4 className="font-bold text-emerald-950 text-sm">
                                {m.name}
                              </h4>
                              <p className="text-xs text-emerald-700 mt-0.5">
                                {Math.round(m.nutrition.calories)} kkal · P{" "}
                                {m.nutrition.protein_g.toFixed(1)}g · K{" "}
                                {m.nutrition.carbs_g.toFixed(1)}g · L{" "}
                                {m.nutrition.fat_g.toFixed(1)}g
                              </p>
                            </div>
                          </div>
                          <span className="font-bold text-[#1b7a56] text-sm shrink-0">
                            {formatRupiah(m.price_idr)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <MedicalSafeBadge safe={m.medical_safe} compact />
                          {m.is_estimate && !vendorDetail.grab_merchant_id && (
                            <EstimateBadge compact />
                          )}
                          {m.tags.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-medium"
                            >
                              {t}
                            </span>
                          ))}
                        </div>

                        <MedicalWarningsList warnings={m.medical_warnings} />

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setLogMenu({
                                menu_id: m.menu_id,
                                name: m.name,
                                vendor_name: vendorDetail.name,
                                price_idr: m.price_idr,
                                nutrition: m.nutrition,
                              })
                            }
                            className="px-3.5 py-1.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Catat Makan
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailMenuId(m.menu_id)}
                            className="px-3 py-1.5 rounded-xl border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold cursor-pointer"
                          >
                            Detail Bahan
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  )}

                  <MedicalDisclaimer text={vendorDetail.disclaimer} />
                </>
              ) : (
                <p className="text-sm text-red-600">
                  Gagal memuat detail warung.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <LogMenuModal menu={logMenu} onClose={() => setLogMenu(null)} />
      <MenuDetailModal
        menuId={detailMenuId}
        onClose={() => setDetailMenuId(null)}
        onSelectLog={(m) => setLogMenu(m)}
      />
    </AppShell>
  );
}
