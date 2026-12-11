// Sculpted 3D Horizon Signal Waybeacons (`WaybeaconsView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and illumination-reactive towering
// horizon landmarks across PeoplsCraft biomes (front facing +Z, flush grounding minY = 0.000):
//   1. Dawn Lighthouse Beacon (`dawn_lighthouse_beacon`, Overworld Coastal / Plains Horizon,
//      ~4.95m H, ~3.10m W, minY = 0.000):
//      - Two-tier warm weathered-limestone & antique-bronze octagonal plinth (`minY = 0.000`) with
//        front coastal threshold steps, 4 sweeping diagonal stone-and-bronze buttress ribs ascending
//        a tapered octagonal shaft bound by 3 riveted bronze structural collars & recessed arched
//        lantern windows, expanding via 8 curved bronze corbels into a cantilevered gallery deck
//        (`y = 3.26m`) encircled by an ornate open balustrade.
//      - Open 8-mullion bronze lantern gallery topped by a ribbed verdigris-copper & bronze ogee
//        cupola dome and lightning-rod spire (`y = 4.95m`).
//      - Rotating faceted brass Fresnel lens cage (`fresnelLensPivot` at `y = 3.86m`, isotropic
//        luma guard `<= 0.642`) cradling a blazing faceted solar brazier core (`<= 1.78` HDR) and
//        sweeping twin opposing translucent amber light-cones (`LIGHTHOUSE_BEAM_FRAG`,
//        NormalBlending, depthWrite: false, feathery sheer alpha `<= 0.36`, extending `+-2.40m`).
//   2. Frost Aurora Spire (`frost_aurora_spire`, Frostpeak Glacial Ridge, ~5.20m H, ~2.90m W,
//      minY = 0.000):
//      - Stepped hexagonal dark-granite & hammered-silver plinth (`minY = 0.000`) with 3 grounded
//        glacial-ice & granite buttress fins rising into a towering beveled 3-sided dark-granite
//        obelisk inlaid with proud vertical silver & glowing cryo-cyan rune bands (`y = 0..3.68m`).
//      - Three sweeping hammered-silver & glacial-ice frost-prongs (`y = 3.10..4.58m`) arching
//        outward then inward to cradle a levitating faceted diamond cryo-prism (`cryoPrismPivot`
//        at `y = 4.18m`, `<= 1.76` HDR) with gyroscope silver collars & 6 orbiting ice-ring pips.
//      - Tall billowing vertex-animated iridescent aurora curtain ribbon (`AURORA_CURTAIN_VERT` +
//        `AURORA_CURTAIN_FRAG`, `y = 3.55..5.22m`, NormalBlending, depthWrite: false, `<= 1.76`
//        HDR, emerald-cyan -> sapphire-violet folds, sheer feathery alpha `<= 0.48`).
//   3. Sky Citadel Orrery (`sky_citadel_orrery`, Sky-Island Citadel Zenith, ~4.85m H, ~3.15m W,
//      minY = 0.000):
//      - Stepped circular alabaster-marble & gilt-bronze observatory dais (`minY = 0.000`, top-cap
//        linear luma strictly `<= 0.642`) rising via 4 fluted curved alabaster-and-gold support
//        piers (`y = 0.44..2.12m`) into a carved brass meridian cradle arc with twin trunnions.
//      - Three nested counter-rotating beveled brass armillary rings (`orreryRing1Pivot`,
//        `orreryRing2Pivot`, `orreryRing3Pivot` at `y = 3.15m`, `r = 1.18m, 0.90m, 0.62m`,
//        isotropic luma guard `<= 0.642`) carrying orbiting sculpted gilded sun, silver
//        crescent-moon, and sapphire star spheres around a central astrolabe focal crystal.
//      - Ethereal vertical Dark-Indigo + Gold Starlight Zenith Column (`STARLIGHT_ZENITH_FRAG`,
//        `y = 1.05..4.85m`, NormalBlending, depthWrite: false, `<= 1.76` HDR, alpha `<= 0.42`).
//   4. Eclipse Omen Monolith (`eclipse_omen_monolith`, Hollow / Abyssal Rift Frontier, ~5.30m H,
//      ~3.10m W, minY = 0.000):
//      - Stepped octagonal charcoal-basalt & antique-gold rift altar (`minY = 0.000`) rising into
//        a split twin-slab dark-basalt monolith obelisk (`y = 0.58..4.35m`) cleaved down the
//        center by a glowing crimson-amethyst fissure (`<= 1.76` HDR).
//      - Four razor-faceted pitch-obsidian & antique-gold curved lightning-horns (`y = 2.85..5.25m`)
//        erupting from the upper shoulders with generous clearance (`>= 0.38m`) around a hovering
//        fractured pitch-obsidian Dark-Sun Eclipse Disc (`eclipseDiscPivot` at `y = 4.25m`,
//        isotropic luma guard `<= 0.642`) bisected by a crisp gold cleft and encircled by a
//        crimson-amethyst & gold corona ring (`ECLIPSE_BEACON_CORONA_FRAG`, `<= 1.78` HDR).
//      - Eight faceted pitch-obsidian & gold-tipped omen shards (`omenShardsPivot`, `r = 1.25..1.45m`)
//        drifting steadily upward around the monolith without clipping or touching the ground.
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed & swept geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`WAYBEACONS_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`, uniforms.
//   - Architectural vertex-baker (`bakeArchitecturalGeo` / `enforceTopCapLuminanceGuard` /
//     `enforceIsotropicLuminanceGuard`): attenuates upward-facing rim lighting by
//     `(1 - ny * ny * 0.85)`, decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps all baked channels
//     `<= 0.90`, enforces linear luminance `<= 0.642` for `ny > 0.5` on static towers AND on ALL
//     vertices of every articulated/rotating non-emissive mesh.
//   - Zero per-frame heap allocations inside `syncBeacons`, `setBeacon`, `removeBeacon`,
//     `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type WaybeaconKind =
  | 'dawn_lighthouse_beacon'
  | 'frost_aurora_spire'
  | 'sky_citadel_orrery'
  | 'eclipse_omen_monolith';

export const WAYBEACONS_MAX_HDR = 1.8;
export const WAYBEACONS_PROXIMITY_RADIUS = 12.0;
export const WAYBEACONS_DEFAULT_POOL_SIZE = 16;
export const WAYBEACONS_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const WAYBEACONS_MAX_VERT_COLOR = 0.9;

export const WAYBEACON_KINDS: readonly WaybeaconKind[] = [
  'dawn_lighthouse_beacon',
  'frost_aurora_spire',
  'sky_citadel_orrery',
  'eclipse_omen_monolith',
] as const;

export interface WaybeaconSpec {
  readonly kind: WaybeaconKind;
  readonly label: string;
  readonly horizonTheme: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly maxHdr: number;
}

export const WAYBEACON_SPECS: Readonly<Record<WaybeaconKind, WaybeaconSpec>> = {
  dawn_lighthouse_beacon: {
    kind: 'dawn_lighthouse_beacon',
    label: 'Dawn Lighthouse Beacon',
    horizonTheme: 'Overworld Coastal / Plains Horizon',
    footprintRadius: 1.7,
    approxWidth: 3.1,
    approxHeight: 4.95,
    maxHdr: 1.78,
  },
  frost_aurora_spire: {
    kind: 'frost_aurora_spire',
    label: 'Frost Aurora Spire',
    horizonTheme: 'Frostpeak Glacial Ridge',
    footprintRadius: 1.65,
    approxWidth: 2.9,
    approxHeight: 5.2,
    maxHdr: 1.76,
  },
  sky_citadel_orrery: {
    kind: 'sky_citadel_orrery',
    label: 'Sky Citadel Orrery',
    horizonTheme: 'Sky-Island Citadel Zenith',
    footprintRadius: 1.75,
    approxWidth: 3.2,
    approxHeight: 5.04,
    maxHdr: 1.76,
  },
  eclipse_omen_monolith: {
    kind: 'eclipse_omen_monolith',
    label: 'Eclipse Omen Monolith',
    horizonTheme: 'Hollow / Abyssal Rift Frontier',
    footprintRadius: 1.75,
    approxWidth: 3.1,
    approxHeight: 5.3,
    maxHdr: 1.78,
  },
};

export interface WaybeaconInstance {
  id: string;
  kind: WaybeaconKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  lit?: boolean;
  beaconProgress?: number; // optional 0..1 continuous illumination
  snapBeacon?: boolean;
}

export interface WaybeaconsViewOptions {
  maxBeacons?: number; // default 16, clamped [0, 64]
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly <= 0.65 linear luminance
const CRYO_PIP_COUNT = 6;
const OMEN_SHARD_COUNT = 8;

const DAWN_MAX_HDR = 1.78;
const FROST_MAX_HDR = 1.76;
const ORRERY_MAX_HDR = 1.76;
const ECLIPSE_MAX_HDR = 1.78;
const ECLIPSE_FISSURE_HDR = 1.76;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'dawn_lighthouse_beacon':
      return 0;
    case 'frost_aurora_spire':
      return 1;
    case 'sky_citadel_orrery':
      return 2;
    case 'eclipse_omen_monolith':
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

function resolveTargetBeacon(entry: WaybeaconInstance): number {
  if (typeof entry.beaconProgress === 'number' && Number.isFinite(entry.beaconProgress)) {
    return clamp(entry.beaconProgress, 0, 1);
  }
  if (typeof entry.lit === 'boolean') {
    return entry.lit ? 1.0 : 0.0;
  }
  return 1.0;
}

// ============================================================================
// 3. Horizon Waybeacon Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // Dawn Lighthouse Beacon (Weathered Limestone, Antique Bronze & Verdigris Copper)
  limestoneBase: { base: [0.48, 0.45, 0.39], rim: [0.68, 0.64, 0.56], ao: 0.34, spec: 0.16, rimStr: 0.38 },
  limestoneWarm: { base: [0.61, 0.57, 0.49], rim: [0.79, 0.74, 0.64], ao: 0.28, spec: 0.18, rimStr: 0.38 },
  limestoneTrim: { base: [0.54, 0.5, 0.43], rim: [0.74, 0.69, 0.59], ao: 0.3, spec: 0.2, rimStr: 0.38 },
  antiqueBronze: { base: [0.58, 0.42, 0.2], rim: [0.82, 0.64, 0.34], ao: 0.24, spec: 0.48, rimStr: 0.46 },
  darkBronze: { base: [0.34, 0.24, 0.13], rim: [0.62, 0.46, 0.26], ao: 0.32, spec: 0.4, rimStr: 0.42 },
  fresnelBrass: { base: [0.72, 0.55, 0.22], rim: [0.86, 0.72, 0.38], ao: 0.22, spec: 0.52, rimStr: 0.46 },
  verdigrisCopper: { base: [0.22, 0.46, 0.42], rim: [0.46, 0.72, 0.66], ao: 0.28, spec: 0.36, rimStr: 0.44 },
  windowRecess: { base: [0.15, 0.13, 0.14], rim: [0.36, 0.3, 0.24], ao: 0.38, spec: 0.22, rimStr: 0.34 },

  // Frost Aurora Spire (Dark Granite, Hammered Silver & Glacial Ice)
  darkGranite: { base: [0.18, 0.21, 0.27], rim: [0.42, 0.5, 0.64], ao: 0.34, spec: 0.2, rimStr: 0.44 },
  graniteMid: { base: [0.27, 0.31, 0.38], rim: [0.52, 0.6, 0.72], ao: 0.32, spec: 0.22, rimStr: 0.44 },
  hammeredSilver: { base: [0.54, 0.61, 0.7], rim: [0.78, 0.85, 0.94], ao: 0.22, spec: 0.52, rimStr: 0.48 },
  frostedSilver: { base: [0.4, 0.48, 0.58], rim: [0.66, 0.76, 0.88], ao: 0.26, spec: 0.46, rimStr: 0.46 },
  glacialIce: { base: [0.24, 0.5, 0.74], rim: [0.54, 0.82, 0.96], ao: 0.24, spec: 0.48, rimStr: 0.52 },
  deepCryoStone: { base: [0.14, 0.24, 0.36], rim: [0.38, 0.6, 0.82], ao: 0.32, spec: 0.32, rimStr: 0.46 },

  // Sky Citadel Orrery (Alabaster Marble, Burnished Gold, Celestial Silver & Sapphire)
  alabasterMarble: { base: [0.63, 0.62, 0.59], rim: [0.8, 0.79, 0.75], ao: 0.28, spec: 0.22, rimStr: 0.36 },
  alabasterFluted: { base: [0.53, 0.53, 0.51], rim: [0.73, 0.72, 0.69], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  alabasterBase: { base: [0.44, 0.45, 0.48], rim: [0.66, 0.68, 0.72], ao: 0.34, spec: 0.18, rimStr: 0.38 },
  burnishedGold: { base: [0.74, 0.56, 0.2], rim: [0.88, 0.74, 0.4], ao: 0.2, spec: 0.5, rimStr: 0.46 },
  giltBronze: { base: [0.52, 0.38, 0.16], rim: [0.76, 0.6, 0.3], ao: 0.26, spec: 0.44, rimStr: 0.44 },
  celestialSilver: { base: [0.56, 0.62, 0.7], rim: [0.78, 0.84, 0.92], ao: 0.22, spec: 0.52, rimStr: 0.48 },
  celestialSapphire: { base: [0.16, 0.32, 0.68], rim: [0.44, 0.68, 0.94], ao: 0.24, spec: 0.54, rimStr: 0.52 },

  // Eclipse Omen Monolith (Charcoal Basalt, Pitch Obsidian & Antique Rift-Gold)
  charcoalBasalt: { base: [0.16, 0.15, 0.2], rim: [0.38, 0.34, 0.5], ao: 0.34, spec: 0.24, rimStr: 0.46 },
  basaltMid: { base: [0.23, 0.21, 0.27], rim: [0.46, 0.4, 0.58], ao: 0.32, spec: 0.26, rimStr: 0.46 },
  pitchObsidian: { base: [0.09, 0.07, 0.13], rim: [0.38, 0.26, 0.56], ao: 0.32, spec: 0.44, rimStr: 0.54 },
  obsidianEdge: { base: [0.13, 0.1, 0.18], rim: [0.46, 0.28, 0.6], ao: 0.3, spec: 0.48, rimStr: 0.56 },
  eclipseGold: { base: [0.68, 0.5, 0.18], rim: [0.86, 0.68, 0.34], ao: 0.22, spec: 0.5, rimStr: 0.46 },
  darkRiftGold: { base: [0.42, 0.3, 0.12], rim: [0.66, 0.48, 0.24], ao: 0.3, spec: 0.4, rimStr: 0.42 },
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
 * waybeacon meshes: clamps every channel `<= WAYBEACONS_MAX_VERT_COLOR` (0.90) AND enforces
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, WAYBEACONS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, WAYBEACONS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, WAYBEACONS_MAX_VERT_COLOR) : 0;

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
 * Static top-cap linear luminance & max vertex-color guard for grounded tower meshes:
 * clamps every baked channel `<= WAYBEACONS_MAX_VERT_COLOR` (0.90), and for every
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, WAYBEACONS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, WAYBEACONS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, WAYBEACONS_MAX_VERT_COLOR) : 0;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, WAYBEACONS_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, WAYBEACONS_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, WAYBEACONS_MAX_VERT_COLOR);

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
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, WAYBEACONS_MAX_VERT_COLOR);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, WAYBEACONS_MAX_VERT_COLOR);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, WAYBEACONS_MAX_VERT_COLOR);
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
 * Lofts a beveled 3-sided (6-vertex chamfered triangle) obelisk profile cleanly along Y.
 * Oriented so one broad flat face points directly toward `+Z` and the 3 chamfered ridges sit
 * symmetrically at `60 deg`, `180 deg (-Z)`, and `300 deg`.
 */
