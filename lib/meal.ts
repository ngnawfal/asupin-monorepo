/**
 * Waktu makan (when) and jenis makanan (what) are two different things: lunch is a time of day,
 * a snack is a kind of food. Both can be chosen by the user; "auto" derives them.
 */

export type MealSlot = "Pagi" | "Siang" | "Malam";
export type MealKind = "berat" | "camilan";

/** What the user picked in a form; "auto" lets the app derive it. */
export type SlotPick = "auto" | "pagi" | "siang" | "malam";
export type KindPick = "auto" | "berat" | "camilan";

export interface MealPick {
  slot: SlotPick;
  kind: KindPick;
}

export const AUTO_PICK: MealPick = { slot: "auto", kind: "auto" };

/** Food under this many kcal counts as a snack when the kind is automatic. */
export const SNACK_MAX_KCAL = 300;

export const SLOT_NAME: Record<MealSlot, string> = {
  Pagi: "Sarapan",
  Siang: "Makan siang",
  Malam: "Makan malam",
};

export const KIND_NAME: Record<MealKind, string> = {
  berat: "Makanan berat",
  camilan: "Camilan",
};

/** Time of day: before 11:00 Pagi, until 17:00 Siang, otherwise Malam (late night included). */
export function slotFromHour(hour: number): MealSlot {
  if (Number.isNaN(hour)) return "Siang";
  if (hour >= 4 && hour < 11) return "Pagi";
  if (hour >= 11 && hour < 17) return "Siang";
  return "Malam";
}

export function resolveSlot(stored: string | null | undefined, hour: number): MealSlot {
  if (stored === "pagi") return "Pagi";
  if (stored === "siang") return "Siang";
  if (stored === "malam") return "Malam";
  return slotFromHour(hour);
}

export function resolveKind(stored: string | null | undefined, kcal: number): MealKind {
  if (stored === "berat" || stored === "camilan") return stored;
  return kcal > 0 && kcal < SNACK_MAX_KCAL ? "camilan" : "berat";
}

export function slotPickOf(stored: string | null | undefined): SlotPick {
  return stored === "pagi" || stored === "siang" || stored === "malam" ? stored : "auto";
}

export function kindPickOf(stored: string | null | undefined): KindPick {
  return stored === "berat" || stored === "camilan" ? stored : "auto";
}
