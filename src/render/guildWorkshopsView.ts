// Sculpted 3D Master Guild Crafting Workshops (`GuildWorkshopsView`):
// Renders four pooled, zero-allocation, sculpted, animated, and intensity-reactive master guild
// crafting stations across PeoplsCraft sanctuary quarters (front facing +Z, flush grounding minY = 0.000):
//   1. Runesmith Hearth Forge (`runesmith_hearth_forge`, Sanctuary Smithy, ~3.15m W x 3.35m H):
//      - Stepped dark-basalt masonry plinth (`minY = 0.000`) with arched ash cleanout grate and
//        truly open-rimmed recessed coal-ember trough glowing with `FORGE_EMBER_TROUGH_FRAG`
//        (NormalBlending, <= 1.76 HDR), rising faceted forge embers (`forgeSparksPivot`), vaulted
//        stone forge hood, and riveted forged-iron octagonal chimney flue rising to `y = 3.34m`.
//      - Articulated twin oak-and-brass pumping bellows (`bellowsUpperPivot`, `bellowsLowerPivot`,
//        `bellowsPleatsPivot`) on a grounded stone stand feeding a bronze tuyere into the hearth;
//        pumps rhythmically in alternating compression cycles synchronized with coal-ember surges
//        (isotropic linear luminance clamp <= 0.642 on all rotating/moving bellows parts).
//      - Grounded banded oak-and-iron anvil block supporting a beveled dwarven horned anvil inlaid
//        with proud warm-gold dwarven runes (<= 1.76 HDR) and resting forged smithing hammer.
//      - Open-rimmed dark-stone & iron-banded water quenching trough (`minY = 0.000`) holding
//        unobstructed rippling cool dark-teal quench water (`QUENCH_WATER_FRAG`) beside a grounded
//        wrought-iron tongs & hardy-tool rack.
//   2. Alchemist Distillery Bench (`alchemist_distillery_bench`, Apothecary Quarter, ~2.85m W x 2.55m H):
//      - Carved walnut-and-brass apothecary table (`minY = 0.000`, `y = 0..0.96m`) with turned legs,
//        brass foot ferrules, lower stoneware crock shelf, brass-molded drawers, and beveled walnut
//        worktop (top-cap linear luma strictly <= 0.642).
//      - Brass tripod stand & spirit lamp with animated compact blue-gold spirit-burner flame
//        (`spiritFlamePivot`, `SPIRIT_FLAME_FRAG`, <= 1.76 HDR) heating a large translucent Fresnel
//        glass cauldron-flask (`ALEMBIC_GLASS_FRAG`) revealing a simmering emerald elixir core
//        (`ALEMBIC_ELIXIR_FRAG`, <= 1.76 HDR) and rising emerald vapor bubbles (`vaporBubblesPivot`).
//      - Swept copper swan-neck retort tube arching into a true 3D 5-turn helical copper condenser
//        coil inside a vertical brass cooling tower feeding a glowing amber-gold receiving decanter.
//      - Stepped brass reagent shelves with faceted luminous emerald/amber/ruby phials plus a carved
//        granite open mortar-and-pestle tray on the front-left corner.
//   3. Starweaver Loom Frame (`starweaver_loom_frame`, Sky-Citadel Gallery, ~3.00m W x 3.55m H):
//      - Stepped alabaster-marble sanctuary dais (`minY = 0.000`, top-cap luma <= 0.642), twin tall
//        fluted marble-and-gilt cathedral loom pillars, arched gilt-bronze sun-crest cathedral header
//        (`y = 2.84..3.54m`) with glowing celestial keystone, and lower warp roller beam.
//      - Articulated rotating ivory-and-gilt celestial spindle (`spindlePivot`, isotropic luma <= 0.642)
//        and gliding celestial crescent shuttle (`shuttlePivot`) sliding smoothly across the warp.
//      - Gently rippling vertex-animated iridescent star-silk tapestry (`STAR_SILK_VERT` +
//        `STAR_SILK_FRAG`, NormalBlending, <= 1.76 HDR) with midnight-indigo silk core woven with
//        shimmering gold-and-cyan constellation threads & twinkling starlight nodes.
//      - Twin grounded gilt-bronze side bobbin racks holding 6 colorful wound silk spools.
//   4. Void Transmuter Caldera (`void_transmuter_caldera`, Hollow Crucible Annex, ~3.25m W x 3.25m H):
//      - Stepped octagonal obsidian-and-gilt open-rimmed transmutation basin (`minY = 0.000`,
//        `y = 0..1.05m`) holding an unobstructed churning dark-core + amethyst/gold liquid void pool
//        (`VOID_POOL_FRAG`, NormalBlending, `y = 0.86m`, <= 1.78 HDR).
//      - Four curved inward-leaning obsidian-and-gold focus talons (`y = 0.35..2.92m`) framing two
//        counter-rotating engraved brass-and-amethyst astrolabe focus rings (`astrolabeOuterPivot`,
//        `astrolabeInnerPivot`, isotropic luma <= 0.642) with generous clearance (>= 0.30m) plus
//        rising amethyst transmutation motes (`voidMotesPivot`).
//      - Two grounded flanking octagonal catalyst prism pedestals (`x = +-1.44m, z = +0.42m, minY = 0.000`)
//        topped with softly levitating spinning faceted amethyst & gold catalyst prisms
//        (`catalystPivotL`, `catalystPivotR`, <= 1.76 HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, open-rimmed & swept geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`GUILD_WORKSHOPS_MAX_HDR`) across colors, uniforms & GLSL outputs.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`, uniforms.
//   - Architectural vertex-baker (`bakeArchitecturalGeo` / `enforceTopCapLuminanceGuard` /
//     `enforceIsotropicLuminanceGuard`): attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps all baked channels `<= 0.90`, enforces
//     linear luminance `<= 0.642` for `ny > 0.5` on static parts AND on ALL vertices of every
//     articulated/rotating non-emissive part.
//   - Zero per-frame heap allocations inside `syncWorkshops`, `setWorkshop`, `removeWorkshop`, `update`, `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type GuildWorkshopKind =
  | 'runesmith_hearth_forge'
  | 'alchemist_distillery_bench'
  | 'starweaver_loom_frame'
  | 'void_transmuter_caldera';

export const GUILD_WORKSHOPS_MAX_HDR = 1.8;
export const GUILD_WORKSHOPS_PROXIMITY_RADIUS = 9.0;
export const GUILD_WORKSHOPS_DEFAULT_POOL_SIZE = 24;
export const GUILD_WORKSHOPS_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const GUILD_WORKSHOPS_MAX_VERT_COLOR = 0.9;

export const GUILD_WORKSHOP_KINDS: readonly GuildWorkshopKind[] = [
  'runesmith_hearth_forge',
  'alchemist_distillery_bench',
  'starweaver_loom_frame',
  'void_transmuter_caldera',
] as const;

export interface GuildWorkshopSpec {
  readonly kind: GuildWorkshopKind;
  readonly label: string;
  readonly quarterTheme: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly maxHdr: number;
}

export const GUILD_WORKSHOP_SPECS: Readonly<Record<GuildWorkshopKind, GuildWorkshopSpec>> = {
  runesmith_hearth_forge: {
    kind: 'runesmith_hearth_forge',
    label: 'Runesmith Hearth Forge',
    quarterTheme: 'Sanctuary Smithy',
    footprintRadius: 1.7,
    approxWidth: 3.15,
    approxHeight: 3.35,
    maxHdr: 1.76,
  },
  alchemist_distillery_bench: {
    kind: 'alchemist_distillery_bench',
    label: 'Alchemist Distillery Bench',
    quarterTheme: 'Apothecary Quarter',
    footprintRadius: 1.55,
    approxWidth: 2.85,
    approxHeight: 2.55,
    maxHdr: 1.76,
  },
  starweaver_loom_frame: {
    kind: 'starweaver_loom_frame',
    label: 'Starweaver Loom Frame',
    quarterTheme: 'Sky-Citadel Gallery',
    footprintRadius: 1.65,
    approxWidth: 3.0,
    approxHeight: 3.55,
    maxHdr: 1.76,
  },
  void_transmuter_caldera: {
    kind: 'void_transmuter_caldera',
    label: 'Void Transmuter Caldera',
    quarterTheme: 'Hollow Crucible Annex',
    footprintRadius: 1.75,
    approxWidth: 3.25,
    approxHeight: 3.25,
    maxHdr: 1.78,
  },
};

export interface GuildWorkshopInstance {
  id: string;
  kind: GuildWorkshopKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  active?: boolean;
  workIntensity?: number; // optional 0..1 continuous crafting intensity
  snapIntensity?: boolean;
}

export interface GuildWorkshopsViewOptions {
  maxWorkshops?: number; // default 24, clamped [0, 64]
}

// ============================================================================
// 2. Internal Constants & Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly <= 0.65 linear luminance
const FORGE_SPARK_COUNT = 8;
const VAPOR_BUBBLE_COUNT = 6;
const VOID_MOTE_COUNT = 8;

const FORGE_MAX_HDR = 1.76;
const ALCHEMIST_MAX_HDR = 1.76;
const STARWEAVER_MAX_HDR = 1.76;
const VOID_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'runesmith_hearth_forge':
      return 0;
    case 'alchemist_distillery_bench':
      return 1;
    case 'starweaver_loom_frame':
      return 2;
    case 'void_transmuter_caldera':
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

function resolveTargetIntensity(entry: GuildWorkshopInstance): number {
  if (typeof entry.workIntensity === 'number' && Number.isFinite(entry.workIntensity)) {
    return clamp(entry.workIntensity, 0, 1);
  }
  if (typeof entry.active === 'boolean') {
    return entry.active ? 1.0 : 0.0;
  }
  return 1.0;
}

// ============================================================================
// 3. Material Palette (Rich Dark-Fantasy sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // Runesmith Hearth Forge
  smithyFlagstone: { base: [0.22, 0.21, 0.22], rim: [0.44, 0.42, 0.44], ao: 0.36, spec: 0.14, rimStr: 0.38 },
  basaltForge: { base: [0.2, 0.19, 0.22], rim: [0.44, 0.42, 0.48], ao: 0.34, spec: 0.2, rimStr: 0.42 },
  basaltAshlar: { base: [0.29, 0.27, 0.28], rim: [0.54, 0.5, 0.52], ao: 0.32, spec: 0.18, rimStr: 0.42 },
  basaltHood: { base: [0.24, 0.23, 0.25], rim: [0.5, 0.46, 0.5], ao: 0.32, spec: 0.18, rimStr: 0.44 },
  sootRecess: { base: [0.11, 0.1, 0.11], rim: [0.28, 0.22, 0.2], ao: 0.42, spec: 0.1, rimStr: 0.3 },
  ironForged: { base: [0.18, 0.19, 0.23], rim: [0.48, 0.52, 0.6], ao: 0.26, spec: 0.44, rimStr: 0.48 },
  anvilSteel: { base: [0.26, 0.28, 0.34], rim: [0.6, 0.66, 0.76], ao: 0.22, spec: 0.5, rimStr: 0.5 },
  oakAged: { base: [0.36, 0.23, 0.13], rim: [0.58, 0.39, 0.24], ao: 0.32, spec: 0.16, rimStr: 0.38 },
  oakDark: { base: [0.25, 0.16, 0.09], rim: [0.46, 0.3, 0.18], ao: 0.36, spec: 0.14, rimStr: 0.36 },
  bellowsLeather: { base: [0.42, 0.16, 0.12], rim: [0.64, 0.28, 0.22], ao: 0.34, spec: 0.18, rimStr: 0.4 },
  bronzeTuyere: { base: [0.66, 0.46, 0.2], rim: [0.86, 0.68, 0.38], ao: 0.22, spec: 0.48, rimStr: 0.44 },
  troughStone: { base: [0.25, 0.27, 0.29], rim: [0.46, 0.52, 0.56], ao: 0.32, spec: 0.18, rimStr: 0.42 },

  // Alchemist Distillery Bench
  walnutRich: { base: [0.32, 0.19, 0.11], rim: [0.54, 0.34, 0.21], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  walnutDeep: { base: [0.22, 0.13, 0.08], rim: [0.42, 0.26, 0.16], ao: 0.36, spec: 0.16, rimStr: 0.36 },
  brassBurnished: { base: [0.7, 0.54, 0.22], rim: [0.88, 0.74, 0.42], ao: 0.2, spec: 0.5, rimStr: 0.46 },
  brassAntique: { base: [0.54, 0.4, 0.17], rim: [0.76, 0.6, 0.32], ao: 0.24, spec: 0.44, rimStr: 0.44 },
  copperGleam: { base: [0.72, 0.38, 0.2], rim: [0.9, 0.58, 0.36], ao: 0.2, spec: 0.52, rimStr: 0.48 },
  copperPatina: { base: [0.52, 0.28, 0.16], rim: [0.74, 0.46, 0.3], ao: 0.26, spec: 0.42, rimStr: 0.44 },
  crockCobalt: { base: [0.22, 0.3, 0.46], rim: [0.46, 0.58, 0.76], ao: 0.3, spec: 0.28, rimStr: 0.42 },
  crockOchre: { base: [0.52, 0.37, 0.21], rim: [0.72, 0.56, 0.36], ao: 0.3, spec: 0.22, rimStr: 0.38 },
  crockSage: { base: [0.26, 0.38, 0.32], rim: [0.48, 0.62, 0.54], ao: 0.3, spec: 0.24, rimStr: 0.4 },
  graniteMortar: { base: [0.34, 0.35, 0.37], rim: [0.56, 0.58, 0.62], ao: 0.32, spec: 0.18, rimStr: 0.4 },
  crushedHerbs: { base: [0.22, 0.48, 0.25], rim: [0.42, 0.72, 0.44], ao: 0.28, spec: 0.12, rimStr: 0.36 },
  corkStopper: { base: [0.54, 0.4, 0.25], rim: [0.72, 0.56, 0.38], ao: 0.28, spec: 0.1, rimStr: 0.32 },
  parchmentLeaf: { base: [0.64, 0.58, 0.45], rim: [0.78, 0.72, 0.58], ao: 0.26, spec: 0.1, rimStr: 0.3 },

  // Starweaver Loom Frame
  marbleAlabaster: { base: [0.6, 0.63, 0.68], rim: [0.76, 0.8, 0.86], ao: 0.26, spec: 0.22, rimStr: 0.36 },
  marbleFluted: { base: [0.5, 0.54, 0.62], rim: [0.7, 0.74, 0.82], ao: 0.3, spec: 0.2, rimStr: 0.38 },
  ivoryPolished: { base: [0.66, 0.62, 0.54], rim: [0.8, 0.76, 0.68], ao: 0.24, spec: 0.24, rimStr: 0.36 },
  giltBronze: { base: [0.74, 0.57, 0.22], rim: [0.88, 0.74, 0.4], ao: 0.2, spec: 0.5, rimStr: 0.46 },
  silkIndigo: { base: [0.16, 0.2, 0.46], rim: [0.38, 0.46, 0.78], ao: 0.28, spec: 0.24, rimStr: 0.44 },
  silkCyan: { base: [0.18, 0.52, 0.64], rim: [0.42, 0.78, 0.88], ao: 0.26, spec: 0.26, rimStr: 0.44 },
  silkSaffron: { base: [0.68, 0.48, 0.16], rim: [0.86, 0.68, 0.32], ao: 0.26, spec: 0.22, rimStr: 0.42 },

  // Void Transmuter Caldera
  obsidianPitch: { base: [0.11, 0.09, 0.17], rim: [0.4, 0.32, 0.64], ao: 0.3, spec: 0.38, rimStr: 0.52 },
  obsidianPlinth: { base: [0.17, 0.15, 0.23], rim: [0.42, 0.36, 0.58], ao: 0.32, spec: 0.28, rimStr: 0.48 },
  calderaGold: { base: [0.72, 0.55, 0.21], rim: [0.88, 0.74, 0.4], ao: 0.2, spec: 0.5, rimStr: 0.46 },
  astrolabeBrass: { base: [0.64, 0.49, 0.2], rim: [0.84, 0.68, 0.38], ao: 0.22, spec: 0.48, rimStr: 0.44 },
} as const satisfies Record<string, MatTone>;

// ============================================================================
// 4. Shared Scratch Objects & Architectural Vertex-Baker (Luma Guarded)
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
 * Hard isotropic linear luminance guard for ALL articulated / rotating non-emissive meshes:
 * Clamps every baked channel `<= GUILD_WORKSHOPS_MAX_VERT_COLOR` (0.90) AND enforces linear
 * luminance `0.2126*r + 0.7152*g + 0.0722*b <= maxLuma` (default `0.642`, strictly `< 0.65`)
 * on EVERY vertex regardless of local normal, so 3D rotation can NEVER push any world-upward
 * facet above 0.65 linear luminance.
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, GUILD_WORKSHOPS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, GUILD_WORKSHOPS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, GUILD_WORKSHOPS_MAX_VERT_COLOR) : 0;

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
 * Hard top-cap linear luminance & max vertex-color guard for static architectural meshes:
 * Clamps every baked channel `<= GUILD_WORKSHOPS_MAX_VERT_COLOR` (0.90), and for every vertex
 * with `ny > 0.5` enforces linear luminance `<= 0.642` (strictly `< 0.65`).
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, GUILD_WORKSHOPS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, GUILD_WORKSHOPS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, GUILD_WORKSHOPS_MAX_VERT_COLOR) : 0;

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
 * highlight into linear vertex colors, attenuating upward-facing rim lighting by
 * `(1 - ny * ny * 0.85)`, decoding sRGB->linear (`Math.pow(c, 2.2)`), clamping every channel
 * `<= GUILD_WORKSHOPS_MAX_VERT_COLOR` (0.90), and enforcing `luma <= 0.642` for `ny > 0.5`
 * (or every vertex when `isotropicGuard = true`).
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
  const metallicSpec = opts.metallicSpec ?? 0.18;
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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, GUILD_WORKSHOPS_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, GUILD_WORKSHOPS_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, GUILD_WORKSHOPS_MAX_VERT_COLOR);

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
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, GUILD_WORKSHOPS_MAX_VERT_COLOR);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, GUILD_WORKSHOPS_MAX_VERT_COLOR);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, GUILD_WORKSHOPS_MAX_VERT_COLOR);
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
 * Lofts an 8-edge chamfered architectural block/curb/slab/beam with beveled top and bottom lips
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
 * Sweeps a smooth circular or faceted tube along any 3D polyline using parallel-transport
 * frames (for copper swan-neck retorts, true 3D helical condenser coils, tuyere pipes, and arches).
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

    const rad =
      typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)];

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
 * Sweeps a beveled octagonal cross-section rib along any 3D polyline (for cathedral loom arches,
 * tripod legs, and inward-leaning obsidian focus talons).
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
      const refX = Math.abs(tx) < 0.85 ? 1 : 0;
      const refY = Math.abs(tx) < 0.85 ? 0 : 1;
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
 * Faceted beveled torus ring in XZ plane (for astrolabe focus rings, tripod rings, and collars).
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
 * Open-rimmed hollow concave bowl/basin/mortar (for Void Transmuter caldera basin & granite mortar).
 */
