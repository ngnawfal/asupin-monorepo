"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, ExternalLink, LifeBuoy, MessageCircleHeart } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { BreathingExercise } from "@/components/ui/BreathingExercise";

export default function TenangPage() {
  return (
    <AppShell
      fitScreen
      title="Mode Tenang"
      subtitle="Satu menit napas pelan saat tegang, cemas, atau susah fokus."
    >
      <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-2.5 sm:gap-3.5">
        <div className="anim-rise min-h-0 flex-1">
          <BreathingExercise autoStart={false} compact />
        </div>

        <div className="grid shrink-0 gap-2.5 sm:grid-cols-2 sm:gap-3.5">
          <Link
            href="/asisten"
            className="anim-rise press group flex items-center gap-3 rounded-2xl bg-surface p-3 card-raise transition hover:-translate-y-0.5 hover:shadow-float motion-reduce:hover:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:rounded-3xl sm:p-3.5"
            style={{ "--d": "80ms" } as React.CSSProperties}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal">
              <MessageCircleHeart className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold tracking-[-0.01em] text-ink-950 sm:text-[15px]">
                Butuh teman cerita?
              </span>
              <span className="mt-0.5 block truncate text-xs text-ink-600">
                Curhat ke Asisten Asupin. Tidak ada yang dihakimi.
              </span>
            </span>
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-700 transition-colors group-hover:bg-forest group-hover:text-white"
              aria-hidden="true"
            >
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </Link>

          <section
            className="anim-rise flex items-center gap-3 rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-200/80 sm:rounded-3xl sm:p-4"
            style={{ "--d": "160ms" } as React.CSSProperties}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-amber-700">
              <LifeBuoy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium leading-snug text-amber-950">
                Latihan relaksasi umum, bukan pengganti bantuan profesional.
              </p>
              <a
                href="https://www.healing119.id"
                target="_blank"
                rel="noopener noreferrer"
                className="press mt-1.5 inline-flex h-7 items-center gap-1 rounded-full bg-white px-3 text-[11px] font-semibold text-amber-950 ring-1 ring-amber-300 transition-colors hover:bg-amber-100/60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                Healing119.id
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
