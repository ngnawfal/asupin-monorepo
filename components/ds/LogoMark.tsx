/**
 * The Asupin mark: a bowl with a sprouting leaf, white on a forest rounded square with a lime
 * leaf vein. One mark everywhere (app shell, auth pages, PWA icon uses the same drawing).
 */
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={`shrink-0 rounded-[28%] shadow-[0_8px_20px_-12px_rgba(15,42,29,0.7)] ${className}`}
      aria-hidden="true"
    >
      <rect width="512" height="512" rx="140" fill="var(--forest)" />
      <g fill="#ffffff">
        <path d="M126 270h260a130 130 0 0 1-260 0z" />
        <rect x="112" y="256" width="288" height="26" rx="13" />
        <rect x="206" y="396" width="100" height="22" rx="11" />
      </g>
      <path d="M256 238C190 210 196 140 256 108c60 32 66 102 0 130z" fill="var(--lime)" />
      <path d="M256 228V142" stroke="var(--forest)" strokeWidth="10" strokeLinecap="round" fill="none" />
    </svg>
  );
}
