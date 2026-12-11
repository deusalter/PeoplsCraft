// Sculpted 3D Monumental Realm Clock-Towers & Sun-Chime Belfries (`ClockTowersView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental realm clock-towers & sun-chime belfries across PeoplsCraft biomes
// (front facing +Z, strict flush grounding minY = 0.0000, width ~2.65m-2.95m, height ~5.10m-5.25m):
//   1. Dawn Horologium Tower (`dawn_horologium_tower`, Sanctuary Plaza Horologium,
//      ~2.65m W x 5.25m H, minY = 0.0000):
//      - Stepped octagonal ivory-limestone plinth (y = 0.00..0.72m, R = 1.32m) with front
//        and back ceremonial stone steps and 8 gilded corner plinth bosses.
//      - Fluted chamfered octagonal shaft (y = 0.72..2.62m) braced by 8 corner pilasters,
//        gilded string-courses, and 4 recessed gothic louvered lancet windows.
//      - Twin opposing gilded clock-faces (y = 3.12m, z = +-0.580m) with warm-amber luminous
//        dials (`DAWN_DIAL_FRAG`, NormalBlending, <= 1.74 HDR), 12 proud beveled gold Roman
//        hour ticks, and independently rotating gilded hands (`hourHandPivotF/B` at z = +-0.625m,
//        `minuteHandPivotF/B` at z = +-0.665m -> >= 3.5cm Z clearance!).
//      - Open belfry crown (y = 3.66..4.42m) cradling a swinging bronze chime-bell
//        (`chimeBellPivot` at y = 4.24m) beneath a ribbed verdigris-copper octagonal spire
//        and gilded sunburst finial peaking at y = 5.25m.
//   2. Glacial Pendulum Spire (`glacial_pendulum_spire`, Frostpeak Citadel Pendulum Belfry,
//      ~2.75m W x 5.15m H, minY = 0.0000):
//      - Stepped hexagonal dark-granite plinth (y = 0.00..0.62m, R = 1.37m) anchored by 6
//        faceted sapphire & blue-ice corner buttress crystal clusters.
//      - Twin sculpted granite side piers framing a tall open recessed vertical pendulum bay
//        (y = 0.62..2.85m, clear inner width 1.44m -> inner walls at x = +-0.72m).
//      - Swinging forged-silver rod & faceted royal-sapphire pendulum bob (`pendulumPivot` at
//        (0, 2.74, 0.06), rod length 1.65m, bob at y = 1.09m, swinging +-0.28 rad -> outer
//        excursion 0.581m inside 0.72m half-width bay -> >= 13.9cm clean wall clearance!).
//      - Frosted octagonal silver dial face (y = 3.45m, z = +0.54m, `GLACIAL_DIAL_FRAG`,
//        <= 1.74 HDR) with rotating silver hands (`frostHourHandPivot` at z = +0.590m,
//        `frostHandPivot` at z = +0.625m -> >= 4.0cm dial clearance!), crystalline crown spire
//        (y = 4.05..5.15m), and soft cryo-cyan chime mist (`CRYO_CHIME_MIST_FRAG`, <= 1.74 HDR).
//   3. Tempest Gearwork Belfry (`tempest_gearwork_belfry`, Sky Citadel Gearwork Tower,
//      ~2.85m W x 5.20m H, minY = 0.0000):
//      - Copper-banded octagonal storm-slate bastion (y = 0.00..4.35m, R = 1.42m) with open
//        arched clockwork chambers, riveted antique-bronze/verdigris hoops, and cantilevered eaves.
//      - 3 visible counter-rotating meshing beveled brass cogwheels centered at local (0,0,0)
//        before rotating: `cogPivotMain` (pitchR = 0.44m, 12 teeth) at (0, 1.85, 0.325),
//        `cogPivotUpper` (pitchR = 0.30m, 8 teeth, -1.5x) at (0.44, 2.48, 0.398), and
//        `cogPivotSide` (pitchR = 0.26m, 8 teeth, -1.5x) at (-0.46, 1.38, 0.398)
//        (>= 3.3cm axial face-to-face clearance, clean visual meshing, zero solid clipping!).
//      - 8 hanging brushed-bronze & verdigris resonance wind-chime tubes (`chimeTubesPivot`
//        at y = 3.56m, R = 1.04m) swaying organically in the sky-breeze beneath the eaves.
//      - Helical copper-bronze storm coil finial (y = 4.35..5.20m) pulsing with smooth curved
//        cobalt-gold plasma arcs (`STORM_COIL_FRAG`, NormalBlending, <= 1.76 HDR).
//   4. Nightlord Hourglass Monolith (`nightlord_hourglass_monolith`, Hollow Sanctum Hourglass
//      Monolith, ~2.95m W x 5.10m H, minY = 0.0000):
//      - 3-tier terraced volcanic-basalt octagonal plinth (y = 0.00..0.88m, R = 1.47m) with
//        inlaid burnished-gold meridian ticks and 4 sweeping inward-curving obsidian corner
//        buttress ribs (R_inner = 1.16m >= 1.08m) converging into a spiked crown (y = 5.10m).
//      - Colossal beveled translucent obsidian-gold hourglass vessel (y = 0.88..4.12m, centered
//        at (0, 2.50, 0), `HOURGLASS_VESSEL_FRAG`, <= 1.72 HDR) housing golden-ash sand cones
//        and an animated falling golden ash-stream (`ASH_STREAM_FRAG`, <= 1.78 HDR).
//      - Orbiting dark-sun meridian ring (`meridianRingPivot` at (0, 2.50, 0), R = 0.88m,
//        minorR = 0.036m -> >= 17cm outside hourglass bulbs & >= 19cm inside corner buttresses!)
//        studded with 8 gilded star-nodes, plus slender violet-gold chime wisps
//        (`NIGHTLORD_WISP_FRAG`, NormalBlending, <= 1.78 HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed, geared & swept geometry (zero raw cubic
//     primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`CLOCK_TOWER_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) on ALL solid parts.
//   - Zero per-frame heap allocations inside `setTower`, `removeTower`, `syncTowers`,
//     `setTowerChiming`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type ClockTowerKind =
  | 'dawn_horologium_tower'
  | 'glacial_pendulum_spire'
  | 'tempest_gearwork_belfry'
  | 'nightlord_hourglass_monolith';

export const CLOCK_TOWER_MAX_HDR = 1.8;
export const CLOCK_TOWER_PROXIMITY_RADIUS = 14.0;
export const CLOCK_TOWER_DEFAULT_POOL_SIZE = 8;
export const CLOCK_TOWER_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const CLOCK_TOWER_MAX_VERT_COLOR = 0.9;

export const CLOCK_TOWER_KINDS: readonly ClockTowerKind[] = [
  'dawn_horologium_tower',
  'glacial_pendulum_spire',
  'tempest_gearwork_belfry',
  'nightlord_hourglass_monolith',
] as const;

export interface ClockTowerSpec {
  readonly kind: ClockTowerKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const CLOCK_TOWER_SPECS: Readonly<Record<ClockTowerKind, ClockTowerSpec>> = {
  dawn_horologium_tower: {
    kind: 'dawn_horologium_tower',
    label: 'Dawn Horologium Tower',
    roleTheme: 'Sanctuary Plaza Horologium',
    footprintRadius: 1.32,
    approxWidth: 2.65,
    approxHeight: 5.25,
    accentHex: 0xf5b942,
  },
  glacial_pendulum_spire: {
    kind: 'glacial_pendulum_spire',
    label: 'Glacial Pendulum Spire',
    roleTheme: 'Frostpeak Citadel Pendulum Belfry',
    footprintRadius: 1.37,
    approxWidth: 2.75,
    approxHeight: 5.15,
    accentHex: 0x5ad8ff,
  },
  tempest_gearwork_belfry: {
    kind: 'tempest_gearwork_belfry',
    label: 'Tempest Gearwork Belfry',
    roleTheme: 'Sky Citadel Gearwork Tower',
    footprintRadius: 1.42,
    approxWidth: 2.85,
    approxHeight: 5.2,
    accentHex: 0x45c8ff,
  },
  nightlord_hourglass_monolith: {
    kind: 'nightlord_hourglass_monolith',
    label: 'Nightlord Hourglass Monolith',
    roleTheme: 'Hollow Sanctum Hourglass Monolith',
    footprintRadius: 1.47,
    approxWidth: 2.95,
    approxHeight: 5.1,
    accentHex: 0xb852ff,
  },
};

export interface ClockTowerSlot {
  id: string;
  kind: ClockTowerKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  chiming?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface ClockTowersViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface ClockTowerModelHandle {
  readonly group: THREE.Group;
  readonly kind: ClockTowerKind;
  update(dt: number, time: number, chimeFactor?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < CLOCK_TOWER_TOP_CAP_MAX_LINEAR_LUMA (0.65)
const DAWN_DIAL_MAX_HDR = 1.74;
const DAWN_AURA_MAX_HDR = 1.72;
const GLACIAL_DIAL_MAX_HDR = 1.74;
const GLACIAL_MIST_MAX_HDR = 1.74;
const GLACIAL_BOB_CORE_MAX_HDR = 1.74;
const TEMPEST_COIL_MAX_HDR = 1.76;
const TEMPEST_FINIAL_MAX_HDR = 1.74;
const NIGHTLORD_VESSEL_MAX_HDR = 1.72;
const NIGHTLORD_ASH_MAX_HDR = 1.78;
const NIGHTLORD_WISP_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'dawn_horologium_tower':
      return 0;
    case 'glacial_pendulum_spire':
      return 1;
    case 'tempest_gearwork_belfry':
      return 2;
    case 'nightlord_hourglass_monolith':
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
  maxVal = CLOCK_TOWER_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, CLOCK_TOWER_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Clock-Towers Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Dawn Horologium Tower (Ivory Limestone, Warm Shadow Stone, Brushed Gold, Verdigris Spire, Bronze Bell)
  limestoneIvory: { base: [0.66, 0.61, 0.51], rim: [0.82, 0.76, 0.65], ao: 0.28, spec: 0.18, rimStr: 0.36 },
  limestoneMid: { base: [0.53, 0.48, 0.39], rim: [0.73, 0.67, 0.57], ao: 0.32, spec: 0.18, rimStr: 0.38 },
  limestoneShadow: { base: [0.35, 0.31, 0.25], rim: [0.56, 0.5, 0.42], ao: 0.36, spec: 0.16, rimStr: 0.4 },
  lancetRecess: { base: [0.13, 0.14, 0.18], rim: [0.34, 0.38, 0.44], ao: 0.4, spec: 0.2, rimStr: 0.34 },
  brushedGold: { base: [0.76, 0.58, 0.21], rim: [0.9, 0.76, 0.4], ao: 0.2, spec: 0.58, rimStr: 0.46 },
  antiqueBronze: { base: [0.46, 0.33, 0.16], rim: [0.74, 0.57, 0.32], ao: 0.26, spec: 0.54, rimStr: 0.48 },
  verdigrisSpire: { base: [0.16, 0.46, 0.43], rim: [0.44, 0.76, 0.72], ao: 0.26, spec: 0.44, rimStr: 0.46 },

  // 2. Glacial Pendulum Spire (Dark Granite, Alpine Granite, Faceted Sapphire Ice, Forged Silver)
  graniteDark: { base: [0.19, 0.23, 0.31], rim: [0.44, 0.52, 0.64], ao: 0.36, spec: 0.2, rimStr: 0.44 },
  graniteMid: { base: [0.3, 0.36, 0.44], rim: [0.55, 0.63, 0.75], ao: 0.32, spec: 0.22, rimStr: 0.42 },
  granitePale: { base: [0.47, 0.54, 0.63], rim: [0.72, 0.8, 0.89], ao: 0.28, spec: 0.26, rimStr: 0.4 },
  glacialSapphire: { base: [0.12, 0.38, 0.72], rim: [0.46, 0.8, 0.94], ao: 0.22, spec: 0.58, rimStr: 0.56 },
  deepSapphireIce: { base: [0.08, 0.22, 0.52], rim: [0.34, 0.68, 0.9], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  frostCrystal: { base: [0.34, 0.62, 0.8], rim: [0.68, 0.86, 0.95], ao: 0.22, spec: 0.6, rimStr: 0.52 },
  forgedSilver: { base: [0.52, 0.58, 0.67], rim: [0.8, 0.86, 0.93], ao: 0.22, spec: 0.6, rimStr: 0.48 },

  // 3. Tempest Gearwork Belfry (Storm Slate, Beveled Brass, Riveted Copper, Verdigris, Cobalt Trim)
  stormSlateDark: { base: [0.18, 0.22, 0.3], rim: [0.42, 0.5, 0.65], ao: 0.36, spec: 0.22, rimStr: 0.44 },
  stormSlateMid: { base: [0.27, 0.33, 0.42], rim: [0.52, 0.62, 0.76], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  beveledBrass: { base: [0.72, 0.55, 0.21], rim: [0.89, 0.75, 0.4], ao: 0.2, spec: 0.6, rimStr: 0.48 },
  darkBrass: { base: [0.5, 0.37, 0.16], rim: [0.78, 0.61, 0.32], ao: 0.24, spec: 0.56, rimStr: 0.48 },
  rivetedCopper: { base: [0.58, 0.33, 0.17], rim: [0.83, 0.56, 0.33], ao: 0.24, spec: 0.56, rimStr: 0.48 },
  verdigrisCopper: { base: [0.16, 0.47, 0.45], rim: [0.46, 0.78, 0.74], ao: 0.26, spec: 0.48, rimStr: 0.48 },

  // 4. Nightlord Hourglass Monolith (Charcoal Basalt, Fractured Obsidian, Eclipse Gold, Golden Ash, Amethyst)
  volcanicBasalt: { base: [0.14, 0.13, 0.18], rim: [0.38, 0.33, 0.49], ao: 0.34, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.22, 0.2, 0.27], rim: [0.47, 0.42, 0.57], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.48, 0.3, 0.7], ao: 0.32, spec: 0.56, rimStr: 0.56 },
  obsidianFacet: { base: [0.14, 0.12, 0.22], rim: [0.56, 0.38, 0.78], ao: 0.3, spec: 0.54, rimStr: 0.54 },
  eclipseGold: { base: [0.74, 0.56, 0.2], rim: [0.9, 0.74, 0.38], ao: 0.22, spec: 0.58, rimStr: 0.48 },
  goldenAshSand: { base: [0.7, 0.54, 0.24], rim: [0.88, 0.74, 0.42], ao: 0.24, spec: 0.34, rimStr: 0.44 },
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, CLOCK_TOWER_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, CLOCK_TOWER_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, CLOCK_TOWER_MAX_VERT_COLOR) : 0;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, CLOCK_TOWER_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, CLOCK_TOWER_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, CLOCK_TOWER_MAX_VERT_COLOR);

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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, CLOCK_TOWER_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, CLOCK_TOWER_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, CLOCK_TOWER_MAX_VERT_COLOR);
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
 * Builds a closed hollow polygonal ring/collar/bezel/bell wall by revolving a closed profile
 * of `(r, y)` cross-section points around Y.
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
 * Sweeps a circular faceted tube along any 3D polyline using parallel-transport frames.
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
 * Symmetric faceted bipyramidal gem/orb/boss centered strictly at `(0, 0, 0)`.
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
 * Sculpted beveled brass cogwheel centered strictly at `(0, 0, 0)` in the XY plane
 * (rotation axis = local Z). Built purely from beveled hollow rims, chamfered tapered
 * gear teeth, sculpted spokes, and a raised axle hub collar (zero raw cubic primitives!).
 */
function buildRawCogwheelGeo(
  pitchR: number,
  toothH: number,
  thickness: number,
  teeth: number,
  toneRim: MatTone,
  toneHub: MatTone,
  spokeCount = 6,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const halfT = thickness * 0.5;
  const rootR = Math.max(0.06, pitchR - toothH * 0.46);
  const innerRimR = Math.max(0.04, rootR * 0.76);
  const hubR = Math.max(0.035, pitchR * 0.27);
  const rimSegs = Math.max(24, teeth * 2);

  // 1. Beveled outer gear rim ring (revolved around Y then rotated +90 deg X into XY plane)
  const rimBevel = Math.min(halfT * 0.32, (rootR - innerRimR) * 0.28);
  const rimGeo = buildRawHollowRevolve(
    [
      [rootR, -halfT + rimBevel],
      [rootR - rimBevel, -halfT],
      [innerRimR + rimBevel, -halfT],
      [innerRimR, -halfT + rimBevel],
      [innerRimR, halfT - rimBevel],
      [innerRimR + rimBevel, halfT],
      [rootR - rimBevel, halfT],
      [rootR, halfT - rimBevel],
    ],
    rimSegs,
  );
  placeTonePart(parts, rimGeo, toneRim, 0, 0, 0, Math.PI * 0.5, 0, 0);

  // 2. Sculpted beveled trapezoidal gear teeth around perimeter
  const toothPitchArc = (TAU * pitchR) / teeth;
  const toothBaseW = toothPitchArc * 0.52;
  const toothLength = toothH * 1.02;
  const toothStartR = rootR - 0.008;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const toothGeo = buildRawChamferedBlock(
      toothBaseW,
      toothLength,
      thickness * 0.88,
      Math.min(toothBaseW * 0.18, thickness * 0.2),
      { topTaperX: 0.54, topTaperZ: 0.72, bottomTaperX: 1.06, bottomTaperZ: 1.0 },
    );
    // Point +Y radially outward at angle `a` in XY plane
    const sx = Math.sin(a);
    const cy = Math.cos(a);
    placeTonePart(
      parts,
      toothGeo,
      toneRim,
      sx * toothStartR,
      cy * toothStartR,
      0,
      0,
      0,
      -a,
    );
  }

