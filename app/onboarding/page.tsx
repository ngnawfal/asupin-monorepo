"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  Loader2,
  Plus,
  Scale,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  ActivityLevel,
  Gender,
  Goal,
  RegisterOptionsResponse,
} from "@/lib/types";
import { useApp } from "@/components/providers/AppProvider";
import { FoodTagInput } from "@/components/ui/FoodTagInput";
import { formatRupiah, getTodayISO } from "@/lib/format";
import { buttonClass } from "@/components/ds";
import {
  AuthError,
  AuthField,
  AuthFieldError,
  AuthLayout,
  CORAL_TEXT,
  ACCOUNT_STEPS,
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
  ["medical_conditions", "allergies", "avoid_foods", "other_conditions_note"],
];

const STEP_TITLES = ["Tentang tubuhmu", "Aktivitas dan tujuan", "Kesehatan"];

/** Why we ask, per step: shown right under the step title so nobody wonders. */
const WHY: { icon: LucideIcon; text: string }[] = [
  {
    icon: Calculator,
    text: "Umur, tinggi, dan berat kami pakai untuk menghitung berapa kalori yang kamu butuhkan tiap hari.",
  },
  {
    icon: Target,
    text: "Seberapa aktif kamu dan tujuanmu menggeser target kalori. Budget bikin saran menu tetap pas di kantong.",
  },
  {
    icon: ShieldCheck,
    text: "Penyakit dan alergi menyalakan Medical Guard, yang menyaring dan menandai menu berisiko. Boleh dilewati, dan bisa diubah kapan saja di Profil.",
  },
];

