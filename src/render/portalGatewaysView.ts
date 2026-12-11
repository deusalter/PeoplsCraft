// Sculpted 3D Monumental Dimensional Portal Gateways (`PortalGatewaysView`):
// Renders four pooled, zero-allocation, sculpted & animated dimensional threshold portals
// for volcanic caldera, celestial skyrift, gladiatorial crucible, and void-rift domains in
// PeoplsCraft:
//   1. Hollow Caldera Gate (`hollow_caldera_gate`, height ~4.35m, minY = 0.000):
//      - Grounded 2-step chamfered scoria & obsidian dais with recessed molten magma-crack
//        threshold channel and flanking volcanic footing boulders.
//      - Massive curved basalt-and-obsidian horseshoe archway studded with outward-jutting
//        jagged volcanic rock spurs and proud glowing gold-ember magma vein inlays (<= 1.76 HDR).
//      - Twin crowned horned magma braziers (x = +-1.50, y = 3.25..4.35m) with curved obsidian
//        horns cradling open fire bowls and animated 3-petal flickering magma flames (<= 1.78 HDR).
//      - Swirling crimson-ember dimensional membrane (`HOLLOW_VEIL_FRAG`, NormalBlending, <= 1.80 HDR)
//        tailored cleanly to the inner horseshoe opening.
//   2. Skyrift Citadel Gate (`skyrift_citadel_gate`, height ~4.55m, minY = 0.000):
//      - Grounded 2-step beveled white sky-marble dais edged in proud antique-brass molding bands.
//      - Twin fluted sky-marble piers capped with golden capitals sweeping into a pointed celestial
//        marble-and-brass arch with flanking pinnacle finials.
//      - Interlocking counter-rotating antique-brass & marble astrolabe ring-crests (`crestPivotA`,
//        `crestPivotB`, y = 4.14m) orbiting a hovering faceted azure starlight gem (<= 1.78 HDR)
//        with clean daylight above the sculpted marble arch apex & brass cradle.
//      - 6 levitating fractured marble-and-gold diamond keystone shards (`keystones[0..5]`) hovering
//        gracefully outside the outer arch curve with phase-offset harmonic bobbing.
//      - Luminous azure-gold starlight gateway veil (`SKYRIFT_VEIL_FRAG`, NormalBlending, <= 1.80 HDR).
//   3. Crucible Trial Gate (`crucible_trial_gate`, height ~4.20m, minY = 0.000):
//      - Grounded 2-step beveled weathered-granite & forged-iron gladiatorial dais with raised
//        burnished-bronze threshold rivets.
//      - Heavy battered granite triumphal piers bound with proud forged-iron straps & spiked rivets,
//        topped by a monumental beveled granite & dark-iron entablature crowned with a raised
//        sculpted bronze crucible shield & twin sweeping iron horns crest.
//      - Flanking grounded dark-iron standard plinths holding crossed sculpted steel & bronze
//        battle halberds (crescent axe heads, back-flukes, diamond spear tips, leather-wrapped hafts)
//        draped with gently swaying crimson-gold battle tassels (`tasselPivotL`, `tasselPivotR`).
//      - Crackling crimson-gold battle-seal curtain (`CRUCIBLE_VEIL_FRAG`, NormalBlending, <= 1.80 HDR).
//   4. Nightlord Void Rift (`nightlord_void_rift`, height ~4.60m, minY = 0.000):
//      - Grounded fractured hexagonal midnight-obsidian threshold slabs radiating around a recessed
//        luminous lavender-violet void-seam fissure on the doorstep.
//      - Twin monumental cracked obsidian obelisk halves leaning dramatically outward (~9 deg),
//        banded in antique eclipse-gold and inlaid along their jagged inner cleavage faces with
//        proud royal-violet void crack seams (<= 1.78 HDR).
//      - Orbiting tilted ring (`fragmentRingPivot`) of 8 floating fractured amethyst-slate &
//        inlaid-bronze sundered stone shards (`fragments[0..7]`) tumbling smoothly with generous
//        orbital clearance around both canted obelisks.
//      - Deep pitch-ink + lavender-gold spatial rift veil (`VOID_RIFT_FRAG`, NormalBlending, <= 1.80 HDR).
//
// Craft & performance invariants:
//   - 100% lofted, swept, curved, faceted & vertex-shaded geometry (zero raw cubic primitives).
//   - THREE.NormalBlending strictly on every material and portal veil shader.
//   - HDR strictly clamped <= 1.80 (`PORTAL_GATEWAY_MAX_HDR`) across colors, uniforms & GLSL outputs.
//   - WebGL2 shader safety: custom vertex shaders use pure `position` + `uv` + `normal` + uniforms
//     (zero undeclared `color` attribute references).
//   - Explicit sRGB-to-linear vertex color decoding (`Math.pow(c, 2.2)`) finite in [0, 1].
//   - World-space lighting re-baked after rotation via `reBakeAfterTransform`.
//   - Every mesh has >= 12 vertices with valid finite positions & normals; flush grounding minY = 0.000.
//   - Zero per-frame heap allocations inside `syncGateways()`, `setGateway()`, `removeGateway()`, `update()`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  bakeSculptedGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type PortalGatewayKind =
  | 'hollow_caldera_gate'
  | 'skyrift_citadel_gate'
  | 'crucible_trial_gate'
  | 'nightlord_void_rift';

export const PORTAL_GATEWAY_MAX_HDR = 1.8;

export const PORTAL_GATEWAY_KINDS: readonly PortalGatewayKind[] = [
  'hollow_caldera_gate',
  'skyrift_citadel_gate',
  'crucible_trial_gate',
  'nightlord_void_rift',
] as const;

export interface PortalGatewaySpec {
  readonly kind: PortalGatewayKind;
  readonly label: string;
  readonly footprintRadius: number;
  readonly archwayWidth: number;
  readonly archwayHeight: number;
  readonly approxHeight: number;
  readonly defaultScale: number;
  readonly maxHdr: number;
}

export const PORTAL_GATEWAY_SPECS: Readonly<Record<PortalGatewayKind, PortalGatewaySpec>> = {
  hollow_caldera_gate: {
    kind: 'hollow_caldera_gate',
    label: 'Hollow Caldera Gate',
    footprintRadius: 2.35,
    archwayWidth: 2.15,
    archwayHeight: 2.95,
    approxHeight: 4.35,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  skyrift_citadel_gate: {
    kind: 'skyrift_citadel_gate',
    label: 'Skyrift Citadel Gate',
    footprintRadius: 2.25,
    archwayWidth: 2.1,
    archwayHeight: 3.05,
    approxHeight: 4.55,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  crucible_trial_gate: {
    kind: 'crucible_trial_gate',
    label: 'Crucible Trial Gate',
    footprintRadius: 2.45,
    archwayWidth: 2.2,
    archwayHeight: 2.85,
    approxHeight: 4.2,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  nightlord_void_rift: {
    kind: 'nightlord_void_rift',
    label: 'Nightlord Void Rift',
    footprintRadius: 2.4,
    archwayWidth: 2.15,
    archwayHeight: 3.15,
    approxHeight: 4.6,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
};

export interface PortalGatewayEntry {
  id: string;
  kind: PortalGatewayKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  seed?: number;
  activation?: number; // 0..1 optional portal intensity (default 1.0)
}

export interface PortalGatewaysViewOptions {
  maxGateways?: number; // default 12
}

const TAU = Math.PI * 2;
const BRAZIER_PETALS = 3;
const SKYRIFT_KEYSTONE_COUNT = 6;
const VOID_FRAGMENT_COUNT = 8;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'hollow_caldera_gate':
      return 0;
    case 'skyrift_citadel_gate':
      return 1;
    case 'crucible_trial_gate':
      return 2;
    case 'nightlord_void_rift':
      return 3;
    default:
      return -1;
  }
}

function hashIdToUnitSeed(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h & 0xffffff) / 0x1000000;
}

// ============================================================================
// 2. Shared Scratch Objects & Sculpted Geometry Utilities
// ============================================================================

const SCRATCH_M4 = new THREE.Matrix4();
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();
const SCRATCH_COLOR = new THREE.Color();

function srgbToLinear(c: number): number {
  const s = Number.isFinite(c) ? clamp(c, 0, 1) : 0;
  return clamp(Math.pow(s, 2.2), 0, 1);
}

/**
 * Decodes sRGB vertex colors to linear light space via `Math.pow(c, 2.2)` and clamps strictly
 * to `[0, 1]` so obsidian, basalt, sky-marble, aged iron, weathered granite, and antique brass
 * remain deep, saturated, and grounded under ACES Filmic.
 */
function decodeSrgbVertexColors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!cAttr) return geo;
  const arr = cAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    arr[i] = srgbToLinear(arr[i]);
  }
  cAttr.needsUpdate = true;
  return geo;
}

function clampLinearVertexColors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!cAttr) return geo;
  const arr = cAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    const raw = arr[i];
    arr[i] = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0;
  }
  cAttr.needsUpdate = true;
  return geo;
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
    if (
      !Number.isFinite(nx) ||
      !Number.isFinite(ny) ||
      !Number.isFinite(nz) ||
      (nx === 0 && ny === 0 && nz === 0)
    ) {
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
): THREE.BufferGeometry {
  SCRATCH_POS.set(tx, ty, tz);
  SCRATCH_EULER.set(rx, ry, rz, 'YXZ');
  SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
  SCRATCH_SCALE.set(sx, sy, sz);
  SCRATCH_M4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
  geo.applyMatrix4(SCRATCH_M4);
  return geo;
}

/**
 * Re-computes world-space normals and re-bakes top-down key + rim + AO shading AFTER rotating
 * or positioning any sculpted mesh so angled spurs, obelisks, horns, halberds, and arches
 * always catch overhead light cleanly.
 */
