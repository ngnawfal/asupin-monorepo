"use client";

import { useState } from "react";
import { Loader2, Save, ShieldCheck, Zap } from "lucide-react";
import { Button, Card, CardHeader, Segmented } from "@/components/ds";
import { fmtNum } from "@/components/admin/format";
import { useAdminFail, useAdminQuery } from "@/components/admin/hooks";
import { AdminPage, EmptyState, ErrorBanner, Pill, SkeletonRows, TEXTAREA } from "@/components/admin/ui";
import { useApp } from "@/components/providers/AppProvider";
import { api, ApiError } from "@/lib/api";
import { RULE_KEY_LABELS } from "@/lib/format";
import type { AdminGuardRule, AdminGuardRulePatch, GuardAction } from "@/lib/types";

const ACTION_OPTIONS: { value: GuardAction; label: string }[] = [
  { value: "exclude", label: "Sembunyikan" },
  { value: "penalize", label: "Turunkan peringkat" },
  { value: "warn", label: "Peringatan" },
];

const ACTION_HELP: Record<GuardAction, string> = {
  exclude: "Menu tidak ditampilkan sama sekali untuk pengguna dengan kondisi ini.",
  penalize: "Menu tetap tampil, tapi diletakkan lebih bawah di rekomendasi.",
  warn: "Menu tetap tampil dengan catatan peringatan di bawahnya.",
};

const MESSAGE_MIN = 5;
const MESSAGE_MAX = 300;

interface RuleGroup {
  key: string;
  kind: "Kondisi" | "Alergi" | "Umum";
  label: string;
  rules: AdminGuardRule[];
}

function groupRules(rules: AdminGuardRule[]): RuleGroup[] {
  const groups = new Map<string, RuleGroup>();
  for (const r of rules) {
    const key = r.condition_code ? `c:${r.condition_code}` : r.allergen_code ? `a:${r.allergen_code}` : "general";
    let group = groups.get(key);
    if (!group) {
      group = r.condition_code
        ? { key, kind: "Kondisi", label: r.condition_label ?? r.condition_code, rules: [] }
        : r.allergen_code
          ? { key, kind: "Alergi", label: r.allergen_label ?? r.allergen_code, rules: [] }
          : { key, kind: "Umum", label: "Semua pengguna", rules: [] };
      groups.set(key, group);
    }
    group.rules.push(r);
  }
  return [...groups.values()];
}

