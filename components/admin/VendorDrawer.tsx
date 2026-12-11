"use client";

import { useState } from "react";
import { ExternalLink, Loader2, Save, Trash2, TriangleAlert, UtensilsCrossed } from "lucide-react";
import { Button, Eyebrow } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { api } from "@/lib/api";
import type { AdminMenuItem, AdminVendor, AdminVendorDetail, AdminVendorPatch } from "@/lib/types";
import { ConfirmDialog, Drawer } from "./Dialogs";
import { fmtDateTime, fmtNum, sourceLabel } from "./format";
import { useAdminFail, useAdminQuery } from "./hooks";
import { dangerButtonClass, ErrorBanner, Field, FOCUS, INPUT, Pill, SkeletonRows, Switch, TEXTAREA } from "./ui";

const TEXT_FIELDS = ["name", "category", "address", "price_range", "description"] as const;
type TextField = (typeof TEXT_FIELDS)[number];

const DELETE_ICON_BTN = `press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-coral ring-1 ring-ink-100 transition-colors hover:bg-coral-soft cursor-pointer disabled:cursor-not-allowed disabled:text-ink-400 ${FOCUS}`;

function initialForm(d: AdminVendorDetail): Record<TextField, string> {
  return {
    name: d.name,
    category: d.category ?? "",
    address: d.address ?? "",
    price_range: d.price_range ?? "",
    description: d.description ?? "",
  };
}

