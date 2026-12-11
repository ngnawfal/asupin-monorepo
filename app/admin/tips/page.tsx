"use client";

import { useState } from "react";
import { BookOpen, Bookmark, Check, Clock, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Card } from "@/components/ds";
import { ConfirmDialog, Drawer } from "@/components/admin/Dialogs";
import { GOAL_CHIP_LABELS, fmtDate, fmtNum } from "@/components/admin/format";
import { useAdminFail, useAdminQuery, useDebounced, useMedicalLabels, usePageFor, type MedicalLabels } from "@/components/admin/hooks";
import {
  AdminPage,
  CHIP,
  CHIP_OFF,
  CHIP_ON,
  EmptyState,
  ErrorBanner,
  Field,
  FOCUS,
  INPUT,
  Pagination,
  Pill,
  SearchField,
  SelectPill,
  SkeletonRows,
  TEXTAREA,
} from "@/components/admin/ui";
import { useApp } from "@/components/providers/AppProvider";
import { api } from "@/lib/api";
import { CATEGORY_LABELS } from "@/lib/format";
import type { AdminTip, AdminTipInput, Goal } from "@/lib/types";

const PER_PAGE = 20;
const GOALS: Goal[] = ["cutting", "maintain", "bulking"];
const LIMITS = { title: 160, body: 5000 };

