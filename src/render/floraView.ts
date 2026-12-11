// Sculpted 3D Ambient Biome Flora, Faceted Crystals & Wrought-Iron Lanterns (`FloraView`):
// Renders high-craft, sculpted, wind-reactive 3D geometry across 4 pooled categories (18 flora kinds):
//   1. Wrought-Iron Lanterns & Rune Torches (`lantern`, `torch`):
//      - Octagonal dark forged-iron pedestal, 4 arched corner cage ribs, beveled pagoda-bell cap,
//        top forged bail ring, warm translucent amber Fresnel glass core, and flickering teardrop flame.
//      - Tapered dark-oak & iron-banded torch shaft with flared hammered-iron brazier cup, 4 prong
//        teeth, layered dancing crimson-amber flame petals, and rising faceted ember sparks.
//   2. Faceted Cavern & Rift Crystal Clusters (`crystal_cyan`, `crystal_violet`, `crystal_amber`,
//      `prism_crystal`, `lumenite_block`):
//      - Exposed surface-mounted dark obsidian/basalt geode crust collars (`cy = y + 1.0`) topped
//        by 5 multi-spire hexagonal faceted crystal outcrops, Fresnel luminous mantles, and drifting
//        prism shimmer motes.
//   3. Bioluminescent Sporecaps & Glow-Mushrooms (`glowshroom`, `sporelamp`, `mushroom_red`,
//      `mushroom_brown`, `lumen_frond`):
//      - Organic curved fungal stems, fluted ribbed domed caps with gill-ridged undersides, swaying
//        luminous hanging spore tendrils, drifting spore motes, and radially arched glowing fronds.
//   4. Wind-Swaying Biome Reeds, Ember-Blossoms, Sun-Blossoms, Star-Lilies & Ferns (`reeds`,
//      `flower_red`, `flower_yellow`, `flower_blue`, `flower_white`, `fern`):
//      - Grounded mossy root rosettes with articulated sway pivots + secondary bloom-crown flex
//        driven by coherent world-space wind waves and live `FloraWindState` direction & gusts.
//
// Craft & performance invariants:
//   - Zero raw cube primitives (100% lofted, curved, faceted & vertex-shaded geometry).
//   - NormalBlending only on every material; strictly clamped HDR <= 1.8 (`FLORA_MAX_HDR`).
//   - Every mesh has >= 12 vertices with valid finite positions & normals.
//   - Zero per-frame heap allocations inside `update()` via typed scan buffers & pooled slots.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types, Constants & Lookups
// ============================================================================

export type FloraCategory = 'lantern' | 'crystal' | 'sporecap' | 'blossom';

export type FloraKind =
  | 'lantern'
  | 'torch'
  | 'crystal_cyan'
  | 'crystal_violet'
  | 'crystal_amber'
  | 'prism_crystal'
  | 'lumenite_block'
  | 'glowshroom'
  | 'sporelamp'
  | 'mushroom_red'
  | 'mushroom_brown'
  | 'lumen_frond'
  | 'reeds'
  | 'flower_red'
  | 'flower_yellow'
  | 'flower_blue'
  | 'flower_white'
  | 'fern';

export const FLORA_MAX_HDR = 1.8;

export const FLORA_KEYS: readonly FloraKind[] = [
  'lantern',
  'torch',
  'crystal_cyan',
  'crystal_violet',
  'crystal_amber',
  'prism_crystal',
  'lumenite_block',
  'glowshroom',
  'sporelamp',
  'mushroom_red',
  'mushroom_brown',
  'lumen_frond',
  'reeds',
  'flower_red',
  'flower_yellow',
  'flower_blue',
  'flower_white',
  'fern',
] as const;

export const FLORA_BLOCK_IDS: Readonly<Record<FloraKind, number>> = {
  lantern: B.lantern,
  torch: B.torch,
  crystal_cyan: B.crystal_cyan,
  crystal_violet: B.crystal_violet,
  crystal_amber: B.crystal_amber,
  prism_crystal: B.prism_crystal,
  lumenite_block: B.lumenite_block,
  glowshroom: B.glowshroom,
  sporelamp: B.sporelamp,
  mushroom_red: B.mushroom_red,
  mushroom_brown: B.mushroom_brown,
  lumen_frond: B.lumen_frond,
  reeds: B.reeds,
  flower_red: B.flower_red,
  flower_yellow: B.flower_yellow,
  flower_blue: B.flower_blue,
  flower_white: B.flower_white,
  fern: B.fern,
};

export interface FloraWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface FloraWindState {
  readonly wx: number;
  readonly wz: number;
  readonly windSpeed: number;
  readonly intensity: number;
}

export interface DetectedFlora {
  key: string;       // `${kind}:${x},${y},${z}`
  kind: FloraKind;
  category: FloraCategory;
  x: number;
  y: number;
  z: number;
  cx: number;        // x + 0.5
  cy: number;        // y for ground-seated items, y + 1.0 for surfaceMount cube tops
  cz: number;        // z + 0.5
  surfaceMount: boolean;
}

export interface FloraTheme {
  readonly kind: FloraKind;
  readonly category: FloraCategory;
  readonly label: string;
  readonly baseRgb: readonly [number, number, number];
  readonly rimRgb: readonly [number, number, number];
  readonly accentBase: readonly [number, number, number];
  readonly accentRim: readonly [number, number, number];
  readonly glowHdr: readonly [number, number, number]; // strictly <= 1.8
  readonly windFactor: number;
}

export const FLORA_THEMES: Readonly<Record<FloraKind, FloraTheme>> = {
  lantern: {
    kind: 'lantern',
    category: 'lantern',
    label: 'Wrought-Iron Lantern',
    baseRgb: [0.055, 0.055, 0.072],
    rimRgb: [0.24, 0.22, 0.20],
    accentBase: [0.42, 0.28, 0.10],
    accentRim: [0.88, 0.68, 0.30],
    glowHdr: [1.74, 1.24, 0.42],
    windFactor: 0.28,
  },
  torch: {
    kind: 'torch',
    category: 'lantern',
    label: 'Iron-Bound Rune Torch',
    baseRgb: [0.15, 0.085, 0.042],
    rimRgb: [0.38, 0.22, 0.11],
    accentBase: [0.06, 0.055, 0.068],
    accentRim: [0.26, 0.23, 0.20],
    glowHdr: [1.75, 0.94, 0.26],
    windFactor: 0.58,
  },
  crystal_cyan: {
    kind: 'crystal_cyan',
    category: 'crystal',
    label: 'Azure Cavern Crystal',
    baseRgb: [0.05, 0.18, 0.34],
    rimRgb: [0.34, 0.88, 1.0],
    accentBase: [0.035, 0.045, 0.068],
    accentRim: [0.14, 0.22, 0.30],
    glowHdr: [0.34, 1.56, 1.75],
    windFactor: 0,
  },
  crystal_violet: {
    kind: 'crystal_violet',
    category: 'crystal',
    label: 'Amethyst Rift Crystal',
    baseRgb: [0.18, 0.06, 0.32],
    rimRgb: [0.80, 0.42, 1.0],
    accentBase: [0.045, 0.038, 0.068],
    accentRim: [0.20, 0.13, 0.28],
    glowHdr: [1.38, 0.46, 1.76],
    windFactor: 0,
  },
  crystal_amber: {
    kind: 'crystal_amber',
    category: 'crystal',
    label: 'Topaz Molten Crystal',
    baseRgb: [0.30, 0.14, 0.03],
    rimRgb: [1.0, 0.74, 0.24],
    accentBase: [0.055, 0.042, 0.038],
    accentRim: [0.26, 0.18, 0.10],
    glowHdr: [1.75, 1.18, 0.28],
    windFactor: 0,
  },
  prism_crystal: {
    kind: 'prism_crystal',
    category: 'crystal',
    label: 'Iridescent Prism Crystal',
    baseRgb: [0.22, 0.26, 0.38],
    rimRgb: [0.96, 0.80, 0.98],
    accentBase: [0.05, 0.05, 0.085],
    accentRim: [0.24, 0.24, 0.36],
    glowHdr: [1.56, 1.38, 1.76],
    windFactor: 0,
  },
  lumenite_block: {
    kind: 'lumenite_block',
    category: 'crystal',
    label: 'Viridian Lumenite Cluster',
    baseRgb: [0.04, 0.24, 0.24],
    rimRgb: [0.32, 0.96, 0.84],
    accentBase: [0.032, 0.05, 0.06],
    accentRim: [0.13, 0.24, 0.24],
    glowHdr: [0.36, 1.68, 1.48],
    windFactor: 0,
  },
  glowshroom: {
    kind: 'glowshroom',
    category: 'sporecap',
    label: 'Bioluminescent Glowshroom',
    baseRgb: [0.09, 0.26, 0.24],
    rimRgb: [0.32, 0.88, 0.76],
    accentBase: [0.12, 0.34, 0.30],
    accentRim: [0.46, 0.98, 0.84],
    glowHdr: [0.28, 1.68, 1.44],
    windFactor: 0.28,
  },
  sporelamp: {
    kind: 'sporelamp',
    category: 'sporecap',
    label: 'Golden Sporelamp Bell',
    baseRgb: [0.20, 0.14, 0.08],
    rimRgb: [0.62, 0.44, 0.20],
    accentBase: [0.50, 0.34, 0.08],
    accentRim: [0.98, 0.78, 0.28],
    glowHdr: [1.74, 1.28, 0.34],
    windFactor: 0.22,
  },
  mushroom_red: {
    kind: 'mushroom_red',
    category: 'sporecap',
    label: 'Scarlet Woodland Mushroom',
    baseRgb: [0.56, 0.48, 0.38],
    rimRgb: [0.84, 0.76, 0.64],
    accentBase: [0.58, 0.10, 0.08],
    accentRim: [0.96, 0.34, 0.24],
    glowHdr: [0.92, 0.34, 0.26],
    windFactor: 0.16,
  },
  mushroom_brown: {
    kind: 'mushroom_brown',
    category: 'sporecap',
    label: 'Chestnut Woodland Mushroom',
    baseRgb: [0.52, 0.44, 0.34],
    rimRgb: [0.78, 0.68, 0.54],
    accentBase: [0.34, 0.20, 0.10],
    accentRim: [0.68, 0.44, 0.24],
    glowHdr: [0.76, 0.52, 0.32],
    windFactor: 0.16,
  },
  lumen_frond: {
    kind: 'lumen_frond',
    category: 'sporecap',
    label: 'Bioluminescent Lumen Frond',
    baseRgb: [0.06, 0.24, 0.14],
    rimRgb: [0.36, 0.90, 0.48],
    accentBase: [0.14, 0.52, 0.26],
    accentRim: [0.56, 1.0, 0.52],
    glowHdr: [0.46, 1.70, 0.88],
    windFactor: 0.78,
  },
  reeds: {
    kind: 'reeds',
    category: 'blossom',
    label: 'Marsh Cattail Reeds',
    baseRgb: [0.14, 0.28, 0.10],
    rimRgb: [0.46, 0.66, 0.26],
    accentBase: [0.22, 0.12, 0.06],
    accentRim: [0.48, 0.28, 0.16],
    glowHdr: [0.52, 0.42, 0.24],
    windFactor: 1.0,
  },
  flower_red: {
    kind: 'flower_red',
    category: 'blossom',
    label: 'Ember-Blossom',
    baseRgb: [0.08, 0.24, 0.10],
    rimRgb: [0.30, 0.56, 0.22],
    accentBase: [0.68, 0.08, 0.06],
    accentRim: [0.98, 0.26, 0.12],
    glowHdr: [1.68, 1.02, 0.24],
    windFactor: 0.76,
  },
  flower_yellow: {
    kind: 'flower_yellow',
    category: 'blossom',
    label: 'Sun-Blossom',
    baseRgb: [0.12, 0.30, 0.12],
    rimRgb: [0.38, 0.66, 0.26],
    accentBase: [0.76, 0.52, 0.08],
    accentRim: [1.0, 0.88, 0.30],
    glowHdr: [1.64, 1.24, 0.28],
    windFactor: 0.78,
  },
  flower_blue: {
    kind: 'flower_blue',
    category: 'blossom',
    label: 'Azure Star-Lily',
    baseRgb: [0.09, 0.26, 0.18],
    rimRgb: [0.28, 0.58, 0.44],
    accentBase: [0.14, 0.34, 0.78],
    accentRim: [0.54, 0.82, 1.0],
    glowHdr: [0.74, 1.38, 1.65],
    windFactor: 0.82,
  },
  flower_white: {
    kind: 'flower_white',
    category: 'blossom',
    label: 'Starlight Lily',
    baseRgb: [0.10, 0.28, 0.18],
    rimRgb: [0.34, 0.62, 0.44],
    accentBase: [0.70, 0.72, 0.80],
    accentRim: [0.98, 0.98, 1.0],
    glowHdr: [1.56, 1.54, 1.65],
    windFactor: 0.82,
  },
  fern: {
    kind: 'fern',
    category: 'blossom',
    label: 'Arching Forest Fern',
    baseRgb: [0.08, 0.26, 0.10],
    rimRgb: [0.34, 0.70, 0.26],
    accentBase: [0.12, 0.34, 0.12],
    accentRim: [0.46, 0.82, 0.30],
    glowHdr: [0.42, 0.76, 0.32],
    windFactor: 0.86,
  },
};

