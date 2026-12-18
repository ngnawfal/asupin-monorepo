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

const RING_RADIUS = 47;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const MIN_SCALE = 0.6;
const MAX_SCALE = 1;

/** Glass rings from the outside in; outer rings trail the core a little so the breath feels soft. */
const RINGS: ReadonlyArray<{ inset: string; className: string; style?: React.CSSProperties; lagMs: number }> = [
  { inset: "inset-[7%]", className: "border border-white/10 bg-white/[0.04]", lagMs: 240 },
  { inset: "inset-[16%]", className: "border border-white/15 bg-white/[0.06]", lagMs: 120 },
  {
    inset: "inset-[25%]",
    className:
      "border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_20px_60px_-20px_rgba(212,243,106,0.45)] backdrop-blur-md",
    style: {
      background:
        "radial-gradient(circle at 35% 28%, rgba(212,243,106,0.42), rgba(42,157,146,0.22) 55%, rgba(255,255,255,0.06) 100%)",
    },
    lagMs: 0,
  },
];

const FOCUS_DARK =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-forest";
const PILL = `press inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-[background-color,filter] cursor-pointer ${FOCUS_DARK}`;
const PILL_LIME = `${PILL} bg-lime text-forest hover:brightness-95`;
const PILL_GLASS = `${PILL} glass text-white hover:bg-white/20`;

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

