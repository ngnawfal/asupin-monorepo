"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, ExternalLink, MessageCircleHeart } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { BreathingExercise } from "@/components/ui/BreathingExercise";

export default function TenangPage() {
  return (
    <AppShell
      title="Mode Tenang"
      subtitle="Satu menit untuk napas pelan. Cocok kalau lagi tegang, cemas, atau susah fokus."
    >
      <div className="max-w-xl mx-auto space-y-4">
        <div className="anim-rise">
          <BreathingExercise autoStart={false} />
        </div>

        <Link
          href="/asisten"
          className="anim-rise press group flex items-center gap-3 bg-white rounded-2xl border border-emerald-100 shadow-xs p-5 hover:border-[#1b7a56] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
          style={{ "--d": "80ms" } as React.CSSProperties}
        >
          <span className="h-10 w-10 shrink-0 rounded-xl bg-[#e6f5ee] text-[#1b7a56] flex items-center justify-center">
            <MessageCircleHeart className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold text-emerald-950">
              Butuh teman cerita?
            </span>
            <span className="block text-xs text-emerald-800/75 mt-0.5">
              Curhat ke Asisten Asupin. Tidak ada yang dihakimi.
            </span>
          </span>
          <ChevronRight
            className="h-4 w-4 text-emerald-700/60 group-hover:text-[#1b7a56]"
            aria-hidden="true"
          />
        </Link>

        <div
          className="anim-rise rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          style={{ "--d": "160ms" } as React.CSSProperties}
        >
          <p className="font-medium">
            Ini latihan relaksasi umum, bukan pengganti bantuan profesional.
          </p>
          <a
            href="https://www.healing119.id"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 font-semibold text-amber-900 underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800 rounded"
          >
            Cari dukungan di Healing119.id
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </AppShell>
  );
}
