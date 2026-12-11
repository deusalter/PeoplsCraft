// Sculpted 3D World Landmarks, Heraldic Banners, Rest Canopies & Runic Pillars (`LandmarkPropsView`):
// Renders high-craft, sculpted, wind-reactive 3D architectural & settlement props across 4 pooled
// categories (12 landmark kinds — zero overlap with FloraView, StationView, AltarView, or ChestView):
//   1. Sculpted Hearth Campfires & Ruin Firepits (`great_fire`, `ash_mine`):
//      - Ring of 8 faceted river cobbles, 4 crisscrossed charred timber logs, glowing ember-coal bed,
//        3-petal dancing sculpted flame core, and 5 rising wind-drifted faceted ember motes.
//      - Low dark forged-iron cauldron ring with 4 curved claw feet, crimson ember bed, twin leaping
//        flame petals, and rising cinder sparks.
//   2. Wind-Billowing Heraldic Town & Ruin Banners (`ward_turret`, `brood_nest`):
//      - Grounded forged-iron collar, fluted pole, gilded spearhead or horned war-finial, horizontal
//        crossbar, and custom vertex-waving GLSL swallowtail/tattered cloth pennant (165 vertices)
//        tracking live wind direction & gusts.
//   3. Sculpted Cozy Rest Canopies, Bedrolls & Artisan Tome/Scroll Racks (`bedroll`, `guest_bed`,
//      `guest_bed_held`, `crate`):
//      - Rolled ochre bolster pillow, multi-fold terracotta-indigo quilt, and warm corner trail lantern.
//      - 4 lathe-turned dark-oak canopy posts, arched woven linen roof & scalloped valance gently
//        breathing in the breeze, crimson-gold folded quilt, and warm swaying brass corner lantern.
//      - Beveled dark-oak lectern rack holding 5 angled sculpted leather-bound tomes, rolled parchment
//        scrolls, brass bookends, and a warm reading lantern.
//   4. Dungeon Runic Brazier Pillars & Realm Boundary Anchors (`resonance_pylon`, `bone_block`,
//      `hollow_frame`, `rift_frame`):
//      - Fluted stone, ossuary bone, dark obsidian, or midnight-celestial capitals crowned by curved
//        brazier ribs/claws/fins cradling gyroscopic glowing rune sigil rings, hovering runic cores,
//        and orbiting ward motes.
//
// Craft & performance invariants:
//   - Zero raw cube primitives (100% lofted, curved, faceted & vertex-shaded geometry).
//   - NormalBlending only on every material; strictly clamped HDR <= 1.8 (`LANDMARK_MAX_HDR`).
//   - Every mesh has >= 12 vertices with valid finite positions & normals.
//   - Zero per-frame heap allocations inside `update()` via typed scan buffers & pooled slots.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  lerpAngle,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types, Constants & Lookups
// ============================================================================

export type LandmarkCategory = 'campfire' | 'banner' | 'artisan' | 'pillar';

export type LandmarkKind =
  | 'great_fire'
  | 'ash_mine'
  | 'ward_turret'
  | 'brood_nest'
  | 'bedroll'
  | 'guest_bed'
  | 'guest_bed_held'
  | 'crate'
  | 'resonance_pylon'
  | 'bone_block'
  | 'hollow_frame'
  | 'rift_frame';

export const LANDMARK_MAX_HDR = 1.8;

export const LANDMARK_KEYS: readonly LandmarkKind[] = [
  'great_fire',
  'ash_mine',
  'ward_turret',
  'brood_nest',
  'bedroll',
  'guest_bed',
  'guest_bed_held',
  'crate',
  'resonance_pylon',
  'bone_block',
  'hollow_frame',
  'rift_frame',
] as const;

export const LANDMARK_BLOCK_IDS: Readonly<Record<LandmarkKind, number>> = {
  great_fire: B.great_fire,
  ash_mine: B.ash_mine,
  ward_turret: B.ward_turret,
  brood_nest: B.brood_nest,
  bedroll: B.bedroll,
  guest_bed: B.guest_bed,
  guest_bed_held: B.guest_bed_held,
  crate: B.crate,
  resonance_pylon: B.resonance_pylon,
  bone_block: B.bone_block,
  hollow_frame: B.hollow_frame,
  rift_frame: B.rift_frame,
};

export interface LandmarkWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface LandmarkWindState {
  readonly wx: number;
  readonly wz: number;
  readonly windSpeed: number;
  readonly intensity: number;
}

export interface DetectedLandmark {
  key: string;           // `${kind}:${x},${y},${z}`
  kind: LandmarkKind;
  category: LandmarkCategory;
  x: number;
  y: number;
  z: number;
  cx: number;            // x + 0.5
  cy: number;            // y for ground-seated, y + 1.0 for surfaceMount
  cz: number;            // z + 0.5
  surfaceMount: boolean;
}

export interface LandmarkTheme {
  readonly kind: LandmarkKind;
  readonly category: LandmarkCategory;
  readonly label: string;
  readonly baseRgb: readonly [number, number, number];
  readonly rimRgb: readonly [number, number, number];
  readonly accentBase: readonly [number, number, number];
  readonly accentRim: readonly [number, number, number];
  readonly glowHdr: readonly [number, number, number]; // strictly <= 1.8
  readonly windFactor: number;
}

export const LANDMARK_THEMES: Readonly<Record<LandmarkKind, LandmarkTheme>> = {
  great_fire: {
    kind: 'great_fire',
    category: 'campfire',
    label: 'Town Hearth Campfire',
    baseRgb: [0.16, 0.165, 0.185],
    rimRgb: [0.42, 0.44, 0.48],
    accentBase: [0.14, 0.085, 0.052],
    accentRim: [0.40, 0.24, 0.13],
    glowHdr: [1.75, 0.96, 0.28],
    windFactor: 0.62,
  },
  ash_mine: {
    kind: 'ash_mine',
    category: 'campfire',
    label: 'Ruin Ember Firepit',
    baseRgb: [0.028, 0.026, 0.034],
    rimRgb: [0.15, 0.11, 0.10],
    accentBase: [0.26, 0.08, 0.05],
    accentRim: [0.68, 0.24, 0.12],
    glowHdr: [1.75, 0.54, 0.18],
    windFactor: 0.55,
  },
  ward_turret: {
    kind: 'ward_turret',
    category: 'banner',
    label: 'Householder Heraldic Banner',
    baseRgb: [0.06, 0.065, 0.082],
    rimRgb: [0.28, 0.30, 0.34],
    accentBase: [0.06, 0.14, 0.36],
    accentRim: [0.84, 0.66, 0.22],
    glowHdr: [1.74, 1.32, 0.36],
    windFactor: 1.0,
  },
  brood_nest: {
    kind: 'brood_nest',
    category: 'banner',
    label: 'Ruin War-Banner Standard',
    baseRgb: [0.072, 0.058, 0.068],
    rimRgb: [0.30, 0.21, 0.20],
    accentBase: [0.36, 0.058, 0.068],
    accentRim: [0.82, 0.32, 0.14],
    glowHdr: [1.75, 0.72, 0.20],
    windFactor: 1.0,
  },
  bedroll: {
    kind: 'bedroll',
    category: 'artisan',
    label: 'Traveler Hearth Bedroll',
    baseRgb: [0.46, 0.20, 0.13],
    rimRgb: [0.76, 0.42, 0.28],
    accentBase: [0.14, 0.20, 0.36],
    accentRim: [0.78, 0.58, 0.26],
    glowHdr: [1.65, 1.14, 0.38],
    windFactor: 0.18,
  },
  guest_bed: {
    kind: 'guest_bed',
    category: 'artisan',
    label: 'Canopy Guest Bed',
    baseRgb: [0.20, 0.12, 0.07],
    rimRgb: [0.46, 0.30, 0.18],
    accentBase: [0.58, 0.52, 0.42],
    accentRim: [0.86, 0.78, 0.64],
    glowHdr: [1.50, 1.04, 0.38],
    windFactor: 0.36,
  },
  guest_bed_held: {
    kind: 'guest_bed_held',
    category: 'artisan',
    label: 'Occupied Canopy Suite',
    baseRgb: [0.22, 0.13, 0.075],
    rimRgb: [0.52, 0.34, 0.20],
    accentBase: [0.64, 0.44, 0.22],
    accentRim: [0.94, 0.74, 0.36],
    glowHdr: [1.72, 1.24, 0.44],
    windFactor: 0.36,
  },
  crate: {
    kind: 'crate',
    category: 'artisan',
    label: 'Artisan Tome & Scroll Rack',
    baseRgb: [0.22, 0.13, 0.072],
    rimRgb: [0.50, 0.34, 0.18],
    accentBase: [0.48, 0.12, 0.12],
    accentRim: [0.86, 0.68, 0.34],
    glowHdr: [1.68, 1.18, 0.40],
    windFactor: 0.14,
  },
  resonance_pylon: {
    kind: 'resonance_pylon',
    category: 'pillar',
    label: 'Dungeon Runic Brazier Pillar',
    baseRgb: [0.11, 0.13, 0.17],
    rimRgb: [0.34, 0.46, 0.56],
    accentBase: [0.44, 0.32, 0.12],
    accentRim: [0.88, 0.70, 0.32],
    glowHdr: [0.36, 1.56, 1.75],
    windFactor: 0,
  },
  bone_block: {
    kind: 'bone_block',
    category: 'pillar',
    label: 'Crypt Ossuary Brazier',
    baseRgb: [0.52, 0.48, 0.40],
    rimRgb: [0.82, 0.78, 0.68],
    accentBase: [0.09, 0.10, 0.12],
    accentRim: [0.30, 0.36, 0.38],
    glowHdr: [0.42, 1.68, 1.58],
    windFactor: 0,
  },
  hollow_frame: {
    kind: 'hollow_frame',
    category: 'pillar',
    label: 'Hollow Boundary Anchor',
    baseRgb: [0.06, 0.048, 0.092],
    rimRgb: [0.34, 0.20, 0.54],
    accentBase: [0.08, 0.18, 0.22],
    accentRim: [0.36, 0.76, 0.80],
    glowHdr: [1.18, 0.56, 1.76],
    windFactor: 0,
  },
  rift_frame: {
    kind: 'rift_frame',
    category: 'pillar',
    label: 'Rift Boundary Anchor',
    baseRgb: [0.08, 0.095, 0.18],
    rimRgb: [0.38, 0.46, 0.72],
    accentBase: [0.56, 0.42, 0.14],
    accentRim: [0.96, 0.80, 0.36],
    glowHdr: [1.76, 1.46, 0.68],
    windFactor: 0,
  },
};

const CATEGORIES: readonly LandmarkCategory[] = [
  'campfire',
  'banner',
  'artisan',
  'pillar',
] as const;

const KIND_COUNT = LANDMARK_KEYS.length; // 12
const CAT_COUNT = CATEGORIES.length;     // 4

const KIND_TO_INDEX: Readonly<Record<LandmarkKind, number>> = {
  great_fire: 0,
  ash_mine: 1,
  ward_turret: 2,
  brood_nest: 3,
  bedroll: 4,
  guest_bed: 5,
  guest_bed_held: 6,
  crate: 7,
  resonance_pylon: 8,
  bone_block: 9,
  hollow_frame: 10,
  rift_frame: 11,
};

const CAT_TO_INDEX: Readonly<Record<LandmarkCategory, number>> = {
  campfire: 0,
  banner: 1,
  artisan: 2,
  pillar: 3,
};

const SURFACE_MOUNT_SET: ReadonlySet<LandmarkKind> = new Set<LandmarkKind>([
  'ward_turret',
  'brood_nest',
  'crate',
  'resonance_pylon',
  'bone_block',
  'hollow_frame',
  'rift_frame',
]);

const KIND_CAT_IDX = new Uint8Array(KIND_COUNT);
const KIND_SURFACE_MOUNT = new Uint8Array(KIND_COUNT);
const BLOCK_ID_TO_KIND_IDX = new Int8Array(256);
BLOCK_ID_TO_KIND_IDX.fill(-1);
const BLOCK_ID_TO_KIND: (LandmarkKind | null)[] = new Array<LandmarkKind | null>(256).fill(null);

for (let i = 0; i < KIND_COUNT; i++) {
  const k = LANDMARK_KEYS[i];
  const cat = LANDMARK_THEMES[k].category;
  KIND_CAT_IDX[i] = CAT_TO_INDEX[cat];
  KIND_SURFACE_MOUNT[i] = SURFACE_MOUNT_SET.has(k) ? 1 : 0;
  const bid = LANDMARK_BLOCK_IDS[k];
  if (bid >= 0 && bid < 256) {
    BLOCK_ID_TO_KIND_IDX[bid] = i;
    BLOCK_ID_TO_KIND[bid] = k;
  }
}

export function landmarkKindFromBlockId(blockId: number): LandmarkKind | null {
  if (blockId < 0 || blockId >= 256 || (blockId | 0) !== blockId) return null;
  return BLOCK_ID_TO_KIND[blockId];
}

export function landmarkCategoryOf(kind: LandmarkKind): LandmarkCategory {
  return LANDMARK_THEMES[kind].category;
}

export function scanNearbyLandmarks(
  world: LandmarkWorldReader,
  px: number,
  py: number,
  pz: number,
  maxItems = 48,
  scanR = 22,
  scanY = 10,
): DetectedLandmark[] {
  const cap = Math.floor(maxItems);
  const r = Math.floor(scanR);
  const ry = Math.floor(scanY);
  if (cap <= 0 || r < 0 || ry < 0) return [];

  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const z0 = Math.floor(pz);
  const found: { item: DetectedLandmark; distSq: number }[] = [];

  for (let dy = -ry; dy <= ry; dy++) {
    const by = y0 + dy;
    for (let dz = -r; dz <= r; dz++) {
      const bz = z0 + dz;
      for (let dx = -r; dx <= r; dx++) {
        const bx = x0 + dx;
        const id = world.getBlock(bx, by, bz);
        if (id <= 0 || id >= 256) continue;
        const kIdx = BLOCK_ID_TO_KIND_IDX[id];
        if (kIdx < 0) continue;
        const surf = KIND_SURFACE_MOUNT[kIdx] === 1;
        if (surf && world.getBlock(bx, by + 1, bz) !== 0) continue;

        const kind = LANDMARK_KEYS[kIdx];
        const cx = bx + 0.5;
        const cy = surf ? by + 1.0 : by;
        const cz = bz + 0.5;
        const ddx = cx - px;
        const ddy = cy - py;
        const ddz = cz - pz;
        const distSq = ddx * ddx + ddy * ddy + ddz * ddz;
        found.push({
          distSq,
          item: {
            key: `${kind}:${bx},${by},${bz}`,
            kind,
            category: LANDMARK_THEMES[kind].category,
            x: bx,
            y: by,
            z: bz,
            cx,
            cy,
            cz,
            surfaceMount: surf,
          },
        });
      }
    }
  }

  found.sort((a, b) => {
    if (a.distSq !== b.distSq) return a.distSq - b.distSq;
    if (a.item.y !== b.item.y) return a.item.y - b.item.y;
    if (a.item.x !== b.item.x) return a.item.x - b.item.x;
    return a.item.z - b.item.z;
  });

  const n = Math.min(cap, found.length);
  const out = new Array<DetectedLandmark>(n);
  for (let i = 0; i < n; i++) out[i] = found[i].item;
  return out;
}

// ============================================================================
// 2. Procedural Sculpting Geometry Helpers (Zero Raw Cube Primitives)
// ============================================================================

const TAU = Math.PI * 2;
const SCRATCH_M4 = new THREE.Matrix4();
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();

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

function mergeSculptedGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.index) {
      const ni = p.toNonIndexed();
      p.dispose();
      parts[i] = ni;
    }
    if (!parts[i].attributes.normal) parts[i].computeVertexNormals();
    totalVerts += parts[i].attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  let off = 0;

  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const cAttr = g.attributes.color as THREE.BufferAttribute | undefined;
    const count = pAttr.count;
    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    if (cAttr) {
      col.set(cAttr.array as Float32Array, off * 3);
    } else {
      col.fill(1, off * 3, (off + count) * 3);
    }
    off += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

function bakeVerticalGradientGeo(
  geo: THREE.BufferGeometry,
  botRgb: RGB,
  midRgb: RGB,
  topRgb: RGB,
  opts: {
    rimRgb?: RGB;
    rimStrength?: number;
    specStrength?: number;
    maxVal?: number;
  } = {},
): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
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
  const maxVal = opts.maxVal ?? 1.25;
  const rimRgb = opts.rimRgb ?? topRgb;
  const rimStrength = opts.rimStrength ?? 0.30;
  const specStrength = opts.specStrength ?? 0.18;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);

    const ndl = clamp(nx * 0.38 + ny * 0.76 + nz * 0.52, -1, 1);
    const diff = 0.54 + 0.54 * smoothstep(-0.55, 0.88, ndl);
    const rim = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 1.8) * rimStrength + Math.max(0, ny) * 0.12;
    const spec = Math.pow(clamp(nx * 0.28 + ny * 0.74 + nz * 0.61, 0, 1), 12) * specStrength;

    let r: number;
    let g: number;
    let b: number;
    if (yNorm < 0.5) {
      const t = yNorm * 2;
      r = lerp(botRgb[0], midRgb[0], t);
      g = lerp(botRgb[1], midRgb[1], t);
      b = lerp(botRgb[2], midRgb[2], t);
    } else {
      const t = (yNorm - 0.5) * 2;
      r = lerp(midRgb[0], topRgb[0], t);
      g = lerp(midRgb[1], topRgb[1], t);
      b = lerp(midRgb[2], topRgb[2], t);
    }

    col[i * 3] = clamp(r * diff + rimRgb[0] * rim + spec, 0, maxVal);
    col[i * 3 + 1] = clamp(g * diff + rimRgb[1] * rim + spec, 0, maxVal);
    col[i * 3 + 2] = clamp(b * diff + rimRgb[2] * rim + spec, 0, maxVal);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** 6-sided faceted diamond ember/ward mote (36 non-indexed vertices, vertex colors <= 1.0). */
function buildMoteOctaGeo(radius: number): THREE.BufferGeometry {
  const sides = 6;
  const h = radius * 1.45;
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
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeVerticalGradientGeo(geo, [0.64, 0.56, 0.56], [0.88, 0.86, 0.88], [1.0, 1.0, 1.0], {
    rimStrength: 0.14,
    specStrength: 0.08,
    maxVal: 1.0,
  });
}

/** Sculpted twisted teardrop flame petal with vertex colors clamped <= 1.0 for HDR modulation. */
function buildFlamePetalGeo(
  height: number,
  radius: number,
  curlX: number,
  curlZ: number,
  botRgb: RGB,
  midRgb: RGB,
  topRgb: RGB,
): THREE.BufferGeometry {
  const segs = 6;
  const sides = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const prof = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const rad = Math.max(0.003, radius * prof * (1.0 - u * 0.24));
    const cx = curlX * u * u;
    const cz = curlZ * Math.sin(u * Math.PI * 0.85);
    const twist = u * 0.92;
    const y = u * height;

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + twist;
      const ripple = 1.0 + 0.15 * Math.sin(a * 3 + u * 2.4);
      pos.push(cx + Math.sin(a) * rad * ripple, y, cz + Math.cos(a) * rad * ripple);
    }
  }

  for (let i = 0; i < segs; i++) {
    const aRow = i * sides;
    const bRow = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(aRow + s, aRow + sn, bRow + s);
      idx.push(aRow + sn, bRow + sn, bRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeVerticalGradientGeo(geo, botRgb, midRgb, topRgb, {
    rimStrength: 0.14,
    specStrength: 0.0,
    maxVal: 1.0,
  });
}

/** Sculpted faceted torus ring lying in the XZ plane for ward sigils, astrolabes, and collars. */
function buildFacetedRingGeo(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  baseRgb: RGB,
  rimRgb: RGB,
  maxVal = 1.0,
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
      pos.push(r * cPhi, minorR * sT * 1.15, r * sPhi);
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
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeVerticalGradientGeo(geo, baseRgb, rimRgb, rimRgb, {
    rimRgb,
    rimStrength: 0.24,
    specStrength: 0.14,
    maxVal,
  });
}

/** Sculpted leather-bound tome with rounded spine, recessed parchment pages & embossed bevels. */
function buildBeveledTomeGeo(
  width: number,
  height: number,
  thickness: number,
  coverBase: RGB,
  coverRim: RGB,
  pageBase: RGB,
  pageRim: RGB,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Rounded leather spine running vertically along -Z edge
  const spineRings: LoftRing[] = [
    { y: 0, rx: thickness * 0.56, rz: thickness * 0.44 },
    { y: height * 0.14, rx: thickness * 0.60, rz: thickness * 0.48 },
    { y: height * 0.50, rx: thickness * 0.58, rz: thickness * 0.46 },
    { y: height * 0.86, rx: thickness * 0.60, rz: thickness * 0.48 },
    { y: height, rx: thickness * 0.56, rz: thickness * 0.44 },
  ];
  parts.push(transformGeo(buildLoftedArmorGeo(spineRings, 8, coverBase, coverRim), 0, 0, -width * 0.44));

  // Twin beveled leather cover boards flanking the parchment page block
  const boardDepth = width * 0.48;
  const boardThick = thickness * 0.22;
  const boardRings: LoftRing[] = [
    { y: 0, rx: boardThick, rz: boardDepth * 0.96 },
    { y: height * 0.06, rx: boardThick * 1.08, rz: boardDepth },
    { y: height * 0.94, rx: boardThick * 1.08, rz: boardDepth },
    { y: height, rx: boardThick, rz: boardDepth * 0.96 },
  ];
  parts.push(
    transformGeo(
      buildLoftedArmorGeo(boardRings, 6, coverBase, coverRim),
      -thickness * 0.36,
      0,
      0,
    ),
  );
  parts.push(
    transformGeo(
      buildLoftedArmorGeo(boardRings, 6, coverBase, coverRim),
      thickness * 0.36,
      0,
      0,
    ),
  );

  // Recessed cream parchment page block
  const pageRings: LoftRing[] = [
    { y: height * 0.035, rx: thickness * 0.30, rz: boardDepth * 0.90 },
    { y: height * 0.50, rx: thickness * 0.31, rz: boardDepth * 0.92 },
    { y: height * 0.965, rx: thickness * 0.30, rz: boardDepth * 0.90 },
  ];
  parts.push(
    transformGeo(
      buildLoftedArmorGeo(pageRings, 6, pageBase, pageRim, { aoStrength: 0.16, metallicSpec: 0.04 }),
      0,
      0,
      0.008,
    ),
  );

  // Twin gilded spine rib bands
  const bandBase: RGB = [0.64, 0.46, 0.14];
  const bandRim: RGB = [0.96, 0.80, 0.36];
  const bandRings: LoftRing[] = [
    { y: -0.008, rx: thickness * 0.64, rz: thickness * 0.52 },
    { y: 0.008, rx: thickness * 0.64, rz: thickness * 0.52 },
  ];
  parts.push(
    transformGeo(buildLoftedArmorGeo(bandRings, 8, bandBase, bandRim), 0, height * 0.24, -width * 0.44),
  );
  parts.push(
    transformGeo(buildLoftedArmorGeo(bandRings, 8, bandBase, bandRim), 0, height * 0.76, -width * 0.44),
  );

  return mergeSculptedGeos(parts);
}

/** Sculpted rolled parchment scroll with flared rolled ends and wax-sealed ribbon tie. */
function buildScrollRollGeo(
  length: number,
  radius: number,
  paperBase: RGB,
  paperRim: RGB,
  tieBase: RGB,
  tieRim: RGB,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const half = length * 0.5;
  const rollRings: LoftRing[] = [
    { y: -half, rx: radius * 1.18, rz: radius * 1.18 },
    { y: -half * 0.86, rx: radius * 0.96, rz: radius * 0.96 },
    { y: 0, rx: radius * 0.92, rz: radius * 0.92 },
    { y: half * 0.86, rx: radius * 0.96, rz: radius * 0.96 },
    { y: half, rx: radius * 1.18, rz: radius * 1.18 },
  ];
  parts.push(buildLoftedArmorGeo(rollRings, 8, paperBase, paperRim, { aoStrength: 0.18, metallicSpec: 0.05 }));

  const tieRings: LoftRing[] = [
    { y: -0.022, rx: radius * 1.16, rz: radius * 1.16 },
    { y: 0, rx: radius * 1.22, rz: radius * 1.22, frontCrest: radius * 0.35 },
    { y: 0.022, rx: radius * 1.16, rz: radius * 1.16 },
  ];
  parts.push(buildLoftedArmorGeo(tieRings, 8, tieBase, tieRim, { aoStrength: 0.18, metallicSpec: 0.22 }));

  return mergeSculptedGeos(parts);
}

/** Compact octagonal brass lantern housing (placed onto bedroll, canopy bed, or artisan tome rack). */
function appendMiniBrassLanternFrame(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  scale = 1.0,
): void {
  const brassBase: RGB = [0.46, 0.32, 0.11];
  const brassRim: RGB = [0.92, 0.74, 0.34];
  const darkBase: RGB = [0.09, 0.08, 0.09];
  const darkRim: RGB = [0.34, 0.28, 0.22];

  // Stepped octagonal base plinth
  const baseRings: LoftRing[] = [
    { y: 0, rx: 0.068 * scale, rz: 0.068 * scale },
    { y: 0.024 * scale, rx: 0.058 * scale, rz: 0.058 * scale },
    { y: 0.040 * scale, rx: 0.048 * scale, rz: 0.048 * scale },
  ];
  parts.push(transformGeo(buildLoftedArmorGeo(baseRings, 8, brassBase, brassRim), x, y, z));

  // 4 slender curved corner struts
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const sx = x + Math.sin(a) * 0.046 * scale;
    const sz = z + Math.cos(a) * 0.046 * scale;
    const strutRings: LoftRing[] = [
      { y: 0.034 * scale, rx: 0.008 * scale, rz: 0.008 * scale },
      { y: 0.088 * scale, rx: 0.009 * scale, rz: 0.009 * scale },
      { y: 0.144 * scale, rx: 0.008 * scale, rz: 0.008 * scale },
    ];
    parts.push(transformGeo(buildLoftedArmorGeo(strutRings, 5, darkBase, darkRim), sx, y, sz));
  }

  // Pagoda bell hood & finial bail cap
  const hoodRings: LoftRing[] = [
    { y: 0.138 * scale, rx: 0.072 * scale, rz: 0.072 * scale },
    { y: 0.168 * scale, rx: 0.048 * scale, rz: 0.048 * scale },
    { y: 0.194 * scale, rx: 0.022 * scale, rz: 0.022 * scale },
    { y: 0.214 * scale, rx: 0.008 * scale, rz: 0.008 * scale },
  ];
  parts.push(transformGeo(buildLoftedArmorGeo(hoodRings, 8, brassBase, brassRim), x, y, z));
}

/** Faceted warm glowing lantern core (vertex colors <= 1.0 for safe HDR modulation). */
function buildMiniLanternGlowGeo(scale = 1.0): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.048 * scale, rx: 0.032 * scale, rz: 0.032 * scale },
    { y: -0.015 * scale, rx: 0.042 * scale, rz: 0.042 * scale },
    { y: 0.022 * scale, rx: 0.040 * scale, rz: 0.040 * scale },
    { y: 0.048 * scale, rx: 0.026 * scale, rz: 0.026 * scale },
  ];
  const geo = buildLoftedArmorGeo(rings, 8, [0.95, 0.82, 0.56], [1.0, 0.96, 0.84], {
    aoStrength: 0.06,
    metallicSpec: 0.0,
  });
  return bakeVerticalGradientGeo(geo, [0.84, 0.56, 0.28], [0.98, 0.84, 0.52], [1.0, 0.96, 0.80], {
    rimStrength: 0.12,
    specStrength: 0.0,
    maxVal: 1.0,
  });
}

// ============================================================================
// 3. Custom GLSL Shaders (NormalBlending Only, Strictly Clamped <= 1.8 HDR)
// ============================================================================

const BANNER_VERT = /* glsl */ `
uniform float uTime;
uniform float uWindStrength;
uniform float uPhase;
varying vec2 vUv;
varying float vWave;
varying vec3 vNormalV;
void main() {
  vUv = uv;
  float pin = clamp(1.0 - uv.y, 0.0, 1.0);
  float flex = pin * (0.32 + 0.68 * pin);
  float wStr = clamp(uWindStrength, 0.0, 1.5);
  float amp = (0.042 + 0.135 * wStr) * flex;
  float freq = 3.1 + 2.5 * wStr;
  float w1 = sin(uv.y * 7.6 + uTime * freq + uPhase + uv.x * 2.2);
  float w2 = cos(uv.x * 6.5 - uTime * (freq * 1.38) + uPhase * 1.7 + uv.y * 4.4) * 0.42;
  float wave = w1 + w2;
  vec3 pos = position;
  pos.z += amp * wave + (0.028 + 0.155 * wStr) * pin * pin;
  pos.x += amp * 0.26 * cos(uv.y * 5.0 + uTime * (freq * 0.82) + uPhase);
  vWave = wave;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const BANNER_FRAG = /* glsl */ `
