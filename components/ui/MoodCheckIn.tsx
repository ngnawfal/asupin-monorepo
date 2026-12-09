"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Undo2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { MoodCheckin } from "@/lib/types";
import { MOOD_LABELS, MoodFace, type MoodLevel } from "@/components/ui/MoodFace";

const LEVELS: MoodLevel[] = [1, 2, 3, 4, 5];

const STRESS_LABELS: Record<number, string> = {
  1: "Tenang",
  2: "Ringan",
  3: "Sedang",
  4: "Tinggi",
  5: "Sangat stres",
};

const NOTE_MAX = 200;

type Phase = "loading" | "done-today" | "picking" | "saved";

interface MoodCheckInProps {
  onSaved?: () => void;
  className?: string;
}

function tailoredLine(level: MoodLevel): React.ReactNode {
  if (level <= 2) {
    return (
      <>
        Hari yang berat itu wajar, dan kamu tidak sendirian. Pelan-pelan saja.
        Kalau mau, coba{" "}
        <Link
          href="/tenang"
          className="font-semibold text-[#1b7a56] underline underline-offset-2 hover:text-[#146345] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] rounded-sm"
        >
          tarik napas sebentar di Tenang
        </Link>
        .
      </>
    );
  }
  if (level === 3) {
    return "Hari yang biasa saja pun tetap berarti. Jangan lupa makan teratur ya.";
  }
  return "Senang mendengarnya! Pertahankan ritme makan dan istirahat yang sedang kamu jalani.";
}