function reBakeAfterTransform(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: {
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  geo.computeVertexNormals();
  sanitizePositionsAndNormals(geo);
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.22,
    rimStrength: opts.rimStrength ?? 0.44,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

function mergeSculptedGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let hasUv = false;
  for (let i = 0; i < parts.length; i++) {
    parts[i] = ensureNonIndexedValid(parts[i]);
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
      col.fill(1, off * 3, (off + count) * 3);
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
  return sanitizePositionsAndNormals(merged);
}

function buildSculptedLoft(
  rings: readonly LoftRing[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const geo = ensureNonIndexedValid(buildLoftedArmorGeo(rings, sides, base, rim, opts));
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

interface FlutedRing {
  y: number;
  rx: number;
  rz: number;
  xOff?: number;
  zOff?: number;
  fluteAmp?: number;
  twist?: number;
}

function buildFlutedLoftGeo(
  rings: readonly FlutedRing[],
  sides: number,
  fluteLobes: number,
  base: RGB,
  rim: RGB,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const nRings = rings.length;
  const capTop = opts.capTop ?? true;
  const capBottom = opts.capBottom ?? true;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const fAmp = ring.fluteAmp ?? 0;
    const twist = ring.twist ?? 0;
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist;
      const flute = fAmp !== 0 ? 1 + fAmp * Math.cos(u * TAU * fluteLobes) : 1;
      positions.push(
        xOff + Math.sin(a) * ring.rx * flute,
        ring.y,
        zOff + Math.cos(a) * ring.rz * flute,
      );
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowA + sn, rowB + s);
      indices.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  if (capBottom && nRings > 0) {
    const first = rings[0];
    const cIdx = positions.length / 3;
    positions.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(cIdx, sn, s);
    }
  }

  if (capTop && nRings > 0) {
    const last = rings[nRings - 1];
    const lastRow = (nRings - 1) * sides;
    const cIdx = positions.length / 3;
    positions.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(cIdx, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = ensureNonIndexedValid(indexed);
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.42,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Lofts an architectural chamfered slab/beam with 8 beveled vertical edges and tapered
 * top & bottom bevel rings (zero raw cubic primitives, >= 192 vertices).
 */
function buildChamferedSlabGeo(
  width: number,
  height: number,
  depth: number,
  bevel: number,
  base: RGB,
  rim: RGB,
  opts: {
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
    topTaperX?: number;
    topTaperZ?: number;
  } = {},
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const b = Math.min(bevel, hw * 0.42, hd * 0.42, height * 0.36);
  const bY = Math.min(b, height * 0.22);
  const topTaperX = opts.topTaperX ?? 1.0;
  const topTaperZ = opts.topTaperZ ?? 1.0;

  const profileY = [0, bY, height - bY, height];
  const insetXZ = [b * 0.58, 0, 0, b * 0.62];
  const taperLerp = [0, 0.08, 0.92, 1.0];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let r = 0; r < 4; r++) {
    const y = profileY[r];
    const ins = insetXZ[r];
    const tx = lerp(1.0, topTaperX, taperLerp[r]);
    const tz = lerp(1.0, topTaperZ, taperLerp[r]);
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
  const geo = ensureNonIndexedValid(indexed);
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.2,
    rimStrength: opts.rimStrength ?? 0.42,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Builds a hollow chamfered molding skirt/collar around a rectangular architectural footprint
 * (proud trim band for marble dais brass moldings and forged-iron pier straps; zero clipping).
 */
function buildChamferedCollarBandGeo(
  innerHalfW: number,
  innerHalfD: number,
  bandThick: number,
  height: number,
  bevel: number,
  base: RGB,
  rim: RGB,
  opts: { metallicSpec?: number; rimStrength?: number; decodeSrgb?: boolean } = {},
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const outerW = (innerHalfW + bandThick) * 2;
  const outerD = (innerHalfD + bandThick) * 2;
  const sideLenZ = Math.max(0.04, innerHalfD * 2 - bevel * 0.4);
  const strapThick = Math.max(0.025, bandThick * 1.15);

  // Front & back proud molding bars
  for (let side = -1; side <= 1; side += 2) {
    const bar = buildChamferedSlabGeo(outerW, height, strapThick, Math.min(height * 0.28, strapThick * 0.35), base, rim, {
      metallicSpec: opts.metallicSpec ?? 0.38,
      rimStrength: opts.rimStrength ?? 0.46,
      decodeSrgb: opts.decodeSrgb,
    });
    transformGeo(bar, 0, 0, side * (innerHalfD + strapThick * 0.45));
    parts.push(bar);
  }

  // Left & right proud molding bars
  for (let side = -1; side <= 1; side += 2) {
    const bar = buildChamferedSlabGeo(strapThick, height, Math.max(sideLenZ, outerD - strapThick * 1.2), Math.min(height * 0.28, strapThick * 0.35), base, rim, {
      metallicSpec: opts.metallicSpec ?? 0.38,
      rimStrength: opts.rimStrength ?? 0.46,
      decodeSrgb: opts.decodeSrgb,
    });
    transformGeo(bar, side * (innerHalfW + strapThick * 0.45), 0, 0);
    parts.push(bar);
  }

  return mergeSculptedGeos(parts);
}

/**
 * Sweeps a faceted cross-section along an arbitrary 3D polyline using a parallel-transport frame
 * for curved obsidian horns, magma veins, void cracks, archivolt trims, and battle-horn crests.
 */
function buildCurvedTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capEnds?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const nPts = points.length;
  const capEnds = opts.capEnds ?? true;
  const pos: number[] = [];
  const idx: number[] = [];

  let prevTx = 0;
  let prevTy = 1;
  let prevTz = 0;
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
      const refX = Math.abs(ty) < 0.85 ? 0 : 1;
      const refY = Math.abs(ty) < 0.85 ? 1 : 0;
      const refZ = 0;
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
      let nLen = Math.hypot(nx, ny, nz);
      if (nLen < 1e-4) {
        nx = prevTy * tz - prevTz * ty;
        ny = prevTz * tx - prevTx * tz;
        nz = prevTx * ty - prevTy * tx;
        nLen = Math.hypot(nx, ny, nz) || 1;
      }
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    }

    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;
    const rad = radii[Math.min(i, radii.length - 1)];

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad;
      pos.push(p[0] + nx * ca + bx * sa, p[1] + ny * ca + by * sa, p[2] + nz * ca + bz * sa);
    }

    prevTx = tx;
    prevTy = ty;
    prevTz = tz;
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

  if (capEnds && nRingsValid(nPts)) {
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
  const geo = ensureNonIndexedValid(indexed);
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.3,
    rimStrength: opts.rimStrength ?? 0.44,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

function nRingsValid(n: number): boolean {
  return n >= 2;
}

/**
 * Sweeps an architectural 8-sided chamfered rectangular masonry cross-section along an XY arch
 * curve (`z = 0` plane) with explicit planar normal `(inX, inY)` pointing perpendicular to the
 * curve in XY and binormal along `+Z`. Produces crisp architectural horseshoe & pointed arches.
 */
function buildSweptArchRibGeo(
  samples: readonly { x: number; y: number; halfW: number; halfD: number; bevel?: number }[],
  base: RGB,
  rim: RGB,
  opts: {
    capEnds?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const n = samples.length;
  const capEnds = opts.capEnds ?? true;
  const sides = 8;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < n; i++) {
    const cur = samples[i];
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    // Perpendicular in XY plane pointing outward/right of tangent
    const nx = ty;
    const ny = -tx;

    const hw = cur.halfW;
    const hd = cur.halfD;
    const b = Math.min(cur.bevel ?? Math.min(hw, hd) * 0.28, hw * 0.44, hd * 0.44);
    const wIn = Math.max(0.002, hw - b);
    const dIn = Math.max(0.002, hd - b);

    // 8-point chamfered rectangle in (normal, +Z) cross-section plane
    const profile: readonly [number, number][] = [
      [-wIn, hd],
      [wIn, hd],
      [hw, dIn],
      [hw, -dIn],
      [wIn, -hd],
      [-wIn, -hd],
      [-hw, -dIn],
      [-hw, dIn],
    ];

    for (let s = 0; s < sides; s++) {
      const pn = profile[s][0];
      const pz = profile[s][1];
      pos.push(cur.x + nx * pn, cur.y + ny * pn, pz);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (capEnds && n >= 2) {
    const startC = pos.length / 3;
    pos.push(samples[0].x, samples[0].y, 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(startC, s, sn);
    }
    const endC = pos.length / 3;
    const lastRow = (n - 1) * sides;
    pos.push(samples[n - 1].x, samples[n - 1].y, 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(endC, lastRow + sn, lastRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.22,
    rimStrength: opts.rimStrength ?? 0.44,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/** Sculpted faceted torus ring in XZ plane for astrolabe rings, compass rings, and collars. */
function buildFacetedRingGeo(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  base: RGB,
  rim: RGB,
  opts: { srgbDecode?: boolean; yScale?: number; angleOffset?: number; metallicSpec?: number } = {},
): THREE.BufferGeometry {
  const srgbDecode = opts.srgbDecode ?? true;
  const yScale = opts.yScale ?? 1.05;
  const angleOffset = opts.angleOffset ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < tubularSegs; i++) {
    const phi = (i / tubularSegs) * TAU + angleOffset;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * TAU;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);
      const r = majorR + minorR * cT;
      pos.push(r * cPhi, minorR * sT * yScale, r * sPhi);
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
  const geo = ensureNonIndexedValid(indexed);
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: 0.2,
    metallicSpec: opts.metallicSpec ?? 0.4,
    rimStrength: 0.46,
  });
  return srgbDecode ? decodeSrgbVertexColors(geo) : clampLinearVertexColors(geo);
}

/** Faceted displaced rock / volcanic boulder / orbiting stone chunk (>= 60 vertices). */
function buildFacetedRockGeo(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  base: RGB,
  rim: RGB,
  flattenBottom = true,
  metallicSpec = 0.14,
): THREE.BufferGeometry {
  const raw = new THREE.IcosahedronGeometry(1, 0);
  const geo = ensureNonIndexedValid(raw);
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  let minY = Infinity;

  for (let i = 0; i < arr.length; i += 3) {
    const vx = arr[i];
    const vy = arr[i + 1];
    const vz = arr[i + 2];
    const jitter =
      0.84 +
      0.22 * Math.sin(vx * 4.3 + seed * 9.7) * Math.cos(vy * 3.9 - seed * 6.1) +
      0.09 * Math.sin(vz * 5.7 + seed * 4.3);
    const py = vy * ry * jitter;
    arr[i] = vx * rx * jitter;
    arr[i + 1] = flattenBottom && py < -ry * 0.34 ? -ry * 0.34 : py;
    arr[i + 2] = vz * rz * jitter;
    if (arr[i + 1] < minY) minY = arr[i + 1];
  }

  if (flattenBottom && Number.isFinite(minY)) {
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] -= minY;
    }
  }

  pAttr.needsUpdate = true;
  geo.computeVertexNormals();
  sanitizePositionsAndNormals(geo);
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.28, metallicSpec, rimStrength: 0.44 });
  return decodeSrgbVertexColors(geo);
}

/** Sculpted glowing teardrop flame petal (linear vertex colors in [0, 1] for HDR color mult). */
function buildFlamePetalGeo(
  radius: number,
  height: number,
  curveX = 0,
  curveZ = 0,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: radius * 0.36, rz: radius * 0.36 },
    { y: height * 0.2, rx: radius * 1.05, rz: radius * 0.92, xOff: curveX * 0.14, zOff: curveZ * 0.14 },
    { y: height * 0.52, rx: radius * 0.78, rz: radius * 0.68, xOff: curveX * 0.46, zOff: curveZ * 0.46 },
    { y: height * 0.8, rx: radius * 0.38, rz: radius * 0.34, xOff: curveX * 0.78, zOff: curveZ * 0.78 },
    { y: height, rx: radius * 0.04, rz: radius * 0.04, xOff: curveX, zOff: curveZ },
  ];
  return buildSculptedLoft(rings, 6, [0.92, 0.88, 0.82], [1.0, 1.0, 0.95], {
    aoStrength: 0.08,
    metallicSpec: 0.06,
    decodeSrgb: false,
  });
}

/**
 * Faceted 8-sided bipyramidal gem/diamond shard (used for azure starlight gem, keystone shards,
 * and spiked rivets).
 */
function buildFacetedDiamondGeo(
  rx: number,
  ryTop: number,
  ryBot: number,
  rz: number,
  sides: number,
  base: RGB,
  rim: RGB,
  opts: { decodeSrgb?: boolean; metallicSpec?: number; rimStrength?: number } = {},
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  pos.push(0, ryTop, 0);
  pos.push(0, -ryBot, 0);
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    pos.push(Math.sin(a) * rx, 0, Math.cos(a) * rz);
  }
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 2 + s, 2 + sn);
    idx.push(1, 2 + sn, 2 + s);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  bakeSculptedGeo(geo, base, rim, {
    aoStrength: 0.14,
    metallicSpec: opts.metallicSpec ?? 0.34,
    rimStrength: opts.rimStrength ?? 0.46,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Builds a custom subdivided arch/oval/pointed-arch/rift dimensional membrane veil geometry
 * fitted cleanly INSIDE a portal's sculpted stone opening.
 * - `uv.x` = normalized radial coordinate `0.0` (portal center) -> `1.0` (exact sculpted arch rim)
 * - `uv.y` = normalized angular coordinate `0.0..1.0` around the perimeter
 * - Pure `position`, `normal`, `uv` attributes (zero `color` attribute needed in custom shaders!)
 * - Always `>= 64` vertices (default `8 * 40 * 6 = 1920` non-indexed vertices).
 */
function buildPortalVeilGeo(
  centerX: number,
  centerY: number,
  contourFn: (theta: number) => readonly [number, number],
  radialSegs = 8,
  angularSegs = 40,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let ir = 0; ir <= radialSegs; ir++) {
    const rFrac = ir / radialSegs;
    // Slight smooth density spacing near the rim for razor-crisp edge glow
    const radialT = Math.pow(rFrac, 0.88);
    for (let ia = 0; ia <= angularSegs; ia++) {
      const aFrac = ia / angularSegs;
      const theta = aFrac * TAU;
      const [bx, by] = contourFn(theta);
      const px = lerp(centerX, bx, radialT);
      const py = lerp(centerY, by, radialT);
      pos.push(px, py, 0);
      uv.push(radialT, aFrac);
    }
  }

  const stride = angularSegs + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b);
      idx.push(b, c, d);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  return geo;
}

// ============================================================================
// 3. Custom GLSL Portal Veil Shaders (NormalBlending, WebGL2-Safe, <= 1.80 HDR)
// ============================================================================

const PORTAL_VEIL_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActivation;
uniform vec2 uCenter;
uniform vec2 uHalfSize;
varying vec2 vUv;
varying vec2 vLocal;
varying float vRipple;
void main() {
  vUv = uv;
  vec2 local = vec2(
    (position.x - uCenter.x) / max(uHalfSize.x, 0.001),
    (position.y - uCenter.y) / max(uHalfSize.y, 0.001)
  );
  vLocal = local;
  // Pin perimeter solidly at z = 0 inside the stone arch rebate; ripple interior gently
  float interiorMask = (1.0 - smoothstep(0.62, 1.0, uv.x)) * (0.25 + 0.75 * clamp(uActivation, 0.0, 1.0));
  float waveA = sin(uv.x * 9.5 - uTime * 2.6 + uPhase + atan(local.y, local.x) * 2.0);
  float waveB = cos(local.y * 5.2 + uTime * 1.9 - uPhase * 0.7);
  float zOff = (waveA * 0.055 + waveB * 0.025) * interiorMask;
  vRipple = waveA * 0.5 + 0.5;
  vec3 pos = vec3(position.x, position.y, position.z + zOff);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

// 1. Hollow Caldera Gate: Swirling crimson-ember abyssal spiral vortex
const HOLLOW_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActivation;
uniform vec3 uCoreColor;
uniform vec3 uEmberColor;
uniform vec3 uRimColor;
varying vec2 vUv;
varying vec2 vLocal;
varying float vRipple;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = atan(vLocal.y, vLocal.x);
  float act = clamp(uActivation, 0.0, 1.0);
  float t = uTime * (0.65 + 0.55 * act) + uPhase;

  // Logarithmic volcanic vortex spiral arms
  float swirlA = sin(ang * 3.0 - log(r + 0.14) * 5.4 - t * 2.1);
  float swirlB = cos(ang * 5.0 - r * 9.5 - t * 1.45 + swirlA * 0.85);
  float magmaVeins = smoothstep(0.42, 0.92, swirlA * 0.58 + swirlB * 0.42);

  // Hot swirling ember filaments pulsing outward from the caldera core
  float arcPulse = 0.5 + 0.5 * sin(r * 14.0 - t * 3.4 + ang * 2.0);
  float emberFilaments = pow(max(0.0, swirlB * 0.5 + 0.5), 3.2) * arcPulse * smoothstep(0.08, 0.82, r);

  // Crisp glowing inner horseshoe perimeter rim
  float rimBand = smoothstep(0.76, 0.94, r) * (1.0 - smoothstep(0.95, 1.0, r));
  float outerFeather = 1.0 - smoothstep(0.92, 1.0, r);
  float abyssCenter = smoothstep(0.0, 0.36, r);

  vec3 col = mix(uCoreColor * 0.35, uCoreColor, abyssCenter);
  col = mix(col, uEmberColor, magmaVeins * 0.72 * (0.35 + 0.65 * act));
  col += uRimColor * (emberFilaments * 0.68 + rimBand * 1.05) * (0.28 + 0.72 * act);
  col += uEmberColor * vRipple * 0.12 * (1.0 - r) * act;

  col = min(col, vec3(1.8));

  float alpha = (0.78 + 0.16 * magmaVeins + 0.14 * rimBand) * outerFeather * (0.35 + 0.65 * act);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
}
`;

// 2. Skyrift Citadel Gate: Luminous azure-gold starlight & meridian nebula veil
const SKYRIFT_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActivation;
uniform vec3 uSapphireColor;
uniform vec3 uAzureColor;
uniform vec3 uGoldColor;
varying vec2 vUv;
varying vec2 vLocal;
varying float vRipple;

float starHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = atan(vLocal.y, vLocal.x);
  float act = clamp(uActivation, 0.0, 1.0);
  float t = uTime * (0.55 + 0.50 * act) + uPhase;

  // Swirling azure celestial nebula ribbons
  float nebA = sin(ang * 2.0 + r * 6.8 - t * 1.35 + sin(vLocal.y * 3.5 + t * 0.7) * 0.8);
  float nebB = cos(ang * 4.0 - r * 8.2 + t * 0.95);
  float nebula = smoothstep(-0.15, 0.85, nebA * 0.55 + nebB * 0.45);

  // Rotating golden astrolabe meridian rings & crosshairs
  float ring1 = smoothstep(0.032, 0.004, abs(r - (0.36 + 0.02 * sin(t * 1.4))));
  float ring2 = smoothstep(0.028, 0.004, abs(r - (0.68 - 0.015 * cos(t * 1.1))));
  float rotAng = ang + t * 0.35;
  float spokes = pow(max(0.0, cos(rotAng * 4.0)), 18.0) * smoothstep(0.18, 0.34, r) * (1.0 - smoothstep(0.68, 0.86, r));
  float goldMeridians = clamp(ring1 * 0.9 + ring2 * 0.75 + spokes * 0.7, 0.0, 1.0);

  // Crisp twinkling starlight dust inside the celestial rift
  vec2 starGrid = floor((vLocal + vec2(sin(t * 0.08), cos(t * 0.06)) * 0.15) * 14.0);
  vec2 starFrac = fract((vLocal + vec2(sin(t * 0.08), cos(t * 0.06)) * 0.15) * 14.0) - 0.5;
  float h = starHash(starGrid);
  float twinkle = 0.45 + 0.55 * sin(t * (3.2 + h * 4.5) + h * 19.0);
  float starDot = step(0.84, h) * smoothstep(0.24, 0.02, length(starFrac)) * twinkle * (1.0 - smoothstep(0.75, 0.98, r));

  // Pointed arch perimeter starlight filigree
  float rimBand = smoothstep(0.78, 0.94, r) * (1.0 - smoothstep(0.96, 1.0, r));
  float outerFeather = 1.0 - smoothstep(0.92, 1.0, r);

  vec3 col = mix(uSapphireColor, uAzureColor, nebula * 0.65 * (0.4 + 0.6 * act));
  col += uGoldColor * (goldMeridians * 0.88 + rimBand * 0.62) * (0.32 + 0.68 * act);
  col += mix(uAzureColor, uGoldColor, 0.45) * (starDot * 1.15 + rimBand * 0.55) * (0.35 + 0.65 * act);
  col += uAzureColor * vRipple * 0.10 * (1.0 - r) * act;

  col = min(col, vec3(1.8));

  float alpha = (0.74 + 0.16 * nebula + 0.18 * rimBand + 0.12 * goldMeridians) * outerFeather * (0.35 + 0.65 * act);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
}
`;

// 3. Crucible Trial Gate: Crackling crimson-gold gladiatorial battle-seal curtain
const CRUCIBLE_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActivation;
uniform vec3 uCurtainColor;
uniform vec3 uCrimsonColor;
uniform vec3 uGoldColor;
varying vec2 vUv;
varying vec2 vLocal;
varying float vRipple;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = atan(vLocal.y, vLocal.x);
  float act = clamp(uActivation, 0.0, 1.0);
  float t = uTime * (0.75 + 0.60 * act) + uPhase;

  // Inscribed diamond crucible seal rune at center
  float diamond = abs(vLocal.x) * 1.12 + abs(vLocal.y) * 0.92;
  float sealOuter = smoothstep(0.036, 0.005, abs(diamond - 0.56));
  float sealInner = smoothstep(0.030, 0.004, abs(diamond - 0.30));
  float sealRing = smoothstep(0.030, 0.005, abs(length(vLocal * vec2(1.0, 1.18)) - 0.72));
  float sealPulse = 0.78 + 0.22 * sin(t * 3.8 - diamond * 6.0);
  float battleSeal = clamp((sealOuter + sealInner * 0.85 + sealRing * 0.75) * sealPulse, 0.0, 1.0);

  // Jagged crackling crimson-gold lightning veins arcing across the curtain
  float boltA = sin(vLocal.y * 13.0 + sin(vLocal.x * 9.0 + t * 5.2) * 2.2 - t * 4.4);
  float boltB = cos(vLocal.x * 11.5 - cos(vLocal.y * 10.5 - t * 4.7) * 2.0 + t * 3.6);
  float crackle = pow(1.0 - abs(boltA * 0.52 + boltB * 0.48), 7.5) * smoothstep(0.12, 0.92, r);
  float flare = 0.65 + 0.35 * sin(t * 9.4 + ang * 3.0);

  // Triumphal border seal rim
  float rimBand = smoothstep(0.80, 0.95, r) * (1.0 - smoothstep(0.96, 1.0, r));
  float outerFeather = 1.0 - smoothstep(0.93, 1.0, r);

  vec3 col = mix(uCurtainColor, uCrimsonColor * 0.52, smoothstep(0.15, 0.90, r) * 0.65);
  col += uCrimsonColor * (battleSeal * 0.58 + rimBand * 0.95) * (0.32 + 0.68 * act);
  col += uGoldColor * (battleSeal * 0.62 + crackle * flare * 1.15 + rimBand * 0.48) * (0.28 + 0.72 * act);
  col += uCrimsonColor * vRipple * 0.10 * act;

  col = min(col, vec3(1.8));

  float alpha = (0.76 + 0.16 * battleSeal + 0.15 * rimBand + 0.10 * crackle) * outerFeather * (0.35 + 0.65 * act);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
}
`;

// 4. Nightlord Void Rift: Abyssal pitch-ink event horizon + lavender-violet & solar-gold eclipse tear
const VOID_RIFT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActivation;
uniform vec3 uVoidInk;
uniform vec3 uLavenderColor;
uniform vec3 uSolarGold;
varying vec2 vUv;
varying vec2 vLocal;
varying float vRipple;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = atan(vLocal.y, vLocal.x);
  float act = clamp(uActivation, 0.0, 1.0);
  float t = uTime * (0.62 + 0.55 * act) + uPhase;

  // Deep pitch-ink event-horizon core with gravitational shear lensing
  float horizonMask = smoothstep(0.28, 0.64, r);
  float shearA = sin(ang * 3.0 + log(r + 0.10) * 6.8 + t * 1.85);
  float shearB = cos(ang * 6.0 - r * 11.0 - t * 2.25 + shearA * 0.95);
  float filaments = pow(max(0.0, shearA * 0.55 + shearB * 0.45), 3.4) * horizonMask;

  // Rotating crescent eclipse echoes around the event horizon
  vec2 rotP = vec2(
    vLocal.x * cos(t * 0.42) - vLocal.y * sin(t * 0.42),
    vLocal.x * sin(t * 0.42) + vLocal.y * cos(t * 0.42)
  );
  float eclipseRing = smoothstep(0.044, 0.006, abs(length(rotP * vec2(1.06, 0.80)) - 0.46));
  float crescentBias = smoothstep(-0.35, 0.65, rotP.x * 0.85 + rotP.y * 0.52);
  float eclipseArc = eclipseRing * (0.24 + 0.76 * crescentBias);

  // Razor-sharp torn dimensional perimeter glow: rich royal violet alternating with selective solar-gold
  float rimBand = smoothstep(0.76, 0.93, r) * (1.0 - smoothstep(0.96, 1.0, r));
  float rimWave = 0.72 + 0.28 * sin(ang * 7.0 - t * 3.2);
  float rimGoldMix = smoothstep(0.58, 0.94, 0.5 + 0.5 * sin(ang * 4.0 + t * 1.4));
  float outerFeather = 1.0 - smoothstep(0.92, 1.0, r);

  vec3 col = uVoidInk * (0.28 + 0.72 * horizonMask);
  vec3 rimTint = mix(uLavenderColor * 0.92, uSolarGold * 0.86, rimGoldMix * 0.52);
  col += uLavenderColor * (filaments * 0.88) * (0.30 + 0.70 * act);
  col += rimTint * (rimBand * rimWave * 0.94) * (0.32 + 0.68 * act);
  col += uSolarGold * (eclipseArc * 0.96 + pow(filaments, 2.2) * 0.42) * (0.28 + 0.72 * act);
  col += uLavenderColor * vRipple * 0.06 * horizonMask * act;

  col = min(col, vec3(1.8));

  float alpha = (0.90 + 0.07 * rimBand + 0.06 * eclipseArc) * outerFeather * (0.42 + 0.58 * act);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.97));
}
`;

