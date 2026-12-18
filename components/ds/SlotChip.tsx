import { SLOT_TONE, TONE } from "./tones";

const LABEL: Record<string, string> = {
  Pagi: "Sarapan",
  Siang: "Makan siang",
  Malam: "Makan malam",
  Camilan: "Camilan",
};

const KIND_LABEL = { berat: "Makanan berat", camilan: "Camilan" } as const;

/** Food-kind chip (heavy meal or snack): a separate idea from the meal slot. */
export function KindChip({ kind, className = "" }: { kind: "berat" | "camilan"; className?: string }) {
  const t = TONE[kind === "camilan" ? "coral" : "ink"];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${t.soft} text-ink-900 ${className}`}
    >
      {KIND_LABEL[kind]}
    </span>
  );
}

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
