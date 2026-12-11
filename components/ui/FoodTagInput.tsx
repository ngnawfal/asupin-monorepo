"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";

export const MAX_AVOID_FOODS = 15;

const SUGGESTIONS = ["udang", "cumi", "santan", "jeroan", "terasi", "kambing"];

const CORAL_TEXT = "text-[color-mix(in_oklab,var(--coral),black_38%)]";

/** Same rules as the server: lowercase, letters/digits/spaces, 2–30 characters. */
export function normalizeFood(raw: string): string | null {
  const word = raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
  return word.length >= 2 && word.length <= 30 ? word : null;
}

/**
 * Free-text list of foods the user avoids ("udang", "santan"). Enter or comma adds a chip,
 * Backspace on an empty field removes the last one; quick suggestions add common ones.
 */
export function FoodTagInput({
  id,
  value,
  onChange,
  describedBy,
}: {
  id: string;
  value: string[];
  onChange: (next: string[]) => void;
  describedBy?: string;
}) {
  const [draft, setDraft] = useState("");
  const full = value.length >= MAX_AVOID_FOODS;

  const add = (raw: string) => {
    const words = raw.split(",").map(normalizeFood).filter((w): w is string => Boolean(w));
    const next = [...value];
    for (const w of words) {
      if (next.length >= MAX_AVOID_FOODS) break;
      if (!next.includes(w)) next.push(w);
    }
    if (next.length !== value.length) onChange(next);
    setDraft("");
  };

  const remove = (w: string) => onChange(value.filter((v) => v !== w));
  const suggestions = SUGGESTIONS.filter((s) => !value.includes(s));

  return (
    <div>
      <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-2xl bg-ink-50 px-2 py-2 ring-1 ring-transparent transition-[background-color,box-shadow] focus-within:bg-white focus-within:ring-2 focus-within:ring-brand">
        {value.map((w) => (
          <span key={w} className={`inline-flex h-8 items-center gap-1 rounded-full bg-coral-soft pl-3 pr-1 text-[13px] font-medium ${CORAL_TEXT}`}>
            {w}
            <button
              type="button"
              onClick={() => remove(w)}
              aria-label={`Hapus ${w}`}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          value={draft}
          disabled={full}
          aria-describedby={describedBy}
          onChange={(e) => {
            const v = e.target.value;
            if (v.includes(",")) add(v);
            else setDraft(v);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (draft.trim()) add(draft);
            } else if (e.key === "Backspace" && !draft && value.length) {
              remove(value[value.length - 1]);
            }
          }}
          onBlur={() => draft.trim() && add(draft)}
          placeholder={full ? "Sudah maksimal" : value.length ? "Tambah lagi…" : "Ketik makanan, tekan Enter"}
          className="h-8 min-w-[10rem] flex-1 bg-transparent px-2 text-base text-ink-950 placeholder:text-ink-500 focus:outline-none disabled:cursor-not-allowed sm:text-[15px]"
        />
      </div>
      {suggestions.length > 0 && !full && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Saran cepat">
          <span className="mr-0.5 text-[12px] text-ink-500">Saran:</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="press inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-surface px-3 text-[12px] font-medium text-ink-700 ring-1 ring-ink-200 transition-colors hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <Plus className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
