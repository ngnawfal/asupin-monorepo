"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Calendar,
  Check,
  Edit3,
  Flame,
  Loader2,
  Plus,
  Trash2,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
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
  menu: "Menu Warung",
  manual: "Manual",
  scan: "Scan Foto",
  plan: "Tanggal Tua",
};

export default function TrackerPage() {
  const { isAuthenticated, authReady, toast } = useApp();

  const [date, setDate] = useState("");
  const [todayIso, setTodayIso] = useState("");
  const [data, setData] = useState<TrackerLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const today = getTodayISO();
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

  return (
    <AppShell
      title="Catatan Makan (Tracker)"
      subtitle="Pantau asupan gizi dan pengeluaran makanmu setiap hari."
      action={
        <div className="flex flex-wrap gap-2">
          <Link
            href="/asisten?tab=text"
            className="px-3.5 py-2.5 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Bot className="h-4 w-4 text-[#1b7a56]" />
            Catat via Teks AI
          </Link>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Catat Manual
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Date Selector & Totals */}
        <div className="bg-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
              <Calendar className="h-4 w-4 text-[#1b7a56]" />
              <span>{formatDateID(date)}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-xl border border-emerald-200 px-3 py-2 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
              />
              {todayIso && date !== todayIso && (
                <button
                  type="button"
                  onClick={() => setDate(todayIso)}
                  className="px-3 py-2 rounded-xl bg-emerald-50 text-[#1b7a56] text-xs font-semibold cursor-pointer"
                >
                  Hari Ini
                </button>
              )}
            </div>
          </div>

          {data && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3">
                <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                  <Flame className="h-3 w-3 text-[#1b7a56]" /> Kalori
                </p>
                <p className="text-lg font-bold text-emerald-950 mt-0.5">
                  {Math.round(data.totals.calories)}{" "}
                  <span className="text-xs font-normal">kkal</span>
                </p>
              </div>
              <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3">
                <p className="text-[11px] text-emerald-700 font-medium">
                  Protein
                </p>
                <p className="text-lg font-bold text-emerald-950 mt-0.5">
                  {data.totals.protein_g.toFixed(1)}{" "}
                  <span className="text-xs font-normal">g</span>
                </p>
              </div>
              <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3">
                <p className="text-[11px] text-emerald-700 font-medium">
                  Karbo
                </p>
                <p className="text-lg font-bold text-emerald-950 mt-0.5">
                  {data.totals.carbs_g.toFixed(1)}{" "}
                  <span className="text-xs font-normal">g</span>
                </p>
              </div>
              <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3">
                <p className="text-[11px] text-emerald-700 font-medium">
                  Lemak
                </p>
                <p className="text-lg font-bold text-emerald-950 mt-0.5">
                  {data.totals.fat_g.toFixed(1)}{" "}
                  <span className="text-xs font-normal">g</span>
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 col-span-2">
                <p className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1">
                  <Wallet className="h-3 w-3 text-[#1b7a56]" /> Total Pengeluaran
                </p>
                <p className="text-lg font-bold text-[#1b7a56] mt-0.5">
                  {formatRupiah(data.totals.spent_idr)}{" "}
                  <span className="text-xs font-normal text-emerald-800">
                    ({data.totals.entries} makan)
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-2 text-emerald-800">
            <Loader2 className="h-7 w-7 animate-spin text-[#1b7a56]" />
            <p className="text-sm">Memuat catatan makan...</p>
          </div>
        ) : !data || data.logs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-emerald-100 p-10 text-center space-y-2">
            <UtensilsCrossed className="h-10 w-10 text-emerald-300 mx-auto" />
            <p className="font-bold text-emerald-950">
              Belum ada catatan makan di tanggal ini
            </p>
            <p className="text-xs text-emerald-700">
              Catat makanan dari halaman Rekomendasi, LokaMakan, atau tombol
              Catat Manual di atas.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.logs.map((log) => (
              <div
                key={log.id}
                className="bg-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#1b7a56] text-[11px] font-semibold">
                      {SOURCE_LABELS[log.source] || log.source}
                    </span>
                    <span className="text-xs text-emerald-700">
                      {formatTimeID(log.eaten_at)}
                    </span>
                  </div>
                  <h3 className="font-bold text-emerald-950 text-base">
                    {log.title}
                  </h3>
                  <p className="text-xs text-emerald-800/80">
                    <strong>{Math.round(log.nutrition.calories)} kkal</strong> ·
                    Protein {log.nutrition.protein_g.toFixed(1)}g · Karbo{" "}
                    {log.nutrition.carbs_g.toFixed(1)}g · Lemak{" "}
                    {log.nutrition.fat_g.toFixed(1)}g
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-emerald-50">
                  <span className="text-base font-bold text-[#1b7a56]">
                    {formatRupiah(log.price_idr)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(log)}
                      title="Koreksi"
                      className="p-2 rounded-xl border border-emerald-200 hover:bg-emerald-50 text-emerald-800 cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === log.id}
                      onClick={() => handleDelete(log.id)}
                      title="Hapus"
                      className="p-2 rounded-xl border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === log.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Manual Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px]"
            onClick={() => setAddOpen(false)}
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-emerald-100 flex items-center justify-between bg-emerald-50/50">
              <h3 className="font-bold text-emerald-950">Catat Makan Manual</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddManual} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Nama Makanan *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Misal: Roti + Susu UHT"
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Harga (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Kalori (kkal) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={newCal}
                    onChange={(e) => setNewCal(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Protein (g) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.1"
                    value={newProtein}
                    onChange={(e) => setNewProtein(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Karbo (g) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.1"
                    value={newCarbs}
                    onChange={(e) => setNewCarbs(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Lemak (g) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.1"
                    value={newFat}
                    onChange={(e) => setNewFat(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-emerald-200 text-xs font-semibold text-emerald-900 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAdd}
                  className="flex-1 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingAdd ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px]"
            onClick={() => setEditLog(null)}
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-emerald-100 flex items-center justify-between bg-emerald-50/50">
              <h3 className="font-bold text-emerald-950">Koreksi Catatan</h3>
              <button
                type="button"
                onClick={() => setEditLog(null)}
                className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Nama Makanan
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Harga (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Kalori (kkal)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editCal}
                    onChange={(e) => setEditCal(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Protein (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={editProtein}
                    onChange={(e) => setEditProtein(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Karbo (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={editCarbs}
                    onChange={(e) => setEditCarbs(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Lemak (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={editFat}
                    onChange={(e) => setEditFat(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditLog(null)}
                  className="flex-1 py-2.5 rounded-xl border border-emerald-200 text-xs font-semibold text-emerald-900 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingEdit ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  Perbarui
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
