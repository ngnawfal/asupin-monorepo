import React from "react";
import { ExternalLink, HeartHandshake, MessageCircleHeart, Phone, Wind } from "lucide-react";

const PILL =
  "press inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 focus-visible:ring-offset-amber-50";

/**
 * Shown instead of a normal assistant bubble when the server flags a crisis. Calm amber surface,
 * the server's reply verbatim, and clear ways to reach a human first.
 */
export function CrisisCard({
  reply,
  onBreathe,
  onContinue,
}: {
  reply: string;
  onBreathe?: () => void;
  onContinue?: () => void;
}) {
  return (
    <section
      aria-label="Dukungan untukmu"
      className="anim-rise w-full max-w-xl rounded-3xl bg-amber-50 p-5 text-amber-950 ring-1 ring-amber-200/80 sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-amber-700 shadow-[0_4px_12px_-6px_rgba(146,64,14,0.35)]">
          <HeartHandshake className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-[17px] font-semibold tracking-[-0.01em]">Kamu tidak sendirian.</p>
      </div>

      <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-amber-950/90">{reply}</p>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <a
          href="https://www.healing119.id"
          target="_blank"
          rel="noopener noreferrer"
          className={`${PILL} bg-forest text-white hover:bg-forest-2`}
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          Hubungi Healing119.id
        </a>
        <a
          href="tel:112"
          className={`${PILL} bg-white text-amber-950 ring-1 ring-amber-300 hover:bg-amber-100/60`}
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          Telepon 112 (darurat)
        </a>
      </div>

      {(onBreathe || onContinue) && (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {onBreathe && (
            <button
              type="button"
              onClick={onBreathe}
              className={`${PILL} bg-amber-100/80 text-amber-950 hover:bg-amber-100`}
            >
              <Wind className="h-4 w-4" aria-hidden="true" />
              Ajari napas 1 menit
            </button>
          )}
          {onContinue && (
            <button
              type="button"
              onClick={onContinue}
              className={`${PILL} bg-amber-100/80 text-amber-950 hover:bg-amber-100`}
            >
              <MessageCircleHeart className="h-4 w-4" aria-hidden="true" />
              Aku mau lanjut cerita
            </button>
          )}
        </div>
      )}
    </section>
  );
}