const CATEGORIES: readonly FloraCategory[] = [
  'lantern',
  'crystal',
  'sporecap',
  'blossom',
] as const;

const KIND_COUNT = FLORA_KEYS.length; // 18
const CAT_COUNT = CATEGORIES.length;  // 4

const KIND_TO_INDEX: Readonly<Record<FloraKind, number>> = {
  lantern: 0,
  torch: 1,
  crystal_cyan: 2,
  crystal_violet: 3,
  crystal_amber: 4,
  prism_crystal: 5,
  lumenite_block: 6,
  glowshroom: 7,
  sporelamp: 8,
  mushroom_red: 9,
  mushroom_brown: 10,
  lumen_frond: 11,
  reeds: 12,
  flower_red: 13,
  flower_yellow: 14,
  flower_blue: 15,
  flower_white: 16,
  fern: 17,
};

const CAT_TO_INDEX: Readonly<Record<FloraCategory, number>> = {
  lantern: 0,
  crystal: 1,
  sporecap: 2,
  blossom: 3,
};

const KIND_CAT_IDX = new Uint8Array(KIND_COUNT);
const KIND_SURFACE_MOUNT = new Uint8Array(KIND_COUNT);
const BLOCK_ID_TO_KIND_IDX = new Int8Array(256);
BLOCK_ID_TO_KIND_IDX.fill(-1);
const BLOCK_ID_TO_KIND: (FloraKind | null)[] = new Array<FloraKind | null>(256).fill(null);

const SURFACE_MOUNT_SET: ReadonlySet<FloraKind> = new Set<FloraKind>([
  'crystal_cyan',
  'crystal_violet',
  'crystal_amber',
  'prism_crystal',
  'lumenite_block',
  'sporelamp',
]);

for (let i = 0; i < KIND_COUNT; i++) {
  const k = FLORA_KEYS[i];
  const cat = FLORA_THEMES[k].category;
  KIND_CAT_IDX[i] = CAT_TO_INDEX[cat];
  KIND_SURFACE_MOUNT[i] = SURFACE_MOUNT_SET.has(k) ? 1 : 0;
  const bid = FLORA_BLOCK_IDS[k];
  if (bid >= 0 && bid < 256) {
    BLOCK_ID_TO_KIND_IDX[bid] = i;
    BLOCK_ID_TO_KIND[bid] = k;
  }
}

export function floraKindFromBlockId(blockId: number): FloraKind | null {
  if (blockId < 0 || blockId >= 256 || (blockId | 0) !== blockId) return null;
  return BLOCK_ID_TO_KIND[blockId];
}

export function floraCategoryOf(kind: FloraKind): FloraCategory {
  return FLORA_THEMES[kind].category;
}

export function scanNearbyFlora(
  world: FloraWorldReader,
  px: number,
  py: number,
  pz: number,
  maxItems = 72,
  scanR = 18,
  scanY = 8,
): DetectedFlora[] {
  const cap = Math.floor(maxItems);
  const r = Math.floor(scanR);
  const ry = Math.floor(scanY);
  if (cap <= 0 || r < 0 || ry < 0) return [];

  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const z0 = Math.floor(pz);
  const found: { item: DetectedFlora; distSq: number }[] = [];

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
        const kind = FLORA_KEYS[kIdx];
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
            category: FLORA_THEMES[kind].category,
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
  const out = new Array<DetectedFlora>(n);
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

function clampGeoColors(geo: THREE.BufferGeometry, maxC: number): THREE.BufferGeometry {
  const col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) return geo;
  const arr = col.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    arr[i] = clamp(arr[i], 0, maxC);
  }
  col.needsUpdate = true;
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
  const rimStrength = opts.rimStrength ?? 0.34;
  const specStrength = opts.specStrength ?? 0.22;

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

/** 6-sided faceted diamond/crystal mote with 36 non-indexed vertices (>= 12). */
function buildMoteOctaGeo(radius: number): THREE.BufferGeometry {
  const sides = 6;
  const h = radius * 1.48;
  const pos: number[] = [];
  const idx: number[] = [];

  pos.push(0, h, 0);    // 0: top apex
  pos.push(0, -h, 0);   // 1: bottom apex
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
  return bakeVerticalGradientGeo(geo, [0.58, 0.58, 0.64], [0.86, 0.86, 0.90], [1.0, 1.0, 1.0], {
    rimStrength: 0.14,
    specStrength: 0.10,
    maxVal: 1.0,
  });
}

/** Swept S-curved wrought-iron lantern cage rib. */
function buildWroughtCageRibGeo(
  rBot: number,
  rMid: number,
  rTop: number,
  yBot: number,
  yTop: number,
  tubeR: number,
  baseRgb: RGB,
  rimRgb: RGB,
): THREE.BufferGeometry {
  const segs = 9;
  const sides = 5;
  const pos: number[] = [];
  const idx: number[] = [];

  const pt = (u: number): [number, number] => {
    const bow = Math.sin(u * Math.PI);
    const sScroll = Math.sin(u * TAU) * 0.014;
    const rad = lerp(rBot, rTop, u) + (rMid - lerp(rBot, rTop, 0.5)) * bow + sScroll;
    const y = lerp(yBot, yTop, u);
    return [rad, y];
  };

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const [rad, y] = pt(u);
    const [nRad, nY] = pt(Math.min(1, u + 0.02));
    const dr = nRad - rad;
    const dy = nY - y;
    const len = Math.hypot(dr, dy) || 1;
    // Normal in RZ plane perpendicular to tangent (dr, dy)
    const nr = dy / len;
    const ny = -dr / len;
    const rScale = 1.0 - 0.16 * Math.sin(u * Math.PI);

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * tubeR * rScale;
      const sa = Math.sin(a) * tubeR * rScale * 0.82;
      pos.push(sa, y + ny * ca, rad + nr * ca);
    }
  }

  for (let i = 0; i < segs; i++) {
    const aRow = i * sides;
    const bRow = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(aRow + s, bRow + s, aRow + sn);
      idx.push(aRow + sn, bRow + s, bRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, baseRgb, rimRgb, { aoStrength: 0.22, metallicSpec: 0.34 });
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
    const twist = u * 0.85;
    const y = u * height;

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + twist;
      const ripple = 1.0 + 0.14 * Math.sin(a * 3 + u * 2.5);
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
    rimStrength: 0.16,
    specStrength: 0.0,
    maxVal: 1.0,
  });
}

/** 6-sided faceted mineral crystal spire with seated root collar, tapered prism waist & sharp point. */
function buildHexCrystalSpireGeo(
  height: number,
  baseR: number,
  twistRad: number,
  botRgb: RGB,
  midRgb: RGB,
  topRgb: RGB,
  maxVal = 1.28,
): THREE.BufferGeometry {
  const sides = 6;
  const ringDefs: readonly [number, number, number][] = [
    [0.0, baseR * 1.12, 0.0],
    [0.14, baseR * 0.94, 0.08],
    [0.52, baseR * 0.86, 0.35],
    [0.74, baseR * 0.92, 0.65],
    [0.90, baseR * 0.42, 0.85],
    [1.0, 0.004, 1.0],
  ];
  const nRings = ringDefs.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const [yn, rad, tw] = ringDefs[r];
    const y = yn * height;
    const aOff = tw * twistRad;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + aOff;
      const asym = 1.0 + (s % 2 === 0 ? 0.09 : -0.06);
      pos.push(Math.sin(a) * rad * asym, y, Math.cos(a) * rad * asym);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const aRow = r * sides;
    const bRow = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(aRow + s, aRow + sn, bRow + s);
      idx.push(aRow + sn, bRow + sn, bRow + s);
    }
  }

  // Bottom cap
  const botCenter = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botCenter, sn, s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeVerticalGradientGeo(geo, botRgb, midRgb, topRgb, {
    rimRgb: topRgb,
    rimStrength: 0.42,
    specStrength: 0.36,
    maxVal,
  });
}

