import { useId } from "react";

/**
 * Asupin brand: broccoli crown, two protective leaves, one lime sprout leaf.
 * Geometry is copied unchanged from the logo system sheet (64 x 64 grid); only the fill colours switch with `tone`.
 *
 * - `dark`:  forest green crown for light surfaces.
 * - `light`: white crown for dark surfaces and photos.
 * The lime leaf (#C3EC4A) is the same on both.
 */

export type LogoTone = "dark" | "light";

const FOREST = "#0F2A1D";
const LIME = "#C3EC4A";
/** Pure lime vanishes on white, so the wordmark dot is a deeper lime on light surfaces. */
const DOT_ON_LIGHT = "#7DBB2B";

/** The crown and leaves are cut out of a solid fill with a mask, which is how the lime leaf gets its clear gap. */
function SymbolBody({ uid, tone }: { uid: string; tone: LogoTone }) {
  return (
    <>
      <defs>
        <mask id={`${uid}-main`}>
          <rect width="64" height="64" fill="black" />
          <circle cx="24" cy="25.5" r="7.8" fill="white" />
          <circle cx="32" cy="20.5" r="8.6" fill="white" />
          <circle cx="39.5" cy="26" r="7.8" fill="white" />
          <circle cx="32" cy="27" r="7.5" fill="white" />
          <path d="M 20.5 23.5 A 5.2 5.2 0 0 1 26.5 19.8" stroke="black" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 38.2 16.5 C 37.5 19.5, 36.5 21.5, 34.5 23.2" stroke="black" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M 24.5 31 L 29.5 46 L 34.5 46 L 39.5 31 L 35.5 30 L 32 39 L 28.5 30 Z" fill="white" />
          <rect x="30.2" y="27" width="3.6" height="19" fill="white" />
          <path
            d="M 25.5 46 C 21 45, 16 42.5, 14.5 38.5 C 14 37, 15.5 36.2, 14.2 34.5 C 13 33, 14.5 31.2, 13.8 29 C 13.4 27.5, 15.2 27.2, 17 29.5 C 20 33.2, 23 36.8, 26.5 42.5 L 27.5 46 Z"
            fill="white"
          />
          <path d="M 25.2 46 C 23.2 41, 20.2 37, 16.8 33.5" stroke="black" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M 38.5 46 C 43 45, 48 42.5, 49.5 38.5 C 50 37, 48.5 36.2, 49.8 34.5 C 51 33, 49.5 31.2, 50.2 29 C 50.6 27.5, 48.8 27.2, 47 29.5 C 44 33.2, 41 36.8, 37.5 42.5 L 36.5 46 Z"
            fill="white"
          />
          <path d="M 38.8 46 C 40.8 41, 43.8 37, 47.2 33.5" stroke="black" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M 28.2 46.5 C 27.5 38.5, 32.5 33.5, 41.2 33.5 C 41.8 41.8, 36.8 46.5, 28.2 46.5 Z"
            fill="black"
            stroke="black"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </mask>
        <mask id={`${uid}-leaf`}>
          <rect width="64" height="64" fill="black" />
          <path d="M 28.6 46 C 28.0 38.8, 32.8 34.0, 40.6 34.0 C 41.1 41.5, 36.4 46.0, 28.6 46.0 Z" fill="white" />
          <path d="M 29.2 45.4 C 31.8 42.0, 34.6 39.2, 37.8 36.8" stroke="black" strokeWidth="1.5" strokeLinecap="round" />
        </mask>
      </defs>
      <g mask={`url(#${uid}-main)`}>
        <rect width="64" height="64" fill={tone === "light" ? "#FFFFFF" : FOREST} />
      </g>
      <g mask={`url(#${uid}-leaf)`}>
        <rect width="64" height="64" fill={LIME} />
      </g>
    </>
  );
}

/** useId returns ":r1:"; colons are awkward inside url(#...). */
function useUid(prefix: string) {
  return `${prefix}${useId().replace(/:/g, "")}`;
}

/** The symbol on its own. Use `tone="light"` on dark surfaces. */
export function LogoMark({
  size = 40,
  tone = "dark",
  className = "",
}: {
  size?: number;
  tone?: LogoTone;
  className?: string;
}) {
  const uid = useUid("asupin-mark-");
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <SymbolBody uid={uid} tone={tone} />
    </svg>
  );
}

/**
 * Symbol plus the "asupin" wordmark with its lime dot, as one lockup (218 x 58). `height` sets the size.
 * The symbol is drawn about 1.45x larger than on the logo sheet so the broccoli and leaves stay readable next to the text.
 */
export function LogoLockup({
  height = 32,
  tone = "dark",
  className = "",
}: {
  height?: number;
  tone?: LogoTone;
  className?: string;
}) {
  const uid = useUid("asupin-lockup-");
  const ink = tone === "light" ? "#FFFFFF" : FOREST;
  return (
    <svg
      viewBox="0 0 218 58"
      height={height}
      width={(height * 218) / 58}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <g transform="translate(0, 4) scale(1.45) translate(-13.8, -11.9)">
        <SymbolBody uid={uid} tone={tone} />
      </g>
      <g transform="translate(54, 0)">
        <g stroke={ink} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="21" cy="29" r="10.5" />
          <line x1="31.5" y1="18.5" x2="31.5" y2="39.5" />
          <path d="M58 22.5 C57 19.5 53.5 18.5 50 18.5 C45.5 18.5 42.5 21 42.5 24 C42.5 27.5 46 28.5 50.5 29.3 C55.5 30.2 58.5 31.5 58.5 35 C58.5 38 55 39.5 50.2 39.5 C46 39.5 43 38 42 35.5" />
          <path d="M67.5 18.5 L67.5 30.5 C67.5 36.2 71.5 39.5 76.5 39.5 C81.8 39.5 86 36.2 86 30.5" />
          <line x1="86" y1="18.5" x2="86" y2="39.5" />
          <line x1="96.5" y1="18.5" x2="96.5" y2="50" />
          <circle cx="107" cy="29" r="10.5" />
          <line x1="128.5" y1="18.5" x2="128.5" y2="39.5" />
          <line x1="140.5" y1="18.5" x2="140.5" y2="39.5" />
          <path d="M140.5 28 C140.5 21.8 144.8 18.5 150.2 18.5 C155.6 18.5 159.5 22 159.5 28 L159.5 39.5" />
        </g>
        <circle cx="128.5" cy="9" r="4.2" fill={tone === "light" ? LIME : DOT_ON_LIGHT} />
      </g>
    </svg>
  );
}