export function MoodCheckIn({ onSaved, className = "" }: MoodCheckInProps) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [mood, setMood] = useState<MoodLevel | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [saved, setSaved] = useState<MoodCheckin | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.getMoods(1);
        if (!cancelled) setPhase(res.checked_in_today ? "done-today" : "picking");
      } catch (err) {
        if (cancelled) return;
        // Gagal cek status: tetap tampilkan form agar pengguna bisa mencatat.
        setError(
          err instanceof ApiError ? err.message : "Gagal memuat status check-in."
        );
        setPhase("picking");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function resetForm() {
    setMood(null);
    setStress(null);
    setNote("");
    setSaved(null);
    setError(null);
  }

  async function handleSave() {
    if (mood === null || saving) return;
    setSaving(true);
    setError(null);
    try {
      const trimmed = note.trim();
      const res = await api.createMood({
        mood,
        ...(stress !== null ? { stress } : {}),
        ...(trimmed ? { note: trimmed } : {}),
      });
      setSaved(res);
      setPhase("saved");
      onSaved?.();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal menyimpan check-in."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleUndo() {
    if (!saved || undoing) return;
    setUndoing(true);
    setError(null);
    try {
      await api.deleteMood(saved.id);
      resetForm();
      setPhase("picking");
      onSaved?.();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal membatalkan check-in."
      );
    } finally {
      setUndoing(false);
    }
  }

  const cardClass = `bg-white rounded-2xl border border-emerald-100 shadow-xs p-5 ${className}`;

  if (phase === "loading") {
    return (
      <section
        className={cardClass}
        aria-busy="true"
        aria-label="Memuat check-in mood"
      >
        <div className="skeleton h-5 w-2/3" />
        <div className="mt-4 grid grid-cols-5 gap-2">
          {LEVELS.map((l) => (
            <div key={l} className="skeleton h-[74px]" />
          ))}
        </div>
      </section>
    );
  }

  if (phase === "done-today") {
    return (
      <section
        className={`${cardClass} anim-rise flex items-center gap-3`}
        aria-label="Check-in mood"
      >
        <span className="h-10 w-10 shrink-0 rounded-full bg-[#e6f5ee] text-[#1b7a56] flex items-center justify-center">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-emerald-950">
            Sudah check-in hari ini
          </p>
          <p className="text-xs text-emerald-700">
            Terima kasih sudah meluangkan waktu untuk dirimu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setPhase("picking");
          }}
          className="shrink-0 text-xs font-semibold text-[#1b7a56] underline underline-offset-2 hover:text-[#146345] cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
        >
          Catat lagi
        </button>
      </section>
    );
  }

  if (phase === "saved" && saved) {
    const level = saved.mood as MoodLevel;
    return (
      <section className={`${cardClass} anim-rise`} aria-label="Check-in mood">
        <div role="status" aria-live="polite" className="flex items-start gap-3">
          <span className="anim-pop shrink-0">
            <MoodFace level={level} size={48} selected decorative />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-emerald-950">
              Tercatat. Terima kasih sudah jujur pada dirimu.
            </p>
            <p className="mt-1 text-xs text-emerald-800 leading-relaxed">
              {tailoredLine(level)}
            </p>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-xs text-red-700">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={handleUndo}
          disabled={undoing}
          className="press mt-4 inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
        >
          {undoing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Batalkan
        </button>
      </section>
    );
  }

  return (
    <section className={cardClass} aria-labelledby="mood-checkin-title">
      <h3
        id="mood-checkin-title"
        className="text-base font-bold text-emerald-950"
      >
        Gimana perasaanmu hari ini?
      </h3>
      <p className="mt-0.5 text-xs text-emerald-700">
        Satu ketukan cukup. Catatan ini hanya untukmu.
      </p>

      <div
        role="group"
        aria-label="Pilih perasaanmu"
        className="mt-4 grid grid-cols-5 gap-1.5"
      >
        {LEVELS.map((l) => {
          const active = mood === l;
          return (
            <button
              key={l}
              type="button"
              aria-pressed={active}
              aria-label={MOOD_LABELS[l]}
              onClick={() => setMood(l)}
              className={`press flex flex-col items-center gap-1 rounded-xl border px-0.5 py-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] ${
                active
                  ? "border-[#1b7a56] bg-[#e6f5ee]"
                  : "border-transparent hover:bg-emerald-50"
              }`}
            >
              <span key={active ? "on" : "off"} className={active ? "anim-pop" : ""}>
                <MoodFace level={l} size={40} selected={active} decorative />
              </span>
              <span
                className={`text-[11px] leading-tight text-center ${
                  active ? "font-bold text-emerald-950" : "text-emerald-800"
                }`}
              >
                {MOOD_LABELS[l]}
              </span>
            </button>
          );
        })}
      </div>

      {mood !== null && (
        <div className="anim-rise mt-5 space-y-4">
          <div>
            <p
              id="stress-label"
              className="text-xs font-semibold text-emerald-900"
            >
              Seberapa stres hari ini?{" "}
              <span className="font-normal text-emerald-700">(opsional)</span>
            </p>
            <div
              role="group"
              aria-labelledby="stress-label"
              className="mt-2 flex flex-wrap gap-1.5"
            >
              {Object.entries(STRESS_LABELS).map(([k, label]) => {
                const value = Number(k);
                const active = stress === value;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStress(active ? null : value)}
                    className={`press rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] ${
                      active
                        ? "border-[#1b7a56] bg-[#1b7a56] text-white"
                        : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="mood-note"
              className="text-xs font-semibold text-emerald-900"
            >
              Catatan singkat{" "}
              <span className="font-normal text-emerald-700">(opsional)</span>
            </label>
            <textarea
              id="mood-note"
              value={note}
              maxLength={NOTE_MAX}
              rows={2}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ada yang mau kamu ceritakan?"
              className="mt-2 w-full resize-none rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-950 placeholder:text-emerald-700/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
            />
            <p
              className="mt-1 text-right text-[11px] text-emerald-700"
              aria-live="off"
            >
              {note.length}/{NOTE_MAX}
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="press inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1b7a56] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#146345] disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
          >
            {saving && (
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
            )}
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      )}

      {mood === null && error && (
        <p role="alert" className="mt-3 text-xs text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