function buildRawBeveledTriObelisk(
  rings: readonly { y: number; r: number; chamfer?: number }[],
): THREE.BufferGeometry {
  const nRings = rings.length;
  const sides = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  const cornerAngles = [Math.PI / 3, Math.PI, (5 * Math.PI) / 3];
  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const rad = ring.r;
    const ch = clamp(ring.chamfer ?? 0.16, 0.04, 0.34);
    for (let c = 0; c < 3; c++) {
      const a0 = cornerAngles[c];
      const aPrev = cornerAngles[(c + 2) % 3];
      const aNext = cornerAngles[(c + 1) % 3];
      const cx = Math.sin(a0) * rad;
      const cz = Math.cos(a0) * rad;
      const px = Math.sin(aPrev) * rad;
      const pz = Math.cos(aPrev) * rad;
      const nx = Math.sin(aNext) * rad;
      const nz = Math.cos(aNext) * rad;
      pos.push(lerp(cx, px, ch), ring.y, lerp(cz, pz, ch));
      pos.push(lerp(cx, nx, ch), ring.y, lerp(cz, nz, ch));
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

  if (nRings > 0) {
    const botC = pos.length / 3;
    pos.push(0, rings[0].y, 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(botC, sn, s);
    }
    const topC = pos.length / 3;
    const lastRow = (nRings - 1) * sides;
    pos.push(0, rings[nRings - 1].y, 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(topC, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Lofts an 8-edge chamfered architectural member (buttress, mullion, monolith slab, step, bar)
 * with beveled top and bottom lips (base flush at `y = 0`, top at `y = height`).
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
 * (for crescent moons, curved bronze corbels, meridian cradle arcs & cupola ribs).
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
 * Sweeps a beveled octagonal rib/blade cross-section along any 3D polyline
 * (for stone buttresses, frost-prongs, alabaster support piers & curved obsidian lightning-horns).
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
 * Faceted beveled torus ring in XZ plane (for armillary rings, Fresnel lens hoops & gallery rails).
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
 * Faceted bipyramid crystal / diamond cryo-prism / omen shard / finial jewel.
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
 * Faceted geodesic-like sphere built via smooth turned loft (for Sun, Sapphire Star & Solar Brazier).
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
 * Sculpted fractured semicircular beveled obsidian eclipse disc half-plate in XY plane
 * (thickness along Z, cleft offset along X so twin halves frame a crisp glowing gold cleft).
 */
function buildRawFracturedDiscHalf(
  radius: number,
  halfThick: number,
  sideSign: 1 | -1,
  cleftGap = 0.042,
  arcSegs = 16,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  const innerX = sideSign * cleftGap;
  const maxY = Math.sqrt(Math.max(0.01, radius * radius - innerX * innerX));
  const angStart = Math.atan2(-maxY, innerX);
  const angEnd = Math.atan2(maxY, innerX);

  const rimPts: [number, number][] = [];
  for (let i = 0; i <= arcSegs; i++) {
    const t = i / arcSegs;
    let a: number;
    if (sideSign > 0) {
      a = lerp(angStart, angEnd, t);
    } else {
      const a0 = angEnd;
      const a1 = angStart + TAU;
      a = lerp(a0, a1, t);
    }
    rimPts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  // Return straight along jagged cleft edge
  const cleftSteps = 5;
  for (let i = 1; i < cleftSteps; i++) {
    const t = i / cleftSteps;
    const y = lerp(sideSign > 0 ? maxY : -maxY, sideSign > 0 ? -maxY : maxY, t);
    const jag = sideSign * (cleftGap + 0.018 * Math.sin(t * Math.PI * 3.0));
    rimPts.push([jag, y]);
  }

  const nRim = rimPts.length;
  const bevIn = 0.88;
  const centerX = sideSign * (cleftGap + radius * 0.42);
  const centerY = 0;

  // Ring 0: front beveled face, Ring 1: front mid-rim, Ring 2: back mid-rim, Ring 3: back beveled face
  const zOffsets = [halfThick, halfThick * 0.45, -halfThick * 0.45, -halfThick];
  const scales = [bevIn, 1.0, 1.0, bevIn];

  for (let r = 0; r < 4; r++) {
    const sc = scales[r];
    const z = zOffsets[r];
    for (let i = 0; i < nRim; i++) {
      const px = lerp(centerX, rimPts[i][0], sc);
      const py = lerp(centerY, rimPts[i][1], sc);
      pos.push(px, py, z);
    }
  }

  for (let r = 0; r < 3; r++) {
    const rowA = r * nRim;
    const rowB = (r + 1) * nRim;
    for (let i = 0; i < nRim; i++) {
      const inx = (i + 1) % nRim;
      idx.push(rowA + i, rowB + i, rowA + inx);
      idx.push(rowA + inx, rowB + i, rowB + inx);
    }
  }

  // Front cap (+Z)
  const frontC = pos.length / 3;
  pos.push(centerX, centerY, halfThick * 1.12);
  for (let i = 0; i < nRim; i++) {
    const inx = (i + 1) % nRim;
    idx.push(frontC, i, inx);
  }

  // Back cap (-Z)
  const backC = pos.length / 3;
  const backRow = 3 * nRim;
  pos.push(centerX, centerY, -halfThick * 1.12);
  for (let i = 0; i < nRim; i++) {
    const inx = (i + 1) % nRim;
    idx.push(backC, backRow + inx, backRow + i);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped twin opposing horizontal lighthouse light-cones extending along `+Z` and `-Z`
 * (outer sheer sheath + inner core sheath, `uv.y` = `0` at lens -> `1` at outer tip,
 * pure `position + uv + normal`, WebGL2 safe).
 */
function buildTwinLighthouseBeamConesGeo(
  startZ = 0.28,
  endZ = 2.4,
  radialSegs = 28,
  lenSegs = 10,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  const shells: readonly { r0: number; r1: number; zEnd: number }[] = [
    { r0: 0.16, r1: 0.68, zEnd: endZ },
    { r0: 0.08, r1: 0.34, zEnd: endZ * 0.88 },
  ];

  for (let dirIdx = 0; dirIdx < 2; dirIdx++) {
    const dir = dirIdx === 0 ? 1 : -1;
    for (let sh = 0; sh < shells.length; sh++) {
      const shell = shells[sh];
      const baseVert = pos.length / 3;
      const stride = radialSegs + 1;

      for (let il = 0; il <= lenSegs; il++) {
        const v = il / lenSegs;
        const z = dir * lerp(startZ, shell.zEnd, v);
        const rad = lerp(shell.r0, shell.r1, Math.pow(v, 0.92));
        for (let s = 0; s <= radialSegs; s++) {
          const u = s / radialSegs;
          const a = u * TAU;
          pos.push(Math.cos(a) * rad, Math.sin(a) * rad, z);
          uvs.push(u, v);
        }
      }

      for (let il = 0; il < lenSegs; il++) {
        const rowA = baseVert + il * stride;
        const rowB = baseVert + (il + 1) * stride;
        for (let s = 0; s < radialSegs; s++) {
          if (dir > 0) {
            idx.push(rowA + s, rowB + s, rowA + s + 1);
            idx.push(rowA + s + 1, rowB + s, rowB + s + 1);
          } else {
            idx.push(rowA + s, rowA + s + 1, rowB + s);
            idx.push(rowA + s + 1, rowB + s + 1, rowB + s);
          }
        }
      }
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped billowing S-curved twin-fold aurora curtain ribbon rising vertically above the
 * Frost Aurora Spire (`y = yMin..yMax`, pure `position + uv + normal`, WebGL2 safe).
 */
function buildAuroraCurtainRibbonGeo(
  yMin = 3.56,
  yMax = 5.22,
  halfWidth = 1.08,
  segU = 36,
  segV = 12,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  // Two intersecting gracefully sweeping vertical ribbons for full 360-degree horizon readability
  const sheets: readonly { yaw: number; zAmp: number; widthScale: number; yOff: number }[] = [
    { yaw: 0.0, zAmp: 0.24, widthScale: 1.0, yOff: 0.0 },
    { yaw: Math.PI * 0.48, zAmp: 0.2, widthScale: 0.84, yOff: -0.06 },
  ];

  const stride = segU + 1;
  for (let sh = 0; sh < sheets.length; sh++) {
    const sheet = sheets[sh];
    const baseVert = pos.length / 3;
    const cy = Math.cos(sheet.yaw);
    const sy = Math.sin(sheet.yaw);

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const y = lerp(yMin, yMax, v) + sheet.yOff * (1 - v);
      const flare = 0.72 + 0.34 * smoothstep(0.0, 0.85, v);
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const s = (u - 0.5) * 2.0; // -1..1
        const lx = s * halfWidth * sheet.widthScale * flare;
        const lz = Math.sin(s * Math.PI * 1.15) * sheet.zAmp + Math.cos(s * Math.PI * 0.5) * 0.08;
        const wx = lx * cy - lz * sy;
        const wz = lx * sy + lz * cy;
        pos.push(wx, y, wz);
        uvs.push(u, v);
      }
    }

    for (let iv = 0; iv < segV; iv++) {
      const rowA = baseVert + iv * stride;
      const rowB = baseVert + (iv + 1) * stride;
      for (let iu = 0; iu < segU; iu++) {
        idx.push(rowA + iu, rowA + iu + 1, rowB + iu);
        idx.push(rowA + iu + 1, rowB + iu + 1, rowB + iu);
      }
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped dual-shell vertical starlight column rising cleanly through the Sky Citadel Orrery
 * (`y = yMin..yMax`, pure `position + uv + normal`, WebGL2 safe).
 */
function buildStarlightZenithColumnGeo(
  yMin = 1.05,
  yMax = 4.85,
  radialSegs = 28,
  heightSegs = 12,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = radialSegs + 1;

  const shells: readonly { rBot: number; rMid: number; rTop: number }[] = [
    { rBot: 0.21, rMid: 0.16, rTop: 0.12 },
    { rBot: 0.1, rMid: 0.085, rTop: 0.055 },
  ];

  for (let sh = 0; sh < shells.length; sh++) {
    const shell = shells[sh];
    const baseVert = pos.length / 3;
    for (let iy = 0; iy <= heightSegs; iy++) {
      const v = iy / heightSegs;
      const y = lerp(yMin, yMax, v);
      const rad = v < 0.5 ? lerp(shell.rBot, shell.rMid, v * 2) : lerp(shell.rMid, shell.rTop, (v - 0.5) * 2);
      for (let s = 0; s <= radialSegs; s++) {
        const u = s / radialSegs;
        const a = u * TAU;
        pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
        uvs.push(u, v);
      }
    }

    for (let iy = 0; iy < heightSegs; iy++) {
      const rowA = baseVert + iy * stride;
      const rowB = baseVert + (iy + 1) * stride;
      for (let s = 0; s < radialSegs; s++) {
        idx.push(rowA + s, rowA + s + 1, rowB + s);
        idx.push(rowA + s + 1, rowB + s + 1, rowB + s);
      }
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

// ============================================================================
// 6. Custom WebGL2-Safe GLSL Shaders (NormalBlending, HDR strictly <= 1.80)
// ============================================================================

const WAYBEACON_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Dawn Lighthouse Twin Sweeping Translucent Amber Light-Cones (NormalBlending, alpha <= 0.36, <= 1.78 HDR)
const LIGHTHOUSE_BEAM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBeacon;
uniform vec3 uBeamCore;
uniform vec3 uBeamAmber;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uBeacon, 0.0, 1.0);
  if (k < 0.02) discard;

  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0); // 0 = Fresnel lens exit -> 1 = far feathery outer tip
  float t = uTime * 1.45 + uPhase;

  // Soft view-edge feathering so cone silhouettes dissolve smoothly with ZERO hard edge cutoff
  float viewEdge = pow(clamp(abs(normalize(vViewNormal).z), 0.0, 1.0), 0.95);

  // Smooth fade-in at aperture and long airy dissipation toward outer tip
  float apertureFade = smoothstep(0.0, 0.10, v);
  float tipFade = pow(1.0 - smoothstep(0.10, 1.0, v), 1.22);

  // Delicate drifting coastal dust/mist shafts within the beam
  float shaftA = 0.62 + 0.38 * sin(u * 18.8495 + v * 4.2 - t * 1.3);
  float shaftB = 0.66 + 0.34 * cos(u * 12.5663 - v * 3.1 + t * 0.9);
  float shafts = 0.78 + 0.22 * (shaftA * 0.6 + shaftB * 0.4);

  float energy = apertureFade * tipFade * viewEdge * shafts;
  if (energy < 0.015) discard;

  float pulse = 0.94 + 0.06 * sin(uTime * 2.2 + uPhase);
  vec3 col = mix(uBeamAmber, uBeamCore, clamp((1.0 - v) * 0.68 + viewEdge * 0.32, 0.0, 1.0));
  col *= (0.72 + 0.32 * k) * pulse;
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.28 + 0.24 * k), 0.0, 0.48);
  gl_FragColor = vec4(col, alpha);
}
`;

// Frost Aurora Spire Vertex-Animated Iridescent Aurora Curtain Ribbon (pure position + uv + normal)
const AURORA_CURTAIN_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBeacon;
varying vec2 vUv;

void main() {
  vUv = uv;
  float h = smoothstep(0.0, 0.55, uv.y);
  float t = uTime * 1.35 + uPhase;
  float waveA = sin(uv.x * 9.4247 - t * 1.15 + uv.y * 2.2) * 0.13;
  float waveB = cos(uv.x * 5.2 + t * 0.85 - uv.y * 1.6) * 0.08;
  float amp = (0.45 + 0.55 * clamp(uBeacon, 0.0, 1.0)) * h;

  vec3 displaced = position;
  displaced.z += (waveA + waveB) * amp;
  displaced.x += sin(uv.y * 4.5 - t * 0.9 + uv.x * 3.14159) * 0.055 * amp;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
`;

// Frost Aurora Spire Iridescent Emerald-Cyan -> Sapphire-Violet Aurora Curtain Fragment (alpha <= 0.48, <= 1.76 HDR)
const AURORA_CURTAIN_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBeacon;
uniform vec3 uAuroraEmerald;
uniform vec3 uAuroraCyan;
uniform vec3 uAuroraViolet;
varying vec2 vUv;

void main() {
  float k = clamp(uBeacon, 0.0, 1.0);
  if (k < 0.02) discard;

  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 1.15 + uPhase;

  // Feathery horizontal & vertical curtain envelope (zero sharp quad borders)
  float sideFade = smoothstep(0.0, 0.18, u) * (1.0 - smoothstep(0.82, 1.0, u));
  float botFade = smoothstep(0.0, 0.22, v);
  float topFade = pow(1.0 - smoothstep(0.32, 1.0, v), 1.45);

  // Shimmering vertical aurora striations drifting smoothly along the curtain
  float foldA = 0.5 + 0.5 * sin(u * 25.1327 - t * 1.45 + sin(u * 6.2831 + t * 0.7) * 1.2);
  float foldB = 0.5 + 0.5 * cos(u * 43.9822 + t * 1.9 - v * 2.4);
  float ribs = pow(clamp(foldA * 0.65 + foldB * 0.35, 0.0, 1.0), 1.45);

  float shimmer = 0.78 + 0.22 * sin(u * 12.5663 - t * 2.1 + v * 5.0);
  float energy = sideFade * botFade * topFade * (0.34 + 0.66 * ribs) * shimmer;
  if (energy < 0.02) discard;

  // Emerald-cyan base rising into arctic-cyan core and sapphire-violet upper veil
  vec3 lowBand = mix(uAuroraEmerald, uAuroraCyan, smoothstep(0.12, 0.58, v));
  vec3 col = mix(lowBand, uAuroraViolet, smoothstep(0.48, 0.94, v));
  col *= (0.62 + 0.38 * k) * (0.85 + 0.25 * ribs);
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.28 + 0.2 * k), 0.0, 0.48);
  gl_FragColor = vec4(col, alpha);
}
`;

// Sky Citadel Orrery Dark-Indigo + Gold Starlight Zenith Beam (NormalBlending, alpha <= 0.42, <= 1.76 HDR)
const STARLIGHT_ZENITH_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBeacon;
uniform vec3 uDeepIndigo;
uniform vec3 uStarlightGold;
uniform vec3 uStarlightCyan;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uBeacon, 0.0, 1.0);
  if (k < 0.02) discard;

  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 1.65 + uPhase;

  float viewCore = pow(clamp(abs(normalize(vViewNormal).z), 0.0, 1.0), 1.35);
  float botFade = smoothstep(0.0, 0.16, v);
  float topFade = pow(1.0 - smoothstep(0.55, 1.0, v), 1.4);

  // Delicate ascending celestial gold-cyan starlight streaks over a deep midnight-indigo core
  float streakA = pow(0.5 + 0.5 * sin(u * 18.8495 + v * 6.2831 - t * 1.8), 3.2);
  float streakB = pow(0.5 + 0.5 * cos(u * 31.4159 - v * 9.4247 - t * 2.4), 4.0);
  float twinkle = pow(0.5 + 0.5 * sin(u * 50.265 + v * 22.0 - t * 3.6), 5.0);
  float streaks = clamp(streakA * 0.72 + streakB * 0.55 + twinkle * 0.65, 0.0, 1.0);

  float energy = botFade * topFade * viewCore * (0.48 + 0.52 * streaks);
  if (energy < 0.02) discard;

  vec3 highlight = mix(uStarlightCyan, uStarlightGold, clamp(streakA * 0.75 + (1.0 - v) * 0.3, 0.0, 1.0));
  vec3 col = mix(uDeepIndigo, highlight, clamp(streaks * 0.78 + viewCore * 0.18, 0.0, 1.0));
  col *= (0.64 + 0.36 * k) * (0.92 + 0.08 * sin(uTime * 2.6 + uPhase));
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.24 + 0.18 * k), 0.0, 0.42);
  gl_FragColor = vec4(col, alpha);
}
`;

// Eclipse Omen Monolith Razor-Crisp Crimson-Amethyst & Gold Corona Ring (NormalBlending, <= 1.78 HDR)
const ECLIPSE_BEACON_CORONA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBeacon;
uniform vec3 uEclipseGold;
uniform vec3 uCrimsonAmethyst;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uBeacon, 0.0, 1.0);
  if (k < 0.02) discard;

  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0); // 0 = inner obsidian disc rim -> 1 = outer corona flare
  float ang = u * 6.2831853;
  float t = uTime * 1.45 + uPhase;

  // Razor-crisp blazing solar-eclipse gold rim hugging the pitch-obsidian eclipse disc
  float innerRim = exp(-pow(v * 8.6, 2.0));

  // Swirling crimson-amethyst solar prominences flaring outward cleanly
  float w1 = 0.5 + 0.5 * sin(ang * 7.0 - t * 1.35 + v * 4.4);
  float w2 = 0.5 + 0.5 * cos(ang * 13.0 + t * 1.85 - v * 5.8);
  float prominence = pow(clamp(w1 * 0.58 + w2 * 0.42, 0.0, 1.0), 1.8);
  float flareEnvelope =
    (1.0 - smoothstep(0.14, 0.96, v + (0.44 - prominence) * 0.42)) * smoothstep(0.0, 0.05, v);

  float energy = clamp(innerRim * 1.04 + flareEnvelope * (0.34 + 0.66 * prominence), 0.0, 1.0);
  if (energy < 0.03) discard;

  float breath = 0.91 + 0.09 * sin(uTime * 2.5 + uPhase);
  vec3 col = mix(uCrimsonAmethyst, uEclipseGold, clamp(innerRim * 0.94 + (1.0 - v) * 0.22, 0.0, 1.0));
  col *= (0.64 + 0.36 * k) * breath;
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.52 + 0.32 * k), 0.0, 0.84);
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 7. Per-Waybeacon Sculpted Geometry Builders
// ============================================================================

// ----------------------------------------------------------------------------
// 7A. Dawn Lighthouse Beacon (`dawn_lighthouse_beacon`, ~4.95m H, ~3.10m W)
// ----------------------------------------------------------------------------

interface DawnLighthouseGeos {
  towerStatic: THREE.BufferGeometry;
  towerWindowGlow: THREE.BufferGeometry;
  fresnelCageStatic: THREE.BufferGeometry;
  solarBrazierGlow: THREE.BufferGeometry;
  beamConesGeo: THREE.BufferGeometry;
}

function buildDawnLighthouseGeos(): DawnLighthouseGeos {
  const staticParts: THREE.BufferGeometry[] = [];
  const windowGlowParts: THREE.BufferGeometry[] = [];

  // 1. Two-tier warm weathered-limestone & antique-bronze octagonal plinth (minY = 0.000)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.54 },
        { y: 0.22, rx: 1.5 },
        { y: 0.28, rx: 1.42 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.limestoneBase,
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
  // Lower bronze base binding collar
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.26, rx: 1.44 },
        { y: 0.295, rx: 1.46 },
        { y: 0.33, rx: 1.36 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.antiqueBronze,
  );
  // Second stepped limestone terrace
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.31, rx: 1.34 },
        { y: 0.56, rx: 1.26 },
        { y: 0.64, rx: 1.16 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.limestoneTrim,
  );
  // Upper plinth bronze drip-molding
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.61, rx: 1.19 },
        { y: 0.65, rx: 1.22 },
        { y: 0.69, rx: 1.08 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.antiqueBronze,
  );

  // Grounded front coastal threshold steps facing +Z (minY = 0.000)
  placeTonePart(
    staticParts,
    buildRawChamferedBlock(0.96, 0.16, 0.42, 0.028),
    TONE.limestoneBase,
    0,
    0.0,
    1.34,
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
    buildRawChamferedBlock(0.82, 0.18, 0.34, 0.024),
    TONE.limestoneTrim,
    0,
    0.15,
    1.22,
  );
  // Proud antique-bronze coastal portal frame on the +Z lower shaft face
  placeTonePart(
    staticParts,
    buildRawChamferedBlock(0.48, 0.62, 0.1, 0.022),
    TONE.darkBronze,
    0,
    0.66,
    0.98,
  );
  placeTonePart(
    staticParts,
    buildRawChamferedBlock(0.36, 0.52, 0.06, 0.014),
    TONE.windowRecess,
    0,
    0.7,
    1.02,
  );
  placeTonePart(
    staticParts,
    buildRawChamferedBlock(0.56, 0.08, 0.14, 0.018),
    TONE.antiqueBronze,
    0,
    1.26,
    0.99,
  );

  // 2. Tapered octagonal limestone lighthouse shaft (y = 0.64..3.26m)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.64, rx: 1.04 },
        { y: 1.35, rx: 0.92 },
        { y: 2.15, rx: 0.8 },
        { y: 2.95, rx: 0.7 },
        { y: 3.16, rx: 0.68 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.limestoneWarm,
  );

  // 3 proud riveted antique-bronze structural collars binding the shaft
  const collarLevels: readonly { y: number; r: number }[] = [
    { y: 1.35, r: 0.96 },
    { y: 2.15, r: 0.84 },
    { y: 2.95, r: 0.74 },
  ];
  for (let ci = 0; ci < collarLevels.length; ci++) {
    const col = collarLevels[ci];
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: col.y - 0.06, rx: col.r - 0.02 },
          { y: col.y - 0.025, rx: col.r + 0.035 },
          { y: col.y + 0.025, rx: col.r + 0.035 },
          { y: col.y + 0.06, rx: col.r - 0.02 },
        ],
        8,
        { angleOffset: Math.PI / 8 },
      ),
      TONE.antiqueBronze,
    );
    for (let b = 0; b < 8; b++) {
      const a = (b / 8) * TAU + Math.PI / 8;
      placeTonePart(
        staticParts,
        buildRawBipyramid(0.026, 0.026, 0.026, 0.018, 6),
        TONE.fresnelBrass,
        Math.sin(a) * (col.r + 0.036),
        col.y,
        Math.cos(a) * (col.r + 0.036),
      );
    }
  }

  // 4 sweeping stone-and-bronze buttress ribs at diagonals (NE, NW, SE, SW, grounded minY = 0.000)
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts: [number, number, number][] = [
      [sa * 1.42, 0.0, ca * 1.42],
      [sa * 1.34, 0.48, ca * 1.34],
      [sa * 1.15, 1.12, ca * 1.15],
      [sa * 0.95, 1.88, ca * 0.95],
      [sa * 0.78, 2.52, ca * 0.78],
      [sa * 0.68, 2.86, ca * 0.68],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        pts,
        [0.18, 0.16, 0.14, 0.12, 0.1, 0.06],
        [0.16, 0.15, 0.13, 0.11, 0.09, 0.05],
        { refAxis: [ca, 0, -sa] },
      ),
      TONE.limestoneTrim,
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
    // Bronze buttress cap crest & foot clamp
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(0.24, 0.14, 0.24, 0.03),
      TONE.darkBronze,
      sa * 1.4,
      0.0,
      ca * 1.4,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      staticParts,
      buildRawBipyramid(0.095, 0.095, 0.16, 0.08, 6),
      TONE.antiqueBronze,
      sa * 0.73,
      2.88,
      ca * 0.73,
    );
  }

  // Recessed arched lantern windows on the 4 cardinal faces (two vertical tiers)
  const windowTiers: readonly { y: number; r: number; h: number; w: number }[] = [
    { y: 1.74, r: 0.85, h: 0.4, w: 0.24 },
    { y: 2.54, r: 0.74, h: 0.36, w: 0.22 },
  ];
  for (let ti = 0; ti < windowTiers.length; ti++) {
    const wt = windowTiers[ti];
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * TAU;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      // Bronze arched window surround
      placeTonePart(
        staticParts,
        buildRawChamferedBlock(wt.w + 0.08, wt.h + 0.08, 0.09, 0.016),
        TONE.darkBronze,
        sa * wt.r,
        wt.y - wt.h * 0.5 - 0.04,
        ca * wt.r,
        0,
        a,
        0,
      );
      // Warm amber illuminated recessed window slit
      placeLuminousPart(
        windowGlowParts,
        buildRawChamferedBlock(wt.w * 0.62, wt.h * 0.78, 0.04, 0.008),
        [0.88, 0.72, 0.34],
        [0.64, 0.42, 0.14],
        sa * (wt.r + 0.036),
        wt.y - wt.h * 0.39,
        ca * (wt.r + 0.036),
        0,
        a,
        0,
      );
    }
  }

  // 3. Cantilevered bronze gallery deck (y = 3.12..3.34m) + 8 curved corbel brackets
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 3.08, rx: 0.7 },
        { y: 3.18, rx: 0.84 },
        { y: 3.26, rx: 1.15 },
        { y: 3.34, rx: 1.16 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.antiqueBronze,
  );
  // Dark bronze inner walkway floor ring
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 3.33, rx: 1.1 },
        { y: 3.36, rx: 1.06 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.darkBronze,
  );

  // 8 sculpted curved bronze corbels supporting the cantilevered gallery
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const corbelPts: [number, number, number][] = [
      [sa * 0.68, 2.9, ca * 0.68],
      [sa * 0.82, 3.04, ca * 0.82],
      [sa * 0.98, 3.15, ca * 0.98],
      [sa * 1.1, 3.24, ca * 1.1],
    ];
    placeTonePart(
      staticParts,
      buildRawCurvedTube(corbelPts, [0.055, 0.05, 0.045, 0.038], 6),
      TONE.darkBronze,
    );
  }

  // Ornate open bronze gallery balustrade (y = 3.34..3.66m)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Corner newel post
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 3.34, rx: 0.042 },
          { y: 3.48, rx: 0.032 },
          { y: 3.64, rx: 0.04 },
          { y: 3.68, rx: 0.02 },
        ],
        6,
      ),
      TONE.antiqueBronze,
      sa * 1.09,
      0,
      ca * 1.09,
    );
    placeTonePart(
      staticParts,
      buildRawBipyramid(0.032, 0.032, 0.048, 0.024, 6),
      TONE.fresnelBrass,
      sa * 1.09,
      3.7,
      ca * 1.09,
    );
    // Mid-span slender baluster
    const aMid = a + Math.PI / 8;
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 3.34, rx: 0.024 },
          { y: 3.5, rx: 0.018 },
          { y: 3.64, rx: 0.022 },
        ],
        6,
      ),
      TONE.darkBronze,
      Math.sin(aMid) * 1.03,
      0,
      Math.cos(aMid) * 1.03,
    );
  }
  // Continuous octagonal top handrail & lower rail
  placeTonePart(
    staticParts,
    buildRawFacetedRing(1.07, 0.03, 6, 8, 0.9),
    TONE.antiqueBronze,
    0,
    3.64,
    0,
    0,
    Math.PI / 8,
    0,
  );
  placeTonePart(
    staticParts,
    buildRawFacetedRing(1.07, 0.02, 6, 8, 0.8),
    TONE.darkBronze,
    0,
    3.44,
    0,
    0,
    Math.PI / 8,
    0,
  );

  // 4. Open bronze lantern gallery & ribbed verdigris-copper cupola dome (y = 3.34..4.95m)
  // Lantern pedestal drum
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 3.34, rx: 0.7 },
        { y: 3.48, rx: 0.68 },
        { y: 3.54, rx: 0.62 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.darkBronze,
  );
  // 8 slender bronze gallery mullions framing the open lantern chamber (y = 3.50..4.24m)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 3.5, rx: 0.036 },
          { y: 3.86, rx: 0.028 },
          { y: 4.24, rx: 0.036 },
        ],
        6,
      ),
      TONE.antiqueBronze,
      sa * 0.64,
      0,
      ca * 0.64,
    );
  }
  // Lantern gallery eaves cornice ring
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 4.2, rx: 0.68 },
        { y: 4.26, rx: 0.82 },
        { y: 4.32, rx: 0.78 },
        { y: 4.36, rx: 0.7 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.antiqueBronze,
  );
  // Ribbed verdigris-copper ogee cupola dome (y = 4.34..4.72m)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 4.34, rx: 0.69 },
        { y: 4.44, rx: 0.64 },
        { y: 4.54, rx: 0.48 },
        { y: 4.64, rx: 0.28 },
        { y: 4.72, rx: 0.1 },
      ],
      16,
    ),
    TONE.verdigrisCopper,
  );
  // 8 proud swept bronze cupola meridian ribs
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ribPts: [number, number, number][] = [
      [sa * 0.7, 4.34, ca * 0.7],
      [sa * 0.65, 4.44, ca * 0.65],
      [sa * 0.49, 4.54, ca * 0.49],
      [sa * 0.29, 4.64, ca * 0.29],
      [sa * 0.1, 4.72, ca * 0.1],
    ];
    placeTonePart(staticParts, buildRawCurvedTube(ribPts, 0.022, 6), TONE.antiqueBronze);
  }
  // Crown orb, miniature crossarms & lightning-rod spire peaking cleanly at y = 4.95m
  placeTonePart(
    staticParts,
    buildRawFacetedSphere(0.082, 6, 10),
    TONE.fresnelBrass,
    0,
    4.76,
    0,
  );
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 4.78, rx: 0.026 },
        { y: 4.88, rx: 0.016 },
        { y: 4.95, rx: 0.004 },
      ],
      6,
    ),
    TONE.darkBronze,
  );

  // 5. Rotating Faceted Brass Fresnel Lens Cage (`fresnelCageStatic`, isotropicGuard = true!)
  const cageParts: THREE.BufferGeometry[] = [];
  // Three horizontal concentric Fresnel brass cage rings
  placeTonePart(
    cageParts,
    buildRawFacetedRing(0.36, 0.024, 6, 16, 1.0),
    TONE.fresnelBrass,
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
    buildRawFacetedRing(0.3, 0.02, 6, 16, 1.0),
    TONE.antiqueBronze,
    0,
    0.16,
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
    buildRawFacetedRing(0.3, 0.02, 6, 16, 1.0),
    TONE.antiqueBronze,
    0,
    -0.16,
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
  // Twin opposing bullseye Fresnel lens bezel rings facing +Z and -Z (aligned with light-cones!)
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      cageParts,
      buildRawFacetedRing(0.22, 0.026, 6, 16, 1.0),
      TONE.fresnelBrass,
      0,
      0,
      side * 0.28,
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
      buildRawFacetedRing(0.13, 0.018, 6, 14, 1.0),
      TONE.antiqueBronze,
      0,
      0,
      side * 0.31,
      Math.PI * 0.5,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // 4 vertical meridian brass struts connecting upper & lower Fresnel rings
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU + Math.PI / 4;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const strutPts: [number, number, number][] = [
      [sa * 0.28, -0.22, ca * 0.28],
      [sa * 0.36, 0.0, ca * 0.36],
      [sa * 0.28, 0.22, ca * 0.28],
    ];
    placeTonePart(
      cageParts,
      buildRawCurvedTube(strutPts, 0.02, 6),
      TONE.darkBronze,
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
  // Upper & lower bronze swivel hub caps
  placeTonePart(
    cageParts,
    buildRawTurnedLoft(
      [
        { y: -0.28, rx: 0.14 },
        { y: -0.2, rx: 0.24 },
      ],
      8,
    ),
    TONE.darkBronze,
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
    buildRawTurnedLoft(
      [
        { y: 0.2, rx: 0.24 },
        { y: 0.28, rx: 0.14 },
      ],
      8,
    ),
    TONE.darkBronze,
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

  // 6. Faceted Solar Brazier Core inside the Fresnel lens cage
  const brazierParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    brazierParts,
    buildRawBipyramid(0.22, 0.22, 0.24, 0.22, 8),
    [0.9, 0.84, 0.56],
    [0.86, 0.54, 0.14],
  );
  placeLuminousPart(
    brazierParts,
    buildRawFacetedSphere(0.15, 6, 10),
    [0.9, 0.88, 0.68],
    [0.84, 0.62, 0.22],
  );

  return {
    towerStatic: mergeSculptedGeos(staticParts, true, false),
    towerWindowGlow: mergeSculptedGeos(windowGlowParts, false, false),
    fresnelCageStatic: mergeSculptedGeos(cageParts, true, true),
    solarBrazierGlow: mergeSculptedGeos(brazierParts, false, false),
    beamConesGeo: buildTwinLighthouseBeamConesGeo(0.28, 2.4, 28, 10),
  };
}

// ----------------------------------------------------------------------------
// 7B. Frost Aurora Spire (`frost_aurora_spire`, ~5.20m H, ~2.90m W)
// ----------------------------------------------------------------------------

interface FrostAuroraGeos {
  spireStatic: THREE.BufferGeometry;
  spireRuneGlow: THREE.BufferGeometry;
  cryoPrismBezelStatic: THREE.BufferGeometry;
  cryoPrismCoreGlow: THREE.BufferGeometry;
  icePipStatic: THREE.BufferGeometry;
  icePipGlow: THREE.BufferGeometry;
  auroraCurtainGeo: THREE.BufferGeometry;
}

function buildFrostAuroraGeos(): FrostAuroraGeos {
  const staticParts: THREE.BufferGeometry[] = [];
  const runeGlowParts: THREE.BufferGeometry[] = [];

  // 1. Stepped hexagonal dark-granite & hammered-silver plinth (minY = 0.000)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.44 },
        { y: 0.22, rx: 1.38 },
        { y: 0.3, rx: 1.28 },
      ],
      6,
      { angleOffset: Math.PI / 6 },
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
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.28, rx: 1.3 },
        { y: 0.32, rx: 1.32 },
        { y: 0.36, rx: 1.2 },
      ],
      6,
      { angleOffset: Math.PI / 6 },
    ),
    TONE.hammeredSilver,
  );
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.34, rx: 1.18 },
        { y: 0.56, rx: 1.08 },
        { y: 0.66, rx: 0.96 },
      ],
      6,
      { angleOffset: Math.PI / 6 },
    ),
    TONE.graniteMid,
  );
  // Inlaid glowing cryo-cyan plinth rune ring
  placeLuminousPart(
    runeGlowParts,
    buildRawFacetedRing(1.06, 0.024, 6, 6, 0.75),
    [0.64, 0.9, 0.9],
    [0.24, 0.64, 0.84],
    0,
    0.58,
    0,
    0,
    Math.PI / 6,
    0,
  );

  // 2. Towering beveled 3-sided dark-granite obelisk spire (y = 0.54..3.66m)
  placeTonePart(
    staticParts,
    buildRawBeveledTriObelisk([
      { y: 0.54, r: 0.92, chamfer: 0.17 },
      { y: 1.45, r: 0.78, chamfer: 0.17 },
      { y: 2.38, r: 0.64, chamfer: 0.18 },
      { y: 3.24, r: 0.5, chamfer: 0.19 },
      { y: 3.54, r: 0.44, chamfer: 0.2 },
      { y: 3.66, r: 0.32, chamfer: 0.22 },
    ]),
    TONE.darkGranite,
  );

  // 3 hexagonal hammered-silver structural collars encircling the obelisk
  const obeliskCollars: readonly { y: number; r: number }[] = [
    { y: 1.42, r: 0.78 },
    { y: 2.35, r: 0.64 },
    { y: 3.22, r: 0.52 },
  ];
  for (let c = 0; c < obeliskCollars.length; c++) {
    const col = obeliskCollars[c];
    placeTonePart(
      staticParts,
      buildRawBeveledTriObelisk([
        { y: col.y - 0.06, r: col.r + 0.03, chamfer: 0.18 },
        { y: col.y, r: col.r + 0.075, chamfer: 0.18 },
        { y: col.y + 0.06, r: col.r + 0.03, chamfer: 0.18 },
      ]),
      TONE.hammeredSilver,
    );
  }

  // 3 grounded glacial-ice & granite corner buttress fins at 60, 180, 300 deg (minY = 0.000)
  const triCorners = [Math.PI / 3, Math.PI, (5 * Math.PI) / 3];
  for (let k = 0; k < 3; k++) {
    const a = triCorners[k];
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const finPts: [number, number, number][] = [
      [sa * 1.38, 0.0, ca * 1.38],
      [sa * 1.24, 0.56, ca * 1.24],
      [sa * 0.96, 1.32, ca * 0.96],
      [sa * 0.72, 2.08, ca * 0.72],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        finPts,
        [0.18, 0.15, 0.11, 0.05],
        [0.14, 0.12, 0.09, 0.04],
        { refAxis: [ca, 0, -sa] },
      ),
      TONE.glacialIce,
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
    // Hammered-silver armor spine hugging each corner ridge
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        [
          [sa * 1.42, 0.0, ca * 1.42],
          [sa * 1.27, 0.52, ca * 1.27],
          [sa * 0.99, 1.26, ca * 0.99],
        ],
        [0.07, 0.06, 0.04],
        [0.08, 0.07, 0.045],
        { refAxis: [ca, 0, -sa] },
      ),
      TONE.frostedSilver,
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
  }

  // Proud vertical hammered-silver & glowing cryo-cyan rune bands up all 3 broad obelisk faces
  // Face normals are at 0 (+Z), 120 deg, 240 deg
  const faceAngles = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
  for (let f = 0; f < 3; f++) {
    const a = faceAngles[f];
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Tapered face apothem = r * 0.5; at y=0.66 r=0.90 -> 0.45m, at y=3.30 r=0.49 -> 0.245m
    const bandPts: [number, number, number][] = [
      [sa * 0.45, 0.68, ca * 0.45],
      [sa * 0.37, 1.56, ca * 0.37],
      [sa * 0.3, 2.48, ca * 0.3],
      [sa * 0.25, 3.36, ca * 0.25],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        bandPts,
        [0.11, 0.095, 0.085, 0.07],
        [0.04, 0.036, 0.032, 0.028],
        { refAxis: [ca, 0, -sa] },
      ),
      TONE.hammeredSilver,
    );
    // Glowing cryo-cyan rune spine proud of silver channel
    const glowPts: [number, number, number][] = [
      [sa * 0.48, 0.78, ca * 0.48],
      [sa * 0.4, 1.58, ca * 0.4],
      [sa * 0.33, 2.48, ca * 0.33],
      [sa * 0.28, 3.28, ca * 0.28],
    ];
    placeLuminousPart(
      runeGlowParts,
      buildRawSweptRib(
        glowPts,
        [0.045, 0.04, 0.036, 0.028],
        [0.024, 0.022, 0.02, 0.016],
        { refAxis: [ca, 0, -sa] },
      ),
      [0.64, 0.9, 0.9],
      [0.2, 0.62, 0.88],
    );
  }

  // Crown cryo-socket ring at top of obelisk (y = 3.58..3.72m)
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.32, 0.048, 6, 12, 0.9),
    TONE.hammeredSilver,
    0,
    3.64,
    0,
  );
  placeLuminousPart(
    runeGlowParts,
    buildRawBipyramid(0.18, 0.18, 0.12, 0.08, 6),
    [0.68, 0.9, 0.9],
    [0.24, 0.68, 0.88],
    0,
    3.68,
    0,
  );

  // 3. Three curving hammered-silver & glacial-ice frost-prongs (y = 3.10..4.58m)
  for (let k = 0; k < 3; k++) {
    const a = triCorners[k];
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const prongPts: [number, number, number][] = [
      [sa * 0.46, 3.1, ca * 0.46],
      [sa * 0.86, 3.36, ca * 0.86],
      [sa * 1.16, 3.82, ca * 1.16],
      [sa * 1.06, 4.24, ca * 1.06],
      [sa * 0.66, 4.58, ca * 0.66],
    ];
    // Outer hammered-silver structural prong
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        prongPts,
        [0.12, 0.11, 0.095, 0.075, 0.024],
        [0.095, 0.088, 0.075, 0.058, 0.018],
        { refAxis: [ca, 0, -sa] },
      ),
      TONE.hammeredSilver,
    );
    // Inner glacial-ice crystal blade lining each prong
    const icePts: [number, number, number][] = [
      [sa * 0.62, 3.24, ca * 0.62],
      [sa * 0.96, 3.56, ca * 0.96],
      [sa * 1.04, 3.98, ca * 1.04],
      [sa * 0.84, 4.34, ca * 0.84],
      [sa * 0.62, 4.56, ca * 0.62],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        icePts,
        [0.06, 0.065, 0.06, 0.045, 0.014],
        [0.05, 0.055, 0.05, 0.036, 0.012],
        { refAxis: [ca, 0, -sa] },
      ),
      TONE.glacialIce,
    );
    // Subtle glowing cryo vein on prong elbow
    placeLuminousPart(
      runeGlowParts,
      buildRawBipyramid(0.05, 0.05, 0.14, 0.1, 6),
      [0.64, 0.9, 0.9],
      [0.22, 0.68, 0.88],
      sa * 1.08,
      3.86,
      ca * 1.08,
    );
  }

  // 4. Levitating Diamond Cryo-Prism (`cryoPrismBezelStatic` with isotropicGuard = true + core glow)
  const prismBezelParts: THREE.BufferGeometry[] = [];
  // Two tilted concentric hammered-silver cryo-prism collars with clean 4.2cm radial separation
  placeTonePart(
    prismBezelParts,
    buildRawFacetedRing(0.295, 0.026, 6, 12, 1.0),
    TONE.hammeredSilver,
    0,
    0,
    0,
    0.42,
    0,
    0.26,
    1,
    1,
    1,
    false,
    true,
  );
  placeTonePart(
    prismBezelParts,
    buildRawFacetedRing(0.385, 0.022, 6, 12, 1.0),
    TONE.frostedSilver,
    0,
    0,
    0,
    -0.46,
    Math.PI / 3,
    -0.22,
    1,
    1,
    1,
    false,
    true,
  );

  const prismCoreParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    prismCoreParts,
    buildRawBipyramid(0.22, 0.22, 0.44, 0.36, 8),
    [0.74, 0.9, 0.9],
    [0.24, 0.72, 0.9],
  );

  // 5. Orbiting Ice-Ring Pips (isotropic-guarded silver collar + glowing cryo diamond)
  const pipStaticParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    pipStaticParts,
    buildRawFacetedRing(0.064, 0.015, 6, 8, 1.0),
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
  const pipGlowParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    pipGlowParts,
    buildRawBipyramid(0.042, 0.042, 0.092, 0.078, 6),
    [0.72, 0.9, 0.9],
    [0.26, 0.74, 0.9],
  );

  return {
    spireStatic: mergeSculptedGeos(staticParts, true, false),
    spireRuneGlow: mergeSculptedGeos(runeGlowParts, false, false),
    cryoPrismBezelStatic: mergeSculptedGeos(prismBezelParts, true, true),
    cryoPrismCoreGlow: mergeSculptedGeos(prismCoreParts, false, false),
    icePipStatic: mergeSculptedGeos(pipStaticParts, true, true),
    icePipGlow: mergeSculptedGeos(pipGlowParts, false, false),
    auroraCurtainGeo: buildAuroraCurtainRibbonGeo(3.56, 5.22, 1.08, 36, 12),
  };
}

