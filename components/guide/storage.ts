"use client";

import { useSyncExternalStore } from "react";

/** Same-tab change signal: localStorage writes do not fire `storage` in the tab that wrote them. */
export const GUIDE_EVENT = "asupin:guide";

export const PICK_TRIED_KEY = "asupin_tried_pick";
export const checklistHiddenKey = (userId: string | null | undefined) => `asupin_checklist_hidden_${userId || "anon"}`;
export const checklistMealDoneKey = (userId: string | null | undefined) => `asupin_checklist_meal_${userId || "anon"}`;
export const checklistMoodDoneKey = (userId: string | null | undefined) => `asupin_checklist_mood_${userId || "anon"}`;
export const tourDoneKey = (userId: string | null | undefined) => `asupin_tour_done_${userId || "anon"}`;

export function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function writeFlag(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // storage unavailable (private mode): the flag simply does not persist
  }
  window.dispatchEvent(new Event(GUIDE_EVENT));
}

/** Call after the user has used "Pilihkan aku" so the start checklist updates immediately. */
export function markPickTried() {
  writeFlag(PICK_TRIED_KEY);
}

function subscribe(onChange: () => void) {
  // A plain `localStorage.setItem` in this tab fires no event, so also re-read shortly after taps.
  let timer: number | undefined;
  const onTap = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(onChange, 400);
  };
  window.addEventListener("storage", onChange);
  window.addEventListener(GUIDE_EVENT, onChange);
  window.addEventListener("focus", onChange);
  document.addEventListener("pointerup", onTap, true);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("storage", onChange);
    window.removeEventListener(GUIDE_EVENT, onChange);
    window.removeEventListener("focus", onChange);
    document.removeEventListener("pointerup", onTap, true);
  };
}

/** A "1" flag in localStorage. `null` while server rendering / hydrating (unknown). */
export function useStoredFlag(key: string): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => readFlag(key),
    () => null
  );
}
