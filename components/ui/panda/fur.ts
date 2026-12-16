import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Shell fur: every fur mesh is drawn once as a solid "undercoat" plus N thin shells that are
 * pushed outwards along the vertex normals and alpha-tested against procedural strands.
 * No transparency (so no sorting), darker roots for fake ambient occlusion, a little wind
 * wobble in the vertex shader, and grazing-angle sheen from MeshPhysicalMaterial.
 *
 * Colours come from a vertex mask (0 = base fur, 1 = accent/black patches) plus a blush mask,
 * mixed in the shader from shared uniforms so customisation updates every mesh for free.
 */
export interface FurShared {
  uFur: { value: THREE.Color };
  uAccent: { value: THREE.Color };
  uBlush: { value: THREE.Color };
  uBlushAmt: { value: number };
  uDensity: { value: number };
  uTime: { value: number };
}

export function createFurShared(): FurShared {
  return {
    uFur: { value: new THREE.Color("#ffffff") },
    uAccent: { value: new THREE.Color("#16221c") },
    uBlush: { value: new THREE.Color("#ef7656") },
    uBlushAmt: { value: 0.5 },
    uDensity: { value: 70 },
    uTime: { value: 0 },
  };
}

const VERT_PARS = /* glsl */ `
attribute float aMask;
attribute float aBlush;
attribute float aLen;
varying float vMask;
varying float vBlush;
varying vec3 vFurPos;
uniform float uShell;
uniform float uFurLen;
uniform float uTime;
`;

const VERT_BODY = /* glsl */ `
vMask = aMask;
vBlush = aBlush;
vFurPos = position;
transformed += objectNormal * (uFurLen * uShell * aLen);
transformed.x += sin(uTime * 1.7 + position.y * 4.0 + position.z * 3.0) * 0.007 * uShell;
transformed.y += cos(uTime * 1.3 + position.x * 3.5) * 0.004 * uShell;
`;

const FRAG_PARS = /* glsl */ `
uniform vec3 uFur;
uniform vec3 uAccent;
uniform vec3 uBlush;
uniform float uBlushAmt;
uniform float uDensity;
uniform float uShell;
varying float vMask;
varying float vBlush;
varying vec3 vFurPos;
float furHash(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
`;

const FRAG_BODY = /* glsl */ `
{
  // Tilted lattice + jittered strand centres so strands read as round tufts, not cubes.
  const mat3 furRot = mat3(0.80, 0.36, -0.48, -0.30, 0.93, 0.21, 0.52, -0.06, 0.85);
  vec3 fp = furRot * vFurPos * uDensity;
  vec3 fid = floor(fp);
  float fh = furHash(fid);
  // Patch edges are decided per strand, so black/white borders dissolve into fur.
  float maskStrand = smoothstep(0.32, 0.68, clamp(vMask, 0.0, 1.0) + (furHash(fid + 2.9) - 0.5) * 0.4);
  vec3 furCol = mix(uFur, uAccent, maskStrand);
  furCol = mix(furCol, uBlush, clamp(vBlush * uBlushAmt, 0.0, 1.0));
  vec3 jit = (vec3(furHash(fid + 1.7), furHash(fid + 4.1), furHash(fid + 9.3)) - 0.5) * 0.5;
  vec3 ff = fract(fp) - 0.5 - jit;
  float tone = 0.94 + 0.12 * furHash(fid + 7.3);
  float depthShade = mix(0.8, 1.0, smoothstep(0.0, 0.8, uShell));
  diffuseColor.rgb = furCol * tone * depthShade;
  if (uShell > 0.0) {
    float strand = mix(0.5, 1.12, fh) - uShell - dot(ff, ff) * 0.9;
    diffuseColor.a = strand > 0.0 ? 1.0 : 0.0;
  } else {
    diffuseColor.a = 1.0;
  }
}
`;

