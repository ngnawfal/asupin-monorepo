import type { ReactNode } from "react";

/**
 * "Nota warung": a paper receipt with a torn bottom edge and mono lines. The budget lives here,
 * because that is where an Indonesian student meets a price.
 */
export function Receipt({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`receipt-edge bg-white px-5 pt-4 shadow-[0_1px_0_rgba(24,23,19,0.06)] ${className}`}>
      <p className="text-center font-mono text-[11px] uppercase tracking-[0.18em] text-ink-500">
        {title}
      </p>
      <div className="my-3 border-t border-dashed border-ink-200" />
      <div className="space-y-1.5 font-mono text-[13px] text-ink-800">{children}</div>
    </div>
  );
}

/** One receipt line: label, dotted leader, value. */
export function ReceiptLine({
  label,
  value,
  strong = false,
}: {
  label: ReactNode;
  value: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className={`flex items-baseline gap-2 ${strong ? "text-ink-950" : ""}`}>
      <span className="shrink-0">{label}</span>
      <span className="min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-ink-300" aria-hidden="true" />
      <span className={`num shrink-0 ${strong ? "text-base font-medium" : ""}`}>{value}</span>
    </div>
  );
}

export function ReceiptRule() {
  return <div className="my-2 border-t border-dashed border-ink-200" />;
}
