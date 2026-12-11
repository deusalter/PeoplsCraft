// Sculpted 3D Liquid Surface & Cascade VFX (`LiquidVfxView`):
// Renders high-craft, animated 3D fluid spectacle across 3 pooled liquid feature kinds:
//   1. Waterfall Cascade Ribbons & Splash Mist Domes (`waterfall`):
//      - Curved 12x18 subdivided foam-ribbon cascade sheet arching forward from the waterfall lip,
//        flanked by twin angled translucent spray curtains for full 3/4 volumetric presence.
//      - Lofted scalloped splash mist dome at the pool base with frothy swirling mist shader,
//        expanding concentric splash-ring halo, and 6 ballistic sculpted teardrop droplets.
//   2. Shoreline Water-Edge Ripple Rings (`shoreline`):
//      - Concentric water-shimmer ripple disc contrasting dark-teal aquatic troughs against
//        3 outward-pulsing cyan-aqua & sunlit-ivory lapping rings.
//      - Sculpted curved crescent bank foam lip crest gently breathing along the shoreline edge.
//   3. Volcanic Lava-Vent Geysers & Rising Cinders (`lava_vent`):
//      - Faceted multi-ring molten magma dome with dark scorched basalt crust cracking open
//        into blazing orange-crimson fissures during cyclic geyser pressure swells.
//      - Basal molten ember-ring halo, curved tapered rising volcanic geyser plume with soft
//        power-law top dissolve, and 6 spiraling faceted molten cinder diamonds.
//
// Craft & performance invariants:
//   - Zero raw cube primitives (100% lofted, curved, faceted & vertex-shaded geometry).
//   - NormalBlending only on every material; strictly clamped HDR <= 1.8 (`LIQUID_VFX_MAX_HDR`).
//   - Every mesh has >= 12 vertices with valid finite positions & normals.
//   - Zero per-frame heap allocations inside `update()` via typed scan buffers & pooled slots.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { B, T_LIQH, T_LIQUID, T_SOLID } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types, Constants & Themes
// ============================================================================

export type LiquidVfxKind = 'waterfall' | 'shoreline' | 'lava_vent';

export const LIQUID_VFX_MAX_HDR = 1.8;
export const LIQUID_VFX_KINDS: readonly LiquidVfxKind[] = [
  'waterfall',
  'shoreline',
  'lava_vent',
] as const;

export interface LiquidWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface DetectedLiquidFeature {
  key: string;             // `${kind}:${x},${y},${z}`
  kind: LiquidVfxKind;
  x: number;
  y: number;
  z: number;
  cx: number;              // x + 0.5
  cy: number;              // exact liquid surface / waterfall pool base Y
  cz: number;              // z + 0.5
  facingYaw: number;       // outward facing yaw (waterfall exposed air face, or shoreline away-from-bank yaw)
  height: number;          // waterfall column height >= 2, else 1
  intensity: number;       // 0.5..1.4
}

export interface LiquidVfxTheme {
  readonly kind: LiquidVfxKind;
  readonly label: string;
  readonly coreDark: readonly [number, number, number];     // <= 0.35
  readonly primaryHdr: readonly [number, number, number];   // strictly <= 1.8
  readonly secondaryHdr: readonly [number, number, number]; // strictly <= 1.8
  readonly accentBase: readonly [number, number, number];
  readonly accentRim: readonly [number, number, number];
}

export const LIQUID_VFX_THEMES: Readonly<Record<LiquidVfxKind, LiquidVfxTheme>> = {
  waterfall: {
    kind: 'waterfall',
    label: 'Waterfall Cascade & Mist Dome',
    coreDark: [0.04, 0.16, 0.28],
    primaryHdr: [0.64, 1.56, 1.76],
    secondaryHdr: [1.38, 1.68, 1.76],
    accentBase: [0.46, 0.72, 0.84],
    accentRim: [0.84, 0.94, 0.98],
  },
  shoreline: {
    kind: 'shoreline',
    label: 'Shoreline Shimmer Ripples',
    coreDark: [0.05, 0.19, 0.26],
    primaryHdr: [0.44, 1.48, 1.72],
    secondaryHdr: [1.44, 1.64, 1.74],
    accentBase: [0.56, 0.76, 0.82],
    accentRim: [0.90, 0.94, 0.96],
  },
  lava_vent: {
    kind: 'lava_vent',
    label: 'Volcanic Lava-Vent Geyser',
    coreDark: [0.09, 0.045, 0.04],
    primaryHdr: [1.76, 0.64, 0.16],
    secondaryHdr: [1.75, 1.24, 0.32],
    accentBase: [0.64, 0.22, 0.08],
    accentRim: [0.96, 0.68, 0.24],
  },
};

export interface LiquidVfxViewOptions {
  maxWaterfalls?: number;  // default 12
  maxShorelines?: number;  // default 28
  maxLavaVents?: number;   // default 18
  scanRadius?: number;     // default 24
  scanYRadius?: number;    // default 12
  scanInterval?: number;   // default 0.45
  maxDistance?: number;    // default 34
}

const TAU = Math.PI * 2;
const KIND_COUNT = 3;
const KIND_WATERFALL = 0;
const KIND_SHORELINE = 1;
const KIND_LAVA_VENT = 2;

const MAX_WATERFALL_HEIGHT = 12;
const SCORIA_ID = B.scoria;
const DEEPSTONE_ID = B.deepstone;
const GLOOMSTONE_ID = B.gloomstone;

// ============================================================================
// 2. Deterministic Liquid Feature Classification & Scanner
// ============================================================================

export function isWaterBlock(blockId: number): boolean {
  return blockId > 0 && blockId < 256 && T_LIQUID[blockId] === 1;
}

export function isLavaBlock(blockId: number): boolean {
  return blockId > 0 && blockId < 256 && T_LIQUID[blockId] === 2;
}

function isSolidBlock(blockId: number): boolean {
  return blockId > 0 && blockId < 256 && T_SOLID[blockId] === 1;
}

function isVolcanicRock(blockId: number): boolean {
  return blockId === SCORIA_ID || blockId === DEEPSTONE_ID || blockId === GLOOMSTONE_ID;
}

interface EvalResult {
  valid: boolean;
  cy: number;
  facingYaw: number;
  height: number;
  intensity: number;
}

const _evalWf: EvalResult = { valid: false, cy: 0, facingYaw: 0, height: 1, intensity: 1 };
const _evalSh: EvalResult = { valid: false, cy: 0, facingYaw: 0, height: 1, intensity: 1 };
const _evalLv: EvalResult = { valid: false, cy: 0, facingYaw: 0, height: 1, intensity: 1 };

function evalWaterfallAt(
  world: LiquidWorldReader,
  x: number,
  y: number,
  z: number,
  id: number,
): EvalResult {
  if (!isWaterBlock(world.getBlock(x, y + 1, z))) {
    _evalWf.valid = false;
    return _evalWf;
  }

  const basePZ = world.getBlock(x, y, z + 1);
  const baseNZ = world.getBlock(x, y, z - 1);
  const basePX = world.getBlock(x + 1, y, z);
  const baseNX = world.getBlock(x - 1, y, z);
  if (basePZ !== 0 && baseNZ !== 0 && basePX !== 0 && baseNX !== 0) {
    _evalWf.valid = false;
    return _evalWf;
  }

  // Only emit one anchor at the base of each vertical exposed waterfall column
  const belowId = world.getBlock(x, y - 1, z);
  if (isWaterBlock(belowId)) {
    if (
      world.getBlock(x, y - 1, z + 1) === 0 ||
      world.getBlock(x, y - 1, z - 1) === 0 ||
      world.getBlock(x + 1, y - 1, z) === 0 ||
      world.getBlock(x - 1, y - 1, z) === 0
    ) {
      _evalWf.valid = false;
      return _evalWf;
    }
  }

  let scorePZ = 0;
  let scoreNZ = 0;
  let scorePX = 0;
  let scoreNX = 0;
  let h = 0;

  for (let k = 0; k < MAX_WATERFALL_HEIGHT; k++) {
    const cyBlock = y + k;
    const cid = k === 0 ? id : world.getBlock(x, cyBlock, z);
    if (!isWaterBlock(cid)) break;

    const nPZ = k === 0 ? basePZ : world.getBlock(x, cyBlock, z + 1);
    const nNZ = k === 0 ? baseNZ : world.getBlock(x, cyBlock, z - 1);
    const nPX = k === 0 ? basePX : world.getBlock(x + 1, cyBlock, z);
    const nNX = k === 0 ? baseNX : world.getBlock(x - 1, cyBlock, z);
    if (nPZ !== 0 && nNZ !== 0 && nPX !== 0 && nNX !== 0) break;

    h++;
    if (nPZ === 0) scorePZ += isSolidBlock(nNZ) ? 6 : 4;
    if (nNZ === 0) scoreNZ += isSolidBlock(nPZ) ? 6 : 4;
    if (nPX === 0) scorePX += isSolidBlock(nNX) ? 6 : 4;
    if (nNX === 0) scoreNX += isSolidBlock(nPX) ? 6 : 4;
  }

  if (h < 2) {
    _evalWf.valid = false;
    return _evalWf;
  }

  // Deterministic priority: +Z (0), -Z (PI), +X (PI/2), -X (-PI/2)
  let bestScore = scorePZ;
  let yaw = 0;
  if (scoreNZ > bestScore) {
    bestScore = scoreNZ;
    yaw = Math.PI;
  }
  if (scorePX > bestScore) {
    bestScore = scorePX;
    yaw = Math.PI * 0.5;
  }
  if (scoreNX > bestScore) {
    yaw = -Math.PI * 0.5;
  }

  const belowH = T_LIQH[belowId] || 14;
  _evalWf.valid = true;
  _evalWf.height = h;
  _evalWf.facingYaw = yaw;
  _evalWf.cy = isSolidBlock(belowId) ? y + 0.04 : (y - 1) + belowH / 16 + 0.015;
  _evalWf.intensity = clamp(0.7 + h * 0.12, 0.7, 1.4);
  return _evalWf;
}

