"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ExternalLink,
  Flame,
  Hand,
  MessageCircleHeart,
  Music,
  Palette,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Share2,
  Shuffle,
  Sparkles,
  Square,
  Wallet,
  Wind,
  X,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import {
  DEFAULT_CUSTOMIZATION,
  Panda3DAvatar,
  type BackdropTheme,
  type BreathingCue,
  type EyewearType,
  type HeadAccessory,
  type OutfitType,
  type Panda3DAvatarHandle,
  type PandaActionType,
  type PandaCondition,
  type PandaCustomization,
} from "@/components/ui/Panda3DAvatar";
import { NutritionShareModal } from "@/components/ui/NutritionShareModal";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";

const STORAGE_KEY = "asupin_panda_customization";

const CONDITION_META: Record<
  PandaCondition,
  {
    label: string;
    badgeClass: string;
  }
> = {
  happy: {
    label: "Sehat & Aman",
    badgeClass: "bg-brand-soft text-brand-deep",
  },
  broke: {
    label: "Uang Tipis",
    badgeClass: "bg-amber-100 text-amber-900",
  },
  hungry: {
    label: "Sedang Lapar",
    badgeClass: "bg-lime-soft text-ink-900 ring-1 ring-lime-deep/40",
  },
  sick: {
    label: "Tidur / Sakit",
    badgeClass: "bg-coral-soft text-ink-900",
  },
};

const HEAD_OPTIONS: { value: HeadAccessory; label: string }[] = [
  { value: "auto", label: "Gender" },
  { value: "none", label: "Polos" },
  { value: "cap", label: "Topi" },
  { value: "ribbon", label: "Pita" },
  { value: "crown", label: "Mahkota" },
  { value: "headband", label: "Bandana" },
];

const EYEWEAR_OPTIONS: { value: EyewearType; label: string }[] = [
  { value: "none", label: "Polos" },
  { value: "round", label: "Bulat" },
  { value: "cool", label: "Hitam" },
];

const OUTFIT_OPTIONS: { value: OutfitType; label: string }[] = [
  { value: "auto", label: "Gender" },
  { value: "none", label: "Polos" },
  { value: "bowtie", label: "Dasi" },
  { value: "skirt", label: "Rok Mini" },
  { value: "scarf", label: "Syal" },
  { value: "skirt_bowtie", label: "Rok+Dasi" },
];

const BACKDROP_OPTIONS: { value: BackdropTheme; label: string }[] = [
  { value: "mint", label: "Mint" },
  { value: "sky", label: "Langit" },
  { value: "sunset", label: "Senja" },
  { value: "night", label: "Malam" },
  { value: "clean", label: "Minimal" },
];

type CustomizerTab = "warna" | "kepala" | "outfit" | "latar";

