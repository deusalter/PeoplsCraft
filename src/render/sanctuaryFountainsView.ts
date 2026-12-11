// Sculpted 3D Monumental Sanctuary Fountains & Elemental Wellsprings (`SanctuaryFountainsView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental sanctuary water fountains & elemental wellsprings across PeoplsCraft biomes
// (strict flush grounding minY = 0.0000, width ~3.4m-3.7m, height ~3.75m-4.15m):
//   1. Dawn Sunbasin Fountain (`dawn_sunbasin_fountain`, Sanctuary Town Square,
//      ~3.70m W x 3.85m H, minY = 0.0000):
//      - Octagonal stepped ivory-limestone & brushed-gold curb (y = 0.00..0.72m, R = 1.82m)
//        with chamfered marble plinth, hollow molded octagonal catch-basin parapet wall,
//        8 corner brushed-gold lion-boss relief medallions, and recessed dark-marble floor.
//      - 12-flute ivory-limestone central pedestal & two graduated scalloped overflow bowls
//        (lower y = 1.65m R = 1.05m, upper y = 2.68m R = 0.58m) topped by a rotating gilded
//        sunburst finial spout (`sunFinialPivot` at y = 3.42m, peak y = 3.85m).
//      - Arched translucent sunlit water-jets (`waterJetsMesh` + `SUNLIT_WATER_JET_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.74 HDR) cascading between tiers into an
//        animated concentric ripple basin (`basinPoolMesh` + `SUNLIT_POOL_FRAG`, <= 1.72 HDR)
//        plus rising faceted warm-gold mist motes (`mistMotesPivot`).
//   2. Glacial Spring Basin (`glacial_spring_basin`, Frostpeak Terrace,
//      ~3.40m W x 3.75m H, minY = 0.0000):
//      - Hexagonal dark-granite & sapphire ice-buttress curb (y = 0.00..0.68m, R = 1.68m)
//        anchored at its 6 corners by faceted sapphire & frost-blue ice-crystal buttress
//        clusters, 3 soaring outer cathedral ice-ribs rising to y = 3.75m, and silver bands.
//      - Central sculpted 6-petal crystalline icicle-lotus spire (y = 0.22..2.55m) opening
//        upward to cradle a levitating faceted cryo-core orb (`frostCorePivot` at y = 2.95m,
//        centered at (0,0,0), >= 24cm clearance, <= 1.76 HDR).
//      - Translucent frozen waterfall curtains (`iceCurtainMesh` + `CRYO_WATERFALL_FRAG`)
//        cascading into an icy-cyan spring pool (`icePoolMesh` + `CRYO_POOL_FRAG`, <= 1.74 HDR)
//        with 6 orbiting diamond frost-motes (`frostMotesPivot` at y = 2.45m, R = 1.08m, >= 28cm clear).
//   3. Tempest Aether Geyser (`tempest_aether_geyser`, Sky Citadel Garden,
//      ~3.50m W x 4.15m H, minY = 0.0000):
//      - Beveled octagonal storm-slate & bronze-banded catch-basin (y = 0.00..0.70m, R = 1.72m)
//        wrapped with riveted antique-bronze & verdigris-copper bands + recessed aqua-cyan
//        drain pool (`aetherPoolMesh` at y = 0.54m, `AETHER_POOL_FRAG`, <= 1.74 HDR).
//      - 4 curved riveted verdigris-copper & bronze hydro-conduit arches (y = 0.56..2.55m,
//        R_tip = 0.96m -> >= 18cm outside outer gyro-ring).
//      - Two counter-rotating levitating water-and-aether gyro-rings (`gyroOuterPivot` R = 0.72m,
//        `gyroInnerPivot` R = 0.50m at y = 2.55m, centered at (0,0,0), >= 15cm radial clearance).
//      - Rising helical aqua-gold fountain plume (`geyserPlumeMesh` + `AETHER_GEYSER_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.76 HDR, R <= 0.29m through rings -> >= 17cm clear)
//        fanning to y = 4.15m + swirling gale-spray droplets (`sprayDropletsPivot`).
//   4. Nightlord Ichor Font (`nightlord_ichor_font`, Hollow Sanctum Courtyard,
//      ~3.50m W x 3.90m H, minY = 0.0000):
//      - 3-tier terraced octagonal volcanic-basalt dais & beveled obsidian chalice basin
//        (y = 0.00..0.92m, R = 1.72m) inlaid with burnished-gold rims & violet rune notches.
//      - 4 inward-curving S-swept gilded obsidian serpent-rib struts (y = 0.76..3.65m,
//        outer crown finials to y = 3.90m, clear open core R_inner >= 0.90m).
//      - Dark mirror-ichor pool (`ichorPoolMesh` + `ICHOR_POOL_FRAG`, <= 1.76 HDR) with slow
//        concentric golden-amethyst rift ripples.
//      - Hovering fractured Dark-Sun drop-orb (`darkSunDropPivot` at y = 2.48m, centered at (0,0,0),
//        R = 0.34m, crimson-amethyst & gold cleft seam <= 1.78 HDR) surrounded by rising ember-ash
//        wisps (`ichorWispMesh` + `ICHOR_WISP_FRAG`, NormalBlending, depthWrite: false, <= 1.78 HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed & swept geometry (zero raw cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`SANCTUARY_FOUNTAIN_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Smooth organic water/aether/ichor shaders: low-center grazing Fresnel, smooth radial
//     concentric ripples (`length(vUv - 0.5)`), and smooth longitudinal flow ribbons.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) on ALL solid parts.
//   - Zero per-frame heap allocations inside `setFountain`, `removeFountain`, `syncFountains`,
//     `setFountainFlowing`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type SanctuaryFountainKind =
  | 'dawn_sunbasin_fountain'
  | 'glacial_spring_basin'
  | 'tempest_aether_geyser'
  | 'nightlord_ichor_font';

export const SANCTUARY_FOUNTAIN_MAX_HDR = 1.8;
export const SANCTUARY_FOUNTAIN_PROXIMITY_RADIUS = 12.0;
export const SANCTUARY_FOUNTAIN_DEFAULT_POOL_SIZE = 8;
export const SANCTUARY_FOUNTAIN_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const SANCTUARY_FOUNTAIN_MAX_VERT_COLOR = 0.9;

export const SANCTUARY_FOUNTAIN_KINDS: readonly SanctuaryFountainKind[] = [
  'dawn_sunbasin_fountain',
  'glacial_spring_basin',
  'tempest_aether_geyser',
  'nightlord_ichor_font',
] as const;

export interface SanctuaryFountainSpec {
  readonly kind: SanctuaryFountainKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly basinRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const SANCTUARY_FOUNTAIN_SPECS: Readonly<
  Record<SanctuaryFountainKind, SanctuaryFountainSpec>
> = {
  dawn_sunbasin_fountain: {
    kind: 'dawn_sunbasin_fountain',
    label: 'Dawn Sunbasin Fountain',
    roleTheme: 'Sanctuary Town Square',
    basinRadius: 1.82,
    approxWidth: 3.7,
    approxHeight: 3.85,
    accentHex: 0xf5b942,
  },
  glacial_spring_basin: {
    kind: 'glacial_spring_basin',
    label: 'Glacial Spring Basin',
    roleTheme: 'Frostpeak Terrace',
    basinRadius: 1.68,
    approxWidth: 3.4,
    approxHeight: 3.75,
    accentHex: 0x5ad8ff,
  },
  tempest_aether_geyser: {
    kind: 'tempest_aether_geyser',
    label: 'Tempest Aether Geyser',
    roleTheme: 'Sky Citadel Garden',
    basinRadius: 1.72,
    approxWidth: 3.5,
    approxHeight: 4.15,
    accentHex: 0x45e0d0,
  },
  nightlord_ichor_font: {
    kind: 'nightlord_ichor_font',
    label: 'Nightlord Ichor Font',
    roleTheme: 'Hollow Sanctum Courtyard',
    basinRadius: 1.72,
    approxWidth: 3.5,
    approxHeight: 3.9,
    accentHex: 0xb852ff,
  },
};

export interface SanctuaryFountainSlot {
  id: string;
  kind: SanctuaryFountainKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  flowing?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface SanctuaryFountainsViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface SanctuaryFountainModelHandle {
  readonly group: THREE.Group;
  readonly kind: SanctuaryFountainKind;
  update(dt: number, time: number, flowFactor?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < SANCTUARY_FOUNTAIN_TOP_CAP_MAX_LINEAR_LUMA (0.65)
const DAWN_POOL_MAX_HDR = 1.72;
const DAWN_JET_MAX_HDR = 1.74;
const DAWN_MIST_MAX_HDR = 1.7;
const GLACIAL_POOL_MAX_HDR = 1.74;
const GLACIAL_CURTAIN_MAX_HDR = 1.74;
const GLACIAL_CORE_MAX_HDR = 1.76;
const GLACIAL_MOTE_MAX_HDR = 1.72;
const TEMPEST_POOL_MAX_HDR = 1.74;
const TEMPEST_GEYSER_MAX_HDR = 1.76;
const TEMPEST_TRIM_MAX_HDR = 1.74;
const TEMPEST_SPRAY_MAX_HDR = 1.74;
const NIGHTLORD_RUNE_MAX_HDR = 1.76;
const NIGHTLORD_POOL_MAX_HDR = 1.76;
const NIGHTLORD_ORB_SEAM_MAX_HDR = 1.78;
const NIGHTLORD_WISP_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'dawn_sunbasin_fountain':
      return 0;
    case 'glacial_spring_basin':
      return 1;
    case 'tempest_aether_geyser':
      return 2;
    case 'nightlord_ichor_font':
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

function sanitizeFinite(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function makeClampedColor(
  r: number,
  g: number,
  b: number,
  maxVal = SANCTUARY_FOUNTAIN_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, SANCTUARY_FOUNTAIN_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Sanctuary Fountains Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Dawn Sunbasin Fountain (Ivory Limestone, Dark Marble Basin, Brushed Gold, Warm Bronze)
  limestoneIvory: { base: [0.66, 0.61, 0.51], rim: [0.82, 0.76, 0.65], ao: 0.28, spec: 0.18, rimStr: 0.36 },
  limestoneMid: { base: [0.53, 0.48, 0.39], rim: [0.73, 0.67, 0.57], ao: 0.32, spec: 0.18, rimStr: 0.38 },
  limestoneShadow: { base: [0.37, 0.33, 0.27], rim: [0.58, 0.52, 0.44], ao: 0.36, spec: 0.16, rimStr: 0.4 },
  darkMarbleFloor: { base: [0.16, 0.2, 0.23], rim: [0.38, 0.46, 0.5], ao: 0.38, spec: 0.32, rimStr: 0.38 },
  brushedGold: { base: [0.76, 0.58, 0.21], rim: [0.9, 0.76, 0.4], ao: 0.2, spec: 0.58, rimStr: 0.46 },
  antiqueBronze: { base: [0.44, 0.32, 0.16], rim: [0.72, 0.55, 0.3], ao: 0.26, spec: 0.52, rimStr: 0.48 },

  // 2. Glacial Spring Basin (Dark Granite, Pale Alpine Granite, Sapphire Ice, Hammered Silver)
  graniteDark: { base: [0.2, 0.24, 0.31], rim: [0.45, 0.53, 0.65], ao: 0.36, spec: 0.2, rimStr: 0.44 },
  graniteMid: { base: [0.32, 0.37, 0.44], rim: [0.56, 0.64, 0.76], ao: 0.32, spec: 0.22, rimStr: 0.42 },
  granitePale: { base: [0.49, 0.56, 0.64], rim: [0.74, 0.82, 0.9], ao: 0.28, spec: 0.26, rimStr: 0.4 },
  glacialSapphire: { base: [0.13, 0.4, 0.72], rim: [0.48, 0.82, 0.95], ao: 0.22, spec: 0.58, rimStr: 0.56 },
  deepSapphireIce: { base: [0.08, 0.24, 0.52], rim: [0.36, 0.7, 0.92], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  frostCrystal: { base: [0.36, 0.64, 0.82], rim: [0.7, 0.88, 0.96], ao: 0.22, spec: 0.6, rimStr: 0.52 },
  hammeredSilver: { base: [0.5, 0.56, 0.65], rim: [0.79, 0.85, 0.92], ao: 0.24, spec: 0.58, rimStr: 0.48 },

  // 3. Tempest Aether Geyser (Storm Slate, Granite, Antique Bronze, Verdigris Copper, Burnished Gold)
  stormSlateDark: { base: [0.19, 0.23, 0.31], rim: [0.43, 0.52, 0.66], ao: 0.36, spec: 0.22, rimStr: 0.44 },
  stormSlateMid: { base: [0.28, 0.34, 0.43], rim: [0.54, 0.63, 0.77], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  verdigrisCopper: { base: [0.17, 0.48, 0.46], rim: [0.46, 0.78, 0.75], ao: 0.26, spec: 0.48, rimStr: 0.48 },
  rivetedCopper: { base: [0.58, 0.34, 0.18], rim: [0.83, 0.57, 0.34], ao: 0.24, spec: 0.56, rimStr: 0.48 },
  gyroBronze: { base: [0.46, 0.34, 0.17], rim: [0.76, 0.6, 0.34], ao: 0.24, spec: 0.54, rimStr: 0.48 },
  gyroGold: { base: [0.77, 0.6, 0.22], rim: [0.9, 0.78, 0.42], ao: 0.2, spec: 0.58, rimStr: 0.48 },

  // 4. Nightlord Ichor Font (Charcoal Volcanic Basalt, Fractured Obsidian, Eclipse Gold, Amethyst Metal)
  volcanicBasalt: { base: [0.15, 0.14, 0.19], rim: [0.39, 0.34, 0.5], ao: 0.34, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.23, 0.21, 0.28], rim: [0.48, 0.43, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.48, 0.3, 0.7], ao: 0.32, spec: 0.56, rimStr: 0.56 },
  obsidianFacet: { base: [0.14, 0.12, 0.22], rim: [0.56, 0.38, 0.78], ao: 0.3, spec: 0.54, rimStr: 0.54 },
  eclipseGold: { base: [0.74, 0.56, 0.2], rim: [0.9, 0.74, 0.38], ao: 0.22, spec: 0.58, rimStr: 0.48 },
  amethystMetal: { base: [0.32, 0.17, 0.48], rim: [0.7, 0.42, 0.88], ao: 0.26, spec: 0.54, rimStr: 0.54 },
} as const satisfies Record<string, MatTone>;

// ============================================================================
// 4. Shared Scratch Objects & Architectural Vertex-Baker (Isotropic Guarded)
// ============================================================================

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
 * World-space isotropic linear luminance guard: clamps every channel `<= 0.90` AND enforces
 * linear luminance `0.2126*r + 0.7152*g + 0.0722*b <= 0.642` (strictly `< 0.65`) on EVERY
 * vertex so NO upward-facing surface EVER exceeds `0.65` linear luminance at any rotation.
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, SANCTUARY_FOUNTAIN_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1])
      ? clamp(cArr[o + 1], 0, SANCTUARY_FOUNTAIN_MAX_VERT_COLOR)
      : 0;
    let b = Number.isFinite(cArr[o + 2])
      ? clamp(cArr[o + 2], 0, SANCTUARY_FOUNTAIN_MAX_VERT_COLOR)
      : 0;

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
 * Architectural Vertex-Baker:
 * Bakes directional key light + hemisphere fill + vertical ambient occlusion + grazing rim
 * into linear vertex colors, attenuating upward-facing rim by `(1 - ny * ny * 0.85)`,
 * explicitly decoding sRGB->linear (`Math.pow(c, 2.2)`), clamping every channel `<= 0.90`,
 * and enforcing isotropic linear luminance `<= 0.642` (strictly `< 0.65`).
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
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * horizRimAtten;

    const specAtten = lerp(1.0, 0.38, clamp(ny * ny, 0, 1) * (1 - clamp(metallicSpec, 0, 0.6)));
    const spec =
      Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 11) * metallicSpec * specAtten;

    const lit = diffuse * ao;
    const rRaw = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.36 + base[0] * 0.64), 0, 1);
    const gRaw = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.36 + base[1] * 0.64), 0, 1);
    const bRaw = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.36 + base[2] * 0.64), 0, 1);

    let rLin = clamp(
      decodeSrgb ? srgbToLinear(rRaw) : rRaw,
      0,
      SANCTUARY_FOUNTAIN_MAX_VERT_COLOR,
    );
    let gLin = clamp(
      decodeSrgb ? srgbToLinear(gRaw) : gRaw,
      0,
      SANCTUARY_FOUNTAIN_MAX_VERT_COLOR,
    );
    let bLin = clamp(
      decodeSrgb ? srgbToLinear(bRaw) : bRaw,
      0,
      SANCTUARY_FOUNTAIN_MAX_VERT_COLOR,
    );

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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, SANCTUARY_FOUNTAIN_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, SANCTUARY_FOUNTAIN_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, SANCTUARY_FOUNTAIN_MAX_VERT_COLOR);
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
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz);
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
      col.fill(0.36, off * 3, (off + count) * 3);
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
    if (uAttr) {
      uv.set(uAttr.array as Float32Array, off * 2);
    }
    off += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return sanitizePositionsAndNormals(merged);
}

