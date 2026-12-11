// Sculpted 3D Monumental Wayfarer Architectural Structures (`WayfarerStructuresView`):
// Renders four pooled, zero-allocation, sculpted & animated architectural landmarks for
// coastal, sky-citadel, bridge, and wayside camp vistas in PeoplsCraft:
//   1. Coastal Lighthouse Watchtower (`coastal_lighthouse`, height ~5.4m, minY = 0.000):
//      - Wave-cut dark slate footing boulders & battered octagonal weathered granite sea-plinth
//        with arched oak & forged-iron entry doorway and beveled granite lintel.
//      - Tapered octagonal masonry watchtower in alternating weathered limestone & deep coastal
//        terracotta-crimson courses with recessed glowing amber slit/porthole windows (<= 1.65 HDR).
//      - Flared forged-iron scroll corbels & cantilevered octagonal balcony deck ringed by 12
//        wrought-iron balustrade stanchions and dual handrails.
//      - Faceted copper-ribbed glass lantern gallery (`LIGHTHOUSE_GLASS_FRAG`), verdigris-copper
//        ribbed ogee dome cupola with gilded ribs & lightning spire (`y = 5.40m`), and a smoothly
//        rotating golden Fresnel-lens beacon core (`beaconPivot`) sweeping twin opposing translucent
//        NormalBlending conical light beams (`BEACON_BEAM_VERT`/`BEACON_BEAM_FRAG`, length 4.6m).
//   2. Sky-Citadel Mooring Pylon (`sky_mooring_pylon`, height ~4.5m, minY = 0.000):
//      - Stepped octagonal carved sky-marble & antique-brass airship mooring pedestal with 4 flared
//        brass flying-buttress ribs and proud gilded molding rings.
//      - Fluted sky-marble spire shaft collared in antique brass with 4 burnished-bronze docking
//        cleats, twin cantilevered ornate brass arms with articulated wind-vanes (`vanePivotL/R`),
//        and 2 billowing crimson-gold heraldic pennants (`PENNANT_VERT`/`PENNANT_FRAG`, 16x6 = 119
//        verts each).
//      - Tilted rotating antique-brass & swirling azure leyline docking halo (`haloPivot`,
//        `LEYLINE_HALO_FRAG`, <= 1.78 HDR) orbiting a hovering faceted azure docking crystal.
//   3. Lantern Bridge Archway (`lantern_bridge_arch`, span ~3.8m, height ~3.4m, minY = 0.000):
//      - Twin battered granite bridge buttresses (`x = +-1.48`) with stepped cutwater plinths,
//        mossy lower masonry, and overhanging beveled capstones.
//      - Sweeping laminated dark-oak structural arch ribs, 11 interlocking wedged granite voussoirs
//        crowned by a proud bronze-rosette keystone medallion, twin sculpted diagonal oak knee-braces
//        and a carved central king-post tying the arch haunches & keystone cleanly up into the peaked
//        sculpted timber rooflet, and twin carved ridge-cap finial posts with bronze pagoda caps (`y = 3.40m`).
//      - Twin suspended bronze-and-amber ribbed hexagonal paper festival lanterns (`lanternPivotL/R`,
//        <= 1.76 HDR) hung on curved scrollwork brackets & chains with phase-offset wind sway.
//   4. Wayfarer Camp Pavilion (`wayfarer_camp_pavilion`, footprint ~3.8x3.2m, height ~2.75m, minY = 0.000):
//      - Chamfered oak support & ridge frame with forged-iron ferrules supporting a sculpted warm-cream
//        & forest-sage trimmed draped canvas canopy (`CANOPY_VERT`/`CANOPY_FRAG`) with breathing wind
//        waves and 4 taut braided guy-ropes tied to 4 angled oak ground stakes flush at y = 0.000.
//      - Bulged 12-stave oak barrel wrapped in 3 proud forged-iron hoops and a vaulted oak-and-iron
//        wayfarer supply chest with brass lockplate tucked cleanly beneath the pavilion shelter.
//      - Stone-ringed hearth campfire (`x = +0.98, z = +0.62`, minY = 0.000) with 8 faceted river
//        cobbles, 4 world-lit charred firewood logs, glowing ember bed (<= 1.74 HDR), 3 dancing
//        sculpted fiery amber-orange flame tongues (<= 1.72 HDR), and 4 spiraling rising ember sparks.
//
// Craft & performance invariants:
//   - 100% lofted, curved, faceted & vertex-shaded geometry (zero raw rectangular cube primitives).
//   - NormalBlending strictly on every material; HDR strictly clamped <= 1.80.
//   - Explicit sRGB-to-linear vertex color decoding (`Math.pow(c, 2.2)`) finite in [0, 1].
//   - World-space vertex shading re-baked after rotation on horizontal/angled parts.
//   - Every mesh has >= 12 vertices with valid finite positions & normals; local minY === 0.000.
//   - Zero per-frame heap allocations inside `syncStructures()`, `setStructure()`, `update()`.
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

export type WayfarerStructureKind =
  | 'coastal_lighthouse'
  | 'sky_mooring_pylon'
  | 'lantern_bridge_arch'
  | 'wayfarer_camp_pavilion';

export const WAYFARER_STRUCTURE_MAX_HDR = 1.8;

export const WAYFARER_STRUCTURE_KINDS: readonly WayfarerStructureKind[] = [
  'coastal_lighthouse',
  'sky_mooring_pylon',
  'lantern_bridge_arch',
  'wayfarer_camp_pavilion',
] as const;

export interface WayfarerStructureSpec {
  readonly kind: WayfarerStructureKind;
  readonly label: string;
  readonly footprintRadius: number;
  readonly approxHeight: number;
  readonly defaultScale: number;
  readonly maxHdr: number;
}

export const WAYFARER_STRUCTURE_SPECS: Readonly<Record<WayfarerStructureKind, WayfarerStructureSpec>> = {
  coastal_lighthouse: {
    kind: 'coastal_lighthouse',
    label: 'Coastal Lighthouse Watchtower',
    footprintRadius: 1.55,
    approxHeight: 5.4,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  sky_mooring_pylon: {
    kind: 'sky_mooring_pylon',
    label: 'Sky-Citadel Mooring Pylon',
    footprintRadius: 1.25,
    approxHeight: 4.5,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  lantern_bridge_arch: {
    kind: 'lantern_bridge_arch',
    label: 'Lantern Bridge Archway',
    footprintRadius: 1.95,
    approxHeight: 3.4,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  wayfarer_camp_pavilion: {
    kind: 'wayfarer_camp_pavilion',
    label: 'Wayfarer Camp Pavilion',
    footprintRadius: 2.1,
    approxHeight: 2.75,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
};

export interface WayfarerStructureEntry {
  id: string;
  kind: WayfarerStructureKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  seed?: number;
  windStrength?: number;
}

export interface WayfarerStructuresViewOptions {
  maxStructures?: number; // default 16
}

const TAU = Math.PI * 2;
const FLAME_TONGUE_COUNT = 3;
const EMBER_SPARK_COUNT = 4;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'coastal_lighthouse':
      return 0;
    case 'sky_mooring_pylon':
      return 1;
    case 'lantern_bridge_arch':
      return 2;
    case 'wayfarer_camp_pavilion':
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
 * to `[0, 1]` so weathered granite, terracotta, dark iron, verdigris copper, marble, oak, and
 * antique brass stay rich and grounded under ACES Filmic.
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
 * or positioning a sculpted mesh so horizontal beams, logs, voussoirs, and vaulted lids always
 * catch crisp top-down light cleanly.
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
    metallicSpec: opts.metallicSpec ?? 0.20,
    rimStrength: opts.rimStrength ?? 0.42,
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
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.42,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Lofts an architectural chamfered beam/slab with 8 beveled vertical edges and tapered
 * top & bottom bevel rings (zero raw cubic primitives, >= 192 vertices).
 */
function buildChamferedBeamGeo(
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
  } = {},
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const b = Math.min(bevel, hw * 0.42, hd * 0.42, height * 0.28);
  const bY = Math.min(b, height * 0.16);

  const profileY = [0, bY, height - bY, height];
  const insetXZ = [b * 0.65, 0, 0, b * 0.65];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let r = 0; r < 4; r++) {
    const y = profileY[r];
    const ins = insetXZ[r];
    const xOut = Math.max(0.002, hw - ins);
    const zOut = Math.max(0.002, hd - ins);
    const xIn = Math.max(0.001, xOut - b);
    const zIn = Math.max(0.001, zOut - b);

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
    metallicSpec: opts.metallicSpec ?? 0.18,
    rimStrength: opts.rimStrength ?? 0.40,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Lofts a chamfered trapezoidal arch voussoir centered vertically around `y = 0`, flaring cleanly
 * from intrados (`widthBottom`) to extrados (`widthTop`) so adjacent arch stones wedge together
 * tightly with crisp beveled mortar joints (zero raw cubic primitives, >= 192 vertices).
 */
function buildChamferedVoussoirGeo(
  widthBottom: number,
  widthTop: number,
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
  } = {},
): THREE.BufferGeometry {
  const halfH = height * 0.5;
  const hd = depth * 0.5;
  const minW = Math.min(widthBottom, widthTop);
  const b = Math.min(bevel, minW * 0.22, hd * 0.42, height * 0.28);
  const bY = Math.min(b, height * 0.16);

  const profileY = [-halfH, -halfH + bY, halfH - bY, halfH];
  const insetXZ = [b * 0.65, 0, 0, b * 0.65];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let r = 0; r < 4; r++) {
    const y = profileY[r];
    const tY = (y + halfH) / height;
    const hw = lerp(widthBottom, widthTop, tY) * 0.5;
    const ins = insetXZ[r];
    const xOut = Math.max(0.002, hw - ins);
    const zOut = Math.max(0.002, hd - ins);
    const xIn = Math.max(0.001, xOut - b);
    const zIn = Math.max(0.001, zOut - b);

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
  pos.push(0, -halfH, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, sn, s);
  }

  const topC = pos.length / 3;
  const lastRow = 3 * sides;
  pos.push(0, halfH, 0);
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
    metallicSpec: opts.metallicSpec ?? 0.18,
    rimStrength: opts.rimStrength ?? 0.40,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Sweeps a faceted cross-section along an arbitrary 3D polyline using a parallel-transport frame
 * for curved brackets, flying buttresses, arched oak ribs, scrollwork struts, and guy-ropes.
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

  if (capEnds && nPts > 0) {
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
    metallicSpec: opts.metallicSpec ?? 0.30,
    rimStrength: opts.rimStrength ?? 0.44,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/** Sculpted faceted torus ring in XZ plane for handrails, brass collars, barrel hoops & docking halo. */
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
  const yScale = opts.yScale ?? 1.1;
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
    aoStrength: 0.20,
    metallicSpec: opts.metallicSpec ?? 0.36,
    rimStrength: 0.46,
  });
  return srgbDecode ? decodeSrgbVertexColors(geo) : clampLinearVertexColors(geo);
}

/** Faceted displaced cobble/boulder rock (>= 60 vertices) with grounded flat bottom support. */
function buildFacetedRockGeo(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  base: RGB,
  rim: RGB,
  flattenBottom = true,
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
      0.86 +
      0.20 * Math.sin(vx * 4.1 + seed * 9.7) * Math.cos(vy * 3.7 - seed * 6.3) +
      0.08 * Math.sin(vz * 5.3 + seed * 4.1);
    const py = vy * ry * jitter;
    arr[i] = vx * rx * jitter;
    arr[i + 1] = flattenBottom && py < -ry * 0.35 ? -ry * 0.35 : py;
    arr[i + 2] = vz * rz * jitter;
    if (arr[i + 1] < minY) minY = arr[i + 1];
  }

  // Seat bottom cleanly at y = 0
  if (Number.isFinite(minY)) {
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] -= minY;
    }
  }

  pAttr.needsUpdate = true;
  geo.computeVertexNormals();
  sanitizePositionsAndNormals(geo);
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.30, metallicSpec: 0.10, rimStrength: 0.40 });
  return decodeSrgbVertexColors(geo);
}

/** Sculpted glowing teardrop flame tongue (linear vertex colors in [0, 1] for HDR color mult). */
function buildFlameTongueGeo(
  radius: number,
  height: number,
  curveX = 0,
  curveZ = 0,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: radius * 0.34, rz: radius * 0.34 },
    { y: height * 0.20, rx: radius * 1.04, rz: radius * 0.94, xOff: curveX * 0.14, zOff: curveZ * 0.14 },
    { y: height * 0.50, rx: radius * 0.80, rz: radius * 0.72, xOff: curveX * 0.44, zOff: curveZ * 0.44 },
    { y: height * 0.78, rx: radius * 0.40, rz: radius * 0.36, xOff: curveX * 0.78, zOff: curveZ * 0.78 },
    { y: height, rx: radius * 0.05, rz: radius * 0.05, xOff: curveX, zOff: curveZ },
  ];
  const geo = buildSculptedLoft(rings, 6, [0.94, 0.86, 0.76], [1.0, 0.96, 0.86], {
    aoStrength: 0.08,
    metallicSpec: 0.06,
    decodeSrgb: false,
  });

  // Warm vertical flame gradient: bright golden-amber heart -> rich fiery amber-orange upper body & peak
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const cAttr = geo.attributes.color as THREE.BufferAttribute;
  const invH = height > 1e-4 ? 1 / height : 1;
  for (let i = 0; i < pAttr.count; i++) {
    const tY = clamp(pAttr.getY(i) * invH, 0, 1);
    const upperGrad = smoothstep(0.18, 0.94, tY);
    const r = clamp(cAttr.getX(i) * lerp(1.0, 0.98, upperGrad), 0, 1);
    const g = clamp(cAttr.getY(i) * lerp(0.96, 0.54, upperGrad), 0, 1);
    const b = clamp(cAttr.getZ(i) * lerp(0.76, 0.22, upperGrad), 0, 1);
    cAttr.setXYZ(i, r, g, b);
  }
  cAttr.needsUpdate = true;
  return geo;
}

/** 6-sided faceted diamond spark/ember mote (36 non-indexed vertices, linear colors in [0, 1]). */
function buildEmberSparkGeo(radius: number): THREE.BufferGeometry {
  const sides = 6;
  const h = radius * 1.5;
  const pos: number[] = [];
  const idx: number[] = [];

  pos.push(0, h, 0);
  pos.push(0, -h, 0);
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    pos.push(Math.sin(a) * radius, 0, Math.cos(a) * radius);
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
  bakeSculptedGeo(geo, [0.92, 0.86, 0.78], [1.0, 0.98, 0.92], {
    aoStrength: 0.06,
    metallicSpec: 0.08,
    rimStrength: 0.16,
  });
  return clampLinearVertexColors(geo);
}

/**
 * Open-ended truncated cone pointing along +Z (or -Z when `dirZ = -1`) for the lighthouse's
 * twin translucent conical sweep beams. `vUv.y = 0` at lens start -> `1.0` at far tip.
 */
function buildBeaconBeamConeGeo(
  nearR: number,
  farR: number,
  length: number,
  startZ: number,
  dirZ: 1 | -1,
  radialSegs = 16,
  axialSegs = 6,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let a = 0; a <= axialSegs; a++) {
    const v = a / axialSegs;
    const rad = lerp(nearR, farR, v);
    const z = (startZ + v * length) * dirZ;
    for (let r = 0; r <= radialSegs; r++) {
      const u = r / radialSegs;
      const ang = u * TAU;
      pos.push(Math.cos(ang) * rad, Math.sin(ang) * rad, z);
      uv.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let a = 0; a < axialSegs; a++) {
    for (let r = 0; r < radialSegs; r++) {
      const i0 = a * stride + r;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      if (dirZ > 0) {
        idx.push(i0, i2, i1);
        idx.push(i1, i2, i3);
      } else {
        idx.push(i0, i1, i2);
        idx.push(i1, i3, i2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return sanitizePositionsAndNormals(geo);
}

/**
 * Draped 16x6 heraldic pennant cloth mesh (`(16+1) * (6+1) = 119` indexed vertices), pinned
 * along `y = 0` and hanging downward to `-length` with a gracefully tapered swallowtail tip.
 */
function buildPennantClothGeo(
  topWidth: number,
  length: number,
  segsY = 16,
  segsX = 6,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY; // 0 = top rod, 1 = bottom swallowtail tip
    const widthScale = lerp(1.0, 0.52, Math.pow(v, 1.35));
    const halfW = topWidth * 0.5 * widthScale;

    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX; // 0..1 across width
      const cx = (u - 0.5) * 2.0; // -1..1
      // Swallowtail V-notch near bottom center
      const notch = Math.max(0, 1.0 - Math.abs(cx) * 1.15) * smoothstep(0.68, 1.0, v) * 0.22 * length;
      const x = cx * halfW;
      const y = -v * length + notch;
      // Subtle resting natural cloth drape curve
      const z = Math.sin(v * Math.PI) * 0.018 * (1.0 - 0.4 * Math.abs(cx));
      pos.push(x, y, z);
      uv.push(u, v);
    }
  }

  const stride = segsX + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b);
      idx.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return sanitizePositionsAndNormals(geo);
}

/** Horizontal annular leyline docking band (`u` = angle 0..1, `v` = radial 0..1). */
function buildLeylineAnnulusGeo(
  innerR: number,
  outerR: number,
  segs = 32,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * innerR, 0, sa * innerR);
    uv.push(u, 0);
    pos.push(ca * outerR, 0, sa * outerR);
    uv.push(u, 1);
  }

  for (let i = 0; i < segs; i++) {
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
  const geo = ensureNonIndexedValid(indexed);
  return geo;
}

