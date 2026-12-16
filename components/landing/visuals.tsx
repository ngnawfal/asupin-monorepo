import { Camera, Check, MapPin, ShieldAlert, ShieldCheck, Shuffle, Sparkles, Utensils, Wind, X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

/* Illustrations for the landing page, made of the app's own UI shapes. Decorative: every visual
 * is aria-hidden and the surrounding text carries the meaning. Numbers are example data. */

function Float({ children, className, delay }: { children: ReactNode; className: string; delay?: string }) {
  return (
    <div className={`asupin-float ${className}`} style={{ "--float-delay": delay } as CSSProperties}>
      {children}
    </div>
  );
}

/**
 * Hero: one upright phone showing the result of "Pilihkan aku", with the two things that set the
 * app apart pinned to its edges: Medical Guard demoting a risky menu, and Quick Food Scan with an
 * honest "perkiraan" label. Example data; real text sizes (no scaling), so it stays legible.
 */
export function HeroPhone() {
  const coral = "text-[color-mix(in_oklab,var(--coral),black_38%)]";
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[520px] select-none pt-4 sm:pb-14">
      {/* soft stage behind the phone */}
      <div className="absolute inset-x-4 bottom-0 top-8 rounded-[40px] tint-mint max-sm:bottom-auto max-sm:h-[420px] sm:inset-x-10" />
      <div
        className="absolute inset-x-4 bottom-0 top-8 rounded-[40px] opacity-60 max-sm:bottom-auto max-sm:h-[420px] sm:inset-x-10"
        style={{
          backgroundImage: "radial-gradient(rgba(27,122,86,0.18) 1px, transparent 1px)",
          backgroundSize: "16px 16px",
          maskImage: "linear-gradient(to bottom, black, transparent 80%)",
        }}
      />

      {/* phone */}
      <div className="relative mx-auto w-[264px] rounded-[40px] bg-ink-950 p-2 shadow-float sm:w-[288px]">
        <div className="overflow-hidden rounded-[32px] bg-canvas">
          <div className="flex items-center justify-between px-4 pt-3 text-[11px] font-semibold text-ink-900">
            <span className="num">12.30</span>
            <span className="h-4 w-14 rounded-full bg-ink-950" />
            <span className="num">86%</span>
          </div>

          <div className="px-4 pb-4 pt-3">
            <p className="text-[16px] font-semibold tracking-[-0.01em] text-ink-950">Halo, Nares</p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-500">
              <MapPin className="h-3 w-3 text-brand" strokeWidth={2} />
              Polines, Tembalang
              <span className="mx-0.5">·</span>
              Rabu siang
            </p>

            <div className="surface-forest mt-3 rounded-[20px] p-3.5 text-white">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-lime">Pilihan untukmu</p>
              <p className="mt-1.5 text-[15px] font-semibold leading-snug tracking-[-0.01em]">Nasi tim ayam + sayur bening</p>
              <p className="mt-0.5 text-[11px] text-white/65">Warung Bu Sri · 350 m · 520 kkal</p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2.5 py-1 text-[11px] font-semibold text-forest">
                  <ShieldCheck className="h-3 w-3" strokeWidth={2.25} />
                  Aman untuk maag
                </span>
                <span className="num rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium">Rp14.000</span>
              </div>
            </div>

            <p className="mt-3.5 text-[11px] font-medium text-ink-500">Pilihan lain</p>
            <ul className="mt-1.5 space-y-1.5">
              {[
                { name: "Soto ayam bening", meta: "420 kkal · 5 mnt", price: "Rp12.000" },
                { name: "Pecel sayur + tempe", meta: "380 kkal · 8 mnt", price: "Rp10.000" },
              ].map((m) => (
                <li key={m.name} className="flex items-center justify-between gap-2 rounded-2xl bg-surface px-3 py-2 ring-1 ring-ink-100">
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-semibold text-ink-900">{m.name}</span>
                    <span className="block text-[10px] text-ink-500">{m.meta}</span>
                  </span>
                  <span className="num shrink-0 text-[11px] font-medium text-ink-700">{m.price}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-around border-t border-ink-100 bg-surface px-4 py-2.5">
            {[Utensils, MapPin, Camera, Wind].map((Icon, i) => (
              <span
                key={i}
                className={`flex h-8 w-8 items-center justify-center rounded-full ${i === 0 ? "bg-brand-soft text-brand" : "text-ink-400"}`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* On phones the two callouts sit under the phone; from sm up they hang off its corners. */}
      <div className="relative z-10 mt-4 grid gap-3 min-[460px]:grid-cols-2 sm:contents">
        {/* Medical Guard */}
        <Float className="sm:absolute sm:-right-10 sm:top-6 sm:z-10" delay="-2.4s">
          <div className="h-full rounded-2xl bg-surface p-3.5 shadow-float ring-1 ring-ink-100 sm:w-[212px]">
            <div className="flex items-center gap-2">
              <span className="tint-coral flex h-7 w-7 items-center justify-center rounded-full">
                <ShieldAlert className={`h-3.5 w-3.5 ${coral}`} strokeWidth={2} />
              </span>
              <p className="text-[12px] font-semibold text-ink-950">Medical Guard</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-600">
              <span className="font-medium text-ink-900">Mie ayam pedas</span> turun peringkat: pedas bisa memicu asam lambung naik.
            </p>
          </div>
        </Float>

        {/* Quick Food Scan */}
        <Float className="sm:absolute sm:-bottom-4 sm:-left-12 sm:z-10" delay="-4.6s">
          <div className="h-full rounded-2xl bg-surface p-3.5 shadow-float ring-1 ring-ink-100 sm:w-[216px]">
            <div className="flex items-center gap-2">
              <span className="tint-lime flex h-7 w-7 items-center justify-center rounded-full">
                <Camera className="h-3.5 w-3.5 text-forest" strokeWidth={2} />
              </span>
              <p className="text-[12px] font-semibold text-ink-950">Scan makanan</p>
            </div>
            <p className="mt-1.5 text-[12px] font-medium text-ink-900">
              Soto ayam <span className="num font-normal text-ink-500">· 420 kkal</span>
            </p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-600">
              <ShieldAlert className="h-3 w-3 shrink-0 text-ink-500" strokeWidth={2} />
              Perkiraan, cek dulu
              <span className="ml-auto font-semibold text-brand">Bukan ini?</span>
            </p>
          </div>
        </Float>
      </div>
    </div>
  );
}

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
