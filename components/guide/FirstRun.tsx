"use client";

import { useEffect } from "react";
import { Check, Compass, PartyPopper, X } from "lucide-react";
import { Button, ButtonLink, Card, Eyebrow, IconButton, ProgressBar } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import type { DashboardSummary } from "@/lib/types";
import { revealTarget } from "./dom";
import {
  PICK_TRIED_KEY,
  checklistHiddenKey,
  checklistMealDoneKey,
  checklistMoodDoneKey,
  useStoredFlag,
  writeFlag,
} from "./storage";
import { startTour } from "./Tour";

export { FirstRunTour, startTour } from "./Tour";
export { markPickTried } from "./storage";

interface ChecklistStep {
  title: string;
  why: string;
  done: boolean;
  action: { label: string; href: string } | { label: string; reveal: string };
}

/**
 * "Mulai di sini": temporary first-run checklist with real progress.
 * Can be dismissed at any time (and stays hidden permanently once dismissed),
 * and remembers completed steps across days so progress never resets each morning.
 */
export function StartChecklist({
  summary,
  moodCheckedIn,
  className = "",
}: {
  summary: DashboardSummary | null;
  moodCheckedIn: boolean;
  className?: string;
}) {
  const { user } = useApp();
  const hiddenKey = checklistHiddenKey(user?.id);
  const mealDoneKey = checklistMealDoneKey(user?.id);
  const moodDoneKey = checklistMoodDoneKey(user?.id);
  const hidden = useStoredFlag(hiddenKey);
  const pickTried = useStoredFlag(PICK_TRIED_KEY) === true;
  const mealEverDone = useStoredFlag(mealDoneKey) === true;
  const moodEverDone = useStoredFlag(moodDoneKey) === true;

  const hasMealToday = (summary?.consumed.entries ?? 0) > 0;

  useEffect(() => {
    if (hasMealToday && !mealEverDone) writeFlag(mealDoneKey);
  }, [hasMealToday, mealEverDone, mealDoneKey]);

  useEffect(() => {
    if (moodCheckedIn && !moodEverDone) writeFlag(moodDoneKey);
  }, [moodCheckedIn, moodEverDone, moodDoneKey]);

  // Wait for hydration (`null`) so we never flash, and respect dismissal at any progress level.
  if (hidden !== false) return null;

  const steps: ChecklistStep[] = [
    {
      title: "Lengkapi profil gizi",
      why: "Supaya target kalori dan budget pas untukmu.",
      done: summary !== null,
      action: { label: "Isi profil", href: "/onboarding" },
    },
    {
      title: "Coba Pilihkan aku",
      why: "Satu ketuk, satu menu yang pas dan aman.",
      done: pickTried,
      action: { label: "Coba", reveal: "pick" },
    },
    {
      title: "Catat makan pertama",
      why: "Asupin belajar dari apa yang kamu makan.",
      done: hasMealToday || mealEverDone,
      action: { label: "Catat", href: "/tracker" },
    },
    {
      title: "Check-in mood",
      why: "Satu ketuk, dipakai di laporan mingguan.",
      done: moodCheckedIn || moodEverDone,
      action: { label: "Check-in", reveal: "mood" },
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const nextIndex = steps.findIndex((s) => !s.done);

  if (doneCount === steps.length) {
    return (
      <Card tight className={`flex items-center gap-4 ${className}`} aria-label="Mulai di sini">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime text-forest">
          <PartyPopper size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold tracking-[-0.01em] text-ink-950">Semua langkah awal selesai</p>
          <p className="text-[13px] text-ink-500">Asupin sudah siap menemanimu setiap hari.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => writeFlag(hiddenKey)}>
          Sembunyikan
        </Button>
      </Card>
    );
  }

  return (
    <Card className={className} aria-labelledby="start-checklist-title">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow className="mb-1">Panduan awal</Eyebrow>
          <h2 id="start-checklist-title" className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
            Mulai di sini
          </h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">
            Empat langkah singkat untuk pengguna baru. Bisa ditutup kapan saja.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="sm" onClick={startTour} title="Tur singkat tentang halaman ini">
            <Compass size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Lihat tur</span>
          </Button>
          <IconButton
            label="Tutup panduan"
            onClick={() => writeFlag(hiddenKey)}
          >
            <X size={16} aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      <ProgressBar
        value={doneCount}
        max={steps.length}
        tone="lime"
        label="Langkah awal"
        valueLabel={`${doneCount}/${steps.length} selesai`}
      />

      <ol className="mt-4 grid gap-2 lg:grid-cols-2">
        {steps.map(({ action, ...step }, i) => (
          <li key={step.title} className="flex items-center gap-3 rounded-2xl bg-canvas px-3 py-3">
            <span
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                step.done
                  ? "bg-brand text-white"
                  : `bg-surface ring-2 ring-inset ${i === nextIndex ? "ring-brand" : "ring-ink-200"}`
              }`}
            >
              {step.done ? (
                <Check size={16} strokeWidth={2.75} aria-hidden="true" />
              ) : (
                <span className="num text-[12px] font-medium text-ink-500" aria-hidden="true">
                  {i + 1}
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold ${step.done ? "text-ink-600" : "text-ink-950"}`}>
                {step.title}
                <span className="sr-only">{step.done ? " (selesai)" : " (belum)"}</span>
              </p>
              <p className="text-[13px] leading-snug text-ink-500">{step.why}</p>
            </div>
            {step.done ? (
              <span className="shrink-0 px-2 text-[12px] font-medium text-brand" aria-hidden="true">
                Selesai
              </span>
            ) : "href" in action ? (
              <ButtonLink
                href={action.href}
                variant={i === nextIndex ? "primary" : "secondary"}
                size="sm"
                className="shrink-0"
              >
                {action.label}
              </ButtonLink>
            ) : (
              <Button
                variant={i === nextIndex ? "primary" : "secondary"}
                size="sm"
                className="shrink-0"
                onClick={() => revealTarget(action.reveal)}
              >
                {action.label}
              </Button>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
