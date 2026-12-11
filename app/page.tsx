import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  BadgeAlert,
  CloudRain,
  HeartPulse,
  LifeBuoy,
  Lock,
  Plus,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Eyebrow, LogoMark } from "@/components/ds";
import { FitBox } from "@/components/illustrations/FitBox";
import { GuardDemo } from "@/components/landing/GuardDemo";
import { NavActions, SignUpLink, StartButton } from "@/components/landing/LandingActions";
import { CountUp, Reveal } from "@/components/landing/Motion";
import {
  CalmVisual,
  ChatVisual,
  GuardVisual,
  HeroComposite,
  MapVisual,
  PickVisual,
  PlanVisual,
  ReportVisual,
} from "@/components/landing/visuals";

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

function SectionHead({
  eyebrow,
  title,
  children,
  className = "",
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink-950 sm:text-[36px]">
        {title}
      </h2>
      {children && <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-600 sm:text-base">{children}</p>}
    </div>
  );
}

function IconDisc({ icon: Icon, tint }: { icon: LucideIcon; tint: string }) {
  return (
    <span className={`${tint} flex h-11 w-11 shrink-0 items-center justify-center rounded-full`}>
      <Icon className="h-5 w-5 text-forest" strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}

/* ---- content ------------------------------------------------------------------------------ */

const PROBLEMS = [
  {
    icon: Wallet,
    tint: "tint-lime",
    title: "Uang makan mepet, apalagi akhir bulan",
    body: "Harga warung sekitar kampus beda-beda dan sulit dibandingkan saat sedang lapar.",
    answer: "Asupin menyaring menu sesuai budget sekali makan, dan Mode Tanggal Tua menyusun rencana sampai uangmu cukup.",
  },
  {
    icon: HeartPulse,
    tint: "tint-coral",
    title: "Kondisi tubuh tiap orang berbeda",
    body: "Maag, diabetes, darah tinggi, atau alergi membuat banyak menu tidak cocok untukmu.",
    answer: "Medical Guard menurunkan peringkat atau menyembunyikan menu yang berisiko untuk kondisimu.",
  },
  {
    icon: CloudRain,
    tint: "tint-teal",
    title: "Pikiran penuh, makan jadi berantakan",
    body: "Tugas dan tekanan membuat lupa makan, atau asal makan apa saja.",
    answer: "Pengingat makan, check-in mood, dan Mode Tenang membantu menjaga ritme harianmu.",
  },
];

const FEATURES: {
  title: string;
  body: string;
  visual: ReactNode;
  span?: string;
  forest?: boolean;
  tint?: string;
}[] = [
  {
    title: "Pilihkan aku",
    body: "Bingung mau makan apa? Satu ketukan, satu menu dekat yang pas budget dan aman untuk kondisimu, lengkap dengan alasannya.",
    visual: <PickVisual />,
    span: "lg:col-span-2",
    forest: true,
  },
  {
    title: "Medical Guard",
    body: "Pilih kondisi dan alerginya sekali. Setiap rekomendasi diperiksa dulu sebelum sampai ke kamu.",
    visual: <GuardVisual />,
    tint: "tint-mint",
  },
  {
    title: "LokaMakan",
    body: "Peta warung sekitar kampus dengan harga, jarak jalan kaki, jam buka, dan menunya.",
    visual: <MapVisual />,
  },
  {
    title: "Mode Tanggal Tua",
    body: "Masukkan sisa uang dan jumlah hari. Asupin menyusun rencana makan per hari, termasuk resep masak di kos.",
    visual: <PlanVisual />,
    tint: "tint-lime",
  },
  {
    title: "Asisten AI & Quick Food Scan",
    body: "Curhat, tanya soal gizi, catat makan dari teks, atau foto makananmu untuk perkiraan gizinya.",
    visual: <ChatVisual />,
    tint: "tint-sky",
  },
  {
    title: "Mode Tenang",
    body: "Latihan napas satu menit dan check-in mood harian, untuk hari yang terasa berat.",
    visual: <CalmVisual />,
    tint: "tint-teal",
  },
  {
    title: "Laporan mingguan",
    body: "Lihat pola makan, budget, dan suasana hatimu dalam satu skor kesejahteraan yang mudah dipahami.",
    visual: <ReportVisual />,
    span: "lg:col-span-2",
    tint: "tint-mint",
  },
];

const STEPS = [
  {
    icon: UserRound,
    title: "Ceritakan dirimu",
    body: "Isi tinggi, berat, aktivitas, dan kondisi kesehatan. Atau langsung coba sebagai tamu.",
  },
  {
    icon: Wallet,
    title: "Tentukan budget",
    body: "Masukkan uang untuk sekali makan dan lokasimu. Asupin mencari yang terdekat dan aman.",
  },
  {
    icon: Utensils,
    title: "Makan, catat, pantau",
    body: "Catat yang kamu makan, lalu lihat laporan gizi, budget, dan suasana hati setiap minggu.",
  },
];

const FACTS = [
  { value: 300, suffix: "+", label: "tempat makan di Semarang", source: "Google Maps, OpenStreetMap, katalog" },
  { value: 1140, suffix: "+", label: "data pangan lokal", source: "Tabel Komposisi Pangan Indonesia (TKPI)" },
  { value: 14, suffix: "", label: "kondisi dan alergi dijaga", source: "23 aturan Medical Guard" },
  { value: 23, suffix: "", label: "resep hemat anak kos", source: "untuk Mode Tanggal Tua" },
];

const TRUST: { icon: LucideIcon; title: string; body: ReactNode }[] = [
  {
    icon: BadgeAlert,
    title: "Estimasi selalu diberi label",
    body: "Menu yang gizinya diperkirakan tidak pernah ditandai aman. Kamu diminta mengecek bahan dan alergi langsung ke penjual.",
  },
  {
    icon: Stethoscope,
    title: "Bukan pengganti tenaga medis",
    body: "Saran Asupin bersifat umum. Untuk keluhan berat atau diet khusus, konsultasikan ke dokter atau ahli gizi.",
  },
  {
    icon: LifeBuoy,
    title: "Bantuan saat kamu butuh",
    body: (
      <>
        Jika percakapan menunjukkan tanda krisis, Asupin menampilkan layanan resmi Kemenkes:{" "}
        <a
          href="https://healing119.id"
          target="_blank"
          rel="noopener noreferrer"
          className={`font-medium text-brand underline-offset-2 hover:underline ${FOCUS} rounded`}
        >
          Healing119.id
        </a>
        , telepon 119 ekstensi 8, atau 112 untuk keadaan darurat.
      </>
    ),
  },
  {
    icon: Lock,
    title: "Datamu untukmu",
    body: "Catatan mood hanya terlihat olehmu. Akun tamu beserta datanya dihapus otomatis dalam 24 jam.",
  },
];

const FAQ = [
  {
    q: "Apakah Asupin gratis?",
    a: "Ya. Semua fitur bisa dipakai tanpa biaya.",
  },
  {
    q: "Harus daftar dulu?",
    a: "Tidak. Tekan “Coba sekarang” untuk masuk sebagai tamu dengan profil contoh (maag dan alergi kacang). Kalau cocok, buat akun agar datamu tersimpan.",
  },
  {
    q: "Di mana saja Asupin bisa dipakai?",
    a: "Saat ini di Semarang, terutama sekitar Tembalang dan pusat kota. Warung di area baru dilengkapi otomatis dari peta saat kamu mencari.",
  },
  {
    q: "Penyakitku tidak ada di daftar?",
    a: "Tulis di kolom Kondisi lain agar Asisten AI memahaminya, dan isi Makanan yang kamu hindari (misalnya udang atau santan). Menu yang nama atau bahannya memuat kata itu tidak akan direkomendasikan.",
  },
  {
    q: "Seberapa akurat data gizinya?",
    a: "Bahan pangan memakai Tabel Komposisi Pangan Indonesia (TKPI). Menu warung yang belum terverifikasi dihitung sebagai perkiraan dan selalu diberi label Estimasi.",
  },
  {
    q: "Apakah Asupin menggantikan dokter atau ahli gizi?",
    a: "Tidak. Asupin membantu memilih makanan sehari-hari. Untuk diagnosis, pengobatan, atau diet khusus, tetap konsultasikan ke tenaga kesehatan.",
  },
  {
    q: "Bisa dipasang di HP?",
    a: "Bisa. Buka Asupin di browser HP lalu pilih “Tambahkan ke layar utama”. Pengingat makan bisa muncul sebagai notifikasi.",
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
          className="glass-light mx-auto flex h-14 max-w-[1200px] items-center justify-between rounded-full pl-2 pr-2 shadow-card"
        >
          <Link href="/" className={`flex items-center gap-2.5 rounded-full pr-2 ${FOCUS}`} aria-label="Asupin, ke halaman utama">
            <LogoMark size={40} />
            <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink-950">Asupin</span>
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
          <NavActions />
        </nav>
      </header>

      <main id="konten" className="flex-1">
        {/* Hero */}
        <section className="px-3 pt-3" aria-labelledby="hero-title">
          <div className="surface-forest relative overflow-hidden rounded-[32px] shadow-float">
            <div
              className={`${CONTAINER} grid items-center gap-10 pb-12 pt-14 sm:pt-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-6 lg:pb-16 lg:pt-16`}
            >
              <div className="anim-rise">
                <span className="glass inline-flex h-8 items-center gap-2 rounded-full px-3 text-[12px] font-medium text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
                  Untuk mahasiswa dan anak kos
                </span>
                <h1
                  id="hero-title"
                  className="mt-6 text-[44px] font-light leading-[1.04] tracking-[-0.035em] text-white sm:text-[clamp(3.25rem,4.9vw,4.25rem)]"
                >
                  <span className="lg:whitespace-nowrap">Makan aman, hemat,</span> <span className="block text-lime">dan tenang.</span>
                </h1>
                <p className="mt-5 max-w-[520px] text-base leading-relaxed text-white/75 sm:text-[17px]">
                  Asupin memilihkan menu dekat kampus yang pas dengan budget, kebutuhan gizi, dan kondisi kesehatanmu, lalu menemanimu saat
                  hari terasa berat.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <StartButton variant="lime" className="anim-glow" />
                  <SignUpLink variant="glass" />
                </div>
                <p className="mt-5 inline-flex items-center gap-2 text-[13px] text-white/60">
                  <ShieldCheck className="h-4 w-4 text-lime" strokeWidth={1.75} aria-hidden="true" />
                  Gratis, tanpa daftar. Akun tamu dihapus otomatis dalam 24 jam.
                </p>
              </div>
              <div className="relative aspect-[600/560] w-full anim-rise" style={{ "--d": "120ms" } as CSSProperties}>
                <FitBox width={600} height={560} maxScale={1.05} minScale={0.3}>
                  <HeroComposite />
                </FitBox>
              </div>
            </div>
          </div>
        </section>

        {/* Why */}
        <section id="kenapa" className={`${CONTAINER} py-20 sm:py-28`} aria-labelledby="kenapa-title">
          <div className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16">
            <Reveal className="md:sticky md:top-28 md:self-start">
              <Eyebrow>Kenapa Asupin</Eyebrow>
              <h2
                id="kenapa-title"
                className="mt-3 text-balance text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink-950 sm:text-[36px]"
              >
                Memilih makan seharusnya tidak menambah beban.
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-600 sm:text-base">
                Mahasiswa sering harus memilih antara hemat, sehat, dan cepat. Asupin membantu ketiganya sekaligus, sesuai kondisimu.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-soft px-3.5 py-2 text-[13px] font-medium text-brand-deep">
                <HeartPulse className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Selaras dengan SDG 3: kehidupan sehat dan sejahtera
              </span>
            </Reveal>
            <ul className="border-b border-ink-200/70">
              {PROBLEMS.map((p, i) => (
                <Reveal as="li" key={p.title} delay={i * 80} className="flex gap-5 border-t border-ink-200/70 py-7">
                  <IconDisc icon={p.icon} tint={p.tint} />
                  <div className="min-w-0">
                    <h3 className="text-[19px] font-semibold tracking-[-0.015em] text-ink-950">{p.title}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-ink-600">{p.body}</p>
                    <p className="mt-3 flex gap-2 text-[15px] leading-relaxed text-ink-900">
                      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" strokeWidth={1.75} aria-hidden="true" />
                      {p.answer}
                    </p>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* Features */}
        <section id="fitur" className={`${CONTAINER} scroll-mt-24 pb-20 sm:pb-28`} aria-labelledby="fitur-title">
          <Reveal>
            <SectionHead eyebrow="Fitur" title={<span id="fitur-title">Semua yang kamu butuhkan untuk makan lebih baik</span>}>
              Dari memilih menu sampai menjaga suasana hati, dalam satu aplikasi yang ringan dibuka dari HP.
            </SectionHead>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal
                as="article"
                key={f.title}
                delay={(i % 3) * 80}
                className={`flex flex-col rounded-3xl p-5 sm:p-6 ${f.span ?? ""} ${f.forest ? "surface-forest text-white shadow-float md:col-span-2" : "bg-surface card-raise"}`}
              >
                <div className={`h-44 rounded-2xl p-4 ${f.forest ? "" : (f.tint ?? "bg-canvas")}`}>{f.visual}</div>
                <h3 className={`mt-5 text-[19px] font-semibold tracking-[-0.015em] ${f.forest ? "text-white" : "text-ink-950"}`}>
                  {f.title}
                </h3>
                <p className={`mt-1.5 text-[15px] leading-relaxed ${f.forest ? "text-white/70" : "text-ink-600"}`}>{f.body}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="cara-kerja" className="scroll-mt-24 px-3" aria-labelledby="cara-title">
          <div className="rounded-[32px] bg-surface py-20 card-raise sm:py-28">
            <div className={CONTAINER}>
              <Reveal>
                <SectionHead eyebrow="Cara kerja" title={<span id="cara-title">Tiga langkah, langsung dapat menu</span>}>
                  Tidak perlu menghitung kalori sendiri. Asupin menghitung kebutuhanmu dari data tubuh dan aktivitas.
                </SectionHead>
              </Reveal>
              <Reveal as="ul" className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
                <span aria-hidden="true" className="absolute left-[22px] top-0 hidden h-full w-px bg-ink-100 max-md:block" />
                <span aria-hidden="true" className="fill-line-y absolute left-[22px] top-0 hidden h-full w-px bg-brand max-md:block" />
                <span aria-hidden="true" className="absolute left-0 right-0 top-[22px] hidden h-px bg-ink-100 md:block" />
                <span aria-hidden="true" className="fill-line absolute left-0 right-0 top-[22px] hidden h-px bg-brand md:block" />
                {STEPS.map((s) => (
                  <li key={s.title} className="relative flex gap-5 md:block">
                    <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest text-lime ring-8 ring-surface">
                      <s.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="md:mt-6">
                      <h3 className="text-[19px] font-semibold tracking-[-0.015em] text-ink-950">{s.title}</h3>
                      <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-ink-600">{s.body}</p>
                    </div>
                  </li>
                ))}
              </Reveal>
            </div>
          </div>
        </section>

        {/* Medical Guard demo */}
        <section id="medical-guard" className={`${CONTAINER} scroll-mt-24 py-20 sm:py-28`} aria-labelledby="guard-title">
          <Reveal>
            <SectionHead eyebrow="Coba langsung" title={<span id="guard-title">Lihat Medical Guard bekerja</span>}>
              Pilih kondisi dan alergi. Daftar menu langsung menyesuaikan, memakai aturan yang sama dengan aplikasi.
            </SectionHead>
          </Reveal>
          <Reveal className="mt-10 rounded-3xl bg-canvas p-5 ring-1 ring-ink-100 sm:p-8">
            <GuardDemo />
          </Reveal>
        </section>

        {/* Facts */}
        <section className={`${CONTAINER} pb-20 sm:pb-28`} aria-labelledby="data-title">
          <Reveal>
            <SectionHead eyebrow="Data" title={<span id="data-title">Dibangun di atas data nyata</span>}>
              Angka per Desember 2026. Area dan menu terus bertambah setiap kali ada pencarian di tempat baru.
            </SectionHead>
          </Reveal>
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
            {FACTS.map((f, i) => (
              <Reveal key={f.label} delay={i * 80} className="flex flex-col border-t border-ink-200/70 pt-6">
                <dt className="order-last mt-3">
                  <span className="block text-[15px] font-medium text-ink-900">{f.label}</span>
                  <span className="mt-1 block text-[13px] text-ink-500">{f.source}</span>
                </dt>
                <dd className="text-[40px] font-medium leading-none tracking-[-0.04em] text-ink-950 sm:text-[48px]">
                  <CountUp value={f.value} suffix={f.suffix} />
                </dd>
              </Reveal>
            ))}
          </dl>
        </section>

        {/* Trust */}
        <section id="keamanan" className="scroll-mt-24 px-3" aria-labelledby="keamanan-title">
          <div className="rounded-[32px] bg-surface py-20 card-raise sm:py-28">
            <div className={`${CONTAINER} grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16`}>
              <Reveal className="md:sticky md:top-28 md:self-start">
                <SectionHead
                  eyebrow="Aman dan jujur"
                  title={<span id="keamanan-title">Dirancang hati-hati, karena ini soal kesehatan</span>}
                />
              </Reveal>
              <ul className="border-b border-ink-200/70">
                {TRUST.map((t, i) => (
                  <Reveal as="li" key={t.title} delay={i * 80} className="flex gap-5 border-t border-ink-200/70 py-7">
                    <IconDisc icon={t.icon} tint="tint-mint" />
                    <div className="min-w-0">
                      <h3 className="text-[19px] font-semibold tracking-[-0.015em] text-ink-950">{t.title}</h3>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-ink-600">{t.body}</p>
                    </div>
                  </Reveal>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${CONTAINER} scroll-mt-24 py-20 sm:py-28`} aria-labelledby="faq-title">
          <div className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16">
            <Reveal className="md:sticky md:top-28 md:self-start">
              <SectionHead eyebrow="FAQ" title={<span id="faq-title">Pertanyaan yang sering muncul</span>} />
            </Reveal>
            <div className="border-b border-ink-200/70">
              {FAQ.map((item) => (
                <details key={item.q} className="group border-t border-ink-200/70">
                  <summary
                    className={`flex cursor-pointer list-none items-center justify-between gap-6 rounded-2xl py-6 text-[17px] font-semibold tracking-[-0.01em] text-ink-950 [&::-webkit-details-marker]:hidden ${FOCUS}`}
                  >
                    {item.q}
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-700 transition-transform duration-300 group-open:rotate-45">
                      <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                  </summary>
                  <p className="-mt-2 max-w-xl pb-6 pr-14 text-[15px] leading-relaxed text-ink-600">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-3" aria-labelledby="cta-title">
          <Reveal className="surface-forest relative overflow-hidden rounded-[32px] shadow-float">
            <div className={`${CONTAINER} flex flex-col items-start gap-8 py-16 sm:py-20 md:flex-row md:items-center md:justify-between`}>
              <div className="max-w-xl">
                <LogoMark size={48} />
                <h2
                  id="cta-title"
                  className="mt-6 text-balance text-[32px] font-light leading-[1.1] tracking-[-0.03em] text-white sm:text-[44px]"
                >
                  Mulai makan lebih <span className="text-lime">tenang</span> hari ini.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-white/70">
                  Coba dalam hitungan detik dengan akun tamu, atau buat akun supaya catatan dan laporanmu tersimpan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <StartButton variant="lime" />
                <SignUpLink variant="glass" />
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Footer */}
      <footer className={`${CONTAINER} py-12`}>
        <div className="grid gap-10 border-b border-ink-200/70 pb-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <div>
            <div className="flex items-center gap-2.5">
              <LogoMark size={36} />
              <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink-950">Asupin</span>
            </div>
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
          <div>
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
        <div className="flex flex-col gap-2 pt-6 text-[13px] text-ink-500 sm:flex-row sm:justify-between">
          <p>© 2026 Asupin</p>
          <p>Saran gizi bersifat umum dan bukan diagnosis medis.</p>
        </div>
      </footer>
    </div>
  );
}