function evalShorelineAt(
  world: LiquidWorldReader,
  x: number,
  y: number,
  z: number,
  id: number,
): EvalResult {
  if (world.getBlock(x, y + 1, z) !== 0) {
    _evalSh.valid = false;
    return _evalSh;
  }

  let solidCount = 0;
  let awayX = 0;
  let awayZ = 0;
  if (isSolidBlock(world.getBlock(x, y, z + 1))) {
    solidCount++;
    awayZ -= 1;
  }
  if (isSolidBlock(world.getBlock(x, y, z - 1))) {
    solidCount++;
    awayZ += 1;
  }
  if (isSolidBlock(world.getBlock(x + 1, y, z))) {
    solidCount++;
    awayX -= 1;
  }
  if (isSolidBlock(world.getBlock(x - 1, y, z))) {
    solidCount++;
    awayX += 1;
  }

  if (solidCount === 0) {
    _evalSh.valid = false;
    return _evalSh;
  }

  const liqH = T_LIQH[id] || 14;
  _evalSh.valid = true;
  _evalSh.height = 1;
  _evalSh.cy = y + liqH / 16 + 0.018;
  _evalSh.facingYaw = awayX === 0 && awayZ === 0 ? 0 : Math.atan2(awayX, awayZ);
  _evalSh.intensity = clamp(0.65 + solidCount * 0.18, 0.65, 1.25);
  return _evalSh;
}

function evalLavaVentAt(
  world: LiquidWorldReader,
  x: number,
  y: number,
  z: number,
  id: number,
  dim: number,
): EvalResult {
  if (world.getBlock(x, y + 1, z) !== 0) {
    _evalLv.valid = false;
    return _evalLv;
  }

  let volcanicAdj = 0;
  if (isVolcanicRock(world.getBlock(x, y, z + 1))) volcanicAdj++;
  if (isVolcanicRock(world.getBlock(x, y, z - 1))) volcanicAdj++;
  if (isVolcanicRock(world.getBlock(x + 1, y, z))) volcanicAdj++;
  if (isVolcanicRock(world.getBlock(x - 1, y, z))) volcanicAdj++;
  if (isVolcanicRock(world.getBlock(x, y - 1, z))) volcanicAdj++;

  const liqH = T_LIQH[id] || 14;
  _evalLv.valid = true;
  _evalLv.height = 1;
  _evalLv.cy = y + liqH / 16 + 0.012;
  _evalLv.facingYaw = hash01(x, y, z, 7127) * TAU;
  _evalLv.intensity = clamp(
    0.85 + (dim === 1 ? 0.25 : 0) + Math.min(0.25, volcanicAdj * 0.08),
    0.85,
    1.35,
  );
  return _evalLv;
}

interface ScoredFeature {
  feature: DetectedLiquidFeature;
  distSq: number;
}

function compareScored(a: ScoredFeature, b: ScoredFeature): number {
  if (a.distSq !== b.distSq) return a.distSq - b.distSq;
  if (a.feature.key < b.feature.key) return -1;
  if (a.feature.key > b.feature.key) return 1;
  return 0;
}

export function scanNearbyLiquidFeatures(
  world: LiquidWorldReader,
  px: number,
  py: number,
  pz: number,
  dim = 0,
  maxPerKind = 24,
  scanR = 24,
  scanY = 12,
): DetectedLiquidFeature[] {
  const cap = Math.max(0, Math.floor(maxPerKind));
  if (cap === 0) return [];

  const r = Math.max(0, Math.floor(scanR));
  const ry = Math.max(0, Math.floor(scanY));
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const z0 = Math.floor(pz);

  const waterfalls: ScoredFeature[] = [];
  const shorelines: ScoredFeature[] = [];
  const lavaVents: ScoredFeature[] = [];

  for (let dy = -ry; dy <= ry; dy++) {
    const by = y0 + dy;
    for (let dz = -r; dz <= r; dz++) {
      const bz = z0 + dz;
      for (let dx = -r; dx <= r; dx++) {
        const bx = x0 + dx;
        const id = world.getBlock(bx, by, bz);
        if (id <= 0 || id >= 256) continue;
        const liq = T_LIQUID[id];
        if (liq === 0) continue;

        if (liq === 1) {
          const wf = evalWaterfallAt(world, bx, by, bz, id);
          if (wf.valid) {
            const cx = bx + 0.5;
            const cz = bz + 0.5;
            const ddx = cx - px;
            const ddy = wf.cy - py;
            const ddz = cz - pz;
            waterfalls.push({
              distSq: ddx * ddx + ddy * ddy + ddz * ddz,
              feature: {
                key: `waterfall:${bx},${by},${bz}`,
                kind: 'waterfall',
                x: bx,
                y: by,
                z: bz,
                cx,
                cy: wf.cy,
                cz,
                facingYaw: wf.facingYaw,
                height: wf.height,
                intensity: wf.intensity,
              },
            });
            continue;
          }

          const sh = evalShorelineAt(world, bx, by, bz, id);
          if (sh.valid) {
            const cx = bx + 0.5;
            const cz = bz + 0.5;
            const ddx = cx - px;
            const ddy = sh.cy - py;
            const ddz = cz - pz;
            shorelines.push({
              distSq: ddx * ddx + ddy * ddy + ddz * ddz,
              feature: {
                key: `shoreline:${bx},${by},${bz}`,
                kind: 'shoreline',
                x: bx,
                y: by,
                z: bz,
                cx,
                cy: sh.cy,
                cz,
                facingYaw: sh.facingYaw,
                height: 1,
                intensity: sh.intensity,
              },
            });
          }
        } else if (liq === 2) {
          const lv = evalLavaVentAt(world, bx, by, bz, id, dim);
          if (lv.valid) {
            const cx = bx + 0.5;
            const cz = bz + 0.5;
            const ddx = cx - px;
            const ddy = lv.cy - py;
            const ddz = cz - pz;
            lavaVents.push({
              distSq: ddx * ddx + ddy * ddy + ddz * ddz,
              feature: {
                key: `lava_vent:${bx},${by},${bz}`,
                kind: 'lava_vent',
                x: bx,
                y: by,
                z: bz,
                cx,
                cy: lv.cy,
                cz,
                facingYaw: lv.facingYaw,
                height: 1,
                intensity: lv.intensity,
              },
            });
          }
        }
      }
    }
  }

  waterfalls.sort(compareScored);
  shorelines.sort(compareScored);
  lavaVents.sort(compareScored);

  const merged: ScoredFeature[] = [];
  const wfN = Math.min(waterfalls.length, cap);
  for (let i = 0; i < wfN; i++) merged.push(waterfalls[i]);

  // Greedy nearest-first horizontal declustering so shoreline ripples & volcanic lava vents
  // distribute organically across pools instead of crowding onto every adjacent voxel
  const keptShore: ScoredFeature[] = [];
  for (let i = 0; i < shorelines.length && keptShore.length < cap; i++) {
    const c = shorelines[i];
    let crowded = false;
    for (let j = 0; j < keptShore.length; j++) {
      const o = keptShore[j].feature;
      if (o.y !== c.feature.y) continue;
      const dx = o.x - c.feature.x;
      const dz = o.z - c.feature.z;
      if (dx * dx + dz * dz < 3.2) {
        crowded = true;
        break;
      }
    }
    if (!crowded) keptShore.push(c);
  }
  for (let i = 0; i < keptShore.length; i++) merged.push(keptShore[i]);

  const keptLava: ScoredFeature[] = [];
  for (let i = 0; i < lavaVents.length && keptLava.length < cap; i++) {
    const c = lavaVents[i];
    let crowded = false;
    for (let j = 0; j < keptLava.length; j++) {
      const o = keptLava[j].feature;
      if (o.y !== c.feature.y) continue;
      const dx = o.x - c.feature.x;
      const dz = o.z - c.feature.z;
      if (dx * dx + dz * dz < 3.9) {
        crowded = true;
        break;
      }
    }
    if (!crowded) keptLava.push(c);
  }
  for (let i = 0; i < keptLava.length; i++) merged.push(keptLava[i]);

  merged.sort(compareScored);
  const out: DetectedLiquidFeature[] = new Array(merged.length);
  for (let i = 0; i < merged.length; i++) out[i] = merged[i].feature;
  return out;
}

// ============================================================================
// 3. Sculpted 3D Geometry Builders (Zero Raw Cube Primitives, >= 12 Vertices)
// ============================================================================

/** Clamps baked vertex colors to <= maxVal so vertexColor * materialColor stays <= LIQUID_VFX_MAX_HDR. */
function clampGeoVertexColors(geo: THREE.BufferGeometry, maxVal = 0.98): THREE.BufferGeometry {
  const col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) return geo;
  const arr = col.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    arr[i] = Number.isFinite(v) ? clamp(v, 0, maxVal) : 0;
  }
  col.needsUpdate = true;
  return geo;
}

/** Attaches cylindrical + height UVs to any lofted dome/shell BufferGeometry for custom GLSL shaders. */
function attachCylindricalUVs(geo: THREE.BufferGeometry, minY: number, maxY: number): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const invSpan = maxY > minY + 1e-4 ? 1 / (maxY - minY) : 1;
  const uvs = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = Math.atan2(x, z) / TAU + 0.5;
    const v = clamp((y - minY) * invSpan, 0, 1);
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Curved foam-ribbon cascade sheet (12 x 18 subdivisions = 247 vertices).
 * Arches smoothly forward from top lip z = +0.52 (v = 1) down to base z = +0.64 (v = 0),
 * with subtle vertical fluting and lateral crown arch so it reads richly from 3/4 angles.
 */
function buildWaterfallCascadeSheetGeo(
  segX: number,
  segY: number,
  topW: number,
  botW: number,
  topZ: number,
  botZ: number,
  archBulge: number,
): THREE.BufferGeometry {
  const cols = segX + 1;
  const rows = segY + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = base pool, 1 = top lip
    const fallT = 1 - v; // 0 at lip, 1 at base
    const width = lerp(topW, botW, Math.pow(fallT, 0.85));
    const baseZ = lerp(topZ, botZ, Math.pow(fallT, 0.72));
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const sx = (u - 0.5) * 2; // -1..1
      const crown = Math.cos(sx * Math.PI * 0.5) * archBulge;
      const flute = Math.sin(u * Math.PI * 5.0) * 0.016 * (0.35 + 0.65 * fallT);
      const idx = iy * cols + ix;
      positions[idx * 3] = sx * width * 0.5;
      positions[idx * 3 + 1] = v;
      positions[idx * 3 + 2] = baseZ + crown + flute;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Lofted scalloped splash mist dome sitting at the waterfall pool base (localY = 0..0.46).
 */
function buildWaterfallMistDomeGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.66, rz: 0.56, frontCrest: 0.05, sideFlare: 0.08 },
    { y: 0.09, rx: 0.64, rz: 0.54, frontCrest: 0.06, sideFlare: 0.10 },
    { y: 0.20, rx: 0.56, rz: 0.47, frontCrest: 0.05, sideFlare: 0.08 },
    { y: 0.31, rx: 0.42, rz: 0.35, frontCrest: 0.04, sideFlare: 0.05 },
    { y: 0.40, rx: 0.24, rz: 0.20, frontCrest: 0.02, sideFlare: 0.03 },
    { y: 0.46, rx: 0.09, rz: 0.08 },
  ];
  const geo = buildLoftedArmorGeo(rings, 10, base, rim, {
    capTop: true,
    capBottom: false,
    aoStrength: 0.16,
    metallicSpec: 0.22,
  });
  clampGeoVertexColors(geo, 0.98);
  return attachCylindricalUVs(geo, 0.0, 0.46);
}