function patchFurMaterial(
  mat: THREE.MeshPhysicalMaterial,
  shared: FurShared,
  shell: number,
  length: number
) {
  mat.customProgramCacheKey = () => "panda-fur-v1";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uShell = { value: shell };
    shader.uniforms.uFurLen = { value: length };
    shader.uniforms.uFur = shared.uFur;
    shader.uniforms.uAccent = shared.uAccent;
    shader.uniforms.uBlush = shared.uBlush;
    shader.uniforms.uBlushAmt = shared.uBlushAmt;
    shader.uniforms.uDensity = shared.uDensity;
    shader.uniforms.uTime = shared.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_PARS}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERT_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_PARS}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAG_BODY}`);
  };
}

export interface FurSet {
  base: THREE.MeshPhysicalMaterial;
  shells: THREE.MeshPhysicalMaterial[];
}

export function createFurSet(shared: FurShared, shellCount: number, length: number): FurSet {
  const make = (shell: number, len: number) => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0,
      specularIntensity: 0.45,
      sheen: 0.18,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color(0.3, 0.3, 0.3),
      alphaTest: 0.5,
    });
    patchFurMaterial(m, shared, shell, len);
    return m;
  };
  const shells: THREE.MeshPhysicalMaterial[] = [];
  for (let i = 1; i <= shellCount; i++) shells.push(make(i / (shellCount + 1), length));
  return { base: make(0, 0), shells };
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

/** Cheap smooth value noise in [0,1], for organic edges on fur patches. */
export function vnoise(x: number, y: number, z: number): number {
  const hash = (ix: number, iy: number, iz: number) => {
    let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const sz = fz * fz * (3 - 2 * fz);
  const l = THREE.MathUtils.lerp;
  return l(
    l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), sx), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), sx), sy),
    l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), sx), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), sx), sy),
    sz
  );
}

export interface FurGeometryOptions {
  /** Maps a unit-sphere direction to a surface point (writes `out`). */
  shape: (dir: THREE.Vector3, out: THREE.Vector3) => void;
  /** 1 = accent (black) fur, 0 = base fur. */
  mask?: (pos: THREE.Vector3, dir: THREE.Vector3) => number;
  /** 0..1 blush strength. */
  blush?: (pos: THREE.Vector3, dir: THREE.Vector3) => number;
  /** Fur length multiplier (short fur around eyes / muzzle). Defaults to 1. */
  furLen?: (pos: THREE.Vector3, dir: THREE.Vector3) => number;
  segments?: [number, number];
}

/**
 * Welded, deformed sphere with smooth normals (so shells never crack along UV seams)
 * and per-vertex colour masks.
 */
export function createFurGeometry(opts: FurGeometryOptions): THREE.BufferGeometry {
  const [ws, hs] = opts.segments ?? [48, 36];
  let geo: THREE.BufferGeometry = new THREE.SphereGeometry(1, ws, hs);
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  geo = mergeVertices(geo, 1e-5);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const n = pos.count;
  const mask = new Float32Array(n);
  const blush = new Float32Array(n);
  const len = new Float32Array(n);
  const dir = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    dir.fromBufferAttribute(pos, i).normalize();
    opts.shape(dir, out);
    pos.setXYZ(i, out.x, out.y, out.z);
    if (opts.mask) mask[i] = opts.mask(out, dir);
    if (opts.blush) blush[i] = opts.blush(out, dir);
    len[i] = opts.furLen ? opts.furLen(out, dir) : 1;
  }
  geo.setAttribute("aMask", new THREE.BufferAttribute(mask, 1));
  geo.setAttribute("aBlush", new THREE.BufferAttribute(blush, 1));
  geo.setAttribute("aLen", new THREE.BufferAttribute(len, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const noopRaycast = () => {};

export interface FurShellRef {
  mesh: THREE.Mesh;
  index: number;
}

/** Solid undercoat mesh with its shell children. Shells are never pickable or shadow casters. */
export function createFurMesh(
  geo: THREE.BufferGeometry,
  set: FurSet,
  registry: FurShellRef[],
  opts: { castShadow?: boolean } = {}
): THREE.Mesh {
  const base = new THREE.Mesh(geo, set.base);
  base.castShadow = opts.castShadow ?? true;
  base.receiveShadow = true;
  set.shells.forEach((mat, index) => {
    const shell = new THREE.Mesh(geo, mat);
    shell.receiveShadow = true;
    shell.castShadow = false;
    shell.raycast = noopRaycast;
    shell.matrixAutoUpdate = false;
    base.add(shell);
    registry.push({ mesh: shell, index });
  });
  return base;
}
