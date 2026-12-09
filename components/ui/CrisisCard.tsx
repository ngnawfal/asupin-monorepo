import React from "react";
import { ExternalLink, HeartHandshake, MessageCircleHeart, Phone, Wind } from "lucide-react";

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
      className="anim-rise w-full max-w-xl rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 text-amber-950 shadow-xs"
    >
      <div className="flex items-center gap-2.5">
        <span className="h-9 w-9 shrink-0 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center">
          <HeartHandshake className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-base font-bold">Kamu tidak sendirian.</p>
      </div>

      <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{reply}</p>

      <div className="mt-4 flex flex-col sm:flex-row gap-2">
        <a
          href="https://www.healing119.id"
          target="_blank"
          rel="noopener noreferrer"
          className="press inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800 focus-visible:ring-offset-2"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          Hubungi Healing119.id
        </a>
        <a
          href="tel:112"
          className="press inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-400 bg-white hover:bg-amber-100 text-amber-950 text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800 focus-visible:ring-offset-2"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          Telepon 112 (darurat)
        </a>
      </div>

      {(onBreathe || onContinue) && (
        <div className="mt-2 flex flex-col sm:flex-row gap-2">
          {onBreathe && (
            <button
              type="button"
              onClick={onBreathe}
              className="press inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-100/70 hover:bg-amber-100 text-amber-950 text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800"
            >
              <Wind className="h-4 w-4" aria-hidden="true" />
              Ajari napas 1 menit
            </button>
          )}
          {onContinue && (
            <button
              type="button"
              onClick={onContinue}
              className="press inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-100/70 hover:bg-amber-100 text-amber-950 text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800"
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
