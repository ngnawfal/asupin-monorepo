"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Drumstick,
  Edit3,
  Flame,
  Loader2,
  Plus,
  Trash2,
  Wallet,
  Wheat,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader, Eyebrow, KpiTile, SlotChip } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { api, ApiError } from "@/lib/api";
import {
  formatDateID,
  formatRupiah,
  formatTimeID,
  getTodayISO,
} from "@/lib/format";
import type { TrackerLog, TrackerLogsResponse } from "@/lib/types";

const SOURCE_LABELS: Record<string, string> = {
  menu: "Menu warung",
  manual: "Manual",
  scan: "Scan foto",
  plan: "Tanggal Tua",
};

/** Desktop diary columns: waktu, kategori, menu, kalori, protein, harga, aksi. */
const DIARY_COLS =
  "md:grid-cols-[48px_116px_minmax(0,1fr)_64px_64px_88px_96px]";

const INPUT =
  "w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2 text-sm text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const ICON_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-xl text-ink-500 hover:bg-ink-50 hover:text-ink-950 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50";

/** Display-only meal slot, read from the local hour the food was eaten. */
function slotFromTime(iso: string): string {
  const h = new Date(iso).getHours();
  if (Number.isNaN(h) || h >= 21) return "Camilan";
  if (h < 11) return "Pagi";
  if (h < 15) return "Siang";
  return "Malam";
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
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-ink-800">
        {label}
      </label>
      <input
        id={id}
        type="number"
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
  onClose,
  children,
}: {
  id: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-ink-950/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="anim-rise relative w-full max-w-md overflow-hidden rounded-2xl border border-ink-100 bg-surface shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <h3 id={id} className="text-base font-medium text-ink-950">
            {title}
          </h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className={ICON_BTN}>
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function TrackerPage() {
  const { isAuthenticated, authReady, toast } = useApp();

  const [date, setDate] = useState("");
  const [todayIso, setTodayIso] = useState("");
  const [data, setData] = useState<TrackerLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
  const [newPrice, setNewPrice] = useState("10000");
  const [newCal, setNewCal] = useState("400");
  const [newProtein, setNewProtein] = useState("15");
  const [newCarbs, setNewCarbs] = useState("50");
  const [newFat, setNewFat] = useState("12");
  const [savingAdd, setSavingAdd] = useState(false);

  // Edit modal
  const [editLog, setEditLog] = useState<TrackerLog | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCal, setEditCal] = useState("");
  const [editProtein, setEditProtein] = useState("");
  const [editCarbs, setEditCarbs] = useState("");
  const [editFat, setEditFat] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTrackerLogs(date);
      setData(res);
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

  async function handleAddManual(e: React.FormEvent) {
    e.preventDefault();
    setSavingAdd(true);
    try {
      await api.logMeal({
        source: "manual",
        title: newTitle.trim(),
        price_idr: Number(newPrice) || 0,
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

  function openEditModal(log: TrackerLog) {
    setEditLog(log);
    setEditTitle(log.title);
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

  const isToday = !!todayIso && date === todayIso;
  const totals = data?.totals;

  function rowActions(log: TrackerLog) {
    if (confirmId === log.id) {
      const busy = deletingId === log.id;
      return (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDelete(log.id)}
            aria-label={`Ya, hapus ${log.title}`}
            className="inline-flex h-8 items-center gap-1 rounded-xl bg-red-50 px-2.5 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Hapus
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmId(null)}
            aria-label="Batal hapus"
            className={ICON_BTN}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      );
    }
    return (
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => openEditModal(log)}
          title="Koreksi"
          aria-label={`Koreksi ${log.title}`}
          className={ICON_BTN}
        >
          <Edit3 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setConfirmId(log.id)}
          title="Hapus"
          aria-label={`Hapus ${log.title}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-ink-500 hover:bg-red-50 hover:text-red-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <AppShell
      title="Catatan makan"
      subtitle="Apa yang kamu makan, berapa gizinya, berapa harganya."
      action={
        <div className="flex flex-wrap gap-2">
          <Link
            href="/asisten?tab=text"
            className="press inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-surface px-3.5 py-2.5 text-xs font-medium text-ink-900 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Bot className="h-4 w-4 text-ink-500" />
            Catat lewat teks
          </Link>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="press inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-xs font-medium text-white hover:bg-brand-deep cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            Catat manual
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Date navigation */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Eyebrow>{isToday ? "Hari ini" : "Tanggal dipilih"}</Eyebrow>
            <p className="mt-1 text-lg font-medium tracking-[-0.01em] text-ink-950">
              {formatDateID(date)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-ink-200 bg-surface p-1">
              <button
                type="button"
                disabled={!date}
                onClick={() => setDate((d) => shiftDays(d, -1))}
                aria-label="Hari sebelumnya"
                className={ICON_BTN}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <label htmlFor="tracker-date" className="sr-only">
                Pilih tanggal
              </label>
              <input
                id="tracker-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="num rounded-lg bg-transparent px-1.5 py-1 font-mono text-[13px] text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <button
                type="button"
                disabled={!date || (!!todayIso && date >= todayIso)}
                onClick={() => setDate((d) => shiftDays(d, 1))}
                aria-label="Hari berikutnya"
                className={ICON_BTN}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {todayIso && date !== todayIso && (
              <button
                type="button"
                onClick={() => setDate(todayIso)}
                className="press rounded-xl px-3 py-2 text-xs font-medium text-brand hover:bg-brand-soft cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                Hari ini
              </button>
            )}
          </div>
        </div>

        {/* Day totals */}
        {totals ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiTile
              icon={Flame}
              tone="kunyit"
              label="Kalori"
              value={kcal(totals.calories)}
              unit="kkal"
              context={`${totals.entries} kali makan`}
              className="max-sm:flex-col"
            />
            <KpiTile
              icon={Drumstick}
              tone="tempe"
              label="Protein"
              value={grams(totals.protein_g)}
              unit="g"
              context={
                totals.entries > 0
                  ? `±${grams(totals.protein_g / totals.entries)} g per makan`
                  : "Belum ada catatan"
              }
              className="max-sm:flex-col"
            />
            <KpiTile
              icon={Wheat}
              tone="daun"
              label="Karbo"
              value={grams(totals.carbs_g)}
              unit="g"
              context={`Lemak ${grams(totals.fat_g)} g`}
              className="max-sm:flex-col"
            />
            <KpiTile
              icon={Wallet}
              tone="sambal"
              label="Belanja"
              value={formatRupiah(totals.spent_idr)}
              context={isToday ? "Total hari ini" : "Total di tanggal ini"}
              className="max-sm:flex-col"
            />
          </div>
        ) : (
          loading && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-[92px] rounded-2xl!" />
              ))}
            </div>
          )
        )}

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Food diary */}
        <Card aria-labelledby="diary-title">
          <CardHeader
            title={<span id="diary-title">Buku makan</span>}
            description={
              data && data.logs.length > 0
                ? `${data.logs.length} catatan. Kategori dibaca dari jam makan.`
                : undefined
            }
          />

          {loading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Memuat catatan makan">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-12" />
              ))}
            </div>
          ) : !data || data.logs.length === 0 ? (
            <div className="flex flex-col items-start gap-3 border-t border-ink-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink-700">
                Belum ada catatan makan di tanggal ini.
              </p>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="press inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3.5 py-2 text-xs font-medium text-ink-900 hover:bg-ink-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <Plus className="h-4 w-4 text-brand" />
                Catat manual
              </button>
            </div>
          ) : (
            <div>
              <div
                className={`hidden gap-x-3 border-b border-ink-200 pb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500 md:grid ${DIARY_COLS}`}
                aria-hidden="true"
              >
                <span>Waktu</span>
                <span>Kategori</span>
                <span>Menu</span>
                <span className="text-right">Kalori</span>
                <span className="text-right">Protein</span>
                <span className="text-right">Harga</span>
                <span className="text-right">Aksi</span>
              </div>

              <ul className="divide-y divide-ink-100">
                {data.logs.map((log) => {
                  const slot = slotFromTime(log.eaten_at);
                  const time = formatTimeID(log.eaten_at);
                  const meta = `${SOURCE_LABELS[log.source] || log.source} · karbo ${grams(log.nutrition.carbs_g)} g · lemak ${grams(log.nutrition.fat_g)} g`;
                  return (
                    <li key={log.id} className="py-3.5">
                      {/* Mobile: stacked compact row */}
                      <div className="flex items-start gap-3 md:hidden">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <SlotChip slot={slot} />
                            <span className="num font-mono text-xs text-ink-500">
                              {time}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-ink-950">
                            {log.title}
                          </p>
                          <p className="num mt-0.5 flex flex-wrap justify-between gap-x-3 font-mono text-xs text-ink-700">
                            <span>
                              {kcal(log.nutrition.calories)} kkal ·{" "}
                              {grams(log.nutrition.protein_g)} g protein
                            </span>
                            <span className="text-ink-950">{formatRupiah(log.price_idr)}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-ink-500">{meta}</p>
                        </div>
                        <div className="shrink-0">{rowActions(log)}</div>
                      </div>

                      {/* Desktop: diary row */}
                      <div className={`hidden items-center gap-x-3 md:grid ${DIARY_COLS}`}>
                        <span className="num font-mono text-[13px] text-ink-700">
                          {time}
                        </span>
                        <span>
                          <SlotChip slot={slot} />
                        </span>
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-sm font-medium text-ink-950">
                            {log.title}
                          </p>
                          <p className="truncate text-xs text-ink-500">{meta}</p>
                        </div>
                        <span className="num text-right font-mono text-[13px] text-ink-950">
                          {kcal(log.nutrition.calories)}
                        </span>
                        <span className="num text-right font-mono text-[13px] text-ink-950">
                          {grams(log.nutrition.protein_g)} g
                        </span>
                        <span className="num text-right font-mono text-[13px] text-ink-950">
                          {formatRupiah(log.price_idr)}
                        </span>
                        {rowActions(log)}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {totals && (
                <div
                  className={`hidden items-center gap-x-3 border-t border-dashed border-ink-200 pt-3 md:grid ${DIARY_COLS}`}
                >
                  <span className="col-span-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">
                    Jumlah
                  </span>
                  <span className="num text-right font-mono text-[13px] font-medium text-ink-950">
                    {kcal(totals.calories)}
                  </span>
                  <span className="num text-right font-mono text-[13px] font-medium text-ink-950">
                    {grams(totals.protein_g)} g
                  </span>
                  <span className="num text-right font-mono text-[13px] font-medium text-ink-950">
                    {formatRupiah(totals.spent_idr)}
                  </span>
                  <span />
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Add Manual Modal */}
      {addOpen && (
        <Modal id="add-log-title" title="Catat makan manual" onClose={() => setAddOpen(false)}>
          <form onSubmit={handleAddManual} className="space-y-3.5 p-5">
            <div>
              <label htmlFor="add-title" className="mb-1 block text-xs font-medium text-ink-800">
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
            <NumberField id="add-price" label="Harga (Rp)" value={newPrice} onChange={setNewPrice} step={500} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField id="add-cal" label="Kalori (kkal)" value={newCal} onChange={setNewCal} required />
              <NumberField id="add-protein" label="Protein (g)" value={newProtein} onChange={setNewProtein} required step="0.1" />
              <NumberField id="add-carbs" label="Karbo (g)" value={newCarbs} onChange={setNewCarbs} required step="0.1" />
              <NumberField id="add-fat" label="Lemak (g)" value={newFat} onChange={setNewFat} required step="0.1" />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="flex-1 rounded-xl border border-ink-200 py-2.5 text-xs font-medium text-ink-900 hover:bg-ink-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingAdd}
                className="press flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-xs font-medium text-white hover:bg-brand-deep cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {savingAdd ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Simpan
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Modal */}
      {editLog && (
        <Modal id="edit-log-title" title="Koreksi catatan" onClose={() => setEditLog(null)}>
          <form onSubmit={handleSaveEdit} className="space-y-3.5 p-5">
            <div>
              <label htmlFor="edit-title" className="mb-1 block text-xs font-medium text-ink-800">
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
            <NumberField id="edit-price" label="Harga (Rp)" value={editPrice} onChange={setEditPrice} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField id="edit-cal" label="Kalori (kkal)" value={editCal} onChange={setEditCal} />
              <NumberField id="edit-protein" label="Protein (g)" value={editProtein} onChange={setEditProtein} step="0.1" />
              <NumberField id="edit-carbs" label="Karbo (g)" value={editCarbs} onChange={setEditCarbs} step="0.1" />
              <NumberField id="edit-fat" label="Lemak (g)" value={editFat} onChange={setEditFat} step="0.1" />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditLog(null)}
                className="flex-1 rounded-xl border border-ink-200 py-2.5 text-xs font-medium text-ink-900 hover:bg-ink-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="press flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-xs font-medium text-white hover:bg-brand-deep cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {savingEdit ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Perbarui
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
