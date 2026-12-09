/**
 * Piring nasi di atas daun pisang: nasi, tempe goreng, telur ceplok, sayur, dan satu sendok
 * sambal sebagai satu-satunya warna jenuh. Garis tinta, isian warna lembut, tanpa gradien.
 */
export function Piring({ className = "" }: { className?: string }) {
  const line = {
    stroke: "var(--color-ink-900)",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  return (
    <svg viewBox="0 0 200 160" className={className} aria-hidden="true" focusable="false">
      {/* Daun pisang alas */}
      <path
        d="M14 118 C40 70 120 38 188 46 C166 92 92 132 14 118 Z"
        fill="var(--brand-soft)"
        {...line}
      />
      <path d="M22 114 C70 96 130 70 180 50" fill="none" {...line} strokeWidth={1.25} />
      <path d="M58 101 L50 118 M92 88 L88 110 M126 74 L128 96 M158 60 L162 78" fill="none" {...line} strokeWidth={1.25} />

      {/* Piring */}
      <ellipse cx="100" cy="96" rx="66" ry="38" fill="var(--surface)" {...line} />
      <ellipse cx="100" cy="94" rx="50" ry="27" fill="var(--paper)" {...line} strokeWidth={1.25} />

      {/* Sayur (daun singkong) */}
      <path d="M118 104 C122 92 138 88 146 94 C142 104 128 110 118 104 Z" fill="var(--brand-soft)" {...line} />
      <path d="M121 102 L140 94" fill="none" {...line} strokeWidth={1.25} />

      {/* Tempe goreng */}
      <path d="M126 76 L150 82 L144 96 L120 90 Z" fill="var(--tempe-soft)" {...line} />
      <circle cx="131" cy="83" r="1.4" fill="var(--color-ink-900)" />
      <circle cx="139" cy="88" r="1.4" fill="var(--color-ink-900)" />
      <circle cx="137" cy="81" r="1.4" fill="var(--color-ink-900)" />

      {/* Nasi, dibentuk seperti tumpeng kecil */}
      <path
        d="M62 104 C60 86 70 66 88 62 C104 60 114 74 116 90 C117 100 108 108 90 109 C76 110 64 109 62 104 Z"
        fill="var(--surface)"
        {...line}
      />
      <path d="M78 78 l3 -2 M92 72 l3 1 M98 86 l2 2 M80 94 l3 -1 M104 98 l2 -2" fill="none" {...line} strokeWidth={1.25} />

      {/* Telur ceplok */}
      <path
        d="M62 108 C56 102 64 94 72 98 C80 94 92 100 86 108 C84 116 66 118 62 108 Z"
        fill="var(--surface)"
        {...line}
      />
      <circle cx="73" cy="106" r="5.5" fill="var(--kunyit-soft)" {...line} />

      {/* Sambal: satu aksen jenuh */}
      <path d="M96 112 C96 106 108 104 110 110 C112 116 98 118 96 112 Z" fill="var(--sambal)" {...line} />

      {/* Uap */}
      <path d="M80 50 C76 44 84 40 80 32 M92 46 C88 40 96 36 92 28 M104 50 C100 44 108 40 104 32" fill="none" {...line} />
    </svg>
  );
}
