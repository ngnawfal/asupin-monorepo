import React, { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Flame, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { LogoMark } from "@/components/ds/LogoMark";

const CONDITION_LABELS: Record<string, string> = {
  happy: "Sehat & Terkendali",
  hungry: "Lagi Lapar Mode",
  broke: "Mode Hemat",
  sick: "Mode Istirahat",
};

async function ShareContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const pickStr = (k: string, fallback: string) => {
    const v = params[k];
    return typeof v === "string" && v.trim() ? v.trim() : fallback;
  };
  const pickNum = (k: string, fallback: number) => {
    const n = Number(pickStr(k, String(fallback)));
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  const name = pickStr("n", "Temanmu");
  const consumed = Math.round(pickNum("k", 1450));
  const target = Math.max(1, Math.round(pickNum("t", 2000)));
  const protein = Math.round(pickNum("p", 65));
  const carbs = Math.round(pickNum("c", 180));
  const fat = Math.round(pickNum("f", 42));
  const condKey = pickStr("cond", "happy");
  const condLabel = CONDITION_LABELS[condKey] || "Aktif di Asupin";
  const pct = Math.min(100, Math.round((consumed / target) * 100));

  return (
    <div className="w-full max-w-md space-y-5">
      {/* Top Brand */}
      <div className="flex items-center justify-center gap-2.5">
        <LogoMark size={42} />
        <div>
          <p className="text-xl font-bold tracking-tight text-ink-950 leading-none">
            Asupin
          </p>
          <p className="text-xs text-ink-500 mt-0.5">
            Makan sehat, hemat &amp; aman medis
          </p>
        </div>
      </div>

      {/* Shared Calorie Card */}
      <div className="surface-forest rounded-3xl p-6 shadow-float text-white space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-lime">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Panda {name}
          </span>
          <span className="glass rounded-full px-3 py-1 text-[11px] font-medium text-white/90">
            {condLabel}
          </span>
        </div>

        <div>
          <p className="text-[11px] font-semibold tracking-wider uppercase text-white/75">
            Asupan Kalori Hari Ini
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="num text-4xl font-extrabold tracking-tight">
              {consumed.toLocaleString("id-ID")}
            </span>
            <span className="num text-sm font-semibold text-lime">
              / {target.toLocaleString("id-ID")} kkal ({pct}%)
            </span>
          </div>

          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-lime"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/10 p-3 text-center">
            <p className="text-[11px] text-white/75">Protein</p>
            <p className="num mt-0.5 text-base font-bold">{protein}g</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3 text-center">
            <p className="text-[11px] text-white/75">Karbo</p>
            <p className="num mt-0.5 text-base font-bold">{carbs}g</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3 text-center">
            <p className="text-[11px] text-white/75">Lemak</p>
            <p className="num mt-0.5 text-base font-bold">{fat}g</p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs text-white/90">
          <ShieldCheck className="h-4 w-4 shrink-0 text-lime" aria-hidden="true" />
          <span>
            Rekomendasi makan sesuai budget, lokasi, dan kondisi medis.
          </span>
        </div>
      </div>

      {/* Invite CTA */}
      <div className="rounded-3xl bg-surface p-5 card-raise text-center space-y-3">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand mx-auto">
          <Flame className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-ink-950">
            Mau pantau kalori &amp; punya Panda 3D sendiri?
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">
            Cobain Asupin gratis! Cari menu terdekat sesuai uang saku, cek
            keamanan medis, dan dekorasi karakter pandamu.
          </p>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <Link
            href="/register"
            className="press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-white shadow-card hover:bg-forest-2 transition-colors"
          >
            Cobain Asupin Gratis
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/"
            className="press inline-flex h-10 items-center justify-center rounded-full bg-ink-50 px-5 text-xs font-semibold text-ink-800 hover:bg-ink-100 transition-colors"
          >
            Lihat Fitur Asupin
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ShareLandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="min-h-dvh bg-canvas px-4 py-8 sm:py-12 flex flex-col items-center justify-center">
      <Suspense
        fallback={
          <div className="flex items-center gap-2 text-sm text-ink-600">
            <Loader2 className="h-5 w-5 animate-spin text-brand" />
            <span>Memuat kartu kalori Asupin...</span>
          </div>
        }
      >
        <ShareContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
