"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Undo2 } from "lucide-react";
import { Eyebrow } from "@/components/ds";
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
          className="font-medium text-brand underline underline-offset-2 hover:text-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm"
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

  const cardClass = `rounded-2xl border border-ink-100 bg-surface p-5 ${className}`;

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
      <section className={`${cardClass} anim-rise`} aria-label="Check-in mood">
        <Eyebrow>Mood hari ini</Eyebrow>
        <div className="mt-2 flex items-start gap-2.5">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-telang"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink-950">
              Sudah check-in hari ini
            </p>
            <p className="mt-0.5 text-[13px] text-ink-500">
              Terima kasih sudah meluangkan waktu untuk dirimu.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setPhase("picking");
          }}
          className="mt-3 text-[13px] font-medium text-telang underline underline-offset-2 hover:text-ink-950 cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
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
        <Eyebrow>Mood hari ini</Eyebrow>
        <div role="status" aria-live="polite" className="mt-3 flex items-start gap-3">
          <span className="anim-pop shrink-0">
            <MoodFace level={level} size={48} selected decorative />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink-950">
              Tercatat. Terima kasih sudah jujur pada dirimu.
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-700">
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
          className="press mt-4 inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-surface px-3 py-2 text-xs font-medium text-ink-800 hover:bg-ink-50 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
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
      <Eyebrow>Mood hari ini</Eyebrow>
      <h2
        id="mood-checkin-title"
        className="mt-1.5 text-base font-medium tracking-[-0.01em] text-ink-950"
      >
        Gimana perasaanmu hari ini?
      </h2>
      <p className="mt-1 text-[13px] text-ink-500">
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
              className={`press flex min-w-0 flex-col items-center gap-1 rounded-xl border px-0.5 py-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                active
                  ? "border-telang bg-telang-soft"
                  : "border-transparent hover:bg-ink-50"
              }`}
            >
              <span key={active ? "on" : "off"} className={active ? "anim-pop" : ""}>
                <MoodFace level={l} size={40} selected={active} decorative />
              </span>
              <span
                className={`text-[11px] leading-tight text-center ${
                  active ? "font-medium text-ink-950" : "text-ink-700"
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
              className="text-[13px] font-medium text-ink-900"
            >
              Seberapa stres hari ini?{" "}
              <span className="font-normal text-ink-500">(opsional)</span>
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
                    className={`press rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                      active
                        ? "border-telang bg-telang text-white"
                        : "border-ink-200 bg-surface text-ink-800 hover:bg-ink-50"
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
              className="text-[13px] font-medium text-ink-900"
            >
              Catatan singkat{" "}
              <span className="font-normal text-ink-500">(opsional)</span>
            </label>
            <textarea
              id="mood-note"
              value={note}
              maxLength={NOTE_MAX}
              rows={2}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ada yang mau kamu ceritakan?"
              className="mt-2 w-full resize-none rounded-xl border border-ink-200 bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            />
            <p
              className="num mt-1 text-right font-mono text-[11px] text-ink-500"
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
            className="press inline-flex w-full items-center justify-center gap-2 rounded-xl bg-telang px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-ink-900 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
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