/** Faceted 8-sided open glass cylinder for the coastal lighthouse lantern gallery. */
function buildLighthouseGlassCylinderGeo(
  radius: number,
  yBot: number,
  yTop: number,
  sides = 8,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const ringsY = [yBot, lerp(yBot, yTop, 0.34), lerp(yBot, yTop, 0.68), yTop];

  for (let r = 0; r < ringsY.length; r++) {
    const v = r / (ringsY.length - 1);
    const y = ringsY[r];
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU + Math.PI / sides;
      pos.push(Math.sin(a) * radius, y, Math.cos(a) * radius);
      uv.push(u, v);
    }
  }

  const stride = sides + 1;
  for (let r = 0; r < ringsY.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, b, c);
      idx.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return sanitizePositionsAndNormals(geo);
}

/**
 * Builds the pitched catenary-draped canvas canopy + scalloped hanging valance eaves for the
 * Wayfarer Camp Pavilion. Stores `uv.x` along ridge/length, `uv.y` from ridge (0) to eave (0.72)
 * to valance hem (1.0), and encodes wind-flutter weight in vertex color channel `r`.
 */
function buildPavilionCanopyGeo(
  centerX: number,
  centerZ: number,
  halfSpanX: number,
  halfSpanZ: number,
  ridgeY: number,
  eaveY: number,
  valanceDrop: number,
): THREE.BufferGeometry {
  const segX = 12;
  const segHalfZ = 6; // ridge -> eave on each slope
  const segVal = 2;   // eave -> scalloped valance hem
  const totalV = (segHalfZ + segVal) * 2; // front slope+valance and back slope+valance

  const pos: number[] = [];
  const uv: number[] = [];
  const flutter: number[] = []; // 3-float color attribute encoding (flutterWeight, isTrim, slopeMask)
  const idx: number[] = [];

  // Build rows from back valance hem (-Z) -> back eave -> ridge (0) -> front eave -> front valance hem (+Z)
  const rowCount = totalV + 1;
  const colCount = segX + 1;

  for (let ir = 0; ir < rowCount; ir++) {
    // Map ir into signed slope coordinate s in [-1..1] plus valance extension
    const distFromCenter = ir - (segHalfZ + segVal); // negative = -Z side, positive = +Z side
    const sideSign = distFromCenter < 0 ? -1 : 1;
    const absSteps = Math.abs(distFromCenter);

    for (let ic = 0; ic < colCount; ic++) {
      const u = ic / segX; // 0..1 along X
      const nx = (u - 0.5) * 2.0; // -1..1
      const x = centerX + nx * halfSpanX;

      let z: number;
      let y: number;
      let vCoord: number;
      let windWeight: number;
      let trimMask = 0.0;

      if (absSteps <= segHalfZ) {
        // Sloped roof canvas from ridge (t=0) to eave (t=1)
        const t = absSteps / segHalfZ;
        z = centerZ + sideSign * t * halfSpanZ;
        // Graceful catenary sag between ridge pole and eaves, tauter near gable ends
        const endPin = 1.0 - 0.58 * Math.pow(Math.abs(nx), 2.2);
        const sag = Math.sin(t * Math.PI) * 0.085 * endPin;
        y = lerp(ridgeY, eaveY, t) - sag;
        vCoord = t * 0.72;
        windWeight = Math.sin(t * Math.PI) * (0.45 + 0.55 * endPin) * 0.55;
        // Trim border near eaves & gable edges
        if (t > 0.84 || Math.abs(nx) > 0.88) trimMask = 1.0;
      } else {
        // Hanging scalloped valance skirt below the eave
        const tv = (absSteps - segHalfZ) / segVal; // 0..1 down the valance
        const scallop = 0.5 + 0.5 * Math.cos(u * TAU * 6.0);
        const drop = valanceDrop * (0.68 + 0.32 * scallop) * tv;
        z = centerZ + sideSign * (halfSpanZ + tv * 0.025);
        y = eaveY - drop;
        vCoord = 0.72 + tv * 0.28;
        windWeight = 0.35 + tv * 0.65;
        trimMask = tv > 0.32 ? 1.0 : 0.45;
      }

      pos.push(x, y, z);
      uv.push(u, vCoord);
      flutter.push(windWeight, trimMask, sideSign > 0 ? 1.0 : 0.0);
    }
  }

  for (let ir = 0; ir < rowCount - 1; ir++) {
    for (let ic = 0; ic < colCount - 1; ic++) {
      const a = ir * colCount + ic;
      const b = a + 1;
      const c = a + colCount;
      const d = c + 1;
      idx.push(a, c, b);
      idx.push(b, c, d);
    }
  }

  // Also add twin triangular gable valance aprons at left & right ends (-halfSpanX and +halfSpanX)
  for (let endIdx = 0; endIdx < 2; endIdx++) {
    const endSign = endIdx === 0 ? -1 : 1;
    const ex = centerX + endSign * halfSpanX;
    const baseVert = pos.length / 3;
    const gableSegs = 6;
    for (let j = 0; j <= gableSegs; j++) {
      const tz = (j / gableSegs) * 2.0 - 1.0; // -1..1 across Z
      const az = Math.abs(tz);
      const topY = lerp(ridgeY, eaveY, az) - Math.sin(az * Math.PI) * 0.036;
      const scallop = 0.5 + 0.5 * Math.cos((j / gableSegs) * TAU * 3.0);
      const hemY = topY - valanceDrop * (0.72 + 0.28 * scallop);
      const pz = centerZ + tz * halfSpanZ;

      pos.push(ex, topY, pz);
      uv.push(endIdx, 0.72);
      flutter.push(0.18, 0.25, 0.5);

      pos.push(ex + endSign * 0.02, hemY, pz);
      uv.push(endIdx, 1.0);
      flutter.push(0.85, 1.0, 0.5);
    }
    for (let j = 0; j < gableSegs; j++) {
      const a = baseVert + j * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (endSign > 0) {
        idx.push(a, b, c);
        idx.push(b, d, c);
      } else {
        idx.push(a, c, b);
        idx.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(flutter, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return sanitizePositionsAndNormals(geo);
}

// ============================================================================
// 3. Custom GLSL Shaders (NormalBlending Strictly, Clamped <= 1.80 HDR)
// ============================================================================

const BEACON_BEAM_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalV = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const BEACON_BEAM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform vec3 uCoreColor;
uniform vec3 uOuterColor;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;
void main() {
  // Soft view-dependent Fresnel core so cone silhouette feathers completely smoothly
  float ndv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);
  float radialSoft = pow(ndv, 2.1);

  // Smooth axial fade with steepened final ~25% outer tip roll-off so 4.6m cone ends dissolve
  // invisibly into night air with zero faint elliptical cap rim
  float nearFade = smoothstep(0.0, 0.08, vUv.y);
  float baseFade = pow(1.0 - smoothstep(0.05, 0.90, vUv.y), 1.9);
  float tipFade = pow(1.0 - smoothstep(0.64, 0.92, vUv.y), 3.0);
  float axial = nearFade * baseFade * tipFade;

  // Subtle volumetric coastal mist shimmer drifting outward along beam
  float mist = 0.88 + 0.12 * sin(vUv.y * 14.0 - uTime * 2.4 + uPhase + vUv.x * 6.2831853);
  float coreMix = pow(ndv, 2.4) * (1.0 - vUv.y * 0.68) * tipFade;

  // Attenuate outer glow energy smoothly alongside alpha across the final ~25%
  float tipGlow = mix(0.20, 1.0, tipFade);
  vec3 col = mix(uOuterColor, uCoreColor, coreMix) * mist * tipGlow;
  col = min(col, vec3(1.8));

  float alpha = radialSoft * axial * 0.56;
  if (alpha < 0.001) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.58));
}
`;

const LIGHTHOUSE_GLASS_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalV = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const LIGHTHOUSE_GLASS_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform vec3 uTintColor;
uniform vec3 uRimColor;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;
void main() {
  float ndv = clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.0);
  // Subtle horizontal Fresnel prism bands inside the lantern gallery glass
  float lensBand = 0.5 + 0.5 * cos((vUv.y - 0.5) * 26.0);
  float sweep = 0.86 + 0.14 * sin(vUv.x * 12.56637 - uTime * 1.36 + uPhase);

  vec3 col = mix(uTintColor, uRimColor, clamp(fresnel * 0.82 + lensBand * 0.18, 0.0, 1.0)) * sweep;
  col = min(col, vec3(1.8));

  float alpha = clamp(0.18 + fresnel * 0.44 + lensBand * 0.06, 0.0, 0.68);
  gl_FragColor = vec4(col, alpha);
}
`;

const PENNANT_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uWind;
varying vec2 vUv;
varying float vFold;
void main() {
  vUv = uv;
  vec3 pos = position;
  float pin = pow(clamp(uv.y, 0.0, 1.0), 1.32);
  float wAmp = 0.055 + 0.065 * clamp(uWind, 0.0, 2.5);
  float primary = sin(uv.y * 8.2 - uTime * (3.6 + 1.4 * uWind) + uPhase + uv.x * 2.1);
  float secondary = cos(uv.y * 14.5 - uTime * (5.2 + 1.8 * uWind) + uPhase * 1.4 - uv.x * 3.4);
  float billow = (primary * 0.72 + secondary * 0.28) * wAmp * pin;
  pos.z += billow + pin * 0.05 * clamp(uWind, 0.0, 2.0);
  pos.x += sin(uv.y * 5.2 - uTime * 2.4 + uPhase) * 0.022 * pin * (0.6 + 0.4 * uWind);
  vFold = primary * 0.65 + secondary * 0.35;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const PENNANT_FRAG = /* glsl */ `
uniform vec3 uCrimsonColor;
uniform vec3 uCrimsonShade;
uniform vec3 uGoldColor;
varying vec2 vUv;
varying float vFold;
void main() {
  float edgeX = min(vUv.x, 1.0 - vUv.x);
  float edgeY = min(vUv.y, 1.0 - vUv.y);

  // Double woven antique-gold border trim along sides and top header
  float outerTrim = 1.0 - smoothstep(0.06, 0.11, edgeX);
  float innerLine = smoothstep(0.14, 0.16, edgeX) * (1.0 - smoothstep(0.18, 0.21, edgeX));
  float topBar = 1.0 - smoothstep(0.05, 0.09, vUv.y);

  // Centered golden sky-citadel compass diamond & chevron motif
  vec2 p = vec2((vUv.x - 0.5) * 1.9, (vUv.y - 0.42) * 2.4);
  float diamond = abs(p.x) + abs(p.y);
  float emblem = (1.0 - smoothstep(0.32, 0.40, diamond)) * smoothstep(0.12, 0.18, diamond);
  float starCore = 1.0 - smoothstep(0.08, 0.14, length(p));
  float chevron = 1.0 - smoothstep(0.03, 0.07, abs((vUv.y - 0.68) - abs(vUv.x - 0.5) * 0.36));
  float goldMask = clamp(outerTrim + innerLine * 0.7 + topBar + emblem + starCore + chevron * 0.75 * step(0.14, edgeX), 0.0, 1.0);

  // Cloth fold shading & subtle vertical gravity AO
  float foldLight = 0.78 + 0.22 * vFold;
  float vShade = mix(0.86, 1.06, 1.0 - vUv.y * 0.45);
  vec3 cloth = mix(uCrimsonShade, uCrimsonColor, clamp(0.55 + 0.45 * vFold, 0.0, 1.0)) * vShade;
  vec3 gold = uGoldColor * (0.90 + 0.18 * vFold);

  vec3 col = mix(cloth, gold, goldMask) * foldLight;
  // Subtle edge rim highlight
  col += uGoldColor * 0.06 * (1.0 - smoothstep(0.0, 0.08, edgeY));
  col = min(col, vec3(1.8));
  gl_FragColor = vec4(col, 1.0);
}
`;

const LEYLINE_HALO_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 pos = position;
  float ripple = sin(uv.x * 18.84955 - uTime * 3.1 + uPhase) * 0.012 * sin(uv.y * 3.14159);
  pos.y += ripple;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const LEYLINE_HALO_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform vec3 uDeepAzure;
uniform vec3 uBrightAzure;
varying vec2 vUv;
void main() {
  float radial = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159);
  float ang = vUv.x * 6.2831853;

  // Counter-swirling azure docking glyphs & leyline current arcs
  float arcA = smoothstep(0.20, 0.82, 0.5 + 0.5 * sin(ang * 8.0 - uTime * 2.6 + uPhase));
  float arcB = smoothstep(0.32, 0.88, 0.5 + 0.5 * cos(ang * 4.0 + uTime * 1.8 - uPhase));
  float ringInner = smoothstep(0.04, 0.18, vUv.y) * (1.0 - smoothstep(0.24, 0.42, vUv.y));
  float ringOuter = smoothstep(0.62, 0.80, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));

  float pattern = clamp(ringInner * 0.85 + ringOuter * (0.55 + 0.45 * arcA) + radial * (0.30 + 0.45 * arcB), 0.0, 1.0);
  float pulse = 0.84 + 0.16 * sin(uTime * 3.4 + uPhase);

  vec3 col = mix(uDeepAzure, uBrightAzure, clamp(pattern * 0.85 + arcA * 0.25, 0.0, 1.0)) * pulse;
  col = min(col, vec3(1.8));

  float alpha = radial * pattern * 0.78;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
}
`;

const CANOPY_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uWind;
varying vec2 vUv;
varying vec3 vNormW;
varying float vTrim;
varying float vBreath;
void main() {
  vUv = uv;
  vTrim = color.g;
  float weight = color.r;
  vec3 pos = position;

  float w = clamp(uWind, 0.0, 2.5);
  float breath = sin(uTime * (2.2 + 0.8 * w) + uPhase + uv.x * 4.8 + uv.y * 3.6);
  float flutter = cos(uTime * (4.1 + 1.2 * w) + uPhase * 1.3 - uv.x * 7.2);
  float disp = (breath * 0.7 + flutter * 0.3) * (0.018 + 0.022 * w) * weight;

  pos.y += disp * 0.85;
  pos.z += disp * 0.55;
  vBreath = breath;
  vNormW = normalize(normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const CANOPY_FRAG = /* glsl */ `