  // 3. Sculpted beveled spokes connecting hub collar to inner rim
  const spokeLen = Math.max(0.02, innerRimR - hubR + 0.024);
  const spokeW = Math.max(0.028, pitchR * 0.12);
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * TAU + Math.PI / spokeCount;
    const spokeGeo = buildRawChamferedBlock(
      spokeW,
      spokeLen,
      thickness * 0.64,
      spokeW * 0.24,
      { topTaperX: 0.82, bottomTaperX: 1.15 },
    );
    const sx = Math.sin(a);
    const cy = Math.cos(a);
    const startR = hubR - 0.012;
    placeTonePart(
      parts,
      spokeGeo,
      toneHub,
      sx * startR,
      cy * startR,
      0,
      0,
      0,
      -a,
    );
  }

  // 4. Raised beveled central hub boss & rivet collar
  const hubGeo = buildRawTurnedLoft(
    [
      { y: -halfT * 1.24, rx: hubR * 0.78 },
      { y: -halfT * 1.1, rx: hubR },
      { y: halfT * 1.1, rx: hubR },
      { y: halfT * 1.24, rx: hubR * 0.78 },
    ],
    12,
  );
  placeTonePart(parts, hubGeo, toneHub, 0, 0, 0, Math.PI * 0.5, 0, 0);

  const capGeo = buildRawTurnedLoft(
    [
      { y: -halfT * 1.38, rx: hubR * 0.42 },
      { y: -halfT * 1.24, rx: hubR * 0.56 },
      { y: halfT * 1.24, rx: hubR * 0.56 },
      { y: halfT * 1.38, rx: hubR * 0.42 },
    ],
    8,
  );
  placeTonePart(parts, capGeo, toneRim, 0, 0, 0, Math.PI * 0.5, 0, 0);

  return mergeSculptedGeos(parts, true, false);
}

/**
 * Sculpted spear-tipped clock hand centered strictly at local `(0, 0, 0)` in XY plane,
 * pointing along `+Y` (`length` upward) with a sculpted teardrop counterweight tail downward.
 */
function buildRawClockHandGeo(
  length: number,
  tailLen: number,
  width: number,
  thickness: number,
  tone: MatTone,
  accentTone: MatTone,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Tapered main blade rising from y = 0 to y = length * 0.78
  placeTonePart(
    parts,
    buildRawChamferedBlock(width, length * 0.78, thickness, Math.min(width * 0.28, thickness * 0.35), {
      topTaperX: 0.48,
      bottomTaperX: 1.12,
    }),
    tone,
    0,
    0,
    0,
  );
  // Spear-point diamond tip at y = length * 0.74..length
  placeTonePart(
    parts,
    buildRawFacetedGem(width * 0.76, length * 0.26, length * 0.08, 6, 0),
    accentTone,
    0,
    length * 0.76,
    0,
    0,
    0,
    0,
    1.0,
    1.0,
    thickness / Math.max(0.008, width * 1.4),
  );
  // Decorative crescent/lozenge ring at mid-shaft
  placeTonePart(
    parts,
    buildRawFacetedRing(width * 0.82, width * 0.22, 6, 12, 0.72),
    accentTone,
    0,
    length * 0.52,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Counterweight tail extending downward from y = 0 to y = -tailLen
  placeTonePart(
    parts,
    buildRawChamferedBlock(width * 0.9, tailLen * 0.85, thickness, width * 0.24, {
      topTaperX: 1.0,
      bottomTaperX: 0.6,
    }),
    tone,
    0,
    -tailLen * 0.85,
    0,
  );
  placeTonePart(
    parts,
    buildRawFacetedGem(width * 0.78, tailLen * 0.22, tailLen * 0.28, 6, 0),
    accentTone,
    0,
    -tailLen * 0.86,
    0,
    0,
    0,
    0,
    1.0,
    1.0,
    thickness / Math.max(0.008, width * 1.3),
  );
  // Central pivot collar
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -thickness * 0.8, rx: width * 0.95 },
        { y: 0, rx: width * 1.1 },
        { y: thickness * 0.8, rx: width * 0.95 },
      ],
      8,
    ),
    accentTone,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  return mergeSculptedGeos(parts, true, false);
}

/**
 * Planar UV-mapped polygonal clock-dial disc in XY plane facing `+Z` (at `z = 0`),
 * with UVs centered at `(0.5, 0.5)` so `length(vUv - 0.5) * 2.0` gives normalized radial
 * distance `0..1`. Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvClockDialDisc(
  radius: number,
  sides = 24,
  radialRings = 5,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  pos.push(0, 0, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= radialRings; r++) {
    const frac = r / radialRings;
    const rad = radius * frac;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const sx = Math.sin(a);
      const cy = Math.cos(a);
      pos.push(sx * rad, cy * rad, 0);
      uvs.push(0.5 + sx * 0.5 * frac, 0.5 + cy * 0.5 * frac);
    }
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 1 + sn, 1 + s);
  }
  for (let r = 0; r < radialRings - 1; r++) {
    const rowA = 1 + r * sides;
    const rowB = 1 + (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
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
 * UV-mapped rising/flowing ribbon swept along any 3D curve with tangent width.
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvFlowRibbon(
  points: readonly (readonly [number, number, number])[],
  halfWidth: number,
  taperEnds = true,
): THREE.BufferGeometry {
  const nPts = points.length;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < nPts; i++) {
    const v = nPts > 1 ? i / (nPts - 1) : 0;
    const p = points[i];
    const rLen = Math.hypot(p[0], p[2]) || 1;
    const tx = -p[2] / rLen;
    const tz = p[0] / rLen;
    const env = taperEnds ? 0.36 + 0.64 * Math.sin(v * Math.PI) : 1.0;
    const hw = halfWidth * env;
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
 * UV-mapped open cylindrical/sculpted shell around Y axis with seamless wrapped UVs
 * (`u` 0..1 around circumference, `v` 0..1 bottom to top). Pure `position + normal + uv`.
 */
function buildUvRevolveShell(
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

const CLOCK_TOWER_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1a. Dawn Horologium Tower: Warm-Amber Luminous Clock Dial (`<= 1.74` HDR)
const DAWN_DIAL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uChime;
uniform vec3 uDialEdge;
uniform vec3 uDialAmber;
uniform vec3 uSunCore;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uChime, 0.0, 1.0);
  vec2 p = vUv - vec2(0.5);
  float dist = clamp(length(p) * 2.0, 0.0, 1.0);
  float t = uTime * (0.9 + 1.1 * k) + uPhase;

  // Smooth concentric solar chime pulse & inner astronomical chapter ring (zero grids)
  float centerGlow = exp(-dist * dist * 4.2);
  float chimeWave = sin(dist * 14.0 - t * 2.8) * 0.5 + 0.5;
  float chapterRing = exp(-pow((dist - 0.66) * 14.0, 2.0));
  float outerRim = smoothstep(0.84, 0.99, dist);
  float pulse = 0.78 + 0.22 * sin(t * 1.9);

  vec3 col = mix(uDialAmber, uDialEdge, smoothstep(0.18, 0.94, dist));
  col += uSunCore * (centerGlow * (0.45 + 0.55 * k) + chapterRing * 0.32 + chimeWave * 0.26 * k) * pulse;
  col = mix(col, uDialEdge * 0.75, outerRim * 0.55);
  col = min(col, vec3(1.8));
  gl_FragColor = vec4(col, 1.0);
}
`;

// 1b. Dawn Horologium Tower: Soft Belfry Golden Sun-Chime Halo (`<= 1.72` HDR)
const DAWN_CHIME_AURA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uChime;
uniform vec3 uAmberGlow;
uniform vec3 uGoldMist;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uChime, 0.0, 1.0);
  if (k < 0.03) discard;

  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.5 + 1.3 * k) + uPhase;
  float endEnv = smoothstep(0.0, 0.24, v) * (1.0 - smoothstep(0.76, 1.0, v));
  float ringPulse = 0.55 + 0.45 * sin(v * 9.0 - t * 3.0);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.7);

  vec3 col = mix(uAmberGlow, uGoldMist, clamp(fresnel * 0.65 + ringPulse * 0.35, 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(endEnv * (0.14 + 0.34 * fresnel + 0.18 * ringPulse) * k, 0.0, 0.58);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 2a. Glacial Pendulum Spire: Frosted Silver-Cyan Clock Dial (`<= 1.74` HDR)
const GLACIAL_DIAL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uChime;
uniform vec3 uDeepFrost;
uniform vec3 uGlacialCyan;
uniform vec3 uIceGlint;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uChime, 0.0, 1.0);
  vec2 p = vUv - vec2(0.5);
  float dist = clamp(length(p) * 2.0, 0.0, 1.0);
  float t = uTime * (0.85 + 1.05 * k) + uPhase;

  float core = exp(-dist * dist * 4.5);
  float wave = sin(dist * 15.0 - t * 2.4) * 0.5 + 0.5;
  float chapterRing = exp(-pow((dist - 0.68) * 15.0, 2.0));
  float frostRim = smoothstep(0.82, 0.99, dist);

  vec3 col = mix(uGlacialCyan, uDeepFrost, smoothstep(0.16, 0.92, dist));
  col += uIceGlint * (core * (0.38 + 0.52 * k) + chapterRing * 0.35 + wave * 0.24 * k);
  col = mix(col, uDeepFrost * 0.8, frostRim * 0.45);
  col = min(col, vec3(1.8));
  gl_FragColor = vec4(col, 1.0);
}
`;

// 2b. Glacial Pendulum Spire: Soft Layered Cryo-Cyan Chime Mist (`<= 1.74` HDR)
const CRYO_CHIME_MIST_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uChime;
uniform vec3 uSapphireMist;
uniform vec3 uCyanVeil;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uChime, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.1 + 1.2 * k) + uPhase;

  // Smooth drifting cryo-mist curtains (zero crossing grids or polka-dots)
  float edgeU = smoothstep(0.0, 0.26, u) * (1.0 - smoothstep(0.74, 1.0, u));
  float edgeV = smoothstep(0.0, 0.18, v) * (1.0 - smoothstep(0.78, 1.0, v));
  float driftA = sin(v * 7.5 - t * 1.9) * 0.5 + 0.5;
  float driftB = sin(v * 4.2 + t * 1.1 + u * 2.2) * 0.5 + 0.5;
  float wisp = pow(driftA * 0.62 + driftB * 0.38, 1.5);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.6);

  float density = edgeU * edgeV * (0.45 + 0.55 * wisp) * (0.28 + 0.72 * k);
  if (density < 0.025) discard;

  vec3 col = mix(uSapphireMist, uCyanVeil, clamp(wisp * 0.58 + fresnel * 0.42, 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(density * (0.34 + 0.34 * k), 0.0, 0.68);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Tempest Gearwork Belfry: Smooth Curved Cobalt-Gold Storm Coil Arcs (`<= 1.76` HDR)
const STORM_COIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uChime;
uniform vec3 uCobaltArc;
uniform vec3 uGoldCore;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uChime, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.8 + 1.8 * k) + uPhase;

  // Smooth curved plasma filament along ribbon (zero sawtooth zigzags or polka-dots)
  float endEnv = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.84, 1.0, v));
  float curve = sin(v * 6.28318 - t * 2.6) * 0.22;
  float distAxis = abs((u - 0.5) * 2.0 + curve);
  float coreFil = exp(-distAxis * distAxis * 14.0);
  float haloFil = exp(-distAxis * distAxis * 3.8);
  float surge = 0.58 + 0.42 * sin(v * 11.0 - t * 4.2);

  float energy = endEnv * (coreFil * 0.95 + haloFil * 0.52) * surge * (0.32 + 0.68 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uCobaltArc, uGoldCore, clamp(coreFil * 0.85 + surge * 0.18, 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.48 + 0.36 * k), 0.0, 0.82);
  gl_FragColor = vec4(col, alpha);
}
`;

// 4a. Nightlord Hourglass Monolith: Translucent Smoked Obsidian-Gold Hourglass Vessel (`<= 1.72` HDR)
const HOURGLASS_VESSEL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uChime;
uniform vec3 uSmokedGlass;
uniform vec3 uVioletSheen;
uniform vec3 uGoldRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uChime, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.8 + 0.9 * k) + uPhase;

  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.1);
  float waistBand = exp(-pow((v - 0.5) * 7.5, 2.0));
  float capRim = smoothstep(0.88, 1.0, v) + (1.0 - smoothstep(0.0, 0.12, v));
  float shimmer = 0.72 + 0.28 * sin(v * 6.28318 - t * 1.6);

  vec3 col = mix(uSmokedGlass, uVioletSheen, clamp(fresnel * 0.72 + waistBand * 0.28, 0.0, 1.0));
  col += uGoldRim * (fresnel * 0.48 + waistBand * 0.34 + capRim * 0.24) * shimmer * (0.55 + 0.45 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(0.14 + fresnel * 0.48 + waistBand * 0.14 + capRim * 0.14, 0.0, 0.72);
  gl_FragColor = vec4(col, alpha);
}
`;

