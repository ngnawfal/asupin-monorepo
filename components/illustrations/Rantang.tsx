/**
 * Rantang: a stacked three-tier Indonesian tiffin carrier.
 * Line-led drawing, soft fills, kunyit as the single saturated accent (middle tier).
 */
export function Rantang({ className }: { className?: string }) {
  const ink = "var(--color-ink-900)";
  return (
    <svg
      viewBox="0 0 96 104"
      className={className}
      fill="none"
      stroke={ink}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* ground */}
      <path d="M10 99.5H86" stroke="var(--color-ink-200)" />

      {/* frame: side rods + handle */}
      <path d="M17 96V20Q17 9 28 9H68Q79 9 79 20V96" />
      <rect x="36" y="4" width="24" height="9" rx="4.5" fill="var(--tempe-soft)" />
      <path d="M41 8.5H55" strokeWidth={1.25} />

      {/* lid */}
      <path d="M23 30Q48 20 73 30Z" fill="var(--paper)" />
      <path d="M44 23.5Q48 20.5 52 23.5" />

      {/* top tier: nasi */}
      <rect x="22" y="30" width="52" height="20" rx="3" fill="var(--brand-soft)" />
      <path d="M22 35H74" />
      <path d="M41 44.5Q46 38 54 39.5Q50 46 41 44.5Z" fill="var(--surface)" />
      <path d="M43 43.5L50 41" strokeWidth={1.25} />

      {/* middle tier: the accent */}
      <rect x="22" y="52" width="52" height="20" rx="3" fill="var(--kunyit)" />
      <path d="M22 57H74" />
      <g fill="var(--surface)" strokeWidth={1.25}>
        <circle cx="48" cy="61.5" r="2.2" />
        <circle cx="48" cy="67.5" r="2.2" />
        <circle cx="45" cy="64.5" r="2.2" />
        <circle cx="51" cy="64.5" r="2.2" />
      </g>
      <circle cx="48" cy="64.5" r="1.1" fill={ink} stroke="none" />

      {/* bottom tier: lauk */}
      <rect x="22" y="74" width="52" height="20" rx="3" fill="var(--tempe-soft)" />
      <path d="M22 79H74" />
      <g fill={ink} stroke="none">
        <circle cx="36" cy="87" r="1" />
        <circle cx="44" cy="87" r="1" />
        <circle cx="52" cy="87" r="1" />
        <circle cx="60" cy="87" r="1" />
      </g>

      {/* foot */}
      <path d="M26 94V97H70V94" fill="var(--paper)" />

      {/* clips holding each tier to the frame */}
      <g strokeWidth={1.5}>
        <path d="M17 40H22M74 40H79" />
        <path d="M17 62H22M74 62H79" />
        <path d="M17 84H22M74 84H79" />
      </g>
      <g fill="var(--surface)" strokeWidth={1.25}>
        <circle cx="17" cy="40" r="1.8" />
        <circle cx="79" cy="40" r="1.8" />
        <circle cx="17" cy="62" r="1.8" />
        <circle cx="79" cy="62" r="1.8" />
        <circle cx="17" cy="84" r="1.8" />
        <circle cx="79" cy="84" r="1.8" />
      </g>
    </svg>
  );
}
