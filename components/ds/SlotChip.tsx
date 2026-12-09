import { SLOT_TONE, TONE } from "./tones";

const LABEL: Record<string, string> = {
  Pagi: "Sarapan",
  Siang: "Makan siang",
  Malam: "Makan malam",
  Camilan: "Camilan",
};

/** Meal-slot chip, same colour for the same slot everywhere. */
export function SlotChip({ slot, className = "" }: { slot: string; className?: string }) {
  const tone = SLOT_TONE[slot] ?? "ink";
  const t = TONE[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${t.soft} text-ink-900 ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${t.solid}`} aria-hidden="true" />
      {LABEL[slot] ?? slot}
    </span>
  );
}
