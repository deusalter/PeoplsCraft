// Sculpted 3D Boss Trophy Monuments (`TrophyMonumentsView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and claim-reactive boss memorial
// monuments across PeoplsCraft sanctuary halls (front facing +Z, flush grounding minY = 0.000):
//   1. Solar Seraph Plinth (`solar_seraph_plinth`, dormant 1.45m / claimed 3.35m, ~2.65m W):
//      - Stepped ivory-marble & burnished-gold octagonal memorial plinth (`minY = 0.000`, top-cap
//        linear luma strictly <= 0.642) with fluted marble column waist, proud golden cornice
//        moldings, top solar rune socket, and an engraved bronze front tribute plaque (`z` proud
//        +0.025m) bearing a raised gilded 8-ray sun emblem.
//      - Manifested Trophy (`trophyPivot`): Twin 4-feather tiered swept ivory-marble & gilded
//        seraph-wing reliefs (`|x| = 0.44..1.32m`, `y = 1.50..3.24m`) framing two counter-rotating
//        spiked gilded sunburst halo medallions (`sunHaloOuterPivot`, `sunHaloInnerPivot` at
//        `y = 2.42m`), a faceted Dawn-Crystal core (`dawnCrystalPivot`, <= 1.76 HDR), and a soft
//        `SOLAR_HALO_FRAG` dawn corona (NormalBlending, depthWrite: false, <= 1.76 HDR).
//   2. Glacial Sovereign Plinth (`glacial_sovereign_plinth`, dormant 1.45m / claimed 3.75m, ~2.35m W):
//      - Beveled dark-granite & hammered-silver octagonal pedestal (`minY = 0.000`) flanked by four
//        grounded sculpted frost-crystal buttresses, silver inlay trim bands, top cryo-sapphire
//        rune socket, and a proud silver-framed front tribute plaque.
//      - Manifested Trophy (`trophyPivot`): Towering ceremonial Royal-Sapphire & Frosted-Silver
//        Sovereign Ice-Halberd (`halberdPivot`, `y = 1.25..3.74m`, regal -4 deg tilt) with fluted
//        silver polearm shaft, gilded grip bands, ornate crescent sapphire-ice axe blade, curved
//        back-fluke spike, and soaring crystalline spearhead tip (<= 1.76 HDR cryo-edge glint);
//        encircled by a rotating 6-sided beveled hammered-silver & sapphire hexagonal frost-crown
//        (`frostCrownPivot` at `y = 2.18m`, `r = 0.62m`), cryo-aurora shimmer ring
//        (`GLACIAL_CROWN_FRAG`), and 6 orbiting diamond frost motes (`frostMotesPivot`).
//   3. Tempest Dragon Plinth (`tempest_dragon_plinth`, dormant 1.45m / claimed 3.30m, ~2.75m W):
//      - Stepped weathered-slate & forged-bronze memorial base (`minY = 0.000`) with bolted bronze
//        corner brackets, carved storm-cloud relief frieze, top storm-rune socket, and an engraved
//        forged-bronze front tribute plaque.
//      - Manifested Trophy (`trophyPivot`): Twin massive curving bone-ivory & bronze-banded ribbed
//        dragon-horn relics sweeping outward and upward (`|x| = 0.48..1.36m`, `y = 1.40..3.26m`)
//        around a levitating faceted cobalt-sapphire & bronze-caged Storm-Sphere core
//        (`stormSpherePivot` at `y = 2.38m`, <= 1.78 HDR), ringed by crackling electric-cyan arc
//        bands (`TEMPEST_ARC_FRAG`, NormalBlending, depthWrite: false, <= 1.78 HDR) and rotating
//        sculpted bronze wind-vanes (`windVanePivot`).
//   4. Nightlord Eclipse Plinth (`nightlord_eclipse_plinth`, dormant 1.50m / claimed 3.45m, ~2.65m W):
//      - Stepped obsidian-basalt altar plinth (`minY = 0.000`) etched with proud glowing gold-and-
//        amethyst inlaid runes (<= 1.74 HDR) and a dark-gold front memorial plaque.
//      - Manifested Trophy (`trophyPivot`): Four inward-curving jagged pitch-obsidian & gold-banded
//        containment talons (`y = 1.30..3.44m`) bowing outward with generous clearance (>= 0.50m)
//        around a levitating fractured Dark-Sun Eclipse Sphere (`darkSunPivot` at `y = 2.42m`)
//        sculpted from tectonic obsidian plates split by blazing golden-amethyst fracture veins,
//        framed by a razor-thin crimson-amethyst & gold eclipse corona ring (`ECLIPSE_CORONA_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.78 HDR) and 8 slowly orbiting obsidian & gold ash
//        shards (`ashShardRingPivot` at `r = 0.88m`).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed & swept geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`TROPHY_MONUMENTS_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`, uniforms.
//   - Architectural vertex-baker (`bakeArchitecturalGeo` / `enforceTopCapLuminanceGuard` /
//     `enforceIsotropicLuminanceGuard`): attenuates upward-facing rim lighting by
//     `(1 - ny * ny * 0.85)`, decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps all baked channels
//     `<= 0.90`, enforces linear luminance `<= 0.642` for `ny > 0.5` on static plinths AND on ALL
//     vertices of every articulated/rotating non-emissive trophy mesh.
//   - Zero per-frame heap allocations inside `syncMonuments`, `setMonument`, `removeMonument`,
//     `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type TrophyMonumentKind =
  | 'solar_seraph_plinth'
  | 'glacial_sovereign_plinth'
  | 'tempest_dragon_plinth'
  | 'nightlord_eclipse_plinth';

export const TROPHY_MONUMENTS_MAX_HDR = 1.8;
export const TROPHY_MONUMENTS_PROXIMITY_RADIUS = 9.0;
export const TROPHY_MONUMENTS_DEFAULT_POOL_SIZE = 16;
export const TROPHY_MONUMENTS_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const TROPHY_MONUMENTS_MAX_VERT_COLOR = 0.9;

export const TROPHY_MONUMENT_KINDS: readonly TrophyMonumentKind[] = [
  'solar_seraph_plinth',
  'glacial_sovereign_plinth',
  'tempest_dragon_plinth',
  'nightlord_eclipse_plinth',
] as const;

export interface TrophyMonumentSpec {
  readonly kind: TrophyMonumentKind;
  readonly label: string;
  readonly bossTitle: string;
  readonly relicName: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeightDormant: number;
  readonly approxHeightClaimed: number;
  readonly dormantHeight: number;
  readonly claimedHeight: number;
  readonly maxHdr: number;
}

export const TROPHY_MONUMENT_SPECS: Readonly<Record<TrophyMonumentKind, TrophyMonumentSpec>> = {
  solar_seraph_plinth: {
    kind: 'solar_seraph_plinth',
    label: 'Solar Seraph Plinth',
    bossTitle: 'Solar Seraph',
    relicName: 'Winged Sun-Crest',
    footprintRadius: 1.35,
    approxWidth: 2.65,
    approxHeightDormant: 1.45,
    approxHeightClaimed: 3.35,
    dormantHeight: 1.45,
    claimedHeight: 3.35,
    maxHdr: 1.76,
  },
  glacial_sovereign_plinth: {
    kind: 'glacial_sovereign_plinth',
    label: 'Glacial Sovereign Plinth',
    bossTitle: 'Glacial Sovereign',
    relicName: 'Crowned Ice-Halberd',
    footprintRadius: 1.35,
    approxWidth: 2.35,
    approxHeightDormant: 1.45,
    approxHeightClaimed: 3.75,
    dormantHeight: 1.45,
    claimedHeight: 3.75,
    maxHdr: 1.76,
  },
  tempest_dragon_plinth: {
    kind: 'tempest_dragon_plinth',
    label: 'Tempest Dragon Plinth',
    bossTitle: 'Tempest Dragon',
    relicName: 'Coiled Storm-Horn',
    footprintRadius: 1.4,
    approxWidth: 2.75,
    approxHeightDormant: 1.45,
    approxHeightClaimed: 3.3,
    dormantHeight: 1.45,
    claimedHeight: 3.3,
    maxHdr: 1.78,
  },
  nightlord_eclipse_plinth: {
    kind: 'nightlord_eclipse_plinth',
    label: 'Nightlord Eclipse Plinth',
    bossTitle: 'Kāla-Nāśa',
    relicName: 'Fractured Dark-Sun Relic',
    footprintRadius: 1.45,
    approxWidth: 2.65,
    approxHeightDormant: 1.5,
    approxHeightClaimed: 3.45,
    dormantHeight: 1.5,
    claimedHeight: 3.45,
    maxHdr: 1.78,
  },
};

export interface TrophyMonumentInstance {
  id: string;
  kind: TrophyMonumentKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  claimed?: boolean;
  claimProgress?: number; // optional 0..1 continuous claim progress
  snapClaim?: boolean;
}

export interface TrophyMonumentsViewOptions {
  maxMonuments?: number; // default 16, clamped [0, 64]
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly <= 0.65 linear luminance
const FROST_MOTE_COUNT = 6;
const ASH_SHARD_COUNT = 8;

const SOLAR_MAX_HDR = 1.76;
const GLACIAL_MAX_HDR = 1.76;
const TEMPEST_MAX_HDR = 1.78;
const NIGHTLORD_MAX_HDR = 1.78;
const NIGHTLORD_RUNE_MAX_HDR = 1.74;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'solar_seraph_plinth':
      return 0;
    case 'glacial_sovereign_plinth':
      return 1;
    case 'tempest_dragon_plinth':
      return 2;
    case 'nightlord_eclipse_plinth':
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

function resolveTargetClaim(entry: TrophyMonumentInstance): number {
  if (typeof entry.claimProgress === 'number' && Number.isFinite(entry.claimProgress)) {
    return clamp(entry.claimProgress, 0, 1);
  }
  if (typeof entry.claimed === 'boolean') {
    return entry.claimed ? 1.0 : 0.0;
  }
  return 1.0;
}

function easeOutBack(t: number): number {
  const u = clamp(t, 0, 1);
  const c1 = 1.45;
  const c3 = c1 + 1;
  const inv = u - 1;
  return 1 + c3 * inv * inv * inv + c1 * inv * inv;
}

// ============================================================================
// 3. Dark-Fantasy Memorial Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // Solar Seraph Plinth (Ivory Marble, Burnished Gold & Engraved Bronze)
  ivoryMarble: { base: [0.64, 0.61, 0.55], rim: [0.8, 0.77, 0.7], ao: 0.28, spec: 0.22, rimStr: 0.36 },
  ivoryFluted: { base: [0.54, 0.51, 0.46], rim: [0.74, 0.7, 0.62], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  marbleBase: { base: [0.44, 0.42, 0.39], rim: [0.66, 0.62, 0.56], ao: 0.34, spec: 0.18, rimStr: 0.38 },
  burnishedGold: { base: [0.74, 0.56, 0.2], rim: [0.88, 0.74, 0.4], ao: 0.2, spec: 0.5, rimStr: 0.46 },
  sunGoldDark: { base: [0.56, 0.41, 0.15], rim: [0.78, 0.62, 0.32], ao: 0.24, spec: 0.44, rimStr: 0.44 },
  plaqueBronze: { base: [0.46, 0.31, 0.16], rim: [0.72, 0.54, 0.3], ao: 0.28, spec: 0.4, rimStr: 0.42 },
  plaqueRecess: { base: [0.24, 0.17, 0.1], rim: [0.48, 0.34, 0.2], ao: 0.36, spec: 0.26, rimStr: 0.36 },
  wingFeatherIvory: { base: [0.62, 0.59, 0.54], rim: [0.8, 0.76, 0.68], ao: 0.26, spec: 0.26, rimStr: 0.4 },

  // Glacial Sovereign Plinth (Dark Granite, Hammered Silver & Royal Sapphire Ice)
  darkGranite: { base: [0.2, 0.22, 0.27], rim: [0.44, 0.5, 0.62], ao: 0.34, spec: 0.2, rimStr: 0.44 },
  graniteMid: { base: [0.28, 0.31, 0.37], rim: [0.52, 0.58, 0.7], ao: 0.32, spec: 0.22, rimStr: 0.44 },
  hammeredSilver: { base: [0.54, 0.6, 0.68], rim: [0.76, 0.84, 0.92], ao: 0.22, spec: 0.52, rimStr: 0.48 },
  frostedSilver: { base: [0.42, 0.49, 0.58], rim: [0.68, 0.78, 0.88], ao: 0.26, spec: 0.46, rimStr: 0.46 },
  royalSapphire: { base: [0.16, 0.38, 0.68], rim: [0.46, 0.74, 0.94], ao: 0.22, spec: 0.54, rimStr: 0.52 },
  frostCrystal: { base: [0.28, 0.52, 0.72], rim: [0.58, 0.82, 0.94], ao: 0.24, spec: 0.46, rimStr: 0.5 },
  silverPlaqueBg: { base: [0.15, 0.2, 0.28], rim: [0.4, 0.52, 0.68], ao: 0.34, spec: 0.32, rimStr: 0.42 },

  // Tempest Dragon Plinth (Weathered Slate, Forged Bronze, Bone Ivory & Cobalt Storm)
  weatheredSlate: { base: [0.24, 0.27, 0.31], rim: [0.46, 0.52, 0.6], ao: 0.34, spec: 0.18, rimStr: 0.42 },
  slateCarved: { base: [0.31, 0.35, 0.4], rim: [0.54, 0.6, 0.68], ao: 0.32, spec: 0.2, rimStr: 0.42 },
  forgedBronze: { base: [0.58, 0.4, 0.19], rim: [0.82, 0.62, 0.34], ao: 0.24, spec: 0.48, rimStr: 0.46 },
  bronzeDark: { base: [0.38, 0.27, 0.14], rim: [0.64, 0.48, 0.28], ao: 0.3, spec: 0.4, rimStr: 0.42 },
  dragonBone: { base: [0.6, 0.56, 0.47], rim: [0.78, 0.74, 0.62], ao: 0.28, spec: 0.22, rimStr: 0.38 },
  dragonBoneRib: { base: [0.46, 0.42, 0.34], rim: [0.68, 0.62, 0.5], ao: 0.34, spec: 0.18, rimStr: 0.38 },
  stormTealMetal: { base: [0.16, 0.36, 0.48], rim: [0.4, 0.7, 0.84], ao: 0.26, spec: 0.46, rimStr: 0.48 },

  // Nightlord Eclipse Plinth (Obsidian Basalt, Pitch Obsidian & Dark Burnished Gold)
  obsidianBasalt: { base: [0.16, 0.14, 0.21], rim: [0.4, 0.34, 0.56], ao: 0.34, spec: 0.28, rimStr: 0.48 },
  obsidianPitch: { base: [0.1, 0.08, 0.14], rim: [0.38, 0.26, 0.58], ao: 0.32, spec: 0.42, rimStr: 0.54 },
  obsidianVoidPlate: { base: [0.08, 0.06, 0.11], rim: [0.46, 0.24, 0.52], ao: 0.3, spec: 0.48, rimStr: 0.56 },
  eclipseGold: { base: [0.68, 0.5, 0.18], rim: [0.86, 0.68, 0.34], ao: 0.22, spec: 0.5, rimStr: 0.46 },
  darkGoldPlaque: { base: [0.22, 0.16, 0.14], rim: [0.54, 0.38, 0.22], ao: 0.34, spec: 0.34, rimStr: 0.4 },
} as const satisfies Record<string, MatTone>;

// ============================================================================
// 4. Shared Scratch Objects & Architectural Vertex-Baker (World-Space Guarded)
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

interface ArchBakeOpts {
  keyDir?: readonly [number, number, number];
  aoStrength?: number;
  rimPower?: number;
  rimStrength?: number;
  metallicSpec?: number;
  decodeSrgb?: boolean;
  isotropicGuard?: boolean;
}

/**
 * World-space isotropic linear luminance guard for ALL articulated / rotating non-emissive
 * trophy meshes: clamps every channel `<= TROPHY_MONUMENTS_MAX_VERT_COLOR` (0.90) AND enforces
 * linear luminance `0.2126*r + 0.7152*g + 0.0722*b <= maxLuma` (`0.642`, strictly `< 0.65`)
 * on EVERY vertex regardless of local normal so ANY world-space rotation guarantees
 * `worldNormal.y > 0.5 => luma <= 0.65`.
 */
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, TROPHY_MONUMENTS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, TROPHY_MONUMENTS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, TROPHY_MONUMENTS_MAX_VERT_COLOR) : 0;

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

/**
 * Static top-cap linear luminance & max vertex-color guard for grounded plinth meshes:
 * clamps every baked channel `<= TROPHY_MONUMENTS_MAX_VERT_COLOR` (0.90), and for every
 * vertex with `ny > 0.5` enforces linear luminance `<= 0.642` (strictly `< 0.65`).
 */
function enforceTopCapLuminanceGuard(
  geo: THREE.BufferGeometry,
  isotropic = false,
): THREE.BufferGeometry {
  if (isotropic) return enforceIsotropicLuminanceGuard(geo, TOP_CAP_LUMA_CAP);

  const nAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!nAttr || !cAttr) return geo;

  const nArr = nAttr.array as Float32Array;
  const cArr = cAttr.array as Float32Array;
  const count = cAttr.count;
  let modified = false;

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, TROPHY_MONUMENTS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, TROPHY_MONUMENTS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, TROPHY_MONUMENTS_MAX_VERT_COLOR) : 0;

    const ny = nArr[o + 1];
    if (ny > 0.5) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (luma > TOP_CAP_LUMA_CAP) {
        const sc = TOP_CAP_LUMA_CAP / luma;
        r *= sc;
        g *= sc;
        b *= sc;
        modified = true;
      }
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