// 4b. Nightlord Hourglass Monolith: Smooth Falling Golden Ash-Stream (`<= 1.78` HDR)
const ASH_STREAM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uChime;
uniform vec3 uDeepAmber;
uniform vec3 uGoldenAsh;
uniform vec3 uWhiteGoldCore;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uChime, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (2.0 + 2.4 * k) + uPhase;

  // Smooth continuous downward-pouring ash filaments (v = 1 top -> v = 0 bottom; zero polka-dots)
  float endEnv = smoothstep(0.0, 0.1, v) * (1.0 - smoothstep(0.9, 1.0, v));
  float flowA = sin(v * 16.0 + t * 4.4) * 0.5 + 0.5;
  float flowB = sin(v * 9.0 + t * 2.7 + 1.3) * 0.5 + 0.5;
  float ribbon = pow(flowA * 0.62 + flowB * 0.38, 1.6);
  float centerBody = pow(clamp(abs(normalize(vViewNormal).z), 0.0, 1.0), 0.85);

  vec3 col = mix(uDeepAmber, uGoldenAsh, clamp(ribbon * 0.65 + centerBody * 0.35, 0.0, 1.0));
  col += uWhiteGoldCore * (centerBody * ribbon * (0.38 + 0.42 * k));
  col = min(col, vec3(1.8));
  float alpha = clamp(endEnv * (0.56 + 0.34 * ribbon) * (0.72 + 0.28 * k), 0.0, 0.92);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 4c. Nightlord Hourglass Monolith: Restrained Violet-Gold Chime Wisps (`<= 1.78` HDR)
const NIGHTLORD_WISP_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uChime;
uniform vec3 uDarkCore;
uniform vec3 uVioletChime;
uniform vec3 uGoldEdge;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uChime, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.2 + 1.4 * k) + uPhase;

  float endEnv = smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.82, 1.0, v));
  float sway = sin(v * 5.6 - t * 1.7) * 0.2;
  float d = abs((u - 0.5) * 2.0 + sway);

  float coreBand = exp(-d * d * 10.0);
  float rimBand = pow(clamp(1.0 - abs(d - 0.32) * 3.6, 0.0, 1.0), 2.0);
  float goldThread = pow(clamp(1.0 - abs(d - 0.2) * 6.0, 0.0, 1.0), 2.2);
  float surge = 0.65 + 0.35 * sin(v * 8.0 - t * 2.2);
  float crossMask = 1.0 - smoothstep(0.84, 1.0, abs(u - 0.5) * 2.0);

  float shape = clamp(coreBand * 0.65 + rimBand * 0.9 + goldThread * 0.82, 0.0, 1.0);
  float energy = endEnv * crossMask * shape * surge * (0.3 + 0.7 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uDarkCore, uVioletChime, clamp(rimBand * 1.15, 0.0, 1.0))
    + uGoldEdge * goldThread * (0.58 + 0.42 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.4 + 0.34 * k), 0.0, 0.74);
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, CLOCK_TOWER_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Tower 1: Dawn Horologium Tower (`dawn_horologium_tower`)
// ============================================================================

interface DawnHorologiumGeos {
  towerStone: THREE.BufferGeometry;
  dialDisc: THREE.BufferGeometry;
  hourHand: THREE.BufferGeometry;
  minuteHand: THREE.BufferGeometry;
  chimeBell: THREE.BufferGeometry;
  chimeAura: THREE.BufferGeometry;
}

interface DawnHorologiumRig {
  root: THREE.Group;
  hourHandPivotF: THREE.Group;
  minuteHandPivotF: THREE.Group;
  hourHandPivotB: THREE.Group;
  minuteHandPivotB: THREE.Group;
  chimeBellPivot: THREE.Group;
  dialMat: THREE.ShaderMaterial;
  chimeAuraMat: THREE.ShaderMaterial;
  dialMeshF: THREE.Mesh;
  dialMeshB: THREE.Mesh;
  chimeAuraMesh: THREE.Mesh;
}

function buildDawnHorologiumGeos(): DawnHorologiumGeos {
  const stoneParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. Stepped Octagonal Ivory-Limestone Plinth (y = 0.00..0.72m, R = 1.32m, minY = 0.0000)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.32 },
        { y: 0.16, rx: 1.3 },
        { y: 0.21, rx: 1.2 },
        { y: 0.4, rx: 1.16 },
        { y: 0.46, rx: 1.06 },
        { y: 0.66, rx: 1.0 },
        { y: 0.72, rx: 0.94 },
      ],
      8,
      { angleOffset: octOffset },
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

  // Plinth gilded base cornice band
  placeTonePart(
    stoneParts,
    buildRawHollowRevolve(
      [
        [1.04, 0.64],
        [1.08, 0.68],
        [1.04, 0.72],
        [0.94, 0.72],
        [0.94, 0.64],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.brushedGold,
  );

  // Front (+Z) & Back (-Z) Ceremonial Stone Steps (flush at y = 0.00)
  for (const dir of [1, -1]) {
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.86, 0.16, 0.34, 0.03),
      TONE.limestoneIvory,
      0,
      0.0,
      dir * 1.18,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.76, 0.32, 0.24, 0.028),
      TONE.limestoneIvory,
      0,
      0.0,
      dir * 1.07,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.68, 0.46, 0.18, 0.024),
      TONE.limestoneIvory,
      0,
      0.0,
      dir * 0.98,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Flanking step cheek-walls with gilded boss finials
    for (const side of [-1, 1]) {
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.11, 0.5, 0.38, 0.022, { topTaperZ: 0.78 }),
        TONE.limestoneShadow,
        side * 0.44,
        0.0,
        dir * 1.12,
        0,
        0,
        0,
        1,
        1,
        1,
        true,
      );
      placeTonePart(
        stoneParts,
        buildRawFacetedGem(0.055, 0.075, 0.035, 6),
        TONE.brushedGold,
        side * 0.44,
        0.54,
        dir * 1.16,
      );
    }
  }

  // 8 Gilded Corner Plinth Bosses
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    const rx = Math.sin(a) * 1.17;
    const rz = Math.cos(a) * 1.17;
    placeTonePart(
      stoneParts,
      buildRawFacetedGem(0.075, 0.095, 0.095, 6),
      TONE.brushedGold,
      rx,
      0.34,
      rz,
      0,
      a,
      0,
    );
  }

  // 2. Fluted Chamfered Octagonal Tower Shaft (y = 0.72..2.62m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.72, rx: 0.88, fluteAmp: 0.018 },
        { y: 1.48, rx: 0.82, fluteAmp: 0.022 },
        { y: 2.25, rx: 0.76, fluteAmp: 0.022 },
        { y: 2.62, rx: 0.73, fluteAmp: 0.016 },
      ],
      16,
      { fluteLobes: 8, angleOffset: octOffset },
    ),
    TONE.limestoneIvory,
  );

  // 8 Sculpted Corner Pilasters & Capitals hugging octagon vertices
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    const x0 = Math.sin(a) * 0.86;
    const z0 = Math.cos(a) * 0.86;
    const x1 = Math.sin(a) * 0.74;
    const z1 = Math.cos(a) * 0.74;
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        [
          [x0, 0.7, z0],
          [lerp(x0, x1, 0.5), 1.66, lerp(z0, z1, 0.5)],
          [x1, 2.62, z1],
        ],
        [0.082, 0.068, 0.076],
        [0.068, 0.056, 0.064],
      ),
      TONE.limestoneMid,
    );
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 2.52, rx: 0.078 },
          { y: 2.64, rx: 0.11 },
          { y: 2.68, rx: 0.092 },
        ],
        6,
      ),
      TONE.brushedGold,
      x1,
      0,
      z1,
    );
  }

  // Gilded String-Courses at y = 1.48m and y = 2.58m
  for (const [sy, sr] of [
    [1.48, 0.86],
    [2.58, 0.78],
  ] as const) {
    placeTonePart(
      stoneParts,
      buildRawHollowRevolve(
        [
          [sr, sy - 0.04],
          [sr + 0.05, sy],
          [sr, sy + 0.04],
          [sr - 0.08, sy + 0.04],
          [sr - 0.08, sy - 0.04],
        ],
        8,
        { angleOffset: octOffset },
      ),
      TONE.brushedGold,
    );
  }

  // 4 Recessed Gothic Louvered Lancet Windows on +Z, -Z, +X, -X faces (y = 0.96..2.32m)
  for (let sideIdx = 0; sideIdx < 4; sideIdx++) {
    const yaw = (sideIdx * Math.PI) / 2;
    const faceR = 0.74;
    const fx = Math.sin(yaw) * faceR;
    const fz = Math.cos(yaw) * faceR;

    // Dark recessed lancet backing plate
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.32, 1.18, 0.06, 0.015, { topTaperX: 0.82 }),
      TONE.lancetRecess,
      fx,
      1.02,
      fz,
      0,
      yaw,
      0,
    );
    // Pointed Gothic arch molding frame (swept rib in local XY, placed at faceR + 0.03)
    const archPts: [number, number, number][] = [
      [-0.17, 1.02, 0.035],
      [-0.17, 1.88, 0.035],
      [-0.13, 2.1, 0.035],
      [0.0, 2.34, 0.035],
      [0.13, 2.1, 0.035],
      [0.17, 1.88, 0.035],
      [0.17, 1.02, 0.035],
    ];
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        archPts,
        [0.032, 0.032, 0.034, 0.04, 0.034, 0.032, 0.032],
        [0.03, 0.03, 0.032, 0.036, 0.032, 0.03, 0.03],
        { refAxis: [0, 0, 1] },
      ),
      TONE.limestoneShadow,
      fx,
      0,
      fz,
      0,
      yaw,
      0,
    );
    // Molded window sill
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.42, 0.07, 0.12, 0.018),
      TONE.limestoneMid,
      Math.sin(yaw) * (faceR + 0.04),
      0.97,
      Math.cos(yaw) * (faceR + 0.04),
      0,
      yaw,
      0,
    );
    // 5 Angled Bronze Louver Slats inside each Gothic lancet
    for (let s = 0; s < 5; s++) {
      const ly = 1.14 + s * 0.2;
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.28, 0.038, 0.075, 0.008),
        TONE.antiqueBronze,
        Math.sin(yaw) * (faceR + 0.032),
        ly,
        Math.cos(yaw) * (faceR + 0.032),
        0.38,
        yaw,
        0,
      );
    }
  }

  // 3. Clock-Chamber Stage (y = 2.62..3.66m; flat front/back faces at z = +-0.56m)
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(1.16, 1.04, 1.12, 0.14),
    TONE.limestoneIvory,
    0,
    2.62,
    0,
  );
  // 4 Sculpted Corner Clock-Chamber Buttress Pilasters
  for (let c = 0; c < 4; c++) {
    const ca = Math.PI / 4 + (c * Math.PI) / 2;
    const cx = Math.sin(ca) * 0.72;
    const cz = Math.cos(ca) * 0.72;
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 2.6, rx: 0.13 },
          { y: 2.74, rx: 0.1 },
          { y: 3.54, rx: 0.1 },
          { y: 3.68, rx: 0.14 },
        ],
        8,
      ),
      TONE.limestoneMid,
      cx,
      0,
      cz,
    );
  }

  // Side (+X, -X) Ornate Gilded Sun-Rosette Relief Medallions at y = 3.12m
  for (const sDir of [-1, 1]) {
    placeTonePart(
      stoneParts,
      buildRawFacetedRing(0.28, 0.034, 8, 16, 0.65),
      TONE.brushedGold,
      sDir * 0.59,
      3.12,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
    placeTonePart(
      stoneParts,
      buildRawFacetedGem(0.11, 0.05, 0.05, 8),
      TONE.antiqueBronze,
      sDir * 0.595,
      3.12,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
  }

  // Twin Opposing Gilded Clock Bezels, 12 Roman Hour Ticks & Central Hub Bosses (y = 3.12m, z = +-0.58m)
  for (const zDir of [1, -1]) {
    // Ornate gilded outer bezel ring at z = +-0.582m
    placeTonePart(
      stoneParts,
      buildRawFacetedRing(0.435, 0.044, 8, 24, 0.56),
      TONE.brushedGold,
      0,
      3.12,
      zDir * 0.582,
      Math.PI * 0.5,
      0,
      0,
    );
    // Inner dark bronze chapter fillet
    placeTonePart(
      stoneParts,
      buildRawFacetedRing(0.395, 0.018, 6, 24, 0.7),
      TONE.antiqueBronze,
      0,
      3.12,
      zDir * 0.584,
      Math.PI * 0.5,
      0,
      0,
    );
    // 12 Proud Beveled Gold Roman Hour Ticks (max protrusion z = +-0.596m -> >= 2.1cm clear of hour hand!)
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * TAU;
      const isCardinal = h % 3 === 0;
      const tickLen = isCardinal ? 0.088 : 0.062;
      const tickW = isCardinal ? 0.032 : 0.02;
      const rMid = 0.34;
      const tx = Math.sin(a) * rMid;
      const ty = 3.12 + Math.cos(a) * rMid;
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(tickW, tickLen, 0.022, 0.005),
        TONE.brushedGold,
        tx,
        ty - Math.cos(a) * tickLen * 0.5,
        zDir * 0.585,
        0,
        0,
        -a,
      );
      if (isCardinal) {
        // Outer cardinal floral boss on bezel
        placeTonePart(
          stoneParts,
          buildRawFacetedGem(0.036, 0.042, 0.042, 6),
          TONE.brushedGold,
          Math.sin(a) * 0.455,
          3.12 + Math.cos(a) * 0.455,
          zDir * 0.59,
        );
      }
    }
    // Central gilded axle boss extending cleanly through both hand hubs (z = +-0.58..+-0.69m)
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.046 },
          { y: 0.095, rx: 0.026 },
          { y: 0.112, rx: 0.032 },
          { y: 0.125, rx: 0.008 },
        ],
        8,
      ),
      TONE.brushedGold,
      0,
      3.12,
      zDir * 0.575,
      zDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      0,
      0,
    );
  }

  // 4. Open Belfry Crown Gallery, 4 Corner Columns & Pointed Arches (y = 3.66..4.42m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 3.64, rx: 0.78 },
        { y: 3.7, rx: 0.88 },
        { y: 3.78, rx: 0.86 },
        { y: 3.82, rx: 0.74 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.limestoneMid,
  );
  // 4 Gilded Belfry Corner Pinnacles on the gallery cornice
  for (let c = 0; c < 4; c++) {
    const ca = Math.PI / 4 + (c * Math.PI) / 2;
    const px = Math.sin(ca) * 0.76;
    const pz = Math.cos(ca) * 0.76;
    placeTonePart(stoneParts, buildRawTaperedSpire(0.068, 0.068, 0.34, 6), TONE.brushedGold, px, 3.78, pz);
  }

  // 4 Open Belfry Corner Columns at R = 0.56m (clear interior radius >= 0.48m for swinging bell!)
  for (let c = 0; c < 4; c++) {
    const ca = Math.PI / 4 + (c * Math.PI) / 2;
    const cx = Math.sin(ca) * 0.56;
    const cz = Math.cos(ca) * 0.56;
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 3.78, rx: 0.09 },
          { y: 3.85, rx: 0.068 },
          { y: 4.3, rx: 0.062 },
          { y: 4.38, rx: 0.088 },
        ],
        8,
      ),
      TONE.limestoneIvory,
      cx,
      0,
      cz,
    );
  }
  // 4 Pointed Belfry Arches spanning between columns
  for (let s = 0; s < 4; s++) {
    const yaw = (s * Math.PI) / 2;
    const spanR = 0.56 * Math.SQRT1_2; // 0.396m
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        [
          [-spanR, 4.18, spanR],
          [-spanR * 0.55, 4.33, spanR],
          [0, 4.4, spanR],
          [spanR * 0.55, 4.33, spanR],
          [spanR, 4.18, spanR],
        ],
        [0.042, 0.044, 0.048, 0.044, 0.042],
        [0.042, 0.042, 0.046, 0.042, 0.042],
        { refAxis: [0, 0, 1] },
      ),
      TONE.limestoneMid,
      0,
      0,
      0,
      0,
      yaw,
      0,
    );
  }
  // Belfry Crown Ring Beam & Bell Fulcrum Cross-Bar
  placeTonePart(
    stoneParts,
    buildRawHollowRevolve(
      [
        [0.64, 4.34],
        [0.72, 4.4],
        [0.66, 4.46],
        [0.44, 4.46],
        [0.44, 4.34],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.brushedGold,
  );
  placeTonePart(
    stoneParts,
    buildRawSweptRib(
      [
        [0, 4.24, -0.48],
        [0, 4.28, 0],
        [0, 4.24, 0.48],
      ],
      [0.032, 0.038, 0.032],
      [0.032, 0.038, 0.032],
      { refAxis: [1, 0, 0] },
    ),
    TONE.antiqueBronze,
  );

  // 5. Ribbed Verdigris-Copper Octagonal Spire (y = 4.42..5.02m) & Gilded Sunburst Finial (peak 5.25m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 4.42, rx: 0.72 },
        { y: 4.54, rx: 0.54 },
        { y: 4.72, rx: 0.3 },
        { y: 4.9, rx: 0.13 },
        { y: 5.02, rx: 0.045 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.verdigrisSpire,
  );
  // 8 Raised Gilded Spire Ribs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        [
          [sx * 0.73, 4.42, cz * 0.73],
          [sx * 0.55, 4.55, cz * 0.55],
          [sx * 0.31, 4.73, cz * 0.31],
          [sx * 0.06, 5.01, cz * 0.06],
        ],
        [0.028, 0.024, 0.02, 0.015],
        [0.026, 0.022, 0.018, 0.014],
      ),
      TONE.brushedGold,
    );
  }
  // Gilded Sunburst Finial Orb & Rays peaking cleanly at y = 5.25m
  placeTonePart(
    stoneParts,
    buildRawFacetedGem(0.085, 0.095, 0.075, 8),
    TONE.brushedGold,
    0,
    5.07,
    0,
  );
  placeTonePart(
    stoneParts,
    buildRawTaperedSpire(0.036, 0.036, 0.18, 6),
    TONE.brushedGold,
    0,
    5.07,
    0,
  );
  for (let r = 0; r < 6; r++) {
    const ra = (r / 6) * TAU;
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.024, 0.016, 0.14, 4),
      TONE.brushedGold,
      Math.sin(ra) * 0.06,
      5.08,
      0,
      0,
      0,
      -ra,
    );
  }

  // 6. Articulated Clock Hands (centered at local (0,0,0), pointing +Y)
  const hourHand = buildRawClockHandGeo(0.23, 0.055, 0.034, 0.014, TONE.brushedGold, TONE.antiqueBronze);
  const minuteHand = buildRawClockHandGeo(0.34, 0.07, 0.024, 0.012, TONE.brushedGold, TONE.antiqueBronze);

  // 7. Articulated Swinging Bronze Chime-Bell (centered at yoke (0,0,0), skirt hanging to y = -0.37m)
  const bellParts: THREE.BufferGeometry[] = [];
  // Yoke & crown loops
  placeTonePart(
    bellParts,
    buildRawChamferedBlock(0.18, 0.065, 0.08, 0.016),
    TONE.brushedGold,
    0,
    -0.02,
    0,
  );
  // Sculpted flared bronze bell body (hollow bell wall)
  placeTonePart(
    bellParts,
    buildRawHollowRevolve(
      [
        [0.065, -0.04],
        [0.105, -0.09],
        [0.125, -0.22],
        [0.165, -0.31],
        [0.21, -0.365],
        [0.195, -0.375],
        [0.155, -0.32],
        [0.105, -0.22],
        [0.085, -0.095],
        [0.045, -0.065],
      ],
      16,
    ),
    TONE.antiqueBronze,
  );
  // Gilded bell sound-bow collar ring
  placeTonePart(
    bellParts,
    buildRawFacetedRing(0.195, 0.016, 6, 16, 0.9),
    TONE.brushedGold,
    0,
    -0.34,
    0,
  );
  // Gilded clapper rod & striker sphere
  placeTonePart(
    bellParts,
    buildRawTurnedLoft(
      [
        { y: -0.4, rx: 0.014 },
        { y: -0.06, rx: 0.014 },
      ],
      6,
    ),
    TONE.brushedGold,
  );
  placeTonePart(
    bellParts,
    buildRawFacetedGem(0.046, 0.048, 0.048, 8),
    TONE.brushedGold,
    0,
    -0.4,
    0,
  );

  // 8. Luminous Clock Dial Disc & Belfry Chime Aura Shell
  const dialDisc = buildUvClockDialDisc(0.41, 24, 5);
  const chimeAura = buildUvRevolveShell(
    [
      { y: 3.84, r: 0.34 },
      { y: 4.02, r: 0.42 },
      { y: 4.2, r: 0.38 },
      { y: 4.34, r: 0.28 },
    ],
    18,
  );

  return {
    towerStone: mergeSculptedGeos(stoneParts, true, true),
    dialDisc,
    hourHand,
    minuteHand,
    chimeBell: mergeSculptedGeos(bellParts, true, false),
    chimeAura,
  };
}