uniform vec3 uCreamColor;
uniform vec3 uCreamShade;
uniform vec3 uSageColor;
uniform vec3 uSageShade;
varying vec2 vUv;
varying vec3 vNormW;
varying float vTrim;
varying float vBreath;
void main() {
  // Top-down warm sunlight + woven canvas grain
  vec3 keyDir = normalize(vec3(0.36, 0.78, 0.51));
  float ndl = clamp(dot(normalize(vNormW), keyDir), -1.0, 1.0);
  float lit = 0.56 + 0.46 * smoothstep(-0.45, 0.85, ndl);

  // Subtle woven linen warp/weft ribbing & stitched seam stripes
  float weave = 0.96 + 0.04 * sin(vUv.x * 68.0) * sin(vUv.y * 44.0);
  float seamStripe = smoothstep(0.92, 0.98, abs(sin(vUv.x * 12.56637)));

  vec3 cream = mix(uCreamShade, uCreamColor, clamp(lit + vBreath * 0.06, 0.0, 1.0));
  vec3 sage = mix(uSageShade, uSageColor, clamp(lit + vBreath * 0.06, 0.0, 1.0));

  float trimMask = smoothstep(0.38, 0.68, vTrim);
  vec3 col = mix(cream, sage, trimMask) * weave;
  // Subtle darker stitched ridge seam line
  col *= mix(1.0, 0.90, seamStripe * (1.0 - trimMask) * 0.5);
  // Warm underside campfire bounce near front-right eave
  float warmBounce = smoothstep(0.45, 0.95, vUv.x) * smoothstep(0.45, 0.92, vUv.y) * 0.07;
  col += vec3(0.92, 0.44, 0.14) * warmBounce;

  col = min(col, vec3(1.8));
  gl_FragColor = vec4(col, 1.0);
}
`;

// ============================================================================
// 4. Color Palette (sRGB Values Explicitly Decoded via Math.pow(c, 2.2))
// ============================================================================

// Coastal Lighthouse Palette
const COL_SLATE_WET: RGB = [0.24, 0.27, 0.31];
const COL_SLATE_WET_RIM: RGB = [0.46, 0.52, 0.58];
const COL_GRANITE: RGB = [0.46, 0.48, 0.50];
const COL_GRANITE_RIM: RGB = [0.72, 0.75, 0.78];
const COL_LIMESTONE: RGB = [0.78, 0.76, 0.70];
const COL_LIMESTONE_RIM: RGB = [0.95, 0.93, 0.88];
const COL_TERRACOTTA: RGB = [0.60, 0.20, 0.15];
const COL_TERRACOTTA_RIM: RGB = [0.84, 0.36, 0.26];
const COL_VERDIGRIS: RGB = [0.24, 0.52, 0.47];
const COL_VERDIGRIS_RIM: RGB = [0.48, 0.78, 0.70];

// Sky-Citadel Mooring Pylon Palette
const COL_SKY_MARBLE: RGB = [0.79, 0.81, 0.85];
const COL_SKY_MARBLE_RIM: RGB = [0.96, 0.97, 1.00];
const COL_SKY_MARBLE_SHADE: RGB = [0.58, 0.62, 0.68];
const COL_SKY_MARBLE_SHADE_RIM: RGB = [0.82, 0.86, 0.92];
const COL_BRASS: RGB = [0.74, 0.58, 0.25];
const COL_BRASS_RIM: RGB = [0.96, 0.84, 0.46];
const COL_BRONZE: RGB = [0.42, 0.32, 0.18];
const COL_BRONZE_RIM: RGB = [0.72, 0.58, 0.34];

// Bridge Arch & Camp Pavilion Shared Materials
const COL_IRON: RGB = [0.18, 0.19, 0.23];
const COL_IRON_RIM: RGB = [0.44, 0.48, 0.56];
const COL_OAK_AGED: RGB = [0.38, 0.25, 0.15];
const COL_OAK_AGED_RIM: RGB = [0.62, 0.44, 0.27];
const COL_OAK_DARK: RGB = [0.27, 0.17, 0.11];
const COL_OAK_DARK_RIM: RGB = [0.48, 0.33, 0.21];
const COL_CEDAR_TRIM: RGB = [0.48, 0.30, 0.17];
const COL_CEDAR_TRIM_RIM: RGB = [0.72, 0.50, 0.30];
const COL_MOSS_GRANITE: RGB = [0.34, 0.40, 0.32];
const COL_MOSS_GRANITE_RIM: RGB = [0.54, 0.62, 0.48];
const COL_ROPE_HEMP: RGB = [0.64, 0.55, 0.39];
const COL_ROPE_HEMP_RIM: RGB = [0.84, 0.74, 0.54];
const COL_TASSEL_CRIMSON: RGB = [0.66, 0.14, 0.15];
const COL_TASSEL_RIM: RGB = [0.90, 0.32, 0.26];
const COL_COBBLE: RGB = [0.36, 0.38, 0.41];
const COL_COBBLE_RIM: RGB = [0.60, 0.62, 0.66];
const COL_CHARRED_LOG: RGB = [0.22, 0.14, 0.10];
const COL_CHARRED_LOG_RIM: RGB = [0.48, 0.28, 0.16];

// ============================================================================
// 5. Shared Sculpted Geometry Catalog (Built Once Per View)
// ============================================================================

interface SharedWayfarerGeos {
  // 1. Coastal Lighthouse Watchtower
  lighthouseStatic: THREE.BufferGeometry;
  lighthouseWindowsGlow: THREE.BufferGeometry;
  lighthouseGlass: THREE.BufferGeometry;
  lighthouseBeaconFrame: THREE.BufferGeometry;
  lighthouseBeaconLens: THREE.BufferGeometry;
  lighthouseBeamPosZ: THREE.BufferGeometry;
  lighthouseBeamNegZ: THREE.BufferGeometry;

  // 2. Sky-Citadel Mooring Pylon
  pylonStatic: THREE.BufferGeometry;
  pylonVane: THREE.BufferGeometry;
  pylonPennant: THREE.BufferGeometry;
  pylonHaloFrame: THREE.BufferGeometry;
  pylonHaloNodes: THREE.BufferGeometry;
  pylonHaloAura: THREE.BufferGeometry;
  pylonCrystal: THREE.BufferGeometry;

  // 3. Lantern Bridge Archway
  bridgeStatic: THREE.BufferGeometry;
  bridgeLanternFrame: THREE.BufferGeometry;
  bridgeLanternPaper: THREE.BufferGeometry;

  // 4. Wayfarer Camp Pavilion
  pavilionStatic: THREE.BufferGeometry;
  pavilionCanopy: THREE.BufferGeometry;
  pavilionEmberBed: THREE.BufferGeometry;
  pavilionFlameTongues: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
  pavilionEmberSpark: THREE.BufferGeometry;
}

// ----------------------------------------------------------------------------
// 5A. Coastal Lighthouse Watchtower (`coastal_lighthouse`, h ~ 5.40m)
// ----------------------------------------------------------------------------

function buildCoastalLighthouseGeos(): Pick<
  SharedWayfarerGeos,
  | 'lighthouseStatic'
  | 'lighthouseWindowsGlow'
  | 'lighthouseGlass'
  | 'lighthouseBeaconFrame'
  | 'lighthouseBeaconLens'
  | 'lighthouseBeamPosZ'
  | 'lighthouseBeamNegZ'
> {
  const parts: THREE.BufferGeometry[] = [];
  const winGlowParts: THREE.BufferGeometry[] = [];

  // 1. Wide wave-cut dark-slate sea footing apron (flush at y = 0.000)
  const skirtRings: LoftRing[] = [
    { y: 0.0, rx: 1.44, rz: 1.44 },
    { y: 0.10, rx: 1.40, rz: 1.40 },
    { y: 0.24, rx: 1.32, rz: 1.32 },
  ];
  parts.push(buildSculptedLoft(skirtRings, 8, COL_SLATE_WET, COL_SLATE_WET_RIM, { aoStrength: 0.34, metallicSpec: 0.14 }));

  // 8 rugged faceted wave-cut granite footing boulders nested flush at y = 0.000
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    // Leave clean opening in front of doorway (+Z, a near 0)
    if (Math.cos(a) > 0.85) continue;
    const rx = 0.26 + (i % 2) * 0.07;
    const ry = 0.22 + (i % 3) * 0.06;
    const rz = 0.24 + ((i + 1) % 2) * 0.05;
    const rock = buildFacetedRockGeo(rx, ry, rz, i * 2.31 + 0.7, COL_SLATE_WET, COL_GRANITE_RIM);
    const rDist = 1.24 + (i % 2) * 0.06;
    parts.push(transformGeo(rock, Math.sin(a) * rDist, 0, Math.cos(a) * rDist, 0, a + 0.4, 0));
  }

  // 2. Battered octagonal weathered granite sea-plinth (y = 0.18..0.96m)
  const plinthRings: LoftRing[] = [
    { y: 0.18, rx: 1.28, rz: 1.28 },
    { y: 0.56, rx: 1.15, rz: 1.15 },
    { y: 0.88, rx: 1.04, rz: 1.04 },
    { y: 0.92, rx: 1.12, rz: 1.12 }, // proud water-table cornice lip
    { y: 0.98, rx: 1.02, rz: 1.02 },
  ];
  parts.push(buildSculptedLoft(plinthRings, 8, COL_GRANITE, COL_GRANITE_RIM, { aoStrength: 0.30, metallicSpec: 0.12 }));

  // 3. Arched oak & iron entry doorway proud of the +Z granite plinth batter (y = 0.00..0.94m)
  // Low granite entry step flush at y = 0.000
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.80, 0.13, 0.44, 0.035, COL_GRANITE, COL_GRANITE_RIM),
      0,
      0.0,
      1.32,
    ),
  );
  // Twin granite door jamb piers proud of plinth batter
  for (let side = -1; side <= 1; side += 2) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.14, 0.78, 0.28, 0.025, COL_GRANITE, COL_GRANITE_RIM),
        side * 0.28,
        0.10,
        1.24,
      ),
    );
  }
  // Arched granite stone lintel hood over the doorway
  const lintelPts: [number, number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const ang = lerp(Math.PI, 0, t);
    lintelPts.push([Math.cos(ang) * 0.28, 0.78 + Math.sin(ang) * 0.18, 1.27]);
  }
  parts.push(
    buildCurvedTubeGeo(lintelPts, [0.088, 0.098, 0.108, 0.098, 0.088], 6, COL_GRANITE, COL_GRANITE_RIM, {
      metallicSpec: 0.12,
    }),
  );
  // Recessed weathered oak plank door + forged-iron strap hinges & ring handle (cleanly clear of granite batter)
  parts.push(
    transformGeo(
      buildChamferedBeamGeo(0.46, 0.74, 0.12, 0.02, COL_OAK_AGED, COL_OAK_AGED_RIM),
      0,
      0.12,
      1.22,
    ),
  );
  for (let h = 0; h < 2; h++) {
    const hy = 0.30 + h * 0.34;
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.42, 0.055, 0.035, 0.008, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.42 }),
        0,
        hy,
        1.28,
      ),
    );
  }
  // Forged iron door pull ring
  const pullRing = buildFacetedRingGeo(0.042, 0.011, 5, 10, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 });
  transformGeo(pullRing, 0.12, 0.48, 1.30, Math.PI * 0.5, 0, 0);
  parts.push(reBakeAfterTransform(pullRing, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 }));

  // 4. Tapered octagonal masonry watchtower in alternating limestone & terracotta-crimson bands
  const towerCourses: readonly { y0: number; y1: number; r0: number; r1: number; red: boolean }[] = [
    { y0: 0.96, y1: 1.52, r0: 0.99, r1: 0.91, red: false },
    { y0: 1.51, y1: 2.06, r0: 0.92, r1: 0.84, red: true },
    { y0: 2.05, y1: 2.60, r0: 0.85, r1: 0.77, red: false },
    { y0: 2.59, y1: 3.12, r0: 0.78, r1: 0.71, red: true },
    { y0: 3.11, y1: 3.60, r0: 0.72, r1: 0.66, red: false },
  ];
  for (let c = 0; c < towerCourses.length; c++) {
    const tc = towerCourses[c];
    const base = tc.red ? COL_TERRACOTTA : COL_LIMESTONE;
    const rim = tc.red ? COL_TERRACOTTA_RIM : COL_LIMESTONE_RIM;
    const rings: LoftRing[] = [
      { y: tc.y0, rx: tc.r0 * 0.985, rz: tc.r0 * 0.985 },
      { y: tc.y0 + 0.035, rx: tc.r0, rz: tc.r0 },
      { y: tc.y1 - 0.035, rx: tc.r1, rz: tc.r1 },
      { y: tc.y1, rx: tc.r1 * 0.985, rz: tc.r1 * 0.985 },
    ];
    parts.push(buildSculptedLoft(rings, 8, base, rim, { aoStrength: 0.26, metallicSpec: 0.10 }));
  }

  // Recessed glowing amber slit/porthole windows spiraling up the watchtower (6 windows)
  const winSpecs: readonly { y: number; ang: number; rTower: number }[] = [
    { y: 1.76, ang: 0.0, rTower: 0.86 },
    { y: 1.76, ang: (TAU * 1) / 3, rTower: 0.86 },
    { y: 1.76, ang: (TAU * 2) / 3, rTower: 0.86 },
    { y: 2.82, ang: Math.PI / 3, rTower: 0.74 },
    { y: 2.82, ang: Math.PI, rTower: 0.74 },
    { y: 2.82, ang: (Math.PI * 5) / 3, rTower: 0.74 },
  ];
  for (let w = 0; w < winSpecs.length; w++) {
    const ws = winSpecs[w];
    const sa = Math.sin(ws.ang);
    const ca = Math.cos(ws.ang);
    const wx = sa * (ws.rTower - 0.02);
    const wz = ca * (ws.rTower - 0.02);

    // Beveled dark-iron surround frame
    const frame = buildChamferedBeamGeo(0.24, 0.36, 0.10, 0.022, COL_IRON, COL_IRON_RIM, {
      metallicSpec: 0.36,
    });
    transformGeo(frame, wx, ws.y - 0.18, wz, 0, ws.ang, 0);
    parts.push(reBakeAfterTransform(frame, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.36 }));

    // Granite window sill
    const sill = buildChamferedBeamGeo(0.28, 0.055, 0.14, 0.015, COL_GRANITE, COL_GRANITE_RIM);
    transformGeo(sill, sa * (ws.rTower + 0.01), ws.y - 0.20, ca * (ws.rTower + 0.01), 0, ws.ang, 0);
    parts.push(reBakeAfterTransform(sill, COL_GRANITE, COL_GRANITE_RIM));

    // Glowing warm amber pane inset proudly just outside frame front
    const pane = buildChamferedBeamGeo(0.15, 0.25, 0.04, 0.012, [0.95, 0.88, 0.72], [1.0, 0.98, 0.88], {
      aoStrength: 0.06,
      metallicSpec: 0.0,
      decodeSrgb: false,
    });
    transformGeo(pane, sa * (ws.rTower + 0.025), ws.y - 0.125, ca * (ws.rTower + 0.025), 0, ws.ang, 0);
    winGlowParts.push(pane);
  }

  // 5. Flared forged-iron cornice & cantilevered octagonal balcony deck (y = 3.44..3.85m)
  const corbelCollar: LoftRing[] = [
    { y: 3.44, rx: 0.68, rz: 0.68 },
    { y: 3.60, rx: 0.92, rz: 0.92 },
    { y: 3.66, rx: 1.07, rz: 1.07 },
    { y: 3.80, rx: 1.08, rz: 1.08 },
    { y: 3.84, rx: 1.04, rz: 1.04 },
  ];
  parts.push(buildSculptedLoft(corbelCollar, 8, COL_GRANITE, COL_GRANITE_RIM, { aoStrength: 0.30, metallicSpec: 0.16 }));

  // 8 curved forged-iron scroll corbel brackets bracing the overhanging balcony
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const pts: [number, number, number][] = [
      [sa * 0.65, 3.22, ca * 0.65],
      [sa * 0.72, 3.38, ca * 0.72],
      [sa * 0.86, 3.52, ca * 0.86],
      [sa * 1.00, 3.63, ca * 1.00],
    ];
    parts.push(buildCurvedTubeGeo(pts, [0.036, 0.038, 0.034, 0.030], 6, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.42 }));
  }

  // Iron balcony rim band + 12 wrought-iron balustrade stanchions & twin handrails (y = 3.82..4.26m)
  parts.push(
    transformGeo(
      buildFacetedRingGeo(1.06, 0.032, 6, 8, COL_IRON, COL_IRON_RIM, {
        angleOffset: Math.PI / 8,
        metallicSpec: 0.44,
      }),
      0,
      3.80,
      0,
    ),
  );
  const stanchionCount = 12;
  for (let i = 0; i < stanchionCount; i++) {
    const a = (i / stanchionCount) * TAU;
    const sx = Math.sin(a) * 0.99;
    const sz = Math.cos(a) * 0.99;
    const postRings: LoftRing[] = [
      { y: 3.82, rx: 0.026, rz: 0.026 },
      { y: 3.88, rx: 0.019, rz: 0.019 },
      { y: 4.18, rx: 0.018, rz: 0.018 },
      { y: 4.24, rx: 0.028, rz: 0.028 }, // ball finial
      { y: 4.28, rx: 0.012, rz: 0.012 },
    ];
    parts.push(transformGeo(buildSculptedLoft(postRings, 6, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 }), sx, 0, sz));
  }
  // Mid & Top wrought-iron balustrade handrails
  parts.push(
    transformGeo(buildFacetedRingGeo(0.99, 0.018, 6, 12, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 }), 0, 4.02, 0),
  );
  parts.push(
    transformGeo(buildFacetedRingGeo(0.99, 0.024, 6, 12, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 }), 0, 4.23, 0),
  );

  // 6. Faceted copper-ribbed glass lantern gallery frame (y = 3.80..4.58m)
  const parapetRings: LoftRing[] = [
    { y: 3.80, rx: 0.67, rz: 0.67 },
    { y: 3.96, rx: 0.65, rz: 0.65 },
    { y: 4.00, rx: 0.68, rz: 0.68 },
  ];
  parts.push(buildSculptedLoft(parapetRings, 8, COL_VERDIGRIS, COL_VERDIGRIS_RIM, { metallicSpec: 0.30 }));

  // 8 dark-iron gallery mullions framing the glass lantern room
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const mx = Math.sin(a) * 0.61;
    const mz = Math.cos(a) * 0.61;
    const mullionRings: LoftRing[] = [
      { y: 3.98, rx: 0.026, rz: 0.026 },
      { y: 4.26, rx: 0.022, rz: 0.022 },
      { y: 4.56, rx: 0.026, rz: 0.026 },
    ];
    parts.push(transformGeo(buildSculptedLoft(mullionRings, 6, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 }), mx, 0, mz));
  }
  // Upper lantern cornice iron ring
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.64, 0.036, 6, 8, COL_IRON, COL_IRON_RIM, { angleOffset: Math.PI / 8, metallicSpec: 0.44 }),
      0,
      4.56,
      0,
    ),
  );

  // 7. Verdigris-copper ribbed ogee dome cupola & gilded lightning spire (y = 4.56..5.40m)
  const cupolaRings: LoftRing[] = [
    { y: 4.56, rx: 0.68, rz: 0.68 },
    { y: 4.68, rx: 0.64, rz: 0.64 },
    { y: 4.86, rx: 0.50, rz: 0.50 },
    { y: 5.02, rx: 0.30, rz: 0.30 },
    { y: 5.14, rx: 0.14, rz: 0.14 },
  ];
  parts.push(buildSculptedLoft(cupolaRings, 8, COL_VERDIGRIS, COL_VERDIGRIS_RIM, { aoStrength: 0.24, metallicSpec: 0.34 }));

  // 8 proud gilded-brass standing-seam ribs arching over the verdigris dome
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ribPts: [number, number, number][] = [
      [sa * 0.69, 4.57, ca * 0.69],
      [sa * 0.65, 4.70, ca * 0.65],
      [sa * 0.51, 4.87, ca * 0.51],
      [sa * 0.31, 5.03, ca * 0.31],
      [sa * 0.14, 5.14, ca * 0.14],
    ];
    parts.push(buildCurvedTubeGeo(ribPts, [0.022, 0.020, 0.018, 0.016, 0.014], 5, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.46 }));
  }

  // Ventilator orb & gilded lightning spire reaching y = 5.40m
  const spireRings: LoftRing[] = [
    { y: 5.12, rx: 0.12, rz: 0.12 },
    { y: 5.18, rx: 0.14, rz: 0.14 },
    { y: 5.24, rx: 0.08, rz: 0.08 },
    { y: 5.30, rx: 0.032, rz: 0.032 },
    { y: 5.40, rx: 0.008, rz: 0.008 },
  ];
  parts.push(buildSculptedLoft(spireRings, 8, COL_BRASS, COL_BRASS_RIM, { aoStrength: 0.16, metallicSpec: 0.50 }));

  const lighthouseStatic = clampGeoMinY(mergeSculptedGeos(parts), 0);
  const lighthouseWindowsGlow = mergeSculptedGeos(winGlowParts);
  const lighthouseGlass = buildLighthouseGlassCylinderGeo(0.585, 3.98, 4.54, 8);

  // 8. Rotating Fresnel-lens brass gimbal & glowing golden optics (centered at beaconPivot local y = 0)
  const beaconFrameParts: THREE.BufferGeometry[] = [];
  const gimbalBase: LoftRing[] = [
    { y: -0.24, rx: 0.24, rz: 0.24 },
    { y: -0.18, rx: 0.28, rz: 0.28 },
    { y: -0.14, rx: 0.22, rz: 0.22 },
  ];
  beaconFrameParts.push(buildSculptedLoft(gimbalBase, 8, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 }));
  const gimbalCap: LoftRing[] = [
    { y: 0.14, rx: 0.22, rz: 0.22 },
    { y: 0.18, rx: 0.26, rz: 0.26 },
    { y: 0.23, rx: 0.16, rz: 0.16 },
  ];
  beaconFrameParts.push(buildSculptedLoft(gimbalCap, 8, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 }));
  // Twin brass Fresnel bullseye bezel rings facing +Z and -Z
  for (let side = -1; side <= 1; side += 2) {
    const bezel = buildFacetedRingGeo(0.16, 0.026, 6, 12, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.50 });
    transformGeo(bezel, 0, 0, side * 0.24, Math.PI * 0.5, 0, 0);
    beaconFrameParts.push(reBakeAfterTransform(bezel, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.50 }));
  }
  const lighthouseBeaconFrame = mergeSculptedGeos(beaconFrameParts);

  // Glowing golden Fresnel-lens optical drum & twin bullseyes (linear vertex colors in [0, 1])
  const lensParts: THREE.BufferGeometry[] = [];
  const coreDrum: LoftRing[] = [
    { y: -0.15, rx: 0.18, rz: 0.18 },
    { y: -0.06, rx: 0.22, rz: 0.25 },
    { y: 0.06, rx: 0.22, rz: 0.25 },
    { y: 0.15, rx: 0.18, rz: 0.18 },
  ];
  lensParts.push(
    buildSculptedLoft(coreDrum, 8, [0.94, 0.90, 0.78], [1.0, 1.0, 0.92], {
      aoStrength: 0.06,
      metallicSpec: 0.10,
      decodeSrgb: false,
    }),
  );
  for (let side = -1; side <= 1; side += 2) {
    const bullseye: LoftRing[] = [
      { y: 0.0, rx: 0.145, rz: 0.145 },
      { y: 0.05, rx: 0.11, rz: 0.11 },
      { y: 0.08, rx: 0.05, rz: 0.05 },
    ];
    const bGeo = buildSculptedLoft(bullseye, 8, [0.98, 0.94, 0.82], [1.0, 1.0, 0.96], {
      aoStrength: 0.04,
      metallicSpec: 0.08,
      decodeSrgb: false,
    });
    transformGeo(bGeo, 0, 0, side * 0.22, side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0, 0);
    lensParts.push(bGeo);
  }
  const lighthouseBeaconLens = mergeSculptedGeos(lensParts);

  // Twin opposing conical sweep beams (length 4.6m each along +Z and -Z)
  const lighthouseBeamPosZ = buildBeaconBeamConeGeo(0.15, 0.96, 4.6, 0.28, 1, 16, 10);
  const lighthouseBeamNegZ = buildBeaconBeamConeGeo(0.15, 0.96, 4.6, 0.28, -1, 16, 10);

  return {
    lighthouseStatic,
    lighthouseWindowsGlow,
    lighthouseGlass,
    lighthouseBeaconFrame,
    lighthouseBeaconLens,
    lighthouseBeamPosZ,
    lighthouseBeamNegZ,
  };
}

// ----------------------------------------------------------------------------
// 5B. Sky-Citadel Mooring Pylon (`sky_mooring_pylon`, h ~ 4.50m)
// ----------------------------------------------------------------------------

function buildSkyMooringPylonGeos(): Pick<
  SharedWayfarerGeos,
  | 'pylonStatic'
  | 'pylonVane'
  | 'pylonPennant'
  | 'pylonHaloFrame'
  | 'pylonHaloNodes'
  | 'pylonHaloAura'
  | 'pylonCrystal'
> {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Stepped octagonal carved sky-marble pedestal (y = 0.00..1.08m, minY = 0.000)
  const pedRings: LoftRing[] = [
    { y: 0.0, rx: 1.16, rz: 1.16 },
    { y: 0.12, rx: 1.12, rz: 1.12 },
    { y: 0.26, rx: 1.00, rz: 1.00 },
    { y: 0.30, rx: 0.84, rz: 0.84 },
    { y: 0.94, rx: 0.66, rz: 0.66 },
    { y: 1.00, rx: 0.74, rz: 0.74 },
    { y: 1.08, rx: 0.60, rz: 0.60 },
  ];
  parts.push(buildSculptedLoft(pedRings, 8, COL_SKY_MARBLE, COL_SKY_MARBLE_RIM, { aoStrength: 0.24, metallicSpec: 0.18 }));

  // Recessed darker ashlar plinth band cleanly outside step seam
  const ashlarBand: LoftRing[] = [
    { y: 0.34, rx: 0.85, rz: 0.85 },
    { y: 0.50, rx: 0.81, rz: 0.81 },
    { y: 0.54, rx: 0.77, rz: 0.77 },
  ];
  parts.push(buildSculptedLoft(ashlarBand, 8, COL_SKY_MARBLE_SHADE, COL_SKY_MARBLE_SHADE_RIM, { aoStrength: 0.26 }));

  // Proud gilded antique-brass molding rings (cleanly outside the marble so zero clipping)
  parts.push(
    transformGeo(
      buildFacetedRingGeo(1.07, 0.038, 6, 8, COL_BRASS, COL_BRASS_RIM, { angleOffset: Math.PI / 8, metallicSpec: 0.48 }),
      0,
      0.27,
      0,
    ),
  );
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.81, 0.036, 6, 8, COL_BRASS, COL_BRASS_RIM, { angleOffset: Math.PI / 8, metallicSpec: 0.48 }),
      0,
      0.99,
      0,
    ),
  );

  // 4 flared antique-brass flying-buttress ribs grounded flush at y = 0.000
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Bronze foot shoe at y = 0.000
    const shoe = buildChamferedBeamGeo(0.20, 0.14, 0.26, 0.03, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.40 });
    transformGeo(shoe, sa * 1.12, 0.0, ca * 1.12, 0, a, 0);
    parts.push(reBakeAfterTransform(shoe, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.40 }));

    // Sweeping antique-brass flying buttress rib cleanly outside the marble pedestal
    const ribPts: [number, number, number][] = [
      [sa * 1.14, 0.08, ca * 1.14],
      [sa * 1.06, 0.42, ca * 1.06],
      [sa * 0.88, 0.82, ca * 0.88],
      [sa * 0.66, 1.06, ca * 0.66],
      [sa * 0.50, 1.24, ca * 0.50],
    ];
    parts.push(
      buildCurvedTubeGeo(ribPts, [0.068, 0.058, 0.052, 0.044, 0.034], 6, COL_BRASS, COL_BRASS_RIM, {
        metallicSpec: 0.48,
      }),
    );
  }

  // 2. Fluted sky-marble spire shaft (y = 1.05..3.46m)
  const shaftRings: FlutedRing[] = [
    { y: 1.05, rx: 0.50, rz: 0.50, fluteAmp: 0.07 },
    { y: 1.65, rx: 0.44, rz: 0.44, fluteAmp: 0.08 },
    { y: 2.35, rx: 0.36, rz: 0.36, fluteAmp: 0.08 },
    { y: 3.00, rx: 0.29, rz: 0.29, fluteAmp: 0.07 },
    { y: 3.44, rx: 0.24, rz: 0.24, fluteAmp: 0.04 },
  ];
  parts.push(
    buildFlutedLoftGeo(shaftRings, 16, 8, COL_SKY_MARBLE, COL_SKY_MARBLE_RIM, {
      aoStrength: 0.24,
      metallicSpec: 0.18,
    }),
  );

  // 3 proud antique-brass collar bands wrapping cleanly outside the fluted marble spire shaft
  const collars: readonly [number, number][] = [
    [1.56, 0.515],
    [2.26, 0.435],
    [2.96, 0.365],
  ];
  for (let c = 0; c < collars.length; c++) {
    const [cy, cr] = collars[c];
    parts.push(
      transformGeo(buildFacetedRingGeo(cr, 0.036, 6, 16, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 }), 0, cy, 0),
    );
  }

  // 4 burnished-bronze airship docking cleats mounted around the y = 1.56 collar
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Outward stem + twin horned mooring bollard tips
    const cleatPts: [number, number, number][] = [
      [sa * 0.46, 1.56, ca * 0.46],
      [sa * 0.62, 1.58, ca * 0.62],
      [sa * 0.70, 1.69, ca * 0.70],
    ];
    parts.push(buildCurvedTubeGeo(cleatPts, [0.042, 0.036, 0.024], 6, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.42 }));
    // Hanging bronze mooring ring
    const ring = buildFacetedRingGeo(0.085, 0.018, 5, 10, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.44 });
    transformGeo(ring, sa * 0.62, 1.48, ca * 0.62, Math.PI * 0.5, a, 0);
    parts.push(reBakeAfterTransform(ring, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.44 }));
  }

  // 3. Twin cantilevered ornate brass cross-arms (x = +-0.32 -> +-1.16, y = 2.65m) + scroll struts
  for (let side = -1; side <= 1; side += 2) {
    // Horizontal tapered brass cross-arm
    const armPts: [number, number, number][] = [
      [side * 0.28, 2.65, 0],
      [side * 0.62, 2.66, 0],
      [side * 0.96, 2.67, 0],
      [side * 1.18, 2.68, 0],
    ];
    parts.push(
      buildCurvedTubeGeo(armPts, [0.056, 0.046, 0.038, 0.028], 6, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 }),
    );
    // Curved underside scroll brace strut back into spire shaft
    const bracePts: [number, number, number][] = [
      [side * 0.36, 2.18, 0],
      [side * 0.58, 2.34, 0],
      [side * 0.84, 2.52, 0],
      [side * 1.02, 2.65, 0],
    ];
    parts.push(
      buildCurvedTubeGeo(bracePts, [0.034, 0.028, 0.026, 0.024], 5, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.42 }),
    );
    // Vertical brass wind-vane spindle pin at arm tip (x = +-1.14, y = 2.68..2.80)
    const pinRings: LoftRing[] = [
      { y: 2.66, rx: 0.036, rz: 0.036 },
      { y: 2.74, rx: 0.020, rz: 0.020 },
      { y: 2.82, rx: 0.014, rz: 0.014 },
    ];
    parts.push(transformGeo(buildSculptedLoft(pinRings, 6, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.50 }), side * 1.14, 0, 0));

    // Brass pennant hanger ring + short crossbar beneath cantilevered arm (x = +-0.74, y = 2.55m)
    const barPts: [number, number, number][] = [
      [side * 0.54, 2.55, 0],
      [side * 0.74, 2.55, 0],
      [side * 0.94, 2.55, 0],
    ];
    parts.push(buildCurvedTubeGeo(barPts, [0.018, 0.020, 0.018], 5, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 }));
    for (let rOff = -0.14; rOff <= 0.14; rOff += 0.28) {
      const hRing = buildFacetedRingGeo(0.036, 0.010, 5, 8, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 });
      transformGeo(hRing, side * 0.74 + rOff, 2.60, 0, Math.PI * 0.5, 0, 0);
      parts.push(reBakeAfterTransform(hRing, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 }));
    }
  }

  // 4. Ornate gilded spire crown & 4-pronged brass crystal cradle (y = 3.40..3.68m)
  const crownRings: LoftRing[] = [
    { y: 3.38, rx: 0.28, rz: 0.28 },
    { y: 3.48, rx: 0.34, rz: 0.34 },
    { y: 3.58, rx: 0.22, rz: 0.22 },
    { y: 3.64, rx: 0.12, rz: 0.12 },
  ];
  parts.push(buildSculptedLoft(crownRings, 8, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.50 }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const prongPts: [number, number, number][] = [
      [sa * 0.22, 3.48, ca * 0.22],
      [sa * 0.34, 3.62, ca * 0.34],
      [sa * 0.28, 3.78, ca * 0.28],
    ];
    parts.push(buildCurvedTubeGeo(prongPts, [0.032, 0.026, 0.016], 5, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.50 }));
  }

  const pylonStatic = clampGeoMinY(mergeSculptedGeos(parts), 0);

  // 5. Articulated brass arrow-and-feather wind-vane (local origin at spindle pivot)
  const vaneParts: THREE.BufferGeometry[] = [];
  // Central brass hub & horizontal shaft pointing along +Z
  const hubRings: LoftRing[] = [
    { y: -0.04, rx: 0.036, rz: 0.036 },
    { y: 0.0, rx: 0.044, rz: 0.044 },
    { y: 0.04, rx: 0.032, rz: 0.032 },
  ];
  vaneParts.push(buildSculptedLoft(hubRings, 6, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.50 }));

  const shaftPts: [number, number, number][] = [
    [0, 0, -0.34],
    [0, 0, 0.0],
    [0, 0, 0.34],
  ];
  vaneParts.push(buildCurvedTubeGeo(shaftPts, [0.015, 0.018, 0.015], 5, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.50 }));

  // Faceted spearhead arrow tip at +Z
  const arrowRings: LoftRing[] = [
    { y: 0.0, rx: 0.018, rz: 0.056 },
    { y: 0.05, rx: 0.022, rz: 0.072 },
    { y: 0.17, rx: 0.008, rz: 0.010 },
  ];
  const arrowTip = buildSculptedLoft(arrowRings, 6, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.52 });
  transformGeo(arrowTip, 0, 0, 0.26, Math.PI * 0.5, 0, 0);
  vaneParts.push(reBakeAfterTransform(arrowTip, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.52 }));

  // Sculpted triple-notched feather tail fin at -Z
  const fin = buildChamferedBeamGeo(0.026, 0.16, 0.24, 0.008, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 });
  transformGeo(fin, 0, -0.08, -0.26);
  vaneParts.push(reBakeAfterTransform(fin, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 }));

  const pylonVane = mergeSculptedGeos(vaneParts);

  // 6. Draped crimson-gold heraldic pennant (`16x6` = 119 indexed verts)
  const pylonPennant = buildPennantClothGeo(0.38, 1.04, 16, 6);

  // 7. Rotating beveled brass octagonal docking halo + 4 inlaid azure crystal nodes + GLSL energy band
  const haloFrameParts: THREE.BufferGeometry[] = [];
  haloFrameParts.push(
    buildFacetedRingGeo(0.68, 0.044, 6, 8, COL_BRASS, COL_BRASS_RIM, {
      angleOffset: Math.PI / 8,
      yScale: 1.25,
      metallicSpec: 0.50,
    }),
  );
  haloFrameParts.push(
    buildFacetedRingGeo(0.56, 0.020, 5, 8, COL_BRONZE, COL_BRONZE_RIM, {
      angleOffset: Math.PI / 8,
      yScale: 1.1,
      metallicSpec: 0.44,
    }),
  );
  const pylonHaloFrame = mergeSculptedGeos(haloFrameParts);

  const haloNodeParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const nodeRings: LoftRing[] = [
      { y: -0.065, rx: 0.012, rz: 0.012 },
      { y: 0.0, rx: 0.056, rz: 0.056 },
      { y: 0.065, rx: 0.012, rz: 0.012 },
    ];
    const node = buildSculptedLoft(nodeRings, 6, [0.80, 0.94, 1.0], [1.0, 1.0, 1.0], {
      aoStrength: 0.06,
      metallicSpec: 0.14,
      decodeSrgb: false,
    });
    haloNodeParts.push(transformGeo(node, Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68));
  }
  const pylonHaloNodes = mergeSculptedGeos(haloNodeParts);
  const pylonHaloAura = buildLeylineAnnulusGeo(0.35, 0.65, 32);

  // 8. Hovering double-terminated faceted azure docking crystal (centered at crystalPivot y = 3.92 -> apex ~4.50m)
  const crystalRings: LoftRing[] = [
    { y: -0.30, rx: 0.012, rz: 0.012 },
    { y: -0.14, rx: 0.135, rz: 0.135 },
    { y: 0.04, rx: 0.165, rz: 0.165 },
    { y: 0.24, rx: 0.115, rz: 0.115 },
    { y: 0.48, rx: 0.012, rz: 0.012 },
  ];
  const pylonCrystal = buildSculptedLoft(crystalRings, 6, [0.76, 0.92, 1.0], [1.0, 1.0, 1.0], {
    aoStrength: 0.08,
    metallicSpec: 0.22,
    decodeSrgb: false,
  });

  return {
    pylonStatic,
    pylonVane,
    pylonPennant,
    pylonHaloFrame,
    pylonHaloNodes,
    pylonHaloAura,
    pylonCrystal,
  };
}

// ----------------------------------------------------------------------------
// 5C. Lantern Bridge Archway (`lantern_bridge_arch`, span ~3.8m, h ~ 3.40m)
// ----------------------------------------------------------------------------

function buildLanternBridgeArchGeos(): Pick<
  SharedWayfarerGeos,
  'bridgeStatic' | 'bridgeLanternFrame' | 'bridgeLanternPaper'
> {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Twin battered granite bridge buttresses at x = +-1.48 (flush at y = 0.000)
  for (let side = -1; side <= 1; side += 2) {
    const px = side * 1.48;

    // Angled cutwater footing plinth (wider along Z with front/back cutwater crests, y = 0.00..0.34)
    const cutwaterRings: LoftRing[] = [
      { y: 0.0, rx: 0.42, rz: 0.46, frontCrest: 0.14, backCrest: 0.14 },
      { y: 0.24, rx: 0.39, rz: 0.43, frontCrest: 0.12, backCrest: 0.12 },
      { y: 0.34, rx: 0.35, rz: 0.39, frontCrest: 0.08, backCrest: 0.08 },
    ];
    parts.push(
      transformGeo(
        buildSculptedLoft(cutwaterRings, 8, COL_MOSS_GRANITE, COL_MOSS_GRANITE_RIM, { aoStrength: 0.32 }),
        px,
        0,
        0,
      ),
    );

    // Battered mossy-granite lower pier (y = 0.32..0.96)
    const lowerPierRings: LoftRing[] = [
      { y: 0.32, rx: 0.35, rz: 0.40, frontCrest: 0.04, backCrest: 0.04 },
      { y: 0.64, rx: 0.32, rz: 0.37 },
      { y: 0.96, rx: 0.30, rz: 0.35 },
    ];
    parts.push(
      transformGeo(buildSculptedLoft(lowerPierRings, 8, COL_GRANITE, COL_GRANITE_RIM, { aoStrength: 0.28 }), px, 0, 0),
    );

    // Upper dressed granite pier shaft (y = 0.94..1.52)
    const upperPierRings: LoftRing[] = [
      { y: 0.94, rx: 0.32, rz: 0.37 },
      { y: 1.00, rx: 0.29, rz: 0.34 },
      { y: 1.50, rx: 0.28, rz: 0.33 },
    ];
    parts.push(
      transformGeo(buildSculptedLoft(upperPierRings, 8, COL_GRANITE, COL_GRANITE_RIM, { aoStrength: 0.26 }), px, 0, 0),
    );

    // Overhanging beveled granite pier capstone (y = 1.48..1.66)
    parts.push(
      transformGeo(buildChamferedBeamGeo(0.72, 0.18, 0.78, 0.04, COL_GRANITE, COL_GRANITE_RIM), px, 1.48, 0),
    );

    // Vertical chamfered dark-oak ridge-cap finial post rising from capstone to y = 3.16m
    parts.push(
      transformGeo(buildChamferedBeamGeo(0.22, 1.56, 0.22, 0.032, COL_OAK_DARK, COL_OAK_DARK_RIM), px, 1.62, 0),
    );
    // Forged-iron collar bands on the vertical timber posts
    for (let b = 0; b < 2; b++) {
      parts.push(
        transformGeo(
          buildChamferedBeamGeo(0.25, 0.065, 0.25, 0.018, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.42 }),
          px,
          1.84 + b * 0.86,
          0,
        ),
      );
    }
    // Antique-bronze tiered finial cap crowning each post (y = 3.16..3.40m)
    const capRings: LoftRing[] = [
      { y: 3.16, rx: 0.155, rz: 0.155 },
      { y: 3.22, rx: 0.175, rz: 0.175 },
      { y: 3.28, rx: 0.11, rz: 0.11 },
      { y: 3.34, rx: 0.065, rz: 0.065 },
      { y: 3.40, rx: 0.014, rz: 0.014 },
    ];
    parts.push(
      transformGeo(buildSculptedLoft(capRings, 8, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.46 }), px, 0, 0),
    );
  }

  // 2. Sweeping laminated dark-oak structural arch ribs (front z = +0.20, back z = -0.20)
  const archSpanX = 1.42;
  const archBaseY = 1.56;
  const archRise = 1.24; // apex at y = 2.80
  for (let rzSign = -1; rzSign <= 1; rzSign += 2) {
    const zPos = rzSign * 0.20;
    const archPts: [number, number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const ang = lerp(Math.PI, 0, t);
      archPts.push([Math.cos(ang) * archSpanX, archBaseY + Math.sin(ang) * archRise, zPos]);
    }
    parts.push(
      buildCurvedTubeGeo(archPts, [0.095, 0.088, 0.084, 0.082, 0.084, 0.088, 0.095], 6, COL_OAK_AGED, COL_OAK_AGED_RIM, {
        metallicSpec: 0.14,
      }),
    );
  }
  // 5 oak cross-tie purlin dowels linking the front & back arch ribs
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const ang = lerp(Math.PI, 0, t);
    const tx = Math.cos(ang) * archSpanX;
    const ty = archBaseY + Math.sin(ang) * archRise;
    const dowel = buildChamferedBeamGeo(0.08, 0.08, 0.48, 0.018, COL_OAK_DARK, COL_OAK_DARK_RIM);
    transformGeo(dowel, tx, ty - 0.04, 0);
    parts.push(dowel);
  }

  // 3. 11 interlocking wedged granite arch voussoirs curving along the arch extrados + raised keystone medallion
  const voussoirCount = 11;
  const voussoirRX = 1.46;
  const voussoirRY = archRise + 0.09;
  for (let i = 0; i < voussoirCount; i++) {
    const t = (i + 0.5) / voussoirCount;
    const ang = lerp(Math.PI * 0.94, Math.PI * 0.06, t);
    const isKeystone = i === 5;
    const vx = Math.cos(ang) * voussoirRX;
    const vy = archBaseY + Math.sin(ang) * voussoirRY;
    // Align each wedged stone along the exact ellipse outward normal
    const tiltZ = Math.atan2(Math.sin(ang) * voussoirRX, Math.cos(ang) * voussoirRY) - Math.PI * 0.5;

    // Widened ~25%+ tangentially and subtly tapered intrados -> extrados to wedge cleanly together
    const wBot = isKeystone ? 0.325 : 0.285;
    const wTop = isKeystone ? 0.400 : 0.355;
    const h = isKeystone ? 0.31 : 0.23;
    const d = isKeystone ? 0.54 : 0.46;
    const block = buildChamferedVoussoirGeo(wBot, wTop, h, d, 0.024, COL_GRANITE, COL_GRANITE_RIM);
    transformGeo(block, vx, vy, 0, 0, 0, tiltZ);
    parts.push(reBakeAfterTransform(block, COL_GRANITE, COL_GRANITE_RIM));

    if (isKeystone) {
      // Raised bronze rosette medallions on both front & back keystone faces
      for (let fs = -1; fs <= 1; fs += 2) {
        const rosetteRings: LoftRing[] = [
          { y: 0.0, rx: 0.095, rz: 0.095 },
          { y: 0.032, rx: 0.078, rz: 0.078 },
          { y: 0.052, rx: 0.036, rz: 0.036 },
        ];
        const ros = buildSculptedLoft(rosetteRings, 8, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 });
        transformGeo(ros, vx, vy, fs * 0.27, fs > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0, 0);
        parts.push(reBakeAfterTransform(ros, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.48 }));
      }
    }
  }

  // 4. Peaked sculpted dark-oak rooflet, sweeping upturned ridge beam, carved central king-post &
  //    twin sculpted diagonal oak knee-braces tying arch haunches & keystone cleanly into rooflet
  // Twin horizontal eave tie beams spanning across both posts (x = -1.86..+1.86)
  for (let ez = -1; ez <= 1; ez += 2) {
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(3.72, 0.11, 0.14, 0.022, COL_OAK_DARK, COL_OAK_DARK_RIM),
        0,
        2.94,
        ez * 0.34,
      ),
    );
  }
  // Twin sloped pitched rooflet eaves panels (front & back, world-lit!)
  for (let ez = -1; ez <= 1; ez += 2) {
    const slope = buildChamferedBeamGeo(3.80, 0.075, 0.52, 0.018, COL_CEDAR_TRIM, COL_CEDAR_TRIM_RIM);
    transformGeo(slope, 0, 3.09, ez * 0.22, ez * 0.42, 0, 0);
    parts.push(reBakeAfterTransform(slope, COL_CEDAR_TRIM, COL_CEDAR_TRIM_RIM));
  }
  // Sweeping curved ridge beam with subtle upturned eaves tips (y = 3.24..3.32m)
  const ridgePts: [number, number, number][] = [
    [-1.92, 3.31, 0],
    [-1.40, 3.24, 0],
    [0.0, 3.25, 0],
    [1.40, 3.24, 0],
    [1.92, 3.31, 0],
  ];
  parts.push(buildCurvedTubeGeo(ridgePts, [0.048, 0.064, 0.072, 0.064, 0.048], 6, COL_OAK_DARK, COL_OAK_DARK_RIM));

  // Short carved central king-post rising from the bronze-rosette keystone crown into rooflet ridge underside
  const kingPostRings: LoftRing[] = [
    { y: 2.97, rx: 0.120, rz: 0.125 }, // flared plinth seated into keystone crown (clear of +-0.27 rosettes)
    { y: 3.03, rx: 0.108, rz: 0.112 },
    { y: 3.06, rx: 0.078, rz: 0.082 }, // carved concave waist
    { y: 3.12, rx: 0.076, rz: 0.080 },
    { y: 3.16, rx: 0.112, rz: 0.104 }, // flared saddle capital under rooflet peak
    { y: 3.22, rx: 0.104, rz: 0.066 }, // tenon engaged cleanly into ridge beam underside
  ];
  parts.push(
    buildSculptedLoft(kingPostRings, 8, COL_OAK_AGED, COL_OAK_AGED_RIM, {
      aoStrength: 0.28,
      metallicSpec: 0.14,
    }),
  );
  // Antique-bronze carved waist collar band echoing the keystone rosette
  parts.push(
    transformGeo(
      buildFacetedRingGeo(0.094, 0.016, 6, 8, COL_BRONZE, COL_BRONZE_RIM, {
        angleOffset: Math.PI / 8,
        yScale: 1.25,
        metallicSpec: 0.46,
      }),
      0,
      3.09,
      0,
    ),
  );

  // Twin sculpted diagonal oak knee-braces rising from arch haunches up into the rooflet underside
  for (let side = -1; side <= 1; side += 2) {
    const kneePts: [number, number, number][] = [
      [side * 0.98, 2.54, 0], // mortised solidly into the granite/oak arch haunch
      [side * 1.13, 2.77, 0], // gentle concave carpentry sweep across open spandrel
      [side * 1.27, 2.97, 0],
      [side * 1.40, 3.15, 0], // engaged cleanly into rooflet underside & post-ridge junction
    ];
    parts.push(
      buildCurvedTubeGeo(kneePts, [0.066, 0.056, 0.056, 0.054], 6, COL_OAK_AGED, COL_OAK_AGED_RIM, {
        aoStrength: 0.26,
        metallicSpec: 0.14,
      }),
    );
    // Forged-iron carpentry strap collar around knee-brace mid-span
    const strap = buildFacetedRingGeo(0.062, 0.012, 5, 6, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 });
    transformGeo(strap, side * 1.20, 2.87, 0, 0, 0, -side * 0.60);
    parts.push(reBakeAfterTransform(strap, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 }));

    // Transverse dark-oak eave tie-bolster joining each vertical post to front/back eave beams
    parts.push(
      transformGeo(
        buildChamferedBeamGeo(0.16, 0.09, 0.72, 0.018, COL_OAK_DARK, COL_OAK_DARK_RIM),
        side * 1.48,
        2.94,
        0,
      ),
    );
  }

  // Curved antique-bronze lantern mounting brackets at x = +-0.88, y = 2.38..2.62m
  for (let side = -1; side <= 1; side += 2) {
    const bx = side * 0.88;
    const brkPts: [number, number, number][] = [
      [side * 1.18, 2.52, 0],
      [side * 1.04, 2.56, 0],
      [bx, 2.48, 0],
      [bx, 2.38, 0],
    ];
    parts.push(buildCurvedTubeGeo(brkPts, [0.028, 0.024, 0.022, 0.018], 5, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.46 }));
  }

  const bridgeStatic = clampGeoMinY(mergeSculptedGeos(parts), 0);

  // 5. Suspended Bronze-and-Amber Paper Festival Lantern (local pivot at y = 0, hangs down to -0.76m)
  const lfParts: THREE.BufferGeometry[] = [];
  // 3 sculpted bronze chain links (y = 0..-0.18)
  for (let c = 0; c < 3; c++) {
    const link = buildFacetedRingGeo(0.032, 0.009, 5, 8, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.46 });
    transformGeo(link, 0, -0.03 - c * 0.055, 0, Math.PI * 0.5, c % 2 === 0 ? 0 : Math.PI * 0.5, 0);
    lfParts.push(reBakeAfterTransform(link, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.46 }));
  }
  // Tiered hexagonal antique-bronze lantern crown hood (y = -0.17..-0.28)
  const lHoodRings: LoftRing[] = [
    { y: -0.28, rx: 0.185, rz: 0.185 },
    { y: -0.23, rx: 0.125, rz: 0.125 },
    { y: -0.18, rx: 0.058, rz: 0.058 },
    { y: -0.16, rx: 0.026, rz: 0.026 },
  ];
  lfParts.push(buildSculptedLoft(lHoodRings, 6, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.46 }));

  // 6 slender curved bronze rib cages around the paper body (y = -0.26..-0.58)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ribPts: [number, number, number][] = [
      [sa * 0.145, -0.27, ca * 0.145],
      [sa * 0.188, -0.37, ca * 0.188],
      [sa * 0.184, -0.47, ca * 0.184],
      [sa * 0.135, -0.57, ca * 0.135],
    ];
    lfParts.push(buildCurvedTubeGeo(ribPts, [0.011, 0.012, 0.012, 0.011], 5, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.46 }));
  }
  // Bottom bronze collar (y = -0.56..-0.62)
  const lBotRings: LoftRing[] = [
    { y: -0.62, rx: 0.072, rz: 0.072 },
    { y: -0.59, rx: 0.145, rz: 0.145 },
    { y: -0.56, rx: 0.135, rz: 0.135 },
  ];
  lfParts.push(buildSculptedLoft(lBotRings, 6, COL_BRONZE, COL_BRONZE_RIM, { metallicSpec: 0.46 }));

  // Sculpted crimson-gold silk hanging tassel (y = -0.62..-0.76)
  const tasselRings: LoftRing[] = [
    { y: -0.76, rx: 0.036, rz: 0.036 },
    { y: -0.69, rx: 0.028, rz: 0.028 },
    { y: -0.64, rx: 0.018, rz: 0.018 },
    { y: -0.61, rx: 0.026, rz: 0.026 },
  ];
  lfParts.push(buildSculptedLoft(tasselRings, 6, COL_TASSEL_CRIMSON, COL_TASSEL_RIM, { aoStrength: 0.18 }));

  const bridgeLanternFrame = mergeSculptedGeos(lfParts);

  // Ribbed hexagonal glowing amber-gold paper lantern body (linear vertex colors in [0, 1])
  const paperRings: LoftRing[] = [
    { y: -0.57, rx: 0.122, rz: 0.122 },
    { y: -0.49, rx: 0.168, rz: 0.168 },
    { y: -0.42, rx: 0.178, rz: 0.178 },
    { y: -0.35, rx: 0.172, rz: 0.172 },
    { y: -0.27, rx: 0.132, rz: 0.132 },
  ];
  const bridgeLanternPaper = buildSculptedLoft(paperRings, 6, [0.92, 0.86, 0.72], [1.0, 0.98, 0.90], {
    aoStrength: 0.08,
    metallicSpec: 0.04,
    decodeSrgb: false,
  });

  return {
    bridgeStatic,
    bridgeLanternFrame,
    bridgeLanternPaper,
  };
}

// ----------------------------------------------------------------------------
// 5D. Wayfarer Camp Pavilion (`wayfarer_camp_pavilion`, h ~ 2.75m, minY = 0.000)
// ----------------------------------------------------------------------------

function buildWayfarerCampPavilionGeos(): Pick<
  SharedWayfarerGeos,
  | 'pavilionStatic'
  | 'pavilionCanopy'
  | 'pavilionEmberBed'
  | 'pavilionFlameTongues'
  | 'pavilionEmberSpark'
> {
  const parts: THREE.BufferGeometry[] = [];

  // Pavilion layout: shelter centered at (-0.46, -0.28); campfire cleanly outside at (+0.98, +0.62)
  const pavCX = -0.46;
  const pavCZ = -0.28;
  const postX0 = -1.28;
  const postX1 = 0.36;
  const postZ0 = -0.92;
  const postZ1 = 0.36;
  const eaveH = 2.04;
  const ridgeH = 2.62;

  // 1. 4 chamfered oak corner support posts + iron foot ferrules flush at y = 0.000
  const cornerPosts: readonly [number, number][] = [
    [postX0, postZ0],
    [postX1, postZ0],
    [postX0, postZ1],
    [postX1, postZ1],
  ];
  for (let i = 0; i < cornerPosts.length; i++) {
    const [px, pz] = cornerPosts[i];
    // Forged-iron ground ferrule seated flush at y = 0.000
    const ferruleRings: LoftRing[] = [
      { y: 0.0, rx: 0.072, rz: 0.072 },
      { y: 0.14, rx: 0.064, rz: 0.064 },
      { y: 0.18, rx: 0.056, rz: 0.056 },
    ];
    parts.push(transformGeo(buildSculptedLoft(ferruleRings, 8, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.42 }), px, 0, pz));

    // Chamfered oak support post (y = 0.12..2.06)
    const postRings: LoftRing[] = [
      { y: 0.12, rx: 0.056, rz: 0.056 },
      { y: 1.10, rx: 0.052, rz: 0.052 },
      { y: eaveH, rx: 0.050, rz: 0.050 },
      { y: eaveH + 0.06, rx: 0.036, rz: 0.036 },
    ];
    parts.push(transformGeo(buildSculptedLoft(postRings, 8, COL_OAK_AGED, COL_OAK_AGED_RIM), px, 0, pz));
  }

  // 2 tall center gable ridge posts (y = 0.00..2.75m) with finials
  const ridgePostsX = [postX0, postX1];
  for (let i = 0; i < ridgePostsX.length; i++) {
    const px = ridgePostsX[i];
    const ferruleRings: LoftRing[] = [
      { y: 0.0, rx: 0.080, rz: 0.080 },
      { y: 0.16, rx: 0.070, rz: 0.070 },
    ];
    parts.push(transformGeo(buildSculptedLoft(ferruleRings, 8, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.42 }), px, 0, pavCZ));

    const rPostRings: LoftRing[] = [
      { y: 0.14, rx: 0.062, rz: 0.062 },
      { y: 1.40, rx: 0.056, rz: 0.056 },
      { y: ridgeH, rx: 0.052, rz: 0.052 },
      { y: 2.68, rx: 0.062, rz: 0.062 },
      { y: 2.75, rx: 0.016, rz: 0.016 }, // turned oak finial reaches 2.75m
    ];
    parts.push(transformGeo(buildSculptedLoft(rPostRings, 8, COL_OAK_AGED, COL_OAK_AGED_RIM), px, 0, pavCZ));
  }

  // Horizontal ridge pole & twin eave cross-poles (world-lit!)
  const ridgePole = buildChamferedBeamGeo(1.94, 0.09, 0.09, 0.02, COL_OAK_DARK, COL_OAK_DARK_RIM);
  transformGeo(ridgePole, pavCX, ridgeH - 0.05, pavCZ);
  parts.push(ridgePole);

  for (let s = 0; s < 2; s++) {
    const ez = s === 0 ? postZ0 : postZ1;
    parts.push(
      transformGeo(buildChamferedBeamGeo(1.80, 0.072, 0.072, 0.016, COL_OAK_DARK, COL_OAK_DARK_RIM), pavCX, eaveH - 0.05, ez),
    );
  }

  // 2. 4 angled carved oak ground stakes flush at y = 0.000 + 4 taut braided guy-ropes
  // Front-right stake placed at (+0.46, +0.92) -> 0.60m clear of campfire at (+0.98, +0.62)!
  const guyRig: readonly { eave: [number, number, number]; stake: [number, number]; tiltX: number; tiltZ: number }[] = [
    { eave: [-1.38, eaveH - 0.02, -1.02], stake: [-1.66, -1.28], tiltX: -0.32, tiltZ: 0.30 },
    { eave: [0.46, eaveH - 0.02, -1.02], stake: [0.76, -1.28], tiltX: -0.32, tiltZ: -0.30 },
    { eave: [-1.38, eaveH - 0.02, 0.46], stake: [-1.66, 0.74], tiltX: 0.32, tiltZ: 0.30 },
    { eave: [0.46, eaveH - 0.02, 0.46], stake: [0.46, 0.92], tiltX: 0.36, tiltZ: -0.06 },
  ];
  for (let i = 0; i < guyRig.length; i++) {
    const g = guyRig[i];
    const [sx, sz] = g.stake;
    const stakeRings: LoftRing[] = [
      { y: 0.0, rx: 0.036, rz: 0.036 },
      { y: 0.14, rx: 0.034, rz: 0.034 },
      { y: 0.22, rx: 0.028, rz: 0.028 }, // rope notch
      { y: 0.27, rx: 0.038, rz: 0.038 }, // hammered stake head
      { y: 0.30, rx: 0.024, rz: 0.024 },
    ];
    const stake = buildSculptedLoft(stakeRings, 6, COL_OAK_AGED, COL_OAK_AGED_RIM);
    transformGeo(stake, sx, 0.0, sz, g.tiltX, 0, g.tiltZ);
    clampGeoMinY(stake, 0);
    parts.push(reBakeAfterTransform(stake, COL_OAK_AGED, COL_OAK_AGED_RIM));

    // Taut braided hemp guy-rope connecting canopy eave corner straight to tilted stake collar notch
    const notchX = sx - Math.sin(g.tiltZ) * 0.21;
    const notchY = Math.cos(g.tiltX) * Math.cos(g.tiltZ) * 0.21;
    const notchZ = sz + Math.sin(g.tiltX) * 0.21;
    const ropePts: [number, number, number][] = [
      g.eave,
      [lerp(g.eave[0], notchX, 0.5), lerp(g.eave[1], notchY, 0.5) - 0.02, lerp(g.eave[2], notchZ, 0.5)],
      [notchX, notchY, notchZ],
    ];
    parts.push(buildCurvedTubeGeo(ropePts, [0.013, 0.012, 0.013], 5, COL_ROPE_HEMP, COL_ROPE_HEMP_RIM, { metallicSpec: 0.06 }));
  }

  // 3. Sculpted Banded Oak Stave Barrel tucked under pavilion (x = -0.92, z = -0.34, y = 0.00..0.78m)
  const bx = -0.92;
  const bz = -0.34;
  const barrelRings: LoftRing[] = [
    { y: 0.0, rx: 0.22, rz: 0.22 },
    { y: 0.14, rx: 0.254, rz: 0.254 },
    { y: 0.39, rx: 0.284, rz: 0.284 }, // bulged stave belly
    { y: 0.64, rx: 0.258, rz: 0.258 },
    { y: 0.78, rx: 0.226, rz: 0.226 },
  ];
  parts.push(transformGeo(buildSculptedLoft(barrelRings, 12, COL_OAK_AGED, COL_OAK_AGED_RIM), bx, 0, bz));
  // Recessed dark barrel top lid rim detail
  parts.push(
    transformGeo(buildFacetedRingGeo(0.214, 0.018, 5, 12, COL_OAK_DARK, COL_OAK_DARK_RIM), bx, 0.77, bz),
  );
  // 3 proud forged-iron barrel hoops cleanly outside the staves
  const hoops: readonly [number, number][] = [
    [0.14, 0.264],
    [0.39, 0.294],
    [0.64, 0.268],
  ];
  for (let h = 0; h < hoops.length; h++) {
    const [hy, hr] = hoops[h];
    parts.push(
      transformGeo(
        buildFacetedRingGeo(hr, 0.015, 5, 12, COL_IRON, COL_IRON_RIM, { yScale: 1.5, metallicSpec: 0.44 }),
        bx,
        hy,
        bz,
      ),
    );
  }

  // 4. Sculpted Chamfered Oak & Iron Vaulted Wayfarer Supply Chest (x = -0.14, z = -0.44, y = 0.00..0.64m)
  const chestParts: THREE.BufferGeometry[] = [];
  // 4 low corner iron-shod feet seated flush at y = 0.000
  for (let fx = -1; fx <= 1; fx += 2) {
    for (let fz = -1; fz <= 1; fz += 2) {
      chestParts.push(
        transformGeo(
          buildChamferedBeamGeo(0.11, 0.06, 0.11, 0.016, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.42 }),
          fx * 0.32,
          0.0,
          fz * 0.17,
        ),
      );
    }
  }
  // Chamfered dark-oak chest body (y = 0.04..0.41)
  chestParts.push(
    transformGeo(buildChamferedBeamGeo(0.76, 0.37, 0.44, 0.032, COL_OAK_DARK, COL_OAK_DARK_RIM), 0, 0.04, 0),
  );
  // Domed vaulted oak chest lid (horizontal barrel-vault loft along X, re-baked in world space!)
  const lidRings: LoftRing[] = [
    { y: -0.39, rx: 0.23, rz: 0.22 },
    { y: -0.36, rx: 0.245, rz: 0.235 },
    { y: 0.0, rx: 0.245, rz: 0.235 },
    { y: 0.36, rx: 0.245, rz: 0.235 },
    { y: 0.39, rx: 0.23, rz: 0.22 },
  ];
  const lidGeo = buildSculptedLoft(lidRings, 10, COL_OAK_AGED, COL_OAK_AGED_RIM);
  // Scale vertically into a graceful half-dome and seat atop y = 0.40 -> peak 0.635m
  transformGeo(lidGeo, 0, 0.40, 0, 0, 0, Math.PI * 0.5, 0.96, 1.0, 0.94);
  // Flatten underside of vaulted lid cleanly at y = 0.39 so it never pokes below lid seam
  clampGeoMinY(lidGeo, 0.39);
  chestParts.push(reBakeAfterTransform(lidGeo, COL_OAK_AGED, COL_OAK_AGED_RIM));

  // 3 proud forged-iron binding straps wrapping cleanly outside body & vaulted lid
  const strapXs = [-0.28, 0.0, 0.28];
  for (let s = 0; s < strapXs.length; s++) {
    const sx = strapXs[s];
    const strapPts: [number, number, number][] = [
      [sx, 0.06, -0.232],
      [sx, 0.40, -0.236],
      [sx, 0.54, -0.18],
      [sx, 0.642, 0.0],
      [sx, 0.54, 0.18],
      [sx, 0.40, 0.236],
      [sx, 0.06, 0.232],
    ];
    chestParts.push(
      buildCurvedTubeGeo(strapPts, [0.022, 0.024, 0.024, 0.024, 0.024, 0.024, 0.022], 5, COL_IRON, COL_IRON_RIM, {
        metallicSpec: 0.46,
      }),
    );
  }
  // Gleaming antique-brass keyhole lockplate & hasp on +Z front face
  chestParts.push(
    transformGeo(
      buildChamferedBeamGeo(0.14, 0.16, 0.036, 0.012, COL_BRASS, COL_BRASS_RIM, { metallicSpec: 0.52 }),
      0,
      0.30,
      0.235,
    ),
  );
  // Twin iron side carry rings
  for (let side = -1; side <= 1; side += 2) {
    const cRing = buildFacetedRingGeo(0.055, 0.012, 5, 8, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 });
    transformGeo(cRing, side * 0.40, 0.24, 0, Math.PI * 0.5, Math.PI * 0.5, 0);
    chestParts.push(reBakeAfterTransform(cRing, COL_IRON, COL_IRON_RIM, { metallicSpec: 0.44 }));
  }

  const chestMerged = mergeSculptedGeos(chestParts);
  transformGeo(chestMerged, -0.12, 0.0, -0.44, 0, 0.18, 0);
  clampGeoMinY(chestMerged, 0);
  parts.push(chestMerged);

  // 5. Stone-ringed hearth campfire (x = +0.98, z = +0.62, minY = 0.000)
  const fireX = 0.98;
  const fireZ = 0.62;
  // Dark ash hearth floor pad flush at y = 0.000
  const ashRings: LoftRing[] = [
    { y: 0.0, rx: 0.38, rz: 0.38 },
    { y: 0.032, rx: 0.34, rz: 0.34 },
    { y: 0.050, rx: 0.24, rz: 0.24 },
  ];
  parts.push(
    transformGeo(buildSculptedLoft(ashRings, 8, COL_IRON, COL_COBBLE_RIM, { aoStrength: 0.36, metallicSpec: 0.04 }), fireX, 0, fireZ),
  );

  // Ring of 8 faceted river cobbles seated flush at y = 0.000
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.18;
    const rx = 0.115 + (i % 2) * 0.022;
    const ry = 0.095 + (i % 3) * 0.018;
    const rz = 0.105 + ((i + 1) % 2) * 0.018;
    const cobble = buildFacetedRockGeo(rx, ry, rz, i * 1.93 + 0.4, COL_COBBLE, COL_COBBLE_RIM);
    const rad = 0.365 + (i % 2 === 0 ? 0.014 : -0.012);
    parts.push(transformGeo(cobble, fireX + Math.sin(a) * rad, 0.0, fireZ + Math.cos(a) * rad, 0, a + 0.3, 0));
  }

  // 4 crisscrossed charred firewood logs (world-lit via reBakeAfterTransform!)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const logRings: LoftRing[] = [
      { y: -0.26, rx: 0.054, rz: 0.050 },
      { y: -0.08, rx: 0.050, rz: 0.048 },
      { y: 0.10, rx: 0.044, rz: 0.042 },
      { y: 0.25, rx: 0.034, rz: 0.032 },
    ];
    const log = buildSculptedLoft(logRings, 7, COL_CHARRED_LOG, COL_CHARRED_LOG_RIM);
    const rOff = 0.115;
    transformGeo(
      log,
      fireX + Math.sin(a) * rOff,
      0.13 + (i % 2) * 0.022,
      fireZ + Math.cos(a) * rOff,
      Math.PI * 0.34,
      a + 0.28,
      0.14 * (i % 2 === 0 ? 1 : -1),
    );
    clampGeoMinY(log, 0.008);
    parts.push(reBakeAfterTransform(log, COL_CHARRED_LOG, COL_CHARRED_LOG_RIM, { aoStrength: 0.30, metallicSpec: 0.06 }));
  }

  const pavilionStatic = clampGeoMinY(mergeSculptedGeos(parts), 0);

  // Sculpted draped canvas canopy + scalloped valance eaves
  const pavilionCanopy = buildPavilionCanopyGeo(pavCX, pavCZ, 0.94, 0.76, ridgeH + 0.04, eaveH - 0.02, 0.22);

  // Glowing ember-coal bed mound at hearth center (linear vertex colors in [0, 1])
  const coalRings: LoftRing[] = [
    { y: 0.024, rx: 0.25, rz: 0.25 },
    { y: 0.072, rx: 0.21, rz: 0.21, frontCrest: 0.02, backCrest: 0.02 },
    { y: 0.118, rx: 0.13, rz: 0.13 },
    { y: 0.142, rx: 0.05, rz: 0.05 },
  ];
  const pavilionEmberBed = transformGeo(
    buildSculptedLoft(coalRings, 8, [0.76, 0.42, 0.24], [1.0, 0.88, 0.62], {
      aoStrength: 0.10,
      metallicSpec: 0.04,
      decodeSrgb: false,
    }),
    fireX,
    0,
    fireZ,
  );

  // 3 distinct sculpted dancing flame tongues (central tall + 2 flanking asymmetric)
  const pavilionFlameTongues: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry] = [
    buildFlameTongueGeo(0.135, 0.56, 0.03, 0.02),
    buildFlameTongueGeo(0.095, 0.40, -0.065, 0.045),
    buildFlameTongueGeo(0.088, 0.36, 0.055, -0.05),
  ];

  // Faceted rising campfire ember spark mote
  const pavilionEmberSpark = buildEmberSparkGeo(0.026);

  return {
    pavilionStatic,
    pavilionCanopy,
    pavilionEmberBed,
    pavilionFlameTongues,
    pavilionEmberSpark,
  };
}

function buildAllSharedGeos(): SharedWayfarerGeos {
  return {
    ...buildCoastalLighthouseGeos(),
    ...buildSkyMooringPylonGeos(),
    ...buildLanternBridgeArchGeos(),
    ...buildWayfarerCampPavilionGeos(),
  };
}

// ============================================================================
// 6. Pooled Structure Slot & WayfarerStructuresView Implementation
// ============================================================================

interface StructureSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  windStrength: number;

  root: THREE.Group;
  kindRoots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  // 1. Coastal Lighthouse animated nodes & materials
  beaconPivot: THREE.Group;
  beaconAngle: number;
  lighthouseWinMat: THREE.MeshBasicMaterial;
  lighthouseLensMat: THREE.MeshBasicMaterial;
  lighthouseBeamMat: THREE.ShaderMaterial;
  lighthouseGlassMat: THREE.ShaderMaterial;

  // 2. Sky-Citadel Mooring Pylon animated nodes & materials
  vanePivotL: THREE.Group;
  vanePivotR: THREE.Group;
  pennantMatL: THREE.ShaderMaterial;
  pennantMatR: THREE.ShaderMaterial;
  haloTilt: THREE.Group;
  haloPivot: THREE.Group;
  haloAngle: number;
  haloAuraMat: THREE.ShaderMaterial;
  crystalPivot: THREE.Group;
  crystalAngle: number;
  pylonAzureMat: THREE.MeshBasicMaterial;

  // 3. Lantern Bridge Archway animated nodes & materials
  lanternPivotL: THREE.Group;
  lanternPivotR: THREE.Group;
  bridgeLanternMatL: THREE.MeshBasicMaterial;
  bridgeLanternMatR: THREE.MeshBasicMaterial;

  // 4. Wayfarer Camp Pavilion animated nodes & materials
  canopyMat: THREE.ShaderMaterial;
  emberBedMat: THREE.MeshBasicMaterial;
  flameTongues: [THREE.Mesh, THREE.Mesh, THREE.Mesh];
  flameMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
  emberSparks: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
  emberSparkMats: [
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
  ];
  sparkPhase: number;
}

export class WayfarerStructuresView {
  readonly group: THREE.Group;
  private readonly maxStructures: number;
  private readonly sharedGeos: SharedWayfarerGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: StructureSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | WayfarerStructuresViewOptions,
    opts?: WayfarerStructuresViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: WayfarerStructuresViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as WayfarerStructuresViewOptions;
    }

    const rawMax = resolvedOpts?.maxStructures;
    this.maxStructures =
      typeof rawMax === 'number' && Number.isFinite(rawMax) ? clamp(Math.floor(rawMax), 0, 64) : 16;

    this.group = new THREE.Group();
    this.group.name = 'WayfarerStructuresView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxStructures);
    for (let i = 0; i < this.maxStructures; i++) {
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
    this.trackGeo(g.lighthouseStatic);
    this.trackGeo(g.lighthouseWindowsGlow);
    this.trackGeo(g.lighthouseGlass);
    this.trackGeo(g.lighthouseBeaconFrame);
    this.trackGeo(g.lighthouseBeaconLens);
    this.trackGeo(g.lighthouseBeamPosZ);
    this.trackGeo(g.lighthouseBeamNegZ);

    this.trackGeo(g.pylonStatic);
    this.trackGeo(g.pylonVane);
    this.trackGeo(g.pylonPennant);
    this.trackGeo(g.pylonHaloFrame);
    this.trackGeo(g.pylonHaloNodes);
    this.trackGeo(g.pylonHaloAura);
    this.trackGeo(g.pylonCrystal);

    this.trackGeo(g.bridgeStatic);
    this.trackGeo(g.bridgeLanternFrame);
    this.trackGeo(g.bridgeLanternPaper);

    this.trackGeo(g.pavilionStatic);
    this.trackGeo(g.pavilionCanopy);
    this.trackGeo(g.pavilionEmberBed);
    this.trackGeo(g.pavilionFlameTongues[0]);
    this.trackGeo(g.pavilionFlameTongues[1]);
    this.trackGeo(g.pavilionFlameTongues[2]);
    this.trackGeo(g.pavilionEmberSpark);
  }

  private createSlot(index: number): StructureSlot {
    const g = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `wayfarerSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Coastal Lighthouse Watchtower
    // ------------------------------------------------------------------------
    const lighthouseRoot = new THREE.Group();
    lighthouseRoot.name = 'coastal_lighthouse';
    lighthouseRoot.visible = false;

    const lhStaticMesh = new THREE.Mesh(g.lighthouseStatic, this.sharedStaticMat);
    lhStaticMesh.name = 'lighthouseStatic';
    lhStaticMesh.frustumCulled = false;
    lighthouseRoot.add(lhStaticMesh);

    const lighthouseWinMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.58, 1.02, 0.34),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const lhWinMesh = new THREE.Mesh(g.lighthouseWindowsGlow, lighthouseWinMat);
    lhWinMesh.name = 'lighthouseWindows';
    lhWinMesh.frustumCulled = false;
    lighthouseRoot.add(lhWinMesh);

    const lighthouseGlassMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: LIGHTHOUSE_GLASS_VERT,
        fragmentShader: LIGHTHOUSE_GLASS_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uTintColor: { value: new THREE.Color(0.54, 0.72, 0.78) },
          uRimColor: { value: new THREE.Color(1.48, 1.32, 0.86) },
        },
      }),
    );
    const lhGlassMesh = new THREE.Mesh(g.lighthouseGlass, lighthouseGlassMat);
    lhGlassMesh.name = 'lighthouseGlass';
    lhGlassMesh.renderOrder = 2;
    lhGlassMesh.frustumCulled = false;
    lighthouseRoot.add(lhGlassMesh);

    const beaconPivot = new THREE.Group();
    beaconPivot.name = 'beaconPivot';
    beaconPivot.position.set(0, 4.24, 0);

    const beaconFrameMesh = new THREE.Mesh(g.lighthouseBeaconFrame, this.sharedStaticMat);
    beaconFrameMesh.name = 'beaconGimbal';
    beaconFrameMesh.frustumCulled = false;
    beaconPivot.add(beaconFrameMesh);

    const lighthouseLensMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.76, 1.44, 0.72),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const beaconLensMesh = new THREE.Mesh(g.lighthouseBeaconLens, lighthouseLensMat);
    beaconLensMesh.name = 'beaconLens';
    beaconLensMesh.frustumCulled = false;
    beaconPivot.add(beaconLensMesh);

    const lighthouseBeamMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: BEACON_BEAM_VERT,
        fragmentShader: BEACON_BEAM_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uCoreColor: { value: new THREE.Color(1.76, 1.48, 0.78) },
          uOuterColor: { value: new THREE.Color(1.36, 0.94, 0.36) },
        },
      }),
    );
    const beamA = new THREE.Mesh(g.lighthouseBeamPosZ, lighthouseBeamMat);
    beamA.name = 'beaconBeamA';
    beamA.renderOrder = 3;
    beamA.frustumCulled = false;
    beaconPivot.add(beamA);

    const beamB = new THREE.Mesh(g.lighthouseBeamNegZ, lighthouseBeamMat);
    beamB.name = 'beaconBeamB';
    beamB.renderOrder = 3;
    beamB.frustumCulled = false;
    beaconPivot.add(beamB);

    lighthouseRoot.add(beaconPivot);
    root.add(lighthouseRoot);

    // ------------------------------------------------------------------------
    // Kind 1: Sky-Citadel Mooring Pylon
    // ------------------------------------------------------------------------
    const pylonRoot = new THREE.Group();
    pylonRoot.name = 'sky_mooring_pylon';
    pylonRoot.visible = false;

    const pylonStaticMesh = new THREE.Mesh(g.pylonStatic, this.sharedStaticMat);
    pylonStaticMesh.name = 'pylonStatic';
    pylonStaticMesh.frustumCulled = false;
    pylonRoot.add(pylonStaticMesh);

    const vanePivotL = new THREE.Group();
    vanePivotL.name = 'vanePivotL';
    vanePivotL.position.set(-1.14, 2.74, 0);
    const vaneMeshL = new THREE.Mesh(g.pylonVane, this.sharedStaticMat);
    vaneMeshL.frustumCulled = false;
    vanePivotL.add(vaneMeshL);
    pylonRoot.add(vanePivotL);

    const vanePivotR = new THREE.Group();
    vanePivotR.name = 'vanePivotR';
    vanePivotR.position.set(1.14, 2.74, 0);
    const vaneMeshR = new THREE.Mesh(g.pylonVane, this.sharedStaticMat);
    vaneMeshR.frustumCulled = false;
    vanePivotR.add(vaneMeshR);
    pylonRoot.add(vanePivotR);

    const createPennantMat = (): THREE.ShaderMaterial =>
      this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: PENNANT_VERT,
          fragmentShader: PENNANT_FRAG,
          side: THREE.DoubleSide,
          toneMapped: false,
          blending: THREE.NormalBlending,
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: 0 },
            uWind: { value: 1.0 },
            uCrimsonColor: { value: new THREE.Color(srgbToLinear(0.72), srgbToLinear(0.14), srgbToLinear(0.16)) },
            uCrimsonShade: { value: new THREE.Color(srgbToLinear(0.40), srgbToLinear(0.06), srgbToLinear(0.08)) },
            uGoldColor: { value: new THREE.Color(srgbToLinear(0.96), srgbToLinear(0.78), srgbToLinear(0.32)) },
          },
        }),
      );

    const pennantMatL = createPennantMat();
    const pennantL = new THREE.Mesh(g.pylonPennant, pennantMatL);
    pennantL.name = 'pennantL';
    pennantL.position.set(-0.74, 2.55, 0);
    pennantL.frustumCulled = false;
    pylonRoot.add(pennantL);

    const pennantMatR = createPennantMat();
    const pennantR = new THREE.Mesh(g.pylonPennant, pennantMatR);
    pennantR.name = 'pennantR';
    pennantR.position.set(0.74, 2.55, 0);
    pennantR.frustumCulled = false;
    pylonRoot.add(pennantR);

    const pylonAzureMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.34, 1.40, 1.76),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );

    const haloTilt = new THREE.Group();
    haloTilt.name = 'haloTilt';
    haloTilt.position.set(0, 3.88, 0);
    haloTilt.rotation.set(0.24, 0, -0.18);

    const haloPivot = new THREE.Group();
    haloPivot.name = 'haloPivot';

    const haloFrameMesh = new THREE.Mesh(g.pylonHaloFrame, this.sharedStaticMat);
    haloFrameMesh.name = 'haloBrassRing';
    haloFrameMesh.frustumCulled = false;
    haloPivot.add(haloFrameMesh);

    const haloNodesMesh = new THREE.Mesh(g.pylonHaloNodes, pylonAzureMat);
    haloNodesMesh.name = 'haloAzureNodes';
    haloNodesMesh.frustumCulled = false;
    haloPivot.add(haloNodesMesh);

    const haloAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: LEYLINE_HALO_VERT,
        fragmentShader: LEYLINE_HALO_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uDeepAzure: { value: new THREE.Color(0.14, 0.56, 1.24) },
          uBrightAzure: { value: new THREE.Color(0.42, 1.48, 1.78) },
        },
      }),
    );
    const haloAuraMesh = new THREE.Mesh(g.pylonHaloAura, haloAuraMat);
    haloAuraMesh.name = 'haloLeylineBand';
    haloAuraMesh.renderOrder = 2;
    haloAuraMesh.frustumCulled = false;
    haloPivot.add(haloAuraMesh);

    haloTilt.add(haloPivot);
    pylonRoot.add(haloTilt);

    const crystalPivot = new THREE.Group();
    crystalPivot.name = 'crystalPivot';
    crystalPivot.position.set(0, 3.92, 0);
    const crystalMesh = new THREE.Mesh(g.pylonCrystal, pylonAzureMat);
    crystalMesh.name = 'dockingCrystal';
    crystalMesh.frustumCulled = false;
    crystalPivot.add(crystalMesh);
    pylonRoot.add(crystalPivot);

    root.add(pylonRoot);

    // ------------------------------------------------------------------------
    // Kind 2: Lantern Bridge Archway
    // ------------------------------------------------------------------------
    const bridgeRoot = new THREE.Group();
    bridgeRoot.name = 'lantern_bridge_arch';
    bridgeRoot.visible = false;

    const bridgeStaticMesh = new THREE.Mesh(g.bridgeStatic, this.sharedStaticMat);
    bridgeStaticMesh.name = 'bridgeStatic';
    bridgeStaticMesh.frustumCulled = false;
    bridgeRoot.add(bridgeStaticMesh);

    const bridgeLanternMatL = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.74, 1.18, 0.38),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const bridgeLanternMatR = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.74, 1.18, 0.38),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );

    const lanternPivotL = new THREE.Group();
    lanternPivotL.name = 'lanternPivotL';
    lanternPivotL.position.set(-0.88, 2.38, 0);
    const lfMeshL = new THREE.Mesh(g.bridgeLanternFrame, this.sharedStaticMat);
    lfMeshL.frustumCulled = false;
    lanternPivotL.add(lfMeshL);
    const lpMeshL = new THREE.Mesh(g.bridgeLanternPaper, bridgeLanternMatL);
    lpMeshL.name = 'lanternPaperL';
    lpMeshL.frustumCulled = false;
    lanternPivotL.add(lpMeshL);
    bridgeRoot.add(lanternPivotL);

    const lanternPivotR = new THREE.Group();
    lanternPivotR.name = 'lanternPivotR';
    lanternPivotR.position.set(0.88, 2.38, 0);
    const lfMeshR = new THREE.Mesh(g.bridgeLanternFrame, this.sharedStaticMat);
    lfMeshR.frustumCulled = false;
    lanternPivotR.add(lfMeshR);
    const lpMeshR = new THREE.Mesh(g.bridgeLanternPaper, bridgeLanternMatR);
    lpMeshR.name = 'lanternPaperR';
    lpMeshR.frustumCulled = false;
    lanternPivotR.add(lpMeshR);
    bridgeRoot.add(lanternPivotR);

    root.add(bridgeRoot);

    // ------------------------------------------------------------------------
    // Kind 3: Wayfarer Camp Pavilion
    // ------------------------------------------------------------------------
    const pavilionRoot = new THREE.Group();
    pavilionRoot.name = 'wayfarer_camp_pavilion';
    pavilionRoot.visible = false;

    const pavStaticMesh = new THREE.Mesh(g.pavilionStatic, this.sharedStaticMat);
    pavStaticMesh.name = 'pavilionStatic';
    pavStaticMesh.frustumCulled = false;
    pavilionRoot.add(pavStaticMesh);

    const canopyMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: CANOPY_VERT,
        fragmentShader: CANOPY_FRAG,
        vertexColors: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uWind: { value: 1.0 },
          uCreamColor: { value: new THREE.Color(srgbToLinear(0.86), srgbToLinear(0.80), srgbToLinear(0.67)) },
          uCreamShade: { value: new THREE.Color(srgbToLinear(0.56), srgbToLinear(0.50), srgbToLinear(0.39)) },
          uSageColor: { value: new THREE.Color(srgbToLinear(0.28), srgbToLinear(0.46), srgbToLinear(0.31)) },
          uSageShade: { value: new THREE.Color(srgbToLinear(0.14), srgbToLinear(0.26), srgbToLinear(0.18)) },
        },
      }),
    );
    const canopyMesh = new THREE.Mesh(g.pavilionCanopy, canopyMat);
    canopyMesh.name = 'canopyMesh';
    canopyMesh.frustumCulled = false;
    pavilionRoot.add(canopyMesh);

    const emberBedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.70, 0.56, 0.14),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const emberBedMesh = new THREE.Mesh(g.pavilionEmberBed, emberBedMat);
    emberBedMesh.name = 'campfireEmberBed';
    emberBedMesh.frustumCulled = false;
    pavilionRoot.add(emberBedMesh);

    const flameOffsets: readonly [number, number, number][] = [
      [0.98, 0.11, 0.62],
      [0.91, 0.10, 0.66],
      [1.05, 0.10, 0.58],
    ];
    const flameMats: THREE.MeshBasicMaterial[] = [];
    const flameTongues: THREE.Mesh[] = [];
    for (let f = 0; f < FLAME_TONGUE_COUNT; f++) {
      const fMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          color:
            f === 0
              ? new THREE.Color(1.70, 0.90, 0.18)
              : new THREE.Color(1.68, 0.76, 0.16),
          toneMapped: false,
          blending: THREE.NormalBlending,
        }),
      );
      const fMesh = new THREE.Mesh(g.pavilionFlameTongues[f], fMat);
      fMesh.name = `flameTongue_${f}`;
      fMesh.position.set(flameOffsets[f][0], flameOffsets[f][1], flameOffsets[f][2]);
      fMesh.frustumCulled = false;
      pavilionRoot.add(fMesh);
      flameMats.push(fMat);
      flameTongues.push(fMesh);
    }

    const emberSparkMats: THREE.MeshBasicMaterial[] = [];
    const emberSparks: THREE.Mesh[] = [];
    for (let s = 0; s < EMBER_SPARK_COUNT; s++) {
      const sMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          color: new THREE.Color(1.74, 0.94, 0.24),
          toneMapped: false,
          blending: THREE.NormalBlending,
        }),
      );
      const sMesh = new THREE.Mesh(g.pavilionEmberSpark, sMat);
      sMesh.name = `emberSpark_${s}`;
      sMesh.position.set(0.98, 0.36 + s * 0.28, 0.62);
      sMesh.frustumCulled = false;
      pavilionRoot.add(sMesh);
      emberSparkMats.push(sMat);
      emberSparks.push(sMesh);
    }

    root.add(pavilionRoot);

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
      windStrength: 1,
      root,
      kindRoots: [lighthouseRoot, pylonRoot, bridgeRoot, pavilionRoot],
      beaconPivot,
      beaconAngle: 0,
      lighthouseWinMat,
      lighthouseLensMat,
      lighthouseBeamMat,
      lighthouseGlassMat,
      vanePivotL,
      vanePivotR,
      pennantMatL,
      pennantMatR,
      haloTilt,
      haloPivot,
      haloAngle: 0,
      haloAuraMat,
      crystalPivot,
      crystalAngle: 0,
      pylonAzureMat,
      lanternPivotL,
      lanternPivotR,
      bridgeLanternMatL,
      bridgeLanternMatR,
      canopyMat,
      emberBedMat,
      flameTongues: flameTongues as [THREE.Mesh, THREE.Mesh, THREE.Mesh],
      flameMats: flameMats as [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial, THREE.MeshBasicMaterial],
      emberSparks: emberSparks as [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh],
      emberSparkMats: emberSparkMats as [
        THREE.MeshBasicMaterial,
        THREE.MeshBasicMaterial,
        THREE.MeshBasicMaterial,
        THREE.MeshBasicMaterial,
      ],
      sparkPhase: 0,
    };
  }

  private bindSlot(slot: StructureSlot, entry: WayfarerStructureEntry, kindIdx: number): void {
    const kind = WAYFARER_STRUCTURE_KINDS[kindIdx];
    const spec = WAYFARER_STRUCTURE_SPECS[kind];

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
    const safeWind =
      typeof entry.windStrength === 'number' && Number.isFinite(entry.windStrength)
        ? clamp(entry.windStrength, 0, 3.0)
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
    slot.windStrength = safeWind;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = k === kindIdx;
    }

    if (changedKindOrId) {
      const phase = safeSeed * TAU;
      slot.beaconAngle = phase;
      slot.haloAngle = phase * 0.7;
      slot.crystalAngle = phase * 1.1;
      slot.sparkPhase = safeSeed - Math.floor(safeSeed);

      slot.lighthouseBeamMat.uniforms.uPhase.value = phase;
      slot.lighthouseGlassMat.uniforms.uPhase.value = phase;
      slot.pennantMatL.uniforms.uPhase.value = phase;
      slot.pennantMatR.uniforms.uPhase.value = phase + 1.45;
      slot.haloAuraMat.uniforms.uPhase.value = phase;
      slot.canopyMat.uniforms.uPhase.value = phase;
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

  setStructure(entry: WayfarerStructureEntry): void {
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

  removeStructure(id: string): boolean {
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

  syncStructures(entries: readonly WayfarerStructureEntry[], dt: number, time: number): void {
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

  private animateSlot(slot: StructureSlot, dt: number, time: number): void {
    const phase = slot.seed * TAU;
    const wind = slot.windStrength;

    if (slot.kindIdx === 0) {
      this.animateCoastalLighthouse(slot, dt, time, phase);
    } else if (slot.kindIdx === 1) {
      this.animateSkyMooringPylon(slot, dt, time, phase, wind);
    } else if (slot.kindIdx === 2) {
      this.animateLanternBridgeArch(slot, time, phase, wind);
    } else if (slot.kindIdx === 3) {
      this.animateWayfarerCampPavilion(slot, dt, time, phase, wind);
    }
  }

  private animateCoastalLighthouse(
    slot: StructureSlot,
    dt: number,
    time: number,
    phase: number,
  ): void {
    // Smooth continuous Fresnel beacon rotation around Y
    slot.beaconAngle += dt * 0.72;
    if (slot.beaconAngle > 1e6) slot.beaconAngle -= 1e6;
    slot.beaconPivot.rotation.set(0, slot.beaconAngle, 0);

    // Subtle warm golden optical pulse on Fresnel lens (strictly <= 1.78 HDR)
    const lensPulse = 0.92 + 0.08 * Math.sin(time * 2.8 + phase);
    setClampedRGB(SCRATCH_COLOR, 1.78 * lensPulse, 1.46 * lensPulse, 0.74 * lensPulse, 1.78);
    slot.lighthouseLensMat.color.copy(SCRATCH_COLOR);

    // Warm candlelight flicker in recessed watchtower windows (strictly <= 1.65 HDR)
    const winFlicker = 0.90 + 0.06 * Math.sin(time * 6.4 + phase) + 0.04 * Math.cos(time * 11.2 + phase);
    setClampedRGB(SCRATCH_COLOR, 1.64 * winFlicker, 1.06 * winFlicker, 0.34 * winFlicker, 1.65);
    slot.lighthouseWinMat.color.copy(SCRATCH_COLOR);

    slot.lighthouseBeamMat.uniforms.uTime.value = time;
    slot.lighthouseGlassMat.uniforms.uTime.value = time;
  }

  private animateSkyMooringPylon(
    slot: StructureSlot,
    dt: number,
    time: number,
    phase: number,
    wind: number,
  ): void {
    // Twin cantilevered wind-vanes oscillate smoothly with altitude breeze + gusts
    const vaneAmp = 0.28 + 0.24 * clamp(wind, 0, 2.0);
    const yawL = Math.sin(time * 1.15 + phase) * vaneAmp + Math.sin(time * 2.7 + phase * 1.3) * 0.09;
    const yawR =
      Math.sin(time * 1.15 + phase + 0.55) * vaneAmp + Math.cos(time * 2.5 + phase * 0.9) * 0.09;
    slot.vanePivotL.rotation.set(0, yawL, 0);
    slot.vanePivotR.rotation.set(0, yawR, 0);

    // Billowing crimson-gold pennants
    slot.pennantMatL.uniforms.uTime.value = time;
    slot.pennantMatL.uniforms.uWind.value = wind;
    slot.pennantMatR.uniforms.uTime.value = time;
    slot.pennantMatR.uniforms.uWind.value = wind;

    // Rotating tilted azure leyline docking halo
    slot.haloAngle += dt * 0.95;
    if (slot.haloAngle > 1e6) slot.haloAngle -= 1e6;
    slot.haloPivot.rotation.set(0, slot.haloAngle, 0);
    slot.haloTilt.rotation.set(
      0.24 + Math.sin(time * 0.9 + phase) * 0.06,
      0,
      -0.18 + Math.cos(time * 0.8 + phase) * 0.06,
    );
    slot.haloAuraMat.uniforms.uTime.value = time;

    // Hovering faceted azure docking crystal bobs & spins smoothly (apex ~4.50m)
    slot.crystalAngle -= dt * 0.62;
    if (slot.crystalAngle < -1e6) slot.crystalAngle += 1e6;
    const bob = Math.sin(time * 2.1 + phase) * 0.055;
    slot.crystalPivot.position.set(0, 3.92 + bob, 0);
    slot.crystalPivot.rotation.set(
      Math.sin(time * 1.3 + phase) * 0.05,
      slot.crystalAngle,
      Math.cos(time * 1.1 + phase) * 0.05,
    );

    // Luminous azure leyline crystal pulse (strictly <= 1.78 HDR)
    const pulse = 0.88 + 0.12 * Math.sin(time * 3.0 + phase);
    setClampedRGB(SCRATCH_COLOR, 0.36 * pulse, 1.46 * pulse, 1.78 * pulse, 1.78);
    slot.pylonAzureMat.color.copy(SCRATCH_COLOR);
  }

  private animateLanternBridgeArch(
    slot: StructureSlot,
    time: number,
    phase: number,
    wind: number,
  ): void {
    // Gentle phase-offset sinusoidal pendulum swing driven by breeze
    const swayScale = 0.55 + 0.45 * clamp(wind, 0, 2.2);
    const swingLZ =
      (Math.sin(time * 1.55 + phase) * 0.13 + Math.sin(time * 3.05 + phase * 1.4) * 0.028) * swayScale;
    const swingLX = Math.cos(time * 1.22 + phase * 0.8) * 0.065 * swayScale;
    slot.lanternPivotL.rotation.set(swingLX, Math.sin(time * 0.62 + phase) * 0.08, swingLZ);

    const swingRZ =
      (Math.sin(time * 1.62 + phase + 1.35) * 0.13 + Math.cos(time * 2.95 + phase) * 0.028) * swayScale;
    const swingRX = Math.cos(time * 1.18 + phase + 1.1) * 0.065 * swayScale;
    slot.lanternPivotR.rotation.set(swingRX, Math.cos(time * 0.58 + phase + 0.7) * 0.08, swingRZ);

    // Warm paper-lantern candlelight flicker (strictly <= 1.76 HDR)
    const flickL = 0.90 + 0.06 * Math.sin(time * 8.4 + phase) + 0.04 * Math.cos(time * 14.2 + phase);
    setClampedRGB(SCRATCH_COLOR, 1.76 * flickL, 1.20 * flickL, 0.38 * flickL, 1.76);
    slot.bridgeLanternMatL.color.copy(SCRATCH_COLOR);

    const flickR =
      0.90 + 0.06 * Math.sin(time * 8.9 + phase + 2.1) + 0.04 * Math.cos(time * 13.7 + phase + 1.2);
    setClampedRGB(SCRATCH_COLOR, 1.76 * flickR, 1.20 * flickR, 0.38 * flickR, 1.76);
    slot.bridgeLanternMatR.color.copy(SCRATCH_COLOR);
  }

  private animateWayfarerCampPavilion(
    slot: StructureSlot,
    dt: number,
    time: number,
    phase: number,
    wind: number,
  ): void {
    // Breathing canvas canopy wave
    slot.canopyMat.uniforms.uTime.value = time;
    slot.canopyMat.uniforms.uWind.value = wind;

    // Pulsing glowing campfire ember-coal bed (strictly <= 1.74 HDR)
    const coalPulse = 0.86 + 0.14 * Math.sin(time * 3.6 + phase);
    setClampedRGB(SCRATCH_COLOR, 1.74 * coalPulse, 0.58 * coalPulse, 0.14 * coalPulse, 1.74);
    slot.emberBedMat.color.copy(SCRATCH_COLOR);

    // 3 dancing sculpted warm amber-orange flame tongues (strictly <= 1.72 HDR)
    const windLean = 0.08 * clamp(wind, 0, 2.0);
    for (let f = 0; f < FLAME_TONGUE_COUNT; f++) {
      const fm = slot.flameTongues[f];
      const fOff = phase + f * 2.09;
      const flick = 0.86 + 0.10 * Math.sin(time * (9.2 + f * 1.9) + fOff) + 0.05 * Math.cos(time * 16.4 + fOff);
      fm.rotation.set(
        Math.sin(time * (3.6 + f * 0.7) + fOff) * 0.14,
        time * (f % 2 === 0 ? 0.55 : -0.48) + fOff,
        windLean + Math.cos(time * (4.1 + f * 0.6) + fOff) * 0.13,
      );
      fm.scale.set(0.88 + 0.18 * flick, 0.84 + 0.28 * flick, 0.88 + 0.18 * flick);

      if (f === 0) {
        setClampedRGB(SCRATCH_COLOR, 1.72 * flick, 0.92 * flick, 0.18 * flick, 1.72);
      } else {
        setClampedRGB(SCRATCH_COLOR, 1.70 * flick, 0.78 * flick, 0.16 * flick, 1.70);
      }
      slot.flameMats[f].color.copy(SCRATCH_COLOR);
    }

    // 4 spiraling rising glowing campfire ember sparks (strictly <= 1.76 HDR)
    slot.sparkPhase += dt * (0.34 + 0.08 * clamp(wind, 0, 2.0));
    if (slot.sparkPhase > 1e6) slot.sparkPhase -= 1e6;

    const fireX = 0.98;
    const fireZ = 0.62;
    for (let s = 0; s < EMBER_SPARK_COUNT; s++) {
      const sm = slot.emberSparks[s];
      const raw = slot.sparkPhase + s / EMBER_SPARK_COUNT;
      const u = raw - Math.floor(raw); // 0..1 climb cycle
      const env = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.76, 1.0, u));
      const helixR = lerp(0.08, 0.24, u);
      const ang = phase + s * (TAU / EMBER_SPARK_COUNT) + u * TAU * 1.65;
      const driftX = u * 0.14 * clamp(wind, 0, 2.0);

      sm.position.set(
        fireX + Math.cos(ang) * helixR + driftX,
        lerp(0.24, 1.62, u),
        fireZ + Math.sin(ang) * helixR,
      );
      sm.rotation.set(time * 2.4 + s, ang, time * 1.8 - s);
      const sc = 0.28 + env * 0.86;
      sm.scale.set(sc, sc * 1.15, sc);
      sm.visible = env > 0.02;

      const sGlow = 0.85 + 0.15 * Math.sin(time * 10.5 + s * 1.7 + phase);
      setClampedRGB(SCRATCH_COLOR, 1.76 * sGlow, 0.94 * sGlow, 0.24 * sGlow, 1.76);
      slot.emberSparkMats[s].color.copy(SCRATCH_COLOR);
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
