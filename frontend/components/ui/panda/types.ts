import type { Gender } from "@/lib/types";

export type PandaCondition = "happy" | "broke" | "hungry" | "sick";
export type BreathingCue = "off" | "idle" | "inhale" | "hold" | "exhale" | "done";
export type HeadAccessory = "auto" | "none" | "cap" | "ribbon" | "crown" | "headband";
export type EyewearType = "none" | "round" | "cool";
export type OutfitType = "auto" | "none" | "bowtie" | "skirt" | "scarf" | "skirt_bowtie";
export type BackdropTheme = "mint" | "sky" | "sunset" | "night" | "clean";
export type PandaActionType = "jump" | "spin" | "wave" | "dance";

export interface PandaCustomization {
  furColor: string;
  accentColor: string;
  outfitColor: string;
  blushColor: string; // hex or "none"
  headAccessory: HeadAccessory;
  eyewear: EyewearType;
  outfit: OutfitType;
  backdrop: BackdropTheme;
}

export type HitZone = "head" | "belly" | "arm" | "foot" | "none";

/** Props the React layer keeps current; the render loop reads them every frame. */
export interface PandaLive {
  gender: Gender;
  condition: PandaCondition;
  breathingCue: BreathingCue;
  customization: PandaCustomization;
  hovered: boolean;
}

export interface PandaHooks {
  onZoneChange: (zone: HitZone) => void;
  /** A tap / click that was not a drag. */
  onTap: (zone: HitZone) => void;
  onDoubleTap: () => void;
}

export interface PandaController {
  triggerAction: (type: PandaActionType) => void;
  /** Programmatic poke (keyboard). */
  poke: (zone?: HitZone) => void;
  capture: () => string | null;
  dispose: () => void;
}