function instantiateDawnHorologiumRig(
  geos: DawnHorologiumGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): DawnHorologiumRig {
  const root = new THREE.Group();
  root.name = `${prefix}_dawn_horologium_root`;
  root.rotation.order = 'YXZ';

  const stoneMesh = new THREE.Mesh(geos.towerStone, solidMat);
  stoneMesh.name = `${prefix}_dawn_stone_mesh`;
  root.add(stoneMesh);

  const dialMat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TOWER_UV_NORMAL_VERT,
    fragmentShader: DAWN_DIAL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uChime: { value: 0 },
      uDialEdge: { value: makeClampedColor(0.36, 0.22, 0.08, DAWN_DIAL_MAX_HDR) },
      uDialAmber: { value: makeClampedColor(1.06, 0.68, 0.2, DAWN_DIAL_MAX_HDR) },
      uSunCore: { value: makeClampedColor(1.74, 1.32, 0.56, DAWN_DIAL_MAX_HDR) },
    },
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    transparent: false,
    depthWrite: true,
    toneMapped: false,
  });
  dialMat.name = `${prefix}_dawn_dial_mat`;
  matsOut.push(dialMat);

  // Twin opposing clock dials at y = 3.12m, z = +-0.580m
  const dialMeshF = new THREE.Mesh(geos.dialDisc, dialMat);
  dialMeshF.name = `${prefix}_dawn_dial_front_mesh`;
  dialMeshF.position.set(0, 3.12, 0.58);
  root.add(dialMeshF);

  const dialMeshB = new THREE.Mesh(geos.dialDisc, dialMat);
  dialMeshB.name = `${prefix}_dawn_dial_back_mesh`;
  dialMeshB.position.set(0, 3.12, -0.58);
  dialMeshB.rotation.order = 'YXZ';
  dialMeshB.rotation.y = Math.PI;
  root.add(dialMeshB);

  // Independently rotating front & back hour/minute hands (>= 3.5cm Z separation!)
  const hourHandPivotF = new THREE.Group();
  hourHandPivotF.name = `${prefix}_dawn_hourHandPivotF`;
  hourHandPivotF.rotation.order = 'YXZ';
  hourHandPivotF.position.set(0, 3.12, 0.625);
  const hourMeshF = new THREE.Mesh(geos.hourHand, solidMat);
  hourMeshF.name = `${prefix}_dawn_hour_hand_front_mesh`;
  hourHandPivotF.add(hourMeshF);
  root.add(hourHandPivotF);

  const minuteHandPivotF = new THREE.Group();
  minuteHandPivotF.name = `${prefix}_dawn_minuteHandPivotF`;
  minuteHandPivotF.rotation.order = 'YXZ';
  minuteHandPivotF.position.set(0, 3.12, 0.665);
  const minuteMeshF = new THREE.Mesh(geos.minuteHand, solidMat);
  minuteMeshF.name = `${prefix}_dawn_minute_hand_front_mesh`;
  minuteHandPivotF.add(minuteMeshF);
  root.add(minuteHandPivotF);

  const hourHandPivotB = new THREE.Group();
  hourHandPivotB.name = `${prefix}_dawn_hourHandPivotB`;
  hourHandPivotB.rotation.order = 'YXZ';
  hourHandPivotB.position.set(0, 3.12, -0.625);
  hourHandPivotB.rotation.y = Math.PI;
  const hourMeshB = new THREE.Mesh(geos.hourHand, solidMat);
  hourMeshB.name = `${prefix}_dawn_hour_hand_back_mesh`;
  hourHandPivotB.add(hourMeshB);
  root.add(hourHandPivotB);

  const minuteHandPivotB = new THREE.Group();
  minuteHandPivotB.name = `${prefix}_dawn_minuteHandPivotB`;
  minuteHandPivotB.rotation.order = 'YXZ';
  minuteHandPivotB.position.set(0, 3.12, -0.665);
  minuteHandPivotB.rotation.y = Math.PI;
  const minuteMeshB = new THREE.Mesh(geos.minuteHand, solidMat);
  minuteMeshB.name = `${prefix}_dawn_minute_hand_back_mesh`;
  minuteHandPivotB.add(minuteMeshB);
  root.add(minuteHandPivotB);

  // Articulated swinging bronze chime-bell at y = 4.24m
  const chimeBellPivot = new THREE.Group();
  chimeBellPivot.name = `${prefix}_dawn_chimeBellPivot`;
  chimeBellPivot.rotation.order = 'YXZ';
  chimeBellPivot.position.set(0, 4.24, 0);
  const bellMesh = new THREE.Mesh(geos.chimeBell, solidMat);
  bellMesh.name = `${prefix}_dawn_chime_bell_mesh`;
  chimeBellPivot.add(bellMesh);
  root.add(chimeBellPivot);

  // Soft belfry chime halo shader
  const chimeAuraMat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TOWER_UV_NORMAL_VERT,
    fragmentShader: DAWN_CHIME_AURA_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uChime: { value: 0 },
      uAmberGlow: { value: makeClampedColor(1.22, 0.76, 0.24, DAWN_AURA_MAX_HDR) },
      uGoldMist: { value: makeClampedColor(1.72, 1.38, 0.62, DAWN_AURA_MAX_HDR) },
    },
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  chimeAuraMat.name = `${prefix}_dawn_chime_aura_mat`;
  matsOut.push(chimeAuraMat);

  const chimeAuraMesh = new THREE.Mesh(geos.chimeAura, chimeAuraMat);
  chimeAuraMesh.name = `${prefix}_dawn_chime_aura_mesh`;
  root.add(chimeAuraMesh);

  return {
    root,
    hourHandPivotF,
    minuteHandPivotF,
    hourHandPivotB,
    minuteHandPivotB,
    chimeBellPivot,
    dialMat,
    chimeAuraMat,
    dialMeshF,
    dialMeshB,
    chimeAuraMesh,
  };
}

function animateDawnHorologiumRig(
  rig: DawnHorologiumRig,
  time: number,
  chimeFactor: number,
  phase: number,
): void {
  const k = clamp(chimeFactor, 0, 1);
  // Clock hands: minute hand advances distinctly faster than hour hand, accelerating gently when chiming
  const speedBoost = 1.0 + k * 1.45;
  const minuteAngle = (time * 0.42 * speedBoost + phase * 1.3 + 0.52) % TAU;
  const hourAngle = (time * 0.055 * speedBoost + phase * 0.7 + 1.05) % TAU;

  rig.minuteHandPivotF.rotation.set(0, 0, -minuteAngle);
  rig.hourHandPivotF.rotation.set(0, 0, -hourAngle);
  rig.minuteHandPivotB.rotation.set(0, Math.PI, -minuteAngle);
  rig.hourHandPivotB.rotation.set(0, Math.PI, -hourAngle);

  // Weighted swinging chime-bell with realistic harmonic toll cadence
  const bellAmp = lerp(0.035, 0.35, k);
  const bellFreq = lerp(1.8, 2.75, k);
  const bellSwing = Math.sin(time * bellFreq + phase) * bellAmp;
  rig.chimeBellPivot.rotation.set(Math.sin(time * bellFreq * 0.5 + phase) * 0.025 * k, 0, bellSwing);

  rig.dialMat.uniforms.uTime.value = time;
  rig.dialMat.uniforms.uChime.value = k;
  rig.chimeAuraMat.uniforms.uTime.value = time;
  rig.chimeAuraMat.uniforms.uChime.value = k;
  rig.chimeAuraMesh.visible = k > 0.03;
}

// ============================================================================
// 9. Tower 2: Glacial Pendulum Spire (`glacial_pendulum_spire`)
// ============================================================================

interface GlacialPendulumGeos {
  towerStone: THREE.BufferGeometry;
  pendulumSolid: THREE.BufferGeometry;
  pendulumGlow: THREE.BufferGeometry;
  dialDisc: THREE.BufferGeometry;
  hourHand: THREE.BufferGeometry;
  minuteHand: THREE.BufferGeometry;
  cryoMist: THREE.BufferGeometry;
}

interface GlacialPendulumRig {
  root: THREE.Group;
  pendulumPivot: THREE.Group;
  frostHourHandPivot: THREE.Group;
  frostHandPivot: THREE.Group;
  bobGlowMat: THREE.MeshBasicMaterial;
  dialMat: THREE.ShaderMaterial;
  cryoMistMat: THREE.ShaderMaterial;
  cryoMistMesh: THREE.Mesh;
}

