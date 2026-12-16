/**
 * Per-device "Medical Guard on/off" preference.
 *
 * The backend has no on/off field yet, so the choice lives in localStorage and is sent
 * along with recommendation requests as `medical_guard: false`. A backend that does not
 * know the field keeps filtering; the UI says so when rules still come back.
 */
const KEY = "asupin_medical_guard_off";
const EVENT = "asupin:guard-pref";

export function isGuardOff(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setGuardOff(off: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (off) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the switch still works for this page view */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function onGuardPrefChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
