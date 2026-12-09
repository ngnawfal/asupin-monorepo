import type { CSSProperties } from "react";
import { BatteryLow, CloudDrizzle, Flame, ShieldCheck, Smile, Soup, type LucideIcon } from "lucide-react";

const KCAL = { value: 1420, target: 2400 };
const BUDGET = { spent: 21500, limit: 30000 };

const MOODS: { label: string; icon: LucideIcon; active?: boolean }[] = [
  { label: "Tenang", icon: Smile, active: true },
  { label: "Capek", icon: BatteryLow },
  { label: "Stres", icon: CloudDrizzle },
];

/* The float lives on the wrapper and the tilt on the card, so the two transforms never fight.
   Reduced motion keeps the composition static. */
const FLOAT_CSS = `
@keyframes asupin-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
@media (prefers-reduced-motion: no-preference) {
  .asupin-float { animation: asupin-float 7s ease-in-out infinite; animation-delay: var(--float-delay, 0s); }
}
`;

/**
 * A composed stack of three mini UI cards (menu pick, calorie rings, mood check-in) that floats on
 * the forest panel of the auth screens. Pure UI shapes, no imagery. Fixed 500 × 380 canvas.
 */
export function AppPreview({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`relative h-[380px] w-[500px] shrink-0 select-none ${className}`}>
      <style>{FLOAT_CSS}</style>

      {/* Calorie rings (back, top right) */}
      <div className="asupin-float absolute right-0 top-0" style={{ "--float-delay": "-2.4s" } as CSSProperties}>
        <div className="w-[188px] rotate-[4deg] rounded-3xl bg-surface p-4 shadow-float">
          <p className="text-[12px] font-medium text-ink-600">Hari ini</p>
          <div className="relative mx-auto mt-2 h-[96px] w-[96px]">
            <Rings />
            <span className="absolute inset-0 flex items-center justify-center">
              <Flame className="h-5 w-5 text-brand" strokeWidth={1.75} />
            </span>
          </div>
          <p className="mt-3 flex items-baseline justify-center gap-1 whitespace-nowrap">
            <span className="num text-[22px] font-medium tracking-[-0.03em] text-ink-950">
              {KCAL.value.toLocaleString("id-ID")}
            </span>
            <span className="num text-[11px] text-ink-500">/ {KCAL.target.toLocaleString("id-ID")} kkal</span>
          </p>
          <div className="mt-3 flex items-center justify-between text-[11px] text-ink-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Kalori
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-lime-deep" />
              Budget
            </span>
          </div>
        </div>
      </div>

      {/* Menu pick (front, left) */}
      <div className="asupin-float absolute left-0 top-[72px] z-10">
        <div className="w-[316px] -rotate-[3deg] rounded-3xl bg-surface p-4 shadow-float">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-medium text-ink-600">Pilihan untukmu</p>
            <span className="rounded-full bg-lime px-2 py-0.5 text-[10px] font-semibold text-forest">Paling pas</span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <span className="tint-mint flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface">
                <Soup className="h-[18px] w-[18px] text-brand" strokeWidth={1.75} />
              </span>
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink-950">
                Nasi tim ayam + sayur bening
              </p>
              <p className="num mt-0.5 text-[12px] text-ink-500">Warung Bu Sri · 350 m · 520 kkal</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 whitespace-nowrap">
            <span className="num rounded-full bg-forest px-2.5 py-1 text-[12px] font-medium text-white">Rp14.000</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-medium text-brand-deep">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
              Aman untuk maag
            </span>
          </div>
        </div>
      </div>

      {/* Mood check-in (glass, bottom right) */}
      <div className="asupin-float absolute bottom-0 right-6 z-20" style={{ "--float-delay": "-4.6s" } as CSSProperties}>
        <div className="glass w-[304px] -rotate-[1.5deg] rounded-3xl p-4 shadow-float">
          <p className="text-[12px] font-medium text-white/80">Gimana perasaanmu?</p>
          <div className="mt-3 flex gap-2 whitespace-nowrap">
            {MOODS.map(({ label, icon: Icon, active }) => (
              <span
                key={label}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium ${
                  active ? "bg-lime text-forest" : "bg-white/10 text-white ring-1 ring-white/20"
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Two concentric rounded-cap arcs on ink tracks (Apple-activity style). */
function Rings() {
  const kcal = Math.round((KCAL.value / KCAL.target) * 100);
  const budget = Math.round((BUDGET.spent / BUDGET.limit) * 100);
  const rings = [
    { r: 42, pct: kcal, color: "var(--brand)" },
    { r: 30, pct: budget, color: "var(--lime-deep)" },
  ];
  return (
    <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90">
      {rings.map(({ r, pct, color }) => (
        <g key={r} fill="none" strokeWidth={9} strokeLinecap="round">
          <circle cx="48" cy="48" r={r} stroke="var(--color-ink-100)" />
          <circle cx="48" cy="48" r={r} stroke={color} pathLength={100} strokeDasharray={`${pct} 100`} />
        </g>
      ))}
    </svg>
  );
}