function buildGlacialPendulumGeos(): GlacialPendulumGeos {
  const stoneParts: THREE.BufferGeometry[] = [];
  const hexOffset = Math.PI / 6;

  // 1. Stepped Hexagonal Dark-Granite Plinth (y = 0.00..0.62m, R = 1.37m, minY = 0.0000)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.37 },
        { y: 0.16, rx: 1.34 },
        { y: 0.22, rx: 1.24 },
        { y: 0.42, rx: 1.18 },
        { y: 0.52, rx: 1.12 },
        { y: 0.62, rx: 1.08 },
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
  // Hammered-silver plinth trim collar
  placeTonePart(
    stoneParts,
    buildRawHollowRevolve(
      [
        [1.15, 0.56],
        [1.19, 0.6],
        [1.14, 0.64],
        [1.06, 0.64],
        [1.06, 0.56],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.forgedSilver,
  );

  // 6 Faceted Sapphire & Blue-Ice Corner Buttress Crystal Clusters (flush at y = 0.00)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hexOffset;
    const bx = Math.sin(a) * 1.22;
    const bz = Math.cos(a) * 1.22;
    // Tall main angled ice buttress crystal leaning inward toward the spire
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.17, 0.15, 1.56, 6, {
        leanX: -Math.sin(a) * 0.28,
        leanZ: -Math.cos(a) * 0.28,
        midBulge: 0.78,
      }),
      TONE.glacialSapphire,
      bx,
      0.0,
      bz,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Secondary frost crystal shard flanking each buttress
    const offA = a + 0.17;
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.11, 0.1, 0.96, 5, {
        leanX: Math.sin(offA) * 0.12,
        leanZ: Math.cos(offA) * 0.12,
      }),
      TONE.frostCrystal,
      Math.sin(offA) * 1.26,
      0.0,
      Math.cos(offA) * 1.26,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // 2. Twin Sculpted Granite Side Piers Framing Tall Open Recessed Pendulum Bay
  //    Clear inner walls at x = +-0.72m (width 1.44m -> >= 13.9cm clearance at +-0.28 rad bob swing!)
  for (const sDir of [-1, 1]) {
    // Main chamfered dark-granite pier (x = +-0.72..+-1.04m, y = 0.60..3.00m)
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.32, 2.42, 0.92, 0.055, { topTaperX: 0.88, topTaperZ: 0.9 }),
      TONE.graniteMid,
      sDir * 0.88,
      0.6,
      0,
    );
    // Silver tie-bands strapping each granite pier
    for (const by of [1.18, 1.92, 2.66]) {
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.36, 0.08, 0.96, 0.02),
        TONE.forgedSilver,
        sDir * 0.88,
        by,
        0,
      );
    }
    // Outer faceted deep-sapphire ice-buttress rib clinging to pier exterior (x = +-1.06m)
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        [
          [sDir * 1.14, 0.62, 0],
          [sDir * 1.1, 1.65, 0],
          [sDir * 1.0, 2.68, 0],
          [sDir * 0.84, 3.32, 0],
        ],
        [0.095, 0.082, 0.07, 0.052],
        [0.14, 0.12, 0.095, 0.068],
        { refAxis: [0, 0, 1] },
      ),
      TONE.deepSapphireIce,
    );
  }

  // Recessed Dark-Granite Back Wall (z = -0.34..-0.54m -> > 28cm clear behind pendulum plane z = 0.06!)
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(1.56, 2.42, 0.22, 0.04),
    TONE.graniteDark,
    0,
    0.6,
    -0.44,
  );
  // Decorative vertical silver frost-spine rib along the recessed back wall
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(0.1, 2.1, 0.06, 0.018),
    TONE.forgedSilver,
    0,
    0.72,
    -0.33,
  );

  // Floor Silver Arc-Scale Gauge inlaid on bay floor (y = 0.625m)
  placeTonePart(
    stoneParts,
    buildRawSweptRib(
      [
        [-0.54, 0.64, 0.06],
        [-0.28, 0.635, 0.12],
        [0, 0.635, 0.14],
        [0.28, 0.635, 0.12],
        [0.54, 0.64, 0.06],
      ],
      [0.028, 0.032, 0.036, 0.032, 0.028],
      [0.018, 0.02, 0.022, 0.02, 0.018],
      { refAxis: [0, 1, 0] },
    ),
    TONE.forgedSilver,
  );

  // Tall Pointed Gothic Pendulum Bay Arch & Silver Fulcrum Bridge (y = 2.68..3.05m)
  placeTonePart(
    stoneParts,
    buildRawSweptRib(
      [
        [-0.74, 2.55, 0.38],
        [-0.58, 2.8, 0.38],
        [-0.28, 2.98, 0.38],
        [0.0, 3.08, 0.38],
        [0.28, 2.98, 0.38],
        [0.58, 2.8, 0.38],
        [0.74, 2.55, 0.38],
      ],
      [0.075, 0.072, 0.068, 0.078, 0.068, 0.072, 0.075],
      [0.085, 0.082, 0.08, 0.09, 0.08, 0.082, 0.085],
      { refAxis: [0, 0, 1] },
    ),
    TONE.granitePale,
  );
  // Fulcrum support cross-beam at y = 2.74m, z = 0.06m (anchors pendulumPivot cleanly)
  placeTonePart(
    stoneParts,
    buildRawSweptRib(
      [
        [-0.76, 2.74, 0.06],
        [0, 2.77, 0.06],
        [0.76, 2.74, 0.06],
      ],
      [0.042, 0.048, 0.042],
      [0.045, 0.052, 0.045],
      { refAxis: [0, 0, 1] },
    ),
    TONE.forgedSilver,
  );

  // 3. Upper Clock-Chamber Stage (y = 2.96..4.06m; flat front face at z = +0.51m)
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(1.42, 1.08, 1.02, 0.16, { topTaperX: 0.86, topTaperZ: 0.9 }),
    TONE.graniteMid,
    0,
    2.96,
    0,
  );
  // Upper sculpted granite & silver eaves collar at y = 4.00..4.12m
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 3.98, rx: 0.82 },
        { y: 4.06, rx: 0.92 },
        { y: 4.14, rx: 0.78 },
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.granitePale,
  );

  // Frosted Silver Octagonal Dial Bezel & 12 Ice-Shard Hour Markers (y = 3.45m, z = +0.54m)
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.415, 0.04, 8, 8, 0.58),
    TONE.forgedSilver,
    0,
    3.45,
    0.542,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.375, 0.018, 6, 16, 0.65),
    TONE.glacialSapphire,
    0,
    3.45,
    0.546,
    Math.PI * 0.5,
    0,
    0,
  );
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * TAU;
    const isCard = h % 3 === 0;
    const tLen = isCard ? 0.082 : 0.056;
    const tW = isCard ? 0.03 : 0.018;
    const rMid = 0.325;
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(tW, tLen, 0.02, 0.005),
      isCard ? TONE.frostCrystal : TONE.forgedSilver,
      Math.sin(a) * rMid,
      3.45 + Math.cos(a) * rMid - Math.cos(a) * tLen * 0.5,
      0.546,
      0,
      0,
      -a,
    );
  }
  // Central silver dial spindle boss (z = 0.53..0.655m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.044 },
        { y: 0.098, rx: 0.024 },
        { y: 0.118, rx: 0.008 },
      ],
      8,
    ),
    TONE.forgedSilver,
    0,
    3.45,
    0.536,
    Math.PI * 0.5,
    0,
    0,
  );

  // 4. Crystalline Hexagonal Crown Spire (y = 4.08..5.15m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 4.1, rx: 0.68 },
        { y: 4.42, rx: 0.42 },
        { y: 4.78, rx: 0.18 },
        { y: 5.04, rx: 0.055 },
        { y: 5.15, rx: 0.004 },
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.deepSapphireIce,
  );
  // 6 Soaring Faceted Sapphire-Ice & Silver Crown Spire Ribs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hexOffset;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        [
          [sx * 0.78, 4.06, cz * 0.78],
          [sx * 0.54, 4.42, cz * 0.54],
          [sx * 0.26, 4.78, cz * 0.26],
          [sx * 0.04, 5.12, cz * 0.04],
        ],
        [0.052, 0.044, 0.032, 0.018],
        [0.064, 0.052, 0.036, 0.018],
      ),
      i % 2 === 0 ? TONE.frostCrystal : TONE.forgedSilver,
    );
    // Crown corner crystal pinnacles
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.085, 0.075, 0.52, 6, {
        leanX: sx * 0.08,
        leanZ: cz * 0.08,
      }),
      TONE.glacialSapphire,
      sx * 0.82,
      4.02,
      cz * 0.82,
    );
  }

  // 5. Articulated Swinging Pendulum (centered at fulcrum (0,0,0), rod length 1.65m, bob at y = -1.65m)
  const pendSolidParts: THREE.BufferGeometry[] = [];
  const pendGlowParts: THREE.BufferGeometry[] = [];

  // Fulcrum silver collar & scroll yoke at (0,0,0)
  placeTonePart(
    pendSolidParts,
    buildRawTurnedLoft(
      [
        { y: -0.055, rx: 0.068 },
        { y: 0.0, rx: 0.084 },
        { y: 0.055, rx: 0.068 },
      ],
      8,
    ),
    TONE.forgedSilver,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Tapered fluted forged-silver pendulum rod (y = 0..-1.46m)
  placeTonePart(
    pendSolidParts,
    buildRawTurnedLoft(
      [
        { y: -1.46, rx: 0.022, fluteAmp: 0.08 },
        { y: -0.78, rx: 0.026, fluteAmp: 0.08 },
        { y: -0.04, rx: 0.032, fluteAmp: 0.06 },
      ],
      8,
      { fluteLobes: 4 },
    ),
    TONE.forgedSilver,
  );
  // Decorative silver rod collar rings
  for (const ry of [-0.45, -0.98, -1.42]) {
    placeTonePart(
      pendSolidParts,
      buildRawFacetedRing(0.038, 0.012, 6, 10, 0.9),
      TONE.forgedSilver,
      0,
      ry,
      0,
    );
  }
  // Heavy Faceted Royal-Sapphire Crystal Pendulum Bob centered at y = -1.65m (radius 0.13m, height 0.42m)
  placeTonePart(
    pendSolidParts,
    buildRawFacetedGem(0.13, 0.21, 0.21, 6, 0),
    TONE.glacialSapphire,
    0,
    -1.65,
    0,
  );
  // Hammered-silver equatorial & meridian clasp bands embracing the sapphire bob
  placeTonePart(
    pendSolidParts,
    buildRawFacetedRing(0.136, 0.018, 6, 12, 0.9),
    TONE.forgedSilver,
    0,
    -1.65,
    0,
  );
  placeTonePart(
    pendSolidParts,
    buildRawFacetedRing(0.145, 0.014, 6, 12, 0.72),
    TONE.forgedSilver,
    0,
    -1.65,
    0,
    Math.PI * 0.5,
    0,
    0,
    1.0,
    1.32,
    1.0,
  );
  // Subtle glowing cryo-core inner bevel strip on front/back of sapphire bob
  placeLuminousPart(
    pendGlowParts,
    buildRawFacetedGem(0.068, 0.13, 0.13, 6, 0),
    [0.52, 0.86, 0.9],
    [0.14, 0.46, 0.78],
    0,
    -1.65,
    0.088,
    0,
    0,
    0,
    0.9,
    0.9,
    0.42,
  );
  placeLuminousPart(
    pendGlowParts,
    buildRawFacetedGem(0.068, 0.13, 0.13, 6, 0),
    [0.52, 0.86, 0.9],
    [0.14, 0.46, 0.78],
    0,
    -1.65,
    -0.088,
    0,
    0,
    0,
    0.9,
    0.9,
    0.42,
  );

  // 6. Forged-Silver Clock Hands (centered at local (0,0,0), pointing +Y)
  const hourHand = buildRawClockHandGeo(0.22, 0.05, 0.032, 0.013, TONE.forgedSilver, TONE.frostCrystal);
  const minuteHand = buildRawClockHandGeo(0.32, 0.065, 0.022, 0.011, TONE.forgedSilver, TONE.frostCrystal);
  const dialDisc = buildUvClockDialDisc(0.385, 16, 5);

  // 7. Soft Cryo-Cyan Chime Mist Ribbons curling from pendulum arch & crown spire
  const mistParts: THREE.BufferGeometry[] = [];
  // 2 soft mist ribbons curling gently along the upper pendulum arch shoulders (clear of swinging bob)
  for (const sDir of [-1, 1]) {
    const archMistPts: [number, number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const a = lerp(0.15, 1.35, t);
      archMistPts.push([
        sDir * (0.64 + Math.sin(a) * 0.24),
        lerp(2.78, 1.88, t),
        0.44 + Math.cos(a * 1.4) * 0.12,
      ]);
    }
    mistParts.push(buildUvFlowRibbon(archMistPts, 0.14, true));
  }
  // 3 graceful spiraling cryo-mist veils around the upper crystalline crown spire (y = 3.96..4.86m)
  for (let i = 0; i < 3; i++) {
    const baseA = (i / 3) * TAU + 0.4;
    const crownPts: [number, number, number][] = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const a = baseA + t * 1.85;
      const r = lerp(0.84, 0.34, t);
      crownPts.push([Math.sin(a) * r, lerp(3.96, 4.86, t), Math.cos(a) * r]);
    }
    mistParts.push(buildUvFlowRibbon(crownPts, 0.16, true));
  }

  return {
    towerStone: mergeSculptedGeos(stoneParts, true, true),
    pendulumSolid: mergeSculptedGeos(pendSolidParts, true, false),
    pendulumGlow: mergeSculptedGeos(pendGlowParts, true, false),
    dialDisc,
    hourHand,
    minuteHand,
    cryoMist: mergeUvEffectGeos(mistParts),
  };
}

