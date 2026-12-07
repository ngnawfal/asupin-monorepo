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

  return (
    <div
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-emerald-100 select-none ${
        hasPhoto
          ? "bg-emerald-950"
          : hasCoords
            ? "bg-emerald-50"
            : "bg-gradient-to-br from-[#1b7a56] via-[#156547] to-[#0e4732]"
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
            className="w-full h-full object-cover"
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
            className="w-full h-full border-0 pointer-events-none scale-[1.05]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25 pointer-events-none" />
        </>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center opacity-15 pointer-events-none">
          <Store className="h-16 w-16 text-white" />
        </div>
      )}

      {/* Top row: Category + Open status */}
      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5 pointer-events-none">
        {category ? (
          <span className="max-w-[65%] truncate px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-xs text-white text-[10px] font-semibold">
            {category}
          </span>
        ) : (
          <span />
        )}
        {isOpen !== undefined && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-xs ${
              isOpen
                ? "bg-emerald-500/90 text-white"
                : "bg-red-500/90 text-white"
            }`}
          >
            {isOpen ? "Buka" : "Tutup"}
          </span>
        )}
      </div>

      {/* Bottom row: Rating + Distance */}
      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between gap-2 text-white pointer-events-none">
        <div className="min-w-0">
          {!hasPhoto && !hasCoords && (
            <p className="text-xs font-bold truncate drop-shadow-xs">{name}</p>
          )}
          <div className="flex items-center gap-2 text-[11px] text-white/95 mt-0.5 drop-shadow-xs">
            {rating !== null && rating !== undefined && (
              <span className="inline-flex items-center gap-0.5 font-semibold">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {rating.toFixed(1)}
                {reviewsCount !== null && reviewsCount !== undefined && (
                  <span className="text-white/85 font-normal">
                    ({reviewsCount.toLocaleString("id-ID")})
                  </span>
                )}
              </span>
            )}
            {distanceLabel && (
              <span className="inline-flex items-center gap-0.5 text-white/95 font-medium">
                <MapPin className="h-3 w-3" />
                {distanceLabel}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
