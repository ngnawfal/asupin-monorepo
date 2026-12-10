import {
  Camera,
  Check,
  Flame,
  MapPin,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Utensils,
  Wallet,
  Wind,
  X,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

/* Illustrations for the landing page, made of the app's own UI shapes. Decorative: every visual
 * is aria-hidden and the surrounding text carries the meaning. Numbers are example data. */

function Rings({ size = 104 }: { size?: number }) {
  const arcs = [
    { r: 42, value: 0.59, color: "var(--brand)" },
    { r: 30, value: 0.72, color: "var(--color-lime-deep)" },
  ];
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} className="-rotate-90">
      {arcs.map(({ r, value, color }) => {
        const c = 2 * Math.PI * r;
        return (
          <g key={r} fill="none" strokeWidth="9" strokeLinecap="round">
            <circle cx="48" cy="48" r={r} stroke="var(--color-ink-100)" />
            <circle cx="48" cy="48" r={r} stroke={color} strokeDasharray={`${c * value} ${c}`} />
          </g>
        );
      })}
    </svg>
  );
}

function Float({ children, className, delay }: { children: ReactNode; className: string; delay?: string }) {
  return (
    <div className={`asupin-float absolute ${className}`} style={{ "--float-delay": delay } as CSSProperties}>
      {children}
    </div>
  );
}