function instantiateGlacialPendulumRig(
  geos: GlacialPendulumGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): GlacialPendulumRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_pendulum_root`;
  root.rotation.order = 'YXZ';

  const stoneMesh = new THREE.Mesh(geos.towerStone, solidMat);
  stoneMesh.name = `${prefix}_glacial_stone_mesh`;
  root.add(stoneMesh);

  // Articulated Swinging Pendulum Pivot at (0, 2.74, 0.06)
  const pendulumPivot = new THREE.Group();
  pendulumPivot.name = `${prefix}_glacial_pendulumPivot`;
  pendulumPivot.rotation.order = 'YXZ';
  pendulumPivot.position.set(0, 2.74, 0.06);

  const pendSolidMesh = new THREE.Mesh(geos.pendulumSolid, solidMat);
  pendSolidMesh.name = `${prefix}_glacial_pendulum_solid_mesh`;
  pendulumPivot.add(pendSolidMesh);

  const bobGlowMat = createLuminousMat(
    `${prefix}_glacial_bob_glow_mat`,
    0.45,
    1.18,
    1.56,
    GLACIAL_BOB_CORE_MAX_HDR,
    matsOut,
  );
  const pendGlowMesh = new THREE.Mesh(geos.pendulumGlow, bobGlowMat);
  pendGlowMesh.name = `${prefix}_glacial_pendulum_glow_mesh`;
  pendulumPivot.add(pendGlowMesh);
  root.add(pendulumPivot);

  // Frosted Silver-Cyan Dial at y = 3.45m, z = +0.54m
  const dialMat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TOWER_UV_NORMAL_VERT,
    fragmentShader: GLACIAL_DIAL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uChime: { value: 0 },
      uDeepFrost: { value: makeClampedColor(0.14, 0.28, 0.48, GLACIAL_DIAL_MAX_HDR) },
      uGlacialCyan: { value: makeClampedColor(0.36, 0.88, 1.24, GLACIAL_DIAL_MAX_HDR) },
      uIceGlint: { value: makeClampedColor(1.12, 1.56, 1.74, GLACIAL_DIAL_MAX_HDR) },
    },
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    transparent: false,
    depthWrite: true,
    toneMapped: false,
  });
  dialMat.name = `${prefix}_glacial_dial_mat`;
  matsOut.push(dialMat);

  const dialMesh = new THREE.Mesh(geos.dialDisc, dialMat);
  dialMesh.name = `${prefix}_glacial_dial_mesh`;
  dialMesh.position.set(0, 3.45, 0.54);
  root.add(dialMesh);

  // Rotating Silver Clock Hands (hour at z = +0.590m, minute at z = +0.625m -> >= 5cm clear from dial!)
  const frostHourHandPivot = new THREE.Group();
  frostHourHandPivot.name = `${prefix}_glacial_frostHourHandPivot`;
  frostHourHandPivot.rotation.order = 'YXZ';
  frostHourHandPivot.position.set(0, 3.45, 0.59);
  const frostHourMesh = new THREE.Mesh(geos.hourHand, solidMat);
  frostHourMesh.name = `${prefix}_glacial_hour_hand_mesh`;
  frostHourHandPivot.add(frostHourMesh);
  root.add(frostHourHandPivot);

  const frostHandPivot = new THREE.Group();
  frostHandPivot.name = `${prefix}_glacial_frostHandPivot`;
  frostHandPivot.rotation.order = 'YXZ';
  frostHandPivot.position.set(0, 3.45, 0.625);
  const frostMinMesh = new THREE.Mesh(geos.minuteHand, solidMat);
  frostMinMesh.name = `${prefix}_glacial_minute_hand_mesh`;
  frostHandPivot.add(frostMinMesh);
  root.add(frostHandPivot);

  // Cryo-Cyan Chime Mist
  const cryoMistMat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TOWER_UV_NORMAL_VERT,
    fragmentShader: CRYO_CHIME_MIST_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uChime: { value: 0 },
      uSapphireMist: { value: makeClampedColor(0.24, 0.72, 1.24, GLACIAL_MIST_MAX_HDR) },
      uCyanVeil: { value: makeClampedColor(0.86, 1.48, 1.74, GLACIAL_MIST_MAX_HDR) },
    },
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  cryoMistMat.name = `${prefix}_glacial_cryo_mist_mat`;
  matsOut.push(cryoMistMat);

  const cryoMistMesh = new THREE.Mesh(geos.cryoMist, cryoMistMat);
  cryoMistMesh.name = `${prefix}_glacial_cryoMistMesh`;
  root.add(cryoMistMesh);

  return {
    root,
    pendulumPivot,
    frostHourHandPivot,
    frostHandPivot,
    bobGlowMat,
    dialMat,
    cryoMistMat,
    cryoMistMesh,
  };
}

function animateGlacialPendulumRig(
  rig: GlacialPendulumRig,
  time: number,
  chimeFactor: number,
  phase: number,
): void {
  const k = clamp(chimeFactor, 0, 1);

  // Swinging royal-sapphire pendulum: graceful +-0.12 rad dormant -> bold +-0.28 rad chiming
  const swingAmp = lerp(0.12, 0.28, k);
  const swingFreq = lerp(1.55, 2.2, k);
  const swingAngle = Math.sin(time * swingFreq + phase) * swingAmp;
  rig.pendulumPivot.rotation.set(0, 0, swingAngle);

  // Cryo bob inner glint intensifies gently when chiming (clamped <= 1.74 HDR)
  const bobGlow = lerp(0.75, 1.12, k) + Math.sin(time * 2.6 + phase) * 0.06;
  setClampedRGB(
    rig.bobGlowMat.color,
    0.45 * bobGlow,
    1.18 * bobGlow,
    1.56 * bobGlow,
    GLACIAL_BOB_CORE_MAX_HDR,
  );

  // Frosted silver clock hands
  const speed = 1.0 + k * 1.35;
  const minA = (time * 0.38 * speed + phase * 1.1 + 0.8) % TAU;
  const hrA = (time * 0.05 * speed + phase * 0.6 + 2.1) % TAU;
  rig.frostHandPivot.rotation.set(0, 0, -minA);
  rig.frostHourHandPivot.rotation.set(0, 0, -hrA);

  rig.dialMat.uniforms.uTime.value = time;
  rig.dialMat.uniforms.uChime.value = k;
  rig.cryoMistMat.uniforms.uTime.value = time;
  rig.cryoMistMat.uniforms.uChime.value = k;
}

// ============================================================================
// 10. Tower 3: Tempest Gearwork Belfry (`tempest_gearwork_belfry`)
// ============================================================================

const TEMPEST_CHIME_TUBE_COUNT = 8;

interface TempestGearworkGeos {
  bastionStone: THREE.BufferGeometry;
  cogMain: THREE.BufferGeometry;
  cogUpper: THREE.BufferGeometry;
  cogSide: THREE.BufferGeometry;
  chimeTubeLong: THREE.BufferGeometry;
  chimeTubeShort: THREE.BufferGeometry;
  stormFinialGlow: THREE.BufferGeometry;
  stormArcs: THREE.BufferGeometry;
}

interface TempestGearworkRig {
  root: THREE.Group;
  cogPivotMain: THREE.Group;
  cogPivotUpper: THREE.Group;
  cogPivotSide: THREE.Group;
  chimeTubesPivot: THREE.Group;
  chimeTubePivots: THREE.Group[];
  finialGlowMat: THREE.MeshBasicMaterial;
  stormArcsMat: THREE.ShaderMaterial;
  stormArcsMesh: THREE.Mesh;
}

function buildTempestGearworkGeos(): TempestGearworkGeos {
  const stoneParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. Stepped Octagonal Storm-Slate Plinth & Copper Bands (y = 0.00..0.68m, R = 1.42m, minY = 0.0000)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.42 },
        { y: 0.16, rx: 1.38 },
        { y: 0.24, rx: 1.28 },
        { y: 0.48, rx: 1.2 },
        { y: 0.62, rx: 1.12 },
        { y: 0.68, rx: 1.06 },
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
  // Riveted bronze & verdigris plinth straps + 8 corner copper rivet-bollards
  placeTonePart(
    stoneParts,
    buildRawHollowRevolve(
      [
        [1.24, 0.34],
        [1.28, 0.38],
        [1.28, 0.44],
        [1.22, 0.46],
        [1.18, 0.34],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.rivetedCopper,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.12 },
          { y: 0.56, rx: 0.09 },
          { y: 0.68, rx: 0.11 },
          { y: 0.74, rx: 0.06 },
        ],
        6,
      ),
      i % 2 === 0 ? TONE.verdigrisCopper : TONE.darkBrass,
      Math.sin(a) * 1.22,
      0.0,
      Math.cos(a) * 1.22,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // 2. Open-Arched Clockwork Bastion (y = 0.68..3.56m)
  //    4 heavy diagonal storm-slate corner piers leaving a wide open front/back/side clockwork bay
  for (let c = 0; c < 4; c++) {
    const ca = Math.PI / 4 + (c * Math.PI) / 2;
    const px = Math.sin(ca) * 0.96;
    const pz = Math.cos(ca) * 0.96;
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 0.66, rx: 0.24 },
          { y: 0.84, rx: 0.2 },
          { y: 3.36, rx: 0.18 },
          { y: 3.56, rx: 0.22 },
        ],
        8,
        { angleOffset: octOffset },
      ),
      TONE.stormSlateMid,
      px,
      0,
      pz,
    );
    // Riveted copper & verdigris tension bands around each pier
    for (const [by, tone] of [
      [1.22, TONE.rivetedCopper],
      [2.05, TONE.verdigrisCopper],
      [2.88, TONE.rivetedCopper],
    ] as const) {
      placeTonePart(
        stoneParts,
        buildRawTurnedLoft(
          [
            { y: by - 0.06, rx: 0.225 },
            { y: by, rx: 0.24 },
            { y: by + 0.06, rx: 0.225 },
          ],
          8,
          { angleOffset: octOffset },
        ),
        tone,
        px,
        0,
        pz,
      );
    }
  }

  // Central Recessed Dark-Slate Clockwork Spine Column (z = -0.14m -> > 40cm behind cogwheels!)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.66, rx: 0.32 },
        { y: 1.85, rx: 0.26 },
        { y: 3.56, rx: 0.28 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.stormSlateDark,
    0,
    0,
    -0.16,
  );
  // 3 Sculpted Brass Axle Mounting Struts extending from spine to the 3 cogwheel centers
  //   Main: (0, 1.85, 0.325), Upper: (0.44, 2.48, 0.398), Side: (-0.46, 1.38, 0.398)
  placeTonePart(
    stoneParts,
    buildRawSweptRib(
      [
        [0, 1.85, -0.14],
        [0, 1.85, 0.33],
      ],
      [0.048, 0.042],
      [0.048, 0.042],
      { refAxis: [1, 0, 0] },
    ),
    TONE.darkBrass,
  );
  placeTonePart(
    stoneParts,
    buildRawSweptRib(
      [
        [0.14, 2.48, -0.12],
        [0.44, 2.48, 0.14],
        [0.44, 2.48, 0.4],
      ],
      [0.036, 0.036, 0.034],
      [0.036, 0.036, 0.034],
      { refAxis: [0, 1, 0] },
    ),
    TONE.darkBrass,
  );
  placeTonePart(
    stoneParts,
    buildRawSweptRib(
      [
        [-0.14, 1.38, -0.12],
        [-0.46, 1.38, 0.14],
        [-0.46, 1.38, 0.4],
      ],
      [0.034, 0.034, 0.032],
      [0.034, 0.034, 0.032],
      { refAxis: [0, 1, 0] },
    ),
    TONE.darkBrass,
  );

  // 4 Pointed Bronze-Trimmed Clockwork Chamber Arches on +-Z, +-X faces
  for (let s = 0; s < 4; s++) {
    const yaw = (s * Math.PI) / 2;
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        [
          [-0.68, 2.84, 0.68],
          [-0.46, 3.18, 0.68],
          [0.0, 3.38, 0.68],
          [0.46, 3.18, 0.68],
          [0.68, 2.84, 0.68],
        ],
        [0.068, 0.064, 0.074, 0.064, 0.068],
        [0.072, 0.068, 0.078, 0.068, 0.072],
        { refAxis: [0, 0, 1] },
      ),
      TONE.darkBrass,
      0,
      0,
      0,
      0,
      yaw,
      0,
    );
  }
  // Rear (-Z) Decorative Riveted Brass Escapement Medallion so back view looks detailed
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.36, 0.042, 8, 16, 0.62),
    TONE.beveledBrass,
    0,
    2.02,
    -0.52,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedGem(0.14, 0.06, 0.06, 8),
    TONE.verdigrisCopper,
    0,
    2.02,
    -0.53,
    Math.PI * 0.5,
    0,
    0,
  );

  // 3. Cantilevered Octagonal Eaves (y = 3.50..3.90m, R = 1.24m) & Belfry Lantern Drum (y = 3.90..4.36m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 3.48, rx: 0.96 },
        { y: 3.58, rx: 1.24 },
        { y: 3.74, rx: 1.18 },
        { y: 3.88, rx: 0.86 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.verdigrisCopper,
  );
  // Riveted bronze eaves fascia ring (y = 3.58m)
  placeTonePart(
    stoneParts,
    buildRawHollowRevolve(
      [
        [1.22, 3.54],
        [1.27, 3.58],
        [1.24, 3.64],
        [1.14, 3.64],
        [1.14, 3.54],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.rivetedCopper,
  );
  // 8 Curved Bronze Corbel Brackets supporting the cantilevered eaves
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        [
          [sx * 0.82, 3.16, cz * 0.82],
          [sx * 0.96, 3.38, cz * 0.96],
          [sx * 1.16, 3.55, cz * 1.16],
        ],
        [0.036, 0.038, 0.042],
        [0.044, 0.046, 0.048],
      ),
      TONE.darkBrass,
    );
  }
  // Upper Octagonal Lantern Drum (y = 3.86..4.36m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 3.86, rx: 0.72 },
        { y: 4.24, rx: 0.62 },
        { y: 4.34, rx: 0.68 },
        { y: 4.38, rx: 0.56 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.stormSlateMid,
  );
  // Copper lantern cresting ring
  placeTonePart(
    stoneParts,
    buildRawHollowRevolve(
      [
        [0.68, 4.3],
        [0.72, 4.36],
        [0.62, 4.4],
        [0.54, 4.38],
        [0.54, 4.3],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.beveledBrass,
  );

  // 4. Helical Copper-Bronze Storm Coil Spire (y = 4.36..5.20m)
  // Central tapered bronze lightning-rod mast
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 4.36, rx: 0.14 },
        { y: 4.56, rx: 0.088 },
        { y: 4.98, rx: 0.042 },
        { y: 5.2, rx: 0.012 },
      ],
      8,
    ),
    TONE.darkBrass,
  );
  // Sculpted 3.5-turn helical riveted-copper storm coil winding around mast (y = 4.42..5.04m)
  const coilPts: [number, number, number][] = [];
  const coilRads: number[] = [];
  const coilSegs = 42;
  for (let i = 0; i <= coilSegs; i++) {
    const t = i / coilSegs;
    const a = t * TAU * 3.5;
    const rad = lerp(0.36, 0.12, t);
    coilPts.push([Math.sin(a) * rad, lerp(4.42, 5.04, t), Math.cos(a) * rad]);
    coilRads.push(lerp(0.032, 0.018, t));
  }
  placeTonePart(stoneParts, buildRawCurvedTube(coilPts, coilRads, 7, true), TONE.rivetedCopper);

  // 4 Brass Capacitor Insulator Fins around coil base
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.065, 0.042, 0.34, 5, {
        leanX: Math.sin(a) * 0.12,
        leanZ: Math.cos(a) * 0.12,
      }),
      TONE.beveledBrass,
      Math.sin(a) * 0.42,
      4.36,
      Math.cos(a) * 0.42,
    );
  }

  // Luminous Cobalt-Gold Storm Finial Orb at y = 5.12m (peak <= 5.20m)
  const finialGlowParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    finialGlowParts,
    buildRawFacetedGem(0.082, 0.082, 0.082, 8),
    [0.52, 0.84, 0.9],
    [0.16, 0.48, 0.86],
    0,
    5.12,
    0,
  );

  // 5. Three Counter-Rotating Meshing Beveled Brass Cogwheels (centered at local (0,0,0)!)
  const cogMain = buildRawCogwheelGeo(0.44, 0.068, 0.042, 12, TONE.beveledBrass, TONE.darkBrass, 6);
  const cogUpper = buildRawCogwheelGeo(0.3, 0.062, 0.038, 8, TONE.beveledBrass, TONE.rivetedCopper, 4);
  const cogSide = buildRawCogwheelGeo(0.26, 0.058, 0.038, 8, TONE.verdigrisCopper, TONE.beveledBrass, 4);

  // 6. Hanging Resonance Wind-Chime Tubes (centered at top suspension eyelet (0,0,0), hanging down -Y)
  const buildTube = (len: number, tubeTone: MatTone): THREE.BufferGeometry => {
    const tParts: THREE.BufferGeometry[] = [];
    // Top bronze suspension ring & hanger cord
    placeTonePart(
      tParts,
      buildRawFacetedRing(0.022, 0.007, 5, 8, 1.0),
      TONE.beveledBrass,
      0,
      -0.015,
      0,
      Math.PI * 0.5,
      0,
      0,
    );
    placeTonePart(
      tParts,
      buildRawTurnedLoft(
        [
          { y: -0.1, rx: 0.008 },
          { y: -0.02, rx: 0.008 },
        ],
        6,
      ),
      TONE.darkBrass,
    );
    // Fluted tapered resonance wind-chime tube
    placeTonePart(
      tParts,
      buildRawTurnedLoft(
        [
          { y: -len, rx: 0.034 },
          { y: -len + 0.03, rx: 0.038 },
          { y: -0.12, rx: 0.034 },
          { y: -0.09, rx: 0.024 },
        ],
        8,
      ),
      tubeTone,
    );
    // Brass resonance collar ring near bottom lip
    placeTonePart(
      tParts,
      buildRawFacetedRing(0.039, 0.009, 5, 10, 0.9),
      TONE.beveledBrass,
      0,
      -len + 0.06,
      0,
    );
    return mergeSculptedGeos(tParts, true, false);
  };
  const chimeTubeLong = buildTube(0.76, TONE.beveledBrass);
  const chimeTubeShort = buildTube(0.58, TONE.verdigrisCopper);

  // 7. Smooth Curved Cobalt-Gold Storm Plasma Arcs spiraling around storm coil (y = 4.44..5.14m)
  const arcParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const startA = (i / 3) * TAU;
    const pts: [number, number, number][] = [];
    for (let s = 0; s <= 14; s++) {
      const t = s / 14;
      const a = startA + t * TAU * 1.15;
      const r = lerp(0.42, 0.16, t) + Math.sin(t * Math.PI) * 0.06;
      pts.push([Math.sin(a) * r, lerp(4.44, 5.14, t), Math.cos(a) * r]);
    }
    arcParts.push(buildUvFlowRibbon(pts, 0.085, true));
  }

  return {
    bastionStone: mergeSculptedGeos(stoneParts, true, true),
    cogMain,
    cogUpper,
    cogSide,
    chimeTubeLong,
    chimeTubeShort,
    stormFinialGlow: mergeSculptedGeos(finialGlowParts, true, false),
    stormArcs: mergeUvEffectGeos(arcParts),
  };
}

function instantiateTempestGearworkRig(
  geos: TempestGearworkGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): TempestGearworkRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_gearwork_root`;
  root.rotation.order = 'YXZ';

  const stoneMesh = new THREE.Mesh(geos.bastionStone, solidMat);
  stoneMesh.name = `${prefix}_tempest_bastion_mesh`;
  root.add(stoneMesh);

  // 3 Meshing Counter-Rotating Cogwheels (all centered at local (0,0,0), >= 3.3cm axial clearance!)
  const cogPivotMain = new THREE.Group();
  cogPivotMain.name = `${prefix}_tempest_cogPivotMain`;
  cogPivotMain.rotation.order = 'YXZ';
  cogPivotMain.position.set(0, 1.85, 0.325);
  const cogMainMesh = new THREE.Mesh(geos.cogMain, solidMat);
  cogMainMesh.name = `${prefix}_tempest_cog_main_mesh`;
  cogPivotMain.add(cogMainMesh);
  root.add(cogPivotMain);

  const cogPivotUpper = new THREE.Group();
  cogPivotUpper.name = `${prefix}_tempest_cogPivotUpper`;
  cogPivotUpper.rotation.order = 'YXZ';
  cogPivotUpper.position.set(0.44, 2.48, 0.398);
  const cogUpperMesh = new THREE.Mesh(geos.cogUpper, solidMat);
  cogUpperMesh.name = `${prefix}_tempest_cog_upper_mesh`;
  cogPivotUpper.add(cogUpperMesh);
  root.add(cogPivotUpper);

  const cogPivotSide = new THREE.Group();
  cogPivotSide.name = `${prefix}_tempest_cogPivotSide`;
  cogPivotSide.rotation.order = 'YXZ';
  cogPivotSide.position.set(-0.46, 1.38, 0.398);
  const cogSideMesh = new THREE.Mesh(geos.cogSide, solidMat);
  cogSideMesh.name = `${prefix}_tempest_cog_side_mesh`;
  cogPivotSide.add(cogSideMesh);
  root.add(cogPivotSide);

  // Hanging Wind-Chime Tubes Ring suspended beneath cantilevered eaves (y = 3.56m, R = 1.06m)
  const chimeTubesPivot = new THREE.Group();
  chimeTubesPivot.name = `${prefix}_tempest_chimeTubesPivot`;
  chimeTubesPivot.rotation.order = 'YXZ';
  chimeTubesPivot.position.set(0, 3.56, 0);

  const chimeTubePivots: THREE.Group[] = [];
  for (let i = 0; i < TEMPEST_CHIME_TUBE_COUNT; i++) {
    // Offset azimuths by half-step from the 8 eaves corbels (i*45° + 22.5°) so
    // wind-chime tubes hang freely between corbel brackets with zero intersection.
    const a = (i / TEMPEST_CHIME_TUBE_COUNT) * TAU;
    const tp = new THREE.Group();
    tp.name = `${prefix}_tempest_chime_tube_pivot_${i}`;
    tp.rotation.order = 'YXZ';
    tp.position.set(Math.sin(a) * 1.06, 0, Math.cos(a) * 1.06);
    const tubeGeo = i % 2 === 0 ? geos.chimeTubeLong : geos.chimeTubeShort;
    const tubeMesh = new THREE.Mesh(tubeGeo, solidMat);
    tubeMesh.name = `${prefix}_tempest_chime_tube_mesh_${i}`;
    tp.add(tubeMesh);
    chimeTubesPivot.add(tp);
    chimeTubePivots.push(tp);
  }
  root.add(chimeTubesPivot);

  // Storm Coil Finial Glow Orb & Smooth Curved Plasma Arcs
  const finialGlowMat = createLuminousMat(
    `${prefix}_tempest_finial_glow_mat`,
    0.58,
    1.28,
    1.72,
    TEMPEST_FINIAL_MAX_HDR,
    matsOut,
  );
  const finialGlowMesh = new THREE.Mesh(geos.stormFinialGlow, finialGlowMat);
  finialGlowMesh.name = `${prefix}_tempest_finial_glow_mesh`;
  root.add(finialGlowMesh);

  const stormArcsMat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TOWER_UV_NORMAL_VERT,
    fragmentShader: STORM_COIL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uChime: { value: 0 },
      uCobaltArc: { value: makeClampedColor(0.26, 0.78, 1.66, TEMPEST_COIL_MAX_HDR) },
      uGoldCore: { value: makeClampedColor(1.76, 1.44, 0.64, TEMPEST_COIL_MAX_HDR) },
    },
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  stormArcsMat.name = `${prefix}_tempest_storm_arcs_mat`;
  matsOut.push(stormArcsMat);

  const stormArcsMesh = new THREE.Mesh(geos.stormArcs, stormArcsMat);
  stormArcsMesh.name = `${prefix}_tempest_stormArcsMesh`;
  root.add(stormArcsMesh);

  return {
    root,
    cogPivotMain,
    cogPivotUpper,
    cogPivotSide,
    chimeTubesPivot,
    chimeTubePivots,
    finialGlowMat,
    stormArcsMat,
    stormArcsMesh,
  };
}

