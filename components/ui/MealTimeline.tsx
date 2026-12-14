"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Cookie,
  Moon,
  RefreshCw,
  Sun,
  Sunrise,
  type LucideIcon,
} from "lucide-react";
import { buttonClass, ButtonLink, Card, CardHeader, SLOT_TONE, TONE } from "@/components/ds";
import { api } from "@/lib/api";
import { getTodayISO } from "@/lib/format";
import type { ReminderDto, TrackerLog } from "@/lib/types";

/** Visible day on the axis, in local hours. */
const START = 6;
const END = 22;
const SPAN = END - START;
/** Every pill spans five hours of the axis; lanes keep pills from overlapping. */
const PILL_HOURS = 5;
const AXIS_H = 28;
const LANE_H = 52;
const NOW_H = 30;
const TICKS = Array.from({ length: SPAN / 2 + 1 }, (_, i) => START + i * 2);

const SLOT_LABEL: Record<string, string> = {
  Pagi: "Sarapan",
  Siang: "Makan siang",
  Malam: "Makan malam",
  Camilan: "Camilan",
};
const SLOT_ICON: Record<string, LucideIcon> = {
  Pagi: Sunrise,
  Siang: Sun,
  Malam: Moon,
  Camilan: Cookie,
};

/** Display-only meal slot from the local hour (same rule as the tracker page). */
function slotFromHour(h: number): string {
  if (Number.isNaN(h) || h >= 21) return "Camilan";
  if (h < 11) return "Pagi";
  if (h < 15) return "Siang";
  return "Malam";
}

const pad = (n: number) => String(n).padStart(2, "0");
const pct = (hour: number) => `${((hour - START) / SPAN) * 100}%`;

type Event = {
  key: string;
  kind: "log" | "reminder";
  slot: string;
  title: string;
  time: string;
  hour: number;
  passed: boolean;
};

/** Greedy lane packing on the clamped placement hour; returns events with their lane. */
function layout(events: Event[]): { event: Event; place: number; lane: number }[] {
  const laneEnds: number[] = [];
  return [...events]
    .sort((a, b) => a.hour - b.hour)
    .map((event) => {
      const place = Math.min(Math.max(event.hour, START), END - PILL_HOURS);
      let lane = laneEnds.findIndex((end) => end <= place + 0.001);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = place + PILL_HOURS;
      return { event, place, lane };
    });
}

/**
 * "Jadwal makan hari ini": today's logged meals and the reminder slots not eaten yet as pills on
 * a 06:00-22:00 hour axis, with a "now" line. Scrolls horizontally (with snap) on narrow screens.
 */
