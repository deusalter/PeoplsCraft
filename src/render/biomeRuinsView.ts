// Sculpted 3D Ancient Biome Ruin Landmarks (`BiomeRuinsView`):
// Renders four pooled, zero-allocation, monumental, proximity-responsive ancient biome ruins
// for PeoplsCraft exploration landmarks (front facing +Z, flush minY = 0.000):
//   1. Sunstone Aqueduct Arch (`sunstone_aqueduct_arch`, width ~4.10m, height ~4.35m):
//      - Cracked stepped travertine-limestone masonry piers (`x = ±1.48m`) with beveled capital
//        cornices, weathered crack-notch reliefs, and grounded fallen ashlar blocks flush at y = 0.000.
//      - Monumental semicircular arch assembled from 11 distinct interlocking chamfered travertine
//        voussoir wedges crowned by an oversized sculpted projecting keystone, weathered broken
//        aqueduct entablature, and an open shallow water-channel trough along the top parapet.
//      - Burnished warm-gold sun-disc & ray inlay medallions proud on both front & rear keystone
//        faces plus gold solar frieze bands along the pier capitals (<= 1.72 HDR).
//      - Hanging emerald ivy-vine ribbons (`ivyPivotL`, `ivyPivotR`) with faceted leaf clusters
//        swaying in the breeze + 6 rising golden sun-motes (`sunMotesPivot`) and soft archway
//        sunlight aura (`SUN_ARCH_AURA_FRAG`, NormalBlending, <= 1.72 HDR).
//   2. Glacial Observatory Dome (`glacial_observatory_dome`, width ~3.85m, height ~4.25m):
//      - Octagonal stepped frost-granite astral dais (`minY = 0.000`) with proud antique-brass
//        floor meridian compass inlays and grounded sculpted translucent-blue faceted icicle
//        spire clusters rooted firmly into plinth ledges and sheared dome eaves.
//      - 4 sweeping curved frost-granite observatory dome ribs bound by proud antique-brass
//        structural straps rising into an asymmetric shattered open-sky ruin crown (2 full-arc
//        broken ribs joined by a fractured oculus arc, 2 dramatically sheared front ribs).
//      - Carved central granite-and-brass instrument pedestal (`y = 2.25m`) cradling a large
//        tilted beveled gilded-brass & cryo-glass meridian armillary ring (`meridianRingPivot`,
//        r = 0.88m) framing a turning faceted cryo-azure astral lens core (`astralLensPivot`,
//        <= 1.76 HDR) wrapped in a Fresnel crystal shimmer shell (`CRYO_LENS_FRAG`, NormalBlending).
//   3. Basalt Forge Monolith (`basalt_forge_monolith`, width ~3.30m, height ~4.40m):
//      - Grounded stepped dark volcanic-basalt plinth (`minY = 0.000`) flanked by hexagonal basalt
//        columns rising into a fractured asymmetric obsidian-basalt crucible tower with beveled
//        sheer facets and a jagged split volcanic crown.
//      - Heavy chamfered antique-bronze furnace grate bars bolted across a deep recessed glowing
//        magma crucible core (`FORGE_MONOLITH_MAGMA_FRAG`, NormalBlending, <= 1.72 HDR) plus
//        branching molten-amber fissure veins sitting cleanly proud (+0.025m) along the flanks.
//      - Two articulated 7-link sculpted dark-iron forge chains (`forgeChainPivotL`,
//        `forgeChainPivotR`) hanging from bolted bronze shoulder brackets swaying with weighted
//        pendulum motion + 8 rising glowing cinder motes (`cinderMotesPivot`, <= 1.72 HDR).
//   4. Void Spire Obelisk (`void_spire_obelisk`, width ~3.20m, height ~4.75m):
//      - Grounded stepped circular obsidian-slate & antique-gold ritual dais (`minY = 0.000`,
//        r = 1.60m) anchored by 4 grounded angled obsidian ward-buttresses and inlaid with a
//        glowing eclipse ritual circle (`VOID_DAIS_RUNE_FRAG`, NormalBlending, <= 1.78 HDR).
//      - 3 levitating rune-carved obsidian spire tiers (`voidTier1Pivot`, `voidTier2Pivot`,
//        `voidTier3Pivot`) separated by generous clear ~0.23-0.24m levitation air-gaps, bound by
//        crisp beveled golden eclipse bands with proud lavender-gold runes and a void apex core.
//      - 6 sculpted tapered obsidian shards (`voidShardsPivot`) orbiting smoothly at generous
//        clear radius r = 1.38-1.55m (>= 0.70m daylight clearance, zero clipping).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, wedged & swept sculpted geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`BIOME_RUINS_MAX_HDR`) across colors, uniforms & GLSL fragments.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, and `normal`.
//   - Architectural vertex-baker (`bakeArchitecturalGeo` / `reBakeArchAfterTransform`) attenuating
//     horizontal top-cap rim lighting by `(1 - ny * ny * 0.85)`, decoding sRGB->linear
//     (`Math.pow(c, 2.2)`), and enforcing a hard top-cap linear luminance clamp
//     (`<= BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA`) for every vertex with `ny > 0.5`.
//   - Zero per-frame heap allocations inside `syncRuins`, `setRuin`, `removeRuin`, `update`, `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type BiomeRuinKind =
  | 'sunstone_aqueduct_arch'
  | 'glacial_observatory_dome'
  | 'basalt_forge_monolith'
  | 'void_spire_obelisk';

export const BIOME_RUINS_MAX_HDR = 1.8;
export const BIOME_RUINS_PROXIMITY_RADIUS = 10.0;
export const BIOME_RUINS_DEFAULT_POOL_SIZE = 24;
export const BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA = Math.pow(0.82, 2.2);

export const BIOME_RUIN_KINDS: readonly BiomeRuinKind[] = [
  'sunstone_aqueduct_arch',
  'glacial_observatory_dome',
  'basalt_forge_monolith',
  'void_spire_obelisk',
] as const;

export interface BiomeRuinSpec {
  readonly kind: BiomeRuinKind;
  readonly label: string;
  readonly biomeTheme: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly maxHdr: number;
}

export const BIOME_RUIN_SPECS: Readonly<Record<BiomeRuinKind, BiomeRuinSpec>> = {
  sunstone_aqueduct_arch: {
    kind: 'sunstone_aqueduct_arch',
    label: 'Sunstone Aqueduct Arch',
    biomeTheme: 'Sunlit Travertine & Terraced Valley',
    footprintRadius: 2.25,
    approxWidth: 4.1,
    approxHeight: 4.57,
    maxHdr: 1.72,
  },
  glacial_observatory_dome: {
    kind: 'glacial_observatory_dome',
    label: 'Glacial Observatory Dome',
    biomeTheme: 'Highland Frost & Astral Peak',
    footprintRadius: 2.15,
    approxWidth: 3.85,
    approxHeight: 4.25,
    maxHdr: 1.76,
  },
  basalt_forge_monolith: {
    kind: 'basalt_forge_monolith',
    label: 'Basalt Forge Monolith',
    biomeTheme: 'Volcanic Caldera & Crucible Rift',
    footprintRadius: 1.95,
    approxWidth: 3.3,
    approxHeight: 4.4,
    maxHdr: 1.72,
  },
  void_spire_obelisk: {
    kind: 'void_spire_obelisk',
    label: 'Void Spire Obelisk',
    biomeTheme: 'Nightlord Eclipse & Astral Abyss',
    footprintRadius: 1.95,
    approxWidth: 3.2,
    approxHeight: 4.75,
    maxHdr: 1.78,
  },
};

export interface BiomeRuinEntry {
  id: string;
  kind: BiomeRuinKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  resonance?: number; // optional 0..1 awakening/resonance override
}

export interface BiomeRuinsViewOptions {
  maxRuins?: number; // default 24, clamped [0, 64]
}

const TAU = Math.PI * 2;
const SUN_MOTE_COUNT = 6;
const FORGE_CINDER_COUNT = 8;
const VOID_SHARD_COUNT = 6;
const SUN_MAX_HDR = 1.72;
const GLACIAL_MAX_HDR = 1.76;
const FORGE_MAX_HDR = 1.72;
const VOID_MAX_HDR = 1.78;
const TOP_CAP_LUMA_SAFE = BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA * 0.995;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'sunstone_aqueduct_arch':
      return 0;
    case 'glacial_observatory_dome':
      return 1;
    case 'basalt_forge_monolith':
      return 2;
    case 'void_spire_obelisk':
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
// 2. Material Palette (Rich Ancient Ruin sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // Sunstone Aqueduct Arch
  travertine: { base: [0.69, 0.59, 0.44], rim: [0.83, 0.74, 0.57], ao: 0.28, spec: 0.08, rimStr: 0.34 },
  travertineWarm: { base: [0.74, 0.62, 0.44], rim: [0.87, 0.76, 0.56], ao: 0.26, spec: 0.09, rimStr: 0.35 },
  travertineShadow: { base: [0.47, 0.39, 0.29], rim: [0.64, 0.55, 0.41], ao: 0.34, spec: 0.06, rimStr: 0.3 },
  travertineCrack: { base: [0.24, 0.19, 0.14], rim: [0.38, 0.31, 0.23], ao: 0.36, spec: 0.04, rimStr: 0.22 },
  travertineMossy: { base: [0.45, 0.46, 0.32], rim: [0.62, 0.64, 0.46], ao: 0.3, spec: 0.06, rimStr: 0.3 },
  sunGold: { base: [0.78, 0.6, 0.22], rim: [0.95, 0.84, 0.45], ao: 0.18, spec: 0.46, rimStr: 0.46 },
  sunGoldDark: { base: [0.58, 0.42, 0.16], rim: [0.82, 0.67, 0.32], ao: 0.22, spec: 0.38, rimStr: 0.42 },
  ivyVine: { base: [0.2, 0.34, 0.16], rim: [0.35, 0.52, 0.26], ao: 0.3, spec: 0.08, rimStr: 0.32 },
  ivyEmerald: { base: [0.16, 0.48, 0.24], rim: [0.34, 0.72, 0.4], ao: 0.24, spec: 0.12, rimStr: 0.38 },
  ivyDark: { base: [0.11, 0.33, 0.17], rim: [0.24, 0.54, 0.29], ao: 0.28, spec: 0.1, rimStr: 0.34 },
  aqueductPatina: { base: [0.19, 0.39, 0.42], rim: [0.36, 0.6, 0.64], ao: 0.22, spec: 0.24, rimStr: 0.3 },

  // Glacial Observatory Dome
  frostGranite: { base: [0.46, 0.52, 0.6], rim: [0.68, 0.76, 0.86], ao: 0.28, spec: 0.14, rimStr: 0.4 },
  frostSlate: { base: [0.31, 0.38, 0.47], rim: [0.52, 0.62, 0.74], ao: 0.32, spec: 0.16, rimStr: 0.42 },
  frostShadow: { base: [0.21, 0.27, 0.35], rim: [0.39, 0.48, 0.6], ao: 0.34, spec: 0.12, rimStr: 0.38 },
  glacialIce: { base: [0.44, 0.68, 0.82], rim: [0.72, 0.9, 0.98], ao: 0.18, spec: 0.42, rimStr: 0.48 },
  glacialIceDeep: { base: [0.25, 0.5, 0.68], rim: [0.54, 0.79, 0.94], ao: 0.22, spec: 0.38, rimStr: 0.46 },
  antiqueBrass: { base: [0.72, 0.55, 0.24], rim: [0.92, 0.79, 0.44], ao: 0.2, spec: 0.44, rimStr: 0.46 },
  gildedBrass: { base: [0.8, 0.64, 0.27], rim: [0.96, 0.86, 0.5], ao: 0.18, spec: 0.48, rimStr: 0.48 },

  // Basalt Forge Monolith
  basaltDark: { base: [0.17, 0.17, 0.2], rim: [0.36, 0.37, 0.43], ao: 0.32, spec: 0.16, rimStr: 0.44 },
  basaltChar: { base: [0.12, 0.12, 0.14], rim: [0.29, 0.28, 0.33], ao: 0.36, spec: 0.18, rimStr: 0.42 },
  basaltRidge: { base: [0.25, 0.24, 0.27], rim: [0.48, 0.44, 0.48], ao: 0.28, spec: 0.2, rimStr: 0.46 },
  antiqueBronze: { base: [0.58, 0.4, 0.2], rim: [0.84, 0.64, 0.36], ao: 0.22, spec: 0.42, rimStr: 0.48 },
  forgeIron: { base: [0.22, 0.21, 0.24], rim: [0.46, 0.45, 0.5], ao: 0.28, spec: 0.36, rimStr: 0.46 },

  // Void Spire Obelisk
  obsidianDark: { base: [0.14, 0.12, 0.2], rim: [0.38, 0.33, 0.56], ao: 0.3, spec: 0.28, rimStr: 0.5 },
  obsidianFacet: { base: [0.2, 0.17, 0.29], rim: [0.48, 0.42, 0.7], ao: 0.26, spec: 0.34, rimStr: 0.52 },
  obsidianSlate: { base: [0.24, 0.22, 0.32], rim: [0.46, 0.44, 0.62], ao: 0.3, spec: 0.2, rimStr: 0.44 },
  eclipseGold: { base: [0.8, 0.62, 0.24], rim: [0.96, 0.85, 0.48], ao: 0.18, spec: 0.48, rimStr: 0.48 },
  eclipseGoldDark: { base: [0.58, 0.44, 0.18], rim: [0.82, 0.68, 0.34], ao: 0.22, spec: 0.4, rimStr: 0.44 },
} as const satisfies Record<string, MatTone>;

// ============================================================================
// 3. Shared Scratch Objects & Architectural Vertex-Baker (Top-Cap Luma Guarded)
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
}

/**
 * Final hard top-cap linear luminance safety guard:
 * Guarantees that EVERY vertex with upward-facing normal (`ny > 0.5`) has linear luminance
 * `0.2126*r + 0.7152*g + 0.0722*b <= BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA` (scaled to 99.5%
 * of cap when exceeded) so zero stone ledges, arch crowns, or plinth tops blow out to white.
 */
function enforceTopCapLuminanceGuard(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!nAttr || !cAttr) return geo;

  const nArr = nAttr.array as Float32Array;
  const cArr = cAttr.array as Float32Array;
  const count = cAttr.count;
  let modified = false;

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, 1) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, 1) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, 1) : 0;

    const ny = nArr[o + 1];
    if (ny > 0.5) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (luma > BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA) {
        const sc = TOP_CAP_LUMA_SAFE / luma;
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
 * highlight into vertex colors, explicitly attenuating horizontal top-cap rim lighting by
 * `(1 - ny * ny * 0.85)`, decoding sRGB->linear (`Math.pow(c, 2.2)`), and enforcing the hard
 * top-cap linear luminance clamp (`<= BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA`) for `ny > 0.5`.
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
  const aoStrength = opts.aoStrength ?? 0.26;
  const rimPower = opts.rimPower ?? 1.9;
  const rimStrength = opts.rimStrength ?? 0.4;
  const metallicSpec = opts.metallicSpec ?? 0.16;
  const decodeSrgb = opts.decodeSrgb ?? true;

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

    // Attenuate horizontal top-cap rim lighting by `(1 - ny * ny * 0.85)`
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

    let rLin = decodeSrgb ? srgbToLinear(rRaw) : rRaw;
    let gLin = decodeSrgb ? srgbToLinear(gRaw) : gRaw;
    let bLin = decodeSrgb ? srgbToLinear(bRaw) : bRaw;

    if (ny > 0.5) {
      const luma = 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
      if (luma > BIOME_RUINS_TOP_CAP_MAX_LINEAR_LUMA) {
        const sc = TOP_CAP_LUMA_SAFE / luma;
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

/**
 * Re-computes world-space normals and re-bakes architectural vertex shading AFTER rotating or
 * positioning each individual material part (BEFORE merging) so multi-material colors never
 * overwrite each other and rotated surfaces always satisfy the top-cap luminance guard.
 */
function reBakeArchAfterTransform(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: ArchBakeOpts = {},
): THREE.BufferGeometry {
  const nonIdx = ensureNonIndexedValid(geo);
  return bakeArchitecturalGeo(nonIdx, base, rim, opts);
}

/**
 * Enforces the Per-Part Transform & Bake Rule: transforms a single raw subpart to its world
 * position/orientation, optionally clamps `minY >= 0`, re-bakes architectural vertex lighting
 * using its own `MatTone`, and appends it to `parts`.
 */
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
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz);
  if (clampFloor) clampGeoMinY(rawGeo, 0);
  const baked = reBakeArchAfterTransform(rawGeo, tone.base, tone.rim, {
    aoStrength: tone.ao,
    metallicSpec: tone.spec,
    rimStrength: tone.rimStr,
  });
  parts.push(baked);
}

/**
 * Bakes linear luminous vertex shading in `[0.45, 1.0]` for glowing emissive accents whose HDR
 * tint is controlled via `MeshBasicMaterial.color` (strictly clamped <= 1.80).
 */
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
      Math.abs(nz) * 0.52 + Math.max(0, ny) * 0.42 + Math.abs(nx) * 0.28,
    );
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, 1);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, 1);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, 1);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function mergeSculptedGeos(
  parts: THREE.BufferGeometry[],
  applyTopCapGuard = true,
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
      col.fill(0.5, off * 3, (off + count) * 3);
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
  if (applyTopCapGuard) enforceTopCapLuminanceGuard(merged);
  return merged;
}

