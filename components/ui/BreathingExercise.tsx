"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Pause, Play, RotateCcw, Square, X } from "lucide-react";

type Phase = "inhale" | "hold" | "exhale";
type Status = "idle" | "running" | "paused" | "done";

// 4-4-6 pattern: one cycle is 14 seconds.
const PHASES: ReadonlyArray<{ id: Phase; label: string; seconds: number }> = [
  { id: "inhale", label: "Tarik napas", seconds: 4 },
  { id: "hold", label: "Tahan", seconds: 4 },
  { id: "exhale", label: "Hembuskan", seconds: 6 },
];
const CYCLE_SECONDS = PHASES.reduce((sum, p) => sum + p.seconds, 0);

const RING_RADIUS = 46;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const MIN_SCALE = 0.6;
const MAX_SCALE = 1;

function getPhaseAt(elapsedSec: number) {
  const pos = elapsedSec % CYCLE_SECONDS;
  let start = 0;
  for (const phase of PHASES) {
    if (pos < start + phase.seconds) {
      return { phase, inPhase: pos - start };
    }
    start += phase.seconds;
  }
  return { phase: PHASES[0], inPhase: 0 };
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  );
}

export function BreathingExercise({
  onClose,
  autoStart = false,
  durationSec = 60,
}: {
  onClose?: () => void;
  autoStart?: boolean;
  durationSec?: number;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [status, setStatus] = useState<Status>(autoStart ? "running" : "idle");
  const [elapsed, setElapsed] = useState(0);
  // Milliseconds already spent before the current running segment (survives pause).
  const spentMsRef = useRef(0);

  useEffect(() => {
    if (status !== "running") return;
    const base = spentMsRef.current;
    const startedAt = performance.now();
    const id = window.setInterval(() => {
      const ms = base + (performance.now() - startedAt);
      spentMsRef.current = ms;
      if (ms >= durationSec * 1000) {
        setElapsed(durationSec);
        setStatus("done");
        return;
      }
      // Same value bails out, so this re-renders only once per second.
      setElapsed(Math.floor(ms / 1000));
    }, 200);
    return () => window.clearInterval(id);
  }, [status, durationSec]);

  function start() {
    spentMsRef.current = 0;
    setElapsed(0);
    setStatus("running");
  }

  function stop() {
    spentMsRef.current = 0;
    setElapsed(0);
    setStatus("idle");
  }

  const { phase, inPhase } = getPhaseAt(elapsed);
  const active = status === "running";
  const countdown = phase.seconds - inPhase;

  // The circle rests small, grows on inhale, stays big on hold, shrinks on exhale.
  const scale = active
    ? phase.id === "exhale"
      ? MIN_SCALE
      : MAX_SCALE
    : status === "paused"
      ? (MIN_SCALE + MAX_SCALE) / 2
      : MIN_SCALE;
  const scaleDurationMs = active
    ? phase.id === "inhale"
      ? 4000
      : phase.id === "exhale"
        ? 6000
        : 0
    : 600;

  const centerWord =
    status === "idle"
      ? "Siap?"
      : status === "paused"
        ? "Jeda"
        : status === "done"
          ? "Selesai"
          : phase.label;

  const totalProgress = Math.min(1, elapsed / durationSec);
  const phaseFill = (inPhase + 1) / phase.seconds;
  const remainingTotal = Math.max(0, durationSec - elapsed);

  return (
    <div className="relative bg-white rounded-2xl border border-emerald-100 shadow-xs p-5 sm:p-6 flex flex-col items-center text-center">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup latihan napas"
          className="absolute top-3 right-3 p-2 rounded-lg text-emerald-800 hover:bg-emerald-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
        >
          <X className="h-5 w-5" />
        </button>
      )}

      <h2 className="text-base font-bold text-emerald-950">
        Napas 4-4-6, {durationSec} detik
      </h2>
      <p className="text-xs text-emerald-800/75 mt-0.5 max-w-xs">
        Tarik napas 4 detik, tahan 4 detik, hembuskan pelan 6 detik.
      </p>

      {reducedMotion ? (
        <div className="w-full max-w-xs mt-6">
          <div className="rounded-2xl bg-[#e6f5ee] border border-emerald-200 px-4 py-6">
            <p
              aria-live="polite"
              className="text-2xl font-bold text-emerald-950"
            >
              {centerWord}
            </p>
            {(active || status === "paused") && (
              <p aria-hidden="true" className="mt-1 text-4xl font-bold tabular-nums text-[#1b7a56]">
                {countdown}
              </p>
            )}
            <div
              className="mt-4 h-3 rounded-full bg-white border border-emerald-200 overflow-hidden"
              role="progressbar"
              aria-label="Kemajuan fase napas"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={
                active || status === "paused" ? Math.round(phaseFill * 100) : 0
              }
            >
              <div
                className="h-full bg-[#1b7a56]"
                style={{
                  width: `${
                    active || status === "paused" ? phaseFill * 100 : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="relative mt-6 h-64 w-64 max-w-full aspect-square">
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="none"
              stroke="#d1ebdd"
              strokeWidth="2.5"
            />
            <circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="none"
              stroke="#1b7a56"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - totalProgress)}
              style={{ transition: "stroke-dashoffset 1s linear" }}
            />
          </svg>
          <div
            aria-hidden="true"
            className="absolute inset-6 rounded-full bg-emerald-100/70"
            style={{
              transform: `scale(${scale})`,
              transitionProperty: "transform",
              transitionDuration: `${scaleDurationMs}ms`,
              transitionTimingFunction: "ease-in-out",
              willChange: "transform",
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-10 rounded-full bg-[#e6f5ee] border-2 border-emerald-300 shadow-inner"
            style={{
              transform: `scale(${scale})`,
              transitionProperty: "transform",
              transitionDuration: `${scaleDurationMs}ms`,
              transitionTimingFunction: "ease-in-out",
              willChange: "transform",
            }}
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p
              aria-live="polite"
              className="text-xl font-bold text-emerald-950"
            >
              {centerWord}
            </p>
            {(active || status === "paused") && (
              <p
                aria-hidden="true"
                className="text-3xl font-bold tabular-nums text-[#1b7a56] leading-tight"
              >
                {countdown}
              </p>
            )}
          </div>
        </div>
      )}

      {status === "done" ? (
        <div role="status" className="mt-5">
          <p className="text-sm font-semibold text-emerald-950">
            Selesai. Rasakan napasmu sebentar.
          </p>
        </div>
      ) : (
        <p className="mt-4 text-xs text-emerald-800/75 tabular-nums">
          {status === "idle"
            ? `Total ${durationSec} detik`
            : `Sisa ${remainingTotal} detik`}
        </p>
      )}

      {reducedMotion && status !== "idle" && (
        <div
          className="w-full max-w-xs mt-2 h-1.5 rounded-full bg-emerald-100 overflow-hidden"
          role="progressbar"
          aria-label="Kemajuan total latihan"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(totalProgress * 100)}
        >
          <div
            className="h-full bg-emerald-700"
            style={{ width: `${totalProgress * 100}%` }}
          />
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {status === "idle" && (
          <button
            type="button"
            onClick={start}
            className="press anim-glow inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
          >
            <Play className="h-4 w-4" />
            Mulai
          </button>
        )}
        {status === "running" && (
          <button
            type="button"
            onClick={() => setStatus("paused")}
            className="press inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
          >
            <Pause className="h-4 w-4" />
            Jeda
          </button>
        )}
        {status === "paused" && (
          <button
            type="button"
            onClick={() => setStatus("running")}
            className="press inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
          >
            <Play className="h-4 w-4" />
            Lanjut
          </button>
        )}
        {(status === "running" || status === "paused") && (
          <button
            type="button"
            onClick={stop}
            className="press inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-900 text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
          >
            <Square className="h-4 w-4" />
            Berhenti
          </button>
        )}
        {status === "done" && (
          <button
            type="button"
            onClick={start}
            className="press inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2"
          >
            <RotateCcw className="h-4 w-4" />
            Ulangi
          </button>
        )}
      </div>
    </div>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

/** Dialog overlay around BreathingExercise: Escape, backdrop and close button all close it. */
export function BreathingModal({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    // Start on the close button so Escape/Enter work right away without hiding the exercise.
    dialog?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (!dialog.contains(current)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && current === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && current === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-emerald-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Latihan napas 1 menit"
        className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl"
      >
        <BreathingExercise autoStart onClose={onClose} />
      </div>
    </div>,
    document.body
  );
}