function buildRawOpenBowl(
  outerProfile: readonly (readonly [number, number])[], // [radius, y] bottom -> rim
  innerProfile: readonly (readonly [number, number])[], // [radius, y] rim -> floor
  sides: number,
  angleOffset = 0,
): THREE.BufferGeometry {
  const profile: [number, number][] = [];
  for (let i = 0; i < outerProfile.length; i++) {
    profile.push([outerProfile[i][0], outerProfile[i][1]]);
  }
  for (let i = 0; i < innerProfile.length; i++) {
    profile.push([innerProfile[i][0], innerProfile[i][1]]);
  }

  const pos: number[] = [];
  const idx: number[] = [];
  const nRings = profile.length;

  for (let r = 0; r < nRings; r++) {
    const rad = profile[r][0];
    const y = profile[r][1];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + angleOffset;
      pos.push(Math.sin(a) * rad, y, Math.cos(a) * rad);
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

  // Seal outer base
  const botC = pos.length / 3;
  pos.push(0, outerProfile[0][1], 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, sn, s);
  }

  // Seal inner cavity floor
  const inC = pos.length / 3;
  const lastRow = (nRings - 1) * sides;
  pos.push(0, innerProfile[innerProfile.length - 1][1], 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(inC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Faceted bipyramid crystal/prism/spark/mote.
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
 * Teardrop / pear-shaped beveled bellows paddle board extending along -X from hinge at x = 0.
 */
function buildRawBellowsPaddle(
  length: number,
  maxHalfZ: number,
  thickness: number,
): THREE.BufferGeometry {
  const halfT = thickness * 0.5;
  const bev = Math.min(halfT * 0.45, 0.014);
  const segs = 16;

  // Outline in XZ plane (hinge nozzle tip near x = 0, wide rounded tail at x = -length)
  const outline: [number, number][] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Map unit circle to teardrop: x in [-length, +0.02]
    const u = (ca + 1) * 0.5; // 0 at rear, 1 at nozzle tip
    const px = lerp(-length, 0.02, u);
    const widthProfile = Math.pow(Math.sin(clamp(u, 0.02, 0.98) * Math.PI), 0.55) * lerp(1.08, 0.28, u);
    const pz = sa * maxHalfZ * widthProfile;
    outline.push([px, pz]);
  }

  const levels: readonly [number, number][] = [
    [-halfT, 0.9],
    [-halfT + bev, 1.0],
    [halfT - bev, 1.0],
    [halfT, 0.9],
  ];

  const pos: number[] = [];
  const idx: number[] = [];
  const centerX = -length * 0.52;

  for (let r = 0; r < levels.length; r++) {
    const y = levels[r][0];
    const sc = levels[r][1];
    for (let s = 0; s < segs; s++) {
      const px = centerX + (outline[s][0] - centerX) * sc;
      const pz = outline[s][1] * sc;
      pos.push(px, y, pz);
    }
  }

  for (let r = 0; r < levels.length - 1; r++) {
    const rowA = r * segs;
    const rowB = (r + 1) * segs;
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const botC = pos.length / 3;
  pos.push(centerX, -halfT, 0);
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(botC, s, sn);
  }

  const topC = pos.length / 3;
  const lastRow = (levels.length - 1) * segs;
  pos.push(centerX, halfT, 0);
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(topC, lastRow + sn, lastRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped rectangular domed coal-ember or flat quench-water surface (pure `position + uv + normal`).
 */
function buildUvRectSurfaceGeo(
  width: number,
  depth: number,
  segsX = 14,
  segsZ = 12,
  domeHeight = 0,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = segsX + 1;

  for (let iz = 0; iz <= segsZ; iz++) {
    const v = iz / segsZ;
    const z = (v - 0.5) * depth;
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const x = (u - 0.5) * width;
      let y = 0;
      if (domeHeight > 0) {
        const edgeX = Math.sin(u * Math.PI);
        const edgeZ = Math.sin(v * Math.PI);
        const lump = 0.015 * Math.sin(u * TAU * 3.0) * Math.cos(v * TAU * 2.5);
        y = Math.max(0, edgeX * edgeZ * domeHeight + lump * edgeX * edgeZ);
      }
      pos.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iz = 0; iz < segsZ; iz++) {
    const rowA = iz * stride;
    const rowB = (iz + 1) * stride;
    for (let ix = 0; ix < segsX; ix++) {
      idx.push(rowA + ix, rowB + ix, rowA + ix + 1);
      idx.push(rowA + ix + 1, rowB + ix, rowB + ix + 1);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped circular pool / liquid void disk (pure `position + uv + normal`).
 */
function buildUvCircularPoolGeo(
  radius: number,
  radialSegs = 28,
  rings = 8,
  concaveDepth = 0.03,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  pos.push(0, -concaveDepth, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const f = r / rings;
    const y = -concaveDepth * (1 - f * f);
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(ca * radius * f, y, sa * radius * f);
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
 * UV-mapped compact sculpted 3D spirit-burner flame shell + crossed inner tongues
 * (pure `position + uv + normal`, WebGL2 safe).
 */
function buildUvSpiritFlameGeo(baseRadius: number, height: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  const sides = 16;
  const vSegs = 8;
  const stride = sides + 1;

  for (let r = 0; r <= vSegs; r++) {
    const v = r / vSegs;
    const bulge = Math.sin(Math.pow(v, 0.68) * Math.PI);
    const rad = Math.max(0.006, baseRadius * (0.22 * (1 - v) + 0.92 * bulge) * (1 - 0.52 * v * v));
    const y = v * height;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU + v * 0.6;
      const flute = 1 + 0.1 * Math.sin(u * TAU * 4.0 + v * 2.4);
      pos.push(Math.sin(a) * rad * flute, y, Math.cos(a) * rad * flute);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < vSegs; r++) {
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
 * Subdivided hanging Starweaver iridescent star-silk tapestry sheet
 * (`y = 0` bottom hem -> `y = height` top roller; `uv.y = 0` top -> `uv.y = 1` bottom;
 * pure `position + uv + normal`, WebGL2 safe).
 */
function buildUvStarSilkTapestryGeo(
  width: number,
  height: number,
  segsX = 20,
  segsY = 26,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = segsX + 1;

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const y = (1 - v) * height;
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const x = (u - 0.5) * width;
      // Subtle woven curvature across loom width
      const archZ = Math.sin(u * Math.PI) * 0.018 * Math.sin(v * Math.PI);
      pos.push(x, y, archZ);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segsY; iy++) {
    const rowA = iy * stride;
    const rowB = (iy + 1) * stride;
    for (let ix = 0; ix < segsX; ix++) {
      idx.push(rowA + ix, rowB + ix, rowA + ix + 1);
      idx.push(rowA + ix + 1, rowB + ix, rowB + ix + 1);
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

const WORKSHOP_UV_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Fresnel Glass Vessel Vertex Shader (pure position + uv + normal, WebGL2 safe)
const ALEMBIC_GLASS_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPos.xyz;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

// Fresnel Glass Cauldron / Decanter Shader (crystal-clear center + crisp rim highlights)
const ALEMBIC_GLASS_FRAG = /* glsl */ `
uniform vec3 uGlassTint;
uniform vec3 uRimColor;
uniform float uIntensity;
varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewPos;

void main() {
  vec3 n = normalize(vViewNormal);
  vec3 v = normalize(vViewPos);
  float ndv = abs(dot(n, v));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.2);
  float specBand = pow(clamp(dot(n, normalize(vec3(0.42, 0.72, 0.56))), 0.0, 1.0), 14.0);

  vec3 col = mix(uGlassTint, uRimColor, clamp(fresnel * 0.85 + specBand * 0.65, 0.0, 1.0));
  col *= (0.78 + 0.24 * clamp(uIntensity, 0.0, 1.0));
  col = min(col, vec3(1.8));

  float alpha = clamp(0.08 + fresnel * 0.54 + specBand * 0.28, 0.06, 0.68);
  gl_FragColor = vec4(col, alpha);
}
`;

// Glowing Runesmith Coal-Ember Trough Shader (synchronized with bellows pump surge, <= 1.76 HDR)
const FORGE_EMBER_TROUGH_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform float uBellowsSurge;
uniform vec3 uCoalColor;
uniform vec3 uEmberDeep;
uniform vec3 uEmberBright;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float edgeX = 1.0 - smoothstep(0.76, 1.0, abs(p.x));
  float edgeY = 1.0 - smoothstep(0.74, 1.0, abs(p.y));
  float edgeMask = edgeX * edgeY;

  float t = uTime * 2.2 + uPhase;
  float c1 = sin(p.x * 13.0 + sin(p.y * 9.5 + t * 0.35) * 1.4);
  float c2 = cos(p.y * 14.5 - cos(p.x * 10.5 - t * 0.3) * 1.3);
  float c3 = sin((p.x + p.y) * 18.0 + t * 0.6);
  float fissures = smoothstep(0.12, 0.88, 0.48 + 0.28 * c1 + 0.22 * c2 + 0.14 * c3);

  float k = clamp(uIntensity, 0.0, 1.0);
  float surge = clamp(uBellowsSurge, 0.0, 1.0);
  // Tuyere blast comes from left (-X) side of trough, brightening leftward hearth core on surge
  float blastZone = 1.0 - smoothstep(0.15, 1.25, length(vec2(p.x + 0.32, p.y * 1.1)));
  float heat = clamp(
    (0.24 + 0.76 * fissures) * (0.35 + 0.65 * edgeMask) * (0.28 + 0.62 * k + 0.28 * surge * k * (0.55 + 0.45 * blastZone)),
    0.0,
    1.0
  );

  vec3 col = mix(uCoalColor, uEmberDeep, smoothstep(0.08, 0.48, heat));
  col = mix(col, uEmberBright, smoothstep(0.46, 0.92, heat));
  col = min(col, vec3(1.8));

  gl_FragColor = vec4(col, 0.99);
}
`;

// Cool Dark-Teal Quench Water Shader (subtle thermal ripples inside open stone trough)
const QUENCH_WATER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform vec3 uDeepColor;
uniform vec3 uRippleColor;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float ripA = sin(r * 16.0 - uTime * 2.2 + uPhase) * 0.5 + 0.5;
  float ripB = cos(p.x * 11.0 + p.y * 9.0 + uTime * 1.5) * 0.5 + 0.5;
  float rimFoam = smoothstep(0.74, 0.98, max(abs(p.x), abs(p.y)));
  float spec = pow(ripA * 0.65 + ripB * 0.35, 2.2);

  vec3 col = mix(uDeepColor, uRippleColor, clamp(spec * 0.55 + rimFoam * 0.18, 0.0, 1.0));
  col = min(col, vec3(1.8));
  gl_FragColor = vec4(col, 0.92);
}
`;

// Compact Simmering Spirit-Burner Flame Shader (sapphire alcohol core -> amber-gold tip, <= 1.76 HDR)
const SPIRIT_FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform vec3 uBaseBlue;
uniform vec3 uMidGold;
uniform vec3 uTipAmber;
varying vec2 vUv;

void main() {
  float k = clamp(uIntensity, 0.0, 1.0);
  if (k < 0.02) discard;

  float t = uTime * 5.2 + uPhase;
  float waveA = sin(vUv.x * 25.1327 + vUv.y * 6.5 - t * 1.7);
  float waveB = cos(vUv.x * 18.8495 - vUv.y * 5.0 - t * 1.3);
  float flick = clamp(0.54 + 0.28 * waveA + 0.18 * waveB, 0.0, 1.0);

  float baseMask = smoothstep(0.0, 0.15, vUv.y);
  float tipCutoff = mix(0.45, 0.96, k);
  float tipMask = 1.0 - smoothstep(tipCutoff * 0.34, tipCutoff, vUv.y + (0.55 - flick) * 0.36);
  float shape = baseMask * tipMask * (0.42 + 0.58 * flick);
  if (shape < 0.05) discard;

  vec3 col = mix(uBaseBlue, uMidGold, smoothstep(0.18, 0.58, vUv.y));
  col = mix(col, uTipAmber, smoothstep(0.56, 0.94, vUv.y));
  col *= (0.7 + 0.34 * k) * (0.92 + 0.08 * sin(uTime * 9.0 + uPhase));
  col = min(col, vec3(1.8));

  gl_FragColor = vec4(col, clamp(shape * (0.58 + 0.32 * k), 0.0, 0.86));
}
`;

// Simmering Emerald / Amber Alembic Elixir Liquid Shader (swirling convection inside glass flask)
const ALEMBIC_ELIXIR_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform vec3 uDeepElixir;
uniform vec3 uBrightElixir;
varying vec2 vUv;

void main() {
  float k = clamp(uIntensity, 0.0, 1.0);
  float t = uTime * 2.4 + uPhase;
  float swirlA = sin(vUv.x * 18.8495 + vUv.y * 8.0 - t * 1.4);
  float swirlB = cos(vUv.x * 12.5664 - vUv.y * 6.5 + t * 1.1);
  float meniscus = smoothstep(0.74, 0.98, vUv.y);
  float boil = clamp(0.48 + 0.28 * swirlA + 0.24 * swirlB, 0.0, 1.0);

  vec3 col = mix(uDeepElixir, uBrightElixir, clamp(boil * 0.72 + meniscus * 0.42, 0.0, 1.0));
  col *= (0.48 + 0.56 * k);
  col = min(col, vec3(1.8));

  gl_FragColor = vec4(col, 0.95);
}
`;

// Vertex-Animated Iridescent Star-Silk Tapestry (pure position + uv + uniforms, WebGL2 safe)
const STAR_SILK_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
varying vec2 vUv;
varying float vWave;

void main() {
  vUv = uv;
  vec3 p = position;
  // Pinned smoothly at top warp roller (uv.y = 0) and bottom beam (uv.y = 1)
  float belly = sin(clamp(uv.y, 0.0, 1.0) * 3.14159265);
  float waveA = sin(uv.y * 4.5 - uTime * 2.2 + uPhase);
  float waveB = cos(uv.x * 6.28318 + uv.y * 3.2 - uTime * 1.5 + uPhase * 0.7) * 0.35;
  float amp = (0.045 + 0.028 * clamp(uIntensity, 0.0, 1.0)) * belly;
  p.z += (waveA + waveB) * amp;
  vWave = waveA * belly;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

// Midnight-Indigo Silk woven with Gold & Cyan Constellation Threads + Twinkling Starlight Nodes
const STAR_SILK_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform vec3 uSilkCore;
uniform vec3 uSilkSheen;
uniform vec3 uGoldThread;
uniform vec3 uCyanStar;
varying vec2 vUv;
varying float vWave;

float starNode(vec2 uv, vec2 c, float r) {
  float d = length(uv - c);
  float core = 1.0 - smoothstep(r * 0.18, r, d);
  float crossRay = (1.0 - smoothstep(0.004, 0.016, abs(uv.x - c.x))) * (1.0 - smoothstep(0.0, r * 2.2, abs(uv.y - c.y)))
                 + (1.0 - smoothstep(0.004, 0.016, abs(uv.y - c.y))) * (1.0 - smoothstep(0.0, r * 2.2, abs(uv.x - c.x)));
  return clamp(core + crossRay * 0.45, 0.0, 1.0);
}

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  float k = clamp(uIntensity, 0.0, 1.0);
  vec2 uv = vUv;

  // Woven deep midnight-indigo silk base with iridescent ripple sheen
  float weave = 0.94 + 0.06 * sin(uv.x * 84.0) * cos(uv.y * 96.0);
  float sheenMask = clamp(0.45 + 0.55 * sin(vWave * 2.4 + uv.x * 3.14159), 0.0, 1.0);
  vec3 col = mix(uSilkCore, uSilkSheen, sheenMask * 0.48) * weave * 0.58;

  // Ornate woven gilt border frame
  float edgeX = min(uv.x, 1.0 - uv.x);
  float edgeY = min(uv.y, 1.0 - uv.y);
  float outerBorder = 1.0 - smoothstep(0.032, 0.052, min(edgeX, edgeY));
  float innerFiligree = (1.0 - smoothstep(0.004, 0.011, abs(min(edgeX, edgeY) - 0.075)));
  float borderMask = clamp(outerBorder * 0.85 + innerFiligree * 0.65, 0.0, 1.0);

  // Celestial orbital astrolabe rings woven in center
  vec2 ctr = vec2(0.5, 0.48);
  vec2 dVec = (uv - ctr) * vec2(1.0, 1.05);
  float r = length(dVec);
  float ringA = 1.0 - smoothstep(0.005, 0.014, abs(r - 0.30));
  float ringB = 1.0 - smoothstep(0.004, 0.012, abs(r - 0.17));

  // Constellation line segments connecting 7 star nodes
  vec2 s0 = vec2(0.50, 0.22);
  vec2 s1 = vec2(0.32, 0.36);
  vec2 s2 = vec2(0.68, 0.34);
  vec2 s3 = vec2(0.50, 0.48);
  vec2 s4 = vec2(0.28, 0.64);
  vec2 s5 = vec2(0.72, 0.62);
  vec2 s6 = vec2(0.50, 0.76);

  float minLine = min(segDist(uv, s0, s1), segDist(uv, s0, s2));
  minLine = min(minLine, min(segDist(uv, s1, s3), segDist(uv, s2, s3)));
  minLine = min(minLine, min(segDist(uv, s3, s4), segDist(uv, s3, s5)));
  minLine = min(minLine, min(segDist(uv, s4, s6), segDist(uv, s5, s6)));
  float constLines = 1.0 - smoothstep(0.003, 0.011, minLine);

  // Shimmer wave sweeping along golden & cyan threads
  float threadPulse = 0.72 + 0.28 * sin(uTime * 2.6 - uv.y * 5.2 + uPhase);
  float goldThreads = clamp(borderMask * 0.8 + (ringA + ringB) * 0.85, 0.0, 1.0);
  float cyanThreads = clamp(constLines * 0.95, 0.0, 1.0);

  // Twinkling constellation starlight nodes
  float tw0 = 0.68 + 0.32 * sin(uTime * 3.4 + uPhase);
  float tw1 = 0.68 + 0.32 * sin(uTime * 4.1 + uPhase + 1.3);
  float tw2 = 0.68 + 0.32 * sin(uTime * 3.8 + uPhase + 2.6);
  float stars = 0.0;
  stars += starNode(uv, s0, 0.032) * tw0;
  stars += starNode(uv, s1, 0.026) * tw1;
  stars += starNode(uv, s2, 0.026) * tw2;
  stars += starNode(uv, s3, 0.038) * (0.75 + 0.25 * sin(uTime * 2.8 + uPhase));
  stars += starNode(uv, s4, 0.026) * tw2;
  stars += starNode(uv, s5, 0.026) * tw1;
  stars += starNode(uv, s6, 0.032) * tw0;
  stars = clamp(stars, 0.0, 1.0);

  float lumScale = 0.44 + 0.56 * k;
  col = mix(col, uGoldThread * threadPulse, goldThreads * 0.86);
  col += uCyanStar * cyanThreads * 0.58 * lumScale * threadPulse;
  col += mix(uCyanStar, uGoldThread, 0.35) * stars * (0.72 + 0.42 * k);
  col = min(col, vec3(1.8));

  gl_FragColor = vec4(col, 0.97);
}
`;

// Churning Dark-Core + Amethyst/Gold Liquid Void Pool Shader (<= 1.78 HDR)
const VOID_POOL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uIntensity;
uniform vec3 uVoidCore;
uniform vec3 uAmethystFlow;
uniform vec3 uGoldFilament;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float k = clamp(uIntensity, 0.0, 1.0);
  float ang = atan(p.y, p.x);
  float t = uTime * (0.65 + 0.85 * k) + uPhase;

  // Dual counter-swirling vortex arms
  float spiralA = sin(ang * 4.0 + r * 7.5 - t * 1.9 + sin(r * 5.0 - t) * 0.8);
  float spiralB = cos(ang * 3.0 - r * 9.0 + t * 1.4);
  float ribbon = smoothstep(0.18, 0.92, 0.5 + 0.32 * spiralA + 0.22 * spiralB);

  // Fine molten transmutation gold filaments riding vortex crests
  float goldArc = pow(smoothstep(0.55, 0.98, 0.5 + 0.38 * sin(ang * 6.0 + r * 11.0 - t * 2.4) + 0.14 * spiralB), 2.2);
  float outerRuneRing = (1.0 - smoothstep(0.025, 0.085, abs(r - 0.82))) * (0.65 + 0.35 * sin(ang * 8.0 + t));
  float abyssCore = 1.0 - smoothstep(0.08, 0.42, r);
  float rimGlow = smoothstep(0.72, 0.98, r);

  float energy = (0.36 + 0.68 * k);
  vec3 col = uVoidCore;
  col = mix(col, uAmethystFlow * energy, clamp((ribbon * 0.72 + rimGlow * 0.38) * (1.0 - abyssCore * 0.72), 0.0, 1.0));
  col = mix(col, uGoldFilament * energy, clamp((goldArc * 0.78 + outerRuneRing * 0.82) * (0.35 + 0.65 * k), 0.0, 1.0));
  // Preserve unmistakable dark abyssal vortex eye in the center
  col = mix(col, uVoidCore * 0.65, abyssCore * 0.65);
  col = min(col, vec3(1.8));

  float edgeAlpha = 1.0 - smoothstep(0.95, 1.0, r);
  gl_FragColor = vec4(col, clamp(edgeAlpha * 0.98, 0.0, 0.98));
}
`;

// ============================================================================
// 7. Shared Workshop Geometry Builders (4 Sculpted Master Guild Workshops)
// ============================================================================

interface RunesmithForgeGeos {
  staticBody: THREE.BufferGeometry;
  anvilRuneGlow: THREE.BufferGeometry;
  emberTroughGeo: THREE.BufferGeometry;
  quenchWaterGeo: THREE.BufferGeometry;
  bellowsUpperStatic: THREE.BufferGeometry;
  bellowsLowerStatic: THREE.BufferGeometry;
  bellowsPleatsStatic: THREE.BufferGeometry;
  forgeSparkGeo: THREE.BufferGeometry;
}

interface AlchemistDistilleryGeos {
  staticBody: THREE.BufferGeometry;
  elixirEmissivePhials: THREE.BufferGeometry;
  amberPhialsGlow: THREE.BufferGeometry;
  rubyPhialsGlow: THREE.BufferGeometry;
  primaryGlassShell: THREE.BufferGeometry;
  coolingJacketGlass: THREE.BufferGeometry;
  decanterGlassShell: THREE.BufferGeometry;
  primaryElixirGeo: THREE.BufferGeometry;
  decanterElixirGeo: THREE.BufferGeometry;
  spiritFlameGeo: THREE.BufferGeometry;
  vaporBubbleGeo: THREE.BufferGeometry;
}

interface StarweaverLoomGeos {
  staticBody: THREE.BufferGeometry;
  keystoneGlow: THREE.BufferGeometry;
  spindleStatic: THREE.BufferGeometry;
  spindleStarGlow: THREE.BufferGeometry;
  shuttleStatic: THREE.BufferGeometry;
  shuttleCoreGlow: THREE.BufferGeometry;
  tapestryGeo: THREE.BufferGeometry;
}

interface VoidCalderaGeos {
  staticBody: THREE.BufferGeometry;
  basinSigilGlow: THREE.BufferGeometry;
  voidPoolGeo: THREE.BufferGeometry;
  astrolabeOuterStatic: THREE.BufferGeometry;
  astrolabeOuterGlow: THREE.BufferGeometry;
  astrolabeInnerStatic: THREE.BufferGeometry;
  astrolabeInnerGlow: THREE.BufferGeometry;
  catalystFrameStatic: THREE.BufferGeometry;
  catalystPrismGlow: THREE.BufferGeometry;
  voidMoteGeo: THREE.BufferGeometry;
}

interface SharedGuildWorkshopsGeos {
  forge: RunesmithForgeGeos;
  alchemist: AlchemistDistilleryGeos;
  starweaver: StarweaverLoomGeos;
  voidCaldera: VoidCalderaGeos;
}

/**
 * 1. Runesmith Hearth Forge (`runesmith_hearth_forge`, ~3.15m W x 3.35m H, minY = 0.000)
 */
function buildRunesmithForgeGeos(): RunesmithForgeGeos {
  const parts: THREE.BufferGeometry[] = [];
  const runeGlowParts: THREE.BufferGeometry[] = [];

  // A. Grounded Smithy Flagstone Apron (`minY = 0.000..0.05m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(3.04, 0.05, 1.94, 0.025, { topTaperX: 0.98, topTaperZ: 0.97 }),
    TONE.smithyFlagstone,
    0,
    0,
    -0.06,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // B. Stepped Dark-Basalt Forge Plinth (`x = -0.35, z = -0.25, minY = 0.000..0.98m`)
  const fx = -0.35;
  const fz = -0.25;

  // Tier 1 heavy basalt foundation (`minY = 0.000..0.28m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.48, 0.28, 1.24, 0.04, { topTaperX: 0.96, topTaperZ: 0.96 }),
    TONE.basaltForge,
    fx,
    0,
    fz,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  // Tier 2 main masonry hearth body (`y = 0.26..0.90m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.32, 0.64, 1.08, 0.036, { topTaperX: 0.98, topTaperZ: 0.98 }),
    TONE.basaltAshlar,
    fx,
    0.26,
    fz,
  );
  // Corner stone quoins & forged-iron corner bindings
  const quoinOffsets: readonly [number, number][] = [
    [-0.64, 0.5],
    [0.64, 0.5],
    [-0.64, -0.5],
    [0.64, -0.5],
  ];
  for (let i = 0; i < quoinOffsets.length; i++) {
    const qx = fx + quoinOffsets[i][0];
    const qz = fz + quoinOffsets[i][1];
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.16, 0.66, 0.16, 0.022),
      TONE.basaltForge,
      qx,
      0.24,
      qz,
    );
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.18, 0.06, 0.18, 0.012),
      TONE.ironForged,
      qx,
      0.56,
      qz,
    );
  }
  // Front ash-cleanout recess + forged-iron grate bars (`z = fz + 0.52`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.56, 0.36, 0.12, 0.02),
    TONE.sootRecess,
    fx,
    0.26,
    fz + 0.5,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.68, 0.08, 0.14, 0.018),
    TONE.basaltForge,
    fx,
    0.61,
    fz + 0.52,
  );
  for (let b = -2; b <= 2; b++) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.28, rx: 0.014 },
          { y: 0.6, rx: 0.014 },
        ],
        6,
      ),
      TONE.ironForged,
      fx + b * 0.1,
      0,
      fz + 0.56,
    );
  }
  // Heavy beveled basalt cornice shelf (`y = 0.88..0.98m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.46, 0.1, 1.2, 0.028, { bottomTaperX: 0.94, bottomTaperZ: 0.94 }),
    TONE.basaltForge,
    fx,
    0.88,
    fz,
  );

  // C. Truly Open-Rimmed Recessed Coal-Ember Trough (`y = 0.96..1.14m`, cavity open at top!)
  // Inner recessed refractory floor at y = 0.90..0.96
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.92, 0.06, 0.72, 0.012),
    TONE.sootRecess,
    fx,
    0.9,
    fz,
  );
  // 4 thick chamfered dark-basalt curb walls around open ember cavity (`x = fx +- 0.44, z = fz +- 0.35`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.36, 0.18, 0.2, 0.024),
    TONE.basaltAshlar,
    fx,
    0.96,
    fz + 0.44,
  ); // front curb
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.36, 0.22, 0.22, 0.024),
    TONE.basaltAshlar,
    fx,
    0.96,
    fz - 0.44,
  ); // back curb
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.22, 0.18, 0.72, 0.022),
    TONE.basaltAshlar,
    fx - 0.56,
    0.96,
    fz,
  ); // left curb (tuyere side)
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.22, 0.18, 0.72, 0.022),
    TONE.basaltAshlar,
    fx + 0.56,
    0.96,
    fz,
  ); // right curb
  // Iron rim guard rail along front curb
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.38, 0.036, 0.05, 0.01),
    TONE.ironForged,
    fx,
    1.13,
    fz + 0.51,
  );

  // Sculpted glowing dark charcoal chunks + red-hot iron ingot perched along coal trough
  const coalSpecs: readonly [number, number, number, number][] = [
    [-0.24, 0.99, -0.06, 0.09],
    [0.06, 1.0, 0.08, 0.085],
    [0.24, 0.98, -0.1, 0.08],
    [-0.1, 1.01, 0.14, 0.075],
    [0.18, 0.99, 0.12, 0.07],
    [-0.3, 0.98, 0.11, 0.07],
  ];
  for (let i = 0; i < coalSpecs.length; i++) {
    const cs = coalSpecs[i];
    placeTonePart(
      parts,
      buildRawBipyramid(cs[3], cs[3] * 0.82, cs[3] * 0.55, cs[3] * 0.32, 7),
      TONE.sootRecess,
      fx + cs[0],
      cs[1],
      fz + cs[2],
      0.18 * i,
      0.7 * i,
      0.12 * i,
    );
  }
  // Glowing forging iron billet resting diagonally into the coals
  placeLuminousPart(
    runeGlowParts,
    buildRawChamferedBlock(0.32, 0.042, 0.068, 0.012),
    [0.88, 0.52, 0.16],
    [0.8, 0.24, 0.06],
    fx + 0.16,
    1.04,
    fz + 0.14,
    0.08,
    -0.42,
    -0.22,
  );

  // D. Vaulted Stone Forge Hood & Riveted Forged-Iron Chimney Flue (`y = 1.10..3.34m`)
  // Rear stone fireback wall (`z = fz - 0.45`, `y = 1.12..1.76m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.3, 0.68, 0.2, 0.026),
    TONE.basaltHood,
    fx,
    1.12,
    fz - 0.45,
  );
  // Twin side stone corbel piers supporting the vaulted hood (front stays wide open!)
  for (const side of [-1, 1]) {
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.22, 0.72, 0.56, 0.024, { topTaperZ: 1.18, topOffsetZ: 0.08 }),
      TONE.basaltForge,
      fx + side * 0.56,
      1.1,
      fz - 0.22,
    );
    // Forged-iron decorative front bracket scroll supporting hood overhang
    placeTonePart(
      parts,
      buildRawSweptRib(
        [
          [fx + side * 0.58, 1.14, fz + 0.04],
          [fx + side * 0.58, 1.44, fz + 0.2],
          [fx + side * 0.58, 1.72, fz + 0.46],
        ],
        [0.036, 0.032, 0.038],
        [0.036, 0.032, 0.038],
      ),
      TONE.ironForged,
    );
  }

  // Vaulted tapered stone forge hood (`y = 1.72..2.44m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.44, 0.16, 1.14, 0.028, { topTaperX: 0.96, topTaperZ: 0.95 }),
    TONE.basaltForge,
    fx,
    1.72,
    fz - 0.02,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.36, 0.58, 1.06, 0.04, {
      topTaperX: 0.46,
      topTaperZ: 0.52,
      topOffsetZ: -0.14,
    }),
    TONE.basaltHood,
    fx,
    1.86,
    fz - 0.04,
  );
  // Forged-iron riveted hood lintel & vertical strapping ribs
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.48, 0.075, 0.08, 0.016),
    TONE.ironForged,
    fx,
    1.75,
    fz + 0.54,
  );
  // Proud warm-gold runesmith emblem inlaid on hood front lintel (`+Z` face)
  placeLuminousPart(
    runeGlowParts,
    buildRawBipyramid(0.085, 0.022, 0.075, 0.075, 4),
    [0.88, 0.72, 0.28],
    [0.78, 0.44, 0.12],
    fx,
    1.79,
    fz + 0.59,
  );
  for (const s of [-0.24, 0.24]) {
    placeLuminousPart(
      runeGlowParts,
      buildRawChamferedBlock(0.12, 0.026, 0.018, 0.005),
      [0.86, 0.68, 0.24],
      [0.74, 0.4, 0.1],
      fx + s,
      1.775,
      fz + 0.588,
    );
  }

  // Riveted forged-iron octagonal chimney flue rising cleanly to `y = 3.34m`
  const flueZ = fz - 0.18;
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 2.38, rx: 0.36, rz: 0.34 },
        { y: 2.48, rx: 0.31, rz: 0.3 },
        { y: 2.86, rx: 0.27, rz: 0.26 },
        { y: 3.16, rx: 0.26, rz: 0.25 },
        { y: 3.22, rx: 0.3, rz: 0.29 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.ironForged,
    fx,
    0,
    flueZ,
  );
  // Riveted iron chimney collar bands
  for (const cy of [2.46, 2.78, 3.1]) {
    placeTonePart(
      parts,
      buildRawFacetedRing(0.285, 0.024, 6, 8, 1.25),
      TONE.anvilSteel,
      fx,
      cy,
      flueZ,
      0,
      Math.PI / 8,
    );
  }
  // 4 forged chimney rain-cap struts + flared octagonal rain-cap hood (`y = 3.24..3.34m`)
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * TAU + Math.PI / 4;
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 3.18, rx: 0.018 },
          { y: 3.3, rx: 0.016 },
        ],
        6,
      ),
      TONE.ironForged,
      fx + Math.cos(ang) * 0.23,
      0,
      flueZ + Math.sin(ang) * 0.23,
    );
  }
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 3.27, rx: 0.4, rz: 0.38 },
        { y: 3.31, rx: 0.32, rz: 0.3 },
        { y: 3.34, rx: 0.08, rz: 0.08 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.ironForged,
    fx,
    0,
    flueZ,
  );

  // E. Grounded Bellows Masonry Stand & Bronze Tuyere Nozzle (`x = -1.25, z = -0.25`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.54, 0.72, 0.56, 0.03, { topTaperX: 0.88, topTaperZ: 0.88 }),
    TONE.basaltForge,
    -1.26,
    0,
    fz,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  // Twin iron bellows pivot yoke brackets rising from stand to `y = 0.88m`
  for (const sz of [-0.14, 0.14]) {
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.08, 0.24, 0.06, 0.012),
      TONE.ironForged,
      -1.06,
      0.68,
      fz + sz,
    );
  }
  // Bronze tuyere nozzle pipe feeding cleanly from bellows hinge (`x = -1.04`) into hearth (`x = -0.78`)
  placeTonePart(
    parts,
    buildRawCurvedTube(
      [
        [-1.06, 0.86, fz],
        [-0.94, 0.88, fz],
        [-0.82, 0.96, fz],
        [-0.72, 1.0, fz],
      ],
      [0.056, 0.048, 0.042, 0.034],
      10,
    ),
    TONE.bronzeTuyere,
  );
  // Bronze tuyere flange collar against forge stone wall
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -0.025, rx: 0.082 },
        { y: 0.025, rx: 0.082 },
      ],
      10,
    ),
    TONE.bronzeTuyere,
    -0.91,
    0.91,
    fz,
    0,
    0,
    Math.PI * 0.5,
  );

  // F. Beveled Dwarven Runic Anvil & Banded Oak Pedestal (`x = +0.78, z = +0.34, minY = 0.000`)
  const ax = 0.78;
  const az = 0.34;
  // Grounded octagonal oak anvil stump (`minY = 0.000..0.54m`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.32, rz: 0.28 },
        { y: 0.08, rx: 0.29, rz: 0.25 },
        { y: 0.5, rx: 0.27, rz: 0.23 },
        { y: 0.54, rx: 0.29, rz: 0.25 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.oakAged,
    ax,
    0,
    az,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  // 2 forged-iron stump hoops
  for (const hy of [0.16, 0.44]) {
    placeTonePart(
      parts,
      buildRawFacetedRing(0.285, 0.02, 6, 8, 1.35),
      TONE.ironForged,
      ax,
      hy,
      az,
      0,
      Math.PI / 8,
      0,
      1.0,
      1.0,
      0.88,
    );
  }
  // Heavy angular dwarven horned anvil (`y = 0.54..0.98m`)
  // Stepped anvil foot
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.56, 0.1, 0.32, 0.022, { topTaperX: 0.84, topTaperZ: 0.82 }),
    TONE.anvilSteel,
    ax,
    0.54,
    az,
  );
  // Sculpted pinched anvil waist
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.38, 0.2, 0.22, 0.022, {
      bottomTaperX: 1.06,
      topTaperX: 1.14,
      topTaperZ: 1.08,
    }),
    TONE.ironForged,
    ax,
    0.63,
    az,
  );
  // Broad beveled dwarven anvil face (`y = 0.82..0.98m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.64, 0.16, 0.27, 0.022, { bottomTaperX: 0.88, bottomTaperZ: 0.88 }),
    TONE.anvilSteel,
    ax - 0.04,
    0.82,
    az,
  );
  // Tapered conical dwarven bick/horn pointing cleanly toward +X
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.095, rz: 0.11 },
        { y: 0.14, rx: 0.068, rz: 0.075 },
        { y: 0.28, rx: 0.032, rz: 0.036 },
        { y: 0.36, rx: 0.012, rz: 0.012 },
      ],
      8,
    ),
    TONE.anvilSteel,
    ax + 0.24,
    0.9,
    az,
    0,
    0,
    -Math.PI * 0.5,
  );
  // Proud warm-gold dwarven rune inlays (`+0.015m` proud on front & back of anvil waist!)
  for (const sideZ of [-1, 1]) {
    const rzPos = az + sideZ * 0.125;
    placeLuminousPart(
      runeGlowParts,
      buildRawBipyramid(0.046, 0.014, 0.068, 0.068, 4),
      [0.88, 0.72, 0.28],
      [0.78, 0.46, 0.12],
      ax,
      0.73,
      rzPos,
    );
    for (const sx of [-0.11, 0.11]) {
      placeLuminousPart(
        runeGlowParts,
        buildRawChamferedBlock(0.024, 0.1, 0.016, 0.004),
        [0.86, 0.68, 0.24],
        [0.74, 0.42, 0.1],
        ax + sx,
        0.68,
        rzPos,
      );
    }
  }
  // Resting forged smithing hammer angled on top of the anvil face (`y = 0.98..1.10m`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.016 },
        { y: 0.14, rx: 0.019 },
      ],
      8,
    ),
    TONE.oakDark,
    ax - 0.04,
    1.01,
    az + 0.02,
    0.05,
    0.35,
    Math.PI * 0.48,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.11, 0.085, 0.17, 0.016, { topTaperZ: 0.86 }),
    TONE.anvilSteel,
    ax - 0.17,
    0.98,
    az - 0.03,
    0,
    0.35,
    0,
  );

  // G. Open-Rimmed Quench Water-Trough & Tongs Rack (`x = +1.16, z = -0.34, minY = 0.000`)
  const qx = 1.16;
  const qz = -0.34;
  // Grounded stone trough feet (`minY = 0.000..0.16m`)
  for (const dx of [-0.22, 0.22]) {
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.14, 0.18, 0.46, 0.018),
      TONE.basaltForge,
      qx + dx,
      0,
      qz,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
  }
  // Trough bottom floor (`y = 0.16..0.38m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.64, 0.22, 0.52, 0.022),
    TONE.troughStone,
    qx,
    0.16,
    qz,
  );
  // 4 truly open-rimmed stone trough walls (`y = 0.36..0.74m`, interior cavity open at top!)
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.64, 0.38, 0.08, 0.016),
    TONE.troughStone,
    qx,
    0.36,
    qz + 0.22,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.64, 0.38, 0.08, 0.016),
    TONE.troughStone,
    qx,
    0.36,
    qz - 0.22,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.08, 0.38, 0.38, 0.016),
    TONE.troughStone,
    qx - 0.28,
    0.36,
    qz,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.08, 0.38, 0.38, 0.016),
    TONE.troughStone,
    qx + 0.28,
    0.36,
    qz,
  );
  // Iron reinforcement bands hugging trough exterior
  for (const by of [0.34, 0.62]) {
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.67, 0.045, 0.03, 0.008),
      TONE.ironForged,
      qx,
      by,
      qz + 0.255,
    );
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.67, 0.045, 0.03, 0.008),
      TONE.ironForged,
      qx,
      by,
      qz - 0.255,
    );
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.03, 0.045, 0.54, 0.008),
      TONE.ironForged,
      qx - 0.315,
      by,
      qz,
    );
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.03, 0.045, 0.54, 0.008),
      TONE.ironForged,
      qx + 0.315,
      by,
      qz,
    );
  }

  // Wrought-iron tongs & hardy-tool rack behind trough (`x = +1.18, z = -0.78, minY = 0.000..1.20m`)
  for (const rx of [0.92, 1.44]) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.055 },
          { y: 0.08, rx: 0.03 },
          { y: 1.14, rx: 0.022 },
          { y: 1.2, rx: 0.034 },
        ],
        8,
      ),
      TONE.ironForged,
      rx,
      0,
      -0.78,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
  }
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.58, 0.05, 0.05, 0.01),
    TONE.ironForged,
    1.18,
    1.08,
    -0.78,
  );
  // Hanging forged blacksmith tongs & poker (3 tools hanging from crossbar)
  for (let t = 0; t < 3; t++) {
    const tx = 1.03 + t * 0.15;
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.44, rx: 0.012 },
          { y: 0.92, rx: 0.015 },
          { y: 1.08, rx: 0.024 },
        ],
        6,
      ),
      TONE.anvilSteel,
      tx - 0.016,
      0,
      -0.74,
      0,
      0,
      0.04,
    );
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.44, rx: 0.012 },
          { y: 0.92, rx: 0.015 },
          { y: 1.08, rx: 0.024 },
        ],
        6,
      ),
      TONE.anvilSteel,
      tx + 0.016,
      0,
      -0.74,
      0,
      0,
      -0.04,
    );
  }

  // H. Articulated Bellows Upper Board, Lower Board & Pleated Leather Chamber
  // CRITICAL: isotropicGuard = true so NO rotating/tilting facet can ever exceed 0.642 linear luma!
  const upperParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    upperParts,
    buildRawBellowsPaddle(0.54, 0.22, 0.036),
    TONE.oakAged,
    0,
    0.018,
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
  // Brass trim spine & rocker handle on upper bellows board
  placeTonePart(
    upperParts,
    buildRawChamferedBlock(0.46, 0.022, 0.055, 0.008),
    TONE.bronzeTuyere,
    -0.28,
    0.032,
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
    upperParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.02 },
        { y: 0.16, rx: 0.016 },
        { y: 0.19, rx: 0.028 },
      ],
      8,
    ),
    TONE.oakDark,
    -0.53,
    0.02,
    0,
    0,
    0,
    Math.PI * 0.42,
    1,
    1,
    1,
    false,
    true,
  );

  const lowerParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    lowerParts,
    buildRawBellowsPaddle(0.54, 0.22, 0.036),
    TONE.oakDark,
    0,
    -0.018,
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
    lowerParts,
    buildRawChamferedBlock(0.42, 0.02, 0.05, 0.007),
    TONE.bronzeTuyere,
    -0.26,
    -0.044,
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

  const pleatParts: THREE.BufferGeometry[] = [];
  // 4 stacked crimson-brown accordion leather pleats spanning between upper & lower boards
  for (let p = 0; p < 4; p++) {
    const py = -0.09 + p * 0.06;
    const bulge = p % 2 === 0 ? 1.0 : 0.88;
    placeTonePart(
      pleatParts,
      buildRawBellowsPaddle(0.48 * bulge, 0.195 * bulge, 0.058),
      TONE.bellowsLeather,
      -0.02,
      py,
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

  return {
    staticBody: mergeSculptedGeos(parts, true, false),
    anvilRuneGlow: mergeSculptedGeos(runeGlowParts, false),
    emberTroughGeo: buildUvRectSurfaceGeo(0.9, 0.7, 14, 12, 0.14),
    quenchWaterGeo: buildUvRectSurfaceGeo(0.48, 0.36, 10, 8, 0),
    bellowsUpperStatic: mergeSculptedGeos(upperParts, true, true),
    bellowsLowerStatic: mergeSculptedGeos(lowerParts, true, true),
    bellowsPleatsStatic: mergeSculptedGeos(pleatParts, true, true),
    forgeSparkGeo: bakeLuminousGeo(
      buildRawBipyramid(0.022, 0.022, 0.044, 0.024, 6),
      [0.9, 0.82, 0.38],
      [0.86, 0.38, 0.1],
    ),
  };
}

/**
 * 2. Alchemist Distillery Bench (`alchemist_distillery_bench`, ~2.85m W x 2.55m H, minY = 0.000)
 */
function buildAlchemistDistilleryGeos(): AlchemistDistilleryGeos {
  const parts: THREE.BufferGeometry[] = [];
  const emeraldGlowParts: THREE.BufferGeometry[] = [];
  const amberGlowParts: THREE.BufferGeometry[] = [];
  const rubyGlowParts: THREE.BufferGeometry[] = [];

  // A. Carved Walnut-and-Brass Apothecary Table (`minY = 0.000`, `y = 0..0.96m`)
  // 4 stout turned walnut legs with brass foot ferrules seated flush at y = 0.000
  const legPositions: readonly [number, number][] = [
    [-1.18, 0.5],
    [1.18, 0.5],
    [-1.18, -0.5],
    [1.18, -0.5],
  ];
  for (let i = 0; i < legPositions.length; i++) {
    const [lx, lz] = legPositions[i];
    // Brass foot ferrule (`minY = 0.000..0.10m`)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.088 },
          { y: 0.04, rx: 0.078 },
          { y: 0.1, rx: 0.062 },
        ],
        10,
      ),
      TONE.brassBurnished,
      lx,
      0,
      lz,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Turned baluster walnut leg (`y = 0.10..0.90m`)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.1, rx: 0.06 },
          { y: 0.24, rx: 0.072 },
          { y: 0.32, rx: 0.056 },
          { y: 0.52, rx: 0.078 },
          { y: 0.68, rx: 0.058 },
          { y: 0.74, rx: 0.074 },
          { y: 0.9, rx: 0.074 },
        ],
        10,
      ),
      TONE.walnutRich,
      lx,
      0,
      lz,
    );
  }

  // Lower reagent shelf & cross-stretchers (`y = 0.22..0.28m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(2.44, 0.055, 1.04, 0.018),
    TONE.walnutDeep,
    0,
    0.22,
    0,
  );
  // 5 glazed stoneware reagent crocks & carboys on lower shelf (`y = 0.275..0.64m`)
  const crockDefs: readonly [number, number, number, number, MatTone][] = [
    [-0.86, -0.1, 0.13, 0.34, TONE.crockCobalt],
    [-0.52, 0.16, 0.11, 0.28, TONE.crockOchre],
    [-0.08, -0.14, 0.14, 0.36, TONE.crockSage],
    [0.44, 0.12, 0.12, 0.3, TONE.crockCobalt],
    [0.86, -0.06, 0.13, 0.34, TONE.crockOchre],
  ];
  for (let i = 0; i < crockDefs.length; i++) {
    const [cx, cz, cr, ch, tone] = crockDefs[i];
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: cr * 0.76 },
          { y: ch * 0.42, rx: cr },
          { y: ch * 0.76, rx: cr * 0.84 },
          { y: ch * 0.88, rx: cr * 0.46 },
          { y: ch, rx: cr * 0.54 },
        ],
        12,
      ),
      tone,
      cx,
      0.275,
      cz,
    );
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: cr * 0.38 },
          { y: 0.05, rx: cr * 0.42 },
        ],
        8,
      ),
      TONE.corkStopper,
      cx,
      0.275 + ch - 0.01,
      cz,
    );
  }

  // Carved walnut table apron + 3 brass-trimmed apothecary drawers (`y = 0.72..0.90m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(2.48, 0.18, 1.08, 0.022),
    TONE.walnutDeep,
    0,
    0.72,
    0,
  );
  for (let d = -1; d <= 1; d++) {
    const dx = d * 0.74;
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.64, 0.13, 0.04, 0.01),
      TONE.walnutRich,
      dx,
      0.745,
      0.545,
    );
    // Brass drawer trim frame & ring-pull
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.58, 0.018, 0.02, 0.005),
      TONE.brassBurnished,
      dx,
      0.86,
      0.562,
    );
    placeTonePart(
      parts,
      buildRawFacetedRing(0.032, 0.009, 6, 10, 1.0),
      TONE.brassBurnished,
      dx,
      0.795,
      0.578,
      Math.PI * 0.5,
    );
  }

  // Beveled walnut worktop slab (`y = 0.90..0.96m`, width 2.70m, depth 1.24m)
  placeTonePart(
    parts,
    buildRawChamferedBlock(2.7, 0.065, 1.24, 0.024, { bottomTaperX: 0.97, bottomTaperZ: 0.96 }),
    TONE.walnutRich,
    0,
    0.898,
    0,
  );
  // Brass corner brackets & side towel-hook rail (bringing full silhouette cleanly to ~2.84m W)
  for (const sx of [-1, 1]) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: -0.32, rx: 0.016 },
          { y: 0.32, rx: 0.016 },
        ],
        8,
      ),
      TONE.brassAntique,
      sx * 1.41,
      0.86,
      0,
      Math.PI * 0.5,
    );
    for (const sz of [-0.26, 0.26]) {
      placeTonePart(
        parts,
        buildRawChamferedBlock(0.1, 0.03, 0.03, 0.008),
        TONE.brassBurnished,
        sx * 1.36,
        0.845,
        sz,
      );
    }
  }

  // B. Brass Tripod Ring Stand & Spirit-Burner Lamp (`x = -0.36, z = +0.02, y = 0.96..1.40m`)
  const bx = -0.36;
  const bz = 0.02;
  // Brass tripod ring at y = 1.36m
  placeTonePart(
    parts,
    buildRawFacetedRing(0.24, 0.022, 8, 18, 1.0),
    TONE.brassBurnished,
    bx,
    1.36,
    bz,
  );
  for (let leg = 0; leg < 3; leg++) {
    const a = (leg / 3) * TAU + Math.PI / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    placeTonePart(
      parts,
      buildRawSweptRib(
        [
          [bx + ca * 0.31, 0.96, bz + sa * 0.31],
          [bx + ca * 0.27, 1.16, bz + sa * 0.27],
          [bx + ca * 0.24, 1.36, bz + sa * 0.24],
        ],
        [0.02, 0.016, 0.018],
        [0.02, 0.016, 0.018],
      ),
      TONE.brassAntique,
    );
  }
  // Rear vertical brass retort support stanchion with clamp ring
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.96, rx: 0.038 },
        { y: 1.02, rx: 0.02 },
        { y: 1.98, rx: 0.018 },
        { y: 2.04, rx: 0.028 },
      ],
      8,
    ),
    TONE.brassAntique,
    bx,
    0,
    bz - 0.3,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.04, 0.032, 0.26, 0.008),
    TONE.brassBurnished,
    bx,
    1.86,
    bz - 0.18,
  );

  // Turned brass spirit-burner lamp centered directly beneath cauldron flask (`y = 0.96..1.14m`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.96, rx: 0.11 },
        { y: 1.01, rx: 0.125 },
        { y: 1.07, rx: 0.095 },
        { y: 1.11, rx: 0.042 },
        { y: 1.14, rx: 0.036 },
      ],
      14,
    ),
    TONE.brassBurnished,
    bx,
    0,
    bz,
  );

  // C. Copper Alembic Helmet Cap & Swept Copper Swan-Neck Retort Tube (`y = 1.88..2.52m`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 1.86, rx: 0.11 },
        { y: 1.92, rx: 0.125 },
        { y: 2.02, rx: 0.11 },
        { y: 2.1, rx: 0.068 },
      ],
      14,
    ),
    TONE.copperGleam,
    bx,
    0,
    bz,
  );
  // Brass pressure gauge dial on side of alembic helmet
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -0.02, rx: 0.056 },
        { y: 0.02, rx: 0.056 },
      ],
      12,
    ),
    TONE.brassBurnished,
    bx - 0.12,
    1.98,
    bz + 0.04,
    Math.PI * 0.5,
    0,
    0.35,
  );

  // Swept curved copper swan-neck retort tube arching from (-0.36, 2.08, 0.02) up to y=2.52 down to condenser (+0.44, 2.16, 0.02)
  const swanPts: [number, number, number][] = [];
  const swanSegs = 22;
  for (let i = 0; i <= swanSegs; i++) {
    const t = i / swanSegs;
    const x = lerp(bx, 0.44, t);
    // Smooth swan-neck arch cresting at y = 2.51m
    const archY = lerp(2.08, 2.16, t) + Math.sin(t * Math.PI) * 0.41;
    const z = bz + Math.sin(t * Math.PI) * 0.04;
    swanPts.push([x, archY, z]);
  }
  placeTonePart(parts, buildRawCurvedTube(swanPts, 0.032, 10), TONE.copperGleam);

  // Brass union flanges on swan-neck ends
  placeTonePart(
    parts,
    buildRawFacetedRing(0.044, 0.015, 6, 12),
    TONE.brassBurnished,
    bx,
    2.1,
    bz,
  );
  placeTonePart(
    parts,
    buildRawFacetedRing(0.044, 0.015, 6, 12),
    TONE.brassBurnished,
    0.44,
    2.16,
    bz,
  );

  // D. Vertical Brass Cooling Tower & True 3D 5-Turn Helical Copper Condenser Coil (`x = +0.44, z = +0.02`)
  const cx = 0.44;
  // Circular brass cooling tower base plinth & upper crown ring (`y = 0.96..2.20m`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.96, rx: 0.25 },
        { y: 1.04, rx: 0.23 },
        { y: 1.12, rx: 0.21 },
      ],
      14,
    ),
    TONE.brassAntique,
    cx,
    0,
    bz,
  );
  placeTonePart(
    parts,
    buildRawFacetedRing(0.21, 0.024, 8, 16),
    TONE.brassBurnished,
    cx,
    2.16,
    bz,
  );
  // 3 slender brass vertical cooling-frame rods
  for (let p = 0; p < 3; p++) {
    const a = (p / 3) * TAU + Math.PI / 3;
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 1.08, rx: 0.016 },
          { y: 2.18, rx: 0.016 },
        ],
        8,
      ),
      TONE.brassBurnished,
      cx + Math.cos(a) * 0.21,
      0,
      bz + Math.sin(a) * 0.21,
    );
  }

  // TRUE 3D 5-TURN HELICAL COPPER CONDENSER COIL (`buildRawCurvedTube`!)
  const helixPts: [number, number, number][] = [];
  const helixTurns = 5;
  const helixSamples = 96;
  const helixR = 0.145;
  const helixTopY = 2.14;
  const helixBotY = 1.32;
  // Inlet connector from top center to helix start
  helixPts.push([cx, 2.16, bz]);
  helixPts.push([cx + helixR * 0.6, 2.15, bz]);
  for (let i = 0; i <= helixSamples; i++) {
    const f = i / helixSamples;
    const ang = f * helixTurns * TAU;
    const y = lerp(helixTopY, helixBotY, f);
    helixPts.push([cx + Math.cos(ang) * helixR, y, bz + Math.sin(ang) * helixR]);
  }
  // Outlet copper drip spout leading cleanly into the amber-gold receiving decanter at x = +0.90, y = 1.32
  helixPts.push([cx + 0.22, 1.31, bz + 0.02]);
  helixPts.push([cx + 0.34, 1.33, bz + 0.04]);
  helixPts.push([0.9, 1.31, bz + 0.05]);
  helixPts.push([0.9, 1.24, bz + 0.05]);
  placeTonePart(parts, buildRawCurvedTube(helixPts, 0.021, 8), TONE.copperGleam);

  // Brass cradle ring for the receiving decanter at `(0.90, 0.96, 0.07)`
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.96, rx: 0.15 },
        { y: 1.0, rx: 0.135 },
      ],
      12,
    ),
    TONE.brassAntique,
    0.9,
    0,
    bz + 0.05,
  );

  // E. Stepped Brass Reagent Racks & Faceted Luminous Elixir Phials (`z = -0.42`)
  for (const rackX of [-0.94, 0.94]) {
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.62, 0.16, 0.26, 0.016),
      TONE.walnutDeep,
      rackX,
      0.96,
      -0.42,
    );
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.6, 0.024, 0.024, 0.006),
      TONE.brassBurnished,
      rackX,
      1.16,
      -0.3,
    );
    for (const px of [-0.28, 0.28]) {
      placeTonePart(
        parts,
        buildRawTurnedLoft(
          [
            { y: 1.1, rx: 0.012 },
            { y: 1.2, rx: 0.014 },
          ],
          6,
        ),
        TONE.brassBurnished,
        rackX + px,
        0,
        -0.3,
      );
    }
  }

  // 7 faceted luminous reagent phials (emerald, amber, ruby) with cork stoppers & brass collars
  const phialDefs: readonly [number, number, number, number, 'emerald' | 'amber' | 'ruby'][] = [
    [-1.12, 1.12, -0.42, 0.068, 'emerald'],
    [-0.94, 1.12, -0.44, 0.076, 'amber'],
    [-0.76, 1.12, -0.4, 0.064, 'ruby'],
    [0.76, 1.12, -0.42, 0.07, 'emerald'],
    [0.94, 1.12, -0.44, 0.078, 'ruby'],
    [1.12, 1.12, -0.4, 0.066, 'amber'],
    [1.18, 0.96, 0.26, 0.072, 'emerald'],
  ];
  for (let i = 0; i < phialDefs.length; i++) {
    const [px, py, pz, pr, kind] = phialDefs[i];
    const targetList =
      kind === 'emerald' ? emeraldGlowParts : kind === 'amber' ? amberGlowParts : rubyGlowParts;
    const coreTone: RGB =
      kind === 'emerald'
        ? [0.34, 0.88, 0.56]
        : kind === 'amber'
          ? [0.9, 0.72, 0.26]
          : [0.88, 0.28, 0.42];
    const edgeTone: RGB =
      kind === 'emerald'
        ? [0.12, 0.68, 0.34]
        : kind === 'amber'
          ? [0.76, 0.42, 0.1]
          : [0.64, 0.1, 0.22];
    placeLuminousPart(
      targetList,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: pr * 0.78 },
          { y: pr * 0.7, rx: pr },
          { y: pr * 1.65, rx: pr * 0.92 },
          { y: pr * 2.1, rx: pr * 0.42 },
          { y: pr * 2.55, rx: pr * 0.48 },
        ],
        8,
      ),
      coreTone,
      edgeTone,
      px,
      py,
      pz,
    );
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: pr * 2.5, rx: pr * 0.36 },
          { y: pr * 3.05, rx: pr * 0.42 },
        ],
        8,
      ),
      TONE.corkStopper,
      px,
      py,
      pz,
    );
  }

  // F. Carved Granite Open Mortar-and-Pestle Tray & Apothecary Ledger (front-left corner)
  const mx = -0.98;
  const mz = 0.28;
  // Beveled brass tray
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.46, 0.026, 0.38, 0.012),
    TONE.brassAntique,
    mx,
    0.96,
    mz,
  );
  // Open-rimmed carved granite mortar bowl (`y = 0.98..1.16m`)
  placeTonePart(
    parts,
    buildRawOpenBowl(
      [
        [0.095, 0.0],
        [0.125, 0.05],
        [0.142, 0.15],
        [0.148, 0.175],
      ],
      [
        [0.118, 0.175],
        [0.1, 0.09],
        [0.062, 0.048],
      ],
      12,
    ),
    TONE.graniteMortar,
    mx - 0.04,
    0.984,
    mz,
  );
  // Crushed emerald herb mound nestled inside mortar cavity
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.048, rx: 0.095 },
        { y: 0.095, rx: 0.078 },
        { y: 0.122, rx: 0.025 },
      ],
      10,
    ),
    TONE.crushedHerbs,
    mx - 0.04,
    0.984,
    mz,
  );
  // Angled granite pestle resting in mortar
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.032 },
        { y: 0.08, rx: 0.02 },
        { y: 0.22, rx: 0.026 },
        { y: 0.25, rx: 0.018 },
      ],
      10,
    ),
    TONE.graniteMortar,
    mx - 0.02,
    1.05,
    mz,
    0.16,
    0.2,
    -0.58,
  );
  // Small open apothecary parchment ledger at front center-left
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.32, 0.022, 0.24, 0.008),
    TONE.parchmentLeaf,
    0.04,
    0.962,
    0.4,
    0,
    0.16,
  );

  // G. Glass Vessel Shells (WebGL2-safe position + uv + normal, Fresnel shader)
  // Primary cauldron-flask glass shell centered at `(bx, 1.36, bz)` extending up to neck `y = 1.90`
  const primaryGlassShell = buildRawTurnedLoft(
    [
      { y: -0.02, rx: 0.11 },
      { y: 0.06, rx: 0.22 },
      { y: 0.2, rx: 0.268 },
      { y: 0.34, rx: 0.238 },
      { y: 0.44, rx: 0.145 },
      { y: 0.54, rx: 0.105 },
    ],
    22,
    { capTop: false, capBottom: true, includeUv: true },
  );
  // Simmering emerald elixir inner liquid inside primary glass cauldron-flask
  const primaryElixirGeo = buildRawTurnedLoft(
    [
      { y: 0.0, rx: 0.1 },
      { y: 0.06, rx: 0.2 },
      { y: 0.19, rx: 0.242 },
      { y: 0.27, rx: 0.228 },
    ],
    20,
    { capTop: true, capBottom: true, includeUv: true },
  );

  // Translucent glass cooling jacket around helical condenser coil (`y = 1.12..2.14m`)
  const coolingJacketGlass = buildRawTurnedLoft(
    [
      { y: 1.12, rx: 0.195 },
      { y: 1.63, rx: 0.198 },
      { y: 2.14, rx: 0.195 },
    ],
    22,
    { capTop: false, capBottom: false, includeUv: true },
  );

  // Receiving amber-gold decanter glass shell & inner amber elixir (`(0.90, 0.99, 0.07)`)
  const decanterGlassShell = buildRawTurnedLoft(
    [
      { y: 0.0, rx: 0.115 },
      { y: 0.09, rx: 0.148 },
      { y: 0.2, rx: 0.132 },
      { y: 0.27, rx: 0.052 },
      { y: 0.35, rx: 0.058 },
    ],
    18,
    { capTop: false, capBottom: true, includeUv: true },
  );
  const decanterElixirGeo = buildRawTurnedLoft(
    [
      { y: 0.01, rx: 0.102 },
      { y: 0.09, rx: 0.134 },
      { y: 0.17, rx: 0.122 },
    ],
    16,
    { capTop: true, capBottom: true, includeUv: true },
  );

  return {
    staticBody: mergeSculptedGeos(parts, true, false),
    elixirEmissivePhials: mergeSculptedGeos(emeraldGlowParts, false),
    amberPhialsGlow: mergeSculptedGeos(amberGlowParts, false),
    rubyPhialsGlow: mergeSculptedGeos(rubyGlowParts, false),
    primaryGlassShell,
    coolingJacketGlass,
    decanterGlassShell,
    primaryElixirGeo,
    decanterElixirGeo,
    spiritFlameGeo: buildUvSpiritFlameGeo(0.052, 0.2),
    vaporBubbleGeo: bakeLuminousGeo(
      buildRawBipyramid(0.02, 0.02, 0.022, 0.022, 8),
      [0.44, 0.9, 0.68],
      [0.16, 0.72, 0.44],
    ),
  };
}