/** Organic ribbed & scalloped mushroom dome cap with gill-ridged underside. */
function buildRibbedMushroomCapGeo(
  radius: number,
  height: number,
  rimScallop: number,
  topBase: RGB,
  topMid: RGB,
  topRim: RGB,
  maxVal = 1.25,
): THREE.BufferGeometry {
  const sides = 12;
  const ringProfile: readonly [number, number, number][] = [
    // [yNorm, rNorm, scallopMult]
    [0.08, 0.24, 0.0],   // inner gill collar
    [0.0, 0.72, 0.55],   // gill underside ridge
    [0.04, 1.0, 1.0],    // scalloped outer lip
    [0.24, 0.96, 0.82],  // lower dome bevel
    [0.54, 0.76, 0.52],  // mid dome
    [0.82, 0.44, 0.24],  // upper shoulder
    [0.98, 0.14, 0.06],  // crown
    [1.0, 0.005, 0.0],   // apex
  ];
  const nRings = ringProfile.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const [yn, rn, sc] = ringProfile[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const flute = Math.cos(s * Math.PI) * rimScallop * sc;
      const rad = radius * rn * (1.0 + flute);
      const yFlute = r === 1 ? -0.025 * height * (s % 2) : Math.sin(s * Math.PI * 0.5) * 0.02 * height * sc;
      pos.push(Math.sin(a) * rad, yn * height + yFlute, Math.cos(a) * rad);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const aRow = r * sides;
    const bRow = (r + 1) * sides;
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
  return bakeVerticalGradientGeo(geo, topBase, topMid, topRim, {
    rimRgb: topRim,
    rimStrength: 0.36,
    specStrength: 0.16,
    maxVal,
  });
}

/** Curved solid-volume botanical petal, frond, or reed leaf extending along +Z and arching along +Y. */
function buildCurvedBladeGeo(
  length: number,
  width: number,
  archY: number,
  tipDroop: number,
  cupDepth: number,
  thickness: number,
  botRgb: RGB,
  midRgb: RGB,
  topRgb: RGB,
  maxVal = 1.25,
): THREE.BufferGeometry {
  const segLen = 5;
  const segW = 2; // 3 verts across: left, midrib, right
  const pos: number[] = [];
  const idx: number[] = [];
  const grid = (segLen + 1) * (segW + 1);

  for (let layer = 0; layer < 2; layer++) {
    const tOff = layer === 0 ? thickness * 0.5 : -thickness * 0.5;
    for (let iy = 0; iy <= segLen; iy++) {
      const v = iy / segLen;
      const wProf = Math.sin(Math.pow(v, 0.65) * Math.PI * 0.94);
      const halfW = Math.max(0.004, width * 0.5 * (0.18 + 0.82 * wProf));
      const zCenter = v * length;
      const yCenter = Math.sin(v * Math.PI * 0.72) * archY - Math.pow(v, 2.2) * tipDroop;

      for (let ix = 0; ix <= segW; ix++) {
        const sx = (ix / segW) * 2 - 1; // -1, 0, +1
        const cup = (1 - Math.abs(sx)) * cupDepth * Math.sin(v * Math.PI);
        const x = sx * halfW;
        const y = yCenter - cup + tOff;
        pos.push(x, y, zCenter);
      }
    }
  }

  for (let iy = 0; iy < segLen; iy++) {
    for (let ix = 0; ix < segW; ix++) {
      const a = iy * (segW + 1) + ix;
      const b = a + 1;
      const c = a + (segW + 1);
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
      const ia = a + grid;
      const ib = b + grid;
      const ic = c + grid;
      const id = d + grid;
      idx.push(ia, ib, ic, ib, id, ic);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeVerticalGradientGeo(geo, botRgb, midRgb, topRgb, {
    rimRgb: topRgb,
    rimStrength: 0.30,
    specStrength: 0.14,
    maxVal,
  });
}

// ============================================================================
// 3. NormalBlending Clamped HDR Shaders (Strictly <= FLORA_MAX_HDR = 1.8)
// ============================================================================

function createFloraGlowShaderMat(
  rgb: RGB,
  opacity: number,
  fresnelPow: number,
  pulseSpeed: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: {
        value: new THREE.Color(
          clamp(rgb[0], 0, FLORA_MAX_HDR),
          clamp(rgb[1], 0, FLORA_MAX_HDR),
          clamp(rgb[2], 0, FLORA_MAX_HDR),
        ),
      },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uFresnelPow: { value: fresnelPow },
      uPulseSpeed: { value: pulseSpeed },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNrm;
      varying vec3 vView;
      varying float vY;
      void main() {
        vec4 wp = modelViewMatrix * vec4(position, 1.0);
        vNrm = normalize(normalMatrix * normal);
        vView = normalize(-wp.xyz);
        vY = position.y;
        gl_Position = projectionMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uFresnelPow;
      uniform float uPulseSpeed;
      varying vec3 vNrm;
      varying vec3 vView;
      varying float vY;
      void main() {
        float ndv = abs(dot(normalize(vNrm), normalize(vView)));
        float fres = pow(clamp(1.0 - ndv, 0.0, 1.0), uFresnelPow);
        float core = 0.42 + 0.58 * fres;
        float pulse = 0.88 + 0.12 * sin(uTime * uPulseSpeed + vY * 5.2);
        vec3 col = min(uColor * (core * pulse), vec3(1.8));
        float alpha = clamp(uOpacity * (0.48 + 0.52 * fres), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 4. Bespoke Model Builders for All 18 Flora Kinds
// ============================================================================

function buildLanternBodyGeo(): THREE.BufferGeometry {
  const th = FLORA_THEMES.lantern;
  const parts: THREE.BufferGeometry[] = [];

  // 1. Grounded octagonal dark forged-iron pedestal (clears voxel box 5..11/16 = +-0.1875)
  const pedestalRings: LoftRing[] = [
    { y: 0.0, rx: 0.245, rz: 0.245 },
    { y: 0.045, rx: 0.232, rz: 0.232 },
    { y: 0.09, rx: 0.215, rz: 0.215 },
    { y: 0.12, rx: 0.236, rz: 0.236 },
    { y: 0.145, rx: 0.195, rz: 0.195 },
  ];
  parts.push(buildLoftedArmorGeo(pedestalRings, 8, th.baseRgb, th.rimRgb, { metallicSpec: 0.34 }));

  // 2. Decorative bronze-gold collar ring at pedestal lip
  const collarRings: LoftRing[] = [
    { y: 0.115, rx: 0.238, rz: 0.238 },
    { y: 0.138, rx: 0.244, rz: 0.244 },
    { y: 0.155, rx: 0.222, rz: 0.222 },
  ];
  parts.push(buildLoftedArmorGeo(collarRings, 8, th.accentBase, th.accentRim, { metallicSpec: 0.42 }));

  // 3. 4 curved wrought-iron corner cage ribs sweeping from pedestal to pagoda cap
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const rib = buildWroughtCageRibGeo(0.218, 0.252, 0.215, 0.12, 0.625, 0.020, th.baseRgb, th.rimRgb);
    parts.push(transformGeo(rib, 0, 0, 0, 0, a, 0));
  }

  // 4. Sculpted beveled pagoda-bell cap (y = 0.60..0.82)
  const capRings: LoftRing[] = [
    { y: 0.595, rx: 0.228, rz: 0.228 },
    { y: 0.625, rx: 0.285, rz: 0.285 },
    { y: 0.665, rx: 0.245, rz: 0.245 },
    { y: 0.725, rx: 0.162, rz: 0.162 },
    { y: 0.775, rx: 0.088, rz: 0.088 },
    { y: 0.818, rx: 0.044, rz: 0.044 },
  ];
  parts.push(buildLoftedArmorGeo(capRings, 8, th.baseRgb, th.rimRgb, { metallicSpec: 0.38 }));

  // 5. Gilded eave trim band on pagoda cap
  const eaveRings: LoftRing[] = [
    { y: 0.616, rx: 0.288, rz: 0.288 },
    { y: 0.635, rx: 0.294, rz: 0.294 },
    { y: 0.650, rx: 0.268, rz: 0.268 },
  ];
  parts.push(buildLoftedArmorGeo(eaveRings, 8, th.accentBase, th.accentRim, { metallicSpec: 0.45 }));

  // 6. Top forged bail ring (TorusGeometry -> non-indexed -> baked sculpted shading)
  const rawBail = new THREE.TorusGeometry(0.068, 0.015, 7, 14);
  const bail = rawBail.toNonIndexed();
  rawBail.dispose();
  bail.computeVertexNormals();
  bakeSculptedGeo(bail, th.accentBase, th.accentRim, { metallicSpec: 0.44 });
  parts.push(transformGeo(bail, 0, 0.865, 0));

  return mergeSculptedGeos(parts);
}

function buildLanternGlassGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.135, rx: 0.195, rz: 0.195 },
    { y: 0.28, rx: 0.214, rz: 0.214 },
    { y: 0.46, rx: 0.212, rz: 0.212 },
    { y: 0.605, rx: 0.192, rz: 0.192 },
  ];
  const geo = buildLoftedArmorGeo(rings, 8, [0.92, 0.68, 0.28], [1.0, 0.90, 0.56], {
    capTop: true,
    capBottom: true,
    aoStrength: 0.12,
    metallicSpec: 0.15,
  });
  return clampGeoColors(geo, 1.0);
}

function buildTorchBodyGeo(): THREE.BufferGeometry {
  const th = FLORA_THEMES.torch;
  const parts: THREE.BufferGeometry[] = [];

  // 1. Grounded forged-iron ferrule shoe + tapered dark-oak rune shaft (clears voxel 7..9/16 = +-0.0625)
  const shoeRings: LoftRing[] = [
    { y: 0.0, rx: 0.106, rz: 0.106 },
    { y: 0.055, rx: 0.096, rz: 0.096 },
    { y: 0.085, rx: 0.086, rz: 0.086 },
  ];
  parts.push(buildLoftedArmorGeo(shoeRings, 8, th.accentBase, th.accentRim, { metallicSpec: 0.36 }));

  const shaftRings: LoftRing[] = [
    { y: 0.075, rx: 0.082, rz: 0.082 },
    { y: 0.24, rx: 0.086, rz: 0.086 },
    { y: 0.42, rx: 0.094, rz: 0.094 },
    { y: 0.57, rx: 0.108, rz: 0.108 },
  ];
  parts.push(buildLoftedArmorGeo(shaftRings, 8, th.baseRgb, th.rimRgb, { metallicSpec: 0.16 }));

  // 2. Two hammered wrought-iron binding bands along the shaft
  for (let b = 0; b < 2; b++) {
    const by = b === 0 ? 0.22 : 0.43;
    const br = b === 0 ? 0.098 : 0.106;
    const bandRings: LoftRing[] = [
      { y: by, rx: br, rz: br },
      { y: by + 0.035, rx: br + 0.008, rz: br + 0.008 },
      { y: by + 0.06, rx: br - 0.004, rz: br - 0.004 },
    ];
    parts.push(buildLoftedArmorGeo(bandRings, 8, th.accentBase, th.accentRim, { metallicSpec: 0.38 }));
  }

  // 3. Flared hammered-iron brazier cup (y = 0.56..0.69)
  const cupRings: LoftRing[] = [
    { y: 0.555, rx: 0.102, rz: 0.102 },
    { y: 0.60, rx: 0.146, rz: 0.146 },
    { y: 0.655, rx: 0.172, rz: 0.172 },
    { y: 0.688, rx: 0.158, rz: 0.158 },
  ];
  parts.push(buildLoftedArmorGeo(cupRings, 8, th.accentBase, th.accentRim, { metallicSpec: 0.40 }));

  // 4. 4 curved forged-iron brazier prong teeth cradling the flame
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const prong = buildCurvedHornGeo(0.155, 0.022, 0, 0.015, 0.048, 5, 5, th.accentBase, th.accentRim);
    parts.push(transformGeo(prong, Math.sin(a) * 0.145, 0.645, Math.cos(a) * 0.145, 0, a, 0));
  }

  return mergeSculptedGeos(parts);
}

function buildCrystalCrustGeo(theme: FloraTheme): THREE.BufferGeometry {
  // Grounded irregular dark obsidian/basalt geode rock collar flush at y = 0.0
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.365, rz: 0.355, frontCrest: 0.04, backCrest: 0.03, sideFlare: 0.14 },
    { y: 0.055, rx: 0.325, rz: 0.315, frontCrest: 0.03, backCrest: 0.04, sideFlare: 0.12 },
    { y: 0.115, rx: 0.245, rz: 0.238, sideFlare: 0.08 },
    { y: 0.155, rx: 0.145, rz: 0.142 },
  ];
  return buildLoftedArmorGeo(rings, 8, theme.accentBase, theme.accentRim, {
    aoStrength: 0.34,
    metallicSpec: 0.26,
  });
}

const CRYSTAL_SPIRE_LAYOUT: readonly {
  h: number;
  r: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  yaw: number;
  twist: number;
}[] = [
  // Hero central spire
  { h: 0.76, r: 0.105, tx: 0.0, tz: 0.0, rx: 0.04, rz: -0.03, yaw: 0.2, twist: 0.28 },
  // 4 angled satellite spires of varied heights & leans
  { h: 0.54, r: 0.078, tx: 0.135, tz: 0.065, rx: 0.18, rz: -0.44, yaw: 1.1, twist: -0.22 },
  { h: 0.48, r: 0.072, tx: -0.125, tz: 0.095, rx: 0.34, rz: 0.38, yaw: 2.3, twist: 0.24 },
  { h: 0.42, r: 0.068, tx: -0.095, tz: -0.135, rx: -0.42, rz: 0.26, yaw: 3.8, twist: -0.26 },
  { h: 0.36, r: 0.062, tx: 0.115, tz: -0.115, rx: -0.36, rz: -0.38, yaw: 5.1, twist: 0.20 },
];

