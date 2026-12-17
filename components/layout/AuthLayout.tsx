import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/ds/LogoMark";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CircleAlert,
  Loader2,
  ShieldCheck,
  UserRound,
  Wind,
  type LucideIcon,
} from "lucide-react";
import loginPhoto from "@/public/images/login-salad.webp";
import registerPhoto from "@/public/images/nasi-lauk.webp";
import onboardingPhoto from "@/public/images/jogging.webp";

const VALUE_PROPS: { icon: LucideIcon; label: string; desc: string }[] = [
  { icon: ShieldCheck, label: "Medical Guard", desc: "Menu dicek sesuai kondisimu" },
  { icon: CalendarClock, label: "Tanggal Tua", desc: "Rencana makan sesuai sisa uang" },
  { icon: Wind, label: "Mode Tenang", desc: "Check-in mood & latihan napas" },
];

const PHOTOS: Record<"login" | "register" | "onboarding", { src: StaticImageData; alt: string; position: string; sizes: string }> = {
  login: {
    src: loginPhoto,
    alt: "Perempuan makan salad sayur di samping laptop",
    position: "object-[30%_50%]",
    // Landscape photo in a tall panel: cover crops the sides, so ask for more width than the panel.
    sizes: "100vw",
  },
  register: {
    src: registerPhoto,
    alt: "Sepiring nasi, ayam goreng, tempe, sambal, dan sayur sop",
    position: "object-center",
    sizes: "50vw",
  },
  onboarding: {
    src: onboardingPhoto,
    alt: "Laki-laki jogging pagi di jalan kota",
    position: "object-[60%_50%]",
    sizes: "100vw",
  },
};

/** Coral deepened enough to pass 4.5:1 on white and on coral-soft. */
export const CORAL_TEXT = "text-[color-mix(in_oklab,var(--coral),black_38%)]";

/**
 * Shared shell for login, register and onboarding.
 *
 * Desktop (lg+): two equal panels inside the page frame. Left: a lifestyle photo under a dark
 * forest overlay, with the logo, headline and three value props on top. Right: a white panel with the form sitting directly
 * on it (no nested card), vertically centred, scrolling on its own when taller than the screen.
 *
 * Mobile/tablet: a short forest brand band on top and the form on a white sheet that overlaps it,
 * full width, so inputs and buttons get the whole screen width.
 *
 * `narrow` (login/register) keeps the form at a comfortable reading width; onboarding uses the
 * default, slightly wider column for its option grids. `footer` sits under the form, separated by
 * a hairline (e.g. "Belum punya akun? Daftar"). `compact` is accepted for older callers and ignored:
 * every auth screen now shares one spacing scale.
 */