/** Hero: the dashboard at the moment "Pilihkan aku" found a meal, with Medical Guard and mood. */
export function HeroComposite() {
  return (
    <div aria-hidden="true" className="relative h-[560px] w-[600px] select-none">
      {/* app window */}
      <div className="absolute left-[44px] top-[48px] w-[452px] rounded-3xl bg-surface p-5 shadow-float">
        <p className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">Halo, Nares</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-500">
          Rabu, 10 Desember
          <span aria-hidden="true">·</span>
          <MapPin className="h-3.5 w-3.5 text-brand" strokeWidth={2} />
          Polines, Tembalang
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { tint: "tint-lime", icon: Flame, label: "Kalori", value: "1.420", unit: "kkal" },
            { tint: "tint-mint", icon: Utensils, label: "Protein", value: "62", unit: "g" },
            { tint: "tint-teal", icon: Wallet, label: "Sisa budget", value: "Rp16rb", unit: "" },
          ].map(({ tint, icon: Icon, label, value, unit }) => (
            <div key={label} className={`${tint} rounded-2xl p-3`}>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface">
                <Icon className="h-3.5 w-3.5 text-forest" strokeWidth={2} />
              </span>
              <p className="mt-2 text-[11px] text-ink-600">{label}</p>
              <p className="num text-[18px] font-medium leading-tight tracking-[-0.03em] text-ink-950">
                {value}
                {unit && <span className="ml-0.5 text-[11px] font-normal text-ink-500">{unit}</span>}
              </p>
            </div>
          ))}
        </div>

        <div className="surface-forest mt-3 rounded-2xl p-4 text-white">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-lime">Pilihan untukmu</p>
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <div>
              <p className="text-[16px] font-semibold leading-snug tracking-[-0.01em]">Nasi tim ayam + sayur bening</p>
              <p className="mt-0.5 text-[12px] text-white/65">Warung Bu Sri · 350 m · 520 kkal</p>
            </div>
            <span className="num shrink-0 rounded-full bg-lime px-2.5 py-1 text-[12px] font-semibold text-forest">Rp14.000</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="glass inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium">
              <ShieldCheck className="h-3.5 w-3.5 text-lime" strokeWidth={2} />
              Aman untuk maag
            </span>
            <span className="glass inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium">
              <Navigation className="h-3 w-3" strokeWidth={2} />5 mnt jalan
            </span>
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          {[
            { slot: "Pagi", time: "07.30", done: true },
            { slot: "Siang", time: "12.30", done: false },
            { slot: "Malam", time: "19.00", done: false },
          ].map(({ slot, time, done }) => (
            <div key={slot} className="flex flex-1 items-center gap-2 rounded-full bg-ink-50 py-1.5 pl-1.5 pr-3">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full ${
                  done ? "bg-brand text-white" : "bg-surface ring-1 ring-ink-200"
                }`}
              >
                {done && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
              </span>
              <span className="text-[11px] font-medium text-ink-800">{slot}</span>
              <span className="num ml-auto text-[11px] text-ink-500">{time}</span>
            </div>
          ))}
        </div>
      </div>

      {/* activity rings */}
      <Float className="right-0 top-0" delay="-2.4s">
        <div className="w-[168px] rotate-[4deg] rounded-3xl bg-surface p-4 shadow-float">
          <p className="text-[12px] font-medium text-ink-600">Asupan hari ini</p>
          <div className="relative mx-auto mt-2 h-[104px] w-[104px]">
            <Rings />
            <span className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="num text-[20px] font-medium tracking-[-0.03em] text-ink-950">59%</span>
              <span className="text-[10px] text-ink-500">dari target</span>
            </span>
          </div>
        </div>
      </Float>

      {/* Medical Guard moment */}
      <Float className="bottom-0 right-[4px] z-10" delay="-4.6s">
        <div className="w-[248px] -rotate-[2deg] rounded-3xl bg-surface p-4 shadow-float">
          <div className="flex items-center gap-2">
            <span className="tint-coral flex h-8 w-8 items-center justify-center rounded-full">
              <ShieldAlert className="h-4 w-4 text-[color-mix(in_oklab,var(--coral),black_38%)]" strokeWidth={2} />
            </span>
            <p className="text-[13px] font-semibold text-ink-950">Medical Guard</p>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-ink-600">
            <span className="font-medium text-ink-900">Mie ayam pedas</span> turun peringkat. Pedas dapat memicu asam lambung naik.
          </p>
        </div>
      </Float>

      {/* mood */}
      <Float className="bottom-0 left-0 z-10" delay="-1.2s">
        <div className="w-[236px] rotate-[2deg] rounded-3xl bg-surface p-4 shadow-float">
          <p className="text-[12px] font-medium text-ink-600">Gimana perasaanmu?</p>
          <div className="mt-2.5 flex gap-1.5">
            {["Tenang", "Capek", "Stres"].map((m, i) => (
              <span
                key={m}
                className={`rounded-full px-3 py-1.5 text-[12px] font-medium ${i === 0 ? "bg-lime text-forest" : "bg-ink-50 text-ink-700"}`}
              >
                {m}
              </span>
            ))}
          </div>
        </div>
      </Float>
    </div>
  );
}

/* ---- Feature tile visuals (fill a h-40 slot) ---------------------------------------------- */

export function PickVisual() {
  return (
    <div aria-hidden="true" className="relative flex h-full items-center justify-center gap-6">
      <span className="anim-glow inline-flex h-12 items-center gap-2 rounded-full bg-lime px-6 text-[15px] font-semibold text-forest">
        <Shuffle className="h-4 w-4" strokeWidth={2} />
        Pilihkan aku
      </span>
      <div className="hidden flex-col gap-2 sm:flex">
        {[
          { name: "Nasi tim ayam", price: "Rp14.000", o: "opacity-100" },
          { name: "Soto ayam bening", price: "Rp12.000", o: "opacity-60" },
          { name: "Pecel sayur", price: "Rp10.000", o: "opacity-30" },
        ].map(({ name, price, o }) => (
          <span
            key={name}
            className={`glass flex w-[220px] items-center justify-between rounded-full px-4 py-2 text-[13px] text-white ${o}`}
          >
            {name}
            <span className="num text-white/70">{price}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function GuardVisual() {
  return (
    <div aria-hidden="true" className="flex h-full flex-col justify-center gap-2">
      <div className="flex gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-forest px-3 py-1 text-[12px] font-medium text-white">
          <Check className="h-3 w-3" strokeWidth={2.5} />
          Maag
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-coral-soft px-3 py-1 text-[12px] font-medium text-[color-mix(in_oklab,var(--coral),black_38%)]">
          <Check className="h-3 w-3" strokeWidth={2.5} />
          Alergi kacang
        </span>
      </div>
      <div className="flex items-center justify-between rounded-2xl bg-surface px-3 py-2 text-[12px] shadow-card">
        <span className="font-medium text-ink-900">Nasi tim ayam</span>
        <span className="inline-flex items-center gap-1 text-brand">
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
          Aman
        </span>
      </div>
      <div className="flex items-center justify-between rounded-2xl bg-surface/60 px-3 py-2 text-[12px]">
        <span className="text-ink-500 line-through">Pecel bumbu kacang</span>
        <span className="inline-flex items-center gap-1 text-[color-mix(in_oklab,var(--coral),black_38%)]">
          <X className="h-3.5 w-3.5" strokeWidth={2} />
          Disembunyikan
        </span>
      </div>
    </div>
  );
}

export function MapVisual() {
  const pins = [
    { x: 64, y: 30, label: "Rp12rb" },
    { x: 150, y: 66, label: "Rp14rb" },
    { x: 214, y: 24, label: "Rp10rb" },
    { x: 196, y: 104, label: "Rp15rb" },
  ];
  return (
    <div aria-hidden="true" className="relative h-full overflow-hidden rounded-2xl bg-[#e9f1ec]">
      <svg viewBox="0 0 280 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <path d="M-10 118 C 60 96, 120 132, 290 84" stroke="#fff" strokeWidth="14" fill="none" />
        <path d="M108 -10 C 118 60, 96 110, 122 170" stroke="#fff" strokeWidth="10" fill="none" />
        <path d="M-10 46 L 290 58" stroke="#fff" strokeWidth="6" fill="none" />
        <circle cx="112" cy="96" r="22" fill="var(--brand)" opacity="0.12" />
        <circle cx="112" cy="96" r="7" fill="var(--brand)" stroke="#fff" strokeWidth="3" />
      </svg>
      {pins.map(({ x, y, label }) => (
        <span
          key={label}
          className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center"
          style={{ left: `${(x / 280) * 100}%`, top: `${(y / 160) * 100 + 14}%` }}
        >
          <span className="num rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold text-white shadow-card">{label}</span>
          <span className="h-1.5 w-1.5 rotate-45 bg-forest -mt-1" />
        </span>
      ))}
    </div>
  );
}

export function PlanVisual() {
  const days = [
    { day: "Sen", spend: 20, label: "Rp20rb" },
    { day: "Sel", spend: 18, label: "Rp18rb" },
    { day: "Rab", spend: 22, label: "Rp22rb" },
  ];
  return (
    <div aria-hidden="true" className="flex h-full flex-col justify-center gap-2.5">
      <div className="flex items-baseline justify-between">
        <span className="num text-[22px] font-medium tracking-[-0.03em] text-ink-950">Rp60.000</span>
        <span className="text-[12px] text-ink-500">untuk 3 hari</span>
      </div>
      {days.map(({ day, spend, label }) => (
        <div key={day} className="flex items-center gap-2 text-[12px]">
          <span className="w-7 text-ink-600">{day}</span>
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface">
            <span className="block h-full rounded-full bg-lime-deep" style={{ width: `${(spend / 22) * 100}%` }} />
          </span>
          <span className="num w-12 text-right text-ink-700">{label}</span>
        </div>
      ))}
    </div>
  );
}

export function ChatVisual() {
  return (
    <div aria-hidden="true" className="flex h-full flex-col justify-center gap-2 text-[12px]">
      <span className="self-end rounded-2xl rounded-br-md bg-forest px-3 py-2 text-white">Lagi capek, makan apa ya yang murah?</span>
      <span className="max-w-[88%] self-start rounded-2xl rounded-bl-md bg-surface px-3 py-2 text-ink-800 shadow-card">
        Coba soto ayam bening Rp12.000, 4 menit jalan. Hangat dan ringan untuk lambung.
      </span>
      <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-surface px-3 py-1.5 font-medium text-ink-700 ring-1 ring-ink-100">
        <Camera className="h-3.5 w-3.5 text-brand" strokeWidth={2} />
        Foto makananmu
      </span>
    </div>
  );
}

export function CalmVisual() {
  return (
    <div aria-hidden="true" className="relative flex h-full items-center justify-center">
      <span className="absolute h-32 w-32 rounded-full bg-teal/10" />
      <span className="absolute h-24 w-24 rounded-full bg-teal/15" />
      <span className="relative flex h-16 w-16 flex-col items-center justify-center rounded-full bg-surface shadow-card">
        <Wind className="h-5 w-5 text-teal" strokeWidth={2} />
      </span>
      <span className="absolute bottom-1 rounded-full bg-surface px-3 py-1 text-[11px] font-medium text-ink-700 shadow-card">
        Tarik napas 4 detik
      </span>
    </div>
  );
}

export function ReportVisual() {
  const bars = [52, 70, 44, 82, 64, 0, 0];
  const days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  return (
    <div aria-hidden="true" className="flex h-full items-end gap-5">
      <div className="flex h-full flex-1 items-end justify-between gap-2">
        {bars.map((h, i) => (
          <div key={days[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            {i === 3 && <span className="num rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold text-white">82</span>}
            <span
              className={`w-full max-w-[28px] rounded-t-full rounded-b-md ${
                h === 0 ? "hatch h-[30%]" : i === 3 ? "bg-forest" : "bg-brand-soft"
              }`}
              style={h ? { height: `${h}%` } : undefined}
            />
            <span className="text-[10px] text-ink-500">{days[i]}</span>
          </div>
        ))}
      </div>
      <div className="hidden w-[132px] shrink-0 flex-col items-center justify-center self-center rounded-2xl bg-surface p-3 shadow-card sm:flex">
        <Sparkles className="h-4 w-4 text-lime-deep" strokeWidth={2} />
        <p className="num mt-1 text-[24px] font-medium tracking-[-0.03em] text-ink-950">78</p>
        <p className="text-center text-[11px] leading-snug text-ink-500">skor kesejahteraan minggu ini</p>
      </div>
    </div>
  );
}