export function MealTimeline({ refreshKey, className = "" }: { refreshKey?: number; className?: string }) {
  const [data, setData] = useState<{ logs: TrackerLog[]; reminders: ReminderDto[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([api.getTrackerLogs(getTodayISO()), api.getReminders()]).then(([logs, reminders]) => {
      if (cancelled) return;
      setNow(Date.now());
      if (logs.status === "rejected") {
        setFailed(true);
        return;
      }
      setFailed(false);
      setData({
        logs: logs.value.logs,
        reminders: reminders.status === "fulfilled" ? reminders.value.reminders : [],
      });
    });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, reload]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const nowDate = now === null ? null : new Date(now);
  const nowHour = nowDate ? nowDate.getHours() + nowDate.getMinutes() / 60 : null;
  const nowVisible = nowHour !== null && nowHour >= START && nowHour <= END;

  const events: Event[] = [];
  if (data && nowHour !== null) {
    const eaten = new Set<string>();
    for (const log of data.logs) {
      const d = new Date(log.eaten_at);
      const hour = d.getHours() + d.getMinutes() / 60;
      const slot = slotFromHour(d.getHours());
      eaten.add(slot);
      events.push({
        key: `log-${log.id}`,
        kind: "log",
        slot,
        title: log.title,
        time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        hour,
        passed: true,
      });
    }
    for (const r of data.reminders) {
      if (!r.enabled || eaten.has(r.slot)) continue;
      const [h, m] = r.local_time.split(":").map(Number);
      if (Number.isNaN(h)) continue;
      const hour = h + (m || 0) / 60;
      events.push({
        key: `rem-${r.slot}`,
        kind: "reminder",
        slot: r.slot,
        title: SLOT_LABEL[r.slot] ?? r.slot,
        time: `${pad(h)}:${pad(m || 0)}`,
        hour,
        passed: hour < nowHour,
      });
    }
  }
  const placed = layout(events);
  const lanes = Math.max(1, ...placed.map((p) => p.lane + 1));
  const trackH = AXIS_H + lanes * LANE_H + (nowVisible ? NOW_H : 8);

  // Narrow screens: bring "now" into view once the first data arrives.
  useEffect(() => {
    const el = scroller.current;
    if (!el || scrolled.current || nowHour === null || events.length === 0) return;
    scrolled.current = true;
    if (el.scrollWidth <= el.clientWidth) return;
    const x = ((Math.min(Math.max(nowHour, START), END) - START) / SPAN) * el.scrollWidth;
    el.scrollLeft = Math.max(0, x - el.clientWidth / 2);
  }, [nowHour, events.length]);

  const done = events.filter((e) => e.kind === "log").length;
  const reminderHref = "/profil#pengingat";

  return (
    <Card data-tour="timeline" aria-labelledby="meal-timeline-title" className={className}>
      <CardHeader
        title={<span id="meal-timeline-title">Jadwal makan hari ini</span>}
        description={
          done > 0
            ? `${done} makan sudah dicatat. Ketuk satu untuk membuka catatan.`
            : events.length > 0
              ? "Belum ada yang dicatat. Ini waktu makan dari pengingatmu."
              : "Yang sudah kamu makan dan yang masih dijadwalkan."
        }
        action={
          <Link
            href="/tracker"
            aria-label="Buka jadwal di catatan makan"
            title="Buka jadwal di catatan makan"
            className="press inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />

      {failed ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-ink-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-600">Jadwal makan belum bisa dimuat.</p>
          <button type="button" onClick={() => setReload((n) => n + 1)} className={buttonClass("secondary", "sm")}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </div>
      ) : !data ? (
        <div className="skeleton h-[136px] !rounded-2xl" aria-hidden="true" />
      ) : events.length === 0 ? (
        <div className="space-y-4">
          <div className="hatch flex h-14 items-center rounded-full px-1.5" aria-hidden="true">
            <span className="h-11 w-36 rounded-full bg-surface/80 shadow-card" />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-600">Pasang pengingat agar jadwal makanmu muncul di sini.</p>
            <ButtonLink href={reminderHref} size="sm" className="shrink-0 self-start sm:self-auto">
              <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              Atur pengingat
            </ButtonLink>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile/narrow-screen scroll affordance + accessible nudge buttons */}
          <div className="mb-2 flex items-center justify-between gap-2 md:hidden">
            <p className="text-[11px] font-medium text-ink-500">
              Geser ke samping untuk melihat jam lain
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Geser jadwal ke kiri"
                onClick={() => scroller.current?.scrollBy({ left: -200, behavior: "smooth" })}
                className="press inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink-50 text-ink-700 ring-1 ring-ink-100 hover:bg-ink-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Geser jadwal ke kanan"
                onClick={() => scroller.current?.scrollBy({ left: 200, behavior: "smooth" })}
                className="press inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink-50 text-ink-700 ring-1 ring-ink-100 hover:bg-ink-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            ref={scroller}
            className="-mx-5 snap-x snap-proximity overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:rounded-2xl"
            tabIndex={0}
            role="region"
            aria-label="Garis waktu makan, geser ke samping"
          >
            <div className="relative min-w-[640px]" style={{ height: trackH }}>
              {TICKS.map((h, i) => (
                <div key={h} className="absolute inset-y-0" style={{ left: pct(h) }} aria-hidden="true">
                  <span
                    className={`num absolute top-0 text-[11px] font-medium text-ink-500 ${
                      i === 0 ? "" : i === TICKS.length - 1 ? "-translate-x-full" : "-translate-x-1/2"
                    }`}
                  >
                    {pad(h)}:00
                  </span>
                  <span
                    className="absolute bottom-0 border-l border-dashed border-ink-200"
                    style={{ top: AXIS_H - 6 }}
                  />
                </div>
              ))}

              {nowVisible && nowHour !== null && nowDate && (
                <div className="absolute bottom-0 z-10" style={{ left: pct(nowHour), top: AXIS_H - 6 }}>
                  <span className="absolute inset-y-0 -left-px w-0.5 rounded-full bg-forest" aria-hidden="true" />
                  <span className="absolute -top-1 -left-[5px] h-2.5 w-2.5 rounded-full bg-forest ring-2 ring-surface" aria-hidden="true" />
                  <span className="num absolute bottom-0 left-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-forest px-2.5 py-1 text-[11px] font-semibold text-white">
                    Sekarang {pad(nowDate.getHours())}:{pad(nowDate.getMinutes())}
                  </span>
                </div>
              )}

              <ul aria-label="Makan hari ini">
                {placed.map(({ event, place, lane }) => {
                  const Icon = SLOT_ICON[event.slot] ?? Sun;
                  const tone = TONE[SLOT_TONE[event.slot] ?? "ink"];
                  const isLog = event.kind === "log";
                  return (
                    <li
                      key={event.key}
                      className="absolute snap-start"
                      style={{
                        left: pct(place),
                        top: AXIS_H + lane * LANE_H,
                        width: `calc(${(PILL_HOURS / SPAN) * 100}% - 6px)`,
                      }}
                    >
                      <Link
                        href="/tracker"
                        className={`group relative z-20 flex h-11 items-center gap-2.5 rounded-full pl-1.5 pr-3 transition hover:-translate-y-0.5 hover:shadow-float focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:hover:translate-y-0 ${
                          isLog
                            ? "card-raise bg-surface ring-1 ring-ink-100"
                            : "border border-dashed border-ink-300 bg-surface/80"
                        }`}
                        title={isLog ? `${event.title}, ${event.time}` : `${event.title} ${event.time}: belum dicatat`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            isLog ? `${tone.soft} text-forest` : "bg-ink-50 text-ink-500"
                          }`}
                          aria-hidden="true"
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className={`block truncate text-[13px] font-semibold ${isLog ? "text-ink-950" : "text-ink-700"}`}>
                            {event.title}
                          </span>
                          <span className="num block truncate text-[11px] text-ink-500">
                            {event.time}
                            {!isLog && (event.passed ? " · belum dicatat" : " · nanti")}
                          </span>
                        </span>
                        {isLog ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                            <span className="sr-only">Sudah dicatat</span>
                          </>
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink-100 pt-4 text-[12px] text-ink-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Sudah dicatat
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Circle className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
              Pengingat, belum dicatat
            </span>
            <Link
              href={reminderHref}
              className="ml-auto inline-flex items-center gap-1 rounded-full py-1.5 -my-1.5 px-1 font-medium text-brand hover:text-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Atur pengingat
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </>
      )}
    </Card>
  );
}
