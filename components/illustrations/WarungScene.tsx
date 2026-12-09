/**
 * Warung scene: a striped awning, a counter with nasi on a piring blirik over a banana leaf,
 * a glass of teh hangat and a hanging price tag. Ink strokes, soft fills; the leaf is the one
 * saturated accent.
 */
export function WarungScene({ className = "" }: { className?: string }) {
  const stripes = Array.from({ length: 8 }, (_, i) => 20 + i * 40);
  const planks = [76, 128, 180, 232, 284];

  return (
    <svg
      viewBox="0 0 360 260"
      className={`text-ink-900 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Awning */}
      {stripes.map((x, i) => (
        <path
          key={x}
          d={`M${x} 8h40v18a20 10 0 0 1-40 0z`}
          fill={i % 2 ? "var(--kunyit-soft)" : "var(--surface)"}
        />
      ))}

      {/* Price tag on a string */}
      <path d="M300 37v13" />
      <g transform="rotate(-8 300 72)">
        <path d="M284 60l16-12 16 12v36h-32z" fill="var(--surface)" />
        <circle cx="300" cy="58" r="2.5" />
        <g
          fill="currentColor"
          stroke="none"
          fontFamily="var(--font-geist-mono), monospace"
          fontSize="9"
          textAnchor="middle"
        >
          <text x="300" y="76">Rp</text>
          <text x="300" y="89">12rb</text>
        </g>
      </g>

      {/* Steam over the tea */}
      <g className="stroke-ink-400 motion-safe:animate-pulse" strokeWidth={1.5}>
        <path d="M272 110c-6-7 6-11 0-18s6-11 0-18" />
        <path d="M281 104c-6-7 6-11 0-18s6-11 0-18" />
        <path d="M290 110c-6-7 6-11 0-18s6-11 0-18" />
      </g>

      {/* Glass of teh */}
      <path d="M263.6 134h34.8l-3.4 54h-28z" fill="var(--tempe-soft)" stroke="none" />
      <path d="M262 120h38l-5 68h-28z" />
      <path d="M263.6 134h34.8" strokeWidth={1.25} />
      <path d="M270 146v30" className="stroke-ink-300" strokeWidth={1.5} />

      {/* Banana leaf */}
      <path d="M44 184C90 158 204 154 254 178c-50 20-152 22-210 6z" fill="var(--brand)" />
      <g stroke="var(--paper)" strokeWidth={1.25}>
        <path d="M54 183c66-9 134-11 194-5" />
        <path d="M92 178l-8-9M128 175l-7-11M200 173l6-11M228 175l8-8" opacity={0.7} />
      </g>

      {/* Piring blirik: blue-ish enamel rim, white well */}
      <ellipse cx="150" cy="176" rx="72" ry="19" fill="var(--telang-soft)" />
      <ellipse cx="150" cy="176" rx="56" ry="13" fill="var(--surface)" strokeWidth={1.25} />

      {/* Tempe slices */}
      <g fill="var(--tempe-soft)">
        <rect x="96" y="166" width="22" height="11" rx="2.5" transform="rotate(-14 107 171)" />
        <rect x="104" y="173" width="22" height="11" rx="2.5" transform="rotate(-4 115 178)" />
      </g>

      {/* Nasi */}
      <path
        d="M118 177c-2-26 38-34 50-8 2 6-6 11-24 11-14 0-25-0.5-26-3z"
        fill="var(--surface)"
      />
      <path d="M132 160l3 1M146 156l2 2M140 168l3 0M156 165l2 2" strokeWidth={1.25} />

      {/* Telur ceplok */}
      <path
        d="M166 176c-6-8 4-16 14-14 10-6 22 2 18 10 4 6-6 11-16 9-8 2-14 0-16-5z"
        fill="var(--surface)"
      />
      <circle cx="182" cy="171" r="5.5" fill="var(--kunyit-soft)" />

      {/* Sambal and timun */}
      <path d="M152 186c0-6 12-7 14-1 1 3-3 4-7 4s-7 0-7-3z" fill="var(--sambal-soft)" />
      <circle cx="196" cy="183" r="5" fill="var(--brand-soft)" strokeWidth={1.25} />
      <circle cx="187" cy="186" r="4.5" fill="var(--brand-soft)" strokeWidth={1.25} />

      {/* Counter */}
      <rect x="12" y="190" width="336" height="12" rx="3" fill="var(--tempe-soft)" />
      <rect x="24" y="202" width="312" height="50" fill="var(--paper)" />
      <g strokeWidth={1.25} opacity={0.45}>
        {planks.map((x) => (
          <path key={x} d={`M${x} 206v42`} />
        ))}
      </g>
    </svg>
  );
}