function VendorForm({
  detail,
  onSaved,
}: {
  detail: AdminVendorDetail;
  onSaved: (updated: AdminVendor, description: string | null) => void;
}) {
  const { toast } = useApp();
  const fail = useAdminFail();
  const [form, setForm] = useState(() => initialForm(detail));
  const [verified, setVerified] = useState(detail.verified);
  const [saving, setSaving] = useState(false);

  const base = initialForm(detail);
  const patch: AdminVendorPatch = {};
  for (const key of TEXT_FIELDS) {
    const value = form[key].trim();
    if (value !== base[key].trim()) patch[key] = value;
  }
  if (verified !== detail.verified) patch.verified = verified;
  const dirty = Object.keys(patch).length > 0;
  const nameError = form.name.trim() === "" ? "Nama warung wajib diisi." : null;

  const set = (key: TextField) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty || nameError) return;
    setSaving(true);
    try {
      const updated = await api.admin.updateVendor(detail.id, patch);
      onSaved(updated, patch.description !== undefined ? patch.description || null : detail.description);
      toast("Data warung disimpan.", "success");
    } catch (err) {
      fail(err, "Data warung gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field id="vendor-name" label="Nama warung" hint={nameError ? <span className="text-coral">{nameError}</span> : undefined}>
        <input
          id="vendor-name"
          className={INPUT}
          value={form.name}
          onChange={set("name")}
          maxLength={120}
          required
          aria-invalid={Boolean(nameError)}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="vendor-category" label="Kategori">
          <input id="vendor-category" className={INPUT} value={form.category} onChange={set("category")} maxLength={500} placeholder="Mis. Warung tegal" />
        </Field>
        <Field id="vendor-price" label="Kisaran harga">
          <input id="vendor-price" className={INPUT} value={form.price_range} onChange={set("price_range")} maxLength={500} placeholder="Mis. Rp10.000–20.000" />
        </Field>
      </div>
      <Field id="vendor-address" label="Alamat">
        <input id="vendor-address" className={INPUT} value={form.address} onChange={set("address")} maxLength={500} />
      </Field>
      <Field id="vendor-description" label="Deskripsi" hint={<span className="num">{form.description.length}/500</span>}>
        <textarea
          id="vendor-description"
          className={TEXTAREA}
          rows={3}
          value={form.description}
          onChange={set("description")}
          maxLength={500}
        />
      </Field>
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-ink-50 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-950">Terverifikasi</p>
          <p className="text-[12px] text-ink-600">Tandai jika data warung sudah dicek langsung.</p>
        </div>
        <Switch checked={verified} onChange={setVerified} label="Warung terverifikasi" />
      </div>
      <div className="flex items-center justify-end gap-3">
        {!dirty && <span className="text-[13px] text-ink-500">Belum ada perubahan</span>}
        <Button type="submit" disabled={!dirty || Boolean(nameError) || saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
          Simpan
        </Button>
      </div>
    </form>
  );
}

function MenuRow({
  menu,
  onSaved,
  onDelete,
}: {
  menu: AdminMenuItem;
  onSaved: (updated: AdminMenuItem) => void;
  onDelete: (menu: AdminMenuItem) => void;
}) {
  const { toast } = useApp();
  const fail = useAdminFail();
  const [name, setName] = useState(menu.name);
  const [price, setPrice] = useState(String(menu.price_idr));
  const [available, setAvailable] = useState(menu.is_available);
  const [saving, setSaving] = useState(false);

  const priceNum = Number(price);
  const priceValid = price.trim() !== "" && Number.isInteger(priceNum) && priceNum >= 0 && priceNum <= 10_000_000;
  const nameValid = name.trim().length > 0;
  const changed = {
    name: name.trim() !== menu.name,
    price: priceValid && priceNum !== menu.price_idr,
    available: available !== menu.is_available,
  };
  const dirty = changed.name || changed.price || changed.available;
  const invalid = !nameValid || !priceValid;

  async function save() {
    if (!dirty || invalid) return;
    setSaving(true);
    try {
      const updated = await api.admin.updateMenu(menu.id, {
        ...(changed.name ? { name: name.trim() } : {}),
        ...(changed.price ? { price_idr: priceNum } : {}),
        ...(changed.available ? { is_available: available } : {}),
      });
      onSaved(updated);
      toast(`Menu "${updated.name}" disimpan.`, "success");
    } catch (err) {
      fail(err, "Menu gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  const idBase = `menu-${menu.id}`;
  return (
    <li className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_148px]">
        <div>
          <label htmlFor={`${idBase}-name`} className="sr-only">
            Nama menu
          </label>
          <input
            id={`${idBase}-name`}
            className={INPUT}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            aria-invalid={!nameValid}
          />
        </div>
        <div className="relative">
          <label htmlFor={`${idBase}-price`} className="sr-only">
            Harga {menu.name} dalam rupiah
          </label>
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[13px] text-ink-500" aria-hidden="true">
            Rp
          </span>
          <input
            id={`${idBase}-price`}
            className={`${INPUT} num pl-10`}
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))}
            aria-invalid={!priceValid}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {menu.is_estimate && (
          <Pill tone="lime" icon={TriangleAlert} title="Harga dan gizi menu ini masih perkiraan, belum dicek langsung.">
            Estimasi
          </Pill>
        )}
        {menu.calories !== null && <Pill tone="outline">{fmtNum(Math.round(menu.calories))} kkal</Pill>}
        <span className="text-[12px] text-ink-500">Diubah {fmtDateTime(menu.updated_at)}</span>
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor={`${idBase}-available`} className="text-[13px] text-ink-700">
            Tersedia
          </label>
          <Switch id={`${idBase}-available`} checked={available} onChange={setAvailable} label={`${menu.name} tersedia`} />
          <Button variant={dirty ? "primary" : "secondary"} size="sm" onClick={save} disabled={!dirty || invalid || saving}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Simpan
          </Button>
          <button type="button" className={DELETE_ICON_BTN} onClick={() => onDelete(menu)} aria-label={`Hapus menu ${menu.name}`} title="Hapus menu">
            <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  );
}

