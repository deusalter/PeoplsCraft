// Sculpted 3D Ambient World Ecology & Diegetic Hearth Plumes (`AmbientWorldView`):
// Renders four pooled, zero-allocation ambient atmospheric ecologies across PeoplsCraft realms:
//   1. Twilight Fireflies & Meadow Pollen (`twilight_meadow`):
//      - Sculpted dark-chitin firefly body + asynchronously pulsing chartreuse-amber HDR lantern
//        abdomen + glowing halo cuff + 2 articulated tapered micro-wings fluttering at 22-28 Hz,
//        drifting along meandering 3D Lissajous meadow loops.
//      - Sculpted faceted golden-ivory pollen cores crowned by 4 curved dandelion-tuft fins
//        carried along live wind currents.
//   2. Subterranean Bioluminescent Spore-Bells & Crystal Dust Glints (`cavern_spores`):
//      - Organic scalloped translucent mushroom bell domes with custom Fresnel bioluminescent
//        GLSL rim glow, pulsing inner gill nucleus, and 3 curved swaying trailing spore tendrils.
//      - Multi-faceted 6-sided bipyramidal crystal prism motes (sapphire, amethyst, viridian)
//        rotating cleanly around dual axes as they rise through cavern air.
//   3. Hollow Volcanic Cinders & Skyrift Void-Embers (`realm_embers`):
//      - Switches cleanly between Hollow (jagged dark-core crimson-amber volcanic magma shards
//        & scorched obsidian ash flakes riding buoyant updrafts) and Skyrift (fractured obsidian
//        reality splinters with solar-gold/indigo HDR edges & starlight astral diamond motes).
//   4. Sky-Citadel Aurora Ribbons & Hearth Rising Smoke Plumes (`sky_hearth`):
//      - 3 grand curved 32x10 (363-vertex) subdivided sky-aurora curtain ribbons driven by custom
//        GLSL vertical ray & emerald-cyan-violet gradient shaders floating overhead.
//      - Throttled scanner detecting nearby lit hearths (`great_fire`, `hearth_brazier`,
//        `furnace_lit`, `emberforge` with exposed air at `y + 1`), emitting 5 curling sculpted
//        lobed billowing charcoal-ash smoke wisps & 2 spiraling hearth ember sparks per hearth.
//
// Craft & performance invariants:
//   - 100% lofted, curved, faceted & vertex-shaded geometry (zero primitive cube meshes).
//   - NormalBlending strictly on every material; strictly clamped HDR <= 1.8 (`AMBIENT_WORLD_MAX_HDR`).
//   - Explicit sRGB-to-linear vertex color decoding (`Math.pow(c, 2.2)`) keeping colors rich & <= 1.0.
//   - Every mesh has >= 12 vertices with valid finite positions & normals.
//   - Zero per-frame heap allocations inside `update()` / `updateFrame()`.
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
// 1. Public API Contract Types, Constants & Hearth Classification
// ============================================================================

export type AmbientEcologyFamily =
  | 'twilight_meadow'
  | 'cavern_spores'
  | 'realm_embers'
  | 'sky_hearth';

export type HearthBlockKind = 'great_fire' | 'hearth_brazier' | 'furnace_lit' | 'emberforge';

export const AMBIENT_WORLD_MAX_HDR = 1.8;

export const AMBIENT_ECOLOGY_FAMILIES: readonly AmbientEcologyFamily[] = [
  'twilight_meadow',
  'cavern_spores',
  'realm_embers',
  'sky_hearth',
] as const;

export const HEARTH_BLOCK_IDS: Readonly<Record<HearthBlockKind, number>> = {
  great_fire: B.great_fire,
  hearth_brazier: B.hearth_brazier,
  furnace_lit: B.furnace_lit,
  emberforge: B.emberforge,
};

export interface AmbientWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface AmbientWindState {
  readonly wx: number;
  readonly wz: number;
  readonly windSpeed: number;
  readonly intensity: number;
}

export interface DetectedHearth {
  key: string; // `${kind}:${x},${y},${z}`
  kind: HearthBlockKind;
  x: number;
  y: number;
  z: number;
  cx: number;  // x + 0.5
  cy: number;  // exact emission Y above fire/brazier/furnace
  cz: number;  // z + 0.5
}

export interface AmbientEcologyWeights {
  twilightFireflies: number; // 0..1
  meadowPollen: number;      // 0..1
  cavernSpores: number;      // 0..1
  hollowCinders: number;     // 0..1
  riftSplinters: number;     // 0..1
  skyAurora: number;         // 0..1
}

export interface AmbientWorldUpdateInput {
  dt: number;
  time: number;
  px: number;
  py: number;
  pz: number;
  dim: number;
  clock: number;
  isNight?: boolean;
  biomeId?: number;
  wind?: AmbientWindState | null;
  world?: AmbientWorldReader | null;
  forceWeights?: Partial<AmbientEcologyWeights> | null;
}

export interface AmbientWorldViewOptions {
  fireflyCount?: number;     // default 14
  pollenCount?: number;      // default 16
  sporeBellCount?: number;   // default 12
  crystalMoteCount?: number; // default 14
  realmShardCount?: number;  // default 16
  realmFlakeCount?: number;  // default 12
  auroraCount?: number;      // default 3
  maxHearths?: number;       // default 10
  scanRadius?: number;       // default 20
  scanYRadius?: number;      // default 8
  scanInterval?: number;     // default 0.45
}

const TAU = Math.PI * 2;
const HEARTH_KINDS: readonly HearthBlockKind[] = [
  'great_fire',
  'hearth_brazier',
  'furnace_lit',
  'emberforge',
] as const;

const HEARTH_KIND_COUNT = HEARTH_KINDS.length;
const HEARTH_EMIT_Y_OFF = new Float32Array([
  0.84, // great_fire (above active flame tongues)
  0.90, // hearth_brazier (above 13/16 sculpted brazier rim)
  1.04, // furnace_lit (above top flue vent)
  1.06, // emberforge (above top forge chimney)
]);

const BLOCK_ID_TO_HEARTH_IDX = new Int8Array(256);
BLOCK_ID_TO_HEARTH_IDX.fill(-1);
const BLOCK_ID_TO_HEARTH_KIND: (HearthBlockKind | null)[] = new Array<HearthBlockKind | null>(256).fill(null);

for (let i = 0; i < HEARTH_KIND_COUNT; i++) {
  const kind = HEARTH_KINDS[i];
  const bid = HEARTH_BLOCK_IDS[kind];
  if (bid >= 0 && bid < 256) {
    BLOCK_ID_TO_HEARTH_IDX[bid] = i;
    BLOCK_ID_TO_HEARTH_KIND[bid] = kind;
  }
}

export function isHearthBlock(blockId: number): boolean {
  return blockId > 0 && blockId < 256 && (blockId | 0) === blockId && BLOCK_ID_TO_HEARTH_IDX[blockId] >= 0;
}

export function hearthKindFromBlockId(blockId: number): HearthBlockKind | null {
  if (blockId <= 0 || blockId >= 256 || (blockId | 0) !== blockId) return null;
  return BLOCK_ID_TO_HEARTH_KIND[blockId];
}

function hearthKindIndex(kind: HearthBlockKind): number {
  switch (kind) {
    case 'great_fire':
      return 0;
    case 'hearth_brazier':
      return 1;
    case 'furnace_lit':
      return 2;
    case 'emberforge':
      return 3;
  }
}

export function scanNearbyHearths(
  world: AmbientWorldReader,
  px: number,
  py: number,
  pz: number,
  maxHearths = 10,
  scanR = 20,
  scanY = 8,
): DetectedHearth[] {
  const cap = Math.floor(maxHearths);
  const r = Math.floor(scanR);
  const ry = Math.floor(scanY);
  if (cap <= 0 || r < 0 || ry < 0) return [];

  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const z0 = Math.floor(pz);
  const found: { item: DetectedHearth; distSq: number }[] = [];

  for (let dy = -ry; dy <= ry; dy++) {
    const by = y0 + dy;
    for (let dz = -r; dz <= r; dz++) {
      const bz = z0 + dz;
      for (let dx = -r; dx <= r; dx++) {
        const bx = x0 + dx;
        const id = world.getBlock(bx, by, bz);
        if (id <= 0 || id >= 256) continue;
        const kIdx = BLOCK_ID_TO_HEARTH_IDX[id];
        if (kIdx < 0) continue;
        if (world.getBlock(bx, by + 1, bz) !== 0) continue;

        const kind = HEARTH_KINDS[kIdx];
        const cx = bx + 0.5;
        const cy = by + HEARTH_EMIT_Y_OFF[kIdx];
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
            x: bx,
            y: by,
            z: bz,
            cx,
            cy,
            cz,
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
  const out = new Array<DetectedHearth>(n);
  for (let i = 0; i < n; i++) out[i] = found[i].item;
  return out;
}

export function computeEcologyWeights(
  dim: number,
  py: number,
  clock: number,
  isNightFlag: boolean,
  out: AmbientEcologyWeights,
): AmbientEcologyWeights {
  if (dim === 0) {
    const surfaceFactor = smoothstep(42, 54, py);
    const caveFactor = 1.0 - smoothstep(40, 52, py);
    const skyFactor = smoothstep(88, 108, py);

    const wrappedClock = ((clock % 1) + 1) % 1;
    let twilightFactor = 0.15;
    if (isNightFlag) {
      twilightFactor = 1.0;
    } else {
      const dawnBand = 1.0 - smoothstep(0.05, 0.14, wrappedClock);
      const duskBand =
        smoothstep(0.38, 0.46, wrappedClock) * (1.0 - smoothstep(0.57, 0.64, wrappedClock));
      const lateBand = smoothstep(0.84, 0.92, wrappedClock);
      const band = Math.max(dawnBand, duskBand, lateBand);
      twilightFactor = lerp(0.15, 1.0, band);
    }

    out.twilightFireflies = clamp(surfaceFactor * (1.0 - skyFactor) * twilightFactor, 0, 1);
    out.meadowPollen = clamp(
      surfaceFactor * (1.0 - skyFactor) * (isNightFlag ? 0.35 : 1.0),
      0,
      1,
    );
    out.cavernSpores = clamp(caveFactor, 0, 1);
    out.hollowCinders = 0;
    out.riftSplinters = 0;
    out.skyAurora = clamp(skyFactor, 0, 1);
    return out;
  }

  if (dim === 1) {
    out.twilightFireflies = 0;
    out.meadowPollen = 0;
    out.cavernSpores = 0;
    out.hollowCinders = 1.0;
    out.riftSplinters = 0;
    out.skyAurora = 0;
    return out;
  }

  if (dim === 2) {
    out.twilightFireflies = 0;
    out.meadowPollen = 0;
    out.cavernSpores = 0;
    out.hollowCinders = 0;
    out.riftSplinters = 1.0;
    out.skyAurora = 0.90;
    return out;
  }

  out.twilightFireflies = 0;
  out.meadowPollen = 0;
  out.cavernSpores = 0;
  out.hollowCinders = 0;
  out.riftSplinters = 0;
  out.skyAurora = 0;
  return out;
}

// ============================================================================
// 2. Sculpted Procedural Geometry & sRGB->Linear Vertex Color Helpers
// ============================================================================

const SCRATCH_M4 = new THREE.Matrix4();
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();

/**
 * Decodes sRGB vertex colors to linear light space via `Math.pow(c, 2.2)` and clamps every
 * component to `[0, 1.0]` so dark chitin, basalt ash, smoke wisps, and crystal mineral roots
 * retain deep tonal richness under ACES Filmic while keeping `vertexColor * mat.color <= 1.80`.
 */
function decodeSrgbVertexColors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!cAttr) return geo;
  const arr = cAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    const raw = arr[i];
    const s = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0;
    arr[i] = clamp(Math.pow(s, 2.2), 0, 1);
  }
  cAttr.needsUpdate = true;
  return geo;
}

