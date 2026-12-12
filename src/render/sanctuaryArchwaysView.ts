// Sculpted 3D Sanctuary Memorial Archways & Elemental Processional Portals (`SanctuaryArchwaysView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive monumental
// sanctuary memorial archways and elemental processional portals across PeoplsCraft biomes
// (front facing +Z, walkable passage along Z, strict flush grounding minY = 0.0000):
//   1. Solar Triumph Archway (`solar_triumph_archway`, Dawn Promenade — Gilded Triumph Grace,
//      auraRadiusM = 20, clearSpanM = 2.5, clearHeightM = 3.15, ~4.5m W x 4.95m H, minY = 0.0000):
//      - Twin 2-tier chamfered ivory-limestone & antique-bronze stepped plinths (y = 0.00..0.58m)
//        at x = +-1.75m (inner clearance 2.52m >= 2.50m) supporting fluted Corinthian-Roman piers
//        with 4 engaged fluted half-columns per pier, laurel oath-medallion niches, and scroll capitals.
//      - Semicircular 3-ribbed coffered triumphal arch vault (springline y = 2.34m, inner soffit
//        crown y = 3.62m) with 13 carved radiating voussoirs, bronze coffer rosettes, spandrel
//        wing-scrolls, dentil cornice entablature, and attic cresting flanked by bronze urn finials.
//      - Radiant gilded sunburst keystone crest (y = 4.52..4.95m) with rotating filigree solar wheel
//        & molten-amber solar heart (<= 1.78 HDR), dual front/rear keystone medallions, subtle upper
//        arch dawn-shimmer veil (alpha <= 0.22), rising faceted dawn ember motes, and twin crimson-gold
//        swallowtail pennants suspended from forward-projecting bronze crossbars (z = +0.62m) strictly
//        clear of pier faces (`rotation.order = 'ZYX'`).
//   2. Glacial Vault Archway (`glacial_vault_archway`, Frost Causeway — Sapphire Vault Ward,
//      auraRadiusM = 18, clearSpanM = 2.4, clearHeightM = 3.25, ~4.4m W x 5.05m H, minY = 0.0000):
//      - Twin stepped dark frost-granite hexagonal plinths (y = 0.00..0.60m, inner clearance 2.42m)
//        braced by outward-angled faceted blue-ice buttress shards and compound clustered Arctic-slate
//        & hammered-silver Gothic colonnette piers with chevron shaft-rings and ice-leaf capitals.
//      - Pointed two-center Gothic lancet vault (inner soffit apex y = 4.24m) with 3 layered swept
//        archivolts, 14 silver-and-sapphire crocket cusps, lancet spandrel tracery, twin faceted
//        sapphire pier pinnacles, and a soaring central finial spire (y = 5.05m).
//      - Suspended faceted sapphire & hammered-silver cryo-chandelier (`chandelierPivot` at y = 4.18m,
//        bottom >= 3.34m > 3.25m, `rotation.order = 'ZYX'`), contoured pointed-arch cold mist curtain
//        (x in [-1.14, +1.14], y in [2.62, 4.18], alpha <= 0.22, <= 1.76 HDR, smooth edge fade), and
//        orbiting faceted frost-crystal motes.
//   3. Tempest Gale Archway (`tempest_gale_archway`, Sky Span — Tempest Tailwind Stride,
//      auraRadiusM = 22, clearSpanM = 2.6, clearHeightM = 3.20, ~4.7m W x 5.15m H, minY = 0.0000):
//      - Twin chamfered octagonal storm-slate & riveted-copper plinths (y = 0.00..0.62m, inner
//        clearance 2.62m >= 2.60m) supporting armored storm-slate pylon piers reinforced with diagonal
//        copper girder struts, tiered ceramic lightning insulators, and glowing cobalt conduits.
//      - Sweeping parabolic riveted-copper & brass sky-span Warren-truss arch (underside >= 3.52m,
//        crown y = 4.38m) with outward storm-vane wing fins, twin pier lightning-rod finials, and a
//        spinning 4-cup brass wind-vane anemometer crown (y = 4.62..5.15m, <= 1.78 HDR).
//      - Twin offset brass wind-chimes suspended from forward-cantilevered copper pier brackets
//        (`z = +0.80m`, `>= 25cm` clear of piers, `>= 59cm` clear of truss underside, strictly outside
//        the walkable span, `rotation.order = 'ZYX'`), plus 4 overhead spiraling gale ribbons
//        (`segs = 28`, y in [3.72, 5.06], alpha <= 0.24, <= 1.78 HDR) and storm-spark motes.
//   4. Nightlord Omen Archway (`nightlord_omen_archway`, Abyssal Approach — Obsidian Omen Resolve,
//      auraRadiusM = 24, clearSpanM = 2.5, clearHeightM = 3.30, ~4.8m W x 5.30m H, minY = 0.0000):
//      - Twin 3-tier chamfered volcanic-basalt & burnished-gold plinths (y = 0.00..0.64m, inner
//        clearance 2.52m >= 2.50m, outer max XZ radius <= 2.31m <= 2.34m) inlaid with pale-violet
//        rune channels, supporting fluted Gothic obsidian & dark-gold piers with horned corbels and
//        pointed outer pinnacles.
//      - Pointed abyssal eclipse vault (inner soffit apex y = 4.32m) with 3 swept dark-gold & obsidian
//        archivolts, 11 glowing violet voussoir glyphs, and a sculpted eclipsed golden crescent &
//        obsidian omen halo crown (y = 4.65..5.30m).
//      - Suspended hexagonal dark-gold dusk-vow lantern (`lanternPivot` at y = 4.24m, bottom >= 3.38m,
//        `rotation.order = 'ZYX'`), contoured upper-reveal soft dusk shimmer veil (alpha <= 0.22,
//        <= 1.78 HDR, smooth organic aurora curves), and 8 orbiting faceted obsidian rune shards at
//        R_orbit = 2.58m (>= 24cm strictly outside outer pier silhouettes across all 360 deg).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, fluted, beveled, turned, ribbed, and swept sculpted geometry.
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`SANCTUARY_ARCHWAY_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) on ALL geometry.
//   - Zero per-frame heap allocations inside `setArchway`, `place`, `removeArchway`,
//     `syncArchways`, `setArchwayConsecrated`, `getConsecratedFactor`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type SanctuaryArchwayKind =
  | 'solar_triumph_archway'
  | 'glacial_vault_archway'
  | 'tempest_gale_archway'
  | 'nightlord_omen_archway';

export const SANCTUARY_ARCHWAY_KINDS = [
  'solar_triumph_archway',
  'glacial_vault_archway',
  'tempest_gale_archway',
  'nightlord_omen_archway',
] as const;

export const SANCTUARY_ARCHWAY_MAX_HDR = 1.8;
export const SANCTUARY_ARCHWAY_PROXIMITY_RADIUS = 18.0;
export const SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE = 8;
export const SANCTUARY_ARCHWAY_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const SANCTUARY_ARCHWAY_MAX_VERT_COLOR = 0.9;

export interface SanctuaryArchwaySpec {
  readonly kind: SanctuaryArchwayKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly auraRadiusM: number;
  readonly clearSpanM: number;
  readonly clearHeightM: number;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const SANCTUARY_ARCHWAY_SPECS: Readonly<
  Record<SanctuaryArchwayKind, SanctuaryArchwaySpec>
> = {
  solar_triumph_archway: {
    kind: 'solar_triumph_archway',
    label: 'Solar Triumph Archway',
    roleTheme: 'Dawn Promenade — Gilded Triumph Grace',
    auraRadiusM: 20,
    clearSpanM: 2.5,
    clearHeightM: 3.15,
    footprintRadius: 2.35,
    approxWidth: 4.5,
    approxHeight: 4.95,
    accentHex: 0xffb84d,
  },
  glacial_vault_archway: {
    kind: 'glacial_vault_archway',
    label: 'Glacial Vault Archway',
    roleTheme: 'Frost Causeway — Sapphire Vault Ward',
    auraRadiusM: 18,
    clearSpanM: 2.4,
    clearHeightM: 3.25,
    footprintRadius: 2.3,
    approxWidth: 4.4,
    approxHeight: 5.05,
    accentHex: 0x6ce8ff,
  },
  tempest_gale_archway: {
    kind: 'tempest_gale_archway',
    label: 'Tempest Gale Archway',
    roleTheme: 'Sky Span — Tempest Tailwind Stride',
    auraRadiusM: 22,
    clearSpanM: 2.6,
    clearHeightM: 3.2,
    footprintRadius: 2.45,
    approxWidth: 4.7,
    approxHeight: 5.15,
    accentHex: 0x56cbff,
  },
  nightlord_omen_archway: {
    kind: 'nightlord_omen_archway',
    label: 'Nightlord Omen Archway',
    roleTheme: 'Abyssal Approach — Obsidian Omen Resolve',
    auraRadiusM: 24,
    clearSpanM: 2.5,
    clearHeightM: 3.3,
    footprintRadius: 2.5,
    approxWidth: 4.8,
    approxHeight: 5.3,
    accentHex: 0xb660ff,
  },
};

export interface SanctuaryArchwaySlot {
  id: string;
  kind: SanctuaryArchwayKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  consecrated?: boolean;
  active?: boolean;
}

export interface SanctuaryArchwayPlacementInput {
  id: string;
  kind: SanctuaryArchwayKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  consecrated?: boolean;
  active?: boolean;
}

export interface SanctuaryArchwayModelOptions {
  consecrated?: boolean;
  active?: boolean;
  seed?: number;
}

export interface SanctuaryArchwayModelResult {
  root: THREE.Group;
  kind: SanctuaryArchwayKind;
  update: (dt: number, time: number, consecratedBlend?: number) => void;
  dispose: () => void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < SANCTUARY_ARCHWAY_TOP_CAP_MAX_LINEAR_LUMA (0.65)

const SOLAR_ACCENT_MAX_HDR = 1.76;
const SOLAR_HEART_MAX_HDR = 1.78;
const SOLAR_EMBER_MAX_HDR = 1.76;
const SOLAR_VEIL_MAX_HDR = 1.76;

const GLACIAL_RUNE_MAX_HDR = 1.74;
const GLACIAL_CHANDELIER_MAX_HDR = 1.76;
const GLACIAL_MOTE_MAX_HDR = 1.74;
const GLACIAL_MIST_MAX_HDR = 1.74;

const TEMPEST_CONDUIT_MAX_HDR = 1.74;
const TEMPEST_CORE_MAX_HDR = 1.78;
const TEMPEST_GALE_MAX_HDR = 1.78;
const TEMPEST_SPARK_MAX_HDR = 1.76;

const NIGHTLORD_RUNE_MAX_HDR = 1.74;
const NIGHTLORD_LANTERN_MAX_HDR = 1.78;
const NIGHTLORD_SHARD_MAX_HDR = 1.76;
const NIGHTLORD_VEIL_MAX_HDR = 1.76;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'solar_triumph_archway':
      return 0;
    case 'glacial_vault_archway':
      return 1;
    case 'tempest_gale_archway':
      return 2;
    case 'nightlord_omen_archway':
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
  maxVal = SANCTUARY_ARCHWAY_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, SANCTUARY_ARCHWAY_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Sanctuary Archways Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Solar Triumph Archway
  ivoryLimestone: { base: [0.64, 0.59, 0.5], rim: [0.81, 0.76, 0.65], ao: 0.28, spec: 0.22, rimStr: 0.36 },
  ivoryWarmMid: { base: [0.51, 0.46, 0.38], rim: [0.72, 0.66, 0.56], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  ivoryShadow: { base: [0.34, 0.3, 0.25], rim: [0.56, 0.5, 0.42], ao: 0.36, spec: 0.18, rimStr: 0.4 },
  darkBronze: { base: [0.24, 0.17, 0.1], rim: [0.58, 0.43, 0.22], ao: 0.32, spec: 0.54, rimStr: 0.48 },
  antiqueBronze: { base: [0.44, 0.31, 0.15], rim: [0.76, 0.57, 0.3], ao: 0.26, spec: 0.56, rimStr: 0.48 },
  hammeredGold: { base: [0.72, 0.54, 0.19], rim: [0.89, 0.75, 0.38], ao: 0.2, spec: 0.6, rimStr: 0.46 },
  crimsonVelvet: { base: [0.46, 0.1, 0.12], rim: [0.78, 0.28, 0.24], ao: 0.32, spec: 0.2, rimStr: 0.44 },
  crimsonDeep: { base: [0.3, 0.06, 0.08], rim: [0.6, 0.2, 0.18], ao: 0.36, spec: 0.18, rimStr: 0.42 },

  // 2. Glacial Vault Archway
  frostGraniteDark: { base: [0.15, 0.19, 0.27], rim: [0.42, 0.51, 0.64], ao: 0.36, spec: 0.22, rimStr: 0.44 },
  frostGraniteMid: { base: [0.26, 0.32, 0.42], rim: [0.54, 0.64, 0.77], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  carvedSlate: { base: [0.18, 0.23, 0.32], rim: [0.48, 0.59, 0.74], ao: 0.34, spec: 0.28, rimStr: 0.46 },
  hammeredSilver: { base: [0.52, 0.58, 0.68], rim: [0.81, 0.87, 0.93], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  sapphireCrystal: { base: [0.11, 0.38, 0.72], rim: [0.46, 0.82, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.56 },
  deepSapphire: { base: [0.08, 0.22, 0.52], rim: [0.36, 0.68, 0.9], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  frostIceFacet: { base: [0.31, 0.61, 0.81], rim: [0.68, 0.88, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.52 },

  // 3. Tempest Gale Archway
  stormSlateDark: { base: [0.15, 0.2, 0.29], rim: [0.43, 0.52, 0.66], ao: 0.36, spec: 0.24, rimStr: 0.46 },
  stormSlateMid: { base: [0.24, 0.31, 0.42], rim: [0.53, 0.63, 0.77], ao: 0.32, spec: 0.26, rimStr: 0.44 },
  dragonBronze: { base: [0.32, 0.23, 0.12], rim: [0.66, 0.49, 0.25], ao: 0.28, spec: 0.56, rimStr: 0.48 },
  rivetedCopper: { base: [0.56, 0.3, 0.17], rim: [0.84, 0.56, 0.35], ao: 0.24, spec: 0.58, rimStr: 0.5 },
  verdigrisCopper: { base: [0.15, 0.43, 0.4], rim: [0.44, 0.74, 0.7], ao: 0.28, spec: 0.48, rimStr: 0.48 },
  antiqueBrass: { base: [0.62, 0.47, 0.19], rim: [0.86, 0.72, 0.37], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  ceramicInsulator: { base: [0.42, 0.47, 0.55], rim: [0.7, 0.78, 0.88], ao: 0.26, spec: 0.36, rimStr: 0.44 },

  // 4. Nightlord Omen Archway
  volcanicBasalt: { base: [0.13, 0.12, 0.17], rim: [0.38, 0.33, 0.49], ao: 0.36, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.21, 0.19, 0.27], rim: [0.48, 0.42, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.5, 0.32, 0.72], ao: 0.32, spec: 0.58, rimStr: 0.56 },
  obsidianFacet: { base: [0.16, 0.13, 0.24], rim: [0.58, 0.4, 0.8], ao: 0.28, spec: 0.56, rimStr: 0.56 },
  darkGold: { base: [0.48, 0.35, 0.14], rim: [0.8, 0.62, 0.29], ao: 0.24, spec: 0.58, rimStr: 0.5 },
  eclipseGold: { base: [0.71, 0.53, 0.19], rim: [0.89, 0.73, 0.38], ao: 0.22, spec: 0.58, rimStr: 0.48 },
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
  eulerOrder: THREE.EulerOrder = 'ZYX',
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1])
      ? clamp(cArr[o + 1], 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR)
      : 0;
    let b = Number.isFinite(cArr[o + 2])
      ? clamp(cArr[o + 2], 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR)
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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR);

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
  eulerOrder: THREE.EulerOrder = 'ZYX',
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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, SANCTUARY_ARCHWAY_MAX_VERT_COLOR);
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
  eulerOrder: THREE.EulerOrder = 'ZYX',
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
 * Sweeps a beveled octagonal architectural rib/arch/strut cross-section along any 3D polyline.
 * Uses explicit `refAxis` to prevent torsion twist on vertical/XY planar arches.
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
 * Symmetric faceted bipyramidal gem/mote/crystal core centered strictly at `(0, 0, 0)`.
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
 * Sculpted vertical crescent horn arc in the local XY plane (`y = 0` at lower belly cradle,
 * sweeping upward into two curved golden crescent horns at `y > 0`).
 */
function buildRawVerticalCrescent(
  radius: number,
  spanRad: number,
  segs: number,
  maxHalfW: number,
  maxHalfT: number,
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const hws: number[] = [];
  const hts: number[] = [];
  const startA = -Math.PI * 0.5 - spanRad * 0.5;
  const endA = -Math.PI * 0.5 + spanRad * 0.5;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = lerp(startA, endA, t);
    const bulge = Math.pow(Math.sin(t * Math.PI), 0.7);
    const x = Math.cos(a) * radius;
    const y = radius + Math.sin(a) * radius;
    pts.push([x, y, 0]);
    hws.push(Math.max(0.006, maxHalfW * (0.2 + 0.8 * bulge)));
    hts.push(Math.max(0.005, maxHalfT * (0.28 + 0.72 * bulge)));
  }
  return buildRawSweptRib(pts, hws, hts, { capEnds: true, bevelRatio: 0.34, refAxis: [0, 0, 1] });
}

/**
 * Sculpted swallowtail ceremonial cloth pennant with organic rippled folds and thickness,
 * hanging downward from `y = 0` to `y = -length` in local space.
 */
function buildRawSwallowtailPennant(
  width: number,
  length: number,
  thickness: number,
  notchDepth: number,
): THREE.BufferGeometry {
  const rows = 14;
  const cols = 8;
  const pos: number[] = [];
  const idx: number[] = [];

  const stride = cols + 1;
  const layerVerts = (rows + 1) * stride;

  // Front (face = +1) and Back (face = -1) skins for solid two-sided cloth volume
  for (let side = 0; side < 2; side++) {
    const sign = side === 0 ? 1 : -1;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const halfW = width * 0.5 * lerp(1.0, 0.84, v);
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const s = u * 2 - 1; // -1..+1 across width
        const x = s * halfW;
        // Swallowtail V-notch carves up at center bottom
        const notchLift = (1 - Math.abs(s)) * notchDepth * smoothstep(0.65, 1.0, v);
        const y = -(v * length - notchLift);
        // Sculpted pleated cloth folds + gentle outward forward drape (+Z)
        const pleat = Math.sin(s * Math.PI * 2.0) * 0.014 * smoothstep(0.05, 0.85, v);
        const drape = Math.sin(v * Math.PI) * 0.022;
        const z = drape + pleat + sign * (thickness * 0.5);
        pos.push(x, y, z);
      }
    }
  }

  // Front & back faces
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const fA = r * stride + c;
      const fB = (r + 1) * stride + c;
      idx.push(fA, fB, fA + 1);
      idx.push(fA + 1, fB, fB + 1);

      const bA = layerVerts + fA;
      const bB = layerVerts + fB;
      idx.push(bA, bA + 1, bB);
      idx.push(bA + 1, bB + 1, bB);
    }
  }

  // Stitch side hems
  for (let r = 0; r < rows; r++) {
    const flA = r * stride;
    const flB = (r + 1) * stride;
    idx.push(flA, layerVerts + flA, flB);
    idx.push(flB, layerVerts + flA, layerVerts + flB);

    const frA = r * stride + cols;
    const frB = (r + 1) * stride + cols;
    idx.push(frA, frB, layerVerts + frA);
    idx.push(frB, layerVerts + frB, layerVerts + frA);
  }

  // Stitch top & bottom swallowtail edges
  for (let c = 0; c < cols; c++) {
    idx.push(c, c + 1, layerVerts + c);
    idx.push(c + 1, layerVerts + c + 1, layerVerts + c);

    const btA = rows * stride + c;
    idx.push(btA, layerVerts + btA, btA + 1);
    idx.push(btA + 1, layerVerts + btA, layerVerts + btA + 1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Contoured UV-mapped pointed Gothic arch reveal veil (pure `position + normal + uv`).
 * Strictly conforms to a pointed arch contour inside `x in [-halfSpan, +halfSpan]` and
 * `y in [yBottom, yApex]` with gentle 3D wave depth and zero rectangular box corners.
 */
function buildUvPointedArchVeil(opts: {
  halfSpan: number;
  yBottom: number;
  yApex: number;
  zCenter?: number;
  zWaveAmp?: number;
  rows?: number;
  cols?: number;
  archPower?: number;
}): THREE.BufferGeometry {
  const rows = opts.rows ?? 16;
  const cols = opts.cols ?? 18;
  const zCenter = opts.zCenter ?? 0;
  const zWaveAmp = opts.zWaveAmp ?? 0.045;
  const archPower = opts.archPower ?? 0.68;

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = cols + 1;

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = lerp(opts.yBottom, opts.yApex, v);
    // Pointed Gothic arch width envelope: full span at yBottom, smoothly curving to sharp apex at v = 1
    const archHalfW = opts.halfSpan * Math.pow(Math.max(0, 1 - v), archPower);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const s = u * 2 - 1; // -1..+1 across reveal
      const x = s * archHalfW;
      const z =
        zCenter +
        Math.sin(s * Math.PI * 1.5 + v * 2.2) * zWaveAmp * (1 - s * s * 0.7) * Math.sin(v * Math.PI);
      pos.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rows; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let c = 0; c < cols; c++) {
      idx.push(rowA + c, rowA + c + 1, rowB + c);
      idx.push(rowA + c + 1, rowB + c + 1, rowB + c);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Contoured UV-mapped semicircular upper arch veil (pure `position + normal + uv`).
 * Strictly conforms to a semicircular upper arch intrados inside `x in [-radius, +radius]`.
 */
function buildUvSemicircularArchVeil(opts: {
  radius: number;
  ySpring: number;
  yBottom: number;
  zCenter?: number;
  rows?: number;
  cols?: number;
}): THREE.BufferGeometry {
  const rows = opts.rows ?? 14;
  const cols = opts.cols ?? 18;
  const zCenter = opts.zCenter ?? 0;

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = cols + 1;
  const yApex = opts.ySpring + opts.radius;

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = lerp(opts.yBottom, yApex - 0.02, v);
    const dy = Math.max(0, y - opts.ySpring);
    const archHalfW = Math.sqrt(Math.max(0, opts.radius * opts.radius - dy * dy));
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const s = u * 2 - 1;
      const x = s * archHalfW;
      const z = zCenter + Math.sin(s * Math.PI + v * 2.0) * 0.03 * Math.sin(v * Math.PI);
      pos.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rows; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let c = 0; c < cols; c++) {
      idx.push(rowA + c, rowA + c + 1, rowB + c);
      idx.push(rowA + c + 1, rowB + c + 1, rowB + c);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * High-tessellation UV-mapped aerodynamic gale ribbon swept along a 3D overhead spiral path
 * (`segs = 28`, pure `position + normal + uv`, WebGL2 safe).
 */
function buildUvAerodynamicGaleRibbon(
  points: readonly (readonly [number, number, number])[],
  halfWidth: number,
  twistTurns = 0.65,
): THREE.BufferGeometry {
  const nPts = points.length;
  const cols = 3;
  const stride = cols + 1;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  let nx = 0;
  let ny = 1;
  let nz = 0;

  for (let i = 0; i < nPts; i++) {
    const v = nPts > 1 ? i / (nPts - 1) : 0;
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

    // Keep ribbon basis smoothly parallel-transported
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

    const tw = v * TAU * twistTurns;
    const cT = Math.cos(tw);
    const sT = Math.sin(tw);
    const ux = nx * cT + bx * sT;
    const uy = ny * cT + by * sT;
    const uz = nz * cT + bz * sT;
    const vx = -nx * sT + bx * cT;
    const vy = -ny * sT + by * cT;
    const vz = -nz * sT + bz * cT;

    const env = 0.25 + 0.75 * Math.sin(v * Math.PI);
    const hw = halfWidth * env;

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const s = u * 2 - 1;
      const cup = 0.022 * (1 - s * s);
      pos.push(
        p[0] + ux * (s * hw) + vx * cup,
        p[1] + uy * (s * hw) + vy * cup,
        p[2] + uz * (s * hw) + vz * cup,
      );
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < nPts - 1; i++) {
    const rowA = i * stride;
    const rowB = (i + 1) * stride;
    for (let c = 0; c < cols; c++) {
      idx.push(rowA + c, rowA + c + 1, rowB + c);
      idx.push(rowA + c + 1, rowB + c + 1, rowB + c);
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

const SANCTUARY_ARCHWAY_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Solar Triumph Archway: Ultra-Sheer Dawn Sunbeam Arch Shimmer (`alpha <= 0.22`, `<= 1.76` HDR)
const SOLAR_ARCH_SHIMMER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uConsecrated;
uniform vec3 uWarmAmber;
uniform vec3 uSunGold;
uniform vec3 uDawnRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uConsecrated, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.75 + 1.15 * k) + uPhase;

  float edgeX = smoothstep(0.0, 0.24, u) * (1.0 - smoothstep(0.76, 1.0, u));
  float vBottom = 0.16 * (1.0 - abs(u * 2.0 - 1.0)) + 0.05 * sin(u * 9.0 + t);
  float edgeY = pow(smoothstep(vBottom, 0.62, v), 1.7) * (1.0 - smoothstep(0.78, 1.0, v));
  float rayA = sin((u - 0.5) * 9.5 + v * 3.8 - t * 1.4) * 0.5 + 0.5;
  float rayB = sin((u - 0.5) * 6.2 - v * 2.4 + t * 0.95) * 0.5 + 0.5;
  float sheen = pow(rayA * 0.6 + rayB * 0.4, 1.45);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.1);

  float mask = edgeX * edgeY * (0.34 + 0.66 * sheen) * (0.24 + 0.76 * k);
  if (mask < 0.002) discard;

  vec3 col = mix(uWarmAmber, uSunGold, clamp(sheen * 0.58 + v * 0.42, 0.0, 1.0));
  col += uDawnRim * (0.14 + fresnel * (0.24 + 0.36 * k));
  col = min(col, vec3(1.8));

  float alpha = clamp(edgeX * edgeY * (0.014 + 0.105 * sheen + 0.048 * fresnel) * (0.3 + 0.7 * k), 0.0, 0.16);
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 2. Glacial Vault Archway: Sheer Pointed-Arch Cold Mist Curtain (`alpha <= 0.22`, `<= 1.74` HDR)
const GLACIAL_ARCH_MIST_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uConsecrated;
uniform vec3 uDeepSapphire;
uniform vec3 uCryoMist;
uniform vec3 uFrostRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uConsecrated, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.65 + 1.0 * k) + uPhase;

  // Smooth organic pointed-arch contour fade with upward-arching feathered lower hem
  float edgeX = smoothstep(0.0, 0.26, u) * (1.0 - smoothstep(0.74, 1.0, u));
  float vBottom = 0.16 * (1.0 - abs(u * 2.0 - 1.0)) + 0.05 * sin(u * 9.0 + t);
  float edgeY = pow(smoothstep(vBottom, 0.62, v), 1.7) * pow(1.0 - smoothstep(0.72, 1.0, v), 1.35);

  float wispA = sin(u * 6.2831853 * 1.4 - t * 0.92 + v * 4.2) * 0.5 + 0.5;
  float wispB = sin(u * 6.2831853 * 0.9 + t * 0.64 - v * 3.1) * 0.5 + 0.5;
  float mist = pow(wispA * 0.58 + wispB * 0.42, 1.35);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.2);

  float density = edgeX * edgeY * (0.36 + 0.64 * mist) * (0.28 + 0.72 * k);
  if (density < 0.002) discard;

  vec3 col = mix(uDeepSapphire, uCryoMist, clamp(mist * 0.62 + fresnel * 0.38, 0.0, 1.0));
  col += uFrostRim * pow(fresnel, 1.8) * (0.16 + 0.34 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(edgeX * edgeY * (0.016 + 0.11 * mist + 0.055 * fresnel) * (0.3 + 0.7 * k), 0.0, 0.17);
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Tempest Gale Archway: Overhead Spiraling Gale Ribbons (`alpha <= 0.24`, `<= 1.78` HDR)
const TEMPEST_GALE_RIBBON_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uConsecrated;
uniform vec3 uCobaltStream;
uniform vec3 uSkyCyan;
uniform vec3 uStormGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uConsecrated, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.6 + 2.6 * k) + uPhase;

  float edgeU = smoothstep(0.0, 0.28, u) * (1.0 - smoothstep(0.72, 1.0, u));
  float edgeV = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.84, 1.0, v));

  float streakA = sin(v * 14.0 - t * 3.8 + u * 3.14159) * 0.5 + 0.5;
  float streakB = sin(v * 22.0 - t * 5.2 - u * 2.5) * 0.5 + 0.5;
  float gale = pow(streakA * 0.65 + streakB * 0.35, 1.3);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.9);

  float flow = edgeU * edgeV * (0.35 + 0.65 * gale) * (0.28 + 0.72 * k);
  if (flow < 0.012) discard;

  vec3 col = mix(uCobaltStream, uSkyCyan, clamp(gale * 0.72 + (1.0 - abs(u - 0.5) * 2.0) * 0.28, 0.0, 1.0));
  col = mix(col, uStormGold, clamp(fresnel * streakB * (0.22 + 0.36 * k), 0.0, 1.0));
  col = min(col, vec3(1.8));

  float alpha = clamp(edgeU * edgeV * (0.03 + 0.15 * gale + 0.08 * fresnel) * (0.34 + 0.66 * k), 0.0, 0.24);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 4. Nightlord Omen Archway: Smooth Organic Dusk Shimmer Veil (`alpha <= 0.22`, `<= 1.76` HDR)
const NIGHTLORD_DUSK_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uConsecrated;
uniform vec3 uVelvetIndigo;
uniform vec3 uPaleViolet;
uniform vec3 uEclipseGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uConsecrated, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.58 + 0.92 * k) + uPhase;

  // Smooth organic curtain fade inside upper pointed eclipse reveal with upward-arching lower feather
  float edgeX = smoothstep(0.0, 0.26, u) * (1.0 - smoothstep(0.74, 1.0, u));
  float vBottom = 0.16 * (1.0 - abs(u * 2.0 - 1.0)) + 0.05 * sin(u * 9.0 + t);
  float edgeY = pow(smoothstep(vBottom, 0.62, v), 1.7) * pow(1.0 - smoothstep(0.72, 1.0, v), 1.35);

  float waveA = sin(u * 4.4 + v * 3.2 - t * 0.95) * 0.5 + 0.5;
  float waveB = sin(u * 2.8 - v * 2.3 + t * 0.62) * 0.5 + 0.5;
  float aurora = pow(waveA * 0.6 + waveB * 0.4, 1.35);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.1);

  float shimmer = edgeX * edgeY * (0.35 + 0.65 * aurora) * (0.28 + 0.72 * k);
  if (shimmer < 0.002) discard;

  vec3 col = mix(uVelvetIndigo, uPaleViolet, clamp(aurora * 0.66 + fresnel * 0.34, 0.0, 1.0));
  col += uEclipseGold * pow(fresnel, 2.0) * aurora * (0.18 + 0.36 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(edgeX * edgeY * (0.016 + 0.11 * aurora + 0.055 * fresnel) * (0.3 + 0.7 * k), 0.0, 0.17);
  if (alpha < 0.002) discard;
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, SANCTUARY_ARCHWAY_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Archway 1: Solar Triumph Archway (`solar_triumph_archway`)
//    Dawn Promenade — Gilded Triumph Grace (~4.5m W x 4.95m H, clear 2.5m x 3.15m)
// ============================================================================

interface SolarTriumphGeos {
  archSolid: THREE.BufferGeometry;
  accentsGlow: THREE.BufferGeometry;
  solarWheelSolid: THREE.BufferGeometry;
  solarHeartGlow: THREE.BufferGeometry;
  pennantSolid: THREE.BufferGeometry;
  dawnEmbersGlow: THREE.BufferGeometry;
  shimmerVeil: THREE.BufferGeometry;
}

interface SolarTriumphRig {
  root: THREE.Group;
  solarWheelPivot: THREE.Group;
  pennantPivotL: THREE.Group;
  pennantPivotR: THREE.Group;
  dawnEmbersPivot: THREE.Group;
  accentsMat: THREE.MeshBasicMaterial;
  solarHeartMat: THREE.MeshBasicMaterial;
  dawnEmbersMat: THREE.MeshBasicMaterial;
  shimmerVeilMat: THREE.ShaderMaterial;
}

function buildSolarTriumphGeos(): SolarTriumphGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];
  const wheelParts: THREE.BufferGeometry[] = [];
  const heartParts: THREE.BufferGeometry[] = [];
  const pennantParts: THREE.BufferGeometry[] = [];
  const emberParts: THREE.BufferGeometry[] = [];

  const pierX = 1.75;

  // --- A. Twin 2-Tier Ivory-Limestone & Bronze Plinths + Fluted Corinthian Piers (x = +-1.75m) ---
  for (let side = -1; side <= 1; side += 2) {
    const px = side * pierX;

    // Tier 1 Plinth (strictly flush y = 0.00..0.28m, x in [1.26, 2.24] -> inner span 2.52m >= 2.50m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.98, 0.28, 1.12, 0.07),
      TONE.ivoryLimestone,
      px,
      0.0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Bronze plinth base-band collar
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.0, 0.055, 1.14, 0.04),
      TONE.darkBronze,
      px,
      0.24,
      0,
    );
    // Tier 2 Dado Plinth (y = 0.28..0.58m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.88, 0.3, 1.0, 0.06, { topTaperX: 0.96, topTaperZ: 0.96 }),
      TONE.ivoryWarmMid,
      px,
      0.28,
      0,
    );
    // Molded bronze plinth cap
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.92, 0.055, 1.04, 0.04),
      TONE.antiqueBronze,
      px,
      0.55,
      0,
    );

    // Core Pier Shaft (y = 0.58..2.46m, x in [1.37, 2.13], z in [-0.41, +0.41])
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.76, 1.88, 0.82, 0.05),
      TONE.ivoryLimestone,
      px,
      0.58,
      0,
    );

    // Recessed warm-shadow niche panels + bronze triumphal laurel medallions on front & rear (+Z/-Z)
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const zFace = zSign * 0.41;
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.36, 1.24, 0.05, 0.02),
        TONE.ivoryShadow,
        px,
        0.92,
        zFace,
      );
      placeTonePart(
        solidParts,
        buildRawFacetedRing(0.145, 0.022, 6, 16, 0.9),
        TONE.hammeredGold,
        px,
        1.54,
        zFace + zSign * 0.03,
        Math.PI * 0.5,
        0,
        0,
      );
      placeLuminousPart(
        accentParts,
        buildRawFacetedGem(0.085, 0.085, 0.085, 8),
        [0.9, 0.72, 0.34],
        [0.72, 0.36, 0.12],
        px,
        1.54,
        zFace + zSign * 0.035,
        0,
        0,
        0,
        1,
        1,
        0.45,
      );
      // Vertical golden oath-rune inlay bar below medallion
      placeLuminousPart(
        accentParts,
        buildRawChamferedBlock(0.045, 0.44, 0.026, 0.008),
        [0.9, 0.74, 0.34],
        [0.74, 0.38, 0.12],
        px,
        0.98,
        zFace + zSign * 0.028,
      );
    }

    // 4 Engaged Fluted Corinthian Half-Columns per Pier (front/rear, inner/outer corners)
    for (let cxSign = -1; cxSign <= 1; cxSign += 2) {
      for (let czSign = -1; czSign <= 1; czSign += 2) {
        const colX = px + cxSign * 0.33;
        const colZ = czSign * 0.36;
        // Fluted column shaft with Attic base & Corinthian flared capital
        placeTonePart(
          solidParts,
          buildRawTurnedLoft(
            [
              { y: 0.58, rx: 0.125 },
              { y: 0.65, rx: 0.115 },
              { y: 0.72, rx: 0.095, fluteAmp: 0.065 },
              { y: 1.52, rx: 0.091, fluteAmp: 0.065 },
              { y: 2.26, rx: 0.086, fluteAmp: 0.065 },
              { y: 2.33, rx: 0.104 },
              { y: 2.46, rx: 0.132 },
              { y: 2.52, rx: 0.14 },
            ],
            14,
            { fluteLobes: 8 },
          ),
          TONE.ivoryLimestone,
          colX,
          0,
          colZ,
        );
        // Gilded necking ring & Corinthian scroll collar
        placeTonePart(
          solidParts,
          buildRawFacetedRing(0.106, 0.016, 6, 14),
          TONE.hammeredGold,
          colX,
          2.33,
          colZ,
        );
      }
    }

    // Pier Impost Capital Entablature (y = 2.48..2.68m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.96, 0.12, 1.04, 0.04),
      TONE.ivoryWarmMid,
      px,
      2.48,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.02, 0.08, 1.1, 0.03),
      TONE.antiqueBronze,
      px,
      2.59,
      0,
    );

    // Upper Pier Spandrel Pilaster rising to main cornice (y = 2.66..4.02m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.78, 1.36, 0.84, 0.05),
      TONE.ivoryLimestone,
      px,
      2.66,
      0,
    );
    // Decorative bronze triumphal vertical pilaster strips on outer pier flanks
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.08, 1.24, 0.56, 0.02),
      TONE.antiqueBronze,
      px + side * 0.4,
      2.72,
      0,
    );

    // Forward-Projecting Bronze Banner Cantilever Bracket & Crossbar (z = +0.66m, >= 12cm clear of pier!)
    // Bracket projects from z = +0.36m to z = +0.68m at y = 2.31..2.40m
    const bracketPts: [number, number, number][] = [
      [px, 2.31, 0.36],
      [px, 2.36, 0.49],
      [px, 2.39, 0.6],
      [px, 2.4, 0.68],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(bracketPts, [0.045, 0.038, 0.032, 0.028], [0.04, 0.034, 0.028, 0.024], {
        refAxis: [1, 0, 0],
      }),
      TONE.antiqueBronze,
    );
    // Horizontal bronze banner crossbar at (px, 2.39, +0.66) spanning width 0.62m
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: -0.33, rx: 0.018 },
          { y: -0.29, rx: 0.034 },
          { y: -0.25, rx: 0.02 },
          { y: 0.25, rx: 0.02 },
          { y: 0.29, rx: 0.034 },
          { y: 0.33, rx: 0.018 },
        ],
        10,
      ),
      TONE.hammeredGold,
      px,
      2.39,
      0.66,
      0,
      0,
      Math.PI * 0.5,
    );

    // Flanking Attic Bronze Eagle-Finial Urns atop entablature (x = +-1.75m, y = 4.48..4.86m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 4.48, rx: 0.2 },
          { y: 4.54, rx: 0.13 },
          { y: 4.66, rx: 0.21, fluteAmp: 0.06 },
          { y: 4.74, rx: 0.15 },
          { y: 4.79, rx: 0.17 },
          { y: 4.86, rx: 0.02 },
        ],
        14,
        { fluteLobes: 8 },
      ),
      TONE.antiqueBronze,
      px,
      0,
      0,
    );
    placeLuminousPart(
      accentParts,
      buildRawFacetedGem(0.065, 0.11, 0.05, 8),
      [0.9, 0.78, 0.38],
      [0.74, 0.4, 0.12],
      px,
      4.84,
      0,
    );
  }

  // --- B. Semicircular Coffered Triumphal Arch Vault (springline y = 2.34m, R_in = 1.28m, crown = 3.62m) ---
  const archSpringY = 2.34;
  const archSegs = 24;
  const ribRadii = [1.34, 1.5, 1.66];
  const ribHalfT = [0.43, 0.46, 0.48];
  const ribTones = [TONE.antiqueBronze, TONE.ivoryLimestone, TONE.ivoryWarmMid];

  for (let rIdx = 0; rIdx < ribRadii.length; rIdx++) {
    const rad = ribRadii[rIdx];
    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    const hts: number[] = [];
    for (let i = 0; i <= archSegs; i++) {
      // Strictly monotonic angle from PI -> 0 (left pier to right pier)
      const a = Math.PI - (i / archSegs) * Math.PI;
      pts.push([Math.cos(a) * rad, archSpringY + Math.sin(a) * rad, 0]);
      hws.push(rIdx === 1 ? 0.1 : 0.065);
      hts.push(ribHalfT[rIdx]);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(pts, hws, hts, { refAxis: [0, 0, 1], bevelRatio: 0.28 }),
      ribTones[rIdx],
    );
  }

  // 13 Radiating Carved Stone Voussoir Blocks & Inner Coffer Gold Rosettes
  const voussoirCount = 13;
  for (let i = 0; i < voussoirCount; i++) {
    const t = (i + 0.5) / voussoirCount;
    const a = Math.PI - t * Math.PI;
    const isKey = i === 6;
    const midR = isKey ? 1.56 : 1.52;
    const vx = Math.cos(a) * midR;
    const vy = archSpringY + Math.sin(a) * midR;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(isKey ? 0.34 : 0.2, isKey ? 0.44 : 0.32, isKey ? 1.02 : 0.94, 0.03, {
        topTaperX: 1.18,
        bottomTaperX: 0.86,
      }),
      isKey ? TONE.hammeredGold : i % 2 === 0 ? TONE.ivoryLimestone : TONE.ivoryWarmMid,
      vx,
      vy,
      0,
      0,
      0,
      a - Math.PI * 0.5,
    );
    // Inner vault bronze coffer rosette medallion
    const rx = Math.cos(a) * 1.32;
    const ry = archSpringY + Math.sin(a) * 1.32;
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.065, 0.032, 0.032, 8),
      TONE.hammeredGold,
      rx,
      ry,
      0,
      0,
      0,
      a + Math.PI * 0.5,
    );
  }

  // Spandrel Fill Masonry & Sculpted Gilded Laurel Wing-Scrolls (left & right upper arch corners)
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.72, 0.56, 0.78, 0.04, { bottomTaperX: 0.48 }),
      TONE.ivoryWarmMid,
      side * 1.14,
      3.46,
      0,
    );
    // Front & rear gilded spandrel scroll reliefs
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const scrollPts: [number, number, number][] = [
        [side * 1.46, 3.36, zSign * 0.42],
        [side * 1.32, 3.64, zSign * 0.43],
        [side * 1.04, 3.84, zSign * 0.43],
        [side * 0.74, 3.9, zSign * 0.42],
      ];
      placeTonePart(
        solidParts,
        buildRawSweptRib(scrollPts, [0.042, 0.036, 0.03, 0.022], [0.025, 0.025, 0.022, 0.018], {
          refAxis: [0, 0, zSign],
        }),
        TONE.hammeredGold,
      );
    }
  }

  // --- C. Grand Triumphal Entablature, Dentil Cornice & Attic Parapet (y = 3.98..4.60m) ---
  // Architrave beam
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(4.42, 0.14, 0.96, 0.04),
    TONE.ivoryLimestone,
    0,
    3.98,
    0,
  );
  // Sculpted frieze with bronze trim & glowing dawn oath-inscription bars
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(4.3, 0.2, 0.9, 0.03),
    TONE.ivoryShadow,
    0,
    4.12,
    0,
  );
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    // Glowing dawn inscription ribbons flanking center keystone
    for (let side = -1; side <= 1; side += 2) {
      placeLuminousPart(
        accentParts,
        buildRawChamferedBlock(1.25, 0.055, 0.03, 0.008),
        [0.9, 0.74, 0.34],
        [0.74, 0.38, 0.12],
        side * 1.18,
        4.19,
        zSign * 0.455,
      );
    }
    // 13 projecting dentil cornice blocks
    for (let d = -6; d <= 6; d++) {
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.14, 0.08, 0.1, 0.015),
        TONE.ivoryLimestone,
        d * 0.32,
        4.3,
        zSign * 0.47,
      );
    }
    // Front & rear keystone sunburst medallions at arch apex (y = 3.84m)
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.18, 0.028, 6, 16),
      TONE.hammeredGold,
      0,
      3.84,
      zSign * 0.51,
      Math.PI * 0.5,
      0,
      0,
    );
    placeLuminousPart(
      accentParts,
      buildRawFacetedGem(0.11, 0.11, 0.11, 8),
      [0.9, 0.78, 0.38],
      [0.76, 0.42, 0.14],
      0,
      3.84,
      zSign * 0.52,
      0,
      0,
      0,
      1,
      1,
      0.5,
    );
  }
  // Projecting Cornice Cap (width = 4.50m, y = 4.37..4.49m)
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(4.5, 0.12, 1.08, 0.04, { bottomTaperX: 0.96, bottomTaperZ: 0.94 }),
    TONE.ivoryLimestone,
    0,
    4.37,
    0,
  );
  // Bronze cornice crown molding & central attic pedestal (y = 4.47..4.60m)
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(4.36, 0.05, 0.96, 0.022),
    TONE.antiqueBronze,
    0,
    4.47,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.42, 0.11, 0.68, 0.035, { topTaperX: 0.88 }),
    TONE.ivoryWarmMid,
    0,
    4.49,
    0,
  );
  // Sculpted Bronze Sunburst Cradle Stem rising cleanly behind the rotating wheel (y = 4.59..5.07m, z = -0.085m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.59, rx: 0.088 },
        { y: 4.64, rx: 0.064 },
        { y: 4.72, rx: 0.046 },
        { y: 4.94, rx: 0.034 },
        { y: 5.04, rx: 0.044 },
        { y: 5.1, rx: 0.036 },
      ],
      10,
    ),
    TONE.antiqueBronze,
    0,
    0,
    -0.085,
  );
  // Horizontal bronze axle pin seating wheel hub solidly to cradle stem (z = -0.085..0.0 at y = 5.07m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: -0.095, rx: 0.028 },
        { y: -0.05, rx: 0.024 },
        { y: 0.0, rx: 0.024 },
      ],
      8,
    ),
    TONE.hammeredGold,
    0,
    5.07,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Flanking gilded acroterion scroll-buttresses atop attic pedestal (strictly outside 0.46m wheel swing circle)
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [side * 0.58, 4.59, 0],
          [side * 0.54, 4.69, 0],
          [side * 0.48, 4.76, 0],
        ],
        [0.048, 0.038, 0.026],
        [0.056, 0.046, 0.034],
        { refAxis: [0, 0, 1] },
      ),
      TONE.hammeredGold,
    );
  }

  // --- D. Animated Radiant Sunburst Keystone Crest (`solarWheelPivot` at (0, 5.07, 0), proudly clear at y = 4.61..5.53m) ---
  placeTonePart(
    wheelParts,
    buildRawFacetedRing(0.24, 0.026, 6, 20),
    TONE.hammeredGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    wheelParts,
    buildRawFacetedRing(0.15, 0.018, 6, 16),
    TONE.antiqueBronze,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 12 Alternating Long & Short Hammered-Gold Sunburst Rays
  const rayCount = 12;
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * TAU;
    const isLong = i % 2 === 0;
    const rayLen = isLong ? 0.24 : 0.15;
    const rx = Math.cos(a) * 0.19;
    const ry = Math.sin(a) * 0.19;
    placeTonePart(
      wheelParts,
      buildRawTaperedSpire(isLong ? 0.038 : 0.026, 0.026, rayLen, 6),
      isLong ? TONE.hammeredGold : TONE.antiqueBronze,
      rx,
      ry,
      0,
      0,
      0,
      a - Math.PI * 0.5,
    );
  }
  // Glowing Solar Heart Gem centered in wheel
  placeLuminousPart(
    heartParts,
    buildRawFacetedGem(0.135, 0.135, 0.135, 10),
    [0.9, 0.8, 0.4],
    [0.78, 0.44, 0.14],
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    0.72,
  );

  // --- E. Sculpted Swallowtail Crimson-Velvet & Gold-Trimmed Pennant (`pennantSolid`, local pivot at y = 0) ---
  placeTonePart(
    pennantParts,
    buildRawSwallowtailPennant(0.46, 1.32, 0.026, 0.24),
    TONE.crimsonVelvet,
    0,
    0,
    0,
  );
  // Gold embroidered top header bar & twin vertical trim bands
  placeTonePart(
    pennantParts,
    buildRawChamferedBlock(0.48, 0.065, 0.044, 0.014),
    TONE.hammeredGold,
    0,
    -0.06,
    0.008,
  );
  placeTonePart(
    pennantParts,
    buildRawFacetedRing(0.11, 0.016, 6, 14),
    TONE.hammeredGold,
    0,
    -0.56,
    0.038,
    Math.PI * 0.5,
    0,
    0,
  );
  // Weighted bronze bottom tassels at swallowtail tips
  for (let ts = -1; ts <= 1; ts += 2) {
    placeTonePart(
      pennantParts,
      buildRawTaperedSpire(0.026, 0.026, 0.11, 6),
      TONE.hammeredGold,
      ts * 0.18,
      -1.31,
      0.015,
      Math.PI,
      0,
      0,
    );
  }

  // --- F. Rising Faceted Dawn Ember Motes (`dawnEmbersGlow`, R_orbit = 2.56m strictly clear of piers/cornice across 360 deg!) ---
  const emberCount = 12;
  const SOLAR_EMBER_ORBIT_R = 2.56;
  for (let i = 0; i < emberCount; i++) {
    const a = (i / emberCount) * TAU;
    const ex = Math.cos(a) * SOLAR_EMBER_ORBIT_R;
    const ey = 2.75 + (i % 4) * 0.42;
    const ez = Math.sin(a) * SOLAR_EMBER_ORBIT_R;
    placeLuminousPart(
      emberParts,
      buildRawFacetedGem(0.042, 0.068, 0.052, 6),
      [0.9, 0.78, 0.36],
      [0.74, 0.38, 0.1],
      ex,
      ey,
      ez,
    );
  }

  // --- G. Sheer Golden Dawn Arch Shimmer Veil (`shimmerVeil`, strictly inside upper arch reveal) ---
  const shimmerVeil = buildUvSemicircularArchVeil({
    radius: 1.18,
    ySpring: 2.38,
    yBottom: 2.68,
    zCenter: 0,
    rows: 12,
    cols: 16,
  });

  return {
    archSolid: mergeSculptedGeos(solidParts, true, true),
    accentsGlow: mergeSculptedGeos(accentParts, true, false),
    solarWheelSolid: mergeSculptedGeos(wheelParts, true, false),
    solarHeartGlow: mergeSculptedGeos(heartParts, true, false),
    pennantSolid: mergeSculptedGeos(pennantParts, true, false),
    dawnEmbersGlow: mergeSculptedGeos(emberParts, true, false),
    shimmerVeil,
  };
}

function instantiateSolarTriumphRig(
  geos: SolarTriumphGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): SolarTriumphRig {
  const root = new THREE.Group();
  root.name = `${prefix}_solar_triumph_root`;

  const solidMesh = new THREE.Mesh(geos.archSolid, solidMat);
  solidMesh.name = `${prefix}_solar_triumph_solid`;
  root.add(solidMesh);

  const accentsMat = createLuminousMat(
    `${prefix}_solar_accents_mat`,
    1.15,
    0.72,
    0.24,
    SOLAR_ACCENT_MAX_HDR,
    matsOut,
  );
  const accentsMesh = new THREE.Mesh(geos.accentsGlow, accentsMat);
  accentsMesh.name = `${prefix}_solar_triumph_accents`;
  root.add(accentsMesh);

  // Rotating sunburst keystone crest proudly atop bronze cradle stem (y = 5.07m)
  const solarWheelPivot = new THREE.Group();
  solarWheelPivot.name = `${prefix}_solar_wheel_pivot`;
  solarWheelPivot.position.set(0, 5.07, 0);
  const solarWheelMesh = new THREE.Mesh(geos.solarWheelSolid, solidMat);
  solarWheelMesh.name = `${prefix}_solar_wheel_solid`;
  solarWheelPivot.add(solarWheelMesh);

  const solarHeartMat = createLuminousMat(
    `${prefix}_solar_heart_mat`,
    1.45,
    0.96,
    0.34,
    SOLAR_HEART_MAX_HDR,
    matsOut,
  );
  const solarHeartMesh = new THREE.Mesh(geos.solarHeartGlow, solarHeartMat);
  solarHeartMesh.name = `${prefix}_solar_heart_glow`;
  solarWheelPivot.add(solarHeartMesh);
  root.add(solarWheelPivot);

  // Twin forward-projecting swaying triumph pennants (`z = +0.66m`, `rotation.order = 'ZYX'`)
  const pennantPivotL = new THREE.Group();
  pennantPivotL.name = `${prefix}_solar_pennant_left_pivot`;
  pennantPivotL.rotation.order = 'ZYX';
  pennantPivotL.position.set(-1.75, 2.38, 0.66);
  const pennantMeshL = new THREE.Mesh(geos.pennantSolid, solidMat);
  pennantMeshL.name = `${prefix}_solar_pennant_left_mesh`;
  pennantPivotL.add(pennantMeshL);
  root.add(pennantPivotL);

  const pennantPivotR = new THREE.Group();
  pennantPivotR.name = `${prefix}_solar_pennant_right_pivot`;
  pennantPivotR.rotation.order = 'ZYX';
  pennantPivotR.position.set(1.75, 2.38, 0.66);
  const pennantMeshR = new THREE.Mesh(geos.pennantSolid, solidMat);
  pennantMeshR.name = `${prefix}_solar_pennant_right_mesh`;
  pennantPivotR.add(pennantMeshR);
  root.add(pennantPivotR);

  // Rising dawn ember motes
  const dawnEmbersPivot = new THREE.Group();
  dawnEmbersPivot.name = `${prefix}_solar_embers_pivot`;
  const dawnEmbersMat = createLuminousMat(
    `${prefix}_solar_embers_mat`,
    1.4,
    0.9,
    0.3,
    SOLAR_EMBER_MAX_HDR,
    matsOut,
  );
  const dawnEmbersMesh = new THREE.Mesh(geos.dawnEmbersGlow, dawnEmbersMat);
  dawnEmbersMesh.name = `${prefix}_solar_embers_mesh`;
  dawnEmbersPivot.add(dawnEmbersMesh);
  root.add(dawnEmbersPivot);

  // Sheer upper arch dawn shimmer veil
  const shimmerVeilMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_ARCHWAY_UV_NORMAL_VERT,
    fragmentShader: SOLAR_ARCH_SHIMMER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uConsecrated: { value: 0 },
      uWarmAmber: { value: makeClampedColor(1.64, 1.18, 0.52, SOLAR_VEIL_MAX_HDR) },
      uSunGold: { value: makeClampedColor(1.76, 1.48, 0.86, SOLAR_VEIL_MAX_HDR) },
      uDawnRim: { value: makeClampedColor(1.76, 1.6, 1.12, SOLAR_VEIL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  shimmerVeilMat.name = `${prefix}_solar_shimmer_veil_mat`;
  matsOut.push(shimmerVeilMat);

  const shimmerVeilMesh = new THREE.Mesh(geos.shimmerVeil, shimmerVeilMat);
  shimmerVeilMesh.name = `${prefix}_solar_shimmer_veil_mesh`;
  shimmerVeilMesh.renderOrder = 3;
  root.add(shimmerVeilMesh);

  return {
    root,
    solarWheelPivot,
    pennantPivotL,
    pennantPivotR,
    dawnEmbersPivot,
    accentsMat,
    solarHeartMat,
    dawnEmbersMat,
    shimmerVeilMat,
  };
}

function animateSolarTriumphRig(
  rig: SolarTriumphRig,
  time: number,
  consecrated: number,
  phase: number,
): void {
  const k = clamp(consecrated, 0, 1);
  const t = time + phase;

  rig.shimmerVeilMat.uniforms.uTime.value = time;
  rig.shimmerVeilMat.uniforms.uConsecrated.value = k;

  // Radiant sunburst wheel rotates gracefully (faster when consecrated)
  rig.solarWheelPivot.rotation.z = t * lerp(0.28, 0.92, k);
  const wheelScale = lerp(0.96, 1.05, k) + Math.sin(t * 2.4) * 0.015 * (0.4 + 0.6 * k);
  rig.solarWheelPivot.scale.set(wheelScale, wheelScale, 1);

  // Swaying pennants (-Y) use negative rx (right-hand rule) so they billow strictly forward (+Z) clear of piers!
  const breezeAmp = lerp(0.032, 0.075, k);
  const breezeFreq = lerp(1.25, 2.25, k);
  rig.pennantPivotL.rotation.set(
    -(0.055 + breezeAmp * (0.5 + 0.5 * Math.sin(t * breezeFreq))),
    0,
    Math.sin(t * breezeFreq * 0.78 + 0.4) * lerp(0.025, 0.055, k),
  );
  rig.pennantPivotR.rotation.set(
    -(0.055 + breezeAmp * (0.5 + 0.5 * Math.sin(t * breezeFreq + 1.1))),
    0,
    Math.sin(t * breezeFreq * 0.82 + 1.9) * lerp(0.025, 0.055, k),
  );

  // Rising dawn ember motes
  rig.dawnEmbersPivot.rotation.y = t * lerp(0.24, 0.68, k);
  rig.dawnEmbersPivot.position.y = Math.sin(t * lerp(1.1, 2.1, k)) * 0.14;

  // HDR brightening from dormant pilot glow to consecrated blaze (clamped <= 1.78)
  const pulse = 0.92 + 0.08 * Math.sin(t * 3.1);
  const accGain = lerp(0.32, 1.0, k) * pulse;
  setClampedRGB(
    rig.accentsMat.color,
    1.74 * accGain,
    1.14 * accGain,
    0.42 * accGain,
    SOLAR_ACCENT_MAX_HDR,
  );

  const heartGain = lerp(0.36, 1.0, k) * (0.94 + 0.06 * Math.sin(t * 4.2));
  setClampedRGB(
    rig.solarHeartMat.color,
    1.78 * heartGain,
    1.34 * heartGain,
    0.52 * heartGain,
    SOLAR_HEART_MAX_HDR,
  );

  const emberGain = lerp(0.3, 1.0, k) * pulse;
  setClampedRGB(
    rig.dawnEmbersMat.color,
    1.76 * emberGain,
    1.26 * emberGain,
    0.48 * emberGain,
    SOLAR_EMBER_MAX_HDR,
  );
}

// ============================================================================
// 9. Archway 2: Glacial Vault Archway (`glacial_vault_archway`)
//    Frost Causeway — Sapphire Vault Ward (~4.4m W x 5.05m H, clear 2.4m x 3.25m)
// ============================================================================

interface GlacialVaultGeos {
  archSolid: THREE.BufferGeometry;
  runesGlow: THREE.BufferGeometry;
  chandelierSolid: THREE.BufferGeometry;
  chandelierGlow: THREE.BufferGeometry;
  frostMotesGlow: THREE.BufferGeometry;
  coldMistCurtain: THREE.BufferGeometry;
}

interface GlacialVaultRig {
  root: THREE.Group;
  chandelierPivot: THREE.Group;
  frostMotesPivot: THREE.Group;
  runesMat: THREE.MeshBasicMaterial;
  chandelierGlowMat: THREE.MeshBasicMaterial;
  frostMotesMat: THREE.MeshBasicMaterial;
  coldMistMat: THREE.ShaderMaterial;
}

function buildGlacialVaultGeos(): GlacialVaultGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];
  const chanSolidParts: THREE.BufferGeometry[] = [];
  const chanGlowParts: THREE.BufferGeometry[] = [];
  const moteParts: THREE.BufferGeometry[] = [];

  const pierX = 1.7;

  // --- A. Twin Stepped Hexagonal Frost-Granite Plinths + Clustered Gothic Piers (x = +-1.70m) ---
  for (let side = -1; side <= 1; side += 2) {
    const px = side * pierX;

    // Tier 1 Hexagonal Plinth (strictly flush y = 0.00..0.32m, rx = 0.49 -> inner clearance 2 * 1.21 = 2.42m >= 2.40m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.49, rz: 0.56 },
          { y: 0.04, rx: 0.49, rz: 0.56 },
          { y: 0.28, rx: 0.46, rz: 0.52 },
          { y: 0.32, rx: 0.42, rz: 0.48 },
        ],
        8,
        { angleOffset: Math.PI / 8 },
      ),
      TONE.frostGraniteDark,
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
    // Tier 2 Plinth & Silver Frost-Collar (y = 0.30..0.60m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.3, rx: 0.43, rz: 0.49 },
          { y: 0.54, rx: 0.4, rz: 0.46 },
          { y: 0.6, rx: 0.37, rz: 0.42 },
        ],
        8,
        { angleOffset: Math.PI / 8 },
      ),
      TONE.frostGraniteMid,
      px,
      0,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.41, 0.022, 6, 16, 0.85),
      TONE.hammeredSilver,
      px,
      0.58,
      0,
    );

    // Outward-Angled Faceted Blue-Ice Buttress Shards anchored strictly flush at y = 0.0000
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const zOff = (sIdx - 1) * 0.26;
      placeTonePart(
        solidParts,
        buildRawTaperedSpire(0.095, 0.085, 0.72 + (sIdx === 1 ? 0.24 : 0), 6, {
          leanX: side * 0.11,
          leanZ: zOff * 0.22,
        }),
        sIdx === 1 ? TONE.sapphireCrystal : TONE.frostIceFacet,
        px + side * 0.34,
        0.0,
        zOff,
        0,
        0,
        0,
        1,
        1,
        1,
        true,
      );
    }

    // Core Arctic-Slate Compound Pier Shaft (y = 0.58..2.54m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.68, 1.96, 0.76, 0.08),
      TONE.carvedSlate,
      px,
      0.58,
      0,
    );

    // 6 Engaged Hammered-Silver & Frost-Granite Gothic Colonnettes bundled around pier
    const colOffsets: readonly [number, number][] = [
      [-0.31, 0.28],
      [0.0, 0.36],
      [0.31, 0.28],
      [-0.31, -0.28],
      [0.0, -0.36],
      [0.31, -0.28],
    ];
    for (let c = 0; c < colOffsets.length; c++) {
      const [ox, oz] = colOffsets[c];
      placeTonePart(
        solidParts,
        buildRawTurnedLoft(
          [
            { y: 0.58, rx: 0.075 },
            { y: 0.7, rx: 0.058 },
            { y: 1.52, rx: 0.056 },
            { y: 2.38, rx: 0.056 },
            { y: 2.54, rx: 0.092 },
          ],
          10,
        ),
        c === 1 || c === 4 ? TONE.hammeredSilver : TONE.frostGraniteMid,
        px + ox,
        0,
        oz,
      );
    }

    // Mid-Pier Chevron Silver Shaft-Ring & Glowing Sapphire Frost-Ward Runes
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.84, 0.1, 0.88, 0.06),
      TONE.hammeredSilver,
      px,
      1.48,
      0,
    );
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      placeLuminousPart(
        runeParts,
        buildRawFacetedGem(0.068, 0.12, 0.12, 6),
        [0.46, 0.88, 0.9],
        [0.14, 0.46, 0.84],
        px,
        1.53,
        zSign * 0.44,
        0,
        0,
        0,
        1,
        1,
        0.55,
      );
      placeLuminousPart(
        runeParts,
        buildRawChamferedBlock(0.036, 0.56, 0.028, 0.008),
        [0.44, 0.86, 0.9],
        [0.14, 0.42, 0.82],
        px,
        0.84,
        zSign * 0.4,
      );
      placeLuminousPart(
        runeParts,
        buildRawChamferedBlock(0.036, 0.56, 0.028, 0.008),
        [0.44, 0.86, 0.9],
        [0.14, 0.42, 0.82],
        px,
        1.72,
        zSign * 0.4,
      );
    }

    // Carved Ice-Leaf Gothic Pier Capital (y = 2.52..2.74m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.92, 0.22, 0.98, 0.08, { bottomTaperX: 0.84, bottomTaperZ: 0.84 }),
      TONE.frostGraniteMid,
      px,
      2.52,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.96, 0.06, 1.02, 0.04),
      TONE.hammeredSilver,
      px,
      2.7,
      0,
    );

    // Soaring Flanking Sapphire & Silver Pier Pinnacle Spire (y = 2.74..4.56m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.56, 0.88, 0.6, 0.06, { topTaperX: 0.84, topTaperZ: 0.84 }),
      TONE.carvedSlate,
      px + side * 0.08,
      2.74,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.24, 0.24, 0.94, 6),
      TONE.sapphireCrystal,
      px + side * 0.08,
      3.62,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.26, 0.022, 6, 12),
      TONE.hammeredSilver,
      px + side * 0.08,
      3.62,
      0,
    );
    placeLuminousPart(
      runeParts,
      buildRawFacetedGem(0.055, 0.1, 0.06, 6),
      [0.52, 0.9, 0.9],
      [0.18, 0.54, 0.86],
      px + side * 0.08,
      4.56,
      0,
    );
  }

  // --- B. Pointed Two-Center Gothic Lancet Vault (inner apex y = 4.24m, outer apex y = 4.82m) ---
  const halfSegs = 16;
  const buildPointedRib = (
    xBase: number,
    yBase: number,
    yApex: number,
    curveBow: number,
    hw: number,
    ht: number,
    tone: MatTone,
  ): void => {
    for (let side = -1; side <= 1; side += 2) {
      const pts: [number, number, number][] = [];
      const hws: number[] = [];
      const hts: number[] = [];
      for (let i = 0; i <= halfSegs; i++) {
        const t = i / halfSegs; // Strictly monotonic 0 -> 1
        // Smooth Gothic ogival arch curve
        const x = side * xBase * Math.pow(1 - t, 0.78);
        const y = lerp(yBase, yApex, Math.pow(t, 0.72)) + Math.sin(t * Math.PI) * curveBow;
        pts.push([x, y, 0]);
        hws.push(hw * lerp(1.06, 0.88, t));
        hts.push(ht);
      }
      placeTonePart(
        solidParts,
        buildRawSweptRib(pts, hws, hts, { refAxis: [0, 0, 1], bevelRatio: 0.3 }),
        tone,
      );
    }
  };

  // 3 Concentric Gothic Archivolts
  buildPointedRib(1.32, 2.54, 4.28, 0.18, 0.07, 0.42, TONE.hammeredSilver);
  buildPointedRib(1.52, 2.58, 4.54, 0.22, 0.105, 0.46, TONE.carvedSlate);
  buildPointedRib(1.74, 2.62, 4.8, 0.24, 0.075, 0.38, TONE.frostGraniteMid);
  // Sculpted silver keystone soffit anchor boss seating chandelier chain top solidly into inner archivolt
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.16, rx: 0.052 },
        { y: 4.21, rx: 0.078 },
        { y: 4.28, rx: 0.095 },
        { y: 4.35, rx: 0.065 },
      ],
      8,
    ),
    TONE.hammeredSilver,
  );

  // 14 Silver-and-Sapphire Gothic Crocket Cusps along outer extrados (7 per side)
  for (let side = -1; side <= 1; side += 2) {
    for (let c = 1; c <= 7; c++) {
      const t = c / 8;
      const cx = side * 1.78 * Math.pow(1 - t, 0.78);
      const cy = lerp(2.68, 4.82, Math.pow(t, 0.72)) + Math.sin(t * Math.PI) * 0.24;
      placeTonePart(
        solidParts,
        buildRawTaperedSpire(0.052, 0.048, 0.2, 6, { leanX: side * 0.05 }),
        c % 2 === 0 ? TONE.sapphireCrystal : TONE.hammeredSilver,
        cx,
        cy,
        0,
        0,
        0,
        -side * (0.58 - t * 0.35),
      );
    }
    // Lancet Gothic Tracery Strut bridging pier pinnacle to outer arch
    const strutPts: [number, number, number][] = [
      [side * 1.62, 3.45, 0],
      [side * 1.24, 3.74, 0],
      [side * 0.88, 4.02, 0],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(strutPts, [0.05, 0.045, 0.04], [0.22, 0.2, 0.18], { refAxis: [0, 0, 1] }),
      TONE.hammeredSilver,
    );
    // Glowing frost-sapphire tracery trefoil gem in spandrel
    placeLuminousPart(
      runeParts,
      buildRawFacetedGem(0.085, 0.11, 0.11, 6),
      [0.52, 0.9, 0.9],
      [0.16, 0.5, 0.86],
      side * 1.28,
      3.56,
      0,
    );
  }

  // Central Gothic Keystone Finial Spire rising cleanly to y = 5.05m
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.32, 0.34, 0.54, 0.06),
    TONE.hammeredSilver,
    0,
    4.42,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawTaperedSpire(0.14, 0.14, 0.42, 6),
    TONE.sapphireCrystal,
    0,
    4.63,
    0,
  );
  placeLuminousPart(
    runeParts,
    buildRawFacetedGem(0.08, 0.12, 0.08, 8),
    [0.54, 0.9, 0.9],
    [0.18, 0.56, 0.88],
    0,
    4.58,
    0.29,
  );
  placeLuminousPart(
    runeParts,
    buildRawFacetedGem(0.08, 0.12, 0.08, 8),
    [0.54, 0.9, 0.9],
    [0.18, 0.56, 0.88],
    0,
    4.58,
    -0.29,
  );

  // --- C. Suspended Faceted Sapphire & Silver Cryo-Chandelier (`chandelierPivot` at (0, 4.18, 0), bottom >= 3.34m) ---
  // Suspension silver chain rod anchored into keystone boss (y = +0.06) down into central cryo-heart (y = -0.42m)
  placeTonePart(
    chanSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.42, rx: 0.02 },
        { y: -0.34, rx: 0.026 },
        { y: -0.18, rx: 0.032 },
        { y: 0.0, rx: 0.026 },
        { y: 0.06, rx: 0.024 },
      ],
      8,
    ),
    TONE.hammeredSilver,
  );
  // Tiered Hexagonal Silver Crown Ring (y = -0.44m, R = 0.34m)
  placeTonePart(
    chanSolidParts,
    buildRawFacetedRing(0.34, 0.026, 6, 18),
    TONE.hammeredSilver,
    0,
    -0.44,
    0,
  );
  placeTonePart(
    chanSolidParts,
    buildRawFacetedRing(0.19, 0.02, 6, 12),
    TONE.deepSapphire,
    0,
    -0.36,
    0,
  );
  // 6 Spoke Ribs, 6 Silver Drop-Pins & 6 Suspended Glowing Sapphire Prism Pendants (bottom at y = -0.78m -> world y = 3.40m >= 3.25m)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const cx = Math.cos(a) * 0.34;
    const cz = Math.sin(a) * 0.34;
    const armPts: [number, number, number][] = [
      [0, -0.34, 0],
      [cx * 0.55, -0.38, cz * 0.55],
      [cx, -0.44, cz],
    ];
    placeTonePart(
      chanSolidParts,
      buildRawSweptRib(armPts, [0.018, 0.016, 0.014], [0.018, 0.016, 0.014]),
      TONE.hammeredSilver,
    );
    placeTonePart(
      chanSolidParts,
      buildRawTaperedSpire(0.032, 0.032, 0.14, 6),
      TONE.sapphireCrystal,
      cx,
      -0.44,
      cz,
    );
    // Slim silver drop-pin anchoring outer crown ring (y = -0.44) solidly into sapphire prism gem (y = -0.54)
    placeTonePart(
      chanSolidParts,
      buildRawTurnedLoft(
        [
          { y: -0.54, rx: 0.008 },
          { y: -0.44, rx: 0.008 },
        ],
        6,
      ),
      TONE.hammeredSilver,
      cx,
      0,
      cz,
    );
    placeLuminousPart(
      chanGlowParts,
      buildRawFacetedGem(0.044, 0.075, 0.16, 6),
      [0.54, 0.9, 0.9],
      [0.18, 0.56, 0.88],
      cx,
      -0.6,
      cz,
    );
  }
  // Central Bipyramidal Cryo-Heart Crystal (bottom at y = -0.82m -> world y = 3.36m > 3.25m)
  placeLuminousPart(
    chanGlowParts,
    buildRawFacetedGem(0.115, 0.16, 0.26, 8),
    [0.58, 0.9, 0.9],
    [0.2, 0.62, 0.88],
    0,
    -0.56,
    0,
  );

  // --- D. Orbiting Diamond Frost-Crystal Motes (`frostMotesGlow`, R_orbit = 2.54m strictly clear of vault/piers across 360 deg!) ---
  const GLACIAL_MOTE_ORBIT_R = 2.54;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const mx = Math.cos(a) * GLACIAL_MOTE_ORBIT_R;
    const my = 2.45 + (i % 4) * 0.46;
    const mz = Math.sin(a) * GLACIAL_MOTE_ORBIT_R;
    placeLuminousPart(
      moteParts,
      buildRawFacetedGem(0.038, 0.075, 0.075, 6),
      [0.56, 0.9, 0.9],
      [0.18, 0.58, 0.88],
      mx,
      my,
      mz,
    );
  }

  // --- E. Sheer Pointed-Arch Cold Mist Curtain (strictly x in [-1.14, +1.14], y in [2.62, 4.18]) ---
  const coldMistCurtain = buildUvPointedArchVeil({
    halfSpan: 1.14,
    yBottom: 2.62,
    yApex: 4.18,
    zCenter: 0,
    zWaveAmp: 0.042,
    rows: 16,
    cols: 18,
    archPower: 0.72,
  });

  return {
    archSolid: mergeSculptedGeos(solidParts, true, true),
    runesGlow: mergeSculptedGeos(runeParts, true, false),
    chandelierSolid: mergeSculptedGeos(chanSolidParts, true, false),
    chandelierGlow: mergeSculptedGeos(chanGlowParts, true, false),
    frostMotesGlow: mergeSculptedGeos(moteParts, true, false),
    coldMistCurtain,
  };
}

function instantiateGlacialVaultRig(
  geos: GlacialVaultGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): GlacialVaultRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_vault_root`;

  const solidMesh = new THREE.Mesh(geos.archSolid, solidMat);
  solidMesh.name = `${prefix}_glacial_vault_solid`;
  root.add(solidMesh);

  const runesMat = createLuminousMat(
    `${prefix}_glacial_runes_mat`,
    0.42,
    1.18,
    1.62,
    GLACIAL_RUNE_MAX_HDR,
    matsOut,
  );
  const runesMesh = new THREE.Mesh(geos.runesGlow, runesMat);
  runesMesh.name = `${prefix}_glacial_vault_runes`;
  root.add(runesMesh);

  // Suspended swinging Cryo-Chandelier (`rotation.order = 'ZYX'`)
  const chandelierPivot = new THREE.Group();
  chandelierPivot.name = `${prefix}_glacial_chandelier_pivot`;
  chandelierPivot.rotation.order = 'ZYX';
  chandelierPivot.position.set(0, 4.18, 0);

  const chandelierSolidMesh = new THREE.Mesh(geos.chandelierSolid, solidMat);
  chandelierSolidMesh.name = `${prefix}_glacial_chandelier_solid`;
  chandelierPivot.add(chandelierSolidMesh);

  const chandelierGlowMat = createLuminousMat(
    `${prefix}_glacial_chandelier_glow_mat`,
    0.58,
    1.42,
    1.76,
    GLACIAL_CHANDELIER_MAX_HDR,
    matsOut,
  );
  const chandelierGlowMesh = new THREE.Mesh(geos.chandelierGlow, chandelierGlowMat);
  chandelierGlowMesh.name = `${prefix}_glacial_chandelier_glow`;
  chandelierPivot.add(chandelierGlowMesh);
  root.add(chandelierPivot);

  // Orbiting frost-crystal motes
  const frostMotesPivot = new THREE.Group();
  frostMotesPivot.name = `${prefix}_glacial_motes_pivot`;
  const frostMotesMat = createLuminousMat(
    `${prefix}_glacial_motes_mat`,
    0.56,
    1.38,
    1.74,
    GLACIAL_MOTE_MAX_HDR,
    matsOut,
  );
  const frostMotesMesh = new THREE.Mesh(geos.frostMotesGlow, frostMotesMat);
  frostMotesMesh.name = `${prefix}_glacial_motes_mesh`;
  frostMotesPivot.add(frostMotesMesh);
  root.add(frostMotesPivot);

  // Sheer Pointed-Arch Cold Mist Curtain (`alpha <= 0.22`)
  const coldMistMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_ARCHWAY_UV_NORMAL_VERT,
    fragmentShader: GLACIAL_ARCH_MIST_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uConsecrated: { value: 0 },
      uDeepSapphire: { value: makeClampedColor(0.24, 0.72, 1.48, GLACIAL_MIST_MAX_HDR) },
      uCryoMist: { value: makeClampedColor(0.68, 1.44, 1.72, GLACIAL_MIST_MAX_HDR) },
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

  const coldMistMesh = new THREE.Mesh(geos.coldMistCurtain, coldMistMat);
  coldMistMesh.name = `${prefix}_glacial_cold_mist_mesh`;
  coldMistMesh.renderOrder = 3;
  root.add(coldMistMesh);

  return {
    root,
    chandelierPivot,
    frostMotesPivot,
    runesMat,
    chandelierGlowMat,
    frostMotesMat,
    coldMistMat,
  };
}