// ============================================================================
// 5. Sculpted Procedural Geometry Builders (Zero Raw Cubic Primitives)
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
 * Builds a closed hollow polygonal basin parapet or sculpted chalice bowl by revolving
 * a closed profile of `(r, y)` cross-section points around Y (`profile` goes up outer wall,
 * across beveled coping lip, down inner wall, and optionally back along underside).
 */
function buildRawHollowBasinWall(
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
      const flute =
        fluteAmp !== 0 && fluteLobes > 0 ? 1 + fluteAmp * Math.cos(u * TAU * fluteLobes) : 1;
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

/**
 * Lofts an 8-edge chamfered architectural member with beveled top and bottom lips
 * (base flush at `y = 0`, top at `y = height`).
 */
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

/**
 * Sweeps a circular faceted tube along any 3D polyline using parallel-transport frames.
 * Supports UV generation (`u` around circumference, `v` along curve 0..1) for smooth water jets!
 */
function buildRawCurvedTube(
  points: readonly (readonly [number, number, number])[],
  radii: number | readonly number[],
  radialSegs = 8,
  capEnds = true,
  includeUv = false,
): THREE.BufferGeometry {
  const nPts = points.length;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  let nx = 1;
  let ny = 0;
  let nz = 0;
  const cols = includeUv ? radialSegs + 1 : radialSegs;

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
    const v = nPts > 1 ? i / (nPts - 1) : 0;

    for (let s = 0; s < cols; s++) {
      const u = s / radialSegs;
      const a = u * TAU;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad;
      pos.push(p[0] + nx * ca + bx * sa, p[1] + ny * ca + by * sa, p[2] + nz * ca + bz * sa);
      if (includeUv) uvs.push(u, v);
    }
  }

  for (let i = 0; i < nPts - 1; i++) {
    const rowA = i * cols;
    const rowB = (i + 1) * cols;
    for (let s = 0; s < radialSegs; s++) {
      const sn = includeUv ? s + 1 : (s + 1) % radialSegs;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  if (capEnds && nPts >= 2) {
    const startC = pos.length / 3;
    pos.push(points[0][0], points[0][1], points[0][2]);
    if (includeUv) uvs.push(0.5, 0);
    for (let s = 0; s < radialSegs; s++) {
      const sn = includeUv ? s + 1 : (s + 1) % radialSegs;
      idx.push(startC, sn, s);
    }
    const endC = pos.length / 3;
    const lastRow = (nPts - 1) * cols;
    pos.push(points[nPts - 1][0], points[nPts - 1][1], points[nPts - 1][2]);
    if (includeUv) uvs.push(0.5, 1);
    for (let s = 0; s < radialSegs; s++) {
      const sn = includeUv ? s + 1 : (s + 1) % radialSegs;
      idx.push(endC, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (includeUv) indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sweeps a beveled octagonal beam/rib/arch cross-section along any 3D polyline.
 */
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

/**
 * Faceted beveled torus ring in XZ plane centered strictly at `(0, 0, 0)`.
 */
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

/**
 * Tapered faceted spire/crystal shard/sunburst ray rising from `y = 0` to `y = height`.
 */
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
      {
        y: height * 0.56,
        rx: rxBase * midBulge,
        rz: rzBase * midBulge,
        xOff: leanX * 0.56,
        zOff: leanZ * 0.56,
      },
      {
        y: height * 0.86,
        rx: rxBase * 0.28,
        rz: rzBase * 0.28,
        xOff: leanX * 0.88,
        zOff: leanZ * 0.88,
      },
      { y: height, rx: 0.002, rz: 0.002, xOff: leanX, zOff: leanZ },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

/**
 * Symmetric faceted bipyramidal gem/orb/droplet centered strictly at `(0, 0, 0)`.
 */
function buildRawFacetedGem(
  rx: number,
  ryTop: number,
  ryBot: number,
  sides = 8,
  equatorOffset = 0,
): THREE.BufferGeometry {
  return buildRawTurnedLoft(
    [
      { y: -ryBot, rx: 0.002 },
      { y: lerp(-ryBot, equatorOffset, 0.52), rx: rx * 0.74 },
      { y: equatorOffset, rx },
      { y: lerp(equatorOffset, ryTop, 0.48), rx: rx * 0.76 },
      { y: ryTop, rx: 0.002 },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

/**
 * Planar UV-mapped polygonal water/aether/ichor pool disc seated at `y = yHeight`
 * with UVs centered at `(0.5, 0.5)` so `length(vUv - 0.5)` gives exact normalized radial
 * distance `0..0.5` for smooth concentric ripples! Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvBasinPoolDisc(
  radius: number,
  yHeight: number,
  sides: number,
  radialRings = 6,
  angleOffset = 0,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  // Center vertex
  pos.push(0, yHeight, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= radialRings; r++) {
    const frac = r / radialRings;
    const rad = radius * frac;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + angleOffset;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      pos.push(sx * rad, yHeight, cz * rad);
      uvs.push(0.5 + sx * 0.5 * frac, 0.5 + cz * 0.5 * frac);
    }
  }

  // Inner fan
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 1 + s, 1 + sn);
  }
  // Concentric quads
  for (let r = 0; r < radialRings - 1; r++) {
    const rowA = 1 + r * sides;
    const rowB = 1 + (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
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
 * UV-mapped curved waterfall curtain ribbon cascading along a radial arc at yaw `angle`.
 * `u` spans across curtain width `0..1`, `v` spans top `0` to basin splash `1`.
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvWaterfallCurtain(
  angle: number,
  topY: number,
  botY: number,
  topR: number,
  botR: number,
  topWidth: number,
  botWidth: number,
  bowOut = 0.08,
  uSegs = 6,
  vSegs = 12,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  const rx = Math.sin(angle);
  const rz = Math.cos(angle);
  const tx = Math.cos(angle);
  const tz = -Math.sin(angle);
  const stride = uSegs + 1;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const y = lerp(topY, botY, v);
    const arcR = lerp(topR, botR, Math.pow(v, 0.78)) + Math.sin(v * Math.PI) * bowOut;
    const halfW = lerp(topWidth, botWidth, v) * 0.5;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const lat = (u - 0.5) * 2.0 * halfW;
      const dome = Math.cos((u - 0.5) * Math.PI) * 0.035;
      const rr = arcR + dome;
      pos.push(rx * rr + tx * lat, y, rz * rr + tz * lat);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    const rowA = iv * stride;
    const rowB = (iv + 1) * stride;
    for (let iu = 0; iu < uSegs; iu++) {
      idx.push(rowA + iu, rowB + iu, rowA + iu + 1);
      idx.push(rowA + iu + 1, rowB + iu, rowB + iu + 1);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped rising vertical/helical ribbon swept along any 3D curve with horizontal tangent width.
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvRisingRibbon(
  points: readonly (readonly [number, number, number])[],
  halfWidth: number,
): THREE.BufferGeometry {
  const nPts = points.length;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < nPts; i++) {
    const v = nPts > 1 ? i / (nPts - 1) : 0;
    const p = points[i];
    const rLen = Math.hypot(p[0], p[2]) || 1;
    // Tangent around Y axis for graceful spiral facing
    const tx = -p[2] / rLen;
    const tz = p[0] / rLen;
    const hw = halfWidth * (0.42 + 0.58 * Math.sin(v * Math.PI));
    pos.push(p[0] - tx * hw, p[1], p[2] - tz * hw);
    uvs.push(0, v);
    pos.push(p[0] + tx * hw, p[1], p[2] + tz * hw);
    uvs.push(1, v);
  }

  for (let i = 0; i < nPts - 1; i++) {
    const rA = i * 2;
    const rB = (i + 1) * 2;
    idx.push(rA, rB, rA + 1);
    idx.push(rA + 1, rB, rB + 1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped open cylindrical/sculpted plume shell around Y axis with seamless wrapped UVs
 * (`u` 0..1 around circumference, `v` 0..1 bottom to top). Pure `position + normal + uv`.
 */
function buildUvPlumeShell(
  rings: readonly { y: number; r: number; twist?: number }[],
  sides = 16,
): THREE.BufferGeometry {
  const nRings = rings.length;
  const cols = sides + 1;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const v = nRings > 1 ? r / (nRings - 1) : 0;
    const tw = ring.twist ?? 0;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU + tw;
      pos.push(Math.sin(a) * ring.r, ring.y, Math.cos(a) * ring.r);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * cols;
    const rowB = (r + 1) * cols;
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

// ============================================================================
// 6. Custom WebGL2-Safe Organic GLSL Shaders (NormalBlending, HDR <= 1.80)
// ============================================================================

const SANCTUARY_FOUNTAIN_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1a. Dawn Sunbasin Fountain: Smooth Sunlit Concentric Ripple Pool (`<= 1.72` HDR)
const SUNLIT_POOL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFlow;
uniform vec3 uDeepTeal;
uniform vec3 uSunlitAqua;
uniform vec3 uGoldCrest;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uFlow, 0.0, 1.0);
  vec2 p = vUv - vec2(0.5);
  float dist = clamp(length(p) * 2.0, 0.0, 1.0);
  float t = uTime * (1.2 + 1.4 * k) + uPhase;

  // Smooth concentric outward ripples (zero grids or polka-dots)
  float waveA = sin(dist * 24.0 - t * 2.6) * 0.5 + 0.5;
  float waveB = sin(dist * 13.5 - t * 1.7 + 1.1) * 0.5 + 0.5;
  float crest = pow(waveA * 0.62 + waveB * 0.38, 2.2) * (0.45 + 0.55 * k);
  float rimSoft = smoothstep(0.08, 0.92, dist);
  float edgeFoam = smoothstep(0.84, 0.99, dist) * (0.35 + 0.45 * k);

  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.2);

  vec3 col = mix(uDeepTeal, uSunlitAqua, clamp(rimSoft * 0.55 + crest * 0.62 + fresnel * 0.35, 0.0, 1.0));
  col += uGoldCrest * (crest * 0.48 + edgeFoam * 0.42 + fresnel * 0.22) * (0.55 + 0.45 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(0.76 + crest * 0.14 + edgeFoam * 0.08, 0.0, 0.92);
  gl_FragColor = vec4(col, alpha);
}
`;

// 1b. Dawn Sunbasin Fountain: Smooth Longitudinal Sunlit Water-Jets (`<= 1.74` HDR)
const SUNLIT_WATER_JET_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFlow;
uniform vec3 uAquaStream;
uniform vec3 uGoldShimmer;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uFlow, 0.0, 1.0);
  if (k < 0.02) discard;

  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (2.6 + 2.2 * k) + uPhase;

  // Smooth longitudinal flow streaks along jet axis (zero grids)
  float flowA = sin(v * 18.0 - t * 3.4) * 0.5 + 0.5;
  float flowB = sin(v * 9.5 - t * 2.1 + 1.7) * 0.5 + 0.5;
  float streak = pow(flowA * 0.6 + flowB * 0.4, 1.8);
  float endEnv = smoothstep(0.0, 0.08, v) * (1.0 - smoothstep(0.92, 1.0, v) * 0.35);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.8);

  vec3 col = mix(uAquaStream, uGoldShimmer, clamp(streak * 0.58 + fresnel * 0.42, 0.0, 1.0)) * (0.68 + 0.32 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(endEnv * (0.28 + 0.38 * streak + 0.24 * fresnel) * k, 0.0, 0.78);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 2a. Glacial Spring Basin: Concentric Icy-Cyan Spring Pool (`<= 1.74` HDR)
const CRYO_POOL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFlow;
uniform vec3 uDeepSapphire;
uniform vec3 uIcyCyan;
uniform vec3 uFrostGlint;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uFlow, 0.0, 1.0);
  vec2 p = vUv - vec2(0.5);
  float dist = clamp(length(p) * 2.0, 0.0, 1.0);
  float t = uTime * (0.9 + 1.1 * k) + uPhase;

  float ringA = sin(dist * 20.0 - t * 2.2) * 0.5 + 0.5;
  float ringB = sin(dist * 11.0 - t * 1.4 + 0.8) * 0.5 + 0.5;
  float shimmer = pow(ringA * 0.65 + ringB * 0.35, 2.3) * (0.42 + 0.58 * k);
  float rimIce = smoothstep(0.76, 0.99, dist);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.0);

  vec3 col = mix(uDeepSapphire, uIcyCyan, clamp(dist * 0.45 + shimmer * 0.6 + fresnel * 0.36, 0.0, 1.0));
  col += uFrostGlint * (shimmer * 0.44 + rimIce * 0.46 + fresnel * 0.26) * (0.55 + 0.45 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(0.78 + shimmer * 0.12 + rimIce * 0.08, 0.0, 0.92);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2b. Glacial Spring Basin: Translucent Vertical-Draping Frozen Waterfall Curtains (`<= 1.74` HDR)
const CRYO_WATERFALL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFlow;
uniform vec3 uSapphireMist;
uniform vec3 uFrostCascade;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uFlow, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.8 + 1.8 * k) + uPhase;

  float edgeSoft = smoothstep(0.0, 0.22, u) * (1.0 - smoothstep(0.78, 1.0, u));
  float vertEnv = smoothstep(0.0, 0.1, v) * (1.0 - smoothstep(0.88, 1.0, v) * 0.35);

  // Smooth downward longitudinal flow ribbons (zero grids or polka-dots)
  float ribbon = sin(v * 16.0 - t * 3.1) * 0.5 + 0.5;
  float mist = sin(v * 8.5 - t * 1.9 + 1.4) * 0.5 + 0.5;
  float veil = pow(ribbon * 0.62 + mist * 0.38, 1.7);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.9);

  float energy = edgeSoft * vertEnv * (0.34 + 0.52 * veil + 0.24 * fresnel) * (0.32 + 0.68 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uSapphireMist, uFrostCascade, clamp(veil * 0.65 + fresnel * 0.4 + (1.0 - v) * 0.2, 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * 0.72, 0.0, 0.76);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3a. Tempest Aether Geyser: Glowing Aqua-Cyan Concentric Drain Pool (`<= 1.74` HDR)
const AETHER_POOL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFlow;
uniform vec3 uDeepCyan;
uniform vec3 uAetherAqua;
uniform vec3 uTempestGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uFlow, 0.0, 1.0);
  vec2 p = vUv - vec2(0.5);
  float dist = clamp(length(p) * 2.0, 0.0, 1.0);
  float t = uTime * (1.5 + 1.8 * k) + uPhase;

  float ringA = sin(dist * 26.0 - t * 3.2) * 0.5 + 0.5;
  float ringB = sin(dist * 14.0 - t * 2.0 + 0.7) * 0.5 + 0.5;
  float surge = pow(ringA * 0.6 + ringB * 0.4, 2.0) * (0.45 + 0.55 * k);
  float coreWell = exp(-dist * dist * 5.2) * (0.55 + 0.45 * k);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.0);

  vec3 col = mix(uDeepCyan, uAetherAqua, clamp(coreWell * 0.75 + surge * 0.55 + fresnel * 0.32, 0.0, 1.0));
  col += uTempestGold * (surge * 0.36 + coreWell * 0.34) * (0.45 + 0.55 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(0.76 + surge * 0.14 + coreWell * 0.08, 0.0, 0.92);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3b. Tempest Aether Geyser: Rising Helical Aqua-Gold Fountain Plume (`<= 1.76` HDR)
const AETHER_GEYSER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFlow;
uniform vec3 uHydroCyan;
uniform vec3 uAetherGold;
uniform vec3 uFoamAqua;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uFlow, 0.0, 1.0);
  if (k < 0.02) discard;

  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (2.6 + 2.4 * k) + uPhase;

  // Smooth upward longitudinal hydro-aether ribbons + gentle crest shimmer
  float riseA = sin(v * 20.0 - t * 3.8) * 0.5 + 0.5;
  float riseB = sin(v * 11.0 - t * 2.4 + 1.3) * 0.5 + 0.5;
  float stream = pow(riseA * 0.62 + riseB * 0.38, 1.7);
  float crownGlow = smoothstep(0.56, 0.80, v) * (1.0 - smoothstep(0.80, 1.0, v));
  float endEnv = smoothstep(0.0, 0.08, v) * pow(1.0 - smoothstep(0.68, 1.0, v), 1.35);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.7);

  float energy = endEnv * (0.28 + 0.48 * stream + 0.30 * fresnel + 0.24 * crownGlow) * k;
  if (energy < 0.02) discard;

  vec3 col = mix(uHydroCyan, uFoamAqua, clamp(stream * 0.54 + fresnel * 0.42, 0.0, 1.0));
  col += uAetherGold * (crownGlow * 0.56 + fresnel * 0.34 * stream) * (0.55 + 0.45 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * 0.66, 0.0, 0.72);
  gl_FragColor = vec4(col, alpha);
}
`;

// 4a. Nightlord Ichor Font: Deep Pitch-Indigo Mirror-Ichor Pool (`<= 1.76` HDR)
const ICHOR_POOL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFlow;
uniform vec3 uPitchIchor;
uniform vec3 uAmethystRift;
uniform vec3 uEclipseGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uFlow, 0.0, 1.0);
  vec2 p = vUv - vec2(0.5);
  float dist = clamp(length(p) * 2.0, 0.0, 1.0);
  float t = uTime * (0.75 + 0.95 * k) + uPhase;

  // Crisp slow concentric golden-amethyst rift ripples on deep obsidian mirror-ichor
  float waveA = sin(dist * 18.0 - t * 1.9) * 0.5 + 0.5;
  float waveB = sin(dist * 9.5 - t * 1.2 + 1.5) * 0.5 + 0.5;
  float riftCrest = pow(waveA, 7.5) * (0.35 + 0.65 * k);
  float goldHalo = pow(waveB, 10.0) * (0.3 + 0.7 * k);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 3.2);

  vec3 col = uPitchIchor * 0.42;
  col = mix(col, uAmethystRift * 0.86, clamp(riftCrest * 0.78 + fresnel * 0.18, 0.0, 1.0));
  col += uEclipseGold * (goldHalo * 0.56 + fresnel * 0.08) * (0.45 + 0.55 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(0.90 + riftCrest * 0.06 + goldHalo * 0.03, 0.0, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

// 4b. Nightlord Ichor Font: Rising Dark-Core Ember-Ash Wisps (`<= 1.78` HDR)
const ICHOR_WISP_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFlow;
uniform vec3 uDarkCore;
uniform vec3 uCrimsonAmethyst;
uniform vec3 uEmberGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uFlow, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.4 + 1.3 * k) + uPhase;

  float endEnv = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.82, 1.0, v));
  float sway = sin(v * 5.8 - t * 1.8) * 0.22;
  float d = abs((u - 0.5) * 2.0 + sway);

  float darkCore = exp(-d * d * 10.0);
  float rimBand = pow(clamp(1.0 - abs(d - 0.34) * 3.4, 0.0, 1.0), 2.0);
  float goldEdge = pow(clamp(1.0 - abs(d - 0.22) * 6.2, 0.0, 1.0), 2.2);
  float surge = 0.65 + 0.35 * sin(v * 8.5 - t * 2.4);
  float crossMask = 1.0 - smoothstep(0.84, 1.0, abs(u - 0.5) * 2.0);

  float shape = clamp(darkCore * 0.68 + rimBand * 0.9 + goldEdge * 0.84, 0.0, 1.0);
  float energy = endEnv * crossMask * shape * surge * (0.36 + 0.64 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uDarkCore, uCrimsonAmethyst, clamp(rimBand * 1.15, 0.0, 1.0))
    + uEmberGold * goldEdge * (0.62 + 0.38 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.42 + 0.32 * k), 0.0, 0.76);
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 7. Material Factories (Strict NormalBlending, Clamped HDR <= 1.80)
// ============================================================================

function createSolidBakedMat(name: string, matsOut: THREE.Material[]): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    color: 0xffffff,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: true,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

function createLuminousMat(
  name: string,
  r: number,
  g: number,
  b: number,
  maxHdr: number,
  matsOut: THREE.Material[],
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    color: makeClampedColor(r, g, b, Math.min(maxHdr, SANCTUARY_FOUNTAIN_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Fountain 1: Dawn Sunbasin Fountain (`dawn_sunbasin_fountain`)
// ============================================================================

interface DawnSunbasinGeos {
  basinStone: THREE.BufferGeometry;
  sunFinialSolid: THREE.BufferGeometry;
  sunFinialGlow: THREE.BufferGeometry;
  waterJets: THREE.BufferGeometry;
  basinPool: THREE.BufferGeometry;
  mistMotes: THREE.BufferGeometry;
}

interface DawnSunbasinRig {
  root: THREE.Group;
  sunFinialPivot: THREE.Group;
  mistMotesPivot: THREE.Group;
  finialGlowMat: THREE.MeshBasicMaterial;
  mistMat: THREE.MeshBasicMaterial;
  waterJetsMat: THREE.ShaderMaterial;
  basinPoolMat: THREE.ShaderMaterial;
  waterJetsMesh: THREE.Mesh;
  basinPoolMesh: THREE.Mesh;
}

function buildDawnSunbasinGeos(): DawnSunbasinGeos {
  const stoneParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. Octagonal Stepped Ivory-Limestone Plinth (minY = 0.0000, R = 1.82m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.82 },
        { y: 0.13, rx: 1.82 },
        { y: 0.18, rx: 1.75 },
        { y: 0.25, rx: 1.71 },
        { y: 0.28, rx: 1.66 },
      ],
      8,
      { angleOffset: octOffset, capBottom: true, capTop: true },
    ),
    TONE.limestoneMid,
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

  // Recessed Dark-Marble Catch-Basin Floor & Sun-Compass Inlay (y = 0.26..0.34m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.26, rx: 1.44 },
        { y: 0.34, rx: 1.42 },
      ],
      8,
      { angleOffset: octOffset, capBottom: true, capTop: true },
    ),
    TONE.darkMarbleFloor,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.96, 0.032, 8, 24, 0.45),
    TONE.brushedGold,
    0,
    0.345,
    0,
  );

  // Hollow Molded Octagonal Catch-Basin Parapet Wall (y = 0.24..0.72m)
  placeTonePart(
    stoneParts,
    buildRawHollowBasinWall(
      [
        [1.66, 0.24],
        [1.64, 0.32],
        [1.6, 0.36],
        [1.6, 0.62],
        [1.69, 0.67],
        [1.69, 0.72],
        [1.41, 0.72],
        [1.38, 0.66],
        [1.38, 0.32],
        [1.44, 0.28],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.limestoneIvory,
  );

  // Brushed-Gold Rim Inlay Collar & 8 Corner Lion-Boss Relief Medallions
  placeTonePart(
    stoneParts,
    buildRawHollowBasinWall(
      [
        [1.64, 0.56],
        [1.65, 0.61],
        [1.6, 0.61],
        [1.6, 0.56],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.brushedGold,
  );

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    const cx = Math.sin(a) * 1.62;
    const cz = Math.cos(a) * 1.62;
    // Sculpted chamfered pilaster corner cleat
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.26, 0.44, 0.14, 0.035),
      TONE.limestoneShadow,
      cx,
      0.24,
      cz,
      0,
      a,
      0,
    );
    // Brushed-gold lion-boss medallion disc & mane crest
    const bx = Math.sin(a) * 1.69;
    const bz = Math.cos(a) * 1.69;
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: -0.04, rx: 0.11 },
          { y: 0.02, rx: 0.125, fluteAmp: 0.09 },
          { y: 0.055, rx: 0.078 },
          { y: 0.075, rx: 0.032 },
        ],
        12,
        { fluteLobes: 12 },
      ),
      TONE.brushedGold,
      bx,
      0.47,
      bz,
      Math.PI * 0.5,
      a,
      0,
    );
    // Bronze knocker ring beneath lion boss
    placeTonePart(
      stoneParts,
      buildRawFacetedRing(0.068, 0.015, 6, 12),
      TONE.antiqueBronze,
      Math.sin(a) * 1.72,
      0.38,
      Math.cos(a) * 1.72,
      Math.PI * 0.5,
      a,
      0,
    );
  }

  // 2. Central 12-Flute Ivory-Limestone Pedestal (y = 0.24..1.48m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.24, rx: 0.62 },
        { y: 0.36, rx: 0.58 },
        { y: 0.48, rx: 0.48 },
        { y: 0.62, rx: 0.42 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.limestoneMid,
  );
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.6, rx: 0.36, fluteAmp: 0.055 },
        { y: 0.95, rx: 0.32, fluteAmp: 0.065 },
        { y: 1.32, rx: 0.29, fluteAmp: 0.065 },
        { y: 1.46, rx: 0.35, fluteAmp: 0.045 },
      ],
      24,
      { fluteLobes: 12 },
    ),
    TONE.limestoneIvory,
  );
  // Gold collars on lower pedestal
  placeTonePart(stoneParts, buildRawFacetedRing(0.4, 0.038, 8, 20, 0.72), TONE.brushedGold, 0, 0.62, 0);
  placeTonePart(stoneParts, buildRawFacetedRing(0.35, 0.034, 8, 20, 0.72), TONE.brushedGold, 0, 1.42, 0);

  // 4 Sculpted Scroll Corbel Brackets supporting Lower Scalloped Bowl
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const pts: [number, number, number][] = [
      [sa * 0.36, 0.74, ca * 0.36],
      [sa * 0.46, 0.98, ca * 0.46],
      [sa * 0.54, 1.24, ca * 0.54],
      [sa * 0.72, 1.44, ca * 0.72],
    ];
    placeTonePart(
      stoneParts,
      buildRawSweptRib(pts, [0.065, 0.072, 0.064, 0.055], [0.055, 0.064, 0.058, 0.048], {
        refAxis: [ca, 0, -sa],
      }),
      TONE.limestoneMid,
    );
  }

  // 3. Lower Scalloped Marble-and-Gold Overflow Bowl (y = 1.40..1.74m, R = 1.05m)
  placeTonePart(
    stoneParts,
    buildRawHollowBasinWall(
      [
        [0.34, 1.4],
        [0.64, 1.46],
        [0.92, 1.56],
        [1.05, 1.66],
        [1.04, 1.73],
        [0.96, 1.73],
        [0.93, 1.64],
        [0.66, 1.55],
        [0.28, 1.52],
      ],
      24,
      { fluteLobes: 12, fluteAmp: 0.045 },
    ),
    TONE.limestoneIvory,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(1.02, 0.036, 8, 24, 0.75),
    TONE.brushedGold,
    0,
    1.71,
    0,
  );
  // 4 Lower Gilded Spout Lips (diagonal angles)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.14, 0.09, 0.2, 0.025, { topTaperX: 0.82 }),
      TONE.brushedGold,
      Math.sin(a) * 1.04,
      1.64,
      Math.cos(a) * 1.04,
      0.16,
      a,
      0,
    );
  }

  // 4. Upper Fluted Pedestal Column & Upper Scalloped Crown Bowl (y = 1.54..2.78m, R = 0.58m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 1.52, rx: 0.28 },
        { y: 1.68, rx: 0.24, fluteAmp: 0.05 },
        { y: 2.12, rx: 0.21, fluteAmp: 0.065 },
        { y: 2.46, rx: 0.25, fluteAmp: 0.045 },
      ],
      24,
      { fluteLobes: 12 },
    ),
    TONE.limestoneIvory,
  );
  placeTonePart(stoneParts, buildRawFacetedRing(0.25, 0.028, 8, 18, 0.72), TONE.brushedGold, 0, 2.44, 0);

  placeTonePart(
    stoneParts,
    buildRawHollowBasinWall(
      [
        [0.24, 2.44],
        [0.42, 2.52],
        [0.58, 2.66],
        [0.58, 2.75],
        [0.51, 2.75],
        [0.48, 2.64],
        [0.26, 2.57],
        [0.16, 2.56],
      ],
      16,
      { fluteLobes: 8, fluteAmp: 0.05 },
    ),
    TONE.limestoneIvory,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.56, 0.03, 8, 20, 0.75),
    TONE.brushedGold,
    0,
    2.73,
    0,
  );
  // 4 Upper Gilded Spout Lips (cardinal angles)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.11, 0.075, 0.16, 0.02, { topTaperX: 0.8 }),
      TONE.brushedGold,
      Math.sin(a) * 0.57,
      2.66,
      Math.cos(a) * 0.57,
      0.16,
      a,
      0,
    );
  }

  // Top Stationary Fluted Spout Neck (y = 2.56..3.26m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 2.56, rx: 0.18 },
        { y: 2.86, rx: 0.13, fluteAmp: 0.06 },
        { y: 3.16, rx: 0.105, fluteAmp: 0.05 },
        { y: 3.25, rx: 0.145 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.limestoneMid,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.145, 0.028, 8, 16, 0.72),
    TONE.brushedGold,
    0,
    3.24,
    0,
  );

  // 5. Rotating Gilded Sunburst Finial Spout (centered at local (0,0,0), mounted at y = 3.42m -> peak y = 3.85m!)
  const finialSolidParts: THREE.BufferGeometry[] = [];
  const finialGlowParts: THREE.BufferGeometry[] = [];

  // Central spindle & faceted solar orb
  placeTonePart(
    finialSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.17, rx: 0.065 },
        { y: -0.1, rx: 0.088 },
        { y: 0.0, rx: 0.135 },
        { y: 0.1, rx: 0.095 },
        { y: 0.17, rx: 0.06 },
      ],
      12,
    ),
    TONE.brushedGold,
  );
  // Meridian sculpted bronze-gold halo ring in XY plane
  placeTonePart(
    finialSolidParts,
    buildRawFacetedRing(0.24, 0.026, 8, 20),
    TONE.brushedGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    finialSolidParts,
    buildRawFacetedRing(0.24, 0.022, 8, 20),
    TONE.antiqueBronze,
    0,
    0,
    0,
    Math.PI * 0.5,
    Math.PI * 0.5,
    0,
  );
  // 8 Alternating Sunburst Rays (top ray reaches local y = +0.43m -> world y = 3.85m!)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isMajor = i % 2 === 0;
    const rayLen = isMajor ? 0.31 : 0.21;
    const rx = isMajor ? 0.036 : 0.025;
    placeTonePart(
      finialSolidParts,
      buildRawTaperedSpire(rx, rx * 0.65, rayLen, 6, { midBulge: 0.64 }),
      TONE.brushedGold,
      Math.sin(a) * 0.12,
      Math.cos(a) * 0.12,
      0,
      0,
      0,
      -a,
    );
  }
  // Warm luminous golden core jewel inside sunburst finial
  placeLuminousPart(
    finialGlowParts,
    buildRawFacetedGem(0.092, 0.098, 0.098, 8),
    [0.88, 0.72, 0.34],
    [0.72, 0.48, 0.16],
  );

  // 6. Arched Translucent Sunlit Water-Jets (`waterJets`, UV tubes along smooth parabolas)
  const jetParts: THREE.BufferGeometry[] = [];
  // 4 Finial-to-upper-bowl gentle arcs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const pts: [number, number, number][] = [];
    const rads: number[] = [];
    const segs = 10;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = lerp(0.1, 0.4, t);
      const y = lerp(3.22, 2.66, t) + Math.sin(t * Math.PI) * 0.16;
      pts.push([sa * r, y, ca * r]);
      rads.push(lerp(0.022, 0.032, t));
    }
    jetParts.push(buildRawCurvedTube(pts, rads, 8, false, true));
  }
  // 4 Upper-bowl-to-lower-bowl parabolic arcs (cardinal angles)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const pts: [number, number, number][] = [];
    const rads: number[] = [];
    const segs = 12;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = lerp(0.55, 0.86, t);
      const y = lerp(2.71, 1.65, t * t * 0.78 + t * 0.22) + Math.sin(t * Math.PI) * 0.18;
      pts.push([sa * r, y, ca * r]);
      rads.push(lerp(0.03, 0.044, t));
    }
    jetParts.push(buildRawCurvedTube(pts, rads, 8, false, true));
  }
  // 4 Lower-bowl-to-main-basin grand sunlit water arcs (diagonal angles)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const pts: [number, number, number][] = [];
    const rads: number[] = [];
    const segs = 14;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = lerp(1.02, 1.24, t);
      const y = lerp(1.68, 0.54, t * t * 0.75 + t * 0.25) + Math.sin(t * Math.PI) * 0.24;
      pts.push([sa * r, y, ca * r]);
      rads.push(lerp(0.038, 0.056, t));
    }
    jetParts.push(buildRawCurvedTube(pts, rads, 8, false, true));
  }

  // 7. Animated Concentric Ripple Basin Pools (main catch-basin + lower bowl + upper bowl)
  const poolParts: THREE.BufferGeometry[] = [
    buildUvBasinPoolDisc(1.4, 0.56, 16, 6, octOffset),
    buildUvBasinPoolDisc(0.94, 1.66, 16, 4, 0),
    buildUvBasinPoolDisc(0.49, 2.66, 12, 3, 0),
  ];

  // 8. Delicate Rising Faceted Warm-Gold Mist Motes
  const moteParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = i % 2 === 0 ? 1.18 : 0.78;
    const y = 0.92 + (i % 4) * 0.58;
    placeLuminousPart(
      moteParts,
      buildRawFacetedGem(0.036, 0.056, 0.056, 6),
      [0.88, 0.74, 0.42],
      [0.52, 0.78, 0.76],
      Math.sin(a) * r,
      y,
      Math.cos(a) * r,
    );
  }

  return {
    basinStone: mergeSculptedGeos(stoneParts, true, true),
    sunFinialSolid: mergeSculptedGeos(finialSolidParts, true, false),
    sunFinialGlow: mergeSculptedGeos(finialGlowParts, true, false),
    waterJets: mergeUvEffectGeos(jetParts),
    basinPool: mergeUvEffectGeos(poolParts),
    mistMotes: mergeSculptedGeos(moteParts, true, false),
  };
}