function ensureNonIndexedValid(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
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
    parts[i] = ensureNonIndexedValid(parts[i]);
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

interface FlutedRing {
  y: number;
  rx: number;
  rz: number;
  xOff?: number;
  zOff?: number;
  fluteAmp?: number;
  twist?: number;
}

/**
 * Lofts an organic scalloped/fluted multi-ring mesh (mushroom bells, lobed billowing smoke puffs)
 * with outward winding, clean per-face normals, baked directional/rim/AO shading, and sRGB decode.
 */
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
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const vNorm = nRings > 1 ? r / (nRings - 1) : 0;
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const fAmp = ring.fluteAmp ?? 0;
    const twist = ring.twist ?? 0;

    for (let s = 0; s < sides; s++) {
      const uNorm = s / sides;
      const a = uNorm * TAU + twist;
      const flute = fAmp !== 0 ? 1 + fAmp * Math.cos(uNorm * TAU * fluteLobes) : 1;
      const x = xOff + Math.sin(a) * ring.rx * flute;
      const z = zOff + Math.cos(a) * ring.rz * flute;
      positions.push(x, ring.y, z);
      uvs.push(uNorm, vNorm);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(rowA + s, rowA + sNext, rowB + s);
      indices.push(rowA + sNext, rowB + sNext, rowB + s);
    }
  }

  if (capBottom && nRings > 0) {
    const first = rings[0];
    const cIdx = positions.length / 3;
    positions.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
    uvs.push(0.5, 0);
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(cIdx, sNext, s);
    }
  }

  if (capTop && nRings > 0) {
    const last = rings[nRings - 1];
    const lastRow = (nRings - 1) * sides;
    const cIdx = positions.length / 3;
    positions.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
    uvs.push(0.5, 1);
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(cIdx, lastRow + s, lastRow + sNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();

  bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.14,
    rimStrength: opts.rimStrength ?? 0.36,
  });

  if (opts.decodeSrgb !== false) {
    decodeSrgbVertexColors(geo);
  }
  return geo;
}

// ============================================================================
// 3. Family-Specific Sculpted Geometry Builders
// ============================================================================

/** Sculpted dark-chitin firefly head + pronotum + arched thorax with curled antennae nubs. */
function buildFireflyBodyGeo(): THREE.BufferGeometry {
  const thoraxRings: LoftRing[] = [
    { y: -0.055, rx: 0.028, rz: 0.024, zOff: -0.01 },
    { y: -0.015, rx: 0.044, rz: 0.036, frontCrest: 0.012, backCrest: 0.008 },
    { y: 0.032, rx: 0.048, rz: 0.040, frontCrest: 0.015, backCrest: 0.008, sideFlare: 0.14 },
    { y: 0.072, rx: 0.038, rz: 0.034, zOff: 0.006, frontCrest: 0.010 },
    { y: 0.105, rx: 0.028, rz: 0.026, zOff: 0.012 },
    { y: 0.130, rx: 0.014, rz: 0.014, zOff: 0.016 },
  ];
  const body = buildLoftedArmorGeo(thoraxRings, 6, [0.22, 0.20, 0.24], [0.46, 0.56, 0.42], {
    aoStrength: 0.34,
    metallicSpec: 0.28,
  });
  // Orient insect torso horizontally along +Z (head forward)
  transformGeo(body, 0, 0.01, 0.04, Math.PI * 0.44, 0, 0);

  // Subtle curved antennae swept forward-outward from head
  const antL = buildCurvedHornGeo(0.068, 0.009, -0.026, 0.012, 0.026, 4, 4, [0.20, 0.18, 0.22], [0.48, 0.54, 0.38]);
  transformGeo(antL, -0.014, 0.042, 0.145, Math.PI * 0.32, 0.18, 0.26);

  const antR = buildCurvedHornGeo(0.068, 0.009, 0.026, 0.012, 0.026, 4, 4, [0.20, 0.18, 0.22], [0.48, 0.54, 0.38]);
  transformGeo(antR, 0.014, 0.042, 0.145, Math.PI * 0.32, -0.18, -0.26);

  return decodeSrgbVertexColors(mergeSculptedGeos([body, antL, antR]));
}

/** Sculpted glowing teardrop lantern abdomen for twilight fireflies. */
function buildFireflyLanternGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.095, rx: 0.008, rz: 0.008 },
    { y: -0.065, rx: 0.036, rz: 0.034 },
    { y: -0.020, rx: 0.056, rz: 0.052, frontCrest: 0.008 },
    { y: 0.030, rx: 0.054, rz: 0.050 },
    { y: 0.072, rx: 0.038, rz: 0.036 },
    { y: 0.100, rx: 0.018, rz: 0.018 },
  ];
  const geo = buildLoftedArmorGeo(rings, 8, [0.84, 0.90, 0.72], [1.0, 1.0, 0.94], {
    aoStrength: 0.16,
    metallicSpec: 0.12,
  });
  transformGeo(geo, 0, -0.012, -0.088, Math.PI * 0.58, 0, 0);
  return decodeSrgbVertexColors(geo);
}

/** Subtle glowing halo cuff encircling the firefly lantern abdomen. */
function buildFireflyHaloCuffGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.062, rx: 0.052, rz: 0.052 },
    { y: -0.018, rx: 0.086, rz: 0.086 },
    { y: 0.024, rx: 0.092, rz: 0.092 },
    { y: 0.064, rx: 0.060, rz: 0.060 },
  ];
  const geo = buildLoftedArmorGeo(rings, 8, [0.74, 0.88, 0.56], [1.0, 1.0, 0.86], {
    capTop: false,
    capBottom: false,
    aoStrength: 0.12,
    metallicSpec: 0.08,
  });
  transformGeo(geo, 0, -0.012, -0.090, Math.PI * 0.58, 0, 0);
  return decodeSrgbVertexColors(geo);
}

/** Sculpted tapered curved micro-wing airfoil pivoted at shoulder origin (108 non-indexed verts). */
function buildTaperedWingGeo(side: -1 | 1): THREE.BufferGeometry {
  const segU = 6; // spanwise from shoulder to tip
  const segV = 3; // chordwise from leading edge to trailing edge
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    const span = 0.012 + u * 0.165;
    // Tapered organic teardrop insect wing chord envelope
    const chordEnv = Math.sin(Math.pow(u, 0.68) * Math.PI) * 0.068 + 0.008 * (1 - u);
    const sweepBack = -u * 0.058 - u * u * 0.026;
    const archY = Math.sin(u * Math.PI * 0.85) * 0.018;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = leading edge, 1 = trailing edge
      const camber = Math.sin(v * Math.PI) * 0.010 * (1 - u * 0.45);
      const x = side * span;
      const y = archY + camber - v * 0.006;
      const z = sweepBack + (0.32 - v) * chordEnv;
      positions.push(x, y, z);

      // Dark chitin wing root transitioning to pearlescent chartreuse-ivory membrane
      const rootBlend = smoothstep(0.0, 0.42, u);
      const leadVein = (1 - v) * 0.16;
      const r = clamp(lerp(0.26, 0.86, rootBlend) + leadVein, 0, 1);
      const g = clamp(lerp(0.28, 0.96, rootBlend) + leadVein, 0, 1);
      const b = clamp(lerp(0.22, 0.72, rootBlend) + leadVein * 0.6, 0, 1);
      colors.push(r, g, b);
    }
  }

  const rowStride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * rowStride + iv;
      const b = (iu + 1) * rowStride + iv;
      const c = (iu + 1) * rowStride + (iv + 1);
      const d = iu * rowStride + (iv + 1);
      if (side > 0) {
        indices.push(a, b, c, a, c, d);
      } else {
        indices.push(a, c, b, a, d, c);
      }
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  indexed.setIndex(indices);
  const geo = ensureNonIndexedValid(indexed);
  geo.computeVertexNormals();
  return decodeSrgbVertexColors(geo);
}

/** Sculpted golden-ivory faceted pollen core crowned by 4 delicate curved dandelion-tuft fins. */
function buildMeadowPollenGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const coreRings: LoftRing[] = [
    { y: -0.048, rx: 0.008, rz: 0.008 },
    { y: -0.022, rx: 0.034, rz: 0.034, sideFlare: 0.12 },
    { y: 0.006, rx: 0.040, rz: 0.040, frontCrest: 0.006, backCrest: 0.006 },
    { y: 0.032, rx: 0.024, rz: 0.024 },
    { y: 0.056, rx: 0.010, rz: 0.010 },
  ];
  parts.push(
    buildLoftedArmorGeo(coreRings, 6, [0.76, 0.64, 0.34], [0.98, 0.94, 0.72], {
      aoStrength: 0.22,
      metallicSpec: 0.20,
    }),
  );

  // 4 radiating curved dandelion-tuft plume fins
  const finRings: LoftRing[] = [
    { y: 0.0, rx: 0.007, rz: 0.005 },
    { y: 0.032, rx: 0.016, rz: 0.007, zOff: 0.014 },
    { y: 0.068, rx: 0.022, rz: 0.006, zOff: 0.038 },
    { y: 0.098, rx: 0.013, rz: 0.004, zOff: 0.068 },
    { y: 0.118, rx: 0.004, rz: 0.003, zOff: 0.088 },
  ];
  for (let i = 0; i < 4; i++) {
    const fin = buildLoftedArmorGeo(finRings, 4, [0.84, 0.80, 0.58], [1.0, 0.98, 0.86], {
      aoStrength: 0.12,
      metallicSpec: 0.10,
    });
    const yaw = (i / 4) * TAU + Math.PI * 0.25;
    transformGeo(fin, 0, 0.042, 0, 0.24, yaw, 0);
    parts.push(fin);
  }

  return decodeSrgbVertexColors(mergeSculptedGeos(parts));
}

/** Organic scalloped translucent bioluminescent mushroom bell dome with UV for Fresnel shader. */
function buildSporeBellDomeGeo(): THREE.BufferGeometry {
  const rings: FlutedRing[] = [
    { y: -0.050, rx: 0.168, rz: 0.168, fluteAmp: 0.14 },
    { y: -0.016, rx: 0.182, rz: 0.182, fluteAmp: 0.11, twist: 0.05 },
    { y: 0.032, rx: 0.166, rz: 0.166, fluteAmp: 0.08, twist: 0.10 },
    { y: 0.082, rx: 0.132, rz: 0.132, fluteAmp: 0.05, twist: 0.14 },
    { y: 0.124, rx: 0.086, rz: 0.086, fluteAmp: 0.03 },
    { y: 0.152, rx: 0.042, rz: 0.042 },
    { y: 0.166, rx: 0.008, rz: 0.008 },
  ];
  return buildFlutedLoftGeo(rings, 10, 5, [0.34, 0.84, 0.78], [0.82, 1.0, 0.94], {
    capTop: true,
    capBottom: false,
    aoStrength: 0.18,
    metallicSpec: 0.18,
    decodeSrgb: true,
  });
}

/** Luminous inner gill nucleus cradled inside the bioluminescent spore bell. */
function buildSporeNucleusGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.048, rx: 0.016, rz: 0.016 },
    { y: -0.018, rx: 0.052, rz: 0.052 },
    { y: 0.022, rx: 0.068, rz: 0.068, sideFlare: 0.12 },
    { y: 0.060, rx: 0.052, rz: 0.052 },
    { y: 0.088, rx: 0.018, rz: 0.018 },
  ];
  return decodeSrgbVertexColors(
    buildLoftedArmorGeo(rings, 8, [0.70, 0.94, 0.88], [1.0, 1.0, 0.98], {
      aoStrength: 0.14,
      metallicSpec: 0.10,
    }),
  );
}

/** Curved trailing bioluminescent spore tendril hanging downward from the bell rim. */
function buildSporeTendrilGeo(): THREE.BufferGeometry {
  const geo = buildCurvedHornGeo(
    0.26,
    0.016,
    0.036,
    -0.02,
    0.048,
    5,
    5,
    [0.24, 0.76, 0.68],
    [0.72, 0.98, 0.90],
  );
  // Flip downward so origin attaches beneath the bell rim and tip trails below
  transformGeo(geo, 0, 0, 0, Math.PI, 0, 0);
  return decodeSrgbVertexColors(geo);
}

/** Multi-faceted 6-sided bipyramidal crystal prism mote with dark mineral root contrast. */
function buildCrystalPrismGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.105, rx: 0.006, rz: 0.006 },
    { y: -0.048, rx: 0.046, rz: 0.042, frontCrest: 0.008, backCrest: 0.008 },
    { y: 0.010, rx: 0.054, rz: 0.050, sideFlare: 0.14 },
    { y: 0.062, rx: 0.034, rz: 0.032 },
    { y: 0.118, rx: 0.005, rz: 0.005 },
  ];
  const geo = buildLoftedArmorGeo(rings, 6, [0.58, 0.68, 0.78], [0.98, 1.0, 1.0], {
    aoStrength: 0.42,
    metallicSpec: 0.36,
  });
  return decodeSrgbVertexColors(geo);
}

