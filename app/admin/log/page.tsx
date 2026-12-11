"use client";

import { useState } from "react";
import { ChevronDown, History, RefreshCw } from "lucide-react";
import { Button, Card } from "@/components/ds";
import { AUDIT_ACTION_LABELS, fmtDateTime, fmtRelative } from "@/components/admin/format";
import { useAdminQuery } from "@/components/admin/hooks";
import { AdminPage, EmptyState, ErrorBanner, FOCUS, Pagination, Pill, SkeletonRows } from "@/components/admin/ui";
import { api } from "@/lib/api";
import type { AdminAuditEntry } from "@/lib/types";

const PER_PAGE = 30;

const TARGET_KIND: Record<string, string> = {
  user: "Pengguna",
  vendor: "Warung",
  vendors: "Warung",
  menu: "Menu",
  tip: "Tips",
  guard_rule: "Aturan",
  push: "Notifikasi",
  deploy: "Update",
};

function describeTarget(target: string | null): string {
  if (!target) return "-";
  const idx = target.indexOf(":");
  if (idx < 0) return TARGET_KIND[target] ?? target;
  const kind = target.slice(0, idx);
  const id = target.slice(idx + 1);
  const shortId = id.length > 12 ? `${id.slice(0, 8)}…` : id;
  return `${TARGET_KIND[kind] ?? kind} · ${shortId}`;
}

function humanKey(key: string): string {
  const spaced = key.replace(/[_.]+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "-";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.every((v) => typeof v !== "object") ? value.join(", ") : JSON.stringify(value);
  return JSON.stringify(value);
}

function DetailList({ detail }: { detail: Record<string, unknown> }) {
  const entries = Object.entries(detail);
  if (entries.length === 0) return <p className="text-[13px] text-ink-500">Tidak ada detail.</p>;
  return (
    <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[180px_minmax(0,1fr)]">
      {entries.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="text-[12px] font-medium text-ink-600">{humanKey(key)}</dt>
          <dd className="num min-w-0 break-words text-[13px] text-ink-950">{formatValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function AuditRow({ entry }: { entry: AdminAuditEntry }) {
  const [open, setOpen] = useState(false);
  const hasDetail = entry.detail !== null && Object.keys(entry.detail).length > 0;
  const panelId = `audit-${entry.id}`;
  return (
    <li className="py-1">
      <div className="flex flex-col gap-2 rounded-2xl px-3 py-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="w-full shrink-0 sm:w-[150px]">
          <p className="text-[13px] font-medium text-ink-950" title={fmtDateTime(entry.created_at)}>
            {fmtRelative(entry.created_at)}
          </p>
          <p className="num text-[12px] text-ink-500">{fmtDateTime(entry.created_at)}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-950">{AUDIT_ACTION_LABELS[entry.action] ?? entry.action}</p>
          <p className="truncate text-[13px] text-ink-600">{entry.admin_email ?? "Admin terhapus"}</p>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          <Pill tone="outline" title={entry.target ?? undefined}>
            {describeTarget(entry.target)}
          </Pill>
          {hasDetail && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((v) => !v)}
              className={`press inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-brand transition-colors hover:bg-brand-soft cursor-pointer ${FOCUS}`}
            >
              Detail
              <ChevronDown className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {hasDetail && open && entry.detail && (
        <div id={panelId} className="mx-3 mb-2 rounded-2xl bg-ink-50 px-4 py-3">
          <DetailList detail={entry.detail} />
        </div>
      )}
    </li>
  );
}

export default function AdminAuditPage() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAdminQuery(
    `audit:${page}`,
    () => api.admin.audit({ page, per_page: PER_PAGE }),
    "Log aktivitas gagal dimuat.",
  );
  const items = data?.items ?? [];

  return (
    <AdminPage
      title="Log aktivitas"
      subtitle="Catatan semua perubahan yang dilakukan admin, terbaru di atas."
      actions={
        <Button variant="secondary" size="sm" onClick={reload} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
          Muat ulang
        </Button>
      }
    >
      {error && <ErrorBanner message={error} onRetry={reload} />}
      <Card className="min-w-0" aria-busy={loading}>
        {!data && loading ? (
          <SkeletonRows rows={8} height={64} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={History}
            title="Belum ada aktivitas"
            text="Setiap perubahan oleh admin akan tercatat di sini."
            action={<Button onClick={reload}>Muat ulang</Button>}
          />
        ) : (
          <>
            <ul className="-my-1 divide-y divide-ink-100">
              {items.map((e) => (
                <AuditRow key={e.id} entry={e} />
              ))}
            </ul>
            <div className="mt-5 border-t border-ink-100 pt-4">
              <Pagination page={page} perPage={PER_PAGE} total={data?.total ?? 0} onPage={setPage} noun="aktivitas" />
            </div>
          </>
        )}
      </Card>
    </AdminPage>
  );
}