/**
 * 3. Starweaver Loom Frame (`starweaver_loom_frame`, ~3.00m W x 3.55m H, minY = 0.000)
 */
function buildStarweaverLoomGeos(): StarweaverLoomGeos {
  const parts: THREE.BufferGeometry[] = [];
  const keystoneGlowParts: THREE.BufferGeometry[] = [];

  // A. Stepped Alabaster-Marble & Gilt-Bronze Sanctuary Dais (`minY = 0.000..0.24m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(2.88, 0.13, 1.34, 0.036, { topTaperX: 0.97, topTaperZ: 0.95 }),
    TONE.marbleAlabaster,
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
  // Gilt bronze trim step band
  placeTonePart(
    parts,
    buildRawChamferedBlock(2.64, 0.036, 1.14, 0.016),
    TONE.giltBronze,
    0,
    0.125,
    0,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(2.54, 0.1, 1.04, 0.028, { topTaperX: 0.97, topTaperZ: 0.96 }),
    TONE.marbleAlabaster,
    0,
    0.145,
    0,
  );

  // B. Twin Tall Fluted Marble-and-Gilt Cathedral Loom Pillars (`x = +-1.12m, y = 0.24..2.88m`)
  for (const side of [-1, 1]) {
    const px = side * 1.12;
    // Chamfered pillar pedestal
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.36, 0.28, 0.36, 0.026, { topTaperX: 0.88, topTaperZ: 0.88 }),
      TONE.marbleAlabaster,
      px,
      0.24,
      0,
    );
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.38, 0.048, 0.38, 0.014),
      TONE.giltBronze,
      px,
      0.5,
      0,
    );
    // Fluted alabaster-marble cathedral column shaft (`y = 0.54..2.72m`)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.54, rx: 0.135, fluteAmp: 0.06 },
          { y: 1.0, rx: 0.128, fluteAmp: 0.065 },
          { y: 2.0, rx: 0.12, fluteAmp: 0.065 },
          { y: 2.72, rx: 0.116, fluteAmp: 0.06 },
        ],
        24,
        { fluteLobes: 12 },
      ),
      TONE.marbleFluted,
      px,
      0,
      0,
    );
    // Ornate gilt-bronze column collars & warp-gear housings at y = 0.58, 1.56, 2.48
    for (const cy of [0.58, 1.56, 2.48]) {
      placeTonePart(
        parts,
        buildRawFacetedRing(0.148, 0.026, 8, 14, 1.1),
        TONE.giltBronze,
        px,
        cy,
        0,
      );
    }
    // Gilt spindle bearing boss facing inward at y = 2.48m
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: -0.05, rx: 0.09 },
          { y: 0.05, rx: 0.075 },
        ],
        10,
      ),
      TONE.giltBronze,
      px - side * 0.11,
      2.48,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
    // Flared Corinthian-gilt pillar capital (`y = 2.72..2.92m`)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 2.72, rx: 0.125 },
          { y: 2.8, rx: 0.165 },
          { y: 2.88, rx: 0.2 },
          { y: 2.92, rx: 0.21 },
        ],
        10,
      ),
      TONE.giltBronze,
      px,
      0,
      0,
    );
  }

  // Lower warp roller beam & weaver's foot-treadle bar (`y = 0.56m`, `x = -1.04..+1.04m`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -1.04, rx: 0.064 },
        { y: -0.92, rx: 0.088 },
        { y: 0.92, rx: 0.088 },
        { y: 1.04, rx: 0.064 },
      ],
      14,
    ),
    TONE.silkIndigo,
    0,
    0.58,
    0,
    0,
    0,
    Math.PI * 0.5,
  );
  // Gilt-bronze roller beam collars & lower carved marble foot-treadle bar
  for (const sx of [-0.94, 0.94]) {
    placeTonePart(
      parts,
      buildRawFacetedRing(0.095, 0.022, 8, 12),
      TONE.giltBronze,
      sx,
      0.58,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
  }
  placeTonePart(
    parts,
    buildRawChamferedBlock(1.48, 0.048, 0.14, 0.014),
    TONE.giltBronze,
    0,
    0.26,
    0.28,
  );
  // Twin vertical gilt warp guide-rods framing the tapestry (`x = +-0.93m`)
  for (const sx of [-0.93, 0.93]) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.58, rx: 0.015 },
          { y: 2.48, rx: 0.015 },
        ],
        8,
      ),
      TONE.giltBronze,
      sx,
      0,
      0,
    );
  }

  // C. Arched Gilt-Bronze Sun-Crest Cathedral Header (`y = 2.86..3.54m`)
  const archPtsL: [number, number, number][] = [];
  const archPtsR: [number, number, number][] = [];
  const archSegs = 12;
  for (let i = 0; i <= archSegs; i++) {
    const f = i / archSegs;
    const x = lerp(1.12, 0.0, f);
    // Pointed gothic-cathedral arch curve peaking at y = 3.36m
    const y = 2.86 + Math.pow(Math.sin(f * Math.PI * 0.5), 0.78) * 0.5;
    archPtsR.push([x, y, 0]);
    archPtsL.push([-x, y, 0]);
  }
  const archWidths = [0.09, 0.082, 0.076, 0.074, 0.074, 0.076, 0.082, 0.088];
  const archThicks = [0.11, 0.1, 0.094, 0.09, 0.09, 0.094, 0.1, 0.105];
  placeTonePart(parts, buildRawSweptRib(archPtsL, archWidths, archThicks), TONE.marbleAlabaster);
  placeTonePart(parts, buildRawSweptRib(archPtsR, archWidths, archThicks), TONE.marbleAlabaster);

  // Inner gilt-bronze cathedral arch soffit molding
  const giltArchL: [number, number, number][] = [];
  const giltArchR: [number, number, number][] = [];
  for (let i = 0; i <= archSegs; i++) {
    const f = i / archSegs;
    const x = lerp(1.0, 0.0, f);
    const y = 2.74 + Math.pow(Math.sin(f * Math.PI * 0.5), 0.78) * 0.44;
    giltArchR.push([x, y, 0]);
    giltArchL.push([-x, y, 0]);
  }
  placeTonePart(parts, buildRawSweptRib(giltArchL, [0.036], [0.048]), TONE.giltBronze);
  placeTonePart(parts, buildRawSweptRib(giltArchR, [0.036], [0.048]), TONE.giltBronze);

  // Horizontal upper celestial tie-beam & radiating gilt-bronze sunburst crest (`y = 3.16..3.54m`)
  placeTonePart(
    parts,
    buildRawChamferedBlock(2.26, 0.07, 0.14, 0.018),
    TONE.giltBronze,
    0,
    2.78,
    0,
  );
  // Gilt-bronze celestial crescent-and-sunburst crown at apex `(0, 3.24, 0)`
  placeTonePart(
    parts,
    buildRawFacetedRing(0.18, 0.026, 8, 16),
    TONE.giltBronze,
    0,
    3.24,
    0,
    Math.PI * 0.5,
  );
  // 5 radiating sunburst crown rays peaking at y = 3.54m
  const rayAngles = [-0.95, -0.48, 0, 0.48, 0.95];
  for (let r = 0; r < rayAngles.length; r++) {
    const ang = rayAngles[r];
    const len = r === 2 ? 0.3 : r === 1 || r === 3 ? 0.25 : 0.2;
    placeTonePart(
      parts,
      buildRawBipyramid(0.028, 0.018, len, 0.02, 4),
      TONE.giltBronze,
      Math.sin(ang) * 0.16,
      3.24 + Math.cos(ang) * 0.16,
      0,
      0,
      0,
      -ang,
    );
  }
  // Glowing faceted celestial keystone gem (`<= 1.76` HDR) inside the sun-crest ring
  placeLuminousPart(
    keystoneGlowParts,
    buildRawBipyramid(0.11, 0.075, 0.14, 0.14, 8),
    [0.54, 0.88, 0.9],
    [0.24, 0.62, 0.86],
    0,
    3.24,
    0,
  );

  // D. Side Thread Bobbin Racks (`x = +-1.38m, minY = 0.000..1.44m`, 6 wound silk spools!)
  const spoolTones: readonly MatTone[] = [TONE.silkCyan, TONE.silkIndigo, TONE.silkSaffron];
  for (const side of [-1, 1]) {
    const rx = side * 1.38;
    // Grounded alabaster & gilt-bronze bobbin stand base (`minY = 0.000`)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.12 },
          { y: 0.08, rx: 0.095 },
          { y: 0.16, rx: 0.05 },
        ],
        8,
      ),
      TONE.marbleAlabaster,
      rx,
      0,
      0.06,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Vertical gilt bobbin spindle post (`y = 0.14..1.44m`)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.14, rx: 0.026 },
          { y: 1.38, rx: 0.022 },
          { y: 1.44, rx: 0.036 },
        ],
        8,
      ),
      TONE.giltBronze,
      rx,
      0,
      0.06,
    );
    // Connecting gilt brace bar into main loom pillar
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.24, 0.036, 0.04, 0.008),
      TONE.giltBronze,
      side * 1.25,
      1.32,
      0.04,
    );
    // 3 colorful wound silk bobbins stacked cleanly on each side rack (`y = 0.34, 0.72, 1.10`)
    for (let b = 0; b < 3; b++) {
      const by = 0.34 + b * 0.38;
      const tone = spoolTones[(b + (side > 0 ? 1 : 0)) % 3];
      // Lower & upper brass spool flanges
      placeTonePart(
        parts,
        buildRawTurnedLoft(
          [
            { y: -0.11, rx: 0.1 },
            { y: -0.09, rx: 0.1 },
          ],
          12,
        ),
        TONE.giltBronze,
        rx,
        by,
        0.06,
      );
      placeTonePart(
        parts,
        buildRawTurnedLoft(
          [
            { y: 0.09, rx: 0.1 },
            { y: 0.11, rx: 0.1 },
          ],
          12,
        ),
        TONE.giltBronze,
        rx,
        by,
        0.06,
      );
      // Wound silk thread cylinder
      placeTonePart(
        parts,
        buildRawTurnedLoft(
          [
            { y: -0.09, rx: 0.072 },
            { y: 0.0, rx: 0.088 },
            { y: 0.09, rx: 0.072 },
          ],
          12,
        ),
        tone,
        rx,
        by,
        0.06,
      );
    }
  }

  // E. Articulated Rotating Celestial-Constellation Spindle (`spindlePivot` at y = 2.48m)
  // CRITICAL: isotropicGuard = true so NO rotating facet exceeds 0.642 linear luma!
  const spindleParts: THREE.BufferGeometry[] = [];
  const spindleGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    spindleParts,
    buildRawTurnedLoft(
      [
        { y: -1.04, rx: 0.042 },
        { y: -0.94, rx: 0.064 },
        { y: 0.0, rx: 0.068, fluteAmp: 0.07 },
        { y: 0.94, rx: 0.064 },
        { y: 1.04, rx: 0.042 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.ivoryPolished,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  // 3 beveled 8-tooth brass star-gears mounted along the rotating spindle (`x = -0.88, 0, +0.88`)
  for (const gx of [-0.88, 0.0, 0.88]) {
    placeTonePart(
      spindleParts,
      buildRawTurnedLoft(
        [
          { y: -0.028, rx: 0.11, fluteAmp: 0.16 },
          { y: 0.028, rx: 0.11, fluteAmp: 0.16 },
        ],
        16,
        { fluteLobes: 8 },
      ),
      TONE.giltBronze,
      gx,
      0,
      0,
      0,
      0,
      Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
    // 4 luminous star-nodes inlaid around each gear rim
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      placeLuminousPart(
        spindleGlowParts,
        buildRawBipyramid(0.018, 0.018, 0.022, 0.022, 6),
        [0.64, 0.88, 0.9],
        [0.38, 0.68, 0.84],
        gx,
        Math.cos(a) * 0.095,
        Math.sin(a) * 0.095,
      );
    }
  }

  // F. Articulated Gliding Celestial Crescent Shuttle (`shuttlePivot` at y = 1.60m, z = +0.10m)
  const shuttleParts: THREE.BufferGeometry[] = [];
  const shuttleGlowParts: THREE.BufferGeometry[] = [];
  // Sleek boat-shaped tapered gilt-bronze & ivory shuttle hull (isotropicGuard = true!)
  placeTonePart(
    shuttleParts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.008, rz: 0.008 },
        { y: -0.14, rx: 0.036, rz: 0.044 },
        { y: 0.0, rx: 0.048, rz: 0.056 },
        { y: 0.14, rx: 0.036, rz: 0.044 },
        { y: 0.22, rx: 0.008, rz: 0.008 },
      ],
      10,
    ),
    TONE.giltBronze,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  // Glowing cyan-gold star-thread quill spool inside shuttle eye
  placeLuminousPart(
    shuttleGlowParts,
    buildRawTurnedLoft(
      [
        { y: -0.09, rx: 0.026 },
        { y: 0.0, rx: 0.036 },
        { y: 0.09, rx: 0.026 },
      ],
      10,
    ),
    [0.68, 0.9, 0.9],
    [0.32, 0.72, 0.88],
    0,
    0,
    0.034,
    0,
    0,
    Math.PI * 0.5,
  );

  return {
    staticBody: mergeSculptedGeos(parts, true, false),
    keystoneGlow: mergeSculptedGeos(keystoneGlowParts, false),
    spindleStatic: mergeSculptedGeos(spindleParts, true, true),
    spindleStarGlow: mergeSculptedGeos(spindleGlowParts, false),
    shuttleStatic: mergeSculptedGeos(shuttleParts, true, true),
    shuttleCoreGlow: mergeSculptedGeos(shuttleGlowParts, false),
    tapestryGeo: buildUvStarSilkTapestryGeo(1.76, 1.77, 20, 26),
  };
}

