// Sculpted 3D World Rest Camp Shrines (`CampShrinesView`):
// Renders four pooled, zero-allocation, sculpted, animated, and kindle-reactive world rest shrines
// across PeoplsCraft realms (front facing +Z, flush grounding minY = 0.000):
//   1. Hearth Bonfire Shrine (`hearth_bonfire_shrine`, Overworld Hearth & Trailheads, ~2.85m W x 2.80m H):
//      - Carved octagonal beveled fieldstone fire-ring (`minY = 0.000`) enclosing an open hearth pit,
//        glowing ember-ash bed (`EMBER_BED_FRAG`, NormalBlending, <= 1.74 HDR), criss-cross split
//        firewood billets, and a side stack of dry trailhead logs.
//      - Three curved tapered dark-iron tripod legs grounded cleanly outside the stone ring rising
//        to a riveted iron crown ring (`y = 1.92m`), framing an iconic coiled bronze-and-dark-steel
//        ritual bonfire sword plunged upright at a heroic 10 deg angle into the glowing hearth.
//      - Layered 3D sculpted multi-tongue bonfire flame (`BONFIRE_FLAME_FRAG`, NormalBlending,
//        <= 1.78 HDR) transitioning from deep crimson-orange core to incandescent amber-gold rim
//        tongues + 6 rising glowing hearth sparks (`hearthSparksPivot`).
//      - Adjacent grounded stone-footed forged-iron wayfarer lantern post (`x = +1.18m, z = -0.18m`)
//        suspending a gently swaying warm amber wayfarer lantern (`wayfarerLanternPivot`).
//   2. Frost Lantern Camp (`frost_lantern_camp`, Frostpeak Glacial Frontier, ~2.95m W x 2.65m H):
//      - Curved crescent beveled glacial-slate windbreak cairn wall (`z = -0.78m`, `minY = 0.000`)
//        capped with soft sculpted snow drifts (top-cap linear luma strictly <= 0.65), flanked by
//        3 grounded standing glacial rune-stones etched with glowing cyan-ice runes (<= 1.74 HDR).
//      - Hammered-silver tripod grounded on a frosted slate hearth pad (`x = -0.18m, z = +0.08m`)
//        suspending a faceted cryo-hearth crystal lantern (`cryoLanternPivot`, <= 1.76 HDR) with a
//        shimmering `CRYO_LANTERN_AURA_FRAG` halo and 6 orbiting frost motes (`frostMotesPivot`).
//      - Grounded A-frame pine-and-iron pack bench (`x = +0.92m, z = +0.26m, minY = 0.000`) draped
//        with a sculpted cream-and-taupe wolf-fur throw, rolled leather bedroll & strapped pack.
//   3. Sky Windchime Perch (`sky_windchime_perch`, Sky-Island Citadels, ~3.05m W x 3.45m H):
//      - Stepped crescent-arched alabaster-marble sanctuary plinth (`minY = 0.000`, top-cap linear
//        luma strictly <= 0.65) edged along the rear arc by sculpted curling marble cloud-scroll
//        balusters and antique-bronze rail moldings.
//      - Twin fluted marble-and-bronze sanctuary columns rising into an ornate curved gilt-bronze
//        windchime arch crowned by a solar-crescent crest finial (`y = 3.45m`).
//      - 5 articulated swinging fluted antique-bronze windchime tubes (`chimePivot_0..4`) across
//        the arch crossbar (`x = -0.68, -0.34, 0, +0.34, +0.68m`) with gilded wind-catchers.
//      - 4 vertex-animated silk prayer ribbons (`SILK_RIBBON_VERT` + `SILK_RIBBON_FRAG`, azure &
//        saffron-gold, NormalBlending, <= 1.80 HDR) rippling gracefully from the outer arch eaves.
//      - Open-rimmed gilded bronze sun-brazier bowl (`z = +0.46m, y = 0..1.12m`) filled with golden
//        dawn-fire embers, compact solar crown flame, and rising solar motes (`solarMotesPivot`).
//   4. Eclipse Remembrance Altar (`eclipse_remembrance_altar`, Abyssal / Hollow Crucible, ~2.90m W x 3.35m H):
//      - Two-tier stepped octagonal charcoal-basalt & antique-gold ritual hearth (`minY = 0.000`)
//        with a recessed glowing abyssal ash-hearth ring (`ECLIPSE_HEARTH_FRAG`, <= 1.76 HDR).
//      - Twin dramatic outward-then-inward sweeping black-obsidian & burnished-gold crescent
//        horn-pylons (`x = +-1.12m, y = 0..3.34m`) bound in proud golden collar bands with generous
//        radial air-gap around the central flame.
//      - Levitating coiled fractured-gold sword-spire (`remembrancePivot`, `y = 1.62m`) wreathed in
//        a dark-core + abyssal-amethyst & gold-rimmed Remembrance Flame (<= 1.78 HDR), orbited by
//        two counter-rotating beveled bone-gold ash rings (`ashRingOuterPivot` r=0.72m,
//        `ashRingInnerPivot` r=0.50m) and rising abyssal ember motes (`eclipseMotesPivot`).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, open-rimmed & swept geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`CAMP_SHRINES_MAX_HDR`) across colors, uniforms & GLSL outputs.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, and uniforms.
//   - Architectural vertex-baker (`bakeArchitecturalGeo` / `enforceTopCapLuminanceGuard`):
//     attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`, decodes sRGB->linear
//     (`Math.pow(c, 2.2)`), clamps all baked channels `<= CAMP_SHRINES_MAX_VERT_COLOR` (`0.90`),
//     and enforces linear luminance `<= 0.642` (`< 0.65`) for `ny > 0.5` (and all vertices on
//     rotating/tilting articulated architectural parts).
//   - Zero per-frame heap allocations inside `syncShrines`, `setShrine`, `removeShrine`, `update`, `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type CampShrineKind =
  | 'hearth_bonfire_shrine'
  | 'frost_lantern_camp'
  | 'sky_windchime_perch'
  | 'eclipse_remembrance_altar';

export const CAMP_SHRINES_MAX_HDR = 1.8;
export const CAMP_SHRINES_PROXIMITY_RADIUS = 9.0;
export const CAMP_SHRINES_DEFAULT_POOL_SIZE = 24;
export const CAMP_SHRINES_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const CAMP_SHRINES_MAX_VERT_COLOR = 0.9;

export const CAMP_SHRINE_KINDS: readonly CampShrineKind[] = [
  'hearth_bonfire_shrine',
  'frost_lantern_camp',
  'sky_windchime_perch',
  'eclipse_remembrance_altar',
] as const;

export interface CampShrineSpec {
  readonly kind: CampShrineKind;
  readonly label: string;
  readonly realmTheme: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly maxHdr: number;
}

export const CAMP_SHRINE_SPECS: Readonly<Record<CampShrineKind, CampShrineSpec>> = {
  hearth_bonfire_shrine: {
    kind: 'hearth_bonfire_shrine',
    label: 'Hearth Bonfire Shrine',
    realmTheme: 'Overworld Hearth & Trailheads',
    footprintRadius: 1.55,
    approxWidth: 2.85,
    approxHeight: 2.8,
    maxHdr: 1.78,
  },
  frost_lantern_camp: {
    kind: 'frost_lantern_camp',
    label: 'Frost Lantern Camp',
    realmTheme: 'Frostpeak Glacial Frontier',
    footprintRadius: 1.55,
    approxWidth: 2.95,
    approxHeight: 2.65,
    maxHdr: 1.76,
  },
  sky_windchime_perch: {
    kind: 'sky_windchime_perch',
    label: 'Sky Windchime Perch',
    realmTheme: 'Sky-Island Citadels',
    footprintRadius: 1.65,
    approxWidth: 3.05,
    approxHeight: 3.45,
    maxHdr: 1.76,
  },
  eclipse_remembrance_altar: {
    kind: 'eclipse_remembrance_altar',
    label: 'Eclipse Remembrance Altar',
    realmTheme: 'Abyssal / Hollow Crucible',
    footprintRadius: 1.6,
    approxWidth: 2.9,
    approxHeight: 3.35,
    maxHdr: 1.78,
  },
};

export interface CampShrineInstance {
  id: string;
  kind: CampShrineKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  kindled?: boolean;
  kindleProgress?: number; // optional 0..1 continuous intensity
  snapKindle?: boolean; // optional immediate snap for deterministic tests/audits
}

export interface CampShrinesViewOptions {
  maxShrines?: number; // default 24, clamped [0, 64]
}

// ============================================================================
// 2. Internal Constants & Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly <= 0.65
const SPARK_MOTE_COUNT = 6;
const CHIME_COUNT = 5;
const CHIME_X: readonly number[] = [-0.68, -0.34, 0.0, 0.34, 0.68];
const CHIME_LENGTHS: readonly number[] = [0.76, 0.94, 1.12, 0.94, 0.76];
const CHIME_FREQS: readonly number[] = [2.15, 1.82, 1.54, 1.88, 2.22];

const HEARTH_MAX_HDR = 1.78;
const FROST_MAX_HDR = 1.76;
const SKY_MAX_HDR = 1.76;
const ECLIPSE_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'hearth_bonfire_shrine':
      return 0;
    case 'frost_lantern_camp':
      return 1;
    case 'sky_windchime_perch':
      return 2;
    case 'eclipse_remembrance_altar':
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

function resolveTargetKindle(entry: CampShrineInstance): number {
  if (typeof entry.kindleProgress === 'number' && Number.isFinite(entry.kindleProgress)) {
    return clamp(entry.kindleProgress, 0, 1);
  }
  if (typeof entry.kindled === 'boolean') {
    return entry.kindled ? 1.0 : 0.0;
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
  // Hearth Bonfire Shrine
  hearthApron: { base: [0.22, 0.2, 0.19], rim: [0.42, 0.38, 0.34], ao: 0.36, spec: 0.12, rimStr: 0.36 },
  fieldstoneWarm: { base: [0.41, 0.37, 0.33], rim: [0.64, 0.58, 0.5], ao: 0.32, spec: 0.14, rimStr: 0.4 },
  fieldstoneGrey: { base: [0.34, 0.35, 0.37], rim: [0.56, 0.58, 0.62], ao: 0.32, spec: 0.14, rimStr: 0.42 },
  fieldstoneDark: { base: [0.27, 0.25, 0.26], rim: [0.48, 0.45, 0.46], ao: 0.36, spec: 0.14, rimStr: 0.38 },
  charredAsh: { base: [0.16, 0.14, 0.14], rim: [0.34, 0.26, 0.22], ao: 0.4, spec: 0.08, rimStr: 0.3 },
  firewoodBark: { base: [0.26, 0.17, 0.11], rim: [0.46, 0.32, 0.2], ao: 0.35, spec: 0.1, rimStr: 0.36 },
  firewoodHeart: { base: [0.49, 0.33, 0.18], rim: [0.7, 0.5, 0.3], ao: 0.28, spec: 0.12, rimStr: 0.36 },
  ironForged: { base: [0.17, 0.18, 0.22], rim: [0.46, 0.5, 0.58], ao: 0.26, spec: 0.42, rimStr: 0.48 },
  steelBlued: { base: [0.24, 0.27, 0.34], rim: [0.58, 0.64, 0.76], ao: 0.22, spec: 0.5, rimStr: 0.52 },
  bronzeRitual: { base: [0.66, 0.47, 0.19], rim: [0.88, 0.7, 0.36], ao: 0.22, spec: 0.48, rimStr: 0.46 },
  leatherDark: { base: [0.28, 0.15, 0.09], rim: [0.48, 0.28, 0.18], ao: 0.34, spec: 0.14, rimStr: 0.36 },

  // Frost Lantern Camp
  glacialSlate: { base: [0.24, 0.31, 0.42], rim: [0.5, 0.62, 0.8], ao: 0.32, spec: 0.2, rimStr: 0.46 },
  glacialSlateDeep: { base: [0.16, 0.22, 0.32], rim: [0.38, 0.5, 0.68], ao: 0.35, spec: 0.18, rimStr: 0.44 },
  snowDrift: { base: [0.64, 0.7, 0.78], rim: [0.8, 0.86, 0.92], ao: 0.22, spec: 0.18, rimStr: 0.32 },
  silverHammered: { base: [0.52, 0.6, 0.7], rim: [0.78, 0.86, 0.94], ao: 0.22, spec: 0.48, rimStr: 0.48 },
  silverDark: { base: [0.34, 0.41, 0.52], rim: [0.62, 0.72, 0.84], ao: 0.26, spec: 0.42, rimStr: 0.46 },
  pineTimber: { base: [0.42, 0.27, 0.15], rim: [0.64, 0.44, 0.26], ao: 0.3, spec: 0.14, rimStr: 0.38 },
  pineDark: { base: [0.28, 0.18, 0.1], rim: [0.48, 0.32, 0.2], ao: 0.34, spec: 0.12, rimStr: 0.36 },
  wolfFurCream: { base: [0.62, 0.57, 0.49], rim: [0.78, 0.73, 0.64], ao: 0.28, spec: 0.1, rimStr: 0.34 },
  wolfFurTaupe: { base: [0.44, 0.39, 0.34], rim: [0.64, 0.58, 0.5], ao: 0.32, spec: 0.1, rimStr: 0.36 },
  canvasBedroll: { base: [0.47, 0.41, 0.3], rim: [0.66, 0.59, 0.46], ao: 0.3, spec: 0.1, rimStr: 0.34 },
  packLeather: { base: [0.35, 0.19, 0.11], rim: [0.56, 0.34, 0.2], ao: 0.32, spec: 0.18, rimStr: 0.38 },
  brassBuckle: { base: [0.7, 0.53, 0.2], rim: [0.88, 0.74, 0.4], ao: 0.2, spec: 0.5, rimStr: 0.46 },

  // Sky Windchime Perch
  marbleAlabaster: { base: [0.62, 0.64, 0.69], rim: [0.78, 0.81, 0.87], ao: 0.26, spec: 0.2, rimStr: 0.36 },
  marbleShadow: { base: [0.48, 0.51, 0.58], rim: [0.68, 0.72, 0.8], ao: 0.3, spec: 0.18, rimStr: 0.38 },
  giltBronze: { base: [0.74, 0.57, 0.22], rim: [0.9, 0.76, 0.4], ao: 0.2, spec: 0.5, rimStr: 0.46 },
  antiqueBronze: { base: [0.54, 0.4, 0.17], rim: [0.78, 0.62, 0.32], ao: 0.24, spec: 0.44, rimStr: 0.44 },
  chimeBronze: { base: [0.66, 0.5, 0.22], rim: [0.86, 0.72, 0.38], ao: 0.22, spec: 0.48, rimStr: 0.44 },

  // Eclipse Remembrance Altar
  basaltDark: { base: [0.16, 0.15, 0.21], rim: [0.38, 0.34, 0.52], ao: 0.34, spec: 0.24, rimStr: 0.48 },
  basaltMid: { base: [0.23, 0.21, 0.29], rim: [0.46, 0.42, 0.62], ao: 0.3, spec: 0.22, rimStr: 0.46 },
  obsidianPitch: { base: [0.11, 0.09, 0.17], rim: [0.4, 0.32, 0.64], ao: 0.3, spec: 0.38, rimStr: 0.54 },
  eclipseGold: { base: [0.74, 0.56, 0.21], rim: [0.9, 0.76, 0.42], ao: 0.2, spec: 0.5, rimStr: 0.46 },
  boneGold: { base: [0.65, 0.54, 0.32], rim: [0.84, 0.74, 0.5], ao: 0.22, spec: 0.42, rimStr: 0.44 },
} as const satisfies Record<string, MatTone>;

// ============================================================================
// 4. Shared Scratch Objects & Architectural Vertex-Baker (Top-Cap Luma Guarded)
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
  guardAllOrientations?: boolean;
}

/**
 * Hard top-cap linear luminance & max vertex-color guard:
 * Clamps every baked channel `<= CAMP_SHRINES_MAX_VERT_COLOR` (0.90), and for EVERY vertex
 * with upward-facing normal (`ny > 0.5`, or all vertices when `guardAllOrientations = true`
 * for rotating articulated parts) enforces linear luminance
 * `0.2126*r + 0.7152*g + 0.0722*b <= 0.642` (strictly `< 0.65`).
 */
function enforceTopCapLuminanceGuard(
  geo: THREE.BufferGeometry,
  guardAllOrientations = false,
): THREE.BufferGeometry {
  const nAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!nAttr || !cAttr) return geo;

  const nArr = nAttr.array as Float32Array;
  const cArr = cAttr.array as Float32Array;
  const count = cAttr.count;
  let modified = false;

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, CAMP_SHRINES_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, CAMP_SHRINES_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, CAMP_SHRINES_MAX_VERT_COLOR) : 0;

    const ny = nArr[o + 1];
    if (guardAllOrientations || ny > 0.5) {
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
 * `<= CAMP_SHRINES_MAX_VERT_COLOR` (0.90), and enforcing `luma <= 0.642` (`< 0.65`) for `ny > 0.5`.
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
  const guardAll = opts.guardAllOrientations ?? false;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, CAMP_SHRINES_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, CAMP_SHRINES_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, CAMP_SHRINES_MAX_VERT_COLOR);

    if (guardAll || ny > 0.5) {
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
  guardAllOrientations = false,
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz);
  if (clampFloor) clampGeoMinY(rawGeo, 0);
  const nonIdx = ensureNonIndexedValid(rawGeo);
  const baked = bakeArchitecturalGeo(nonIdx, tone.base, tone.rim, {
    aoStrength: tone.ao,
    metallicSpec: tone.spec,
    rimStrength: tone.rimStr,
    guardAllOrientations,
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
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, CAMP_SHRINES_MAX_VERT_COLOR);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, CAMP_SHRINES_MAX_VERT_COLOR);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, CAMP_SHRINES_MAX_VERT_COLOR);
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
  guardAllOrientations = false,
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
  if (applyTopCapGuard) enforceTopCapLuminanceGuard(merged, guardAllOrientations);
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
 * Sweeps a beveled octagonal cross-section rib along any 3D polyline (for forged tripod legs,
 * shepherd's crook posts, gilded windchime arches, cloud-scroll balusters, and obsidian horns).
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
 * Faceted beveled torus ring in XZ plane (for tripod crown rings, gilded sun-brazier collars,
 * and counter-rotating bone-gold ash rings).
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
 * Open-rimmed hollow concave bowl/hearth basin (for sky sun-brazier bowl & recessed octagonal
 * eclipse hearth pit).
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

  // Seal inner bowl floor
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
 * Faceted bipyramid crystal/gem/spark (for cryo-hearth crystal, frost motes, hearth sparks,
 * solar motes, and eclipse ember pips).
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
 * Organic soft sculpted mound/snow-drift/fur-throw cap (base at y = 0).
 */
function buildRawOrganicMound(
  rx: number,
  rz: number,
  height: number,
  rings = 5,
  sides = 14,
  rippleAmp = 0.07,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const f = r / rings;
    const radScale = Math.cos(f * Math.PI * 0.5);
    const yBase = Math.sin(f * Math.PI * 0.5) * height;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ripple = 1 + rippleAmp * Math.sin(a * 3.0 + f * 3.5) * (1 - f * 0.7);
      const bump = 0.018 * Math.cos(a * 5.0 + f * 2.5) * Math.sin(f * Math.PI);
      const px = Math.sin(a) * Math.max(0.01, rx * radScale * ripple);
      const pz = Math.cos(a) * Math.max(0.01, rz * radScale * ripple);
      pos.push(px, Math.max(0, yBase + bump), pz);
    }
  }

  for (let r = 0; r < rings; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const topC = pos.length / 3;
  const lastRow = rings * sides;
  pos.push(0, height + 0.008, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + s, lastRow + sn);
  }

  const botC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, sn, s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped multi-tongue 3D sculpted bonfire flame shell + crossed inner flame blades
 * (pure `position + uv + normal`, zero `color` attribute).
 */