function animateTempestGearworkRig(
  rig: TempestGearworkRig,
  time: number,
  chimeFactor: number,
  phase: number,
): void {
  const k = clamp(chimeFactor, 0, 1);

  // Counter-rotating meshing brass cogwheels (exact 12:8 = -1.5x gear ratio!)
  const gearSpeed = lerp(0.45, 1.45, k);
  const mainRot = (time * gearSpeed + phase) % TAU;
  rig.cogPivotMain.rotation.set(0, 0, mainRot);
  rig.cogPivotUpper.rotation.set(0, 0, -(mainRot * 1.5) + 0.24);
  rig.cogPivotSide.rotation.set(0, 0, -(mainRot * 1.5) + 0.42);

  // Hanging wind-chime tubes swaying organically in sky-breeze
  const groupSway = lerp(0.015, 0.04, k);
  rig.chimeTubesPivot.rotation.set(
    Math.sin(time * 1.3 + phase) * groupSway,
    0,
    Math.cos(time * 1.1 + phase) * groupSway,
  );
  const tubeAmp = lerp(0.045, 0.16, k);
  for (let i = 0; i < rig.chimeTubePivots.length; i++) {
    const tp = rig.chimeTubePivots[i];
    const p = phase + i * 0.78;
    tp.rotation.set(
      Math.sin(time * (2.1 + k * 0.9) + p) * tubeAmp,
      0,
      Math.cos(time * (1.8 + k * 0.8) + p * 1.3) * tubeAmp * 0.85,
    );
  }

  // Storm coil finial pulse (clamped <= 1.74 HDR)
  const pulse = lerp(0.74, 1.06, k) + Math.sin(time * 3.4 + phase) * 0.08 * (0.4 + 0.6 * k);
  setClampedRGB(
    rig.finialGlowMat.color,
    0.58 * pulse,
    1.28 * pulse,
    1.72 * pulse,
    TEMPEST_FINIAL_MAX_HDR,
  );

  rig.stormArcsMat.uniforms.uTime.value = time;
  rig.stormArcsMat.uniforms.uChime.value = k;
}

// ============================================================================
// 11. Tower 4: Nightlord Hourglass Monolith (`nightlord_hourglass_monolith`)
// ============================================================================

interface NightlordHourglassGeos {
  monolithStone: THREE.BufferGeometry;
  meridianRing: THREE.BufferGeometry;
  hourglassVessel: THREE.BufferGeometry;
  ashStream: THREE.BufferGeometry;
  chimeWisps: THREE.BufferGeometry;
}

interface NightlordHourglassRig {
  root: THREE.Group;
  meridianRingPivot: THREE.Group;
  hourglassVesselMat: THREE.ShaderMaterial;
  ashStreamMat: THREE.ShaderMaterial;
  chimeWispMat: THREE.ShaderMaterial;
  hourglassVesselMesh: THREE.Mesh;
  ashStreamMesh: THREE.Mesh;
  chimeWispMesh: THREE.Mesh;
}

function buildNightlordHourglassGeos(): NightlordHourglassGeos {
  const stoneParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. 3-Tier Terraced Volcanic-Basalt Octagonal Plinth (y = 0.00..0.88m, R = 1.47m, minY = 0.0000)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.47 },
        { y: 0.24, rx: 1.44 },
        { y: 0.3, rx: 1.34 },
        { y: 0.56, rx: 1.3 },
        { y: 0.62, rx: 1.18 },
        { y: 0.84, rx: 1.14 },
        { y: 0.88, rx: 1.08 },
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
  // Inlaid Burnished-Gold Meridian Ticks & Amethyst Trim Collar on Plinth
  placeTonePart(
    stoneParts,
    buildRawHollowRevolve(
      [
        [1.2, 0.56],
        [1.24, 0.6],
        [1.18, 0.64],
        [1.12, 0.64],
        [1.12, 0.56],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.amethystMetal,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.052, 0.032, 0.24, 0.008),
      TONE.eclipseGold,
      Math.sin(a) * 1.12,
      0.56,
      Math.cos(a) * 1.12,
      0,
      a,
      0,
    );
  }

  // 2. Four Sweeping Inward-Curving Obsidian & Gold Corner Buttresses (y = 0.64..4.68m)
  //    R_center = 1.26m at waist (half-thickness 0.10m -> R_inner = 1.16m >= 1.08m!)
  for (let c = 0; c < 4; c++) {
    const ca = Math.PI / 4 + (c * Math.PI) / 2;
    const sx = Math.sin(ca);
    const cz = Math.cos(ca);
    const ribPts: [number, number, number][] = [
      [sx * 1.24, 0.64, cz * 1.24],
      [sx * 1.32, 1.56, cz * 1.32],
      [sx * 1.26, 2.5, cz * 1.26],
      [sx * 1.16, 3.48, cz * 1.16],
      [sx * 0.88, 4.24, cz * 0.88],
      [sx * 0.54, 4.66, cz * 0.54],
    ];
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        ribPts,
        [0.14, 0.12, 0.105, 0.095, 0.088, 0.074],
        [0.14, 0.115, 0.1, 0.095, 0.085, 0.072],
      ),
      TONE.obsidianPitch,
    );
    // Gold inlay spine ridge tracing the outer spine of each obsidian buttress
    const goldSpinePts: [number, number, number][] = ribPts.map(([px, py, pz]) => [
      px + sx * 0.085,
      py,
      pz + cz * 0.085,
    ]);
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        goldSpinePts,
        [0.032, 0.028, 0.026, 0.024, 0.022, 0.018],
        [0.032, 0.028, 0.026, 0.024, 0.022, 0.018],
      ),
      TONE.eclipseGold,
    );
    // Sharp obsidian crown shoulder fin jutting upward at y = 4.24m
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.085, 0.075, 0.58, 5, {
        leanX: sx * 0.16,
        leanZ: cz * 0.16,
      }),
      TONE.obsidianFacet,
      sx * 0.88,
      4.22,
      cz * 0.88,
    );
  }

  // 3. Spiked Obsidian & Gold Monolith Crown Cap (y = 4.46..5.10m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 4.46, rx: 0.72 },
        { y: 4.58, rx: 0.76 },
        { y: 4.74, rx: 0.54 },
        { y: 4.92, rx: 0.24 },
        { y: 5.1, rx: 0.008 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.obsidianPitch,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.62, 0.034, 6, 16, 0.8),
    TONE.eclipseGold,
    0,
    4.62,
    0,
  );

  // 4. Colossal Obsidian-Gold Hourglass Pedestal Collars (y = 0.88..1.20m & y = 3.80..4.12m, R = 0.72m)
  // Lower collar
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 0.88, rx: 0.78 },
        { y: 0.98, rx: 0.74 },
        { y: 1.12, rx: 0.72 },
        { y: 1.2, rx: 0.62 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.obsidianFacet,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.71, 0.032, 6, 16, 0.78),
    TONE.eclipseGold,
    0,
    1.14,
    0,
  );
  // Upper collar
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 3.8, rx: 0.62 },
        { y: 3.88, rx: 0.72 },
        { y: 4.02, rx: 0.74 },
        { y: 4.12, rx: 0.68 },
        { y: 4.48, rx: 0.34 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.obsidianFacet,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.71, 0.032, 6, 16, 0.78),
    TONE.eclipseGold,
    0,
    3.86,
    0,
  );

  // 4 Slender Vertical Obsidian-Gold Hourglass Framing Ribs (max R = 0.66m -> >= 18cm clear inside meridian ring!)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      stoneParts,
      buildRawSweptRib(
        [
          [sx * 0.66, 1.12, cz * 0.66],
          [sx * 0.67, 1.5, cz * 0.67],
          [sx * 0.44, 2.1, cz * 0.44],
          [sx * 0.145, 2.5, cz * 0.145],
          [sx * 0.44, 2.9, cz * 0.44],
          [sx * 0.67, 3.5, cz * 0.67],
          [sx * 0.66, 3.88, cz * 0.66],
        ],
        [0.026, 0.024, 0.022, 0.02, 0.022, 0.024, 0.026],
        [0.026, 0.024, 0.022, 0.02, 0.022, 0.024, 0.026],
      ),
      TONE.eclipseGold,
    );
  }
  // Waist gold pinch-collar around hourglass neck (y = 2.50m, R = 0.125m)
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.125, 0.024, 6, 16, 1.15),
    TONE.eclipseGold,
    0,
    2.5,
    0,
  );

  // 5. Sculpted Golden-Ash Sand Cones Inside the Hourglass Bulbs
  // Upper golden-ash sand funnel (y = 2.54..3.50m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 2.54, rx: 0.062 },
        { y: 2.74, rx: 0.21 },
        { y: 3.06, rx: 0.45 },
        { y: 3.38, rx: 0.56 },
        { y: 3.5, rx: 0.52 },
        { y: 3.44, rx: 0.06 },
      ],
      16,
    ),
    TONE.goldenAshSand,
  );
  // Lower golden-ash sand mound rising to catch the falling stream (y = 1.18..1.84m)
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: 1.18, rx: 0.54 },
        { y: 1.38, rx: 0.57 },
        { y: 1.56, rx: 0.42 },
        { y: 1.72, rx: 0.2 },
        { y: 1.84, rx: 0.036 },
      ],
      16,
    ),
    TONE.goldenAshSand,
  );

  // 6. Articulated Orbiting Dark-Sun Meridian Ring (centered at local (0,0,0), R = 0.88m, minorR = 0.036m!)
  const ringParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    ringParts,
    buildRawFacetedRing(0.88, 0.036, 8, 32, 0.85),
    TONE.obsidianFacet,
  );
  placeTonePart(
    ringParts,
    buildRawFacetedRing(0.88, 0.022, 6, 32, 1.45),
    TONE.eclipseGold,
  );
  // 8 Gilded Star-Nodes studded cleanly around the meridian ring (outer tip R <= 0.96m -> >= 20cm clear of buttresses!)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      ringParts,
      buildRawFacetedGem(0.044, 0.064, 0.064, 6),
      i % 2 === 0 ? TONE.eclipseGold : TONE.amethystMetal,
      sx * 0.88,
      0,
      cz * 0.88,
      0,
      a,
      0,
    );
  }

  // 7. Translucent Smoked Obsidian-Gold Hourglass Bulbs (`HOURGLASS_VESSEL_FRAG`)
  const hourglassVessel = buildUvRevolveShell(
    [
      { y: 1.16, r: 0.58 },
      { y: 1.42, r: 0.64 },
      { y: 1.84, r: 0.52 },
      { y: 2.24, r: 0.25 },
      { y: 2.5, r: 0.098 },
      { y: 2.76, r: 0.25 },
      { y: 3.16, r: 0.52 },
      { y: 3.58, r: 0.64 },
      { y: 3.84, r: 0.58 },
    ],
    16,
  );

  // 8. Animated Falling Golden Ash-Stream pouring through waist (y = 1.78..2.58m)
  const ashStream = buildUvRevolveShell(
    [
      { y: 1.78, r: 0.058 },
      { y: 1.98, r: 0.028 },
      { y: 2.24, r: 0.022 },
      { y: 2.48, r: 0.032 },
      { y: 2.58, r: 0.052 },
    ],
    12,
  );

  // 9. Restrained Violet-Gold Chime Wisps spiraling cleanly inside the obsidian frame (R = 0.98..1.05m)
  const wispParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const baseA = (i / 4) * TAU + 0.35;
    const pts: [number, number, number][] = [];
    for (let s = 0; s <= 16; s++) {
      const t = s / 16;
      const a = baseA + t * 2.1;
      const r = lerp(0.96, 1.04, Math.sin(t * Math.PI)) - t * 0.16;
      pts.push([Math.sin(a) * r, lerp(1.08, 4.26, t), Math.cos(a) * r]);
    }
    wispParts.push(buildUvFlowRibbon(pts, 0.095, true));
  }

  return {
    monolithStone: mergeSculptedGeos(stoneParts, true, true),
    meridianRing: mergeSculptedGeos(ringParts, true, false),
    hourglassVessel,
    ashStream,
    chimeWisps: mergeUvEffectGeos(wispParts),
  };
}

