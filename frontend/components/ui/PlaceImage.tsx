"use client";

import React, { useState } from "react";
import { MapPin, Star, Store } from "lucide-react";

/**
 * Photos from food-delivery catalogues (e.g. GrabFood) are often promotional banners with
 * discounts and platform watermarks. Competition rules forbid promotional content, and they are
 * not ours to show, so such photos are never rendered: the map/placeholder fallback is used.
 */
const BLOCKED_PHOTO_HOSTS = /(^|\.)grab\.com$|(^|\.)grabtaxi\.com$|(^|\.)gojek\.com$|(^|\.)gofood\.co\.id$/i;

export function usablePhoto(src?: string | null): string | null {
  if (!src) return null;
  try {
    return BLOCKED_PHOTO_HOSTS.test(new URL(src).hostname) ? null : src;
  } catch {
    return null;
  }
}

export function PlaceImage({
  src: rawSrc,
  alt,
  className = "",
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = usablePhoto(rawSrc);

  if (!src || failedSrc === src) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}

/**
 * Vendor cover: the real photo when there is one, otherwise a static map of the spot, otherwise a
 * hatched placeholder with a round icon disc. Facts float on glass chips that stay readable on all
 * three.
 */
export function PlaceCoverCard({
  src: rawSrc,
  name,
  category,
  rating,
  reviewsCount,
  isOpen,
  distanceLabel,
  lat,
  lng,
  heightClass = "h-32",
}: {
  src?: string | null;
  name: string;
  category?: string | null;
  rating?: number | null;
  reviewsCount?: number | null;
  isOpen?: boolean;
  distanceLabel?: string;
  lat?: number | null;
  lng?: number | null;
  heightClass?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = usablePhoto(rawSrc);
  const hasPhoto = Boolean(src && failedSrc !== src);
  const hasCoords =
    typeof lat === "number" &&
    typeof lng === "number" &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lng);
  const onDark = hasPhoto || hasCoords;
  // Media can be bright (map tiles, light photos): a smoked glass keeps white text readable.
  const chip = `inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium ${
    onDark
      ? "bg-ink-950/45 text-white ring-1 ring-inset ring-white/20 backdrop-blur-md"
      : "glass-light text-ink-900"
  }`;
  const hasRating = rating !== null && rating !== undefined;

  return (
    <div
      className={`relative w-full ${heightClass} select-none overflow-hidden rounded-2xl ${
        hasPhoto ? "bg-ink-900" : hasCoords ? "bg-ink-100" : "hatch"
      }`}
    >
      {hasPhoto ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src!}
            alt={name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(src!)}
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-black/25" />
        </>
      ) : hasCoords ? (
        <>
          <iframe
            title={`Peta ${name}`}
            src={`https://maps.google.com/maps?q=${lat},${lng}&z=16&hl=id&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="pointer-events-none h-full w-full scale-[1.05] border-0"
            tabIndex={-1}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/25" />
        </>
      ) : (
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 pb-6"
          aria-hidden="true"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-brand shadow-card">
            <Store className="h-5 w-5" strokeWidth={1.75} />
          </span>
        </div>
      )}

      {/* Top row: category + open status */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5">
        {category ? <span className={`${chip} max-w-[65%] truncate`}>{category}</span> : <span />}
        {isOpen !== undefined && (
          <span className={chip}>
            <span
              className={`h-1.5 w-1.5 rounded-full ${isOpen ? "bg-lime" : "bg-coral"}`}
              aria-hidden="true"
            />
            {isOpen ? "Buka" : "Tutup"}
          </span>
        )}
      </div>

      {/* Bottom row: name (placeholder only), rating, distance */}
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-2">
        {!onDark ? (
          <p className="min-w-0 truncate text-[13px] font-medium text-ink-900">{name}</p>
        ) : (
          <span />
        )}
        {(hasRating || distanceLabel) && (
          <div className="flex shrink-0 items-center gap-1.5">
            {hasRating && (
              <span className={chip}>
                <Star
                  className={`h-3 w-3 ${onDark ? "fill-lime text-lime" : "fill-lime-deep text-lime-deep"}`}
                  aria-hidden="true"
                />
                <span className="num">{rating.toFixed(1)}</span>
                {reviewsCount !== null && reviewsCount !== undefined && (
                  <span className={`num ${onDark ? "text-white/80" : "text-ink-500"}`}>
                    ({reviewsCount.toLocaleString("id-ID")})
                  </span>
                )}
              </span>
            )}
            {distanceLabel && (
              <span className={chip}>
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span className="num">{distanceLabel}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
