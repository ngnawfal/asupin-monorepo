"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Gender } from "@/lib/types";

export type PandaCondition = "happy" | "broke" | "hungry" | "sick";
type HitZone = "head" | "belly" | "arm" | "none";

interface Panda3DAvatarProps {
  gender: Gender;
  condition: PandaCondition;
  userName?: string;
  onPoke?: () => void;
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
};

/** Frame-rate independent smooth damping. */
function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function Panda3DAvatar({
  gender,
  condition,
  userName,
  onPoke,
}: Panda3DAvatarProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    gender,
    condition,
    hovered: false,
    hitZone: "none" as HitZone,
    pointerX: 0,
    pointerY: 0,
    pokeTime: -10,
    pokeZone: "belly" as HitZone,
    dragRotY: 0,
    isDragging: false,
    lastDragX: 0,
  });

  const [hovered, setHovered] = useState(false);
  const [hitZone, setHitZone] = useState<HitZone>("none");
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    stateRef.current.gender = gender;
    stateRef.current.condition = condition;
  }, [gender, condition]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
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

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 360;
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(0, 1.38, 5.35);
    camera.lookAt(0, 0.72, 0);

    // Lighting — soft studio green-white ambiance
    const ambient = new THREE.AmbientLight(0xf2fff8, 1.35);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xc8ebd9, 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(3.2, 5.5, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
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
    const noseMat = new THREE.MeshStandardMaterial({
      color: 0x0f1a14,
      roughness: 0.35,
      metalness: 0.1,
    });
    const blushMat = new THREE.MeshStandardMaterial({
      color: 0xef7656,
      roughness: 0.8,
      transparent: true,
      opacity: 0.52,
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
    const blanketMat = new THREE.MeshStandardMaterial({
      color: 0x1b7a56,
      roughness: 0.85,
      metalness: 0.02,
    });
    const pillowMat = new THREE.MeshStandardMaterial({
      color: 0xf4faf7,
      roughness: 0.88,
    });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a140f });

    // Ground platform positioned cleanly beneath the feet (zero floor clipping)
    const FLOOR_Y = -0.92;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(1.85, 48),
      new THREE.MeshStandardMaterial({
        color: 0xdcf2e6,
        roughness: 0.92,
        metalness: 0,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    scene.add(floor);

    // Root panda group
    const panda = new THREE.Group();
    scene.add(panda);

    // --- Torso ---
    const torsoGroup = new THREE.Group();
    torsoGroup.userData.zone = "belly";
    panda.add(torsoGroup);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.82, 36, 30),
      whiteFurMat
    );
    belly.scale.set(1, 1.04, 0.92);
    belly.position.y = 0.04;
    belly.castShadow = true;
    belly.receiveShadow = true;
    belly.userData.zone = "belly";
    torsoGroup.add(belly);

    // Black shoulder band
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

    // Cute tail
    const tail = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 16),
      darkFurMat
    );
    tail.position.set(0, -0.36, -0.78);
    torsoGroup.add(tail);

    // --- Legs (resting cleanly on FLOOR_Y = -0.92) ---
    const makeLeg = (x: number) => {
      const leg = new THREE.Group();
      leg.position.set(x, -0.52, 0.14);
      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 0.24, 12, 18),
        darkFurMat
      );
      thigh.castShadow = true;
      leg.add(thigh);

      const foot = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 20, 16),
        darkFurMat
      );
      foot.scale.set(1, 0.65, 1.25);
      foot.position.set(0, -0.23, 0.14);
      foot.castShadow = true;
      leg.add(foot);

      const pad = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 12),
        whiteFurMat
      );
      pad.scale.set(1, 0.4, 1.1);
      pad.position.set(0, -0.24, 0.27);
      leg.add(pad);
      return leg;
    };
    const leftLeg = makeLeg(-0.4);
    const rightLeg = makeLeg(0.4);
    panda.add(leftLeg, rightLeg);

    // --- Arms (positioned slightly wider so they never clip into belly) ---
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

    // --- Head (raised slightly so chin clears chest & bowtie cleanly) ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.28, 0.04);
    headGroup.userData.zone = "head";
    panda.add(headGroup);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 36, 30),
      whiteFurMat
    );
    head.scale.set(1.08, 0.95, 0.98);
    head.castShadow = true;
    head.receiveShadow = true;
    head.userData.zone = "head";
    headGroup.add(head);

    // Ears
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

    // Snout & Nose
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

    // Eye patches & expressive eyes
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
        new THREE.BoxGeometry(0.085, 0.022, 0.02),
        darkFurMat
      );
      lash.position.set(side * 0.34, 0.17, 0.74);
      lash.rotation.z = side * 0.4;
      headGroup.add(lash);

      return { pupil, lash, eyeWhite };
    };

    const leftEye = makeEye(-1);
    const rightEye = makeEye(1);

    // Rosy cheeks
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

    // --- Gender Accessories (zero clipping) ---
    const maleBowtie = new THREE.Group();
    maleBowtie.position.set(0, 0.56, 0.74);
    const bowL = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.2, 12),
      brandGreenMat
    );
    bowL.rotation.z = -Math.PI / 2;
    bowL.position.x = -0.095;
    const bowR = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.2, 12),
      brandGreenMat
    );
    bowR.rotation.z = Math.PI / 2;
    bowR.position.x = 0.095;
    const bowCenter = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 12),
      limeMat
    );
    maleBowtie.add(bowL, bowR, bowCenter);
    torsoGroup.add(maleBowtie);

    const femaleRibbon = new THREE.Group();
    femaleRibbon.position.set(0.42, 0.68, 0.26);
    femaleRibbon.rotation.z = -0.35;
    const ribL = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.22, 14),
      coralMat
    );
    ribL.rotation.z = -Math.PI / 2;
    ribL.position.x = -0.105;
    const ribR = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.22, 14),
      coralMat
    );
    ribR.rotation.z = Math.PI / 2;
    ribR.position.x = 0.105;
    const ribKnot = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 14, 14),
      limeMat
    );
    femaleRibbon.add(ribL, ribR, ribKnot);
    headGroup.add(femaleRibbon);

    // --- Condition Props (clean clearance from body) ---
    // 1. Happy: Bamboo shoot in right paw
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

    // 2. Broke: Empty open wallet in left paw (clear of belly)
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

    // 3. Hungry: Empty bowl resting cleanly on floor in front
    const bowlProp = new THREE.Group();
    const bowlOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.24, 0.24, 28),
      whiteFurMat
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

    // 4. Sick: Side-sleeping ("tidur miring") on pillow tucked under green blanket
    const pillowProp = new THREE.Group();
    const pillowMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 28, 20),
      pillowMat
    );
    pillowMesh.scale.set(0.92, 0.34, 1.15);
    pillowMesh.castShadow = true;
    pillowMesh.receiveShadow = true;
    const pillowTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.03, 10, 32),
      limeMat
    );
    pillowTrim.rotation.x = Math.PI / 2;
    pillowTrim.scale.set(0.92, 1.15, 1);
    pillowProp.add(pillowMesh, pillowTrim);
    pillowProp.position.set(-1.02, FLOOR_Y + 0.18, 0.08);
    scene.add(pillowProp);

    const blanketProp = new THREE.Group();
    // Arched along X-axis (resting on FLOOR_Y) covering torso & legs while panda sleeps on its side
    const blanketBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.86, 1.42, 32, 1, false, 0, Math.PI),
      blanketMat
    );
    blanketBody.rotation.z = Math.PI / 2;
    blanketBody.scale.set(0.78, 1, 1.04);
    blanketBody.position.set(0.45, FLOOR_Y + 0.02, 0.06);
    blanketBody.castShadow = true;
    blanketBody.receiveShadow = true;

    const blanketCuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.095, 14, 32, Math.PI),
      whiteFurMat
    );
    blanketCuff.rotation.y = Math.PI / 2;
    blanketCuff.position.set(-0.24, FLOOR_Y + 0.04, 0.06);
    blanketCuff.scale.set(1.04, 0.78, 1);
    blanketCuff.castShadow = true;

    const blanketStripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.89, 0.032, 10, 32, Math.PI),
      limeMat
    );
    blanketStripe.rotation.y = Math.PI / 2;
    blanketStripe.position.set(-0.02, FLOOR_Y + 0.04, 0.06);
    blanketStripe.scale.set(1.04, 0.78, 1);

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
    // Placed right on the forehead above the eyes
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

    // Raycaster for accurate 3D part-level collision
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pickTargets = [head, belly, shoulderBand, leftArm, rightArm];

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
        stateRef.current.dragRotY += dx * 0.012;
        stateRef.current.lastDragX = e.clientX;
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
    };

    const onCanvasPointerUp = () => {
      stateRef.current.isDragging = false;
    };

    const onCanvasClick = (e: MouseEvent) => {
      const zone = detectZone(e.clientX, e.clientY);
      stateRef.current.pokeTime = performance.now() / 1000;
      stateRef.current.pokeZone = zone === "none" ? "belly" : zone;
    };

    const canvasEl = renderer.domElement;
    canvasEl.addEventListener("pointermove", onCanvasPointerMove);
    canvasEl.addEventListener("pointerdown", onCanvasPointerDown);
    window.addEventListener("pointerup", onCanvasPointerUp);
    canvasEl.addEventListener("click", onCanvasClick);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    ro.observe(container);

    // Organic animation loop with delta-time damping + squash & stretch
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

      // Gender visibility
      const isFemale = s.gender === "female";
      maleBowtie.visible = !isFemale;
      femaleRibbon.visible = isFemale;
      leftEye.lash.visible = isFemale;
      rightEye.lash.visible = isFemale;

      // Condition props visibility
      bambooProp.visible = s.condition === "happy";
      walletProp.visible = s.condition === "broke";
      bowlProp.visible = s.condition === "hungry";
      icePack.visible = s.condition === "sick";
      thermometer.visible = s.condition === "sick";
      pillowProp.visible = s.condition === "sick";
      blanketProp.visible = s.condition === "sick";

      happyMouth.visible = s.condition === "happy";
      sadMouth.visible = s.condition !== "happy";

      // Blush brighter when petted on head
      blushMat.opacity = damp(
        blushMat.opacity,
        s.hitZone === "head" ? 0.85 : 0.5,
        8,
        dt
      );

      // Spring-back drag rotation when released
      if (!s.isDragging) {
        s.dragRotY = damp(s.dragRotY, 0, 4.5, dt);
      }

      // Organic breathing wave
      const breath = Math.sin(t * 2.2);
      const breathScale = 1 + breath * 0.018;

      // Poke hop + squash & stretch
      const pokeElapsed = performance.now() / 1000 - s.pokeTime;
      let pokeHop = 0;
      let squashY = 1;
      if (pokeElapsed >= 0 && pokeElapsed < 0.72) {
        const u = pokeElapsed / 0.72;
        pokeHop = Math.sin(u * Math.PI) * 0.34;
        // Stretch up on takeoff, soft squash on landing
        squashY =
          u < 0.25
            ? 1 + Math.sin((u / 0.25) * Math.PI) * 0.08
            : u > 0.75
              ? 1 - Math.sin(((u - 0.75) / 0.25) * Math.PI) * 0.09
              : 1;
      }

      // Base posture & fluid arm/head kinematics (angles keep arms clear of torso!)
      let targetX = 0;
      let targetY = pokeHop;
      let targetZ = 0;
      let targetPandaRotX = 0;
      let targetPandaRotZ = 0;
      let targetBodyTiltX = 0;
      let targetHeadTiltZ = 0;
      let targetHeadTiltX = 0;
      let targetLeftArmZ = 0.14;
      let targetLeftArmX = 0;
      let targetRightArmZ = -0.14;
      let targetRightArmX = 0;

      if (s.condition === "happy") {
        targetY += Math.sin(t * 2.4) * 0.045;
        targetHeadTiltZ = Math.sin(t * 1.5) * 0.045;
        targetRightArmZ = -0.32 + Math.sin(t * 2.8) * 0.16;
        targetRightArmX = -0.25;
        targetLeftArmZ = 0.16 + Math.sin(t * 2.4 + 0.6) * 0.06;
      } else if (s.condition === "broke") {
        targetY += -0.03 + Math.sin(t * 1.4) * 0.018;
        targetBodyTiltX = 0.08;
        targetHeadTiltZ = 0.12 + Math.sin(t * 1.1) * 0.03;
        targetHeadTiltX = 0.1;
        // Left arm holds wallet outward & forward so it never clips belly
        targetLeftArmX = -0.5;
        targetLeftArmZ = 0.22 + Math.sin(t * 2.1) * 0.05;
        targetRightArmZ = -0.14;
      } else if (s.condition === "hungry") {
        targetY += Math.sin(t * 2.0) * 0.025;
        targetHeadTiltX = 0.14;
        targetHeadTiltZ = Math.sin(t * 1.6) * 0.055;
        // Right arm waves gently forward/outward toward bowl (no inward clipping)
        targetRightArmX = -0.58;
        targetRightArmZ = -0.24 + Math.sin(t * 4.2) * 0.08;
        targetLeftArmX = -0.35;
        targetLeftArmZ = 0.18;
      } else if (s.condition === "sick") {
        // Side-sleeping ("tidur miring") on pillow, face/belly toward viewer, tucked under blanket
        targetPandaRotZ = 1.42;
        targetPandaRotX = 0.1;
        targetX = 0.22;
        targetY = -0.24 + (pokeHop > 0 ? pokeHop * 0.2 : 0);
        targetZ = 0.08;
        targetHeadTiltZ = 0.14 + Math.sin(t * 10) * 0.012;
        targetHeadTiltX = Math.sin(t * 1.6) * 0.03;
        targetLeftArmZ = 0.18;
        targetRightArmZ = -0.28;
        targetLeftArmX = -0.25;
        targetRightArmX = -0.22;
      }

      // Zone-specific hover reactions (overlapping motion)
      if (s.hovered) {
        if (s.hitZone === "head") {
          targetHeadTiltZ += Math.sin(t * 5) * 0.09;
        } else if (s.hitZone === "arm" && s.condition !== "sick") {
          targetRightArmZ = -0.78 + Math.sin(t * 7.5) * 0.25;
          targetRightArmX = -0.32;
        } else if (s.hitZone === "belly" && s.condition !== "sick") {
          targetY += Math.abs(Math.sin(t * 6)) * 0.04;
        } else if (s.condition !== "sick") {
          targetRightArmZ = -0.55 + Math.sin(t * 5.5) * 0.18;
          targetRightArmX = -0.25;
        }
      }

      // Secondary motion: ears lag slightly behind head tilt
      const earTargetZ = s.hovered ? Math.sin(t * 6.5) * 0.11 : Math.sin(t * 2.2 - 0.5) * 0.03;
      leftEar.rotation.z = damp(leftEar.rotation.z, earTargetZ, 10, dt);
      rightEar.rotation.z = damp(rightEar.rotation.z, -earTargetZ, 10, dt);

      // Tail gentle wag
      tail.position.x = Math.sin(t * 4.5) * 0.045;

      // Smooth pointer tracking + drag orbit
      const targetRotY =
        s.dragRotY + (s.hovered ? s.pointerX * (s.condition === "sick" ? 0.18 : 0.42) : Math.sin(t * 0.75) * 0.08);
      const targetHeadRotY = s.hovered ? s.pointerX * 0.32 : Math.sin(t * 0.9) * 0.05;
      const targetHeadRotX =
        targetHeadTiltX + (s.hovered ? -s.pointerY * 0.22 : 0);

      panda.position.x = damp(panda.position.x, targetX, 8, dt);
      panda.position.y = damp(panda.position.y, targetY, 10, dt);
      panda.position.z = damp(panda.position.z, targetZ, 8, dt);
      panda.rotation.x = damp(panda.rotation.x, targetPandaRotX, 7, dt);
      panda.rotation.y = damp(panda.rotation.y, targetRotY, 8, dt);
      panda.rotation.z = damp(panda.rotation.z, targetPandaRotZ, 7, dt);

      // Blanket breathes gently with the sick panda
      blanketProp.scale.y = 1 + breath * 0.025;

      // Apply squash-and-stretch + breathing to torso
      const invSqrt = 1 / Math.sqrt(squashY);
      torsoGroup.scale.set(
        breathScale * invSqrt,
        squashY * (1 + breath * 0.012),
        breathScale * invSqrt
      );
      torsoGroup.rotation.x = damp(torsoGroup.rotation.x, targetBodyTiltX, 7, dt);

      // Head with slight phase lag for natural weight
      headGroup.rotation.y = damp(headGroup.rotation.y, targetHeadRotY, 9, dt);
      headGroup.rotation.x = damp(headGroup.rotation.x, targetHeadRotX, 9, dt);
      headGroup.rotation.z = damp(headGroup.rotation.z, targetHeadTiltZ, 7, dt);

      // Smooth damped arms
      leftArm.rotation.z = damp(leftArm.rotation.z, targetLeftArmZ, 9, dt);
      leftArm.rotation.x = damp(leftArm.rotation.x, targetLeftArmX, 9, dt);
      rightArm.rotation.z = damp(rightArm.rotation.z, targetRightArmZ, 9, dt);
      rightArm.rotation.x = damp(rightArm.rotation.x, targetRightArmX, 9, dt);

      // Eye pupil tracking
      const pxOffset = s.hovered ? s.pointerX * 0.03 : 0;
      const pyOffset = s.hovered ? s.pointerY * 0.024 : 0;
      leftEye.pupil.position.x = damp(leftEye.pupil.position.x, -0.26 + pxOffset, 14, dt);
      leftEye.pupil.position.y = damp(leftEye.pupil.position.y, 0.1 + pyOffset, 14, dt);
      rightEye.pupil.position.x = damp(rightEye.pupil.position.x, 0.26 + pxOffset, 14, dt);
      rightEye.pupil.position.y = damp(rightEye.pupil.position.y, 0.1 + pyOffset, 14, dt);

      // Randomized natural blinking (sleepy half-closed eyes when sick)
      if (t >= nextBlinkAt) {
        nextBlinkAt = t + 2.4 + Math.random() * 2.4;
      }
      const timeSinceBlink = nextBlinkAt - t;
      const isBlinking = timeSinceBlink > 2.25 && timeSinceBlink < 2.38;
      const openScale = s.condition === "sick" ? 0.35 : 1;
      blinkAmount = damp(blinkAmount, isBlinking ? 0.1 : openScale, 24, dt);
      leftEye.eyeWhite.scale.y = blinkAmount;
      rightEye.eyeWhite.scale.y = blinkAmount;
      leftEye.pupil.scale.y = blinkAmount;
      rightEye.pupil.scale.y = blinkAmount;

      // Feet gentle spring on hop
      const legKick = pokeHop > 0.05 ? Math.sin(t * 16) * 0.22 : 0;
      leftLeg.rotation.x = damp(leftLeg.rotation.x, legKick, 12, dt);
      rightLeg.rotation.x = damp(rightLeg.rotation.x, -legKick, 12, dt);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      canvasEl.removeEventListener("pointermove", onCanvasPointerMove);
      canvasEl.removeEventListener("pointerdown", onCanvasPointerDown);
      window.removeEventListener("pointerup", onCanvasPointerUp);
      canvasEl.removeEventListener("click", onCanvasClick);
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
      <div className="flex h-[340px] w-full flex-col items-center justify-center rounded-3xl bg-mint-soft p-6 text-center">
        <p className="text-4xl">🐼</p>
        <p className="mt-2 text-sm font-semibold text-ink-950">
          {userName ? `Panda ${userName}` : "Avatar Panda"} (
          {gender === "female" ? "Betina" : "Jantan"})
        </p>
        <p className="mt-1 text-xs text-ink-600">
          Browser tidak mendukung WebGL 3D.
        </p>
      </div>
    );
  }

  return (
    <div
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      aria-label="Avatar Panda 3D interaktif — arahkan kursor, geser untuk memutar, atau klik bagian tubuh panda"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          stateRef.current.pokeTime = performance.now() / 1000;
          handleClick();
        }
      }}
      className={`group relative flex h-[340px] w-full select-none items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-mint-soft via-white to-brand-soft/60 ring-1 ring-ink-100 transition-shadow hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:h-[380px] ${
        hitZone !== "none" ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
      }`}
    >
      {/* Speech Bubble on Hover / Click */}
      {(hovered || bubbleText) && (
        <div
          className={`pointer-events-none absolute top-4 left-1/2 z-10 max-w-[85%] -translate-x-1/2 rounded-2xl bg-white/95 px-4 py-2 text-center text-xs font-medium text-ink-900 shadow-card ring-1 ring-ink-100 backdrop-blur transition-all duration-200 ${
            hovered ? "opacity-100 translate-y-0" : "opacity-90 translate-y-0"
          }`}
        >
          {bubbleText || pickLine(condition, hitZone)}
        </div>
      )}

      {/* 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Subtle interaction hint */}
      <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-ink-500 ring-1 ring-ink-100 backdrop-blur">
        Sentuh bagian panda, klik, atau geser untuk memutar 3D
      </span>
    </div>
  );
}
