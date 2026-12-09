import type { HTMLAttributes, ReactNode } from "react";

type CardTone = "white" | "forest" | "glass";

const TONE_CLASS: Record<CardTone, string> = {
  white: "bg-surface card-raise",
  forest: "surface-forest shadow-float",
  glass: "glass-light shadow-card",
};

/** The one card: 24 px radius, soft raised shadow. `forest` for the single hero per screen. */
export function Card({
  children,
  className = "",
  tight = false,
  tone = "white",
  as: Tag = "section",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  tight?: boolean;
  tone?: CardTone;
  as?: "section" | "div" | "article";
} & HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      className={`rounded-3xl ${TONE_CLASS[tone]} ${tight ? "p-4" : "p-5 sm:p-6"} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Card heading: title, optional subtitle, and a right-side action (usually an IconButton). */
export function CardHeader({
  title,
  eyebrow,
  description,
  action,
  onDark = false,
}: {
  title: ReactNode;
  eyebrow?: string;
  description?: ReactNode;
  action?: ReactNode;
  onDark?: boolean;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <Eyebrow className={`mb-1 ${onDark ? "text-white/60" : ""}`}>{eyebrow}</Eyebrow>}
        <h2
          className={`text-[17px] font-semibold tracking-[-0.01em] ${onDark ? "text-white" : "text-ink-950"}`}
        >
          {title}
        </h2>
        {description && (
          <p className={`mt-0.5 text-[13px] leading-relaxed ${onDark ? "text-white/70" : "text-ink-500"}`}>
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Small caps label (eyebrows, table heads, fact labels). */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500 ${className}`}>
      {children}
    </p>
  );
}