function buildUvBonfireFlameGeo(
  baseRadius: number,
  height: number,
  includeCrossedWisps = true,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  // Part A: Layered tapered 3D sculpted fluted flame shell
  const sides = 20;
  const vSegs = 10;
  const stride = sides + 1;

  for (let r = 0; r <= vSegs; r++) {
    const v = r / vSegs;
    // Bulge slightly above base, then taper sinuously into dancing flame tongue crown
    const bulge = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const baseFill = (1 - v) * 0.42;
    const rad = Math.max(0.015, baseRadius * (0.28 * baseFill + 0.88 * bulge) * (1 - 0.58 * v * v));
    const y = v * height;
    const twist = v * 0.85;

    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist;
      const tongueFlute = 1 + 0.16 * Math.sin(u * TAU * 5.0 + v * 3.2) * smoothstep(0.05, 0.85, v);
      pos.push(Math.sin(a) * rad * tongueFlute, y, Math.cos(a) * rad * tongueFlute);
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

  // Part B: 3 crossed sculpted inner flame-tongue blades for crisp depth from every camera angle
  if (includeCrossedWisps) {
    const bladeCount = 3;
    const bladeSegsY = 8;
    for (let b = 0; b < bladeCount; b++) {
      const baseVert = pos.length / 3;
      const ang = (b / bladeCount) * Math.PI + 0.25;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const bH = height * (0.94 - b * 0.05);
      const bHalfW = baseRadius * (0.86 - b * 0.06);

      for (let r = 0; r <= bladeSegsY; r++) {
        const v = r / bladeSegsY;
        const wFactor = Math.sin(Math.pow(v, 0.7) * Math.PI) * (1 - 0.35 * v);
        const hw = Math.max(0.012, bHalfW * wFactor);
        const curveOff = Math.sin(v * Math.PI * 1.4 + b * 2.1) * baseRadius * 0.14;
        const y = v * bH;

        for (let k = 0; k < 3; k++) {
          const frac = k - 1; // -1, 0, +1
          const localX = frac * hw;
          const localZ = curveOff + (1 - Math.abs(frac)) * baseRadius * 0.07;
          const wx = localX * ca - localZ * sa;
          const wz = localX * sa + localZ * ca;
          pos.push(wx, y, wz);
          uvs.push(k * 0.5, v);
        }
      }

      for (let r = 0; r < bladeSegsY; r++) {
        const rowA = baseVert + r * 3;
        const rowB = baseVert + (r + 1) * 3;
        for (let k = 0; k < 2; k++) {
          idx.push(rowA + k, rowA + k + 1, rowB + k);
          idx.push(rowA + k + 1, rowB + k + 1, rowB + k);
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
 * UV-mapped circular domed ember-ash bed or ritual hearth disk (pure `position + uv + normal`).
 */
function buildUvEmberDiskGeo(
  radius: number,
  domeHeight: number,
  radialSegs = 24,
  rings = 5,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  pos.push(0, domeHeight, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const f = r / rings;
    const y = Math.cos(f * Math.PI * 0.5) * domeHeight;
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const bump = domeHeight > 0 ? Math.sin(a * 5.0 + f * 6.0) * domeHeight * 0.08 * (1 - f) : 0;
      pos.push(ca * radius * f, Math.max(0, y + bump), sa * radius * f);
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
 * UV-mapped faceted crystal aura shell (pure `position + uv + normal`).
 */
function buildUvAuraShellGeo(radius: number, halfHeight: number, sides = 14): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const vRings: readonly [number, number][] = [
    [-halfHeight, 0.08],
    [-halfHeight * 0.55, 0.74],
    [0, 1.0],
    [halfHeight * 0.55, 0.74],
    [halfHeight, 0.08],
  ];
  const stride = sides + 1;

  for (let r = 0; r < vRings.length; r++) {
    const y = vRings[r][0];
    const rad = radius * vRings[r][1];
    const v = r / (vRings.length - 1);
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU;
      pos.push(Math.sin(a) * rad, y, Math.cos(a) * rad);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < vRings.length - 1; r++) {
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
 * Subdivided hanging silk prayer ribbon banner (`y = 0` top pinned -> `y = -length` free tail,
 * `uv.y = 0` at top -> `uv.y = 1` at bottom; pure `position + uv + normal`).
 */
function buildUvSilkRibbonGeo(
  width: number,
  length: number,
  segsX = 4,
  segsY = 18,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = segsX + 1;

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const y = -v * length;
    // Slight elegant taper toward tail
    const w = width * lerp(1.0, 0.84, v);
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const x = (u - 0.5) * w;
      const archZ = Math.sin(u * Math.PI) * 0.012;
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

const SHRINE_UV_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Flowing Vertex-Animated Silk Prayer Ribbons (pure position + uv + uniforms, WebGL2 safe)
const SILK_RIBBON_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindle;
varying vec2 vUv;
varying float vRipple;

void main() {
  vUv = uv;
  vec3 p = position;
  float pin = pow(clamp(uv.y, 0.0, 1.0), 1.4);
  float wave = sin(uv.y * 5.0 - uTime * 3.2 + uPhase) * pin;
  float flutter = sin(uv.y * 10.5 - uTime * 5.1 + uPhase * 1.7) * pin * 0.24;
  float swayX = cos(uv.y * 3.4 - uTime * 2.1 + uPhase * 1.3) * pin;
  float amp = 0.13 + 0.055 * uKindle;
  p.z += (wave + flutter) * amp;
  p.x += swayX * 0.065;
  vRipple = wave;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const SILK_RIBBON_FRAG = /* glsl */ `
uniform float uTime;
uniform float uKindle;
uniform vec3 uBaseColor;
uniform vec3 uTrimColor;
varying vec2 vUv;
varying float vRipple;

void main() {
  // Swallowtail notched bottom pennant cut
  float centerDist = abs(vUv.x - 0.5) * 2.0;
  float notchCut = 0.86 + centerDist * 0.14;
  if (vUv.y > notchCut) discard;

  float edgeBorder = smoothstep(0.68, 0.86, centerDist);
  float hemBorder = smoothstep(0.76, 0.88, vUv.y + (1.0 - centerDist) * 0.08);
  float trimMask = clamp(max(edgeBorder, hemBorder), 0.0, 1.0);

  // Delicate celestial chevron embroidery along banner center
  float chevron = 1.0 - smoothstep(0.06, 0.14, abs(fract(vUv.y * 4.5 + centerDist * 0.45) - 0.5));
  float runeBand = chevron * (1.0 - smoothstep(0.45, 0.62, centerDist)) * smoothstep(0.12, 0.24, vUv.y) * (1.0 - smoothstep(0.72, 0.82, vUv.y));

  float clothShade = 0.72 + 0.26 * clamp(vRipple * 1.4 + 0.35, -0.4, 1.0);
  float weave = 0.94 + 0.06 * sin(vUv.y * 48.0) * cos(vUv.x * 22.0);
  vec3 col = mix(uBaseColor, uTrimColor, clamp(trimMask + runeBand * 0.72, 0.0, 1.0));
  col *= clothShade * weave * (0.82 + 0.26 * uKindle);
  col += uTrimColor * runeBand * (0.28 + 0.32 * uKindle);
  col = min(col, vec3(1.8));

  gl_FragColor = vec4(col, 0.94);
}
`;

// Multi-Tongue Sculpted Bonfire & Remembrance Flame Shader (vibrant crimson-orange->amber-gold OR dark-core amethyst->gold)
const BONFIRE_FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindle;
uniform float uAbyssalMode;
uniform vec3 uCoreColor;
uniform vec3 uMidColor;
uniform vec3 uRimColor;
varying vec2 vUv;

void main() {
  float k = clamp(uKindle, 0.0, 1.0);
  if (k < 0.02) discard;

  // Layered rising flame-tongue distortion with crisp ragged multi-tongue cutouts
  float t = uTime * 3.8 + uPhase;
  float tongueA = sin(vUv.x * 31.4159 + vUv.y * 7.2 - t * 1.55 + sin(vUv.y * 4.8 - t * 0.9) * 1.05);
  float tongueB = cos(vUv.x * 18.8495 - vUv.y * 5.8 - t * 1.2 + uPhase * 1.7);
  float tongueC = sin(vUv.x * 50.2655 + vUv.y * 9.0 - t * 2.1);
  float flicker = clamp(0.5 + 0.30 * tongueA + 0.16 * tongueB + 0.08 * tongueC, 0.0, 1.0);

  float baseMask = smoothstep(0.0, 0.16, vUv.y);
  float heightCutoff = mix(0.42, 0.94, k);
  float tipMask = 1.0 - smoothstep(heightCutoff * 0.28, heightCutoff, vUv.y + (0.58 - flicker) * 0.44);
  float wisp = pow(smoothstep(0.16, 0.88, flicker + (1.0 - vUv.y) * 0.26), 1.35);
  float bodyFill = mix(0.36, 0.0, smoothstep(0.12, 0.62, vUv.y));
  float shape = baseMask * tipMask * (bodyFill + (1.0 - bodyFill) * wisp);
  if (shape < 0.04) discard;

  // Crisp vibrant color transition:
  // Normal bonfire: deep crimson-orange core -> blazing orange mid -> incandescent amber-gold tongue rims (ZERO soot tip!)
  // Abyssal mode: dark void-indigo inner core -> vivid abyssal-amethyst mid -> fractured-gold flame rims!
  float rimProgress = clamp(smoothstep(0.24, 0.88, vUv.y * 0.68 + (1.0 - wisp) * 0.36), 0.0, 1.0);
  float hotCore = (1.0 - smoothstep(0.06, 0.52, vUv.y)) * smoothstep(0.35, 0.88, wisp);

  vec3 col = mix(uCoreColor, uMidColor, smoothstep(0.14, 0.62, rimProgress));
  col = mix(col, uRimColor, smoothstep(0.54, 0.96, rimProgress));
  vec3 normalHeart = uMidColor * 1.06;
  vec3 abyssHeart = vec3(0.14, 0.03, 0.28);
  col = mix(col, mix(normalHeart, abyssHeart, uAbyssalMode), hotCore * mix(0.28, 0.56, uAbyssalMode));

  float pulse = 0.9 + 0.1 * sin(uTime * 7.2 + uPhase + vUv.y * 3.0);
  col *= pulse * (0.62 + 0.44 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(shape * (0.44 + 0.36 * k), 0.0, 0.78);
  gl_FragColor = vec4(col, alpha);
}
`;

// Glowing Ember-Ash Bed Shader (fractured charcoal coals glowing bright crimson-orange or dawn-gold)
const EMBER_BED_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindle;
uniform vec3 uAshColor;
uniform vec3 uEmberDeep;
uniform vec3 uEmberBright;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  float c1 = sin(p.x * 11.5 + sin(p.y * 8.0 + uPhase) * 1.4);
  float c2 = cos(p.y * 12.0 - cos(p.x * 9.0 - uPhase) * 1.3);
  float crack = smoothstep(0.15, 0.88, 0.5 + 0.3 * c1 + 0.25 * c2 + 0.14 * sin(ang * 5.0 + r * 6.0));

  float centerHeat = 1.0 - smoothstep(0.18, 0.96, r);
  float breath = 0.84 + 0.16 * sin(uTime * 2.8 + uPhase + r * 3.2);
  float k = clamp(uKindle, 0.0, 1.0);
  float heat = clamp(centerHeat * (0.28 + 0.72 * crack) * (0.22 + 0.84 * k) * breath, 0.0, 1.0);

  vec3 col = mix(uAshColor, uEmberDeep, smoothstep(0.08, 0.48, heat));
  col = mix(col, uEmberBright, smoothstep(0.45, 0.92, heat));
  col = min(col, vec3(1.8));

  gl_FragColor = vec4(col, 0.98);
}
`;

// Shimmering Cryo-Lantern / Wayfarer Lantern Aura Shader
const CRYO_LANTERN_AURA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindle;
uniform vec3 uOuterColor;
uniform vec3 uInnerColor;
varying vec2 vUv;

void main() {
  float k = clamp(uKindle, 0.0, 1.0);
  if (k < 0.02) discard;

  float edgeY = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159);
  float shimmerA = sin(vUv.x * 18.8495 + vUv.y * 5.0 - uTime * 2.6 + uPhase);
  float shimmerB = cos(vUv.x * 12.5664 - vUv.y * 4.2 + uTime * 1.9);
  float facet = 0.52 + 0.3 * shimmerA + 0.18 * shimmerB;

  vec3 col = mix(uOuterColor, uInnerColor, smoothstep(0.28, 0.86, facet) * edgeY);
  col *= (0.72 + 0.34 * k);
  col = min(col, vec3(1.8));

  float alpha = pow(edgeY, 1.25) * (0.14 + 0.3 * smoothstep(0.25, 0.9, facet)) * (0.35 + 0.65 * k);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.48));
}
`;

// Recessed Abyssal Ash-Hearth / Frost Hearth Rune Ring Shader
const ECLIPSE_HEARTH_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindle;
uniform vec3 uAshColor;
uniform vec3 uRingColor;
uniform vec3 uAccentColor;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float k = clamp(uKindle, 0.0, 1.0);
  float ang = atan(p.y, p.x);

  float outerRing = 1.0 - smoothstep(0.035, 0.11, abs(r - 0.78));
  float innerRing = 1.0 - smoothstep(0.03, 0.095, abs(r - 0.44));
  float spokes = pow(max(0.0, cos(ang * 8.0 + uTime * 0.55 + uPhase)), 6.0) * smoothstep(0.2, 0.44, r) * (1.0 - smoothstep(0.76, 0.92, r));
  float coreGlow = (1.0 - smoothstep(0.05, 0.48, r)) * 0.55;
  float pulse = 0.85 + 0.15 * sin(uTime * 2.9 + uPhase - r * 4.0);

  float runeMask = clamp(outerRing * 0.95 + innerRing * 0.85 + spokes * 0.75 + coreGlow, 0.0, 1.0);
  float activeMask = runeMask * (0.24 + 0.82 * k) * pulse;

  vec3 col = mix(uAshColor, uRingColor, smoothstep(0.06, 0.55, activeMask));
  col = mix(col, uAccentColor, smoothstep(0.48, 0.92, (outerRing * 0.65 + innerRing * 0.5 + spokes * 0.8) * k));
  col = min(col, vec3(1.8));

  float edgeFade = 1.0 - smoothstep(0.92, 1.0, r);
  gl_FragColor = vec4(col, clamp(edgeFade * (0.86 + 0.12 * activeMask), 0.0, 0.98));
}
`;

// ============================================================================
// 7. Shared Shrine Geometry Builders (4 Sculpted World Rest Shrines)
// ============================================================================

interface HearthBonfireGeos {
  staticBody: THREE.BufferGeometry;
  bladeRuneGlow: THREE.BufferGeometry;
  emberBed: THREE.BufferGeometry;
  flameGeo: THREE.BufferGeometry;
  sparkGeo: THREE.BufferGeometry;
  lanternFrame: THREE.BufferGeometry;
  lanternGlassGlow: THREE.BufferGeometry;
  lanternAura: THREE.BufferGeometry;
}

interface FrostLanternGeos {
  staticBody: THREE.BufferGeometry;
  runeStoneGlow: THREE.BufferGeometry;
  hearthHalo: THREE.BufferGeometry;
  cryoCageStatic: THREE.BufferGeometry;
  cryoCrystalGlow: THREE.BufferGeometry;
  cryoAuraShell: THREE.BufferGeometry;
  frostMoteGeo: THREE.BufferGeometry;
}

interface SkyWindchimeGeos {
  staticBody: THREE.BufferGeometry;
  finialGemGlow: THREE.BufferGeometry;
  brazierEmberBed: THREE.BufferGeometry;
  brazierFlameGeo: THREE.BufferGeometry;
  chimeStaticGeos: [
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
  ];
  chimeGlowGeos: [
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
    THREE.BufferGeometry,
  ];
  silkRibbonOuter: THREE.BufferGeometry;
  silkRibbonInner: THREE.BufferGeometry;
  solarMoteGeo: THREE.BufferGeometry;
}

interface EclipseAltarGeos {
  staticBody: THREE.BufferGeometry;
  pylonRuneGlow: THREE.BufferGeometry;
  hearthRingDisk: THREE.BufferGeometry;
  swordStatic: THREE.BufferGeometry;
  swordFractureGlow: THREE.BufferGeometry;
  remembranceFlameGeo: THREE.BufferGeometry;
  ashRingOuterStatic: THREE.BufferGeometry;
  ashRingOuterGlow: THREE.BufferGeometry;
  ashRingInnerStatic: THREE.BufferGeometry;
  ashRingInnerGlow: THREE.BufferGeometry;
  eclipseMoteGeo: THREE.BufferGeometry;
}

interface SharedCampShrinesGeos {
  hearth: HearthBonfireGeos;
  frost: FrostLanternGeos;
  sky: SkyWindchimeGeos;
  eclipse: EclipseAltarGeos;
}

/**
 * 1. Hearth Bonfire Shrine (`hearth_bonfire_shrine`, ~2.85m W x 2.80m H, minY = 0.000)
 */
function buildHearthBonfireGeos(): HearthBonfireGeos {
  const parts: THREE.BufferGeometry[] = [];
  const bladeGlowParts: THREE.BufferGeometry[] = [];

  // A. Grounded beaten-stone hearth apron slab (minY = 0.000..0.06m)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.06, rz: 1.04 },
        { y: 0.035, rx: 1.04, rz: 1.02 },
        { y: 0.062, rx: 0.97, rz: 0.95 },
      ],
      12,
      { angleOffset: Math.PI / 12 },
    ),
    TONE.hearthApron,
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

  // B. Carved Octagonal Stone Fire-Ring (8 distinct beveled weathered fieldstone curb blocks, r = 0.84m, minY = 0.000)
  const stoneTones: readonly MatTone[] = [
    TONE.fieldstoneWarm,
    TONE.fieldstoneGrey,
    TONE.fieldstoneDark,
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const rad = 0.84;
    const bx = Math.sin(a) * rad;
    const bz = Math.cos(a) * rad;
    const stoneH = 0.3 + (i % 3) * 0.022;
    const stoneW = 0.62 + (i % 2) * 0.03;
    const stoneD = 0.28 + ((i + 1) % 2) * 0.02;
    const tone = stoneTones[i % stoneTones.length];
    placeTonePart(
      parts,
      buildRawChamferedBlock(stoneW, stoneH, stoneD, 0.055, {
        topTaperX: 0.9,
        topTaperZ: 0.86,
      }),
      tone,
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
    // Secondary mossy cobble wedge tucked at outer seam
    const wa = a + Math.PI / 8;
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.22, 0.16 + (i % 2) * 0.04, 0.2, 0.045, {
        topTaperX: 0.82,
        topTaperZ: 0.82,
      }),
      stoneTones[(i + 1) % stoneTones.length],
      Math.sin(wa) * 0.96,
      0,
      Math.cos(wa) * 0.96,
      0,
      wa,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // C. Recessed charred ash rim bowl inside stone ring
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.05, rx: 0.72, rz: 0.72 },
        { y: 0.14, rx: 0.68, rz: 0.68 },
      ],
      10,
    ),
    TONE.charredAsh,
  );

  // D. Criss-Cross Sculpted Split Firewood Billets inside hearth pyre (7 billets)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.32;
    const lean = 0.76 + (i % 2) * 0.14;
    const len = 0.56 + (i % 3) * 0.06;
    const logGeo = buildRawTurnedLoft(
      [
        { y: 0, rx: 0.062, rz: 0.052 },
        { y: len * 0.35, rx: 0.058, rz: 0.049 },
        { y: len * 0.75, rx: 0.052, rz: 0.045 },
        { y: len, rx: 0.044, rz: 0.038 },
      ],
      6,
    );
    placeTonePart(
      parts,
      logGeo,
      i % 2 === 0 ? TONE.firewoodBark : TONE.firewoodHeart,
      Math.sin(a) * 0.42,
      0.14,
      Math.cos(a) * 0.42,
      lean,
      a + Math.PI,
      0.12 * (i % 2 === 0 ? 1 : -1),
    );
  }

  // Side stack of dry split firewood billets grounded flush at (-1.18, 0, +0.24) balancing silhouette
  const stackOffsets: readonly [number, number, number, number][] = [
    [-1.18, 0.055, 0.14, 0.24],
    [-1.16, 0.055, 0.28, 0.18],
    [-1.14, 0.055, 0.42, 0.28],
    [-1.17, 0.155, 0.21, 0.21],
    [-1.15, 0.155, 0.35, 0.25],
    [-1.16, 0.245, 0.28, 0.22],
  ];
  for (let i = 0; i < stackOffsets.length; i++) {
    const [sx, sy, sz, ry] = stackOffsets[i];
    const billet = buildRawChamferedBlock(0.46, 0.105, 0.115, 0.032, {
      topTaperX: 0.94,
      topTaperZ: 0.88,
    });
    placeTonePart(
      parts,
      billet,
      i % 2 === 0 ? TONE.firewoodBark : TONE.firewoodHeart,
      sx,
      sy - 0.055,
      sz,
      0,
      ry,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // E. Three Curved Tapered Forged-Iron Tripod Legs grounded outside the stone ring (r = 0.96m, minY = 0.000)
  // Azimuths chosen so front +Z is framed wide open & generous clearance from wayfarer lantern post (+1.18, -0.18)
  const legAngles: readonly number[] = [Math.PI, 5.24, 0.92];
  for (let i = 0; i < legAngles.length; i++) {
    const a = legAngles[i];
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Grounded riveted iron anchor foot
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.16, 0.12, 0.22, 0.032, { topTaperX: 0.72, topTaperZ: 0.74 }),
      TONE.ironForged,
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

    // Curved S-arch forged iron tripod leg sweeping cleanly to crown ring at y = 1.92m
    const legPts: [number, number, number][] = [];
    const legHW: number[] = [];
    const legHT: number[] = [];
    const segs = 12;
    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      const rad = lerp(0.96, 0.23, Math.pow(f, 1.18)) + Math.sin(f * Math.PI) * 0.16;
      const y = lerp(0.06, 1.92, f) + Math.sin(f * Math.PI) * 0.12;
      legPts.push([sa * rad, y, ca * rad]);
      legHW.push(lerp(0.044, 0.025, f));
      legHT.push(lerp(0.038, 0.022, f));
    }
    placeTonePart(parts, buildRawSweptRib(legPts, legHW, legHT), TONE.ironForged);

    // Decorative forged iron curl finial rising above crown ring
    const finialPts: [number, number, number][] = [
      [sa * 0.23, 1.92, ca * 0.23],
      [sa * 0.27, 2.08, ca * 0.27],
      [sa * 0.34, 2.18, ca * 0.34],
      [sa * 0.29, 2.24, ca * 0.29],
    ];
    placeTonePart(
      parts,
      buildRawSweptRib(finialPts, [0.024, 0.02, 0.016, 0.01], [0.02, 0.017, 0.014, 0.009]),
      TONE.ironForged,
    );
  }

  // Riveted forged-iron crown ring at y = 1.92m + 3 bronze rivets
  placeTonePart(parts, buildRawFacetedRing(0.24, 0.036, 8, 18, 1.25), TONE.ironForged, 0, 1.92, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    placeTonePart(
      parts,
      buildRawBipyramid(0.024, 0.024, 0.022, 0.022, 6),
      TONE.bronzeRitual,
      Math.sin(a) * 0.275,
      1.92,
      Math.cos(a) * 0.275,
    );
  }

  // F. Iconic Coiled Bronze-and-Dark-Steel Ritual Bonfire Sword plunged at 10 deg in hearth center (y = 0.20..1.72m)
  const swordParts: THREE.BufferGeometry[] = [];
  const swordYaw = 0.28;
  const swordTiltZ = -0.175; // ~10 degrees heroic tilt
  const swordTiltX = 0.055;
  const bladeRings: TurnedRing[] = [];
  const bladeSegs = 14;
  for (let r = 0; r <= bladeSegs; r++) {
    const f = r / bladeSegs;
    const y = lerp(0.0, 1.04, f);
    const wave = Math.sin(f * Math.PI * 3.0) * 0.036 * Math.sin(f * Math.PI);
    const waveZ = Math.cos(f * Math.PI * 3.0) * 0.024 * Math.sin(f * Math.PI);
    const w = lerp(0.022, 0.068, Math.pow(f, 0.55));
    const th = lerp(0.014, 0.028, Math.pow(f, 0.5));
    bladeRings.push({ y, rx: w, rz: th, xOff: wave, zOff: waveZ, twist: f * Math.PI * 2.1 });
  }
  placeTonePart(swordParts, buildRawTurnedLoft(bladeRings, 4, { capBottom: true, capTop: true }), TONE.steelBlued);

  // Coiled bronze helical rib wrapped around blade
  const coilPts: [number, number, number][] = [];
  const coilHW: number[] = [];
  const coilHT: number[] = [];
  for (let s = 0; s <= 18; s++) {
    const f = s / 18;
    const ang = f * TAU * 1.85;
    const rad = lerp(0.036, 0.072, f);
    coilPts.push([Math.sin(ang) * rad, lerp(0.14, 1.0, f), Math.cos(ang) * rad]);
    coilHW.push(0.014);
    coilHT.push(0.012);
  }
  placeTonePart(swordParts, buildRawSweptRib(coilPts, coilHW, coilHT), TONE.bronzeRitual);

  // Sculpted flaring crossguard with downturned curved quillons (y = 1.04m local)
  const guardPts: [number, number, number][] = [
    [-0.25, 0.96, 0],
    [-0.14, 1.03, 0],
    [0, 1.06, 0],
    [0.14, 1.03, 0],
    [0.25, 0.96, 0],
  ];
  placeTonePart(
    swordParts,
    buildRawSweptRib(guardPts, [0.018, 0.03, 0.044, 0.03, 0.018], [0.02, 0.028, 0.036, 0.028, 0.02]),
    TONE.bronzeRitual,
  );
  // Leather-wrapped ribbed grip + faceted octagonal bronze pommel (y = 1.08..1.52m local)
  placeTonePart(
    swordParts,
    buildRawTurnedLoft(
      [
        { y: 1.08, rx: 0.032, rz: 0.026 },
        { y: 1.22, rx: 0.026, rz: 0.022 },
        { y: 1.38, rx: 0.03, rz: 0.025 },
      ],
      8,
    ),
    TONE.leatherDark,
  );
  placeTonePart(
    swordParts,
    buildRawTurnedLoft(
      [
        { y: 1.38, rx: 0.028 },
        { y: 1.44, rx: 0.056 },
        { y: 1.5, rx: 0.044 },
        { y: 1.55, rx: 0.014 },
      ],
      8,
    ),
    TONE.bronzeRitual,
  );

  // Merge sword static parts, then apply heroic 10 deg plunge transform into hearth center
  const mergedSword = mergeSculptedGeos(swordParts, true, true);
  transformGeo(mergedSword, 0.02, 0.2, -0.02, swordTiltX, swordYaw, swordTiltZ);
  enforceTopCapLuminanceGuard(mergedSword);
  parts.push(mergedSword);

  // Glowing lower-blade ember fuller inlay
  const runeFuller = buildRawTurnedLoft(
    [
      { y: 0.14, rx: 0.018, rz: 0.032 },
      { y: 0.56, rx: 0.024, rz: 0.036 },
      { y: 0.96, rx: 0.018, rz: 0.032 },
    ],
    6,
  );
  placeLuminousPart(
    bladeGlowParts,
    runeFuller,
    [0.9, 0.68, 0.28],
    [0.72, 0.28, 0.08],
    0.02,
    0.2,
    -0.02,
    swordTiltX,
    swordYaw,
    swordTiltZ,
  );

  // G. Adjacent Forged-Iron Wayfarer Lantern Post (x = +1.18m, z = -0.18m, minY = 0.000, y = 0..2.80m)
  const postX = 1.18;
  const postZ = -0.18;
  // Grounded octagonal stone footing block
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.25, rz: 0.25 },
        { y: 0.12, rx: 0.24, rz: 0.24 },
        { y: 0.3, rx: 0.18, rz: 0.18 },
        { y: 0.36, rx: 0.14, rz: 0.14 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.fieldstoneGrey,
    postX,
    0,
    postZ,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  // Forged-iron collar sleeve on footing
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.34, rx: 0.11 },
        { y: 0.44, rx: 0.085 },
      ],
      8,
    ),
    TONE.ironForged,
    postX,
    0,
    postZ,
  );
  // Sweeping forged-iron shepherd's crook post (y = 0.36..2.78m, hooking cleanly outward to x = +1.46, y = 2.46)
  const crookPts: [number, number, number][] = [
    [postX, 0.36, postZ],
    [postX, 1.18, postZ],
    [postX - 0.02, 1.98, postZ],
    [postX + 0.01, 2.44, postZ + 0.02],
    [postX + 0.11, 2.69, postZ + 0.05],
    [postX + 0.24, 2.77, postZ + 0.08],
    [postX + 0.32, 2.66, postZ + 0.1],
    [postX + 0.29, 2.5, postZ + 0.12],
  ];
  const crookHW = [0.052, 0.044, 0.036, 0.032, 0.028, 0.025, 0.022, 0.018];
  const crookHT = [0.052, 0.044, 0.036, 0.032, 0.028, 0.025, 0.022, 0.018];
  placeTonePart(parts, buildRawSweptRib(crookPts, crookHW, crookHT), TONE.ironForged);
  // Delicate decorative iron scroll strut under crook arch
  const strutPts: [number, number, number][] = [
    [postX + 0.01, 2.1, postZ + 0.01],
    [postX + 0.14, 2.24, postZ + 0.05],
    [postX + 0.2, 2.44, postZ + 0.08],
    [postX + 0.16, 2.64, postZ + 0.07],
  ];
  placeTonePart(
    parts,
    buildRawSweptRib(strutPts, [0.016, 0.014, 0.013, 0.012], [0.014, 0.013, 0.012, 0.011]),
    TONE.bronzeRitual,
  );
  // Top spire finial cap on crook apex reaching y = 2.80m
  placeTonePart(
    parts,
    buildRawBipyramid(0.03, 0.03, 0.06, 0.03, 6),
    TONE.bronzeRitual,
    postX + 0.24,
    2.76,
    postZ + 0.08,
  );

  // H. Articulated Swaying Wayfarer Lantern (pivot at hang ring y = 0 -> lantern hangs down to y = -0.52m)
  const lanternParts: THREE.BufferGeometry[] = [];
  // Suspension chain loop
  placeTonePart(
    lanternParts,
    buildRawFacetedRing(0.032, 0.009, 6, 12, 1.1),
    TONE.ironForged,
    0,
    -0.028,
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
  // Hooded hexagonal roof cap + bronze finial collar
  placeTonePart(
    lanternParts,
    buildRawTurnedLoft(
      [
        { y: -0.17, rx: 0.19, rz: 0.19 },
        { y: -0.13, rx: 0.16, rz: 0.16 },
        { y: -0.07, rx: 0.065, rz: 0.065 },
        { y: -0.04, rx: 0.028, rz: 0.028 },
      ],
      6,
    ),
    TONE.ironForged,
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
  // 6 corner lantern mullions
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    placeTonePart(
      lanternParts,
      buildRawTurnedLoft(
        [
          { y: -0.44, rx: 0.012 },
          { y: -0.16, rx: 0.013 },
        ],
        5,
      ),
      TONE.ironForged,
      Math.sin(a) * 0.142,
      0,
      Math.cos(a) * 0.142,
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
  // Riveted bottom lantern base & bronze finial drop
  placeTonePart(
    lanternParts,
    buildRawTurnedLoft(
      [
        { y: -0.53, rx: 0.014 },
        { y: -0.49, rx: 0.05 },
        { y: -0.46, rx: 0.155 },
        { y: -0.42, rx: 0.165 },
      ],
      6,
    ),
    TONE.bronzeRitual,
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

  // Faceted warm amber lantern glass core
  const glassCore = bakeLuminousGeo(
    buildRawTurnedLoft(
      [
        { y: -0.42, rx: 0.105 },
        { y: -0.35, rx: 0.122 },
        { y: -0.24, rx: 0.122 },
        { y: -0.17, rx: 0.095 },
      ],
      6,
    ),
    [0.9, 0.72, 0.3],
    [0.78, 0.42, 0.12],
  );

  return {
    staticBody: mergeSculptedGeos(parts, true, false),
    bladeRuneGlow: mergeSculptedGeos(bladeGlowParts, false),
    emberBed: buildUvEmberDiskGeo(0.66, 0.11, 24, 5),
    flameGeo: buildUvBonfireFlameGeo(0.43, 1.24, true),
    sparkGeo: bakeLuminousGeo(
      buildRawBipyramid(0.028, 0.028, 0.048, 0.036, 6),
      [0.9, 0.72, 0.28],
      [0.84, 0.38, 0.1],
    ),
    lanternFrame: mergeSculptedGeos(lanternParts, true, true),
    lanternGlassGlow: glassCore,
    lanternAura: buildUvAuraShellGeo(0.22, 0.22, 12),
  };
}

/**
 * 2. Frost Lantern Camp (`frost_lantern_camp`, ~2.95m W x 2.65m H, minY = 0.000)
 */
function buildFrostLanternGeos(): FrostLanternGeos {
  const parts: THREE.BufferGeometry[] = [];
  const runeGlowParts: THREE.BufferGeometry[] = [];

  // A. Curved Crescent Beveled Glacial-Slate Windbreak Cairn Wall (z ≈ -0.78m, minY = 0.000)
  const cairnBlocks: readonly {
    ang: number;
    rad: number;
    w: number;
    h: number;
    d: number;
    snowH: number;
  }[] = [
    { ang: -0.92, rad: 0.96, w: 0.52, h: 0.62, d: 0.34, snowH: 0.11 },
    { ang: -0.58, rad: 0.92, w: 0.56, h: 0.84, d: 0.36, snowH: 0.13 },
    { ang: -0.22, rad: 0.88, w: 0.6, h: 1.02, d: 0.38, snowH: 0.14 },
    { ang: 0.16, rad: 0.88, w: 0.6, h: 0.96, d: 0.38, snowH: 0.14 },
    { ang: 0.54, rad: 0.93, w: 0.56, h: 0.78, d: 0.36, snowH: 0.12 },
    { ang: 0.88, rad: 0.98, w: 0.5, h: 0.56, d: 0.34, snowH: 0.11 },
  ];

  for (let i = 0; i < cairnBlocks.length; i++) {
    const cb = cairnBlocks[i];
    const cx = Math.sin(cb.ang) * cb.rad;
    const cz = -Math.cos(cb.ang) * cb.rad;
    const yaw = -cb.ang;
    // Lower weathered slate tier
    placeTonePart(
      parts,
      buildRawChamferedBlock(cb.w, cb.h * 0.58, cb.d, 0.055, {
        topTaperX: 0.92,
        topTaperZ: 0.92,
      }),
      i % 2 === 0 ? TONE.glacialSlate : TONE.glacialSlateDeep,
      cx,
      0,
      cz,
      0,
      yaw,
      0,
      1,
      1,
      1,
      true,
    );
    // Upper recessed capstone slab
    placeTonePart(
      parts,
      buildRawChamferedBlock(cb.w * 0.88, cb.h * 0.48, cb.d * 0.88, 0.05, {
        topTaperX: 0.84,
        topTaperZ: 0.82,
      }),
      i % 2 === 0 ? TONE.glacialSlateDeep : TONE.glacialSlate,
      cx,
      cb.h * 0.52,
      cz,
      0,
      yaw + (i % 2 === 0 ? 0.05 : -0.05),
      0,
    );
    // Sculpted soft snow drift cap (top-cap linear luma strictly <= 0.642!)
    placeTonePart(
      parts,
      buildRawOrganicMound(cb.w * 0.44, cb.d * 0.44, cb.snowH, 4, 12, 0.08),
      TONE.snowDrift,
      cx,
      cb.h - 0.02,
      cz,
      0,
      yaw,
      0,
    );
  }

  // Soft snow-drift aprons pooled flush at the windbreak base (minY = 0.000)
  placeTonePart(
    parts,
    buildRawOrganicMound(0.55, 0.34, 0.16, 4, 12, 0.1),
    TONE.snowDrift,
    -0.88,
    0,
    -0.68,
    0,
    0.45,
    0,
    1,
    1,
    1,
    true,
  );
  placeTonePart(
    parts,
    buildRawOrganicMound(0.52, 0.32, 0.15, 4, 12, 0.1),
    TONE.snowDrift,
    0.72,
    0,
    -0.78,
    0,
    -0.38,
    0,
    1,
    1,
    1,
    true,
  );

  // B. 3 Grounded Standing Glacial Rune-Stones with glowing cyan-ice wayfinder runes (minY = 0.000)
  const runeStones: readonly { x: number; z: number; h: number; ry: number; rz: number }[] = [
    { x: -1.24, z: -0.26, h: 1.44, ry: 0.62, rz: 0.08 },
    { x: -1.04, z: 0.56, h: 1.08, ry: 0.94, rz: 0.07 },
    { x: 0.56, z: -0.96, h: 1.28, ry: -0.35, rz: -0.06 },
  ];
  for (let i = 0; i < runeStones.length; i++) {
    const rs = runeStones[i];
    const stoneGeo = buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.22, rz: 0.17 },
        { y: rs.h * 0.25, rx: 0.21, rz: 0.16 },
        { y: rs.h * 0.74, rx: 0.16, rz: 0.125 },
        { y: rs.h * 0.92, rx: 0.1, rz: 0.085 },
        { y: rs.h, rx: 0.032, rz: 0.028 },
      ],
      6,
    );
    placeTonePart(parts, stoneGeo, TONE.glacialSlateDeep, rs.x, 0, rs.z, 0, rs.ry, rs.rz, 1, 1, 1, true);
    // Subtle snow shoulder on stone
    placeTonePart(
      parts,
      buildRawOrganicMound(0.14, 0.11, 0.06, 3, 10, 0.08),
      TONE.snowDrift,
      rs.x - Math.sin(rs.rz) * rs.h * 0.82,
      rs.h * 0.85,
      rs.z,
      0,
      rs.ry,
      0,
    );
    // Proud etched glowing cyan-ice wayfinder rune chevron + vertical glyph on front face
    const glyphH = rs.h * 0.44;
    const glyphBaseY = rs.h * 0.26;
    const runeStem = buildRawChamferedBlock(0.036, glyphH, 0.026, 0.008);
    const localZ = 0.148;
    placeLuminousPart(
      runeGlowParts,
      runeStem,
      [0.52, 0.88, 0.9],
      [0.24, 0.66, 0.86],
      rs.x + Math.sin(rs.ry) * localZ,
      glyphBaseY,
      rs.z + Math.cos(rs.ry) * localZ,
      0,
      rs.ry,
      rs.rz,
    );
    const runeCross = buildRawChamferedBlock(0.13, 0.034, 0.026, 0.007);
    placeLuminousPart(
      runeGlowParts,
      runeCross,
      [0.56, 0.9, 0.9],
      [0.26, 0.68, 0.86],
      rs.x + Math.sin(rs.ry) * localZ,
      glyphBaseY + glyphH * 0.64,
      rs.z + Math.cos(rs.ry) * localZ,
      0,
      rs.ry,
      rs.rz,
    );
  }

  // C. Grounded Icy Hearth Pad & Forged-Silver Tripod (x = -0.18m, z = +0.08m, minY = 0.000, apex y = 2.65m)
  const triX = -0.18;
  const triZ = 0.08;
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.76, rz: 0.76 },
        { y: 0.07, rx: 0.74, rz: 0.74 },
        { y: 0.14, rx: 0.68, rz: 0.68 },
      ],
      10,
      { angleOffset: Math.PI / 10 },
    ),
    TONE.glacialSlate,
    triX,
    0,
    triZ,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  // Hammered-silver perimeter compass ring on hearth pad
  placeTonePart(
    parts,
    buildRawFacetedRing(0.64, 0.026, 8, 20, 0.85),
    TONE.silverHammered,
    triX,
    0.14,
    triZ,
  );

  const frostLegAngles: readonly number[] = [3.42, 5.42, 1.15];
  for (let i = 0; i < frostLegAngles.length; i++) {
    const a = frostLegAngles[i];
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    // Silver claw foot grounded on hearth pad & ground
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.14, 0.16, 0.2, 0.03, { topTaperX: 0.72, topTaperZ: 0.72 }),
      TONE.silverDark,
      triX + sa * 0.67,
      0,
      triZ + ca * 0.67,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );

    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    const hts: number[] = [];
    for (let s = 0; s <= 12; s++) {
      const f = s / 12;
      const rad = lerp(0.67, 0.18, Math.pow(f, 1.15)) + Math.sin(f * Math.PI) * 0.11;
      const y = lerp(0.12, 2.48, f) + Math.sin(f * Math.PI) * 0.08;
      pts.push([triX + sa * rad, y, triZ + ca * rad]);
      hws.push(lerp(0.04, 0.022, f));
      hts.push(lerp(0.036, 0.02, f));
    }
    placeTonePart(parts, buildRawSweptRib(pts, hws, hts), TONE.silverHammered);

    // Sculpted frost-filigree scroll crest at tripod shoulder
    const crestPts: [number, number, number][] = [
      [triX + sa * 0.24, 2.16, triZ + ca * 0.24],
      [triX + sa * 0.36, 2.34, triZ + ca * 0.36],
      [triX + sa * 0.28, 2.52, triZ + ca * 0.28],
    ];
    placeTonePart(
      parts,
      buildRawSweptRib(crestPts, [0.018, 0.015, 0.012], [0.016, 0.014, 0.011]),
      TONE.silverDark,
    );
  }
  // Rune-etched hammered-silver crown ring + finial spire (y = 2.48..2.65m)
  placeTonePart(
    parts,
    buildRawFacetedRing(0.19, 0.034, 8, 18, 1.2),
    TONE.silverHammered,
    triX,
    2.48,
    triZ,
  );
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 2.48, rx: 0.055 },
        { y: 2.56, rx: 0.038 },
        { y: 2.65, rx: 0.008 },
      ],
      6,
    ),
    TONE.silverHammered,
    triX,
    0,
    triZ,
  );

  // D. Articulated Faceted Cryo-Hearth Crystal Lantern (`cryoLanternPivot` at y = 2.42 -> local y = -0.96..0)
  const cageParts: THREE.BufferGeometry[] = [];
  // Suspension silver link & upper lantern crown cap
  placeTonePart(
    cageParts,
    buildRawTurnedLoft(
      [
        { y: -0.18, rx: 0.22 },
        { y: -0.12, rx: 0.16 },
        { y: -0.05, rx: 0.045 },
        { y: 0.0, rx: 0.022 },
      ],
      6,
    ),
    TONE.silverHammered,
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
  // 6 sleek curved hammered-silver cage ribs framing the crystal
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ribPts: [number, number, number][] = [
      [sa * 0.19, -0.17, ca * 0.19],
      [sa * 0.28, -0.34, ca * 0.28],
      [sa * 0.3, -0.52, ca * 0.3],
      [sa * 0.25, -0.7, ca * 0.25],
      [sa * 0.15, -0.85, ca * 0.15],
    ];
    placeTonePart(
      cageParts,
      buildRawSweptRib(ribPts, [0.015, 0.016, 0.017, 0.015, 0.014], [0.014, 0.015, 0.016, 0.014, 0.013]),
      TONE.silverHammered,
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
  // Mid silver band & pointed lower silver lantern finial
  placeTonePart(
    cageParts,
    buildRawFacetedRing(0.295, 0.018, 6, 12, 1.0),
    TONE.silverDark,
    0,
    -0.52,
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
        { y: -0.97, rx: 0.012 },
        { y: -0.89, rx: 0.065 },
        { y: -0.83, rx: 0.16 },
      ],
      6,
    ),
    TONE.silverHammered,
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

  // Large Sculpted Faceted Cryo-Hearth Crystal inside cage (local y = -0.52m, height = 0.66m)
  const cryoCrystals: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    cryoCrystals,
    buildRawBipyramid(0.21, 0.21, 0.34, 0.32, 8),
    [0.56, 0.9, 0.9],
    [0.24, 0.66, 0.86],
    0,
    -0.52,
    0,
  );
  // 4 smaller angled facet crystal spires hugging the cryo core
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    placeLuminousPart(
      cryoCrystals,
      buildRawBipyramid(0.075, 0.075, 0.2, 0.16, 6),
      [0.64, 0.9, 0.9],
      [0.3, 0.72, 0.88],
      Math.sin(a) * 0.11,
      -0.54,
      Math.cos(a) * 0.11,
      0.24 * Math.cos(a),
      a,
      -0.24 * Math.sin(a),
    );
  }

  // E. Sculpted Timber-and-Fur Pack Bench (x = +0.92m, z = +0.26m, minY = 0.000, angled toward hearth)
  const benchParts: THREE.BufferGeometry[] = [];
  // Two A-frame pine trestle leg assemblies (local X = +-0.40m)
  for (let side = -1; side <= 1; side += 2) {
    const lx = side * 0.4;
    // Front & rear angled A-frame legs
    const legF: [number, number, number][] = [
      [lx, 0.0, 0.25],
      [lx, 0.24, 0.18],
      [lx, 0.46, 0.12],
    ];
    const legB: [number, number, number][] = [
      [lx, 0.0, -0.25],
      [lx, 0.24, -0.18],
      [lx, 0.46, -0.12],
    ];
    placeTonePart(benchParts, buildRawSweptRib(legF, [0.044, 0.04, 0.036], [0.044, 0.04, 0.036]), TONE.pineDark, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
    placeTonePart(benchParts, buildRawSweptRib(legB, [0.044, 0.04, 0.036], [0.044, 0.04, 0.036]), TONE.pineDark, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
    // Horizontal cross-cleat
    placeTonePart(
      benchParts,
      buildRawChamferedBlock(0.08, 0.065, 0.38, 0.018),
      TONE.pineDark,
      lx,
      0.19,
      0,
    );
    // Upper saddle cleat supporting log seat
    placeTonePart(
      benchParts,
      buildRawChamferedBlock(0.09, 0.07, 0.42, 0.02),
      TONE.pineDark,
      lx,
      0.4,
      0,
    );
  }
  // Longitudinal stretcher beam with iron end bands
  placeTonePart(benchParts, buildRawChamferedBlock(0.92, 0.07, 0.075, 0.018), TONE.pineDark, 0, 0.19, 0);
  // Chamfered pine log bench seat (width 1.16m, y = 0.46..0.58m)
  placeTonePart(
    benchParts,
    buildRawChamferedBlock(1.16, 0.12, 0.44, 0.042, { topTaperX: 0.96, topTaperZ: 0.92 }),
    TONE.pineTimber,
    0,
    0.46,
    0,
  );
  // Forged iron corner straps on bench ends
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      benchParts,
      buildRawChamferedBlock(0.055, 0.132, 0.46, 0.014),
      TONE.ironForged,
      side * 0.47,
      0.455,
      0,
    );
  }

  // Sculpted thick cream-and-taupe wolf-fur throw draped over left half of bench
  placeTonePart(
    benchParts,
    buildRawOrganicMound(0.32, 0.25, 0.075, 4, 14, 0.12),
    TONE.wolfFurCream,
    -0.22,
    0.57,
    0.0,
  );
  placeTonePart(
    benchParts,
    buildRawOrganicMound(0.24, 0.19, 0.06, 4, 12, 0.1),
    TONE.wolfFurTaupe,
    -0.28,
    0.585,
    -0.02,
  );
  // Front & back overhanging fur pelt flaps draping naturally off bench edges
  placeTonePart(
    benchParts,
    buildRawChamferedBlock(0.42, 0.24, 0.065, 0.026, { topTaperX: 0.92, bottomTaperX: 0.72 }),
    TONE.wolfFurCream,
    -0.22,
    0.34,
    0.215,
    0.16,
    0,
    0,
  );
  placeTonePart(
    benchParts,
    buildRawChamferedBlock(0.38, 0.22, 0.06, 0.024, { topTaperX: 0.9, bottomTaperX: 0.72 }),
    TONE.wolfFurTaupe,
    -0.23,
    0.36,
    -0.215,
    -0.14,
    0,
    0,
  );

  // Rolled traveler's bedroll cinched with leather straps & brass buckles (right-rear of bench)
  placeTonePart(
    benchParts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.092, rz: 0.092 },
        { y: -0.14, rx: 0.102, rz: 0.102 },
        { y: 0.14, rx: 0.102, rz: 0.102 },
        { y: 0.22, rx: 0.092, rz: 0.092 },
      ],
      12,
    ),
    TONE.canvasBedroll,
    0.3,
    0.665,
    -0.06,
    0,
    0.18,
    Math.PI * 0.5,
  );
  for (let s = -1; s <= 1; s += 2) {
    placeTonePart(
      benchParts,
      buildRawFacetedRing(0.106, 0.015, 6, 12, 1.0),
      TONE.packLeather,
      0.3 + s * 0.11,
      0.665,
      -0.06 + s * 0.02,
      0,
      0.18,
      Math.PI * 0.5,
    );
    placeTonePart(
      benchParts,
      buildRawChamferedBlock(0.036, 0.036, 0.018, 0.007),
      TONE.brassBuckle,
      0.3 + s * 0.11,
      0.69,
      0.045,
    );
  }

  // Sculpted strapped leather adventurer's pack resting cleanly beside bedroll
  placeTonePart(
    benchParts,
    buildRawChamferedBlock(0.26, 0.27, 0.2, 0.052, { topTaperX: 0.86, topTaperZ: 0.84 }),
    TONE.packLeather,
    0.34,
    0.58,
    0.11,
    -0.1,
    -0.25,
    0,
  );
  placeTonePart(
    benchParts,
    buildRawChamferedBlock(0.24, 0.09, 0.21, 0.03, { topTaperX: 0.9, topTaperZ: 0.9 }),
    TONE.leatherDark,
    0.34,
    0.79,
    0.1,
    -0.1,
    -0.25,
    0,
  );
  placeTonePart(
    benchParts,
    buildRawChamferedBlock(0.044, 0.048, 0.02, 0.008),
    TONE.brassBuckle,
    0.36,
    0.74,
    0.21,
    0,
    -0.25,
    0,
  );

  // Merge bench assembly, transform to (x = +0.92, z = +0.26), clamp floor flush at 0.000
  const mergedBench = mergeSculptedGeos(benchParts, true, false);
  transformGeo(mergedBench, 0.92, 0, 0.26, 0, -0.44, 0);
  clampGeoMinY(mergedBench, 0);
  enforceTopCapLuminanceGuard(mergedBench);
  parts.push(mergedBench);

  return {
    staticBody: mergeSculptedGeos(parts, true, false),
    runeStoneGlow: mergeSculptedGeos(runeGlowParts, false),
    hearthHalo: buildUvEmberDiskGeo(0.56, 0.0, 24, 3),
    cryoCageStatic: mergeSculptedGeos(cageParts, true, true),
    cryoCrystalGlow: mergeSculptedGeos(cryoCrystals, false),
    cryoAuraShell: buildUvAuraShellGeo(0.32, 0.42, 14),
    frostMoteGeo: bakeLuminousGeo(
      buildRawBipyramid(0.034, 0.034, 0.068, 0.052, 6),
      [0.64, 0.9, 0.9],
      [0.26, 0.72, 0.88],
    ),
  };
}

