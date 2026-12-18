import type { ActivityType, TrackPoint } from "@/lib/types";

/**
 * A recording lives only in React state, so a reloaded or killed phone tab used to lose the whole
 * run. The draft is mirrored to localStorage while recording and offered back on the next visit.
 */
const KEY = "asupin_activity_draft_v1";
const MAX_AGE_MS = 36 * 60 * 60 * 1000;

export interface ActivityDraft {
  activityType: ActivityType;
  startedAt: string | null;
  points: TrackPoint[];
  distanceM: number;
  elevationGainM: number;
  elapsedSec: number;
  movingSec: number;
  savedAt: number;
}

export function saveActivityDraft(d: Omit<ActivityDraft, "savedAt">): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...d, savedAt: Date.now() }));
  } catch {
    // storage full or blocked: the recording itself keeps working
  }
}

export function loadActivityDraft(): ActivityDraft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as ActivityDraft;
    if (!d || typeof d.savedAt !== "number" || Date.now() - d.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    if (!Array.isArray(d.points) || d.elapsedSec < 10) return null;
    return d;
  } catch {
    return null;
  }
}

export function clearActivityDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