/**
 * 4. Void Transmuter Caldera (`void_transmuter_caldera`, ~3.25m W x 3.25m H, minY = 0.000)
 */
function buildVoidCalderaGeos(): VoidCalderaGeos {
  const parts: THREE.BufferGeometry[] = [];
  const sigilGlowParts: THREE.BufferGeometry[] = [];

  // A. Stepped Octagonal Obsidian-and-Gilt Transmutation Basin (`minY = 0.000`, `y = 0..1.05m`)
  // Tier 1 grounded octagonal obsidian plinth (`minY = 0.000..0.24m`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.38 },
        { y: 0.16, rx: 1.34 },
        { y: 0.24, rx: 1.24 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.obsidianPlinth,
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
  // Gilt-bronze base step collar
  placeTonePart(
    parts,
    buildRawFacetedRing(1.24, 0.034, 6, 8, 1.1),
    TONE.calderaGold,
    0,
    0.24,
    0,
    0,
    Math.PI / 8,
  );

  // Truly OPEN-RIMMED hollow octagonal obsidian transmutation caldera basin (`y = 0.24..1.05m`)
  // Outer flares to r = 1.25m at y = 1.05m; hollow inner cavity drops down to floor at y = 0.58m!
  placeTonePart(
    parts,
    buildRawOpenBowl(
      [
        [1.12, 0.24],
        [1.06, 0.44],
        [1.18, 0.78],
        [1.25, 0.99],
        [1.22, 1.05],
      ],
      [
        [1.04, 1.05],
        [1.0, 0.94],
        [0.94, 0.72],
        [0.78, 0.58],
      ],
      8,
      Math.PI / 8,
    ),
    TONE.obsidianPitch,
    0,
    0,
    0,
  );
  // Burnished-gold lip molding crowning the open octagonal caldera rim (`y = 1.045m`)
  placeTonePart(
    parts,
    buildRawFacetedRing(1.135, 0.044, 6, 8, 0.72),
    TONE.calderaGold,
    0,
    1.045,
    0,
    0,
    Math.PI / 8,
  );

  // 8 proud antique-gold relief ribs + 8 glowing amethyst-gold transmutation sigil inlays around basin exterior
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Exterior vertical gold buttress rib
    placeTonePart(
      parts,
      buildRawSweptRib(
        [
          [ca * 1.28, 0.16, sa * 1.28],
          [ca * 1.14, 0.46, sa * 1.14],
          [ca * 1.24, 0.88, sa * 1.24],
          [ca * 1.26, 1.06, sa * 1.26],
        ],
        [0.048, 0.036, 0.042, 0.046],
        [0.048, 0.036, 0.042, 0.046],
      ),
      TONE.calderaGold,
    );
    // Glowing amethyst-gold diamond sigil centered on each flat basin facet (`angle = a + PI/8`)
    const fa = a + Math.PI / 8;
    const fca = Math.cos(fa);
    const fsa = Math.sin(fa);
    placeLuminousPart(
      sigilGlowParts,
      buildRawBipyramid(0.082, 0.022, 0.11, 0.11, 4),
      [0.86, 0.54, 0.9],
      [0.64, 0.22, 0.84],
      fca * 1.16,
      0.7,
      fsa * 1.16,
      0,
      -fa + Math.PI * 0.5,
    );
  }

  // B. 4 Curved Inward-Leaning Obsidian & Gold Focus Talons (`y = 0.35..2.92m`, diagonals 45/135/225/315 deg)
  // Generous clearance (>= 0.34m) around astrolabe outer ring (r = 0.82m at y = 2.15m)!
  for (let t = 0; t < 4; t++) {
    const ang = (t / 4) * TAU + Math.PI / 4;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const talonPts: [number, number, number][] = [
      [ca * 1.22, 0.35, sa * 1.22],
      [ca * 1.38, 0.88, sa * 1.38],
      [ca * 1.44, 1.54, sa * 1.44],
      [ca * 1.34, 2.15, sa * 1.34],
      [ca * 1.18, 2.62, sa * 1.18],
      [ca * 1.04, 2.92, sa * 1.04],
    ];
    placeTonePart(
      parts,
      buildRawSweptRib(
        talonPts,
        [0.125, 0.112, 0.098, 0.084, 0.056, 0.018],
        [0.14, 0.122, 0.106, 0.09, 0.06, 0.02],
      ),
      TONE.obsidianPitch,
    );

    // Proud antique-gold focus collar bands clamping each talon cleanly clear of obsidian facets
    const bandSpecs: readonly [number, number, number][] = [
      [1.41, 1.18, 0.162],
      [1.4, 1.84, 0.140],
      [1.22, 2.48, 0.108],
    ];
    for (let b = 0; b < bandSpecs.length; b++) {
      const [br, by, bRad] = bandSpecs[b];
      placeTonePart(
        parts,
        buildRawFacetedRing(bRad, 0.026, 6, 8, 1.2),
        TONE.calderaGold,
        ca * br,
        by,
        sa * br,
        0,
        -ang,
      );
    }

    // Glowing amethyst focus-vein inlay along inward-facing crest of each talon
    placeLuminousPart(
      sigilGlowParts,
      buildRawSweptRib(
        [
          [ca * 1.31, 1.44, sa * 1.31],
          [ca * 1.23, 2.08, sa * 1.23],
          [ca * 1.09, 2.58, sa * 1.09],
        ],
        [0.022, 0.026, 0.014],
        [0.022, 0.026, 0.014],
      ),
      [0.88, 0.56, 0.9],
      [0.64, 0.2, 0.84],
    );
  }

  // C. Flanking Grounded Catalyst Prism Pedestals (`x = +-1.44m, z = +0.42m, minY = 0.000..1.08m`)
  for (const side of [-1, 1]) {
    const px = side * 1.44;
    const pz = 0.42;
    // Grounded octagonal obsidian pedestal (`minY = 0.000..1.04m`, outer radius 0.18m -> max X = 1.62m!)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.18 },
          { y: 0.14, rx: 0.165 },
          { y: 0.24, rx: 0.125 },
          { y: 0.82, rx: 0.11 },
          { y: 0.96, rx: 0.155 },
          { y: 1.06, rx: 0.17 },
        ],
        8,
        { angleOffset: Math.PI / 8 },
      ),
      TONE.obsidianPlinth,
      px,
      0,
      pz,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Gold chalice rim & base ring on each catalyst pedestal
    placeTonePart(
      parts,
      buildRawFacetedRing(0.165, 0.022, 6, 8, 1.0),
      TONE.calderaGold,
      px,
      1.06,
      pz,
      0,
      Math.PI / 8,
    );
    placeTonePart(
      parts,
      buildRawFacetedRing(0.15, 0.02, 6, 8, 1.0),
      TONE.calderaGold,
      px,
      0.22,
      pz,
      0,
      Math.PI / 8,
    );
  }

  // D. Counter-Rotating Engraved Brass-and-Amethyst Astrolabe Focus Rings (`y = 2.15m`)
  // CRITICAL: isotropicGuard = true on ALL rotating non-emissive brass/obsidian geometries!
  const outerStaticParts: THREE.BufferGeometry[] = [];
  const outerGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    outerStaticParts,
    buildRawFacetedRing(0.82, 0.048, 8, 32, 0.72),
    TONE.astrolabeBrass,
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
  // Subtle inner bezel rim on outer astrolabe ring
  placeTonePart(
    outerStaticParts,
    buildRawFacetedRing(0.76, 0.018, 6, 32, 1.25),
    TONE.calderaGold,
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
  // 8 engraved degree lugs & 4 amethyst-gold cardinal focus gems around outer astrolabe ring
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    placeTonePart(
      outerStaticParts,
      buildRawChamferedBlock(0.08, 0.052, 0.056, 0.012),
      TONE.calderaGold,
      ca * 0.85,
      0,
      sa * 0.85,
      0,
      -a,
      0,
      1,
      1,
      1,
      false,
      true,
    );
    if (k % 2 === 0) {
      placeLuminousPart(
        outerGlowParts,
        buildRawBipyramid(0.042, 0.042, 0.056, 0.056, 6),
        [0.9, 0.62, 0.9],
        [0.68, 0.24, 0.86],
        ca * 0.82,
        0,
        sa * 0.82,
      );
    }
  }

  // Inner counter-rotating astrolabe focus ring (`rInner = 0.58m`, clear radial gap from outer!)
  const innerStaticParts: THREE.BufferGeometry[] = [];
  const innerGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    innerStaticParts,
    buildRawFacetedRing(0.58, 0.038, 8, 28, 0.8),
    TONE.calderaGold,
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
  // Central levitating faceted obsidian-and-gold focal core nested inside inner ring
  placeTonePart(
    innerStaticParts,
    buildRawBipyramid(0.11, 0.11, 0.16, 0.16, 8),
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
  placeLuminousPart(
    innerGlowParts,
    buildRawFacetedRing(0.135, 0.016, 6, 16),
    [0.9, 0.72, 0.34],
    [0.82, 0.42, 0.88],
    0,
    0,
    0,
  );
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    placeLuminousPart(
      innerGlowParts,
      buildRawBipyramid(0.034, 0.034, 0.048, 0.048, 6),
      [0.9, 0.76, 0.38],
      [0.72, 0.3, 0.86],
      ca * 0.58,
      0,
      sa * 0.58,
    );
  }

  // E. Levitating Spinning Faceted Amethyst & Gold Catalyst Prisms (isotropic luma on gold claws!)
  const catFrameParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    catFrameParts,
    buildRawFacetedRing(0.115, 0.015, 6, 14, 1.0),
    TONE.calderaGold,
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
    catFrameParts,
    buildRawFacetedRing(0.115, 0.013, 6, 14, 1.0),
    TONE.astrolabeBrass,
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
  const catPrismGlow = bakeLuminousGeo(
    buildRawBipyramid(0.088, 0.088, 0.19, 0.16, 6),
    [0.9, 0.62, 0.9],
    [0.74, 0.32, 0.86],
  );

  return {
    staticBody: mergeSculptedGeos(parts, true, false),
    basinSigilGlow: mergeSculptedGeos(sigilGlowParts, false),
    voidPoolGeo: buildUvCircularPoolGeo(0.99, 28, 8, 0.03),
    astrolabeOuterStatic: mergeSculptedGeos(outerStaticParts, true, true),
    astrolabeOuterGlow: mergeSculptedGeos(outerGlowParts, false),
    astrolabeInnerStatic: mergeSculptedGeos(innerStaticParts, true, true),
    astrolabeInnerGlow: mergeSculptedGeos(innerGlowParts, false),
    catalystFrameStatic: mergeSculptedGeos(catFrameParts, true, true),
    catalystPrismGlow: catPrismGlow,
    voidMoteGeo: bakeLuminousGeo(
      buildRawBipyramid(0.024, 0.024, 0.044, 0.032, 6),
      [0.9, 0.66, 0.9],
      [0.82, 0.48, 0.24],
    ),
  };
}