function RuleEditor({ rule, onSaved }: { rule: AdminGuardRule; onSaved: (rule: AdminGuardRule) => void }) {
  const { toast } = useApp();
  const fail = useAdminFail();
  // The database keeps allergen rules on "exclude": no action switch, and `action` is never sent for them.
  const isAllergen = rule.allergen_code !== null;
  const [action, setAction] = useState<GuardAction>(isAllergen ? "exclude" : rule.action);
  const [penalty, setPenalty] = useState(rule.penalty);
  const [message, setMessage] = useState(rule.message);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const trimmed = message.trim();
  const messageError =
    trimmed.length < MESSAGE_MIN ? `Pesan minimal ${MESSAGE_MIN} karakter.` : trimmed.length > MESSAGE_MAX ? "Pesan terlalu panjang." : null;
  const patch: AdminGuardRulePatch = {};
  if (!isAllergen && action !== rule.action) patch.action = action;
  if (!isAllergen && action === "penalize" && penalty !== rule.penalty) patch.penalty = penalty;
  if (trimmed !== rule.message) patch.message = trimmed;
  const dirty = Object.keys(patch).length > 0;
  const title = RULE_KEY_LABELS[rule.rule_key] ?? rule.rule_key;
  const idBase = `rule-${rule.id}`;

  async function save() {
    if (!dirty || messageError) return;
    setSaving(true);
    setActionError(null);
    try {
      const updated = await api.admin.updateGuardRule(rule.id, patch);
      onSaved(updated);
      toast(`Aturan "${title}" disimpan dan langsung berlaku.`, "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 422 && err.fields?.action) {
        setActionError(err.fields.action);
      } else {
        fail(err, "Aturan gagal disimpan.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="grid gap-4 py-5 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[15px] font-semibold text-ink-950">{title}</p>
          <Pill tone="outline" title="Tag menu yang dicek aturan ini">
            Tag: {rule.tag_code}
          </Pill>
        </div>
        {isAllergen ? (
          <>
            <Pill tone="forest">Sembunyikan</Pill>
            <p className="text-[13px] leading-relaxed text-ink-600">Alergi selalu disembunyikan dari rekomendasi.</p>
          </>
        ) : (
          <>
            <div className="-mx-1 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
              <Segmented<GuardAction> label={`Tindakan untuk ${title}`} size="sm" value={action} onChange={setAction} options={ACTION_OPTIONS} />
            </div>
            <p className="text-[13px] leading-relaxed text-ink-600">{ACTION_HELP[action]}</p>
          </>
        )}
        {actionError && (
          <p role="alert" className="rounded-2xl bg-coral-soft px-3 py-2 text-[13px] text-ink-950">
            {actionError}
          </p>
        )}
        {!isAllergen && action === "penalize" && (
          <div className="rounded-2xl bg-ink-50 px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`${idBase}-penalty`} className="text-[12px] font-medium text-ink-600">
                Seberapa jauh diturunkan
              </label>
              <span className="num text-sm font-semibold text-ink-950">{Math.round(penalty * 100)}%</span>
            </div>
            <input
              id={`${idBase}-penalty`}
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={penalty}
              onChange={(e) => setPenalty(Number(e.target.value))}
              aria-valuetext={`${Math.round(penalty * 100)} persen`}
              className="mt-2 h-2 w-full cursor-pointer accent-brand"
            />
            <div className="mt-1 flex justify-between text-[11px] text-ink-600" aria-hidden="true">
              <span>Sedikit</span>
              <span>Jauh ke bawah</span>
            </div>
          </div>
        )}
      </div>
      <div className="min-w-0">
        <label htmlFor={`${idBase}-message`} className="mb-1.5 block pl-1 text-[12px] font-medium text-ink-600">
          Pesan untuk pengguna
        </label>
        <textarea
          id={`${idBase}-message`}
          className={TEXTAREA}
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MESSAGE_MAX}
          aria-invalid={Boolean(messageError)}
        />
        <div className="mt-1.5 flex items-center justify-between gap-3 pl-1">
          <span className={`text-[12px] ${messageError ? "text-coral" : "text-ink-500"}`}>
            {messageError ?? <span className="num">{fmtNum(message.length)}/{MESSAGE_MAX}</span>}
          </span>
          <Button size="sm" variant={dirty ? "primary" : "secondary"} onClick={save} disabled={!dirty || Boolean(messageError) || saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
            Simpan
          </Button>
        </div>
      </div>
    </li>
  );
}

export default function AdminGuardPage() {
  const { data, error, loading, reload, setData } = useAdminQuery("guard-rules", api.admin.guardRules, "Aturan Medical Guard gagal dimuat.");
  const groups = data ? groupRules(data) : [];

  return (
    <AdminPage title="Medical Guard" subtitle="Atur cara Asupin menyaring menu untuk setiap kondisi dan alergi.">
      <div className="flex items-center gap-3 rounded-3xl bg-lime-soft px-4 py-3 ring-1 ring-lime-deep/30 sm:px-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lime text-forest" aria-hidden="true">
          <Zap className="h-4 w-4" strokeWidth={2} />
        </span>
        <p className="text-sm text-ink-900">Perubahan langsung berlaku untuk semua rekomendasi begitu disimpan.</p>
      </div>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      {!data && loading ? (
        <div className="space-y-5" aria-busy="true">
          {[0, 1].map((i) => (
            <Card key={i}>
              <div className="skeleton mb-5 h-6 w-48 rounded-full" />
              <SkeletonRows rows={2} height={120} />
            </Card>
          ))}
        </div>
      ) : data && groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={ShieldCheck}
            title="Belum ada aturan"
            text="Aturan dibuat oleh server saat database disiapkan. Muat ulang setelah server selesai menyiapkannya."
            action={<Button onClick={reload}>Muat ulang</Button>}
          />
        </Card>
      ) : (
        groups.map((g) => (
          <Card key={g.key} className="min-w-0">
            <CardHeader
              eyebrow={g.kind}
              title={g.label}
              action={<Pill tone="ink">{fmtNum(g.rules.length)} aturan</Pill>}
            />
            <ul className="divide-y divide-ink-100">
              {g.rules.map((r) => (
                <RuleEditor
                  key={`${r.id}:${r.action}:${r.penalty}:${r.message}`}
                  rule={r}
                  onSaved={(updated) => setData((prev) => prev.map((it) => (it.id === updated.id ? updated : it)))}
                />
              ))}
            </ul>
          </Card>
        ))
      )}
    </AdminPage>
  );
}
