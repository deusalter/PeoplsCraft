// Sculpted 3D Grand Astral Observatories (`AstralObservatoriesView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental astronomical observatories across PeoplsCraft biomes (front facing +Z,
// strict flush grounding minY = 0.0000, height ~3.95m-4.65m, width ~2.90m-3.30m):
//   1. Solar Heliostat Dome (`solar_heliostat_dome`, Sanctuary Crown Peak,
//      width ~3.30m, height ~4.25m, minY = 0.0000):
//      - Tiered circular limestone & brushed-gold drum (y = 0.00..2.14m): 2-tier chamfered
//        ashlar plinth (R = 1.64m), 8 fluted limestone pilasters framing 7 recessed arched
//        clerestory observation windows (<= 1.72 HDR warm amber glow), front +Z stepped
//        observatory threshold portal, and a geared bronze azimuth roller track (y = 2.02..2.14m).
//      - Rotating ribbed brushed-gold & alabaster hemispherical cupola (`domeAzimuthPivot` at
//        y = 2.12m) with open front-zenith observation slit and golden arch cheeks.
//      - Split louvered antique-bronze dome shutters (`shutterPivotL`, `shutterPivotR` nested
//        on `domeAzimuthPivot`, centered at local sphere origin, >= 6.5cm radial clearance
//        outside dome shell) parting smoothly (`rotY` 0 -> +-0.58 rad) as alignment rises.
//      - Articulated multi-mirror golden heliostat tracking telescope (`telescopePitchPivot`
//        at y = 2.48m + telescoping `telescopeExtendPivot`) with fluted brass optical tube,
//        secondary mirror spider vanes, counterweight ring, and recessed amber solar lens
//        (<= 1.76 HDR) elevating cleanly through the parted aperture.
//      - Sheer feathery warm-amber solar projection ray (`solarRayMesh` + `SOLAR_RAY_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.76 HDR).
//   2. Glacial Star Sextant (`glacial_star_sextant`, Frostpeak Summit Observatory,
//      width ~3.10m, height ~3.95m, minY = 0.0000):
//      - Terraced hexagonal dark-granite & ice-buttressed deck (y = 0.00..1.18m, R = 1.54m)
//        anchored by 6 angled deep-sapphire glacial ice-buttress fins, hammered-silver compass
//        rose deck inlay, front +Z steps, and low silver balustrade stanchions.
//      - Twin curved graduated hammered-silver meridian arcs (R_inner = 1.24m, R_outer = 1.44m,
//        inner faces at x = +-0.26m -> 0.52m clear central track) with engraved degree ticks,
//        sapphire alignment pins, and a sculpted polar zenith crest reaching y = 3.95m.
//      - Articulated brass-and-sapphire star-sighting telescope arm (`sextantArmPivot` at
//        x = 0, y = 1.62m, z = 0, >= 9cm radial & >= 12cm lateral clearance at every angle)
//        pivoting across the meridian scale (pitch +0.25 -> -0.72 rad).
//      - Shimmering sapphire cryo-lens focal prism (`cryoLensPivot` + `CRYO_LENS_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.76 HDR).
//   3. Tempest Barometer Spire (`tempest_barometer_spire`, Sky Citadel Meteorological Observatory,
//      width ~2.90m, height ~4.65m, minY = 0.0000):
//      - Stepped octagonal blue-slate & granite spire base (y = 0.00..2.86m) strapped with 3
//        riveted verdigris-copper & antique-bronze structural collars, 4 proud round riveted
//        bronze barometric pressure gauges with recessed dials & needles, and an open
//        chamfered instrument gallery deck (y = 2.35m).
//      - Coiled verdigris-copper thunder-barometer helix (y = 1.05..2.30m, R = 0.72m,
//        >= 12cm clear of spire waist) with 4 glowing cobalt mercury-column sight-tubes
//        (<= 1.74 HDR).
//      - Elevated instrument mast with 3-cup rotating brass anemometer rotor (`anemometerPivot`
//        at y = 3.48m, R = 0.56m) and sweeping gilded dragon-arrow weathervane
//        (`weathervanePivot` at y = 4.18m, 0.70m vertical center clearance, length 1.24m),
//        crowned by a gilded lightning-conductor spire tip at y = 4.65m.
//      - Smooth aerodynamic cobalt-gold storm arc filaments (`stormArcMesh` + `STORM_ARC_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.76 HDR).
//   4. Nightlord Eclipse Orrery (`nightlord_eclipse_orrery`, Hollow Threshold Astral Vault,
//      width ~3.20m, height ~4.15m, minY = 0.0000):
//      - 3-tier chamfered dark-basalt circular sundial plinth (R = 1.58m, y = 0.00..0.72m)
//        inlaid with 12 radial burnished-gold solstice hour-ticks and 4 grounded obsidian
//        corner obelisk markers.
//      - Twin-ribbed fractured obsidian & gold-inlaid astronomical gnomon meridian arch
//        (R_inner = 1.28m, apex + zenith gnomon needle to y = 4.14m, >= 24cm clearance around
//        outer astrolabe ring).
//      - Suspended counter-rotating dual-ring eclipse astrolabe (`outerAstrolabePivot` R = 0.96m,
//        `innerAstrolabePivot` R = 0.72m, both centered at (0, 2.38, 0), >= 14.5cm radial
//        clearance between rings at every 3D gimbal angle).
//      - Centered fractured pitch-obsidian cleft double-pyramid Dark-Sun prism (`darkSunPivot`
//        at (0, 2.38, 0), R = 0.34m, >= 33cm clearance inside inner ring) with glowing gold-
//        amethyst cleft fissure & domain-warped violet-gold eclipse corona halo
//        (`ECLIPSE_CORONA_FRAG`, NormalBlending, depthWrite: false, <= 1.78 HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed & swept geometry (zero raw cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`ASTRAL_OBSERVATORY_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) across ALL solid
//     domes, shutters, telescopes, sextant arcs, anemometers, astrolabe rings, prisms & stone.
//   - Zero per-frame heap allocations inside `setObservatory`, `removeObservatory`,
//     `syncObservatories`, `setObservatoryAligned`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type AstralObservatoryKind =
  | 'solar_heliostat_dome'
  | 'glacial_star_sextant'
  | 'tempest_barometer_spire'
  | 'nightlord_eclipse_orrery';

export const ASTRAL_OBSERVATORY_MAX_HDR = 1.8;
export const ASTRAL_OBSERVATORY_PROXIMITY_RADIUS = 12.0;
export const ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE = 8;
export const ASTRAL_OBSERVATORY_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const ASTRAL_OBSERVATORY_MAX_VERT_COLOR = 0.9;

export const ASTRAL_OBSERVATORY_KINDS: readonly AstralObservatoryKind[] = [
  'solar_heliostat_dome',
  'glacial_star_sextant',
  'tempest_barometer_spire',
  'nightlord_eclipse_orrery',
] as const;

