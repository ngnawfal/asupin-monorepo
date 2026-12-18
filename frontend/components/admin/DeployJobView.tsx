"use client";

import { useEffect, useRef } from "react";
import { Check, Loader2, Minus, X } from "lucide-react";
import type { DeployJob, DeployJobState, DeployJobTarget, DeployStepState } from "@/lib/types";
import { Pill, type PillTone } from "./ui";

export const JOB_ACTION_LABEL: Record<DeployJob["action"], string> = {
  deploy: "Update",
  rollback: "Kembalikan versi",
  branches: "Muat ulang branch",
};

export const JOB_TARGET_LABEL: Record<DeployJobTarget, string> = {
  fe: "Frontend",
  be: "Backend",
  both: "Frontend + Backend",
};

const JOB_STATE: Record<DeployJobState, { label: string; tone: PillTone }> = {
  queued: { label: "Menunggu", tone: "ink" },
  running: { label: "Berjalan", tone: "lime" },
  success: { label: "Berhasil", tone: "brand" },
  failed: { label: "Gagal", tone: "coral" },
};

export function isJobActive(job: DeployJob | null | undefined): boolean {
  return job?.state === "queued" || job?.state === "running";
}

export function jobTitle(job: DeployJob): string {
  if (job.action === "branches") return JOB_ACTION_LABEL.branches;
  const branches = [job.fe_branch, job.be_branch].filter(Boolean).join(" + ");
  return `${JOB_ACTION_LABEL[job.action]} ${JOB_TARGET_LABEL[job.target]}${job.action === "deploy" && branches ? ` · ${branches}` : ""}`;
}

export function JobStatePill({ state }: { state: DeployJobState }) {
  const s = JOB_STATE[state];
  return (
    <Pill tone={s.tone} className="gap-1.5">
      {state === "running" && (
        <Loader2 className="mr-1.5 inline-block h-3 w-3 animate-spin align-[-2px] motion-reduce:animate-none" aria-hidden="true" />
      )}
      {s.label}
    </Pill>
  );
}

const STEP_LABEL: Record<DeployStepState, string> = {
  pending: "belum mulai",
  running: "sedang berjalan",
  done: "selesai",
  failed: "gagal",
  skipped: "dilewati",
};

function StepIcon({ state }: { state: DeployStepState }) {
  const base = "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full";
  switch (state) {
    case "done":
      return (
        <span className={`${base} bg-brand text-white`}>
          <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        </span>
      );
    case "running":
      return (
        <span className={`${base} bg-lime text-forest`}>
          <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" strokeWidth={2.5} aria-hidden="true" />
        </span>
      );
    case "failed":
      return (
        <span className={`${base} bg-coral-soft text-coral ring-1 ring-coral/50`}>
          <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        </span>
      );
    case "skipped":
      return (
        <span className={`${base} bg-ink-100 text-ink-500`}>
          <Minus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        </span>
      );
    default:
      return <span className={`${base} bg-surface ring-2 ring-inset ring-ink-200`} aria-hidden="true" />;
  }
}

/** Vertical step list with a connector line. */
export function StepList({ steps }: { steps: DeployJob["steps"] }) {
  if (steps.length === 0) {
    return <p className="text-sm text-ink-600">Langkah muncul begitu proses dimulai.</p>;
  }
  return (
    <ol className="space-y-0">
      {steps.map((s, i) => (
        <li key={`${s.name}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
          {i < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={`absolute left-[13px] top-7 bottom-0 w-0.5 rounded-full ${s.state === "done" ? "bg-brand/40" : "bg-ink-100"}`}
            />
          )}
          <StepIcon state={s.state} />
          <span className="min-w-0 pt-1">
            <span
              className={`block text-sm ${
                s.state === "running" ? "font-semibold text-ink-950" : s.state === "pending" || s.state === "skipped" ? "text-ink-500" : "text-ink-900"
              }`}
            >
              {s.name}
            </span>
            <span className="sr-only">: {STEP_LABEL[s.state]}</span>
            {s.state === "failed" && <span className="block text-[12px] text-coral">Gagal di langkah ini</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Updater log on a dark forest panel. Normal font at 12 px with tabular numbers (no monospace).
 * Follows new lines while the reader is at the bottom; scrolling up pauses the follow.
 */
export function LogPanel({ lines, loading, emptyText }: { lines: string[]; loading: boolean; emptyText: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true);

  useEffect(() => {
    const box = boxRef.current;
    if (box && followRef.current) box.scrollTop = box.scrollHeight;
  }, [lines]);

  return (
    <div
      ref={boxRef}
      role="log"
      aria-live="off"
      aria-label="Catatan proses update"
      tabIndex={0}
      onScroll={(e) => {
        const el = e.currentTarget;
        followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
      }}
      className="h-[320px] overflow-y-auto rounded-2xl bg-forest px-4 py-3 text-[12px] leading-[1.7] text-white/85 outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
    >
      {loading && lines.length === 0 ? (
        <p className="text-white/70">Memuat catatan…</p>
      ) : lines.length === 0 ? (
        <p className="text-white/70">{emptyText}</p>
      ) : (
        <ol className="num">
          {lines.map((line, i) => (
            <li key={i} className="flex gap-3 break-words">
              <span className="w-8 shrink-0 select-none text-right text-white/40" aria-hidden="true">
                {i + 1}
              </span>
              <span className={`min-w-0 whitespace-pre-wrap ${/error|gagal|failed/i.test(line) ? "text-coral-soft" : ""}`}>{line}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