uniform vec3 uClothBase;
uniform vec3 uClothShade;
uniform vec3 uTrimHdr;
uniform float uEmblemMode;
uniform float uTime;
uniform float uPhase;
varying vec2 vUv;
varying float vWave;
varying vec3 vNormalV;
void main() {
  float cx = abs(vUv.x - 0.5) * 2.0; // 0 at center, 1 at side edges
  if (uEmblemMode < 0.5) {
    // Householder heraldic swallowtail bottom cutout
    float notch = 0.21 * (1.0 - cx);
    if (vUv.y < notch) discard;
  } else {
    // Ruin war-banner frayed & cleft tattered swallowtail cutout
    float fray = 0.18 * (1.0 - cx * 0.92)
      + 0.052 * sin(vUv.x * 26.0 + uPhase) * cos(vUv.x * 11.0);
    if (vUv.y < max(0.025, fray)) discard;
  }

  // Cloth fold shading & woven fabric cross-grain
  float fold = clamp(0.76 + 0.20 * vWave, 0.45, 1.18);
  float weave = 0.94 + 0.06 * sin(vUv.x * 68.0) * sin(vUv.y * 96.0);
  float vGrad = smoothstep(0.05, 0.96, vUv.y);
  vec3 cloth = mix(uClothShade, uClothBase, 0.35 + 0.65 * vGrad) * fold * weave;

  // Border trim along sides and top hem
  float sideTrim = smoothstep(0.84, 0.90, cx) * (1.0 - smoothstep(0.96, 1.0, cx));
  float topTrim = smoothstep(0.92, 0.96, vUv.y);
  float trimMask = clamp(max(sideTrim, topTrim), 0.0, 1.0);

  // Central heraldic emblem
  float emblem = 0.0;
  if (uEmblemMode < 0.5) {
    // Householder gilded diamond + nested inner lozenge + vertical lance line
    vec2 p = vec2((vUv.x - 0.5) * 1.45, (vUv.y - 0.58) * 1.95);
    float d = abs(p.x) + abs(p.y);
    float outerDiamond = smoothstep(0.42, 0.37, d) * smoothstep(0.24, 0.29, d);
    float innerCore = smoothstep(0.16, 0.11, d);
    float lance = smoothstep(0.045, 0.02, abs(p.x)) * smoothstep(0.54, 0.48, abs(p.y));
    emblem = clamp(max(max(outerDiamond, innerCore), lance * 0.72), 0.0, 1.0);
  } else {
    // Ruin war-banner molten cleft-crescent & twin chevron fangs
    vec2 p = vec2((vUv.x - 0.5) * 1.6, (vUv.y - 0.58) * 1.85);
    float r1 = length(p);
    float r2 = length(p - vec2(0.0, 0.14));
    float crescent = smoothstep(0.38, 0.32, r1) * smoothstep(0.24, 0.30, r2);
    float cleft = smoothstep(0.055, 0.02, abs(p.x)) * smoothstep(0.46, 0.38, abs(p.y + 0.06));
    float chev = smoothstep(0.065, 0.025, abs(abs(p.x) * 0.85 + (p.y + 0.34)))
      * smoothstep(0.42, 0.34, abs(p.x));
    emblem = clamp(max(max(crescent, cleft), chev * 0.88), 0.0, 1.0);
  }

  float shimmer = 0.90 + 0.10 * sin(uTime * 2.4 + uPhase + vUv.y * 5.0);
  vec3 accent = uTrimHdr * shimmer;
  vec3 col = mix(cloth, accent, clamp(max(trimMask * 0.78, emblem), 0.0, 1.0));
  // Subtle grazing rim lift
  float rim = pow(clamp(1.0 - abs(vNormalV.z), 0.0, 1.0), 2.2) * 0.14;
  col += uTrimHdr * rim * 0.35;
  col = min(col, vec3(1.8));
  gl_FragColor = vec4(col, 1.0);
}
`;

const GLOW_VERT = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vLocalPos;
void main() {
  vLocalPos = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const GLOW_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uPhase;
uniform float uOpacity;
uniform float uFresnelPower;
uniform float uPulseSpeed;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vLocalPos;
void main() {
  vec3 n = normalize(vNormalV);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, uFresnelPower);
  float pulse = 0.88 + 0.12 * sin(uTime * uPulseSpeed + uPhase + vLocalPos.y * 4.5);
  float coreShade = mix(0.28, 1.0, fresnel);
  vec3 col = uColor * coreShade * pulse;
  col = min(col, vec3(1.8));
  float alpha = clamp(uOpacity * (0.44 + 0.56 * fresnel), 0.0, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

function createBannerClothShaderMat(
  clothBase: RGB,
  clothShade: RGB,
  trimHdr: RGB,
  emblemMode: number,
): THREE.ShaderMaterial {
  const baseCol = new THREE.Color();
  const shadeCol = new THREE.Color();
  const trimCol = new THREE.Color();
  setClampedRGB(baseCol, clothBase[0], clothBase[1], clothBase[2], 1.0);
  setClampedRGB(shadeCol, clothShade[0], clothShade[1], clothShade[2], 1.0);
  setClampedRGB(trimCol, trimHdr[0], trimHdr[1], trimHdr[2], LANDMARK_MAX_HDR);

  return new THREE.ShaderMaterial({
    vertexShader: BANNER_VERT,
    fragmentShader: BANNER_FRAG,
    uniforms: {
      uClothBase: { value: baseCol },
      uClothShade: { value: shadeCol },
      uTrimHdr: { value: trimCol },
      uEmblemMode: { value: emblemMode },
      uTime: { value: 0 },
      uWindStrength: { value: 0.35 },
      uPhase: { value: 0 },
    },
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createLandmarkGlowShaderMat(
  glowHdr: RGB,
  opacity = 0.68,
  fresnelPower = 1.85,
  pulseSpeed = 2.6,
): THREE.ShaderMaterial {
  const c = new THREE.Color();
  setClampedRGB(c, glowHdr[0], glowHdr[1], glowHdr[2], LANDMARK_MAX_HDR);
  return new THREE.ShaderMaterial({
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    uniforms: {
      uColor: { value: c },
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uOpacity: { value: opacity },
      uFresnelPower: { value: fresnelPower },
      uPulseSpeed: { value: pulseSpeed },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 4. Category 1..4 Bespoke Sculpted Geometry Builders
// ============================================================================

interface CampfireGeoSet {
  baseGeo: THREE.BufferGeometry;
  coalGeo: THREE.BufferGeometry;
  flameOuterGeo: THREE.BufferGeometry;
  flameCoreGeo: THREE.BufferGeometry;
  flameY: number;
  moteBaseY: number;
}

function buildGreatFireGeos(): CampfireGeoSet {
  const th = LANDMARK_THEMES.great_fire;
  const parts: THREE.BufferGeometry[] = [];

  // Ash-bed recessed floor disc seated flush at y = 0
  const ashRings: LoftRing[] = [
    { y: 0.0, rx: 0.38, rz: 0.38 },
    { y: 0.032, rx: 0.35, rz: 0.35 },
    { y: 0.048, rx: 0.24, rz: 0.24 },
  ];
  parts.push(
    buildLoftedArmorGeo(ashRings, 8, [0.06, 0.055, 0.055], [0.18, 0.14, 0.12], {
      aoStrength: 0.32,
      metallicSpec: 0.04,
    }),
  );

  // Ring of 8 sculpted faceted river stones seated flush at y = 0
  const stoneCount = 8;
  for (let i = 0; i < stoneCount; i++) {
    const a = (i / stoneCount) * TAU + 0.12;
    const hVar = 0.135 + (i % 3) * 0.024;
    const wVar = 0.115 + ((i + 1) % 2) * 0.022;
    const dVar = 0.095 + (i % 2) * 0.016;
    const stoneRings: LoftRing[] = [
      { y: 0.0, rx: wVar * 0.94, rz: dVar * 0.96 },
      { y: hVar * 0.38, rx: wVar * 1.06, rz: dVar * 1.04, frontCrest: 0.014 },
      { y: hVar * 0.78, rx: wVar * 0.86, rz: dVar * 0.82 },
      { y: hVar, rx: wVar * 0.44, rz: dVar * 0.42 },
    ];
    const shadeShift = (i % 3) * 0.018;
    const sBase: RGB = [th.baseRgb[0] + shadeShift, th.baseRgb[1] + shadeShift, th.baseRgb[2] + shadeShift];
    const stone = buildLoftedArmorGeo(stoneRings, 7, sBase, th.rimRgb, {
      aoStrength: 0.30,
      metallicSpec: 0.08,
    });
    const rPos = 0.375 + (i % 2 === 0 ? 0.012 : -0.010);
    parts.push(
      transformGeo(
        stone,
        Math.sin(a) * rPos,
        0,
        Math.cos(a) * rPos,
        (i % 2 === 0 ? 0.06 : -0.05),
        a + 0.25,
        (i % 3 === 0 ? 0.07 : -0.05),
      ),
    );
  }

  // 4 crisscrossed charred timber logs pitched inward over the ember bed
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const logRings: LoftRing[] = [
      { y: -0.27, rx: 0.056, rz: 0.052 },
      { y: -0.10, rx: 0.052, rz: 0.050 },
      { y: 0.12, rx: 0.046, rz: 0.044 },
      { y: 0.27, rx: 0.036, rz: 0.034 },
    ];
    const logGeo = buildLoftedArmorGeo(logRings, 7, th.accentBase, th.accentRim, {
      aoStrength: 0.28,
      metallicSpec: 0.06,
    });
    const rOff = 0.12;
    parts.push(
      transformGeo(
        logGeo,
        Math.sin(a) * rOff,
        0.13 + (i % 2) * 0.025,
        Math.cos(a) * rOff,
        Math.PI * 0.34,
        a + 0.32,
        0.14 * (i % 2 === 0 ? 1 : -1),
      ),
    );
  }

  // Glowing ember-coal bed mound (vertex colors <= 1.0)
  const coalRings: LoftRing[] = [
    { y: 0.028, rx: 0.27, rz: 0.27 },
    { y: 0.078, rx: 0.23, rz: 0.23, frontCrest: 0.022, backCrest: 0.022 },
    { y: 0.125, rx: 0.15, rz: 0.15 },
    { y: 0.148, rx: 0.06, rz: 0.06 },
  ];
  const coalGeo = bakeVerticalGradientGeo(
    buildLoftedArmorGeo(coalRings, 8, [0.46, 0.14, 0.05], [0.95, 0.48, 0.14]),
    [0.42, 0.10, 0.04],
    [0.86, 0.34, 0.10],
    [1.0, 0.72, 0.26],
    { rimStrength: 0.16, specStrength: 0.0, maxVal: 1.0 },
  );

  // 3 outer crimson-orange dancing flame petals merged in a crown
  const outerParts: THREE.BufferGeometry[] = [
    transformGeo(
      buildFlamePetalGeo(0.54, 0.16, 0.04, 0.03, [0.84, 0.24, 0.06], [0.98, 0.56, 0.14], [1.0, 0.90, 0.44]),
      0,
      0,
      0,
      0.06,
      0.2,
      -0.05,
    ),
    transformGeo(
      buildFlamePetalGeo(0.45, 0.13, -0.045, 0.035, [0.78, 0.20, 0.05], [0.96, 0.50, 0.12], [1.0, 0.86, 0.40]),
      0.075,
      -0.01,
      0.045,
      -0.08,
      2.1,
      0.10,
    ),
    transformGeo(
      buildFlamePetalGeo(0.42, 0.125, 0.035, -0.04, [0.80, 0.22, 0.06], [0.96, 0.52, 0.13], [1.0, 0.88, 0.42]),
      -0.070,
      -0.01,
      -0.045,
      0.09,
      4.3,
      -0.08,
    ),
  ];
  const flameOuterGeo = mergeSculptedGeos(outerParts);

  // Inner solar-amber teardrop flame core
  const flameCoreGeo = buildFlamePetalGeo(
    0.36,
    0.095,
    -0.018,
    0.016,
    [0.94, 0.68, 0.22],
    [1.0, 0.92, 0.58],
    [1.0, 1.0, 0.90],
  );

  return {
    baseGeo: mergeSculptedGeos(parts),
    coalGeo,
    flameOuterGeo,
    flameCoreGeo,
    flameY: 0.13,
    moteBaseY: 0.24,
  };
}

function buildAshMineGeos(): CampfireGeoSet {
  const th = LANDMARK_THEMES.ash_mine;
  const parts: THREE.BufferGeometry[] = [];

  // Low dark blackened forged-iron cauldron ring seated over box [2,0,2,14,3,14] (y = 0..0.1875)
  const rimRings: LoftRing[] = [
    { y: 0.055, rx: 0.355, rz: 0.355 },
    { y: 0.145, rx: 0.415, rz: 0.415 },
    { y: 0.205, rx: 0.438, rz: 0.438 },
    { y: 0.236, rx: 0.418, rz: 0.418 },
    { y: 0.220, rx: 0.340, rz: 0.340 },
  ];
  parts.push(
    buildLoftedArmorGeo(rimRings, 8, th.baseRgb, th.rimRgb, {
      aoStrength: 0.38,
      metallicSpec: 0.16,
    }),
  );

  // 4 forged-iron claw feet flaring visibly outward past the cauldron lip to grip the stone
  const padRings: LoftRing[] = [
    { y: 0.0, rx: 0.054, rz: 0.068, frontCrest: 0.026 },
    { y: 0.024, rx: 0.048, rz: 0.060, frontCrest: 0.018 },
    { y: 0.054, rx: 0.036, rz: 0.042 },
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const claw = buildCurvedHornGeo(0.23, 0.054, 0.0, -0.01, -0.026, 6, 6, th.baseRgb, th.rimRgb);
    parts.push(
      transformGeo(
        claw,
        Math.sin(a) * 0.368,
        0.192,
        Math.cos(a) * 0.368,
        Math.PI * 0.845,
        a,
        0,
      ),
    );
    parts.push(
      transformGeo(
        buildLoftedArmorGeo(padRings, 6, th.baseRgb, th.rimRgb, {
          aoStrength: 0.36,
          metallicSpec: 0.18,
        }),
        Math.sin(a) * 0.472,
        0.0,
        Math.cos(a) * 0.472,
        0,
        a,
        0,
      ),
    );
  }

  // Twin crossed iron grate bars across the firepit mouth
  for (let i = 0; i < 2; i++) {
    const barRings: LoftRing[] = [
      { y: -0.34, rx: 0.018, rz: 0.014 },
      { y: 0, rx: 0.022, rz: 0.018 },
      { y: 0.34, rx: 0.018, rz: 0.014 },
    ];
    parts.push(
      transformGeo(
        buildLoftedArmorGeo(barRings, 6, th.baseRgb, th.rimRgb, {
          aoStrength: 0.34,
          metallicSpec: 0.18,
        }),
        0,
        0.215,
        0,
        Math.PI * 0.5,
        i * Math.PI * 0.5 + Math.PI * 0.25,
        0,
      ),
    );
  }

  // Glowing crimson-ember bed sitting inside the cauldron lip
  const coalRings: LoftRing[] = [
    { y: 0.145, rx: 0.33, rz: 0.33 },
    { y: 0.195, rx: 0.30, rz: 0.30, frontCrest: 0.02, backCrest: 0.02 },
    { y: 0.232, rx: 0.18, rz: 0.18 },
  ];
  const coalGeo = bakeVerticalGradientGeo(
    buildLoftedArmorGeo(coalRings, 8, [0.46, 0.08, 0.04], [0.96, 0.28, 0.10]),
    [0.44, 0.07, 0.04],
    [0.90, 0.24, 0.08],
    [1.0, 0.58, 0.20],
    { rimStrength: 0.14, specStrength: 0.0, maxVal: 1.0 },
  );

  // Twin leaping crimson flame petals
  const outerParts: THREE.BufferGeometry[] = [
    transformGeo(
      buildFlamePetalGeo(0.46, 0.135, 0.05, 0.025, [0.80, 0.14, 0.05], [0.98, 0.38, 0.10], [1.0, 0.78, 0.32]),
      0.055,
      0,
      0.02,
      0.06,
      0.5,
      -0.10,
    ),
    transformGeo(
      buildFlamePetalGeo(0.40, 0.12, -0.05, -0.03, [0.76, 0.12, 0.05], [0.96, 0.34, 0.10], [1.0, 0.74, 0.30]),
      -0.058,
      0,
      -0.025,
      -0.08,
      3.5,
      0.11,
    ),
  ];
  const flameOuterGeo = mergeSculptedGeos(outerParts);

  const flameCoreGeo = buildFlamePetalGeo(
    0.29,
    0.078,
    -0.015,
    0.014,
    [0.94, 0.44, 0.14],
    [1.0, 0.78, 0.36],
    [1.0, 0.96, 0.74],
  );

  return {
    baseGeo: mergeSculptedGeos(parts),
    coalGeo,
    flameOuterGeo,
    flameCoreGeo,
    flameY: 0.215,
    moteBaseY: 0.28,
  };
}

interface BannerGeoSet {
  collarGeo: THREE.BufferGeometry;
  poleGeo: THREE.BufferGeometry;
  clothY: number;
  clothZ: number;
  clothBase: RGB;
  clothShade: RGB;
  trimHdr: RGB;
  emblemMode: number;
}

function buildWardTurretBannerGeos(): BannerGeoSet {
  const th = LANDMARK_THEMES.ward_turret;
  const ironBase = th.baseRgb;
  const ironRim = th.rimRgb;
  const goldBase: RGB = [0.58, 0.42, 0.12];
  const goldRim: RGB = [0.98, 0.82, 0.36];

  // Grounded dark wrought-iron collar (r = 0.255, flush inside 10/16 turret top!)
  const collarParts: THREE.BufferGeometry[] = [];
  const collarRings: LoftRing[] = [
    { y: 0.0, rx: 0.255, rz: 0.255 },
    { y: 0.045, rx: 0.242, rz: 0.242 },
    { y: 0.075, rx: 0.175, rz: 0.175 },
    { y: 0.125, rx: 0.115, rz: 0.115 },
    { y: 0.155, rx: 0.068, rz: 0.068 },
  ];
  collarParts.push(
    buildLoftedArmorGeo(collarRings, 8, ironBase, ironRim, { aoStrength: 0.26, metallicSpec: 0.38 }),
  );
  // Gilded collar ring trim
  collarParts.push(
    transformGeo(buildFacetedRingGeo(0.185, 0.018, 6, 10, goldBase, goldRim, 1.24), 0, 0.062, 0),
  );

  // Tall fluted forged-iron pole (h = 1.68) + gilded spearhead finial + horizontal crossbar (w = 0.72)
  const poleParts: THREE.BufferGeometry[] = [];
  const shaftRings: LoftRing[] = [
    { y: 0.12, rx: 0.040, rz: 0.040 },
    { y: 0.52, rx: 0.034, rz: 0.034 },
    { y: 0.96, rx: 0.030, rz: 0.030 },
    { y: 1.48, rx: 0.028, rz: 0.028 },
    { y: 1.68, rx: 0.036, rz: 0.036 },
  ];
  poleParts.push(
    buildLoftedArmorGeo(shaftRings, 8, ironBase, ironRim, { aoStrength: 0.20, metallicSpec: 0.36 }),
  );

  // Decorative forged shaft collar rings
  poleParts.push(transformGeo(buildFacetedRingGeo(0.044, 0.012, 6, 8, goldBase, goldRim, 1.24), 0, 0.86, 0));
  poleParts.push(transformGeo(buildFacetedRingGeo(0.046, 0.013, 6, 8, goldBase, goldRim, 1.24), 0, 1.56, 0));

  // Sculpted gilded spearhead finial (y = 1.68..2.02)
  const finialRings: LoftRing[] = [
    { y: 1.68, rx: 0.046, rz: 0.038 },
    { y: 1.74, rx: 0.032, rz: 0.024 },
    { y: 1.82, rx: 0.088, rz: 0.030, frontCrest: 0.016, backCrest: 0.016, sideFlare: 0.18 },
    { y: 1.92, rx: 0.048, rz: 0.020 },
    { y: 2.02, rx: 0.005, rz: 0.005 },
  ];
  poleParts.push(
    buildLoftedArmorGeo(finialRings, 8, goldBase, goldRim, { aoStrength: 0.16, metallicSpec: 0.44 }),
  );

  // Forged horizontal crossbar (w = 0.72) at y = 1.56
  const barRings: LoftRing[] = [
    { y: -0.36, rx: 0.020, rz: 0.020 },
    { y: -0.18, rx: 0.022, rz: 0.022 },
    { y: 0.0, rx: 0.026, rz: 0.026 },
    { y: 0.18, rx: 0.022, rz: 0.022 },
    { y: 0.36, rx: 0.020, rz: 0.020 },
  ];
  poleParts.push(
    transformGeo(
      buildLoftedArmorGeo(barRings, 8, ironBase, ironRim, { metallicSpec: 0.38 }),
      0,
      1.56,
      0.018,
      0,
      0,
      Math.PI * 0.5,
    ),
  );

  // Turned gilded crossbar end-caps (x = +-0.38)
  for (const sgn of [-1, 1]) {
    const capRings: LoftRing[] = [
      { y: 0, rx: 0.024, rz: 0.024 },
      { y: 0.028, rx: 0.042, rz: 0.042 },
      { y: 0.056, rx: 0.028, rz: 0.028 },
      { y: 0.082, rx: 0.006, rz: 0.006 },
    ];
    poleParts.push(
      transformGeo(
        buildLoftedArmorGeo(capRings, 8, goldBase, goldRim, { metallicSpec: 0.44 }),
        sgn * 0.36,
        1.56,
        0.018,
        0,
        0,
        -sgn * Math.PI * 0.5,
      ),
    );
  }

  return {
    collarGeo: mergeSculptedGeos(collarParts),
    poleGeo: mergeSculptedGeos(poleParts),
    clothY: 1.54,
    clothZ: 0.022,
    clothBase: [0.06, 0.15, 0.40],
    clothShade: [0.028, 0.065, 0.20],
    trimHdr: th.glowHdr,
    emblemMode: 0.0,
  };
}

function buildBroodNestBannerGeos(): BannerGeoSet {
  const th = LANDMARK_THEMES.brood_nest;
  const basaltBase = th.baseRgb;
  const basaltRim = th.rimRgb;
  const bronzeBase: RGB = [0.44, 0.18, 0.10];
  const bronzeRim: RGB = [0.84, 0.42, 0.22];

  // Grounded dark basalt-iron spiked collar
  const collarParts: THREE.BufferGeometry[] = [];
  const collarRings: LoftRing[] = [
    { y: 0.0, rx: 0.30, rz: 0.30 },
    { y: 0.055, rx: 0.27, rz: 0.27 },
    { y: 0.115, rx: 0.16, rz: 0.16 },
    { y: 0.165, rx: 0.085, rz: 0.085 },
  ];
  collarParts.push(
    buildLoftedArmorGeo(collarRings, 7, basaltBase, basaltRim, { aoStrength: 0.30, metallicSpec: 0.30 }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const spike = buildCurvedHornGeo(0.18, 0.036, 0, -0.02, 0.07, 5, 5, basaltBase, basaltRim);
    collarParts.push(
      transformGeo(spike, Math.sin(a) * 0.22, 0.05, Math.cos(a) * 0.22, 0.42, a, 0),
    );
  }

  // Weathered jagged war-pole + twin curved horn crossbar finials
  const poleParts: THREE.BufferGeometry[] = [];
  const shaftRings: LoftRing[] = [
    { y: 0.12, rx: 0.044, rz: 0.042 },
    { y: 0.56, rx: 0.036, rz: 0.038, xOff: 0.008 },
    { y: 1.04, rx: 0.034, rz: 0.034, xOff: -0.008 },
    { y: 1.52, rx: 0.032, rz: 0.032 },
    { y: 1.72, rx: 0.042, rz: 0.040 },
  ];
  poleParts.push(
    buildLoftedArmorGeo(shaftRings, 7, basaltBase, basaltRim, { aoStrength: 0.24, metallicSpec: 0.32 }),
  );

  // Spiked war-finial crown at pole apex (y = 1.72..2.06)
  const apexRings: LoftRing[] = [
    { y: 1.72, rx: 0.052, rz: 0.042 },
    { y: 1.82, rx: 0.082, rz: 0.032, frontCrest: 0.022, backCrest: 0.022, sideFlare: 0.24 },
    { y: 1.96, rx: 0.038, rz: 0.018 },
    { y: 2.06, rx: 0.005, rz: 0.005 },
  ];
  poleParts.push(
    buildLoftedArmorGeo(apexRings, 7, bronzeBase, bronzeRim, { aoStrength: 0.20, metallicSpec: 0.38 }),
  );

  // Crossbar rod (w = 0.74) at y = 1.58
  const barRings: LoftRing[] = [
    { y: -0.37, rx: 0.024, rz: 0.022 },
    { y: 0.0, rx: 0.030, rz: 0.028 },
    { y: 0.37, rx: 0.024, rz: 0.022 },
  ];
  poleParts.push(
    transformGeo(
      buildLoftedArmorGeo(barRings, 7, basaltBase, basaltRim, { metallicSpec: 0.34 }),
      0,
      1.58,
      0.018,
      0,
      0,
      Math.PI * 0.5,
    ),
  );

  // Twin curved horn crossbar finials (buildCurvedHornGeo) sweeping outward & upward
  for (const sgn of [-1, 1]) {
    const horn = buildCurvedHornGeo(0.24, 0.034, sgn * 0.14, 0.06, 0.04, 7, 6, bronzeBase, bronzeRim);
    poleParts.push(
      transformGeo(horn, sgn * 0.35, 1.58, 0.018, 0.08, 0, -sgn * 0.52),
    );
  }

  return {
    collarGeo: mergeSculptedGeos(collarParts),
    poleGeo: mergeSculptedGeos(poleParts),
    clothY: 1.56,
    clothZ: 0.022,
    clothBase: [0.38, 0.058, 0.068],
    clothShade: [0.15, 0.022, 0.030],
    trimHdr: th.glowHdr,
    emblemMode: 1.0,
  };
}

interface ArtisanGeoSet {
  baseGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry | null;
  canopyY: number;
  glowGeo: THREE.BufferGeometry;
  lanternPos: readonly [number, number, number];
  hangingLantern: boolean;
}

function buildBedrollGeos(): ArtisanGeoSet {
  const th = LANDMARK_THEMES.bedroll;
  const parts: THREE.BufferGeometry[] = [];
  const topY = 0.315; // Sits cleanly over box [0,0,0,16,5,16] (5/16 = 0.3125)

  // Sculpted plump rolled ochre bolster pillow along head end (z = -0.30)
  const ochreBase: RGB = [0.64, 0.45, 0.18];
  const ochreRim: RGB = [0.92, 0.74, 0.38];
  const pillowRings: LoftRing[] = [
    { y: -0.37, rx: 0.042, rz: 0.048 },
    { y: -0.31, rx: 0.080, rz: 0.092 },
    { y: 0.0, rx: 0.086, rz: 0.098 },
    { y: 0.31, rx: 0.080, rz: 0.092 },
    { y: 0.37, rx: 0.042, rz: 0.048 },
  ];
  parts.push(
    transformGeo(
      buildLoftedArmorGeo(pillowRings, 8, ochreBase, ochreRim, { aoStrength: 0.22, metallicSpec: 0.04 }),
      0,
      topY + 0.072,
      -0.30,
      0,
      0,
      Math.PI * 0.5,
    ),
  );

  // Twin leather cinch straps wrapping the bolster pillow
  const strapBase: RGB = [0.22, 0.12, 0.06];
  const strapRim: RGB = [0.46, 0.28, 0.15];
  for (const sx of [-0.22, 0.22]) {
    parts.push(
      transformGeo(
        buildFacetedRingGeo(0.089, 0.012, 6, 10, strapBase, strapRim, 1.15),
        sx,
        topY + 0.072,
        -0.30,
        0,
        0,
        Math.PI * 0.5,
      ),
    );
  }

  // Beveled multi-fold woven terracotta-indigo quilt blanket crowning the bedroll
  const quiltMain = buildCurvedPlateGeo(0.84, 0.56, 0.042, 0.036, th.baseRgb, th.rimRgb, {
    taperBot: 0.96,
    flareOut: 0.02,
    notchBot: 0.0,
  });
  parts.push(transformGeo(quiltMain, 0, topY + 0.024, -0.14, -Math.PI * 0.5, 0, 0));

  // Folded indigo turn-back cuff near the pillow
  const cuff = buildCurvedPlateGeo(0.86, 0.16, 0.048, 0.032, th.accentBase, [0.36, 0.48, 0.74], {
    taperBot: 0.98,
    flareOut: 0.02,
    notchBot: 0.0,
  });
  parts.push(transformGeo(cuff, 0, topY + 0.042, -0.16, -Math.PI * 0.5, 0, 0));

  // Tiny warm brass trail lantern resting at the front-right corner
  appendMiniBrassLanternFrame(parts, 0.34, topY, 0.33, 0.94);

  return {
    baseGeo: mergeSculptedGeos(parts),
    canopyGeo: null,
    canopyY: 0,
    glowGeo: buildMiniLanternGlowGeo(0.94),
    lanternPos: [0.34, topY + 0.088, 0.33],
    hangingLantern: false,
  };
}

function buildCanopyBedGeos(held: boolean): ArtisanGeoSet {
  const th = held ? LANDMARK_THEMES.guest_bed_held : LANDMARK_THEMES.guest_bed;
  const parts: THREE.BufferGeometry[] = [];
  const topY = 0.565; // Sits cleanly over box [0,0,0,16,9,16] (9/16 = 0.5625)

  const woodBase = th.baseRgb;
  const woodRim = th.rimRgb;
  const brassBase: RGB = [0.52, 0.36, 0.12];
  const brassRim: RGB = [0.94, 0.76, 0.34];

  // 4 lathe-turned dark-oak canopy corner posts (+-0.45, rising y = 0..1.60)
  const postRings: LoftRing[] = [
    { y: 0.0, rx: 0.046, rz: 0.046 },
    { y: 0.12, rx: 0.042, rz: 0.042 },
    { y: 0.56, rx: 0.036, rz: 0.036 },
    { y: 0.64, rx: 0.048, rz: 0.048 }, // carved bulb collar above mattress
    { y: 0.72, rx: 0.032, rz: 0.032 },
    { y: 1.44, rx: 0.030, rz: 0.030 },
    { y: 1.52, rx: 0.044, rz: 0.044 }, // capital collar
    { y: 1.58, rx: 0.026, rz: 0.026 },
    { y: 1.64, rx: 0.008, rz: 0.008 }, // finial tip
  ];
  for (const sx of [-0.45, 0.45]) {
    for (const sz of [-0.45, 0.45]) {
      parts.push(
        transformGeo(
          buildLoftedArmorGeo(postRings, 8, woodBase, woodRim, { aoStrength: 0.24, metallicSpec: 0.14 }),
          sx,
          0,
          sz,
        ),
      );
    }
  }

  // Carved horizontal canopy tie-rails connecting the 4 posts at y = 1.50
  const railRings: LoftRing[] = [
    { y: -0.45, rx: 0.022, rz: 0.022 },
    { y: 0, rx: 0.026, rz: 0.026 },
    { y: 0.45, rx: 0.022, rz: 0.022 },
  ];
  for (const sz of [-0.45, 0.45]) {
    parts.push(
      transformGeo(buildLoftedArmorGeo(railRings, 6, woodBase, woodRim), 0, 1.50, sz, 0, 0, Math.PI * 0.5),
    );
  }
  for (const sx of [-0.45, 0.45]) {
    parts.push(
      transformGeo(buildLoftedArmorGeo(railRings, 6, woodBase, woodRim), sx, 1.50, 0, Math.PI * 0.5, 0, 0),
    );
  }

  // Sculpted beveled dark-oak side-rail apron connecting all 4 corner posts beneath the quilt deck
  const apronFrontBackRings: LoftRing[] = [
    { y: -0.45, rx: 0.072, rz: 0.028, frontCrest: 0.009, backCrest: 0.009 },
    { y: -0.24, rx: 0.068, rz: 0.030, frontCrest: 0.010, backCrest: 0.010 },
    { y: 0.0, rx: 0.062, rz: 0.030, frontCrest: 0.011, backCrest: 0.011 },
    { y: 0.24, rx: 0.068, rz: 0.030, frontCrest: 0.010, backCrest: 0.010 },
    { y: 0.45, rx: 0.072, rz: 0.028, frontCrest: 0.009, backCrest: 0.009 },
  ];
  for (const sz of [-0.45, 0.45]) {
    parts.push(
      transformGeo(
        buildLoftedArmorGeo(apronFrontBackRings, 8, woodBase, woodRim, { aoStrength: 0.28, metallicSpec: 0.14 }),
        0,
        topY - 0.062,
        sz,
        0,
        0,
        Math.PI * 0.5,
      ),
    );
  }
  const apronSideRings: LoftRing[] = [
    { y: -0.45, rx: 0.028, rz: 0.072, sideFlare: 0.16 },
    { y: -0.24, rx: 0.030, rz: 0.068, sideFlare: 0.18 },
    { y: 0.0, rx: 0.030, rz: 0.062, sideFlare: 0.20 },
    { y: 0.24, rx: 0.030, rz: 0.068, sideFlare: 0.18 },
    { y: 0.45, rx: 0.028, rz: 0.072, sideFlare: 0.16 },
  ];
  for (const sx of [-0.45, 0.45]) {
    parts.push(
      transformGeo(
        buildLoftedArmorGeo(apronSideRings, 8, woodBase, woodRim, { aoStrength: 0.28, metallicSpec: 0.14 }),
        sx,
        topY - 0.062,
        0,
        Math.PI * 0.5,
        0,
        0,
      ),
    );
  }

  // Recessed dark-oak under-deck frame skirt & fitted linen mattress pan so the bed reads solid from low angles
  const underWoodBase: RGB = [woodBase[0] * 0.68, woodBase[1] * 0.68, woodBase[2] * 0.72];
  const underWoodRim: RGB = [woodRim[0] * 0.72, woodRim[1] * 0.72, woodRim[2] * 0.74];
  const skirtR = 0.432 * Math.SQRT2;
  const underDeckRings: LoftRing[] = [
    { y: topY - 0.132, rx: skirtR * 0.88, rz: skirtR * 0.88 },
    { y: topY - 0.098, rx: skirtR * 0.96, rz: skirtR * 0.96 },
    { y: topY - 0.030, rx: skirtR, rz: skirtR },
    { y: topY - 0.008, rx: skirtR * 0.98, rz: skirtR * 0.98 },
  ];
  parts.push(
    transformGeo(
      buildLoftedArmorGeo(underDeckRings, 4, underWoodBase, underWoodRim, { aoStrength: 0.34, metallicSpec: 0.08 }),
      0,
      0,
      0,
      0,
      Math.PI * 0.25,
      0,
    ),
  );

  // Recessed tucked linen mattress deck seated cleanly inside the oak apron lip beneath the quilt
  const mattR = 0.422 * Math.SQRT2;
  const mattRings: LoftRing[] = [
    { y: topY - 0.012, rx: mattR, rz: mattR },
    { y: topY + 0.010, rx: mattR * 0.99, rz: mattR * 0.99 },
    { y: topY + 0.022, rx: mattR * 0.94, rz: mattR * 0.94 },
  ];
  parts.push(
    transformGeo(
      buildLoftedArmorGeo(mattRings, 4, th.accentBase, th.accentRim, { aoStrength: 0.16, metallicSpec: 0.04 }),
      0,
      0,
      0,
      0,
      Math.PI * 0.25,
      0,
    ),
  );

  // Carved headboard arch crest along z = -0.45 & low matching footboard crest along z = +0.44
  const headCrest = buildCurvedPlateGeo(0.84, 0.34, 0.045, 0.034, woodBase, woodRim, {
    taperBot: 0.96,
    flareOut: 0.02,
    notchBot: 0.0,
  });
  parts.push(transformGeo(headCrest, 0, topY + 0.36, -0.43, 0, 0, 0));

  const footCrest = buildCurvedPlateGeo(0.82, 0.10, 0.024, 0.028, woodBase, woodRim, {
    taperBot: 0.98,
    flareOut: 0.01,
    notchBot: 0.0,
  });
  parts.push(transformGeo(footCrest, 0, topY + 0.085, 0.435, 0, Math.PI, 0));

  // Sculpted folded crimson-gold quilt & plump bolster pillow atop y = 0.57
  const quiltBase: RGB = held ? [0.54, 0.12, 0.12] : [0.44, 0.12, 0.15];
  const quiltRim: RGB = held ? [0.92, 0.62, 0.24] : [0.78, 0.42, 0.28];
  const quilt = buildCurvedPlateGeo(0.78, 0.58, 0.048, 0.040, quiltBase, quiltRim, {
    taperBot: 0.96,
    flareOut: 0.02,
    notchBot: 0.0,
  });
  parts.push(transformGeo(quilt, 0, topY + 0.026, -0.14, -Math.PI * 0.5, 0, 0));

  const pillowRings: LoftRing[] = [
    { y: -0.34, rx: 0.045, rz: 0.052 },
    { y: -0.26, rx: 0.078, rz: 0.092 },
    { y: 0, rx: 0.084, rz: 0.098 },
    { y: 0.26, rx: 0.078, rz: 0.092 },
    { y: 0.34, rx: 0.045, rz: 0.052 },
  ];
  parts.push(
    transformGeo(
      buildLoftedArmorGeo(pillowRings, 8, th.accentBase, th.accentRim, { aoStrength: 0.18, metallicSpec: 0.04 }),
      0,
      topY + 0.076,
      -0.29,
      0,
      0,
      Math.PI * 0.5,
    ),
  );

  // Small forged bracket arm on front-right post for hanging brass lantern
  const hookRings: LoftRing[] = [
    { y: 0, rx: 0.010, rz: 0.010 },
    { y: 0.14, rx: 0.008, rz: 0.008 },
  ];
  parts.push(
    transformGeo(
      buildLoftedArmorGeo(hookRings, 5, brassBase, brassRim),
      0.44,
      1.45,
      0.44,
      -0.42,
      Math.PI * 0.25,
      0.72,
    ),
  );

  // Arched woven linen canopy roof & 4 scalloped valance drapes (mounted to canopyPivot at y = 1.50)
  const canopyParts: THREE.BufferGeometry[] = [];
  const roofBase = th.accentBase;
  const roofRim = th.accentRim;
  const roofRings: LoftRing[] = [
    { y: 0.0, rx: 0.49, rz: 0.49 },
    { y: 0.09, rx: 0.40, rz: 0.40 },
    { y: 0.16, rx: 0.24, rz: 0.24 },
    { y: 0.20, rx: 0.06, rz: 0.06 },
  ];
  canopyParts.push(
    buildLoftedArmorGeo(roofRings, 8, roofBase, roofRim, { aoStrength: 0.18, metallicSpec: 0.06 }),
  );
  // 4 scalloped linen valances around canopy rim
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const val = buildCurvedPlateGeo(0.86, 0.16, 0.036, 0.018, roofBase, roofRim, {
      taperBot: 0.94,
      flareOut: 0.06,
      notchBot: 0.032,
    });
    canopyParts.push(
      transformGeo(val, Math.sin(a) * 0.455, 0.01, Math.cos(a) * 0.455, 0, a, 0),
    );
  }

  // Hanging brass corner lantern cage + glowing amber core merged/grouped cleanly
  // Put cage inside baseGeo or glowGeo? Let's put the brass lantern frame in a swaying lanternPivot?
  // For clean simplicity and zero overlap, we put the hanging lantern core in glowGeo and attach the
  // miniature brass hood & cage around it at the lanternPivot! Wait: if glowGeo has vertex colors <= 1.0
  // and HDR material, putting brass cage in baseGeo at the corner works, OR better: build a hanging
  // lantern glow crystal + gilded cage collar right inside `baseGeo` at (0.36, 1.24, 0.36) while `glowGeo`
  // breathes softly inside the cage! That keeps brass non-HDR and the glass strictly HDR!
  appendMiniBrassLanternFrame(parts, 0.36, 1.23, 0.36, 0.96);

  return {
    baseGeo: mergeSculptedGeos(parts),
    canopyGeo: mergeSculptedGeos(canopyParts),
    canopyY: 1.50,
    glowGeo: buildMiniLanternGlowGeo(0.96),
    lanternPos: [0.36, 1.32, 0.36],
    hangingLantern: true,
  };
}

function buildCrateTomeRackGeos(): ArtisanGeoSet {
  const th = LANDMARK_THEMES.crate;
  const parts: THREE.BufferGeometry[] = [];
  const oakBase = th.baseRgb;
  const oakRim = th.rimRgb;
  const brassBase: RGB = [0.54, 0.38, 0.13];
  const brassRim: RGB = [0.94, 0.76, 0.36];
  const pageBase: RGB = [0.76, 0.68, 0.50];
  const pageRim: RGB = [0.94, 0.88, 0.72];

  // Beveled dark-oak timber rack / lectern plinth sitting flush at y = 0 (y + 1.0 in world)
  const plinthRings: LoftRing[] = [
    { y: 0.0, rx: 0.43, rz: 0.36 },
    { y: 0.042, rx: 0.41, rz: 0.34 },
    { y: 0.072, rx: 0.37, rz: 0.30 },
  ];
  parts.push(
    buildLoftedArmorGeo(plinthRings, 8, oakBase, oakRim, { aoStrength: 0.26, metallicSpec: 0.12 }),
  );

  // Rear angled dark-oak backrest rail
  const backRest = buildCurvedPlateGeo(0.72, 0.24, 0.032, 0.034, oakBase, oakRim, {
    taperBot: 0.96,
    flareOut: 0.02,
    notchBot: 0.0,
  });
  parts.push(transformGeo(backRest, 0.02, 0.28, -0.22, -0.18, 0, 0));

  // Twin scrolled brass bookends clamping the standing tomes
  for (const sx of [-0.14, 0.34]) {
    const fin = buildCurvedHornGeo(0.24, 0.028, sx < 0 ? -0.04 : 0.04, 0.02, 0.06, 6, 6, brassBase, brassRim);
    parts.push(transformGeo(fin, sx, 0.068, -0.02, 0.12, 0, 0));
  }

  // 3 upright/angled sculpted leather-bound tomes (crimson, royal navy, forest emerald)
  const crimsonTome = buildBeveledTomeGeo(
    0.26, 0.34, 0.078,
    [0.48, 0.10, 0.11], [0.84, 0.34, 0.26],
    pageBase, pageRim,
  );
  parts.push(transformGeo(crimsonTome, -0.04, 0.068, -0.03, 0.04, 0.14, 0.10));

  const navyTome = buildBeveledTomeGeo(
    0.25, 0.31, 0.072,
    [0.10, 0.18, 0.40], [0.34, 0.50, 0.80],
    pageBase, pageRim,
  );
  parts.push(transformGeo(navyTome, 0.08, 0.068, -0.04, 0.02, -0.08, 0.04));

  const forestTome = buildBeveledTomeGeo(
    0.24, 0.29, 0.070,
    [0.11, 0.30, 0.16], [0.34, 0.62, 0.38],
    pageBase, pageRim,
  );
  parts.push(transformGeo(forestTome, 0.21, 0.068, -0.02, -0.03, -0.16, -0.12));

  // 4th ochre codex resting flat beside the upright stack
  const ochreTome = buildBeveledTomeGeo(
    0.25, 0.28, 0.066,
    [0.54, 0.34, 0.11], [0.88, 0.66, 0.28],
    pageBase, pageRim,
  );
  parts.push(transformGeo(ochreTome, 0.06, 0.108, 0.19, 0, 0.46, Math.PI * 0.5));

  // 5th item: twin rolled parchment scrolls with crimson wax-seal ribbons nestled diagonally
  const scroll1 = buildScrollRollGeo(0.34, 0.036, pageBase, pageRim, [0.58, 0.10, 0.10], [0.92, 0.34, 0.24]);
  parts.push(transformGeo(scroll1, 0.08, 0.175, 0.19, 0.08, 0.32, Math.PI * 0.48));

  const scroll2 = buildScrollRollGeo(0.30, 0.032, pageBase, pageRim, [0.16, 0.28, 0.52], [0.46, 0.66, 0.92]);
  parts.push(transformGeo(scroll2, 0.20, 0.125, 0.18, -0.14, -0.52, Math.PI * 0.44));

  // Tiny warm brass reading lantern perched at the front-left corner
  appendMiniBrassLanternFrame(parts, -0.28, 0.052, 0.18, 0.98);

  return {
    baseGeo: mergeSculptedGeos(parts),
    canopyGeo: null,
    canopyY: 0,
    glowGeo: buildMiniLanternGlowGeo(0.98),
    lanternPos: [-0.28, 0.142, 0.18],
    hangingLantern: false,
  };
}

interface PillarGeoSet {
  capitalGeo: THREE.BufferGeometry;
  ringGeo: THREE.BufferGeometry;
  coreGeo: THREE.BufferGeometry;
  coreY: number;
  ringY: number;
}

function buildPillarKindGeos(kind: 'resonance_pylon' | 'bone_block' | 'hollow_frame' | 'rift_frame'): PillarGeoSet {
  const th = LANDMARK_THEMES[kind];
  const parts: THREE.BufferGeometry[] = [];
  const capR = kind === 'resonance_pylon' ? 0.255 : 0.38; // flush inside 10/16 for resonance_pylon!

  // Fluted sculpted octagonal stone/bone/obsidian capital plinth + cornice
  const capRings: LoftRing[] = [
    { y: 0.0, rx: capR, rz: capR },
    { y: 0.06, rx: capR * 0.94, rz: capR * 0.94 },
    { y: 0.15, rx: capR * 0.78, rz: capR * 0.78, sideFlare: 0.08 },
    { y: 0.25, rx: capR * 0.92, rz: capR * 0.92, frontCrest: 0.018, backCrest: 0.018 },
    { y: 0.32, rx: capR * 1.02, rz: capR * 1.02 },
    { y: 0.35, rx: capR * 0.72, rz: capR * 0.72 },
  ];
  parts.push(
    buildLoftedArmorGeo(capRings, 8, th.baseRgb, th.rimRgb, {
      aoStrength: 0.28,
      metallicSpec: kind === 'hollow_frame' || kind === 'rift_frame' ? 0.34 : 0.18,
    }),
  );

  // Decorative collar band around capital waist
  parts.push(
    transformGeo(
      buildFacetedRingGeo(capR * 0.84, 0.022, 6, 10, th.accentBase, th.accentRim, 1.24),
      0,
      0.16,
      0,
    ),
  );

  if (kind === 'resonance_pylon') {
    // 4 curved gilded-iron brazier ribs arching around the hovering arcane crystal
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI * 0.25;
      const rib = buildCurvedHornGeo(0.40, 0.032, 0, 0.04, -0.075, 7, 6, th.accentBase, th.accentRim);
      parts.push(transformGeo(rib, Math.sin(a) * 0.22, 0.26, Math.cos(a) * 0.22, -0.22, a, 0));
    }

    const ringGeo = buildFacetedRingGeo(0.24, 0.022, 6, 16, [0.46, 0.84, 0.94], [0.88, 0.98, 1.0], 1.0);
    const coreRings: LoftRing[] = [
      { y: -0.17, rx: 0.006, rz: 0.006 },
      { y: -0.06, rx: 0.088, rz: 0.088 },
      { y: 0.05, rx: 0.098, rz: 0.098, frontCrest: 0.018, backCrest: 0.018 },
      { y: 0.20, rx: 0.006, rz: 0.006 },
    ];
    const coreGeo = bakeVerticalGradientGeo(
      buildLoftedArmorGeo(coreRings, 6, [0.36, 0.82, 0.96], [0.88, 0.98, 1.0]),
      [0.32, 0.72, 0.90],
      [0.64, 0.92, 0.98],
      [0.96, 1.0, 1.0],
      { rimStrength: 0.16, specStrength: 0.0, maxVal: 1.0 },
    );

    return { capitalGeo: mergeSculptedGeos(parts), ringGeo, coreGeo, coreY: 0.58, ringY: 0.58 };
  }

  if (kind === 'bone_block') {
    // 4 curved ossuary rib-cage prongs cradling the spectral crypt flame
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI * 0.25;
      const rib = buildCurvedHornGeo(0.46, 0.042, 0, 0.06, -0.13, 7, 6, th.baseRgb, th.rimRgb);
      parts.push(transformGeo(rib, Math.sin(a) * 0.31, 0.26, Math.cos(a) * 0.31, -0.32, a, 0));
    }

    const ringGeo = buildFacetedRingGeo(0.28, 0.024, 6, 16, [0.38, 0.88, 0.82], [0.86, 1.0, 0.96], 1.0);
    const flameParts: THREE.BufferGeometry[] = [
      buildFlamePetalGeo(0.36, 0.105, 0.026, 0.020, [0.28, 0.78, 0.74], [0.62, 0.96, 0.92], [0.94, 1.0, 1.0]),
      transformGeo(
        buildFlamePetalGeo(0.26, 0.075, -0.025, 0.022, [0.24, 0.72, 0.68], [0.58, 0.94, 0.90], [0.92, 1.0, 0.98]),
        0.04,
        -0.01,
        0.02,
        0.06,
        2.2,
        -0.08,
      ),
    ];
    const coreGeo = transformGeo(mergeSculptedGeos(flameParts), 0, -0.16, 0);

    return { capitalGeo: mergeSculptedGeos(parts), ringGeo, coreGeo, coreY: 0.56, ringY: 0.54 };
  }

  if (kind === 'hollow_frame') {
    // 4 angled dark-obsidian corner ward-claws flaring outward & curving upward
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI * 0.25;
      const claw = buildCurvedHornGeo(0.46, 0.046, 0, 0.04, 0.09, 7, 6, th.baseRgb, th.rimRgb);
      parts.push(transformGeo(claw, Math.sin(a) * 0.30, 0.25, Math.cos(a) * 0.30, 0.24, a, 0));
    }

    const ringGeo = buildFacetedRingGeo(0.30, 0.024, 6, 16, [0.58, 0.38, 0.94], [0.88, 0.96, 1.0], 1.0);
    // Faceted obsidian-violet anchor shard
    const shardRings: LoftRing[] = [
      { y: -0.20, rx: 0.006, rz: 0.006 },
      { y: -0.07, rx: 0.082, rz: 0.096 },
      { y: 0.08, rx: 0.092, rz: 0.080, frontCrest: 0.022 },
      { y: 0.24, rx: 0.006, rz: 0.006 },
    ];
    const coreGeo = bakeVerticalGradientGeo(
      buildLoftedArmorGeo(shardRings, 6, [0.48, 0.26, 0.88], [0.86, 0.62, 1.0]),
      [0.34, 0.20, 0.72],
      [0.68, 0.42, 0.96],
      [0.92, 0.82, 1.0],
      { rimStrength: 0.16, specStrength: 0.0, maxVal: 1.0 },
    );

    return { capitalGeo: mergeSculptedGeos(parts), ringGeo, coreGeo, coreY: 0.62, ringY: 0.62 };
  }

  // rift_frame: 4 gilded celestial corner ward-fins + dual astrolabe ring + diamond capstone
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const fin = buildCurvedPlateGeo(0.16, 0.38, 0.042, 0.022, th.accentBase, th.accentRim, {
      taperBot: 0.42,
      flareOut: 0.18,
      notchBot: 0.04,
    });
    parts.push(
      transformGeo(fin, Math.sin(a) * 0.32, 0.64, Math.cos(a) * 0.32, -0.26, a, 0),
    );
  }

  // Dual-inclined celestial astrolabe ring
  const ringA = buildFacetedRingGeo(0.31, 0.020, 6, 16, [0.92, 0.76, 0.36], [1.0, 0.96, 0.78], 1.0);
  const ringB = transformGeo(
    buildFacetedRingGeo(0.24, 0.016, 6, 14, [0.54, 0.88, 0.98], [0.92, 0.98, 1.0], 1.0),
    0,
    0,
    0,
    0.68,
    0.45,
    0.32,
  );
  const ringGeo = mergeSculptedGeos([ringA, ringB]);

  // Faceted celestial diamond capstone
  const diaRings: LoftRing[] = [
    { y: -0.18, rx: 0.006, rz: 0.006 },
    { y: -0.02, rx: 0.105, rz: 0.105, sideFlare: 0.12 },
    { y: 0.09, rx: 0.072, rz: 0.072 },
    { y: 0.19, rx: 0.006, rz: 0.006 },
  ];
  const coreGeo = bakeVerticalGradientGeo(
    buildLoftedArmorGeo(diaRings, 8, [0.88, 0.74, 0.38], [1.0, 0.96, 0.84]),
    [0.72, 0.56, 0.28],
    [0.96, 0.86, 0.54],
    [1.0, 0.98, 0.92],
    { rimStrength: 0.16, specStrength: 0.0, maxVal: 1.0 },
  );

  return { capitalGeo: mergeSculptedGeos(parts), ringGeo, coreGeo, coreY: 0.64, ringY: 0.64 };
}

// ============================================================================
// 5. Internal Shared Asset Bundle & Pooled Slot Structures
// ============================================================================

interface SharedLandmarkAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  sculptedMat: THREE.MeshBasicMaterial;
  moteGeo: THREE.BufferGeometry;
  bannerClothGeo: THREE.BufferGeometry;
  campfires: Record<'great_fire' | 'ash_mine', CampfireGeoSet>;
  banners: Record<'ward_turret' | 'brood_nest', BannerGeoSet>;
  artisans: Record<'bedroll' | 'guest_bed' | 'guest_bed_held' | 'crate', ArtisanGeoSet>;
  pillars: Record<'resonance_pylon' | 'bone_block' | 'hollow_frame' | 'rift_frame', PillarGeoSet>;
}

interface BaseSlot {
  active: boolean;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  cx: number;
  cy: number;
  cz: number;
  yaw: number;
  phase: number;
  record: DetectedLandmark;
  root: THREE.Group;
}

interface CampfireSlot extends BaseSlot {
  baseMesh: THREE.Mesh;
  coalMesh: THREE.Mesh;
  coalMat: THREE.MeshBasicMaterial;
  flamePivot: THREE.Group;
  flameOuterMesh: THREE.Mesh;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameCoreMesh: THREE.Mesh;
  flameCoreMat: THREE.MeshBasicMaterial;
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
  moteBaseY: number;
}

interface BannerSlot extends BaseSlot {
  collarMesh: THREE.Mesh;
  bannerPivot: THREE.Group;
  poleMesh: THREE.Mesh;
  clothMesh: THREE.Mesh;
  clothMat: THREE.ShaderMaterial;
  currentBannerYaw: number;
}

interface ArtisanSlot extends BaseSlot {
  baseMesh: THREE.Mesh;
  canopyPivot: THREE.Group;
  canopyMesh: THREE.Mesh;
  hasCanopy: boolean;
  lanternPivot: THREE.Group;
  glowMesh: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  hangingLantern: boolean;
}

interface PillarSlot extends BaseSlot {
  capitalMesh: THREE.Mesh;
  ringPivot: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  corePivot: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  coreBaseY: number;
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
}

// ============================================================================
// 6. LandmarkPropsView Class (Pooled, Allocation-Free Update & Culling)
// ============================================================================

export interface LandmarkPropsViewOptions {
  maxPerCategory?: number; // default 16
  maxTotal?: number;       // default 48
  scanRadius?: number;     // default 22
  scanYRadius?: number;    // default 10
  scanInterval?: number;   // default 0.45
  maxDistance?: number;    // default 30
}

export class LandmarkPropsView {
  readonly root = new THREE.Group();

  private readonly maxPerCategory: number;
  private readonly maxTotal: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;
  private readonly maxDistance: number;
  private readonly maxDistSq: number;

  private readonly assets: SharedLandmarkAssets;
  private readonly campfireSlots: CampfireSlot[];
  private readonly bannerSlots: BannerSlot[];
  private readonly artisanSlots: ArtisanSlot[];
  private readonly pillarSlots: PillarSlot[];
  private readonly allSlots: BaseSlot[];

  // Reusable zero-allocation scan buffers (per-category sorted top-K)
  private readonly candX: Int32Array[];
  private readonly candY: Int32Array[];
  private readonly candZ: Int32Array[];
  private readonly candKind: Uint8Array[];
  private readonly candDistSq: Float32Array[];
  private readonly candCount = new Int32Array(CAT_COUNT);
  private readonly mergeCursor = new Int32Array(CAT_COUNT);
  private readonly catUsed = new Int32Array(CAT_COUNT);

  // Active list view (reused across frames, zero allocations)
  private readonly activeList: DetectedLandmark[] = [];
  private _activeCount = 0;
  private _visibleCount = 0;

  private scanTimer = 0;
  private hasScanned = false;
  private lastScanX = 0;
  private lastScanY = 0;
  private lastScanZ = 0;
  private lastDim = -999;
  private disposed = false;

  constructor(scene?: THREE.Scene, opts: LandmarkPropsViewOptions = {}) {
    this.root.name = 'landmark_props_view_root';
    this.maxPerCategory = Math.max(1, Math.floor(opts.maxPerCategory ?? 16));
    this.maxTotal = Math.max(1, Math.floor(opts.maxTotal ?? 48));
    this.scanRadius = Math.max(1, Math.floor(opts.scanRadius ?? 22));
    this.scanYRadius = Math.max(1, Math.floor(opts.scanYRadius ?? 10));
    this.scanInterval = Math.max(0.05, opts.scanInterval ?? 0.45);
    this.maxDistance = Math.max(2, opts.maxDistance ?? 30);
    this.maxDistSq = this.maxDistance * this.maxDistance;
    this.scanTimer = this.scanInterval;

    this.assets = this.buildSharedAssets();

    this.campfireSlots = new Array<CampfireSlot>(this.maxPerCategory);
    this.bannerSlots = new Array<BannerSlot>(this.maxPerCategory);
    this.artisanSlots = new Array<ArtisanSlot>(this.maxPerCategory);
    this.pillarSlots = new Array<PillarSlot>(this.maxPerCategory);
    this.allSlots = [];

    for (let i = 0; i < this.maxPerCategory; i++) {
      const cf = this.createCampfireSlot(i);
      const bn = this.createBannerSlot(i);
      const ar = this.createArtisanSlot(i);
      const pl = this.createPillarSlot(i);
      this.campfireSlots[i] = cf;
      this.bannerSlots[i] = bn;
      this.artisanSlots[i] = ar;
      this.pillarSlots[i] = pl;
      this.allSlots.push(cf, bn, ar, pl);
    }

    this.candX = new Array<Int32Array>(CAT_COUNT);
    this.candY = new Array<Int32Array>(CAT_COUNT);
    this.candZ = new Array<Int32Array>(CAT_COUNT);
    this.candKind = new Array<Uint8Array>(CAT_COUNT);
    this.candDistSq = new Array<Float32Array>(CAT_COUNT);
    for (let c = 0; c < CAT_COUNT; c++) {
      this.candX[c] = new Int32Array(this.maxPerCategory);
      this.candY[c] = new Int32Array(this.maxPerCategory);
      this.candZ[c] = new Int32Array(this.maxPerCategory);
      this.candKind[c] = new Uint8Array(this.maxPerCategory);
      this.candDistSq[c] = new Float32Array(this.maxPerCategory);
    }

    if (scene) scene.add(this.root);
  }

  get activeCount(): number {
    return this._activeCount;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  getActiveLandmarks(): readonly DetectedLandmark[] {
    return this.activeList;
  }

  setLandmarks(items: readonly DetectedLandmark[], dim?: number): void {
    if (this.disposed) return;
    if (dim !== undefined) this.lastDim = dim;
    this.scanTimer = 0;
    this.hasScanned = true;
    this.catUsed.fill(0);

    let total = 0;
    for (let i = 0; i < items.length && total < this.maxTotal; i++) {
      const item = items[i];
      const kIdx = KIND_TO_INDEX[item.kind];
      if (kIdx === undefined) continue;
      const catIdx = KIND_CAT_IDX[kIdx];
      const slotIdx = this.catUsed[catIdx];
      if (slotIdx >= this.maxPerCategory) continue;

      this.catUsed[catIdx] = slotIdx + 1;
      const slot = this.assignSlot(catIdx, slotIdx, kIdx, item.x, item.y, item.z, item.key);
      slot.root.visible = true;
      this.activeList[total++] = slot.record;
    }

    this.deactivateUnusedSlots();
    this.activeList.length = total;
    this._activeCount = total;
    this._visibleCount = total;
  }

  update(
    dt: number,
    time: number,
    world: LandmarkWorldReader | null,
    px: number,
    py: number,
    pz: number,
    dim = 0,
    wind?: LandmarkWindState | null,
  ): void {
    if (this.disposed) return;
    const safeDt = dt > 0 && Number.isFinite(dt) ? Math.min(dt, 0.25) : 0;
    const safeTime = Number.isFinite(time) ? time : 0;
    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;

    if (world !== null) {
      this.scanTimer += safeDt;
      const dx = safePx - this.lastScanX;
      const dy = safePy - this.lastScanY;
      const dz = safePz - this.lastScanZ;
      const movedFar = dx * dx + dy * dy + dz * dz > 12.25; // > 3.5 blocks
      const dimChanged = dim !== this.lastDim;

      if (!this.hasScanned || dimChanged || movedFar || this.scanTimer >= this.scanInterval) {
        this.scanTimer = 0;
        this.hasScanned = true;
        this.lastScanX = safePx;
        this.lastScanY = safePy;
        this.lastScanZ = safePz;
        this.lastDim = dim;
        this.scanWorldToSlots(world, safePx, safePy, safePz);
      }
    }

    // Wind parameters (gentle ambient breeze fallback when wind is null/undefined)
    const wx = wind && Number.isFinite(wind.wx) ? wind.wx : 0.65;
    const wz = wind && Number.isFinite(wind.wz) ? wind.wz : 0.35;
    const windSpeed = wind && Number.isFinite(wind.windSpeed) ? Math.max(0, wind.windSpeed) : 0.74;
    const windIntensity = wind && Number.isFinite(wind.intensity) ? clamp(wind.intensity, 0, 1) : 0.15;

    let visible = 0;
    visible += this.updateCampfireSlots(safeTime, safePx, safePy, safePz, wx, wz, windSpeed, windIntensity);
    visible += this.updateBannerSlots(safeDt, safeTime, safePx, safePy, safePz, wx, wz, windSpeed, windIntensity);
    visible += this.updateArtisanSlots(safeTime, safePx, safePy, safePz, wx, wz, windSpeed, windIntensity);
    visible += this.updatePillarSlots(safeTime, safePx, safePy, safePz);
    this._visibleCount = visible;
  }

  clear(): void {
    for (let i = 0; i < this.allSlots.length; i++) {
      const s = this.allSlots[i];
      s.active = false;
      s.root.visible = false;
    }
    this.activeList.length = 0;
    this._activeCount = 0;
    this._visibleCount = 0;
    this.hasScanned = false;
    this.scanTimer = this.scanInterval;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    for (let i = 0; i < this.assets.geos.length; i++) {
      this.assets.geos[i].dispose();
    }
    for (let i = 0; i < this.assets.mats.length; i++) {
      this.assets.mats[i].dispose();
    }
    this.assets.geos.length = 0;
    this.assets.mats.length = 0;
  }

  // ==========================================================================
  // Zero-Allocation Throttled World Scanner & 4-Way Category Merge
  // ==========================================================================

  private scanWorldToSlots(world: LandmarkWorldReader, px: number, py: number, pz: number): void {
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const z0 = Math.floor(pz);
    const r = this.scanRadius;
    const ry = this.scanYRadius;
    const cap = this.maxPerCategory;

    this.candCount.fill(0);

    for (let dy = -ry; dy <= ry; dy++) {
      const by = y0 + dy;
      for (let dz = -r; dz <= r; dz++) {
        const bz = z0 + dz;
        for (let dx = -r; dx <= r; dx++) {
          const bx = x0 + dx;
          const id = world.getBlock(bx, by, bz);
          if (id <= 0 || id >= 256) continue;
          const kIdx = BLOCK_ID_TO_KIND_IDX[id];
          if (kIdx < 0) continue;
          const surf = KIND_SURFACE_MOUNT[kIdx] === 1;
          if (surf && world.getBlock(bx, by + 1, bz) !== 0) continue;

          const cx = bx + 0.5;
          const cy = surf ? by + 1.0 : by;
          const cz = bz + 0.5;
          const ddx = cx - px;
          const ddy = cy - py;
          const ddz = cz - pz;
          const distSq = ddx * ddx + ddy * ddy + ddz * ddz;

          const catIdx = KIND_CAT_IDX[kIdx];
          const count = this.candCount[catIdx];
          const dists = this.candDistSq[catIdx];
          if (count === cap && distSq >= dists[cap - 1]) continue;

          const xs = this.candX[catIdx];
          const ys = this.candY[catIdx];
          const zs = this.candZ[catIdx];
          const ks = this.candKind[catIdx];

          let ins = count < cap ? count : cap - 1;
          while (ins > 0 && distSq < dists[ins - 1]) {
            dists[ins] = dists[ins - 1];
            xs[ins] = xs[ins - 1];
            ys[ins] = ys[ins - 1];
            zs[ins] = zs[ins - 1];
            ks[ins] = ks[ins - 1];
            ins--;
          }
          dists[ins] = distSq;
          xs[ins] = bx;
          ys[ins] = by;
          zs[ins] = bz;
          ks[ins] = kIdx;
          if (count < cap) this.candCount[catIdx] = count + 1;
        }
      }
    }

    // 4-way merge across sorted per-category buffers up to maxTotal
    this.mergeCursor.fill(0);
    this.catUsed.fill(0);
    let total = 0;

    while (total < this.maxTotal) {
      let bestCat = -1;
      let bestDist = Infinity;
      for (let c = 0; c < CAT_COUNT; c++) {
        const cur = this.mergeCursor[c];
        if (cur < this.candCount[c]) {
          const d = this.candDistSq[c][cur];
          if (d < bestDist) {
            bestDist = d;
            bestCat = c;
          }
        }
      }
      if (bestCat < 0) break;

      const cur = this.mergeCursor[bestCat];
      this.mergeCursor[bestCat] = cur + 1;
      const slotIdx = this.catUsed[bestCat];
      this.catUsed[bestCat] = slotIdx + 1;

      const slot = this.assignSlot(
        bestCat,
        slotIdx,
        this.candKind[bestCat][cur],
        this.candX[bestCat][cur],
        this.candY[bestCat][cur],
        this.candZ[bestCat][cur],
      );
      this.activeList[total++] = slot.record;
    }

    this.deactivateUnusedSlots();
    this.activeList.length = total;
    this._activeCount = total;
  }

  private deactivateUnusedSlots(): void {
    for (let i = this.catUsed[0]; i < this.maxPerCategory; i++) {
      this.campfireSlots[i].active = false;
      this.campfireSlots[i].root.visible = false;
    }
    for (let i = this.catUsed[1]; i < this.maxPerCategory; i++) {
      this.bannerSlots[i].active = false;
      this.bannerSlots[i].root.visible = false;
    }
    for (let i = this.catUsed[2]; i < this.maxPerCategory; i++) {
      this.artisanSlots[i].active = false;
      this.artisanSlots[i].root.visible = false;
    }
    for (let i = this.catUsed[3]; i < this.maxPerCategory; i++) {
      this.pillarSlots[i].active = false;
      this.pillarSlots[i].root.visible = false;
    }
  }

  private assignSlot(
    catIdx: number,
    slotIdx: number,
    kIdx: number,
    x: number,
    y: number,
    z: number,
    existingKey?: string,
  ): BaseSlot {
    const kind = LANDMARK_KEYS[kIdx];
    const theme = LANDMARK_THEMES[kind];
    const surf = KIND_SURFACE_MOUNT[kIdx] === 1;
    const cx = x + 0.5;
    const cy = surf ? y + 1.0 : y;
    const cz = z + 0.5;

    let slot: BaseSlot;
    if (catIdx === 0) slot = this.campfireSlots[slotIdx];
    else if (catIdx === 1) slot = this.bannerSlots[slotIdx];
    else if (catIdx === 2) slot = this.artisanSlots[slotIdx];
    else slot = this.pillarSlots[slotIdx];

    const sameIdentity =
      slot.active && slot.kindIdx === kIdx && slot.x === x && slot.y === y && slot.z === z;
    const kindChanged = !slot.active || slot.kindIdx !== kIdx;

    slot.active = true;
    slot.kindIdx = kIdx;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.cx = cx;
    slot.cy = cy;
    slot.cz = cz;

    const h1 = hash01(x, y, z, 701 + kIdx * 19);
    const h2 = hash01(x, y, z, 313 + kIdx * 31);
    slot.phase = h1 * TAU;
    // Align beds/crates/pillars cleanly on cardinal quarter turns so posts & quilts hug voxel faces
    slot.yaw =
      catIdx === 2 || catIdx === 3
        ? Math.floor(h2 * 4) * (Math.PI * 0.5)
        : catIdx === 1
          ? 0
          : h2 * TAU;

    slot.root.position.set(cx, cy, cz);
    slot.root.rotation.set(0, slot.yaw, 0);

    if (existingKey !== undefined) {
      slot.record.key = existingKey;
    } else if (!sameIdentity) {
      slot.record.key = `${kind}:${x},${y},${z}`;
    }
    slot.record.kind = kind;
    slot.record.category = theme.category;
    slot.record.x = x;
    slot.record.y = y;
    slot.record.z = z;
    slot.record.cx = cx;
    slot.record.cy = cy;
    slot.record.cz = cz;
    slot.record.surfaceMount = surf;

    if (kindChanged) {
      if (catIdx === 0) this.configureCampfireSlot(slot as CampfireSlot, kind as 'great_fire' | 'ash_mine', theme);
      else if (catIdx === 1) this.configureBannerSlot(slot as BannerSlot, kind as 'ward_turret' | 'brood_nest');
      else if (catIdx === 2) {
        this.configureArtisanSlot(
          slot as ArtisanSlot,
          kind as 'bedroll' | 'guest_bed' | 'guest_bed_held' | 'crate',
          theme,
        );
      } else {
        this.configurePillarSlot(
          slot as PillarSlot,
          kind as 'resonance_pylon' | 'bone_block' | 'hollow_frame' | 'rift_frame',
          theme,
        );
      }
    }

    return slot;
  }

  private configureCampfireSlot(
    slot: CampfireSlot,
    kind: 'great_fire' | 'ash_mine',
    theme: LandmarkTheme,
  ): void {
    const set = this.assets.campfires[kind];
    slot.baseMesh.geometry = set.baseGeo;
    slot.coalMesh.geometry = set.coalGeo;
    slot.flameOuterMesh.geometry = set.flameOuterGeo;
    slot.flameCoreMesh.geometry = set.flameCoreGeo;
    slot.flamePivot.position.set(0, set.flameY, 0);
    slot.moteBaseY = set.moteBaseY;

    setClampedRGB(
      slot.coalMat.color,
      theme.glowHdr[0] * 0.90,
      theme.glowHdr[1] * 0.78,
      theme.glowHdr[2] * 0.72,
      LANDMARK_MAX_HDR,
    );
    setClampedRGB(
      slot.flameOuterMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      LANDMARK_MAX_HDR,
    );
    setClampedRGB(
      slot.flameCoreMat.color,
      Math.min(LANDMARK_MAX_HDR, theme.glowHdr[0] * 1.01),
      Math.min(LANDMARK_MAX_HDR, theme.glowHdr[1] * 1.38),
      Math.min(LANDMARK_MAX_HDR, theme.glowHdr[2] * 1.75),
      LANDMARK_MAX_HDR,
    );
    setClampedRGB(
      slot.moteMat.color,
      theme.glowHdr[0],
      Math.min(LANDMARK_MAX_HDR, theme.glowHdr[1] * 1.12),
      theme.glowHdr[2],
      LANDMARK_MAX_HDR,
    );
  }

  private configureBannerSlot(slot: BannerSlot, kind: 'ward_turret' | 'brood_nest'): void {
    const set = this.assets.banners[kind];
    slot.collarMesh.geometry = set.collarGeo;
    slot.poleMesh.geometry = set.poleGeo;
    slot.clothMesh.position.set(0, set.clothY, set.clothZ);

    const u = slot.clothMat.uniforms;
    setClampedRGB(u.uClothBase.value as THREE.Color, set.clothBase[0], set.clothBase[1], set.clothBase[2], 1.0);
    setClampedRGB(u.uClothShade.value as THREE.Color, set.clothShade[0], set.clothShade[1], set.clothShade[2], 1.0);
    setClampedRGB(
      u.uTrimHdr.value as THREE.Color,
      set.trimHdr[0],
      set.trimHdr[1],
      set.trimHdr[2],
      LANDMARK_MAX_HDR,
    );
    u.uEmblemMode.value = set.emblemMode;
    u.uPhase.value = slot.phase;
  }

  private configureArtisanSlot(
    slot: ArtisanSlot,
    kind: 'bedroll' | 'guest_bed' | 'guest_bed_held' | 'crate',
    theme: LandmarkTheme,
  ): void {
    const set = this.assets.artisans[kind];
    slot.baseMesh.geometry = set.baseGeo;
    slot.hasCanopy = set.canopyGeo !== null;
    slot.canopyPivot.visible = slot.hasCanopy;
    if (set.canopyGeo) {
      slot.canopyPivot.position.set(0, set.canopyY, 0);
      slot.canopyMesh.geometry = set.canopyGeo;
    }
    slot.hangingLantern = set.hangingLantern;
    slot.lanternPivot.position.set(set.lanternPos[0], set.lanternPos[1], set.lanternPos[2]);
    slot.lanternPivot.rotation.set(0, 0, 0);
    slot.glowMesh.geometry = set.glowGeo;
    setClampedRGB(
      slot.glowMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      LANDMARK_MAX_HDR,
    );
  }

  private configurePillarSlot(
    slot: PillarSlot,
    kind: 'resonance_pylon' | 'bone_block' | 'hollow_frame' | 'rift_frame',
    theme: LandmarkTheme,
  ): void {
    const set = this.assets.pillars[kind];
    slot.capitalMesh.geometry = set.capitalGeo;
    slot.ringMesh.geometry = set.ringGeo;
    slot.coreMesh.geometry = set.coreGeo;
    slot.ringPivot.position.set(0, set.ringY, 0);
    slot.coreBaseY = set.coreY;
    slot.corePivot.position.set(0, set.coreY, 0);

    setClampedRGB(
      slot.ringMat.uniforms.uColor.value as THREE.Color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      LANDMARK_MAX_HDR,
    );
    slot.ringMat.uniforms.uPhase.value = slot.phase;
    setClampedRGB(
      slot.coreMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      LANDMARK_MAX_HDR,
    );
    setClampedRGB(
      slot.moteMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      LANDMARK_MAX_HDR,
    );
  }

  // ==========================================================================
  // Per-Category Zero-Allocation Animation Updates
  // ==========================================================================

  private updateCampfireSlots(
    time: number,
    px: number,
    py: number,
    pz: number,
    wx: number,
    wz: number,
    windSpeed: number,
    windIntensity: number,
  ): number {
    let vis = 0;
    const windLen = Math.hypot(wx, wz);
    const wnx = windLen > 1e-4 ? wx / windLen : 0.82;
    const wnz = windLen > 1e-4 ? wz / windLen : 0.57;
    const leanMag = clamp(windSpeed * 0.036 + windIntensity * 0.16, 0, 0.36);

    for (let i = 0; i < this.maxPerCategory; i++) {
      const s = this.campfireSlots[i];
      if (!s.active) continue;
      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const theme = LANDMARK_THEMES[LANDMARK_KEYS[s.kindIdx]];
      const ph = s.phase;
      const wf = theme.windFactor;

      const f1 = Math.sin(time * 9.4 + ph);
      const f2 = Math.sin(time * 15.8 + ph * 1.9);
      const flick = 0.88 + 0.08 * f1 + 0.04 * f2;

      const cosY = Math.cos(s.yaw);
      const sinY = Math.sin(s.yaw);
      const localWx = wnx * cosY - wnz * sinY;
      const localWz = wnx * sinY + wnz * cosY;

      const flameLean = leanMag * wf * (0.78 + 0.22 * f1);
      s.flamePivot.rotation.set(
        localWz * flameLean + 0.06 * f2,
        time * 0.55 + ph,
        -localWx * flameLean + 0.05 * f1,
      );
      s.flamePivot.scale.set(
        0.92 + 0.10 * f2,
        0.88 + 0.20 * (0.5 + 0.5 * f1),
        0.92 - 0.08 * f2,
      );

      const coalBreath = 0.82 + 0.14 * Math.sin(time * 3.4 + ph);
      setClampedRGB(
        s.coalMat.color,
        theme.glowHdr[0] * coalBreath,
        theme.glowHdr[1] * coalBreath * 0.84,
        theme.glowHdr[2] * coalBreath * 0.78,
        LANDMARK_MAX_HDR,
      );
      setClampedRGB(
        s.flameOuterMat.color,
        theme.glowHdr[0] * flick,
        theme.glowHdr[1] * flick,
        theme.glowHdr[2] * flick,
        LANDMARK_MAX_HDR,
      );
      setClampedRGB(
        s.flameCoreMat.color,
        theme.glowHdr[0] * (0.94 + 0.06 * f1),
        Math.min(LANDMARK_MAX_HDR, theme.glowHdr[1] * 1.34 * flick),
        Math.min(LANDMARK_MAX_HDR, theme.glowHdr[2] * 1.65 * flick),
        LANDMARK_MAX_HDR,
      );

      // 5 rising faceted ember motes drifting helically upward with live wind
      const driftPush = (0.10 + leanMag * 1.15) * wf;
      for (let m = 0; m < s.motes.length; m++) {
        const mt = s.motes[m];
        const speed = 0.42 + m * 0.09;
        const u = (time * speed + ph * 0.23 + m * 0.20) % 1;
        const ang = time * (2.2 + m * 0.35) + ph + m * 1.2566;
        const rad = 0.07 + 0.14 * Math.sin(u * Math.PI);
        mt.position.set(
          Math.cos(ang) * rad + localWx * u * driftPush,
          s.moteBaseY + u * 0.92,
          Math.sin(ang) * rad + localWz * u * driftPush,
        );
        const sc = Math.sin(u * Math.PI) * (0.65 + 0.35 * (1 - u));
        mt.scale.setScalar(Math.max(0.001, sc));
        mt.rotation.set(time * 2.4 + m, ang, time * 1.8);
      }
    }
    return vis;
  }

  private updateBannerSlots(
    dt: number,
    time: number,
    px: number,
    py: number,
    pz: number,
    wx: number,
    wz: number,
    windSpeed: number,
    windIntensity: number,
  ): number {
    let vis = 0;
    const windLen = Math.hypot(wx, wz);
    const hasWindDir = windLen > 1e-3;
    const windYaw = hasWindDir ? Math.atan2(wx, wz) : 0;
    const windStr = clamp(0.10 + windSpeed * 0.11 + windIntensity * 0.48, 0.06, 1.45);
    const turnAlpha = dt > 0 ? clamp(dt * 4.5, 0.04, 1.0) : 0.35;

    for (let i = 0; i < this.maxPerCategory; i++) {
      const s = this.bannerSlots[i];
      if (!s.active) continue;
      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const ph = s.phase;
      const gustSwivel = Math.sin(time * (1.8 + windStr * 0.9) + ph) * (0.06 + 0.10 * windIntensity);
      const targetYaw = (hasWindDir ? windYaw : ph) + gustSwivel;
      s.currentBannerYaw = lerpAngle(s.currentBannerYaw, targetYaw, turnAlpha);
      s.bannerPivot.rotation.set(0, s.currentBannerYaw, 0);

      // Update GLSL vertex-waving cloth shader uniforms in-place (zero allocations)
      const u = s.clothMat.uniforms;
      u.uTime.value = time;
      u.uWindStrength.value = windStr;
    }
    return vis;
  }

  private updateArtisanSlots(
    time: number,
    px: number,
    py: number,
    pz: number,
    wx: number,
    wz: number,
    windSpeed: number,
    windIntensity: number,
  ): number {
    let vis = 0;
    const windLen = Math.hypot(wx, wz);
    const wnx = windLen > 1e-4 ? wx / windLen : 0.78;
    const wnz = windLen > 1e-4 ? wz / windLen : 0.62;
    const breeze = clamp(windSpeed * 0.03 + windIntensity * 0.18, 0.01, 0.34);

    for (let i = 0; i < this.maxPerCategory; i++) {
      const s = this.artisanSlots[i];
      if (!s.active) continue;
      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const theme = LANDMARK_THEMES[LANDMARK_KEYS[s.kindIdx]];
      const ph = s.phase;
      const wf = theme.windFactor;

      // Cozy lantern glow breath & subtle flicker
      const flick = 0.89 + 0.07 * Math.sin(time * 6.2 + ph) + 0.04 * Math.sin(time * 11.4 + ph * 1.7);
      setClampedRGB(
        s.glowMat.color,
        theme.glowHdr[0] * flick,
        theme.glowHdr[1] * flick,
        theme.glowHdr[2] * flick,
        LANDMARK_MAX_HDR,
      );

      if (s.hasCanopy) {
        const wave = Math.sin(time * (2.1 + breeze * 3.0) + ph);
        const swell = 1.0 + (0.012 + breeze * 0.055) * wave * wf;
        s.canopyPivot.scale.set(1.0 + (swell - 1.0) * 0.45, swell, 1.0 + (swell - 1.0) * 0.45);
        s.canopyPivot.rotation.set(
          wnz * breeze * 0.08 * wave * wf,
          0,
          -wnx * breeze * 0.08 * wave * wf,
        );
      }

      if (s.hangingLantern) {
        const sway = Math.sin(time * 2.4 + ph) * (0.04 + breeze * 0.24) * wf;
        s.lanternPivot.rotation.set(wnz * sway, 0, -wnx * sway);
      }
    }
    return vis;
  }

  private updatePillarSlots(time: number, px: number, py: number, pz: number): number {
    let vis = 0;
    for (let i = 0; i < this.maxPerCategory; i++) {
      const s = this.pillarSlots[i];
      if (!s.active) continue;
      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const theme = LANDMARK_THEMES[LANDMARK_KEYS[s.kindIdx]];
      const ph = s.phase;

      // Gyroscopic runic sigil ring rotation & nutation
      s.ringPivot.rotation.set(
        0.18 * Math.sin(time * 1.35 + ph),
        time * 0.82 + ph,
        0.14 * Math.cos(time * 1.12 + ph),
      );
      s.ringMat.uniforms.uTime.value = time;

      // Hovering arcane core bob & pulse (strictly <= LANDMARK_MAX_HDR)
      const bob = Math.sin(time * 2.25 + ph) * 0.048;
      s.corePivot.position.set(0, s.coreBaseY + bob, 0);
      s.corePivot.rotation.set(0, -time * 1.15 + ph, 0);

      const pulse = 0.86 + 0.14 * Math.sin(time * 3.1 + ph);
      setClampedRGB(
        s.coreMat.color,
        theme.glowHdr[0] * pulse,
        theme.glowHdr[1] * pulse,
        theme.glowHdr[2] * pulse,
        LANDMARK_MAX_HDR,
      );

      // 3 orbiting faceted ward motes
      for (let m = 0; m < s.motes.length; m++) {
        const mt = s.motes[m];
        const a = time * (1.45 + m * 0.25) + ph + (m / 3) * TAU;
        const rad = 0.24 + 0.05 * Math.sin(time * 2.0 + m * 2.1);
        const yOff = Math.sin(time * 1.9 + ph + m * 2.09) * 0.11;
        mt.position.set(Math.cos(a) * rad, s.coreBaseY + yOff, Math.sin(a) * rad);
        mt.rotation.set(time * 2.0 + m, a, 0);
        const sc = 0.72 + 0.28 * Math.sin(time * 3.2 + m * 1.7);
        mt.scale.setScalar(sc);
      }
    }
    return vis;
  }

  // ==========================================================================
  // Shared Asset Construction & Pooled Slot Factories
  // ==========================================================================

  private buildSharedAssets(): SharedLandmarkAssets {
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const tg = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const tm = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const sculptedMat = tm(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    const moteGeo = tg(buildMoteOctaGeo(0.025));

    // Vertex-waving cloth pennant geometry (11 x 15 = 165 vertices, top edge pinned at y = 0)
    const bannerClothGeo = tg(new THREE.PlaneGeometry(0.58, 1.06, 10, 14));
    bannerClothGeo.translate(0, -0.53, 0);
    bannerClothGeo.computeVertexNormals();

    const campfires: Record<'great_fire' | 'ash_mine', CampfireGeoSet> = {
      great_fire: buildGreatFireGeos(),
      ash_mine: buildAshMineGeos(),
    };
    for (const set of Object.values(campfires)) {
      tg(set.baseGeo);
      tg(set.coalGeo);
      tg(set.flameOuterGeo);
      tg(set.flameCoreGeo);
    }

    const banners: Record<'ward_turret' | 'brood_nest', BannerGeoSet> = {
      ward_turret: buildWardTurretBannerGeos(),
      brood_nest: buildBroodNestBannerGeos(),
    };
    for (const set of Object.values(banners)) {
      tg(set.collarGeo);
      tg(set.poleGeo);
    }

    const artisans: Record<'bedroll' | 'guest_bed' | 'guest_bed_held' | 'crate', ArtisanGeoSet> = {
      bedroll: buildBedrollGeos(),
      guest_bed: buildCanopyBedGeos(false),
      guest_bed_held: buildCanopyBedGeos(true),
      crate: buildCrateTomeRackGeos(),
    };
    for (const set of Object.values(artisans)) {
      tg(set.baseGeo);
      if (set.canopyGeo) tg(set.canopyGeo);
      tg(set.glowGeo);
    }

    const pillars: Record<'resonance_pylon' | 'bone_block' | 'hollow_frame' | 'rift_frame', PillarGeoSet> = {
      resonance_pylon: buildPillarKindGeos('resonance_pylon'),
      bone_block: buildPillarKindGeos('bone_block'),
      hollow_frame: buildPillarKindGeos('hollow_frame'),
      rift_frame: buildPillarKindGeos('rift_frame'),
    };
    for (const set of Object.values(pillars)) {
      tg(set.capitalGeo);
      tg(set.ringGeo);
      tg(set.coreGeo);
    }

    return {
      geos,
      mats,
      sculptedMat,
      moteGeo,
      bannerClothGeo,
      campfires,
      banners,
      artisans,
      pillars,
    };
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.assets.mats.push(m);
    return m;
  }

  private createCampfireSlot(index: number): CampfireSlot {
    const a = this.assets;
    const set = a.campfires.great_fire;
    const th = LANDMARK_THEMES.great_fire;

    const root = new THREE.Group();
    root.name = `landmark_campfire_${index}`;
    root.visible = false;
    this.root.add(root);

    const baseMesh = new THREE.Mesh(set.baseGeo, a.sculptedMat);
    baseMesh.name = 'campfire_base';
    root.add(baseMesh);

    const coalMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(coalMat.color, th.glowHdr[0] * 0.88, th.glowHdr[1] * 0.78, th.glowHdr[2] * 0.72, LANDMARK_MAX_HDR);
    const coalMesh = new THREE.Mesh(set.coalGeo, coalMat);
    coalMesh.name = 'campfire_coals';
    root.add(coalMesh);

    const flamePivot = new THREE.Group();
    flamePivot.name = 'campfire_flame_pivot';
    flamePivot.position.set(0, set.flameY, 0);
    root.add(flamePivot);

    const flameOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(flameOuterMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], LANDMARK_MAX_HDR);
    const flameOuterMesh = new THREE.Mesh(set.flameOuterGeo, flameOuterMat);
    flameOuterMesh.name = 'campfire_flame_outer';
    flamePivot.add(flameOuterMesh);

    const flameCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(flameCoreMat.color, 1.75, 1.38, 0.56, LANDMARK_MAX_HDR);
    const flameCoreMesh = new THREE.Mesh(set.flameCoreGeo, flameCoreMat);
    flameCoreMesh.name = 'campfire_flame_core';
    flameCoreMesh.position.y = 0.015;
    flamePivot.add(flameCoreMesh);

    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(moteMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], LANDMARK_MAX_HDR);

    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < 5; m++) {
      const mt = new THREE.Mesh(a.moteGeo, moteMat);
      mt.name = `campfire_ember_${m}`;
      root.add(mt);
      motes.push(mt);
    }

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.great_fire,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0,
      cz: 0.5,
      yaw: 0,
      phase: 0,
      record: {
        key: 'great_fire:0,0,0',
        kind: 'great_fire',
        category: 'campfire',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0,
        cz: 0.5,
        surfaceMount: false,
      },
      root,
      baseMesh,
      coalMesh,
      coalMat,
      flamePivot,
      flameOuterMesh,
      flameOuterMat,
      flameCoreMesh,
      flameCoreMat,
      motes,
      moteMat,
      moteBaseY: set.moteBaseY,
    };
  }

  private createBannerSlot(index: number): BannerSlot {
    const a = this.assets;
    const set = a.banners.ward_turret;

    const root = new THREE.Group();
    root.name = `landmark_banner_${index}`;
    root.visible = false;
    this.root.add(root);

    const collarMesh = new THREE.Mesh(set.collarGeo, a.sculptedMat);
    collarMesh.name = 'banner_collar';
    root.add(collarMesh);

    const bannerPivot = new THREE.Group();
    bannerPivot.name = 'banner_wind_pivot';
    root.add(bannerPivot);

    const poleMesh = new THREE.Mesh(set.poleGeo, a.sculptedMat);
    poleMesh.name = 'banner_pole';
    bannerPivot.add(poleMesh);

    const clothMat = this.trackMat(
      createBannerClothShaderMat(set.clothBase, set.clothShade, set.trimHdr, set.emblemMode),
    );
    const clothMesh = new THREE.Mesh(a.bannerClothGeo, clothMat);
    clothMesh.name = 'banner_cloth';
    clothMesh.position.set(0, set.clothY, set.clothZ);
    bannerPivot.add(clothMesh);

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.ward_turret,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 1,
      cz: 0.5,
      yaw: 0,
      phase: 0,
      record: {
        key: 'ward_turret:0,0,0',
        kind: 'ward_turret',
        category: 'banner',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 1,
        cz: 0.5,
        surfaceMount: true,
      },
      root,
      collarMesh,
      bannerPivot,
      poleMesh,
      clothMesh,
      clothMat,
      currentBannerYaw: 0,
    };
  }

  private createArtisanSlot(index: number): ArtisanSlot {
    const a = this.assets;
    const set = a.artisans.guest_bed;
    const th = LANDMARK_THEMES.guest_bed;

    const root = new THREE.Group();
    root.name = `landmark_artisan_${index}`;
    root.visible = false;
    this.root.add(root);

    const baseMesh = new THREE.Mesh(set.baseGeo, a.sculptedMat);
    baseMesh.name = 'artisan_base';
    root.add(baseMesh);

    const canopyPivot = new THREE.Group();
    canopyPivot.name = 'artisan_canopy_pivot';
    canopyPivot.position.set(0, set.canopyY, 0);
    root.add(canopyPivot);

    const canopyMesh = new THREE.Mesh(set.canopyGeo!, a.sculptedMat);
    canopyMesh.name = 'artisan_canopy';
    canopyPivot.add(canopyMesh);

    const lanternPivot = new THREE.Group();
    lanternPivot.name = 'artisan_lantern_pivot';
    lanternPivot.position.set(set.lanternPos[0], set.lanternPos[1], set.lanternPos[2]);
    root.add(lanternPivot);

    const glowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(glowMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], LANDMARK_MAX_HDR);
    const glowMesh = new THREE.Mesh(set.glowGeo, glowMat);
    glowMesh.name = 'artisan_lantern_glow';
    lanternPivot.add(glowMesh);

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.guest_bed,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0,
      cz: 0.5,
      yaw: 0,
      phase: 0,
      record: {
        key: 'guest_bed:0,0,0',
        kind: 'guest_bed',
        category: 'artisan',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0,
        cz: 0.5,
        surfaceMount: false,
      },
      root,
      baseMesh,
      canopyPivot,
      canopyMesh,
      hasCanopy: true,
      lanternPivot,
      glowMesh,
      glowMat,
      hangingLantern: true,
    };
  }

  private createPillarSlot(index: number): PillarSlot {
    const a = this.assets;
    const set = a.pillars.resonance_pylon;
    const th = LANDMARK_THEMES.resonance_pylon;

    const root = new THREE.Group();
    root.name = `landmark_pillar_${index}`;
    root.visible = false;
    this.root.add(root);

    const capitalMesh = new THREE.Mesh(set.capitalGeo, a.sculptedMat);
    capitalMesh.name = 'pillar_capital';
    root.add(capitalMesh);

    const ringPivot = new THREE.Group();
    ringPivot.name = 'pillar_ring_pivot';
    ringPivot.position.set(0, set.ringY, 0);
    root.add(ringPivot);

    const ringMat = this.trackMat(createLandmarkGlowShaderMat(th.glowHdr, 0.72, 1.75, 2.8));
    const ringMesh = new THREE.Mesh(set.ringGeo, ringMat);
    ringMesh.name = 'pillar_sigil_ring';
    ringPivot.add(ringMesh);

    const corePivot = new THREE.Group();
    corePivot.name = 'pillar_core_pivot';
    corePivot.position.set(0, set.coreY, 0);
    root.add(corePivot);

    const coreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(coreMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], LANDMARK_MAX_HDR);
    const coreMesh = new THREE.Mesh(set.coreGeo, coreMat);
    coreMesh.name = 'pillar_core';
    corePivot.add(coreMesh);

    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(moteMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], LANDMARK_MAX_HDR);

    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < 3; m++) {
      const mt = new THREE.Mesh(a.moteGeo, moteMat);
      mt.name = `pillar_mote_${m}`;
      root.add(mt);
      motes.push(mt);
    }

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.resonance_pylon,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 1,
      cz: 0.5,
      yaw: 0,
      phase: 0,
      record: {
        key: 'resonance_pylon:0,0,0',
        kind: 'resonance_pylon',
        category: 'pillar',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 1,
        cz: 0.5,
        surfaceMount: true,
      },
      root,
      capitalMesh,
      ringPivot,
      ringMesh,
      ringMat,
      corePivot,
      coreMesh,
      coreMat,
      coreBaseY: set.coreY,
      motes,
      moteMat,
    };
  }
}