export function AuthLayout({
  children,
  title,
  footer,
  narrow = false,
  photo = "login",
}: {
  children: ReactNode;
  title: ReactNode;
  footer?: ReactNode;
  narrow?: boolean;
  compact?: boolean;
  /** Which photo the desktop brand panel shows. */
  photo?: keyof typeof PHOTOS;
}) {
  const shot = PHOTOS[photo];
  const column = narrow ? "max-w-[400px]" : "max-w-[540px]";

  return (
    <div className="flex min-h-dvh w-full flex-col bg-forest lg:grid lg:h-dvh lg:grid-cols-2 lg:gap-3 lg:overflow-hidden lg:bg-transparent lg:p-3">
      {/* ---- Desktop brand panel ---------------------------------------------------------- */}
      <aside className="relative hidden min-h-0 overflow-hidden rounded-[28px] bg-forest shadow-float lg:flex lg:flex-col">
        <Image
          src={shot.src}
          alt={shot.alt}
          fill
          priority
          placeholder="blur"
          sizes={shot.sizes}
          className={`object-cover ${shot.position}`}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--forest),transparent_45%)_0%,color-mix(in_oklab,var(--forest),transparent_80%)_30%,color-mix(in_oklab,var(--forest),transparent_25%)_62%,var(--forest)_100%)]"
        />
        <div className="relative flex min-h-0 flex-1 flex-col px-10 pb-8 pt-9 xl:px-12 xl:pt-10">
          <Link
            href="/"
            aria-label="Asupin, ke halaman utama"
            className="self-start rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
          >
            <Logo />
          </Link>

          <div className="mt-auto">
            <p className="max-w-[520px] text-[40px] font-light leading-[1.06] tracking-[-0.035em] text-white xl:text-[48px] [@media(max-height:780px)]:text-[34px]">
              Makan aman, hemat,
              <span className="block text-lime">dan tenang.</span>
            </p>

            <ul className="mt-8 grid grid-cols-3 gap-3 [@media(max-height:680px)]:hidden">
              {VALUE_PROPS.map(({ icon: Icon, label, desc }) => (
                <li key={label} className="glass rounded-2xl p-3.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lime/15">
                    <Icon className="h-4 w-4 text-lime" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <p className="mt-2.5 text-[13px] font-semibold text-white">{label}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-white/70">{desc}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      {/* ---- Form panel ------------------------------------------------------------------- */}
      <main className="flex flex-1 flex-col lg:min-h-0 lg:overflow-y-auto lg:rounded-[28px] lg:bg-surface lg:shadow-float">
        {/* Mobile/tablet brand band (the desktop brand panel is hidden below lg). */}
        <header className="surface-forest px-5 pb-10 pt-[max(20px,env(safe-area-inset-top))] sm:px-8 lg:hidden">
          <div className={`mx-auto w-full ${column}`}>
            <Link
              href="/"
              aria-label="Asupin, ke halaman utama"
              className="inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <Logo />
            </Link>
            <p className="mt-5 hidden text-[26px] font-light leading-tight tracking-[-0.02em] text-white sm:block">
              Makan aman, hemat, <span className="text-lime">dan tenang.</span>
            </p>
          </div>
        </header>

        <div className="-mt-6 flex flex-1 flex-col rounded-t-[28px] bg-surface px-5 pb-[max(28px,env(safe-area-inset-bottom))] pt-8 sm:px-8 lg:mt-0 lg:rounded-none lg:bg-transparent lg:px-10 lg:py-10">
          <div className={`anim-rise mx-auto flex w-full flex-1 flex-col lg:justify-center ${column}`}>
            <div>
              <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink-950 sm:text-[30px]">
                {title}
              </h1>
            </div>

            <div className="mt-6 sm:mt-7">{children}</div>

            {footer && (
              <div className="mt-8 border-t border-ink-100 pt-6 text-center text-sm text-ink-600">{footer}</div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

/** Brand lock-up on the forest surfaces: mascot on a soft white tile so it reads on dark green. */
function Logo() {
  return (
    <div className="inline-flex items-center gap-2.5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/95 shadow-card">
        <LogoMark size={34} />
      </span>
      <div className="leading-none">
        <p className="text-lg font-semibold tracking-[-0.02em] text-white">Asupin</p>
      </div>
    </div>
  );
}

/** Link style for the "switch between login and register" line and other inline auth links. */
export const authLinkClass =
  "rounded-full font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

/** Text divider between the main form and the guest option. */
export function AuthDivider({ children = "atau" }: { children?: ReactNode }) {
  return (
    <div className="my-6 flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-ink-100" />
      <span className="text-[12px] font-medium text-ink-500">{children}</span>
      <span className="h-px flex-1 bg-ink-100" />
    </div>
  );
}

/** Satu urutan untuk seluruh pembuatan akun: daftar, lalu tiga langkah profil di onboarding. */
export const ACCOUNT_STEPS = ["Akun", "Tubuh", "Aktivitas & tujuan", "Kesehatan"];

/** Pill segments with labels: done = brand with a check, current = half-filled, upcoming = track. */
export function ProgressSteps({
  steps,
  current,
  compact = false,
}: {
  steps: string[];
  current: number;
  compact?: boolean;
}) {
  return (
    <div>
      <p className={`${compact ? "mb-1.5" : "mb-2.5"} text-[12px] font-medium text-ink-600`}>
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
                className={`${compact ? "mt-1" : "mt-2"} flex items-start gap-1 text-[12px] leading-snug ${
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
  "h-12 w-full rounded-2xl bg-ink-50 px-4 text-base text-ink-950 ring-1 ring-ink-100 transition-[background-color,box-shadow] placeholder:text-ink-400 hover:bg-ink-100/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand sm:text-[15px] aria-[invalid=true]:bg-coral-soft/50 aria-[invalid=true]:ring-coral";

/** Same as `authInputClass`; kept so older imports keep compiling. */
export const authInputCompactClass = authInputClass;

/** Inline validation message (coral icon + deep coral text). */
export function AuthFieldError({
  id,
  children,
  compact = false,
}: {
  id?: string;
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <p
      id={id}
      className={`${compact ? "mt-1 text-[12px]" : "mt-2 text-[13px]"} flex items-start gap-1.5 font-medium ${CORAL_TEXT}`}
    >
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
  compact = false,
}: {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={`${compact ? "mb-1" : "mb-2"} block text-[13px] font-medium text-ink-800`}>
        {label}
      </label>
      {children}
      {error ? (
        <AuthFieldError id={`${id}-error`} compact={compact}>
          {error}
        </AuthFieldError>
      ) : (
        hint && (
          <p id={`${id}-hint`} className={`${compact ? "mt-1 text-[12px]" : "mt-2 text-[13px]"} text-ink-500`}>
            {hint}
          </p>
        )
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

/** Guest entry as a tappable row with its explanation inside, instead of a button plus loose small print. */
export function GuestOption({
  id,
  busy,
  loading,
  onClick,
}: {
  id: string;
  busy: boolean;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-busy={loading}
      aria-describedby={id}
      className="press group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl bg-surface p-3.5 text-left ring-1 ring-ink-200 transition-colors hover:bg-mint-soft hover:ring-brand/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        ) : (
          <UserRound className="h-5 w-5" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink-950">
          {loading ? "Menyiapkan akun tamu…" : "Coba sebagai tamu"}
        </span>
        <span id={id} className="mt-0.5 block text-[13px] leading-snug text-ink-500">
          Tanpa daftar. Profil contoh (maag/GERD + alergi kacang), dihapus otomatis dalam 24 jam.
        </span>
      </span>
      <ArrowRight
        className="h-4 w-4 shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
        aria-hidden="true"
      />
    </button>
  );
}