/** Jagged dark-core volcanic magma cinder shard (Hollow realm). */
function buildHollowCinderGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.195, rx: 0.014, rz: 0.012, xOff: -0.018 },
    { y: -0.092, rx: 0.092, rz: 0.056, frontCrest: 0.036, backCrest: 0.024, xOff: 0.012 },
    { y: 0.008, rx: 0.114, rz: 0.068, sideFlare: 0.28, frontCrest: 0.030 },
    { y: 0.098, rx: 0.074, rz: 0.048, xOff: -0.016, backCrest: 0.026 },
    { y: 0.172, rx: 0.040, rz: 0.026, xOff: 0.018 },
    { y: 0.232, rx: 0.009, rz: 0.009, xOff: 0.009 },
  ];
  return decodeSrgbVertexColors(
    buildLoftedArmorGeo(rings, 6, [0.42, 0.16, 0.08], [1.0, 0.80, 0.34], {
      aoStrength: 0.32,
      metallicSpec: 0.26,
    }),
  );
}

/** Slightly recessed dark scorched basalt/obsidian core for Realm shards. */
function buildRealmDarkCoreGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.145, rx: 0.012, rz: 0.012 },
    { y: -0.060, rx: 0.066, rz: 0.046, frontCrest: 0.018 },
    { y: 0.024, rx: 0.076, rz: 0.052, sideFlare: 0.18 },
    { y: 0.104, rx: 0.046, rz: 0.030 },
    { y: 0.165, rx: 0.009, rz: 0.009 },
  ];
  return decodeSrgbVertexColors(
    buildLoftedArmorGeo(rings, 6, [0.12, 0.10, 0.14], [0.28, 0.22, 0.32], {
      aoStrength: 0.42,
      metallicSpec: 0.20,
    }),
  );
}

/** Fractured dark-obsidian Skyrift reality splinter with gilded/violet edge facets. */
function buildRiftSplinterGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.265, rx: 0.010, rz: 0.010 },
    { y: -0.136, rx: 0.074, rz: 0.038, sideFlare: 0.32, frontCrest: 0.028 },
    { y: -0.016, rx: 0.108, rz: 0.050, sideFlare: 0.38, backCrest: 0.030 },
    { y: 0.110, rx: 0.080, rz: 0.038, xOff: 0.016, frontCrest: 0.024 },
    { y: 0.210, rx: 0.038, rz: 0.020, xOff: -0.010 },
    { y: 0.295, rx: 0.008, rz: 0.008 },
  ];
  return decodeSrgbVertexColors(
    buildLoftedArmorGeo(rings, 6, [0.32, 0.24, 0.48], [1.0, 0.94, 0.72], {
      aoStrength: 0.32,
      metallicSpec: 0.40,
    }),
  );
}

/** Beveled scorched obsidian ash flake with subtle glowing ember rim (Hollow). */
function buildHollowAshFlakeGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.030, rx: 0.028, rz: 0.022 },
    { y: -0.012, rx: 0.102, rz: 0.072, sideFlare: 0.24, frontCrest: 0.022 },
    { y: 0.006, rx: 0.116, rz: 0.078, sideFlare: 0.20, backCrest: 0.020 },
    { y: 0.022, rx: 0.078, rz: 0.052 },
    { y: 0.034, rx: 0.022, rz: 0.016 },
  ];
  return decodeSrgbVertexColors(
    buildLoftedArmorGeo(rings, 6, [0.22, 0.16, 0.16], [0.92, 0.44, 0.18], {
      aoStrength: 0.34,
      metallicSpec: 0.16,
    }),
  );
}

/** Gilded starlight astral diamond mote (Skyrift). */
function buildRiftStarMoteGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.155, rx: 0.008, rz: 0.008 },
    { y: -0.056, rx: 0.080, rz: 0.044, sideFlare: 0.36 },
    { y: 0.000, rx: 0.118, rz: 0.054, sideFlare: 0.42, frontCrest: 0.024, backCrest: 0.024 },
    { y: 0.056, rx: 0.080, rz: 0.044, sideFlare: 0.36 },
    { y: 0.155, rx: 0.008, rz: 0.008 },
  ];
  return decodeSrgbVertexColors(
    buildLoftedArmorGeo(rings, 6, [0.74, 0.68, 0.64], [1.0, 0.98, 0.88], {
      aoStrength: 0.18,
      metallicSpec: 0.38,
    }),
  );
}

/**
 * Grand curved subdivided Sky-Citadel aurora ribbon curtain (`32 x 10` = `363` indexed vertices).
 * Spans a sweeping arched celestial curtain with smooth normals and `(u, v)` curtain coordinates.
 */
function buildAuroraRibbonGeo(segsU = 32, segsV = 10): THREE.BufferGeometry {
  const vertCount = (segsU + 1) * (segsV + 1); // 33 * 11 = 363
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const halfLen = 28.0;
  const curtainHeight = 14.5;
  let ptr = 0;
  let uvPtr = 0;

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV; // 0 = bottom fringe, 1 = upper veil
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const t = u * 2 - 1; // -1..1
      const x = t * halfLen;
      // Graceful celestial S-arc curving overhead
      const archY = (1 - t * t) * 2.6 + v * curtainHeight;
      const curveZ =
        Math.sin(t * Math.PI * 1.15) * 6.2 +
        Math.cos(t * Math.PI * 0.65) * 2.4 +
        v * Math.sin(t * Math.PI * 1.4) * 1.8;

      positions[ptr++] = x;
      positions[ptr++] = archY;
      positions[ptr++] = curveZ;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu + 1;
      const d = (iv + 1) * stride + iu;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Smooth volumetric-billow smoke puff loft (8 rings x 12 sides, soft normals & UVs for Fresnel smoke shader). */
function buildSmokeWispGeo(variant: number): THREE.BufferGeometry {
  const lobeCount = variant % 2 === 0 ? 5 : 4;
  const twistStep = variant % 2 === 0 ? 0.26 : -0.24;
  const rings: FlutedRing[] = [
    { y: -0.28, rx: 0.05, rz: 0.05, fluteAmp: 0.04 },
    { y: -0.20, rx: 0.24, rz: 0.22, fluteAmp: 0.10, twist: twistStep * 0.4 },
    { y: -0.09, rx: 0.36, rz: 0.34, xOff: 0.03, fluteAmp: 0.13, twist: twistStep * 0.9 },
    { y: 0.02, rx: 0.40, rz: 0.38, zOff: -0.02, fluteAmp: 0.14, twist: twistStep * 1.4 },
    { y: 0.13, rx: 0.35, rz: 0.33, xOff: -0.02, fluteAmp: 0.12, twist: twistStep * 1.9 },
    { y: 0.22, rx: 0.24, rz: 0.23, zOff: 0.02, fluteAmp: 0.09, twist: twistStep * 2.3 },
    { y: 0.29, rx: 0.12, rz: 0.12, fluteAmp: 0.05, twist: twistStep * 2.6 },
    { y: 0.34, rx: 0.03, rz: 0.03, fluteAmp: 0.02 },
  ];
  return buildFlutedLoftGeo(rings, 12, lobeCount, [0.22, 0.21, 0.23], [0.58, 0.56, 0.55], {
    capTop: true,
    capBottom: true,
    aoStrength: 0.24,
    metallicSpec: 0.0,
    rimStrength: 0.14,
    decodeSrgb: true,
  });
}

/** Faceted rising hearth ember spark (4 rings x 6 sides, >= 12 verts). */
function buildHearthSparkGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.076, rx: 0.007, rz: 0.007 },
    { y: -0.018, rx: 0.038, rz: 0.034, sideFlare: 0.18 },
    { y: 0.036, rx: 0.028, rz: 0.026 },
    { y: 0.092, rx: 0.006, rz: 0.006 },
  ];
  return decodeSrgbVertexColors(
    buildLoftedArmorGeo(rings, 6, [0.90, 0.62, 0.26], [1.0, 0.96, 0.72], {
      aoStrength: 0.12,
      metallicSpec: 0.12,
    }),
  );
}

// ============================================================================
// 4. Custom NormalBlending Shaders (Strictly Clamped HDR <= 1.8)
// ============================================================================

const AURORA_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;
  varying float vWave;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec3 p = position;
    float heightMask = smoothstep(0.0, 0.72, uv.y);
    float w1 = sin(uv.x * 9.5 + uTime * 0.62 + uPhase);
    float w2 = cos(uv.x * 16.0 - uTime * 0.44 + uPhase * 1.7);
    float ripple = (w1 * 1.55 + w2 * 0.78) * (0.45 + 0.55 * heightMask);
    p.z += ripple;
    p.y += sin(uv.x * 6.0 + uTime * 0.35 + uPhase) * 0.65 * heightMask;
    vWave = 0.5 + 0.5 * sin(uv.x * 13.0 + uTime * 0.85 + uPhase + w1 * 0.6);
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const AURORA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uOpacity;
  uniform float uColorShift;
  varying vec2 vUv;
  varying float vWave;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    float u = vUv.x;
    float v = vUv.y;

    // Silky top, bottom, lateral, and grazing-angle fold fades
    float edgeFade = smoothstep(0.0, 0.16, u) * smoothstep(1.0, 0.84, u);
    float botFade = smoothstep(0.0, 0.26, v);
    float topFade = 1.0 - smoothstep(0.54, 1.0, v);
    float grazingFade = smoothstep(0.0, 0.25, abs(dot(normalize(vNormalView), normalize(vViewDir))));
    float envelope = edgeFade * botFade * topFade * grazingFade;

    // Fine shimmering vertical auroral curtain shafts
    float rayA = 0.5 + 0.5 * sin(u * 42.0 + uTime * 0.92 + uPhase + sin(u * 13.0 - uTime * 0.4) * 1.6);
    float rayB = 0.5 + 0.5 * sin(u * 78.0 - uTime * 0.68 + uPhase * 2.1);
    float rayC = 0.5 + 0.5 * cos(u * 116.0 + uTime * 0.52 - uPhase * 1.3);
    float shafts = pow(clamp(rayA * 0.54 + rayB * 0.30 + rayC * 0.16, 0.0, 1.0), 1.65);
    float brightFringe = exp(-pow((v - 0.22) * 5.0, 2.0)) * 0.46;

    // Rich emerald-jade -> celestial-cyan -> royal-violet vertical curtain gradient
    vec3 darkBase = vec3(0.04, 0.08, 0.18);
    vec3 emerald = vec3(0.16, 1.48, 0.92);
    vec3 cyan = vec3(0.26, 1.28, 1.68);
    vec3 violet = vec3(1.12, 0.38, 1.68);

    float shift = clamp(v + uColorShift * 0.16, 0.0, 1.0);
    vec3 lowMid = mix(emerald, cyan, smoothstep(0.14, 0.52, shift));
    vec3 auroraCol = mix(lowMid, violet, smoothstep(0.42, 0.86, shift));

    float lum = (0.30 + 0.74 * shafts + brightFringe) * (0.82 + 0.24 * vWave);
    vec3 col = mix(darkBase, auroraCol, clamp(lum, 0.0, 1.0));
    col = min(col, vec3(1.8));

    float alpha = envelope * (0.24 + 0.68 * shafts + brightFringe * 0.42) * uOpacity;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
  }
`;

const SPORE_BELL_VERT = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SPORE_BELL_FRAG = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  uniform float uPulse;
  uniform float uOpacity;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.75);
    float gillRib = 0.5 + 0.5 * cos(vUv.x * 31.4159265);
    float skirtGlow = (1.0 - smoothstep(0.0, 0.42, vUv.y)) * (0.45 + 0.55 * gillRib);

    float rimMix = clamp(fresnel * 0.85 + skirtGlow * 0.48, 0.0, 1.0);
    vec3 col = mix(uCoreColor, uRimColor, rimMix) * (0.82 + 0.28 * uPulse);
    col = min(col, vec3(1.8));

    float alpha = clamp((0.36 + 0.56 * fresnel + 0.24 * skirtGlow) * uOpacity, 0.0, 0.90);
    gl_FragColor = vec4(col, alpha);
  }
`;