// ============================================================================
// 4. Shared Sculpted Geometry Builders for All 4 Monumental Portal Gateways
// ============================================================================

interface SharedPortalGeos {
  // Kind 0: Hollow Caldera Gate
  hollowStatic: THREE.BufferGeometry;
  hollowMagmaVeins: THREE.BufferGeometry;
  hollowVeil: THREE.BufferGeometry;
  hollowFlamePetals: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];

  // Kind 1: Skyrift Citadel Gate
  skyriftStatic: THREE.BufferGeometry;
  skyriftRunes: THREE.BufferGeometry;
  skyriftVeil: THREE.BufferGeometry;
  skyriftAstrolabeA: THREE.BufferGeometry;
  skyriftAstrolabeB: THREE.BufferGeometry;
  skyriftStarGem: THREE.BufferGeometry;
  skyriftKeystone: THREE.BufferGeometry;

  // Kind 2: Crucible Trial Gate
  crucibleStatic: THREE.BufferGeometry;
  crucibleEmblem: THREE.BufferGeometry;
  crucibleVeil: THREE.BufferGeometry;
  crucibleTassel: THREE.BufferGeometry;

  // Kind 3: Nightlord Void Rift
  nightlordStatic: THREE.BufferGeometry;
  nightlordCracks: THREE.BufferGeometry;
  nightlordVeil: THREE.BufferGeometry;
  nightlordFragments: [
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
  ];
}

// ----------------------------------------------------------------------------
// 4A. Hollow Caldera Gate (`hollow_caldera_gate`, height ~4.35m, minY = 0.000)
// ----------------------------------------------------------------------------

function sampleHollowHorseshoe(u: number): { x: number; y: number } {
  // u in [0..1]: traces left base -> swollen horseshoe haunch -> high arch crown -> right base
  // Arch opening inner height = 2.95m above dais (y = 0.28..3.23m), inner width = 2.15m (x = +-1.075m)
  const theta = lerp(-0.24 * Math.PI, 1.24 * Math.PI, u);
  // Center of horseshoe ellipse at y = 1.88m
  const rx = 1.44;
  const ry = 1.8;
  const cx = -Math.cos(theta) * rx;
  let cy = 1.88 + Math.sin(theta) * ry;
  // Slightly seat the bottom bases squarely onto the dais at y = 0.26m
  if (cy < 0.26) cy = 0.26;
  return { x: cx, y: cy };
}

function buildHollowCalderaGeos(): {
  staticGeo: THREE.BufferGeometry;
  magmaVeinsGeo: THREE.BufferGeometry;
  veilGeo: THREE.BufferGeometry;
  flamePetals: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const magmaParts: THREE.BufferGeometry[] = [];

  const scoriaBase: RGB = [0.18, 0.15, 0.16];
  const scoriaRim: RGB = [0.42, 0.30, 0.26];
  const obsidianBase: RGB = [0.10, 0.09, 0.12];
  const obsidianRim: RGB = [0.36, 0.24, 0.28];
  const ashBasaltBase: RGB = [0.25, 0.22, 0.21];
  const ashBasaltRim: RGB = [0.48, 0.36, 0.30];
  const magmaLinearBase: RGB = [0.96, 0.84, 0.68];
  const magmaLinearRim: RGB = [1.0, 0.96, 0.86];

  // 1. Grounded 2-step chamfered scoria & obsidian dais (minY = 0.000)
  const step1 = buildChamferedSlabGeo(4.36, 0.15, 1.92, 0.16, scoriaBase, scoriaRim, {
    metallicSpec: 0.14,
    topTaperX: 0.96,
    topTaperZ: 0.95,
  });
  staticParts.push(step1);

  const step2 = buildChamferedSlabGeo(3.68, 0.14, 1.48, 0.12, obsidianBase, obsidianRim, {
    metallicSpec: 0.32,
    topTaperX: 0.97,
    topTaperZ: 0.96,
  });
  transformGeo(step2, 0, 0.14, 0);
  staticParts.push(step2);

  // Dark basalt threshold curb ribs framing the recessed magma crack on doorstep (y = 0.27..0.31)
  for (let side = -1; side <= 1; side += 2) {
    const curb = buildChamferedSlabGeo(2.38, 0.045, 0.14, 0.025, ashBasaltBase, ashBasaltRim, {
      metallicSpec: 0.18,
    });
    transformGeo(curb, 0, 0.265, side * 0.15);
    staticParts.push(curb);
  }

  // Glowing zigzag molten magma crack running along the threshold doorstep (proud at y = 0.292)
  const doorstepCrackPts: [number, number, number][] = [
    [-1.12, 0.292, 0.0],
    [-0.78, 0.294, 0.038],
    [-0.42, 0.295, -0.032],
    [0.0, 0.296, 0.028],
    [0.44, 0.295, -0.036],
    [0.80, 0.294, 0.032],
    [1.12, 0.292, 0.0],
  ];
  const doorstepCrack = buildCurvedTubeGeo(
    doorstepCrackPts,
    [0.018, 0.032, 0.036, 0.040, 0.036, 0.032, 0.018],
    6,
    magmaLinearBase,
    magmaLinearRim,
    { decodeSrgb: false, aoStrength: 0.06, metallicSpec: 0.08 },
  );
  magmaParts.push(doorstepCrack);

  // Flanking volcanic footing boulders seated flush at y = 0.000
  const rockSpecs: readonly [number, number, number, number, number, number][] = [
    [-1.96, 0.48, 0.42, 0.34, 0.38, 1.3],
    [1.96, -0.44, 0.44, 0.36, 0.36, 2.7],
    [-1.88, -0.52, 0.36, 0.28, 0.34, 4.1],
    [1.92, 0.50, 0.38, 0.30, 0.36, 5.5],
  ];
  for (let i = 0; i < rockSpecs.length; i++) {
    const [rx, rz, sx, sy, sz, sd] = rockSpecs[i];
    const rock = buildFacetedRockGeo(sx, sy, sz, sd, scoriaBase, scoriaRim, true, 0.16);
    transformGeo(rock, rx, 0, rz, 0, sd * 0.9, 0);
    staticParts.push(rock);
  }

  // 2. Massive Curved Basalt-and-Obsidian Horseshoe Archway (y = 0.26..4.08m)
  const archSegs = 26;
  const mainSamples: { x: number; y: number; halfW: number; halfD: number; bevel: number }[] = [];
  const innerTrimSamples: { x: number; y: number; halfW: number; halfD: number; bevel: number }[] = [];

  for (let i = 0; i <= archSegs; i++) {
    const u = i / archSegs;
    const p = sampleHollowHorseshoe(u);
    const crownWeight = Math.sin(u * Math.PI);
    const halfW = lerp(0.37, 0.33, crownWeight) + 0.04 * Math.pow(crownWeight, 4);
    const halfD = lerp(0.36, 0.30, crownWeight);
    mainSamples.push({ x: p.x, y: p.y, halfW, halfD, bevel: 0.095 });

    // Inner obsidian stepped arch rib lining the opening
    const dx = -p.x;
    const dy = 1.88 - p.y;
    const dLen = Math.hypot(dx, dy) || 1;
    const shift = halfW - 0.06;
    innerTrimSamples.push({
      x: p.x + (dx / dLen) * shift,
      y: Math.max(0.26, p.y + (dy / dLen) * shift),
      halfW: 0.09,
      halfD: halfD + 0.032,
      bevel: 0.03,
    });
  }

  staticParts.push(
    buildSweptArchRibGeo(mainSamples, scoriaBase, scoriaRim, {
      metallicSpec: 0.18,
      rimStrength: 0.44,
    }),
  );
  staticParts.push(
    buildSweptArchRibGeo(innerTrimSamples, obsidianBase, obsidianRim, {
      metallicSpec: 0.38,
      rimStrength: 0.48,
    }),
  );

  // Heavy obsidian horseshoe base piers anchoring the arch feet cleanly into Step 2
  for (let side = -1; side <= 1; side += 2) {
    const pierFoot = buildChamferedSlabGeo(0.92, 0.62, 0.88, 0.10, obsidianBase, obsidianRim, {
      metallicSpec: 0.32,
      topTaperX: 0.88,
      topTaperZ: 0.88,
    });
    transformGeo(pierFoot, side * 1.18, 0.25, 0);
    staticParts.push(pierFoot);
  }

  // Sculpted jagged volcanic keystone crown at apex (y = 3.55..4.18m)
  const keystoneRings: LoftRing[] = [
    { y: 0.0, rx: 0.24, rz: 0.38, frontCrest: 0.06, backCrest: 0.06 },
    { y: 0.26, rx: 0.32, rz: 0.42, frontCrest: 0.10, backCrest: 0.10 },
    { y: 0.50, rx: 0.20, rz: 0.30, frontCrest: 0.07, backCrest: 0.07 },
    { y: 0.68, rx: 0.05, rz: 0.07 },
  ];
  const keystone = buildSculptedLoft(keystoneRings, 6, obsidianBase, obsidianRim, {
    metallicSpec: 0.38,
  });
  transformGeo(keystone, 0, 3.50, 0);
  staticParts.push(keystone);

  // 9 Outward-jutting jagged volcanic rock spurs radiating along the outer horseshoe spine
  const spurUs = [0.10, 0.19, 0.29, 0.39, 0.50, 0.61, 0.71, 0.81, 0.90];
  for (let i = 0; i < spurUs.length; i++) {
    const u = spurUs[i];
    const p = sampleHollowHorseshoe(u);
    let ox = p.x;
    let oy = p.y - 1.88;
    const oLen = Math.hypot(ox, oy) || 1;
    ox /= oLen;
    oy /= oLen;

    const isCenter = i === 4;
    const spurLen = isCenter ? 0.54 : 0.42 + (i % 2) * 0.14;
    const spurR = isCenter ? 0.16 : 0.13 + (i % 2) * 0.03;
    const spurRings: LoftRing[] = [
      { y: 0, rx: spurR * 1.15, rz: spurR * 1.25 },
      { y: spurLen * 0.36, rx: spurR * 0.86, rz: spurR * 0.92, xOff: 0.02 },
      { y: spurLen * 0.74, rx: spurR * 0.42, rz: spurR * 0.48, xOff: -0.015 },
      { y: spurLen, rx: 0.022, rz: 0.025 },
    ];
    const spur = buildSculptedLoft(spurRings, 6, i % 2 === 0 ? obsidianBase : ashBasaltBase, scoriaRim, {
      metallicSpec: 0.34,
      decodeSrgb: false,
    });
    // Align local +Y along outward unit vector (ox, oy, 0)
    const angZ = Math.atan2(-ox, oy);
    const baseDist = 0.28;
    transformGeo(spur, p.x + ox * baseDist, p.y + oy * baseDist, 0, 0, 0, angZ);
    reBakeAfterTransform(spur, i % 2 === 0 ? obsidianBase : ashBasaltBase, scoriaRim, {
      metallicSpec: 0.34,
      rimStrength: 0.46,
    });
    staticParts.push(spur);
  }

  // Proud glowing volcanic gold-ember magma vein inlays tracing front & back of the horseshoe
  for (let face = -1; face <= 1; face += 2) {
    const veinPts: [number, number, number][] = [];
    const veinRads: number[] = [];
    const veinSteps = 22;
    for (let s = 0; s <= veinSteps; s++) {
      const u = lerp(0.06, 0.94, s / veinSteps);
      const p = sampleHollowHorseshoe(u);
      const crownWeight = Math.sin(u * Math.PI);
      const halfD = lerp(0.36, 0.30, crownWeight);
      // Slight jagged lightning-crack wobble in XY, sitting cleanly proud (+0.028m) of basalt face
      const zig = ((s % 2 === 0 ? 1 : -1) * 0.045) * Math.sin((s / veinSteps) * Math.PI);
      const dx = -p.x;
      const dy = 1.88 - p.y;
      const dLen = Math.hypot(dx, dy) || 1;
      const vx = p.x + (dx / dLen) * (0.04 + zig);
      const vy = p.y + (dy / dLen) * (0.04 + zig);
      const vz = face * (halfD + 0.028);
      veinPts.push([vx, vy, vz]);
      veinRads.push(lerp(0.018, 0.032, Math.sin((s / veinSteps) * Math.PI)));
    }
    magmaParts.push(
      buildCurvedTubeGeo(veinPts, veinRads, 5, magmaLinearBase, magmaLinearRim, {
        decodeSrgb: false,
        aoStrength: 0.06,
        metallicSpec: 0.08,
      }),
    );
  }

  // 3. Twin Crowned Horned Magma Braziers (x = +-1.50, y = 2.86..4.35m)
  for (let side = -1; side <= 1; side += 2) {
    const bx = side * 1.5;

    // Basalt haunch corbel pedestal tying brazier solidly into the outer horseshoe rib
    const pedRings: LoftRing[] = [
      { y: 2.74, rx: 0.20, rz: 0.22, xOff: -side * 0.12 },
      { y: 3.04, rx: 0.25, rz: 0.26, xOff: -side * 0.04 },
      { y: 3.30, rx: 0.30, rz: 0.30, xOff: 0 },
    ];
    const ped = buildSculptedLoft(pedRings, 8, scoriaBase, scoriaRim, { metallicSpec: 0.18 });
    transformGeo(ped, bx, 0, 0);
    staticParts.push(ped);

    // Flared octagonal obsidian fire-bowl (y = 3.28..3.64m)
    const bowlRings: LoftRing[] = [
      { y: 3.28, rx: 0.24, rz: 0.24 },
      { y: 3.44, rx: 0.36, rz: 0.36 },
      { y: 3.58, rx: 0.40, rz: 0.40 },
      { y: 3.64, rx: 0.34, rz: 0.34 },
      { y: 3.56, rx: 0.26, rz: 0.26 },
    ];
    const bowl = buildSculptedLoft(bowlRings, 8, obsidianBase, obsidianRim, { metallicSpec: 0.38 });
    transformGeo(bowl, bx, 0, 0);
    staticParts.push(bowl);

    // Glowing molten coal bed inside the brazier bowl (y = 3.56..3.63m)
    const coalRings: LoftRing[] = [
      { y: 3.54, rx: 0.25, rz: 0.25 },
      { y: 3.62, rx: 0.19, rz: 0.19 },
      { y: 3.65, rx: 0.06, rz: 0.06 },
    ];
    const coals = buildSculptedLoft(coalRings, 6, magmaLinearBase, magmaLinearRim, {
      decodeSrgb: false,
      aoStrength: 0.06,
      metallicSpec: 0.08,
    });
    transformGeo(coals, bx, 0, 0);
    magmaParts.push(coals);

    // Twin dramatic curved obsidian horns cradling each fire bowl up to y = 4.35m!
    for (let h = -1; h <= 1; h += 2) {
      const hornPts: [number, number, number][] = [
        [bx + h * 0.24, 3.46, 0.0],
        [bx + h * 0.42, 3.62, 0.04 * h],
        [bx + h * 0.50, 3.88, 0.02 * h],
        [bx + h * 0.42, 4.14, 0.0],
        [bx + h * 0.28, 4.35, 0.0],
      ];
      const horn = buildCurvedTubeGeo(
        hornPts,
        [0.082, 0.068, 0.052, 0.032, 0.012],
        6,
        obsidianBase,
        obsidianRim,
        { metallicSpec: 0.40, rimStrength: 0.50 },
      );
      staticParts.push(horn);
    }
  }

  // 4. Sculpted horseshoe inner dimensional veil (cleanly inside inner stone rebate!)
  const veilGeo = buildPortalVeilGeo(
    0,
    1.76,
    (theta) => {
      // Map perimeter angle to exact inner horseshoe contour (width ~2.18m, y = 0.27..3.25m)
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      if (s < -0.58) {
        // Flat doorstep threshold tucked cleanly into y = 0.27m
        const xSpan = 0.98 * (c / Math.max(0.25, Math.sqrt(1 - 0.58 * 0.58)));
        return [clamp(xSpan, -1.04, 1.04), 0.27];
      }
      // Curved horseshoe wall & crown tucked ~0.02m inside the inner obsidian trim
      const rx = 1.095;
      const ry = 1.44;
      const x = c * rx * (1.0 - 0.06 * Math.max(0, -s));
      const y = Math.max(0.27, 1.82 + s * ry);
      return [x, y];
    },
    9,
    42,
  );

  // 5. Three sculpted magma flame petal shapes (instanced in both braziers)
  const flamePetals: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry] = [
    buildFlamePetalGeo(0.145, 0.56, 0.02, 0.01),
    buildFlamePetalGeo(0.115, 0.44, -0.045, 0.03),
    buildFlamePetalGeo(0.11, 0.42, 0.042, -0.03),
  ];

  const staticGeo = clampGeoMinY(mergeSculptedGeos(staticParts), 0);
  const magmaVeinsGeo = mergeSculptedGeos(magmaParts);

  return { staticGeo, magmaVeinsGeo, veilGeo, flamePetals };
}

// ----------------------------------------------------------------------------
// 4B. Skyrift Citadel Gate (`skyrift_citadel_gate`, height ~4.55m, minY = 0.000)
// ----------------------------------------------------------------------------

