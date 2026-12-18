"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Drumstick,
  Edit3,
  Flame,
  Footprints,
  Info,
  Loader2,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Sunrise,
  Trash2,
  Wallet,
  Wheat,
  X,
  type LucideIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  CardHeader,
  IconButton,
  Segmented,
  KindChip,
  SLOT_TONE,
  SlotChip,
  StatCard,
  TONE,
} from "@/components/ds";
import {
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
} from "@/components/ui/MedicalBadge";
import { useApp } from "@/components/providers/AppProvider";
import { useFocusTrap } from "@/lib/useFocusTrap";
import {
  AUTO_PICK,
  KIND_NAME,
  SLOT_NAME,
  kindPickOf,
  resolveKind,
  resolveSlot,
  slotPickOf,
  type KindPick,
  type MealKind,
  type MealPick,
  type MealSlot,
  type SlotPick,
} from "@/lib/meal";
import { api, ApiError } from "@/lib/api";
import {
  formatDateID,
  formatRupiah,
  formatTimeID,
  getTodayISO,
} from "@/lib/format";
import type {
  ActivityRecommendation,
  AiFoodTextResponse,
  TrackerLog,
  TrackerLogsResponse,
} from "@/lib/types";

const SOURCE_LABELS: Record<string, string> = {
  menu: "Menu warung",
  manual: "Manual",
  scan: "Scan foto",
  plan: "Tanggal Tua",
};

type Slot = MealSlot;
type SlotFilter = "all" | Slot;
type KindFilter = "all" | MealKind;

const SLOTS: Slot[] = ["Pagi", "Siang", "Malam"];
const KINDS: MealKind[] = ["berat", "camilan"];

const SLOT_ICON: Record<Slot, LucideIcon> = {
  Pagi: Sunrise,
  Siang: Sun,
  Malam: Moon,
};

/** Desktop table columns: menu, kategori, kalori, protein, harga, aksi. */
const TABLE_COLS =
  "md:grid-cols-[minmax(0,1fr)_124px_72px_72px_96px_88px]";

/** Rows bleed to the card edges so the hover fill spans the full width. */
const BLEED = "-mx-5 px-5 sm:-mx-6 sm:px-6";

const INPUT =
  "h-11 w-full rounded-2xl bg-ink-50 px-4 text-sm text-ink-950 ring-1 ring-inset ring-ink-100 placeholder:text-ink-500 transition-colors focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const LABEL = "mb-1.5 block text-[12px] font-medium text-ink-600";

const NAV_BTN =
  "press inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-ink-50 hover:text-ink-950 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function isoToHHMM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return nowHHMM();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function buildEatenAt(dateIso: string, hhmm: string): string | undefined {
  if (!dateIso || !hhmm) return undefined;
  const [y, m, d] = dateIso.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return undefined;
  const dt = new Date(y, m - 1, d, hh, mm, 0);
  const now = new Date();
  // Clamp to now when the selected local minute matches or slightly exceeds current clock
  if (dt.getTime() > now.getTime()) {
    return now.toISOString();
  }
  return dt.toISOString();
}

const SLOT_PICKS: { value: SlotPick; label: string }[] = [
  { value: "auto", label: "Otomatis" },
  { value: "pagi", label: "Sarapan" },
  { value: "siang", label: "Siang" },
  { value: "malam", label: "Malam" },
];

const KIND_PICKS: { value: KindPick; label: string }[] = [
  { value: "auto", label: "Otomatis" },
  { value: "berat", label: "Makanan berat" },
  { value: "camilan", label: "Camilan" },
];

/** Clock time plus the two meal choices. Both choices default to automatic. */
function MealTimeField({
  id,
  value,
  onChange,
  isToday,
  maxTime,
  kcal = 0,
  pick,
  onPick,
  compact = false,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  isToday: boolean;
  maxTime: string;
  /** Calories of the food being logged; decides the automatic kind. */
  kcal?: number;
  pick: MealPick;
  onPick: (p: MealPick) => void;
  compact?: boolean;
}) {
  const curHHMM = isToday ? maxTime : "23:59";
  const parsedHour = Number(value.split(":")[0]);
  const slot = resolveSlot(pick.slot === "auto" ? null : pick.slot, parsedHour);
  const kind = resolveKind(pick.kind === "auto" ? null : pick.kind, kcal);

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-[12px] font-medium text-ink-600">
            Jam makan
          </label>
          {isToday && (
            <button
              type="button"
              onClick={() => onChange(nowHHMM())}
              className="press h-8 rounded-full bg-ink-100 px-2.5 text-[11px] font-semibold text-ink-800 transition-colors hover:bg-ink-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Sekarang
            </button>
          )}
        </div>
        <input
          id={id}
          type="time"
          value={value}
          max={isToday ? curHHMM : undefined}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
          className={`num h-9 w-full rounded-full px-4 text-sm font-semibold text-ink-950 ring-1 ring-inset ring-ink-200 focus:outline-none focus:ring-2 focus:ring-brand ${
            compact ? "bg-white" : "bg-ink-50 focus:bg-white"
          }`}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-ink-600">Waktu makan</span>
          <SlotChip slot={slot} />
        </div>
        <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
          <Segmented
            value={pick.slot}
            onChange={(v) => onPick({ ...pick, slot: v })}
            options={SLOT_PICKS}
            label="Waktu makan"
            size="sm"
          />
        </div>
        {pick.slot === "auto" && (
          <p className="text-[12px] text-ink-500">Otomatis dari jam makan: {SLOT_NAME[slot].toLowerCase()}.</p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-ink-600">Jenis makanan</span>
          <KindChip kind={kind} />
        </div>
        <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
          <Segmented
            value={pick.kind}
            onChange={(v) => onPick({ ...pick, kind: v })}
            options={KIND_PICKS}
            label="Jenis makanan"
            size="sm"
          />
        </div>
        {pick.kind === "auto" && (
          <p className="text-[12px] text-ink-500">
            Otomatis dari kalori: di bawah 300 kkal dianggap camilan, selebihnya makanan berat.
          </p>
        )}
      </div>
    </div>
  );
}

function shiftDays(isoDate: string, delta: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const kcal = (n: number) => Math.round(n).toLocaleString("id-ID");
const grams = (n: number) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

/** Round icon disc tinted by meal slot. */
function SlotDisc({ slot }: { slot: Slot }) {
  const Icon = SLOT_ICON[slot];
  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-forest ${TONE[SLOT_TONE[slot]].soft}`}
      aria-hidden="true"
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
    </span>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
  required,
  step,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  step?: number | string;
}) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} num`}
      />
    </div>
  );
}

