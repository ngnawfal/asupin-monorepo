import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  createFurGeometry,
  createFurMesh,
  createFurSet,
  createFurShared,
  vnoise,
  type FurShared,
  type FurShellRef,
} from "./fur";
import { smoothstep } from "./springs";
import { makeContactShadowTexture, makeFabricBumpTexture } from "./textures";

export const FLOOR_Y = -0.92;

export interface EyeRig {
  /** Positioned on the head surface; scale.y is the blink. */
  root: THREE.Group;
  /** Gaze rotation (iris slides around the sclera). */
  look: THREE.Group;
  brow: THREE.Group;
  lash: THREE.Group;
}

export interface PandaRigOptions {
  shells: number;
}

export interface PandaMaterials {
  outfit: THREE.MeshPhysicalMaterial;
  accentSolid: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
}

export interface PandaRig {
  root: THREE.Group;
  pivot: THREE.Group;
  panda: THREE.Group;
  /** Rotation-only group: leans the whole upper body (head and arms follow). */
  torso: THREE.Group;
  /** Scaled for breathing / jiggle; carries belly, tail, arms and outfits. */
  chest: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  tail: THREE.Group;
  leftEye: EyeRig;
  rightEye: EyeRig;
  mouthHappy: THREE.Group;
  mouthSad: THREE.Group;
  accessories: {
    cap: THREE.Group;
    ribbon: THREE.Group;
    crown: THREE.Group;
    headband: THREE.Group;
    roundGlasses: THREE.Group;
    coolGlasses: THREE.Group;
    bowtie: THREE.Group;
    skirt: THREE.Group;
    scarf: THREE.Group;
  };
  props: {
    bamboo: THREE.Group;
    wallet: THREE.Group;
    bowl: THREE.Group;
    pillow: THREE.Group;
    blanket: THREE.Group;
    icePack: THREE.Group;
    thermometer: THREE.Group;
  };
  mats: PandaMaterials;
  fur: FurShared;
  contactShadow: THREE.Mesh;
  pickTargets: THREE.Object3D[];
  /** Shiny materials that get their own (stronger) environment reflection. */
  glossy: THREE.MeshStandardMaterial[];
  setFurDetail: (level: number) => void;
  dispose: () => void;
}

// --- Head surface helpers (head-local coordinates) -------------------------------------
const HX = 0.84;
const HYU = 0.7;
const HYL = 0.68;
const HZ = 0.76;

function headPoint(x: number, y: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const hy = y > 0 ? HYU : HYL;
  const t = Math.max(0, 1 - (x / HX) ** 2 - (y / hy) ** 2);
  const z = HZ * Math.sqrt(t);
  const n = new THREE.Vector3(x / (HX * HX), y / (hy * hy), z / (HZ * HZ)).normalize();
  return { p: new THREE.Vector3(x, y, z), n };
}

const MUZZLE = { cx: 0, cy: -0.19, cz: 0.56, rx: 0.29, ry: 0.22, rz: 0.27 };
function muzzleZ(x: number, y: number): number {
  const t = Math.max(
    0,
    1 - ((x - MUZZLE.cx) / MUZZLE.rx) ** 2 - ((y - MUZZLE.cy) / MUZZLE.ry) ** 2
  );
  return MUZZLE.cz + MUZZLE.rz * Math.sqrt(t);
}

const EYE_X = 0.29;
const EYE_Y = 0.05;

/** Slanted teardrop eye patch: 1 inside, soft fuzzy edge, front of the face only. */
function eyePatchMask(pos: THREE.Vector3, dir: THREE.Vector3): number {
  if (dir.z < 0.1) return 0;
  const u = Math.abs(pos.x) - EYE_X;
  const v = pos.y - (EYE_Y - 0.005);
  const theta = 0.58;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const a = u * c - v * s; // along the patch (outer-lower is +)
  const b = u * s + v * c;
  const A = 0.31;
  const B = 0.205 * (0.82 + 0.3 * THREE.MathUtils.clamp(a / A, -1, 1));
  const sdf = Math.sqrt((a / A) ** 2 + (b / B) ** 2);
  const edge = sdf + (vnoise(pos.x * 4, pos.y * 4, pos.z * 4) - 0.5) * 0.14;
  return (1 - smoothstep(0.78, 1.18, edge)) * smoothstep(0.1, 0.38, dir.z);
}

