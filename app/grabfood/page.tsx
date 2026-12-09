"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bike,
  Clock,
  Flame,
  Loader2,
  MapPin,
  Search,
  Star,
  Store,
  Tag,
  Utensils,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { DataAttribution } from "@/components/ui/MedicalBadge";
import { PlaceImage } from "@/components/ui/PlaceImage";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { GrabDish, GrabMenu, GrabMerchant, GrabShortcut } from "@/lib/types";

const PAGE_SIZE = 24;

/** Feed default saat belum ada kata kunci ("Sekitar kamu"). */
const DEFAULT_KEYWORD = "makanan";

const QUICK_KEYWORDS = [
  "nasi goreng",
  "ayam geprek",
  "bakso",
  "mie ayam",
  "sate",
  "martabak",
];

/** 503 = `GRAB_ENABLED` belum dinyalakan di backend. */
function describeError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 503) {
      return "Integrasi GrabFood belum aktif di backend. Set GRAB_ENABLED=true lalu restart server.";
    }
    return err.message;
  }
  return fallback;
}

export default function GrabFoodPage() {
  const { location, isAuthenticated, authReady } = useApp();

  const [q, setQ] = useState("");
  const [keyword, setKeyword] = useState("");
  const [shortcut, setShortcut] = useState<string | null>(null);

  const [shortcuts, setShortcuts] = useState<GrabShortcut[]>([]);
  const [merchants, setMerchants] = useState<GrabMerchant[]>([]);
  const [attribution, setAttribution] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [active, setActive] = useState<GrabMerchant | null>(null);
  const [menu, setMenu] = useState<GrabMenu | null>(null);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);

  // ---- category shortcuts (once per location) ------------------------------------------------
  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    let alive = true;
    api
      .grabShortcuts(location.lat, location.lng)
      .then((res) => {
        if (alive) setShortcuts(res.items.slice(0, 12));
      })
      .catch(() => {
        if (alive) setShortcuts([]);
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAuthenticated, location.lat, location.lng]);

  // ---- first page / new query ----------------------------------------------------------------
  // Everything is set after `await`, so no synchronous setState inside the effect body.
  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    let alive = true;
    (async () => {
      try {
        const res = shortcut
          ? await api.grabCategory(shortcut, {
              lat: location.lat,
              lng: location.lng,
              page: 0,
              page_size: PAGE_SIZE,
            })
          : await api.grabSearch({
              lat: location.lat,
              lng: location.lng,
              q: keyword || DEFAULT_KEYWORD,
              page: 0,
              page_size: PAGE_SIZE,
            });
        if (!alive) return;
        setMerchants(res.items);
        setAttribution(res.attribution);
        setTotalCount(res.total_count);
        setHasMore(res.has_more);
        setError(null);
      } catch (err) {
        if (!alive) return;
        setMerchants([]);
        setTotalCount(0);
        setHasMore(false);
        setError(describeError(err, "Gagal memuat katalog GrabFood."));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [authReady, isAuthenticated, location.lat, location.lng, keyword, shortcut]);

  // ---- menu for the open merchant ------------------------------------------------------------
  useEffect(() => {
    if (!active) return;
    let alive = true;
    api
      .grabMenu(active.id, location.lat, location.lng)
      .then((data) => {
        if (!alive) return;
        setMenu(data);
        setMenuError(null);
      })
      .catch((err) => {
        if (!alive) return;
        setMenu(null);
        setMenuError(describeError(err, "Gagal memuat menu merchant ini."));
      })
      .finally(() => {
        if (alive) setMenuLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [active, location.lat, location.lng]);

  // ---- handlers (state changes from events are fine) -----------------------------------------
  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    try {
      const page = Math.ceil(merchants.length / PAGE_SIZE);
      const res = shortcut
        ? await api.grabCategory(shortcut, {
            lat: location.lat,
            lng: location.lng,
            page,
            page_size: PAGE_SIZE,
          })
        : await api.grabSearch({
            lat: location.lat,
            lng: location.lng,
            q: keyword || DEFAULT_KEYWORD,
            page,
            page_size: PAGE_SIZE,
          });
      setMerchants((prev) => [...prev, ...res.items]);
      setHasMore(res.has_more);
      setTotalCount(res.total_count);
    } catch (err) {
      setError(describeError(err, "Gagal memuat halaman berikutnya."));
    } finally {
      setLoadingMore(false);
    }
  }, [merchants.length, shortcut, location.lat, location.lng, keyword]);

  function runSearch(text: string) {
    setShortcut(null);
    setKeyword(text.trim());
    setQ(text);
    setLoading(true);
  }

  function pickShortcut(id: string) {
    setShortcut((prev) => (prev === id ? null : id));
    setKeyword("");
    setQ("");
    setLoading(true);
  }

  function openMerchant(m: GrabMerchant) {
    setMenu(null);
    setMenuError(null);
    setMenuLoading(true);
    setActive(m);
  }

  function closeMerchant() {
    setActive(null);
    setMenu(null);
    setMenuError(null);
    setMenuLoading(false);
  }

  const heading = useMemo(() => {
    if (shortcut) {
      return shortcuts.find((s) => s.id === shortcut)?.name || "Kategori";
    }
    if (keyword) return `Hasil "${keyword}"`;
    return "Sekitar kamu";
  }, [shortcut, shortcuts, keyword]);

  return (
    <AppShell
      title="GrabFood"
      subtitle="Katalog restoran dan harga live dari GrabFood di sekitar lokasi kamu."
    >
      <div className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(q);
          }}
          className="bg-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-xs space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari restoran atau menu (misal: nasi goreng, bakso)..."
                className="w-full rounded-xl border border-emerald-200 pl-10 pr-4 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold cursor-pointer"
            >
              Cari
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {QUICK_KEYWORDS.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => runSearch(kw)}
                className="px-3 py-1.5 rounded-full text-xs font-medium border border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-50 cursor-pointer"
              >
                {kw}
              </button>
            ))}
          </div>

          {shortcuts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-100">
              {shortcuts.map((s) => {
                const isActive = shortcut === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => pickShortcut(s.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                        : "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}
        </form>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <h2 className="font-bold text-emerald-950 text-lg">{heading}</h2>
          {!loading && !error && (
            <p className="text-xs text-emerald-700">
              {merchants.length} dari {totalCount.toLocaleString("id-ID")} merchant
            </p>
          )}
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-2 text-emerald-800">
            <Loader2 className="h-7 w-7 animate-spin text-[#1b7a56]" />
            <p className="text-sm">Memuat katalog GrabFood...</p>
          </div>
        ) : merchants.length === 0 ? (
          <div className="bg-white rounded-2xl border border-emerald-100 p-10 text-center space-y-3">
            <Store className="h-10 w-10 text-emerald-300 mx-auto" />
            <p className="font-bold text-emerald-950">
              Tidak ada merchant yang cocok
            </p>
            <p className="text-xs text-emerald-700 max-w-md mx-auto">
              Coba kata kunci lain, pilih kategori di atas, atau geser lokasi
              kamu.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {merchants.map((m) => (
                <MerchantCard
                  key={m.id}
                  merchant={m}
                  onOpen={() => openMerchant(m)}
                />
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={loadMore}
                  className="px-5 py-2.5 rounded-xl border border-emerald-200 bg-white text-emerald-900 text-sm font-semibold hover:bg-emerald-50 disabled:opacity-60 cursor-pointer inline-flex items-center gap-2"
                >
                  {loadingMore && (
                    <Loader2 className="h-4 w-4 animate-spin text-[#1b7a56]" />
                  )}
                  Muat lebih banyak
                </button>
              </div>
            )}
          </>
        )}

        <DataAttribution text={attribution} />
      </div>

      {active && (
        <MenuModal
          merchant={active}
          menu={menu}
          loading={menuLoading}
          error={menuError}
          onClose={closeMerchant}
        />
      )}
    </AppShell>
  );
}

function MerchantCard({
  merchant,
  onOpen,
}: {
  merchant: GrabMerchant;
  onOpen: () => void;
}) {
  const distanceLabel =
    merchant.distance_km !== null
      ? `${merchant.distance_km.toFixed(1)} km`
      : null;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="text-left bg-white rounded-2xl border border-emerald-100 p-4 shadow-xs hover:border-[#1b7a56] hover:shadow-sm transition-all cursor-pointer flex flex-col gap-3"
    >
      <div className="relative w-full h-36 rounded-xl overflow-hidden bg-emerald-50 border border-emerald-100">
        <PlaceImage
          src={merchant.photo_url}
          alt={merchant.name}
          className="w-full h-full object-cover"
        />
        {!merchant.photo_url && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Store className="h-12 w-12 text-emerald-200" />
          </div>
        )}
        {merchant.has_promo && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/95 text-white text-[10px] font-bold">
            <Tag className="h-3 w-3" /> Promo
          </span>
        )}
        {merchant.eta_display && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-semibold">
            <Clock className="h-3 w-3" /> {merchant.eta_display}
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-emerald-950 text-sm leading-snug line-clamp-2">
            {merchant.name}
          </h3>
          <span
            className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
              merchant.is_open_now
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {merchant.is_open_now ? "Buka" : "Tutup"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-800">
          {merchant.rating !== null && (
            <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
              <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
              {merchant.rating.toFixed(1)}
              {merchant.reviews_count !== null && (
                <span className="font-normal text-emerald-700/80">
                  ({merchant.reviews_count.toLocaleString("id-ID")})
                </span>
              )}
            </span>
          )}
          {distanceLabel && (
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="h-3 w-3" /> {distanceLabel}
            </span>
          )}
          {merchant.delivery_fee_display && (
            <span className="inline-flex items-center gap-0.5">
              <Bike className="h-3 w-3" /> {merchant.delivery_fee_display}
            </span>
          )}
        </div>

        {merchant.cuisine.length > 0 && (
          <p className="text-[11px] text-emerald-700/85 truncate">
            {merchant.cuisine.join(" · ")}
          </p>
        )}

        {merchant.dishes.length > 0 && (
          <div className="pt-1 space-y-1">
            {merchant.dishes.slice(0, 3).map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <span className="truncate text-emerald-900">{d.name}</span>
                <span className="shrink-0 font-semibold text-[#1b7a56]">
                  {d.discounted_price_display || d.price_display}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </button>
  );
}

function MenuModal({
  merchant,
  menu,
  loading,
  error,
  onClose,
}: {
  merchant: GrabMerchant;
  menu: GrabMenu | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}) {
  const [activeCategory, setActiveCategory] = useState(0);

  const categories = menu?.categories ?? [];
  const current = categories[activeCategory];
  const cover = menu?.photo_url || merchant.photo_url;
  const rating = menu?.rating ?? merchant.rating;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full sm:max-w-3xl max-h-[92vh] sm:max-h-[88vh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col"
      >
        <div className="relative shrink-0">
          <div className="relative h-32 sm:h-40 bg-emerald-950">
            <PlaceImage
              src={cover}
              alt={merchant.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
            {!cover && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Store className="h-14 w-14 text-white/25" />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="absolute top-3 right-3 p-2 rounded-full bg-black/55 hover:bg-black/75 text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-4 right-4 text-white">
            <h2 className="font-bold text-lg leading-snug drop-shadow-sm">
              {menu?.name || merchant.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/95 mt-1">
              {rating !== null && (
                <span className="inline-flex items-center gap-0.5 font-semibold">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {rating.toFixed(1)}
                </span>
              )}
              {merchant.eta_display && (
                <span className="inline-flex items-center gap-0.5">
                  <Clock className="h-3 w-3" /> {merchant.eta_display}
                </span>
              )}
              {merchant.delivery_fee_display && (
                <span className="inline-flex items-center gap-0.5">
                  <Bike className="h-3 w-3" /> {merchant.delivery_fee_display}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-2 text-emerald-800">
              <Loader2 className="h-6 w-6 animate-spin text-[#1b7a56]" />
              <p className="text-sm">Memuat menu...</p>
            </div>
          ) : error ? (
            <div className="p-6">
              <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            </div>
          ) : categories.length > 0 ? (
            <>
              <div className="sticky top-0 z-10 bg-white border-b border-emerald-100 px-3 py-2 overflow-x-auto">
                <div className="flex items-center gap-2 min-w-max">
                  {categories.map((c, idx) => (
                    <button
                      key={`${c.name}-${idx}`}
                      type="button"
                      onClick={() => setActiveCategory(idx)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        activeCategory === idx
                          ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                          : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                      }`}
                    >
                      {c.name} ({c.items.length})
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 space-y-3">
                {(current?.items ?? []).map((d) => (
                  <DishRow key={d.id} dish={d} />
                ))}
                {(current?.items.length ?? 0) === 0 && (
                  <p className="text-sm text-emerald-700 text-center py-8">
                    Kategori ini belum punya menu.
                  </p>
                )}
              </div>

              <div className="px-4 pb-4">
                <DataAttribution text={menu?.attribution ?? null} />
              </div>
            </>
          ) : (
            <div className="py-16 text-center space-y-2">
              <Utensils className="h-9 w-9 text-emerald-200 mx-auto" />
              <p className="text-sm text-emerald-800">
                Menu tidak tersedia untuk merchant ini.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DishRow({ dish }: { dish: GrabDish }) {
  const hasDiscount =
    dish.discounted_price_idr !== null &&
    dish.discounted_price_idr < dish.price_idr;

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-emerald-100 p-3 bg-white">
      {dish.photo_url && (
        <PlaceImage
          src={dish.photo_url}
          alt={dish.name}
          className="h-16 w-16 rounded-xl object-cover shrink-0 border border-emerald-100"
        />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-semibold text-emerald-950 text-sm leading-snug">
            {dish.name}
          </h4>
          <div className="shrink-0 text-right">
            {hasDiscount ? (
              <>
                <p className="font-bold text-[#1b7a56] text-sm">
                  {dish.discounted_price_display}
                </p>
                <p className="text-[10px] text-emerald-700/70 line-through">
                  {dish.price_display}
                </p>
              </>
            ) : (
              <p className="font-bold text-[#1b7a56] text-sm">
                {dish.price_display || formatRupiah(dish.price_idr)}
              </p>
            )}
          </div>
        </div>

        {dish.description && (
          <p className="text-[11px] text-emerald-800/80 leading-relaxed line-clamp-2">
            {dish.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {dish.promo && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
              <Flame className="h-3 w-3" /> {dish.promo}
            </span>
          )}
          {!dish.available && (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-semibold">
              Habis
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
