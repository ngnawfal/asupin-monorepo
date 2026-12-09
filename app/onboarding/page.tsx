"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  ActivityLevel,
  Gender,
  Goal,
  RegisterOptionsResponse,
} from "@/lib/types";
import { useApp } from "@/components/providers/AppProvider";
import { formatRupiah, getTodayISO } from "@/lib/format";
import {
  AuthError,
  AuthField,
  AuthLayout,
  ProgressSteps,
  authInputClass,
} from "@/components/layout/AuthLayout";

const FALLBACK_OPTIONS: RegisterOptionsResponse = {
  genders: [
    { code: "male", label: "Laki-laki" },
    { code: "female", label: "Perempuan" },
  ],
  activity_levels: [
    { code: "sedentary", label: "Kebanyakan duduk (kuliah/kerja di depan laptop)", factor: 1.2 },
    { code: "light", label: "Aktivitas ringan (jalan kaki ke kampus, olahraga 1–3×/minggu)", factor: 1.375 },
    { code: "moderate", label: "Aktivitas sedang (olahraga 3–5×/minggu)", factor: 1.55 },
    { code: "active", label: "Aktivitas tinggi (olahraga 6–7×/minggu)", factor: 1.725 },
    { code: "very_active", label: "Sangat aktif (latihan berat setiap hari)", factor: 1.9 },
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

const STEPS = ["Tubuh", "Aktivitas & tujuan", "Kesehatan"];

/** API field names per step, so server errors land on the step that owns the field. */
const STEP_FIELDS = [
  ["birth_date", "gender", "height_cm", "weight_kg"],
  ["activity_level", "goal", "daily_budget_idr"],
  ["medical_conditions", "allergies", "other_conditions_note"],
];

const WHY = [
  "Usia, tinggi dan berat dipakai untuk menghitung kebutuhan kalori harianmu.",
  "Aktivitas dan tujuan menggeser target kalori; budget menentukan menu yang kami sarankan.",
  "Riwayat penyakit dan alergi menyalakan aturan Medical Guard untuk setiap menu.",
];

const GOALS: { code: Goal; label: string; delta: string }[] = [
  { code: "maintain", label: "Jaga berat", delta: "±0 kkal" },
  { code: "cutting", label: "Cutting", delta: "−300 kkal" },
  { code: "bulking", label: "Bulking", delta: "+300 kkal" },
];

const BUDGET_CHIPS = [15000, 20000, 25000, 30000, 50000];

/** "Aktivitas ringan (jalan kaki …)" -> title + description. */
function splitLabel(label: string): [string, string | null] {
  const m = label.match(/^(.*?)\s*\((.*)\)\s*$/);
  return m ? [m[1], m[2]] : [label, null];
}

function toggleItem(list: string[], code: string) {
  return list.includes(code) ? list.filter((c) => c !== code) : [...list, code];
}

const tileBase =
  "cursor-pointer rounded-xl border border-ink-200 bg-surface transition-colors hover:border-ink-300 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand";

export default function OnboardingPage() {
  const router = useRouter();
  const { refreshProfile, toast } = useApp();

  const [options, setOptions] = useState<RegisterOptionsResponse>(FALLBACK_OPTIONS);
  const [step, setStep] = useState(0);
  const [birthDate, setBirthDate] = useState("2004-01-15");
  const [gender, setGender] = useState<Gender>("male");
  const [heightCm, setHeightCm] = useState("170");
  const [weightKg, setWeightKg] = useState("65");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("light");
  const [goal, setGoal] = useState<Goal>("maintain");
  const [dailyBudget, setDailyBudget] = useState("30000");
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [otherNote, setOtherNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(0);

  useEffect(() => {
    api
      .getRegisterOptions()
      .then(setOptions)
      .catch(() => {
        // keep fallback options
      });
  }, []);

  useEffect(() => {
    if (shownStep.current !== step) headingRef.current?.focus();
    shownStep.current = step;
  }, [step]);

  function clearError(field: string) {
    if (!errors[field]) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validateStep(s: number): Record<string, string> {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (!birthDate) e.birth_date = "Isi tanggal lahirmu.";
      else if (birthDate >= getTodayISO()) e.birth_date = "Tanggal lahir harus sebelum hari ini.";
      const h = Number(heightCm);
      if (!heightCm || Number.isNaN(h) || h < 80 || h > 250) e.height_cm = "Tinggi antara 80 dan 250 cm.";
      const w = Number(weightKg);
      if (!weightKg || Number.isNaN(w) || w < 20 || w > 300) e.weight_kg = "Berat antara 20 dan 300 kg.";
    }
    if (s === 1 && dailyBudget.trim()) {
      const b = Number(dailyBudget);
      if (Number.isNaN(b) || b < 3000) e.daily_budget_idr = "Budget minimal Rp3.000 per hari.";
    }
    return e;
  }

  function goNext() {
    const e = validateStep(step);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      const first = STEP_FIELDS[step].find((f) => e[f]);
      if (first) document.getElementById(`ob-${first}`)?.focus();
      return;
    }
    setErrorMsg(null);
    setStep((s) => s + 1);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step < STEPS.length - 1) {
      goNext();
      return;
    }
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
        other_conditions_note: otherNote.trim() || undefined,
      });
      await refreshProfile();
      toast("Profil gizi berhasil disiapkan!", "success");
      router.replace("/");
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Gagal menyimpan profil gizi.");
      if (err instanceof ApiError && err.fields) {
        const fields = err.fields;
        setErrors(fields);
        const owner = STEP_FIELDS.findIndex((list) => list.some((f) => fields[f]));
        if (owner >= 0) setStep(owner);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const invalid = (f: string) => ({
    "aria-invalid": Boolean(errors[f]),
    "aria-describedby": errors[f] ? `ob-${f}-error` : undefined,
  });

  const aside = (
    <div>
      <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">Kenapa kami tanya</p>
      <ul className="border-b border-ink-100">
        {STEPS.map((s, i) => (
          <li key={s} className="flex gap-3 border-t border-ink-100 py-3.5">
            <span
              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${i === step ? "bg-brand" : "bg-ink-200"}`}
              aria-hidden="true"
            />
            <div>
              <p className={`text-sm font-medium ${i === step ? "text-ink-950" : "text-ink-500"}`}>{s}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">{WHY[i]}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <AuthLayout
      title="Lengkapi profil gizimu"
      subtitle="Tiga langkah singkat supaya target kalori dan Medical Guard pas untukmu."
      aside={aside}
    >
      <div className="mb-7">
        <ProgressSteps steps={STEPS} current={step} />
      </div>

      <AuthError message={errorMsg} />

      <form onSubmit={handleSubmit} noValidate>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-base font-medium tracking-[-0.01em] text-ink-950 focus:outline-none"
        >
          {step === 0 && "Tentang tubuhmu"}
          {step === 1 && "Aktivitas dan tujuan"}
          {step === 2 && "Kesehatan"}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-500 lg:hidden">{WHY[step]}</p>

        <div key={step} className="anim-rise mt-5 space-y-5">
          {step === 0 && (
            <>
              <AuthField id="ob-birth_date" label="Tanggal lahir" error={errors.birth_date}>
                <input
                  id="ob-birth_date"
                  type="date"
                  required
                  value={birthDate}
                  onChange={(e) => {
                    setBirthDate(e.target.value);
                    clearError("birth_date");
                  }}
                  {...invalid("birth_date")}
                  className={`${authInputClass} font-mono`}
                />
              </AuthField>

              <fieldset>
                <legend className="mb-1.5 text-[13px] font-medium text-ink-800">Jenis kelamin</legend>
                <div className="grid grid-cols-2 gap-2">
                  {options.genders.map((g) => (
                    <label key={g.code} className={`${tileBase} px-3 py-2.5 text-center text-sm text-ink-900`}>
                      <input
                        type="radio"
                        name="gender"
                        value={g.code}
                        checked={gender === g.code}
                        onChange={() => setGender(g.code as Gender)}
                        className="sr-only"
                      />
                      {g.label}
                    </label>
                  ))}
                </div>
                {errors.gender && <p className="mt-1.5 text-[13px] text-red-600">{errors.gender}</p>}
              </fieldset>

              <div className="grid grid-cols-2 gap-4">
                <AuthField id="ob-height_cm" label="Tinggi badan" error={errors.height_cm}>
                  <div className="relative">
                    <input
                      id="ob-height_cm"
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="80"
                      max="250"
                      value={heightCm}
                      onChange={(e) => {
                        setHeightCm(e.target.value);
                        clearError("height_cm");
                      }}
                      {...invalid("height_cm")}
                      className={`${authInputClass} num pr-11`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-500">
                      cm
                    </span>
                  </div>
                </AuthField>
                <AuthField id="ob-weight_kg" label="Berat badan" error={errors.weight_kg}>
                  <div className="relative">
                    <input
                      id="ob-weight_kg"
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="20"
                      max="300"
                      value={weightKg}
                      onChange={(e) => {
                        setWeightKg(e.target.value);
                        clearError("weight_kg");
                      }}
                      {...invalid("weight_kg")}
                      className={`${authInputClass} num pr-11`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-500">
                      kg
                    </span>
                  </div>
                </AuthField>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <fieldset>
                <legend className="mb-1.5 text-[13px] font-medium text-ink-800">Aktivitas harian</legend>
                <div className="divide-y divide-ink-100 overflow-hidden rounded-xl border border-ink-200">
                  {options.activity_levels.map((a) => {
                    const [title, desc] = splitLabel(a.label);
                    const checked = activityLevel === a.code;
                    return (
                      <label
                        key={a.code}
                        className="flex cursor-pointer items-start gap-3 px-3.5 py-3 transition-colors hover:bg-paper has-[:checked]:bg-brand-soft/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-brand"
                      >
                        <input
                          type="radio"
                          name="activity_level"
                          value={a.code}
                          checked={checked}
                          onChange={() => setActivityLevel(a.code as ActivityLevel)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            checked ? "border-brand" : "border-ink-300"
                          }`}
                        >
                          {checked && <span className="h-2 w-2 rounded-full bg-brand" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-ink-950">{title}</span>
                          {desc && <span className="mt-0.5 block text-[13px] leading-snug text-ink-500">{desc}</span>}
                        </span>
                        {a.factor != null && (
                          <span className="num shrink-0 font-mono text-xs text-ink-500">
                            ×{a.factor.toLocaleString("id-ID")}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
                {errors.activity_level && (
                  <p className="mt-1.5 text-[13px] text-red-600">{errors.activity_level}</p>
                )}
              </fieldset>

              <fieldset>
                <legend className="mb-1.5 text-[13px] font-medium text-ink-800">Tujuan</legend>
                <div className="grid grid-cols-3 gap-2">
                  {GOALS.map((g) => (
                    <label key={g.code} className={`${tileBase} px-2 py-2.5 text-center`}>
                      <input
                        type="radio"
                        name="goal"
                        value={g.code}
                        checked={goal === g.code}
                        onChange={() => setGoal(g.code)}
                        className="sr-only"
                      />
                      <span className="block text-sm text-ink-950">{g.label}</span>
                      <span className="mt-0.5 block font-mono text-[11px] text-ink-500">{g.delta}</span>
                    </label>
                  ))}
                </div>
                {errors.goal && <p className="mt-1.5 text-[13px] text-red-600">{errors.goal}</p>}
              </fieldset>

              <AuthField
                id="ob-daily_budget_idr"
                label="Budget makan per hari"
                error={errors.daily_budget_idr}
                hint="Kosongkan untuk memakai Rp30.000."
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-500">
                    Rp
                  </span>
                  <input
                    id="ob-daily_budget_idr"
                    type="number"
                    inputMode="numeric"
                    step="1000"
                    min="3000"
                    value={dailyBudget}
                    onChange={(e) => {
                      setDailyBudget(e.target.value);
                      clearError("daily_budget_idr");
                    }}
                    {...invalid("daily_budget_idr")}
                    className={`${authInputClass} num pl-10 font-mono`}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Pilihan cepat budget">
                  {BUDGET_CHIPS.map((b) => {
                    const active = Number(dailyBudget) === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setDailyBudget(String(b));
                          clearError("daily_budget_idr");
                        }}
                        className={`press num cursor-pointer rounded-full border px-3 py-1.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                          active
                            ? "border-brand bg-brand-soft text-ink-950"
                            : "border-ink-200 text-ink-700 hover:border-ink-300 hover:bg-paper"
                        }`}
                      >
                        {formatRupiah(b)}
                      </button>
                    );
                  })}
                </div>
              </AuthField>
            </>
          )}

          {step === 2 && (
            <>
              <ChipGroup
                legend="Riwayat penyakit"
                hint="Opsional. Pilih yang pernah didiagnosis."
                items={options.medical_conditions}
                selected={medicalConditions}
                onToggle={(code) => setMedicalConditions((p) => toggleItem(p, code))}
                activeClass="has-[:checked]:border-brand has-[:checked]:bg-brand-soft"
                error={errors.medical_conditions}
              />
              <ChipGroup
                legend="Alergi makanan"
                hint="Bahan ini selalu dikeluarkan dari rekomendasi."
                items={options.allergies}
                selected={allergies}
                onToggle={(code) => setAllergies((p) => toggleItem(p, code))}
                activeClass="has-[:checked]:border-sambal has-[:checked]:bg-sambal-soft"
                error={errors.allergies}
              />
              <AuthField
                id="ob-other_conditions_note"
                label="Catatan lain (opsional)"
                error={errors.other_conditions_note}
              >
                <input
                  id="ob-other_conditions_note"
                  type="text"
                  value={otherNote}
                  onChange={(e) => {
                    setOtherNote(e.target.value);
                    clearError("other_conditions_note");
                  }}
                  placeholder="Misal: sering pusing kalau telat makan"
                  {...invalid("other_conditions_note")}
                  className={authInputClass}
                />
              </AuthField>
              <p className="flex gap-3 rounded-xl bg-paper px-4 py-3 text-[13px] leading-relaxed text-ink-700">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={1.75} aria-hidden="true" />
                Data ini dipakai Medical Guard untuk menyaring dan menandai menu. Kamu bisa mengubahnya kapan
                saja di Profil.
              </p>
            </>
          )}
        </div>

        <div className="mt-8 flex items-center gap-3 border-t border-ink-100 pt-6">
          {step > 0 && (
            <button
              type="button"
              onClick={() => {
                setErrors({});
                setStep((s) => s - 1);
              }}
              disabled={submitting}
              className="press inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-ink-700 transition-colors hover:bg-paper hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </button>
          )}
          <span className="ml-auto hidden font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500 sm:inline">
            {step + 1}/{STEPS.length}
          </span>
          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="press ml-auto inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60 sm:ml-0"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan…
              </>
            ) : step < STEPS.length - 1 ? (
              <>
                Lanjut
                <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              <>
                Simpan dan mulai
                <Check className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}

function ChipGroup({
  legend,
  hint,
  items,
  selected,
  onToggle,
  activeClass,
  error,
}: {
  legend: string;
  hint: string;
  items: { code: string; label: string }[];
  selected: string[];
  onToggle: (code: string) => void;
  activeClass: string;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="text-[13px] font-medium text-ink-800">{legend}</legend>
      <p className="mb-2.5 mt-0.5 text-[13px] text-ink-500">{hint}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => {
          const on = selected.includes(it.code);
          return (
            <label
              key={it.code}
              className={`press inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-ink-200 bg-surface px-3.5 py-2 text-[13px] text-ink-900 transition-colors hover:border-ink-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${activeClass}`}
            >
              <input type="checkbox" checked={on} onChange={() => onToggle(it.code)} className="sr-only" />
              {on && <Check className="anim-pop h-3.5 w-3.5" aria-hidden="true" />}
              {it.label}
            </label>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-[13px] text-red-600">{error}</p>}
    </fieldset>
  );
}
