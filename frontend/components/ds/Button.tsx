import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "brand" | "lime" | "secondary" | "ghost" | "glass" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const VARIANT: Record<ButtonVariant, string> = {
  // forest ink pill: the default primary action, like the dark pills in the references
  primary: "bg-forest text-white hover:bg-forest-2 shadow-[0_8px_20px_-10px_rgba(15,42,29,0.6)]",
  brand: "bg-brand text-white hover:bg-brand-deep shadow-[0_8px_20px_-10px_rgba(27,122,86,0.6)]",
  lime: "bg-lime text-forest hover:brightness-95",
  secondary: "bg-surface text-ink-900 ring-1 ring-ink-200 hover:bg-ink-50",
  ghost: "text-ink-700 hover:bg-ink-100/70",
  // secondary action on forest surfaces
  glass: "bg-white/10 text-white ring-1 ring-white/25 backdrop-blur hover:bg-white/15",
  danger: "bg-coral-deep text-white hover:brightness-95",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[13px] gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra = "") {
  return `press inline-flex items-center justify-center rounded-full font-semibold transition-[background-color,filter,box-shadow] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${VARIANT[variant]} ${SIZE[size]} ${FOCUS} ${extra}`;
}

/** Pill button. Use exactly one `primary` (or `brand`) per screen region. */
export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: { variant?: ButtonVariant; size?: ButtonSize; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}

/** Pill link with button styling. */
export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

/** Round 40 px icon button (top bar actions, card "more"/"open" actions). Always pass a label. */
export function IconButton({
  label,
  children,
  className = "",
  active = false,
  ...rest
}: { label: string; children: ReactNode; active?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
        active ? "bg-forest text-white" : "bg-surface text-ink-700 ring-1 ring-ink-100 hover:bg-ink-50"
      } ${FOCUS} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
