// Sculpted 3D Monumental Sanctuary Sun-Pavilions & Elemental Rest Rotundas (`SanctuaryPavilionsView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental open walk-in sanctuary pavilions across PeoplsCraft biomes
// (front entrance bay facing +Z, strict flush grounding minY = 0.0000, width ~3.9m-4.3m, height ~4.85m-5.05m):
//   1. Dawn Colonnade Gazebo (`dawn_colonnade_gazebo`, Garden Court — Ivory Rotunda / Rest Aura,
//      auraRadiusM = 18, ~4.1m W x 4.95m H, minY = 0.0000):
//      - 3-tier beveled circular ivory-limestone & gilded bronze dais (y = 0.00..0.46m, R = 2.02m)
//        inlaid with brushed-gold step trim bands and a 12-point compass floor rosette.
//      - 6 fluted Corinthian/Doric colonnade pillars (R = 1.62m at 30 deg + i*60 deg, y = 0.46..3.12m)
//        keeping the front (+Z) entrance bay wide open, crowned by acanthus capitals and a curved
//        entablature architrave & dentil cornice ring (y = 3.05..3.34m).
//      - 2 open curved carved ivory-and-crimson cushioned sanctuary benches tucked along rear bays
//        framing a central bronze sun-lantern hearth pedestal (y = 0.46..1.85m, `DAWN_HEARTH_FRAG`,
//        NormalBlending, <= 1.76 HDR).
//      - Ribbed 12-lobe scalloped verdigris-copper & gold ogee cupola dome (y = 3.28..4.95m) with
//        burnished-gold ridge ribs, lotus lantern finial, rotating sunburst crest (`sunburstPivot`),
//        orbiting golden rest-aura motes (`dawnMotesPivot`), and low face-on alpha rest veil
//        (`DAWN_REST_VEIL_FRAG`, NormalBlending, depthWrite: false, <= 1.74 HDR).
//   2. Glacial Crystal Arbor (`glacial_crystal_arbor`, Frost Ledge — Granite Ribs / Clarity Ward,
//      auraRadiusM = 16, ~3.9m W x 4.85m H, minY = 0.0000):
//      - 2-tier chamfered hexagonal frost-granite terrace (y = 0.00..0.48m, R = 1.92m) edged with
//        hammered-silver trim and 6 faceted sapphire corner crystal plinths.
//      - 6 sweeping Gothic-ice arched granite & sapphire-crystal vault ribs (R_base = 1.64m at
//        30 deg + i*60 deg, y = 0.46..4.45m) inlaid with luminous glacier veins curving inward to
//        a faceted translucent ice oculus crown (y = 4.25..4.85m, `ICE_OCULUS_FRAG`, <= 1.74 HDR).
//      - Central carved fluted frost-quartz focus pedestal (y = 0.46..1.52m) cradling a slowly
//        rotating 8-facet sapphire-cyan clarity prism (`prismPivot` at (0, 1.98, 0), >= 18cm clearance,
//        <= 1.76 HDR).
//      - Gentle falling faceted icy-cyan clarity motes (`clarityMotesPivot`) amidst a low face-on
//        alpha grazing-Fresnel clarity sheen (`CLARITY_VEIL_FRAG`, NormalBlending, <= 1.74 HDR).
//   3. Tempest Wind Pavilion (`tempest_wind_pavilion`, Sky Terrace — Bronze Eaves / Gale Lift,
//      auraRadiusM = 20, ~4.3m W x 5.05m H, minY = 0.0000):
//      - 2-tier octagonal storm-slate deck (y = 0.00..0.46m, R = 1.96m) with inlaid bronze wind-rose
//        floor sigil and perimeter corner bollards.
//      - 4 dragon-bronze braced pavilion pillars (45 deg + i*90 deg, R = 1.61m, y = 0.46..3.05m)
//        with upper bracket corbels strictly aligned to the 4 diagonal pillar planes.
//      - Sweeping watertight two-tier upturned verdigris-copper & storm-slate pagoda eaves
//        (y = 2.98..5.05m, outer lower eave R = 2.12m, upper tier R = 1.38m) with antique-bronze
//        hip ridges and gilded storm finial spire (y = 5.05m).
//      - Central suspended anemometer-ring wind vane (`windVanePivot` at (0, 2.55, 0), R = 0.56m,
//        >= 40cm clear of all pillars) and 8 offset tubular brass chimes (`chimesPivot` at y = 2.94m,
//        R = 1.88m, azimuths 15/75/105/165/195/255/285/345 deg — strictly off-axis from the 45 deg
//        diagonal pillar/corbel planes for >= 28cm clearance, explicit 'ZYX' Euler order).
//      - Swirling translucent cobalt-gold gale ribbons (`galeRibbonMesh` + `GALE_LIFT_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.76 HDR).
//   4. Nightlord Veil Rotunda (`nightlord_veil_rotunda`, Hollow Court — Obsidian Ring / Shade Calm,
//      auraRadiusM = 18, ~4.0m W x 4.90m H, minY = 0.0000):
//      - 3-tier circular volcanic basalt & obsidian step plinth (y = 0.00..0.48m, R = 1.96m) inlaid
//        with burnished-gold eclipse rings and subtle violet sanctuary fissures (<= 1.74 HDR).
//      - 6 slender Gothic obsidian arches (R = 1.56m at 30 deg + i*60 deg, y = 0.46..3.35m)
//        supporting an open crescent-eclipsed ring canopy (y = 3.25..4.90m) crowned by a sweeping
//        gilded crescent horn arch.
//      - Suspended ornate dark-gold & obsidian sanctuary censer (`censerPivot` at (0, 3.38, 0),
//        chains descending to censer bowl at y = 1.95m, explicit 'ZYX' Euler order, pale-violet
//        ember coals <= 1.78 HDR).
//      - Counter-orbiting violet-gold dusk rings (`duskRingOuterPivot`, `duskRingInnerPivot`
//        centered at (0, 3.85, 0), R = 1.08m / 0.78m, >= 18cm radial clearance) and subtle low
//        face-on alpha grazing-Fresnel velvet-violet calm veil (`SHADE_CALM_VEIL_FRAG`, <= 1.76 HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, fluted, beveled, turned, ribbed, and swept sculpted geometry.
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`SANCTUARY_PAVILION_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) on ALL geometry.
//   - Zero per-frame heap allocations inside `setPavilion`, `place`, `removePavilion`,
//     `syncPavilions`, `setPavilionWarmed`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type SanctuaryPavilionKind =
  | 'dawn_colonnade_gazebo'
  | 'glacial_crystal_arbor'
  | 'tempest_wind_pavilion'
  | 'nightlord_veil_rotunda';

export const SANCTUARY_PAVILION_MAX_HDR = 1.8;
export const SANCTUARY_PAVILION_PROXIMITY_RADIUS = 16.0;
export const SANCTUARY_PAVILION_DEFAULT_POOL_SIZE = 8;
export const SANCTUARY_PAVILION_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const SANCTUARY_PAVILION_MAX_VERT_COLOR = 0.9;

export const SANCTUARY_PAVILION_KINDS = [
  'dawn_colonnade_gazebo',
  'glacial_crystal_arbor',
  'tempest_wind_pavilion',
  'nightlord_veil_rotunda',
] as const;

export interface SanctuaryPavilionSpec {
  readonly kind: SanctuaryPavilionKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly auraRadiusM: number;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const SANCTUARY_PAVILION_SPECS: Readonly<
  Record<SanctuaryPavilionKind, SanctuaryPavilionSpec>
> = {
  dawn_colonnade_gazebo: {
    kind: 'dawn_colonnade_gazebo',
    label: 'Dawn Colonnade Gazebo',
    roleTheme: 'Garden Court — Ivory Rotunda / Rest Aura',
    auraRadiusM: 18,
    footprintRadius: 2.02,
    approxWidth: 4.1,
    approxHeight: 4.95,
    accentHex: 0xf6c453,
  },
  glacial_crystal_arbor: {
    kind: 'glacial_crystal_arbor',
    label: 'Glacial Crystal Arbor',
    roleTheme: 'Frost Ledge — Granite Ribs / Clarity Ward',
    auraRadiusM: 16,
    footprintRadius: 1.92,
    approxWidth: 3.9,
    approxHeight: 4.85,
    accentHex: 0x5ee4ff,
  },
  tempest_wind_pavilion: {
    kind: 'tempest_wind_pavilion',
    label: 'Tempest Wind Pavilion',
    roleTheme: 'Sky Terrace — Bronze Eaves / Gale Lift',
    auraRadiusM: 20,
    footprintRadius: 2.12,
    approxWidth: 4.3,
    approxHeight: 5.05,
    accentHex: 0x4cc9ff,
  },
  nightlord_veil_rotunda: {
    kind: 'nightlord_veil_rotunda',
    label: 'Nightlord Veil Rotunda',
    roleTheme: 'Hollow Court — Obsidian Ring / Shade Calm',
    auraRadiusM: 18,
    footprintRadius: 1.96,
    approxWidth: 4.0,
    approxHeight: 4.9,
    accentHex: 0xb660ff,
  },
};

export interface SanctuaryPavilionSlot {
  id: string;
  kind: SanctuaryPavilionKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  warmed?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface SanctuaryPavilionModelOptions {
  warmed?: boolean;
  activeBlend?: number;
}

export interface SanctuaryPavilionsViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface SanctuaryPavilionModelHandle {
  readonly group: THREE.Group;
  readonly kind: SanctuaryPavilionKind;
  update(dt: number, time: number, warmFactor?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < SANCTUARY_PAVILION_TOP_CAP_MAX_LINEAR_LUMA (0.65)

const DAWN_HEARTH_MAX_HDR = 1.76;
const DAWN_VEIL_MAX_HDR = 1.74;
const DAWN_MOTE_MAX_HDR = 1.74;
const GLACIAL_VEIN_MAX_HDR = 1.74;
const GLACIAL_PRISM_MAX_HDR = 1.76;
const GLACIAL_OCULUS_MAX_HDR = 1.74;
const GLACIAL_VEIL_MAX_HDR = 1.74;
const TEMPEST_RUNE_MAX_HDR = 1.74;
const TEMPEST_VANE_MAX_HDR = 1.76;
const TEMPEST_GALE_MAX_HDR = 1.76;
const NIGHTLORD_FISSURE_MAX_HDR = 1.74;
const NIGHTLORD_CENSER_MAX_HDR = 1.78;
const NIGHTLORD_RING_MAX_HDR = 1.76;
const NIGHTLORD_VEIL_MAX_HDR = 1.76;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'dawn_colonnade_gazebo':
      return 0;
    case 'glacial_crystal_arbor':
      return 1;
    case 'tempest_wind_pavilion':
      return 2;
    case 'nightlord_veil_rotunda':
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
  maxVal = SANCTUARY_PAVILION_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, SANCTUARY_PAVILION_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Sanctuary Pavilions Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Dawn Colonnade Gazebo (Ivory Limestone, Warm Marble, Verdigris Copper, Burnished Gold, Crimson Cushion)
  ivoryLimestone: { base: [0.65, 0.61, 0.52], rim: [0.82, 0.77, 0.66], ao: 0.28, spec: 0.22, rimStr: 0.36 },
  ivoryWarmMid: { base: [0.52, 0.47, 0.39], rim: [0.73, 0.67, 0.57], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  ivoryShadow: { base: [0.35, 0.31, 0.26], rim: [0.58, 0.52, 0.44], ao: 0.36, spec: 0.18, rimStr: 0.4 },
  verdigrisCopper: { base: [0.16, 0.45, 0.41], rim: [0.44, 0.76, 0.7], ao: 0.26, spec: 0.48, rimStr: 0.48 },
  verdigrisDeep: { base: [0.11, 0.31, 0.3], rim: [0.34, 0.62, 0.58], ao: 0.32, spec: 0.42, rimStr: 0.46 },
  darkBronze: { base: [0.27, 0.2, 0.12], rim: [0.6, 0.45, 0.24], ao: 0.3, spec: 0.54, rimStr: 0.48 },
  burnishedBronze: { base: [0.46, 0.33, 0.16], rim: [0.76, 0.58, 0.31], ao: 0.26, spec: 0.56, rimStr: 0.48 },
  gildedGold: { base: [0.75, 0.58, 0.22], rim: [0.9, 0.77, 0.4], ao: 0.2, spec: 0.6, rimStr: 0.46 },
  crimsonCushion: { base: [0.49, 0.09, 0.12], rim: [0.82, 0.28, 0.25], ao: 0.3, spec: 0.22, rimStr: 0.46 },
  hearthSoot: { base: [0.14, 0.11, 0.1], rim: [0.42, 0.3, 0.2], ao: 0.38, spec: 0.34, rimStr: 0.44 },

  // 2. Glacial Crystal Arbor (Frost Granite, Frost Quartz, Hammered Silver, Sapphire Glacier, Ice Crystal)
  graniteDark: { base: [0.17, 0.21, 0.29], rim: [0.43, 0.52, 0.65], ao: 0.36, spec: 0.2, rimStr: 0.44 },
  graniteMid: { base: [0.28, 0.34, 0.44], rim: [0.55, 0.65, 0.78], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  frostQuartz: { base: [0.48, 0.58, 0.69], rim: [0.75, 0.85, 0.93], ao: 0.24, spec: 0.4, rimStr: 0.46 },
  hammeredSilver: { base: [0.52, 0.58, 0.68], rim: [0.82, 0.88, 0.94], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  sapphireCrystal: { base: [0.11, 0.37, 0.72], rim: [0.46, 0.82, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.56 },
  deepSapphire: { base: [0.08, 0.22, 0.52], rim: [0.36, 0.68, 0.9], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  frostIceFacet: { base: [0.32, 0.62, 0.82], rim: [0.68, 0.88, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.52 },

  // 3. Tempest Wind Pavilion (Storm Slate, Dragon Bronze, Verdigris Copper, Antique Brass, Sky Gold)
  stormSlateDark: { base: [0.17, 0.22, 0.31], rim: [0.44, 0.53, 0.67], ao: 0.36, spec: 0.24, rimStr: 0.46 },
  stormSlateMid: { base: [0.26, 0.33, 0.44], rim: [0.54, 0.64, 0.78], ao: 0.32, spec: 0.26, rimStr: 0.44 },
  stormSlatePale: { base: [0.42, 0.49, 0.59], rim: [0.7, 0.78, 0.88], ao: 0.28, spec: 0.28, rimStr: 0.42 },
  dragonBronze: { base: [0.33, 0.24, 0.13], rim: [0.66, 0.49, 0.26], ao: 0.28, spec: 0.56, rimStr: 0.48 },
  antiqueBrass: { base: [0.62, 0.47, 0.19], rim: [0.86, 0.72, 0.36], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  pagodaCopper: { base: [0.15, 0.42, 0.4], rim: [0.44, 0.74, 0.72], ao: 0.28, spec: 0.48, rimStr: 0.48 },
  skyGold: { base: [0.74, 0.57, 0.22], rim: [0.89, 0.76, 0.4], ao: 0.2, spec: 0.6, rimStr: 0.48 },

  // 4. Nightlord Veil Rotunda (Volcanic Basalt, Pitch Obsidian, Faceted Obsidian, Eclipse Gold, Amethyst Metal)
  volcanicBasalt: { base: [0.14, 0.13, 0.18], rim: [0.38, 0.33, 0.49], ao: 0.36, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.22, 0.2, 0.28], rim: [0.48, 0.42, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.5, 0.32, 0.72], ao: 0.32, spec: 0.58, rimStr: 0.56 },
  obsidianFacet: { base: [0.16, 0.13, 0.24], rim: [0.58, 0.4, 0.8], ao: 0.28, spec: 0.56, rimStr: 0.56 },
  darkGold: { base: [0.52, 0.38, 0.15], rim: [0.82, 0.64, 0.3], ao: 0.24, spec: 0.58, rimStr: 0.5 },
  eclipseGold: { base: [0.73, 0.55, 0.2], rim: [0.9, 0.74, 0.38], ao: 0.22, spec: 0.58, rimStr: 0.48 },
  amethystMetal: { base: [0.32, 0.16, 0.48], rim: [0.72, 0.44, 0.88], ao: 0.26, spec: 0.56, rimStr: 0.54 },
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
  eulerOrder: THREE.EulerOrder = 'YXZ',
): THREE.BufferGeometry {
  SCRATCH_POS.set(tx, ty, tz);
  SCRATCH_EULER.set(rx, ry, rz, eulerOrder);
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
 * vertex so NO upward-facing surface EVER exceeds `0.65` linear luminance at any orientation.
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, SANCTUARY_PAVILION_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1])
      ? clamp(cArr[o + 1], 0, SANCTUARY_PAVILION_MAX_VERT_COLOR)
      : 0;
    let b = Number.isFinite(cArr[o + 2])
      ? clamp(cArr[o + 2], 0, SANCTUARY_PAVILION_MAX_VERT_COLOR)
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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, SANCTUARY_PAVILION_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, SANCTUARY_PAVILION_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, SANCTUARY_PAVILION_MAX_VERT_COLOR);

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
  eulerOrder: THREE.EulerOrder = 'YXZ',
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz, eulerOrder);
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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, SANCTUARY_PAVILION_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, SANCTUARY_PAVILION_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, SANCTUARY_PAVILION_MAX_VERT_COLOR);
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
  eulerOrder: THREE.EulerOrder = 'YXZ',
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz, eulerOrder);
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
      col.fill(0.34, off * 3, (off + count) * 3);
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
 * Closed hollow polygonal ring/collar/eave/dome by revolving a `(r, y)` cross-section around Y.
 */
function buildRawHollowRevolve(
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
 * Sweeps a beveled octagonal beam/rib/arch/bench cross-section along any 3D polyline.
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
 * Tapered faceted spire/crystal shard/finial ray rising from `y = 0` to `y = height`.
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
 * Symmetric faceted bipyramidal gem/prism/orb/mote centered strictly at `(0, 0, 0)`.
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
 * Curved arc-extruded sanctuary bench segment spanning `[angleStart, angleEnd]` at radius `midR`,
 * with beveled seat cross-section (`yBase` to `yBase + height`).
 */
function buildRawCurvedBenchArc(
  midR: number,
  radialWidth: number,
  yBase: number,
  height: number,
  angleStart: number,
  angleEnd: number,
  segs = 10,
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const hws: number[] = [];
  const hts: number[] = [];
  const cy = yBase + height * 0.5;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = lerp(angleStart, angleEnd, t);
    pts.push([Math.sin(a) * midR, cy, Math.cos(a) * midR]);
    hws.push(radialWidth * 0.5);
    hts.push(height * 0.5);
  }
  return buildRawSweptRib(pts, hws, hts, {
    capEnds: true,
    bevelRatio: 0.24,
    refAxis: [0, 1, 0],
  });
}

/**
 * Sculpted crescent horn arc in XY plane centered strictly at `(0, 0, 0)`,
 * swelling richly along the belly and tapering cleanly to razor-sharp horned tips.
 */
function buildRawCrescentArc(
  radius: number,
  startAngle: number,
  endAngle: number,
  segs: number,
  maxHalfW: number,
  maxHalfT: number,
  opts: {
    radiusY?: number;
    cosPow?: number;
    sinPow?: number;
    minFootRatio?: number;
    rInset?: number;
  } = {},
): THREE.BufferGeometry {
  const radiusY = opts.radiusY ?? radius;
  const cosPow = opts.cosPow ?? 1;
  const sinPow = opts.sinPow ?? 1;
  const minFootRatio = opts.minFootRatio ?? 0;
  const rInset = opts.rInset ?? 0.035;
  const pts: [number, number, number][] = [];
  const hws: number[] = [];
  const hts: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = lerp(startAngle, endAngle, t);
    const bulge = Math.pow(Math.sin(t * Math.PI), 0.72);
    const widthFactor = lerp(minFootRatio, 1, bulge);
    const rScaleX = radius - (1 - bulge) * rInset;
    const rScaleY = radiusY - (1 - bulge) * rInset;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const shapedX =
      cosPow === 1 ? ca : Math.sign(ca) * Math.pow(Math.abs(ca), cosPow);
    const shapedY =
      sinPow === 1 ? sa : Math.sign(sa) * Math.pow(Math.abs(sa), sinPow);
    pts.push([shapedX * rScaleX, shapedY * rScaleY, 0]);
    hws.push(Math.max(0.006, maxHalfW * widthFactor));
    hts.push(Math.max(0.005, maxHalfT * lerp(Math.max(0.28, minFootRatio * 0.85), 1, bulge)));
  }
  return buildRawSweptRib(pts, hws, hts, { capEnds: true, bevelRatio: 0.34, refAxis: [0, 0, 1] });
}

/**
 * UV-mapped rising/flowing ribbon swept along any 3D curve with vertical/tangent width.
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvFlowRibbon(
  points: readonly (readonly [number, number, number])[],
  halfWidth: number,
  taperEnds = true,
  verticalSpan = true,
): THREE.BufferGeometry {
  const nPts = points.length;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < nPts; i++) {
    const v = nPts > 1 ? i / (nPts - 1) : 0;
    const p = points[i];
    const env = taperEnds ? 0.32 + 0.68 * Math.sin(v * Math.PI) : 1.0;
    const hw = halfWidth * env;
    if (verticalSpan) {
      pos.push(p[0], p[1] - hw, p[2]);
      uvs.push(0, v);
      pos.push(p[0], p[1] + hw, p[2]);
      uvs.push(1, v);
    } else {
      const rLen = Math.hypot(p[0], p[2]) || 1;
      const tx = -p[2] / rLen;
      const tz = p[0] / rLen;
      pos.push(p[0] - tx * hw, p[1], p[2] - tz * hw);
      uvs.push(0, v);
      pos.push(p[0] + tx * hw, p[1], p[2] + tz * hw);
      uvs.push(1, v);
    }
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
 * UV-mapped open sculpted shell around Y axis with seamless wrapped UVs
 * (`u` 0..1 around circumference, `v` 0..1 bottom to top). Pure `position + normal + uv`.
 */
function buildUvRevolveShell(
  rings: readonly { y: number; r: number; twist?: number }[],
  sides = 18,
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

const SANCTUARY_PAVILION_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1a. Dawn Colonnade Gazebo: Warm Sun-Lantern Hearth Flame (`<= 1.76` HDR)
const DAWN_HEARTH_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uWarmed;
uniform vec3 uEmberDeep;
uniform vec3 uSunAmber;
uniform vec3 uGoldCore;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uWarmed, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.8 + 1.8 * k) + uPhase;

  float ang = u * 6.2831853;
  float waveA = sin(ang * 3.0 - t * 1.9 + v * 4.2) * 0.5 + 0.5;
  float waveB = sin(ang * 2.0 + t * 1.25 - v * 5.6) * 0.5 + 0.5;
  float flame = pow(waveA * 0.58 + waveB * 0.42, 1.3);

  float topFade = mix(0.62, 0.96, k) * (0.78 + 0.22 * flame);
  float bodyMask = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(topFade * 0.52, topFade, v));
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.45);
  float heat = (1.0 - v * 0.85) * (0.52 + 0.48 * k);

  float density = bodyMask * (0.5 + 0.5 * flame) * (0.44 + 0.56 * k);
  if (density < 0.025) discard;

  vec3 col = mix(uEmberDeep, uSunAmber, clamp(heat * 0.72 + flame * 0.34, 0.0, 1.0));
  col = mix(col, uGoldCore, clamp(heat * (1.0 - fresnel * 0.45) * (0.42 + 0.48 * k), 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(density * (0.56 + 0.3 * k), 0.0, 0.86);
  gl_FragColor = vec4(col, alpha);
}
`;

