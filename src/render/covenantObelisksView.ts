// Sculpted 3D Covenant Oath-Obelisks & Realm Pylon Monoliths (`CovenantObelisksView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental covenant oath-obelisks across PeoplsCraft realms (front facing +Z, strict flush
// grounding minY = 0.0000, width ~2.65m-2.85m, height ~4.95m-5.30m), pairing 1:1 with C41
// Eclipse Codex (`COVENANT_OBELISK_IDS` & `COVENANT_OBELISK_SPECS`):
//   1. Solar Covenant Obelisk (`solar_covenant_obelisk`, auraRadiusM = 22)
//   2. Glacial Oath Pillar (`glacial_oath_pillar`, auraRadiusM = 18)
//   3. Tempest Gale Monolith (`tempest_gale_monolith`, auraRadiusM = 24)
//   4. Nightlord Eclipse Stele (`nightlord_eclipse_stele`, auraRadiusM = 20)
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, fluted, beveled, turned, ribbed, and swept sculpted geometry.
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`COVENANT_OBELISK_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) on ALL geometry.
//   - Zero per-frame heap allocations inside pool update & sync hot paths.

import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

export type CovenantObeliskKind =
  | 'solar_covenant_obelisk'
  | 'glacial_oath_pillar'
  | 'tempest_gale_monolith'
  | 'nightlord_eclipse_stele';

export const COVENANT_OBELISK_MAX_HDR = 1.8;
export const COVENANT_OBELISK_PROXIMITY_RADIUS = 18.0;
export const COVENANT_OBELISK_DEFAULT_POOL_SIZE = 8;
export const COVENANT_OBELISK_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const COVENANT_OBELISK_MAX_VERT_COLOR = 0.9;

export const COVENANT_OBELISK_KINDS = [
  'solar_covenant_obelisk',
  'glacial_oath_pillar',
  'tempest_gale_monolith',
  'nightlord_eclipse_stele',
] as const;

export interface CovenantObeliskSpec {
  readonly kind: CovenantObeliskKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly auraRadiusM: number;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const COVENANT_OBELISK_SPECS: Readonly<Record<CovenantObeliskKind, CovenantObeliskSpec>> = {
  solar_covenant_obelisk: {
    kind: 'solar_covenant_obelisk',
    label: 'Solar Covenant Obelisk',
    roleTheme: 'Dawn Crossing — Sun-Pact Steadfast Ward',
    auraRadiusM: 22,
    footprintRadius: 1.38,
    approxWidth: 2.75,
    approxHeight: 5.15,
    accentHex: 0xffb84d,
  },
  glacial_oath_pillar: {
    kind: 'glacial_oath_pillar',
    label: 'Glacial Oath Pillar',
    roleTheme: 'Frost Reach — Rime-Pact Poise Anchor',
    auraRadiusM: 18,
    footprintRadius: 1.32,
    approxWidth: 2.65,
    approxHeight: 4.95,
    accentHex: 0x6ce8ff,
  },
  tempest_gale_monolith: {
    kind: 'tempest_gale_monolith',
    label: 'Tempest Gale Monolith',
    roleTheme: 'Sky Crest — Gale-Pact Stride Boost',
    auraRadiusM: 24,
    footprintRadius: 1.42,
    approxWidth: 2.85,
    approxHeight: 5.25,
    accentHex: 0x56cbff,
  },
  nightlord_eclipse_stele: {
    kind: 'nightlord_eclipse_stele',
    label: 'Nightlord Eclipse Stele',
    roleTheme: 'Hollow Edge — Dusk-Pact Focus Tether',
    auraRadiusM: 20,
    footprintRadius: 1.42,
    approxWidth: 2.85,
    approxHeight: 5.3,
    accentHex: 0xb660ff,
  },
};

interface ObeliskRig {
  readonly kind: CovenantObeliskKind;
  readonly root: THREE.Group;
  readonly geometries: THREE.BufferGeometry[];
  readonly materials: THREE.Material[];
  update(time: number, swornFactor: number, seed: number): void;
}

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < 0.65

function makeClampedColor(
  r: number,
  g: number,
  b: number,
  maxVal = COVENANT_OBELISK_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, COVENANT_OBELISK_MAX_HDR));
  return c;
}

function setClampedColor(
  c: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = COVENANT_OBELISK_MAX_HDR,
): void {
  setClampedRGB(c, r, g, b, Math.min(maxVal, COVENANT_OBELISK_MAX_HDR));
}

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Solar Covenant Obelisk
  ivoryLimestone: { base: [0.64, 0.59, 0.5], rim: [0.81, 0.76, 0.65], ao: 0.28, spec: 0.22, rimStr: 0.36 },
  ivoryWarmMid: { base: [0.5, 0.45, 0.37], rim: [0.71, 0.65, 0.55], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  ivoryShadow: { base: [0.33, 0.29, 0.24], rim: [0.55, 0.49, 0.41], ao: 0.36, spec: 0.18, rimStr: 0.4 },
  darkBronze: { base: [0.24, 0.17, 0.1], rim: [0.58, 0.43, 0.22], ao: 0.32, spec: 0.54, rimStr: 0.48 },
  antiqueBronze: { base: [0.43, 0.3, 0.14], rim: [0.75, 0.56, 0.29], ao: 0.26, spec: 0.56, rimStr: 0.48 },
  hammeredGold: { base: [0.72, 0.54, 0.19], rim: [0.89, 0.75, 0.38], ao: 0.2, spec: 0.6, rimStr: 0.46 },

  // 2. Glacial Oath Pillar
  frostGraniteDark: { base: [0.15, 0.19, 0.27], rim: [0.42, 0.51, 0.64], ao: 0.36, spec: 0.22, rimStr: 0.44 },
  frostGraniteMid: { base: [0.26, 0.32, 0.42], rim: [0.54, 0.64, 0.77], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  carvedSlate: { base: [0.18, 0.23, 0.32], rim: [0.48, 0.59, 0.74], ao: 0.34, spec: 0.28, rimStr: 0.46 },
  hammeredSilver: { base: [0.52, 0.58, 0.68], rim: [0.81, 0.87, 0.93], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  sapphireCrystal: { base: [0.11, 0.38, 0.72], rim: [0.46, 0.82, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.56 },
  deepSapphire: { base: [0.08, 0.22, 0.52], rim: [0.36, 0.68, 0.9], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  frostIceFacet: { base: [0.31, 0.61, 0.81], rim: [0.68, 0.88, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.52 },

  // 3. Tempest Gale Monolith
  stormSlateDark: { base: [0.15, 0.2, 0.29], rim: [0.43, 0.52, 0.66], ao: 0.36, spec: 0.24, rimStr: 0.46 },
  stormSlateMid: { base: [0.24, 0.31, 0.42], rim: [0.53, 0.63, 0.77], ao: 0.32, spec: 0.26, rimStr: 0.44 },
  dragonBronze: { base: [0.32, 0.23, 0.12], rim: [0.66, 0.49, 0.25], ao: 0.28, spec: 0.56, rimStr: 0.48 },
  rivetedCopper: { base: [0.56, 0.3, 0.17], rim: [0.84, 0.56, 0.35], ao: 0.24, spec: 0.58, rimStr: 0.5 },
  verdigrisCopper: { base: [0.15, 0.43, 0.4], rim: [0.44, 0.74, 0.7], ao: 0.28, spec: 0.48, rimStr: 0.48 },
  antiqueBrass: { base: [0.62, 0.47, 0.19], rim: [0.86, 0.72, 0.37], ao: 0.22, spec: 0.6, rimStr: 0.5 },

  // 4. Nightlord Eclipse Stele
  volcanicBasalt: { base: [0.13, 0.12, 0.17], rim: [0.38, 0.33, 0.49], ao: 0.36, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.21, 0.19, 0.27], rim: [0.48, 0.42, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.5, 0.32, 0.72], ao: 0.32, spec: 0.58, rimStr: 0.56 },
  obsidianFacet: { base: [0.16, 0.13, 0.24], rim: [0.58, 0.4, 0.8], ao: 0.28, spec: 0.56, rimStr: 0.56 },
  darkGold: { base: [0.48, 0.35, 0.14], rim: [0.8, 0.62, 0.29], ao: 0.24, spec: 0.58, rimStr: 0.5 },
  eclipseGold: { base: [0.71, 0.53, 0.19], rim: [0.89, 0.73, 0.38], ao: 0.22, spec: 0.58, rimStr: 0.48 },
} as const satisfies Record<string, MatTone>;

const SCRATCH_M4 = new THREE.Matrix4();
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();

function srgbToLinear(c: number): number {
  const s = Number.isFinite(c) ? clamp(c, 0, 1) : 0;
  return clamp(Math.pow(s, 2.2), 0, 1);
}

function sanitizePositionsAndNormals(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const nAttr = geo.attributes.normal as THREE.BufferAttribute;
  const pArr = pAttr.array as Float32Array;
  const nArr = nAttr.array as Float32Array;
  for (let i = 0; i < pArr.length; i++) {
    if (!Number.isFinite(pArr[i])) pArr[i] = 0;
  }
  for (let i = 0; i < nArr.length; i += 3) {
    const nx = nArr[i];
    const ny = nArr[i + 1];
    const nz = nArr[i + 2];
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz) || (nx === 0 && ny === 0 && nz === 0)) {
      nArr[i] = 0;
      nArr[i + 1] = 1;
      nArr[i + 2] = 0;
    }
  }
  pAttr.needsUpdate = true;
  nAttr.needsUpdate = true;
  return geo;
}

function ensureNonIndexedValid(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  geo.computeVertexNormals();
  return sanitizePositionsAndNormals(geo);
}

function clampGeoMinY(geo: THREE.BufferGeometry, floorY = 0): THREE.BufferGeometry {
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  let touched = false;
  for (let i = 1; i < arr.length; i += 3) {
    if (arr[i] < floorY) {
      arr[i] = floorY;
      touched = true;
    }
  }
  if (touched) {
    pAttr.needsUpdate = true;
    geo.computeVertexNormals();
    sanitizePositionsAndNormals(geo);
  }
  return geo;
}

function transformGeo(
  geo: THREE.BufferGeometry,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  eulerOrder: THREE.EulerOrder = 'ZYX',
): THREE.BufferGeometry {
  SCRATCH_POS.set(tx, ty, tz);
  SCRATCH_EULER.set(rx, ry, rz, eulerOrder);
  SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
  SCRATCH_SCALE.set(sx, sy, sz);
  SCRATCH_M4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
  geo.applyMatrix4(SCRATCH_M4);
  return geo;
}

interface ArchBakeOpts {
  keyDir?: readonly [number, number, number];
  aoStrength?: number;
  rimPower?: number;
  rimStrength?: number;
  metallicSpec?: number;
  decodeSrgb?: boolean;
  isotropicGuard?: boolean;
}

function enforceIsotropicLuminanceGuard(
  geo: THREE.BufferGeometry,
  maxLuma = TOP_CAP_LUMA_CAP,
): THREE.BufferGeometry {
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!cAttr) return geo;
  const cArr = cAttr.array as Float32Array;
  const count = cAttr.count;
  let modified = false;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, COVENANT_OBELISK_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, COVENANT_OBELISK_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, COVENANT_OBELISK_MAX_VERT_COLOR) : 0;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma > maxLuma) {
      const sc = maxLuma / luma;
      r *= sc;
      g *= sc;
      b *= sc;
      modified = true;
    }
    if (r !== cArr[o] || g !== cArr[o + 1] || b !== cArr[o + 2]) {
      cArr[o] = r;
      cArr[o + 1] = g;
      cArr[o + 2] = b;
      modified = true;
    }
  }
  if (modified) cAttr.needsUpdate = true;
  return geo;
}

function bakeArchitecturalGeo(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: ArchBakeOpts = {},
): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  sanitizePositionsAndNormals(geo);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = pos.count;

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const invSpan = maxY > minY + 1e-4 ? 1 / (maxY - minY) : 0;

  const [lx, ly, lz] = opts.keyDir ?? [0.34, 0.78, 0.52];
  const aoStrength = opts.aoStrength ?? 0.28;
  const rimPower = opts.rimPower ?? 1.9;
  const rimStrength = opts.rimStrength ?? 0.42;
  const metallicSpec = opts.metallicSpec ?? 0.2;
  const decodeSrgb = opts.decodeSrgb ?? true;
  const isotropicGuard = opts.isotropicGuard ?? true;

  const hx = lx * 0.62;
  const hy = (ly + 0.34) * 0.62;
  const hz = (lz + 0.86) * 0.62;
  const hLen = Math.hypot(hx, hy, hz) || 1;
  const hnx = hx / hLen;
  const hny = hy / hLen;
  const hnz = hz / hLen;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;
    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.4 + 0.56 * smoothstep(-0.65, 0.9, ndl);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.5);
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * horizRimAtten;
    const specAtten = lerp(1.0, 0.38, clamp(ny * ny, 0, 1) * (1 - clamp(metallicSpec, 0, 0.6)));
    const spec = Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 11) * metallicSpec * specAtten;
    const lit = diffuse * ao;

    const rRaw = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.36 + base[0] * 0.64), 0, 1);
    const gRaw = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.36 + base[1] * 0.64), 0, 1);
    const bRaw = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.36 + base[2] * 0.64), 0, 1);

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, COVENANT_OBELISK_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, COVENANT_OBELISK_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, COVENANT_OBELISK_MAX_VERT_COLOR);

    if (isotropicGuard || ny > 0.5) {
      const luma = 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
      if (luma > TOP_CAP_LUMA_CAP) {
        const sc = TOP_CAP_LUMA_CAP / luma;
        rLin *= sc;
        gLin *= sc;
        bLin *= sc;
      }
    }
    col[i * 3] = rLin;
    col[i * 3 + 1] = gLin;
    col[i * 3 + 2] = bLin;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function placeTonePart(
  parts: THREE.BufferGeometry[],
  rawGeo: THREE.BufferGeometry,
  tone: MatTone,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  clampFloor = false,
  isotropicGuard = true,
  eulerOrder: THREE.EulerOrder = 'ZYX',
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz, eulerOrder);
  if (clampFloor) clampGeoMinY(rawGeo, 0);
  const nonIdx = ensureNonIndexedValid(rawGeo);
  parts.push(
    bakeArchitecturalGeo(nonIdx, tone.base, tone.rim, {
      aoStrength: tone.ao,
      metallicSpec: tone.spec,
      rimStrength: tone.rimStr,
      isotropicGuard,
    }),
  );
}

function bakeLuminousGeo(
  rawGeo: THREE.BufferGeometry,
  coreTone: RGB,
  edgeTone: RGB,
): THREE.BufferGeometry {
  const geo = ensureNonIndexedValid(rawGeo);
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = nrm.count;
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const face = smoothstep(-0.35, 0.9, Math.abs(nz) * 0.5 + Math.max(0, ny) * 0.4 + Math.abs(nx) * 0.3);
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, COVENANT_OBELISK_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, COVENANT_OBELISK_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, COVENANT_OBELISK_MAX_VERT_COLOR);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma > TOP_CAP_LUMA_CAP) {
      const sc = TOP_CAP_LUMA_CAP / luma;
      r *= sc;
      g *= sc;
      b *= sc;
    }
    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function placeLuminousPart(
  parts: THREE.BufferGeometry[],
  rawGeo: THREE.BufferGeometry,
  coreTone: RGB,
  edgeTone: RGB,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  eulerOrder: THREE.EulerOrder = 'ZYX',
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz, eulerOrder);
  parts.push(bakeLuminousGeo(rawGeo, coreTone, edgeTone));
}

function mergeSculptedGeos(
  parts: THREE.BufferGeometry[],
  applyIsotropicGuard = true,
  clampFloor = false,
): THREE.BufferGeometry {
  let totalVerts = 0;
  let hasUv = false;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].index) {
      const ni = parts[i].toNonIndexed();
      parts[i].dispose();
      parts[i] = ni;
    }
    if (!parts[i].attributes.normal) parts[i].computeVertexNormals();
    sanitizePositionsAndNormals(parts[i]);
    totalVerts += parts[i].attributes.position.count;
    if (parts[i].attributes.uv) hasUv = true;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const uv = hasUv ? new Float32Array(totalVerts * 2) : null;
  let off = 0;

  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const cAttr = g.attributes.color as THREE.BufferAttribute | undefined;
    const uAttr = g.attributes.uv as THREE.BufferAttribute | undefined;
    const count = pAttr.count;
    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    if (cAttr) {
      col.set(cAttr.array as Float32Array, off * 3);
    } else {
      col.fill(0.34, off * 3, (off + count) * 3);
    }
    if (uv && uAttr) {
      uv.set(uAttr.array as Float32Array, off * 2);
    }
    off += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (clampFloor) clampGeoMinY(merged, 0);
  sanitizePositionsAndNormals(merged);
  if (applyIsotropicGuard) enforceIsotropicLuminanceGuard(merged, TOP_CAP_LUMA_CAP);
  return merged;
}

function mergeUvEffectGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].index) {
      const ni = parts[i].toNonIndexed();
      parts[i].dispose();
      parts[i] = ni;
    }
    if (!parts[i].attributes.normal) parts[i].computeVertexNormals();
    sanitizePositionsAndNormals(parts[i]);
    totalVerts += parts[i].attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  let off = 0;

  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const uAttr = g.attributes.uv as THREE.BufferAttribute | undefined;
    const count = pAttr.count;
    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    if (uAttr) uv.set(uAttr.array as Float32Array, off * 2);
    off += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return sanitizePositionsAndNormals(merged);
}

interface TurnedRing {
  y: number;
  rx: number;
  rz?: number;
  xOff?: number;
  zOff?: number;
  fluteAmp?: number;
  twist?: number;
}

function buildRawTurnedLoft(
  rings: readonly TurnedRing[],
  sides: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    fluteLobes?: number;
    angleOffset?: number;
    includeUv?: boolean;
  } = {},
): THREE.BufferGeometry {
  const nRings = rings.length;
  const capTop = opts.capTop ?? true;
  const capBottom = opts.capBottom ?? true;
  const fluteLobes = opts.fluteLobes ?? 0;
  const angleOffset = opts.angleOffset ?? 0;
  const includeUv = opts.includeUv ?? false;

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const rx = ring.rx;
    const rz = ring.rz ?? rx;
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const fAmp = ring.fluteAmp ?? 0;
    const twist = ring.twist ?? 0;
    const v = nRings > 1 ? r / (nRings - 1) : 0;
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist + angleOffset;
      const flute = fAmp !== 0 && fluteLobes > 0 ? 1 + fAmp * Math.cos(u * TAU * fluteLobes) : 1;
      pos.push(xOff + Math.sin(a) * rx * flute, ring.y, zOff + Math.cos(a) * rz * flute);
      if (includeUv) uvs.push(u, v);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  if (capBottom && nRings > 0) {
    const first = rings[0];
    const cIdx = pos.length / 3;
    pos.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
    if (includeUv) uvs.push(0.5, 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(cIdx, sn, s);
    }
  }

  if (capTop && nRings > 0) {
    const last = rings[nRings - 1];
    const lastRow = (nRings - 1) * sides;
    const cIdx = pos.length / 3;
    pos.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
    if (includeUv) uvs.push(0.5, 1);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(cIdx, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (includeUv) indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

function buildRawChamferedBlock(
  width: number,
  height: number,
  depth: number,
  bevel: number,
  opts: {
    topTaperX?: number;
    topTaperZ?: number;
    bottomTaperX?: number;
    bottomTaperZ?: number;
  } = {},
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const b = Math.min(bevel, hw * 0.44, hd * 0.44, height * 0.36);
  const bY = Math.min(b, height * 0.24);
  const topTaperX = opts.topTaperX ?? 1.0;
  const topTaperZ = opts.topTaperZ ?? 1.0;
  const botTaperX = opts.bottomTaperX ?? 1.0;
  const botTaperZ = opts.bottomTaperZ ?? 1.0;

  const profileY = [0, bY, height - bY, height];
  const insetXZ = [b * 0.42, 0, 0, b * 0.5];
  const taperLerp = [0, 0.08, 0.92, 1.0];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let r = 0; r < 4; r++) {
    const y = profileY[r];
    const ins = insetXZ[r];
    const t = taperLerp[r];
    const tx = lerp(botTaperX, topTaperX, t);
    const tz = lerp(botTaperZ, topTaperZ, t);
    const xOut = Math.max(0.002, hw * tx - ins);
    const zOut = Math.max(0.002, hd * tz - ins);
    const bx = Math.min(b, xOut * 0.44);
    const bz = Math.min(b, zOut * 0.44);
    const xIn = Math.max(0.001, xOut - bx);
    const zIn = Math.max(0.001, zOut - bz);

    const ringPts: readonly [number, number][] = [
      [-xIn, zOut],
      [xIn, zOut],
      [xOut, zIn],
      [xOut, -zIn],
      [xIn, -zOut],
      [-xIn, -zOut],
      [-xOut, -zIn],
      [-xOut, zIn],
    ];
    for (let s = 0; s < sides; s++) {
      pos.push(ringPts[s][0], y, ringPts[s][1]);
    }
  }

  for (let r = 0; r < 3; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const botC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, sn, s);
  }

  const topC = pos.length / 3;
  const lastRow = 3 * sides;
  pos.push(0, height, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

function buildRawHollowRevolve(
  profile: readonly (readonly [number, number])[],
  sides: number,
  opts: { angleOffset?: number; fluteLobes?: number; fluteAmp?: number; closeLoop?: boolean } = {},
): THREE.BufferGeometry {
  const nProf = profile.length;
  const angleOffset = opts.angleOffset ?? 0;
  const fluteLobes = opts.fluteLobes ?? 0;
  const fluteAmp = opts.fluteAmp ?? 0;
  const closeLoop = opts.closeLoop ?? true;

  const pos: number[] = [];
  const idx: number[] = [];

  for (let p = 0; p < nProf; p++) {
    const rad = profile[p][0];
    const y = profile[p][1];
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU + angleOffset;
      const flute = fluteAmp !== 0 && fluteLobes > 0 ? 1 + fluteAmp * Math.cos(u * TAU * fluteLobes) : 1;
      pos.push(Math.sin(a) * rad * flute, y, Math.cos(a) * rad * flute);
    }
  }

  const ringCount = closeLoop ? nProf : nProf - 1;
  for (let p = 0; p < ringCount; p++) {
    const pNext = (p + 1) % nProf;
    const rowA = p * sides;
    const rowB = pNext * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

function buildRawSweptRib(
  points: readonly (readonly [number, number, number])[],
  halfWidths: readonly number[],
  halfThicknesses: readonly number[],
  opts: {
    capEnds?: boolean;
    bevelRatio?: number;
    refAxis?: readonly [number, number, number];
  } = {},
): THREE.BufferGeometry {
  const nPts = points.length;
  const capEnds = opts.capEnds ?? true;
  const bev = opts.bevelRatio ?? 0.3;
  const sides = 8;
  const pos: number[] = [];
  const idx: number[] = [];

  let nx = 1;
  let ny = 0;
  let nz = 0;

  for (let i = 0; i < nPts; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(nPts - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    if (i === 0) {
      let refX: number;
      let refY: number;
      let refZ: number;
      if (opts.refAxis) {
        refX = opts.refAxis[0];
        refY = opts.refAxis[1];
        refZ = opts.refAxis[2];
      } else {
        refX = Math.abs(tx) < 0.85 ? 1 : 0;
        refY = Math.abs(tx) < 0.85 ? 0 : 1;
        refZ = 0;
      }
      nx = ty * refZ - tz * refY;
      ny = tz * refX - tx * refZ;
      nz = tx * refY - ty * refX;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    } else {
      const dot = nx * tx + ny * ty + nz * tz;
      nx -= dot * tx;
      ny -= dot * ty;
      nz -= dot * tz;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    }

    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;

    const hw = halfWidths[Math.min(i, halfWidths.length - 1)];
    const ht = halfThicknesses[Math.min(i, halfThicknesses.length - 1)];
    const hwi = hw * (1 - bev);
    const hti = ht * (1 - bev);

    const prof: readonly [number, number][] = [
      [-hwi, ht],
      [hwi, ht],
      [hw, hti],
      [hw, -hti],
      [hwi, -ht],
      [-hwi, -ht],
      [-hw, -hti],
      [-hw, hti],
    ];

    for (let s = 0; s < sides; s++) {
      const u = prof[s][0];
      const v = prof[s][1];
      pos.push(p[0] + nx * u + bx * v, p[1] + ny * u + by * v, p[2] + nz * u + bz * v);
    }
  }

  for (let i = 0; i < nPts - 1; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (capEnds && nPts >= 2) {
    const startC = pos.length / 3;
    pos.push(points[0][0], points[0][1], points[0][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(startC, s, sn);
    }
    const endC = pos.length / 3;
    const lastRow = (nPts - 1) * sides;
    pos.push(points[nPts - 1][0], points[nPts - 1][1], points[nPts - 1][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(endC, lastRow + sn, lastRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

function buildRawUvRibbonStrip(
  points: readonly (readonly [number, number, number])[],
  halfWidths: readonly number[],
  refAxis: readonly [number, number, number] = [0, 1, 0],
): THREE.BufferGeometry {
  const nPts = points.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < nPts; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(nPts - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    let rx = refAxis[0];
    let ry = refAxis[1];
    let rz = refAxis[2];
    let sx = ty * rz - tz * ry;
    let sy = tz * rx - tx * rz;
    let sz = tx * ry - ty * rx;
    let sLen = Math.hypot(sx, sy, sz);
    if (sLen < 1e-4) {
      rx = Math.abs(tx) < 0.8 ? 1 : 0;
      ry = 0;
      rz = Math.abs(tx) < 0.8 ? 0 : 1;
      sx = ty * rz - tz * ry;
      sy = tz * rx - tx * rz;
      sz = tx * ry - ty * rx;
      sLen = Math.hypot(sx, sy, sz) || 1;
    }
    sx /= sLen;
    sy /= sLen;
    sz /= sLen;

    const hw = halfWidths[Math.min(i, halfWidths.length - 1)];
    const u = nPts > 1 ? i / (nPts - 1) : 0;
    pos.push(p[0] - sx * hw, p[1] - sy * hw, p[2] - sz * hw);
    uv.push(u, 0);
    pos.push(p[0] + sx * hw, p[1] + sy * hw, p[2] + sz * hw);
    uv.push(u, 1);
  }

  for (let i = 0; i < nPts - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    idx.push(a, c, b);
    idx.push(b, c, d);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

function buildRawFacetedRing(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  yScale = 1.0,
  xScale = 1.0,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < tubularSegs; i++) {
    const phi = (i / tubularSegs) * TAU;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * TAU;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);
      const r = majorR + minorR * cT;
      pos.push(r * cPhi * xScale, minorR * sT * yScale, r * sPhi);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    const iNext = (i + 1) % tubularSegs;
    const rowA = i * radialSegs;
    const rowB = iNext * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      idx.push(rowA + j, rowB + j, rowA + jNext);
      idx.push(rowA + jNext, rowB + j, rowB + jNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

function buildRawTaperedSpire(
  rxBase: number,
  rzBase: number,
  height: number,
  sides = 6,
  opts: { leanX?: number; leanZ?: number; midBulge?: number; basePinch?: number } = {},
): THREE.BufferGeometry {
  const leanX = opts.leanX ?? 0;
  const leanZ = opts.leanZ ?? 0;
  const midBulge = opts.midBulge ?? 0.72;
  const basePinch = opts.basePinch ?? 0.92;
  return buildRawTurnedLoft(
    [
      { y: 0, rx: rxBase * basePinch, rz: rzBase * basePinch, xOff: 0, zOff: 0 },
      { y: height * 0.16, rx: rxBase, rz: rzBase, xOff: leanX * 0.14, zOff: leanZ * 0.14 },
      { y: height * 0.56, rx: rxBase * midBulge, rz: rzBase * midBulge, xOff: leanX * 0.56, zOff: leanZ * 0.56 },
      { y: height * 0.86, rx: rxBase * 0.28, rz: rzBase * 0.28, xOff: leanX * 0.88, zOff: leanZ * 0.88 },
      { y: height, rx: 0.002, rz: 0.002, xOff: leanX, zOff: leanZ },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

function buildRawDiamondCrystal(
  radius: number,
  height: number,
  sides = 6,
): THREE.BufferGeometry {
  const hh = height * 0.5;
  return buildRawTurnedLoft(
    [
      { y: -hh, rx: 0.002 },
      { y: -hh * 0.32, rx: radius * 0.84 },
      { y: hh * 0.14, rx: radius },
      { y: hh * 0.58, rx: radius * 0.62 },
      { y: hh, rx: 0.002 },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

function createBakedArchMat(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: true,
    blending: THREE.NormalBlending,
  });
}

function createHdrEmissiveMat(
  r: number,
  g: number,
  b: number,
  maxHdr = COVENANT_OBELISK_MAX_HDR,
  vertexColors = true,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: makeClampedColor(r, g, b, maxHdr),
    vertexColors,
    toneMapped: false,
    blending: THREE.NormalBlending,
  });
}

const OBELISK_EFFECT_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

// ============================================================================
// Solar Covenant Obelisk & Glacial Oath Pillar Builders
// ============================================================================

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Builds an outward-wound beveled architectural ring in the XZ plane using
 * `buildRawHollowRevolve` with a CCW 8-point octagonal cross-section in (r, y).
 */
function buildRawBeveledRing(
  majorR: number,
  halfRadial: number,
  halfHeight: number,
  sides: number,
  bevelFrac = 0.28,
  angleOffset = 0,
): THREE.BufferGeometry {
  const rOut = majorR + halfRadial;
  const rIn = Math.max(0.004, majorR - halfRadial);
  const br = halfRadial * bevelFrac;
  const bh = halfHeight * bevelFrac;
  // Counter-clockwise in (r, y) yields strictly outward normals
  const profile: readonly (readonly [number, number])[] = [
    [rOut - br, -halfHeight],
    [rOut, -halfHeight + bh],
    [rOut, halfHeight - bh],
    [rOut - br, halfHeight],
    [rIn + br, halfHeight],
    [rIn, halfHeight - bh],
    [rIn, -halfHeight + bh],
    [rIn + br, -halfHeight],
  ];
  return buildRawHollowRevolve(profile, sides, { angleOffset, closeLoop: true });
}

interface BeveledPolyRing {
  y: number;
  r: number;
}

/**
 * Builds a crisp chamfered N-gon architectural loft (e.g. beveled octagon or
 * beveled hexagon) with alternating wide flat faces and angled corner chamfers.
 * Face 0 faces +Z when `faceAlignZ = true`.
 */
function buildRawBeveledPolygonLoft(
  rings: readonly BeveledPolyRing[],
  nFaces: number,
  chamferFrac = 0.16,
  opts: { capTop?: boolean; capBottom?: boolean; faceAlignZ?: boolean } = {},
): THREE.BufferGeometry {
  const nRings = rings.length;
  const capTop = opts.capTop ?? true;
  const capBottom = opts.capBottom ?? true;
  const faceAlignZ = opts.faceAlignZ ?? true;
  const sides = nFaces * 2;
  const step = TAU / nFaces;
  const halfStep = step * 0.5;
  const baseOffset = faceAlignZ ? halfStep : 0;
  const chamferDelta = step * clamp01(chamferFrac) * 0.48;

  // Precompute unit-circle angles for the 2*nFaces chamfered vertices
  const angles: number[] = [];
  for (let f = 0; f < nFaces; f++) {
    const cornerA = f * step + baseOffset;
    angles.push(cornerA - chamferDelta);
    angles.push(cornerA + chamferDelta);
  }

  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    for (let s = 0; s < sides; s++) {
      const a = angles[s];
      pos.push(Math.sin(a) * ring.r, ring.y, Math.cos(a) * ring.r);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  if (capBottom && nRings > 0) {
    const cIdx = pos.length / 3;
    pos.push(0, rings[0].y, 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(cIdx, sn, s);
    }
  }

  if (capTop && nRings > 0) {
    const lastRow = (nRings - 1) * sides;
    const cIdx = pos.length / 3;
    pos.push(0, rings[nRings - 1].y, 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(cIdx, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Helper to place a radial part rotated cleanly around the Y axis.
 */
function placeRadialTone(
  parts: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  tone: MatTone,
  angleY: number,
  radius = 0,
  y = 0,
  rx = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  clampFloor = false,
): void {
  const tx = Math.sin(angleY) * radius;
  const tz = Math.cos(angleY) * radius;
  placeTonePart(parts, geo, tone, tx, y, tz, rx, angleY, rz, sx, sy, sz, clampFloor, true, 'ZYX');
}

function placeRadialLuminous(
  parts: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  core: readonly [number, number, number],
  edge: readonly [number, number, number],
  angleY: number,
  radius = 0,
  y = 0,
  rx = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): void {
  const tx = Math.sin(angleY) * radius;
  const tz = Math.cos(angleY) * radius;
  placeLuminousPart(parts, geo, core, edge, tx, y, tz, rx, angleY, rz, sx, sy, sz, 'ZYX');
}

// ============================================================================
// Shaders (WebGL2-safe, OBELISK_EFFECT_VERT, NormalBlending, HDR <= 1.76)
// ============================================================================

const SOLAR_AURA_RIBBON_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSworn;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  float endFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  float edgeFeather = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.66, vUv.y);
  float flowA = 0.55 + 0.45 * sin(vUv.x * 12.56637 - uTime * (1.35 + uSworn * 0.95) + uSeed * 6.2831);
  float flowB = 0.6 + 0.4 * sin(vUv.x * 21.99115 + vUv.y * 2.4 - uTime * 2.05 + uSeed * 3.1415);
  float streak = smoothstep(0.18, 0.94, flowA * 0.68 + flowB * 0.32);

  vec3 viewDir = normalize(vViewPos);
  float grazing = 0.58 + 0.42 * (1.0 - abs(dot(normalize(vNormal), viewDir)));

  vec3 warmAmber = vec3(1.24, 0.72, 0.24);
  vec3 solarGold = vec3(1.74, 1.32, 0.52);
  vec3 col = mix(warmAmber, solarGold, clamp(streak * 0.72 + uSworn * 0.35, 0.0, 1.0));
  col = min(col * mix(0.55, 1.02, uSworn), vec3(1.76));
  col = min(col, vec3(1.8));

  float alpha = endFade * edgeFeather * (0.42 + 0.58 * streak) * grazing * mix(0.075, 0.21, uSworn);
  alpha = clamp(alpha, 0.0, 0.22);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const GLACIAL_MIST_FILAMENT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSworn;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  float endFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
  float edgeFeather = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.64, vUv.y);
  float driftA = 0.52 + 0.48 * sin(vUv.x * 9.42477 - uTime * (0.95 + uSworn * 0.7) + uSeed * 5.2);
  float driftB = 0.55 + 0.45 * sin(vUv.x * 18.84955 - vUv.y * 2.1 - uTime * 1.45 + uSeed * 2.7);
  float wisp = smoothstep(0.22, 0.92, driftA * 0.65 + driftB * 0.35);

  vec3 viewDir = normalize(vViewPos);
  float viewSoft = 0.55 + 0.45 * (1.0 - abs(dot(normalize(vNormal), viewDir)));

  vec3 frostSlate = vec3(0.42, 0.92, 1.32);
  vec3 cryoMist = vec3(0.96, 1.56, 1.72);
  vec3 col = mix(frostSlate, cryoMist, clamp(wisp * 0.68 + uSworn * 0.34, 0.0, 1.0));
  col = min(col * mix(0.52, 1.0, uSworn), vec3(1.74));
  col = min(col, vec3(1.8));

  float alpha = endFade * edgeFeather * (0.38 + 0.62 * wisp) * viewSoft * mix(0.068, 0.195, uSworn);
  alpha = clamp(alpha, 0.0, 0.20);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 1. SOLAR COVENANT OBELISK (Dawn Crossing — Sun-Pact Steadfast Ward)
//    Width ~2.75m, Height ~5.15m, minY = 0.0000
// ============================================================================

interface EmberMoteState {
  readonly mesh: THREE.Mesh;
  readonly baseAngle: number;
  readonly radiusBase: number;
  readonly radiusAmp: number;
  readonly phase: number;
  readonly riseRate: number;
  readonly orbitRate: number;
  readonly baseScale: number;
  readonly spinRate: number;
}

function buildSolarCovenantObelisk(prefix: string): ObeliskRig {
  const root = new THREE.Group();
  root.name = `${prefix}_root`;
  root.rotation.order = 'ZYX';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const archMat = createBakedArchMat();
  const solarGlyphMat = createHdrEmissiveMat(1.74, 1.24, 0.42, 1.74, true);
  const solarCoreMat = createHdrEmissiveMat(1.78, 1.38, 0.56, 1.78, true);
  const emberMat = createHdrEmissiveMat(1.76, 1.28, 0.44, 1.76, true);
  materials.push(archMat, solarGlyphMat, solarCoreMat, emberMat);

  const staticParts: THREE.BufferGeometry[] = [];
  const glyphParts: THREE.BufferGeometry[] = [];
  const coreDiamondParts: THREE.BufferGeometry[] = [];

  // --------------------------------------------------------------------------
  // A. Stepped Ivory-and-Limestone Octagonal Sanctuary Dais (y = 0.00..0.68m)
  // --------------------------------------------------------------------------
  const octOffset = Math.PI / 8;

  // Tier 1 Base Plinth (y = 0.00..0.24m, R = 1.375 -> 1.34m, width ~2.75m)
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 0.0, r: 1.375 },
        { y: 0.04, r: 1.375 },
        { y: 0.08, r: 1.36 },
        { y: 0.21, r: 1.35 },
        { y: 0.24, r: 1.31 },
      ],
      8,
      0.16,
      { capBottom: true, capTop: true, faceAlignZ: true },
    ),
    TONE.ivoryLimestone,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // Dark stone shadow plinth foot collar (seated flush at y = 0.00)
  placeTonePart(
    staticParts,
    buildRawBeveledRing(1.365, 0.025, 0.024, 16, 0.3, octOffset),
    TONE.ivoryShadow,
    0,
    0.024,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // Antique-Bronze Riser Collar 1 (y = 0.22..0.29m)
  placeTonePart(
    staticParts,
    buildRawBeveledRing(1.145, 0.038, 0.034, 16, 0.3, octOffset),
    TONE.antiqueBronze,
    0,
    0.255,
    0,
  );

  // Tier 2 Octagonal Dais (y = 0.24..0.48m, R = 1.13 -> 1.09m)
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 0.24, r: 1.13 },
        { y: 0.27, r: 1.12 },
        { y: 0.44, r: 1.11 },
        { y: 0.48, r: 1.075 },
      ],
      8,
      0.16,
      { capBottom: false, capTop: true, faceAlignZ: true },
    ),
    TONE.ivoryWarmMid,
  );

  // Antique-Bronze Riser Collar 2 (y = 0.46..0.53m)
  placeTonePart(
    staticParts,
    buildRawBeveledRing(0.925, 0.036, 0.032, 16, 0.3, octOffset),
    TONE.antiqueBronze,
    0,
    0.495,
    0,
  );

  // Tier 3 Upper Sanctuary Plinth (y = 0.48..0.68m, R = 0.91 -> 0.86m)
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 0.48, r: 0.91 },
        { y: 0.52, r: 0.9 },
        { y: 0.64, r: 0.89 },
        { y: 0.68, r: 0.855 },
      ],
      8,
      0.16,
      { capBottom: false, capTop: true, faceAlignZ: true },
    ),
    TONE.ivoryLimestone,
  );

  // Stepped Bronze & Hammered-Gold Shaft Pedestal Seat (y = 0.66..0.82m)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.65, rx: 0.78 },
        { y: 0.69, rx: 0.76 },
        { y: 0.74, rx: 0.69 },
        { y: 0.79, rx: 0.66 },
        { y: 0.82, rx: 0.62 },
      ],
      16,
      { capBottom: false, capTop: true, angleOffset: octOffset },
    ),
    TONE.darkBronze,
  );
  placeTonePart(
    staticParts,
    buildRawBeveledRing(0.71, 0.032, 0.022, 16, 0.32, octOffset),
    TONE.hammeredGold,
    0,
    0.72,
    0,
  );

  // 8 Beveled Corner Plinth Bollards at octagon vertices (22.5° + k*45°)
  for (let i = 0; i < 8; i++) {
    const a = octOffset + (i * TAU) / 8;
    const bollardR = 1.24;
    // Stepped stone shoe grounded flush at y = 0.00
    placeRadialTone(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.135 },
          { y: 0.08, rx: 0.128 },
          { y: 0.12, rx: 0.112 },
          { y: 0.34, rx: 0.098 },
          { y: 0.39, rx: 0.112 },
          { y: 0.42, rx: 0.09 },
        ],
        8,
        { capBottom: true, capTop: true, angleOffset: Math.PI / 8 },
      ),
      TONE.ivoryLimestone,
      a,
      bollardR,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Bronze bollard collar ring
    placeRadialTone(
      staticParts,
      buildRawBeveledRing(0.108, 0.018, 0.016, 8, 0.3, Math.PI / 8),
      TONE.antiqueBronze,
      a,
      bollardR,
      0.365,
    );
    // Faceted hammered-gold solar finial cap
    placeRadialTone(
      staticParts,
      buildRawDiamondCrystal(0.068, 0.145, 6),
      TONE.hammeredGold,
      a,
      bollardR,
      0.465,
    );
  }

  // Front (+Z) Carved Oath-Step & Bronze Relief Tablet
  const stepSpecs: readonly [number, number, number, number, number][] = [
    // [width, height, depth, y, z]
    [0.86, 0.15, 0.32, 0.0, 1.24],
    [0.74, 0.16, 0.28, 0.15, 1.09],
    [0.64, 0.17, 0.24, 0.31, 0.95],
  ];
  for (let s = 0; s < stepSpecs.length; s++) {
    const [sw, sh, sd, sy, sz] = stepSpecs[s];
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(sw, sh, sd, 0.022, { topTaperX: 0.96, topTaperZ: 0.95 }),
      s === 1 ? TONE.ivoryWarmMid : TONE.ivoryLimestone,
      0,
      sy,
      sz,
      0,
      0,
      0,
      1,
      1,
      1,
      s === 0,
    );
    // Bronze front stair nosing lip
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(sw * 0.96, 0.026, 0.044, 0.008),
      TONE.antiqueBronze,
      0,
      sy + sh - 0.024,
      sz + sd * 0.5 - 0.01,
    );
  }
  // Flanked stair cheek walls (left & right of +Z oath-steps)
  for (const side of [-1, 1]) {
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        [
          [side * 0.45, 0.02, 1.38],
          [side * 0.43, 0.18, 1.26],
          [side * 0.4, 0.35, 1.12],
          [side * 0.37, 0.51, 0.96],
          [side * 0.35, 0.62, 0.82],
        ],
        [0.055, 0.058, 0.056, 0.054, 0.048],
        [0.048, 0.046, 0.044, 0.042, 0.038],
        { capEnds: true, bevelRatio: 0.3, refAxis: [1, 0, 0] },
      ),
      TONE.ivoryShadow,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      staticParts,
      buildRawBeveledRing(0.052, 0.016, 0.018, 8, 0.3),
      TONE.hammeredGold,
      side * 0.46,
      0.16,
      1.32,
      0,
      0,
      Math.PI * 0.5,
    );
  }

  // Front (+Z) Bronze Relief Oath Tablet (y = 0.68..1.48m, seated flush against shaft face)
  placeTonePart(
    staticParts,
    buildRawChamferedBlock(0.46, 0.78, 0.09, 0.024, { topTaperX: 0.92, topTaperZ: 0.92 }),
    TONE.darkBronze,
    0,
    0.68,
    0.585,
  );
  placeTonePart(
    staticParts,
    buildRawChamferedBlock(0.39, 0.68, 0.065, 0.018, { topTaperX: 0.94 }),
    TONE.antiqueBronze,
    0,
    0.73,
    0.612,
  );
  // Gabled triangular pediment hood over oath tablet
  placeTonePart(
    staticParts,
    buildRawTaperedSpire(0.24, 0.065, 0.16, 4, { midBulge: 0.62, basePinch: 1.0 }),
    TONE.hammeredGold,
    0,
    1.44,
    0.6,
    0,
    Math.PI * 0.25,
    0,
  );
  // Sun-disc medallion + 8 radial relief sun-rays on front tablet
  placeTonePart(
    staticParts,
    buildRawBeveledRing(0.088, 0.018, 0.018, 12, 0.32),
    TONE.hammeredGold,
    0,
    1.22,
    0.65,
    Math.PI * 0.5,
    0,
    0,
  );
  for (let r = 0; r < 8; r++) {
    const ra = (r * TAU) / 8;
    placeTonePart(
      staticParts,
      buildRawTaperedSpire(0.014, 0.012, 0.072, 4),
      TONE.hammeredGold,
      Math.sin(ra) * 0.095,
      1.22 + Math.cos(ra) * 0.095,
      0.648,
      0,
      0,
      -ra,
    );
  }
  // Glowing sun-disc heart & 3 engraved solar oath lines on front tablet
  placeLuminousPart(
    glyphParts,
    buildRawDiamondCrystal(0.044, 0.088, 6),
    [0.9, 0.72, 0.28],
    [0.72, 0.42, 0.12],
    0,
    1.22,
    0.654,
    0,
    0,
    0,
    1,
    1,
    0.45,
  );
  for (let line = 0; line < 3; line++) {
    const ly = 0.84 + line * 0.085;
    const lw = 0.22 - line * 0.025;
    placeLuminousPart(
      glyphParts,
      buildRawChamferedBlock(lw, 0.018, 0.022, 0.005),
      [0.88, 0.68, 0.26],
      [0.68, 0.38, 0.1],
      0,
      ly,
      0.646,
    );
  }

  // Secondary cardinal bronze votive plaques on East / North / West faces
  for (let c = 1; c < 4; c++) {
    const ca = (c * TAU) / 4;
    placeRadialTone(
      staticParts,
      buildRawChamferedBlock(0.32, 0.52, 0.072, 0.018, { topTaperX: 0.92 }),
      TONE.darkBronze,
      ca,
      0.58,
      0.74,
    );
    placeRadialTone(
      staticParts,
      buildRawBeveledRing(0.068, 0.015, 0.015, 10, 0.3),
      TONE.hammeredGold,
      ca,
      0.625,
      1.04,
      Math.PI * 0.5,
    );
  }

  // --------------------------------------------------------------------------
  // B. 4 Seated Gilded-Bronze Corner Buttress Brackets (45/135/225/315 deg, y = 0.52..2.18m)
  // --------------------------------------------------------------------------
  for (let b = 0; b < 4; b++) {
    const ba = (45 + b * 90) * DEG;

    // Outer graceful S-scroll buttress spine (in YZ plane, rotated around Y by ba)
    const outerCurve: readonly (readonly [number, number, number])[] = [
      [0, 0.49, 1.06],
      [0, 0.64, 1.02],
      [0, 0.88, 0.94],
      [0, 1.14, 0.84],
      [0, 1.4, 0.74],
      [0, 1.66, 0.66],
      [0, 1.9, 0.61],
      [0, 2.08, 0.57],
      [0, 2.19, 0.49],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        outerCurve,
        [0.072, 0.068, 0.062, 0.056, 0.052, 0.05, 0.052, 0.056, 0.044],
        [0.088, 0.082, 0.074, 0.068, 0.064, 0.06, 0.058, 0.064, 0.056],
        { capEnds: true, bevelRatio: 0.32, refAxis: [1, 0, 0] },
      ),
      TONE.antiqueBronze,
      ba,
    );

    // Gilded crest spine riding the outer edge of the buttress
    const crestCurve: readonly (readonly [number, number, number])[] = [
      [0, 0.58, 1.09],
      [0, 0.88, 1.0],
      [0, 1.2, 0.88],
      [0, 1.54, 0.76],
      [0, 1.88, 0.67],
      [0, 2.13, 0.62],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        crestCurve,
        [0.028, 0.026, 0.024, 0.024, 0.026, 0.032],
        [0.034, 0.03, 0.028, 0.028, 0.03, 0.036],
        { capEnds: true, bevelRatio: 0.34, refAxis: [1, 0, 0] },
      ),
      TONE.hammeredGold,
      ba,
    );

    // Inner counter-scroll structural brace web
    const innerWeb: readonly (readonly [number, number, number])[] = [
      [0, 0.56, 0.86],
      [0, 0.82, 0.79],
      [0, 1.12, 0.72],
      [0, 1.44, 0.64],
      [0, 1.74, 0.56],
      [0, 1.96, 0.51],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        innerWeb,
        [0.048, 0.044, 0.04, 0.038, 0.036, 0.032],
        [0.052, 0.046, 0.042, 0.04, 0.038, 0.034],
        { capEnds: true, bevelRatio: 0.28, refAxis: [1, 0, 0] },
      ),
      TONE.darkBronze,
      ba,
    );

    // Lower scroll volute drum + gold rosette boss
    placeRadialTone(
      staticParts,
      buildRawBeveledRing(0.088, 0.028, 0.068, 12, 0.3),
      TONE.darkBronze,
      ba,
      1.04,
      0.62,
      0,
      Math.PI * 0.5,
    );
    placeRadialTone(
      staticParts,
      buildRawBeveledRing(0.052, 0.018, 0.078, 10, 0.32),
      TONE.hammeredGold,
      ba,
      1.04,
      0.62,
      0,
      Math.PI * 0.5,
    );

    // Upper carved lion-scroll bracket volute + crowning hood (y = 2.04..2.22m)
    placeRadialTone(
      staticParts,
      buildRawBeveledRing(0.072, 0.024, 0.064, 12, 0.3),
      TONE.hammeredGold,
      ba,
      0.62,
      2.06,
      0,
      Math.PI * 0.5,
    );
    placeRadialTone(
      staticParts,
      buildRawChamferedBlock(0.19, 0.11, 0.21, 0.024, { topTaperX: 0.78, topTaperZ: 0.72 }),
      TONE.antiqueBronze,
      ba,
      0.56,
      2.12,
    );

    // 3 Riveted bronze straps across each buttress flank
    const strapPts: readonly [number, number][] = [
      [0.98, 0.9],
      [1.36, 0.76],
      [1.74, 0.65],
    ];
    for (let st = 0; st < strapPts.length; st++) {
      const [sy, sr] = strapPts[st];
      placeRadialTone(
        staticParts,
        buildRawChamferedBlock(0.178, 0.056, 0.145, 0.012),
        TONE.hammeredGold,
        ba,
        sr,
        sy,
        -0.28,
      );
      // Rivet studs on left & right cheek
      for (const rs of [-1, 1]) {
        const rivetX = Math.sin(ba) * sr + Math.cos(ba) * (rs * 0.092);
        const rivetZ = Math.cos(ba) * sr - Math.sin(ba) * (rs * 0.092);
        placeTonePart(
          staticParts,
          buildRawDiamondCrystal(0.016, 0.028, 6),
          TONE.darkBronze,
          rivetX,
          sy + 0.028,
          rivetZ,
          0,
          ba,
          Math.PI * 0.5,
        );
      }
    }
  }

  // --------------------------------------------------------------------------
  // C. Fluted Bronze-Trimmed Tapering Limestone Obelisk Shaft (y = 0.64..3.92m)
  //    Tapering R = 0.62m -> 0.36m, 12 architectural flutes + 3 solar relief bands
  // --------------------------------------------------------------------------
  const shaftRings: TurnedRing[] = [
    { y: 0.64, rx: 0.62, fluteAmp: 0.0 },
    { y: 0.8, rx: 0.605, fluteAmp: 0.0 },
    { y: 0.86, rx: 0.598, fluteAmp: -0.048 },
    { y: 1.48, rx: 0.542, fluteAmp: -0.048 },
    { y: 1.53, rx: 0.548, fluteAmp: 0.0 },
    // Relief Band 1 recessed core
    { y: 1.56, rx: 0.502, fluteAmp: 0.0 },
    { y: 1.71, rx: 0.492, fluteAmp: 0.0 },
    { y: 1.75, rx: 0.532, fluteAmp: 0.0 },
    { y: 1.81, rx: 0.522, fluteAmp: -0.048 },
    { y: 2.42, rx: 0.47, fluteAmp: -0.048 },
    { y: 2.47, rx: 0.476, fluteAmp: 0.0 },
    // Relief Band 2 recessed core
    { y: 2.5, rx: 0.436, fluteAmp: 0.0 },
    { y: 2.65, rx: 0.426, fluteAmp: 0.0 },
    { y: 2.69, rx: 0.462, fluteAmp: 0.0 },
    { y: 2.75, rx: 0.452, fluteAmp: -0.048 },
    { y: 3.3, rx: 0.402, fluteAmp: -0.048 },
    { y: 3.35, rx: 0.408, fluteAmp: 0.0 },
    // Relief Band 3 recessed core
    { y: 3.38, rx: 0.372, fluteAmp: 0.0 },
    { y: 3.53, rx: 0.362, fluteAmp: 0.0 },
    { y: 3.57, rx: 0.394, fluteAmp: 0.0 },
    { y: 3.63, rx: 0.382, fluteAmp: -0.036 },
    { y: 3.74, rx: 0.365, fluteAmp: -0.025 },
    { y: 3.92, rx: 0.36, fluteAmp: 0.0 },
  ];
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(shaftRings, 48, {
      capBottom: false,
      capTop: true,
      fluteLobes: 12,
      angleOffset: Math.PI / 12,
    }),
    TONE.ivoryLimestone,
  );

  // 3 Deeply Carved Solar Relief Bands (Cornice Moldings + Recessed Warm-Gold HDR Glyph Slits)
  const reliefBands: readonly [number, number, number][] = [
    // [centerY, baseRadius, glyphHeight]
    [1.635, 0.514, 0.11],
    [2.575, 0.448, 0.105],
    [3.455, 0.384, 0.1],
  ];
  for (let b = 0; b < reliefBands.length; b++) {
    const [by, br, gh] = reliefBands[b];
    // Dark bronze recessed backing drum inside the band
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: by - 0.075, rx: br - 0.008 },
          { y: by + 0.075, rx: br - 0.012 },
        ],
        24,
        { capBottom: false, capTop: false },
      ),
      TONE.darkBronze,
    );
    // Upper & lower overhanging bronze/gold cornice rings
    placeTonePart(
      staticParts,
      buildRawBeveledRing(br + 0.032, 0.026, 0.024, 24, 0.3),
      TONE.antiqueBronze,
      0,
      by - 0.088,
      0,
    );
    placeTonePart(
      staticParts,
      buildRawBeveledRing(br + 0.026, 0.024, 0.022, 24, 0.3),
      TONE.hammeredGold,
      0,
      by + 0.088,
      0,
    );
    // Continuous recessed thin luminous solar thread + 12 carved vertical HDR glyph slits
    placeLuminousPart(
      glyphParts,
      buildRawBeveledRing(br + 0.004, 0.009, 0.012, 24, 0.25),
      [0.9, 0.72, 0.3],
      [0.72, 0.42, 0.12],
      0,
      by,
      0,
    );
    for (let g = 0; g < 12; g++) {
      const ga = (g * TAU) / 12;
      // Alternating tall solar spear slit and diamond glyph
      if (g % 2 === 0) {
        placeRadialLuminous(
          glyphParts,
          buildRawDiamondCrystal(0.024, gh, 6),
          [0.9, 0.75, 0.34],
          [0.75, 0.45, 0.14],
          ga,
          br + 0.008,
          by,
          0,
          0,
          1,
          1,
          0.42,
        );
      } else {
        placeRadialLuminous(
          glyphParts,
          buildRawChamferedBlock(0.022, gh * 0.86, 0.02, 0.005),
          [0.88, 0.7, 0.28],
          [0.7, 0.4, 0.12],
          ga,
          br + 0.008,
          by - gh * 0.43,
        );
      }
      // Small bronze mullion dividers framing the glyph band
      const ma = ga + Math.PI / 12;
      placeRadialTone(
        staticParts,
        buildRawChamferedBlock(0.028, 0.15, 0.036, 0.006),
        TONE.darkBronze,
        ma,
        br + 0.016,
        by - 0.075,
      );
    }
  }

  // 8 Vertical Bronze Corner Edging Strips running cleanly up the tapering shaft
  for (let e = 0; e < 8; e++) {
    const ea = octOffset + (e * TAU) / 8;
    const edgePts: readonly (readonly [number, number, number])[] = [
      [0, 0.74, 0.618],
      [0, 1.54, 0.548],
      [0, 2.48, 0.476],
      [0, 3.36, 0.408],
      [0, 3.74, 0.376],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        edgePts,
        [0.022, 0.02, 0.018, 0.017, 0.016],
        [0.024, 0.022, 0.02, 0.018, 0.017],
        { capEnds: true, bevelRatio: 0.3, refAxis: [1, 0, 0] },
      ),
      TONE.darkBronze,
      ea,
    );
  }

  // Flared Corinthian-Style Golden Capital Collar (y = 3.72..3.98m)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 3.7, rx: 0.37 },
        { y: 3.75, rx: 0.41 },
        { y: 3.83, rx: 0.48 },
        { y: 3.91, rx: 0.525 },
        { y: 3.95, rx: 0.505 },
        { y: 3.98, rx: 0.465 },
      ],
      16,
      { capBottom: true, capTop: true, angleOffset: octOffset },
    ),
    TONE.antiqueBronze,
  );
  // Hammered-gold octagonal capital abacus molding
  placeTonePart(
    staticParts,
    buildRawBeveledRing(0.495, 0.036, 0.024, 16, 0.32, octOffset),
    TONE.hammeredGold,
    0,
    3.93,
    0,
  );
  // 8 Sculpted Corinthian Acanthus-Scroll Capital Leaves
  for (let leaf = 0; leaf < 8; leaf++) {
    const la = (leaf * TAU) / 8;
    const leafPts: readonly (readonly [number, number, number])[] = [
      [0, 3.69, 0.375],
      [0, 3.77, 0.425],
      [0, 3.86, 0.495],
      [0, 3.93, 0.545],
      [0, 3.96, 0.525],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        leafPts,
        [0.022, 0.024, 0.024, 0.022, 0.016],
        [0.048, 0.056, 0.058, 0.048, 0.032],
        { capEnds: true, bevelRatio: 0.34, refAxis: [1, 0, 0] },
      ),
      TONE.hammeredGold,
      la,
    );
  }

  // --------------------------------------------------------------------------
  // D. Multi-Layered Golden Sunburst Pyramidion Crown (y = 3.94..5.14m)
  //    Strictly >= 18cm radially clear of inner armillary ring (R_inner = 0.58m)!
  // --------------------------------------------------------------------------
  // Ivory stone core pyramidion (4-sided beveled octagon tapering 0.39 -> 0.005)
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 3.94, r: 0.4 },
        { y: 4.02, r: 0.382 },
        { y: 4.24, r: 0.312 },
        { y: 4.54, r: 0.205 },
        { y: 4.82, r: 0.095 },
        { y: 5.02, r: 0.018 },
        { y: 5.06, r: 0.003 },
      ],
      4,
      0.16,
      { capBottom: true, capTop: true, faceAlignZ: true },
    ),
    TONE.ivoryLimestone,
  );

  // Stepped Hammered-Gold Pyramidion Collar & 4 Corner Arris Ribs
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 3.94, r: 0.435 },
        { y: 4.03, r: 0.42 },
        { y: 4.09, r: 0.378 },
      ],
      4,
      0.2,
      { capBottom: true, capTop: true, faceAlignZ: true },
    ),
    TONE.hammeredGold,
  );
  for (let c = 0; c < 4; c++) {
    const ca = (45 + c * 90) * DEG;
    const arrisPts: readonly (readonly [number, number, number])[] = [
      [0, 3.98, 0.41],
      [0, 4.25, 0.322],
      [0, 4.55, 0.214],
      [0, 4.84, 0.104],
      [0, 5.04, 0.014],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        arrisPts,
        [0.028, 0.026, 0.024, 0.02, 0.012],
        [0.032, 0.028, 0.024, 0.019, 0.011],
        { capEnds: true, bevelRatio: 0.34, refAxis: [1, 0, 0] },
      ),
      TONE.hammeredGold,
      ca,
    );
  }
  // Golden apex solar finial tip reaching y = 5.14m
  placeTonePart(
    staticParts,
    buildRawDiamondCrystal(0.048, 0.18, 6),
    TONE.hammeredGold,
    0,
    5.05,
    0,
  );

  // 4 Cardinal Solar Core Diamond Facets inlaid on pyramidion faces (<= 1.78 HDR)
  // Pyramidion face slope angle: dr = 0.382 over dy = 1.04 -> atan2(0.382, 1.04) ~ 0.352 rad
  const pyrFaceTilt = -0.34;
  for (let c = 0; c < 4; c++) {
    const ca = (c * TAU) / 4;
    // Dark bronze recessed diamond bezel frame
    placeRadialTone(
      staticParts,
      buildRawDiamondCrystal(0.118, 0.34, 4),
      TONE.darkBronze,
      ca,
      0.218,
      4.42,
      pyrFaceTilt,
      0,
      1.0,
      1.0,
      0.26,
    );
    // Glowing solar core diamond facet
    placeRadialLuminous(
      coreDiamondParts,
      buildRawDiamondCrystal(0.088, 0.275, 4),
      [0.9, 0.78, 0.4],
      [0.78, 0.5, 0.16],
      ca,
      0.232,
      4.42,
      pyrFaceTilt,
      0,
      1.0,
      1.0,
      0.28,
    );
  }

  // 8 Radial Sculpted Sunburst Crest Fins seated cleanly into the capstone collar
  // Max radial extent strictly <= 0.39m at collar base, curving inward to <= 0.35m at y = 4.35m
  // (maintains >= 20cm clearance inside inner armillary ring at R_inner = 0.58m!)
  for (let f = 0; f < 8; f++) {
    const fa = (f * TAU) / 8;
    const isCardinal = f % 2 === 0;
    const tipY = isCardinal ? 4.44 : 4.32;
    const midR = isCardinal ? 0.38 : 0.365;
    const tipR = isCardinal ? 0.34 : 0.33;
    const finPts: readonly (readonly [number, number, number])[] = [
      [0, 3.94, 0.385],
      [0, 4.04, midR],
      [0, 4.18, lerpNum(midR, tipR, 0.5)],
      [0, tipY, tipR],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        finPts,
        [0.036, 0.034, 0.026, 0.008],
        [0.024, 0.022, 0.016, 0.006],
        { capEnds: true, bevelRatio: 0.35, refAxis: [1, 0, 0] },
      ),
      isCardinal ? TONE.hammeredGold : TONE.antiqueBronze,
      fa,
    );
    // Small socket collar where fin meets pyramidion base
    placeRadialTone(
      staticParts,
      buildRawChamferedBlock(0.068, 0.062, 0.082, 0.012, { topTaperX: 0.75 }),
      TONE.darkBronze,
      fa,
      0.378,
      3.93,
    );
  }

  // Merge static architecture (strictly grounded minY = 0.0000 & luma <= 0.642)
  const bodyGeo = mergeSculptedGeos(staticParts, true, true);
  geometries.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, archMat);
  bodyMesh.name = `${prefix}_monolith_body`;
  root.add(bodyMesh);

  const glyphGeo = mergeSculptedGeos(glyphParts, true, false);
  geometries.push(glyphGeo);
  const glyphMesh = new THREE.Mesh(glyphGeo, solarGlyphMat);
  glyphMesh.name = `${prefix}_solar_glyphs`;
  root.add(glyphMesh);

  const coreDiamondGeo = mergeSculptedGeos(coreDiamondParts, true, false);
  geometries.push(coreDiamondGeo);
  const coreDiamondMesh = new THREE.Mesh(coreDiamondGeo, solarCoreMat);
  coreDiamondMesh.name = `${prefix}_pyramidion_core_diamonds`;
  root.add(coreDiamondMesh);

  // --------------------------------------------------------------------------
  // E. Slowly Counter-Rotating Equatorial Solar Armillary Halo (y = 4.38m)
  //    R_outer = 0.78m, R_inner = 0.58m (>= 18cm clear of pyramidion, >= 14cm clear of each other!)
  // --------------------------------------------------------------------------
  const armillaryOuterPivot = new THREE.Group();
  armillaryOuterPivot.name = `${prefix}_armillary_outer_pivot`;
  armillaryOuterPivot.position.set(0, 4.38, 0);
  armillaryOuterPivot.rotation.order = 'ZYX';
  root.add(armillaryOuterPivot);

  const outerRingParts: THREE.BufferGeometry[] = [];
  const outerRingGlowParts: THREE.BufferGeometry[] = [];
  // Main outer beveled hammered-gold ring (R = 0.78m, inner edge = 0.754m)
  placeTonePart(
    outerRingParts,
    buildRawBeveledRing(0.78, 0.026, 0.04, 48, 0.32),
    TONE.hammeredGold,
  );
  // Subtle recessed dark-bronze equatorial rib on outer ring
  placeTonePart(
    outerRingParts,
    buildRawBeveledRing(0.78, 0.03, 0.012, 48, 0.25),
    TONE.darkBronze,
  );
  // 12 Outward solar degree ticks (strictly projecting outward, never inward!)
  for (let t = 0; t < 12; t++) {
    const ta = (t * TAU) / 12;
    const isCard = t % 3 === 0;
    const tickLen = isCard ? 0.068 : 0.036;
    placeRadialTone(
      outerRingParts,
      buildRawTaperedSpire(isCard ? 0.026 : 0.016, isCard ? 0.022 : 0.014, tickLen, 4),
      isCard ? TONE.hammeredGold : TONE.antiqueBronze,
      ta,
      0.802,
      0,
      Math.PI * 0.5,
    );
    if (isCard) {
      placeRadialLuminous(
        outerRingGlowParts,
        buildRawDiamondCrystal(0.02, 0.044, 6),
        [0.9, 0.76, 0.36],
        [0.74, 0.44, 0.14],
        ta,
        0.816,
        0,
      );
    }
  }
  const outerRingGeo = mergeSculptedGeos(outerRingParts, true, false);
  geometries.push(outerRingGeo);
  const outerRingMesh = new THREE.Mesh(outerRingGeo, archMat);
  outerRingMesh.name = `${prefix}_armillary_outer_ring`;
  armillaryOuterPivot.add(outerRingMesh);

  const outerRingGlowGeo = mergeSculptedGeos(outerRingGlowParts, true, false);
  geometries.push(outerRingGlowGeo);
  const outerRingGlowMesh = new THREE.Mesh(outerRingGlowGeo, solarCoreMat);
  outerRingGlowMesh.name = `${prefix}_armillary_outer_nodes`;
  armillaryOuterPivot.add(outerRingGlowMesh);

  const armillaryInnerPivot = new THREE.Group();
  armillaryInnerPivot.name = `${prefix}_armillary_inner_pivot`;
  armillaryInnerPivot.position.set(0, 4.38, 0);
  armillaryInnerPivot.rotation.order = 'ZYX';
  root.add(armillaryInnerPivot);

  const innerRingParts: THREE.BufferGeometry[] = [];
  // Inner beveled golden ring (R = 0.58m, outer edge = 0.60m -> >= 15.4cm radial gap to outer!)
  placeTonePart(
    innerRingParts,
    buildRawBeveledRing(0.58, 0.02, 0.032, 40, 0.32),
    TONE.hammeredGold,
  );
  placeTonePart(
    innerRingParts,
    buildRawBeveledRing(0.58, 0.023, 0.01, 40, 0.25),
    TONE.antiqueBronze,
  );
  // 8 Compact outward degree ticks (max outer reach 0.612m -> >= 14.2cm clear of outer ring!)
  for (let t = 0; t < 8; t++) {
    const ta = (t * TAU) / 8;
    placeRadialTone(
      innerRingParts,
      buildRawChamferedBlock(0.022, 0.042, 0.016, 0.004),
      TONE.hammeredGold,
      ta,
      0.602,
      -0.021,
    );
  }
  const innerRingGeo = mergeSculptedGeos(innerRingParts, true, false);
  geometries.push(innerRingGeo);
  const innerRingMesh = new THREE.Mesh(innerRingGeo, archMat);
  innerRingMesh.name = `${prefix}_armillary_inner_ring`;
  armillaryInnerPivot.add(innerRingMesh);

  // --------------------------------------------------------------------------
  // F. Warm Rising Ember Motes (10 faceted octahedron/diamond motes) + Crown Aura Ribbon
  // --------------------------------------------------------------------------
  const emberMotesPivot = new THREE.Group();
  emberMotesPivot.name = `${prefix}_ember_motes_pivot`;
  emberMotesPivot.rotation.order = 'ZYX';
  root.add(emberMotesPivot);

  const motePartTmp: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    motePartTmp,
    buildRawDiamondCrystal(0.034, 0.076, 6),
    [0.9, 0.78, 0.38],
    [0.78, 0.48, 0.14],
  );
  const moteGeo = mergeSculptedGeos(motePartTmp, true, false);
  geometries.push(moteGeo);

  const emberMotes: EmberMoteState[] = [];
  for (let m = 0; m < 10; m++) {
    const mesh = new THREE.Mesh(moteGeo, emberMat);
    mesh.name = `${prefix}_ember_mote_${m}`;
    mesh.rotation.order = 'ZYX';
    emberMotesPivot.add(mesh);
    emberMotes.push({
      mesh,
      baseAngle: (m / 10) * TAU + (m % 2) * 0.24,
      radiusBase: 0.87 + ((m * 37) % 10) * 0.031,
      radiusAmp: 0.04 + (m % 3) * 0.015,
      phase: (m * 0.103 + 0.07) % 1,
      riseRate: 0.11 + (m % 4) * 0.022,
      orbitRate: 0.34 + (m % 3) * 0.09,
      baseScale: 0.72 + (m % 4) * 0.14,
      spinRate: 1.1 + (m % 3) * 0.45,
    });
  }

  // Subtle low-alpha golden solar crown aura ribbons (2 helical open ribbons, alpha <= 0.22)
  const auraRibbonParts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 2; r++) {
    const startA = r * Math.PI;
    const pts: [number, number, number][] = [];
    const widths: number[] = [];
    const segs = 28;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const ang = startA + t * Math.PI * 1.45;
      const rad = lerpNum(0.92, 1.06, Math.sin(t * Math.PI)) + Math.sin(t * TAU) * 0.03;
      const y = lerpNum(3.62, 4.92, t);
      pts.push([Math.sin(ang) * rad, y, Math.cos(ang) * rad]);
      widths.push(0.02 + Math.sin(t * Math.PI) * 0.072);
    }
    auraRibbonParts.push(buildRawUvRibbonStrip(pts, widths, [0, 1, 0]));
  }
  const auraRibbonGeo = mergeUvEffectGeos(auraRibbonParts);
  geometries.push(auraRibbonGeo);

  const auraUniforms = {
    uTime: { value: 0 },
    uSworn: { value: 0.5 },
    uSeed: { value: 0 },
  };
  const auraRibbonMat = new THREE.ShaderMaterial({
    vertexShader: OBELISK_EFFECT_VERT,
    fragmentShader: SOLAR_AURA_RIBBON_FRAG,
    uniforms: auraUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
  materials.push(auraRibbonMat);

  const auraRibbonPivot = new THREE.Group();
  auraRibbonPivot.name = `${prefix}_solar_aura_pivot`;
  auraRibbonPivot.rotation.order = 'ZYX';
  root.add(auraRibbonPivot);

  const auraRibbonMesh = new THREE.Mesh(auraRibbonGeo, auraRibbonMat);
  auraRibbonMesh.name = `${prefix}_solar_aura_ribbon`;
  auraRibbonPivot.add(auraRibbonMesh);

  // --------------------------------------------------------------------------
  // Update Loop (Zero per-frame allocations!)
  // --------------------------------------------------------------------------
  const update = (time: number, swornFactor: number, seed: number): void => {
    const sworn = clamp01(swornFactor);
    const t = time + seed * 7.13;
    const pulse = 0.5 + 0.5 * Math.sin(t * (1.8 + sworn * 1.4));

    // Counter-rotating equatorial solar armillary halo with smooth harmonic tilt
    const spinMul = lerpNum(0.55, 1.15, sworn);
    armillaryOuterPivot.rotation.set(
      Math.sin(t * 0.42) * 0.24 + 0.14,
      t * 0.28 * spinMul,
      Math.cos(t * 0.36) * 0.21,
      'ZYX',
    );
    armillaryInnerPivot.rotation.set(
      Math.cos(t * 0.53) * 0.28 - 0.16,
      -t * 0.44 * spinMul,
      Math.sin(t * 0.47) * 0.25,
      'ZYX',
    );

    // Solar glyph slits & pyramidion diamond core glow (dimmed ~0.28 dormant -> <= 1.78 sworn)
    const glyphGain = lerpNum(0.28, 1.0, sworn) * (0.9 + 0.1 * pulse);
    setClampedColor(
      solarGlyphMat.color,
      1.74 * glyphGain,
      1.24 * glyphGain,
      0.42 * glyphGain,
      1.74,
    );
    const coreGain = lerpNum(0.32, 1.0, sworn) * (0.92 + 0.08 * pulse);
    setClampedColor(
      solarCoreMat.color,
      1.78 * coreGain,
      1.38 * coreGain,
      0.56 * coreGain,
      1.78,
    );
    const emberGain = lerpNum(0.26, 1.0, sworn) * (0.88 + 0.12 * pulse);
    setClampedColor(
      emberMat.color,
      1.76 * emberGain,
      1.28 * emberGain,
      0.44 * emberGain,
      1.76,
    );

    // Rising spiraling ember motes (y = 2.6..5.1m, R = 0.85..1.18m)
    const speedMul = lerpNum(0.52, 1.35, sworn);
    for (let i = 0; i < emberMotes.length; i++) {
      const m = emberMotes[i];
      const cycle = (m.phase + t * m.riseRate * speedMul) % 1;
      const frac = cycle < 0 ? cycle + 1 : cycle;
      const y = 2.6 + frac * 2.5;
      const ang = m.baseAngle + t * m.orbitRate * speedMul + frac * 1.6;
      const rad = m.radiusBase + Math.sin(t * 1.1 + i * 1.7) * m.radiusAmp;
      m.mesh.position.set(Math.sin(ang) * rad, y, Math.cos(ang) * rad);
      m.mesh.rotation.set(t * m.spinRate * 0.7, t * m.spinRate, 0.35, 'ZYX');
      // Smooth envelope fades motes in near bottom and out near top
      const env = Math.sin(frac * Math.PI);
      const sc = m.baseScale * env * lerpNum(0.58, 1.08, sworn);
      m.mesh.scale.set(sc, sc, sc);
    }

    // Aura ribbon rotation & shader uniforms
    auraRibbonPivot.rotation.y = t * 0.19 * spinMul;
    auraUniforms.uTime.value = time;
    auraUniforms.uSworn.value = sworn;
    auraUniforms.uSeed.value = seed;
  };

  update(0, 0.65, 0);

  return {
    kind: 'solar_covenant_obelisk',
    root,
    geometries,
    materials,
    update,
  };
}

// ============================================================================
// 2. GLACIAL OATH PILLAR (Frost Reach — Rime-Pact Poise Anchor)
//    Width ~2.65m, Height ~4.95m, minY = 0.0000
// ============================================================================

interface FrostMoteState {
  readonly mesh: THREE.Mesh;
  readonly baseAngle: number;
  readonly radiusBase: number;
  readonly radiusAmp: number;
  readonly baseY: number;
  readonly yAmp: number;
  readonly orbitRate: number;
  readonly bobRate: number;
  readonly phase: number;
  readonly baseScale: number;
  readonly spinRate: number;
}

function buildGlacialOathPillar(prefix: string): ObeliskRig {
  const root = new THREE.Group();
  root.name = `${prefix}_root`;
  root.rotation.order = 'ZYX';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const archMat = createBakedArchMat();
  const runeMat = createHdrEmissiveMat(0.62, 1.56, 1.74, 1.74, true);
  const prismCoreMat = createHdrEmissiveMat(0.76, 1.66, 1.78, 1.78, true);
  const frostMoteMat = createHdrEmissiveMat(0.72, 1.62, 1.76, 1.76, true);
  materials.push(archMat, runeMat, prismCoreMat, frostMoteMat);

  const staticParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  const hexCornerOffset = Math.PI / 6; // 30° -> flat hex faces at 0°(+Z), 60°, 120°, 180°, 240°, 300°

  // --------------------------------------------------------------------------
  // A. Stepped Dark-Slate & Frost-Granite Hexagonal Plinth (y = 0.00..0.68m)
  //    R = 1.32m -> 1.04m (width ~2.65m), seated strictly at minY = 0.0000
  // --------------------------------------------------------------------------
  // Tier 1 Hexagonal Dark-Slate Base (y = 0.00..0.34m)
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 0.0, r: 1.325 },
        { y: 0.05, r: 1.32 },
        { y: 0.1, r: 1.3 },
        { y: 0.28, r: 1.25 },
        { y: 0.34, r: 1.19 },
      ],
      6,
      0.16,
      { capBottom: true, capTop: true, faceAlignZ: true },
    ),
    TONE.frostGraniteDark,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // Ground-hugging carved slate plinth shoe ring
  placeTonePart(
    staticParts,
    buildRawBeveledRing(1.31, 0.026, 0.025, 12, 0.3, hexCornerOffset),
    TONE.carvedSlate,
    0,
    0.025,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // Hammered-Silver Chamfer Collar 1 (y = 0.31..0.38m)
  placeTonePart(
    staticParts,
    buildRawBeveledRing(1.075, 0.036, 0.03, 12, 0.34, hexCornerOffset),
    TONE.hammeredSilver,
    0,
    0.345,
    0,
  );

  // Tier 2 Frost-Granite Hexagonal Plinth (y = 0.34..0.68m, R = 1.04 -> 0.94m)
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 0.34, r: 1.04 },
        { y: 0.39, r: 1.025 },
        { y: 0.62, r: 0.98 },
        { y: 0.68, r: 0.935 },
      ],
      6,
      0.16,
      { capBottom: false, capTop: true, faceAlignZ: true },
    ),
    TONE.frostGraniteMid,
  );

  // Hammered-Silver Chamfer Collar 2 seating the shaft (y = 0.64..0.74m)
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 0.65, r: 0.72 },
        { y: 0.7, r: 0.68 },
        { y: 0.76, r: 0.6 },
      ],
      6,
      0.18,
      { capBottom: false, capTop: true, faceAlignZ: true },
    ),
    TONE.carvedSlate,
  );
  placeTonePart(
    staticParts,
    buildRawBeveledRing(0.665, 0.032, 0.024, 12, 0.32, hexCornerOffset),
    TONE.hammeredSilver,
    0,
    0.695,
    0,
  );

  // Front (+Z) Frost-Oath Threshold Step & Silver Seal
  placeTonePart(
    staticParts,
    buildRawChamferedBlock(0.76, 0.18, 0.34, 0.026, { topTaperX: 0.92, topTaperZ: 0.9 }),
    TONE.frostGraniteMid,
    0,
    0.0,
    1.18,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  placeTonePart(
    staticParts,
    buildRawChamferedBlock(0.58, 0.16, 0.24, 0.02, { topTaperX: 0.92 }),
    TONE.carvedSlate,
    0,
    0.18,
    1.03,
  );
  placeTonePart(
    staticParts,
    buildRawDiamondCrystal(0.075, 0.18, 6),
    TONE.hammeredSilver,
    0,
    0.51,
    0.92,
    0,
    0,
    0,
    1,
    1,
    0.34,
  );

  // 6 Nestled Crystalline Sapphire & Frost-Ice Buttress Clusters (y = 0.06..1.48m)
  // Seated solidly into the stepped plinth ledges at the 6 hexagonal corners (3 staggered shards each!)
  for (let c = 0; c < 6; c++) {
    const ca = hexCornerOffset + (c * TAU) / 6;

    // Carved slate socket housing the crystal cluster
    placeRadialTone(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 0.06, rx: 0.24 },
          { y: 0.16, rx: 0.22 },
          { y: 0.32, rx: 0.17 },
          { y: 0.42, rx: 0.12 },
        ],
        6,
        { capBottom: true, capTop: true },
      ),
      TONE.carvedSlate,
      ca,
      0.96,
      0,
    );

    // Shard 1: Tall primary inner sapphire crystal (y = 0.34..1.48m)
    placeRadialTone(
      staticParts,
      buildRawTaperedSpire(0.138, 0.122, 1.14, 6, { leanZ: 0.12, midBulge: 0.78, basePinch: 0.95 }),
      TONE.sapphireCrystal,
      ca,
      0.73,
      0.34,
    );

    // Shard 2: Mid secondary frost-ice crystal offset slightly clockwise (y = 0.18..1.06m)
    placeRadialTone(
      staticParts,
      buildRawTaperedSpire(0.108, 0.098, 0.88, 6, { leanX: 0.08, leanZ: 0.15, midBulge: 0.76, basePinch: 0.92 }),
      TONE.frostIceFacet,
      ca + 0.13,
      0.93,
      0.18,
    );

    // Shard 3: Low outer deep-sapphire guard crystal offset counter-clockwise (y = 0.06..0.72m)
    placeRadialTone(
      staticParts,
      buildRawTaperedSpire(0.094, 0.086, 0.66, 6, { leanX: -0.07, leanZ: 0.14, midBulge: 0.74, basePinch: 0.9 }),
      TONE.deepSapphire,
      ca - 0.14,
      1.07,
      0.06,
    );

    // Hammered-silver crystal clasp strap binding primary crystal to shaft base
    placeRadialTone(
      staticParts,
      buildRawChamferedBlock(0.18, 0.052, 0.22, 0.012),
      TONE.hammeredSilver,
      ca,
      0.7,
      0.76,
      -0.18,
    );

    // Subtle recessed glowing cryo-heart shard nestled in each crystal cluster
    placeRadialLuminous(
      runeParts,
      buildRawDiamondCrystal(0.034, 0.16, 6),
      [0.46, 0.88, 0.9],
      [0.14, 0.56, 0.76],
      ca,
      0.86,
      0.56,
      0.24,
    );
  }

  // --------------------------------------------------------------------------
  // B. Beveled Hexagonal Frost-Stone Monolith Shaft (y = 0.64..3.68m, R = 0.56 -> 0.34m)
  // --------------------------------------------------------------------------
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 0.64, r: 0.565 },
        { y: 0.78, r: 0.548 },
        { y: 1.54, r: 0.492 },
        { y: 1.6, r: 0.476 },
        { y: 1.7, r: 0.472 },
        { y: 1.76, r: 0.484 },
        { y: 2.74, r: 0.41 },
        { y: 2.8, r: 0.396 },
        { y: 2.9, r: 0.392 },
        { y: 2.96, r: 0.402 },
        { y: 3.52, r: 0.354 },
        { y: 3.62, r: 0.342 },
        { y: 3.68, r: 0.336 },
      ],
      6,
      0.18,
      { capBottom: false, capTop: true, faceAlignZ: true },
    ),
    TONE.frostGraniteMid,
  );

  // Recessed dark-slate face framing channels & glowing cryo-cyan vertical oath-rune channels
  for (let f = 0; f < 6; f++) {
    const fa = (f * TAU) / 6;
    const segments: readonly [number, number, number, number][] = [
      // [yBot, yTop, rBot, rTop]
      [0.86, 1.52, 0.468, 0.428],
      [1.78, 2.72, 0.418, 0.362],
      [2.98, 3.46, 0.346, 0.314],
    ];
    for (let s = 0; s < segments.length; s++) {
      const [y0, y1, r0, r1] = segments[s];
      const yMid = (y0 + y1) * 0.5;
      const rMid = (r0 + r1) * 0.5;
      // Left & right carved-slate rune channel borders
      for (const side of [-1, 1]) {
        const borderPts: readonly (readonly [number, number, number])[] = [
          [side * 0.068, y0, r0 + 0.008],
          [side * 0.058, yMid, rMid + 0.008],
          [side * 0.052, y1, r1 + 0.008],
        ];
        placeRadialTone(
          staticParts,
          buildRawSweptRib(
            borderPts,
            [0.016, 0.015, 0.014],
            [0.018, 0.016, 0.015],
            { capEnds: true, bevelRatio: 0.3, refAxis: [1, 0, 0] },
          ),
          TONE.carvedSlate,
          fa,
        );
      }
      // Glowing cryo-cyan vertical oath-rune channel spine
      const runePts: readonly (readonly [number, number, number])[] = [
        [0, y0 + 0.02, r0 + 0.014],
        [0, yMid, rMid + 0.014],
        [0, y1 - 0.02, r1 + 0.014],
      ];
      placeRadialLuminous(
        runeParts,
        buildRawSweptRib(
          runePts,
          [0.012, 0.014, 0.012],
          [0.019, 0.022, 0.019],
          { capEnds: true, bevelRatio: 0.32, refAxis: [1, 0, 0] },
        ),
        [0.44, 0.88, 0.9],
        [0.14, 0.56, 0.78],
        fa,
      );
      // Angular chevron oath-rune cross-ticks along each vertical channel
      const tickCount = s === 1 ? 3 : 2;
      for (let tk = 0; tk < tickCount; tk++) {
        const frac = (tk + 1) / (tickCount + 1);
        const ty = lerpNum(y0, y1, frac);
        const tr = lerpNum(r0, r1, frac) + 0.016;
        placeRadialLuminous(
          runeParts,
          buildRawDiamondCrystal(0.036, 0.058, 4),
          [0.5, 0.9, 0.9],
          [0.18, 0.62, 0.82],
          fa,
          tr,
          ty,
          0,
          0,
          1,
          1,
          0.35,
        );
      }
    }
  }

  // 6 Sculpted Slate-Silver Vertical Oath Ribs curving smoothly up the 6 corners
  for (let c = 0; c < 6; c++) {
    const ca = hexCornerOffset + (c * TAU) / 6;
    const spinePts: readonly (readonly [number, number, number])[] = [
      [0, 0.64, 0.61],
      [0, 1.02, 0.568],
      [0, 1.65, 0.542],
      [0, 2.24, 0.486],
      [0, 2.85, 0.456],
      [0, 3.3, 0.402],
      [0, 3.6, 0.382],
    ];
    // Outer carved-slate armored rib
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        spinePts,
        [0.046, 0.04, 0.046, 0.036, 0.044, 0.036, 0.04],
        [0.048, 0.042, 0.048, 0.038, 0.046, 0.038, 0.042],
        { capEnds: true, bevelRatio: 0.32, refAxis: [1, 0, 0] },
      ),
      TONE.carvedSlate,
      ca,
    );
    // Raised hammered-silver edge ridge riding the outer face of each rib
    const silverRidgePts: readonly (readonly [number, number, number])[] = [
      [0, 0.72, 0.635],
      [0, 1.65, 0.576],
      [0, 2.85, 0.488],
      [0, 3.58, 0.412],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        silverRidgePts,
        [0.018, 0.02, 0.019, 0.018],
        [0.018, 0.02, 0.019, 0.018],
        { capEnds: true, bevelRatio: 0.35, refAxis: [1, 0, 0] },
      ),
      TONE.hammeredSilver,
      ca,
    );
  }

  // 2 Hexagonal Silver Clasp Collars (y = 1.65m and y = 2.85m) with Sapphire Keystone Bosses
  const claspCollars: readonly [number, number][] = [
    [1.65, 0.538],
    [2.85, 0.452],
  ];
  for (let cl = 0; cl < claspCollars.length; cl++) {
    const [cy, cr] = claspCollars[cl];
    placeTonePart(
      staticParts,
      buildRawBeveledRing(cr, 0.038, 0.062, 12, 0.32, hexCornerOffset),
      TONE.carvedSlate,
      0,
      cy,
      0,
    );
    placeTonePart(
      staticParts,
      buildRawBeveledRing(cr + 0.018, 0.022, 0.024, 12, 0.34, hexCornerOffset),
      TONE.hammeredSilver,
      0,
      cy + 0.052,
      0,
    );
    placeTonePart(
      staticParts,
      buildRawBeveledRing(cr + 0.018, 0.022, 0.024, 12, 0.34, hexCornerOffset),
      TONE.hammeredSilver,
      0,
      cy - 0.052,
      0,
    );
    // 6 Faceted Sapphire Keystone Bosses in hammered-silver bezels
    for (let f = 0; f < 6; f++) {
      const fa = (f * TAU) / 6;
      const bossR = cr * 0.89 + 0.044;
      placeRadialTone(
        staticParts,
        buildRawDiamondCrystal(0.052, 0.12, 6),
        TONE.hammeredSilver,
        fa,
        bossR,
        cy,
        0,
        0,
        1,
        1,
        0.48,
      );
      placeRadialTone(
        staticParts,
        buildRawDiamondCrystal(0.036, 0.088, 6),
        TONE.sapphireCrystal,
        fa,
        bossR + 0.016,
        cy,
        0,
        0,
        1,
        1,
        0.54,
      );
    }
  }

  // --------------------------------------------------------------------------
  // C. Carved Open Crown Cradle (y = 3.56..4.62m)
  //    6 graceful outward-and-inward curving slate & silver tines around an OPEN zenith
  //    (tip radius R = 0.54m — ZERO rigid lampshade collar, >= 22cm clear of prism!)
  // --------------------------------------------------------------------------
  // Crown base socket collar & upward-facing sapphire reflector pedestal (y = 3.48..3.62m)
  placeTonePart(
    staticParts,
    buildRawBeveledPolygonLoft(
      [
        { y: 3.46, r: 0.375 },
        { y: 3.56, r: 0.425 },
        { y: 3.63, r: 0.39 },
      ],
      6,
      0.18,
      { capBottom: true, capTop: true, faceAlignZ: true },
    ),
    TONE.carvedSlate,
  );
  placeTonePart(
    staticParts,
    buildRawBeveledRing(0.395, 0.028, 0.024, 12, 0.32, hexCornerOffset),
    TONE.hammeredSilver,
    0,
    3.57,
    0,
  );
  // Upward-glowing cryo reflector core nested in the cradle bowl (y = 3.61m -> ~9cm below prism bottom tip!)
  placeLuminousPart(
    runeParts,
    buildRawTurnedLoft(
      [
        { y: 3.58, rx: 0.17 },
        { y: 3.63, rx: 0.12 },
        { y: 3.65, rx: 0.03 },
      ],
      6,
      { capBottom: false, capTop: true, angleOffset: hexCornerOffset },
    ),
    [0.52, 0.9, 0.9],
    [0.18, 0.62, 0.84],
  );

  // 6 Open Gothic Crystal-Cradle Prongs (at 30°, 90°, 150°, 210°, 270°, 330°)
  for (let c = 0; c < 6; c++) {
    const ca = hexCornerOffset + (c * TAU) / 6;

    // Main sculpted dark-slate Gothic cradle tine curving outward to R=0.62m then inward to tip R=0.54m at y=4.62m
    const tinePts: readonly (readonly [number, number, number])[] = [
      [0, 3.54, 0.38],
      [0, 3.68, 0.47],
      [0, 3.86, 0.565],
      [0, 4.06, 0.625],
      [0, 4.26, 0.63],
      [0, 4.44, 0.6],
      [0, 4.56, 0.562],
      [0, 4.62, 0.54],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        tinePts,
        [0.044, 0.042, 0.04, 0.038, 0.034, 0.028, 0.019, 0.007],
        [0.046, 0.042, 0.038, 0.036, 0.032, 0.025, 0.016, 0.006],
        { capEnds: true, bevelRatio: 0.34, refAxis: [1, 0, 0] },
      ),
      TONE.carvedSlate,
      ca,
    );

    // Inner gleaming hammered-silver filigree lining rib on each prong
    const silverTrimPts: readonly (readonly [number, number, number])[] = [
      [0, 3.6, 0.425],
      [0, 3.86, 0.532],
      [0, 4.12, 0.592],
      [0, 4.38, 0.585],
      [0, 4.58, 0.548],
      [0, 4.64, 0.536],
    ];
    placeRadialTone(
      staticParts,
      buildRawSweptRib(
        silverTrimPts,
        [0.018, 0.018, 0.017, 0.015, 0.011, 0.005],
        [0.022, 0.021, 0.019, 0.016, 0.011, 0.005],
        { capEnds: true, bevelRatio: 0.35, refAxis: [1, 0, 0] },
      ),
      TONE.hammeredSilver,
      ca,
    );

    // Sculpted outer ice-crystal shoulder spur on the elbow of each cradle prong
    placeRadialTone(
      staticParts,
      buildRawTaperedSpire(0.044, 0.038, 0.28, 6, { leanZ: 0.09, midBulge: 0.72 }),
      TONE.frostIceFacet,
      ca,
      0.64,
      3.98,
    );

    // Small sapphire cabochon inset at the prong elbow
    placeRadialTone(
      staticParts,
      buildRawDiamondCrystal(0.028, 0.072, 6),
      TONE.sapphireCrystal,
      ca,
      0.662,
      4.18,
      0,
      0,
      1,
      1,
      0.55,
    );
  }

  // Merge static monolithic pillar body (strictly minY = 0.0000 & luma <= 0.642)
  const bodyGeo = mergeSculptedGeos(staticParts, true, true);
  geometries.push(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, archMat);
  bodyMesh.name = `${prefix}_monolith_body`;
  root.add(bodyMesh);

  const runeGeo = mergeSculptedGeos(runeParts, true, false);
  geometries.push(runeGeo);
  const runeMesh = new THREE.Mesh(runeGeo, runeMat);
  runeMesh.name = `${prefix}_oath_runes`;
  root.add(runeMesh);

  // --------------------------------------------------------------------------
  // D. Levitating Faceted Sapphire Oath-Prism (y = 4.26m, height = 1.12m, R = 0.28m)
  //    Cleanly >= 22cm inside open cradle tines with ZERO clipping!
  // --------------------------------------------------------------------------
  const oathPrismPivot = new THREE.Group();
  oathPrismPivot.name = `${prefix}_oath_prism_pivot`;
  oathPrismPivot.position.set(0, 4.26, 0);
  oathPrismPivot.rotation.order = 'ZYX';
  root.add(oathPrismPivot);

  // Inner glowing cryo-diamond core (<= 1.78 HDR)
  const prismCoreParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    prismCoreParts,
    buildRawTurnedLoft(
      [
        { y: -0.49, rx: 0.003 },
        { y: -0.26, rx: 0.168 },
        { y: 0.06, rx: 0.222 },
        { y: 0.3, rx: 0.155 },
        { y: 0.49, rx: 0.003 },
      ],
      6,
      { capBottom: true, capTop: true, angleOffset: hexCornerOffset },
    ),
    [0.54, 0.9, 0.9],
    [0.16, 0.62, 0.85],
  );
  const prismCoreGeo = mergeSculptedGeos(prismCoreParts, true, false);
  geometries.push(prismCoreGeo);
  const prismCoreMesh = new THREE.Mesh(prismCoreGeo, prismCoreMat);
  prismCoreMesh.name = `${prefix}_oath_prism_core`;
  oathPrismPivot.add(prismCoreMesh);

  // Faceted deep-sapphire bevel ribs & slender hammered-silver equatorial filigree bands
  const prismCageParts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 6; r++) {
    const ra = hexCornerOffset + (r * TAU) / 6;
    const ribPts: readonly (readonly [number, number, number])[] = [
      [0, -0.56, 0.008],
      [0, -0.34, 0.175],
      [0, -0.06, 0.268],
      [0, 0.08, 0.278],
      [0, 0.32, 0.188],
      [0, 0.56, 0.008],
    ];
    placeRadialTone(
      prismCageParts,
      buildRawSweptRib(
        ribPts,
        [0.007, 0.018, 0.022, 0.022, 0.018, 0.007],
        [0.008, 0.022, 0.028, 0.028, 0.022, 0.008],
        { capEnds: true, bevelRatio: 0.34, refAxis: [1, 0, 0] },
      ),
      r % 2 === 0 ? TONE.deepSapphire : TONE.sapphireCrystal,
      ra,
    );
  }
  // 2 Slender hammered-silver equatorial filigree bands framing the prism belly (R <= 0.28m)
  placeTonePart(
    prismCageParts,
    buildRawBeveledRing(0.266, 0.014, 0.014, 12, 0.34, hexCornerOffset),
    TONE.hammeredSilver,
    0,
    -0.06,
    0,
  );
  placeTonePart(
    prismCageParts,
    buildRawBeveledRing(0.268, 0.014, 0.014, 12, 0.34, hexCornerOffset),
    TONE.hammeredSilver,
    0,
    0.1,
    0,
  );
  // 6 Silver clasp pins joining the two equatorial filigree bands
  for (let f = 0; f < 6; f++) {
    const fa = (f * TAU) / 6;
    placeRadialTone(
      prismCageParts,
      buildRawDiamondCrystal(0.018, 0.16, 4),
      TONE.hammeredSilver,
      fa,
      0.246,
      0.02,
    );
  }
  // Top & bottom hammered-silver needle apex caps (span y = -0.56..+0.56m -> height = 1.12m)
  placeTonePart(
    prismCageParts,
    buildRawTaperedSpire(0.054, 0.054, 0.16, 6),
    TONE.hammeredSilver,
    0,
    0.42,
    0,
  );
  placeTonePart(
    prismCageParts,
    buildRawTaperedSpire(0.054, 0.054, 0.16, 6),
    TONE.hammeredSilver,
    0,
    -0.42,
    0,
    Math.PI,
    0,
    0,
  );

  const prismCageGeo = mergeSculptedGeos(prismCageParts, true, false);
  geometries.push(prismCageGeo);
  const prismCageMesh = new THREE.Mesh(prismCageGeo, archMat);
  prismCageMesh.name = `${prefix}_oath_prism_cage`;
  oathPrismPivot.add(prismCageMesh);

  // --------------------------------------------------------------------------
  // E. Gently Drifting Diamond Frost Motes (10 crystals) + Wispy Frost-Mist Filaments
  // --------------------------------------------------------------------------
  const frostMotesPivot = new THREE.Group();
  frostMotesPivot.name = `${prefix}_frost_motes_pivot`;
  frostMotesPivot.rotation.order = 'ZYX';
  root.add(frostMotesPivot);

  const frostMoteTmp: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    frostMoteTmp,
    buildRawDiamondCrystal(0.032, 0.088, 6),
    [0.52, 0.9, 0.9],
    [0.18, 0.62, 0.84],
  );
  const frostMoteGeo = mergeSculptedGeos(frostMoteTmp, true, false);
  geometries.push(frostMoteGeo);

  const frostMotes: FrostMoteState[] = [];
  for (let m = 0; m < 10; m++) {
    const mesh = new THREE.Mesh(frostMoteGeo, frostMoteMat);
    mesh.name = `${prefix}_frost_mote_${m}`;
    mesh.rotation.order = 'ZYX';
    frostMotesPivot.add(mesh);
    frostMotes.push({
      mesh,
      baseAngle: (m / 10) * TAU + (m % 3) * 0.21,
      radiusBase: 0.81 + ((m * 29) % 10) * 0.034,
      radiusAmp: 0.045 + (m % 3) * 0.016,
      baseY: 2.38 + (m / 9) * 2.38,
      yAmp: 0.11 + (m % 3) * 0.04,
      orbitRate: (m % 2 === 0 ? 1 : -1) * (0.22 + (m % 4) * 0.055),
      bobRate: 0.72 + (m % 4) * 0.19,
      phase: m * 1.17,
      baseScale: 0.68 + (m % 4) * 0.13,
      spinRate: 0.85 + (m % 3) * 0.35,
    });
  }

  // 4 Delicate Open Wispy Frost-Mist Filaments (NO rigid cylinder, NO lampshade collar!)
  const mistFilamentParts: THREE.BufferGeometry[] = [];
  const filamentDefs: readonly [number, number, number, number, number][] = [
    // [startAngle, yStart, yEnd, radius, arcSpan]
    [0.2, 1.55, 3.05, 0.86, Math.PI * 0.88],
    [2.1, 2.1, 3.65, 0.94, Math.PI * 0.82],
    [3.8, 2.75, 4.35, 0.98, Math.PI * 0.78],
    [5.2, 3.35, 4.78, 0.88, Math.PI * 0.74],
  ];
  for (let w = 0; w < filamentDefs.length; w++) {
    const [sa, y0, y1, radBase, arc] = filamentDefs[w];
    const pts: [number, number, number][] = [];
    const widths: number[] = [];
    const segs = 22;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const ang = sa + t * arc;
      const rad = radBase + Math.sin(t * Math.PI * 2 + w) * 0.065;
      const y = lerpNum(y0, y1, t) + Math.sin(t * Math.PI) * 0.08;
      pts.push([Math.sin(ang) * rad, y, Math.cos(ang) * rad]);
      widths.push(0.016 + Math.sin(t * Math.PI) * 0.064);
    }
    mistFilamentParts.push(buildRawUvRibbonStrip(pts, widths, [0, 1, 0]));
  }
  const mistGeo = mergeUvEffectGeos(mistFilamentParts);
  geometries.push(mistGeo);

  const mistUniforms = {
    uTime: { value: 0 },
    uSworn: { value: 0.5 },
    uSeed: { value: 0 },
  };
  const mistMat = new THREE.ShaderMaterial({
    vertexShader: OBELISK_EFFECT_VERT,
    fragmentShader: GLACIAL_MIST_FILAMENT_FRAG,
    uniforms: mistUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
  materials.push(mistMat);

  const mistPivot = new THREE.Group();
  mistPivot.name = `${prefix}_frost_mist_pivot`;
  mistPivot.rotation.order = 'ZYX';
  root.add(mistPivot);

  const mistMesh = new THREE.Mesh(mistGeo, mistMat);
  mistMesh.name = `${prefix}_frost_mist_filaments`;
  mistPivot.add(mistMesh);

  // --------------------------------------------------------------------------
  // Update Loop (Zero per-frame allocations!)
  // --------------------------------------------------------------------------
  const update = (time: number, swornFactor: number, seed: number): void => {
    const sworn = clamp01(swornFactor);
    const t = time + seed * 9.41;
    const pulse = 0.5 + 0.5 * Math.sin(t * (1.55 + sworn * 1.1));

    // Levitating faceted sapphire oath-prism gentle bob + rotation + crystalline sway
    const prismSpin = lerpNum(0.32, 0.74, sworn);
    oathPrismPivot.position.y = 4.26 + Math.sin(t * 1.35) * lerpNum(0.032, 0.056, sworn);
    oathPrismPivot.rotation.set(
      Math.sin(t * 0.68) * 0.075,
      t * prismSpin,
      Math.cos(t * 0.54) * 0.068,
      'ZYX',
    );

    // Cryo-cyan oath-runes & prism diamond core glow (dimmed dormant -> <= 1.78 HDR sworn)
    const runeGain = lerpNum(0.26, 1.0, sworn) * (0.9 + 0.1 * pulse);
    setClampedColor(runeMat.color, 0.62 * runeGain, 1.56 * runeGain, 1.74 * runeGain, 1.74);

    const coreGain = lerpNum(0.34, 1.0, sworn) * (0.92 + 0.08 * pulse);
    setClampedColor(
      prismCoreMat.color,
      0.76 * coreGain,
      1.66 * coreGain,
      1.78 * coreGain,
      1.78,
    );

    const moteGain = lerpNum(0.28, 1.0, sworn) * (0.88 + 0.12 * pulse);
    setClampedColor(
      frostMoteMat.color,
      0.72 * moteGain,
      1.62 * moteGain,
      1.76 * moteGain,
      1.76,
    );

    // Drifting diamond frost motes (R = 0.78..1.15m, y = 2.2..4.95m)
    const driftMul = lerpNum(0.55, 1.25, sworn);
    for (let i = 0; i < frostMotes.length; i++) {
      const m = frostMotes[i];
      const ang = m.baseAngle + t * m.orbitRate * driftMul;
      const rad = m.radiusBase + Math.sin(t * 0.85 + m.phase) * m.radiusAmp;
      const y = m.baseY + Math.sin(t * m.bobRate + m.phase) * m.yAmp;
      m.mesh.position.set(Math.sin(ang) * rad, y, Math.cos(ang) * rad);
      m.mesh.rotation.set(
        Math.sin(t * 0.9 + m.phase) * 0.35,
        t * m.spinRate,
        Math.cos(t * 0.75 + m.phase) * 0.28,
        'ZYX',
      );
      const sc = m.baseScale * lerpNum(0.76, 1.1, sworn);
      m.mesh.scale.set(sc, sc, sc);
    }

    // Gentle counter-drift of wispy frost-mist filaments
    mistPivot.rotation.y = -t * lerpNum(0.11, 0.24, sworn);
    mistUniforms.uTime.value = time;
    mistUniforms.uSworn.value = sworn;
    mistUniforms.uSeed.value = seed;
  };

  update(0, 0.65, 0);

  return {
    kind: 'glacial_oath_pillar',
    root,
    geometries,
    materials,
    update,
  };
}

// ============================================================================
// Tempest Gale Monolith & Nightlord Eclipse Stele Builders
// ============================================================================

function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}


function cubicBezier1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function cubicBezier3D(
  p0: readonly [number, number, number],
  p1: readonly [number, number, number],
  p2: readonly [number, number, number],
  p3: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [
    cubicBezier1D(p0[0], p1[0], p2[0], p3[0], t),
    cubicBezier1D(p0[1], p1[1], p2[1], p3[1], t),
    cubicBezier1D(p0[2], p1[2], p2[2], p3[2], t),
  ];
}

/**
 * Builds a faceted torus-like collar ring centered at `center` with its axis aligned to `axis`.
 */
function buildRawOrientedRing(
  center: readonly [number, number, number],
  axis: readonly [number, number, number],
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
): THREE.BufferGeometry {
  let ax = axis[0];
  let ay = axis[1];
  let az = axis[2];
  const aLen = Math.hypot(ax, ay, az) || 1;
  ax /= aLen;
  ay /= aLen;
  az /= aLen;

  const refX = Math.abs(ay) < 0.85 ? 0 : 1;
  const refY = Math.abs(ay) < 0.85 ? 1 : 0;
  const refZ = 0;

  let ux = ay * refZ - az * refY;
  let uy = az * refX - ax * refZ;
  let uz = ax * refY - ay * refX;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  const vx = ay * uz - az * uy;
  const vy = az * ux - ax * uz;
  const vz = ax * uy - ay * ux;

  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < tubularSegs; i++) {
    const phi = (i / tubularSegs) * TAU;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    const radX = ux * cPhi + vx * sPhi;
    const radY = uy * cPhi + vy * sPhi;
    const radZ = uz * cPhi + vz * sPhi;
    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * TAU;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);
      const r = majorR + minorR * cT;
      const h = minorR * sT;
      pos.push(
        center[0] + radX * r + ax * h,
        center[1] + radY * r + ay * h,
        center[2] + radZ * r + az * h,
      );
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    const iNext = (i + 1) % tubularSegs;
    const rowA = i * radialSegs;
    const rowB = iNext * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      idx.push(rowA + j, rowB + j, rowA + jNext);
      idx.push(rowA + jNext, rowB + j, rowB + jNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a sculpted faceted geodesic-like sphere loft centered at (0, 0, 0).
 */
function buildRawFacetedOrb(radius: number, latRings: number, lonSides: number, facetAmp = 0.015): THREE.BufferGeometry {
  const rings: TurnedRing[] = [];
  for (let i = 0; i <= latRings; i++) {
    const t = i / latRings;
    const phi = t * Math.PI;
    const y = -Math.cos(phi) * radius;
    const r = Math.max(0.002, Math.sin(phi) * radius);
    const fAmp = i === 0 || i === latRings ? 0 : facetAmp * Math.sin(phi);
    rings.push({
      y,
      rx: r,
      rz: r,
      fluteAmp: fAmp,
      twist: (i % 2) * (Math.PI / lonSides),
    });
  }
  return buildRawTurnedLoft(rings, lonSides, {
    capTop: true,
    capBottom: true,
    fluteLobes: Math.max(4, Math.floor(lonSides * 0.5)),
  });
}

function addCrossedArcRibbons(
  effectParts: THREE.BufferGeometry[],
  points: readonly (readonly [number, number, number])[],
  halfWidths: readonly number[],
  refA: readonly [number, number, number],
  refB: readonly [number, number, number],
): void {
  effectParts.push(buildRawUvRibbonStrip(points, halfWidths, refA));
  effectParts.push(buildRawUvRibbonStrip(points, halfWidths, refB));
}

function placeRivetRing(
  parts: THREE.BufferGeometry[],
  count: number,
  radius: number,
  y: number,
  rivetRadius: number,
  rivetDepth: number,
  tone: MatTone,
  angleOffset = 0,
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + angleOffset;
    const cx = Math.cos(a) * radius;
    const cz = Math.sin(a) * radius;
    const stud = buildRawTurnedLoft(
      [
        { y: -rivetDepth * 0.5, rx: rivetRadius * 0.92 },
        { y: rivetDepth * 0.15, rx: rivetRadius },
        { y: rivetDepth * 0.5, rx: rivetRadius * 0.42 },
      ],
      6,
      { capTop: true, capBottom: true },
    );
    placeTonePart(parts, stud, tone, cx, y, cz, Math.PI * 0.5, Math.PI * 0.5 - a, 0, 1, 1, 1, false, true, 'YXZ');
  }
}

// ---------------------------------------------------------------------------
// Custom WebGL2-safe Shaders (NormalBlending, depthWrite: false, <= 1.78 HDR)
// ---------------------------------------------------------------------------

const TEMPEST_PLASMA_ARC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSworn;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  float endEnv = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  float edgeGuard = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);

  // Smooth organic traveling harmonic bend (zero sawtooth or polka-dot grids)
  float sway = 0.13 * sin(vUv.x * 9.4248 - uTime * 6.4 + uSeed)
             + 0.06 * sin(vUv.x * 15.708 + uTime * 9.2 - uSeed * 1.3);
  float center = 0.5 + sway * endEnv;
  float dist = abs(vUv.y - center) * 2.0;

  float core = exp(-dist * dist * 20.0);
  float halo = exp(-dist * dist * 4.4);

  float surgeA = 0.72 + 0.28 * sin(vUv.x * 6.2831 - uTime * 8.4 + uSeed * 1.9);
  float surgeB = 0.80 + 0.20 * cos(vUv.x * 12.5663 - uTime * 11.8 - uSeed * 0.7);
  float pulse = surgeA * surgeB * (0.86 + 0.22 * uSworn);

  vec3 outerCyan = vec3(0.16, 0.74, 1.48);
  vec3 innerArc = vec3(0.92, 1.56, 1.76);
  vec3 rawCol = mix(outerCyan, innerArc, clamp(core * 1.15, 0.0, 1.0)) * (0.76 + 0.24 * pulse);
  vec3 finalCol = min(rawCol, vec3(1.8));
  finalCol = min(finalCol, vec3(1.78));

  float alpha = clamp((halo * 0.56 + core * 0.44) * endEnv * edgeGuard * (0.72 + 0.22 * uSworn), 0.0, 0.92);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(finalCol, alpha);
}
`;

