// Sculpted 3D Celestial Lantern-Spires & Astral Bell-Shrines (`CelestialSpiresView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// towering celestial beacon spires and bell-shrines across PeoplsCraft biomes
// (front facing +Z, strict flush grounding minY = 0.0000, width ~2.8m-3.1m, height ~4.95m-5.25m):
//   1. Solar Lantern Spire (`solar_lantern_spire`, Dawn Cloister — Solar Flame Spire Aura,
//      auraRadiusM = 20, ~2.8m W x 5.20m H, minY = 0.0000):
//      - 3-tier chamfered octagonal ivory-limestone & gilded bronze lantern pedestal
//        (y = 0.00..0.72m, R = 1.38m) with front (+Z) cloister steps & bronze plinth bosses.
//      - Slender four-fluted stone lantern tower shaft (y = 0.72..3.35m) braced by 4 sweeping
//        Gothic flying-buttress fins with antique-bronze trim and recessed amber-lit slit niches
//        (<= 1.72 HDR).
//      - Ornate 8-ribbed open bronze filigree beacon cage (y = 3.35..4.48m) topped by a
//        verdigris-and-gold lotus spire finial (y = 5.20m), cradling a rotating sculpted
//        multi-facet golden sun-core & dancing layered solar flame (`sunCorePivot` at (0, 3.92, 0),
//        `SOLAR_LANTERN_FLAME_FRAG`, NormalBlending, <= 1.76 HDR) and 8 orbiting golden ember
//        motes (`solarEmbersPivot`, <= 1.76 HDR).
//   2. Glacial Bell Shrine (`glacial_bell_shrine`, Chime Terrace — Glacial Chime Ward Aura,
//      auraRadiusM = 18, ~2.9m W x 4.95m H, minY = 0.0000):
//      - 2-tier chamfered dark frost-granite hexagonal shrine terrace (y = 0.00..0.64m, R = 1.44m)
//        with front (+Z) steps, hammered-silver inlay bands, and 6 sapphire corner crystal plinths.
//      - Twin sweeping curved sapphire-crystal & pale-granite arch pylons (base x = +-0.98m,
//        bowing out to x = +-1.24m at bell height, y = 0.60..4.95m) joining at an overhead carved
//        belfry yoke beam (y = 3.75m), crowned by 3 soaring faceted ice-spire finials (y = 4.95m).
//      - Suspended watertight flared pale-silver & glacial-sapphire cathedral bell (`bellPivot` at
//        (0, 3.55, 0), R_mouth = 0.44m, height 0.86m, >= 40cm clear of pylons at peak +-0.22 rad
//        swing, explicit 'ZYX' Euler order) with an independently lagged faceted sapphire frost
//        clapper (`clapperPivot`, explicit 'ZYX' Euler order, >= 16cm inner wall clearance).
//      - Expanding concentric sheer icy-cyan chime ripple & cold mist ring beneath the bell mouth
//        (`coldMistMesh` + `GLACIAL_MIST_RING_FRAG`, NormalBlending, depthWrite: false, <= 1.74 HDR).
//   3. Tempest Beacon Minaret (`tempest_beacon_minaret`, Gale Ridge — Tempest Gale Beacon Aura,
//      auraRadiusM = 22, ~2.9m W x 5.25m H, minY = 0.0000):
//      - Stepped octagonal storm-slate & granite minaret plinth (y = 0.00..0.68m, R = 1.42m) and
//        tapered storm-slate minaret shaft (y = 0.68..3.45m) bound by 4 riveted bronze & verdigris
//        collars, 8 vertical lightning-conductor ribs, and 4 arched copper louver vents (<= 1.74 HDR).
//      - Cantilevered octagonal bronze gallery balcony (y = 2.95..3.48m, R = 1.18m) supported by
//        4 cardinal corbel brackets (0/90/180/270 deg) with 4 offset sculpted storm-vanes
//        (`vanesPivot` at y = 3.66m, azimuths 45/135/225/315 deg -> >= 40cm clear of brackets,
//        explicit 'ZYX' Euler order).
//      - Counter-rotating triple-ring magnetic compass beacon crown (`compassOuterPivot`,
//        `compassMidPivot`, `compassInnerPivot` all centered at (0, 4.42, 0), R = 0.78m / 0.58m /
//        0.38m -> >= 12cm radial clearance between every adjacent ring) orbiting a glowing
//        cobalt-gold magnetic core (<= 1.76 HDR).
//      - Smooth aerodynamic curved cobalt-gold plasma wisps spiraling gracefully up the minaret
//        crown (`stormWispMesh` + `TEMPEST_BEACON_WISP_FRAG`, NormalBlending, depthWrite: false,
//        <= 1.76 HDR).
//   4. Nightlord Eclipse Belfry (`nightlord_eclipse_belfry`, Dusk Sanctum — Nightlord Dusk Resonance,
//      auraRadiusM = 24, ~3.1m W x 5.15m H, minY = 0.0000):
//      - 3-tier chamfered dark volcanic-basalt octagonal dais (y = 0.00..0.68m, R = 1.54m) inlaid
//        with burnished-gold eclipse rings and subtle violet fissure seams (<= 1.76 HDR).
//      - 4 soaring inward-sweeping Gothic obsidian & gold buttresses (45/135/225/315 deg,
//        R_base = 1.32m, R_inner >= 0.96m, y = 0.64..5.15m) converging to a spiked obsidian spire
//        crown (y = 5.15m).
//      - Suspended dark-bronze & gold rune-banded eclipse bell (`eclipseBellPivot` at (0, 3.65, 0),
//        explicit 'ZYX' Euler order) and counter-rotating sculpted gilded crescent dusk corona
//        (`crescentCoronaPivot` centered at (0, 2.78, 0), R = 0.78m -> >= 14cm clear of buttresses,
//        <= 1.78 HDR).
//      - 8 orbiting fractured obsidian shards (`shardsPivot` at (0, 2.55, 0), R = 1.34m -> >= 18cm
//        outside buttresses) and subtle ultra-sheer grazing-Fresnel inner violet mist veil
//        (`mistVeilMesh`, r = 0.66m <= 0.68m cleanly inside R_inner >= 0.96m buttress cage -> ZERO
//        arch-intersection seams, `NIGHTLORD_BELFRY_MIST_FRAG`, NormalBlending, alpha <= 0.28,
//        <= 1.78 HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, fluted, beveled, turned, ribbed, and swept sculpted geometry.
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`CELESTIAL_SPIRE_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) on ALL geometry.
//   - Zero per-frame heap allocations inside `setSpire`, `place`, `removeSpire`, `syncSpires`,
//     `setSpireLit`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type CelestialSpireKind =
  | 'solar_lantern_spire'
  | 'glacial_bell_shrine'
  | 'tempest_beacon_minaret'
  | 'nightlord_eclipse_belfry';

export const CELESTIAL_SPIRE_MAX_HDR = 1.8;
export const CELESTIAL_SPIRE_PROXIMITY_RADIUS = 16.0;
export const CELESTIAL_SPIRE_DEFAULT_POOL_SIZE = 8;
export const CELESTIAL_SPIRE_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const CELESTIAL_SPIRE_MAX_VERT_COLOR = 0.9;

export const CELESTIAL_SPIRE_KINDS = [
  'solar_lantern_spire',
  'glacial_bell_shrine',
  'tempest_beacon_minaret',
  'nightlord_eclipse_belfry',
] as const;

export interface CelestialSpireSpec {
  readonly kind: CelestialSpireKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly auraRadiusM: number;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const CELESTIAL_SPIRE_SPECS: Readonly<Record<CelestialSpireKind, CelestialSpireSpec>> = {
  solar_lantern_spire: {
    kind: 'solar_lantern_spire',
    label: 'Solar Lantern Spire',
    roleTheme: 'Dawn Cloister — Solar Flame Spire Aura',
    auraRadiusM: 20,
    footprintRadius: 1.4,
    approxWidth: 2.8,
    approxHeight: 5.2,
    accentHex: 0xffc857,
  },
  glacial_bell_shrine: {
    kind: 'glacial_bell_shrine',
    label: 'Glacial Bell Shrine',
    roleTheme: 'Chime Terrace — Glacial Chime Ward Aura',
    auraRadiusM: 18,
    footprintRadius: 1.45,
    approxWidth: 2.9,
    approxHeight: 4.95,
    accentHex: 0x6ce8ff,
  },
  tempest_beacon_minaret: {
    kind: 'tempest_beacon_minaret',
    label: 'Tempest Beacon Minaret',
    roleTheme: 'Gale Ridge — Tempest Gale Beacon Aura',
    auraRadiusM: 22,
    footprintRadius: 1.45,
    approxWidth: 2.9,
    approxHeight: 5.25,
    accentHex: 0x52c8ff,
  },
  nightlord_eclipse_belfry: {
    kind: 'nightlord_eclipse_belfry',
    label: 'Nightlord Eclipse Belfry',
    roleTheme: 'Dusk Sanctum — Nightlord Dusk Resonance',
    auraRadiusM: 24,
    footprintRadius: 1.55,
    approxWidth: 3.1,
    approxHeight: 5.15,
    accentHex: 0xb660ff,
  },
};

export interface CelestialSpireSlot {
  id: string;
  kind: CelestialSpireKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  lit?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface CelestialSpireModelOptions {
  lit?: boolean;
  activeBlend?: number;
}

export interface CelestialSpiresViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface CelestialSpireModelHandle {
  readonly group: THREE.Group;
  readonly kind: CelestialSpireKind;
  update(dt: number, time: number, litFactor?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < CELESTIAL_SPIRE_TOP_CAP_MAX_LINEAR_LUMA (0.65)

const SOLAR_NICHE_MAX_HDR = 1.72;
const SOLAR_CORE_MAX_HDR = 1.76;
const SOLAR_FLAME_MAX_HDR = 1.76;
const SOLAR_EMBER_MAX_HDR = 1.76;

const GLACIAL_VEIN_MAX_HDR = 1.74;
const GLACIAL_BELL_RUNE_MAX_HDR = 1.75;
const GLACIAL_CLAPPER_MAX_HDR = 1.76;
const GLACIAL_MIST_MAX_HDR = 1.74;

const TEMPEST_LOUVER_MAX_HDR = 1.74;
const TEMPEST_CORE_MAX_HDR = 1.76;
const TEMPEST_WISP_MAX_HDR = 1.76;

const NIGHTLORD_FISSURE_MAX_HDR = 1.76;
const NIGHTLORD_BELL_RUNE_MAX_HDR = 1.78;
const NIGHTLORD_CORONA_MAX_HDR = 1.78;
const NIGHTLORD_SHARD_MAX_HDR = 1.78;
const NIGHTLORD_MIST_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'solar_lantern_spire':
      return 0;
    case 'glacial_bell_shrine':
      return 1;
    case 'tempest_beacon_minaret':
      return 2;
    case 'nightlord_eclipse_belfry':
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
  maxVal = CELESTIAL_SPIRE_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, CELESTIAL_SPIRE_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Celestial Spires Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Solar Lantern Spire (Ivory Limestone, Warm Marble, Antique Bronze, Verdigris Copper, Burnished Gold)
  ivoryLimestone: { base: [0.64, 0.6, 0.51], rim: [0.81, 0.76, 0.65], ao: 0.28, spec: 0.22, rimStr: 0.36 },
  ivoryWarmMid: { base: [0.51, 0.46, 0.38], rim: [0.72, 0.66, 0.56], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  ivoryShadow: { base: [0.34, 0.3, 0.25], rim: [0.56, 0.5, 0.42], ao: 0.36, spec: 0.18, rimStr: 0.4 },
  verdigrisCopper: { base: [0.16, 0.45, 0.41], rim: [0.44, 0.76, 0.7], ao: 0.26, spec: 0.48, rimStr: 0.48 },
  verdigrisDeep: { base: [0.11, 0.31, 0.3], rim: [0.34, 0.62, 0.58], ao: 0.32, spec: 0.42, rimStr: 0.46 },
  darkBronze: { base: [0.26, 0.19, 0.11], rim: [0.59, 0.44, 0.23], ao: 0.3, spec: 0.54, rimStr: 0.48 },
  burnishedBronze: { base: [0.46, 0.33, 0.16], rim: [0.76, 0.58, 0.31], ao: 0.26, spec: 0.56, rimStr: 0.48 },
  gildedGold: { base: [0.74, 0.57, 0.21], rim: [0.89, 0.76, 0.39], ao: 0.2, spec: 0.6, rimStr: 0.46 },

  // 2. Glacial Bell Shrine (Frost Granite, Pale Granite, Hammered Silver, Sapphire Crystal, Frost Ice)
  graniteDark: { base: [0.16, 0.2, 0.28], rim: [0.42, 0.51, 0.64], ao: 0.36, spec: 0.2, rimStr: 0.44 },
  graniteMid: { base: [0.27, 0.33, 0.43], rim: [0.54, 0.64, 0.77], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  paleGranite: { base: [0.47, 0.55, 0.65], rim: [0.74, 0.83, 0.91], ao: 0.24, spec: 0.36, rimStr: 0.44 },
  hammeredSilver: { base: [0.52, 0.58, 0.68], rim: [0.81, 0.87, 0.93], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  paleSilverBell: { base: [0.56, 0.63, 0.73], rim: [0.83, 0.9, 0.96], ao: 0.2, spec: 0.6, rimStr: 0.52 },
  sapphireCrystal: { base: [0.11, 0.38, 0.73], rim: [0.46, 0.82, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.56 },
  deepSapphire: { base: [0.08, 0.22, 0.52], rim: [0.36, 0.68, 0.9], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  frostIceFacet: { base: [0.32, 0.62, 0.82], rim: [0.68, 0.88, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.52 },

  // 3. Tempest Beacon Minaret (Storm Slate, Granite, Antique Bronze, Verdigris Copper, Sky Gold)
  stormSlateDark: { base: [0.16, 0.21, 0.3], rim: [0.43, 0.52, 0.66], ao: 0.36, spec: 0.24, rimStr: 0.46 },
  stormSlateMid: { base: [0.25, 0.32, 0.43], rim: [0.53, 0.63, 0.77], ao: 0.32, spec: 0.26, rimStr: 0.44 },
  stormSlatePale: { base: [0.41, 0.48, 0.58], rim: [0.69, 0.77, 0.87], ao: 0.28, spec: 0.28, rimStr: 0.42 },
  dragonBronze: { base: [0.33, 0.24, 0.13], rim: [0.66, 0.49, 0.26], ao: 0.28, spec: 0.56, rimStr: 0.48 },
  antiqueBrass: { base: [0.61, 0.46, 0.19], rim: [0.85, 0.71, 0.36], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  minaretCopper: { base: [0.15, 0.42, 0.4], rim: [0.44, 0.74, 0.72], ao: 0.28, spec: 0.48, rimStr: 0.48 },
  skyGold: { base: [0.73, 0.56, 0.22], rim: [0.88, 0.75, 0.4], ao: 0.2, spec: 0.6, rimStr: 0.48 },

  // 4. Nightlord Eclipse Belfry (Volcanic Basalt, Obsidian Pitch, Faceted Obsidian, Dark Bronze, Eclipse Gold)
  volcanicBasalt: { base: [0.14, 0.13, 0.18], rim: [0.38, 0.33, 0.49], ao: 0.36, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.22, 0.2, 0.28], rim: [0.48, 0.42, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.5, 0.32, 0.72], ao: 0.32, spec: 0.58, rimStr: 0.56 },
  obsidianFacet: { base: [0.16, 0.13, 0.24], rim: [0.58, 0.4, 0.8], ao: 0.28, spec: 0.56, rimStr: 0.56 },
  eclipseBronze: { base: [0.24, 0.18, 0.14], rim: [0.62, 0.46, 0.28], ao: 0.28, spec: 0.56, rimStr: 0.5 },
  darkGold: { base: [0.52, 0.38, 0.15], rim: [0.82, 0.64, 0.3], ao: 0.24, spec: 0.58, rimStr: 0.5 },
  eclipseGold: { base: [0.72, 0.54, 0.2], rim: [0.89, 0.73, 0.38], ao: 0.22, spec: 0.58, rimStr: 0.48 },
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, CELESTIAL_SPIRE_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, CELESTIAL_SPIRE_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, CELESTIAL_SPIRE_MAX_VERT_COLOR) : 0;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, CELESTIAL_SPIRE_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, CELESTIAL_SPIRE_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, CELESTIAL_SPIRE_MAX_VERT_COLOR);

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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, CELESTIAL_SPIRE_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, CELESTIAL_SPIRE_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, CELESTIAL_SPIRE_MAX_VERT_COLOR);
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
 * Closed hollow polygonal ring/collar/bell-wall by revolving a `(r, y)` cross-section around Y.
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
 * Sweeps a beveled octagonal beam/rib/arch/buttress cross-section along any 3D polyline.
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
 * Symmetric faceted bipyramidal gem/prism/orb/shard centered strictly at `(0, 0, 0)`.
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
 * Sculpted crescent horn arc in XZ plane centered strictly at `(0, 0, 0)`,
 * swelling richly along the belly and tapering cleanly to razor-sharp horned tips.
 */
function buildRawHorizontalCrescentArc(
  radius: number,
  startAngle: number,
  endAngle: number,
  segs: number,
  maxHalfW: number,
  maxHalfT: number,
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const hws: number[] = [];
  const hts: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = lerp(startAngle, endAngle, t);
    const bulge = Math.pow(Math.sin(t * Math.PI), 0.72);
    const rOff = radius - (1 - bulge) * 0.03;
    pts.push([Math.cos(a) * rOff, 0, Math.sin(a) * rOff]);
    hws.push(Math.max(0.006, maxHalfW * bulge));
    hts.push(Math.max(0.005, maxHalfT * (0.28 + 0.72 * bulge)));
  }
  return buildRawSweptRib(pts, hws, hts, { capEnds: true, bevelRatio: 0.34, refAxis: [0, 1, 0] });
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
    const env = taperEnds ? 0.3 + 0.7 * Math.sin(v * Math.PI) : 1.0;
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

/**
 * Builds a watertight, flared, turned cathedral bell shell (outer + inner cavity lip)
 * suspended downward from `y = yTop` to `y = yMouth` (both negative relative to bellPivot).
 */
function buildRawCathedralBell(
  yTop: number,
  yMouth: number,
  rCrown: number,
  rWaist: number,
  rMouth: number,
  wallThick: number,
  sides = 20,
): THREE.BufferGeometry {
  const h = yTop - yMouth;
  const profile: [number, number][] = [
    // Outer contour (crown down to sound bow lip)
    [0.025, yTop],
    [rCrown * 0.72, yTop - h * 0.02],
    [rCrown, yTop - h * 0.1],
    [rCrown * 1.05, yTop - h * 0.24],
    [rWaist, yTop - h * 0.48],
    [lerp(rWaist, rMouth, 0.42), yTop - h * 0.72],
    [lerp(rWaist, rMouth, 0.82), yTop - h * 0.89],
    [rMouth, yMouth + h * 0.025],
    [rMouth * 0.985, yMouth],
    // Sound-bow rim thickness -> inner hollow wall ascending back up
    [Math.max(0.04, rMouth - wallThick), yMouth],
    [Math.max(0.04, lerp(rWaist, rMouth, 0.76) - wallThick), yTop - h * 0.87],
    [Math.max(0.035, rWaist - wallThick), yTop - h * 0.48],
    [Math.max(0.03, rCrown - wallThick), yTop - h * 0.14],
    [0.025, yTop - h * 0.08],
  ];
  return buildRawHollowRevolve(profile, sides, { closeLoop: true });
}

// ============================================================================
// 6. Custom WebGL2-Safe Organic GLSL Shaders (NormalBlending, HDR <= 1.80)
// ============================================================================

const CELESTIAL_SPIRE_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Solar Lantern Spire: Dancing Layered Solar Lantern Flame (`<= 1.76` HDR)
const SOLAR_LANTERN_FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uLit;
uniform vec3 uEmberDeep;
uniform vec3 uSolarAmber;
uniform vec3 uGoldCore;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uLit, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.7 + 1.9 * k) + uPhase;

  float ang = u * 6.2831853;
  float tongueA = sin(ang * 3.0 - t * 2.1 + v * 4.5) * 0.5 + 0.5;
  float tongueB = sin(ang * 2.0 + t * 1.4 - v * 5.8) * 0.5 + 0.5;
  float flame = pow(tongueA * 0.58 + tongueB * 0.42, 1.25);

  float topFade = mix(0.66, 0.98, k) * (0.8 + 0.2 * flame);
  float bodyMask = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(topFade * 0.5, topFade, v));
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.5);
  float heat = (1.0 - v * 0.84) * (0.5 + 0.5 * k);

  float density = bodyMask * (0.5 + 0.5 * flame) * (0.42 + 0.58 * k);
  if (density < 0.025) discard;

  vec3 col = mix(uEmberDeep, uSolarAmber, clamp(heat * 0.72 + flame * 0.34, 0.0, 1.0));
  col = mix(col, uGoldCore, clamp(heat * (1.0 - fresnel * 0.42) * (0.4 + 0.52 * k), 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(density * (0.54 + 0.32 * k), 0.0, 0.86);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2. Glacial Bell Shrine: Expanding Concentric Sheer Icy-Cyan Chime Mist Ring (`<= 1.74` HDR)
const GLACIAL_MIST_RING_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uLit;
uniform vec3 uDeepSapphire;
uniform vec3 uCyanMist;
uniform vec3 uFrostRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uLit, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.85 + 1.25 * k) + uPhase;

  float radialEnv = smoothstep(0.0, 0.22, v) * pow(1.0 - smoothstep(0.54, 1.0, v), 1.35);
  float ang = u * 6.2831853;
  float ripple = sin(v * 11.5 - t * 2.5 + sin(ang * 2.0 + t * 0.6) * 0.4) * 0.5 + 0.5;
  float chimeBand = pow(ripple, 1.8);
  float mistDrift = 0.58 + 0.42 * sin(ang * 3.0 - t * 0.9 + v * 2.4);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.4);

  float energy = radialEnv * (0.35 + 0.65 * chimeBand) * mistDrift * (0.32 + 0.68 * k);
  if (energy < 0.014) discard;

  vec3 col = mix(uDeepSapphire, uCyanMist, clamp(chimeBand * 0.68 + fresnel * 0.32, 0.0, 1.0));
  col += uFrostRim * pow(chimeBand, 2.0) * (0.22 + 0.42 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(radialEnv * (0.04 + 0.16 * chimeBand + 0.1 * fresnel) * (0.38 + 0.62 * k), 0.0, 0.3);
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Tempest Beacon Minaret: Smooth Aerodynamic Curved Cobalt-Gold Lightning Wisps (`<= 1.76` HDR)
const TEMPEST_BEACON_WISP_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uLit;
uniform vec3 uCobaltArc;
uniform vec3 uSkyGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uLit, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.4 + 1.8 * k) + uPhase;

  float endEnv = smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.82, 1.0, v));
  float crossEnv = smoothstep(0.0, 0.22, u) * (1.0 - smoothstep(0.78, 1.0, u));
  float smoothSway = sin(v * 4.8 - t * 2.1) * 0.14;
  float distAxis = abs((u - 0.5) * 2.0 + smoothSway);
  float plasmaCore = exp(-distAxis * distAxis * 6.5);
  float goldFilament = exp(-pow(distAxis - 0.32, 2.0) * 18.0);
  float surge = 0.62 + 0.38 * sin(v * 6.5 - t * 2.8);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.6);

  float shape = clamp(plasmaCore * 0.72 + goldFilament * 0.74, 0.0, 1.0);
  float energy = endEnv * crossEnv * shape * surge * (0.32 + 0.68 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uCobaltArc, uSkyGold, clamp(goldFilament * 0.76 + fresnel * 0.24, 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(endEnv * crossEnv * (0.1 + 0.26 * plasmaCore + 0.22 * goldFilament + 0.12 * fresnel) * surge * (0.36 + 0.64 * k), 0.0, 0.58);
  if (alpha < 0.018) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 4. Nightlord Eclipse Belfry: Ultra-Sheer Grazing-Fresnel Inner Violet Mist Veil (`<= 1.78` HDR)
//    - fresnel^2.75 with tiny face-on center alpha (0.028), capped grazing rim alpha <= 0.28 (<= 0.30)
//    - smooth top & bottom feather, zero fishnet grids, zero polka-dots, zero zigzags
const NIGHTLORD_BELFRY_MIST_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uLit;
uniform vec3 uVelvetCore;
uniform vec3 uPaleViolet;
uniform vec3 uEclipseGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uLit, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.68 + 0.92 * k) + uPhase;

  float vertEnv = smoothstep(0.0, 0.24, v) * pow(1.0 - smoothstep(0.55, 1.0, v), 1.35);
  float ang = u * 6.2831853;
  float driftA = sin(ang * 2.0 - t * 0.95 + v * 3.1) * 0.5 + 0.5;
  float driftB = sin(ang * 1.0 + t * 0.55 - v * 2.0) * 0.5 + 0.5;
  float mistWave = pow(driftA * 0.64 + driftB * 0.36, 1.35);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.75);

  float density = vertEnv * (0.42 + 0.58 * mistWave) * (0.28 + 0.72 * k);
  if (density < 0.014) discard;

  vec3 col = mix(uVelvetCore, uPaleViolet, clamp(fresnel * 0.74 + mistWave * 0.34, 0.0, 1.0));
  col += uEclipseGold * pow(fresnel, 2.4) * mistWave * (0.22 + 0.44 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(vertEnv * (0.028 + 0.24 * fresnel + 0.03 * mistWave) * (0.34 + 0.66 * k), 0.0, 0.28);
  if (alpha < 0.012) discard;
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, CELESTIAL_SPIRE_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Spire 1: Solar Lantern Spire (`solar_lantern_spire`)
//    Dawn Cloister — Solar Flame Spire Aura (~2.8m W x 5.20m H, minY = 0.0000)
// ============================================================================

interface SolarLanternGeos {
  spireSolid: THREE.BufferGeometry;
  slitNichesGlow: THREE.BufferGeometry;
  sunCoreSolid: THREE.BufferGeometry;
  sunCoreGlow: THREE.BufferGeometry;
  lanternFlame: THREE.BufferGeometry;
  embersGlow: THREE.BufferGeometry;
}

interface SolarLanternRig {
  root: THREE.Group;
  sunCorePivot: THREE.Group;
  solarEmbersPivot: THREE.Group;
  slitNichesMat: THREE.MeshBasicMaterial;
  sunCoreGlowMat: THREE.MeshBasicMaterial;
  embersMat: THREE.MeshBasicMaterial;
  flameMat: THREE.ShaderMaterial;
}

function buildSolarLanternGeos(): SolarLanternGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const nicheParts: THREE.BufferGeometry[] = [];
  const sunCoreSolidParts: THREE.BufferGeometry[] = [];
  const sunCoreGlowParts: THREE.BufferGeometry[] = [];
  const emberParts: THREE.BufferGeometry[] = [];

  // --- A. 3-Tier Chamfered Octagonal Ivory-Limestone & Gilded Bronze Pedestal (y = 0.00..0.72m) ---
  const octOffset = Math.PI / 8;
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.38 },
        { y: 0.04, rx: 1.39 },
        { y: 0.21, rx: 1.35 },
        { y: 0.24, rx: 1.29 },
      ],
      8,
      { angleOffset: octOffset },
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
  // Gilded bronze molding ring around Tier 1 lip
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.27, 0.21],
        [1.35, 0.22],
        [1.33, 0.255],
        [1.24, 0.255],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.burnishedBronze,
  );
  // Tier 2
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.24, rx: 1.16 },
        { y: 0.28, rx: 1.14 },
        { y: 0.45, rx: 1.1 },
        { y: 0.48, rx: 1.04 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.ivoryWarmMid,
  );
  // Gilded bronze cornice band on Tier 2
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.01, 0.45],
        [1.1, 0.46],
        [1.08, 0.495],
        [0.98, 0.495],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.gildedGold,
  );
  // Tier 3
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.48, rx: 0.92 },
        { y: 0.52, rx: 0.9 },
        { y: 0.68, rx: 0.85 },
        { y: 0.72, rx: 0.78 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.ivoryLimestone,
  );
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.74, 0.69],
        [0.85, 0.7],
        [0.83, 0.74],
        [0.72, 0.74],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.darkBronze,
  );

  // Front (+Z) cloister entry steps (3 chamfered marble steps, flush minY = 0.0000)
  const stepSpecs: readonly [number, number, number, number, number][] = [
    [1.18, 0.16, 0.52, 0.0, 1.14],
    [1.04, 0.16, 0.44, 0.16, 0.98],
    [0.9, 0.16, 0.36, 0.32, 0.84],
  ];
  for (let i = 0; i < stepSpecs.length; i++) {
    const [w, h, d, yBase, zPos] = stepSpecs[i];
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w, h, d, 0.032),
      i === 1 ? TONE.ivoryWarmMid : TONE.ivoryLimestone,
      0,
      yBase,
      zPos,
      0,
      0,
      0,
      1,
      1,
      1,
      i === 0,
    );
    // Thin gilded tread nosing
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w * 0.92, 0.024, 0.06, 0.008),
      TONE.gildedGold,
      0,
      yBase + h - 0.022,
      zPos + d * 0.47,
    );
  }
  // Twin sculpted front stair cheek bollards with bronze orb finials
  for (const side of [-1, 1]) {
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.13 },
          { y: 0.05, rx: 0.12 },
          { y: 0.48, rx: 0.1 },
          { y: 0.56, rx: 0.125 },
          { y: 0.6, rx: 0.09 },
        ],
        8,
      ),
      TONE.ivoryLimestone,
      side * 0.66,
      0.0,
      1.22,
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
      buildRawFacetedGem(0.085, 0.11, 0.08, 8),
      TONE.gildedGold,
      side * 0.66,
      0.67,
      1.22,
    );
  }

  // 8 Bronze plinth corner bosses around Tier 1 & Tier 2
  for (let i = 0; i < 8; i++) {
    const a = octOffset + (i / 8) * TAU;
    const bx = Math.sin(a) * 1.24;
    const bz = Math.cos(a) * 1.24;
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.02, rx: 0.1 },
          { y: 0.24, rx: 0.09 },
          { y: 0.32, rx: 0.11 },
          { y: 0.38, rx: 0.05 },
        ],
        6,
      ),
      TONE.darkBronze,
      bx,
      0.0,
      bz,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.055, 0.075, 0.055, 6),
      TONE.gildedGold,
      bx,
      0.41,
      bz,
      0,
      a,
      0,
    );
  }

  // --- B. Slender Four-Ribbed Stone Lantern Tower Shaft (y = 0.72..3.35m) ---
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.72, rx: 0.64, fluteAmp: 0.06 },
        { y: 0.86, rx: 0.56, fluteAmp: 0.08 },
        { y: 1.42, rx: 0.51, fluteAmp: 0.09 },
        { y: 2.25, rx: 0.45, fluteAmp: 0.09 },
        { y: 3.0, rx: 0.41, fluteAmp: 0.08 },
        { y: 3.16, rx: 0.5, fluteAmp: 0.05 },
        { y: 3.3, rx: 0.68, fluteAmp: 0.03 },
        { y: 3.38, rx: 0.74, fluteAmp: 0.0 },
      ],
      16,
      { fluteLobes: 4, angleOffset: Math.PI / 4 },
    ),
    TONE.ivoryLimestone,
  );
  // 3 Sculpted antique-bronze & gold torus necking collars along the shaft
  const collarY = [1.42, 2.25, 3.02];
  const collarR = [0.55, 0.49, 0.45];
  for (let i = 0; i < collarY.length; i++) {
    placeTonePart(
      solidParts,
      buildRawFacetedRing(collarR[i], 0.048, 8, 16, 0.9),
      i === 1 ? TONE.gildedGold : TONE.darkBronze,
      0,
      collarY[i],
      0,
    );
  }
  // Ornate stepped lantern gallery cornice (y = 3.32..3.46m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.44, 3.32],
        [0.74, 3.35],
        [0.8, 3.41],
        [0.76, 3.47],
        [0.54, 3.47],
        [0.44, 3.42],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.burnishedBronze,
  );
  // Verdigris-copper lantern deck inlay dish
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 3.36, rx: 0.56 },
        { y: 3.43, rx: 0.52 },
        { y: 3.46, rx: 0.36 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.verdigrisCopper,
  );

  // --- C. 4 Sweeping Gothic Flying-Buttress Fins (45/135/225/315 deg) ---
  for (let i = 0; i < 4; i++) {
    const a = (45 + i * 90) * DEG;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    // Lower stone buttress pier rising from Tier 2 (R = 1.06m, y = 0.46..1.48m)
    const px = sa * 1.04;
    const pz = ca * 1.04;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.26, 1.02, 0.32, 0.045, { topTaperX: 0.78, topTaperZ: 0.78 }),
      TONE.ivoryWarmMid,
      px,
      0.46,
      pz,
      0,
      a,
      0,
    );
    // Pier pinnacle cap + bronze spirelet
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.11, 0.11, 0.46, 6),
      TONE.burnishedBronze,
      px,
      1.48,
      pz,
      0,
      a,
      0,
    );

    // Primary sweeping flying-buttress stone arch fin
    const finPts: [number, number, number][] = [];
    const finHW: number[] = [];
    const finHT: number[] = [];
    const segs = 10;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = lerp(1.06, 0.43, Math.pow(t, 0.85)) + Math.sin(t * Math.PI) * 0.12;
      const y = lerp(0.84, 3.04, t) + Math.sin(t * Math.PI) * 0.18;
      finPts.push([sa * r, y, ca * r]);
      finHW.push(lerp(0.085, 0.048, t));
      finHT.push(lerp(0.11, 0.055, t));
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(finPts, finHW, finHT, { capEnds: true, bevelRatio: 0.3 }),
      TONE.ivoryLimestone,
    );

    // Outer bronze ridge spine hugging the flying-buttress curve
    const trimPts: [number, number, number][] = [];
    const trimHW: number[] = [];
    const trimHT: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = lerp(1.13, 0.48, Math.pow(t, 0.85)) + Math.sin(t * Math.PI) * 0.14;
      const y = lerp(0.9, 3.12, t) + Math.sin(t * Math.PI) * 0.2;
      trimPts.push([sa * r, y, ca * r]);
      trimHW.push(0.032);
      trimHT.push(0.036);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(trimPts, trimHW, trimHT, { capEnds: true, bevelRatio: 0.28 }),
      TONE.gildedGold,
    );

    // Lower secondary Gothic bracing strut
    const bracePts: [number, number, number][] = [
      [sa * 0.96, 0.92, ca * 0.96],
      [sa * 0.74, 1.56, ca * 0.74],
      [sa * 0.49, 2.02, ca * 0.49],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(bracePts, [0.05, 0.045, 0.04], [0.055, 0.05, 0.045], {
        capEnds: true,
        bevelRatio: 0.28,
      }),
      TONE.darkBronze,
    );
  }

  // --- D. 4 Recessed Amber-Lit Slit Niches on Cardinal Faces (0/90/180/270 deg) ---
  for (let i = 0; i < 4; i++) {
    const a = (i * 90) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Dark bronze lancet mullion frame
    const frameR = 0.47;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.24, 1.58, 0.09, 0.022, { topTaperX: 0.76 }),
      TONE.darkBronze,
      sa * frameR,
      1.18,
      ca * frameR,
      0,
      a,
      0,
    );
    // Pointed bronze lancet hood finial
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.11, 0.055, 0.28, 4),
      TONE.gildedGold,
      sa * (frameR + 0.015),
      2.74,
      ca * (frameR + 0.015),
      0,
      a,
      0,
    );
    // Warm amber glowing slit pane
    placeLuminousPart(
      nicheParts,
      buildRawChamferedBlock(0.125, 1.44, 0.04, 0.012, { topTaperX: 0.72 }),
      [0.88, 0.64, 0.22],
      [0.72, 0.36, 0.08],
      sa * (frameR + 0.036),
      1.24,
      ca * (frameR + 0.036),
      0,
      a,
      0,
    );
  }

  // --- E. Ornate 8-Ribbed Open Bronze Filigree Beacon Cage & Verdigris Lotus Spire (y = 3.38..5.20m) ---
  for (let i = 0; i < 8; i++) {
    const a = octOffset + (i / 8) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);

    // Swept bowed bronze filigree cage rib (swells cleanly to R = 0.66m around sun-core at y = 3.92m)
    const ribPts: [number, number, number][] = [];
    const ribHW: number[] = [];
    const ribHT: number[] = [];
    const rSegs = 10;
    for (let s = 0; s <= rSegs; s++) {
      const t = s / rSegs;
      const y = lerp(3.44, 4.48, t);
      const bulge = Math.sin(t * Math.PI);
      const r = lerp(0.62, 0.34, t) + bulge * 0.18;
      ribPts.push([sa * r, y, ca * r]);
      ribHW.push(lerp(0.032, 0.022, t));
      ribHT.push(lerp(0.038, 0.026, t));
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(ribPts, ribHW, ribHT, { capEnds: true, bevelRatio: 0.3 }),
      i % 2 === 0 ? TONE.burnishedBronze : TONE.gildedGold,
    );

    // Decorative corner miniature finial on gallery cornice
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.048, 0.048, 0.24, 6),
      TONE.gildedGold,
      sa * 0.74,
      3.46,
      ca * 0.74,
      0,
      a,
      0,
    );
  }
  // Upper & lower filigree cage tracery bands
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.64, 0.024, 6, 16, 1.1),
    TONE.gildedGold,
    0,
    3.64,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.52, 0.024, 6, 16, 1.1),
    TONE.gildedGold,
    0,
    4.3,
    0,
  );

  // Scalloped 8-lobe verdigris-copper ogee lotus cupola cap (y = 4.44..4.86m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.44, rx: 0.42, fluteAmp: 0.05 },
        { y: 4.54, rx: 0.46, fluteAmp: 0.08 },
        { y: 4.68, rx: 0.32, fluteAmp: 0.08 },
        { y: 4.78, rx: 0.16, fluteAmp: 0.05 },
        { y: 4.86, rx: 0.08, fluteAmp: 0.0 },
      ],
      16,
      { fluteLobes: 8, angleOffset: octOffset },
    ),
    TONE.verdigrisCopper,
  );
  // Gilded lotus petal crown & tall finial spike reaching y = 5.20m
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.41, 0.028, 6, 16),
    TONE.gildedGold,
    0,
    4.46,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.84, rx: 0.11 },
        { y: 4.9, rx: 0.06 },
        { y: 4.96, rx: 0.095 },
        { y: 5.02, rx: 0.04 },
        { y: 5.2, rx: 0.002 },
      ],
      8,
    ),
    TONE.gildedGold,
  );

  // --- F. Rotating Sculpted Multi-Facet Golden Sun-Core (centered strictly at (0, 0, 0) for sunCorePivot) ---
  placeTonePart(
    sunCoreSolidParts,
    buildRawFacetedRing(0.29, 0.018, 6, 16),
    TONE.gildedGold,
    0,
    0,
    0,
    0.48,
    0,
    0.22,
  );
  placeTonePart(
    sunCoreSolidParts,
    buildRawFacetedRing(0.28, 0.016, 6, 16),
    TONE.burnishedBronze,
    0,
    0,
    0,
    -0.52,
    0.7,
    -0.3,
  );
  // 8 Sunburst rays radiating symmetrically from center
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeLuminousPart(
      sunCoreGlowParts,
      buildRawTaperedSpire(0.036, 0.024, 0.24, 4),
      [0.88, 0.72, 0.28],
      [0.78, 0.44, 0.1],
      Math.sin(a) * 0.12,
      0,
      Math.cos(a) * 0.12,
      Math.PI * 0.5,
      a,
      0,
    );
  }
  placeLuminousPart(
    sunCoreGlowParts,
    buildRawFacetedGem(0.18, 0.23, 0.21, 10),
    [0.9, 0.78, 0.36],
    [0.84, 0.52, 0.14],
  );

  // --- G. Dancing Layered Solar Lantern Flame Shells (centered around (0, 0, 0) inside cage) ---
  const flameParts: THREE.BufferGeometry[] = [];
  flameParts.push(
    buildUvRevolveShell(
      [
        { y: -0.22, r: 0.04 },
        { y: -0.1, r: 0.2 },
        { y: 0.05, r: 0.25, twist: 0.25 },
        { y: 0.22, r: 0.17, twist: 0.55 },
        { y: 0.36, r: 0.075, twist: 0.85 },
        { y: 0.45, r: 0.008, twist: 1.1 },
      ],
      16,
    ),
  );
  flameParts.push(
    buildUvRevolveShell(
      [
        { y: -0.16, r: 0.03 },
        { y: -0.04, r: 0.13 },
        { y: 0.12, r: 0.15, twist: -0.3 },
        { y: 0.28, r: 0.08, twist: -0.6 },
        { y: 0.39, r: 0.008, twist: -0.9 },
      ],
      14,
    ),
  );

  // --- H. 8 Orbiting Warm Gold Ember Motes (centered around (0, 0, 0) for solarEmbersPivot) ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    const rad = 0.84 + (i % 3) * 0.1;
    const yOff = -0.34 + ((i * 0.29) % 0.86);
    const sc = 0.045 + (i % 2) * 0.016;
    placeLuminousPart(
      emberParts,
      buildRawFacetedGem(sc, sc * 1.45, sc * 1.15, 6),
      [0.9, 0.76, 0.32],
      [0.8, 0.48, 0.12],
      Math.sin(a) * rad,
      yOff,
      Math.cos(a) * rad,
      0.2,
      a,
      0.15,
    );
  }

  return {
    spireSolid: mergeSculptedGeos(solidParts, true, true),
    slitNichesGlow: mergeSculptedGeos(nicheParts, true, false),
    sunCoreSolid: mergeSculptedGeos(sunCoreSolidParts, true, false),
    sunCoreGlow: mergeSculptedGeos(sunCoreGlowParts, true, false),
    lanternFlame: mergeUvEffectGeos(flameParts),
    embersGlow: mergeSculptedGeos(emberParts, true, false),
  };
}

function instantiateSolarLanternRig(
  geos: SolarLanternGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): SolarLanternRig {
  const root = new THREE.Group();
  root.name = `${prefix}_solar_lantern_spire_root`;
  root.rotation.order = 'YXZ';

  const spireMesh = new THREE.Mesh(geos.spireSolid, solidMat);
  spireMesh.name = `${prefix}_solar_spire_solid`;
  root.add(spireMesh);

  const slitNichesMat = createLuminousMat(
    `${prefix}_solar_slit_niches_mat`,
    1.62,
    1.04,
    0.32,
    SOLAR_NICHE_MAX_HDR,
    matsOut,
  );
  const slitNichesMesh = new THREE.Mesh(geos.slitNichesGlow, slitNichesMat);
  slitNichesMesh.name = `${prefix}_solar_slit_niches_glow`;
  root.add(slitNichesMesh);

  const sunCorePivot = new THREE.Group();
  sunCorePivot.name = `${prefix}_solar_sun_core_pivot`;
  sunCorePivot.position.set(0, 3.92, 0);
  sunCorePivot.rotation.order = 'YXZ';

  const sunCoreSolidMesh = new THREE.Mesh(geos.sunCoreSolid, solidMat);
  sunCoreSolidMesh.name = `${prefix}_solar_sun_core_bands`;
  sunCorePivot.add(sunCoreSolidMesh);

  const sunCoreGlowMat = createLuminousMat(
    `${prefix}_solar_sun_core_glow_mat`,
    1.74,
    1.3,
    0.46,
    SOLAR_CORE_MAX_HDR,
    matsOut,
  );
  const sunCoreGlowMesh = new THREE.Mesh(geos.sunCoreGlow, sunCoreGlowMat);
  sunCoreGlowMesh.name = `${prefix}_solar_sun_core_glow`;
  sunCorePivot.add(sunCoreGlowMesh);

  const flameMat = new THREE.ShaderMaterial({
    vertexShader: CELESTIAL_SPIRE_UV_NORMAL_VERT,
    fragmentShader: SOLAR_LANTERN_FLAME_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uLit: { value: 1 },
      uEmberDeep: { value: makeClampedColor(0.85, 0.24, 0.04, SOLAR_FLAME_MAX_HDR) },
      uSolarAmber: { value: makeClampedColor(1.58, 0.86, 0.16, SOLAR_FLAME_MAX_HDR) },
      uGoldCore: { value: makeClampedColor(1.75, 1.44, 0.62, SOLAR_FLAME_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  flameMat.name = `${prefix}_solar_lantern_flame_mat`;
  matsOut.push(flameMat);

  const flameMesh = new THREE.Mesh(geos.lanternFlame, flameMat);
  flameMesh.name = `${prefix}_solar_lantern_flame`;
  sunCorePivot.add(flameMesh);
  root.add(sunCorePivot);

  const solarEmbersPivot = new THREE.Group();
  solarEmbersPivot.name = `${prefix}_solar_embers_pivot`;
  solarEmbersPivot.position.set(0, 3.92, 0);
  solarEmbersPivot.rotation.order = 'YXZ';

  const embersMat = createLuminousMat(
    `${prefix}_solar_embers_mat`,
    1.72,
    1.22,
    0.4,
    SOLAR_EMBER_MAX_HDR,
    matsOut,
  );
  const embersMesh = new THREE.Mesh(geos.embersGlow, embersMat);
  embersMesh.name = `${prefix}_solar_embers_motes`;
  solarEmbersPivot.add(embersMesh);
  root.add(solarEmbersPivot);

  return {
    root,
    sunCorePivot,
    solarEmbersPivot,
    slitNichesMat,
    sunCoreGlowMat,
    embersMat,
    flameMat,
  };
}

function animateSolarLanternRig(
  rig: SolarLanternRig,
  time: number,
  litFactor: number,
  phase: number,
): void {
  const k = clamp(litFactor, 0, 1);
  const pulse = 0.5 + 0.5 * Math.sin(time * (1.8 + 1.4 * k) + phase);

  rig.sunCorePivot.position.set(
    0,
    3.92 + Math.sin(time * (1.1 + 0.9 * k) + phase) * lerp(0.018, 0.048, k),
    0,
  );
  rig.sunCorePivot.rotation.set(
    Math.sin(time * 0.9 + phase) * lerp(0.05, 0.14, k),
    time * lerp(0.52, 1.48, k) + phase,
    Math.cos(time * 0.78 + phase) * lerp(0.04, 0.11, k),
  );
  const flameScale = lerp(0.84, 1.04, k) + pulse * lerp(0.02, 0.06, k);
  rig.sunCorePivot.scale.set(flameScale, lerp(0.82, 1.06, k), flameScale);

  rig.solarEmbersPivot.position.set(
    0,
    3.92 + Math.sin(time * (0.95 + 0.7 * k) + phase * 1.3) * lerp(0.04, 0.14, k),
    0,
  );
  rig.solarEmbersPivot.rotation.set(0, -time * lerp(0.38, 1.12, k) - phase, 0);
  const emberSc = lerp(0.65, 1.05, k);
  rig.solarEmbersPivot.scale.set(emberSc, emberSc, emberSc);

  setClampedRGB(
    rig.slitNichesMat.color,
    lerp(0.58, 1.66, k) + pulse * 0.05 * k,
    lerp(0.32, 1.04, k) + pulse * 0.04 * k,
    lerp(0.08, 0.3, k),
    SOLAR_NICHE_MAX_HDR,
  );
  setClampedRGB(
    rig.sunCoreGlowMat.color,
    lerp(0.74, 1.72, k) + pulse * 0.04 * k,
    lerp(0.46, 1.3, k) + pulse * 0.04 * k,
    lerp(0.14, 0.46, k),
    SOLAR_CORE_MAX_HDR,
  );
  setClampedRGB(
    rig.embersMat.color,
    lerp(0.52, 1.7, k) + pulse * 0.05 * k,
    lerp(0.32, 1.22, k) + pulse * 0.04 * k,
    lerp(0.1, 0.4, k),
    SOLAR_EMBER_MAX_HDR,
  );

  rig.flameMat.uniforms.uTime.value = time;
  rig.flameMat.uniforms.uLit.value = k;
  setClampedRGB(
    rig.flameMat.uniforms.uSolarAmber.value as THREE.Color,
    lerp(0.84, 1.62, k),
    lerp(0.42, 0.88, k),
    lerp(0.08, 0.18, k),
    SOLAR_FLAME_MAX_HDR,
  );
  setClampedRGB(
    rig.flameMat.uniforms.uGoldCore.value as THREE.Color,
    lerp(1.02, 1.75, k),
    lerp(0.68, 1.44, k),
    lerp(0.22, 0.62, k),
    SOLAR_FLAME_MAX_HDR,
  );
}

// ============================================================================
// 9. Spire 2: Glacial Bell Shrine (`glacial_bell_shrine`)
//    Chime Terrace — Glacial Chime Ward Aura (~2.9m W x 4.95m H, minY = 0.0000)
// ============================================================================

interface GlacialBellGeos {
  shrineSolid: THREE.BufferGeometry;
  glacierVeinsGlow: THREE.BufferGeometry;
  bellSolid: THREE.BufferGeometry;
  bellRunesGlow: THREE.BufferGeometry;
  clapperSolid: THREE.BufferGeometry;
  clapperGlow: THREE.BufferGeometry;
  coldMistRing: THREE.BufferGeometry;
}

interface GlacialBellRig {
  root: THREE.Group;
  bellPivot: THREE.Group;
  clapperPivot: THREE.Group;
  coldMistMesh: THREE.Mesh;
  glacierVeinsMat: THREE.MeshBasicMaterial;
  bellRunesMat: THREE.MeshBasicMaterial;
  clapperGlowMat: THREE.MeshBasicMaterial;
  coldMistMat: THREE.ShaderMaterial;
}

function buildGlacialBellGeos(): GlacialBellGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const veinParts: THREE.BufferGeometry[] = [];
  const bellSolidParts: THREE.BufferGeometry[] = [];
  const bellRuneParts: THREE.BufferGeometry[] = [];
  const clapperSolidParts: THREE.BufferGeometry[] = [];
  const clapperGlowParts: THREE.BufferGeometry[] = [];

  // --- A. 2-Tier Chamfered Hexagonal Frost-Granite Shrine Terrace (y = 0.00..0.64m) ---
  const hexOffset = Math.PI / 6;
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.44 },
        { y: 0.04, rx: 1.45 },
        { y: 0.3, rx: 1.4 },
        { y: 0.34, rx: 1.34 },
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
  // Hammered-silver inlay band around Tier 1 lip
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.3, 0.31],
        [1.39, 0.32],
        [1.37, 0.355],
        [1.28, 0.355],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.hammeredSilver,
  );
  // Tier 2
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.34, rx: 1.22 },
        { y: 0.38, rx: 1.2 },
        { y: 0.6, rx: 1.15 },
        { y: 0.64, rx: 1.09 },
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.graniteMid,
  );
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.06, 0.61],
        [1.15, 0.62],
        [1.13, 0.655],
        [1.03, 0.655],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.hammeredSilver,
  );
  // Central frost-quartz chime resonance plate on dais top (y = 0.64..0.69m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.64, rx: 0.66 },
        { y: 0.68, rx: 0.62 },
        { y: 0.7, rx: 0.56 },
      ],
      12,
    ),
    TONE.paleGranite,
  );
  placeLuminousPart(
    veinParts,
    buildRawFacetedRing(0.54, 0.022, 6, 18, 0.6),
    [0.54, 0.86, 0.9],
    [0.24, 0.62, 0.86],
    0,
    0.7,
    0,
  );

  // Front (+Z) frost-granite stairs (3 chamfered steps, flush minY = 0.0000)
  const fSteps: readonly [number, number, number, number, number][] = [
    [1.14, 0.21, 0.44, 0.0, 1.22],
    [0.98, 0.21, 0.38, 0.21, 1.08],
    [0.84, 0.22, 0.32, 0.42, 0.96],
  ];
  for (let i = 0; i < fSteps.length; i++) {
    const [w, h, d, yB, zP] = fSteps[i];
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w, h, d, 0.03),
      i === 0 ? TONE.graniteDark : TONE.graniteMid,
      0,
      yB,
      zP,
      0,
      0,
      0,
      1,
      1,
      1,
      i === 0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w * 0.88, 0.022, 0.05, 0.008),
      TONE.hammeredSilver,
      0,
      yB + h - 0.02,
      zP + d * 0.46,
    );
  }

  // 6 Sapphire corner crystal plinths seated in hammered-silver socket collars
  for (let i = 0; i < 6; i++) {
    const a = hexOffset + (i / 6) * TAU;
    const cx = Math.sin(a) * 1.26;
    const cz = Math.cos(a) * 1.26;
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.32, rx: 0.14 },
          { y: 0.42, rx: 0.12 },
          { y: 0.56, rx: 0.145 },
          { y: 0.62, rx: 0.11 },
        ],
        6,
      ),
      TONE.hammeredSilver,
      cx,
      0,
      cz,
      0,
      a,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.095, 0.095, 0.54, 6, { leanX: Math.sin(a) * 0.06, leanZ: Math.cos(a) * 0.06 }),
      TONE.sapphireCrystal,
      cx,
      0.6,
      cz,
      0,
      a,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.055, 0.055, 0.34, 5, { leanX: -Math.sin(a) * 0.05, leanZ: -Math.cos(a) * 0.05 }),
      TONE.frostIceFacet,
      cx + Math.sin(a + 0.4) * 0.07,
      0.58,
      cz + Math.cos(a + 0.4) * 0.07,
      0,
      a,
      0,
    );
  }

  // --- B. Twin Curved Sapphire-Crystal & Pale-Granite Arch Pylons (x = +-0.98m base, bowing to +-1.24m -> >= 42cm bell clearance) ---
  for (const side of [-1, 1]) {
    // Heavy chamfered plinth boot at x = side * 0.98, y = 0.60..1.05m
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.46, 0.46, 0.54, 0.06, { topTaperX: 0.84, topTaperZ: 0.84 }),
      TONE.graniteDark,
      side * 0.98,
      0.6,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.5, 0.08, 0.58, 0.025),
      TONE.hammeredSilver,
      side * 0.98,
      1.02,
      0,
    );

    // Main sweeping pale-granite arch pylon spine (base x = +-0.98, bows out to +-1.24 at y = 2.25m, curves inward to yoke at +-0.32, y = 3.86m)
    const pylonPts: [number, number, number][] = [];
    const pylonHW: number[] = [];
    const pylonHT: number[] = [];
    const pSegs = 14;
    for (let s = 0; s <= pSegs; s++) {
      const t = s / pSegs;
      const y = lerp(0.96, 3.88, t);
      const outwardBow = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.42;
      const x = side * (lerp(0.98, 0.24, Math.pow(t, 1.55)) + outwardBow);
      pylonPts.push([x, y, 0]);
      pylonHW.push(lerp(0.15, 0.095, t));
      pylonHT.push(lerp(0.2, 0.13, t));
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(pylonPts, pylonHW, pylonHT, {
        capEnds: true,
        bevelRatio: 0.32,
        refAxis: [0, 0, 1],
      }),
      TONE.paleGranite,
    );

    // Outer sapphire-crystal crystalline ridge hugging the outer arch silhouette
    const crysPts: [number, number, number][] = [];
    const crysHW: number[] = [];
    const crysHT: number[] = [];
    for (let s = 0; s <= pSegs; s++) {
      const t = s / pSegs;
      const y = lerp(1.06, 3.96, t);
      const outwardBow = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.45;
      const x = side * (lerp(1.12, 0.3, Math.pow(t, 1.52)) + outwardBow);
      crysPts.push([x, y, 0]);
      crysHW.push(lerp(0.085, 0.055, t));
      crysHT.push(lerp(0.12, 0.075, t));
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(crysPts, crysHW, crysHT, {
        capEnds: true,
        bevelRatio: 0.36,
        refAxis: [0, 0, 1],
      }),
      TONE.sapphireCrystal,
    );

    // Front & back hammered-silver fluting trim & glowing glacier vein along each pylon
    for (const zSign of [-1, 1]) {
      const trimPts: [number, number, number][] = [];
      const veinPts: [number, number, number][] = [];
      for (let s = 0; s <= pSegs; s++) {
        const t = s / pSegs;
        const y = lerp(1.04, 3.84, t);
        const outwardBow = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.42;
        const x = side * (lerp(0.98, 0.24, Math.pow(t, 1.55)) + outwardBow);
        trimPts.push([x, y, zSign * lerp(0.19, 0.125, t)]);
        if (s >= 1 && s <= pSegs - 1) {
          veinPts.push([x + side * 0.03, y, zSign * lerp(0.205, 0.138, t)]);
        }
      }
      placeTonePart(
        solidParts,
        buildRawSweptRib(trimPts, [0.036, 0.026], [0.026, 0.02], {
          capEnds: true,
          bevelRatio: 0.28,
          refAxis: [0, 0, 1],
        }),
        TONE.hammeredSilver,
      );
      placeLuminousPart(
        veinParts,
        buildRawSweptRib(veinPts, [0.018, 0.014], [0.014, 0.012], {
          capEnds: true,
          bevelRatio: 0.25,
          refAxis: [0, 0, 1],
        }),
        [0.52, 0.86, 0.9],
        [0.18, 0.56, 0.85],
      );
    }

    // Mid-height faceted frost-crystal outer wing spur (reaches x = +-1.43m -> total width ~2.9m)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.11, 0.1, 0.62, 6, { leanX: side * 0.2 }),
      TONE.frostIceFacet,
      side * 1.24,
      1.78,
      0,
      0,
      0,
      -side * 0.18,
    );
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.075, 0.075, 0.44, 5, { leanX: side * 0.14 }),
      TONE.sapphireCrystal,
      side * 1.18,
      2.62,
      0,
      0,
      0,
      -side * 0.22,
    );
  }

  // --- C. Overhead Carved Belfry Yoke Beam (y = 3.68..4.02m) & 3 Soaring Ice-Spire Finials (y = 4.95m) ---
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.48, 0.28, 0.44, 0.055, { topTaperX: 0.82, topTaperZ: 0.86 }),
    TONE.paleGranite,
    0,
    3.68,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.56, 0.07, 0.48, 0.022),
    TONE.hammeredSilver,
    0,
    3.94,
    0,
  );
  // Central silver hanger yoke saddle directly above bellPivot (0, 3.55, 0)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 3.52, rx: 0.11 },
        { y: 3.62, rx: 0.16 },
        { y: 3.7, rx: 0.22 },
      ],
      8,
    ),
    TONE.hammeredSilver,
  );
  // 3 Soaring faceted ice-spire finials (center spire hits y = 4.95m, twin canted flank spires hit y = 4.54m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 3.98, rx: 0.2 },
        { y: 4.12, rx: 0.17 },
        { y: 4.56, rx: 0.1 },
        { y: 4.82, rx: 0.042 },
        { y: 4.95, rx: 0.002 },
      ],
      6,
    ),
    TONE.frostIceFacet,
  );
  // Silver crown collar gripping the central ice spire
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.19, 0.032, 6, 12, 1.2),
    TONE.hammeredSilver,
    0,
    4.04,
    0,
  );
  for (const side of [-1, 1]) {
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.125, 0.115, 0.62, 6, { leanX: side * 0.11 }),
      TONE.sapphireCrystal,
      side * 0.42,
      3.94,
      0,
      0,
      0,
      -side * 0.12,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.12, 0.024, 6, 10),
      TONE.hammeredSilver,
      side * 0.42,
      3.98,
      0,
    );
  }

  // --- D. Suspended Sculpted Crystalline Cathedral Bell (relative to bellPivot at (0, 3.55, 0)) ---
  // Crown suspension loop & silver yoke clevis (local y = 0..-0.14m)
  placeTonePart(
    bellSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.15, rx: 0.14 },
        { y: -0.06, rx: 0.095 },
        { y: 0.02, rx: 0.075 },
      ],
      8,
    ),
    TONE.hammeredSilver,
  );
  // Watertight flared turned pale-silver cathedral bell (local y = -0.12..-0.98m, height 0.86m, R_mouth = 0.44m)
  placeTonePart(
    bellSolidParts,
    buildRawCathedralBell(-0.12, -0.98, 0.24, 0.29, 0.44, 0.055, 22),
    TONE.paleSilverBell,
  );
  // Raised hammered-silver shoulder & sound-bow decorative moldings
  placeTonePart(
    bellSolidParts,
    buildRawFacetedRing(0.255, 0.022, 6, 20),
    TONE.hammeredSilver,
    0,
    -0.25,
    0,
  );
  placeTonePart(
    bellSolidParts,
    buildRawFacetedRing(0.41, 0.024, 6, 22),
    TONE.hammeredSilver,
    0,
    -0.88,
    0,
  );
  // 6 Vertical sapphire crystal facet ribs hugging the bell waist
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const bPts: [number, number, number][] = [
      [sa * 0.25, -0.24, ca * 0.25],
      [sa * 0.28, -0.46, ca * 0.28],
      [sa * 0.34, -0.7, ca * 0.34],
      [sa * 0.415, -0.89, ca * 0.415],
    ];
    placeTonePart(
      bellSolidParts,
      buildRawSweptRib(bPts, [0.022, 0.024, 0.026, 0.024], [0.02, 0.022, 0.024, 0.02], {
        capEnds: true,
        bevelRatio: 0.3,
      }),
      TONE.sapphireCrystal,
    );
  }
  // Luminous glacial chime rune band around bell waist
  placeLuminousPart(
    bellRuneParts,
    buildRawFacetedRing(0.325, 0.018, 6, 20, 1.4),
    [0.54, 0.88, 0.9],
    [0.2, 0.64, 0.88],
    0,
    -0.66,
    0,
  );

  // --- E. Independently Lagged Faceted Sapphire Frost Clapper (relative to clapperPivot at local (0, -0.34, 0)) ---
  placeTonePart(
    clapperSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.5, rx: 0.022 },
        { y: -0.02, rx: 0.024 },
        { y: 0.02, rx: 0.036 },
      ],
      8,
    ),
    TONE.hammeredSilver,
  );
  placeLuminousPart(
    clapperGlowParts,
    buildRawFacetedGem(0.088, 0.115, 0.135, 8),
    [0.62, 0.88, 0.9],
    [0.24, 0.68, 0.9],
    0,
    -0.58,
    0,
  );

  // --- F. Delicate Cold Mist Ring Beneath Bell Mouth (y = 1.72..2.18m, R = 0.28..1.02m) ---
  const mistParts: THREE.BufferGeometry[] = [];
  // Gently cupped horizontal-to-flared chime ripple halo disc + rising soft veil skirt
  mistParts.push(
    buildUvRevolveShell(
      [
        { y: 1.98, r: 0.28 },
        { y: 1.95, r: 0.54 },
        { y: 1.92, r: 0.78 },
        { y: 1.9, r: 1.02 },
      ],
      24,
    ),
  );
  mistParts.push(
    buildUvRevolveShell(
      [
        { y: 1.66, r: 0.94 },
        { y: 1.88, r: 0.84, twist: 0.18 },
        { y: 2.12, r: 0.68, twist: 0.36 },
        { y: 2.34, r: 0.52, twist: 0.54 },
      ],
      22,
    ),
  );

  return {
    shrineSolid: mergeSculptedGeos(solidParts, true, true),
    glacierVeinsGlow: mergeSculptedGeos(veinParts, true, false),
    bellSolid: mergeSculptedGeos(bellSolidParts, true, false),
    bellRunesGlow: mergeSculptedGeos(bellRuneParts, true, false),
    clapperSolid: mergeSculptedGeos(clapperSolidParts, true, false),
    clapperGlow: mergeSculptedGeos(clapperGlowParts, true, false),
    coldMistRing: mergeUvEffectGeos(mistParts),
  };
}

function instantiateGlacialBellRig(
  geos: GlacialBellGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): GlacialBellRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_bell_shrine_root`;
  root.rotation.order = 'YXZ';

  const shrineMesh = new THREE.Mesh(geos.shrineSolid, solidMat);
  shrineMesh.name = `${prefix}_glacial_shrine_solid`;
  root.add(shrineMesh);

  const glacierVeinsMat = createLuminousMat(
    `${prefix}_glacial_veins_mat`,
    0.76,
    1.46,
    1.73,
    GLACIAL_VEIN_MAX_HDR,
    matsOut,
  );
  const veinsMesh = new THREE.Mesh(geos.glacierVeinsGlow, glacierVeinsMat);
  veinsMesh.name = `${prefix}_glacial_veins_glow`;
  root.add(veinsMesh);

  // Bell pivot with explicit 'ZYX' Euler order
  const bellPivot = new THREE.Group();
  bellPivot.name = `${prefix}_glacial_bell_pivot`;
  bellPivot.position.set(0, 3.55, 0);
  bellPivot.rotation.order = 'ZYX';

  const bellSolidMesh = new THREE.Mesh(geos.bellSolid, solidMat);
  bellSolidMesh.name = `${prefix}_glacial_bell_solid`;
  bellPivot.add(bellSolidMesh);

  const bellRunesMat = createLuminousMat(
    `${prefix}_glacial_bell_runes_mat`,
    0.84,
    1.54,
    1.74,
    GLACIAL_BELL_RUNE_MAX_HDR,
    matsOut,
  );
  const bellRunesMesh = new THREE.Mesh(geos.bellRunesGlow, bellRunesMat);
  bellRunesMesh.name = `${prefix}_glacial_bell_runes_glow`;
  bellPivot.add(bellRunesMesh);

  // Nested independently lagged frost clapper pivot with explicit 'ZYX' Euler order
  const clapperPivot = new THREE.Group();
  clapperPivot.name = `${prefix}_glacial_clapper_pivot`;
  clapperPivot.position.set(0, -0.34, 0);
  clapperPivot.rotation.order = 'ZYX';

  const clapperSolidMesh = new THREE.Mesh(geos.clapperSolid, solidMat);
  clapperSolidMesh.name = `${prefix}_glacial_clapper_rod`;
  clapperPivot.add(clapperSolidMesh);

  const clapperGlowMat = createLuminousMat(
    `${prefix}_glacial_clapper_glow_mat`,
    0.94,
    1.6,
    1.75,
    GLACIAL_CLAPPER_MAX_HDR,
    matsOut,
  );
  const clapperGlowMesh = new THREE.Mesh(geos.clapperGlow, clapperGlowMat);
  clapperGlowMesh.name = `${prefix}_glacial_clapper_crystal`;
  clapperPivot.add(clapperGlowMesh);

  bellPivot.add(clapperPivot);
  root.add(bellPivot);

  const coldMistMat = new THREE.ShaderMaterial({
    vertexShader: CELESTIAL_SPIRE_UV_NORMAL_VERT,
    fragmentShader: GLACIAL_MIST_RING_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uLit: { value: 1 },
      uDeepSapphire: { value: makeClampedColor(0.14, 0.44, 0.96, GLACIAL_MIST_MAX_HDR) },
      uCyanMist: { value: makeClampedColor(0.72, 1.48, 1.73, GLACIAL_MIST_MAX_HDR) },
      uFrostRim: { value: makeClampedColor(1.06, 1.62, 1.74, GLACIAL_MIST_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  coldMistMat.name = `${prefix}_glacial_cold_mist_mat`;
  matsOut.push(coldMistMat);

  const coldMistMesh = new THREE.Mesh(geos.coldMistRing, coldMistMat);
  coldMistMesh.name = `${prefix}_glacial_cold_mist_ring`;
  root.add(coldMistMesh);

  return {
    root,
    bellPivot,
    clapperPivot,
    coldMistMesh,
    glacierVeinsMat,
    bellRunesMat,
    clapperGlowMat,
    coldMistMat,
  };
}

function animateGlacialBellRig(
  rig: GlacialBellRig,
  time: number,
  litFactor: number,
  phase: number,
): void {
  const k = clamp(litFactor, 0, 1);
  const freq = lerp(1.18, 2.32, k);
  const swingAmp = lerp(0.07, 0.21, k);
  const bellRoll = Math.sin(time * freq + phase) * swingAmp;
  const bellPitch = Math.sin(time * freq * 0.55 + phase + 0.8) * lerp(0.018, 0.048, k);

  rig.bellPivot.rotation.set(bellPitch, 0, bellRoll, 'ZYX');

  // Independently lagged clapper motion (strictly <= 0.12 rad relative -> >= 18cm inner wall clearance)
  const clapperLagRoll = Math.sin(time * freq + phase - 0.72) * lerp(0.04, 0.115, k);
  const clapperLagPitch = Math.sin(time * freq * 0.55 + phase + 0.1) * lerp(0.012, 0.032, k);
  rig.clapperPivot.rotation.set(clapperLagPitch, 0, clapperLagRoll, 'ZYX');

  rig.coldMistMesh.rotation.set(0, time * lerp(0.24, 0.68, k) + phase, 0);
  const mistPulse = 0.5 + 0.5 * Math.sin(time * (1.5 + 1.2 * k) + phase);

  setClampedRGB(
    rig.glacierVeinsMat.color,
    lerp(0.32, 0.78, k) + mistPulse * 0.05 * k,
    lerp(0.66, 1.48, k) + mistPulse * 0.06 * k,
    lerp(0.96, 1.72, k),
    GLACIAL_VEIN_MAX_HDR,
  );
  setClampedRGB(
    rig.bellRunesMat.color,
    lerp(0.36, 0.86, k) + mistPulse * 0.05 * k,
    lerp(0.72, 1.54, k) + mistPulse * 0.05 * k,
    lerp(1.02, 1.74, k),
    GLACIAL_BELL_RUNE_MAX_HDR,
  );
  setClampedRGB(
    rig.clapperGlowMat.color,
    lerp(0.42, 0.96, k) + mistPulse * 0.05 * k,
    lerp(0.78, 1.6, k) + mistPulse * 0.05 * k,
    lerp(1.08, 1.75, k),
    GLACIAL_CLAPPER_MAX_HDR,
  );

  rig.coldMistMat.uniforms.uTime.value = time;
  rig.coldMistMat.uniforms.uLit.value = k;
  setClampedRGB(
    rig.coldMistMat.uniforms.uCyanMist.value as THREE.Color,
    lerp(0.38, 0.76, k),
    lerp(0.84, 1.5, k),
    lerp(1.06, 1.73, k),
    GLACIAL_MIST_MAX_HDR,
  );
}

// ============================================================================
// 10. Spire 3: Tempest Beacon Minaret (`tempest_beacon_minaret`)
//     Gale Ridge — Tempest Gale Beacon Aura (~2.9m W x 5.25m H, minY = 0.0000)
// ============================================================================

const STORM_VANE_AZIMUTHS: readonly number[] = [45 * DEG, 135 * DEG, 225 * DEG, 315 * DEG];

interface TempestMinaretGeos {
  minaretSolid: THREE.BufferGeometry;
  louverGlow: THREE.BufferGeometry;
  singleVaneSolid: THREE.BufferGeometry;
  compassOuterSolid: THREE.BufferGeometry;
  compassMidSolid: THREE.BufferGeometry;
  compassInnerSolid: THREE.BufferGeometry;
  coreGlow: THREE.BufferGeometry;
  stormWisps: THREE.BufferGeometry;
}

interface TempestMinaretRig {
  root: THREE.Group;
  vanesPivot: THREE.Group;
  vaneArmPivots: THREE.Group[];
  compassOuterPivot: THREE.Group;
  compassMidPivot: THREE.Group;
  compassInnerPivot: THREE.Group;
  corePivot: THREE.Group;
  stormWispMesh: THREE.Mesh;
  louverGlowMat: THREE.MeshBasicMaterial;
  coreGlowMat: THREE.MeshBasicMaterial;
  stormWispMat: THREE.ShaderMaterial;
}

function buildTempestMinaretGeos(): TempestMinaretGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const louverGlowParts: THREE.BufferGeometry[] = [];
  const singleVaneParts: THREE.BufferGeometry[] = [];
  const outerRingParts: THREE.BufferGeometry[] = [];
  const midRingParts: THREE.BufferGeometry[] = [];
  const innerRingParts: THREE.BufferGeometry[] = [];
  const coreGlowParts: THREE.BufferGeometry[] = [];

  const octOffset = Math.PI / 8;

  // --- A. Stepped Octagonal Storm-Slate & Granite Minaret Plinth (y = 0.00..0.68m) ---
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.42 },
        { y: 0.04, rx: 1.43 },
        { y: 0.3, rx: 1.36 },
        { y: 0.34, rx: 1.28 },
      ],
      8,
      { angleOffset: octOffset },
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
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.24, 0.31],
        [1.34, 0.32],
        [1.32, 0.355],
        [1.22, 0.355],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.dragonBronze,
  );
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.34, rx: 1.12 },
        { y: 0.38, rx: 1.1 },
        { y: 0.64, rx: 1.02 },
        { y: 0.68, rx: 0.94 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.stormSlateMid,
  );
  // Verdigris copper skirt collar
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.74, 0.66],
        [0.98, 0.66],
        [0.9, 0.74],
        [0.72, 0.74],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.minaretCopper,
  );

  // Front (+Z) storm-slate access steps (flush minY = 0.0000)
  const mSteps: readonly [number, number, number, number, number][] = [
    [1.14, 0.22, 0.44, 0.0, 1.2],
    [0.96, 0.22, 0.38, 0.22, 1.04],
    [0.82, 0.24, 0.32, 0.44, 0.9],
  ];
  for (let i = 0; i < mSteps.length; i++) {
    const [w, h, d, yB, zP] = mSteps[i];
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w, h, d, 0.028),
      i === 0 ? TONE.stormSlateDark : TONE.stormSlateMid,
      0,
      yB,
      zP,
      0,
      0,
      0,
      1,
      1,
      1,
      i === 0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w * 0.9, 0.024, 0.055, 0.008),
      TONE.antiqueBrass,
      0,
      yB + h - 0.022,
      zP + d * 0.46,
    );
  }

  // 8 Bolted bronze anchor spurs around the lower plinth
  for (let i = 0; i < 8; i++) {
    const a = octOffset + (i / 8) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.16, 0.56, 0.26, 0.032, { topTaperX: 0.72, topTaperZ: 0.64 }),
      TONE.dragonBronze,
      sa * 1.08,
      0.34,
      ca * 1.08,
      0,
      a,
      0,
    );
  }

  // --- B. Tapered Octagonal Storm-Slate Minaret Shaft (y = 0.68..3.45m) ---
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.68, rx: 0.74 },
        { y: 1.1, rx: 0.68 },
        { y: 1.75, rx: 0.62 },
        { y: 2.4, rx: 0.56 },
        { y: 3.04, rx: 0.52 },
        { y: 3.45, rx: 0.44 },
        { y: 3.56, rx: 0.28 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.stormSlateMid,
  );
  // 4 Riveted antique-bronze & verdigris-copper shaft collars
  const bandY = [1.08, 1.74, 2.38, 2.98];
  const bandR = [0.7, 0.64, 0.58, 0.54];
  for (let b = 0; b < bandY.length; b++) {
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [bandR[b] - 0.02, bandY[b] - 0.06],
          [bandR[b] + 0.055, bandY[b] - 0.05],
          [bandR[b] + 0.055, bandY[b] + 0.05],
          [bandR[b] - 0.02, bandY[b] + 0.06],
        ],
        8,
        { angleOffset: octOffset },
      ),
      b % 2 === 0 ? TONE.dragonBronze : TONE.minaretCopper,
    );
    // 8 Brass rivets per collar
    for (let r = 0; r < 8; r++) {
      const a = octOffset + (r / 8) * TAU;
      placeTonePart(
        solidParts,
        buildRawFacetedGem(0.026, 0.024, 0.024, 6),
        TONE.antiqueBrass,
        Math.sin(a) * (bandR[b] + 0.052),
        bandY[b],
        Math.cos(a) * (bandR[b] + 0.052),
      );
    }
  }
  // 8 Vertical bronze lightning-conductor ribs running cleanly up the octagonal shaft corners
  for (let i = 0; i < 8; i++) {
    const a = octOffset + (i / 8) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ribPts: [number, number, number][] = [
      [sa * 0.77, 0.72, ca * 0.77],
      [sa * 0.66, 1.75, ca * 0.66],
      [sa * 0.56, 2.96, ca * 0.56],
      [sa * 0.48, 3.44, ca * 0.48],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(ribPts, [0.028, 0.026, 0.024, 0.022], [0.032, 0.03, 0.028, 0.024], {
        capEnds: true,
        bevelRatio: 0.28,
      }),
      TONE.antiqueBrass,
    );
  }
  // 4 Arched copper louver vents on cardinal faces (0/90/180/270 deg, y = 1.24..2.20m)
  for (let i = 0; i < 4; i++) {
    const a = (i * 90) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ventR = 0.62;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.32, 0.96, 0.1, 0.024, { topTaperX: 0.84 }),
      TONE.minaretCopper,
      sa * ventR,
      1.24,
      ca * ventR,
      0,
      a,
      0,
    );
    // 4 Slanted bronze louver slats
    for (let sl = 0; sl < 4; sl++) {
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.24, 0.045, 0.09, 0.008),
        TONE.dragonBronze,
        sa * (ventR + 0.032),
        1.38 + sl * 0.19,
        ca * (ventR + 0.032),
        0.35,
        a,
        0,
      );
    }
    // Recessed cobalt-gold beacon glow behind louver vents
    placeLuminousPart(
      louverGlowParts,
      buildRawChamferedBlock(0.2, 0.82, 0.035, 0.01),
      [0.48, 0.82, 0.9],
      [0.2, 0.54, 0.86],
      sa * (ventR + 0.022),
      1.3,
      ca * (ventR + 0.022),
      0,
      a,
      0,
    );
  }

  // --- C. Cantilevered Bronze Gallery Balcony (y = 2.95..3.48m, R = 1.18m) ---
  // 4 Swept bronze corbel brackets STRICTLY at cardinal azimuths (0/90/180/270 deg)
  for (let i = 0; i < 4; i++) {
    const a = (i * 90) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const corbelPts: [number, number, number][] = [
      [sa * 0.54, 2.46, ca * 0.54],
      [sa * 0.72, 2.74, ca * 0.72],
      [sa * 0.94, 2.96, ca * 0.94],
      [sa * 1.12, 3.07, ca * 1.12],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(corbelPts, [0.065, 0.06, 0.055, 0.05], [0.075, 0.07, 0.065, 0.055], {
        capEnds: true,
        bevelRatio: 0.3,
      }),
      TONE.dragonBronze,
    );
  }
  // Cantilevered octagonal gallery deck (y = 3.05..3.20m, R = 1.18m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.48, 3.05],
        [1.16, 3.08],
        [1.2, 3.16],
        [1.18, 3.21],
        [0.48, 3.21],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.dragonBronze,
  );
  // Verdigris copper gallery floor rim inlay
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.52, 3.2],
        [1.12, 3.2],
        [1.12, 3.23],
        [0.52, 3.23],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.minaretCopper,
  );
  // Octagonal balustrade upper & mid rails (R = 1.16m, y = 3.34m & 3.48m)
  placeTonePart(
    solidParts,
    buildRawFacetedRing(1.16, 0.03, 6, 16, 1.0),
    TONE.antiqueBrass,
    0,
    3.47,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(1.16, 0.02, 6, 16, 1.0),
    TONE.dragonBronze,
    0,
    3.33,
    0,
  );
  // 8 Balustrade posts (at 0/45/90/.../315 deg): diagonal 45/135/225/315 posts extend cleanly up to y = 3.66m as storm-vane masts!
  for (let i = 0; i < 8; i++) {
    const a = (i * 45) * DEG;
    const isDiagonalMast = i % 2 === 1;
    const topY = isDiagonalMast ? 3.66 : 3.5;
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 3.2, rx: 0.044 },
          { y: 3.47, rx: 0.036 },
          { y: topY, rx: isDiagonalMast ? 0.024 : 0.044 },
        ],
        6,
      ),
      isDiagonalMast ? TONE.skyGold : TONE.dragonBronze,
      Math.sin(a) * 1.15,
      0,
      Math.cos(a) * 1.15,
    );
  }
  // Upper magnetic emitter socket crown atop shaft (y = 3.44..3.58m, cleanly clear below outer compass ring bottom at 3.604m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 3.44, rx: 0.44 },
        { y: 3.52, rx: 0.32 },
        { y: 3.58, rx: 0.22 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.minaretCopper,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.32, 0.024, 6, 16),
    TONE.skyGold,
    0,
    3.52,
    0,
  );

  // --- D. Sculpted Single Storm-Vane Arrow (centered strictly at (0, 0, 0) for each diagonal mast pivot at y = 3.66m) ---
  // Tapered gilded vane shaft along local Z (-0.24..+0.24m)
  placeTonePart(
    singleVaneParts,
    buildRawTurnedLoft(
      [
        { y: -0.24, rx: 0.014 },
        { y: 0.0, rx: 0.022 },
        { y: 0.22, rx: 0.014 },
      ],
      6,
    ),
    TONE.skyGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Central pivot collar hub
  placeTonePart(
    singleVaneParts,
    buildRawFacetedGem(0.036, 0.045, 0.045, 6),
    TONE.dragonBronze,
  );
  // Swept gilded arrowhead pointer (+Z)
  placeTonePart(
    singleVaneParts,
    buildRawTaperedSpire(0.048, 0.018, 0.14, 4),
    TONE.skyGold,
    0,
    0,
    0.16,
    Math.PI * 0.5,
    0,
    0,
  );
  // Swept verdigris-copper feathered tail fin (-Z)
  placeTonePart(
    singleVaneParts,
    buildRawChamferedBlock(0.024, 0.14, 0.18, 0.008, { topTaperZ: 0.72, bottomTaperZ: 0.85 }),
    TONE.minaretCopper,
    0,
    -0.07,
    -0.19,
  );
  placeTonePart(
    singleVaneParts,
    buildRawChamferedBlock(0.03, 0.028, 0.2, 0.006),
    TONE.antiqueBrass,
    0,
    -0.014,
    -0.19,
  );

  // --- E. Triple-Ring Magnetic Compass Beacon Crown (all centered strictly at (0, 0, 0) for (0, 4.42, 0) pivots!) ---
  // Outer Ring: R = 0.78m, minorR = 0.036m (outer edge 0.816m -> y = 3.604..5.236m!)
  placeTonePart(
    outerRingParts,
    buildRawFacetedRing(0.78, 0.036, 8, 28, 1.15),
    TONE.dragonBronze,
  );
  placeTonePart(
    outerRingParts,
    buildRawFacetedRing(0.78, 0.016, 6, 28, 2.2),
    TONE.skyGold,
  );
  // 4 Cardinal compass pointer spikes on the outer ring exterior (total height ~5.25m)
  for (let i = 0; i < 4; i++) {
    const a = (i * 90) * DEG;
    placeTonePart(
      outerRingParts,
      buildRawTaperedSpire(0.034, 0.024, 0.09, 4),
      TONE.skyGold,
      Math.sin(a) * 0.79,
      0,
      Math.cos(a) * 0.79,
      Math.PI * 0.5,
      a,
      0,
    );
  }

  // Middle Ring: R = 0.58m, minorR = 0.032m (>= 13cm radial gap to outer ring!)
  placeTonePart(
    midRingParts,
    buildRawFacetedRing(0.58, 0.032, 8, 24, 1.1),
    TONE.minaretCopper,
  );
  placeTonePart(
    midRingParts,
    buildRawFacetedRing(0.58, 0.014, 6, 24, 2.0),
    TONE.antiqueBrass,
  );
  for (let i = 0; i < 4; i++) {
    const a = (45 + i * 90) * DEG;
    placeTonePart(
      midRingParts,
      buildRawFacetedGem(0.032, 0.044, 0.044, 6),
      TONE.skyGold,
      Math.sin(a) * 0.58,
      0,
      Math.cos(a) * 0.58,
    );
  }

  // Inner Ring: R = 0.38m, minorR = 0.028m (>= 14cm radial gap to middle ring!)
  placeTonePart(
    innerRingParts,
    buildRawFacetedRing(0.38, 0.028, 8, 20, 1.05),
    TONE.skyGold,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * 90) * DEG;
    placeTonePart(
      innerRingParts,
      buildRawFacetedGem(0.026, 0.036, 0.036, 6),
      TONE.antiqueBrass,
      Math.sin(a) * 0.38,
      0,
      Math.cos(a) * 0.38,
    );
  }

  // Glowing Cobalt-Gold Magnetic Beacon Core (centered at (0, 0, 0), rx = 0.16, ry = 0.21 -> >= 14cm inside inner ring!)
  placeLuminousPart(
    coreGlowParts,
    buildRawFacetedGem(0.155, 0.21, 0.21, 10),
    [0.58, 0.86, 0.9],
    [0.24, 0.62, 0.88],
  );
  placeLuminousPart(
    coreGlowParts,
    buildRawFacetedRing(0.18, 0.02, 6, 16),
    [0.9, 0.76, 0.3],
    [0.78, 0.52, 0.16],
  );

  // --- F. 4 Organic Curved Cobalt-Gold Lightning Wisp Ribbons (swirling cleanly above gallery balustrade y = 3.58..5.10m, ZERO floor clipping) ---
  const wispParts: THREE.BufferGeometry[] = [];
  for (let w = 0; w < 4; w++) {
    const baseAz = (w / 4) * TAU + 0.35;
    const pts: [number, number, number][] = [];
    const segs = 22;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const y = lerp(3.58, 5.10, t);
      const a = baseAz + t * Math.PI * 1.45 + Math.sin(t * Math.PI * 2.0) * 0.16;
      const r = lerp(0.98, 0.88, t) + Math.sin(t * Math.PI) * 0.10;
      pts.push([Math.sin(a) * r, y, Math.cos(a) * r]);
    }
    wispParts.push(buildUvFlowRibbon(pts, 0.085, true, true));
  }

  return {
    minaretSolid: mergeSculptedGeos(solidParts, true, true),
    louverGlow: mergeSculptedGeos(louverGlowParts, true, false),
    singleVaneSolid: mergeSculptedGeos(singleVaneParts, true, false),
    compassOuterSolid: mergeSculptedGeos(outerRingParts, true, false),
    compassMidSolid: mergeSculptedGeos(midRingParts, true, false),
    compassInnerSolid: mergeSculptedGeos(innerRingParts, true, false),
    coreGlow: mergeSculptedGeos(coreGlowParts, true, false),
    stormWisps: mergeUvEffectGeos(wispParts),
  };
}

