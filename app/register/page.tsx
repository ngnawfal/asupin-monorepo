"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Check,
  Leaf,
  Loader2,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  ActivityLevel,
  Gender,
  RegisterOptionsResponse,
} from "@/lib/types";
import { useApp } from "@/components/providers/AppProvider";

const FALLBACK_OPTIONS: RegisterOptionsResponse = {
  genders: [
    { code: "male", label: "Laki-laki" },
    { code: "female", label: "Perempuan" },
  ],
  activity_levels: [
    {
      code: "sedentary",
      label: "Kebanyakan duduk (kuliah/kerja di depan laptop)",
      factor: 1.2,
    },
    {
      code: "light",
      label: "Aktivitas ringan (jalan kaki ke kampus, olahraga 1–3×/minggu)",
      factor: 1.375,
    },
    {
      code: "moderate",
      label: "Aktivitas sedang (olahraga 3–5×/minggu)",
      factor: 1.55,
    },
    {
      code: "active",
      label: "Aktivitas tinggi (olahraga 6–7×/minggu)",
      factor: 1.725,
    },
    {
      code: "very_active",
      label: "Sangat aktif (latihan berat setiap hari)",
      factor: 1.9,
    },
  ],
  medical_conditions: [
    { code: "gerd", label: "Maag / GERD" },
    { code: "diabetes", label: "Diabetes" },
    { code: "hypertension", label: "Darah Tinggi" },
    { code: "high_cholesterol", label: "Kolesterol Tinggi" },
    { code: "gout", label: "Asam Urat" },
  ],
  allergies: [
    { code: "peanut", label: "Kacang" },
    { code: "seafood", label: "Seafood" },
    { code: "egg", label: "Telur" },
    { code: "milk", label: "Susu" },
  ],
};