function instantiateDawnSunbasinRig(
  geos: DawnSunbasinGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): DawnSunbasinRig {
  const root = new THREE.Group();
  root.name = `${prefix}_dawn_sunbasin_root`;
  root.rotation.order = 'YXZ';

  const stoneMesh = new THREE.Mesh(geos.basinStone, solidMat);
  stoneMesh.name = `${prefix}_dawn_basin_stone`;
  root.add(stoneMesh);

  const finialGlowMat = createLuminousMat(
    `${prefix}_dawn_finial_glow_mat`,
    1.58,
    1.22,
    0.42,
    DAWN_POOL_MAX_HDR,
    matsOut,
  );
  const mistMat = createLuminousMat(
    `${prefix}_dawn_mist_motes_mat`,
    1.52,
    1.28,
    0.66,
    DAWN_MIST_MAX_HDR,
    matsOut,
  );

  // Rotating gilded sunburst finial spout at y = 3.42m (centered locally at (0,0,0))
  const sunFinialPivot = new THREE.Group();
  sunFinialPivot.name = `${prefix}_dawn_sunFinialPivot`;
  sunFinialPivot.rotation.order = 'YXZ';
  sunFinialPivot.position.set(0, 3.42, 0);

  const finialSolidMesh = new THREE.Mesh(geos.sunFinialSolid, solidMat);
  finialSolidMesh.name = `${prefix}_dawn_sun_finial_solid`;
  sunFinialPivot.add(finialSolidMesh);

  const finialGlowMesh = new THREE.Mesh(geos.sunFinialGlow, finialGlowMat);
  finialGlowMesh.name = `${prefix}_dawn_sun_finial_glow`;
  sunFinialPivot.add(finialGlowMesh);
  root.add(sunFinialPivot);

  // Animated concentric ripple basin pool
  const basinPoolMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_FOUNTAIN_UV_NORMAL_VERT,
    fragmentShader: SUNLIT_POOL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uFlow: { value: 1 },
      uDeepTeal: { value: makeClampedColor(0.08, 0.34, 0.42, DAWN_POOL_MAX_HDR) },
      uSunlitAqua: { value: makeClampedColor(0.24, 0.88, 0.94, DAWN_POOL_MAX_HDR) },
      uGoldCrest: { value: makeClampedColor(1.62, 1.24, 0.48, DAWN_POOL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  basinPoolMat.name = `${prefix}_dawn_basin_pool_mat`;
  matsOut.push(basinPoolMat);

  const basinPoolMesh = new THREE.Mesh(geos.basinPool, basinPoolMat);
  basinPoolMesh.name = `${prefix}_dawn_basinPoolMesh`;
  basinPoolMesh.renderOrder = 2;
  root.add(basinPoolMesh);

  // Translucent arched sunlit water jets
  const waterJetsMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_FOUNTAIN_UV_NORMAL_VERT,
    fragmentShader: SUNLIT_WATER_JET_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uFlow: { value: 1 },
      uAquaStream: { value: makeClampedColor(0.32, 0.96, 1.08, DAWN_JET_MAX_HDR) },
      uGoldShimmer: { value: makeClampedColor(1.66, 1.34, 0.62, DAWN_JET_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  waterJetsMat.name = `${prefix}_dawn_water_jets_mat`;
  matsOut.push(waterJetsMat);

  const waterJetsMesh = new THREE.Mesh(geos.waterJets, waterJetsMat);
  waterJetsMesh.name = `${prefix}_dawn_waterJetsMesh`;
  waterJetsMesh.renderOrder = 4;
  root.add(waterJetsMesh);

  // Rising warm-gold mist motes
  const mistMotesPivot = new THREE.Group();
  mistMotesPivot.name = `${prefix}_dawn_mistMotesPivot`;
  mistMotesPivot.rotation.order = 'YXZ';
  const mistMesh = new THREE.Mesh(geos.mistMotes, mistMat);
  mistMesh.name = `${prefix}_dawn_mist_motes_mesh`;
  mistMotesPivot.add(mistMesh);
  root.add(mistMotesPivot);

  return {
    root,
    sunFinialPivot,
    mistMotesPivot,
    finialGlowMat,
    mistMat,
    waterJetsMat,
    basinPoolMat,
    waterJetsMesh,
    basinPoolMesh,
  };
}

function animateDawnSunbasinRig(
  rig: DawnSunbasinRig,
  time: number,
  flowFactor: number,
  phase: number,
): void {
  const k = clamp(flowFactor, 0, 1);

  // Rotating gilded sunburst finial spout
  rig.sunFinialPivot.rotation.set(0, time * (0.28 + 0.72 * k) + phase, 0);

  // Rising warm-gold mist motes drift upward gently while staying well above basin
  rig.mistMotesPivot.visible = k > 0.03;
  const mistLift = Math.sin(time * 1.45 + phase) * 0.12 * k;
  rig.mistMotesPivot.position.set(0, mistLift, 0);
  rig.mistMotesPivot.rotation.set(0, -time * (0.24 + 0.36 * k) + phase * 0.5, 0);
  const moteScale = lerp(0.55, 1.0, k);
  rig.mistMotesPivot.scale.set(moteScale, moteScale, moteScale);

  const pulse = 0.93 + 0.07 * Math.sin(time * 2.5 + phase);
  setClampedRGB(
    rig.finialGlowMat.color,
    (0.86 + 0.76 * k) * pulse,
    (0.64 + 0.58 * k) * pulse,
    (0.24 + 0.24 * k) * pulse,
    DAWN_POOL_MAX_HDR,
  );
  setClampedRGB(
    rig.mistMat.color,
    (0.84 + 0.72 * k) * pulse,
    (0.72 + 0.58 * k) * pulse,
    (0.36 + 0.32 * k) * pulse,
    DAWN_MIST_MAX_HDR,
  );

  rig.basinPoolMat.uniforms.uTime.value = time;
  rig.basinPoolMat.uniforms.uFlow.value = k;
  rig.waterJetsMat.uniforms.uTime.value = time;
  rig.waterJetsMat.uniforms.uFlow.value = k;
  rig.waterJetsMesh.visible = k > 0.02;
}

// ============================================================================
// 9. Fountain 2: Glacial Spring Basin (`glacial_spring_basin`)
// ============================================================================

interface GlacialSpringGeos {
  basinAndLotusSolid: THREE.BufferGeometry;
  lotusCryoVeins: THREE.BufferGeometry;
  frostCoreSolid: THREE.BufferGeometry;
  frostCoreGlow: THREE.BufferGeometry;
  frostMotesSolid: THREE.BufferGeometry;
  frostMotesGlow: THREE.BufferGeometry;
  iceCurtains: THREE.BufferGeometry;
  icePool: THREE.BufferGeometry;
}

interface GlacialSpringRig {
  root: THREE.Group;
  frostCorePivot: THREE.Group;
  frostMotesPivot: THREE.Group;
  lotusVeinMat: THREE.MeshBasicMaterial;
  frostCoreGlowMat: THREE.MeshBasicMaterial;
  frostMoteGlowMat: THREE.MeshBasicMaterial;
  iceCurtainMat: THREE.ShaderMaterial;
  icePoolMat: THREE.ShaderMaterial;
  iceCurtainMesh: THREE.Mesh;
  icePoolMesh: THREE.Mesh;
}

function buildGlacialSpringGeos(): GlacialSpringGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const veinParts: THREE.BufferGeometry[] = [];
  const hexOffset = Math.PI / 6;

  // 1. Two-Tier Chamfered Hexagonal Dark-Granite Curb (y = 0.00..0.68m, R = 1.68m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.68 },
        { y: 0.14, rx: 1.68 },
        { y: 0.22, rx: 1.6 },
      ],
      6,
      { angleOffset: hexOffset, capBottom: true, capTop: true },
    ),
    TONE.graniteDark,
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
  // Recessed Hexagonal Granite Spring Floor (y = 0.22..0.32m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.22, rx: 1.36 },
        { y: 0.32, rx: 1.34 },
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.graniteMid,
  );
  // Hollow Beveled Hexagonal Granite Curb Wall (y = 0.20..0.68m)
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.58, 0.2],
        [1.54, 0.32],
        [1.52, 0.58],
        [1.6, 0.64],
        [1.59, 0.68],
        [1.3, 0.68],
        [1.26, 0.61],
        [1.26, 0.3],
        [1.34, 0.24],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.graniteDark,
  );
  // Dual Hammered-Silver Hexagonal Trim Bands
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.56, 0.44],
        [1.57, 0.49],
        [1.52, 0.49],
        [1.52, 0.44],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.hammeredSilver,
  );
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.61, 0.62],
        [1.615, 0.66],
        [1.57, 0.66],
        [1.57, 0.62],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.hammeredSilver,
  );

  // 2. 6 Corner Faceted Sapphire & Frost-Blue Ice-Crystal Buttress Clusters + 3 Soaring Outer Ribs to y = 3.75m
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hexOffset;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const tx = ca;
    const tz = -sa;

    // Hammered-silver corner anchor bracket
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.28, 0.48, 0.2, 0.035),
      TONE.hammeredSilver,
      sa * 1.52,
      0.16,
      ca * 1.52,
      0,
      a,
      0,
    );

    // Tall corner primary sapphire ice-crystal buttress shard
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.16, 0.14, 1.38, 6, {
        leanX: sa * 0.14,
        leanZ: ca * 0.14,
        midBulge: 0.74,
      }),
      TONE.glacialSapphire,
      sa * 1.5,
      0.12,
      ca * 1.5,
    );
    // Flanking deep-sapphire crystal shard (left)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.105, 0.095, 0.96, 6, {
        leanX: (sa * 0.12 + tx * 0.08),
        leanZ: (ca * 0.12 + tz * 0.08),
        midBulge: 0.68,
      }),
      TONE.deepSapphireIce,
      sa * 1.46 + tx * 0.13,
      0.14,
      ca * 1.46 + tz * 0.13,
    );
    // Flanking frost-blue crystal shard (right)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.095, 0.088, 0.84, 6, {
        leanX: (sa * 0.1 - tx * 0.08),
        leanZ: (ca * 0.1 - tz * 0.08),
        midBulge: 0.68,
      }),
      TONE.frostCrystal,
      sa * 1.46 - tx * 0.13,
      0.14,
      ca * 1.46 - tz * 0.13,
    );

    // Every second corner (3 total): soaring glacial sapphire cathedral-arch crystal rib
    // Passes y = 2.45m at R = 1.46m (>= 32cm outside the R = 1.08m orbiting frost motes!)
    // and sweeps cleanly inward above y = 3.05m to y = 3.75m at R = 0.78m (>= 46cm outside frostCorePivot!)
    if (i % 2 === 0) {
      const ribPts: [number, number, number][] = [
        [sa * 1.52, 0.56, ca * 1.52],
        [sa * 1.56, 1.35, ca * 1.56],
        [sa * 1.48, 2.25, ca * 1.48],
        [sa * 1.36, 2.9, ca * 1.36],
        [sa * 1.06, 3.42, ca * 1.06],
        [sa * 0.78, 3.75, ca * 0.78],
      ];
      placeTonePart(
        solidParts,
        buildRawSweptRib(
          ribPts,
          [0.09, 0.082, 0.072, 0.06, 0.044, 0.012],
          [0.085, 0.078, 0.068, 0.056, 0.04, 0.012],
          { refAxis: [tx, 0, tz] },
        ),
        TONE.glacialSapphire,
      );
      // Hammered-silver mid-rib clasp collar
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.18, 0.16, 0.18, 0.03),
        TONE.hammeredSilver,
        sa * 1.54,
        1.48,
        ca * 1.54,
        0,
        a,
        0,
      );
    }
  }

  // 3. Central Sculpted Crystalline Icicle-Lotus Spire (y = 0.22..2.55m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.22, rx: 0.58 },
        { y: 0.56, rx: 0.48 },
        { y: 0.96, rx: 0.36 },
        { y: 1.58, rx: 0.3 },
        { y: 2.02, rx: 0.38 },
        { y: 2.26, rx: 0.24 },
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.granitePale,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.42, 0.036, 6, 12, 0.75),
    TONE.hammeredSilver,
    0,
    0.88,
    0,
  );

  // Lower 6-Petal Carved Pale-Granite & Sapphire Lotus Calyx (y = 0.74..1.76m, R = 0.36 -> 0.88m)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hexOffset;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const tx = ca;
    const tz = -sa;
    const petalPts: [number, number, number][] = [
      [sa * 0.32, 0.74, ca * 0.32],
      [sa * 0.56, 1.04, ca * 0.56],
      [sa * 0.8, 1.38, ca * 0.8],
      [sa * 0.88, 1.68, ca * 0.88],
      [sa * 0.82, 1.82, ca * 0.82],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        petalPts,
        [0.14, 0.2, 0.21, 0.12, 0.02],
        [0.055, 0.064, 0.058, 0.04, 0.014],
        { refAxis: [tx, 0, tz] },
      ),
      TONE.granitePale,
    );
    // Luminous cryo-vein along petal spine
    placeLuminousPart(
      veinParts,
      buildRawCurvedTube(
        [
          [sa * 0.36, 0.86, ca * 0.36],
          [sa * 0.62, 1.18, ca * 0.62],
          [sa * 0.82, 1.52, ca * 0.82],
        ],
        [0.018, 0.022, 0.014],
        6,
      ),
      [0.46, 0.88, 0.96],
      [0.2, 0.56, 0.88],
    );
  }

  // Upper 6-Petal Glacial-Sapphire Inner Lotus Calyx (y = 1.48..2.55m, opening cleanly to cradle orb at y = 2.95m!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU; // offset 30° from lower petals for authentic staggered lotus silhouette!
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const tx = ca;
    const tz = -sa;
    const upperPts: [number, number, number][] = [
      [sa * 0.26, 1.48, ca * 0.26],
      [sa * 0.44, 1.82, ca * 0.44],
      [sa * 0.62, 2.22, ca * 0.62],
      [sa * 0.66, 2.55, ca * 0.66],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        upperPts,
        [0.11, 0.16, 0.14, 0.025],
        [0.048, 0.056, 0.045, 0.016],
        { refAxis: [tx, 0, tz] },
      ),
      TONE.frostCrystal,
    );
  }

  // 4. Levitating Faceted Cryo-Core Orb (`frostCorePivot` at y = 2.95m, centered locally at (0,0,0), R <= 0.26m)
  const coreSolidParts: THREE.BufferGeometry[] = [];
  const coreGlowParts: THREE.BufferGeometry[] = [];

  placeLuminousPart(
    coreGlowParts,
    buildRawFacetedGem(0.22, 0.28, 0.28, 8),
    [0.64, 0.94, 0.98],
    [0.2, 0.66, 0.92],
  );
  // Sculpted hammered-silver equatorial & meridian crystal cage bands (R = 0.26m -> >= 24cm clear of lotus petals!)
  placeTonePart(
    coreSolidParts,
    buildRawFacetedRing(0.255, 0.018, 6, 16),
    TONE.hammeredSilver,
  );
  placeTonePart(
    coreSolidParts,
    buildRawFacetedRing(0.255, 0.016, 6, 16),
    TONE.hammeredSilver,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    coreSolidParts,
    buildRawFacetedRing(0.255, 0.016, 6, 16),
    TONE.hammeredSilver,
    0,
    0,
    0,
    Math.PI * 0.5,
    Math.PI * 0.5,
    0,
  );

  // 5. 6 Orbiting Diamond Frost-Motes (`frostMotesPivot` at y = 2.45m, R = 1.08m -> >= 28cm clear inside & outside!)
  const moteSolidParts: THREE.BufferGeometry[] = [];
  const moteGlowParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const mx = Math.sin(a) * 1.08;
    const mz = Math.cos(a) * 1.08;
    const my = i % 2 === 0 ? 0.08 : -0.08;
    placeLuminousPart(
      moteGlowParts,
      buildRawFacetedGem(0.056, 0.092, 0.092, 6),
      [0.68, 0.94, 0.98],
      [0.28, 0.72, 0.94],
      mx,
      my,
      mz,
    );
    placeTonePart(
      moteSolidParts,
      buildRawFacetedRing(0.068, 0.01, 6, 10),
      TONE.hammeredSilver,
      mx,
      my,
      mz,
      0.35,
      a,
      0,
    );
  }

  // 6. Translucent Frozen Waterfall Curtains cascading over the 6 lower lotus petals
  const curtainParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hexOffset;
    curtainParts.push(
      buildUvWaterfallCurtain(a, 1.72, 0.5, 0.86, 1.08, 0.34, 0.44, 0.07, 6, 12),
    );
  }

  // 7. Animated Concentric Icy-Cyan Spring Pool (y = 0.52m, R = 1.32m)
  const icePool = buildUvBasinPoolDisc(1.32, 0.52, 12, 6, hexOffset);

  return {
    basinAndLotusSolid: mergeSculptedGeos(solidParts, true, true),
    lotusCryoVeins: mergeSculptedGeos(veinParts, true, false),
    frostCoreSolid: mergeSculptedGeos(coreSolidParts, true, false),
    frostCoreGlow: mergeSculptedGeos(coreGlowParts, true, false),
    frostMotesSolid: mergeSculptedGeos(moteSolidParts, true, false),
    frostMotesGlow: mergeSculptedGeos(moteGlowParts, true, false),
    iceCurtains: mergeUvEffectGeos(curtainParts),
    icePool,
  };
}