export interface AstralObservatorySpec {
  readonly kind: AstralObservatoryKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const ASTRAL_OBSERVATORY_SPECS: Readonly<
  Record<AstralObservatoryKind, AstralObservatorySpec>
> = {
  solar_heliostat_dome: {
    kind: 'solar_heliostat_dome',
    label: 'Solar Heliostat Dome',
    roleTheme: 'Sanctuary Crown Peak',
    footprintRadius: 1.65,
    approxWidth: 3.3,
    approxHeight: 4.25,
    accentHex: 0xf6bc4c,
  },
  glacial_star_sextant: {
    kind: 'glacial_star_sextant',
    label: 'Glacial Star Sextant',
    roleTheme: 'Frostpeak Summit Observatory',
    footprintRadius: 1.55,
    approxWidth: 3.1,
    approxHeight: 3.95,
    accentHex: 0x5cd8ff,
  },
  tempest_barometer_spire: {
    kind: 'tempest_barometer_spire',
    label: 'Tempest Barometer Spire',
    roleTheme: 'Sky Citadel Meteorological Observatory',
    footprintRadius: 1.45,
    approxWidth: 2.9,
    approxHeight: 4.65,
    accentHex: 0x5ab2ff,
  },
  nightlord_eclipse_orrery: {
    kind: 'nightlord_eclipse_orrery',
    label: 'Nightlord Eclipse Orrery',
    roleTheme: 'Hollow Threshold Astral Vault',
    footprintRadius: 1.6,
    approxWidth: 3.2,
    approxHeight: 4.15,
    accentHex: 0xb858ff,
  },
};

export interface AstralObservatorySlot {
  id: string;
  kind: AstralObservatoryKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  aligned?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface AstralObservatoriesViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface AstralObservatoryModelHandle {
  readonly group: THREE.Group;
  readonly kind: AstralObservatoryKind;
  update(dt: number, time: number, alignmentFactor?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < ASTRAL_OBSERVATORY_TOP_CAP_MAX_LINEAR_LUMA (0.65)
const SOLAR_WINDOW_MAX_HDR = 1.72;
const SOLAR_LENS_MAX_HDR = 1.76;
const SOLAR_RAY_MAX_HDR = 1.76;
const CRYO_LENS_MAX_HDR = 1.76;
const MERCURY_TUBE_MAX_HDR = 1.74;
const STORM_ARC_MAX_HDR = 1.76;
const ECLIPSE_CLEFT_MAX_HDR = 1.76;
const ECLIPSE_CORONA_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'solar_heliostat_dome':
      return 0;
    case 'glacial_star_sextant':
      return 1;
    case 'tempest_barometer_spire':
      return 2;
    case 'nightlord_eclipse_orrery':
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
  maxVal = ASTRAL_OBSERVATORY_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, ASTRAL_OBSERVATORY_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Astral Observatories Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Solar Heliostat Dome (Limestone, Alabaster, Brushed Gold, Antique Bronze)
  limestoneLight: { base: [0.65, 0.6, 0.51], rim: [0.81, 0.76, 0.66], ao: 0.28, spec: 0.18, rimStr: 0.36 },
  limestoneMid: { base: [0.52, 0.47, 0.39], rim: [0.72, 0.66, 0.56], ao: 0.32, spec: 0.18, rimStr: 0.38 },
  limestoneShadow: { base: [0.36, 0.33, 0.28], rim: [0.56, 0.52, 0.46], ao: 0.36, spec: 0.16, rimStr: 0.4 },
  alabasterDome: { base: [0.66, 0.63, 0.56], rim: [0.82, 0.78, 0.69], ao: 0.26, spec: 0.22, rimStr: 0.36 },
  brushedGold: { base: [0.76, 0.59, 0.22], rim: [0.9, 0.76, 0.4], ao: 0.2, spec: 0.56, rimStr: 0.46 },
  antiqueBronze: { base: [0.46, 0.34, 0.17], rim: [0.74, 0.58, 0.32], ao: 0.26, spec: 0.5, rimStr: 0.46 },
  darkBronze: { base: [0.27, 0.2, 0.12], rim: [0.56, 0.44, 0.26], ao: 0.32, spec: 0.48, rimStr: 0.48 },
  heliostatBrass: { base: [0.64, 0.48, 0.2], rim: [0.86, 0.72, 0.38], ao: 0.22, spec: 0.56, rimStr: 0.48 },

  // 2. Glacial Star Sextant (Alpine Dark Granite, Sapphire Ice, Hammered Silver, Frosted Brass)
  darkGranite: { base: [0.24, 0.28, 0.34], rim: [0.48, 0.55, 0.66], ao: 0.36, spec: 0.2, rimStr: 0.42 },
  graniteMid: { base: [0.34, 0.39, 0.46], rim: [0.58, 0.65, 0.76], ao: 0.32, spec: 0.22, rimStr: 0.42 },
  froststone: { base: [0.48, 0.54, 0.62], rim: [0.72, 0.8, 0.89], ao: 0.28, spec: 0.24, rimStr: 0.4 },
  sapphireIce: { base: [0.14, 0.39, 0.69], rim: [0.46, 0.79, 0.94], ao: 0.24, spec: 0.54, rimStr: 0.54 },
  deepSapphire: { base: [0.09, 0.24, 0.52], rim: [0.36, 0.66, 0.9], ao: 0.28, spec: 0.56, rimStr: 0.56 },
  hammeredSilver: { base: [0.58, 0.63, 0.7], rim: [0.82, 0.86, 0.92], ao: 0.24, spec: 0.54, rimStr: 0.46 },
  darkSilver: { base: [0.36, 0.41, 0.48], rim: [0.64, 0.71, 0.82], ao: 0.28, spec: 0.52, rimStr: 0.48 },
  frostBrass: { base: [0.62, 0.5, 0.26], rim: [0.84, 0.74, 0.48], ao: 0.24, spec: 0.54, rimStr: 0.48 },

  // 3. Tempest Barometer Spire (Blue Slate, Verdigris Copper, Burnished Bronze, Storm Brass)
  blueSlateDark: { base: [0.2, 0.24, 0.32], rim: [0.44, 0.52, 0.66], ao: 0.36, spec: 0.22, rimStr: 0.44 },
  blueSlateMid: { base: [0.29, 0.34, 0.43], rim: [0.54, 0.62, 0.76], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  slateBevel: { base: [0.4, 0.45, 0.54], rim: [0.65, 0.72, 0.84], ao: 0.28, spec: 0.26, rimStr: 0.42 },
  verdigrisCopper: { base: [0.2, 0.48, 0.45], rim: [0.46, 0.76, 0.72], ao: 0.28, spec: 0.44, rimStr: 0.48 },
  burnishedCopper: { base: [0.58, 0.34, 0.19], rim: [0.82, 0.56, 0.34], ao: 0.24, spec: 0.54, rimStr: 0.48 },
  dialIvory: { base: [0.62, 0.6, 0.52], rim: [0.78, 0.76, 0.68], ao: 0.26, spec: 0.2, rimStr: 0.34 },
  gildedVane: { base: [0.78, 0.61, 0.22], rim: [0.9, 0.78, 0.42], ao: 0.2, spec: 0.58, rimStr: 0.48 },
  stormIron: { base: [0.17, 0.2, 0.26], rim: [0.44, 0.52, 0.64], ao: 0.32, spec: 0.5, rimStr: 0.5 },

  // 4. Nightlord Eclipse Orrery (Volcanic Basalt, Fractured Obsidian, Eclipse Gold, Amethyst)
  volcanicBasalt: { base: [0.15, 0.14, 0.19], rim: [0.38, 0.33, 0.49], ao: 0.34, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.23, 0.21, 0.27], rim: [0.48, 0.43, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianCore: { base: [0.09, 0.08, 0.14], rim: [0.46, 0.3, 0.68], ao: 0.32, spec: 0.54, rimStr: 0.56 },
  obsidianEdge: { base: [0.14, 0.12, 0.2], rim: [0.54, 0.38, 0.76], ao: 0.3, spec: 0.52, rimStr: 0.54 },
  eclipseGold: { base: [0.72, 0.54, 0.2], rim: [0.89, 0.73, 0.38], ao: 0.22, spec: 0.56, rimStr: 0.48 },
  amethystMetal: { base: [0.32, 0.18, 0.48], rim: [0.68, 0.42, 0.88], ao: 0.26, spec: 0.54, rimStr: 0.54 },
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1])
      ? clamp(cArr[o + 1], 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR)
      : 0;
    let b = Number.isFinite(cArr[o + 2])
      ? clamp(cArr[o + 2], 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR)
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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR);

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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, ASTRAL_OBSERVATORY_MAX_VERT_COLOR);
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
 * Sweeps a faceted circular tube along any 3D polyline using parallel-transport frames.
 */
function buildRawCurvedTube(
  points: readonly (readonly [number, number, number])[],
  radii: number | readonly number[],
  radialSegs = 8,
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
 * Sweeps a beveled octagonal beam/rib/arch cross-section along any 3D polyline.
 * Axis convention: `n = cross(t, refAxis)`, `b = cross(t, n)`; `halfWidths` spans `n`,
 * `halfThicknesses` spans `b`. Choose `refAxis` intentionally so wide slabs/arches align cleanly.
 */
function buildRawSweptRib(
  points: readonly (readonly [number, number, number])[],
  halfWidths: readonly number[],
  halfThicknesses: readonly number[],
  opts: { capEnds?: boolean; bevelRatio?: number; refAxis?: readonly [number, number, number] } = {},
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
 * Faceted beveled torus ring in XZ plane (astrolabe rings, azimuth tracks, collars).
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
 * Thickened spherical shell patch centered at local (0, 0, 0).
 * Azimuth `theta` is measured around +Y from +Z (`x = sin(theta)`, `z = cos(theta)`).
 * Elevation `phi` is measured upward from the equator (`y = sin(phi)`, horizontal `cos(phi)`).
 */
function buildRawSphericalShellPatch(
  rInner: number,
  rOuter: number,
  thetaStart: number,
  thetaEnd: number,
  phiStart: number,
  phiEnd: number,
  thetaSegs: number,
  phiSegs: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const stride = thetaSegs + 1;
  const rows = phiSegs + 1;

  // Outer surface (offset 0) then inner surface (offset outerCount)
  for (let layer = 0; layer < 2; layer++) {
    const rad = layer === 0 ? rOuter : rInner;
    for (let ip = 0; ip <= phiSegs; ip++) {
      const phi = lerp(phiStart, phiEnd, ip / phiSegs);
      const cP = Math.cos(phi);
      const sP = Math.sin(phi);
      for (let it = 0; it <= thetaSegs; it++) {
        const theta = lerp(thetaStart, thetaEnd, it / thetaSegs);
        pos.push(Math.sin(theta) * cP * rad, sP * rad, Math.cos(theta) * cP * rad);
      }
    }
  }

  const inOff = rows * stride;

  for (let ip = 0; ip < phiSegs; ip++) {
    const rowA = ip * stride;
    const rowB = (ip + 1) * stride;
    for (let it = 0; it < thetaSegs; it++) {
      // Outer shell (outward normal)
      idx.push(rowA + it, rowA + it + 1, rowB + it);
      idx.push(rowA + it + 1, rowB + it + 1, rowB + it);
      // Inner shell (inward normal)
      idx.push(inOff + rowA + it, inOff + rowB + it, inOff + rowA + it + 1);
      idx.push(inOff + rowA + it + 1, inOff + rowB + it, inOff + rowB + it + 1);
    }
  }

  // Bottom rim (ip = 0) & top rim (ip = phiSegs)
  for (let it = 0; it < thetaSegs; it++) {
    idx.push(it, inOff + it, it + 1);
    idx.push(it + 1, inOff + it, inOff + it + 1);

    const topRow = phiSegs * stride;
    idx.push(topRow + it, topRow + it + 1, inOff + topRow + it);
    idx.push(topRow + it + 1, inOff + topRow + it + 1, inOff + topRow + it);
  }

  // Side edges (it = 0 and it = thetaSegs)
  for (let ip = 0; ip < phiSegs; ip++) {
    const lA = ip * stride;
    const lB = (ip + 1) * stride;
    idx.push(lA, lB, inOff + lA);
    idx.push(lB, inOff + lB, inOff + lA);

    const rA = ip * stride + thetaSegs;
    const rB = (ip + 1) * stride + thetaSegs;
    idx.push(rA, inOff + rA, rB);
    idx.push(rB, inOff + rA, inOff + rB);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Hollow hemispherical wind-cup centered around local (0, 0, 0) opening toward +Z.
 */
function buildRawHemisphereCup(
  rInner: number,
  rOuter: number,
  latSegs = 6,
  lonSegs = 12,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const stride = lonSegs + 1;
  const rows = latSegs + 1;

  for (let layer = 0; layer < 2; layer++) {
    const rad = layer === 0 ? rOuter : rInner;
    for (let il = 0; il <= latSegs; il++) {
      // phi = 0 at back pole (-Z), phi = PI/2 at open mouth rim (z = 0)
      const phi = (il / latSegs) * (Math.PI * 0.5);
      const sP = Math.sin(phi);
      const cP = Math.cos(phi);
      for (let io = 0; io <= lonSegs; io++) {
        const theta = (io / lonSegs) * TAU;
        pos.push(Math.cos(theta) * sP * rad, Math.sin(theta) * sP * rad, -cP * rad);
      }
    }
  }

  const inOff = rows * stride;
  for (let il = 0; il < latSegs; il++) {
    const rA = il * stride;
    const rB = (il + 1) * stride;
    for (let io = 0; io < lonSegs; io++) {
      idx.push(rA + io, rB + io, rA + io + 1);
      idx.push(rA + io + 1, rB + io, rB + io + 1);
      idx.push(inOff + rA + io, inOff + rA + io + 1, inOff + rB + io);
      idx.push(inOff + rA + io + 1, inOff + rB + io + 1, inOff + rB + io);
    }
  }

  const rimRow = latSegs * stride;
  for (let io = 0; io < lonSegs; io++) {
    idx.push(rimRow + io, inOff + rimRow + io, rimRow + io + 1);
    idx.push(rimRow + io + 1, inOff + rimRow + io, inOff + rimRow + io + 1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Faceted bipyramid crystal, focal prism, or finial shard.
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
 * UV-mapped open ellipsoidal shell (used for cryo-lens refraction & eclipse corona).
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvEllipsoidShell(
  rx: number,
  ry: number,
  rz: number,
  latSegs = 12,
  lonSegs = 18,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = lonSegs + 1;

  for (let iy = 0; iy <= latSegs; iy++) {
    const v = iy / latSegs;
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let ix = 0; ix <= lonSegs; ix++) {
      const u = ix / lonSegs;
      const theta = u * TAU;
      pos.push(Math.cos(theta) * sinP * rx, cosP * ry, Math.sin(theta) * sinP * rz);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < latSegs; iy++) {
    const rowA = iy * stride;
    const rowB = (iy + 1) * stride;
    for (let ix = 0; ix < lonSegs; ix++) {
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
 * UV-mapped open tapered beam frustum extending along +Z from `zStart` to `zEnd`.
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvBeamConeZ(
  zStart: number,
  zEnd: number,
  rStart: number,
  rEnd: number,
  radialSegs = 18,
  lengthSegs = 10,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = radialSegs + 1;

  for (let iz = 0; iz <= lengthSegs; iz++) {
    const v = iz / lengthSegs;
    const z = lerp(zStart, zEnd, v);
    const r = lerp(rStart, rEnd, v);
    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const a = u * TAU;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
      uvs.push(u, v);
    }
  }

  for (let iz = 0; iz < lengthSegs; iz++) {
    const rowA = iz * stride;
    const rowB = (iz + 1) * stride;
    for (let ir = 0; ir < radialSegs; ir++) {
      idx.push(rowA + ir, rowA + ir + 1, rowB + ir);
      idx.push(rowA + ir + 1, rowB + ir + 1, rowB + ir);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped helical ribbon strip curling around Y axis (used for tempest storm arc filaments).
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvHelicalRibbon(
  radiusBot: number,
  radiusTop: number,
  yStart: number,
  yEnd: number,
  angleStart: number,
  angleTurns: number,
  ribbonHalfHeight: number,
  segs = 36,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const a = angleStart + v * angleTurns * TAU;
    const rad = lerp(radiusBot, radiusTop, v) + Math.sin(v * Math.PI) * 0.05;
    const yC = lerp(yStart, yEnd, v);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const hh = ribbonHalfHeight * (0.55 + 0.45 * Math.sin(v * Math.PI));

    pos.push(ca * rad, yC - hh, sa * rad);
    uvs.push(0, v);
    pos.push(ca * rad, yC + hh, sa * rad);
    uvs.push(1, v);
  }

  for (let i = 0; i < segs; i++) {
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
 * Merges multiple UV-mapped effect geometries (`position + normal + uv`, no vertex color)
 * into one WebGL2-safe ShaderMaterial geometry.
 */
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
// 6. Custom WebGL2-Safe GLSL Shaders (NormalBlending, HDR strictly <= 1.80)
// ============================================================================

const ASTRAL_OBSERVATORY_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Solar Heliostat Dome: Sheer Feathery Warm-Amber Solar Projection Ray (`<= 1.76` HDR)
const SOLAR_RAY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uAlign;
uniform vec3 uCoreColor;
uniform vec3 uEdgeColor;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uAlign, 0.0, 1.0);
  if (k < 0.03) discard;

  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0); // 0 = lens aperture -> 1 = distant sky tip
  float t = uTime * 2.1 + uPhase;

  float ndv = clamp(abs(normalize(vViewNormal).z), 0.0, 1.0);
  float edgeFeather = pow(ndv, 1.55);
  float axialEnv = smoothstep(0.0, 0.14, v) * pow(1.0 - v, 1.35);
  float shimmer = 0.78 + 0.22 * sin(u * 18.8495 + v * 7.5 - t * 2.6) * cos(v * 5.0 - t * 1.4);

  float energy = edgeFeather * axialEnv * shimmer * k;
  if (energy < 0.02) discard;

  vec3 col = mix(uEdgeColor, uCoreColor, clamp(ndv * (1.0 - v * 0.45), 0.0, 1.0)) * (0.64 + 0.36 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.12 + 0.34 * k), 0.0, 0.46);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2. Glacial Star Sextant: Shimmering Sapphire Cryo-Lens Focal Refraction Sheen (`<= 1.76` HDR)
const CRYO_LENS_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uAlign;
uniform vec3 uSapphireCore;
uniform vec3 uCyanRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uAlign, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.4 + uPhase;

  float ndv = clamp(abs(normalize(vViewNormal).z), 0.0, 1.0);
  float rimSheen = pow(1.0 - ndv, 1.65) * 0.74 + pow(ndv, 2.2) * 0.26;
  float polarEnv = sin(v * 3.14159265);
  float caustic = 0.70 + 0.30 * sin(u * 12.5663 - t * 2.1 + sin(v * 6.283 + t) * 0.8);

  float energy = rimSheen * polarEnv * caustic * (0.34 + 0.66 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uSapphireCore, uCyanRim, clamp(rimSheen * 1.1, 0.0, 1.0)) * (0.62 + 0.38 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.24 + 0.30 * k), 0.0, 0.54);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Tempest Barometer Spire: Aerodynamic Cobalt-Gold Storm Arc Filaments (`<= 1.76` HDR)
const STORM_ARC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uAlign;
uniform vec3 uCobaltCore;
uniform vec3 uCyanGlow;
uniform vec3 uGoldThread;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uAlign, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0); // cross-ribbon width
  float v = clamp(vUv.y, 0.0, 1.0); // helical travel
  float t = uTime * 2.8 + uPhase;

  float endEnv = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.86, 1.0, v));
  float waveA = sin(v * 11.0 - t * 2.4) * 0.16;
  float waveB = cos(v * 7.0 + t * 1.7) * 0.08;
  float lane = abs((u - 0.5) * 2.0 + waveA + waveB);

  float coreBand = exp(-lane * lane * 7.5);
  float cyanRim = pow(clamp(1.0 - abs(lane - 0.42) * 3.2, 0.0, 1.0), 2.0);
  float goldHair = pow(clamp(1.0 - abs(lane - 0.16) * 6.0, 0.0, 1.0), 2.2);
  float surge = 0.60 + 0.40 * sin(v * 14.0 - t * 3.6);

  float crossMask = 1.0 - smoothstep(0.78, 1.0, abs(u - 0.5) * 2.0);
  float shape = clamp(coreBand * 0.72 + cyanRim * 0.88 + goldHair * 0.90, 0.0, 1.0);
  float energy = endEnv * crossMask * shape * surge * (0.28 + 0.72 * k);
  if (energy < 0.02) discard;

  vec3 col = uCobaltCore * coreBand + uCyanGlow * cyanRim * (0.64 + 0.36 * k)
    + uGoldThread * goldHair * (0.68 + 0.32 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.26 + 0.36 * k), 0.0, 0.60);
  gl_FragColor = vec4(col, alpha);
}
`;

// 4. Nightlord Eclipse Orrery: Domain-Warped Dark-Core + Violet-Gold Eclipse Corona (`<= 1.78` HDR)
const ECLIPSE_CORONA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uAlign;
uniform vec3 uDarkCore;
uniform vec3 uVioletCorona;
uniform vec3 uGoldRing;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uAlign, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 1.9 + uPhase;

  float ndv = clamp(abs(normalize(vViewNormal).z), 0.0, 1.0);
  float warp = sin(u * 12.5663 + sin(v * 6.283 - t * 1.3) * 1.25 - t * 1.4) * 0.5 + 0.5;
  float rim = pow(1.0 - ndv, 1.75);
  float goldHalo = exp(-pow((ndv - 0.34) * 5.8, 2.0));
  float polarEnv = sin(v * 3.14159265);
  float plume = 0.64 + 0.36 * warp;

  float energy = (rim * 0.82 + goldHalo * 0.95) * polarEnv * plume * (0.34 + 0.66 * k);
  if (energy < 0.025) discard;

  vec3 violetCol = mix(uDarkCore, uVioletCorona, clamp(rim * plume * 1.25, 0.0, 1.0));
  vec3 col = (violetCol + uGoldRing * goldHalo * (0.62 + 0.38 * k)) * (0.66 + 0.34 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.28 + 0.32 * k), 0.0, 0.58);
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, ASTRAL_OBSERVATORY_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Observatory 1: Solar Heliostat Dome (`solar_heliostat_dome`)
// ============================================================================

interface SolarHeliostatGeos {
  drumBase: THREE.BufferGeometry;
  clerestoryGlow: THREE.BufferGeometry;
  domeCupola: THREE.BufferGeometry;
  shutterL: THREE.BufferGeometry;
  shutterR: THREE.BufferGeometry;
  telescopeBody: THREE.BufferGeometry;
  telescopeExtend: THREE.BufferGeometry;
  solarLensGlow: THREE.BufferGeometry;
  solarRay: THREE.BufferGeometry;
}

interface SolarHeliostatRig {
  root: THREE.Group;
  domeAzimuthPivot: THREE.Group;
  shutterPivotL: THREE.Group;
  shutterPivotR: THREE.Group;
  telescopePitchPivot: THREE.Group;
  telescopeExtendPivot: THREE.Group;
  clerestoryMat: THREE.MeshBasicMaterial;
  solarLensMat: THREE.MeshBasicMaterial;
  solarRayMat: THREE.ShaderMaterial;
  solarRayMesh: THREE.Mesh;
}

function buildSolarHeliostatGeos(): SolarHeliostatGeos {
  const baseParts: THREE.BufferGeometry[] = [];
  const winGlowParts: THREE.BufferGeometry[] = [];

  // 1) Tiered Circular Limestone & Brushed-Gold Drum (`y = 0.00..2.14m`, flush `minY = 0.0000`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.64 },
        { y: 0.2, rx: 1.62 },
        { y: 0.25, rx: 1.54 },
        { y: 0.44, rx: 1.48 },
        { y: 0.5, rx: 1.4 },
      ],
      24,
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

  // Main cylindrical drum body with beveled limestone frieze & brushed-gold cornice rings
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.48, rx: 1.34 },
        { y: 0.62, rx: 1.3 },
        { y: 1.76, rx: 1.29 },
        { y: 1.88, rx: 1.36 },
        { y: 1.98, rx: 1.42 },
        { y: 2.04, rx: 1.38 },
      ],
      24,
    ),
    TONE.limestoneLight,
  );

  // Decorative brushed-gold drum belt courses
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.33, 0.036, 8, 28, 0.9),
    TONE.brushedGold,
    0,
    0.66,
    0,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.42, 0.044, 8, 28, 0.9),
    TONE.brushedGold,
    0,
    1.95,
    0,
  );

  // Crowned antique-bronze azimuth roller track (`y = 2.02..2.14m`) + 16 bronze bogie rollers
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 2.01, rx: 1.39 },
        { y: 2.06, rx: 1.41 },
        { y: 2.13, rx: 1.36 },
        { y: 2.15, rx: 1.24 },
      ],
      24,
    ),
    TONE.antiqueBronze,
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: -0.038, rx: 0.046 },
          { y: 0.038, rx: 0.046 },
        ],
        10,
      ),
      TONE.darkBronze,
      Math.sin(a) * 1.36,
      2.09,
      Math.cos(a) * 1.36,
      Math.PI * 0.5,
      a,
      0,
    );
  }

  // 8 Fluted Limestone Pilasters around drum (`+-22.5, +-67.5, +-112.5, +-157.5 deg`)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    const px = Math.sin(a) * 1.34;
    const pz = Math.cos(a) * 1.34;

    // Pilaster base block & capital
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.24, 0.2, 0.22, 0.03, { topTaperX: 0.9, topTaperZ: 0.9 }),
      TONE.limestoneShadow,
      px,
      0.44,
      pz,
      0,
      a,
      0,
    );
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.1, rz: 0.1, fluteAmp: 0.07 },
          { y: 0.62, rx: 0.095, rz: 0.095, fluteAmp: 0.07 },
          { y: 1.24, rx: 0.09, rz: 0.09, fluteAmp: 0.07 },
        ],
        12,
        { fluteLobes: 6 },
      ),
      TONE.limestoneLight,
      px,
      0.62,
      pz,
      0,
      a,
      0,
    );
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.24, 0.14, 0.22, 0.03, { bottomTaperX: 0.78, bottomTaperZ: 0.78 }),
      TONE.brushedGold,
      px,
      1.82,
      pz,
      0,
      a,
      0,
    );
  }

  // 7 Recessed Arched Clerestory Observation Windows (angles 45, 90, 135, 180, 225, 270, 315 deg)
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * TAU;
    const wx = Math.sin(a) * 1.295;
    const wz = Math.cos(a) * 1.295;

    // Sculpted stone archivolt sill + arched surround
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.42, 0.09, 0.14, 0.02),
      TONE.limestoneShadow,
      wx,
      0.92,
      wz,
      0,
      a,
      0,
    );
    const archPts: [number, number, number][] = [];
    for (let s = 0; s <= 8; s++) {
      const th = lerp(-Math.PI * 0.5, Math.PI * 0.5, s / 8);
      archPts.push([Math.sin(th) * 0.18, 1.46 + Math.cos(th) * 0.22, 0.03]);
    }
    placeTonePart(
      baseParts,
      buildRawSweptRib(archPts, [0.045], [0.045], { refAxis: [0, 0, 1] }),
      TONE.antiqueBronze,
      wx,
      0,
      wz,
      0,
      a,
      0,
    );

    // Side bronze jambs + central mullion cross
    for (let side = -1; side <= 1; side += 2) {
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(0.05, 0.5, 0.09, 0.012),
        TONE.antiqueBronze,
        wx + Math.cos(a) * side * 0.175,
        0.99,
        wz - Math.sin(a) * side * 0.175,
        0,
        a,
        0,
      );
    }
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.032, 0.64, 0.06, 0.008),
      TONE.brushedGold,
      wx + Math.sin(a) * 0.03,
      1.0,
      wz + Math.cos(a) * 0.03,
      0,
      a,
      0,
    );
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.32, 0.032, 0.06, 0.008),
      TONE.brushedGold,
      wx + Math.sin(a) * 0.03,
      1.36,
      wz + Math.cos(a) * 0.03,
      0,
      a,
      0,
    );

    // Recessed warm-amber glowing clerestory glass (`<= 1.72` HDR)
    placeLuminousPart(
      winGlowParts,
      buildRawChamferedBlock(0.31, 0.58, 0.045, 0.014, { topTaperX: 0.72 }),
      [0.9, 0.68, 0.28],
      [0.72, 0.4, 0.12],
      wx,
      1.02,
      wz,
      0,
      a,
      0,
    );
  }

  // Front Observatory Threshold Steps & Grand Brass-Framed Portal (`+Z`, flush `minY = 0.0000`)
  const stepSpecs = [
    { y: 0.0, h: 0.16, w: 1.06, z: 1.66, d: 0.34 },
    { y: 0.15, h: 0.16, w: 0.96, z: 1.54, d: 0.32 },
    { y: 0.3, h: 0.18, w: 0.86, z: 1.42, d: 0.3 },
  ];
  for (let i = 0; i < stepSpecs.length; i++) {
    const st = stepSpecs[i];
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(st.w, st.h, st.d, 0.025, { topTaperX: 0.96, topTaperZ: 0.94 }),
      i === 0 ? TONE.limestoneShadow : TONE.limestoneMid,
      0,
      st.y,
      st.z,
      0,
      0,
      0,
      1,
      1,
      1,
      i === 0,
    );
  }
  // Flanking threshold cheek-blocks with brass solar finial orbs
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.22, 0.56, 0.58, 0.03, { topTaperX: 0.88, topTaperZ: 0.9 }),
      TONE.limestoneMid,
      side * 0.58,
      0,
      1.54,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      baseParts,
      buildRawBipyramid(0.085, 0.085, 0.14, 0.08, 8),
      TONE.brushedGold,
      side * 0.58,
      0.64,
      1.66,
    );
  }
  // Portal bronze jambs, recessed door, and sunburst lintel arch
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.64, 1.18, 0.12, 0.02),
    TONE.darkBronze,
    0,
    0.46,
    1.32,
  );
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.11, 1.24, 0.18, 0.022),
      TONE.antiqueBronze,
      side * 0.34,
      0.46,
      1.35,
    );
  }
  const portalArchPts: [number, number, number][] = [];
  for (let s = 0; s <= 10; s++) {
    const th = lerp(-Math.PI * 0.5, Math.PI * 0.5, s / 10);
    portalArchPts.push([Math.sin(th) * 0.34, 1.56 + Math.cos(th) * 0.28, 1.38]);
  }
  placeTonePart(
    baseParts,
    buildRawSweptRib(portalArchPts, [0.068], [0.062], { refAxis: [0, 0, 1] }),
    TONE.brushedGold,
  );
  placeLuminousPart(
    winGlowParts,
    buildRawBipyramid(0.11, 0.04, 0.11, 0.11, 8),
    [0.9, 0.72, 0.3],
    [0.75, 0.44, 0.14],
    0,
    1.62,
    1.39,
  );

  // 2) Rotating Hemispherical Dome Assembly (`domeAzimuthPivot` local origin at world y = 2.12m)
  // Sphere center is at local (0, 0.22, 0); dome R_in = 1.18m, R_out = 1.29m.
  // Front-zenith observation slit spans theta in [-0.36, +0.36] around +Z!
  const domeParts: THREE.BufferGeometry[] = [];
  const domeCy = 0.22;
  const slitHalfTheta = 0.36;

  // Stepped golden rotating base skirt collar (`local y = 0.00..0.24m`)
  placeTonePart(
    domeParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.36 },
        { y: 0.08, rx: 1.37 },
        { y: 0.22, rx: 1.31 },
        { y: 0.24, rx: 1.26 },
      ],
      28,
    ),
    TONE.antiqueBronze,
  );

  // Main alabaster-limestone hemispherical cupola shell (spanning theta from +0.36 to TAU - 0.36)
  placeTonePart(
    domeParts,
    buildRawSphericalShellPatch(
      1.18,
      1.29,
      slitHalfTheta,
      TAU - slitHalfTheta,
      0.0,
      Math.PI * 0.47,
      24,
      12,
    ),
    TONE.alabasterDome,
    0,
    domeCy,
    0,
  );

  // Rear crown cap connecting above the zenith slit (`phi = 0.44*PI..0.5*PI`, rear half)
  placeTonePart(
    domeParts,
    buildRawSphericalShellPatch(
      1.18,
      1.3,
      Math.PI * 0.42,
      TAU - Math.PI * 0.42,
      Math.PI * 0.44,
      Math.PI * 0.495,
      12,
      4,
    ),
    TONE.brushedGold,
    0,
    domeCy,
    0,
  );

  // Twin curved brushed-gold aperture arch cheeks framing the open observation slit
  for (let side = -1; side <= 1; side += 2) {
    const th = side * slitHalfTheta;
    const cheekPts: [number, number, number][] = [];
    for (let s = 0; s <= 12; s++) {
      const phi = lerp(0.0, Math.PI * 0.47, s / 12);
      const r = 1.265;
      cheekPts.push([
        Math.sin(th) * Math.cos(phi) * r,
        domeCy + Math.sin(phi) * r,
        Math.cos(th) * Math.cos(phi) * r,
      ]);
    }
    placeTonePart(
      domeParts,
      buildRawSweptRib(cheekPts, [0.055], [0.048], { refAxis: [Math.cos(th), 0, -Math.sin(th)] }),
      TONE.brushedGold,
    );
  }

  // 9 radial brushed-gold exterior meridian ribs around the cupola (strictly outside slit, R <= 1.312m)
  for (let i = 0; i < 9; i++) {
    const th = lerp(slitHalfTheta + 0.28, TAU - slitHalfTheta - 0.28, i / 8);
    const ribPts: [number, number, number][] = [];
    for (let s = 0; s <= 10; s++) {
      const phi = lerp(0.02, Math.PI * 0.46, s / 10);
      const r = 1.292;
      ribPts.push([
        Math.sin(th) * Math.cos(phi) * r,
        domeCy + Math.sin(phi) * r,
        Math.cos(th) * Math.cos(phi) * r,
      ]);
    }
    placeTonePart(
      domeParts,
      buildRawSweptRib(ribPts, [0.028], [0.022], { refAxis: [Math.cos(th), 0, -Math.sin(th)] }),
      TONE.brushedGold,
    );
  }

  // Crowned zenith collar & finial spire on rear zenith of dome (`y = 2.12 + 1.50..1.72 = 3.84m`)
  placeTonePart(
    domeParts,
    buildRawTurnedLoft(
      [
        { y: 1.46, rx: 0.24 },
        { y: 1.54, rx: 0.18 },
        { y: 1.66, rx: 0.08 },
        { y: 1.78, rx: 0.015 },
      ],
      12,
    ),
    TONE.brushedGold,
    0,
    0,
    -0.28,
  );

  // Twin internal antique-bronze fork-mount trunnion pedestals inside dome supporting telescope
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      domeParts,
      buildRawChamferedBlock(0.12, 0.44, 0.28, 0.022, { topTaperZ: 0.72 }),
      TONE.darkBronze,
      side * 0.26,
      0.04,
      0,
    );
  }

  // 3) Split Louvered Brass Dome Shutters (`shutterPivotL`, `shutterPivotR` centered at (0, 0.22, 0)!)
  // Inner radius R = 1.38m -> >= 6.5cm radial clearance outside dome (max 1.314m)!
  // Left spans theta in [+0.022, +0.41], Right spans [-0.41, -0.022] -> >= 6.0cm gap at rotY = 0!
  function buildShutterHalf(side: 1 | -1): THREE.BufferGeometry {
    const sParts: THREE.BufferGeometry[] = [];
    const t0 = side > 0 ? 0.022 : -0.41;
    const t1 = side > 0 ? 0.41 : -0.022;

    // Curved shutter base plate (`R_in = 1.38m`, `R_out = 1.415m`)
    placeTonePart(
      sParts,
      buildRawSphericalShellPatch(1.38, 1.415, t0, t1, 0.01, Math.PI * 0.465, 6, 10),
      TONE.antiqueBronze,
    );

    // Sculpted louvered horizontal brass slats along the outer shutter face (`R = 1.415..1.445m`)
    for (let k = 0; k < 7; k++) {
      const phi = lerp(0.08, Math.PI * 0.42, k / 6);
      const slatPts: [number, number, number][] = [];
      for (let s = 0; s <= 6; s++) {
        const th = lerp(t0 + 0.015, t1 - 0.015, s / 6);
        const r = 1.425;
        slatPts.push([Math.sin(th) * Math.cos(phi) * r, Math.sin(phi) * r, Math.cos(th) * Math.cos(phi) * r]);
      }
      placeTonePart(
        sParts,
        buildRawSweptRib(slatPts, [0.026], [0.018], { refAxis: [0, 1, 0] }),
        TONE.brushedGold,
      );
    }

    // Beveled golden leading & trailing edge frame ribs
    for (const edgeTh of [t0, t1]) {
      const edgePts: [number, number, number][] = [];
      for (let s = 0; s <= 10; s++) {
        const phi = lerp(0.01, Math.PI * 0.465, s / 10);
        const r = 1.408;
        edgePts.push([
          Math.sin(edgeTh) * Math.cos(phi) * r,
          Math.sin(phi) * r,
          Math.cos(edgeTh) * Math.cos(phi) * r,
        ]);
      }
      placeTonePart(
        sParts,
        buildRawSweptRib(edgePts, [0.026], [0.03], { refAxis: [Math.cos(edgeTh), 0, -Math.sin(edgeTh)] }),
        TONE.heliostatBrass,
      );
    }

    return mergeSculptedGeos(sParts, true, false);
  }

  const shutterL = buildShutterHalf(1);
  const shutterR = buildShutterHalf(-1);

  // 4) Articulated Multi-Mirror Golden Heliostat Tracking Telescope
  // Centered on local (0, 0, 0) of `telescopePitchPivot` (world y = 2.48m), pointing along +Z!
  const teleBodyParts: THREE.BufferGeometry[] = [];
  // Main fluted brass optical tube (`z = -0.56..+0.96m`)
  placeTonePart(
    teleBodyParts,
    buildRawTurnedLoft(
      [
        { y: -0.56, rx: 0.12 },
        { y: -0.44, rx: 0.165 },
        { y: -0.34, rx: 0.21 }, // stepped counterweight ring
        { y: -0.22, rx: 0.165 },
        { y: 0.0, rx: 0.175, fluteAmp: 0.05 },
        { y: 0.48, rx: 0.17, fluteAmp: 0.05 },
        { y: 0.88, rx: 0.162, fluteAmp: 0.05 },
        { y: 0.96, rx: 0.185 }, // main brass focus collar
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.heliostatBrass,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Dark bronze trunnion pivot axles connecting to fork pedestals
  placeTonePart(
    teleBodyParts,
    buildRawTurnedLoft(
      [
        { y: -0.24, rx: 0.052 },
        { y: 0.24, rx: 0.052 },
      ],
      10,
    ),
    TONE.darkBronze,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
  );
  // Secondary optical finder tube mounted cleanly atop main barrel
  placeTonePart(
    teleBodyParts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.044 },
        { y: 0.56, rx: 0.048 },
        { y: 0.62, rx: 0.056 },
      ],
      10,
    ),
    TONE.antiqueBronze,
    0,
    0.22,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // Telescoping objective drawtube & secondary mirror spider vanes (`telescopeExtendPivot`)
  const teleExtParts: THREE.BufferGeometry[] = [];
  const lensGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    teleExtParts,
    buildRawTurnedLoft(
      [
        { y: 0.42, rx: 0.145 },
        { y: 0.96, rx: 0.152 },
        { y: 1.04, rx: 0.185 }, // flared golden objective bell
        { y: 1.12, rx: 0.178 },
      ],
      16,
    ),
    TONE.brushedGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 4 angled golden secondary-mirror spider vanes framing the objective mouth
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const vanePts: [number, number, number][] = [
      [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 1.06],
      [Math.cos(a) * 0.11, Math.sin(a) * 0.11, 1.24],
      [Math.cos(a) * 0.045, Math.sin(a) * 0.045, 1.32],
    ];
    placeTonePart(
      teleExtParts,
      buildRawSweptRib(vanePts, [0.014], [0.012], { refAxis: [-Math.sin(a), Math.cos(a), 0] }),
      TONE.brushedGold,
    );
  }
  // Angled golden secondary heliostat mirror housing at tip (`z = 1.32m`)
  placeTonePart(
    teleExtParts,
    buildRawTurnedLoft(
      [
        { y: -0.05, rx: 0.062 },
        { y: 0.05, rx: 0.052 },
      ],
      12,
    ),
    TONE.antiqueBronze,
    0,
    0,
    1.32,
    Math.PI * 0.5,
    0,
    0,
  );

  // Recessed glowing amber solar objective lens (`<= 1.76` HDR)
  placeLuminousPart(
    lensGlowParts,
    buildRawTurnedLoft(
      [
        { y: 1.03, rx: 0.132 },
        { y: 1.09, rx: 0.118 },
        { y: 1.11, rx: 0.02 },
      ],
      16,
    ),
    [0.9, 0.74, 0.3],
    [0.76, 0.42, 0.12],
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // 5) Sheer Feathery Warm-Amber Solar Projection Ray (`SOLAR_RAY_FRAG`, NormalBlending, <= 1.76 HDR)
  const solarRay = buildUvBeamConeZ(1.08, 2.18, 0.12, 0.27, 18, 10);

  return {
    drumBase: mergeSculptedGeos(baseParts, true, true),
    clerestoryGlow: mergeSculptedGeos(winGlowParts, true, false),
    domeCupola: mergeSculptedGeos(domeParts, true, false),
    shutterL,
    shutterR,
    telescopeBody: mergeSculptedGeos(teleBodyParts, true, false),
    telescopeExtend: mergeSculptedGeos(teleExtParts, true, false),
    solarLensGlow: mergeSculptedGeos(lensGlowParts, true, false),
    solarRay,
  };
}

function instantiateSolarHeliostatRig(
  geos: SolarHeliostatGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): SolarHeliostatRig {
  const root = new THREE.Group();
  root.name = `${prefix}_solar_heliostat_dome_root`;

  const drumMesh = new THREE.Mesh(geos.drumBase, solidMat);
  drumMesh.name = `${prefix}_solar_drum_base`;
  root.add(drumMesh);

  const clerestoryMat = createLuminousMat(
    `${prefix}_solar_clerestory_mat`,
    1.58,
    1.12,
    0.42,
    SOLAR_WINDOW_MAX_HDR,
    matsOut,
  );
  const clerestoryMesh = new THREE.Mesh(geos.clerestoryGlow, clerestoryMat);
  clerestoryMesh.name = `${prefix}_solar_clerestory_glow`;
  root.add(clerestoryMesh);

  const domeAzimuthPivot = new THREE.Group();
  domeAzimuthPivot.name = `${prefix}_solar_dome_azimuth_pivot`;
  domeAzimuthPivot.position.set(0, 2.12, 0);
  root.add(domeAzimuthPivot);

  const cupolaMesh = new THREE.Mesh(geos.domeCupola, solidMat);
  cupolaMesh.name = `${prefix}_solar_dome_cupola`;
  domeAzimuthPivot.add(cupolaMesh);

  // Split louvered shutters centered at dome sphere center (0, 0.22, 0)
  const shutterPivotL = new THREE.Group();
  shutterPivotL.name = `${prefix}_solar_shutter_pivot_L`;
  shutterPivotL.position.set(0, 0.22, 0);
  const shutterLMesh = new THREE.Mesh(geos.shutterL, solidMat);
  shutterLMesh.name = `${prefix}_solar_shutter_L`;
  shutterPivotL.add(shutterLMesh);
  domeAzimuthPivot.add(shutterPivotL);

  const shutterPivotR = new THREE.Group();
  shutterPivotR.name = `${prefix}_solar_shutter_pivot_R`;
  shutterPivotR.position.set(0, 0.22, 0);
  const shutterRMesh = new THREE.Mesh(geos.shutterR, solidMat);
  shutterRMesh.name = `${prefix}_solar_shutter_R`;
  shutterPivotR.add(shutterRMesh);
  domeAzimuthPivot.add(shutterPivotR);

  // Articulated tracking telescope nested inside dome (`world y = 2.12 + 0.36 = 2.48m`)
  const telescopePitchPivot = new THREE.Group();
  telescopePitchPivot.name = `${prefix}_solar_telescope_pitch_pivot`;
  telescopePitchPivot.position.set(0, 0.36, 0);
  const teleBodyMesh = new THREE.Mesh(geos.telescopeBody, solidMat);
  teleBodyMesh.name = `${prefix}_solar_telescope_body`;
  telescopePitchPivot.add(teleBodyMesh);
  domeAzimuthPivot.add(telescopePitchPivot);

  const telescopeExtendPivot = new THREE.Group();
  telescopeExtendPivot.name = `${prefix}_solar_telescope_extend_pivot`;
  const teleExtMesh = new THREE.Mesh(geos.telescopeExtend, solidMat);
  teleExtMesh.name = `${prefix}_solar_telescope_extend`;
  telescopeExtendPivot.add(teleExtMesh);

  const solarLensMat = createLuminousMat(
    `${prefix}_solar_lens_mat`,
    1.72,
    1.28,
    0.46,
    SOLAR_LENS_MAX_HDR,
    matsOut,
  );
  const solarLensMesh = new THREE.Mesh(geos.solarLensGlow, solarLensMat);
  solarLensMesh.name = `${prefix}_solar_lens_glow`;
  telescopeExtendPivot.add(solarLensMesh);

  const solarRayMat = new THREE.ShaderMaterial({
    vertexShader: ASTRAL_OBSERVATORY_UV_NORMAL_VERT,
    fragmentShader: SOLAR_RAY_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uAlign: { value: 0 },
      uCoreColor: { value: makeClampedColor(1.74, 1.38, 0.62, SOLAR_RAY_MAX_HDR) },
      uEdgeColor: { value: makeClampedColor(1.42, 0.88, 0.26, SOLAR_RAY_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  solarRayMat.name = `${prefix}_solar_ray_mat`;
  matsOut.push(solarRayMat);

  const solarRayMesh = new THREE.Mesh(geos.solarRay, solarRayMat);
  solarRayMesh.name = `${prefix}_solar_ray_mesh`;
  telescopeExtendPivot.add(solarRayMesh);
  telescopePitchPivot.add(telescopeExtendPivot);

  return {
    root,
    domeAzimuthPivot,
    shutterPivotL,
    shutterPivotR,
    telescopePitchPivot,
    telescopeExtendPivot,
    clerestoryMat,
    solarLensMat,
    solarRayMat,
    solarRayMesh,
  };
}

function animateSolarHeliostatRig(
  rig: SolarHeliostatRig,
  time: number,
  alignFactor: number,
  phase: number,
): void {
  const k = clamp(alignFactor, 0, 1);
  const eased = smoothstep(0, 1, k);

  // Smooth dome azimuth tracking around +Z
  rig.domeAzimuthPivot.rotation.y =
    Math.sin(time * 0.26 + phase) * (0.05 + 0.3 * eased) + 0.08 * eased;

  // Split louvered brass dome shutters part cleanly from 0 to +-0.58 rad
  const shutterOpen = lerp(0.0, 0.58, eased);
  rig.shutterPivotL.rotation.y = shutterOpen;
  rig.shutterPivotR.rotation.y = -shutterOpen;

  // Telescope elevates & drawtube emerges smoothly once shutters begin parting
  const emerge = smoothstep(0.18, 0.96, k);
  const elev = lerp(-0.34, -0.76, eased) + Math.sin(time * 0.52 + phase) * 0.05 * eased;
  rig.telescopePitchPivot.rotation.x = elev;
  rig.telescopeExtendPivot.position.set(0, 0, lerp(-0.18, 0.42, emerge));

  // Clamped HDR luminous accents (`<= 1.76` HDR)
  const pulse = 0.9 + 0.1 * Math.sin(time * 2.4 + phase);
  const winScale = lerp(0.62, 1.0, k) * pulse;
  setClampedRGB(
    rig.clerestoryMat.color,
    1.62 * winScale,
    1.12 * winScale,
    0.42 * winScale,
    SOLAR_WINDOW_MAX_HDR,
  );
  const lensScale = lerp(0.54, 1.0, k) * pulse;
  setClampedRGB(
    rig.solarLensMat.color,
    1.74 * lensScale,
    1.28 * lensScale,
    0.46 * lensScale,
    SOLAR_LENS_MAX_HDR,
  );

  rig.solarRayMat.uniforms.uTime.value = time;
  rig.solarRayMat.uniforms.uAlign.value = emerge;
  rig.solarRayMesh.visible = emerge > 0.03;
}

// ============================================================================
// 9. Observatory 2: Glacial Star Sextant (`glacial_star_sextant`)
// ============================================================================

interface GlacialSextantGeos {
  deckAndArcs: THREE.BufferGeometry;
  sapphirePinsGlow: THREE.BufferGeometry;
  sextantArm: THREE.BufferGeometry;
  cryoPrismSolid: THREE.BufferGeometry;
  cryoPrismAura: THREE.BufferGeometry;
}

interface GlacialSextantRig {
  root: THREE.Group;
  sextantArmPivot: THREE.Group;
  cryoLensPivot: THREE.Group;
  sapphirePinsMat: THREE.MeshBasicMaterial;
  cryoPrismMat: THREE.MeshBasicMaterial;
  cryoAuraMat: THREE.ShaderMaterial;
}

function buildGlacialSextantGeos(): GlacialSextantGeos {
  const baseParts: THREE.BufferGeometry[] = [];
  const pinGlowParts: THREE.BufferGeometry[] = [];

  // 1) Terraced Hexagonal Granite & Ice-Buttressed Deck (`y = 0.00..1.18m`, flush `minY = 0.0000`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.54 },
        { y: 0.28, rx: 1.5 },
        { y: 0.35, rx: 1.42 },
        { y: 0.66, rx: 1.38 },
        { y: 0.72, rx: 1.32 },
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

  // Upper beveled froststone observation deck slab (`y = 0.68..0.74m`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.68, rx: 1.34 },
        { y: 0.74, rx: 1.28 },
      ],
      6,
      { angleOffset: Math.PI / 6 },
    ),
    TONE.froststone,
  );

  // Hammered-silver compass rose deck inlay (`y = 0.74..0.77m`)
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.88, 0.024, 6, 24, 0.5),
    TONE.hammeredSilver,
    0,
    0.75,
    0,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isCard = i % 2 === 0;
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(isCard ? 0.06 : 0.036, 0.026, isCard ? 1.06 : 0.72, 0.008),
      isCard ? TONE.hammeredSilver : TONE.frostBrass,
      Math.sin(a) * (isCard ? 0.56 : 0.42),
      0.735,
      Math.cos(a) * (isCard ? 0.56 : 0.42),
      0,
      a,
      0,
    );
  }

  // Front +Z terraced granite steps ascending to the deck (`minY = 0.0000`)
  const hexSteps = [
    { y: 0.0, h: 0.24, w: 0.94, z: 1.48, d: 0.3 },
    { y: 0.22, h: 0.25, w: 0.84, z: 1.34, d: 0.28 },
    { y: 0.45, h: 0.27, w: 0.74, z: 1.2, d: 0.26 },
  ];
  for (let i = 0; i < hexSteps.length; i++) {
    const st = hexSteps[i];
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(st.w, st.h, st.d, 0.025, { topTaperX: 0.95 }),
      i === 0 ? TONE.darkGranite : TONE.graniteMid,
      0,
      st.y,
      st.z,
      0,
      0,
      0,
      1,
      1,
      1,
      i === 0,
    );
  }

  // 6 Angled Deep-Sapphire Glacial Ice-Buttress Fins + Silver Balustrade Stanchions
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const bx = Math.sin(a) * 1.38;
    const bz = Math.cos(a) * 1.38;

    // Angled faceted glacial ice-buttress crystal fin grounded flush at y = 0.0000
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.24, rz: 0.16, zOff: 0.12 },
          { y: 0.42, rx: 0.21, rz: 0.14, zOff: 0.04 },
          { y: 0.96, rx: 0.15, rz: 0.11, zOff: -0.08 },
          { y: 1.36, rx: 0.02, rz: 0.02, zOff: -0.14 },
        ],
        6,
      ),
      TONE.sapphireIce,
      bx,
      0,
      bz,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );

    // Hammered-silver collar clamp & stanchion post (`y = 0.72..1.18m`)
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.14, 0.46, 0.14, 0.022, { topTaperX: 0.78, topTaperZ: 0.78 }),
      TONE.hammeredSilver,
      Math.sin(a) * 1.18,
      0.72,
      Math.cos(a) * 1.18,
      0,
      a,
      0,
    );

    // Connect balustrade handrails along the 5 non-front hex edges
    const aNext = ((i + 1) / 6) * TAU + Math.PI / 6;
    const midA = (a + aNext) * 0.5;
    // Skip front +Z edge (`cos(midA) > 0.75`) so entrance steps remain open
    if (Math.cos(midA) < 0.75) {
      const p0: [number, number, number] = [Math.sin(a) * 1.16, 1.12, Math.cos(a) * 1.16];
      const p1: [number, number, number] = [Math.sin(aNext) * 1.16, 1.12, Math.cos(aNext) * 1.16];
      placeTonePart(
        baseParts,
        buildRawSweptRib([p0, p1], [0.032], [0.026], { refAxis: [0, 1, 0] }),
        TONE.darkSilver,
      );
    }
  }

  // Twin Heavy Hammered-Silver & Granite Trunnion Pedestals (`x = +-0.32m`, `y = 0.72..1.74m`)
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.16, 0.96, 0.42, 0.026, { topTaperZ: 0.62 }),
      TONE.graniteMid,
      side * 0.34,
      0.72,
      0,
    );
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: -0.08, rx: 0.14 },
          { y: 0.08, rx: 0.14 },
        ],
        12,
      ),
      TONE.hammeredSilver,
      side * 0.32,
      1.62,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
  }

  // 2) Twin Curved Graduated Hammered-Silver Meridian Arcs (`y = 0.76..3.95m`)
  // Centered on pivot (0, 1.62, 0), R_inner = 1.24m, R_outer = 1.44m (mid = 1.34m, half-rad = 0.10m).
  // Arc centerlines at x = +-0.30m, half-width = 0.04m -> inner faces at x = +-0.26m (0.52m clear central track!).
  const pivotY = 1.62;
  const arcElevStart = -0.32;
  const arcElevEnd = Math.PI * 0.58; // sweeps over zenith slightly toward rear (-Z)
  for (let side = -1; side <= 1; side += 2) {
    const ax = side * 0.3;
    const arcPts: [number, number, number][] = [];
    const arcSegs = 22;
    for (let s = 0; s <= arcSegs; s++) {
      const el = lerp(arcElevStart, arcElevEnd, s / arcSegs);
      arcPts.push([ax, pivotY + Math.sin(el) * 1.34, Math.cos(el) * 1.34]);
    }
    // Main graduated meridian quadrant beam (refAxis [1,0,0] -> n is radial in YZ, b is X width!)
    placeTonePart(
      baseParts,
      buildRawSweptRib(arcPts, [0.1], [0.038], { refAxis: [1, 0, 0], bevelRatio: 0.28 }),
      TONE.hammeredSilver,
    );

    // Outer engraved frost-brass Vernier rim along the meridian quadrant
    const rimPts: [number, number, number][] = [];
    for (let s = 0; s <= arcSegs; s++) {
      const el = lerp(arcElevStart, arcElevEnd, s / arcSegs);
      rimPts.push([ax, pivotY + Math.sin(el) * 1.44, Math.cos(el) * 1.44]);
    }
    placeTonePart(
      baseParts,
      buildRawSweptRib(rimPts, [0.022], [0.022], { refAxis: [1, 0, 0] }),
      TONE.frostBrass,
    );

    // 13 engraved silver degree tick bars & 7 glowing sapphire alignment pins along each arc
    for (let t = 0; t <= 12; t++) {
      const el = lerp(arcElevStart + 0.08, arcElevEnd - 0.1, t / 12);
      const isMajor = t % 2 === 0;
      const rTick = 1.29;
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(0.095, isMajor ? 0.026 : 0.016, isMajor ? 0.11 : 0.07, 0.005),
        isMajor ? TONE.frostBrass : TONE.darkSilver,
        ax,
        pivotY + Math.sin(el) * rTick,
        Math.cos(el) * rTick,
        -el,
        0,
        0,
      );
      if (isMajor) {
        placeLuminousPart(
          pinGlowParts,
          buildRawBipyramid(0.028, 0.028, 0.044, 0.044, 6),
          [0.46, 0.88, 0.9],
          [0.14, 0.44, 0.84],
          ax + side * 0.042,
          pivotY + Math.sin(el) * 1.38,
          Math.cos(el) * 1.38,
          0,
          0,
          side * Math.PI * 0.5,
        );
      }
    }

    // Grounded curved structural support legs anchoring both meridian arc ends to the deck
    const frontLegPts: [number, number, number][] = [
      [ax, 0.72, 1.06],
      [ax, 0.96, 1.2],
      [ax, pivotY + Math.sin(arcElevStart) * 1.34, Math.cos(arcElevStart) * 1.34],
    ];
    placeTonePart(
      baseParts,
      buildRawSweptRib(frontLegPts, [0.06], [0.042], { refAxis: [1, 0, 0] }),
      TONE.darkSilver,
    );

    const rearStrutPts: [number, number, number][] = [
      [ax, 0.72, -1.04],
      [ax, 1.84, -0.96],
      [ax, pivotY + Math.sin(arcElevEnd) * 1.34, Math.cos(arcElevEnd) * 1.34],
    ];
    placeTonePart(
      baseParts,
      buildRawSweptRib(rearStrutPts, [0.062], [0.042], { refAxis: [1, 0, 0] }),
      TONE.darkSilver,
    );
  }

  // Sculpted Zenith Polar Crown Crest joining the twin arcs high overhead (`y = 3.02..3.95m`, well behind sightline)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.72, 0.12, 0.24, 0.024),
    TONE.hammeredSilver,
    0,
    2.96,
    -0.22,
  );
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 3.04, rx: 0.16 },
        { y: 3.36, rx: 0.11 },
        { y: 3.68, rx: 0.055 },
        { y: 3.95, rx: 0.014 },
      ],
      8,
    ),
    TONE.hammeredSilver,
    0,
    0,
    -0.22,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.24, 0.026, 6, 18, 1.0),
    TONE.frostBrass,
    0,
    3.44,
    -0.22,
    Math.PI * 0.5,
    0,
    0,
  );
  placeLuminousPart(
    pinGlowParts,
    buildRawBipyramid(0.085, 0.085, 0.16, 0.14, 6),
    [0.52, 0.9, 0.9],
    [0.16, 0.48, 0.86],
    0,
    3.44,
    -0.22,
  );

  // Rear structural tie-bar between rear legs (`z = -1.02m`, completely clear of telescope sweep)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.66, 0.1, 0.12, 0.02),
    TONE.darkSilver,
    0,
    1.78,
    -0.98,
  );

  // 3) Articulated Brass-and-Sapphire Star-Sighting Telescope Arm (`sextantArmPivot` at (0, 1.62, 0))
  // Centered around local (0, 0, 0); max |x| <= 0.14m (>= 12cm lateral clearance from +-0.26m arcs!),
  // max +Z reach <= 1.15m (>= 9cm radial clearance inside R_inner = 1.24m!).
  const armParts: THREE.BufferGeometry[] = [];

  // Central bronze-and-silver trunnion hub & axle yoke
  placeTonePart(
    armParts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.072 },
        { y: 0.22, rx: 0.072 },
      ],
      12,
    ),
    TONE.frostBrass,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
  );
  placeTonePart(
    armParts,
    buildRawChamferedBlock(0.26, 0.16, 0.24, 0.024),
    TONE.darkSilver,
    0,
    -0.08,
    0,
  );

  // Twin parallel frost-etched celestial sighting telescope barrels (`x = +-0.085m`, R = 0.048m -> |x| <= 0.133m!)
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      armParts,
      buildRawTurnedLoft(
        [
          { y: -0.64, rx: 0.036 }, // frosted eyepiece
          { y: -0.48, rx: 0.052 },
          { y: -0.26, rx: 0.056 },
          { y: 0.42, rx: 0.048 },
          { y: 0.94, rx: 0.054 },
          { y: 1.02, rx: 0.062 }, // flared objective ring
        ],
        12,
      ),
      TONE.frostBrass,
      side * 0.082,
      0.04,
      0,
      Math.PI * 0.5,
      0,
      0,
    );
  }

  // Sculpted hammered-silver yoke clamps & tapered alidade vernier index arm (`z = -0.66..+1.14m`)
  for (const cz of [-0.36, 0.36, 0.88]) {
    placeTonePart(
      armParts,
      buildRawChamferedBlock(0.26, 0.09, 0.07, 0.014),
      TONE.hammeredSilver,
      0,
      0.0,
      cz,
    );
  }
  placeTonePart(
    armParts,
    buildRawChamferedBlock(0.085, 0.065, 1.76, 0.015),
    TONE.hammeredSilver,
    0,
    -0.11,
    0.24,
  );
  // Rear frosted-brass counterweight sphere & delicate front silver prism prongs
  placeTonePart(
    armParts,
    buildRawBipyramid(0.095, 0.095, 0.11, 0.11, 10),
    TONE.darkSilver,
    0,
    -0.06,
    -0.62,
  );
  for (let side = -1; side <= 1; side += 2) {
    const prongPts: [number, number, number][] = [
      [side * 0.082, 0.04, 0.98],
      [side * 0.065, 0.04, 1.08],
      [side * 0.022, 0.04, 1.13],
    ];
    placeTonePart(
      armParts,
      buildRawSweptRib(prongPts, [0.012], [0.01], { refAxis: [0, 1, 0] }),
      TONE.hammeredSilver,
    );
  }

  // 4) Shimmering Sapphire Cryo-Lens Focal Prism (`cryoLensPivot` at (0, 0.04, 1.08))
  const cryoPrismParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    cryoPrismParts,
    buildRawBipyramid(0.072, 0.072, 0.095, 0.095, 8),
    [0.54, 0.9, 0.9],
    [0.18, 0.52, 0.88],
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // Subtle cool cyan-sapphire focal refraction aura + slender sight-sheen (`CRYO_LENS_FRAG`, <= 1.76 HDR)
  const cryoAuraParts: THREE.BufferGeometry[] = [
    buildUvEllipsoidShell(0.14, 0.14, 0.16, 10, 14),
    buildUvBeamConeZ(0.06, 0.72, 0.055, 0.15, 14, 8),
  ];

  return {
    deckAndArcs: mergeSculptedGeos(baseParts, true, true),
    sapphirePinsGlow: mergeSculptedGeos(pinGlowParts, true, false),
    sextantArm: mergeSculptedGeos(armParts, true, false),
    cryoPrismSolid: mergeSculptedGeos(cryoPrismParts, true, false),
    cryoPrismAura: mergeUvEffectGeos(cryoAuraParts),
  };
}

function instantiateGlacialSextantRig(
  geos: GlacialSextantGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): GlacialSextantRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_star_sextant_root`;

  const deckMesh = new THREE.Mesh(geos.deckAndArcs, solidMat);
  deckMesh.name = `${prefix}_sextant_deck_and_arcs`;
  root.add(deckMesh);

  const sapphirePinsMat = createLuminousMat(
    `${prefix}_sextant_pins_mat`,
    0.58,
    1.36,
    1.72,
    CRYO_LENS_MAX_HDR,
    matsOut,
  );
  const pinsMesh = new THREE.Mesh(geos.sapphirePinsGlow, sapphirePinsMat);
  pinsMesh.name = `${prefix}_sextant_sapphire_pins`;
  root.add(pinsMesh);

  const sextantArmPivot = new THREE.Group();
  sextantArmPivot.name = `${prefix}_sextant_arm_pivot`;
  sextantArmPivot.position.set(0, 1.62, 0);
  const armMesh = new THREE.Mesh(geos.sextantArm, solidMat);
  armMesh.name = `${prefix}_sextant_telescope_arm`;
  sextantArmPivot.add(armMesh);

  const cryoLensPivot = new THREE.Group();
  cryoLensPivot.name = `${prefix}_sextant_cryo_lens_pivot`;
  cryoLensPivot.position.set(0, 0.04, 1.08);

  const cryoPrismMat = createLuminousMat(
    `${prefix}_sextant_cryo_prism_mat`,
    0.66,
    1.48,
    1.75,
    CRYO_LENS_MAX_HDR,
    matsOut,
  );
  const prismMesh = new THREE.Mesh(geos.cryoPrismSolid, cryoPrismMat);
  prismMesh.name = `${prefix}_sextant_cryo_prism_core`;
  cryoLensPivot.add(prismMesh);

  const cryoAuraMat = new THREE.ShaderMaterial({
    vertexShader: ASTRAL_OBSERVATORY_UV_NORMAL_VERT,
    fragmentShader: CRYO_LENS_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uAlign: { value: 0 },
      uSapphireCore: { value: makeClampedColor(0.32, 0.88, 1.64, CRYO_LENS_MAX_HDR) },
      uCyanRim: { value: makeClampedColor(0.76, 1.54, 1.75, CRYO_LENS_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  cryoAuraMat.name = `${prefix}_sextant_cryo_aura_mat`;
  matsOut.push(cryoAuraMat);

  const auraMesh = new THREE.Mesh(geos.cryoPrismAura, cryoAuraMat);
  auraMesh.name = `${prefix}_sextant_cryo_aura_mesh`;
  cryoLensPivot.add(auraMesh);

  sextantArmPivot.add(cryoLensPivot);
  root.add(sextantArmPivot);

  return {
    root,
    sextantArmPivot,
    cryoLensPivot,
    sapphirePinsMat,
    cryoPrismMat,
    cryoAuraMat,
  };
}

function animateGlacialSextantRig(
  rig: GlacialSextantRig,
  time: number,
  alignFactor: number,
  phase: number,
): void {
  const k = clamp(alignFactor, 0, 1);
  const eased = smoothstep(0, 1, k);

  // Pivots cleanly along meridian scale from +0.25 rad (resting) to -0.72 rad (star-sighting)
  const scan = Math.sin(time * 0.42 + phase) * (0.04 + 0.14 * eased);
  rig.sextantArmPivot.rotation.x = clamp(lerp(0.25, -0.72, eased) + scan, -0.84, 0.3);

  // Focal sapphire cryo-prism spins gently around its optical Z-axis
  rig.cryoLensPivot.rotation.z = phase + time * (0.55 + 1.45 * eased);

  // Clamped HDR sapphire accents (`<= 1.76` HDR)
  const pulse = 0.88 + 0.12 * Math.sin(time * 2.6 + phase);
  const pScale = lerp(0.58, 1.0, k) * pulse;
  setClampedRGB(
    rig.sapphirePinsMat.color,
    0.58 * pScale,
    1.36 * pScale,
    1.72 * pScale,
    CRYO_LENS_MAX_HDR,
  );
  setClampedRGB(
    rig.cryoPrismMat.color,
    0.66 * pScale,
    1.48 * pScale,
    1.75 * pScale,
    CRYO_LENS_MAX_HDR,
  );

  rig.cryoAuraMat.uniforms.uTime.value = time;
  rig.cryoAuraMat.uniforms.uAlign.value = k;
}

// ============================================================================
// 10. Observatory 3: Tempest Barometer Spire (`tempest_barometer_spire`)
// ============================================================================

interface TempestBarometerGeos {
  spireBaseAndHelix: THREE.BufferGeometry;
  mercuryTubesGlow: THREE.BufferGeometry;
  anemometerRotor: THREE.BufferGeometry;
  dragonWeathervane: THREE.BufferGeometry;
  stormArcFilaments: THREE.BufferGeometry;
}

interface TempestBarometerRig {
  root: THREE.Group;
  anemometerPivot: THREE.Group;
  weathervanePivot: THREE.Group;
  mercuryMat: THREE.MeshBasicMaterial;
  stormArcMat: THREE.ShaderMaterial;
}

function buildTempestBarometerGeos(): TempestBarometerGeos {
  const baseParts: THREE.BufferGeometry[] = [];
  const mercuryParts: THREE.BufferGeometry[] = [];

  // 1) Stepped Octagonal Blue-Slate & Granite Observatory Plinth (`y = 0.00..0.64m`, flush `minY = 0`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.44 },
        { y: 0.28, rx: 1.38 },
        { y: 0.34, rx: 1.24 },
        { y: 0.6, rx: 1.16 },
        { y: 0.65, rx: 1.04 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.blueSlateDark,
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

  // 8 Grounded Octagonal Slate Buttress Knees (`minY = 0.0000`, total width ~2.90m)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.24, 1.18, 0.44, 0.03, { topTaperX: 0.72, topTaperZ: 0.42, topOffsetZ: -0.14 }),
      TONE.blueSlateMid,
      Math.sin(a) * 1.18,
      0,
      Math.cos(a) * 1.18,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // Tapered Octagonal Ribbed Blue-Slate Spire Tower (`y = 0.62..2.88m`)
  // Waist tapers cleanly from R = 0.56m at y = 1.05m to R = 0.46m at y = 2.30m (>= 12cm inside helix!)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.62, rx: 0.94, fluteAmp: 0.04 },
        { y: 1.02, rx: 0.86, fluteAmp: 0.04 },
        { y: 1.12, rx: 0.56, fluteAmp: 0.04 },
        { y: 2.28, rx: 0.46, fluteAmp: 0.04 },
        { y: 2.38, rx: 0.52 },
        { y: 2.86, rx: 0.28 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.blueSlateMid,
  );

  // 3 Riveted Verdigris-Copper & Burnished-Bronze Structural Collars (`y = 0.68, 1.48, 2.26m`)
  const collarSpecs = [
    { y: 0.68, r: 0.94, m: 0.052, tone: TONE.verdigrisCopper },
    { y: 1.48, r: 0.55, m: 0.042, tone: TONE.burnishedCopper },
    { y: 2.26, r: 0.49, m: 0.044, tone: TONE.verdigrisCopper },
  ];
  for (let c = 0; c < collarSpecs.length; c++) {
    const cs = collarSpecs[c];
    placeTonePart(
      baseParts,
      buildRawFacetedRing(cs.r, cs.m, 8, 20, 1.2),
      cs.tone,
      0,
      cs.y,
      0,
    );
    for (let r = 0; r < 8; r++) {
      const a = (r / 8) * TAU;
      placeTonePart(
        baseParts,
        buildRawBipyramid(0.024, 0.024, 0.026, 0.026, 6),
        TONE.gildedVane,
        Math.sin(a) * (cs.r + cs.m * 0.9),
        cs.y,
        Math.cos(a) * (cs.r + cs.m * 0.9),
      );
    }
  }

  // 4 Proud Round Riveted Bronze Barometric Pressure Gauges around lower drum (`+Z, -Z, +X, -X`)
  for (let g = 0; g < 4; g++) {
    const a = (g / 4) * TAU;
    const gx = Math.sin(a) * 0.91;
    const gz = Math.cos(a) * 0.91;
    const gy = 0.92;

    // Heavy riveted antique-bronze bezel casing
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: -0.07, rx: 0.25 },
          { y: 0.06, rx: 0.24 },
          { y: 0.09, rx: 0.21 },
        ],
        16,
      ),
      TONE.burnishedCopper,
      gx,
      gy,
      gz,
      Math.PI * 0.5,
      a,
      0,
    );
    // Recessed ivory-slate dial face
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.05, rx: 0.185 },
          { y: 0.072, rx: 0.185 },
        ],
        16,
      ),
      TONE.dialIvory,
      gx,
      gy,
      gz,
      Math.PI * 0.5,
      a,
      0,
    );
    // Angled barometric indicator needle & center cap on each gauge
    const needleAngle = (g % 2 === 0 ? 0.55 : -0.42) + 0.15 * g;
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.024, 0.16, 0.022, 0.004, { topTaperX: 0.35 }),
      TONE.stormIron,
      gx + Math.sin(a) * 0.082,
      gy,
      gz + Math.cos(a) * 0.082,
      0,
      a,
      needleAngle,
    );
    placeTonePart(
      baseParts,
      buildRawBipyramid(0.032, 0.032, 0.03, 0.03, 8),
      TONE.gildedVane,
      gx + Math.sin(a) * 0.088,
      gy,
      gz + Math.cos(a) * 0.088,
      Math.PI * 0.5,
      a,
      0,
    );
  }

