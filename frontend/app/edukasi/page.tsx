"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Clock,
  Dumbbell,
  HeartPulse,
  Loader2,
  Sparkles,
  Store,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button, IconButton, Segmented } from "@/components/ds";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABELS } from "@/lib/format";
import type { EducationTip } from "@/lib/types";

const CATEGORIES = [
  { code: "", label: "Semua" },
  ...Object.entries(CATEGORY_LABELS).map(([code, label]) => ({ code, label })),
];

/** Renders lightweight tip Markdown (**bold** + `- ` bullet lists) safely without raw HTML. */
function TipBody({ text }: { text: string }) {
  const renderInline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
        <strong key={idx} className="font-semibold text-ink-900">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );

  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyPrefix}`} className="list-disc space-y-1 pl-5">
        {listItems.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((raw, idx) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      flushList(idx);
      return;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("• ")) {
      listItems.push(trimmed.slice(2).trim());
    } else {
      flushList(idx);
      blocks.push(<p key={`p-${idx}`}>{renderInline(trimmed)}</p>);
    }
  });
  flushList(lines.length);

  return <div className="mt-2 flex-1 space-y-2 text-sm leading-relaxed text-ink-600">{blocks}</div>;
}

/** Same icon and tint for the same category everywhere on the page. */
const CATEGORY_LOOK: Record<string, { icon: LucideIcon; tint: string }> = {
  warteg_hacks: { icon: Store, tint: "tint-lime" },
  maag_gerd: { icon: HeartPulse, tint: "tint-teal" },
  diet_hemat: { icon: Wallet, tint: "tint-mint" },
  protein_hemat: { icon: Dumbbell, tint: "tint-sky" },
};
const DEFAULT_LOOK = { icon: BookOpen, tint: "tint-mint" };

type View = "all" | "bookmarks";

export default function EdukasiPage() {
  const { isAuthenticated, authReady, toast } = useApp();

  const [tab, setTab] = useState<View>("all");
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
      // eslint-disable-next-line react-hooks/set-state-in-effect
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
    <AppShell title="Edukasi Gizi">
      <div className="space-y-5">
        <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Segmented<View>
            label="Tampilan tips"
            value={tab}
            onChange={setTab}
            className="self-start"
            options={[
              {
                value: "all",
                label: (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Untukmu
                  </>
                ),
              },
              {
                value: "bookmarks",
                label: (
                  <>
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                    Tersimpan
                  </>
                ),
              },
            ]}
          />

          {tab === "all" && (
            <div
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden [&>*]:shrink-0"
              role="group"
              aria-label="Kategori tips"
            >
              {CATEGORIES.map((c) => {
                const active = category === c.code;
                return (
                  <button
                    key={c.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(c.code)}
                    className={`press inline-flex h-9 items-center whitespace-nowrap rounded-full px-4 text-[13px] font-semibold max-sm:h-8 max-sm:px-3.5 max-sm:text-[12.5px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
                      active
                        ? "bg-forest text-white"
                        : "bg-surface text-ink-700 ring-1 ring-ink-100 hover:bg-ink-50 hover:text-ink-900"
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {loading ? (
          <div
            className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
            aria-busy="true"
            aria-label="Memuat tips edukasi"
          >
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-3xl bg-surface p-5 card-raise sm:p-6">
                <div className="flex items-center gap-3">
                  <div className="skeleton h-11 w-11 rounded-full!" />
                  <div className="skeleton h-4 w-28" />
                </div>
                <div className="skeleton mt-5 h-5 w-3/4" />
                <div className="skeleton mt-3 h-3.5 w-full" />
                <div className="skeleton mt-2 h-3.5 w-5/6" />
                <div className="skeleton mt-6 h-7 w-32 rounded-full!" />
              </div>
            ))}
          </div>
        ) : tips.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl bg-surface px-6 py-12 text-center card-raise">
            <span className="hatch flex h-16 w-16 items-center justify-center rounded-full text-ink-500">
              {tab === "bookmarks" ? (
                <Bookmark className="h-6 w-6" aria-hidden="true" />
              ) : (
                <BookOpen className="h-6 w-6" aria-hidden="true" />
              )}
            </span>
            <p className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
              {tab === "bookmarks"
                ? "Belum ada tips yang kamu simpan"
                : "Tidak ada tips untuk kategori ini"}
            </p>
            <p className="mt-1 max-w-sm text-sm text-ink-600">
              {tab === "bookmarks"
                ? "Tekan ikon simpan di kartu tips supaya gampang dibaca lagi nanti."
                : "Coba lihat semua kategori dulu."}
            </p>
            <Button
              className="mt-5"
              onClick={() => (tab === "bookmarks" ? setTab("all") : setCategory(""))}
            >
              {tab === "bookmarks" ? "Lihat tips untukmu" : "Lihat semua tips"}
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {tips.map((tip, i) => {
                const look = CATEGORY_LOOK[tip.category] ?? DEFAULT_LOOK;
                const Icon = look.icon;
                return (
                  <article
                    key={tip.id}
                    className="anim-rise flex flex-col rounded-3xl bg-surface p-5 card-raise sm:p-6"
                    style={{ "--d": `${Math.min(i, 6) * 50}ms` } as React.CSSProperties}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-forest ${look.tint}`}
                        aria-hidden="true"
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <p className="truncate text-[12px] font-medium text-ink-600">
                          {CATEGORY_LABELS[tip.category] || tip.category}
                        </p>
                        {tip.relevance >= 2 && (
                          <span className="mt-1 inline-flex h-6 items-center gap-1 rounded-full bg-lime px-2.5 text-[11px] font-semibold text-forest">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Relevan untukmu
                          </span>
                        )}
                      </div>
                      <IconButton
                        label={tip.bookmarked ? "Hapus dari tersimpan" : "Simpan tips"}
                        active={tip.bookmarked}
                        aria-pressed={tip.bookmarked}
                        disabled={togglingId === tip.id}
                        onClick={() => toggleBookmark(tip)}
                        className="disabled:opacity-60"
                      >
                        {togglingId === tip.id ? (
                          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        ) : (
                          <Bookmark
                            className="h-4 w-4"
                            fill={tip.bookmarked ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                        )}
                      </IconButton>
                    </div>

                    <h3 className="mt-4 text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink-950">
                      {tip.title}
                    </h3>
                    <TipBody text={tip.body_md} />

                    <div className="mt-5">
                      <span className="num inline-flex h-7 items-center gap-1.5 rounded-full bg-ink-50 px-3 text-[12px] font-medium text-ink-600">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Bacaan {tip.read_seconds} detik
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>

            {nextCursor && (
              <div className="flex justify-center pt-1">
                <Button variant="secondary" disabled={loadingMore} onClick={() => fetchTips(nextCursor)}>
                  {loadingMore && (
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  )}
                  Muat lebih banyak
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
