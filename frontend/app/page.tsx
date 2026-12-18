import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { BadgeAlert, Check, LifeBuoy, Lock, Plus, Stethoscope, type LucideIcon } from "lucide-react";
import { ButtonLink, LogoLockup, LogoMark } from "@/components/ds";
import { FeatureShowcase } from "@/components/landing/FeatureShowcase";
import { MobileMenu } from "@/components/landing/MobileMenu";
import { GuardDemo } from "@/components/landing/GuardDemo";
import { NavActions, SignUpLink, StartButton } from "@/components/landing/LandingActions";
import { CountUp, Reveal } from "@/components/landing/Motion";
import { ScrollStage } from "@/components/landing/ScrollStage";
import heroPhoto from "@/public/images/hero-makan-sehat.webp";
import nasiPhoto from "@/public/images/nasi-lauk.webp";
import saladPhoto from "@/public/images/login-salad.webp";
import marketPhoto from "@/public/images/pasar-sayur.webp";
import joggingPhoto from "@/public/images/jogging.webp";

export const metadata: Metadata = {
  title: "Asupin — Makan aman, hemat, dan tenang untuk mahasiswa",
  description:
    "Asupin memilihkan menu dekat kampus yang pas dengan budget, kebutuhan gizi, dan kondisi kesehatanmu, lalu menemanimu menjaga ritme makan dan suasana hati.",
};

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const NAV = [
  { href: "#fitur", label: "Fitur" },
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#medical-guard", label: "Medical Guard" },
  { href: "#keamanan", label: "Keamanan" },
  { href: "#faq", label: "FAQ" },
];

const CONTAINER = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";

function SectionHead({ title, children, className = "" }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <h2 className="text-balance text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink-950 sm:text-[36px]">{title}</h2>
      {children && <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-600 sm:text-base">{children}</p>}
    </div>
  );
}

/* ---- content ------------------------------------------------------------------------------ */