function animateGlacialVaultRig(
  rig: GlacialVaultRig,
  time: number,
  consecrated: number,
  phase: number,
): void {
  const k = clamp(consecrated, 0, 1);
  const t = time + phase;

  rig.coldMistMat.uniforms.uTime.value = time;
  rig.coldMistMat.uniforms.uConsecrated.value = k;

  // Pendulum cryo-chandelier sway (`'ZYX'` order) + gentle frost-draft spin
  const swayAmp = lerp(0.028, 0.068, k);
  const swayFreq = lerp(1.05, 1.68, k);
  rig.chandelierPivot.rotation.set(
    Math.sin(t * swayFreq) * swayAmp,
    t * lerp(0.18, 0.56, k),
    Math.cos(t * swayFreq * 0.83) * swayAmp * 0.72,
  );

  // Orbiting frost motes
  rig.frostMotesPivot.rotation.y = -t * lerp(0.22, 0.64, k);
  rig.frostMotesPivot.position.y = Math.sin(t * lerp(1.0, 1.9, k)) * 0.12;

  // HDR ramping from dormant chill pilot to consecrated sapphire blaze (<= 1.76)
  const pulse = 0.92 + 0.08 * Math.sin(t * 2.8);
  const runeGain = lerp(0.34, 1.0, k) * pulse;
  setClampedRGB(
    rig.runesMat.color,
    0.58 * runeGain,
    1.4 * runeGain,
    1.74 * runeGain,
    GLACIAL_RUNE_MAX_HDR,
  );

  const chanGain = lerp(0.38, 1.0, k) * (0.93 + 0.07 * Math.sin(t * 3.7));
  setClampedRGB(
    rig.chandelierGlowMat.color,
    0.72 * chanGain,
    1.52 * chanGain,
    1.76 * chanGain,
    GLACIAL_CHANDELIER_MAX_HDR,
  );

  const moteGain = lerp(0.32, 1.0, k) * pulse;
  setClampedRGB(
    rig.frostMotesMat.color,
    0.66 * moteGain,
    1.46 * moteGain,
    1.74 * moteGain,
    GLACIAL_MOTE_MAX_HDR,
  );
}

