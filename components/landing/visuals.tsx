import { Camera, Check, ShieldCheck, Shuffle, Sparkles, Wind, X } from "lucide-react";
import Image from "next/image";
import dashboardShot from "@/public/images/landing/app-beranda.webp";
import scanShot from "@/public/images/landing/app-scan.webp";

/* Illustrations for the landing page, made of the app's own UI shapes. Decorative: every visual
 * is aria-hidden and the surrounding text carries the meaning. Numbers are example data. */

/**
 * Hero visual: real screenshots of the running app (not a drawn mockup) taken as a guest on
 * asupin.nawf.dev: the dashboard in a browser frame and the Quick Food Scan result on a phone.
 * The scanned photo is a Pexels image (see public/images/CREDITS.md). Retake them when the UI changes.
 */
export function HeroShowcase() {
  return (
    <div className="relative mx-auto w-full max-w-[760px] sm:pb-16 lg:-mr-8 xl:-mr-16">
      <div
        aria-hidden="true"
        className="tint-mint absolute inset-x-0 bottom-0 top-10 rounded-[40px] max-sm:bottom-6 max-sm:top-6 sm:inset-x-6"
      />

      <div className="relative hidden overflow-hidden rounded-2xl bg-surface shadow-float ring-1 ring-ink-200/80 sm:block">
        <div className="flex h-9 items-center gap-3 border-b border-ink-100 bg-ink-50 px-3.5" aria-hidden="true">
          <span className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-ink-200" />
            <span className="h-2.5 w-2.5 rounded-full bg-ink-200" />
            <span className="h-2.5 w-2.5 rounded-full bg-ink-200" />
          </span>
          <span className="mx-auto flex h-6 w-full max-w-[240px] items-center justify-center rounded-full bg-surface text-[11px] text-ink-500 ring-1 ring-ink-100">
            asupin.nawf.dev
          </span>
          <span className="w-[42px]" />
        </div>
        <Image
          src={dashboardShot}
          alt="Beranda Asupin: kalori dan protein hari ini, sisa budget, dan tombol Pilihkan aku"
          priority
          sizes="(min-width: 1024px) 600px, 90vw"
          className="h-auto w-full"
        />
      </div>

      <div className="relative mx-auto w-[260px] rounded-[36px] bg-ink-950 p-1.5 shadow-float sm:absolute sm:-bottom-0 sm:right-5 sm:mx-0 sm:w-[31%] sm:rounded-[30px]">
        <Image
          src={scanShot}
          alt="Hasil Scan Makanan di HP: Nasi Padang, 904 kkal, peringatan Medical Guard, dan tombol konfirmasi"
          priority
          sizes="(min-width: 640px) 200px, 260px"
          className="h-auto w-full rounded-[30px] sm:rounded-[24px]"
        />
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