const STEPS: { title: string; body: string; tint: string; visual: ReactNode }[] = [
  {
    title: "Ceritakan dirimu",
    body: "Tinggi, berat, aktivitas, dan kondisi kesehatan. Kebutuhan gizimu dihitung otomatis. Atau langsung coba sebagai tamu.",
    tint: "tint-mint",
    visual: (
      <div className="w-fit rounded-2xl bg-surface p-4 shadow-card">
        <p className="text-[12px] text-ink-500">Profil gizi</p>
        <p className="num mt-1 text-[22px] font-medium tracking-[-0.03em] text-ink-950">
          2.414 <span className="text-[13px] font-normal text-ink-500">kkal per hari</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-forest px-2.5 py-1 text-[11px] font-medium text-white">Maag</span>
          <span className="rounded-full bg-coral-soft px-2.5 py-1 text-[11px] font-medium text-ink-800">Alergi kacang</span>
        </div>
      </div>
    ),
  },
  {
    title: "Tentukan budget",
    body: "Masukkan uang untuk sekali makan. Asupin mencari yang terdekat, cocok, dan aman dari lokasimu.",
    tint: "tint-lime",
    visual: (
      <div className="w-fit rounded-2xl bg-surface p-4 shadow-card">
        <p className="text-[12px] text-ink-500">Budget sekali makan</p>
        <p className="num mt-1 text-[22px] font-medium tracking-[-0.03em] text-ink-950">Rp15.000</p>
        <div className="mt-3 flex gap-1.5">
          {["Rp10rb", "Rp15rb", "Rp20rb"].map((v, i) => (
            <span
              key={v}
              className={`num rounded-full px-2.5 py-1 text-[11px] font-medium ${i === 1 ? "bg-lime text-forest" : "bg-ink-50 text-ink-700"}`}
            >
              {v}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    title: "Makan, catat, pantau",
    body: "Catat yang kamu makan lewat teks atau foto, lalu lihat laporan gizi, budget, dan suasana hati setiap minggu.",
    tint: "tint-teal",
    visual: (
      <div className="w-[220px] rounded-2xl bg-surface p-4 shadow-card">
        <p className="text-[12px] text-ink-500">Hari ini</p>
        <p className="num mt-1 text-[22px] font-medium tracking-[-0.03em] text-ink-950">
          904 <span className="text-[13px] font-normal text-ink-500">/ 2.414 kkal</span>
        </p>
        <span className="mt-3 block h-1.5 rounded-full bg-ink-100">
          <span className="block h-full w-[37%] rounded-full bg-brand" />
        </span>
      </div>
    ),
  },
];

const SOURCES = [
  { name: "TKPI Kemenkes", logo: "/images/logo-kemenkes.svg", h: "h-11", mono: false },
  { name: "OpenStreetMap", logo: "/images/logo-osm.svg", h: "h-9", mono: false },
  { name: "Google Maps", logo: "/images/logo-google-maps.svg", h: "h-10", mono: false },
  { name: "Healing119.id", logo: "/images/logo-healing119.png", h: "h-8", mono: true },
];

const PATHS: {
  title: string;
  photo: StaticImageData;
  alt: string;
  overlay: string;
  points: string[];
  cta: ReactNode;
}[] = [
  {
    title: "Hemat dan praktis",
    photo: nasiPhoto,
    alt: "Sepiring nasi dengan ayam goreng, sayur kuah, dan sambal",
    overlay: "bg-gradient-to-t from-[#1f1408]/92 via-[#1f1408]/65 to-[#1f1408]/20",
    points: [
      "Pilihkan aku: satu menu dekat yang pas budget",
      "Peta warung dengan harga, jarak jalan kaki, dan jam buka",
      "Mode Tanggal Tua menyusun rencana makan sampai uangmu cukup",
    ],
    cta: <StartButton variant="glass" size="md" />,
  },
  {
    title: "Aman untuk tubuhmu",
    photo: saladPhoto,
    alt: "Perempuan menyantap sayur segar",
    overlay: "bg-gradient-to-t from-[#0b2a2e]/92 via-[#0b2a2e]/65 to-[#0b2a2e]/20",
    points: [
      "Medical Guard menjaga 14 kondisi dan alergi",
      "Tambahkan makanan yang kamu hindari sendiri",
      "Scan foto makanan, hasilnya selalu diberi label perkiraan",
    ],
    cta: (
      <ButtonLink href="#medical-guard" variant="glass" size="md">
        Lihat Medical Guard
      </ButtonLink>
    ),
  },
];

const GUARD_FACTS = [
  { value: "14", label: "kondisi dan alergi" },
  { value: "23", label: "aturan menu" },
  { value: "0", label: "menu estimasi ditandai aman" },
];

const FACTS = [
  { value: 300, suffix: "+", label: "tempat makan di Semarang", source: "Google Maps, OpenStreetMap, katalog" },
  { value: 1140, suffix: "+", label: "data pangan lokal", source: "Tabel Komposisi Pangan Indonesia (TKPI)" },
  { value: 14, suffix: "", label: "kondisi dan alergi dijaga", source: "23 aturan Medical Guard" },
  { value: 47, suffix: "", label: "resep hemat anak kos", source: "untuk Mode Tanggal Tua" },
];

const TRUST: { icon: LucideIcon; title: string; body: ReactNode }[] = [
  {
    icon: BadgeAlert,
    title: "Estimasi selalu diberi label",
    body: "Menu yang gizinya diperkirakan tidak pernah ditandai aman. Cek bahan dan alergi langsung ke penjual.",
  },
  {
    icon: Stethoscope,
    title: "Bukan pengganti tenaga medis",
    body: "Saran Asupin bersifat umum. Untuk diagnosis atau diet khusus, konsultasikan ke dokter atau ahli gizi.",
  },
  {
    icon: Lock,
    title: "Datamu untukmu",
    body: "Catatan mood hanya terlihat olehmu. Akun tamu beserta datanya dihapus otomatis dalam 24 jam.",
  },
];

const FAQ = [
  {
    q: "Gratis, dan harus daftar dulu?",
    a: "Gratis, dan tidak harus daftar. Tekan “Coba sekarang” untuk masuk sebagai tamu, lalu buat akun kalau ingin datamu tersimpan.",
  },
  {
    q: "Di mana saja Asupin bisa dipakai?",
    a: "Saat ini di Semarang, terutama sekitar Tembalang dan pusat kota. Warung di area baru dilengkapi otomatis dari peta saat kamu mencari.",
  },
  {
    q: "Penyakitku tidak ada di daftar?",
    a: "Tambahkan makanan yang kamu hindari di Medical Guard, misalnya udang atau santan. Menu yang memuat kata itu tidak akan direkomendasikan.",
  },
  {
    q: "Seberapa akurat data gizinya?",
    a: "Bahan pangan memakai Tabel Komposisi Pangan Indonesia (TKPI). Menu warung yang belum terverifikasi selalu diberi label Estimasi.",
  },
  {
    q: "Bisa dipasang di HP?",
    a: "Bisa. Buka Asupin di browser HP lalu pilih “Tambahkan ke layar utama” agar pengingat makan muncul sebagai notifikasi.",
  },
];

/* ---- page --------------------------------------------------------------------------------- */

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-40 px-3 pt-3">
        <nav
          aria-label="Navigasi utama"
          className="glass-light relative mx-auto flex h-14 max-w-[1200px] items-center justify-between rounded-full pl-2 pr-2 shadow-card max-lg:!bg-white/95"
        >
          <Link href="/" className={`flex items-center gap-2.5 rounded-full pr-2 ${FOCUS}`} aria-label="Asupin, ke halaman utama">
            <LogoLockup height={40} className="!h-8 !w-auto sm:!h-10" />
          </Link>
          <ul className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-ink-700 transition-colors hover:bg-ink-100/70 hover:text-ink-950 ${FOCUS}`}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-1">
            <NavActions />
            <MobileMenu items={NAV} />
          </div>
        </nav>
      </header>

      <ScrollStage id="konten" className="flex-1">
        {/* Hero */}
        <section className="px-3 pt-3" aria-labelledby="hero-title">
          <div
            data-fx="hero"
            className="relative isolate flex min-h-[720px] overflow-hidden rounded-[32px] shadow-float lg:min-h-[min(760px,calc(100svh-6.5rem))]"
          >
            <Image
              src={heroPhoto}
              alt="Dua teman tertawa di warung, satu menyuapkan tomat dan selada ke yang lain"
              fill
              priority
              placeholder="blur"
              sizes="100vw"
              className="-z-20 object-cover object-[82%_20%] lg:object-[50%_32%]"
            />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-forest/90 via-forest/40 to-forest/5" />
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 hidden bg-gradient-to-r from-forest/80 via-forest/15 to-transparent lg:block"
            />

            <div
              aria-hidden="true"
              className="glass absolute bottom-10 right-[6%] hidden w-[300px] items-center gap-3 rounded-3xl !bg-forest/35 p-3 text-white lg:flex"
            >
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl">
                <Image src={marketPhoto} alt="" fill sizes="64px" className="object-cover" />
              </span>
              <p className="text-[12px] leading-relaxed text-white/85">
                Menu yang gizinya <span className="font-semibold text-white">diperkirakan</span> tidak pernah ditandai aman. Cek bahan ke
                penjual.
              </p>
            </div>

            <div className={`${CONTAINER} relative flex items-center py-14 sm:py-16`}>
              <div className="anim-rise flex max-w-[720px] flex-col justify-end max-lg:mt-auto lg:justify-center">
                <h1 id="hero-title" className="text-[46px] leading-[1.02] tracking-[-0.04em] text-white sm:text-[64px] lg:text-[72px]">
                  <span className="block font-bold">Makan aman, hemat,</span>
                  <span className="mt-1 block font-light text-lime">dan tenang.</span>
                </h1>
                <p className="mt-6 max-w-[460px] text-[15px] leading-relaxed text-white/85">
                  <strong className="font-semibold text-white">Asupin</strong> adalah teman makan untuk mahasiswa dan anak kos. Ia
                  memilihkan menu dekat kampus yang pas dengan budget dan kondisi kesehatanmu, mengecek gizi lewat foto, lalu menemanimu
                  saat hari terasa berat.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <StartButton variant="secondary" size="lg" className="h-14 min-w-[220px] px-8 text-[16px]" />
                  <SignUpLink variant="glass" />
                </div>
                <p className="mt-4 text-[13px] text-white/70">Gratis, tanpa daftar. Akun tamu dihapus otomatis dalam 24 jam.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Sources */}
        <section className={`${CONTAINER} py-10 sm:py-12`} aria-label="Sumber data dan rujukan">
          <p className="text-center text-[13px] text-ink-500">Berdasarkan data dan rujukan dari</p>
          <div className="marquee-mask mt-6 overflow-hidden" role="list">
            <div className="marquee-track flex w-max items-center">
              {[0, 1].map((copy) => (
                <ul key={copy} className="flex shrink-0 items-center gap-16 pr-16 sm:gap-24 sm:pr-24" aria-hidden={copy === 1}>
                  {[...SOURCES, ...SOURCES].map((src, i) => (
                    <li key={`${src.name}-${i}`} role="listitem" className="flex shrink-0 items-center gap-3 opacity-80">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src.logo}
                        alt=""
                        className={`${src.h} w-auto ${src.mono ? "brightness-0 opacity-70" : ""}`}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="whitespace-nowrap text-[17px] font-semibold tracking-[-0.02em] text-ink-700">{src.name}</span>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </section>

        {/* Two paths */}
        <section className={`${CONTAINER} pb-14 sm:pb-24`} aria-labelledby="jalur-title">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:items-end lg:gap-14">
            <Reveal>
              <h2 id="jalur-title" data-fx="title" className="text-[34px] leading-[1.08] tracking-[-0.035em] text-ink-950 sm:text-[44px]">
                <span className="block font-light">Makan sehat,</span>
                <span className="block font-light">dirancang untuk</span>
                <span className="block font-semibold text-brand">kebutuhanmu.</span>
              </h2>
              <p className="mt-5 max-w-[360px] text-[15px] leading-relaxed text-ink-600">
                Entah sekadar bingung mau makan apa di tanggal tua, atau harus menjaga maag dan alergi, Asupin punya jalurnya.
              </p>
            </Reveal>
            <div data-deck className="relative grid gap-4 md:grid-cols-2">
              {PATHS.map((path, i) => (
                <article
                  data-card
                  key={path.title}
                  style={{ "--i": i } as CSSProperties}
                  className="relative isolate flex min-h-[460px] flex-col justify-end overflow-hidden rounded-3xl p-6 text-white max-md:sticky max-md:top-[calc(5.5rem+var(--i)*0.75rem)]"
                >
                  <Image
                    src={path.photo}
                    alt={path.alt}
                    fill
                    placeholder="blur"
                    sizes="(min-width: 1024px) 380px, (min-width: 768px) 45vw, 100vw"
                    data-fx="zoom"
                    className="-z-20 object-cover"
                  />
                  <div aria-hidden="true" className={`absolute inset-0 -z-10 ${path.overlay}`} />
                  <h3 className="text-[30px] font-light tracking-[-0.03em]">{path.title}</h3>
                  <ul className="mt-5 space-y-3 text-[14px] leading-snug text-white/90">
                    {path.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-lime" strokeWidth={2.5} aria-hidden="true" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6">{path.cta}</div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="fitur" className={`${CONTAINER} scroll-mt-24 pb-16 sm:pb-28`} aria-labelledby="fitur-title">
          <Reveal className="mb-10 grid gap-6 lg:mb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
            <h2 id="fitur-title" data-fx="title" className="text-[34px] leading-[1.08] tracking-[-0.035em] text-ink-950 sm:text-[48px]">
              <span className="block font-light">Satu aplikasi,</span>
              <span className="block font-semibold">
                dari lapar sampai <span className="text-brand">tenang.</span>
              </span>
            </h2>
            <p className="max-w-md text-[15px] leading-relaxed text-ink-600 lg:justify-self-end">
              Semua yang dibutuhkan anak kos untuk makan lebih baik, dibuka dari browser HP tanpa pasang aplikasi.
            </p>
          </Reveal>
          <FeatureShowcase />
        </section>

        {/* How it works */}
        <section id="cara-kerja" className={`${CONTAINER} scroll-mt-24 pb-16 sm:pb-28`} aria-labelledby="cara-title">
          <Reveal>
            <h2 id="cara-title" data-fx="title" className="text-[34px] leading-[1.08] tracking-[-0.035em] text-ink-950 sm:text-[48px]">
              <span className="font-light">Mulai dalam </span>
              <span className="font-semibold text-brand">satu menit.</span>
            </h2>
          </Reveal>
          <div data-deck="shuffle" className="relative mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <article
                data-card
                key={step.title}
                style={{ "--i": i } as CSSProperties}
                className={`${step.tint} flex flex-col overflow-hidden rounded-[28px] p-6 shadow-card sm:p-7 max-md:sticky max-md:top-[calc(5.5rem+var(--i)*0.75rem)]`}
              >
                <div aria-hidden="true" className="h-36">
                  {step.visual}
                </div>
                <div className="mt-6 md:mt-12">
                  <h3 className="text-[26px] font-light tracking-[-0.03em] text-ink-950">{step.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-700">{step.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Medical Guard */}
        <section id="medical-guard" className="scroll-mt-24 px-3" aria-labelledby="guard-title">
          <div data-fx="open" className="surface-forest relative overflow-hidden rounded-[32px] py-16 text-white shadow-float sm:py-24">
            <div className={CONTAINER}>
              <Reveal className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
                <h2 id="guard-title" data-fx="title" className="text-[34px] leading-[1.08] tracking-[-0.035em] sm:text-[48px]">
                  <span className="block font-light">Kondisimu,</span>
                  <span className="block font-semibold text-lime">aturanmu.</span>
                </h2>
                <div>
                  <p className="max-w-md text-[15px] leading-relaxed text-white/75">
                    Medical Guard memeriksa setiap menu sebelum sampai ke kamu. Coba di bawah: pilih kondisi dan alergi, daftarnya langsung
                    menyesuaikan dengan aturan yang sama seperti di aplikasi.
                  </p>
                  <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-white/15 pt-5">
                    {GUARD_FACTS.map((f) => (
                      <div key={f.label}>
                        <dd className="num text-[28px] font-light leading-none tracking-[-0.03em] text-white">{f.value}</dd>
                        <dt className="mt-2 text-[12px] leading-snug text-white/65">{f.label}</dt>
                      </div>
                    ))}
                  </dl>
                </div>
              </Reveal>
              <Reveal className="mt-10 rounded-3xl bg-canvas p-5 text-ink-950 shadow-float sm:p-8">
                <GuardDemo />
              </Reveal>
            </div>
          </div>
        </section>

        {/* Data & trust */}
        <section id="keamanan" className={`${CONTAINER} scroll-mt-24 py-16 sm:py-28`} aria-labelledby="keamanan-title">
          <Reveal className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
            <h2 id="keamanan-title" data-fx="title" className="text-[34px] leading-[1.08] tracking-[-0.035em] text-ink-950 sm:text-[48px]">
              <span className="block font-light">Data nyata,</span>
              <span className="block font-semibold">
                dirancang <span className="text-brand">hati-hati.</span>
              </span>
            </h2>
            <p className="max-w-md text-[15px] leading-relaxed text-ink-600 lg:justify-self-end">
              Ini soal kesehatan, jadi Asupin jujur tentang apa yang ia tahu dan tidak tahu. Angka per Desember 2026.
            </p>
          </Reveal>

          <dl className="mt-12 grid grid-cols-2 gap-y-10 lg:grid-cols-4">
            {FACTS.map((f, i) => (
              <Reveal
                key={f.label}
                delay={i * 80}
                className="flex flex-col border-ink-200/70 pr-4 lg:border-l lg:pl-6 lg:first:border-l-0 lg:first:pl-0"
              >
                <dt className="order-last mt-3">
                  <span className="block text-[15px] font-medium text-ink-900">{f.label}</span>
                  <span className="mt-1 block text-[13px] text-ink-500">{f.source}</span>
                </dt>
                <dd className="text-[52px] font-light leading-none tracking-[-0.05em] text-ink-950 sm:text-[64px]">
                  <CountUp value={f.value} suffix={f.suffix} />
                </dd>
              </Reveal>
            ))}
          </dl>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <Reveal
              as="article"
              className="surface-forest flex flex-col justify-between rounded-[28px] p-7 text-white shadow-float sm:col-span-2 lg:col-span-1"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
                <LifeBuoy className="h-6 w-6 text-lime" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="mt-10">
                <h3 className="text-[26px] font-light leading-tight tracking-[-0.03em]">
                  Bantuan nyata saat <span className="font-semibold text-lime">kamu butuh.</span>
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-white/75">
                  Jika percakapan menunjukkan tanda krisis, Asupin langsung menampilkan layanan resmi Kemenkes, bukan saran dari AI.
                </p>
                <ul className="mt-5 space-y-2 text-[14px]">
                  <li>
                    <a
                      href="https://healing119.id"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`font-semibold text-lime underline-offset-4 hover:underline ${FOCUS} rounded`}
                    >
                      Healing119.id
                    </a>
                  </li>
                  <li className="text-white/85">Telepon 119 ekstensi 8</li>
                  <li className="text-white/85">112 untuk keadaan darurat</li>
                </ul>
              </div>
            </Reveal>
            {TRUST.map((t, i) => (
              <Reveal
                as="article"
                key={t.title}
                delay={(i + 1) * 80}
                className="flex gap-4 rounded-[28px] bg-surface p-5 card-raise sm:flex-col sm:gap-0 sm:p-6"
              >
                <span className="tint-mint flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
                  <t.icon className="h-5 w-5 text-forest" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="sm:mt-16 lg:mt-auto lg:pt-10">
                  <h3 className="text-[18px] font-semibold tracking-[-0.015em] text-ink-950 lg:min-h-[2lh]">{t.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink-600">{t.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${CONTAINER} scroll-mt-24 py-14 sm:py-28`} aria-labelledby="faq-title">
          <div className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16">
            <Reveal className="md:sticky md:top-28 md:self-start">
              <SectionHead title={<span id="faq-title">Pertanyaan yang sering muncul</span>} />
            </Reveal>
            <div className="border-b border-ink-200/70">
              {FAQ.map((item) => (
                <details key={item.q} className="group border-t border-ink-200/70">
                  <summary
                    className={`flex cursor-pointer list-none items-center justify-between gap-6 rounded-2xl py-5 text-[16px] sm:py-6 sm:text-[17px] font-semibold tracking-[-0.01em] text-ink-950 [&::-webkit-details-marker]:hidden ${FOCUS}`}
                  >
                    {item.q}
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-700 transition-transform duration-300 group-open:rotate-45">
                      <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                  </summary>
                  <p className="-mt-1 max-w-xl pb-5 pr-14 text-[15px] leading-relaxed text-ink-600">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-3" aria-labelledby="cta-title">
          <div data-fx="open" className="surface-forest relative overflow-hidden rounded-[32px] shadow-float">
            <div
              aria-hidden="true"
              className="absolute inset-y-0 right-0 hidden w-[62%] [mask-image:linear-gradient(to_right,transparent,black_55%)] md:block"
            >
              <Image
                src={joggingPhoto}
                alt=""
                fill
                sizes="(min-width: 1200px) 760px, 62vw"
                className="object-cover object-[62%_35%] brightness-[0.82] saturate-[0.9]"
              />
            </div>
            <div className={`${CONTAINER} relative flex flex-col items-start gap-8 py-16 sm:py-20`}>
              <div className="max-w-xl">
                <LogoMark size={48} tone="light" />
                <h2
                  id="cta-title"
                  data-fx="title"
                  className="mt-6 text-balance text-[32px] font-light leading-[1.1] tracking-[-0.03em] text-white sm:text-[44px]"
                >
                  Mulai makan lebih <span className="text-lime">tenang</span> hari ini.
                </h2>
                <p className="mt-4 max-w-md text-base leading-relaxed text-white/70">
                  Coba dalam hitungan detik dengan akun tamu, atau buat akun supaya catatan dan laporanmu tersimpan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <StartButton variant="lime" />
                <SignUpLink variant="glass" />
              </div>
            </div>
          </div>
        </section>
      </ScrollStage>

      {/* Footer */}
      <footer className={`${CONTAINER} py-12`}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-b border-ink-200/70 pb-10 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] lg:gap-10">
          <div className="col-span-2 lg:col-span-1">
            <LogoLockup height={40} />
            <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-ink-600">
              Teman makan mahasiswa: aman untuk kondisimu, pas di kantong, dan peduli suasana hatimu.
            </p>
          </div>
          {[
            { title: "Produk", links: NAV.slice(0, 3) },
            {
              title: "Akun",
              links: [
                { href: "/login", label: "Masuk" },
                { href: "/register", label: "Buat akun" },
                { href: "#faq", label: "Bantuan" },
              ],
            },
          ].map((col) => (
            <div key={col.title}>
              <p className="text-[13px] font-semibold text-ink-950">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={`rounded text-[14px] text-ink-600 transition-colors hover:text-ink-950 ${FOCUS}`}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 lg:col-span-1">
            <p className="text-[13px] font-semibold text-ink-950">Butuh teman bicara?</p>
            <p className="mt-4 text-[14px] leading-relaxed text-ink-600">
              <a
                href="https://healing119.id"
                target="_blank"
                rel="noopener noreferrer"
                className={`rounded font-medium text-brand hover:underline ${FOCUS}`}
              >
                Healing119.id
              </a>
              <br />
              Telepon 119 ekstensi 8
              <br />
              Darurat: 112
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 pt-6 text-[13px] text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <p>© 2026 Asupin</p>
            <Link href="/privasi" className={`rounded hover:text-ink-950 ${FOCUS}`}>
              Kebijakan Privasi
            </Link>
            <Link href="/syarat" className={`rounded hover:text-ink-950 ${FOCUS}`}>
              Syarat
            </Link>
          </div>
          <p>Saran gizi bersifat umum dan bukan diagnosis medis.</p>
        </div>
      </footer>
    </div>
  );
}
