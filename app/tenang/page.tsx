"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, ExternalLink, LifeBuoy, MessageCircleHeart } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { BreathingExercise } from "@/components/ui/BreathingExercise";

export default function TenangPage() {
  return (
    <AppShell
      title="Mode Tenang"
      subtitle="Satu menit napas pelan saat tegang, cemas, atau susah fokus."
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="anim-rise">
          <BreathingExercise autoStart={false} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Link
            href="/asisten"
            className="anim-rise press group flex items-start gap-3.5 rounded-3xl bg-surface p-5 card-raise transition hover:-translate-y-0.5 hover:shadow-float motion-reduce:hover:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:p-6"
            style={{ "--d": "80ms" } as React.CSSProperties}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal">
              <MessageCircleHeart className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
                Butuh teman cerita?
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-ink-600">
                Curhat ke Asisten Asupin. Tidak ada yang dihakimi.
              </span>
            </span>
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-700 transition-colors group-hover:bg-forest group-hover:text-white"
              aria-hidden="true"
            >
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </Link>

          <section
            className="anim-rise flex items-start gap-3.5 rounded-3xl bg-amber-50 p-5 ring-1 ring-amber-200/80 sm:p-6"
            style={{ "--d": "160ms" } as React.CSSProperties}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-amber-700">
              <LifeBuoy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium leading-relaxed text-amber-950">
                Ini latihan relaksasi umum, bukan pengganti bantuan profesional.
              </p>
              <a
                href="https://www.healing119.id"
                target="_blank"
                rel="noopener noreferrer"
                className="press mt-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-amber-950 ring-1 ring-amber-300 transition-colors hover:bg-amber-100/60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                Cari dukungan di Healing119.id
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
