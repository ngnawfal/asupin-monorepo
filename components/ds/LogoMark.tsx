/**
 * The Asupin mark: cute food-bowl mascot ("Mangkok Asupin") with arms, legs, and friendly face
 * on a transparent background — matching the Asupin AI avatar.
 * One mark everywhere (app shell, auth pages, favicon, and PWA icon).
 */
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Soft ground shadow */}
      <ellipse cx="256" cy="466" rx="110" ry="20" fill="#0f2a1d" fillOpacity="0.12" />

      {/* Steam wisps */}
      <path
        d="M200 132 C190 106, 208 90, 198 66"
        stroke="#1b7a56"
        strokeOpacity="0.55"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M284 124 C274 98, 292 82, 282 58"
        stroke="#2a9d92"
        strokeOpacity="0.55"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />

      {/* Legs & feet */}
      <g>
        <path
          d="M204 388 L194 440"
          stroke="#0f2a1d"
          strokeWidth="22"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="182" cy="448" rx="28" ry="16" fill="#1b7a56" />

        <path
          d="M308 388 L318 440"
          stroke="#0f2a1d"
          strokeWidth="22"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="330" cy="448" rx="28" ry="16" fill="#1b7a56" />
      </g>

      {/* Left arm & hand */}
      <g>
        <path
          d="M114 270 C72 288, 68 326, 88 342"
          stroke="#0f2a1d"
          strokeWidth="20"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="90" cy="344" r="18" fill="#d4f36a" stroke="#0f2a1d" strokeWidth="10" />
      </g>

      {/* Right arm & waving hand */}
      <g>
        <path
          d="M398 270 C440 248, 450 212, 434 188"
          stroke="#0f2a1d"
          strokeWidth="20"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="432" cy="186" r="18" fill="#d4f36a" stroke="#0f2a1d" strokeWidth="10" />
      </g>

      {/* Food mound inside bowl */}
      <path
        d="M128 220 C138 156, 202 140, 256 144 C310 140, 374 156, 384 220 Z"
        fill="#ffffff"
        stroke="#0f2a1d"
        strokeWidth="12"
        strokeLinejoin="round"
      />
      {/* Broccoli / green garnish */}
      <circle cx="194" cy="184" r="26" fill="#1b7a56" />
      <circle cx="222" cy="172" r="22" fill="#2a9d92" />
      {/* Warm egg / lime garnish */}
      <circle cx="312" cy="184" r="24" fill="#d4f36a" stroke="#1b7a56" strokeWidth="7" />
      <circle cx="312" cy="184" r="10" fill="#ef7656" />

      {/* Bowl body */}
      <path
        d="M108 220 L404 220 C404 334, 342 396, 256 396 C170 396, 108 334, 108 220 Z"
        fill="#ffffff"
        stroke="#0f2a1d"
        strokeWidth="14"
        strokeLinejoin="round"
      />

      {/* Green bowl rim */}
      <rect
        x="96"
        y="208"
        width="320"
        height="34"
        rx="17"
        fill="#1b7a56"
        stroke="#0f2a1d"
        strokeWidth="12"
      />

      {/* Bowl base ring */}
      <path
        d="M200 394 L312 394"
        stroke="#1b7a56"
        strokeWidth="16"
        strokeLinecap="round"
      />

      {/* Face on bowl */}
      <g>
        {/* Eyes */}
        <circle cx="210" cy="294" r="15" fill="#0f2a1d" />
        <circle cx="205" cy="288" r="5" fill="#ffffff" />

        <circle cx="302" cy="294" r="15" fill="#0f2a1d" />
        <circle cx="297" cy="288" r="5" fill="#ffffff" />

        {/* Rosy cheeks */}
        <ellipse cx="174" cy="316" rx="16" ry="9" fill="#ef7656" fillOpacity="0.45" />
        <ellipse cx="338" cy="316" rx="16" ry="9" fill="#ef7656" fillOpacity="0.45" />

        {/* Happy smile */}
        <path
          d="M232 318 C244 336, 268 336, 280 318"
          stroke="#0f2a1d"
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </svg>
  );
}