function instantiateGlacialSpringRig(
  geos: GlacialSpringGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): GlacialSpringRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_spring_root`;
  root.rotation.order = 'YXZ';

  const stoneMesh = new THREE.Mesh(geos.basinAndLotusSolid, solidMat);
  stoneMesh.name = `${prefix}_glacial_basin_lotus_solid`;
  root.add(stoneMesh);

  const lotusVeinMat = createLuminousMat(
    `${prefix}_glacial_lotus_vein_mat`,
    0.48,
    1.36,
    1.7,
    GLACIAL_MOTE_MAX_HDR,
    matsOut,
  );
  const lotusVeinMesh = new THREE.Mesh(geos.lotusCryoVeins, lotusVeinMat);
  lotusVeinMesh.name = `${prefix}_glacial_lotus_cryo_veins`;
  root.add(lotusVeinMesh);

  // Levitating faceted cryo-core orb (`frostCorePivot` at y = 2.95m, centered locally at (0,0,0))
  const frostCorePivot = new THREE.Group();
  frostCorePivot.name = `${prefix}_glacial_frostCorePivot`;
  frostCorePivot.rotation.order = 'YXZ';
  frostCorePivot.position.set(0, 2.95, 0);

  const frostCoreGlowMat = createLuminousMat(
    `${prefix}_glacial_frost_core_glow_mat`,
    0.66,
    1.48,
    1.76,
    GLACIAL_CORE_MAX_HDR,
    matsOut,
  );
  const coreSolidMesh = new THREE.Mesh(geos.frostCoreSolid, solidMat);
  coreSolidMesh.name = `${prefix}_glacial_frost_core_cage`;
  frostCorePivot.add(coreSolidMesh);

  const coreGlowMesh = new THREE.Mesh(geos.frostCoreGlow, frostCoreGlowMat);
  coreGlowMesh.name = `${prefix}_glacial_frost_core_orb`;
  frostCorePivot.add(coreGlowMesh);
  root.add(frostCorePivot);

  // Orbiting diamond frost-motes (`frostMotesPivot` at y = 2.45m)
  const frostMotesPivot = new THREE.Group();
  frostMotesPivot.name = `${prefix}_glacial_frostMotesPivot`;
  frostMotesPivot.rotation.order = 'YXZ';
  frostMotesPivot.position.set(0, 2.45, 0);

  const frostMoteGlowMat = createLuminousMat(
    `${prefix}_glacial_frost_mote_glow_mat`,
    0.64,
    1.42,
    1.72,
    GLACIAL_MOTE_MAX_HDR,
    matsOut,
  );
  const motesSolidMesh = new THREE.Mesh(geos.frostMotesSolid, solidMat);
  motesSolidMesh.name = `${prefix}_glacial_frost_motes_rings`;
  frostMotesPivot.add(motesSolidMesh);

  const motesGlowMesh = new THREE.Mesh(geos.frostMotesGlow, frostMoteGlowMat);
  motesGlowMesh.name = `${prefix}_glacial_frost_motes_diamonds`;
  frostMotesPivot.add(motesGlowMesh);
  root.add(frostMotesPivot);

  // Concentric icy-cyan spring pool
  const icePoolMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_FOUNTAIN_UV_NORMAL_VERT,
    fragmentShader: CRYO_POOL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uFlow: { value: 1 },
      uDeepSapphire: { value: makeClampedColor(0.06, 0.2, 0.44, GLACIAL_POOL_MAX_HDR) },
      uIcyCyan: { value: makeClampedColor(0.32, 0.96, 1.32, GLACIAL_POOL_MAX_HDR) },
      uFrostGlint: { value: makeClampedColor(0.96, 1.56, 1.74, GLACIAL_POOL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  icePoolMat.name = `${prefix}_glacial_ice_pool_mat`;
  matsOut.push(icePoolMat);

  const icePoolMesh = new THREE.Mesh(geos.icePool, icePoolMat);
  icePoolMesh.name = `${prefix}_glacial_icePoolMesh`;
  icePoolMesh.renderOrder = 2;
  root.add(icePoolMesh);

  // Translucent frozen waterfall curtains
  const iceCurtainMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_FOUNTAIN_UV_NORMAL_VERT,
    fragmentShader: CRYO_WATERFALL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uFlow: { value: 1 },
      uSapphireMist: { value: makeClampedColor(0.24, 0.72, 1.18, GLACIAL_CURTAIN_MAX_HDR) },
      uFrostCascade: { value: makeClampedColor(0.84, 1.52, 1.74, GLACIAL_CURTAIN_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  iceCurtainMat.name = `${prefix}_glacial_ice_curtain_mat`;
  matsOut.push(iceCurtainMat);

  const iceCurtainMesh = new THREE.Mesh(geos.iceCurtains, iceCurtainMat);
  iceCurtainMesh.name = `${prefix}_glacial_iceCurtainMesh`;
  iceCurtainMesh.renderOrder = 4;
  root.add(iceCurtainMesh);

  return {
    root,
    frostCorePivot,
    frostMotesPivot,
    lotusVeinMat,
    frostCoreGlowMat,
    frostMoteGlowMat,
    iceCurtainMat,
    icePoolMat,
    iceCurtainMesh,
    icePoolMesh,
  };
}

function animateGlacialSpringRig(
  rig: GlacialSpringRig,
  time: number,
  flowFactor: number,
  phase: number,
): void {
  const k = clamp(flowFactor, 0, 1);

  // Levitating cryo-core orb hovers & rotates cleanly around local (0,0,0)
  const coreBob = Math.sin(time * 1.9 + phase) * (0.04 + 0.05 * k);
  rig.frostCorePivot.position.set(0, 2.95 + coreBob, 0);
  rig.frostCorePivot.rotation.set(
    Math.sin(time * 1.1 + phase) * 0.18,
    time * (0.45 + 0.85 * k) + phase,
    Math.cos(time * 0.9 + phase) * 0.14,
  );

  // 6 orbiting diamond frost-motes
  const moteBob = Math.cos(time * 1.5 + phase) * 0.06;
  rig.frostMotesPivot.position.set(0, 2.45 + moteBob, 0);
  rig.frostMotesPivot.rotation.set(
    Math.sin(time * 0.8 + phase) * 0.06,
    -time * (0.35 + 0.65 * k) + phase * 0.5,
    0,
  );

  const pulse = 0.93 + 0.07 * Math.sin(time * 2.6 + phase);
  setClampedRGB(
    rig.lotusVeinMat.color,
    (0.26 + 0.34 * k) * pulse,
    (0.76 + 0.68 * k) * pulse,
    (1.04 + 0.68 * k) * pulse,
    GLACIAL_MOTE_MAX_HDR,
  );
  setClampedRGB(
    rig.frostCoreGlowMat.color,
    (0.38 + 0.44 * k) * pulse,
    (0.92 + 0.64 * k) * pulse,
    (1.18 + 0.58 * k) * pulse,
    GLACIAL_CORE_MAX_HDR,
  );
  setClampedRGB(
    rig.frostMoteGlowMat.color,
    (0.36 + 0.4 * k) * pulse,
    (0.88 + 0.6 * k) * pulse,
    (1.12 + 0.6 * k) * pulse,
    GLACIAL_MOTE_MAX_HDR,
  );

  rig.icePoolMat.uniforms.uTime.value = time;
  rig.icePoolMat.uniforms.uFlow.value = k;
  rig.iceCurtainMat.uniforms.uTime.value = time;
  rig.iceCurtainMat.uniforms.uFlow.value = k;
}

// ============================================================================
// 10. Fountain 3: Tempest Aether Geyser (`tempest_aether_geyser`)
// ============================================================================

interface TempestAetherGeos {
  basinAndConduitsSolid: THREE.BufferGeometry;
  conduitTrimGlow: THREE.BufferGeometry;
  gyroOuterSolid: THREE.BufferGeometry;
  gyroOuterGlow: THREE.BufferGeometry;
  gyroInnerSolid: THREE.BufferGeometry;
  gyroInnerGlow: THREE.BufferGeometry;
  aetherPool: THREE.BufferGeometry;
  geyserPlume: THREE.BufferGeometry;
  sprayDroplets: THREE.BufferGeometry;
}

interface TempestAetherRig {
  root: THREE.Group;
  gyroOuterPivot: THREE.Group;
  gyroInnerPivot: THREE.Group;
  sprayDropletsPivot: THREE.Group;
  conduitTrimMat: THREE.MeshBasicMaterial;
  gyroOuterGlowMat: THREE.MeshBasicMaterial;
  gyroInnerGlowMat: THREE.MeshBasicMaterial;
  sprayDropletsMat: THREE.MeshBasicMaterial;
  aetherPoolMat: THREE.ShaderMaterial;
  geyserPlumeMat: THREE.ShaderMaterial;
  aetherPoolMesh: THREE.Mesh;
  geyserPlumeMesh: THREE.Mesh;
}

function buildTempestAetherGeos(): TempestAetherGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const trimGlowParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. Beveled Octagonal Storm-Slate & Bronze-Banded Catch-Basin (y = 0.00..0.70m, R = 1.72m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.72 },
        { y: 0.14, rx: 1.72 },
        { y: 0.22, rx: 1.64 },
      ],
      8,
      { angleOffset: octOffset, capBottom: true, capTop: true },
    ),
    TONE.stormSlateDark,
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
  // Recessed Storm-Slate Basin Floor & Central Bronze Hydro-Nozzle Grate
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.22, rx: 1.4 },
        { y: 0.34, rx: 1.38 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.stormSlateDark,
  );
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.32, rx: 0.5 },
        { y: 0.46, rx: 0.44 },
        { y: 0.62, rx: 0.34 },
        { y: 0.66, rx: 0.3 },
      ],
      12,
    ),
    TONE.gyroBronze,
  );
  placeLuminousPart(
    trimGlowParts,
    buildRawFacetedRing(0.32, 0.022, 8, 18, 0.6),
    [0.42, 0.94, 0.92],
    [0.2, 0.66, 0.84],
    0,
    0.64,
    0,
  );

  // Hollow Beveled Octagonal Catch-Basin Parapet Wall (y = 0.22..0.70m)
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.64, 0.22],
        [1.6, 0.32],
        [1.58, 0.6],
        [1.66, 0.66],
        [1.65, 0.7],
        [1.36, 0.7],
        [1.32, 0.62],
        [1.32, 0.3],
        [1.4, 0.24],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.stormSlateMid,
  );

  // Riveted Antique-Bronze & Verdigris-Copper Bands wrapping Catch-Basin
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.62, 0.34],
        [1.63, 0.42],
        [1.58, 0.42],
        [1.58, 0.34],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.gyroBronze,
  );
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.62, 0.52],
        [1.63, 0.59],
        [1.58, 0.59],
        [1.58, 0.52],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.verdigrisCopper,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.18, 0.46, 0.14, 0.028),
      TONE.gyroBronze,
      Math.sin(a) * 1.62,
      0.22,
      Math.cos(a) * 1.62,
      0,
      a,
      0,
    );
  }

  // 2. 4 Curved Riveted Copper & Bronze Hydro-Conduit Arches (y = 0.56..2.55m, R_tip = 0.96m -> >= 18cm outside outer gyro-ring!)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const tx = ca;
    const tz = -sa;

    // Heavy bronze anchor housing on basin curb
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.32, 0.44, 0.32, 0.04),
      TONE.gyroBronze,
      sa * 1.5,
      0.38,
      ca * 1.5,
      0,
      a,
      0,
    );

    const archPts: [number, number, number][] = [
      [sa * 1.5, 0.62, ca * 1.5],
      [sa * 1.66, 1.28, ca * 1.66],
      [sa * 1.62, 1.96, ca * 1.62],
      [sa * 1.36, 2.48, ca * 1.36],
      [sa * 1.04, 2.58, ca * 1.04],
      [sa * 0.96, 2.55, ca * 0.96],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        archPts,
        [0.092, 0.084, 0.076, 0.068, 0.056, 0.044],
        [0.088, 0.08, 0.072, 0.064, 0.054, 0.042],
        { refAxis: [tx, 0, tz] },
      ),
      TONE.verdigrisCopper,
    );

    // 3 Riveted Copper Collar Rings along each conduit arch
    const collarIdxs = [1, 2, 3];
    for (let c = 0; c < collarIdxs.length; c++) {
      const pt = archPts[collarIdxs[c]];
      placeTonePart(
        solidParts,
        buildRawTurnedLoft(
          [
            { y: -0.05, rx: 0.105 },
            { y: 0.0, rx: 0.118 },
            { y: 0.05, rx: 0.105 },
          ],
          10,
        ),
        TONE.rivetedCopper,
        pt[0],
        pt[1],
        pt[2],
        0,
        a,
        0,
      );
    }

    // Flared Brass Hydro-Nozzle Tip aiming cleanly inward at R = 0.96m, y = 2.55m
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: -0.06, rx: 0.062 },
          { y: 0.0, rx: 0.082 },
          { y: 0.05, rx: 0.054 },
        ],
        10,
      ),
      TONE.gyroGold,
      sa * 0.99,
      2.56,
      ca * 0.99,
      Math.PI * 0.5,
      a,
      0,
    );
    placeLuminousPart(
      trimGlowParts,
      buildRawFacetedRing(0.052, 0.014, 6, 12),
      [0.44, 0.96, 0.92],
      [0.2, 0.72, 0.88],
      sa * 0.96,
      2.55,
      ca * 0.96,
      Math.PI * 0.5,
      a,
      0,
    );

    // Sculpted Gilded Copper Weather-Vane Conductor Spire rising from arch shoulder (y = 2.48..3.58m, R = 1.36 -> 1.18m)
    // Stays >= 40cm clear of gyro-rings, spray droplets, and fanning geyser crest while crowning dormant silhouette!
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.064, 0.064, 1.1, 6, {
        leanX: -sa * 0.16,
        leanZ: -ca * 0.16,
        midBulge: 0.62,
      }),
      TONE.rivetedCopper,
      sa * 1.36,
      2.48,
      ca * 1.36,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.082, 0.018, 6, 12, 0.75),
      TONE.gyroGold,
      sa * 1.3,
      2.92,
      ca * 1.3,
    );
  }

  // 3. Outer Levitating Beveled Bronze-and-Aqua Gyro-Ring (`gyroOuterPivot` at y = 2.55m, R = 0.72m, cross-section <= 0.038m)
  const gyroOuterSolidParts: THREE.BufferGeometry[] = [];
  const gyroOuterGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    gyroOuterSolidParts,
    buildRawFacetedRing(0.72, 0.036, 8, 32, 1.05),
    TONE.gyroBronze,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      gyroOuterSolidParts,
      buildRawChamferedBlock(0.075, 0.075, 0.075, 0.018),
      TONE.verdigrisCopper,
      Math.cos(a) * 0.72,
      -0.0375,
      Math.sin(a) * 0.72,
      0,
      -a,
      0,
    );
  }
  placeLuminousPart(
    gyroOuterGlowParts,
    buildRawFacetedRing(0.692, 0.012, 6, 32),
    [0.46, 0.96, 0.94],
    [0.18, 0.72, 0.88],
  );

  // 4. Inner Tilted Burnished-Gold & Cyan Gyro-Ring (`gyroInnerPivot` at y = 2.55m, R = 0.50m, cross-section <= 0.032m -> >= 15cm clear!)
  const gyroInnerSolidParts: THREE.BufferGeometry[] = [];
  const gyroInnerGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    gyroInnerSolidParts,
    buildRawFacetedRing(0.5, 0.03, 8, 28, 1.05),
    TONE.gyroGold,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    placeTonePart(
      gyroInnerSolidParts,
      buildRawChamferedBlock(0.06, 0.062, 0.06, 0.014),
      TONE.rivetedCopper,
      Math.cos(a) * 0.5,
      -0.031,
      Math.sin(a) * 0.5,
      0,
      -a,
      0,
    );
  }
  placeLuminousPart(
    gyroInnerGlowParts,
    buildRawFacetedRing(0.476, 0.011, 6, 28),
    [0.58, 0.96, 0.98],
    [0.92, 0.76, 0.32],
  );

  // 5. Recessed Glowing Aqua-Cyan Drain Pool (`aetherPoolMesh` at y = 0.54m)
  const aetherPool = buildUvBasinPoolDisc(1.34, 0.54, 16, 6, octOffset);

  // 6. Rising Helical Aqua-Gold Fountain Plume (y = 0.54..4.15m, R <= 0.29m through gyro-rings -> >= 17cm clear!)
  const plumeParts: THREE.BufferGeometry[] = [];
  // Inner hydro-aether column + fanning crest at y = 3.55..4.15m
  plumeParts.push(
    buildUvPlumeShell(
      [
        { y: 0.54, r: 0.26, twist: 0.0 },
        { y: 1.15, r: 0.2, twist: 0.4 },
        { y: 1.85, r: 0.17, twist: 0.9 },
        { y: 2.55, r: 0.16, twist: 1.45 },
        { y: 3.25, r: 0.19, twist: 2.0 },
        { y: 3.68, r: 0.34, twist: 2.45 },
        { y: 3.98, r: 0.54, twist: 2.85 },
        { y: 4.15, r: 0.62, twist: 3.1 },
      ],
      16,
    ),
  );
  // Outer translucent twisted veil shell (strictly R <= 0.28m across gyro-ring zone y = 1.80..3.30m)
  plumeParts.push(
    buildUvPlumeShell(
      [
        { y: 0.58, r: 0.34, twist: 0.0 },
        { y: 1.25, r: 0.28, twist: -0.55 },
        { y: 1.9, r: 0.25, twist: -1.1 },
        { y: 2.55, r: 0.24, twist: -1.65 },
        { y: 3.25, r: 0.27, twist: -2.2 },
        { y: 3.72, r: 0.44, twist: -2.65 },
        { y: 4.06, r: 0.58, twist: -3.0 },
      ],
      16,
    ),
  );

  // 7. Swirling Faceted Aqua-Gold Gale-Spray Droplets (`sprayDropletsPivot` at y = 2.55m, strictly above/below gyro-rings!)
  const sprayParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const isUpper = i % 2 === 0;
    const rad = isUpper ? 0.56 + (i % 3) * 0.1 : 0.64 + (i % 3) * 0.11;
    const yLocal = isUpper ? 0.96 + (i % 3) * 0.22 : -1.45 + (i % 3) * 0.18;
    placeLuminousPart(
      sprayParts,
      buildRawFacetedGem(0.038, 0.068, 0.048, 6),
      [0.54, 0.96, 0.94],
      [0.92, 0.78, 0.36],
      Math.sin(a) * rad,
      yLocal,
      Math.cos(a) * rad,
    );
  }

  return {
    basinAndConduitsSolid: mergeSculptedGeos(solidParts, true, true),
    conduitTrimGlow: mergeSculptedGeos(trimGlowParts, true, false),
    gyroOuterSolid: mergeSculptedGeos(gyroOuterSolidParts, true, false),
    gyroOuterGlow: mergeSculptedGeos(gyroOuterGlowParts, true, false),
    gyroInnerSolid: mergeSculptedGeos(gyroInnerSolidParts, true, false),
    gyroInnerGlow: mergeSculptedGeos(gyroInnerGlowParts, true, false),
    aetherPool,
    geyserPlume: mergeUvEffectGeos(plumeParts),
    sprayDroplets: mergeSculptedGeos(sprayParts, true, false),
  };
}

function instantiateTempestAetherRig(
  geos: TempestAetherGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): TempestAetherRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_aether_root`;
  root.rotation.order = 'YXZ';

  const basinMesh = new THREE.Mesh(geos.basinAndConduitsSolid, solidMat);
  basinMesh.name = `${prefix}_tempest_basin_conduits_solid`;
  root.add(basinMesh);

  const conduitTrimMat = createLuminousMat(
    `${prefix}_tempest_conduit_trim_mat`,
    0.42,
    1.46,
    1.62,
    TEMPEST_TRIM_MAX_HDR,
    matsOut,
  );
  const conduitTrimMesh = new THREE.Mesh(geos.conduitTrimGlow, conduitTrimMat);
  conduitTrimMesh.name = `${prefix}_tempest_conduit_trim_glow`;
  root.add(conduitTrimMesh);

  // Outer counter-rotating gyro-ring (`gyroOuterPivot` at y = 2.55m, centered at (0,0,0), rotation.order = 'YXZ')
  const gyroOuterPivot = new THREE.Group();
  gyroOuterPivot.name = `${prefix}_tempest_gyroOuterPivot`;
  gyroOuterPivot.rotation.order = 'YXZ';
  gyroOuterPivot.position.set(0, 2.55, 0);

  const gyroOuterGlowMat = createLuminousMat(
    `${prefix}_tempest_gyro_outer_glow_mat`,
    0.46,
    1.48,
    1.64,
    TEMPEST_TRIM_MAX_HDR,
    matsOut,
  );
  const gyroOuterSolidMesh = new THREE.Mesh(geos.gyroOuterSolid, solidMat);
  gyroOuterSolidMesh.name = `${prefix}_tempest_gyro_outer_solid`;
  gyroOuterPivot.add(gyroOuterSolidMesh);

  const gyroOuterGlowMesh = new THREE.Mesh(geos.gyroOuterGlow, gyroOuterGlowMat);
  gyroOuterGlowMesh.name = `${prefix}_tempest_gyro_outer_glow`;
  gyroOuterPivot.add(gyroOuterGlowMesh);
  root.add(gyroOuterPivot);

  // Inner counter-rotating tilted gyro-ring (`gyroInnerPivot` at y = 2.55m, centered at (0,0,0), rotation.order = 'YXZ')
  const gyroInnerPivot = new THREE.Group();
  gyroInnerPivot.name = `${prefix}_tempest_gyroInnerPivot`;
  gyroInnerPivot.rotation.order = 'YXZ';
  gyroInnerPivot.position.set(0, 2.55, 0);

  const gyroInnerGlowMat = createLuminousMat(
    `${prefix}_tempest_gyro_inner_glow_mat`,
    1.54,
    1.34,
    0.58,
    TEMPEST_TRIM_MAX_HDR,
    matsOut,
  );
  const gyroInnerSolidMesh = new THREE.Mesh(geos.gyroInnerSolid, solidMat);
  gyroInnerSolidMesh.name = `${prefix}_tempest_gyro_inner_solid`;
  gyroInnerPivot.add(gyroInnerSolidMesh);

  const gyroInnerGlowMesh = new THREE.Mesh(geos.gyroInnerGlow, gyroInnerGlowMat);
  gyroInnerGlowMesh.name = `${prefix}_tempest_gyro_inner_glow`;
  gyroInnerPivot.add(gyroInnerGlowMesh);
  root.add(gyroInnerPivot);

  // Recessed aqua-cyan drain pool
  const aetherPoolMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_FOUNTAIN_UV_NORMAL_VERT,
    fragmentShader: AETHER_POOL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uFlow: { value: 1 },
      uDeepCyan: { value: makeClampedColor(0.06, 0.28, 0.38, TEMPEST_POOL_MAX_HDR) },
      uAetherAqua: { value: makeClampedColor(0.28, 1.18, 1.24, TEMPEST_POOL_MAX_HDR) },
      uTempestGold: { value: makeClampedColor(1.58, 1.24, 0.44, TEMPEST_POOL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  aetherPoolMat.name = `${prefix}_tempest_aether_pool_mat`;
  matsOut.push(aetherPoolMat);

  const aetherPoolMesh = new THREE.Mesh(geos.aetherPool, aetherPoolMat);
  aetherPoolMesh.name = `${prefix}_tempest_aetherPoolMesh`;
  aetherPoolMesh.renderOrder = 2;
  root.add(aetherPoolMesh);

  // Rising helical aqua-gold fountain plume
  const geyserPlumeMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_FOUNTAIN_UV_NORMAL_VERT,
    fragmentShader: AETHER_GEYSER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uFlow: { value: 1 },
      uHydroCyan: { value: makeClampedColor(0.24, 0.98, 1.18, TEMPEST_GEYSER_MAX_HDR) },
      uFoamAqua: { value: makeClampedColor(0.74, 1.56, 1.66, TEMPEST_GEYSER_MAX_HDR) },
      uAetherGold: { value: makeClampedColor(1.64, 1.32, 0.54, TEMPEST_GEYSER_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  geyserPlumeMat.name = `${prefix}_tempest_geyser_plume_mat`;
  matsOut.push(geyserPlumeMat);

  const geyserPlumeMesh = new THREE.Mesh(geos.geyserPlume, geyserPlumeMat);
  geyserPlumeMesh.name = `${prefix}_tempest_geyserPlumeMesh`;
  geyserPlumeMesh.renderOrder = 4;
  root.add(geyserPlumeMesh);

  // Swirling gale-spray droplets
  const sprayDropletsPivot = new THREE.Group();
  sprayDropletsPivot.name = `${prefix}_tempest_sprayDropletsPivot`;
  sprayDropletsPivot.rotation.order = 'YXZ';
  sprayDropletsPivot.position.set(0, 2.55, 0);

  const sprayDropletsMat = createLuminousMat(
    `${prefix}_tempest_spray_droplets_mat`,
    0.58,
    1.54,
    1.56,
    TEMPEST_SPRAY_MAX_HDR,
    matsOut,
  );
  const sprayMesh = new THREE.Mesh(geos.sprayDroplets, sprayDropletsMat);
  sprayMesh.name = `${prefix}_tempest_spray_droplets_mesh`;
  sprayDropletsPivot.add(sprayMesh);
  root.add(sprayDropletsPivot);

  return {
    root,
    gyroOuterPivot,
    gyroInnerPivot,
    sprayDropletsPivot,
    conduitTrimMat,
    gyroOuterGlowMat,
    gyroInnerGlowMat,
    sprayDropletsMat,
    aetherPoolMat,
    geyserPlumeMat,
    aetherPoolMesh,
    geyserPlumeMesh,
  };
}

function animateTempestAetherRig(
  rig: TempestAetherRig,
  time: number,
  flowFactor: number,
  phase: number,
): void {
  const k = clamp(flowFactor, 0, 1);

  // Two counter-rotating levitating gyro-rings centered cleanly at (0, 2.55, 0)
  rig.gyroOuterPivot.rotation.set(
    0.26 + Math.sin(time * 0.9 + phase) * (0.14 + 0.16 * k),
    time * (0.38 + 0.92 * k) + phase,
    Math.cos(time * 0.75 + phase) * 0.18,
  );
  rig.gyroInnerPivot.rotation.set(
    -0.42 + Math.cos(time * 1.15 + phase) * (0.18 + 0.2 * k),
    -time * (0.58 + 1.24 * k) - phase * 0.5,
    Math.sin(time * 0.95 + phase) * 0.24,
  );

  // Swirling gale-spray droplets
  rig.sprayDropletsPivot.visible = k > 0.03;
  rig.sprayDropletsPivot.rotation.set(0, time * (0.65 + 1.35 * k) + phase, 0);
  const spScale = lerp(0.55, 1.0, k);
  rig.sprayDropletsPivot.scale.set(spScale, spScale, spScale);

  const pulse = 0.93 + 0.07 * Math.sin(time * 2.9 + phase);
  setClampedRGB(
    rig.conduitTrimMat.color,
    (0.24 + 0.3 * k) * pulse,
    (0.84 + 0.72 * k) * pulse,
    (0.96 + 0.72 * k) * pulse,
    TEMPEST_TRIM_MAX_HDR,
  );
  setClampedRGB(
    rig.gyroOuterGlowMat.color,
    (0.28 + 0.34 * k) * pulse,
    (0.86 + 0.72 * k) * pulse,
    (1.0 + 0.7 * k) * pulse,
    TEMPEST_TRIM_MAX_HDR,
  );
  setClampedRGB(
    rig.gyroInnerGlowMat.color,
    (0.9 + 0.74 * k) * pulse,
    (0.76 + 0.62 * k) * pulse,
    (0.32 + 0.32 * k) * pulse,
    TEMPEST_TRIM_MAX_HDR,
  );
  setClampedRGB(
    rig.sprayDropletsMat.color,
    (0.34 + 0.4 * k) * pulse,
    (0.94 + 0.68 * k) * pulse,
    (1.02 + 0.68 * k) * pulse,
    TEMPEST_SPRAY_MAX_HDR,
  );

  rig.aetherPoolMat.uniforms.uTime.value = time;
  rig.aetherPoolMat.uniforms.uFlow.value = k;
  rig.geyserPlumeMat.uniforms.uTime.value = time;
  rig.geyserPlumeMat.uniforms.uFlow.value = k;
  rig.geyserPlumeMesh.visible = k > 0.02;
}

// ============================================================================
// 11. Fountain 4: Nightlord Ichor Font (`nightlord_ichor_font`)
// ============================================================================

interface NightlordIchorGeos {
  chaliceAndRibsSolid: THREE.BufferGeometry;
  runeNotchesGlow: THREE.BufferGeometry;
  darkSunOrbSolid: THREE.BufferGeometry;
  darkSunSeamGlow: THREE.BufferGeometry;
  ichorPool: THREE.BufferGeometry;
  ichorWisps: THREE.BufferGeometry;
}

interface NightlordIchorRig {
  root: THREE.Group;
  darkSunDropPivot: THREE.Group;
  runeNotchMat: THREE.MeshBasicMaterial;
  darkSunSeamMat: THREE.MeshBasicMaterial;
  ichorPoolMat: THREE.ShaderMaterial;
  ichorWispMat: THREE.ShaderMaterial;
  ichorPoolMesh: THREE.Mesh;
  ichorWispMesh: THREE.Mesh;
}

function buildNightlordIchorGeos(): NightlordIchorGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. 3-Tier Stepped Octagonal Volcanic-Basalt Ceremonial Dais (y = 0.00..0.42m, R = 1.72m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.72 },
        { y: 0.12, rx: 1.72 },
        { y: 0.14, rx: 1.66 },
        { y: 0.145, rx: 1.54 },
        { y: 0.26, rx: 1.54 },
        { y: 0.28, rx: 1.48 },
        { y: 0.285, rx: 1.38 },
        { y: 0.4, rx: 1.38 },
        { y: 0.42, rx: 1.32 },
      ],
      8,
      { angleOffset: octOffset, capBottom: true, capTop: true },
    ),
    TONE.volcanicBasalt,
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
  // Subtle burnished-gold ceremonial trim band on tier 2 step
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.56, 0.22],
        [1.565, 0.26],
        [1.52, 0.26],
        [1.52, 0.22],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.eclipseGold,
  );

  // Fluted Volcanic-Basalt Pedestal Stem & Recessed Chalice Floor (y = 0.40..0.64m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.4, rx: 1.12 },
        { y: 0.54, rx: 1.04, fluteAmp: 0.04 },
        { y: 0.64, rx: 1.24 },
      ],
      16,
      { fluteLobes: 8, angleOffset: octOffset },
    ),
    TONE.basaltMid,
  );

  // Beveled Obsidian Octagonal Chalice Basin Wall (y = 0.54..0.92m, outer R = 1.46m, inner R = 1.22m)
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.14, 0.54],
        [1.36, 0.66],
        [1.46, 0.84],
        [1.45, 0.92],
        [1.24, 0.92],
        [1.21, 0.82],
        [1.18, 0.64],
        [1.06, 0.6],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.obsidianPitch,
  );

  // Burnished-Gold Inlaid Chalice Rim Bands & 8 Corner Obsidian-Gold Clasps + Violet Rune Notches
  placeTonePart(
    solidParts,
    buildRawHollowBasinWall(
      [
        [1.47, 0.84],
        [1.475, 0.89],
        [1.43, 0.89],
        [1.43, 0.84],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.eclipseGold,
  );

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Corner talon clasp
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.18, 0.38, 0.16, 0.028, { topTaperX: 0.82 }),
      TONE.obsidianFacet,
      sa * 1.42,
      0.56,
      ca * 1.42,
      0,
      a,
      0,
    );
    // Mid-face violet rune notch
    const faceA = (i / 8) * TAU;
    placeLuminousPart(
      runeParts,
      buildRawChamferedBlock(0.055, 0.17, 0.04, 0.01),
      [0.86, 0.44, 0.96],
      [0.48, 0.18, 0.78],
      Math.sin(faceA) * 1.32,
      0.66,
      Math.cos(faceA) * 1.32,
      -0.25,
      faceA,
      0,
    );
  }

  // 2. 4 Inward-Curving Gilded Serpent-Rib Struts (y = 0.76..3.65m, R_inner >= 0.90m, outer finials to y = 3.90m!)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const tx = ca;
    const tz = -sa;

    // Main S-curved obsidian serpent-rib strut
    const ribPts: [number, number, number][] = [
      [sa * 1.38, 0.76, ca * 1.38],
      [sa * 1.56, 1.48, ca * 1.56],
      [sa * 1.52, 2.26, ca * 1.52],
      [sa * 1.28, 3.04, ca * 1.28],
      [sa * 0.94, 3.65, ca * 0.94],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        ribPts,
        [0.11, 0.105, 0.095, 0.078, 0.036],
        [0.098, 0.092, 0.082, 0.066, 0.03],
        { refAxis: [tx, 0, tz] },
      ),
      TONE.obsidianFacet,
    );

    // Raised burnished-gold dorsal spine trim along outer edge of serpent-rib
    const spinePts: [number, number, number][] = [
      [sa * 1.45, 0.82, ca * 1.45],
      [sa * 1.63, 1.5, ca * 1.63],
      [sa * 1.59, 2.28, ca * 1.59],
      [sa * 1.35, 3.06, ca * 1.35],
      [sa * 1.0, 3.68, ca * 1.0],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        spinePts,
        [0.036, 0.034, 0.032, 0.028, 0.018],
        [0.044, 0.042, 0.038, 0.032, 0.02],
        { refAxis: [tx, 0, tz] },
      ),
      TONE.eclipseGold,
    );

    // Tall tapered volcanic-basalt & gold crown horn rising cleanly to y = 3.90m (keeping R_inner >= 0.90m!)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.082, 0.072, 0.72, 6, {
        leanX: -sa * 0.14,
        leanZ: -ca * 0.14,
        midBulge: 0.65,
      }),
      TONE.obsidianPitch,
      sa * 1.18,
      3.18,
      ca * 1.18,
    );

    // Segmented gold vertebrae collars & inner violet rune notches along each rib
    const collarIdxs = [1, 2, 3];
    for (let c = 0; c < collarIdxs.length; c++) {
      const pt = ribPts[collarIdxs[c]];
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.24, 0.1, 0.22, 0.024),
        TONE.eclipseGold,
        pt[0],
        pt[1] - 0.05,
        pt[2],
        0,
        a,
        0,
      );
      placeLuminousPart(
        runeParts,
        buildRawChamferedBlock(0.048, 0.14, 0.038, 0.01),
        [0.86, 0.44, 0.96],
        [0.46, 0.18, 0.78],
        pt[0] - sa * 0.088,
        pt[1] - 0.07,
        pt[2] - ca * 0.088,
        0,
        a,
        0,
      );
    }
  }

  // 3. Hovering Fractured Dark-Sun Drop-Orb (`darkSunDropPivot` at y = 2.48m, centered cleanly at (0,0,0), R = 0.34m)
  const orbSolidParts: THREE.BufferGeometry[] = [];
  const orbSeamParts: THREE.BufferGeometry[] = [];

  // Two interlocking cleft obsidian teardrop shell halves offset +-0.036m along X so blazing meridian seam glows cleanly!
  placeTonePart(
    orbSolidParts,
    buildRawFacetedGem(0.29, 0.42, 0.34, 8, -0.04),
    TONE.obsidianPitch,
    -0.036,
    0,
    0,
    0,
    0,
    0,
    0.88,
    1.0,
    0.96,
  );
  placeTonePart(
    orbSolidParts,
    buildRawFacetedGem(0.29, 0.42, 0.34, 8, -0.04),
    TONE.obsidianFacet,
    0.036,
    0,
    0,
    0,
    0,
    0,
    0.88,
    1.0,
    0.96,
  );
  // Sculpted eclipse-gold tilted equatorial halo band (R = 0.40m, >= 48cm clear of serpent ribs!)
  placeTonePart(
    orbSolidParts,
    buildRawFacetedRing(0.4, 0.024, 8, 24, 0.8),
    TONE.eclipseGold,
    0,
    -0.02,
    0,
    0.34,
    0,
    0.22,
  );
  // Blazing crimson-amethyst & gold fractured meridian cleft core
  placeLuminousPart(
    orbSeamParts,
    buildRawFacetedGem(0.32, 0.44, 0.36, 8, -0.04),
    [0.92, 0.46, 0.56],
    [0.72, 0.22, 0.86],
    0,
    0,
    0,
    0,
    0,
    0,
    0.28,
    1.02,
    1.04,
  );
  placeLuminousPart(
    orbSeamParts,
    buildRawFacetedRing(0.372, 0.011, 6, 24),
    [0.92, 0.72, 0.32],
    [0.78, 0.24, 0.78],
    0,
    -0.02,
    0,
    0.34,
    0,
    0.22,
  );

  // 4. Dark Shimmering Mirror-Ichor Pool (`ichorPoolMesh` at y = 0.78m, R = 1.24m)
  const ichorPool = buildUvBasinPoolDisc(1.24, 0.78, 16, 6, octOffset);

  // 5. Rising Dark-Core Crimson-Amethyst & Gold Ember-Ash Wisps (`ichorWispMesh`)
  const wispParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const baseA = (i / 6) * TAU;
    const pts: [number, number, number][] = [];
    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const ang = baseA + t * 1.15;
      const rad = lerp(0.84, 0.56, t) + Math.sin(t * Math.PI) * 0.08;
      const y = lerp(0.78, 3.38, t);
      pts.push([Math.sin(ang) * rad, y, Math.cos(ang) * rad]);
    }
    wispParts.push(buildUvRisingRibbon(pts, 0.14));
  }

  return {
    chaliceAndRibsSolid: mergeSculptedGeos(solidParts, true, true),
    runeNotchesGlow: mergeSculptedGeos(runeParts, true, false),
    darkSunOrbSolid: mergeSculptedGeos(orbSolidParts, true, false),
    darkSunSeamGlow: mergeSculptedGeos(orbSeamParts, true, false),
    ichorPool,
    ichorWisps: mergeUvEffectGeos(wispParts),
  };
}