function Modal({
  id,
  title,
  description,
  onClose,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, dialogRef, onClose);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-forest/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="anim-rise relative max-h-[calc(100dvh-24px)] w-full max-w-md overflow-y-auto rounded-3xl bg-surface shadow-float outline-none"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <div className="min-w-0">
            <h3
              id={id}
              className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950"
            >
              {title}
            </h3>
            {description && (
              <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">
                {description}
              </p>
            )}
          </div>
          <IconButton label="Tutup" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Empty diary: a ghost table made of UI shapes. */
function EmptyIllustration() {
  return (
    <svg
      width="168"
      height="96"
      viewBox="0 0 168 96"
      fill="none"
      aria-hidden="true"
      className="mx-auto"
    >
      <rect x="0.5" y="0.5" width="167" height="95" rx="20" fill="#fff" stroke="var(--color-ink-100)" />
      <circle cx="28" cy="28" r="10" fill="var(--lime-soft)" />
      <rect x="46" y="22" width="64" height="6" rx="3" fill="var(--color-ink-200)" />
      <rect x="46" y="32" width="40" height="5" rx="2.5" fill="var(--color-ink-100)" />
      <rect x="124" y="24" width="28" height="8" rx="4" fill="var(--brand-soft)" />
      <circle cx="28" cy="64" r="10" fill="var(--teal-soft)" />
      <rect x="46" y="58" width="52" height="6" rx="3" fill="var(--color-ink-100)" />
      <rect x="46" y="68" width="32" height="5" rx="2.5" fill="var(--color-ink-100)" />
      <rect x="124" y="60" width="28" height="8" rx="4" fill="var(--color-ink-100)" />
    </svg>
  );
}

export default function TrackerPage() {
  const { isAuthenticated, authReady, toast, profile } = useApp();

  const [date, setDate] = useState("");
  const [todayIso, setTodayIso] = useState("");
  const [data, setData] = useState<TrackerLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<SlotFilter>("all");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");

  useEffect(() => {
    // Tanggal dihitung di client agar tidak mismatch saat prerender.
    const today = getTodayISO();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTodayIso(today);
    setDate(today);
  }, []);

  // Add manual modal
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTime, setNewTime] = useState("12:30");
  const [newPick, setNewPick] = useState<MealPick>(AUTO_PICK);
  const [modalMaxTime, setModalMaxTime] = useState("23:59");
  const [newPrice, setNewPrice] = useState("10000");
  const [newCal, setNewCal] = useState("400");
  const [newProtein, setNewProtein] = useState("15");
  const [newCarbs, setNewCarbs] = useState("50");
  const [newFat, setNewFat] = useState("12");
  const [savingAdd, setSavingAdd] = useState(false);

  // Auto-log (food-text AI) modal
  const [autoOpen, setAutoOpen] = useState(false);
  const [foodText, setFoodText] = useState("");
  const [textResult, setTextResult] = useState<AiFoodTextResponse | null>(null);
  const [textTime, setTextTime] = useState("12:30");
  const [textPick, setTextPick] = useState<MealPick>(AUTO_PICK);
  const [textPrice, setTextPrice] = useState("15000");
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [savingTextLog, setSavingTextLog] = useState(false);

  // Edit modal
  const [editLog, setEditLog] = useState<TrackerLog | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTime, setEditTime] = useState("12:30");
  const [editPick, setEditPick] = useState<MealPick>(AUTO_PICK);
  const [editPrice, setEditPrice] = useState("");
  const [editCal, setEditCal] = useState("");
  const [editProtein, setEditProtein] = useState("");
  const [editCarbs, setEditCarbs] = useState("");
  const [editFat, setEditFat] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  /** Today's exercise recommendation: already nets the calories burned by recorded runs. */
  const [rec, setRec] = useState<ActivityRecommendation | null>(null);

  const fetchLogs = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    setError(null);
    try {
      const [res, recRes] = await Promise.all([
        api.getTrackerLogs(date),
        api.getActivityRecommendation().catch(() => null),
      ]);
      setData(res);
      setRec(recRes);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat catatan makan."
      );
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    if (authReady && isAuthenticated && date) {
      // Sinkronisasi dengan server saat auth siap / tanggal berganti.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchLogs();
    }
  }, [authReady, isAuthenticated, date, fetchLogs]);

  function openAddModal() {
    const cur = nowHHMM();
    setModalMaxTime(cur);
    setNewTime(isToday ? cur : "12:30");
    setNewPick(AUTO_PICK);
    setAddOpen(true);
  }

  function openAutoModal() {
    const cur = nowHHMM();
    setModalMaxTime(cur);
    setTextTime(isToday ? cur : "12:30");
    setTextPick(AUTO_PICK);
    setAutoOpen(true);
  }

  async function handleAddManual(e: React.FormEvent) {
    e.preventDefault();
    setSavingAdd(true);
    try {
      await api.logMeal({
        source: "manual",
        title: newTitle.trim(),
        price_idr: Number(newPrice) || 0,
        eaten_at: buildEatenAt(date, newTime),
        meal_slot: newPick.slot,
        meal_kind: newPick.kind,
        nutrition: {
          calories: Number(newCal) || 0,
          protein_g: Number(newProtein) || 0,
          carbs_g: Number(newCarbs) || 0,
          fat_g: Number(newFat) || 0,
        },
      });
      toast("Catatan makan berhasil ditambahkan!", "success");
      setAddOpen(false);
      setNewTitle("");
      fetchLogs();
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal menambah catatan.",
        "error"
      );
    } finally {
      setSavingAdd(false);
    }
  }

  async function handleAnalyzeText(e: React.FormEvent) {
    e.preventDefault();
    if (!foodText.trim()) return;
    setTextLoading(true);
    setTextError(null);
    setTextResult(null);
    try {
      const res = await api.aiFoodText(foodText.trim());
      setTextResult(res);
    } catch (err) {
      setTextError(
        err instanceof ApiError
          ? err.message ||
              (err.status === 503
                ? "Layanan urai teks AI sedang sibuk, coba lagi sebentar atau gunakan Catat manual."
                : "Gagal menganalisis teks makanan.")
          : "Gagal menganalisis teks makanan."
      );
    } finally {
      setTextLoading(false);
    }
  }

  async function handleConfirmFoodText() {
    if (!textResult) return;
    setSavingTextLog(true);
    try {
      const title = textResult.items.map((i) => i.name).join(" + ") || foodText;
      await api.logMeal({
        source: "manual",
        title: title.slice(0, 120),
        price_idr: Number(textPrice) || 0,
        eaten_at: buildEatenAt(date, textTime),
        meal_slot: textPick.slot,
        meal_kind: textPick.kind,
        nutrition: textResult.total_nutrition,
      });
      toast("Catatan otomatis berhasil disimpan!", "success");
      setAutoOpen(false);
      setTextResult(null);
      setFoodText("");
      setTextError(null);
      fetchLogs();
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal menyimpan catatan.",
        "error"
      );
    } finally {
      setSavingTextLog(false);
    }
  }

  function openEditModal(log: TrackerLog) {
    setModalMaxTime(nowHHMM());
    setEditLog(log);
    setEditTitle(log.title);
    setEditTime(isoToHHMM(log.eaten_at));
    setEditPick({ slot: slotPickOf(log.meal_slot), kind: kindPickOf(log.meal_kind) });
    setEditPrice(String(log.price_idr));
    setEditCal(String(log.nutrition.calories));
    setEditProtein(String(log.nutrition.protein_g));
    setEditCarbs(String(log.nutrition.carbs_g));
    setEditFat(String(log.nutrition.fat_g));
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editLog) return;
    setSavingEdit(true);
    try {
      await api.patchTrackerLog(editLog.id, {
        title: editTitle.trim(),
        price_idr: Number(editPrice) || 0,
        eaten_at: buildEatenAt(editLog.local_date || date, editTime),
        meal_slot: editPick.slot,
        meal_kind: editPick.kind,
        nutrition: {
          calories: Number(editCal) || 0,
          protein_g: Number(editProtein) || 0,
          carbs_g: Number(editCarbs) || 0,
          fat_g: Number(editFat) || 0,
        },
      });
      toast("Catatan makan diperbarui!", "success");
      setEditLog(null);
      fetchLogs();
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal memperbarui catatan.",
        "error"
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await api.deleteTrackerLog(id);
      toast("Catatan makan dihapus.", "info");
      setConfirmId(null);
      fetchLogs();
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal menghapus catatan.",
        "error"
      );
    } finally {
      setDeletingId(null);
    }
  }

  const closeAdd = useCallback(() => setAddOpen(false), []);
  const closeEdit = useCallback(() => setEditLog(null), []);

  const isToday = !!todayIso && date === todayIso;
  const totals = data?.totals;

  const rows = useMemo(
    () =>
      (data?.logs ?? []).map((log) => ({
        log,
        slot: resolveSlot(log.meal_slot, new Date(log.eaten_at).getHours()),
        kind: resolveKind(log.meal_kind, log.nutrition.calories),
      })),
    [data]
  );

  const counts = useMemo(() => {
    const c: Record<Slot, number> = { Pagi: 0, Siang: 0, Malam: 0 };
    const k: Record<MealKind, number> = { berat: 0, camilan: 0 };
    for (const r of rows) {
      c[r.slot] += 1;
      k[r.kind] += 1;
    }
    return { slot: c, kind: k };
  }, [rows]);

  const filtered = filter !== "all" || kindFilter !== "all";
  const filterLabel = [
    filter === "all" ? null : SLOT_NAME[filter].toLowerCase(),
    kindFilter === "all" ? null : KIND_NAME[kindFilter].toLowerCase(),
  ]
    .filter(Boolean)
    .join(" · ");
  const visible = rows.filter(
    (r) => (filter === "all" || r.slot === filter) && (kindFilter === "all" || r.kind === kindFilter)
  );

  // Jumlah baris: total server untuk "Semua", dijumlah ulang saat difilter.
  const shownTotals =
    !filtered && totals
      ? {
          entries: totals.entries,
          calories: totals.calories,
          protein_g: totals.protein_g,
          spent_idr: totals.spent_idr,
        }
      : visible.reduce(
          (acc, { log }) => ({
            entries: acc.entries + 1,
            calories: acc.calories + log.nutrition.calories,
            protein_g: acc.protein_g + log.nutrition.protein_g,
            spent_idr: acc.spent_idr + log.price_idr,
          }),
          { entries: 0, calories: 0, protein_g: 0, spent_idr: 0 }
        );

  // Calories burned by today's recorded activity lower the net calories (consumed − burned).
  const burnedToday = isToday ? (rec?.burned_today_kcal ?? 0) : 0;
  const targetKcal = profile?.nutrition_targets?.target_kcal ?? rec?.target_kcal ?? 0;
  const netKcal = totals ? totals.calories - burnedToday : 0;
  const hasSurplus =
    isToday &&
    !!totals &&
    (rec
      ? rec.status === "surplus_calories" || rec.status === "surplus_macro"
      : targetKcal > 0 && netKcal > targetKcal + 80);
  const surplusKcal = rec ? rec.calorie_surplus_kcal : Math.max(0, netKcal - targetKcal);
  const surplusCarbs = rec?.carbs_surplus_g ?? 0;
  const coveredByActivity =
    isToday &&
    !!totals &&
    burnedToday > 0 &&
    !hasSurplus &&
    targetKcal > 0 &&
    totals.calories > targetKcal;

  const dailyBudget = profile?.daily_budget_idr ?? 0;
  const overBudget =
    !!totals && dailyBudget > 0 && totals.spent_idr > dailyBudget;
  const budgetContext = !totals
    ? ""
    : dailyBudget > 0
      ? overBudget
        ? `Lewat ${formatRupiah(totals.spent_idr - dailyBudget)} dari budget`
        : `Sisa ${formatRupiah(dailyBudget - totals.spent_idr)} dari budget`
      : isToday
        ? "Total hari ini"
        : "Total di tanggal ini";

  function openPicker(e: React.SyntheticEvent<HTMLInputElement>) {
    try {
      e.currentTarget.showPicker?.();
    } catch {
      // Browser tanpa showPicker tetap bisa mengetik tanggal.
    }
  }

  function rowActions(log: TrackerLog) {
    if (confirmId === log.id) {
      const busy = deletingId === log.id;
      return (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDelete(log.id)}
            aria-label={`Ya, hapus ${log.title}`}
            title="Ya, hapus"
            className="press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral text-white transition-[filter] hover:brightness-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
          <IconButton
            label="Batal hapus"
            disabled={busy}
            onClick={() => setConfirmId(null)}
          >
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      );
    }
    return (
      <div className="flex items-center justify-end gap-2">
        <IconButton label={`Koreksi ${log.title}`} onClick={() => openEditModal(log)}>
          <Edit3 className="h-4 w-4" />
        </IconButton>
        <IconButton
          label={`Hapus ${log.title}`}
          onClick={() => setConfirmId(log.id)}
          className="hover:text-coral"
        >
          <Trash2 className="h-4 w-4" />
        </IconButton>
      </div>
    );
  }

  const filterOptions: { value: SlotFilter; label: string; count: number }[] = [
    { value: "all", label: "Semua", count: rows.length },
    ...SLOTS.map((s) => ({ value: s as SlotFilter, label: SLOT_NAME[s], count: counts.slot[s] })),
  ];
  const kindOptions: { value: KindFilter; label: string; count: number }[] = [
    { value: "all", label: "Semua jenis", count: rows.length },
    ...KINDS.map((k) => ({ value: k as KindFilter, label: KIND_NAME[k], count: counts.kind[k] })),
  ];

  return (
    <AppShell
      title="Catatan makan"
      actionBesideTitle
      action={
        <div className="flex items-center gap-2">
          {/* Below sm: an icon button and a short "Catat" pill so both fit beside the title. */}
          <Button
            variant="secondary"
            onClick={openAutoModal}
            aria-label="Catat otomatis"
            title="Catat otomatis"
            className="max-sm:h-10 max-sm:w-10 max-sm:px-0"
          >
            <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
            <span className="hidden sm:inline">Catat otomatis</span>
          </Button>
          <Button
            variant="primary"
            onClick={openAddModal}
            aria-label="Catat manual"
            className="max-sm:h-10 max-sm:px-4"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="sm:hidden">Catat</span>
            <span className="hidden sm:inline">Catat manual</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Date navigator */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="card-raise inline-flex items-center gap-1 rounded-full bg-surface p-1">
            <button
              type="button"
              disabled={!date}
              onClick={() => setDate((d) => shiftDays(d, -1))}
              aria-label="Hari sebelumnya"
              title="Hari sebelumnya"
              className={NAV_BTN}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="relative rounded-full transition-colors focus-within:ring-2 focus-within:ring-brand hover:bg-ink-50">
              <span
                className="flex h-10 items-center gap-2 px-3 text-sm font-semibold text-ink-950"
                aria-hidden="true"
              >
                <CalendarDays className="h-4 w-4 text-brand" />
                <span className="num whitespace-nowrap">{formatDateID(date)}</span>
              </span>
              <label htmlFor="tracker-date" className="sr-only">
                Pilih tanggal
              </label>
              <input
                id="tracker-date"
                type="date"
                value={date}
                max={todayIso || undefined}
                onChange={(e) => {
                  if (e.target.value) setDate(e.target.value);
                }}
                onClick={openPicker}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openPicker(e);
                  }
                }}
                className="absolute inset-0 h-full w-full cursor-pointer rounded-full opacity-0"
              />
            </div>
            <button
              type="button"
              disabled={!date || (!!todayIso && date >= todayIso)}
              onClick={() => setDate((d) => shiftDays(d, 1))}
              aria-label="Hari berikutnya"
              title="Hari berikutnya"
              className={NAV_BTN}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => todayIso && setDate(todayIso)}
            aria-pressed={isToday}
            disabled={!todayIso}
            className={`press inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
              isToday
                ? "bg-lime text-forest"
                : "bg-surface text-ink-900 ring-1 ring-ink-200 hover:bg-ink-50"
            }`}
          >
            {isToday && <span className="h-1.5 w-1.5 rounded-full bg-forest" aria-hidden="true" />}
            Hari ini
          </button>
        </div>

        {/* Surplus Gizi -> Rekomendasi Lari prompt */}
        {hasSurplus && (
          <div className="card-raise rounded-3xl bg-forest text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-lime">
                {surplusKcal > 0
                  ? `Kalori bersih melewati target +${kcal(surplusKcal)} kkal`
                  : surplusCarbs >= 35
                    ? `Asupan karbo +${kcal(surplusCarbs)} g dari target`
                    : "Asupan lemak di atas target"}
              </p>
              <p className="text-sm text-white/90">
                {burnedToday > 0
                  ? `Kamu sudah bakar ${kcal(burnedToday)} kkal hari ini. `
                  : "Kamu sudah melewati batas kalori hari ini. "}
                {rec && rec.burn_target_kcal > 0
                  ? `Bakar sekitar ${kcal(rec.burn_target_kcal)} kkal lagi lewat jalan cepat atau lari santai, dan kalori bersihmu turun otomatis.`
                  : "Yuk seimbangkan dengan jalan cepat atau lari santai."}
              </p>
            </div>
            <Link
              href="/aktivitas"
              className="press inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-lime px-4 text-xs font-semibold text-forest hover:brightness-95"
            >
              <Footprints className="h-4 w-4" aria-hidden="true" />
              {burnedToday > 0 ? "Lari lagi" : "Mulai lari"}
            </Link>
          </div>
        )}
        {coveredByActivity && (
          <div className="rounded-3xl bg-mint-soft p-4 sm:p-5">
            <p className="text-xs font-semibold text-brand-deep">Sudah imbang berkat gerak</p>
            <p className="mt-0.5 text-sm text-ink-800">
              Makan {kcal(totals?.calories ?? 0)} kkal dikurangi {kcal(burnedToday)} kkal yang kamu
              bakar = kalori bersih {kcal(netKcal)} kkal, kembali di bawah target {kcal(targetKcal)}{" "}
              kkal.
            </p>
          </div>
        )}

        {/* Day totals */}
        {totals ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
            <StatCard
              icon={Flame}
              tint="lime"
              label={burnedToday > 0 ? "Kalori bersih" : "Kalori"}
              value={kcal(netKcal)}
              unit="kkal"
              context={
                burnedToday > 0
                  ? `Makan ${kcal(totals.calories)} · Gerak −${kcal(burnedToday)}`
                  : `${totals.entries} kali makan`
              }
              className="anim-rise max-sm:flex-col max-sm:items-start"
            />
            <StatCard
              icon={Drumstick}
              tint="teal"
              label="Protein"
              value={grams(totals.protein_g)}
              unit="g"
              context={
                totals.entries > 0
                  ? `±${grams(totals.protein_g / totals.entries)} g per makan`
                  : "Belum ada catatan"
              }
              className="anim-rise max-sm:flex-col max-sm:items-start"
              style={{ "--d": "60ms" } as React.CSSProperties}
            />
            <StatCard
              icon={Wheat}
              tint="mint"
              label="Karbo"
              value={grams(totals.carbs_g)}
              unit="g"
              context={`Lemak ${grams(totals.fat_g)} g`}
              className="anim-rise max-sm:flex-col max-sm:items-start"
              style={{ "--d": "120ms" } as React.CSSProperties}
            />
            <StatCard
              icon={Wallet}
              tint={overBudget ? "coral" : "mint"}
              label="Belanja"
              value={formatRupiah(totals.spent_idr)}
              context={budgetContext}
              className="anim-rise max-sm:flex-col max-sm:items-start"
              style={{ "--d": "180ms" } as React.CSSProperties}
            />
          </div>
        ) : (
          loading && (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-[84px] rounded-3xl!" />
              ))}
            </div>
          )
        )}

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-2xl bg-coral-soft px-4 py-3 text-sm text-ink-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
            <span className="min-w-0 flex-1">{error}</span>
            <Button variant="secondary" size="sm" onClick={() => fetchLogs()}>
              Coba lagi
            </Button>
          </div>
        )}

        {/* Food diary */}
        <Card aria-labelledby="diary-title">
          <CardHeader
            title={<span id="diary-title">Buku makan</span>}
            description={
              rows.length > 0
                ? `${rows.length} catatan`
                : undefined
            }
          />

          {loading ? (
            <div className="space-y-2" aria-busy="true" aria-label="Memuat catatan makan">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex h-16 items-center gap-3">
                  <div className="skeleton h-10 w-10 rounded-full!" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-3.5 w-1/2" />
                    <div className="skeleton h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center px-2 pb-2 pt-4 text-center">
              <EmptyIllustration />
              <p className="mt-5 text-[15px] font-semibold text-ink-950">
                Belum ada catatan di tanggal ini
              </p>
              <p className="mt-1 max-w-sm text-sm leading-relaxed text-ink-600">
                Catat makanan pertamamu. Kalori, protein, dan belanjanya langsung
                dihitung.
              </p>
              <Button
                variant="primary"
                className="mt-5"
                onClick={openAddModal}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Catat manual
              </Button>
            </div>
          ) : (
            <div>
              <div className="-mx-5 mb-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
                <Segmented
                  value={filter}
                  onChange={setFilter}
                  options={filterOptions}
                  label="Saring menurut waktu makan"
                  size="sm"
                />
              </div>
              <div className="-mx-5 mb-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
                <Segmented
                  value={kindFilter}
                  onChange={setKindFilter}
                  options={kindOptions}
                  label="Saring menurut jenis makanan"
                  size="sm"
                />
              </div>

              {/* Table head (desktop) */}
              <div
                className={`${BLEED} hidden h-10 items-center gap-x-3 border-b border-ink-100 text-[12px] font-medium text-ink-500 md:grid ${TABLE_COLS}`}
                aria-hidden="true"
              >
                <span>Menu</span>
                <span>Kategori</span>
                <span className="text-right">Kalori</span>
                <span className="text-right">Protein</span>
                <span className="text-right">Harga</span>
                <span className="text-right">Aksi</span>
              </div>

              {visible.length === 0 ? (
                <div className="flex flex-col items-start gap-3 border-b border-ink-100 py-6 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-ink-600">
                    Belum ada catatan{" "}
                    {filtered ? `untuk ${filterLabel}` : ""} pada tanggal ini.
                  </p>
                  <Button variant="ghost" size="sm" onClick={() => {
                      setFilter("all");
                      setKindFilter("all");
                    }}>
                    Lihat semua
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-ink-100 border-b border-ink-100">
                  {visible.map(({ log, slot, kind }) => {
                    const time = formatTimeID(log.eaten_at);
                    const source = SOURCE_LABELS[log.source] || log.source;
                    const confirming = confirmId === log.id;
                    return (
                      <li
                        key={log.id}
                        className={`${BLEED} transition-colors ${
                          confirming ? "bg-coral-soft" : "hover:bg-ink-50"
                        }`}
                      >
                        {/* Mobile: stacked row */}
                        <div className="flex items-start gap-3 py-3.5 md:hidden">
                          <SlotDisc slot={slot} />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-medium text-ink-950">
                              {log.title}
                            </p>
                            <p className="mt-0.5 text-[12px] text-ink-500">
                              {confirming ? (
                                <span className="font-medium text-ink-900">
                                  Hapus catatan ini?
                                </span>
                              ) : (
                                <>
                                  <span className="num">{time}</span> · {source}
                                </>
                              )}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                              <SlotChip slot={slot} />
                              <KindChip kind={kind} />
                              <span className="num text-[12px] text-ink-700">
                                {kcal(log.nutrition.calories)} kkal ·{" "}
                                {grams(log.nutrition.protein_g)} g protein
                              </span>
                            </div>
                            <p className="num mt-1 text-[12px] text-ink-500">
                              Karbo {grams(log.nutrition.carbs_g)} g · lemak{" "}
                              {grams(log.nutrition.fat_g)} g
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-2">
                            <span className="num text-sm font-medium text-ink-950">
                              {formatRupiah(log.price_idr)}
                            </span>
                            {rowActions(log)}
                          </div>
                        </div>

                        {/* Desktop: table row */}
                        <div
                          className={`hidden min-h-16 items-center gap-x-3 py-3 md:grid ${TABLE_COLS}`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <SlotDisc slot={slot} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink-950" title={log.title}>
                                {log.title}
                              </p>
                              <p className="truncate text-[12px] text-ink-500">
                                {confirming ? (
                                  <span className="font-medium text-ink-900">
                                    Hapus catatan ini?
                                  </span>
                                ) : (
                                  <>
                                    <span className="num">{time}</span> · {source} · karbo{" "}
                                    {grams(log.nutrition.carbs_g)} g · lemak{" "}
                                    {grams(log.nutrition.fat_g)} g
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                          <span className="flex flex-col items-start gap-1">
                            <SlotChip slot={slot} />
                            <KindChip kind={kind} />
                          </span>
                          <span className="num text-right text-sm text-ink-950">
                            {kcal(log.nutrition.calories)}
                          </span>
                          <span className="num text-right text-sm text-ink-950">
                            {grams(log.nutrition.protein_g)} g
                          </span>
                          <span className="num text-right text-sm text-ink-950">
                            {formatRupiah(log.price_idr)}
                          </span>
                          {rowActions(log)}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Totals */}
              <div
                className={`${BLEED} flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-4 md:grid md:gap-x-3 ${TABLE_COLS}`}
              >
                <span className="text-[13px] font-semibold text-ink-950 md:col-span-2">
                  {!filtered
                    ? isToday
                      ? "Jumlah hari ini"
                      : "Jumlah tanggal ini"
                    : `Jumlah ${filterLabel}`}
                  <span className="ml-2 font-normal text-ink-500">
                    {shownTotals.entries} catatan
                  </span>
                </span>
                <span className="num text-[13px] text-ink-700 md:hidden">
                  {kcal(shownTotals.calories)} kkal · {grams(shownTotals.protein_g)} g ·{" "}
                  <span className="font-medium text-ink-950">
                    {formatRupiah(shownTotals.spent_idr)}
                  </span>
                </span>
                <span className="num hidden text-right text-sm font-semibold text-ink-950 md:block">
                  {kcal(shownTotals.calories)}
                </span>
                <span className="num hidden text-right text-sm font-semibold text-ink-950 md:block">
                  {grams(shownTotals.protein_g)} g
                </span>
                <span className="num hidden text-right text-sm font-semibold text-ink-950 md:block">
                  {formatRupiah(shownTotals.spent_idr)}
                </span>
                <span className="hidden md:block" />
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Add Manual Modal */}
      {addOpen && (
        <Modal
          id="add-log-title"
          title="Catat makan manual"
          onClose={closeAdd}
        >
          <form onSubmit={handleAddManual} className="space-y-4 p-6">
            <div>
              <label htmlFor="add-title" className={LABEL}>
                Nama makanan
              </label>
              <input
                id="add-title"
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Misal: Roti + Susu UHT"
                className={INPUT}
              />
            </div>
            <MealTimeField
              id="add-time"
              value={newTime}
              onChange={setNewTime}
              isToday={isToday}
              maxTime={modalMaxTime}
              kcal={Number(newCal) || 0}
              pick={newPick}
              onPick={setNewPick}
            />
            <NumberField id="add-price" label="Harga (Rp)" value={newPrice} onChange={setNewPrice} step={500} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField id="add-cal" label="Kalori (kkal)" value={newCal} onChange={setNewCal} required />
              <NumberField id="add-protein" label="Protein (g)" value={newProtein} onChange={setNewProtein} required step="0.1" />
              <NumberField id="add-carbs" label="Karbo (g)" value={newCarbs} onChange={setNewCarbs} required step="0.1" />
              <NumberField id="add-fat" label="Lemak (g)" value={newFat} onChange={setNewFat} required step="0.1" />
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="secondary" className="flex-1" onClick={closeAdd}>
                Batal
              </Button>
              <Button type="submit" variant="primary" className="flex-1" disabled={savingAdd}>
                {savingAdd ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                Simpan
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Modal */}
      {editLog && (
        <Modal
          id="edit-log-title"
          title="Koreksi catatan"
          onClose={closeEdit}
        >
          <form onSubmit={handleSaveEdit} className="space-y-4 p-6">
            <div>
              <label htmlFor="edit-title" className={LABEL}>
                Nama makanan
              </label>
              <input
                id="edit-title"
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className={INPUT}
              />
            </div>
            <MealTimeField
              id="edit-time"
              value={editTime}
              onChange={setEditTime}
              isToday={(editLog.local_date || date) === todayIso}
              maxTime={modalMaxTime}
              kcal={Number(editCal) || 0}
              pick={editPick}
              onPick={setEditPick}
            />
            <NumberField id="edit-price" label="Harga (Rp)" value={editPrice} onChange={setEditPrice} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField id="edit-cal" label="Kalori (kkal)" value={editCal} onChange={setEditCal} />
              <NumberField id="edit-protein" label="Protein (g)" value={editProtein} onChange={setEditProtein} step="0.1" />
              <NumberField id="edit-carbs" label="Karbo (g)" value={editCarbs} onChange={setEditCarbs} step="0.1" />
              <NumberField id="edit-fat" label="Lemak (g)" value={editFat} onChange={setEditFat} step="0.1" />
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="secondary" className="flex-1" onClick={closeEdit}>
                Batal
              </Button>
              <Button type="submit" variant="primary" className="flex-1" disabled={savingEdit}>
                {savingEdit ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                Perbarui
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Auto-log (Food Text AI) Modal */}
      {autoOpen && (
        <Modal
          id="auto-log-title"
          title="Catat otomatis dari teks"
          onClose={() => setAutoOpen(false)}
        >
          <div className="space-y-4 p-6">
            <form onSubmit={handleAnalyzeText} className="space-y-3">
              <div>
                <label htmlFor="tracker-food-text" className={LABEL}>
                  Makanan yang kamu makan
                </label>
                <textarea
                  id="tracker-food-text"
                  rows={3}
                  required
                  value={foodText}
                  onChange={(e) => setFoodText(e.target.value)}
                  placeholder='Contoh: "1 piring nasi goreng pakai telur ceplok, sambal, dan es teh manis"'
                  className="w-full resize-none rounded-2xl bg-ink-50 px-4 py-3 text-sm leading-relaxed text-ink-950 ring-1 ring-inset ring-ink-100 placeholder:text-ink-500 transition focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={textLoading || !foodText.trim()} className="w-full sm:w-auto">
                  {textLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  )}
                  Urai Gizi &amp; Cek Medis
                </Button>
              </div>
            </form>

            {textError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl bg-coral-soft px-4 py-3 text-[13px] leading-relaxed text-ink-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
                <span>{textError}</span>
              </div>
            )}

            {textResult && (
              <div className="space-y-3 border-t border-ink-100 pt-4">
                <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-950 ring-1 ring-amber-200/80">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  {textResult.notice}
                </p>

                <ul className="space-y-2">
                  {textResult.items.map((it, idx) => (
                    <li key={idx} className="space-y-1.5 rounded-2xl bg-ink-50 p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-ink-950">
                            {it.name}{" "}
                            <span className="num font-normal text-ink-500">({it.grams} g)</span>
                          </p>
                          <p className="num text-[12px] text-ink-600">
                            {Math.round(it.nutrition.calories)} kkal · P{" "}
                            {it.nutrition.protein_g.toFixed(1)}g · K{" "}
                            {it.nutrition.carbs_g.toFixed(1)}g · L{" "}
                            {it.nutrition.fat_g.toFixed(1)}g
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-flex h-6 items-center rounded-full px-2 text-[11px] font-medium ${
                              it.source === "database"
                                ? "bg-brand-soft text-brand-deep"
                                : "bg-lime-soft text-ink-800 ring-1 ring-lime-deep/40"
                            }`}
                          >
                            {it.source === "database" ? "TKPI" : "Estimasi"}
                          </span>
                          <MedicalSafeBadge safe={it.medical_safe} compact />
                        </div>
                      </div>
                      <MedicalWarningsList warnings={it.medical_warnings} />
                    </li>
                  ))}
                </ul>

                <div className="tint-mint rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[12px] font-medium text-ink-600">Total estimasi</span>
                    <span className="num text-base font-semibold text-ink-950">
                      {Math.round(textResult.total_nutrition.calories)} kkal · P{" "}
                      {textResult.total_nutrition.protein_g.toFixed(1)}g
                    </span>
                  </div>
                  <MealTimeField
                    id="auto-time"
                    value={textTime}
                    onChange={setTextTime}
                    isToday={isToday}
                    maxTime={modalMaxTime}
                    kcal={textResult.total_nutrition.calories}
                    pick={textPick}
                    onPick={setTextPick}
                    compact
                  />
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label className="flex items-center gap-2 text-[12px] font-medium text-ink-600">
                      Harga Rp
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={textPrice}
                        onChange={(e) => setTextPrice(e.target.value)}
                        className="num h-10 w-28 rounded-full bg-white px-3 text-[13px] font-medium text-ink-950 ring-1 ring-ink-200 focus:outline-none focus:ring-2 focus:ring-brand"
                      />
                    </label>
                    <Button
                      disabled={savingTextLog}
                      onClick={handleConfirmFoodText}
                      className="sm:ml-auto"
                    >
                      {savingTextLog ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      )}
                      Konfirmasi &amp; Catat
                    </Button>
                  </div>
                </div>

                <MedicalDisclaimer text={textResult.disclaimer} />
              </div>
            )}
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