function instantiateTempestMinaretRig(
  geos: TempestMinaretGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): TempestMinaretRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_beacon_minaret_root`;
  root.rotation.order = 'YXZ';

  const minaretMesh = new THREE.Mesh(geos.minaretSolid, solidMat);
  minaretMesh.name = `${prefix}_tempest_minaret_solid`;
  root.add(minaretMesh);

  const louverGlowMat = createLuminousMat(
    `${prefix}_tempest_louver_glow_mat`,
    0.58,
    1.36,
    1.73,
    TEMPEST_LOUVER_MAX_HDR,
    matsOut,
  );
  const louverGlowMesh = new THREE.Mesh(geos.louverGlow, louverGlowMat);
  louverGlowMesh.name = `${prefix}_tempest_louver_glow`;
  root.add(louverGlowMesh);

  // 4 Offset Storm-Vanes on cantilevered balcony (y = 3.66m, 45/135/225/315 deg, explicit 'ZYX' Euler order)
  const vanesPivot = new THREE.Group();
  vanesPivot.name = `${prefix}_tempest_storm_vanes_pivot`;
  vanesPivot.position.set(0, 3.66, 0);
  vanesPivot.rotation.order = 'YXZ';

  const vaneArmPivots: THREE.Group[] = [];
  for (let i = 0; i < STORM_VANE_AZIMUTHS.length; i++) {
    const az = STORM_VANE_AZIMUTHS[i];
    const arm = new THREE.Group();
    arm.name = `${prefix}_tempest_storm_vane_arm_${i}`;
    arm.position.set(Math.sin(az) * 1.15, 0, Math.cos(az) * 1.15);
    arm.rotation.order = 'ZYX';

    const vaneMesh = new THREE.Mesh(geos.singleVaneSolid, solidMat);
    vaneMesh.name = `${prefix}_tempest_storm_vane_mesh_${i}`;
    arm.add(vaneMesh);

    vanesPivot.add(arm);
    vaneArmPivots.push(arm);
  }
  root.add(vanesPivot);

  // Triple-Ring Magnetic Compass Beacon Crown (all 3 centered strictly at (0, 4.42, 0))
  const compassOuterPivot = new THREE.Group();
  compassOuterPivot.name = `${prefix}_tempest_compass_outer_pivot`;
  compassOuterPivot.position.set(0, 4.42, 0);
  compassOuterPivot.rotation.order = 'YXZ';
  const outerMesh = new THREE.Mesh(geos.compassOuterSolid, solidMat);
  outerMesh.name = `${prefix}_tempest_compass_outer_ring`;
  compassOuterPivot.add(outerMesh);
  root.add(compassOuterPivot);

  const compassMidPivot = new THREE.Group();
  compassMidPivot.name = `${prefix}_tempest_compass_mid_pivot`;
  compassMidPivot.position.set(0, 4.42, 0);
  compassMidPivot.rotation.order = 'YXZ';
  const midMesh = new THREE.Mesh(geos.compassMidSolid, solidMat);
  midMesh.name = `${prefix}_tempest_compass_mid_ring`;
  compassMidPivot.add(midMesh);
  root.add(compassMidPivot);

  const compassInnerPivot = new THREE.Group();
  compassInnerPivot.name = `${prefix}_tempest_compass_inner_pivot`;
  compassInnerPivot.position.set(0, 4.42, 0);
  compassInnerPivot.rotation.order = 'YXZ';
  const innerMesh = new THREE.Mesh(geos.compassInnerSolid, solidMat);
  innerMesh.name = `${prefix}_tempest_compass_inner_ring`;
  compassInnerPivot.add(innerMesh);
  root.add(compassInnerPivot);

  const corePivot = new THREE.Group();
  corePivot.name = `${prefix}_tempest_magnetic_core_pivot`;
  corePivot.position.set(0, 4.42, 0);
  corePivot.rotation.order = 'YXZ';
  const coreGlowMat = createLuminousMat(
    `${prefix}_tempest_magnetic_core_mat`,
    0.84,
    1.54,
    1.75,
    TEMPEST_CORE_MAX_HDR,
    matsOut,
  );
  const coreMesh = new THREE.Mesh(geos.coreGlow, coreGlowMat);
  coreMesh.name = `${prefix}_tempest_magnetic_core_mesh`;
  corePivot.add(coreMesh);
  root.add(corePivot);

  // Organic curved cobalt-gold lightning wisps
  const stormWispMat = new THREE.ShaderMaterial({
    vertexShader: CELESTIAL_SPIRE_UV_NORMAL_VERT,
    fragmentShader: TEMPEST_BEACON_WISP_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uLit: { value: 1 },
      uCobaltArc: { value: makeClampedColor(0.36, 1.18, 1.75, TEMPEST_WISP_MAX_HDR) },
      uSkyGold: { value: makeClampedColor(1.74, 1.38, 0.56, TEMPEST_WISP_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  stormWispMat.name = `${prefix}_tempest_storm_wisp_mat`;
  matsOut.push(stormWispMat);

  const stormWispMesh = new THREE.Mesh(geos.stormWisps, stormWispMat);
  stormWispMesh.name = `${prefix}_tempest_storm_wisps`;
  root.add(stormWispMesh);

  return {
    root,
    vanesPivot,
    vaneArmPivots,
    compassOuterPivot,
    compassMidPivot,
    compassInnerPivot,
    corePivot,
    stormWispMesh,
    louverGlowMat,
    coreGlowMat,
    stormWispMat,
  };
}

function animateTempestMinaretRig(
  rig: TempestMinaretRig,
  time: number,
  litFactor: number,
  phase: number,
): void {
  const k = clamp(litFactor, 0, 1);
  const pulse = 0.5 + 0.5 * Math.sin(time * (2.0 + 1.8 * k) + phase);

  // Counter-rotating triple magnetic compass beacon rings (centered at (0, 4.42, 0))
  rig.compassOuterPivot.rotation.set(
    0.96 + Math.sin(time * lerp(0.5, 1.25, k) + phase) * 0.24,
    time * lerp(0.45, 1.35, k) + phase,
    Math.cos(time * lerp(0.42, 1.05, k) + phase) * 0.18,
  );
  rig.compassMidPivot.rotation.set(
    -0.88 + Math.cos(time * lerp(0.65, 1.55, k) + phase) * 0.28,
    -time * lerp(0.72, 1.92, k) - phase,
    0.45 + Math.sin(time * lerp(0.55, 1.3, k) + phase) * 0.2,
  );
  rig.compassInnerPivot.rotation.set(
    0.55 + Math.sin(time * lerp(0.85, 2.05, k) + phase) * 0.32,
    time * lerp(1.05, 2.55, k) + phase * 1.4,
    -time * lerp(0.6, 1.5, k),
  );

  // Magnetic core spin & energetic pulse
  rig.corePivot.rotation.set(
    Math.sin(time * 1.4 + phase) * 0.22,
    -time * lerp(0.8, 2.2, k) + phase,
    Math.cos(time * 1.1 + phase) * 0.18,
  );
  const cSc = lerp(0.88, 1.04, k) + pulse * lerp(0.02, 0.08, k);
  rig.corePivot.scale.set(cSc, cSc, cSc);

  // 4 Offset storm-vanes weathercocking cleanly above diagonal gallery corners (explicit 'ZYX')
  for (let i = 0; i < rig.vaneArmPivots.length; i++) {
    const arm = rig.vaneArmPivots[i];
    const gust = Math.sin(time * lerp(1.2, 2.7, k) + phase + i * 1.25);
    const flutter = Math.sin(time * lerp(2.4, 5.2, k) + phase + i * 2.1);
    arm.rotation.set(
      flutter * lerp(0.02, 0.06, k),
      STORM_VANE_AZIMUTHS[i] + 0.55 + gust * lerp(0.24, 0.62, k),
      flutter * lerp(0.015, 0.045, k),
      'ZYX',
    );
  }

  rig.stormWispMesh.rotation.set(0, time * lerp(0.42, 1.24, k) + phase, 0);

  setClampedRGB(
    rig.louverGlowMat.color,
    lerp(0.28, 0.62, k) + pulse * 0.05 * k,
    lerp(0.62, 1.38, k) + pulse * 0.06 * k,
    lerp(0.92, 1.72, k),
    TEMPEST_LOUVER_MAX_HDR,
  );
  setClampedRGB(
    rig.coreGlowMat.color,
    lerp(0.46, 0.88, k) + pulse * 0.06 * k,
    lerp(0.84, 1.56, k) + pulse * 0.06 * k,
    lerp(1.06, 1.74, k),
    TEMPEST_CORE_MAX_HDR,
  );

  rig.stormWispMat.uniforms.uTime.value = time;
  rig.stormWispMat.uniforms.uLit.value = k;
  setClampedRGB(
    rig.stormWispMat.uniforms.uCobaltArc.value as THREE.Color,
    lerp(0.22, 0.4, k),
    lerp(0.66, 1.24, k),
    lerp(1.02, 1.75, k),
    TEMPEST_WISP_MAX_HDR,
  );
  setClampedRGB(
    rig.stormWispMat.uniforms.uSkyGold.value as THREE.Color,
    lerp(0.96, 1.74, k),
    lerp(0.74, 1.4, k),
    lerp(0.26, 0.58, k),
    TEMPEST_WISP_MAX_HDR,
  );
}

// ============================================================================
// 11. Spire 4: Nightlord Eclipse Belfry (`nightlord_eclipse_belfry`)
//     Dusk Sanctum — Nightlord Dusk Resonance (~3.1m W x 5.15m H, minY = 0.0000)
// ============================================================================

interface NightlordBelfryGeos {
  belfrySolid: THREE.BufferGeometry;
  fissuresGlow: THREE.BufferGeometry;
  eclipseBellSolid: THREE.BufferGeometry;
  eclipseBellRunesGlow: THREE.BufferGeometry;
  eclipseClapperSolid: THREE.BufferGeometry;
  crescentCoronaSolid: THREE.BufferGeometry;
  crescentCoronaGlow: THREE.BufferGeometry;
  shardsSolid: THREE.BufferGeometry;
  shardsGlow: THREE.BufferGeometry;
  mistVeil: THREE.BufferGeometry;
}

interface NightlordBelfryRig {
  root: THREE.Group;
  eclipseBellPivot: THREE.Group;
  eclipseClapperPivot: THREE.Group;
  crescentCoronaPivot: THREE.Group;
  shardsPivot: THREE.Group;
  mistVeilMesh: THREE.Mesh;
  fissuresGlowMat: THREE.MeshBasicMaterial;
  bellRunesGlowMat: THREE.MeshBasicMaterial;
  coronaGlowMat: THREE.MeshBasicMaterial;
  shardsGlowMat: THREE.MeshBasicMaterial;
  mistVeilMat: THREE.ShaderMaterial;
}

function buildNightlordBelfryGeos(): NightlordBelfryGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const fissureParts: THREE.BufferGeometry[] = [];
  const bellSolidParts: THREE.BufferGeometry[] = [];
  const bellRuneParts: THREE.BufferGeometry[] = [];
  const clapperSolidParts: THREE.BufferGeometry[] = [];
  const coronaSolidParts: THREE.BufferGeometry[] = [];
  const coronaGlowParts: THREE.BufferGeometry[] = [];
  const shardsSolidParts: THREE.BufferGeometry[] = [];
  const shardsGlowParts: THREE.BufferGeometry[] = [];

  const octOffset = Math.PI / 8;

  // --- A. 3-Tier Chamfered Volcanic Basalt & Obsidian Belfry Dais (y = 0.00..0.68m) ---
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.54 },
        { y: 0.04, rx: 1.55 },
        { y: 0.21, rx: 1.49 },
        { y: 0.24, rx: 1.42 },
      ],
      8,
      { angleOffset: octOffset },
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
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.38, 0.21],
        [1.47, 0.22],
        [1.45, 0.255],
        [1.36, 0.255],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.darkGold,
  );
  // Tier 2
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.24, rx: 1.32 },
        { y: 0.28, rx: 1.3 },
        { y: 0.43, rx: 1.24 },
        { y: 0.46, rx: 1.18 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.basaltMid,
  );
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.14, 0.43],
        [1.23, 0.44],
        [1.21, 0.475],
        [1.12, 0.475],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.eclipseGold,
  );
  // Tier 3
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.46, rx: 1.08 },
        { y: 0.5, rx: 1.06 },
        { y: 0.65, rx: 1.0 },
        { y: 0.68, rx: 0.94 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.obsidianPitch,
  );
  // Inlaid burnished-gold eclipse floor ring & subtle violet volcanic fissure seams on dais top
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.76, 0.026, 6, 20, 0.55),
    TONE.eclipseGold,
    0,
    0.688,
    0,
  );
  placeLuminousPart(
    fissureParts,
    buildRawFacetedRing(0.62, 0.018, 6, 20, 0.55),
    [0.78, 0.42, 0.9],
    [0.52, 0.2, 0.84],
    0,
    0.688,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * 90) * DEG;
    placeLuminousPart(
      fissureParts,
      buildRawChamferedBlock(0.032, 0.018, 0.52, 0.006),
      [0.82, 0.46, 0.9],
      [0.5, 0.18, 0.84],
      Math.sin(a) * 0.52,
      0.678,
      Math.cos(a) * 0.52,
      0,
      a,
      0,
    );
  }

  // Front (+Z) volcanic basalt entry steps (flush minY = 0.0000)
  const bSteps: readonly [number, number, number, number, number][] = [
    [1.24, 0.22, 0.46, 0.0, 1.3],
    [1.06, 0.22, 0.38, 0.22, 1.14],
    [0.9, 0.24, 0.32, 0.44, 0.98],
  ];
  for (let i = 0; i < bSteps.length; i++) {
    const [w, h, d, yB, zP] = bSteps[i];
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w, h, d, 0.03),
      i === 0 ? TONE.volcanicBasalt : TONE.basaltMid,
      0,
      yB,
      zP,
      0,
      0,
      0,
      1,
      1,
      1,
      i === 0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w * 0.88, 0.022, 0.05, 0.008),
      TONE.eclipseGold,
      0,
      yB + h - 0.02,
      zP + d * 0.46,
    );
  }

  // --- B. 4 Soaring Gothic Obsidian Buttresses (45/135/225/315 deg, R_base = 1.32m, R_inner >= 0.96m, y = 0.64..5.15m) ---
  for (let i = 0; i < 4; i++) {
    const a = (45 + i * 90) * DEG;
    const sa = Math.sin(a);
    const ca = Math.cos(a);

    // Anchored obsidian buttress pier at R = 1.30m (y = 0.24..1.04m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.36, 0.82, 0.42, 0.055, { topTaperX: 0.82, topTaperZ: 0.78 }),
      TONE.obsidianPitch,
      sa * 1.28,
      0.24,
      ca * 1.28,
      0,
      a,
      0,
    );
    // Pier gold shoulder collar & fractured obsidian outer spur
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.11, 0.12, 0.64, 6, { leanX: sa * 0.1, leanZ: ca * 0.1 }),
      TONE.obsidianFacet,
      sa * 1.38,
      0.98,
      ca * 1.38,
      0,
      a,
      0,
    );

    // Main sweeping Gothic obsidian buttress rib (strictly keeps R_inner >= 0.98m through y = 0.70..3.42m!)
    const butPts: [number, number, number][] = [];
    const butHW: number[] = [];
    const butHT: number[] = [];
    const bSegs = 14;
    for (let s = 0; s <= bSegs; s++) {
      const t = s / bSegs;
      const y = lerp(0.86, 4.24, t);
      // Stays outside R_center >= 1.12m (inner face >= 0.98m) until t = 0.78 (y = 3.5m), then arches cleanly into apex
      let r: number;
      if (t <= 0.76) {
        const u = t / 0.76;
        r = lerp(1.3, 1.12, u) + Math.sin(u * Math.PI) * 0.08;
      } else {
        const u = (t - 0.76) / 0.24;
        r = lerp(1.12, 0.22, u * u);
      }
      butPts.push([sa * r, y, ca * r]);
      butHW.push(lerp(0.115, 0.068, t));
      butHT.push(lerp(0.135, 0.075, t));
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(butPts, butHW, butHT, { capEnds: true, bevelRatio: 0.34 }),
      TONE.obsidianPitch,
    );

    // Outer eclipse-gold Gothic ridge rib & inner amethyst-violet fissure inlay
    const goldPts: [number, number, number][] = [];
    const veinPts: [number, number, number][] = [];
    for (let s = 0; s <= bSegs; s++) {
      const t = s / bSegs;
      const y = lerp(0.92, 4.3, t);
      let r: number;
      if (t <= 0.76) {
        const u = t / 0.76;
        r = lerp(1.3, 1.12, u) + Math.sin(u * Math.PI) * 0.08;
      } else {
        const u = (t - 0.76) / 0.24;
        r = lerp(1.12, 0.22, u * u);
      }
      goldPts.push([sa * (r + 0.105), y, ca * (r + 0.105)]);
      if (s >= 1 && s <= bSegs - 2) {
        veinPts.push([sa * (r - 0.08), y, ca * (r - 0.08)]);
      }
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(goldPts, [0.036, 0.022], [0.04, 0.024], { capEnds: true, bevelRatio: 0.28 }),
      TONE.eclipseGold,
    );
    placeLuminousPart(
      fissureParts,
      buildRawSweptRib(veinPts, [0.018, 0.012], [0.018, 0.012], { capEnds: true, bevelRatio: 0.25 }),
      [0.8, 0.42, 0.9],
      [0.48, 0.18, 0.84],
    );

    // Upper Gothic horn crocket finial projecting from the buttress shoulder (y = 3.56..4.52m)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.09, 0.095, 0.88, 6, { leanX: sa * 0.14, leanZ: ca * 0.14 }),
      TONE.obsidianFacet,
      sa * 1.06,
      3.56,
      ca * 1.06,
      0,
      a,
      0,
    );
  }

  // --- C. Belfry Apex Vault & Spiked Obsidian Spire Crown (y = 3.65..5.15m) ---
  // Overhead vaulted obsidian crown boss & gilded eclipse collar (y = 3.92..4.34m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 3.66, rx: 0.13 },
        { y: 3.84, rx: 0.26 },
        { y: 4.08, rx: 0.46 },
        { y: 4.24, rx: 0.36 },
        { y: 4.38, rx: 0.22 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.obsidianPitch,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.45, 0.032, 6, 16, 1.15),
    TONE.eclipseGold,
    0,
    4.08,
    0,
  );
  // Central soaring spiked obsidian spire finial reaching y = 5.15m
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.34, rx: 0.22 },
        { y: 4.5, rx: 0.15 },
        { y: 4.82, rx: 0.075 },
        { y: 5.04, rx: 0.028 },
        { y: 5.15, rx: 0.002 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.obsidianFacet,
  );
  // 4 Secondary gilded crown spikes around the obsidian spire collar
  for (let i = 0; i < 4; i++) {
    const a = (i * 90) * DEG;
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.055, 0.055, 0.56, 5, { leanX: Math.sin(a) * 0.08, leanZ: Math.cos(a) * 0.08 }),
      TONE.eclipseGold,
      Math.sin(a) * 0.26,
      4.16,
      Math.cos(a) * 0.26,
      0,
      a,
      0,
    );
  }

  // --- D. Suspended Dark-Bronze Eclipse Bell (relative to eclipseBellPivot at (0, 3.65, 0)) ---
  placeTonePart(
    bellSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.14, rx: 0.12 },
        { y: -0.05, rx: 0.085 },
        { y: 0.02, rx: 0.07 },
      ],
      8,
    ),
    TONE.darkGold,
  );
  // Watertight flared dark-bronze eclipse bell (local y = -0.10..-0.96m, height 0.86m, mouth R = 0.36m)
  placeTonePart(
    bellSolidParts,
    buildRawCathedralBell(-0.1, -0.96, 0.2, 0.25, 0.36, 0.048, 20),
    TONE.eclipseBronze,
  );
  // Burnished gold shoulder & lip relief bands
  placeTonePart(
    bellSolidParts,
    buildRawFacetedRing(0.215, 0.02, 6, 18),
    TONE.eclipseGold,
    0,
    -0.24,
    0,
  );
  placeTonePart(
    bellSolidParts,
    buildRawFacetedRing(0.34, 0.022, 6, 20),
    TONE.eclipseGold,
    0,
    -0.86,
    0,
  );
  // Glowing violet-gold rune band around eclipse bell waist
  placeLuminousPart(
    bellRuneParts,
    buildRawFacetedRing(0.275, 0.018, 6, 20, 1.45),
    [0.86, 0.56, 0.9],
    [0.62, 0.26, 0.86],
    0,
    -0.62,
    0,
  );
  // Eclipse bell clapper (relative to eclipseClapperPivot at local (0, -0.32, 0))
  placeTonePart(
    clapperSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.52, rx: 0.02 },
        { y: -0.02, rx: 0.022 },
        { y: 0.02, rx: 0.032 },
      ],
      6,
    ),
    TONE.darkGold,
  );
  placeTonePart(
    clapperSolidParts,
    buildRawFacetedGem(0.072, 0.095, 0.11, 8),
    TONE.eclipseGold,
    0,
    -0.58,
    0,
  );

  // --- E. Rotating Golden Crescent Corona (centered strictly at (0, 0, 0) for crescentCoronaPivot at (0, 2.78, 0), R = 0.78m) ---
  // Twin opposing sculpted gilded crescent horn arcs + delicate gold filigree ring (outer reach <= 0.82m -> >= 14cm inside R_inner >= 0.96m buttresses!)
  placeTonePart(
    coronaSolidParts,
    buildRawHorizontalCrescentArc(0.76, -0.78 * Math.PI, 0.18 * Math.PI, 16, 0.056, 0.032),
    TONE.eclipseGold,
  );
  placeTonePart(
    coronaSolidParts,
    buildRawHorizontalCrescentArc(0.76, 0.22 * Math.PI, 1.18 * Math.PI, 16, 0.044, 0.026),
    TONE.darkGold,
  );
  placeTonePart(
    coronaSolidParts,
    buildRawFacetedRing(0.72, 0.014, 6, 28, 0.9),
    TONE.amethystMetal,
  );
  // Luminous inner crescent dusk halo rim & star finials
  placeLuminousPart(
    coronaGlowParts,
    buildRawHorizontalCrescentArc(0.74, -0.72 * Math.PI, 0.12 * Math.PI, 14, 0.026, 0.022),
    [0.9, 0.74, 0.34],
    [0.78, 0.46, 0.88],
    0,
    0.015,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * 90 + 25) * DEG;
    placeLuminousPart(
      coronaGlowParts,
      buildRawFacetedGem(0.038, 0.068, 0.068, 6),
      [0.9, 0.76, 0.36],
      [0.74, 0.42, 0.9],
      Math.cos(a) * 0.76,
      0.01,
      Math.sin(a) * 0.76,
    );
  }

  // --- F. 8 Orbiting Fractured Obsidian Shards (centered at (0, 0, 0) for shardsPivot at (0, 2.55, 0), R = 1.66..1.74m -> >= 10cm clear outside buttressMaxR = 1.477m!) ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.22;
    const rad = 1.66 + (i % 2) * 0.08;
    const yOff = -0.45 + ((i * 0.31) % 0.92);
    const sx = Math.sin(a) * rad;
    const sz = Math.cos(a) * rad;
    const hTop = 0.2 + (i % 3) * 0.06;
    const hBot = 0.14 + ((i + 1) % 2) * 0.05;
    placeTonePart(
      shardsSolidParts,
      buildRawFacetedGem(0.068, hTop, hBot, 6),
      i % 2 === 0 ? TONE.obsidianPitch : TONE.obsidianFacet,
      sx,
      yOff,
      sz,
      0.18 * (i % 2 === 0 ? 1 : -1),
      a,
      0.14,
    );
    // Subtle luminous violet-gold core seam ring around each orbiting shard
    placeLuminousPart(
      shardsGlowParts,
      buildRawFacetedRing(0.064, 0.012, 5, 10, 1.3),
      [0.84, 0.48, 0.9],
      [0.54, 0.2, 0.86],
      sx,
      yOff,
      sz,
      0.18 * (i % 2 === 0 ? 1 : -1),
      a,
      0.14,
    );
  }

  // --- G. Ultra-Sheer Inner Violet Mist Veil (r <= 0.66m <= 0.68m, strictly inside R_inner >= 0.96m obsidian buttress cage!) ---
  const mistVeil = buildUvRevolveShell(
    [
      { y: 0.72, r: 0.66 },
      { y: 1.35, r: 0.65, twist: 0.14 },
      { y: 2.05, r: 0.62, twist: 0.28 },
      { y: 2.72, r: 0.57, twist: 0.42 },
      { y: 3.3, r: 0.48, twist: 0.56 },
    ],
    24,
  );

  return {
    belfrySolid: mergeSculptedGeos(solidParts, true, true),
    fissuresGlow: mergeSculptedGeos(fissureParts, true, false),
    eclipseBellSolid: mergeSculptedGeos(bellSolidParts, true, false),
    eclipseBellRunesGlow: mergeSculptedGeos(bellRuneParts, true, false),
    eclipseClapperSolid: mergeSculptedGeos(clapperSolidParts, true, false),
    crescentCoronaSolid: mergeSculptedGeos(coronaSolidParts, true, false),
    crescentCoronaGlow: mergeSculptedGeos(coronaGlowParts, true, false),
    shardsSolid: mergeSculptedGeos(shardsSolidParts, true, false),
    shardsGlow: mergeSculptedGeos(shardsGlowParts, true, false),
    mistVeil,
  };
}

function instantiateNightlordBelfryRig(
  geos: NightlordBelfryGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): NightlordBelfryRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_eclipse_belfry_root`;
  root.rotation.order = 'YXZ';

  const belfryMesh = new THREE.Mesh(geos.belfrySolid, solidMat);
  belfryMesh.name = `${prefix}_nightlord_belfry_solid`;
  root.add(belfryMesh);

  const fissuresGlowMat = createLuminousMat(
    `${prefix}_nightlord_fissures_glow_mat`,
    1.28,
    0.58,
    1.74,
    NIGHTLORD_FISSURE_MAX_HDR,
    matsOut,
  );
  const fissuresMesh = new THREE.Mesh(geos.fissuresGlow, fissuresGlowMat);
  fissuresMesh.name = `${prefix}_nightlord_fissures_glow`;
  root.add(fissuresMesh);

  // Suspended Dark-Bronze Eclipse Bell (pivot at (0, 3.65, 0), explicit 'ZYX' Euler order)
  const eclipseBellPivot = new THREE.Group();
  eclipseBellPivot.name = `${prefix}_nightlord_eclipse_bell_pivot`;
  eclipseBellPivot.position.set(0, 3.65, 0);
  eclipseBellPivot.rotation.order = 'ZYX';

  const bellSolidMesh = new THREE.Mesh(geos.eclipseBellSolid, solidMat);
  bellSolidMesh.name = `${prefix}_nightlord_eclipse_bell_solid`;
  eclipseBellPivot.add(bellSolidMesh);

  const bellRunesGlowMat = createLuminousMat(
    `${prefix}_nightlord_bell_runes_mat`,
    1.42,
    0.72,
    1.76,
    NIGHTLORD_BELL_RUNE_MAX_HDR,
    matsOut,
  );
  const bellRunesMesh = new THREE.Mesh(geos.eclipseBellRunesGlow, bellRunesGlowMat);
  bellRunesMesh.name = `${prefix}_nightlord_bell_runes_glow`;
  eclipseBellPivot.add(bellRunesMesh);

  const eclipseClapperPivot = new THREE.Group();
  eclipseClapperPivot.name = `${prefix}_nightlord_eclipse_clapper_pivot`;
  eclipseClapperPivot.position.set(0, -0.32, 0);
  eclipseClapperPivot.rotation.order = 'ZYX';

  const clapperMesh = new THREE.Mesh(geos.eclipseClapperSolid, solidMat);
  clapperMesh.name = `${prefix}_nightlord_eclipse_clapper_solid`;
  eclipseClapperPivot.add(clapperMesh);

  eclipseBellPivot.add(eclipseClapperPivot);
  root.add(eclipseBellPivot);

  // Rotating Golden Crescent Corona centered strictly at (0, 2.78, 0)
  const crescentCoronaPivot = new THREE.Group();
  crescentCoronaPivot.name = `${prefix}_nightlord_crescent_corona_pivot`;
  crescentCoronaPivot.position.set(0, 2.78, 0);
  crescentCoronaPivot.rotation.order = 'YXZ';

  const coronaSolidMesh = new THREE.Mesh(geos.crescentCoronaSolid, solidMat);
  coronaSolidMesh.name = `${prefix}_nightlord_crescent_corona_solid`;
  crescentCoronaPivot.add(coronaSolidMesh);

  const coronaGlowMat = createLuminousMat(
    `${prefix}_nightlord_crescent_corona_glow_mat`,
    1.76,
    1.36,
    0.66,
    NIGHTLORD_CORONA_MAX_HDR,
    matsOut,
  );
  const coronaGlowMesh = new THREE.Mesh(geos.crescentCoronaGlow, coronaGlowMat);
  coronaGlowMesh.name = `${prefix}_nightlord_crescent_corona_glow`;
  crescentCoronaPivot.add(coronaGlowMesh);
  root.add(crescentCoronaPivot);

  // Orbiting Fractured Obsidian Shards centered at (0, 2.55, 0)
  const shardsPivot = new THREE.Group();
  shardsPivot.name = `${prefix}_nightlord_obsidian_shards_pivot`;
  shardsPivot.position.set(0, 2.55, 0);
  shardsPivot.rotation.order = 'YXZ';

  const shardsSolidMesh = new THREE.Mesh(geos.shardsSolid, solidMat);
  shardsSolidMesh.name = `${prefix}_nightlord_obsidian_shards_solid`;
  shardsPivot.add(shardsSolidMesh);

  const shardsGlowMat = createLuminousMat(
    `${prefix}_nightlord_obsidian_shards_glow_mat`,
    1.36,
    0.66,
    1.76,
    NIGHTLORD_SHARD_MAX_HDR,
    matsOut,
  );
  const shardsGlowMesh = new THREE.Mesh(geos.shardsGlow, shardsGlowMat);
  shardsGlowMesh.name = `${prefix}_nightlord_obsidian_shards_glow`;
  shardsPivot.add(shardsGlowMesh);
  root.add(shardsPivot);

  // Ultra-Sheer Inner Violet Mist Veil (r = 0.66m <= 0.68m, cleanly inside R_inner >= 0.96m cage)
  const mistVeilMat = new THREE.ShaderMaterial({
    vertexShader: CELESTIAL_SPIRE_UV_NORMAL_VERT,
    fragmentShader: NIGHTLORD_BELFRY_MIST_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uLit: { value: 1 },
      uVelvetCore: { value: makeClampedColor(0.46, 0.16, 0.86, NIGHTLORD_MIST_MAX_HDR) },
      uPaleViolet: { value: makeClampedColor(1.22, 0.68, 1.76, NIGHTLORD_MIST_MAX_HDR) },
      uEclipseGold: { value: makeClampedColor(1.74, 1.32, 0.58, NIGHTLORD_MIST_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mistVeilMat.name = `${prefix}_nightlord_mist_veil_mat`;
  matsOut.push(mistVeilMat);

  const mistVeilMesh = new THREE.Mesh(geos.mistVeil, mistVeilMat);
  mistVeilMesh.name = `${prefix}_nightlord_inner_mist_veil`;
  root.add(mistVeilMesh);

  return {
    root,
    eclipseBellPivot,
    eclipseClapperPivot,
    crescentCoronaPivot,
    shardsPivot,
    mistVeilMesh,
    fissuresGlowMat,
    bellRunesGlowMat,
    coronaGlowMat,
    shardsGlowMat,
    mistVeilMat,
  };
}

function animateNightlordBelfryRig(
  rig: NightlordBelfryRig,
  time: number,
  litFactor: number,
  phase: number,
): void {
  const k = clamp(litFactor, 0, 1);
  const pulse = 0.5 + 0.5 * Math.sin(time * (1.35 + 1.15 * k) + phase);

  // Solemn weighted eclipse bell swing (explicit 'ZYX' Euler order)
  const bellFreq = lerp(0.88, 1.78, k);
  const bellRoll = Math.sin(time * bellFreq + phase) * lerp(0.055, 0.16, k);
  const bellPitch = Math.sin(time * bellFreq * 0.6 + phase + 0.7) * lerp(0.014, 0.04, k);
  rig.eclipseBellPivot.rotation.set(bellPitch, 0, bellRoll, 'ZYX');

  const clapperRoll = Math.sin(time * bellFreq + phase - 0.68) * lerp(0.032, 0.095, k);
  rig.eclipseClapperPivot.rotation.set(bellPitch * 0.6, 0, clapperRoll, 'ZYX');

  // Counter-rotating gilded crescent dusk corona
  rig.crescentCoronaPivot.rotation.set(
    Math.sin(time * lerp(0.55, 1.15, k) + phase) * lerp(0.06, 0.16, k),
    -time * lerp(0.46, 1.28, k) - phase,
    Math.cos(time * lerp(0.45, 0.95, k) + phase) * lerp(0.05, 0.12, k),
  );

  // Orbiting fractured obsidian shards (staying cleanly outside buttresses at R = 1.34m)
  rig.shardsPivot.position.set(
    0,
    2.55 + Math.sin(time * (0.85 + 0.65 * k) + phase) * lerp(0.035, 0.11, k),
    0,
  );
  rig.shardsPivot.rotation.set(0, time * lerp(0.36, 0.98, k) + phase, 0);

  rig.mistVeilMesh.rotation.set(0, -time * lerp(0.18, 0.5, k) + phase, 0);

  setClampedRGB(
    rig.fissuresGlowMat.color,
    lerp(0.54, 1.28, k) + pulse * 0.06 * k,
    lerp(0.22, 0.58, k) + pulse * 0.04 * k,
    lerp(0.84, 1.72, k) + pulse * 0.04 * k,
    NIGHTLORD_FISSURE_MAX_HDR,
  );
  setClampedRGB(
    rig.bellRunesGlowMat.color,
    lerp(0.62, 1.44, k) + pulse * 0.06 * k,
    lerp(0.3, 0.74, k) + pulse * 0.04 * k,
    lerp(0.88, 1.75, k),
    NIGHTLORD_BELL_RUNE_MAX_HDR,
  );
  setClampedRGB(
    rig.coronaGlowMat.color,
    lerp(0.84, 1.74, k) + pulse * 0.04 * k,
    lerp(0.58, 1.36, k) + pulse * 0.04 * k,
    lerp(0.26, 0.68, k),
    NIGHTLORD_CORONA_MAX_HDR,
  );
  setClampedRGB(
    rig.shardsGlowMat.color,
    lerp(0.56, 1.38, k) + pulse * 0.06 * k,
    lerp(0.24, 0.68, k) + pulse * 0.04 * k,
    lerp(0.86, 1.75, k),
    NIGHTLORD_SHARD_MAX_HDR,
  );

  rig.mistVeilMat.uniforms.uTime.value = time;
  rig.mistVeilMat.uniforms.uLit.value = k;
  setClampedRGB(
    rig.mistVeilMat.uniforms.uPaleViolet.value as THREE.Color,
    lerp(0.66, 1.26, k),
    lerp(0.34, 0.72, k),
    lerp(1.0, 1.76, k),
    NIGHTLORD_MIST_MAX_HDR,
  );
  setClampedRGB(
    rig.mistVeilMat.uniforms.uEclipseGold.value as THREE.Color,
    lerp(0.92, 1.75, k),
    lerp(0.66, 1.34, k),
    lerp(0.28, 0.6, k),
    NIGHTLORD_MIST_MAX_HDR,
  );
}

// ============================================================================
// 12. Shared Geometry Cache & Standalone Model Factory
// ============================================================================

interface AllCelestialSpireGeos {
  solar: SolarLanternGeos;
  glacial: GlacialBellGeos;
  tempest: TempestMinaretGeos;
  nightlord: NightlordBelfryGeos;
  all: THREE.BufferGeometry[];
}

function buildAllCelestialSpireGeos(): AllCelestialSpireGeos {
  const solar = buildSolarLanternGeos();
  const glacial = buildGlacialBellGeos();
  const tempest = buildTempestMinaretGeos();
  const nightlord = buildNightlordBelfryGeos();
  const all: THREE.BufferGeometry[] = [
    solar.spireSolid,
    solar.slitNichesGlow,
    solar.sunCoreSolid,
    solar.sunCoreGlow,
    solar.lanternFlame,
    solar.embersGlow,
    glacial.shrineSolid,
    glacial.glacierVeinsGlow,
    glacial.bellSolid,
    glacial.bellRunesGlow,
    glacial.clapperSolid,
    glacial.clapperGlow,
    glacial.coldMistRing,
    tempest.minaretSolid,
    tempest.louverGlow,
    tempest.singleVaneSolid,
    tempest.compassOuterSolid,
    tempest.compassMidSolid,
    tempest.compassInnerSolid,
    tempest.coreGlow,
    tempest.stormWisps,
    nightlord.belfrySolid,
    nightlord.fissuresGlow,
    nightlord.eclipseBellSolid,
    nightlord.eclipseBellRunesGlow,
    nightlord.eclipseClapperSolid,
    nightlord.crescentCoronaSolid,
    nightlord.crescentCoronaGlow,
    nightlord.shardsSolid,
    nightlord.shardsGlow,
    nightlord.mistVeil,
  ];
  return { solar, glacial, tempest, nightlord, all };
}

function resolveInitialLit(options?: CelestialSpireModelOptions): number {
  if (!options) return 1.0;
  if (typeof options.activeBlend === 'number' && Number.isFinite(options.activeBlend)) {
    return clamp(options.activeBlend, 0, 1);
  }
  if (typeof options.lit === 'boolean') {
    return options.lit ? 1.0 : 0.0;
  }
  return 1.0;
}

export function createCelestialSpireModel(
  kind: CelestialSpireKind,
  options?: CelestialSpireModelOptions,
): CelestialSpireModelHandle {
  const idx = resolveKindIndex(kind);
  const resolvedKind: CelestialSpireKind =
    idx >= 0 ? CELESTIAL_SPIRE_KINDS[idx] : 'solar_lantern_spire';

  const group = new THREE.Group();
  group.name = `celestial_spire_standalone_${resolvedKind}`;
  group.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(
    `celestial_spire_standalone_${resolvedKind}_solid_mat`,
    materials,
  );

  let disposed = false;
  let lastTime = 0;
  const defaultLit = resolveInitialLit(options);

  if (resolvedKind === 'solar_lantern_spire') {
    const geos = buildSolarLanternGeos();
    geometries.push(
      geos.spireSolid,
      geos.slitNichesGlow,
      geos.sunCoreSolid,
      geos.sunCoreGlow,
      geos.lanternFlame,
      geos.embersGlow,
    );
    const rig = instantiateSolarLanternRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateSolarLanternRig(rig, 0, defaultLit, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, litFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeLit =
          typeof litFactor === 'number' && Number.isFinite(litFactor)
            ? clamp(litFactor, 0, 1)
            : defaultLit;
        lastTime = safeTime;
        animateSolarLanternRig(rig, safeTime, safeLit, 0);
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

  if (resolvedKind === 'glacial_bell_shrine') {
    const geos = buildGlacialBellGeos();
    geometries.push(
      geos.shrineSolid,
      geos.glacierVeinsGlow,
      geos.bellSolid,
      geos.bellRunesGlow,
      geos.clapperSolid,
      geos.clapperGlow,
      geos.coldMistRing,
    );
    const rig = instantiateGlacialBellRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateGlacialBellRig(rig, 0, defaultLit, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, litFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeLit =
          typeof litFactor === 'number' && Number.isFinite(litFactor)
            ? clamp(litFactor, 0, 1)
            : defaultLit;
        lastTime = safeTime;
        animateGlacialBellRig(rig, safeTime, safeLit, 0);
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

  if (resolvedKind === 'tempest_beacon_minaret') {
    const geos = buildTempestMinaretGeos();
    geometries.push(
      geos.minaretSolid,
      geos.louverGlow,
      geos.singleVaneSolid,
      geos.compassOuterSolid,
      geos.compassMidSolid,
      geos.compassInnerSolid,
      geos.coreGlow,
      geos.stormWisps,
    );
    const rig = instantiateTempestMinaretRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestMinaretRig(rig, 0, defaultLit, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, litFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeLit =
          typeof litFactor === 'number' && Number.isFinite(litFactor)
            ? clamp(litFactor, 0, 1)
            : defaultLit;
        lastTime = safeTime;
        animateTempestMinaretRig(rig, safeTime, safeLit, 0);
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

  // nightlord_eclipse_belfry
  const geos = buildNightlordBelfryGeos();
  geometries.push(
    geos.belfrySolid,
    geos.fissuresGlow,
    geos.eclipseBellSolid,
    geos.eclipseBellRunesGlow,
    geos.eclipseClapperSolid,
    geos.crescentCoronaSolid,
    geos.crescentCoronaGlow,
    geos.shardsSolid,
    geos.shardsGlow,
    geos.mistVeil,
  );
  const rig = instantiateNightlordBelfryRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordBelfryRig(rig, 0, defaultLit, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, litFactor?: number): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeLit =
        typeof litFactor === 'number' && Number.isFinite(litFactor)
          ? clamp(litFactor, 0, 1)
          : defaultLit;
      lastTime = safeTime;
      animateNightlordBelfryRig(rig, safeTime, safeLit, 0);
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
// 13. Pooled Zero-Allocation Celestial Spires View (`CelestialSpiresView`)
// ============================================================================

interface PooledCelestialSpireSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  litFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  litFactor: number;
  root: THREE.Group;
  solar: SolarLanternRig;
  glacial: GlacialBellRig;
  tempest: TempestMinaretRig;
  nightlord: NightlordBelfryRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class CelestialSpiresView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledCelestialSpireSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | CelestialSpiresViewOptions | null,
    opts?: CelestialSpiresViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: CelestialSpiresViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : CELESTIAL_SPIRE_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : CELESTIAL_SPIRE_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'CelestialSpiresViewRoot';
    this.group.rotation.order = 'YXZ';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllCelestialSpireGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'celestial_spires_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `celestial_spire_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.rotation.order = 'YXZ';
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const solar = instantiateSolarLanternRig(
          geoSets.solar,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const glacial = instantiateGlacialBellRig(
          geoSets.glacial,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestMinaretRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordBelfryRig(
          geoSets.nightlord,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );

        solar.root.visible = false;
        glacial.root.visible = false;
        tempest.root.visible = false;
        nightlord.root.visible = false;

        slotRoot.add(solar.root, glacial.root, tempest.root, nightlord.root);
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
          litFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          litFactor: 0,
          root: slotRoot,
          solar,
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

  private resetSlot(slot: PooledCelestialSpireSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.litFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.litFactor = 0;
    slot.root.visible = false;
    slot.solar.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlot(
    slot: PooledCelestialSpireSlot,
    entry: CelestialSpireSlot,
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
    slot.litFlag = Boolean(entry.lit || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.litFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.litFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.litFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
    }

    slot.root.visible = true;
    slot.root.position.set(slot.x, slot.y, slot.z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.set(slot.scale, slot.scale, slot.scale);

    slot.solar.root.visible = kindIdx === 0;
    slot.glacial.root.visible = kindIdx === 1;
    slot.tempest.root.visible = kindIdx === 2;
    slot.nightlord.root.visible = kindIdx === 3;

    const phase = slot.seed * TAU;
    slot.solar.flameMat.uniforms.uPhase.value = phase;
    slot.glacial.coldMistMat.uniforms.uPhase.value = phase;
    slot.tempest.stormWispMat.uniforms.uPhase.value = phase;
    slot.nightlord.mistVeilMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledCelestialSpireSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.litFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateSolarLanternRig(slot.solar, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialBellRig(slot.glacial, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestMinaretRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordBelfryRig(slot.nightlord, time, b, phase);
    }
  }

  setSpire(entry: CelestialSpireSlot): boolean {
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

  place(entry: CelestialSpireSlot): boolean {
    return this.setSpire(entry);
  }

  removeSpire(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncSpires(
    entries: readonly CelestialSpireSlot[],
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

  setSpireLit(id: string, lit: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.litFlag = Boolean(lit);
    if (snap) {
      slot.litFactor = slot.litFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.litFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.litFactor !== targetBlend) {
        const diff = targetBlend - slot.litFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.litFactor = targetBlend;
        } else {
          slot.litFactor = clamp(slot.litFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getLitFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].litFactor;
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
