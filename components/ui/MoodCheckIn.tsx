"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Undo2 } from "lucide-react";
import { buttonClass, Card, CardHeader } from "@/components/ds";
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
          href="/kondisi?tab=napas"
          className="font-medium text-brand underline underline-offset-2 hover:text-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm"
        >
          tarik napas sebentar di Kondisi &amp; Napas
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

  const FOCUS =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

  if (phase === "loading") {
    return (
      <Card className={className} aria-busy="true" aria-label="Memuat check-in mood">
        <div className="skeleton h-5 w-2/3" />
        <div className="mt-5 grid grid-cols-5 gap-2">
          {LEVELS.map((l) => (
            <div key={l} className="flex flex-col items-center gap-2">
              <div className="skeleton h-12 w-12 !rounded-full" />
              <div className="skeleton h-2.5 w-10" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (phase === "done-today") {
    return (
      <Card className={`anim-rise ${className}`} aria-label="Check-in mood">
        <CardHeader eyebrow="Mood hari ini" title="Sudah check-in hari ini" />
        <div className="-mt-1 flex items-start gap-3 rounded-2xl bg-teal-soft/60 p-3.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-deep" aria-hidden="true" />
          <p className="text-[13px] leading-relaxed text-ink-700">
            Terima kasih sudah meluangkan waktu untuk dirimu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setPhase("picking");
          }}
          className={buttonClass("secondary", "sm", "mt-4")}
        >
          Catat lagi
        </button>
      </Card>
    );
  }

  if (phase === "saved" && saved) {
    const level = saved.mood as MoodLevel;
    return (
      <Card className={`anim-rise ${className}`} aria-label="Check-in mood">
        <CardHeader eyebrow="Mood hari ini" title={MOOD_LABELS[level]} />
        <div role="status" aria-live="polite" className="-mt-1 flex items-start gap-3.5">
          <span className="anim-pop shrink-0 rounded-full ring-2 ring-teal ring-offset-2">
            <MoodFace level={level} size={52} selected decorative />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-950">
              Tercatat. Terima kasih sudah jujur pada dirimu.
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-600">
              {tailoredLine(level)}
            </p>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-2xl bg-coral-soft px-3.5 py-2.5 text-[13px] text-ink-900">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={handleUndo}
          disabled={undoing}
          className={buttonClass("secondary", "sm", "mt-4")}
        >
          {undoing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Batalkan
        </button>
      </Card>
    );
  }

  return (
    <Card className={className} aria-labelledby="mood-checkin-title">
      <CardHeader
        eyebrow="Mood hari ini"
        title={<span id="mood-checkin-title">Gimana perasaanmu hari ini?</span>}
        description="Satu ketukan cukup. Catatan ini hanya untukmu."
      />

      <div role="group" aria-label="Pilih perasaanmu" className="grid grid-cols-5 gap-1">
        {LEVELS.map((l) => {
          const active = mood === l;
          return (
            <button
              key={l}
              type="button"
              aria-pressed={active}
              aria-label={MOOD_LABELS[l]}
              onClick={() => setMood(l)}
              className={`group flex min-w-0 flex-col items-center gap-2 rounded-2xl py-1.5 cursor-pointer ${FOCUS}`}
            >
              <span
                key={active ? "on" : "off"}
                className={`press rounded-full transition-[box-shadow,transform] ${
                  active
                    ? "anim-pop ring-2 ring-teal ring-offset-2"
                    : "group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-y-0"
                }`}
              >
                <MoodFace level={l} size={48} selected={active} decorative />
              </span>
              <span
                className={`text-center text-[11px] leading-tight ${
                  active ? "font-semibold text-ink-950" : "text-ink-600"
                }`}
              >
                {MOOD_LABELS[l]}
              </span>
            </button>
          );
        })}
      </div>

      {mood !== null && (
        <div className="anim-rise mt-5 space-y-4 border-t border-ink-100 pt-5">
          <div>
            <p id="stress-label" className="text-[12px] font-medium text-ink-600">
              Seberapa stres hari ini? <span className="font-normal text-ink-500">(opsional)</span>
            </p>
            <div role="group" aria-labelledby="stress-label" className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(STRESS_LABELS).map(([k, label]) => {
                const value = Number(k);
                const active = stress === value;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStress(active ? null : value)}
                    className={`press min-h-10 rounded-full px-3.5 text-[12px] font-medium cursor-pointer transition-colors ${FOCUS} ${
                      active
                        ? "bg-teal-deep text-white"
                        : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="mood-note" className="text-[12px] font-medium text-ink-600">
              Catatan singkat <span className="font-normal text-ink-500">(opsional)</span>
            </label>
            <textarea
              id="mood-note"
              value={note}
              maxLength={NOTE_MAX}
              rows={2}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ada yang mau kamu ceritakan?"
              className="mt-2 w-full resize-none rounded-2xl bg-ink-50 px-4 py-3 text-sm text-ink-950 ring-1 ring-transparent transition-shadow placeholder:text-ink-500 hover:ring-ink-200 focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            />
            <p className="num mt-1 text-right text-[11px] text-ink-500" aria-live="off">
              {note.length}/{NOTE_MAX}
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-2xl bg-coral-soft px-3.5 py-2.5 text-[13px] text-ink-900">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={buttonClass("primary", "md", "w-full")}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {saving ? "Menyimpan..." : "Simpan check-in"}
          </button>
        </div>
      )}

      {mood === null && error && (
        <p role="alert" className="mt-3 rounded-2xl bg-coral-soft px-3.5 py-2.5 text-[13px] text-ink-900">
          {error}
        </p>
      )}
    </Card>
  );
}
