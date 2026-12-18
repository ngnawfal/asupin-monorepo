import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createPandaRig, FLOOR_Y } from "./rig";
import { Spring, clamp, damp, smoothstep } from "./springs";
import type {
  HitZone,
  PandaActionType,
  PandaController,
  PandaHooks,
  PandaLive,
} from "./types";

const TAU = Math.PI * 2;
const FOV = 32;
const TAN_HALF = Math.tan((FOV * Math.PI) / 360);

interface Frame {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

/** World-space boxes (floor at FLOOR_Y) the camera must keep inside the safe area. */
const FRAME_STAND: Frame = { cx: 0, cy: 0.62, w: 3.0, h: 3.25 };
const FRAME_SIT: Frame = { cx: 0, cy: 0.42, w: 3.1, h: 3.6 };
const FRAME_LIE: Frame = { cx: -0.2, cy: -0.02, w: 3.9, h: 2.75 };

const ACTION_DURATION: Record<PandaActionType, number> = {
  jump: 1.4,
  spin: 1.5,
  wave: 2.4,
  dance: 2.6,
};

export function mountPanda(
  container: HTMLDivElement,
  live: PandaLive,
  hooks: PandaHooks
): PandaController | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }

  const canvas = renderer.domElement;
  canvas.style.cssText =
    "display:block;width:100%;height:100%;touch-action:pan-y;outline:none;-webkit-tap-highlight-color:transparent";
  container.style.touchAction = "pan-y";
  container.replaceChildren(canvas);

  let width = container.clientWidth || 600;
  let height = container.clientHeight || 500;
  const isCompact = () => width < 640 || width / height < 0.95;
  let compact = isCompact();
  const prCap = () => (compact ? 1.5 : 2);

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.55;
  renderer.shadowMap.enabled = !compact;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, prCap()));
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();

  // --- Image based lighting: a soft studio room, prefiltered once ------------------------
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  pmrem.dispose();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.2;

  const key = new THREE.DirectionalLight(0xfff3e4, 2.3);
  key.position.set(3.2, 5.2, 4.6);
  key.castShadow = !compact;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -3;
  key.shadow.camera.right = 3;
  key.shadow.camera.top = 3.4;
  key.shadow.camera.bottom = -2;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 14;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 4;
  key.shadow.intensity = 0.6;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xe4f7b4, 1.0);
  rim.position.set(-3.6, 2.8, -3.2);
  scene.add(rim);

  const fill = new THREE.HemisphereLight(0xeaf6ff, 0xc9e6d6, 1.25);
  scene.add(fill);

  // Adaptive fur: fewer shells on small / low-DPR screens, and a runtime governor below.
  const dpr = window.devicePixelRatio || 1;
  const shells = compact ? 5 : dpr < 1.25 ? 7 : 10;
  const rig = createPandaRig({ shells });
  scene.add(rig.root);
  for (const m of rig.glossy) {
    m.envMap = envTarget.texture;
    m.envMapIntensity = 0.9;
  }

  const camera = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 60);

  // ---------------------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------------------
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = reducedQuery.matches;
  const onReducedChange = () => {
    reduced = reducedQuery.matches;
  };
  reducedQuery.addEventListener("change", onReducedChange);

  let tSec = 0;
  let zone: HitZone = "none";
  let zoneSide = 1;
  let pendingPickX = Number.NaN;
  let pendingPickY = 0;

  // pointer / gaze
  let ptrX = 0;
  let ptrY = 0;
  let lastPointerT = -100;
  let wanderAt = 1.5;
  let wanderX = 0;
  let wanderY = 0;

  // drag / pinch
  const pointers = new Map<number, { x: number; y: number }>();
  let dragging = false;
  let dragId = -1;
  let downX = 0;
  let downY = 0;
  let downT = 0;
  let moved = 0;
  let lastMoveX = 0;
  let lastMoveT = 0;
  let dragYaw = 0;
  let dragPitch = 0;
  let angVel = 0;
  let spinTurns = 0;
  let pinchBase = 0;
  let pinchZoom = 1;
  let zoomTarget = 1;

  // actions / hops
  let actionType: PandaActionType | null = null;
  let actionStart = -100;
  let hopY = 0;
  let hopV = 0;
  let airborne = false;
  let hopsLeft = 0;
  let nextLaunchAt = -1;
  let hopPower = 5;

  // blink
  let nextBlinkAt = 2.4;
  let blinkPhase = -1;
  let blinkDoubleLeft = 0;
  let secondBlink = false;

  const sp = {
    px: new Spring(3, 0.85),
    py: new Spring(3.6, 0.8),
    pz: new Spring(3, 0.9),
    rotX: new Spring(3.2, 0.8),
    rotZ: new Spring(1.8, 0.8),
    yaw: new Spring(2.4, 0.72),
    squash: new Spring(4.5, 0.3, 1),
    tiltX: new Spring(4, 0.6),
    tiltZ: new Spring(4, 0.6),
    twist: new Spring(3.5, 0.7),
    belly: new Spring(5.5, 0.22),
    headX: new Spring(3.6, 0.45),
    headY: new Spring(3.2, 0.8),
    headZ: new Spring(3.6, 0.5),
    lax: new Spring(4.2, 0.4),
    laz: new Spring(4.2, 0.4),
    rax: new Spring(4.2, 0.4),
    raz: new Spring(4.2, 0.4),
    llx: new Spring(4.6, 0.5),
    llz: new Spring(4.6, 0.5),
    rlx: new Spring(4.6, 0.5),
    rlz: new Spring(4.6, 0.5),
    earL: new Spring(4.2, 0.28),
    earR: new Spring(4.2, 0.28),
    tail: new Spring(3.2, 0.25),
    eyeX: new Spring(11, 0.8),
    eyeY: new Spring(11, 0.8),
    open: new Spring(9, 1, 1),
    brow: new Spring(5, 0.8),
    hover: new Spring(5, 1),
    breath: new Spring(0.5, 1),
    camCx: new Spring(1.7, 1, FRAME_STAND.cx),
    camCy: new Spring(1.7, 1, FRAME_STAND.cy),
    camW: new Spring(1.7, 1, FRAME_STAND.w),
    camH: new Spring(1.7, 1, FRAME_STAND.h),
    zoom: new Spring(3.4, 0.9, 1),
    shW: new Spring(3, 1, 2),
    shD: new Spring(3, 1, 1.7),
    shX: new Spring(3, 1, 0),
    shA: new Spring(3, 1, 0.4),
    props: {
      bamboo: new Spring(3.4, 0.55),
      wallet: new Spring(3.4, 0.55),
      bowl: new Spring(3.4, 0.55),
      pillow: new Spring(3.4, 0.55),
      blanket: new Spring(3.4, 0.55),
      icePack: new Spring(3.4, 0.55),
      thermometer: new Spring(3.4, 0.55),
    },
  };

  const eyes = [rig.leftEye, rig.rightEye];
  const propKeys = Object.keys(rig.props) as (keyof typeof rig.props)[];
  const wants: Record<keyof typeof rig.props, boolean> = {
    bamboo: false,
    wallet: false,
    bowl: false,
    pillow: false,
    blanket: false,
    icePack: false,
    thermometer: false,
  };

  // Cached live colours so we only reparse when the customisation actually changes.
  let lastFur = "";
  let lastAccent = "";
  let lastOutfit = "";
  let lastBlush = "";
  let prevPx = 0;
  let prevPy = 0;
  let bodyVy = 0;
  let bodyVx = 0;

  // ---------------------------------------------------------------------------------------
  // Camera framing
  // ---------------------------------------------------------------------------------------
  const insets = () =>
    compact ? { top: 110, bottom: 110 } : { top: 140, bottom: 128 };

  const applyCamera = (snapshot: boolean) => {
    const fw = sp.camW.x;
    const fh = sp.camH.x;
    const { top, bottom } = snapshot ? { top: 0, bottom: 0 } : insets();
    const margin = snapshot ? 1.24 : 1.05;
    const usable = Math.max(160, height - top - bottom);
    const aspect = width / height;
    let vh = (fh * margin * height) / usable;
    vh = Math.max(vh, (fw * margin) / aspect);
    const dist = (vh / (2 * TAN_HALF)) * (snapshot ? 1 : sp.zoom.x);
    const shift = ((bottom - top) / 2 / height) * vh;
    const tx = sp.camCx.x;
    const ty = sp.camCy.x - shift;
    camera.aspect = aspect;
    camera.position.set(tx, ty + dist * 0.1, dist * 0.995);
    camera.lookAt(tx, ty, 0);
    camera.updateProjectionMatrix();
  };

  const updateFurDensity = () => {
    // Aim for ~2.6 device pixels per strand at the default framing.
    const { top, bottom } = insets();
    const usable = Math.max(160, height - top - bottom);
    const vh = Math.max((FRAME_STAND.h * 1.05 * height) / usable, (FRAME_STAND.w * 1.05) / (width / height));
    const pxPerUnit = (height * renderer.getPixelRatio()) / vh;
    rig.fur.uDensity.value = clamp(pxPerUnit / 4, 26, 90);
  };

  const resize = (w: number, h: number) => {
    width = w;
    height = h;
    compact = isCompact();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, prCap()));
    renderer.setSize(w, h, false);
    updateFurDensity();
    applyCamera(false);
  };
  updateFurDensity();
  applyCamera(false);

  // ---------------------------------------------------------------------------------------
  // Interaction
  // ---------------------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const findUp = (obj: THREE.Object3D | null, key: string): unknown => {
    while (obj) {
      if (obj.userData[key] !== undefined) return obj.userData[key];
      obj = obj.parent;
    }
    return undefined;
  };

  const pickZone = (clientX: number, clientY: number): { zone: HitZone; side: number } => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { zone: "none", side: 1 };
    ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(((clientY - rect.top) / rect.height) * 2 - 1)
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(rig.pickTargets, true);
    if (hits.length === 0) return { zone: "none", side: 1 };
    const z = (findUp(hits[0].object, "zone") as HitZone | undefined) ?? "none";
    const side = (findUp(hits[0].object, "side") as number | undefined) ?? 1;
    return { zone: z, side };
  };

  const hop = (power: number) => {
    airborne = true;
    hopV = power;
  };

  const pokeAt = (z: HitZone, side = 1) => {
    const calmK = live.condition === "sick" ? 0.6 : 1;
    if (z === "head") {
      sp.headX.kick(4.2 * calmK);
      sp.earL.kick(-6);
      sp.earR.kick(6);
      sp.squash.kick(-0.9);
    } else if (z === "arm") {
      const out = side;
      if (side < 0) sp.laz.kick(-out * 6);
      else sp.raz.kick(out * 6);
      sp.belly.kick(-0.8);
    } else if (z === "foot") {
      sp.llx.kick(6);
      sp.rlx.kick(-6);
      sp.squash.kick(-1.2);
    } else {
      sp.belly.kick(-4.2);
      sp.squash.kick(-1.4);
      sp.lax.kick(1.8);
      sp.rax.kick(1.8);
      if (!airborne && live.condition !== "sick") hop(1.6);
    }
  };

  const triggerAction = (type: PandaActionType) => {
    actionType = type;
    actionStart = tSec;
    if (type === "spin") {
      spinTurns += 1;
      hopPower = 3;
      hop(hopPower * (live.condition === "sick" ? 0.4 : 1));
    } else if (type === "jump") {
      hopsLeft = 2;
      nextLaunchAt = tSec + 0.24;
      hopPower = live.condition === "sick" ? 2.4 : 5.2;
    }
  };

  const queuePick = (x: number, y: number) => {
    pendingPickX = x;
    pendingPickY = y;
  };

  const setNormalized = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    ptrX = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -2, 2);
    ptrY = clamp(-(((e.clientY - rect.top) / rect.height) * 2 - 1), -2, 2);
    lastPointerT = tSec;
  };

  const onWindowMove = (e: PointerEvent) => setNormalized(e);

  const onPointerDown = (e: PointerEvent) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic / already released */
    }
    if (pointers.size === 1) {
      dragging = true;
      dragId = e.pointerId;
      downX = lastMoveX = e.clientX;
      downY = e.clientY;
      downT = e.timeStamp;
      lastMoveT = e.timeStamp;
      moved = 0;
      angVel = 0;
    } else if (pointers.size === 2) {
      dragging = false;
      const [a, b] = [...pointers.values()];
      pinchBase = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      pinchZoom = zoomTarget;
      moved = 99;
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    setNormalized(e);
    const p = pointers.get(e.pointerId);
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      zoomTarget = clamp(pinchZoom * (pinchBase / d), 0.5, 1.35);
      return;
    }
    if (dragging && e.pointerId === dragId) {
      const dx = e.clientX - lastMoveX;
      moved = Math.max(moved, Math.hypot(e.clientX - downX, e.clientY - downY));
      if (moved > 6) {
        const dtEv = Math.max(0.004, (e.timeStamp - lastMoveT) / 1000);
        const v = (dx * 0.011) / dtEv;
        angVel = damp(angVel, clamp(v * 0.7, -8, 8), 18, dtEv);
        dragYaw += dx * 0.011;
        dragPitch = clamp(dragPitch + (e.movementY || 0) * 0.004, -0.3, 0.35);
      }
      lastMoveX = e.clientX;
      lastMoveT = e.timeStamp;
    }
    queuePick(e.clientX, e.clientY);
  };

  const endPointer = (e: PointerEvent, cancelled: boolean) => {
    const wasDragging = dragging && e.pointerId === dragId;
    pointers.delete(e.pointerId);
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* not captured */
    }
    if (pointers.size < 2) pinchBase = 0;
    if (!wasDragging) return;
    dragging = false;
    if (e.timeStamp - lastMoveT > 90) angVel = 0;
    if (!cancelled && moved <= 6 && e.timeStamp - downT < 700) {
      const hit = pickZone(e.clientX, e.clientY);
      pokeAt(hit.zone === "none" ? "belly" : hit.zone, hit.side);
      hooks.onTap(hit.zone);
    }
  };
  const onPointerUp = (e: PointerEvent) => endPointer(e, false);
  const onPointerCancel = (e: PointerEvent) => endPointer(e, true);

  const onPointerLeave = () => {
    zone = "none";
    hooks.onZoneChange("none");
  };

  const onDoubleClick = () => {
    zoomTarget = 1;
    triggerAction("spin");
    hooks.onDoubleTap();
  };

  const onWheel = (e: WheelEvent) => {
    // Only trackpad pinch (ctrl+wheel) / cmd+wheel zooms; plain wheel scrolls the page.
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoomTarget = clamp(zoomTarget * Math.exp(e.deltaY * 0.0025), 0.5, 1.35);
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("dblclick", onDoubleClick);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("pointermove", onWindowMove, { passive: true });

  // ---------------------------------------------------------------------------------------
  // Frame update
  // ---------------------------------------------------------------------------------------
  const step = (dt: number) => {
    tSec += dt;
    const t = tSec;
    const s = live;
    const cust = s.customization;
    const calm = reduced ? 0.25 : 1;

    // Live customisation (colours reparse only on change)
    if (cust.furColor !== lastFur) {
      lastFur = cust.furColor;
      rig.fur.uFur.value.set(cust.furColor);
    }
    if (cust.accentColor !== lastAccent) {
      lastAccent = cust.accentColor;
      rig.fur.uAccent.value.set(cust.accentColor);
      rig.mats.accentSolid.color.set(cust.accentColor);
    }
    if (cust.outfitColor !== lastOutfit) {
      lastOutfit = cust.outfitColor;
      rig.mats.outfit.color.set(cust.outfitColor);
    }
    const hasBlush = cust.blushColor !== "none";
    if (hasBlush && cust.blushColor !== lastBlush) {
      lastBlush = cust.blushColor;
      rig.fur.uBlush.value.set(cust.blushColor);
    }
    const blushTarget = !hasBlush ? 0 : zone === "head" && s.hovered ? 0.95 : 0.62;
    rig.fur.uBlushAmt.value = damp(rig.fur.uBlushAmt.value, blushTarget, 8, dt);
    rig.fur.uTime.value = t;

    const isFemale = s.gender === "female";
    const a = rig.accessories;
    for (const eye of eyes) {
      eye.brow.visible = !isFemale;
      eye.lash.visible = isFemale;
    }

    const sick = s.condition === "sick";
    const breathMode = s.breathingCue !== "off";
    const activeBreath =
      s.breathingCue === "inhale" || s.breathingCue === "hold" || s.breathingCue === "exhale";

    const resolvedHead =
      cust.headAccessory === "auto" ? (isFemale ? "ribbon" : "cap") : cust.headAccessory;
    a.cap.visible = !sick && resolvedHead === "cap";
    a.ribbon.visible = resolvedHead === "ribbon";
    a.crown.visible = !sick && resolvedHead === "crown";
    a.headband.visible = !sick && resolvedHead === "headband";
    a.roundGlasses.visible = cust.eyewear === "round";
    a.coolGlasses.visible = cust.eyewear === "cool";
    const resolvedOutfit =
      cust.outfit === "auto" ? (isFemale ? "skirt" : "bowtie") : cust.outfit;
    a.bowtie.visible = resolvedOutfit === "bowtie" || resolvedOutfit === "skirt_bowtie";
    a.skirt.visible = resolvedOutfit === "skirt" || resolvedOutfit === "skirt_bowtie";
    a.scarf.visible = resolvedOutfit === "scarf";

    // Props scale in/out with a springy pop instead of snapping.
    wants.bamboo = !breathMode && s.condition === "happy";
    wants.wallet = !breathMode && s.condition === "broke";
    wants.bowl = !breathMode && s.condition === "hungry";
    wants.pillow = !breathMode && sick;
    wants.blanket = !breathMode && sick;
    wants.icePack = !breathMode && sick;
    wants.thermometer = !breathMode && sick;
    for (const k of propKeys) {
      const v = sp.props[k].step(wants[k] ? 1 : 0, dt);
      const g = rig.props[k];
      g.visible = v > 0.004;
      g.scale.setScalar(Math.max(0.0001, v));
    }
    const happyFace = breathMode || s.condition === "happy";
    rig.mouthHappy.visible = happyFace;
    rig.mouthSad.visible = !happyFace;

    // --- Breathing -----------------------------------------------------------------------
    sp.breath.tune(
      s.breathingCue === "inhale" ? 0.32 : s.breathingCue === "exhale" ? 0.24 : 0.6,
      1
    );
    const expandTarget =
      s.breathingCue === "inhale" || s.breathingCue === "hold"
        ? 0.095
        : s.breathingCue === "exhale"
          ? -0.025
          : 0;
    const breathExpand = sp.breath.step(expandTarget, dt);
    const breath = Math.sin(t * 2.2);
    const breathScale = activeBreath ? 1 + breathExpand : 1 + breath * 0.018;

    // --- Gaze ----------------------------------------------------------------------------
    const pointerActive = t - lastPointerT < 3.5;
    let gx = 0;
    let gy = 0;
    if (pointerActive) {
      const w = s.hovered ? 1 : 0.75;
      gx = clamp(ptrX, -1, 1) * w;
      gy = clamp(ptrY, -1, 1) * w;
    } else if (!reduced) {
      if (t >= wanderAt) {
        const r = Math.random();
        if (r < 0.3) {
          wanderX = 0;
          wanderY = 0;
        } else {
          wanderX = (Math.random() * 2 - 1) * 0.85;
          wanderY = (Math.random() * 2 - 1) * 0.45;
        }
        wanderAt = t + 1.4 + Math.random() * 3;
      }
      gx = wanderX;
      gy = wanderY;
    }

    // --- Hop physics ---------------------------------------------------------------------
    const anticipating = nextLaunchAt > 0 && nextLaunchAt - t < 0.22;
    if (nextLaunchAt > 0 && t >= nextLaunchAt && !airborne) {
      hop(hopPower);
      hopsLeft -= 1;
      nextLaunchAt = -1;
    }
    if (airborne) {
      hopV -= 22 * dt;
      hopY += hopV * dt;
      if (hopY <= 0 && hopV < 0) {
        const impact = -hopV;
        hopY = 0;
        hopV = 0;
        airborne = false;
        sp.squash.kick(-impact * 0.95);
        sp.belly.kick(-impact * 0.5);
        sp.earL.kick(impact * 1.6);
        sp.earR.kick(-impact * 1.6);
        sp.lax.kick(impact * 0.5);
        sp.rax.kick(impact * 0.5);
        sp.headX.kick(impact * 0.45);
        if (hopsLeft > 0) nextLaunchAt = t + 0.16;
      }
    }

    // --- Poses (targets) -----------------------------------------------------------------
    const actU = actionType ? (t - actionStart) / ACTION_DURATION[actionType] : 2;
    const actActive = actU >= 0 && actU < 1;
    if (!actActive) actionType = null;
    const actEnv = actActive ? Math.sin(actU * Math.PI) : 0;

    const weightShiftX = Math.sin(t * 1.15) * 0.035 * calm;
    let targetX = sick ? 0.26 : weightShiftX;
    let targetY = 0;
    let targetZ = 0;
    let targetPandaRotX = 0;
    let targetPandaRotZ = 0;
    let targetTiltX = 0;
    let targetTiltZ = sick ? 0 : -weightShiftX * 0.9;
    let targetTwist = Math.sin(t * 0.85) * 0.05 * calm;
    let targetHeadZ = 0;
    let targetHeadX = 0;
    let targetLeftArmZ = 0.14 + Math.sin(t * 1.8) * 0.04 * calm;
    let targetLeftArmX = Math.cos(t * 1.4) * 0.04 * calm;
    let targetRightArmZ = -0.14 - Math.sin(t * 1.8 + 0.5) * 0.04 * calm;
    let targetRightArmX = Math.cos(t * 1.4 + 0.5) * 0.04 * calm;
    let targetLeftLegX = 0;
    let targetRightLegX = 0;
    let targetLeftLegZ = 0;
    let targetRightLegZ = 0;
    let browSad = 0;
    let openTarget = 1;
    let frame = FRAME_STAND;

    if (breathMode) {
      frame = FRAME_SIT;
      targetX = 0;
      targetY = -0.22 + breathExpand * 0.55;
      targetLeftLegX = -1.22;
      targetRightLegX = -1.22;
      targetLeftLegZ = 0.28;
      targetRightLegZ = -0.28;
      targetTiltX = -0.04 - breathExpand * 0.4;
      targetTiltZ = 0;
      targetTwist = Math.sin(t * 0.45) * 0.02 * calm;
      targetHeadX = s.breathingCue === "inhale" ? -0.06 : s.breathingCue === "exhale" ? 0.05 : 0;
      targetHeadZ = Math.sin(t * 0.6) * 0.025 * calm;
      targetLeftArmX = -0.52 - breathExpand * 0.9;
      targetRightArmX = -0.52 - breathExpand * 0.9;
      targetLeftArmZ = 0.22 + breathExpand * 1.4;
      targetRightArmZ = -0.22 - breathExpand * 1.4;
      browSad = 0.1;
      openTarget = activeBreath ? 0.14 : 0.8;
    } else if (s.condition === "happy") {
      targetY += Math.sin(t * 2.2) * 0.045 * calm;
      targetHeadZ = Math.sin(t * 1.35 + 0.4) * 0.06 * calm;
      targetHeadX = Math.sin(t * 1.9) * 0.03 * calm;
      targetRightArmZ = -0.34 + Math.sin(t * 2.4) * 0.14 * calm;
      targetRightArmX = -0.24 + Math.cos(t * 2.4) * 0.06 * calm;
      targetLeftArmZ = 0.18 + Math.sin(t * 2.2 + 0.8) * 0.08 * calm;
    } else if (s.condition === "broke") {
      const sigh = Math.sin(t * 1.3) * calm;
      targetY += -0.025 + sigh * 0.02;
      targetTiltX = 0.08 + sigh * 0.025;
      targetHeadZ = 0.11 + Math.sin(t * 1.0) * 0.045 * calm;
      targetHeadX = 0.1 + sigh * 0.03;
      targetLeftArmX = -0.5 + Math.sin(t * 1.8) * 0.06 * calm;
      targetLeftArmZ = 0.24 + Math.sin(t * 1.5) * 0.05 * calm;
      targetRightArmZ = -0.14;
      browSad = 0.7;
      openTarget = 0.88;
    } else if (s.condition === "hungry") {
      frame = FRAME_SIT;
      targetY = -0.24 + Math.sin(t * 1.9) * 0.02 * calm;
      targetLeftLegX = -1.25;
      targetRightLegX = -1.25;
      targetLeftLegZ = 0.24;
      targetRightLegZ = -0.24;
      targetTiltX = 0.08;
      targetHeadX = 0.14 + Math.sin(t * 1.4) * 0.03 * calm;
      targetHeadZ = Math.sin(t * 1.5) * 0.06 * calm;
      targetRightArmX = -0.78 + Math.sin(t * 3.6) * 0.12;
      targetRightArmZ = 0.14 + Math.cos(t * 3.6) * 0.14;
      targetLeftArmX = -0.38;
      targetLeftArmZ = 0.22;
      browSad = 0.45;
      openTarget = 0.92;
    } else {
      frame = FRAME_LIE;
      targetPandaRotZ = 1.42;
      targetPandaRotX = 0.1;
      targetY = -0.32 + breath * 0.015;
      targetZ = 0.08;
      targetHeadZ = 0.12 + Math.sin(t * 1.4) * 0.035 * calm;
      targetHeadX = Math.sin(t * 1.1) * 0.035 * calm;
      targetLeftArmZ = 0.08;
      targetRightArmZ = -0.08;
      targetLeftArmX = -0.08;
      targetRightArmX = -0.08;
      browSad = 0.9;
      openTarget = 0.38;
    }

    // Action overlays
    if (actActive && actionType === "wave" && !sick) {
      targetRightArmZ = 2.35 + Math.sin(t * 8.5) * 0.28 * actEnv;
      targetRightArmX = -0.1;
      targetLeftArmZ = 0.16;
      targetLeftArmX = 0.04;
      targetHeadZ += 0.08 * actEnv;
      targetY += 0.03 * actEnv;
    }
    if (actActive && actionType === "dance" && !sick) {
      const u = actU;
      const env = actEnv;
      const groove = Math.sin(u * Math.PI * 5);
      const bounce = Math.abs(Math.sin(u * Math.PI * 10));
      targetX += groove * 0.14 * env;
      targetY += bounce * 0.12 * env;
      targetTiltZ += groove * 0.12 * env;
      targetTwist = groove * 0.26 * env;
      targetHeadZ = -Math.sin(u * Math.PI * 5 - 0.5) * 0.12 * env;
      targetHeadX += Math.sin(u * Math.PI * 10) * 0.07 * env;
      targetLeftArmZ = 0.45 + groove * 0.48 * env;
      targetRightArmZ = -0.45 + groove * 0.48 * env;
      targetLeftArmX = -0.25 + Math.cos(u * Math.PI * 5) * 0.25 * env;
      targetRightArmX = -0.25 - Math.cos(u * Math.PI * 5) * 0.25 * env;
      if (s.condition !== "hungry" && !breathMode) {
        targetLeftLegX = groove * 0.28 * env;
        targetRightLegX = -groove * 0.28 * env;
      }
    }
    if (actActive && actionType === "spin" && !sick) {
      targetLeftArmZ = 0.5 * actEnv + targetLeftArmZ * (1 - actEnv);
      targetRightArmZ = -0.5 * actEnv + targetRightArmZ * (1 - actEnv);
    }

    // Hover micro-reactions are localised to the hovered body part.
    const hoverW = sp.hover.step(s.hovered && !dragging ? 1 : 0, dt);
    if (hoverW > 0.02 && !sick) {
      if (zone === "head") {
        targetHeadZ += Math.sin(t * 4.5) * 0.06 * hoverW * calm;
      } else if (zone === "arm") {
        targetRightArmZ += (zoneSide > 0 ? 0.5 : 0) * hoverW + Math.sin(t * 7) * 0.12 * hoverW * (zoneSide > 0 ? 1 : 0);
        targetLeftArmZ += (zoneSide < 0 ? -0.5 : 0) * hoverW;
      } else if (zone === "belly") {
        targetY += Math.abs(Math.sin(t * 5.5)) * 0.03 * hoverW * calm;
      } else if (zone === "foot") {
        targetLeftLegX += Math.sin(t * 9) * 0.16 * hoverW;
        targetRightLegX -= Math.sin(t * 9) * 0.16 * hoverW;
      }
    }

    // Anticipation / airtime pose tweaks
    if (anticipating) {
      targetY -= 0.08;
      targetLeftArmX += 0.25;
      targetRightArmX += 0.25;
      targetHeadX += 0.1;
    }
    if (airborne && !sick) {
      const up = clamp(hopV / 4, -1, 1);
      targetLeftArmZ += 0.5 * up;
      targetRightArmZ -= 0.5 * up;
      if (!breathMode && s.condition !== "hungry") {
        targetLeftLegX += -0.25 * up;
        targetRightLegX += -0.25 * up;
      }
    }

    // Secondary motion: follow-through from the body's own velocity
    const velY = bodyVy;
    const velX = bodyVx;
    targetHeadX += -velY * 0.035;
    targetLeftArmZ += velY * 0.05;
    targetRightArmZ -= velY * 0.05;
    targetTiltZ += -velX * 0.1;

    const earBase = (s.hovered ? Math.sin(t * 6.0) * 0.08 : Math.sin(t * 2.0 - 0.6) * 0.035) * calm;
    const earTarget = earBase + (actActive && actionType === "wave" ? Math.sin(t * 6.0) * 0.08 : 0) - velY * 0.07 - velX * 0.08;

    // Look (global pointer + idle wander)
    const lookYaw = gx * (sick ? 0.1 : 0.18);
    const headYawTarget = gx * 0.5;
    const headPitchTarget = -gy * 0.26;

    // --- Camera framing ------------------------------------------------------------------
    sp.camCx.step(frame.cx, dt);
    sp.camCy.step(frame.cy, dt);
    sp.camW.step(frame.w, dt);
    sp.camH.step(frame.h, dt);
    sp.zoom.step(zoomTarget, dt);

    // --- Drag inertia --------------------------------------------------------------------
    if (!dragging) {
      const home = Math.round(dragYaw / TAU) * TAU;
      const pull = smoothstep(1.4, 0.25, Math.abs(angVel));
      dragYaw += angVel * dt;
      angVel *= Math.exp(-3 * dt);
      dragYaw += (home - dragYaw) * (1 - Math.exp(-3.2 * pull * dt));
      dragPitch = damp(dragPitch, 0, 4, dt);
    }
    sp.yaw.tune(dragging ? 7 : 2.4, dragging ? 0.9 : 0.72);

    // --- Apply through springs -----------------------------------------------------------
    const px = sp.px.step(targetX, dt);
    const py = sp.py.step(targetY, dt);
    const pz = sp.pz.step(targetZ, dt);
    rig.panda.position.set(px, -FLOOR_Y + py + hopY, pz);
    rig.panda.rotation.x = sp.rotX.step(targetPandaRotX, dt) + dragPitch;
    rig.panda.rotation.z = sp.rotZ.step(targetPandaRotZ, dt);
    rig.panda.rotation.y = sp.yaw.step(dragYaw + spinTurns * TAU + lookYaw + Math.sin(t * 0.75) * 0.05 * calm, dt);

    bodyVy = damp(bodyVy, (py - prevPy) / Math.max(dt, 1e-4) + hopV, 30, dt);
    bodyVx = damp(bodyVx, (px - prevPx) / Math.max(dt, 1e-4), 30, dt);
    prevPx = px;
    prevPy = py;

    const squash = sp.squash.step(
      anticipating ? 0.82 : airborne ? 1 + clamp(hopV * 0.02, -0.03, 0.09) : 1,
      dt
    );
    const sq = clamp(squash, 0.6, 1.4);
    const sxz = 1 / Math.sqrt(sq);
    rig.pivot.scale.set(sxz, sq, sxz);

    rig.torso.rotation.x = sp.tiltX.step(targetTiltX, dt);
    rig.torso.rotation.z = sp.tiltZ.step(targetTiltZ, dt);
    rig.torso.rotation.y = sp.twist.step(targetTwist, dt);

    const bellyJ = sp.belly.step(0, dt);
    const chestY = (activeBreath ? 1 + breathExpand * 0.7 : 1 + breath * 0.012) * (1 - bellyJ * 0.1);
    const chestXZ = breathScale * (1 + bellyJ * 0.22);
    rig.chest.scale.set(chestXZ, chestY, chestXZ);
    rig.head.position.y = 1.12 + (chestY - 1) * 0.85;

    const headYaw = sp.headY.step(headYawTarget, dt);
    rig.head.rotation.y = headYaw;
    rig.head.rotation.x = sp.headX.step(targetHeadX + headPitchTarget, dt);
    rig.head.rotation.z = sp.headZ.step(targetHeadZ, dt);

    rig.leftArm.rotation.z = sp.laz.step(targetLeftArmZ, dt);
    rig.leftArm.rotation.x = sp.lax.step(targetLeftArmX, dt);
    rig.rightArm.rotation.z = sp.raz.step(targetRightArmZ, dt);
    rig.rightArm.rotation.x = sp.rax.step(targetRightArmX, dt);

    const kicking = hopY > 0.05 && s.condition !== "hungry" && !breathMode;
    const kick = kicking ? Math.sin(t * 16) * 0.22 : 0;
    rig.leftLeg.rotation.x = sp.llx.step(targetLeftLegX + kick, dt);
    rig.rightLeg.rotation.x = sp.rlx.step(targetRightLegX - kick, dt);
    rig.leftLeg.rotation.z = sp.llz.step(targetLeftLegZ, dt);
    rig.rightLeg.rotation.z = sp.rlz.step(targetRightLegZ, dt);

    // Ears sit tilted outward by default; spring adds the wiggle.
    rig.leftEar.rotation.z = 0.5 + sp.earL.step(earTarget, dt);
    rig.rightEar.rotation.z = -0.5 + sp.earR.step(-earTarget, dt);
    rig.tail.rotation.y = sp.tail.step(Math.sin(t * 3.4) * 0.28 * calm + velX * 0.3, dt);

    // Eyes: fast saccade-like springs; brows carry the mood; blink with natural variety.
    const eyeYaw = sp.eyeX.step(gx * 0.5, dt);
    const eyePitch = sp.eyeY.step(-gy * 0.38, dt);
    for (const eye of eyes) {
      eye.look.rotation.y = eyeYaw;
      eye.look.rotation.x = eyePitch;
    }
    const sad = sp.brow.step(browSad, dt);
    const lift = hoverW * 0.06;
    rig.leftEye.brow.rotation.z = -1 * (lift - sad * 0.45);
    rig.rightEye.brow.rotation.z = 1 * (lift - sad * 0.45);
    rig.leftEye.brow.position.y = lift * 0.4 - sad * 0.012;
    rig.rightEye.brow.position.y = lift * 0.4 - sad * 0.012;

    if (blinkPhase < 0 && t >= nextBlinkAt) {
      blinkPhase = 0;
      blinkDoubleLeft = !secondBlink && Math.random() < 0.22 ? 1 : 0;
    }
    let closure = 0;
    if (blinkPhase >= 0) {
      blinkPhase += dt / 0.17;
      closure = Math.sin(Math.min(1, blinkPhase) * Math.PI);
      if (blinkPhase >= 1) {
        blinkPhase = -1;
        if (blinkDoubleLeft > 0) {
          blinkDoubleLeft = 0;
          secondBlink = true;
          nextBlinkAt = t + 0.1;
        } else {
          secondBlink = false;
          nextBlinkAt = t + 1.8 + Math.random() * 3.2;
        }
      }
    }
    const open = sp.open.step(openTarget, dt);
    const eyeScale = Math.max(0.07, open * (1 - closure * 0.95));
    rig.leftEye.root.scale.y = eyeScale;
    rig.rightEye.root.scale.y = eyeScale;

    // --- Contact shadow (glued to the floor, shrinks and fades when hopping) ---------------
    const lie = sick ? 1 : 0;
    const air = clamp(hopY, 0, 1);
    const shW = sp.shW.step(sick ? 3.7 : breathMode || s.condition === "hungry" ? 2.35 : 2.05, dt);
    const shD = sp.shD.step(sick ? 2.35 : 1.75, dt);
    const shX = sp.shX.step(sick ? 0.12 : 0, dt);
    const shA = sp.shA.step(cust.backdrop === "night" ? 0.62 : 0.42, dt);
    const k = 1 - air * 0.4;
    rig.contactShadow.scale.set(shW * k, shD * k, 1);
    rig.contactShadow.position.x = shX + px * (1 - lie * 0.4);
    rig.contactShadow.position.z = 0.06 + (sick ? 0.05 : 0);
    rig.mats.contactShadow.opacity = shA * (1 - air * 1.3) * (1 - 0.15 * (sq - 1));

    applyCamera(false);
  };

  // ---------------------------------------------------------------------------------------
  // Render loop with pause on hidden / off-screen
  // ---------------------------------------------------------------------------------------
  let raf = 0;
  let running = false;
  let disposed = false;
  let inView = true;
  let lastTs = 0;
  let emaDt = 1 / 60;
  let govTimer = 0;
  let govWarm = 0;
  let quality = 0;

  const frameTick = (ts: number) => {
    if (!running) return;
    raf = requestAnimationFrame(frameTick);
    const raw = (ts - lastTs) / 1000;
    lastTs = ts;
    const dt = clamp(raw, 0, 0.05);

    if (!Number.isNaN(pendingPickX)) {
      const hit = pickZone(pendingPickX, pendingPickY);
      pendingPickX = Number.NaN;
      zoneSide = hit.side;
      if (hit.zone !== zone) {
        zone = hit.zone;
        hooks.onZoneChange(zone);
      }
    }

    step(dt);
    renderer.render(scene, camera);

    // Quality governor: shed fur shells if frames stay slow.
    if (raw > 0 && raw < 0.25) {
      emaDt = emaDt * 0.94 + raw * 0.06;
      govTimer += raw;
      govWarm += raw;
      if (govWarm > 2.5 && govTimer > 2 && emaDt > 0.034 && quality < 2) {
        quality += 1;
        rig.setFurDetail(quality);
        govTimer = 0;
      } else if (govTimer > 2) {
        govTimer = 0;
      }
    }
  };

  const start = () => {
    if (running || disposed || !inView || document.hidden) return;
    running = true;
    lastTs = performance.now();
    govTimer = 0;
    raf = requestAnimationFrame(frameTick);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  const onVisibility = () => (document.hidden ? stop() : start());
  document.addEventListener("visibilitychange", onVisibility);

  const io =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => {
          inView = entries[entries.length - 1]?.isIntersecting ?? true;
          if (inView) start();
          else stop();
        })
      : null;
  io?.observe(container);

  const ro = new ResizeObserver((entries) => {
    const r = entries[entries.length - 1].contentRect;
    if (r.width > 0 && r.height > 0 && (r.width !== width || r.height !== height)) {
      resize(r.width, r.height);
      if (!running) renderer.render(scene, camera);
    }
  });
  ro.observe(container);

  rig.setFurDetail(0);
  step(1 / 60);
  renderer.render(scene, camera);
  start();

  // ---------------------------------------------------------------------------------------
  // Snapshot: transparent, >= 1400px on the long side, whole panda framed with margin
  // ---------------------------------------------------------------------------------------
  const capture = (): string | null => {
    try {
      const prevPr = renderer.getPixelRatio();
      const maxDim = Math.min(renderer.capabilities.maxTextureSize, 4096);
      const longSide = Math.max(width, height);
      const wanted = Math.max(prevPr, 1500 / longSide);
      const pr = Math.min(wanted, 4, maxDim / longSide);
      renderer.setPixelRatio(pr);
      applyCamera(true);
      renderer.render(scene, camera);
      const url = canvas.toDataURL("image/png");
      renderer.setPixelRatio(prevPr);
      applyCamera(false);
      renderer.render(scene, camera);
      return url;
    } catch {
      return null;
    }
  };

  const dispose = () => {
    disposed = true;
    stop();
    io?.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    reducedQuery.removeEventListener("change", onReducedChange);
    window.removeEventListener("pointermove", onWindowMove);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerCancel);
    canvas.removeEventListener("pointerleave", onPointerLeave);
    canvas.removeEventListener("dblclick", onDoubleClick);
    canvas.removeEventListener("wheel", onWheel);
    rig.dispose();
    envTarget.dispose();
    scene.environment = null;
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };

  return {
    triggerAction,
    poke: (z = "belly") => pokeAt(z),
    capture,
    dispose,
  };
}