function sampleSkyriftArchSide(t: number, side: -1 | 1): { x: number; y: number } {
  // Compact Gothic pointed celestial arch from pier capital (x = +-1.32, y = 2.34)
  // to pointed apex (x = 0, y = 3.44). Outer crown stays <= 3.61m so the interlocking
  // astrolabe crest at y = 4.14m (outer radius <= 0.44m) clears the arch with clean daylight!
  const p0x = side * 1.32;
  const p0y = 2.34;
  const p1x = side * 1.22;
  const p1y = 3.16;
  const p2x = 0.0;
  const p2y = 3.44;
  const u = 1 - t;
  return {
    x: u * u * p0x + 2 * u * t * p1x + t * t * p2x,
    y: u * u * p0y + 2 * u * t * p1y + t * t * p2y,
  };
}

function buildSkyriftCitadelGeos(): {
  staticGeo: THREE.BufferGeometry;
  runesGeo: THREE.BufferGeometry;
  veilGeo: THREE.BufferGeometry;
  astrolabeA: THREE.BufferGeometry;
  astrolabeB: THREE.BufferGeometry;
  starGem: THREE.BufferGeometry;
  keystoneGeo: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  const marbleBase: RGB = [0.69, 0.73, 0.81];
  const marbleRim: RGB = [0.92, 0.95, 0.99];
  const marbleShadowBase: RGB = [0.50, 0.56, 0.68];
  const marbleShadowRim: RGB = [0.78, 0.85, 0.95];
  const brassBase: RGB = [0.74, 0.54, 0.20];
  const brassRim: RGB = [0.98, 0.84, 0.44];
  const bronzeBase: RGB = [0.44, 0.31, 0.14];
  const bronzeRim: RGB = [0.78, 0.62, 0.32];
  const azureLinearBase: RGB = [0.84, 0.94, 1.0];
  const azureLinearRim: RGB = [1.0, 1.0, 1.0];

  // 1. Grounded 2-step beveled white-marble & brass dais (minY = 0.000)
  const step1 = buildChamferedSlabGeo(4.24, 0.12, 1.84, 0.16, marbleShadowBase, marbleRim, {
    metallicSpec: 0.22,
    topTaperX: 0.98,
    topTaperZ: 0.97,
  });
  staticParts.push(step1);

  // Proud antique-brass molding skirt cleanly outside Step 1 rim (zero clipping)
  const skirt1 = buildChamferedCollarBandGeo(2.12, 0.92, 0.036, 0.048, 0.14, brassBase, brassRim, {
    metallicSpec: 0.44,
  });
  transformGeo(skirt1, 0, 0.068, 0);
  staticParts.push(skirt1);

  const step2 = buildChamferedSlabGeo(3.60, 0.12, 1.44, 0.12, marbleBase, marbleRim, {
    metallicSpec: 0.24,
    topTaperX: 0.98,
    topTaperZ: 0.98,
  });
  transformGeo(step2, 0, 0.12, 0);
  staticParts.push(step2);

  // Proud gilded brass nosing band cleanly outside Step 2 rim
  const skirt2 = buildChamferedCollarBandGeo(1.80, 0.72, 0.032, 0.042, 0.11, brassBase, brassRim, {
    metallicSpec: 0.44,
  });
  transformGeo(skirt2, 0, 0.195, 0);
  staticParts.push(skirt2);

  // Inlaid antique-brass celestial compass ring sitting proudly on doorstep (y = 0.246m)
  const floorCompass = buildFacetedRingGeo(0.56, 0.022, 6, 24, brassBase, brassRim, {
    yScale: 0.45,
    metallicSpec: 0.44,
  });
  transformGeo(floorCompass, 0, 0.248, 0);
  staticParts.push(floorCompass);

  const floorGlowRing = buildFacetedRingGeo(0.46, 0.016, 6, 24, azureLinearBase, azureLinearRim, {
    srgbDecode: false,
    yScale: 0.4,
    metallicSpec: 0.12,
  });
  transformGeo(floorGlowRing, 0, 0.246, 0);
  runeParts.push(floorGlowRing);

  // 2. Twin Fluted Sky-Marble Piers with Golden Capitals (x = +-1.32m, y = 0.24..2.44m)
  for (let side = -1; side <= 1; side += 2) {
    const px = side * 1.32;

    // Stepped marble & brass Attic plinth base
    const basePlinth = buildChamferedSlabGeo(0.68, 0.22, 0.72, 0.07, marbleShadowBase, marbleRim, {
      metallicSpec: 0.22,
      topTaperX: 0.92,
      topTaperZ: 0.92,
    });
    transformGeo(basePlinth, px, 0.23, 0);
    staticParts.push(basePlinth);

    const baseBrassRing = buildFacetedRingGeo(0.31, 0.034, 6, 16, brassBase, brassRim, {
      metallicSpec: 0.44,
    });
    transformGeo(baseBrassRing, px, 0.46, 0);
    staticParts.push(baseBrassRing);

    // Tall fluted sky-marble pier shaft (y = 0.46..2.18m)
    const shaftRings: FlutedRing[] = [
      { y: 0.46, rx: 0.27, rz: 0.28, fluteAmp: 0.055 },
      { y: 0.88, rx: 0.26, rz: 0.27, fluteAmp: 0.065 },
      { y: 1.32, rx: 0.255, rz: 0.265, fluteAmp: 0.065 },
      { y: 1.76, rx: 0.25, rz: 0.26, fluteAmp: 0.065 },
      { y: 2.18, rx: 0.245, rz: 0.255, fluteAmp: 0.05 },
    ];
    const shaft = buildFlutedLoftGeo(shaftRings, 18, 6, marbleBase, marbleRim, {
      metallicSpec: 0.24,
      rimStrength: 0.44,
    });
    transformGeo(shaft, px, 0, 0);
    staticParts.push(shaft);

    // Proud mid-shaft antique-brass collar ring (radius 0.282m > 0.265m, zero clipping!)
    const midCollar = buildFacetedRingGeo(0.282, 0.032, 6, 18, brassBase, brassRim, {
      metallicSpec: 0.46,
    });
    transformGeo(midCollar, px, 1.32, 0);
    staticParts.push(midCollar);

    // Glowing azure leyline inlay ring recessed neatly on mid-collar edge
    const midRuneRing = buildFacetedRingGeo(0.312, 0.012, 6, 18, azureLinearBase, azureLinearRim, {
      srgbDecode: false,
      metallicSpec: 0.10,
    });
    transformGeo(midRuneRing, px, 1.32, 0);
    runeParts.push(midRuneRing);

    // Flared golden-brass & marble capital (y = 2.12..2.38m)
    const capRings: LoftRing[] = [
      { y: 2.12, rx: 0.26, rz: 0.27 },
      { y: 2.22, rx: 0.34, rz: 0.35 },
      { y: 2.31, rx: 0.38, rz: 0.40 },
      { y: 2.38, rx: 0.35, rz: 0.37 },
    ];
    const capital = buildSculptedLoft(capRings, 8, brassBase, brassRim, { metallicSpec: 0.44 });
    transformGeo(capital, px, 0, 0);
    staticParts.push(capital);

    // Outer shoulder marble & brass pinnacle finial (x = +-1.60, y = 2.34..3.10m)
    const finRings: LoftRing[] = [
      { y: 2.34, rx: 0.14, rz: 0.14 },
      { y: 2.50, rx: 0.16, rz: 0.16 },
      { y: 2.68, rx: 0.12, rz: 0.12 },
      { y: 2.94, rx: 0.055, rz: 0.055 },
      { y: 3.12, rx: 0.012, rz: 0.012 },
    ];
    const finial = buildSculptedLoft(finRings, 6, marbleBase, marbleRim, { metallicSpec: 0.26 });
    transformGeo(finial, side * 1.60, 0, 0);
    staticParts.push(finial);

    const finCollar = buildFacetedRingGeo(0.155, 0.022, 6, 12, brassBase, brassRim, {
      metallicSpec: 0.44,
    });
    transformGeo(finCollar, side * 1.60, 2.50, 0);
    staticParts.push(finCollar);
  }

  // 3. Pointed Celestial Marble-and-Brass Arch (y = 2.34..3.61m)
  const archSteps = 14;
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side: -1 | 1 = sideIdx === 0 ? -1 : 1;
    const ribSamples: { x: number; y: number; halfW: number; halfD: number; bevel: number }[] = [];
    const frontBrassPts: [number, number, number][] = [];
    const backBrassPts: [number, number, number][] = [];
    const brassRads: number[] = [];

    for (let i = 0; i <= archSteps; i++) {
      const t = i / archSteps;
      const p = sampleSkyriftArchSide(t, side);
      const halfW = lerp(0.26, 0.17, t);
      const halfD = lerp(0.27, 0.22, t);
      ribSamples.push({ x: p.x, y: p.y, halfW, halfD, bevel: 0.065 });
      // Proud antique-brass archivolt molding tracing front & back faces (+0.028m clear of marble!)
      frontBrassPts.push([p.x, p.y, halfD + 0.028]);
      backBrassPts.push([p.x, p.y, -(halfD + 0.028)]);
      brassRads.push(lerp(0.032, 0.024, t));
    }

    staticParts.push(
      buildSweptArchRibGeo(ribSamples, marbleBase, marbleRim, {
        metallicSpec: 0.24,
        rimStrength: 0.44,
      }),
    );
    staticParts.push(
      buildCurvedTubeGeo(frontBrassPts, brassRads, 6, brassBase, brassRim, {
        metallicSpec: 0.46,
        rimStrength: 0.48,
      }),
    );
    staticParts.push(
      buildCurvedTubeGeo(backBrassPts, brassRads, 6, brassBase, brassRim, {
        metallicSpec: 0.46,
        rimStrength: 0.48,
      }),
    );
  }

  // Sculpted antique-brass apex keystone & crescent cradle seated cleanly at arch crown (y = 3.28..3.62m)
  const apexKey = buildFacetedDiamondGeo(0.20, 0.14, 0.18, 0.28, 6, brassBase, brassRim, {
    metallicSpec: 0.48,
  });
  transformGeo(apexKey, 0, 3.48, 0);
  staticParts.push(apexKey);

  // Twin curved antique-brass cradle horns framing the open daylight gap beneath the astrolabe (maxY <= 3.63m)
  for (let side = -1; side <= 1; side += 2) {
    const cradlePts: [number, number, number][] = [
      [side * 0.06, 3.52, 0],
      [side * 0.18, 3.55, 0],
      [side * 0.28, 3.62, 0],
    ];
    staticParts.push(
      buildCurvedTubeGeo(cradlePts, [0.032, 0.026, 0.016], 6, brassBase, brassRim, {
        metallicSpec: 0.48,
        rimStrength: 0.48,
      }),
    );
  }

  // 4. Interlocking Rotating Astrolabe Ring-Crests (`crestPivotA`, `crestPivotB`, centered at y = 4.14m)
  // Max outer radius (including cardinal pointer tips) = 0.39 + 0.046 = 0.436m -> lowest point = 3.704m,
  // clearing the marble arch crown & brass cradle (maxY <= 3.63m) with >= 0.07m crisp daylight!
  const astroAParts: THREE.BufferGeometry[] = [];
  const outerBrassRing = buildFacetedRingGeo(0.38, 0.030, 8, 32, brassBase, brassRim, {
    yScale: 1.10,
    metallicSpec: 0.48,
  });
  // Orient primary astrolabe ring vertically in XY plane (rotate X by PI/2)
  transformGeo(outerBrassRing, 0, 0, 0, Math.PI * 0.5, 0, 0);
  reBakeAfterTransform(outerBrassRing, brassBase, brassRim, { metallicSpec: 0.48 });
  astroAParts.push(outerBrassRing);

  // Inlaid sky-marble fillet inside outer ring (radial clearance clean, zero clipping)
  const outerMarbleRing = buildFacetedRingGeo(0.332, 0.015, 6, 28, marbleBase, marbleRim, {
    yScale: 1.0,
    metallicSpec: 0.26,
  });
  transformGeo(outerMarbleRing, 0, 0, 0, Math.PI * 0.5, 0, 0);
  reBakeAfterTransform(outerMarbleRing, marbleBase, marbleRim, { metallicSpec: 0.26 });
  astroAParts.push(outerMarbleRing);

  // 8 cardinal gilded astrolabe pointer knobs around outer ring perimeter (top reaches 4.14 + 0.436 = 4.576m!)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const isCardinal = k % 2 === 0;
    const knob = buildFacetedDiamondGeo(
      isCardinal ? 0.028 : 0.020,
      isCardinal ? 0.046 : 0.030,
      0.018,
      isCardinal ? 0.028 : 0.020,
      6,
      bronzeBase,
      brassRim,
      { metallicSpec: 0.46, decodeSrgb: false },
    );
    transformGeo(knob, Math.sin(a) * 0.39, Math.cos(a) * 0.39, 0, 0, 0, -a);
    reBakeAfterTransform(knob, isCardinal ? brassBase : bronzeBase, brassRim, { metallicSpec: 0.46 });
    astroAParts.push(knob);
  }
  const astrolabeA = mergeSculptedGeos(astroAParts);

  // Inner counter-rotating meridian astrolabe ring (majorR = 0.268m, generously clear of 0.332m fillet!)
  const astroBParts: THREE.BufferGeometry[] = [];
  const innerBrassRing = buildFacetedRingGeo(0.268, 0.022, 8, 28, brassBase, brassRim, {
    yScale: 1.08,
    metallicSpec: 0.48,
  });
  transformGeo(innerBrassRing, 0, 0, 0, Math.PI * 0.5, 0, 0);
  reBakeAfterTransform(innerBrassRing, brassBase, brassRim, { metallicSpec: 0.48 });
  astroBParts.push(innerBrassRing);

  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const pip = buildFacetedDiamondGeo(0.020, 0.032, 0.016, 0.020, 6, bronzeBase, brassRim, {
      metallicSpec: 0.46,
      decodeSrgb: false,
    });
    transformGeo(pip, Math.sin(a) * 0.274, Math.cos(a) * 0.274, 0, 0, 0, -a);
    reBakeAfterTransform(pip, bronzeBase, brassRim, { metallicSpec: 0.46 });
    astroBParts.push(pip);
  }
  const astrolabeB = mergeSculptedGeos(astroBParts);

  // Hovering azure starlight gem at astrolabe center (y = 4.14m, linear colors for <= 1.78 HDR)
  const starGem = buildFacetedDiamondGeo(0.098, 0.155, 0.155, 0.098, 8, azureLinearBase, azureLinearRim, {
    decodeSrgb: false,
    metallicSpec: 0.14,
    rimStrength: 0.24,
  });

  // 5. Levitating Perimeter Keystone Shard Geometry (instanced x6 outside outer arch curve)
  const ksParts: THREE.BufferGeometry[] = [];
  const ksBody = buildFacetedDiamondGeo(0.115, 0.24, 0.18, 0.095, 6, marbleBase, marbleRim, {
    metallicSpec: 0.26,
  });
  ksParts.push(ksBody);
  const ksCollar = buildFacetedRingGeo(0.112, 0.018, 6, 12, brassBase, brassRim, {
    metallicSpec: 0.46,
  });
  ksParts.push(ksCollar);
  const keystoneGeo = mergeSculptedGeos(ksParts);

  // 6. Luminous Azure-Gold Starlight Gateway Veil (pointed celestial ogive arch contour!)
  const veilGeo = buildPortalVeilGeo(
    0,
    1.68,
    (theta) => {
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      if (s < -0.58) {
        // Flat doorstep along y = 0.24m
        const xSpan = 1.05 * (c / Math.max(0.25, Math.sqrt(1 - 0.58 * 0.58)));
        return [clamp(xSpan, -1.06, 1.06), 0.24];
      }
      if (s < 0.22) {
        // Straight inner fluted pier cheeks (x = +-1.06m, y = 0.24..2.34m)
        const sideSign = c >= 0 ? 1 : -1;
        const tVert = clamp((s + 0.58) / 0.80, 0, 1);
        return [sideSign * 1.06, lerp(0.24, 2.34, tVert)];
      }
      // Pointed celestial ogive arch curve (y = 2.34..3.25m, cleanly inside arch soffit)
      const sideSign: -1 | 1 = c >= 0 ? 1 : -1;
      const tArch = clamp((s - 0.22) / 0.78, 0, 1);
      const u = 1 - tArch;
      const ax = u * u * (sideSign * 1.06) + 2 * u * tArch * (sideSign * 0.96);
      const ay = u * u * 2.34 + 2 * u * tArch * 2.98 + tArch * tArch * 3.25;
      return [ax, ay];
    },
    9,
    44,
  );

  const staticGeo = clampGeoMinY(mergeSculptedGeos(staticParts), 0);
  const runesGeo = mergeSculptedGeos(runeParts);

  return { staticGeo, runesGeo, veilGeo, astrolabeA, astrolabeB, starGem, keystoneGeo };
}

// ----------------------------------------------------------------------------
// 4C. Crucible Trial Gate (`crucible_trial_gate`, height ~4.20m, minY = 0.000)
// ----------------------------------------------------------------------------

