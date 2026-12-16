"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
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


type HitZone = "head" | "belly" | "arm" | "foot" | "none";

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

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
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
  const captureFnRef = useRef<(() => string | null) | null>(null);

  useImperativeHandle(ref, () => ({
    captureSnapshot: () => captureFnRef.current?.() ?? null,
  }));
  const stateRef = useRef({
    gender,
    condition,
    breathingCue,
    breathExpand: 0,
    customization,
    hovered: false,
    hitZone: "none" as HitZone,
    pointerX: 0,
    pointerY: 0,
    pokeTime: -10,
    pokeZone: "belly" as HitZone,
    actionType: "jump" as PandaActionType,
    actionTime: -10,
    spinAccum: 0,
    dragRotY: 0,
    dragRotX: 0,
    baseZoomZ: 7.4,
    zoomZ: 7.4,
    isMobile: false,
    isDragging: false,
    lastDragX: 0,
    lastDragY: 0,
  });

  const [hovered, setHovered] = useState(false);
  const [hitZone, setHitZone] = useState<HitZone>("none");
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    stateRef.current.gender = gender;
    stateRef.current.condition = condition;
    stateRef.current.breathingCue = breathingCue;
    stateRef.current.customization = customization;
  }, [gender, condition, breathingCue, customization]);

  useEffect(() => {
    if (!actionTrigger) return;
    if (actionTrigger.type === "spin") {
      stateRef.current.spinAccum += Math.PI * 2;
    }
    stateRef.current.actionType = actionTrigger.type;
    stateRef.current.actionTime = performance.now() / 1000;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBubbleText(ACTION_LINES[actionTrigger.type]);
  }, [actionTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 500;
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const isInitialMobile = width < 640 || width / height < 0.95;
    stateRef.current.isMobile = isInitialMobile;
    stateRef.current.baseZoomZ = isInitialMobile ? 11 : 7.4;
    stateRef.current.zoomZ = stateRef.current.baseZoomZ;

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(0, isInitialMobile ? 1.9 : 1.38, stateRef.current.zoomZ);
    camera.lookAt(0, isInitialMobile ? 0.7 : 0.42, 0);

    // Lighting
    const ambient = new THREE.AmbientLight(0xf2fff8, 1.35);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xc8ebd9, 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(3.2, 5.5, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.radius = 6;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 15;
    keyLight.shadow.bias = -0.001;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4f36a, 0.55);
    rimLight.position.set(-3.5, 2.5, -2.5);
    scene.add(rimLight);

    // Materials
    const whiteFurMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.02,
    });
    const darkFurMat = new THREE.MeshStandardMaterial({
      color: 0x16221c,
      roughness: 0.65,
      metalness: 0.04,
    });
    const outfitMat = new THREE.MeshStandardMaterial({
      color: 0x1b7a56,
      roughness: 0.48,
      metalness: 0.05,
    });
    const blushMat = new THREE.MeshStandardMaterial({
      color: 0xef7656,
      roughness: 0.8,
      transparent: true,
      opacity: 0.52,
    });
    const noseMat = new THREE.MeshStandardMaterial({
      color: 0x0f1a14,
      roughness: 0.35,
      metalness: 0.1,
    });
    const brandGreenMat = new THREE.MeshStandardMaterial({
      color: 0x1b7a56,
      roughness: 0.45,
      metalness: 0.05,
    });
    const limeMat = new THREE.MeshStandardMaterial({
      color: 0xd4f36a,
      roughness: 0.4,
      metalness: 0.05,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.45,
    });
    const coralMat = new THREE.MeshStandardMaterial({
      color: 0xef7656,
      roughness: 0.45,
    });
    const walletMat = new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      roughness: 0.75,
    });
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xe6f4fa,
      roughness: 0.35,
    });
    const glassFrameMat = new THREE.MeshStandardMaterial({
      color: 0x18201b,
      roughness: 0.3,
      metalness: 0.35,
    });
    const coolLensMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.88,
    });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a140f });
    const pureWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
    });

    const FLOOR_Y = -0.92;
    // Shadow-only floor: no visible disc, so the stage blends into the page instead of showing a
    // cut-off green circle. Only the panda's soft shadow lands on it.
    const floorMat = new THREE.ShadowMaterial({ color: 0x0f2a1d, opacity: 0.16 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    scene.add(floor);

    const panda = new THREE.Group();
    scene.add(panda);

    // --- Torso ---
    const torsoGroup = new THREE.Group();
    torsoGroup.userData.zone = "belly";
    panda.add(torsoGroup);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.82, 64, 48),
      whiteFurMat
    );
    belly.scale.set(1, 1.04, 0.92);
    belly.position.y = 0.04;
    belly.castShadow = true;
    belly.receiveShadow = true;
    belly.userData.zone = "belly";
    torsoGroup.add(belly);

    const shoulderBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.18, 18, 36),
      darkFurMat
    );
    shoulderBand.rotation.x = Math.PI / 2;
    shoulderBand.position.set(0, 0.46, -0.02);
    shoulderBand.scale.set(1.06, 0.92, 0.9);
    shoulderBand.castShadow = true;
    shoulderBand.userData.zone = "belly";
    torsoGroup.add(shoulderBand);

    const tail = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 16),
      darkFurMat
    );
    tail.position.set(0, -0.36, -0.78);
    torsoGroup.add(tail);

    // --- Legs ---
    const makeLeg = (x: number) => {
      const leg = new THREE.Group();
      leg.position.set(x, -0.52, 0.14);
      leg.userData.zone = "foot";
      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 0.24, 12, 18),
        darkFurMat
      );
      thigh.castShadow = true;
      thigh.userData.zone = "foot";
      leg.add(thigh);

      const foot = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 20, 16),
        darkFurMat
      );
      foot.scale.set(1, 0.65, 1.25);
      foot.position.set(0, -0.23, 0.14);
      foot.castShadow = true;
      foot.userData.zone = "foot";
      leg.add(foot);

      const pad = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 12),
        whiteFurMat
      );
      pad.scale.set(1, 0.4, 1.1);
      pad.position.set(0, -0.24, 0.27);
      pad.userData.zone = "foot";
      leg.add(pad);
      return leg;
    };
    const leftLeg = makeLeg(-0.4);
    const rightLeg = makeLeg(0.4);
    panda.add(leftLeg, rightLeg);

    // --- Arms ---
    const makeArm = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.84, 0.42, 0.08);
      pivot.userData.zone = "arm";
      const armMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.19, 0.46, 12, 18),
        darkFurMat
      );
      armMesh.position.set(side * 0.14, -0.27, 0.08);
      armMesh.rotation.z = side * 0.34;
      armMesh.castShadow = true;
      armMesh.userData.zone = "arm";
      pivot.add(armMesh);
      return pivot;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    torsoGroup.add(leftArm, rightArm);

    // --- Head ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.28, 0.04);
    headGroup.userData.zone = "head";
    panda.add(headGroup);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 64, 48),
      whiteFurMat
    );
    head.scale.set(1.08, 0.95, 0.98);
    head.castShadow = true;
    head.receiveShadow = true;
    head.userData.zone = "head";
    headGroup.add(head);

    const makeEar = (x: number) => {
      const ear = new THREE.Group();
      ear.position.set(x, 0.61, -0.04);
      const outer = new THREE.Mesh(
        new THREE.SphereGeometry(0.23, 20, 18),
        darkFurMat
      );
      outer.scale.set(1, 1, 0.65);
      outer.castShadow = true;
      outer.userData.zone = "head";
      ear.add(outer);
      return ear;
    };
    const leftEar = makeEar(-0.55);
    const rightEar = makeEar(0.55);
    headGroup.add(leftEar, rightEar);

    const snout = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 22, 18),
      whiteFurMat
    );
    snout.scale.set(1.18, 0.84, 0.84);
    snout.position.set(0, -0.14, 0.64);
    snout.userData.zone = "head";
    headGroup.add(snout);

    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.092, 18, 14),
      noseMat
    );
    nose.scale.set(1.3, 0.85, 0.8);
    nose.position.set(0, -0.05, 0.84);
    headGroup.add(nose);

    const happyMouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.105, 0.021, 10, 24, Math.PI),
      noseMat
    );
    happyMouth.rotation.z = Math.PI;
    happyMouth.position.set(0, -0.17, 0.81);
    headGroup.add(happyMouth);

    const sadMouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.021, 10, 24, Math.PI),
      noseMat
    );
    sadMouth.position.set(0, -0.25, 0.81);
    headGroup.add(sadMouth);

    const makeEye = (side: -1 | 1) => {
      const patch = new THREE.Mesh(
        new THREE.SphereGeometry(0.205, 20, 16),
        darkFurMat
      );
      patch.scale.set(0.95, 1.18, 0.4);
      patch.position.set(side * 0.28, 0.08, 0.64);
      patch.rotation.z = side * -0.22;
      patch.rotation.y = side * 0.22;
      patch.userData.zone = "head";
      headGroup.add(patch);

      const eyeWhite = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 16, 14),
        eyeWhiteMat
      );
      eyeWhite.position.set(side * 0.26, 0.1, 0.72);
      headGroup.add(eyeWhite);

      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 14, 12),
        pupilMat
      );
      pupil.position.set(side * 0.26, 0.1, 0.77);
      headGroup.add(pupil);

      const shine = new THREE.Mesh(
        new THREE.SphereGeometry(0.019, 10, 10),
        eyeWhiteMat
      );
      shine.position.set(side * 0.24, 0.125, 0.81);
      headGroup.add(shine);

      const lash = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.028, 0.025),
        darkFurMat
      );
      lash.position.set(side * 0.35, 0.18, 0.74);
      lash.rotation.z = side * 0.48;
      headGroup.add(lash);

      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.04, 0.03),
        darkFurMat
      );
      brow.position.set(side * 0.28, 0.32, 0.72);
      brow.rotation.z = side * -0.1;
      headGroup.add(brow);

      return { pupil, lash, brow, eyeWhite };
    };

    const leftEye = makeEye(-1);
    const rightEye = makeEye(1);

    const leftCheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 16, 12),
      blushMat
    );
    leftCheek.scale.set(1.2, 0.75, 0.4);
    leftCheek.position.set(-0.44, -0.1, 0.62);

    const rightCheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 16, 12),
      blushMat
    );
    rightCheek.scale.set(1.2, 0.75, 0.4);
    rightCheek.position.set(0.44, -0.1, 0.62);
    headGroup.add(leftCheek, rightCheek);

    // --- Outfits ---
    const bowtieAcc = new THREE.Group();
    bowtieAcc.position.set(0, 0.56, 0.74);
    const bowL = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.2, 12),
      outfitMat
    );
    bowL.rotation.z = -Math.PI / 2;
    bowL.position.x = -0.095;
    const bowR = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.2, 12),
      outfitMat
    );
    bowR.rotation.z = Math.PI / 2;
    bowR.position.x = 0.095;
    const bowCenter = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 12),
      limeMat
    );
    bowtieAcc.add(bowL, bowR, bowCenter);
    torsoGroup.add(bowtieAcc);

    const skirtAcc = new THREE.Group();
    const skirtBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.98, 0.42, 32, 1, false),
      outfitMat
    );
    skirtBody.castShadow = true;
    skirtBody.receiveShadow = true;
    const skirtWaist = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.05, 12, 32),
      limeMat
    );
    skirtWaist.rotation.x = Math.PI / 2;
    skirtWaist.position.y = 0.19;
    const skirtHem = new THREE.Mesh(
      new THREE.TorusGeometry(0.97, 0.035, 10, 32),
      pureWhiteMat
    );
    skirtHem.rotation.x = Math.PI / 2;
    skirtHem.position.y = -0.2;
    skirtAcc.add(skirtBody, skirtWaist, skirtHem);
    skirtAcc.scale.set(1.02, 1, 0.94);
    skirtAcc.position.set(0, -0.34, 0.02);
    torsoGroup.add(skirtAcc);

    const scarfAcc = new THREE.Group();
    const scarfRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.11, 14, 32),
      outfitMat
    );
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.61, 0.04);
    scarfRing.castShadow = true;
    const scarfTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.42, 0.08),
      outfitMat
    );
    scarfTail.position.set(0.2, 0.36, 0.64);
    scarfTail.rotation.z = 0.18;
    scarfTail.rotation.x = -0.25;
    scarfTail.castShadow = true;
    scarfAcc.add(scarfRing, scarfTail);
    torsoGroup.add(scarfAcc);

    // --- Head Accessories ---
    const capAcc = new THREE.Group();
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      outfitMat
    );
    capDome.scale.set(1.05, 0.85, 1.08);
    capDome.castShadow = true;
    const capButton = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 12, 12),
      limeMat
    );
    capButton.position.y = 0.39;
    const capVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.42,
        0.46,
        0.04,
        24,
        1,
        false,
        -Math.PI * 0.38,
        Math.PI * 0.76
      ),
      limeMat
    );
    capVisor.position.set(0, 0.03, 0.28);
    capVisor.rotation.x = 0.16;
    capVisor.castShadow = true;
    capAcc.add(capDome, capButton, capVisor);
    capAcc.position.set(0, 0.62, 0.04);
    capAcc.rotation.x = -0.14;
    headGroup.add(capAcc);

    const ribbonAcc = new THREE.Group();
    ribbonAcc.position.set(0.42, 0.7, 0.26);
    ribbonAcc.rotation.z = -0.35;
    ribbonAcc.scale.set(1.22, 1.22, 1.22);
    const ribL = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.22, 14),
      outfitMat
    );
    ribL.rotation.z = -Math.PI / 2;
    ribL.position.x = -0.105;
    const ribR = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.22, 14),
      outfitMat
    );
    ribR.rotation.z = Math.PI / 2;
    ribR.position.x = 0.105;
    const ribKnot = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 14, 14),
      limeMat
    );
    ribbonAcc.add(ribL, ribR, ribKnot);
    headGroup.add(ribbonAcc);

    const crownAcc = new THREE.Group();
    const crownBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.22, 0.16, 16),
      goldMat
    );
    crownBase.castShadow = true;
    crownAcc.add(crownBase);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.065, 0.16, 8),
        goldMat
      );
      spike.position.set(
        Math.cos(angle) * 0.21,
        0.14,
        Math.sin(angle) * 0.21
      );
      crownAcc.add(spike);
    }
    crownAcc.position.set(0, 0.74, 0.04);
    headGroup.add(crownAcc);

    const headbandAcc = new THREE.Group();
    const bandMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.71, 0.06, 14, 36),
      outfitMat
    );
    bandMesh.scale.set(1.07, 0.99, 1);
    bandMesh.position.set(0, 0.34, 0.02);
    bandMesh.rotation.x = Math.PI / 2 - 0.18;
    headbandAcc.add(bandMesh);
    headGroup.add(headbandAcc);

    // --- Eyewear ---
    const roundGlasses = new THREE.Group();
    const gRingL = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.02, 10, 28),
      glassFrameMat
    );
    gRingL.position.set(-0.26, 0.1, 0.79);
    const gRingR = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.02, 10, 28),
      glassFrameMat
    );
    gRingR.position.set(0.26, 0.1, 0.79);
    const gBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.025, 0.025),
      glassFrameMat
    );
    gBridge.position.set(0, 0.11, 0.8);
    roundGlasses.add(gRingL, gRingR, gBridge);
    headGroup.add(roundGlasses);

    const coolGlasses = new THREE.Group();
    const cLensL = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.18, 0.04),
      coolLensMat
    );
    cLensL.position.set(-0.26, 0.1, 0.8);
    const cLensR = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.18, 0.04),
      coolLensMat
    );
    cLensR.position.set(0.26, 0.1, 0.8);
    const cBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.04, 0.04),
      glassFrameMat
    );
    cBridge.position.set(0, 0.14, 0.8);
    coolGlasses.add(cLensL, cLensR, cBridge);
    headGroup.add(coolGlasses);

    // --- Condition Props ---
    const bambooProp = new THREE.Group();
    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 0.9, 14),
      brandGreenMat
    );
    stalk.castShadow = true;
    const leaf1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      limeMat
    );
    leaf1.scale.set(1.8, 0.5, 0.4);
    leaf1.position.set(0.14, 0.34, 0);
    leaf1.rotation.z = 0.4;
    bambooProp.add(stalk, leaf1);
    bambooProp.position.set(0.28, -0.26, 0.34);
    bambooProp.rotation.z = -0.28;
    rightArm.add(bambooProp);

    const walletProp = new THREE.Group();
    const walletBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.24, 0.11),
      walletMat
    );
    walletBody.castShadow = true;
    const walletFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.11, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x6b421c, roughness: 0.8 })
    );
    walletFlap.position.set(0, 0.14, 0.05);
    walletFlap.rotation.x = -0.5;
    walletProp.add(walletBody, walletFlap);
    walletProp.position.set(-0.28, -0.36, 0.38);
    leftArm.add(walletProp);

    const bowlProp = new THREE.Group();
    const bowlOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.24, 0.24, 28),
      pureWhiteMat
    );
    bowlOuter.castShadow = true;
    const bowlRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.032, 12, 28),
      brandGreenMat
    );
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.position.y = 0.12;
    bowlProp.add(bowlOuter, bowlRim);
    bowlProp.position.set(0, FLOOR_Y + 0.12, 1.08);
    scene.add(bowlProp);

    // 4. Sick: Side-sleeping ("tidur miring") on pillow tucked cleanly under green blanket
    const pillowProp = new THREE.Group();
    const pillowMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.66, 48, 36),
      pureWhiteMat
    );
    pillowMesh.scale.set(0.9, 0.34, 1.15);
    pillowMesh.castShadow = true;
    pillowMesh.receiveShadow = true;
    const pillowTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.03, 10, 32),
      limeMat
    );
    pillowTrim.rotation.x = Math.PI / 2;
    pillowTrim.scale.set(0.9, 1.15, 1);
    pillowProp.add(pillowMesh, pillowTrim);
    pillowProp.position.set(-0.96, FLOOR_Y + 0.18, 0.08);
    scene.add(pillowProp);

    const blanketProp = new THREE.Group();
    // Sized cleanly over the lying torso & legs (zero belly/arm clipping)
    const blanketBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.02, 1.48, 32, 1, false, 0, Math.PI),
      brandGreenMat
    );
    blanketBody.rotation.z = Math.PI / 2;
    blanketBody.scale.set(1.26, 1, 1.1);
    blanketBody.position.set(0.38, FLOOR_Y + 0.01, 0.08);
    blanketBody.castShadow = true;
    blanketBody.receiveShadow = true;

    const blanketCuff = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.095, 14, 32, Math.PI),
      pureWhiteMat
    );
    blanketCuff.rotation.y = Math.PI / 2;
    blanketCuff.position.set(-0.34, FLOOR_Y + 0.03, 0.08);
    blanketCuff.scale.set(1.1, 1.26, 1);
    blanketCuff.castShadow = true;

    const blanketStripe = new THREE.Mesh(
      new THREE.TorusGeometry(1.04, 0.032, 10, 32, Math.PI),
      limeMat
    );
    blanketStripe.rotation.y = Math.PI / 2;
    blanketStripe.position.set(-0.12, FLOOR_Y + 0.03, 0.08);
    blanketStripe.scale.set(1.1, 1.26, 1);

    blanketProp.add(blanketBody, blanketCuff, blanketStripe);
    scene.add(blanketProp);

    const icePack = new THREE.Group();
    const packBag = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.16, 0.14),
      iceMat
    );
    packBag.castShadow = true;
    const packStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.05, 0.15),
      coralMat
    );
    packStrip.position.y = 0.02;
    icePack.add(packBag, packStrip);
    icePack.position.set(0, 0.44, 0.64);
    icePack.rotation.x = -0.52;
    headGroup.add(icePack);

    const thermometer = new THREE.Group();
    const thermStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.4, 12),
      eyeWhiteMat
    );
    thermStick.rotation.z = Math.PI / 2;
    thermStick.rotation.y = -0.35;
    const thermTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 12, 12),
      coralMat
    );
    thermTip.position.set(-0.19, 0, 0.06);
    thermometer.add(thermStick, thermTip);
    thermometer.position.set(0.18, -0.21, 0.92);
    headGroup.add(thermometer);

    // Raycaster for 3D part-level collision
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pickTargets = [head, belly, shoulderBand, leftArm, rightArm, leftLeg, rightLeg];

    const detectZone = (clientX: number, clientY: number): HitZone => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return "none";
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pickTargets, true);
      if (hits.length === 0) return "none";
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj) {
        if (obj.userData.zone) return obj.userData.zone as HitZone;
        obj = obj.parent;
      }
      return "none";
    };

    const onCanvasPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      stateRef.current.pointerX = Math.max(-1, Math.min(1, nx));
      stateRef.current.pointerY = Math.max(-1, Math.min(1, ny));

      if (stateRef.current.isDragging) {
        const dx = e.clientX - stateRef.current.lastDragX;
        const dy = e.clientY - stateRef.current.lastDragY;
        stateRef.current.dragRotY += dx * 0.012;
        stateRef.current.dragRotX = THREE.MathUtils.clamp(
          stateRef.current.dragRotX + dy * 0.005,
          -0.25,
          0.35
        );
        stateRef.current.lastDragX = e.clientX;
        stateRef.current.lastDragY = e.clientY;
      }

      const zone = detectZone(e.clientX, e.clientY);
      if (zone !== stateRef.current.hitZone) {
        stateRef.current.hitZone = zone;
        setHitZone(zone);
      }
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      stateRef.current.isDragging = true;
      stateRef.current.lastDragX = e.clientX;
      stateRef.current.lastDragY = e.clientY;
    };

    const onCanvasPointerUp = () => {
      stateRef.current.isDragging = false;
    };

    const onCanvasClick = (e: MouseEvent) => {
      const zone = detectZone(e.clientX, e.clientY);
      stateRef.current.pokeTime = performance.now() / 1000;
      stateRef.current.pokeZone = zone === "none" ? "belly" : zone;
    };

    const onCanvasDoubleClick = () => {
      stateRef.current.spinAccum += Math.PI * 2;
      stateRef.current.actionType = "spin";
      stateRef.current.actionTime = performance.now() / 1000;
      setBubbleText(ACTION_LINES.spin);
    };

    const onCanvasWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.zoomZ = THREE.MathUtils.clamp(
        stateRef.current.zoomZ + e.deltaY * 0.004,
        4.5,
        11.5
      );
    };

    const canvasEl = renderer.domElement;
    canvasEl.addEventListener("pointermove", onCanvasPointerMove);
    canvasEl.addEventListener("pointerdown", onCanvasPointerDown);
    window.addEventListener("pointerup", onCanvasPointerUp);
    canvasEl.addEventListener("click", onCanvasClick);
    canvasEl.addEventListener("dblclick", onCanvasDoubleClick);
    canvasEl.addEventListener("wheel", onCanvasWheel, { passive: false });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          const mobileNow = w < 640 || w / h < 0.95;
          if (mobileNow !== stateRef.current.isMobile) {
            stateRef.current.isMobile = mobileNow;
            stateRef.current.baseZoomZ = mobileNow ? 11 : 7.4;
            stateRef.current.zoomZ = stateRef.current.baseZoomZ;
          }
          camera.aspect = w / h;
          camera.position.y = mobileNow ? 1.9 : 1.38;
          camera.lookAt(0, mobileNow ? 0.7 : 0.42, 0);
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    let elapsed = 0;
    let nextBlinkAt = 2.6;
    let blinkAmount = 1;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const t = elapsed;
      const s = stateRef.current;
      const cust = s.customization;

      // Live-update custom colors
      whiteFurMat.color.set(cust.furColor);
      darkFurMat.color.set(cust.accentColor);
      outfitMat.color.set(cust.outfitColor);
      floorMat.opacity = cust.backdrop === "night" ? 0.32 : 0.16;

      const hasBlush = cust.blushColor !== "none";
      leftCheek.visible = hasBlush;
      rightCheek.visible = hasBlush;
      if (hasBlush) {
        blushMat.color.set(cust.blushColor);
        blushMat.opacity = damp(
          blushMat.opacity,
          s.hitZone === "head" ? 0.85 : 0.52,
          8,
          dt
        );
      }

      // Gender & custom accessory visibility
      const isFemale = s.gender === "female";
      leftEye.brow.visible = !isFemale;
      rightEye.brow.visible = !isFemale;
      leftEye.lash.visible = isFemale;
      rightEye.lash.visible = isFemale;

      const resolvedHead: Exclude<HeadAccessory, "auto"> =
        cust.headAccessory === "auto"
          ? isFemale
            ? "ribbon"
            : "cap"
          : cust.headAccessory;

      const hideTopHeadAcc = s.condition === "sick";
      capAcc.visible = !hideTopHeadAcc && resolvedHead === "cap";
      ribbonAcc.visible = resolvedHead === "ribbon";
      crownAcc.visible = !hideTopHeadAcc && resolvedHead === "crown";
      headbandAcc.visible = !hideTopHeadAcc && resolvedHead === "headband";

      roundGlasses.visible = cust.eyewear === "round";
      coolGlasses.visible = cust.eyewear === "cool";

      const resolvedOutfit: Exclude<OutfitType, "auto"> =
        cust.outfit === "auto"
          ? isFemale
            ? "skirt"
            : "bowtie"
          : cust.outfit;

      bowtieAcc.visible =
        resolvedOutfit === "bowtie" || resolvedOutfit === "skirt_bowtie";
      skirtAcc.visible =
        resolvedOutfit === "skirt" || resolvedOutfit === "skirt_bowtie";
      scarfAcc.visible = resolvedOutfit === "scarf";

      const isBreathingMode = s.breathingCue !== "off";
      const isActivelyBreathing =
        s.breathingCue === "inhale" ||
        s.breathingCue === "hold" ||
        s.breathingCue === "exhale";

      // Condition props visibility (hide cluttered props during calm breathing meditation)
      bambooProp.visible = !isBreathingMode && s.condition === "happy";
      walletProp.visible = !isBreathingMode && s.condition === "broke";
      bowlProp.visible = !isBreathingMode && s.condition === "hungry";
      icePack.visible = !isBreathingMode && s.condition === "sick";
      thermometer.visible = !isBreathingMode && s.condition === "sick";
      pillowProp.visible = !isBreathingMode && s.condition === "sick";
      blanketProp.visible = !isBreathingMode && s.condition === "sick";

      happyMouth.visible = isBreathingMode || s.condition === "happy";
      sadMouth.visible = !isBreathingMode && s.condition !== "happy";

      if (!s.isDragging) {
        s.dragRotY = damp(s.dragRotY, 0, 3.8, dt);
        s.dragRotX = damp(s.dragRotX, 0, 4.5, dt);
      }

      // Auto-adjust zoom on mobile when sick so lying head + pillow never clip off-screen
      const desiredZoom =
        s.isMobile && s.condition === "sick"
          ? 12.6
          : s.isMobile
            ? 11
            : s.baseZoomZ;
      if (!s.isDragging && Math.abs(s.zoomZ - s.baseZoomZ) < 0.05) {
        s.zoomZ = desiredZoom;
      }
      camera.position.z = damp(
        camera.position.z,
        s.isMobile && s.condition === "sick" ? Math.max(s.zoomZ, 11.2) : s.zoomZ,
        6,
        dt
      );

      // Guided 4-4-6 chest expansion when Atur Napas is active, otherwise gentle idle breath
      const desiredExpand =
        s.breathingCue === "inhale" || s.breathingCue === "hold"
          ? 0.095
          : s.breathingCue === "exhale"
            ? -0.025
            : 0;
      const expandSpeed =
        s.breathingCue === "inhale"
          ? 1.25
          : s.breathingCue === "exhale"
            ? 0.85
            : 3.0;
      s.breathExpand = damp(s.breathExpand, desiredExpand, expandSpeed, dt);

      const breath = Math.sin(t * 2.2);
      const breathScale = isActivelyBreathing
        ? 1 + s.breathExpand
        : 1 + breath * 0.018;

      const nowSec = performance.now() / 1000;
      const pokeElapsed = nowSec - s.pokeTime;
      let pokeHop = 0;
      let squashY = 1;
      if (pokeElapsed >= 0 && pokeElapsed < 0.72) {
        const u = pokeElapsed / 0.72;
        pokeHop = Math.sin(u * Math.PI) * 0.34;
        squashY =
          u < 0.25
            ? 1 + Math.sin((u / 0.25) * Math.PI) * 0.08
            : u > 0.75
              ? 1 - Math.sin(((u - 0.75) / 0.25) * Math.PI) * 0.09
              : 1;
      }

      // Interactive action triggers (smooth eased envelopes, zero snapping)
      const actElapsed = nowSec - s.actionTime;
      let actionHopY = 0;
      let actionDanceProgress = -1;
      let actionWave = false;
      if (actElapsed >= 0 && actElapsed < 1.8) {
        const u = actElapsed / 1.8;
        const env = Math.sin(u * Math.PI); // smooth fade in & fade out
        if (s.actionType === "spin") {
          actionHopY = env * 0.24;
        } else if (s.actionType === "jump") {
          actionHopY = Math.abs(Math.sin(u * Math.PI * 2)) * 0.46 * env;
          squashY = 1 + Math.sin(u * Math.PI * 4) * 0.09 * env;
        } else if (s.actionType === "wave") {
          actionWave = true;
          actionHopY = env * 0.06;
        } else if (s.actionType === "dance") {
          actionDanceProgress = u;
        }
      }

      // Organic idle weight-shift & secondary torso sway
      const weightShiftX = Math.sin(t * 1.15) * 0.035;
      let targetX = s.condition === "sick" ? 0.26 : weightShiftX;
      let targetY = pokeHop + actionHopY;
      let targetZ = 0;
      let targetPandaRotX = 0;
      let targetPandaRotZ = 0;
      let targetBodyTiltX = 0;
      let targetBodyTiltZ = s.condition === "sick" ? 0 : -weightShiftX * 0.9;
      let targetBodyTwistY = Math.sin(t * 0.85) * 0.05;
      let targetHeadTiltZ = 0;
      let targetHeadTiltX = 0;
      let targetLeftArmZ = 0.14 + Math.sin(t * 1.8) * 0.04;
      let targetLeftArmX = Math.cos(t * 1.4) * 0.04;
      let targetRightArmZ = -0.14 - Math.sin(t * 1.8 + 0.5) * 0.04;
      let targetRightArmX = Math.cos(t * 1.4 + 0.5) * 0.04;
      let targetLeftLegX = 0;
      let targetRightLegX = 0;
      let targetLeftLegZ = 0;
      let targetRightLegZ = 0;

      if (isBreathingMode) {
        // Serene seated meditation posture synced with the 4-4-6 breathing cycle
        targetX = 0;
        targetY = -0.22 + s.breathExpand * 0.55 + pokeHop * 0.35 + actionHopY;
        targetLeftLegX = -1.22;
        targetRightLegX = -1.22;
        targetLeftLegZ = 0.28;
        targetRightLegZ = -0.28;
        targetBodyTiltX = -0.04 - s.breathExpand * 0.4;
        targetBodyTiltZ = 0;
        targetBodyTwistY = Math.sin(t * 0.45) * 0.02;
        targetHeadTiltX = s.breathingCue === "inhale" ? -0.06 : s.breathingCue === "exhale" ? 0.05 : 0;
        targetHeadTiltZ = Math.sin(t * 0.6) * 0.025;
        targetLeftArmX = -0.52 - s.breathExpand * 0.9;
        targetRightArmX = -0.52 - s.breathExpand * 0.9;
        targetLeftArmZ = 0.22 + s.breathExpand * 1.4;
        targetRightArmZ = -0.22 - s.breathExpand * 1.4;
      } else if (s.condition === "happy") {
        targetY += Math.sin(t * 2.2) * 0.045;
        targetHeadTiltZ = Math.sin(t * 1.35 + 0.4) * 0.06;
        targetHeadTiltX = Math.sin(t * 1.9) * 0.03;
        targetRightArmZ = -0.34 + Math.sin(t * 2.4) * 0.14;
        targetRightArmX = -0.24 + Math.cos(t * 2.4) * 0.06;
        targetLeftArmZ = 0.18 + Math.sin(t * 2.2 + 0.8) * 0.08;
      } else if (s.condition === "broke") {
        // Gentle sighing & slow head shake looking at empty wallet
        const sigh = Math.sin(t * 1.3);
        targetY += -0.025 + sigh * 0.02;
        targetBodyTiltX = 0.08 + sigh * 0.025;
        targetHeadTiltZ = 0.11 + Math.sin(t * 1.0) * 0.045;
        targetHeadTiltX = 0.1 + sigh * 0.03;
        targetLeftArmX = -0.5 + Math.sin(t * 1.8) * 0.06;
        targetLeftArmZ = 0.24 + Math.sin(t * 1.5) * 0.05;
        targetRightArmZ = -0.14;
      } else if (s.condition === "hungry") {
        // Sitting down ("duduk") while rubbing tummy gently in front of empty bowl
        targetY = -0.24 + Math.sin(t * 1.9) * 0.02 + pokeHop * 0.5 + actionHopY;
        targetLeftLegX = -1.25;
        targetRightLegX = -1.25;
        targetLeftLegZ = 0.24;
        targetRightLegZ = -0.24;
        targetBodyTiltX = 0.08;
        targetHeadTiltX = 0.14 + Math.sin(t * 1.4) * 0.03;
        targetHeadTiltZ = Math.sin(t * 1.5) * 0.06;
        // Right paw glides across the front of the belly in a circular tummy-rub
        targetRightArmX = -0.78 + Math.sin(t * 3.6) * 0.12;
        targetRightArmZ = 0.14 + Math.cos(t * 3.6) * 0.14;
        targetLeftArmX = -0.38;
        targetLeftArmZ = 0.22;
      } else if (s.condition === "sick") {
        // Side-sleeping tucked cleanly inside the blanket
        targetPandaRotZ = 1.42;
        targetPandaRotX = 0.1;
        targetY = -0.32 + (pokeHop > 0 ? pokeHop * 0.15 : 0) + breath * 0.015;
        targetZ = 0.08;
        targetHeadTiltZ = 0.12 + Math.sin(t * 1.4) * 0.035;
        targetHeadTiltX = Math.sin(t * 1.1) * 0.035;
        targetLeftArmZ = 0.08;
        targetRightArmZ = -0.08;
        targetLeftArmX = -0.08;
        targetRightArmX = -0.08;
      }

      // 1-arm friendly wave when "Sapa" is triggered
      if (actionWave && s.condition !== "sick") {
        targetRightArmZ = -0.96 + Math.sin(t * 8.5) * 0.26;
        targetRightArmX = -0.32;
        targetLeftArmZ = 0.16;
        targetLeftArmX = 0.04;
        targetHeadTiltZ += 0.08;
      }

      // Fluid, groovy dance ("luwes")
      if (actionDanceProgress >= 0 && s.condition !== "sick") {
        const u = actionDanceProgress;
        const env = Math.sin(u * Math.PI);
        const groove = Math.sin(u * Math.PI * 4);
        const bounce = Math.abs(Math.sin(u * Math.PI * 8));
        targetX += groove * 0.14 * env;
        targetY += bounce * 0.12 * env;
        targetBodyTiltZ += groove * 0.12 * env;
        targetBodyTwistY = groove * 0.26 * env;
        targetHeadTiltZ = -Math.sin(u * Math.PI * 4 - 0.5) * 0.12 * env;
        targetHeadTiltX += Math.sin(u * Math.PI * 8) * 0.07 * env;
        targetLeftArmZ = 0.45 + groove * 0.48 * env;
        targetRightArmZ = -0.45 + groove * 0.48 * env;
        targetLeftArmX = -0.25 + Math.cos(u * Math.PI * 4) * 0.25 * env;
        targetRightArmX = -0.25 - Math.cos(u * Math.PI * 4) * 0.25 * env;
        if (s.condition !== "hungry") {
          targetLeftLegX = groove * 0.28 * env;
          targetRightLegX = -groove * 0.28 * env;
        }
      }

      if (s.hovered) {
        if (s.hitZone === "head") {
          targetHeadTiltZ += Math.sin(t * 4.5) * 0.09;
        } else if (s.hitZone === "arm" && s.condition !== "sick") {
          targetRightArmZ = -0.78 + Math.sin(t * 7.0) * 0.24;
          targetRightArmX = -0.32;
        } else if (s.hitZone === "belly" && s.condition !== "sick") {
          targetY += Math.abs(Math.sin(t * 5.5)) * 0.04;
        } else if (s.hitZone === "foot" && s.condition !== "sick") {
          targetLeftLegX = Math.sin(t * 9) * 0.22;
          targetRightLegX = -Math.sin(t * 9) * 0.22;
        } else if (s.condition !== "sick") {
          targetRightArmZ = -0.55 + Math.sin(t * 5.0) * 0.16;
          targetRightArmX = -0.25;
        }
      }

      const earTargetZ =
        s.hovered || actionWave
          ? Math.sin(t * 6.0) * 0.1
          : Math.sin(t * 2.0 - 0.6) * 0.035;
      leftEar.rotation.z = damp(leftEar.rotation.z, earTargetZ, 9, dt);
      rightEar.rotation.z = damp(rightEar.rotation.z, -earTargetZ, 9, dt);

      tail.position.x = Math.sin(t * 4.0) * 0.045;

      const targetRotY =
        s.dragRotY +
        s.spinAccum +
        (s.hovered ? s.pointerX * (s.condition === "sick" ? 0.18 : 0.42) : Math.sin(t * 0.75) * 0.08);
      const targetHeadRotY = s.hovered ? s.pointerX * 0.32 : Math.sin(t * 0.9) * 0.06;
      const targetHeadRotX =
        targetHeadTiltX + (s.hovered ? -s.pointerY * 0.22 : 0);

      panda.position.x = damp(panda.position.x, targetX, 7, dt);
      panda.position.y = damp(panda.position.y, targetY, 9, dt);
      panda.position.z = damp(panda.position.z, targetZ, 7, dt);
      panda.rotation.x = damp(panda.rotation.x, targetPandaRotX + s.dragRotX, 6.5, dt);
      panda.rotation.y = damp(panda.rotation.y, targetRotY, 6, dt);
      panda.rotation.z = damp(panda.rotation.z, targetPandaRotZ, 6.5, dt);

      blanketProp.scale.y = 1 + breath * 0.025;

      const invSqrt = 1 / Math.sqrt(squashY);
      const torsoYScale = isActivelyBreathing
        ? squashY * (1 + s.breathExpand * 0.7)
        : squashY * (1 + breath * 0.012);
      torsoGroup.scale.set(
        breathScale * invSqrt,
        torsoYScale,
        breathScale * invSqrt
      );
      torsoGroup.rotation.x = damp(torsoGroup.rotation.x, targetBodyTiltX, 6.5, dt);
      torsoGroup.rotation.z = damp(torsoGroup.rotation.z, targetBodyTiltZ, 6.5, dt);
      torsoGroup.rotation.y = damp(torsoGroup.rotation.y, targetBodyTwistY, 6.5, dt);

      headGroup.rotation.y = damp(headGroup.rotation.y, targetHeadRotY, 9, dt);
      headGroup.rotation.x = damp(headGroup.rotation.x, targetHeadRotX, 9, dt);
      headGroup.rotation.z = damp(headGroup.rotation.z, targetHeadTiltZ, 7, dt);

      leftArm.rotation.z = damp(leftArm.rotation.z, targetLeftArmZ, 9, dt);
      leftArm.rotation.x = damp(leftArm.rotation.x, targetLeftArmX, 9, dt);
      rightArm.rotation.z = damp(rightArm.rotation.z, targetRightArmZ, 9, dt);
      rightArm.rotation.x = damp(rightArm.rotation.x, targetRightArmX, 9, dt);

      const pxOffset = s.hovered ? s.pointerX * 0.03 : 0;
      const pyOffset = s.hovered ? s.pointerY * 0.024 : 0;
      leftEye.pupil.position.x = damp(leftEye.pupil.position.x, -0.26 + pxOffset, 14, dt);
      leftEye.pupil.position.y = damp(leftEye.pupil.position.y, 0.1 + pyOffset, 14, dt);
      rightEye.pupil.position.x = damp(rightEye.pupil.position.x, 0.26 + pxOffset, 14, dt);
      rightEye.pupil.position.y = damp(rightEye.pupil.position.y, 0.1 + pyOffset, 14, dt);

      if (t >= nextBlinkAt) {
        nextBlinkAt = t + 2.4 + Math.random() * 2.4;
      }
      const timeSinceBlink = nextBlinkAt - t;
      const isBlinking = timeSinceBlink > 2.25 && timeSinceBlink < 2.38;
      const openScale = isActivelyBreathing
        ? 0.14
        : !isBreathingMode && s.condition === "sick"
          ? 0.35
          : 1;
      blinkAmount = damp(blinkAmount, isBlinking && !isActivelyBreathing ? 0.1 : openScale, isActivelyBreathing ? 6 : 24, dt);
      leftEye.eyeWhite.scale.y = blinkAmount;
      rightEye.eyeWhite.scale.y = blinkAmount;
      leftEye.pupil.scale.y = blinkAmount;
      rightEye.pupil.scale.y = blinkAmount;

      const legKick =
        pokeHop + actionHopY > 0.05 && s.condition !== "hungry"
          ? Math.sin(t * 16) * 0.22
          : targetLeftLegX;
      leftLeg.rotation.x = damp(leftLeg.rotation.x, legKick, 12, dt);
      rightLeg.rotation.x = damp(
        rightLeg.rotation.x,
        pokeHop + actionHopY > 0.05 && s.condition !== "hungry"
          ? -legKick
          : targetRightLegX,
        12,
        dt
      );
      leftLeg.rotation.z = damp(leftLeg.rotation.z, targetLeftLegZ, 10, dt);
      rightLeg.rotation.z = damp(rightLeg.rotation.z, targetRightLegZ, 10, dt);

      renderer.render(scene, camera);
    };

    animate();

    captureFnRef.current = () => {
      try {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL("image/png");
      } catch {
        return null;
      }
    };

    return () => {
      captureFnRef.current = null;
      cancelAnimationFrame(rafId);
      canvasEl.removeEventListener("pointermove", onCanvasPointerMove);
      canvasEl.removeEventListener("pointerdown", onCanvasPointerDown);
      window.removeEventListener("pointerup", onCanvasPointerUp);
      canvasEl.removeEventListener("click", onCanvasClick);
      canvasEl.removeEventListener("dblclick", onCanvasDoubleClick);
      canvasEl.removeEventListener("wheel", onCanvasWheel);
      ro.disconnect();
      renderer.dispose();
    };
  }, []);

  function pickLine(cond: PandaCondition, zone: HitZone) {
    if (zone !== "none" && Math.random() < 0.65) {
      const zLines = ZONE_LINES[zone];
      return zLines[Math.floor(Math.random() * zLines.length)];
    }
    const lines = CONDITION_HOVER_LINES[cond];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  function handlePointerEnter() {
    stateRef.current.hovered = true;
    setHovered(true);
    setBubbleText(pickLine(condition, hitZone));
  }

  function handlePointerLeave() {
    stateRef.current.hovered = false;
    stateRef.current.hitZone = "none";
    stateRef.current.pointerX = 0;
    stateRef.current.pointerY = 0;
    stateRef.current.isDragging = false;
    setHovered(false);
    setHitZone("none");
  }

  function handleClick() {
    setBubbleText(pickLine(condition, hitZone));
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
        onClick={handleClick}
        role="button"
        tabIndex={0}
        aria-label="Avatar Panda 3D interaktif — arahkan kursor, geser untuk memutar, scroll untuk zoom, atau klik dua kali untuk berputar"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            stateRef.current.pokeTime = performance.now() / 1000;
            handleClick();
          }
        }}
        className={`h-full w-full focus-visible:outline-none ${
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
