import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { LogoLockup } from "@/components/ds";

export const CONTACT_EMAIL = "kaysannt1223@gmail.com";

export interface LegalSection {
  title: string;
  body: ReactNode;
}

/** Shared shell for the privacy policy and terms: brand header, one readable column, same footer links. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
  other,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
  other: { href: string; label: string };
}) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex w-full max-w-[760px] items-center justify-between px-5 pb-2 pt-6 sm:px-8">
        <Link href="/" aria-label="Asupin, ke halaman utama" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <LogoLockup height={36} />
        </Link>
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-700 hover:bg-ink-100/70 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Beranda
        </Link>
      </header>

      <main className="mx-auto w-full max-w-[760px] px-5 pb-20 pt-8 sm:px-8">
        <h1 className="text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink-950 sm:text-[44px]">
          {title}
        </h1>
        <p className="mt-3 text-sm text-ink-500">Terakhir diperbarui {updated}</p>
        <p className="mt-6 text-base leading-relaxed text-ink-700">{intro}</p>

        <div className="mt-10 divide-y divide-ink-200/70 border-y border-ink-200/70">
          {sections.map((s, i) => (
            <section key={s.title} aria-labelledby={`legal-${i}`} className="py-7">
              <h2 id={`legal-${i}`} className="text-xl font-semibold tracking-[-0.02em] text-ink-950">
                {s.title}
              </h2>
              <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-ink-700 [&_a]:font-medium [&_a]:text-brand [&_a]:underline-offset-4 hover:[&_a]:underline [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                {s.body}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-8 text-sm text-ink-600">
          Pertanyaan? Tulis ke{" "}
          <a className="font-medium text-brand hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          . Baca juga{" "}
          <Link className="font-medium text-brand hover:underline" href={other.href}>
            {other.label}
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