const GOALS: { code: Goal; label: string; delta: string; icon: LucideIcon }[] = [
  { code: "maintain", label: "Jaga berat", delta: "±0 kkal", icon: Scale },
  { code: "cutting", label: "Cutting", delta: "−300 kkal", icon: TrendingDown },
  { code: "bulking", label: "Bulking", delta: "+300 kkal", icon: TrendingUp },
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

/** White option tile; selected = brand ring (+ the round check rendered inside). */
function tileClass(on: boolean, extra = "") {
  return `relative flex cursor-pointer rounded-2xl bg-surface transition-[box-shadow,background-color] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${
    on ? "shadow-card ring-2 ring-brand" : "ring-1 ring-ink-200 hover:bg-ink-50 hover:ring-ink-300"
  } ${extra}`;
}

const legendClass = "mb-2 text-[13px] font-medium text-ink-800";
const unitClass = "pointer-events-none absolute top-1/2 -translate-y-1/2 text-[13px] font-medium text-ink-500";
/** Number inputs without the browser spinner; the unit suffix sits where the arrows would be. */
const NO_SPIN =
  "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

export default function OnboardingPage() {
  const router = useRouter();
  const { authReady, isAuthenticated, refreshProfile, logout, toast } = useApp();

  useEffect(() => {
    if (authReady && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authReady, isAuthenticated, router]);

  const [options, setOptions] = useState<RegisterOptionsResponse>(FALLBACK_OPTIONS);
  const [step, setStep] = useState(0);
  const [birthDate, setBirthDate] = useState("2004-01-15");
  const [gender, setGender] = useState<Gender>("male");
  const [heightCm, setHeightCm] = useState("170");
  const [weightKg, setWeightKg] = useState("65");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("light");
  const [goal, setGoal] = useState<Goal>("maintain");
  const [dailyBudget, setDailyBudget] = useState("");
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [avoidFoods, setAvoidFoods] = useState<string[]>([]);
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
        daily_budget_idr: dailyBudget.trim() ? Number(dailyBudget) : undefined,
        medical_conditions: medicalConditions,
        allergies,
        avoid_foods: avoidFoods,
        other_conditions_note: otherNote.trim() || undefined,
      });
      await refreshProfile();
      toast("Profil gizi berhasil disiapkan!", "success");
      router.replace("/beranda");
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

  const Why = WHY[step];

  return (
    <AuthLayout
      photo="onboarding"
      title="Lengkapi profil gizimu"
    >
      <div className="mb-6">
        <ProgressSteps steps={ACCOUNT_STEPS} current={step + 1} />
      </div>

      <AuthError message={errorMsg} />

      <form onSubmit={handleSubmit} noValidate>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950 focus:outline-none"
        >
          {STEP_TITLES[step]}
        </h2>
        <div className="mt-3 flex gap-3 rounded-2xl bg-mint-soft px-4 py-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-brand">
            <Why.icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </span>
          <p className="text-[13px] leading-relaxed text-ink-700">
            <span className="font-semibold text-ink-900">Kenapa kami tanya? </span>
            {Why.text}
          </p>
        </div>

        <div key={step} className="anim-rise mt-6 space-y-6">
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
                  className={authInputClass}
                />
              </AuthField>

              <fieldset>
                <legend className={legendClass}>Jenis kelamin</legend>
                <div className="grid grid-cols-2 gap-3">
                  {options.genders.map((g) => {
                    const on = gender === g.code;
                    return (
                      <label
                        key={g.code}
                        className={tileClass(on, "h-12 items-center justify-between gap-2 pl-4 pr-3.5")}
                      >
                        <input
                          type="radio"
                          name="gender"
                          value={g.code}
                          checked={on}
                          onChange={() => setGender(g.code as Gender)}
                          className="sr-only"
                        />
                        <span className="text-[15px] font-medium text-ink-950">{g.label}</span>
                        <SelectMark on={on} />
                      </label>
                    );
                  })}
                </div>
                {errors.gender && <AuthFieldError>{errors.gender}</AuthFieldError>}
              </fieldset>

              <div className="grid grid-cols-2 gap-3">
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
                      className={`${authInputClass} ${NO_SPIN} num pr-12`}
                    />
                    <span className={`${unitClass} right-4`}>cm</span>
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
                      className={`${authInputClass} ${NO_SPIN} num pr-12`}
                    />
                    <span className={`${unitClass} right-4`}>kg</span>
                  </div>
                </AuthField>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <fieldset>
                <legend className={legendClass}>Aktivitas harian</legend>
                <div className="space-y-2">
                  {options.activity_levels.map((a) => {
                    const [title, desc] = splitLabel(a.label);
                    const checked = activityLevel === a.code;
                    return (
                      <label key={a.code} className={tileClass(checked, "items-start gap-3 px-4 py-3")}>
                        <input
                          type="radio"
                          name="activity_level"
                          value={a.code}
                          checked={checked}
                          onChange={() => setActivityLevel(a.code as ActivityLevel)}
                          className="sr-only"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-sm font-semibold text-ink-950">{title}</span>
                            {a.factor != null && (
                              <span
                                className="num rounded-full bg-ink-50 px-2 py-0.5 text-[11px] font-medium text-ink-600"
                                title="Faktor pengali kebutuhan kalori"
                              >
                                ×{a.factor.toLocaleString("id-ID")}
                              </span>
                            )}
                          </span>
                          {desc && (
                            <span className="mt-0.5 block text-[13px] leading-snug text-ink-500">{desc}</span>
                          )}
                        </span>
                        <SelectMark on={checked} className="mt-px" />
                      </label>
                    );
                  })}
                </div>
                {errors.activity_level && <AuthFieldError>{errors.activity_level}</AuthFieldError>}
              </fieldset>

              <fieldset>
                <legend className={legendClass}>Tujuan</legend>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {GOALS.map((g) => {
                    const on = goal === g.code;
                    return (
                      <label key={g.code} className={tileClass(on, "flex-col items-start p-3")}>
                        <input
                          type="radio"
                          name="goal"
                          value={g.code}
                          checked={on}
                          onChange={() => setGoal(g.code)}
                          className="sr-only"
                        />
                        <span className="flex w-full items-start justify-between">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                              on ? "bg-brand-soft text-brand-deep" : "bg-ink-50 text-ink-600"
                            }`}
                          >
                            <g.icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </span>
                          <SelectMark on={on} />
                        </span>
                        <span className="mt-3 block text-sm font-semibold leading-tight text-ink-950">{g.label}</span>
                        <span className="num mt-0.5 block text-[12px] text-ink-500">{g.delta}</span>
                      </label>
                    );
                  })}
                </div>
                {errors.goal && <AuthFieldError>{errors.goal}</AuthFieldError>}
              </fieldset>

              <AuthField
                id="ob-daily_budget_idr"
                label="Budget makan per hari"
                error={errors.daily_budget_idr}
                hint="Opsional. Kosongkan untuk memakai Rp30.000 per hari; bisa diubah nanti di Profil."
              >
                <div className="relative">
                  <span className={`${unitClass} left-4`}>Rp</span>
                  <input
                    id="ob-daily_budget_idr"
                    type="number"
                    inputMode="numeric"
                    step="1000"
                    min="3000"
                    placeholder="30000"
                    value={dailyBudget}
                    onChange={(e) => {
                      setDailyBudget(e.target.value);
                      clearError("daily_budget_idr");
                    }}
                    {...invalid("daily_budget_idr")}
                    className={`${authInputClass} ${NO_SPIN} num pl-11`}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pilihan cepat budget">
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
                        className={`press num h-9 cursor-pointer rounded-full px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                          active ? "bg-forest text-white" : "bg-ink-50 text-ink-700 hover:bg-ink-100 hover:text-ink-950"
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
                hint="Opsional. Pilih yang pernah didiagnosis dokter. Tidak ada di daftar? Tulis di kolom Kondisi lain di bawah."
                items={options.medical_conditions}
                selected={medicalConditions}
                onToggle={(code) => setMedicalConditions((p) => toggleItem(p, code))}
                tone="brand"
                error={errors.medical_conditions}
              />
              <ChipGroup
                legend="Alergi makanan"
                hint="Bahan ini selalu dikeluarkan dari rekomendasi."
                items={options.allergies}
                selected={allergies}
                onToggle={(code) => setAllergies((p) => toggleItem(p, code))}
                tone="coral"
                error={errors.allergies}
              />
              <AuthField
                id="ob-avoid_foods"
                label="Makanan yang kamu hindari (opsional)"
                error={errors.avoid_foods}
                hint="Menu yang nama atau bahannya memuat kata ini tidak akan direkomendasikan."
              >
                <FoodTagInput
                  id="ob-avoid_foods"
                  value={avoidFoods}
                  onChange={(next) => {
                    setAvoidFoods(next);
                    clearError("avoid_foods");
                  }}
                />
              </AuthField>
              <AuthField
                id="ob-other_conditions_note"
                label="Kondisi lain yang tidak ada di daftar (opsional)"
                error={errors.other_conditions_note}
                hint="Dicatat untuk Asisten AI. Kolom ini tidak menyaring menu, jadi tulis makanan pantanganmu di kolom atas."
              >
                <input
                  id="ob-other_conditions_note"
                  type="text"
                  value={otherNote}
                  onChange={(e) => {
                    setOtherNote(e.target.value);
                    clearError("other_conditions_note");
                  }}
                  placeholder="Misal: anemia, sedang pemulihan tifus"
                  {...invalid("other_conditions_note")}
                  className={authInputClass}
                />
              </AuthField>
            </>
          )}
        </div>

        <div className="mt-8 flex items-center gap-2 border-t border-ink-100 pt-6">
          {step > 0 && (
            <button
              type="button"
              onClick={() => {
                setErrors({});
                setStep((s) => s - 1);
              }}
              disabled={submitting}
              className={buttonClass("ghost", "lg", "whitespace-nowrap px-3 sm:px-4")}
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className={buttonClass("primary", "lg", "ml-auto flex-1 whitespace-nowrap sm:flex-none")}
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
        <p className="mt-5 text-center text-[13px] text-ink-500">
          Belum mau lanjut?{" "}
          <button
            type="button"
            onClick={() => void logout()}
            disabled={submitting}
            className="font-medium text-ink-700 underline decoration-ink-300 underline-offset-4 transition-colors hover:text-ink-950 disabled:opacity-50"
          >
            Nanti saja, keluar
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}

/** Round selection mark inside option tiles: filled brand disc with a check when selected. */
function SelectMark({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors ${
        on ? "bg-brand text-white" : "bg-surface ring-1 ring-inset ring-ink-300"
      } ${className}`}
    >
      {on && <Check className="anim-pop h-3 w-3" strokeWidth={3} />}
    </span>
  );
}

const CHIP_ON = {
  brand: "bg-brand-soft text-brand-deep ring-1 ring-inset ring-brand/30",
  coral: `bg-coral-soft ${CORAL_TEXT} ring-1 ring-inset ring-coral/40`,
} as const;

function ChipGroup({
  legend,
  hint,
  items,
  selected,
  onToggle,
  tone,
  error,
}: {
  legend: string;
  hint: string;
  items: { code: string; label: string }[];
  selected: string[];
  onToggle: (code: string) => void;
  tone: keyof typeof CHIP_ON;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="text-[13px] font-medium text-ink-800">{legend}</legend>
      <p className="mb-3 mt-0.5 text-[13px] text-ink-500">{hint}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => {
          const on = selected.includes(it.code);
          return (
            <label
              key={it.code}
              className={`press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full pl-3 pr-4 text-[13px] font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${
                on ? CHIP_ON[tone] : "bg-ink-50 text-ink-700 hover:bg-ink-100 hover:text-ink-950"
              }`}
            >
              <input type="checkbox" checked={on} onChange={() => onToggle(it.code)} className="sr-only" />
              {on ? (
                <Check className="anim-pop h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5 text-ink-400" strokeWidth={2} aria-hidden="true" />
              )}
              {it.label}
            </label>
          );
        })}
      </div>
      {error && <AuthFieldError>{error}</AuthFieldError>}
    </fieldset>
  );
}