/**
 * Faceted ballistic teardrop splash droplet via `buildLoftedArmorGeo`.
 */
function buildSplashDropletGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.055, rx: 0.014, rz: 0.014 },
    { y: -0.032, rx: 0.040, rz: 0.038, frontCrest: 0.006 },
    { y: 0.004, rx: 0.034, rz: 0.032, frontCrest: 0.005 },
    { y: 0.042, rx: 0.018, rz: 0.017 },
    { y: 0.078, rx: 0.004, rz: 0.004 },
  ];
  const geo = buildLoftedArmorGeo(rings, 6, base, rim, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.15,
    metallicSpec: 0.34,
  });
  return clampGeoVertexColors(geo, 0.98);
}

/**
 * Flat XZ disc (`CircleGeometry` rotated to XZ with clean +Y normals, 34 vertices).
 */
function buildHorizontalDiscGeo(radius: number, segments = 32): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(radius, segments);
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted curved crescent foam lip crest hugging the shoreline bank edge (local -Z)
 * with organic frothy scalloped leading edge and 3D bevel thickness (>= 160 vertices).
 */
function buildShorelineFoamCrestGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const segU = 12;
  const segV = 4;
  const positions: number[] = [];
  const indices: number[] = [];

  const gridCount = (segU + 1) * (segV + 1);
  // Two layers (upper foamy crest + lower grounded skirt) for solid 3D bevel thickness
  for (let layer = 0; layer < 2; layer++) {
    const isTop = layer === 0;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = bank back edge, 1 = waterward frothy lip
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const sx = (u - 0.5) * 2; // -1..1
        const endTaper = Math.cos(sx * Math.PI * 0.5); // 0 at tips, 1 at center
        const scallop = Math.sin(u * Math.PI * 5.0) * 0.022 * v * endTaper;
        const crescentBow = Math.cos(sx * Math.PI * 0.5) * 0.06;
        const bandDepth = 0.035 + 0.11 * endTaper;
        const x = sx * 0.44;
        const z = -0.46 + crescentBow * 0.35 + v * bandDepth + scallop;
        const crownY = Math.sin(v * Math.PI) * 0.018 * (0.35 + 0.65 * endTaper);
        const y = isTop ? 0.004 + crownY : 0.001;
        positions.push(x, y, z);
      }
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + segU + 1;
      const d = c + 1;
      // Upper face (+Y outward)
      indices.push(a, c, b, b, c, d);
      // Lower face (-Y outward)
      const ia = a + gridCount;
      const ib = b + gridCount;
      const ic = c + gridCount;
      const id = d + gridCount;
      indices.push(ia, ib, ic, ib, id, ic);
    }
  }

  // Stitch leading waterward lip and back bank lip
  for (let iu = 0; iu < segU; iu++) {
    const a = iu;
    const b = iu + 1;
    indices.push(a, b, a + gridCount, b, b + gridCount, a + gridCount);
    const fa = segV * (segU + 1) + iu;
    const fb = fa + 1;
    indices.push(fa, fa + gridCount, fb, fb, fa + gridCount, fb + gridCount);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, base, rim, { aoStrength: 0.18, rimStrength: 0.52, metallicSpec: 0.24 });
  return clampGeoVertexColors(geo, 0.98);
}

/**
 * Multi-ring faceted volcanic magma dome with angular basaltic ridges (>= 180 vertices).
 */
function buildVolcanicDomeGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.02, rx: 0.44, rz: 0.42, frontCrest: 0.03, backCrest: 0.03, sideFlare: 0.08 },
    { y: 0.05, rx: 0.41, rz: 0.39, frontCrest: 0.04, backCrest: 0.03, sideFlare: 0.10 },
    { y: 0.13, rx: 0.35, rz: 0.33, frontCrest: 0.04, backCrest: 0.04, sideFlare: 0.08 },
    { y: 0.20, rx: 0.26, rz: 0.25, frontCrest: 0.03, backCrest: 0.02, sideFlare: 0.06 },
    { y: 0.26, rx: 0.15, rz: 0.14, frontCrest: 0.02 },
    { y: 0.30, rx: 0.05, rz: 0.05 },
  ];
  const geo = buildLoftedArmorGeo(rings, 10, base, rim, {
    capTop: true,
    capBottom: false,
    aoStrength: 0.26,
    metallicSpec: 0.28,
  });
  clampGeoVertexColors(geo, 0.98);
  return attachCylindricalUVs(geo, -0.02, 0.30);
}

/**
 * Curved tapered rising volcanic geyser plume funnel (10 x 10 = 121 vertices, >= 64 verts).
 */
function buildLavaGeyserPlumeGeo(): THREE.BufferGeometry {
  const sides = 10;
  const segY = 10;
  const cols = sides + 1;
  const rows = segY + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  const totalH = 1.38;
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    // Narrow volcanic vent throat pinching at v=0.35 then flaring gracefully upward
    const throat = 0.24 - 0.07 * Math.sin(v * Math.PI * 0.85) + 0.16 * Math.pow(v, 1.55);
    const swayX = Math.sin(v * Math.PI * 1.15) * 0.045;
    const swayZ = Math.cos(v * Math.PI * 0.9) * 0.035 - 0.035;
    for (let ix = 0; ix <= sides; ix++) {
      const u = ix / sides;
      const a = u * TAU;
      const flute = 1.0 + Math.sin(a * 5.0 + v * 3.2) * 0.09;
      const rad = throat * flute;
      const idx = iy * cols + ix;
      positions[idx * 3] = swayX + Math.sin(a) * rad;
      positions[idx * 3 + 1] = v * totalH;
      positions[idx * 3 + 2] = swayZ + Math.cos(a) * rad;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < sides; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted 4-sided molten volcanic cinder diamond shard via `buildLoftedArmorGeo` (96 vertices).
 */
function buildCinderDiamondGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.062, rx: 0.005, rz: 0.005 },
    { y: -0.012, rx: 0.034, rz: 0.028, frontCrest: 0.007, sideFlare: 0.14 },
    { y: 0.024, rx: 0.028, rz: 0.024, frontCrest: 0.005, sideFlare: 0.10 },
    { y: 0.074, rx: 0.004, rz: 0.004 },
  ];
  const geo = buildLoftedArmorGeo(rings, 4, base, rim, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.18,
    metallicSpec: 0.36,
  });
  return clampGeoVertexColors(geo, 0.98);
}

// ============================================================================
// 4. Custom GLSL Shaders (NormalBlending Only, Strictly Clamped <= 1.8 HDR)
// ============================================================================

const WATERFALL_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  float fallT = 1.0 - uv.y;
  float billow = sin(uv.y * 11.0 + uTime * 7.2 + uPhase + uv.x * 5.0) * 0.022 * fallT;
  float edgeRipple = cos(uv.y * 16.0 + uTime * 9.5 + uPhase) * 0.012 * (0.25 + 0.75 * fallT);
  pos.z += billow + edgeRipple;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const WATERFALL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform float uHeight;
uniform float uOpacity;
uniform vec3 uCoreDark;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
varying vec2 vUv;

