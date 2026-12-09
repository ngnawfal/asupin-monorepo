import type { ReactNode } from "react";
import { CalendarClock, ShieldCheck, Wind, type LucideIcon } from "lucide-react";
import { WarungScene } from "@/components/illustrations/WarungScene";

const VALUE_PROPS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ShieldCheck,
    title: "Medical Guard",
    text: "Alergimu selalu disaring, menu yang rawan untuk maag, diabetes atau hipertensi diberi tanda.",
  },
  {
    icon: CalendarClock,
    title: "Mode Tanggal Tua",
    text: "Rencana makan 1–14 hari dari warung sekitar dan masakan kos, pas dengan sisa uangmu.",
  },
  {
    icon: Wind,
    title: "Asisten & Mode Tenang",
    text: "Tanya menu pakai bahasa santai, lalu ambil napas sebentar saat kuliah lagi berat.",
  },
];

/** Shared shell for login, register and onboarding: paper story column + surface form column. */
export function AuthLayout({
  children,
  title,
  subtitle,
  aside,
}: {
  children: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Replaces the value-prop rows in the left column (desktop only). */
  aside?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-surface lg:flex-row">
      <aside className="hidden border-r border-ink-100 bg-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-5/12 lg:flex-col lg:overflow-y-auto">
        <div className="flex flex-1 flex-col px-10 py-10 xl:px-14">
          <Logo />
          <p className="mt-10 max-w-md text-[34px] font-medium leading-[1.1] tracking-[-0.03em] text-ink-950 xl:text-[40px]">
            Uang segini, di sini, <span className="text-ink-500">enaknya makan apa?</span>
          </p>
          <WarungScene className="mt-6 w-full max-w-[300px]" />
          <div className="mt-auto pt-8">
            {aside ?? (
              <ul className="border-b border-ink-100">
                {VALUE_PROPS.map(({ icon: Icon, title: t, text }) => (
                  <li key={t} className="flex gap-3 border-t border-ink-100 py-3.5">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-700" strokeWidth={1.75} aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium text-ink-950">{t}</p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        <header className="flex items-end justify-between gap-4 border-b border-ink-100 bg-paper px-5 pt-5 sm:px-8 lg:hidden">
          <div className="pb-5">
            <Logo />
          </div>
          <WarungScene className="-mb-px h-24 w-auto shrink-0 sm:h-28" />
        </header>

        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-10 sm:py-12">
          <div className="w-full max-w-md anim-rise">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-ink-950 sm:text-[28px]">{title}</h1>
            {subtitle && <p className="mt-1.5 text-[15px] leading-relaxed text-ink-500">{subtitle}</p>}
            <div className="mt-7">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}

function Logo() {
  return (
    <div className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 512 512" className="h-9 w-9" aria-hidden="true">
        <rect width="512" height="512" rx="112" fill="var(--brand)" />
        <g fill="var(--surface)">
          <path d="M126 270h260a130 130 0 0 1-260 0z" />
          <rect x="112" y="256" width="288" height="26" rx="13" />
          <rect x="206" y="396" width="100" height="22" rx="11" />
          <path d="M256 238C190 210 196 140 256 108c60 32 66 102 0 130z" />
        </g>
        <path d="M256 228V142" stroke="var(--brand)" strokeWidth="9" strokeLinecap="round" fill="none" />
      </svg>
      <div className="leading-none">
        <p className="text-lg font-medium tracking-[-0.02em] text-ink-950">Asupin</p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-500">Sehat &amp; hemat</p>
      </div>
    </div>
  );
}

/** Segmented progress bar with mono labels (no numbered circles). */
export function ProgressSteps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      aria-label={`Langkah ${current + 1} dari ${steps.length}`}
    >
      {steps.map((s, i) => (
        <li key={s} aria-current={i === current ? "step" : undefined}>
          <span
            className={`block h-1 rounded-full transition-colors duration-300 ${
              i < current ? "bg-brand/50" : i === current ? "bg-brand" : "bg-ink-100"
            }`}
          />
          <span
            className={`mt-2 block font-mono text-[11px] uppercase leading-snug tracking-[0.12em] ${
              i === current ? "text-ink-950" : "text-ink-500"
            }`}
          >
            {s}
          </span>
        </li>
      ))}
    </ol>
  );
}

export const authInputClass =
  "w-full rounded-xl border border-ink-200 bg-surface px-3.5 py-2.5 text-sm text-ink-950 placeholder:text-ink-400 transition-colors hover:border-ink-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 aria-[invalid=true]:border-red-400";

/** Label + control + helper/error, shared by every auth form. */
export function AuthField({
  id,
  label,
  error,
  hint,
  children,
  className = "",
}: {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink-800">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[13px] text-ink-500">{hint}</p>
      )}
    </div>
  );
}

/** Form-level error banner. */
export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {message}
    </div>
  );
}
