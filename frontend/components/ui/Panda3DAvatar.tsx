"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { Gender } from "@/lib/types";
import { mountPanda } from "./panda/controller";
import type {
  BackdropTheme,
  BreathingCue,
  HitZone,
  PandaActionType,
  PandaController,
  PandaCondition,
  PandaCustomization,
  PandaLive,
} from "./panda/types";

export type {
  BackdropTheme,
  BreathingCue,
  EyewearType,
  HeadAccessory,
  OutfitType,
  PandaActionType,
  PandaCondition,
  PandaCustomization,
} from "./panda/types";

export const DEFAULT_CUSTOMIZATION: PandaCustomization = {
  furColor: "#ffffff",
  accentColor: "#16221c",
  outfitColor: "#1b7a56",
  blushColor: "#ef7656",
  headAccessory: "auto",
  eyewear: "none",
  outfit: "auto",
  backdrop: "mint",
};

export const BACKDROP_CLASSES: Record<BackdropTheme, string> = {
  mint: "from-mint-soft via-white to-brand-soft/70",
  sky: "from-sky-100 via-white to-teal-soft/80",
  sunset: "from-amber-100 via-orange-50 to-coral-soft/70",
  night: "from-forest via-forest-2 to-brand-deep",
  clean: "from-ink-50 via-white to-ink-100/70",
};

export interface Panda3DAvatarHandle {
  captureSnapshot: () => string | null;
}

interface Panda3DAvatarProps {
  gender: Gender;
  condition: PandaCondition;
  breathingCue?: BreathingCue;
  customization?: PandaCustomization;
  userName?: string;
  actionTrigger?: { type: PandaActionType; seq: number } | null;
  className?: string;
  onPoke?: () => void;
  children?: React.ReactNode;
}

const CONDITION_HOVER_LINES: Record<PandaCondition, string[]> = {
  happy: [
    "Mantap! Gizi & dompet lagi aman terkendali!",
    "Siap cari makan enak dan sehat hari ini?",
    "Hehe, yuk jaga terus pola makanmu!",
  ],
  broke: [
    "Dompet lagi tipis nih... cek Mode Tanggal Tua yuk!",
    "Sisa uang mepet, tapi masih bisa makan bergizi kok.",
    "Jangan sedih, warteg hemat & resep kos siap menyelamatkan!",
  ],
  hungry: [
    "Kriuk... perut udah bunyi nih! Ayo cari makan!",
    "Kalori hari ini masih kurang banyak lho.",
    "Pencet Cari Makan biar cepet dapet menu terdekat!",
  ],
  sick: [
    "Hati-hati ya, patuhi aturan Medical Guard dulu.",
    "Istirahat cukup & hindari makanan pemicu ya!",
    "Lagi kurang fit nih... pilih menu yang aman aja.",
  ],
};

const ZONE_LINES: Record<Exclude<HitZone, "none">, string[]> = {
  head: [
    "Hehe, enak nih dielus kepalanya!",
    "Puk-puk! Makasih ya udah perhatian~",
  ],
  belly: [
    "Hihi, geli perutnya! Jangan dikelitikin dong!",
    "Buncit tapi menggemaskan kan?",
  ],
  arm: [
    "Tos dulu! Semangat kuliah & jaga makan hari ini!",
    "Hai hai! Mau cari makan bareng?",
  ],
  foot: [
    "Tap-tap! Kaki siap jalan ke warung terdekat!",
    "Hehe, geli telapak kakinya!",
  ],
};

const ACTION_LINES: Record<PandaActionType, string> = {
  jump: "Wohoo! Lompat semangat!",
  spin: "Weee! Putar 360 derajat~",
  wave: "Halo semuanya! Semangat hari ini!",
  dance: "Asyik! Joget dulu biar happy~",
};

const BREATHING_LINES: Record<Exclude<BreathingCue, "off">, string> = {
  idle: "Yuk atur napas bareng aku pelan-pelan~",
  inhale: "Tarik napas pelan lewat hidung…",
  hold: "Tahan sebentar, rasakan tenang…",
  exhale: "Hembuskan pelan-pelan, lepaskan tegang…",
  done: "Mantap! Napasmu terasa lebih lega sekarang.",
};

function pickLine(cond: PandaCondition, zone: HitZone) {
  if (zone !== "none" && Math.random() < 0.65) {
    const zLines = ZONE_LINES[zone];
    return zLines[Math.floor(Math.random() * zLines.length)];
  }
  const lines = CONDITION_HOVER_LINES[cond];
  return lines[Math.floor(Math.random() * lines.length)];
}