const SMOKE_WISP_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec2 vUv;
  varying float vLocalY;

  void main() {
    vUv = uv;
    vec3 p = position;
    // Gentle volumetric billowing curl deformation
    float billow = sin(p.y * 6.5 + uTime * 1.45 + uSeed) * 0.042;
    float curl = cos(p.x * 7.0 - p.z * 6.0 + uTime * 1.15 + uSeed * 1.7) * 0.036;
    p.x += billow + curl * 0.6;
    p.z += curl - billow * 0.5;
    vLocalY = clamp((p.y + 0.30) / 0.64, 0.0, 1.0);
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SMOKE_WISP_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uLife;
  uniform float uOpacity;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec2 vUv;
  varying float vLocalY;

  void main() {
    // Soft volumetric Fresnel core fade so silhouettes dissolve cleanly into wispy smoke
    float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float softCore = pow(clamp(ndv, 0.0, 1.0), 1.65);

    // Organic curling smoke density waves
    float w1 = 0.5 + 0.5 * sin(vUv.x * 18.84955 + vUv.y * 7.5 - uTime * 1.35 + uSeed);
    float w2 = 0.5 + 0.5 * cos(vUv.x * 12.56637 - vUv.y * 11.0 + uTime * 0.95 + uSeed * 1.9);
    float wispPattern = 0.58 + 0.42 * (w1 * 0.62 + w2 * 0.38);

    // Warm hearth ember-lit underside transitioning into cool curling ash-smoke aloft
    vec3 ashDark = vec3(0.11, 0.11, 0.13);
    vec3 ashLight = vec3(0.32, 0.33, 0.37);
    vec3 emberBounce = vec3(0.76, 0.34, 0.11);

    float emberMask = (1.0 - smoothstep(0.0, 0.46, uLife)) * (1.0 - smoothstep(0.15, 0.85, vLocalY));
    vec3 baseCol = mix(ashDark, ashLight, clamp(vLocalY * 0.72 + wispPattern * 0.28, 0.0, 1.0));
    vec3 col = mix(baseCol, emberBounce, clamp(emberMask * 0.58, 0.0, 0.65));
    col = min(col, vec3(1.8));

    float alpha = softCore * wispPattern * uOpacity;
    if (alpha < 0.012) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.54));
  }
