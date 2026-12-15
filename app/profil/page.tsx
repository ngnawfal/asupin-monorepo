"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Beef,
  Check,
  ChevronDown,
  Coffee,
  Droplet,
  Flame,
  Loader2,
  LogOut,
  Moon,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { PushToggle } from "@/components/ui/PushToggle";
import { FoodTagInput } from "@/components/ui/FoodTagInput";
import { Button, Card, CardHeader, Eyebrow, StatCard, TONE, SLOT_TONE } from "@/components/ds";
import { api, ApiError } from "@/lib/api";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { GOAL_LABELS, RULE_KEY_LABELS, displayEmail } from "@/lib/format";
import type {
  ActivityLevel,
  Goal,
  MealSlot,
  MedicalOptionsResponse,
  ReminderDto,
} from "@/lib/types";

const DEFAULT_REMINDERS: ReminderDto[] = [
  { slot: "Pagi", local_time: "07:00", enabled: true },
  { slot: "Siang", local_time: "12:30", enabled: true },
  { slot: "Malam", local_time: "19:00", enabled: false },
];

const SLOT_ICON: Record<string, LucideIcon> = { Pagi: Coffee, Siang: Sun, Malam: Moon };

const INPUT =
  "h-11 w-full rounded-full bg-ink-50 px-4 text-sm text-ink-950 ring-1 ring-transparent transition-[background-color,box-shadow] placeholder:text-ink-500 hover:ring-ink-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand";

const CHIP =
  "press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

function Field({
  id,
  label,
  className = "",
  children,
}: {
  id: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block pl-1 text-[12px] font-medium text-ink-600">
        {label}
      </label>
      {children}
    </div>
  );
}

