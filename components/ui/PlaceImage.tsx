"use client";

import React, { useState } from "react";
import { MapPin, Star, Store } from "lucide-react";

export function PlaceImage({
  src,
  alt,
  className = "",
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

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
 * quiet paper placeholder with a small line icon. Overlays stay readable on all three.
 */
export function PlaceCoverCard({
  src,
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
  const hasPhoto = Boolean(src && failedSrc !== src);
  const hasCoords =
    typeof lat === "number" &&
    typeof lng === "number" &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lng);
  const onDark = hasPhoto || hasCoords;

  return (
    <div
      className={`relative w-full ${heightClass} select-none overflow-hidden rounded-xl border border-ink-100 ${
        hasPhoto ? "bg-ink-950" : "bg-ink-50"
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
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/20" />
        </>
      ) : hasCoords ? (
        <>
          <iframe
            title={`Peta ${name}`}
            src={`https://maps.google.com/maps?q=${lat},${lng}&z=16&hl=id&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="pointer-events-none h-full w-full scale-[1.05] border-0"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25" />
        </>
      ) : (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          aria-hidden="true"
        >
          <Store className="h-6 w-6 text-ink-400" strokeWidth={1.5} />
        </div>
      )}

      {/* Top row: category + open status */}
      <div className="pointer-events-none absolute left-2 right-2 top-2 flex items-center justify-between gap-1.5">
        {category ? (
          <span className="max-w-[65%] truncate rounded-full bg-surface/95 px-2 py-0.5 text-[10.5px] font-medium text-ink-800">
            {category}
          </span>
        ) : (
          <span />
        )}
        {isOpen !== undefined && (
          <span
            className={`inline-flex items-center gap-1 rounded-full bg-surface/95 px-2 py-0.5 text-[10.5px] font-medium ${
              isOpen ? "text-ink-900" : "text-red-700"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${isOpen ? "bg-brand" : "bg-red-600"}`}
              aria-hidden="true"
            />
            {isOpen ? "Buka" : "Tutup"}
          </span>
        )}
      </div>

      {/* Bottom row: name (placeholder only), rating, distance */}
      <div
        className={`pointer-events-none absolute bottom-2 left-2.5 right-2.5 ${
          onDark ? "text-white" : "text-ink-700"
        }`}
      >
        {!onDark && <p className="truncate text-xs font-medium text-ink-900">{name}</p>}
        <div
          className={`mt-0.5 flex items-center gap-2 text-[11px] ${onDark ? "drop-shadow-xs" : ""}`}
        >
          {rating !== null && rating !== undefined && (
            <span className="inline-flex items-center gap-0.5 font-mono">
              <Star className="h-3 w-3 fill-kunyit text-kunyit" aria-hidden="true" />
              {rating.toFixed(1)}
              {reviewsCount !== null && reviewsCount !== undefined && (
                <span className={onDark ? "text-white/85" : "text-ink-500"}>
                  ({reviewsCount.toLocaleString("id-ID")})
                </span>
              )}
            </span>
          )}
          {distanceLabel && (
            <span className="inline-flex items-center gap-0.5 font-mono">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              {distanceLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