// ============================================================================
// 10. Archway 3: Tempest Gale Archway (`tempest_gale_archway`)
//     Sky Span — Tempest Tailwind Stride (~4.7m W x 5.15m H, clear 2.6m x 3.20m)
// ============================================================================

interface TempestGaleGeos {
  archSolid: THREE.BufferGeometry;
  conduitsGlow: THREE.BufferGeometry;
  anemometerRotorSolid: THREE.BufferGeometry;
  windVaneSolid: THREE.BufferGeometry;
  stormCoreGlow: THREE.BufferGeometry;
  windChimeSolid: THREE.BufferGeometry;
  galeRibbons: THREE.BufferGeometry;
  stormSparksGlow: THREE.BufferGeometry;
}

interface TempestGaleRig {
  root: THREE.Group;
  anemometerRotorPivot: THREE.Group;
  windVanePivot: THREE.Group;
  chimePivotL: THREE.Group;
  chimePivotR: THREE.Group;
  stormSparksPivot: THREE.Group;
  conduitsMat: THREE.MeshBasicMaterial;
  stormCoreMat: THREE.MeshBasicMaterial;
  stormSparksMat: THREE.MeshBasicMaterial;
  galeRibbonsMat: THREE.ShaderMaterial;
}

function buildTempestGaleGeos(): TempestGaleGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const conduitParts: THREE.BufferGeometry[] = [];
  const rotorParts: THREE.BufferGeometry[] = [];
  const vaneParts: THREE.BufferGeometry[] = [];
  const coreParts: THREE.BufferGeometry[] = [];
  const chimeParts: THREE.BufferGeometry[] = [];
  const ribbonParts: THREE.BufferGeometry[] = [];
  const sparkParts: THREE.BufferGeometry[] = [];

  const pierX = 1.82;

  // --- A. Twin Octagonal Storm-Slate & Riveted-Copper Plinths + Armored Pylon Piers (x = +-1.82m) ---
  for (let side = -1; side <= 1; side += 2) {
    const px = side * pierX;

    // Tier 1 Octagonal Plinth (strictly flush y = 0.00..0.34m, rx = 0.51 -> inner span 2 * 1.31 = 2.62m >= 2.60m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.51, rz: 0.58 },
          { y: 0.04, rx: 0.51, rz: 0.58 },
          { y: 0.3, rx: 0.47, rz: 0.53 },
          { y: 0.34, rx: 0.43, rz: 0.49 },
        ],
        8,
        { angleOffset: Math.PI / 8 },
      ),
      TONE.stormSlateDark,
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
    // Riveted copper plinth armor band
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.47, 0.028, 6, 16, 0.9),
      TONE.rivetedCopper,
      px,
      0.32,
      0,
    );
    // Tier 2 Storm-Slate Pedestal (y = 0.32..0.62m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.84, 0.3, 0.94, 0.08, { topTaperX: 0.94, topTaperZ: 0.94 }),
      TONE.stormSlateMid,
      px,
      0.32,
      0,
    );

    // Armored Storm-Slate Pylon Shaft (y = 0.60..3.42m, x in [1.44, 2.20], z in [-0.41, +0.41])
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.76, 2.82, 0.82, 0.07, { topTaperX: 0.92, topTaperZ: 0.92 }),
      TONE.stormSlateDark,
      px,
      0.6,
      0,
    );

    // Riveted Diagonal Copper Girder Cross-Bracing on front & rear pier faces
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const zf = zSign * 0.41;
      for (let tier = 0; tier < 2; tier++) {
        const y0 = 0.78 + tier * 1.15;
        const y1 = y0 + 1.05;
        const dA: [number, number, number][] = [
          [px - 0.28, y0, zf],
          [px + 0.28, y1, zf],
        ];
        const dB: [number, number, number][] = [
          [px + 0.28, y0, zf],
          [px - 0.28, y1, zf],
        ];
        placeTonePart(
          solidParts,
          buildRawSweptRib(dA, [0.032, 0.032], [0.026, 0.026], { refAxis: [0, 0, zSign] }),
          TONE.rivetedCopper,
        );
        placeTonePart(
          solidParts,
          buildRawSweptRib(dB, [0.032, 0.032], [0.026, 0.026], { refAxis: [0, 0, zSign] }),
          TONE.verdigrisCopper,
        );
      }
      // Vertical glowing cobalt storm-conduit strip along pier centerline
      placeLuminousPart(
        conduitParts,
        buildRawChamferedBlock(0.044, 2.22, 0.03, 0.008),
        [0.44, 0.84, 0.9],
        [0.14, 0.46, 0.86],
        px,
        0.84,
        zf + zSign * 0.02,
      );
    }

    // 3 Tiered Ceramic & Brass Lightning Insulator Collars wrapping each pier
    const collarYs = [1.26, 2.02, 2.78];
    for (let c = 0; c < collarYs.length; c++) {
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.86, 0.09, 0.92, 0.06),
        TONE.ceramicInsulator,
        px,
        collarYs[c],
        0,
      );
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(0.9, 0.045, 0.96, 0.04),
        TONE.antiqueBrass,
        px,
        collarYs[c] + 0.075,
        0,
      );
    }

    // Outward Cantilevered Storm-Vane Wing Fin (y = 3.16..4.12m, extending to |x| = 2.35m)
    const wingPts: [number, number, number][] = [
      [px + side * 0.28, 3.18, 0],
      [px + side * 0.44, 3.55, 0],
      [px + side * 0.53, 4.02, 0],
      [px + side * 0.46, 4.18, 0],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(wingPts, [0.08, 0.068, 0.05, 0.025], [0.24, 0.19, 0.12, 0.04], {
        refAxis: [0, 0, 1],
      }),
      TONE.verdigrisCopper,
    );

    // Pier Crown Lightning-Rod Finial Spire with Triple Brass Corona Rings (y = 3.42..4.68m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.84, 0.14, 0.88, 0.06),
      TONE.dragonBronze,
      px,
      3.4,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.11, 0.11, 1.14, 8),
      TONE.rivetedCopper,
      px,
      3.52,
      0,
    );
    for (let r = 0; r < 3; r++) {
      placeTonePart(
        solidParts,
        buildRawFacetedRing(0.19 - r * 0.036, 0.018, 6, 14),
        TONE.antiqueBrass,
        px,
        3.78 + r * 0.24,
        0,
      );
    }
    placeLuminousPart(
      conduitParts,
      buildRawFacetedGem(0.062, 0.095, 0.062, 8),
      [0.52, 0.88, 0.9],
      [0.16, 0.52, 0.88],
      px,
      4.68,
      0,
    );

    // Forward-Cantilevered Copper Wind-Chime Suspension Arm (z = +0.40 -> +0.82m at y = 3.12m)
    // Keeps wind-chimes >= 25cm clear of pier front face, >= 59cm clear of truss underside,
    // and strictly outside the 2.60m walkable span!
    const armPts: [number, number, number][] = [
      [px, 2.98, 0.38],
      [px, 3.08, 0.56],
      [px, 3.12, 0.72],
      [px, 3.1, 0.82],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(armPts, [0.042, 0.036, 0.028, 0.022], [0.04, 0.034, 0.028, 0.022], {
        refAxis: [1, 0, 0],
      }),
      TONE.rivetedCopper,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.036, 0.036, 0.036, 8),
      TONE.antiqueBrass,
      px,
      3.1,
      0.82,
    );
  }

  // --- B. Sweeping Parabolic Riveted-Copper & Brass Sky-Span Warren-Truss Arch (y = 3.12..4.42m) ---
  const trussSegs = 22;
  const lowerPts: [number, number, number][] = [];
  const upperPts: [number, number, number][] = [];
  const chordHW: number[] = [];
  const chordHT: number[] = [];

  for (let i = 0; i <= trussSegs; i++) {
    const t = i / trussSegs; // Strictly monotonic 0 -> 1
    const s = t * 2 - 1; // -1..+1 across span
    const x = s * 1.82;
    const archRise = 1 - s * s;
    const yLow = 3.14 + archRise * 0.62; // Crown underside at y = 3.76m (>= 3.20m clear!)
    const yHigh = 3.52 + archRise * 0.86; // Upper chord crown at y = 4.38m
    lowerPts.push([x, yLow, 0]);
    upperPts.push([x, yHigh, 0]);
    chordHW.push(0.068);
    chordHT.push(0.36);
  }
  placeTonePart(
    solidParts,
    buildRawSweptRib(lowerPts, chordHW, chordHT, { refAxis: [0, 0, 1], bevelRatio: 0.28 }),
    TONE.dragonBronze,
  );
  placeTonePart(
    solidParts,
    buildRawSweptRib(upperPts, chordHW, chordHT, { refAxis: [0, 0, 1], bevelRatio: 0.28 }),
    TONE.rivetedCopper,
  );

  // Diagonal Warren-Truss Struts (12 bays across span, front & rear rails)
  const bays = 12;
  for (let b = 0; b < bays; b++) {
    const t0 = b / bays;
    const t1 = (b + 1) / bays;
    const s0 = t0 * 2 - 1;
    const s1 = t1 * 2 - 1;
    const x0 = s0 * 1.72;
    const x1 = s1 * 1.72;
    const yL0 = 3.14 + (1 - s0 * s0) * 0.62;
    const yL1 = 3.14 + (1 - s1 * s1) * 0.62;
    const yH0 = 3.52 + (1 - s0 * s0) * 0.86;
    const yH1 = 3.52 + (1 - s1 * s1) * 0.86;
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const zOff = zSign * 0.26;
      const strutPts: [number, number, number][] =
        b % 2 === 0
          ? [
              [x0, yL0, zOff],
              [x1, yH1, zOff],
            ]
          : [
              [x0, yH0, zOff],
              [x1, yL1, zOff],
            ];
      placeTonePart(
        solidParts,
        buildRawSweptRib(strutPts, [0.028, 0.028], [0.028, 0.028], { refAxis: [0, 0, zSign] }),
        b % 2 === 0 ? TONE.antiqueBrass : TONE.verdigrisCopper,
      );
    }
  }

  // Glowing Cobalt Keystone Capacitor Nodes along lower & upper central truss
  for (let kIdx = -2; kIdx <= 2; kIdx++) {
    const kx = kIdx * 0.44;
    const ks = kx / 1.82;
    const ky = 3.34 + (1 - ks * ks) * 0.72;
    placeLuminousPart(
      conduitParts,
      buildRawFacetedGem(0.056, 0.056, 0.056, 6),
      [0.48, 0.88, 0.9],
      [0.16, 0.52, 0.88],
      kx,
      ky,
      0.34,
    );
    placeLuminousPart(
      conduitParts,
      buildRawFacetedGem(0.056, 0.056, 0.056, 6),
      [0.48, 0.88, 0.9],
      [0.16, 0.52, 0.88],
      kx,
      ky,
      -0.34,
    );
  }

  // Central Bronze Anemometer Cupola Housing atop Truss Crown (y = 4.32..4.64m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.3, rx: 0.34 },
        { y: 4.44, rx: 0.28 },
        { y: 4.56, rx: 0.22 },
        { y: 4.64, rx: 0.1 },
      ],
      12,
    ),
    TONE.dragonBronze,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.29, 0.024, 6, 16),
    TONE.antiqueBrass,
    0,
    4.46,
    0,
  );

  // --- C. Spinning 4-Cup Brass Anemometer Rotor (`anemometerRotorPivot` at (0, 4.72, 0)) ---
  placeTonePart(
    rotorParts,
    buildRawTurnedLoft(
      [
        { y: -0.08, rx: 0.055 },
        { y: 0.0, rx: 0.075 },
        { y: 0.14, rx: 0.042 },
      ],
      10,
    ),
    TONE.antiqueBrass,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const ex = Math.cos(a) * 0.42;
    const ez = Math.sin(a) * 0.42;
    placeTonePart(
      rotorParts,
      buildRawSweptRib(
        [
          [0, 0, 0],
          [ex, 0.02, ez],
        ],
        [0.018, 0.014],
        [0.018, 0.014],
      ),
      TONE.rivetedCopper,
    );
    // Hemispherical hammered-brass wind cup facing tangential airflow
    placeTonePart(
      rotorParts,
      buildRawTurnedLoft(
        [
          { y: -0.05, rx: 0.02 },
          { y: 0.0, rx: 0.072 },
          { y: 0.06, rx: 0.085 },
          { y: 0.09, rx: 0.072 },
        ],
        10,
      ),
      TONE.antiqueBrass,
      ex,
      0.02,
      ez,
      Math.PI * 0.5,
      a,
      0,
    );
  }

  // --- D. Directional Brass Wind-Vane Finial (`windVanePivot` at (0, 4.92, 0), crest reaches 5.15m) ---
  placeTonePart(
    vaneParts,
    buildRawTurnedLoft(
      [
        { y: -0.06, rx: 0.028 },
        { y: 0.22, rx: 0.014 },
      ],
      8,
    ),
    TONE.antiqueBrass,
  );
  // Swept aerodynamic arrow shaft + tail vane fin
  placeTonePart(
    vaneParts,
    buildRawSweptRib(
      [
        [0, 0.08, -0.38],
        [0, 0.08, 0.36],
      ],
      [0.018, 0.016],
      [0.022, 0.022],
      { refAxis: [1, 0, 0] },
    ),
    TONE.antiqueBrass,
  );
  placeTonePart(
    vaneParts,
    buildRawTaperedSpire(0.048, 0.028, 0.18, 6),
    TONE.rivetedCopper,
    0,
    0.08,
    0.34,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    vaneParts,
    buildRawChamferedBlock(0.024, 0.16, 0.24, 0.008, { topTaperZ: 0.65 }),
    TONE.verdigrisCopper,
    0,
    0.02,
    -0.28,
  );
  // Storm-Core Glowing Capacitor Orb at anemometer hub
  placeLuminousPart(
    coreParts,
    buildRawFacetedGem(0.105, 0.12, 0.12, 8),
    [0.54, 0.9, 0.9],
    [0.18, 0.56, 0.88],
    0,
    4.66,
    0,
  );

  // --- E. Articulated Offset Brass Wind-Chime Assembly (`windChimeSolid`, local pivot at y = 0) ---
  // Short brass tether rod, sculpted crown cap disc & crown ring (y = 0..-0.19m)
  placeTonePart(
    chimeParts,
    buildRawTurnedLoft(
      [
        { y: -0.18, rx: 0.014 },
        { y: 0.0, rx: 0.016 },
      ],
      8,
    ),
    TONE.antiqueBrass,
  );
  placeTonePart(
    chimeParts,
    buildRawTurnedLoft(
      [
        { y: -0.19, rx: 0.114 },
        { y: -0.175, rx: 0.118 },
        { y: -0.15, rx: 0.045 },
        { y: -0.13, rx: 0.02 },
      ],
      10,
    ),
    TONE.dragonBronze,
  );
  placeTonePart(
    chimeParts,
    buildRawFacetedRing(0.115, 0.016, 6, 14),
    TONE.antiqueBrass,
    0,
    -0.18,
    0,
  );
  // Slim central bronze drop-rod connecting crown hub (y = -0.18) solidly into verdigris clapper sail (y = -0.53)
  placeTonePart(
    chimeParts,
    buildRawTurnedLoft(
      [
        { y: -0.53, rx: 0.009 },
        { y: -0.18, rx: 0.009 },
      ],
      6,
    ),
    TONE.dragonBronze,
  );
  // 5 Stepped Tubular Brass Chime Pipes seated directly into crown ring at y = -0.18m down to -0.68m
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const pipeLen = 0.34 + (i % 3) * 0.07;
    const cx = Math.cos(a) * 0.11;
    const cz = Math.sin(a) * 0.11;
    placeTonePart(
      chimeParts,
      buildRawTurnedLoft(
        [
          { y: -0.2 - pipeLen, rx: 0.016 },
          { y: -0.18, rx: 0.016 },
        ],
        8,
      ),
      i % 2 === 0 ? TONE.antiqueBrass : TONE.rivetedCopper,
      cx,
      0,
      cz,
    );
  }
  // Central wind-catcher clapper sail anchored solidly on central drop-rod
  placeTonePart(
    chimeParts,
    buildRawFacetedGem(0.044, 0.075, 0.095, 6),
    TONE.verdigrisCopper,
    0,
    -0.58,
    0,
  );

  // --- F. 4 Overhead Spiraling Gale Ribbons (`segs = 28`, strictly y in [3.72, 5.06], ZERO pier/floor slicing!) ---
  const ribbonCount = 4;
  const ribbonSegs = 28;
  for (let r = 0; r < ribbonCount; r++) {
    const startA = (r / ribbonCount) * TAU;
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= ribbonSegs; i++) {
      const t = i / ribbonSegs; // Strictly monotonic 0 -> 1
      const ang = startA + t * Math.PI * 1.45;
      const radX = lerp(1.52, 0.72, t) + Math.sin(t * Math.PI * 2.0) * 0.12;
      const radZ = lerp(0.84, 0.44, t) + Math.cos(t * Math.PI * 2.0) * 0.08;
      // Strictly confined to overhead crest envelope y in [3.74, 5.04] inside [3.65, 5.10]!
      const py = lerp(3.78, 5.02, t) + Math.sin(t * Math.PI * 2.0 + r) * 0.06;
      pts.push([Math.cos(ang) * radX, clamp(py, 3.74, 5.04), Math.sin(ang) * radZ]);
    }
    ribbonParts.push(buildUvAerodynamicGaleRibbon(pts, 0.115, 0.65));
  }

  // --- G. Swirling Overhead Storm-Spark Motes (`stormSparksGlow`, R_orbit = 2.65m strictly clear of truss/wings/piers across 360 deg!) ---
  const TEMPEST_SPARK_ORBIT_R = 2.65;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const sx = Math.cos(a) * TEMPEST_SPARK_ORBIT_R;
    const sy = 3.7 + (i % 4) * 0.28;
    const sz = Math.sin(a) * TEMPEST_SPARK_ORBIT_R;
    placeLuminousPart(
      sparkParts,
      buildRawFacetedGem(0.038, 0.066, 0.056, 6),
      [0.54, 0.88, 0.9],
      [0.2, 0.56, 0.88],
      sx,
      sy,
      sz,
    );
  }

  return {
    archSolid: mergeSculptedGeos(solidParts, true, true),
    conduitsGlow: mergeSculptedGeos(conduitParts, true, false),
    anemometerRotorSolid: mergeSculptedGeos(rotorParts, true, false),
    windVaneSolid: mergeSculptedGeos(vaneParts, true, false),
    stormCoreGlow: mergeSculptedGeos(coreParts, true, false),
    windChimeSolid: mergeSculptedGeos(chimeParts, true, false),
    galeRibbons: mergeUvEffectGeos(ribbonParts),
    stormSparksGlow: mergeSculptedGeos(sparkParts, true, false),
  };
}