/**
 * 3. Sky Windchime Perch (`sky_windchime_perch`, ~3.05m W x 3.45m H, minY = 0.000)
 */
function buildSkyWindchimeGeos(): SkyWindchimeGeos {
  const parts: THREE.BufferGeometry[] = [];
  const finialGlowParts: THREE.BufferGeometry[] = [];

  // A. Sculpted White-Marble Crescent Sanctuary Plinth (minY = 0.000, top-cap luma strictly <= 0.642!)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.5, rz: 1.32 },
        { y: 0.12, rx: 1.48, rz: 1.3 },
        { y: 0.17, rx: 1.42, rz: 1.24 },
      ],
      12,
      { angleOffset: Math.PI / 12 },
    ),
    TONE.marbleShadow,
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
  // Proud antique-bronze base step trim seated cleanly on top of lower marble step ledge (zero edge grazing)
  placeTonePart(parts, buildRawFacetedRing(1.37, 0.026, 6, 24, 0.8), TONE.antiqueBronze, 0, 0.186, 0, 0, 0, 0, 1.02, 1, 0.89);

  // Upper alabaster-marble crescent deck (y = 0.17..0.34m)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.17, rx: 1.32, rz: 1.14 },
        { y: 0.29, rx: 1.3, rz: 1.12 },
        { y: 0.34, rx: 1.25, rz: 1.07 },
      ],
      12,
      { angleOffset: Math.PI / 12 },
    ),
    TONE.marbleAlabaster,
  );
  // Inlaid bronze celestial ring on upper marble deck
  placeTonePart(parts, buildRawFacetedRing(0.92, 0.022, 6, 24, 0.65), TONE.giltBronze, 0, 0.345, 0, 0, 0, 0, 1.04, 1, 0.9);

  // B. Sculpted Curling Marble Cloud-Scroll Balusters & Antique-Bronze Rail Molding along Rear Arc
  const balusterAngles: readonly number[] = [-1.04, -0.52, 0.0, 0.52, 1.04];
  const railPts: [number, number, number][] = [];
  const railHW: number[] = [];
  const railHT: number[] = [];
  for (let i = 0; i < balusterAngles.length; i++) {
    const a = balusterAngles[i];
    const bx = Math.sin(a) * 1.08;
    const bz = -Math.cos(a) * 0.94;
    // Stepped marble plinth shoe
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.34, rx: 0.11, rz: 0.11 },
          { y: 0.44, rx: 0.085, rz: 0.085 },
        ],
        8,
      ),
      TONE.marbleShadow,
      bx,
      0,
      bz,
    );
    // S-curling sculpted cloud-scroll marble baluster
    const scrollPts: [number, number, number][] = [
      [bx, 0.42, bz],
      [bx + Math.sin(a) * 0.06, 0.62, bz - Math.cos(a) * 0.06],
      [bx - Math.sin(a) * 0.05, 0.84, bz + Math.cos(a) * 0.05],
      [bx, 1.04, bz],
    ];
    placeTonePart(
      parts,
      buildRawSweptRib(scrollPts, [0.06, 0.052, 0.048, 0.055], [0.046, 0.042, 0.04, 0.044]),
      TONE.marbleAlabaster,
    );
    // Curling cloud volute spiral boss on side of baluster
    placeTonePart(
      parts,
      buildRawFacetedRing(0.068, 0.022, 6, 12, 1.0),
      TONE.giltBronze,
      bx,
      0.74,
      bz,
      Math.PI * 0.5,
      a,
      0,
    );
  }
  // Curved sweeping antique-bronze rail molding connecting rear balusters
  for (let s = 0; s <= 12; s++) {
    const a = lerp(-1.12, 1.12, s / 12);
    railPts.push([Math.sin(a) * 1.08, 1.06, -Math.cos(a) * 0.94]);
    railHW.push(0.052);
    railHT.push(0.036);
  }
  placeTonePart(parts, buildRawSweptRib(railPts, railHW, railHT), TONE.antiqueBronze);

  // C. Twin Fluted Marble-and-Bronze Sanctuary Columns (x = +-1.12m, z = -0.18m, minY = 0.000)
  const archZ = -0.18;
  for (let side = -1; side <= 1; side += 2) {
    const cx = side * 1.12;
    // Grounded stepped marble pedestal footing
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.42, 0.42, 0.42, 0.055, { topTaperX: 0.84, topTaperZ: 0.84 }),
      TONE.marbleShadow,
      cx,
      0,
      archZ,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Bronze base torus collar
    placeTonePart(parts, buildRawFacetedRing(0.165, 0.032, 8, 16, 1.1), TONE.giltBronze, cx, 0.44, archZ);
    // 10-fluted alabaster-marble column shaft (y = 0.44..2.28m)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.44, rx: 0.145, fluteAmp: 0.08 },
          { y: 1.36, rx: 0.132, fluteAmp: 0.09 },
          { y: 2.28, rx: 0.122, fluteAmp: 0.08 },
        ],
        20,
        { fluteLobes: 10 },
      ),
      TONE.marbleAlabaster,
      cx,
      0,
      archZ,
    );
    // Mid-column gilt-bronze decorative ring
    placeTonePart(parts, buildRawFacetedRing(0.142, 0.024, 6, 16, 1.0), TONE.antiqueBronze, cx, 1.42, archZ);
    // Flared celestial gilt-bronze capital (y = 2.28..2.54m)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 2.26, rx: 0.135 },
          { y: 2.38, rx: 0.18 },
          { y: 2.48, rx: 0.22 },
          { y: 2.54, rx: 0.19 },
        ],
        8,
        { angleOffset: Math.PI / 8 },
      ),
      TONE.giltBronze,
      cx,
      0,
      archZ,
    );
    // Sweeping outward gilt-bronze eave bracket supporting the silk prayer ribbons (reaching x = +-1.50m!)
    const eavePts: [number, number, number][] = [
      [cx, 2.46, archZ],
      [cx + side * 0.16, 2.52, archZ],
      [cx + side * 0.34, 2.6, archZ],
      [cx + side * 0.4, 2.68, archZ],
    ];
    placeTonePart(
      parts,
      buildRawSweptRib(eavePts, [0.036, 0.032, 0.026, 0.018], [0.038, 0.032, 0.026, 0.018]),
      TONE.giltBronze,
    );
    // Secondary rear eave pin for inner silk ribbon
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.16, 0.05, 0.24, 0.014),
      TONE.antiqueBronze,
      cx + side * 0.08,
      2.44,
      archZ - 0.12,
    );
  }

  // D. Ornate Curved Gilt-Bronze Windchime Arch & Crossbar (y = 2.48..3.45m)
  const archOuterPts: [number, number, number][] = [];
  const archOuterHW: number[] = [];
  const archOuterHT: number[] = [];
  const archSegs = 16;
  for (let s = 0; s <= archSegs; s++) {
    const f = s / archSegs;
    const t = f * 2 - 1; // -1..+1
    const x = t * 1.12;
    const curve = Math.cos(t * Math.PI * 0.5);
    // Slightly pointed celestial ogee peak at center
    const peak = Math.pow(Math.max(0, 1 - Math.abs(t)), 1.6) * 0.12;
    const y = 2.48 + curve * 0.56 + peak;
    archOuterPts.push([x, y, archZ]);
    archOuterHW.push(lerp(0.042, 0.056, curve));
    archOuterHT.push(lerp(0.046, 0.06, curve));
  }
  placeTonePart(parts, buildRawSweptRib(archOuterPts, archOuterHW, archOuterHT), TONE.giltBronze);

  // Inner slender bronze arch molding
  const archInnerPts: [number, number, number][] = [];
  for (let s = 0; s <= 12; s++) {
    const t = (s / 12) * 2 - 1;
    const curve = Math.cos(t * Math.PI * 0.5);
    archInnerPts.push([t * 1.04, 2.5 + curve * 0.36, archZ]);
  }
  placeTonePart(parts, buildRawSweptRib(archInnerPts, [0.024], [0.026]), TONE.antiqueBronze);

  // Horizontal gilded bronze windchime crossbar at y = 2.52m spanning x = -1.06..+1.06m
  placeTonePart(
    parts,
    buildRawChamferedBlock(2.14, 0.072, 0.082, 0.02),
    TONE.giltBronze,
    0,
    2.49,
    archZ,
  );
  // 5 small bronze suspension eyelets along crossbar
  for (let i = 0; i < CHIME_COUNT; i++) {
    placeTonePart(
      parts,
      buildRawFacetedRing(0.03, 0.01, 6, 10, 1.0),
      TONE.antiqueBronze,
      CHIME_X[i],
      2.48,
      archZ,
      Math.PI * 0.5,
      0,
      0,
    );
  }

  // Solar-Crescent Crest Finial crowning arch apex (y = 3.12..3.45m)
  const crescentPts: [number, number, number][] = [];
  const crescentHW: number[] = [];
  const crescentHT: number[] = [];
  for (let s = 0; s <= 10; s++) {
    const f = s / 10;
    const a = lerp(-1.25, 1.25, f);
    crescentPts.push([Math.sin(a) * 0.24, 3.3 - Math.cos(a) * 0.16, archZ]);
    const mid = Math.sin(f * Math.PI);
    crescentHW.push(lerp(0.012, 0.036, mid));
    crescentHT.push(lerp(0.012, 0.03, mid));
  }
  placeTonePart(parts, buildRawSweptRib(crescentPts, crescentHW, crescentHT), TONE.giltBronze);
  // Central finial pedestal & glowing sunlit gem (y = 3.24..3.45m)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 3.12, rx: 0.065 },
        { y: 3.19, rx: 0.042 },
      ],
      8,
    ),
    TONE.antiqueBronze,
    0,
    0,
    archZ,
  );
  placeLuminousPart(
    finialGlowParts,
    buildRawBipyramid(0.072, 0.064, 0.14, 0.09, 8),
    [0.9, 0.84, 0.42],
    [0.82, 0.56, 0.16],
    0,
    3.31,
    archZ,
  );

  // E. Gilded Sun-Brazier Bowl on Pedestal (x = 0, z = +0.46m, y = 0.34..1.12m)
  const brazZ = 0.46;
  // Fluted marble-and-bronze pedestal
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.32, rx: 0.24 },
        { y: 0.4, rx: 0.2 },
        { y: 0.5, rx: 0.125, fluteAmp: 0.08 },
        { y: 0.78, rx: 0.115, fluteAmp: 0.08 },
        { y: 0.84, rx: 0.17 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.marbleAlabaster,
    0,
    0,
    brazZ,
  );
  placeTonePart(parts, buildRawFacetedRing(0.15, 0.025, 6, 16, 1.0), TONE.giltBronze, 0, 0.83, brazZ);
  // TRUE OPEN-RIMMED gilded bronze sun-brazier bowl (y = 0.83..1.12m, concave interior down to y = 0.91m)
  placeTonePart(
    parts,
    buildRawOpenBowl(
      [
        [0.14, 0.83],
        [0.26, 0.91],
        [0.34, 1.04],
        [0.36, 1.12],
      ],
      [
        [0.31, 1.12],
        [0.27, 1.01],
        [0.18, 0.92],
      ],
      12,
    ),
    TONE.giltBronze,
    0,
    0,
    brazZ,
  );
  // 6 sculpted solar-petal rim reliefs around brazier bowl
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    placeTonePart(
      parts,
      buildRawBipyramid(0.045, 0.022, 0.068, 0.042, 6),
      TONE.antiqueBronze,
      Math.sin(a) * 0.355,
      1.06,
      brazZ + Math.cos(a) * 0.355,
      0.24 * Math.cos(a),
      a,
      -0.24 * Math.sin(a),
    );
  }

  // F. 5 Articulated Swinging Fluted Bronze Windchime Tubes (pivot at y = 0 -> hangs downward)
  const chimeStaticList: THREE.BufferGeometry[] = [];
  const chimeGlowList: THREE.BufferGeometry[] = [];
  for (let i = 0; i < CHIME_COUNT; i++) {
    const len = CHIME_LENGTHS[i];
    const cParts: THREE.BufferGeometry[] = [];
    // Suspension bronze cord (y = 0..-0.12)
    placeTonePart(
      cParts,
      buildRawTurnedLoft(
        [
          { y: -0.12, rx: 0.008 },
          { y: 0.0, rx: 0.008 },
        ],
        6,
      ),
      TONE.antiqueBronze,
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
    // Fluted antique-bronze chime tube (y = -0.12..-0.12 - len)
    placeTonePart(
      cParts,
      buildRawTurnedLoft(
        [
          { y: -0.12 - len, rx: 0.042, fluteAmp: 0.09 },
          { y: -0.12 - len * 0.5, rx: 0.043, fluteAmp: 0.09 },
          { y: -0.12, rx: 0.042, fluteAmp: 0.09 },
        ],
        16,
        { fluteLobes: 8 },
      ),
      TONE.chimeBronze,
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
    // Top & bottom beveled bronze rings on chime tube
    placeTonePart(
      cParts,
      buildRawFacetedRing(0.046, 0.011, 6, 12, 1.0),
      TONE.giltBronze,
      0,
      -0.14,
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
      cParts,
      buildRawFacetedRing(0.046, 0.011, 6, 12, 1.0),
      TONE.giltBronze,
      0,
      -0.1 - len,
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
    // Hanging cord + diamond gilded wind-catcher paddle below tube
    placeTonePart(
      cParts,
      buildRawTurnedLoft(
        [
          { y: -0.22 - len, rx: 0.007 },
          { y: -0.12 - len, rx: 0.007 },
        ],
        6,
      ),
      TONE.antiqueBronze,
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
      cParts,
      buildRawBipyramid(0.052, 0.016, 0.078, 0.09, 6),
      TONE.giltBronze,
      0,
      -0.28 - len,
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

    chimeStaticList.push(mergeSculptedGeos(cParts, true, true));

    // Tiny luminous gold-dawn gem inlaid in wind-catcher
    const glowParts: THREE.BufferGeometry[] = [];
    placeLuminousPart(
      glowParts,
      buildRawBipyramid(0.026, 0.022, 0.04, 0.04, 6),
      [0.9, 0.84, 0.44],
      [0.8, 0.56, 0.18],
      0,
      -0.28 - len,
      0,
    );
    chimeGlowList.push(mergeSculptedGeos(glowParts, false));
  }

  return {
    staticBody: mergeSculptedGeos(parts, true, false),
    finialGemGlow: mergeSculptedGeos(finialGlowParts, false),
    brazierEmberBed: buildUvEmberDiskGeo(0.28, 0.05, 20, 4),
    brazierFlameGeo: buildUvBonfireFlameGeo(0.2, 0.48, true),
    chimeStaticGeos: [
      chimeStaticList[0],
      chimeStaticList[1],
      chimeStaticList[2],
      chimeStaticList[3],
      chimeStaticList[4],
    ],
    chimeGlowGeos: [
      chimeGlowList[0],
      chimeGlowList[1],
      chimeGlowList[2],
      chimeGlowList[3],
      chimeGlowList[4],
    ],
    silkRibbonOuter: buildUvSilkRibbonGeo(0.16, 1.38, 4, 18),
    silkRibbonInner: buildUvSilkRibbonGeo(0.135, 1.16, 4, 16),
    solarMoteGeo: bakeLuminousGeo(
      buildRawBipyramid(0.026, 0.026, 0.052, 0.04, 6),
      [0.9, 0.84, 0.44],
      [0.84, 0.56, 0.18],
    ),
  };
}

/**
 * 4. Eclipse Remembrance Altar (`eclipse_remembrance_altar`, ~2.90m W x 3.35m H, minY = 0.000)
 */
function buildEclipseAltarGeos(): EclipseAltarGeos {
  const parts: THREE.BufferGeometry[] = [];
  const pylonGlowParts: THREE.BufferGeometry[] = [];

  // A. Two-Tier Stepped Octagonal Dark-Basalt Ritual Hearth (minY = 0.000..0.52m)
  // Tier 1: Wide octagonal basalt foundation platform
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.48, rz: 1.44 },
        { y: 0.18, rx: 1.45, rz: 1.41 },
        { y: 0.25, rx: 1.36, rz: 1.32 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.basaltDark,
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
  // Proud antique-gold trim molding around Tier 1 lip
  placeTonePart(parts, buildRawFacetedRing(1.36, 0.028, 6, 16, 0.9), TONE.eclipseGold, 0, 0.245, 0);

  // 8 corner obsidian buttress studs grounding Tier 1 corners
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.16, 0.28, 0.18, 0.032, { topTaperX: 0.72, topTaperZ: 0.72 }),
      TONE.obsidianPitch,
      Math.sin(a) * 1.41,
      0,
      Math.cos(a) * 1.38,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // Tier 2: Open-rimmed octagonal ritual hearth basin (y = 0.24..0.54m, recessed interior pit down to y = 0.36m)
  placeTonePart(
    parts,
    buildRawOpenBowl(
      [
        [1.06, 0.24],
        [1.04, 0.44],
        [0.98, 0.54],
      ],
      [
        [0.68, 0.54],
        [0.64, 0.42],
        [0.62, 0.36],
      ],
      8,
      Math.PI / 8,
    ),
    TONE.basaltMid,
  );
  // Proud burnished-gold inner hearth rim collar & 8 gold rune rivets
  placeTonePart(parts, buildRawFacetedRing(0.7, 0.026, 6, 16, 0.85), TONE.eclipseGold, 0, 0.535, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      parts,
      buildRawBipyramid(0.034, 0.034, 0.032, 0.02, 6),
      TONE.boneGold,
      Math.sin(a) * 0.83,
      0.545,
      Math.cos(a) * 0.83,
    );
  }

  // B. Twin Dramatic Curved Obsidian Horn-Pylons (x = +-1.12m, y = 0..3.34m, outward->inward sweep)
  const pylonZ = -0.04;
  for (let side = -1; side <= 1; side += 2) {
    // Grounded stepped obsidian pylon footing (minY = 0.000)
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.46, 0.44, 0.48, 0.06, { topTaperX: 0.84, topTaperZ: 0.84 }),
      TONE.obsidianPitch,
      side * 1.12,
      0,
      pylonZ,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Gold base collar band
    placeTonePart(
      parts,
      buildRawChamferedBlock(0.42, 0.09, 0.44, 0.026),
      TONE.eclipseGold,
      side * 1.12,
      0.38,
      pylonZ,
    );

    // Dramatic outward-then-inward sweeping crescent horn-pylon
    // At y = 1.62m (central flame height), inner wall sits at |x| ≈ 1.24m (> 0.50m radial air-gap outside r=0.72m ring!)
    const hornPts: [number, number, number][] = [];
    const hornHW: number[] = [];
    const hornHT: number[] = [];
    const hSegs = 14;
    for (let s = 0; s <= hSegs; s++) {
      const f = s / hSegs;
      const y = lerp(0.4, 3.34, f);
      // Sweep outward to +-1.43m around mid-height, then hook cleanly inward to +-0.76m at tip
      const outArc = Math.sin(Math.pow(f, 0.82) * Math.PI) * 0.36;
      const inHook = Math.pow(f, 2.3) * 0.42;
      const x = side * (1.12 + outArc - inHook);
      const z = pylonZ - Math.sin(f * Math.PI) * 0.06;
      hornPts.push([x, y, z]);
      hornHW.push(lerp(0.165, 0.022, Math.pow(f, 1.15)));
      hornHT.push(lerp(0.175, 0.024, Math.pow(f, 1.15)));
    }
    placeTonePart(parts, buildRawSweptRib(hornPts, hornHW, hornHT), TONE.obsidianPitch);

    // 4 proud burnished-gold collar bands wrapping each curved obsidian horn-pylon
    const collarFracs: readonly number[] = [0.22, 0.44, 0.66, 0.84];
    for (let c = 0; c < collarFracs.length; c++) {
      const cf = collarFracs[c];
      const idxF = Math.min(hSegs - 1, Math.floor(cf * hSegs));
      const p0 = hornPts[idxF];
      const p1 = hornPts[idxF + 1];
      const slopeX = p1[0] - p0[0];
      const slopeY = p1[1] - p0[1];
      const tiltZ = -Math.atan2(slopeX, slopeY);
      const rad = lerp(0.155, 0.062, cf);
      placeTonePart(
        parts,
        buildRawFacetedRing(rad, 0.026, 6, 12, 1.25),
        TONE.eclipseGold,
        p0[0],
        p0[1],
        p0[2],
        0,
        0,
        tiltZ,
      );
    }

    // Glowing amethyst-violet rune seam inlaid proudly along the inner concave face of each horn
    const seamPts: [number, number, number][] = [];
    const seamHW: number[] = [];
    const seamHT: number[] = [];
    for (let s = 2; s <= hSegs - 2; s++) {
      const f = s / hSegs;
      const hp = hornPts[s];
      const innerOff = lerp(0.14, 0.055, f);
      seamPts.push([hp[0] - side * innerOff, hp[1], hp[2] + 0.02]);
      seamHW.push(0.018);
      seamHT.push(0.018);
    }
    placeLuminousPart(
      pylonGlowParts,
      buildRawSweptRib(seamPts, seamHW, seamHT),
      [0.84, 0.48, 0.9],
      [0.54, 0.16, 0.84],
    );
  }

  // C. Levitating Coiled Fractured-Gold Sword-Spire (`remembrancePivot`, local y = -0.64..+0.84m)
  const swordParts: THREE.BufferGeometry[] = [];
  const swordGlowParts: THREE.BufferGeometry[] = [];
  const spireRings: TurnedRing[] = [];
  for (let r = 0; r <= 14; r++) {
    const f = r / 14;
    const y = lerp(-0.62, 0.42, f);
    const waveX = Math.sin(f * Math.PI * 3.0) * 0.032 * Math.sin(f * Math.PI);
    const waveZ = Math.cos(f * Math.PI * 3.0) * 0.024 * Math.sin(f * Math.PI);
    const w = lerp(0.016, 0.072, Math.pow(f, 0.6));
    const th = lerp(0.012, 0.028, Math.pow(f, 0.55));
    spireRings.push({ y, rx: w, rz: th, xOff: waveX, zOff: waveZ, twist: f * Math.PI * 2.2 });
  }
  placeTonePart(
    swordParts,
    buildRawTurnedLoft(spireRings, 4),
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
  // Dark-obsidian outer coiled spine entwined around the fractured-gold blade
  const coilPts: [number, number, number][] = [];
  for (let s = 0; s <= 16; s++) {
    const f = s / 16;
    const ang = f * TAU * 1.75;
    const rad = lerp(0.03, 0.074, f);
    coilPts.push([Math.sin(ang) * rad, lerp(-0.48, 0.36, f), Math.cos(ang) * rad]);
  }
  placeTonePart(
    swordParts,
    buildRawSweptRib(coilPts, [0.015], [0.013]),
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
  // Sweeping crescent-winged antique-gold crossguard (local y = +0.44m)
  const wingGuardPts: [number, number, number][] = [
    [-0.28, 0.54, 0],
    [-0.16, 0.42, 0],
    [0, 0.44, 0],
    [0.16, 0.42, 0],
    [0.28, 0.54, 0],
  ];
  placeTonePart(
    swordParts,
    buildRawSweptRib(wingGuardPts, [0.016, 0.03, 0.044, 0.03, 0.016], [0.018, 0.028, 0.038, 0.028, 0.018]),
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
  // Obsidian-and-gold grip & diamond pommel finial (local y = +0.46..+0.84m)
  placeTonePart(
    swordParts,
    buildRawTurnedLoft(
      [
        { y: 0.46, rx: 0.03 },
        { y: 0.62, rx: 0.024 },
        { y: 0.72, rx: 0.032 },
        { y: 0.78, rx: 0.056 },
        { y: 0.85, rx: 0.014 },
      ],
      6,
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
  // Glowing amethyst-gold fracture seam core along sword-spire
  placeLuminousPart(
    swordGlowParts,
    buildRawBipyramid(0.038, 0.038, 0.48, 0.54, 6),
    [0.9, 0.68, 0.9],
    [0.82, 0.56, 0.24],
    0,
    -0.06,
    0,
  );

  // D. Counter-Rotating Beveled Bone-Gold Ash Rings (Outer r = 0.72m, Inner r = 0.50m — crisp non-overlapping radii!)
  const outerRingParts: THREE.BufferGeometry[] = [];
  const outerRingGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    outerRingParts,
    buildRawFacetedRing(0.72, 0.036, 8, 28, 0.78),
    TONE.boneGold,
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
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      outerRingParts,
      buildRawBipyramid(0.024, 0.024, 0.055, 0.022, 6),
      TONE.eclipseGold,
      Math.cos(a) * 0.76,
      0,
      Math.sin(a) * 0.76,
      0,
      -a,
      -Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    placeLuminousPart(
      outerRingGlowParts,
      buildRawBipyramid(0.032, 0.032, 0.036, 0.036, 6),
      [0.9, 0.68, 0.9],
      [0.82, 0.56, 0.22],
      Math.cos(a) * 0.72,
      0,
      Math.sin(a) * 0.72,
    );
  }

  const innerRingParts: THREE.BufferGeometry[] = [];
  const innerRingGlowParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    innerRingParts,
    buildRawFacetedRing(0.5, 0.03, 8, 24, 0.82),
    TONE.boneGold,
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
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    placeTonePart(
      innerRingParts,
      buildRawBipyramid(0.02, 0.02, 0.042, 0.02, 6),
      TONE.obsidianPitch,
      Math.cos(a) * 0.535,
      0,
      Math.sin(a) * 0.535,
      0,
      -a,
      -Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeLuminousPart(
      innerRingGlowParts,
      buildRawBipyramid(0.028, 0.028, 0.032, 0.032, 6),
      [0.9, 0.78, 0.36],
      [0.72, 0.3, 0.86],
      Math.cos(a) * 0.5,
      0,
      Math.sin(a) * 0.5,
    );
  }

  return {
    staticBody: mergeSculptedGeos(parts, true, false),
    pylonRuneGlow: mergeSculptedGeos(pylonGlowParts, false),
    hearthRingDisk: buildUvEmberDiskGeo(0.63, 0.0, 24, 3),
    swordStatic: mergeSculptedGeos(swordParts, true, true),
    swordFractureGlow: mergeSculptedGeos(swordGlowParts, false),
    remembranceFlameGeo: buildUvBonfireFlameGeo(0.36, 1.32, true),
    ashRingOuterStatic: mergeSculptedGeos(outerRingParts, true, true),
    ashRingOuterGlow: mergeSculptedGeos(outerRingGlowParts, false),
    ashRingInnerStatic: mergeSculptedGeos(innerRingParts, true, true),
    ashRingInnerGlow: mergeSculptedGeos(innerRingGlowParts, false),
    eclipseMoteGeo: bakeLuminousGeo(
      buildRawBipyramid(0.028, 0.028, 0.056, 0.044, 6),
      [0.88, 0.54, 0.9],
      [0.86, 0.62, 0.24],
    ),
  };
}

function buildAllSharedCampShrinesGeos(): SharedCampShrinesGeos {
  return {
    hearth: buildHearthBonfireGeos(),
    frost: buildFrostLanternGeos(),
    sky: buildSkyWindchimeGeos(),
    eclipse: buildEclipseAltarGeos(),
  };
}

// ============================================================================
// 8. Pooled Slot Rig Interfaces
// ============================================================================

interface HearthSlotRig {
  root: THREE.Group;
  bonfireFlamePivot: THREE.Group;
  hearthSparksPivot: THREE.Group;
  sparks: THREE.Mesh[];
  wayfarerLanternPivot: THREE.Group;
  emberBedMat: THREE.ShaderMaterial;
  flameMat: THREE.ShaderMaterial;
  lanternAuraMat: THREE.ShaderMaterial;
  bladeRuneMat: THREE.MeshBasicMaterial;
  lanternGlassMat: THREE.MeshBasicMaterial;
  sparkMat: THREE.MeshBasicMaterial;
}

interface FrostSlotRig {
  root: THREE.Group;
  cryoLanternPivot: THREE.Group;
  frostMotesPivot: THREE.Group;
  motes: THREE.Mesh[];
  hearthHaloMat: THREE.ShaderMaterial;
  cryoAuraMat: THREE.ShaderMaterial;
  runeStoneMat: THREE.MeshBasicMaterial;
  cryoCrystalMat: THREE.MeshBasicMaterial;
  moteMat: THREE.MeshBasicMaterial;
}

interface SkySlotRig {
  root: THREE.Group;
  chimePivots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  brazierFlamePivot: THREE.Group;
  solarMotesPivot: THREE.Group;
  motes: THREE.Mesh[];
  ribbonMats: [THREE.ShaderMaterial, THREE.ShaderMaterial, THREE.ShaderMaterial, THREE.ShaderMaterial];
  brazierEmberMat: THREE.ShaderMaterial;
  brazierFlameMat: THREE.ShaderMaterial;
  finialGemMat: THREE.MeshBasicMaterial;
  chimeGlowMat: THREE.MeshBasicMaterial;
  moteMat: THREE.MeshBasicMaterial;
}

interface EclipseSlotRig {
  root: THREE.Group;
  remembrancePivot: THREE.Group;
  remembranceFlamePivot: THREE.Group;
  ashRingOuterPivot: THREE.Group;
  ashRingInnerPivot: THREE.Group;
  eclipseMotesPivot: THREE.Group;
  motes: THREE.Mesh[];
  hearthRingMat: THREE.ShaderMaterial;
  flameMat: THREE.ShaderMaterial;
  pylonRuneMat: THREE.MeshBasicMaterial;
  swordGlowMat: THREE.MeshBasicMaterial;
  ringGlowMat: THREE.MeshBasicMaterial;
  moteMat: THREE.MeshBasicMaterial;
}

interface ShrineSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  targetKindle: number;
  kindleFactor: number;
  proximityFactor: number;
  root: THREE.Group;
  hearth: HearthSlotRig;
  frost: FrostSlotRig;
  sky: SkySlotRig;
  eclipse: EclipseSlotRig;
}

// ============================================================================
// 9. CampShrinesView Pooled Renderer Class
// ============================================================================

export class CampShrinesView {
  readonly group: THREE.Group;
  readonly maxShrines: number;

  private readonly sharedGeos: SharedCampShrinesGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: ShrineSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | CampShrinesViewOptions,
    opts?: CampShrinesViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: CampShrinesViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as CampShrinesViewOptions;
    }

    const rawMax = resolvedOpts?.maxShrines;
    this.maxShrines =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.floor(rawMax), 0, 64)
        : CAMP_SHRINES_DEFAULT_POOL_SIZE;

    this.group = new THREE.Group();
    this.group.name = 'CampShrinesView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedCampShrinesGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxShrines);
    for (let i = 0; i < this.maxShrines; i++) {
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
    const { hearth: h, frost: f, sky: s, eclipse: e } = this.sharedGeos;

    this.trackGeo(h.staticBody);
    this.trackGeo(h.bladeRuneGlow);
    this.trackGeo(h.emberBed);
    this.trackGeo(h.flameGeo);
    this.trackGeo(h.sparkGeo);
    this.trackGeo(h.lanternFrame);
    this.trackGeo(h.lanternGlassGlow);
    this.trackGeo(h.lanternAura);

    this.trackGeo(f.staticBody);
    this.trackGeo(f.runeStoneGlow);
    this.trackGeo(f.hearthHalo);
    this.trackGeo(f.cryoCageStatic);
    this.trackGeo(f.cryoCrystalGlow);
    this.trackGeo(f.cryoAuraShell);
    this.trackGeo(f.frostMoteGeo);

    this.trackGeo(s.staticBody);
    this.trackGeo(s.finialGemGlow);
    this.trackGeo(s.brazierEmberBed);
    this.trackGeo(s.brazierFlameGeo);
    for (let i = 0; i < CHIME_COUNT; i++) {
      this.trackGeo(s.chimeStaticGeos[i]);
      this.trackGeo(s.chimeGlowGeos[i]);
    }
    this.trackGeo(s.silkRibbonOuter);
    this.trackGeo(s.silkRibbonInner);
    this.trackGeo(s.solarMoteGeo);

    this.trackGeo(e.staticBody);
    this.trackGeo(e.pylonRuneGlow);
    this.trackGeo(e.hearthRingDisk);
    this.trackGeo(e.swordStatic);
    this.trackGeo(e.swordFractureGlow);
    this.trackGeo(e.remembranceFlameGeo);
    this.trackGeo(e.ashRingOuterStatic);
    this.trackGeo(e.ashRingOuterGlow);
    this.trackGeo(e.ashRingInnerStatic);
    this.trackGeo(e.ashRingInnerGlow);
    this.trackGeo(e.eclipseMoteGeo);
  }

  private createSlot(index: number): ShrineSlot {
    const { hearth: hg, frost: fg, sky: sg, eclipse: eg } = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `campShrineSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Hearth Bonfire Shrine (`hearth_bonfire_shrine`)
    // ------------------------------------------------------------------------
    const hearthRoot = new THREE.Group();
    hearthRoot.name = 'hearth_bonfire_shrine';
    hearthRoot.visible = false;

    const hearthBodyMesh = new THREE.Mesh(hg.staticBody, this.sharedStaticMat);
    hearthBodyMesh.name = 'hearthStoneAndTripodBody';
    hearthBodyMesh.frustumCulled = false;

    const hearthBladeRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.72, 0.88, 0.24),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const hearthBladeRuneMesh = new THREE.Mesh(hg.bladeRuneGlow, hearthBladeRuneMat);
    hearthBladeRuneMesh.name = 'hearthRitualBladeRunes';
    hearthBladeRuneMesh.frustumCulled = false;

    const hearthEmberBedMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: EMBER_BED_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uAshColor: { value: new THREE.Color(0.11, 0.08, 0.08) },
          uEmberDeep: { value: new THREE.Color(1.48, 0.3, 0.06) },
          uEmberBright: { value: new THREE.Color(1.74, 1.04, 0.22) },
        },
      }),
    );
    const hearthEmberBedMesh = new THREE.Mesh(hg.emberBed, hearthEmberBedMat);
    hearthEmberBedMesh.name = 'hearthEmberAshBed';
    hearthEmberBedMesh.position.set(0, 0.135, 0);
    hearthEmberBedMesh.frustumCulled = false;

    const bonfireFlamePivot = new THREE.Group();
    bonfireFlamePivot.name = 'bonfireFlamePivot';
    bonfireFlamePivot.position.set(0, 0.22, 0);
    const hearthFlameMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: BONFIRE_FLAME_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uAbyssalMode: { value: 0.0 },
          uCoreColor: { value: new THREE.Color(1.52, 0.24, 0.05) },
          uMidColor: { value: new THREE.Color(1.74, 0.66, 0.12) },
          uRimColor: { value: new THREE.Color(HEARTH_MAX_HDR, 1.24, 0.28) },
        },
      }),
    );
    const hearthFlameMesh = new THREE.Mesh(hg.flameGeo, hearthFlameMat);
    hearthFlameMesh.name = 'hearthBonfireFlame';
    hearthFlameMesh.renderOrder = 3;
    hearthFlameMesh.frustumCulled = false;
    bonfireFlamePivot.add(hearthFlameMesh);

    const hearthSparksPivot = new THREE.Group();
    hearthSparksPivot.name = 'hearthSparksPivot';
    const hearthSparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.76, 1.12, 0.26),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const hearthSparks: THREE.Mesh[] = [];
    for (let m = 0; m < SPARK_MOTE_COUNT; m++) {
      const sp = new THREE.Mesh(hg.sparkGeo, hearthSparkMat);
      sp.name = `hearthSpark_${m}`;
      sp.renderOrder = 4;
      sp.frustumCulled = false;
      hearthSparksPivot.add(sp);
      hearthSparks.push(sp);
    }

    const wayfarerLanternPivot = new THREE.Group();
    wayfarerLanternPivot.name = 'wayfarerLanternPivot';
    wayfarerLanternPivot.position.set(1.47, 2.5, -0.06);
    const lanternFrameMesh = new THREE.Mesh(hg.lanternFrame, this.sharedStaticMat);
    lanternFrameMesh.name = 'wayfarerLanternFrame';
    lanternFrameMesh.frustumCulled = false;
    const lanternGlassMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.74, 1.18, 0.36),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const lanternGlassMesh = new THREE.Mesh(hg.lanternGlassGlow, lanternGlassMat);
    lanternGlassMesh.name = 'wayfarerLanternGlassCore';
    lanternGlassMesh.frustumCulled = false;
    const lanternAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: CRYO_LANTERN_AURA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uOuterColor: { value: new THREE.Color(1.62, 0.84, 0.2) },
          uInnerColor: { value: new THREE.Color(1.74, 1.24, 0.42) },
        },
      }),
    );
    const lanternAuraMesh = new THREE.Mesh(hg.lanternAura, lanternAuraMat);
    lanternAuraMesh.name = 'wayfarerLanternHalo';
    lanternAuraMesh.position.set(0, -0.3, 0);
    lanternAuraMesh.renderOrder = 3;
    lanternAuraMesh.frustumCulled = false;
    wayfarerLanternPivot.add(lanternFrameMesh, lanternGlassMesh, lanternAuraMesh);

    hearthRoot.add(
      hearthBodyMesh,
      hearthBladeRuneMesh,
      hearthEmberBedMesh,
      bonfireFlamePivot,
      hearthSparksPivot,
      wayfarerLanternPivot,
    );
    root.add(hearthRoot);

    const hearthRig: HearthSlotRig = {
      root: hearthRoot,
      bonfireFlamePivot,
      hearthSparksPivot,
      sparks: hearthSparks,
      wayfarerLanternPivot,
      emberBedMat: hearthEmberBedMat,
      flameMat: hearthFlameMat,
      lanternAuraMat,
      bladeRuneMat: hearthBladeRuneMat,
      lanternGlassMat,
      sparkMat: hearthSparkMat,
    };

    // ------------------------------------------------------------------------
    // Kind 1: Frost Lantern Camp (`frost_lantern_camp`)
    // ------------------------------------------------------------------------
    const frostRoot = new THREE.Group();
    frostRoot.name = 'frost_lantern_camp';
    frostRoot.visible = false;

    const frostBodyMesh = new THREE.Mesh(fg.staticBody, this.sharedStaticMat);
    frostBodyMesh.name = 'frostCairnTripodAndBenchBody';
    frostBodyMesh.frustumCulled = false;

    const frostRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.56, 1.48, 1.74),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const frostRuneMesh = new THREE.Mesh(fg.runeStoneGlow, frostRuneMat);
    frostRuneMesh.name = 'frostStandingRuneInlays';
    frostRuneMesh.frustumCulled = false;

    const frostHearthHaloMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: ECLIPSE_HEARTH_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uAshColor: { value: new THREE.Color(0.12, 0.2, 0.3) },
          uRingColor: { value: new THREE.Color(0.42, 1.38, 1.72) },
          uAccentColor: { value: new THREE.Color(0.76, 1.62, FROST_MAX_HDR) },
        },
      }),
    );
    const frostHearthHaloMesh = new THREE.Mesh(fg.hearthHalo, frostHearthHaloMat);
    frostHearthHaloMesh.name = 'frostHearthPadHalo';
    frostHearthHaloMesh.position.set(-0.18, 0.146, 0.08);
    frostHearthHaloMesh.renderOrder = 2;
    frostHearthHaloMesh.frustumCulled = false;

    const cryoLanternPivot = new THREE.Group();
    cryoLanternPivot.name = 'cryoLanternPivot';
    cryoLanternPivot.position.set(-0.18, 2.42, 0.08);
    const cryoCageMesh = new THREE.Mesh(fg.cryoCageStatic, this.sharedStaticMat);
    cryoCageMesh.name = 'cryoLanternSilverCage';
    cryoCageMesh.frustumCulled = false;
    const cryoCrystalMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.62, 1.54, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const cryoCrystalMesh = new THREE.Mesh(fg.cryoCrystalGlow, cryoCrystalMat);
    cryoCrystalMesh.name = 'cryoHearthCrystalCore';
    cryoCrystalMesh.frustumCulled = false;
    const cryoAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: CRYO_LANTERN_AURA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uOuterColor: { value: new THREE.Color(0.38, 1.32, 1.72) },
          uInnerColor: { value: new THREE.Color(0.76, 1.62, FROST_MAX_HDR) },
        },
      }),
    );
    const cryoAuraMesh = new THREE.Mesh(fg.cryoAuraShell, cryoAuraMat);
    cryoAuraMesh.name = 'cryoLanternAuraShell';
    cryoAuraMesh.position.set(0, -0.52, 0);
    cryoAuraMesh.renderOrder = 3;
    cryoAuraMesh.frustumCulled = false;
    cryoLanternPivot.add(cryoCageMesh, cryoCrystalMesh, cryoAuraMesh);

    const frostMotesPivot = new THREE.Group();
    frostMotesPivot.name = 'frostMotesPivot';
    frostMotesPivot.position.set(-0.18, 1.9, 0.08);
    const frostMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.68, 1.56, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const frostMotes: THREE.Mesh[] = [];
    for (let m = 0; m < SPARK_MOTE_COUNT; m++) {
      const fm = new THREE.Mesh(fg.frostMoteGeo, frostMoteMat);
      fm.name = `frostOrbitMote_${m}`;
      fm.renderOrder = 4;
      fm.frustumCulled = false;
      frostMotesPivot.add(fm);
      frostMotes.push(fm);
    }

    frostRoot.add(
      frostBodyMesh,
      frostRuneMesh,
      frostHearthHaloMesh,
      cryoLanternPivot,
      frostMotesPivot,
    );
    root.add(frostRoot);

    const frostRig: FrostSlotRig = {
      root: frostRoot,
      cryoLanternPivot,
      frostMotesPivot,
      motes: frostMotes,
      hearthHaloMat: frostHearthHaloMat,
      cryoAuraMat,
      runeStoneMat: frostRuneMat,
      cryoCrystalMat,
      moteMat: frostMoteMat,
    };

    // ------------------------------------------------------------------------
    // Kind 2: Sky Windchime Perch (`sky_windchime_perch`)
    // ------------------------------------------------------------------------
    const skyRoot = new THREE.Group();
    skyRoot.name = 'sky_windchime_perch';
    skyRoot.visible = false;

    const skyBodyMesh = new THREE.Mesh(sg.staticBody, this.sharedStaticMat);
    skyBodyMesh.name = 'skyMarblePlinthArchAndBrazier';
    skyBodyMesh.frustumCulled = false;

    const skyFinialGemMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(SKY_MAX_HDR, 1.46, 0.56),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const skyFinialGemMesh = new THREE.Mesh(sg.finialGemGlow, skyFinialGemMat);
    skyFinialGemMesh.name = 'skySolarCrescentGem';
    skyFinialGemMesh.frustumCulled = false;

    // 5 Articulated Swinging Fluted Bronze Windchime Tubes across crossbar
    const skyChimeGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(SKY_MAX_HDR, 1.42, 0.52),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const chimePivotList: THREE.Group[] = [];
    for (let i = 0; i < CHIME_COUNT; i++) {
      const cp = new THREE.Group();
      cp.name = `chimePivot_${i}`;
      cp.position.set(CHIME_X[i], 2.48, -0.18);
      const tubeMesh = new THREE.Mesh(sg.chimeStaticGeos[i], this.sharedStaticMat);
      tubeMesh.name = `skyWindchimeTube_${i}`;
      tubeMesh.frustumCulled = false;
      const catcherGlowMesh = new THREE.Mesh(sg.chimeGlowGeos[i], skyChimeGlowMat);
      catcherGlowMesh.name = `skyWindchimeCatcherGem_${i}`;
      catcherGlowMesh.frustumCulled = false;
      cp.add(tubeMesh, catcherGlowMesh);
      skyRoot.add(cp);
      chimePivotList.push(cp);
    }

    // 4 Vertex-Animated Silk Prayer Ribbons suspended from outer arch eaves (clear of chimes!)
    const silkRibbonsGroup = new THREE.Group();
    silkRibbonsGroup.name = 'silkRibbonsGroup';
    const ribbonSpecs: readonly {
      name: string;
      x: number;
      y: number;
      z: number;
      ry: number;
      outer: boolean;
      azure: boolean;
      phaseOff: number;
    }[] = [
      { name: 'silkRibbonOuterL', x: -1.42, y: 2.58, z: -0.18, ry: 0.14, outer: true, azure: true, phaseOff: 0.0 },
      { name: 'silkRibbonInnerL', x: -1.22, y: 2.45, z: -0.36, ry: 0.28, outer: false, azure: false, phaseOff: 1.4 },
      { name: 'silkRibbonInnerR', x: 1.22, y: 2.45, z: -0.36, ry: -0.28, outer: false, azure: false, phaseOff: 2.9 },
      { name: 'silkRibbonOuterR', x: 1.42, y: 2.58, z: -0.18, ry: -0.14, outer: true, azure: true, phaseOff: 4.3 },
    ];
    const ribbonMatList: THREE.ShaderMaterial[] = [];
    for (let i = 0; i < ribbonSpecs.length; i++) {
      const rs = ribbonSpecs[i];
      const rMat = this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: SILK_RIBBON_VERT,
          fragmentShader: SILK_RIBBON_FRAG,
          transparent: true,
          depthWrite: true,
          side: THREE.DoubleSide,
          toneMapped: false,
          blending: THREE.NormalBlending,
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: rs.phaseOff },
            uKindle: { value: 1.0 },
            uBaseColor: {
              value: rs.azure
                ? new THREE.Color(0.24, 0.62, 1.18)
                : new THREE.Color(1.22, 0.72, 0.18),
            },
            uTrimColor: {
              value: rs.azure
                ? new THREE.Color(1.56, 1.18, 0.34)
                : new THREE.Color(0.42, 0.96, 1.46),
            },
          },
        }),
      );
      const rMesh = new THREE.Mesh(rs.outer ? sg.silkRibbonOuter : sg.silkRibbonInner, rMat);
      rMesh.name = rs.name;
      rMesh.position.set(rs.x, rs.y, rs.z);
      rMesh.rotation.set(0, rs.ry, 0);
      rMesh.frustumCulled = false;
      silkRibbonsGroup.add(rMesh);
      ribbonMatList.push(rMat);
    }

    // Gilded Sun-Brazier Dawn-Fire Embers, Compact Flame & Solar Motes
    const brazierEmberMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: EMBER_BED_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uAshColor: { value: new THREE.Color(0.2, 0.14, 0.08) },
          uEmberDeep: { value: new THREE.Color(1.56, 0.88, 0.18) },
          uEmberBright: { value: new THREE.Color(SKY_MAX_HDR, 1.42, 0.44) },
        },
      }),
    );
    const brazierEmberMesh = new THREE.Mesh(sg.brazierEmberBed, brazierEmberMat);
    brazierEmberMesh.name = 'skySunBrazierEmberBed';
    brazierEmberMesh.position.set(0, 0.98, 0.46);
    brazierEmberMesh.frustumCulled = false;

    const brazierFlamePivot = new THREE.Group();
    brazierFlamePivot.name = 'skyBrazierFlamePivot';
    brazierFlamePivot.position.set(0, 1.0, 0.46);
    const brazierFlameMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: BONFIRE_FLAME_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uAbyssalMode: { value: 0.0 },
          uCoreColor: { value: new THREE.Color(1.58, 0.56, 0.1) },
          uMidColor: { value: new THREE.Color(SKY_MAX_HDR, 1.12, 0.24) },
          uRimColor: { value: new THREE.Color(SKY_MAX_HDR, 1.5, 0.52) },
        },
      }),
    );
    const brazierFlameMesh = new THREE.Mesh(sg.brazierFlameGeo, brazierFlameMat);
    brazierFlameMesh.name = 'skySunBrazierFlame';
    brazierFlameMesh.renderOrder = 3;
    brazierFlameMesh.frustumCulled = false;
    brazierFlamePivot.add(brazierFlameMesh);

    const solarMotesPivot = new THREE.Group();
    solarMotesPivot.name = 'solarMotesPivot';
    solarMotesPivot.position.set(0, 1.08, 0.46);
    const solarMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(SKY_MAX_HDR, 1.44, 0.48),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const solarMotes: THREE.Mesh[] = [];
    for (let m = 0; m < SPARK_MOTE_COUNT; m++) {
      const sm = new THREE.Mesh(sg.solarMoteGeo, solarMoteMat);
      sm.name = `skySolarMote_${m}`;
      sm.renderOrder = 4;
      sm.frustumCulled = false;
      solarMotesPivot.add(sm);
      solarMotes.push(sm);
    }

    skyRoot.add(
      skyBodyMesh,
      skyFinialGemMesh,
      silkRibbonsGroup,
      brazierEmberMesh,
      brazierFlamePivot,
      solarMotesPivot,
    );
    root.add(skyRoot);

    const skyRig: SkySlotRig = {
      root: skyRoot,
      chimePivots: [
        chimePivotList[0],
        chimePivotList[1],
        chimePivotList[2],
        chimePivotList[3],
        chimePivotList[4],
      ],
      brazierFlamePivot,
      solarMotesPivot,
      motes: solarMotes,
      ribbonMats: [ribbonMatList[0], ribbonMatList[1], ribbonMatList[2], ribbonMatList[3]],
      brazierEmberMat,
      brazierFlameMat,
      finialGemMat: skyFinialGemMat,
      chimeGlowMat: skyChimeGlowMat,
      moteMat: solarMoteMat,
    };

    // ------------------------------------------------------------------------
    // Kind 3: Eclipse Remembrance Altar (`eclipse_remembrance_altar`)
    // ------------------------------------------------------------------------
    const eclipseRoot = new THREE.Group();
    eclipseRoot.name = 'eclipse_remembrance_altar';
    eclipseRoot.visible = false;

    const eclipseBodyMesh = new THREE.Mesh(eg.staticBody, this.sharedStaticMat);
    eclipseBodyMesh.name = 'eclipseBasaltHearthAndObsidianHorns';
    eclipseBodyMesh.frustumCulled = false;

    const eclipsePylonRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.42, 0.56, 1.76),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const eclipsePylonRuneMesh = new THREE.Mesh(eg.pylonRuneGlow, eclipsePylonRuneMat);
    eclipsePylonRuneMesh.name = 'eclipseObsidianHornRuneSeams';
    eclipsePylonRuneMesh.frustumCulled = false;

    const eclipseHearthRingMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: ECLIPSE_HEARTH_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uAshColor: { value: new THREE.Color(0.08, 0.05, 0.14) },
          uRingColor: { value: new THREE.Color(1.36, 0.44, 1.74) },
          uAccentColor: { value: new THREE.Color(1.76, 1.24, 0.4) },
        },
      }),
    );
    const eclipseHearthRingMesh = new THREE.Mesh(eg.hearthRingDisk, eclipseHearthRingMat);
    eclipseHearthRingMesh.name = 'eclipseRecessedAshHearthRing';
    eclipseHearthRingMesh.position.set(0, 0.415, 0);
    eclipseHearthRingMesh.frustumCulled = false;

    // Levitating Coiled Fractured-Gold Sword-Spire & Abyssal-Amethyst Remembrance Flame (`remembrancePivot`)
    const remembrancePivot = new THREE.Group();
    remembrancePivot.name = 'remembrancePivot';
    remembrancePivot.position.set(0, 1.62, 0);

    const eclipseSwordMesh = new THREE.Mesh(eg.swordStatic, this.sharedStaticMat);
    eclipseSwordMesh.name = 'eclipseFracturedGoldSwordSpire';
    eclipseSwordMesh.frustumCulled = false;

    const eclipseSwordGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(ECLIPSE_MAX_HDR, 1.12, 1.68),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const eclipseSwordGlowMesh = new THREE.Mesh(eg.swordFractureGlow, eclipseSwordGlowMat);
    eclipseSwordGlowMesh.name = 'eclipseSwordFractureCore';
    eclipseSwordGlowMesh.frustumCulled = false;

    const remembranceFlamePivot = new THREE.Group();
    remembranceFlamePivot.name = 'remembranceFlamePivot';
    remembranceFlamePivot.position.set(0, -0.46, 0);
    const eclipseFlameMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_UV_VERT,
        fragmentShader: BONFIRE_FLAME_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uKindle: { value: 1.0 },
          uAbyssalMode: { value: 1.0 },
          uCoreColor: { value: new THREE.Color(0.24, 0.08, 0.48) },
          uMidColor: { value: new THREE.Color(1.38, 0.42, 1.76) },
          uRimColor: { value: new THREE.Color(ECLIPSE_MAX_HDR, 1.32, 0.44) },
        },
      }),
    );
    const eclipseFlameMesh = new THREE.Mesh(eg.remembranceFlameGeo, eclipseFlameMat);
    eclipseFlameMesh.name = 'eclipseRemembranceFlame';
    eclipseFlameMesh.renderOrder = 3;
    eclipseFlameMesh.frustumCulled = false;
    remembranceFlamePivot.add(eclipseFlameMesh);

    remembrancePivot.add(eclipseSwordMesh, eclipseSwordGlowMesh, remembranceFlamePivot);

    // Two Counter-Rotating Beveled Bone-Gold Ash Rings (`ashRingOuterPivot` r=0.72, `ashRingInnerPivot` r=0.50)
    const eclipseRingGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.74, 1.18, 0.48),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );

    const ashRingOuterPivot = new THREE.Group();
    ashRingOuterPivot.name = 'ashRingOuterPivot';
    ashRingOuterPivot.position.set(0, 1.62, 0);
    const ashOuterMesh = new THREE.Mesh(eg.ashRingOuterStatic, this.sharedStaticMat);
    ashOuterMesh.name = 'eclipseAshRingOuter';
    ashOuterMesh.frustumCulled = false;
    const ashOuterGlowMesh = new THREE.Mesh(eg.ashRingOuterGlow, eclipseRingGlowMat);
    ashOuterGlowMesh.name = 'eclipseAshRingOuterPips';
    ashOuterGlowMesh.frustumCulled = false;
    ashRingOuterPivot.add(ashOuterMesh, ashOuterGlowMesh);

    const ashRingInnerPivot = new THREE.Group();
    ashRingInnerPivot.name = 'ashRingInnerPivot';
    ashRingInnerPivot.position.set(0, 1.62, 0);
    const ashInnerMesh = new THREE.Mesh(eg.ashRingInnerStatic, this.sharedStaticMat);
    ashInnerMesh.name = 'eclipseAshRingInner';
    ashInnerMesh.frustumCulled = false;
    const ashInnerGlowMesh = new THREE.Mesh(eg.ashRingInnerGlow, eclipseRingGlowMat);
    ashInnerGlowMesh.name = 'eclipseAshRingInnerPips';
    ashInnerGlowMesh.frustumCulled = false;
    ashRingInnerPivot.add(ashInnerMesh, ashInnerGlowMesh);

    // 6 Rising Abyssal Ember Motes
    const eclipseMotesPivot = new THREE.Group();
    eclipseMotesPivot.name = 'eclipseMotesPivot';
    const eclipseMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.56, 0.86, 1.76),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const eclipseMotes: THREE.Mesh[] = [];
    for (let m = 0; m < SPARK_MOTE_COUNT; m++) {
      const em = new THREE.Mesh(eg.eclipseMoteGeo, eclipseMoteMat);
      em.name = `eclipseAshMote_${m}`;
      em.renderOrder = 4;
      em.frustumCulled = false;
      eclipseMotesPivot.add(em);
      eclipseMotes.push(em);
    }

    eclipseRoot.add(
      eclipseBodyMesh,
      eclipsePylonRuneMesh,
      eclipseHearthRingMesh,
      remembrancePivot,
      ashRingOuterPivot,
      ashRingInnerPivot,
      eclipseMotesPivot,
    );
    root.add(eclipseRoot);

    const eclipseRig: EclipseSlotRig = {
      root: eclipseRoot,
      remembrancePivot,
      remembranceFlamePivot,
      ashRingOuterPivot,
      ashRingInnerPivot,
      eclipseMotesPivot,
      motes: eclipseMotes,
      hearthRingMat: eclipseHearthRingMat,
      flameMat: eclipseFlameMat,
      pylonRuneMat: eclipsePylonRuneMat,
      swordGlowMat: eclipseSwordGlowMat,
      ringGlowMat: eclipseRingGlowMat,
      moteMat: eclipseMoteMat,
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
      targetKindle: 1,
      kindleFactor: 1,
      proximityFactor: 0,
      root,
      hearth: hearthRig,
      frost: frostRig,
      sky: skyRig,
      eclipse: eclipseRig,
    };
  }

  private bindSlot(slot: ShrineSlot, entry: CampShrineInstance, kindIdx: number): void {
    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : 1.0;
    const targetKindle = resolveTargetKindle(entry);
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
    slot.targetKindle = targetKindle;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    slot.hearth.root.visible = kindIdx === 0;
    slot.frost.root.visible = kindIdx === 1;
    slot.sky.root.visible = kindIdx === 2;
    slot.eclipse.root.visible = kindIdx === 3;

    if (entry.snapKindle === true) {
      slot.kindleFactor = targetKindle;
    } else if (changedKindOrId) {
      slot.kindleFactor = entry.snapKindle === false ? 0 : targetKindle;
    }

    if (changedKindOrId) {
      slot.proximityFactor = 0;
      const basePhase = safeSeed * TAU;
      slot.hearth.emberBedMat.uniforms.uPhase.value = basePhase;
      slot.hearth.flameMat.uniforms.uPhase.value = basePhase;
      slot.hearth.lanternAuraMat.uniforms.uPhase.value = basePhase * 1.15;

      slot.frost.hearthHaloMat.uniforms.uPhase.value = basePhase;
      slot.frost.cryoAuraMat.uniforms.uPhase.value = basePhase * 1.2;

      slot.sky.brazierEmberMat.uniforms.uPhase.value = basePhase;
      slot.sky.brazierFlameMat.uniforms.uPhase.value = basePhase * 1.1;
      for (let i = 0; i < 4; i++) {
        slot.sky.ribbonMats[i].uniforms.uPhase.value = basePhase + i * 1.45;
      }

      slot.eclipse.hearthRingMat.uniforms.uPhase.value = basePhase;
      slot.eclipse.flameMat.uniforms.uPhase.value = basePhase * 1.12;
    }
  }

  private resetSlot(slot: ShrineSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.targetKindle = 0;
    slot.kindleFactor = 0;
    slot.proximityFactor = 0;
    slot.root.visible = false;
    slot.hearth.root.visible = false;
    slot.frost.root.visible = false;
    slot.sky.root.visible = false;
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

  setShrine(entry: CampShrineInstance): boolean {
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

  removeShrine(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncShrines(
    entries: readonly CampShrineInstance[],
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

      // Smoothly ramp `kindleFactor` toward `targetKindle` over `dt`
      if (safeDt > 0 && slot.kindleFactor !== slot.targetKindle) {
        const diff = slot.targetKindle - slot.kindleFactor;
        const rampRate = diff > 0 ? 1.35 : 1.85;
        const maxStep = safeDt * rampRate;
        if (Math.abs(diff) <= maxStep) {
          slot.kindleFactor = slot.targetKindle;
        } else {
          slot.kindleFactor = clamp(slot.kindleFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      // Compute subtle warm proximity presence boost within CAMP_SHRINES_PROXIMITY_RADIUS (9.0m)
      let targetProx = 0;
      if (hasCamPos) {
        const dx = cx - slot.x;
        const dy = hasCamY ? cy - slot.y : 0;
        const dz = cz - slot.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < CAMP_SHRINES_PROXIMITY_RADIUS) {
          targetProx = smoothstep(CAMP_SHRINES_PROXIMITY_RADIUS, 1.8, dist);
        }
      }
      slot.proximityFactor = clamp(lerp(slot.proximityFactor, targetProx, proxSmooth), 0, 1);

      this.animateSlot(slot, safeTime);
    }
  }

  private animateSlot(slot: ShrineSlot, time: number): void {
    const kindIdx = slot.kindIdx;
    if (kindIdx < 0 || kindIdx > 3) return;

    const k = clamp(slot.kindleFactor, 0, 1);
    const prox = clamp(slot.proximityFactor, 0, 1) * k;
    const phase = slot.seed * TAU;
    const breath = 0.92 + 0.08 * Math.sin(time * 3.1 + phase);
    // Warm presence boost strictly bounded so every HDR output remains <= rig maxHdr <= 1.78
    const lumFactor = clamp(lerp(0.24, 0.9, k) + prox * 0.1, 0.2, 1.0) * breath;

    if (kindIdx === 0) {
      // Kind 0: Hearth Bonfire Shrine
      const rig = slot.hearth;
      const effKindle = clamp(k + prox * 0.12, 0, 1);

      rig.emberBedMat.uniforms.uTime.value = time;
      rig.emberBedMat.uniforms.uKindle.value = effKindle;

      const flameActive = k > 0.025;
      rig.bonfireFlamePivot.visible = flameActive;
      if (flameActive) {
        const fScaleXZ = lerp(0.42, 1.0 + prox * 0.06, k);
        const fScaleY = lerp(0.18, 1.0 + prox * 0.08, k) * (0.95 + 0.05 * Math.sin(time * 8.4 + phase));
        rig.bonfireFlamePivot.scale.set(fScaleXZ, fScaleY, fScaleXZ);
        rig.bonfireFlamePivot.rotation.set(
          Math.sin(time * 2.9 + phase) * 0.04,
          time * 0.45 + phase,
          Math.cos(time * 2.3 + phase) * 0.04,
        );
        rig.flameMat.uniforms.uTime.value = time;
        rig.flameMat.uniforms.uKindle.value = effKindle;
      }

      rig.hearthSparksPivot.visible = flameActive;
      if (flameActive) {
        for (let m = 0; m < SPARK_MOTE_COUNT; m++) {
          const sp = rig.sparks[m];
          const frac = m / SPARK_MOTE_COUNT;
          const cyc = (time * 0.38 + frac + slot.seed) % 1.0;
          const ang = frac * TAU + time * 1.45 + cyc * 2.8 + phase;
          const rad = lerp(0.16, 0.42, cyc);
          sp.position.set(
            Math.cos(ang) * rad,
            0.36 + cyc * lerp(0.75, 1.68, k),
            Math.sin(ang) * rad,
          );
          sp.rotation.set(time * 2.2 + m, ang, time * 1.8 + m);
          const sc = Math.max(0.05, Math.sin(cyc * Math.PI) * lerp(0.4, 1.15, k));
          sp.scale.set(sc, sc, sc);
        }
      }

      // Gently swaying forged-iron wayfarer lantern
      rig.wayfarerLanternPivot.rotation.set(
        Math.sin(time * 1.65 + phase) * 0.055,
        Math.sin(time * 0.9 + phase) * 0.06,
        Math.cos(time * 1.38 + phase * 1.2) * 0.07,
      );
      rig.lanternAuraMat.uniforms.uTime.value = time;
      rig.lanternAuraMat.uniforms.uKindle.value = clamp(0.28 + 0.72 * effKindle, 0, 1);

      setClampedRGB(SCRATCH_COLOR, 1.72 * lumFactor, 0.88 * lumFactor, 0.24 * lumFactor, HEARTH_MAX_HDR);
      rig.bladeRuneMat.color.copy(SCRATCH_COLOR);
      const lanternLum = clamp(lerp(0.45, 0.92, k) + prox * 0.08, 0.38, 1.0) * breath;
      setClampedRGB(SCRATCH_COLOR, 1.74 * lanternLum, 1.18 * lanternLum, 0.36 * lanternLum, HEARTH_MAX_HDR);
      rig.lanternGlassMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 1.76 * lumFactor, 1.12 * lumFactor, 0.26 * lumFactor, HEARTH_MAX_HDR);
      rig.sparkMat.color.copy(SCRATCH_COLOR);
      return;
    }

    if (kindIdx === 1) {
      // Kind 1: Frost Lantern Camp
      const rig = slot.frost;
      const effKindle = clamp(k + prox * 0.12, 0, 1);

      rig.hearthHaloMat.uniforms.uTime.value = time;
      rig.hearthHaloMat.uniforms.uKindle.value = effKindle;

      // Gently swinging suspended faceted cryo-hearth lantern
      rig.cryoLanternPivot.rotation.set(
        Math.sin(time * 1.45 + phase) * 0.05,
        time * 0.35 + phase,
        Math.cos(time * 1.2 + phase * 1.3) * 0.06,
      );
      rig.cryoAuraMat.uniforms.uTime.value = time;
      rig.cryoAuraMat.uniforms.uKindle.value = effKindle;

      // 6 orbiting faceted frost motes circling cleanly outside lantern cage (r = 0.48..0.60m > 0.30m cage!)
      const motesActive = k > 0.03;
      rig.frostMotesPivot.visible = motesActive;
      if (motesActive) {
        const orbitSpeed = lerp(0.55, 1.25, k) + prox * 0.3;
        for (let m = 0; m < SPARK_MOTE_COUNT; m++) {
          const fm = rig.motes[m];
          const frac = m / SPARK_MOTE_COUNT;
          const ang = frac * TAU + time * orbitSpeed + phase;
          const rad = 0.5 + 0.09 * Math.sin(time * 1.7 + m * 1.5);
          const my = Math.sin(time * 2.1 + frac * TAU + phase) * 0.28;
          fm.position.set(Math.cos(ang) * rad, my, Math.sin(ang) * rad);
          fm.rotation.set(time * 1.9 + m, ang, time * 1.4 + m);
          const sc = lerp(0.45, 1.05 + prox * 0.15, k) * (0.82 + 0.18 * Math.sin(time * 3.4 + m));
          fm.scale.set(sc, sc, sc);
        }
      }

      setClampedRGB(SCRATCH_COLOR, 0.56 * lumFactor, 1.48 * lumFactor, 1.74 * lumFactor, FROST_MAX_HDR);
      rig.runeStoneMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 0.62 * lumFactor, 1.54 * lumFactor, FROST_MAX_HDR * lumFactor, FROST_MAX_HDR);
      rig.cryoCrystalMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 0.68 * lumFactor, 1.56 * lumFactor, FROST_MAX_HDR * lumFactor, FROST_MAX_HDR);
      rig.moteMat.color.copy(SCRATCH_COLOR);
      return;
    }

    if (kindIdx === 2) {
      // Kind 2: Sky Windchime Perch
      const rig = slot.sky;
      const effKindle = clamp(k + prox * 0.12, 0, 1);

      // 5 articulated fluted bronze windchimes swinging asynchronously with harmonic breeze phases
      const windAmp = lerp(0.055, 0.115, k) + prox * 0.025;
      for (let i = 0; i < CHIME_COUNT; i++) {
        const freq = CHIME_FREQS[i];
        const chPhase = phase + i * 1.18;
        const swingZ = Math.sin(time * freq + chPhase) * windAmp;
        const swingX = Math.cos(time * (freq * 0.78) + chPhase * 1.3) * (windAmp * 0.65);
        const twistY = Math.sin(time * (freq * 0.55) + chPhase) * 0.14;
        rig.chimePivots[i].rotation.set(swingX, twistY, swingZ);
      }

      // 4 flowing vertex-animated silk prayer ribbons
      for (let i = 0; i < 4; i++) {
        rig.ribbonMats[i].uniforms.uTime.value = time;
        rig.ribbonMats[i].uniforms.uKindle.value = effKindle;
      }

      // Gilded sun-brazier dawn-fire embers & compact solar flame
      rig.brazierEmberMat.uniforms.uTime.value = time;
      rig.brazierEmberMat.uniforms.uKindle.value = effKindle;

      const flameActive = k > 0.025;
      rig.brazierFlamePivot.visible = flameActive;
      if (flameActive) {
        const fScale = lerp(0.35, 1.0 + prox * 0.08, k);
        rig.brazierFlamePivot.scale.set(fScale, fScale * (0.95 + 0.05 * Math.sin(time * 7.5 + phase)), fScale);
        rig.brazierFlamePivot.rotation.set(0, time * 0.55 + phase, 0);
        rig.brazierFlameMat.uniforms.uTime.value = time;
        rig.brazierFlameMat.uniforms.uKindle.value = effKindle;
      }

      rig.solarMotesPivot.visible = flameActive;
      if (flameActive) {
        for (let m = 0; m < SPARK_MOTE_COUNT; m++) {
          const sm = rig.motes[m];
          const frac = m / SPARK_MOTE_COUNT;
          const cyc = (time * 0.34 + frac + slot.seed) % 1.0;
          const ang = frac * TAU + time * 1.2 + cyc * 2.2 + phase;
          const rad = lerp(0.1, 0.28, cyc);
          sm.position.set(Math.cos(ang) * rad, cyc * lerp(0.55, 1.25, k), Math.sin(ang) * rad);
          sm.rotation.set(time * 1.8 + m, ang, time * 1.5 + m);
          const sc = Math.max(0.05, Math.sin(cyc * Math.PI) * lerp(0.45, 1.05, k));
          sm.scale.set(sc, sc, sc);
        }
      }

      setClampedRGB(SCRATCH_COLOR, SKY_MAX_HDR * lumFactor, 1.46 * lumFactor, 0.56 * lumFactor, SKY_MAX_HDR);
      rig.finialGemMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, SKY_MAX_HDR * lumFactor, 1.42 * lumFactor, 0.52 * lumFactor, SKY_MAX_HDR);
      rig.chimeGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, SKY_MAX_HDR * lumFactor, 1.44 * lumFactor, 0.48 * lumFactor, SKY_MAX_HDR);
      rig.moteMat.color.copy(SCRATCH_COLOR);
      return;
    }

    // Kind 3: Eclipse Remembrance Altar
    const rig = slot.eclipse;
    const effKindle = clamp(k + prox * 0.12, 0, 1);

    rig.hearthRingMat.uniforms.uTime.value = time;
    rig.hearthRingMat.uniforms.uKindle.value = effKindle;

    // Levitating coiled fractured-gold sword-spire & dark-core amethyst Remembrance Flame
    const hoverBob = Math.sin(time * 2.0 + phase) * (0.045 + 0.03 * k);
    rig.remembrancePivot.position.set(0, 1.62 + hoverBob, 0);
    rig.remembrancePivot.rotation.set(
      Math.sin(time * 1.3 + phase) * 0.04,
      time * lerp(0.25, 0.65, k) + phase,
      Math.cos(time * 1.1 + phase) * 0.035,
    );

    const flameActive = k > 0.025;
    rig.remembranceFlamePivot.visible = flameActive;
    if (flameActive) {
      const fScale = lerp(0.38, 1.0 + prox * 0.08, k);
      rig.remembranceFlamePivot.scale.set(fScale, fScale * (0.95 + 0.05 * Math.sin(time * 7.8 + phase)), fScale);
      rig.flameMat.uniforms.uTime.value = time;
      rig.flameMat.uniforms.uKindle.value = effKindle;
    }

    // Counter-rotating beveled bone-gold ash rings (non-overlapping r=0.72 & r=0.50)
    const ringSpeed = lerp(0.32, 0.95, k) + prox * 0.25;
    rig.ashRingOuterPivot.position.set(0, 1.62 + hoverBob * 0.6, 0);
    rig.ashRingOuterPivot.rotation.set(
      0.38 + Math.sin(time * 0.85 + phase) * 0.08,
      time * ringSpeed + phase,
      -0.22 + Math.cos(time * 0.72 + phase) * 0.07,
    );

    rig.ashRingInnerPivot.position.set(0, 1.62 + hoverBob * 0.8, 0);
    rig.ashRingInnerPivot.rotation.set(
      -0.46 + Math.cos(time * 0.92 + phase) * 0.09,
      -time * (ringSpeed * 1.35) - phase,
      0.3 + Math.sin(time * 0.8 + phase) * 0.08,
    );

    // 6 rising abyssal ember motes
    rig.eclipseMotesPivot.visible = flameActive;
    if (flameActive) {
      for (let m = 0; m < SPARK_MOTE_COUNT; m++) {
        const em = rig.motes[m];
        const frac = m / SPARK_MOTE_COUNT;
        const cyc = (time * 0.32 + frac + slot.seed) % 1.0;
        const ang = frac * TAU - time * 1.15 + cyc * 2.6 + phase;
        const rad = lerp(0.32, 0.62, Math.sin(cyc * Math.PI));
        em.position.set(Math.cos(ang) * rad, 0.56 + cyc * lerp(1.1, 2.2, k), Math.sin(ang) * rad);
        em.rotation.set(time * 2.0 + m, ang, time * 1.6 + m);
        const sc = Math.max(0.05, Math.sin(cyc * Math.PI) * lerp(0.45, 1.12, k));
        em.scale.set(sc, sc, sc);
      }
    }

    setClampedRGB(SCRATCH_COLOR, 1.42 * lumFactor, 0.56 * lumFactor, 1.76 * lumFactor, ECLIPSE_MAX_HDR);
    rig.pylonRuneMat.color.copy(SCRATCH_COLOR);
    setClampedRGB(SCRATCH_COLOR, ECLIPSE_MAX_HDR * lumFactor, 1.12 * lumFactor, 1.68 * lumFactor, ECLIPSE_MAX_HDR);
    rig.swordGlowMat.color.copy(SCRATCH_COLOR);
    setClampedRGB(SCRATCH_COLOR, 1.74 * lumFactor, 1.18 * lumFactor, 0.48 * lumFactor, ECLIPSE_MAX_HDR);
    rig.ringGlowMat.color.copy(SCRATCH_COLOR);
    setClampedRGB(SCRATCH_COLOR, 1.56 * lumFactor, 0.86 * lumFactor, 1.76 * lumFactor, ECLIPSE_MAX_HDR);
    rig.moteMat.color.copy(SCRATCH_COLOR);
  }

  getKindleFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].kindleFactor;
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