// ----------------------------------------------------------------------------
// 7C. Sky Citadel Orrery (`sky_citadel_orrery`, ~4.85m H, ~3.15m W)
// ----------------------------------------------------------------------------

interface SkyOrreryGeos {
  pedestalStatic: THREE.BufferGeometry;
  pedestalRuneGlow: THREE.BufferGeometry;
  ring1Static: THREE.BufferGeometry;
  ring1Glow: THREE.BufferGeometry;
  ring2Static: THREE.BufferGeometry;
  ring2Glow: THREE.BufferGeometry;
  ring3Static: THREE.BufferGeometry;
  ring3Glow: THREE.BufferGeometry;
  zenithHubStatic: THREE.BufferGeometry;
  zenithHubGlow: THREE.BufferGeometry;
  starlightColumnGeo: THREE.BufferGeometry;
}

function buildSkyOrreryGeos(): SkyOrreryGeos {
  const staticParts: THREE.BufferGeometry[] = [];
  const runeGlowParts: THREE.BufferGeometry[] = [];

  // 1. Stepped circular alabaster-marble & gilt-bronze sanctuary observatory dais (minY = 0.000)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.56 },
        { y: 0.2, rx: 1.52 },
        { y: 0.26, rx: 1.44 },
      ],
      16,
    ),
    TONE.alabasterBase,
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
  // Proud gilt-bronze compass plinth collar with 8 directional bosses
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.24, rx: 1.46 },
        { y: 0.28, rx: 1.48 },
        { y: 0.32, rx: 1.36 },
      ],
      16,
    ),
    TONE.giltBronze,
  );
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    placeTonePart(
      staticParts,
      buildRawBipyramid(0.055, 0.055, 0.05, 0.03, 6),
      TONE.burnishedGold,
      Math.sin(a) * 1.46,
      0.29,
      Math.cos(a) * 1.46,
    );
  }
  // Second circular alabaster marble dais tier
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.3, rx: 1.34 },
        { y: 0.46, rx: 1.26 },
        { y: 0.54, rx: 1.16 },
      ],
      16,
    ),
    TONE.alabasterMarble,
  );
  // Gold astrolabe inlay ring & glowing celestial compass ring
  placeTonePart(
    staticParts,
    buildRawFacetedRing(1.16, 0.036, 6, 20, 0.8),
    TONE.burnishedGold,
    0,
    0.54,
    0,
  );
  placeLuminousPart(
    runeGlowParts,
    buildRawFacetedRing(0.92, 0.024, 6, 20, 0.65),
    [0.88, 0.82, 0.52],
    [0.44, 0.68, 0.9],
    0,
    0.55,
    0,
  );

  // Central fluted alabaster zenith drum & focal lens emitter (y = 0.52..1.10m)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.52, rx: 0.48, fluteAmp: 0.035 },
        { y: 0.84, rx: 0.4, fluteAmp: 0.045 },
        { y: 1.04, rx: 0.44, fluteAmp: 0.03 },
        { y: 1.1, rx: 0.36 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.alabasterFluted,
  );
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.38, 0.04, 6, 16, 0.85),
    TONE.burnishedGold,
    0,
    1.08,
    0,
  );
  placeLuminousPart(
    runeGlowParts,
    buildRawBipyramid(0.2, 0.2, 0.14, 0.06, 8),
    [0.86, 0.84, 0.62],
    [0.36, 0.56, 0.9],
    0,
    1.12,
    0,
  );

  // 2. Four fluted alabaster-marble & burnished-gold curved support piers (y = 0.48..2.10m)
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const pierPts: [number, number, number][] = [
      [sa * 1.08, 0.48, ca * 1.08],
      [sa * 1.18, 0.96, ca * 1.18],
      [sa * 1.14, 1.46, ca * 1.14],
      [sa * 0.96, 1.86, ca * 0.96],
      [sa * 0.84, 2.08, ca * 0.84],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        pierPts,
        [0.14, 0.13, 0.115, 0.105, 0.11],
        [0.15, 0.14, 0.125, 0.11, 0.115],
        { refAxis: [ca, 0, -sa] },
      ),
      TONE.alabasterMarble,
    );
    // Outer burnished-gold decorative spine along each pier
    const spinePts: [number, number, number][] = [
      [sa * 1.22, 0.54, ca * 1.22],
      [sa * 1.3, 1.02, ca * 1.3],
      [sa * 1.24, 1.52, ca * 1.24],
      [sa * 1.02, 1.94, ca * 1.02],
    ];
    placeTonePart(staticParts, buildRawCurvedTube(spinePts, [0.04, 0.036, 0.032, 0.028], 6), TONE.burnishedGold);
    // Base & capital gold collars on each pier
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 0.48, rx: 0.19 },
          { y: 0.58, rx: 0.17 },
        ],
        8,
      ),
      TONE.giltBronze,
      sa * 1.08,
      0,
      ca * 1.08,
    );
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 1.98, rx: 0.15 },
          { y: 2.08, rx: 0.18 },
        ],
        8,
      ),
      TONE.burnishedGold,
      sa * 0.84,
      0,
      ca * 0.84,
    );
  }

  // 3. Carved brass meridian cradle ring, full meridian observatory arch & open zenith crown (y = 1.92..4.78m)
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.86, 0.068, 8, 24, 0.9),
    TONE.burnishedGold,
    0,
    2.06,
    0,
  );
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.76, 0.038, 6, 20, 0.8),
    TONE.giltBronze,
    0,
    1.98,
    0,
  );
  // Semicircular lower brass meridian cradle arc in XY plane cradling the 1.16m outer ring with >= 6.2cm clearance
  const orreryCenterY = 3.22;
  const cradlePts: [number, number, number][] = [];
  const cradleR = 1.48;
  const cradleSteps = 18;
  for (let i = 0; i <= cradleSteps; i++) {
    const t = i / cradleSteps;
    const ang = lerp(-Math.PI * 0.5, Math.PI * 0.5, t);
    cradlePts.push([Math.sin(ang) * cradleR, orreryCenterY - Math.cos(ang) * cradleR, 0]);
  }
  placeTonePart(staticParts, buildRawCurvedTube(cradlePts, 0.056, 8), TONE.burnishedGold);
  // Twin upper carved brass meridian observatory arches rising from trunnions to an open zenith crown aperture
  for (let s = -1; s <= 1; s += 2) {
    const upperArcPts: [number, number, number][] = [];
    const upperSteps = 12;
    for (let i = 0; i <= upperSteps; i++) {
      const t = i / upperSteps;
      const ang = lerp(Math.PI * 0.5, Math.PI * 0.94, t);
      upperArcPts.push([s * Math.sin(ang) * cradleR, orreryCenterY - Math.cos(ang) * cradleR, 0]);
    }
    placeTonePart(staticParts, buildRawCurvedTube(upperArcPts, [0.052, 0.048, 0.044, 0.042, 0.04], 8), TONE.burnishedGold);

    // Twin gilded trunnion bearing medallions at the cradle equator (x = +-1.48, y = 3.22, inner clearance >= 1.425m)
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: -0.055, rx: 0.095 },
          { y: 0.0, rx: 0.12 },
          { y: 0.095, rx: 0.075 },
        ],
        8,
      ),
      TONE.burnishedGold,
      s * cradleR,
      orreryCenterY,
      0,
      0,
      0,
      -s * Math.PI * 0.5,
    );
    placeTonePart(
      staticParts,
      buildRawBipyramid(0.055, 0.055, 0.12, 0.05, 6),
      TONE.giltBronze,
      s * cradleR,
      orreryCenterY + 0.13,
      0,
    );
  }
  // Open gilded zenith crown aperture ring (y = 4.67m, r = 0.28m) framing the vertical starlight column
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.28, 0.042, 8, 16, 0.9),
    TONE.burnishedGold,
    0,
    4.67,
    0,
  );
  // 4 slender gilded astrolabe zenith crown finials peaking cleanly at y = 4.97m
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    placeTonePart(
      staticParts,
      buildRawBipyramid(0.036, 0.036, 0.28, 0.06, 6),
      TONE.burnishedGold,
      Math.cos(a) * 0.28,
      4.69,
      Math.sin(a) * 0.28,
    );
  }

  // 4. Outer Armillary Ring (`ring1Static` + `ring1Glow`, r = 1.16m, isotropicGuard = true)
  // Carries sculpted Sapphire Star Sphere cleanly on outer perimeter (max reach 1.362m vs arch inner 1.424m -> 6.2cm clearance!)
  const ring1R = 1.16;
  const ring1Parts: THREE.BufferGeometry[] = [];
  const ring1GlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    ring1Parts,
    buildRawFacetedRing(ring1R, 0.05, 8, 32, 0.72),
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
  for (let t = 0; t < 12; t++) {
    const a = (t / 12) * TAU;
    placeTonePart(
      ring1Parts,
      buildRawBipyramid(0.028, 0.028, 0.042, 0.042, 4),
      TONE.giltBronze,
      Math.cos(a) * (ring1R + 0.05),
      0,
      Math.sin(a) * (ring1R + 0.05),
      0,
      0,
      Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // Orbiting Sapphire Star Sphere mounted at (+1.16, 0, 0) on Ring 1
  placeTonePart(
    ring1Parts,
    buildRawFacetedSphere(0.112, 8, 12),
    TONE.celestialSapphire,
    ring1R,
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
    ring1Parts,
    buildRawFacetedRing(0.158, 0.017, 6, 14, 1.0),
    TONE.burnishedGold,
    ring1R,
    0,
    0,
    0.52,
    0,
    0.34,
    1,
    1,
    1,
    false,
    true,
  );
  // 4-point star spikes & sapphire glow accents around the star sphere (max tip radius = 1.362m)
  for (let p = 0; p < 4; p++) {
    const pa = (p / 4) * TAU;
    placeLuminousPart(
      ring1GlowParts,
      buildRawBipyramid(0.022, 0.022, 0.082, 0.02, 4),
      [0.64, 0.86, 0.9],
      [0.24, 0.56, 0.9],
      ring1R + Math.cos(pa) * 0.12,
      Math.sin(pa) * 0.12,
      0,
      0,
      0,
      pa - Math.PI * 0.5,
    );
  }

  // 5. Middle Armillary Ring (`ring2Static` + `ring2Glow`, r = 0.90m, isotropicGuard = true)
  // Carries sculpted Silver Crescent-Moon cleanly at (-0.90, 0, 0)!
  const ring2Parts: THREE.BufferGeometry[] = [];
  const ring2GlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    ring2Parts,
    buildRawFacetedRing(0.9, 0.044, 8, 28, 0.72),
    TONE.giltBronze,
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
  for (let t = 0; t < 8; t++) {
    const a = (t / 8) * TAU;
    placeTonePart(
      ring2Parts,
      buildRawBipyramid(0.024, 0.024, 0.036, 0.036, 4),
      TONE.burnishedGold,
      Math.cos(a) * 0.945,
      0,
      Math.sin(a) * 0.945,
      0,
      0,
      Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // Sculpted Silver Crescent-Moon mounted on Ring 2
  const moonPts: [number, number, number][] = [];
  const moonRadii: number[] = [];
  const moonSteps = 10;
  for (let i = 0; i <= moonSteps; i++) {
    const u = i / moonSteps;
    const ma = lerp(-Math.PI * 0.68, Math.PI * 0.68, u);
    moonPts.push([-0.9 + Math.cos(ma) * 0.13, Math.sin(ma) * 0.15, 0]);
    moonRadii.push(0.014 + 0.048 * Math.sin(u * Math.PI));
  }
  placeTonePart(
    ring2Parts,
    buildRawCurvedTube(moonPts, moonRadii, 8),
    TONE.celestialSilver,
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
    ring2GlowParts,
    buildRawBipyramid(0.038, 0.038, 0.056, 0.056, 6),
    [0.78, 0.88, 0.9],
    [0.46, 0.72, 0.9],
    -0.88,
    0,
    0,
  );

  // 6. Inner Armillary Ring (`ring3Static` + `ring3Glow`, r = 0.62m, isotropicGuard = true)
  // Carries sculpted Gilded Sun Sphere cleanly at (0, 0, +0.62)!
  const ring3Parts: THREE.BufferGeometry[] = [];
  const ring3GlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    ring3Parts,
    buildRawFacetedRing(0.62, 0.036, 8, 24, 0.74),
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
  // Orbiting Gilded Sun Sphere mounted at (0, 0, +0.62) on Ring 3
  placeTonePart(
    ring3Parts,
    buildRawFacetedSphere(0.105, 8, 12),
    TONE.burnishedGold,
    0,
    0,
    0.62,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  for (let r = 0; r < 8; r++) {
    const ra = (r / 8) * TAU;
    placeTonePart(
      ring3Parts,
      buildRawBipyramid(0.018, 0.018, 0.064, 0.014, 4),
      TONE.burnishedGold,
      Math.cos(ra) * 0.115,
      Math.sin(ra) * 0.115,
      0.62,
      0,
      0,
      ra - Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  placeLuminousPart(
    ring3GlowParts,
    buildRawFacetedRing(0.118, 0.016, 6, 14, 1.0),
    [0.9, 0.84, 0.48],
    [0.86, 0.6, 0.18],
    0,
    0,
    0.62,
    Math.PI * 0.5,
    0,
    0,
  );

  // 7. Central Astrolabe Focal Zenith Hub (`zenithHubStatic` with isotropicGuard = true + glow)
  const hubStaticParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    hubStaticParts,
    buildRawFacetedRing(0.24, 0.022, 6, 16, 1.0),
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
  placeTonePart(
    hubStaticParts,
    buildRawFacetedRing(0.24, 0.022, 6, 16, 1.0),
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

  const hubGlowParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    hubGlowParts,
    buildRawBipyramid(0.14, 0.14, 0.22, 0.22, 8),
    [0.9, 0.86, 0.62],
    [0.58, 0.72, 0.9],
  );

  return {
    pedestalStatic: mergeSculptedGeos(staticParts, true, false),
    pedestalRuneGlow: mergeSculptedGeos(runeGlowParts, false, false),
    ring1Static: mergeSculptedGeos(ring1Parts, true, true),
    ring1Glow: mergeSculptedGeos(ring1GlowParts, false, false),
    ring2Static: mergeSculptedGeos(ring2Parts, true, true),
    ring2Glow: mergeSculptedGeos(ring2GlowParts, false, false),
    ring3Static: mergeSculptedGeos(ring3Parts, true, true),
    ring3Glow: mergeSculptedGeos(ring3GlowParts, false, false),
    zenithHubStatic: mergeSculptedGeos(hubStaticParts, true, true),
    zenithHubGlow: mergeSculptedGeos(hubGlowParts, false, false),
    starlightColumnGeo: buildStarlightZenithColumnGeo(1.05, 5.04, 28, 12),
  };
}

// ----------------------------------------------------------------------------
// 7D. Eclipse Omen Monolith (`eclipse_omen_monolith`, ~5.30m H, ~3.10m W)
// ----------------------------------------------------------------------------

interface EclipseMonolithGeos {
  monolithStatic: THREE.BufferGeometry;
  monolithFissureGlow: THREE.BufferGeometry;
  eclipseDiscPlatesStatic: THREE.BufferGeometry;
  eclipseDiscCleftGlow: THREE.BufferGeometry;
  eclipseCoronaGeo: THREE.BufferGeometry;
  omenShardStatic: THREE.BufferGeometry;
  omenShardTipGlow: THREE.BufferGeometry;
}

function buildEclipseMonolithGeos(): EclipseMonolithGeos {
  const staticParts: THREE.BufferGeometry[] = [];
  const fissureGlowParts: THREE.BufferGeometry[] = [];

  // 1. Stepped octagonal charcoal-basalt & gold-trimmed rift altar (minY = 0.000)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.54 },
        { y: 0.24, rx: 1.48 },
        { y: 0.32, rx: 1.38 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.charcoalBasalt,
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
  // Proud antique-gold altar trim band
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.3, rx: 1.4 },
        { y: 0.34, rx: 1.43 },
        { y: 0.38, rx: 1.32 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.eclipseGold,
  );
  // Second stepped dark-basalt altar tier
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.36, rx: 1.28 },
        { y: 0.62, rx: 1.18 },
        { y: 0.72, rx: 1.06 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.basaltMid,
  );
  // 8 beveled gold corner ribs hugging the stepped rift altar
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ribPts: [number, number, number][] = [
      [sa * 1.48, 0.0, ca * 1.48],
      [sa * 1.38, 0.34, ca * 1.38],
      [sa * 1.16, 0.68, ca * 1.16],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(ribPts, [0.075, 0.065, 0.05], [0.065, 0.055, 0.045], { refAxis: [ca, 0, -sa] }),
      TONE.darkRiftGold,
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
  }
  // Glowing crimson-amethyst rift rune ring inlaid on the altar deck
  placeLuminousPart(
    fissureGlowParts,
    buildRawFacetedRing(0.96, 0.026, 6, 16, 0.7),
    [0.9, 0.42, 0.78],
    [0.64, 0.14, 0.78],
    0,
    0.72,
    0,
    0,
    Math.PI / 8,
    0,
  );

  // 2. Towering Split Twin-Slab Dark-Basalt Monolith Obelisk (y = 0.62..4.35m)
  for (let side = -1; side <= 1; side += 2) {
    // Primary split monolith slab (cleaved down center by a crisp +/-0.13m gap)
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(0.58, 3.72, 0.78, 0.075, {
        topTaperX: 0.44,
        topTaperZ: 0.46,
        topOffsetX: side * 0.16,
      }),
      TONE.charcoalBasalt,
      side * 0.42,
      0.62,
      0,
    );
    // Secondary flanking basalt buttress flank on outer edge of each slab
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(0.32, 2.55, 0.54, 0.055, {
        topTaperX: 0.38,
        topTaperZ: 0.52,
        topOffsetX: -side * 0.08,
      }),
      TONE.basaltMid,
      side * 0.76,
      0.62,
      0,
    );
    // Proud antique-gold clamp bands strapping each monolith slab
    const bandHeights = [1.42, 2.38, 3.24];
    const bandWidths = [0.64, 0.54, 0.44];
    const bandDepths = [0.84, 0.72, 0.58];
    const bandOffsetsX = [0.46, 0.5, 0.54];
    for (let bi = 0; bi < bandHeights.length; bi++) {
      placeTonePart(
        staticParts,
        buildRawChamferedBlock(bandWidths[bi], 0.11, bandDepths[bi], 0.022),
        TONE.eclipseGold,
        side * bandOffsetsX[bi],
        bandHeights[bi],
        0,
      );
    }
    // Engraved gold-rimmed omen glyph bars on front (+Z) & back (-Z) faces
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      placeLuminousPart(
        fissureGlowParts,
        buildRawChamferedBlock(0.06, 1.82, 0.036, 0.008, {
          topTaperX: 0.75,
          topOffsetX: side * 0.08,
        }),
        [0.9, 0.52, 0.8],
        [0.72, 0.18, 0.84],
        side * 0.44,
        1.12,
        zSign * 0.36,
      );
    }
  }

  // Central narrow glowing crimson-amethyst rift fissure cleaving the twin slabs (y = 0.72..3.76m)
  placeLuminousPart(
    fissureGlowParts,
    buildRawChamferedBlock(0.14, 3.04, 0.42, 0.035, {
      topTaperX: 0.58,
      topTaperZ: 0.56,
    }),
    [0.9, 0.48, 0.82],
    [0.74, 0.14, 0.88],
    0,
    0.72,
    0,
  );
  // Central fissure jagged energy diamond nodes
  for (let n = 0; n < 4; n++) {
    const ny = 1.18 + n * 0.72;
    placeLuminousPart(
      fissureGlowParts,
      buildRawBipyramid(0.11, 0.28, 0.24, 0.24, 6),
      [0.9, 0.66, 0.42],
      [0.84, 0.2, 0.86],
      0,
      ny,
      0,
    );
  }

  // 3. Four razor-faceted pitch-obsidian & antique-gold curved lightning-horns (y = 2.85..5.25m)
  // Positioned with generous >= 0.42m clearance all around the Dark-Sun Eclipse Disc (y = 4.25m, r = 0.46m)!
  const hornConfigs: readonly { sx: number; sz: number; zSpread: number; tipY: number; bowX: number }[] = [
    { sx: -1, sz: 1, zSpread: 0.32, tipY: 5.25, bowX: 1.48 },
    { sx: 1, sz: 1, zSpread: 0.32, tipY: 5.25, bowX: 1.48 },
    { sx: -1, sz: -1, zSpread: 0.34, tipY: 5.14, bowX: 1.4 },
    { sx: 1, sz: -1, zSpread: 0.34, tipY: 5.14, bowX: 1.4 },
  ];
  for (let h = 0; h < hornConfigs.length; h++) {
    const hc = hornConfigs[h];
    const s = hc.sx;
    const z0 = hc.sz * 0.18;
    const zMid = hc.sz * hc.zSpread;
    const zTip = hc.sz * (hc.zSpread * 0.55);
    const hornPts: [number, number, number][] = [
      [s * 0.56, 2.85, z0],
      [s * 1.12, 3.24, zMid * 0.85],
      [s * hc.bowX, 3.92, zMid],
      [s * (hc.bowX - 0.14), 4.62, zMid * 0.82],
      [s * 0.94, hc.tipY, zTip],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(
        hornPts,
        [0.14, 0.125, 0.105, 0.075, 0.018],
        [0.11, 0.098, 0.082, 0.056, 0.014],
        { refAxis: [0, 0, 1] },
      ),
      TONE.pitchObsidian,
    );
    // Razor obsidian outer lightning barb jutting mid-horn
    const barbPts: [number, number, number][] = [
      [s * (hc.bowX - 0.04), 3.86, zMid],
      [s * (hc.bowX + 0.14), 4.18, zMid * 1.06],
      [s * (hc.bowX + 0.04), 4.42, zMid * 0.96],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(barbPts, [0.062, 0.042, 0.012], [0.05, 0.032, 0.01], { refAxis: [0, 0, 1] }),
      TONE.obsidianEdge,
    );
    // Antique-gold lightning-horn collar cuffs near shoulder & mid-curve
    placeTonePart(
      staticParts,
      buildRawBipyramid(0.145, 0.125, 0.09, 0.09, 6),
      TONE.eclipseGold,
      s * 0.94,
      3.14,
      zMid * 0.65,
      0,
      0,
      -s * 0.68,
    );
    placeTonePart(
      staticParts,
      buildRawBipyramid(0.11, 0.095, 0.07, 0.07, 6),
      TONE.eclipseGold,
      s * (hc.bowX - 0.06),
      4.34,
      zMid * 0.9,
      0,
      0,
      s * 0.35,
    );
  }

  // 4. Hovering Fractured Dark-Sun Eclipse Disc (`eclipseDiscPlatesStatic` isotropicGuard = true!)
  const discPlatesParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    discPlatesParts,
    buildRawFracturedDiscHalf(0.46, 0.085, 1, 0.042, 16),
    TONE.pitchObsidian,
    0,
    0,
    0,
    0,
    0,
    0.22,
    1,
    1,
    1,
    false,
    true,
  );
  placeTonePart(
    discPlatesParts,
    buildRawFracturedDiscHalf(0.46, 0.085, -1, 0.042, 16),
    TONE.pitchObsidian,
    0,
    0,
    0,
    0,
    0,
    0.22,
    1,
    1,
    1,
    false,
    true,
  );
  // Subtle antique-gold eclipse rim arc rivets hugging the dark-sun perimeter
  placeTonePart(
    discPlatesParts,
    buildRawFacetedRing(0.47, 0.018, 6, 24, 1.0),
    TONE.darkRiftGold,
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

  // Crisp glowing gold cleft bisecting the fractured Dark-Sun Eclipse Disc (centered at y = 0 BEFORE rotating by rz = 0.22)
  const discCleftParts: THREE.BufferGeometry[] = [];
  const cleftBarGeo = transformGeo(
    buildRawChamferedBlock(0.082, 0.88, 0.145, 0.016),
    0,
    -0.44,
    0,
  );
  placeLuminousPart(
    discCleftParts,
    cleftBarGeo,
    [0.9, 0.82, 0.42],
    [0.86, 0.48, 0.14],
    0,
    0,
    0,
    0,
    0,
    0.22,
  );
  placeLuminousPart(
    discCleftParts,
    buildRawBipyramid(0.075, 0.11, 0.14, 0.14, 6),
    [0.9, 0.86, 0.58],
    [0.86, 0.56, 0.2],
  );

  // 5. Slowly Rising Faceted Obsidian & Gold-Tipped Omen Shard (`isotropicGuard = true`!)
  const shardStaticParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    shardStaticParts,
    buildRawBipyramid(0.068, 0.056, 0.24, 0.16, 6),
    TONE.pitchObsidian,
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
    shardStaticParts,
    buildRawFacetedRing(0.062, 0.014, 6, 8, 0.9),
    TONE.eclipseGold,
    0,
    0.04,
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

  const shardTipGlowParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    shardTipGlowParts,
    buildRawBipyramid(0.036, 0.032, 0.11, 0.05, 6),
    [0.9, 0.72, 0.36],
    [0.84, 0.24, 0.86],
    0,
    0.19,
    0,
  );

  return {
    monolithStatic: mergeSculptedGeos(staticParts, true, false),
    monolithFissureGlow: mergeSculptedGeos(fissureGlowParts, false, false),
    eclipseDiscPlatesStatic: mergeSculptedGeos(discPlatesParts, true, true),
    eclipseDiscCleftGlow: mergeSculptedGeos(discCleftParts, false, false),
    eclipseCoronaGeo: buildUvAnnulusGeo(0.42, 0.86, 48, 4),
    omenShardStatic: mergeSculptedGeos(shardStaticParts, true, true),
    omenShardTipGlow: mergeSculptedGeos(shardTipGlowParts, false, false),
  };
}

// ============================================================================
// 8. Shared Geometry Bundle & Slot Rig Interfaces
// ============================================================================

interface SharedWaybeaconsGeos {
  dawn: DawnLighthouseGeos;
  frost: FrostAuroraGeos;
  orrery: SkyOrreryGeos;
  eclipse: EclipseMonolithGeos;
}

function buildAllSharedWaybeaconsGeos(): SharedWaybeaconsGeos {
  return {
    dawn: buildDawnLighthouseGeos(),
    frost: buildFrostAuroraGeos(),
    orrery: buildSkyOrreryGeos(),
    eclipse: buildEclipseMonolithGeos(),
  };
}

interface DawnSlotRig {
  root: THREE.Group;
  fresnelLensPivot: THREE.Group;
  beamConesMesh: THREE.Mesh;
  windowGlowMat: THREE.MeshBasicMaterial;
  brazierGlowMat: THREE.MeshBasicMaterial;
  beamShaderMat: THREE.ShaderMaterial;
}

interface FrostSlotRig {
  root: THREE.Group;
  cryoPrismPivot: THREE.Group;
  cryoIcePipsPivot: THREE.Group;
  icePips: THREE.Group[];
  auroraCurtainMesh: THREE.Mesh;
  spireRuneMat: THREE.MeshBasicMaterial;
  cryoPrismGlowMat: THREE.MeshBasicMaterial;
  icePipGlowMat: THREE.MeshBasicMaterial;
  auroraShaderMat: THREE.ShaderMaterial;
}

interface OrrerySlotRig {
  root: THREE.Group;
  orreryRing1Pivot: THREE.Group;
  orreryRing2Pivot: THREE.Group;
  orreryRing3Pivot: THREE.Group;
  zenithHubPivot: THREE.Group;
  starlightColumnMesh: THREE.Mesh;
  pedestalRuneMat: THREE.MeshBasicMaterial;
  ring1GlowMat: THREE.MeshBasicMaterial;
  ring2GlowMat: THREE.MeshBasicMaterial;
  ring3GlowMat: THREE.MeshBasicMaterial;
  zenithHubGlowMat: THREE.MeshBasicMaterial;
  starlightShaderMat: THREE.ShaderMaterial;
}

interface EclipseSlotRig {
  root: THREE.Group;
  eclipseDiscPivot: THREE.Group;
  eclipseCoronaMesh: THREE.Mesh;
  omenShardsPivot: THREE.Group;
  omenShards: THREE.Group[];
  fissureGlowMat: THREE.MeshBasicMaterial;
  cleftGlowMat: THREE.MeshBasicMaterial;
  coronaShaderMat: THREE.ShaderMaterial;
  omenShardTipMat: THREE.MeshBasicMaterial;
}

interface WaybeaconSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  targetBeacon: number;
  beaconFactor: number;
  proximityFactor: number;
  root: THREE.Group;
  dawn: DawnSlotRig;
  frost: FrostSlotRig;
  orrery: OrrerySlotRig;
  eclipse: EclipseSlotRig;
}