function cheekBlush(pos: THREE.Vector3, dir: THREE.Vector3): number {
  if (dir.z < 0.1) return 0;
  const d = Math.sqrt(((Math.abs(pos.x) - 0.52) / 0.2) ** 2 + ((pos.y + 0.17) / 0.12) ** 2);
  return (1 - smoothstep(0.35, 1.0, d)) * smoothstep(0.1, 0.4, dir.z);
}

/** Short fur right around the eyes so the glossy eyeballs are never veiled by strands. */
function headFurLen(pos: THREE.Vector3, dir: THREE.Vector3): number {
  if (dir.z < 0.1) return 1;
  const d = Math.hypot(Math.abs(pos.x) - EYE_X, (pos.y - EYE_Y) * 1.1);
  return 0.18 + 0.82 * smoothstep(0.1, 0.3, d);
}

function ellipsoid(rx: number, ry: number, rz: number) {
  return (dir: THREE.Vector3, out: THREE.Vector3) => {
    out.set(dir.x * rx, dir.y * ry, dir.z * rz);
  };
}

function tube(points: [number, number, number][], radius: number, mat: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 20, radius, 6, false), mat);
}

export function createPandaRig(opts: PandaRigOptions): PandaRig {
  const fur = createFurShared();
  const shellRegistry: FurShellRef[] = [];
  const bigSet = createFurSet(fur, opts.shells, 0.05);
  const smallSet = createFurSet(fur, Math.max(2, Math.ceil(opts.shells * 0.6)), 0.032);

  const fabricBump = makeFabricBumpTexture();
  const sheenWhite = new THREE.Color(0.45, 0.45, 0.45);

  // ---------------------------------------------------------------------------------
  // Materials (non-fur)
  // ---------------------------------------------------------------------------------
  const cloth = (color: number, roughness = 0.78) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness,
      specularIntensity: 0.35,
      sheen: 0.2,
      sheenRoughness: 0.6,
      sheenColor: sheenWhite,
      bumpMap: fabricBump,
      bumpScale: 1.2,
    });
  const outfitMat = cloth(0x1b7a56, 0.72);
  const limeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4f36a,
    roughness: 0.6,
    specularIntensity: 0.4,
    sheen: 0.2,
    sheenColor: sheenWhite,
  });
  const brandGreenMat = cloth(0x1b7a56, 0.74);
  const linenMat = cloth(0xfafaf7, 0.85);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2b134, roughness: 0.28, metalness: 0.95 });
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xef7656, roughness: 0.45 });
  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x8b5a2b,
    roughness: 0.55,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
  });
  const leatherDarkMat = new THREE.MeshPhysicalMaterial({ color: 0x6b421c, roughness: 0.6 });
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f4fa,
    roughness: 0.3,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
  });
  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbfbf8,
    roughness: 0.3,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    side: THREE.DoubleSide,
  });
  const glassFrameMat = new THREE.MeshStandardMaterial({ color: 0x18201b, roughness: 0.3, metalness: 0.4 });
  const coolLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.9,
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1511,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
  const accentSolid = new THREE.MeshStandardMaterial({ color: 0x16221c, roughness: 0.6 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.25 });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0x140d0a,
    roughness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0x8f686b, roughness: 0.9 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0xe6d6d1, roughness: 0.8 });
  const thermMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f7f8, roughness: 0.2, clearcoat: 1 });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: makeContactShadowTexture(),
    color: 0x0b2418,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    toneMapped: false,
  });

  // ---------------------------------------------------------------------------------
  // Scene graph
  // ---------------------------------------------------------------------------------
  const root = new THREE.Group();

  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = FLOOR_Y + 0.004;
  contactShadow.renderOrder = -1;
  root.add(contactShadow);

  // Scale pivot lives on the floor so squash & stretch never sinks the feet.
  const pivot = new THREE.Group();
  pivot.position.y = FLOOR_Y;
  root.add(pivot);
  const panda = new THREE.Group();
  panda.position.y = -FLOOR_Y;
  pivot.add(panda);

  // --- Torso -------------------------------------------------------------------------
  const torso = new THREE.Group();
  torso.userData.zone = "belly";
  panda.add(torso);
  const chest = new THREE.Group();
  chest.userData.zone = "belly";
  torso.add(chest);

  const torsoGeo = createFurGeometry({
    segments: [64, 44],
    shape: (d, o) => {
      const taper = 1 - 0.2 * smoothstep(-0.1, 1, d.y);
      const sag = d.y < 0 ? 0.86 : 0.93;
      o.set(d.x * 0.88 * taper, d.y * sag, d.z * 0.82 * taper);
    },
    mask: (p) => {
      const n = (vnoise(p.x * 6, p.y * 6, p.z * 6) - 0.5) * 0.14;
      return smoothstep(0.14, 0.4, p.y + n);
    },
  });
  const belly = createFurMesh(torsoGeo, bigSet, shellRegistry);
  belly.position.y = 0.02;
  belly.userData.zone = "belly";
  chest.add(belly);

  const tail = new THREE.Group();
  tail.position.set(0, -0.3, -0.72);
  const tailMesh = createFurMesh(
    createFurGeometry({ segments: [28, 20], shape: ellipsoid(0.2, 0.2, 0.22) }),
    smallSet,
    shellRegistry
  );
  tailMesh.position.z = -0.06;
  tail.add(tailMesh);
  chest.add(tail);

  // --- Legs --------------------------------------------------------------------------
  const thighGeo = createFurGeometry({
    segments: [32, 22],
    shape: ellipsoid(0.29, 0.33, 0.3),
    mask: () => 1,
  });
  const footGeo = createFurGeometry({
    segments: [32, 22],
    shape: ellipsoid(0.26, 0.17, 0.34),
    mask: () => 1,
  });
  const padGeo = new THREE.SphereGeometry(1, 20, 14);
  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.52, 0.14);
    leg.userData.zone = "foot";
    const thigh = createFurMesh(thighGeo, bigSet, shellRegistry);
    thigh.userData.zone = "foot";
    leg.add(thigh);
    const foot = createFurMesh(footGeo, smallSet, shellRegistry);
    foot.position.set(0, -0.23, 0.13);
    foot.userData.zone = "foot";
    leg.add(foot);
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.scale.set(0.15, 0.05, 0.17);
    pad.position.set(0, -0.255, 0.24);
    pad.userData.zone = "foot";
    leg.add(pad);
    return leg;
  };
  const leftLeg = makeLeg(-0.42);
  const rightLeg = makeLeg(0.42);
  panda.add(leftLeg, rightLeg);

  // --- Arms --------------------------------------------------------------------------
  const armGeo = createFurGeometry({
    segments: [32, 24],
    shape: (d, o) => {
      const r = 0.205 * (1 + 0.1 * d.y);
      o.set(d.x * r, d.y * 0.46, d.z * (r + 0.015));
    },
    mask: () => 1,
  });
  const makeArm = (side: -1 | 1) => {
    const pivotG = new THREE.Group();
    pivotG.position.set(side * 0.76, 0.52, 0.06);
    pivotG.userData.zone = "arm";
    pivotG.userData.side = side;
    const armMesh = createFurMesh(armGeo, bigSet, shellRegistry);
    armMesh.position.set(side * 0.13, -0.3, 0.1);
    armMesh.rotation.z = side * 0.34;
    armMesh.rotation.x = -0.12;
    armMesh.userData.zone = "arm";
    pivotG.add(armMesh);
    return pivotG;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  chest.add(leftArm, rightArm);

  // --- Head --------------------------------------------------------------------------
  const head = new THREE.Group();
  head.position.set(0, 1.12, 0.08);
  head.userData.zone = "head";
  torso.add(head);

  const headGeo = createFurGeometry({
    segments: [88, 62],
    shape: (d, o) => {
      const jowl = 1 + 0.06 * smoothstep(0.3, -0.5, d.y);
      o.set(d.x * HX * jowl, d.y * (d.y > 0 ? HYU : HYL), d.z * HZ);
    },
    mask: eyePatchMask,
    blush: cheekBlush,
    furLen: headFurLen,
  });
  const headMesh = createFurMesh(headGeo, bigSet, shellRegistry);
  headMesh.userData.zone = "head";
  head.add(headMesh);

  const earGeo = createFurGeometry({
    segments: [28, 20],
    shape: ellipsoid(0.27, 0.25, 0.15),
    mask: () => 1,
    // Short fur on the front face so the inner-ear shading shows through.
    furLen: (_p, d) => 1 - 0.8 * smoothstep(0.35, 0.75, d.z),
  });
  const makeEar = (side: -1 | 1) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.58, 0.5, -0.04);
    ear.rotation.z = -side * 0.5;
    ear.rotation.y = side * 0.18;
    const mesh = createFurMesh(earGeo, smallSet, shellRegistry);
    mesh.position.y = 0.2;
    mesh.userData.zone = "head";
    ear.add(mesh);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), earInnerMat);
    inner.scale.set(0.1, 0.12, 0.03);
    inner.position.set(0, 0.18, 0.14);
    ear.add(inner);
    return ear;
  };
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);
  head.add(leftEar, rightEar);

  const muzzle = createFurMesh(
    createFurGeometry({
      segments: [36, 26],
      shape: ellipsoid(MUZZLE.rx, MUZZLE.ry, MUZZLE.rz),
      furLen: () => 0.5,
    }),
    smallSet,
    shellRegistry
  );
  muzzle.position.set(MUZZLE.cx, MUZZLE.cy, MUZZLE.cz);
  muzzle.userData.zone = "head";
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), noseMat);
  nose.scale.set(0.115, 0.078, 0.07);
  nose.position.set(0, -0.085, muzzleZ(0, -0.085) + 0.03);
  nose.rotation.x = 0.25;
  head.add(nose);

  const mouthZ = (x: number, y: number) => muzzleZ(x, y) + 0.035;
  const mk = (pts: [number, number][]) =>
    tube(pts.map(([x, y]) => [x, y, mouthZ(x, y)] as [number, number, number]), 0.011, accentSolid);
  const mouthHappy = new THREE.Group();
  mouthHappy.add(
    mk([[0, -0.135], [0, -0.175], [0, -0.2]]),
    mk([[0, -0.2], [0.035, -0.235], [0.085, -0.243], [0.125, -0.215]]),
    mk([[0, -0.2], [-0.035, -0.235], [-0.085, -0.243], [-0.125, -0.215]])
  );
  const mouthSad = new THREE.Group();
  mouthSad.add(
    mk([[0, -0.135], [0, -0.18], [0, -0.215]]),
    mk([[0, -0.215], [0.045, -0.228], [0.09, -0.255], [0.115, -0.29]]),
    mk([[0, -0.215], [-0.045, -0.228], [-0.09, -0.255], [-0.115, -0.29]])
  );
  head.add(mouthHappy, mouthSad);

  // --- Eyes --------------------------------------------------------------------------
  const sclGeo = new THREE.SphereGeometry(0.077, 24, 18);
  const irisGeo = new THREE.SphereGeometry(0.066, 24, 18);
  const glintBig = new THREE.SphereGeometry(0.0185, 12, 10);
  const glintSmall = new THREE.SphereGeometry(0.0095, 10, 8);
  const makeEye = (side: -1 | 1): EyeRig => {
    const { p, n } = headPoint(side * EYE_X, EYE_Y);
    const eyeRoot = new THREE.Group();
    eyeRoot.position.copy(p).addScaledVector(n, 0.03);
    eyeRoot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const look = new THREE.Group();
    look.add(new THREE.Mesh(sclGeo, scleraMat));
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.z = 0.026;
    look.add(iris);
    const g1 = new THREE.Mesh(glintBig, glintMat);
    g1.position.set(-0.024, 0.03, 0.082);
    const g2 = new THREE.Mesh(glintSmall, glintMat);
    g2.position.set(0.026, -0.026, 0.078);
    look.add(g1, g2);
    eyeRoot.add(look);
    head.add(eyeRoot);

    // Brow (boys) and lash flick (girls) hang on the white forehead / patch rim.
    const browP = headPoint(side * 0.31, 0.345);
    const browOrient = new THREE.Group();
    browOrient.position.copy(browP.p).addScaledVector(browP.n, 0.03);
    browOrient.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), browP.n);
    // `brow` is the roll group the controller animates for expressions.
    const brow = new THREE.Group();
    const browGeo = new THREE.CapsuleGeometry(0.02, 0.12, 6, 10);
    browGeo.rotateZ(Math.PI / 2);
    brow.add(new THREE.Mesh(browGeo, accentSolid));
    browOrient.add(brow);
    head.add(browOrient);

    const lashP = headPoint(side * 0.45, 0.17);
    const lash = new THREE.Group();
    lash.position.copy(lashP.p).addScaledVector(lashP.n, 0.03);
    lash.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), lashP.n);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.07, 4, 6), accentSolid);
      const theta = -side * (0.45 + i * 0.4);
      l.rotation.z = theta;
      l.position.set(-Math.sin(theta) * 0.05, Math.cos(theta) * 0.05, 0);
      lash.add(l);
    }
    head.add(lash);
    return { root: eyeRoot, look, brow, lash };
  };
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);

  // --- Outfits -----------------------------------------------------------------------
  const bowtie = new THREE.Group();
  bowtie.position.set(0, 0.36, 0.7);
  const bowWing = new THREE.ConeGeometry(0.115, 0.22, 16);
  const bowL = new THREE.Mesh(bowWing, outfitMat);
  bowL.rotation.z = -Math.PI / 2;
  bowL.position.x = -0.105;
  const bowR = new THREE.Mesh(bowWing, outfitMat);
  bowR.rotation.z = Math.PI / 2;
  bowR.position.x = 0.105;
  const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 12), limeMat);
  bowtie.add(bowL, bowR, bowCenter);
  chest.add(bowtie);

  const skirt = new THREE.Group();
  const skirtBody = new THREE.Mesh(new THREE.CylinderGeometry(0.97, 1.16, 0.46, 56, 1, false), outfitMat);
  skirtBody.castShadow = true;
  skirtBody.receiveShadow = true;
  const skirtWaist = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.055, 12, 56), limeMat);
  skirtWaist.rotation.x = Math.PI / 2;
  skirtWaist.position.y = 0.23;
  const skirtHem = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.04, 10, 56), linenMat);
  skirtHem.rotation.x = Math.PI / 2;
  skirtHem.position.y = -0.23;
  skirt.add(skirtBody, skirtWaist, skirtHem);
  skirt.scale.set(1, 1, 0.9);
  skirt.position.set(0, -0.36, 0.02);
  chest.add(skirt);

  const scarf = new THREE.Group();
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.13, 18, 56), outfitMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.scale.set(1.0, 0.96, 1);
  scarfRing.position.set(0, 0.4, 0.02);
  scarfRing.castShadow = true;
  const scarfTail = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.44, 0.09, 3, 0.03), outfitMat);
  scarfTail.position.set(0.22, 0.08, 0.84);
  scarfTail.rotation.z = 0.18;
  scarfTail.rotation.x = -0.25;
  scarfTail.castShadow = true;
  scarf.add(scarfRing, scarfTail);
  chest.add(scarf);

  // --- Head accessories --------------------------------------------------------------
  const cap = new THREE.Group();
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    outfitMat
  );
  capDome.scale.set(1.05, 0.85, 1.08);
  capDome.castShadow = true;
  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 12), limeMat);
  capButton.position.y = 0.39;
  const capVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.04, 28, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
    limeMat
  );
  capVisor.position.set(0, 0.03, 0.28);
  capVisor.rotation.x = 0.16;
  capVisor.castShadow = true;
  cap.add(capDome, capButton, capVisor);
  cap.position.set(0, 0.54, 0.04);
  cap.scale.setScalar(1.06);
  cap.rotation.x = -0.14;
  head.add(cap);

  const ribbon = new THREE.Group();
  ribbon.position.set(0.44, 0.66, 0.24);
  ribbon.rotation.z = -0.35;
  ribbon.scale.setScalar(1.22);
  const ribWing = new THREE.ConeGeometry(0.12, 0.23, 16);
  const ribL = new THREE.Mesh(ribWing, outfitMat);
  ribL.rotation.z = -Math.PI / 2;
  ribL.position.x = -0.105;
  const ribR = new THREE.Mesh(ribWing, outfitMat);
  ribR.rotation.z = Math.PI / 2;
  ribR.position.x = 0.105;
  const ribKnot = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), limeMat);
  ribbon.add(ribL, ribR, ribKnot);
  head.add(ribbon);

  const crown = new THREE.Group();
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.16, 20), goldMat);
  crownBase.castShadow = true;
  crown.add(crownBase);
  const spikeGeo = new THREE.ConeGeometry(0.065, 0.16, 10);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(spikeGeo, goldMat);
    spike.position.set(Math.cos(a) * 0.21, 0.14, Math.sin(a) * 0.21);
    crown.add(spike);
  }
  crown.position.set(0, 0.7, 0.04);
  head.add(crown);

  const headband = new THREE.Group();
  const bandMesh = new THREE.Mesh(new THREE.TorusGeometry(0.71, 0.06, 14, 48), outfitMat);
  bandMesh.scale.set(1.07, 0.99, 1);
  bandMesh.position.set(0, 0.3, 0.02);
  bandMesh.rotation.x = Math.PI / 2 - 0.18;
  headband.add(bandMesh);
  head.add(headband);

  // --- Eyewear -----------------------------------------------------------------------
  const roundGlasses = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(0.148, 0.02, 12, 36);
  const gRingL = new THREE.Mesh(ringGeo, glassFrameMat);
  gRingL.position.set(-EYE_X, EYE_Y + 0.01, 0.82);
  const gRingR = new THREE.Mesh(ringGeo, glassFrameMat);
  gRingR.position.set(EYE_X, EYE_Y + 0.01, 0.82);
  const gBridge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.025), glassFrameMat);
  gBridge.position.set(0, EYE_Y + 0.03, 0.83);
  roundGlasses.add(gRingL, gRingR, gBridge);
  head.add(roundGlasses);

  const coolGlasses = new THREE.Group();
  const lensGeo = new RoundedBoxGeometry(0.29, 0.19, 0.04, 3, 0.04);
  const cLensL = new THREE.Mesh(lensGeo, coolLensMat);
  cLensL.position.set(-EYE_X, EYE_Y + 0.01, 0.83);
  const cLensR = new THREE.Mesh(lensGeo, coolLensMat);
  cLensR.position.set(EYE_X, EYE_Y + 0.01, 0.83);
  const cBridge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.04), glassFrameMat);
  cBridge.position.set(0, EYE_Y + 0.06, 0.83);
  coolGlasses.add(cLensL, cLensR, cBridge);
  head.add(coolGlasses);

  // --- Condition props ---------------------------------------------------------------
  const bamboo = new THREE.Group();
  const bambooMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f9b62,
    roughness: 0.45,
    clearcoat: 0.4,
    clearcoatRoughness: 0.35,
  });
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.3, 16), bambooMat);
    seg.position.y = -0.3 + i * 0.31;
    const node = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 16), brandGreenMat);
    node.rotation.x = Math.PI / 2;
    node.position.y = -0.15 + i * 0.31;
    bamboo.add(seg, node);
  }
  const leafGeo = new THREE.SphereGeometry(0.11, 16, 10);
  const leaf1 = new THREE.Mesh(leafGeo, limeMat);
  leaf1.scale.set(1.9, 0.38, 0.5);
  leaf1.position.set(0.14, 0.4, 0);
  leaf1.rotation.z = 0.5;
  const leaf2 = new THREE.Mesh(leafGeo, limeMat);
  leaf2.scale.set(1.7, 0.36, 0.5);
  leaf2.position.set(-0.13, 0.3, 0.02);
  leaf2.rotation.z = -0.5;
  bamboo.add(leaf1, leaf2);
  bamboo.position.set(0.28, -0.22, 0.36);
  bamboo.rotation.z = -0.28;
  rightArm.add(bamboo);

  const wallet = new THREE.Group();
  const walletBody = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.24, 0.11, 4, 0.03), leatherMat);
  walletBody.castShadow = true;
  const walletFlap = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.11, 0.05, 3, 0.02), leatherDarkMat);
  walletFlap.position.set(0, 0.14, 0.05);
  walletFlap.rotation.x = -0.5;
  wallet.add(walletBody, walletFlap);
  wallet.position.set(-0.28, -0.36, 0.38);
  leftArm.add(wallet);

  const bowl = new THREE.Group();
  const bowlProfile = [
    [0.001, 0.0],
    [0.2, 0.0],
    [0.27, 0.03],
    [0.35, 0.1],
    [0.4, 0.19],
    [0.415, 0.25],
    [0.395, 0.255],
    [0.375, 0.2],
    [0.31, 0.11],
    [0.22, 0.06],
    [0.001, 0.05],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bowlMesh = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 40), ceramicMat);
  bowlMesh.castShadow = true;
  const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.028, 12, 40), brandGreenMat);
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 0.253;
  bowl.add(bowlMesh, bowlRim);
  bowl.position.set(0, FLOOR_Y, 1.08);
  root.add(bowl);

  // Sick: side-sleeping on a pillow under a blanket.
  const pillow = new THREE.Group();
  const pillowGeo = new THREE.SphereGeometry(1, 56, 36);
  {
    const pos = pillowGeo.getAttribute("position") as THREE.BufferAttribute;
    const e = 0.62;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const sx = Math.sign(x) * Math.abs(x) ** e;
      const sz = Math.sign(z) * Math.abs(z) ** e;
      const sy = Math.sign(y) * Math.abs(y) ** 0.8;
      const puff = 1 - 0.45 * (sx * sx + sz * sz) * 0.5;
      pos.setXYZ(i, sx * 0.64, sy * 0.24 * puff, sz * 0.8);
    }
    pillowGeo.computeVertexNormals();
  }
  const pillowMesh = new THREE.Mesh(pillowGeo, linenMat);
  pillowMesh.castShadow = true;
  pillowMesh.receiveShadow = true;
  pillow.add(pillowMesh);
  pillow.position.set(-0.96, FLOOR_Y + 0.16, 0.08);
  root.add(pillow);

  const blanket = new THREE.Group();
  const blanketGeo = new THREE.CylinderGeometry(1.06, 1.02, 1.48, 72, 28, false, 0, Math.PI);
  {
    const pos = blanketGeo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z) || 1;
      const w =
        (vnoise(x * 2.1 + 3, y * 1.7, z * 2.1) - 0.5) * 0.15 +
        (vnoise(x * 5 + 9, y * 4, z * 5) - 0.5) * 0.05 +
        Math.sin(y * 6.5 + x * 2) * 0.02;
      pos.setXYZ(i, x + (x / r) * w, y, z + (z / r) * w);
    }
    blanketGeo.computeVertexNormals();
  }
  const blanketBody = new THREE.Mesh(blanketGeo, brandGreenMat);
  blanketBody.rotation.z = Math.PI / 2;
  blanketBody.scale.set(1.26, 1, 1.1);
  blanketBody.position.set(0, 0.01, 0);
  blanketBody.castShadow = true;
  blanketBody.receiveShadow = true;
  const blanketCuff = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.095, 16, 48, Math.PI), linenMat);
  blanketCuff.rotation.y = Math.PI / 2;
  blanketCuff.position.set(-0.72, 0.03, 0);
  blanketCuff.scale.set(1.1, 1.26, 1);
  blanketCuff.castShadow = true;
  const blanketStripe = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.032, 10, 48, Math.PI), limeMat);
  blanketStripe.rotation.y = Math.PI / 2;
  blanketStripe.position.set(-0.5, 0.03, 0);
  blanketStripe.scale.set(1.1, 1.26, 1);
  blanket.add(blanketBody, blanketCuff, blanketStripe);
  blanket.position.set(0.38, FLOOR_Y, 0.08);
  root.add(blanket);

  const icePack = new THREE.Group();
  const packBag = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.16, 0.14, 4, 0.05), iceMat);
  packBag.castShadow = true;
  const packStrip = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.05, 0.15, 2, 0.02), coralMat);
  packStrip.position.y = 0.02;
  icePack.add(packBag, packStrip);
  icePack.position.set(0, 0.46, 0.64);
  icePack.rotation.x = -0.5;
  head.add(icePack);

  const thermometer = new THREE.Group();
  const thermStick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.4, 14), thermMat);
  thermStick.rotation.z = Math.PI / 2;
  thermStick.rotation.y = -0.35;
  const thermTip = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), coralMat);
  thermTip.position.set(-0.19, 0, 0.06);
  thermometer.add(thermStick, thermTip);
  thermometer.position.set(0.2, -0.24, 0.9);
  head.add(thermometer);

  // Everything starts folded away; the controller scales props in.
  for (const g of [bamboo, wallet, bowl, pillow, blanket, icePack, thermometer]) {
    g.scale.setScalar(0.0001);
  }

  const pickTargets: THREE.Object3D[] = [head, torso, leftLeg, rightLeg];
  const glossy = [
    noseMat,
    irisMat,
    scleraMat,
    ceramicMat,
    coolLensMat,
    goldMat,
    iceMat,
    thermMat,
    bambooMat,
    leatherMat,
    glassFrameMat,
  ];

  const setFurDetail = (level: number) => {
    for (const { mesh, index } of shellRegistry) {
      mesh.visible = level <= 0 ? true : level === 1 ? index % 2 === 1 : index % 3 === 2;
    }
  };

  const dispose = () => {
    const seen = new Set<unknown>();
    const disposeMaterial = (m: THREE.Material) => {
      if (seen.has(m)) return;
      seen.add(m);
      for (const v of Object.values(m)) {
        if (v && (v as THREE.Texture).isTexture && !seen.has(v)) {
          seen.add(v);
          (v as THREE.Texture).dispose();
        }
      }
      m.dispose();
    };
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry && !seen.has(mesh.geometry)) {
        seen.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const mat = mesh.material;
      if (mat) (Array.isArray(mat) ? mat : [mat]).forEach(disposeMaterial);
    });
    // Materials that are only reachable through shared sets / unused variants.
    [bigSet, smallSet].forEach((s) => {
      disposeMaterial(s.base);
      s.shells.forEach(disposeMaterial);
    });
    fabricBump.dispose();
  };

  return {
    root,
    pivot,
    panda,
    torso,
    chest,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEar,
    rightEar,
    tail,
    leftEye,
    rightEye,
    mouthHappy,
    mouthSad,
    accessories: { cap, ribbon, crown, headband, roundGlasses, coolGlasses, bowtie, skirt, scarf },
    props: { bamboo, wallet, bowl, pillow, blanket, icePack, thermometer },
    mats: { outfit: outfitMat, accentSolid, contactShadow: contactShadowMat },
    fur,
    contactShadow,
    pickTargets,
    glossy,
    setFurDetail,
    dispose,
  };
}