// ============================================================================
// 4. Sculpted Procedural Monument Geometry Builders (Zero Cubic Primitives)
// ============================================================================

/**
 * Lofts an architectural chamfered masonry block/plinth/beam/slab with 8 beveled vertical
 * edges and beveled top/bottom lips (base flush at y = 0, top at y = height).
 */
function buildRawChamferedBeam(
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
  const b = Math.min(bevel, hw * 0.42, hd * 0.42, height * 0.36);
  const bY = Math.min(b, height * 0.22);
  const topTaperX = opts.topTaperX ?? 1.0;
  const topTaperZ = opts.topTaperZ ?? 1.0;
  const botTaperX = opts.bottomTaperX ?? 1.0;
  const botTaperZ = opts.bottomTaperZ ?? 1.0;
  const topOffX = opts.topOffsetX ?? 0;
  const topOffZ = opts.topOffsetZ ?? 0;

  const profileY = [0, bY, height - bY, height];
  const insetXZ = [b * 0.45, 0, 0, b * 0.52];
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

interface TurnedRing {
  y: number;
  rx: number;
  rz?: number;
  xOff?: number;
  zOff?: number;
  fluteAmp?: number;
  twist?: number;
}

/**
 * Multi-ring turned/polygonal loft builder for octagonal stepped daises, circular ritual
 * platforms, hexagonal basalt columns, icicle spires, obsidian obelisk tiers, and crystal cores.
 */
function buildRawTurnedLoft(
  rings: readonly TurnedRing[],
  sides: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    fluteLobes?: number;
    angleOffset?: number;
  } = {},
): THREE.BufferGeometry {
  const nRings = rings.length;
  const capTop = opts.capTop ?? true;
  const capBottom = opts.capBottom ?? true;
  const fluteLobes = opts.fluteLobes ?? 0;
  const angleOffset = opts.angleOffset ?? 0;

  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const rx = ring.rx;
    const rz = ring.rz ?? rx;
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const fAmp = ring.fluteAmp ?? 0;
    const twist = ring.twist ?? 0;
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist + angleOffset;
      const flute = fAmp !== 0 && fluteLobes > 0 ? 1 + fAmp * Math.cos(u * TAU * fluteLobes) : 1;
      pos.push(xOff + Math.sin(a) * rx * flute, ring.y, zOff + Math.cos(a) * rz * flute);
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
 * Builds a single beveled masonry voussoir wedge in XY plane centered on arch origin `(0, 0, 0)`
 * spanning angular sector `[angleStart, angleEnd]` and radial span `[rInner, rOuter]` with
 * chamfered front/back faces for crisp interlocking mortar seams.
 */
function buildRawVoussoirWedge(
  rInner: number,
  rOuter: number,
  angleStart: number,
  angleEnd: number,
  depth: number,
  bevel: number,
): THREE.BufferGeometry {
  const hd = depth * 0.5;
  const bz = Math.min(bevel, hd * 0.42);
  const br = Math.min(bevel, (rOuter - rInner) * 0.22);
  const ba = Math.min(0.018, (angleEnd - angleStart) * 0.14);

  const zLayers = [-hd, -hd + bz, hd - bz, hd];
  const rInsets = [br * 0.7, 0, 0, br * 0.7];
  const aInsets = [ba * 0.75, 0, 0, ba * 0.75];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let l = 0; l < 4; l++) {
    const z = zLayers[l];
    const rI = rInner + rInsets[l];
    const rO = rOuter - rInsets[l];
    const a0 = angleStart + aInsets[l];
    const a1 = angleEnd - aInsets[l];
    const a0b = lerp(a0, a1, 0.12);
    const a1b = lerp(a0, a1, 0.88);
    const rIb = lerp(rI, rO, 0.12);
    const rOb = lerp(rI, rO, 0.88);

    const pts: readonly [number, number][] = [
      [Math.cos(a0b) * rI, Math.sin(a0b) * rI],
      [Math.cos(a1b) * rI, Math.sin(a1b) * rI],
      [Math.cos(a1) * rIb, Math.sin(a1) * rIb],
      [Math.cos(a1) * rOb, Math.sin(a1) * rOb],
      [Math.cos(a1b) * rO, Math.sin(a1b) * rO],
      [Math.cos(a0b) * rO, Math.sin(a0b) * rO],
      [Math.cos(a0) * rOb, Math.sin(a0) * rOb],
      [Math.cos(a0) * rIb, Math.sin(a0) * rIb],
    ];
    for (let s = 0; s < sides; s++) {
      pos.push(pts[s][0], pts[s][1], z);
    }
  }

  for (let l = 0; l < 3; l++) {
    const rowA = l * sides;
    const rowB = (l + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const aMid = (angleStart + angleEnd) * 0.5;
  const rMid = (rInner + rOuter) * 0.5;
  const cx = Math.cos(aMid) * rMid;
  const cy = Math.sin(aMid) * rMid;

  const backC = pos.length / 3;
  pos.push(cx, cy, -hd);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(backC, s, sn);
  }

  const frontC = pos.length / 3;
  const lastRow = 3 * sides;
  pos.push(cx, cy, hd);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(frontC, lastRow + sn, lastRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sweeps a beveled octagonal cross-section architectural rib along a 3D curve (for the
 * Glacial Observatory Dome's sweeping frost-granite ribs, shattered oculus arcs, and brass
 * cradle brackets).
 */
function buildRawSweptRib(
  points: readonly (readonly [number, number, number])[],
  halfWidths: readonly number[],
  halfThicknesses: readonly number[],
  opts: { capEnds?: boolean; bevelRatio?: number } = {},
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
 * Parallel-transport swept faceted tube along a 3D polyline for hanging emerald ivy vines,
 * branching molten-amber magma veins, and curved structural scrollwork.
 */
function buildRawCurvedTube(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  sides: number,
  opts: { capEnds?: boolean; ellipticalRatio?: number } = {},
): THREE.BufferGeometry {
  const nPts = points.length;
  const capEnds = opts.capEnds ?? true;
  const ellip = opts.ellipticalRatio ?? 1.0;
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
      const sa = Math.sin(a) * rad * ellip;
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
 * Sculpted faceted ring in XZ plane (with optional radial flattening) for gilded-brass
 * meridian armillary rings, golden eclipse collars, compass rings, and heavy chain shackles.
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
 * Builds a single elongated oval iron chain link in XY plane (center at origin, elongated
 * along Y) for the Basalt Forge Monolith's hanging articulated forge chains.
 */
function buildRawChainLink(
  halfHeight: number,
  halfWidth: number,
  wireR: number,
  radialSegs = 6,
  pathSegs = 16,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < pathSegs; i++) {
    const a = (i / pathSegs) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Super-ellipse-like stadium loop in XY plane
    const px = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78) * halfWidth;
    const py = Math.sign(sa) * Math.pow(Math.abs(sa), 0.78) * halfHeight;

    // Outward normal in XY plane
    const ox = ca / Math.max(0.05, halfWidth);
    const oy = sa / Math.max(0.05, halfHeight);
    const oLen = Math.hypot(ox, oy) || 1;
    const nx = ox / oLen;
    const ny = oy / oLen;

    for (let j = 0; j < radialSegs; j++) {
      const th = (j / radialSegs) * TAU;
      const cT = Math.cos(th) * wireR;
      const sT = Math.sin(th) * wireR;
      pos.push(px + nx * cT, py + ny * cT, sT);
    }
  }

  for (let i = 0; i < pathSegs; i++) {
    const iNext = (i + 1) % pathSegs;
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
 * Faceted diamond-section leaf blade for hanging emerald ivy clusters on the Sunstone Arch.
 */
function buildRawLeafBlade(length: number, width: number, thickness: number): THREE.BufferGeometry {
  return buildRawTurnedLoft(
    [
      { y: 0, rx: 0.004, rz: thickness * 0.4 },
      { y: length * 0.34, rx: width * 0.52, rz: thickness * 0.55 },
      { y: length * 0.68, rx: width * 0.38, rz: thickness * 0.42 },
      { y: length, rx: 0.003, rz: 0.003 },
    ],
    4,
    { capBottom: true, capTop: true, angleOffset: Math.PI * 0.25 },
  );
}

/**
 * Faceted pointed glacial icicle / crystal shard prism (tip at y = height + tipHeight).
 */
function buildRawCrystalSpire(
  baseR: number,
  bodyH: number,
  tipH: number,
  sides = 6,
): THREE.BufferGeometry {
  return buildRawTurnedLoft(
    [
      { y: 0, rx: baseR * 0.92 },
      { y: bodyH * 0.35, rx: baseR * 1.05 },
      { y: bodyH, rx: baseR * 0.68 },
      { y: bodyH + tipH, rx: 0.003 },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

/**
 * Faceted bipyramid crystal gem / astral lens / floating mote / void obsidian shard
 * centered vertically around `y = 0` (`y = -botH..+topH`).
 */
function buildRawBipyramid(
  rx: number,
  rz: number,
  topH: number,
  botH: number,
  sides = 6,
): THREE.BufferGeometry {
  return buildRawTurnedLoft(
    [
      { y: -botH, rx: 0.003, rz: 0.003 },
      { y: -botH * 0.25, rx: rx * 0.84, rz: rz * 0.84 },
      { y: 0, rx, rz },
      { y: topH * 0.3, rx: rx * 0.82, rz: rz * 0.82 },
      { y: topH, rx: 0.003, rz: 0.003 },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

/**
 * UV-mapped faceted bipyramid/octahedral crystal shell for the Glacial Observatory's
 * `CRYO_LENS_FRAG` Fresnel shimmer shell (with clean outward normals and UVs).
 */
function buildUvCryoCrystalShell(
  radius: number,
  heightHalf: number,
  sides = 10,
): THREE.BufferGeometry {
  const rings: readonly { y: number; r: number; v: number }[] = [
    { y: -heightHalf, r: 0.004, v: 0.0 },
    { y: -heightHalf * 0.52, r: radius * 0.72, v: 0.24 },
    { y: 0, r: radius, v: 0.5 },
    { y: heightHalf * 0.52, r: radius * 0.72, v: 0.76 },
    { y: heightHalf, r: 0.004, v: 1.0 },
  ];

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = sides + 1;

  for (let r = 0; r < rings.length; r++) {
    const rd = rings[r];
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU;
      pos.push(Math.sin(a) * rd.r, rd.y, Math.cos(a) * rd.r);
      uvs.push(u, rd.v);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < sides; s++) {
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

/**
 * UV-mapped multi-ring faceted circular disk (pure position + uv + normal, >= 60 verts)
 * for the Void Spire's ritual dais circle, Basalt Forge hearth bed, and Sunstone Arch aura.
 */
function buildUvDiskGeo(
  radiusX: number,
  radiusZ: number,
  radialSegs = 24,
  domeHeight = 0,
  rings = 3,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  pos.push(0, domeHeight, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const f = r / rings;
    const y = domeHeight * Math.cos(f * Math.PI * 0.5);
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(ca * radiusX * f, y, sa * radiusZ * f);
      uvs.push(0.5 + ca * 0.5 * f, 0.5 + sa * 0.5 * f);
    }
  }

  for (let s = 0; s < radialSegs; s++) {
    const sn = (s + 1) % radialSegs;
    idx.push(0, 1 + sn, 1 + s);
  }
  for (let r = 1; r < rings; r++) {
    const rowA = 1 + (r - 1) * radialSegs;
    const rowB = 1 + r * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped curved vertical furnace magma surface for the Basalt Forge Monolith's recessed
 * crucible chamber (pure position + uv + normal).
 */
function buildUvCurvedPanelGeo(
  width: number,
  height: number,
  curveDepth: number,
  segX = 8,
  segY = 10,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const cols = segX + 1;

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = v * height;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width;
      const archBow = Math.sin(u * Math.PI) * curveDepth;
      pos.push(x, y, archBow);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

// ============================================================================
// 5. Custom WebGL2-Safe GLSL Shaders (NormalBlending, HDR Clamped <= 1.80)
// ============================================================================

const RUINS_UV_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * Sunlit golden air-curtain & solar-ray shimmer inside the Sunstone Aqueduct Arch opening.
 * NormalBlending, strictly clamped <= 1.72 and <= 1.80 HDR.
 */
const SUN_ARCH_AURA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform vec3 uGoldCore;
uniform vec3 uAmberRim;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  float t = uTime * mix(0.65, 1.55, uResonance) + uPhase;
  float angle = atan(p.y, p.x);
  float rays = 0.68 + 0.32 * sin(angle * 8.0 + t * 0.55) * cos(angle * 4.0 - t * 0.35);
  float shimmer = 0.85 + 0.15 * sin(p.y * 9.0 - t * 1.4 + p.x * 3.0);
  float radial = smoothstep(1.0, 0.08, r);
  float softCore = exp(-r * r * 3.6);

  float energy = (softCore * 0.72 + radial * 0.32) * rays * shimmer * mix(0.54, 1.0, uResonance);
  vec3 col = mix(uAmberRim, uGoldCore, clamp(softCore * 1.15, 0.0, 1.0)) * energy;
  col = min(col, vec3(1.72));
  col = min(col, vec3(1.8));

  float alpha = clamp((softCore * 0.24 + radial * radial * 0.11) * mix(0.45, 0.88, uResonance), 0.0, 0.38);
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * WebGL2-safe Fresnel vertex shader for the Glacial Observatory's cryo-azure crystal lens shell
 * (references only `position`, `normal`, and `uv` — never `color`).
 */
const CRYO_LENS_VERT = /* glsl */ `
varying vec3 vViewNormal;
varying vec3 vViewDir;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

/**
 * Glacial Observatory cryo-azure Fresnel crystal lens shimmer shader:
 * Crisp icy grazing Fresnel rim & rotating frost-star caustic glint with transparent center.
 * NormalBlending, strictly clamped <= 1.76 and <= 1.80 HDR.
 */
const CRYO_LENS_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform vec3 uIceTint;
uniform vec3 uFrostRim;
varying vec3 vViewNormal;
varying vec3 vViewDir;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vViewNormal);
  vec3 V = normalize(vViewDir);
  float ndv = abs(dot(N, V));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.15);

  vec3 L = normalize(vec3(0.38, 0.74, 0.55));
  vec3 H = normalize(L + V);
  float spec = pow(clamp(abs(dot(N, H)), 0.0, 1.0), 22.0);

  float t = uTime * mix(0.8, 2.0, uResonance) + uPhase;
  float band = 0.78 + 0.22 * sin(vUv.x * 18.84955 + vUv.y * 9.42477 - t * 1.6);

  vec3 col = mix(uIceTint, uFrostRim, clamp(fresnel * 0.88 + spec * 0.65, 0.0, 1.0));
  col *= band * mix(0.76, 1.08, uResonance);
  col += uFrostRim * spec * 0.42;
  col = min(col, vec3(1.76));
  col = min(col, vec3(1.8));

  float alpha = clamp(0.11 + fresnel * 0.46 + spec * 0.22, 0.08, 0.68);
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * Volcanic crucible ember-magma shader for the Basalt Forge Monolith's recessed furnace core
 * and upper caldera hearth. NormalBlending, strictly clamped <= 1.72 and <= 1.80 HDR.
 */
const FORGE_MONOLITH_MAGMA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform vec3 uMagmaDeep;
uniform vec3 uMagmaHot;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  float t = uTime * mix(0.75, 2.05, uResonance) + uPhase;
  vec2 flow = vec2(vUv.x * 5.2, vUv.y * 6.8 - t * 0.24);
  float n1 = vnoise(flow);
  float n2 = vnoise(flow * 2.15 + vec2(t * 0.16, -t * 0.19));
  float vein = smoothstep(0.28, 0.82, n1 * 0.6 + n2 * 0.4);

  vec2 edge = abs(vUv * 2.0 - 1.0);
  float centerMask = smoothstep(1.02, 0.18, max(edge.x, edge.y * 0.92));
  float breathe = 0.86 + 0.14 * sin(t * 2.1 + n1 * 3.5);
  float heat = clamp((0.36 + 0.64 * vein) * centerMask * breathe * mix(0.7, 1.06, uResonance), 0.0, 1.0);

  vec3 crust = vec3(0.08, 0.05, 0.05);
  vec3 col = mix(crust, uMagmaDeep, smoothstep(0.12, 0.5, heat));
  col = mix(col, uMagmaHot, smoothstep(0.48, 0.92, heat));
  col = min(col, vec3(1.72));
  col = min(col, vec3(1.8));

  float alpha = clamp(smoothstep(1.04, 0.72, max(edge.x, edge.y)) * (0.82 + 0.18 * heat), 0.0, 0.98);
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * Eclipse ritual rune circle shader inlaid on the Void Spire Obelisk's circular obsidian dais.
 * NormalBlending, strictly clamped <= 1.78 and <= 1.80 HDR.
 */
const VOID_DAIS_RUNE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform vec3 uVoidViolet;
uniform vec3 uEclipseGold;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  float t = uTime * mix(0.55, 1.65, uResonance) + uPhase;
  float ang = atan(p.y, p.x);

  // Concentric eclipse rings
  float outerRing = exp(-pow((r - 0.88) * 24.0, 2.0));
  float midRing = exp(-pow((r - 0.64) * 28.0, 2.0));
  float innerRing = exp(-pow((r - 0.44) * 24.0, 2.0));

  // Rotating 8-fold rune notches between mid and outer ring
  float glyphSector = smoothstep(0.35, 0.85, sin(ang * 8.0 + t * 0.7));
  float glyphBand = smoothstep(0.66, 0.71, r) * smoothstep(0.86, 0.81, r);
  float runes = glyphSector * glyphBand * (0.65 + 0.35 * cos(ang * 16.0 - t * 1.1));

  // 4 cardinal eclipse flare spokes
  float spokes = pow(abs(cos(ang * 2.0 - t * 0.25)), 12.0) * smoothstep(0.42, 0.5, r) * smoothstep(0.92, 0.82, r);
  float pulse = 0.84 + 0.16 * sin(t * 2.3 + r * 6.0);

  float goldAmt = clamp((outerRing * 0.9 + innerRing * 0.75 + spokes * 0.65), 0.0, 1.0);
  float violetAmt = clamp((midRing * 0.85 + runes * 0.95 + smoothstep(0.55, 0.12, r) * 0.45), 0.0, 1.0);

  vec3 col = (uVoidViolet * violetAmt + uEclipseGold * goldAmt) * pulse * mix(0.6, 1.06, uResonance);
  col = min(col, vec3(1.78));
  col = min(col, vec3(1.8));

  float pattern = clamp(max(goldAmt, violetAmt), 0.0, 1.0);
  float alpha = clamp(pattern * smoothstep(1.0, 0.9, r) * mix(0.52, 0.92, uResonance), 0.0, 0.92);
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 6. Monument 0: Sunstone Aqueduct Arch (`sunstone_aqueduct_arch`)
//    Width ~4.10m, Height ~4.35m, minY = 0.000, front +Z
// ============================================================================

interface SunstoneArchGeos {
  staticMesh: THREE.BufferGeometry;
  sunInlayGlow: THREE.BufferGeometry;
  ivyLeft: THREE.BufferGeometry;
  ivyRight: THREE.BufferGeometry;
  archAura: THREE.BufferGeometry;
  sunMote: THREE.BufferGeometry;
}

function buildHangingIvyCluster(mirrorX: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Primary long draping vine ribbon
  const mainPts: [number, number, number][] = [
    [0, 0, 0],
    [mirrorX * 0.08, -0.26, 0.05],
    [mirrorX * 0.16, -0.58, 0.09],
    [mirrorX * 0.1, -0.92, 0.06],
    [mirrorX * 0.19, -1.24, 0.1],
    [mirrorX * 0.13, -1.46, 0.07],
  ];
  const mainRad = [0.028, 0.024, 0.021, 0.018, 0.014, 0.008];
  placeTonePart(parts, buildRawCurvedTube(mainPts, mainRad, 6), TONE.ivyVine);

  // Secondary inner trailing vine tendril
  const subPts: [number, number, number][] = [
    [-mirrorX * 0.12, -0.04, -0.02],
    [-mirrorX * 0.18, -0.32, 0.04],
    [-mirrorX * 0.11, -0.66, 0.07],
    [-mirrorX * 0.16, -0.96, 0.04],
    [-mirrorX * 0.09, -1.16, 0.02],
  ];
  const subRad = [0.022, 0.019, 0.016, 0.013, 0.007];
  placeTonePart(parts, buildRawCurvedTube(subPts, subRad, 6), TONE.ivyVine);

  // Short outer cascade tendril
  const outPts: [number, number, number][] = [
    [mirrorX * 0.16, 0.04, -0.04],
    [mirrorX * 0.25, -0.22, 0.01],
    [mirrorX * 0.22, -0.54, 0.04],
    [mirrorX * 0.28, -0.82, 0.02],
  ];
  const outRad = [0.02, 0.017, 0.014, 0.008];
  placeTonePart(parts, buildRawCurvedTube(outPts, outRad, 6), TONE.ivyVine);

  // 16 sculpted diamond-faceted emerald leaf clusters studded along the 3 vines
  const leaves: readonly {
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
    len: number;
    wid: number;
    dark: boolean;
  }[] = [
    { x: 0.04, y: -0.14, z: 0.06, rx: 0.65, ry: 0.3, rz: -0.5, len: 0.18, wid: 0.11, dark: false },
    { x: 0.12, y: -0.34, z: 0.09, rx: 0.55, ry: -0.4, rz: -0.75, len: 0.2, wid: 0.12, dark: true },
    { x: 0.18, y: -0.56, z: 0.12, rx: 0.72, ry: 0.2, rz: 0.45, len: 0.19, wid: 0.11, dark: false },
    { x: 0.13, y: -0.78, z: 0.09, rx: 0.6, ry: -0.35, rz: -0.6, len: 0.18, wid: 0.1, dark: true },
    { x: 0.17, y: -1.04, z: 0.11, rx: 0.7, ry: 0.35, rz: 0.52, len: 0.17, wid: 0.1, dark: false },
    { x: 0.15, y: -1.28, z: 0.1, rx: 0.85, ry: -0.25, rz: -0.35, len: 0.15, wid: 0.09, dark: true },
    { x: -0.14, y: -0.2, z: 0.05, rx: 0.6, ry: -0.4, rz: 0.55, len: 0.18, wid: 0.11, dark: true },
    { x: -0.16, y: -0.46, z: 0.09, rx: 0.7, ry: 0.25, rz: -0.5, len: 0.19, wid: 0.11, dark: false },
    { x: -0.13, y: -0.74, z: 0.08, rx: 0.65, ry: -0.2, rz: 0.6, len: 0.17, wid: 0.1, dark: true },
    { x: -0.14, y: -0.98, z: 0.06, rx: 0.78, ry: 0.3, rz: -0.4, len: 0.15, wid: 0.09, dark: false },
    { x: 0.22, y: -0.12, z: 0.02, rx: 0.55, ry: 0.4, rz: -0.7, len: 0.17, wid: 0.1, dark: false },
    { x: 0.25, y: -0.38, z: 0.05, rx: 0.68, ry: -0.3, rz: 0.45, len: 0.18, wid: 0.11, dark: true },
    { x: 0.25, y: -0.66, z: 0.05, rx: 0.75, ry: 0.25, rz: -0.5, len: 0.16, wid: 0.09, dark: false },
    { x: 0.06, y: -0.46, z: 0.07, rx: 0.5, ry: -0.5, rz: 0.65, len: 0.16, wid: 0.1, dark: false },
    { x: -0.04, y: -0.62, z: 0.08, rx: 0.62, ry: 0.45, rz: -0.62, len: 0.17, wid: 0.1, dark: true },
    { x: 0.09, y: -1.16, z: 0.09, rx: 0.72, ry: -0.3, rz: 0.48, len: 0.15, wid: 0.085, dark: false },
  ];

  for (let i = 0; i < leaves.length; i++) {
    const lf = leaves[i];
    placeTonePart(
      parts,
      buildRawLeafBlade(lf.len, lf.wid, 0.026),
      lf.dark ? TONE.ivyDark : TONE.ivyEmerald,
      lf.x * mirrorX,
      lf.y,
      lf.z,
      lf.rx,
      lf.ry * mirrorX,
      lf.rz * mirrorX,
    );
  }

  return mergeSculptedGeos(parts, true);
}

function buildSunstoneArchGeos(): SunstoneArchGeos {
  const parts: THREE.BufferGeometry[] = [];
  const inlayParts: THREE.BufferGeometry[] = [];

  const pierX = 1.48;
  const archCenterY = 2.38;

  // 1. Stepped Travertine-Limestone Masonry Piers (x = ±1.48m, flush minY = 0.000)
  for (let side = -1; side <= 1; side += 2) {
    const px = side * pierX;

    // Grounded lower plinth base (exact minY = 0.000)
    placeTonePart(
      parts,
      buildRawChamferedBeam(1.16, 0.24, 1.24, 0.065),
      TONE.travertineShadow,
      px,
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
    // Upper plinth riser
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.98, 0.22, 1.06, 0.055),
      TONE.travertine,
      px,
      0.22,
      0,
    );

    // 5 stacked weathered ashlar masonry courses (y = 0.42..2.22m)
    const courseH = 0.36;
    for (let c = 0; c < 5; c++) {
      const cy = 0.42 + c * courseH;
      const wJitter = c % 2 === 0 ? 0.82 : 0.79;
      const dJitter = c % 2 === 0 ? 0.88 : 0.85;
      const xShift = side * (c === 2 ? -0.015 : c === 4 ? 0.01 : 0);
      const tone =
        c === 0
          ? TONE.travertineMossy
          : c % 2 === 1
            ? TONE.travertineWarm
            : TONE.travertine;
      placeTonePart(
        parts,
        buildRawChamferedBeam(wJitter, courseH + 0.012, dJitter, 0.042),
        tone,
        px + xShift,
        cy,
        0,
      );
    }

    // Carved front & rear vertical fluted pilasters along pier faces
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      placeTonePart(
        parts,
        buildRawChamferedBeam(0.32, 1.72, 0.12, 0.028),
        TONE.travertineWarm,
        px,
        0.44,
        zSign * 0.44,
      );
      // Weathered crack-notch relief cut across mid-pier face
      placeTonePart(
        parts,
        buildRawChamferedBeam(0.24, 0.045, 0.032, 0.008),
        TONE.travertineCrack,
        px + side * 0.14,
        1.16 + (side > 0 ? 0.22 : -0.06),
        zSign * 0.45,
        0,
        0,
        side * 0.24,
      );
    }

    // Proud burnished-gold solar frieze band wrapping pier neck (y = 2.08..2.20m, +0.025m proud)
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.9, 0.11, 0.96, 0.022),
      TONE.sunGold,
      px,
      2.09,
      0,
    );
    // Gold solar studs along front & back frieze
    for (let s = -1; s <= 1; s++) {
      for (let zSign = -1; zSign <= 1; zSign += 2) {
        placeTonePart(
          parts,
          buildRawTurnedLoft(
            [
              { y: 0, rx: 0.042 },
              { y: 0.022, rx: 0.034 },
              { y: 0.032, rx: 0.01 },
            ],
            6,
          ),
          TONE.sunGoldDark,
          px + s * 0.24,
          2.145,
          zSign * 0.485,
          zSign * Math.PI * 0.5,
          0,
          0,
        );
      }
    }

    // Proud beveled stepped pier capital cornice (y = 2.19..2.48m)
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.96, 0.14, 1.02, 0.04, { bottomTaperX: 0.88, bottomTaperZ: 0.88 }),
      TONE.travertine,
      px,
      2.19,
      0,
    );
    placeTonePart(
      parts,
      buildRawChamferedBeam(1.08, 0.16, 1.12, 0.045),
      TONE.travertineWarm,
      px,
      2.32,
      0,
    );
  }

  // Grounded fallen ashlar blocks flush at y = 0.000 beside pier footings (width ~4.10m, zero floating!)
  // Left fallen ashlar stone (x = -2.04..-1.56, y = 0.000..0.34m)
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.5, 0.34, 0.46, 0.042),
    TONE.travertineMossy,
    -1.82,
    0,
    0.46,
    0,
    0.34,
    0,
    1,
    1,
    1,
    true,
  );
  // Secondary left broken curb stone (x = -2.05..-1.75, y = 0..0.20m)
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.36, 0.2, 0.34, 0.035),
    TONE.travertineShadow,
    -1.88,
    0,
    -0.44,
    0,
    -0.42,
    0,
    1,
    1,
    1,
    true,
  );
  // Right fallen ashlar stone (x = +1.64..+2.05, y = 0..0.32m)
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.48, 0.32, 0.42, 0.04),
    TONE.travertine,
    1.83,
    0,
    -0.38,
    0,
    -0.28,
    0,
    1,
    1,
    1,
    true,
  );
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.38, 0.22, 0.36, 0.034),
    TONE.travertineMossy,
    1.85,
    0,
    0.48,
    0,
    0.46,
    0,
    1,
    1,
    1,
    true,
  );

  // 2. Monumental Semicircular Arch: 11 Interlocking Chamfered Travertine Voussoir Wedges
  const voussoirCount = 11;
  const rInner = 1.08;
  const rOuter = 1.62;
  const archSpanStart = 0.08;
  const archSpanEnd = Math.PI - 0.08;
  const stepAng = (archSpanEnd - archSpanStart) / voussoirCount;
  const keystoneIdx = 5; // center wedge

  for (let v = 0; v < voussoirCount; v++) {
    const a0 = archSpanStart + v * stepAng + 0.008;
    const a1 = archSpanStart + (v + 1) * stepAng - 0.008;
    const isKeystone = v === keystoneIdx;
    const rI = isKeystone ? rInner - 0.05 : rInner;
    const rO = isKeystone ? rOuter + 0.18 : rOuter + (v % 2 === 0 ? 0.03 : -0.02);
    const depth = isKeystone ? 0.96 : v % 2 === 0 ? 0.86 : 0.82;
    const tone = isKeystone
      ? TONE.travertineWarm
      : v % 2 === 0
        ? TONE.travertine
        : TONE.travertineShadow;

    placeTonePart(
      parts,
      buildRawVoussoirWedge(rI, rO, a0, a1, depth, isKeystone ? 0.052 : 0.038),
      tone,
      0,
      archCenterY,
      0,
    );
  }

  // 3. Sculpted Burnished-Gold Sun-Inlay Medallion on Front & Back of Keystone (+0.02m proud!)
  const keystoneCenterY = archCenterY + (rInner + rOuter) * 0.5 + 0.06; // ~3.79m
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    const zFace = zSign * 0.495; // keystone front/back is ±0.48m -> cleanly +0.015..0.045m proud!

    // Outer recessed-style gold ring bezel
    placeTonePart(
      parts,
      buildRawFacetedRing(0.18, 0.028, 6, 16, 0.85),
      TONE.sunGold,
      0,
      keystoneCenterY,
      zFace,
      Math.PI * 0.5,
      0,
      0,
    );

    // 8 sculpted tapered gold sun-rays radiating from medallion
    for (let r = 0; r < 8; r++) {
      const ang = (r / 8) * TAU;
      const rayLen = r % 2 === 0 ? 0.14 : 0.095;
      const rx = Math.cos(ang) * 0.205;
      const ry = Math.sin(ang) * 0.205;
      placeTonePart(
        parts,
        buildRawTurnedLoft(
          [
            { y: 0, rx: 0.026, rz: 0.018 },
            { y: rayLen, rx: 0.004, rz: 0.008 },
          ],
          4,
          { angleOffset: Math.PI * 0.25 },
        ),
        TONE.sunGold,
        rx,
        keystoneCenterY + ry,
        zFace + zSign * 0.004,
        0,
        0,
        ang - Math.PI * 0.5,
      );
    }

    // Glowing golden sun-disc center boss (<= 1.72 HDR)
    const sunDisc = buildRawTurnedLoft(
      [
        { y: 0, rx: 0.14 },
        { y: 0.028, rx: 0.115 },
        { y: 0.042, rx: 0.055 },
      ],
      12,
    );
    transformGeo(sunDisc, 0, keystoneCenterY, zFace, zSign * Math.PI * 0.5, 0, 0);
    inlayParts.push(bakeLuminousGeo(sunDisc, [1.0, 0.84, 0.36], [0.76, 0.48, 0.14]));
  }

  // 4. Weathered Broken Aqueduct Entablature & Open Shallow Water-Channel Trough (y = 3.96..4.57m)
  // Left & right spandrel ashlar masonry fills supporting the raised aqueduct deck (|x| >= 0.44, |z| <= 0.41)
  placeTonePart(parts, buildRawChamferedBeam(0.96, 1.52, 0.82, 0.045), TONE.travertine, -1.46, 2.48, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.76, 0.88, 0.8, 0.04), TONE.travertineWarm, -0.82, 3.12, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.96, 1.5, 0.82, 0.045), TONE.travertine, 1.46, 2.48, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.7, 0.86, 0.8, 0.04), TONE.travertineShadow, 0.84, 3.12, 0);

  // Raised aqueduct cornice deck (y = 3.96..4.14m, +0.22m above keystone sun-disc medallion at y = 3.79m).
  // Recessed core bridge spans behind the projecting keystone (z = ±0.43), while the proud cornice
  // overhang (z = ±0.52) and gold solar trim bar (z = ±0.54) split cleanly on either side (|x| >= 0.37)
  // so the keystone and glowing sun-disc medallion + rays sit 100% unobstructed and proud.
  placeTonePart(parts, buildRawChamferedBeam(0.88, 0.18, 0.86, 0.036), TONE.travertineWarm, 0, 3.96, 0);
  placeTonePart(parts, buildRawChamferedBeam(1.61, 0.18, 1.04, 0.042), TONE.travertineWarm, -1.175, 3.96, 0);
  placeTonePart(parts, buildRawChamferedBeam(1.33, 0.18, 1.04, 0.042), TONE.travertineWarm, 1.035, 3.96, 0);
  // Split proud gold solar trim strips flanking the keystone (|x| >= 0.38)
  placeTonePart(parts, buildRawChamferedBeam(1.52, 0.065, 1.08, 0.016), TONE.sunGoldDark, -1.14, 4.01, 0);
  placeTonePart(parts, buildRawChamferedBeam(1.24, 0.065, 1.08, 0.016), TONE.sunGoldDark, 1.0, 4.01, 0);

  // Open shallow water-channel trough floor (y = 4.13..4.19m) with aqueduct patina
  placeTonePart(parts, buildRawChamferedBeam(3.38, 0.06, 0.52, 0.014), TONE.aqueductPatina, -0.18, 4.13, 0);

  // Front & rear aqueduct channel parapet curb walls (leaving open trough down the center!)
  // Left intact high parapet (reaches y = 4.57m)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    placeTonePart(
      parts,
      buildRawChamferedBeam(1.88, 0.43, 0.18, 0.032),
      TONE.travertine,
      -1.02,
      4.14,
      zSign * 0.35,
    );
    // Center weathered mid-parapet tooth
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.86, 0.32, 0.18, 0.03),
      TONE.travertineWarm,
      0.34,
      4.14,
      zSign * 0.35,
    );
    // Right broken stepped parapet end (dramatic asymmetric ruin profile)
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.72, 0.21, 0.18, 0.028),
      TONE.travertineShadow,
      1.18,
      4.14,
      zSign * 0.35,
    );
  }

  // Static mossy ivy crown roots clinging cleanly across left & right haunches (anchoring hanging pivots)
  for (let side = -1; side <= 1; side += 2) {
    const anchorPts: [number, number, number][] = [
      [side * 1.48, 3.96, 0.44],
      [side * 1.32, 3.64, 0.48],
      [side * 1.12, 3.34, 0.48],
      [side * 1.06, 3.16, 0.46],
    ];
    placeTonePart(
      parts,
      buildRawCurvedTube(anchorPts, [0.032, 0.028, 0.026, 0.024], 6),
      TONE.ivyVine,
    );
    for (let k = 0; k < 4; k++) {
      const pt = anchorPts[k];
      placeTonePart(
        parts,
        buildRawLeafBlade(0.18, 0.12, 0.028),
        k % 2 === 0 ? TONE.ivyEmerald : TONE.ivyDark,
        pt[0],
        pt[1],
        pt[2] + 0.03,
        0.7,
        side * 0.35,
        side * (k % 2 === 0 ? -0.5 : 0.4),
      );
    }
  }

  // Archway soft sunlight aura disk (vertical XY disk in archway opening)
  const archAura = buildUvDiskGeo(0.96, 1.05, 24, 0, 3);
  transformGeo(archAura, 0, 2.02, 0, Math.PI * 0.5, 0, 0);
  ensureNonIndexedValid(archAura);

  // Faceted golden sun-mote geometry
  const sunMote = bakeLuminousGeo(
    buildRawBipyramid(0.048, 0.048, 0.075, 0.075, 6),
    [1.0, 0.9, 0.45],
    [0.85, 0.56, 0.18],
  );

  return {
    staticMesh: mergeSculptedGeos(parts, true),
    sunInlayGlow: mergeSculptedGeos(inlayParts, false),
    ivyLeft: buildHangingIvyCluster(-1),
    ivyRight: buildHangingIvyCluster(1),
    archAura,
    sunMote,
  };
}

// ============================================================================
// 7. Monument 1: Glacial Observatory Dome (`glacial_observatory_dome`)
//    Width ~3.85m, Height ~4.25m, minY = 0.000, front +Z
// ============================================================================

interface GlacialObservatoryGeos {
  staticMesh: THREE.BufferGeometry;
  meridianRing: THREE.BufferGeometry;
  eclipticRing: THREE.BufferGeometry;
  astralLensCore: THREE.BufferGeometry;
  astralLensShell: THREE.BufferGeometry;
}

function buildGlacialObservatoryGeos(): GlacialObservatoryGeos {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Octagonal Stepped Frost-Granite Astral Dais (flush minY = 0.000, width ~3.85m)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.92 },
        { y: 0.04, rx: 1.92 },
        { y: 0.21, rx: 1.88 },
        { y: 0.24, rx: 1.82 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.frostShadow,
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
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.22, rx: 1.66 },
        { y: 0.41, rx: 1.62 },
        { y: 0.44, rx: 1.56 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.frostGranite,
  );

  // Proud antique-brass floor meridian compass inlays (y = 0.445..0.468m, zero z-clipping!)
  placeTonePart(parts, buildRawFacetedRing(1.32, 0.024, 6, 24, 0.55), TONE.antiqueBrass, 0, 0.452, 0);
  placeTonePart(parts, buildRawFacetedRing(0.78, 0.022, 6, 20, 0.55), TONE.gildedBrass, 0, 0.452, 0);
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * TAU;
    const isCardinal = s % 2 === 0;
    const len = isCardinal ? 0.92 : 0.64;
    const rMid = isCardinal ? 0.86 : 0.98;
    placeTonePart(
      parts,
      buildRawChamferedBeam(isCardinal ? 0.052 : 0.036, 0.024, len, 0.008),
      isCardinal ? TONE.gildedBrass : TONE.antiqueBrass,
      Math.sin(a) * rMid,
      0.442,
      Math.cos(a) * rMid,
      0,
      a,
      0,
    );
  }

  // Shattered curved frost-granite rear drum wall arc (azimuths 125°..235°, y = 0.42..1.48m)
  const rearArcSegs = 6;
  for (let i = 0; i < rearArcSegs; i++) {
    const a = lerp(Math.PI * 0.72, Math.PI * 1.28, (i + 0.5) / rearArcSegs);
    const h = 0.94 + Math.sin(((i + 0.5) / rearArcSegs) * Math.PI) * 0.28;
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.56, h, 0.28, 0.038),
      i % 2 === 0 ? TONE.frostSlate : TONE.frostGranite,
      Math.sin(a) * 1.44,
      0.42,
      Math.cos(a) * 1.44,
      0,
      a,
      0,
    );
  }

  // 2. Four Diagonal Corner Pilasters & Sweeping Shattered Observatory Dome Ribs
  // Azimuths: 45° (front-right, sheared), 135° (back-right, tall), 225° (back-left, tall), 315° (front-left, sheared)
  const ribConfigs: readonly { az: number; maxT: number; tall: boolean }[] = [
    { az: Math.PI * 0.25, maxT: 0.52, tall: false },
    { az: Math.PI * 0.75, maxT: 0.96, tall: true },
    { az: Math.PI * 1.25, maxT: 1.0, tall: true },
    { az: Math.PI * 1.75, maxT: 0.6, tall: false },
  ];

  for (let rIdx = 0; rIdx < ribConfigs.length; rIdx++) {
    const cfg = ribConfigs[rIdx];
    const sa = Math.sin(cfg.az);
    const ca = Math.cos(cfg.az);

    // Chamfered corner pilaster base (y = 0.42..1.42m)
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.42, 1.02, 0.42, 0.045, { topTaperX: 0.88, topTaperZ: 0.88 }),
      TONE.frostSlate,
      sa * 1.46,
      0.42,
      ca * 1.46,
      0,
      cfg.az,
      0,
    );
    // Pilaster antique-brass collar & capital
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.46, 0.09, 0.46, 0.02),
      TONE.antiqueBrass,
      sa * 1.46,
      1.32,
      ca * 1.46,
      0,
      cfg.az,
      0,
    );

    // Sweeping curved frost-granite dome rib
    const segs = cfg.tall ? 12 : 8;
    const ribPts: [number, number, number][] = [];
    const ribW: number[] = [];
    const ribT: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const u = (i / segs) * cfg.maxT;
      const theta = u * (Math.PI * 0.44);
      const rad = lerp(1.46, 0.42, Math.pow(Math.sin(theta), 1.08));
      const y = 1.38 + Math.sin(theta) * 2.94;
      ribPts.push([sa * rad, y, ca * rad]);
      ribW.push(lerp(0.16, 0.11, u));
      ribT.push(lerp(0.17, 0.115, u));
    }
    placeTonePart(
      parts,
      buildRawSweptRib(ribPts, ribW, ribT, { capEnds: true, bevelRatio: 0.32 }),
      rIdx % 2 === 0 ? TONE.frostGranite : TONE.frostSlate,
    );

    // Proud antique-brass structural straps clamped around the sweeping dome rib
    const strapFracs = cfg.tall ? [0.22, 0.52, 0.8] : [0.35, 0.78];
    for (let s = 0; s < strapFracs.length; s++) {
      const f = strapFracs[s] * cfg.maxT;
      const idxF = Math.min(segs - 1, Math.floor((f / cfg.maxT) * segs));
      const pA = ribPts[idxF];
      const pB = ribPts[Math.min(segs, idxF + 1)];
      const mx = (pA[0] + pB[0]) * 0.5;
      const my = (pA[1] + pB[1]) * 0.5;
      const mz = (pA[2] + pB[2]) * 0.5;
      const pitch = Math.atan2(Math.hypot(pB[0] - pA[0], pB[2] - pA[2]), pB[1] - pA[1]);
      // Negative X pitch tilts local +Y inward (-Z before Y-azimuth rotation) to align
      // perpendicular around the inward-curving dome rib tangent under 'YXZ' Euler order.
      placeTonePart(
        parts,
        buildRawChamferedBeam(0.36, 0.1, 0.38, 0.02),
        TONE.antiqueBrass,
        mx,
        my,
        mz,
        -pitch,
        cfg.az,
        0,
      );
    }

    // Hanging faceted icicle cluster rooted solidly inside sheared dome rib eaves (zero floating!)
    const tipPt = ribPts[ribPts.length - 1];
    const icicleCount = cfg.tall ? 3 : 4;
    for (let ic = 0; ic < icicleCount; ic++) {
      const spreadA = cfg.az + (ic - (icicleCount - 1) * 0.5) * 0.42;
      const icLen = cfg.tall ? 0.36 + (ic % 2) * 0.14 : 0.42 + (ic % 2) * 0.18;
      placeTonePart(
        parts,
        buildRawCrystalSpire(0.052 + (ic % 2) * 0.015, icLen * 0.42, icLen * 0.58, 6),
        ic % 2 === 0 ? TONE.glacialIce : TONE.glacialIceDeep,
        tipPt[0] + Math.sin(spreadA) * 0.07,
        tipPt[1] + 0.04, // embedded +0.04m into rib underside
        tipPt[2] + Math.cos(spreadA) * 0.07,
        Math.PI, // hanging downward
        spreadA,
        0,
      );
    }
  }

  // Shattered open-sky broken oculus stone-and-brass ring arc connecting the 2 tall rear ribs (y ~ 3.92..4.25m)
  const oculusPts: [number, number, number][] = [];
  const oculusW: number[] = [];
  const oculusT: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const a = lerp(Math.PI * 0.62, Math.PI * 1.38, u);
    const y = 4.02 + Math.sin(u * Math.PI) * 0.14;
    oculusPts.push([Math.sin(a) * 0.56, y, Math.cos(a) * 0.56]);
    oculusW.push(lerp(0.075, 0.11, Math.sin(u * Math.PI)));
    oculusT.push(lerp(0.08, 0.115, Math.sin(u * Math.PI)));
  }
  placeTonePart(parts, buildRawSweptRib(oculusPts, oculusW, oculusT), TONE.frostGranite);
  // Broken antique-brass oculus rim collar
  placeTonePart(
    parts,
    buildRawSweptRib(
      oculusPts.map((p) => [p[0] * 0.96, p[1] - 0.06, p[2] * 0.96] as const),
      oculusW.map((w) => w * 0.55),
      oculusT.map((t) => t * 0.45),
    ),
    TONE.gildedBrass,
  );

  // Grounded translucent-look glacial icicle spire clusters rooted firmly into plinth ledges (zero floating!)
  const plinthClusters: readonly { az: number; r: number; y: number }[] = [
    { az: Math.PI * 0.14, r: 1.56, y: 0.22 },
    { az: Math.PI * 0.4, r: 1.66, y: 0.22 },
    { az: Math.PI * 1.6, r: 1.66, y: 0.22 },
    { az: Math.PI * 1.86, r: 1.56, y: 0.22 },
    { az: Math.PI * 0.92, r: 1.62, y: 0.42 },
    { az: Math.PI * 1.08, r: 1.62, y: 0.42 },
  ];
  for (let c = 0; c < plinthClusters.length; c++) {
    const cl = plinthClusters[c];
    for (let k = 0; k < 3; k++) {
      const da = cl.az + (k - 1) * 0.12;
      const dr = cl.r + (k === 1 ? -0.04 : 0.04);
      const bodyH = k === 1 ? 0.38 : 0.22 + (c % 2) * 0.08;
      const tipH = k === 1 ? 0.36 : 0.24;
      const tilt = (k - 1) * 0.22;
      placeTonePart(
        parts,
        buildRawCrystalSpire(k === 1 ? 0.085 : 0.058, bodyH, tipH, 6),
        k === 1 ? TONE.glacialIce : TONE.glacialIceDeep,
        Math.sin(da) * dr,
        cl.y - 0.03, // embedded 0.03m into plinth ledge
        Math.cos(da) * dr,
        tilt * Math.cos(da),
        da,
        -tilt * Math.sin(da),
        1,
        1,
        1,
        true,
      );
    }
  }

  // 3. Carved Central Granite-and-Brass Astronomical Instrument Pedestal (y = 0.42..1.42m)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.42, rx: 0.56 },
        { y: 0.56, rx: 0.48 },
        { y: 0.72, rx: 0.34 },
        { y: 1.12, rx: 0.28 },
        { y: 1.24, rx: 0.42 },
        { y: 1.36, rx: 0.46 },
        { y: 1.42, rx: 0.38 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.frostSlate,
  );
  // Brass pedestal accent rings
  placeTonePart(parts, buildRawFacetedRing(0.49, 0.028, 6, 16), TONE.antiqueBrass, 0, 0.56, 0);
  placeTonePart(parts, buildRawFacetedRing(0.45, 0.032, 6, 16), TONE.gildedBrass, 0, 1.32, 0);

  // Twin curved antique-brass cradle arms supporting the meridian armillary pivot (y = 1.36..2.25m)
  for (let side = -1; side <= 1; side += 2) {
    const armPts: [number, number, number][] = [
      [side * 0.16, 1.38, 0],
      [side * 0.58, 1.5, 0],
      [side * 0.92, 1.82, 0],
      [side * 0.99, 2.25, 0],
    ];
    placeTonePart(
      parts,
      buildRawSweptRib(armPts, [0.055, 0.048, 0.044, 0.042], [0.042, 0.038, 0.036, 0.036]),
      TONE.antiqueBrass,
    );
    // Brass gimbal axle journal bearing at y = 2.25m
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: -0.07, rx: 0.068 },
          { y: 0.07, rx: 0.068 },
        ],
        8,
      ),
      TONE.gildedBrass,
      side * 0.97,
      2.25,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
  }

  // 4. Outer Gilded-Brass Meridian Gimbal Ring (`meridianRingPivot`, centered at 0,0,0)
  //    Pinned to the fixed horizontal cradle bearings at x = ±0.97, y = 2.25; rocks on X-axis only.
  const meridianParts: THREE.BufferGeometry[] = [];
  // Primary outer beveled gilded-brass meridian ring (r = 0.88m, vertical XY plane)
  placeTonePart(
    meridianParts,
    buildRawFacetedRing(0.88, 0.048, 6, 32, 1.25),
    TONE.gildedBrass,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Twin horizontal gimbal trunnion axles seating into the fixed bearings at x = ±0.97
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      meridianParts,
      buildRawTurnedLoft(
        [
          { y: -0.055, rx: 0.038 },
          { y: 0.055, rx: 0.038 },
        ],
        8,
      ),
      TONE.antiqueBrass,
      side * 0.935,
      0,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
  }
  // Twin polar inner-gimbal journal collars at y = ±0.805 cradling the spinning inner ecliptic ring
  for (let ySign = -1; ySign <= 1; ySign += 2) {
    placeTonePart(
      meridianParts,
      buildRawTurnedLoft(
        [
          { y: -0.045, rx: 0.046 },
          { y: 0.045, rx: 0.046 },
        ],
        8,
      ),
      TONE.gildedBrass,
      0,
      ySign * 0.805,
      0,
    );
  }
  // 6 outward gilded-brass astrolabe finials around the outer meridian rim (leaving x = ±0.97 clear for bearings)
  for (let p = 0; p < 8; p++) {
    if (p === 0 || p === 4) continue;
    const a = (p / 8) * TAU;
    const isMajor = p % 2 === 0;
    placeTonePart(
      meridianParts,
      buildRawCrystalSpire(isMajor ? 0.032 : 0.022, isMajor ? 0.055 : 0.035, isMajor ? 0.075 : 0.048, 4),
      isMajor ? TONE.gildedBrass : TONE.antiqueBrass,
      Math.cos(a) * 0.91,
      Math.sin(a) * 0.91,
      0,
      0,
      0,
      a - Math.PI * 0.5,
    );
  }

  // 4b. Inner Spinning Cryo-Glass & Brass Ecliptic Ring (`eclipticRingPivot`, child of meridianRingPivot)
  const eclipticParts: THREE.BufferGeometry[] = [];
  // Secondary tilted cryo-glass / brass ecliptic band (r = 0.74m, clears outer ring innerR = 0.832m)
  placeTonePart(
    eclipticParts,
    buildRawFacetedRing(0.74, 0.032, 6, 28, 1.3),
    TONE.glacialIce,
    0,
    0,
    0,
    Math.PI * 0.5 + 0.42,
    0.34,
    0.26,
  );
  // Inner antique-brass equatorial calibration ring (r = 0.68m)
  placeTonePart(
    eclipticParts,
    buildRawFacetedRing(0.68, 0.024, 6, 24, 1.0),
    TONE.antiqueBrass,
    0,
    0,
    0,
    0.22,
    0,
    -0.28,
  );
  // Twin vertical polar gimbal spindles engaging into the meridian ring's polar bearings at y = ±0.805
  for (let ySign = -1; ySign <= 1; ySign += 2) {
    placeTonePart(
      eclipticParts,
      buildRawTurnedLoft(
        [
          { y: -0.05, rx: 0.024 },
          { y: 0.05, rx: 0.024 },
        ],
        8,
      ),
      TONE.antiqueBrass,
      0,
      ySign * 0.76,
      0,
    );
  }

  // 5. Turning Faceted Cryo-Azure Astral Lens Core (`astralLensPivot`, centered at 0,0,0)
  const lensCore = bakeLuminousGeo(
    buildRawBipyramid(0.32, 0.32, 0.44, 0.44, 8),
    [0.58, 0.96, 1.0],
    [0.18, 0.56, 0.95],
  );
  // Outer Fresnel crystal shimmer shell (r = 0.46m) for `CRYO_LENS_FRAG`
  const lensShell = buildUvCryoCrystalShell(0.45, 0.54, 10);

  return {
    staticMesh: mergeSculptedGeos(parts, true),
    meridianRing: mergeSculptedGeos(meridianParts, true),
    eclipticRing: mergeSculptedGeos(eclipticParts, true),
    astralLensCore: lensCore,
    astralLensShell: lensShell,
  };
}

// ============================================================================
// 8. Monument 2: Basalt Forge Monolith (`basalt_forge_monolith`)
//    Width ~3.30m, Height ~4.40m, minY = 0.000, front +Z
// ============================================================================

interface BasaltForgeGeos {
  staticMesh: THREE.BufferGeometry;
  magmaCore: THREE.BufferGeometry;
  magmaVeins: THREE.BufferGeometry;
  forgeChain: THREE.BufferGeometry;
  cinderMote: THREE.BufferGeometry;
}

function buildHangingForgeChainGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const linkCount = 7;
  const linkPitch = 0.19;

  for (let i = 0; i < linkCount; i++) {
    const cy = -0.09 - i * linkPitch;
    const rotY = i % 2 === 0 ? 0 : Math.PI * 0.5;
    placeTonePart(
      parts,
      buildRawChainLink(0.118, 0.068, 0.024, 6, 14),
      TONE.forgeIron,
      0,
      cy,
      0,
      0,
      rotY,
      0,
    );
  }

  // Heavy forged antique-bronze counterweight shackle at chain tip (y ~ -1.44m -> world y ~ 1.30m)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -1.48, rx: 0.022 },
        { y: -1.42, rx: 0.088 },
        { y: -1.33, rx: 0.072 },
        { y: -1.28, rx: 0.042 },
      ],
      6,
    ),
    TONE.antiqueBronze,
  );

  return mergeSculptedGeos(parts, true);
}

function buildBasaltForgeGeos(): BasaltForgeGeos {
  const parts: THREE.BufferGeometry[] = [];
  const veinParts: THREE.BufferGeometry[] = [];

  // 1. Grounded Stepped Dark Volcanic-Basalt Plinth (flush minY = 0.000, width ~3.30m)
  placeTonePart(
    parts,
    buildRawChamferedBeam(3.26, 0.28, 2.52, 0.16),
    TONE.basaltChar,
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
    parts,
    buildRawChamferedBeam(2.44, 0.26, 1.98, 0.12),
    TONE.basaltDark,
    0,
    0.26,
    0,
  );

  // Flanking natural hexagonal volcanic basalt column clusters fused into base (flush minY = 0.000)
  const basaltCols: readonly { x: number; z: number; r: number; h: number; ry: number }[] = [
    { x: -1.32, z: 0.42, r: 0.26, h: 0.88, ry: 0.2 },
    { x: -1.42, z: -0.18, r: 0.22, h: 1.18, ry: 0.5 },
    { x: -1.16, z: -0.68, r: 0.24, h: 0.72, ry: 0.1 },
    { x: 1.34, z: 0.36, r: 0.25, h: 1.06, ry: -0.3 },
    { x: 1.4, z: -0.24, r: 0.23, h: 0.78, ry: 0.4 },
    { x: 1.14, z: -0.66, r: 0.24, h: 0.94, ry: -0.2 },
  ];
  for (let i = 0; i < basaltCols.length; i++) {
    const bc = basaltCols[i];
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: bc.r * 1.04 },
          { y: bc.h - 0.06, rx: bc.r * 0.96 },
          { y: bc.h, rx: bc.r * 0.84 },
        ],
        6,
      ),
      i % 2 === 0 ? TONE.basaltDark : TONE.basaltRidge,
      bc.x,
      0,
      bc.z,
      0,
      bc.ry,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // Bolted antique-bronze foundation collar clamps on plinth corners
  for (let sx = -1; sx <= 1; sx += 2) {
    for (let sz = -1; sz <= 1; sz += 2) {
      placeTonePart(
        parts,
        buildRawChamferedBeam(0.28, 0.32, 0.28, 0.03),
        TONE.antiqueBronze,
        sx * 1.06,
        0.26,
        sz * 0.84,
      );
    }
  }

  // 2. Fractured Asymmetric Obsidian-Basalt Crucible Tower (y = 0.50..4.40m)
  // Rear solid volcanic spine wall (leaving recessed front furnace chamber!)
  placeTonePart(
    parts,
    buildRawChamferedBeam(1.86, 2.92, 0.78, 0.09, { topTaperX: 0.84, topTaperZ: 0.88 }),
    TONE.basaltChar,
    0,
    0.5,
    -0.28,
  );
  // Lower furnace hearth sill below grate opening (y = 0.50..0.94m)
  placeTonePart(
    parts,
    buildRawChamferedBeam(1.84, 0.44, 1.38, 0.08),
    TONE.basaltDark,
    0,
    0.5,
    0.02,
  );
  // Left & right massive fractured monolith piers framing the central crucible mouth
  // Left monolith pier rises to jagged volcanic horn peak at y = 4.40m!
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.68, 2.84, 1.34, 0.08, { topTaperX: 0.86, topTaperZ: 0.86 }),
    TONE.basaltDark,
    -0.64,
    0.5,
    0.04,
  );
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.58, 1.12, 1.04, 0.07, {
      topTaperX: 0.46,
      topTaperZ: 0.52,
      topOffsetX: -0.1,
      topOffsetZ: -0.06,
    }),
    TONE.basaltRidge,
    -0.58,
    3.28,
    0.0,
  );

  // Right monolith pier shears asymmetrically at y = 3.88m for dramatic split caldera crown!
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.68, 2.62, 1.34, 0.08, { topTaperX: 0.86, topTaperZ: 0.86 }),
    TONE.basaltDark,
    0.64,
    0.5,
    0.04,
  );
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.56, 0.8, 0.98, 0.07, {
      topTaperX: 0.48,
      topTaperZ: 0.56,
      topOffsetX: 0.09,
      topOffsetZ: -0.04,
    }),
    TONE.basaltRidge,
    0.56,
    3.08,
    0.0,
  );

  // Heavy basalt crucible lintel arch bridging above the furnace grates (y = 2.66..3.24m)
  placeTonePart(
    parts,
    buildRawChamferedBeam(1.56, 0.52, 0.72, 0.065),
    TONE.basaltRidge,
    0,
    2.7,
    0.34,
  );

  // Heavy bolted antique-bronze shoulder brackets anchored into left & right flanks (for forge chains)
  for (let side = -1; side <= 1; side += 2) {
    // Mounting plate bolted into basalt wall
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.18, 0.44, 0.42, 0.024),
      TONE.antiqueBronze,
      side * 0.96,
      2.66,
      0.16,
    );
    // Outward projecting heavy bronze crane arm
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.32, 0.14, 0.18, 0.022),
      TONE.antiqueBronze,
      side * 1.08,
      2.8,
      0.16,
    );
    // Heavy iron mounting shackle ring at x = ±1.12, y = 2.76, z = 0.16
    placeTonePart(
      parts,
      buildRawFacetedRing(0.082, 0.026, 6, 12),
      TONE.forgeIron,
      side * 1.12,
      2.76,
      0.16,
      Math.PI * 0.5,
      0,
      0,
    );
  }

  // 3. Chamfered Antique-Bronze Furnace Grate Frame & Bars (proud in front of magma core!)
  // Left & right vertical grate jambs
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.12, 1.86, 0.14, 0.02),
      TONE.antiqueBronze,
      side * 0.48,
      0.9,
      0.66,
    );
  }
  // Top & bottom grate cross-beams
  placeTonePart(parts, buildRawChamferedBeam(1.12, 0.14, 0.16, 0.022), TONE.antiqueBronze, 0, 0.88, 0.67);
  placeTonePart(parts, buildRawChamferedBeam(1.12, 0.16, 0.16, 0.022), TONE.antiqueBronze, 0, 2.66, 0.67);
  // 4 vertical chamfered bronze furnace grate bars
  for (let b = 0; b < 4; b++) {
    const bx = lerp(-0.3, 0.3, b / 3);
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.068, 1.72, 0.088, 0.014),
      TONE.antiqueBronze,
      bx,
      0.96,
      0.66,
    );
  }
  // 2 horizontal riveted cross-bars locking the grate
  placeTonePart(parts, buildRawChamferedBeam(0.98, 0.075, 0.11, 0.014), TONE.forgeIron, 0, 1.48, 0.67);
  placeTonePart(parts, buildRawChamferedBeam(0.98, 0.075, 0.11, 0.014), TONE.forgeIron, 0, 2.12, 0.67);

  // 4. Recessed Glowing Magma Crucible Core (`FORGE_MONOLITH_MAGMA_FRAG`, <= 1.72 HDR)
  const magmaParts: THREE.BufferGeometry[] = [];
  // Vertical curved magma wall behind furnace grates (z = +0.34m, behind bars at z = +0.66m!)
  const frontMagma = buildUvCurvedPanelGeo(0.94, 1.76, 0.06, 8, 10);
  transformGeo(frontMagma, 0, 0.94, 0.34);
  magmaParts.push(frontMagma);

  // Upper caldera glowing crucible bed nestled between the split jagged volcanic crown (y = 3.24m)
  const topHearth = buildUvDiskGeo(0.42, 0.36, 18, 0.08, 3);
  transformGeo(topHearth, 0, 3.2, 0.02);
  magmaParts.push(topHearth);

  // 5. Branching Molten-Amber Fissure Veins sitting cleanly proud (+0.025m) along monolith flanks
  const fissurePaths: readonly (readonly [number, number, number])[][] = [
    // Left flank main magma vein + fork
    [
      [-0.99, 0.66, 0.24],
      [-0.99, 1.24, 0.12],
      [-0.98, 1.88, 0.26],
      [-0.95, 2.52, 0.06],
      [-0.92, 3.12, -0.08],
    ],
    [
      [-0.98, 1.88, 0.26],
      [-0.96, 2.18, 0.44],
      [-0.93, 2.46, 0.52],
    ],
    // Right flank main magma vein + fork
    [
      [0.99, 0.72, -0.18],
      [0.99, 1.38, 0.08],
      [0.98, 2.02, -0.14],
      [0.94, 2.66, 0.04],
      [0.9, 3.04, 0.16],
    ],
    [
      [0.99, 1.38, 0.08],
      [0.97, 1.72, 0.36],
      [0.95, 2.04, 0.48],
    ],
    // Rear spine vertical magma fissure
    [
      [-0.16, 0.74, -0.71],
      [0.06, 1.48, -0.7],
      [-0.08, 2.26, -0.68],
      [0.12, 3.06, -0.66],
    ],
  ];

  for (let f = 0; f < fissurePaths.length; f++) {
    const pts = fissurePaths[f];
    const rads = pts.map((_, idx) =>
      idx === 0 || idx === pts.length - 1 ? 0.019 : 0.028,
    );
    veinParts.push(
      bakeLuminousGeo(
        buildRawCurvedTube(pts, rads, 5),
        [1.0, 0.72, 0.2],
        [0.92, 0.34, 0.06],
      ),
    );
  }

  // 5b. Flush-seated Front Brow Magma Fracture embedded directly in the basalt lintel face (z = 0.700):
  //     Main tapered glowing vein + 3 organic hairline fork cracks framed in dark recessed char-basalt
  //     notches (all vertices strictly z <= 0.722 <= 0.725, embedded into the rock with zero floating!).
  const browCracks: readonly {
    pts: readonly (readonly [number, number, number])[];
    veinRads: readonly number[];
    veinEllip: number;
    notchRads: readonly number[];
    notchEllip: number;
  }[] = [
    // Primary jagged volcanic brow fracture across lintel face (rock-face half-width 0.022 -> 0.010)
    {
      pts: [
        [-0.54, 2.86, 0.705],
        [-0.22, 2.97, 0.706],
        [0.02, 2.92, 0.706],
        [0.28, 3.01, 0.706],
        [0.54, 3.08, 0.705],
      ],
      veinRads: [0.007, 0.013, 0.015, 0.013, 0.007],
      veinEllip: 1.45,
      notchRads: [0.005, 0.008, 0.0085, 0.008, 0.005],
      notchEllip: 3.4,
    },
    // Branching hairline fork 1: upper-left volcanic splinter
    {
      pts: [
        [-0.22, 2.97, 0.705],
        [-0.32, 3.07, 0.705],
        [-0.42, 3.13, 0.704],
      ],
      veinRads: [0.01, 0.008, 0.006],
      veinEllip: 1.35,
      notchRads: [0.007, 0.006, 0.0045],
      notchEllip: 3.1,
    },
    // Branching hairline fork 2: lower-center drip crack toward furnace grate
    {
      pts: [
        [0.02, 2.92, 0.705],
        [0.08, 2.83, 0.705],
        [0.15, 2.78, 0.704],
      ],
      veinRads: [0.01, 0.008, 0.006],
      veinEllip: 1.35,
      notchRads: [0.007, 0.006, 0.0045],
      notchEllip: 3.1,
    },
    // Branching hairline fork 3: lower-right volcanic splinter
    {
      pts: [
        [0.28, 3.01, 0.705],
        [0.38, 2.93, 0.705],
        [0.49, 2.88, 0.704],
      ],
      veinRads: [0.009, 0.007, 0.006],
      veinEllip: 1.35,
      notchRads: [0.0065, 0.0055, 0.0045],
      notchEllip: 3.1,
    },
  ];

  for (let b = 0; b < browCracks.length; b++) {
    const crack = browCracks[b];
    // Dark charred basalt fracture notch framing the glowing fissure on the lintel face (z = 0.701..0.7095)
    const notchPts = crack.pts.map((p) => [p[0], p[1], 0.701] as const);
    placeTonePart(
      parts,
      buildRawCurvedTube(notchPts, crack.notchRads, 5, { ellipticalRatio: crack.notchEllip }),
      TONE.basaltChar,
    );
    // Glowing tapered molten-amber lava vein seated flush inside the fracture notch (z <= 0.721)
    veinParts.push(
      bakeLuminousGeo(
        buildRawCurvedTube(crack.pts, crack.veinRads, 5, { ellipticalRatio: crack.veinEllip }),
        [1.0, 0.72, 0.2],
        [0.92, 0.34, 0.06],
      ),
    );
  }

  // Faceted glowing cinder mote geometry (<= 1.72 HDR)
  const cinderMote = bakeLuminousGeo(
    buildRawBipyramid(0.052, 0.042, 0.082, 0.064, 5),
    [1.0, 0.76, 0.24],
    [0.94, 0.36, 0.08],
  );

  return {
    staticMesh: mergeSculptedGeos(parts, true),
    magmaCore: mergeSculptedGeos(magmaParts, false),
    magmaVeins: mergeSculptedGeos(veinParts, false),
    forgeChain: buildHangingForgeChainGeo(),
    cinderMote,
  };
}

// ============================================================================
// 9. Monument 3: Void Spire Obelisk (`void_spire_obelisk`)
//    Width ~3.20m, Height ~4.75m, minY = 0.000, front +Z
// ============================================================================

interface VoidSpireGeos {
  staticMesh: THREE.BufferGeometry;
  daisRuneDisk: THREE.BufferGeometry;
  daisAnchorGlow: THREE.BufferGeometry;
  tier1Static: THREE.BufferGeometry;
  tier1Runes: THREE.BufferGeometry;
  tier2Static: THREE.BufferGeometry;
  tier2Runes: THREE.BufferGeometry;
  tier3Static: THREE.BufferGeometry;
  tier3Core: THREE.BufferGeometry;
  voidShardStatic: THREE.BufferGeometry;
  voidShardRune: THREE.BufferGeometry;
}

function buildObeliskTierBandAndRunes(
  height: number,
  botW: number,
  topW: number,
  bandY: number,
  bandR: number,
  topBandY: number | null,
  topBandR: number,
): { body: THREE.BufferGeometry; runes: THREE.BufferGeometry } {
  const bodyParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];
  const halfH = height * 0.5;

  // Tapered beveled chamfered obsidian body centered at local y = 0
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(botW, height, botW, 0.085, {
      topTaperX: topW / botW,
      topTaperZ: topW / botW,
    }),
    TONE.obsidianDark,
    0,
    -halfH,
    0,
  );

  // Subtle fractured lower bevel point
  placeTonePart(
    bodyParts,
    buildRawTurnedLoft(
      [
        { y: -halfH - 0.1, rx: botW * 0.18 },
        { y: -halfH + 0.02, rx: botW * 0.54 },
      ],
      4,
      { angleOffset: Math.PI * 0.25 },
    ),
    TONE.obsidianFacet,
  );

  // Crisp beveled golden eclipse band(s)
  placeTonePart(
    bodyParts,
    buildRawFacetedRing(bandR, 0.036, 6, 16, 1.35),
    TONE.eclipseGold,
    0,
    bandY,
    0,
  );
  if (topBandY !== null) {
    placeTonePart(
      bodyParts,
      buildRawFacetedRing(topBandR, 0.032, 6, 16, 1.3),
      TONE.eclipseGold,
      0,
      topBandY,
      0,
    );
  }

  // Proud glowing vertical lavender-gold rune strips on all 4 cardinal faces (+0.022m proud!)
  const midHalfW = (botW + topW) * 0.25;
  const runeH = height * 0.54;
  for (let f = 0; f < 4; f++) {
    const a = (f / 4) * TAU;
    const dist = midHalfW + 0.022;
    const strip = buildRawChamferedBeam(0.056, runeH, 0.024, 0.008);
    transformGeo(strip, Math.sin(a) * dist, -runeH * 0.5, Math.cos(a) * dist, 0, a, 0);
    runeParts.push(bakeLuminousGeo(strip, [0.92, 0.74, 1.0], [0.58, 0.34, 0.94]));

    // Diamond glyph node mid-strip
    const diamond = buildRawBipyramid(0.058, 0.024, 0.072, 0.072, 4);
    transformGeo(diamond, Math.sin(a) * (dist + 0.006), 0.04, Math.cos(a) * (dist + 0.006), 0, a, 0);
    runeParts.push(bakeLuminousGeo(diamond, [1.0, 0.88, 0.56], [0.78, 0.54, 0.98]));
  }

  return {
    body: mergeSculptedGeos(bodyParts, true),
    runes: mergeSculptedGeos(runeParts, false),
  };
}

function buildVoidSpireGeos(): VoidSpireGeos {
  const staticParts: THREE.BufferGeometry[] = [];
  const anchorParts: THREE.BufferGeometry[] = [];

  // 1. Grounded Circular Ritual Dais (flush minY = 0.000, radius 1.60m -> width 3.20m)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.6 },
        { y: 0.04, rx: 1.6 },
        { y: 0.19, rx: 1.56 },
        { y: 0.22, rx: 1.5 },
      ],
      16,
    ),
    TONE.obsidianSlate,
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
    buildRawTurnedLoft(
      [
        { y: 0.2, rx: 1.38 },
        { y: 0.37, rx: 1.35 },
        { y: 0.4, rx: 1.3 },
      ],
      16,
    ),
    TONE.obsidianDark,
  );

  // Crisp antique-gold outer eclipse rim band encircling the dais
  placeTonePart(
    staticParts,
    buildRawFacetedRing(1.33, 0.036, 6, 28, 0.85),
    TONE.eclipseGold,
    0,
    0.39,
    0,
  );

  // 4 Grounded Angled Obsidian Ward-Buttresses at diagonal azimuths (flush minY = 0.000)
  for (let b = 0; b < 4; b++) {
    const az = Math.PI * 0.25 + (b * Math.PI) * 0.5;
    const sa = Math.sin(az);
    const ca = Math.cos(az);
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.36, 0.88, 0.44, 0.045, {
        topTaperX: 0.62,
        topTaperZ: 0.56,
        topOffsetZ: -0.14,
      }),
      TONE.obsidianFacet,
      sa * 1.36,
      0,
      ca * 1.36,
      0,
      az,
      0,
      1,
      1,
      1,
      true,
    );
    // Proud golden eclipse chevron inlay on outer buttress face
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.14, 0.48, 0.045, 0.012, { topTaperX: 0.45 }),
      TONE.eclipseGold,
      sa * 1.56,
      0.2,
      ca * 1.56,
      -0.14,
      az,
      0,
    );
  }

  // Central low grounded obsidian focus plinth (y = 0.38..0.58m) beneath levitating Tier 1 (y = 0.85m)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.38, rx: 0.58 },
        { y: 0.54, rx: 0.48 },
        { y: 0.58, rx: 0.42 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.obsidianFacet,
  );
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.46, 0.026, 6, 16, 0.9),
    TONE.eclipseGoldDark,
    0,
    0.56,
    0,
  );

  // Subtle glowing violet-gold anchor crystal resting on focus plinth top (y = 0.56..0.64m)
  const anchorCrystal = buildRawTurnedLoft(
    [
      { y: 0.56, rx: 0.28 },
      { y: 0.61, rx: 0.18 },
      { y: 0.65, rx: 0.04 },
    ],
    8,
  );
  anchorParts.push(bakeLuminousGeo(anchorCrystal, [0.94, 0.76, 1.0], [0.58, 0.32, 0.96]));

  // Glowing eclipse ritual circle disk seated cleanly proud at y = 0.415m (`VOID_DAIS_RUNE_FRAG`)
  const daisRuneDisk = buildUvDiskGeo(1.24, 1.24, 32, 0, 4);
  transformGeo(daisRuneDisk, 0, 0.415, 0);
  ensureNonIndexedValid(daisRuneDisk);

  // 2. Three Levitating Rune-Carved Obsidian Spire Tiers (clear ~0.23-0.24m levitation air-gaps!)
  // Band radii are expanded +0.038..0.042m beyond chamfered corner radius so zero dark obsidian corners clip through!
  // Tier 1 (`voidTier1Pivot` at y = 1.42m): spans y = 0.85..1.98m (height 1.04m + 0.08m point)
  const t1 = buildObeliskTierBandAndRunes(1.04, 0.9, 0.76, -0.34, 0.6, 0.38, 0.532);

  // Tier 2 (`voidTier2Pivot` at y = 2.74m): spans y = 2.22..3.25m (clear 0.24m gap above Tier 1!)
  const t2 = buildObeliskTierBandAndRunes(0.96, 0.72, 0.56, -0.3, 0.488, 0.34, 0.418);

  // Tier 3 (`voidTier3Pivot` at y = 4.10m): spans y = 3.48..4.74m (clear 0.23m gap above Tier 2!)
  const t3BodyParts: THREE.BufferGeometry[] = [];
  const t3CoreParts: THREE.BufferGeometry[] = [];

  // Lower collared pedestal base of Tier 3 (local y = -0.58..-0.22)
  placeTonePart(
    t3BodyParts,
    buildRawChamferedBeam(0.54, 0.34, 0.54, 0.06, { topTaperX: 0.86, topTaperZ: 0.86 }),
    TONE.obsidianDark,
    0,
    -0.54,
    0,
  );
  placeTonePart(
    t3BodyParts,
    buildRawTurnedLoft(
      [
        { y: -0.62, rx: 0.1 },
        { y: -0.52, rx: 0.3 },
      ],
      4,
      { angleOffset: Math.PI * 0.25 },
    ),
    TONE.obsidianFacet,
  );
  // Crisp golden eclipse crown band wrapping Tier 3 base (clears chamfered corner R = 0.323m)
  placeTonePart(
    t3BodyParts,
    buildRawFacetedRing(0.388, 0.032, 6, 16, 1.3),
    TONE.eclipseGold,
    0,
    -0.42,
    0,
  );
  // 4 slender razor-faceted obsidian corner fins rising past the glowing void apex core to y = +0.64m (world 4.74m)
  for (let f = 0; f < 4; f++) {
    const a = (f / 4) * TAU + Math.PI * 0.25;
    placeTonePart(
      t3BodyParts,
      buildRawChamferedBeam(0.11, 0.52, 0.11, 0.018, {
        topTaperX: 0.45,
        topTaperZ: 0.45,
        topOffsetX: -Math.sin(a) * 0.11,
        topOffsetZ: -Math.cos(a) * 0.11,
      }),
      TONE.obsidianFacet,
      Math.sin(a) * 0.2,
      -0.24,
      Math.cos(a) * 0.2,
    );
  }
  // Sharp obsidian pyramidion apex crown (local y = +0.16..+0.64m -> world y = 4.26..4.74m)
  placeTonePart(
    t3BodyParts,
    buildRawTurnedLoft(
      [
        { y: 0.14, rx: 0.24 },
        { y: 0.32, rx: 0.18 },
        { y: 0.64, rx: 0.005 },
      ],
      4,
      { angleOffset: Math.PI * 0.25 },
    ),
    TONE.obsidianDark,
  );
  // Crisp golden eclipse halo collar below apex tip (clears pyramidion corner R = 0.227m)
  placeTonePart(
    t3BodyParts,
    buildRawFacetedRing(0.268, 0.024, 6, 16, 1.1),
    TONE.eclipseGold,
    0,
    0.18,
    0,
  );

  // Glowing violet-gold void core crystal nestled cleanly inside the Tier 3 eclipse cutaway
  const apexCore = buildRawBipyramid(0.15, 0.15, 0.24, 0.22, 6);
  transformGeo(apexCore, 0, -0.02, 0);
  t3CoreParts.push(bakeLuminousGeo(apexCore, [1.0, 0.84, 1.0], [0.64, 0.32, 0.98]));

  // 3. Sculpted Tapered Orbiting Obsidian Shard (used for all 6 shards at r = 1.38..1.55m)
  const shardBodyParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    shardBodyParts,
    buildRawBipyramid(0.11, 0.078, 0.34, 0.26, 6),
    TONE.obsidianFacet,
  );
  // Crisp golden eclipse collar band wrapping each orbiting shard
  placeTonePart(
    shardBodyParts,
    buildRawFacetedRing(0.105, 0.016, 6, 12, 1.15),
    TONE.eclipseGold,
    0,
    0.02,
    0,
  );
  const shardRune = bakeLuminousGeo(
    buildRawBipyramid(0.042, 0.088, 0.12, 0.1, 4),
    [0.98, 0.8, 1.0],
    [0.62, 0.32, 0.98],
  );

  return {
    staticMesh: mergeSculptedGeos(staticParts, true),
    daisRuneDisk,
    daisAnchorGlow: mergeSculptedGeos(anchorParts, false),
    tier1Static: t1.body,
    tier1Runes: t1.runes,
    tier2Static: t2.body,
    tier2Runes: t2.runes,
    tier3Static: mergeSculptedGeos(t3BodyParts, true),
    tier3Core: mergeSculptedGeos(t3CoreParts, false),
    voidShardStatic: mergeSculptedGeos(shardBodyParts, true),
    voidShardRune: shardRune,
  };
}

// ============================================================================
// 10. Shared Geometry Container & Pooled Slot Structures
// ============================================================================

interface SharedRuinsGeos {
  sunstone: SunstoneArchGeos;
  glacial: GlacialObservatoryGeos;
  basalt: BasaltForgeGeos;
  voidSpire: VoidSpireGeos;
}

function buildAllSharedRuinsGeos(): SharedRuinsGeos {
  return {
    sunstone: buildSunstoneArchGeos(),
    glacial: buildGlacialObservatoryGeos(),
    basalt: buildBasaltForgeGeos(),
    voidSpire: buildVoidSpireGeos(),
  };
}

interface RuinSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  explicitResonance: number;
  resonanceFactor: number;
  needsResonanceSnap: boolean;
  phaseA: number;
  phaseB: number;

  root: THREE.Group;
  kindRoots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  // Kind 0: Sunstone Aqueduct Arch
  ivyPivotL: THREE.Group;
  ivyPivotR: THREE.Group;
  sunMotesPivot: THREE.Group;
  sunMotes: THREE.Mesh[];
  sunInlayMat: THREE.MeshBasicMaterial;
  sunMoteMat: THREE.MeshBasicMaterial;
  sunArchAuraMat: THREE.ShaderMaterial;

  // Kind 1: Glacial Observatory Dome
  meridianRingPivot: THREE.Group;
  eclipticRingPivot: THREE.Group;
  astralLensPivot: THREE.Group;
  astralLensCoreMat: THREE.MeshBasicMaterial;
  cryoLensShellMat: THREE.ShaderMaterial;

  // Kind 2: Basalt Forge Monolith
  forgeChainPivotL: THREE.Group;
  forgeChainPivotR: THREE.Group;
  cinderMotesPivot: THREE.Group;
  cinderMotes: THREE.Mesh[];
  forgeMagmaMat: THREE.ShaderMaterial;
  forgeVeinsMat: THREE.MeshBasicMaterial;
  forgeCinderMat: THREE.MeshBasicMaterial;

  // Kind 3: Void Spire Obelisk
  voidTier1Pivot: THREE.Group;
  voidTier2Pivot: THREE.Group;
  voidTier3Pivot: THREE.Group;
  voidShardsPivot: THREE.Group;
  voidShards: THREE.Group[];
  voidDaisRuneMat: THREE.ShaderMaterial;
  voidRunesMat: THREE.MeshBasicMaterial;
  voidCoreMat: THREE.MeshBasicMaterial;
}

// ============================================================================
// 11. BiomeRuinsView Pooled Renderer Class
// ============================================================================

export class BiomeRuinsView {
  readonly group: THREE.Group;
  readonly maxRuins: number;

  private readonly sharedGeos: SharedRuinsGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: RuinSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | BiomeRuinsViewOptions,
    opts?: BiomeRuinsViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: BiomeRuinsViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as BiomeRuinsViewOptions;
    }

    const rawMax = resolvedOpts?.maxRuins;
    this.maxRuins =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.floor(rawMax), 0, 64)
        : BIOME_RUINS_DEFAULT_POOL_SIZE;

    this.group = new THREE.Group();
    this.group.name = 'BiomeRuinsView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedRuinsGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxRuins);
    for (let i = 0; i < this.maxRuins; i++) {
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
    const { sunstone: s, glacial: g, basalt: b, voidSpire: v } = this.sharedGeos;

    this.trackGeo(s.staticMesh);
    this.trackGeo(s.sunInlayGlow);
    this.trackGeo(s.ivyLeft);
    this.trackGeo(s.ivyRight);
    this.trackGeo(s.archAura);
    this.trackGeo(s.sunMote);

    this.trackGeo(g.staticMesh);
    this.trackGeo(g.meridianRing);
    this.trackGeo(g.eclipticRing);
    this.trackGeo(g.astralLensCore);
    this.trackGeo(g.astralLensShell);

    this.trackGeo(b.staticMesh);
    this.trackGeo(b.magmaCore);
    this.trackGeo(b.magmaVeins);
    this.trackGeo(b.forgeChain);
    this.trackGeo(b.cinderMote);

    this.trackGeo(v.staticMesh);
    this.trackGeo(v.daisRuneDisk);
    this.trackGeo(v.daisAnchorGlow);
    this.trackGeo(v.tier1Static);
    this.trackGeo(v.tier1Runes);
    this.trackGeo(v.tier2Static);
    this.trackGeo(v.tier2Runes);
    this.trackGeo(v.tier3Static);
    this.trackGeo(v.tier3Core);
    this.trackGeo(v.voidShardStatic);
    this.trackGeo(v.voidShardRune);
  }

  private createSlot(index: number): RuinSlot {
    const { sunstone: sg, glacial: gg, basalt: bg, voidSpire: vg } = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `biomeRuinSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Sunstone Aqueduct Arch (`sunstone_aqueduct_arch`)
    // ------------------------------------------------------------------------
    const sunRoot = new THREE.Group();
    sunRoot.name = 'sunstone_aqueduct_arch';
    sunRoot.visible = false;

    const sunStatic = new THREE.Mesh(sg.staticMesh, this.sharedStaticMat);
    sunStatic.name = 'sunstoneArchStatic';
    sunStatic.frustumCulled = false;
    sunRoot.add(sunStatic);

    const sunInlayMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.42, 1.06, 0.34),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const sunInlayMesh = new THREE.Mesh(sg.sunInlayGlow, sunInlayMat);
    sunInlayMesh.name = 'sunstoneKeystoneSunInlay';
    sunInlayMesh.frustumCulled = false;
    sunRoot.add(sunInlayMesh);

    const ivyPivotL = new THREE.Group();
    ivyPivotL.name = 'ivyPivotL';
    ivyPivotL.position.set(-1.06, 3.22, 0.46);
    const ivyLeftMesh = new THREE.Mesh(sg.ivyLeft, this.sharedStaticMat);
    ivyLeftMesh.name = 'sunstoneIvyLeft';
    ivyLeftMesh.frustumCulled = false;
    ivyPivotL.add(ivyLeftMesh);

    const ivyPivotR = new THREE.Group();
    ivyPivotR.name = 'ivyPivotR';
    ivyPivotR.position.set(1.1, 3.14, 0.46);
    const ivyRightMesh = new THREE.Mesh(sg.ivyRight, this.sharedStaticMat);
    ivyRightMesh.name = 'sunstoneIvyRight';
    ivyRightMesh.frustumCulled = false;
    ivyPivotR.add(ivyRightMesh);
    sunRoot.add(ivyPivotL, ivyPivotR);

    const sunArchAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: RUINS_UV_VERT,
        fragmentShader: SUN_ARCH_AURA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uResonance: { value: 0 },
          uGoldCore: { value: new THREE.Color(SUN_MAX_HDR, 1.32, 0.56) },
          uAmberRim: { value: new THREE.Color(1.48, 0.92, 0.24) },
        },
      }),
    );
    const archAuraMesh = new THREE.Mesh(sg.archAura, sunArchAuraMat);
    archAuraMesh.name = 'sunstoneArchAura';
    archAuraMesh.renderOrder = 2;
    archAuraMesh.frustumCulled = false;
    sunRoot.add(archAuraMesh);

    const sunMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.52, 1.18, 0.42),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const sunMotesPivot = new THREE.Group();
    sunMotesPivot.name = 'sunMotesPivot';
    sunMotesPivot.position.set(0, 0.65, 0);
    const sunMotes: THREE.Mesh[] = [];
    for (let m = 0; m < SUN_MOTE_COUNT; m++) {
      const mote = new THREE.Mesh(sg.sunMote, sunMoteMat);
      mote.name = `sunMote_${m}`;
      mote.frustumCulled = false;
      sunMotesPivot.add(mote);
      sunMotes.push(mote);
    }
    sunRoot.add(sunMotesPivot);
    root.add(sunRoot);

    // ------------------------------------------------------------------------
    // Kind 1: Glacial Observatory Dome (`glacial_observatory_dome`)
    // ------------------------------------------------------------------------
    const glacialRoot = new THREE.Group();
    glacialRoot.name = 'glacial_observatory_dome';
    glacialRoot.visible = false;

    const glacialStatic = new THREE.Mesh(gg.staticMesh, this.sharedStaticMat);
    glacialStatic.name = 'glacialObservatoryStatic';
    glacialStatic.frustumCulled = false;
    glacialRoot.add(glacialStatic);

    const meridianRingPivot = new THREE.Group();
    meridianRingPivot.name = 'meridianRingPivot';
    meridianRingPivot.position.set(0, 2.25, 0);
    const meridianMesh = new THREE.Mesh(gg.meridianRing, this.sharedStaticMat);
    meridianMesh.name = 'glacialMeridianRing';
    meridianMesh.frustumCulled = false;
    meridianRingPivot.add(meridianMesh);

    const eclipticRingPivot = new THREE.Group();
    eclipticRingPivot.name = 'eclipticRingPivot';
    const eclipticMesh = new THREE.Mesh(gg.eclipticRing, this.sharedStaticMat);
    eclipticMesh.name = 'glacialEclipticRing';
    eclipticMesh.frustumCulled = false;
    eclipticRingPivot.add(eclipticMesh);
    meridianRingPivot.add(eclipticRingPivot);
    glacialRoot.add(meridianRingPivot);

    const astralLensPivot = new THREE.Group();
    astralLensPivot.name = 'astralLensPivot';
    astralLensPivot.position.set(0, 2.25, 0);

    const astralLensCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.46, 1.24, 1.62),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const lensCoreMesh = new THREE.Mesh(gg.astralLensCore, astralLensCoreMat);
    lensCoreMesh.name = 'glacialAstralLensCore';
    lensCoreMesh.frustumCulled = false;

    const cryoLensShellMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: CRYO_LENS_VERT,
        fragmentShader: CRYO_LENS_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uResonance: { value: 0 },
          uIceTint: { value: new THREE.Color(0.54, 1.08, 1.48) },
          uFrostRim: { value: new THREE.Color(1.04, 1.56, GLACIAL_MAX_HDR) },
        },
      }),
    );
    const lensShellMesh = new THREE.Mesh(gg.astralLensShell, cryoLensShellMat);
    lensShellMesh.name = 'glacialCryoLensShell';
    lensShellMesh.renderOrder = 3;
    lensShellMesh.frustumCulled = false;

    astralLensPivot.add(lensCoreMesh, lensShellMesh);
    glacialRoot.add(astralLensPivot);
    root.add(glacialRoot);

    // ------------------------------------------------------------------------
    // Kind 2: Basalt Forge Monolith (`basalt_forge_monolith`)
    // ------------------------------------------------------------------------
    const basaltRoot = new THREE.Group();
    basaltRoot.name = 'basalt_forge_monolith';
    basaltRoot.visible = false;

    const basaltStatic = new THREE.Mesh(bg.staticMesh, this.sharedStaticMat);
    basaltStatic.name = 'basaltForgeStatic';
    basaltStatic.frustumCulled = false;
    basaltRoot.add(basaltStatic);

    const forgeMagmaMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: RUINS_UV_VERT,
        fragmentShader: FORGE_MONOLITH_MAGMA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uResonance: { value: 0 },
          uMagmaDeep: { value: new THREE.Color(1.42, 0.34, 0.08) },
          uMagmaHot: { value: new THREE.Color(FORGE_MAX_HDR, 0.96, 0.24) },
        },
      }),
    );
    const magmaCoreMesh = new THREE.Mesh(bg.magmaCore, forgeMagmaMat);
    magmaCoreMesh.name = 'basaltForgeMagmaCore';
    magmaCoreMesh.renderOrder = 2;
    magmaCoreMesh.frustumCulled = false;
    basaltRoot.add(magmaCoreMesh);

    const forgeVeinsMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.48, 0.72, 0.16),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const veinsMesh = new THREE.Mesh(bg.magmaVeins, forgeVeinsMat);
    veinsMesh.name = 'basaltForgeMagmaVeins';
    veinsMesh.frustumCulled = false;
    basaltRoot.add(veinsMesh);

    const forgeChainPivotL = new THREE.Group();
    forgeChainPivotL.name = 'forgeChainPivotL';
    forgeChainPivotL.position.set(-1.12, 2.74, 0.16);
    const chainLeftMesh = new THREE.Mesh(bg.forgeChain, this.sharedStaticMat);
    chainLeftMesh.name = 'basaltForgeChainLeft';
    chainLeftMesh.frustumCulled = false;
    forgeChainPivotL.add(chainLeftMesh);

    const forgeChainPivotR = new THREE.Group();
    forgeChainPivotR.name = 'forgeChainPivotR';
    forgeChainPivotR.position.set(1.12, 2.74, 0.16);
    const chainRightMesh = new THREE.Mesh(bg.forgeChain, this.sharedStaticMat);
    chainRightMesh.name = 'basaltForgeChainRight';
    chainRightMesh.frustumCulled = false;
    forgeChainPivotR.add(chainRightMesh);
    basaltRoot.add(forgeChainPivotL, forgeChainPivotR);

    const forgeCinderMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.52, 0.86, 0.22),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const cinderMotesPivot = new THREE.Group();
    cinderMotesPivot.name = 'cinderMotesPivot';
    cinderMotesPivot.position.set(0, 3.26, 0.02);
    const cinderMotes: THREE.Mesh[] = [];
    for (let c = 0; c < FORGE_CINDER_COUNT; c++) {
      const cinder = new THREE.Mesh(bg.cinderMote, forgeCinderMat);
      cinder.name = `cinderMote_${c}`;
      cinder.frustumCulled = false;
      cinderMotesPivot.add(cinder);
      cinderMotes.push(cinder);
    }
    basaltRoot.add(cinderMotesPivot);
    root.add(basaltRoot);

    // ------------------------------------------------------------------------
    // Kind 3: Void Spire Obelisk (`void_spire_obelisk`)
    // ------------------------------------------------------------------------
    const voidRoot = new THREE.Group();
    voidRoot.name = 'void_spire_obelisk';
    voidRoot.visible = false;

    const voidStatic = new THREE.Mesh(vg.staticMesh, this.sharedStaticMat);
    voidStatic.name = 'voidSpireStatic';
    voidStatic.frustumCulled = false;
    voidRoot.add(voidStatic);

    const voidDaisRuneMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: RUINS_UV_VERT,
        fragmentShader: VOID_DAIS_RUNE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uResonance: { value: 0 },
          uVoidViolet: { value: new THREE.Color(1.16, 0.56, VOID_MAX_HDR) },
          uEclipseGold: { value: new THREE.Color(VOID_MAX_HDR, 1.32, 0.48) },
        },
      }),
    );
    const daisRuneMesh = new THREE.Mesh(vg.daisRuneDisk, voidDaisRuneMat);
    daisRuneMesh.name = 'voidDaisRuneCircle';
    daisRuneMesh.renderOrder = 2;
    daisRuneMesh.frustumCulled = false;
    voidRoot.add(daisRuneMesh);

    const voidRunesMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.24, 0.72, 1.62),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const voidCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.52, 0.88, 1.68),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );

    const anchorGlowMesh = new THREE.Mesh(vg.daisAnchorGlow, voidRunesMat);
    anchorGlowMesh.name = 'voidDaisAnchorGlow';
    anchorGlowMesh.frustumCulled = false;
    voidRoot.add(anchorGlowMesh);

    // 3 Levitating Obsidian Spire Tiers
    const voidTier1Pivot = new THREE.Group();
    voidTier1Pivot.name = 'voidTier1Pivot';
    voidTier1Pivot.position.set(0, 1.44, 0);
    const t1StaticMesh = new THREE.Mesh(vg.tier1Static, this.sharedStaticMat);
    t1StaticMesh.name = 'voidTier1Body';
    t1StaticMesh.frustumCulled = false;
    const t1RunesMesh = new THREE.Mesh(vg.tier1Runes, voidRunesMat);
    t1RunesMesh.name = 'voidTier1Runes';
    t1RunesMesh.frustumCulled = false;
    voidTier1Pivot.add(t1StaticMesh, t1RunesMesh);

    const voidTier2Pivot = new THREE.Group();
    voidTier2Pivot.name = 'voidTier2Pivot';
    voidTier2Pivot.position.set(0, 2.74, 0);
    const t2StaticMesh = new THREE.Mesh(vg.tier2Static, this.sharedStaticMat);
    t2StaticMesh.name = 'voidTier2Body';
    t2StaticMesh.frustumCulled = false;
    const t2RunesMesh = new THREE.Mesh(vg.tier2Runes, voidRunesMat);
    t2RunesMesh.name = 'voidTier2Runes';
    t2RunesMesh.frustumCulled = false;
    voidTier2Pivot.add(t2StaticMesh, t2RunesMesh);

    const voidTier3Pivot = new THREE.Group();
    voidTier3Pivot.name = 'voidTier3Pivot';
    voidTier3Pivot.position.set(0, 4.1, 0);
    const t3StaticMesh = new THREE.Mesh(vg.tier3Static, this.sharedStaticMat);
    t3StaticMesh.name = 'voidTier3Apex';
    t3StaticMesh.frustumCulled = false;
    const t3CoreMesh = new THREE.Mesh(vg.tier3Core, voidCoreMat);
    t3CoreMesh.name = 'voidTier3Core';
    t3CoreMesh.frustumCulled = false;
    voidTier3Pivot.add(t3StaticMesh, t3CoreMesh);

    voidRoot.add(voidTier1Pivot, voidTier2Pivot, voidTier3Pivot);

    // 6 Gently Orbiting Obsidian Shards at generous clear radius r = 1.38..1.55m (zero clipping!)
    const voidShardsPivot = new THREE.Group();
    voidShardsPivot.name = 'voidShardsPivot';
    voidShardsPivot.position.set(0, 2.45, 0);
    const voidShards: THREE.Group[] = [];
    for (let s = 0; s < VOID_SHARD_COUNT; s++) {
      const shardGroup = new THREE.Group();
      shardGroup.name = `voidShard_${s}`;
      const shardBody = new THREE.Mesh(vg.voidShardStatic, this.sharedStaticMat);
      shardBody.name = `voidShardBody_${s}`;
      shardBody.frustumCulled = false;
      const shardGlow = new THREE.Mesh(vg.voidShardRune, voidRunesMat);
      shardGlow.name = `voidShardRune_${s}`;
      shardGlow.frustumCulled = false;
      shardGroup.add(shardBody, shardGlow);
      voidShardsPivot.add(shardGroup);
      voidShards.push(shardGroup);
    }
    voidRoot.add(voidShardsPivot);
    root.add(voidRoot);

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
      explicitResonance: 0,
      resonanceFactor: 0,
      needsResonanceSnap: false,
      phaseA: 0,
      phaseB: 0,
      root,
      kindRoots: [sunRoot, glacialRoot, basaltRoot, voidRoot],
      ivyPivotL,
      ivyPivotR,
      sunMotesPivot,
      sunMotes,
      sunInlayMat,
      sunMoteMat,
      sunArchAuraMat,
      meridianRingPivot,
      eclipticRingPivot,
      astralLensPivot,
      astralLensCoreMat,
      cryoLensShellMat,
      forgeChainPivotL,
      forgeChainPivotR,
      cinderMotesPivot,
      cinderMotes,
      forgeMagmaMat,
      forgeVeinsMat,
      forgeCinderMat,
      voidTier1Pivot,
      voidTier2Pivot,
      voidTier3Pivot,
      voidShardsPivot,
      voidShards,
      voidDaisRuneMat,
      voidRunesMat,
      voidCoreMat,
    };
  }

  private computeTargetResonance(
    slot: RuinSlot,
    hasPlayerPos: boolean,
    px: number,
    hasPy: boolean,
    py: number,
    pz: number,
  ): number {
    let prox = 0;
    if (hasPlayerPos) {
      const dx = px - slot.x;
      const dy = hasPy ? py - slot.y : 0;
      const dz = pz - slot.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < BIOME_RUINS_PROXIMITY_RADIUS) {
        prox = smoothstep(BIOME_RUINS_PROXIMITY_RADIUS, 1.5, dist);
      }
    }
    return clamp(Math.max(slot.explicitResonance, prox), 0, 1);
  }

  private bindSlot(slot: RuinSlot, entry: BiomeRuinEntry, kindIdx: number): void {
    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : 1.0;
    const safeRes =
      typeof entry.resonance === 'number' && Number.isFinite(entry.resonance)
        ? clamp(entry.resonance, 0, 1)
        : 0;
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
    slot.explicitResonance = safeRes;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = k === kindIdx;
    }

    if (changedKindOrId) {
      const basePhase = safeSeed * TAU;
      slot.phaseA = basePhase * 0.72;
      slot.phaseB = basePhase * 1.18;
      slot.resonanceFactor = safeRes;
      slot.needsResonanceSnap = true;

      slot.sunArchAuraMat.uniforms.uPhase.value = basePhase;
      slot.cryoLensShellMat.uniforms.uPhase.value = basePhase;
      slot.forgeMagmaMat.uniforms.uPhase.value = basePhase;
      slot.voidDaisRuneMat.uniforms.uPhase.value = basePhase;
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

  setRuin(entry: BiomeRuinEntry): boolean {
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
    slot.resonanceFactor = slot.explicitResonance;
    slot.needsResonanceSnap = false;
    this.rebuildActiveIds();
    this.animateSlot(slot, 0, this.lastTime);
    return true;
  }

  removeRuin(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.explicitResonance = 0;
    slot.resonanceFactor = 0;
    slot.needsResonanceSnap = false;
    slot.root.visible = false;
    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = false;
    }
    this.rebuildActiveIds();
    return true;
  }

  syncRuins(
    entries: readonly BiomeRuinEntry[],
    dt: number,
    time: number,
    px?: number,
    py?: number,
    pz?: number,
  ): void {
    if (this.disposed) return;

    this.slotMatched.fill(0);

    if (entries && typeof entries.length === 'number') {
      // Pass 1: update already-active IDs in place (zero alloc)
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
          slot.explicitResonance = 0;
          slot.resonanceFactor = 0;
          slot.needsResonanceSnap = false;
          slot.root.visible = false;
          for (let k = 0; k < 4; k++) {
            slot.kindRoots[k].visible = false;
          }
        }
      }

      // Pass 3: allocate free slots for newly-added entries (deduplicating repeated IDs)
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
        slot.explicitResonance = 0;
        slot.resonanceFactor = 0;
        slot.needsResonanceSnap = false;
        slot.root.visible = false;
        for (let k = 0; k < 4; k++) {
          slot.kindRoots[k].visible = false;
        }
      }
    }

    this.rebuildActiveIds();
    this.update(dt, time, px, py, pz);
  }

  update(dt: number, time: number, px?: number, py?: number, pz?: number): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const safeTime = Number.isFinite(time) ? time : this.lastTime + safeDt;
    this.lastTime = safeTime;

    const hasPlayerPos =
      typeof px === 'number' &&
      Number.isFinite(px) &&
      typeof pz === 'number' &&
      Number.isFinite(pz);
    const hasPy = typeof py === 'number' && Number.isFinite(py);
    const safePx = hasPlayerPos ? px : 0;
    const safePy = hasPy ? py : 0;
    const safePz = hasPlayerPos ? pz : 0;

    const smoothK = safeDt > 0 ? 1 - Math.exp(-safeDt * 6.0) : 1;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      const targetRes = this.computeTargetResonance(
        slot,
        hasPlayerPos,
        safePx,
        hasPy,
        safePy,
        safePz,
      );
      if (slot.needsResonanceSnap || safeDt === 0) {
        slot.resonanceFactor = targetRes;
        slot.needsResonanceSnap = false;
      } else {
        slot.resonanceFactor = clamp(lerp(slot.resonanceFactor, targetRes, smoothK), 0, 1);
      }

      this.animateSlot(slot, safeDt, safeTime);
    }
  }

  private animateSlot(slot: RuinSlot, dt: number, time: number): void {
    const basePhase = slot.seed * TAU;
    const res = slot.resonanceFactor;

    if (slot.kindIdx === 0) {
      this.animateSunstoneArch(slot, dt, time, basePhase, res);
    } else if (slot.kindIdx === 1) {
      this.animateGlacialObservatory(slot, dt, time, basePhase, res);
    } else if (slot.kindIdx === 2) {
      this.animateBasaltForge(slot, dt, time, basePhase, res);
    } else if (slot.kindIdx === 3) {
      this.animateVoidSpire(slot, dt, time, basePhase, res);
    }
  }

  private animateSunstoneArch(
    slot: RuinSlot,
    dt: number,
    time: number,
    basePhase: number,
    res: number,
  ): void {
    // Accumulate sun-mote drift phase & breeze ivy sway phase
    slot.phaseA += dt * lerp(0.42, 1.24, res);
    slot.phaseB += dt * lerp(0.95, 1.65, res);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    // Hanging emerald ivy-vine ribbons swaying gently in the breeze
    const swayAmp = lerp(0.055, 0.115, res);
    slot.ivyPivotL.rotation.set(
      Math.sin(slot.phaseB * 0.78 + basePhase) * swayAmp * 0.65,
      0,
      Math.sin(slot.phaseB + basePhase) * swayAmp,
    );
    slot.ivyPivotR.rotation.set(
      Math.cos(slot.phaseB * 0.72 + basePhase + 1.3) * swayAmp * 0.65,
      0,
      Math.sin(slot.phaseB * 0.94 + basePhase + 1.9) * swayAmp,
    );

    // 6 gently rising golden sun-dust motes drifting within the sunlit archway (y = 0.65..3.05m)
    for (let m = 0; m < SUN_MOTE_COUNT; m++) {
      const mote = slot.sunMotes[m];
      const frac = m / SUN_MOTE_COUNT;
      const cycle = (slot.phaseA * 0.34 + frac) % 1.0;
      const ang = frac * TAU + slot.phaseA * 0.75 + m * 0.9;
      const radX = lerp(0.68, 0.24, cycle) + 0.08 * Math.sin(slot.phaseA * 1.3 + m * 1.4);
      const radZ = 0.24 * Math.sin(ang * 1.25 + m);
      const riseY = cycle * 2.35;
      mote.position.set(Math.cos(ang) * radX, riseY, radZ);
      mote.rotation.set(time * 0.8 + m, slot.phaseA * 1.2 + m, time * 0.5);
      const sc = Math.max(0.12, Math.sin(cycle * Math.PI) * lerp(0.75, 1.22, res));
      mote.scale.set(sc, sc, sc);
    }

    // Warm golden sun-inlay & sun-mote glow strictly clamped <= 1.72 HDR
    const pulse = 0.9 + 0.1 * Math.sin(time * 2.4 + basePhase);
    const glow = lerp(0.64, 1.0, res) * pulse;
    setClampedRGB(SCRATCH_COLOR, SUN_MAX_HDR * glow, 1.28 * glow, 0.42 * glow, SUN_MAX_HDR);
    slot.sunInlayMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, SUN_MAX_HDR * glow, 1.38 * glow, 0.52 * glow, SUN_MAX_HDR);
    slot.sunMoteMat.color.copy(SCRATCH_COLOR);

    slot.sunArchAuraMat.uniforms.uTime.value = time;
    slot.sunArchAuraMat.uniforms.uResonance.value = res;
  }

  private animateGlacialObservatory(
    slot: RuinSlot,
    dt: number,
    time: number,
    basePhase: number,
    res: number,
  ): void {
    // Meridian armillary ring & cryo-azure astral lens accelerate smoothly (~2.8x) with resonance
    slot.phaseA += dt * lerp(0.32, 0.94, res);
    slot.phaseB += dt * lerp(0.46, 1.32, res);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    // Outer meridian ring stays mechanically coupled to twin fixed horizontal gimbal bearings
    // at x = ±0.97, y = 2.25 (rocking strictly on its horizontal X-axis: rotY = 0, rotZ = 0),
    // while the inner ecliptic ring and cryo-lens spin freely on Y inside it.
    slot.meridianRingPivot.rotation.set(
      0.28 + 0.14 * Math.sin(slot.phaseA * 0.85 + basePhase),
      0,
      0,
    );
    slot.eclipticRingPivot.rotation.set(0, slot.phaseA, 0);
    slot.astralLensPivot.rotation.set(
      0.14 * Math.sin(slot.phaseB * 0.65 + basePhase),
      -slot.phaseB,
      0.12 * Math.cos(slot.phaseB * 0.55 + basePhase),
    );

    // Cryo-azure astral lens glow strictly clamped <= 1.76 HDR
    const pulse = 0.9 + 0.1 * Math.sin(time * 2.5 + basePhase);
    const glow = lerp(0.64, 1.0, res) * pulse;
    setClampedRGB(SCRATCH_COLOR, 0.56 * glow, 1.42 * glow, GLACIAL_MAX_HDR * glow, GLACIAL_MAX_HDR);
    slot.astralLensCoreMat.color.copy(SCRATCH_COLOR);

    slot.cryoLensShellMat.uniforms.uTime.value = time;
    slot.cryoLensShellMat.uniforms.uResonance.value = res;
  }

  private animateBasaltForge(
    slot: RuinSlot,
    dt: number,
    time: number,
    basePhase: number,
    res: number,
  ): void {
    // Accumulate rising cinder updraft phase & heavy pendulum chain sway phase
    slot.phaseA += dt * lerp(0.46, 1.34, res);
    slot.phaseB += dt * lerp(0.88, 1.52, res);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    // Two articulated hanging forge chains swaying gently with weighted pendulum phase
    const swingAmp = lerp(0.052, 0.11, res);
    slot.forgeChainPivotL.rotation.set(
      Math.sin(slot.phaseB * 0.74 + basePhase) * swingAmp * 0.55,
      0,
      Math.sin(slot.phaseB + basePhase) * swingAmp,
    );
    slot.forgeChainPivotR.rotation.set(
      Math.cos(slot.phaseB * 0.7 + basePhase + 1.5) * swingAmp * 0.55,
      0,
      Math.sin(slot.phaseB * 0.92 + basePhase + 2.4) * swingAmp,
    );

    // 8 slow rising glowing cinder motes drifting upward from broken crucible crown
    for (let c = 0; c < FORGE_CINDER_COUNT; c++) {
      const cinder = slot.cinderMotes[c];
      const frac = c / FORGE_CINDER_COUNT;
      const cycle = (slot.phaseA * 0.36 + frac) % 1.0;
      const ang = frac * TAU + slot.phaseA * 0.82 + c * 1.15;
      const rad = lerp(0.28, 0.52, cycle) + 0.06 * Math.sin(slot.phaseA * 1.6 + c * 1.3);
      const riseY = cycle * 1.38;
      cinder.position.set(Math.cos(ang) * rad, riseY, Math.sin(ang) * rad * 0.8);
      cinder.rotation.set(time * 1.1 + c, slot.phaseA * 1.4 + c, time * 0.7);
      const sc = Math.max(0.1, Math.sin(cycle * Math.PI) * lerp(0.75, 1.24, res));
      cinder.scale.set(sc, sc, sc);
    }

    // Molten ember-magma veins & cinders strictly clamped <= 1.72 HDR
    const flicker = 0.89 + 0.11 * Math.sin(time * 3.2 + basePhase);
    const glow = lerp(0.62, 1.0, res) * flicker;
    setClampedRGB(SCRATCH_COLOR, FORGE_MAX_HDR * glow, 0.88 * glow, 0.2 * glow, FORGE_MAX_HDR);
    slot.forgeVeinsMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, FORGE_MAX_HDR * glow, 1.02 * glow, 0.26 * glow, FORGE_MAX_HDR);
    slot.forgeCinderMat.color.copy(SCRATCH_COLOR);

    slot.forgeMagmaMat.uniforms.uTime.value = time;
    slot.forgeMagmaMat.uniforms.uResonance.value = res;
  }

  private animateVoidSpire(
    slot: RuinSlot,
    dt: number,
    time: number,
    basePhase: number,
    res: number,
  ): void {
    // Accumulate orbital shard phase & tier levitation phase (~2.8x speedup on resonance)
    slot.phaseA += dt * lerp(0.36, 1.04, res);
    slot.phaseB += dt * lerp(0.68, 1.56, res);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    // 3 Levitating obsidian spire tiers bobbing & counter-twisting smoothly out of phase
    // (Maintaining generous ~0.20m+ air-gaps between tiers at all times!)
    const bobAmp = lerp(0.028, 0.052, res);
    slot.voidTier1Pivot.position.set(0, 1.44 + Math.sin(slot.phaseB + basePhase) * bobAmp, 0);
    slot.voidTier1Pivot.rotation.set(
      0,
      Math.sin(slot.phaseA * 0.45 + basePhase) * 0.18,
      0,
    );

    slot.voidTier2Pivot.position.set(
      0,
      2.74 + Math.sin(slot.phaseB * 1.08 + basePhase + 2.1) * (bobAmp * 1.05),
      0,
    );
    slot.voidTier2Pivot.rotation.set(
      0,
      -slot.phaseA * 0.35 + basePhase * 0.5,
      0,
    );

    slot.voidTier3Pivot.position.set(
      0,
      4.1 + Math.sin(slot.phaseB * 1.16 + basePhase + 4.2) * (bobAmp * 1.1),
      0,
    );
    slot.voidTier3Pivot.rotation.set(
      0,
      slot.phaseA * 0.52 + basePhase,
      0,
    );

    // 6 sculpted obsidian shards orbiting smoothly at clear radius r = 1.38..1.55m (zero clipping!)
    slot.voidShardsPivot.rotation.set(0, slot.phaseA, 0);
    for (let s = 0; s < VOID_SHARD_COUNT; s++) {
      const shard = slot.voidShards[s];
      const frac = s / VOID_SHARD_COUNT;
      const a = frac * TAU;
      const orbitR = 1.38 + (s % 3) * 0.085; // 1.38m, 1.465m, 1.55m (>= 0.72m clear of obelisk!)
      const baseH = lerp(-0.82, 0.92, ((s * 2) % VOID_SHARD_COUNT) / (VOID_SHARD_COUNT - 1));
      const shardBob = Math.sin(slot.phaseB * 1.2 + basePhase + s * 1.05) * lerp(0.06, 0.12, res);
      shard.position.set(Math.cos(a) * orbitR, baseH + shardBob, Math.sin(a) * orbitR);
      shard.rotation.set(
        0.16 * Math.sin(slot.phaseB + s),
        -a + slot.phaseA * 0.6,
        0.14 * Math.cos(slot.phaseB * 0.8 + s),
      );
    }

    // Lavender-violet & eclipse-gold rune/core glow strictly clamped <= 1.78 HDR
    const pulse = 0.9 + 0.1 * Math.sin(time * 2.6 + basePhase);
    const glow = lerp(0.62, 1.0, res) * pulse;
    setClampedRGB(SCRATCH_COLOR, 1.32 * glow, 0.76 * glow, VOID_MAX_HDR * glow, VOID_MAX_HDR);
    slot.voidRunesMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 1.62 * glow, 1.02 * glow, VOID_MAX_HDR * glow, VOID_MAX_HDR);
    slot.voidCoreMat.color.copy(SCRATCH_COLOR);

    slot.voidDaisRuneMat.uniforms.uTime.value = time;
    slot.voidDaisRuneMat.uniforms.uResonance.value = res;
  }

  getResonanceFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].resonanceFactor;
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
      slot.explicitResonance = 0;
      slot.resonanceFactor = 0;
      slot.needsResonanceSnap = false;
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