/**
 * Architectural Vertex-Baker:
 * Bakes directional key light + hemisphere fill + vertical ambient occlusion + grazing rim
 * into linear vertex colors, attenuating upward-facing rim by `(1 - ny * ny * 0.85)`,
 * decoding sRGB->linear (`Math.pow(c, 2.2)`), clamping every channel `<= 0.90`, and enforcing
 * linear luma `<= 0.642` for `ny > 0.5` (or every vertex when `isotropicGuard = true`).
 */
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
  const isotropicGuard = opts.isotropicGuard ?? false;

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

    // Attenuate upward-facing rim lighting by `(1 - ny * ny * 0.85)`
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * horizRimAtten;

    const specAtten = lerp(1.0, 0.38, clamp(ny * ny, 0, 1) * (1 - clamp(metallicSpec, 0, 0.6)));
    const spec =
      Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 11) * metallicSpec * specAtten;

    const lit = diffuse * ao;
    const rRaw = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.36 + base[0] * 0.64), 0, 1);
    const gRaw = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.36 + base[1] * 0.64), 0, 1);
    const bRaw = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.36 + base[2] * 0.64), 0, 1);

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, TROPHY_MONUMENTS_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, TROPHY_MONUMENTS_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, TROPHY_MONUMENTS_MAX_VERT_COLOR);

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
  isotropicGuard = false,
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz);
  if (clampFloor) clampGeoMinY(rawGeo, 0);
  const nonIdx = ensureNonIndexedValid(rawGeo);
  const baked = bakeArchitecturalGeo(nonIdx, tone.base, tone.rim, {
    aoStrength: tone.ao,
    metallicSpec: tone.spec,
    rimStrength: tone.rimStr,
    isotropicGuard,
  });
  parts.push(baked);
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
    const face = smoothstep(
      -0.35,
      0.9,
      Math.abs(nz) * 0.5 + Math.max(0, ny) * 0.4 + Math.abs(nx) * 0.3,
    );
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, TROPHY_MONUMENTS_MAX_VERT_COLOR);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, TROPHY_MONUMENTS_MAX_VERT_COLOR);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, TROPHY_MONUMENTS_MAX_VERT_COLOR);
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
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz);
  parts.push(bakeLuminousGeo(rawGeo, coreTone, edgeTone));
}

function mergeSculptedGeos(
  parts: THREE.BufferGeometry[],
  applyTopCapGuard = true,
  isotropicGuard = false,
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
      col.fill(0.42, off * 3, (off + count) * 3);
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
  sanitizePositionsAndNormals(merged);
  if (applyTopCapGuard) enforceTopCapLuminanceGuard(merged, isotropicGuard);
  return merged;
}

// ============================================================================
// 5. Sculpted Procedural Geometry Builders (Zero Cubic Primitives)
// ============================================================================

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

/**
 * Lofts an 8-edge chamfered plaque/molding/bracket/buttress with beveled top and bottom lips
 * (base flush at y = 0, top at y = height).
 */
