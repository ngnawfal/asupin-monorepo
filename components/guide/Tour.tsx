"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  CalendarClock,
  ChartColumn,
  MapPin,
  MessageCircleHeart,
  NotebookPen,
  Smile,
  Sparkles,
  Sprout,
  type LucideIcon,
} from "lucide-react";
import { Button, buttonClass } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { findTarget, prefersReducedMotion, waitForAnyTarget } from "./dom";
import { readFlag, tourDoneKey, writeFlag } from "./storage";

interface TourStep {
  /** `[data-tour=…]` key; null = centred welcome card without a spotlight. */
  target: string | null;
  title: string;
  body: string;
  icon: LucideIcon;
}

const STEPS: TourStep[] = [
  {
    target: null,
    title: "Selamat datang di Asupin",
    body: "Asupin membantumu memilih makanan yang pas budget, dekat, dan aman untuk kondisimu. Yuk, kenalan sebentar.",
    icon: Sprout,
  },
  {
    target: "pick",
    title: "Pilihkan aku",
    body: "Bingung mau makan apa? Tekan ini, Asupin memilihkan satu menu yang pas budget, dekat, dan aman untuk kondisimu.",
    icon: Sparkles,
  },
  {
    target: "stats",
    title: "Ringkasan hari ini",
    body: "Ringkasan hari ini: kalori, protein, sisa budget, mood.",
    icon: ChartColumn,
  },
  {
    target: "timeline",
    title: "Jadwal makan",
    body: "Jadwal makanmu hari ini. Yang sudah dicatat bertanda centang.",
    icon: CalendarClock,
  },
  {
    target: "mood",
    title: "Check-in mood",
    body: "Check-in perasaan satu ketuk; dipakai di laporan mingguan.",
    icon: Smile,
  },
  {
    target: "nav-tracker",
    title: "Catatan Makan",
    body: "Catat apa yang kamu makan. Asupin menghitung gizi dan sisa budget-mu otomatis.",
    icon: NotebookPen,
  },
  {
    target: "nav-asisten",
    title: "Asisten",
    body: "Curhat atau tanya gizi. Kalau sedang berat, Asupin mengarahkan ke bantuan profesional.",
    icon: MessageCircleHeart,
  },
  {
    target: "location",
    title: "Lokasimu",
    body: "Rekomendasi dihitung dari lokasimu. Ubah di sini.",
    icon: MapPin,
  },
];

/** Targets rendered by the dashboard page itself; the tour waits for one of them before starting. */
const PAGE_TARGETS = ["pick", "stats", "timeline", "mood"];

const TOUR_EVENT = "asupin:tour";
const MOBILE_MAX = 640;
const EDGE = 12;
const GAP = 14;
const SPOT_PAD = 8;
const DIM = "0 0 0 200vmax rgba(8, 24, 16, 0.58)";
const GLIDE = "cubic-bezier(0.19, 1, 0.22, 1)";

/** Set by `startTour()` so a tour requested before the dashboard mounted (e.g. right after navigating) still starts. */
let pendingStart = false;