/** Vendor detail panel: edit the vendor, edit or delete its menus, or delete the vendor. */
export function VendorDrawer({
  vendorId,
  fallbackName,
  onClose,
  onVendorChange,
  onVendorDeleted,
}: {
  vendorId: string | null;
  fallbackName: string;
  onClose: () => void;
  /** Patch for the matching row in the vendor list. */
  onVendorChange: (id: string, patch: Partial<AdminVendor>) => void;
  onVendorDeleted: (id: string) => void;
}) {
  const { toast } = useApp();
  const fail = useAdminFail();
  const { data, error, loading, reload, setData } = useAdminQuery(
    `vendor:${vendorId ?? "none"}`,
    () => (vendorId ? api.admin.vendor(vendorId) : Promise.resolve(null)),
    "Detail warung gagal dimuat.",
  );
  const detail = data && data.id === vendorId ? data : null;

  const [menuToDelete, setMenuToDelete] = useState<AdminMenuItem | null>(null);
  const [confirmVendorDelete, setConfirmVendorDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function deleteMenu() {
    if (!menuToDelete || !detail) return;
    setBusy(true);
    try {
      await api.admin.deleteMenu(menuToDelete.id);
      const remaining = detail.menu_items.filter((m) => m.id !== menuToDelete.id);
      setData((prev) => (prev ? { ...prev, menu_items: remaining } : prev));
      onVendorChange(detail.id, { menus: remaining.length });
      toast(`Menu "${menuToDelete.name}" dihapus.`, "success");
      setMenuToDelete(null);
    } catch (err) {
      fail(err, "Menu gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteVendor() {
    if (!detail) return;
    setBusy(true);
    try {
      await api.admin.deleteVendor(detail.id);
      toast(`Warung "${detail.name}" dihapus.`, "success");
      setConfirmVendorDelete(false);
      onVendorDeleted(detail.id);
    } catch (err) {
      fail(err, "Warung gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Drawer
        open={vendorId !== null}
        onClose={onClose}
        eyebrow="Warung"
        title={detail?.name ?? fallbackName}
        description={
          detail ? `${sourceLabel(detail.source)} · ${detail.type} · ${fmtNum(detail.menu_items.length)} menu` : "Memuat detail…"
        }
      >
        {error && !detail ? (
          <ErrorBanner message={error} onRetry={reload} />
        ) : !detail || loading ? (
          <div className="space-y-5" aria-busy="true">
            <SkeletonRows rows={4} height={44} />
            <div className="skeleton h-24 rounded-2xl" />
            <SkeletonRows rows={3} height={88} />
          </div>
        ) : (
          <div className="space-y-6">
            <section aria-labelledby="vendor-info-title">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 id="vendor-info-title" className="text-[15px] font-semibold text-ink-950">
                  Info warung
                </h3>
                {detail.maps_url && (
                  <a
                    href={detail.maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 rounded-full text-[13px] font-semibold text-brand hover:underline ${FOCUS}`}
                  >
                    Buka di Maps
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
              <VendorForm
                key={detail.id}
                detail={detail}
                onSaved={(updated, description) => {
                  setData((prev) => (prev ? { ...prev, ...updated, description } : prev));
                  onVendorChange(updated.id, updated);
                }}
              />
            </section>

            <section aria-labelledby="vendor-menu-title" className="border-t border-ink-100 pt-5">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h3 id="vendor-menu-title" className="text-[15px] font-semibold text-ink-950">
                  Menu
                </h3>
                <span className="num text-[13px] text-ink-500">{fmtNum(detail.menu_items.length)} menu</span>
              </div>
              {detail.menu_items.length === 0 ? (
                <div className="flex flex-col items-center rounded-2xl bg-ink-50 px-4 py-8 text-center">
                  <UtensilsCrossed className="h-5 w-5 text-ink-500" aria-hidden="true" />
                  <p className="mt-2 text-sm text-ink-600">Warung ini belum punya menu.</p>
                </div>
              ) : (
                <ul className="divide-y divide-ink-100">
                  {detail.menu_items.map((m) => (
                    <MenuRow
                      key={`${m.id}:${m.updated_at}`}
                      menu={m}
                      onSaved={(updated) =>
                        setData((prev) =>
                          prev ? { ...prev, menu_items: prev.menu_items.map((it) => (it.id === updated.id ? updated : it)) } : prev,
                        )
                      }
                      onDelete={setMenuToDelete}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section className="flex flex-col gap-3 rounded-2xl bg-coral-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <Eyebrow className="text-ink-600">Hapus warung</Eyebrow>
                <p className="mt-1 text-[13px] text-ink-800">Warung dan semua menunya hilang dari rekomendasi.</p>
              </div>
              <button type="button" onClick={() => setConfirmVendorDelete(true)} className={dangerButtonClass("sm", "self-start sm:self-auto")}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus warung
              </button>
            </section>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={menuToDelete !== null}
        title={`Hapus menu "${menuToDelete?.name ?? ""}"?`}
        description={`Menu ini hilang dari ${detail?.name ?? "warung"} dan dari rekomendasi. Catatan makan lama tetap tersimpan.`}
        confirmLabel="Hapus menu"
        busy={busy}
        onConfirm={deleteMenu}
        onCancel={() => setMenuToDelete(null)}
      />
      <ConfirmDialog
        open={confirmVendorDelete}
        title={`Hapus warung "${detail?.name ?? ""}"?`}
        description={`${fmtNum(detail?.menu_items.length ?? 0)} menu ikut terhapus. Catatan makan pengguna tetap menyimpan salinannya. Tindakan ini tidak bisa dibatalkan.`}
        confirmLabel="Hapus warung"
        busy={busy}
        onConfirm={deleteVendor}
        onCancel={() => setConfirmVendorDelete(false)}
      />
    </>
  );
}