function buildAllSharedGuildWorkshopsGeos(): SharedGuildWorkshopsGeos {
  return {
    forge: buildRunesmithForgeGeos(),
    alchemist: buildAlchemistDistilleryGeos(),
    starweaver: buildStarweaverLoomGeos(),
    voidCaldera: buildVoidCalderaGeos(),
  };
}

// ============================================================================
// 8. Pooled Slot Rig Interfaces
// ============================================================================

interface RunesmithSlotRig {
  root: THREE.Group;
  bellowsUpperPivot: THREE.Group;
  bellowsLowerPivot: THREE.Group;
  bellowsPleatsPivot: THREE.Group;
  forgeSparksPivot: THREE.Group;
  sparks: THREE.Mesh[];
  emberTroughMat: THREE.ShaderMaterial;
  quenchWaterMat: THREE.ShaderMaterial;
  anvilRuneMat: THREE.MeshBasicMaterial;
  sparkMat: THREE.MeshBasicMaterial;
}

interface AlchemistSlotRig {
  root: THREE.Group;
  spiritFlamePivot: THREE.Group;
  vaporBubblesPivot: THREE.Group;
  bubbles: THREE.Mesh[];
  spiritFlameMat: THREE.ShaderMaterial;
  primaryElixirMat: THREE.ShaderMaterial;
  decanterElixirMat: THREE.ShaderMaterial;
  primaryGlassMat: THREE.ShaderMaterial;
  coolingGlassMat: THREE.ShaderMaterial;
  decanterGlassMat: THREE.ShaderMaterial;
  emeraldPhialMat: THREE.MeshBasicMaterial;
  amberPhialMat: THREE.MeshBasicMaterial;
  rubyPhialMat: THREE.MeshBasicMaterial;
  bubbleMat: THREE.MeshBasicMaterial;
}

