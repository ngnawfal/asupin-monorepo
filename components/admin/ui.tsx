"use client";

import type { ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Search, type LucideIcon } from "lucide-react";
import { buttonClass, type ButtonSize } from "@/components/ds";
import { fmtNum } from "./format";

/** Focus ring for controls on white cards. */
export const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

export const INPUT =
  "h-11 w-full rounded-full bg-ink-50 px-4 text-sm text-ink-950 ring-1 ring-transparent transition-[background-color,box-shadow] placeholder:text-ink-500 hover:ring-ink-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand disabled:cursor-not-allowed disabled:opacity-60";

export const TEXTAREA =
  "block w-full resize-y rounded-2xl bg-ink-50 px-4 py-3 text-sm leading-relaxed text-ink-950 ring-1 ring-transparent transition-[background-color,box-shadow] placeholder:text-ink-500 hover:ring-ink-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand";

export const CHIP =
  "press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

export const CHIP_ON = "bg-forest text-white";
export const CHIP_OFF = "bg-surface text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50";

const DANGER_SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[13px] gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2",
};

/** Destructive pill: coral-soft with dark text keeps contrast above 4.5:1 (white on coral does not). */
export function dangerButtonClass(size: ButtonSize = "md", extra = "") {
  return `press inline-flex items-center justify-center rounded-full bg-coral-soft font-semibold text-ink-950 ring-1 ring-coral/50 transition-[filter] hover:brightness-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${DANGER_SIZE[size]} ${extra}`;
}

/** Page header (title + one-line purpose) and the page body. */
export function AdminPage({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink-950 sm:text-[30px]">
            {title}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-600">{subtitle}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-3xl bg-coral-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:pl-5"
    >
      <p className="text-sm text-ink-900">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={buttonClass("secondary", "sm", "self-start sm:self-auto")}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Coba lagi
        </button>
      )}
    </div>
  );
}

/** One friendly sentence + the single action that fills it. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="hatch flex h-20 w-20 items-center justify-center rounded-full" aria-hidden="true">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-brand shadow-card">
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </span>
      </span>
      <p className="mt-4 text-[15px] font-semibold text-ink-950">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-ink-600">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Pagination({
  page,
  perPage,
  total,
  onPage,
  noun,
}: {
  page: number;
  perPage: number;
  total: number;
  onPage: (page: number) => void;
  noun: string;
}) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(total, page * perPage);
  const btn =
    "press inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 " +
    FOCUS;
  return (
    <nav aria-label={`Halaman ${noun}`} className="flex items-center justify-between gap-3">
      <p className="num text-[13px] text-ink-600">
        {fmtNum(from)}–{fmtNum(to)} dari {fmtNum(total)} {noun}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={btn}
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          title="Halaman sebelumnya"
        >
          <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <span className="num min-w-[64px] text-center text-[13px] font-medium text-ink-800" aria-live="polite">
          {page} / {pages}
        </span>
        <button
          type="button"
          className={btn}
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          aria-label="Halaman berikutnya"
          title="Halaman berikutnya"
        >
          <ChevronRight className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

export function SearchField({
  id,
  label,
  value,
  onChange,
  placeholder,
  className = "",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div role="search" className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
        strokeWidth={1.75}
      />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-full bg-surface pl-10 pr-4 text-sm text-ink-950 ring-1 ring-ink-200 placeholder:text-ink-500 outline-none transition-shadow focus:ring-2 focus:ring-brand"
      />
    </div>
  );
}

export function Field({
  id,
  label,
  hint,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block pl-1 text-[12px] font-medium text-ink-600">
        {label}
      </label>
      {children}
      {hint && <div className="mt-1.5 pl-1 text-[12px] text-ink-500">{hint}</div>}
    </div>
  );
}

export function SelectPill({
  id,
  value,
  onChange,
  disabled,
  children,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={`${INPUT} cursor-pointer appearance-none pr-10`}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
        aria-hidden="true"
      />
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
        checked ? "bg-brand" : "bg-ink-200"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export type PillTone = "brand" | "forest" | "lime" | "teal" | "coral" | "ink" | "outline";

const PILL_TONE: Record<PillTone, string> = {
  brand: "bg-brand-soft text-brand-deep",
  forest: "bg-forest text-white",
  lime: "bg-lime-soft text-forest ring-1 ring-inset ring-lime-deep/40",
  teal: "bg-teal-soft text-ink-900",
  coral: "bg-coral-soft text-ink-950",
  ink: "bg-ink-100 text-ink-700",
  outline: "bg-surface text-ink-700 ring-1 ring-inset ring-ink-200",
};

export function Pill({
  tone = "ink",
  icon: Icon,
  title,
  children,
  className = "",
}: {
  tone?: PillTone;
  icon?: LucideIcon;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex h-6 max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium ${PILL_TONE[tone]} ${className}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Stacked skeleton rows while a list loads. */
export function SkeletonRows({ rows = 6, height = 56 }: { rows?: number; height?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton rounded-2xl" style={{ height }} />
      ))}
    </div>
  );
}

export const TH = "h-10 px-3 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500";
export const TD = "px-3 py-3 align-middle";
