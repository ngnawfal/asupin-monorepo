/** Data tones. Mostly green family; coral only for warnings/overspending. Legacy names kept
 *  (kunyit, sambal, tempe, telang) because pages already use them; they map onto the new palette. */
export type Tone = "daun" | "lime" | "teal" | "coral" | "forest" | "sky" | "kunyit" | "sambal" | "tempe" | "telang" | "ink";

export const TONE: Record<Tone, { solid: string; soft: string; text: string }> = {
  daun: { solid: "bg-brand", soft: "bg-brand-soft", text: "text-brand" },
  lime: { solid: "bg-lime-deep", soft: "bg-lime-soft", text: "text-lime-deep" },
  teal: { solid: "bg-teal", soft: "bg-teal-soft", text: "text-teal" },
  coral: { solid: "bg-coral", soft: "bg-coral-soft", text: "text-coral" },
  forest: { solid: "bg-forest", soft: "bg-mint", text: "text-forest" },
  sky: { solid: "bg-telang", soft: "bg-telang-soft", text: "text-telang" },
  kunyit: { solid: "bg-lime-deep", soft: "bg-lime-soft", text: "text-lime-deep" },
  sambal: { solid: "bg-coral", soft: "bg-coral-soft", text: "text-coral" },
  tempe: { solid: "bg-teal", soft: "bg-teal-soft", text: "text-teal" },
  telang: { solid: "bg-telang", soft: "bg-telang-soft", text: "text-telang" },
  ink: { solid: "bg-ink-900", soft: "bg-ink-50", text: "text-ink-800" },
};

export const TONE_VAR: Record<Tone, string> = {
  daun: "var(--brand)",
  lime: "var(--lime-deep)",
  teal: "var(--teal)",
  coral: "var(--coral)",
  forest: "var(--forest)",
  sky: "var(--telang)",
  kunyit: "var(--lime-deep)",
  sambal: "var(--coral)",
  tempe: "var(--teal)",
  telang: "var(--telang)",
  ink: "var(--color-ink-800)",
};

/** Meal slots use the same tone everywhere. */
export const SLOT_TONE: Record<string, Tone> = {
  Pagi: "lime",
  Siang: "daun",
  Malam: "teal",
  Camilan: "coral",
};
