"use client";

import { Check, EyeOff, Power, ShieldCheck, SlidersHorizontal, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";

/*
 * A live, client-side copy of Medical Guard on example menus. Rules mirror the production
 * `guard_rules` table (same tags, actions and messages): `exclude` hides a menu, `penalize`
 * lowers its rank and explains why. The real app evaluates them on the server.
 */

type Rule = { tag: string; action: "exclude" | "penalize"; penalty: number; message: string };

const CONDITIONS: { code: string; label: string; rules: Rule[] }[] = [
  {
    code: "gerd",
    label: "Maag / GERD",
    rules: [
      { tag: "spicy", action: "penalize", penalty: 0.6, message: "Pedas dapat memicu asam lambung naik." },
      { tag: "acidic", action: "penalize", penalty: 0.5, message: "Makanan asam dapat memicu gejala maag." },
      { tag: "fried", action: "penalize", penalty: 0.2, message: "Gorengan memperlambat pengosongan lambung; batasi porsinya." },
    ],
  },
  {
    code: "diabetes",
    label: "Diabetes",
    rules: [
      { tag: "high_sugar", action: "exclude", penalty: 0, message: "Tinggi gula, sebaiknya dihindari untuk diabetes." },
      { tag: "refined_carb", action: "penalize", penalty: 0.3, message: "Karbohidrat olahan menaikkan gula darah dengan cepat." },
    ],
  },
  {
    code: "hypertension",
    label: "Darah tinggi",
    rules: [{ tag: "high_sodium", action: "penalize", penalty: 0.5, message: "Kadar garam tinggi, kurang baik untuk tekanan darah." }],
  },
  {
    code: "high_cholesterol",
    label: "Kolesterol tinggi",
    rules: [
      { tag: "fried", action: "penalize", penalty: 0.4, message: "Gorengan menambah lemak jenuh; kurang baik untuk kolesterol." },
      { tag: "high_saturated_fat", action: "penalize", penalty: 0.5, message: "Tinggi lemak jenuh, batasi untuk kolesterol tinggi." },
    ],
  },
];

const ALLERGIES: { code: string; label: string; rules: Rule[] }[] = [
  {
    code: "peanut",
    label: "Kacang",
    rules: [{ tag: "contains_peanut", action: "exclude", penalty: 0, message: "Mengandung kacang, tidak aman untuk alergimu." }],
  },
  {
    code: "seafood",
    label: "Seafood",
    rules: [{ tag: "contains_seafood", action: "exclude", penalty: 0, message: "Mengandung seafood, tidak aman untuk alergimu." }],
  },
  {
    code: "egg",
    label: "Telur",
    rules: [{ tag: "contains_egg", action: "exclude", penalty: 0, message: "Mengandung telur, tidak aman untuk alergimu." }],
  },
];

const MENUS: { name: string; vendor: string; price: number; tags: string[] }[] = [
  { name: "Nasi tim ayam + sayur bening", vendor: "Warung Bu Sri", price: 14000, tags: [] },
  { name: "Mie ayam pedas", vendor: "Mie Ayam Pak Kumis", price: 12000, tags: ["spicy", "high_sodium", "refined_carb"] },
  { name: "Pecel sayur bumbu kacang", vendor: "Pecel Mbok Darmi", price: 10000, tags: ["contains_peanut"] },
  { name: "Soto ayam bening", vendor: "Soto Pak No", price: 12000, tags: ["high_sodium"] },
  { name: "Nasi telur balado", vendor: "Warteg Bahari", price: 11000, tags: ["contains_egg", "spicy", "fried"] },
  { name: "Jus jeruk + roti bakar", vendor: "Kedai Pagi Tembalang", price: 11000, tags: ["acidic", "high_sugar", "refined_carb"] },
];

const rupiah = new Intl.NumberFormat("id-ID");
const CORAL_TEXT = "text-[color-mix(in_oklab,var(--coral),black_38%)]";

function Chip({ label, pressed, onToggle, tone }: { label: string; pressed: boolean; onToggle: () => void; tone: "forest" | "coral" }) {
  const on = tone === "forest" ? "bg-forest text-white ring-forest" : `bg-coral-soft ${CORAL_TEXT} ring-coral/40`;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      className={`press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
        pressed ? on : "bg-surface text-ink-700 ring-ink-200 hover:bg-ink-50"
      }`}
    >
      {pressed && <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />}
      {label}
    </button>
  );
}