const NIGHTLORD_DUSK_TRAIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSworn;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  float edgeFeather = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.74, vUv.y)
                    * smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.80, vUv.x);

  float flowA = 0.5 + 0.5 * sin(vUv.x * 7.854 - uTime * 1.55 + uSeed);
  float flowB = 0.5 + 0.5 * sin(vUv.x * 12.566 - uTime * 2.25 + uSeed * 1.73);
  float coreShift = 0.11 * sin(vUv.x * 6.2831 - uTime * 1.18 + uSeed * 1.37);
  float crossDist = (vUv.y - 0.5 - coreShift) * 3.0;
  float crossSoft = exp(-crossDist * crossDist);

  float wisp = mix(0.46, 1.0, flowA * 0.65 + flowB * 0.35) * (0.34 + 0.66 * crossSoft);

  vec3 duskVelvet = vec3(0.46, 0.14, 0.86);
  vec3 duskAmethyst = vec3(1.18, 0.54, 1.72);
  vec3 rawCol = mix(duskVelvet, duskAmethyst, clamp(crossSoft * (0.64 + 0.32 * uSworn), 0.0, 1.0));
  vec3 finalCol = min(rawCol, vec3(1.8));
  finalCol = min(finalCol, vec3(1.76));

  float alpha = clamp(edgeFeather * wisp * (0.14 + 0.075 * uSworn), 0.0, 0.22);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(finalCol, alpha);
}
`;

// ---------------------------------------------------------------------------
// 1. TEMPEST GALE MONOLITH
// ---------------------------------------------------------------------------

function buildTempestGaleMonolith(prefix: string): ObeliskRig {
  const root = new THREE.Group();
  root.name = `${prefix}_root`;
  root.rotation.order = 'ZYX';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const archParts: THREE.BufferGeometry[] = [];
  const emissiveParts: THREE.BufferGeometry[] = [];

  // -------------------------------------------------------------------------
  // 1A. Stepped Storm-Slate & Weathered-Copper Octagonal Base (y = 0.00..0.72)
  // -------------------------------------------------------------------------
  const basePlinthTier0 = buildRawTurnedLoft(
    [
      { y: 0.0, rx: 1.4, rz: 1.4, fluteAmp: 0.024 },
      { y: 0.04, rx: 1.4, rz: 1.4, fluteAmp: 0.024 },
      { y: 0.14, rx: 1.36, rz: 1.36, fluteAmp: 0.022 },
      { y: 0.18, rx: 1.28, rz: 1.28, fluteAmp: 0.018 },
    ],
    16,
    { capBottom: true, capTop: true, fluteLobes: 8, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, basePlinthTier0, TONE.stormSlateDark, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);

  // Lower riveted copper band around Tier 0/1 junction
  const lowerCopperBand = buildRawHollowRevolve(
    [
      [1.29, 0.14],
      [1.35, 0.16],
      [1.36, 0.21],
      [1.33, 0.24],
      [1.26, 0.24],
    ],
    24,
    { fluteLobes: 8, fluteAmp: 0.016, angleOffset: Math.PI / 24 },
  );
  placeTonePart(archParts, lowerCopperBand, TONE.rivetedCopper, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
  placeRivetRing(archParts, 16, 1.355, 0.19, 0.026, 0.032, TONE.antiqueBrass, Math.PI / 16);

  // Tier 1 Storm-Slate octagonal platform
  const basePlinthTier1 = buildRawTurnedLoft(
    [
      { y: 0.18, rx: 1.27, rz: 1.27, fluteAmp: 0.02 },
      { y: 0.24, rx: 1.25, rz: 1.25, fluteAmp: 0.02 },
      { y: 0.42, rx: 1.2, rz: 1.2, fluteAmp: 0.018 },
      { y: 0.47, rx: 1.13, rz: 1.13, fluteAmp: 0.016 },
    ],
    16,
    { capBottom: true, capTop: true, fluteLobes: 8, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, basePlinthTier1, TONE.stormSlateMid, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);

  // Verdigris copper step molding + brass rivet band
  const midCopperBand = buildRawHollowRevolve(
    [
      [1.14, 0.43],
      [1.2, 0.45],
      [1.21, 0.5],
      [1.16, 0.53],
      [1.1, 0.53],
    ],
    24,
    { fluteLobes: 8, fluteAmp: 0.015, angleOffset: Math.PI / 24 },
  );
  placeTonePart(archParts, midCopperBand, TONE.verdigrisCopper, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
  placeRivetRing(archParts, 16, 1.205, 0.478, 0.022, 0.028, TONE.antiqueBrass, Math.PI / 16);

  // Tier 2 Plinth crown & pylon socket (y = 0.46..0.72)
  const basePlinthTier2 = buildRawTurnedLoft(
    [
      { y: 0.46, rx: 1.12, rz: 1.12, fluteAmp: 0.018 },
      { y: 0.56, rx: 1.04, rz: 1.04, fluteAmp: 0.018 },
      { y: 0.66, rx: 0.86, rz: 0.86, fluteAmp: 0.016 },
      { y: 0.72, rx: 0.7, rz: 0.7, fluteAmp: 0.014 },
    ],
    16,
    { capBottom: true, capTop: true, fluteLobes: 8, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, basePlinthTier2, TONE.stormSlateDark, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);

  // Upper copper socket collar ring
  const socketCollar = buildRawHollowRevolve(
    [
      [0.64, 0.66],
      [0.74, 0.68],
      [0.75, 0.74],
      [0.68, 0.77],
      [0.6, 0.77],
    ],
    24,
  );
  placeTonePart(archParts, socketCollar, TONE.rivetedCopper);

  // 4 diagonal sculpted plinth corner lugs (45/135/225/315 deg, grounded at y = 0.00, outer R = 1.42m)
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const lug = buildRawChamferedBlock(0.32, 0.28, 0.34, 0.045, {
      topTaperX: 0.74,
      topTaperZ: 0.78,
      bottomTaperX: 1.0,
      bottomTaperZ: 1.0,
    });
    placeTonePart(
      archParts,
      lug,
      TONE.dragonBronze,
      ca * 1.24,
      0.0,
      sa * 1.24,
      0,
      Math.PI * 0.5 - a,
      0,
      1,
      1,
      1,
      true,
    );
    const lugCap = buildRawChamferedBlock(0.22, 0.12, 0.24, 0.03, {
      topTaperX: 0.62,
      topTaperZ: 0.66,
    });
    placeTonePart(
      archParts,
      lugCap,
      TONE.verdigrisCopper,
      ca * 1.2,
      0.26,
      sa * 1.2,
      0,
      Math.PI * 0.5 - a,
      0,
    );
  }

  // -------------------------------------------------------------------------
  // 1B. 4 Radial Dragon-Bronze & Verdigris-Copper Anchor Fins (0/90/180/270 deg)
  // -------------------------------------------------------------------------
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const refTan: readonly [number, number, number] = [-sa, 0, ca];

    // Grounded riveted copper anchor shoe at fin foot (y = 0.00..0.28, extending to R = 1.40)
    const footShoe = buildRawChamferedBlock(0.24, 0.28, 0.36, 0.04, {
      topTaperX: 0.76,
      topTaperZ: 0.8,
    });
    placeTonePart(
      archParts,
      footShoe,
      TONE.rivetedCopper,
      ca * 1.22,
      0.0,
      sa * 1.22,
      0,
      Math.PI * 0.5 - a,
      0,
      1,
      1,
      1,
      true,
    );

    // Primary aerodynamic dragon-bronze fin spine sweeping from R=1.38 (y=0.08) to shaft at y=1.65
    const spinePts: [number, number, number][] = [];
    const spineHW: number[] = [];
    const spineHT: number[] = [];
    const finSegs = 12;
    for (let i = 0; i <= finSegs; i++) {
      const t = i / finSegs;
      const r = cubicBezier1D(1.36, 1.38, 0.94, 0.54, t);
      const y = cubicBezier1D(0.08, 0.56, 1.22, 1.66, t);
      spinePts.push([ca * r, y, sa * r]);
      spineHW.push(lerpNum(0.064, 0.036, t) + 0.012 * Math.sin(t * Math.PI));
      spineHT.push(lerpNum(0.095, 0.052, t) + 0.018 * Math.sin(t * Math.PI));
    }
    const finSpine = buildRawSweptRib(spinePts, spineHW, spineHT, {
      capEnds: true,
      bevelRatio: 0.32,
      refAxis: refTan,
    });
    placeTonePart(archParts, finSpine, TONE.dragonBronze, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);

    // Sculpted verdigris-copper aerodynamic web tucked cleanly between spine and shaft
    const webPts: [number, number, number][] = [];
    const webHW: number[] = [];
    const webHT: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const r = cubicBezier1D(1.06, 1.04, 0.78, 0.54, t);
      const y = cubicBezier1D(0.24, 0.62, 1.14, 1.56, t);
      webPts.push([ca * r, y, sa * r]);
      webHW.push(lerpNum(0.034, 0.022, t));
      webHT.push(lerpNum(0.22, 0.08, t));
    }
    const finWeb = buildRawSweptRib(webPts, webHW, webHT, {
      capEnds: true,
      bevelRatio: 0.28,
      refAxis: refTan,
    });
    placeTonePart(archParts, finWeb, TONE.verdigrisCopper);

    // 3 antique-brass structural pin bolts along each fin flank
    const boltT = [0.24, 0.52, 0.78];
    for (let b = 0; b < boltT.length; b++) {
      const bt = boltT[b];
      const br = cubicBezier1D(1.18, 1.18, 0.85, 0.55, bt);
      const by = cubicBezier1D(0.18, 0.6, 1.18, 1.6, bt);
      const pin = buildRawTurnedLoft(
        [
          { y: -0.075, rx: 0.024 },
          { y: -0.05, rx: 0.032 },
          { y: 0.05, rx: 0.032 },
          { y: 0.075, rx: 0.024 },
        ],
        6,
        { capTop: true, capBottom: true },
      );
      placeTonePart(
        archParts,
        pin,
        TONE.antiqueBrass,
        ca * br,
        by,
        sa * br,
        Math.PI * 0.5,
        -a,
        0,
        1,
        1,
        1,
        false,
        true,
        'YXZ',
      );
    }

    // Upper copper clasp knuckle locking fin into lower waist collar
    const claspKnuckle = buildRawChamferedBlock(0.16, 0.18, 0.16, 0.03, {
      topTaperX: 0.82,
      topTaperZ: 0.76,
    });
    placeTonePart(
      archParts,
      claspKnuckle,
      TONE.rivetedCopper,
      ca * 0.58,
      1.56,
      sa * 0.58,
      0,
      Math.PI * 0.5 - a,
      0,
    );
  }

  // -------------------------------------------------------------------------
  // 1C. Tapering Aerodynamic Dragon-Bronze & Slate Pylon Shaft (y = 0.68..3.62)
  // -------------------------------------------------------------------------
  const shaftRings: TurnedRing[] = [];
  const shaftSegs = 14;
  for (let i = 0; i <= shaftSegs; i++) {
    const t = i / shaftSegs;
    const y = lerpNum(0.68, 3.58, t);
    // Smooth aerodynamic entasis taper from R = 0.60 down to R = 0.36
    const r = lerpNum(0.6, 0.36, Math.pow(t, 0.92)) + 0.012 * Math.sin(t * Math.PI);
    shaftRings.push({ y, rx: r, rz: r, fluteAmp: 0.055 });
  }
  const pylonShaft = buildRawTurnedLoft(shaftRings, 32, {
    capBottom: true,
    capTop: true,
    fluteLobes: 8,
    angleOffset: Math.PI / 8,
  });
  placeTonePart(archParts, pylonShaft, TONE.stormSlateMid);

  // 8 embossed vertical dragon-bronze wind-flute ribs along the shaft
  for (let k = 0; k < 8; k++) {
    const a = k * (Math.PI * 0.25) + Math.PI / 8;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    const hts: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const y = lerpNum(0.74, 3.5, t);
      const r = lerpNum(0.605, 0.368, Math.pow(t, 0.92)) + 0.012 * Math.sin(t * Math.PI);
      pts.push([ca * r, y, sa * r]);
      hws.push(lerpNum(0.034, 0.022, t));
      hts.push(lerpNum(0.032, 0.02, t));
    }
    const rib = buildRawSweptRib(pts, hws, hts, {
      capEnds: true,
      bevelRatio: 0.34,
      refAxis: [-sa, 0, ca],
    });
    placeTonePart(archParts, rib, TONE.dragonBronze);
  }

  // 3 riveted verdigris-copper & antique-brass waist collars
  const collarSpecs: readonly { y: number; rIn: number; rOut: number; h: number; rivets: number }[] = [
    { y: 1.66, rIn: 0.51, rOut: 0.62, h: 0.19, rivets: 12 },
    { y: 2.52, rIn: 0.44, rOut: 0.535, h: 0.17, rivets: 12 },
    { y: 3.3, rIn: 0.37, rOut: 0.455, h: 0.15, rivets: 8 },
  ];
  for (let c = 0; c < collarSpecs.length; c++) {
    const cs = collarSpecs[c];
    const hh = cs.h * 0.5;
    const coreCollar = buildRawHollowRevolve(
      [
        [cs.rIn, cs.y - hh],
        [cs.rOut - 0.02, cs.y - hh * 0.72],
        [cs.rOut, cs.y],
        [cs.rOut - 0.02, cs.y + hh * 0.72],
        [cs.rIn, cs.y + hh],
      ],
      24,
      { fluteLobes: 8, fluteAmp: 0.014 },
    );
    placeTonePart(archParts, coreCollar, c === 2 ? TONE.rivetedCopper : TONE.verdigrisCopper);

    const lowerLip = buildRawFacetedRing(cs.rOut - 0.01, 0.018, 6, 24);
    placeTonePart(archParts, lowerLip, TONE.antiqueBrass, 0, cs.y - hh * 0.75, 0);
    const upperLip = buildRawFacetedRing(cs.rOut - 0.01, 0.018, 6, 24);
    placeTonePart(archParts, upperLip, TONE.antiqueBrass, 0, cs.y + hh * 0.75, 0);

    placeRivetRing(archParts, cs.rivets, cs.rOut + 0.004, cs.y, 0.017, 0.022, TONE.antiqueBrass, Math.PI / cs.rivets);
  }

  // 4 aerodynamic brass wind-vane baffles on mid waist collar (45/135/225/315 deg)
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const vane = buildRawTaperedSpire(0.028, 0.075, 0.24, 6, { midBulge: 0.8, leanZ: 0.04 });
    placeTonePart(
      archParts,
      vane,
      TONE.antiqueBrass,
      ca * 0.53,
      2.48,
      sa * 0.53,
      0.52,
      Math.PI * 0.5 - a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
  }

  // 4 Glowing Recessed Cobalt-Cyan Wind-Gauge Channels (0/90/180/270 deg, y = 1.78..3.20)
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;

    // Left & right beveled bronze gauge rails
    for (let side = -1; side <= 1; side += 2) {
      const railPts: [number, number, number][] = [];
      const railHW: number[] = [];
      const railHT: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const y = lerpNum(1.78, 3.2, t);
        const sT = (y - 0.68) / (3.58 - 0.68);
        const rBase = lerpNum(0.6, 0.36, Math.pow(sT, 0.92)) + 0.012 * Math.sin(sT * Math.PI);
        const r = rBase * 0.96 + 0.02;
        const off = side * 0.056;
        railPts.push([ca * r + tx * off, y, sa * r + tz * off]);
        railHW.push(0.015);
        railHT.push(0.018);
      }
      const rail = buildRawSweptRib(railPts, railHW, railHT, {
        capEnds: true,
        bevelRatio: 0.3,
        refAxis: [tx, 0, tz],
      });
      placeTonePart(archParts, rail, TONE.dragonBronze);
    }

    // Glowing recessed cobalt-cyan wind-gauge core strip
    const glowPts: [number, number, number][] = [];
    const glowHW: number[] = [];
    const glowHT: number[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const y = lerpNum(1.81, 3.17, t);
      const sT = (y - 0.68) / (3.58 - 0.68);
      const rBase = lerpNum(0.6, 0.36, Math.pow(sT, 0.92)) + 0.012 * Math.sin(sT * Math.PI);
      const r = rBase * 0.96 + 0.012;
      glowPts.push([ca * r, y, sa * r]);
      glowHW.push(0.036);
      glowHT.push(0.014);
    }
    const glowStrip = buildRawSweptRib(glowPts, glowHW, glowHT, {
      capEnds: true,
      bevelRatio: 0.25,
      refAxis: [tx, 0, tz],
    });
    placeLuminousPart(emissiveParts, glowStrip, [0.42, 0.84, 0.9], [0.12, 0.56, 0.88]);

    // 4 antique-brass gauge tick bars across the glowing wind-gauge
    for (let tick = 0; tick < 4; tick++) {
      const y = lerpNum(2.0, 3.0, tick / 3);
      const sT = (y - 0.68) / (3.58 - 0.68);
      const rBase = lerpNum(0.6, 0.36, Math.pow(sT, 0.92)) + 0.012 * Math.sin(sT * Math.PI);
      const r = rBase * 0.96 + 0.026;
      const bar = buildRawChamferedBlock(0.12, 0.022, 0.024, 0.005);
      placeTonePart(
        archParts,
        bar,
        TONE.antiqueBrass,
        ca * r,
        y,
        sa * r,
        0,
        Math.PI * 0.5 - a,
        0,
      );
    }
  }

  // -------------------------------------------------------------------------
  // 1D. Flared Copper-and-Brass Inductor Capital (y = 3.45..3.74)
  // -------------------------------------------------------------------------
  const capitalBody = buildRawTurnedLoft(
    [
      { y: 3.44, rx: 0.38, rz: 0.38, fluteAmp: 0.02 },
      { y: 3.5, rx: 0.45, rz: 0.45, fluteAmp: 0.022 },
      { y: 3.57, rx: 0.57, rz: 0.57, fluteAmp: 0.026 },
      { y: 3.63, rx: 0.66, rz: 0.66, fluteAmp: 0.026 },
      { y: 3.68, rx: 0.64, rz: 0.64, fluteAmp: 0.02 },
      { y: 3.72, rx: 0.5, rz: 0.5, fluteAmp: 0.015 },
      { y: 3.74, rx: 0.32, rz: 0.32, fluteAmp: 0.01 },
    ],
    24,
    { capBottom: true, capTop: true, fluteLobes: 8, angleOffset: Math.PI / 24 },
  );
  placeTonePart(archParts, capitalBody, TONE.rivetedCopper);

  const capitalBrassRim = buildRawFacetedRing(0.61, 0.028, 8, 32, 0.9, 1.0);
  placeTonePart(archParts, capitalBrassRim, TONE.antiqueBrass, 0, 3.66, 0);

  const capitalInnerCollar = buildRawFacetedRing(0.32, 0.022, 8, 24, 0.9, 1.0);
  placeTonePart(archParts, capitalInnerCollar, TONE.antiqueBrass, 0, 3.73, 0);

  // Recessed glowing cobalt induction emitter dish at capital crown (y = 3.73..3.76)
  const emitterDish = buildRawTurnedLoft(
    [
      { y: 3.72, rx: 0.24 },
      { y: 3.75, rx: 0.2 },
      { y: 3.77, rx: 0.09 },
    ],
    16,
    { capBottom: true, capTop: true },
  );
  placeLuminousPart(emissiveParts, emitterDish, [0.5, 0.86, 0.9], [0.18, 0.62, 0.88]);

  // 8 sculpted cooling bracket fins supporting the flared capital
  for (let k = 0; k < 8; k++) {
    const a = k * (Math.PI * 0.25);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const bracketPts: [number, number, number][] = [
      [ca * 0.39, 3.36, sa * 0.39],
      [ca * 0.48, 3.47, sa * 0.48],
      [ca * 0.6, 3.6, sa * 0.6],
      [ca * 0.63, 3.65, sa * 0.63],
    ];
    const bracket = buildRawSweptRib(bracketPts, [0.022, 0.024, 0.022, 0.018], [0.036, 0.044, 0.04, 0.028], {
      capEnds: true,
      bevelRatio: 0.3,
      refAxis: [-sa, 0, ca],
    });
    placeTonePart(archParts, bracket, TONE.dragonBronze);
  }

  // -------------------------------------------------------------------------
  // 1E. 4 Arched Copper Conductor Horns (45/135/225/315 deg, y = 3.55..4.98)
  //     Bowing smoothly outward to R = 0.92m, curving inward to copper
  //     corona-sphere tips at exact R_tip = 0.68m, y_tip = 4.86m
  // -------------------------------------------------------------------------
  const hornTipR = 0.68;
  const hornTipY = 4.86;
  const hornAngles: number[] = [];
  const hornTips: [number, number, number][] = [];

  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI * 0.5;
    hornAngles.push(a);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const refTan: readonly [number, number, number] = [-sa, 0, ca];
    hornTips.push([ca * hornTipR, hornTipY, sa * hornTipR]);

    const hornPts: [number, number, number][] = [];
    const hornHW: number[] = [];
    const hornHT: number[] = [];
    const innerPts: [number, number, number][] = [];
    const innerHW: number[] = [];
    const innerHT: number[] = [];
    const hSegs = 16;

    // Two-segment smooth C1 cubic Bezier profile for the arched conductor horn:
    // Lower half (t 0..0.55): (0.50, 3.55) -> bowing smoothly outward to apex R=0.92 at y=4.34
    // Upper half (t 0.55..1.0): arching up to crest y=4.98 (r=0.80) and curving inward to (0.68, 4.86)
    const splitT = 0.52;
    for (let i = 0; i <= hSegs; i++) {
      const t = i / hSegs;
      let r: number;
      let y: number;
      if (t <= splitT) {
        const u = t / splitT;
        r = cubicBezier1D(0.5, 0.78, 0.92, 0.92, u);
        y = cubicBezier1D(3.55, 3.68, 3.96, 4.34, u);
      } else {
        const u = (t - splitT) / (1 - splitT);
        r = cubicBezier1D(0.92, 0.92, 0.82, hornTipR, u);
        y = cubicBezier1D(4.34, 4.76, 5.02, hornTipY, u);
      }
      hornPts.push([ca * r, y, sa * r]);
      const taper = 1 - t * 0.52;
      hornHW.push(0.076 * taper);
      hornHT.push(0.084 * taper);

      const rIn = r - 0.044 * (1 - t * 0.35);
      const yIn = y - 0.012 * (1 - t);
      innerPts.push([ca * rIn, yIn, sa * rIn]);
      innerHW.push(0.036 * taper);
      innerHT.push(0.042 * taper);
    }

    const copperHorn = buildRawSweptRib(hornPts, hornHW, hornHT, {
      capEnds: true,
      bevelRatio: 0.34,
      refAxis: refTan,
    });
    placeTonePart(archParts, copperHorn, TONE.rivetedCopper);

    const bronzeSpine = buildRawSweptRib(innerPts, innerHW, innerHT, {
      capEnds: true,
      bevelRatio: 0.3,
      refAxis: refTan,
    });
    placeTonePart(archParts, bronzeSpine, TONE.dragonBronze);

    // Verdigris-copper side gusset nestled at the horn shoulder root
    const gussetPts: [number, number, number][] = [
      [ca * 0.54, 3.58, sa * 0.54],
      [ca * 0.72, 3.74, sa * 0.72],
      [ca * 0.84, 3.98, sa * 0.84],
      [ca * 0.87, 4.2, sa * 0.87],
    ];
    const gusset = buildRawSweptRib(gussetPts, [0.09, 0.086, 0.068, 0.036], [0.045, 0.042, 0.034, 0.02], {
      capEnds: true,
      bevelRatio: 0.3,
      refAxis: refTan,
    });
    placeTonePart(archParts, gusset, TONE.verdigrisCopper);

    // 3 antique-brass insulator rings aligned strictly perpendicular to the horn tangent
    const ringIndices = [4, 9, 13];
    for (let ri = 0; ri < ringIndices.length; ri++) {
      const idxPt = ringIndices[ri];
      const p = hornPts[idxPt];
      const pPrev = hornPts[Math.max(0, idxPt - 1)];
      const pNext = hornPts[Math.min(hSegs, idxPt + 1)];
      const axis: readonly [number, number, number] = [
        pNext[0] - pPrev[0],
        pNext[1] - pPrev[1],
        pNext[2] - pPrev[2],
      ];
      const majorR = lerpNum(0.086, 0.056, idxPt / hSegs);
      const insRing = buildRawOrientedRing(p, axis, majorR, 0.017, 6, 16);
      placeTonePart(archParts, insRing, TONE.antiqueBrass);
    }

    // Gleaming copper corona-sphere tip centered strictly at (cos(a)*0.68, 4.86, sin(a)*0.68)
    const tipPos = hornTips[k];
    const coronaSphere = buildRawFacetedOrb(0.076, 8, 14, 0.012);
    placeTonePart(archParts, coronaSphere, TONE.rivetedCopper, tipPos[0], tipPos[1], tipPos[2]);

    const tipDirToOrb: readonly [number, number, number] = [
      -tipPos[0],
      4.46 - tipPos[1],
      -tipPos[2],
    ];
    const coronaBand = buildRawOrientedRing(tipPos, tipDirToOrb, 0.08, 0.014, 6, 16);
    placeTonePart(archParts, coronaBand, TONE.antiqueBrass);

    // Glowing cobalt discharge node facing the storm-orb
    const dLen = Math.hypot(tipDirToOrb[0], tipDirToOrb[1], tipDirToOrb[2]) || 1;
    const dischargeNode = buildRawFacetedOrb(0.032, 6, 10, 0.01);
    placeLuminousPart(
      emissiveParts,
      dischargeNode,
      [0.54, 0.88, 0.9],
      [0.2, 0.66, 0.9],
      tipPos[0] + (tipDirToOrb[0] / dLen) * 0.064,
      tipPos[1] + (tipDirToOrb[1] / dLen) * 0.064,
      tipPos[2] + (tipDirToOrb[2] / dLen) * 0.064,
    );
  }

  // Merge static architectural body & static HDR emissive inlays
  const bodyGeo = mergeSculptedGeos(archParts, true, true);
  const bodyMat = createBakedArchMat();
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = `${prefix}_body_mesh`;
  bodyMesh.rotation.order = 'ZYX';
  root.add(bodyMesh);
  geometries.push(bodyGeo);
  materials.push(bodyMat);

  const staticEmissiveGeo = mergeSculptedGeos(emissiveParts, true, false);
  const staticEmissiveMat = createHdrEmissiveMat(0.42, 1.4, 1.74, 1.76, true);
  const staticEmissiveMesh = new THREE.Mesh(staticEmissiveGeo, staticEmissiveMat);
  staticEmissiveMesh.name = `${prefix}_gauges_emissive_mesh`;
  staticEmissiveMesh.rotation.order = 'ZYX';
  root.add(staticEmissiveMesh);
  geometries.push(staticEmissiveGeo);
  materials.push(staticEmissiveMat);

  // -------------------------------------------------------------------------
  // 1F. Levitating Twin-Gyro Cobalt Storm-Orb (strictly centered at (0, 4.46, 0))
  //     R_orb = 0.22m
  //     gyroInner: majorR = 0.31m, minorR = 0.022m -> inner 0.288m (68mm >= 25mm clear!)
  //     gyroOuter: majorR = 0.41m, minorR = 0.024m -> inner 0.386m (54mm >= 25mm clear!),
  //                outer 0.434m vs horn tips 0.68m (246mm clear!)
  // -------------------------------------------------------------------------
  const stormOrbPivot = new THREE.Group();
  stormOrbPivot.name = `${prefix}_stormOrbPivot`;
  stormOrbPivot.position.set(0, 4.46, 0);
  stormOrbPivot.rotation.order = 'ZYX';
  root.add(stormOrbPivot);

  const orbParts: THREE.BufferGeometry[] = [];
  const rawOrb = buildRawFacetedOrb(0.216, 12, 16, 0.018);
  placeLuminousPart(orbParts, rawOrb, [0.56, 0.88, 0.9], [0.16, 0.56, 0.88]);
  const orbGeo = mergeSculptedGeos(orbParts, true, false);
  const orbMat = createHdrEmissiveMat(0.46, 1.5, 1.76, 1.78, true);
  const orbMesh = new THREE.Mesh(orbGeo, orbMat);
  orbMesh.name = `${prefix}_storm_orb_mesh`;
  orbMesh.rotation.order = 'ZYX';
  stormOrbPivot.add(orbMesh);
  geometries.push(orbGeo);
  materials.push(orbMat);

  // Inner counter-rotating antique-brass gyro-ring (majorR = 0.31, minorR = 0.022)
  const gyroInnerPivot = new THREE.Group();
  gyroInnerPivot.name = `${prefix}_gyroInnerPivot`;
  gyroInnerPivot.rotation.order = 'ZYX';
  stormOrbPivot.add(gyroInnerPivot);

  const innerGyroParts: THREE.BufferGeometry[] = [];
  const innerRingRaw = buildRawFacetedRing(0.31, 0.022, 8, 36, 1.0, 1.0);
  placeTonePart(innerGyroParts, innerRingRaw, TONE.antiqueBrass);
  // 4 flush axial gimbal ticks strictly within r in [0.294, 0.326] (preserving full 68mm/54mm radial clearances)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5;
    const tick = buildRawChamferedBlock(0.024, 0.052, 0.026, 0.006);
    placeTonePart(
      innerGyroParts,
      tick,
      TONE.rivetedCopper,
      Math.cos(a) * 0.31,
      -0.026,
      Math.sin(a) * 0.31,
      0,
      Math.PI * 0.5 - a,
      0,
    );
  }
  const innerGyroGeo = mergeSculptedGeos(innerGyroParts, true, false);
  const innerGyroMesh = new THREE.Mesh(innerGyroGeo, bodyMat);
  innerGyroMesh.name = `${prefix}_gyro_inner_mesh`;
  innerGyroMesh.rotation.order = 'ZYX';
  gyroInnerPivot.add(innerGyroMesh);
  geometries.push(innerGyroGeo);

  // Outer counter-rotating dragon-bronze gyro-ring (majorR = 0.41, minorR = 0.024)
  const gyroOuterPivot = new THREE.Group();
  gyroOuterPivot.name = `${prefix}_gyroOuterPivot`;
  gyroOuterPivot.rotation.order = 'ZYX';
  stormOrbPivot.add(gyroOuterPivot);

  const outerGyroParts: THREE.BufferGeometry[] = [];
  const outerRingRaw = buildRawFacetedRing(0.41, 0.024, 8, 44, 1.0, 1.0);
  placeTonePart(outerGyroParts, outerRingRaw, TONE.dragonBronze);
  // 8 flush axial compass ticks strictly within r in [0.392, 0.428] (preserving full 54mm/246mm clearances)
  for (let i = 0; i < 8; i++) {
    const a = i * (Math.PI * 0.25);
    const tick = buildRawChamferedBlock(0.026, 0.058, 0.028, 0.006);
    placeTonePart(
      outerGyroParts,
      tick,
      i % 2 === 0 ? TONE.antiqueBrass : TONE.rivetedCopper,
      Math.cos(a) * 0.41,
      -0.029,
      Math.sin(a) * 0.41,
      0,
      Math.PI * 0.5 - a,
      0,
    );
  }
  const outerGyroGeo = mergeSculptedGeos(outerGyroParts, true, false);
  const outerGyroMesh = new THREE.Mesh(outerGyroGeo, bodyMat);
  outerGyroMesh.name = `${prefix}_gyro_outer_mesh`;
  outerGyroMesh.rotation.order = 'ZYX';
  gyroOuterPivot.add(outerGyroMesh);
  geometries.push(outerGyroGeo);

  // -------------------------------------------------------------------------
  // 1G. Smooth Asymmetric Curved Cyan Plasma Arcs (segs = 30 >= 28!)
  //     4 horn-tip -> orb arcs, 4 adjacent horn-tip sky-arcs (monotonic aNext!),
  //     1 central upward induction filament
  // -------------------------------------------------------------------------
  const plasmaParts: THREE.BufferGeometry[] = [];
  const arcSegs = 30;

  // 4 asymmetric curved plasma arcs anchored directly into the 4 copper corona-sphere tips
  const orbYawOffsets = [-0.16, 0.21, -0.11, 0.17];
  const orbYOffsets = [0.05, -0.06, 0.07, -0.04];
  const arcSwingDirs = [1.0, -1.0, 0.85, -0.92];
  const arcArchLift = [0.16, 0.09, 0.19, 0.12];

  for (let k = 0; k < 4; k++) {
    const a = hornAngles[k];
    const startPt = hornTips[k];
    const endAng = a + orbYawOffsets[k];
    const endPt: readonly [number, number, number] = [
      Math.cos(endAng) * 0.24,
      4.46 + orbYOffsets[k],
      Math.sin(endAng) * 0.24,
    ];

    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;
    const sw = arcSwingDirs[k];
    const lift = arcArchLift[k];

    const c1: readonly [number, number, number] = [
      ca * 0.54 + tx * (0.09 * sw),
      4.88 + lift * 0.55,
      sa * 0.54 + tz * (0.09 * sw),
    ];
    const c2: readonly [number, number, number] = [
      ca * 0.36 - tx * (0.07 * sw),
      4.56 + lift * 0.45,
      sa * 0.36 - tz * (0.07 * sw),
    ];

    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    for (let i = 0; i <= arcSegs; i++) {
      const t = i / arcSegs;
      const p = cubicBezier3D(startPt, c1, c2, endPt, t);
      const env = Math.sin(t * Math.PI);
      const waveT = env * (0.028 * Math.sin(t * TAU + k * 1.4) + 0.012 * Math.sin(t * Math.PI * 3.0 - k));
      const waveY = env * (0.022 * Math.cos(t * TAU * 0.75 + k * 2.1));
      pts.push([p[0] + tx * waveT, p[1] + waveY, p[2] + tz * waveT]);
      hws.push(0.015 + 0.019 * env);
    }
    addCrossedArcRibbons(plasmaParts, pts, hws, [0, 1, 0], [tx, 0, tz]);
  }

  // 4 asymmetric high-frequency organic sky-arcs bridging adjacent horn tips
  // Strictly monotonic aNext = a0 + Math.PI * 0.5 (ZERO modulo wrapping!)
  const skyPeakY = [5.23, 5.13, 5.25, 5.11];
  const skyPeakSkew = [-0.14, 0.16, -0.09, 0.13];
  const skyRadPeak = [0.76, 0.84, 0.73, 0.81];

  for (let k = 0; k < 4; k++) {
    const a0 = hornAngles[k];
    const aNext = a0 + Math.PI * 0.5;
    const pts: [number, number, number][] = [];
    const hws: number[] = [];

    for (let i = 0; i <= arcSegs; i++) {
      const t = i / arcSegs;
      const env = Math.sin(t * Math.PI);
      const skewedEnv = Math.sin(Math.pow(t, 1.0 + skyPeakSkew[k]) * Math.PI);
      const ang = lerpNum(a0, aNext, t) + 0.055 * env * Math.sin(t * TAU + k * 1.3);
      const rad =
        lerpNum(hornTipR, skyRadPeak[k], skewedEnv) +
        0.026 * env * Math.sin(t * Math.PI * 3.0 + k * 1.7);
      const y =
        lerpNum(hornTipY, skyPeakY[k], skewedEnv) +
        0.024 * env * Math.sin(t * Math.PI * 2.5 - k * 1.1);
      pts.push([Math.cos(ang) * rad, y, Math.sin(ang) * rad]);
      hws.push(0.013 + 0.018 * env);
    }
    const midAng = a0 + Math.PI * 0.25;
    addCrossedArcRibbons(plasmaParts, pts, hws, [0, 1, 0], [Math.cos(midAng), 0, Math.sin(midAng)]);
  }

  // 1 central upward induction filament from inductor capital (y = 3.74) to storm-orb bottom (y = 4.22)
  const inductPts: [number, number, number][] = [];
  const inductHW: number[] = [];
  for (let i = 0; i <= arcSegs; i++) {
    const t = i / arcSegs;
    const env = Math.sin(t * Math.PI);
    const ang = t * Math.PI * 2.2 + 0.4;
    const rad = 0.034 * env;
    inductPts.push([Math.cos(ang) * rad, lerpNum(3.74, 4.22, t), Math.sin(ang) * rad]);
    inductHW.push(0.016 + 0.016 * env);
  }
  addCrossedArcRibbons(plasmaParts, inductPts, inductHW, [1, 0, 0], [0, 0, 1]);

  const plasmaArcsGeo = mergeUvEffectGeos(plasmaParts);
  const plasmaArcsMat = new THREE.ShaderMaterial({
    vertexShader: OBELISK_EFFECT_VERT,
    fragmentShader: TEMPEST_PLASMA_ARC_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uSworn: { value: 0 },
      uSeed: { value: 1.37 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  const plasmaArcsMesh = new THREE.Mesh(plasmaArcsGeo, plasmaArcsMat);
  plasmaArcsMesh.name = `${prefix}_plasmaArcsMesh`;
  plasmaArcsMesh.rotation.order = 'ZYX';
  root.add(plasmaArcsMesh);
  geometries.push(plasmaArcsGeo);
  materials.push(plasmaArcsMat);

  // -------------------------------------------------------------------------
  // 1H. Swirling Gale Sparks (galeSparksPivot — 8 faceted cobalt-gold motes)
  //     Orbiting around R = 0.96..1.24m, y = 3.20..5.10m
  // -------------------------------------------------------------------------
  const galeSparksPivot = new THREE.Group();
  galeSparksPivot.name = `${prefix}_galeSparksPivot`;
  galeSparksPivot.rotation.order = 'ZYX';
  root.add(galeSparksPivot);

  const sparkParts: THREE.BufferGeometry[] = [];
  const sparkRadii = [1.02, 1.18, 0.98, 1.22, 1.06, 1.24, 0.96, 1.15];
  const sparkYs = [3.32, 3.74, 4.18, 4.62, 5.04, 3.55, 4.42, 4.88];
  const sparkScales = [0.056, 0.048, 0.062, 0.052, 0.046, 0.058, 0.05, 0.054];

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.22;
    const r = sparkRadii[i];
    const y = sparkYs[i];
    const sc = sparkScales[i];
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;

    const moteCore = buildRawDiamondCrystal(sc * 0.72, sc * 2.4, 6);
    placeLuminousPart(
      sparkParts,
      moteCore,
      [0.64, 0.88, 0.9],
      [0.82, 0.72, 0.34],
      cx,
      y,
      cz,
      0.34,
      -a,
      0.72,
      1,
      1,
      1,
      'YXZ',
    );
    const moteTail = buildRawTaperedSpire(sc * 0.36, sc * 0.36, sc * 2.1, 4);
    placeLuminousPart(
      sparkParts,
      moteTail,
      [0.32, 0.76, 0.9],
      [0.14, 0.5, 0.84],
      cx - Math.sin(a) * sc * 0.9,
      y - sc * 0.4,
      cz + Math.cos(a) * sc * 0.9,
      1.28,
      -a,
      0.24,
      1,
      1,
      1,
      'YXZ',
    );
  }

  const galeSparksGeo = mergeSculptedGeos(sparkParts, true, false);
  const galeSparksMat = createHdrEmissiveMat(0.62, 1.44, 1.74, 1.76, true);
  const galeSparksMesh = new THREE.Mesh(galeSparksGeo, galeSparksMat);
  galeSparksMesh.name = `${prefix}_gale_sparks_mesh`;
  galeSparksMesh.rotation.order = 'ZYX';
  galeSparksPivot.add(galeSparksMesh);
  geometries.push(galeSparksGeo);
  materials.push(galeSparksMat);

  // Zero-allocation update loop
  const update = (time: number, swornFactor: number, seed: number): void => {
    const sworn = clampNum(swornFactor, 0, 1);
    const phase = seed * 1.73;
    const spinMul = 1.0 + sworn * 0.85;

    // Storm-orb vertical hover (strictly inside horn & capital clearances)
    stormOrbPivot.position.y = 4.46 + Math.sin(time * 2.1 + phase) * 0.048;
    orbMesh.rotation.y = time * 0.85 * spinMul + phase;
    orbMesh.rotation.x = Math.sin(time * 1.3 + phase) * 0.18;

    // Twin counter-rotating gyro-rings ('ZYX' Euler order)
    gyroInnerPivot.rotation.y = time * 1.95 * spinMul + phase;
    gyroInnerPivot.rotation.x = 0.58 + Math.sin(time * 1.45 + phase) * 0.34;
    gyroInnerPivot.rotation.z = 0.28 + Math.cos(time * 1.15 + phase) * 0.24;

    gyroOuterPivot.rotation.y = -time * 1.28 * spinMul - phase * 0.7;
    gyroOuterPivot.rotation.x = -0.44 + Math.cos(time * 1.05 + phase) * 0.3;
    gyroOuterPivot.rotation.z = -0.32 + Math.sin(time * 0.92 + phase) * 0.22;

    // Swirling gale sparks orbit + gentle lift wave
    galeSparksPivot.rotation.y = time * (0.72 + sworn * 0.48) + phase * 0.5;
    galeSparksPivot.position.y = Math.sin(time * 1.6 + phase) * 0.06;
    galeSparksPivot.rotation.x = Math.sin(time * 0.85 + phase) * 0.045;
    galeSparksPivot.rotation.z = Math.cos(time * 0.75 + phase) * 0.045;

    // Plasma shader uniforms
    plasmaArcsMat.uniforms.uTime.value = time;
    plasmaArcsMat.uniforms.uSworn.value = sworn;
    plasmaArcsMat.uniforms.uSeed.value = phase;

    // Clamped HDR shimmer (strictly <= 1.78)
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.4 + phase);
    setClampedColor(
      orbMat.color,
      0.42 + sworn * 0.1 + pulse * 0.06,
      1.44 + sworn * 0.12 + pulse * 0.08,
      1.7 + sworn * 0.06 + pulse * 0.02,
      1.78,
    );
    setClampedColor(
      staticEmissiveMat.color,
      0.38 + sworn * 0.08 + pulse * 0.04,
      1.32 + sworn * 0.16 + pulse * 0.08,
      1.68 + sworn * 0.06 + pulse * 0.02,
      1.76,
    );
    setClampedColor(
      galeSparksMat.color,
      0.58 + sworn * 0.12 + pulse * 0.06,
      1.38 + sworn * 0.14 + pulse * 0.08,
      1.68 + sworn * 0.06 + pulse * 0.02,
      1.76,
    );
  };

  update(0, 0, 0);

  return {
    kind: 'tempest_gale_monolith',
    root,
    geometries,
    materials,
    update,
  };
}

// ---------------------------------------------------------------------------
// 2. NIGHTLORD ECLIPSE STELE
// ---------------------------------------------------------------------------

function buildNightlordEclipseStele(prefix: string): ObeliskRig {
  const root = new THREE.Group();
  root.name = `${prefix}_root`;
  root.rotation.order = 'ZYX';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const archParts: THREE.BufferGeometry[] = [];
  const emissiveParts: THREE.BufferGeometry[] = [];

  // -------------------------------------------------------------------------
  // 2A. Stepped Volcanic-Basalt Gothic Altar Plinth (y = 0.00..0.70, R = 1.40 -> 1.10)
  // -------------------------------------------------------------------------
  const plinthTier0 = buildRawTurnedLoft(
    [
      { y: 0.0, rx: 1.4, rz: 1.4, fluteAmp: 0.028 },
      { y: 0.05, rx: 1.4, rz: 1.4, fluteAmp: 0.028 },
      { y: 0.14, rx: 1.35, rz: 1.35, fluteAmp: 0.025 },
      { y: 0.19, rx: 1.25, rz: 1.25, fluteAmp: 0.022 },
    ],
    16,
    { capBottom: true, capTop: true, fluteLobes: 8, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, plinthTier0, TONE.volcanicBasalt, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);

  const plinthTier1 = buildRawTurnedLoft(
    [
      { y: 0.19, rx: 1.24, rz: 1.24, fluteAmp: 0.024 },
      { y: 0.25, rx: 1.21, rz: 1.21, fluteAmp: 0.024 },
      { y: 0.42, rx: 1.15, rz: 1.15, fluteAmp: 0.022 },
      { y: 0.47, rx: 1.1, rz: 1.1, fluteAmp: 0.02 },
    ],
    16,
    { capBottom: true, capTop: true, fluteLobes: 8, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, plinthTier1, TONE.basaltMid, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);

  // Dark-gold gothic collar molding between Tier 1 & Tier 2
  const plinthGoldMolding = buildRawHollowRevolve(
    [
      [1.09, 0.44],
      [1.14, 0.46],
      [1.14, 0.5],
      [1.09, 0.52],
      [1.04, 0.52],
    ],
    16,
    { fluteLobes: 8, fluteAmp: 0.018, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, plinthGoldMolding, TONE.darkGold);

  // Tier 2 Gothic altar pedestal (y = 0.47..0.70)
  const plinthTier2 = buildRawTurnedLoft(
    [
      { y: 0.47, rx: 1.1, rz: 1.1, fluteAmp: 0.022 },
      { y: 0.57, rx: 0.98, rz: 0.98, fluteAmp: 0.02 },
      { y: 0.65, rx: 0.78, rz: 0.78, fluteAmp: 0.018 },
      { y: 0.7, rx: 0.62, rz: 0.62, fluteAmp: 0.014 },
    ],
    16,
    { capBottom: true, capTop: true, fluteLobes: 8, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, plinthTier2, TONE.volcanicBasalt, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);

  // 4 Chamfered Gothic Corner Spurs (0/90/180/270 deg, grounded at y = 0.00, outer R = 1.42m)
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const spurBase = buildRawChamferedBlock(0.3, 0.34, 0.36, 0.045, {
      topTaperX: 0.68,
      topTaperZ: 0.72,
    });
    placeTonePart(
      archParts,
      spurBase,
      TONE.basaltMid,
      ca * 1.22,
      0.0,
      sa * 1.22,
      0,
      Math.PI * 0.5 - a,
      0,
      1,
      1,
      1,
      true,
    );
    const spurCap = buildRawTaperedSpire(0.095, 0.11, 0.22, 6, { midBulge: 0.7 });
    placeTonePart(
      archParts,
      spurCap,
      TONE.obsidianFacet,
      ca * 1.2,
      0.32,
      sa * 1.2,
      0,
      Math.PI * 0.5 - a,
      0,
    );
  }

  // Burnished dark-gold inlay trim ticks & recessed amethyst rune grooves on plinth
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + Math.PI / 16;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tickLower = buildRawChamferedBlock(0.042, 0.08, 0.036, 0.008);
    placeTonePart(
      archParts,
      tickLower,
      TONE.darkGold,
      ca * 1.355,
      0.08,
      sa * 1.355,
      0,
      Math.PI * 0.5 - a,
      0,
    );
  }

  for (let i = 0; i < 8; i++) {
    const a = i * (Math.PI * 0.25) + Math.PI / 8;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    // Dark-gold frame around recessed amethyst plinth rune groove
    const runeFrame = buildRawChamferedBlock(0.24, 0.12, 0.038, 0.01);
    placeTonePart(
      archParts,
      runeFrame,
      TONE.darkGold,
      ca * 1.18,
      0.27,
      sa * 1.18,
      0,
      Math.PI * 0.5 - a,
      0,
    );

    const runeGlow = buildRawChamferedBlock(0.17, 0.056, 0.024, 0.006);
    placeLuminousPart(
      emissiveParts,
      runeGlow,
      [0.72, 0.34, 0.9],
      [0.44, 0.14, 0.82],
      ca * 1.192,
      0.302,
      sa * 1.192,
      0,
      Math.PI * 0.5 - a,
      0,
    );

    const upperRune = buildRawDiamondCrystal(0.032, 0.11, 4);
    placeLuminousPart(
      emissiveParts,
      upperRune,
      [0.74, 0.36, 0.9],
      [0.46, 0.16, 0.84],
      ca * 0.96,
      0.59,
      sa * 0.96,
      0,
      Math.PI * 0.5 - a,
      0,
    );
  }

  // -------------------------------------------------------------------------
  // 2B. 4 Arched Gothic Buttress Spurs with Golden Clasp Rings (45/135/225/315 deg)
  //     Anchored into plinth at R = 1.06m, outermost elbow strictly <= 1.24m
  //     (R_buttress_max <= 1.24m << R_orbit 1.48m -> >= 24cm clearance!)
  // -------------------------------------------------------------------------
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const refTan: readonly [number, number, number] = [-sa, 0, ca];

    // Plinth pier shoe anchoring the buttress firmly into Tier 1/2 (outer edge <= 1.18m)
    const pier = buildRawChamferedBlock(0.22, 0.44, 0.24, 0.035, {
      topTaperX: 0.82,
      topTaperZ: 0.84,
    });
    placeTonePart(
      archParts,
      pier,
      TONE.volcanicBasalt,
      ca * 1.05,
      0.22,
      sa * 1.05,
      0,
      Math.PI * 0.5 - a,
      0,
    );

    // Primary arched gothic volcanic-basalt buttress rib (y = 0.56..2.85, max outer R <= 1.23m!)
    const mainPts: [number, number, number][] = [];
    const mainHW: number[] = [];
    const mainHT: number[] = [];
    const bSegs = 16;
    for (let i = 0; i <= bSegs; i++) {
      const t = i / bSegs;
      const r = cubicBezier1D(1.06, 1.19, 0.84, 0.39, t);
      const y = cubicBezier1D(0.56, 1.28, 2.28, 2.84, t);
      mainPts.push([ca * r, y, sa * r]);
      mainHW.push(lerpNum(0.068, 0.04, t));
      mainHT.push(lerpNum(0.088, 0.048, t));
    }
    const buttressArch = buildRawSweptRib(mainPts, mainHW, mainHT, {
      capEnds: true,
      bevelRatio: 0.34,
      refAxis: refTan,
    });
    placeTonePart(archParts, buttressArch, TONE.volcanicBasalt);

    // Outer obsidian chamfered spine accentuating the gothic arch silhouette (max R <= 1.235m)
    const outerSpinePts: [number, number, number][] = [];
    const outerSpineHW: number[] = [];
    const outerSpineHT: number[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const r = cubicBezier1D(1.09, 1.21, 0.87, 0.42, t);
      const y = cubicBezier1D(0.6, 1.32, 2.3, 2.82, t);
      outerSpinePts.push([ca * r, y, sa * r]);
      outerSpineHW.push(lerpNum(0.032, 0.02, t));
      outerSpineHT.push(lerpNum(0.026, 0.018, t));
    }
    const outerSpine = buildRawSweptRib(outerSpinePts, outerSpineHW, outerSpineHT, {
      capEnds: true,
      bevelRatio: 0.3,
      refAxis: refTan,
    });
    placeTonePart(archParts, outerSpine, TONE.obsidianFacet);

    // Secondary inner sub-arch rib & flying strut connecting into lower golden clasp ring (y = 1.78m)
    const subPts: [number, number, number][] = [
      [ca * 0.92, 0.62, sa * 0.92],
      [ca * 0.88, 1.22, sa * 0.88],
      [ca * 0.68, 1.66, sa * 0.68],
      [ca * 0.45, 1.78, sa * 0.45],
    ];
    const subArch = buildRawSweptRib(subPts, [0.044, 0.042, 0.038, 0.034], [0.052, 0.048, 0.044, 0.036], {
      capEnds: true,
      bevelRatio: 0.3,
      refAxis: refTan,
    });
    placeTonePart(archParts, subArch, TONE.basaltMid);

    // Gothic buttress shoulder pinnacle finial (at R = 1.13m, y = 1.16..1.72m -> outer edge <= 1.19m!)
    const pinnacle = buildRawTaperedSpire(0.056, 0.062, 0.56, 6, { midBulge: 0.66, basePinch: 0.94 });
    placeTonePart(
      archParts,
      pinnacle,
      TONE.basaltMid,
      ca * 1.13,
      1.16,
      sa * 1.13,
      0,
      Math.PI * 0.5 - a,
      0,
    );
    const pinnacleCollar = buildRawFacetedRing(0.064, 0.014, 6, 12);
    placeTonePart(archParts, pinnacleCollar, TONE.darkGold, ca * 1.13, 1.28, sa * 1.13);

    // Diagonal golden clasp brackets locking buttress into the two clasp rings
    const lowerClaspCap = buildRawChamferedBlock(0.14, 0.16, 0.16, 0.028);
    placeTonePart(
      archParts,
      lowerClaspCap,
      TONE.darkGold,
      ca * 0.48,
      1.7,
      sa * 0.48,
      0,
      Math.PI * 0.5 - a,
      0,
    );
    const upperClaspCap = buildRawChamferedBlock(0.13, 0.18, 0.15, 0.026, {
      topTaperX: 0.72,
      topTaperZ: 0.76,
    });
    placeTonePart(
      archParts,
      upperClaspCap,
      TONE.eclipseGold,
      ca * 0.41,
      2.75,
      sa * 0.41,
      0,
      Math.PI * 0.5 - a,
      0,
    );
  }

  // 2 Beveled Golden Clasp Rings around the stele shaft (y = 1.78m and y = 2.82m)
  const claspLower = buildRawHollowRevolve(
    [
      [0.41, 1.7],
      [0.49, 1.73],
      [0.51, 1.78],
      [0.49, 1.83],
      [0.41, 1.86],
    ],
    16,
    { fluteLobes: 8, fluteAmp: 0.02, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, claspLower, TONE.darkGold);
  const claspLowerRidge = buildRawFacetedRing(0.515, 0.016, 6, 24);
  placeTonePart(archParts, claspLowerRidge, TONE.eclipseGold, 0, 1.78, 0);

  const claspUpper = buildRawHollowRevolve(
    [
      [0.34, 2.73],
      [0.43, 2.76],
      [0.45, 2.82],
      [0.43, 2.88],
      [0.34, 2.91],
    ],
    16,
    { fluteLobes: 8, fluteAmp: 0.022, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, claspUpper, TONE.eclipseGold);
  const claspUpperRim = buildRawFacetedRing(0.455, 0.016, 6, 24);
  placeTonePart(archParts, claspUpperRim, TONE.darkGold, 0, 2.82, 0);

  // -------------------------------------------------------------------------
  // 2C. Slender Sculpted Obsidian Monolith Stele (y = 0.66..3.88, R = 0.48 -> 0.28)
  // -------------------------------------------------------------------------
  const steleRings: TurnedRing[] = [];
  const steleSegs = 16;
  for (let i = 0; i <= steleSegs; i++) {
    const t = i / steleSegs;
    const y = lerpNum(0.66, 3.88, t);
    const r = lerpNum(0.48, 0.28, Math.pow(t, 0.94));
    steleRings.push({ y, rx: r, rz: r, fluteAmp: 0.042 });
  }
  const obsidianStele = buildRawTurnedLoft(steleRings, 16, {
    capBottom: true,
    capTop: true,
    fluteLobes: 8,
    angleOffset: Math.PI / 16,
  });
  placeTonePart(archParts, obsidianStele, TONE.obsidianPitch);

  // 8 faceted obsidian knife-edge vertical corner ribs along the monolith
  for (let k = 0; k < 8; k++) {
    const a = k * (Math.PI * 0.25) + Math.PI / 8;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    const hts: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const y = lerpNum(0.7, 3.76, t);
      const r = lerpNum(0.485, 0.292, Math.pow(t, 0.94));
      pts.push([ca * r, y, sa * r]);
      hws.push(lerpNum(0.028, 0.018, t));
      hts.push(lerpNum(0.032, 0.02, t));
    }
    const edgeRib = buildRawSweptRib(pts, hws, hts, {
      capEnds: true,
      bevelRatio: 0.36,
      refAxis: [-sa, 0, ca],
    });
    placeTonePart(archParts, edgeRib, TONE.obsidianFacet);
  }

  // 4 deeply recessed gilded & amethyst vertical oath-script channels (0/90/180/270 deg)
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;

    // Gilded flanking channel bezels
    for (let side = -1; side <= 1; side += 2) {
      const bezelPts: [number, number, number][] = [];
      const bezelHW: number[] = [];
      const bezelHT: number[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const y = lerpNum(0.86, 3.58, t);
        const sT = (y - 0.66) / (3.88 - 0.66);
        const r = lerpNum(0.48, 0.28, Math.pow(sT, 0.94)) * 0.97 + 0.016;
        const off = side * 0.044;
        bezelPts.push([ca * r + tx * off, y, sa * r + tz * off]);
        bezelHW.push(0.012);
        bezelHT.push(0.016);
      }
      const bezel = buildRawSweptRib(bezelPts, bezelHW, bezelHT, {
        capEnds: true,
        bevelRatio: 0.3,
        refAxis: [tx, 0, tz],
      });
      placeTonePart(archParts, bezel, TONE.darkGold);
    }

    // Recessed glowing amethyst vertical oath-script core + sculpted diamond script glyphs
    const scriptPts: [number, number, number][] = [];
    const scriptHW: number[] = [];
    const scriptHT: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const y = lerpNum(0.9, 3.54, t);
      const sT = (y - 0.66) / (3.88 - 0.66);
      const r = lerpNum(0.48, 0.28, Math.pow(sT, 0.94)) * 0.97 + 0.011;
      scriptPts.push([ca * r, y, sa * r]);
      scriptHW.push(0.022);
      scriptHT.push(0.012);
    }
    const scriptStrip = buildRawSweptRib(scriptPts, scriptHW, scriptHT, {
      capEnds: true,
      bevelRatio: 0.24,
      refAxis: [tx, 0, tz],
    });
    placeLuminousPart(emissiveParts, scriptStrip, [0.76, 0.36, 0.9], [0.46, 0.16, 0.84]);

    // 5 carved amethyst diamond oath-glyphs & gilded chevron dividers along each face
    for (let g = 0; g < 5; g++) {
      const y = lerpNum(1.12, 3.36, g / 4);
      const sT = (y - 0.66) / (3.88 - 0.66);
      const r = lerpNum(0.48, 0.28, Math.pow(sT, 0.94)) * 0.97 + 0.022;
      const glyph = buildRawDiamondCrystal(0.024, 0.088, 4);
      placeLuminousPart(
        emissiveParts,
        glyph,
        [0.82, 0.42, 0.9],
        [0.52, 0.2, 0.86],
        ca * r,
        y,
        sa * r,
        0,
        Math.PI * 0.5 - a,
        0,
      );
      if (g < 4) {
        const yDiv = y + 0.28;
        const dT = (yDiv - 0.66) / (3.88 - 0.66);
        const rDiv = lerpNum(0.48, 0.28, Math.pow(dT, 0.94)) * 0.97 + 0.022;
        const divider = buildRawChamferedBlock(0.095, 0.02, 0.022, 0.005);
        placeTonePart(
          archParts,
          divider,
          TONE.darkGold,
          ca * rDiv,
          yDiv,
          sa * rDiv,
          0,
          Math.PI * 0.5 - a,
          0,
        );
      }
    }
  }

  // Gothic horned shoulder crown (y = 3.68..3.94) firmly socketing the golden crescent halo
  const shoulderCrown = buildRawTurnedLoft(
    [
      { y: 3.66, rx: 0.29, rz: 0.29, fluteAmp: 0.025 },
      { y: 3.74, rx: 0.37, rz: 0.32, fluteAmp: 0.025 },
      { y: 3.84, rx: 0.45, rz: 0.34, fluteAmp: 0.022 },
      { y: 3.92, rx: 0.39, rz: 0.29, fluteAmp: 0.018 },
      { y: 3.96, rx: 0.24, rz: 0.19, fluteAmp: 0.012 },
    ],
    16,
    { capBottom: true, capTop: true, fluteLobes: 8, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, shoulderCrown, TONE.obsidianFacet);

  const shoulderGoldBand = buildRawTurnedLoft(
    [
      { y: 3.74, rx: 0.4, rz: 0.34 },
      { y: 3.82, rx: 0.46, rz: 0.36 },
      { y: 3.88, rx: 0.42, rz: 0.33 },
    ],
    16,
    { capBottom: true, capTop: true, angleOffset: Math.PI / 16 },
  );
  placeTonePart(archParts, shoulderGoldBand, TONE.darkGold);

  // Sculpted gothic shoulder horn spurs (±X) and front/back obsidian cowl spikes (±Z)
  for (let side = -1; side <= 1; side += 2) {
    const outerSpur = buildRawTaperedSpire(0.056, 0.052, 0.34, 6, { leanX: side * 0.08, midBulge: 0.68 });
    placeTonePart(archParts, outerSpur, TONE.obsidianPitch, side * 0.39, 3.78, 0);

    const cowlSpike = buildRawTaperedSpire(0.05, 0.048, 0.28, 6, { leanZ: side * 0.05, midBulge: 0.68 });
    placeTonePart(archParts, cowlSpike, TONE.obsidianFacet, 0, 3.8, side * 0.3);
  }

  // -------------------------------------------------------------------------
  // 2D. Anchored Golden Dark-Sun Crescent Halo (y = 3.86..5.28m)
  //     Physically rooted into stele shoulders at (±0.26, 3.88, 0),
  //     sweeping around (0, 4.54, 0) with outer R = 0.65m -> inner edge 0.585m
  //     (>= 26.5cm clear of the 0.32m coronal ring!)
  // -------------------------------------------------------------------------
  const eclipseCenterY = 4.54;
  const crescentBaseBridge = buildRawChamferedBlock(0.58, 0.1, 0.14, 0.025, {
    topTaperX: 0.9,
    topTaperZ: 0.84,
  });
  placeTonePart(archParts, crescentBaseBridge, TONE.eclipseGold, 0, 3.83, 0);

  for (let side = -1; side <= 1; side += 2) {
    const cPts: [number, number, number][] = [];
    const cHW: number[] = [];
    const cHT: number[] = [];
    const cSegs = 22;

    // Two-segment C1 smooth crescent arch:
    // Rooted deeply at (side * 0.26, 3.86, 0) -> sweeping outward to (side * 0.65, 4.54, 0)
    // -> curving inward to tapered golden crescent horn tip at (side * 0.14, 5.27, 0)
    const split = 0.5;
    for (let i = 0; i <= cSegs; i++) {
      const t = i / cSegs;
      let x: number;
      let y: number;
      if (t <= split) {
        const u = t / split;
        x = cubicBezier1D(0.26, 0.54, 0.66, 0.65, u) * side;
        y = cubicBezier1D(3.86, 3.96, 4.24, eclipseCenterY, u);
      } else {
        const u = (t - split) / (1 - split);
        x = cubicBezier1D(0.65, 0.64, 0.44, 0.14, u) * side;
        y = cubicBezier1D(eclipseCenterY, 4.92, 5.2, 5.27, u);
      }
      cPts.push([x, y, 0]);
      // Crescent blade thickness: broad at base & waist, tapering to a keen horn tip
      const tipTaper = Math.pow(1 - t, 0.72);
      const waistFullness = 1 + 0.26 * Math.sin(t * Math.PI);
      cHW.push(Math.max(0.008, 0.056 * tipTaper * waistFullness));
      cHT.push(Math.max(0.009, 0.05 * tipTaper * waistFullness));
    }

    const crescentHorn = buildRawSweptRib(cPts, cHW, cHT, {
      capEnds: true,
      bevelRatio: 0.36,
      refAxis: [0, 0, 1],
    });
    placeTonePart(archParts, crescentHorn, TONE.eclipseGold);

    // Inner dark-gold beveled filigree edge along the crescent belly
    const innerPts: [number, number, number][] = [];
    const innerHW: number[] = [];
    const innerHT: number[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const srcIdx = Math.min(cSegs, Math.round(t * cSegs * 0.86));
      const p = cPts[srcIdx];
      const dx = p[0];
      const dy = p[1] - eclipseCenterY;
      const dLen = Math.hypot(dx, dy) || 1;
      innerPts.push([p[0] + (dx / dLen) * 0.036, p[1] + (dy / dLen) * 0.036, 0]);
      innerHW.push(0.022 * (1 - t * 0.55));
      innerHT.push(0.024 * (1 - t * 0.55));
    }
    const outerCrest = buildRawSweptRib(innerPts, innerHW, innerHT, {
      capEnds: true,
      bevelRatio: 0.32,
      refAxis: [0, 0, 1],
    });
    placeTonePart(archParts, outerCrest, TONE.darkGold);

    // 5 sculpted dark-sun radial crest rays rooted cleanly into the outer rim of each crescent horn
    const rayIndices = [4, 8, 12, 16, 19];
    const rayLengths = [0.13, 0.17, 0.2, 0.16, 0.11];
    for (let rIdx = 0; rIdx < rayIndices.length; rIdx++) {
      const pt = cPts[rayIndices[rIdx]];
      const dx = pt[0];
      const dy = pt[1] - eclipseCenterY;
      const dLen = Math.hypot(dx, dy) || 1;
      const nx = dx / dLen;
      const ny = dy / dLen;
      const rLen = rayLengths[rIdx];
      const basePt: [number, number, number] = [pt[0] + nx * 0.015, pt[1] + ny * 0.015, 0];
      const midPt: [number, number, number] = [pt[0] + nx * (rLen * 0.52), pt[1] + ny * (rLen * 0.52), 0];
      const tipPt: [number, number, number] = [
        pt[0] + nx * rLen,
        Math.min(5.28, pt[1] + ny * rLen),
        0,
      ];
      const ray = buildRawSweptRib([basePt, midPt, tipPt], [0.026, 0.018, 0.004], [0.02, 0.014, 0.004], {
        capEnds: true,
        bevelRatio: 0.3,
        refAxis: [0, 0, 1],
      });
      placeTonePart(archParts, ray, rIdx % 2 === 0 ? TONE.eclipseGold : TONE.darkGold);
    }
  }

  // Merge static architectural body & static amethyst rune inlays
  const bodyGeo = mergeSculptedGeos(archParts, true, true);
  const bodyMat = createBakedArchMat();
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = `${prefix}_body_mesh`;
  bodyMesh.rotation.order = 'ZYX';
  root.add(bodyMesh);
  geometries.push(bodyGeo);
  materials.push(bodyMat);

  const staticEmissiveGeo = mergeSculptedGeos(emissiveParts, true, false);
  const staticEmissiveMat = createHdrEmissiveMat(1.22, 0.44, 1.74, 1.76, true);
  const staticEmissiveMesh = new THREE.Mesh(staticEmissiveGeo, staticEmissiveMat);
  staticEmissiveMesh.name = `${prefix}_runes_emissive_mesh`;
  staticEmissiveMesh.rotation.order = 'ZYX';
  root.add(staticEmissiveMesh);
  geometries.push(staticEmissiveGeo);
  materials.push(staticEmissiveMat);

  // -------------------------------------------------------------------------
  // 2E. Levitating Faceted Obsidian Eclipse Core (centered at (0, 4.54, 0))
  //     R_core = 0.24m, amethyst-gold coronal ring R = 0.315m (outer 0.328m)
  //     -> >= 26cm inside the golden crescent halo!
  // -------------------------------------------------------------------------
  const eclipseCorePivot = new THREE.Group();
  eclipseCorePivot.name = `${prefix}_eclipseCorePivot`;
  eclipseCorePivot.position.set(0, eclipseCenterY, 0);
  eclipseCorePivot.rotation.order = 'ZYX';
  root.add(eclipseCorePivot);

  const coreParts: THREE.BufferGeometry[] = [];
  const rawEclipseCore = buildRawFacetedOrb(0.238, 12, 16, 0.022);
  placeTonePart(coreParts, rawEclipseCore, TONE.obsidianPitch);
  const coreMeridian = buildRawFacetedRing(0.242, 0.011, 6, 28, 1.0, 1.0);
  placeTonePart(coreParts, coreMeridian, TONE.darkGold, 0, 0, 0, Math.PI * 0.5, 0, 0);
  const coreEqBand = buildRawFacetedRing(0.242, 0.009, 6, 28, 1.0, 1.0);
  placeTonePart(coreParts, coreEqBand, TONE.obsidianFacet);

  const coreGeo = mergeSculptedGeos(coreParts, true, false);
  const coreMesh = new THREE.Mesh(coreGeo, bodyMat);
  coreMesh.name = `${prefix}_eclipse_core_mesh`;
  coreMesh.rotation.order = 'ZYX';
  eclipseCorePivot.add(coreMesh);
  geometries.push(coreGeo);

  // Delicate glowing amethyst-gold coronal ring surrounding the obsidian eclipse core
  const coronalRingPivot = new THREE.Group();
  coronalRingPivot.name = `${prefix}_coronalRingPivot`;
  coronalRingPivot.rotation.order = 'ZYX';
  eclipseCorePivot.add(coronalRingPivot);

  const coronaParts: THREE.BufferGeometry[] = [];
  const mainCorona = buildRawFacetedRing(0.314, 0.013, 8, 44, 1.15, 1.0);
  placeLuminousPart(
    coronaParts,
    mainCorona,
    [0.86, 0.52, 0.88],
    [0.64, 0.24, 0.9],
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  const secondaryCorona = buildRawFacetedRing(0.294, 0.008, 6, 36, 1.0, 1.0);
  placeLuminousPart(
    coronaParts,
    secondaryCorona,
    [0.88, 0.68, 0.36],
    [0.68, 0.28, 0.88],
    0,
    0,
    0,
    Math.PI * 0.5 + 0.42,
    0.34,
    0,
  );
  const coronaGeo = mergeSculptedGeos(coronaParts, true, false);
  const coronaMat = createHdrEmissiveMat(1.48, 0.72, 1.76, 1.78, true);
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.name = `${prefix}_coronal_ring_mesh`;
  coronaMesh.rotation.order = 'ZYX';
  coronalRingPivot.add(coronaMesh);
  geometries.push(coronaGeo);
  materials.push(coronaMat);

  // -------------------------------------------------------------------------
  // 2F. Subtle edgeFeather-Gated Wispy Velvet-Violet Dusk Trails
  //     4 slender spiraling S-curved ribbon strips (segs = 28),
  //     R = 0.68..0.96m, y = 2.95..5.18m, alpha <= 0.22, NormalBlending
  // -------------------------------------------------------------------------
  const duskParts: THREE.BufferGeometry[] = [];
  const trailSegs = 28;
  for (let k = 0; k < 4; k++) {
    const a0 = k * Math.PI * 0.5 + 0.36;
    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    for (let i = 0; i <= trailSegs; i++) {
      const t = i / trailSegs;
      const env = Math.sin(t * Math.PI);
      const y = lerpNum(2.95, 5.18, t) + 0.06 * Math.sin(t * TAU + k * 1.4);
      const r = 0.72 + 0.2 * Math.sin(t * Math.PI * 1.1 + 0.22) + 0.036 * Math.cos(t * Math.PI * 2.4 + k);
      const ang = a0 + t * 1.85 + 0.22 * Math.sin(t * TAU + k * 0.8);
      pts.push([Math.cos(ang) * r, y, Math.sin(ang) * r]);
      hws.push(0.048 + 0.058 * env);
    }
    duskParts.push(buildRawUvRibbonStrip(pts, hws, [0, 1, 0]));
  }

  const duskTrailsGeo = mergeUvEffectGeos(duskParts);
  const duskTrailsMat = new THREE.ShaderMaterial({
    vertexShader: OBELISK_EFFECT_VERT,
    fragmentShader: NIGHTLORD_DUSK_TRAIL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uSworn: { value: 0 },
      uSeed: { value: 2.19 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  const duskTrailsMesh = new THREE.Mesh(duskTrailsGeo, duskTrailsMat);
  duskTrailsMesh.name = `${prefix}_duskTrailsMesh`;
  duskTrailsMesh.rotation.order = 'ZYX';
  root.add(duskTrailsMesh);
  geometries.push(duskTrailsGeo);
  materials.push(duskTrailsMat);

  // -------------------------------------------------------------------------
  // 2G. Orbiting Faceted Obsidian Shards (obsidianShardsPivot)
  //     6 sculpted faceted obsidian & violet-inlaid rune shards at R_orbit = 1.48m,
  //     y = 1.65..3.45m (>= 22cm strictly OUTSIDE max buttress radius <= 1.24m!)
  // -------------------------------------------------------------------------
  const obsidianShardsPivot = new THREE.Group();
  obsidianShardsPivot.name = `${prefix}_obsidianShardsPivot`;
  obsidianShardsPivot.rotation.order = 'ZYX';
  root.add(obsidianShardsPivot);

  const shardOrbitR = 1.48;
  const shardBaseYs = [1.82, 2.52, 3.24, 2.12, 2.94, 3.36];
  const shardHeights = [0.58, 0.66, 0.52, 0.64, 0.56, 0.48];
  const shardTilts = [0.11, -0.09, 0.13, -0.12, 0.08, -0.1];
  const shardPivots: THREE.Group[] = [];

  const shardRuneMat = createHdrEmissiveMat(1.26, 0.46, 1.74, 1.76, true);
  materials.push(shardRuneMat);

  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sh = shardHeights[k];
    const hh = sh * 0.5;

    const shardPivot = new THREE.Group();
    shardPivot.name = `${prefix}_obsidianShardPivot_${k}`;
    shardPivot.position.set(ca * shardOrbitR, shardBaseYs[k], sa * shardOrbitR);
    shardPivot.rotation.order = 'ZYX';
    shardPivot.rotation.y = Math.PI * 0.5 - a;
    obsidianShardsPivot.add(shardPivot);
    shardPivots.push(shardPivot);

    const shardStoneParts: THREE.BufferGeometry[] = [];
    const shardBody = buildRawTurnedLoft(
      [
        { y: -hh, rx: 0.003, rz: 0.003 },
        { y: -hh * 0.54, rx: 0.068, rz: 0.042 },
        { y: -hh * 0.08, rx: 0.094, rz: 0.056 },
        { y: hh * 0.34, rx: 0.082, rz: 0.05 },
        { y: hh * 0.72, rx: 0.044, rz: 0.028 },
        { y: hh, rx: 0.003, rz: 0.003 },
      ],
      6,
      { capBottom: true, capTop: true },
    );
    placeTonePart(shardStoneParts, shardBody, TONE.obsidianPitch);

    // Secondary sculpted obsidian facet shoulder & golden clasp ring
    const facetRidge = buildRawTaperedSpire(0.042, 0.026, sh * 0.44, 4, { midBulge: 0.75 });
    placeTonePart(shardStoneParts, facetRidge, TONE.obsidianFacet, 0.026, -hh * 0.14, 0.012, 0, 0, -0.14);

    const shardClasp = buildRawFacetedRing(0.072, 0.012, 6, 14, 0.9, 1.25);
    placeTonePart(shardStoneParts, shardClasp, TONE.darkGold, 0, -hh * 0.1, 0, 0.12, 0, 0);

    const shardGeo = mergeSculptedGeos(shardStoneParts, true, false);
    const shardMesh = new THREE.Mesh(shardGeo, bodyMat);
    shardMesh.name = `${prefix}_obsidianShard_mesh_${k}`;
    shardMesh.rotation.order = 'ZYX';
    shardPivot.add(shardMesh);
    geometries.push(shardGeo);

    // Violet-inlaid rune crystals on front & back faces of the shard
    const shardGlowParts: THREE.BufferGeometry[] = [];
    for (let f = -1; f <= 1; f += 2) {
      const runeShard = buildRawDiamondCrystal(0.024, sh * 0.46, 4);
      placeLuminousPart(
        shardGlowParts,
        runeShard,
        [0.78, 0.38, 0.9],
        [0.48, 0.18, 0.86],
        0,
        hh * 0.08,
        f * 0.048,
      );
    }
    const shardGlowGeo = mergeSculptedGeos(shardGlowParts, true, false);
    const shardGlowMesh = new THREE.Mesh(shardGlowGeo, shardRuneMat);
    shardGlowMesh.name = `${prefix}_obsidianShard_rune_${k}`;
    shardGlowMesh.rotation.order = 'ZYX';
    shardPivot.add(shardGlowMesh);
    geometries.push(shardGlowGeo);
  }

  // Zero-allocation update loop
  const update = (time: number, swornFactor: number, seed: number): void => {
    const sworn = clampNum(swornFactor, 0, 1);
    const phase = seed * 1.91;
    const orbitSpeed = 0.42 + sworn * 0.36;

    // Eclipse core gentle levitation & slow dark rotation (stays strictly centered inside golden crescent)
    eclipseCorePivot.position.y = eclipseCenterY + Math.sin(time * 1.65 + phase) * 0.042;
    coreMesh.rotation.y = time * 0.55 + phase;
    coreMesh.rotation.x = Math.sin(time * 0.9 + phase) * 0.14;

    coronalRingPivot.rotation.z = time * (0.68 + sworn * 0.52) + phase;
    coronalRingPivot.rotation.y = Math.sin(time * 0.85 + phase) * 0.24;
    coronalRingPivot.rotation.x = Math.cos(time * 0.72 + phase) * 0.16;

    // Dusk trails gentle spiral rotation + shader uniforms
    duskTrailsMesh.rotation.y = time * (0.24 + sworn * 0.22) + phase * 0.4;
    duskTrailsMat.uniforms.uTime.value = time;
    duskTrailsMat.uniforms.uSworn.value = sworn;
    duskTrailsMat.uniforms.uSeed.value = phase;

    // Orbiting obsidian shards at exact R_orbit = 1.48m with individual vertical float
    obsidianShardsPivot.rotation.y = time * orbitSpeed + phase * 0.6;
    for (let k = 0; k < shardPivots.length; k++) {
      const sp = shardPivots[k];
      const spPhase = phase + k * 1.0472;
      sp.position.y = shardBaseYs[k] + Math.sin(time * 1.85 + spPhase) * 0.065;
      sp.rotation.x = shardTilts[k] + Math.sin(time * 1.25 + spPhase) * 0.07;
      sp.rotation.z = Math.cos(time * 1.1 + spPhase) * 0.06;
    }

    // Clamped HDR breathing pulse (strictly <= 1.78)
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + phase);
    const maxHdr = Math.min(COVENANT_OBELISK_MAX_HDR, 1.78);
    setClampedColor(
      coronaMat.color,
      1.42 + sworn * 0.14 + pulse * 0.08,
      0.66 + sworn * 0.16 + pulse * 0.08,
      1.7 + sworn * 0.06 + pulse * 0.02,
      maxHdr,
    );
    setClampedColor(
      staticEmissiveMat.color,
      1.16 + sworn * 0.14 + pulse * 0.06,
      0.4 + sworn * 0.1 + pulse * 0.04,
      1.68 + sworn * 0.06 + pulse * 0.02,
      1.76,
    );
    setClampedColor(
      shardRuneMat.color,
      1.2 + sworn * 0.14 + pulse * 0.06,
      0.42 + sworn * 0.1 + pulse * 0.04,
      1.68 + sworn * 0.06 + pulse * 0.02,
      1.76,
    );
  };

  update(0, 0, 0);

  return {
    kind: 'nightlord_eclipse_stele',
    root,
    geometries,
    materials,
    update,
  };
}


// ============================================================================
// Public Placement / Standalone Model API & 8-Slot Zero-Allocation Pool
// ============================================================================

export interface CovenantObeliskPlacement {
  id: string;
  kind: CovenantObeliskKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  sworn?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export type CovenantObeliskSlot = CovenantObeliskPlacement;
export type CovenantObeliskPlacementInput = CovenantObeliskPlacement;

export interface CovenantObeliskModelOptions {
  sworn?: boolean;
  active?: boolean;
  seed?: number;
  activeBlend?: number;
}

export interface CovenantObeliskModelResult {
  readonly root: THREE.Group;
  readonly group: THREE.Group;
  readonly kind: CovenantObeliskKind;
  update(dt: number, time: number, swornBlend?: number): void;
  dispose(): void;
}

function resolveObeliskKindIndex(kind: unknown): number {
  switch (kind) {
    case 'solar_covenant_obelisk':
      return 0;
    case 'glacial_oath_pillar':
      return 1;
    case 'tempest_gale_monolith':
      return 2;
    case 'nightlord_eclipse_stele':
      return 3;
    default:
      return -1;
  }
}

function hashObeliskIdToSeed(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h & 0xffffff) / 0x1000000;
}

function sanitizeFiniteNum(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function buildObeliskRigByIndex(kindIdx: number, prefix: string): ObeliskRig {
  switch (kindIdx) {
    case 0:
      return buildSolarCovenantObelisk(prefix);
    case 1:
      return buildGlacialOathPillar(prefix);
    case 2:
      return buildTempestGaleMonolith(prefix);
    default:
      return buildNightlordEclipseStele(prefix);
  }
}

export function createCovenantObeliskModel(
  kind: CovenantObeliskKind,
  options: CovenantObeliskModelOptions = {},
): CovenantObeliskModelResult {
  const kindIdx = resolveObeliskKindIndex(kind);
  const safeKindIdx = kindIdx >= 0 ? kindIdx : 0;
  const resolvedKind = COVENANT_OBELISK_KINDS[safeKindIdx];
  const rig = buildObeliskRigByIndex(safeKindIdx, `standalone_${resolvedKind}`);
  const seed = sanitizeFiniteNum(options.seed, hashObeliskIdToSeed(resolvedKind));
  const initialSworn =
    typeof options.activeBlend === 'number' && Number.isFinite(options.activeBlend)
      ? clamp(options.activeBlend, 0, 1)
      : options.sworn === true || options.active === true
        ? 1
        : 0;
  let curSworn = initialSworn;
  let lastTime = 0;
  let disposed = false;

  rig.update(0, curSworn, seed);

  return {
    root: rig.root,
    group: rig.root,
    kind: resolvedKind,
    update(dt: number, time: number, swornBlend?: number): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      lastTime = safeTime;
      if (typeof swornBlend === 'number' && Number.isFinite(swornBlend)) {
        curSworn = clamp(swornBlend, 0, 1);
      }
      rig.update(safeTime, curSworn, seed);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (rig.root.parent) {
        rig.root.parent.remove(rig.root);
      }
      for (let i = 0; i < rig.geometries.length; i++) {
        rig.geometries[i].dispose();
      }
      rig.geometries.length = 0;
      for (let i = 0; i < rig.materials.length; i++) {
        rig.materials[i].dispose();
      }
      rig.materials.length = 0;
    },
  };
}

interface PooledCovenantObeliskSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  swornFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  swornFactor: number;
  readonly root: THREE.Group;
  readonly rigs: readonly [ObeliskRig, ObeliskRig, ObeliskRig, ObeliskRig];
}

export class CovenantObelisksView {
  readonly group: THREE.Group;
  readonly proximityRadius: number;
  private readonly slots: PooledCovenantObeliskSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  constructor(poolSize = COVENANT_OBELISK_DEFAULT_POOL_SIZE) {
    const safePoolSize = Math.round(
      clamp(sanitizeFiniteNum(poolSize, COVENANT_OBELISK_DEFAULT_POOL_SIZE), 1, 32),
    );
    this.proximityRadius = COVENANT_OBELISK_PROXIMITY_RADIUS;
    this.group = new THREE.Group();
    this.group.name = 'covenant_obelisks_view_root';
    this.slotMatched = new Uint8Array(safePoolSize);

    for (let i = 0; i < safePoolSize; i++) {
      const slotRoot = new THREE.Group();
      slotRoot.name = `covenant_obelisk_slot_${i}`;
      slotRoot.visible = false;

      const solar = buildSolarCovenantObelisk(`obelisk_s${i}_solar`);
      const glacial = buildGlacialOathPillar(`obelisk_s${i}_glacial`);
      const tempest = buildTempestGaleMonolith(`obelisk_s${i}_tempest`);
      const nightlord = buildNightlordEclipseStele(`obelisk_s${i}_nightlord`);
      const rigs: readonly [ObeliskRig, ObeliskRig, ObeliskRig, ObeliskRig] = [
        solar,
        glacial,
        tempest,
        nightlord,
      ];

      for (let k = 0; k < rigs.length; k++) {
        const rig = rigs[k];
        rig.root.visible = false;
        slotRoot.add(rig.root);
        for (let g = 0; g < rig.geometries.length; g++) {
          this.geometries.push(rig.geometries[g]);
        }
        for (let m = 0; m < rig.materials.length; m++) {
          this.materials.push(rig.materials[m]);
        }
      }

      this.group.add(slotRoot);
      this.slots.push({
        active: false,
        id: '',
        kindIdx: -1,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        scale: 1,
        seed: 0,
        swornFlag: false,
        hasExplicitBlend: false,
        explicitBlend: 0,
        swornFactor: 0,
        root: slotRoot,
        rigs,
      });
    }
  }

  private findSlotById(id: string): number {
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active && this.slots[i].id === id) return i;
    }
    return -1;
  }

  private findFreeSlot(): number {
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].active) return i;
    }
    return -1;
  }

  private resetSlot(slot: PooledCovenantObeliskSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.swornFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.swornFactor = 0;
    slot.root.visible = false;
    slot.root.position.set(0, 0, 0);
    slot.root.rotation.set(0, 0, 0);
    slot.root.scale.set(1, 1, 1);
    for (let k = 0; k < slot.rigs.length; k++) {
      slot.rigs[k].root.visible = false;
    }
  }

  private bindSlot(
    slot: PooledCovenantObeliskSlot,
    entry: CovenantObeliskPlacement,
    kindIdx: number,
  ): void {
    const wasActiveSameId = slot.active && slot.id === entry.id;
    slot.active = true;
    slot.id = entry.id;
    slot.kindIdx = kindIdx;
    slot.x = sanitizeFiniteNum(entry.x, 0);
    slot.y = sanitizeFiniteNum(entry.y, 0);
    slot.z = sanitizeFiniteNum(entry.z, 0);
    slot.yaw = sanitizeFiniteNum(entry.yaw, 0);
    const rawScale = sanitizeFiniteNum(entry.scale, 1);
    slot.scale = rawScale > 0.01 ? clamp(rawScale, 0.05, 8.0) : 1.0;
    slot.seed = hashObeliskIdToSeed(entry.id);

    const hasExplicit =
      typeof entry.activeBlend === 'number' && Number.isFinite(entry.activeBlend);
    slot.hasExplicitBlend = hasExplicit;
    slot.explicitBlend = hasExplicit ? clamp(entry.activeBlend as number, 0, 1) : 0;
    slot.swornFlag = Boolean(entry.sworn || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.swornFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.swornFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.swornFactor = baseTarget;
    }

    slot.root.visible = true;
    slot.root.position.set(slot.x, slot.y, slot.z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.set(slot.scale, slot.scale, slot.scale);

    for (let k = 0; k < slot.rigs.length; k++) {
      slot.rigs[k].root.visible = k === kindIdx;
    }
  }

  private rebuildActiveIds(): void {
    this.activeIdsBuf.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active) this.activeIdsBuf.push(s.id);
    }
    this._activeCount = this.activeIdsBuf.length;
  }

  private animateSlot(slot: PooledCovenantObeliskSlot, time: number): void {
    if (slot.kindIdx < 0 || slot.kindIdx >= slot.rigs.length) return;
    slot.rigs[slot.kindIdx].update(time, clamp(slot.swornFactor, 0, 1), slot.seed);
  }

  setObelisk(entry: CovenantObeliskPlacement): boolean {
    if (this.disposed || !entry || typeof entry !== 'object') return false;
    if (typeof entry.id !== 'string' || entry.id.length === 0) return false;
    const kindIdx = resolveObeliskKindIndex(entry.kind);
    if (kindIdx < 0) return false;

    let idx = this.findSlotById(entry.id);
    if (idx < 0) {
      idx = this.findFreeSlot();
      if (idx < 0) return false;
    }

    this.bindSlot(this.slots[idx], entry, kindIdx);
    this.rebuildActiveIds();
    this.animateSlot(this.slots[idx], this.lastTime);
    return true;
  }

  place(entry: CovenantObeliskPlacement): boolean;
  place(
    id: string,
    kind: CovenantObeliskKind,
    x: number,
    y: number,
    z: number,
    yaw?: number,
    scale?: number,
    sworn?: boolean,
  ): boolean;
  place(
    idOrEntry: string | CovenantObeliskPlacement,
    kind?: CovenantObeliskKind,
    x?: number,
    y?: number,
    z?: number,
    yaw?: number,
    scale?: number,
    sworn?: boolean,
  ): boolean {
    if (typeof idOrEntry === 'object' && idOrEntry !== null) {
      return this.setObelisk(idOrEntry);
    }
    return this.setObelisk({
      id: idOrEntry,
      kind: kind as CovenantObeliskKind,
      x: x as number,
      y: y as number,
      z: z as number,
      yaw,
      scale,
      sworn,
    });
  }

  removeObelisk(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncObelisks(
    entries: readonly CovenantObeliskPlacement[],
    dt?: number,
    time?: number,
    camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
  ): void {
    if (this.disposed) return;

    this.slotMatched.fill(0);

    if (entries && typeof entries.length === 'number') {
      // Pass 1: update already-active IDs in place
      for (let e = 0; e < entries.length; e++) {
        const entry = entries[e];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.id !== 'string' || entry.id.length === 0) continue;
        const kindIdx = resolveObeliskKindIndex(entry.kind);
        if (kindIdx < 0) continue;

        const existingIdx = this.findSlotById(entry.id);
        if (existingIdx >= 0) {
          this.slotMatched[existingIdx] = 1;
          this.bindSlot(this.slots[existingIdx], entry, kindIdx);
        }
      }

      // Pass 2: release stale slots
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i].active && this.slotMatched[i] === 0) {
          this.resetSlot(this.slots[i]);
        }
      }

      // Pass 3: bind newly added entries into free slots
      for (let e = 0; e < entries.length; e++) {
        const entry = entries[e];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.id !== 'string' || entry.id.length === 0) continue;
        const kindIdx = resolveObeliskKindIndex(entry.kind);
        if (kindIdx < 0) continue;

        const existingIdx = this.findSlotById(entry.id);
        if (existingIdx >= 0) {
          this.slotMatched[existingIdx] = 1;
          this.bindSlot(this.slots[existingIdx], entry, kindIdx);
          continue;
        }

        const freeIdx = this.findFreeSlot();
        if (freeIdx < 0) break;
        this.slotMatched[freeIdx] = 1;
        this.bindSlot(this.slots[freeIdx], entry, kindIdx);
      }
    } else {
      for (let i = 0; i < this.slots.length; i++) {
        this.resetSlot(this.slots[i]);
      }
    }

    this.rebuildActiveIds();

    if (dt !== undefined || time !== undefined || camPos !== undefined) {
      this.update(dt ?? 0, time ?? this.lastTime, camPos);
    } else {
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i].active) {
          this.animateSlot(this.slots[i], this.lastTime);
        }
      }
    }
  }

  setObeliskSworn(id: string, sworn: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.swornFlag = Boolean(sworn);
    if (snap) {
      slot.swornFactor = slot.swornFlag ? 1 : 0;
      this.animateSlot(slot, this.lastTime);
    }
    return true;
  }

  update(
    dt: number,
    time: number,
    camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const safeTime = Number.isFinite(time) ? time : this.lastTime + safeDt;
    this.lastTime = safeTime;

    const hasCam =
      camPos != null &&
      typeof camPos === 'object' &&
      typeof camPos.x === 'number' &&
      Number.isFinite(camPos.x) &&
      typeof camPos.z === 'number' &&
      Number.isFinite(camPos.z);
    const hasCamY = hasCam && typeof camPos.y === 'number' && Number.isFinite(camPos.y);
    const cx = hasCam ? camPos.x : 0;
    const cy = hasCamY ? camPos.y : 0;
    const cz = hasCam ? camPos.z : 0;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.swornFlag ? 1 : 0;
      let proxFactor = 0;
      if (hasCam) {
        const dx = cx - slot.x;
        const dy = hasCamY ? cy - slot.y : 0;
        const dz = cz - slot.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < this.proximityRadius) {
          proxFactor = smoothstep(0, 1, 1 - dist / this.proximityRadius);
        }
      }

      const targetBlend = clamp(Math.max(baseTarget, proxFactor), 0, 1);
      if (safeDt > 0 && slot.swornFactor !== targetBlend) {
        const diff = targetBlend - slot.swornFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.swornFactor = targetBlend;
        } else {
          slot.swornFactor = clamp(slot.swornFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getSwornFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].swornFactor;
  }

  getActiveCount(): number {
    return this._activeCount;
  }

  activeCount(): number {
    return this._activeCount;
  }

  getActiveIds(out?: string[]): string[] {
    if (Array.isArray(out)) {
      out.length = 0;
      for (let i = 0; i < this.activeIdsBuf.length; i++) {
        out.push(this.activeIdsBuf[i]);
      }
      return out;
    }
    return this.activeIdsBuf;
  }

  isWorldPropPoolVisible(): boolean {
    return this.group.visible && this._activeCount > 0 && !this.disposed;
  }

  clear(): void {
    if (this.disposed) return;
    for (let i = 0; i < this.slots.length; i++) {
      this.resetSlot(this.slots[i]);
    }
    this.activeIdsBuf.length = 0;
    this._activeCount = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.clear();
    this.disposed = true;

    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }

    for (let i = 0; i < this.geometries.length; i++) {
      this.geometries[i].dispose();
    }
    this.geometries.length = 0;

    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].dispose();
    }
    this.materials.length = 0;
  }
}