function buildCrucibleHalberdGeo(
  ironBase: RGB,
  ironRim: RGB,
  steelBase: RGB,
  steelRim: RGB,
  bronzeBase: RGB,
  bronzeRim: RGB,
  leatherBase: RGB,
  leatherRim: RGB,
): THREE.BufferGeometry {
  // Built upright in local space centered at cross-pivot y = 0 (extends from y = -1.10 to y = +1.42)
  const parts: THREE.BufferGeometry[] = [];

  // Fluted leather-wrapped oak & iron haft
  const haftRings: LoftRing[] = [
    { y: -1.10, rx: 0.026, rz: 0.026 },
    { y: -0.42, rx: 0.030, rz: 0.030 },
    { y: 0.22, rx: 0.031, rz: 0.031 },
    { y: 0.96, rx: 0.034, rz: 0.034 },
  ];
  parts.push(buildSculptedLoft(haftRings, 8, leatherBase, leatherRim, { metallicSpec: 0.16 }));

  // Bronze butt-cap & decorative grip collars
  const buttCap = buildFacetedDiamondGeo(0.038, 0.04, 0.09, 0.038, 6, bronzeBase, bronzeRim, {
    metallicSpec: 0.44,
  });
  transformGeo(buttCap, 0, -1.10, 0);
  parts.push(buttCap);

  for (const cy of [-0.18, 0.48, 0.90]) {
    const collar = buildFacetedRingGeo(0.038, 0.014, 6, 12, bronzeBase, bronzeRim, {
      metallicSpec: 0.46,
    });
    transformGeo(collar, 0, cy, 0);
    parts.push(collar);
  }

  // Faceted steel diamond spear tip crowning top of halberd (y = 0.96..1.42m)
  const spearRings: LoftRing[] = [
    { y: 0.94, rx: 0.042, rz: 0.036 },
    { y: 1.08, rx: 0.056, rz: 0.024, sideFlare: 0.02 },
    { y: 1.26, rx: 0.032, rz: 0.015 },
    { y: 1.42, rx: 0.004, rz: 0.004 },
  ];
  parts.push(buildSculptedLoft(spearRings, 6, steelBase, steelRim, { metallicSpec: 0.50 }));

  // Sculpted crescent steel axe head on +X side (y = 0.72..1.16m)
  const axeRings: LoftRing[] = [
    { y: 0.0, rx: 0.022, rz: 0.026 },
    { y: 0.11, rx: 0.018, rz: 0.115 },
    { y: 0.22, rx: 0.012, rz: 0.215 },
    { y: 0.27, rx: 0.004, rz: 0.185 },
  ];
  const axeBlade = buildSculptedLoft(axeRings, 6, steelBase, steelRim, {
    metallicSpec: 0.52,
    decodeSrgb: false,
  });
  // Rotate so axe protrudes along +X with curved edge spanning Y
  transformGeo(axeBlade, 0.02, 0.94, 0, Math.PI * 0.5, 0, -Math.PI * 0.5);
  reBakeAfterTransform(axeBlade, steelBase, steelRim, { metallicSpec: 0.52 });
  parts.push(axeBlade);

  // Wicked hooked forged-iron back-fluke on -X side
  const flukePts: [number, number, number][] = [
    [-0.02, 0.95, 0],
    [-0.11, 0.99, 0],
    [-0.19, 0.94, 0],
    [-0.23, 0.85, 0],
  ];
  const backFluke = buildCurvedTubeGeo(flukePts, [0.024, 0.020, 0.014, 0.005], 6, ironBase, ironRim, {
    metallicSpec: 0.42,
  });
  parts.push(backFluke);

  return mergeSculptedGeos(parts);
}

function buildCrucibleTrialGeos(): {
  staticGeo: THREE.BufferGeometry;
  emblemGeo: THREE.BufferGeometry;
  veilGeo: THREE.BufferGeometry;
  tasselGeo: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const emblemParts: THREE.BufferGeometry[] = [];

  const graniteBase: RGB = [0.43, 0.41, 0.39];
  const graniteRim: RGB = [0.68, 0.64, 0.58];
  const darkGraniteBase: RGB = [0.28, 0.27, 0.26];
  const darkGraniteRim: RGB = [0.50, 0.48, 0.45];
  const ironBase: RGB = [0.16, 0.17, 0.20];
  const ironRim: RGB = [0.44, 0.46, 0.52];
  const bronzeBase: RGB = [0.68, 0.46, 0.22];
  const bronzeRim: RGB = [0.96, 0.74, 0.38];
  const steelBase: RGB = [0.58, 0.62, 0.68];
  const steelRim: RGB = [0.92, 0.96, 1.0];
  const leatherBase: RGB = [0.28, 0.15, 0.10];
  const leatherRim: RGB = [0.48, 0.28, 0.20];
  const crimsonClothBase: RGB = [0.60, 0.11, 0.12];
  const crimsonClothRim: RGB = [0.88, 0.32, 0.22];
  const emblemLinearBase: RGB = [0.96, 0.84, 0.72];
  const emblemLinearRim: RGB = [1.0, 0.98, 0.90];

  // 1. Grounded 2-step beveled weathered-granite & forged-iron arena dais (minY = 0.000)
  const step1 = buildChamferedSlabGeo(4.74, 0.12, 2.00, 0.14, darkGraniteBase, darkGraniteRim, {
    metallicSpec: 0.16,
    topTaperX: 0.98,
    topTaperZ: 0.97,
  });
  staticParts.push(step1);

  const step2 = buildChamferedSlabGeo(3.92, 0.12, 1.52, 0.10, graniteBase, graniteRim, {
    metallicSpec: 0.18,
    topTaperX: 0.98,
    topTaperZ: 0.98,
  });
  transformGeo(step2, 0, 0.12, 0);
  staticParts.push(step2);

  // Forged-iron armor edge trim around Step 2 & 8 raised bronze threshold rivets
  const daisIronTrim = buildChamferedCollarBandGeo(1.96, 0.76, 0.034, 0.044, 0.10, ironBase, ironRim, {
    metallicSpec: 0.38,
  });
  transformGeo(daisIronTrim, 0, 0.194, 0);
  staticParts.push(daisIronTrim);

  const rivetXs = [-1.42, -0.58, 0.58, 1.42];
  for (let sideZ = -1; sideZ <= 1; sideZ += 2) {
    for (let i = 0; i < rivetXs.length; i++) {
      const rivet = buildFacetedDiamondGeo(0.048, 0.036, 0.015, 0.048, 6, bronzeBase, bronzeRim, {
        metallicSpec: 0.44,
      });
      transformGeo(rivet, rivetXs[i], 0.242, sideZ * 0.66);
      staticParts.push(rivet);
    }
  }

  // 2. Heavy Battered Granite Triumphal Piers bound with proud forged-iron straps & spiked rivets
  for (let side = -1; side <= 1; side += 2) {
    const px = side * 1.46;

    // Stepped pier plinth (y = 0.24..0.54)
    const plinth = buildChamferedSlabGeo(0.84, 0.30, 0.98, 0.08, darkGraniteBase, darkGraniteRim, {
      metallicSpec: 0.18,
      topTaperX: 0.94,
      topTaperZ: 0.94,
    });
    transformGeo(plinth, px, 0.24, 0);
    staticParts.push(plinth);

    // Massive battered granite pier body (y = 0.52..2.98, inner face cleanly at x = +-1.10 -> 2.20m opening!)
    const pierBody = buildChamferedSlabGeo(0.74, 2.48, 0.88, 0.07, graniteBase, graniteRim, {
      metallicSpec: 0.18,
      topTaperX: 0.88,
      topTaperZ: 0.88,
    });
    transformGeo(pierBody, px, 0.52, 0);
    staticParts.push(pierBody);

    // 3 proud forged-iron horizontal straps wrapping each pier + spiked iron rivets (zero clipping!)
    const strapYs = [0.96, 1.74, 2.52];
    for (let s = 0; s < strapYs.length; s++) {
      const sy = strapYs[s];
      const frac = clamp((sy - 0.52) / 2.48, 0, 1);
      const halfW = 0.37 * lerp(1.0, 0.88, frac);
      const halfD = 0.44 * lerp(1.0, 0.88, frac);
      const strap = buildChamferedCollarBandGeo(halfW, halfD, 0.034, 0.11, 0.06, ironBase, ironRim, {
        metallicSpec: 0.40,
      });
      transformGeo(strap, px, sy, 0);
      staticParts.push(strap);

      // Spiked forged-iron rivets projecting cleanly from front, back, and outer strap faces
      for (let zDir = -1; zDir <= 1; zDir += 2) {
        for (let rxOff = -1; rxOff <= 1; rxOff += 2) {
          const spike = buildFacetedDiamondGeo(0.028, 0.056, 0.015, 0.028, 6, ironBase, ironRim, {
            metallicSpec: 0.44,
            decodeSrgb: false,
          });
          transformGeo(
            spike,
            px + rxOff * (halfW * 0.52),
            sy + 0.055,
            zDir * (halfD + 0.036),
            zDir * Math.PI * 0.5,
            0,
            0,
          );
          reBakeAfterTransform(spike, ironBase, ironRim, { metallicSpec: 0.44 });
          staticParts.push(spike);
        }
      }
      // Outer flank spike
      const flankSpike = buildFacetedDiamondGeo(0.030, 0.062, 0.015, 0.030, 6, ironBase, ironRim, {
        metallicSpec: 0.44,
        decodeSrgb: false,
      });
      transformGeo(
        flankSpike,
        px + side * (halfW + 0.038),
        sy + 0.055,
        0,
        0,
        0,
        -side * Math.PI * 0.5,
      );
      reBakeAfterTransform(flankSpike, ironBase, ironRim, { metallicSpec: 0.44 });
      staticParts.push(flankSpike);
    }

    // Heavy beveled granite & iron corbel capital at pier top (y = 2.96..3.14)
    const cap = buildChamferedSlabGeo(0.84, 0.18, 0.94, 0.07, darkGraniteBase, darkGraniteRim, {
      metallicSpec: 0.22,
    });
    transformGeo(cap, px, 2.96, 0);
    staticParts.push(cap);

    // Inner diagonal iron corner bracket supporting the lintel soffit
    const bracketPts: [number, number, number][] = [
      [side * 1.12, 2.74, 0],
      [side * 1.00, 2.94, 0],
      [side * 0.84, 3.09, 0],
    ];
    const bracket = buildCurvedTubeGeo(bracketPts, [0.065, 0.072, 0.065], 6, ironBase, ironRim, {
      metallicSpec: 0.42,
    });
    staticParts.push(bracket);
  }

  // 3. Monumental Beveled Granite & Dark-Iron Triumphal Entablature (y = 3.09..3.66m)
  // Opening soffit sits at y = 3.09m -> 3.09 - 0.24 = 2.85m exact archwayHeight!
  const architrave = buildChamferedSlabGeo(3.68, 0.24, 0.88, 0.07, darkGraniteBase, darkGraniteRim, {
    metallicSpec: 0.20,
  });
  transformGeo(architrave, 0, 3.09, 0);
  staticParts.push(architrave);

  const frieze = buildChamferedSlabGeo(3.52, 0.18, 0.80, 0.06, ironBase, ironRim, {
    metallicSpec: 0.38,
  });
  transformGeo(frieze, 0, 3.31, 0);
  staticParts.push(frieze);

  // Bronze stud bosses across front & back of the iron battle frieze
  for (let zDir = -1; zDir <= 1; zDir += 2) {
    for (let sx = -1.38; sx <= 1.39; sx += 0.46) {
      if (Math.abs(sx) < 0.35) continue; // clear for central crucible shield!
      const boss = buildFacetedDiamondGeo(0.048, 0.042, 0.015, 0.048, 6, bronzeBase, bronzeRim, {
        metallicSpec: 0.46,
        decodeSrgb: false,
      });
      transformGeo(boss, sx, 3.40, zDir * 0.405, zDir * Math.PI * 0.5, 0, 0);
      reBakeAfterTransform(boss, bronzeBase, bronzeRim, { metallicSpec: 0.46 });
      staticParts.push(boss);
    }
  }

  // Bold overhanging beveled granite cornice (y = 3.47..3.68m)
  const cornice = buildChamferedSlabGeo(3.96, 0.21, 1.02, 0.08, graniteBase, graniteRim, {
    metallicSpec: 0.20,
    topTaperX: 1.03,
    topTaperZ: 1.04,
  });
  transformGeo(cornice, 0, 3.47, 0);
  staticParts.push(cornice);

  // Twin corner iron fortress merlons crowning the outer entablature shoulders (y = 3.66..3.98m)
  for (let side = -1; side <= 1; side += 2) {
    const merlon = buildChamferedSlabGeo(0.46, 0.30, 0.58, 0.06, ironBase, ironRim, {
      metallicSpec: 0.40,
      topTaperX: 0.76,
      topTaperZ: 0.78,
    });
    transformGeo(merlon, side * 1.66, 3.66, 0);
    staticParts.push(merlon);
  }

  // 4. Sculpted Bronze Crucible Shield & Twin Sweeping Iron Horns Crest (y = 3.24..4.20m)
  const shieldBack = buildChamferedSlabGeo(0.68, 0.58, 0.46, 0.08, ironBase, ironRim, {
    metallicSpec: 0.40,
    topTaperX: 0.86,
  });
  transformGeo(shieldBack, 0, 3.44, 0);
  staticParts.push(shieldBack);

  for (let zDir = -1; zDir <= 1; zDir += 2) {
    const shieldRings: LoftRing[] = [
      { y: 3.16, rx: 0.05, rz: 0.05 },
      { y: 3.38, rx: 0.26, rz: 0.075, frontCrest: 0.03, backCrest: 0.03 },
      { y: 3.74, rx: 0.34, rz: 0.085, frontCrest: 0.035, backCrest: 0.035 },
      { y: 3.96, rx: 0.30, rz: 0.075 },
      { y: 4.02, rx: 0.16, rz: 0.045 },
    ];
    const shield = buildSculptedLoft(shieldRings, 8, bronzeBase, bronzeRim, {
      metallicSpec: 0.48,
    });
    transformGeo(shield, 0, 0, zDir * 0.48);
    staticParts.push(shield);

    // Proud glowing crimson-gold crucible diamond emblem embossed cleanly on shield face
    const emblem = buildFacetedDiamondGeo(0.14, 0.22, 0.18, 0.04, 6, emblemLinearBase, emblemLinearRim, {
      decodeSrgb: false,
      metallicSpec: 0.14,
      rimStrength: 0.20,
    });
    transformGeo(emblem, 0, 3.62, zDir * 0.575);
    emblemParts.push(emblem);
  }

  // Twin sweeping forged-iron gladiatorial horns rising proudly to y = 4.20m!
  for (let side = -1; side <= 1; side += 2) {
    const hornPts: [number, number, number][] = [
      [side * 0.28, 3.68, 0],
      [side * 0.60, 3.76, 0.04],
      [side * 0.84, 3.94, 0.02],
      [side * 0.88, 4.10, 0],
      [side * 0.74, 4.20, 0],
    ];
    const horn = buildCurvedTubeGeo(
      hornPts,
      [0.088, 0.074, 0.056, 0.036, 0.014],
      6,
      ironBase,
      ironRim,
      { metallicSpec: 0.44, rimStrength: 0.48 },
    );
    staticParts.push(horn);
  }

  // 5. Flanking Grounded Crossed Sculpted Halberd Standards (x = +-2.06, z = +0.52, minY = 0.000)
  // Generously clear of battered piers (pier max outer X = 1.83m, front Z = 0.47m) -> ZERO clipping!
  const baseHalberd = buildCrucibleHalberdGeo(
    ironBase,
    ironRim,
    steelBase,
    steelRim,
    bronzeBase,
    bronzeRim,
    leatherBase,
    leatherRim,
  );

  for (let side = -1; side <= 1; side += 2) {
    const sx = side * 2.08;
    const sz = 0.56;

    // Grounded dark-iron hexagonal standard plinth seated flush at y = 0.000
    // Wide enough to cradle both crossed halberd hafts solidly without overhang
    const plinthRings: LoftRing[] = [
      { y: 0.0, rx: 0.30, rz: 0.28 },
      { y: 0.14, rx: 0.28, rz: 0.26 },
      { y: 0.24, rx: 0.25, rz: 0.23 },
      { y: 0.34, rx: 0.22, rz: 0.20 },
    ];
    const stdPlinth = buildSculptedLoft(plinthRings, 6, ironBase, ironRim, { metallicSpec: 0.40 });
    transformGeo(stdPlinth, sx, 0, sz);
    staticParts.push(stdPlinth);

    // Bronze socket collar atop standard plinth
    const sockCollar = buildFacetedRingGeo(0.215, 0.024, 6, 12, bronzeBase, bronzeRim, {
      metallicSpec: 0.46,
    });
    transformGeo(sockCollar, sx, 0.33, sz);
    staticParts.push(sockCollar);

    // Crossed pair of sculpted battle halberds (+-11.8 deg opposite shafts in XY plane -> crisp X at (sx, 1.32, sz)!)
    // Step 1: flip h = -1 by PI around Y so its crescent axe blade faces -X (outward left).
    // Step 2: apply opposite Z tilt (-h * 0.206 rad) AFTER flip so h = +1 leans +X and h = -1 leans -X!
    for (let h = -1; h <= 1; h += 2) {
      const halberdCopy = baseHalberd.clone();
      if (h < 0) {
        transformGeo(halberdCopy, 0, 0, 0, 0, Math.PI, 0);
      }
      transformGeo(halberdCopy, sx, 1.32, sz + h * 0.036, 0, 0, -h * 0.206);
      staticParts.push(halberdCopy);
    }

    // Bronze lashing shield-boss binding the crossing point at y = 1.32m
    const crossBoss = buildFacetedDiamondGeo(0.088, 0.088, 0.088, 0.068, 6, bronzeBase, bronzeRim, {
      metallicSpec: 0.46,
    });
    transformGeo(crossBoss, sx, 1.32, sz);
    staticParts.push(crossBoss);
  }
  baseHalberd.dispose();

  // Animated crimson-gold battle tassel geometry hanging from y = 0 down to y = -0.58m
  const tasselParts: THREE.BufferGeometry[] = [];
  const tasselCord = buildSculptedLoft(
    [
      { y: 0.0, rx: 0.038, rz: 0.038 },
      { y: -0.07, rx: 0.048, rz: 0.048 },
      { y: -0.12, rx: 0.034, rz: 0.034 },
    ],
    6,
    bronzeBase,
    bronzeRim,
    { metallicSpec: 0.46 },
  );
  tasselParts.push(tasselCord);

  const tasselBanner = buildSculptedLoft(
    [
      { y: -0.11, rx: 0.052, rz: 0.022 },
      { y: -0.28, rx: 0.082, rz: 0.026, frontCrest: 0.012 },
      { y: -0.48, rx: 0.066, rz: 0.020 },
      { y: -0.60, rx: 0.014, rz: 0.010 },
    ],
    6,
    crimsonClothBase,
    crimsonClothRim,
    { metallicSpec: 0.12 },
  );
  tasselParts.push(tasselBanner);
  const tasselGeo = mergeSculptedGeos(tasselParts);

  // 6. Crackling Crimson-Gold Battle-Seal Curtain (chamfered triumphal doorway contour!)
  const veilGeo = buildPortalVeilGeo(
    0,
    1.66,
    (theta) => {
      // Smoothly map angle onto chamfered rectangle: x in [-1.11, 1.11], y in [0.24, 3.10]
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      const absC = Math.abs(c);
      const absS = Math.abs(s);
      const scale = 1 / Math.max(absC, absS, 0.001);
      let nx = c * scale; // [-1, 1]
      let ny = s * scale; // [-1, 1]
      // Chamfer upper corners cleanly to tuck behind the diagonal iron brackets
      if (ny > 0.72 && Math.abs(nx) > 0.72) {
        const excess = Math.abs(nx) + ny - 1.66;
        if (excess > 0) {
          nx -= Math.sign(nx) * excess * 0.52;
          ny -= excess * 0.52;
        }
      }
      const x = nx * 1.11;
      const y = lerp(0.24, 3.10, ny * 0.5 + 0.5);
      return [x, y];
    },
    9,
    40,
  );

  const staticGeo = clampGeoMinY(mergeSculptedGeos(staticParts), 0);
  const emblemGeo = mergeSculptedGeos(emblemParts);

  return { staticGeo, emblemGeo, veilGeo, tasselGeo };
}

