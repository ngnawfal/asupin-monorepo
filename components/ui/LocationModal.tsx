"use client";

import React, { useState } from "react";
import { Loader2, MapPin, Navigation, Search, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

interface NominatimItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export function LocationModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    location,
    locating,
    requestGpsLocation,
    setCustomLocation,
    useDemoLocation,
  } = useApp();

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<NominatimItem[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    setSearching(true);
    setSearchError(null);
    setResults([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=5&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("Gagal mencari lokasi");
      const data = (await res.json()) as NominatimItem[];
      setResults(data);
      if (data.length === 0) {
        setSearchError("Lokasi tidak ditemukan. Coba tambah nama kota/kecamatan.");
      }
    } catch {
      setSearchError("Gagal menghubungi layanan pencarian alamat.");
    } finally {
      setSearching(false);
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
            <h3 className="font-bold text-emerald-950 text-base">
              Atur Lokasi Pencarian
            </h3>
            <p className="text-xs text-emerald-700/80">
              Sekarang: {location.label} ({location.lat.toFixed(4)},{" "}
              {location.lng.toFixed(4)})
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

        <div className="p-5 space-y-4">
          <button
            type="button"
            disabled={locating}
            onClick={() => {
              requestGpsLocation();
              onClose();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Navigation className="h-4 w-4" />
            )}
            Perbarui GPS Sekarang
          </button>

          <form onSubmit={handleSearch} className="space-y-2">
            <label className="block text-xs font-semibold text-emerald-900">
              Atau cari alamat / kampus / daerah manual
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Misal: Alun-alun Kudus, UNDIP Tembalang, UGM..."
                className="flex-1 rounded-xl border border-emerald-200 px-3.5 py-2 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
              />
              <button
                type="submit"
                disabled={searching || query.trim().length < 2}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Cari
              </button>
            </div>
          </form>

          {searchError && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {searchError}
            </p>
          )}

          {results.length > 0 && (
            <ul className="divide-y divide-emerald-100 rounded-xl border border-emerald-100 max-h-52 overflow-y-auto">
              {results.map((item) => {
                const shortLabel = item.display_name
                  .split(",")
                  .slice(0, 2)
                  .join(", ")
                  .trim();
                return (
                  <li key={item.place_id}>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomLocation(
                          Number(item.lat),
                          Number(item.lon),
                          shortLabel || item.display_name
                        );
                        onClose();
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 flex items-start gap-2 cursor-pointer"
                    >
                      <MapPin className="h-4 w-4 text-[#1b7a56] shrink-0 mt-0.5" />
                      <span className="text-xs text-emerald-950 line-clamp-2">
                        {item.display_name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="pt-2 border-t border-emerald-100 flex items-center justify-between">
            <span className="text-[11px] text-emerald-700/80">
              GPS laptop/Wi-Fi meleset? Pakai cari alamat manual.
            </span>
            <button
              type="button"
              onClick={() => {
                useDemoLocation();
                onClose();
              }}
              className="text-xs font-semibold text-emerald-700 hover:text-[#1b7a56] underline underline-offset-2 shrink-0 cursor-pointer"
            >
              Area Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