export default function RegisterPage() {
  const router = useRouter();
  const { isAuthenticated, authReady, setSessionFromAuth, toast } = useApp();

  const [options, setOptions] =
    useState<RegisterOptionsResponse>(FALLBACK_OPTIONS);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("2004-01-15");
  const [gender, setGender] = useState<Gender>("male");
  const [heightCm, setHeightCm] = useState("170");
  const [weightKg, setWeightKg] = useState("65");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("light");
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [otherNote, setOtherNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (authReady && isAuthenticated) {
      router.replace("/");
    }
  }, [authReady, isAuthenticated, router]);

  useEffect(() => {
    api
      .getRegisterOptions()
      .then((res) => setOptions(res))
      .catch(() => {
        // use fallback options silently
      });
  }, []);

  function toggleItem(list: string[], code: string): string[] {
    return list.includes(code)
      ? list.filter((c) => c !== code)
      : [...list, code];
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      const res = await api.register({
        name: name.trim(),
        email: email.trim(),
        password,
        birth_date: birthDate,
        gender,
        height_cm: Number(heightCm),
        weight_kg: Number(weightKg),
        activity_level: activityLevel,
        medical_conditions: medicalConditions,
        allergies,
        other_conditions_note: otherNote.trim() || undefined,
      });
      setSessionFromAuth(res);
      toast(
        `Akun dibuat! Target kalorimu ${res.nutrition_targets?.target_kcal ?? "-"} kkal/hari.`,
        "success"
      );
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setErrorMsg("Gagal mendaftar. Coba periksa data kamu.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4faf7] py-8 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Link href="/login" className="inline-flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-[#1b7a56] text-white flex items-center justify-center shadow-sm">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold text-emerald-950 leading-none">Asupin</p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Daftar Satu Langkah
              </p>
            </div>
          </Link>
          <Link
            href="/login"
            className="text-sm font-semibold text-[#1b7a56] hover:text-emerald-800"
          >
            Sudah punya akun? Masuk
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-emerald-100 p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-emerald-950">
              Buat Akun & Profil Gizimu
            </h1>
            <p className="text-sm text-emerald-800/75 mt-1">
              Target kalori (Mifflin-St Jeor) dan aturan Medical Guard akan
              dihitung otomatis dalam satu langkah.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-7">
            {/* Section 1: Akun */}
            <section className="space-y-4">
              <h2 className="text-sm font-bold text-emerald-950 flex items-center gap-2 border-b border-emerald-100 pb-2">
                <UserPlus className="h-4 w-4 text-[#1b7a56]" />
                1. Informasi Akun
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                    Nama Lengkap / Panggilan *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                  />
                  {fieldErrors.name && (
                    <p className="text-xs text-red-600 mt-1">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="budi@kampus.ac.id"
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-red-600 mt-1">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                  />
                  {fieldErrors.password && (
                    <p className="text-xs text-red-600 mt-1">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Section 2: Profil Tubuh */}
            <section className="space-y-4">
              <h2 className="text-sm font-bold text-emerald-950 flex items-center gap-2 border-b border-emerald-100 pb-2">
                <Activity className="h-4 w-4 text-[#1b7a56]" />
                2. Profil Tubuh & Aktivitas
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                    Tanggal Lahir *
                  </label>
                  <input
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                  />
                  {fieldErrors.birth_date && (
                    <p className="text-xs text-red-600 mt-1">
                      {fieldErrors.birth_date}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                    Jenis Kelamin *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {options.genders.map((g) => (
                      <button
                        key={g.code}
                        type="button"
                        onClick={() => setGender(g.code as Gender)}
                        className={`py-2.5 px-3 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                          gender === g.code
                            ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                            : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                    Tinggi Badan (cm) *
                  </label>
                  <input
                    type="number"
                    required
                    step="0.5"
                    min="80"
                    max="250"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                  />
                  {fieldErrors.height_cm && (
                    <p className="text-xs text-red-600 mt-1">
                      {fieldErrors.height_cm}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                    Berat Badan (kg) *
                  </label>
                  <input
                    type="number"
                    required
                    step="0.5"
                    min="20"
                    max="300"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                  />
                  {fieldErrors.weight_kg && (
                    <p className="text-xs text-red-600 mt-1">
                      {fieldErrors.weight_kg}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                  Tingkat Aktivitas Harian *
                </label>
                <div className="space-y-2">
                  {options.activity_levels.map((act) => (
                    <button
                      key={act.code}
                      type="button"
                      onClick={() => setActivityLevel(act.code as ActivityLevel)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        activityLevel === act.code
                          ? "bg-emerald-50 border-[#1b7a56] text-emerald-950 font-semibold"
                          : "bg-white border-emerald-100 text-emerald-900/80 hover:bg-emerald-50/50"
                      }`}
                    >
                      <span>{act.label}</span>
                      {activityLevel === act.code && (
                        <Check className="h-4 w-4 text-[#1b7a56] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Section 3: Medical Guard */}
            <section className="space-y-4">
              <h2 className="text-sm font-bold text-emerald-950 flex items-center gap-2 border-b border-emerald-100 pb-2">
                <ShieldAlert className="h-4 w-4 text-[#1b7a56]" />
                3. Riwayat Penyakit & Alergi (Medical Guard)
              </h2>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-2">
                  Riwayat Penyakit (opsional)
                </label>
                <div className="flex flex-wrap gap-2">
                  {options.medical_conditions.map((mc) => {
                    const selected = medicalConditions.includes(mc.code);
                    return (
                      <button
                        key={mc.code}
                        type="button"
                        onClick={() =>
                          setMedicalConditions((prev) =>
                            toggleItem(prev, mc.code)
                          )
                        }
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                          selected
                            ? "bg-[#1b7a56] text-white border-[#1b7a56]"
                            : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                        {mc.label}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.medical_conditions && (
                  <p className="text-xs text-red-600 mt-1">
                    {fieldErrors.medical_conditions}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-2">
                  Alergi Bahan Makanan (selalu dikecualikan dari rekomendasi)
                </label>
                <div className="flex flex-wrap gap-2">
                  {options.allergies.map((al) => {
                    const selected = allergies.includes(al.code);
                    return (
                      <button
                        key={al.code}
                        type="button"
                        onClick={() =>
                          setAllergies((prev) => toggleItem(prev, al.code))
                        }
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                          selected
                            ? "bg-red-600 text-white border-red-600"
                            : "bg-white text-emerald-900 border-emerald-200 hover:bg-red-50 hover:border-red-200"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                        {al.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                  Catatan Kondisi Lainnya (opsional)
                </label>
                <input
                  type="text"
                  value={otherNote}
                  onChange={(e) => setOtherNote(e.target.value)}
                  placeholder="Misal: sering pusing kalau telat makan"
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                />
              </div>
            </section>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Daftar & Hitung Target Gizi
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