function buildCrystalClusterGeos(theme: FloraTheme): {
  crustGeo: THREE.BufferGeometry;
  spiresGeo: THREE.BufferGeometry;
  mantleGeo: THREE.BufferGeometry;
} {
  const crustGeo = buildCrystalCrustGeo(theme);
  const spireParts: THREE.BufferGeometry[] = [];
  const mantleParts: THREE.BufferGeometry[] = [];

  const isPrism = theme.kind === 'prism_crystal';
  const rootCol: RGB = [
    theme.baseRgb[0] * 0.42,
    theme.baseRgb[1] * 0.42,
    theme.baseRgb[2] * 0.42,
  ];
  const prismAltRim: RGB = [1.0, 0.68, 0.86];

  for (let i = 0; i < CRYSTAL_SPIRE_LAYOUT.length; i++) {
    const sp = CRYSTAL_SPIRE_LAYOUT[i];
    const tipCol = isPrism && i % 2 === 1 ? prismAltRim : theme.rimRgb;
    const g = buildHexCrystalSpireGeo(sp.h, sp.r, sp.twist, rootCol, theme.baseRgb, tipCol, 1.32);
    spireParts.push(transformGeo(g, sp.tx, 0.04, sp.tz, sp.rx, sp.yaw, sp.rz));

    // Translucent luminous prism mantle around upper 72% of each spire
    const mg = buildHexCrystalSpireGeo(
      sp.h * 0.78,
      sp.r * 1.12,
      sp.twist,
      [0.35, 0.35, 0.38],
      [0.75, 0.75, 0.80],
      [1.0, 1.0, 1.0],
      1.0,
    );
    mantleParts.push(
      transformGeo(mg, sp.tx, 0.04 + sp.h * 0.24, sp.tz, sp.rx, sp.yaw, sp.rz),
    );
  }

  return {
    crustGeo,
    spiresGeo: mergeSculptedGeos(spireParts),
    mantleGeo: mergeSculptedGeos(mantleParts),
  };
}

interface SporecapGeoSet {
  stemGeo: THREE.BufferGeometry;
  capGeo: THREE.BufferGeometry;
  tendrilGeo: THREE.BufferGeometry | null;
  tendrilPos: readonly [number, number, number];
  hasGlowCap: boolean;
  hasMotes: boolean;
}

function buildGlowshroomGeos(): SporecapGeoSet {
  const th = FLORA_THEMES.glowshroom;
  const stemParts: THREE.BufferGeometry[] = [];
  const capParts: THREE.BufferGeometry[] = [];
  const tendrilParts: THREE.BufferGeometry[] = [];

  // Dark mossy mycelium collar
  const mossRings: LoftRing[] = [
    { y: 0.0, rx: 0.26, rz: 0.25 },
    { y: 0.055, rx: 0.22, rz: 0.21 },
    { y: 0.095, rx: 0.14, rz: 0.14 },
  ];
  stemParts.push(buildLoftedArmorGeo(mossRings, 8, [0.05, 0.14, 0.13], [0.16, 0.38, 0.34]));

  // Trio of curved organic stems + ribbed bioluminescent caps
  const shrooms = [
    { h: 0.48, r: 0.044, cx: 0.06, cz: 0.04, capR: 0.23, capH: 0.16, ox: 0.0, oz: 0.0 },
    { h: 0.34, r: 0.036, cx: -0.07, cz: 0.05, capR: 0.17, capH: 0.13, ox: -0.09, oz: 0.07 },
    { h: 0.26, r: 0.030, cx: 0.05, cz: -0.06, capR: 0.14, capH: 0.11, ox: 0.09, oz: -0.07 },
  ];

  for (let i = 0; i < shrooms.length; i++) {
    const s = shrooms[i];
    const stem = buildCurvedHornGeo(s.h, s.r, s.cx, 0.02, s.cz, 6, 6, th.baseRgb, th.rimRgb);
    stemParts.push(transformGeo(stem, s.ox, 0.02, s.oz));

    const cap = buildRibbedMushroomCapGeo(
      s.capR,
      s.capH,
      0.08,
      [0.24, 0.62, 0.56],
      [0.44, 0.88, 0.78],
      [0.72, 1.0, 0.94],
      1.0,
    );
    capParts.push(
      transformGeo(cap, s.ox + s.cx, s.h - 0.01, s.oz + s.cz, -s.cz * 1.4, i * 1.1, s.cx * 1.4),
    );
  }

  // 4 hanging luminous spore tendrils anchored at tendrilPivot under the main cap rim
  for (let t = 0; t < 4; t++) {
    const a = (t / 4) * TAU + 0.4;
    const len = 0.20 + (t % 2) * 0.07;
    const td = buildCurvedHornGeo(len, 0.012, 0.015, 0, 0.012, 5, 5, [0.52, 0.92, 0.84], [0.85, 1.0, 0.96]);
    clampGeoColors(td, 1.0);
    // Hang downward from local y = 0 at the cap rim perimeter
    tendrilParts.push(
      transformGeo(td, Math.sin(a) * 0.145, 0, Math.cos(a) * 0.145, Math.PI, a, 0),
    );
  }

  return {
    stemGeo: mergeSculptedGeos(stemParts),
    capGeo: mergeSculptedGeos(capParts),
    tendrilGeo: mergeSculptedGeos(tendrilParts),
    tendrilPos: [0.06, 0.48, 0.04],
    hasGlowCap: true,
    hasMotes: true,
  };
}

function buildSporelampGeos(): SporecapGeoSet {
  const th = FLORA_THEMES.sporelamp;
  const stemParts: THREE.BufferGeometry[] = [];
  const capParts: THREE.BufferGeometry[] = [];
  const tendrilParts: THREE.BufferGeometry[] = [];

  // Dark mycelium root collar flush at y = 0.0
  const collarRings: LoftRing[] = [
    { y: 0.0, rx: 0.30, rz: 0.30 },
    { y: 0.06, rx: 0.24, rz: 0.24 },
    { y: 0.12, rx: 0.14, rz: 0.14 },
  ];
  stemParts.push(buildLoftedArmorGeo(collarRings, 8, [0.10, 0.07, 0.05], [0.28, 0.20, 0.12]));

  // Grand curved fluted stalk
  const stalk = buildCurvedHornGeo(0.56, 0.075, 0.05, 0.02, 0.03, 7, 7, th.baseRgb, th.rimRgb);
  stemParts.push(transformGeo(stalk, 0, 0.03, 0));

  // Grand ribbed golden-amber bell-cap lantern dome
  const bellCap = buildRibbedMushroomCapGeo(
    0.34,
    0.26,
    0.10,
    [0.58, 0.38, 0.12],
    [0.86, 0.66, 0.22],
    [1.0, 0.92, 0.56],
    1.0,
  );
  capParts.push(transformGeo(bellCap, 0.05, 0.50, 0.03, -0.06, 0, 0.08));

  // Inner glowing gill core nested under bell cap
  const gillCore = buildMoteOctaGeo(0.115);
  capParts.push(transformGeo(gillCore, 0.05, 0.52, 0.03, 0, 0, 0, 1.0, 0.62, 1.0));

  // 5 hanging golden luminous spore filaments anchored at tendrilPivot under the bell rim
  for (let t = 0; t < 5; t++) {
    const a = (t / 5) * TAU + 0.2;
    const len = 0.24 + (t % 2) * 0.08;
    const td = buildCurvedHornGeo(len, 0.013, 0.016, 0, 0.014, 5, 5, [0.82, 0.64, 0.22], [1.0, 0.94, 0.62]);
    clampGeoColors(td, 1.0);
    tendrilParts.push(
      transformGeo(td, Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22, Math.PI, a, 0),
    );
  }

  return {
    stemGeo: mergeSculptedGeos(stemParts),
    capGeo: mergeSculptedGeos(capParts),
    tendrilGeo: mergeSculptedGeos(tendrilParts),
    tendrilPos: [0.05, 0.52, 0.03],
    hasGlowCap: true,
    hasMotes: true,
  };
}

function buildWoodlandMushroomGeos(theme: FloraTheme): SporecapGeoSet {
  const stemParts: THREE.BufferGeometry[] = [];
  const capParts: THREE.BufferGeometry[] = [];

  // Forest moss base tuft
  const mossRings: LoftRing[] = [
    { y: 0.0, rx: 0.25, rz: 0.24 },
    { y: 0.045, rx: 0.20, rz: 0.19 },
    { y: 0.08, rx: 0.13, rz: 0.13 },
  ];
  stemParts.push(buildLoftedArmorGeo(mossRings, 8, [0.08, 0.18, 0.07], [0.22, 0.38, 0.16]));

  const trio = [
    { h: 0.42, r: 0.048, cx: 0.04, cz: 0.03, capR: 0.21, capH: 0.15, ox: 0.0, oz: 0.0 },
    { h: 0.29, r: 0.036, cx: -0.06, cz: 0.04, capR: 0.15, capH: 0.11, ox: -0.10, oz: 0.08 },
    { h: 0.22, r: 0.030, cx: 0.05, cz: -0.05, capR: 0.125, capH: 0.095, ox: 0.10, oz: -0.08 },
  ];

  const darkCap: RGB = [theme.accentBase[0] * 0.62, theme.accentBase[1] * 0.62, theme.accentBase[2] * 0.62];
  for (let i = 0; i < trio.length; i++) {
    const s = trio[i];
    const stem = buildCurvedHornGeo(s.h, s.r, s.cx, 0.015, s.cz, 5, 6, theme.baseRgb, theme.rimRgb);
    stemParts.push(transformGeo(stem, s.ox, 0.02, s.oz));

    const cap = buildRibbedMushroomCapGeo(s.capR, s.capH, 0.06, darkCap, theme.accentBase, theme.accentRim, 1.18);
    capParts.push(
      transformGeo(cap, s.ox + s.cx, s.h - 0.01, s.oz + s.cz, -s.cz * 1.2, i * 1.3, s.cx * 1.2),
    );
  }

  return {
    stemGeo: mergeSculptedGeos(stemParts),
    capGeo: mergeSculptedGeos(capParts),
    tendrilGeo: null,
    tendrilPos: [0, 0.4, 0],
    hasGlowCap: false,
    hasMotes: false,
  };
}

