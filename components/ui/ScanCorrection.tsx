"use client";

import { AlertCircle, Loader2, Search, ShieldAlert } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { api } from "@/lib/api";
import { foodName } from "@/lib/format";
import type { AiFoodChoice } from "@/lib/types";

const CORAL_TEXT = "text-[color-mix(in_oklab,var(--coral),black_38%)]";

function Choice({ choice, onPick }: { choice: AiFoodChoice; onPick: (c: AiFoodChoice) => void }) {
  const blocked = choice.medical_safe === false;
  return (
    <button
      type="button"
      onClick={() => onPick(choice)}
      className="press inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-surface px-3.5 py-1.5 text-left text-[13px] font-medium text-ink-800 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      {blocked && <ShieldAlert className={`h-3.5 w-3.5 shrink-0 ${CORAL_TEXT}`} strokeWidth={2} aria-label="Tidak cocok untukmu" />}
      <span>{foodName(choice.name)}</span>
      {typeof choice.confidence === "number" && (
        <span className="num text-[11px] font-normal text-ink-500">{Math.round(choice.confidence * 100)}%</span>
      )}
    </button>
  );
}

/**
 * "Bukan ini?" under a scanned item: the model's other guesses as one-tap chips plus a search box
 * over the whole food table, so a wrong detection is fixed in two taps instead of deleted.
 */
export function ScanCorrection({ alternatives, onPick }: { alternatives: AiFoodChoice[]; onPick: (choice: AiFoodChoice) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<AiFoodChoice[] | null>(null);
  const [searching, setSearching] = useState(false);
  const inputId = useId();
  const text = query.trim();

  useEffect(() => {
    if (!open || text.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      setSearching(true);
      api
        .searchFoods(text)
        .then((res) => live && setHits(res.items))
        .catch(() => live && setHits([]))
        .finally(() => live && setSearching(false));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, text]);

  const pick = (choice: AiFoodChoice) => {
    setOpen(false);
    setQuery("");
    setHits(null);
    onPick(choice);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="inline-flex h-8 cursor-pointer items-center rounded-full px-3 text-[13px] font-semibold text-brand transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        Bukan ini?
      </button>
    );
  }

  const showHits = text.length >= 2 && hits;

  return (
    <div className="mt-1 space-y-3 rounded-2xl bg-surface p-3 ring-1 ring-ink-100">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-medium text-ink-600">Pilih yang benar</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-expanded
          className="h-8 cursor-pointer rounded-full px-3 text-[13px] font-medium text-ink-600 transition-colors hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Tutup
        </button>
      </div>

      {alternatives.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Tebakan lain model">
          {alternatives.map((a) => (
            <Choice key={a.item_id} choice={a} onPick={pick} />
          ))}
        </div>
      )}

      <div>
        <label htmlFor={inputId} className="mb-1.5 block text-[12px] font-medium text-ink-600">
          Atau cari makanan lain
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden="true" />
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Misal: soto, nasi uduk, bakwan"
            autoComplete="off"
            className="h-11 w-full rounded-full bg-ink-50 pl-10 pr-10 text-base text-ink-950 ring-1 ring-transparent placeholder:text-ink-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand sm:text-[15px]"
          />
          {searching && (
            <Loader2
              className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-ink-500 motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
        </div>
        <div className="mt-2.5" aria-live="polite">
          {showHits && hits.length === 0 && (
            <p className="flex items-start gap-1.5 text-[13px] text-ink-600">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
              Tidak ada yang cocok. Coba kata lain, atau pakai fitur Catat otomatis dari teks di halaman Catatan Makan.
            </p>
          )}
          {showHits && hits.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {hits.map((h) => (
                <Choice key={h.item_id} choice={h} onPick={pick} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