function ColorPickerRow({
  label,
  value,
  onChange,
  presets,
  allowNone,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  presets: string[];
  allowNone?: boolean;
}) {
  const isNone = value === "none";
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-ink-700">{label}</span>
        <span className="num text-[10px] font-medium uppercase text-ink-500">
          {isNone ? "Tanpa" : value}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <label
          title="Pilih warna bebas"
          className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-2 ring-ink-200 transition-transform hover:scale-105"
          style={{
            backgroundColor: isNone ? "#f4f6f5" : value,
          }}
        >
          <input
            type="color"
            value={isNone ? "#ef7656" : value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={label}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <Palette className="h-3.5 w-3.5 text-ink-900/60 mix-blend-difference invert" />
        </label>

        {presets.map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onChange(hex)}
            aria-label={`Pilih warna ${hex}`}
            className={`h-6 w-6 rounded-full transition-transform hover:scale-110 cursor-pointer ${
              value.toLowerCase() === hex.toLowerCase()
                ? "ring-2 ring-brand ring-offset-1"
                : "ring-1 ring-ink-200"
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}

        {allowNone && (
          <button
            type="button"
            onClick={() => onChange("none")}
            className={`h-6 rounded-full px-2 text-[10px] font-semibold cursor-pointer ${
              isNone
                ? "bg-forest text-white"
                : "bg-ink-100 text-ink-700 hover:bg-ink-200"
            }`}
          >
            Tanpa
          </button>
        )}
      </div>
    </div>
  );
}

type RightPanel = "none" | "decor" | "breath";
type BreathPhase = "inhale" | "hold" | "exhale";
type BreathStatus = "idle" | "running" | "paused" | "done";

const BREATH_DURATION_SEC = 60;
const BREATH_PHASES: ReadonlyArray<{ id: BreathPhase; label: string; seconds: number }> = [
  { id: "inhale", label: "Tarik napas", seconds: 4 },
  { id: "hold", label: "Tahan", seconds: 4 },
  { id: "exhale", label: "Hembuskan", seconds: 6 },
];
const BREATH_CYCLE_SEC = BREATH_PHASES.reduce((s, p) => s + p.seconds, 0);

function getBreathPhaseAt(elapsedSec: number) {
  const pos = elapsedSec % BREATH_CYCLE_SEC;
  let start = 0;
  for (const phase of BREATH_PHASES) {
    if (pos < start + phase.seconds) {
      return { phase, inPhase: pos - start };
    }
    start += phase.seconds;
  }
  return { phase: BREATH_PHASES[0], inPhase: 0 };
}

function KondisiContent() {
  const { profile, isAuthenticated, getFreshLocation, toast } = useApp();
  const pandaRef = useRef<Panda3DAvatarHandle | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareSnapshot, setShareSnapshot] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [rightPanel, setRightPanel] = useState<RightPanel>(() =>
    tabParam === "napas" ? "breath" : "none"
  );
  const [breathStatus, setBreathStatus] = useState<BreathStatus>("idle");
  const [breathElapsed, setBreathElapsed] = useState(0);
  const breathSpentMsRef = useRef(0);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"auto" | PandaCondition>("auto");
  const [pokeCount, setPokeCount] = useState(0);

  const [custom, setCustom] = useState<PandaCustomization>(DEFAULT_CUSTOMIZATION);
  const [customTab, setCustomTab] = useState<CustomizerTab>("warna");

  useEffect(() => {
    if (tabParam === "napas") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRightPanel("breath");
      return;
    }
    // Open decorator automatically on desktop when not deep-linked to breathing
    if (window.innerWidth >= 640) {
      setRightPanel((prev) => (prev === "none" ? "decor" : prev));
    }
  }, [tabParam]);

  useEffect(() => {
    if (breathStatus !== "running") return;
    const base = breathSpentMsRef.current;
    const startedAt = performance.now();
    const id = window.setInterval(() => {
      const ms = base + (performance.now() - startedAt);
      breathSpentMsRef.current = ms;
      if (ms >= BREATH_DURATION_SEC * 1000) {
        setBreathElapsed(BREATH_DURATION_SEC);
        setBreathStatus("done");
        return;
      }
      setBreathElapsed(Math.floor(ms / 1000));
    }, 200);
    return () => window.clearInterval(id);
  }, [breathStatus]);

  function startBreathing() {
    breathSpentMsRef.current = 0;
    setBreathElapsed(0);
    setBreathStatus("running");
  }

  function resetBreathing() {
    breathSpentMsRef.current = 0;
    setBreathElapsed(0);
    setBreathStatus("idle");
  }

  function toggleBreathPanel() {
    setRightPanel((prev) => {
      if (prev === "breath") {
        breathSpentMsRef.current = 0;
        setBreathElapsed(0);
        setBreathStatus("idle");
        return "none";
      }
      return "breath";
    });
  }

  function toggleDecorPanel() {
    setRightPanel((prev) => {
      if (prev === "decor") return "none";
      if (prev === "breath") {
        breathSpentMsRef.current = 0;
        setBreathElapsed(0);
        setBreathStatus("idle");
      }
      return "decor";
    });
  }

  const decorOpen = rightPanel === "decor";
  const breathOpen = rightPanel === "breath";
  const { phase: breathPhase, inPhase: breathInPhase } = getBreathPhaseAt(breathElapsed);
  const breathCountdown = breathPhase.seconds - breathInPhase;
  const breathRemaining = Math.max(0, BREATH_DURATION_SEC - breathElapsed);
  const activeBreathingCue: BreathingCue = !breathOpen
    ? "off"
    : breathStatus === "running"
      ? breathPhase.id
      : breathStatus === "done"
        ? "done"
        : "idle";
  const [actionTrigger, setActionTrigger] = useState<{
    type: PandaActionType;
    seq: number;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PandaCustomization>;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCustom((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  const updateCustom = useCallback((patch: Partial<PandaCustomization>) => {
    setCustom((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  function randomizeCustom() {
    const randHex = () =>
      `#${Math.floor(Math.random() * 0xffffff)
        .toString(16)
        .padStart(6, "0")}`;
    const pick = <T,>(arr: T[]): T =>
      arr[Math.floor(Math.random() * arr.length)];
    updateCustom({
      furColor: pick(["#ffffff", "#fff6e5", "#e4f7ee", "#ffeaf0", randHex()]),
      accentColor: pick(["#16221c", "#5c3d2e", "#174a35", "#4b345d", randHex()]),
      outfitColor: randHex(),
      blushColor: pick(["#ef7656", "#f472b6", "#fb923c"]),
      headAccessory: pick(HEAD_OPTIONS.filter((o) => o.value !== "auto")).value,
      eyewear: pick(EYEWEAR_OPTIONS).value,
      outfit: pick(OUTFIT_OPTIONS.filter((o) => o.value !== "auto")).value,
      backdrop: pick(BACKDROP_OPTIONS).value,
    });
  }

  function resetCustom() {
    updateCustom(DEFAULT_CUSTOMIZATION);
  }

  function triggerAction(type: PandaActionType) {
    setActionTrigger((prev) => ({ type, seq: (prev?.seq ?? 0) + 1 }));
  }

  const fetchSummary = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat data kondisi."
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    void (async () => {
      try {
        const data = await api.getDashboardSummary();
        if (!cancelled) {
          setSummary(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : "Gagal memuat data kondisi."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const gender = profile?.body.gender ?? "male";

  const remainingBudget =
    summary?.budget.remaining_today_idr ?? profile?.daily_budget_idr ?? 0;
  const dailyBudget =
    summary?.budget.daily_budget_idr ?? profile?.daily_budget_idr ?? 30000;
  const isBroke =
    remainingBudget <= 10000 ||
    (dailyBudget > 0 && remainingBudget < dailyBudget * 0.25);

  const consumedCal = summary?.consumed.calories ?? 0;
  const targetCal =
    summary?.targets.calories ?? profile?.nutrition_targets.target_kcal ?? 2000;
  const isHungry =
    summary !== null
      ? summary.consumed.entries === 0 || consumedCal < targetCal * 0.4
      : false;

  const liveCondition: PandaCondition = isHungry
    ? "hungry"
    : isBroke
      ? "broke"
      : "happy";

  const activeCondition: PandaCondition =
    previewMode === "auto" ? liveCondition : previewMode;
  const meta = CONDITION_META[activeCondition];

  function openShareModal() {
    const snap = pandaRef.current?.captureSnapshot() ?? null;
    setShareSnapshot(snap);
    setShareOpen(true);
  }

  return (
    <AppShell fitScreen>
      {/* Full-page interactive Panda Stage — always visible, synced with Atur Napas */}
      <div className="relative min-h-0 w-full flex-1">
        <Panda3DAvatar
          ref={pandaRef}
          gender={gender}
          condition={activeCondition}
          breathingCue={activeBreathingCue}
          customization={custom}
          userName={profile?.name ?? undefined}
          actionTrigger={actionTrigger}
          onPoke={() => setPokeCount((c) => c + 1)}
          className="h-full w-full"
        >
          {/* Ambient breathing halo synced behind/around the Panda */}
          {breathOpen && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
            >
              <div
                className="h-64 w-64 rounded-full bg-teal/15 blur-3xl transition-transform ease-in-out sm:h-80 sm:w-80"
                style={{
                  transform:
                    breathStatus === "running" &&
                    (breathPhase.id === "inhale" || breathPhase.id === "hold")
                      ? "scale(1.38)"
                      : "scale(0.85)",
                  transitionDuration:
                    breathStatus === "running"
                      ? breathPhase.id === "inhale"
                        ? "4000ms"
                        : breathPhase.id === "exhale"
                          ? "6000ms"
                          : "300ms"
                      : "600ms",
                }}
              />
            </div>
          )}
          {/* TOP HUD: one card (identity, status chips, three icon controls). Nothing else sits on
              the panda's head; the speech bubble starts below this card. */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 sm:top-4 sm:left-4 sm:right-auto sm:w-[400px]">
            <div className="pointer-events-auto glass-light rounded-3xl p-3 shadow-card">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1 pl-1">
                  <h1 className="truncate text-left text-[15px] font-semibold tracking-[-0.01em] text-ink-950">
                    {profile?.name ? `Panda ${profile.name}` : "Kondisi Kamu"}
                  </h1>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-600">
                    <span className={`inline-flex h-5 items-center rounded-full px-2 text-[10px] font-semibold ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                    <span className="truncate">
                      {gender === "female" ? "Betina" : "Jantan"}
                      {pokeCount > 0 ? ` · Disapa ${pokeCount}×` : ""}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleBreathPanel}
                  aria-pressed={breathOpen}
                  aria-label="Atur Napas bareng Panda"
                  title="Atur Napas bareng Panda"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${breathOpen ? "bg-forest text-white" : "bg-teal-soft text-teal-deep hover:bg-white"}`}
                >
                  <Wind className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={toggleDecorPanel}
                  aria-pressed={decorOpen}
                  aria-label="Dekorasi panda"
                  title="Dekorasi panda"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${decorOpen ? "bg-forest text-white" : "bg-white/80 text-ink-800 ring-1 ring-ink-100 hover:bg-white"}`}
                >
                  <Palette className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={openShareModal}
                  aria-label="Bagikan kalori & pose panda ke TikTok / IG"
                  title="Share ke TikTok / IG"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand bg-brand text-white hover:bg-brand-deep"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={fetchSummary}
                  disabled={loading}
                  title="Segarkan kondisi"
                  aria-label="Segarkan kondisi"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand bg-white/80 text-ink-700 ring-1 ring-ink-100 hover:bg-white disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <Link
                  href="/rekomendasi"
                  className="flex min-w-0 items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-[12px] font-semibold text-ink-900 ring-1 ring-ink-100 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <Flame className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <span className="num truncate">
                    {Math.round(consumedCal)} / {Math.round(targetCal)} kkal
                  </span>
                </Link>
                <Link
                  href={isBroke ? "/tanggal-tua" : "/tracker"}
                  className="flex min-w-0 items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-[12px] font-semibold text-ink-900 ring-1 ring-ink-100 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <Wallet className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <span className="num truncate">Sisa {formatRupiah(remainingBudget)}</span>
                </Link>
              </div>

              {error && (
                <div role="alert" className="mt-2 rounded-xl bg-coral-soft/95 px-3 py-1.5 text-[11px] font-medium text-ink-900">
                  {error}
                </div>
              )}
            </div>
          </div>

          {/* FLOATING ATUR NAPAS PANEL (synced with live 3D Panda breathing) */}
          {breathOpen && (
            <div className="pointer-events-auto absolute right-3 bottom-3 left-3 z-20 rounded-3xl surface-forest p-4 text-white shadow-float sm:top-4 sm:right-4 sm:bottom-auto sm:left-auto sm:w-80">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Wind className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
                  Atur Napas 4-4-6 bareng Panda
                </p>
                <button
                  type="button"
                  onClick={toggleBreathPanel}
                  aria-label="Tutup panel atur napas"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 flex items-center gap-3.5 rounded-2xl bg-white/[0.08] p-3 ring-1 ring-white/10">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full border border-lime/40 bg-lime/15 transition-transform ease-in-out"
                    style={{
                      transform:
                        breathStatus === "running" &&
                        (breathPhase.id === "inhale" || breathPhase.id === "hold")
                          ? "scale(1.06)"
                          : "scale(0.72)",
                      transitionDuration:
                        breathStatus === "running"
                          ? breathPhase.id === "inhale"
                            ? "4000ms"
                            : breathPhase.id === "exhale"
                              ? "6000ms"
                              : "250ms"
                          : "500ms",
                    }}
                  />
                  <span className="num relative text-xl font-bold text-lime">
                    {breathStatus === "running" || breathStatus === "paused"
                      ? breathCountdown
                      : breathStatus === "done"
                        ? "✓"
                        : "4"}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p aria-live="polite" className="text-base font-semibold leading-tight text-white">
                    {breathStatus === "idle"
                      ? "Siap mulai?"
                      : breathStatus === "paused"
                        ? "Dijeda"
                        : breathStatus === "done"
                          ? "Selesai!"
                          : breathPhase.label}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-white/75">
                    {breathStatus === "done"
                      ? "1 menit selesai. Kamu boleh ulangi kapan saja."
                      : "Ikuti gerak dada Panda: tarik 4d · tahan 4d · hembus 6d."}
                  </p>
                  <p className="num mt-1 text-[11px] font-medium text-lime/90">
                    Sisa {breathRemaining} detik
                  </p>
                </div>
              </div>

              {/* 60-second progress bar */}
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-lime transition-[width] duration-300"
                  style={{ width: `${Math.min(100, (breathElapsed / BREATH_DURATION_SEC) * 100)}%` }}
                />
              </div>

              {/* Controls */}
              <div className="mt-3 flex items-center gap-2">
                {breathStatus === "running" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setBreathStatus("paused")}
                      className="press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-lime px-4 text-xs font-semibold text-forest hover:brightness-95 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      Jeda
                    </button>
                    <button
                      type="button"
                      onClick={resetBreathing}
                      aria-label="Hentikan latihan napas"
                      className="press inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
                    >
                      <Square className="h-3 w-3" aria-hidden="true" />
                      Reset
                    </button>
                  </>
                ) : breathStatus === "paused" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setBreathStatus("running")}
                      className="press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-lime px-4 text-xs font-semibold text-forest hover:brightness-95 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Lanjut
                    </button>
                    <button
                      type="button"
                      onClick={resetBreathing}
                      className="press inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Ulang
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={startBreathing}
                    className="press inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-lime px-4 text-xs font-semibold text-forest hover:brightness-95 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    {breathStatus === "done" ? "Ulangi 1 menit" : "Mulai atur napas (1 menit)"}
                  </button>
                )}
              </div>

              {/* Compact support links */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                <Link
                  href="/asisten"
                  className="inline-flex items-center gap-1 font-medium text-white/90 hover:text-lime"
                >
                  <MessageCircleHeart className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
                  Curhat ke Asisten
                </Link>
                <a
                  href="https://www.healing119.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-white/75 hover:text-white"
                >
                  Healing119.id
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          )}

          {/* FLOATING DECORATOR PANEL (inside stage) */}
          {decorOpen && (
            <div className="pointer-events-auto absolute right-3 bottom-3 left-3 z-20 max-h-[52%] overflow-y-auto rounded-3xl glass-light p-4 shadow-float sm:top-4 sm:right-4 sm:bottom-auto sm:left-auto sm:max-h-[calc(100%-7rem)] sm:w-80">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-ink-950">
                  <Palette className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Dekorasi Panda
                </p>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={randomizeCustom}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-white/80 px-2.5 text-[11px] font-semibold text-ink-800 hover:bg-white cursor-pointer"
                  >
                    <Shuffle className="h-3 w-3 text-brand" aria-hidden="true" />
                    Acak
                  </button>
                  <button
                    type="button"
                    onClick={resetCustom}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-white/80 px-2.5 text-[11px] font-semibold text-ink-800 hover:bg-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset
                  </button>
                </div>
                <button
                  type="button"
                  onClick={toggleDecorPanel}
                  aria-label="Tutup panel dekorasi"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-ink-600 hover:bg-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mb-3 flex flex-wrap gap-1 border-b border-ink-200/60 pb-2.5">
                {(
                  [
                    { id: "warna", label: "Warna" },
                    { id: "kepala", label: "Kepala" },
                    { id: "outfit", label: "Outfit" },
                    { id: "latar", label: "Latar" },
                  ] as { id: CustomizerTab; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCustomTab(t.id)}
                    className={`h-7 rounded-full px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                      customTab === t.id
                        ? "bg-forest text-white"
                        : "bg-white/75 text-ink-700 hover:bg-white"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {customTab === "warna" && (
                <div className="space-y-3">
                  <ColorPickerRow
                    label="Warna Bulu Utama"
                    value={custom.furColor}
                    onChange={(hex) => updateCustom({ furColor: hex })}
                    presets={["#ffffff", "#fff6e5", "#e4f7ee", "#ffeaf0"]}
                  />
                  <ColorPickerRow
                    label="Warna Corak (Telinga, Mata, Tangan)"
                    value={custom.accentColor}
                    onChange={(hex) => updateCustom({ accentColor: hex })}
                    presets={["#16221c", "#5c3d2e", "#174a35", "#4b345d"]}
                  />
                  <ColorPickerRow
                    label="Warna Outfit & Aksesori"
                    value={custom.outfitColor}
                    onChange={(hex) => updateCustom({ outfitColor: hex })}
                    presets={["#1b7a56", "#ef7656", "#9fc12a", "#3c8fb3"]}
                  />
                  <ColorPickerRow
                    label="Warna Pipi Merona"
                    value={custom.blushColor}
                    onChange={(hex) => updateCustom({ blushColor: hex })}
                    presets={["#ef7656", "#f472b6", "#fb923c"]}
                    allowNone
                  />
                </div>
              )}

              {customTab === "kepala" && (
                <div className="space-y-3">
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold text-ink-700">
                      Aksesori Kepala
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {HEAD_OPTIONS.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          onClick={() => updateCustom({ headAccessory: o.value })}
                          className={`h-7 rounded-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            custom.headAccessory === o.value
                              ? "bg-brand text-white"
                              : "bg-white/80 text-ink-700 hover:bg-white"
                          }`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold text-ink-700">
                      Kacamata
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {EYEWEAR_OPTIONS.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          onClick={() => updateCustom({ eyewear: o.value })}
                          className={`h-7 rounded-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            custom.eyewear === o.value
                              ? "bg-brand text-white"
                              : "bg-white/80 text-ink-700 hover:bg-white"
                          }`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {customTab === "outfit" && (
                <div className="space-y-3">
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold text-ink-700">
                      Model Baju / Rok / Syal
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {OUTFIT_OPTIONS.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          onClick={() => updateCustom({ outfit: o.value })}
                          className={`h-7 rounded-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            custom.outfit === o.value
                              ? "bg-brand text-white"
                              : "bg-white/80 text-ink-700 hover:bg-white"
                          }`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ColorPickerRow
                    label="Warna Outfit"
                    value={custom.outfitColor}
                    onChange={(hex) => updateCustom({ outfitColor: hex })}
                    presets={["#1b7a56", "#ef7656", "#9fc12a", "#3c8fb3"]}
                  />
                </div>
              )}

              {customTab === "latar" && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-ink-700">
                    Suasana Panggung 3D
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {BACKDROP_OPTIONS.map((b) => (
                      <button
                        key={b.value}
                        type="button"
                        onClick={() => updateCustom({ backdrop: b.value })}
                        className={`h-7 rounded-full px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                          custom.backdrop === b.value
                            ? "bg-brand text-white"
                            : "bg-white/80 text-ink-700 hover:bg-white"
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* BOTTOM DOCK: one card. Mood is a single scrollable row; actions are four equal buttons.
              Hidden on mobile while a floating panel uses the bottom of the stage. */}
          <div
            className={`pointer-events-auto absolute bottom-3 left-3 right-3 z-20 flex-col gap-2 rounded-3xl glass-light p-2 shadow-card sm:bottom-4 sm:left-1/2 sm:right-auto sm:w-[560px] sm:-translate-x-1/2 ${
              breathOpen || decorOpen ? "hidden sm:flex" : "flex"
            }`}
          >
            <div
              role="group"
              aria-label="Pratinjau ekspresi panda"
              className="flex items-center gap-1 overflow-x-auto rounded-full bg-white/60 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0"
            >
              <button
                type="button"
                aria-pressed={previewMode === "auto"}
                onClick={() => setPreviewMode("auto")}
                className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer ${
                  previewMode === "auto" ? "bg-forest text-white" : "text-ink-700 hover:bg-white"
                }`}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Live
              </button>
              {(["happy", "hungry", "broke", "sick"] as PandaCondition[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={previewMode === c}
                  onClick={() => setPreviewMode(c)}
                  className={`h-8 whitespace-nowrap rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer ${
                    previewMode === c ? "bg-brand text-white" : "text-ink-700 hover:bg-white"
                  }`}
                >
                  {CONDITION_META[c].label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
                <button type="button" onClick={() => triggerAction("jump")} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white/80 px-3 text-[12px] font-semibold text-ink-800 ring-1 ring-ink-100 hover:bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <Zap className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Lompat
                </button>
                <button type="button" onClick={() => triggerAction("wave")} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white/80 px-3 text-[12px] font-semibold text-ink-800 ring-1 ring-ink-100 hover:bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <Hand className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Sapa
                </button>
                <button type="button" onClick={() => triggerAction("spin")} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white/80 px-3 text-[12px] font-semibold text-ink-800 ring-1 ring-ink-100 hover:bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <RotateCw className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Putar
                </button>
                <button type="button" onClick={() => triggerAction("dance")} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white/80 px-3 text-[12px] font-semibold text-ink-800 ring-1 ring-ink-100 hover:bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <Music className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Joget
                </button>
            </div>
          </div>
        </Panda3DAvatar>
      </div>

      <NutritionShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        userName={profile?.name ?? undefined}
        consumedCalories={consumedCal}
        targetCalories={targetCal}
        proteinG={summary?.consumed.protein_g ?? 0}
        carbsG={summary?.consumed.carbs_g ?? 0}
        fatG={summary?.consumed.fat_g ?? 0}
        remainingBudgetIdr={remainingBudget}
        condition={activeCondition}
        pandaSnapshotUrl={shareSnapshot}
        onRetakeSnapshot={() => pandaRef.current?.captureSnapshot() ?? null}
        onNotify={(msg, type) => toast(msg, type)}
      />
    </AppShell>
  );
}

export default function KondisiPage() {
  return (
    <Suspense fallback={null}>
      <KondisiContent />
    </Suspense>
  );
}
