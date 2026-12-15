"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BellRing,
  MessageCircle,
  NotebookPen,
  RefreshCw,
  ScanLine,
  Smile,
  Sparkles,
  Store,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Button, Card, CardHeader, Eyebrow, ProgressBar, Segmented, StatCard } from "@/components/ds";
import { DailyChart, type DailyMetric } from "@/components/admin/DailyChart";
import { fmtNum, fmtPct, sourceLabel } from "@/components/admin/format";
import { useAdminQuery } from "@/components/admin/hooks";
import { AdminPage, ErrorBanner, FOCUS } from "@/components/admin/ui";
import { api } from "@/lib/api";
import type { AdminOverview } from "@/lib/types";

const OPEN_LINK = `press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 hover:text-ink-950 ${FOCUS}`;

function ActivityRow({ icon: Icon, label, value, context }: { icon: LucideIcon; label: string; value: number; context: string }) {
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mint-soft text-brand" aria-hidden="true">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink-950">{label}</span>
        <span className="block text-[12px] text-ink-500">{context}</span>
      </span>
      <span className="num text-[20px] font-medium tracking-[-0.03em] text-ink-950">{fmtNum(value)}</span>
    </li>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-ink-50 px-4 py-3">
      <p className="text-[12px] font-medium text-ink-600">{label}</p>
      <p className="num mt-0.5 text-[22px] font-medium leading-tight tracking-[-0.03em] text-ink-950">{value}</p>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-[84px] rounded-3xl" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="skeleton h-[380px] rounded-3xl" />
        <div className="skeleton h-[380px] rounded-3xl" />
      </div>
      <div className="skeleton h-64 rounded-3xl" />
    </div>
  );
}

function OverviewBody({ data }: { data: AdminOverview }) {
  const [metric, setMetric] = useState<DailyMetric>("active_users");
  const { users, activity } = data;
  const d = data.data;
  const sources = [...data.vendor_sources].sort((a, b) => b.vendors - a.vendors);
  const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <StatCard
          icon={Users}
          tint="mint"
          label="Pengguna"
          value={fmtNum(users.total)}
          context={`${fmtNum(users.registered)} terdaftar · ${fmtNum(users.guests)} tamu`}
          className="anim-rise min-w-0"
          style={rise(0)}
        />
        <StatCard
          icon={Zap}
          tint="lime"
          label="Aktif 7 hari"
          value={fmtNum(users.active_7d)}
          context={`${fmtNum(users.new_7d)} baru minggu ini`}
          className="anim-rise min-w-0"
          style={rise(60)}
        />
        <StatCard
          icon={NotebookPen}
          tint="teal"
          label="Catatan makan hari ini"
          value={fmtNum(activity.food_logs_today)}
          context={`${fmtNum(activity.food_logs_7d)} dalam 7 hari`}
          className="anim-rise min-w-0"
          style={rise(120)}
        />
        <StatCard
          icon={Store}
          tint="sky"
          label="Warung"
          value={fmtNum(d.vendors)}
          context={`${fmtNum(d.vendors_verified)} terverifikasi`}
          className="anim-rise min-w-0"
          style={rise(180)}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">14 hari terakhir</h2>
              <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">Pilih batang untuk melihat angka per hari.</p>
            </div>
            <Segmented<DailyMetric>
              label="Data grafik"
              size="sm"
              value={metric}
              onChange={setMetric}
              options={[
                { value: "active_users", label: "Pengguna aktif" },
                { value: "food_logs", label: "Catatan makan" },
              ]}
              className="self-start"
            />
          </div>
          <DailyChart daily={data.daily} metric={metric} />
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Aktivitas 7 hari" description="Fitur yang dipakai pengguna minggu ini." />
          <ul className="divide-y divide-ink-100">
            <ActivityRow icon={Smile} label="Cek mood" value={activity.mood_checkins_7d} context="Kondisi & Napas" />
            <ActivityRow icon={MessageCircle} label="Pesan ke asisten" value={activity.chat_messages_7d} context="Asisten AI" />
            <ActivityRow icon={Sparkles} label="Permintaan rekomendasi" value={activity.recommendations_7d} context="Rekomendasi menu" />
            <ActivityRow icon={ScanLine} label="Scan makanan" value={activity.scans_7d} context="Foto piring" />
            <ActivityRow icon={BellRing} label="Perangkat notifikasi" value={activity.push_subscriptions} context="Total yang berlangganan" />
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Data aplikasi"
          description="Isi database yang dipakai rekomendasi."
          action={
            <Link href="/admin/warung" aria-label="Kelola warung & menu" title="Kelola warung & menu" className={OPEN_LINK}>
              <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          }
        />
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          <div className="min-w-0">
            <Eyebrow className="mb-3">Warung per sumber</Eyebrow>
            {sources.length === 0 ? (
              <p className="text-sm text-ink-600">Belum ada warung di database.</p>
            ) : (
              <div className="space-y-3.5">
                {sources.map((s) => (
                  <ProgressBar
                    key={s.source ?? "none"}
                    value={s.vendors}
                    max={d.vendors}
                    tone="daun"
                    label={sourceLabel(s.source)}
                    valueLabel={`${fmtNum(s.vendors)} · ${fmtPct(s.vendors, d.vendors)}`}
                  />
                ))}
              </div>
            )}
            <div className="mt-5 border-t border-ink-100 pt-4">
              <ProgressBar
                value={d.menus_estimate}
                max={d.menus}
                tone="lime"
                label="Menu dengan gizi estimasi"
                valueLabel={`${fmtNum(d.menus_estimate)} dari ${fmtNum(d.menus)} · ${fmtPct(d.menus_estimate, d.menus)}`}
              />
            </div>
          </div>
          <div className="grid min-w-0 grid-cols-2 content-start gap-3">
            <Fact label="Menu" value={fmtNum(d.menus)} />
            <Fact label="Warung terverifikasi" value={fmtNum(d.vendors_verified)} />
            <Fact label="Tips edukasi" value={fmtNum(d.tips)} />
            <Fact label="Aturan Medical Guard" value={fmtNum(d.guard_rules)} />
            <Fact label="Area tersinkron" value={fmtNum(d.areas_synced)} />
            <Fact label="Admin" value={fmtNum(users.admins)} />
          </div>
        </div>
      </Card>
    </>
  );
}

export default function AdminOverviewPage() {
  const { data, error, loading, reload } = useAdminQuery("overview", api.admin.overview, "Ringkasan gagal dimuat.");

  return (
    <AdminPage
      title="Ringkasan"
      subtitle="Pantau pengguna, aktivitas, dan isi data Asupin dalam satu layar."
      actions={
        <Button variant="secondary" size="sm" onClick={reload} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
          Muat ulang
        </Button>
      }
    >
      {error && <ErrorBanner message={error} onRetry={reload} />}
      {data ? <OverviewBody data={data} /> : loading ? <OverviewSkeleton /> : null}
    </AdminPage>
  );
}
