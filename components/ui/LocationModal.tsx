"use client";

import React, { useEffect, useState } from "react";
import { FlaskConical, Loader2, MapPin, Navigation, Search, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { Button, Eyebrow } from "@/components/ds";

interface NominatimItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

const MODE_CHIP: Record<"demo" | "gps" | "custom", { label: string; className: string }> = {
  gps: { label: "GPS", className: "bg-brand-soft text-brand-deep" },
  custom: { label: "Alamat", className: "bg-mint text-forest" },
  demo: { label: "Demo", className: "bg-lime-soft text-forest ring-1 ring-lime-deep/40" },
};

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
    useDemoLocation: applyDemoLocation,
  } = useApp();

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<NominatimItem[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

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

  const chip = MODE_CHIP[location.mode];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-ink-950/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-modal-title"
        className="anim-rise relative max-h-[calc(100dvh-24px)] w-full max-w-md overflow-y-auto rounded-3xl bg-surface p-5 shadow-float sm:p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Eyebrow className="mb-1">Lokasi</Eyebrow>
            <h2
              id="location-modal-title"
              className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950"
            >
              Atur lokasi pencarian
            </h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">
              Asupin mencari warung dan menu di sekitar titik ini.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup"
            className={`press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 cursor-pointer ${FOCUS}`}
          >
            <X aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
        </div>

        {/* Current location */}
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-canvas p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-brand ring-1 ring-ink-100">
            <MapPin aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-ink-500">Sekarang</p>
            <p className="truncate text-sm font-semibold text-ink-950" title={location.label}>
              {location.label}
            </p>
            <p className="num text-[12px] text-ink-500">
              {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${chip.className}`}
          >
            {chip.label}
          </span>
        </div>

        {/* Option 1: GPS */}
        <div className="mt-5">
          <Button
            variant="primary"
            size="lg"
            disabled={locating}
            onClick={() => {
              requestGpsLocation();
              onClose();
            }}
            className="w-full"
          >
            {locating ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Navigation aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            )}
            {locating ? "Mencari lokasimu…" : "Pakai GPS sekarang"}
          </Button>
          <p className="mt-2 text-center text-[13px] text-ink-500">
            Paling akurat di HP. Browser akan minta izin lokasi.
          </p>
        </div>

        <div className="my-5 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-ink-100" />
          <span className="text-[12px] font-medium text-ink-500">atau</span>
          <span className="h-px flex-1 bg-ink-100" />
        </div>

        {/* Option 2: manual address */}
        <form onSubmit={handleSearch}>
          <label
            htmlFor="location-search"
            className="mb-2 block text-[12px] font-medium text-ink-600"
          >
            Cari alamat, kampus, atau daerah
          </label>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                strokeWidth={1.75}
              />
              <input
                id="location-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Misal: UNDIP Tembalang, Alun-alun Kudus"
                className="h-11 w-full rounded-full bg-surface pl-10 pr-4 text-sm text-ink-950 ring-1 ring-ink-200 outline-none placeholder:text-ink-500 focus:ring-2 focus:ring-brand"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              disabled={searching || query.trim().length < 2}
              className="shrink-0"
            >
              {searching && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
              Cari
            </Button>
          </div>
        </form>

        {searchError && (
          <p
            role="status"
            className="mt-3 rounded-2xl bg-coral-soft px-3.5 py-2.5 text-[13px] text-ink-950"
          >
            {searchError}
          </p>
        )}

        {results.length > 0 && (
          <ul className="mt-3 max-h-52 divide-y divide-ink-100 overflow-y-auto rounded-2xl ring-1 ring-ink-100">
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
                    className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-ink-50 cursor-pointer focus-visible:bg-ink-50 ${FOCUS} focus-visible:ring-inset focus-visible:ring-offset-0`}
                  >
                    <MapPin
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                      strokeWidth={1.75}
                    />
                    <span className="line-clamp-2 text-[13px] text-ink-950">
                      {item.display_name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-2 text-[13px] text-ink-500">
          GPS laptop atau Wi-Fi sering meleset. Kalau begitu, cari alamatmu di sini.
        </p>

        {/* Option 3: demo area */}
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-lime-soft p-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-forest">
            <FlaskConical aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-950">Area demo</p>
            <p className="text-[13px] leading-snug text-ink-600">
              Titik contoh di Semarang, untuk mencoba Asupin tanpa membagikan lokasimu.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              applyDemoLocation();
              onClose();
            }}
            className="shrink-0"
          >
            Pakai demo
          </Button>
        </div>
      </div>
    </div>
  );
}
