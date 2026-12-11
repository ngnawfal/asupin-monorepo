"use client";

import { useState } from "react";
import { BadgeCheck, ChevronRight, Star, Store, Trash2, X } from "lucide-react";
import { Button, Card, Segmented } from "@/components/ds";
import { ConfirmDialog } from "@/components/admin/Dialogs";
import { SOURCE_LABELS, fmtDate, fmtNum, sourceLabel } from "@/components/admin/format";
import { useAdminFail, useAdminQuery, useDebounced, usePageFor } from "@/components/admin/hooks";
import {
  AdminPage,
  CHIP,
  CHIP_OFF,
  CHIP_ON,
  EmptyState,
  ErrorBanner,
  FOCUS,
  Pagination,
  Pill,
  SearchField,
  SkeletonRows,
  TD,
  TH,
  dangerButtonClass,
} from "@/components/admin/ui";
import { VendorDrawer } from "@/components/admin/VendorDrawer";
import { useApp } from "@/components/providers/AppProvider";
import { api } from "@/lib/api";
import type { AdminVendor } from "@/lib/types";

const PER_PAGE = 20;

type VerifiedFilter = "all" | "true" | "false";

const SOURCE_FILTERS = ["", ...Object.keys(SOURCE_LABELS)];

const CHECKBOX = "h-[18px] w-[18px] shrink-0 cursor-pointer rounded accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

const OPEN_BTN = `press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 cursor-pointer ${FOCUS}`;

function VerifiedPill({ verified }: { verified: boolean }) {
  return verified ? (
    <Pill tone="brand" icon={BadgeCheck}>
      Terverifikasi
    </Pill>
  ) : (
    <Pill tone="outline">Belum dicek</Pill>
  );
}

function Rating({ vendor }: { vendor: AdminVendor }) {
  if (vendor.rating === null) return <span className="text-[13px] text-ink-500">-</span>;
  return (
    <span className="num inline-flex items-center gap-1 text-[13px] text-ink-900">
      <Star className="h-3.5 w-3.5 fill-lime-deep text-lime-deep" aria-hidden="true" />
      {vendor.rating.toFixed(1)}
      {vendor.reviews_count !== null && <span className="text-ink-500">({fmtNum(vendor.reviews_count)})</span>}
    </span>
  );
}