export const Panda3DAvatar = forwardRef<
  Panda3DAvatarHandle,
  Panda3DAvatarProps
>(function Panda3DAvatar(
  {
    gender,
    condition,
    breathingCue = "off",
    customization = DEFAULT_CUSTOMIZATION,
    userName,
    actionTrigger,
    className = "",
    onPoke,
    children,
  },
  ref
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PandaController | null>(null);
  const onPokeRef = useRef(onPoke);

  useImperativeHandle(ref, () => ({
    captureSnapshot: () => controllerRef.current?.capture() ?? null,
  }));

  // Live props the render loop reads every frame (no React re-render per frame).
  const liveRef = useRef<PandaLive>({
    gender,
    condition,
    breathingCue,
    customization,
    hovered: false,
  });

  const [hovered, setHovered] = useState(false);
  const [hitZone, setHitZone] = useState<HitZone>("none");
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const live = liveRef.current;
    live.gender = gender;
    live.condition = condition;
    live.breathingCue = breathingCue;
    live.customization = customization;
    onPokeRef.current = onPoke;
  }, [gender, condition, breathingCue, customization, onPoke]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const controller = mountPanda(container, liveRef.current, {
      onZoneChange: setHitZone,
      onTap: (zone) => {
        setBubbleText(pickLine(liveRef.current.condition, zone));
        onPokeRef.current?.();
      },
      onDoubleTap: () => setBubbleText(ACTION_LINES.spin),
    });
    if (!controller) {
      setWebglError(true);
      return;
    }
    controllerRef.current = controller;
    return () => {
      controllerRef.current = null;
      controller.dispose();
    };
  }, []);

  useEffect(() => {
    if (!actionTrigger) return;
    controllerRef.current?.triggerAction(actionTrigger.type);
    setBubbleText(ACTION_LINES[actionTrigger.type]);
  }, [actionTrigger]);

  function handlePointerEnter() {
    liveRef.current.hovered = true;
    setHovered(true);
    setBubbleText(pickLine(condition, hitZone));
  }

  function handlePointerLeave() {
    liveRef.current.hovered = false;
    setHovered(false);
    setHitZone("none");
  }

  function handleKeyboardPoke() {
    controllerRef.current?.poke("belly");
    setBubbleText(pickLine(condition, "none"));
    onPoke?.();
  }

  if (webglError) {
    return (
      <div
        className={`flex h-full min-h-[420px] w-full flex-col items-center justify-center rounded-3xl bg-mint-soft p-6 text-center ${className}`}
      >
        <p className="text-4xl">🐼</p>
        <p className="mt-2 text-sm font-semibold text-ink-950">
          {userName ? `Panda ${userName}` : "Avatar Panda"} (
          {gender === "female" ? "Betina" : "Jantan"})
        </p>
        <p className="mt-1 text-xs text-ink-600">
          Browser tidak mendukung WebGL 3D.
        </p>
        {children}
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full w-full select-none items-center justify-center overflow-hidden rounded-[28px] bg-gradient-to-b ${BACKDROP_CLASSES[customization.backdrop]} ${className}`}
    >
      {/* Interactive 3D Canvas Layer */}
      <div
        ref={mountRef}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        role="button"
        tabIndex={0}
        aria-label="Avatar Panda 3D interaktif — arahkan kursor agar panda menoleh, geser untuk memutar, cubit atau Ctrl + scroll untuk zoom, klik untuk menyentuh, atau klik dua kali untuk berputar"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleKeyboardPoke();
          }
        }}
        className={`h-full w-full touch-pan-y focus-visible:outline-none ${
          hitZone !== "none"
            ? "cursor-pointer"
            : "cursor-grab active:cursor-grabbing"
        }`}
      />

      {/* Speech Bubble */}
      {(breathingCue !== "off" || hovered || bubbleText) && (
        <div
          className={`pointer-events-none absolute top-[132px] left-1/2 z-10 max-w-[80%] -translate-x-1/2 rounded-2xl bg-white/95 px-4 py-2 text-center text-xs font-medium text-ink-900 shadow-card ring-1 ring-ink-100 backdrop-blur transition-all duration-200 sm:top-[124px] ${
            breathingCue !== "off" || hovered ? "opacity-100" : "opacity-90"
          }`}
        >
          {breathingCue !== "off"
            ? BREATHING_LINES[breathingCue]
            : bubbleText || pickLine(condition, hitZone)}
        </div>
      )}

      {/* Embedded Ornaments / HUD Slots */}
      {children}
    </div>
  );
});