export function GuardDemo() {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(["gerd", "peanut"]));

  const toggle = (code: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  const results = useMemo(() => {
    const rules = [...CONDITIONS, ...ALLERGIES].filter((g) => selected.has(g.code)).flatMap((g) => g.rules);
    return MENUS.map((menu, order) => {
      const hits = rules.filter((r) => menu.tags.includes(r.tag));
      const excluded = hits.find((r) => r.action === "exclude");
      const penalties = hits.filter((r) => r.action === "penalize");
      const penalty = penalties.reduce((sum, r) => sum + r.penalty, 0);
      const status = excluded ? "hidden" : penalties.length ? "warn" : "safe";
      const notes = excluded ? [excluded.message] : [...new Set(penalties.map((r) => r.message))];
      return { ...menu, order, status, notes, penalty };
    }).sort((a, b) => {
      const rank = { safe: 0, warn: 1, hidden: 2 } as const;
      return rank[a.status as keyof typeof rank] - rank[b.status as keyof typeof rank] || a.penalty - b.penalty || a.order - b.order;
    });
  }, [selected]);

  const shown = results.filter((r) => r.status !== "hidden").length;
  const hidden = results.length - shown;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      <div>
        <fieldset>
          <legend className="text-[13px] font-semibold text-ink-900">Kondisi kesehatan</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {CONDITIONS.map((c) => (
              <Chip key={c.code} label={c.label} pressed={selected.has(c.code)} onToggle={() => toggle(c.code)} tone="forest" />
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-6">
          <legend className="text-[13px] font-semibold text-ink-900">Alergi</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {ALLERGIES.map((a) => (
              <Chip key={a.code} label={a.label} pressed={selected.has(a.code)} onToggle={() => toggle(a.code)} tone="coral" />
            ))}
          </div>
        </fieldset>
        <ul className="mt-8 space-y-2.5 rounded-2xl bg-ink-50 p-4 text-[13px] leading-relaxed text-ink-700">
          <li className="flex gap-2.5">
            <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={1.75} aria-hidden="true" />
            Di aplikasi, tambah sendiri makanan yang ingin kamu hindari.
          </li>
          <li className="flex gap-2.5">
            <Power className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={1.75} aria-hidden="true" />
            Medical Guard bisa dimatikan kapan saja dari halaman rekomendasi.
          </li>
        </ul>
      </div>

      <div>
        <p className="text-[13px] text-ink-600" aria-live="polite">
          <span className="num font-semibold text-ink-950">{shown}</span> menu cocok
          {hidden > 0 && (
            <>
              {" · "}
              <span className="num font-semibold text-ink-950">{hidden}</span> disembunyikan
            </>
          )}
        </p>
        <ul className="mt-3 space-y-2">
          {results.map((m) => (
            <li
              key={m.name}
              className={`rounded-2xl p-4 transition-colors ${m.status === "hidden" ? "bg-ink-50" : "bg-surface card-raise"}`}
            >
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
                <div className="min-w-0">
                  <p
                    className={`text-[15px] font-semibold tracking-[-0.01em] ${m.status === "hidden" ? "text-ink-500 line-through" : "text-ink-950"}`}
                  >
                    {m.name}
                  </p>
                  <p className="mt-0.5 text-[12px] text-ink-500">
                    {m.vendor} · <span className="num">Rp{rupiah.format(m.price)}</span>
                  </p>
                </div>
                {m.status === "safe" && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-medium text-brand-deep">
                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    Aman untukmu
                  </span>
                )}
                {m.status === "warn" && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-lime-soft px-2.5 py-1 text-[12px] font-medium text-forest">
                    <TriangleAlert className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    Turun peringkat
                  </span>
                )}
                {m.status === "hidden" && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-coral-soft px-2.5 py-1 text-[12px] font-medium ${CORAL_TEXT}`}
                  >
                    <EyeOff className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    Disembunyikan
                  </span>
                )}
              </div>
              {m.notes.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {m.notes.map((n) => (
                    <li key={n} className="text-[12px] leading-relaxed text-ink-600">
                      {n}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