function SelectPill({
  id,
  value,
  onChange,
  children,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} cursor-pointer appearance-none pr-10`}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
        aria-hidden="true"
      />
    </div>
  );
}

function Switch({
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
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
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

export default function ProfilPage() {
  const router = useRouter();
  const { profile, refreshProfile, logout, clearSession, isAuthenticated, authReady, toast } =
    useApp();

  // Body & goal form
  const [name, setName] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("light");
  const [goal, setGoal] = useState<Goal>("maintain");
  const [dailyBudget, setDailyBudget] = useState("");
  const [otherNote, setOtherNote] = useState("");
  const [consentTraining, setConsentTraining] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Medical Guard form
  const [medicalOptions, setMedicalOptions] =
    useState<MedicalOptionsResponse | null>(null);
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [avoidFoods, setAvoidFoods] = useState<string[]>([]);
  const [savingMedical, setSavingMedical] = useState(false);

  // Reminders
  const [reminders, setReminders] = useState<ReminderDto[]>(DEFAULT_REMINDERS);
  const [savingReminders, setSavingReminders] = useState(false);

  // Delete account modal
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const deleteDialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(confirmDeleteOpen, deleteDialogRef, () => setConfirmDeleteOpen(false));

  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    api
      .getMedicalOptions()
      .then(setMedicalOptions)
      .catch(() => {});
    api
      .getReminders()
      .then((res) => {
        if (res.reminders && res.reminders.length > 0) {
          const map = new Map(res.reminders.map((r) => [r.slot, r]));
          setReminders(
            (["Pagi", "Siang", "Malam"] as MealSlot[]).map(
              (slot) =>
                map.get(slot) ||
                DEFAULT_REMINDERS.find((d) => d.slot === slot)!
            )
          );
        }
      })
      .catch(() => {});
  }, [authReady, isAuthenticated]);

  useEffect(() => {
    if (!profile) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(profile.name ?? "");
    setHeightCm(String(profile.body.height_cm));
    setWeightKg(String(profile.body.weight_kg));
    setBirthDate(profile.body.birth_date);
    setActivityLevel(profile.body.activity_level);
    setGoal(profile.goal);
    setDailyBudget(String(profile.daily_budget_idr));
    setOtherNote(profile.other_conditions_note || "");
    setConsentTraining(profile.consent_training);
    setMedicalConditions(profile.medical_conditions);
    setAllergies(profile.allergies);
    setAvoidFoods(profile.avoid_foods ?? []);
  }, [profile]);

  useEffect(() => {
    if (!confirmDeleteOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setConfirmDeleteOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirmDeleteOpen]);

  function toggleList(list: string[], code: string) {
    return list.includes(code)
      ? list.filter((c) => c !== code)
      : [...list, code];
  }

  function updateReminder(idx: number, patch: Partial<ReminderDto>) {
    setReminders((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.patchProfile({
        name: name.trim(),
        height_cm: Number(heightCm),
        weight_kg: Number(weightKg),
        birth_date: birthDate,
        activity_level: activityLevel,
        goal,
        daily_budget_idr: Number(dailyBudget),
        other_conditions_note: otherNote.trim(),
        consent_training: consentTraining,
      });
      await refreshProfile();
      toast("Profil & target gizi berhasil diperbarui!", "success");
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal memperbarui profil.",
        "error"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveMedical() {
    setSavingMedical(true);
    try {
      await api.updateMedical({
        medical_conditions: medicalConditions,
        allergies,
        avoid_foods: avoidFoods,
      });
      await refreshProfile();
      toast("Aturan Medical Guard diperbarui!", "success");
    } catch (err) {
      toast(
        err instanceof ApiError
          ? err.message
          : "Gagal memperbarui riwayat medis.",
        "error"
      );
    } finally {
      setSavingMedical(false);
    }
  }

  async function handleSaveReminders() {
    setSavingReminders(true);
    try {
      await api.updateReminders(reminders);
      toast("Pengingat makan disimpan!", "success");
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal menyimpan pengingat.",
        "error"
      );
    } finally {
      setSavingReminders(false);
    }
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    try {
      await api.deleteAccount();
      clearSession();
      toast("Akun dan seluruh data berhasil dihapus.", "info");
      router.replace("/login");
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal menghapus akun.",
        "error"
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  const conditionOptions = medicalOptions?.medical_conditions || [
    { code: "gerd", label: "Maag / GERD" },
    { code: "diabetes", label: "Diabetes" },
    { code: "hypertension", label: "Darah Tinggi" },
    { code: "high_cholesterol", label: "Kolesterol Tinggi" },
    { code: "gout", label: "Asam Urat" },
  ];
  const allergyOptions = medicalOptions?.allergies || [
    { code: "peanut", label: "Kacang" },
    { code: "seafood", label: "Seafood" },
    { code: "egg", label: "Telur" },
    { code: "milk", label: "Susu" },
  ];

  return (
    <AppShell
      title="Profil & Medical Guard"
      subtitle="Atur data tubuh, kondisi kesehatan, budget, dan pengingat."
    >
      <div className="space-y-5">
        {/* Profile hero */}
        {profile ? (
          <Card tone="forest" className="anim-rise relative overflow-hidden">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <span
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-lime text-[26px] font-semibold text-forest shadow-[0_0_0_6px_rgba(255,255,255,0.08)]"
                  aria-hidden="true"
                >
                  {((profile.name ?? "").trim()[0] || "A").toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[22px] font-semibold tracking-[-0.02em] text-white">
                    {profile.name || "Pengguna Asupin"}
                  </p>
                  <p className="truncate text-[13px] text-white/70">{displayEmail(profile.email)}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {[
                      `${profile.body.age} tahun`,
                      `${profile.body.height_cm} cm`,
                      `${profile.body.weight_kg} kg`,
                    ].map((chip) => (
                      <span
                        key={chip}
                        className="glass num inline-flex h-7 items-center rounded-full px-3 text-[12px] font-medium text-white"
                      >
                        {chip}
                      </span>
                    ))}
                    <span className="inline-flex h-7 items-center rounded-full bg-lime px-3 text-[12px] font-semibold text-forest">
                      {GOAL_LABELS[profile.goal] || profile.goal}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 lg:w-[300px]">
                {[
                  { label: "BMR", value: profile.nutrition_targets.bmr_kcal },
                  { label: "TDEE", value: profile.nutrition_targets.tdee_kcal },
                ].map((m) => (
                  <div key={m.label} className="glass rounded-2xl px-4 py-3">
                    <p className="text-[12px] font-medium text-white/70">{m.label}</p>
                    <p className="num mt-0.5 text-[24px] font-medium leading-tight tracking-[-0.03em] text-white">
                      {m.value}
                      <span className="ml-1 text-[12px] font-normal tracking-normal text-white/60">kkal</span>
                    </p>
                  </div>
                ))}
                <p className="col-span-2 text-[12px] text-white/60">
                  Dihitung otomatis dengan rumus Mifflin-St Jeor.
                </p>
              </div>
            </div>
          </Card>
        ) : (
          <div className="skeleton h-[180px] rounded-3xl!" aria-hidden="true" />
        )}

        {/* Daily targets */}
        {profile && (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            <StatCard
              icon={Flame}
              tint="lime"
              label="Target harian"
              value={profile.nutrition_targets.target_kcal}
              context="kkal per hari"
              className="anim-rise"
            />
            <StatCard
              icon={Beef}
              tint="teal"
              label="Protein"
              value={profile.nutrition_targets.target_macros.protein_g}
              unit="g"
              context="Per hari"
              className="anim-rise"
              style={{ "--d": "60ms" } as React.CSSProperties}
            />
            <StatCard
              icon={Wheat}
              tint="mint"
              label="Karbo"
              value={profile.nutrition_targets.target_macros.carbs_g}
              unit="g"
              context="Per hari"
              className="anim-rise"
              style={{ "--d": "120ms" } as React.CSSProperties}
            />
            <StatCard
              icon={Droplet}
              tint="sky"
              label="Lemak"
              value={profile.nutrition_targets.target_macros.fat_g}
              unit="g"
              context="Per hari"
              className="anim-rise"
              style={{ "--d": "180ms" } as React.CSSProperties}
            />
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          {/* Profile form */}
          <Card as="div">
            <form onSubmit={handleSaveProfile}>
              <CardHeader
                title="Data tubuh & budget"
                description="Dipakai untuk menghitung target gizi dan memilih menu sesuai dompetmu."
              />

              <Eyebrow className="mb-3">Data diri</Eyebrow>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="pf-name" label="Nama">
                  <input
                    id="pf-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={INPUT}
                  />
                </Field>
                <Field id="pf-birth" label="Tanggal lahir">
                  <input
                    id="pf-birth"
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={INPUT}
                  />
                </Field>
                <Field id="pf-height" label="Tinggi (cm)">
                  <input
                    id="pf-height"
                    type="number"
                    step="0.5"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className={`${INPUT} num`}
                  />
                </Field>
                <Field id="pf-weight" label="Berat (kg)">
                  <input
                    id="pf-weight"
                    type="number"
                    step="0.5"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className={`${INPUT} num`}
                  />
                </Field>
              </div>

              <div className="my-5 border-t border-ink-100" />

              <Eyebrow className="mb-3">Tujuan & budget</Eyebrow>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="pf-goal" label="Tujuan gizi">
                  <SelectPill id="pf-goal" value={goal} onChange={(v) => setGoal(v as Goal)}>
                    <option value="cutting">Cutting (−300 kkal)</option>
                    <option value="maintain">Maintain (Tetap)</option>
                    <option value="bulking">Bulking (+300 kkal)</option>
                  </SelectPill>
                </Field>
                <Field id="pf-activity" label="Aktivitas">
                  <SelectPill
                    id="pf-activity"
                    value={activityLevel}
                    onChange={(v) => setActivityLevel(v as ActivityLevel)}
                  >
                    <option value="sedentary">Sedentary (1.2)</option>
                    <option value="light">Ringan (1.375)</option>
                    <option value="moderate">Sedang (1.55)</option>
                    <option value="active">Tinggi (1.725)</option>
                    <option value="very_active">Sangat Aktif (1.9)</option>
                  </SelectPill>
                </Field>
                <Field id="pf-budget" label="Budget harian" className="sm:col-span-2">
                  <div className="relative">
                    <span
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-medium text-ink-500"
                      aria-hidden="true"
                    >
                      Rp
                    </span>
                    <input
                      id="pf-budget"
                      type="number"
                      step="1000"
                      min={3000}
                      value={dailyBudget}
                      onChange={(e) => setDailyBudget(e.target.value)}
                      className={`${INPUT} num pl-11`}
                    />
                  </div>
                </Field>
                <Field id="pf-note" label="Kondisi lain yang tidak ada di daftar" className="sm:col-span-2">
                  <input
                    id="pf-note"
                    type="text"
                    value={otherNote}
                    onChange={(e) => setOtherNote(e.target.value)}
                    placeholder="Misal: anemia, sedang pemulihan tifus"
                    aria-describedby="pf-note-hint"
                    className={INPUT}
                  />
                  <p id="pf-note-hint" className="mt-2 text-[13px] text-ink-500">
                    Dicatat untuk Asisten AI. Untuk menyaring menu, isi Makanan yang dihindari di Medical Guard.
                  </p>
                </Field>
              </div>

              <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl bg-ink-50 p-3.5 text-[13px] leading-relaxed text-ink-700">
                <input
                  type="checkbox"
                  checked={consentTraining}
                  onChange={(e) => setConsentTraining(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-brand"
                />
                <span>
                  Izinkan foto food-scan dipakai untuk pelatihan model (opsional;
                  tanpa centang foto dihapus setelah 90 hari).
                </span>
              </label>

              <div className="mt-5 flex justify-end">
                <Button type="submit" disabled={savingProfile} className="w-full sm:w-auto">
                  {savingProfile ? (
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  Simpan perubahan profil
                </Button>
              </div>
            </form>
          </Card>

          <div className="space-y-5">
            {/* Medical Guard */}
            <Card>
              <CardHeader
                title="Medical Guard"
                description="Pilih kondisi dan alergimu. Menu yang tidak cocok akan ditandai."
                action={
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand"
                    aria-hidden="true"
                  >
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                }
              />

              <p className="mb-2 text-[12px] font-medium text-ink-600">Riwayat penyakit</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Riwayat penyakit">
                {conditionOptions.map((mc) => {
                  const active = medicalConditions.includes(mc.code);
                  return (
                    <button
                      key={mc.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMedicalConditions((p) => toggleList(p, mc.code))}
                      className={`${CHIP} ${
                        active
                          ? "bg-forest text-white"
                          : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-lime" aria-hidden="true" />}
                      {mc.label}
                    </button>
                  );
                })}
              </div>

              <p className="mb-2 mt-5 text-[12px] font-medium text-ink-600">
                Alergi (selalu dikecualikan)
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Alergi">
                {allergyOptions.map((al) => {
                  const active = allergies.includes(al.code);
                  return (
                    <button
                      key={al.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAllergies((p) => toggleList(p, al.code))}
                      className={`${CHIP} ${
                        active
                          ? "bg-coral-soft text-ink-950 ring-1 ring-coral"
                          : "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50"
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-coral" aria-hidden="true" />}
                      {al.label}
                    </button>
                  );
                })}
              </div>

              <p className="mb-2 mt-5 text-[12px] font-medium text-ink-600">
                <label htmlFor="pf-avoid">Makanan yang dihindari</label>
              </p>
              <FoodTagInput id="pf-avoid" value={avoidFoods} onChange={setAvoidFoods} describedBy="pf-avoid-hint" />
              <p id="pf-avoid-hint" className="mt-2 text-[13px] text-ink-500">
                Menu yang nama atau bahannya memuat kata ini tidak akan direkomendasikan.
              </p>

              {profile && profile.medical_guard_rules.length > 0 && (
                <div className="mt-5 rounded-2xl bg-ink-50 p-3.5">
                  <p className="mb-2 text-[12px] font-medium text-ink-600">Aturan aktif saat ini</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.medical_guard_rules.map((r) => (
                      <span
                        key={r}
                        className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[12px] font-medium text-ink-800 ring-1 ring-ink-100"
                      >
                        {RULE_KEY_LABELS[r] || r}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5 flex justify-end">
                <Button disabled={savingMedical} onClick={handleSaveMedical} className="w-full sm:w-auto">
                  {savingMedical ? (
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  Simpan Medical Guard
                </Button>
              </div>
            </Card>

            {/* Reminders */}
            <Card id="pengingat" className="scroll-mt-24">
              <CardHeader
                title="Pengingat makan"
                description="Atur jam pengingat untuk tiap waktu makan."
              />

              <PushToggle />

              <ul className="mt-3 divide-y divide-ink-100">
                {reminders.map((rem, idx) => {
                  const t = TONE[SLOT_TONE[rem.slot] ?? "ink"];
                  const Icon = SLOT_ICON[rem.slot] ?? Sun;
                  return (
                    <li key={rem.slot} className="flex items-center gap-3 py-3">
                      <span
                        className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-full sm:flex ${t.soft} text-forest`}
                        aria-hidden="true"
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink-950">Makan {rem.slot}</p>
                        <p className="text-[12px] text-ink-500">{rem.enabled ? "Aktif" : "Mati"}</p>
                      </div>
                      <input
                        type="time"
                        aria-label={`Jam pengingat makan ${rem.slot}`}
                        value={rem.local_time}
                        onChange={(e) => updateReminder(idx, { local_time: e.target.value })}
                        className="num h-10 rounded-full bg-ink-50 px-3.5 text-[13px] font-medium text-ink-950 ring-1 ring-transparent transition hover:ring-ink-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand"
                      />
                      <Switch
                        checked={rem.enabled}
                        onChange={(v) => updateReminder(idx, { enabled: v })}
                        label={`Pengingat makan ${rem.slot}`}
                      />
                    </li>
                  );
                })}
              </ul>

              <div className="mt-3 flex justify-end">
                <Button disabled={savingReminders} onClick={handleSaveReminders} className="w-full sm:w-auto">
                  {savingReminders ? (
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  Simpan pengingat
                </Button>
              </div>
            </Card>
          </div>
        </div>

        {/* Account */}
        <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
              Keamanan & privasi akun
            </h2>
            <p className="mt-0.5 max-w-xl text-[13px] leading-relaxed text-ink-500">
              Keluar dari sesi saat ini atau hapus permanen akun beserta seluruh
              catatan makan dan data kesehatanmu.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Button variant="secondary" onClick={logout} className="flex-1 sm:flex-none">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Keluar
            </Button>
            <Button variant="danger" onClick={() => setConfirmDeleteOpen(true)} className="flex-1 sm:flex-none">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Hapus akun
            </Button>
          </div>
        </Card>
      </div>

      {/* Delete account confirmation */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-ink-950/50 backdrop-blur-[2px]"
            aria-hidden="true"
            onClick={() => setConfirmDeleteOpen(false)}
          />
          <div
            ref={deleteDialogRef}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            aria-describedby="delete-desc"
            className="anim-rise relative w-full max-w-md rounded-3xl bg-surface p-6 shadow-float outline-none"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-coral-soft text-coral">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 id="delete-title" className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
              Hapus Akun Permanen?
            </h3>
            <p id="delete-desc" className="mt-1.5 text-sm leading-relaxed text-ink-600">
              Seluruh data profil, riwayat medis, catatan makan, rencana
              Mode Tanggal Tua, dan foto scan akan dihapus permanen dan
              tidak bisa dibatalkan.
            </p>
            <div className="mt-6 flex gap-2.5">
              <Button
                variant="secondary"
                onClick={() => setConfirmDeleteOpen(false)}
                className="flex-1"
                autoFocus
              >
                Batal
              </Button>
              <Button
                variant="danger"
                disabled={deletingAccount}
                onClick={handleDeleteAccount}
                className="flex-1"
              >
                {deletingAccount && (
                  <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                )}
                Ya, Hapus Permanen
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