interface StarweaverSlotRig {
  root: THREE.Group;
  spindlePivot: THREE.Group;
  shuttlePivot: THREE.Group;
  tapestryMat: THREE.ShaderMaterial;
  keystoneMat: THREE.MeshBasicMaterial;
  spindleGlowMat: THREE.MeshBasicMaterial;
  shuttleGlowMat: THREE.MeshBasicMaterial;
}

interface VoidCalderaSlotRig {
  root: THREE.Group;
  astrolabeOuterPivot: THREE.Group;
  astrolabeInnerPivot: THREE.Group;
  catalystPivotL: THREE.Group;
  catalystPivotR: THREE.Group;
  voidMotesPivot: THREE.Group;
  motes: THREE.Mesh[];
  voidPoolMat: THREE.ShaderMaterial;
  basinSigilMat: THREE.MeshBasicMaterial;
  astrolabeOuterGlowMat: THREE.MeshBasicMaterial;
  astrolabeInnerGlowMat: THREE.MeshBasicMaterial;
  catalystPrismMat: THREE.MeshBasicMaterial;
  moteMat: THREE.MeshBasicMaterial;
}

interface WorkshopSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  targetIntensity: number;
  workIntensity: number;
  proximityFactor: number;
  root: THREE.Group;
  forge: RunesmithSlotRig;
  alchemist: AlchemistSlotRig;
  starweaver: StarweaverSlotRig;
  voidCaldera: VoidCalderaSlotRig;
}

// ============================================================================
// 9. Pooled `GuildWorkshopsView` Renderer Class (Zero Per-Frame Allocations)
// ============================================================================

export class GuildWorkshopsView {
  readonly group: THREE.Group;
  readonly maxWorkshops: number;

