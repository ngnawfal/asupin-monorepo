import type { ReactNode } from "react";

/** The one card: warm surface, hairline, 16px radius. `tight` for dense lists. */
export function Card({
  children,
  className = "",
  tight = false,
  as: Tag = "section",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  tight?: boolean;
  as?: "section" | "div" | "article";
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      className={`rounded-2xl border border-ink-100 bg-surface ${tight ? "p-4" : "p-5 sm:p-6"} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Card heading: item-title size, optional mono eyebrow and a right-side action. */
export function CardHeader({
  title,
  eyebrow,
  description,
  action,
}: {
  title: ReactNode;
  eyebrow?: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <Eyebrow className="mb-1">{eyebrow}</Eyebrow>}
        <h2 className="text-base font-medium tracking-[-0.01em] text-ink-950">{title}</h2>
        {description && <p className="mt-1 text-[13px] leading-relaxed text-ink-500">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Small mono caps label (eyebrows, table heads, fact labels). */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500 ${className}`}>
      {children}
    </p>
  );
}