function buildLumenFrondGeos(): SporecapGeoSet {
  const th = FLORA_THEMES.lumen_frond;
  const stemParts: THREE.BufferGeometry[] = [];
  const capParts: THREE.BufferGeometry[] = [];

  // Dark-jade root rosette
  const rootRings: LoftRing[] = [
    { y: 0.0, rx: 0.22, rz: 0.22 },
    { y: 0.055, rx: 0.16, rz: 0.16 },
    { y: 0.095, rx: 0.09, rz: 0.09 },
  ];
  stemParts.push(buildLoftedArmorGeo(rootRings, 8, [0.04, 0.14, 0.09], [0.14, 0.36, 0.22]));

  // 5 radially arched glowing frond blades + glowing midrib veins
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.18;
    const len = 0.56 + (i % 2) * 0.12;
    const arch = 0.42 + (i % 3) * 0.07;
    const blade = buildCurvedBladeGeo(
      len,
      0.16,
      arch,
      0.12,
      0.032,
      0.014,
      th.baseRgb,
      th.accentBase,
      th.rimRgb,
      1.22,
    );
    stemParts.push(transformGeo(blade, 0, 0.04, 0, -0.24, a, 0));

    // Bioluminescent vein & tip crest along each frond
    const vein = buildCurvedBladeGeo(
      len * 0.94,
      0.052,
      arch * 1.03,
      0.10,
      0.012,
      0.018,
      [0.24, 0.58, 0.34],
      [0.48, 0.86, 0.52],
      [0.78, 1.0, 0.72],
      1.0,
    );
    capParts.push(transformGeo(vein, 0, 0.055, 0, -0.24, a, 0));
  }

  return {
    stemGeo: mergeSculptedGeos(stemParts),
    capGeo: mergeSculptedGeos(capParts),
    tendrilGeo: null,
    tendrilPos: [0, 0.4, 0],
    hasGlowCap: true,
    hasMotes: true,
  };
}

interface BlossomGeoSet {
  tuftGeo: THREE.BufferGeometry;
  stemGeo: THREE.BufferGeometry;
  petalGeo: THREE.BufferGeometry | null;
  stamenGeo: THREE.BufferGeometry | null;
  crownPos: readonly [number, number, number];
  hasGlowStamen: boolean;
}

function buildMossTuftGeo(baseRgb: RGB, rimRgb: RGB): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.22, rz: 0.21 },
    { y: 0.045, rx: 0.17, rz: 0.165 },
    { y: 0.075, rx: 0.10, rz: 0.10 },
  ];
  parts.push(buildLoftedArmorGeo(rings, 8, baseRgb, rimRgb, { aoStrength: 0.28, metallicSpec: 0.08 }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.35;
    const leaf = buildCurvedBladeGeo(0.24, 0.068, 0.09, 0.05, 0.015, 0.010, baseRgb, baseRgb, rimRgb, 1.15);
    parts.push(transformGeo(leaf, 0, 0.025, 0, -0.14, a, 0));
  }
  return mergeSculptedGeos(parts);
}

function buildReedsGeos(): BlossomGeoSet {
  const th = FLORA_THEMES.reeds;
  const tuftGeo = buildMossTuftGeo([0.09, 0.19, 0.07], [0.26, 0.44, 0.16]);
  const stemParts: THREE.BufferGeometry[] = [];

  // 5 slender tapered marsh reed stalks with 3 velvet cattail seed heads
  const stalks = [
    { h: 1.14, r: 0.024, cx: 0.05, cz: 0.04, ox: 0.0, oz: 0.0, cattail: true },
    { h: 0.96, r: 0.021, cx: -0.07, cz: 0.05, ox: -0.09, oz: 0.07, cattail: true },
    { h: 0.88, r: 0.020, cx: 0.06, cz: -0.07, ox: 0.10, oz: -0.08, cattail: true },
    { h: 0.78, r: 0.018, cx: -0.05, cz: -0.06, ox: -0.08, oz: -0.09, cattail: false },
    { h: 0.70, r: 0.018, cx: 0.08, cz: 0.06, ox: 0.11, oz: 0.06, cattail: false },
  ];

  for (let i = 0; i < stalks.length; i++) {
    const s = stalks[i];
    const stalk = buildCurvedHornGeo(s.h, s.r, s.cx, 0.01, s.cz, 6, 5, th.baseRgb, th.rimRgb);
    stemParts.push(transformGeo(stalk, s.ox, 0.0, s.oz));

    if (s.cattail) {
      // Sculpted velvet cattail head near top of stalk
      const headRings: LoftRing[] = [
        { y: 0.0, rx: 0.026, rz: 0.026 },
        { y: 0.035, rx: 0.042, rz: 0.042 },
        { y: 0.145, rx: 0.042, rz: 0.042 },
        { y: 0.185, rx: 0.024, rz: 0.024 },
        { y: 0.205, rx: 0.008, rz: 0.008 },
      ];
      const head = buildLoftedArmorGeo(headRings, 7, th.accentBase, th.accentRim, { metallicSpec: 0.08 });
      stemParts.push(
        transformGeo(head, s.ox + s.cx * 0.78, s.h * 0.72, s.oz + s.cz * 0.78, s.cz * 0.8, 0, -s.cx * 0.8),
      );
    }
  }

  // 4 arched lanceolate marsh reed leaf blades
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.55;
    const blade = buildCurvedBladeGeo(
      0.54 + (i % 2) * 0.12,
      0.064,
      0.42,
      0.16,
      0.018,
      0.009,
      th.baseRgb,
      [0.24, 0.44, 0.16],
      th.rimRgb,
      1.18,
    );
    stemParts.push(transformGeo(blade, 0, 0.02, 0, -0.45, a, 0));
  }

  return {
    tuftGeo,
    stemGeo: mergeSculptedGeos(stemParts),
    petalGeo: null,
    stamenGeo: null,
    crownPos: [0, 0.8, 0],
    hasGlowStamen: false,
  };
}

function buildFernGeos(): BlossomGeoSet {
  const th = FLORA_THEMES.fern;
  const tuftGeo = buildMossTuftGeo([0.05, 0.16, 0.06], [0.18, 0.42, 0.16]);
  const stemParts: THREE.BufferGeometry[] = [];

  // 6 radially arched sculpted forest fern fronds (outer 4 + inner upright 2)
  for (let i = 0; i < 6; i++) {
    const inner = i >= 4;
    const a = inner ? (i - 4) * Math.PI + 0.6 : (i / 4) * TAU + 0.15;
    const len = inner ? 0.46 : 0.62 + (i % 2) * 0.08;
    const arch = inner ? 0.46 : 0.38;
    const blade = buildCurvedBladeGeo(
      len,
      inner ? 0.14 : 0.19,
      arch,
      inner ? 0.08 : 0.16,
      0.032,
      0.011,
      th.baseRgb,
      th.accentBase,
      th.accentRim,
      1.20,
    );
    stemParts.push(transformGeo(blade, 0, 0.02, 0, inner ? -0.58 : -0.26, a, 0));
  }

  return {
    tuftGeo,
    stemGeo: mergeSculptedGeos(stemParts),
    petalGeo: null,
    stamenGeo: null,
    crownPos: [0, 0.45, 0],
    hasGlowStamen: false,
  };
}

function buildFlowerGeos(theme: FloraTheme): BlossomGeoSet {
  const isLily = theme.kind === 'flower_blue' || theme.kind === 'flower_white';
  const isSun = theme.kind === 'flower_yellow';
  const tuftGeo = buildMossTuftGeo(theme.baseRgb, theme.rimRgb);

  const stemParts: THREE.BufferGeometry[] = [];
  const stemH = isLily ? 0.62 : 0.52;
  const cx = 0.045;
  const cz = 0.035;

  // Main graceful curved stem
  const mainStem = buildCurvedHornGeo(stemH, 0.024, cx, 0.015, cz, 6, 6, theme.baseRgb, theme.rimRgb);
  stemParts.push(mainStem);

  // Secondary slender leaf shoots
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    const leaf = buildCurvedBladeGeo(
      isLily ? 0.38 : 0.30,
      isLily ? 0.068 : 0.095,
      isLily ? 0.24 : 0.16,
      0.08,
      0.018,
      0.010,
      theme.baseRgb,
      theme.baseRgb,
      theme.rimRgb,
      1.18,
    );
    stemParts.push(transformGeo(leaf, 0, 0.03, 0, -0.30, a, 0));
  }

  // Sculpted sepal calyx cup at top of stem
  const calyxRings: LoftRing[] = [
    { y: 0.0, rx: 0.026, rz: 0.026 },
    { y: 0.045, rx: 0.062, rz: 0.062 },
    { y: 0.075, rx: 0.078, rz: 0.078 },
  ];
  const calyx = buildLoftedArmorGeo(calyxRings, 6, theme.baseRgb, theme.rimRgb, { metallicSpec: 0.10 });
  stemParts.push(transformGeo(calyx, cx, stemH - 0.03, cz));

  // Layered blossom crown petals
  const petalParts: THREE.BufferGeometry[] = [];
  const outerCount = isLily || isSun ? 6 : 5;
  const petalLen = isLily ? 0.26 : isSun ? 0.23 : 0.22;
  const petalW = isLily ? 0.105 : isSun ? 0.098 : 0.125;
  const throatRgb: RGB = [
    theme.accentBase[0] * 0.64,
    theme.accentBase[1] * 0.64,
    theme.accentBase[2] * 0.64,
  ];

  for (let i = 0; i < outerCount; i++) {
    const a = (i / outerCount) * TAU;
    const p = buildCurvedBladeGeo(
      petalLen,
      petalW,
      isLily ? 0.085 : 0.065,
      isLily ? 0.095 : 0.035,
      0.026,
      0.011,
      throatRgb,
      theme.accentBase,
      theme.accentRim,
      1.26,
    );
    petalParts.push(transformGeo(p, 0, 0.015, 0, isLily ? -0.22 : -0.34, a, 0));
  }

  // Inner cupped petal whorl for rich botanical volume
  const innerCount = outerCount;
  for (let i = 0; i < innerCount; i++) {
    const a = ((i + 0.5) / innerCount) * TAU;
    const p = buildCurvedBladeGeo(
      petalLen * 0.68,
      petalW * 0.78,
      0.082,
      0.012,
      0.022,
      0.010,
      theme.accentBase,
      theme.accentRim,
      theme.accentRim,
      1.26,
    );
    petalParts.push(transformGeo(p, 0, 0.028, 0, -0.58, a, 0));
  }

  // Glowing faceted stamen heart + 3 delicate pollen anthers
  const stamenParts: THREE.BufferGeometry[] = [];
  const core = buildMoteOctaGeo(0.048);
  stamenParts.push(transformGeo(core, 0, 0.055, 0, 0, 0, 0, 1.0, 0.78, 1.0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.3;
    const anther = buildMoteOctaGeo(0.020);
    stamenParts.push(transformGeo(anther, Math.sin(a) * 0.052, 0.092, Math.cos(a) * 0.052));
  }

  return {
    tuftGeo,
    stemGeo: mergeSculptedGeos(stemParts),
    petalGeo: mergeSculptedGeos(petalParts),
    stamenGeo: mergeSculptedGeos(stamenParts),
    crownPos: [cx, stemH + 0.025, cz],
    hasGlowStamen: true,
  };
}

// ============================================================================
// 5. Shared Asset Registry & Pooled Category Slot Definitions
// ============================================================================

interface SharedFloraAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  sculptedMat: THREE.MeshBasicMaterial;
  moteGeo: THREE.BufferGeometry;
  lanternBodyGeo: THREE.BufferGeometry;
  lanternGlassGeo: THREE.BufferGeometry;
  torchBodyGeo: THREE.BufferGeometry;
  flameOuterGeo: THREE.BufferGeometry;
  flameCoreGeo: THREE.BufferGeometry;
  crystals: Readonly<Record<string, {
    crustGeo: THREE.BufferGeometry;
    spiresGeo: THREE.BufferGeometry;
    mantleGeo: THREE.BufferGeometry;
  }>>;
  sporecaps: Readonly<Record<string, SporecapGeoSet>>;
  blossoms: Readonly<Record<string, BlossomGeoSet>>;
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
  scale: number;
  record: DetectedFlora;
  root: THREE.Group;
}