  private readonly sharedGeos: SharedGuildWorkshopsGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: WorkshopSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | GuildWorkshopsViewOptions,
    opts?: GuildWorkshopsViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: GuildWorkshopsViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as GuildWorkshopsViewOptions;
    }

    const rawMax = resolvedOpts?.maxWorkshops;
    this.maxWorkshops =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.floor(rawMax), 0, 64)
        : GUILD_WORKSHOPS_DEFAULT_POOL_SIZE;

    this.group = new THREE.Group();
    this.group.name = 'GuildWorkshopsView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedGuildWorkshopsGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxWorkshops);
    for (let i = 0; i < this.maxWorkshops; i++) {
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
    const { forge: f, alchemist: a, starweaver: s, voidCaldera: v } = this.sharedGeos;

    this.trackGeo(f.staticBody);
    this.trackGeo(f.anvilRuneGlow);
    this.trackGeo(f.emberTroughGeo);
    this.trackGeo(f.quenchWaterGeo);
    this.trackGeo(f.bellowsUpperStatic);
    this.trackGeo(f.bellowsLowerStatic);
    this.trackGeo(f.bellowsPleatsStatic);
    this.trackGeo(f.forgeSparkGeo);

    this.trackGeo(a.staticBody);
    this.trackGeo(a.elixirEmissivePhials);
    this.trackGeo(a.amberPhialsGlow);
    this.trackGeo(a.rubyPhialsGlow);
    this.trackGeo(a.primaryGlassShell);
    this.trackGeo(a.coolingJacketGlass);
    this.trackGeo(a.decanterGlassShell);
    this.trackGeo(a.primaryElixirGeo);
    this.trackGeo(a.decanterElixirGeo);
    this.trackGeo(a.spiritFlameGeo);
    this.trackGeo(a.vaporBubbleGeo);

    this.trackGeo(s.staticBody);
    this.trackGeo(s.keystoneGlow);
    this.trackGeo(s.spindleStatic);
    this.trackGeo(s.spindleStarGlow);
    this.trackGeo(s.shuttleStatic);
    this.trackGeo(s.shuttleCoreGlow);
    this.trackGeo(s.tapestryGeo);

    this.trackGeo(v.staticBody);
    this.trackGeo(v.basinSigilGlow);
    this.trackGeo(v.voidPoolGeo);
    this.trackGeo(v.astrolabeOuterStatic);
    this.trackGeo(v.astrolabeOuterGlow);
    this.trackGeo(v.astrolabeInnerStatic);
    this.trackGeo(v.astrolabeInnerGlow);
    this.trackGeo(v.catalystFrameStatic);
    this.trackGeo(v.catalystPrismGlow);
    this.trackGeo(v.voidMoteGeo);
  }

  private createSlot(index: number): WorkshopSlot {
    const { forge: fg, alchemist: ag, starweaver: sg, voidCaldera: vg } = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `guildWorkshopSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Runesmith Hearth Forge (`runesmith_hearth_forge`)
    // ------------------------------------------------------------------------
    const forgeRoot = new THREE.Group();
    forgeRoot.name = 'runesmith_hearth_forge';
    forgeRoot.visible = false;

    const forgeBodyMesh = new THREE.Mesh(fg.staticBody, this.sharedStaticMat);
    forgeBodyMesh.name = 'runesmithForgeMasonryAnvilAndTrough';
    forgeBodyMesh.frustumCulled = false;

    const anvilRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(FORGE_MAX_HDR, 1.18, 0.34),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const anvilRuneMesh = new THREE.Mesh(fg.anvilRuneGlow, anvilRuneMat);
    anvilRuneMesh.name = 'runesmithAnvilAndIngotRunes';
    anvilRuneMesh.frustumCulled = false;

    const emberTroughMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WORKSHOP_UV_VERT,
        fragmentShader: FORGE_EMBER_TROUGH_FRAG,
        transparent: false,
        depthWrite: true,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uIntensity: { value: 1.0 },
          uBellowsSurge: { value: 0.5 },
          uCoalColor: { value: new THREE.Color(0.1, 0.07, 0.07) },
          uEmberDeep: { value: new THREE.Color(1.48, 0.28, 0.05) },
          uEmberBright: { value: new THREE.Color(FORGE_MAX_HDR, 1.06, 0.22) },
        },
      }),
    );
    const emberTroughMesh = new THREE.Mesh(fg.emberTroughGeo, emberTroughMat);
    emberTroughMesh.name = 'runesmithRecessedCoalEmberBed';
    emberTroughMesh.position.set(-0.35, 1.035, -0.25);
    emberTroughMesh.frustumCulled = false;

    const quenchWaterMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WORKSHOP_UV_VERT,
        fragmentShader: QUENCH_WATER_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uDeepColor: { value: new THREE.Color(0.05, 0.2, 0.26) },
          uRippleColor: { value: new THREE.Color(0.24, 0.68, 0.78) },
        },
      }),
    );
    const quenchWaterMesh = new THREE.Mesh(fg.quenchWaterGeo, quenchWaterMat);
    quenchWaterMesh.name = 'runesmithQuenchWaterSurface';
    quenchWaterMesh.position.set(1.16, 0.66, -0.34);
    quenchWaterMesh.frustumCulled = false;

    // Articulated Twin Pumping Bellows (`bellowsUpperPivot`, `bellowsLowerPivot`, `bellowsPleatsPivot`)
    const bellowsUpperPivot = new THREE.Group();
    bellowsUpperPivot.name = 'bellowsUpperPivot';
    bellowsUpperPivot.position.set(-1.02, 0.91, -0.25);
    const bellowsUpperMesh = new THREE.Mesh(fg.bellowsUpperStatic, this.sharedStaticMat);
    bellowsUpperMesh.name = 'runesmithBellowsUpperBoard';
    bellowsUpperMesh.frustumCulled = false;
    bellowsUpperPivot.add(bellowsUpperMesh);

    const bellowsLowerPivot = new THREE.Group();
    bellowsLowerPivot.name = 'bellowsLowerPivot';
    bellowsLowerPivot.position.set(-1.02, 0.81, -0.25);
    const bellowsLowerMesh = new THREE.Mesh(fg.bellowsLowerStatic, this.sharedStaticMat);
    bellowsLowerMesh.name = 'runesmithBellowsLowerBoard';
    bellowsLowerMesh.frustumCulled = false;
    bellowsLowerPivot.add(bellowsLowerMesh);

    const bellowsPleatsPivot = new THREE.Group();
    bellowsPleatsPivot.name = 'bellowsPleatsPivot';
    bellowsPleatsPivot.position.set(-1.02, 0.86, -0.25);
    const bellowsPleatsMesh = new THREE.Mesh(fg.bellowsPleatsStatic, this.sharedStaticMat);
    bellowsPleatsMesh.name = 'runesmithBellowsPleatedLeather';
    bellowsPleatsMesh.frustumCulled = false;
    bellowsPleatsPivot.add(bellowsPleatsMesh);

    // Rising Forge Embers (`forgeSparksPivot`)
    const forgeSparksPivot = new THREE.Group();
    forgeSparksPivot.name = 'forgeSparksPivot';
    forgeSparksPivot.position.set(-0.35, 1.02, -0.25);
    const sparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(FORGE_MAX_HDR, 1.12, 0.24),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const forgeSparks: THREE.Mesh[] = [];
    for (let m = 0; m < FORGE_SPARK_COUNT; m++) {
      const sp = new THREE.Mesh(fg.forgeSparkGeo, sparkMat);
      sp.name = `runesmithForgeSpark_${m}`;
      sp.renderOrder = 4;
      sp.frustumCulled = false;
      forgeSparksPivot.add(sp);
      forgeSparks.push(sp);
    }

    forgeRoot.add(
      forgeBodyMesh,
      anvilRuneMesh,
      emberTroughMesh,
      quenchWaterMesh,
      bellowsUpperPivot,
      bellowsLowerPivot,
      bellowsPleatsPivot,
      forgeSparksPivot,
    );
    root.add(forgeRoot);

    const forgeRig: RunesmithSlotRig = {
      root: forgeRoot,
      bellowsUpperPivot,
      bellowsLowerPivot,
      bellowsPleatsPivot,
      forgeSparksPivot,
      sparks: forgeSparks,
      emberTroughMat,
      quenchWaterMat,
      anvilRuneMat,
      sparkMat,
    };

    // ------------------------------------------------------------------------
    // Kind 1: Alchemist Distillery Bench (`alchemist_distillery_bench`)
    // ------------------------------------------------------------------------
    const alchemistRoot = new THREE.Group();
    alchemistRoot.name = 'alchemist_distillery_bench';
    alchemistRoot.visible = false;

    const alchemistBodyMesh = new THREE.Mesh(ag.staticBody, this.sharedStaticMat);
    alchemistBodyMesh.name = 'alchemistTableCopperCoilAndMortarBody';
    alchemistBodyMesh.frustumCulled = false;

    const emeraldPhialMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.36, ALCHEMIST_MAX_HDR, 0.88),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const emeraldPhialsMesh = new THREE.Mesh(ag.elixirEmissivePhials, emeraldPhialMat);
    emeraldPhialsMesh.name = 'alchemistEmeraldElixirPhials';
    emeraldPhialsMesh.frustumCulled = false;

    const amberPhialMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ALCHEMIST_MAX_HDR, 1.24, 0.28),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const amberPhialsMesh = new THREE.Mesh(ag.amberPhialsGlow, amberPhialMat);
    amberPhialsMesh.name = 'alchemistAmberElixirPhials';
    amberPhialsMesh.frustumCulled = false;

    const rubyPhialMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ALCHEMIST_MAX_HDR, 0.36, 0.52),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const rubyPhialsMesh = new THREE.Mesh(ag.rubyPhialsGlow, rubyPhialMat);
    rubyPhialsMesh.name = 'alchemistRubyElixirPhials';
    rubyPhialsMesh.frustumCulled = false;

    // Simmering Emerald Elixir Core inside Primary Cauldron-Flask
    const primaryElixirMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WORKSHOP_UV_VERT,
        fragmentShader: ALEMBIC_ELIXIR_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uIntensity: { value: 1.0 },
          uDeepElixir: { value: new THREE.Color(0.08, 0.72, 0.34) },
          uBrightElixir: { value: new THREE.Color(0.46, ALCHEMIST_MAX_HDR, 0.94) },
        },
      }),
    );
    const primaryElixirMesh = new THREE.Mesh(ag.primaryElixirGeo, primaryElixirMat);
    primaryElixirMesh.name = 'alchemistSimmeringEmeraldElixir';
    primaryElixirMesh.position.set(-0.36, 1.36, 0.02);
    primaryElixirMesh.renderOrder = 1;
    primaryElixirMesh.frustumCulled = false;

    // Glowing Amber-Gold Distilled Elixir inside Receiving Decanter
    const decanterElixirMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WORKSHOP_UV_VERT,
        fragmentShader: ALEMBIC_ELIXIR_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uIntensity: { value: 1.0 },
          uDeepElixir: { value: new THREE.Color(1.08, 0.56, 0.08) },
          uBrightElixir: { value: new THREE.Color(ALCHEMIST_MAX_HDR, 1.32, 0.32) },
        },
      }),
    );
    const decanterElixirMesh = new THREE.Mesh(ag.decanterElixirGeo, decanterElixirMat);
    decanterElixirMesh.name = 'alchemistReceivingAmberElixir';
    decanterElixirMesh.position.set(0.9, 0.99, 0.07);
    decanterElixirMesh.renderOrder = 1;
    decanterElixirMesh.frustumCulled = false;

    // Translucent Fresnel Glass Vessels (`ALEMBIC_GLASS_FRAG`, crystal-clear center + crisp rim)
    const primaryGlassMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: ALEMBIC_GLASS_VERT,
        fragmentShader: ALEMBIC_GLASS_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uGlassTint: { value: new THREE.Color(0.32, 0.72, 0.7) },
          uRimColor: { value: new THREE.Color(1.08, 1.54, 1.58) },
          uIntensity: { value: 1.0 },
        },
      }),
    );
    const primaryGlassMesh = new THREE.Mesh(ag.primaryGlassShell, primaryGlassMat);
    primaryGlassMesh.name = 'alchemistPrimaryGlassCauldron';
    primaryGlassMesh.position.set(-0.36, 1.36, 0.02);
    primaryGlassMesh.renderOrder = 3;
    primaryGlassMesh.frustumCulled = false;

    const coolingGlassMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: ALEMBIC_GLASS_VERT,
        fragmentShader: ALEMBIC_GLASS_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uGlassTint: { value: new THREE.Color(0.24, 0.58, 0.66) },
          uRimColor: { value: new THREE.Color(0.86, 1.34, 1.48) },
          uIntensity: { value: 1.0 },
        },
      }),
    );
    const coolingGlassMesh = new THREE.Mesh(ag.coolingJacketGlass, coolingGlassMat);
    coolingGlassMesh.name = 'alchemistCondenserGlassJacket';
    coolingGlassMesh.position.set(0.44, 0, 0.02);
    coolingGlassMesh.renderOrder = 3;
    coolingGlassMesh.frustumCulled = false;

    const decanterGlassMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: ALEMBIC_GLASS_VERT,
        fragmentShader: ALEMBIC_GLASS_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uGlassTint: { value: new THREE.Color(0.54, 0.66, 0.68) },
          uRimColor: { value: new THREE.Color(1.36, 1.48, 1.54) },
          uIntensity: { value: 1.0 },
        },
      }),
    );
    const decanterGlassMesh = new THREE.Mesh(ag.decanterGlassShell, decanterGlassMat);
    decanterGlassMesh.name = 'alchemistReceivingDecanterGlass';
    decanterGlassMesh.position.set(0.9, 0.99, 0.07);
    decanterGlassMesh.renderOrder = 3;
    decanterGlassMesh.frustumCulled = false;

    // Articulated Simmering Spirit-Burner Flame (`spiritFlamePivot`)
    const spiritFlamePivot = new THREE.Group();
    spiritFlamePivot.name = 'spiritFlamePivot';
    spiritFlamePivot.position.set(-0.36, 1.135, 0.02);
    const spiritFlameMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WORKSHOP_UV_VERT,
        fragmentShader: SPIRIT_FLAME_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uIntensity: { value: 1.0 },
          uBaseBlue: { value: new THREE.Color(0.32, 0.94, ALCHEMIST_MAX_HDR) },
          uMidGold: { value: new THREE.Color(ALCHEMIST_MAX_HDR, 1.24, 0.34) },
          uTipAmber: { value: new THREE.Color(ALCHEMIST_MAX_HDR, 0.84, 0.18) },
        },
      }),
    );
    const spiritFlameMesh = new THREE.Mesh(ag.spiritFlameGeo, spiritFlameMat);
    spiritFlameMesh.name = 'alchemistSpiritBurnerFlame';
    spiritFlameMesh.renderOrder = 4;
    spiritFlameMesh.frustumCulled = false;
    spiritFlamePivot.add(spiritFlameMesh);

    // Rising Emerald Alchemy Vapor Bubbles (`vaporBubblesPivot`)
    const vaporBubblesPivot = new THREE.Group();
    vaporBubblesPivot.name = 'vaporBubblesPivot';
    vaporBubblesPivot.position.set(-0.36, 1.42, 0.02);
    const bubbleMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.52, ALCHEMIST_MAX_HDR, 1.04),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const vaporBubbles: THREE.Mesh[] = [];
    for (let m = 0; m < VAPOR_BUBBLE_COUNT; m++) {
      const vb = new THREE.Mesh(ag.vaporBubbleGeo, bubbleMat);
      vb.name = `alchemistVaporBubble_${m}`;
      vb.renderOrder = 2;
      vb.frustumCulled = false;
      vaporBubblesPivot.add(vb);
      vaporBubbles.push(vb);
    }

    alchemistRoot.add(
      alchemistBodyMesh,
      emeraldPhialsMesh,
      amberPhialsMesh,
      rubyPhialsMesh,
      primaryElixirMesh,
      decanterElixirMesh,
      primaryGlassMesh,
      coolingGlassMesh,
      decanterGlassMesh,
      spiritFlamePivot,
      vaporBubblesPivot,
    );
    root.add(alchemistRoot);

    const alchemistRig: AlchemistSlotRig = {
      root: alchemistRoot,
      spiritFlamePivot,
      vaporBubblesPivot,
      bubbles: vaporBubbles,
      spiritFlameMat,
      primaryElixirMat,
      decanterElixirMat,
      primaryGlassMat,
      coolingGlassMat,
      decanterGlassMat,
      emeraldPhialMat,
      amberPhialMat,
      rubyPhialMat,
      bubbleMat,
    };

    // ------------------------------------------------------------------------
    // Kind 2: Starweaver Loom Frame (`starweaver_loom_frame`)
    // ------------------------------------------------------------------------
    const starweaverRoot = new THREE.Group();
    starweaverRoot.name = 'starweaver_loom_frame';
    starweaverRoot.visible = false;

    const starweaverBodyMesh = new THREE.Mesh(sg.staticBody, this.sharedStaticMat);
    starweaverBodyMesh.name = 'starweaverCathedralLoomAndBobbins';
    starweaverBodyMesh.frustumCulled = false;

    const keystoneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.68, 1.56, STARWEAVER_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const keystoneMesh = new THREE.Mesh(sg.keystoneGlow, keystoneMat);
    keystoneMesh.name = 'starweaverCelestialKeystoneGem';
    keystoneMesh.frustumCulled = false;

    // Articulated Rotating Celestial Spindle (`spindlePivot`, `y = 2.48m`)
    const spindlePivot = new THREE.Group();
    spindlePivot.name = 'spindlePivot';
    spindlePivot.position.set(0, 2.48, 0);
    const spindleMesh = new THREE.Mesh(sg.spindleStatic, this.sharedStaticMat);
    spindleMesh.name = 'starweaverCelestialWarpSpindle';
    spindleMesh.frustumCulled = false;
    const spindleGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.84, 1.58, STARWEAVER_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const spindleGlowMesh = new THREE.Mesh(sg.spindleStarGlow, spindleGlowMat);
    spindleGlowMesh.name = 'starweaverSpindleStarNodes';
    spindleGlowMesh.frustumCulled = false;
    spindlePivot.add(spindleMesh, spindleGlowMesh);

    // Articulated Gliding Celestial Crescent Shuttle (`shuttlePivot`)
    const shuttlePivot = new THREE.Group();
    shuttlePivot.name = 'shuttlePivot';
    shuttlePivot.position.set(0, 1.58, 0.11);
    const shuttleMesh = new THREE.Mesh(sg.shuttleStatic, this.sharedStaticMat);
    shuttleMesh.name = 'starweaverCelestialShuttle';
    shuttleMesh.frustumCulled = false;
    const shuttleGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.64, 1.56, STARWEAVER_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const shuttleGlowMesh = new THREE.Mesh(sg.shuttleCoreGlow, shuttleGlowMat);
    shuttleGlowMesh.name = 'starweaverShuttleThreadCore';
    shuttleGlowMesh.frustumCulled = false;
    shuttlePivot.add(shuttleMesh, shuttleGlowMesh);

    // Vertex-Animated Iridescent Star-Silk Tapestry (`y = 0.65..2.42m`)
    const tapestryMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: STAR_SILK_VERT,
        fragmentShader: STAR_SILK_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uIntensity: { value: 1.0 },
          uSilkCore: { value: new THREE.Color(0.06, 0.09, 0.28) },
          uSilkSheen: { value: new THREE.Color(0.18, 0.34, 0.68) },
          uGoldThread: { value: new THREE.Color(STARWEAVER_MAX_HDR, 1.38, 0.46) },
          uCyanStar: { value: new THREE.Color(0.56, 1.54, STARWEAVER_MAX_HDR) },
        },
      }),
    );
    const tapestryMesh = new THREE.Mesh(sg.tapestryGeo, tapestryMat);
    tapestryMesh.name = 'starweaverIridescentStarSilkTapestry';
    tapestryMesh.position.set(0, 0.65, 0);
    tapestryMesh.renderOrder = 2;
    tapestryMesh.frustumCulled = false;

    starweaverRoot.add(
      starweaverBodyMesh,
      keystoneMesh,
      spindlePivot,
      shuttlePivot,
      tapestryMesh,
    );
    root.add(starweaverRoot);

    const starweaverRig: StarweaverSlotRig = {
      root: starweaverRoot,
      spindlePivot,
      shuttlePivot,
      tapestryMat,
      keystoneMat,
      spindleGlowMat,
      shuttleGlowMat,
    };

    // ------------------------------------------------------------------------
    // Kind 3: Void Transmuter Caldera (`void_transmuter_caldera`)
    // ------------------------------------------------------------------------
    const voidRoot = new THREE.Group();
    voidRoot.name = 'void_transmuter_caldera';
    voidRoot.visible = false;

    const voidBodyMesh = new THREE.Mesh(vg.staticBody, this.sharedStaticMat);
    voidBodyMesh.name = 'voidCalderaBasinTalonsAndPedestals';
    voidBodyMesh.frustumCulled = false;

    const basinSigilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.48, 0.64, VOID_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const basinSigilMesh = new THREE.Mesh(vg.basinSigilGlow, basinSigilMat);
    basinSigilMesh.name = 'voidCalderaSigilAndTalonVeins';
    basinSigilMesh.frustumCulled = false;

    // Unobstructed Churning Liquid Void Pool (`y = 0.86m`, inside open rim!)
    const voidPoolMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WORKSHOP_UV_VERT,
        fragmentShader: VOID_POOL_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uIntensity: { value: 1.0 },
          uVoidCore: { value: new THREE.Color(0.05, 0.02, 0.12) },
          uAmethystFlow: { value: new THREE.Color(1.44, 0.44, VOID_MAX_HDR) },
          uGoldFilament: { value: new THREE.Color(VOID_MAX_HDR, 1.28, 0.36) },
        },
      }),
    );
    const voidPoolMesh = new THREE.Mesh(vg.voidPoolGeo, voidPoolMat);
    voidPoolMesh.name = 'voidCalderaLiquidVoidPool';
    voidPoolMesh.position.set(0, 0.86, 0);
    voidPoolMesh.renderOrder = 2;
    voidPoolMesh.frustumCulled = false;

    // Counter-Rotating Brass-and-Amethyst Astrolabe Focus Rings (`y = 2.15m`)
    const astrolabeOuterPivot = new THREE.Group();
    astrolabeOuterPivot.name = 'astrolabeOuterPivot';
    astrolabeOuterPivot.position.set(0, 2.15, 0);
    const astrolabeOuterMesh = new THREE.Mesh(vg.astrolabeOuterStatic, this.sharedStaticMat);
    astrolabeOuterMesh.name = 'voidAstrolabeOuterBrassRing';
    astrolabeOuterMesh.frustumCulled = false;
    const astrolabeOuterGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.52, 0.66, VOID_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const astrolabeOuterGlowMesh = new THREE.Mesh(vg.astrolabeOuterGlow, astrolabeOuterGlowMat);
    astrolabeOuterGlowMesh.name = 'voidAstrolabeOuterAmethystGems';
    astrolabeOuterGlowMesh.frustumCulled = false;
    astrolabeOuterPivot.add(astrolabeOuterMesh, astrolabeOuterGlowMesh);

    const astrolabeInnerPivot = new THREE.Group();
    astrolabeInnerPivot.name = 'astrolabeInnerPivot';
    astrolabeInnerPivot.position.set(0, 2.15, 0);
    const astrolabeInnerMesh = new THREE.Mesh(vg.astrolabeInnerStatic, this.sharedStaticMat);
    astrolabeInnerMesh.name = 'voidAstrolabeInnerBrassRing';
    astrolabeInnerMesh.frustumCulled = false;
    const astrolabeInnerGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(VOID_MAX_HDR, 1.26, 0.44),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const astrolabeInnerGlowMesh = new THREE.Mesh(vg.astrolabeInnerGlow, astrolabeInnerGlowMat);
    astrolabeInnerGlowMesh.name = 'voidAstrolabeInnerFocusNodes';
    astrolabeInnerGlowMesh.frustumCulled = false;
    astrolabeInnerPivot.add(astrolabeInnerMesh, astrolabeInnerGlowMesh);

    // Flanking Levitating Spinning Catalyst Prisms (`catalystPivotL`, `catalystPivotR`)
    const catalystPrismMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.52, 0.72, 1.76),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );

    const catalystPivotL = new THREE.Group();
    catalystPivotL.name = 'catalystPivotL';
    catalystPivotL.position.set(-1.44, 1.4, 0.42);
    const catFrameL = new THREE.Mesh(vg.catalystFrameStatic, this.sharedStaticMat);
    catFrameL.name = 'voidCatalystFrameLeft';
    catFrameL.frustumCulled = false;
    const catPrismL = new THREE.Mesh(vg.catalystPrismGlow, catalystPrismMat);
    catPrismL.name = 'voidCatalystPrismLeft';
    catPrismL.frustumCulled = false;
    catalystPivotL.add(catFrameL, catPrismL);

    const catalystPivotR = new THREE.Group();
    catalystPivotR.name = 'catalystPivotR';
    catalystPivotR.position.set(1.44, 1.4, 0.42);
    const catFrameR = new THREE.Mesh(vg.catalystFrameStatic, this.sharedStaticMat);
    catFrameR.name = 'voidCatalystFrameRight';
    catFrameR.frustumCulled = false;
    const catPrismR = new THREE.Mesh(vg.catalystPrismGlow, catalystPrismMat);
    catPrismR.name = 'voidCatalystPrismRight';
    catPrismR.frustumCulled = false;
    catalystPivotR.add(catFrameR, catPrismR);

    // Rising Amethyst Transmutation Motes (`voidMotesPivot`)
    const voidMotesPivot = new THREE.Group();
    voidMotesPivot.name = 'voidMotesPivot';
    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.58, 0.84, VOID_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const voidMotes: THREE.Mesh[] = [];
    for (let m = 0; m < VOID_MOTE_COUNT; m++) {
      const vm = new THREE.Mesh(vg.voidMoteGeo, moteMat);
      vm.name = `voidTransmuterMote_${m}`;
      vm.renderOrder = 4;
      vm.frustumCulled = false;
      voidMotesPivot.add(vm);
      voidMotes.push(vm);
    }

    voidRoot.add(
      voidBodyMesh,
      basinSigilMesh,
      voidPoolMesh,
      astrolabeOuterPivot,
      astrolabeInnerPivot,
      catalystPivotL,
      catalystPivotR,
      voidMotesPivot,
    );
    root.add(voidRoot);

    const voidCalderaRig: VoidCalderaSlotRig = {
      root: voidRoot,
      astrolabeOuterPivot,
      astrolabeInnerPivot,
      catalystPivotL,
      catalystPivotR,
      voidMotesPivot,
      motes: voidMotes,
      voidPoolMat,
      basinSigilMat,
      astrolabeOuterGlowMat,
      astrolabeInnerGlowMat,
      catalystPrismMat,
      moteMat,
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
      targetIntensity: 1,
      workIntensity: 1,
      proximityFactor: 0,
      root,
      forge: forgeRig,
      alchemist: alchemistRig,
      starweaver: starweaverRig,
      voidCaldera: voidCalderaRig,
    };
  }

  private bindSlot(slot: WorkshopSlot, entry: GuildWorkshopInstance, kindIdx: number): void {
    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : 1.0;
    const targetIntensity = resolveTargetIntensity(entry);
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
    slot.targetIntensity = targetIntensity;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    slot.forge.root.visible = kindIdx === 0;
    slot.alchemist.root.visible = kindIdx === 1;
    slot.starweaver.root.visible = kindIdx === 2;
    slot.voidCaldera.root.visible = kindIdx === 3;

    if (entry.snapIntensity === true) {
      slot.workIntensity = targetIntensity;
    } else if (changedKindOrId) {
      slot.workIntensity = entry.snapIntensity === false ? 0 : targetIntensity;
    }

    if (changedKindOrId) {
      slot.proximityFactor = 0;
      const basePhase = safeSeed * TAU;
      slot.forge.emberTroughMat.uniforms.uPhase.value = basePhase;
      slot.forge.quenchWaterMat.uniforms.uPhase.value = basePhase * 1.1;

      slot.alchemist.spiritFlameMat.uniforms.uPhase.value = basePhase;
      slot.alchemist.primaryElixirMat.uniforms.uPhase.value = basePhase * 1.15;
      slot.alchemist.decanterElixirMat.uniforms.uPhase.value = basePhase * 1.3;

      slot.starweaver.tapestryMat.uniforms.uPhase.value = basePhase;

      slot.voidCaldera.voidPoolMat.uniforms.uPhase.value = basePhase;
    }
  }

  private resetSlot(slot: WorkshopSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.targetIntensity = 0;
    slot.workIntensity = 0;
    slot.proximityFactor = 0;
    slot.root.visible = false;
    slot.forge.root.visible = false;
    slot.alchemist.root.visible = false;
    slot.starweaver.root.visible = false;
    slot.voidCaldera.root.visible = false;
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

  setWorkshop(entry: GuildWorkshopInstance): boolean {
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

  removeWorkshop(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncWorkshops(
    entries: readonly GuildWorkshopInstance[],
    dt: number,
    timeSec: number,
    camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
  ): void {
    if (this.disposed) return;

    this.slotMatched.fill(0);

    if (entries && typeof entries.length === 'number') {
      // Pass 1: update already-active IDs in place (zero allocation)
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

      // Pass 3: allocate free slots for newly added entries (deduplicating repeated IDs)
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

    const proxSmooth = safeDt > 0 ? 1 - Math.exp(-safeDt * 5.5) : 1;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      // Smoothly ramp `workIntensity` toward `targetIntensity` over `dt`
      if (safeDt > 0 && slot.workIntensity !== slot.targetIntensity) {
        const diff = slot.targetIntensity - slot.workIntensity;
        const rampRate = diff > 0 ? 1.4 : 1.9;
        const maxStep = safeDt * rampRate;
        if (Math.abs(diff) <= maxStep) {
          slot.workIntensity = slot.targetIntensity;
        } else {
          slot.workIntensity = clamp(slot.workIntensity + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      // Compute subtle proximity boost within GUILD_WORKSHOPS_PROXIMITY_RADIUS (9.0m)
      let targetProx = 0;
      if (hasCamPos) {
        const dx = cx - slot.x;
        const dy = hasCamY ? cy - slot.y : 0;
        const dz = cz - slot.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < GUILD_WORKSHOPS_PROXIMITY_RADIUS) {
          targetProx = smoothstep(GUILD_WORKSHOPS_PROXIMITY_RADIUS, 1.8, dist);
        }
      }
      slot.proximityFactor = clamp(lerp(slot.proximityFactor, targetProx, proxSmooth), 0, 1);

      this.animateSlot(slot, safeTime);
    }
  }

  private animateSlot(slot: WorkshopSlot, time: number): void {
    const kindIdx = slot.kindIdx;
    if (kindIdx < 0 || kindIdx > 3) return;

    const w = clamp(slot.workIntensity, 0, 1);
    const prox = clamp(slot.proximityFactor, 0, 1) * w;
    const phase = slot.seed * TAU;
    const breath = 0.92 + 0.08 * Math.sin(time * 3.0 + phase);
    const lumFactor = clamp(lerp(0.28, 0.9, w) + prox * 0.1, 0.22, 1.0) * breath;
    const effInt = clamp(w + prox * 0.12, 0, 1);

    if (kindIdx === 0) {
      // Kind 0: Runesmith Hearth Forge
      const rig = slot.forge;

      // Rhythmic alternating bellows pumping cycle (sharp compression blast, slower intake!)
      const pumpSpeed = lerp(0.85, 2.35, w) + prox * 0.35;
      const rawWave = Math.sin(time * pumpSpeed + phase);
      const openAmt = 0.5 + 0.5 * rawWave;
      // Compression surge peaks right as bellows squeeze shut
      const compressSurge = Math.pow(1 - openAmt, 1.8);

      const upperAngle = lerp(-0.04, -0.22, openAmt * (0.28 + 0.72 * w));
      const lowerAngle = lerp(0.03, 0.14, openAmt * (0.28 + 0.72 * w));
      rig.bellowsUpperPivot.rotation.set(0, 0, upperAngle);
      rig.bellowsLowerPivot.rotation.set(0, 0, lowerAngle);
      const pleatScaleY = lerp(0.56, 1.24, openAmt * (0.3 + 0.7 * w));
      rig.bellowsPleatsPivot.scale.set(1, pleatScaleY, 1);

      // Synchronize coal-ember trough glow with bellows blast surge
      rig.emberTroughMat.uniforms.uTime.value = time;
      rig.emberTroughMat.uniforms.uIntensity.value = effInt;
      rig.emberTroughMat.uniforms.uBellowsSurge.value = compressSurge;

      rig.quenchWaterMat.uniforms.uTime.value = time;

      // Rising forge sparks surging upward into the vaulted stone hood
      const sparksActive = w > 0.03;
      rig.forgeSparksPivot.visible = sparksActive;
      if (sparksActive) {
        const sparkRate = 0.42 + 0.22 * compressSurge * w;
        for (let m = 0; m < FORGE_SPARK_COUNT; m++) {
          const sp = rig.sparks[m];
          const frac = m / FORGE_SPARK_COUNT;
          const cyc = (time * sparkRate + frac + slot.seed) % 1.0;
          const ang = frac * TAU + time * 1.65 + cyc * 2.5 + phase;
          const rad = lerp(0.14, 0.32, Math.sin(cyc * Math.PI));
          sp.position.set(
            Math.cos(ang) * rad,
            cyc * lerp(0.45, 0.92, w),
            Math.sin(ang) * rad * 0.78,
          );
          sp.rotation.set(time * 2.4 + m, ang, time * 1.8 + m);
          const sc = Math.max(0.05, Math.sin(cyc * Math.PI) * lerp(0.42, 1.15, w));
          sp.scale.set(sc, sc, sc);
        }
      }

      const surgeLum = clamp(lumFactor * (0.94 + 0.1 * compressSurge), 0.22, 1.0);
      setClampedRGB(SCRATCH_COLOR, FORGE_MAX_HDR * surgeLum, 1.18 * surgeLum, 0.34 * surgeLum, FORGE_MAX_HDR);
      rig.anvilRuneMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, FORGE_MAX_HDR * surgeLum, 1.12 * surgeLum, 0.24 * surgeLum, FORGE_MAX_HDR);
      rig.sparkMat.color.copy(SCRATCH_COLOR);
      return;
    }

    if (kindIdx === 1) {
      // Kind 1: Alchemist Distillery Bench
      const rig = slot.alchemist;

      rig.primaryElixirMat.uniforms.uTime.value = time;
      rig.primaryElixirMat.uniforms.uIntensity.value = effInt;
      rig.decanterElixirMat.uniforms.uTime.value = time;
      rig.decanterElixirMat.uniforms.uIntensity.value = effInt;
      rig.primaryGlassMat.uniforms.uIntensity.value = effInt;
      rig.coolingGlassMat.uniforms.uIntensity.value = effInt;
      rig.decanterGlassMat.uniforms.uIntensity.value = effInt;

      // Simmering spirit-burner flame beneath cauldron-flask
      const flameActive = w > 0.025;
      rig.spiritFlamePivot.visible = flameActive;
      if (flameActive) {
        const fScaleXZ = lerp(0.48, 1.0 + prox * 0.08, w);
        const fScaleY =
          lerp(0.28, 1.0 + prox * 0.1, w) * (0.94 + 0.06 * Math.sin(time * 9.2 + phase));
        rig.spiritFlamePivot.scale.set(fScaleXZ, fScaleY, fScaleXZ);
        rig.spiritFlamePivot.rotation.set(
          Math.sin(time * 3.8 + phase) * 0.04,
          time * 0.7 + phase,
          Math.cos(time * 3.1 + phase) * 0.04,
        );
        rig.spiritFlameMat.uniforms.uTime.value = time;
        rig.spiritFlameMat.uniforms.uIntensity.value = effInt;
      }

      // Rising emerald alchemy vapor bubbles inside glass cauldron-flask
      rig.vaporBubblesPivot.visible = flameActive;
      if (flameActive) {
        for (let m = 0; m < VAPOR_BUBBLE_COUNT; m++) {
          const vb = rig.bubbles[m];
          const frac = m / VAPOR_BUBBLE_COUNT;
          const cyc = (time * 0.45 + frac + slot.seed) % 1.0;
          const ang = frac * TAU + time * 1.4 + cyc * 3.0 + phase;
          const rad = lerp(0.08, 0.14, 1 - cyc) * (1 - cyc * 0.55);
          vb.position.set(Math.cos(ang) * rad, cyc * 0.42, Math.sin(ang) * rad);
          vb.rotation.set(time * 1.5 + m, ang, time * 1.2 + m);
          const sc = Math.max(0.08, Math.sin(cyc * Math.PI) * lerp(0.48, 1.05, w));
          vb.scale.set(sc, sc, sc);
        }
      }

      setClampedRGB(SCRATCH_COLOR, 0.36 * lumFactor, ALCHEMIST_MAX_HDR * lumFactor, 0.88 * lumFactor, ALCHEMIST_MAX_HDR);
      rig.emeraldPhialMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, ALCHEMIST_MAX_HDR * lumFactor, 1.24 * lumFactor, 0.28 * lumFactor, ALCHEMIST_MAX_HDR);
      rig.amberPhialMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, ALCHEMIST_MAX_HDR * lumFactor, 0.36 * lumFactor, 0.52 * lumFactor, ALCHEMIST_MAX_HDR);
      rig.rubyPhialMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 0.52 * lumFactor, ALCHEMIST_MAX_HDR * lumFactor, 1.04 * lumFactor, ALCHEMIST_MAX_HDR);
      rig.bubbleMat.color.copy(SCRATCH_COLOR);
      return;
    }

    if (kindIdx === 2) {
      // Kind 2: Starweaver Loom Frame
      const rig = slot.starweaver;

      // Continuously rotating celestial-constellation warp spindle around X axis
      const spinSpeed = lerp(0.45, 1.45, w) + prox * 0.3;
      rig.spindlePivot.rotation.set(time * spinSpeed + phase, 0, 0);

      // Gliding celestial crescent shuttle sliding smoothly left-and-right across warp frame
      const shuttleWave = Math.sin(time * lerp(0.65, 1.55, w) + phase);
      // Slight cubic shaping so shuttle dwells cleanly near reversals like a real loom
      const shuttlePos = Math.tanh(shuttleWave * 1.35) * 0.68;
      const shuttleVel = Math.cos(time * lerp(0.65, 1.55, w) + phase);
      rig.shuttlePivot.position.set(
        shuttlePos,
        1.56 + Math.sin(time * 2.1 + phase) * 0.04,
        0.11 + Math.abs(shuttleWave) * 0.02,
      );
      rig.shuttlePivot.rotation.set(
        0,
        shuttleVel * 0.14,
        -shuttleVel * 0.06,
      );

      // Gently rippling vertex-animated iridescent star-silk tapestry
      rig.tapestryMat.uniforms.uTime.value = time;
      rig.tapestryMat.uniforms.uIntensity.value = effInt;

      setClampedRGB(SCRATCH_COLOR, 0.68 * lumFactor, 1.56 * lumFactor, STARWEAVER_MAX_HDR * lumFactor, STARWEAVER_MAX_HDR);
      rig.keystoneMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 0.84 * lumFactor, 1.58 * lumFactor, STARWEAVER_MAX_HDR * lumFactor, STARWEAVER_MAX_HDR);
      rig.spindleGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 0.64 * lumFactor, 1.56 * lumFactor, STARWEAVER_MAX_HDR * lumFactor, STARWEAVER_MAX_HDR);
      rig.shuttleGlowMat.color.copy(SCRATCH_COLOR);
      return;
    }

    // Kind 3: Void Transmuter Caldera
    const rig = slot.voidCaldera;

    rig.voidPoolMat.uniforms.uTime.value = time;
    rig.voidPoolMat.uniforms.uIntensity.value = effInt;

    // Counter-rotating engraved brass-and-amethyst astrolabe focus rings (`y = 2.15m`)
    const ringSpeed = lerp(0.35, 1.05, w) + prox * 0.25;
    const hoverBob = Math.sin(time * 1.85 + phase) * (0.03 + 0.025 * w);

    rig.astrolabeOuterPivot.position.set(0, 2.15 + hoverBob * 0.7, 0);
    rig.astrolabeOuterPivot.rotation.set(
      0.42 + Math.sin(time * 0.75 + phase) * 0.12,
      time * ringSpeed + phase,
      -0.26 + Math.cos(time * 0.68 + phase) * 0.1,
    );

    rig.astrolabeInnerPivot.position.set(0, 2.15 + hoverBob, 0);
    rig.astrolabeInnerPivot.rotation.set(
      -0.52 + Math.cos(time * 0.86 + phase) * 0.14,
      -time * (ringSpeed * 1.42) - phase,
      0.34 + Math.sin(time * 0.78 + phase) * 0.12,
    );

    // Flanking softly levitating spinning faceted amethyst & gold catalyst prisms
    const catBobL = Math.sin(time * 2.2 + phase) * 0.045;
    const catBobR = Math.sin(time * 2.2 + phase + Math.PI * 0.85) * 0.045;
    const catSpin = lerp(0.55, 1.35, w);
    rig.catalystPivotL.position.set(-1.44, 1.4 + catBobL, 0.42);
    rig.catalystPivotL.rotation.set(
      0.14 * Math.sin(time * 1.3 + phase),
      time * catSpin + phase,
      0.1 * Math.cos(time * 1.1 + phase),
    );
    rig.catalystPivotR.position.set(1.44, 1.4 + catBobR, 0.42);
    rig.catalystPivotR.rotation.set(
      -0.14 * Math.sin(time * 1.3 + phase),
      -time * catSpin - phase,
      -0.1 * Math.cos(time * 1.1 + phase),
    );

    // Rising amethyst & gold transmutation motes ascending from churning void pool through astrolabe
    const motesActive = w > 0.03;
    rig.voidMotesPivot.visible = motesActive;
    if (motesActive) {
      for (let m = 0; m < VOID_MOTE_COUNT; m++) {
        const vm = rig.motes[m];
        const frac = m / VOID_MOTE_COUNT;
        const cyc = (time * 0.34 + frac + slot.seed) % 1.0;
        const ang = frac * TAU - time * 1.25 + cyc * 2.8 + phase;
        const rad = lerp(0.28, 0.72, Math.sin(cyc * Math.PI));
        vm.position.set(Math.cos(ang) * rad, 0.92 + cyc * lerp(1.1, 2.15, w), Math.sin(ang) * rad);
        vm.rotation.set(time * 2.1 + m, ang, time * 1.7 + m);
        const sc = Math.max(0.05, Math.sin(cyc * Math.PI) * lerp(0.44, 1.12, w));
        vm.scale.set(sc, sc, sc);
      }
    }

    setClampedRGB(SCRATCH_COLOR, 1.48 * lumFactor, 0.64 * lumFactor, VOID_MAX_HDR * lumFactor, VOID_MAX_HDR);
    rig.basinSigilMat.color.copy(SCRATCH_COLOR);
    setClampedRGB(SCRATCH_COLOR, 1.52 * lumFactor, 0.66 * lumFactor, VOID_MAX_HDR * lumFactor, VOID_MAX_HDR);
    rig.astrolabeOuterGlowMat.color.copy(SCRATCH_COLOR);
    setClampedRGB(SCRATCH_COLOR, VOID_MAX_HDR * lumFactor, 1.26 * lumFactor, 0.44 * lumFactor, VOID_MAX_HDR);
    rig.astrolabeInnerGlowMat.color.copy(SCRATCH_COLOR);
    setClampedRGB(SCRATCH_COLOR, 1.52 * lumFactor, 0.72 * lumFactor, 1.76 * lumFactor, VOID_MAX_HDR);
    rig.catalystPrismMat.color.copy(SCRATCH_COLOR);
    setClampedRGB(SCRATCH_COLOR, 1.58 * lumFactor, 0.84 * lumFactor, VOID_MAX_HDR * lumFactor, VOID_MAX_HDR);
    rig.moteMat.color.copy(SCRATCH_COLOR);
  }

  getWorkIntensity(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].workIntensity;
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
