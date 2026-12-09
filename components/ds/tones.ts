/** Bumbu tones: one colour family per data meaning, used by tiles, chips and charts. */
export type Tone = "daun" | "kunyit" | "sambal" | "tempe" | "telang" | "ink";

export const TONE: Record<Tone, { solid: string; soft: string; text: string }> = {
  daun: { solid: "bg-brand", soft: "bg-brand-soft", text: "text-brand" },
  kunyit: { solid: "bg-kunyit", soft: "bg-kunyit-soft", text: "text-kunyit" },
  sambal: { solid: "bg-sambal", soft: "bg-sambal-soft", text: "text-sambal" },
  tempe: { solid: "bg-tempe", soft: "bg-tempe-soft", text: "text-tempe" },
  telang: { solid: "bg-telang", soft: "bg-telang-soft", text: "text-telang" },
  ink: { solid: "bg-ink-900", soft: "bg-ink-50", text: "text-ink-800" },
};

/** CSS colour value per tone, for SVG strokes and fills. */
export const TONE_VAR: Record<Tone, string> = {
  daun: "var(--brand)",
  kunyit: "var(--kunyit)",
  sambal: "var(--sambal)",
  tempe: "var(--tempe)",
  telang: "var(--telang)",
  ink: "var(--color-ink-800)",
};

/** Meal slots always use the same tone, everywhere in the app. */
export const SLOT_TONE: Record<string, Tone> = {
  Pagi: "kunyit",
  Siang: "daun",
  Malam: "telang",
  Camilan: "tempe",
};
