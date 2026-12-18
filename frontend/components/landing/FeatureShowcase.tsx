"use client";

import { CircleAlert, MapPin, Navigation, Shuffle, Sparkles, Wallet } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import pasarPhoto from "@/public/images/pasar-sayur.webp";
import satePhoto from "@/public/images/sate-malam.webp";
import scanPhoto from "@/public/images/scan-hp.webp";
import studentPhoto from "@/public/images/mahasiswa-tenang.webp";
import warungPhoto from "@/public/images/warung-malam.webp";

const ROTATE_MS = 7000;

const GLASS = "glass rounded-3xl !bg-forest/45 text-white";

type Feature = {
  key: string;
  title: string;
  body: string;
  photo: StaticImageData;
  alt: string;
  position: string;
  widget: ReactNode;
};

/* Widgets show what the app does over each photo. Example values, labelled honestly. */

function Chip({ children, lime = false }: { children: ReactNode; lime?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${lime ? "bg-lime font-semibold text-forest" : "bg-white/15"}`}
    >
      {children}
    </span>
  );
}

const FEATURES: Feature[] = [
  {
    key: "pick",
    title: "Pilihkan aku",
    body: "Bingung mau makan apa? Satu ketukan, satu menu dekat yang pas budget dan aman untuk kondisimu, lengkap dengan alasannya.",
    photo: warungPhoto,
    alt: "Warung kaki lima menyala di pinggir jalan pada malam hari",
    position: "object-[50%_62%]",
    widget: (
      <div className={`${GLASS} w-[300px] p-4`}>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-lime">
          <Shuffle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          Pilihan untukmu
        </p>
        <p className="mt-2 text-[16px] font-semibold leading-snug">Nasi + telur rebus + sayur bayam</p>
        <p className="mt-1 text-[12px] text-white/75">Warung makan · 226 m · 3 menit jalan</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip lime>~Rp10.000</Chip>
          <Chip>
            <CircleAlert className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
            Estimasi, cek ke penjual
          </Chip>
        </div>
      </div>
    ),
  },
  {
    key: "map",
    title: "LokaMakan",
    body: "Peta tempat makan sekitar kampus dengan harga, jarak jalan kaki, jam buka, dan menunya.",
    photo: satePhoto,
    alt: "Penjual sate ayam membakar sate di gerobak pada malam hujan",
    position: "object-[70%_50%]",
    widget: (
      <div className={`${GLASS} w-[300px] p-4`}>
        <p className="flex items-center gap-1.5 text-[13px] font-semibold">
          <MapPin className="h-4 w-4 text-lime" strokeWidth={2} aria-hidden="true" />
          300+ tempat makan di Semarang
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip lime>≤ Rp15.000</Chip>
          <Chip>Buka sekarang</Chip>
          <Chip>
            <Navigation className="h-3 w-3" strokeWidth={2} aria-hidden="true" />≤ 500 m
          </Chip>
        </div>
      </div>
    ),
  },
  {
    key: "scan",
    title: "Scan makanan",
    body: "Foto piringmu, Asupin mengenali 388 jenis makanan dan menghitung perkiraan gizinya. Salah tebak? Pilih yang benar dalam dua ketukan.",
    photo: scanPhoto,
    alt: "Tangan memotret hidangan Indonesia di meja dengan ponsel",
    position: "object-[50%_55%]",
    widget: (
      <div className={`${GLASS} w-[300px] p-4`}>
        <p className="text-[13px] font-semibold">Terdeteksi di foto</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Chip lime>Sate ayam</Chip>
          <Chip>Soto</Chip>
          <Chip>Nasi putih</Chip>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-white/80">
          <CircleAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          Porsi perkiraan, konfirmasi sebelum disimpan
        </p>
      </div>
    ),
  },
  {
    key: "budget",
    title: "Mode Tanggal Tua",
    body: "Masukkan sisa uang dan jumlah hari. Asupin menyusun rencana makan per hari, termasuk resep masak di kos.",
    photo: pasarPhoto,
    alt: "Mahasiswi membeli sayur segar di lapak pasar tradisional",
    position: "object-[40%_50%]",
    widget: (
      <div className={`${GLASS} w-[300px] p-4`}>
        <p className="flex items-center justify-between text-[13px] font-semibold">
          <span className="flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-lime" strokeWidth={2} aria-hidden="true" />
            Sisa Rp60.000
          </span>
          <span className="text-[12px] font-normal text-white/70">untuk 4 hari</span>
        </p>
        <ul className="mt-3 space-y-2">
          {[
            { d: "Kamis", v: "Rp16.000", w: "w-[80%]" },
            { d: "Jumat", v: "Rp15.000", w: "w-[75%]" },
            { d: "Sabtu", v: "Rp14.000", w: "w-[70%]" },
          ].map((r) => (
            <li key={r.d} className="flex items-center gap-2 text-[11px]">
              <span className="w-10 text-white/75">{r.d}</span>
              <span className="h-1.5 flex-1 rounded-full bg-white/15">
                <span className={`block h-full rounded-full bg-lime ${r.w}`} />
              </span>
              <span className="num w-14 text-right">{r.v}</span>
            </li>
          ))}
        </ul>
      </div>
    ),
  },
  {
    key: "calm",
    title: "Asisten dan Mode Tenang",
    body: "Curhat, tanya soal gizi, atau catat makan dari teks. Saat hari terasa berat, ada latihan napas dan check-in mood.",
    photo: studentPhoto,
    alt: "Mahasiswi tersenyum mengerjakan tugas sambil mendengarkan musik",
    position: "object-[60%_40%]",
    widget: (
      <div className="w-[300px] space-y-2">
        <p className="ml-auto w-fit max-w-[240px] rounded-2xl rounded-br-md bg-lime px-3.5 py-2.5 text-[13px] font-medium text-forest">
          Lagi capek, makan apa ya yang murah?
        </p>
        <p className={`${GLASS} max-w-[260px] !rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[13px] leading-relaxed`}>
          <Sparkles className="mb-1 h-3.5 w-3.5 text-lime" strokeWidth={2} aria-hidden="true" />
          Soto ayam bening dekat kampus, hangat dan ringan untuk lambung. Mau sekalian atur napas sebentar?
        </p>
      </div>
    ),
  },
];

/**
 * Feature showcase: a list on the left, one large photo panel with a glass widget on the right.
 * Advances on its own until the visitor picks a feature; reduced motion never auto-advances.
 */
export function FeatureShowcase() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setActive((i) => (i + 1) % FEATURES.length), ROTATE_MS);
    return () => clearTimeout(timer);
  }, [active, auto]);

  const pick = (i: number) => {
    setAuto(false);
    setActive(i);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-10">
      <ul className="order-2 lg:order-1" role="tablist" aria-label="Fitur Asupin" aria-orientation="vertical">
        {FEATURES.map((f, i) => {
          const on = i === active;
          return (
            <li key={f.key} className="border-t border-ink-200/70 last:border-b">
              <button
                type="button"
                role="tab"
                id={`fitur-tab-${f.key}`}
                aria-selected={on}
                aria-controls="fitur-panel"
                onClick={() => pick(i)}
                className="group w-full cursor-pointer py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 focus-visible:ring-offset-canvas"
              >
                <span
                  className={`block text-[22px] tracking-[-0.025em] transition-colors sm:text-[26px] ${on ? "font-semibold text-ink-950" : "font-light text-ink-400 group-hover:text-ink-700"}`}
                >
                  {f.title}
                </span>
                <span
                  className={`grid transition-[grid-template-rows,opacity] duration-500 ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                >
                  <span className="overflow-hidden">
                    <span className="mt-2 block max-w-md text-[15px] leading-relaxed text-ink-600">{f.body}</span>
                    <span className="mt-4 block h-0.5 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                      {on && (
                        <span
                          key={`${active}-${auto}`}
                          className={`block h-full rounded-full bg-brand ${auto ? "feature-progress" : "w-full"}`}
                          style={{ animationDuration: `${ROTATE_MS}ms` }}
                        />
                      )}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div
        id="fitur-panel"
        data-fx="open"
        role="tabpanel"
        aria-labelledby={`fitur-tab-${FEATURES[active].key}`}
        className="relative order-1 isolate aspect-[4/5] overflow-hidden rounded-[28px] bg-forest sm:aspect-[4/3] lg:order-2 lg:aspect-auto lg:min-h-[560px]"
      >
        {FEATURES.map((f, i) => (
          <Image
            key={f.key}
            src={f.photo}
            alt={f.alt}
            fill
            placeholder="blur"
            sizes="(min-width: 1024px) 680px, 100vw"
            className={`-z-20 object-cover transition-opacity duration-700 ${f.position} ${i === active ? "opacity-100" : "opacity-0"}`}
          />
        ))}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-forest/85 via-forest/20 to-transparent" />
        <div key={FEATURES[active].key} className="anim-rise absolute bottom-5 left-5 right-5 sm:bottom-8 sm:left-8 sm:right-auto">
          {FEATURES[active].widget}
        </div>
      </div>
    </div>
  );
}
