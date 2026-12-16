"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  BadgeCheck,
  ChevronDown,
  Clock,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button, Card, Eyebrow, IconButton } from "@/components/ds";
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
import { Drawer } from "@/components/admin/Dialogs";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { api, ApiError } from "@/lib/api";
import {
  formatDistance,
  formatRupiah,
  getMapsUrl,
  VENDOR_TYPE_LABELS,
} from "@/lib/format";
import type { NearbyVendor, VendorDetail } from "@/lib/types";

const RADIUS_OPTIONS = [
  { value: "500", label: "500 m" },
  { value: "1500", label: "1,5 km" },
  { value: "3000", label: "3 km" },
  { value: "5000", label: "5 km" },
];

const FILTER_TAGS = [
  { code: "high_protein", label: "Tinggi protein (≥20 g)" },
  { code: "budget", label: "Ramah budget (≤15rb)" },
  { code: "warteg", label: "Warteg" },
  { code: "penyetan", label: "Penyetan" },
  { code: "warung_makan", label: "Warung makan" },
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

const PILL_FIELD =
  "h-12 w-full rounded-full bg-ink-50 text-sm text-ink-950 ring-1 ring-inset ring-ink-100 transition-colors placeholder:text-ink-500 hover:ring-ink-200 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

function filterChip(active: boolean) {
  return `press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors cursor-pointer ${FOCUS} ${
    active
      ? "bg-forest text-white shadow-sm"
      : "bg-surface text-ink-700 ring-1 ring-inset ring-ink-200 hover:bg-ink-50 hover:text-ink-950"
  }`;
}

const SMALL_CHIP = "inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-medium";

/** Square thumbnail for a menu row: photo when it loads, hatched tile with an icon otherwise. */
function MenuThumb({ src, alt }: { src?: string | null; alt: string }) {
  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl hatch">
      <UtensilsCrossed className="h-4 w-4 text-ink-400" aria-hidden="true" />
      {src && (
        <PlaceImage src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
      )}
    </div>
  );
}