  // Open Chamfered Instrument Gallery Deck (`y = 2.32..2.44m`, R = 1.10m) + Corbels & Railings
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 2.3, rx: 0.88 },
        { y: 2.38, rx: 1.1 },
        { y: 2.45, rx: 1.08 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.slateBevel,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.04, 0.028, 6, 8, 1.0),
    TONE.verdigrisCopper,
    0,
    2.82,
    0,
    0,
    Math.PI / 8,
    0,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    // Curved verdigris-copper corbel bracket beneath gallery deck
    const corbPts: [number, number, number][] = [
      [Math.sin(a) * 0.52, 2.02, Math.cos(a) * 0.52],
      [Math.sin(a) * 0.78, 2.22, Math.cos(a) * 0.78],
      [Math.sin(a) * 1.02, 2.34, Math.cos(a) * 1.02],
    ];
    placeTonePart(
      baseParts,
      buildRawSweptRib(corbPts, [0.036], [0.032], { refAxis: [Math.cos(a), 0, -Math.sin(a)] }),
      TONE.verdigrisCopper,
    );
    // Gallery railing posts & finials
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.055, 0.42, 0.055, 0.012),
      TONE.burnishedCopper,
      Math.sin(a) * 1.02,
      2.44,
      Math.cos(a) * 1.02,
      0,
      a,
      0,
    );
    if (i % 2 === 0) {
      placeTonePart(
        baseParts,
        buildRawBipyramid(0.05, 0.05, 0.12, 0.05, 6),
        TONE.gildedVane,
        Math.sin(a) * 1.02,
        2.92,
        Math.cos(a) * 1.02,
      );
    }
  }

  // 2) Coiled Verdigris-Copper Thunder-Barometer Helix (`y = 1.08..2.26m`, R = 0.72m -> >= 12cm clear!)
  for (let strand = 0; strand < 2; strand++) {
    const helixPts: [number, number, number][] = [];
    const segs = 44;
    const startAng = strand * Math.PI;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const a = startAng + t * 2.5 * TAU;
      const r = lerp(0.74, 0.69, t);
      const y = lerp(1.12, 2.24, t);
      helixPts.push([Math.sin(a) * r, y, Math.cos(a) * r]);
    }
    placeTonePart(
      baseParts,
      buildRawCurvedTube(helixPts, 0.034, 8, true),
      strand === 0 ? TONE.verdigrisCopper : TONE.burnishedCopper,
    );
  }
  // 4 Radial Standoff Brackets & 4 Glowing Cobalt Mercury-Column Sight-Tubes (`<= 1.74` HDR)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    for (const sy of [1.26, 2.12]) {
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(0.06, 0.05, 0.28, 0.01),
        TONE.stormIron,
        Math.sin(a) * 0.6,
        sy,
        Math.cos(a) * 0.6,
        0,
        a,
        0,
      );
    }
    // Cobalt mercury-column sight-tube (`R = 0.58m`, clear of outer helix at 0.69m)
    placeLuminousPart(
      mercuryParts,
      buildRawTurnedLoft(
        [
          { y: 1.28, rx: 0.034 },
          { y: 2.14, rx: 0.034 },
        ],
        8,
      ),
      [0.44, 0.84, 0.9],
      [0.14, 0.42, 0.86],
      Math.sin(a) * 0.58,
      0,
      Math.cos(a) * 0.58,
    );
  }

  // Elevated Tapered Instrument Mast & Gilded Lightning-Conductor Spire Tip (`y = 2.86..4.65m`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 2.84, rx: 0.26 },
        { y: 3.04, rx: 0.13 },
        { y: 3.48, rx: 0.082 }, // anemometer bearing journal
        { y: 4.18, rx: 0.062 }, // weathervane bearing journal
        { y: 4.34, rx: 0.078 }, // finial collar
        { y: 4.46, rx: 0.044 },
        { y: 4.65, rx: 0.008 }, // lightning-conductor tip at y = 4.65m
      ],
      12,
    ),
    TONE.stormIron,
  );
  // Gilded lightning-conductor crown orb & spikes near spire tip (`y = 4.38..4.65m`)
  placeTonePart(
    baseParts,
    buildRawBipyramid(0.088, 0.088, 0.14, 0.09, 8),
    TONE.gildedVane,
    0,
    4.42,
    0,
  );

  // 3) 3-Cup Rotating Brass Anemometer Rotor (`anemometerPivot` at (0, 3.48, 0), centered at local (0,0,0)!)
  const anemParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    anemParts,
    buildRawTurnedLoft(
      [
        { y: -0.11, rx: 0.125 },
        { y: 0.0, rx: 0.138 },
        { y: 0.11, rx: 0.125 },
      ],
      12,
    ),
    TONE.burnishedCopper,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const armPts: [number, number, number][] = [
      [Math.sin(a) * 0.11, 0, Math.cos(a) * 0.11],
      [Math.sin(a) * 0.56, 0, Math.cos(a) * 0.56],
    ];
    placeTonePart(
      anemParts,
      buildRawCurvedTube(armPts, 0.022, 8, true),
      TONE.gildedVane,
    );
    // Hemispherical hollow-faced brass wind-cup oriented tangentially to spin cleanly
    placeTonePart(
      anemParts,
      buildRawHemisphereCup(0.105, 0.128, 6, 12),
      TONE.gildedVane,
      Math.sin(a) * 0.56,
      0,
      Math.cos(a) * 0.56,
      0,
      a + Math.PI * 0.5,
      0,
    );
  }

  // 4) Sweeping Gilded Weathervane Dragon-Arrow (`weathervanePivot` at (0, 4.18, 0), length 1.24m!)
  const vaneParts: THREE.BufferGeometry[] = [];
  // Central gilded bearing collar
  placeTonePart(
    vaneParts,
    buildRawTurnedLoft(
      [
        { y: -0.09, rx: 0.095 },
        { y: 0.09, rx: 0.095 },
      ],
      10,
    ),
    TONE.burnishedCopper,
  );
  // Swept arrow spine (`z = -0.60..+0.54m`, centered around local (0,0,0))
  placeTonePart(
    vaneParts,
    buildRawTurnedLoft(
      [
        { y: -0.6, rx: 0.024 },
        { y: 0.0, rx: 0.036 },
        { y: 0.42, rx: 0.028 },
        { y: 0.62, rx: 0.004 }, // spear tip at +0.62m
      ],
      8,
    ),
    TONE.gildedVane,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Barbed dragon-spear arrowhead wings (`z = +0.34..+0.62m`)
  for (let side = -1; side <= 1; side += 2) {
    const barbPts: [number, number, number][] = [
      [0, 0, 0.62],
      [0, side * 0.065, 0.44],
      [0, side * 0.135, 0.28],
    ];
    placeTonePart(
      vaneParts,
      buildRawSweptRib(barbPts, [0.028], [0.014], { refAxis: [1, 0, 0] }),
      TONE.gildedVane,
    );
  }
  // Curved dragon-wing dorsal crest & forked tail-fletching vanes (`z = -0.62..-0.18m`)
  for (let side = -1; side <= 1; side += 2) {
    const tailPts: [number, number, number][] = [
      [0, side * 0.02, -0.18],
      [0, side * 0.13, -0.36],
      [0, side * 0.16, -0.52],
      [0, side * 0.09, -0.62],
    ];
    placeTonePart(
      vaneParts,
      buildRawSweptRib(tailPts, [0.036], [0.012], { refAxis: [1, 0, 0] }),
      side > 0 ? TONE.gildedVane : TONE.verdigrisCopper,
    );
  }

  // 5) Smooth Aerodynamic Cobalt-Gold Storm Arc Filaments (`STORM_ARC_FRAG`, NormalBlending, <= 1.76 HDR)
  const arcRibbonParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    arcRibbonParts.push(
      buildUvHelicalRibbon(0.88, 0.82, 1.1, 2.34, (i / 3) * TAU, 1.15, 0.11, 36),
    );
  }

  return {
    spireBaseAndHelix: mergeSculptedGeos(baseParts, true, true),
    mercuryTubesGlow: mergeSculptedGeos(mercuryParts, true, false),
    anemometerRotor: mergeSculptedGeos(anemParts, true, false),
    dragonWeathervane: mergeSculptedGeos(vaneParts, true, false),
    stormArcFilaments: mergeUvEffectGeos(arcRibbonParts),
  };
}