// ----------------------------------------------------------------------------
// 4D. Nightlord Void Rift (`nightlord_void_rift`, height ~4.60m, minY = 0.000)
// ----------------------------------------------------------------------------

function buildSunderedObeliskHalfGeo(
  side: -1 | 1,
  obsidianBase: RGB,
  obsidianRim: RGB,
  slateBase: RGB,
  slateRim: RGB,
  goldBase: RGB,
  goldRim: RGB,
  crackLinearBase: RGB,
  crackLinearRim: RGB,
): { obelisk: THREE.BufferGeometry; cracks: THREE.BufferGeometry } {
  // Build vertical split obelisk half in local space (y = 0..4.48m), then cant outward ~11 deg around Z!
  const parts: THREE.BufferGeometry[] = [];
  const crackParts: THREE.BufferGeometry[] = [];

  // Stepped jagged obelisk shaft: outer face smooth monumental taper, inner face fractured cleavage!
  const nRings = 9;
  const sides = 8;
  const pos: number[] = [];
  const idx: number[] = [];

  const yLevels = [0.0, 0.45, 1.05, 1.70, 2.35, 3.00, 3.60, 4.08, 4.46];
  const outerXs = [0.54, 0.50, 0.46, 0.42, 0.37, 0.32, 0.25, 0.14, 0.02];
  // Jagged fractured cleavage edge facing the central rift (toward -side)
  const innerXs = [-0.26, -0.18, -0.28, -0.15, -0.25, -0.12, -0.22, -0.08, -0.02];
  const halfDs = [0.44, 0.42, 0.39, 0.36, 0.33, 0.29, 0.24, 0.15, 0.03];

  for (let r = 0; r < nRings; r++) {
    const y = yLevels[r];
    const xOut = side * outerXs[r];
    const xIn = side * innerXs[r];
    const xMin = Math.min(xOut, xIn);
    const xMax = Math.max(xOut, xIn);
    const hd = halfDs[r];
    const bx = Math.min(0.08, (xMax - xMin) * 0.24);
    const bz = Math.min(0.08, hd * 0.28);

    const ringPts: readonly [number, number][] = [
      [xMin + bx, hd],
      [xMax - bx, hd],
      [xMax, hd - bz],
      [xMax, -(hd - bz)],
      [xMax - bx, -hd],
      [xMin + bx, -hd],
      [xMin, -(hd - bz)],
      [xMin, hd - bz],
    ];
    for (let s = 0; s < sides; s++) {
      pos.push(ringPts[s][0], y, ringPts[s][1]);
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
  const botC = pos.length / 3;
  pos.push(0, yLevels[0], 0);
  for (let s = 0; s < sides; s++) {
    idx.push(botC, (s + 1) % sides, s);
  }
  const topC = pos.length / 3;
  const lastRow = (nRings - 1) * sides;
  pos.push(0, yLevels[nRings - 1], 0);
  for (let s = 0; s < sides; s++) {
    idx.push(topC, lastRow + s, lastRow + ((s + 1) % sides));
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const shaft = ensureNonIndexedValid(indexed);

  // Cant outward by ~8.9 degrees (-side * 0.155 rad around Z); transform & re-bake EACH material
  // palette SEPARATELY before merging so eclipse-gold bands & slate shards retain their distinct colors!
  const cantAngle = -side * 0.155;
  const tx = side * 1.32;
  const ty = 0.22;

  transformGeo(shaft, tx, ty, 0, 0, 0, cantAngle);
  reBakeAfterTransform(shaft, obsidianBase, obsidianRim, {
    metallicSpec: 0.36,
    rimStrength: 0.56,
  });
  parts.push(shaft);

  // Antique eclipse-gold inlaid banding collars around mid-obelisk (proud by +0.05m on outer/front/back)
  for (const gy of [1.34, 2.64]) {
    const frac = gy / 4.46;
    const wBand = lerp(0.84, 0.38, frac) + 0.055;
    const dBand = lerp(0.92, 0.40, frac) + 0.055;
    const goldBand = buildChamferedSlabGeo(wBand, 0.11, dBand, 0.035, goldBase, goldRim, {
      metallicSpec: 0.48,
      decodeSrgb: false,
    });
    transformGeo(goldBand, side * lerp(0.12, 0.06, frac), gy, 0);
    transformGeo(goldBand, tx, ty, 0, 0, 0, cantAngle);
    reBakeAfterTransform(goldBand, goldBase, goldRim, {
      metallicSpec: 0.50,
      rimStrength: 0.52,
    });
    parts.push(goldBand);
  }

  // Sharp protruding fractured amethyst-slate shards jutting along the broken outer peak & flank
  const peakShard = buildFacetedDiamondGeo(0.14, 0.42, 0.16, 0.14, 6, slateBase, slateRim, {
    metallicSpec: 0.36,
    decodeSrgb: false,
  });
  transformGeo(peakShard, side * 0.24, 3.72, 0.05, 0.08, 0, -side * 0.18);
  transformGeo(peakShard, tx, ty, 0, 0, 0, cantAngle);
  reBakeAfterTransform(peakShard, slateBase, slateRim, {
    metallicSpec: 0.38,
    rimStrength: 0.54,
  });
  parts.push(peakShard);

  const flankShard = buildFacetedDiamondGeo(0.13, 0.34, 0.16, 0.13, 6, slateBase, slateRim, {
    metallicSpec: 0.36,
    decodeSrgb: false,
  });
  transformGeo(flankShard, side * 0.40, 2.02, -0.04, -0.06, 0, -side * 0.28);
  transformGeo(flankShard, tx, ty, 0, 0, 0, cantAngle);
  reBakeAfterTransform(flankShard, slateBase, slateRim, {
    metallicSpec: 0.38,
    rimStrength: 0.54,
  });
  parts.push(flankShard);

  // Proud luminous royal-violet void crack seams along the inner fractured cleavage face!
  // Positioned cleanly proud (-side * 0.028m) of the inner fractured surface so ZERO clipping occurs!
  const mainCrackPts: [number, number, number][] = [];
  const mainCrackRads: number[] = [];
  for (let r = 0; r < nRings - 1; r++) {
    const cx = side * (innerXs[r] - 0.028);
    const cz = (r % 2 === 0 ? 1 : -1) * 0.08;
    mainCrackPts.push([cx, yLevels[r] + 0.06, cz]);
    mainCrackRads.push(r === 0 || r === nRings - 2 ? 0.016 : 0.030);
  }
  crackParts.push(
    buildCurvedTubeGeo(mainCrackPts, mainCrackRads, 5, crackLinearBase, crackLinearRim, {
      decodeSrgb: false,
      aoStrength: 0.05,
      metallicSpec: 0.10,
    }),
  );

  // Secondary branching crack veins on front & back faces near the fractured cleavage edge
  for (let face = -1; face <= 1; face += 2) {
    const branchPts: [number, number, number][] = [
      [side * (innerXs[2] - 0.01), 1.08, face * (halfDs[2] + 0.022)],
      [side * (innerXs[3] + 0.12), 1.54, face * (halfDs[3] + 0.022)],
      [side * (innerXs[4] + 0.04), 2.18, face * (halfDs[4] + 0.022)],
      [side * (innerXs[5] + 0.14), 2.86, face * (halfDs[5] + 0.022)],
      [side * (innerXs[6] + 0.02), 3.44, face * (halfDs[6] + 0.022)],
    ];
    crackParts.push(
      buildCurvedTubeGeo(branchPts, [0.014, 0.024, 0.022, 0.020, 0.012], 5, crackLinearBase, crackLinearRim, {
        decodeSrgb: false,
        aoStrength: 0.05,
        metallicSpec: 0.10,
      }),
    );
  }

  const obeliskMerged = mergeSculptedGeos(parts);

  const cracksMerged = mergeSculptedGeos(crackParts);
  transformGeo(cracksMerged, tx, ty, 0, 0, 0, cantAngle);

  return { obelisk: obeliskMerged, cracks: cracksMerged };
}

function buildNightlordVoidRiftGeos(): {
  staticGeo: THREE.BufferGeometry;
  cracksGeo: THREE.BufferGeometry;
  veilGeo: THREE.BufferGeometry;
  fragments: [
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
  ];
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const crackParts: THREE.BufferGeometry[] = [];

  const obsidianBase: RGB = [0.16, 0.14, 0.25];
  const obsidianRim: RGB = [0.54, 0.40, 0.78];
  const floorSlateBase: RGB = [0.20, 0.17, 0.31];
  const slateBase: RGB = [0.25, 0.21, 0.38];
  const slateRim: RGB = [0.64, 0.50, 0.88];
  const goldBase: RGB = [0.74, 0.54, 0.20];
  const goldRim: RGB = [0.98, 0.82, 0.42];
  const pedBronzeBase: RGB = [0.52, 0.37, 0.16];
  const pedBronzeRim: RGB = [0.84, 0.66, 0.32];
  const crackLinearBase: RGB = [0.92, 0.84, 1.0];
  const crackLinearRim: RGB = [1.0, 0.96, 1.0];

  // 1. Grounded Fractured Hexagonal Midnight-Obsidian Threshold Slabs (minY = 0.000)
  // 6 radiating cracked obsidian dais slabs separated by clean void fracture seams
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + Math.PI / 6;
    const isFlank = i === 1 || i === 4;
    const slabW = isFlank ? 1.44 : 1.18;
    const slabD = isFlank ? 1.18 : 1.04;
    const slabH = 0.18 + (i % 2) * 0.03;
    const rad = isFlank ? 1.38 : 1.12;
    const slab = buildChamferedSlabGeo(slabW, slabH, slabD, 0.12, obsidianBase, obsidianRim, {
      metallicSpec: 0.34,
      topTaperX: 0.92,
      topTaperZ: 0.92,
      decodeSrgb: false,
    });
    transformGeo(slab, Math.cos(ang) * rad, 0, Math.sin(ang) * rad * 0.82, 0, -ang, 0);
    reBakeAfterTransform(slab, i % 2 === 0 ? obsidianBase : floorSlateBase, i % 2 === 0 ? obsidianRim : slateRim, {
      metallicSpec: 0.34,
      rimStrength: 0.50,
    });
    staticParts.push(slab);
  }

  // Central dark obsidian sunken threshold bed seated at y = 0.000..0.11m
  const centerBed = buildChamferedSlabGeo(2.34, 0.11, 1.16, 0.14, obsidianBase, obsidianRim, {
    metallicSpec: 0.30,
  });
  staticParts.push(centerBed);

  // Recessed glowing royal-violet void-seam fissure tearing across the doorstep floor (y = 0.122m)
  const floorFissurePts: [number, number, number][] = [
    [-1.14, 0.122, 0.04],
    [-0.72, 0.126, -0.05],
    [-0.28, 0.130, 0.04],
    [0.18, 0.130, -0.04],
    [0.68, 0.126, 0.05],
    [1.14, 0.122, -0.03],
  ];
  crackParts.push(
    buildCurvedTubeGeo(
      floorFissurePts,
      [0.018, 0.034, 0.044, 0.044, 0.034, 0.018],
      6,
      crackLinearBase,
      crackLinearRim,
      { decodeSrgb: false, aoStrength: 0.05, metallicSpec: 0.08 },
    ),
  );

  // Grounded cracked slate footing pedestals anchoring the twin canted obelisks cleanly at y = 0.000
  for (let side = -1; side <= 1; side += 2) {
    const footPed = buildChamferedSlabGeo(1.06, 0.34, 1.06, 0.12, slateBase, slateRim, {
      metallicSpec: 0.34,
      topTaperX: 0.88,
      topTaperZ: 0.88,
    });
    transformGeo(footPed, side * 1.32, 0, 0);
    staticParts.push(footPed);

    // Thickened antique-bronze chamfered pedestal armor trim rimming each obelisk base
    const pedBronze = buildChamferedCollarBandGeo(0.47, 0.47, 0.052, 0.082, 0.10, pedBronzeBase, pedBronzeRim, {
      metallicSpec: 0.48,
    });
    transformGeo(pedBronze, side * 1.32, 0.24, 0);
    staticParts.push(pedBronze);
  }

  // 2. Twin Cracked Obsidian Obelisk Halves Leaning Outward (~9 deg, y = 0.22..4.63m)
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side: -1 | 1 = sideIdx === 0 ? -1 : 1;
    const { obelisk, cracks } = buildSunderedObeliskHalfGeo(
      side,
      obsidianBase,
      obsidianRim,
      slateBase,
      slateRim,
      goldBase,
      goldRim,
      crackLinearBase,
      crackLinearRim,
    );
    staticParts.push(obelisk);
    crackParts.push(cracks);
  }

  // 3. 4 Distinct Sculpted Amethyst-Slate Sundered-Stone Shard Geometries (instanced x8 around orbiting ring)
  // Built as angular fractured stone monolith shards with flush inlaid bronze/gold crack facets (ZERO floating hoops!)
  const fragments: THREE.BufferGeometry[] = [];
  const fragSpecs: readonly [number, number, number, number][] = [
    [0.18, 0.25, 0.15, 1.7],
    [0.16, 0.28, 0.14, 3.1],
    [0.20, 0.20, 0.16, 4.9],
    [0.15, 0.24, 0.15, 6.3],
  ];
  for (let i = 0; i < fragSpecs.length; i++) {
    const [rx, ry, rz, sd] = fragSpecs[i];
    const chunkParts: THREE.BufferGeometry[] = [];
    const stone = buildFacetedRockGeo(rx, ry, rz, sd, slateBase, slateRim, false, 0.34);
    chunkParts.push(stone);

    // Secondary jagged obsidian cleavage shard fused into the stone chunk for sharp monolith silhouette
    const spur = buildFacetedDiamondGeo(rx * 0.56, ry * 0.92, ry * 0.58, rz * 0.54, 6, obsidianBase, obsidianRim, {
      metallicSpec: 0.38,
      decodeSrgb: false,
    });
    transformGeo(spur, (i % 2 === 0 ? 1 : -1) * rx * 0.26, ry * 0.14, 0.02, 0.22, sd * 0.5, (i % 2 === 0 ? -1 : 1) * 0.34);
    reBakeAfterTransform(spur, obsidianBase, obsidianRim, { metallicSpec: 0.38, rimStrength: 0.54 });
    chunkParts.push(spur);

    // Subtle flush inlaid bronze-gold fracture vein embedded along the stone seam (stays within rock envelope!)
    const inlayPts: [number, number, number][] = [
      [-rx * 0.42, -ry * 0.34, rz * 0.46],
      [0, ry * 0.04, rz * 0.62],
      [rx * 0.38, ry * 0.36, rz * 0.42],
    ];
    const inlay = buildCurvedTubeGeo(inlayPts, [0.010, 0.018, 0.010], 5, pedBronzeBase, goldRim, {
      metallicSpec: 0.50,
      rimStrength: 0.48,
    });
    chunkParts.push(inlay);

    fragments.push(mergeSculptedGeos(chunkParts));
  }

  // 4. Deep Pitch-Ink + Royal Violet-Gold Spatial Rift Veil
  // Flared wider upward to bridge cleanly between the outward-canted obelisk inner cleavage faces!
  const veilGeo = buildPortalVeilGeo(
    0,
    1.94,
    (theta) => {
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      const y = clamp(1.94 + s * 1.82, 0.16, 3.76);
      // Match canted obelisk inner cleavage edge: ~1.06m at y=0.22 flaring up to ~1.58m at y=3.05,
      // then curving smoothly into a dramatic upper dimensional crown above y=3.05
      const heightT = clamp((y - 0.16) / 3.60, 0, 1);
      const cantFlare = lerp(1.06, 1.56, smoothstep(0.0, 0.78, heightT));
      const crownTaper = 1.0 - 0.46 * Math.pow(smoothstep(0.72, 1.0, heightT), 1.35);
      const basePinch = 1.0 - 0.12 * Math.pow(Math.max(0, -s), 2.2);
      const halfW = cantFlare * crownTaper * basePinch;
      // Slightly square out the flanks so the veil reaches snugly into the jagged obelisk inner seams
      const flankPower = Math.sign(c) * Math.pow(Math.abs(c), 0.76);
      return [flankPower * halfW, y];
    },
    10,
    48,
  );

  const staticGeo = clampGeoMinY(mergeSculptedGeos(staticParts), 0);
  const cracksGeo = mergeSculptedGeos(crackParts);

  return {
    staticGeo,
    cracksGeo,
    veilGeo,
    fragments: fragments as [
      THREE.BufferGeometry,
      THREE.BufferGeometry,
      THREE.BufferGeometry,
      THREE.BufferGeometry,
    ],
  };
}

function buildAllSharedPortalGeos(): SharedPortalGeos {
  const hollow = buildHollowCalderaGeos();
  const skyrift = buildSkyriftCitadelGeos();
  const crucible = buildCrucibleTrialGeos();
  const nightlord = buildNightlordVoidRiftGeos();

  return {
    hollowStatic: hollow.staticGeo,
    hollowMagmaVeins: hollow.magmaVeinsGeo,
    hollowVeil: hollow.veilGeo,
    hollowFlamePetals: hollow.flamePetals,

    skyriftStatic: skyrift.staticGeo,
    skyriftRunes: skyrift.runesGeo,
    skyriftVeil: skyrift.veilGeo,
    skyriftAstrolabeA: skyrift.astrolabeA,
    skyriftAstrolabeB: skyrift.astrolabeB,
    skyriftStarGem: skyrift.starGem,
    skyriftKeystone: skyrift.keystoneGeo,

    crucibleStatic: crucible.staticGeo,
    crucibleEmblem: crucible.emblemGeo,
    crucibleVeil: crucible.veilGeo,
    crucibleTassel: crucible.tasselGeo,

    nightlordStatic: nightlord.staticGeo,
    nightlordCracks: nightlord.cracksGeo,
    nightlordVeil: nightlord.veilGeo,
    nightlordFragments: nightlord.fragments,
  };
}

// ============================================================================
// 5. Pooled Slot Structures & Precomputed Placement Tables (Zero Per-Frame Alloc)
// ============================================================================

// 6 levitating perimeter keystone anchor positions outside the Skyrift pointed arch curve
const SKYRIFT_KEYSTONE_ANCHORS: readonly (readonly [number, number, number, number])[] = [
  [-1.94, 2.34, 0.0, 0.24],
  [-1.74, 3.08, 0.0, 0.54],
  [-1.04, 3.82, 0.0, 0.86],
  [1.04, 3.82, 0.0, -0.86],
  [1.74, 3.08, 0.0, -0.54],
  [1.94, 2.34, 0.0, -0.24],
];

// Brazier flame local offsets around left/right fire bowls (x = +-1.50, y = 3.60)
const BRAZIER_PETAL_OFFSETS: readonly (readonly [number, number, number])[] = [
  [0.0, 0.0, 0.0],
  [-0.08, -0.01, 0.05],
  [0.08, -0.01, -0.05],
];

interface GatewaySlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  activation: number;

  root: THREE.Group;
  kindRoots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  // Kind 0: Hollow Caldera Gate
  hollowMagmaMat: THREE.MeshBasicMaterial;
  hollowVeilMat: THREE.ShaderMaterial;
  hollowFlamesL: [THREE.Mesh, THREE.Mesh, THREE.Mesh];
  hollowFlamesR: [THREE.Mesh, THREE.Mesh, THREE.Mesh];
  hollowFlameMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];

  // Kind 1: Skyrift Citadel Gate
  skyriftRuneMat: THREE.MeshBasicMaterial;
  skyriftStarGemMat: THREE.MeshBasicMaterial;
  skyriftVeilMat: THREE.ShaderMaterial;
  crestPivotA: THREE.Group;
  crestPivotB: THREE.Group;
  starGemPivot: THREE.Group;
  crestAngleA: number;
  crestAngleB: number;
  keystones: THREE.Mesh[];

  // Kind 2: Crucible Trial Gate
  crucibleEmblemMat: THREE.MeshBasicMaterial;
  crucibleVeilMat: THREE.ShaderMaterial;
  tasselPivotL: THREE.Group;
  tasselPivotR: THREE.Group;

  // Kind 3: Nightlord Void Rift
  nightlordCracksMat: THREE.MeshBasicMaterial;
  nightlordVeilMat: THREE.ShaderMaterial;
  fragmentRingPivot: THREE.Group;
  fragmentOrbitAngle: number;
  fragments: THREE.Mesh[];
}