interface LanternSlot extends BaseSlot {
  bodyMesh: THREE.Mesh;
  glassMesh: THREE.Mesh;
  glassMat: THREE.ShaderMaterial;
  flamePivot: THREE.Group;
  flameOuterMesh: THREE.Mesh;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameCoreMesh: THREE.Mesh;
  flameCoreMat: THREE.MeshBasicMaterial;
  sparks: THREE.Mesh[];
  sparkMat: THREE.MeshBasicMaterial;
}

interface CrystalSlot extends BaseSlot {
  crustMesh: THREE.Mesh;
  spiresMesh: THREE.Mesh;
  mantleMesh: THREE.Mesh;
  mantleMat: THREE.ShaderMaterial;
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
}

interface SporecapSlot extends BaseSlot {
  swayPivot: THREE.Group;
  stemMesh: THREE.Mesh;
  capMesh: THREE.Mesh;
  capGlowMat: THREE.MeshBasicMaterial;
  tendrilPivot: THREE.Group;
  tendrilMesh: THREE.Mesh;
  tendrilMat: THREE.MeshBasicMaterial;
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
  hasGlowCap: boolean;
  hasTendrils: boolean;
  hasMotes: boolean;
}

interface BlossomSlot extends BaseSlot {
  tuftMesh: THREE.Mesh;
  swayPivot: THREE.Group;
  stemMesh: THREE.Mesh;
  crownPivot: THREE.Group;
  petalMesh: THREE.Mesh;
  stamenMesh: THREE.Mesh;
  stamenMat: THREE.MeshBasicMaterial;
  hasBloom: boolean;
}

// ============================================================================
// 6. FloraView Class (Pooled, Allocation-Free Update & Distance Culling)
// ============================================================================

export interface FloraViewOptions {
  maxPerCategory?: number; // default 24
  maxTotal?: number;       // default 72
  scanRadius?: number;     // default 18
  scanYRadius?: number;    // default 8
  scanInterval?: number;   // default 0.45
  maxDistance?: number;    // default 26
}

export class FloraView {
  readonly root = new THREE.Group();

  private readonly maxPerCategory: number;
  private readonly maxTotal: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;
  private readonly maxDistance: number;
  private readonly maxDistSq: number;

  private readonly assets: SharedFloraAssets;
  private readonly lanternSlots: LanternSlot[];
  private readonly crystalSlots: CrystalSlot[];
  private readonly sporecapSlots: SporecapSlot[];
  private readonly blossomSlots: BlossomSlot[];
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
  private readonly activeList: DetectedFlora[] = [];
  private _activeCount = 0;
  private _visibleCount = 0;

  private scanTimer = 0;
  private hasScanned = false;
  private lastScanX = 0;
  private lastScanY = 0;
  private lastScanZ = 0;
  private lastDim = -999;
  private disposed = false;