`;

function createSmokeWispShaderMat(seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SMOKE_WISP_VERT,
    fragmentShader: SMOKE_WISP_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uLife: { value: 0 },
      uOpacity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
  });
}

function createAuroraShaderMat(phase: number, colorShift: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: AURORA_VERT,
    fragmentShader: AURORA_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uOpacity: { value: 0 },
      uColorShift: { value: colorShift },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createSporeBellShaderMat(coreRgb: RGB, rimRgb: RGB): THREE.ShaderMaterial {
  const coreColor = new THREE.Color();
  const rimColor = new THREE.Color();
  setClampedRGB(coreColor, coreRgb[0], coreRgb[1], coreRgb[2], AMBIENT_WORLD_MAX_HDR);
  setClampedRGB(rimColor, rimRgb[0], rimRgb[1], rimRgb[2], AMBIENT_WORLD_MAX_HDR);
  return new THREE.ShaderMaterial({
    vertexShader: SPORE_BELL_VERT,
    fragmentShader: SPORE_BELL_FRAG,
    uniforms: {
      uCoreColor: { value: coreColor },
      uRimColor: { value: rimColor },
      uPulse: { value: 0.5 },
      uOpacity: { value: 0.85 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 5. Pooled Slot Structures
// ============================================================================

interface FireflySlot {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  lanternMesh: THREE.Mesh;
  lanternMat: THREE.MeshBasicMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  wingLPivot: THREE.Group;
  wingRPivot: THREE.Group;
  bx: number;
  by: number;
  bz: number;
  loopRx: number;
  loopRz: number;
  loopRy: number;
  freqX: number;
  freqZ: number;
  freqY: number;
  phase: number;
  pulseFreq: number;
  pulsePhase: number;
  wingFreq: number; // 22..28 Hz
  scale: number;
  warmTint: number; // 0..1 blend chartreuse -> warm amber
}

interface PollenSlot {
  root: THREE.Group;
  mesh: THREE.Mesh;
  bx: number;
  by: number;
  bz: number;
  driftSpeed: number;
  swirlAmp: number;
  swirlFreq: number;
  phase: number;
  spinY: number;
  spinX: number;
  scale: number;
}

interface SporeBellSlot {
  root: THREE.Group;
  bellMesh: THREE.Mesh;
  bellMat: THREE.ShaderMaterial;
  nucleusMesh: THREE.Mesh;
  nucleusMat: THREE.MeshBasicMaterial;
  tendrilPivots: THREE.Group[];
  bx: number;
  by: number;
  bz: number;
  riseSpeed: number;
  swayAmp: number;
  pulseFreq: number;
  phase: number;
  scale: number;
  isEmerald: boolean;
}

interface CrystalMoteSlot {
  root: THREE.Group;
  mesh: THREE.Mesh;
  bx: number;
  by: number;
  bz: number;
  riseSpeed: number;
  swayAmp: number;
  spinY: number;
  spinX: number;
  phase: number;
  scale: number;
}

interface RealmShardSlot {
  root: THREE.Group;
  coreMesh: THREE.Mesh;
  rimMesh: THREE.Mesh;
  rimMat: THREE.MeshBasicMaterial;
  mode: number; // -1 unset, 1 hollow, 2 rift
  bx: number;
  by: number;
  bz: number;
  riseSpeed: number;
  orbitRadius: number;
  orbitSpeed: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  phase: number;
  scale: number;
  variant: number;
}

interface RealmFlakeSlot {
  root: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  mode: number; // -1 unset, 1 hollow, 2 rift
  bx: number;
  by: number;
  bz: number;
  riseSpeed: number;
  swayAmp: number;
  spinX: number;
  spinY: number;
  phase: number;
  scale: number;
}

interface AuroraRibbonSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  altOffset: number;
  latOffsetX: number;
  latOffsetZ: number;
  yaw: number;
  tiltX: number;
  phase: number;
}

const SMOKE_WISPS_PER_HEARTH = 7;
const EMBER_SPARKS_PER_HEARTH = 4;

interface HearthPlumeSlot {
  active: boolean;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  cx: number;
  cy: number;
  cz: number;
  phase: number;
  record: DetectedHearth;
  root: THREE.Group;
  wisps: THREE.Mesh[];
  wispMats: THREE.ShaderMaterial[];
  sparks: THREE.Mesh[];
  sparkMats: THREE.MeshBasicMaterial[];
}

// ============================================================================
// 6. Helper Math (Zero-Alloc Wrapping)
// ============================================================================

function wrapOffset(val: number, span: number): number {
  const half = span * 0.5;
  let m = (val + half) % span;
  if (m < 0) m += span;
  return m - half;
}

function defaultIsNight(clock: number): boolean {
  const t = ((clock % 1) + 1) % 1;
  return t > 0.52 && t < 0.98;
}

// ============================================================================
// 7. AmbientWorldView Class
// ============================================================================

export class AmbientWorldView {
  readonly root: THREE.Group;
  private readonly _weights: AmbientEcologyWeights = {
    twilightFireflies: 0,
    meadowPollen: 0,
    cavernSpores: 0,
    hollowCinders: 0,
    riftSplinters: 0,
    skyAurora: 0,
  };

  get weights(): Readonly<AmbientEcologyWeights> {
    return this._weights;
  }

  private readonly maxHearths: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly fireflies: FireflySlot[] = [];
  private readonly pollens: PollenSlot[] = [];
  private readonly sporeBells: SporeBellSlot[] = [];
  private readonly crystalMotes: CrystalMoteSlot[] = [];
  private readonly realmShards: RealmShardSlot[] = [];
  private readonly realmFlakes: RealmFlakeSlot[] = [];
  private readonly auroras: AuroraRibbonSlot[] = [];
  private readonly hearths: HearthPlumeSlot[] = [];

  // Shared swappable geometries for Realm Cinder/Splinter & Flake pools
  private readonly hollowCinderGeo: THREE.BufferGeometry;
  private readonly riftSplinterGeo: THREE.BufferGeometry;
  private readonly hollowAshFlakeGeo: THREE.BufferGeometry;
  private readonly riftStarMoteGeo: THREE.BufferGeometry;

  // Shared materials whose opacity modulates cleanly by family weight
  private readonly pollenMat: THREE.MeshBasicMaterial;

  // Pre-allocated typed hearth scan buffers (zero per-frame heap allocations)
  private readonly scanX: Int32Array;
  private readonly scanY: Int32Array;
  private readonly scanZ: Int32Array;
  private readonly scanKind: Uint8Array;
  private readonly scanDistSq: Float32Array;
  private readonly activeHearthsList: DetectedHearth[] = [];

  // Reusable input struct for zero-alloc `updateFrame`
  private readonly _frameInput: AmbientWorldUpdateInput = {
    dt: 0,
    time: 0,
    px: 0,
    py: 0,
    pz: 0,
    dim: 0,
    clock: 0,
    isNight: false,
    biomeId: 0,
    wind: null,
    world: null,
    forceWeights: null,
  };

  private readonly _scratchColor = new THREE.Color();

  private _activeHearthCount = 0;
  private _visibleCount = 0;
  private lastDim = -1;
  private hasScanned = false;
  private scanAccum = 0;
  private lastScanTime = -Infinity;
  private lastScanX = 0;
  private lastScanY = 0;
  private lastScanZ = 0;
  private disposed = false;

  constructor(scene?: THREE.Scene, opts: AmbientWorldViewOptions = {}) {
    const fireflyCount = Math.max(0, Math.floor(opts.fireflyCount ?? 14));
    const pollenCount = Math.max(0, Math.floor(opts.pollenCount ?? 16));
    const sporeBellCount = Math.max(0, Math.floor(opts.sporeBellCount ?? 12));
    const crystalMoteCount = Math.max(0, Math.floor(opts.crystalMoteCount ?? 14));
    const realmShardCount = Math.max(0, Math.floor(opts.realmShardCount ?? 22));
    const realmFlakeCount = Math.max(0, Math.floor(opts.realmFlakeCount ?? 18));
    const auroraCount = Math.max(0, Math.floor(opts.auroraCount ?? 3));
    this.maxHearths = Math.max(0, Math.floor(opts.maxHearths ?? 10));
    this.scanRadius = Math.max(0, Math.floor(opts.scanRadius ?? 20));
    this.scanYRadius = Math.max(0, Math.floor(opts.scanYRadius ?? 8));
    this.scanInterval = Math.max(0.05, opts.scanInterval ?? 0.45);

    this.root = new THREE.Group();
    this.root.name = 'ambient_world_root';
    if (scene) scene.add(this.root);

    // Pre-allocated typed hearth scanner top-K buffers
    const cap = Math.max(1, this.maxHearths);
    this.scanX = new Int32Array(cap);
    this.scanY = new Int32Array(cap);
    this.scanZ = new Int32Array(cap);
    this.scanKind = new Uint8Array(cap);
    this.scanDistSq = new Float32Array(cap);

    // ---- Shared Sculpted Geometries ----
    const fireflyBodyGeo = this.trackGeo(buildFireflyBodyGeo());
    const fireflyLanternGeo = this.trackGeo(buildFireflyLanternGeo());
    const fireflyHaloGeo = this.trackGeo(buildFireflyHaloCuffGeo());
    const fireflyWingLGeo = this.trackGeo(buildTaperedWingGeo(-1));
    const fireflyWingRGeo = this.trackGeo(buildTaperedWingGeo(1));
    const meadowPollenGeo = this.trackGeo(buildMeadowPollenGeo());

    const sporeBellGeo = this.trackGeo(buildSporeBellDomeGeo());
    const sporeNucleusGeo = this.trackGeo(buildSporeNucleusGeo());
    const sporeTendrilGeo = this.trackGeo(buildSporeTendrilGeo());
    const crystalPrismGeo = this.trackGeo(buildCrystalPrismGeo());

    const realmDarkCoreGeo = this.trackGeo(buildRealmDarkCoreGeo());
    this.hollowCinderGeo = this.trackGeo(buildHollowCinderGeo());
    this.riftSplinterGeo = this.trackGeo(buildRiftSplinterGeo());
    this.hollowAshFlakeGeo = this.trackGeo(buildHollowAshFlakeGeo());
    this.riftStarMoteGeo = this.trackGeo(buildRiftStarMoteGeo());

    const auroraGeo = this.trackGeo(buildAuroraRibbonGeo(32, 10));
    const smokeWispGeoA = this.trackGeo(buildSmokeWispGeo(0));
    const smokeWispGeoB = this.trackGeo(buildSmokeWispGeo(1));
    const hearthSparkGeo = this.trackGeo(buildHearthSparkGeo());

    // ---- Shared Materials (NormalBlending strictly, HDR <= 1.80) ----
    const chitinMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    const wingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(wingMat.color, 1.18, 1.32, 0.92, AMBIENT_WORLD_MAX_HDR);

    this.pollenMat = this.trackMat(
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
    setClampedRGB(this.pollenMat.color, 1.42, 1.30, 0.82, AMBIENT_WORLD_MAX_HDR);

    const tendrilMatCyan = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(tendrilMatCyan.color, 0.44, 1.56, 1.68, AMBIENT_WORLD_MAX_HDR);

    const tendrilMatEmerald = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(tendrilMatEmerald.color, 0.36, 1.66, 1.18, AMBIENT_WORLD_MAX_HDR);

    const crystalMats: THREE.MeshBasicMaterial[] = [
      this.createCrystalMat(0.42, 1.54, 1.76), // sapphire-cyan
      this.createCrystalMat(1.36, 0.56, 1.74), // amethyst-violet
      this.createCrystalMat(0.38, 1.72, 1.32), // aqua-viridian
    ];

    const realmDarkCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    // ---- Family 1A: Twilight Fireflies ----
    for (let i = 0; i < fireflyCount; i++) {
      const root = new THREE.Group();
      root.name = `ambient_firefly_${i}`;
      root.visible = false;
      this.root.add(root);

      const bodyMesh = new THREE.Mesh(fireflyBodyGeo, chitinMat);
      bodyMesh.name = 'firefly_body';
      root.add(bodyMesh);

      const lanternMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          vertexColors: true,
          blending: THREE.NormalBlending,
          toneMapped: false,
        }),
      );
      setClampedRGB(lanternMat.color, 1.46, 1.72, 0.34, AMBIENT_WORLD_MAX_HDR);

      const lanternMesh = new THREE.Mesh(fireflyLanternGeo, lanternMat);
      lanternMesh.name = 'firefly_lantern';
      root.add(lanternMesh);

      const haloMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          vertexColors: true,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
          toneMapped: false,
        }),
      );
      setClampedRGB(haloMat.color, 1.34, 1.62, 0.32, AMBIENT_WORLD_MAX_HDR);

      const haloMesh = new THREE.Mesh(fireflyHaloGeo, haloMat);
      haloMesh.name = 'firefly_halo';
      root.add(haloMesh);

      const wingLPivot = new THREE.Group();
      wingLPivot.name = 'firefly_wing_l_pivot';
      wingLPivot.position.set(-0.032, 0.036, 0.014);
      root.add(wingLPivot);
      const wingLMesh = new THREE.Mesh(fireflyWingLGeo, wingMat);
      wingLMesh.name = 'firefly_wing_l';
      wingLPivot.add(wingLMesh);

      const wingRPivot = new THREE.Group();
      wingRPivot.name = 'firefly_wing_r_pivot';
      wingRPivot.position.set(0.032, 0.036, 0.014);
      root.add(wingRPivot);
      const wingRMesh = new THREE.Mesh(fireflyWingRGeo, wingMat);
      wingRMesh.name = 'firefly_wing_r';
      wingRPivot.add(wingRMesh);

      const h0 = hash01(i, 11, 3, 1301);
      const h1 = hash01(i, 29, 7, 1301);
      const h2 = hash01(i, 47, 13, 1301);
      const h3 = hash01(i, 71, 19, 1301);
      const h4 = hash01(i, 97, 23, 1301);

      this.fireflies.push({
        root,
        bodyMesh,
        lanternMesh,
        lanternMat,
        haloMesh,
        haloMat,
        wingLPivot,
        wingRPivot,
        bx: (h0 - 0.5) * 24,
        by: (h1 - 0.5) * 5.2,
        bz: (h2 - 0.5) * 24,
        loopRx: 1.45 + h3 * 1.95,
        loopRz: 1.35 + h4 * 1.85,
        loopRy: 0.42 + h0 * 0.58,
        freqX: 0.36 + h1 * 0.34,
        freqZ: 0.54 + h2 * 0.42,
        freqY: 0.72 + h3 * 0.46,
        phase: h4 * TAU,
        pulseFreq: 1.45 + h0 * 1.55,
        pulsePhase: h2 * TAU,
        wingFreq: 22.0 + h1 * 6.0, // 22..28 Hz
        scale: 0.88 + h3 * 0.34,
        warmTint: h4,
      });
    }

    // ---- Family 1B: Meadow Pollen Motes ----
    for (let i = 0; i < pollenCount; i++) {
      const root = new THREE.Group();
      root.name = `ambient_pollen_${i}`;
      root.visible = false;
      this.root.add(root);

      const mesh = new THREE.Mesh(meadowPollenGeo, this.pollenMat);
      mesh.name = 'pollen_tuft';
      root.add(mesh);

      const h0 = hash01(i, 17, 5, 1307);
      const h1 = hash01(i, 31, 11, 1307);
      const h2 = hash01(i, 53, 17, 1307);
      const h3 = hash01(i, 79, 29, 1307);

      this.pollens.push({
        root,
        mesh,
        bx: (h0 - 0.5) * 26,
        by: (h1 - 0.5) * 6.4,
        bz: (h2 - 0.5) * 26,
        driftSpeed: 0.65 + h3 * 0.75,
        swirlAmp: 0.55 + h0 * 0.85,
        swirlFreq: 0.48 + h1 * 0.52,
        phase: h2 * TAU,
        spinY: 0.75 + h3 * 1.15,
        spinX: 0.32 + h0 * 0.45,
        scale: 0.82 + h1 * 0.42,
      });
    }

    // ---- Family 2A: Subterranean Bioluminescent Spore-Bells ----
    for (let i = 0; i < sporeBellCount; i++) {
      const root = new THREE.Group();
      root.name = `ambient_spore_bell_${i}`;
      root.visible = false;
      this.root.add(root);

      const isEmerald = i % 3 === 1;
      const bellMat = this.trackMat(
        isEmerald
          ? createSporeBellShaderMat([0.04, 0.16, 0.14], [0.34, 1.70, 1.16])
          : createSporeBellShaderMat([0.04, 0.14, 0.22], [0.32, 1.56, 1.72]),
      );
      const bellMesh = new THREE.Mesh(sporeBellGeo, bellMat);
      bellMesh.name = 'spore_bell_dome';
      root.add(bellMesh);

      const nucleusMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          vertexColors: true,
          blending: THREE.NormalBlending,
          toneMapped: false,
        }),
      );
      if (isEmerald) {
        setClampedRGB(nucleusMat.color, 0.42, 1.68, 1.18, AMBIENT_WORLD_MAX_HDR);
      } else {
        setClampedRGB(nucleusMat.color, 0.38, 1.54, 1.70, AMBIENT_WORLD_MAX_HDR);
      }
      const nucleusMesh = new THREE.Mesh(sporeNucleusGeo, nucleusMat);
      nucleusMesh.name = 'spore_nucleus';
      root.add(nucleusMesh);

      const tendrilMat = isEmerald ? tendrilMatEmerald : tendrilMatCyan;
      const tendrilPivots: THREE.Group[] = [];
      for (let t = 0; t < 3; t++) {
        const ang = (t / 3) * TAU + 0.35;
        const pivot = new THREE.Group();
        pivot.name = `spore_tendril_pivot_${t}`;
        pivot.position.set(Math.sin(ang) * 0.082, -0.026, Math.cos(ang) * 0.082);
        pivot.rotation.y = ang;
        root.add(pivot);

        const tMesh = new THREE.Mesh(sporeTendrilGeo, tendrilMat);
        tMesh.name = `spore_tendril_${t}`;
        pivot.add(tMesh);
        tendrilPivots.push(pivot);
      }

      const h0 = hash01(i, 13, 2, 1319);
      const h1 = hash01(i, 37, 8, 1319);
      const h2 = hash01(i, 61, 14, 1319);
      const h3 = hash01(i, 83, 22, 1319);

      this.sporeBells.push({
        root,
        bellMesh,
        bellMat,
        nucleusMesh,
        nucleusMat,
        tendrilPivots,
        bx: (h0 - 0.5) * 22,
        by: (h1 - 0.5) * 7.6,
        bz: (h2 - 0.5) * 22,
        riseSpeed: 0.24 + h3 * 0.28,
        swayAmp: 0.52 + h0 * 0.62,
        pulseFreq: 1.25 + h1 * 0.85,
        phase: h2 * TAU,
        scale: 0.84 + h3 * 0.42,
        isEmerald,
      });
    }

    // ---- Family 2B: Crystal Prism Motes ----
    for (let i = 0; i < crystalMoteCount; i++) {
      const root = new THREE.Group();
      root.name = `ambient_crystal_mote_${i}`;
      root.visible = false;
      this.root.add(root);

      const mesh = new THREE.Mesh(crystalPrismGeo, crystalMats[i % crystalMats.length]);
      mesh.name = 'crystal_prism';
      root.add(mesh);

      const h0 = hash01(i, 19, 3, 1327);
      const h1 = hash01(i, 41, 9, 1327);
      const h2 = hash01(i, 67, 15, 1327);
      const h3 = hash01(i, 89, 27, 1327);

      this.crystalMotes.push({
        root,
        mesh,
        bx: (h0 - 0.5) * 22,
        by: (h1 - 0.5) * 7.4,
        bz: (h2 - 0.5) * 22,
        riseSpeed: 0.30 + h3 * 0.34,
        swayAmp: 0.38 + h0 * 0.48,
        spinY: 1.10 + h1 * 1.35,
        spinX: 0.62 + h2 * 0.85,
        phase: h3 * TAU,
        scale: 0.76 + h0 * 0.44,
      });
    }

    // ---- Family 3A: Realm Shards (Hollow Magma Cinders / Skyrift Reality Splinters) ----
    for (let i = 0; i < realmShardCount; i++) {
      const root = new THREE.Group();
      root.name = `ambient_realm_shard_${i}`;
      root.visible = false;
      this.root.add(root);

      const coreMesh = new THREE.Mesh(realmDarkCoreGeo, realmDarkCoreMat);
      coreMesh.name = 'realm_shard_core';
      coreMesh.scale.set(0.82, 0.82, 0.82);
      root.add(coreMesh);

      const rimMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          vertexColors: true,
          transparent: true,
          opacity: 0.90,
          blending: THREE.NormalBlending,
          toneMapped: false,
        }),
      );
      setClampedRGB(rimMat.color, 1.76, 0.64, 0.16, AMBIENT_WORLD_MAX_HDR);

      const rimMesh = new THREE.Mesh(this.hollowCinderGeo, rimMat);
      rimMesh.name = 'realm_shard_rim';
      root.add(rimMesh);

      const h0 = hash01(i, 23, 5, 1361);
      const h1 = hash01(i, 43, 13, 1361);
      const h2 = hash01(i, 73, 21, 1361);
      const h3 = hash01(i, 101, 31, 1361);

      this.realmShards.push({
        root,
        coreMesh,
        rimMesh,
        rimMat,
        mode: -1,
        bx: (h0 - 0.5) * 18,
        by: (h1 - 0.5) * 7.4,
        bz: (h2 - 0.5) * 18,
        riseSpeed: 1.45 + h3 * 1.55,
        orbitRadius: 0.72 + h0 * 0.95,
        orbitSpeed: 0.38 + h1 * 0.44,
        spinX: 0.95 + h2 * 1.40,
        spinY: 1.15 + h3 * 1.65,
        spinZ: 0.65 + h0 * 0.90,
        phase: h2 * TAU,
        scale: 0.84 + h1 * 0.48,
        variant: i % 2,
      });
    }

    // ---- Family 3B: Realm Flakes (Hollow Ash Flakes / Skyrift Astral Diamond Motes) ----
    for (let i = 0; i < realmFlakeCount; i++) {
      const root = new THREE.Group();
      root.name = `ambient_realm_flake_${i}`;
      root.visible = false;
      this.root.add(root);

      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          vertexColors: true,
          transparent: true,
          opacity: 0.86,
          blending: THREE.NormalBlending,
          toneMapped: false,
        }),
      );
      setClampedRGB(mat.color, 1.38, 0.72, 0.34, AMBIENT_WORLD_MAX_HDR);

      const mesh = new THREE.Mesh(this.hollowAshFlakeGeo, mat);
      mesh.name = 'realm_flake';
      root.add(mesh);

      const h0 = hash01(i, 29, 7, 1373);
      const h1 = hash01(i, 59, 17, 1373);
      const h2 = hash01(i, 83, 29, 1373);
      const h3 = hash01(i, 107, 37, 1373);

      this.realmFlakes.push({
        root,
        mesh,
        mat,
        mode: -1,
        bx: (h0 - 0.5) * 18,
        by: (h1 - 0.5) * 7.2,
        bz: (h2 - 0.5) * 18,
        riseSpeed: 0.92 + h3 * 0.95,
        swayAmp: 0.85 + h0 * 0.85,
        spinX: 0.80 + h1 * 1.25,
        spinY: 1.05 + h2 * 1.30,
        phase: h3 * TAU,
        scale: 0.82 + h0 * 0.44,
      });
    }

    // ---- Family 4A: Sky-Citadel Aurora Ribbons (3 grand curved 32x10 curtains) ----
    for (let i = 0; i < auroraCount; i++) {
      const frac = auroraCount > 1 ? i / (auroraCount - 1) - 0.5 : 0;
      const phase = i * 2.15 + 0.4;
      const colorShift = frac * 0.75;
      const mat = this.trackMat(createAuroraShaderMat(phase, colorShift));
      const mesh = new THREE.Mesh(auroraGeo, mat);
      mesh.name = `ambient_aurora_ribbon_${i}`;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);

      this.auroras.push({
        mesh,
        mat,
        altOffset: 14.5 + i * 3.4,
        latOffsetX: frac * 14.0,
        latOffsetZ: -16.0 - i * 8.5,
        yaw: frac * 0.52 + (i % 2 === 0 ? 0.14 : -0.18),
        tiltX: 0.12 + i * 0.04,
        phase,
      });
    }

    // ---- Family 4B: Campfire / Hearth Rising Smoke Plumes & Ember Sparks ----
    for (let i = 0; i < this.maxHearths; i++) {
      const root = new THREE.Group();
      root.name = `ambient_hearth_plume_${i}`;
      root.visible = false;
      this.root.add(root);

      const wisps: THREE.Mesh[] = [];
      const wispMats: THREE.ShaderMaterial[] = [];
      for (let w = 0; w < SMOKE_WISPS_PER_HEARTH; w++) {
        const wMat = this.trackMat(createSmokeWispShaderMat(i * 3.17 + w * 1.43));
        const wMesh = new THREE.Mesh(w % 2 === 0 ? smokeWispGeoA : smokeWispGeoB, wMat);
        wMesh.name = `hearth_smoke_wisp_${w}`;
        root.add(wMesh);
        wisps.push(wMesh);
        wispMats.push(wMat);
      }

      const sparks: THREE.Mesh[] = [];
      const sparkMats: THREE.MeshBasicMaterial[] = [];
      for (let s = 0; s < EMBER_SPARKS_PER_HEARTH; s++) {
        const sMat = this.trackMat(
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(),
            vertexColors: true,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            blending: THREE.NormalBlending,
            toneMapped: false,
          }),
        );
        setClampedRGB(sMat.color, 1.72, 0.88, 0.22, AMBIENT_WORLD_MAX_HDR);
        const sMesh = new THREE.Mesh(hearthSparkGeo, sMat);
        sMesh.name = `hearth_ember_spark_${s}`;
        root.add(sMesh);
        sparks.push(sMesh);
        sparkMats.push(sMat);
      }

      this.hearths.push({
        active: false,
        kindIdx: 0,
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0.84,
        cz: 0.5,
        phase: hash01(i, 7, 13, 1409) * TAU,
        record: {
          key: 'great_fire:0,0,0',
          kind: 'great_fire',
          x: 0,
          y: 0,
          z: 0,
          cx: 0.5,
          cy: 0.84,
          cz: 0.5,
        },
        root,
        wisps,
        wispMats,
        sparks,
        sparkMats,
      });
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

  private createCrystalMat(r: number, g: number, b: number): THREE.MeshBasicMaterial {
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    setClampedRGB(mat.color, r, g, b, AMBIENT_WORLD_MAX_HDR);
    return mat;
  }

  get activeHearthCount(): number {
    return this._activeHearthCount;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  getActiveHearths(): readonly DetectedHearth[] {
    return this.activeHearthsList;
  }

  setHearths(hearths: readonly DetectedHearth[], dim?: number): void {
    const count = Math.min(this.maxHearths, hearths.length);
    this.activeHearthsList.length = 0;

    for (let i = 0; i < this.hearths.length; i++) {
      const slot = this.hearths[i];
      if (i < count) {
        const src = hearths[i];
        const kIdx = hearthKindIndex(src.kind);
        const changed =
          !slot.active ||
          slot.x !== src.x ||
          slot.y !== src.y ||
          slot.z !== src.z ||
          slot.kindIdx !== kIdx;

        slot.active = true;
        slot.kindIdx = kIdx;
        slot.x = src.x;
        slot.y = src.y;
        slot.z = src.z;
        slot.cx = src.cx;
        slot.cy = src.cy;
        slot.cz = src.cz;
        slot.phase = hash01(src.x, src.y, src.z, 1423) * TAU;
        slot.root.position.set(src.cx, src.cy, src.cz);
        slot.root.visible = true;

        if (changed || slot.record.key !== src.key) {
          slot.record.key = src.key || `${src.kind}:${src.x},${src.y},${src.z}`;
          slot.record.kind = src.kind;
          slot.record.x = src.x;
          slot.record.y = src.y;
          slot.record.z = src.z;
          slot.record.cx = src.cx;
          slot.record.cy = src.cy;
          slot.record.cz = src.cz;
        }
        this.activeHearthsList.push(slot.record);
      } else {
        slot.active = false;
        slot.root.visible = false;
      }
    }

    this._activeHearthCount = count;
    this.lastDim = dim !== undefined ? dim : -1;
    this.hasScanned = false;
    this.scanAccum = 0;
    this.recomputeVisibleCount();
  }

  updateFrame(
    dt: number,
    time: number,
    world: AmbientWorldReader | null,
    px: number,
    py: number,
    pz: number,
    dim: number,
    clock: number,
    isNightFlag: boolean,
    biomeId: number,
    wind?: AmbientWindState | null,
  ): void {
    const inp = this._frameInput;
    inp.dt = dt;
    inp.time = time;
    inp.px = px;
    inp.py = py;
    inp.pz = pz;
    inp.dim = dim;
    inp.clock = clock;
    inp.isNight = isNightFlag;
    inp.biomeId = biomeId;
    inp.wind = wind ?? null;
    inp.world = world;
    inp.forceWeights = null;
    this.update(inp);
  }

  update(input: AmbientWorldUpdateInput): void {
    if (this.disposed) return;

    const dt = Number.isFinite(input.dt) ? clamp(input.dt, 0, 0.25) : 0;
    const time = Number.isFinite(input.time) ? input.time : 0;
    const px = Number.isFinite(input.px) ? input.px : 0;
    const py = Number.isFinite(input.py) ? input.py : 0;
    const pz = Number.isFinite(input.pz) ? input.pz : 0;
    const dim = input.dim | 0;
    const clock = Number.isFinite(input.clock) ? input.clock : 0;
    const isNightFlag = input.isNight !== undefined ? input.isNight : defaultIsNight(clock);

    // 1. Dimension switch handling & throttled zero-alloc hearth scanning
    const dimChanged = this.lastDim !== -1 && dim !== this.lastDim;
    if (dimChanged) {
      this.clearHearthsOnly();
      this.hasScanned = false;
      this.scanAccum = 0;
    }
    this.lastDim = dim;

    const world = input.world ?? null;
    if (world !== null && this.maxHearths > 0) {
      this.scanAccum += dt;
      const mdx = px - this.lastScanX;
      const mdy = py - this.lastScanY;
      const mdz = pz - this.lastScanZ;
      const movedFar = mdx * mdx + mdy * mdy + mdz * mdz > 3.5 * 3.5;

      const elapsedByTime =
        this.hasScanned && (time - this.lastScanTime >= this.scanInterval || time < this.lastScanTime);

      if (
        !this.hasScanned ||
        dimChanged ||
        movedFar ||
        this.scanAccum >= this.scanInterval ||
        elapsedByTime
      ) {
        this.scanWorldHearthsZeroAlloc(world, px, py, pz);
        this.lastScanX = px;
        this.lastScanY = py;
        this.lastScanZ = pz;
        this.lastScanTime = time;
        this.scanAccum = 0;
        this.hasScanned = true;
      }
    }

    // 2. Compute ecology weights (+ optional forceWeights overrides for studio/tests)
    computeEcologyWeights(dim, py, clock, isNightFlag, this._weights);
    const fw = input.forceWeights;
    if (fw) {
      if (fw.twilightFireflies !== undefined) {
        this._weights.twilightFireflies = clamp(fw.twilightFireflies, 0, 1);
      }
      if (fw.meadowPollen !== undefined) {
        this._weights.meadowPollen = clamp(fw.meadowPollen, 0, 1);
      }
      if (fw.cavernSpores !== undefined) {
        this._weights.cavernSpores = clamp(fw.cavernSpores, 0, 1);
      }
      if (fw.hollowCinders !== undefined) {
        this._weights.hollowCinders = clamp(fw.hollowCinders, 0, 1);
      }
      if (fw.riftSplinters !== undefined) {
        this._weights.riftSplinters = clamp(fw.riftSplinters, 0, 1);
      }
      if (fw.skyAurora !== undefined) {
        this._weights.skyAurora = clamp(fw.skyAurora, 0, 1);
      }
    }

    // 3. Extract sanitized wind vector (with gentle meadow breeze fallback)
    let wx = 0.62;
    let wz = 0.34;
    let windSpeed = 0.72;
    if (input.wind) {
      const rw = input.wind;
      if (Number.isFinite(rw.wx) && Number.isFinite(rw.wz)) {
        wx = rw.wx;
        wz = rw.wz;
      }
      if (Number.isFinite(rw.windSpeed)) {
        windSpeed = clamp(rw.windSpeed, 0, 18);
      }
    }

    // 4. Update all 4 ecology families & tally visible slots
    let vis = 0;
    vis += this.updateFireflies(time, px, py, pz, this._weights.twilightFireflies);
    vis += this.updateMeadowPollen(time, px, py, pz, wx, wz, windSpeed, this._weights.meadowPollen);
    vis += this.updateCavernSpores(time, px, py, pz, this._weights.cavernSpores);
    vis += this.updateRealmEmbers(
      time,
      px,
      py,
      pz,
      wx,
      wz,
      this._weights.hollowCinders,
      this._weights.riftSplinters,
    );
    vis += this.updateAuroraRibbons(time, px, py, pz, this._weights.skyAurora);
    vis += this.updateHearthPlumes(time, wx, wz, windSpeed);

    this._visibleCount = vis;
  }

  private scanWorldHearthsZeroAlloc(
    world: AmbientWorldReader,
    px: number,
    py: number,
    pz: number,
  ): void {
    const cap = this.maxHearths;
    if (cap <= 0) return;

    const r = this.scanRadius;
    const ry = this.scanYRadius;
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const z0 = Math.floor(pz);

    const sx = this.scanX;
    const sy = this.scanY;
    const sz = this.scanZ;
    const sk = this.scanKind;
    const sd = this.scanDistSq;

    let count = 0;

    for (let dy = -ry; dy <= ry; dy++) {
      const by = y0 + dy;
      for (let dz = -r; dz <= r; dz++) {
        const bz = z0 + dz;
        for (let dx = -r; dx <= r; dx++) {
          const bx = x0 + dx;
          const id = world.getBlock(bx, by, bz);
          if (id <= 0 || id >= 256) continue;
          const kIdx = BLOCK_ID_TO_HEARTH_IDX[id];
          if (kIdx < 0) continue;
          if (world.getBlock(bx, by + 1, bz) !== 0) continue;

          const cx = bx + 0.5;
          const cy = by + HEARTH_EMIT_Y_OFF[kIdx];
          const cz = bz + 0.5;
          const ddx = cx - px;
          const ddy = cy - py;
          const ddz = cz - pz;
          const distSq = ddx * ddx + ddy * ddy + ddz * ddz;

          if (count === cap && distSq >= sd[cap - 1]) continue;

          // Insertion into sorted top-K typed arrays (zero allocations)
          let ins = count < cap ? count : cap - 1;
          while (ins > 0) {
            const prevD = sd[ins - 1];
            const better =
              distSq < prevD ||
              (distSq === prevD &&
                (by < sy[ins - 1] ||
                  (by === sy[ins - 1] &&
                    (bx < sx[ins - 1] || (bx === sx[ins - 1] && bz < sz[ins - 1])))));
            if (!better) break;
            sx[ins] = sx[ins - 1];
            sy[ins] = sy[ins - 1];
            sz[ins] = sz[ins - 1];
            sk[ins] = sk[ins - 1];
            sd[ins] = sd[ins - 1];
            ins--;
          }
          sx[ins] = bx;
          sy[ins] = by;
          sz[ins] = bz;
          sk[ins] = kIdx;
          sd[ins] = distSq;
          if (count < cap) count++;
        }
      }
    }

    this.activeHearthsList.length = 0;
    for (let i = 0; i < this.hearths.length; i++) {
      const slot = this.hearths[i];
      if (i < count) {
        const bx = sx[i];
        const by = sy[i];
        const bz = sz[i];
        const kIdx = sk[i];
        const kind = HEARTH_KINDS[kIdx];
        const cx = bx + 0.5;
        const cy = by + HEARTH_EMIT_Y_OFF[kIdx];
        const cz = bz + 0.5;
        const changed =
          !slot.active ||
          slot.x !== bx ||
          slot.y !== by ||
          slot.z !== bz ||
          slot.kindIdx !== kIdx;

        slot.active = true;
        slot.kindIdx = kIdx;
        slot.x = bx;
        slot.y = by;
        slot.z = bz;
        slot.cx = cx;
        slot.cy = cy;
        slot.cz = cz;
        slot.root.position.set(cx, cy, cz);
        slot.root.visible = true;

        if (changed) {
          slot.phase = hash01(bx, by, bz, 1423) * TAU;
          slot.record.key = `${kind}:${bx},${by},${bz}`;
          slot.record.kind = kind;
          slot.record.x = bx;
          slot.record.y = by;
          slot.record.z = bz;
          slot.record.cx = cx;
          slot.record.cy = cy;
          slot.record.cz = cz;
        }
        this.activeHearthsList.push(slot.record);
      } else {
        slot.active = false;
        slot.root.visible = false;
      }
    }
    this._activeHearthCount = count;
  }

  private updateFireflies(
    time: number,
    px: number,
    py: number,
    pz: number,
    weight: number,
  ): number {
    const active = weight > 0.02;
    const spanX = 24;
    const spanY = 5.4;
    const spanZ = 24;
    let vis = 0;

    for (let i = 0; i < this.fireflies.length; i++) {
      const s = this.fireflies[i];
      if (!active) {
        s.root.visible = false;
        continue;
      }

      // Meandering 3D Lissajous figure-8 loop
      const ax = time * s.freqX + s.phase;
      const az = time * s.freqZ + s.phase * 1.37;
      const ay = time * s.freqY + s.phase * 0.73;

      const lx = Math.sin(ax) * s.loopRx;
      const lz = Math.sin(az) * Math.cos(ax * 0.5) * s.loopRz;
      const ly = Math.sin(ay) * s.loopRy;

      // Instantaneous tangent velocity for realistic insect heading
      const vx = Math.cos(ax) * s.freqX * s.loopRx;
      const vz =
        (Math.cos(az) * s.freqZ * Math.cos(ax * 0.5) -
          Math.sin(az) * Math.sin(ax * 0.5) * 0.5 * s.freqX) *
        s.loopRz;

      let ox = wrapOffset(s.bx + lx - px, spanX);
      const oy = wrapOffset(s.by + ly - py, spanY);
      let oz = wrapOffset(s.bz + lz - pz, spanZ);

      // Gentle camera clearance nudge
      const d2 = ox * ox + oz * oz;
      if (d2 < 1.35 * 1.35 && Math.abs(oy) < 1.35) {
        const d = Math.sqrt(d2) || 0.001;
        const push = 1.35 / d;
        ox *= push;
        oz *= push;
      }

      const edgeX = 1 - Math.abs(ox) / (spanX * 0.5);
      const edgeZ = 1 - Math.abs(oz) / (spanZ * 0.5);
      const edgeY = 1 - Math.abs(oy) / (spanY * 0.5);
      const fade =
        smoothstep(0.02, 0.28, weight) *
        smoothstep(0, 0.14, Math.min(edgeX, edgeZ)) *
        smoothstep(0, 0.16, edgeY);

      if (fade < 0.02) {
        s.root.visible = false;
        continue;
      }

      s.root.visible = true;
      s.root.position.set(px + ox, py + oy + 1.15, pz + oz);
      s.root.rotation.set(
        Math.sin(ay * 1.2) * 0.14,
        Math.atan2(vx, vz),
        Math.sin(ax) * 0.12,
      );
      const sc = s.scale * (0.45 + 0.55 * fade);
      s.root.scale.set(sc, sc, sc);

      // Asynchronous bioluminescent lantern pulse (<= 1.76 HDR)
      const pulse = 0.5 + 0.5 * Math.sin(time * s.pulseFreq + s.pulsePhase);
      const glow = 0.34 + 0.66 * pulse * pulse;
      const r = lerp(1.36, 1.72, s.warmTint) * glow;
      const g = lerp(1.74, 1.36, s.warmTint) * glow;
      const b = lerp(0.30, 0.24, s.warmTint) * glow;
      setClampedRGB(s.lanternMat.color, r, g, b, 1.76);
      setClampedRGB(s.haloMat.color, r * 0.92, g * 0.94, b * 0.90, 1.68);
      s.haloMat.opacity = clamp((0.18 + 0.42 * glow) * fade, 0, 0.62);
      const hScale = 0.88 + 0.28 * glow;
      s.haloMesh.scale.set(hScale, hScale, hScale);

      // Rapid 22-28 Hz articulated micro-wing flutter
      const flap = Math.sin(time * s.wingFreq * TAU + s.phase);
      const flapAngle = flap * 0.88;
      const pitchSweep = Math.cos(time * s.wingFreq * TAU + s.phase) * 0.24;
      s.wingLPivot.rotation.set(pitchSweep, 0.16, -0.22 - flapAngle);
      s.wingRPivot.rotation.set(pitchSweep, -0.16, 0.22 + flapAngle);

      vis++;
    }
    return vis;
  }

  private updateMeadowPollen(
    time: number,
    px: number,
    py: number,
    pz: number,
    wx: number,
    wz: number,
    windSpeed: number,
    weight: number,
  ): number {
    const active = weight > 0.02;
    const spanX = 26;
    const spanY = 6.6;
    const spanZ = 26;
    const wMag = Math.hypot(wx, wz);
    const dirX = wMag > 0.001 ? wx / wMag : 0.82;
    const dirZ = wMag > 0.001 ? wz / wMag : 0.57;
    const speedFactor = 0.7 + Math.min(windSpeed, 6) * 0.38;
    const weightFade = smoothstep(0.02, 0.30, weight);
    this.pollenMat.opacity = clamp(0.84 * weightFade, 0, 0.88);

    let vis = 0;
    for (let i = 0; i < this.pollens.length; i++) {
      const s = this.pollens[i];
      if (!active) {
        s.root.visible = false;
        continue;
      }

      const travel = time * s.driftSpeed * speedFactor;
      const sway = Math.sin(time * s.swirlFreq + s.phase) * s.swirlAmp;
      const thermal = Math.cos(time * (s.swirlFreq * 0.68) + s.phase * 1.4) * 0.72;

      const ox = wrapOffset(s.bx + dirX * travel - dirZ * sway - px, spanX);
      const oy = wrapOffset(s.by + thermal - py, spanY);
      const oz = wrapOffset(s.bz + dirZ * travel + dirX * sway - pz, spanZ);

      const edgeX = 1 - Math.abs(ox) / (spanX * 0.5);
      const edgeZ = 1 - Math.abs(oz) / (spanZ * 0.5);
      const edgeY = 1 - Math.abs(oy) / (spanY * 0.5);
      const fade = weightFade * smoothstep(0, 0.14, Math.min(edgeX, edgeZ)) * smoothstep(0, 0.16, edgeY);

      if (fade < 0.02) {
        s.root.visible = false;
        continue;
      }

      s.root.visible = true;
      s.root.position.set(px + ox, py + oy + 1.45, pz + oz);
      s.root.rotation.set(
        Math.sin(time * s.spinX + s.phase) * 0.42,
        time * s.spinY + s.phase,
        Math.cos(time * s.spinX * 0.8 + s.phase) * 0.35,
      );
      const sc = s.scale * (0.4 + 0.6 * fade);
      s.root.scale.set(sc, sc, sc);
      vis++;
    }
    return vis;
  }

  private updateCavernSpores(
    time: number,
    px: number,
    py: number,
    pz: number,
    weight: number,
  ): number {
    const active = weight > 0.02;
    const spanX = 22;
    const spanY = 7.8;
    const spanZ = 22;
    const weightFade = smoothstep(0.02, 0.26, weight);
    let vis = 0;

    // 2A. Bioluminescent Spore-Bells
    for (let i = 0; i < this.sporeBells.length; i++) {
      const s = this.sporeBells[i];
      if (!active) {
        s.root.visible = false;
        continue;
      }

      const sx = Math.sin(time * 0.44 + s.phase) * s.swayAmp;
      const sz = Math.cos(time * 0.38 + s.phase * 1.3) * s.swayAmp;
      const ox = wrapOffset(s.bx + sx - px, spanX);
      const oy = wrapOffset(s.by + time * s.riseSpeed - py, spanY);
      const oz = wrapOffset(s.bz + sz - pz, spanZ);

      const edgeX = 1 - Math.abs(ox) / (spanX * 0.5);
      const edgeZ = 1 - Math.abs(oz) / (spanZ * 0.5);
      const edgeY = 1 - Math.abs(oy) / (spanY * 0.5);
      const fade = weightFade * smoothstep(0, 0.14, Math.min(edgeX, edgeZ)) * smoothstep(0, 0.18, edgeY);

      if (fade < 0.02) {
        s.root.visible = false;
        continue;
      }

      const pulse = 0.5 + 0.5 * Math.sin(time * s.pulseFreq + s.phase);
      const bellW = 0.90 + 0.18 * pulse;
      const bellH = 1.08 - 0.14 * pulse;

      s.root.visible = true;
      s.root.position.set(px + ox, py + oy + 1.25, pz + oz);
      s.root.rotation.set(
        Math.sin(time * 0.55 + s.phase) * 0.18,
        time * 0.24 + s.phase,
        Math.cos(time * 0.48 + s.phase) * 0.18,
      );
      const sc = s.scale * (0.42 + 0.58 * fade);
      s.root.scale.set(sc, sc, sc);

      s.bellMesh.scale.set(bellW, bellH, bellW);
      s.bellMat.uniforms.uPulse.value = pulse;
      s.bellMat.uniforms.uOpacity.value = clamp(0.86 * fade, 0, 0.90);

      const nucScale = 0.85 + 0.28 * pulse;
      s.nucleusMesh.scale.set(nucScale, nucScale, nucScale);
      const nGlow = 0.72 + 0.28 * pulse;
      if (s.isEmerald) {
        setClampedRGB(s.nucleusMat.color, 0.40 * nGlow, 1.70 * nGlow, 1.18 * nGlow, 1.72);
      } else {
        setClampedRGB(s.nucleusMat.color, 0.36 * nGlow, 1.54 * nGlow, 1.72 * nGlow, 1.72);
      }

      // Gently swaying trailing tendrils with phase lag
      for (let t = 0; t < s.tendrilPivots.length; t++) {
        const tp = s.tendrilPivots[t];
        const lag = time * 1.65 + s.phase + t * 2.094;
        tp.rotation.x = Math.sin(lag) * 0.26;
        tp.rotation.z = Math.cos(lag * 0.85) * 0.22;
      }

      vis++;
    }

    // 2B. Rotating Crystal Prism Motes
    for (let i = 0; i < this.crystalMotes.length; i++) {
      const s = this.crystalMotes[i];
      if (!active) {
        s.root.visible = false;
        continue;
      }

      const ox = wrapOffset(s.bx + Math.sin(time * 0.52 + s.phase) * s.swayAmp - px, spanX);
      const oy = wrapOffset(s.by + time * s.riseSpeed - py, spanY);
      const oz = wrapOffset(s.bz + Math.cos(time * 0.46 + s.phase * 1.2) * s.swayAmp - pz, spanZ);

      const edgeX = 1 - Math.abs(ox) / (spanX * 0.5);
      const edgeZ = 1 - Math.abs(oz) / (spanZ * 0.5);
      const edgeY = 1 - Math.abs(oy) / (spanY * 0.5);
      const fade = weightFade * smoothstep(0, 0.14, Math.min(edgeX, edgeZ)) * smoothstep(0, 0.18, edgeY);

      if (fade < 0.02) {
        s.root.visible = false;
        continue;
      }

      const glint = 0.84 + 0.24 * Math.sin(time * 2.4 + s.phase);
      s.root.visible = true;
      s.root.position.set(px + ox, py + oy + 1.1, pz + oz);
      s.root.rotation.set(time * s.spinX + s.phase, time * s.spinY + s.phase * 0.6, 0.28);
      const sc = s.scale * glint * (0.38 + 0.62 * fade);
      s.root.scale.set(sc, sc, sc);
      vis++;
    }

    return vis;
  }

  private updateRealmEmbers(
    time: number,
    px: number,
    py: number,
    pz: number,
    wx: number,
    wz: number,
    hollowWeight: number,
    riftWeight: number,
  ): number {
    const weight = Math.max(hollowWeight, riftWeight);
    const active = weight > 0.02;
    const targetMode = riftWeight > hollowWeight ? 2 : 1;
    const spanX = 18;
    const spanY = 7.4;
    const spanZ = 18;
    const weightFade = smoothstep(0.02, 0.26, weight);
    let vis = 0;

    // 3A. Realm Shards (Hollow Magma Cinders vs Skyrift Reality Splinters)
    for (let i = 0; i < this.realmShards.length; i++) {
      const s = this.realmShards[i];
      if (!active) {
        s.root.visible = false;
        continue;
      }

      if (s.mode !== targetMode) {
        s.mode = targetMode;
        if (targetMode === 1) {
          s.rimMesh.geometry = this.hollowCinderGeo;
          if (s.variant === 0) {
            setClampedRGB(s.rimMat.color, 1.78, 0.58, 0.14, 1.78);
          } else {
            setClampedRGB(s.rimMat.color, 1.76, 1.06, 0.22, 1.78);
          }
        } else {
          s.rimMesh.geometry = this.riftSplinterGeo;
          if (s.variant === 0) {
            setClampedRGB(s.rimMat.color, 1.76, 1.38, 0.44, 1.78); // gilded solar-gold
          } else {
            setClampedRGB(s.rimMat.color, 1.12, 0.52, 1.78, 1.78); // indigo-violet
          }
        }
      }

      let ox: number;
      let oy: number;
      let oz: number;
      if (targetMode === 1) {
        // Hollow: rapid buoyant volcanic updrafts with heat turbulence
        const turbX = Math.sin(time * 1.4 + s.phase) * 0.85 + wx * time * 0.25;
        const turbZ = Math.cos(time * 1.2 + s.phase * 1.3) * 0.85 + wz * time * 0.25;
        ox = wrapOffset(s.bx + turbX - px, spanX);
        oy = wrapOffset(s.by + time * s.riseSpeed - py, spanY);
        oz = wrapOffset(s.bz + turbZ - pz, spanZ);
        s.root.rotation.set(
          time * s.spinX + s.phase,
          time * s.spinY + s.phase * 0.5,
          time * s.spinZ,
        );
      } else {
        // Skyrift: slow low-gravity astral orbital drift & deliberate tumble
        const orbAng = time * s.orbitSpeed + s.phase;
        ox = wrapOffset(s.bx + Math.cos(orbAng) * s.orbitRadius - px, spanX);
        oy = wrapOffset(s.by + Math.sin(orbAng * 0.7) * 1.15 - py, spanY);
        oz = wrapOffset(s.bz + Math.sin(orbAng) * s.orbitRadius - pz, spanZ);
        s.root.rotation.set(
          time * s.spinX * 0.35 + s.phase,
          time * s.spinY * 0.42 + s.phase,
          Math.sin(orbAng) * 0.36,
        );
      }

      const edgeX = 1 - Math.abs(ox) / (spanX * 0.5);
      const edgeZ = 1 - Math.abs(oz) / (spanZ * 0.5);
      const edgeY = 1 - Math.abs(oy) / (spanY * 0.5);
      const fade = weightFade * smoothstep(0, 0.14, Math.min(edgeX, edgeZ)) * smoothstep(0, 0.18, edgeY);

      if (fade < 0.02) {
        s.root.visible = false;
        continue;
      }

      s.root.visible = true;
      s.root.position.set(px + ox, py + oy + 1.3, pz + oz);
      const sc = s.scale * (0.4 + 0.6 * fade);
      s.root.scale.set(sc, sc, sc);
      s.rimMat.opacity = clamp(0.92 * fade, 0, 0.94);
      vis++;
    }

    // 3B. Realm Flakes (Hollow Obsidian Ash Flakes vs Skyrift Starlight Astral Diamonds)
    for (let i = 0; i < this.realmFlakes.length; i++) {
      const s = this.realmFlakes[i];
      if (!active) {
        s.root.visible = false;
        continue;
      }

      if (s.mode !== targetMode) {
        s.mode = targetMode;
        if (targetMode === 1) {
          s.mesh.geometry = this.hollowAshFlakeGeo;
          setClampedRGB(s.mat.color, 1.38, 0.72, 0.34, 1.55);
        } else {
          s.mesh.geometry = this.riftStarMoteGeo;
          setClampedRGB(s.mat.color, 1.72, 1.48, 0.74, 1.74);
        }
      }

      const riseMul = targetMode === 1 ? s.riseSpeed : s.riseSpeed * 0.24;
      const swayX = Math.sin(time * 0.85 + s.phase) * s.swayAmp;
      const swayZ = Math.cos(time * 0.72 + s.phase * 1.4) * s.swayAmp;
      const ox = wrapOffset(s.bx + swayX + wx * time * 0.18 - px, spanX);
      const oy = wrapOffset(s.by + time * riseMul - py, spanY);
      const oz = wrapOffset(s.bz + swayZ + wz * time * 0.18 - pz, spanZ);

      const edgeX = 1 - Math.abs(ox) / (spanX * 0.5);
      const edgeZ = 1 - Math.abs(oz) / (spanZ * 0.5);
      const edgeY = 1 - Math.abs(oy) / (spanY * 0.5);
      const fade = weightFade * smoothstep(0, 0.14, Math.min(edgeX, edgeZ)) * smoothstep(0, 0.18, edgeY);

      if (fade < 0.02) {
        s.root.visible = false;
        continue;
      }

      s.root.visible = true;
      s.root.position.set(px + ox, py + oy + 1.2, pz + oz);
      s.root.rotation.set(
        time * s.spinX * (targetMode === 1 ? 1.0 : 0.45) + s.phase,
        time * s.spinY * (targetMode === 1 ? 1.0 : 0.65),
        Math.sin(time * 0.9 + s.phase) * 0.38,
      );
      const sc = s.scale * (0.4 + 0.6 * fade);
      s.root.scale.set(sc, sc, sc);
      s.mat.opacity = clamp(0.86 * fade, 0, 0.90);
      vis++;
    }

    return vis;
  }

  private updateAuroraRibbons(
    time: number,
    px: number,
    py: number,
    pz: number,
    weight: number,
  ): number {
    const active = weight > 0.02;
    const opacity = clamp(smoothstep(0.02, 0.35, weight) * 0.72, 0, 0.72);
    let vis = 0;

    for (let i = 0; i < this.auroras.length; i++) {
      const s = this.auroras[i];
      if (!active) {
        s.mesh.visible = false;
        continue;
      }

      s.mesh.visible = true;
      const driftX = Math.sin(time * 0.08 + s.phase) * 2.6;
      const driftY = Math.cos(time * 0.11 + s.phase) * 0.85;
      s.mesh.position.set(px + s.latOffsetX + driftX, py + s.altOffset + driftY, pz + s.latOffsetZ);
      s.mesh.rotation.set(s.tiltX, s.yaw, 0);
      s.mat.uniforms.uTime.value = time;
      s.mat.uniforms.uOpacity.value = opacity;
      vis++;
    }
    return vis;
  }

  private updateHearthPlumes(
    time: number,
    wx: number,
    wz: number,
    windSpeed: number,
  ): number {
    const wMag = Math.hypot(wx, wz);
    const dirX = wMag > 0.001 ? wx / wMag : 0.72;
    const dirZ = wMag > 0.001 ? wz / wMag : 0.44;
    const windLean = 0.48 + Math.min(windSpeed, 10) * 0.16;
    let vis = 0;

    for (let i = 0; i < this.hearths.length; i++) {
      const h = this.hearths[i];
      if (!h.active) {
        h.root.visible = false;
        continue;
      }

      h.root.visible = true;
      h.root.position.set(h.cx, h.cy, h.cz);

      // 7 soft volumetric Fresnel-dissolved curling smoke wisps forming a continuous plume
      for (let w = 0; w < SMOKE_WISPS_PER_HEARTH; w++) {
        const wisp = h.wisps[w];
        const wMat = h.wispMats[w];
        const rawPhase = time * 0.24 + h.phase * 0.15915 + w / SMOKE_WISPS_PER_HEARTH;
        const u = rawPhase - Math.floor(rawPhase); // 0..1 lifecycle

        const riseH = u * 3.55;
        const windDrift = u * u * windLean * 1.35;
        const curlAng = u * 4.4 + h.phase + w * 0.92;
        const curlRad = 0.04 + u * 0.22;

        wisp.position.set(
          dirX * windDrift + Math.cos(curlAng) * curlRad,
          riseH,
          dirZ * windDrift + Math.sin(curlAng) * curlRad,
        );

        const puffScale = lerp(0.46, 1.52, Math.pow(u, 0.68));
        wisp.scale.set(puffScale, puffScale * (0.94 + 0.16 * (1 - u)), puffScale);
        wisp.rotation.set(
          u * 0.8 + w * 0.6,
          u * 1.4 + h.phase + w * 0.9,
          Math.sin(curlAng) * 0.24,
        );

        const alpha = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.46, 1.0, u)) * 0.56;
        wMat.uniforms.uTime.value = time;
        wMat.uniforms.uLife.value = u;
        wMat.uniforms.uOpacity.value = clamp(alpha, 0, 0.56);
        wisp.visible = alpha > 0.015;
      }

      // 4 spiraling rising hearth ember sparks (<= 1.76 HDR)
      for (let s = 0; s < EMBER_SPARKS_PER_HEARTH; s++) {
        const spark = h.sparks[s];
        const sMat = h.sparkMats[s];
        const rawS = time * 0.54 + h.phase * 0.3183 + s / EMBER_SPARKS_PER_HEARTH;
        const u = rawS - Math.floor(rawS);

        const riseH = u * 2.85;
        const spiralAng = u * 9.2 + h.phase + s * (TAU / EMBER_SPARKS_PER_HEARTH);
        const spiralR = 0.09 + u * 0.26;
        const windDrift = u * u * windLean * 0.95;

        spark.position.set(
          dirX * windDrift + Math.cos(spiralAng) * spiralR,
          riseH,
          dirZ * windDrift + Math.sin(spiralAng) * spiralR,
        );

        const sparkFade = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.64, 1.0, u));
        const sc = (0.78 + 0.52 * sparkFade) * (0.86 + 0.20 * Math.sin(time * 16 + s * 3));
        spark.scale.set(sc, sc, sc);
        spark.rotation.set(time * 3.2 + s, time * 4.4 + h.phase, 0.4);

        const flicker = 0.82 + 0.18 * Math.sin(time * 19.0 + h.phase + s * 2.7);
        const col = this._scratchColor;
        setClampedRGB(col, 1.76 * flicker, (1.02 - u * 0.40) * flicker, 0.24 * flicker, 1.76);
        sMat.color.copy(col);
        sMat.opacity = clamp(sparkFade * 0.96, 0, 0.96);
        spark.visible = sparkFade > 0.02;
      }

      vis++;
    }
    return vis;
  }

  private clearHearthsOnly(): void {
    for (let i = 0; i < this.hearths.length; i++) {
      const h = this.hearths[i];
      h.active = false;
      h.root.visible = false;
    }
    this._activeHearthCount = 0;
    this.activeHearthsList.length = 0;
  }

  private recomputeVisibleCount(): void {
    let vis = 0;
    for (let i = 0; i < this.fireflies.length; i++) if (this.fireflies[i].root.visible) vis++;
    for (let i = 0; i < this.pollens.length; i++) if (this.pollens[i].root.visible) vis++;
    for (let i = 0; i < this.sporeBells.length; i++) if (this.sporeBells[i].root.visible) vis++;
    for (let i = 0; i < this.crystalMotes.length; i++) if (this.crystalMotes[i].root.visible) vis++;
    for (let i = 0; i < this.realmShards.length; i++) if (this.realmShards[i].root.visible) vis++;
    for (let i = 0; i < this.realmFlakes.length; i++) if (this.realmFlakes[i].root.visible) vis++;
    for (let i = 0; i < this.auroras.length; i++) if (this.auroras[i].mesh.visible) vis++;
    for (let i = 0; i < this.hearths.length; i++) if (this.hearths[i].root.visible) vis++;
    this._visibleCount = vis;
  }

  clear(): void {
    for (let i = 0; i < this.fireflies.length; i++) this.fireflies[i].root.visible = false;
    for (let i = 0; i < this.pollens.length; i++) this.pollens[i].root.visible = false;
    for (let i = 0; i < this.sporeBells.length; i++) this.sporeBells[i].root.visible = false;
    for (let i = 0; i < this.crystalMotes.length; i++) this.crystalMotes[i].root.visible = false;
    for (let i = 0; i < this.realmShards.length; i++) this.realmShards[i].root.visible = false;
    for (let i = 0; i < this.realmFlakes.length; i++) this.realmFlakes[i].root.visible = false;
    for (let i = 0; i < this.auroras.length; i++) this.auroras[i].mesh.visible = false;
    this.clearHearthsOnly();

    this._weights.twilightFireflies = 0;
    this._weights.meadowPollen = 0;
    this._weights.cavernSpores = 0;
    this._weights.hollowCinders = 0;
    this._weights.riftSplinters = 0;
    this._weights.skyAurora = 0;

    this._visibleCount = 0;
    this.hasScanned = false;
    this.scanAccum = 0;
    this.lastScanTime = -Infinity;
    this.lastDim = -1;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();

    if (this.root.parent) {
      this.root.parent.remove(this.root);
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