// ============================================================================
// 6. PortalGatewaysView Class
// ============================================================================

export class PortalGatewaysView {
  readonly group: THREE.Group;
  private readonly maxGateways: number;
  private readonly sharedGeos: SharedPortalGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: GatewaySlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | PortalGatewaysViewOptions,
    opts?: PortalGatewaysViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: PortalGatewaysViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as PortalGatewaysViewOptions;
    }

    const rawMax = resolvedOpts?.maxGateways;
    this.maxGateways =
      typeof rawMax === 'number' && Number.isFinite(rawMax) ? clamp(Math.floor(rawMax), 0, 64) : 12;

    this.group = new THREE.Group();
    this.group.name = 'PortalGatewaysView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedPortalGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxGateways);
    for (let i = 0; i < this.maxGateways; i++) {
      const slot = this.createSlot(i);
      this.slots.push(slot);
      this.group.add(slot.root);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private registerSharedGeometries(): void {
    const g = this.sharedGeos;
    this.trackGeo(g.hollowStatic);
    this.trackGeo(g.hollowMagmaVeins);
    this.trackGeo(g.hollowVeil);
    this.trackGeo(g.hollowFlamePetals[0]);
    this.trackGeo(g.hollowFlamePetals[1]);
    this.trackGeo(g.hollowFlamePetals[2]);

    this.trackGeo(g.skyriftStatic);
    this.trackGeo(g.skyriftRunes);
    this.trackGeo(g.skyriftVeil);
    this.trackGeo(g.skyriftAstrolabeA);
    this.trackGeo(g.skyriftAstrolabeB);
    this.trackGeo(g.skyriftStarGem);
    this.trackGeo(g.skyriftKeystone);

    this.trackGeo(g.crucibleStatic);
    this.trackGeo(g.crucibleEmblem);
    this.trackGeo(g.crucibleVeil);
    this.trackGeo(g.crucibleTassel);

    this.trackGeo(g.nightlordStatic);
    this.trackGeo(g.nightlordCracks);
    this.trackGeo(g.nightlordVeil);
    this.trackGeo(g.nightlordFragments[0]);
    this.trackGeo(g.nightlordFragments[1]);
    this.trackGeo(g.nightlordFragments[2]);
    this.trackGeo(g.nightlordFragments[3]);
  }

  private createSlot(index: number): GatewaySlot {
    const g = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `portalGatewaySlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Hollow Caldera Gate
    // ------------------------------------------------------------------------
    const hollowRoot = new THREE.Group();
    hollowRoot.name = 'hollow_caldera_gate';
    hollowRoot.visible = false;

    const hollowStaticMesh = new THREE.Mesh(g.hollowStatic, this.sharedStaticMat);
    hollowStaticMesh.name = 'hollowStatic';
    hollowStaticMesh.frustumCulled = false;
    hollowRoot.add(hollowStaticMesh);

    const hollowMagmaMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.74, 0.84, 0.18),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const hollowMagmaMesh = new THREE.Mesh(g.hollowMagmaVeins, hollowMagmaMat);
    hollowMagmaMesh.name = 'hollowMagmaVeins';
    hollowMagmaMesh.frustumCulled = false;
    hollowRoot.add(hollowMagmaMesh);

    const hollowVeilMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: PORTAL_VEIL_VERT,
        fragmentShader: HOLLOW_VEIL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uActivation: { value: 1.0 },
          uCenter: { value: new THREE.Vector2(0, 1.76) },
          uHalfSize: { value: new THREE.Vector2(1.10, 1.48) },
          uCoreColor: { value: new THREE.Color(0.28, 0.03, 0.05) },
          uEmberColor: { value: new THREE.Color(1.62, 0.42, 0.09) },
          uRimColor: { value: new THREE.Color(1.78, 1.12, 0.28) },
        },
      }),
    );
    const hollowVeilMesh = new THREE.Mesh(g.hollowVeil, hollowVeilMat);
    hollowVeilMesh.name = 'hollowVeil';
    hollowVeilMesh.renderOrder = 2;
    hollowVeilMesh.frustumCulled = false;
    hollowRoot.add(hollowVeilMesh);

    const hollowFlameMats: THREE.MeshBasicMaterial[] = [];
    const hollowFlamesL: THREE.Mesh[] = [];
    const hollowFlamesR: THREE.Mesh[] = [];
    for (let f = 0; f < BRAZIER_PETALS; f++) {
      const fMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          color:
            f === 0
              ? new THREE.Color(1.78, 1.18, 0.30)
              : new THREE.Color(1.72, 0.72, 0.16),
          toneMapped: false,
          blending: THREE.NormalBlending,
        }),
      );
      hollowFlameMats.push(fMat);

      const [ox, oy, oz] = BRAZIER_PETAL_OFFSETS[f];
      const fL = new THREE.Mesh(g.hollowFlamePetals[f], fMat);
      fL.name = `brazierFlameL_${f}`;
      fL.position.set(-1.5 + ox, 3.60 + oy, oz);
      fL.frustumCulled = false;
      hollowRoot.add(fL);
      hollowFlamesL.push(fL);

      const fR = new THREE.Mesh(g.hollowFlamePetals[f], fMat);
      fR.name = `brazierFlameR_${f}`;
      fR.position.set(1.5 - ox, 3.60 + oy, -oz);
      fR.frustumCulled = false;
      hollowRoot.add(fR);
      hollowFlamesR.push(fR);
    }

    root.add(hollowRoot);

    // ------------------------------------------------------------------------
    // Kind 1: Skyrift Citadel Gate
    // ------------------------------------------------------------------------
    const skyriftRoot = new THREE.Group();
    skyriftRoot.name = 'skyrift_citadel_gate';
    skyriftRoot.visible = false;

    const skyriftStaticMesh = new THREE.Mesh(g.skyriftStatic, this.sharedStaticMat);
    skyriftStaticMesh.name = 'skyriftStatic';
    skyriftStaticMesh.frustumCulled = false;
    skyriftRoot.add(skyriftStaticMesh);

    const skyriftRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.42, 1.38, 1.76),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const skyriftRuneMesh = new THREE.Mesh(g.skyriftRunes, skyriftRuneMat);
    skyriftRuneMesh.name = 'skyriftRunes';
    skyriftRuneMesh.frustumCulled = false;
    skyriftRoot.add(skyriftRuneMesh);

    const skyriftVeilMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: PORTAL_VEIL_VERT,
        fragmentShader: SKYRIFT_VEIL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uActivation: { value: 1.0 },
          uCenter: { value: new THREE.Vector2(0, 1.68) },
          uHalfSize: { value: new THREE.Vector2(1.06, 1.50) },
          uSapphireColor: { value: new THREE.Color(0.05, 0.14, 0.42) },
          uAzureColor: { value: new THREE.Color(0.32, 1.28, 1.78) },
          uGoldColor: { value: new THREE.Color(1.76, 1.42, 0.56) },
        },
      }),
    );
    const skyriftVeilMesh = new THREE.Mesh(g.skyriftVeil, skyriftVeilMat);
    skyriftVeilMesh.name = 'skyriftVeil';
    skyriftVeilMesh.renderOrder = 2;
    skyriftVeilMesh.frustumCulled = false;
    skyriftRoot.add(skyriftVeilMesh);

    // Interlocking rotating astrolabe ring-crests centered at y = 4.14m (clean daylight above arch apex!)
    const crestPivotA = new THREE.Group();
    crestPivotA.name = 'crestPivotA';
    crestPivotA.position.set(0, 4.14, 0);
    const astroMeshA = new THREE.Mesh(g.skyriftAstrolabeA, this.sharedStaticMat);
    astroMeshA.name = 'astrolabeOuterRing';
    astroMeshA.frustumCulled = false;
    crestPivotA.add(astroMeshA);
    skyriftRoot.add(crestPivotA);

    const crestPivotB = new THREE.Group();
    crestPivotB.name = 'crestPivotB';
    crestPivotB.position.set(0, 4.14, 0);
    const astroMeshB = new THREE.Mesh(g.skyriftAstrolabeB, this.sharedStaticMat);
    astroMeshB.name = 'astrolabeInnerRing';
    astroMeshB.frustumCulled = false;
    crestPivotB.add(astroMeshB);
    skyriftRoot.add(crestPivotB);

    const skyriftStarGemMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.46, 1.48, 1.78),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const starGemPivot = new THREE.Group();
    starGemPivot.name = 'starGemPivot';
    starGemPivot.position.set(0, 4.14, 0);
    const starGemMesh = new THREE.Mesh(g.skyriftStarGem, skyriftStarGemMat);
    starGemMesh.name = 'starlightGem';
    starGemMesh.frustumCulled = false;
    starGemPivot.add(starGemMesh);
    skyriftRoot.add(starGemPivot);

    // 6 levitating perimeter marble-and-gold keystone shards
    const keystones: THREE.Mesh[] = [];
    for (let k = 0; k < SKYRIFT_KEYSTONE_COUNT; k++) {
      const [kx, ky, kz, kTilt] = SKYRIFT_KEYSTONE_ANCHORS[k];
      const ksMesh = new THREE.Mesh(g.skyriftKeystone, this.sharedStaticMat);
      ksMesh.name = `keystone_${k}`;
      ksMesh.position.set(kx, ky, kz);
      ksMesh.rotation.set(0, 0, kTilt);
      ksMesh.frustumCulled = false;
      skyriftRoot.add(ksMesh);
      keystones.push(ksMesh);
    }

    root.add(skyriftRoot);

    // ------------------------------------------------------------------------
    // Kind 2: Crucible Trial Gate
    // ------------------------------------------------------------------------
    const crucibleRoot = new THREE.Group();
    crucibleRoot.name = 'crucible_trial_gate';
    crucibleRoot.visible = false;

    const crucibleStaticMesh = new THREE.Mesh(g.crucibleStatic, this.sharedStaticMat);
    crucibleStaticMesh.name = 'crucibleStatic';
    crucibleStaticMesh.frustumCulled = false;
    crucibleRoot.add(crucibleStaticMesh);

    const crucibleEmblemMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.74, 0.56, 0.20),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const crucibleEmblemMesh = new THREE.Mesh(g.crucibleEmblem, crucibleEmblemMat);
    crucibleEmblemMesh.name = 'crucibleEmblem';
    crucibleEmblemMesh.frustumCulled = false;
    crucibleRoot.add(crucibleEmblemMesh);

    const crucibleVeilMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: PORTAL_VEIL_VERT,
        fragmentShader: CRUCIBLE_VEIL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uActivation: { value: 1.0 },
          uCenter: { value: new THREE.Vector2(0, 1.66) },
          uHalfSize: { value: new THREE.Vector2(1.11, 1.43) },
          uCurtainColor: { value: new THREE.Color(0.14, 0.03, 0.04) },
          uCrimsonColor: { value: new THREE.Color(1.66, 0.24, 0.16) },
          uGoldColor: { value: new THREE.Color(1.78, 1.24, 0.34) },
        },
      }),
    );
    const crucibleVeilMesh = new THREE.Mesh(g.crucibleVeil, crucibleVeilMat);
    crucibleVeilMesh.name = 'crucibleVeil';
    crucibleVeilMesh.renderOrder = 2;
    crucibleVeilMesh.frustumCulled = false;
    crucibleRoot.add(crucibleVeilMesh);

    // Crimson-gold battle tassels hanging cleanly from the left & right crossed halberd bosses
    const tasselPivotL = new THREE.Group();
    tasselPivotL.name = 'tasselPivotL';
    tasselPivotL.position.set(-2.08, 1.28, 0.62);
    const tasselMeshL = new THREE.Mesh(g.crucibleTassel, this.sharedStaticMat);
    tasselMeshL.name = 'battleTasselL';
    tasselMeshL.frustumCulled = false;
    tasselPivotL.add(tasselMeshL);
    crucibleRoot.add(tasselPivotL);

    const tasselPivotR = new THREE.Group();
    tasselPivotR.name = 'tasselPivotR';
    tasselPivotR.position.set(2.08, 1.28, 0.62);
    const tasselMeshR = new THREE.Mesh(g.crucibleTassel, this.sharedStaticMat);
    tasselMeshR.name = 'battleTasselR';
    tasselMeshR.frustumCulled = false;
    tasselPivotR.add(tasselMeshR);
    crucibleRoot.add(tasselPivotR);

    root.add(crucibleRoot);

    // ------------------------------------------------------------------------
    // Kind 3: Nightlord Void Rift
    // ------------------------------------------------------------------------
    const nightlordRoot = new THREE.Group();
    nightlordRoot.name = 'nightlord_void_rift';
    nightlordRoot.visible = false;

    const nightlordStaticMesh = new THREE.Mesh(g.nightlordStatic, this.sharedStaticMat);
    nightlordStaticMesh.name = 'nightlordStatic';
    nightlordStaticMesh.frustumCulled = false;
    nightlordRoot.add(nightlordStaticMesh);

    const nightlordCracksMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.06, 0.38, 1.74),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const nightlordCracksMesh = new THREE.Mesh(g.nightlordCracks, nightlordCracksMat);
    nightlordCracksMesh.name = 'nightlordCracks';
    nightlordCracksMesh.frustumCulled = false;
    nightlordRoot.add(nightlordCracksMesh);

    const nightlordVeilMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: PORTAL_VEIL_VERT,
        fragmentShader: VOID_RIFT_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uActivation: { value: 1.0 },
          uCenter: { value: new THREE.Vector2(0, 1.94) },
          uHalfSize: { value: new THREE.Vector2(1.48, 1.80) },
          uVoidInk: { value: new THREE.Color(0.015, 0.008, 0.042) },
          uLavenderColor: { value: new THREE.Color(0.92, 0.24, 1.66) },
          uSolarGold: { value: new THREE.Color(1.68, 1.14, 0.24) },
        },
      }),
    );
    const nightlordVeilMesh = new THREE.Mesh(g.nightlordVeil, nightlordVeilMat);
    nightlordVeilMesh.name = 'nightlordVeil';
    nightlordVeilMesh.renderOrder = 2;
    nightlordVeilMesh.frustumCulled = false;
    nightlordRoot.add(nightlordVeilMesh);

    // Orbiting tilted ring of 8 floating sundered-stone fragments (rx = 2.74m, rz = 1.68m -> clears canted obelisks cleanly!)
    const fragmentRingPivot = new THREE.Group();
    fragmentRingPivot.name = 'fragmentRingPivot';
    fragmentRingPivot.position.set(0, 2.34, 0);
    fragmentRingPivot.rotation.set(0.24, 0, -0.14);

    const fragments: THREE.Mesh[] = [];
    for (let f = 0; f < VOID_FRAGMENT_COUNT; f++) {
      const a = (f / VOID_FRAGMENT_COUNT) * TAU;
      const fMesh = new THREE.Mesh(g.nightlordFragments[f % 4], this.sharedStaticMat);
      fMesh.name = `fragment_${f}`;
      fMesh.position.set(Math.cos(a) * 2.74, Math.sin(a * 2.0) * 0.14, Math.sin(a) * 1.68);
      fMesh.frustumCulled = false;
      fragmentRingPivot.add(fMesh);
      fragments.push(fMesh);
    }
    nightlordRoot.add(fragmentRingPivot);

    root.add(nightlordRoot);

    return {
      active: false,
      id: '',
      kindIdx: -1,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      scale: 1,
      seed: 0,
      activation: 1,
      root,
      kindRoots: [hollowRoot, skyriftRoot, crucibleRoot, nightlordRoot],
      hollowMagmaMat,
      hollowVeilMat,
      hollowFlamesL: hollowFlamesL as [THREE.Mesh, THREE.Mesh, THREE.Mesh],
      hollowFlamesR: hollowFlamesR as [THREE.Mesh, THREE.Mesh, THREE.Mesh],
      hollowFlameMats: hollowFlameMats as [
        THREE.MeshBasicMaterial,
        THREE.MeshBasicMaterial,
        THREE.MeshBasicMaterial,
      ],
      skyriftRuneMat,
      skyriftStarGemMat,
      skyriftVeilMat,
      crestPivotA,
      crestPivotB,
      starGemPivot,
      crestAngleA: 0,
      crestAngleB: 0,
      keystones,
      crucibleEmblemMat,
      crucibleVeilMat,
      tasselPivotL,
      tasselPivotR,
      nightlordCracksMat,
      nightlordVeilMat,
      fragmentRingPivot,
      fragmentOrbitAngle: 0,
      fragments,
    };
  }

  private bindSlot(slot: GatewaySlot, entry: PortalGatewayEntry, kindIdx: number): void {
    const kind = PORTAL_GATEWAY_KINDS[kindIdx];
    const spec = PORTAL_GATEWAY_SPECS[kind];

    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : spec.defaultScale;
    const safeSeed =
      typeof entry.seed === 'number' && Number.isFinite(entry.seed)
        ? entry.seed
        : hashIdToUnitSeed(entry.id);
    const safeActivation =
      typeof entry.activation === 'number' && Number.isFinite(entry.activation)
        ? clamp(entry.activation, 0, 1)
        : 1.0;

    const changedKindOrId = !slot.active || slot.id !== entry.id || slot.kindIdx !== kindIdx;

    slot.active = true;
    slot.id = entry.id;
    slot.kindIdx = kindIdx;
    slot.x = safeX;
    slot.y = safeY;
    slot.z = safeZ;
    slot.yaw = safeYaw;
    slot.scale = safeScale;
    slot.seed = safeSeed;
    slot.activation = safeActivation;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = k === kindIdx;
    }

    if (changedKindOrId) {
      const phase = safeSeed * TAU;
      slot.crestAngleA = phase * 0.65;
      slot.crestAngleB = -phase * 0.9;
      slot.fragmentOrbitAngle = phase * 0.8;

      slot.hollowVeilMat.uniforms.uPhase.value = phase;
      slot.skyriftVeilMat.uniforms.uPhase.value = phase;
      slot.crucibleVeilMat.uniforms.uPhase.value = phase;
      slot.nightlordVeilMat.uniforms.uPhase.value = phase;
    }
  }

  private rebuildActiveIds(): void {
    this.activeIdsBuf.length = 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active) {
        this.activeIdsBuf.push(slot.id);
        count++;
      }
    }
    this._activeCount = count;
  }

  private findSlotById(id: string): number {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active && slot.id === id) return i;
    }
    return -1;
  }

  private findFreeSlot(): number {
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].active) return i;
    }
    return -1;
  }

  setGateway(entry: PortalGatewayEntry): void {
    if (this.disposed || !entry || typeof entry !== 'object') return;
    if (typeof entry.id !== 'string' || entry.id.length === 0) return;
    const kindIdx = resolveKindIndex(entry.kind);
    if (kindIdx < 0) return;

    let idx = this.findSlotById(entry.id);
    if (idx < 0) {
      idx = this.findFreeSlot();
      if (idx < 0) return;
    }

    const slot = this.slots[idx];
    this.bindSlot(slot, entry, kindIdx);
    this.rebuildActiveIds();
    this.animateSlot(slot, 0, this.lastTime);
  }

  removeGateway(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.root.visible = false;
    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = false;
    }
    this.rebuildActiveIds();
    return true;
  }

  syncGateways(entries: readonly PortalGatewayEntry[], dt: number, time: number): void {
    if (this.disposed) return;

    this.slotMatched.fill(0);

    if (entries && typeof entries.length === 'number') {
      // Pass 1: match & update already-active IDs in place (zero alloc)
      for (let e = 0; e < entries.length; e++) {
        const entry = entries[e];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.id !== 'string' || entry.id.length === 0) continue;
        const kindIdx = resolveKindIndex(entry.kind);
        if (kindIdx < 0) continue;

        const existingIdx = this.findSlotById(entry.id);
        if (existingIdx >= 0) {
          this.slotMatched[existingIdx] = 1;
          this.bindSlot(this.slots[existingIdx], entry, kindIdx);
        }
      }

      // Pass 2: release unmatched stale slots
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i].active && this.slotMatched[i] === 0) {
          const slot = this.slots[i];
          slot.active = false;
          slot.id = '';
          slot.kindIdx = -1;
          slot.root.visible = false;
          for (let k = 0; k < 4; k++) {
            slot.kindRoots[k].visible = false;
          }
        }
      }

      // Pass 3: allocate free slots for newly-added entries (deduplicating repeated IDs cleanly)
      for (let e = 0; e < entries.length; e++) {
        const entry = entries[e];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.id !== 'string' || entry.id.length === 0) continue;
        const kindIdx = resolveKindIndex(entry.kind);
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
        const slot = this.slots[i];
        slot.active = false;
        slot.id = '';
        slot.kindIdx = -1;
        slot.root.visible = false;
      }
    }

    this.rebuildActiveIds();
    this.update(dt, time);
  }

  update(dt: number, time: number): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const safeTime = Number.isFinite(time) ? time : this.lastTime + safeDt;
    this.lastTime = safeTime;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;
      this.animateSlot(slot, safeDt, safeTime);
    }
  }

  private animateSlot(slot: GatewaySlot, dt: number, time: number): void {
    const phase = slot.seed * TAU;
    const act = slot.activation;

    if (slot.kindIdx === 0) {
      this.animateHollowCaldera(slot, time, phase, act);
    } else if (slot.kindIdx === 1) {
      this.animateSkyriftCitadel(slot, dt, time, phase, act);
    } else if (slot.kindIdx === 2) {
      this.animateCrucibleTrial(slot, time, phase, act);
    } else if (slot.kindIdx === 3) {
      this.animateNightlordVoidRift(slot, dt, time, phase, act);
    }
  }

  private animateHollowCaldera(
    slot: GatewaySlot,
    time: number,
    phase: number,
    act: number,
  ): void {
    const intensity = 0.42 + 0.58 * act;
    slot.hollowVeilMat.uniforms.uTime.value = time;
    slot.hollowVeilMat.uniforms.uActivation.value = act;

    // Pulsing molten magma veins inlaid along horseshoe arch & doorstep (<= 1.76 HDR)
    const veinPulse = (0.86 + 0.14 * Math.sin(time * 3.1 + phase)) * intensity;
    setClampedRGB(SCRATCH_COLOR, 1.76 * veinPulse, 0.84 * veinPulse, 0.18 * veinPulse, 1.76);
    slot.hollowMagmaMat.color.copy(SCRATCH_COLOR);

    // 3-petal animated flickering magma flames in both crowned horned braziers (<= 1.78 HDR)
    for (let f = 0; f < BRAZIER_PETALS; f++) {
      const fOff = phase + f * 2.09;
      const flickL =
        0.86 + 0.10 * Math.sin(time * (8.6 + f * 1.8) + fOff) + 0.04 * Math.cos(time * 15.2 + fOff);
      const flickR =
        0.86 +
        0.10 * Math.sin(time * (8.9 + f * 1.7) + fOff + 1.4) +
        0.04 * Math.cos(time * 14.8 + fOff + 0.8);

      const mL = slot.hollowFlamesL[f];
      mL.rotation.set(
        Math.sin(time * (3.4 + f * 0.6) + fOff) * 0.14,
        time * (f % 2 === 0 ? 0.65 : -0.58) + fOff,
        Math.cos(time * (3.9 + f * 0.7) + fOff) * 0.13,
      );
      mL.scale.set(
        (0.86 + 0.18 * flickL) * (0.65 + 0.35 * act),
        (0.82 + 0.30 * flickL) * (0.65 + 0.35 * act),
        (0.86 + 0.18 * flickL) * (0.65 + 0.35 * act),
      );

      const mR = slot.hollowFlamesR[f];
      mR.rotation.set(
        Math.sin(time * (3.5 + f * 0.6) + fOff + 1.2) * 0.14,
        -time * (f % 2 === 0 ? 0.62 : -0.55) + fOff,
        Math.cos(time * (4.1 + f * 0.7) + fOff + 1.1) * 0.13,
      );
      mR.scale.set(
        (0.86 + 0.18 * flickR) * (0.65 + 0.35 * act),
        (0.82 + 0.30 * flickR) * (0.65 + 0.35 * act),
        (0.86 + 0.18 * flickR) * (0.65 + 0.35 * act),
      );

      const glow = 0.5 * (flickL + flickR) * intensity;
      if (f === 0) {
        setClampedRGB(SCRATCH_COLOR, 1.78 * glow, 1.20 * glow, 0.32 * glow, 1.78);
      } else {
        setClampedRGB(SCRATCH_COLOR, 1.74 * glow, 0.72 * glow, 0.16 * glow, 1.76);
      }
      slot.hollowFlameMats[f].color.copy(SCRATCH_COLOR);
    }
  }

  private animateSkyriftCitadel(
    slot: GatewaySlot,
    dt: number,
    time: number,
    phase: number,
    act: number,
  ): void {
    const intensity = 0.45 + 0.55 * act;
    slot.skyriftVeilMat.uniforms.uTime.value = time;
    slot.skyriftVeilMat.uniforms.uActivation.value = act;

    // Interlocking counter-rotating antique-brass astrolabe ring-crests (y = 3.92m)
    const speed = 0.55 + 0.55 * act;
    slot.crestAngleA += dt * 0.68 * speed;
    slot.crestAngleB -= dt * 1.04 * speed;
    if (slot.crestAngleA > 1e6) slot.crestAngleA -= 1e6;
    if (slot.crestAngleB < -1e6) slot.crestAngleB += 1e6;

    slot.crestPivotA.rotation.set(
      0.16 * Math.sin(time * 0.7 + phase),
      slot.crestAngleA * 0.42,
      slot.crestAngleA,
    );
    slot.crestPivotB.rotation.set(
      0.46 + 0.18 * Math.cos(time * 0.85 + phase),
      slot.crestAngleB,
      slot.crestAngleB * 0.55,
    );

    // Hovering faceted azure starlight gem bobs & spins cleanly inside the astrolabe rings (y = 4.14m)
    const gemBob = Math.sin(time * 2.2 + phase) * 0.036;
    slot.starGemPivot.position.set(0, 4.14 + gemBob, 0);
    slot.starGemPivot.rotation.set(
      Math.sin(time * 1.3 + phase) * 0.08,
      time * 1.15 + phase,
      Math.cos(time * 1.1 + phase) * 0.08,
    );

    const starPulse = (0.88 + 0.12 * Math.sin(time * 3.2 + phase)) * intensity;
    setClampedRGB(SCRATCH_COLOR, 0.44 * starPulse, 1.46 * starPulse, 1.78 * starPulse, 1.78);
    slot.skyriftStarGemMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 0.38 * starPulse, 1.32 * starPulse, 1.74 * starPulse, 1.76);
    slot.skyriftRuneMat.color.copy(SCRATCH_COLOR);

    // 6 levitating perimeter keystone shards bobbing smoothly with phase-offset harmonic motion
    for (let k = 0; k < SKYRIFT_KEYSTONE_COUNT; k++) {
      const [kx, ky, kz, baseTilt] = SKYRIFT_KEYSTONE_ANCHORS[k];
      const kPhase = phase + k * 1.05;
      const ks = slot.keystones[k];
      const bobY = Math.sin(time * 1.85 + kPhase) * (0.055 + 0.03 * act);
      const driftZ = Math.cos(time * 1.25 + kPhase) * 0.028;
      ks.position.set(kx, ky + bobY, kz + driftZ);
      ks.rotation.set(
        Math.sin(time * 1.1 + kPhase) * 0.09,
        time * (k % 2 === 0 ? 0.52 : -0.48) + kPhase,
        baseTilt + Math.cos(time * 1.4 + kPhase) * 0.06,
      );
    }
  }

  private animateCrucibleTrial(
    slot: GatewaySlot,
    time: number,
    phase: number,
    act: number,
  ): void {
    const intensity = 0.44 + 0.56 * act;
    slot.crucibleVeilMat.uniforms.uTime.value = time;
    slot.crucibleVeilMat.uniforms.uActivation.value = act;

    // Pulsing crimson-gold crucible shield emblem (<= 1.76 HDR)
    const embPulse = (0.85 + 0.15 * Math.sin(time * 3.8 + phase)) * intensity;
    setClampedRGB(SCRATCH_COLOR, 1.76 * embPulse, 0.62 * embPulse, 0.22 * embPulse, 1.76);
    slot.crucibleEmblemMat.color.copy(SCRATCH_COLOR);

    // Gentle arena-draft sway on both crimson-gold halberd standard tassels
    const swayL = Math.sin(time * 1.85 + phase) * 0.14 + Math.sin(time * 3.6 + phase * 1.3) * 0.035;
    const swayLX = Math.cos(time * 1.45 + phase * 0.8) * 0.08;
    slot.tasselPivotL.rotation.set(swayLX, Math.sin(time * 0.7 + phase) * 0.10, swayL);

    const swayR =
      Math.sin(time * 1.92 + phase + 1.25) * 0.14 + Math.cos(time * 3.4 + phase) * 0.035;
    const swayRX = Math.cos(time * 1.38 + phase + 1.1) * 0.08;
    slot.tasselPivotR.rotation.set(swayRX, Math.cos(time * 0.68 + phase + 0.7) * 0.10, swayR);
  }

  private animateNightlordVoidRift(
    slot: GatewaySlot,
    dt: number,
    time: number,
    phase: number,
    act: number,
  ): void {
    const intensity = 0.45 + 0.55 * act;
    slot.nightlordVeilMat.uniforms.uTime.value = time;
    slot.nightlordVeilMat.uniforms.uActivation.value = act;

    // Pulsing royal-violet void crack seams inlaid on inner obelisk faces (<= 1.76 HDR)
    const crackPulse = (0.84 + 0.16 * Math.sin(time * 2.9 + phase)) * intensity;
    setClampedRGB(SCRATCH_COLOR, 1.06 * crackPulse, 0.38 * crackPulse, 1.74 * crackPulse, 1.76);
    slot.nightlordCracksMat.color.copy(SCRATCH_COLOR);

    // Orbiting tilted ring of 8 floating sundered-stone fragments + individual axial tumble
    const orbitSpeed = 0.36 + 0.34 * act;
    slot.fragmentOrbitAngle += dt * orbitSpeed;
    if (slot.fragmentOrbitAngle > 1e6) slot.fragmentOrbitAngle -= 1e6;

    // Gently breathe the orbital tilt while keeping generous clearance from leaning obelisks
    slot.fragmentRingPivot.rotation.set(
      0.24 + Math.sin(time * 0.65 + phase) * 0.04,
      0,
      -0.14 + Math.cos(time * 0.58 + phase) * 0.04,
    );

    for (let f = 0; f < VOID_FRAGMENT_COUNT; f++) {
      const fMesh = slot.fragments[f];
      const ang = slot.fragmentOrbitAngle + (f / VOID_FRAGMENT_COUNT) * TAU;
      const fPhase = phase + f * 0.92;
      // Wide elliptical orbit (rx = 2.74m outside canted obelisks, rz = 1.68m front/back) -> ZERO clipping!
      const ox = Math.cos(ang) * 2.74;
      const oz = Math.sin(ang) * 1.68;
      const oy = Math.sin(ang * 2.0 + time * 1.2 + fPhase) * 0.14;
      fMesh.position.set(ox, oy, oz);
      fMesh.rotation.set(
        time * (0.48 + (f % 3) * 0.16) + fPhase,
        time * (f % 2 === 0 ? 0.62 : -0.54) + fPhase * 0.7,
        time * (0.34 + (f % 2) * 0.22) - fPhase,
      );
    }
  }

  activeCount(): number {
    return this._activeCount;
  }

  getActiveIds(): readonly string[] {
    return this.activeIdsBuf;
  }

  clear(): void {
    if (this.disposed) return;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.id = '';
      slot.kindIdx = -1;
      slot.root.visible = false;
      for (let k = 0; k < 4; k++) {
        slot.kindRoots[k].visible = false;
      }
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
