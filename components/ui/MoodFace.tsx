import React from "react";

export type MoodLevel = 1 | 2 | 3 | 4 | 5;

export const MOOD_LABELS: Record<MoodLevel, string> = {
  1: "Sangat buruk",
  2: "Kurang baik",
  3: "Biasa saja",
  4: "Baik",
  5: "Sangat baik",
};

/** Warna per level: hangat untuk mood rendah, hijau untuk mood baik. `ink` untuk garis wajah (kontras ≥ 4.5 di atas `soft`). */
export const MOOD_COLORS: Record<
  MoodLevel,
  { soft: string; strong: string; ink: string }
> = {
  1: { soft: "#fbe3dc", strong: "#e9a595", ink: "#7a2e1d" },
  2: { soft: "#fdeed3", strong: "#efc378", ink: "#6b4309" },
  3: { soft: "#e9eeea", strong: "#b4c3ba", ink: "#33453b" },
  4: { soft: "#dcf0e5", strong: "#86c7a5", ink: "#14573b" },
  5: { soft: "#c9ecda", strong: "#3fa57a", ink: "#0f3d2a" },
};

interface MoodFaceProps {
  level: MoodLevel;
  size?: number;
  selected?: boolean;
  /** Dekoratif (aria-hidden) bila label sudah ada di elemen induk. */
  decorative?: boolean;
}

function Features({ level, ink }: { level: MoodLevel; ink: string }) {
  const common = {
    stroke: ink,
    strokeWidth: 2.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };

  switch (level) {
    case 1:
      return (
        <g {...common}>
          {/* alis sedih, ujung dalam naik */}
          <path d="M12.5 15.5 L20 18" />
          <path d="M35.5 15.5 L28 18" />
          <circle cx="17" cy="23" r="1.6" fill={ink} stroke="none" />
          <circle cx="31" cy="23" r="1.6" fill={ink} stroke="none" />
          <path d="M16 35 Q24 27 32 35" />
          {/* setetes air mata */}
          <path
            d="M33.5 27 Q35.5 30.2 33.5 31.6 Q31.5 30.2 33.5 27 Z"
            fill="#6fb0d6"
            stroke="none"
          />
        </g>
      );
    case 2:
      return (
        <g {...common}>
          <circle cx="17" cy="21" r="1.8" fill={ink} stroke="none" />
          <circle cx="31" cy="21" r="1.8" fill={ink} stroke="none" />
          <path d="M17.5 33.5 Q24 29 30.5 33.5" />
        </g>
      );
    case 3:
      return (
        <g {...common}>
          <circle cx="17" cy="21" r="1.8" fill={ink} stroke="none" />
          <circle cx="31" cy="21" r="1.8" fill={ink} stroke="none" />
          <path d="M17.5 32 L30.5 32" />
        </g>
      );
    case 4:
      return (
        <g {...common}>
          <circle cx="17" cy="21" r="1.8" fill={ink} stroke="none" />
          <circle cx="31" cy="21" r="1.8" fill={ink} stroke="none" />
          <path d="M16.5 29.5 Q24 37 31.5 29.5" />
        </g>
      );
    case 5:
      return (
        <g {...common}>
          {/* mata tertawa */}
          <path d="M12.5 22 Q17 15.5 21.5 22" />
          <path d="M26.5 22 Q31 15.5 35.5 22" />
          {/* mulut terbuka */}
          <path d="M14.5 28.5 Q24 41 33.5 28.5 Z" fill={ink} />
          <path
            d="M18.5 33.2 Q24 37 29.5 33.2 Q24 35.4 18.5 33.2 Z"
            fill="#f6a9a0"
            stroke="none"
          />
          {/* pipi */}
          <circle cx="11" cy="28" r="2.2" fill="#ffffff" fillOpacity="0.55" stroke="none" />
          <circle cx="37" cy="28" r="2.2" fill="#ffffff" fillOpacity="0.55" stroke="none" />
        </g>
      );
  }
}

export function MoodFace({
  level,
  size = 44,
  selected = false,
  decorative = false,
}: MoodFaceProps) {
  const c = MOOD_COLORS[level];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : MOOD_LABELS[level]}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <circle
        cx="24"
        cy="24"
        r={selected ? 22 : 21}
        fill={selected ? c.strong : c.soft}
        stroke={selected ? c.ink : c.strong}
        strokeWidth={selected ? 2.4 : 1.6}
      />
      <Features level={level} ink={c.ink} />
    </svg>
  );
}