// ============================================================================
// 9. Pooled Zero-Allocation `WaybeaconsView`
// ============================================================================

export class WaybeaconsView {
  readonly group: THREE.Group;
  readonly maxBeacons: number;

  private readonly sharedGeos: SharedWaybeaconsGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: WaybeaconSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];

  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(scene?: THREE.Scene | WaybeaconsViewOptions, opts?: WaybeaconsViewOptions) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: WaybeaconsViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as WaybeaconsViewOptions;
    }

    const rawMax = resolvedOpts?.maxBeacons;
    this.maxBeacons =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.floor(rawMax), 0, 64)
        : WAYBEACONS_DEFAULT_POOL_SIZE;

    this.group = new THREE.Group();
    this.group.name = 'WaybeaconsView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedWaybeaconsGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxBeacons);
    for (let i = 0; i < this.maxBeacons; i++) {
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
    const { dawn: d, frost: f, orrery: o, eclipse: e } = this.sharedGeos;

    this.trackGeo(d.towerStatic);
    this.trackGeo(d.towerWindowGlow);
    this.trackGeo(d.fresnelCageStatic);
    this.trackGeo(d.solarBrazierGlow);
    this.trackGeo(d.beamConesGeo);

    this.trackGeo(f.spireStatic);
    this.trackGeo(f.spireRuneGlow);
    this.trackGeo(f.cryoPrismBezelStatic);
    this.trackGeo(f.cryoPrismCoreGlow);
    this.trackGeo(f.icePipStatic);
    this.trackGeo(f.icePipGlow);
    this.trackGeo(f.auroraCurtainGeo);

    this.trackGeo(o.pedestalStatic);
    this.trackGeo(o.pedestalRuneGlow);
    this.trackGeo(o.ring1Static);
    this.trackGeo(o.ring1Glow);
    this.trackGeo(o.ring2Static);
    this.trackGeo(o.ring2Glow);
    this.trackGeo(o.ring3Static);
    this.trackGeo(o.ring3Glow);
    this.trackGeo(o.zenithHubStatic);
    this.trackGeo(o.zenithHubGlow);
    this.trackGeo(o.starlightColumnGeo);

    this.trackGeo(e.monolithStatic);
    this.trackGeo(e.monolithFissureGlow);
    this.trackGeo(e.eclipseDiscPlatesStatic);
    this.trackGeo(e.eclipseDiscCleftGlow);
    this.trackGeo(e.eclipseCoronaGeo);
    this.trackGeo(e.omenShardStatic);
    this.trackGeo(e.omenShardTipGlow);
  }

  private createSlot(index: number): WaybeaconSlot {
    const { dawn: dg, frost: fg, orrery: og, eclipse: eg } = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `waybeaconSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Dawn Lighthouse Beacon (`dawn_lighthouse_beacon`)
    // ------------------------------------------------------------------------
    const dawnRoot = new THREE.Group();
    dawnRoot.name = 'dawn_lighthouse_beacon';
    dawnRoot.visible = false;

    const dawnTowerMesh = new THREE.Mesh(dg.towerStatic, this.sharedStaticMat);
    dawnTowerMesh.name = 'dawnLighthouseLimestoneTower';
    dawnTowerMesh.frustumCulled = false;

    const windowGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(DAWN_MAX_HDR, 1.32, 0.46),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const dawnWindowsMesh = new THREE.Mesh(dg.towerWindowGlow, windowGlowMat);
    dawnWindowsMesh.name = 'dawnLighthouseArchedWindowsGlow';
    dawnWindowsMesh.frustumCulled = false;

    const fresnelLensPivot = new THREE.Group();
    fresnelLensPivot.name = 'fresnelLensPivot';
    fresnelLensPivot.position.set(0, 3.86, 0);

    const fresnelCageMesh = new THREE.Mesh(dg.fresnelCageStatic, this.sharedStaticMat);
    fresnelCageMesh.name = 'dawnLighthouseFresnelCage';
    fresnelCageMesh.frustumCulled = false;

    const brazierGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(DAWN_MAX_HDR, 1.44, 0.54),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const solarBrazierMesh = new THREE.Mesh(dg.solarBrazierGlow, brazierGlowMat);
    solarBrazierMesh.name = 'dawnLighthouseSolarBrazierCore';
    solarBrazierMesh.frustumCulled = false;

    const beamShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WAYBEACON_UV_NORMAL_VERT,
        fragmentShader: LIGHTHOUSE_BEAM_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uBeacon: { value: 1.0 },
          uBeamCore: { value: new THREE.Color(DAWN_MAX_HDR, 1.54, 0.72) },
          uBeamAmber: { value: new THREE.Color(1.62, 0.96, 0.24) },
        },
      }),
    );
    const beamConesMesh = new THREE.Mesh(dg.beamConesGeo, beamShaderMat);
    beamConesMesh.name = 'dawnLighthouseSweepingBeams';
    beamConesMesh.renderOrder = 3;
    beamConesMesh.frustumCulled = false;

    fresnelLensPivot.add(fresnelCageMesh, solarBrazierMesh, beamConesMesh);
    dawnRoot.add(dawnTowerMesh, dawnWindowsMesh, fresnelLensPivot);
    root.add(dawnRoot);

    const dawnRig: DawnSlotRig = {
      root: dawnRoot,
      fresnelLensPivot,
      beamConesMesh,
      windowGlowMat,
      brazierGlowMat,
      beamShaderMat,
    };

    // ------------------------------------------------------------------------
    // Kind 1: Frost Aurora Spire (`frost_aurora_spire`)
    // ------------------------------------------------------------------------
    const frostRoot = new THREE.Group();
    frostRoot.name = 'frost_aurora_spire';
    frostRoot.visible = false;

    const frostSpireMesh = new THREE.Mesh(fg.spireStatic, this.sharedStaticMat);
    frostSpireMesh.name = 'frostAuroraGraniteObeliskSpire';
    frostSpireMesh.frustumCulled = false;

    const spireRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.42, 1.48, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const frostRunesMesh = new THREE.Mesh(fg.spireRuneGlow, spireRuneMat);
    frostRunesMesh.name = 'frostAuroraCryoRuneBands';
    frostRunesMesh.frustumCulled = false;

    const cryoPrismPivot = new THREE.Group();
    cryoPrismPivot.name = 'cryoPrismPivot';
    cryoPrismPivot.position.set(0, 4.18, 0);

    const cryoPrismBezelMesh = new THREE.Mesh(fg.cryoPrismBezelStatic, this.sharedStaticMat);
    cryoPrismBezelMesh.name = 'frostAuroraCryoPrismCollars';
    cryoPrismBezelMesh.frustumCulled = false;

    const cryoPrismGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.56, 1.58, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const cryoPrismCoreMesh = new THREE.Mesh(fg.cryoPrismCoreGlow, cryoPrismGlowMat);
    cryoPrismCoreMesh.name = 'frostAuroraDiamondCryoPrism';
    cryoPrismCoreMesh.frustumCulled = false;
    cryoPrismPivot.add(cryoPrismBezelMesh, cryoPrismCoreMesh);

    const cryoIcePipsPivot = new THREE.Group();
    cryoIcePipsPivot.name = 'cryoIcePipsPivot';
    cryoIcePipsPivot.position.set(0, 4.18, 0);

    const icePipGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.62, 1.54, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const icePips: THREE.Group[] = [];
    for (let p = 0; p < CRYO_PIP_COUNT; p++) {
      const pipPivot = new THREE.Group();
      pipPivot.name = `frostAuroraIcePipPivot_${p}`;
      const pipBody = new THREE.Mesh(fg.icePipStatic, this.sharedStaticMat);
      pipBody.name = `frostAuroraIcePipCollar_${p}`;
      pipBody.frustumCulled = false;
      const pipCore = new THREE.Mesh(fg.icePipGlow, icePipGlowMat);
      pipCore.name = `frostAuroraIcePipCrystal_${p}`;
      pipCore.frustumCulled = false;
      pipPivot.add(pipBody, pipCore);
      cryoIcePipsPivot.add(pipPivot);
      icePips.push(pipPivot);
    }

    const auroraShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: AURORA_CURTAIN_VERT,
        fragmentShader: AURORA_CURTAIN_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uBeacon: { value: 1.0 },
          uAuroraEmerald: { value: new THREE.Color(0.24, 1.66, 1.18) },
          uAuroraCyan: { value: new THREE.Color(0.32, 1.52, FROST_MAX_HDR) },
          uAuroraViolet: { value: new THREE.Color(0.76, 0.42, 1.66) },
        },
      }),
    );
    const auroraCurtainMesh = new THREE.Mesh(fg.auroraCurtainGeo, auroraShaderMat);
    auroraCurtainMesh.name = 'frostAuroraCurtainRibbon';
    auroraCurtainMesh.renderOrder = 3;
    auroraCurtainMesh.frustumCulled = false;

    frostRoot.add(frostSpireMesh, frostRunesMesh, cryoPrismPivot, cryoIcePipsPivot, auroraCurtainMesh);
    root.add(frostRoot);

    const frostRig: FrostSlotRig = {
      root: frostRoot,
      cryoPrismPivot,
      cryoIcePipsPivot,
      icePips,
      auroraCurtainMesh,
      spireRuneMat,
      cryoPrismGlowMat,
      icePipGlowMat,
      auroraShaderMat,
    };

    // ------------------------------------------------------------------------
    // Kind 2: Sky Citadel Orrery (`sky_citadel_orrery`)
    // ------------------------------------------------------------------------
    const orreryRoot = new THREE.Group();
    orreryRoot.name = 'sky_citadel_orrery';
    orreryRoot.visible = false;

    const orreryPedestalMesh = new THREE.Mesh(og.pedestalStatic, this.sharedStaticMat);
    orreryPedestalMesh.name = 'skyCitadelAlabasterPedestal';
    orreryPedestalMesh.frustumCulled = false;

    const pedestalRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ORRERY_MAX_HDR, 1.42, 0.72),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const orreryPedestalRuneMesh = new THREE.Mesh(og.pedestalRuneGlow, pedestalRuneMat);
    orreryPedestalRuneMesh.name = 'skyCitadelPedestalCompassRunes';
    orreryPedestalRuneMesh.frustumCulled = false;

    // Outer armillary ring (`orreryRing1Pivot`, r = 1.16m)
    const orreryRing1Pivot = new THREE.Group();
    orreryRing1Pivot.name = 'orreryRing1Pivot';
    orreryRing1Pivot.position.set(0, 3.22, 0);
    const ring1Mesh = new THREE.Mesh(og.ring1Static, this.sharedStaticMat);
    ring1Mesh.name = 'skyCitadelOuterArmillaryRing';
    ring1Mesh.frustumCulled = false;
    const ring1GlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.54, 1.38, ORRERY_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const ring1GlowMesh = new THREE.Mesh(og.ring1Glow, ring1GlowMat);
    ring1GlowMesh.name = 'skyCitadelSapphireStarAura';
    ring1GlowMesh.frustumCulled = false;
    orreryRing1Pivot.add(ring1Mesh, ring1GlowMesh);

    // Middle armillary ring (`orreryRing2Pivot`, r = 0.90m)
    const orreryRing2Pivot = new THREE.Group();
    orreryRing2Pivot.name = 'orreryRing2Pivot';
    orreryRing2Pivot.position.set(0, 3.22, 0);
    const ring2Mesh = new THREE.Mesh(og.ring2Static, this.sharedStaticMat);
    ring2Mesh.name = 'skyCitadelMiddleArmillaryRing';
    ring2Mesh.frustumCulled = false;
    const ring2GlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.08, 1.46, ORRERY_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const ring2GlowMesh = new THREE.Mesh(og.ring2Glow, ring2GlowMat);
    ring2GlowMesh.name = 'skyCitadelSilverCrescentJewel';
    ring2GlowMesh.frustumCulled = false;
    orreryRing2Pivot.add(ring2Mesh, ring2GlowMesh);

    // Inner armillary ring (`orreryRing3Pivot`, r = 0.62m)
    const orreryRing3Pivot = new THREE.Group();
    orreryRing3Pivot.name = 'orreryRing3Pivot';
    orreryRing3Pivot.position.set(0, 3.22, 0);
    const ring3Mesh = new THREE.Mesh(og.ring3Static, this.sharedStaticMat);
    ring3Mesh.name = 'skyCitadelInnerArmillaryRing';
    ring3Mesh.frustumCulled = false;
    const ring3GlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ORRERY_MAX_HDR, 1.38, 0.52),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const ring3GlowMesh = new THREE.Mesh(og.ring3Glow, ring3GlowMat);
    ring3GlowMesh.name = 'skyCitadelGildedSunHalo';
    ring3GlowMesh.frustumCulled = false;
    orreryRing3Pivot.add(ring3Mesh, ring3GlowMesh);

    // Central astrolabe focal crystal (`zenithHubPivot` at y = 3.22m)
    const zenithHubPivot = new THREE.Group();
    zenithHubPivot.name = 'zenithHubPivot';
    zenithHubPivot.position.set(0, 3.22, 0);
    const zenithHubCageMesh = new THREE.Mesh(og.zenithHubStatic, this.sharedStaticMat);
    zenithHubCageMesh.name = 'skyCitadelZenithAstrolabeCage';
    zenithHubCageMesh.frustumCulled = false;
    const zenithHubGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ORRERY_MAX_HDR, 1.48, 0.88),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const zenithHubCoreMesh = new THREE.Mesh(og.zenithHubGlow, zenithHubGlowMat);
    zenithHubCoreMesh.name = 'skyCitadelZenithFocalCrystal';
    zenithHubCoreMesh.frustumCulled = false;
    zenithHubPivot.add(zenithHubCageMesh, zenithHubCoreMesh);

    // Vertical Dark-Indigo + Gold Starlight Zenith Column
    const starlightShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WAYBEACON_UV_NORMAL_VERT,
        fragmentShader: STARLIGHT_ZENITH_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uBeacon: { value: 1.0 },
          uDeepIndigo: { value: new THREE.Color(0.2, 0.24, 0.98) },
          uStarlightGold: { value: new THREE.Color(ORRERY_MAX_HDR, 1.44, 0.62) },
          uStarlightCyan: { value: new THREE.Color(0.56, 1.38, ORRERY_MAX_HDR) },
        },
      }),
    );
    const starlightColumnMesh = new THREE.Mesh(og.starlightColumnGeo, starlightShaderMat);
    starlightColumnMesh.name = 'skyCitadelStarlightZenithBeam';
    starlightColumnMesh.renderOrder = 3;
    starlightColumnMesh.frustumCulled = false;

    orreryRoot.add(
      orreryPedestalMesh,
      orreryPedestalRuneMesh,
      orreryRing1Pivot,
      orreryRing2Pivot,
      orreryRing3Pivot,
      zenithHubPivot,
      starlightColumnMesh,
    );
    root.add(orreryRoot);

    const orreryRig: OrrerySlotRig = {
      root: orreryRoot,
      orreryRing1Pivot,
      orreryRing2Pivot,
      orreryRing3Pivot,
      zenithHubPivot,
      starlightColumnMesh,
      pedestalRuneMat,
      ring1GlowMat,
      ring2GlowMat,
      ring3GlowMat,
      zenithHubGlowMat,
      starlightShaderMat,
    };

    // ------------------------------------------------------------------------
    // Kind 3: Eclipse Omen Monolith (`eclipse_omen_monolith`)
    // ------------------------------------------------------------------------
    const eclipseRoot = new THREE.Group();
    eclipseRoot.name = 'eclipse_omen_monolith';
    eclipseRoot.visible = false;

    const monolithBodyMesh = new THREE.Mesh(eg.monolithStatic, this.sharedStaticMat);
    monolithBodyMesh.name = 'eclipseOmenSplitBasaltMonolith';
    monolithBodyMesh.frustumCulled = false;

    const fissureGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ECLIPSE_FISSURE_HDR, 0.42, ECLIPSE_FISSURE_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const monolithFissureMesh = new THREE.Mesh(eg.monolithFissureGlow, fissureGlowMat);
    monolithFissureMesh.name = 'eclipseOmenCrimsonAmethystFissure';
    monolithFissureMesh.frustumCulled = false;

    const eclipseDiscPivot = new THREE.Group();
    eclipseDiscPivot.name = 'eclipseDiscPivot';
    eclipseDiscPivot.position.set(0, 4.25, 0);

    const eclipseDiscPlatesMesh = new THREE.Mesh(eg.eclipseDiscPlatesStatic, this.sharedStaticMat);
    eclipseDiscPlatesMesh.name = 'eclipseOmenFracturedDarkSunDisc';
    eclipseDiscPlatesMesh.frustumCulled = false;

    const cleftGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ECLIPSE_MAX_HDR, 1.38, 0.46),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const eclipseDiscCleftMesh = new THREE.Mesh(eg.eclipseDiscCleftGlow, cleftGlowMat);
    eclipseDiscCleftMesh.name = 'eclipseOmenDarkSunGoldCleft';
    eclipseDiscCleftMesh.frustumCulled = false;
    eclipseDiscPivot.add(eclipseDiscPlatesMesh, eclipseDiscCleftMesh);

    const coronaShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: WAYBEACON_UV_NORMAL_VERT,
        fragmentShader: ECLIPSE_BEACON_CORONA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uBeacon: { value: 1.0 },
          uEclipseGold: { value: new THREE.Color(ECLIPSE_MAX_HDR, 1.36, 0.44) },
          uCrimsonAmethyst: { value: new THREE.Color(1.52, 0.24, 1.62) },
        },
      }),
    );
    const eclipseCoronaMesh = new THREE.Mesh(eg.eclipseCoronaGeo, coronaShaderMat);
    eclipseCoronaMesh.name = 'eclipseOmenCoronaRing';
    eclipseCoronaMesh.position.set(0, 4.25, 0);
    eclipseCoronaMesh.renderOrder = 3;
    eclipseCoronaMesh.frustumCulled = false;

    const omenShardsPivot = new THREE.Group();
    omenShardsPivot.name = 'omenShardsPivot';
    omenShardsPivot.position.set(0, 0, 0);

    const omenShardTipMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ECLIPSE_MAX_HDR, 1.24, 1.54),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const omenShards: THREE.Group[] = [];
    for (let s = 0; s < OMEN_SHARD_COUNT; s++) {
      const shardPivot = new THREE.Group();
      shardPivot.name = `eclipseOmenShardPivot_${s}`;
      const shardBody = new THREE.Mesh(eg.omenShardStatic, this.sharedStaticMat);
      shardBody.name = `eclipseOmenShardBody_${s}`;
      shardBody.frustumCulled = false;
      const shardTip = new THREE.Mesh(eg.omenShardTipGlow, omenShardTipMat);
      shardTip.name = `eclipseOmenShardTip_${s}`;
      shardTip.frustumCulled = false;
      shardPivot.add(shardBody, shardTip);
      omenShardsPivot.add(shardPivot);
      omenShards.push(shardPivot);
    }

    eclipseRoot.add(
      monolithBodyMesh,
      monolithFissureMesh,
      eclipseDiscPivot,
      eclipseCoronaMesh,
      omenShardsPivot,
    );
    root.add(eclipseRoot);

    const eclipseRig: EclipseSlotRig = {
      root: eclipseRoot,
      eclipseDiscPivot,
      eclipseCoronaMesh,
      omenShardsPivot,
      omenShards,
      fissureGlowMat,
      cleftGlowMat,
      coronaShaderMat,
      omenShardTipMat,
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
      targetBeacon: 1,
      beaconFactor: 1,
      proximityFactor: 0,
      root,
      dawn: dawnRig,
      frost: frostRig,
      orrery: orreryRig,
      eclipse: eclipseRig,
    };
  }

  private bindSlot(slot: WaybeaconSlot, entry: WaybeaconInstance, kindIdx: number): void {
    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : 1.0;
    const targetBeacon = resolveTargetBeacon(entry);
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
    slot.targetBeacon = targetBeacon;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    slot.dawn.root.visible = kindIdx === 0;
    slot.frost.root.visible = kindIdx === 1;
    slot.orrery.root.visible = kindIdx === 2;
    slot.eclipse.root.visible = kindIdx === 3;

    if (entry.snapBeacon === true) {
      slot.beaconFactor = targetBeacon;
    } else if (changedKindOrId) {
      slot.beaconFactor = entry.snapBeacon === false ? 0 : targetBeacon;
    }

    if (changedKindOrId) {
      slot.proximityFactor = 0;
      const basePhase = safeSeed * TAU;
      slot.dawn.beamShaderMat.uniforms.uPhase.value = basePhase;
      slot.frost.auroraShaderMat.uniforms.uPhase.value = basePhase;
      slot.orrery.starlightShaderMat.uniforms.uPhase.value = basePhase;
      slot.eclipse.coronaShaderMat.uniforms.uPhase.value = basePhase;
    }
  }

  private resetSlot(slot: WaybeaconSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.targetBeacon = 0;
    slot.beaconFactor = 0;
    slot.proximityFactor = 0;
    slot.root.visible = false;
    slot.dawn.root.visible = false;
    slot.frost.root.visible = false;
    slot.orrery.root.visible = false;
    slot.eclipse.root.visible = false;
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

  setBeacon(entry: WaybeaconInstance): boolean {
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

  removeBeacon(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncBeacons(
    entries: readonly WaybeaconInstance[],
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

    const proxSmooth = safeDt > 0 ? 1 - Math.exp(-safeDt * 4.8) : 1;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      // Smoothly ramp `beaconFactor` toward `targetBeacon` over `dt`
      if (safeDt > 0 && slot.beaconFactor !== slot.targetBeacon) {
        const diff = slot.targetBeacon - slot.beaconFactor;
        const rampRate = diff > 0 ? 1.25 : 1.75;
        const maxStep = safeDt * rampRate;
        if (Math.abs(diff) <= maxStep) {
          slot.beaconFactor = slot.targetBeacon;
        } else {
          slot.beaconFactor = clamp(slot.beaconFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      // Compute subtle proximity resonance boost within WAYBEACONS_PROXIMITY_RADIUS (12.0m)
      let targetProx = 0;
      if (hasCamPos) {
        const dx = cx - slot.x;
        const dy = hasCamY ? cy - slot.y : 0;
        const dz = cz - slot.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < WAYBEACONS_PROXIMITY_RADIUS) {
          targetProx = smoothstep(WAYBEACONS_PROXIMITY_RADIUS, 2.0, dist);
        }
      }
      slot.proximityFactor = clamp(lerp(slot.proximityFactor, targetProx, proxSmooth), 0, 1);

      this.animateSlot(slot, safeTime);
    }
  }

  private animateSlot(slot: WaybeaconSlot, time: number): void {
    const kindIdx = slot.kindIdx;
    if (kindIdx < 0 || kindIdx > 3) return;

    const b = clamp(slot.beaconFactor, 0, 1);
    const litActive = b >= 0.02;
    const prox = clamp(slot.proximityFactor, 0, 1) * b;
    const phase = slot.seed * TAU;
    const breath = 0.93 + 0.07 * Math.sin(time * 2.2 + phase);

    // Subtle dignified ember when dormant (0.15), radiant beacon when lit (<= 1.0), boosted by camPos proximity
    const archLum = clamp(lerp(0.15, 0.86, b) + prox * 0.14, 0.12, 1.0) * breath;
    const coreLum = clamp(lerp(0.18, 0.88, b) + prox * 0.12, 0.14, 1.0) * breath;
    const shaderBeacon = clamp(b * (0.86 + prox * 0.14), 0, 1);

    if (kindIdx === 0) {
      // Kind 0: Dawn Lighthouse Beacon (`dawn_lighthouse_beacon`)
      const rig = slot.dawn;
      const sweepSpeed = lerp(0.08, 0.84, b) + prox * 0.18;
      rig.fresnelLensPivot.rotation.set(0, time * sweepSpeed + phase + 1.25, 0);

      rig.beamConesMesh.visible = litActive;
      rig.beamShaderMat.uniforms.uTime.value = time;
      rig.beamShaderMat.uniforms.uBeacon.value = litActive ? shaderBeacon : 0;

      setClampedRGB(
        SCRATCH_COLOR,
        DAWN_MAX_HDR * archLum,
        1.32 * archLum,
        0.46 * archLum,
        DAWN_MAX_HDR,
      );
      rig.windowGlowMat.color.copy(SCRATCH_COLOR);

      setClampedRGB(
        SCRATCH_COLOR,
        DAWN_MAX_HDR * coreLum,
        1.44 * coreLum,
        0.54 * coreLum,
        DAWN_MAX_HDR,
      );
      rig.brazierGlowMat.color.copy(SCRATCH_COLOR);
      return;
    }

    if (kindIdx === 1) {
      // Kind 1: Frost Aurora Spire (`frost_aurora_spire`)
      const rig = slot.frost;
      const hover = Math.sin(time * 1.8 + phase) * (0.015 + b * 0.042 + prox * 0.014);
      const prismSpin = lerp(0.12, 0.78, b) + prox * 0.22;

      rig.cryoPrismPivot.position.set(0, 4.18 + hover, 0);
      rig.cryoPrismPivot.rotation.set(
        Math.sin(time * 1.05 + phase) * (0.04 + b * 0.08),
        time * prismSpin + phase,
        Math.cos(time * 0.92 + phase) * (0.04 + b * 0.07),
      );

      // Orbiting ice-ring pips circling cleanly inside the 3 frost-prongs
      rig.cryoIcePipsPivot.position.set(0, 4.18 + hover * 0.65, 0);
      const pipOrbitSpeed = lerp(0.14, 0.92, b) + prox * 0.24;
      for (let p = 0; p < CRYO_PIP_COUNT; p++) {
        const pip = rig.icePips[p];
        const frac = p / CRYO_PIP_COUNT;
        const ang = frac * TAU - time * pipOrbitSpeed + phase;
        const rad = 0.56 + 0.03 * Math.sin(time * 1.9 + p * 1.2 + phase);
        const py = Math.sin(time * 1.65 + frac * TAU * 2.0 + phase) * (0.08 + b * 0.14);
        pip.position.set(Math.cos(ang) * rad, py, Math.sin(ang) * rad);
        pip.rotation.set(time * 1.35 + p, ang, time * 1.05 + p);
        const sc = 0.72 + b * 0.26 + 0.12 * Math.sin(time * 2.3 + p * 1.7 + phase);
        pip.scale.set(sc, sc, sc);
      }

      rig.auroraCurtainMesh.visible = litActive;
      rig.auroraShaderMat.uniforms.uTime.value = time;
      rig.auroraShaderMat.uniforms.uBeacon.value = litActive ? shaderBeacon : 0;

      setClampedRGB(
        SCRATCH_COLOR,
        0.42 * archLum,
        1.48 * archLum,
        FROST_MAX_HDR * archLum,
        FROST_MAX_HDR,
      );
      rig.spireRuneMat.color.copy(SCRATCH_COLOR);

      setClampedRGB(
        SCRATCH_COLOR,
        0.56 * coreLum,
        1.58 * coreLum,
        FROST_MAX_HDR * coreLum,
        FROST_MAX_HDR,
      );
      rig.cryoPrismGlowMat.color.copy(SCRATCH_COLOR);

      setClampedRGB(
        SCRATCH_COLOR,
        0.62 * coreLum,
        1.54 * coreLum,
        FROST_MAX_HDR * coreLum,
        FROST_MAX_HDR,
      );
      rig.icePipGlowMat.color.copy(SCRATCH_COLOR);
      return;
    }

    if (kindIdx === 2) {
      // Kind 2: Sky Citadel Orrery (`sky_citadel_orrery`)
      const rig = slot.orrery;
      const rateScale = lerp(0.1, 1.0, b) + prox * 0.24;

      // 3 counter-rotating brass armillary rings around distinct tilted celestial axes
      rig.orreryRing1Pivot.rotation.set(
        0.34 + Math.sin(time * 0.42 * rateScale + phase) * 0.12,
        time * 0.48 * rateScale + phase,
        0.18 + Math.cos(time * 0.36 * rateScale + phase) * 0.08,
      );
      rig.orreryRing2Pivot.rotation.set(
        -0.46 + Math.cos(time * 0.56 * rateScale + phase) * 0.16,
        -time * 0.74 * rateScale - phase,
        0.52 + Math.sin(time * 0.48 * rateScale + phase) * 0.12,
      );
      rig.orreryRing3Pivot.rotation.set(
        0.62 + Math.sin(time * 0.72 * rateScale + phase) * 0.18,
        time * 1.08 * rateScale + phase * 1.4,
        -0.38 + Math.cos(time * 0.64 * rateScale + phase) * 0.14,
      );

      // Central zenith astrolabe focal crystal
      rig.zenithHubPivot.rotation.set(
        Math.sin(time * 0.9 + phase) * 0.22,
        -time * 0.92 * rateScale + phase,
        Math.cos(time * 0.8 + phase) * 0.22,
      );

      rig.starlightColumnMesh.visible = litActive;
      rig.starlightShaderMat.uniforms.uTime.value = time;
      rig.starlightShaderMat.uniforms.uBeacon.value = litActive ? shaderBeacon : 0;

      setClampedRGB(
        SCRATCH_COLOR,
        ORRERY_MAX_HDR * archLum,
        1.42 * archLum,
        0.72 * archLum,
        ORRERY_MAX_HDR,
      );
      rig.pedestalRuneMat.color.copy(SCRATCH_COLOR);

      setClampedRGB(
        SCRATCH_COLOR,
        0.54 * coreLum,
        1.38 * coreLum,
        ORRERY_MAX_HDR * coreLum,
        ORRERY_MAX_HDR,
      );
      rig.ring1GlowMat.color.copy(SCRATCH_COLOR);

      setClampedRGB(
        SCRATCH_COLOR,
        1.08 * coreLum,
        1.46 * coreLum,
        ORRERY_MAX_HDR * coreLum,
        ORRERY_MAX_HDR,
      );
      rig.ring2GlowMat.color.copy(SCRATCH_COLOR);

      setClampedRGB(
        SCRATCH_COLOR,
        ORRERY_MAX_HDR * coreLum,
        1.38 * coreLum,
        0.52 * coreLum,
        ORRERY_MAX_HDR,
      );
      rig.ring3GlowMat.color.copy(SCRATCH_COLOR);

      setClampedRGB(
        SCRATCH_COLOR,
        ORRERY_MAX_HDR * coreLum,
        1.48 * coreLum,
        0.88 * coreLum,
        ORRERY_MAX_HDR,
      );
      rig.zenithHubGlowMat.color.copy(SCRATCH_COLOR);
      return;
    }

    // Kind 3: Eclipse Omen Monolith (`eclipse_omen_monolith`)
    const rig = slot.eclipse;
    const hover = Math.sin(time * 1.45 + phase) * (0.015 + b * 0.042 + prox * 0.015);
    const discSpin = lerp(0.08, 0.44, b) + prox * 0.16;

    // Hovering fractured Dark-Sun Eclipse Disc (y = 4.25m)
    rig.eclipseDiscPivot.position.set(0, 4.25 + hover, 0);
    rig.eclipseDiscPivot.rotation.set(
      0.1 * Math.sin(time * 0.78 + phase),
      time * discSpin + phase,
      0.08 * Math.cos(time * 0.66 + phase),
    );

    // Razor-crisp crimson-amethyst & gold eclipse corona encircling the Dark-Sun disc
    rig.eclipseCoronaMesh.visible = litActive;
    rig.eclipseCoronaMesh.position.set(0, 4.25 + hover, 0);
    rig.eclipseCoronaMesh.rotation.set(
      0.08 * Math.sin(time * 0.62 + phase),
      0.14 * Math.cos(time * 0.5 + phase),
      time * 0.22 + phase,
    );
    rig.coronaShaderMat.uniforms.uTime.value = time;
    rig.coronaShaderMat.uniforms.uBeacon.value = litActive ? shaderBeacon : 0;

    // 8 Slowly Rising Faceted Obsidian & Gold-Tipped Omen Shards (`r = 1.25..1.45m`, `y = 0.82..4.42m`)
    const riseRate = lerp(0.04, 0.17, b) + prox * 0.05;
    const orbitRate = lerp(0.05, 0.34, b) + prox * 0.12;
    for (let s = 0; s < OMEN_SHARD_COUNT; s++) {
      const sh = rig.omenShards[s];
      const frac = s / OMEN_SHARD_COUNT;
      const rawCycle = (frac + time * riseRate + slot.seed) % 1;
      const cycle = rawCycle < 0 ? rawCycle + 1 : rawCycle;
      const ang = frac * TAU + time * orbitRate + phase + cycle * 0.85;
      const rad = 1.27 + (s % 3) * 0.08 + 0.03 * Math.sin(time * 1.2 + s * 1.4 + phase);
      const sy = lerp(0.84, 4.42, cycle);
      sh.position.set(Math.cos(ang) * rad, sy, Math.sin(ang) * rad);
      sh.rotation.set(
        0.24 * Math.sin(time * 1.1 + s * 1.3 + phase),
        ang + time * 0.72,
        0.2 * Math.cos(time * 0.95 + s * 1.7 + phase),
      );
      const env = Math.sin(cycle * Math.PI);
      const sc = clamp(0.28 + env * (0.56 + b * 0.24), 0.22, 1.08);
      sh.scale.set(sc, sc, sc);
    }

    // Deep smoldering ember when dormant (0.08) for dramatic Dormant -> Lit fissure contrast
    const fissureLum = clamp(lerp(0.08, 0.86, b) + prox * 0.14, 0.06, 1.0) * breath;
    setClampedRGB(
      SCRATCH_COLOR,
      ECLIPSE_FISSURE_HDR * fissureLum,
      0.42 * fissureLum,
      ECLIPSE_FISSURE_HDR * fissureLum,
      ECLIPSE_FISSURE_HDR,
    );
    rig.fissureGlowMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(
      SCRATCH_COLOR,
      ECLIPSE_MAX_HDR * coreLum,
      1.38 * coreLum,
      0.46 * coreLum,
      ECLIPSE_MAX_HDR,
    );
    rig.cleftGlowMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(
      SCRATCH_COLOR,
      ECLIPSE_MAX_HDR * coreLum,
      1.24 * coreLum,
      1.54 * coreLum,
      ECLIPSE_MAX_HDR,
    );
    rig.omenShardTipMat.color.copy(SCRATCH_COLOR);
  }

  getBeaconFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].beaconFactor;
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