function instantiateTempestGaleRig(
  geos: TempestGaleGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): TempestGaleRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_gale_root`;

  const solidMesh = new THREE.Mesh(geos.archSolid, solidMat);
  solidMesh.name = `${prefix}_tempest_gale_solid`;
  root.add(solidMesh);

  const conduitsMat = createLuminousMat(
    `${prefix}_tempest_conduits_mat`,
    0.42,
    1.16,
    1.64,
    TEMPEST_CONDUIT_MAX_HDR,
    matsOut,
  );
  const conduitsMesh = new THREE.Mesh(geos.conduitsGlow, conduitsMat);
  conduitsMesh.name = `${prefix}_tempest_gale_conduits`;
  root.add(conduitsMesh);

  const stormCoreMat = createLuminousMat(
    `${prefix}_tempest_core_mat`,
    0.58,
    1.46,
    1.78,
    TEMPEST_CORE_MAX_HDR,
    matsOut,
  );
  const stormCoreMesh = new THREE.Mesh(geos.stormCoreGlow, stormCoreMat);
  stormCoreMesh.name = `${prefix}_tempest_storm_core`;
  root.add(stormCoreMesh);

  // Spinning 4-Cup Brass Anemometer Rotor
  const anemometerRotorPivot = new THREE.Group();
  anemometerRotorPivot.name = `${prefix}_tempest_anemometer_rotor_pivot`;
  anemometerRotorPivot.position.set(0, 4.72, 0);
  const anemometerRotorMesh = new THREE.Mesh(geos.anemometerRotorSolid, solidMat);
  anemometerRotorMesh.name = `${prefix}_tempest_anemometer_rotor_mesh`;
  anemometerRotorPivot.add(anemometerRotorMesh);
  root.add(anemometerRotorPivot);

  // Directional Wind-Vane Finial
  const windVanePivot = new THREE.Group();
  windVanePivot.name = `${prefix}_tempest_wind_vane_pivot`;
  windVanePivot.position.set(0, 4.92, 0);
  const windVaneMesh = new THREE.Mesh(geos.windVaneSolid, solidMat);
  windVaneMesh.name = `${prefix}_tempest_wind_vane_mesh`;
  windVanePivot.add(windVaneMesh);
  root.add(windVanePivot);

  // Twin Offset Brass Wind-Chimes (`z = +0.82m`, aligned cleanly with cantilever arm finial, `'ZYX'` Euler)
  const chimePivotL = new THREE.Group();
  chimePivotL.name = `${prefix}_tempest_chime_left_pivot`;
  chimePivotL.rotation.order = 'ZYX';
  chimePivotL.position.set(-1.82, 3.1, 0.82);
  const chimeMeshL = new THREE.Mesh(geos.windChimeSolid, solidMat);
  chimeMeshL.name = `${prefix}_tempest_chime_left_mesh`;
  chimePivotL.add(chimeMeshL);
  root.add(chimePivotL);

  const chimePivotR = new THREE.Group();
  chimePivotR.name = `${prefix}_tempest_chime_right_pivot`;
  chimePivotR.rotation.order = 'ZYX';
  chimePivotR.position.set(1.82, 3.1, 0.82);
  const chimeMeshR = new THREE.Mesh(geos.windChimeSolid, solidMat);
  chimeMeshR.name = `${prefix}_tempest_chime_right_mesh`;
  chimePivotR.add(chimeMeshR);
  root.add(chimePivotR);

  // Overhead Swirling Storm Sparks
  const stormSparksPivot = new THREE.Group();
  stormSparksPivot.name = `${prefix}_tempest_sparks_pivot`;
  const stormSparksMat = createLuminousMat(
    `${prefix}_tempest_sparks_mat`,
    0.58,
    1.38,
    1.76,
    TEMPEST_SPARK_MAX_HDR,
    matsOut,
  );
  const stormSparksMesh = new THREE.Mesh(geos.stormSparksGlow, stormSparksMat);
  stormSparksMesh.name = `${prefix}_tempest_sparks_mesh`;
  stormSparksPivot.add(stormSparksMesh);
  root.add(stormSparksPivot);

  // Overhead Spiraling Gale Ribbons (`segs = 28`, `alpha <= 0.24`, `<= 1.78` HDR)
  const galeRibbonsMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_ARCHWAY_UV_NORMAL_VERT,
    fragmentShader: TEMPEST_GALE_RIBBON_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uConsecrated: { value: 0 },
      uCobaltStream: { value: makeClampedColor(0.28, 0.78, 1.66, TEMPEST_GALE_MAX_HDR) },
      uSkyCyan: { value: makeClampedColor(0.74, 1.54, 1.78, TEMPEST_GALE_MAX_HDR) },
      uStormGold: { value: makeClampedColor(1.74, 1.44, 0.68, TEMPEST_GALE_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  galeRibbonsMat.name = `${prefix}_tempest_gale_ribbons_mat`;
  matsOut.push(galeRibbonsMat);

  const galeRibbonsMesh = new THREE.Mesh(geos.galeRibbons, galeRibbonsMat);
  galeRibbonsMesh.name = `${prefix}_tempest_gale_ribbons_mesh`;
  galeRibbonsMesh.renderOrder = 3;
  root.add(galeRibbonsMesh);

  return {
    root,
    anemometerRotorPivot,
    windVanePivot,
    chimePivotL,
    chimePivotR,
    stormSparksPivot,
    conduitsMat,
    stormCoreMat,
    stormSparksMat,
    galeRibbonsMat,
  };
}

function animateTempestGaleRig(
  rig: TempestGaleRig,
  time: number,
  consecrated: number,
  phase: number,
): void {
  const k = clamp(consecrated, 0, 1);
  const t = time + phase;

  rig.galeRibbonsMat.uniforms.uTime.value = time;
  rig.galeRibbonsMat.uniforms.uConsecrated.value = k;

  // Spinning brass anemometer rotor accelerates markedly when consecrated
  rig.anemometerRotorPivot.rotation.y = t * lerp(1.15, 4.2, k);
  // Wind-vane gently hunts into shifting high-altitude currents
  rig.windVanePivot.rotation.y = Math.sin(t * 0.75) * 0.48 + Math.sin(t * 1.9) * 0.14 * k;

  // Articulated brass wind-chimes chime-sway strictly clear of piers (`'ZYX'` Euler)
  const chimeAmp = lerp(0.035, 0.095, k);
  const chimeFreq = lerp(1.65, 3.1, k);
  rig.chimePivotL.rotation.set(
    Math.sin(t * chimeFreq) * chimeAmp,
    Math.sin(t * 0.9) * 0.25,
    Math.cos(t * chimeFreq * 0.88) * chimeAmp,
  );
  rig.chimePivotR.rotation.set(
    Math.sin(t * chimeFreq + 1.4) * chimeAmp,
    Math.cos(t * 0.92) * 0.25,
    Math.cos(t * chimeFreq * 0.84 + 0.9) * chimeAmp,
  );

  // Swirling storm-sparks overhead
  rig.stormSparksPivot.rotation.y = t * lerp(0.45, 1.35, k);
  rig.stormSparksPivot.position.y = Math.sin(t * lerp(1.4, 2.8, k)) * 0.1;

  // HDR brightening from dormant cobalt pilot to consecrated sky-span surge (<= 1.78)
  const pulse = 0.9 + 0.1 * Math.sin(t * 4.4);
  const condGain = lerp(0.32, 1.0, k) * pulse;
  setClampedRGB(
    rig.conduitsMat.color,
    0.56 * condGain,
    1.36 * condGain,
    1.74 * condGain,
    TEMPEST_CONDUIT_MAX_HDR,
  );

  const coreGain = lerp(0.36, 1.0, k) * (0.92 + 0.08 * Math.sin(t * 5.6));
  setClampedRGB(
    rig.stormCoreMat.color,
    0.72 * coreGain,
    1.54 * coreGain,
    1.78 * coreGain,
    TEMPEST_CORE_MAX_HDR,
  );

  const sparkGain = lerp(0.3, 1.0, k) * pulse;
  setClampedRGB(
    rig.stormSparksMat.color,
    0.68 * sparkGain,
    1.46 * sparkGain,
    1.76 * sparkGain,
    TEMPEST_SPARK_MAX_HDR,
  );
}

// ============================================================================
// 11. Archway 4: Nightlord Omen Archway (`nightlord_omen_archway`)
//     Abyssal Approach — Obsidian Omen Resolve (~4.8m W x 5.30m H, clear 2.5m x 3.30m)
// ============================================================================

interface NightlordOmenGeos {
  archSolid: THREE.BufferGeometry;
  runesGlow: THREE.BufferGeometry;
  lanternSolid: THREE.BufferGeometry;
  lanternCoreGlow: THREE.BufferGeometry;
  runeShardsSolid: THREE.BufferGeometry;
  runeShardsGlow: THREE.BufferGeometry;
  duskVeil: THREE.BufferGeometry;
}

interface NightlordOmenRig {
  root: THREE.Group;
  lanternPivot: THREE.Group;
  runeShardsPivot: THREE.Group;
  runesMat: THREE.MeshBasicMaterial;
  lanternCoreMat: THREE.MeshBasicMaterial;
  runeShardsGlowMat: THREE.MeshBasicMaterial;
  duskVeilMat: THREE.ShaderMaterial;
}

function buildNightlordOmenGeos(): NightlordOmenGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];
  const lanternSolidParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  const shardSolidParts: THREE.BufferGeometry[] = [];
  const shardGlowParts: THREE.BufferGeometry[] = [];

  // Pier centers at x = +-1.72m -> outer max XZ radius <= 2.31m <= 2.34m!
  // Orbiting obsidian rune shards orbit at R_orbit = 2.58m (>= 24cm strictly outside all piers!)
  const pierX = 1.72;

  // --- A. Twin 3-Tier Volcanic-Basalt & Burnished-Gold Plinths + Fluted Gothic Obsidian Piers ---
  for (let side = -1; side <= 1; side += 2) {
    const px = side * pierX;

    // Tier 1 Plinth (strictly flush y = 0.00..0.24m, x in [1.26, 2.18] -> inner clearance 2.52m >= 2.50m;
    // max corner XZ radius = hypot(2.18, 0.38) = 2.213m <= 2.34m!)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.92, 0.24, 1.02, 0.14),
      TONE.volcanicBasalt,
      px,
      0.0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Tier 2 Basalt Plinth with Dark-Gold Trim (y = 0.24..0.46m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.84, 0.22, 0.92, 0.12),
      TONE.basaltMid,
      px,
      0.24,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.86, 0.045, 0.94, 0.1),
      TONE.darkGold,
      px,
      0.44,
      0,
    );
    // Tier 3 Plinth Crown (y = 0.46..0.64m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.78, 0.18, 0.86, 0.1, { topTaperX: 0.94, topTaperZ: 0.94 }),
      TONE.obsidianPitch,
      px,
      0.46,
      0,
    );

    // Fluted Gothic Volcanic-Basalt & Obsidian Pier Shaft (y = 0.62..2.74m, x in [1.34, 2.10])
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.72, 2.12, 0.78, 0.09),
      TONE.volcanicBasalt,
      px,
      0.62,
      0,
    );

    // 4 Engaged Faceted Obsidian Buttress Colonnettes clasped with dark-gold rings
    for (let cxSign = -1; cxSign <= 1; cxSign += 2) {
      for (let czSign = -1; czSign <= 1; czSign += 2) {
        const colX = px + cxSign * 0.3;
        const colZ = czSign * 0.32;
        placeTonePart(
          solidParts,
          buildRawTurnedLoft(
            [
              { y: 0.62, rx: 0.088 },
              { y: 0.78, rx: 0.068 },
              { y: 1.66, rx: 0.064 },
              { y: 2.54, rx: 0.068 },
              { y: 2.74, rx: 0.104 },
            ],
            8,
          ),
          TONE.obsidianFacet,
          colX,
          0,
          colZ,
        );
        placeTonePart(
          solidParts,
          buildRawFacetedRing(0.084, 0.015, 6, 10),
          TONE.eclipseGold,
          colX,
          1.66,
          colZ,
        );
      }
    }

    // Recessed Vertical Pale-Violet Omen Rune Channels & Eclipse Medallions on front & rear
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const zf = zSign * 0.395;
      placeLuminousPart(
        runeParts,
        buildRawChamferedBlock(0.044, 1.72, 0.028, 0.008),
        [0.72, 0.44, 0.9],
        [0.44, 0.16, 0.78],
        px,
        0.82,
        zf,
      );
      placeTonePart(
        solidParts,
        buildRawFacetedRing(0.135, 0.02, 6, 14),
        TONE.eclipseGold,
        px,
        1.68,
        zf + zSign * 0.018,
        Math.PI * 0.5,
        0,
        0,
      );
      placeLuminousPart(
        runeParts,
        buildRawFacetedGem(0.072, 0.095, 0.095, 6),
        [0.76, 0.48, 0.9],
        [0.48, 0.18, 0.8],
        px,
        1.68,
        zf + zSign * 0.022,
        0,
        0,
        0,
        1,
        1,
        0.5,
      );
    }

    // Gothic Horned Basalt Corbel Capital (y = 2.72..2.94m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.86, 0.22, 0.9, 0.1, { bottomTaperX: 0.86, bottomTaperZ: 0.86 }),
      TONE.basaltMid,
      px,
      2.72,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.88, 0.055, 0.92, 0.08),
      TONE.darkGold,
      px,
      2.9,
      0,
    );

    // Soaring Pointed Outer Obsidian Pinnacle Spire (x = +-1.82m, max |x| <= 2.20m -> R_xz <= 2.26m <= 2.34m!)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.54, 0.84, 0.58, 0.08, { topTaperX: 0.82, topTaperZ: 0.82 }),
      TONE.obsidianPitch,
      px + side * 0.08,
      2.94,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.22, 0.22, 0.88, 6),
      TONE.obsidianFacet,
      px + side * 0.08,
      3.78,
      0,
    );
    // Seated golden eclipse crescent topping each pier pinnacle
    placeTonePart(
      solidParts,
      buildRawVerticalCrescent(0.14, Math.PI * 1.15, 10, 0.026, 0.022),
      TONE.eclipseGold,
      px + side * 0.08,
      4.56,
      0,
    );
  }

  // --- B. Pointed Abyssal Eclipse Arch Vault (inner soffit apex y = 4.32m, outer apex y = 4.86m) ---
  const halfSegs = 16;
  const buildAbyssalRib = (
    xBase: number,
    yBase: number,
    yApex: number,
    curveBow: number,
    hw: number,
    ht: number,
    tone: MatTone,
  ): void => {
    for (let side = -1; side <= 1; side += 2) {
      const pts: [number, number, number][] = [];
      const hws: number[] = [];
      const hts: number[] = [];
      for (let i = 0; i <= halfSegs; i++) {
        const t = i / halfSegs; // Strictly monotonic 0 -> 1
        const x = side * xBase * Math.pow(1 - t, 0.76);
        const y = lerp(yBase, yApex, Math.pow(t, 0.7)) + Math.sin(t * Math.PI) * curveBow;
        pts.push([x, y, 0]);
        hws.push(hw * lerp(1.06, 0.86, t));
        hts.push(ht);
      }
      placeTonePart(
        solidParts,
        buildRawSweptRib(pts, hws, hts, { refAxis: [0, 0, 1], bevelRatio: 0.3 }),
        tone,
      );
    }
  };

  buildAbyssalRib(1.34, 2.66, 4.36, 0.2, 0.072, 0.4, TONE.darkGold);
  buildAbyssalRib(1.56, 2.7, 4.62, 0.24, 0.11, 0.45, TONE.obsidianPitch);
  buildAbyssalRib(1.78, 2.74, 4.86, 0.26, 0.076, 0.36, TONE.volcanicBasalt);
  // Sculpted obsidian-gilt keystone soffit anchor boss seating lantern chain top solidly into pointed arch soffit
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.22, rx: 0.052 },
        { y: 4.28, rx: 0.082 },
        { y: 4.36, rx: 0.1 },
        { y: 4.42, rx: 0.07 },
      ],
      8,
    ),
    TONE.obsidianPitch,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.072, 0.014, 6, 12),
    TONE.eclipseGold,
    0,
    4.26,
    0,
  );

  // 11 Glowing Pale-Violet Voussoir Rune Glyphs & Outer Obsidian Spines
  for (let side = -1; side <= 1; side += 2) {
    for (let g = 1; g <= 5; g++) {
      const t = g / 6;
      const gx = side * 1.56 * Math.pow(1 - t, 0.76);
      const gy = lerp(2.74, 4.62, Math.pow(t, 0.7)) + Math.sin(t * Math.PI) * 0.24;
      for (let zSign = -1; zSign <= 1; zSign += 2) {
        placeLuminousPart(
          runeParts,
          buildRawFacetedGem(0.052, 0.078, 0.078, 6),
          [0.74, 0.46, 0.9],
          [0.44, 0.16, 0.78],
          gx,
          gy,
          zSign * 0.46,
          0,
          0,
          0,
          1,
          1,
          0.45,
        );
      }
      // Outer jagged obsidian crocket spine (kept well within R_xz <= 2.31m)
      const ox = side * 1.8 * Math.pow(1 - t, 0.76);
      const oy = lerp(2.8, 4.86, Math.pow(t, 0.7)) + Math.sin(t * Math.PI) * 0.26;
      placeTonePart(
        solidParts,
        buildRawTaperedSpire(0.05, 0.044, 0.22, 6, { leanX: side * 0.04 }),
        g % 2 === 0 ? TONE.eclipseGold : TONE.obsidianFacet,
        ox,
        oy,
        0,
        0,
        0,
        -side * (0.52 - t * 0.34),
      );
    }
    // Flying Gothic Spandrel Rib connecting pinnacle to arch extrados
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [side * 1.66, 3.64, 0],
          [side * 1.24, 3.92, 0],
          [side * 0.84, 4.18, 0],
        ],
        [0.048, 0.044, 0.038],
        [0.2, 0.18, 0.16],
        { refAxis: [0, 0, 1] },
      ),
      TONE.darkGold,
    );
  }
  // Keystone central rune gem (11th glyph)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    placeLuminousPart(
      runeParts,
      buildRawFacetedGem(0.08, 0.115, 0.115, 8),
      [0.78, 0.52, 0.9],
      [0.48, 0.2, 0.82],
      0,
      4.56,
      zSign * 0.47,
      0,
      0,
      0,
      1,
      1,
      0.5,
    );
  }

  // --- C. Iconic Sculpted Eclipsed Golden Crescent & Obsidian Omen Halo Crown (y = 4.65..5.30m) ---
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.42, 0.28, 0.52, 0.06),
    TONE.obsidianPitch,
    0,
    4.56,
    0,
  );
  // Sweeping Burnished-Gold Upward Crescent Horn Cradle (peaks at y = 5.30m)
  placeTonePart(
    solidParts,
    buildRawVerticalCrescent(0.36, Math.PI * 1.24, 18, 0.062, 0.054),
    TONE.eclipseGold,
    0,
    4.7,
    0,
  );
  // Inner Faceted Dark-Obsidian Eclipse Disc & Glowing Violet Corona Ring
  placeTonePart(
    solidParts,
    buildRawFacetedGem(0.18, 0.18, 0.18, 12),
    TONE.obsidianFacet,
    0,
    5.02,
    0,
    0,
    0,
    0,
    1,
    1,
    0.42,
  );
  placeLuminousPart(
    runeParts,
    buildRawFacetedRing(0.205, 0.022, 6, 18),
    [0.78, 0.5, 0.9],
    [0.5, 0.2, 0.82],
    0,
    5.02,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // --- D. Suspended Hexagonal Dark-Gold Dusk-Vow Lantern (`lanternPivot` at (0, 4.24, 0), bottom >= 3.38m) ---
  // Suspension chain rod anchored solidly into obsidian-gilt keystone boss (y = +0.08..-0.28m)
  placeTonePart(
    lanternSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.28, rx: 0.022 },
        { y: -0.14, rx: 0.032 },
        { y: 0.0, rx: 0.026 },
        { y: 0.08, rx: 0.024 },
      ],
      8,
    ),
    TONE.darkGold,
  );
  // Lantern Gothic Cap Roof & Base Dish
  placeTonePart(
    lanternSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.38, rx: 0.22 },
        { y: -0.32, rx: 0.19 },
        { y: -0.26, rx: 0.07 },
      ],
      6,
    ),
    TONE.obsidianPitch,
  );
  placeTonePart(
    lanternSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.84, rx: 0.015 },
        { y: -0.74, rx: 0.16 },
        { y: -0.68, rx: 0.2 },
      ],
      6,
    ),
    TONE.darkGold,
  );
  // 6 Slim Dark-Gold Cage Mullions framing the glowing Dusk-Vow Flame Core
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const lx = Math.cos(a) * 0.175;
    const lz = Math.sin(a) * 0.175;
    placeTonePart(
      lanternSolidParts,
      buildRawTurnedLoft(
        [
          { y: -0.69, rx: 0.016 },
          { y: -0.53, rx: 0.02 },
          { y: -0.37, rx: 0.016 },
        ],
        6,
      ),
      TONE.eclipseGold,
      lx,
      0,
      lz,
    );
  }
  // Glowing Velvet-Violet & Eclipse-Gold Dusk-Vow Flame Core (bottom at world y >= 3.40m > 3.30m)
  placeLuminousPart(
    lanternCoreParts,
    buildRawFacetedGem(0.105, 0.15, 0.14, 8),
    [0.82, 0.56, 0.9],
    [0.52, 0.2, 0.84],
    0,
    -0.53,
    0,
  );

  // --- E. 8 Orbiting Faceted Obsidian Rune Shards at `R_orbit = 2.58m` (>= 24cm strictly outside all piers!) ---
  const R_ORBIT = 2.58;
  const shardCount = 8;
  for (let i = 0; i < shardCount; i++) {
    const a = (i / shardCount) * TAU;
    const isTall = i % 2 === 0;
    const sx = Math.cos(a) * R_ORBIT;
    const sz = Math.sin(a) * R_ORBIT;
    const sy = 2.15 + (i % 4) * 0.42;
    const halfH = isTall ? 0.26 : 0.18;
    // Faceted dark obsidian obelisk shard (max radial thickness 0.055m -> inner face >= 2.525m >> 2.31m!)
    placeTonePart(
      shardSolidParts,
      buildRawFacetedGem(0.055, halfH, halfH * 0.82, 6),
      TONE.obsidianFacet,
      sx,
      sy,
      sz,
      0,
      -a,
      0,
    );
    // Gold collar band on shard
    placeTonePart(
      shardSolidParts,
      buildRawFacetedRing(0.062, 0.012, 6, 8),
      TONE.eclipseGold,
      sx,
      sy,
      sz,
    );
    // Inlaid glowing violet rune diamond on outer & inner shard faces
    placeLuminousPart(
      shardGlowParts,
      buildRawFacetedGem(0.032, halfH * 0.52, halfH * 0.48, 6),
      [0.78, 0.5, 0.9],
      [0.48, 0.18, 0.82],
      sx + Math.cos(a) * 0.044,
      sy,
      sz + Math.sin(a) * 0.044,
    );
    placeLuminousPart(
      shardGlowParts,
      buildRawFacetedGem(0.03, halfH * 0.48, halfH * 0.44, 6),
      [0.78, 0.5, 0.9],
      [0.48, 0.18, 0.82],
      sx - Math.cos(a) * 0.044,
      sy,
      sz - Math.sin(a) * 0.044,
    );
  }

  // --- F. Soft Organic Dusk Shimmer Veil contoured strictly inside upper eclipse arch reveal ---
  const duskVeil = buildUvPointedArchVeil({
    halfSpan: 1.16,
    yBottom: 2.72,
    yApex: 4.26,
    zCenter: 0,
    zWaveAmp: 0.044,
    rows: 16,
    cols: 18,
    archPower: 0.72,
  });

  return {
    archSolid: mergeSculptedGeos(solidParts, true, true),
    runesGlow: mergeSculptedGeos(runeParts, true, false),
    lanternSolid: mergeSculptedGeos(lanternSolidParts, true, false),
    lanternCoreGlow: mergeSculptedGeos(lanternCoreParts, true, false),
    runeShardsSolid: mergeSculptedGeos(shardSolidParts, true, false),
    runeShardsGlow: mergeSculptedGeos(shardGlowParts, true, false),
    duskVeil,
  };
}

function instantiateNightlordOmenRig(
  geos: NightlordOmenGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): NightlordOmenRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_omen_root`;

  const solidMesh = new THREE.Mesh(geos.archSolid, solidMat);
  solidMesh.name = `${prefix}_nightlord_omen_solid`;
  root.add(solidMesh);

  const runesMat = createLuminousMat(
    `${prefix}_nightlord_runes_mat`,
    1.18,
    0.58,
    1.72,
    NIGHTLORD_RUNE_MAX_HDR,
    matsOut,
  );
  const runesMesh = new THREE.Mesh(geos.runesGlow, runesMat);
  runesMesh.name = `${prefix}_nightlord_omen_runes`;
  root.add(runesMesh);

  // Suspended Dusk-Vow Lantern (`rotation.order = 'ZYX'`)
  const lanternPivot = new THREE.Group();
  lanternPivot.name = `${prefix}_nightlord_lantern_pivot`;
  lanternPivot.rotation.order = 'ZYX';
  lanternPivot.position.set(0, 4.24, 0);

  const lanternSolidMesh = new THREE.Mesh(geos.lanternSolid, solidMat);
  lanternSolidMesh.name = `${prefix}_nightlord_lantern_solid`;
  lanternPivot.add(lanternSolidMesh);

  const lanternCoreMat = createLuminousMat(
    `${prefix}_nightlord_lantern_core_mat`,
    1.42,
    0.76,
    1.78,
    NIGHTLORD_LANTERN_MAX_HDR,
    matsOut,
  );
  const lanternCoreMesh = new THREE.Mesh(geos.lanternCoreGlow, lanternCoreMat);
  lanternCoreMesh.name = `${prefix}_nightlord_lantern_core_glow`;
  lanternPivot.add(lanternCoreMesh);
  root.add(lanternPivot);

  // Orbiting Obsidian Rune Shards (`R_orbit = 2.58m`)
  const runeShardsPivot = new THREE.Group();
  runeShardsPivot.name = `${prefix}_nightlord_rune_shards_pivot`;

  const runeShardsSolidMesh = new THREE.Mesh(geos.runeShardsSolid, solidMat);
  runeShardsSolidMesh.name = `${prefix}_nightlord_rune_shards_solid`;
  runeShardsPivot.add(runeShardsSolidMesh);

  const runeShardsGlowMat = createLuminousMat(
    `${prefix}_nightlord_rune_shards_glow_mat`,
    1.34,
    0.7,
    1.76,
    NIGHTLORD_SHARD_MAX_HDR,
    matsOut,
  );
  const runeShardsGlowMesh = new THREE.Mesh(geos.runeShardsGlow, runeShardsGlowMat);
  runeShardsGlowMesh.name = `${prefix}_nightlord_rune_shards_glow`;
  runeShardsPivot.add(runeShardsGlowMesh);
  root.add(runeShardsPivot);

  // Soft Dusk Shimmer Veil (`alpha <= 0.22`)
  const duskVeilMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_ARCHWAY_UV_NORMAL_VERT,
    fragmentShader: NIGHTLORD_DUSK_VEIL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uConsecrated: { value: 0 },
      uVelvetIndigo: { value: makeClampedColor(0.68, 0.28, 1.44, NIGHTLORD_VEIL_MAX_HDR) },
      uPaleViolet: { value: makeClampedColor(1.36, 0.86, 1.76, NIGHTLORD_VEIL_MAX_HDR) },
      uEclipseGold: { value: makeClampedColor(1.74, 1.32, 0.56, NIGHTLORD_VEIL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  duskVeilMat.name = `${prefix}_nightlord_dusk_veil_mat`;
  matsOut.push(duskVeilMat);

  const duskVeilMesh = new THREE.Mesh(geos.duskVeil, duskVeilMat);
  duskVeilMesh.name = `${prefix}_nightlord_dusk_veil_mesh`;
  duskVeilMesh.renderOrder = 3;
  root.add(duskVeilMesh);

  return {
    root,
    lanternPivot,
    runeShardsPivot,
    runesMat,
    lanternCoreMat,
    runeShardsGlowMat,
    duskVeilMat,
  };
}

function animateNightlordOmenRig(
  rig: NightlordOmenRig,
  time: number,
  consecrated: number,
  phase: number,
): void {
  const k = clamp(consecrated, 0, 1);
  const t = time + phase;

  rig.duskVeilMat.uniforms.uTime.value = time;
  rig.duskVeilMat.uniforms.uConsecrated.value = k;

  // Suspended dusk-vow lantern gentle sway (`'ZYX'` order)
  const swayAmp = lerp(0.026, 0.064, k);
  const swayFreq = lerp(1.0, 1.62, k);
  rig.lanternPivot.rotation.set(
    Math.sin(t * swayFreq) * swayAmp,
    t * lerp(0.16, 0.48, k),
    Math.cos(t * swayFreq * 0.79) * swayAmp * 0.75,
  );

  // Orbiting obsidian rune shards orbit cleanly outside outer pier silhouettes at R_orbit = 2.58m
  rig.runeShardsPivot.rotation.y = t * lerp(0.24, 0.76, k);
  rig.runeShardsPivot.position.y = Math.sin(t * lerp(0.9, 1.85, k)) * 0.14;

  // HDR ramping from dormant dusk pilot glow to consecrated omen radiance (<= 1.78)
  const pulse = 0.92 + 0.08 * Math.sin(t * 2.9);
  const runeGain = lerp(0.34, 1.0, k) * pulse;
  setClampedRGB(
    rig.runesMat.color,
    1.18 * runeGain,
    0.58 * runeGain,
    1.74 * runeGain,
    NIGHTLORD_RUNE_MAX_HDR,
  );

  const lanternGain = lerp(0.38, 1.0, k) * (0.93 + 0.07 * Math.sin(t * 4.1));
  setClampedRGB(
    rig.lanternCoreMat.color,
    1.42 * lanternGain,
    0.78 * lanternGain,
    1.78 * lanternGain,
    NIGHTLORD_LANTERN_MAX_HDR,
  );

  const shardGain = lerp(0.32, 1.0, k) * pulse;
  setClampedRGB(
    rig.runeShardsGlowMat.color,
    1.34 * shardGain,
    0.72 * shardGain,
    1.76 * shardGain,
    NIGHTLORD_SHARD_MAX_HDR,
  );
}

// ============================================================================
// 12. Shared Geometry Builder & Standalone Model Factory
// ============================================================================

interface AllSanctuaryArchwayGeos {
  solar: SolarTriumphGeos;
  glacial: GlacialVaultGeos;
  tempest: TempestGaleGeos;
  nightlord: NightlordOmenGeos;
  all: THREE.BufferGeometry[];
}

function buildAllSanctuaryArchwayGeos(): AllSanctuaryArchwayGeos {
  const solar = buildSolarTriumphGeos();
  const glacial = buildGlacialVaultGeos();
  const tempest = buildTempestGaleGeos();
  const nightlord = buildNightlordOmenGeos();
  const all: THREE.BufferGeometry[] = [
    solar.archSolid,
    solar.accentsGlow,
    solar.solarWheelSolid,
    solar.solarHeartGlow,
    solar.pennantSolid,
    solar.dawnEmbersGlow,
    solar.shimmerVeil,
    glacial.archSolid,
    glacial.runesGlow,
    glacial.chandelierSolid,
    glacial.chandelierGlow,
    glacial.frostMotesGlow,
    glacial.coldMistCurtain,
    tempest.archSolid,
    tempest.conduitsGlow,
    tempest.anemometerRotorSolid,
    tempest.windVaneSolid,
    tempest.stormCoreGlow,
    tempest.windChimeSolid,
    tempest.galeRibbons,
    tempest.stormSparksGlow,
    nightlord.archSolid,
    nightlord.runesGlow,
    nightlord.lanternSolid,
    nightlord.lanternCoreGlow,
    nightlord.runeShardsSolid,
    nightlord.runeShardsGlow,
    nightlord.duskVeil,
  ];
  return { solar, glacial, tempest, nightlord, all };
}

function resolveInitialConsecrated(options?: SanctuaryArchwayModelOptions): number {
  if (!options) return 1.0;
  if (typeof options.consecrated === 'boolean') {
    return options.consecrated ? 1.0 : 0.0;
  }
  if (typeof options.active === 'boolean') {
    return options.active ? 1.0 : 0.0;
  }
  return 1.0;
}

export function createSanctuaryArchwayModel(
  kind: SanctuaryArchwayKind,
  options?: SanctuaryArchwayModelOptions,
): SanctuaryArchwayModelResult {
  const idx = resolveKindIndex(kind);
  const resolvedKind: SanctuaryArchwayKind =
    idx >= 0 ? SANCTUARY_ARCHWAY_KINDS[idx] : 'solar_triumph_archway';

  const root = new THREE.Group();
  root.name = `sanctuary_archway_standalone_${resolvedKind}`;
  root.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(
    `sanctuary_archway_standalone_${resolvedKind}_solid_mat`,
    materials,
  );

  let disposed = false;
  let lastTime = 0;
  const defaultConsecrated = resolveInitialConsecrated(options);
  const phase = sanitizeFinite(options?.seed, 0) * TAU;

  if (resolvedKind === 'solar_triumph_archway') {
    const geos = buildSolarTriumphGeos();
    geometries.push(
      geos.archSolid,
      geos.accentsGlow,
      geos.solarWheelSolid,
      geos.solarHeartGlow,
      geos.pennantSolid,
      geos.dawnEmbersGlow,
      geos.shimmerVeil,
    );
    const rig = instantiateSolarTriumphRig(geos, solidMat, materials, 'standalone', phase);
    root.add(rig.root);
    animateSolarTriumphRig(rig, 0, defaultConsecrated, phase);

    return {
      root,
      kind: resolvedKind,
      update(dt: number, time: number, consecratedBlend?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend =
          typeof consecratedBlend === 'number' && Number.isFinite(consecratedBlend)
            ? clamp(consecratedBlend, 0, 1)
            : defaultConsecrated;
        lastTime = safeTime;
        animateSolarTriumphRig(rig, safeTime, safeBlend, phase);
      },
      dispose(): void {
        if (disposed) return;
        disposed = true;
        if (root.parent) root.parent.remove(root);
        for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
        for (let i = 0; i < materials.length; i++) materials[i].dispose();
        geometries.length = 0;
        materials.length = 0;
      },
    };
  }

  if (resolvedKind === 'glacial_vault_archway') {
    const geos = buildGlacialVaultGeos();
    geometries.push(
      geos.archSolid,
      geos.runesGlow,
      geos.chandelierSolid,
      geos.chandelierGlow,
      geos.frostMotesGlow,
      geos.coldMistCurtain,
    );
    const rig = instantiateGlacialVaultRig(geos, solidMat, materials, 'standalone', phase);
    root.add(rig.root);
    animateGlacialVaultRig(rig, 0, defaultConsecrated, phase);

    return {
      root,
      kind: resolvedKind,
      update(dt: number, time: number, consecratedBlend?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend =
          typeof consecratedBlend === 'number' && Number.isFinite(consecratedBlend)
            ? clamp(consecratedBlend, 0, 1)
            : defaultConsecrated;
        lastTime = safeTime;
        animateGlacialVaultRig(rig, safeTime, safeBlend, phase);
      },
      dispose(): void {
        if (disposed) return;
        disposed = true;
        if (root.parent) root.parent.remove(root);
        for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
        for (let i = 0; i < materials.length; i++) materials[i].dispose();
        geometries.length = 0;
        materials.length = 0;
      },
    };
  }

  if (resolvedKind === 'tempest_gale_archway') {
    const geos = buildTempestGaleGeos();
    geometries.push(
      geos.archSolid,
      geos.conduitsGlow,
      geos.anemometerRotorSolid,
      geos.windVaneSolid,
      geos.stormCoreGlow,
      geos.windChimeSolid,
      geos.galeRibbons,
      geos.stormSparksGlow,
    );
    const rig = instantiateTempestGaleRig(geos, solidMat, materials, 'standalone', phase);
    root.add(rig.root);
    animateTempestGaleRig(rig, 0, defaultConsecrated, phase);

    return {
      root,
      kind: resolvedKind,
      update(dt: number, time: number, consecratedBlend?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend =
          typeof consecratedBlend === 'number' && Number.isFinite(consecratedBlend)
            ? clamp(consecratedBlend, 0, 1)
            : defaultConsecrated;
        lastTime = safeTime;
        animateTempestGaleRig(rig, safeTime, safeBlend, phase);
      },
      dispose(): void {
        if (disposed) return;
        disposed = true;
        if (root.parent) root.parent.remove(root);
        for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
        for (let i = 0; i < materials.length; i++) materials[i].dispose();
        geometries.length = 0;
        materials.length = 0;
      },
    };
  }

  // nightlord_omen_archway
  const geos = buildNightlordOmenGeos();
  geometries.push(
    geos.archSolid,
    geos.runesGlow,
    geos.lanternSolid,
    geos.lanternCoreGlow,
    geos.runeShardsSolid,
    geos.runeShardsGlow,
    geos.duskVeil,
  );
  const rig = instantiateNightlordOmenRig(geos, solidMat, materials, 'standalone', phase);
  root.add(rig.root);
  animateNightlordOmenRig(rig, 0, defaultConsecrated, phase);

  return {
    root,
    kind: resolvedKind,
    update(dt: number, time: number, consecratedBlend?: number): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeBlend =
        typeof consecratedBlend === 'number' && Number.isFinite(consecratedBlend)
          ? clamp(consecratedBlend, 0, 1)
          : defaultConsecrated;
      lastTime = safeTime;
      animateNightlordOmenRig(rig, safeTime, safeBlend, phase);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (root.parent) root.parent.remove(root);
      for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
      for (let i = 0; i < materials.length; i++) materials[i].dispose();
      geometries.length = 0;
      materials.length = 0;
    },
  };
}