const DELETE_ICON_BTN = `press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-coral ring-1 ring-ink-100 transition-colors hover:bg-coral-soft cursor-pointer ${FOCUS}`;

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** First sentence-ish of the body without markdown symbols. */
function excerpt(body: string): string {
  const plain = body.replace(/[#*_>`[\]()-]+/g, " ").replace(/\s+/g, " ").trim();
  return plain.length > 160 ? `${plain.slice(0, 157)}…` : plain;
}

function TipEditor({
  tip,
  medical,
  onClose,
  onSaved,
}: {
  tip: AdminTip | null;
  medical: MedicalLabels;
  onClose: () => void;
  onSaved: (tip: AdminTip, created: boolean) => void;
}) {
  const { toast } = useApp();
  const fail = useAdminFail();
  const [category, setCategory] = useState(tip?.category ?? Object.keys(CATEGORY_LABELS)[0]);
  const [title, setTitle] = useState(tip?.title ?? "");
  const [body, setBody] = useState(tip?.body_md ?? "");
  const [readSeconds, setReadSeconds] = useState(String(tip?.read_seconds ?? 30));
  const [conditions, setConditions] = useState<string[]>(tip?.relevant_conditions ?? []);
  const [goals, setGoals] = useState<Goal[]>(tip?.relevant_goals ?? []);
  const [saving, setSaving] = useState(false);

  const seconds = Number(readSeconds);
  const errors = {
    title: title.trim() === "" ? "Judul wajib diisi." : null,
    body: body.trim() === "" ? "Isi tips wajib diisi." : null,
    read: !Number.isInteger(seconds) || seconds < 5 || seconds > 600 ? "Isi antara 5 dan 600 detik." : null,
  };
  const valid = !errors.title && !errors.body && !errors.read && category.trim() !== "";
  const categoryOptions = Object.entries(CATEGORY_LABELS);
  if (!CATEGORY_LABELS[category]) categoryOptions.unshift([category, category]);
  const conditionOptions =
    medical.conditions.length > 0
      ? medical.conditions
      : conditions.map((code) => ({ code, label: medical.label(code) }));

  async function save() {
    if (!valid) return;
    setSaving(true);
    const input: AdminTipInput = {
      category,
      title: title.trim(),
      body_md: body.trim(),
      read_seconds: seconds,
      relevant_conditions: conditions,
      relevant_goals: goals,
    };
    try {
      const saved = tip ? await api.admin.updateTip(tip.id, input) : await api.admin.createTip(input);
      toast(tip ? "Tips diperbarui." : "Tips baru diterbitkan.", "success");
      onSaved(saved, !tip);
    } catch (err) {
      fail(err, "Tips gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      eyebrow="Tips edukasi"
      title={tip ? "Ubah tips" : "Tips baru"}
      description="Tips tampil di halaman Edukasi Gizi untuk pengguna yang relevan."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={save} disabled={!valid || saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
            {tip ? "Simpan perubahan" : "Terbitkan"}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
          <Field id="tip-category" label="Kategori">
            <SelectPill id="tip-category" value={category} onChange={setCategory}>
              {categoryOptions.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </SelectPill>
          </Field>
          <Field id="tip-read" label="Lama baca (detik)" hint={errors.read ? <span className="text-coral">{errors.read}</span> : undefined}>
            <input
              id="tip-read"
              className={`${INPUT} num`}
              inputMode="numeric"
              value={readSeconds}
              onChange={(e) => setReadSeconds(e.target.value.replace(/[^\d]/g, ""))}
              aria-invalid={Boolean(errors.read)}
            />
          </Field>
        </div>
        <Field
          id="tip-title"
          label="Judul"
          hint={
            <span className="flex justify-between gap-2">
              <span className={errors.title ? "text-coral" : ""}>{errors.title ?? "Singkat dan jelas."}</span>
              <span className="num">
                {title.length}/{LIMITS.title}
              </span>
            </span>
          }
        >
          <input
            id="tip-title"
            className={INPUT}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={LIMITS.title}
            aria-invalid={Boolean(errors.title)}
          />
        </Field>
        <Field
          id="tip-body"
          label="Isi tips"
          hint={
            <span className="flex justify-between gap-2">
              <span className={errors.body ? "text-coral" : ""}>{errors.body ?? "Boleh pakai **tebal** dan daftar dengan tanda -."}</span>
              <span className="num">
                {fmtNum(body.length)}/{fmtNum(LIMITS.body)}
              </span>
            </span>
          }
        >
          <textarea
            id="tip-body"
            className={TEXTAREA}
            rows={10}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={LIMITS.body}
            aria-invalid={Boolean(errors.body)}
          />
        </Field>

        <fieldset>
          <legend className="mb-2 pl-1 text-[12px] font-medium text-ink-600">Cocok untuk kondisi</legend>
          {conditionOptions.length === 0 ? (
            <p className="pl-1 text-[13px] text-ink-500">Daftar kondisi sedang dimuat…</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {conditionOptions.map((c) => {
                const active = conditions.includes(c.code);
                return (
                  <button
                    key={c.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setConditions((p) => toggle(p, c.code))}
                    className={`${CHIP} ${active ? CHIP_ON : CHIP_OFF}`}
                  >
                    {active && <Check className="h-3.5 w-3.5 text-lime" aria-hidden="true" />}
                    {c.label}
                  </button>
                );
              })}
            </div>
          )}
          <p className="mt-1.5 pl-1 text-[12px] text-ink-500">Kosongkan jika tips berlaku untuk semua orang.</p>
        </fieldset>

        <fieldset>
          <legend className="mb-2 pl-1 text-[12px] font-medium text-ink-600">Cocok untuk target</legend>
          <div className="flex flex-wrap gap-2">
            {GOALS.map((g) => {
              const active = goals.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setGoals((p) => toggle(p, g))}
                  className={`${CHIP} ${active ? CHIP_ON : CHIP_OFF}`}
                >
                  {active && <Check className="h-3.5 w-3.5 text-lime" aria-hidden="true" />}
                  {GOAL_CHIP_LABELS[g]}
                </button>
              );
            })}
          </div>
        </fieldset>
      </form>
    </Drawer>
  );
}

export default function AdminTipsPage() {
  const { toast } = useApp();
  const fail = useAdminFail();
  const medical = useMedicalLabels();

  const [qInput, setQInput] = useState("");
  const q = useDebounced(qInput.trim());
  const [page, setPage] = usePageFor(q);
  const { data, error, loading, reload, setData } = useAdminQuery(
    `tips:${q}:${page}`,
    () => api.admin.tips({ q, page, per_page: PER_PAGE }),
    "Daftar tips gagal dimuat.",
  );

  const [editor, setEditor] = useState<{ tip: AdminTip | null } | null>(null);
  const [toDelete, setToDelete] = useState<AdminTip | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.admin.deleteTip(toDelete.id);
      toast(`Tips "${toDelete.title}" dihapus.`, "success");
      setToDelete(null);
      reload();
    } catch (err) {
      fail(err, "Tips gagal dihapus.");
    } finally {
      setDeleting(false);
    }
  }

  const items = data?.items ?? [];
  const newTip = (
    <Button onClick={() => setEditor({ tip: null })}>
      <Plus className="h-4 w-4" aria-hidden="true" />
      Tambah tips
    </Button>
  );

  return (
    <AdminPage title="Tips edukasi" subtitle="Tulis dan rapikan tips gizi yang dibaca pengguna di Edukasi Gizi." actions={newTip}>
      <Card tight>
        <SearchField
          id="admin-tip-search"
          label="Cari tips"
          value={qInput}
          onChange={setQInput}
          placeholder="Cari judul atau isi tips…"
          className="w-full sm:max-w-[340px]"
        />
      </Card>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      <Card className="min-w-0" aria-busy={loading}>
        {!data && loading ? (
          <SkeletonRows rows={6} height={96} />
        ) : items.length === 0 ? (
          q ? (
            <EmptyState
              icon={BookOpen}
              title="Tidak ada tips yang cocok"
              text="Coba kata kunci lain."
              action={<Button onClick={() => setQInput("")}>Tampilkan semua</Button>}
            />
          ) : (
            <EmptyState icon={BookOpen} title="Belum ada tips" text="Tulis tips pertama supaya halaman Edukasi Gizi terisi." action={newTip} />
          )
        ) : (
          <>
            <ul className="divide-y divide-ink-100">
              {items.map((t) => (
                <li key={t.id} className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Pill tone="brand">{CATEGORY_LABELS[t.category] || t.category}</Pill>
                      {t.relevant_conditions.map((c) => (
                        <Pill key={c} tone="teal">
                          {medical.label(c)}
                        </Pill>
                      ))}
                      {t.relevant_goals.map((g) => (
                        <Pill key={g} tone="outline">
                          {GOAL_CHIP_LABELS[g] ?? g}
                        </Pill>
                      ))}
                    </div>
                    <p className="mt-2 text-[15px] font-semibold text-ink-950">{t.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-600">{excerpt(t.body_md)}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="num">{t.read_seconds}</span> detik baca
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="num">{fmtNum(t.bookmarks)}</span> disimpan
                      </span>
                      <span>Terbit {fmtDate(t.published_at)}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setEditor({ tip: t })}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Ubah
                    </Button>
                    <button
                      type="button"
                      onClick={() => setToDelete(t)}
                      className={DELETE_ICON_BTN}
                      aria-label={`Hapus tips ${t.title}`}
                      title="Hapus tips"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t border-ink-100 pt-4">
              <Pagination page={page} perPage={PER_PAGE} total={data?.total ?? 0} onPage={setPage} noun="tips" />
            </div>
          </>
        )}
      </Card>

      {editor && (
        <TipEditor
          key={editor.tip?.id ?? "new"}
          tip={editor.tip}
          medical={medical}
          onClose={() => setEditor(null)}
          onSaved={(saved, created) => {
            setEditor(null);
            if (created) reload();
            else setData((prev) => ({ ...prev, items: prev.items.map((it) => (it.id === saved.id ? saved : it)) }));
          }}
        />
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={`Hapus tips "${toDelete?.title ?? ""}"?`}
        description={`Tips ini hilang dari Edukasi Gizi${toDelete && toDelete.bookmarks > 0 ? ` dan dari ${fmtNum(toDelete.bookmarks)} daftar simpanan pengguna` : ""}. Tindakan ini tidak bisa dibatalkan.`}
        confirmLabel="Hapus tips"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </AdminPage>
  );
}