// 1b. Dawn Colonnade Gazebo: Low Face-On Alpha Grazing-Fresnel Golden Rest Veil (`<= 1.74` HDR)
const DAWN_REST_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uWarmed;
uniform vec3 uWarmAmber;
uniform vec3 uSunGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uWarmed, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.75 + 0.95 * k) + uPhase;

  float vertEnv = smoothstep(0.0, 0.24, v) * pow(1.0 - smoothstep(0.52, 1.0, v), 1.35);
  float ang = u * 6.2831853;
  float drift = 0.58 + 0.42 * sin(ang * 2.0 - t * 1.1 + v * 3.4);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.65);

  float density = vertEnv * (0.42 + 0.58 * drift) * (0.28 + 0.72 * k);
  if (density < 0.015) discard;

  vec3 col = mix(uWarmAmber, uSunGold, clamp(fresnel * 0.68 + drift * 0.32, 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(vertEnv * (0.025 + 0.22 * fresnel + 0.03 * drift) * (0.34 + 0.66 * k), 0.0, 0.26);
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 2a. Glacial Crystal Arbor: Translucent Faceted Ice Oculus Crown (`<= 1.74` HDR)
const ICE_OCULUS_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uWarmed;
uniform vec3 uDeepSapphire;
uniform vec3 uIceCyan;
uniform vec3 uFrostRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uWarmed, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.8 + 1.0 * k) + uPhase;

  float ang = u * 6.2831853;
  float shimmer = 0.6 + 0.4 * sin(ang * 3.0 - t * 1.25 + v * 3.0);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.6);
  float crownBand = smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.84, 1.0, v));

  vec3 col = mix(uDeepSapphire, uIceCyan, clamp(shimmer * 0.55 + v * 0.38, 0.0, 1.0));
  col += uFrostRim * fresnel * (0.38 + 0.46 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp((0.28 + 0.32 * fresnel + 0.18 * shimmer * crownBand) * (0.55 + 0.45 * k), 0.0, 0.78);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 2b. Glacial Crystal Arbor: Soft Atmospheric Wispy Grazing-Fresnel Clarity Mist (`<= 1.74` HDR)
const CLARITY_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uWarmed;
uniform vec3 uDeepSapphire;
uniform vec3 uClarityCyan;
uniform vec3 uFrostRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uWarmed, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.7 + 1.1 * k) + uPhase;

  float vertEnv = smoothstep(0.0, 0.28, v) * pow(1.0 - smoothstep(0.42, 1.0, v), 1.55);
  float ang = u * 6.2831853;
  float wispA = sin(ang * 3.0 + t * 0.85 + v * 4.8) * 0.5 + 0.5;
  float wispB = sin(ang * 2.0 - t * 0.55 - v * 3.2) * 0.5 + 0.5;
  float cascade = pow(wispA * 0.62 + wispB * 0.38, 1.45);
  float wispMask = smoothstep(0.16, 0.92, cascade);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 3.15);

  float density = vertEnv * (0.18 + 0.82 * wispMask) * (0.26 + 0.74 * k);
  if (density < 0.015) discard;

  vec3 col = mix(uDeepSapphire, uClarityCyan, clamp(cascade * 0.56 + fresnel * 0.44, 0.0, 1.0));
  col += uFrostRim * pow(fresnel, 2.35) * (0.22 + 0.34 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(
    vertEnv * (0.012 + 0.135 * fresnel * (0.35 + 0.65 * wispMask) + 0.022 * wispMask) * (0.34 + 0.66 * k),
    0.0,
    0.17
  );
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Tempest Wind Pavilion: Smooth Swirling Cobalt-Gold Gale Ribbons (`<= 1.76` HDR)
const GALE_LIFT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uWarmed;
uniform vec3 uCobaltGale;
uniform vec3 uSkyGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uWarmed, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.3 + 1.7 * k) + uPhase;

  float endEnv = smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.82, 1.0, v));
  float crossEnv = smoothstep(0.0, 0.22, u) * (1.0 - smoothstep(0.78, 1.0, u));
  float streamOffset = sin(v * 5.0 - t * 2.0) * 0.14;
  float distAxis = abs((u - 0.5) * 2.0 + streamOffset);
  float silkCore = exp(-distAxis * distAxis * 6.2);
  float goldThread = exp(-pow(distAxis - 0.34, 2.0) * 18.0);
  float surge = 0.62 + 0.38 * sin(v * 7.0 - t * 2.6);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.6);

  float shape = clamp(silkCore * 0.68 + goldThread * 0.72, 0.0, 1.0);
  float energy = endEnv * crossEnv * shape * surge * (0.32 + 0.68 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uCobaltGale, uSkyGold, clamp(goldThread * 0.78 + fresnel * 0.22, 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(endEnv * crossEnv * (0.12 + 0.24 * silkCore + 0.22 * goldThread + 0.12 * fresnel) * surge * (0.38 + 0.62 * k), 0.0, 0.58);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 4. Nightlord Veil Rotunda: Soft Atmospheric Wispy Grazing-Fresnel Velvet-Violet Calm Mist (`<= 1.76` HDR)
const SHADE_CALM_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uWarmed;
uniform vec3 uVelvetCore;
uniform vec3 uPaleViolet;
uniform vec3 uDuskGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uWarmed, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.7 + 0.95 * k) + uPhase;

  float vertEnv = smoothstep(0.0, 0.28, v) * pow(1.0 - smoothstep(0.42, 1.0, v), 1.55);
  float ang = u * 6.2831853;
  float swirlA = sin(ang * 2.0 - t * 1.05 + v * 4.2) * 0.5 + 0.5;
  float swirlB = sin(ang * 3.0 + t * 0.68 - v * 2.8) * 0.5 + 0.5;
  float calmWave = pow(swirlA * 0.62 + swirlB * 0.38, 1.5);
  float wispMask = smoothstep(0.18, 0.92, calmWave);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 3.15);

  float density = vertEnv * (0.18 + 0.82 * wispMask) * (0.26 + 0.74 * k);
  if (density < 0.015) discard;

  vec3 col = mix(uVelvetCore, uPaleViolet, clamp(fresnel * 0.72 + calmWave * 0.34, 0.0, 1.0));
  col += uDuskGold * pow(fresnel, 2.5) * wispMask * (0.2 + 0.36 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(
    vertEnv * (0.014 + 0.145 * fresnel * (0.35 + 0.65 * wispMask) + 0.024 * wispMask) * (0.32 + 0.68 * k),
    0.0,
    0.19
  );
  if (alpha < 0.01) discard;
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, SANCTUARY_PAVILION_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Pavilion 1: Dawn Colonnade Gazebo (`dawn_colonnade_gazebo`)
// ============================================================================

interface DawnColonnadeGeos {
  gazeboSolid: THREE.BufferGeometry;
  hearthGlow: THREE.BufferGeometry;
  sunburstCrest: THREE.BufferGeometry;
  motesGlow: THREE.BufferGeometry;
  hearthFlames: THREE.BufferGeometry;
  restVeil: THREE.BufferGeometry;
}

interface DawnColonnadeRig {
  root: THREE.Group;
  sunburstPivot: THREE.Group;
  dawnMotesPivot: THREE.Group;
  hearthGlowMat: THREE.MeshBasicMaterial;
  motesGlowMat: THREE.MeshBasicMaterial;
  hearthFlameMat: THREE.ShaderMaterial;
  restVeilMat: THREE.ShaderMaterial;
  hearthFlameMesh: THREE.Mesh;
  restVeilMesh: THREE.Mesh;
}

function buildDawnColonnadeGeos(): DawnColonnadeGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const hearthGlowParts: THREE.BufferGeometry[] = [];

  // 1. Stepped Circular Ivory-Limestone & Gilded Bronze Dais (y = 0.00..0.46m, R = 2.02m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 2.02 },
        { y: 0.14, rx: 2.0 },
        { y: 0.16, rx: 1.88 },
        { y: 0.3, rx: 1.86 },
        { y: 0.32, rx: 1.74 },
        { y: 0.44, rx: 1.72 },
        { y: 0.46, rx: 1.68 },
      ],
      24,
    ),
    TONE.ivoryLimestone,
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

  // Warm brushed-gold step trim bands on all 3 dais tiers
  const daisBands: readonly [number, number][] = [
    [1.99, 0.148],
    [1.85, 0.308],
    [1.71, 0.452],
  ];
  for (let i = 0; i < daisBands.length; i++) {
    const [rad, y] = daisBands[i];
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [rad - 0.024, y - 0.016],
          [rad + 0.022, y - 0.014],
          [rad + 0.032, y],
          [rad + 0.018, y + 0.016],
          [rad - 0.024, y + 0.016],
        ],
        24,
      ),
      i === 2 ? TONE.gildedGold : TONE.burnishedBronze,
    );
  }

  // Compass Floor Rosette Inlay at y = 0.462..0.482m
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.12, 0.46],
        [1.22, 0.46],
        [1.21, 0.476],
        [1.13, 0.476],
      ],
      24,
    ),
    TONE.burnishedBronze,
  );
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.64, 0.46],
        [0.72, 0.46],
        [0.71, 0.478],
        [0.65, 0.478],
      ],
      24,
    ),
    TONE.gildedGold,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isCard = i % 2 === 0;
    const len = isCard ? 0.86 : 0.62;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(isCard ? 0.055 : 0.038, 0.018, len, 0.008, { topTaperX: 0.72 }),
      isCard ? TONE.gildedGold : TONE.burnishedBronze,
      Math.sin(a) * (0.48 + len * 0.5),
      0.46,
      Math.cos(a) * (0.48 + len * 0.5),
      0,
      a,
      0,
    );
  }

  // Front (+Z) ceremonial threshold curb bollards flanking the wide open entrance bay
  for (const side of [-1, 1]) {
    const bx = side * 0.82;
    const bz = 1.78;
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.14 },
          { y: 0.18, rx: 0.125 },
          { y: 0.36, rx: 0.115 },
          { y: 0.48, rx: 0.13 },
          { y: 0.54, rx: 0.095 },
        ],
        8,
      ),
      TONE.ivoryWarmMid,
      bx,
      0,
      bz,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.068, 0.095, 0.04, 8),
      TONE.gildedGold,
      bx,
      0.58,
      bz,
    );
  }

  // 2. 6 Fluted Corinthian/Doric Colonnade Pillars (R = 1.62m at 30 deg + i*60 deg, y = 0.46..3.12m)
  const pillarRadius = 1.62;
  for (let i = 0; i < 6; i++) {
    const a = (30 + i * 60) * DEG;
    const px = Math.sin(a) * pillarRadius;
    const pz = Math.cos(a) * pillarRadius;

    // Molded stepped plinth & torus base (y = 0.46..0.74m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.36, 0.11, 0.36, 0.032, { topTaperX: 0.94, topTaperZ: 0.94 }),
      TONE.ivoryShadow,
      px,
      0.45,
      pz,
      0,
      a,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.56, rx: 0.175 },
          { y: 0.62, rx: 0.165 },
          { y: 0.67, rx: 0.148 },
          { y: 0.72, rx: 0.156 },
          { y: 0.76, rx: 0.135 },
        ],
        16,
      ),
      TONE.ivoryWarmMid,
      px,
      0,
      pz,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.148, 0.018, 6, 16),
      TONE.burnishedBronze,
      px,
      0.74,
      pz,
    );

    // 12-flute tapered colonnade shaft with classical entasis (y = 0.74..2.80m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.74, rx: 0.134, fluteAmp: 0.06 },
          { y: 1.25, rx: 0.13, fluteAmp: 0.068 },
          { y: 1.85, rx: 0.124, fluteAmp: 0.068 },
          { y: 2.42, rx: 0.117, fluteAmp: 0.065 },
          { y: 2.8, rx: 0.112, fluteAmp: 0.055 },
        ],
        24,
        { fluteLobes: 12 },
      ),
      TONE.ivoryLimestone,
      px,
      0,
      pz,
    );

    // Gilded astragal collar & Corinthian acanthus bell capital (y = 2.78..3.12m)
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.122, 0.018, 6, 16),
      TONE.gildedGold,
      px,
      2.8,
      pz,
    );
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 2.8, rx: 0.114, fluteAmp: 0.04 },
          { y: 2.9, rx: 0.145, fluteAmp: 0.09 },
          { y: 3.01, rx: 0.185, fluteAmp: 0.11 },
          { y: 3.07, rx: 0.195, fluteAmp: 0.04 },
        ],
        16,
        { fluteLobes: 8 },
      ),
      TONE.gildedGold,
      px,
      0,
      pz,
    );
    // Molded ivory abacus cap (y = 3.05..3.14m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.4, 0.09, 0.4, 0.026, { bottomTaperX: 0.88, bottomTaperZ: 0.88 }),
      TONE.ivoryLimestone,
      px,
      3.05,
      pz,
      0,
      a,
      0,
    );

    // Curved gilded bronze spandrel arch linking pillar i to pillar i+1 (+60 deg sweep across front +Z bay when i=5)
    const aNext = (30 + (i + 1) * 60) * DEG;
    const archPts: [number, number, number][] = [];
    const archHws: number[] = [];
    const archHts: number[] = [];
    const archSegs = 8;
    for (let k = 0; k <= archSegs; k++) {
      const t = k / archSegs;
      const ang = lerp(a, aNext, t);
      const lift = Math.sin(t * Math.PI) * 0.28;
      archPts.push([Math.sin(ang) * pillarRadius, 2.84 + lift, Math.cos(ang) * pillarRadius]);
      archHws.push(0.042);
      archHts.push(0.048);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(archPts, archHws, archHts, { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] }),
      TONE.burnishedBronze,
    );
  }

  // 3. Curved Entablature Architrave Ring & Dentil Cornice (y = 3.08..3.36m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.48, 3.1],
        [1.76, 3.1],
        [1.79, 3.16],
        [1.74, 3.22],
        [1.84, 3.29],
        [1.86, 3.35],
        [1.56, 3.36],
        [1.46, 3.26],
      ],
      24,
    ),
    TONE.ivoryLimestone,
  );
  // Gilded frieze band around entablature exterior
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.74, 3.17],
        [1.8, 3.17],
        [1.8, 3.235],
        [1.74, 3.235],
      ],
      24,
    ),
    TONE.gildedGold,
  );
  // 24 Sculpted Dentil Cornice Brackets around the overhang
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.065, 0.065, 0.11, 0.012),
      TONE.burnishedBronze,
      Math.sin(a) * 1.78,
      3.23,
      Math.cos(a) * 1.78,
      0,
      a,
      0,
    );
  }

  // 4. Two Open Curved Carved Ivory & Crimson Sanctuary Benches (rear-left & rear-right bays)
  const benchArcs: readonly [number, number][] = [
    [98 * DEG, 142 * DEG],
    [218 * DEG, 262 * DEG],
  ];
  const benchR = 1.34;
  for (let b = 0; b < benchArcs.length; b++) {
    const [a0, a1] = benchArcs[b];
    // Carved curved marble bench slab (y = 0.84..0.94m)
    placeTonePart(
      solidParts,
      buildRawCurvedBenchArc(benchR, 0.44, 0.84, 0.1, a0, a1, 10),
      TONE.ivoryLimestone,
    );
    // Plush crimson velvet sanctuary cushion (y = 0.93..1.03m)
    placeTonePart(
      solidParts,
      buildRawCurvedBenchArc(benchR, 0.36, 0.93, 0.095, a0 + 0.04, a1 - 0.04, 10),
      TONE.crimsonCushion,
    );
    // Curved gilded backrest rail (y = 1.24..1.33m) at outer bench edge
    placeTonePart(
      solidParts,
      buildRawCurvedBenchArc(benchR + 0.19, 0.065, 1.24, 0.085, a0, a1, 10),
      TONE.gildedGold,
    );
    // 3 sculpted bench pedestal legs + backrest balusters
    for (let leg = 0; leg < 3; leg++) {
      const la = lerp(a0 + 0.06, a1 - 0.06, leg / 2);
      const lx = Math.sin(la) * benchR;
      const lz = Math.cos(la) * benchR;
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.11, 0.4, 0.38, 0.022, { topTaperZ: 1.06, bottomTaperZ: 0.86 }),
        TONE.ivoryWarmMid,
        lx,
        0.45,
        lz,
        0,
        la,
        0,
      );
      placeTonePart(
        solidParts,
        buildRawTurnedLoft(
          [
            { y: 0.92, rx: 0.032 },
            { y: 1.08, rx: 0.024 },
            { y: 1.26, rx: 0.03 },
          ],
          8,
        ),
        TONE.burnishedBronze,
        Math.sin(la) * (benchR + 0.19),
        0,
        Math.cos(la) * (benchR + 0.19),
      );
    }
  }

  // 5. Central Bronze Sun-Lantern Hearth Pedestal (y = 0.46..1.85m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.46, rx: 0.48 },
        { y: 0.56, rx: 0.42 },
        { y: 0.64, rx: 0.34, fluteAmp: 0.05 },
        { y: 0.96, rx: 0.3, fluteAmp: 0.05 },
        { y: 1.04, rx: 0.38 },
        { y: 1.12, rx: 0.42 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.ivoryWarmMid,
  );
  // Bronze brazier basin & sun-collar (y = 1.10..1.32m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 1.08, rx: 0.36 },
        { y: 1.18, rx: 0.44 },
        { y: 1.28, rx: 0.47 },
        { y: 1.32, rx: 0.41 },
      ],
      12,
    ),
    TONE.darkBronze,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.455, 0.022, 6, 18),
    TONE.gildedGold,
    0,
    1.28,
    0,
  );
  // 6 curved bronze lantern cage mullions rising around the open hearth fire (y = 1.26..1.76m)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 0.42, 1.26, ca * 0.42],
          [sa * 0.45, 1.44, ca * 0.45],
          [sa * 0.39, 1.62, ca * 0.39],
          [sa * 0.24, 1.74, ca * 0.24],
        ],
        [0.024, 0.022, 0.02, 0.018],
        [0.024, 0.022, 0.02, 0.018],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.burnishedBronze,
    );
  }
  // Ornate bronze lantern cupola cap (y = 1.72..1.85m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 1.72, rx: 0.28 },
        { y: 1.77, rx: 0.19 },
        { y: 1.82, rx: 0.08 },
        { y: 1.85, rx: 0.012 },
      ],
      12,
    ),
    TONE.gildedGold,
  );
  // Glowing golden ember bed inside the sun-lantern bowl
  placeLuminousPart(
    hearthGlowParts,
    buildRawTurnedLoft(
      [
        { y: 1.28, rx: 0.34 },
        { y: 1.34, rx: 0.28 },
        { y: 1.38, rx: 0.14 },
        { y: 1.4, rx: 0.01 },
      ],
      12,
    ),
    [0.9, 0.72, 0.26],
    [0.72, 0.34, 0.08],
  );

  // 6. Scalloped Verdigris-Copper & Gold Ogee Cupola Dome (y = 3.28..4.72m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 3.32, rx: 1.78, fluteAmp: 0.042 },
        { y: 3.54, rx: 1.66, fluteAmp: 0.05 },
        { y: 3.8, rx: 1.42, fluteAmp: 0.052 },
        { y: 4.06, rx: 1.06, fluteAmp: 0.048 },
        { y: 4.28, rx: 0.66, fluteAmp: 0.04 },
        { y: 4.44, rx: 0.42, fluteAmp: 0.025 },
        { y: 4.52, rx: 0.36, fluteAmp: 0.01 },
      ],
      24,
      { fluteLobes: 12, capBottom: true, capTop: true },
    ),
    TONE.verdigrisCopper,
  );

  // 12 Burnished-Gold Exterior Ogee Ridge Ribs
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 1.84, 3.31, ca * 1.84],
          [sa * 1.72, 3.54, ca * 1.72],
          [sa * 1.48, 3.8, ca * 1.48],
          [sa * 1.11, 4.06, ca * 1.11],
          [sa * 0.7, 4.28, ca * 0.7],
          [sa * 0.42, 4.48, ca * 0.42],
        ],
        [0.032, 0.028, 0.026, 0.024, 0.022, 0.02],
        [0.036, 0.032, 0.028, 0.026, 0.024, 0.02],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.gildedGold,
    );
  }

  // Cupola Lantern Drum & Lotus Finial Base (y = 4.48..4.74m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.48, rx: 0.38 },
        { y: 4.54, rx: 0.34 },
        { y: 4.66, rx: 0.32 },
        { y: 4.72, rx: 0.24 },
      ],
      12,
    ),
    TONE.verdigrisDeep,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.35, 0.024, 6, 16),
    TONE.gildedGold,
    0,
    4.52,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.31, 0.022, 6, 16),
    TONE.gildedGold,
    0,
    4.68,
    0,
  );
  // Sculpted gilded finial stem seating the rotating sunburst cleanly above the cupola lantern drum (y = 4.68..4.88m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.68, rx: 0.16 },
        { y: 4.74, rx: 0.105 },
        { y: 4.78, rx: 0.056 },
        { y: 4.84, rx: 0.034 },
        { y: 4.88, rx: 0.024 },
      ],
      12,
    ),
    TONE.gildedGold,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.11, 0.018, 6, 14),
    TONE.burnishedBronze,
    0,
    4.74,
    0,
  );
  // Warm cupola beacon core
  placeLuminousPart(
    hearthGlowParts,
    buildRawTurnedLoft(
      [
        { y: 4.54, rx: 0.26 },
        { y: 4.66, rx: 0.26 },
      ],
      12,
    ),
    [0.9, 0.76, 0.32],
    [0.72, 0.42, 0.14],
  );

  // 7. Rotating Sunburst Crest (centered strictly at (0, 0, 0), mounted at y = 4.92m, lower rays cleanly above y = 4.72m)
  const sunburstParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    sunburstParts,
    buildRawFacetedGem(0.08, 0.09, 0.058, 8),
    TONE.gildedGold,
    0,
    0,
    0,
  );
  placeTonePart(
    sunburstParts,
    buildRawFacetedRing(0.108, 0.017, 6, 16),
    TONE.burnishedBronze,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const isLong = i % 2 === 0;
    const rayLen = isLong ? 0.166 : 0.118;
    placeTonePart(
      sunburstParts,
      buildRawTaperedSpire(0.023, 0.015, rayLen, 4),
      TONE.gildedGold,
      Math.cos(a) * 0.052,
      Math.sin(a) * 0.052,
      0,
      0,
      0,
      a - Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
      'ZYX',
    );
  }

  // 8. Orbiting Golden Rest-Aura Motes (centered at (0, 0, 0), mounted at y = 1.95m)
  const motesParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rad = 0.88 + (i % 3) * 0.16;
    const yOff = Math.sin(i * 1.7) * 0.62;
    const sz = 0.036 + (i % 2) * 0.014;
    placeLuminousPart(
      motesParts,
      buildRawFacetedGem(sz, sz * 1.45, sz * 1.45, 6),
      [0.9, 0.8, 0.36],
      [0.78, 0.5, 0.16],
      Math.sin(a) * rad,
      yOff,
      Math.cos(a) * rad,
    );
  }

  // 9. Hearth Flame Plume Shell (`DAWN_HEARTH_FRAG`) & Low-Alpha Rest Veil (`DAWN_REST_VEIL_FRAG`)
  const flameParts: THREE.BufferGeometry[] = [
    buildUvRevolveShell(
      [
        { y: 1.3, r: 0.24 },
        { y: 1.44, r: 0.22, twist: 0.25 },
        { y: 1.58, r: 0.14, twist: 0.55 },
        { y: 1.72, r: 0.03, twist: 0.9 },
      ],
      16,
    ),
    buildUvRevolveShell(
      [
        { y: 1.31, r: 0.14 },
        { y: 1.46, r: 0.13, twist: -0.3 },
        { y: 1.62, r: 0.07, twist: -0.6 },
        { y: 1.7, r: 0.015, twist: -0.9 },
      ],
      12,
    ),
  ];

  const restVeil = buildUvRevolveShell(
    [
      { y: 0.56, r: 1.18 },
      { y: 1.15, r: 1.12, twist: 0.2 },
      { y: 1.82, r: 1.06, twist: 0.45 },
      { y: 2.48, r: 0.96, twist: 0.7 },
    ],
    22,
  );

  return {
    gazeboSolid: mergeSculptedGeos(solidParts, true, true),
    hearthGlow: mergeSculptedGeos(hearthGlowParts, true, false),
    sunburstCrest: mergeSculptedGeos(sunburstParts, true, false),
    motesGlow: mergeSculptedGeos(motesParts, true, false),
    hearthFlames: mergeUvEffectGeos(flameParts),
    restVeil,
  };
}

