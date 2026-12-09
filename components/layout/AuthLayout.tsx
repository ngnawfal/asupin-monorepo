import type { ReactNode } from "react";
import { LogoMark } from "@/components/ds/LogoMark";
import { CalendarClock, Check, CircleAlert, ShieldCheck, Wind, type LucideIcon } from "lucide-react";
import { AppPreview } from "@/components/illustrations/AppPreview";
import { FitBox } from "@/components/illustrations/FitBox";

const VALUE_PROPS: { icon: LucideIcon; label: string }[] = [
  { icon: ShieldCheck, label: "Medical Guard" },
  { icon: CalendarClock, label: "Mode Tanggal Tua" },
  { icon: Wind, label: "Mode Tenang" },
];

/** Coral deepened enough to pass 4.5:1 on white and on coral-soft. */
export const CORAL_TEXT = "text-[color-mix(in_oklab,var(--coral),black_38%)]";

/**
 * Shared shell for login, register and onboarding. Desktop: a forest story panel with a floating
 * app preview on the left, the form card on a canvas panel on the right. Mobile: a compact forest
 * header strip with the form card overlapping it.
 */
export function AuthLayout({
  children,
  title,
  subtitle,
}: {
  children: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col bg-canvas lg:flex-row lg:gap-3 lg:bg-transparent lg:p-3">
      {/* Desktop story panel */}
      <aside className="surface-forest relative hidden overflow-hidden rounded-[32px] shadow-float lg:sticky lg:top-3 lg:flex lg:h-[calc(100dvh-24px)] lg:w-[55%] lg:flex-col">
        <div className="flex flex-1 flex-col px-10 pb-8 pt-9 xl:px-14 xl:pt-12">
          <Logo onDark />
          <p className="mt-10 max-w-[560px] text-[44px] font-light leading-[1.06] tracking-[-0.035em] text-white xl:text-[56px] [@media(max-height:760px)]:mt-6 [@media(max-height:760px)]:text-[38px]">
            Makan aman, hemat,{" "}
            <span className="block text-lime">dan tenang.</span>
          </p>
          <p className="mt-4 max-w-[440px] text-[15px] leading-relaxed text-white/70">
            Asupin memilihkan menu dekat kampus yang pas dengan budget, kalori, dan kondisi kesehatanmu.
          </p>

          <div className="relative my-6 min-h-0 flex-1">
            <FitBox width={500} height={380} maxScale={1.12}>
              <AppPreview />
            </FitBox>
          </div>

          <ul className="flex flex-wrap gap-2 [@media(max-height:700px)]:hidden">
            {VALUE_PROPS.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="glass inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium text-white"
              >
                <Icon className="h-4 w-4 text-lime" strokeWidth={1.75} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Mobile header strip */}
      <header className="surface-forest rounded-b-[32px] px-5 pb-16 pt-6 sm:px-8 lg:hidden">
        <Logo onDark />
        <p className="mt-6 max-w-[320px] text-[28px] font-light leading-[1.1] tracking-[-0.03em] text-white sm:max-w-none sm:text-[32px]">
          Makan aman, hemat,{" "}
            <span className="block text-lime">dan tenang.</span>
        </p>
      </header>

      {/* Form column */}
      <main className="flex flex-1 flex-col lg:rounded-[32px] lg:bg-canvas">
        <div className="-mt-10 flex flex-1 items-start justify-center px-4 pb-10 sm:px-8 lg:mt-0 lg:items-center lg:py-12">
          <div className="anim-rise card-raise w-full max-w-[420px] rounded-3xl bg-surface p-6 sm:p-8">
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink-950 sm:text-[28px]">
              {title}
            </h1>
            {subtitle && <p className="mt-2 text-sm leading-relaxed text-ink-600">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}

function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <LogoMark size={40} className={onDark ? "ring-1 ring-white/15" : ""} />
      <div className="leading-none">
        <p className={`text-lg font-semibold tracking-[-0.02em] ${onDark ? "text-white" : "text-ink-950"}`}>Asupin</p>
        <p className={`mt-1 text-[11px] font-medium ${onDark ? "text-white/60" : "text-ink-500"}`}>Sehat &amp; hemat</p>
      </div>
    </div>
  );
}

/** Pill segments with labels: done = brand with a check, current = half-filled, upcoming = track. */
export function ProgressSteps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div>
      <p className="mb-2.5 text-[12px] font-medium text-ink-600">
        Langkah <span className="num text-ink-950">{current + 1}</span> dari <span className="num">{steps.length}</span>
      </p>
      <ol
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
        aria-label={`Langkah ${current + 1} dari ${steps.length}`}
      >
        {steps.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={s} aria-current={active ? "step" : undefined}>
              <span className="block h-1.5 overflow-hidden rounded-full bg-ink-100">
                <span
                  className={`block h-full rounded-full transition-[width,background-color] duration-500 ${
                    done ? "w-full bg-brand" : active ? "w-1/2 bg-forest" : "w-0"
                  }`}
                />
              </span>
              <span
                className={`mt-2 flex items-start gap-1 text-[12px] leading-snug ${
                  active ? "font-semibold text-ink-950" : done ? "font-medium text-brand" : "text-ink-500"
                }`}
              >
                {done && <Check className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />}
                {s}
                {done && <span className="sr-only"> (selesai)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export const authInputClass =
  "h-12 w-full rounded-2xl bg-ink-50 px-4 text-base text-ink-950 ring-1 ring-transparent transition-[background-color,box-shadow] placeholder:text-ink-500 hover:bg-ink-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand sm:text-[15px] aria-[invalid=true]:bg-coral-soft/50 aria-[invalid=true]:ring-coral";

/** Inline validation message (coral icon + deep coral text). */
export function AuthFieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className={`mt-2 flex items-start gap-1.5 text-[13px] font-medium ${CORAL_TEXT}`}>
      <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0 text-coral" strokeWidth={2} aria-hidden="true" />
      {children}
    </p>
  );
}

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
      <label htmlFor={id} className="mb-2 block text-[13px] font-medium text-ink-800">
        {label}
      </label>
      {children}
      {error ? (
        <AuthFieldError id={`${id}-error`}>{error}</AuthFieldError>
      ) : (
        hint && <p className="mt-2 text-[13px] text-ink-500">{hint}</p>
      )}
    </div>
  );
}

/** Form-level error banner. */
export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="anim-rise mb-5 flex items-start gap-3 rounded-2xl bg-coral-soft px-4 py-3 text-sm leading-relaxed text-ink-900"
    >
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-coral" strokeWidth={2} aria-hidden="true" />
      {message}
    </div>
  );
}