  constructor(scene?: THREE.Scene, opts: FloraViewOptions = {}) {
    this.root.name = 'flora_view_root';
    this.maxPerCategory = Math.max(1, Math.floor(opts.maxPerCategory ?? 24));
    this.maxTotal = Math.max(1, Math.floor(opts.maxTotal ?? 72));
    this.scanRadius = Math.max(1, Math.floor(opts.scanRadius ?? 18));
    this.scanYRadius = Math.max(1, Math.floor(opts.scanYRadius ?? 8));
    this.scanInterval = Math.max(0.05, opts.scanInterval ?? 0.45);
    this.maxDistance = Math.max(2, opts.maxDistance ?? 26);
    this.maxDistSq = this.maxDistance * this.maxDistance;
    this.scanTimer = this.scanInterval;

    this.assets = this.buildSharedAssets();

    this.lanternSlots = new Array<LanternSlot>(this.maxPerCategory);
    this.crystalSlots = new Array<CrystalSlot>(this.maxPerCategory);
    this.sporecapSlots = new Array<SporecapSlot>(this.maxPerCategory);
    this.blossomSlots = new Array<BlossomSlot>(this.maxPerCategory);
    this.allSlots = [];

    for (let i = 0; i < this.maxPerCategory; i++) {
      const ls = this.createLanternSlot(i);
      const cs = this.createCrystalSlot(i);
      const ss = this.createSporecapSlot(i);
      const bs = this.createBlossomSlot(i);
      this.lanternSlots[i] = ls;
      this.crystalSlots[i] = cs;
      this.sporecapSlots[i] = ss;
      this.blossomSlots[i] = bs;
      this.allSlots.push(ls, cs, ss, bs);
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

  getActiveFlora(): readonly DetectedFlora[] {
    return this.activeList;
  }

  setFlora(items: readonly DetectedFlora[], dim?: number): void {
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
    world: FloraWorldReader | null,
    px: number,
    py: number,
    pz: number,
    dim = 0,
    wind?: FloraWindState | null,
  ): void {
    if (this.disposed) return;
    const safeDt = dt > 0 && Number.isFinite(dt) ? Math.min(dt, 0.25) : 0;
    const safeTime = Number.isFinite(time) ? time : 0;

    if (world !== null) {
      this.scanTimer += safeDt;
      const dx = px - this.lastScanX;
      const dy = py - this.lastScanY;
      const dz = pz - this.lastScanZ;
      const movedFar = dx * dx + dy * dy + dz * dz > 12.25; // > 3.5 blocks
      const dimChanged = dim !== this.lastDim;

      if (!this.hasScanned || dimChanged || movedFar || this.scanTimer >= this.scanInterval) {
        this.scanTimer = 0;
        this.hasScanned = true;
        this.lastScanX = px;
        this.lastScanY = py;
        this.lastScanZ = pz;
        this.lastDim = dim;
        this.scanWorldToSlots(world, px, py, pz);
      }
    }

    // Wind parameters (gentle ambient breeze fallback when wind is null/undefined)
    const wx = wind && Number.isFinite(wind.wx) ? wind.wx : 0.65;
    const wz = wind && Number.isFinite(wind.wz) ? wind.wz : 0.35;
    const windSpeed = wind && Number.isFinite(wind.windSpeed) ? Math.max(0, wind.windSpeed) : 0.74;
    const windIntensity = wind && Number.isFinite(wind.intensity) ? clamp(wind.intensity, 0, 1) : 0.15;

    let visible = 0;
    visible += this.updateLanternSlots(safeTime, px, py, pz, wx, wz, windSpeed, windIntensity);
    visible += this.updateCrystalSlots(safeTime, px, py, pz);
    visible += this.updateSporecapSlots(safeTime, px, py, pz, wx, wz, windSpeed, windIntensity);
    visible += this.updateBlossomSlots(safeTime, px, py, pz, wx, wz, windSpeed, windIntensity);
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

  private scanWorldToSlots(world: FloraWorldReader, px: number, py: number, pz: number): void {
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
      this.lanternSlots[i].active = false;
      this.lanternSlots[i].root.visible = false;
    }
    for (let i = this.catUsed[1]; i < this.maxPerCategory; i++) {
      this.crystalSlots[i].active = false;
      this.crystalSlots[i].root.visible = false;
    }
    for (let i = this.catUsed[2]; i < this.maxPerCategory; i++) {
      this.sporecapSlots[i].active = false;
      this.sporecapSlots[i].root.visible = false;
    }
    for (let i = this.catUsed[3]; i < this.maxPerCategory; i++) {
      this.blossomSlots[i].active = false;
      this.blossomSlots[i].root.visible = false;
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
    const kind = FLORA_KEYS[kIdx];
    const theme = FLORA_THEMES[kind];
    const surf = KIND_SURFACE_MOUNT[kIdx] === 1;
    const cx = x + 0.5;
    const cy = surf ? y + 1.0 : y;
    const cz = z + 0.5;

    let slot: BaseSlot;
    if (catIdx === 0) slot = this.lanternSlots[slotIdx];
    else if (catIdx === 1) slot = this.crystalSlots[slotIdx];
    else if (catIdx === 2) slot = this.sporecapSlots[slotIdx];
    else slot = this.blossomSlots[slotIdx];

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

    const h1 = hash01(x, y, z, 901 + kIdx * 17);
    const h2 = hash01(x, y, z, 433 + kIdx * 29);
    slot.phase = h1 * TAU;
    slot.yaw = kind === 'lantern' ? (Math.floor(h2 * 4) * Math.PI) * 0.5 : h2 * TAU;
    slot.scale = kind === 'lantern' || kind === 'torch' ? 1.0 : 0.90 + h1 * 0.22;

    slot.root.position.set(cx, cy, cz);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(slot.scale);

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
      if (catIdx === 0) this.configureLanternSlot(slot as LanternSlot, kind, theme);
      else if (catIdx === 1) this.configureCrystalSlot(slot as CrystalSlot, kind, theme);
      else if (catIdx === 2) this.configureSporecapSlot(slot as SporecapSlot, kind, theme);
      else this.configureBlossomSlot(slot as BlossomSlot, kind, theme);
    }

    return slot;
  }

  private configureLanternSlot(slot: LanternSlot, kind: FloraKind, theme: FloraTheme): void {
    const isLantern = kind === 'lantern';
    slot.bodyMesh.geometry = isLantern ? this.assets.lanternBodyGeo : this.assets.torchBodyGeo;
    slot.glassMesh.visible = isLantern;
    slot.flamePivot.position.set(0, isLantern ? 0.27 : 0.655, 0);
    slot.flamePivot.scale.setScalar(isLantern ? 0.82 : 1.0);
    setClampedRGB(
      slot.flameOuterMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      FLORA_MAX_HDR,
    );
    setClampedRGB(
      slot.flameCoreMat.color,
      theme.glowHdr[0] * 1.02,
      Math.min(FLORA_MAX_HDR, theme.glowHdr[1] * 1.24),
      Math.min(FLORA_MAX_HDR, theme.glowHdr[2] * 1.65),
      FLORA_MAX_HDR,
    );
    setClampedRGB(
      slot.sparkMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1] * 0.96,
      theme.glowHdr[2] * 0.8,
      FLORA_MAX_HDR,
    );
  }

  private configureCrystalSlot(slot: CrystalSlot, kind: FloraKind, theme: FloraTheme): void {
    const set = this.assets.crystals[kind] ?? this.assets.crystals.crystal_cyan;
    slot.crustMesh.geometry = set.crustGeo;
    slot.spiresMesh.geometry = set.spiresGeo;
    slot.mantleMesh.geometry = set.mantleGeo;
    setClampedRGB(
      slot.mantleMat.uniforms.uColor.value as THREE.Color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      FLORA_MAX_HDR,
    );
    setClampedRGB(
      slot.moteMat.color,
      theme.glowHdr[0],
      theme.glowHdr[1],
      theme.glowHdr[2],
      FLORA_MAX_HDR,
    );
  }

  private configureSporecapSlot(slot: SporecapSlot, kind: FloraKind, theme: FloraTheme): void {
    const set = this.assets.sporecaps[kind] ?? this.assets.sporecaps.glowshroom;
    slot.stemMesh.geometry = set.stemGeo;
    slot.capMesh.geometry = set.capGeo;
    slot.hasGlowCap = set.hasGlowCap;
    slot.capMesh.material = set.hasGlowCap ? slot.capGlowMat : this.assets.sculptedMat;
    if (set.hasGlowCap) {
      setClampedRGB(
        slot.capGlowMat.color,
        theme.glowHdr[0],
        theme.glowHdr[1],
        theme.glowHdr[2],
        FLORA_MAX_HDR,
      );
    }
    slot.hasTendrils = set.tendrilGeo !== null;
    slot.tendrilPivot.visible = slot.hasTendrils;
    if (set.tendrilGeo) {
      slot.tendrilPivot.position.set(set.tendrilPos[0], set.tendrilPos[1], set.tendrilPos[2]);
      slot.tendrilMesh.geometry = set.tendrilGeo;
      setClampedRGB(
        slot.tendrilMat.color,
        theme.glowHdr[0] * 0.94,
        theme.glowHdr[1] * 0.94,
        theme.glowHdr[2] * 0.94,
        FLORA_MAX_HDR,
      );
    }
    slot.hasMotes = set.hasMotes;
    for (let m = 0; m < slot.motes.length; m++) {
      slot.motes[m].visible = set.hasMotes;
    }
    if (set.hasMotes) {
      setClampedRGB(
        slot.moteMat.color,
        theme.glowHdr[0],
        theme.glowHdr[1],
        theme.glowHdr[2],
        FLORA_MAX_HDR,
      );
    }
  }

  private configureBlossomSlot(slot: BlossomSlot, kind: FloraKind, theme: FloraTheme): void {
    const set = this.assets.blossoms[kind] ?? this.assets.blossoms.reeds;
    slot.tuftMesh.geometry = set.tuftGeo;
    slot.stemMesh.geometry = set.stemGeo;
    slot.hasBloom = set.petalGeo !== null && set.stamenGeo !== null;
    slot.crownPivot.visible = slot.hasBloom;
    if (slot.hasBloom) {
      slot.crownPivot.position.set(set.crownPos[0], set.crownPos[1], set.crownPos[2]);
      slot.petalMesh.geometry = set.petalGeo!;
      slot.stamenMesh.geometry = set.stamenGeo!;
      setClampedRGB(
        slot.stamenMat.color,
        theme.glowHdr[0],
        theme.glowHdr[1],
        theme.glowHdr[2],
        FLORA_MAX_HDR,
      );
    }
  }

  // ==========================================================================
  // Per-Category Zero-Allocation Animation Updates
  // ==========================================================================

  private updateLanternSlots(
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
    const windLen = Math.hypot(wx, wz) || 1;
    const wnx = wx / windLen;
    const wnz = wz / windLen;
    const leanMag = clamp(windSpeed * 0.032 + windIntensity * 0.14, 0, 0.32);

    for (let i = 0; i < this.maxPerCategory; i++) {
      const s = this.lanternSlots[i];
      if (!s.active) continue;
      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const isLantern = s.kindIdx === 0;
      const theme = FLORA_THEMES[FLORA_KEYS[s.kindIdx]];
      const ph = s.phase;

      // Multi-harmonic hearth flame flicker
      const flick =
        0.92 +
        0.10 * Math.sin(time * 8.4 + ph) +
        0.06 * Math.sin(time * 15.2 + ph * 1.7);
      const flickCore = 0.90 + 0.14 * Math.sin(time * 11.6 + ph * 2.1);

      const cosY = Math.cos(s.yaw);
      const sinY = Math.sin(s.yaw);
      const localWx = wnx * cosY - wnz * sinY;
      const localWz = wnx * sinY + wnz * cosY;
      const wf = theme.windFactor;
      const flutter = Math.sin(time * 6.8 + ph) * 0.08 * wf;

      s.flamePivot.rotation.set(
        localWz * leanMag * wf + flutter,
        time * (isLantern ? 0.65 : 1.35) + ph,
        -localWx * leanMag * wf + Math.cos(time * 5.9 + ph) * 0.07 * wf,
      );
      const baseScale = isLantern ? 0.82 : 1.0;
      s.flameOuterMesh.scale.set(
        baseScale * (0.94 + 0.08 * (1.0 / flick)),
        baseScale * flick * 1.08,
        baseScale * (0.94 + 0.08 * (1.0 / flick)),
      );
      s.flameCoreMesh.scale.set(
        baseScale * 0.62,
        baseScale * 0.68 * flickCore,
        baseScale * 0.62,
      );

      const glowMul = 0.88 + 0.12 * clamp(flick, 0.7, 1.15);
      setClampedRGB(
        s.flameOuterMat.color,
        theme.glowHdr[0] * glowMul,
        theme.glowHdr[1] * glowMul,
        theme.glowHdr[2] * glowMul,
        FLORA_MAX_HDR,
      );

      if (isLantern) {
        s.glassMat.uniforms.uTime.value = time + ph;
      }

      // Rising sculpted ember sparks
      const sparkBaseY = isLantern ? 0.64 : 0.72;
      const sparkSpan = isLantern ? 0.36 : 0.68;
      for (let m = 0; m < s.sparks.length; m++) {
        const sp = s.sparks[m];
        const life = (time * (0.58 + m * 0.18) + ph * 0.25 + m * 0.5) % 1;
        const rad = (isLantern ? 0.09 : 0.075) + life * 0.09;
        const ang = time * 2.1 + ph + m * Math.PI;
        sp.position.set(
          Math.sin(ang) * rad + localWx * life * 0.14 * wf,
          sparkBaseY + life * sparkSpan,
          Math.cos(ang) * rad + localWz * life * 0.14 * wf,
        );
        const sc = Math.sin(life * Math.PI) * (isLantern ? 0.72 : 1.05);
        sp.scale.setScalar(Math.max(0.01, sc));
        sp.rotation.y = time * 2.8 + m;
      }
    }
    return vis;
  }

  private updateCrystalSlots(time: number, px: number, py: number, pz: number): number {
    let vis = 0;
    for (let i = 0; i < this.maxPerCategory; i++) {
      const s = this.crystalSlots[i];
      if (!s.active) continue;
      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const ph = s.phase;
      s.mantleMat.uniforms.uTime.value = time + ph;

      // Subtle orbiting prism shimmer motes
      for (let m = 0; m < s.motes.length; m++) {
        const mote = s.motes[m];
        const life = (time * (0.28 + m * 0.07) + ph * 0.2 + m * 0.333) % 1;
        const ang = time * (0.9 + m * 0.25) + ph + m * 2.094;
        const rad = 0.16 + 0.11 * Math.sin(life * Math.PI);
        mote.position.set(
          Math.sin(ang) * rad,
          0.26 + life * 0.72,
          Math.cos(ang) * rad,
        );
        const sc = 0.45 + 0.75 * Math.sin(life * Math.PI);
        mote.scale.setScalar(sc);
        mote.rotation.set(time * 1.4 + m, time * 2.2 + ph, 0);
      }
    }
    return vis;
  }

  private updateSporecapSlots(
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
    const windLen = Math.hypot(wx, wz) || 1;
    const wnx = wx / windLen;
    const wnz = wz / windLen;
    const leanMag = clamp(windSpeed * 0.028 + windIntensity * 0.12, 0.02, 0.36);

    for (let i = 0; i < this.maxPerCategory; i++) {
      const s = this.sporecapSlots[i];
      if (!s.active) continue;
      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const theme = FLORA_THEMES[FLORA_KEYS[s.kindIdx]];
      const ph = s.phase;
      const wf = theme.windFactor;
      const wave = Math.sin(time * (1.85 + windSpeed * 0.14) + s.cx * 0.42 + s.cz * 0.37);
      const gust = Math.sin(time * 3.1 + ph) * 0.35;

      const cosY = Math.cos(s.yaw);
      const sinY = Math.sin(s.yaw);
      const localWx = wnx * cosY - wnz * sinY;
      const localWz = wnx * sinY + wnz * cosY;

      const bend = (leanMag * (0.65 + 0.45 * wave) + gust * 0.04) * wf;
      s.swayPivot.rotation.set(localWz * bend, 0, -localWx * bend);

      // Gentle bioluminescent cap breathing pulse
      if (s.hasGlowCap) {
        const pulse = 0.88 + 0.12 * Math.sin(time * 2.4 + ph);
        setClampedRGB(
          s.capGlowMat.color,
          theme.glowHdr[0] * pulse,
          theme.glowHdr[1] * pulse,
          theme.glowHdr[2] * pulse,
          FLORA_MAX_HDR,
        );
      }

      // Phase-lagged pendulum sway for hanging glowing spore tendrils
      if (s.hasTendrils) {
        const lagWave = Math.sin(time * 2.15 + ph - 0.85);
        s.tendrilPivot.rotation.set(
          localWz * bend * 0.65 + lagWave * 0.08,
          0,
          -localWx * bend * 0.65 + Math.cos(time * 1.9 + ph) * 0.07,
        );
      }

      // Helical drifting bioluminescent spore motes
      if (s.hasMotes) {
        for (let m = 0; m < s.motes.length; m++) {
          const mote = s.motes[m];
          const life = (time * (0.24 + m * 0.08) + ph * 0.18 + m * 0.5) % 1;
          const ang = time * 1.15 + ph + m * Math.PI;
          const rad = 0.14 + life * 0.14;
          mote.position.set(
            Math.sin(ang) * rad,
            0.34 + life * 0.56,
            Math.cos(ang) * rad,
          );
          mote.scale.setScalar(0.45 + 0.72 * Math.sin(life * Math.PI));
          mote.rotation.y = time * 1.8 + m;
        }
      }
    }
    return vis;
  }

  private updateBlossomSlots(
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
    const windLen = Math.hypot(wx, wz) || 1;
    const wnx = wx / windLen;
    const wnz = wz / windLen;
    const baseLean = clamp(windSpeed * 0.038 + windIntensity * 0.18, 0.03, 0.44);
    const waveFreq = 1.95 + Math.min(2.6, windSpeed * 0.18);

    for (let i = 0; i < this.maxPerCategory; i++) {
      const s = this.blossomSlots[i];
      if (!s.active) continue;
      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const theme = FLORA_THEMES[FLORA_KEYS[s.kindIdx]];
      const ph = s.phase;
      const wf = theme.windFactor;

      // Coherent world-space travelling wind wave across fields of reeds & blossoms
      const worldWave = Math.sin(time * waveFreq - (s.cx * wnx + s.cz * wnz) * 0.46 + ph * 0.25);
      const crossFlutter = Math.sin(time * (waveFreq * 1.42) + ph) * 0.055;

      const cosY = Math.cos(s.yaw);
      const sinY = Math.sin(s.yaw);
      const localWx = wnx * cosY - wnz * sinY;
      const localWz = wnx * sinY + wnz * cosY;

      const bend = (baseLean * (0.62 + 0.38 * worldWave) + 0.055 * worldWave) * wf;
      const rotX = localWz * bend + crossFlutter * wf * localWx;
      const rotZ = -localWx * bend + crossFlutter * wf * localWz;
      s.swayPivot.rotation.set(rotX, 0, rotZ);

      if (s.hasBloom) {
        // Secondary flexible bloom-crown lag & stamen glow breath
        const lagWave = Math.sin(time * waveFreq - (s.cx * wnx + s.cz * wnz) * 0.46 - 0.65);
        const crownFlex = lagWave * 0.095 * wf;
        s.crownPivot.rotation.set(localWz * crownFlex, 0, -localWx * crownFlex);

        const pulse = 0.90 + 0.10 * Math.sin(time * 2.6 + ph);
        setClampedRGB(
          s.stamenMat.color,
          theme.glowHdr[0] * pulse,
          theme.glowHdr[1] * pulse,
          theme.glowHdr[2] * pulse,
          FLORA_MAX_HDR,
        );
      }
    }
    return vis;
  }

  // ==========================================================================
  // Shared Asset Construction & Pooled Slot Factory
  // ==========================================================================

  private buildSharedAssets(): SharedFloraAssets {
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

    const moteGeo = tg(buildMoteOctaGeo(0.024));
    const lanternBodyGeo = tg(buildLanternBodyGeo());
    const lanternGlassGeo = tg(buildLanternGlassGeo());
    const torchBodyGeo = tg(buildTorchBodyGeo());
    const flameOuterGeo = tg(
      buildFlamePetalGeo(0.28, 0.082, 0.018, 0.014, [0.76, 0.30, 0.08], [0.96, 0.62, 0.18], [1.0, 0.92, 0.56]),
    );
    const flameCoreGeo = tg(
      buildFlamePetalGeo(0.20, 0.056, -0.012, 0.010, [0.92, 0.72, 0.28], [1.0, 0.92, 0.62], [1.0, 1.0, 0.92]),
    );

    const crystals: Record<string, {
      crustGeo: THREE.BufferGeometry;
      spiresGeo: THREE.BufferGeometry;
      mantleGeo: THREE.BufferGeometry;
    }> = {};
    const crystalKinds: readonly FloraKind[] = [
      'crystal_cyan',
      'crystal_violet',
      'crystal_amber',
      'prism_crystal',
      'lumenite_block',
    ];
    for (let i = 0; i < crystalKinds.length; i++) {
      const k = crystalKinds[i];
      const built = buildCrystalClusterGeos(FLORA_THEMES[k]);
      tg(built.crustGeo);
      tg(built.spiresGeo);
      tg(built.mantleGeo);
      crystals[k] = built;
    }

    const sporecaps: Record<string, SporecapGeoSet> = {
      glowshroom: buildGlowshroomGeos(),
      sporelamp: buildSporelampGeos(),
      mushroom_red: buildWoodlandMushroomGeos(FLORA_THEMES.mushroom_red),
      mushroom_brown: buildWoodlandMushroomGeos(FLORA_THEMES.mushroom_brown),
      lumen_frond: buildLumenFrondGeos(),
    };
    for (const k of Object.keys(sporecaps)) {
      const s = sporecaps[k];
      tg(s.stemGeo);
      tg(s.capGeo);
      if (s.tendrilGeo) tg(s.tendrilGeo);
    }

    const blossoms: Record<string, BlossomGeoSet> = {
      reeds: buildReedsGeos(),
      flower_red: buildFlowerGeos(FLORA_THEMES.flower_red),
      flower_yellow: buildFlowerGeos(FLORA_THEMES.flower_yellow),
      flower_blue: buildFlowerGeos(FLORA_THEMES.flower_blue),
      flower_white: buildFlowerGeos(FLORA_THEMES.flower_white),
      fern: buildFernGeos(),
    };
    for (const k of Object.keys(blossoms)) {
      const b = blossoms[k];
      tg(b.tuftGeo);
      tg(b.stemGeo);
      if (b.petalGeo) tg(b.petalGeo);
      if (b.stamenGeo) tg(b.stamenGeo);
    }

    return {
      geos,
      mats,
      sculptedMat,
      moteGeo,
      lanternBodyGeo,
      lanternGlassGeo,
      torchBodyGeo,
      flameOuterGeo,
      flameCoreGeo,
      crystals,
      sporecaps,
      blossoms,
    };
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.assets.mats.push(m);
    return m;
  }

  private createLanternSlot(index: number): LanternSlot {
    const a = this.assets;
    const th = FLORA_THEMES.lantern;
    const root = new THREE.Group();
    root.name = `flora_lantern_${index}`;
    root.visible = false;
    this.root.add(root);

    const bodyMesh = new THREE.Mesh(a.lanternBodyGeo, a.sculptedMat);
    bodyMesh.name = 'lantern_body';
    root.add(bodyMesh);

    const glassMat = this.trackMat(createFloraGlowShaderMat([1.62, 1.12, 0.36], 0.56, 1.65, 3.2));
    const glassMesh = new THREE.Mesh(a.lanternGlassGeo, glassMat);
    glassMesh.name = 'lantern_glass';
    root.add(glassMesh);

    const flamePivot = new THREE.Group();
    flamePivot.name = 'lantern_flame_pivot';
    flamePivot.position.set(0, 0.27, 0);
    root.add(flamePivot);

    const flameOuterMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(flameOuterMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], FLORA_MAX_HDR);
    const flameOuterMesh = new THREE.Mesh(a.flameOuterGeo, flameOuterMat);
    flameOuterMesh.name = 'lantern_flame_outer';
    flamePivot.add(flameOuterMesh);

    const flameCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(flameCoreMat.color, 1.76, 1.48, 0.72, FLORA_MAX_HDR);
    const flameCoreMesh = new THREE.Mesh(a.flameCoreGeo, flameCoreMat);
    flameCoreMesh.name = 'lantern_flame_core';
    flameCoreMesh.position.y = 0.018;
    flamePivot.add(flameCoreMesh);

    const sparkMat = this.trackMat(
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
    setClampedRGB(sparkMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], FLORA_MAX_HDR);

    const sparks: THREE.Mesh[] = [];
    for (let m = 0; m < 2; m++) {
      const sp = new THREE.Mesh(a.moteGeo, sparkMat);
      sp.name = `lantern_spark_${m}`;
      root.add(sp);
      sparks.push(sp);
    }

    return {
      active: false,
      kindIdx: 0,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0,
      cz: 0.5,
      yaw: 0,
      phase: 0,
      scale: 1,
      record: {
        key: 'lantern:0,0,0',
        kind: 'lantern',
        category: 'lantern',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0,
        cz: 0.5,
        surfaceMount: false,
      },
      root,
      bodyMesh,
      glassMesh,
      glassMat,
      flamePivot,
      flameOuterMesh,
      flameOuterMat,
      flameCoreMesh,
      flameCoreMat,
      sparks,
      sparkMat,
    };
  }

