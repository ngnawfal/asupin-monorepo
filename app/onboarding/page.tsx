"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Leaf, Loader2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  ActivityLevel,
  Gender,
  Goal,
  RegisterOptionsResponse,
} from "@/lib/types";
import { useApp } from "@/components/providers/AppProvider";

export default function OnboardingPage() {
  const router = useRouter();
  const { refreshProfile, toast } = useApp();

  const [options, setOptions] = useState<RegisterOptionsResponse | null>(null);
  const [birthDate, setBirthDate] = useState("2004-01-15");
  const [gender, setGender] = useState<Gender>("male");
  const [heightCm, setHeightCm] = useState("170");
  const [weightKg, setWeightKg] = useState("65");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("light");
  const [goal, setGoal] = useState<Goal>("maintain");
  const [dailyBudget, setDailyBudget] = useState("30000");
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    api
      .getRegisterOptions()
      .then(setOptions)
      .catch(() => {});
  }, []);

  function toggleItem(list: string[], code: string) {
    return list.includes(code)
      ? list.filter((c) => c !== code)
      : [...list, code];
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await api.nutriSetup({
        birth_date: birthDate,
        gender,
        height_cm: Number(heightCm),
        weight_kg: Number(weightKg),
        activity_level: activityLevel,
        goal,
        daily_budget_idr: Number(dailyBudget) || 30000,
        medical_conditions: medicalConditions,
        allergies,
      });
      await refreshProfile();
      toast("Profil gizi berhasil disiapkan!", "success");
      router.replace("/");
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Gagal menyimpan profil gizi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4faf7] py-10 px-4">
      <div className="max-w-xl mx-auto bg-white rounded-3xl shadow-sm border border-emerald-100 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-10 w-10 rounded-xl bg-[#1b7a56] text-white flex items-center justify-center">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-emerald-950">
              Lengkapi Profil Gizimu
            </h1>
            <p className="text-xs text-emerald-700">
              Diperlukan agar Asupin dapat menghitung target gizi & Medical Guard
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                Tanggal Lahir
              </label>
              <input
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                Jenis Kelamin
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="male">Laki-laki</option>
                <option value="female">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                Tinggi (cm)
              </label>
              <input
                type="number"
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                Berat (kg)
              </label>
              <input
                type="number"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                Tujuan
              </label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as Goal)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="maintain">Maintain (Tetap)</option>
                <option value="cutting">Cutting (−300 kkal)</option>
                <option value="bulking">Bulking (+300 kkal)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1">
                Budget Harian (Rp)
              </label>
              <input
                type="number"
                step="1000"
                min="3000"
                value={dailyBudget}
                onChange={(e) => setDailyBudget(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-900 mb-1">
              Aktivitas Harian
            </label>
            <select
              value={activityLevel}
              onChange={(e) =>
                setActivityLevel(e.target.value as ActivityLevel)
              }
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm bg-white"
            >
              {(
                options?.activity_levels || [
                  { code: "sedentary", label: "Kebanyakan duduk" },
                  { code: "light", label: "Aktivitas ringan" },
                  { code: "moderate", label: "Aktivitas sedang" },
                  { code: "active", label: "Aktivitas tinggi" },
                  { code: "very_active", label: "Sangat aktif" },
                ]
              ).map((a) => (
                <option key={a.code} value={a.code}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>

          {options && (
            <>
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                  Riwayat Penyakit
                </label>
                <div className="flex flex-wrap gap-2">
                  {options.medical_conditions.map((mc) => {
                    const active = medicalConditions.includes(mc.code);
                    return (
                      <button
                        key={mc.code}
                        type="button"
                        onClick={() =>
                          setMedicalConditions((p) => toggleItem(p, mc.code))
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                          active
                            ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                            : "bg-white text-emerald-900 border-emerald-200"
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
                <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                  Alergi
                </label>
                <div className="flex flex-wrap gap-2">
                  {options.allergies.map((al) => {
                    const active = allergies.includes(al.code);
                    return (
                      <button
                        key={al.code}
                        type="button"
                        onClick={() =>
                          setAllergies((p) => toggleItem(p, al.code))
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                          active
                            ? "bg-red-600 text-white border-red-600"
                            : "bg-white text-emerald-900 border-emerald-200"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {al.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Simpan & Mulai
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