void main() {
  float sideMask = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
  float topSoft = smoothstep(1.0, 0.93, vUv.y);
  float botSoft = smoothstep(0.0, 0.05, vUv.y);

  // Rapid downward-scrolling braided aerated foam ribbons
  float hScale = max(1.0, uHeight * 0.45);
  float y1 = vUv.y * (2.6 * hScale) + uTime * 2.55 + uPhase;
  float y2 = vUv.y * (4.8 * hScale) + uTime * 4.10 - uPhase * 0.7;
  float warp = sin(y1 * 1.4 + vUv.x * 6.2831) * 0.08;
  float xW = vUv.x + warp;

  float strandA = pow(0.5 + 0.5 * sin(xW * 22.0 + sin(y1) * 1.6), 3.0);
  float strandB = pow(0.5 + 0.5 * cos((vUv.x - warp * 0.8) * 34.0 + y2 * 0.65), 4.0);
  float streakBreak = 0.62 + 0.38 * sin(y2 * 1.65 + vUv.x * 10.0);
  float foamRibbons = clamp((strandA * 0.72 + strandB * 0.55) * streakBreak, 0.0, 1.0);

  // Top-lip aeration curl & bright frothy base impact spray
  float lipCurl = smoothstep(0.76, 0.97, vUv.y) * (0.55 + 0.45 * sin(vUv.x * 26.0 + uTime * 5.2 + uPhase));
  float baseSpray = pow(1.0 - smoothstep(0.0, 0.32, vUv.y), 1.65) * (0.72 + 0.28 * sin(vUv.x * 20.0 - uTime * 6.8 + uPhase));
  float centerBody = 0.42 + 0.58 * sin(vUv.x * 3.14159);

  vec3 col = mix(uCoreDark, uPrimaryHdr * 0.92, clamp(foamRibbons * 0.82 + lipCurl * 0.45, 0.0, 1.0));
  col = mix(col, uSecondaryHdr, clamp(baseSpray * 0.88 + lipCurl * 0.55 + strandB * 0.28, 0.0, 1.0));
  col *= (0.82 + 0.20 * clamp(uIntensity, 0.5, 1.4));
  col = min(col, vec3(1.8));

  float alpha = (0.34 * centerBody + foamRibbons * 0.42 + lipCurl * 0.26 + baseSpray * 0.34) * sideMask * topSoft * (0.35 + 0.65 * botSoft) * uOpacity;
  alpha = clamp(alpha, 0.0, 0.92);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const WATERFALL_MIST_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  float swell = sin(uTime * 3.8 + uPhase + uv.x * 12.566) * 0.025 * sin(uv.y * 3.14159);
  pos += normal * swell;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const WATERFALL_MIST_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform vec3 uCoreDark;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
varying vec2 vUv;

void main() {
  float a = vUv.x * 6.283185;
  float swirl1 = 0.5 + 0.5 * sin(a * 5.0 - uTime * 2.6 + vUv.y * 7.0 + uPhase);
  float swirl2 = 0.5 + 0.5 * cos(a * 8.0 + uTime * 3.4 - vUv.y * 9.5 + uPhase * 1.3);
  float froth = clamp(swirl1 * 0.58 + swirl2 * 0.48, 0.0, 1.0);

  float topFade = pow(1.0 - smoothstep(0.18, 0.96, vUv.y), 1.6);
  float botFade = smoothstep(0.0, 0.14, vUv.y);
  float crestGlow = smoothstep(0.45, 0.92, froth);

  vec3 col = mix(uCoreDark * 1.25, uPrimaryHdr * 0.88, froth);
  col = mix(col, uSecondaryHdr * 0.96, crestGlow * 0.72 * (1.0 - vUv.y * 0.4));
  col *= (0.80 + 0.18 * clamp(uIntensity, 0.5, 1.4));
  col = min(col, vec3(1.8));

  float alpha = (0.26 + 0.52 * froth) * topFade * (0.45 + 0.55 * botFade);
  alpha = clamp(alpha, 0.0, 0.82);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const DISC_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SPLASH_RING_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform vec3 uCoreDark;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  float ang = atan(p.y, p.x);

  float rippleCoord = r * 2.75 - uTime * 1.25 + uPhase * 0.31;
  float ringWave = pow(0.5 + 0.5 * sin(rippleCoord * 6.283185), 3.2);
  float secondaryRing = pow(0.5 + 0.5 * sin((r * 4.4 - uTime * 1.9 + uPhase) * 6.283185), 4.5);
  float foamBreakup = 0.68 + 0.32 * sin(ang * 7.0 + uTime * 2.2 + r * 6.0);

  float innerPool = exp(-r * r * 5.2);
  float outerFade = smoothstep(1.0, 0.68, r);
  float innerSoft = smoothstep(0.04, 0.18, r);

  float crest = clamp((ringWave * 0.78 + secondaryRing * 0.44) * foamBreakup * innerSoft + innerPool * 0.65, 0.0, 1.0);
  vec3 col = mix(uCoreDark, uPrimaryHdr * 0.94, crest);
  col = mix(col, uSecondaryHdr * 0.97, clamp(secondaryRing * 0.6 + innerPool * 0.75, 0.0, 1.0));
  col *= (0.82 + 0.18 * clamp(uIntensity, 0.5, 1.4));
  col = min(col, vec3(1.8));

  float alpha = (0.14 * (1.0 - r) + crest * 0.72) * outerFade;
  alpha = clamp(alpha, 0.0, 0.86);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SHORELINE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform vec3 uCoreDark;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  float ang = atan(p.y, p.x);

  // Organic domain-warped lapping water shimmer arcs (soft shoreline swells, never rigid bullseyes)
  float rWarp = r + sin(ang * 3.0 + uPhase) * 0.075 + cos(ang * 5.0 - uTime * 1.1 + uPhase * 0.7) * 0.035;
  float phaseA = fract(rWarp * 1.55 - uTime * 0.42 + uPhase * 0.15915);
  float ringA = exp(-pow((phaseA - 0.52) / 0.17, 2.0));
  float phaseB = fract(rWarp * 1.55 - uTime * 0.42 + uPhase * 0.15915 + 0.48);
  float ringB = exp(-pow((phaseB - 0.52) / 0.19, 2.0)) * 0.48;

  // Fine sunlit aquatic caustic glints & directional arc fade away from solid bank
  float sparkle = pow(0.5 + 0.5 * sin(ang * 7.0 - uTime * 2.1 + r * 6.0 + uPhase), 3.6);
  float bankArc = smoothstep(-0.85, 0.25, -p.y) * 0.72 + 0.28;
  float outerFade = smoothstep(1.0, 0.62, r);
  float centerFade = smoothstep(0.06, 0.28, r);

  float shimmer = clamp((ringA + ringB) * (0.68 + 0.36 * sparkle) * bankArc, 0.0, 1.0);
  float trough = smoothstep(0.84, 0.22, r) * (1.0 - shimmer * 0.6) * bankArc;

  vec3 col = mix(uCoreDark, uPrimaryHdr * 0.88, shimmer);
  col = mix(col, uSecondaryHdr * 0.92, clamp(ringA * sparkle * 0.72, 0.0, 1.0));
  col *= (0.80 + 0.18 * clamp(uIntensity, 0.5, 1.4));
  col = min(col, vec3(1.8));

  float alpha = (trough * 0.14 + shimmer * 0.62) * outerFade * centerFade;
  alpha = clamp(alpha, 0.0, 0.64);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const LAVA_DOME_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uPulse;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  float crown = sin(uv.y * 3.14159);
  float throb = (0.018 + 0.034 * uPulse) * crown * (0.5 + 0.5 * sin(uv.x * 18.849 + uTime * 4.2 + uPhase));
  pos += normal * throb;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const LAVA_DOME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uPulse;
uniform float uIntensity;
uniform vec3 uCoreDark;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
varying vec2 vUv;

void main() {
  float a = vUv.x * 6.283185;
  // Organic domain-warped volcanic basalt crust (~70% dark obsidian rock) split by narrow jagged magma fissures
  float w1 = sin(a * 2.0 + vUv.y * 4.7 + uPhase * 1.3) * 0.55 + cos(a * 5.0 - vUv.y * 3.1 + uPhase) * 0.28;
  float w2 = cos(a * 3.0 - vUv.y * 5.3 + uPhase * 0.7) * 0.48 + sin(a * 7.0 + vUv.y * 2.4 - uTime * 0.35) * 0.22;
  float ridgeA = abs(sin(a * 2.0 + w1 * 1.65 + vUv.y * 3.4 + uPhase));
  float ridgeB = abs(cos(a * 3.0 + w2 * 1.85 - vUv.y * 4.2 + uPhase * 1.9));
  float fissureField = min(ridgeA, ridgeB * 1.18);

  // Narrow jagged incandescent magma seams widening subtly only during cyclic eruption swells
  float crackWidth = 0.065 + 0.075 * uPulse;
  float crackLine = 1.0 - smoothstep(0.012, crackWidth, fissureField);
  float apexVent = smoothstep(0.76, 0.99, vUv.y) * (0.35 + 0.65 * uPulse);
  float molten = clamp(crackLine * (0.72 + 0.32 * uPulse) + apexVent, 0.0, 1.0);

  // Deep charcoal-basalt rock crust with subtle cooling mineral variation
  float rockGrain = 0.72 + 0.28 * sin(a * 9.0 + vUv.y * 14.0 + w1 * 3.0);
  vec3 crust = uCoreDark * (0.62 + 0.32 * rockGrain * (1.0 - vUv.y * 0.35));
  vec3 col = mix(crust, uPrimaryHdr * 0.95, molten);
  col = mix(col, uSecondaryHdr * 0.94, pow(molten, 3.0) * (0.55 + 0.45 * uPulse));
  col *= (0.86 + 0.14 * clamp(uIntensity, 0.5, 1.4));
  col = min(col, vec3(1.8));

  float botBlend = smoothstep(0.0, 0.09, vUv.y);
  float alpha = clamp(0.92 * botBlend + molten * 0.08, 0.0, 0.97);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const LAVA_RING_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uPulse;
uniform float uIntensity;
uniform vec3 uCoreDark;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  float ang = atan(p.y, p.x);

  float waveA = fract(r * 2.4 - uTime * 0.72 + uPhase * 0.15915);
  float ringA = exp(-pow((waveA - 0.48) / 0.16, 2.0));
  float emberSpokes = 0.72 + 0.28 * sin(ang * 6.0 - uTime * 1.8 + r * 5.0);
  float innerHeat = exp(-pow((r - 0.42) / 0.24, 2.0)) * (0.55 + 0.45 * uPulse);

  float outerFade = smoothstep(1.0, 0.70, r);
  float innerCut = smoothstep(0.16, 0.34, r);

  float heat = clamp((ringA * (0.65 + 0.35 * uPulse) + innerHeat * 0.65) * emberSpokes, 0.0, 1.0);
  vec3 col = mix(uCoreDark, uPrimaryHdr * 0.96, heat);
  col = mix(col, uSecondaryHdr * 0.96, pow(heat, 2.4) * (0.6 + 0.4 * uPulse));
  col *= (0.84 + 0.16 * clamp(uIntensity, 0.5, 1.4));
  col = min(col, vec3(1.8));

  float alpha = (0.16 * (1.0 - r) + heat * 0.74) * outerFade * innerCut;
  alpha = clamp(alpha, 0.0, 0.88);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const LAVA_PLUME_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uPulse;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  float wave = sin(uv.y * 7.5 - uTime * 5.4 + uPhase + uv.x * 6.2831) * (0.025 + 0.028 * uPulse) * uv.y;
  pos.x += wave;
  pos.z += cos(uv.y * 6.2 - uTime * 4.6 + uPhase) * 0.022 * uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const LAVA_PLUME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uPulse;
uniform float uIntensity;
uniform vec3 uCoreDark;
uniform vec3 uPrimaryHdr;
uniform vec3 uSecondaryHdr;
varying vec2 vUv;

void main() {
  float a = vUv.x * 6.283185;
  float rise1 = vUv.y * 4.5 - uTime * 2.85 + uPhase;
  float rise2 = vUv.y * 7.2 - uTime * 4.20 - uPhase * 0.6;

  float emberRibbon = pow(0.5 + 0.5 * sin(a * 4.0 + rise1 * 1.4), 2.4);
  float emberRing = pow(0.5 + 0.5 * sin(rise2 * 2.2), 3.0);
  float jet = clamp(emberRibbon * 0.65 + emberRing * 0.52, 0.0, 1.0);

  // Smooth angular-broken power-law top dissolve finishing completely well below vUv.y = 1.0 (zero top rim)
  float wispyTop = 0.72 + 0.14 * sin(a * 3.0 - uTime * 2.2 + uPhase);
  float topFade = pow(clamp(1.0 - smoothstep(0.10, wispyTop, vUv.y), 0.0, 1.0), 2.5);
  float botFade = smoothstep(0.0, 0.12, vUv.y);
  float eruptBoost = 0.42 + 0.58 * uPulse;

  vec3 col = mix(uCoreDark * 1.35, uPrimaryHdr * 0.95, clamp(jet * eruptBoost * 1.15, 0.0, 1.0));
  col = mix(col, uSecondaryHdr * 0.96, pow(jet, 2.2) * (1.0 - vUv.y * 0.65) * eruptBoost);
  col *= (0.84 + 0.16 * clamp(uIntensity, 0.5, 1.4));
  col = min(col, vec3(1.8));

  float alpha = (0.12 + 0.64 * jet) * topFade * botFade * (0.45 + 0.55 * uPulse);
  alpha = clamp(alpha, 0.0, 0.82);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 5. Shader Material Factories (Strict NormalBlending & <= 1.8 Clamping)
// ============================================================================

function makeClampedColor(rgb: readonly [number, number, number], maxVal = LIQUID_VFX_MAX_HDR): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, rgb[0], rgb[1], rgb[2], maxVal);
  return c;
}

function createWaterfallSheetMat(theme: LiquidVfxTheme, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: WATERFALL_VERT,
    fragmentShader: WATERFALL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uIntensity: { value: 1 },
      uHeight: { value: 3 },
      uOpacity: { value: opacity },
      uCoreDark: { value: makeClampedColor(theme.coreDark, 0.35) },
      uPrimaryHdr: { value: makeClampedColor(theme.primaryHdr, LIQUID_VFX_MAX_HDR) },
      uSecondaryHdr: { value: makeClampedColor(theme.secondaryHdr, LIQUID_VFX_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createWaterfallMistMat(theme: LiquidVfxTheme): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: WATERFALL_MIST_VERT,
    fragmentShader: WATERFALL_MIST_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uIntensity: { value: 1 },
      uCoreDark: { value: makeClampedColor(theme.coreDark, 0.35) },
      uPrimaryHdr: { value: makeClampedColor(theme.primaryHdr, LIQUID_VFX_MAX_HDR) },
      uSecondaryHdr: { value: makeClampedColor(theme.secondaryHdr, LIQUID_VFX_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createDiscRingMat(fragShader: string, theme: LiquidVfxTheme, hasPulse: boolean): THREE.ShaderMaterial {
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uPhase: { value: 0 },
    uIntensity: { value: 1 },
    uCoreDark: { value: makeClampedColor(theme.coreDark, 0.35) },
    uPrimaryHdr: { value: makeClampedColor(theme.primaryHdr, LIQUID_VFX_MAX_HDR) },
    uSecondaryHdr: { value: makeClampedColor(theme.secondaryHdr, LIQUID_VFX_MAX_HDR) },
  };
  if (hasPulse) uniforms.uPulse = { value: 0.5 };
  return new THREE.ShaderMaterial({
    vertexShader: DISC_VERT,
    fragmentShader: fragShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createLavaDomeMat(theme: LiquidVfxTheme): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: LAVA_DOME_VERT,
    fragmentShader: LAVA_DOME_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uPulse: { value: 0.5 },
      uIntensity: { value: 1 },
      uCoreDark: { value: makeClampedColor(theme.coreDark, 0.35) },
      uPrimaryHdr: { value: makeClampedColor(theme.primaryHdr, LIQUID_VFX_MAX_HDR) },
      uSecondaryHdr: { value: makeClampedColor(theme.secondaryHdr, LIQUID_VFX_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createLavaPlumeMat(theme: LiquidVfxTheme): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: LAVA_PLUME_VERT,
    fragmentShader: LAVA_PLUME_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uPulse: { value: 0.5 },
      uIntensity: { value: 1 },
      uCoreDark: { value: makeClampedColor(theme.coreDark, 0.35) },
      uPrimaryHdr: { value: makeClampedColor(theme.primaryHdr, LIQUID_VFX_MAX_HDR) },
      uSecondaryHdr: { value: makeClampedColor(theme.secondaryHdr, LIQUID_VFX_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 6. Pooled Slot Types & Shared Asset Bundle
// ============================================================================

interface SharedLiquidAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  waterfallMainGeo: THREE.BufferGeometry;
  waterfallSideGeo: THREE.BufferGeometry;
  waterfallMistGeo: THREE.BufferGeometry;
  waterfallRingGeo: THREE.BufferGeometry;
  dropletGeo: THREE.BufferGeometry;
  shorelineDiscGeo: THREE.BufferGeometry;
  shorelineFoamGeo: THREE.BufferGeometry;
  lavaDomeGeo: THREE.BufferGeometry;
  lavaRingGeo: THREE.BufferGeometry;
  lavaPlumeGeo: THREE.BufferGeometry;
  cinderGeo: THREE.BufferGeometry;
}

interface BaseLiquidSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  cx: number;
  cy: number;
  cz: number;
  facingYaw: number;
  height: number;
  intensity: number;
  phase: number;
  record: DetectedLiquidFeature;
  root: THREE.Group;
}

interface WaterfallSlot extends BaseLiquidSlot {
  cascadePivot: THREE.Group;
  mainSheetMesh: THREE.Mesh;
  leftSprayMesh: THREE.Mesh;
  rightSprayMesh: THREE.Mesh;
  mainSheetMat: THREE.ShaderMaterial;
  sideSprayMat: THREE.ShaderMaterial;
  mistDomeMesh: THREE.Mesh;
  mistDomeMat: THREE.ShaderMaterial;
  splashRingMesh: THREE.Mesh;
  splashRingMat: THREE.ShaderMaterial;
  droplets: THREE.Mesh[];
  dropletMat: THREE.MeshBasicMaterial;
}

interface ShorelineSlot extends BaseLiquidSlot {
  rippleDiscMesh: THREE.Mesh;
  rippleDiscMat: THREE.ShaderMaterial;
  foamCrestMesh: THREE.Mesh;
  foamCrestMat: THREE.MeshBasicMaterial;
}

interface LavaVentSlot extends BaseLiquidSlot {
  domeMesh: THREE.Mesh;
  domeMat: THREE.ShaderMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  plumeMesh: THREE.Mesh;
  plumeMat: THREE.ShaderMaterial;
  cinders: THREE.Mesh[];
  cinderMat: THREE.MeshBasicMaterial;
}

// ============================================================================
// 7. LiquidVfxView Class (Pooled, Zero-Alloc Update, Throttled World Scan)
// ============================================================================

export class LiquidVfxView {
  readonly root: THREE.Group;

  private readonly maxWaterfalls: number;
  private readonly maxShorelines: number;
  private readonly maxLavaVents: number;
  private readonly maxTotal: number;
  private readonly scanRadius: number;
  private readonly scanYRadius: number;
  private readonly scanInterval: number;
  private readonly maxDistSq: number;

  private readonly assets: SharedLiquidAssets;
  private readonly waterfallSlots: WaterfallSlot[];
  private readonly shorelineSlots: ShorelineSlot[];
  private readonly lavaVentSlots: LavaVentSlot[];
  private readonly allSlots: BaseLiquidSlot[];

  // Pre-allocated typed scan buffers (zero per-frame / per-scan heap allocations)
  private readonly candCap: Int32Array;
  private readonly candCount = new Int32Array(KIND_COUNT);
  private readonly candX: Int32Array[];
  private readonly candY: Int32Array[];
  private readonly candZ: Int32Array[];
  private readonly candCy: Float32Array[];
  private readonly candYaw: Float32Array[];
  private readonly candHeight: Uint8Array[];
  private readonly candIntensity: Float32Array[];
  private readonly candDistSq: Float32Array[];
  private readonly mergeCursor = new Int32Array(KIND_COUNT);
  private readonly kindUsed = new Int32Array(KIND_COUNT);

  private readonly activeList: DetectedLiquidFeature[] = [];
  private _activeCount = 0;
  private _visibleCount = 0;

  private hasScanned = false;
  private scanTimer: number;
  private lastScanX = NaN;
  private lastScanY = NaN;
  private lastScanZ = NaN;
  private lastDim = 0;
  private disposed = false;

  // Scratch color reused for clamped tint updates without allocations
  private readonly scratchColor = new THREE.Color();

  constructor(scene?: THREE.Scene, opts: LiquidVfxViewOptions = {}) {
    this.maxWaterfalls = Math.max(0, Math.floor(opts.maxWaterfalls ?? 12));
    this.maxShorelines = Math.max(0, Math.floor(opts.maxShorelines ?? 28));
    this.maxLavaVents = Math.max(0, Math.floor(opts.maxLavaVents ?? 18));
    this.maxTotal = this.maxWaterfalls + this.maxShorelines + this.maxLavaVents;
    this.scanRadius = Math.max(1, Math.floor(opts.scanRadius ?? 24));
    this.scanYRadius = Math.max(1, Math.floor(opts.scanYRadius ?? 12));
    this.scanInterval = Math.max(0.05, opts.scanInterval ?? 0.45);
    const maxDist = Math.max(4, opts.maxDistance ?? 34);
    this.maxDistSq = maxDist * maxDist;
    this.scanTimer = this.scanInterval;

    this.root = new THREE.Group();
    this.root.name = 'liquid_vfx_view';

    this.assets = this.buildSharedAssets();

    this.waterfallSlots = new Array<WaterfallSlot>(this.maxWaterfalls);
    this.shorelineSlots = new Array<ShorelineSlot>(this.maxShorelines);
    this.lavaVentSlots = new Array<LavaVentSlot>(this.maxLavaVents);
    this.allSlots = [];

    for (let i = 0; i < this.maxWaterfalls; i++) {
      const slot = this.createWaterfallSlot(i);
      this.waterfallSlots[i] = slot;
      this.allSlots.push(slot);
    }
    for (let i = 0; i < this.maxShorelines; i++) {
      const slot = this.createShorelineSlot(i);
      this.shorelineSlots[i] = slot;
      this.allSlots.push(slot);
    }
    for (let i = 0; i < this.maxLavaVents; i++) {
      const slot = this.createLavaVentSlot(i);
      this.lavaVentSlots[i] = slot;
      this.allSlots.push(slot);
    }

    // Oversize candidate buffers for shoreline/lava_vent so greedy horizontal declustering
    // can span entire pools/calderas with zero per-frame allocations
    this.candCap = new Int32Array([
      this.maxWaterfalls,
      Math.min(160, Math.max(this.maxShorelines * 4, this.maxShorelines)),
      Math.min(160, Math.max(this.maxLavaVents * 4, this.maxLavaVents)),
    ]);
    this.candX = new Array<Int32Array>(KIND_COUNT);
    this.candY = new Array<Int32Array>(KIND_COUNT);
    this.candZ = new Array<Int32Array>(KIND_COUNT);
    this.candCy = new Array<Float32Array>(KIND_COUNT);
    this.candYaw = new Array<Float32Array>(KIND_COUNT);
    this.candHeight = new Array<Uint8Array>(KIND_COUNT);
    this.candIntensity = new Array<Float32Array>(KIND_COUNT);
    this.candDistSq = new Array<Float32Array>(KIND_COUNT);

    for (let k = 0; k < KIND_COUNT; k++) {
      const cap = this.candCap[k];
      this.candX[k] = new Int32Array(cap);
      this.candY[k] = new Int32Array(cap);
      this.candZ[k] = new Int32Array(cap);
      this.candCy[k] = new Float32Array(cap);
      this.candYaw[k] = new Float32Array(cap);
      this.candHeight[k] = new Uint8Array(cap);
      this.candIntensity[k] = new Float32Array(cap);
      this.candDistSq[k] = new Float32Array(cap);
    }

    if (scene) scene.add(this.root);
  }

  get activeCount(): number {
    return this._activeCount;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  getActiveFeatures(): readonly DetectedLiquidFeature[] {
    return this.activeList;
  }

  setFeatures(features: readonly DetectedLiquidFeature[], dim?: number): void {
    if (this.disposed) return;
    if (dim !== undefined) this.lastDim = dim;
    this.scanTimer = 0;
    this.hasScanned = true;
    this.kindUsed.fill(0);

    let total = 0;
    for (let i = 0; i < features.length && total < this.maxTotal; i++) {
      const f = features[i];
      const kindIdx =
        f.kind === 'waterfall'
          ? KIND_WATERFALL
          : f.kind === 'shoreline'
            ? KIND_SHORELINE
            : f.kind === 'lava_vent'
              ? KIND_LAVA_VENT
              : -1;
      if (kindIdx < 0) continue;

      const slotIdx = this.kindUsed[kindIdx];
      if (slotIdx >= this.candCap[kindIdx]) continue;

      this.kindUsed[kindIdx] = slotIdx + 1;
      const slot = this.assignSlot(
        kindIdx,
        slotIdx,
        f.x,
        f.y,
        f.z,
        f.cy,
        f.facingYaw,
        f.height,
        f.intensity,
        f.key,
      );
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
    world: LiquidWorldReader | null,
    px: number,
    py: number,
    pz: number,
    dim = 0,
  ): void {
    if (this.disposed) return;
    const scanDt = dt > 0 && Number.isFinite(dt) ? Math.min(dt, 10) : 0;
    const safeTime = Number.isFinite(time) ? time : 0;
    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;

    const dimChanged = dim !== this.lastDim;
    if (dimChanged && world === null) {
      this.lastDim = dim;
      this.clear();
    } else if (world !== null) {
      this.scanTimer += scanDt;
      const dx = safePx - this.lastScanX;
      const dy = safePy - this.lastScanY;
      const dz = safePz - this.lastScanZ;
      const movedFar = dx * dx + dy * dy + dz * dz > 12.25; // > 3.5 blocks

      if (!this.hasScanned || dimChanged || movedFar || this.scanTimer >= this.scanInterval) {
        this.scanTimer = 0;
        this.hasScanned = true;
        this.lastScanX = safePx;
        this.lastScanY = safePy;
        this.lastScanZ = safePz;
        this.lastDim = dim;
        this.scanWorldToSlots(world, safePx, safePy, safePz, dim);
      }
    }

    let visible = 0;
    visible += this.updateWaterfallSlots(safeTime, safePx, safePy, safePz);
    visible += this.updateShorelineSlots(safeTime, safePx, safePy, safePz);
    visible += this.updateLavaVentSlots(safeTime, safePx, safePy, safePz);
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
  // Zero-Allocation Throttled World Scanner & 3-Way Nearest Merge
  // ==========================================================================

  private insertCandidate(
    kindIdx: number,
    bx: number,
    by: number,
    bz: number,
    cy: number,
    yaw: number,
    height: number,
    intensity: number,
    distSq: number,
  ): void {
    const cap = this.candCap[kindIdx];
    if (cap <= 0) return;

    const count = this.candCount[kindIdx];
    const dists = this.candDistSq[kindIdx];
    if (count === cap && distSq >= dists[cap - 1]) return;

    const xs = this.candX[kindIdx];
    const ys = this.candY[kindIdx];
    const zs = this.candZ[kindIdx];
    const cys = this.candCy[kindIdx];
    const yaws = this.candYaw[kindIdx];
    const heights = this.candHeight[kindIdx];
    const ints = this.candIntensity[kindIdx];

    let ins = count < cap ? count : cap - 1;
    while (ins > 0 && distSq < dists[ins - 1]) {
      dists[ins] = dists[ins - 1];
      xs[ins] = xs[ins - 1];
      ys[ins] = ys[ins - 1];
      zs[ins] = zs[ins - 1];
      cys[ins] = cys[ins - 1];
      yaws[ins] = yaws[ins - 1];
      heights[ins] = heights[ins - 1];
      ints[ins] = ints[ins - 1];
      ins--;
    }

    dists[ins] = distSq;
    xs[ins] = bx;
    ys[ins] = by;
    zs[ins] = bz;
    cys[ins] = cy;
    yaws[ins] = yaw;
    heights[ins] = height;
    ints[ins] = intensity;
    if (count < cap) this.candCount[kindIdx] = count + 1;
  }

  private scanWorldToSlots(
    world: LiquidWorldReader,
    px: number,
    py: number,
    pz: number,
    dim: number,
  ): void {
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const z0 = Math.floor(pz);
    const r = this.scanRadius;
    const ry = this.scanYRadius;

    this.candCount.fill(0);

    for (let dy = -ry; dy <= ry; dy++) {
      const by = y0 + dy;
      for (let dz = -r; dz <= r; dz++) {
        const bz = z0 + dz;
        for (let dx = -r; dx <= r; dx++) {
          const bx = x0 + dx;
          const id = world.getBlock(bx, by, bz);
          if (id <= 0 || id >= 256) continue;
          const liq = T_LIQUID[id];
          if (liq === 0) continue;

          if (liq === 1) {
            if (this.maxWaterfalls > 0) {
              const wf = evalWaterfallAt(world, bx, by, bz, id);
              if (wf.valid) {
                const cx = bx + 0.5;
                const cz = bz + 0.5;
                const ddx = cx - px;
                const ddy = wf.cy - py;
                const ddz = cz - pz;
                this.insertCandidate(
                  KIND_WATERFALL,
                  bx,
                  by,
                  bz,
                  wf.cy,
                  wf.facingYaw,
                  wf.height,
                  wf.intensity,
                  ddx * ddx + ddy * ddy + ddz * ddz,
                );
                continue;
              }
            }

            if (this.maxShorelines > 0) {
              const sh = evalShorelineAt(world, bx, by, bz, id);
              if (sh.valid) {
                const cx = bx + 0.5;
                const cz = bz + 0.5;
                const ddx = cx - px;
                const ddy = sh.cy - py;
                const ddz = cz - pz;
                this.insertCandidate(
                  KIND_SHORELINE,
                  bx,
                  by,
                  bz,
                  sh.cy,
                  sh.facingYaw,
                  1,
                  sh.intensity,
                  ddx * ddx + ddy * ddy + ddz * ddz,
                );
              }
            }
          } else if (liq === 2 && this.maxLavaVents > 0) {
            const lv = evalLavaVentAt(world, bx, by, bz, id, dim);
            if (lv.valid) {
              const cx = bx + 0.5;
              const cz = bz + 0.5;
              const ddx = cx - px;
              const ddy = lv.cy - py;
              const ddz = cz - pz;
              this.insertCandidate(
                KIND_LAVA_VENT,
                bx,
                by,
                bz,
                lv.cy,
                lv.facingYaw,
                1,
                lv.intensity,
                ddx * ddx + ddy * ddy + ddz * ddz,
              );
            }
          }
        }
      }
    }

    // 3-way nearest-first merge across sorted per-kind buffers
    this.mergeCursor.fill(0);
    this.kindUsed.fill(0);
    let total = 0;

    while (total < this.maxTotal) {
      let bestKind = -1;
      let bestDist = Infinity;
      for (let k = 0; k < KIND_COUNT; k++) {
        const cur = this.mergeCursor[k];
        if (cur < this.candCount[k]) {
          const d = this.candDistSq[k][cur];
          if (d < bestDist) {
            bestDist = d;
            bestKind = k;
          }
        }
      }
      if (bestKind < 0) break;

      const cur = this.mergeCursor[bestKind];
      this.mergeCursor[bestKind] = cur + 1;
      const slotCap =
        bestKind === KIND_WATERFALL
          ? this.maxWaterfalls
          : bestKind === KIND_SHORELINE
            ? this.maxShorelines
            : this.maxLavaVents;
      const slotIdx = this.kindUsed[bestKind];
      if (slotIdx >= slotCap) continue;

      const candBx = this.candX[bestKind][cur];
      const candBy = this.candY[bestKind][cur];
      const candBz = this.candZ[bestKind][cur];

      // Zero-alloc greedy horizontal declustering for shoreline & lava_vent slots
      if (bestKind === KIND_SHORELINE || bestKind === KIND_LAVA_VENT) {
        const minSepSq = bestKind === KIND_SHORELINE ? 3.2 : 3.9;
        const pool = bestKind === KIND_SHORELINE ? this.shorelineSlots : this.lavaVentSlots;
        let crowded = false;
        for (let j = 0; j < slotIdx; j++) {
          const other = pool[j];
          if (other.y !== candBy) continue;
          const dx = other.x - candBx;
          const dz = other.z - candBz;
          if (dx * dx + dz * dz < minSepSq) {
            crowded = true;
            break;
          }
        }
        if (crowded) continue;
      }

      this.kindUsed[bestKind] = slotIdx + 1;

      const slot = this.assignSlot(
        bestKind,
        slotIdx,
        candBx,
        candBy,
        candBz,
        this.candCy[bestKind][cur],
        this.candYaw[bestKind][cur],
        this.candHeight[bestKind][cur],
        this.candIntensity[bestKind][cur],
      );
      this.activeList[total++] = slot.record;
    }

    this.deactivateUnusedSlots();
    this.activeList.length = total;
    this._activeCount = total;
  }

  private deactivateUnusedSlots(): void {
    for (let i = this.kindUsed[KIND_WATERFALL]; i < this.maxWaterfalls; i++) {
      this.waterfallSlots[i].active = false;
      this.waterfallSlots[i].root.visible = false;
    }
    for (let i = this.kindUsed[KIND_SHORELINE]; i < this.maxShorelines; i++) {
      this.shorelineSlots[i].active = false;
      this.shorelineSlots[i].root.visible = false;
    }
    for (let i = this.kindUsed[KIND_LAVA_VENT]; i < this.maxLavaVents; i++) {
      this.lavaVentSlots[i].active = false;
      this.lavaVentSlots[i].root.visible = false;
    }
  }

  private assignSlot(
    kindIdx: number,
    slotIdx: number,
    x: number,
    y: number,
    z: number,
    cy: number,
    facingYaw: number,
    height: number,
    intensity: number,
    existingKey?: string,
  ): BaseLiquidSlot {
    const kind = LIQUID_VFX_KINDS[kindIdx];
    const cx = x + 0.5;
    const cz = z + 0.5;
    const safeHeight = kindIdx === KIND_WATERFALL ? clamp(Math.round(height), 2, MAX_WATERFALL_HEIGHT) : 1;
    const safeIntensity = clamp(Number.isFinite(intensity) ? intensity : 1, 0.5, 1.4);
    const safeYaw = Number.isFinite(facingYaw) ? facingYaw : 0;

    let slot: BaseLiquidSlot;
    if (kindIdx === KIND_WATERFALL) slot = this.waterfallSlots[slotIdx];
    else if (kindIdx === KIND_SHORELINE) slot = this.shorelineSlots[slotIdx];
    else slot = this.lavaVentSlots[slotIdx];

    const sameCoord = slot.active && slot.x === x && slot.y === y && slot.z === z;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.cx = cx;
    slot.cy = cy;
    slot.cz = cz;
    slot.facingYaw = safeYaw;
    slot.height = safeHeight;
    slot.intensity = safeIntensity;
    slot.phase = hash01(x, y, z, 4219 + kindIdx * 977) * TAU;

    const rec = slot.record;
    if (!sameCoord) {
      rec.key = existingKey ?? `${kind}:${x},${y},${z}`;
    }
    rec.kind = kind;
    rec.x = x;
    rec.y = y;
    rec.z = z;
    rec.cx = cx;
    rec.cy = cy;
    rec.cz = cz;
    rec.facingYaw = safeYaw;
    rec.height = safeHeight;
    rec.intensity = safeIntensity;

    slot.root.position.set(cx, cy, cz);
    slot.root.rotation.set(0, safeYaw, 0);

    if (kindIdx === KIND_WATERFALL) {
      const wf = slot as WaterfallSlot;
      wf.cascadePivot.scale.set(1, safeHeight, 1);
      wf.mainSheetMat.uniforms.uPhase.value = wf.phase;
      wf.mainSheetMat.uniforms.uHeight.value = safeHeight;
      wf.mainSheetMat.uniforms.uIntensity.value = safeIntensity;
      wf.sideSprayMat.uniforms.uPhase.value = wf.phase + 1.3;
      wf.sideSprayMat.uniforms.uHeight.value = safeHeight;
      wf.sideSprayMat.uniforms.uIntensity.value = safeIntensity;
      wf.mistDomeMat.uniforms.uPhase.value = wf.phase;
      wf.mistDomeMat.uniforms.uIntensity.value = safeIntensity;
      wf.splashRingMat.uniforms.uPhase.value = wf.phase;
      wf.splashRingMat.uniforms.uIntensity.value = safeIntensity;
    } else if (kindIdx === KIND_SHORELINE) {
      const sh = slot as ShorelineSlot;
      sh.rippleDiscMat.uniforms.uPhase.value = sh.phase;
      sh.rippleDiscMat.uniforms.uIntensity.value = safeIntensity;
    } else {
      const lv = slot as LavaVentSlot;
      lv.domeMat.uniforms.uPhase.value = lv.phase;
      lv.domeMat.uniforms.uIntensity.value = safeIntensity;
      lv.ringMat.uniforms.uPhase.value = lv.phase;
      lv.ringMat.uniforms.uIntensity.value = safeIntensity;
      lv.plumeMat.uniforms.uPhase.value = lv.phase;
      lv.plumeMat.uniforms.uIntensity.value = safeIntensity;
    }

    return slot;
  }

  // ==========================================================================
  // Zero-Allocation Per-Kind Animation Updates
  // ==========================================================================

  private updateWaterfallSlots(time: number, px: number, py: number, pz: number): number {
    let vis = 0;
    const theme = LIQUID_VFX_THEMES.waterfall;
    for (let i = 0; i < this.maxWaterfalls; i++) {
      const s = this.waterfallSlots[i];
      if (!s.active) continue;

      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const ph = s.phase;
      const inten = s.intensity;

      // Update GLSL cascade, mist dome & splash ring uniforms in-place
      s.mainSheetMat.uniforms.uTime.value = time;
      s.sideSprayMat.uniforms.uTime.value = time;
      s.mistDomeMat.uniforms.uTime.value = time;
      s.splashRingMat.uniforms.uTime.value = time;

      // Breathing splash mist dome reacting to cascade impact
      const breath = Math.sin(time * 3.2 + ph);
      const mistXZ = (0.94 + 0.12 * breath) * (0.86 + 0.16 * inten);
      const mistY = (0.92 + 0.16 * Math.cos(time * 2.7 + ph)) * (0.88 + 0.18 * inten);
      s.mistDomeMesh.scale.set(mistXZ, mistY, mistXZ);
      s.mistDomeMesh.rotation.set(0, time * 0.42 + ph, 0);

      // Subtle splash ring scale breath
      const ringScale = (0.94 + 0.10 * Math.sin(time * 2.1 + ph)) * (0.88 + 0.14 * inten);
      s.splashRingMesh.scale.set(ringScale, 1, ringScale);

      // Clamped droplet shimmer color (strictly <= LIQUID_VFX_MAX_HDR)
      const glint = 0.88 + 0.12 * Math.sin(time * 5.6 + ph);
      setClampedRGB(
        this.scratchColor,
        theme.secondaryHdr[0] * glint,
        theme.secondaryHdr[1] * glint,
        theme.secondaryHdr[2] * glint,
        LIQUID_VFX_MAX_HDR,
      );
      s.dropletMat.color.copy(this.scratchColor);

      // 6 ballistic sculpted teardrop droplets arcing upward & outward
      const nDrop = s.droplets.length;
      for (let m = 0; m < nDrop; m++) {
        const drop = s.droplets[m];
        const speed = 0.92 + m * 0.11;
        const u = (time * speed + ph * 0.17 + m / nDrop) % 1;
        const spreadAngle = ((m / (nDrop - 1)) - 0.5) * 1.65 + Math.sin(ph + m * 2.3) * 0.18;
        const reach = (0.42 + 0.28 * ((m * 37) % 5) * 0.25) * (0.85 + 0.20 * inten);
        const peakH = (0.48 + 0.24 * (m % 3) * 0.5) * (0.85 + 0.22 * inten);

        const lx = Math.sin(spreadAngle) * (0.14 + u * reach);
        const ly = 0.08 + 4.0 * peakH * u * (1.0 - u);
        const lz = 0.58 + Math.cos(spreadAngle) * (0.04 + u * reach * 0.85);
        drop.position.set(lx, ly, lz);

        // Pitch droplet along parabolic trajectory tangent
        const vy = 4.0 * peakH * (1.0 - 2.0 * u);
        const pitch = Math.atan2(reach, vy);
        drop.rotation.set(pitch, spreadAngle, 0);

        const sc = Math.max(0.001, Math.sin(u * Math.PI) * (0.82 + 0.28 * (1.0 - u)));
        drop.scale.setScalar(sc);
      }
    }
    return vis;
  }

  private updateShorelineSlots(time: number, px: number, py: number, pz: number): number {
    let vis = 0;
    const theme = LIQUID_VFX_THEMES.shoreline;
    for (let i = 0; i < this.maxShorelines; i++) {
      const s = this.shorelineSlots[i];
      if (!s.active) continue;

      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const ph = s.phase;
      s.rippleDiscMat.uniforms.uTime.value = time;

      // Sculpted bank foam lip crest gently breathing forward & back along bank edge
      const lap = Math.sin(time * 2.15 + ph);
      const lapLift = 0.5 + 0.5 * lap;
      s.foamCrestMesh.position.set(0, 0.003 + 0.008 * lapLift, lap * 0.062);
      s.foamCrestMesh.scale.set(
        0.96 + 0.06 * lapLift,
        0.85 + 0.30 * lapLift,
        0.90 + 0.18 * lapLift,
      );

      // Gentle sunlit foam glint (strictly <= LIQUID_VFX_MAX_HDR)
      const shimmer = 0.80 + 0.18 * lapLift;
      setClampedRGB(
        this.scratchColor,
        theme.secondaryHdr[0] * shimmer,
        theme.secondaryHdr[1] * shimmer,
        theme.secondaryHdr[2] * shimmer,
        LIQUID_VFX_MAX_HDR,
      );
      s.foamCrestMat.color.copy(this.scratchColor);
      s.foamCrestMat.opacity = 0.66 + 0.22 * lapLift;
    }
    return vis;
  }

  private updateLavaVentSlots(time: number, px: number, py: number, pz: number): number {
    let vis = 0;
    const theme = LIQUID_VFX_THEMES.lava_vent;
    for (let i = 0; i < this.maxLavaVents; i++) {
      const s = this.lavaVentSlots[i];
      if (!s.active) continue;

      const ddx = s.cx - px;
      const ddy = s.cy - py;
      const ddz = s.cz - pz;
      const inRange = ddx * ddx + ddy * ddy + ddz * ddz <= this.maxDistSq;
      s.root.visible = inRange;
      if (!inRange) continue;
      vis++;

      const ph = s.phase;
      const inten = s.intensity;

      // Cyclic volcanic pressure build -> sharp eruptive surge -> simmering collapse
      const cycle = ((time * 0.36 + ph * 0.15915) % 1 + 1) % 1;
      let pulse: number;
      if (cycle < 0.42) {
        pulse = smoothstep(0.0, 0.42, cycle) * 0.35;
      } else if (cycle < 0.62) {
        pulse = 0.35 + smoothstep(0.42, 0.62, cycle) * 0.65;
      } else {
        pulse = 1.0 - smoothstep(0.62, 1.0, cycle) * 0.88;
      }

      // Update GLSL dome, ring & plume uniforms in-place
      s.domeMat.uniforms.uTime.value = time;
      s.domeMat.uniforms.uPulse.value = pulse;
      s.ringMat.uniforms.uTime.value = time;
      s.ringMat.uniforms.uPulse.value = pulse;
      s.plumeMat.uniforms.uTime.value = time;
      s.plumeMat.uniforms.uPulse.value = pulse;

      // Bubbling magma dome swell
      const domeXZ = (0.92 + 0.24 * pulse) * (0.88 + 0.14 * inten);
      const domeY = (0.68 + 0.84 * pulse) * (0.88 + 0.16 * inten);
      s.domeMesh.scale.set(domeXZ, domeY, domeXZ);
      s.domeMesh.rotation.set(0, ph + time * 0.14, 0);

      // Basal molten ring pulse
      const ringSc = (0.90 + 0.18 * pulse) * (0.90 + 0.12 * inten);
      s.ringMesh.scale.set(ringSc, 1, ringSc);

      // Rising volcanic geyser plume surging with the eruption swell
      const plumeXZ = (0.82 + 0.30 * pulse) * (0.90 + 0.12 * inten);
      const plumeY = (0.50 + 0.85 * pulse) * inten;
      s.plumeMesh.scale.set(plumeXZ, plumeY, plumeXZ);
      s.plumeMesh.rotation.set(0, time * 0.55 + ph, 0);

      // Clamped incandescent cinder tint (strictly <= LIQUID_VFX_MAX_HDR)
      const hot = 0.78 + 0.22 * pulse;
      setClampedRGB(
        this.scratchColor,
        lerp(theme.primaryHdr[0], theme.secondaryHdr[0], pulse) * hot,
        lerp(theme.primaryHdr[1], theme.secondaryHdr[1], pulse) * hot,
        lerp(theme.primaryHdr[2], theme.secondaryHdr[2], pulse) * hot,
        LIQUID_VFX_MAX_HDR,
      );
      s.cinderMat.color.copy(this.scratchColor);

      // 6 rising sculpted cinder diamonds shooting upward & spiraling during swells
      const nCind = s.cinders.length;
      for (let m = 0; m < nCind; m++) {
        const cind = s.cinders[m];
        const speed = 0.54 + m * 0.08 + pulse * 0.22;
        const u = (time * speed + ph * 0.21 + m / nCind) % 1;
        const ang = time * (2.1 + m * 0.32) + ph + (m / nCind) * TAU;
        const rad = (0.08 + 0.26 * Math.pow(u, 0.78)) * (0.85 + 0.30 * pulse);
        const riseH = (1.18 + 0.56 * pulse) * inten;
        cind.position.set(
          Math.cos(ang) * rad,
          0.14 + u * riseH,
          Math.sin(ang) * rad,
        );
        cind.rotation.set(time * 3.1 + m, ang * 1.4, time * 2.4 - m);
        const sc = Math.max(0.001, Math.sin(u * Math.PI) * (0.68 + 0.45 * pulse));
        cind.scale.setScalar(sc);
      }
    }
    return vis;
  }

  // ==========================================================================
  // Shared Asset Construction & Pooled Slot Factories
  // ==========================================================================

  private trackMat<T extends THREE.Material>(m: T): T {
    this.assets.mats.push(m);
    return m;
  }

  private buildSharedAssets(): SharedLiquidAssets {
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const tg = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };

    const wfTheme = LIQUID_VFX_THEMES.waterfall;
    const shTheme = LIQUID_VFX_THEMES.shoreline;
    const lvTheme = LIQUID_VFX_THEMES.lava_vent;

    // 1. Waterfall geometries
    const waterfallMainGeo = tg(
      buildWaterfallCascadeSheetGeo(12, 18, 0.94, 1.08, 0.52, 0.64, 0.068),
    );
    const waterfallSideGeo = tg(
      buildWaterfallCascadeSheetGeo(6, 12, 0.42, 0.56, 0.0, 0.14, 0.036),
    );
    const waterfallMistGeo = tg(
      buildWaterfallMistDomeGeo(wfTheme.accentBase, wfTheme.accentRim),
    );
    const waterfallRingGeo = tg(buildHorizontalDiscGeo(0.95, 32));
    const dropletGeo = tg(buildSplashDropletGeo(wfTheme.accentBase, wfTheme.accentRim));

    // 2. Shoreline geometries
    const shorelineDiscGeo = tg(buildHorizontalDiscGeo(0.76, 32));
    const shorelineFoamGeo = tg(
      buildShorelineFoamCrestGeo(shTheme.accentBase, shTheme.accentRim),
    );

    // 3. Lava-vent geometries
    const lavaDomeGeo = tg(buildVolcanicDomeGeo(lvTheme.accentBase, lvTheme.accentRim));
    const lavaRingGeo = tg(buildHorizontalDiscGeo(0.72, 32));
    const lavaPlumeGeo = tg(buildLavaGeyserPlumeGeo());
    const cinderGeo = tg(buildCinderDiamondGeo(lvTheme.accentBase, lvTheme.accentRim));

    return {
      geos,
      mats,
      waterfallMainGeo,
      waterfallSideGeo,
      waterfallMistGeo,
      waterfallRingGeo,
      dropletGeo,
      shorelineDiscGeo,
      shorelineFoamGeo,
      lavaDomeGeo,
      lavaRingGeo,
      lavaPlumeGeo,
      cinderGeo,
    };
  }

  private createWaterfallSlot(index: number): WaterfallSlot {
    const a = this.assets;
    const theme = LIQUID_VFX_THEMES.waterfall;

    const root = new THREE.Group();
    root.name = `liquid_waterfall_${index}`;
    root.visible = false;
    this.root.add(root);

    const cascadePivot = new THREE.Group();
    cascadePivot.name = 'waterfall_cascade_pivot';
    root.add(cascadePivot);

    const mainSheetMat = this.trackMat(createWaterfallSheetMat(theme, 0.92));
    const mainSheetMesh = new THREE.Mesh(a.waterfallMainGeo, mainSheetMat);
    mainSheetMesh.name = 'waterfall_cascade_main';
    cascadePivot.add(mainSheetMesh);

    const sideSprayMat = this.trackMat(createWaterfallSheetMat(theme, 0.56));
    const leftSprayMesh = new THREE.Mesh(a.waterfallSideGeo, sideSprayMat);
    leftSprayMesh.name = 'waterfall_spray_left';
    leftSprayMesh.position.set(-0.44, 0, 0.51);
    leftSprayMesh.rotation.set(0, -0.54, 0);
    leftSprayMesh.scale.set(1, 0.96, 1);
    cascadePivot.add(leftSprayMesh);

    const rightSprayMesh = new THREE.Mesh(a.waterfallSideGeo, sideSprayMat);
    rightSprayMesh.name = 'waterfall_spray_right';
    rightSprayMesh.position.set(0.44, 0, 0.51);
    rightSprayMesh.rotation.set(0, 0.54, 0);
    rightSprayMesh.scale.set(1, 0.96, 1);
    cascadePivot.add(rightSprayMesh);

    const mistDomeMat = this.trackMat(createWaterfallMistMat(theme));
    const mistDomeMesh = new THREE.Mesh(a.waterfallMistGeo, mistDomeMat);
    mistDomeMesh.name = 'waterfall_mist_dome';
    mistDomeMesh.position.set(0, 0.0, 0.62);
    root.add(mistDomeMesh);

    const splashRingMat = this.trackMat(createDiscRingMat(SPLASH_RING_FRAG, theme, false));
    const splashRingMesh = new THREE.Mesh(a.waterfallRingGeo, splashRingMat);
    splashRingMesh.name = 'waterfall_splash_ring';
    splashRingMesh.position.set(0, 0.035, 0.62);
    root.add(splashRingMesh);

    const dropletMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(theme.secondaryHdr, LIQUID_VFX_MAX_HDR),
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const droplets: THREE.Mesh[] = [];
    for (let m = 0; m < 6; m++) {
      const drop = new THREE.Mesh(a.dropletGeo, dropletMat);
      drop.name = `waterfall_droplet_${m}`;
      root.add(drop);
      droplets.push(drop);
    }

    return {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0.04,
      cz: 0.5,
      facingYaw: 0,
      height: 2,
      intensity: 1,
      phase: 0,
      record: {
        key: 'waterfall:0,0,0',
        kind: 'waterfall',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0.04,
        cz: 0.5,
        facingYaw: 0,
        height: 2,
        intensity: 1,
      },
      root,
      cascadePivot,
      mainSheetMesh,
      leftSprayMesh,
      rightSprayMesh,
      mainSheetMat,
      sideSprayMat,
      mistDomeMesh,
      mistDomeMat,
      splashRingMesh,
      splashRingMat,
      droplets,
      dropletMat,
    };
  }

  private createShorelineSlot(index: number): ShorelineSlot {
    const a = this.assets;
    const theme = LIQUID_VFX_THEMES.shoreline;

    const root = new THREE.Group();
    root.name = `liquid_shoreline_${index}`;
    root.visible = false;
    this.root.add(root);

    const rippleDiscMat = this.trackMat(createDiscRingMat(SHORELINE_FRAG, theme, false));
    const rippleDiscMesh = new THREE.Mesh(a.shorelineDiscGeo, rippleDiscMat);
    rippleDiscMesh.name = 'shoreline_ripple_disc';
    root.add(rippleDiscMesh);

    const foamCrestMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(theme.secondaryHdr, LIQUID_VFX_MAX_HDR),
        vertexColors: true,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    const foamCrestMesh = new THREE.Mesh(a.shorelineFoamGeo, foamCrestMat);
    foamCrestMesh.name = 'shoreline_foam_crest';
    root.add(foamCrestMesh);

    return {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0.893,
      cz: 0.5,
      facingYaw: 0,
      height: 1,
      intensity: 0.83,
      phase: 0,
      record: {
        key: 'shoreline:0,0,0',
        kind: 'shoreline',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0.893,
        cz: 0.5,
        facingYaw: 0,
        height: 1,
        intensity: 0.83,
      },
      root,
      rippleDiscMesh,
      rippleDiscMat,
      foamCrestMesh,
      foamCrestMat,
    };
  }

  private createLavaVentSlot(index: number): LavaVentSlot {
    const a = this.assets;
    const theme = LIQUID_VFX_THEMES.lava_vent;

    const root = new THREE.Group();
    root.name = `liquid_lava_vent_${index}`;
    root.visible = false;
    this.root.add(root);

    const domeMat = this.trackMat(createLavaDomeMat(theme));
    const domeMesh = new THREE.Mesh(a.lavaDomeGeo, domeMat);
    domeMesh.name = 'lava_vent_dome';
    root.add(domeMesh);

    const ringMat = this.trackMat(createDiscRingMat(LAVA_RING_FRAG, theme, true));
    const ringMesh = new THREE.Mesh(a.lavaRingGeo, ringMat);
    ringMesh.name = 'lava_vent_ring';
    ringMesh.position.set(0, 0.02, 0);
    root.add(ringMesh);

    const plumeMat = this.trackMat(createLavaPlumeMat(theme));
    const plumeMesh = new THREE.Mesh(a.lavaPlumeGeo, plumeMat);
    plumeMesh.name = 'lava_vent_plume';
    plumeMesh.position.set(0, 0.14, 0);
    root.add(plumeMesh);

    const cinderMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(theme.primaryHdr, LIQUID_VFX_MAX_HDR),
        vertexColors: true,
        transparent: true,
        opacity: 0.90,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const cinders: THREE.Mesh[] = [];
    for (let m = 0; m < 6; m++) {
      const cind = new THREE.Mesh(a.cinderGeo, cinderMat);
      cind.name = `lava_vent_cinder_${m}`;
      root.add(cind);
      cinders.push(cind);
    }

    return {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      cx: 0.5,
      cy: 0.887,
      cz: 0.5,
      facingYaw: 0,
      height: 1,
      intensity: 0.85,
      phase: 0,
      record: {
        key: 'lava_vent:0,0,0',
        kind: 'lava_vent',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 0.887,
        cz: 0.5,
        facingYaw: 0,
        height: 1,
        intensity: 0.85,
      },
      root,
      domeMesh,
      domeMat,
      ringMesh,
      ringMat,
      plumeMesh,
      plumeMat,
      cinders,
      cinderMat,
    };
  }
}
