"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Check,
  Flame,
  Loader2,
  LogOut,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { PushToggle } from "@/components/ui/PushToggle";
import { api, ApiError, clearAuthSession } from "@/lib/api";
import { GOAL_LABELS, RULE_KEY_LABELS } from "@/lib/format";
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

export default function ProfilPage() {
  const router = useRouter();
  const { profile, refreshProfile, logout, isAuthenticated, authReady, toast } =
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
  const [savingMedical, setSavingMedical] = useState(false);

  // Reminders
  const [reminders, setReminders] = useState<ReminderDto[]>(DEFAULT_REMINDERS);
  const [savingReminders, setSavingReminders] = useState(false);

  // Delete account modal
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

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
    setName(profile.name);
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
  }, [profile]);

  function toggleList(list: string[], code: string) {
    return list.includes(code)
      ? list.filter((c) => c !== code)
      : [...list, code];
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
      clearAuthSession();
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

  return (
    <AppShell
      title="Profil & Medical Guard"
      subtitle="Atur data tubuh, budget harian, riwayat kesehatan, dan pengingat makanmu."
    >
      <div className="space-y-6">
        {/* Calculated Targets Card */}
        {profile && (
          <div className="bg-gradient-to-br from-[#1b7a56] to-[#135c40] text-white rounded-3xl p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Flame className="h-5 w-5 text-emerald-200" />
                  Target Gizi Otomatis (Mifflin-St Jeor)
                </h2>
                <p className="text-xs text-emerald-100/85 mt-0.5">
                  Usia {profile.body.age} th ·{" "}
                  {GOAL_LABELS[profile.goal] || profile.goal}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
                {profile.email}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-emerald-100">BMR</p>
                <p className="text-base font-bold mt-0.5">
                  {profile.nutrition_targets.bmr_kcal} kkal
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-emerald-100">TDEE</p>
                <p className="text-base font-bold mt-0.5">
                  {profile.nutrition_targets.tdee_kcal} kkal
                </p>
              </div>
              <div className="rounded-2xl bg-white text-[#1b7a56] p-3">
                <p className="text-[11px] font-semibold">Target Harian</p>
                <p className="text-base font-bold mt-0.5">
                  {profile.nutrition_targets.target_kcal} kkal
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-emerald-100">Protein</p>
                <p className="text-base font-bold mt-0.5">
                  {profile.nutrition_targets.target_macros.protein_g} g
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-emerald-100">Karbo</p>
                <p className="text-base font-bold mt-0.5">
                  {profile.nutrition_targets.target_macros.carbs_g} g
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-emerald-100">Lemak</p>
                <p className="text-base font-bold mt-0.5">
                  {profile.nutrition_targets.target_macros.fat_g} g
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Profile Edit Form */}
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4"
          >
            <h3 className="font-bold text-emerald-950 flex items-center gap-2 border-b border-emerald-100 pb-3">
              <User className="h-4 w-4 text-[#1b7a56]" />
              Data Profil & Budget
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Nama
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Tinggi (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Berat (kg)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Tanggal Lahir
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Budget Harian (Rp)
                </label>
                <input
                  type="number"
                  step="1000"
                  min={3000}
                  value={dailyBudget}
                  onChange={(e) => setDailyBudget(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Tujuan Gizi
                </label>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as Goal)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="cutting">Cutting (−300 kkal)</option>
                  <option value="maintain">Maintain (Tetap)</option>
                  <option value="bulking">Bulking (+300 kkal)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Aktivitas
                </label>
                <select
                  value={activityLevel}
                  onChange={(e) =>
                    setActivityLevel(e.target.value as ActivityLevel)
                  }
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="sedentary">Sedentary (1.2)</option>
                  <option value="light">Ringan (1.375)</option>
                  <option value="moderate">Sedang (1.55)</option>
                  <option value="active">Tinggi (1.725)</option>
                  <option value="very_active">Sangat Aktif (1.9)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Catatan Kondisi Lainnya
                </label>
                <input
                  type="text"
                  value={otherNote}
                  onChange={(e) => setOtherNote(e.target.value)}
                  placeholder="Disimpan sebagai catatan pribadi"
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-emerald-800 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={consentTraining}
                onChange={(e) => setConsentTraining(e.target.checked)}
                className="mt-0.5 accent-[#1b7a56]"
              />
              <span>
                Izinkan foto food-scan dipakai untuk pelatihan model (opsional;
                tanpa centang foto dihapus setelah 90 hari).
              </span>
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Simpan Perubahan Profil
            </button>
          </form>

          {/* Medical Guard & Reminders */}
          <div className="space-y-6">
            {/* Medical Guard */}
            <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4">
              <h3 className="font-bold text-emerald-950 flex items-center gap-2 border-b border-emerald-100 pb-3">
                <ShieldCheck className="h-4 w-4 text-[#1b7a56]" />
                Medical Guard (Penyakit & Alergi)
              </h3>

              <div>
                <p className="text-xs font-semibold text-emerald-900 mb-2">
                  Riwayat Penyakit
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    medicalOptions?.medical_conditions || [
                      { code: "gerd", label: "Maag / GERD" },
                      { code: "diabetes", label: "Diabetes" },
                      { code: "hypertension", label: "Darah Tinggi" },
                      { code: "high_cholesterol", label: "Kolesterol Tinggi" },
                      { code: "gout", label: "Asam Urat" },
                    ]
                  ).map((mc) => {
                    const active = medicalConditions.includes(mc.code);
                    return (
                      <button
                        key={mc.code}
                        type="button"
                        onClick={() =>
                          setMedicalConditions((p) => toggleList(p, mc.code))
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                          active
                            ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                            : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {mc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-emerald-900 mb-2">
                  Alergi (Selalu Dikecualikan)
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    medicalOptions?.allergies || [
                      { code: "peanut", label: "Kacang" },
                      { code: "seafood", label: "Seafood" },
                      { code: "egg", label: "Telur" },
                      { code: "milk", label: "Susu" },
                    ]
                  ).map((al) => {
                    const active = allergies.includes(al.code);
                    return (
                      <button
                        key={al.code}
                        type="button"
                        onClick={() =>
                          setAllergies((p) => toggleList(p, al.code))
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                          active
                            ? "bg-red-600 text-white border-red-600"
                            : "bg-white text-emerald-900 border-emerald-200 hover:bg-red-50"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {al.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {profile && profile.medical_guard_rules.length > 0 && (
                <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3">
                  <p className="text-[11px] font-bold text-emerald-800 mb-1.5">
                    Aturan Aktif Saat Ini:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.medical_guard_rules.map((r) => (
                      <span
                        key={r}
                        className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[11px] font-medium text-emerald-900"
                      >
                        {RULE_KEY_LABELS[r] || r}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={savingMedical}
                onClick={handleSaveMedical}
                className="w-full py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingMedical ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                Simpan Medical Guard
              </button>
            </div>

            {/* Reminders */}
            <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4">
              <h3 className="font-bold text-emerald-950 flex items-center gap-2 border-b border-emerald-100 pb-3">
                <Bell className="h-4 w-4 text-[#1b7a56]" />
                Pengingat Makan
              </h3>

              <PushToggle />

              <div className="space-y-2.5">
                {reminders.map((rem, idx) => (
                  <div
                    key={rem.slot}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#f4faf7] border border-emerald-100 px-3.5 py-2.5"
                  >
                    <label className="flex items-center gap-2.5 text-sm font-semibold text-emerald-950 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rem.enabled}
                        onChange={(e) =>
                          setReminders((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, enabled: e.target.checked }
                                : item
                            )
                          )
                        }
                        className="accent-[#1b7a56] h-4 w-4"
                      />
                      <span>Makan {rem.slot}</span>
                    </label>
                    <input
                      type="time"
                      value={rem.local_time}
                      onChange={(e) =>
                        setReminders((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, local_time: e.target.value }
                              : item
                          )
                        )
                      }
                      className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-950"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={savingReminders}
                onClick={handleSaveReminders}
                className="w-full py-2.5 rounded-xl border border-[#1b7a56] text-[#1b7a56] hover:bg-emerald-50 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingReminders ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Simpan Pengingat
              </button>
            </div>
          </div>
        </div>

        {/* Account Actions */}
        <div className="bg-white rounded-2xl border border-red-100 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="font-bold text-emerald-950 text-sm">
              Keamanan & Privasi Akun
            </h3>
            <p className="text-xs text-emerald-800/75 mt-0.5">
              Keluar dari sesi saat ini atau hapus permanen akun beserta seluruh
              catatan makan dan data kesehatanmu.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-xl border border-emerald-200 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Hapus Akun
            </button>
          </div>
        </div>
      </div>

      {/* Delete Account Modal */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-emerald-950/50 backdrop-blur-[2px]"
            onClick={() => setConfirmDeleteOpen(false)}
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-red-200 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-emerald-950">
                  Hapus Akun Permanen?
                </h3>
                <p className="text-xs text-emerald-800/80 mt-1 leading-relaxed">
                  Seluruh data profil, riwayat medis, catatan makan, rencana
                  Mode Tanggal Tua, dan foto scan akan dihapus permanen dan
                  tidak bisa dibatalkan.
                </p>
              </div>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-emerald-200 text-xs font-semibold text-emerald-900 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleDeleteAccount}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {deletingAccount && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