function instantiateTempestBarometerRig(
  geos: TempestBarometerGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): TempestBarometerRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_barometer_spire_root`;

  const spireMesh = new THREE.Mesh(geos.spireBaseAndHelix, solidMat);
  spireMesh.name = `${prefix}_tempest_spire_base`;
  root.add(spireMesh);

  const mercuryMat = createLuminousMat(
    `${prefix}_tempest_mercury_mat`,
    0.46,
    1.18,
    1.72,
    MERCURY_TUBE_MAX_HDR,
    matsOut,
  );
  const mercuryMesh = new THREE.Mesh(geos.mercuryTubesGlow, mercuryMat);
  mercuryMesh.name = `${prefix}_tempest_mercury_tubes`;
  root.add(mercuryMesh);

  // 3-cup anemometer rotor at y = 3.48m (0.70m below weathervane)
  const anemometerPivot = new THREE.Group();
  anemometerPivot.name = `${prefix}_tempest_anemometer_pivot`;
  anemometerPivot.position.set(0, 3.48, 0);
  const anemMesh = new THREE.Mesh(geos.anemometerRotor, solidMat);
  anemMesh.name = `${prefix}_tempest_anemometer_rotor`;
  anemometerPivot.add(anemMesh);
  root.add(anemometerPivot);

  // Sweeping gilded dragon-arrow weathervane at y = 4.18m
  const weathervanePivot = new THREE.Group();
  weathervanePivot.name = `${prefix}_tempest_weathervane_pivot`;
  weathervanePivot.position.set(0, 4.18, 0);
  const vaneMesh = new THREE.Mesh(geos.dragonWeathervane, solidMat);
  vaneMesh.name = `${prefix}_tempest_dragon_weathervane`;
  weathervanePivot.add(vaneMesh);
  root.add(weathervanePivot);

  const stormArcMat = new THREE.ShaderMaterial({
    vertexShader: ASTRAL_OBSERVATORY_UV_NORMAL_VERT,
    fragmentShader: STORM_ARC_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uAlign: { value: 0 },
      uCobaltCore: { value: makeClampedColor(0.2, 0.56, 1.56, STORM_ARC_MAX_HDR) },
      uCyanGlow: { value: makeClampedColor(0.58, 1.38, 1.75, STORM_ARC_MAX_HDR) },
      uGoldThread: { value: makeClampedColor(1.72, 1.36, 0.52, STORM_ARC_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  stormArcMat.name = `${prefix}_tempest_storm_arc_mat`;
  matsOut.push(stormArcMat);

  const stormArcMesh = new THREE.Mesh(geos.stormArcFilaments, stormArcMat);
  stormArcMesh.name = `${prefix}_tempest_storm_arc_mesh`;
  root.add(stormArcMesh);

  return {
    root,
    anemometerPivot,
    weathervanePivot,
    mercuryMat,
    stormArcMat,
  };
}

function animateTempestBarometerRig(
  rig: TempestBarometerRig,
  time: number,
  alignFactor: number,
  phase: number,
): void {
  const k = clamp(alignFactor, 0, 1);
  const eased = smoothstep(0, 1, k);

  // Anemometer spins briskly as alignment rises
  rig.anemometerPivot.rotation.y = phase + time * (1.1 + 4.4 * eased) + 0.52 * eased;

  // Dragon-arrow weathervane sweeps dynamically into the sky-wind
  const gust = Math.sin(time * 0.92 + phase) * (0.16 + 0.56 * eased) +
    Math.cos(time * 2.1 + phase * 1.7) * 0.08 * eased;
  rig.weathervanePivot.rotation.y = gust + 0.35 * eased;

  // Clamped HDR cobalt mercury sight-tubes (`<= 1.74` HDR)
  const pulse = 0.88 + 0.12 * Math.sin(time * 3.1 + phase);
  const mScale = lerp(0.56, 1.0, k) * pulse;
  setClampedRGB(
    rig.mercuryMat.color,
    0.46 * mScale,
    1.18 * mScale,
    1.72 * mScale,
    MERCURY_TUBE_MAX_HDR,
  );

  rig.stormArcMat.uniforms.uTime.value = time;
  rig.stormArcMat.uniforms.uAlign.value = k;
}

// ============================================================================
// 11. Observatory 4: Nightlord Eclipse Orrery (`nightlord_eclipse_orrery`)
// ============================================================================

interface NightlordOrreryGeos {
  vaultPlinthAndArch: THREE.BufferGeometry;
  obeliskWardGlow: THREE.BufferGeometry;
  outerAstrolabeRing: THREE.BufferGeometry;
  innerAstrolabeRing: THREE.BufferGeometry;
  darkSunPrism: THREE.BufferGeometry;
  darkSunCleftGlow: THREE.BufferGeometry;
  eclipseCorona: THREE.BufferGeometry;
}

interface NightlordOrreryRig {
  root: THREE.Group;
  outerAstrolabePivot: THREE.Group;
  innerAstrolabePivot: THREE.Group;
  darkSunPivot: THREE.Group;
  obeliskWardMat: THREE.MeshBasicMaterial;
  cleftGlowMat: THREE.MeshBasicMaterial;
  eclipseCoronaMat: THREE.ShaderMaterial;
}

function buildNightlordOrreryGeos(): NightlordOrreryGeos {
  const baseParts: THREE.BufferGeometry[] = [];
  const wardGlowParts: THREE.BufferGeometry[] = [];

  // 1) 3-Tier Chamfered Dark-Basalt Circular Sundial Plinth (`y = 0.00..0.72m`, flush `minY = 0`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.58 },
        { y: 0.21, rx: 1.54 },
        { y: 0.26, rx: 1.42 },
        { y: 0.45, rx: 1.38 },
        { y: 0.5, rx: 1.26 },
        { y: 0.69, rx: 1.22 },
        { y: 0.72, rx: 1.16 },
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

  // Inlaid burnished-gold sundial ecliptic rings & 12 radial solstice hour-ticks (`y = 0.72..0.76m`)
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.12, 0.028, 6, 28, 0.55),
    TONE.eclipseGold,
    0,
    0.73,
    0,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.56, 0.022, 6, 24, 0.55),
    TONE.eclipseGold,
    0,
    0.73,
    0,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const isSolstice = i % 3 === 0;
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(isSolstice ? 0.068 : 0.036, 0.032, isSolstice ? 0.54 : 0.42, 0.008),
      TONE.eclipseGold,
      Math.sin(a) * 0.84,
      0.72,
      Math.cos(a) * 0.84,
      0,
      a,
      0,
    );
  }

  // Central carved obsidian eclipse pedestal bowl (`y = 0.72..1.02m`, well below outer ring at 1.34m)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.72, rx: 0.48 },
        { y: 0.84, rx: 0.36 },
        { y: 0.96, rx: 0.52 },
        { y: 1.02, rx: 0.44 },
      ],
      12,
    ),
    TONE.obsidianCore,
  );

  // 4 Grounded Obsidian Corner Obelisk Markers (`minY = 0.0000`, R = 1.38m, height 1.38m)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const ox = Math.sin(a) * 1.38;
    const oz = Math.cos(a) * 1.38;

    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.19 },
          { y: 0.24, rx: 0.16 },
          { y: 1.12, rx: 0.11 },
          { y: 1.38, rx: 0.014 },
        ],
        4,
        { angleOffset: Math.PI * 0.25 },
      ),
      TONE.obsidianEdge,
      ox,
      0,
      oz,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      baseParts,
      buildRawFacetedRing(0.135, 0.022, 6, 8, 1.0),
      TONE.eclipseGold,
      ox,
      0.92,
      oz,
      0,
      a,
      0,
    );
    placeLuminousPart(
      wardGlowParts,
      buildRawBipyramid(0.052, 0.052, 0.09, 0.07, 6),
      [0.84, 0.44, 0.9],
      [0.48, 0.14, 0.78],
      ox,
      1.45,
      oz,
    );
  }

  // 2) Twin-Ribbed Curved Obsidian Gnomon Meridian Arch (`y = 0.00..4.14m`, R_inner = 1.28m)
  // Orrery center is (0, 2.38, 0); outer astrolabe reaches <= 1.04m -> >= 24cm clearance!
  const orreryY = 2.38;
  for (let side = -1; side <= 1; side += 2) {
    // Grounded basalt & obsidian arch-foot pedestals (`x = +-1.36m`, `minY = 0.0000`)
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.36, 0.96, 0.54, 0.04, { topTaperX: 0.82, topTaperZ: 0.84 }),
      TONE.basaltMid,
      side * 1.36,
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

  // Twin parallel sweeping fractured-obsidian arch ribs spaced at z = +-0.12m
  for (let zSide = -1; zSide <= 1; zSide += 2) {
    const ribPts: [number, number, number][] = [];
    const segs = 28;
    for (let s = 0; s <= segs; s++) {
      // Sweeps from left pedestal (-PI*0.74) over zenith (0) to right pedestal (+PI*0.74)
      const th = lerp(-Math.PI * 0.64, Math.PI * 0.64, s / segs);
      const rMid = 1.38;
      ribPts.push([Math.sin(th) * rMid, orreryY + Math.cos(th) * rMid, zSide * 0.12]);
    }
    // refAxis [0, 0, 1] -> n is radial in XY plane (halfWidth 0.095 -> inner rim at 1.285m!), b is Z thickness
    placeTonePart(
      baseParts,
      buildRawSweptRib(ribPts, [0.095], [0.044], { refAxis: [0, 0, 1], bevelRatio: 0.3 }),
      TONE.obsidianCore,
    );

    // Inner burnished-gold inlay track lining the gnomon arch
    const goldPts: [number, number, number][] = [];
    for (let s = 0; s <= segs; s++) {
      const th = lerp(-Math.PI * 0.62, Math.PI * 0.62, s / segs);
      const rGold = 1.295;
      goldPts.push([Math.sin(th) * rGold, orreryY + Math.cos(th) * rGold, zSide * 0.12]);
    }
    placeTonePart(
      baseParts,
      buildRawSweptRib(goldPts, [0.018], [0.022], { refAxis: [0, 0, 1] }),
      TONE.eclipseGold,
    );
  }

  // Grounded vertical obsidian leg extensions from arch springline down into pedestals
  for (let xSide = -1; xSide <= 1; xSide += 2) {
    const thEnd = xSide * Math.PI * 0.64;
    const xEnd = Math.sin(thEnd) * 1.38;
    const yEnd = orreryY + Math.cos(thEnd) * 1.38;
    for (let zSide = -1; zSide <= 1; zSide += 2) {
      const legPts: [number, number, number][] = [
        [xSide * 1.34, 0.86, zSide * 0.12],
        [xEnd, yEnd, zSide * 0.12],
      ];
      placeTonePart(
        baseParts,
        buildRawSweptRib(legPts, [0.09], [0.044], { refAxis: [0, 0, 1] }),
        TONE.obsidianEdge,
      );
    }
  }

  // Gilded chevron cross-ribs tying the twin obsidian arch ribs + zenith gnomon needle (`y = 3.74..4.14m`)
  for (let c = -4; c <= 4; c++) {
    const th = c * 0.26;
    const rx = Math.sin(th) * 1.38;
    const ry = orreryY + Math.cos(th) * 1.38;
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.08, 0.06, 0.28, 0.012),
      TONE.eclipseGold,
      rx,
      ry,
      0,
      0,
      0,
      -th,
    );
  }
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 3.74, rx: 0.14 },
        { y: 3.88, rx: 0.085 },
        { y: 4.14, rx: 0.012 },
      ],
      6,
    ),
    TONE.eclipseGold,
  );

  // 3) Outer Beveled Obsidian-and-Gold Ecliptic Ring (`outerAstrolabePivot`, centered at local (0,0,0)!)
  // R = 0.96m, minorR = 0.048m (<= 0.055m), inner reach >= 0.912m, outer reach + star-nodes <= 1.04m!
  const outerRingParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    outerRingParts,
    buildRawFacetedRing(0.96, 0.046, 8, 36, 0.85),
    TONE.obsidianEdge,
  );
  placeTonePart(
    outerRingParts,
    buildRawFacetedRing(1.002, 0.016, 6, 36, 1.0),
    TONE.eclipseGold,
  );
  placeTonePart(
    outerRingParts,
    buildRawFacetedRing(0.918, 0.015, 6, 36, 1.0),
    TONE.eclipseGold,
  );
  // 8 gilded faceted star-nodes around the outer ecliptic ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      outerRingParts,
      buildRawBipyramid(0.036, 0.036, 0.048, 0.048, 6),
      TONE.eclipseGold,
      Math.cos(a) * 1.0,
      0,
      Math.sin(a) * 1.0,
      0,
      0,
      Math.PI * 0.5,
    );
  }

  // 4) Inner Tilted Burnished-Gold & Amethyst Meridian Ring (`innerAstrolabePivot`, centered at local (0,0,0)!)
  // R = 0.72m, minorR = 0.038m (<= 0.045m), outer reach <= 0.764m -> >= 14.8cm radial clearance inside outer ring!
  const innerRingParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    innerRingParts,
    buildRawFacetedRing(0.72, 0.038, 8, 32, 0.9),
    TONE.eclipseGold,
  );
  placeTonePart(
    innerRingParts,
    buildRawFacetedRing(0.72, 0.022, 6, 32, 1.35),
    TONE.amethystMetal,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      innerRingParts,
      buildRawBipyramid(0.028, 0.028, 0.042, 0.042, 6),
      TONE.amethystMetal,
      Math.cos(a) * 0.72,
      0,
      Math.sin(a) * 0.72,
    );
  }

  // 5) Centered Fractured Pitch-Obsidian Cleft Double-Pyramid Dark-Sun Prism (`darkSunPivot`, R <= 0.34m!)
  // Clearance inside inner ring (inner >= 0.682m vs 0.34m) is >= 34cm!
  const prismParts: THREE.BufferGeometry[] = [];
  const cleftParts: THREE.BufferGeometry[] = [];
  // Upper obsidian pyramid half (`y = +0.035..+0.34m`)
  placeTonePart(
    prismParts,
    buildRawTurnedLoft(
      [
        { y: 0.035, rx: 0.28 },
        { y: 0.08, rx: 0.31 },
        { y: 0.21, rx: 0.19 },
        { y: 0.34, rx: 0.012 },
      ],
      8,
    ),
    TONE.obsidianCore,
  );
  // Lower obsidian pyramid half (`y = -0.34..-0.035m`)
  placeTonePart(
    prismParts,
    buildRawTurnedLoft(
      [
        { y: -0.34, rx: 0.012 },
        { y: -0.21, rx: 0.19 },
        { y: -0.08, rx: 0.31 },
        { y: -0.035, rx: 0.28 },
      ],
      8,
    ),
    TONE.obsidianCore,
  );
  // 4 fractured gold-and-obsidian meridian spines clasping the cleft prism
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      prismParts,
      buildRawBipyramid(0.034, 0.034, 0.24, 0.24, 6),
      TONE.eclipseGold,
      Math.cos(a) * 0.26,
      0,
      Math.sin(a) * 0.26,
    );
  }

  // Glowing gold-amethyst equatorial cleft core (`<= 1.76` HDR)
  placeLuminousPart(
    cleftParts,
    buildRawTurnedLoft(
      [
        { y: -0.048, rx: 0.23 },
        { y: 0.0, rx: 0.285 },
        { y: 0.048, rx: 0.23 },
      ],
      10,
    ),
    [0.9, 0.66, 0.32],
    [0.64, 0.22, 0.84],
  );

  // 6) Restrained Domain-Warped Violet-Gold Eclipse Corona Halo (`ECLIPSE_CORONA_FRAG`, <= 1.78 HDR)
  // Radius 0.54m -> still >= 14cm inside inner astrolabe ring!
  const eclipseCorona = buildUvEllipsoidShell(0.54, 0.54, 0.54, 14, 22);

  return {
    vaultPlinthAndArch: mergeSculptedGeos(baseParts, true, true),
    obeliskWardGlow: mergeSculptedGeos(wardGlowParts, true, false),
    outerAstrolabeRing: mergeSculptedGeos(outerRingParts, true, false),
    innerAstrolabeRing: mergeSculptedGeos(innerRingParts, true, false),
    darkSunPrism: mergeSculptedGeos(prismParts, true, false),
    darkSunCleftGlow: mergeSculptedGeos(cleftParts, true, false),
    eclipseCorona,
  };
}

function instantiateNightlordOrreryRig(
  geos: NightlordOrreryGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): NightlordOrreryRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_eclipse_orrery_root`;

  const plinthMesh = new THREE.Mesh(geos.vaultPlinthAndArch, solidMat);
  plinthMesh.name = `${prefix}_orrery_vault_plinth_and_arch`;
  root.add(plinthMesh);

  const obeliskWardMat = createLuminousMat(
    `${prefix}_orrery_obelisk_ward_mat`,
    1.36,
    0.58,
    1.72,
    ECLIPSE_CLEFT_MAX_HDR,
    matsOut,
  );
  const wardMesh = new THREE.Mesh(geos.obeliskWardGlow, obeliskWardMat);
  wardMesh.name = `${prefix}_orrery_obelisk_ward_glow`;
  root.add(wardMesh);

  // Counter-rotating dual-ring astrolabe centered at (0, 2.38, 0)
  const outerAstrolabePivot = new THREE.Group();
  outerAstrolabePivot.name = `${prefix}_orrery_outer_astrolabe_pivot`;
  outerAstrolabePivot.position.set(0, 2.38, 0);
  const outerRingMesh = new THREE.Mesh(geos.outerAstrolabeRing, solidMat);
  outerRingMesh.name = `${prefix}_orrery_outer_astrolabe_ring`;
  outerAstrolabePivot.add(outerRingMesh);
  root.add(outerAstrolabePivot);

  const innerAstrolabePivot = new THREE.Group();
  innerAstrolabePivot.name = `${prefix}_orrery_inner_astrolabe_pivot`;
  innerAstrolabePivot.position.set(0, 2.38, 0);
  const innerRingMesh = new THREE.Mesh(geos.innerAstrolabeRing, solidMat);
  innerRingMesh.name = `${prefix}_orrery_inner_astrolabe_ring`;
  innerAstrolabePivot.add(innerRingMesh);
  root.add(innerAstrolabePivot);

  // Centered fractured Dark-Sun prism & restrained violet-gold eclipse corona at (0, 2.38, 0)
  const darkSunPivot = new THREE.Group();
  darkSunPivot.name = `${prefix}_orrery_dark_sun_pivot`;
  darkSunPivot.position.set(0, 2.38, 0);

  const prismMesh = new THREE.Mesh(geos.darkSunPrism, solidMat);
  prismMesh.name = `${prefix}_orrery_dark_sun_prism`;
  darkSunPivot.add(prismMesh);

  const cleftGlowMat = createLuminousMat(
    `${prefix}_orrery_cleft_glow_mat`,
    1.68,
    1.04,
    1.56,
    ECLIPSE_CLEFT_MAX_HDR,
    matsOut,
  );
  const cleftMesh = new THREE.Mesh(geos.darkSunCleftGlow, cleftGlowMat);
  cleftMesh.name = `${prefix}_orrery_dark_sun_cleft_glow`;
  darkSunPivot.add(cleftMesh);

  const eclipseCoronaMat = new THREE.ShaderMaterial({
    vertexShader: ASTRAL_OBSERVATORY_UV_NORMAL_VERT,
    fragmentShader: ECLIPSE_CORONA_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uAlign: { value: 0 },
      uDarkCore: { value: makeClampedColor(0.08, 0.04, 0.14, ECLIPSE_CORONA_MAX_HDR) },
      uVioletCorona: { value: makeClampedColor(1.38, 0.44, 1.76, ECLIPSE_CORONA_MAX_HDR) },
      uGoldRing: { value: makeClampedColor(1.75, 1.32, 0.46, ECLIPSE_CORONA_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  eclipseCoronaMat.name = `${prefix}_orrery_eclipse_corona_mat`;
  matsOut.push(eclipseCoronaMat);

  const coronaMesh = new THREE.Mesh(geos.eclipseCorona, eclipseCoronaMat);
  coronaMesh.name = `${prefix}_orrery_eclipse_corona_mesh`;
  darkSunPivot.add(coronaMesh);

  root.add(darkSunPivot);

  return {
    root,
    outerAstrolabePivot,
    innerAstrolabePivot,
    darkSunPivot,
    obeliskWardMat,
    cleftGlowMat,
    eclipseCoronaMat,
  };
}

function animateNightlordOrreryRig(
  rig: NightlordOrreryRig,
  time: number,
  alignFactor: number,
  phase: number,
): void {
  const k = clamp(alignFactor, 0, 1);
  const eased = smoothstep(0, 1, k);

  // Counter-rotating gimbaled dual-ring eclipse astrolabe (centered at (0, 2.38, 0))
  rig.outerAstrolabePivot.rotation.set(
    0.26 + 0.24 * eased + Math.sin(time * 0.54 + phase) * (0.08 + 0.12 * eased),
    phase + time * (0.28 + 0.62 * eased) + 0.35 * eased,
    Math.cos(time * 0.46 + phase) * (0.06 + 0.1 * eased),
  );

  rig.innerAstrolabePivot.rotation.set(
    0.58 - 0.18 * eased + Math.cos(time * 0.68 + phase) * (0.1 + 0.14 * eased),
    -phase - time * (0.44 + 0.92 * eased) - 0.48 * eased,
    -0.36 - 0.28 * eased + Math.sin(time * 0.74 + phase) * (0.08 + 0.14 * eased),
  );

  // Dark-Sun cleft prism rotates slowly and breathes subtly (staying strictly centered at y = 2.38m)
  rig.darkSunPivot.rotation.set(
    Math.sin(time * 0.62 + phase) * (0.08 + 0.1 * eased),
    phase + time * (0.36 + 0.76 * eased),
    Math.cos(time * 0.48 + phase) * (0.06 + 0.08 * eased),
  );

  // Clamped HDR violet-gold eclipse accents (`<= 1.78` HDR)
  const pulse = 0.88 + 0.12 * Math.sin(time * 2.5 + phase);
  const eScale = lerp(0.56, 1.0, k) * pulse;
  setClampedRGB(
    rig.obeliskWardMat.color,
    1.36 * eScale,
    0.58 * eScale,
    1.72 * eScale,
    ECLIPSE_CLEFT_MAX_HDR,
  );
  setClampedRGB(
    rig.cleftGlowMat.color,
    1.68 * eScale,
    1.04 * eScale,
    1.56 * eScale,
    ECLIPSE_CLEFT_MAX_HDR,
  );

  rig.eclipseCoronaMat.uniforms.uTime.value = time;
  rig.eclipseCoronaMat.uniforms.uAlign.value = k;
}

// ============================================================================
// 12. Shared Geometry Registry & Standalone Factory (`createAstralObservatoryModel`)
// ============================================================================

interface AllObservatoryGeoSets {
  solar: SolarHeliostatGeos;
  glacial: GlacialSextantGeos;
  tempest: TempestBarometerGeos;
  nightlord: NightlordOrreryGeos;
  all: THREE.BufferGeometry[];
}

function buildAllAstralObservatoryGeos(): AllObservatoryGeoSets {
  const solar = buildSolarHeliostatGeos();
  const glacial = buildGlacialSextantGeos();
  const tempest = buildTempestBarometerGeos();
  const nightlord = buildNightlordOrreryGeos();
  const all: THREE.BufferGeometry[] = [
    solar.drumBase,
    solar.clerestoryGlow,
    solar.domeCupola,
    solar.shutterL,
    solar.shutterR,
    solar.telescopeBody,
    solar.telescopeExtend,
    solar.solarLensGlow,
    solar.solarRay,
    glacial.deckAndArcs,
    glacial.sapphirePinsGlow,
    glacial.sextantArm,
    glacial.cryoPrismSolid,
    glacial.cryoPrismAura,
    tempest.spireBaseAndHelix,
    tempest.mercuryTubesGlow,
    tempest.anemometerRotor,
    tempest.dragonWeathervane,
    tempest.stormArcFilaments,
    nightlord.vaultPlinthAndArch,
    nightlord.obeliskWardGlow,
    nightlord.outerAstrolabeRing,
    nightlord.innerAstrolabeRing,
    nightlord.darkSunPrism,
    nightlord.darkSunCleftGlow,
    nightlord.eclipseCorona,
  ];
  return { solar, glacial, tempest, nightlord, all };
}

export function createAstralObservatoryModel(
  kind: AstralObservatoryKind,
): AstralObservatoryModelHandle {
  const kindIdx = resolveKindIndex(kind);
  const resolvedKind: AstralObservatoryKind =
    kindIdx >= 0 ? ASTRAL_OBSERVATORY_KINDS[kindIdx] : 'solar_heliostat_dome';

  const group = new THREE.Group();
  group.name = `astral_observatory_standalone_${resolvedKind}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(
    `astral_observatory_standalone_${resolvedKind}_solid_mat`,
    materials,
  );

  let disposed = false;
  let lastTime = 0;

  if (resolvedKind === 'solar_heliostat_dome') {
    const geos = buildSolarHeliostatGeos();
    geometries.push(
      geos.drumBase,
      geos.clerestoryGlow,
      geos.domeCupola,
      geos.shutterL,
      geos.shutterR,
      geos.telescopeBody,
      geos.telescopeExtend,
      geos.solarLensGlow,
      geos.solarRay,
    );
    const rig = instantiateSolarHeliostatRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateSolarHeliostatRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, alignmentFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeAlign = Number.isFinite(alignmentFactor) ? clamp(alignmentFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateSolarHeliostatRig(rig, safeTime, safeAlign, 0);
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

  if (resolvedKind === 'glacial_star_sextant') {
    const geos = buildGlacialSextantGeos();
    geometries.push(
      geos.deckAndArcs,
      geos.sapphirePinsGlow,
      geos.sextantArm,
      geos.cryoPrismSolid,
      geos.cryoPrismAura,
    );
    const rig = instantiateGlacialSextantRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateGlacialSextantRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, alignmentFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeAlign = Number.isFinite(alignmentFactor) ? clamp(alignmentFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateGlacialSextantRig(rig, safeTime, safeAlign, 0);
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

  if (resolvedKind === 'tempest_barometer_spire') {
    const geos = buildTempestBarometerGeos();
    geometries.push(
      geos.spireBaseAndHelix,
      geos.mercuryTubesGlow,
      geos.anemometerRotor,
      geos.dragonWeathervane,
      geos.stormArcFilaments,
    );
    const rig = instantiateTempestBarometerRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestBarometerRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, alignmentFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeAlign = Number.isFinite(alignmentFactor) ? clamp(alignmentFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateTempestBarometerRig(rig, safeTime, safeAlign, 0);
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

  const geos = buildNightlordOrreryGeos();
  geometries.push(
    geos.vaultPlinthAndArch,
    geos.obeliskWardGlow,
    geos.outerAstrolabeRing,
    geos.innerAstrolabeRing,
    geos.darkSunPrism,
    geos.darkSunCleftGlow,
    geos.eclipseCorona,
  );
  const rig = instantiateNightlordOrreryRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordOrreryRig(rig, 0, 1.0, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, alignmentFactor = 1.0): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeAlign = Number.isFinite(alignmentFactor) ? clamp(alignmentFactor, 0, 1) : 1.0;
      lastTime = safeTime;
      animateNightlordOrreryRig(rig, safeTime, safeAlign, 0);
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
// 13. Pooled Zero-Allocation Astral Observatories View (`AstralObservatoriesView`)
// ============================================================================

interface PooledAstralObservatorySlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  alignedFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  alignmentFactor: number;
  root: THREE.Group;
  solar: SolarHeliostatRig;
  glacial: GlacialSextantRig;
  tempest: TempestBarometerRig;
  nightlord: NightlordOrreryRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class AstralObservatoriesView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledAstralObservatorySlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | AstralObservatoriesViewOptions | null,
    opts?: AstralObservatoriesViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: AstralObservatoriesViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : ASTRAL_OBSERVATORY_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : ASTRAL_OBSERVATORY_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'AstralObservatoriesViewRoot';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllAstralObservatoryGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'astral_observatories_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `astral_observatory_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const solar = instantiateSolarHeliostatRig(
          geoSets.solar,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const glacial = instantiateGlacialSextantRig(
          geoSets.glacial,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestBarometerRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordOrreryRig(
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
          alignedFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          alignmentFactor: 0,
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

  private resetSlot(slot: PooledAstralObservatorySlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.alignedFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.alignmentFactor = 0;
    slot.root.visible = false;
    slot.solar.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlot(
    slot: PooledAstralObservatorySlot,
    entry: AstralObservatorySlot,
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
    slot.alignedFlag = Boolean(entry.aligned || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.alignedFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.alignmentFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.alignmentFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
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
    slot.solar.solarRayMat.uniforms.uPhase.value = phase;
    slot.glacial.cryoAuraMat.uniforms.uPhase.value = phase;
    slot.tempest.stormArcMat.uniforms.uPhase.value = phase;
    slot.nightlord.eclipseCoronaMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledAstralObservatorySlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.alignmentFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateSolarHeliostatRig(slot.solar, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialSextantRig(slot.glacial, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestBarometerRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordOrreryRig(slot.nightlord, time, b, phase);
    }
  }

  setObservatory(entry: AstralObservatorySlot): boolean {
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

  removeObservatory(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncObservatories(
    entries: readonly AstralObservatorySlot[],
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

  setObservatoryAligned(id: string, aligned: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.alignedFlag = Boolean(aligned);
    if (snap) {
      slot.alignmentFactor = slot.alignedFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.alignedFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.alignmentFactor !== targetBlend) {
        const diff = targetBlend - slot.alignmentFactor;
        const rate = diff > 0 ? 2.2 : 1.5;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.alignmentFactor = targetBlend;
        } else {
          slot.alignmentFactor = clamp(slot.alignmentFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getAlignmentFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].alignmentFactor;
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
