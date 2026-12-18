"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { Drawer } from "@/components/admin/Dialogs";
import { Button } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { FoodTagInput } from "@/components/ui/FoodTagInput";
import { api, ApiError } from "@/lib/api";
import { RULE_KEY_LABELS } from "@/lib/format";
import type { OptionItem } from "@/lib/types";

const FALLBACK_CONDITIONS: OptionItem[] = [
  { code: "gerd", label: "Maag / GERD" },
  { code: "diabetes", label: "Diabetes" },
  { code: "hypertension", label: "Darah Tinggi" },
  { code: "high_cholesterol", label: "Kolesterol Tinggi" },
  { code: "gout", label: "Asam Urat" },
];
const FALLBACK_ALLERGIES: OptionItem[] = [
  { code: "peanut", label: "Kacang" },
  { code: "seafood", label: "Seafood" },
  { code: "egg", label: "Telur" },
  { code: "milk", label: "Susu" },
];

const CHIP =
  "press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

/** Accessible on/off switch, same look as the one on the profile page. */
export function GuardSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
        checked ? "bg-brand" : "bg-ink-200"
      }`}
    >
      <span
        className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

function toggle(list: string[], code: string) {
  return list.includes(code) ? list.filter((c) => c !== code) : [...list, code];
}

/**
 * Medical Guard popup: on/off (applies at once, stored per device), the rules the server
 * applied to this search, and the conditions, allergies and custom foods that the rules come
 * from. Those are saved to the profile through the existing PUT /profile/medical, so the
 * backend rebuilds the rule list from them.
 */
export function GuardSettingsDrawer({
  open,
  guardOn,
  rules,
  onGuardChange,
  onClose,
  onSaved,
}: {
  open: boolean;
  guardOn: boolean;
  /** Rule keys the server applied to the current results. */
  rules: string[];
  onGuardChange: (on: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { profile, refreshProfile, toast } = useApp();
  const [conditions, setConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [avoidFoods, setAvoidFoods] = useState<string[]>([]);
  const [options, setOptions] = useState<{ medical_conditions: OptionItem[]; allergies: OptionItem[] } | null>(null);
  const [saving, setSaving] = useState(false);

  // Load the current values each time the popup opens.
  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setConditions(profile?.medical_conditions ?? []);
      setAllergies(profile?.allergies ?? []);
      setAvoidFoods(profile?.avoid_foods ?? []);
    });
    if (!options) {
      api.getMedicalOptions().then(
        (res) => active && setOptions(res),
        () => {}
      );
    }
    return () => {
      active = false;
    };
  }, [open, profile, options]);

  const conditionOptions = options?.medical_conditions?.length ? options.medical_conditions : FALLBACK_CONDITIONS;
  const allergyOptions = options?.allergies?.length ? options.allergies : FALLBACK_ALLERGIES;

  const sortJoin = (l: string[]) => [...l].sort().join();
  const changed =
    sortJoin(profile?.medical_conditions ?? []) !== sortJoin(conditions) ||
    sortJoin(profile?.allergies ?? []) !== sortJoin(allergies) ||
    sortJoin(profile?.avoid_foods ?? []) !== sortJoin(avoidFoods);

  async function save() {
    setSaving(true);
    try {
      await api.updateMedical({ medical_conditions: conditions, allergies, avoid_foods: avoidFoods });
      await refreshProfile();
      toast("Aturan Medical Guard disimpan.", "success");
      onSaved();
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "Gagal menyimpan Medical Guard.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open={open}
      placement="center"
      title="Medical Guard"
      onClose={onClose}
      footer={
        changed ? (
          <>
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Batal
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Simpan aturan
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Selesai
          </Button>
        )
      }
    >
      <div className="flex items-center gap-3 rounded-2xl bg-ink-50 px-4 py-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${guardOn ? "bg-brand-soft text-brand" : "bg-ink-100 text-ink-500"}`}
          aria-hidden="true"
        >
          {guardOn ? <ShieldCheck className="h-[18px] w-[18px]" /> : <ShieldOff className="h-[18px] w-[18px]" />}
        </span>
        <p className="min-w-0 flex-1 text-sm font-semibold text-ink-950">Saring menu</p>
        <GuardSwitch checked={guardOn} onChange={onGuardChange} label="Medical Guard" />
      </div>

      {!guardOn && (
        <p role="status" className="mt-2 rounded-2xl bg-coral-soft px-4 py-3 text-[13px] leading-relaxed text-ink-900">
          Saat mati, menu tidak dicek terhadap kondisi dan alergimu.
          {rules.length > 0 && ` Server masih menyaring ${rules.length} aturan karena belum mendukung Medical Guard mati.`}
        </p>
      )}

      {guardOn && (
        <section className="mt-5" aria-labelledby="guard-active-rules">
          <h3 id="guard-active-rules" className="mb-2 text-[13px] font-semibold text-ink-900">
            Aturan aktif
          </h3>
          {rules.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {rules.map((r) => (
                <li
                  key={r}
                  className="inline-flex h-7 items-center rounded-full bg-brand-soft px-3 text-[12px] font-medium text-brand-deep"
                >
                  {RULE_KEY_LABELS[r] || r}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-ink-500">Belum ada aturan. Pilih kondisi atau alergi di bawah.</p>
          )}
        </section>
      )}

      <fieldset className={`mt-5 border-t border-ink-100 pt-5 ${guardOn ? "" : "opacity-50"}`} disabled={!guardOn}>
        <legend className="sr-only">Atur aturan</legend>
        <p className="mb-2 text-[13px] font-semibold text-ink-900">Kondisi kesehatan</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kondisi kesehatan">
          {conditionOptions.map((o) => {
            const active = conditions.includes(o.code);
            return (
              <button
                key={o.code}
                type="button"
                aria-pressed={active}
                onClick={() => setConditions((p) => toggle(p, o.code))}
                className={`${CHIP} ${active ? "bg-forest text-white" : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"}`}
              >
                {active && <Check className="h-3.5 w-3.5 text-lime" aria-hidden="true" />}
                {o.label}
              </button>
            );
          })}
        </div>

        <p className="mb-2 mt-5 text-[13px] font-semibold text-ink-900">Alergi</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Alergi">
          {allergyOptions.map((o) => {
            const active = allergies.includes(o.code);
            return (
              <button
                key={o.code}
                type="button"
                aria-pressed={active}
                onClick={() => setAllergies((p) => toggle(p, o.code))}
                className={`${CHIP} ${active ? "bg-coral-soft text-ink-950 ring-1 ring-coral" : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"}`}
              >
                {active && <Check className="h-3.5 w-3.5 text-coral" aria-hidden="true" />}
                {o.label}
              </button>
            );
          })}
        </div>

        <label htmlFor="guard-avoid" className="mb-2 mt-5 block text-[13px] font-semibold text-ink-900">
          Aturan sendiri: makanan yang dihindari
        </label>
        <FoodTagInput id="guard-avoid" value={avoidFoods} onChange={setAvoidFoods} />
      </fieldset>
    </Drawer>
  );
}