export default function AdminVendorsPage() {
  const { toast } = useApp();
  const fail = useAdminFail();

  const [qInput, setQInput] = useState("");
  const [source, setSource] = useState("");
  const [verified, setVerified] = useState<VerifiedFilter>("all");
  const q = useDebounced(qInput.trim());
  const filterKey = `${q}|${source}|${verified}`;
  const [page, setPage] = usePageFor(filterKey);
  const listKey = `${filterKey}:${page}`;

  const { data, error, loading, reload, setData } = useAdminQuery(
    `vendors:${listKey}`,
    () =>
      api.admin.vendors({
        q,
        source: source || undefined,
        verified: verified === "all" ? undefined : verified === "true",
        page,
        per_page: PER_PAGE,
      }),
    "Daftar warung gagal dimuat.",
  );

  // Selection belongs to the page it was made on; changing page or filter clears it.
  const [selection, setSelection] = useState<{ key: string; ids: Set<string> }>({ key: listKey, ids: new Set() });
  const selected = selection.key === listKey ? selection.ids : new Set<string>();
  const items = data?.items ?? [];
  const allOnPage = items.length > 0 && items.every((v) => selected.has(v.id));
  const someOnPage = items.some((v) => selected.has(v.id));

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelection({ key: listKey, ids: next });
  };
  const toggleAll = () =>
    setSelection({ key: listKey, ids: allOnPage ? new Set() : new Set(items.map((v) => v.id)) });
  const clearSelection = () => setSelection({ key: listKey, ids: new Set() });

  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [openVendor, setOpenVendor] = useState<AdminVendor | null>(null);

  async function bulkDelete() {
    setBulkBusy(true);
    try {
      const res = await api.admin.bulkDeleteVendors([...selected]);
      toast(`${fmtNum(res.deleted)} warung dihapus.`, "success");
      setConfirmBulk(false);
      clearSelection();
      reload();
    } catch (err) {
      fail(err, "Warung gagal dihapus.");
    } finally {
      setBulkBusy(false);
    }
  }

  const filtered = q !== "" || source !== "" || verified !== "all";
  const resetFilters = () => {
    setQInput("");
    setSource("");
    setVerified("all");
  };

  return (
    <AdminPage title="Warung & menu" subtitle="Rapikan data warung dan menu yang muncul di rekomendasi.">
      <Card tight className="space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <SearchField
            id="admin-vendor-search"
            label="Cari warung"
            value={qInput}
            onChange={setQInput}
            placeholder="Cari nama, kategori, atau alamat…"
            className="w-full md:max-w-[340px]"
          />
          <Segmented<VerifiedFilter>
            label="Status verifikasi"
            size="sm"
            value={verified}
            onChange={setVerified}
            options={[
              { value: "all", label: "Semua" },
              { value: "true", label: "Terverifikasi" },
              { value: "false", label: "Belum dicek" },
            ]}
            className="self-start md:self-auto"
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sumber data">
          {SOURCE_FILTERS.map((s) => {
            const active = source === s;
            return (
              <button
                key={s || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setSource(s)}
                className={`${CHIP} ${active ? CHIP_ON : CHIP_OFF}`}
              >
                {s ? sourceLabel(s) : "Semua sumber"}
              </button>
            );
          })}
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      <Card className="min-w-0" aria-busy={loading}>
        {!data && loading ? (
          <SkeletonRows rows={8} height={60} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Store}
            title={filtered ? "Tidak ada warung yang cocok" : "Belum ada warung"}
            text={
              filtered
                ? "Coba kata kunci lain atau tampilkan semua sumber."
                : "Warung muncul di sini setelah data peta disinkronkan oleh server."
            }
            action={filtered ? <Button onClick={resetFilters}>Tampilkan semua</Button> : undefined}
          />
        ) : (
          <>
            <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-ink-700">
                <input
                  type="checkbox"
                  className={CHECKBOX}
                  checked={allOnPage}
                  ref={(el) => {
                    if (el) el.indeterminate = someOnPage && !allOnPage;
                  }}
                  onChange={toggleAll}
                />
                {selected.size > 0 ? (
                  <span className="num">{fmtNum(selected.size)} warung dipilih</span>
                ) : (
                  "Pilih semua di halaman ini"
                )}
              </label>
              {selected.size > 0 && (
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={clearSelection}>
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Batal pilih
                  </Button>
                  <button type="button" onClick={() => setConfirmBulk(true)} className={dangerButtonClass("sm")}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus {fmtNum(selected.size)} warung
                  </button>
                </div>
              )}
            </div>

            {/* Desktop table */}
            <div className="hidden xl:block">
              <table className="w-full table-fixed text-sm">
                <caption className="sr-only">Daftar warung</caption>
                <thead>
                  <tr>
                    <th scope="col" className={`${TH} w-10 pl-0`}>
                      <span className="sr-only">Pilih</span>
                    </th>
                    <th scope="col" className={`${TH} w-[30%]`}>Warung</th>
                    <th scope="col" className={TH}>Sumber</th>
                    <th scope="col" className={TH}>Status</th>
                    <th scope="col" className={`${TH} w-[8%] text-right`}>Menu</th>
                    <th scope="col" className={TH}>Rating</th>
                    <th scope="col" className={TH}>Ditambahkan</th>
                    <th scope="col" className={`${TH} w-12 pr-0`}>
                      <span className="sr-only">Buka</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((v) => (
                    <tr
                      key={v.id}
                      className={`border-t border-ink-100 transition-colors hover:bg-ink-50/60 ${selected.has(v.id) ? "bg-mint-soft" : ""}`}
                    >
                      <td className={`${TD} pl-0`}>
                        <input
                          type="checkbox"
                          className={CHECKBOX}
                          checked={selected.has(v.id)}
                          onChange={() => toggle(v.id)}
                          aria-label={`Pilih ${v.name}`}
                        />
                      </td>
                      <td className={TD}>
                        <button
                          type="button"
                          onClick={() => setOpenVendor(v)}
                          className={`block max-w-full rounded-lg text-left cursor-pointer ${FOCUS}`}
                        >
                          <span className="block truncate font-semibold text-ink-950 hover:text-brand">{v.name}</span>
                          <span className="block truncate text-[13px] text-ink-500">
                            {[v.category, v.address].filter(Boolean).join(" · ") || v.type}
                          </span>
                        </button>
                      </td>
                      <td className={TD}>
                        <Pill tone="outline">{sourceLabel(v.source)}</Pill>
                      </td>
                      <td className={TD}>
                        <VerifiedPill verified={v.verified} />
                      </td>
                      <td className={`${TD} num text-right text-ink-900`}>{fmtNum(v.menus)}</td>
                      <td className={TD}>
                        <Rating vendor={v} />
                      </td>
                      <td className={`${TD} text-[13px] text-ink-600`}>{fmtDate(v.created_at)}</td>
                      <td className={`${TD} pr-0 text-right`}>
                        <button type="button" onClick={() => setOpenVendor(v)} className={OPEN_BTN} aria-label={`Buka ${v.name}`} title="Buka detail">
                          <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards below xl */}
            <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
              {items.map((v) => (
                <li
                  key={v.id}
                  className={`flex min-w-0 items-start gap-3 rounded-2xl p-4 ring-1 ${selected.has(v.id) ? "bg-mint-soft ring-brand/30" : "ring-ink-100"}`}
                >
                  <input
                    type="checkbox"
                    className={`${CHECKBOX} mt-0.5`}
                    checked={selected.has(v.id)}
                    onChange={() => toggle(v.id)}
                    aria-label={`Pilih ${v.name}`}
                  />
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => setOpenVendor(v)} className={`block max-w-full rounded-lg text-left cursor-pointer ${FOCUS}`}>
                      <span className="block truncate text-sm font-semibold text-ink-950">{v.name}</span>
                      <span className="block truncate text-[13px] text-ink-500">{v.category || v.type}</span>
                    </button>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <VerifiedPill verified={v.verified} />
                      <Pill tone="outline">{sourceLabel(v.source)}</Pill>
                      <Pill tone="ink">
                        <span className="num">{fmtNum(v.menus)}</span> menu
                      </Pill>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <Rating vendor={v} />
                      <span className="text-[12px] text-ink-500">{fmtDate(v.created_at)}</span>
                    </div>
                  </div>
                  <button type="button" onClick={() => setOpenVendor(v)} className={OPEN_BTN} aria-label={`Buka ${v.name}`} title="Buka detail">
                    <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-5 border-t border-ink-100 pt-4">
              <Pagination page={page} perPage={PER_PAGE} total={data?.total ?? 0} onPage={setPage} noun="warung" />
            </div>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={confirmBulk}
        title={`Hapus ${fmtNum(selected.size)} warung?`}
        description="Semua menu di warung tersebut ikut terhapus dan hilang dari rekomendasi. Catatan makan pengguna tetap menyimpan salinannya. Tindakan ini tidak bisa dibatalkan."
        confirmLabel={`Hapus ${fmtNum(selected.size)} warung`}
        busy={bulkBusy}
        onConfirm={bulkDelete}
        onCancel={() => setConfirmBulk(false)}
      />

      <VendorDrawer
        vendorId={openVendor?.id ?? null}
        fallbackName={openVendor?.name ?? "Warung"}
        onClose={() => setOpenVendor(null)}
        onVendorChange={(id, patch) =>
          setData((prev) => ({ ...prev, items: prev.items.map((v) => (v.id === id ? { ...v, ...patch } : v)) }))
        }
        onVendorDeleted={() => {
          setOpenVendor(null);
          reload();
        }}
      />
    </AdminPage>
  );
}