function instantiateNightlordIchorRig(
  geos: NightlordIchorGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): NightlordIchorRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_ichor_root`;
  root.rotation.order = 'YXZ';

  const chaliceMesh = new THREE.Mesh(geos.chaliceAndRibsSolid, solidMat);
  chaliceMesh.name = `${prefix}_nightlord_chalice_ribs_solid`;
  root.add(chaliceMesh);

  const runeNotchMat = createLuminousMat(
    `${prefix}_nightlord_rune_notch_mat`,
    1.46,
    0.58,
    1.76,
    NIGHTLORD_RUNE_MAX_HDR,
    matsOut,
  );
  const runeNotchMesh = new THREE.Mesh(geos.runeNotchesGlow, runeNotchMat);
  runeNotchMesh.name = `${prefix}_nightlord_rune_notches_glow`;
  root.add(runeNotchMesh);

  // Hovering fractured Dark-Sun drop-orb (`darkSunDropPivot` at y = 2.48m, centered at (0,0,0), rotation.order = 'YXZ')
  const darkSunDropPivot = new THREE.Group();
  darkSunDropPivot.name = `${prefix}_nightlord_darkSunDropPivot`;
  darkSunDropPivot.rotation.order = 'YXZ';
  darkSunDropPivot.position.set(0, 2.48, 0);

  const darkSunSeamMat = createLuminousMat(
    `${prefix}_nightlord_dark_sun_seam_mat`,
    1.76,
    0.72,
    0.96,
    NIGHTLORD_ORB_SEAM_MAX_HDR,
    matsOut,
  );
  const orbSolidMesh = new THREE.Mesh(geos.darkSunOrbSolid, solidMat);
  orbSolidMesh.name = `${prefix}_nightlord_dark_sun_orb_solid`;
  darkSunDropPivot.add(orbSolidMesh);

  const orbSeamMesh = new THREE.Mesh(geos.darkSunSeamGlow, darkSunSeamMat);
  orbSeamMesh.name = `${prefix}_nightlord_dark_sun_orb_seam`;
  darkSunDropPivot.add(orbSeamMesh);
  root.add(darkSunDropPivot);

  // Dark shimmering mirror-ichor pool
  const ichorPoolMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_FOUNTAIN_UV_NORMAL_VERT,
    fragmentShader: ICHOR_POOL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uFlow: { value: 1 },
      uPitchIchor: { value: makeClampedColor(0.05, 0.04, 0.1, NIGHTLORD_POOL_MAX_HDR) },
      uAmethystRift: { value: makeClampedColor(1.22, 0.42, 1.72, NIGHTLORD_POOL_MAX_HDR) },
      uEclipseGold: { value: makeClampedColor(1.68, 1.24, 0.42, NIGHTLORD_POOL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  ichorPoolMat.name = `${prefix}_nightlord_ichor_pool_mat`;
  matsOut.push(ichorPoolMat);

  const ichorPoolMesh = new THREE.Mesh(geos.ichorPool, ichorPoolMat);
  ichorPoolMesh.name = `${prefix}_nightlord_ichorPoolMesh`;
  ichorPoolMesh.renderOrder = 2;
  root.add(ichorPoolMesh);

  // Rising dark-core crimson-amethyst & gold ember-ash wisps
  const ichorWispMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_FOUNTAIN_UV_NORMAL_VERT,
    fragmentShader: ICHOR_WISP_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uFlow: { value: 1 },
      uDarkCore: { value: makeClampedColor(0.06, 0.03, 0.1, NIGHTLORD_WISP_MAX_HDR) },
      uCrimsonAmethyst: { value: makeClampedColor(1.58, 0.34, 1.24, NIGHTLORD_WISP_MAX_HDR) },
      uEmberGold: { value: makeClampedColor(1.74, 1.26, 0.44, NIGHTLORD_WISP_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  ichorWispMat.name = `${prefix}_nightlord_ichor_wisp_mat`;
  matsOut.push(ichorWispMat);

  const ichorWispMesh = new THREE.Mesh(geos.ichorWisps, ichorWispMat);
  ichorWispMesh.name = `${prefix}_nightlord_ichorWispMesh`;
  ichorWispMesh.renderOrder = 4;
  root.add(ichorWispMesh);

  return {
    root,
    darkSunDropPivot,
    runeNotchMat,
    darkSunSeamMat,
    ichorPoolMat,
    ichorWispMat,
    ichorPoolMesh,
    ichorWispMesh,
  };
}

function animateNightlordIchorRig(
  rig: NightlordIchorRig,
  time: number,
  flowFactor: number,
  phase: number,
): void {
  const k = clamp(flowFactor, 0, 1);

  // Hovering fractured Dark-Sun drop-orb centered cleanly at (0, 2.48, 0)
  const bob = Math.sin(time * 1.55 + phase) * (0.05 + 0.05 * k);
  rig.darkSunDropPivot.position.set(0, 2.48 + bob, 0);
  rig.darkSunDropPivot.rotation.set(
    Math.sin(time * 0.85 + phase) * 0.12,
    time * (0.32 + 0.68 * k) + phase,
    Math.cos(time * 0.7 + phase) * 0.1,
  );
  const orbPulseScale = 1.0 + Math.sin(time * 2.6 + phase) * 0.03 * (0.4 + 0.6 * k);
  rig.darkSunDropPivot.scale.set(orbPulseScale, orbPulseScale, orbPulseScale);

  const pulse = 0.92 + 0.08 * Math.sin(time * 2.7 + phase);
  setClampedRGB(
    rig.runeNotchMat.color,
    (0.76 + 0.78 * k) * pulse,
    (0.28 + 0.42 * k) * pulse,
    (0.96 + 0.78 * k) * pulse,
    NIGHTLORD_RUNE_MAX_HDR,
  );
  setClampedRGB(
    rig.darkSunSeamMat.color,
    (0.96 + 0.8 * k) * pulse,
    (0.38 + 0.56 * k) * pulse,
    (0.48 + 0.68 * k) * pulse,
    NIGHTLORD_ORB_SEAM_MAX_HDR,
  );

  rig.ichorPoolMat.uniforms.uTime.value = time;
  rig.ichorPoolMat.uniforms.uFlow.value = k;
  rig.ichorWispMat.uniforms.uTime.value = time;
  rig.ichorWispMat.uniforms.uFlow.value = k;
}

// ============================================================================
// 12. Shared Geometry Pack & Standalone Model Factory (`createSanctuaryFountainModel`)
// ============================================================================

interface AllSanctuaryFountainGeos {
  dawn: DawnSunbasinGeos;
  glacial: GlacialSpringGeos;
  tempest: TempestAetherGeos;
  nightlord: NightlordIchorGeos;
  all: THREE.BufferGeometry[];
}

function buildAllSanctuaryFountainGeos(): AllSanctuaryFountainGeos {
  const dawn = buildDawnSunbasinGeos();
  const glacial = buildGlacialSpringGeos();
  const tempest = buildTempestAetherGeos();
  const nightlord = buildNightlordIchorGeos();
  const all: THREE.BufferGeometry[] = [
    dawn.basinStone,
    dawn.sunFinialSolid,
    dawn.sunFinialGlow,
    dawn.waterJets,
    dawn.basinPool,
    dawn.mistMotes,
    glacial.basinAndLotusSolid,
    glacial.lotusCryoVeins,
    glacial.frostCoreSolid,
    glacial.frostCoreGlow,
    glacial.frostMotesSolid,
    glacial.frostMotesGlow,
    glacial.iceCurtains,
    glacial.icePool,
    tempest.basinAndConduitsSolid,
    tempest.conduitTrimGlow,
    tempest.gyroOuterSolid,
    tempest.gyroOuterGlow,
    tempest.gyroInnerSolid,
    tempest.gyroInnerGlow,
    tempest.aetherPool,
    tempest.geyserPlume,
    tempest.sprayDroplets,
    nightlord.chaliceAndRibsSolid,
    nightlord.runeNotchesGlow,
    nightlord.darkSunOrbSolid,
    nightlord.darkSunSeamGlow,
    nightlord.ichorPool,
    nightlord.ichorWisps,
  ];
  return { dawn, glacial, tempest, nightlord, all };
}

export function createSanctuaryFountainModel(
  kind: SanctuaryFountainKind,
): SanctuaryFountainModelHandle {
  const resolvedKind: SanctuaryFountainKind =
    resolveKindIndex(kind) >= 0 ? kind : 'dawn_sunbasin_fountain';
  const group = new THREE.Group();
  group.name = `sanctuary_fountain_standalone_${resolvedKind}`;
  group.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(
    `sanctuary_fountain_standalone_${resolvedKind}_solid_mat`,
    materials,
  );
  let disposed = false;
  let lastTime = 0;

  if (resolvedKind === 'dawn_sunbasin_fountain') {
    const geos = buildDawnSunbasinGeos();
    geometries.push(
      geos.basinStone,
      geos.sunFinialSolid,
      geos.sunFinialGlow,
      geos.waterJets,
      geos.basinPool,
      geos.mistMotes,
    );
    const rig = instantiateDawnSunbasinRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateDawnSunbasinRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, flowFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeFlow = Number.isFinite(flowFactor) ? clamp(flowFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateDawnSunbasinRig(rig, safeTime, safeFlow, 0);
      },
      dispose(): void {
        if (disposed) return;
        disposed = true;
        if (group.parent) group.parent.remove(group);
        for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
        for (let i = 0; i < materials.length; i++) materials[i].dispose();
        geometries.length = 0;
        materials.length = 0;
      },
    };
  }

  if (resolvedKind === 'glacial_spring_basin') {
    const geos = buildGlacialSpringGeos();
    geometries.push(
      geos.basinAndLotusSolid,
      geos.lotusCryoVeins,
      geos.frostCoreSolid,
      geos.frostCoreGlow,
      geos.frostMotesSolid,
      geos.frostMotesGlow,
      geos.iceCurtains,
      geos.icePool,
    );
    const rig = instantiateGlacialSpringRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateGlacialSpringRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, flowFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeFlow = Number.isFinite(flowFactor) ? clamp(flowFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateGlacialSpringRig(rig, safeTime, safeFlow, 0);
      },
      dispose(): void {
        if (disposed) return;
        disposed = true;
        if (group.parent) group.parent.remove(group);
        for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
        for (let i = 0; i < materials.length; i++) materials[i].dispose();
        geometries.length = 0;
        materials.length = 0;
      },
    };
  }

  if (resolvedKind === 'tempest_aether_geyser') {
    const geos = buildTempestAetherGeos();
    geometries.push(
      geos.basinAndConduitsSolid,
      geos.conduitTrimGlow,
      geos.gyroOuterSolid,
      geos.gyroOuterGlow,
      geos.gyroInnerSolid,
      geos.gyroInnerGlow,
      geos.aetherPool,
      geos.geyserPlume,
      geos.sprayDroplets,
    );
    const rig = instantiateTempestAetherRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestAetherRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, flowFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeFlow = Number.isFinite(flowFactor) ? clamp(flowFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateTempestAetherRig(rig, safeTime, safeFlow, 0);
      },
      dispose(): void {
        if (disposed) return;
        disposed = true;
        if (group.parent) group.parent.remove(group);
        for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
        for (let i = 0; i < materials.length; i++) materials[i].dispose();
        geometries.length = 0;
        materials.length = 0;
      },
    };
  }

  const geos = buildNightlordIchorGeos();
  geometries.push(
    geos.chaliceAndRibsSolid,
    geos.runeNotchesGlow,
    geos.darkSunOrbSolid,
    geos.darkSunSeamGlow,
    geos.ichorPool,
    geos.ichorWisps,
  );
  const rig = instantiateNightlordIchorRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordIchorRig(rig, 0, 1.0, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, flowFactor = 1.0): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeFlow = Number.isFinite(flowFactor) ? clamp(flowFactor, 0, 1) : 1.0;
      lastTime = safeTime;
      animateNightlordIchorRig(rig, safeTime, safeFlow, 0);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (group.parent) group.parent.remove(group);
      for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
      for (let i = 0; i < materials.length; i++) materials[i].dispose();
      geometries.length = 0;
      materials.length = 0;
    },
  };
}

// ============================================================================
// 13. Pooled Zero-Allocation Sanctuary Fountains View (`SanctuaryFountainsView`)
// ============================================================================

interface PooledSanctuaryFountainSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  flowingFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  flowFactor: number;
  root: THREE.Group;
  dawn: DawnSunbasinRig;
  glacial: GlacialSpringRig;
  tempest: TempestAetherRig;
  nightlord: NightlordIchorRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class SanctuaryFountainsView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledSanctuaryFountainSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | SanctuaryFountainsViewOptions | null,
    opts?: SanctuaryFountainsViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: SanctuaryFountainsViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : SANCTUARY_FOUNTAIN_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : SANCTUARY_FOUNTAIN_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'SanctuaryFountainsViewRoot';
    this.group.rotation.order = 'YXZ';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllSanctuaryFountainGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'sanctuary_fountains_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `sanctuary_fountain_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.rotation.order = 'YXZ';
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const dawn = instantiateDawnSunbasinRig(
          geoSets.dawn,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const glacial = instantiateGlacialSpringRig(
          geoSets.glacial,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestAetherRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordIchorRig(
          geoSets.nightlord,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );

        dawn.root.visible = false;
        glacial.root.visible = false;
        tempest.root.visible = false;
        nightlord.root.visible = false;

        slotRoot.add(dawn.root, glacial.root, tempest.root, nightlord.root);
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
          flowingFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          flowFactor: 0,
          root: slotRoot,
          dawn,
          glacial,
          tempest,
          nightlord,
        });
      }
    }
  }

  private findSlotById(id: string): number {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && s.id === id) return i;
    }
    return -1;
  }

  private findFreeSlot(): number {
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].active) return i;
    }
    return -1;
  }

  private resetSlot(slot: PooledSanctuaryFountainSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.flowingFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.flowFactor = 0;
    slot.root.visible = false;
    slot.dawn.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlot(
    slot: PooledSanctuaryFountainSlot,
    entry: SanctuaryFountainSlot,
    kindIdx: number,
  ): void {
    const wasActiveSameId = slot.active && slot.id === entry.id;
    slot.active = true;
    slot.id = entry.id;
    slot.kindIdx = kindIdx;
    slot.x = sanitizeFinite(entry.x, 0);
    slot.y = sanitizeFinite(entry.y, 0);
    slot.z = sanitizeFinite(entry.z, 0);
    slot.yaw = sanitizeFinite(entry.yaw, 0);
    const rawScale = sanitizeFinite(entry.scale, 1);
    slot.scale = rawScale > 0.01 ? clamp(rawScale, 0.05, 8.0) : 1.0;
    slot.seed = hashIdToUnitSeed(entry.id);

    const hasExplicit = typeof entry.activeBlend === 'number' && Number.isFinite(entry.activeBlend);
    slot.hasExplicitBlend = hasExplicit;
    slot.explicitBlend = hasExplicit ? clamp(entry.activeBlend as number, 0, 1) : 0;
    slot.flowingFlag = Boolean(entry.flowing || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.flowingFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.flowFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.flowFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
    }

    slot.root.visible = true;
    slot.root.position.set(slot.x, slot.y, slot.z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.set(slot.scale, slot.scale, slot.scale);

    slot.dawn.root.visible = kindIdx === 0;
    slot.glacial.root.visible = kindIdx === 1;
    slot.tempest.root.visible = kindIdx === 2;
    slot.nightlord.root.visible = kindIdx === 3;

    const phase = slot.seed * TAU;
    slot.dawn.basinPoolMat.uniforms.uPhase.value = phase;
    slot.dawn.waterJetsMat.uniforms.uPhase.value = phase;
    slot.glacial.icePoolMat.uniforms.uPhase.value = phase;
    slot.glacial.iceCurtainMat.uniforms.uPhase.value = phase;
    slot.tempest.aetherPoolMat.uniforms.uPhase.value = phase;
    slot.tempest.geyserPlumeMat.uniforms.uPhase.value = phase;
    slot.nightlord.ichorPoolMat.uniforms.uPhase.value = phase;
    slot.nightlord.ichorWispMat.uniforms.uPhase.value = phase;
  }

  private rebuildActiveIds(): void {
    this.activeIdsBuf.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active) {
        this.activeIdsBuf.push(s.id);
      }
    }
    this._activeCount = this.activeIdsBuf.length;
  }

  private animateSlot(slot: PooledSanctuaryFountainSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.flowFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateDawnSunbasinRig(slot.dawn, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialSpringRig(slot.glacial, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestAetherRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordIchorRig(slot.nightlord, time, b, phase);
    }
  }

  setFountain(entry: SanctuaryFountainSlot): boolean {
    if (this.disposed || !entry || typeof entry !== 'object') return false;
    if (typeof entry.id !== 'string' || entry.id.length === 0) return false;
    const kindIdx = resolveKindIndex(entry.kind);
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

  removeFountain(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncFountains(
    entries: readonly SanctuaryFountainSlot[],
    dt?: number,
    time?: number,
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

  setFountainFlowing(id: string, flowing: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.flowingFlag = Boolean(flowing);
    if (snap) {
      slot.flowFactor = slot.flowingFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.flowingFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.flowFactor !== targetBlend) {
        const diff = targetBlend - slot.flowFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.flowFactor = targetBlend;
        } else {
          slot.flowFactor = clamp(slot.flowFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getFlowFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].flowFactor;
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