/** (Re)start the first-run tour. Safe to call from anywhere; it runs once the dashboard is mounted. */
export function startTour() {
  pendingStart = true;
  window.dispatchEvent(new Event(TOUR_EVENT));
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

interface Viewport {
  w: number;
  h: number;
}

function measure(el: HTMLElement): Box {
  const r = el.getBoundingClientRect();
  const width = r.width + SPOT_PAD * 2;
  const height = r.height + SPOT_PAD * 2;
  // Square wrappers (e.g. a grid of cards) still get a card-like rounded cut-out.
  const own = Math.max(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, 16);
  return {
    top: r.top - SPOT_PAD,
    left: r.left - SPOT_PAD,
    width,
    height,
    radius: Math.min(own + SPOT_PAD, width / 2, height / 2),
  };
}

/** Popover position: next to the spotlight on desktop (with flips and clamping), a bottom/top sheet on mobile. */
function placePopover(box: Box | null, view: Viewport, popH: number): CSSProperties {
  if (view.w < MOBILE_MAX) {
    const low = box !== null && box.top + box.height / 2 > view.h * 0.55;
    return low
      ? { left: EDGE, right: EDGE, top: `calc(${EDGE}px + env(safe-area-inset-top))` }
      : { left: EDGE, right: EDGE, bottom: `calc(${EDGE}px + env(safe-area-inset-bottom))` };
  }
  const w = Math.min(360, view.w - EDGE * 2);
  if (!box) return { width: w, left: (view.w - w) / 2, top: Math.max(EDGE, (view.h - popH) / 2) };

  const clampX = (x: number) => Math.min(Math.max(x, EDGE), view.w - w - EDGE);
  const clampY = (y: number) => Math.min(Math.max(y, EDGE), view.h - popH - EDGE);
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  const centerX = clampX(box.left + box.width / 2 - w / 2);
  const centerY = clampY(box.top + box.height / 2 - popH / 2);
  const fitsBelow = view.h - bottom - GAP - EDGE >= popH;
  const fitsAbove = box.top - GAP - EDGE >= popH;
  const fitsRight = view.w - right - GAP - EDGE >= w;
  const fitsLeft = box.left - GAP - EDGE >= w;

  // Narrow targets (sidebar items) read best with the card beside them.
  if (box.width < 320 && fitsRight) return { width: w, left: right + GAP, top: centerY };
  if (fitsBelow) return { width: w, left: centerX, top: bottom + GAP };
  if (fitsAbove) return { width: w, left: centerX, top: box.top - GAP - popH };
  if (fitsRight) return { width: w, left: right + GAP, top: centerY };
  if (fitsLeft) return { width: w, left: box.left - GAP - w, top: centerY };
  // Target larger than the free space: float over its lower part, inside the viewport.
  return { width: w, left: centerX, top: view.h - popH - EDGE };
}

/** Coach-mark tour of the dashboard. Mount once on the dashboard; auto-starts once per user. */
export function FirstRunTour() {
  const { user } = useApp();
  const userId = user?.id ?? null;

  const [steps, setSteps] = useState<TourStep[] | null>(null);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [glide, setGlide] = useState(false);
  const [view, setView] = useState<Viewport>({ w: 0, h: 0 });
  const [popH, setPopH] = useState(220);
  /** Latest popover height for the per-step scroll decision (read without re-running that effect). */
  const popHRef = useRef(220);

  const busyRef = useRef(false);
  const dirRef = useRef<1 | -1>(1);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  const open = steps !== null;
  const step = steps?.[index] ?? null;
  const stepTarget = step?.target ?? null;

  const begin = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    await waitForAnyTarget(PAGE_TARGETS);
    const available = STEPS.filter((s) => s.target === null || findTarget(s.target));
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dirRef.current = 1;
    setView({ w: window.innerWidth, h: window.innerHeight });
    setTarget(null);
    setBox(null);
    setGlide(false);
    setShown(false);
    setIndex(0);
    setSteps(available);
  }, []);

  const finish = useCallback(() => {
    writeFlag(tourDoneKey(userId));
    busyRef.current = false;
    setSteps(null);
    setTarget(null);
    setShown(false);
    const back = returnFocusRef.current;
    returnFocusRef.current = null;
    if (back?.isConnected) back.focus({ preventScroll: true });
  }, [userId]);

  const goTo = useCallback(
    (next: number, dir: 1 | -1) => {
      if (!steps || next < 0) return;
      if (next >= steps.length) {
        finish();
        return;
      }
      dirRef.current = dir;
      setShown(false);
      setIndex(next);
    },
    [steps, finish]
  );

  // Manual (re)start, including a request made before this component mounted.
  useEffect(() => {
    const onStart = () => {
      pendingStart = false;
      void begin();
    };
    window.addEventListener(TOUR_EVENT, onStart);
    if (pendingStart) onStart();
    return () => window.removeEventListener(TOUR_EVENT, onStart);
  }, [begin]);

  // Auto-start once per user.
  useEffect(() => {
    if (!userId || readFlag(tourDoneKey(userId))) return;
    void begin();
  }, [userId, begin]);

  // Fade the overlay in.
  useEffect(() => {
    if (open && !prefersReducedMotion()) {
      rootRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    }
  }, [open]);

  // Each step: bring the target into view, wait for scrolling to settle, then glide the spotlight and show the card.
  useEffect(() => {
    if (!steps) return;
    const current = steps[index];
    const el = current.target ? findTarget(current.target) : null;
    let raf = 0;
    let glideTimer = 0;
    let restoreMargin: (() => void) | null = null;

    const reveal = () => {
      restoreMargin?.();
      restoreMargin = null;
      setView({ w: window.innerWidth, h: window.innerHeight });
      setTarget(el);
      setBox(el ? measure(el) : null);
      setGlide(true);
      setShown(true);
      glideTimer = window.setTimeout(() => setGlide(false), 420);
      raf = requestAnimationFrame(() => {
        if (!popRef.current?.contains(document.activeElement)) primaryRef.current?.focus({ preventScroll: true });
      });
    };

    if (current.target && !el) {
      // Target vanished since the tour started (e.g. viewport changed): skip it.
      raf = requestAnimationFrame(() => goTo(index + dirRef.current, dirRef.current));
    } else if (!el) {
      raf = requestAnimationFrame(reveal);
    } else {
      const vh = window.innerHeight;
      const mobile = window.innerWidth < MOBILE_MAX;
      const r = el.getBoundingClientRect();
      const inView = r.top >= (mobile ? 64 : 16) && r.bottom <= vh - 16;
      const clearOfSheet =
        !mobile || r.top + r.height / 2 > vh * 0.55 || r.bottom <= vh - popHRef.current - 2 * EDGE;
      if (inView && clearOfSheet) {
        raf = requestAnimationFrame(reveal);
      } else {
        const tall = r.height > vh * 0.55;
        const toTop = mobile || tall;
        if (toTop) {
          const prev = el.style.scrollMarginTop;
          el.style.scrollMarginTop = `${mobile ? 76 : 24}px`;
          restoreMargin = () => {
            el.style.scrollMarginTop = prev;
          };
        }
        el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: toTop ? "start" : "center" });
        const started = performance.now();
        let last = "";
        let still = 0;
        const tick = () => {
          const now = el.getBoundingClientRect();
          const sig = `${Math.round(now.top)}:${Math.round(now.left)}`;
          still = sig === last ? still + 1 : 0;
          last = sig;
          if (still >= 5 || performance.now() - started > 1200) reveal();
          else raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      }
    }

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(glideTimer);
      restoreMargin?.();
    };
  }, [steps, index, goTo]);

  // Follow the spotlighted element while the page scrolls, resizes or its content changes size.
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setView({ w: window.innerWidth, h: window.innerHeight });
        let el = target;
        // A breakpoint change can hide the element (desktop sidebar vs mobile bar): re-resolve it.
        if (shown && stepTarget && (!el || !el.isConnected || el.getClientRects().length === 0)) {
          el = findTarget(stepTarget);
          setTarget(el);
        }
        if (el) setBox(measure(el));
      });
    };
    window.addEventListener("scroll", update, { capture: true, passive: true });
    window.addEventListener("resize", update);
    const ro = target ? new ResizeObserver(update) : null;
    if (target) ro?.observe(target);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
      ro?.disconnect();
    };
  }, [open, target, shown, stepTarget]);

  // Popover height drives desktop placement.
  useEffect(() => {
    const pop = popRef.current;
    if (!open || !pop) return;
    const ro = new ResizeObserver(() => {
      popHRef.current = pop.offsetHeight;
      setPopH(pop.offsetHeight);
    });
    ro.observe(pop);
    return () => ro.disconnect();
  }, [open]);

  // Keyboard: Esc skips, arrows navigate, Tab stays inside the card.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(index + 1, 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(index - 1, -1);
      } else if (e.key === "Tab") {
        const pop = popRef.current;
        if (!pop) return;
        const items = Array.from(pop.querySelectorAll<HTMLElement>("button:not([disabled])"));
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (!pop.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, index, goTo, finish]);

  if (!steps || !step) return null;

  const isLast = index === steps.length - 1;
  const Icon = step.icon;
  const spot: CSSProperties = box
    ? {
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
        borderRadius: box.radius,
        boxShadow: `0 0 0 2px var(--lime), ${DIM}`,
      }
    : { top: view.h / 2, left: view.w / 2, width: 0, height: 0, borderRadius: 0, boxShadow: DIM };
  spot.transition = glide
    ? ["top", "left", "width", "height", "border-radius"].map((p) => `${p} 420ms ${GLIDE}`).join(", ")
    : "none";

  return createPortal(
    <div ref={rootRef} className="fixed inset-0 z-[80]">
      {/* Blocks the page while the tour runs; the spotlight only highlights. */}
      <div className="absolute inset-0" aria-hidden="true" />
      <div className="pointer-events-none absolute" style={spot} aria-hidden="true" />

      <div
        ref={popRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="asupin-tour-title"
        aria-describedby="asupin-tour-body"
        className={`absolute rounded-3xl bg-surface p-5 shadow-float ring-1 ring-ink-100 transition-[opacity,translate] duration-200 ease-out ${
          shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-1 opacity-0"
        }`}
        style={placePopover(box, view, popH)}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-lime text-forest">
            <Icon size={18} strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((s, i) => (
              <span
                key={s.title}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                  i === index ? "w-5 bg-forest" : i < index ? "w-1.5 bg-lime-deep" : "w-1.5 bg-ink-200"
                }`}
              />
            ))}
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          Langkah {index + 1} dari {steps.length}
        </p>
        <h2 id="asupin-tour-title" className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
          {step.title}
        </h2>
        <p id="asupin-tour-body" className="mt-1.5 text-sm leading-relaxed text-ink-600">
          {step.body}
        </p>
        <div className="mt-5 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" className="-ml-2" onClick={finish}>
            Lewati
          </Button>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <Button variant="secondary" size="sm" onClick={() => goTo(index - 1, -1)}>
                Kembali
              </Button>
            )}
            <button
              ref={primaryRef}
              type="button"
              className={buttonClass("primary", "sm")}
              onClick={() => goTo(index + 1, 1)}
            >
              {isLast ? "Selesai" : "Lanjut"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