  private createCrystalSlot(index: number): CrystalSlot {
    const a = this.assets;
    const set = a.crystals.crystal_cyan;
    const th = FLORA_THEMES.crystal_cyan;
    const root = new THREE.Group();
    root.name = `flora_crystal_${index}`;
    root.visible = false;
    this.root.add(root);

    const crustMesh = new THREE.Mesh(set.crustGeo, a.sculptedMat);
    crustMesh.name = 'crystal_crust';
    root.add(crustMesh);

    const spiresMesh = new THREE.Mesh(set.spiresGeo, a.sculptedMat);
    spiresMesh.name = 'crystal_spires';
    root.add(spiresMesh);

    const mantleMat = this.trackMat(createFloraGlowShaderMat(th.glowHdr, 0.44, 1.9, 2.2));
    const mantleMesh = new THREE.Mesh(set.mantleGeo, mantleMat);
    mantleMesh.name = 'crystal_mantle';
    root.add(mantleMesh);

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
    setClampedRGB(moteMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], FLORA_MAX_HDR);

    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < 3; m++) {
      const mt = new THREE.Mesh(a.moteGeo, moteMat);
      mt.name = `crystal_mote_${m}`;
      root.add(mt);
      motes.push(mt);
    }

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.crystal_cyan,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 1,
      cz: 0.5,
      yaw: 0,
      phase: 0,
      scale: 1,
      record: {
        key: 'crystal_cyan:0,0,0',
        kind: 'crystal_cyan',
        category: 'crystal',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 1,
        cz: 0.5,
        surfaceMount: true,
      },
      root,
      crustMesh,
      spiresMesh,
      mantleMesh,
      mantleMat,
      motes,
      moteMat,
    };
  }

  private createSporecapSlot(index: number): SporecapSlot {
    const a = this.assets;
    const set = a.sporecaps.glowshroom;
    const th = FLORA_THEMES.glowshroom;
    const root = new THREE.Group();
    root.name = `flora_sporecap_${index}`;
    root.visible = false;
    this.root.add(root);

    const swayPivot = new THREE.Group();
    swayPivot.name = 'sporecap_sway_pivot';
    root.add(swayPivot);

    const stemMesh = new THREE.Mesh(set.stemGeo, a.sculptedMat);
    stemMesh.name = 'sporecap_stem';
    swayPivot.add(stemMesh);

    const capGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(capGlowMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], FLORA_MAX_HDR);
    const capMesh = new THREE.Mesh(set.capGeo, capGlowMat);
    capMesh.name = 'sporecap_cap';
    swayPivot.add(capMesh);

    const tendrilPivot = new THREE.Group();
    tendrilPivot.name = 'sporecap_tendril_pivot';
    tendrilPivot.position.set(set.tendrilPos[0], set.tendrilPos[1], set.tendrilPos[2]);
    swayPivot.add(tendrilPivot);

    const tendrilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(tendrilMat.color, th.glowHdr[0] * 0.94, th.glowHdr[1] * 0.94, th.glowHdr[2] * 0.94, FLORA_MAX_HDR);
    const tendrilMesh = new THREE.Mesh(set.tendrilGeo!, tendrilMat);
    tendrilMesh.name = 'sporecap_tendrils';
    tendrilPivot.add(tendrilMesh);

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
    setClampedRGB(moteMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], FLORA_MAX_HDR);

    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < 2; m++) {
      const mt = new THREE.Mesh(a.moteGeo, moteMat);
      mt.name = `sporecap_mote_${m}`;
      root.add(mt);
      motes.push(mt);
    }

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.glowshroom,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0,
      cz: 0.5,
      yaw: 0,
      phase: 0,
      scale: 1,
      record: {
        key: 'glowshroom:0,0,0',
        kind: 'glowshroom',
        category: 'sporecap',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0,
        cz: 0.5,
        surfaceMount: false,
      },
      root,
      swayPivot,
      stemMesh,
      capMesh,
      capGlowMat,
      tendrilPivot,
      tendrilMesh,
      tendrilMat,
      motes,
      moteMat,
      hasGlowCap: true,
      hasTendrils: true,
      hasMotes: true,
    };
  }

  private createBlossomSlot(index: number): BlossomSlot {
    const a = this.assets;
    const set = a.blossoms.flower_red;
    const th = FLORA_THEMES.flower_red;
    const root = new THREE.Group();
    root.name = `flora_blossom_${index}`;
    root.visible = false;
    this.root.add(root);

    const tuftMesh = new THREE.Mesh(set.tuftGeo, a.sculptedMat);
    tuftMesh.name = 'blossom_tuft';
    root.add(tuftMesh);

    const swayPivot = new THREE.Group();
    swayPivot.name = 'blossom_sway_pivot';
    swayPivot.position.set(0, 0.03, 0);
    root.add(swayPivot);

    const stemMesh = new THREE.Mesh(set.stemGeo, a.sculptedMat);
    stemMesh.name = 'blossom_stem';
    swayPivot.add(stemMesh);

    const crownPivot = new THREE.Group();
    crownPivot.name = 'blossom_crown_pivot';
    crownPivot.position.set(set.crownPos[0], set.crownPos[1], set.crownPos[2]);
    swayPivot.add(crownPivot);

    const petalMesh = new THREE.Mesh(set.petalGeo!, a.sculptedMat);
    petalMesh.name = 'blossom_petals';
    crownPivot.add(petalMesh);

    const stamenMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(stamenMat.color, th.glowHdr[0], th.glowHdr[1], th.glowHdr[2], FLORA_MAX_HDR);
    const stamenMesh = new THREE.Mesh(set.stamenGeo!, stamenMat);
    stamenMesh.name = 'blossom_stamen';
    crownPivot.add(stamenMesh);

    return {
      active: false,
      kindIdx: KIND_TO_INDEX.flower_red,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0,
      cz: 0.5,
      yaw: 0,
      phase: 0,
      scale: 1,
      record: {
        key: 'flower_red:0,0,0',
        kind: 'flower_red',
        category: 'blossom',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0,
        cz: 0.5,
        surfaceMount: false,
      },
      root,
      tuftMesh,
      swayPivot,
      stemMesh,
      crownPivot,
      petalMesh,
      stamenMesh,
      stamenMat,
      hasBloom: true,
    };
  }
}