function VendorSkeleton() {
  return (
    <div className="rounded-3xl bg-surface p-3 card-raise">
      <div className="skeleton h-40 rounded-2xl" />
      <div className="space-y-3 px-2 pb-2 pt-4">
        <div className="skeleton h-5 w-2/3" />
        <div className="skeleton h-3.5 w-1/2" />
        <div className="skeleton h-7 w-1/3" />
        <div className="flex gap-1.5">
          <div className="skeleton h-6 w-16 rounded-full" />
          <div className="skeleton h-6 w-20 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function LokaMakanContent() {
  const { location, isAuthenticated, authReady } = useApp();

  // The shell's search pill routes here with ?q=<text>; follow it on first load and on change.
  const searchParams = useSearchParams();
  const qParam = searchParams.get("q") ?? "";

  const [q, setQ] = useState(qParam);
  const [debouncedQ, setDebouncedQ] = useState(qParam.trim());
  const [syncedQParam, setSyncedQParam] = useState(qParam);
  if (qParam !== syncedQParam) {
    setSyncedQParam(qParam);
    setQ(qParam);
    setDebouncedQ(qParam.trim());
  }
  const [maxPrice, setMaxPrice] = useState("");
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState("");
  const [radiusM, setRadiusM] = useState("1500");
  const [safeOnly, setSafeOnly] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  // Mobile only: price and radius live in a bottom sheet behind one "Filter" button.
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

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
  const vendorSheetRef = useRef<HTMLDivElement>(null);

  useFocusTrap(
    Boolean(selectedVendorId) && !logMenu && !detailMenuId,
    vendorSheetRef,
    () => setSelectedVendorId(null)
  );

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 450);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedMaxPrice(maxPrice.trim()), 450);
    return () => clearTimeout(t);
  }, [maxPrice]);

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
          max_price: debouncedMaxPrice ? Number(debouncedMaxPrice) : undefined,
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
    [location.lat, location.lng, debouncedMaxPrice, debouncedQ, radiusM, safeOnly, selectedTags]
  );

  useEffect(() => {
    if (authReady && isAuthenticated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchVendors();
    }
  }, [authReady, isAuthenticated, fetchVendors]);

  useEffect(() => {
    if (!selectedVendorId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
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

  const sheetFilterCount = (maxPrice.trim() ? 1 : 0) + (radiusM !== "1500" ? 1 : 0);
  const hasFilters = Boolean(safeOnly || maxPrice || q.trim() || selectedTags.length > 0);

  return (
    <AppShell
      title="LokaMakan"
    >
      <div className="space-y-5">
        {/* Search & filters */}
        {/* Mobile: one search row + a scrollable chip row, no card. sm+: the full filter card. */}
        <section
          aria-label="Cari dan filter warung"
          className="space-y-3 sm:space-y-4 sm:rounded-3xl sm:bg-surface sm:p-6 sm:shadow-[var(--shadow-card),inset_0_1px_0_rgba(255,255,255,0.9)]"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex gap-2 sm:contents">
            <div className="relative min-w-0 flex-1 sm:col-span-2 lg:col-span-1">
              <label htmlFor="lm-q" className="sr-only">
                Cari warung atau menu
              </label>
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                aria-hidden="true"
              />
              <input
                id="lm-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari warung atau menu, misal: ayam, warteg"
                className={`${PILL_FIELD} pl-11 pr-12 [&::-webkit-search-cancel-button]:hidden`}
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Hapus pencarian"
                  className={`press absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-500 hover:bg-ink-100 hover:text-ink-900 cursor-pointer ${FOCUS}`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFilterSheetOpen(true)}
              aria-label={sheetFilterCount ? `Filter harga dan radius, ${sheetFilterCount} aktif` : "Filter harga dan radius"}
              className={`press relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-1 ring-inset transition-colors cursor-pointer sm:hidden ${FOCUS} ${
                sheetFilterCount ? "bg-forest text-white ring-forest" : "bg-surface text-ink-800 ring-ink-200"
              }`}
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
              {sheetFilterCount > 0 && (
                <span
                  aria-hidden="true"
                  className="num absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-lime px-1 text-[10px] font-semibold text-forest"
                >
                  {sheetFilterCount}
                </span>
              )}
            </button>
            </div>

            <div className="relative hidden sm:block">
              <label htmlFor="lm-max-price" className="sr-only">
                Harga maksimal
              </label>
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[13px] font-medium text-ink-500">
                Rp
              </span>
              <input
                id="lm-max-price"
                type="number"
                inputMode="numeric"
                min={3000}
                step={1000}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Harga maks."
                className={`${PILL_FIELD} num pl-11 pr-4`}
              />
            </div>

            <div className="relative hidden sm:block">
              <label htmlFor="lm-radius" className="sr-only">
                Radius
              </label>
              <select
                id="lm-radius"
                value={radiusM}
                onChange={(e) => setRadiusM(e.target.value)}
                className={`${PILL_FIELD} cursor-pointer appearance-none pl-4 pr-10 font-medium`}
              >
                <option value="500">Radius 500 m</option>
                <option value="1500">Radius 1,5 km</option>
                <option value="3000">Radius 3 km</option>
                <option value="5000">Radius 5 km</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                aria-hidden="true"
              />
            </div>
          </div>

          <div
            className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden [&>*]:shrink-0"
            role="group"
            aria-label="Filter warung"
          >
            <button
              type="button"
              aria-pressed={safeOnly}
              onClick={() => setSafeOnly((v) => !v)}
              title="Tampilkan hanya warung yang punya menu lolos Medical Guard"
              className={filterChip(safeOnly)}
            >
              <ShieldCheck className={`h-4 w-4 ${safeOnly ? "text-lime" : "text-brand"}`} aria-hidden="true" />
              Hanya yang aman untukku
            </button>
            <span className="mx-1 hidden h-5 w-px bg-ink-200 sm:block" aria-hidden="true" />
            {FILTER_TAGS.map((tag) => {
              const active = selectedTags.includes(tag.code);
              return (
                <button
                  key={tag.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTag(tag.code)}
                  className={filterChip(active)}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </section>

        <Drawer
          open={filterSheetOpen}
          title="Filter warung"
          placement="center"
          onClose={() => setFilterSheetOpen(false)}
          footer={
            <div className="flex items-center justify-between gap-3">
              <Button
                variant="ghost"
                disabled={!sheetFilterCount}
                onClick={() => {
                  setMaxPrice("");
                  setRadiusM("1500");
                }}
              >
                Reset
              </Button>
              <Button onClick={() => setFilterSheetOpen(false)}>Lihat hasil</Button>
            </div>
          }
        >
          <div className="space-y-6">
            <div>
              <label htmlFor="lm-max-price-sheet" className="mb-2 block text-[13px] font-medium text-ink-800">
                Harga maksimal per menu
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[13px] font-medium text-ink-500">
                  Rp
                </span>
                <input
                  id="lm-max-price-sheet"
                  type="number"
                  inputMode="numeric"
                  min={3000}
                  step={1000}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Tanpa batas"
                  className={`${PILL_FIELD} num pl-11 pr-4`}
                />
              </div>
            </div>
            <fieldset>
              <legend className="mb-2 block text-[13px] font-medium text-ink-800">Jarak dari lokasimu</legend>
              <div className="grid grid-cols-4 gap-2">
                {RADIUS_OPTIONS.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    aria-pressed={radiusM === r.value}
                    onClick={() => setRadiusM(r.value)}
                    className={`${filterChip(radiusM === r.value)} h-11 justify-center`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </Drawer>

        {error && (
          <div role="alert" className="rounded-2xl bg-coral-soft px-4 py-3 text-sm text-ink-900">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3" aria-live="polite">
            <p className="text-[13px] text-ink-500">Mencari warung terdekat…</p>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <VendorSkeleton key={i} />
              ))}
            </div>
          </div>
        ) : vendors.length === 0 ? (
          <Card className="flex flex-col items-center gap-4 py-12 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full hatch" aria-hidden="true">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-brand shadow-card">
                <Store className="h-5 w-5" />
              </span>
            </span>
            <div className="space-y-1">
              <p className="text-[17px] font-semibold text-ink-950">Belum ada warung yang cocok</p>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-600">
                {hasFilters
                  ? "Coba longgarkan filter yang sedang aktif."
                  : "Coba perluas radius pencarian di sekitarmu."}
              </p>
            </div>
            {hasFilters ? (
              <Button
                onClick={() => {
                  setSafeOnly(false);
                  setMaxPrice("");
                  setQ("");
                  setSelectedTags([]);
                }}
              >
                Reset semua filter
              </Button>
            ) : (
              radiusM !== "5000" && <Button onClick={() => setRadiusM("5000")}>Perluas ke 5 km</Button>
            )}
          </Card>
        ) : (
          <>
            <p className="num text-[13px] text-ink-500">
              <span className="font-semibold text-ink-950">{vendors.length}</span> warung
              {nextCursor ? " ditampilkan" : " ditemukan"}
            </p>

            <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {vendors.map((v, idx) => {
                const categoryLabel = v.category || VENDOR_TYPE_LABELS[v.vendor_type] || v.vendor_type;
                const hasSafe = v.verified || v.safe_menu_count > 0;
                return (
                  <li
                    key={v.vendor_id}
                    className="anim-rise min-w-0"
                    style={{ "--d": `${Math.min(idx % 12, 6) * 50}ms` } as React.CSSProperties}
                  >
                    <article className="group relative flex h-full flex-col rounded-3xl bg-surface p-3 card-raise transition hover:-translate-y-0.5 hover:shadow-float motion-reduce:hover:translate-y-0">
                      <PlaceCoverCard
                        src={v.photo_url}
                        name={v.name}
                        category={categoryLabel}
                        rating={v.rating}
                        reviewsCount={v.reviews_count}
                        isOpen={v.is_open_now}
                        distanceLabel={formatDistance(v.distance_m)}
                        lat={v.lat}
                        lng={v.lng}
                        heightClass="h-40"
                      />

                      <div className="flex flex-1 flex-col gap-3 px-2 pb-1 pt-4">
                        <div className="min-w-0">
                          <h3 className="flex items-center gap-1.5 text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink-950">
                            <button
                              type="button"
                              onClick={() => setSelectedVendorId(v.vendor_id)}
                              className="truncate text-left cursor-pointer after:absolute after:inset-0 after:rounded-3xl after:content-[''] focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand"
                            >
                              {v.name}
                            </button>
                            {v.verified && (
                              <BadgeCheck className="h-4 w-4 shrink-0 text-brand" aria-label="Terverifikasi" />
                            )}
                          </h3>
                          {(v.rating !== null || v.price_range) && (
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-600">
                              <PlaceRatingBadge rating={v.rating} reviewsCount={v.reviews_count} />
                              {v.rating !== null && v.price_range && (
                                <span className="text-ink-300" aria-hidden="true">
                                  •
                                </span>
                              )}
                              {v.price_range && <span>{v.price_range}</span>}
                            </div>
                          )}
                        </div>

                        {v.address && (
                          <p className="flex items-start gap-1.5 text-[13px] leading-relaxed text-ink-500">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
                            <span className="line-clamp-2">{v.address}</span>
                          </p>
                        )}

                        <div className="flex items-end justify-between gap-3">
                          <div>
                            <p className="text-[12px] text-ink-500">Mulai</p>
                            <p className="num text-[26px] font-medium leading-none tracking-[-0.03em] text-ink-950">
                              {formatRupiah(v.min_price_idr)}
                            </p>
                          </div>
                          <span className="num inline-flex items-center gap-1 text-[12px] text-ink-600">
                            <Footprints className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
                            {v.walk_minutes} mnt jalan
                          </span>
                        </div>

                        {(v.tags.length > 0 || v.data_source || v.grab_merchant_id) && (
                          <div className="flex flex-wrap gap-1.5">
                            <DataSourceBadge
                              source={v.data_source}
                              hasGrab={Boolean(v.grab_merchant_id)}
                              compact
                            />
                            {v.tags.map((t) => (
                              <span key={t} className={`${SMALL_CHIP} bg-ink-50 text-ink-700`}>
                                {t}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-ink-100 pt-3">
                          <span
                            className={`inline-flex min-w-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] ${
                              hasSafe ? "bg-brand-soft text-brand-deep" : "bg-ink-100 text-ink-700"
                            }`}
                          >
                            {hasSafe ? (
                              <>
                                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span className="num truncate">
                                  <strong className="font-semibold">{v.safe_menu_count}</strong>/
                                  {v.menu_count} menu aman untukmu
                                </span>
                              </>
                            ) : safeOnly ? (
                              <span className="num truncate">
                                <strong className="font-semibold">{v.menu_count}</strong> menu bebas peringatan
                                (estimasi)
                              </span>
                            ) : (
                              <span className="num truncate">
                                <strong className="font-semibold">{v.menu_count}</strong> menu estimasi
                              </span>
                            )}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <a
                              href={getMapsUrl(v.lat, v.lng, v.name, v.maps_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka di Google Maps"
                              aria-label={`Buka ${v.name} di Google Maps`}
                              className={`press relative z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 ${FOCUS}`}
                            >
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </a>
                            <span
                              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-forest text-white transition-colors group-hover:bg-forest-2"
                              aria-hidden="true"
                              title="Lihat menu"
                            >
                              <ArrowUpRight className="h-4 w-4" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>

            {nextCursor && (
              <div className="flex justify-center pt-1">
                <Button variant="secondary" disabled={loadingMore} onClick={() => fetchVendors(nextCursor)}>
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Muat lebih banyak
                </Button>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <DataAttribution text={attribution} />
              <MedicalDisclaimer text={disclaimer} />
            </div>
          </>
        )}
      </div>

      {/* Vendor detail sheet */}
      {selectedVendorId &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end justify-center pt-12 sm:items-center sm:p-5">
            <div
              className="fixed inset-0 bg-forest/35 backdrop-blur-[2px]"
              onClick={() => setSelectedVendorId(null)}
              aria-hidden="true"
            />
            <div
              ref={vendorSheetRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="vendor-detail-title"
              className="anim-rise relative flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-surface shadow-float outline-none sm:max-h-[88dvh] sm:rounded-3xl"
            >
              <div className="shrink-0 border-b border-ink-100 bg-surface">
                <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ink-200 sm:hidden" aria-hidden="true" />
                <div className="flex items-center justify-between gap-4 px-5 pb-3 pt-2.5 sm:px-6 sm:pt-4">
                  <h2
                    id="vendor-detail-title"
                    className="flex min-w-0 items-center gap-1.5 text-[17px] font-semibold tracking-[-0.01em] text-ink-950"
                  >
                    <span className="truncate">{vendorDetail?.name || "Detail warung"}</span>
                    {vendorDetail?.verified && (
                      <BadgeCheck className="h-4 w-4 shrink-0 text-brand" aria-label="Terverifikasi" />
                    )}
                  </h2>
                  <IconButton
                    label="Tutup"
                    onClick={() => setSelectedVendorId(null)}
                    className="shrink-0 bg-ink-100 text-ink-900 hover:bg-ink-200"
                  >
                    <X className="h-[18px] w-[18px]" />
                  </IconButton>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-4 sm:px-6 sm:pb-6">
              {detailLoading ? (
                <div className="space-y-4" aria-live="polite">
                  <div className="skeleton h-48 rounded-2xl" />
                  <div className="skeleton h-4 w-1/2" />
                  <div className="skeleton h-4 w-2/3" />
                  <div className="space-y-2">
                    <div className="skeleton h-20 rounded-2xl" />
                    <div className="skeleton h-20 rounded-2xl" />
                  </div>
                  <p className="text-[13px] text-ink-500">Memuat daftar menu warung…</p>
                </div>
              ) : vendorDetail ? (
                <>
                  {/* Overview */}
                  <section className="space-y-4" aria-label="Info warung">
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
                      heightClass="h-48"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`${SMALL_CHIP} h-7 gap-1.5 px-3 text-xs ${
                            vendorDetail.is_open_now ? "bg-brand-soft text-brand-deep" : "bg-coral-soft text-ink-900"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${vendorDetail.is_open_now ? "bg-brand" : "bg-coral"}`}
                            aria-hidden="true"
                          />
                          {vendorDetail.is_open_now ? "Buka sekarang" : "Sedang tutup"}
                        </span>
                        <DataSourceBadge
                          source={vendorDetail.data_source}
                          hasGrab={Boolean(vendorDetail.grab_merchant_id)}
                        />
                        {(vendorDetail.rating !== null || vendorDetail.price_range) && (
                          <span className="inline-flex items-center gap-2 text-xs text-ink-600">
                            <PlaceRatingBadge
                              rating={vendorDetail.rating}
                              reviewsCount={vendorDetail.reviews_count}
                            />
                            {vendorDetail.rating !== null && vendorDetail.price_range && (
                              <span className="text-ink-300" aria-hidden="true">
                                •
                              </span>
                            )}
                            {vendorDetail.price_range && <span>{vendorDetail.price_range}</span>}
                          </span>
                        )}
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
                        className={`press inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-[13px] font-semibold text-ink-900 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 ${FOCUS}`}
                      >
                        Buka Google Maps
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>

                    {(vendorDetail.description ||
                      vendorDetail.address ||
                      (vendorDetail.distance_m !== undefined && vendorDetail.distance_m !== null)) && (
                      <div className="space-y-2.5 rounded-2xl bg-ink-50 p-4">
                        {vendorDetail.description && (
                          <p className="text-[13px] leading-relaxed text-ink-700">{vendorDetail.description}</p>
                        )}
                        {vendorDetail.address && (
                          <p className="flex items-start gap-2 text-sm text-ink-900">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                            {vendorDetail.address}
                          </p>
                        )}
                        {vendorDetail.distance_m !== undefined && vendorDetail.distance_m !== null && (
                          <p className="num flex items-center gap-2 text-[13px] text-ink-700">
                            <Footprints className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                            {formatDistance(vendorDetail.distance_m)} · sekitar {vendorDetail.walk_minutes}{" "}
                            menit jalan kaki
                          </p>
                        )}
                      </div>
                    )}

                    {vendorDetail.open_hours && Object.keys(vendorDetail.open_hours).length > 0 && (
                      <div>
                        <Eyebrow className="mb-2 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Jam buka
                        </Eyebrow>
                        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {(["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((d) => {
                            const slots = vendorDetail.open_hours?.[d];
                            const open = Boolean(slots && slots.length > 0);
                            return (
                              <div
                                key={d}
                                className={`rounded-2xl px-3 py-2 ${open ? "bg-mint-soft" : "hatch"}`}
                              >
                                <dt className="text-[12px] font-semibold text-ink-900">{DAY_LABELS[d]}</dt>
                                <dd className="num text-[12px] text-ink-600">
                                  {open ? slots!.map((s) => `${s[0]}–${s[1]}`).join(", ") : "Tutup"}
                                </dd>
                              </div>
                            );
                          })}
                        </dl>
                      </div>
                    )}
                  </section>

                  {/* GrabFood live menu (when the place is also on GrabFood) */}
                  {vendorDetail.grab_menu && vendorDetail.grab_menu.categories.length > 0 && (
                    <section className="space-y-3" aria-labelledby="lm-grab-title">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <h3 id="lm-grab-title" className="text-[15px] font-semibold text-ink-950">
                          Menu & harga GrabFood{" "}
                          <span className="num font-normal text-ink-500">
                            ({vendorDetail.grab_menu.item_count} item)
                          </span>
                        </h3>
                        <span className="text-[11px] text-ink-500">{vendorDetail.grab_menu.attribution}</span>
                      </div>

                      {vendorDetail.grab_menu.categories.length > 1 && (
                        <div
                          className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6"
                          role="group"
                          aria-label="Kategori menu"
                        >
                          {vendorDetail.grab_menu.categories.map((cat, idx) => {
                            const active = grabCategoryIdx === idx;
                            return (
                              <button
                                key={`${cat.name}-${idx}`}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setGrabCategoryIdx(idx)}
                                className={`${filterChip(active)} shrink-0 whitespace-nowrap`}
                              >
                                {cat.name}
                                <span
                                  className={`num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] ${
                                    active ? "bg-lime text-forest" : "bg-ink-100 text-ink-600"
                                  }`}
                                >
                                  {cat.items.length}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <ul className="divide-y divide-ink-100">
                        {(
                          vendorDetail.grab_menu.categories[grabCategoryIdx] ??
                          vendorDetail.grab_menu.categories[0]
                        )?.items.map((dish) => {
                          const effectivePrice = dish.discounted_price_idr ?? dish.price_idr;
                          const matchedDbMenu = vendorDetail.menus.find(
                            (m) => m.name.trim().toLowerCase() === dish.name.trim().toLowerCase()
                          );
                          return (
                            <li
                              key={dish.id}
                              className={`flex items-start gap-3 py-3.5 first:pt-1 ${!dish.available ? "opacity-60" : ""}`}
                            >
                              <MenuThumb src={dish.photo_url} alt={dish.name} />
                              <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <h4 className="text-sm font-semibold leading-snug text-ink-950">{dish.name}</h4>
                                    {dish.description && (
                                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-500">
                                        {dish.description}
                                      </p>
                                    )}
                                  </div>
                                  <div className="shrink-0 text-right">
                                    <span className="num block text-[17px] font-medium tracking-[-0.02em] text-ink-950">
                                      {dish.discounted_price_display || dish.price_display}
                                    </span>
                                    {dish.discounted_price_display && (
                                      <span className="num block text-[11px] text-ink-500 line-through">
                                        {dish.price_display}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {(dish.promo || !dish.available || matchedDbMenu) && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {dish.promo && (
                                      <span className={`${SMALL_CHIP} bg-lime-soft text-ink-900`}>{dish.promo}</span>
                                    )}
                                    {!dish.available && (
                                      <span className={`${SMALL_CHIP} bg-ink-100 text-ink-700`}>Habis</span>
                                    )}
                                    {matchedDbMenu && (
                                      <span className={`${SMALL_CHIP} num bg-ink-50 text-ink-700`}>
                                        ~{Math.round(matchedDbMenu.nutrition.calories)} kkal · P{" "}
                                        {matchedDbMenu.nutrition.protein_g.toFixed(1)} g
                                      </span>
                                    )}
                                  </div>
                                )}

                                {matchedDbMenu && matchedDbMenu.medical_warnings.length > 0 && (
                                  <MedicalWarningsList warnings={matchedDbMenu.medical_warnings} />
                                )}

                                {dish.available && (
                                  <Button
                                    size="sm"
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
                                        is_rough_estimate: !matchedDbMenu,
                                      })
                                    }
                                  >
                                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                    Catat makan
                                  </Button>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}

                  {/* Menu list (Medical Guard / verified / cached) */}
                  {(!vendorDetail.grab_menu ||
                    vendorDetail.grab_menu.categories.length === 0 ||
                    vendorDetail.verified) && (
                    <section className="space-y-3" aria-labelledby="lm-menu-title">
                      <h3 id="lm-menu-title" className="text-[15px] font-semibold text-ink-950">
                        {vendorDetail.verified ? "Menu terverifikasi" : "Daftar menu"}{" "}
                        <span className="num font-normal text-ink-500">({vendorDetail.menus.length})</span>
                      </h3>
                      {vendorDetail.menus.length === 0 ? (
                        <p className="rounded-2xl hatch px-4 py-3 text-[13px] text-ink-600">
                          Belum ada menu yang tercatat untuk warung ini.
                        </p>
                      ) : (
                        <ul className="divide-y divide-ink-100">
                          {vendorDetail.menus.map((m) => (
                            <li key={m.menu_id} className="flex items-start gap-3 py-3.5 first:pt-1">
                              <MenuThumb src={m.photo_url} alt={m.name} />
                              <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <h4 className="text-sm font-semibold leading-snug text-ink-950">{m.name}</h4>
                                    <p className="num mt-0.5 text-xs text-ink-500">
                                      {Math.round(m.nutrition.calories)} kkal · P {m.nutrition.protein_g.toFixed(1)} g ·
                                      K {m.nutrition.carbs_g.toFixed(1)} g · L {m.nutrition.fat_g.toFixed(1)} g
                                    </p>
                                  </div>
                                  <span className="num shrink-0 text-[17px] font-medium tracking-[-0.02em] text-ink-950">
                                    {m.is_estimate && !vendorDetail.grab_merchant_id ? "~" : ""}
                                    {formatRupiah(m.price_idr)}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <MedicalSafeBadge safe={m.medical_safe} compact />
                                  {m.is_estimate && !vendorDetail.grab_merchant_id && <EstimateBadge compact />}
                                  {m.tags.map((t) => (
                                    <span key={t} className={`${SMALL_CHIP} bg-ink-50 text-ink-700`}>
                                      {t}
                                    </span>
                                  ))}
                                </div>

                                <MedicalWarningsList warnings={m.medical_warnings} />

                                <div className="flex items-center gap-2">
                                  <Button
                                    size="sm"
                                    onClick={() =>
                                      setLogMenu({
                                        menu_id: m.menu_id,
                                        name: m.name,
                                        vendor_name: vendorDetail.name,
                                        price_idr: m.price_idr,
                                        nutrition: m.nutrition,
                                      })
                                    }
                                  >
                                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                    Catat makan
                                  </Button>
                                  <Button size="sm" variant="secondary" onClick={() => setDetailMenuId(m.menu_id)}>
                                    Detail bahan
                                  </Button>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  )}

                  <MedicalDisclaimer text={vendorDetail.disclaimer} />
                </>
              ) : (
                <p role="alert" className="rounded-2xl bg-coral-soft px-4 py-3 text-sm text-ink-900">
                  Gagal memuat detail warung.
                </p>
              )}
              </div>
            </div>
          </div>,
          document.body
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

export default function LokaMakanPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
        </div>
      }
    >
      <LokaMakanContent />
    </Suspense>
  );
}