function instantiateDawnColonnadeRig(
  geos: DawnColonnadeGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): DawnColonnadeRig {
  const root = new THREE.Group();
  root.name = `${prefix}_dawn_colonnade_gazebo_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.gazeboSolid, solidMat);
  solidMesh.name = `${prefix}_dawn_gazebo_solid_mesh`;
  root.add(solidMesh);

  const hearthGlowMat = createLuminousMat(
    `${prefix}_dawn_hearth_glow_mat`,
    1.36,
    0.88,
    0.28,
    DAWN_HEARTH_MAX_HDR,
    matsOut,
  );
  const hearthGlowMesh = new THREE.Mesh(geos.hearthGlow, hearthGlowMat);
  hearthGlowMesh.name = `${prefix}_dawn_hearth_glow_mesh`;
  root.add(hearthGlowMesh);

  // Rotating Sunburst Crest at (0, 4.92, 0) atop gilded finial stem (lower rays cleanly above lantern drum y = 4.72m)
  const sunburstPivot = new THREE.Group();
  sunburstPivot.name = `${prefix}_dawn_sunburst_pivot`;
  sunburstPivot.rotation.order = 'ZYX';
  sunburstPivot.position.set(0, 4.92, 0);
  const sunburstMesh = new THREE.Mesh(geos.sunburstCrest, solidMat);
  sunburstMesh.name = `${prefix}_dawn_sunburst_mesh`;
  sunburstPivot.add(sunburstMesh);
  root.add(sunburstPivot);

  // Orbiting Rest-Aura Motes at (0, 1.95, 0)
  const motesGlowMat = createLuminousMat(
    `${prefix}_dawn_motes_glow_mat`,
    1.46,
    1.12,
    0.42,
    DAWN_MOTE_MAX_HDR,
    matsOut,
  );
  const dawnMotesPivot = new THREE.Group();
  dawnMotesPivot.name = `${prefix}_dawn_motes_pivot`;
  dawnMotesPivot.rotation.order = 'ZYX';
  dawnMotesPivot.position.set(0, 1.95, 0);
  const motesMesh = new THREE.Mesh(geos.motesGlow, motesGlowMat);
  motesMesh.name = `${prefix}_dawn_motes_mesh`;
  dawnMotesPivot.add(motesMesh);
  root.add(dawnMotesPivot);

  // Sun-Lantern Hearth Flame Shader (`DAWN_HEARTH_FRAG`, NormalBlending, <= 1.76 HDR)
  const hearthFlameMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_PAVILION_UV_NORMAL_VERT,
    fragmentShader: DAWN_HEARTH_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uWarmed: { value: 0 },
      uEmberDeep: { value: makeClampedColor(1.08, 0.34, 0.08, DAWN_HEARTH_MAX_HDR) },
      uSunAmber: { value: makeClampedColor(1.56, 0.88, 0.2, DAWN_HEARTH_MAX_HDR) },
      uGoldCore: { value: makeClampedColor(1.74, 1.48, 0.72, DAWN_HEARTH_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  hearthFlameMat.name = `${prefix}_dawn_hearth_flame_mat`;
  matsOut.push(hearthFlameMat);

  const hearthFlameMesh = new THREE.Mesh(geos.hearthFlames, hearthFlameMat);
  hearthFlameMesh.name = `${prefix}_dawn_hearth_flame_mesh`;
  hearthFlameMesh.renderOrder = 3;
  root.add(hearthFlameMesh);

  // Golden Rest Aura Veil (`DAWN_REST_VEIL_FRAG`, NormalBlending, depthWrite: false, <= 1.74 HDR)
  const restVeilMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_PAVILION_UV_NORMAL_VERT,
    fragmentShader: DAWN_REST_VEIL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uWarmed: { value: 0 },
      uWarmAmber: { value: makeClampedColor(1.32, 0.76, 0.22, DAWN_VEIL_MAX_HDR) },
      uSunGold: { value: makeClampedColor(1.72, 1.38, 0.62, DAWN_VEIL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  restVeilMat.name = `${prefix}_dawn_rest_veil_mat`;
  matsOut.push(restVeilMat);

  const restVeilMesh = new THREE.Mesh(geos.restVeil, restVeilMat);
  restVeilMesh.name = `${prefix}_dawn_rest_veil_mesh`;
  restVeilMesh.renderOrder = 2;
  root.add(restVeilMesh);

  return {
    root,
    sunburstPivot,
    dawnMotesPivot,
    hearthGlowMat,
    motesGlowMat,
    hearthFlameMat,
    restVeilMat,
    hearthFlameMesh,
    restVeilMesh,
  };
}

function animateDawnColonnadeRig(
  rig: DawnColonnadeRig,
  time: number,
  warmFactor: number,
  phase: number,
): void {
  const k = clamp(warmFactor, 0, 1);

  // Rotating sunburst finial crest
  rig.sunburstPivot.rotation.set(0, (time * lerp(0.18, 0.72, k) + phase) % TAU, 0);

  // Orbiting rest-aura motes with gentle vertical breathing
  const orbitSpeed = lerp(0.14, 0.56, k);
  const bob = Math.sin(time * lerp(0.8, 1.4, k) + phase) * lerp(0.04, 0.1, k);
  rig.dawnMotesPivot.position.set(0, 1.95 + bob, 0);
  rig.dawnMotesPivot.rotation.set(
    Math.sin(time * 0.45 + phase) * 0.06,
    (time * orbitSpeed + phase) % TAU,
    Math.cos(time * 0.38 + phase) * 0.05,
  );

  // Warm sun-lantern glow & mote radiance (<= 1.76 HDR)
  const pulse = 0.9 + 0.1 * Math.sin(time * (1.8 + 1.4 * k) + phase);
  setClampedRGB(
    rig.hearthGlowMat.color,
    lerp(0.66, 1.74, k) * pulse,
    lerp(0.38, 1.18, k) * pulse,
    lerp(0.14, 0.42, k) * pulse,
    DAWN_HEARTH_MAX_HDR,
  );
  setClampedRGB(
    rig.motesGlowMat.color,
    lerp(0.62, 1.72, k) * pulse,
    lerp(0.44, 1.36, k) * pulse,
    lerp(0.18, 0.54, k) * pulse,
    DAWN_MOTE_MAX_HDR,
  );

  rig.hearthFlameMat.uniforms.uTime.value = time;
  rig.hearthFlameMat.uniforms.uWarmed.value = k;
  rig.restVeilMat.uniforms.uTime.value = time;
  rig.restVeilMat.uniforms.uWarmed.value = k;
}

// ============================================================================
// 9. Pavilion 2: Glacial Crystal Arbor (`glacial_crystal_arbor`)
// ============================================================================

interface GlacialArborGeos {
  arborSolid: THREE.BufferGeometry;
  glacierVeinsGlow: THREE.BufferGeometry;
  prismSolid: THREE.BufferGeometry;
  prismGlow: THREE.BufferGeometry;
  clarityMotesGlow: THREE.BufferGeometry;
  iceOculus: THREE.BufferGeometry;
  clarityVeil: THREE.BufferGeometry;
}

interface GlacialArborRig {
  root: THREE.Group;
  prismPivot: THREE.Group;
  clarityMotesPivot: THREE.Group;
  glacierVeinsMat: THREE.MeshBasicMaterial;
  prismGlowMat: THREE.MeshBasicMaterial;
  motesGlowMat: THREE.MeshBasicMaterial;
  iceOculusMat: THREE.ShaderMaterial;
  clarityVeilMat: THREE.ShaderMaterial;
  iceOculusMesh: THREE.Mesh;
  clarityVeilMesh: THREE.Mesh;
}

function buildGlacialArborGeos(): GlacialArborGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const veinGlowParts: THREE.BufferGeometry[] = [];
  const hexOffset = Math.PI / 6; // vertices at 30 deg + i*60 deg, open flat entrance face at +Z

  // 1. Stepped Hexagonal Frost-Granite Terrace (y = 0.00..0.48m, R = 1.92m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.92 },
        { y: 0.22, rx: 1.89 },
        { y: 0.25, rx: 1.74 },
        { y: 0.45, rx: 1.71 },
        { y: 0.48, rx: 1.66 },
      ],
      6,
      { angleOffset: hexOffset },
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

  // Hammered-silver beveled perimeter trim rings on both hexagonal tiers
  const hexTrims: readonly [number, number][] = [
    [1.88, 0.235],
    [1.69, 0.468],
  ];
  for (let i = 0; i < hexTrims.length; i++) {
    const [rad, y] = hexTrims[i];
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [rad - 0.03, y - 0.018],
          [rad + 0.028, y - 0.016],
          [rad + 0.038, y],
          [rad + 0.022, y + 0.018],
          [rad - 0.03, y + 0.018],
        ],
        6,
        { angleOffset: hexOffset },
      ),
      TONE.hammeredSilver,
    );
  }

  // Hexagonal floor clarity rune inlays (y = 0.482..0.494m)
  placeLuminousPart(
    veinGlowParts,
    buildRawHollowRevolve(
      [
        [0.92, 0.48],
        [0.98, 0.48],
        [0.97, 0.494],
        [0.93, 0.494],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    [0.44, 0.84, 0.9],
    [0.14, 0.46, 0.78],
  );

  // 2. 6 Corner Sapphire Crystal Plinths & Sweeping Gothic-Ice Vault Ribs (R_base = 1.64m at 30 deg + i*60 deg)
  for (let i = 0; i < 6; i++) {
    const a = (30 + i * 60) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);

    // Corner frost-granite plinth grounded flush at y = 0.00
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.26 },
          { y: 0.24, rx: 0.24 },
          { y: 0.5, rx: 0.21 },
          { y: 0.64, rx: 0.19 },
        ],
        6,
        { angleOffset: a },
      ),
      TONE.graniteMid,
      sa * 1.66,
      0,
      ca * 1.66,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Silver collar cuff
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.205, 0.022, 6, 12),
      TONE.hammeredSilver,
      sa * 1.66,
      0.56,
      ca * 1.66,
    );
    // Faceted sapphire outer corner crystal cluster sprouting outward
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.075, 0.075, 0.58, 6, { leanX: 0, leanZ: 0.12 }),
      TONE.sapphireCrystal,
      sa * 1.82,
      0.24,
      ca * 1.82,
      0,
      a,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.052, 0.052, 0.4, 6, { leanX: 0.08, leanZ: 0.08 }),
      TONE.frostIceFacet,
      sa * 1.84,
      0.22,
      ca * 1.84,
      0,
      a + 0.22,
      0,
    );

    // Main Sweeping Gothic-Ice Granite Vault Rib (y = 0.56..4.38m)
    const ribPts: [number, number, number][] = [];
    const ribHws: number[] = [];
    const ribHts: number[] = [];
    const veinPts: [number, number, number][] = [];
    const veinHws: number[] = [];
    const veinHts: number[] = [];
    const segs = 12;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      let rad: number;
      let y: number;
      if (t < 0.44) {
        const u = t / 0.44;
        rad = lerp(1.64, 1.56, u * u);
        y = lerp(0.56, 2.38, u);
      } else {
        const u = (t - 0.44) / 0.56;
        // Dramatic pointed gothic inward sweep into oculus crown
        rad = lerp(1.56, 0.5, Math.pow(u, 1.38));
        y = lerp(2.38, 4.38, Math.pow(u, 0.86));
      }
      ribPts.push([sa * rad, y, ca * rad]);
      ribHws.push(lerp(0.115, 0.068, t));
      ribHts.push(lerp(0.125, 0.078, t));

      // Inner luminous sapphire glacier vein tracing the vault rib
      const vRad = rad - lerp(0.09, 0.055, t);
      veinPts.push([sa * vRad, y, ca * vRad]);
      veinHws.push(lerp(0.032, 0.02, t));
      veinHts.push(lerp(0.026, 0.018, t));
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(ribPts, ribHws, ribHts, { capEnds: true, bevelRatio: 0.34, refAxis: [0, 1, 0] }),
      TONE.graniteMid,
    );
    placeLuminousPart(
      veinGlowParts,
      buildRawSweptRib(veinPts, veinHws, veinHts, { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] }),
      [0.48, 0.86, 0.9],
      [0.14, 0.46, 0.82],
    );

    // Silver rib-banding cuffs along each pier
    for (const cuffY of [1.45, 2.34]) {
      const cuffR = cuffY < 2.0 ? 1.61 : 1.56;
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.24, 0.08, 0.28, 0.022),
        TONE.hammeredSilver,
        sa * cuffR,
        cuffY,
        ca * cuffR,
        0,
        a,
        0,
      );
    }

    // Pointed Gothic silver tracery arch linking rib i to rib i+1 (+60 deg sweep across front +Z bay when i=5)
    const aNext = (30 + (i + 1) * 60) * DEG;
    const tracPts: [number, number, number][] = [];
    const tracHws: number[] = [];
    const tracHts: number[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const ang = lerp(a, aNext, t);
      const peak = 1 - Math.abs(t * 2 - 1);
      const y = 2.62 + Math.pow(peak, 0.78) * 0.68;
      const rad = lerp(1.48, 1.38, peak);
      tracPts.push([Math.sin(ang) * rad, y, Math.cos(ang) * rad]);
      tracHws.push(0.036);
      tracHts.push(0.044);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(tracPts, tracHws, tracHts, { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] }),
      TONE.hammeredSilver,
    );
  }

  // 3. Oculus Crown Ring & 6 Upward Glacier Crystal Spires (y = 4.24..4.85m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.44, 4.26],
        [0.64, 4.28],
        [0.68, 4.38],
        [0.58, 4.46],
        [0.44, 4.44],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.hammeredSilver,
  );
  for (let i = 0; i < 6; i++) {
    const a = (30 + i * 60) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.068, 0.068, 0.48, 6, { leanX: 0, leanZ: -0.1 }),
      TONE.sapphireCrystal,
      sa * 0.54,
      4.37,
      ca * 0.54,
      0,
      a,
      0,
    );
  }

  // 4. Central Carved Fluted Frost-Quartz Focus Pedestal (y = 0.46..1.52m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.46, rx: 0.48 },
        { y: 0.58, rx: 0.42 },
        { y: 0.7, rx: 0.3, fluteAmp: 0.06 },
        { y: 1.18, rx: 0.24, fluteAmp: 0.07 },
        { y: 1.34, rx: 0.32, fluteAmp: 0.04 },
        { y: 1.46, rx: 0.38 },
        { y: 1.52, rx: 0.32 },
      ],
      12,
      { fluteLobes: 6 },
    ),
    TONE.frostQuartz,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.37, 0.022, 6, 12),
    TONE.hammeredSilver,
    0,
    1.46,
    0,
  );
  // 6 hammered-silver lotus cradle prongs opening around the floating prism space (tip at y = 1.54m)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 0.28, 1.38, ca * 0.28],
          [sa * 0.38, 1.48, ca * 0.38],
          [sa * 0.34, 1.56, ca * 0.34],
        ],
        [0.024, 0.022, 0.014],
        [0.024, 0.02, 0.014],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.hammeredSilver,
    );
  }

  // 5. Rotating Clarity Prism Crystal (`prismPivot` centered strictly at (0, 0, 0), mounted at (0, 2.10, 0))
  //    Bottom tip at local y = -0.26 (world y = 1.84m -> >= 21cm clearance above lotus prongs across full bob/tilt!)
  const prismSolidParts: THREE.BufferGeometry[] = [];
  const prismGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    prismSolidParts,
    buildRawFacetedRing(0.32, 0.018, 6, 16),
    TONE.hammeredSilver,
    0,
    0,
    0,
    0.26,
    0,
    0.18,
    1,
    1,
    1,
    false,
    true,
    'ZYX',
  );
  // 4 silver crystal-setting clasps on the tilted ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      prismSolidParts,
      buildRawFacetedGem(0.032, 0.045, 0.045, 6),
      TONE.sapphireCrystal,
      Math.cos(a) * 0.32,
      0,
      Math.sin(a) * 0.32,
    );
  }
  // Core 8-facet sapphire-cyan clarity prism
  placeLuminousPart(
    prismGlowParts,
    buildRawFacetedGem(0.195, 0.34, 0.26, 8, 0.03),
    [0.54, 0.88, 0.9],
    [0.16, 0.5, 0.86],
  );

  // 6. Falling Faceted Icy-Cyan Clarity Motes (`clarityMotesPivot` at (0, 2.50, 0))
  const clarityMotesParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU * 1.5;
    const rad = 0.66 + (i % 4) * 0.17;
    const yOff = lerp(-1.12, 1.12, i / 13);
    const sz = 0.032 + (i % 3) * 0.01;
    placeLuminousPart(
      clarityMotesParts,
      buildRawFacetedGem(sz, sz * 1.65, sz * 1.65, 6),
      [0.58, 0.88, 0.9],
      [0.2, 0.58, 0.88],
      Math.sin(a) * rad,
      yOff,
      Math.cos(a) * rad,
    );
  }

  // 7. Faceted Translucent Ice Oculus Crown (`ICE_OCULUS_FRAG`, y = 4.25..4.78m)
  const iceOculus = buildUvRevolveShell(
    [
      { y: 4.26, r: 0.45 },
      { y: 4.44, r: 0.48 },
      { y: 4.62, r: 0.32 },
      { y: 4.78, r: 0.02 },
    ],
    6,
  );

  // 8. Soft Atmospheric Wispy Grazing-Fresnel Clarity Veil (`CLARITY_VEIL_FRAG`)
  const clarityVeil = buildUvRevolveShell(
    [
      { y: 0.72, r: 1.14 },
      { y: 1.72, r: 1.1, twist: 0.16 },
      { y: 2.74, r: 0.94, twist: 0.32 },
      { y: 3.72, r: 0.54, twist: 0.48 },
    ],
    18,
  );

  return {
    arborSolid: mergeSculptedGeos(solidParts, true, true),
    glacierVeinsGlow: mergeSculptedGeos(veinGlowParts, true, false),
    prismSolid: mergeSculptedGeos(prismSolidParts, true, false),
    prismGlow: mergeSculptedGeos(prismGlowParts, true, false),
    clarityMotesGlow: mergeSculptedGeos(clarityMotesParts, true, false),
    iceOculus,
    clarityVeil,
  };
}

function instantiateGlacialArborRig(
  geos: GlacialArborGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): GlacialArborRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_crystal_arbor_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.arborSolid, solidMat);
  solidMesh.name = `${prefix}_glacial_arbor_solid_mesh`;
  root.add(solidMesh);

  const glacierVeinsMat = createLuminousMat(
    `${prefix}_glacial_veins_mat`,
    0.42,
    1.16,
    1.56,
    GLACIAL_VEIN_MAX_HDR,
    matsOut,
  );
  const glacierVeinsMesh = new THREE.Mesh(geos.glacierVeinsGlow, glacierVeinsMat);
  glacierVeinsMesh.name = `${prefix}_glacial_veins_mesh`;
  root.add(glacierVeinsMesh);

  // Rotating Clarity Prism Crystal at (0, 2.10, 0) (>= 20cm clear of lotus prongs across full bob/tilt)
  const prismGlowMat = createLuminousMat(
    `${prefix}_glacial_prism_glow_mat`,
    0.58,
    1.36,
    1.72,
    GLACIAL_PRISM_MAX_HDR,
    matsOut,
  );
  const prismPivot = new THREE.Group();
  prismPivot.name = `${prefix}_glacial_prism_pivot`;
  prismPivot.rotation.order = 'ZYX';
  prismPivot.position.set(0, 2.1, 0);
  const prismSolidMesh = new THREE.Mesh(geos.prismSolid, solidMat);
  prismSolidMesh.name = `${prefix}_glacial_prism_solid_mesh`;
  const prismGlowMesh = new THREE.Mesh(geos.prismGlow, prismGlowMat);
  prismGlowMesh.name = `${prefix}_glacial_prism_glow_mesh`;
  prismPivot.add(prismSolidMesh, prismGlowMesh);
  root.add(prismPivot);

  // Falling Crystal-Clarity Motes at (0, 2.50, 0)
  const motesGlowMat = createLuminousMat(
    `${prefix}_glacial_motes_glow_mat`,
    0.66,
    1.42,
    1.72,
    GLACIAL_VEIN_MAX_HDR,
    matsOut,
  );
  const clarityMotesPivot = new THREE.Group();
  clarityMotesPivot.name = `${prefix}_glacial_clarity_motes_pivot`;
  clarityMotesPivot.rotation.order = 'ZYX';
  clarityMotesPivot.position.set(0, 2.5, 0);
  const clarityMotesMesh = new THREE.Mesh(geos.clarityMotesGlow, motesGlowMat);
  clarityMotesMesh.name = `${prefix}_glacial_clarity_motes_mesh`;
  clarityMotesPivot.add(clarityMotesMesh);
  root.add(clarityMotesPivot);

  // Translucent Faceted Ice Oculus Crown (`ICE_OCULUS_FRAG`, NormalBlending, <= 1.74 HDR)
  const iceOculusMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_PAVILION_UV_NORMAL_VERT,
    fragmentShader: ICE_OCULUS_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uWarmed: { value: 0 },
      uDeepSapphire: { value: makeClampedColor(0.18, 0.56, 1.24, GLACIAL_OCULUS_MAX_HDR) },
      uIceCyan: { value: makeClampedColor(0.56, 1.38, 1.72, GLACIAL_OCULUS_MAX_HDR) },
      uFrostRim: { value: makeClampedColor(1.08, 1.56, 1.74, GLACIAL_OCULUS_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  iceOculusMat.name = `${prefix}_glacial_ice_oculus_mat`;
  matsOut.push(iceOculusMat);

  const iceOculusMesh = new THREE.Mesh(geos.iceOculus, iceOculusMat);
  iceOculusMesh.name = `${prefix}_glacial_ice_oculus_mesh`;
  iceOculusMesh.renderOrder = 3;
  root.add(iceOculusMesh);

  // Clarity Sheen Veil (`CLARITY_VEIL_FRAG`, NormalBlending, depthWrite: false, <= 1.74 HDR)
  const clarityVeilMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_PAVILION_UV_NORMAL_VERT,
    fragmentShader: CLARITY_VEIL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uWarmed: { value: 0 },
      uDeepSapphire: { value: makeClampedColor(0.16, 0.5, 1.18, GLACIAL_VEIL_MAX_HDR) },
      uClarityCyan: { value: makeClampedColor(0.52, 1.34, 1.72, GLACIAL_VEIL_MAX_HDR) },
      uFrostRim: { value: makeClampedColor(1.04, 1.54, 1.74, GLACIAL_VEIL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  clarityVeilMat.name = `${prefix}_glacial_clarity_veil_mat`;
  matsOut.push(clarityVeilMat);

  const clarityVeilMesh = new THREE.Mesh(geos.clarityVeil, clarityVeilMat);
  clarityVeilMesh.name = `${prefix}_glacial_clarity_veil_mesh`;
  clarityVeilMesh.renderOrder = 2;
  root.add(clarityVeilMesh);

  return {
    root,
    prismPivot,
    clarityMotesPivot,
    glacierVeinsMat,
    prismGlowMat,
    motesGlowMat,
    iceOculusMat,
    clarityVeilMat,
    iceOculusMesh,
    clarityVeilMesh,
  };
}

function animateGlacialArborRig(
  rig: GlacialArborRig,
  time: number,
  warmFactor: number,
  phase: number,
): void {
  const k = clamp(warmFactor, 0, 1);

  // Slowly rotating sapphire-cyan clarity prism with serene levitation (>= 20cm clear of lotus prongs)
  const prismBob = Math.sin(time * lerp(0.85, 1.5, k) + phase) * lerp(0.025, 0.055, k);
  rig.prismPivot.position.set(0, 2.1 + prismBob, 0);
  rig.prismPivot.rotation.set(
    Math.sin(time * 0.55 + phase) * lerp(0.06, 0.14, k),
    (time * lerp(0.24, 0.88, k) + phase) % TAU,
    Math.cos(time * 0.48 + phase) * lerp(0.05, 0.12, k),
  );

  // Gently falling & spiraling crystal-clarity motes (stays cleanly within y = 1.0..4.0m)
  const driftPhase = ((time * lerp(0.12, 0.3, k) + phase * 0.15) % 1 + 1) % 1;
  const fallOff = lerp(0.24, -0.24, driftPhase);
  rig.clarityMotesPivot.position.set(0, 2.5 + fallOff, 0);
  rig.clarityMotesPivot.rotation.set(
    0,
    (time * lerp(-0.1, -0.34, k) + phase) % TAU,
    0,
  );

  // Glacier veins, prism & motes radiance (<= 1.76 HDR)
  const pulse = 0.88 + 0.12 * Math.sin(time * (1.5 + 1.3 * k) + phase);
  setClampedRGB(
    rig.glacierVeinsMat.color,
    lerp(0.22, 0.58, k) * pulse,
    lerp(0.62, 1.38, k) * pulse,
    lerp(0.92, 1.74, k) * pulse,
    GLACIAL_VEIN_MAX_HDR,
  );
  setClampedRGB(
    rig.prismGlowMat.color,
    lerp(0.3, 0.72, k) * pulse,
    lerp(0.76, 1.48, k) * pulse,
    lerp(1.06, 1.76, k) * pulse,
    GLACIAL_PRISM_MAX_HDR,
  );
  setClampedRGB(
    rig.motesGlowMat.color,
    lerp(0.28, 0.68, k) * pulse,
    lerp(0.72, 1.44, k) * pulse,
    lerp(1.0, 1.74, k) * pulse,
    GLACIAL_VEIN_MAX_HDR,
  );

  rig.iceOculusMat.uniforms.uTime.value = time;
  rig.iceOculusMat.uniforms.uWarmed.value = k;
  rig.clarityVeilMat.uniforms.uTime.value = time;
  rig.clarityVeilMat.uniforms.uWarmed.value = k;
}

// ============================================================================
// 10. Pavilion 3: Tempest Wind Pavilion (`tempest_wind_pavilion`)
// ============================================================================

const TEMPEST_CHIME_ANGLES_DEG: readonly number[] = [15, 75, 105, 165, 195, 255, 285, 345];
const TEMPEST_CHIME_RADIUS = 1.88;

interface TempestWindGeos {
  pavilionSolid: THREE.BufferGeometry;
  windSigilGlow: THREE.BufferGeometry;
  windVaneSolid: THREE.BufferGeometry;
  windVaneGlow: THREE.BufferGeometry;
  singleChimeSolid: THREE.BufferGeometry;
  galeRibbons: THREE.BufferGeometry;
}

interface TempestWindRig {
  root: THREE.Group;
  windVanePivot: THREE.Group;
  chimesPivot: THREE.Group;
  chimePivots: THREE.Group[];
  galeRibbonPivot: THREE.Group;
  windSigilMat: THREE.MeshBasicMaterial;
  windVaneGlowMat: THREE.MeshBasicMaterial;
  galeRibbonMat: THREE.ShaderMaterial;
  galeRibbonMesh: THREE.Mesh;
}

function buildTempestWindGeos(): TempestWindGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const sigilGlowParts: THREE.BufferGeometry[] = [];
  const octStepOffset = Math.PI / 8;

  // 1. Octagonal Storm-Slate Deck (y = 0.00..0.46m, R = 1.96m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.96 },
        { y: 0.22, rx: 1.94 },
        { y: 0.24, rx: 1.8 },
        { y: 0.44, rx: 1.78 },
        { y: 0.46, rx: 1.74 },
      ],
      8,
      { angleOffset: octStepOffset },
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

  // Bronze step-edge molding bands
  for (const [rad, y] of [
    [1.92, 0.23],
    [1.76, 0.45],
  ] as const) {
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [rad - 0.028, y - 0.016],
          [rad + 0.028, y - 0.014],
          [rad + 0.036, y],
          [rad + 0.02, y + 0.016],
          [rad - 0.028, y + 0.016],
        ],
        8,
        { angleOffset: octStepOffset },
      ),
      TONE.dragonBronze,
    );
  }

  // Inlaid Bronze & Cobalt Wind-Rose Floor Sigil (y = 0.462..0.48m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.98, 0.46],
        [1.08, 0.46],
        [1.07, 0.478],
        [0.99, 0.478],
      ],
      16,
    ),
    TONE.antiqueBrass,
  );
  placeLuminousPart(
    sigilGlowParts,
    buildRawHollowRevolve(
      [
        [0.54, 0.46],
        [0.6, 0.46],
        [0.59, 0.48],
        [0.55, 0.48],
      ],
      16,
    ),
    [0.42, 0.84, 0.9],
    [0.14, 0.44, 0.84],
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isCard = i % 2 === 0;
    const len = isCard ? 0.92 : 0.68;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(isCard ? 0.054 : 0.038, 0.018, len, 0.008, { topTaperX: 0.68 }),
      isCard ? TONE.skyGold : TONE.dragonBronze,
      Math.sin(a) * (0.28 + len * 0.5),
      0.46,
      Math.cos(a) * (0.28 + len * 0.5),
      0,
      a,
      0,
    );
  }

  // Front (+Z) ceremonial threshold step flush at y = 0.00
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.18, 0.22, 0.36, 0.026),
    TONE.stormSlateMid,
    0,
    0,
    1.86,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // 2. 4 Dragon-Bronze Braced Pavilion Pillars (45 deg + i*90 deg, R = 1.61m, x/z = +-1.14m, y = 0.46..3.05m)
  //    Upper bracket corbels lie STRICTLY within the 4 diagonal pillar planes (zero chime intersection!)
  const pillarR = 1.61;
  for (let i = 0; i < 4; i++) {
    const a = (45 + i * 90) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const px = sa * pillarR;
    const pz = ca * pillarR;

    // Grounded outer corner bollard shoe at R = 1.78m along the same diagonal axis
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.16 },
          { y: 0.24, rx: 0.15 },
          { y: 0.48, rx: 0.14 },
          { y: 0.58, rx: 0.11 },
        ],
        8,
      ),
      TONE.dragonBronze,
      sa * 1.76,
      0,
      ca * 1.76,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.068, 0.09, 0.04, 8),
      TONE.skyGold,
      sa * 1.76,
      0.62,
      ca * 1.76,
    );

    // Molded dragon-bronze pillar plinth shoe (y = 0.46..0.76m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.45, rx: 0.21 },
          { y: 0.56, rx: 0.195 },
          { y: 0.68, rx: 0.16 },
          { y: 0.76, rx: 0.148 },
        ],
        8,
        { angleOffset: a },
      ),
      TONE.dragonBronze,
      px,
      0,
      pz,
    );

    // Chamfered storm-slate pillar shaft (y = 0.74..3.05m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.74, rx: 0.138 },
          { y: 1.45, rx: 0.132 },
          { y: 2.35, rx: 0.126 },
          { y: 3.05, rx: 0.122 },
        ],
        8,
        { angleOffset: a },
      ),
      TONE.stormSlateMid,
      px,
      0,
      pz,
    );

    // 3 sculpted dragon-bronze tie-rings wrapping the pillar
    for (const ry of [1.18, 1.96, 2.74]) {
      placeTonePart(
        solidParts,
        buildRawFacetedRing(0.144, 0.022, 6, 12),
        TONE.antiqueBrass,
        px,
        ry,
        pz,
      );
    }

    // Inward sweeping dragon-bronze bracket corbel (strictly along diagonal plane, R = 1.54 -> 1.14m)
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 1.54, 2.48, ca * 1.54],
          [sa * 1.4, 2.76, ca * 1.4],
          [sa * 1.24, 2.94, ca * 1.24],
          [sa * 1.12, 3.04, ca * 1.12],
        ],
        [0.055, 0.05, 0.046, 0.042],
        [0.068, 0.062, 0.056, 0.05],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.dragonBronze,
    );

    // Outward upturned eave strut (strictly along the same 45 deg diagonal plane ONLY, R = 1.66 -> 1.94m)
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 1.66, 2.64, ca * 1.66],
          [sa * 1.78, 2.86, ca * 1.78],
          [sa * 1.92, 3.06, ca * 1.92],
        ],
        [0.048, 0.044, 0.038],
        [0.058, 0.052, 0.044],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.antiqueBrass,
    );
  }

  // Octagonal Antique-Bronze Ring-Beam tying the 4 diagonal pillars (y = 2.94..3.10m, R = 1.56m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.46, 2.94],
        [1.64, 2.94],
        [1.66, 3.08],
        [1.46, 3.08],
      ],
      8,
      { angleOffset: 0 },
    ),
    TONE.dragonBronze,
  );
  // Inner pagoda tie-beam collar (R = 1.12m) supporting the roof core & wind-vane stem
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.04, 2.98],
        [1.18, 2.98],
        [1.18, 3.12],
        [1.04, 3.12],
      ],
      8,
      { angleOffset: 0 },
    ),
    TONE.antiqueBrass,
  );

  // 3. Sweeping Watertight Two-Tier Upturned Copper & Storm-Slate Pagoda Eaves (y = 2.98..5.05m)
  //    Lower Pagoda Roof Tier (outer eave R = 2.12m, concave upturned lip, closed watertight soffit)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.12, 3.86],
        [1.36, 3.58],
        [1.64, 3.3],
        [1.92, 3.12],
        [2.12, 3.16],
        [2.1, 3.07],
        [1.86, 3.01],
        [1.48, 3.0],
        [1.12, 3.1],
      ],
      8,
      { angleOffset: 0, closeLoop: true },
    ),
    TONE.pagodaCopper,
  );
  // Dark storm-slate mid-roof tile skirt band on lower tier
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.34, 3.62],
        [1.68, 3.3],
        [1.96, 3.13],
        [1.92, 3.08],
        [1.64, 3.24],
        [1.32, 3.54],
      ],
      8,
      { angleOffset: 0, closeLoop: true },
    ),
    TONE.stormSlateDark,
  );
  // 8 Upturned Antique-Bronze Lower Hip Ridges & Flared Dragon-Scroll Corner Finials
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 1.12, 3.88, ca * 1.12],
          [sa * 1.4, 3.56, ca * 1.4],
          [sa * 1.72, 3.26, ca * 1.72],
          [sa * 1.98, 3.12, ca * 1.98],
          [sa * 2.14, 3.22, ca * 2.14],
        ],
        [0.036, 0.038, 0.04, 0.042, 0.026],
        [0.042, 0.044, 0.046, 0.048, 0.036],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.antiqueBrass,
    );
  }

  // Clerestory Lantern Drum (y = 3.82..4.14m, R = 1.04m) with 8 bronze mullions & glowing core
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.98, 3.82],
        [1.08, 3.82],
        [1.08, 3.9],
        [0.98, 3.9],
      ],
      8,
      { angleOffset: 0 },
    ),
    TONE.dragonBronze,
  );
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.98, 4.06],
        [1.08, 4.06],
        [1.08, 4.14],
        [0.98, 4.14],
      ],
      8,
      { angleOffset: 0 },
    ),
    TONE.dragonBronze,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.068, 0.28, 0.068, 0.014),
      TONE.antiqueBrass,
      Math.sin(a) * 1.02,
      3.84,
      Math.cos(a) * 1.02,
      0,
      a,
      0,
    );
  }
  placeLuminousPart(
    sigilGlowParts,
    buildRawTurnedLoft(
      [
        { y: 3.86, rx: 0.88 },
        { y: 4.1, rx: 0.88 },
      ],
      8,
      { angleOffset: 0 },
    ),
    [0.44, 0.84, 0.9],
    [0.16, 0.48, 0.84],
  );

  // Upper Pagoda Roof Tier (y = 4.06..4.76m, outer eave R = 1.38m, concave upturned lip)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.14, 4.76],
        [0.44, 4.56],
        [0.78, 4.32],
        [1.14, 4.12],
        [1.38, 4.18],
        [1.36, 4.09],
        [1.06, 4.04],
        [0.54, 4.08],
        [0.14, 4.14],
      ],
      8,
      { angleOffset: 0, closeLoop: true },
    ),
    TONE.pagodaCopper,
  );
  // 8 Upturned Upper Hip Ridges
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 0.14, 4.78, ca * 0.14],
          [sa * 0.5, 4.54, ca * 0.5],
          [sa * 0.9, 4.26, ca * 0.9],
          [sa * 1.2, 4.14, ca * 1.2],
          [sa * 1.4, 4.22, ca * 1.4],
        ],
        [0.026, 0.028, 0.03, 0.032, 0.02],
        [0.03, 0.032, 0.034, 0.036, 0.028],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.skyGold,
    );
  }

  // Gilded Storm Finial Spire peaking cleanly at y = 5.05m
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.72, rx: 0.18 },
        { y: 4.79, rx: 0.13 },
        { y: 4.86, rx: 0.11 },
        { y: 4.92, rx: 0.055 },
        { y: 5.05, rx: 0.004 },
      ],
      10,
    ),
    TONE.skyGold,
  );

  // Central Suspension Stem from roof core down to Anemometer Swivel (y = 3.92 -> 2.72m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 2.7, rx: 0.058 },
        { y: 2.78, rx: 0.042 },
        { y: 3.12, rx: 0.032 },
        { y: 3.86, rx: 0.038 },
      ],
      10,
    ),
    TONE.dragonBronze,
  );
  // 4 horizontal tie-bars bracing the central stem to the inner tie-beam collar
  for (let i = 0; i < 4; i++) {
    const a = (45 + i * 90) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 0.04, 3.05, ca * 0.04],
          [sa * 1.08, 3.05, ca * 1.08],
        ],
        [0.024, 0.024],
        [0.028, 0.028],
        { capEnds: true, bevelRatio: 0.28, refAxis: [0, 1, 0] },
      ),
      TONE.dragonBronze,
    );
  }

  // 4. Central Suspended Anemometer-Ring Wind Vane (`windVanePivot` centered at (0, 0, 0), mounted at (0, 2.55, 0), R = 0.56m)
  const vaneSolidParts: THREE.BufferGeometry[] = [];
  const vaneGlowParts: THREE.BufferGeometry[] = [];
  // Vertical spindle & hub housing
  placeTonePart(
    vaneSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.008 },
        { y: -0.14, rx: 0.055 },
        { y: 0.0, rx: 0.082 },
        { y: 0.14, rx: 0.055 },
        { y: 0.18, rx: 0.032 },
      ],
      10,
    ),
    TONE.antiqueBrass,
  );
  // Outer horizontal brass anemometer ring (R = 0.52m)
  placeTonePart(
    vaneSolidParts,
    buildRawFacetedRing(0.52, 0.022, 6, 20),
    TONE.antiqueBrass,
    0,
    0,
    0,
  );
  // Inner tilted gyroscope wind-ring (R = 0.30m)
  placeTonePart(
    vaneSolidParts,
    buildRawFacetedRing(0.3, 0.018, 6, 16),
    TONE.skyGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 4 radial brass spokes + 4 sculpted anemometer wind-catcher cups at R = 0.54m
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      vaneSolidParts,
      buildRawSweptRib(
        [
          [sa * 0.07, 0, ca * 0.07],
          [sa * 0.52, 0, ca * 0.52],
        ],
        [0.014, 0.012],
        [0.016, 0.014],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.dragonBronze,
    );
    // Hemispherical anemometer wind-catcher cup oriented tangentially
    placeTonePart(
      vaneSolidParts,
      buildRawTurnedLoft(
        [
          { y: -0.055, rx: 0.01 },
          { y: -0.02, rx: 0.052 },
          { y: 0.025, rx: 0.068 },
          { y: 0.05, rx: 0.064 },
        ],
        10,
        { capTop: true, capBottom: true },
      ),
      TONE.skyGold,
      sa * 0.54,
      0,
      ca * 0.54,
      Math.PI * 0.5,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'ZYX',
    );
  }
  // Sleek directional gilded gale arrow vane (fits cleanly inside R = 0.56m)
  placeTonePart(
    vaneSolidParts,
    buildRawTaperedSpire(0.042, 0.018, 0.54, 6),
    TONE.skyGold,
    0,
    0.05,
    0.02,
    Math.PI * 0.5,
    0,
    0,
  );
  // Central glowing storm crystal core inside the anemometer hub
  placeLuminousPart(
    vaneGlowParts,
    buildRawFacetedGem(0.088, 0.13, 0.13, 8),
    [0.52, 0.88, 0.9],
    [0.2, 0.54, 0.86],
  );

  // 5. Single Sculpted Offset Tubular Brass Chime Unit (shared across all 8 offset chime pivots!)
  //    Pivot at (0, 0, 0) corresponds to world y = 2.94m under the outer eave soffit (y = 3.04m).
  const chimeParts: THREE.BufferGeometry[] = [];
  // Suspension hook rod & mounting bezel reaching cleanly up to soffit (+0.10m)
  placeTonePart(
    chimeParts,
    buildRawTurnedLoft(
      [
        { y: -0.04, rx: 0.012 },
        { y: 0.02, rx: 0.028 },
        { y: 0.1, rx: 0.016 },
      ],
      8,
    ),
    TONE.dragonBronze,
  );
  // Circular antique-brass chime suspension crown ring (local y = -0.06m)
  placeTonePart(
    chimeParts,
    buildRawFacetedRing(0.056, 0.011, 6, 12),
    TONE.antiqueBrass,
    0,
    -0.06,
    0,
  );
  // 3 graduated resonant tubular bronze/brass chime pipes hanging cleanly from y = -0.07 to -0.50m
  const pipeSpecs: readonly [number, number, number][] = [
    [0, 0.048, 0.36],
    [120 * DEG, 0.048, 0.44],
    [240 * DEG, 0.048, 0.4],
  ];
  for (let p = 0; p < pipeSpecs.length; p++) {
    const [pa, pr, plen] = pipeSpecs[p];
    const cx = Math.sin(pa) * pr;
    const cz = Math.cos(pa) * pr;
    placeTonePart(
      chimeParts,
      buildRawTurnedLoft(
        [
          { y: -0.07 - plen, rx: 0.014 },
          { y: -0.07 - plen * 0.5, rx: 0.015 },
          { y: -0.07, rx: 0.014 },
        ],
        8,
      ),
      p === 1 ? TONE.skyGold : TONE.antiqueBrass,
      cx,
      0,
      cz,
    );
  }
  // Central striker cord, faceted striker orb & bottom sculpted leaf wind-catcher sail (y = -0.62m)
  placeTonePart(
    chimeParts,
    buildRawTurnedLoft(
      [
        { y: -0.54, rx: 0.006 },
        { y: -0.06, rx: 0.006 },
      ],
      6,
    ),
    TONE.dragonBronze,
  );
  placeTonePart(
    chimeParts,
    buildRawFacetedGem(0.028, 0.032, 0.032, 6),
    TONE.skyGold,
    0,
    -0.28,
    0,
  );
  placeTonePart(
    chimeParts,
    buildRawFacetedGem(0.044, 0.068, 0.088, 6),
    TONE.pagodaCopper,
    0,
    -0.55,
    0,
    0,
    0,
    0,
    1.0,
    1.0,
    0.28,
  );

  // 6. Swirling Cobalt-Gold Gale Ribbons (`GALE_LIFT_FRAG`, NormalBlending, depthWrite: false, <= 1.76 HDR)
  //    Routed cleanly inside the interior bay (R = 1.18 -> 0.93m, y = 0.80..2.92m):
  //    >= 0.25m clear of all 4 pillars & corbels AND >= 0.34m clear of central anemometer vane (R <= 0.61m)!
  const ribbonParts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 3; r++) {
    const startA = (r / 3) * TAU;
    const pts: [number, number, number][] = [];
    const segs = 28;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const ang = startA + t * TAU * 0.92;
      const rad = lerp(1.18, 0.93, t) + Math.sin(t * Math.PI * 2) * 0.025;
      const y = lerp(0.8, 2.92, t);
      pts.push([Math.sin(ang) * rad, y, Math.cos(ang) * rad]);
    }
    ribbonParts.push(buildUvFlowRibbon(pts, 0.13, true, true));
  }

  return {
    pavilionSolid: mergeSculptedGeos(solidParts, true, true),
    windSigilGlow: mergeSculptedGeos(sigilGlowParts, true, false),
    windVaneSolid: mergeSculptedGeos(vaneSolidParts, true, false),
    windVaneGlow: mergeSculptedGeos(vaneGlowParts, true, false),
    singleChimeSolid: mergeSculptedGeos(chimeParts, true, false),
    galeRibbons: mergeUvEffectGeos(ribbonParts),
  };
}

function instantiateTempestWindRig(
  geos: TempestWindGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): TempestWindRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_wind_pavilion_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.pavilionSolid, solidMat);
  solidMesh.name = `${prefix}_tempest_pavilion_solid_mesh`;
  root.add(solidMesh);

  const windSigilMat = createLuminousMat(
    `${prefix}_tempest_wind_sigil_mat`,
    0.38,
    1.12,
    1.54,
    TEMPEST_RUNE_MAX_HDR,
    matsOut,
  );
  const windSigilMesh = new THREE.Mesh(geos.windSigilGlow, windSigilMat);
  windSigilMesh.name = `${prefix}_tempest_wind_sigil_mesh`;
  root.add(windSigilMesh);

  // Central Suspended Anemometer-Ring Wind Vane at (0, 2.55, 0)
  const windVaneGlowMat = createLuminousMat(
    `${prefix}_tempest_wind_vane_glow_mat`,
    0.58,
    1.34,
    1.72,
    TEMPEST_VANE_MAX_HDR,
    matsOut,
  );
  const windVanePivot = new THREE.Group();
  windVanePivot.name = `${prefix}_tempest_wind_vane_pivot`;
  windVanePivot.rotation.order = 'ZYX';
  windVanePivot.position.set(0, 2.55, 0);
  const vaneSolidMesh = new THREE.Mesh(geos.windVaneSolid, solidMat);
  vaneSolidMesh.name = `${prefix}_tempest_wind_vane_solid_mesh`;
  const vaneGlowMesh = new THREE.Mesh(geos.windVaneGlow, windVaneGlowMat);
  vaneGlowMesh.name = `${prefix}_tempest_wind_vane_glow_mesh`;
  windVanePivot.add(vaneSolidMesh, vaneGlowMesh);
  root.add(windVanePivot);

  // 8 Offset Tubular Brass Chimes under outer eaves (`chimesPivot` at y = 2.94m, R = 1.88m, explicit 'ZYX')
  const chimesPivot = new THREE.Group();
  chimesPivot.name = `${prefix}_tempest_chimes_pivot`;
  chimesPivot.rotation.order = 'ZYX';
  chimesPivot.position.set(0, 2.94, 0);
  const chimePivots: THREE.Group[] = [];
  for (let i = 0; i < TEMPEST_CHIME_ANGLES_DEG.length; i++) {
    const a = TEMPEST_CHIME_ANGLES_DEG[i] * DEG;
    const cp = new THREE.Group();
    cp.name = `${prefix}_tempest_chime_pivot_${i}`;
    cp.rotation.order = 'ZYX';
    cp.position.set(Math.sin(a) * TEMPEST_CHIME_RADIUS, 0, Math.cos(a) * TEMPEST_CHIME_RADIUS);
    const cm = new THREE.Mesh(geos.singleChimeSolid, solidMat);
    cm.name = `${prefix}_tempest_chime_mesh_${i}`;
    cp.add(cm);
    chimesPivot.add(cp);
    chimePivots.push(cp);
  }
  root.add(chimesPivot);

  // Swirling Cobalt-Gold Gale Ribbons (`GALE_LIFT_FRAG`, NormalBlending, depthWrite: false, <= 1.76 HDR)
  const galeRibbonMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_PAVILION_UV_NORMAL_VERT,
    fragmentShader: GALE_LIFT_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uWarmed: { value: 0 },
      uCobaltGale: { value: makeClampedColor(0.32, 1.18, 1.74, TEMPEST_GALE_MAX_HDR) },
      uSkyGold: { value: makeClampedColor(1.74, 1.38, 0.52, TEMPEST_GALE_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  galeRibbonMat.name = `${prefix}_tempest_gale_ribbon_mat`;
  matsOut.push(galeRibbonMat);

  const galeRibbonPivot = new THREE.Group();
  galeRibbonPivot.name = `${prefix}_tempest_gale_ribbon_pivot`;
  galeRibbonPivot.rotation.order = 'ZYX';
  const galeRibbonMesh = new THREE.Mesh(geos.galeRibbons, galeRibbonMat);
  galeRibbonMesh.name = `${prefix}_tempest_gale_ribbon_mesh`;
  galeRibbonMesh.renderOrder = 3;
  galeRibbonPivot.add(galeRibbonMesh);
  root.add(galeRibbonPivot);

  return {
    root,
    windVanePivot,
    chimesPivot,
    chimePivots,
    galeRibbonPivot,
    windSigilMat,
    windVaneGlowMat,
    galeRibbonMat,
    galeRibbonMesh,
  };
}

function animateTempestWindRig(
  rig: TempestWindRig,
  time: number,
  warmFactor: number,
  phase: number,
): void {
  const k = clamp(warmFactor, 0, 1);

  // Smooth spinning central anemometer-ring wind vane ('ZYX' Euler order)
  const spinSpeed = lerp(0.45, 2.35, k);
  rig.windVanePivot.rotation.set(
    Math.sin(time * 0.9 + phase) * lerp(0.02, 0.06, k),
    (time * spinSpeed + phase) % TAU,
    Math.cos(time * 0.75 + phase) * lerp(0.02, 0.05, k),
  );

  // 8 Offset Brass Chimes swaying cleanly with phase-staggered breeze ripples ('ZYX' Euler order)
  const swayAmp = lerp(0.045, 0.145, k);
  const swayFreq = lerp(1.3, 2.55, k);
  for (let i = 0; i < rig.chimePivots.length; i++) {
    const cp = rig.chimePivots[i];
    const pOff = phase + i * 0.78;
    const sx = Math.sin(time * swayFreq + pOff) * swayAmp;
    const sz = Math.cos(time * (swayFreq * 0.84) + pOff * 1.3) * (swayAmp * 0.85);
    const sy = Math.sin(time * 0.7 + pOff) * lerp(0.08, 0.24, k);
    cp.rotation.set(sx, sy, sz);
  }

  // Swirling gale ribbon helix
  rig.galeRibbonPivot.rotation.set(0, (time * lerp(0.18, 0.82, k) + phase) % TAU, 0);

  // Cobalt-gold wind-rose & anemometer crystal pulse (<= 1.76 HDR)
  const pulse = 0.88 + 0.12 * Math.sin(time * (1.8 + 1.5 * k) + phase);
  setClampedRGB(
    rig.windSigilMat.color,
    lerp(0.2, 0.56, k) * pulse,
    lerp(0.58, 1.34, k) * pulse,
    lerp(0.92, 1.74, k) * pulse,
    TEMPEST_RUNE_MAX_HDR,
  );
  setClampedRGB(
    rig.windVaneGlowMat.color,
    lerp(0.32, 0.74, k) * pulse,
    lerp(0.76, 1.48, k) * pulse,
    lerp(1.06, 1.76, k) * pulse,
    TEMPEST_VANE_MAX_HDR,
  );

  rig.galeRibbonMat.uniforms.uTime.value = time;
  rig.galeRibbonMat.uniforms.uWarmed.value = k;
}

// ============================================================================
// 11. Pavilion 4: Nightlord Veil Rotunda (`nightlord_veil_rotunda`)
// ============================================================================

interface NightlordRotundaGeos {
  rotundaSolid: THREE.BufferGeometry;
  fissuresGlow: THREE.BufferGeometry;
  censerSolid: THREE.BufferGeometry;
  censerEmberGlow: THREE.BufferGeometry;
  duskRingOuterSolid: THREE.BufferGeometry;
  duskRingInnerSolid: THREE.BufferGeometry;
  duskRingInnerGlow: THREE.BufferGeometry;
  calmVeil: THREE.BufferGeometry;
}

interface NightlordRotundaRig {
  root: THREE.Group;
  censerPivot: THREE.Group;
  duskRingOuterPivot: THREE.Group;
  duskRingInnerPivot: THREE.Group;
  fissuresMat: THREE.MeshBasicMaterial;
  censerEmberMat: THREE.MeshBasicMaterial;
  duskRingGlowMat: THREE.MeshBasicMaterial;
  calmVeilMat: THREE.ShaderMaterial;
  calmVeilMesh: THREE.Mesh;
}

function buildNightlordRotundaGeos(): NightlordRotundaGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const fissureParts: THREE.BufferGeometry[] = [];

  // 1. 3-Tier Circular Volcanic Basalt & Obsidian Step Plinth (y = 0.00..0.48m, R = 1.96m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.96 },
        { y: 0.14, rx: 1.94 },
        { y: 0.16, rx: 1.82 },
        { y: 0.3, rx: 1.8 },
        { y: 0.32, rx: 1.68 },
        { y: 0.46, rx: 1.66 },
        { y: 0.48, rx: 1.62 },
      ],
      24,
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

  // Burnished eclipse-gold step rings on all 3 basalt tiers
  for (const [rad, y] of [
    [1.92, 0.15],
    [1.78, 0.31],
    [1.64, 0.47],
  ] as const) {
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [rad - 0.022, y - 0.015],
          [rad + 0.02, y - 0.013],
          [rad + 0.028, y],
          [rad + 0.016, y + 0.015],
          [rad - 0.022, y + 0.015],
        ],
        24,
      ),
      TONE.eclipseGold,
    );
  }

  // Central basalt eclipse-circle floor inlay & subtle violet sanctuary fissures (y = 0.482..0.496m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.98, 0.48],
        [1.06, 0.48],
        [1.05, 0.495],
        [0.99, 0.495],
      ],
      24,
    ),
    TONE.darkGold,
  );
  placeLuminousPart(
    fissureParts,
    buildRawHollowRevolve(
      [
        [0.58, 0.48],
        [0.64, 0.48],
        [0.63, 0.496],
        [0.59, 0.496],
      ],
      24,
    ),
    [0.68, 0.38, 0.9],
    [0.34, 0.12, 0.68],
  );
  for (let i = 0; i < 6; i++) {
    const a = (30 + i * 60) * DEG;
    placeLuminousPart(
      fissureParts,
      buildRawChamferedBlock(0.03, 0.016, 0.86, 0.006),
      [0.66, 0.36, 0.9],
      [0.3, 0.1, 0.64],
      Math.sin(a) * 1.04,
      0.48,
      Math.cos(a) * 1.04,
      0,
      a,
      0,
    );
  }

  // 2. 6 Slender Gothic Obsidian Arches (R = 1.56m at 30 deg + i*60 deg, y = 0.46..3.35m)
  const pierR = 1.56;
  for (let i = 0; i < 6; i++) {
    const a = (30 + i * 60) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const px = sa * pierR;
    const pz = ca * pierR;

    // Molded basalt & dark-gold plinth base (y = 0.46..0.76m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.46, rx: 0.21 },
          { y: 0.58, rx: 0.18 },
          { y: 0.72, rx: 0.135 },
        ],
        8,
        { angleOffset: a },
      ),
      TONE.basaltMid,
      px,
      0,
      pz,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.145, 0.018, 6, 12),
      TONE.eclipseGold,
      px,
      0.72,
      pz,
    );

    // Slender tapered faceted volcanic-obsidian Gothic pier (y = 0.70..3.34m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.7, rx: 0.118, fluteAmp: 0.06 },
          { y: 1.55, rx: 0.104, fluteAmp: 0.07 },
          { y: 2.55, rx: 0.094, fluteAmp: 0.06 },
          { y: 3.34, rx: 0.112, fluteAmp: 0.04 },
        ],
        12,
        { fluteLobes: 6, angleOffset: a },
      ),
      TONE.obsidianPitch,
      px,
      0,
      pz,
    );

    // Eclipse-gold filigree pier collars
    for (const cy of [1.62, 2.58, 3.24]) {
      placeTonePart(
        solidParts,
        buildRawFacetedRing(0.112, 0.018, 6, 12),
        TONE.eclipseGold,
        px,
        cy,
        pz,
      );
    }

    // Pointed Gothic Ogive Arch Rib linking pier i to pier i+1 (+60 deg sweep across front +Z bay when i=5)
    const aNext = (30 + (i + 1) * 60) * DEG;
    const archPts: [number, number, number][] = [];
    const archHws: number[] = [];
    const archHts: number[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const ang = lerp(a, aNext, t);
      const peak = 1 - Math.abs(t * 2 - 1);
      const y = 2.56 + Math.pow(peak, 0.72) * 0.72;
      archPts.push([Math.sin(ang) * pierR, y, Math.cos(ang) * pierR]);
      archHws.push(0.042);
      archHts.push(0.056);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(archPts, archHws, archHts, { capEnds: true, bevelRatio: 0.34, refAxis: [0, 1, 0] }),
      TONE.obsidianFacet,
    );

    // Outer slender gothic pinnacle spire rising cleanly on the outer canopy rim above each pier (y = 3.44..3.94m)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.064, 0.064, 0.5, 6),
      TONE.obsidianPitch,
      sa * 1.61,
      3.44,
      ca * 1.61,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.036, 0.052, 0.036, 6),
      TONE.eclipseGold,
      sa * 1.61,
      3.96,
      ca * 1.61,
    );
  }

  // 3. Open Crescent-Eclipsed Ring Canopy (y = 3.24..4.90m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.44, 3.26],
        [1.64, 3.26],
        [1.68, 3.38],
        [1.62, 3.5],
        [1.46, 3.5],
        [1.42, 3.38],
      ],
      24,
    ),
    TONE.obsidianPitch,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(1.66, 0.022, 6, 24),
    TONE.eclipseGold,
    0,
    3.38,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(1.44, 0.02, 6, 24),
    TONE.darkGold,
    0,
    3.44,
    0,
  );

  // 3 slender obsidian & gold sky-bridge cross-ribs meeting at the open apex boss (y = 3.44..3.66m)
  // Leaves the upper ring canopy dramatically open while anchoring the suspended censer chain cleanly!
  for (let i = 0; i < 3; i++) {
    const a = (30 + i * 120) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sa * 1.48, 3.42, ca * 1.48],
          [sa * 0.92, 3.56, ca * 0.92],
          [sa * 0.24, 3.52, ca * 0.24],
          [0, 3.46, 0],
        ],
        [0.038, 0.032, 0.028, 0.028],
        [0.048, 0.04, 0.034, 0.032],
        { capEnds: true, bevelRatio: 0.32, refAxis: [0, 1, 0] },
      ),
      TONE.obsidianFacet,
    );
  }
  // Ornate dark-gold apex suspension boss at (0, 3.44, 0)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 3.36, rx: 0.075 },
        { y: 3.44, rx: 0.14 },
        { y: 3.54, rx: 0.11 },
        { y: 3.6, rx: 0.045 },
      ],
      12,
    ),
    TONE.eclipseGold,
  );

  // Dramatic Sweeping Gilded Crescent Horn Arch seated solidly ON TOP of the open canopy ring
  // (R = 1.52m, z = 0, anchored into twin obsidian/gold saddle plinths on the ring top at y = 3.44..3.50m,
  //  curving gracefully upward/inward with >= 0.23m clearance from rotating dusk rings and crowned by an
  //  upturned eclipse-gold lunar crescent horn crest at y = 5.04..5.24m!)
  for (const side of [-1, 1] as const) {
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 3.42, rx: 0.118 },
          { y: 3.5, rx: 0.106 },
          { y: 3.58, rx: 0.088 },
        ],
        8,
      ),
      TONE.obsidianPitch,
      side * 1.51,
      0,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.098, 0.018, 6, 12),
      TONE.eclipseGold,
      side * 1.51,
      3.52,
      0,
    );
  }
  placeTonePart(
    solidParts,
    buildRawCrescentArc(1.51, 0, Math.PI, 24, 0.078, 0.056, {
      radiusY: 1.58,
      cosPow: 0.78,
      sinPow: 0.85,
      minFootRatio: 0.68,
      rInset: 0,
    }),
    TONE.obsidianPitch,
    0,
    3.44,
    0,
    0,
    0,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawCrescentArc(1.545, 0, Math.PI, 24, 0.038, 0.044, {
      radiusY: 1.615,
      cosPow: 0.78,
      sinPow: 0.85,
      minFootRatio: 0.58,
      rInset: 0,
    }),
    TONE.eclipseGold,
    0,
    3.45,
    0,
    0,
    0,
    0,
  );
  // Crowned upturned eclipse-gold lunar crescent horn crest seated into the gothic arch apex (y = 5.02..5.24m)
  placeTonePart(
    solidParts,
    buildRawFacetedGem(0.052, 0.064, 0.052, 8),
    TONE.eclipseGold,
    0,
    5.05,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawCrescentArc(0.22, Math.PI * 1.06, Math.PI * 1.94, 16, 0.044, 0.032),
    TONE.eclipseGold,
    0,
    5.26,
    0,
    0,
    0,
    0,
  );

  // 4. Suspended Dark-Gold & Obsidian Perforated Sanctuary Censer (`censerPivot` at (0, 3.38, 0))
  //    Chain descends from local y = 0.00 (world 3.38m) to censer bowl center at local y = -1.43 (world 1.95m)
  const censerSolidParts: THREE.BufferGeometry[] = [];
  const censerEmberParts: THREE.BufferGeometry[] = [];

  // Top suspension ring & swivel link at local y = 0.00
  placeTonePart(
    censerSolidParts,
    buildRawFacetedRing(0.052, 0.014, 6, 12),
    TONE.eclipseGold,
    0,
    -0.02,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Central master chain + 3 splayed dark-gold censer suspension chains (local y = -0.04..-1.16)
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const chainPts: [number, number, number][] = [];
    const chainHws: number[] = [];
    const chainHts: number[] = [];
    const links = 8;
    for (let k = 0; k <= links; k++) {
      const t = k / links;
      const rad = lerp(0.032, 0.21, Math.pow(t, 1.55));
      const y = lerp(-0.04, -1.16, t);
      chainPts.push([sa * rad, y, ca * rad]);
      chainHws.push(0.013);
      chainHts.push(0.013);
    }
    placeTonePart(
      censerSolidParts,
      buildRawSweptRib(chainPts, chainHws, chainHts, { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] }),
      TONE.darkGold,
    );
    // Decorative chain beads along each strand
    for (const bt of [0.35, 0.7]) {
      const brad = lerp(0.032, 0.21, Math.pow(bt, 1.55));
      const by = lerp(-0.04, -1.16, bt);
      placeTonePart(
        censerSolidParts,
        buildRawFacetedGem(0.022, 0.026, 0.026, 6),
        TONE.eclipseGold,
        sa * brad,
        by,
        ca * brad,
      );
    }
  }

  // Ornate pierced Gothic turret lid (local y = -1.08..-1.28, world y = 2.30..2.10m)
  placeTonePart(
    censerSolidParts,
    buildRawTurnedLoft(
      [
        { y: -1.28, rx: 0.24 },
        { y: -1.2, rx: 0.19 },
        { y: -1.12, rx: 0.1 },
        { y: -1.04, rx: 0.024 },
      ],
      12,
    ),
    TONE.darkGold,
  );
  // Heavy ribbed lower censer goblet vessel (local y = -1.46..-1.68, bowl center at -1.43 = world 1.95m)
  placeTonePart(
    censerSolidParts,
    buildRawTurnedLoft(
      [
        { y: -1.78, rx: 0.008 },
        { y: -1.68, rx: 0.075 },
        { y: -1.6, rx: 0.19, fluteAmp: 0.06 },
        { y: -1.48, rx: 0.26, fluteAmp: 0.06 },
        { y: -1.42, rx: 0.24 },
      ],
      12,
      { fluteLobes: 6 },
    ),
    TONE.obsidianPitch,
  );
  // Equatorial gilded censer rim collar (local y = -1.44)
  placeTonePart(
    censerSolidParts,
    buildRawFacetedRing(0.255, 0.02, 6, 18),
    TONE.eclipseGold,
    0,
    -1.44,
    0,
  );
  // 6 carved obsidian & dark-gold lattice mullions framing the glowing perforated ember chamber
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      censerSolidParts,
      buildRawSweptRib(
        [
          [sa * 0.23, -1.44, ca * 0.23],
          [sa * 0.245, -1.36, ca * 0.245],
          [sa * 0.22, -1.26, ca * 0.22],
        ],
        [0.018, 0.018, 0.016],
        [0.02, 0.02, 0.018],
        { capEnds: true, bevelRatio: 0.3, refAxis: [0, 1, 0] },
      ),
      TONE.eclipseGold,
    );
  }
  // Softly glowing pale-violet ember coals inside the perforated censer chamber (local y = -1.45..-1.28)
  placeLuminousPart(
    censerEmberParts,
    buildRawFacetedGem(0.165, 0.14, 0.1, 10),
    [0.78, 0.48, 0.9],
    [0.44, 0.16, 0.78],
    0,
    -1.37,
    0,
  );

  // 5. Counter-Orbiting Violet-Gold Dusk Rings (`duskRingOuterPivot`, `duskRingInnerPivot` at (0, 3.85, 0))
  //    Outer R = 1.08m (minorR = 0.036 -> inner edge 1.044m); Inner R = 0.78m (minorR = 0.030 -> outer edge 0.81m)
  //    Radial clearance = 1.044 - 0.81 = 0.234m >= 18cm!
  const outerRingParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    outerRingParts,
    buildRawFacetedRing(1.08, 0.036, 6, 28),
    TONE.obsidianFacet,
    0,
    0,
    0,
  );
  placeTonePart(
    outerRingParts,
    buildRawFacetedRing(1.08, 0.016, 6, 28),
    TONE.eclipseGold,
    0,
    0.032,
    0,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    placeTonePart(
      outerRingParts,
      buildRawFacetedGem(0.048, 0.068, 0.068, 6),
      TONE.eclipseGold,
      Math.cos(a) * 1.08,
      0,
      Math.sin(a) * 1.08,
    );
  }

  const innerRingSolidParts: THREE.BufferGeometry[] = [];
  const innerRingGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    innerRingSolidParts,
    buildRawFacetedRing(0.78, 0.03, 6, 24),
    TONE.amethystMetal,
    0,
    0,
    0,
  );
  placeTonePart(
    innerRingSolidParts,
    buildRawFacetedRing(0.78, 0.014, 6, 24),
    TONE.eclipseGold,
    0,
    -0.026,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeLuminousPart(
      innerRingGlowParts,
      buildRawFacetedGem(0.046, 0.072, 0.072, 6),
      [0.78, 0.48, 0.9],
      [0.42, 0.16, 0.78],
      Math.cos(a) * 0.78,
      0,
      Math.sin(a) * 0.78,
    );
  }

  // 6. Soft Atmospheric Wispy Velvet-Violet Calm Veil (`SHADE_CALM_VEIL_FRAG`, NormalBlending, depthWrite: false, <= 1.76 HDR)
  //    Pulled cleanly inward (R = 1.04 -> 0.90m, y = 0.72..2.72m) for >= 0.34m clearance from all obsidian piers & arches!
  const calmVeil = buildUvRevolveShell(
    [
      { y: 0.72, r: 1.04 },
      { y: 1.38, r: 1.0, twist: 0.2 },
      { y: 2.06, r: 0.95, twist: 0.42 },
      { y: 2.72, r: 0.9, twist: 0.64 },
    ],
    22,
  );

  return {
    rotundaSolid: mergeSculptedGeos(solidParts, true, true),
    fissuresGlow: mergeSculptedGeos(fissureParts, true, false),
    censerSolid: mergeSculptedGeos(censerSolidParts, true, false),
    censerEmberGlow: mergeSculptedGeos(censerEmberParts, true, false),
    duskRingOuterSolid: mergeSculptedGeos(outerRingParts, true, false),
    duskRingInnerSolid: mergeSculptedGeos(innerRingSolidParts, true, false),
    duskRingInnerGlow: mergeSculptedGeos(innerRingGlowParts, true, false),
    calmVeil,
  };
}

function instantiateNightlordRotundaRig(
  geos: NightlordRotundaGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): NightlordRotundaRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_veil_rotunda_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.rotundaSolid, solidMat);
  solidMesh.name = `${prefix}_nightlord_rotunda_solid_mesh`;
  root.add(solidMesh);

  const fissuresMat = createLuminousMat(
    `${prefix}_nightlord_fissures_mat`,
    0.72,
    0.34,
    1.28,
    NIGHTLORD_FISSURE_MAX_HDR,
    matsOut,
  );
  const fissuresMesh = new THREE.Mesh(geos.fissuresGlow, fissuresMat);
  fissuresMesh.name = `${prefix}_nightlord_fissures_mesh`;
  root.add(fissuresMesh);

  // Suspended Dark-Gold Censer at (0, 3.38, 0), explicit 'ZYX' Euler order
  const censerEmberMat = createLuminousMat(
    `${prefix}_nightlord_censer_ember_mat`,
    0.92,
    0.5,
    1.48,
    NIGHTLORD_CENSER_MAX_HDR,
    matsOut,
  );
  const censerPivot = new THREE.Group();
  censerPivot.name = `${prefix}_nightlord_censer_pivot`;
  censerPivot.rotation.order = 'ZYX';
  censerPivot.position.set(0, 3.38, 0);
  const censerSolidMesh = new THREE.Mesh(geos.censerSolid, solidMat);
  censerSolidMesh.name = `${prefix}_nightlord_censer_solid_mesh`;
  const censerEmberMesh = new THREE.Mesh(geos.censerEmberGlow, censerEmberMat);
  censerEmberMesh.name = `${prefix}_nightlord_censer_ember_mesh`;
  censerPivot.add(censerSolidMesh, censerEmberMesh);
  root.add(censerPivot);

  // Orbiting Violet-Gold Dusk Rings centered at (0, 3.85, 0), R = 1.08m / 0.78m (>= 18cm clearance)
  const duskRingOuterPivot = new THREE.Group();
  duskRingOuterPivot.name = `${prefix}_nightlord_dusk_ring_outer_pivot`;
  duskRingOuterPivot.rotation.order = 'ZYX';
  duskRingOuterPivot.position.set(0, 3.85, 0);
  const duskRingOuterMesh = new THREE.Mesh(geos.duskRingOuterSolid, solidMat);
  duskRingOuterMesh.name = `${prefix}_nightlord_dusk_ring_outer_mesh`;
  duskRingOuterPivot.add(duskRingOuterMesh);
  root.add(duskRingOuterPivot);

  const duskRingGlowMat = createLuminousMat(
    `${prefix}_nightlord_dusk_ring_glow_mat`,
    0.88,
    0.46,
    1.44,
    NIGHTLORD_RING_MAX_HDR,
    matsOut,
  );
  const duskRingInnerPivot = new THREE.Group();
  duskRingInnerPivot.name = `${prefix}_nightlord_dusk_ring_inner_pivot`;
  duskRingInnerPivot.rotation.order = 'ZYX';
  duskRingInnerPivot.position.set(0, 3.85, 0);
  const duskRingInnerSolidMesh = new THREE.Mesh(geos.duskRingInnerSolid, solidMat);
  duskRingInnerSolidMesh.name = `${prefix}_nightlord_dusk_ring_inner_solid_mesh`;
  const duskRingInnerGlowMesh = new THREE.Mesh(geos.duskRingInnerGlow, duskRingGlowMat);
  duskRingInnerGlowMesh.name = `${prefix}_nightlord_dusk_ring_inner_glow_mesh`;
  duskRingInnerPivot.add(duskRingInnerSolidMesh, duskRingInnerGlowMesh);
  root.add(duskRingInnerPivot);

  // Subtle Velvet-Violet Calm Veil (`SHADE_CALM_VEIL_FRAG`, NormalBlending, depthWrite: false, <= 1.76 HDR)
  const calmVeilMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_PAVILION_UV_NORMAL_VERT,
    fragmentShader: SHADE_CALM_VEIL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uWarmed: { value: 0 },
      uVelvetCore: { value: makeClampedColor(0.24, 0.08, 0.44, NIGHTLORD_VEIL_MAX_HDR) },
      uPaleViolet: { value: makeClampedColor(1.22, 0.7, 1.74, NIGHTLORD_VEIL_MAX_HDR) },
      uDuskGold: { value: makeClampedColor(1.66, 1.24, 0.46, NIGHTLORD_VEIL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  calmVeilMat.name = `${prefix}_nightlord_calm_veil_mat`;
  matsOut.push(calmVeilMat);

  const calmVeilMesh = new THREE.Mesh(geos.calmVeil, calmVeilMat);
  calmVeilMesh.name = `${prefix}_nightlord_calm_veil_mesh`;
  calmVeilMesh.renderOrder = 2;
  root.add(calmVeilMesh);

  return {
    root,
    censerPivot,
    duskRingOuterPivot,
    duskRingInnerPivot,
    fissuresMat,
    censerEmberMat,
    duskRingGlowMat,
    calmVeilMat,
    calmVeilMesh,
  };
}

function animateNightlordRotundaRig(
  rig: NightlordRotundaRig,
  time: number,
  warmFactor: number,
  phase: number,
): void {
  const k = clamp(warmFactor, 0, 1);

  // Suspended Dark-Gold Censer pendulum sway (+-0.14 rad max, explicit 'ZYX' Euler order)
  const swayAmp = lerp(0.055, 0.14, k);
  const swayFreq = lerp(0.95, 1.38, k);
  rig.censerPivot.rotation.set(
    Math.cos(time * (swayFreq * 0.78) + phase) * (swayAmp * 0.65),
    (time * lerp(0.12, 0.36, k) + phase) % TAU,
    Math.sin(time * swayFreq + phase) * swayAmp,
  );

  // Counter-orbiting Violet-Gold Dusk Rings centered at (0, 3.85, 0) (>= 18cm radial clearance!)
  const outerSpeed = lerp(0.16, 0.56, k);
  const innerSpeed = lerp(-0.24, -0.84, k);
  rig.duskRingOuterPivot.rotation.set(
    0.22 + Math.sin(time * 0.45 + phase) * 0.07,
    (time * outerSpeed + phase) % TAU,
    Math.cos(time * 0.38 + phase) * 0.08,
  );
  rig.duskRingInnerPivot.rotation.set(
    -0.28 + Math.cos(time * 0.52 + phase) * 0.09,
    (time * innerSpeed + phase) % TAU,
    Math.sin(time * 0.44 + phase) * 0.1,
  );

  // Violet sanctuary fissures, censer ember coals & dusk ring pips (<= 1.78 HDR)
  const pulse = 0.88 + 0.12 * Math.sin(time * (1.5 + 1.4 * k) + phase);
  setClampedRGB(
    rig.fissuresMat.color,
    lerp(0.44, 1.22, k) * pulse,
    lerp(0.18, 0.66, k) * pulse,
    lerp(0.74, 1.74, k) * pulse,
    NIGHTLORD_FISSURE_MAX_HDR,
  );
  setClampedRGB(
    rig.censerEmberMat.color,
    lerp(0.58, 1.42, k) * pulse,
    lerp(0.32, 0.86, k) * pulse,
    lerp(0.92, 1.78, k) * pulse,
    NIGHTLORD_CENSER_MAX_HDR,
  );
  setClampedRGB(
    rig.duskRingGlowMat.color,
    lerp(0.5, 1.32, k) * pulse,
    lerp(0.26, 0.78, k) * pulse,
    lerp(0.84, 1.76, k) * pulse,
    NIGHTLORD_RING_MAX_HDR,
  );

  rig.calmVeilMat.uniforms.uTime.value = time;
  rig.calmVeilMat.uniforms.uWarmed.value = k;
}

// ============================================================================
// 12. Shared Geometry Cache Builder & Standalone Factory (`createSanctuaryPavilionModel`)
// ============================================================================

interface AllSanctuaryPavilionGeos {
  dawn: DawnColonnadeGeos;
  glacial: GlacialArborGeos;
  tempest: TempestWindGeos;
  nightlord: NightlordRotundaGeos;
  all: THREE.BufferGeometry[];
}

function buildAllSanctuaryPavilionGeos(): AllSanctuaryPavilionGeos {
  const dawn = buildDawnColonnadeGeos();
  const glacial = buildGlacialArborGeos();
  const tempest = buildTempestWindGeos();
  const nightlord = buildNightlordRotundaGeos();

  const all: THREE.BufferGeometry[] = [
    dawn.gazeboSolid,
    dawn.hearthGlow,
    dawn.sunburstCrest,
    dawn.motesGlow,
    dawn.hearthFlames,
    dawn.restVeil,
    glacial.arborSolid,
    glacial.glacierVeinsGlow,
    glacial.prismSolid,
    glacial.prismGlow,
    glacial.clarityMotesGlow,
    glacial.iceOculus,
    glacial.clarityVeil,
    tempest.pavilionSolid,
    tempest.windSigilGlow,
    tempest.windVaneSolid,
    tempest.windVaneGlow,
    tempest.singleChimeSolid,
    tempest.galeRibbons,
    nightlord.rotundaSolid,
    nightlord.fissuresGlow,
    nightlord.censerSolid,
    nightlord.censerEmberGlow,
    nightlord.duskRingOuterSolid,
    nightlord.duskRingInnerSolid,
    nightlord.duskRingInnerGlow,
    nightlord.calmVeil,
  ];

  return { dawn, glacial, tempest, nightlord, all };
}

function resolveInitialWarmed(options?: SanctuaryPavilionModelOptions): number {
  if (!options) return 1.0;
  if (typeof options.activeBlend === 'number' && Number.isFinite(options.activeBlend)) {
    return clamp(options.activeBlend, 0, 1);
  }
  if (typeof options.warmed === 'boolean') {
    return options.warmed ? 1.0 : 0.0;
  }
  return 1.0;
}

export function createSanctuaryPavilionModel(
  kind: SanctuaryPavilionKind,
  options?: SanctuaryPavilionModelOptions,
): SanctuaryPavilionModelHandle {
  const idx = resolveKindIndex(kind);
  const resolvedKind: SanctuaryPavilionKind =
    idx >= 0 ? SANCTUARY_PAVILION_KINDS[idx] : 'dawn_colonnade_gazebo';

  const group = new THREE.Group();
  group.name = `sanctuary_pavilion_standalone_${resolvedKind}`;
  group.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(
    `sanctuary_pavilion_standalone_${resolvedKind}_solid_mat`,
    materials,
  );

  let disposed = false;
  let lastTime = 0;
  const defaultWarmed = resolveInitialWarmed(options);

  if (resolvedKind === 'dawn_colonnade_gazebo') {
    const geos = buildDawnColonnadeGeos();
    geometries.push(
      geos.gazeboSolid,
      geos.hearthGlow,
      geos.sunburstCrest,
      geos.motesGlow,
      geos.hearthFlames,
      geos.restVeil,
    );
    const rig = instantiateDawnColonnadeRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateDawnColonnadeRig(rig, 0, defaultWarmed, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, warmFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeWarmed =
          typeof warmFactor === 'number' && Number.isFinite(warmFactor)
            ? clamp(warmFactor, 0, 1)
            : defaultWarmed;
        lastTime = safeTime;
        animateDawnColonnadeRig(rig, safeTime, safeWarmed, 0);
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

  if (resolvedKind === 'glacial_crystal_arbor') {
    const geos = buildGlacialArborGeos();
    geometries.push(
      geos.arborSolid,
      geos.glacierVeinsGlow,
      geos.prismSolid,
      geos.prismGlow,
      geos.clarityMotesGlow,
      geos.iceOculus,
      geos.clarityVeil,
    );
    const rig = instantiateGlacialArborRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateGlacialArborRig(rig, 0, defaultWarmed, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, warmFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeWarmed =
          typeof warmFactor === 'number' && Number.isFinite(warmFactor)
            ? clamp(warmFactor, 0, 1)
            : defaultWarmed;
        lastTime = safeTime;
        animateGlacialArborRig(rig, safeTime, safeWarmed, 0);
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

  if (resolvedKind === 'tempest_wind_pavilion') {
    const geos = buildTempestWindGeos();
    geometries.push(
      geos.pavilionSolid,
      geos.windSigilGlow,
      geos.windVaneSolid,
      geos.windVaneGlow,
      geos.singleChimeSolid,
      geos.galeRibbons,
    );
    const rig = instantiateTempestWindRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestWindRig(rig, 0, defaultWarmed, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, warmFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeWarmed =
          typeof warmFactor === 'number' && Number.isFinite(warmFactor)
            ? clamp(warmFactor, 0, 1)
            : defaultWarmed;
        lastTime = safeTime;
        animateTempestWindRig(rig, safeTime, safeWarmed, 0);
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

  // nightlord_veil_rotunda
  const geos = buildNightlordRotundaGeos();
  geometries.push(
    geos.rotundaSolid,
    geos.fissuresGlow,
    geos.censerSolid,
    geos.censerEmberGlow,
    geos.duskRingOuterSolid,
    geos.duskRingInnerSolid,
    geos.duskRingInnerGlow,
    geos.calmVeil,
  );
  const rig = instantiateNightlordRotundaRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordRotundaRig(rig, 0, defaultWarmed, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, warmFactor?: number): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeWarmed =
        typeof warmFactor === 'number' && Number.isFinite(warmFactor)
          ? clamp(warmFactor, 0, 1)
          : defaultWarmed;
      lastTime = safeTime;
      animateNightlordRotundaRig(rig, safeTime, safeWarmed, 0);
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
// 13. Pooled Zero-Allocation Sanctuary Pavilions View (`SanctuaryPavilionsView`)
// ============================================================================

interface PooledSanctuaryPavilionSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  warmedFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  warmFactor: number;
  root: THREE.Group;
  dawn: DawnColonnadeRig;
  glacial: GlacialArborRig;
  tempest: TempestWindRig;
  nightlord: NightlordRotundaRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class SanctuaryPavilionsView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledSanctuaryPavilionSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | SanctuaryPavilionsViewOptions | null,
    opts?: SanctuaryPavilionsViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: SanctuaryPavilionsViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : SANCTUARY_PAVILION_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : SANCTUARY_PAVILION_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'SanctuaryPavilionsViewRoot';
    this.group.rotation.order = 'YXZ';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllSanctuaryPavilionGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'sanctuary_pavilions_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `sanctuary_pavilion_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.rotation.order = 'YXZ';
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const dawn = instantiateDawnColonnadeRig(
          geoSets.dawn,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const glacial = instantiateGlacialArborRig(
          geoSets.glacial,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestWindRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordRotundaRig(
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
          warmedFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          warmFactor: 0,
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

  private resetSlot(slot: PooledSanctuaryPavilionSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.warmedFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.warmFactor = 0;
    slot.root.visible = false;
    slot.dawn.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlot(
    slot: PooledSanctuaryPavilionSlot,
    entry: SanctuaryPavilionSlot,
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

    const hasExplicit =
      typeof entry.activeBlend === 'number' && Number.isFinite(entry.activeBlend);
    slot.hasExplicitBlend = hasExplicit;
    slot.explicitBlend = hasExplicit ? clamp(entry.activeBlend as number, 0, 1) : 0;
    slot.warmedFlag = Boolean(entry.warmed || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.warmedFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.warmFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.warmFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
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
    slot.dawn.hearthFlameMat.uniforms.uPhase.value = phase;
    slot.dawn.restVeilMat.uniforms.uPhase.value = phase;
    slot.glacial.iceOculusMat.uniforms.uPhase.value = phase;
    slot.glacial.clarityVeilMat.uniforms.uPhase.value = phase;
    slot.tempest.galeRibbonMat.uniforms.uPhase.value = phase;
    slot.nightlord.calmVeilMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledSanctuaryPavilionSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.warmFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateDawnColonnadeRig(slot.dawn, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialArborRig(slot.glacial, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestWindRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordRotundaRig(slot.nightlord, time, b, phase);
    }
  }

  setPavilion(entry: SanctuaryPavilionSlot): boolean {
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

  place(entry: SanctuaryPavilionSlot): boolean {
    return this.setPavilion(entry);
  }

  removePavilion(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncPavilions(
    entries: readonly SanctuaryPavilionSlot[],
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

  setPavilionWarmed(id: string, warmed: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.warmedFlag = Boolean(warmed);
    if (snap) {
      slot.warmFactor = slot.warmedFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.warmedFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.warmFactor !== targetBlend) {
        const diff = targetBlend - slot.warmFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.warmFactor = targetBlend;
        } else {
          slot.warmFactor = clamp(slot.warmFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getWarmFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].warmFactor;
  }

  getActiveCount(): number {
    return this._activeCount;
  }

  activeCount(): number {
    return this._activeCount;
  }

  getActiveIds(): readonly string[] {
    return this.activeIdsBuf;
  }

  isWorldPropPoolVisible(): boolean {
    return this.group.visible && this._activeCount > 0 && !this.disposed;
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