function instantiateNightlordHourglassRig(
  geos: NightlordHourglassGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): NightlordHourglassRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_hourglass_root`;
  root.rotation.order = 'YXZ';

  const stoneMesh = new THREE.Mesh(geos.monolithStone, solidMat);
  stoneMesh.name = `${prefix}_nightlord_monolith_mesh`;
  root.add(stoneMesh);

  // Orbiting Dark-Sun Meridian Ring at (0, 2.50, 0)
  const meridianRingPivot = new THREE.Group();
  meridianRingPivot.name = `${prefix}_nightlord_meridianRingPivot`;
  meridianRingPivot.rotation.order = 'YXZ';
  meridianRingPivot.position.set(0, 2.5, 0);
  const ringMesh = new THREE.Mesh(geos.meridianRing, solidMat);
  ringMesh.name = `${prefix}_nightlord_meridian_ring_mesh`;
  meridianRingPivot.add(ringMesh);
  root.add(meridianRingPivot);

  // Falling Golden Ash-Stream (rendered inside translucent vessel)
  const ashStreamMat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TOWER_UV_NORMAL_VERT,
    fragmentShader: ASH_STREAM_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uChime: { value: 0 },
      uDeepAmber: { value: makeClampedColor(0.92, 0.56, 0.14, NIGHTLORD_ASH_MAX_HDR) },
      uGoldenAsh: { value: makeClampedColor(1.56, 1.14, 0.38, NIGHTLORD_ASH_MAX_HDR) },
      uWhiteGoldCore: { value: makeClampedColor(1.78, 1.54, 0.88, NIGHTLORD_ASH_MAX_HDR) },
    },
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  ashStreamMat.name = `${prefix}_nightlord_ash_stream_mat`;
  matsOut.push(ashStreamMat);

  const ashStreamMesh = new THREE.Mesh(geos.ashStream, ashStreamMat);
  ashStreamMesh.name = `${prefix}_nightlord_ashStreamMesh`;
  ashStreamMesh.renderOrder = 1;
  root.add(ashStreamMesh);

  // Translucent Smoked Obsidian-Gold Hourglass Bulbs
  const hourglassVesselMat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TOWER_UV_NORMAL_VERT,
    fragmentShader: HOURGLASS_VESSEL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uChime: { value: 0 },
      uSmokedGlass: { value: makeClampedColor(0.14, 0.1, 0.2, NIGHTLORD_VESSEL_MAX_HDR) },
      uVioletSheen: { value: makeClampedColor(0.66, 0.36, 1.06, NIGHTLORD_VESSEL_MAX_HDR) },
      uGoldRim: { value: makeClampedColor(1.58, 1.18, 0.44, NIGHTLORD_VESSEL_MAX_HDR) },
    },
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  hourglassVesselMat.name = `${prefix}_nightlord_vessel_mat`;
  matsOut.push(hourglassVesselMat);

  const hourglassVesselMesh = new THREE.Mesh(geos.hourglassVessel, hourglassVesselMat);
  hourglassVesselMesh.name = `${prefix}_nightlord_hourglassVesselMesh`;
  hourglassVesselMesh.renderOrder = 2;
  root.add(hourglassVesselMesh);

  // Restrained Violet-Gold Chime Wisps
  const chimeWispMat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TOWER_UV_NORMAL_VERT,
    fragmentShader: NIGHTLORD_WISP_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uChime: { value: 0 },
      uDarkCore: { value: makeClampedColor(0.18, 0.08, 0.28, NIGHTLORD_WISP_MAX_HDR) },
      uVioletChime: { value: makeClampedColor(0.96, 0.44, 1.62, NIGHTLORD_WISP_MAX_HDR) },
      uGoldEdge: { value: makeClampedColor(1.78, 1.32, 0.5, NIGHTLORD_WISP_MAX_HDR) },
    },
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  chimeWispMat.name = `${prefix}_nightlord_chime_wisp_mat`;
  matsOut.push(chimeWispMat);

  const chimeWispMesh = new THREE.Mesh(geos.chimeWisps, chimeWispMat);
  chimeWispMesh.name = `${prefix}_nightlord_chimeWispMesh`;
  chimeWispMesh.renderOrder = 3;
  root.add(chimeWispMesh);

  return {
    root,
    meridianRingPivot,
    hourglassVesselMat,
    ashStreamMat,
    chimeWispMat,
    hourglassVesselMesh,
    ashStreamMesh,
    chimeWispMesh,
  };
}

function animateNightlordHourglassRig(
  rig: NightlordHourglassRig,
  time: number,
  chimeFactor: number,
  phase: number,
): void {
  const k = clamp(chimeFactor, 0, 1);

  // Orbiting Dark-Sun Meridian Ring: smooth precession + tilt around hourglass waist
  const spinSpeed = lerp(0.32, 1.15, k);
  const tiltAmp = lerp(0.18, 0.3, k);
  rig.meridianRingPivot.rotation.set(
    Math.sin(time * 0.72 + phase) * tiltAmp,
    (time * spinSpeed + phase) % TAU,
    Math.cos(time * 0.58 + phase * 0.7) * (tiltAmp * 0.78),
  );

  rig.hourglassVesselMat.uniforms.uTime.value = time;
  rig.hourglassVesselMat.uniforms.uChime.value = k;
  rig.ashStreamMat.uniforms.uTime.value = time;
  rig.ashStreamMat.uniforms.uChime.value = k;
  rig.chimeWispMat.uniforms.uTime.value = time;
  rig.chimeWispMat.uniforms.uChime.value = k;
}

// ============================================================================
// 12. Shared Geometry Cache Builder & Standalone Factory (`createClockTowerModel`)
// ============================================================================

interface AllClockTowerGeos {
  dawn: DawnHorologiumGeos;
  glacial: GlacialPendulumGeos;
  tempest: TempestGearworkGeos;
  nightlord: NightlordHourglassGeos;
  all: THREE.BufferGeometry[];
}

function buildAllClockTowerGeos(): AllClockTowerGeos {
  const dawn = buildDawnHorologiumGeos();
  const glacial = buildGlacialPendulumGeos();
  const tempest = buildTempestGearworkGeos();
  const nightlord = buildNightlordHourglassGeos();

  const all: THREE.BufferGeometry[] = [
    dawn.towerStone,
    dawn.dialDisc,
    dawn.hourHand,
    dawn.minuteHand,
    dawn.chimeBell,
    dawn.chimeAura,
    glacial.towerStone,
    glacial.pendulumSolid,
    glacial.pendulumGlow,
    glacial.dialDisc,
    glacial.hourHand,
    glacial.minuteHand,
    glacial.cryoMist,
    tempest.bastionStone,
    tempest.cogMain,
    tempest.cogUpper,
    tempest.cogSide,
    tempest.chimeTubeLong,
    tempest.chimeTubeShort,
    tempest.stormFinialGlow,
    tempest.stormArcs,
    nightlord.monolithStone,
    nightlord.meridianRing,
    nightlord.hourglassVessel,
    nightlord.ashStream,
    nightlord.chimeWisps,
  ];

  return { dawn, glacial, tempest, nightlord, all };
}

export function createClockTowerModel(kind: ClockTowerKind): ClockTowerModelHandle {
  const idx = resolveKindIndex(kind);
  const resolvedKind: ClockTowerKind = idx >= 0 ? CLOCK_TOWER_KINDS[idx] : 'dawn_horologium_tower';

  const group = new THREE.Group();
  group.name = `clock_tower_standalone_${resolvedKind}`;
  group.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(`clock_tower_standalone_${resolvedKind}_solid_mat`, materials);

  let disposed = false;
  let lastTime = 0;

  if (resolvedKind === 'dawn_horologium_tower') {
    const geos = buildDawnHorologiumGeos();
    geometries.push(
      geos.towerStone,
      geos.dialDisc,
      geos.hourHand,
      geos.minuteHand,
      geos.chimeBell,
      geos.chimeAura,
    );
    const rig = instantiateDawnHorologiumRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateDawnHorologiumRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, chimeFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeChime = Number.isFinite(chimeFactor) ? clamp(chimeFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateDawnHorologiumRig(rig, safeTime, safeChime, 0);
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

  if (resolvedKind === 'glacial_pendulum_spire') {
    const geos = buildGlacialPendulumGeos();
    geometries.push(
      geos.towerStone,
      geos.pendulumSolid,
      geos.pendulumGlow,
      geos.dialDisc,
      geos.hourHand,
      geos.minuteHand,
      geos.cryoMist,
    );
    const rig = instantiateGlacialPendulumRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateGlacialPendulumRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, chimeFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeChime = Number.isFinite(chimeFactor) ? clamp(chimeFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateGlacialPendulumRig(rig, safeTime, safeChime, 0);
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

  if (resolvedKind === 'tempest_gearwork_belfry') {
    const geos = buildTempestGearworkGeos();
    geometries.push(
      geos.bastionStone,
      geos.cogMain,
      geos.cogUpper,
      geos.cogSide,
      geos.chimeTubeLong,
      geos.chimeTubeShort,
      geos.stormFinialGlow,
      geos.stormArcs,
    );
    const rig = instantiateTempestGearworkRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestGearworkRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, chimeFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeChime = Number.isFinite(chimeFactor) ? clamp(chimeFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateTempestGearworkRig(rig, safeTime, safeChime, 0);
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

  // nightlord_hourglass_monolith
  const geos = buildNightlordHourglassGeos();
  geometries.push(
    geos.monolithStone,
    geos.meridianRing,
    geos.hourglassVessel,
    geos.ashStream,
    geos.chimeWisps,
  );
  const rig = instantiateNightlordHourglassRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordHourglassRig(rig, 0, 1.0, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, chimeFactor = 1.0): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeChime = Number.isFinite(chimeFactor) ? clamp(chimeFactor, 0, 1) : 1.0;
      lastTime = safeTime;
      animateNightlordHourglassRig(rig, safeTime, safeChime, 0);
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
// 13. Pooled Zero-Allocation Clock-Towers View (`ClockTowersView`)
// ============================================================================

interface PooledClockTowerSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  chimingFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  chimeFactor: number;
  root: THREE.Group;
  dawn: DawnHorologiumRig;
  glacial: GlacialPendulumRig;
  tempest: TempestGearworkRig;
  nightlord: NightlordHourglassRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class ClockTowersView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledClockTowerSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | ClockTowersViewOptions | null,
    opts?: ClockTowersViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: ClockTowersViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : CLOCK_TOWER_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : CLOCK_TOWER_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'ClockTowersViewRoot';
    this.group.rotation.order = 'YXZ';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllClockTowerGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'clock_towers_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `clock_tower_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.rotation.order = 'YXZ';
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const dawn = instantiateDawnHorologiumRig(
          geoSets.dawn,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const glacial = instantiateGlacialPendulumRig(
          geoSets.glacial,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestGearworkRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordHourglassRig(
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
          chimingFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          chimeFactor: 0,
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

  private resetSlot(slot: PooledClockTowerSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.chimingFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.chimeFactor = 0;
    slot.root.visible = false;
    slot.dawn.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlot(slot: PooledClockTowerSlot, entry: ClockTowerSlot, kindIdx: number): void {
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
    slot.chimingFlag = Boolean(entry.chiming || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.chimingFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.chimeFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.chimeFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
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
    slot.dawn.dialMat.uniforms.uPhase.value = phase;
    slot.dawn.chimeAuraMat.uniforms.uPhase.value = phase;
    slot.glacial.dialMat.uniforms.uPhase.value = phase;
    slot.glacial.cryoMistMat.uniforms.uPhase.value = phase;
    slot.tempest.stormArcsMat.uniforms.uPhase.value = phase;
    slot.nightlord.hourglassVesselMat.uniforms.uPhase.value = phase;
    slot.nightlord.ashStreamMat.uniforms.uPhase.value = phase;
    slot.nightlord.chimeWispMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledClockTowerSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.chimeFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateDawnHorologiumRig(slot.dawn, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialPendulumRig(slot.glacial, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestGearworkRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordHourglassRig(slot.nightlord, time, b, phase);
    }
  }

  setTower(entry: ClockTowerSlot): boolean {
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

  removeTower(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncTowers(
    entries: readonly ClockTowerSlot[],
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

  setTowerChiming(id: string, chiming: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.chimingFlag = Boolean(chiming);
    if (snap) {
      slot.chimeFactor = slot.chimingFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.chimingFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.chimeFactor !== targetBlend) {
        const diff = targetBlend - slot.chimeFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.chimeFactor = targetBlend;
        } else {
          slot.chimeFactor = clamp(slot.chimeFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getChimeFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].chimeFactor;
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