function buildRawChamferedBlock(
  width: number,
  height: number,
  depth: number,
  bevel: number,
  opts: {
    topTaperX?: number;
    topTaperZ?: number;
    topOffsetX?: number;
    topOffsetZ?: number;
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
  const topOffX = opts.topOffsetX ?? 0;
  const topOffZ = opts.topOffsetZ ?? 0;

  const profileY = [0, bY, height - bY, height];
  const insetXZ = [b * 0.44, 0, 0, b * 0.52];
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
    const ox = lerp(0, topOffX, t);
    const oz = lerp(0, topOffZ, t);
    const xOut = Math.max(0.002, hw * tx - ins);
    const zOut = Math.max(0.002, hd * tz - ins);
    const bx = Math.min(b, xOut * 0.44);
    const bz = Math.min(b, zOut * 0.44);
    const xIn = Math.max(0.001, xOut - bx);
    const zIn = Math.max(0.001, zOut - bz);

    const ringPts: readonly [number, number][] = [
      [ox - xIn, oz + zOut],
      [ox + xIn, oz + zOut],
      [ox + xOut, oz + zIn],
      [ox + xOut, oz - zIn],
      [ox + xIn, oz - zOut],
      [ox - xIn, oz - zOut],
      [ox - xOut, oz - zIn],
      [ox - xOut, oz + zIn],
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
  pos.push(topOffX, height, topOffZ);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sweeps a faceted circular/ribbed tube along any 3D polyline using parallel-transport frames
 * (for curved ribbed dragon horns, scrolls, and ornament rings).
 */
function buildRawCurvedTube(
  points: readonly (readonly [number, number, number])[],
  radii: number | readonly number[],
  radialSegs = 10,
  capEnds = true,
): THREE.BufferGeometry {
  const nPts = points.length;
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
      const useY = Math.abs(ty) < 0.85;
      const refX = useY ? 0 : 1;
      const refY = useY ? 1 : 0;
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
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    }

    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;

    const rad = typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)];

    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * TAU;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad;
      pos.push(p[0] + nx * ca + bx * sa, p[1] + ny * ca + by * sa, p[2] + nz * ca + bz * sa);
    }
  }

  for (let i = 0; i < nPts - 1; i++) {
    const rowA = i * radialSegs;
    const rowB = (i + 1) * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  if (capEnds && nPts >= 2) {
    const startC = pos.length / 3;
    pos.push(points[0][0], points[0][1], points[0][2]);
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      idx.push(startC, sn, s);
    }
    const endC = pos.length / 3;
    const lastRow = (nPts - 1) * radialSegs;
    pos.push(points[nPts - 1][0], points[nPts - 1][1], points[nPts - 1][2]);
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      idx.push(endC, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sweeps a beveled diamond/octagonal blade or rib cross-section along any 3D polyline
 * (for seraph wing feathers, inward-curving obsidian talons, halberd crescents & wind-vanes).
 */
function buildRawSweptRib(
  points: readonly (readonly [number, number, number])[],
  halfWidths: readonly number[],
  halfThicknesses: readonly number[],
  opts: { capEnds?: boolean; bevelRatio?: number; refAxis?: readonly [number, number, number] } = {},
): THREE.BufferGeometry {
  const nPts = points.length;
  const capEnds = opts.capEnds ?? true;
  const bev = opts.bevelRatio ?? 0.34;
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

/**
 * Faceted beveled torus ring in XZ plane (for sunburst halos, rune sockets & meridian cages).
 */
function buildRawFacetedRing(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  yScale = 1.0,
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
  return ensureNonIndexedValid(indexed);
}

/**
 * Faceted bipyramid crystal / diamond mote / ash shard / sunburst spike.
 */
function buildRawBipyramid(
  rx: number,
  rz: number,
  topH: number,
  botH: number,
  sides = 8,
): THREE.BufferGeometry {
  return buildRawTurnedLoft(
    [
      { y: -botH, rx: 0.002, rz: 0.002 },
      { y: -botH * 0.34, rx: rx * 0.84, rz: rz * 0.84 },
      { y: 0, rx, rz },
      { y: topH * 0.34, rx: rx * 0.84, rz: rz * 0.84 },
      { y: topH, rx: 0.002, rz: 0.002 },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

/**
 * Faceted geodesic-like sphere built via smooth turned loft (for Storm-Sphere core & Dark-Sun core).
 */
function buildRawFacetedSphere(
  radius: number,
  latSegs = 8,
  lonSegs = 12,
): THREE.BufferGeometry {
  const rings: TurnedRing[] = [];
  for (let i = 0; i <= latSegs; i++) {
    const t = i / latSegs;
    const phi = (t - 0.5) * Math.PI;
    const y = Math.sin(phi) * radius;
    const r = Math.max(0.002, Math.cos(phi) * radius);
    rings.push({ y, rx: r, rz: r });
  }
  return buildRawTurnedLoft(rings, lonSegs, { capTop: true, capBottom: true });
}

/**
 * Sculpted curved beveled plate patch on a sphere octant (for Fractured Dark-Sun tectonic shell
 * plates separated by recessed glowing fracture seams).
 */
function buildRawSphereShellPlate(
  innerR: number,
  outerR: number,
  thetaMin: number,
  thetaMax: number,
  phiMin: number,
  phiMax: number,
  segU = 4,
  segV = 4,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const stride = segU + 1;

  // Outer surface vertices
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const phi = lerp(phiMin, phiMax, v);
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const th = lerp(thetaMin, thetaMax, u);
      const edgeTaper =
        (iu === 0 || iu === segU || iv === 0 || iv === segV) ? 0.985 : 1.0;
      const r = outerR * edgeTaper;
      pos.push(Math.sin(th) * cp * r, sp * r, Math.cos(th) * cp * r);
    }
  }

  // Inner surface vertices
  const innerBase = pos.length / 3;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const phi = lerp(phiMin, phiMax, v);
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const th = lerp(thetaMin, thetaMax, u);
      pos.push(Math.sin(th) * cp * innerR, sp * innerR, Math.cos(th) * cp * innerR);
    }
  }

  // Outer face
  for (let iv = 0; iv < segV; iv++) {
    const a = iv * stride;
    const b = (iv + 1) * stride;
    for (let iu = 0; iu < segU; iu++) {
      idx.push(a + iu, a + iu + 1, b + iu);
      idx.push(a + iu + 1, b + iu + 1, b + iu);
    }
  }

  // Inner face (reversed)
  for (let iv = 0; iv < segV; iv++) {
    const a = innerBase + iv * stride;
    const b = innerBase + (iv + 1) * stride;
    for (let iu = 0; iu < segU; iu++) {
      idx.push(a + iu, b + iu, a + iu + 1);
      idx.push(a + iu + 1, b + iu, b + iu + 1);
    }
  }

  // Side walls around the 4 plate edges
  for (let iu = 0; iu < segU; iu++) {
    // Bottom edge (iv = 0)
    const o0 = iu;
    const o1 = iu + 1;
    const i0 = innerBase + iu;
    const i1 = innerBase + iu + 1;
    idx.push(o0, i0, o1, o1, i0, i1);
    // Top edge (iv = segV)
    const topOff = segV * stride;
    const to0 = topOff + iu;
    const to1 = topOff + iu + 1;
    const ti0 = innerBase + topOff + iu;
    const ti1 = innerBase + topOff + iu + 1;
    idx.push(to0, to1, ti0, to1, ti1, ti0);
  }
  for (let iv = 0; iv < segV; iv++) {
    // Left edge (iu = 0)
    const o0 = iv * stride;
    const o1 = (iv + 1) * stride;
    const i0 = innerBase + o0;
    const i1 = innerBase + o1;
    idx.push(o0, o1, i0, o1, i1, i0);
    // Right edge (iu = segU)
    const ro0 = iv * stride + segU;
    const ro1 = (iv + 1) * stride + segU;
    const ri0 = innerBase + ro0;
    const ri1 = innerBase + ro1;
    idx.push(ro0, ri0, ro1, ro1, ri0, ri1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped circular disc in XY plane (`uv` centered at `(0.5, 0.5)`, `r` in `[0..0.5]`,
 * pure `position + uv + normal`, WebGL2 safe).
 */
function buildUvDiscGeo(radius: number, radialSegs = 36, rings = 6): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  pos.push(0, 0, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const f = r / rings;
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(ca * radius * f, sa * radius * f, 0);
      uvs.push(0.5 + ca * 0.5 * f, 0.5 + sa * 0.5 * f);
    }
  }

  for (let s = 0; s < radialSegs; s++) {
    const sn = (s + 1) % radialSegs;
    idx.push(0, 1 + s, 1 + sn);
  }
  for (let r = 1; r < rings; r++) {
    const rowA = 1 + (r - 1) * radialSegs;
    const rowB = 1 + r * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped annular ring in XY plane (`uv.x` = angle `0..1`, `uv.y` = radial `0` inner -> `1` outer;
 * pure `position + uv + normal`, WebGL2 safe).
 */
function buildUvAnnulusGeo(
  innerR: number,
  outerR: number,
  radialSegs = 48,
  ringSteps = 4,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = radialSegs + 1;

  for (let r = 0; r <= ringSteps; r++) {
    const v = r / ringSteps;
    const rad = lerp(innerR, outerR, v);
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const a = u * TAU;
      pos.push(Math.cos(a) * rad, Math.sin(a) * rad, 0);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < ringSteps; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < radialSegs; s++) {
      idx.push(rowA + s, rowB + s, rowA + s + 1);
      idx.push(rowA + s + 1, rowB + s, rowB + s + 1);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped open cylindrical electric arc band (`uv.x` around circumference, `uv.y` bottom->top;
 * pure `position + uv + normal`, WebGL2 safe).
 */
function buildUvArcBandGeo(
  radius: number,
  height: number,
  radialSegs = 40,
  heightSegs = 4,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = radialSegs + 1;
  const halfH = height * 0.5;

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = lerp(-halfH, halfH, v);
    const bulge = 1 + 0.08 * Math.sin(v * Math.PI);
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const a = u * TAU;
      pos.push(Math.cos(a) * radius * bulge, y, Math.sin(a) * radius * bulge);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    const rowA = iy * stride;
    const rowB = (iy + 1) * stride;
    for (let s = 0; s < radialSegs; s++) {
      idx.push(rowA + s, rowA + s + 1, rowB + s);
      idx.push(rowA + s + 1, rowB + s + 1, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

// ============================================================================
// 6. Custom WebGL2-Safe GLSL Shaders (NormalBlending, HDR strictly <= 1.80)
// ============================================================================

const TROPHY_UV_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Solar Seraph Dawn Corona Shader (soft golden-amber sunburst aura behind Dawn-Crystal, <= 1.76 HDR)
const SOLAR_HALO_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uClaim;
uniform vec3 uCoreGold;
uniform vec3 uRimAmber;
varying vec2 vUv;

void main() {
  float k = clamp(uClaim, 0.0, 1.0);
  if (k < 0.02) discard;

  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 0.99) discard;

  float ang = atan(p.y, p.x);
  float t = uTime * 1.15 + uPhase;

  float rayA = 0.55 + 0.45 * sin(ang * 12.0 + t * 1.2);
  float rayB = 0.55 + 0.45 * cos(ang * 8.0 - t * 0.85);
  float rays = pow(clamp(rayA * 0.62 + rayB * 0.38, 0.0, 1.0), 1.6);

  float innerGlow = exp(-r * r * 7.2);
  float haloRing = exp(-pow((r - 0.54) * 7.5, 2.0)) * (0.62 + 0.38 * rays);
  float outerFade = (1.0 - smoothstep(0.68, 0.98, r));
  float rayMask = rays * (1.0 - smoothstep(0.28, 0.96, r)) * smoothstep(0.12, 0.34, r) * 0.48;

  float energy = clamp((innerGlow * 0.88 + haloRing * 0.72 + rayMask) * outerFade, 0.0, 1.0);
  if (energy < 0.025) discard;

  float pulse = 0.9 + 0.1 * sin(uTime * 2.8 + uPhase);
  vec3 col = mix(uRimAmber, uCoreGold, clamp(innerGlow * 0.82 + haloRing * 0.35, 0.0, 1.0));
  col *= (0.62 + 0.38 * k) * pulse;
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.52 + 0.24 * k), 0.0, 0.74);
  gl_FragColor = vec4(col, alpha);
}
`;

// Glacial Sovereign Hex Frost-Crown Shimmer Ring Shader (<= 1.76 HDR)
const GLACIAL_CROWN_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uClaim;
uniform vec3 uDeepFrost;
uniform vec3 uCryoGlint;
varying vec2 vUv;

void main() {
  float k = clamp(uClaim, 0.0, 1.0);
  if (k < 0.02) discard;

  float u = vUv.x;
  float v = vUv.y;
  float ang = u * 6.2831853;
  float t = uTime * 1.45 + uPhase;

  float hexWave = 0.55 + 0.45 * cos(ang * 6.0 - t * 0.9);
  float sparkle = pow(0.5 + 0.5 * sin(ang * 18.0 + t * 2.2 + v * 5.0), 3.0);
  float radialSoft = sin(clamp(v, 0.0, 1.0) * 3.14159265);
  float band = pow(radialSoft, 1.45) * (0.42 + 0.58 * hexWave);
  if (band < 0.03) discard;

  vec3 col = mix(uDeepFrost, uCryoGlint, clamp(hexWave * 0.65 + sparkle * 0.55, 0.0, 1.0));
  col *= (0.62 + 0.38 * k) * (0.92 + 0.08 * sin(uTime * 3.1 + uPhase));
  col = min(col, vec3(1.8));

  float alpha = clamp(band * (0.44 + 0.26 * k), 0.0, 0.68);
  gl_FragColor = vec4(col, alpha);
}
`;

// Tempest Dragon Crackling Electric-Cyan Arc Band Shader (<= 1.78 HDR)
const TEMPEST_ARC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uClaim;
uniform vec3 uStormCobalt;
uniform vec3 uArcCyan;
varying vec2 vUv;

void main() {
  float k = clamp(uClaim, 0.0, 1.0);
  if (k < 0.02) discard;

  float u = vUv.x;
  float v = vUv.y;
  float t = uTime * 5.8 + uPhase;

  // Dual crackling jagged plasma paths circling the storm sphere
  float jagA = 0.5
    + 0.22 * sin(u * 25.1327 + t * 1.35)
    + 0.11 * sin(u * 56.5486 - t * 2.4)
    + 0.06 * cos(u * 94.2477 + t * 3.7);
  float jagB = 0.5
    + 0.20 * cos(u * 18.8495 - t * 1.7)
    + 0.10 * sin(u * 43.9822 + t * 2.9);

  float dA = abs(v - clamp(jagA, 0.14, 0.86));
  float dB = abs(v - clamp(jagB, 0.16, 0.84));
  float boltA = 1.0 - smoothstep(0.018, 0.095, dA);
  float boltB = (1.0 - smoothstep(0.014, 0.078, dB)) * 0.72;
  float halo = (1.0 - smoothstep(0.05, 0.32, min(dA, dB))) * 0.34;

  float pulse = 0.62 + 0.38 * sin(u * 12.5663 - t * 2.1);
  float edgeFade = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.86, 1.0, v));
  float arc = clamp((boltA + boltB + halo) * edgeFade * (0.72 + 0.28 * pulse), 0.0, 1.0);
  if (arc < 0.04) discard;

  vec3 col = mix(uStormCobalt, uArcCyan, clamp(boltA * 0.92 + boltB * 0.65, 0.0, 1.0));
  col *= (0.68 + 0.32 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(arc * (0.58 + 0.3 * k), 0.0, 0.86);
  gl_FragColor = vec4(col, alpha);
}
`;

// Nightlord Fractured Dark-Sun Razor-Thin Eclipse Corona Ring Shader (<= 1.78 HDR)
const ECLIPSE_CORONA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uClaim;
uniform vec3 uEclipseGold;
uniform vec3 uCrimsonAmethyst;
varying vec2 vUv;

void main() {
  float k = clamp(uClaim, 0.0, 1.0);
  if (k < 0.02) discard;

  float u = vUv.x;
  float v = vUv.y; // 0 = inner obsidian edge, 1 = outer corona tip
  float ang = u * 6.2831853;
  float t = uTime * 1.4 + uPhase;

  // Razor-thin blazing solar-eclipse gold rim hugging the pitch-obsidian sphere edge
  float innerRim = exp(-pow(v * 8.2, 2.0));

  // Swirling crimson-amethyst prominence tendrils flaring outward
  float w1 = 0.5 + 0.5 * sin(ang * 7.0 - t * 1.3 + v * 4.5);
  float w2 = 0.5 + 0.5 * cos(ang * 13.0 + t * 1.8 - v * 6.0);
  float prominence = pow(clamp(w1 * 0.58 + w2 * 0.42, 0.0, 1.0), 1.85);
  float flareEnvelope = (1.0 - smoothstep(0.14, 0.96, v + (0.45 - prominence) * 0.42)) * smoothstep(0.0, 0.06, v);

  float energy = clamp(innerRim * 1.05 + flareEnvelope * (0.34 + 0.66 * prominence), 0.0, 1.0);
  if (energy < 0.03) discard;

  float breath = 0.9 + 0.1 * sin(uTime * 2.5 + uPhase);
  vec3 col = mix(uCrimsonAmethyst, uEclipseGold, clamp(innerRim * 0.95 + (1.0 - v) * 0.25, 0.0, 1.0));
  col *= (0.64 + 0.36 * k) * breath;
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.56 + 0.3 * k), 0.0, 0.86);
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 7. Shared Monument Helpers (Engraved Front Tribute Plaque & Stepped Bases)
// ============================================================================

function appendFrontTributePlaque(
  parts: THREE.BufferGeometry[],
  centerY: number,
  frontZ: number,
  frameTone: MatTone,
  recessTone: MatTone,
  emblemTone: MatTone,
  emblemStyle: 'sun' | 'frost' | 'storm' | 'eclipse',
): void {
  // Proud chamfered metal frame seated +0.025m proud of plinth front face (zero z-clipping)
  placeTonePart(parts, buildRawChamferedBlock(0.56, 0.42, 0.052, 0.016), frameTone, 0, centerY - 0.21, frontZ + 0.026);
  // Inner recessed dark tablet face
  placeTonePart(parts, buildRawChamferedBlock(0.46, 0.32, 0.024, 0.008), recessTone, 0, centerY - 0.16, frontZ + 0.048);

  // Corner brass/silver/gold rivet studs
  const rx = 0.225;
  const ry = 0.155;
  for (let sx = -1; sx <= 1; sx += 2) {
    for (let sy = -1; sy <= 1; sy += 2) {
      placeTonePart(
        parts,
        buildRawBipyramid(0.016, 0.016, 0.018, 0.01, 6),
        emblemTone,
        sx * rx,
        centerY + sy * ry,
        frontZ + 0.056,
        Math.PI * 0.5,
      );
    }
  }

  // Embossed horizontal inscription bars on lower half of plaque
  placeTonePart(parts, buildRawChamferedBlock(0.32, 0.022, 0.016, 0.004), emblemTone, 0, centerY - 0.068, frontZ + 0.062);
  placeTonePart(parts, buildRawChamferedBlock(0.24, 0.018, 0.016, 0.004), emblemTone, 0, centerY - 0.108, frontZ + 0.062);

  // Raised boss crest emblem on upper half of plaque
  const embY = centerY + 0.052;
  const embZ = frontZ + 0.064;
  if (emblemStyle === 'sun') {
    placeTonePart(parts, buildRawFacetedRing(0.052, 0.01, 6, 12, 1.0), emblemTone, 0, embY, embZ, Math.PI * 0.5);
    placeTonePart(parts, buildRawBipyramid(0.028, 0.028, 0.016, 0.012, 8), emblemTone, 0, embY, embZ + 0.005, Math.PI * 0.5);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      placeTonePart(
        parts,
        buildRawBipyramid(0.009, 0.009, 0.036, 0.01, 4),
        emblemTone,
        Math.cos(a) * 0.072,
        embY + Math.sin(a) * 0.072,
        embZ,
        0,
        0,
        a - Math.PI * 0.5,
      );
    }
  } else if (emblemStyle === 'frost') {
    placeTonePart(parts, buildRawBipyramid(0.044, 0.016, 0.088, 0.088, 6), emblemTone, 0, embY, embZ);
    placeTonePart(parts, buildRawBipyramid(0.036, 0.014, 0.072, 0.072, 6), emblemTone, 0, embY, embZ, 0, 0, Math.PI / 3);
    placeTonePart(parts, buildRawBipyramid(0.036, 0.014, 0.072, 0.072, 6), emblemTone, 0, embY, embZ, 0, 0, -Math.PI / 3);
  } else if (emblemStyle === 'storm') {
    // Coiled twin dragon-horn emblem
    for (let s = -1; s <= 1; s += 2) {
      const hornPts: [number, number, number][] = [
        [s * 0.018, embY - 0.045, embZ],
        [s * 0.068, embY - 0.015, embZ + 0.004],
        [s * 0.084, embY + 0.038, embZ + 0.004],
        [s * 0.048, embY + 0.076, embZ],
      ];
      placeTonePart(parts, buildRawCurvedTube(hornPts, [0.016, 0.014, 0.011, 0.005], 6), emblemTone);
    }
    placeTonePart(parts, buildRawBipyramid(0.026, 0.014, 0.036, 0.036, 6), emblemTone, 0, embY + 0.012, embZ + 0.004);
  } else {
    // Fractured eclipse ring + obsidian crescent emblem
    placeTonePart(parts, buildRawFacetedRing(0.064, 0.012, 6, 14, 1.0), emblemTone, 0, embY, embZ, Math.PI * 0.5);
    placeTonePart(parts, buildRawBipyramid(0.042, 0.042, 0.016, 0.012, 8), recessTone, 0, embY, embZ + 0.004, Math.PI * 0.5);
    placeTonePart(parts, buildRawChamferedBlock(0.012, 0.11, 0.018, 0.003), emblemTone, 0, embY - 0.055, embZ + 0.01, 0, 0, 0.24);
  }
}

// ============================================================================
// 8. Per-Monument Sculpted Geometry Builders
// ============================================================================

interface SolarSeraphGeos {
  plinthStatic: THREE.BufferGeometry;
  plinthRuneGlow: THREE.BufferGeometry;
  wingsStatic: THREE.BufferGeometry;
  sunHaloOuterStatic: THREE.BufferGeometry;
  sunHaloInnerStatic: THREE.BufferGeometry;
  dawnCrystalStatic: THREE.BufferGeometry;
  dawnCrystalGlow: THREE.BufferGeometry;
  solarCoronaGeo: THREE.BufferGeometry;
}

function buildSolarSeraphGeos(): SolarSeraphGeos {
  const plinthParts: THREE.BufferGeometry[] = [];
  const plinthGlowParts: THREE.BufferGeometry[] = [];

  // 1. Stepped ivory-marble & burnished-gold octagonal plinth (`minY = 0.000`, top = `1.45m`)
  // Grounded lowest octagonal plinth step (`y = 0.000..0.18m`, r = 1.12m)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.12 },
        { y: 0.14, rx: 1.1 },
        { y: 0.18, rx: 1.04 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.marbleBase,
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
  // Gold step trim molding (`y = 0.17..0.21m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.17, rx: 1.045 },
        { y: 0.19, rx: 1.06 },
        { y: 0.21, rx: 0.96 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.burnishedGold,
  );
  // Second marble dais tier (`y = 0.20..0.38m`, r = 0.95 -> 0.82m)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.2, rx: 0.95 },
        { y: 0.34, rx: 0.92 },
        { y: 0.38, rx: 0.82 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.ivoryMarble,
  );
  // Burnished-gold plinth collar base (`y = 0.37..0.46m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.37, rx: 0.82 },
        { y: 0.41, rx: 0.84 },
        { y: 0.46, rx: 0.72 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.burnishedGold,
  );
  // Fluted ivory-marble octagonal column waist (`y = 0.45..1.14m`, 16-lobe architectural fluting)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.45, rx: 0.68, fluteAmp: 0.02 },
        { y: 0.54, rx: 0.62, fluteAmp: 0.045 },
        { y: 0.8, rx: 0.6, fluteAmp: 0.05 },
        { y: 1.06, rx: 0.62, fluteAmp: 0.045 },
        { y: 1.14, rx: 0.67, fluteAmp: 0.02 },
      ],
      32,
      { fluteLobes: 16, angleOffset: Math.PI / 8 },
    ),
    TONE.ivoryFluted,
  );
  // 8 vertical burnished-gold corner pilasters framing the fluted waist
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const rad = 0.635;
    placeTonePart(
      plinthParts,
      buildRawChamferedBlock(0.085, 0.7, 0.075, 0.02, { bottomTaperX: 1.12, topTaperX: 1.12 }),
      TONE.sunGoldDark,
      Math.sin(a) * rad,
      0.45,
      Math.cos(a) * rad,
      0,
      a,
      0,
    );
  }
  // Proud stepped burnished-gold cornice & ivory altar crown (`y = 1.13..1.45m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 1.13, rx: 0.68 },
        { y: 1.19, rx: 0.8 },
        { y: 1.24, rx: 0.85 },
        { y: 1.29, rx: 0.83 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.burnishedGold,
  );
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 1.28, rx: 0.82 },
        { y: 1.38, rx: 0.84 },
        { y: 1.43, rx: 0.78 },
        { y: 1.45, rx: 0.72 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.ivoryMarble,
  );
  // Gold top socket rim (`y = 1.42..1.45m`)
  placeTonePart(
    plinthParts,
    buildRawFacetedRing(0.46, 0.028, 6, 16, 0.7),
    TONE.burnishedGold,
    0,
    1.432,
    0,
  );

  // Engraved front bronze tribute plaque (`z` proud at `+0.60m` of front octagon face at `z ~ 0.57m`)
  appendFrontTributePlaque(
    plinthParts,
    0.79,
    0.585,
    TONE.plaqueBronze,
    TONE.plaqueRecess,
    TONE.burnishedGold,
    'sun',
  );

  // Top solar rune socket luminous ring & 8 inlaid dawn rays (`y = 1.43..1.455m`)
  placeLuminousPart(
    plinthGlowParts,
    buildRawFacetedRing(0.36, 0.018, 6, 20, 0.55),
    [0.88, 0.72, 0.3],
    [0.72, 0.44, 0.14],
    0,
    1.444,
    0,
  );
  placeLuminousPart(
    plinthGlowParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.22 },
        { y: 0.014, rx: 0.18 },
      ],
      12,
    ),
    [0.88, 0.76, 0.34],
    [0.74, 0.46, 0.14],
    0,
    1.438,
    0,
  );

  // 2. Twin Sculpted Gilded Seraph-Wing Reliefs (inside `trophyPivot` at `y = 1.42m`, isotropic luma!)
  const wingParts: THREE.BufferGeometry[] = [];
  // Central sculpted gold cradle pedestal mounting both wings cleanly to plinth socket (`localY = 0.0..0.34m`)
  placeTonePart(
    wingParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.36, rz: 0.24 },
        { y: 0.08, rx: 0.32, rz: 0.2 },
        { y: 0.18, rx: 0.24, rz: 0.16 },
        { y: 0.26, rx: 0.38, rz: 0.14 },
      ],
      12,
    ),
    TONE.burnishedGold,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Swept horizontal shoulder arch connecting left & right wing roots
  const archPts: [number, number, number][] = [
    [-0.52, 0.34, -0.05],
    [-0.3, 0.24, -0.02],
    [0, 0.19, 0.0],
    [0.3, 0.24, -0.02],
    [0.52, 0.34, -0.05],
  ];
  placeTonePart(
    wingParts,
    buildRawSweptRib(archPts, [0.065, 0.075, 0.082, 0.075, 0.065], [0.045, 0.05, 0.055, 0.05, 0.045]),
    TONE.burnishedGold,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );

  // 4-feather tiered swept ivory-marble & burnished-gold wings on Left (-1) and Right (+1)
  // Carefully sculpted to frame the sunburst halo (`r = 0.72m` at `localY = 1.00m`) with clean daylight gap!
  const featherTiers: readonly {
    pts: readonly (readonly [number, number, number])[];
    w: readonly number[];
    t: readonly number[];
    goldRib: boolean;
  }[] = [
    // Tier 1: Tall sweeping uppermost pinion feather (reaches x = 1.32m, localY = 1.82m -> worldY = 3.24m)
    {
      pts: [
        [0.48, 0.34, -0.05],
        [0.84, 0.64, -0.08],
        [1.14, 1.12, -0.12],
        [1.31, 1.54, -0.16],
        [1.24, 1.82, -0.18],
      ],
      w: [0.085, 0.115, 0.11, 0.075, 0.016],
      t: [0.042, 0.046, 0.04, 0.028, 0.01],
      goldRib: true,
    },
    // Tier 2: Secondary long sweeping feather
    {
      pts: [
        [0.46, 0.3, -0.06],
        [0.82, 0.5, -0.09],
        [1.12, 0.88, -0.13],
        [1.26, 1.24, -0.16],
        [1.18, 1.46, -0.18],
      ],
      w: [0.078, 0.105, 0.098, 0.068, 0.015],
      t: [0.038, 0.042, 0.036, 0.026, 0.009],
      goldRib: false,
    },
    // Tier 3: Mid-wing layered feather
    {
      pts: [
        [0.44, 0.25, -0.07],
        [0.78, 0.38, -0.1],
        [1.04, 0.66, -0.13],
        [1.15, 0.96, -0.16],
        [1.06, 1.12, -0.17],
      ],
      w: [0.07, 0.095, 0.088, 0.06, 0.014],
      t: [0.034, 0.038, 0.032, 0.022, 0.008],
      goldRib: false,
    },
    // Tier 4: Lower covert feather sweeping cleanly outward above plinth cornice
    {
      pts: [
        [0.42, 0.21, -0.08],
        [0.72, 0.26, -0.1],
        [0.94, 0.44, -0.13],
        [1.02, 0.66, -0.15],
        [0.94, 0.78, -0.16],
      ],
      w: [0.062, 0.084, 0.076, 0.052, 0.012],
      t: [0.03, 0.034, 0.028, 0.02, 0.008],
      goldRib: false,
    },
  ];

  for (let side = -1; side <= 1; side += 2) {
    // Gilded wing-shoulder pauldron crest
    placeTonePart(
      wingParts,
      buildRawBipyramid(0.11, 0.08, 0.18, 0.1, 6),
      TONE.burnishedGold,
      side * 0.5,
      0.34,
      -0.05,
      0,
      0,
      -side * 0.55,
      1,
      1,
      1,
      false,
      true,
    );

    for (let f = 0; f < featherTiers.length; f++) {
      const tier = featherTiers[f];
      const mirroredPts: [number, number, number][] = [];
      const ribPts: [number, number, number][] = [];
      for (let p = 0; p < tier.pts.length; p++) {
        const [px, py, pz] = tier.pts[p];
        mirroredPts.push([side * px, py, pz]);
        ribPts.push([side * px, py + 0.012, pz + 0.026]);
      }
      // Ivory-marble sculpted feather blade
      placeTonePart(
        wingParts,
        buildRawSweptRib(mirroredPts, tier.w, tier.t, { refAxis: [0, 0, 1], bevelRatio: 0.42 }),
        f === 0 ? TONE.wingFeatherIvory : TONE.ivoryFluted,
        0,
        0,
        0,
        0,
        0,
        0,
        1,
        1,
        1,
        false,
        true,
      );
      // Raised burnished-gold feather spine trim along every tier
      const spineW = tier.w.map((v) => v * (tier.goldRib ? 0.34 : 0.24));
      const spineT = tier.t.map((v) => v * 0.55);
      placeTonePart(
        wingParts,
        buildRawSweptRib(ribPts, spineW, spineT, { refAxis: [0, 0, 1], bevelRatio: 0.36 }),
        TONE.burnishedGold,
        0,
        0,
        0,
        0,
        0,
        0,
        1,
        1,
        1,
        false,
        true,
      );
    }
  }

  // 3. Outer Counter-Rotating Spiked Sunburst Halo (`sunHaloOuterPivot` at `localY = 1.00m`, isotropic!)
  const outerHaloParts: THREE.BufferGeometry[] = [];
  // Main beveled halo ring in XY plane (`r = 0.64m`)
  placeTonePart(
    outerHaloParts,
    buildRawFacetedRing(0.64, 0.036, 6, 28, 0.82),
    TONE.burnishedGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Secondary inner filigree rim
  placeTonePart(
    outerHaloParts,
    buildRawFacetedRing(0.585, 0.016, 6, 24, 0.9),
    TONE.sunGoldDark,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // 12 alternating long & short faceted sunburst rays (outermost tips reach r = 0.89m -> worldY = 3.31m!)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const isMajor = i % 2 === 0;
    const baseR = 0.65;
    const rayLen = isMajor ? 0.24 : 0.14;
    const rayW = isMajor ? 0.044 : 0.028;
    placeTonePart(
      outerHaloParts,
      buildRawBipyramid(rayW, 0.022, rayLen, 0.045, 4),
      isMajor ? TONE.burnishedGold : TONE.sunGoldDark,
      Math.cos(a) * baseR,
      Math.sin(a) * baseR,
      0,
      0,
      0,
      a - Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }

  // 4. Inner Counter-Rotating Sunburst Halo (`sunHaloInnerPivot`, `r = 0.45m`, isotropic!)
  const innerHaloParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    innerHaloParts,
    buildRawFacetedRing(0.45, 0.028, 6, 24, 0.85),
    TONE.burnishedGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // 8 inward & outward golden filigree spikes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    placeTonePart(
      innerHaloParts,
      buildRawBipyramid(0.024, 0.018, 0.095, 0.085, 4),
      TONE.sunGoldDark,
      Math.cos(a) * 0.44,
      Math.sin(a) * 0.44,
      0,
      0,
      0,
      a - Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }

  // 5. Central Faceted Dawn-Crystal Core (`dawnCrystalPivot` at `localY = 1.00m`)
  const crystalStaticParts: THREE.BufferGeometry[] = [];
  const crystalGlowParts: THREE.BufferGeometry[] = [];
  // Sculpted gilded equatorial bezel & 4 clasping prongs around the Dawn-Crystal (isotropic!)
  placeTonePart(
    crystalStaticParts,
    buildRawFacetedRing(0.215, 0.018, 6, 16, 0.9),
    TONE.burnishedGold,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const prongPts: [number, number, number][] = [
      [Math.cos(a) * 0.16, -0.15, Math.sin(a) * 0.16],
      [Math.cos(a) * 0.225, 0.0, Math.sin(a) * 0.225],
      [Math.cos(a) * 0.16, 0.15, Math.sin(a) * 0.16],
    ];
    placeTonePart(
      crystalStaticParts,
      buildRawSweptRib(prongPts, [0.016, 0.022, 0.016], [0.012, 0.016, 0.012]),
      TONE.burnishedGold,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // Faceted 8-sided luminous Dawn-Crystal bipyramid core
  placeLuminousPart(
    crystalGlowParts,
    buildRawBipyramid(0.185, 0.185, 0.28, 0.28, 8),
    [0.88, 0.78, 0.42],
    [0.82, 0.48, 0.12],
  );

  return {
    plinthStatic: mergeSculptedGeos(plinthParts, true, false),
    plinthRuneGlow: mergeSculptedGeos(plinthGlowParts, false, false),
    wingsStatic: mergeSculptedGeos(wingParts, true, true),
    sunHaloOuterStatic: mergeSculptedGeos(outerHaloParts, true, true),
    sunHaloInnerStatic: mergeSculptedGeos(innerHaloParts, true, true),
    dawnCrystalStatic: mergeSculptedGeos(crystalStaticParts, true, true),
    dawnCrystalGlow: mergeSculptedGeos(crystalGlowParts, false, false),
    solarCoronaGeo: buildUvDiscGeo(0.84, 36, 6),
  };
}

interface GlacialSovereignGeos {
  plinthStatic: THREE.BufferGeometry;
  plinthRuneGlow: THREE.BufferGeometry;
  halberdStatic: THREE.BufferGeometry;
  halberdGlow: THREE.BufferGeometry;
  frostCrownStatic: THREE.BufferGeometry;
  frostCrownGlow: THREE.BufferGeometry;
  frostAuraRingGeo: THREE.BufferGeometry;
  frostMoteGeo: THREE.BufferGeometry;
}

function buildGlacialSovereignGeos(): GlacialSovereignGeos {
  const plinthParts: THREE.BufferGeometry[] = [];
  const plinthGlowParts: THREE.BufferGeometry[] = [];

  // 1. Beveled dark-granite & hammered-silver octagonal pedestal (`minY = 0.000`, top = `1.45m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.06 },
        { y: 0.16, rx: 1.02 },
        { y: 0.22, rx: 0.92 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.darkGranite,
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
  // Hammered-silver inlay step band (`y = 0.21..0.26m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.21, rx: 0.93 },
        { y: 0.235, rx: 0.95 },
        { y: 0.26, rx: 0.86 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.hammeredSilver,
  );
  // Second beveled granite plinth tier (`y = 0.25..0.44m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.25, rx: 0.86 },
        { y: 0.39, rx: 0.82 },
        { y: 0.44, rx: 0.72 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.graniteMid,
  );
  // Faceted octagonal granite waist with sharp chamfered ribs (`y = 0.43..1.14m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.43, rx: 0.7 },
        { y: 0.56, rx: 0.62 },
        { y: 0.98, rx: 0.62 },
        { y: 1.14, rx: 0.7 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.darkGranite,
  );
  // Mid-height & upper hammered-silver inlay bands
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.44, rx: 0.715 },
        { y: 0.47, rx: 0.73 },
        { y: 0.5, rx: 0.67 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.frostedSilver,
  );
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 1.12, rx: 0.71 },
        { y: 1.18, rx: 0.83 },
        { y: 1.24, rx: 0.85 },
        { y: 1.29, rx: 0.81 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.hammeredSilver,
  );
  // Crown granite altar cap (`y = 1.28..1.45m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 1.28, rx: 0.8 },
        { y: 1.38, rx: 0.82 },
        { y: 1.43, rx: 0.75 },
        { y: 1.45, rx: 0.68 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.graniteMid,
  );
  // Top halberd socket silver collar (`y = 1.42..1.45m`)
  placeTonePart(
    plinthParts,
    buildRawFacetedRing(0.32, 0.032, 6, 12, 0.7),
    TONE.hammeredSilver,
    0,
    1.432,
    0,
  );

  // 4 Grounded Sculpted Frost-Crystal Buttresses at diagonal corners (`minY = 0.000`, flaring to r = 1.16m)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Granite buttress shoe flush at y = 0
    placeTonePart(
      plinthParts,
      buildRawChamferedBlock(0.34, 0.46, 0.42, 0.055, { topTaperX: 0.74, topTaperZ: 0.72 }),
      TONE.darkGranite,
      sa * 0.86,
      0,
      ca * 0.86,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
    // Primary soaring frosted-sapphire crystal spire emerging from grounded shoe (`y = 0.000..1.24m`)
    placeTonePart(
      plinthParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.16, rz: 0.18 },
          { y: 0.45, rx: 0.14, rz: 0.16, zOff: -0.04 },
          { y: 0.92, rx: 0.095, rz: 0.11, zOff: -0.09 },
          { y: 1.24, rx: 0.004, rz: 0.004, zOff: -0.14 },
        ],
        6,
      ),
      TONE.frostCrystal,
      sa * 0.96,
      0,
      ca * 0.96,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
    // Secondary outer crystal shard buttress (`minY = 0.000`, outer radius ~1.16m -> total width ~2.32m)
    placeTonePart(
      plinthParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.11, rz: 0.12 },
          { y: 0.36, rx: 0.095, rz: 0.1, zOff: 0.05 },
          { y: 0.74, rx: 0.004, rz: 0.004, zOff: 0.1 },
        ],
        6,
      ),
      TONE.royalSapphire,
      sa * 1.04,
      0,
      ca * 1.04,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
    // Hammered-silver retaining clasp strap binding crystal buttress to granite waist
    placeTonePart(
      plinthParts,
      buildRawChamferedBlock(0.28, 0.09, 0.24, 0.02),
      TONE.hammeredSilver,
      sa * 0.82,
      0.52,
      ca * 0.82,
      0,
      a,
      0,
    );
    // Glowing cryo-sapphire buttress accent seam
    placeLuminousPart(
      plinthGlowParts,
      buildRawBipyramid(0.022, 0.022, 0.24, 0.18, 6),
      [0.44, 0.86, 0.88],
      [0.14, 0.48, 0.84],
      sa * 0.93,
      0.86,
      ca * 0.93,
      0,
      a,
      0,
    );
  }

  // Silver-framed front tribute plaque (proud on front +Z face at `z = 0.61m`)
  appendFrontTributePlaque(
    plinthParts,
    0.81,
    0.6,
    TONE.hammeredSilver,
    TONE.silverPlaqueBg,
    TONE.frostedSilver,
    'frost',
  );

  // Top cryo-sapphire rune socket glow (`y = 1.44m`)
  placeLuminousPart(
    plinthGlowParts,
    buildRawFacetedRing(0.46, 0.018, 6, 12, 0.5),
    [0.46, 0.88, 0.88],
    [0.14, 0.52, 0.86],
    0,
    1.445,
    0,
  );
  placeLuminousPart(
    plinthGlowParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.24 },
        { y: 0.016, rx: 0.2 },
      ],
      6,
    ),
    [0.48, 0.88, 0.88],
    [0.16, 0.52, 0.86],
    0,
    1.438,
    0,
  );

  // 2. Towering Ceremonial Sovereign Ice-Halberd (`halberdPivot` at `y = 1.25m`, isotropic luma!)
  // Local Y spans `0.00..2.50m` -> world Y = `1.25..3.75m`!
  const halberdParts: THREE.BufferGeometry[] = [];
  const halberdGlowParts: THREE.BufferGeometry[] = [];

  // Faceted fluted hammered-silver polearm shaft (`localY = 0.0..2.06m`)
  placeTonePart(
    halberdParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.068 },
        { y: 0.14, rx: 0.056 },
        { y: 0.26, rx: 0.048, fluteAmp: 0.07 },
        { y: 1.0, rx: 0.046, fluteAmp: 0.08, twist: 0.6 },
        { y: 1.72, rx: 0.05, fluteAmp: 0.07, twist: 1.2 },
        { y: 1.94, rx: 0.066 },
        { y: 2.06, rx: 0.076 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.hammeredSilver,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );

  // Ornamental grip & pommel collars along shaft
  const collarYs = [0.22, 0.66, 1.18, 1.62, 1.96];
  for (let i = 0; i < collarYs.length; i++) {
    const cy = collarYs[i];
    const r = i === 4 ? 0.088 : i === 0 ? 0.078 : 0.064;
    placeTonePart(
      halberdParts,
      buildRawTurnedLoft(
        [
          { y: cy - 0.04, rx: r * 0.85 },
          { y: cy, rx: r },
          { y: cy + 0.04, rx: r * 0.85 },
        ],
        8,
      ),
      i === 4 || i === 0 ? TONE.frostedSilver : TONE.royalSapphire,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );
  }

  // Sculpted silver halberd head cheek-housing (`localY = 1.64..2.08m`)
  placeTonePart(
    halberdParts,
    buildRawChamferedBlock(0.19, 0.44, 0.13, 0.032, { bottomTaperX: 0.72, topTaperX: 0.82 }),
    TONE.hammeredSilver,
    0,
    1.64,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );

  // Ornate Crescent Royal-Sapphire & Frosted-Silver Halberd Axe Blade sweeping to `+X`
  // Upper & lower curved blade arms meeting a broad swept crescent cutting arc
  const axeInnerPts: [number, number, number][] = [
    [0.08, 1.72, 0],
    [0.24, 1.64, 0],
    [0.44, 1.68, 0],
    [0.54, 1.88, 0],
    [0.46, 2.08, 0],
    [0.26, 2.12, 0],
    [0.08, 2.02, 0],
  ];
  placeTonePart(
    halberdParts,
    buildRawSweptRib(
      axeInnerPts,
      [0.06, 0.085, 0.105, 0.115, 0.105, 0.082, 0.06],
      [0.042, 0.034, 0.026, 0.022, 0.026, 0.034, 0.042],
      { refAxis: [0, 0, 1], bevelRatio: 0.42 },
    ),
    TONE.royalSapphire,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Sweeping sharpened outer crescent ice-edge (`x = +0.50..+0.68m`, `localY = 1.54..2.22m`)
  const axeEdgePts: [number, number, number][] = [
    [0.48, 1.54, 0],
    [0.62, 1.72, 0],
    [0.67, 1.89, 0],
    [0.62, 2.06, 0],
    [0.49, 2.22, 0],
  ];
  placeTonePart(
    halberdParts,
    buildRawSweptRib(
      axeEdgePts,
      [0.022, 0.062, 0.072, 0.062, 0.022],
      [0.012, 0.02, 0.022, 0.02, 0.012],
      { refAxis: [0, 0, 1], bevelRatio: 0.48 },
    ),
    TONE.frostCrystal,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Glowing cryo-sapphire razor-edge glint along the crescent axe blade
  placeLuminousPart(
    halberdGlowParts,
    buildRawSweptRib(
      [
        [0.52, 1.58, 0],
        [0.65, 1.74, 0],
        [0.7, 1.89, 0],
        [0.65, 2.04, 0],
        [0.53, 2.18, 0],
      ],
      [0.01, 0.022, 0.026, 0.022, 0.01],
      [0.008, 0.012, 0.014, 0.012, 0.008],
      { refAxis: [0, 0, 1] },
    ),
    [0.56, 0.88, 0.88],
    [0.18, 0.56, 0.88],
  );
  // Decorative silver filigree brace locking axe blade to cheek-housing
  placeTonePart(
    halberdParts,
    buildRawChamferedBlock(0.32, 0.14, 0.085, 0.022, { topTaperX: 0.82 }),
    TONE.hammeredSilver,
    0.2,
    1.81,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );

  // Wicked Curved Silver & Sapphire Back-Fluke Armor-Piercer Spike (`-X` side)
  const flukePts: [number, number, number][] = [
    [-0.08, 1.88, 0],
    [-0.24, 1.93, 0],
    [-0.38, 1.86, 0],
    [-0.45, 1.74, 0],
  ];
  placeTonePart(
    halberdParts,
    buildRawSweptRib(flukePts, [0.056, 0.048, 0.032, 0.008], [0.036, 0.028, 0.02, 0.006], {
      refAxis: [0, 0, 1],
      bevelRatio: 0.44,
    }),
    TONE.hammeredSilver,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Sapphire fluke crest inlay
  placeLuminousPart(
    halberdGlowParts,
    buildRawBipyramid(0.038, 0.028, 0.085, 0.065, 6),
    [0.52, 0.88, 0.88],
    [0.16, 0.52, 0.86],
    -0.16,
    1.9,
    0,
    0,
    0,
    Math.PI * 0.46,
  );

  // Soaring Crystalline Sapphire Spearhead Spire (`localY = 2.02..2.50m` -> `worldY = 3.27..3.75m`!)
  placeTonePart(
    halberdParts,
    buildRawTurnedLoft(
      [
        { y: 2.02, rx: 0.095, rz: 0.065 },
        { y: 2.12, rx: 0.118, rz: 0.072 },
        { y: 2.28, rx: 0.064, rz: 0.044 },
        { y: 2.5, rx: 0.004, rz: 0.004 },
      ],
      6,
    ),
    TONE.royalSapphire,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Glowing cryo-edge crystal ridge along spearhead spire
  placeLuminousPart(
    halberdGlowParts,
    buildRawTurnedLoft(
      [
        { y: 2.06, rx: 0.102, rz: 0.024 },
        { y: 2.13, rx: 0.126, rz: 0.026 },
        { y: 2.3, rx: 0.068, rz: 0.018 },
        { y: 2.495, rx: 0.003, rz: 0.003 },
      ],
      4,
    ),
    [0.62, 0.88, 0.88],
    [0.2, 0.58, 0.88],
  );

  // 3. Floating Hexagonal Frost-Crown (`frostCrownPivot` at `localY = 0.93m` -> `worldY = 2.18m`, isotropic!)
  const crownParts: THREE.BufferGeometry[] = [];
  const crownGlowParts: THREE.BufferGeometry[] = [];
  const crownR = 0.62;
  // Lower & upper beveled hammered-silver hexagonal circlet rails (6 segments = crisp hex silhouette!)
  placeTonePart(
    crownParts,
    buildRawFacetedRing(crownR, 0.032, 6, 6, 1.15),
    TONE.hammeredSilver,
    0,
    -0.06,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  placeTonePart(
    crownParts,
    buildRawFacetedRing(crownR * 0.97, 0.022, 6, 6, 0.95),
    TONE.frostedSilver,
    0,
    0.06,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // 6 vertical corner ice-spires & inset glowing cryo-sapphire crown gems
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const cx = Math.cos(a) * crownR;
    const cz = Math.sin(a) * crownR;
    const isTall = i % 2 === 0;
    // Beveled silver crown tine
    placeTonePart(
      crownParts,
      buildRawBipyramid(0.052, 0.036, isTall ? 0.34 : 0.22, 0.13, 6),
      TONE.hammeredSilver,
      cx,
      0.04,
      cz,
      0,
      -a,
      0,
      1,
      1,
      1,
      false,
      true,
    );
    // Glowing cryo-sapphire shard inset into each crown peak
    placeLuminousPart(
      crownGlowParts,
      buildRawBipyramid(0.032, 0.026, isTall ? 0.22 : 0.15, 0.09, 6),
      [0.54, 0.88, 0.88],
      [0.16, 0.54, 0.88],
      Math.cos(a) * (crownR + 0.018),
      0.08,
      Math.sin(a) * (crownR + 0.018),
      0,
      -a,
      0,
    );
  }

  // 4. Faceted diamond frost mote geometry (`frostMotesPivot`)
  const frostMoteGeo = bakeLuminousGeo(
    buildRawBipyramid(0.048, 0.048, 0.11, 0.11, 6),
    [0.64, 0.88, 0.88],
    [0.2, 0.58, 0.88],
  );

  // Subtle horizontal cryo-aurora frost shimmer ring inside the hex crown
  const frostAuraRingGeo = buildUvAnnulusGeo(0.42, 0.68, 36, 3);
  transformGeo(frostAuraRingGeo, 0, 0, 0, -Math.PI * 0.5);

  return {
    plinthStatic: mergeSculptedGeos(plinthParts, true, false),
    plinthRuneGlow: mergeSculptedGeos(plinthGlowParts, false, false),
    halberdStatic: mergeSculptedGeos(halberdParts, true, true),
    halberdGlow: mergeSculptedGeos(halberdGlowParts, false, false),
    frostCrownStatic: mergeSculptedGeos(crownParts, true, true),
    frostCrownGlow: mergeSculptedGeos(crownGlowParts, false, false),
    frostAuraRingGeo,
    frostMoteGeo,
  };
}

interface TempestDragonGeos {
  plinthStatic: THREE.BufferGeometry;
  plinthRuneGlow: THREE.BufferGeometry;
  dragonHornsStatic: THREE.BufferGeometry;
  dragonHornsGlow: THREE.BufferGeometry;
  stormSphereCageStatic: THREE.BufferGeometry;
  stormSphereCoreGlow: THREE.BufferGeometry;
  arcBandOuterGeo: THREE.BufferGeometry;
  arcBandInnerGeo: THREE.BufferGeometry;
  windVanesStatic: THREE.BufferGeometry;
  windVanesGlow: THREE.BufferGeometry;
}

function buildTempestDragonGeos(): TempestDragonGeos {
  const plinthParts: THREE.BufferGeometry[] = [];
  const plinthGlowParts: THREE.BufferGeometry[] = [];

  // 1. Stepped weathered-slate & forged-bronze memorial base (`minY = 0.000`, top = `1.45m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.18 },
        { y: 0.16, rx: 1.15 },
        { y: 0.22, rx: 1.05 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.weatheredSlate,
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
  // Bronze base trim step (`y = 0.21..0.26m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.21, rx: 1.06 },
        { y: 0.235, rx: 1.08 },
        { y: 0.26, rx: 0.98 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.forgedBronze,
  );
  // Second stepped slate dais (`y = 0.25..0.44m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.25, rx: 0.98 },
        { y: 0.39, rx: 0.94 },
        { y: 0.44, rx: 0.82 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.slateCarved,
  );
  // Main octagonal slate pedestal body (`y = 0.43..1.18m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.43, rx: 0.78 },
        { y: 0.52, rx: 0.7 },
        { y: 0.96, rx: 0.7 },
        { y: 1.18, rx: 0.76 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.weatheredSlate,
  );
  // Carved storm-cloud relief frieze wrapping upper waist (`y = 0.98..1.18m`)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const rad = 0.695;
    // Sculpted layered storm-cloud spiral relief medallions
    placeTonePart(
      plinthParts,
      buildRawTurnedLoft(
        [
          { y: -0.02, rx: 0.14, rz: 0.055 },
          { y: 0.04, rx: 0.16, rz: 0.068 },
          { y: 0.1, rx: 0.11, rz: 0.052 },
        ],
        8,
      ),
      TONE.slateCarved,
      Math.sin(a) * rad,
      1.04,
      Math.cos(a) * rad,
      0,
      a,
      0,
    );
    placeTonePart(
      plinthParts,
      buildRawFacetedRing(0.065, 0.015, 6, 10, 0.9),
      TONE.bronzeDark,
      Math.sin(a) * (rad + 0.03),
      1.08,
      Math.cos(a) * (rad + 0.03),
      Math.PI * 0.5,
      a,
      0,
    );
  }
  // 4 heavy bolted forged-bronze corner brackets straddling the pedestal corners (`minY = 0.000`)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Grounded bronze bracket foot
    placeTonePart(
      plinthParts,
      buildRawChamferedBlock(0.24, 0.44, 0.34, 0.04, { topTaperX: 0.78, topTaperZ: 0.72 }),
      TONE.bronzeDark,
      sa * 0.92,
      0,
      ca * 0.92,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
    // Vertical bolted bronze corner armor strap
    placeTonePart(
      plinthParts,
      buildRawChamferedBlock(0.18, 0.82, 0.14, 0.028),
      TONE.forgedBronze,
      sa * 0.74,
      0.42,
      ca * 0.74,
      0,
      a,
      0,
    );
    // 3 domed bronze bolts along each corner bracket
    for (let b = 0; b < 3; b++) {
      placeTonePart(
        plinthParts,
        buildRawBipyramid(0.024, 0.024, 0.026, 0.012, 6),
        TONE.forgedBronze,
        sa * 0.825,
        0.56 + b * 0.26,
        ca * 0.825,
        Math.PI * 0.5,
        a,
        0,
      );
    }
  }
  // Forged-bronze & weathered-slate crown cornice (`y = 1.18..1.45m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 1.18, rx: 0.77 },
        { y: 1.24, rx: 0.9 },
        { y: 1.29, rx: 0.92 },
        { y: 1.34, rx: 0.88 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.forgedBronze,
  );
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 1.33, rx: 0.86 },
        { y: 1.42, rx: 0.84 },
        { y: 1.45, rx: 0.78 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.weatheredSlate,
  );
  // Engraved forged-bronze front tribute plaque (proud on front +Z face at `z = 0.67m`)
  appendFrontTributePlaque(
    plinthParts,
    0.76,
    0.665,
    TONE.forgedBronze,
    TONE.bronzeDark,
    TONE.dragonBone,
    'storm',
  );

  // Top storm-rune socket glow (`y = 1.445m`)
  placeLuminousPart(
    plinthGlowParts,
    buildRawFacetedRing(0.42, 0.02, 6, 16, 0.55),
    [0.34, 0.86, 0.88],
    [0.12, 0.42, 0.86],
    0,
    1.446,
    0,
  );
  placeLuminousPart(
    plinthGlowParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.22 },
        { y: 0.015, rx: 0.18 },
      ],
      12,
    ),
    [0.38, 0.86, 0.88],
    [0.14, 0.44, 0.86],
    0,
    1.439,
    0,
  );

  // 2. Twin Curving Ribbed Dragon-Horn Relics (inside `trophyPivot` at `y = 1.38m`, isotropic!)
  const hornParts: THREE.BufferGeometry[] = [];
  const hornGlowParts: THREE.BufferGeometry[] = [];

  for (let side = -1; side <= 1; side += 2) {
    // Bolted forged-bronze shoulder socket collar anchoring each horn (`localY = 0.02m` -> `worldY = 1.40m`)
    placeTonePart(
      hornParts,
      buildRawTurnedLoft(
        [
          { y: -0.02, rx: 0.23 },
          { y: 0.08, rx: 0.21 },
          { y: 0.16, rx: 0.18 },
        ],
        10,
      ),
      TONE.forgedBronze,
      side * 0.5,
      0.04,
      0,
      0,
      0,
      -side * 0.42,
      1,
      1,
      1,
      false,
      true,
    );

    // Sweeping 13-point ribbed bone-ivory horn path flaring wide to `|x| = 1.36m` (`width = 2.72m`)
    // and soaring gracefully inward to sharp tips at `|x| = 0.96m, localY = 1.88m` (`worldY = 3.26m`)!
    const segs = 24;
    const pts: [number, number, number][] = [];
    const rads: number[] = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      // Smooth S-curve horn arc: wide majestic flare around t = 0.52 (y ~ 2.38m) clear of wind-vanes
      const arcX =
        0.5 +
        0.86 * Math.sin(t * Math.PI * 0.78) +
        0.12 * Math.sin(t * Math.PI * 1.4) -
        0.22 * t * t;
      const arcY = 0.04 + 1.84 * Math.pow(t, 0.94);
      const arcZ = -0.14 * Math.sin(t * Math.PI) + 0.08 * Math.sin(t * TAU * 0.5) * t;
      pts.push([side * arcX, arcY, arcZ]);

      // Sculpted organic taper with 11 circumferential bone growth-rib undulations!
      const baseRad = lerp(0.165, 0.018, Math.pow(t, 0.85));
      const ribWave = t < 0.88 ? 1 + 0.11 * Math.sin(t * Math.PI * 22.0) : 1.0;
      rads.push(baseRad * ribWave);
    }

    placeTonePart(
      hornParts,
      buildRawCurvedTube(pts, rads, 10, true),
      TONE.dragonBone,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );

    // 3 Forged-bronze binding collars & glowing storm-vein rings clasping each dragon horn
    const bandTs = [0.22, 0.48, 0.72];
    for (let b = 0; b < bandTs.length; b++) {
      const idxF = Math.round(bandTs[b] * segs);
      const p0 = pts[Math.max(0, idxF - 1)];
      const p1 = pts[idxF];
      const p2 = pts[Math.min(segs, idxF + 1)];
      const tx = p2[0] - p0[0];
      const ty = p2[1] - p0[1];
      const tz = p2[2] - p0[2];
      const tiltZ = -Math.atan2(tx, ty);
      const tiltX = Math.atan2(tz, Math.hypot(tx, ty));
      const br = rads[idxF] * 1.12;
      placeTonePart(
        hornParts,
        buildRawFacetedRing(br, 0.022, 6, 12, 1.3),
        TONE.forgedBronze,
        p1[0],
        p1[1],
        p1[2],
        tiltX,
        0,
        tiltZ,
        1,
        1,
        1,
        false,
        true,
      );
      placeLuminousPart(
        hornGlowParts,
        buildRawFacetedRing(br * 1.04, 0.009, 6, 12, 0.8),
        [0.36, 0.88, 0.88],
        [0.12, 0.46, 0.88],
        p1[0],
        p1[1],
        p1[2],
        tiltX,
        0,
        tiltZ,
      );
    }
  }

  // 3. Levitating Bronze-and-Cobalt Storm-Sphere Core (`stormSpherePivot` at `localY = 1.00m` -> `worldY = 2.38m`)
  const cageParts: THREE.BufferGeometry[] = [];
  const coreGlowParts: THREE.BufferGeometry[] = [];
  // Interlocking forged-bronze meridian cage framing the faceted cobalt storm-sphere (isotropic!)
  placeTonePart(
    cageParts,
    buildRawFacetedRing(0.375, 0.026, 6, 20, 0.9),
    TONE.forgedBronze,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  placeTonePart(
    cageParts,
    buildRawFacetedRing(0.382, 0.024, 6, 20, 0.9),
    TONE.forgedBronze,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  placeTonePart(
    cageParts,
    buildRawFacetedRing(0.382, 0.024, 6, 20, 0.9),
    TONE.bronzeDark,
    0,
    0,
    0,
    Math.PI * 0.5,
    Math.PI * 0.5,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // 6 bronze polar/equatorial cap studs on the storm cage
  const studDirs: readonly [number, number, number][] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (let i = 0; i < studDirs.length; i++) {
    const [dx, dy, dz] = studDirs[i];
    placeTonePart(
      cageParts,
      buildRawBipyramid(0.036, 0.036, 0.045, 0.02, 6),
      TONE.forgedBronze,
      dx * 0.39,
      dy * 0.39,
      dz * 0.39,
      dz !== 0 ? Math.PI * 0.5 * dz : 0,
      0,
      dx !== 0 ? -Math.PI * 0.5 * dx : dy < 0 ? Math.PI : 0,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // Faceted luminous cobalt-sapphire storm-sphere core
  placeLuminousPart(
    coreGlowParts,
    buildRawFacetedSphere(0.335, 8, 12),
    [0.36, 0.84, 0.88],
    [0.12, 0.36, 0.86],
  );

  // 4. Crackling Electric-Cyan Arc Bands (`TEMPEST_ARC_FRAG`, r = 0.54m & 0.64m)
  const arcBandOuterGeo = buildUvArcBandGeo(0.62, 0.24, 44, 4);
  const arcBandInnerGeo = buildUvArcBandGeo(0.51, 0.2, 40, 4);

  // 5. Rotating Sculpted Bronze Wind-Vanes (`windVanePivot` at `localY = 1.00m`, r = 0.72..0.88m, isotropic!)
  const vaneParts: THREE.BufferGeometry[] = [];
  const vaneGlowParts: THREE.BufferGeometry[] = [];
  // Slender bronze orbital gimbal ring linking the 4 aerodynamic wind-vanes
  placeTonePart(
    vaneParts,
    buildRawFacetedRing(0.74, 0.018, 6, 28, 0.85),
    TONE.bronzeDark,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // 4 aerodynamic swept bronze & storm-teal crescent wind-vanes spinning around the storm core
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const bladePts: [number, number, number][] = [
      [0.73, -0.02, 0],
      [0.82, 0.04, 0.14],
      [0.87, 0.12, 0.3],
      [0.82, 0.18, 0.42],
    ];
    placeTonePart(
      vaneParts,
      buildRawSweptRib(bladePts, [0.046, 0.072, 0.058, 0.014], [0.016, 0.022, 0.016, 0.008], {
        refAxis: [1, 0, 0],
        bevelRatio: 0.42,
      }),
      i % 2 === 0 ? TONE.forgedBronze : TONE.stormTealMetal,
      0,
      0,
      0,
      0,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
    );
    // Glowing cyan wind-tip rune crystal on each vane
    placeLuminousPart(
      vaneGlowParts,
      buildRawBipyramid(0.02, 0.02, 0.06, 0.04, 4),
      [0.44, 0.88, 0.88],
      [0.14, 0.48, 0.88],
      Math.cos(a) * 0.82 + Math.sin(a) * 0.34,
      0.14,
      -Math.sin(a) * 0.82 + Math.cos(a) * 0.34,
      0,
      a,
      0.3,
    );
  }

  return {
    plinthStatic: mergeSculptedGeos(plinthParts, true, false),
    plinthRuneGlow: mergeSculptedGeos(plinthGlowParts, false, false),
    dragonHornsStatic: mergeSculptedGeos(hornParts, true, true),
    dragonHornsGlow: mergeSculptedGeos(hornGlowParts, false, false),
    stormSphereCageStatic: mergeSculptedGeos(cageParts, true, true),
    stormSphereCoreGlow: mergeSculptedGeos(coreGlowParts, false, false),
    arcBandOuterGeo,
    arcBandInnerGeo,
    windVanesStatic: mergeSculptedGeos(vaneParts, true, true),
    windVanesGlow: mergeSculptedGeos(vaneGlowParts, false, false),
  };
}

interface NightlordEclipseGeos {
  plinthStatic: THREE.BufferGeometry;
  plinthRuneGlow: THREE.BufferGeometry;
  talonsStatic: THREE.BufferGeometry;
  darkSunPlatesStatic: THREE.BufferGeometry;
  darkSunVeinsGlow: THREE.BufferGeometry;
  eclipseCoronaGeo: THREE.BufferGeometry;
  ashShardStatic: THREE.BufferGeometry;
  ashShardTipGlow: THREE.BufferGeometry;
}

function buildNightlordEclipseGeos(): NightlordEclipseGeos {
  const plinthParts: THREE.BufferGeometry[] = [];
  const plinthGlowParts: THREE.BufferGeometry[] = [];

  // 1. Stepped obsidian-basalt altar plinth (`minY = 0.000`, top = `1.50m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.2 },
        { y: 0.16, rx: 1.16 },
        { y: 0.24, rx: 1.06 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.obsidianBasalt,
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
  // Dark burnished-gold altar step band (`y = 0.22..0.27m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.22, rx: 1.07 },
        { y: 0.245, rx: 1.09 },
        { y: 0.27, rx: 0.99 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.eclipseGold,
  );
  // Second stepped obsidian dais (`y = 0.26..0.46m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.26, rx: 0.98 },
        { y: 0.4, rx: 0.94 },
        { y: 0.46, rx: 0.82 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.obsidianPitch,
  );
  // Faceted obsidian altar waist (`y = 0.45..1.20m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 0.45, rx: 0.8 },
        { y: 0.56, rx: 0.72 },
        { y: 1.04, rx: 0.72 },
        { y: 1.2, rx: 0.82 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.obsidianBasalt,
  );
  // 8 sharp vertical obsidian buttress ribs & glowing gold-and-amethyst inlaid runes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      plinthParts,
      buildRawChamferedBlock(0.11, 0.76, 0.12, 0.025, { bottomTaperZ: 1.25, topTaperZ: 1.15 }),
      TONE.obsidianPitch,
      sa * 0.74,
      0.45,
      ca * 0.74,
      0,
      a,
      0,
    );
    // Skip front plaque face (i = 0 is offset by PI/8 so faces are at 0, PI/4, ...; skip angle near +Z!)
    const faceA = (i / 8) * TAU;
    if (i !== 0) {
      // Proud glowing gold-and-amethyst vertical rune glyphs on the other 7 faces
      const fsa = Math.sin(faceA);
      const fca = Math.cos(faceA);
      placeLuminousPart(
        plinthGlowParts,
        buildRawBipyramid(0.038, 0.014, 0.16, 0.16, 4),
        i % 2 === 0 ? [0.86, 0.64, 0.24] : [0.76, 0.34, 0.88],
        i % 2 === 0 ? [0.68, 0.36, 0.12] : [0.46, 0.14, 0.78],
        fsa * 0.695,
        0.84,
        fca * 0.695,
        0,
        faceA,
        0,
      );
      placeLuminousPart(
        plinthGlowParts,
        buildRawChamferedBlock(0.16, 0.022, 0.016, 0.004),
        i % 2 === 0 ? [0.78, 0.34, 0.88] : [0.86, 0.66, 0.26],
        [0.48, 0.16, 0.76],
        fsa * 0.695,
        0.62,
        fca * 0.695,
        0,
        faceA,
        0,
      );
    }
  }
  // Stepped obsidian & burnished-gold altar crown (`y = 1.20..1.50m`)
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 1.2, rx: 0.82 },
        { y: 1.27, rx: 0.94 },
        { y: 1.32, rx: 0.96 },
        { y: 1.37, rx: 0.92 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.eclipseGold,
  );
  placeTonePart(
    plinthParts,
    buildRawTurnedLoft(
      [
        { y: 1.36, rx: 0.91 },
        { y: 1.46, rx: 0.88 },
        { y: 1.5, rx: 0.8 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.obsidianPitch,
  );
  // Proud dark-gold front memorial plaque (`z` proud on front +Z face at `z = 0.71m`)
  appendFrontTributePlaque(
    plinthParts,
    0.82,
    0.705,
    TONE.eclipseGold,
    TONE.darkGoldPlaque,
    TONE.eclipseGold,
    'eclipse',
  );

  // Top altar rune ring inlay (`y = 1.495m`)
  placeLuminousPart(
    plinthGlowParts,
    buildRawFacetedRing(0.52, 0.02, 6, 16, 0.55),
    [0.82, 0.42, 0.88],
    [0.54, 0.14, 0.78],
    0,
    1.496,
    0,
  );
  placeLuminousPart(
    plinthGlowParts,
    buildRawFacetedRing(0.32, 0.016, 6, 16, 0.55),
    [0.88, 0.68, 0.28],
    [0.68, 0.36, 0.12],
    0,
    1.498,
    0,
  );

  // 2. 4 Inward-Curving Jagged Obsidian Containment Talons (inside `trophyPivot` at `y = 1.28m`, isotropic!)
  // Bowed cleanly outward (`r = 1.30m` at `worldY = 2.42m`) for generous air-gap around both
  // the orbiting ash shards (`r = 0.88m`) AND the Dark-Sun sphere (`r = 0.40m`), sweeping inward
  // to razor-sharp obsidian-and-gold tips at `r = 0.92m, localY = 2.16m` (`worldY = 3.44m`)!
  const talonParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const sa = Math.sin(a);
    const ca = Math.cos(a);

    // Dark-gold containment socket base on plinth shoulder (`localY = 0.02m` -> `worldY = 1.30m`)
    placeTonePart(
      talonParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.17 },
          { y: 0.1, rx: 0.15 },
          { y: 0.18, rx: 0.12 },
        ],
        6,
      ),
      TONE.eclipseGold,
      sa * 0.92,
      0.02,
      ca * 0.92,
      0,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
    );

    const talonRadii = [0.92, 1.14, 1.28, 1.3, 1.2, 1.04, 0.9];
    const talonYs = [0.06, 0.42, 0.86, 1.22, 1.62, 1.94, 2.16];
    const talonPts: [number, number, number][] = [];
    for (let k = 0; k < talonRadii.length; k++) {
      talonPts.push([sa * talonRadii[k], talonYs[k], ca * talonRadii[k]]);
    }

    placeTonePart(
      talonParts,
      buildRawSweptRib(
        talonPts,
        [0.11, 0.105, 0.095, 0.088, 0.072, 0.046, 0.01],
        [0.082, 0.074, 0.066, 0.06, 0.048, 0.032, 0.008],
        { refAxis: [ca, 0, -sa], bevelRatio: 0.4 },
      ),
      TONE.obsidianPitch,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );

    // 2 jagged outer obsidian serration spurs along the back spine of each talon
    placeTonePart(
      talonParts,
      buildRawBipyramid(0.055, 0.042, 0.24, 0.08, 4),
      TONE.obsidianPitch,
      sa * 1.31,
      0.92,
      ca * 1.31,
      0,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
    );
    placeTonePart(
      talonParts,
      buildRawBipyramid(0.044, 0.036, 0.2, 0.07, 4),
      TONE.obsidianPitch,
      sa * 1.25,
      1.48,
      ca * 1.25,
      0,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
    );

    // 3 burnished-gold containment bands clasping each talon
    const bandIdxs = [1, 3, 5];
    for (let b = 0; b < bandIdxs.length; b++) {
      const bi = bandIdxs[b];
      placeTonePart(
        talonParts,
        buildRawTurnedLoft(
          [
            { y: -0.04, rx: 0.105 - b * 0.02 },
            { y: 0.0, rx: 0.118 - b * 0.022 },
            { y: 0.04, rx: 0.105 - b * 0.02 },
          ],
          6,
        ),
        TONE.eclipseGold,
        sa * talonRadii[bi],
        talonYs[bi],
        ca * talonRadii[bi],
        0,
        a,
        0,
        1,
        1,
        1,
        false,
        true,
      );
    }
  }

  // 3. Levitating Fractured Dark-Sun Eclipse Sphere (`darkSunPivot` at `localY = 1.14m` -> `worldY = 2.42m`)
  // 8 distinct beveled pitch-obsidian tectonic shell plates separated by crisp 11-deg glowing fracture seams!
  const plateParts: THREE.BufferGeometry[] = [];
  const veinGlowParts: THREE.BufferGeometry[] = [];

  const gap = 0.095;
  for (let hemi = 0; hemi < 2; hemi++) {
    const phiMin = hemi === 0 ? -Math.PI * 0.46 : gap * 0.62;
    const phiMax = hemi === 0 ? -gap * 0.62 : Math.PI * 0.46;
    for (let q = 0; q < 4; q++) {
      const thBase = (q / 4) * TAU + (hemi === 1 ? 0.22 : 0.0);
      const thMin = thBase + gap;
      const thMax = thBase + Math.PI * 0.5 - gap;
      placeTonePart(
        plateParts,
        buildRawSphereShellPlate(0.355, 0.405, thMin, thMax, phiMin, phiMax, 4, 4),
        TONE.obsidianVoidPlate,
        0,
        0,
        0,
        0,
        0,
        0,
        1,
        1,
        1,
        false,
        true,
      );
    }
  }
  // Polar pitch-obsidian cap discs leaving crisp circular fracture seams
  placeTonePart(
    plateParts,
    buildRawTurnedLoft(
      [
        { y: 0.365, rx: 0.145 },
        { y: 0.402, rx: 0.075 },
        { y: 0.412, rx: 0.005 },
      ],
      8,
    ),
    TONE.obsidianVoidPlate,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  placeTonePart(
    plateParts,
    buildRawTurnedLoft(
      [
        { y: -0.412, rx: 0.005 },
        { y: -0.402, rx: 0.075 },
        { y: -0.365, rx: 0.145 },
      ],
      8,
    ),
    TONE.obsidianVoidPlate,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );

  // Blazing golden-amethyst inner core sphere & fracture-seam veins visible strictly through plate fissures!
  placeLuminousPart(
    veinGlowParts,
    buildRawFacetedSphere(0.372, 8, 14),
    [0.88, 0.66, 0.24],
    [0.78, 0.24, 0.82],
  );
  // Subtle equatorial golden fracture ridge filament
  placeLuminousPart(
    veinGlowParts,
    buildRawFacetedRing(0.382, 0.012, 6, 20, 0.9),
    [0.88, 0.72, 0.28],
    [0.8, 0.34, 0.72],
  );

  // 4. Razor-Thin Crimson-Amethyst & Gold Eclipse Corona Ring (`ECLIPSE_CORONA_FRAG`)
  const eclipseCoronaGeo = buildUvAnnulusGeo(0.405, 0.75, 48, 4);

  // 5. Faceted Dark-Obsidian & Gold-Tipped Ash Shard (`ashShardRingPivot` at `r = 0.88m`, isotropic!)
  const ashStaticParts: THREE.BufferGeometry[] = [];
  const ashTipGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    ashStaticParts,
    buildRawTurnedLoft(
      [
        { y: -0.11, rx: 0.004, rz: 0.004 },
        { y: -0.02, rx: 0.056, rz: 0.036 },
        { y: 0.05, rx: 0.044, rz: 0.028 },
        { y: 0.12, rx: 0.004, rz: 0.004 },
      ],
      5,
    ),
    TONE.obsidianPitch,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  placeTonePart(
    ashStaticParts,
    buildRawTurnedLoft(
      [
        { y: 0.05, rx: 0.048, rz: 0.032 },
        { y: 0.125, rx: 0.004, rz: 0.004 },
      ],
      5,
    ),
    TONE.eclipseGold,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  placeLuminousPart(
    ashTipGlowParts,
    buildRawBipyramid(0.022, 0.016, 0.042, 0.028, 4),
    [0.88, 0.68, 0.26],
    [0.78, 0.28, 0.84],
    0,
    0.095,
    0,
  );

  return {
    plinthStatic: mergeSculptedGeos(plinthParts, true, false),
    plinthRuneGlow: mergeSculptedGeos(plinthGlowParts, false, false),
    talonsStatic: mergeSculptedGeos(talonParts, true, true),
    darkSunPlatesStatic: mergeSculptedGeos(plateParts, true, true),
    darkSunVeinsGlow: mergeSculptedGeos(veinGlowParts, false, false),
    eclipseCoronaGeo,
    ashShardStatic: mergeSculptedGeos(ashStaticParts, true, true),
    ashShardTipGlow: mergeSculptedGeos(ashTipGlowParts, false, false),
  };
}

interface AllSharedTrophyMonumentsGeos {
  solar: SolarSeraphGeos;
  glacial: GlacialSovereignGeos;
  tempest: TempestDragonGeos;
  nightlord: NightlordEclipseGeos;
}

function buildAllSharedTrophyMonumentsGeos(): AllSharedTrophyMonumentsGeos {
  return {
    solar: buildSolarSeraphGeos(),
    glacial: buildGlacialSovereignGeos(),
    tempest: buildTempestDragonGeos(),
    nightlord: buildNightlordEclipseGeos(),
  };
}

// ============================================================================
// 9. Per-Slot Rig Interfaces & Pooled TrophyMonumentsView Class
// ============================================================================

interface SolarSlotRig {
  root: THREE.Group;
  trophyPivot: THREE.Group;
  sunHaloOuterPivot: THREE.Group;
  sunHaloInnerPivot: THREE.Group;
  dawnCrystalPivot: THREE.Group;
  plinthRuneMat: THREE.MeshBasicMaterial;
  dawnCrystalMat: THREE.MeshBasicMaterial;
  solarCoronaMat: THREE.ShaderMaterial;
}

interface GlacialSlotRig {
  root: THREE.Group;
  trophyPivot: THREE.Group;
  halberdPivot: THREE.Group;
  frostCrownPivot: THREE.Group;
  frostMotesPivot: THREE.Group;
  motes: THREE.Mesh[];
  plinthRuneMat: THREE.MeshBasicMaterial;
  halberdGlowMat: THREE.MeshBasicMaterial;
  frostCrownGlowMat: THREE.MeshBasicMaterial;
  frostAuraMat: THREE.ShaderMaterial;
  moteMat: THREE.MeshBasicMaterial;
}

interface TempestSlotRig {
  root: THREE.Group;
  trophyPivot: THREE.Group;
  stormSpherePivot: THREE.Group;
  windVanePivot: THREE.Group;
  arcBandOuterMesh: THREE.Mesh;
  arcBandInnerMesh: THREE.Mesh;
  plinthRuneMat: THREE.MeshBasicMaterial;
  hornGlowMat: THREE.MeshBasicMaterial;
  stormCoreMat: THREE.MeshBasicMaterial;
  windVaneGlowMat: THREE.MeshBasicMaterial;
  arcOuterMat: THREE.ShaderMaterial;
  arcInnerMat: THREE.ShaderMaterial;
}

interface NightlordSlotRig {
  root: THREE.Group;
  trophyPivot: THREE.Group;
  darkSunPivot: THREE.Group;
  eclipseCoronaMesh: THREE.Mesh;
  ashShardRingPivot: THREE.Group;
  ashShards: THREE.Group[];
  plinthRuneMat: THREE.MeshBasicMaterial;
  darkSunVeinsMat: THREE.MeshBasicMaterial;
  eclipseCoronaMat: THREE.ShaderMaterial;
  ashTipMat: THREE.MeshBasicMaterial;
}

interface MonumentSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  targetClaim: number;
  claimFactor: number;
  proximityFactor: number;
  root: THREE.Group;
  solar: SolarSlotRig;
  glacial: GlacialSlotRig;
  tempest: TempestSlotRig;
  nightlord: NightlordSlotRig;
}

export class TrophyMonumentsView {
  readonly group: THREE.Group;
  readonly maxMonuments: number;

  private readonly sharedGeos: AllSharedTrophyMonumentsGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly slots: MonumentSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | TrophyMonumentsViewOptions,
    opts?: TrophyMonumentsViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: TrophyMonumentsViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as TrophyMonumentsViewOptions;
    }

    const rawMax = resolvedOpts?.maxMonuments;
    this.maxMonuments =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.floor(rawMax), 0, 64)
        : TROPHY_MONUMENTS_DEFAULT_POOL_SIZE;

    this.group = new THREE.Group();
    this.group.name = 'TrophyMonumentsView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedTrophyMonumentsGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxMonuments);
    for (let i = 0; i < this.maxMonuments; i++) {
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
    const { solar: s, glacial: g, tempest: t, nightlord: n } = this.sharedGeos;

    this.trackGeo(s.plinthStatic);
    this.trackGeo(s.plinthRuneGlow);
    this.trackGeo(s.wingsStatic);
    this.trackGeo(s.sunHaloOuterStatic);
    this.trackGeo(s.sunHaloInnerStatic);
    this.trackGeo(s.dawnCrystalStatic);
    this.trackGeo(s.dawnCrystalGlow);
    this.trackGeo(s.solarCoronaGeo);

    this.trackGeo(g.plinthStatic);
    this.trackGeo(g.plinthRuneGlow);
    this.trackGeo(g.halberdStatic);
    this.trackGeo(g.halberdGlow);
    this.trackGeo(g.frostCrownStatic);
    this.trackGeo(g.frostCrownGlow);
    this.trackGeo(g.frostAuraRingGeo);
    this.trackGeo(g.frostMoteGeo);

    this.trackGeo(t.plinthStatic);
    this.trackGeo(t.plinthRuneGlow);
    this.trackGeo(t.dragonHornsStatic);
    this.trackGeo(t.dragonHornsGlow);
    this.trackGeo(t.stormSphereCageStatic);
    this.trackGeo(t.stormSphereCoreGlow);
    this.trackGeo(t.arcBandOuterGeo);
    this.trackGeo(t.arcBandInnerGeo);
    this.trackGeo(t.windVanesStatic);
    this.trackGeo(t.windVanesGlow);

    this.trackGeo(n.plinthStatic);
    this.trackGeo(n.plinthRuneGlow);
    this.trackGeo(n.talonsStatic);
    this.trackGeo(n.darkSunPlatesStatic);
    this.trackGeo(n.darkSunVeinsGlow);
    this.trackGeo(n.eclipseCoronaGeo);
    this.trackGeo(n.ashShardStatic);
    this.trackGeo(n.ashShardTipGlow);
  }

  private createSlot(index: number): MonumentSlot {
    const { solar: sg, glacial: gg, tempest: tg, nightlord: ng } = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `trophyMonumentSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Solar Seraph Plinth (`solar_seraph_plinth`)
    // ------------------------------------------------------------------------
    const solarRoot = new THREE.Group();
    solarRoot.name = 'solar_seraph_plinth';
    solarRoot.visible = false;

    const solarPlinthMesh = new THREE.Mesh(sg.plinthStatic, this.sharedStaticMat);
    solarPlinthMesh.name = 'solarSeraphMemorialPlinth';
    solarPlinthMesh.frustumCulled = false;

    const solarPlinthRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(SOLAR_MAX_HDR, 1.32, 0.42),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const solarPlinthRuneMesh = new THREE.Mesh(sg.plinthRuneGlow, solarPlinthRuneMat);
    solarPlinthRuneMesh.name = 'solarSeraphPlinthRuneSocket';
    solarPlinthRuneMesh.frustumCulled = false;

    const solarTrophyPivot = new THREE.Group();
    solarTrophyPivot.name = 'trophyPivot';
    solarTrophyPivot.position.set(0, 1.42, 0);

    const solarWingsMesh = new THREE.Mesh(sg.wingsStatic, this.sharedStaticMat);
    solarWingsMesh.name = 'solarSeraphWingedReliefs';
    solarWingsMesh.frustumCulled = false;

    const sunHaloOuterPivot = new THREE.Group();
    sunHaloOuterPivot.name = 'sunHaloOuterPivot';
    sunHaloOuterPivot.position.set(0, 1.0, 0);
    const sunHaloOuterMesh = new THREE.Mesh(sg.sunHaloOuterStatic, this.sharedStaticMat);
    sunHaloOuterMesh.name = 'solarSeraphOuterSunburstHalo';
    sunHaloOuterMesh.frustumCulled = false;
    sunHaloOuterPivot.add(sunHaloOuterMesh);

    const sunHaloInnerPivot = new THREE.Group();
    sunHaloInnerPivot.name = 'sunHaloInnerPivot';
    sunHaloInnerPivot.position.set(0, 1.0, 0);
    const sunHaloInnerMesh = new THREE.Mesh(sg.sunHaloInnerStatic, this.sharedStaticMat);
    sunHaloInnerMesh.name = 'solarSeraphInnerSunburstHalo';
    sunHaloInnerMesh.frustumCulled = false;
    sunHaloInnerPivot.add(sunHaloInnerMesh);

    const dawnCrystalPivot = new THREE.Group();
    dawnCrystalPivot.name = 'dawnCrystalPivot';
    dawnCrystalPivot.position.set(0, 1.0, 0);
    const dawnCrystalBezelMesh = new THREE.Mesh(sg.dawnCrystalStatic, this.sharedStaticMat);
    dawnCrystalBezelMesh.name = 'solarSeraphDawnCrystalBezel';
    dawnCrystalBezelMesh.frustumCulled = false;
    const dawnCrystalMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(SOLAR_MAX_HDR, 1.36, 0.46),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const dawnCrystalCoreMesh = new THREE.Mesh(sg.dawnCrystalGlow, dawnCrystalMat);
    dawnCrystalCoreMesh.name = 'solarSeraphDawnCrystalCore';
    dawnCrystalCoreMesh.frustumCulled = false;
    dawnCrystalPivot.add(dawnCrystalBezelMesh, dawnCrystalCoreMesh);

    const solarCoronaMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TROPHY_UV_VERT,
        fragmentShader: SOLAR_HALO_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uClaim: { value: 1.0 },
          uCoreGold: { value: new THREE.Color(SOLAR_MAX_HDR, 1.44, 0.56) },
          uRimAmber: { value: new THREE.Color(1.56, 0.78, 0.16) },
        },
      }),
    );
    const solarCoronaMesh = new THREE.Mesh(sg.solarCoronaGeo, solarCoronaMat);
    solarCoronaMesh.name = 'solarSeraphDawnCoronaAura';
    solarCoronaMesh.position.set(0, 1.0, -0.04);
    solarCoronaMesh.renderOrder = 3;
    solarCoronaMesh.frustumCulled = false;

    solarTrophyPivot.add(
      solarWingsMesh,
      sunHaloOuterPivot,
      sunHaloInnerPivot,
      dawnCrystalPivot,
      solarCoronaMesh,
    );
    solarRoot.add(solarPlinthMesh, solarPlinthRuneMesh, solarTrophyPivot);
    root.add(solarRoot);

    const solarRig: SolarSlotRig = {
      root: solarRoot,
      trophyPivot: solarTrophyPivot,
      sunHaloOuterPivot,
      sunHaloInnerPivot,
      dawnCrystalPivot,
      plinthRuneMat: solarPlinthRuneMat,
      dawnCrystalMat,
      solarCoronaMat,
    };

    // ------------------------------------------------------------------------
    // Kind 1: Glacial Sovereign Plinth (`glacial_sovereign_plinth`)
    // ------------------------------------------------------------------------
    const glacialRoot = new THREE.Group();
    glacialRoot.name = 'glacial_sovereign_plinth';
    glacialRoot.visible = false;

    const glacialPlinthMesh = new THREE.Mesh(gg.plinthStatic, this.sharedStaticMat);
    glacialPlinthMesh.name = 'glacialSovereignGranitePlinth';
    glacialPlinthMesh.frustumCulled = false;

    const glacialPlinthRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.46, 1.44, GLACIAL_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const glacialPlinthRuneMesh = new THREE.Mesh(gg.plinthRuneGlow, glacialPlinthRuneMat);
    glacialPlinthRuneMesh.name = 'glacialSovereignPlinthRuneSocket';
    glacialPlinthRuneMesh.frustumCulled = false;

    const glacialTrophyPivot = new THREE.Group();
    glacialTrophyPivot.name = 'trophyPivot';
    glacialTrophyPivot.position.set(0, 1.25, 0);

    const halberdPivot = new THREE.Group();
    halberdPivot.name = 'halberdPivot';
    halberdPivot.position.set(0, 0, 0);
    halberdPivot.rotation.set(0, 0, -0.07); // regal -4 deg planted tilt

    const halberdBodyMesh = new THREE.Mesh(gg.halberdStatic, this.sharedStaticMat);
    halberdBodyMesh.name = 'glacialSovereignIceHalberdBody';
    halberdBodyMesh.frustumCulled = false;

    const halberdGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.56, 1.54, GLACIAL_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const halberdGlowMesh = new THREE.Mesh(gg.halberdGlow, halberdGlowMat);
    halberdGlowMesh.name = 'glacialSovereignHalberdCryoGlint';
    halberdGlowMesh.frustumCulled = false;
    halberdPivot.add(halberdBodyMesh, halberdGlowMesh);

    const frostCrownPivot = new THREE.Group();
    frostCrownPivot.name = 'frostCrownPivot';
    frostCrownPivot.position.set(0, 0.93, 0);

    const frostCrownBodyMesh = new THREE.Mesh(gg.frostCrownStatic, this.sharedStaticMat);
    frostCrownBodyMesh.name = 'glacialSovereignHexFrostCrown';
    frostCrownBodyMesh.frustumCulled = false;

    const frostCrownGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.52, 1.5, GLACIAL_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const frostCrownGemsMesh = new THREE.Mesh(gg.frostCrownGlow, frostCrownGlowMat);
    frostCrownGemsMesh.name = 'glacialSovereignFrostCrownGems';
    frostCrownGemsMesh.frustumCulled = false;

    const frostAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TROPHY_UV_VERT,
        fragmentShader: GLACIAL_CROWN_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uClaim: { value: 1.0 },
          uDeepFrost: { value: new THREE.Color(0.22, 0.78, 1.48) },
          uCryoGlint: { value: new THREE.Color(0.68, 1.56, GLACIAL_MAX_HDR) },
        },
      }),
    );
    const frostAuraMesh = new THREE.Mesh(gg.frostAuraRingGeo, frostAuraMat);
    frostAuraMesh.name = 'glacialSovereignCrownFrostAura';
    frostAuraMesh.renderOrder = 3;
    frostAuraMesh.frustumCulled = false;
    frostCrownPivot.add(frostCrownBodyMesh, frostCrownGemsMesh, frostAuraMesh);

    const frostMotesPivot = new THREE.Group();
    frostMotesPivot.name = 'frostMotesPivot';
    frostMotesPivot.position.set(0, 0.93, 0);
    const frostMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.62, 1.56, GLACIAL_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const frostMotes: THREE.Mesh[] = [];
    for (let m = 0; m < FROST_MOTE_COUNT; m++) {
      const fm = new THREE.Mesh(gg.frostMoteGeo, frostMoteMat);
      fm.name = `glacialSovereignFrostMote_${m}`;
      fm.renderOrder = 4;
      fm.frustumCulled = false;
      frostMotesPivot.add(fm);
      frostMotes.push(fm);
    }

    glacialTrophyPivot.add(halberdPivot, frostCrownPivot, frostMotesPivot);
    glacialRoot.add(glacialPlinthMesh, glacialPlinthRuneMesh, glacialTrophyPivot);
    root.add(glacialRoot);

    const glacialRig: GlacialSlotRig = {
      root: glacialRoot,
      trophyPivot: glacialTrophyPivot,
      halberdPivot,
      frostCrownPivot,
      frostMotesPivot,
      motes: frostMotes,
      plinthRuneMat: glacialPlinthRuneMat,
      halberdGlowMat,
      frostCrownGlowMat,
      frostAuraMat,
      moteMat: frostMoteMat,
    };

    // ------------------------------------------------------------------------
    // Kind 2: Tempest Dragon Plinth (`tempest_dragon_plinth`)
    // ------------------------------------------------------------------------
    const tempestRoot = new THREE.Group();
    tempestRoot.name = 'tempest_dragon_plinth';
    tempestRoot.visible = false;

    const tempestPlinthMesh = new THREE.Mesh(tg.plinthStatic, this.sharedStaticMat);
    tempestPlinthMesh.name = 'tempestDragonSlateBronzePlinth';
    tempestPlinthMesh.frustumCulled = false;

    const tempestPlinthRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.32, 1.48, TEMPEST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const tempestPlinthRuneMesh = new THREE.Mesh(tg.plinthRuneGlow, tempestPlinthRuneMat);
    tempestPlinthRuneMesh.name = 'tempestDragonPlinthRuneSocket';
    tempestPlinthRuneMesh.frustumCulled = false;

    const tempestTrophyPivot = new THREE.Group();
    tempestTrophyPivot.name = 'trophyPivot';
    tempestTrophyPivot.position.set(0, 1.38, 0);

    const dragonHornsMesh = new THREE.Mesh(tg.dragonHornsStatic, this.sharedStaticMat);
    dragonHornsMesh.name = 'tempestDragonCurvingRibbedHorns';
    dragonHornsMesh.frustumCulled = false;

    const hornGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.36, 1.56, TEMPEST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const dragonHornsGlowMesh = new THREE.Mesh(tg.dragonHornsGlow, hornGlowMat);
    dragonHornsGlowMesh.name = 'tempestDragonHornStormVeins';
    dragonHornsGlowMesh.frustumCulled = false;

    const stormSpherePivot = new THREE.Group();
    stormSpherePivot.name = 'stormSpherePivot';
    stormSpherePivot.position.set(0, 1.0, 0);

    const stormCageMesh = new THREE.Mesh(tg.stormSphereCageStatic, this.sharedStaticMat);
    stormCageMesh.name = 'tempestDragonBronzeStormCage';
    stormCageMesh.frustumCulled = false;

    const stormCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.34, 1.46, TEMPEST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const stormCoreMesh = new THREE.Mesh(tg.stormSphereCoreGlow, stormCoreMat);
    stormCoreMesh.name = 'tempestDragonCobaltStormSphere';
    stormCoreMesh.frustumCulled = false;

    const arcOuterMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TROPHY_UV_VERT,
        fragmentShader: TEMPEST_ARC_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uClaim: { value: 1.0 },
          uStormCobalt: { value: new THREE.Color(0.18, 0.72, 1.56) },
          uArcCyan: { value: new THREE.Color(0.56, 1.66, TEMPEST_MAX_HDR) },
        },
      }),
    );
    const arcBandOuterMesh = new THREE.Mesh(tg.arcBandOuterGeo, arcOuterMat);
    arcBandOuterMesh.name = 'tempestDragonOuterElectricArcBand';
    arcBandOuterMesh.rotation.set(0.42, 0, -0.28);
    arcBandOuterMesh.renderOrder = 3;
    arcBandOuterMesh.frustumCulled = false;

    const arcInnerMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TROPHY_UV_VERT,
        fragmentShader: TEMPEST_ARC_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 1.9 },
          uClaim: { value: 1.0 },
          uStormCobalt: { value: new THREE.Color(0.22, 0.78, 1.58) },
          uArcCyan: { value: new THREE.Color(0.62, 1.68, TEMPEST_MAX_HDR) },
        },
      }),
    );
    const arcBandInnerMesh = new THREE.Mesh(tg.arcBandInnerGeo, arcInnerMat);
    arcBandInnerMesh.name = 'tempestDragonInnerElectricArcBand';
    arcBandInnerMesh.rotation.set(-0.48, 0.7, 0.34);
    arcBandInnerMesh.renderOrder = 3;
    arcBandInnerMesh.frustumCulled = false;

    stormSpherePivot.add(stormCageMesh, stormCoreMesh, arcBandOuterMesh, arcBandInnerMesh);

    const windVanePivot = new THREE.Group();
    windVanePivot.name = 'windVanePivot';
    windVanePivot.position.set(0, 1.0, 0);

    const windVanesMesh = new THREE.Mesh(tg.windVanesStatic, this.sharedStaticMat);
    windVanesMesh.name = 'tempestDragonBronzeWindVanes';
    windVanesMesh.frustumCulled = false;

    const windVaneGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.42, 1.58, TEMPEST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const windVanesGlowMesh = new THREE.Mesh(tg.windVanesGlow, windVaneGlowMat);
    windVanesGlowMesh.name = 'tempestDragonWindVaneTipRunes';
    windVanesGlowMesh.frustumCulled = false;
    windVanePivot.add(windVanesMesh, windVanesGlowMesh);

    tempestTrophyPivot.add(dragonHornsMesh, dragonHornsGlowMesh, stormSpherePivot, windVanePivot);
    tempestRoot.add(tempestPlinthMesh, tempestPlinthRuneMesh, tempestTrophyPivot);
    root.add(tempestRoot);

    const tempestRig: TempestSlotRig = {
      root: tempestRoot,
      trophyPivot: tempestTrophyPivot,
      stormSpherePivot,
      windVanePivot,
      arcBandOuterMesh,
      arcBandInnerMesh,
      plinthRuneMat: tempestPlinthRuneMat,
      hornGlowMat,
      stormCoreMat,
      windVaneGlowMat,
      arcOuterMat,
      arcInnerMat,
    };

    // ------------------------------------------------------------------------
    // Kind 3: Nightlord Eclipse Plinth (`nightlord_eclipse_plinth`)
    // ------------------------------------------------------------------------
    const nightlordRoot = new THREE.Group();
    nightlordRoot.name = 'nightlord_eclipse_plinth';
    nightlordRoot.visible = false;

    const nightlordPlinthMesh = new THREE.Mesh(ng.plinthStatic, this.sharedStaticMat);
    nightlordPlinthMesh.name = 'nightlordObsidianAltarPlinth';
    nightlordPlinthMesh.frustumCulled = false;

    const nightlordPlinthRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(NIGHTLORD_RUNE_MAX_HDR, 1.18, NIGHTLORD_RUNE_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const nightlordPlinthRuneMesh = new THREE.Mesh(ng.plinthRuneGlow, nightlordPlinthRuneMat);
    nightlordPlinthRuneMesh.name = 'nightlordPlinthInlaidRunes';
    nightlordPlinthRuneMesh.frustumCulled = false;

    const nightlordTrophyPivot = new THREE.Group();
    nightlordTrophyPivot.name = 'trophyPivot';
    nightlordTrophyPivot.position.set(0, 1.28, 0);

    const talonsMesh = new THREE.Mesh(ng.talonsStatic, this.sharedStaticMat);
    talonsMesh.name = 'nightlordObsidianContainmentTalons';
    talonsMesh.frustumCulled = false;

    const darkSunPivot = new THREE.Group();
    darkSunPivot.name = 'darkSunPivot';
    darkSunPivot.position.set(0, 1.14, 0);

    const darkSunPlatesMesh = new THREE.Mesh(ng.darkSunPlatesStatic, this.sharedStaticMat);
    darkSunPlatesMesh.name = 'nightlordFracturedObsidianShell';
    darkSunPlatesMesh.frustumCulled = false;

    const darkSunVeinsMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(NIGHTLORD_MAX_HDR, 1.24, 1.56),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const darkSunVeinsMesh = new THREE.Mesh(ng.darkSunVeinsGlow, darkSunVeinsMat);
    darkSunVeinsMesh.name = 'nightlordFracturedDarkSunVeins';
    darkSunVeinsMesh.frustumCulled = false;
    darkSunPivot.add(darkSunPlatesMesh, darkSunVeinsMesh);

    const eclipseCoronaMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TROPHY_UV_VERT,
        fragmentShader: ECLIPSE_CORONA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uClaim: { value: 1.0 },
          uEclipseGold: { value: new THREE.Color(NIGHTLORD_MAX_HDR, 1.34, 0.44) },
          uCrimsonAmethyst: { value: new THREE.Color(1.48, 0.24, 1.58) },
        },
      }),
    );
    const eclipseCoronaMesh = new THREE.Mesh(ng.eclipseCoronaGeo, eclipseCoronaMat);
    eclipseCoronaMesh.name = 'nightlordEclipseCoronaRing';
    eclipseCoronaMesh.position.set(0, 1.14, 0);
    eclipseCoronaMesh.renderOrder = 3;
    eclipseCoronaMesh.frustumCulled = false;

    const ashShardRingPivot = new THREE.Group();
    ashShardRingPivot.name = 'ashShardRingPivot';
    ashShardRingPivot.position.set(0, 1.14, 0);

    const ashTipMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(NIGHTLORD_MAX_HDR, 1.28, 1.54),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const ashShards: THREE.Group[] = [];
    for (let s = 0; s < ASH_SHARD_COUNT; s++) {
      const shardPivot = new THREE.Group();
      shardPivot.name = `nightlordAshShardPivot_${s}`;
      const shardBody = new THREE.Mesh(ng.ashShardStatic, this.sharedStaticMat);
      shardBody.name = `nightlordAshShardBody_${s}`;
      shardBody.frustumCulled = false;
      const shardTip = new THREE.Mesh(ng.ashShardTipGlow, ashTipMat);
      shardTip.name = `nightlordAshShardTip_${s}`;
      shardTip.frustumCulled = false;
      shardPivot.add(shardBody, shardTip);
      ashShardRingPivot.add(shardPivot);
      ashShards.push(shardPivot);
    }

    nightlordTrophyPivot.add(talonsMesh, darkSunPivot, eclipseCoronaMesh, ashShardRingPivot);
    nightlordRoot.add(nightlordPlinthMesh, nightlordPlinthRuneMesh, nightlordTrophyPivot);
    root.add(nightlordRoot);

    const nightlordRig: NightlordSlotRig = {
      root: nightlordRoot,
      trophyPivot: nightlordTrophyPivot,
      darkSunPivot,
      eclipseCoronaMesh,
      ashShardRingPivot,
      ashShards,
      plinthRuneMat: nightlordPlinthRuneMat,
      darkSunVeinsMat,
      eclipseCoronaMat,
      ashTipMat,
    };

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
      targetClaim: 1,
      claimFactor: 1,
      proximityFactor: 0,
      root,
      solar: solarRig,
      glacial: glacialRig,
      tempest: tempestRig,
      nightlord: nightlordRig,
    };
  }

  private bindSlot(slot: MonumentSlot, entry: TrophyMonumentInstance, kindIdx: number): void {
    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : 1.0;
    const targetClaim = resolveTargetClaim(entry);
    const safeSeed = hashIdToUnitSeed(entry.id);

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
    slot.targetClaim = targetClaim;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    slot.solar.root.visible = kindIdx === 0;
    slot.glacial.root.visible = kindIdx === 1;
    slot.tempest.root.visible = kindIdx === 2;
    slot.nightlord.root.visible = kindIdx === 3;

    if (entry.snapClaim === true) {
      slot.claimFactor = targetClaim;
    } else if (changedKindOrId) {
      slot.claimFactor = entry.snapClaim === false ? 0 : targetClaim;
    }

    if (changedKindOrId) {
      slot.proximityFactor = 0;
      const basePhase = safeSeed * TAU;
      slot.solar.solarCoronaMat.uniforms.uPhase.value = basePhase;
      slot.glacial.frostAuraMat.uniforms.uPhase.value = basePhase;
      slot.tempest.arcOuterMat.uniforms.uPhase.value = basePhase;
      slot.tempest.arcInnerMat.uniforms.uPhase.value = basePhase + 1.9;
      slot.nightlord.eclipseCoronaMat.uniforms.uPhase.value = basePhase;
    }
  }

  private resetSlot(slot: MonumentSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.targetClaim = 0;
    slot.claimFactor = 0;
    slot.proximityFactor = 0;
    slot.root.visible = false;
    slot.solar.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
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

  setMonument(entry: TrophyMonumentInstance): boolean {
    if (this.disposed || !entry || typeof entry !== 'object') return false;
    if (typeof entry.id !== 'string' || entry.id.length === 0) return false;
    const kindIdx = resolveKindIndex(entry.kind);
    if (kindIdx < 0) return false;

    let idx = this.findSlotById(entry.id);
    if (idx < 0) {
      idx = this.findFreeSlot();
      if (idx < 0) return false;
    }

    const slot = this.slots[idx];
    this.bindSlot(slot, entry, kindIdx);
    this.rebuildActiveIds();
    this.animateSlot(slot, this.lastTime);
    return true;
  }

  removeMonument(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncMonuments(
    entries: readonly TrophyMonumentInstance[],
    dt: number,
    timeSec: number,
    camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
  ): void {
    if (this.disposed) return;

    this.slotMatched.fill(0);

    if (entries && typeof entries.length === 'number') {
      // Pass 1: update already-active IDs in place (zero heap allocations)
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

      // Pass 2: release stale slots
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i].active && this.slotMatched[i] === 0) {
          this.resetSlot(this.slots[i]);
        }
      }

      // Pass 3: bind newly added entries into free slots (deduplicating repeated IDs)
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
        this.resetSlot(this.slots[i]);
      }
    }

    this.rebuildActiveIds();
    this.update(dt, timeSec, camPos);
  }

  update(
    dt: number,
    timeSec: number,
    camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const safeTime = Number.isFinite(timeSec) ? timeSec : this.lastTime + safeDt;
    this.lastTime = safeTime;

    const hasCamPos =
      camPos != null &&
      typeof camPos === 'object' &&
      typeof camPos.x === 'number' &&
      Number.isFinite(camPos.x) &&
      typeof camPos.z === 'number' &&
      Number.isFinite(camPos.z);
    const hasCamY = hasCamPos && typeof camPos.y === 'number' && Number.isFinite(camPos.y);
    const cx = hasCamPos ? camPos.x : 0;
    const cy = hasCamY ? camPos.y : 0;
    const cz = hasCamPos ? camPos.z : 0;

    const proxSmooth = safeDt > 0 ? 1 - Math.exp(-safeDt * 5.2) : 1;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      // Smoothly ramp `claimFactor` toward `targetClaim` over `dt`
      if (safeDt > 0 && slot.claimFactor !== slot.targetClaim) {
        const diff = slot.targetClaim - slot.claimFactor;
        const rampRate = diff > 0 ? 1.35 : 1.85;
        const maxStep = safeDt * rampRate;
        if (Math.abs(diff) <= maxStep) {
          slot.claimFactor = slot.targetClaim;
        } else {
          slot.claimFactor = clamp(slot.claimFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      // Compute subtle proximity presence boost within TROPHY_MONUMENTS_PROXIMITY_RADIUS (9.0m)
      let targetProx = 0;
      if (hasCamPos) {
        const dx = cx - slot.x;
        const dy = hasCamY ? cy - slot.y : 0;
        const dz = cz - slot.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < TROPHY_MONUMENTS_PROXIMITY_RADIUS) {
          targetProx = smoothstep(TROPHY_MONUMENTS_PROXIMITY_RADIUS, 1.8, dist);
        }
      }
      slot.proximityFactor = clamp(lerp(slot.proximityFactor, targetProx, proxSmooth), 0, 1);

      this.animateSlot(slot, safeTime);
    }
  }

  private animateSlot(slot: MonumentSlot, time: number): void {
    const kindIdx = slot.kindIdx;
    if (kindIdx < 0 || kindIdx > 3) return;

    const c = clamp(slot.claimFactor, 0, 1);
    const manifested = c >= 0.02;
    const prox = clamp(slot.proximityFactor, 0, 1) * c;
    const phase = slot.seed * TAU;
    const breath = 0.92 + 0.08 * Math.sin(time * 2.4 + phase);

    // Smooth `easeOutBack` manifestation scale & rise curve
    const riseScale = manifested ? Math.max(0.02, easeOutBack(c)) : 0.01;
    const riseDropY = -0.2 * (1 - smoothstep(0, 0.85, c));

    // Plinth rune glow stays softly dignified when dormant (0.22), radiant when claimed (<= 1.0)
    const plinthLum = clamp(lerp(0.22, 0.9, c) + prox * 0.1, 0.18, 1.0) * breath;
    const trophyLum = clamp(lerp(0.45, 0.92, c) + prox * 0.08, 0.3, 1.0) * breath;
    const shaderClaim = clamp(c + prox * 0.12, 0, 1);

    if (kindIdx === 0) {
      // Kind 0: Solar Seraph Plinth (`solar_seraph_plinth`)
      const rig = slot.solar;
      setClampedRGB(
        SCRATCH_COLOR,
        SOLAR_MAX_HDR * plinthLum,
        1.32 * plinthLum,
        0.42 * plinthLum,
        SOLAR_MAX_HDR,
      );
      rig.plinthRuneMat.color.copy(SCRATCH_COLOR);

      rig.trophyPivot.visible = manifested;
      rig.trophyPivot.position.set(0, 1.42 + riseDropY, 0);
      rig.trophyPivot.scale.set(riseScale, riseScale, riseScale);

      if (manifested) {
        const hover = Math.sin(time * 1.7 + phase) * (0.032 + prox * 0.014);
        const spinRate = 0.42 + prox * 0.2;

        // Counter-rotating sunburst halos around distinct tilted axes
        rig.sunHaloOuterPivot.position.set(0, 1.0 + hover * 0.8, 0);
        rig.sunHaloOuterPivot.rotation.set(
          Math.sin(time * 0.65 + phase) * 0.1,
          Math.cos(time * 0.52 + phase) * 0.14,
          time * spinRate + phase,
        );

        rig.sunHaloInnerPivot.position.set(0, 1.0 + hover, 0);
        rig.sunHaloInnerPivot.rotation.set(
          0.18 + Math.cos(time * 0.78 + phase) * 0.12,
          time * 0.34 + phase,
          -time * (spinRate * 1.48) - phase,
        );

        // Levitating faceted Dawn-Crystal core
        rig.dawnCrystalPivot.position.set(0, 1.0 + hover * 1.15, 0);
        rig.dawnCrystalPivot.rotation.set(
          Math.sin(time * 1.1 + phase) * 0.1,
          time * (0.72 + prox * 0.25) + phase,
          Math.cos(time * 0.95 + phase) * 0.08,
        );

        setClampedRGB(
          SCRATCH_COLOR,
          SOLAR_MAX_HDR * trophyLum,
          1.36 * trophyLum,
          0.46 * trophyLum,
          SOLAR_MAX_HDR,
        );
        rig.dawnCrystalMat.color.copy(SCRATCH_COLOR);

        rig.solarCoronaMat.uniforms.uTime.value = time;
        rig.solarCoronaMat.uniforms.uClaim.value = shaderClaim;
      }
      return;
    }

    if (kindIdx === 1) {
      // Kind 1: Glacial Sovereign Plinth (`glacial_sovereign_plinth`)
      const rig = slot.glacial;
      setClampedRGB(
        SCRATCH_COLOR,
        0.46 * plinthLum,
        1.44 * plinthLum,
        GLACIAL_MAX_HDR * plinthLum,
        GLACIAL_MAX_HDR,
      );
      rig.plinthRuneMat.color.copy(SCRATCH_COLOR);

      rig.trophyPivot.visible = manifested;
      rig.trophyPivot.position.set(0, 1.25 + riseDropY, 0);
      rig.trophyPivot.scale.set(riseScale, riseScale, riseScale);

      if (manifested) {
        const hover = Math.sin(time * 1.85 + phase) * (0.036 + prox * 0.015);
        const crownSpin = 0.56 + prox * 0.24;

        // Subtle regal tremor / presence breath on the planted ceremonial halberd (-4 deg tilt)
        rig.halberdPivot.rotation.set(
          Math.sin(time * 0.9 + phase) * 0.012,
          Math.sin(time * 0.55 + phase) * 0.03,
          -0.07 + Math.cos(time * 0.8 + phase) * 0.008,
        );

        // Smoothly rotating floating 6-sided hexagonal frost-crown around the shaft
        rig.frostCrownPivot.position.set(0, 0.93 + hover, 0);
        rig.frostCrownPivot.rotation.set(
          0.08 * Math.sin(time * 1.05 + phase),
          time * crownSpin + phase,
          -0.07 + 0.07 * Math.cos(time * 0.95 + phase),
        );

        // 6 orbiting faceted diamond frost motes circling cleanly outside the hex crown
        rig.frostMotesPivot.position.set(0, 0.93, 0);
        const moteOrbitSpeed = 0.72 + prox * 0.26;
        for (let m = 0; m < FROST_MOTE_COUNT; m++) {
          const fm = rig.motes[m];
          const frac = m / FROST_MOTE_COUNT;
          const ang = frac * TAU - time * moteOrbitSpeed + phase;
          const rad = 0.84 + 0.04 * Math.sin(time * 1.9 + m * 1.3 + phase);
          const my = Math.sin(time * 1.6 + frac * TAU * 2.0 + phase) * 0.26;
          fm.position.set(Math.cos(ang) * rad, my, Math.sin(ang) * rad);
          fm.rotation.set(time * 1.4 + m, ang, time * 1.1 + m);
          const sc = 0.86 + 0.18 * Math.sin(time * 2.4 + m * 1.7 + phase);
          fm.scale.set(sc, sc, sc);
        }

        setClampedRGB(
          SCRATCH_COLOR,
          0.56 * trophyLum,
          1.54 * trophyLum,
          GLACIAL_MAX_HDR * trophyLum,
          GLACIAL_MAX_HDR,
        );
        rig.halberdGlowMat.color.copy(SCRATCH_COLOR);
        setClampedRGB(
          SCRATCH_COLOR,
          0.52 * trophyLum,
          1.5 * trophyLum,
          GLACIAL_MAX_HDR * trophyLum,
          GLACIAL_MAX_HDR,
        );
        rig.frostCrownGlowMat.color.copy(SCRATCH_COLOR);
        setClampedRGB(
          SCRATCH_COLOR,
          0.62 * trophyLum,
          1.56 * trophyLum,
          GLACIAL_MAX_HDR * trophyLum,
          GLACIAL_MAX_HDR,
        );
        rig.moteMat.color.copy(SCRATCH_COLOR);

        rig.frostAuraMat.uniforms.uTime.value = time;
        rig.frostAuraMat.uniforms.uClaim.value = shaderClaim;
      }
      return;
    }

    if (kindIdx === 2) {
      // Kind 2: Tempest Dragon Plinth (`tempest_dragon_plinth`)
      const rig = slot.tempest;
      setClampedRGB(
        SCRATCH_COLOR,
        0.32 * plinthLum,
        1.48 * plinthLum,
        TEMPEST_MAX_HDR * plinthLum,
        TEMPEST_MAX_HDR,
      );
      rig.plinthRuneMat.color.copy(SCRATCH_COLOR);

      rig.trophyPivot.visible = manifested;
      rig.trophyPivot.position.set(0, 1.38 + riseDropY, 0);
      rig.trophyPivot.scale.set(riseScale, riseScale, riseScale);

      if (manifested) {
        const hover = Math.sin(time * 2.1 + phase) * (0.036 + prox * 0.016);
        const coreSpin = 0.82 + prox * 0.34;
        const vaneSpin = 1.42 + prox * 0.48;

        // Levitating cobalt & bronze-caged Storm-Sphere core
        rig.stormSpherePivot.position.set(0, 1.0 + hover, 0);
        rig.stormSpherePivot.rotation.set(
          0.22 * Math.sin(time * 1.15 + phase),
          time * coreSpin + phase,
          0.18 * Math.cos(time * 0.95 + phase),
        );

        // Counter-tumbling electric-cyan arc bands
        rig.arcBandOuterMesh.rotation.set(
          0.42 + Math.sin(time * 1.3 + phase) * 0.14,
          time * 1.25 + phase,
          -0.28 + Math.cos(time * 1.1 + phase) * 0.12,
        );
        rig.arcBandInnerMesh.rotation.set(
          -0.48 + Math.cos(time * 1.45 + phase) * 0.16,
          -time * 1.65 - phase,
          0.34 + Math.sin(time * 1.2 + phase) * 0.14,
        );

        // Smoothly spinning bronze wind-vanes around the storm core
        rig.windVanePivot.position.set(0, 1.0 + hover * 0.7, 0);
        rig.windVanePivot.rotation.set(
          0.12 * Math.sin(time * 0.9 + phase),
          -time * vaneSpin - phase,
          0.1 * Math.cos(time * 0.8 + phase),
        );

        rig.arcOuterMat.uniforms.uTime.value = time;
        rig.arcOuterMat.uniforms.uClaim.value = shaderClaim;
        rig.arcInnerMat.uniforms.uTime.value = time;
        rig.arcInnerMat.uniforms.uClaim.value = shaderClaim;

        setClampedRGB(
          SCRATCH_COLOR,
          0.36 * trophyLum,
          1.56 * trophyLum,
          TEMPEST_MAX_HDR * trophyLum,
          TEMPEST_MAX_HDR,
        );
        rig.hornGlowMat.color.copy(SCRATCH_COLOR);
        setClampedRGB(
          SCRATCH_COLOR,
          0.34 * trophyLum,
          1.46 * trophyLum,
          TEMPEST_MAX_HDR * trophyLum,
          TEMPEST_MAX_HDR,
        );
        rig.stormCoreMat.color.copy(SCRATCH_COLOR);
        setClampedRGB(
          SCRATCH_COLOR,
          0.42 * trophyLum,
          1.58 * trophyLum,
          TEMPEST_MAX_HDR * trophyLum,
          TEMPEST_MAX_HDR,
        );
        rig.windVaneGlowMat.color.copy(SCRATCH_COLOR);
      }
      return;
    }

    // Kind 3: Nightlord Eclipse Plinth (`nightlord_eclipse_plinth`)
    const rig = slot.nightlord;
    setClampedRGB(
      SCRATCH_COLOR,
      NIGHTLORD_RUNE_MAX_HDR * plinthLum,
      1.18 * plinthLum,
      NIGHTLORD_RUNE_MAX_HDR * plinthLum,
      NIGHTLORD_RUNE_MAX_HDR,
    );
    rig.plinthRuneMat.color.copy(SCRATCH_COLOR);

    rig.trophyPivot.visible = manifested;
    rig.trophyPivot.position.set(0, 1.28 + riseDropY, 0);
    rig.trophyPivot.scale.set(riseScale, riseScale, riseScale);

    if (manifested) {
      const hover = Math.sin(time * 1.55 + phase) * (0.034 + prox * 0.015);
      const darkSunSpin = 0.34 + prox * 0.16;
      const shardOrbitSpeed = 0.46 + prox * 0.18;

      // Slowly rotating Fractured Dark-Sun Eclipse Sphere
      rig.darkSunPivot.position.set(0, 1.14 + hover, 0);
      rig.darkSunPivot.rotation.set(
        0.18 * Math.sin(time * 0.72 + phase),
        time * darkSunSpin + phase,
        0.14 * Math.cos(time * 0.64 + phase),
      );

      // Razor-thin crimson-amethyst & gold eclipse corona framing the Dark-Sun
      rig.eclipseCoronaMesh.position.set(0, 1.14 + hover, 0);
      rig.eclipseCoronaMesh.rotation.set(
        0.14 * Math.sin(time * 0.6 + phase),
        0.18 * Math.cos(time * 0.48 + phase),
        time * 0.18 + phase,
      );

      // 8 Faceted Obsidian & Gold-Tipped Ash Shards orbiting cleanly at r = 0.88m
      rig.ashShardRingPivot.position.set(0, 1.14 + hover * 0.65, 0);
      rig.ashShardRingPivot.rotation.set(
        0.18 + 0.06 * Math.sin(time * 0.65 + phase),
        -time * shardOrbitSpeed - phase,
        -0.12 + 0.05 * Math.cos(time * 0.58 + phase),
      );
      for (let s = 0; s < ASH_SHARD_COUNT; s++) {
        const sh = rig.ashShards[s];
        const frac = s / ASH_SHARD_COUNT;
        const ang = frac * TAU;
        const rad = 0.88;
        const sy = Math.sin(time * 1.4 + frac * TAU * 2.0 + phase) * 0.11;
        sh.position.set(Math.cos(ang) * rad, sy, Math.sin(ang) * rad);
        sh.rotation.set(
          0.35 * Math.sin(time * 1.2 + s * 1.1 + phase),
          ang + time * 0.9,
          0.28 * Math.cos(time * 1.05 + s * 1.4 + phase),
        );
      }

      rig.eclipseCoronaMat.uniforms.uTime.value = time;
      rig.eclipseCoronaMat.uniforms.uClaim.value = shaderClaim;

      setClampedRGB(
        SCRATCH_COLOR,
        NIGHTLORD_MAX_HDR * trophyLum,
        1.24 * trophyLum,
        1.56 * trophyLum,
        NIGHTLORD_MAX_HDR,
      );
      rig.darkSunVeinsMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(
        SCRATCH_COLOR,
        NIGHTLORD_MAX_HDR * trophyLum,
        1.28 * trophyLum,
        1.54 * trophyLum,
        NIGHTLORD_MAX_HDR,
      );
      rig.ashTipMat.color.copy(SCRATCH_COLOR);
    }
  }

  getClaimFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].claimFactor;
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
