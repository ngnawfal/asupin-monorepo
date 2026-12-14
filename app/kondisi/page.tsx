"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  Flame,
  Hand,
  LifeBuoy,
  MessageCircleHeart,
  Music,
  Palette,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sparkles,
  Wallet,
  Wind,
  X,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { BreathingExercise } from "@/components/ui/BreathingExercise";
import {
  DEFAULT_CUSTOMIZATION,
  Panda3DAvatar,
  type BackdropTheme,
  type EyewearType,
  type HeadAccessory,
  type OutfitType,
  type PandaActionType,
  type PandaCondition,
  type PandaCustomization,
} from "@/components/ui/Panda3DAvatar";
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

type KondisiView = "panda" | "napas";

function KondisiContent() {
  const { profile, isAuthenticated, authReady, getFreshLocation } = useApp();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [view, setView] = useState<KondisiView>(() =>
    tabParam === "napas" ? "napas" : "panda"
  );
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"auto" | PandaCondition>("auto");
  const [pokeCount, setPokeCount] = useState(0);

  const [custom, setCustom] = useState<PandaCustomization>(DEFAULT_CUSTOMIZATION);
  const [decorOpen, setDecorOpen] = useState(false);
  const [customTab, setCustomTab] = useState<CustomizerTab>("warna");

  useEffect(() => {
    if (tabParam === "napas") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setView("napas");
    }
  }, [tabParam]);

  useEffect(() => {
    // Open decorator automatically on desktop, keep unobstructed on mobile
    if (window.innerWidth >= 640) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDecorOpen(true);
    }
  }, []);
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
      const loc = await getFreshLocation();
      const data = await api.getDashboardSummary(loc.lat, loc.lng);
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat data kondisi."
      );
    } finally {
      setLoading(false);
    }
  }, [getFreshLocation, isAuthenticated]);

  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    let cancelled = false;
    void (async () => {
      try {
        const loc = await getFreshLocation();
        const data = await api.getDashboardSummary(loc.lat, loc.lng);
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
  }, [authReady, isAuthenticated, getFreshLocation]);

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

  return (
    <AppShell fitScreen>
      {view === "napas" ? (
        <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-semibold tracking-[-0.02em] text-ink-950 sm:text-xl">
                Atur Napas
              </h1>
              <p className="text-xs text-ink-500 sm:text-[13px]">
                Satu menit napas pelan saat tegang, cemas, atau susah fokus.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setView("panda")}
              className="press inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-xs font-semibold text-ink-800 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Kembali ke Panda
            </button>
          </div>

          <div className="anim-rise min-h-0 flex-1">
            <BreathingExercise autoStart={false} compact />
          </div>

          <div className="grid shrink-0 gap-2.5 sm:grid-cols-2 sm:gap-3.5">
            <Link
              href="/asisten"
              className="anim-rise press group flex items-center gap-3 rounded-2xl bg-surface p-3 card-raise transition hover:-translate-y-0.5 hover:shadow-float motion-reduce:hover:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:rounded-3xl sm:p-3.5"
              style={{ "--d": "80ms" } as React.CSSProperties}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-deep">
                <MessageCircleHeart className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold tracking-[-0.01em] text-ink-950 sm:text-[15px]">
                  Butuh teman cerita?
                </span>
                <span className="mt-0.5 block truncate text-xs text-ink-600">
                  Curhat ke Asisten Asupin. Tidak ada yang dihakimi.
                </span>
              </span>
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-700 transition-colors group-hover:bg-forest group-hover:text-white"
                aria-hidden="true"
              >
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>

            <section
              className="anim-rise flex items-center gap-3 rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-200/80 sm:rounded-3xl sm:p-4"
              style={{ "--d": "160ms" } as React.CSSProperties}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-amber-700">
                <LifeBuoy className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium leading-snug text-amber-950">
                  Latihan relaksasi umum, bukan pengganti bantuan profesional.
                </p>
                <a
                  href="https://www.healing119.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press mt-1.5 inline-flex h-7 items-center gap-1 rounded-full bg-white px-3 text-[11px] font-semibold text-amber-950 ring-1 ring-amber-300 transition-colors hover:bg-amber-100/60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                >
                  Healing119.id
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </section>
          </div>
        </div>
      ) : (
      /* Full-page interactive Panda Stage */
      <div className="relative min-h-0 w-full flex-1">
        <Panda3DAvatar
          gender={gender}
          condition={activeCondition}
          customization={custom}
          userName={profile?.name}
          actionTrigger={actionTrigger}
          onPoke={() => setPokeCount((c) => c + 1)}
          className="h-full w-full"
        >
          {/* TOP-LEFT HUD: Identity + Live Food & Budget */}
          <div className="pointer-events-auto absolute top-3 left-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-col gap-2 sm:top-4 sm:left-4 sm:max-w-sm">
            <div className="glass-light flex flex-wrap items-center gap-2 rounded-2xl px-3.5 py-2.5 shadow-card">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-sm font-bold text-ink-950">
                    {profile?.name ? `Panda ${profile.name}` : "Kondisi Kamu"}
                  </h1>
                  <span
                    className={`inline-flex h-5 items-center rounded-full px-2 text-[10px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>
                <p className="text-[11px] text-ink-600">
                  {gender === "female" ? "Betina" : "Jantan"}
                  {pokeCount > 0 ? ` · Disapa ${pokeCount}×` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={fetchSummary}
                disabled={loading}
                title="Segarkan kondisi"
                aria-label="Segarkan kondisi"
                className="ml-auto flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-ink-700 ring-1 ring-ink-100 hover:bg-white cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Link
                href="/rekomendasi"
                className="glass-light inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-ink-900 shadow-xs transition-colors hover:bg-white"
              >
                <Flame className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span className="num">
                  {Math.round(consumedCal)} / {Math.round(targetCal)} kkal
                </span>
              </Link>
              <Link
                href={isBroke ? "/tanggal-tua" : "/tracker"}
                className="glass-light inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-ink-900 shadow-xs transition-colors hover:bg-white"
              >
                <Wallet className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span className="num">{formatRupiah(remainingBudget)}</span>
              </Link>
            </div>

            {error && (
              <div className="rounded-xl bg-coral-soft/95 px-3 py-1.5 text-[11px] font-medium text-ink-900 shadow-xs">
                {error}
              </div>
            )}
          </div>

          {/* TOP-RIGHT HUD: Atur Napas + Decorator + Quick Actions */}
          <div className="pointer-events-auto absolute top-3 right-3 z-20 flex items-center gap-1.5 sm:top-4 sm:right-4">
            <button
              type="button"
              onClick={() => setView("napas")}
              title="Latihan atur napas 4-4-6"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-teal-soft px-3.5 text-xs font-semibold text-teal-deep shadow-card ring-1 ring-teal/20 transition-colors hover:bg-white cursor-pointer"
            >
              <Wind className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Atur Napas</span>
            </button>
            <button
              type="button"
              onClick={randomizeCustom}
              title="Acak gaya panda"
              className="glass-light inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-800 shadow-xs transition-colors hover:bg-white cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span className="hidden sm:inline">Acak</span>
            </button>
            <button
              type="button"
              onClick={resetCustom}
              title="Reset ke bawaan"
              className="glass-light inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-800 shadow-xs transition-colors hover:bg-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              type="button"
              onClick={() => setDecorOpen((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold shadow-card transition-colors cursor-pointer ${
                decorOpen
                  ? "bg-forest text-white"
                  : "glass-light text-ink-900 hover:bg-white"
              }`}
            >
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dekorasi</span>
            </button>
          </div>

          {/* FLOATING DECORATOR PANEL (inside stage) */}
          {decorOpen && (
            <div className="pointer-events-auto absolute right-3 bottom-20 z-20 w-[calc(100%-1.5rem)] max-h-[52%] overflow-y-auto rounded-3xl glass-light p-4 shadow-float sm:top-16 sm:right-4 sm:bottom-auto sm:max-h-[calc(100%-8.5rem)] sm:w-80">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-ink-950">
                  <Palette className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Dekorasi Panda
                </p>
                <button
                  type="button"
                  onClick={() => setDecorOpen(false)}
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

          {/* BOTTOM DOCK: Interactive Actions + Condition Expression Switcher */}
          <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 sm:bottom-4 sm:left-4 sm:right-4">
            {/* Interactive Action Buttons */}
            <div className="glass-light flex items-center gap-1 rounded-full p-1 shadow-card">
              <button
                type="button"
                onClick={() => triggerAction("jump")}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-white/80 px-2.5 text-[11px] font-semibold text-ink-800 hover:bg-white cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Lompat
              </button>
              <button
                type="button"
                onClick={() => triggerAction("wave")}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-white/80 px-2.5 text-[11px] font-semibold text-ink-800 hover:bg-white cursor-pointer"
              >
                <Hand className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Sapa
              </button>
              <button
                type="button"
                onClick={() => triggerAction("spin")}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-white/80 px-2.5 text-[11px] font-semibold text-ink-800 hover:bg-white cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Putar
              </button>
              <button
                type="button"
                onClick={() => triggerAction("dance")}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-white/80 px-2.5 text-[11px] font-semibold text-ink-800 hover:bg-white cursor-pointer"
              >
                <Music className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Joget
              </button>
            </div>

            {/* Condition Expression Switcher */}
            <div className="glass-light flex flex-wrap items-center gap-1 rounded-full p-1 shadow-card">
              <button
                type="button"
                onClick={() => setPreviewMode("auto")}
                className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  previewMode === "auto"
                    ? "bg-forest text-white"
                    : "text-ink-700 hover:bg-white/70"
                }`}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Live
              </button>
              {(["happy", "hungry", "broke", "sick"] as PandaCondition[]).map(
                (c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPreviewMode(c)}
                    className={`h-8 rounded-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      previewMode === c
                        ? "bg-brand text-white"
                        : "text-ink-700 hover:bg-white/70"
                    }`}
                  >
                    {CONDITION_META[c].label}
                  </button>
                )
              )}
            </div>
          </div>
        </Panda3DAvatar>
      </div>
      )}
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
