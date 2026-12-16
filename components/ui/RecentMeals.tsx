"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, RotateCcw, UtensilsCrossed } from "lucide-react";
import { Button, ButtonLink, Card } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { api, ApiError } from "@/lib/api";
import { formatRupiah, formatTimeID, getTodayISO } from "@/lib/format";
import type { TrackerLog } from "@/lib/types";

const LIMIT = 3;
/** How many days back to look when today has fewer than three entries. */
const DAYS_BACK = 3;

function isoDaysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function whenLabel(log: TrackerLog): string {
  const time = formatTimeID(log.eaten_at);
  const today = getTodayISO();
  if (log.local_date === today) return time;
  if (log.local_date === isoDaysAgo(1)) return `Kemarin ${time}`;
  const d = new Date(log.eaten_at);
  return `${d.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} ${time}`;
}

/**
 * The last few meals the user logged, newest first, each with a one-tap "Catat lagi"
 * that logs the same title, price and nutrition again for right now.
 * Reads the existing /tracker/logs endpoint day by day (today, then the days before).
 */
export function RecentMeals({
  refreshKey,
  onLogged,
  className = "",
}: {
  refreshKey?: number;
  onLogged?: () => void;
  className?: string;
}) {
  const { toast } = useApp();
  const [items, setItems] = useState<TrackerLog[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const dates = Array.from({ length: DAYS_BACK }, (_, i) => isoDaysAgo(i));
    const settled = await Promise.allSettled(
      dates.map((d) => api.getTrackerLogs(d))
    );
    const seen = new Set<string>();
    const out: TrackerLog[] = [];
    let anyOk = false;
    for (const res of settled) {
      if (res.status !== "fulfilled") continue;
      anyOk = true;
      const sorted = [...res.value.logs].sort((a, b) =>
        b.eaten_at.localeCompare(a.eaten_at)
      );
      for (const log of sorted) {
        if (seen.has(log.id)) continue;
        seen.add(log.id);
        out.push(log);
        if (out.length >= LIMIT) break;
      }
      if (out.length >= LIMIT) break;
    }
    setFailed(!anyOk);
    setItems(out);
  }, []);

  useEffect(() => {
    // Defer to a microtask so the effect body itself sets no state.
    void Promise.resolve().then(load);
  }, [load, refreshKey]);

  async function relog(log: TrackerLog) {
    setBusyId(log.id);
    try {
      await api.logMeal({
        source: "manual",
        title: log.title.slice(0, 120),
        price_idr: log.price_idr,
        nutrition: log.nutrition,
      });
      toast(`${log.title} dicatat lagi.`, "success");
      onLogged?.();
      load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "Gagal mencatat ulang.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card tight aria-labelledby="recent-meals-title" className={`sm:p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-meals-title" className="text-[15px] font-semibold text-ink-950">
          Terakhir dicatat
        </h2>
        <Link
          href="/tracker"
          className="inline-flex items-center gap-1 rounded-full text-[13px] font-semibold text-brand-deep hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          Semua catatan
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {items === null ? (
        <div className="mt-3 space-y-2" aria-busy="true" aria-label="Memuat catatan terakhir">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-12 items-center gap-3">
              <div className="skeleton h-9 w-9 rounded-full!" />
              <div className="flex-1 space-y-1.5">
                <div className="skeleton h-3 w-1/2" />
                <div className="skeleton h-2.5 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-ink-50 px-4 py-3">
          <p className="text-[13px] text-ink-600">
            {failed ? "Catatan makan belum bisa dimuat." : "Belum ada catatan makan."}
          </p>
          {failed ? (
            <Button size="sm" variant="secondary" onClick={load}>
              Coba lagi
            </Button>
          ) : (
            <ButtonLink href="/tracker" size="sm" variant="secondary">
              Catat makan
            </ButtonLink>
          )}
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-ink-100">
          {items.map((log) => (
            <li key={log.id} className="flex items-center gap-3 py-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-deep"
                aria-hidden="true"
              >
                <UtensilsCrossed className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-950">{log.title}</p>
                <p className="num truncate text-[12px] text-ink-500">
                  {whenLabel(log)} · {Math.round(log.nutrition.calories)} kkal
                  {log.price_idr > 0 ? ` · ${formatRupiah(log.price_idr)}` : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="shrink-0 gap-1.5"
                disabled={busyId !== null}
                onClick={() => relog(log)}
                aria-label={`Catat lagi ${log.title}`}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {busyId === log.id ? "Mencatat…" : "Catat lagi"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