// ============================================================================
// 13. Pooled Zero-Allocation Sanctuary Archways View (`SanctuaryArchwaysView`)
// ============================================================================

interface PooledSanctuaryArchwaySlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  consecratedFlag: boolean;
  consecratedFactor: number;
  root: THREE.Group;
  solar: SolarTriumphRig;
  glacial: GlacialVaultRig;
  tempest: TempestGaleRig;
  nightlord: NightlordOmenRig;
}

export class SanctuaryArchwaysView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledSanctuaryArchwaySlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(poolSize: number = SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE) {
    this.maxSlots =
      typeof poolSize === 'number' && Number.isFinite(poolSize)
        ? Math.floor(clamp(poolSize, 0, 64))
        : SANCTUARY_ARCHWAY_DEFAULT_POOL_SIZE;
    this.proximityRadius = SANCTUARY_ARCHWAY_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'SanctuaryArchwaysViewRoot';
    this.group.rotation.order = 'YXZ';

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllSanctuaryArchwayGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'sanctuary_archways_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `sanctuary_archway_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.rotation.order = 'YXZ';
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const solar = instantiateSolarTriumphRig(
          geoSets.solar,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const glacial = instantiateGlacialVaultRig(
          geoSets.glacial,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestGaleRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordOmenRig(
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
          consecratedFlag: false,
          consecratedFactor: 0,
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

  private resetSlot(slot: PooledSanctuaryArchwaySlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.consecratedFlag = false;
    slot.consecratedFactor = 0;
    slot.root.visible = false;
    slot.solar.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlotFields(
    slot: PooledSanctuaryArchwaySlot,
    id: string,
    kindIdx: number,
    x: number,
    y: number,
    z: number,
    yaw: number | undefined,
    scale: number | undefined,
    consecratedFlag: boolean,
  ): void {
    const wasActiveSameId = slot.active && slot.id === id;
    slot.active = true;
    slot.id = id;
    slot.kindIdx = kindIdx;
    slot.x = sanitizeFinite(x, 0);
    slot.y = sanitizeFinite(y, 0);
    slot.z = sanitizeFinite(z, 0);
    slot.yaw = sanitizeFinite(yaw, 0);
    const rawScale = sanitizeFinite(scale, 1);
    slot.scale = rawScale > 0.01 ? clamp(rawScale, 0.05, 8.0) : 1.0;
    slot.seed = hashIdToUnitSeed(id);
    slot.consecratedFlag = consecratedFlag;

    if (!wasActiveSameId) {
      slot.consecratedFactor = consecratedFlag ? 1 : 0;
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
    slot.solar.shimmerVeilMat.uniforms.uPhase.value = phase;
    slot.glacial.coldMistMat.uniforms.uPhase.value = phase;
    slot.tempest.galeRibbonsMat.uniforms.uPhase.value = phase;
    slot.nightlord.duskVeilMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledSanctuaryArchwaySlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.consecratedFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateSolarTriumphRig(slot.solar, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialVaultRig(slot.glacial, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestGaleRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordOmenRig(slot.nightlord, time, b, phase);
    }
  }

  private setArchwayFields(
    id: string,
    kind: SanctuaryArchwayKind,
    x: number,
    y: number,
    z: number,
    yaw: number | undefined,
    scale: number | undefined,
    consecratedFlag: boolean,
  ): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const kindIdx = resolveKindIndex(kind);
    if (kindIdx < 0) return false;

    let idx = this.findSlotById(id);
    if (idx < 0) {
      idx = this.findFreeSlot();
      if (idx < 0) return false;
    }

    this.bindSlotFields(this.slots[idx], id, kindIdx, x, y, z, yaw, scale, consecratedFlag);
    this.rebuildActiveIds();
    this.animateSlot(this.slots[idx], this.lastTime);
    return true;
  }

  setArchway(input: SanctuaryArchwayPlacementInput): boolean {
    if (this.disposed || !input || typeof input !== 'object') return false;
    const consecratedFlag = Boolean(input.consecrated || input.active);
    return this.setArchwayFields(
      input.id,
      input.kind,
      input.x,
      input.y,
      input.z,
      input.yaw,
      input.scale,
      consecratedFlag,
    );
  }

  place(
    id: string,
    kind: SanctuaryArchwayKind,
    x: number,
    y: number,
    z: number,
    yaw?: number,
    scale?: number,
    consecrated?: boolean,
  ): boolean {
    return this.setArchwayFields(id, kind, x, y, z, yaw, scale, Boolean(consecrated));
  }

  removeArchway(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncArchways(entries: readonly SanctuaryArchwayPlacementInput[]): void {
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
          this.bindSlotFields(
            this.slots[existingIdx],
            entry.id,
            kindIdx,
            entry.x,
            entry.y,
            entry.z,
            entry.yaw,
            entry.scale,
            Boolean(entry.consecrated || entry.active),
          );
        }
      }

      // Pass 2: release stale slots
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i].active && this.slotMatched[i] === 0) {
          this.resetSlot(this.slots[i]);
        }
      }

      // Pass 3: bind newly added entries into free slots
      for (let e = 0; e < entries.length; e++) {
        const entry = entries[e];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.id !== 'string' || entry.id.length === 0) continue;
        const kindIdx = resolveKindIndex(entry.kind);
        if (kindIdx < 0) continue;

        const existingIdx = this.findSlotById(entry.id);
        if (existingIdx >= 0) {
          this.slotMatched[existingIdx] = 1;
          this.bindSlotFields(
            this.slots[existingIdx],
            entry.id,
            kindIdx,
            entry.x,
            entry.y,
            entry.z,
            entry.yaw,
            entry.scale,
            Boolean(entry.consecrated || entry.active),
          );
          continue;
        }

        const freeIdx = this.findFreeSlot();
        if (freeIdx < 0) break;
        this.slotMatched[freeIdx] = 1;
        this.bindSlotFields(
          this.slots[freeIdx],
          entry.id,
          kindIdx,
          entry.x,
          entry.y,
          entry.z,
          entry.yaw,
          entry.scale,
          Boolean(entry.consecrated || entry.active),
        );
      }
    } else {
      for (let i = 0; i < this.slots.length; i++) {
        this.resetSlot(this.slots[i]);
      }
    }

    this.rebuildActiveIds();

    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) {
        this.animateSlot(this.slots[i], this.lastTime);
      }
    }
  }

  setArchwayConsecrated(id: string, consecrated: boolean): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.slots[idx].consecratedFlag = Boolean(consecrated);
    return true;
  }

  getConsecratedFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].consecratedFactor;
  }

  update(
    dt: number,
    time: number,
    camPos?: { x: number; y: number; z: number } | THREE.Vector3 | null,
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

      const baseTarget = slot.consecratedFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.consecratedFactor !== targetBlend) {
        const diff = targetBlend - slot.consecratedFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.consecratedFactor = targetBlend;
        } else {
          slot.consecratedFactor = clamp(slot.consecratedFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  activeCount(): number {
    return this._activeCount;
  }

  getActiveCount(): number {
    return this._activeCount;
  }

  getActiveIds(out?: string[]): string[] {
    if (out) {
      out.length = 0;
      for (let i = 0; i < this.activeIdsBuf.length; i++) {
        out.push(this.activeIdsBuf[i]);
      }
      return out;
    }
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
