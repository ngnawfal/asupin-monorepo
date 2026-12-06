"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bookmark, BookOpen, Clock, Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABELS } from "@/lib/format";
import type { EducationTip } from "@/lib/types";

const CATEGORIES = [
  { code: "", label: "Semua" },
  { code: "warteg_hacks", label: "Trik Warteg" },
  { code: "maag_gerd", label: "Maag / GERD" },
  { code: "diet_hemat", label: "Diet Hemat" },
  { code: "protein_hemat", label: "Protein Hemat" },
];

export default function EdukasiPage() {
  const { isAuthenticated, authReady, toast } = useApp();

  const [tab, setTab] = useState<"all" | "bookmarks">("all");
  const [category, setCategory] = useState("");
  const [tips, setTips] = useState<EducationTip[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchTips = useCallback(
    async (cursor?: string) => {
      if (cursor) setLoadingMore(true);
      else setLoading(true);
      try {
        if (tab === "bookmarks") {
          const res = await api.getEducationBookmarks();
          setTips(res.items);
          setNextCursor(null);
        } else {
          const res = await api.getEducationTips({
            category: category || undefined,
            limit: 10,
            cursor,
          });
          setTips((prev) => (cursor ? [...prev, ...res.items] : res.items));
          setNextCursor(res.next_cursor);
        }
      } catch (err) {
        toast(
          err instanceof ApiError ? err.message : "Gagal memuat tips edukasi.",
          "error"
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [category, tab, toast]
  );

  useEffect(() => {
    if (authReady && isAuthenticated) {
      fetchTips();
    }
  }, [authReady, isAuthenticated, fetchTips]);

  async function toggleBookmark(tip: EducationTip) {
    setTogglingId(tip.id);
    try {
      if (tip.bookmarked) {
        await api.unbookmarkTip(tip.id);
        if (tab === "bookmarks") {
          setTips((prev) => prev.filter((t) => t.id !== tip.id));
        } else {
          setTips((prev) =>
            prev.map((t) =>
              t.id === tip.id ? { ...t, bookmarked: false } : t
            )
          );
        }
        toast("Tips dihapus dari tersimpan.", "info");
      } else {
        await api.bookmarkTip(tip.id);
        setTips((prev) =>
          prev.map((t) => (t.id === tip.id ? { ...t, bookmarked: true } : t))
        );
        toast("Tips disimpan ke bookmark!", "success");
      }
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal mengubah bookmark.",
        "error"
      );
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <AppShell
      title="Edukasi Gizi"
      subtitle="Tips singkat yang dipersonalisasi sesuai kondisi medis dan tujuan gizimu."
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="bg-white rounded-2xl border border-emerald-100 p-1.5 inline-flex gap-1 self-start">
            <button
              type="button"
              onClick={() => setTab("all")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === "all"
                  ? "bg-[#1b7a56] text-white"
                  : "text-emerald-900 hover:bg-emerald-50"
              }`}
            >
              Untukmu
            </button>
            <button
              type="button"
              onClick={() => setTab("bookmarks")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === "bookmarks"
                  ? "bg-[#1b7a56] text-white"
                  : "text-emerald-900 hover:bg-emerald-50"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Tersimpan
            </button>
          </div>

          {tab === "all" && (
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setCategory(c.code)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    category === c.code
                      ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-2 text-emerald-800">
            <Loader2 className="h-7 w-7 animate-spin text-[#1b7a56]" />
            <p className="text-sm">Memuat tips edukasi...</p>
          </div>
        ) : tips.length === 0 ? (
          <div className="bg-white rounded-2xl border border-emerald-100 p-10 text-center space-y-2">
            <BookOpen className="h-10 w-10 text-emerald-300 mx-auto" />
            <p className="font-bold text-emerald-950">
              {tab === "bookmarks"
                ? "Belum ada tips yang kamu simpan"
                : "Tidak ada tips untuk kategori ini"}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tips.map((tip) => (
                <article
                  key={tip.id}
                  className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#1b7a56] text-[11px] font-semibold">
                          {CATEGORY_LABELS[tip.category] || tip.category}
                        </span>
                        {tip.relevance >= 2 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                            Relevan Untukmu
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={togglingId === tip.id}
                        onClick={() => toggleBookmark(tip)}
                        className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                          tip.bookmarked
                            ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                            : "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        }`}
                      >
                        <Bookmark className="h-4 w-4" />
                      </button>
                    </div>

                    <h3 className="font-bold text-emerald-950 text-base leading-snug">
                      {tip.title}
                    </h3>
                    <p className="text-sm text-emerald-900/80 leading-relaxed">
                      {tip.body_md}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-emerald-50 flex items-center gap-1.5 text-xs text-emerald-700">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Bacaan {tip.read_seconds} detik</span>
                  </div>
                </article>
              ))}
            </div>

            {nextCursor && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => fetchTips(nextCursor)}
                  className="px-5 py-2.5 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-sm font-semibold text-[#1b7a56] inline-flex items-center gap-2 cursor-pointer"
                >
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                  Muat Lebih Banyak
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