/** Guided 4-4-6 breathing on a forest surface: glass rings breathe, a lime ring tracks the minute. */
export function BreathingExercise({
  onClose,
  autoStart = false,
  durationSec = 60,
  compact = false,
}: {
  onClose?: () => void;
  autoStart?: boolean;
  durationSec?: number;
  compact?: boolean;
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
  const inSession = active || status === "paused";
  const countdown = phase.seconds - inPhase;

  // The rings rest small, grow on inhale, stay big on hold, shrink on exhale.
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
    <div
      className={`surface-forest relative flex flex-col items-center rounded-3xl text-center shadow-float ${
        compact
          ? "h-full justify-evenly overflow-y-auto px-4 py-3 sm:px-8 sm:py-4"
          : "justify-center overflow-hidden px-5 pb-7 pt-8 sm:px-10 sm:pb-10 sm:pt-10"
      }`}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup latihan napas"
          title="Tutup latihan napas"
          className={`press glass absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/20 cursor-pointer ${FOCUS_DARK}`}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      {!compact && (
        <span className="glass inline-flex h-7 items-center rounded-full px-3 text-[12px] font-medium text-white/85">
          Latihan napas
        </span>
      )}
      <h2
        className={`font-semibold tracking-[-0.01em] text-white ${
          compact ? "text-[17px] sm:text-[20px]" : "mt-3 text-[20px] sm:text-[22px]"
        }`}
      >
        Napas 4-4-6, {durationSec} detik
      </h2>
      {!compact && (
        <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-white/70">
          Tarik napas 4 detik, tahan 4 detik, hembuskan pelan 6 detik.
        </p>
      )}

      {reducedMotion ? (
        <div className="mt-7 w-full max-w-xs">
          <div className="glass rounded-2xl px-5 py-7">
            <p aria-live="polite" className="text-[30px] font-light tracking-[-0.02em] text-white">
              {centerWord}
            </p>
            {inSession && (
              <p aria-hidden="true" className="num mt-1 text-[32px] font-medium text-lime">
                {countdown}
              </p>
            )}
            <div
              className="mt-5 h-2 overflow-hidden rounded-full bg-white/15"
              role="progressbar"
              aria-label="Kemajuan fase napas"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={inSession ? Math.round(phaseFill * 100) : 0}
            >
              <div
                className="h-full rounded-full bg-lime"
                style={{ width: `${inSession ? phaseFill * 100 : 0}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`relative aspect-square ${
            compact
              ? "mt-2 h-[min(170px,24dvh)] w-[min(170px,24dvh)] sm:mt-3 sm:h-[min(220px,30dvh)] sm:w-[min(220px,30dvh)]"
              : "mt-7 w-full max-w-[280px] sm:max-w-[320px]"
          }`}
        >
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r={RING_RADIUS} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.6" />
            <circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--lime)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - totalProgress)}
              style={{ transition: "stroke-dashoffset 1s linear" }}
            />
          </svg>
          {RINGS.map((ring) => (
            <div
              key={ring.inset}
              aria-hidden="true"
              className={`absolute ${ring.inset} rounded-full ${ring.className}`}
              style={{
                ...ring.style,
                transform: `scale(${scale})`,
                transitionProperty: "transform",
                transitionDuration: `${scaleDurationMs}ms`,
                transitionDelay: active ? `${ring.lagMs}ms` : "0ms",
                transitionTimingFunction: "cubic-bezier(0.45, 0, 0.55, 1)",
                willChange: "transform",
              }}
            />
          ))}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p
              aria-live="polite"
              className="text-[28px] font-light leading-tight tracking-[-0.02em] text-white sm:text-[32px]"
            >
              {centerWord}
            </p>
            {inSession && (
              <p aria-hidden="true" className="num mt-1 text-[15px] font-medium text-lime">
                {countdown} detik
              </p>
            )}
          </div>
        </div>
      )}

      <ol
        className={`flex flex-wrap items-center justify-center gap-1.5 ${
          compact ? "mt-2 sm:mt-3" : "mt-6"
        }`}
        aria-label="Urutan napas"
      >
        {PHASES.map((p) => {
          const current = inSession && p.id === phase.id;
          return (
            <li
              key={p.id}
              aria-current={current ? "step" : undefined}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors ${
                current ? "bg-lime text-forest" : "glass text-white/80"
              }`}
            >
              {p.label}
              <span className={`num hidden sm:inline ${current ? "text-forest/70" : "text-white/55"}`}>
                {p.seconds} dtk
              </span>
            </li>
          );
        })}
      </ol>

      {status === "done" ? (
        <div role="status" className={compact ? "mt-1.5" : "mt-4"}>
          <p className="text-sm font-medium text-white">Selesai. Rasakan napasmu sebentar.</p>
        </div>
      ) : (
        <p className={`num text-white/65 ${compact ? "mt-1.5 text-[12px]" : "mt-4 text-[13px]"}`}>
          {status === "idle" ? `Total ${durationSec} detik` : `Sisa ${remainingTotal} detik`}
        </p>
      )}

      {reducedMotion && status !== "idle" && (
        <div
          className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-label="Kemajuan total latihan"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(totalProgress * 100)}
        >
          <div className="h-full rounded-full bg-lime" style={{ width: `${totalProgress * 100}%` }} />
        </div>
      )}

      <div className={`flex flex-wrap items-center justify-center gap-2.5 ${compact ? "mt-2 sm:mt-3" : "mt-6"}`}>
        {status === "idle" && (
          <button type="button" onClick={start} className={`${PILL_LIME} anim-glow min-w-36`}>
            <Play className="h-4 w-4" aria-hidden="true" />
            Mulai
          </button>
        )}
        {status === "running" && (
          <button type="button" onClick={() => setStatus("paused")} className={`${PILL_LIME} min-w-32`}>
            <Pause className="h-4 w-4" aria-hidden="true" />
            Jeda
          </button>
        )}
        {status === "paused" && (
          <button type="button" onClick={() => setStatus("running")} className={`${PILL_LIME} min-w-32`}>
            <Play className="h-4 w-4" aria-hidden="true" />
            Lanjut
          </button>
        )}
        {inSession && (
          <button type="button" onClick={stop} className={PILL_GLASS}>
            <Square className="h-4 w-4" aria-hidden="true" />
            Berhenti
          </button>
        )}
        {status === "done" && (
          <button type="button" onClick={start} className={`${PILL_LIME} min-w-36`}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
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
        className="fixed inset-0 bg-ink-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Latihan napas 1 menit"
        className="anim-rise relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl"
      >
        <BreathingExercise autoStart onClose={onClose} />
      </div>
    </div>,
    document.body
  );
}
