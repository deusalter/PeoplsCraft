// Sculpted 3D Sanctuary Oath-Braziers & Grand Elemental Hearths (`SanctuaryBraziersView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental sanctuary oath-braziers and grand elemental hearths across PeoplsCraft biomes
// (front facing +Z, strict flush grounding minY = 0.0000, width ~2.5m-2.7m, height ~3.35m-3.65m):
//   1. Solar Hearth Brazier (`solar_hearth_brazier`, Dawn Terrace — Sunfire Hearth Warmth,
//      auraRadiusM = 18, ~2.6m W x 3.45m H, minY = 0.0000):
//      - 3-tier concentric beveled circular ivory-limestone & antique-bronze plinth
//        (y = 0.00..0.52m, R = 1.28m) with front (+Z) oath-plaque riser & bronze rim collars.
//      - 3 sculpted S-curved lion-claw bronze tripod legs (30/150/270 deg, y = 0.48..1.72m)
//        with 3-toed lion paws, acanthus scroll haunches, central bronze finial urn, and
//        scalloped stretcher ring.
//      - Deep 16-flute hammered antique-gold & bronze hearth fire-bowl (y = 1.48..2.18m,
//        R = 0.96m) encircled by 12 proud embossed sunburst relief medallions and filled with
//        mounded glowing ember coals (<= 1.72 HDR).
//      - Layered 8-blade sculpted S-curved multi-tongue licking flame bouquet (`flamePivot`
//        at y = 2.08..3.45m, `SOLAR_FLAME_TONGUE_FRAG`, NormalBlending, <= 1.78 HDR) plus
//        10 rising faceted golden ember sparks (`emberSparksPivot`, <= 1.76 HDR).
//   2. Glacial Cairn Brazier (`glacial_cairn_brazier`, Frost Courtyard — Cryo-Ember Ward,
//      auraRadiusM = 16, ~2.5m W x 3.35m H, minY = 0.0000):
//      - 2-tier beveled dark frost-granite hexagonal cairn pedestal (y = 0.00..0.68m,
//        R = 1.24m) anchored by 6 faceted blue-ice corner shards & hammered-silver cleats.
//      - 6 sweeping carved interlocking dark-slate & hammered-silver cradle prongs
//        (y = 0.62..2.22m) linked by a chevron silver collar & sapphire keystone bosses.
//      - Faceted 12-sided sapphire-crystal & frost-silver ice-ember hearth basin
//        (y = 1.45..2.15m, R = 0.86m) brimming with glowing glacial cryo-coals (<= 1.74 HDR).
//      - Swirling 7-blade S-curved blue-white cryo-fire tongues (`cryoFlamePivot` at
//        y = 1.98..3.35m, `CRYO_FLAME_TONGUE_FRAG`, NormalBlending, <= 1.76 HDR), 8 orbiting
//        diamond frost-spark motes (`frostSparksPivot` at y = 2.45m, R = 1.12m, <= 1.74 HDR),
//        and an ultra-sheer wispy cold mist collar (`coldMistMesh` at y = 1.88..2.32m,
//        alpha <= 0.22, `GLACIAL_MIST_COLLAR_FRAG`, NormalBlending, <= 1.74 HDR).
//   3. Tempest Arc Brazier (`tempest_arc_brazier`, Sky Walk — Storm-Coil Vigor,
//      auraRadiusM = 20, ~2.7m W x 3.65m H, minY = 0.0000):
//      - 2-tier chamfered octagonal storm-slate & riveted copper base (y = 0.00..0.72m,
//        R = 1.32m) with 4 cardinal copper inductor capacitors and central induction dish
//        (y = 1.56..1.86m, <= 1.74 HDR).
//      - 4 cantilevered riveted dragon-bronze & verdigris-copper conductor claws
//        (45/135/225/315 deg, y = 0.68..3.18m, bowing to R = 1.24m and curving inward to
//        copper corona-sphere tips at R = 0.84m, y = 3.08m).
//      - Levitating brass-and-cobalt Tesla hearth core (`teslaCorePivot` centered at
//        (0, 2.48, 0), R = 0.34m -> >= 50cm clear of all 4 claws!) with counter-rotating
//        outer & inner brass gyro-rings around a faceted cobalt-cyan storm heart (<= 1.76 HDR).
//      - High-tessellation (segs = 28 >= 24) organic curved plasma lightning filaments
//        (`arcFilamentsMesh` + `TEMPEST_ARC_FILAMENT_FRAG`, NormalBlending, <= 1.78 HDR —
//        4 claw-tip-to-core + 4 high-arc claw-to-claw using safe monotonic angles + 1 central
//        dish-to-core induction stream, zero sawtooth zigzags, zero claw clipping) and 8
//        swirling cobalt-gold gale sparks (`galeSparksPivot`, <= 1.76 HDR).
//   4. Nightlord Censer Brazier (`nightlord_censer_brazier`, Abyssal Cloister — Dusk-Incense
//      Resolve, auraRadiusM = 22, ~2.7m W x 3.60m H, minY = 0.0000):
//      - 3-tier chamfered dark volcanic-basalt octagonal dais (y = 0.00..0.58m, R = 1.32m)
//        inlaid with burnished-gold eclipse ticks & recessed violet rune channels (<= 1.74 HDR).
//      - 4 arched fluted Gothic volcanic-obsidian & gold stanchions (45/135/225/315 deg,
//        y = 0.54..2.38m) anchored into the dais and gripping the colossal incense cauldron.
//      - Monumental 16-flute perforated dark-gold & obsidian incense cauldron (y = 1.32..2.32m,
//        R = 0.94m) inlaid with 12 glowing pale-violet incense vents (<= 1.76 HDR) and 4
//        sculpted eclipsed golden crescent rim ornaments seated solidly INTO the cauldron lip
//        (0/90/180/270 deg, zero floating tips!).
//      - 5 graceful high-tessellation (segs = 26) S-spiraling velvet-violet incense ribbon
//        plumes + sheer inner grazing-Fresnel curling incense wisp (`incensePlumesMesh` +
//        `DUSK_INCENSE_PLUME_FRAG`, NormalBlending, depthWrite: false, alpha <= 0.22,
//        <= 1.78 HDR) and 8 slow-orbiting obsidian-and-gold ash motes (`ashMotesPivot`).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, fluted, beveled, turned, ribbed, and swept sculpted geometry.
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`SANCTUARY_BRAZIER_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) on ALL geometry.
//   - Zero per-frame heap allocations inside `setBrazier`, `place`, `removeBrazier`,
//     `syncBraziers`, `setBrazierKindled`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type SanctuaryBrazierKind =
  | 'solar_hearth_brazier'
  | 'glacial_cairn_brazier'
  | 'tempest_arc_brazier'
  | 'nightlord_censer_brazier';

export const SANCTUARY_BRAZIER_MAX_HDR = 1.8;
export const SANCTUARY_BRAZIER_PROXIMITY_RADIUS = 16.0;
export const SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE = 8;
export const SANCTUARY_BRAZIER_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const SANCTUARY_BRAZIER_MAX_VERT_COLOR = 0.9;

export const SANCTUARY_BRAZIER_KINDS = [
  'solar_hearth_brazier',
  'glacial_cairn_brazier',
  'tempest_arc_brazier',
  'nightlord_censer_brazier',
] as const;

export interface SanctuaryBrazierSpec {
  readonly kind: SanctuaryBrazierKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly auraRadiusM: number;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const SANCTUARY_BRAZIER_SPECS: Readonly<
  Record<SanctuaryBrazierKind, SanctuaryBrazierSpec>
> = {
  solar_hearth_brazier: {
    kind: 'solar_hearth_brazier',
    label: 'Solar Hearth Brazier',
    roleTheme: 'Dawn Terrace — Sunfire Hearth Warmth',
    auraRadiusM: 18,
    footprintRadius: 1.3,
    approxWidth: 2.6,
    approxHeight: 3.45,
    accentHex: 0xffb84d,
  },
  glacial_cairn_brazier: {
    kind: 'glacial_cairn_brazier',
    label: 'Glacial Cairn Brazier',
    roleTheme: 'Frost Courtyard — Cryo-Ember Ward',
    auraRadiusM: 16,
    footprintRadius: 1.25,
    approxWidth: 2.5,
    approxHeight: 3.35,
    accentHex: 0x6ce8ff,
  },
  tempest_arc_brazier: {
    kind: 'tempest_arc_brazier',
    label: 'Tempest Arc Brazier',
    roleTheme: 'Sky Walk — Storm-Coil Vigor',
    auraRadiusM: 20,
    footprintRadius: 1.35,
    approxWidth: 2.7,
    approxHeight: 3.65,
    accentHex: 0x56cbff,
  },
  nightlord_censer_brazier: {
    kind: 'nightlord_censer_brazier',
    label: 'Nightlord Censer Brazier',
    roleTheme: 'Abyssal Cloister — Dusk-Incense Resolve',
    auraRadiusM: 22,
    footprintRadius: 1.35,
    approxWidth: 2.7,
    approxHeight: 3.6,
    accentHex: 0xb660ff,
  },
};

export interface SanctuaryBrazierSlot {
  id: string;
  kind: SanctuaryBrazierKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  kindled?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface SanctuaryBrazierModelOptions {
  kindled?: boolean;
  activeBlend?: number;
}

export interface SanctuaryBraziersViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface SanctuaryBrazierModelHandle {
  readonly group: THREE.Group;
  readonly kind: SanctuaryBrazierKind;
  update(dt: number, time: number, kindledFactor?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < SANCTUARY_BRAZIER_TOP_CAP_MAX_LINEAR_LUMA (0.65)

const SOLAR_COAL_MAX_HDR = 1.72;
const SOLAR_FLAME_MAX_HDR = 1.78;
const SOLAR_SPARK_MAX_HDR = 1.76;

const GLACIAL_COAL_MAX_HDR = 1.74;
const GLACIAL_FLAME_MAX_HDR = 1.76;
const GLACIAL_SPARK_MAX_HDR = 1.74;
const GLACIAL_MIST_MAX_HDR = 1.74;

const TEMPEST_COIL_MAX_HDR = 1.74;
const TEMPEST_CORE_MAX_HDR = 1.76;
const TEMPEST_ARC_MAX_HDR = 1.78;
const TEMPEST_SPARK_MAX_HDR = 1.76;

const NIGHTLORD_RUNE_MAX_HDR = 1.74;
const NIGHTLORD_VENT_MAX_HDR = 1.76;
const NIGHTLORD_PLUME_MAX_HDR = 1.78;
const NIGHTLORD_ASH_MAX_HDR = 1.74;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'solar_hearth_brazier':
      return 0;
    case 'glacial_cairn_brazier':
      return 1;
    case 'tempest_arc_brazier':
      return 2;
    case 'nightlord_censer_brazier':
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
  maxVal = SANCTUARY_BRAZIER_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, SANCTUARY_BRAZIER_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Sanctuary Braziers Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Solar Hearth Brazier (Ivory Limestone, Warm Marble, Antique Bronze, Hammered Gold, Charred Coal)
  ivoryLimestone: { base: [0.64, 0.59, 0.5], rim: [0.81, 0.76, 0.65], ao: 0.28, spec: 0.22, rimStr: 0.36 },
  ivoryWarmMid: { base: [0.5, 0.45, 0.37], rim: [0.71, 0.65, 0.55], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  ivoryShadow: { base: [0.33, 0.29, 0.24], rim: [0.55, 0.49, 0.41], ao: 0.36, spec: 0.18, rimStr: 0.4 },
  darkBronze: { base: [0.24, 0.17, 0.1], rim: [0.58, 0.43, 0.22], ao: 0.32, spec: 0.54, rimStr: 0.48 },
  antiqueBronze: { base: [0.43, 0.3, 0.14], rim: [0.75, 0.56, 0.29], ao: 0.26, spec: 0.56, rimStr: 0.48 },
  hammeredGold: { base: [0.72, 0.54, 0.19], rim: [0.89, 0.75, 0.38], ao: 0.2, spec: 0.6, rimStr: 0.46 },
  charredCoal: { base: [0.11, 0.09, 0.09], rim: [0.48, 0.22, 0.12], ao: 0.38, spec: 0.24, rimStr: 0.48 },

  // 2. Glacial Cairn Brazier (Frost Granite, Dark Slate, Hammered Silver, Sapphire Crystal, Frost Ice)
  frostGraniteDark: { base: [0.15, 0.19, 0.27], rim: [0.42, 0.51, 0.64], ao: 0.36, spec: 0.22, rimStr: 0.44 },
  frostGraniteMid: { base: [0.26, 0.32, 0.42], rim: [0.54, 0.64, 0.77], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  carvedSlate: { base: [0.18, 0.23, 0.32], rim: [0.48, 0.59, 0.74], ao: 0.34, spec: 0.28, rimStr: 0.46 },
  hammeredSilver: { base: [0.52, 0.58, 0.68], rim: [0.81, 0.87, 0.93], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  sapphireCrystal: { base: [0.11, 0.38, 0.72], rim: [0.46, 0.82, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.56 },
  deepSapphire: { base: [0.08, 0.22, 0.52], rim: [0.36, 0.68, 0.9], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  frostIceFacet: { base: [0.31, 0.61, 0.81], rim: [0.68, 0.88, 0.95], ao: 0.2, spec: 0.6, rimStr: 0.52 },
  frostedShale: { base: [0.12, 0.16, 0.24], rim: [0.36, 0.56, 0.76], ao: 0.36, spec: 0.28, rimStr: 0.48 },

  // 3. Tempest Arc Brazier (Storm Slate, Dragon Bronze, Verdigris Copper, Riveted Copper, Antique Brass)
  stormSlateDark: { base: [0.15, 0.2, 0.29], rim: [0.43, 0.52, 0.66], ao: 0.36, spec: 0.24, rimStr: 0.46 },
  stormSlateMid: { base: [0.24, 0.31, 0.42], rim: [0.53, 0.63, 0.77], ao: 0.32, spec: 0.26, rimStr: 0.44 },
  dragonBronze: { base: [0.32, 0.23, 0.12], rim: [0.66, 0.49, 0.25], ao: 0.28, spec: 0.56, rimStr: 0.48 },
  rivetedCopper: { base: [0.56, 0.3, 0.17], rim: [0.84, 0.56, 0.35], ao: 0.24, spec: 0.58, rimStr: 0.5 },
  verdigrisCopper: { base: [0.15, 0.43, 0.4], rim: [0.44, 0.74, 0.7], ao: 0.28, spec: 0.48, rimStr: 0.48 },
  antiqueBrass: { base: [0.62, 0.47, 0.19], rim: [0.86, 0.72, 0.37], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  ceramicInsulator: { base: [0.42, 0.47, 0.55], rim: [0.7, 0.78, 0.88], ao: 0.26, spec: 0.36, rimStr: 0.44 },

  // 4. Nightlord Censer Brazier (Volcanic Basalt, Obsidian Pitch, Faceted Obsidian, Dark Gold, Eclipse Gold)
  volcanicBasalt: { base: [0.13, 0.12, 0.17], rim: [0.38, 0.33, 0.49], ao: 0.36, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.21, 0.19, 0.27], rim: [0.48, 0.42, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.5, 0.32, 0.72], ao: 0.32, spec: 0.58, rimStr: 0.56 },
  obsidianFacet: { base: [0.16, 0.13, 0.24], rim: [0.58, 0.4, 0.8], ao: 0.28, spec: 0.56, rimStr: 0.56 },
  darkGold: { base: [0.48, 0.35, 0.14], rim: [0.8, 0.62, 0.29], ao: 0.24, spec: 0.58, rimStr: 0.5 },
  eclipseGold: { base: [0.71, 0.53, 0.19], rim: [0.89, 0.73, 0.38], ao: 0.22, spec: 0.58, rimStr: 0.48 },
  censerAshBed: { base: [0.11, 0.09, 0.15], rim: [0.48, 0.28, 0.66], ao: 0.36, spec: 0.28, rimStr: 0.5 },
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR) : 0;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR);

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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, SANCTUARY_BRAZIER_MAX_VERT_COLOR);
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
 * Closed hollow polygonal bowl/ring/collar by revolving a `(r, y)` cross-section around Y.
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
 * Sweeps a beveled octagonal beam/rib/claw/stanchion cross-section along any 3D polyline.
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
 * Symmetric faceted bipyramidal gem/coal/spark/orb centered strictly at `(0, 0, 0)`.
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
 * Sculpted S-curved cupped 3D flame-tongue ribbon blade (pure `position + normal + uv`).
 * Maps `v = 0` at coal base to `v = 1` at flickering wispy tongue tip, and `u = 0..1` across
 * the cupped blade width so multi-tongue fire bouquets read crisply from every 360 deg angle.
 */
function buildUvFlameTongueBlade(opts: {
  baseX: number;
  baseY: number;
  baseZ: number;
  height: number;
  halfWidth: number;
  azimuth: number;
  leanOut: number;
  sWaveAmp: number;
  sWavePhase: number;
  cupDepth?: number;
  segs?: number;
}): THREE.BufferGeometry {
  const segs = opts.segs ?? 18;
  const cols = 4; // 5 vertices across width for smooth cupped 3D curvature
  const cupDepth = opts.cupDepth ?? opts.halfWidth * 0.24;

  const cA = Math.cos(opts.azimuth);
  const sA = Math.sin(opts.azimuth);
  // Tangent across blade width & outward normal perpendicular to blade
  const ux = cA;
  const uz = -sA;
  const nx = sA;
  const nz = cA;

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r <= segs; r++) {
    const v = r / segs;
    const y = opts.baseY + v * opts.height;
    // Broad lower flame belly tapering gracefully to a sharp licking tongue tip
    const widthEnv = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.78);
    const hw = Math.max(0.008, opts.halfWidth * (0.14 + 0.86 * widthEnv) * (1 - 0.88 * Math.pow(v, 2.2)));

    // Organic dual-axis S-wave curvature so every tongue dances uniquely in 3D space
    const lateralSway =
      Math.sin(v * Math.PI * 1.48 + opts.sWavePhase) * opts.sWaveAmp * smoothstep(0.0, 0.3, v);
    const radialSway =
      Math.sin(v * Math.PI * 1.12 + opts.sWavePhase * 1.37 + 0.9) * opts.sWaveAmp * 0.65 * v +
      opts.leanOut * Math.pow(v, 1.35);

    const cx = opts.baseX + ux * lateralSway + nx * radialSway;
    const cz = opts.baseZ + uz * lateralSway + nz * radialSway;

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const s = u * 2 - 1; // -1..+1 across blade
      const cup = cupDepth * (1 - s * s) * (1 - 0.65 * v);
      const px = cx + ux * (s * hw) + nx * cup;
      const pz = cz + uz * (s * hw) + nz * cup;
      pos.push(px, y, pz);
      uvs.push(u, v);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < segs; r++) {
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
 * High-tessellation UV-mapped organic curved tube along any 3D curve (pure `position + normal + uv`).
 * Used for smooth curved plasma lightning filaments (`segs >= 24`) that read cleanly from every angle.
 */
function buildUvCurvedFilamentTube(
  points: readonly (readonly [number, number, number])[],
  baseRadius: number,
  radialSides = 6,
  taperEnds = true,
): THREE.BufferGeometry {
  const nPts = points.length;
  const cols = radialSides + 1;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  let nx = 1;
  let ny = 0;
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

    const env = taperEnds ? 0.55 + 0.45 * Math.sin(v * Math.PI) : 1.0;
    const rad = Math.max(0.004, baseRadius * env);

    for (let s = 0; s <= radialSides; s++) {
      const u = s / radialSides;
      const a = u * TAU;
      const cA = Math.cos(a) * rad;
      const sA = Math.sin(a) * rad;
      pos.push(p[0] + nx * cA + bx * sA, p[1] + ny * cA + by * sA, p[2] + nz * cA + bz * sA);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < nPts - 1; i++) {
    const rowA = i * cols;
    const rowB = (i + 1) * cols;
    for (let s = 0; s < radialSides; s++) {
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

/**
 * UV-mapped flowing spiral incense ribbon swept along any 3D curve with organic ribbon twist.
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvSpiralIncenseRibbon(
  points: readonly (readonly [number, number, number])[],
  baseHalfWidth: number,
  tipHalfWidth: number,
  twistTurns = 0.75,
  twistPhase = 0,
): THREE.BufferGeometry {
  const nPts = points.length;
  const cols = 4; // 5 vertices across width for soft organic wave curl
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < nPts; i++) {
    const v = nPts > 1 ? i / (nPts - 1) : 0;
    const p = points[i];
    const swell = lerp(baseHalfWidth, tipHalfWidth, smoothstep(0.0, 0.48, v));
    const tipTaper = 1.0 - smoothstep(0.45, 1.0, v);
    const hw = Math.max(0.015, lerp(0.015, swell, Math.pow(tipTaper, 0.85)));
    const twistA = twistPhase + v * TAU * twistTurns;
    const cT = Math.cos(twistA);
    const sT = Math.sin(twistA);

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const s = u * 2 - 1;
      const cup = 0.018 * (1 - s * s) * (0.25 + 0.75 * tipTaper);
      pos.push(
        p[0] + cT * (s * hw) - sT * cup,
        p[1],
        p[2] + sT * (s * hw) + cT * cup,
      );
      uvs.push(u, v);
    }
  }

  const stride = cols + 1;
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

/**
 * UV-mapped low-hugging curved cryo-mist wisp ribbon curling gently inward around a basin
 * (`u` 0..1 along arc length, `v` 0..1 bottom to top, tapering softly at both ends).
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvCurvedMistRibbon(opts: {
  startAngle: number;
  arcSpan: number;
  baseY: number;
  maxHeight: number;
  baseRadius: number;
  inwardCurl: number;
  phase: number;
  arcSegs?: number;
  vertSegs?: number;
}): THREE.BufferGeometry {
  const arcSegs = opts.arcSegs ?? 22;
  const vertSegs = opts.vertSegs ?? 4;
  const cols = vertSegs + 1;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= arcSegs; i++) {
    const u = i / arcSegs;
    const a = opts.startAngle + u * opts.arcSpan;
    const arcEnv = Math.sin(u * Math.PI);
    const localH = opts.maxHeight * (0.34 + 0.66 * Math.pow(arcEnv, 0.85));
    const baseWaveY = Math.sin(u * Math.PI * 2.0 + opts.phase) * 0.032 * arcEnv;
    const baseWaveR = Math.sin(u * Math.PI * 1.5 + opts.phase) * 0.045 * arcEnv;

    for (let j = 0; j <= vertSegs; j++) {
      const v = j / vertSegs;
      const swirlA = a + v * 0.16;
      const r =
        opts.baseRadius +
        baseWaveR -
        v * opts.inwardCurl +
        Math.sin(u * Math.PI * 2.5 + v * 2.1 + opts.phase) * 0.022 * arcEnv;
      const y = opts.baseY + baseWaveY + v * localH;
      pos.push(Math.sin(swirlA) * r, y, Math.cos(swirlA) * r);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < arcSegs; i++) {
    const rowA = i * cols;
    const rowB = (i + 1) * cols;
    for (let j = 0; j < vertSegs; j++) {
      idx.push(rowA + j, rowA + j + 1, rowB + j);
      idx.push(rowA + j + 1, rowB + j + 1, rowB + j);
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

const SANCTUARY_BRAZIER_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Solar Hearth Brazier: Ragged Multi-Tongue Licking Solar Fire Cutout (`<= 1.78` HDR)
const SOLAR_FLAME_TONGUE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindled;
uniform vec3 uCrimsonEdge;
uniform vec3 uMoltenAmber;
uniform vec3 uGoldCore;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uKindled, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.85 + 2.45 * k) + uPhase;

  // Ragged S-wave centerline sway + dual-harmonic licking tongue cutouts
  float sway = (sin(v * 6.4 - t * 2.9) * 0.14 + sin(v * 11.2 - t * 4.6) * 0.06) * v;
  float xCentered = (u - 0.5) * 2.0 + sway;

  float sideLickA = sin(v * 9.5 - t * 3.8 + u * 3.14159) * 0.5 + 0.5;
  float sideLickB = sin(v * 16.0 - t * 5.7 - u * 4.2) * 0.5 + 0.5;
  float ragged = sideLickA * 0.62 + sideLickB * 0.38;

  // Width narrows upward into flickering wispy forked tips
  float maxHalfW = mix(0.88, 0.18, pow(v, 0.85)) * (0.72 + 0.36 * ragged);
  float radialDist = abs(xCentered) / max(0.08, maxHalfW);
  float coreMask = 1.0 - smoothstep(0.38, 1.0, radialDist);

  // Secondary wispy licking tongues near upper flanks
  float tipHeight = mix(0.56, 0.98, k) * (0.74 + 0.26 * ragged);
  float vertMask = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(tipHeight * 0.48, tipHeight, v));

  float flameShape = coreMask * vertMask * (0.58 + 0.42 * ragged);
  float intensity = flameShape * (0.34 + 0.66 * k);
  if (intensity < 0.035) discard;

  float heat = clamp((1.0 - v * 0.82) * (1.0 - radialDist * 0.42) * (0.48 + 0.52 * k), 0.0, 1.0);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.6);

  vec3 col = mix(uCrimsonEdge, uMoltenAmber, smoothstep(0.14, 0.68, heat + ragged * 0.18));
  col = mix(col, uGoldCore, smoothstep(0.46, 0.92, heat * (1.0 - fresnel * 0.35)));
  col = min(col, vec3(1.8));

  float alpha = clamp(intensity * (0.64 + 0.26 * k), 0.0, 0.88);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2. Glacial Cairn Brazier: Swirling Blue-White Cryo-Fire Tongue Cutout (`<= 1.76` HDR)
const CRYO_FLAME_TONGUE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindled;
uniform vec3 uDeepSapphire;
uniform vec3 uCryoCyan;
uniform vec3 uFrostCore;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uKindled, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.55 + 2.15 * k) + uPhase;

  float swirlSway = (sin(v * 5.8 - t * 2.4) * 0.16 + cos(v * 10.6 - t * 4.1) * 0.07) * v;
  float xCentered = (u - 0.5) * 2.0 + swirlSway;

  float shardWaveA = sin(v * 8.8 - t * 3.3 + u * 3.5) * 0.5 + 0.5;
  float shardWaveB = sin(v * 14.5 - t * 4.9 - u * 4.7) * 0.5 + 0.5;
  float ragged = shardWaveA * 0.6 + shardWaveB * 0.4;

  float maxHalfW = mix(0.84, 0.16, pow(v, 0.88)) * (0.7 + 0.38 * ragged);
  float radialDist = abs(xCentered) / max(0.08, maxHalfW);
  float coreMask = 1.0 - smoothstep(0.36, 1.0, radialDist);

  float tipHeight = mix(0.54, 0.98, k) * (0.72 + 0.28 * ragged);
  float vertMask = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(tipHeight * 0.46, tipHeight, v));

  float flameShape = coreMask * vertMask * (0.56 + 0.44 * ragged);
  float intensity = flameShape * (0.34 + 0.66 * k);
  if (intensity < 0.035) discard;

  float chillCore = clamp((1.0 - v * 0.78) * (1.0 - radialDist * 0.45) * (0.46 + 0.54 * k), 0.0, 1.0);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.5);

  vec3 col = mix(uDeepSapphire, uCryoCyan, smoothstep(0.12, 0.66, chillCore + ragged * 0.2));
  col = mix(col, uFrostCore, smoothstep(0.45, 0.9, chillCore * (1.0 - fresnel * 0.3)));
  col = min(col, vec3(1.8));

  float alpha = clamp(intensity * (0.62 + 0.24 * k), 0.0, 0.84);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Glacial Cairn Brazier: Ultra-Sheer Wispy Low-Hugging Cold Mist Ribbons (`alpha <= 0.22`, `<= 1.74` HDR)
const GLACIAL_MIST_COLLAR_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindled;
uniform vec3 uDeepSapphire;
uniform vec3 uCyanMist;
uniform vec3 uFrostRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uKindled, 0.0, 1.0);
  float kindledMask = smoothstep(0.05, 0.85, k);
  if (kindledMask < 0.005) discard;

  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.65 + 0.95 * k) + uPhase;

  float edgeFeather = smoothstep(0.0, 0.28, u) * (1.0 - smoothstep(0.72, 1.0, u));
  float vertEnv = smoothstep(0.0, 0.28, v) * pow(1.0 - smoothstep(0.32, 0.96, v), 1.65);

  float wispA = sin(u * 8.4 - t * 1.15 + v * 3.2) * 0.5 + 0.5;
  float wispB = sin(u * 13.6 + t * 0.78 - v * 4.4) * 0.5 + 0.5;
  float mist = pow(wispA * 0.62 + wispB * 0.38, 1.35);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.2);

  float density = vertEnv * edgeFeather * (0.30 + 0.70 * mist) * kindledMask;
  if (density < 0.012) discard;

  vec3 col = mix(uDeepSapphire, uCyanMist, clamp(mist * 0.66 + fresnel * 0.34, 0.0, 1.0));
  col += uFrostRim * pow(fresnel, 2.0) * mist * (0.16 + 0.32 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(vertEnv * edgeFeather * (0.04 + 0.16 * mist + 0.08 * fresnel * mist) * kindledMask, 0.0, 0.22);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 4. Tempest Arc Brazier: Organic High-Tessellation Curved Lightning Filaments (`<= 1.78` HDR)
const TEMPEST_ARC_FILAMENT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindled;
uniform vec3 uCobaltArc;
uniform vec3 uCyanCore;
uniform vec3 uGoldSpark;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uKindled, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (2.1 + 3.4 * k) + uPhase;

  float endEnv = smoothstep(0.0, 0.035, v) * (1.0 - smoothstep(0.965, 1.0, v));
  float pulseA = sin(v * 10.5 - t * 4.4) * 0.5 + 0.5;
  float pulseB = sin(v * 17.0 + t * 5.8 + u * 6.2831853) * 0.5 + 0.5;
  float surge = 0.45 + 0.55 * pow(pulseA * 0.68 + pulseB * 0.32, 1.35);

  // Bright core down center of curved filament tube, grazing cobalt-gold plasma rim
  float viewDot = abs(normalize(vViewNormal).z);
  float coreTube = pow(clamp(viewDot, 0.0, 1.0), 1.4);
  float rimHalo = pow(clamp(1.0 - viewDot, 0.0, 1.0), 1.8);

  float energy = endEnv * surge * (0.24 + 0.76 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uCobaltArc, uCyanCore, clamp(coreTube * 0.82 + pulseA * 0.18, 0.0, 1.0));
  col = mix(col, uGoldSpark, clamp(rimHalo * pulseB * (0.35 + 0.48 * k), 0.0, 1.0));
  col = min(col, vec3(1.8));

  float alpha = clamp(endEnv * (0.22 + 0.62 * coreTube + 0.24 * rimHalo) * surge * (0.28 + 0.72 * k), 0.0, 0.84);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 5. Nightlord Censer Brazier: Ultra-Sheer Rising Velvet-Violet Incense Plumes (`alpha <= 0.22`, `<= 1.78` HDR)
const DUSK_INCENSE_PLUME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uKindled;
uniform vec3 uVelvetCore;
uniform vec3 uPaleViolet;
uniform vec3 uEclipseGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uKindled, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.72 + 1.05 * k) + uPhase;

  // Soft wispy cross-ribbon feather + graceful rising smoke dissolve at top (strictly edge-gated)
  float edgeFeather = smoothstep(0.0, 0.34, u) * (1.0 - smoothstep(0.66, 1.0, u));
  float vertEnv = smoothstep(0.0, 0.16, v) * pow(1.0 - smoothstep(0.24, 0.96, v), 1.75);

  float curlA = sin(v * 6.8 - t * 1.45 + u * 3.14159) * 0.5 + 0.5;
  float curlB = sin(v * 11.2 - t * 2.1 - u * 4.5) * 0.5 + 0.5;
  float wisp = pow(curlA * 0.62 + curlB * 0.38, 1.3);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 2.1);

  float kindledGain = 0.08 + 0.92 * k;
  float density = vertEnv * edgeFeather * (0.28 + 0.72 * wisp) * kindledGain;
  if (density < 0.012) discard;

  vec3 col = mix(uVelvetCore, uPaleViolet, clamp(wisp * 0.64 + fresnel * 0.36, 0.0, 1.0));
  col += uEclipseGold * pow(fresnel, 2.2) * wisp * (0.16 + 0.36 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(vertEnv * edgeFeather * (0.03 + 0.14 * wisp + 0.07 * fresnel * wisp) * kindledGain, 0.0, 0.22);
  if (alpha < 0.008) discard;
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, SANCTUARY_BRAZIER_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Brazier 1: Solar Hearth Brazier (`solar_hearth_brazier`)
//    Dawn Terrace — Sunfire Hearth Warmth (~2.6m W x 3.45m H, minY = 0.0000)
// ============================================================================

interface SolarHearthGeos {
  brazierSolid: THREE.BufferGeometry;
  emberCoalsGlow: THREE.BufferGeometry;
  flameTongues: THREE.BufferGeometry;
  emberSparksGlow: THREE.BufferGeometry;
}

interface SolarHearthRig {
  root: THREE.Group;
  flamePivot: THREE.Group;
  emberSparksPivot: THREE.Group;
  emberCoalsMat: THREE.MeshBasicMaterial;
  emberSparksMat: THREE.MeshBasicMaterial;
  flameMat: THREE.ShaderMaterial;
}

function buildSolarHearthGeos(): SolarHearthGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const coalParts: THREE.BufferGeometry[] = [];
  const flameBlades: THREE.BufferGeometry[] = [];
  const sparkParts: THREE.BufferGeometry[] = [];

  // --- A. 3-Tier Stepped Circular Ivory-Limestone & Antique-Bronze Plinth (y = 0.00..0.52m, R = 1.28m) ---
  // Tier 1 (strictly flush minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.28 },
        { y: 0.03, rx: 1.29 },
        { y: 0.16, rx: 1.25 },
        { y: 0.18, rx: 1.2 },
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
  // Bronze edge collar on Tier 1
  placeTonePart(
    solidParts,
    buildRawFacetedRing(1.23, 0.024, 6, 24, 0.85),
    TONE.antiqueBronze,
    0,
    0.17,
    0,
  );

  // Tier 2
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.16, rx: 1.09 },
        { y: 0.2, rx: 1.08 },
        { y: 0.33, rx: 1.05 },
        { y: 0.35, rx: 1.0 },
      ],
      24,
    ),
    TONE.ivoryWarmMid,
  );
  // Bronze edge collar on Tier 2
  placeTonePart(
    solidParts,
    buildRawFacetedRing(1.03, 0.022, 6, 24, 0.85),
    TONE.antiqueBronze,
    0,
    0.34,
    0,
  );

  // Tier 3 (upper plinth deck)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.33, rx: 0.89 },
        { y: 0.37, rx: 0.88 },
        { y: 0.49, rx: 0.85 },
        { y: 0.52, rx: 0.81 },
      ],
      24,
    ),
    TONE.ivoryLimestone,
  );
  // Hammered-gold inlay ring on Tier 3
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.835, 0.02, 6, 24, 0.82),
    TONE.hammeredGold,
    0,
    0.508,
    0,
  );

  // Front (+Z) oath-terrace ceremonial step & bronze sun-plaque
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.76, 0.18, 0.34, 0.03, { topTaperX: 0.92, topTaperZ: 0.88 }),
    TONE.ivoryLimestone,
    0,
    0.0,
    1.16,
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
    buildRawChamferedBlock(0.56, 0.17, 0.28, 0.028, { topTaperX: 0.9, topTaperZ: 0.86 }),
    TONE.ivoryWarmMid,
    0,
    0.17,
    0.98,
  );
  // Bronze sun crest boss on front riser
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.12 },
        { y: 0.03, rx: 0.11 },
        { y: 0.055, rx: 0.07 },
        { y: 0.07, rx: 0.015 },
      ],
      12,
    ),
    TONE.hammeredGold,
    0,
    0.1,
    1.31,
    Math.PI * 0.5,
    0,
    0,
  );

  // 6 peripheral ivory plinth bosses anchored around Tier 1
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const bx = Math.sin(a) * 1.18;
    const bz = Math.cos(a) * 1.18;
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.16, rx: 0.075 },
          { y: 0.21, rx: 0.068 },
          { y: 0.25, rx: 0.045 },
          { y: 0.27, rx: 0.012 },
        ],
        8,
      ),
      TONE.darkBronze,
      bx,
      0,
      bz,
    );
  }

  // --- B. Three Sculpted Lion-Claw Bronze Tripod Legs (30, 150, 270 deg, y = 0.48..1.72m) ---
  const legAnglesDeg = [30, 150, 270];
  for (let i = 0; i < legAnglesDeg.length; i++) {
    const a = legAnglesDeg[i] * DEG;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    // Outward radial unit (sA, 0, cA); tangent (cA, 0, -sA)
    const tx = cA;
    const tz = -sA;

    // 1. Lion-paw pad gripping Tier 3 deck (y = 0.48..0.60m)
    const pawR = 0.69;
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.48, rx: 0.14, rz: 0.16 },
          { y: 0.53, rx: 0.135, rz: 0.155 },
          { y: 0.6, rx: 0.1, rz: 0.115 },
          { y: 0.64, rx: 0.075, rz: 0.085 },
        ],
        10,
      ),
      TONE.antiqueBronze,
      sA * pawR,
      0,
      cA * pawR,
      0,
      a,
      0,
    );

    // 3 sculpted curved lion-claw toes splayed radially outward from each paw
    for (let toe = -1; toe <= 1; toe++) {
      const toeSpread = toe * 0.065;
      const toeOut = toe === 0 ? 0.145 : 0.125;
      const tPts: [number, number, number][] = [
        [sA * (pawR + 0.03) + tx * (toeSpread * 0.55), 0.57, cA * (pawR + 0.03) + tz * (toeSpread * 0.55)],
        [sA * (pawR + toeOut * 0.55) + tx * (toeSpread * 0.88), 0.56, cA * (pawR + toeOut * 0.55) + tz * (toeSpread * 0.88)],
        [sA * (pawR + toeOut * 0.92) + tx * toeSpread, 0.515, cA * (pawR + toeOut * 0.92) + tz * toeSpread],
        [sA * (pawR + toeOut) + tx * toeSpread, 0.485, cA * (pawR + toeOut) + tz * toeSpread],
      ];
      placeTonePart(
        solidParts,
        buildRawSweptRib(tPts, [0.026, 0.024, 0.019, 0.012], [0.028, 0.024, 0.018, 0.01], {
          refAxis: [tx, 0, tz],
        }),
        TONE.hammeredGold,
      );
    }

    // 2. Heavy S-curved lion-haunch & acanthus scroll tripod leg (y = 0.56..1.72m)
    const legCurve: readonly [number, number, number, number][] = [
      // [radius, y, halfW, halfT]
      [0.68, 0.56, 0.068, 0.072],
      [0.74, 0.7, 0.074, 0.08],
      [0.82, 0.86, 0.078, 0.088],
      [0.87, 1.02, 0.072, 0.082],
      [0.83, 1.18, 0.062, 0.072],
      [0.72, 1.32, 0.058, 0.066],
      [0.69, 1.44, 0.064, 0.072],
      [0.77, 1.56, 0.076, 0.084],
      [0.87, 1.66, 0.086, 0.078],
      [0.91, 1.73, 0.074, 0.058],
    ];
    const legPts: [number, number, number][] = [];
    const legHws: number[] = [];
    const legHts: number[] = [];
    for (let k = 0; k < legCurve.length; k++) {
      const [rr, yy, hw, ht] = legCurve[k];
      legPts.push([sA * rr, yy, cA * rr]);
      legHws.push(hw);
      legHts.push(ht);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(legPts, legHws, legHts, { refAxis: [tx, 0, tz], bevelRatio: 0.34 }),
      TONE.darkBronze,
    );

    // Gilded bronze outer spine crest riding along the leg S-curve
    const crestPts: [number, number, number][] = [];
    const crestHws: number[] = [];
    const crestHts: number[] = [];
    for (let k = 1; k < legCurve.length - 1; k++) {
      const [rr, yy] = legCurve[k];
      crestPts.push([sA * (rr + 0.052), yy, cA * (rr + 0.052)]);
      crestHws.push(0.022);
      crestHts.push(0.024);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(crestPts, crestHws, crestHts, { refAxis: [tx, 0, tz] }),
      TONE.hammeredGold,
    );

    // Sculpted lion-knee medallion & upper scroll volute boss gripping the fire-bowl
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.062, 0.055, 0.055, 8),
      TONE.hammeredGold,
      sA * 0.91,
      1.02,
      cA * 0.91,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.068, 0.024, 6, 12),
      TONE.antiqueBronze,
      sA * 0.91,
      1.68,
      cA * 0.91,
      Math.PI * 0.5,
      a + Math.PI * 0.5,
      0,
    );

    // Radial bronze stretcher spoke from central urn to each tripod leg knee
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sA * 0.16, 1.03, cA * 0.16],
          [sA * 0.48, 1.0, cA * 0.48],
          [sA * 0.82, 1.02, cA * 0.82],
        ],
        [0.032, 0.028, 0.036],
        [0.032, 0.026, 0.036],
        { refAxis: [0, 1, 0] },
      ),
      TONE.antiqueBronze,
    );
  }

  // Scalloped central bronze stretcher ring (y = 1.02m, R = 0.68m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.64, 0.97],
        [0.71, 0.985],
        [0.72, 1.055],
        [0.66, 1.07],
        [0.62, 1.045],
        [0.62, 0.99],
      ],
      24,
      { fluteLobes: 12, fluteAmp: 0.038 },
    ),
    TONE.antiqueBronze,
  );
  // Central turned bronze urn stem supporting the underside of the fire-bowl (y = 0.50..1.52m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.5, rx: 0.25 },
        { y: 0.58, rx: 0.21 },
        { y: 0.74, rx: 0.13 },
        { y: 0.92, rx: 0.18, fluteAmp: 0.05 },
        { y: 1.04, rx: 0.22, fluteAmp: 0.05 },
        { y: 1.18, rx: 0.15 },
        { y: 1.38, rx: 0.21 },
        { y: 1.52, rx: 0.32 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.darkBronze,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.215, 0.024, 6, 16),
    TONE.hammeredGold,
    0,
    1.03,
    0,
  );

  // --- C. Fluted Hammered-Gold Fire-Bowl with Embossed Sun-Relief Band (y = 1.48..2.18m, R = 0.96m) ---
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        // Outer contour from base calyx up to rolled lip
        [0.14, 1.48],
        [0.36, 1.5],
        [0.58, 1.58],
        [0.76, 1.7],
        [0.88, 1.84],
        [0.92, 1.94],
        [0.935, 2.08],
        [0.97, 2.13],
        [0.96, 2.18],
        [0.9, 2.185],
        // Inner cavity descending to hearth ember floor
        [0.84, 2.11],
        [0.78, 1.98],
        [0.64, 1.88],
        [0.32, 1.82],
        [0.08, 1.82],
      ],
      32,
      { fluteLobes: 16, fluteAmp: 0.032 },
    ),
    TONE.antiqueBronze,
  );

  // Hammered-gold upper rim collar & lower frieze molding ring
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.955, 0.034, 8, 32, 0.86),
    TONE.hammeredGold,
    0,
    2.145,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.915, 0.024, 6, 32, 0.8),
    TONE.hammeredGold,
    0,
    1.91,
    0,
  );

  // 12 proud embossed sunburst relief medallions around the bowl frieze (y = 2.02m, R = 0.935m)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    const rMed = 0.945;
    // Central raised sun-disc boss
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.072 },
          { y: 0.018, rx: 0.068 },
          { y: 0.036, rx: 0.044 },
          { y: 0.048, rx: 0.014 },
        ],
        10,
      ),
      TONE.hammeredGold,
      sA * rMed,
      2.02,
      cA * rMed,
      Math.PI * 0.5,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
    // 6 miniature embossed solar rays radiating from each medallion
    for (let rIdx = 0; rIdx < 6; rIdx++) {
      const ra = (rIdx / 6) * TAU;
      const dy = Math.cos(ra) * 0.066;
      const dtang = Math.sin(ra) * 0.066;
      placeTonePart(
        solidParts,
        buildRawFacetedGem(0.016, 0.024, 0.012, 6),
        TONE.hammeredGold,
        sA * (rMed + 0.018) + cA * dtang,
        2.02 + dy,
        cA * (rMed + 0.018) - sA * dtang,
      );
    }
  }

  // Dark charred hearth coal bed chunks nested beneath the glowing ember core
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 1.84, rx: 0.74 },
        { y: 1.94, rx: 0.78, fluteAmp: 0.045 },
        { y: 2.02, rx: 0.62, fluteAmp: 0.06 },
        { y: 2.07, rx: 0.28 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.charredCoal,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.22;
    const rad = 0.28 + (i % 3) * 0.16;
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.095 + (i % 2) * 0.025, 0.07, 0.045, 7),
      TONE.charredCoal,
      Math.sin(a) * rad,
      2.02 + (1 - rad) * 0.08,
      Math.cos(a) * rad,
      0.22 * (i % 3),
      a,
      0.18,
    );
  }

  // Mounded glowing ember coals (y = 1.98..2.16m, <= 1.72 HDR)
  placeLuminousPart(
    coalParts,
    buildRawTurnedLoft(
      [
        { y: 1.95, rx: 0.66 },
        { y: 2.04, rx: 0.56, fluteAmp: 0.07 },
        { y: 2.11, rx: 0.34, fluteAmp: 0.09 },
        { y: 2.15, rx: 0.11 },
      ],
      14,
      { fluteLobes: 7 },
    ),
    [0.88, 0.56, 0.16],
    [0.72, 0.22, 0.06],
  );
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU * 1.618;
    const rad = 0.12 + (i / 14) * 0.52;
    const h = 2.05 + (1 - rad / 0.7) * 0.09;
    placeLuminousPart(
      coalParts,
      buildRawFacetedGem(0.068 + (i % 3) * 0.016, 0.058, 0.036, 6),
      [0.9, 0.62, 0.2],
      [0.78, 0.26, 0.08],
      Math.sin(a) * rad,
      h,
      Math.cos(a) * rad,
      0.3 * (i % 2),
      a,
      0.24,
    );
  }

  // --- D. Layered 8-Blade Multi-Tongue Sculpted Solar Flame Bouquet (local to flamePivot at y = 2.08m) ---
  // 3 tall central hero tongues reaching +1.36m (-> y = 3.44m) + 5 staggered surrounding licking tongues
  const solarTongueSpecs: readonly {
    r: number;
    ang: number;
    bladeAz: number;
    h: number;
    hw: number;
    lean: number;
    sway: number;
    phase: number;
  }[] = [
    { r: 0.02, ang: 0.0, bladeAz: 0.0, h: 1.36, hw: 0.44, lean: 0.04, sway: 0.11, phase: 0.2 },
    { r: 0.04, ang: 2.1, bladeAz: 1.05, h: 1.28, hw: 0.42, lean: -0.05, sway: 0.12, phase: 1.7 },
    { r: 0.04, ang: 4.2, bladeAz: 2.12, h: 1.24, hw: 0.4, lean: 0.05, sway: 0.1, phase: 3.3 },
    { r: 0.24, ang: 0.35, bladeAz: 0.55, h: 1.02, hw: 0.33, lean: 0.14, sway: 0.09, phase: 0.85 },
    { r: 0.26, ang: 1.62, bladeAz: 1.78, h: 0.96, hw: 0.31, lean: 0.15, sway: 0.1, phase: 2.45 },
    { r: 0.25, ang: 2.88, bladeAz: 2.95, h: 0.92, hw: 0.3, lean: 0.13, sway: 0.085, phase: 4.1 },
    { r: 0.27, ang: 4.12, bladeAz: 4.18, h: 0.98, hw: 0.32, lean: 0.15, sway: 0.095, phase: 5.2 },
    { r: 0.23, ang: 5.38, bladeAz: 5.45, h: 0.86, hw: 0.29, lean: 0.14, sway: 0.09, phase: 1.15 },
  ];

  for (let i = 0; i < solarTongueSpecs.length; i++) {
    const s = solarTongueSpecs[i];
    flameBlades.push(
      buildUvFlameTongueBlade({
        baseX: Math.sin(s.ang) * s.r,
        baseY: 0,
        baseZ: Math.cos(s.ang) * s.r,
        height: s.h,
        halfWidth: s.hw,
        azimuth: s.bladeAz,
        leanOut: s.lean,
        sWaveAmp: s.sway,
        sWavePhase: s.phase,
        segs: 18,
      }),
    );
  }

  // 10 rising faceted golden ember sparks (local to emberSparksPivot at y = 2.15m)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3;
    const rad = 0.36 + (i % 4) * 0.13;
    const dy = 0.22 + (i / 10) * 1.06;
    const sz = 0.022 + (i % 3) * 0.008;
    placeLuminousPart(
      sparkParts,
      buildRawFacetedGem(sz, sz * 1.85, sz * 1.35, 6),
      [0.9, 0.72, 0.28],
      [0.86, 0.42, 0.1],
      Math.sin(a) * rad,
      dy,
      Math.cos(a) * rad,
      0.22,
      a,
      0.16,
    );
  }

  return {
    brazierSolid: mergeSculptedGeos(solidParts, true, true),
    emberCoalsGlow: mergeSculptedGeos(coalParts, true, false),
    flameTongues: mergeUvEffectGeos(flameBlades),
    emberSparksGlow: mergeSculptedGeos(sparkParts, true, false),
  };
}

function instantiateSolarHearthRig(
  geos: SolarHearthGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): SolarHearthRig {
  const root = new THREE.Group();
  root.name = `${prefix}_solar_hearth_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.brazierSolid, solidMat);
  solidMesh.name = `${prefix}_solar_hearth_solid`;
  root.add(solidMesh);

  const emberCoalsMat = createLuminousMat(
    `${prefix}_solar_ember_coals_mat`,
    1.42,
    0.72,
    0.24,
    SOLAR_COAL_MAX_HDR,
    matsOut,
  );
  const coalsMesh = new THREE.Mesh(geos.emberCoalsGlow, emberCoalsMat);
  coalsMesh.name = `${prefix}_solar_ember_coals`;
  root.add(coalsMesh);

  const flamePivot = new THREE.Group();
  flamePivot.name = `${prefix}_solar_flame_pivot`;
  flamePivot.position.set(0, 2.08, 0);
  flamePivot.rotation.order = 'ZYX';

  const flameMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRAZIER_UV_NORMAL_VERT,
    fragmentShader: SOLAR_FLAME_TONGUE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uKindled: { value: 1 },
      uCrimsonEdge: { value: makeClampedColor(1.22, 0.24, 0.04, SOLAR_FLAME_MAX_HDR) },
      uMoltenAmber: { value: makeClampedColor(1.64, 0.84, 0.14, SOLAR_FLAME_MAX_HDR) },
      uGoldCore: { value: makeClampedColor(1.78, 1.56, 0.82, SOLAR_FLAME_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  flameMat.name = `${prefix}_solar_flame_mat`;
  matsOut.push(flameMat);

  const flameMesh = new THREE.Mesh(geos.flameTongues, flameMat);
  flameMesh.name = `${prefix}_solar_flame_tongues`;
  flamePivot.add(flameMesh);
  root.add(flamePivot);

  const emberSparksPivot = new THREE.Group();
  emberSparksPivot.name = `${prefix}_solar_ember_sparks_pivot`;
  emberSparksPivot.position.set(0, 2.15, 0);
  emberSparksPivot.rotation.order = 'ZYX';

  const emberSparksMat = createLuminousMat(
    `${prefix}_solar_ember_sparks_mat`,
    1.62,
    1.08,
    0.34,
    SOLAR_SPARK_MAX_HDR,
    matsOut,
  );
  const sparksMesh = new THREE.Mesh(geos.emberSparksGlow, emberSparksMat);
  sparksMesh.name = `${prefix}_solar_ember_sparks`;
  emberSparksPivot.add(sparksMesh);
  root.add(emberSparksPivot);

  return {
    root,
    flamePivot,
    emberSparksPivot,
    emberCoalsMat,
    emberSparksMat,
    flameMat,
  };
}

function animateSolarHearthRig(
  rig: SolarHearthRig,
  time: number,
  kindled: number,
  phase: number,
): void {
  const k = clamp(kindled, 0, 1);
  const t = time + phase;
  const flicker = 0.92 + 0.08 * Math.sin(t * 7.4) * Math.cos(t * 4.3);

  rig.flameMat.uniforms.uTime.value = time;
  rig.flameMat.uniforms.uKindled.value = k;

  // Dormant: low smoldering tongues; Kindled: tall roaring hearth flame bouquet
  const flameScaleY = lerp(0.36, 1.0, k) * (0.95 + 0.05 * Math.sin(t * 5.6));
  const flameScaleXZ = lerp(0.68, 1.02, k) * (0.97 + 0.03 * Math.cos(t * 4.9));
  rig.flamePivot.scale.set(flameScaleXZ, flameScaleY, flameScaleXZ);
  rig.flamePivot.rotation.set(
    Math.sin(t * 2.4) * (0.02 + 0.035 * k),
    t * (0.14 + 0.34 * k),
    Math.cos(t * 2.1) * (0.02 + 0.035 * k),
  );

  // Spiraling warm ember sparks rising & drifting softly
  rig.emberSparksPivot.rotation.set(
    Math.sin(t * 1.1) * 0.04,
    t * (0.28 + 0.62 * k),
    Math.cos(t * 0.9) * 0.04,
  );
  rig.emberSparksPivot.position.y = 2.15 + Math.sin(t * (1.2 + 1.4 * k)) * (0.04 + 0.08 * k);
  const sparkScale = lerp(0.56, 1.02, k);
  rig.emberSparksPivot.scale.set(sparkScale, lerp(0.62, 1.05, k), sparkScale);

  const coalGain = lerp(0.42, 1.0, k) * flicker;
  setClampedRGB(
    rig.emberCoalsMat.color,
    1.68 * coalGain,
    0.88 * coalGain,
    0.24 * coalGain,
    SOLAR_COAL_MAX_HDR,
  );

  const sparkGain = lerp(0.32, 1.0, k) * (0.9 + 0.1 * Math.sin(t * 6.2));
  setClampedRGB(
    rig.emberSparksMat.color,
    1.74 * sparkGain,
    1.18 * sparkGain,
    0.36 * sparkGain,
    SOLAR_SPARK_MAX_HDR,
  );
}

// ============================================================================
// 9. Brazier 2: Glacial Cairn Brazier (`glacial_cairn_brazier`)
//    Frost Courtyard — Cryo-Ember Ward (~2.5m W x 3.35m H, minY = 0.0000)
// ============================================================================

interface GlacialCairnGeos {
  cairnSolid: THREE.BufferGeometry;
  cryoCoalsGlow: THREE.BufferGeometry;
  cryoFlameTongues: THREE.BufferGeometry;
  frostSparksGlow: THREE.BufferGeometry;
  coldMistCollar: THREE.BufferGeometry;
}

interface GlacialCairnRig {
  root: THREE.Group;
  cryoFlamePivot: THREE.Group;
  frostSparksPivot: THREE.Group;
  cryoCoalsMat: THREE.MeshBasicMaterial;
  frostSparksMat: THREE.MeshBasicMaterial;
  cryoFlameMat: THREE.ShaderMaterial;
  coldMistMat: THREE.ShaderMaterial;
}

function buildGlacialCairnGeos(): GlacialCairnGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const coalParts: THREE.BufferGeometry[] = [];
  const flameBlades: THREE.BufferGeometry[] = [];
  const sparkParts: THREE.BufferGeometry[] = [];

  const hexOff = Math.PI / 6;

  // --- A. 2-Tier Beveled Hexagonal Frost-Granite Cairn Pedestal (y = 0.00..0.68m, R = 1.24m) ---
  // Tier 1 (strictly flush minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.24 },
        { y: 0.04, rx: 1.25 },
        { y: 0.3, rx: 1.2 },
        { y: 0.34, rx: 1.14 },
      ],
      6,
      { angleOffset: hexOff },
    ),
    TONE.frostGraniteDark,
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
  // Hammered-silver hexagonal collar on Tier 1
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.13, 0.31],
        [1.2, 0.32],
        [1.19, 0.36],
        [1.12, 0.36],
      ],
      6,
      { angleOffset: hexOff },
    ),
    TONE.hammeredSilver,
  );

  // Tier 2
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.32, rx: 0.98 },
        { y: 0.38, rx: 0.97 },
        { y: 0.64, rx: 0.93 },
        { y: 0.68, rx: 0.87 },
      ],
      6,
      { angleOffset: hexOff },
    ),
    TONE.frostGraniteMid,
  );
  // Hammered-silver upper dais band
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.86, 0.65],
        [0.93, 0.66],
        [0.91, 0.7],
        [0.85, 0.7],
      ],
      6,
      { angleOffset: hexOff },
    ),
    TONE.hammeredSilver,
  );

  // Front (+Z) frost-granite entry apron step
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.84, 0.24, 0.32, 0.035, { topTaperX: 0.88, topTaperZ: 0.86 }),
    TONE.frostGraniteMid,
    0,
    0.0,
    1.04,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // 6 faceted blue-ice corner shards & hammered-silver cleats anchored at Tier-1 vertices
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hexOff;
    const sA = Math.sin(a);
    const cA = Math.cos(a);

    // Hammered-silver corner cleat clamping the granite bevel
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.18, 0.36, 0.16, 0.024, { topTaperX: 0.82, topTaperZ: 0.82 }),
      TONE.hammeredSilver,
      sA * 1.11,
      0.02,
      cA * 1.11,
      0,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
    // Primary faceted blue-ice crystal shard anchored into corner cleat
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.11, 0.095, 0.68, 6, {
        leanX: sA * 0.14,
        leanZ: cA * 0.14,
        midBulge: 0.76,
      }),
      TONE.sapphireCrystal,
      sA * 1.07,
      0.16,
      cA * 1.07,
    );
    // Companion secondary frost-ice crystal shard
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.068, 0.06, 0.42, 6, {
        leanX: sA * 0.18 + cA * 0.06,
        leanZ: cA * 0.18 - sA * 0.06,
        midBulge: 0.72,
      }),
      TONE.frostIceFacet,
      sA * 1.02 + cA * 0.07,
      0.18,
      cA * 1.02 - sA * 0.07,
    );
  }

  // Central carved hexagonal frost-granite pedestal column supporting the ice-ember basin
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.66, rx: 0.48 },
        { y: 0.78, rx: 0.42 },
        { y: 1.08, rx: 0.34 },
        { y: 1.32, rx: 0.39 },
        { y: 1.5, rx: 0.52 },
      ],
      6,
      { angleOffset: hexOff },
    ),
    TONE.carvedSlate,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.39, 0.032, 6, 12),
    TONE.hammeredSilver,
    0,
    1.1,
    0,
  );

  // --- B. 6 Carved Interlocking Slate-and-Silver Cradle Prongs (y = 0.62..2.22m) ---
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    const tx = cA;
    const tz = -sA;

    const prongCurve: readonly [number, number, number, number][] = [
      [0.78, 0.62, 0.068, 0.072],
      [0.89, 0.88, 0.072, 0.076],
      [1.04, 1.2, 0.068, 0.074],
      [1.06, 1.48, 0.062, 0.068],
      [0.95, 1.76, 0.056, 0.062],
      [0.88, 1.98, 0.05, 0.054],
      [0.93, 2.12, 0.036, 0.042],
      [0.97, 2.22, 0.016, 0.02],
    ];
    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    const hts: number[] = [];
    for (let k = 0; k < prongCurve.length; k++) {
      const [rr, yy, hw, ht] = prongCurve[k];
      pts.push([sA * rr, yy, cA * rr]);
      hws.push(hw);
      hts.push(ht);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(pts, hws, hts, { refAxis: [tx, 0, tz], bevelRatio: 0.34 }),
      TONE.carvedSlate,
    );

    // Hammered-silver inlaid spine fillet riding the outer curve of each cradle prong
    const trimPts: [number, number, number][] = [];
    const trimHws: number[] = [];
    const trimHts: number[] = [];
    for (let k = 1; k < prongCurve.length; k++) {
      const [rr, yy, hw] = prongCurve[k];
      trimPts.push([sA * (rr + 0.044), yy, cA * (rr + 0.044)]);
      trimHws.push(Math.max(0.012, hw * 0.36));
      trimHts.push(0.018);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(trimPts, trimHws, trimHts, { refAxis: [tx, 0, tz] }),
      TONE.hammeredSilver,
    );

    // Interlocking hammered-silver chevron brace connecting prong i to prong i+1 (safe monotonic angles!)
    const aNext = ((i + 1) / 6) * TAU;
    const aMid = lerp(a, aNext, 0.5);
    const chevronPts: [number, number, number][] = [
      [sA * 1.03, 1.38, cA * 1.03],
      [Math.sin(aMid) * 0.94, 1.54, Math.cos(aMid) * 0.94],
      [Math.sin(aNext) * 1.03, 1.38, Math.cos(aNext) * 1.03],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(chevronPts, [0.028, 0.032, 0.028], [0.024, 0.028, 0.024], {
        refAxis: [0, 1, 0],
      }),
      TONE.hammeredSilver,
    );
    // Faceted sapphire keystone crystal seated at each chevron apex
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.068, 0.11, 0.09, 6),
      TONE.sapphireCrystal,
      Math.sin(aMid) * 0.95,
      1.54,
      Math.cos(aMid) * 0.95,
    );
  }

  // --- C. Faceted Crystalline Ice-Ember Hearth Basin (y = 1.45..2.15m, R = 0.86m) ---
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.14, 1.45],
        [0.42, 1.48],
        [0.64, 1.58],
        [0.79, 1.74],
        [0.86, 1.94],
        [0.85, 2.09],
        [0.87, 2.15],
        [0.79, 2.15],
        [0.74, 2.04],
        [0.64, 1.9],
        [0.36, 1.82],
        [0.08, 1.82],
      ],
      12,
      { fluteLobes: 12, fluteAmp: 0.028 },
    ),
    TONE.deepSapphire,
  );
  // Crisp faceted ice-silver rim collar encircling the basin lip
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.84, 0.03, 6, 12, 0.9),
    TONE.frostIceFacet,
    0,
    2.12,
    0,
  );

  // Dark frosted shale bed beneath glowing cryo-coals
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 1.83, rx: 0.68 },
        { y: 1.92, rx: 0.66, fluteAmp: 0.05 },
        { y: 2.0, rx: 0.48, fluteAmp: 0.07 },
        { y: 2.04, rx: 0.22 },
      ],
      12,
      { fluteLobes: 6 },
    ),
    TONE.frostedShale,
  );

  // Glowing glacial cryo-coals & jagged crystal ember shards (y = 1.92..2.12m, <= 1.74 HDR)
  placeLuminousPart(
    coalParts,
    buildRawTurnedLoft(
      [
        { y: 1.92, rx: 0.58 },
        { y: 2.01, rx: 0.48, fluteAmp: 0.08 },
        { y: 2.08, rx: 0.28, fluteAmp: 0.1 },
        { y: 2.11, rx: 0.09 },
      ],
      12,
      { fluteLobes: 6 },
    ),
    [0.52, 0.88, 0.9],
    [0.14, 0.44, 0.82],
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.18;
    const rad = 0.14 + (i % 3) * 0.17;
    placeLuminousPart(
      coalParts,
      buildRawTaperedSpire(0.055, 0.048, 0.18 + (i % 3) * 0.05, 6, {
        leanX: Math.sin(a) * 0.06,
        leanZ: Math.cos(a) * 0.06,
      }),
      [0.64, 0.9, 0.9],
      [0.18, 0.52, 0.88],
      Math.sin(a) * rad,
      1.96,
      Math.cos(a) * rad,
    );
  }

  // --- D. Swirling 7-Blade S-Curved Blue-White Cryo-Fire Tongues (local to cryoFlamePivot at y = 1.98m) ---
  const cryoTongueSpecs: readonly {
    r: number;
    ang: number;
    bladeAz: number;
    h: number;
    hw: number;
    lean: number;
    sway: number;
    phase: number;
  }[] = [
    { r: 0.02, ang: 0.0, bladeAz: 0.15, h: 1.36, hw: 0.41, lean: 0.04, sway: 0.13, phase: 0.4 },
    { r: 0.05, ang: 2.1, bladeAz: 1.25, h: 1.26, hw: 0.39, lean: -0.05, sway: 0.12, phase: 2.2 },
    { r: 0.05, ang: 4.2, bladeAz: 2.35, h: 1.2, hw: 0.37, lean: 0.05, sway: 0.11, phase: 4.1 },
    { r: 0.22, ang: 0.4, bladeAz: 0.9, h: 1.0, hw: 0.3, lean: 0.14, sway: 0.11, phase: 1.1 },
    { r: 0.24, ang: 1.95, bladeAz: 2.45, h: 0.94, hw: 0.29, lean: 0.15, sway: 0.1, phase: 2.8 },
    { r: 0.23, ang: 3.55, bladeAz: 4.05, h: 0.96, hw: 0.3, lean: 0.14, sway: 0.11, phase: 4.4 },
    { r: 0.22, ang: 5.1, bladeAz: 5.55, h: 0.88, hw: 0.28, lean: 0.13, sway: 0.1, phase: 5.7 },
  ];
  for (let i = 0; i < cryoTongueSpecs.length; i++) {
    const s = cryoTongueSpecs[i];
    flameBlades.push(
      buildUvFlameTongueBlade({
        baseX: Math.sin(s.ang) * s.r,
        baseY: 0,
        baseZ: Math.cos(s.ang) * s.r,
        height: s.h,
        halfWidth: s.hw,
        azimuth: s.bladeAz,
        leanOut: s.lean,
        sWaveAmp: s.sway,
        sWavePhase: s.phase,
        segs: 18,
      }),
    );
  }

  // --- E. 8 Orbiting Diamond Frost-Spark Motes (local to frostSparksPivot at y = 2.45m, R = 1.12m) ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const rad = 1.09 + (i % 2) * 0.06;
    const dy = Math.sin(i * 1.7) * 0.22;
    placeLuminousPart(
      sparkParts,
      buildRawFacetedGem(0.036, 0.072, 0.072, 6),
      [0.72, 0.9, 0.9],
      [0.24, 0.64, 0.9],
      Math.sin(a) * rad,
      dy,
      Math.cos(a) * rad,
      0.18,
      a,
      0.12,
    );
  }

  // 4 staggered wispy low-hugging curved cryo-mist ribbons curling softly inside/above the basin rim (R = 0.72..0.96m, y = 1.88..2.38m)
  const mistRibbonSpecs: readonly {
    startAngle: number;
    arcSpan: number;
    baseY: number;
    maxHeight: number;
    baseRadius: number;
    inwardCurl: number;
    phase: number;
  }[] = [
    { startAngle: 0.12, arcSpan: 1.85, baseY: 1.9, maxHeight: 0.42, baseRadius: 0.87, inwardCurl: 0.13, phase: 0.4 },
    { startAngle: 1.72, arcSpan: 1.98, baseY: 1.94, maxHeight: 0.38, baseRadius: 0.85, inwardCurl: 0.12, phase: 1.9 },
    { startAngle: 3.28, arcSpan: 1.82, baseY: 1.89, maxHeight: 0.44, baseRadius: 0.88, inwardCurl: 0.14, phase: 3.4 },
    { startAngle: 4.86, arcSpan: 1.94, baseY: 1.93, maxHeight: 0.4, baseRadius: 0.84, inwardCurl: 0.11, phase: 4.9 },
  ];
  const mistRibbons: THREE.BufferGeometry[] = [];
  for (let i = 0; i < mistRibbonSpecs.length; i++) {
    mistRibbons.push(buildUvCurvedMistRibbon(mistRibbonSpecs[i]));
  }
  const coldMistCollar = mergeUvEffectGeos(mistRibbons);

  return {
    cairnSolid: mergeSculptedGeos(solidParts, true, true),
    cryoCoalsGlow: mergeSculptedGeos(coalParts, true, false),
    cryoFlameTongues: mergeUvEffectGeos(flameBlades),
    frostSparksGlow: mergeSculptedGeos(sparkParts, true, false),
    coldMistCollar,
  };
}

function instantiateGlacialCairnRig(
  geos: GlacialCairnGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): GlacialCairnRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_cairn_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.cairnSolid, solidMat);
  solidMesh.name = `${prefix}_glacial_cairn_solid`;
  root.add(solidMesh);

  const cryoCoalsMat = createLuminousMat(
    `${prefix}_glacial_cryo_coals_mat`,
    0.58,
    1.46,
    1.72,
    GLACIAL_COAL_MAX_HDR,
    matsOut,
  );
  const coalsMesh = new THREE.Mesh(geos.cryoCoalsGlow, cryoCoalsMat);
  coalsMesh.name = `${prefix}_glacial_cryo_coals`;
  root.add(coalsMesh);

  const cryoFlamePivot = new THREE.Group();
  cryoFlamePivot.name = `${prefix}_glacial_cryo_flame_pivot`;
  cryoFlamePivot.position.set(0, 1.98, 0);
  cryoFlamePivot.rotation.order = 'ZYX';

  const cryoFlameMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRAZIER_UV_NORMAL_VERT,
    fragmentShader: CRYO_FLAME_TONGUE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uKindled: { value: 1 },
      uDeepSapphire: { value: makeClampedColor(0.14, 0.52, 1.38, GLACIAL_FLAME_MAX_HDR) },
      uCryoCyan: { value: makeClampedColor(0.46, 1.44, 1.74, GLACIAL_FLAME_MAX_HDR) },
      uFrostCore: { value: makeClampedColor(1.36, 1.7, 1.76, GLACIAL_FLAME_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  cryoFlameMat.name = `${prefix}_glacial_cryo_flame_mat`;
  matsOut.push(cryoFlameMat);

  const cryoFlameMesh = new THREE.Mesh(geos.cryoFlameTongues, cryoFlameMat);
  cryoFlameMesh.name = `${prefix}_glacial_cryo_flame_tongues`;
  cryoFlamePivot.add(cryoFlameMesh);
  root.add(cryoFlamePivot);

  const frostSparksPivot = new THREE.Group();
  frostSparksPivot.name = `${prefix}_glacial_frost_sparks_pivot`;
  frostSparksPivot.position.set(0, 2.45, 0);
  frostSparksPivot.rotation.order = 'ZYX';

  const frostSparksMat = createLuminousMat(
    `${prefix}_glacial_frost_sparks_mat`,
    0.72,
    1.54,
    1.74,
    GLACIAL_SPARK_MAX_HDR,
    matsOut,
  );
  const sparksMesh = new THREE.Mesh(geos.frostSparksGlow, frostSparksMat);
  sparksMesh.name = `${prefix}_glacial_frost_sparks`;
  frostSparksPivot.add(sparksMesh);
  root.add(frostSparksPivot);

  const coldMistMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRAZIER_UV_NORMAL_VERT,
    fragmentShader: GLACIAL_MIST_COLLAR_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uKindled: { value: 1 },
      uDeepSapphire: { value: makeClampedColor(0.16, 0.5, 1.24, GLACIAL_MIST_MAX_HDR) },
      uCyanMist: { value: makeClampedColor(0.44, 1.32, 1.66, GLACIAL_MIST_MAX_HDR) },
      uFrostRim: { value: makeClampedColor(1.22, 1.62, 1.74, GLACIAL_MIST_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  coldMistMat.name = `${prefix}_glacial_cold_mist_mat`;
  matsOut.push(coldMistMat);

  const coldMistMesh = new THREE.Mesh(geos.coldMistCollar, coldMistMat);
  coldMistMesh.name = `${prefix}_glacial_cold_mist_collar`;
  root.add(coldMistMesh);

  return {
    root,
    cryoFlamePivot,
    frostSparksPivot,
    cryoCoalsMat,
    frostSparksMat,
    cryoFlameMat,
    coldMistMat,
  };
}

function animateGlacialCairnRig(
  rig: GlacialCairnRig,
  time: number,
  kindled: number,
  phase: number,
): void {
  const k = clamp(kindled, 0, 1);
  const t = time + phase;
  const shimmer = 0.93 + 0.07 * Math.sin(t * 5.1);

  rig.cryoFlameMat.uniforms.uTime.value = time;
  rig.cryoFlameMat.uniforms.uKindled.value = k;
  rig.coldMistMat.uniforms.uTime.value = time;
  rig.coldMistMat.uniforms.uKindled.value = k;

  const flameScaleY = lerp(0.38, 1.0, k) * (0.96 + 0.04 * Math.sin(t * 4.4));
  const flameScaleXZ = lerp(0.7, 1.0, k) * (0.98 + 0.02 * Math.cos(t * 3.8));
  rig.cryoFlamePivot.scale.set(flameScaleXZ, flameScaleY, flameScaleXZ);
  rig.cryoFlamePivot.rotation.set(
    Math.sin(t * 1.9) * (0.018 + 0.028 * k),
    -t * (0.18 + 0.42 * k),
    Math.cos(t * 1.7) * (0.018 + 0.028 * k),
  );

  // Orbiting diamond frost-spark motes
  rig.frostSparksPivot.rotation.set(
    Math.sin(t * 0.95) * (0.04 + 0.05 * k),
    t * (0.24 + 0.56 * k),
    Math.cos(t * 0.8) * (0.04 + 0.05 * k),
  );
  rig.frostSparksPivot.position.y = 2.45 + Math.sin(t * 1.45) * (0.03 + 0.06 * k);
  const sparkScale = lerp(0.72, 1.04, k);
  rig.frostSparksPivot.scale.set(sparkScale, sparkScale, sparkScale);

  const coalGain = lerp(0.45, 1.0, k) * shimmer;
  setClampedRGB(
    rig.cryoCoalsMat.color,
    0.58 * coalGain,
    1.46 * coalGain,
    1.72 * coalGain,
    GLACIAL_COAL_MAX_HDR,
  );

  const sparkGain = lerp(0.36, 1.0, k) * (0.9 + 0.1 * Math.cos(t * 5.8));
  setClampedRGB(
    rig.frostSparksMat.color,
    0.72 * sparkGain,
    1.54 * sparkGain,
    1.74 * sparkGain,
    GLACIAL_SPARK_MAX_HDR,
  );
}

// ============================================================================
// 10. Brazier 3: Tempest Arc Brazier (`tempest_arc_brazier`)
//     Sky Walk — Storm-Coil Vigor (~2.7m W x 3.65m H, minY = 0.0000)
// ============================================================================

interface TempestArcGeos {
  brazierSolid: THREE.BufferGeometry;
  coilAccentsGlow: THREE.BufferGeometry;
  teslaOuterGyroSolid: THREE.BufferGeometry;
  teslaInnerGyroSolid: THREE.BufferGeometry;
  teslaHeartGlow: THREE.BufferGeometry;
  arcFilaments: THREE.BufferGeometry;
  galeSparksGlow: THREE.BufferGeometry;
}

interface TempestArcRig {
  root: THREE.Group;
  teslaCorePivot: THREE.Group;
  teslaOuterGyroPivot: THREE.Group;
  teslaInnerGyroPivot: THREE.Group;
  galeSparksPivot: THREE.Group;
  coilAccentsMat: THREE.MeshBasicMaterial;
  teslaHeartMat: THREE.MeshBasicMaterial;
  galeSparksMat: THREE.MeshBasicMaterial;
  arcFilamentsMat: THREE.ShaderMaterial;
}

function buildTempestArcGeos(): TempestArcGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const coilGlowParts: THREE.BufferGeometry[] = [];
  const outerGyroParts: THREE.BufferGeometry[] = [];
  const innerGyroParts: THREE.BufferGeometry[] = [];
  const heartGlowParts: THREE.BufferGeometry[] = [];
  const filamentParts: THREE.BufferGeometry[] = [];
  const sparkParts: THREE.BufferGeometry[] = [];

  const octOff = Math.PI / 8;

  // --- A. 2-Tier Chamfered Octagonal Storm-Slate & Riveted Copper Base (y = 0.00..0.72m, R = 1.32m) ---
  // Tier 1 (strictly flush minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.32 },
        { y: 0.04, rx: 1.33 },
        { y: 0.32, rx: 1.28 },
        { y: 0.36, rx: 1.22 },
      ],
      8,
      { angleOffset: octOff },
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
  // Riveted copper collar on Tier 1
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.21, 0.32],
        [1.28, 0.335],
        [1.27, 0.375],
        [1.2, 0.375],
      ],
      8,
      { angleOffset: octOff },
    ),
    TONE.rivetedCopper,
  );

  // Tier 2
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.34, rx: 1.06 },
        { y: 0.4, rx: 1.05 },
        { y: 0.68, rx: 1.0 },
        { y: 0.72, rx: 0.94 },
      ],
      8,
      { angleOffset: octOff },
    ),
    TONE.stormSlateMid,
  );
  // Riveted verdigris-copper collar on Tier 2
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.93, 0.68],
        [1.0, 0.695],
        [0.985, 0.735],
        [0.92, 0.735],
      ],
      8,
      { angleOffset: octOff },
    ),
    TONE.verdigrisCopper,
  );

  // 16 protruding brass rivets around the two octagonal copper base bands
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.026, 0.02, 0.02, 6),
      TONE.antiqueBrass,
      Math.sin(a) * 1.21,
      0.355,
      Math.cos(a) * 1.21,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.024, 0.018, 0.018, 6),
      TONE.antiqueBrass,
      Math.sin(a) * 0.945,
      0.715,
      Math.cos(a) * 0.945,
    );
  }

  // Front (+Z) copper-trimmed service step
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.76, 0.24, 0.32, 0.032, { topTaperX: 0.9, topTaperZ: 0.88 }),
    TONE.stormSlateMid,
    0,
    0.0,
    1.15,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // 4 cardinal riveted copper inductor capacitors around upper apron (0, 90, 180, 270 deg)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    const rCap = 0.82;
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.68, rx: 0.14 },
          { y: 0.76, rx: 0.125 },
          { y: 0.84, rx: 0.135 },
          { y: 0.92, rx: 0.115 },
          { y: 1.0, rx: 0.135 },
          { y: 1.08, rx: 0.115 },
          { y: 1.16, rx: 0.13 },
          { y: 1.22, rx: 0.09 },
          { y: 1.28, rx: 0.045 },
        ],
        10,
      ),
      TONE.rivetedCopper,
      sA * rCap,
      0,
      cA * rCap,
    );
    // Ceramic insulator crown + glowing cobalt indicator collar
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.11, 0.02, 6, 10),
      TONE.ceramicInsulator,
      sA * rCap,
      1.18,
      cA * rCap,
    );
    placeLuminousPart(
      coilGlowParts,
      buildRawFacetedRing(0.122, 0.014, 6, 10),
      [0.42, 0.84, 0.9],
      [0.14, 0.48, 0.88],
      sA * rCap,
      1.0,
      cA * rCap,
    );
  }

  // Central octagonal storm-slate & bronze emitter pedestal + concave brass induction dish (y = 0.70..1.86m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.7, rx: 0.56 },
        { y: 0.86, rx: 0.48 },
        { y: 1.18, rx: 0.36 },
        { y: 1.44, rx: 0.42 },
        { y: 1.62, rx: 0.52 },
      ],
      8,
      { angleOffset: octOff },
    ),
    TONE.stormSlateMid,
  );
  // Concave brass-and-copper induction dish beneath the levitating Tesla core
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.18, 1.56],
        [0.44, 1.62],
        [0.62, 1.74],
        [0.66, 1.84],
        [0.61, 1.87],
        [0.54, 1.82],
        [0.38, 1.74],
        [0.14, 1.7],
        [0.04, 1.7],
      ],
      16,
    ),
    TONE.antiqueBrass,
  );
  // Glowing cobalt induction emitter ring inside the dish
  placeLuminousPart(
    coilGlowParts,
    buildRawFacetedRing(0.36, 0.022, 6, 16),
    [0.5, 0.88, 0.9],
    [0.16, 0.52, 0.9],
    0,
    1.76,
    0,
  );
  placeLuminousPart(
    coilGlowParts,
    buildRawFacetedGem(0.11, 0.09, 0.04, 8),
    [0.62, 0.9, 0.9],
    [0.2, 0.62, 0.9],
    0,
    1.76,
    0,
  );

  // --- B. 4 Cantilevered Dragon-Bronze Conductor Claws (45, 135, 225, 315 deg, y = 0.68..3.18m) ---
  const clawBaseAngle = Math.PI * 0.25;
  const clawStep = Math.PI * 0.5;
  const clawTipRadius = 0.84;
  const clawTipY = 3.08;

  for (let i = 0; i < 4; i++) {
    const a = clawBaseAngle + i * clawStep;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    const tx = cA;
    const tz = -sA;

    const clawProfile: readonly [number, number, number, number][] = [
      [0.88, 0.68, 0.088, 0.094],
      [0.98, 0.94, 0.084, 0.09],
      [1.1, 1.24, 0.078, 0.086],
      [1.2, 1.56, 0.074, 0.082],
      [1.24, 1.88, 0.068, 0.078],
      [1.22, 2.2, 0.064, 0.072],
      [1.16, 2.5, 0.058, 0.066],
      [1.08, 2.76, 0.052, 0.058],
      [0.98, 2.94, 0.044, 0.048],
      [0.89, 3.04, 0.036, 0.038],
      [clawTipRadius, clawTipY, 0.028, 0.03],
    ];
    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    const hts: number[] = [];
    for (let k = 0; k < clawProfile.length; k++) {
      const [rr, yy, hw, ht] = clawProfile[k];
      pts.push([sA * rr, yy, cA * rr]);
      hws.push(hw);
      hts.push(ht);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(pts, hws, hts, { refAxis: [tx, 0, tz], bevelRatio: 0.32 }),
      TONE.dragonBronze,
    );

    // Riveted verdigris-copper dorsal spine rail along outer claw contour
    const railPts: [number, number, number][] = [];
    const railHws: number[] = [];
    const railHts: number[] = [];
    for (let k = 1; k < clawProfile.length - 1; k++) {
      const [rr, yy] = clawProfile[k];
      railPts.push([sA * (rr + 0.052), yy + 0.015, cA * (rr + 0.052)]);
      railHws.push(0.022);
      railHts.push(0.026);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(railPts, railHws, railHts, { refAxis: [tx, 0, tz] }),
      TONE.verdigrisCopper,
    );

    // 3 copper insulator collar fins seated along each claw arm
    const finIndices = [3, 5, 7];
    for (let f = 0; f < finIndices.length; f++) {
      const [rr, yy] = clawProfile[finIndices[f]];
      placeTonePart(
        solidParts,
        buildRawFacetedRing(0.082, 0.022, 6, 10, 0.8),
        TONE.rivetedCopper,
        sA * rr,
        yy,
        cA * rr,
        0.22 * (f - 1),
        a,
        0,
        1,
        1,
        1,
        false,
        true,
        'YXZ',
      );
    }

    // Turned copper corona-sphere tip at (R = 0.84m, y = 3.08m -> reaches y = 3.17m)
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.088, 0.09, 0.086, 10),
      TONE.rivetedCopper,
      sA * clawTipRadius,
      clawTipY,
      cA * clawTipRadius,
    );
    // Glowing cobalt corona band ringing the copper tip
    placeLuminousPart(
      coilGlowParts,
      buildRawFacetedRing(0.092, 0.014, 6, 12),
      [0.52, 0.88, 0.9],
      [0.18, 0.56, 0.9],
      sA * clawTipRadius,
      clawTipY,
      cA * clawTipRadius,
    );
  }

  // --- C. Levitating Brass-and-Cobalt Tesla Hearth Core (centered at (0, 2.48, 0), >= 30mm gyro clearances!) ---
  // Outer coiled copper-and-brass gyro-ring (radius span [0.298, 0.368]m -> >= 30mm clear of inner gyro!)
  placeTonePart(
    outerGyroParts,
    buildRawFacetedRing(0.326, 0.028, 8, 24, 1.0),
    TONE.antiqueBrass,
  );
  placeTonePart(
    outerGyroParts,
    buildRawFacetedRing(0.326, 0.018, 6, 24, 1.0),
    TONE.rivetedCopper,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      outerGyroParts,
      buildRawFacetedGem(0.034, 0.04, 0.04, 6),
      TONE.rivetedCopper,
      Math.cos(a) * 0.334,
      0,
      Math.sin(a) * 0.334,
    );
  }

  // Inner brass stabilizer meridian gyro-ring (radius span [0.228, 0.268]m -> >= 42mm clear of heart!)
  placeTonePart(
    innerGyroParts,
    buildRawFacetedRing(0.248, 0.02, 6, 20, 1.0),
    TONE.antiqueBrass,
    0,
    0,
    0,
    Math.PI * 0.25,
    0,
    Math.PI * 0.18,
  );
  placeTonePart(
    innerGyroParts,
    buildRawFacetedRing(0.248, 0.018, 6, 20, 1.0),
    TONE.dragonBronze,
    0,
    0,
    0,
    -Math.PI * 0.25,
    Math.PI * 0.5,
    0,
  );

  // Faceted cobalt-cyan storm heart crystal (max radius = 0.186m, <= 1.76 HDR)
  placeLuminousPart(
    heartGlowParts,
    buildRawFacetedGem(0.16, 0.176, 0.176, 10),
    [0.64, 0.9, 0.9],
    [0.16, 0.54, 0.9],
  );
  placeLuminousPart(
    heartGlowParts,
    buildRawFacetedRing(0.172, 0.014, 6, 16),
    [0.86, 0.82, 0.42],
    [0.34, 0.72, 0.9],
  );

  // --- D. High-Tessellation (segs = 32 >= 28) Organic Curved Lightning Filaments (ZERO clipping, ZERO zigzags!) ---
  const segs = 32;
  const coreY = 2.48;

  // 4 Claw-Tip-to-Core smooth organic curved plasma filaments (anchored cleanly inside copper corona-spheres)
  for (let i = 0; i < 4; i++) {
    const a = clawBaseAngle + i * clawStep;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    const tx = cA;
    const tz = -sA;

    const p0x = sA * (clawTipRadius - 0.02);
    const p0y = clawTipY - 0.01;
    const p0z = cA * (clawTipRadius - 0.02);

    const p1x = sA * 0.34;
    const p1y = coreY + 0.06;
    const p1z = cA * 0.34;

    const pts: [number, number, number][] = [];
    const bowSign = i % 2 === 0 ? 1 : -1;
    const armPhase = i * 1.45 + 0.3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const env = Math.sin(t * Math.PI);
      const arcLift = env * (0.095 + 0.025 * Math.sin(t * Math.PI * 2.0 + armPhase));
      const smoothSway =
        env *
        (0.048 * bowSign +
          0.036 * Math.sin(t * Math.PI * 2.0 + armPhase) * bowSign +
          0.016 * Math.sin(t * Math.PI * 3.0 - armPhase));
      pts.push([
        lerp(p0x, p1x, t) + tx * smoothSway,
        lerp(p0y, p1y, t) + arcLift,
        lerp(p0z, p1z, t) + tz * smoothSway,
      ]);
    }
    filamentParts.push(buildUvCurvedFilamentTube(pts, 0.0165, 6, true));
  }

  // 4 Organic Asymmetric Claw-to-Claw Crown Plasma Arcs anchored directly into copper corona-sphere centers (y = 3.08m, R = 0.84m)
  const crownArcSpecs: readonly {
    peakLift: number;
    radialPull: number;
    skew: number;
    harm2AmpY: number;
    harm3AmpY: number;
    harm2AmpR: number;
    harm3AmpR: number;
    phase: number;
  }[] = [
    { peakLift: 0.44, radialPull: 0.14, skew: 0.22, harm2AmpY: 0.068, harm3AmpY: 0.03, harm2AmpR: 0.082, harm3AmpR: 0.032, phase: 0.35 },
    { peakLift: 0.33, radialPull: 0.05, skew: -0.26, harm2AmpY: -0.058, harm3AmpY: 0.034, harm2AmpR: -0.072, harm3AmpR: 0.028, phase: 1.85 },
    { peakLift: 0.51, radialPull: 0.18, skew: 0.19, harm2AmpY: 0.062, harm3AmpY: -0.032, harm2AmpR: 0.088, harm3AmpR: -0.028, phase: 3.1 },
    { peakLift: 0.38, radialPull: 0.09, skew: -0.18, harm2AmpY: -0.052, harm3AmpY: -0.028, harm2AmpR: -0.066, harm3AmpR: 0.034, phase: 4.55 },
  ];
  for (let i = 0; i < 4; i++) {
    const a0 = clawBaseAngle + i * clawStep;
    const a1 = clawBaseAngle + (i + 1) * clawStep;
    const spec = crownArcSpecs[i];
    const pts: [number, number, number][] = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const env = Math.sin(t * Math.PI);
      const u = t + spec.skew * t * (1 - t);
      const lift = Math.sin(u * Math.PI);
      const bendY =
        env *
        (spec.harm2AmpY * Math.sin(t * Math.PI * 2.0 + spec.phase) +
          spec.harm3AmpY * Math.sin(t * Math.PI * 3.0 - spec.phase * 0.7));
      const bendR =
        env *
        (spec.harm2AmpR * Math.sin(t * Math.PI * 2.0 - spec.phase * 0.6) +
          spec.harm3AmpR * Math.cos(t * Math.PI * 3.0 + spec.phase));
      const ang = lerp(a0, a1, t) + env * 0.065 * Math.sin(t * Math.PI * 2.0 + spec.phase);
      const r = clawTipRadius - spec.radialPull * lift + bendR;
      const y = clawTipY + lift * spec.peakLift + bendY;
      pts.push([Math.sin(ang) * r, y, Math.cos(ang) * r]);
    }
    filamentParts.push(buildUvCurvedFilamentTube(pts, 0.0135, 6, true));
  }

  // 1 Central curved vertical induction filament from brass emitter dish up to Tesla core underside (y = 1.78..2.18m)
  const dishPts: [number, number, number][] = [];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const env = Math.sin(t * Math.PI);
    const spiral = t * TAU * 0.75;
    dishPts.push([
      Math.cos(spiral) * 0.045 * env,
      lerp(1.78, 2.18, t),
      Math.sin(spiral) * 0.045 * env,
    ]);
  }
  filamentParts.push(buildUvCurvedFilamentTube(dishPts, 0.016, 6, true));

  // --- E. 8 Swirling Cobalt-Gold Gale Sparks (local to galeSparksPivot at y = 2.48m, >= 10cm clear of claws!) ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    // Alternate between upper crown orbit (y = +0.90..+1.06m, R = 0.56..0.60m) and wide outer orbit (R = 1.44m)
    const upper = i % 2 === 0;
    const rad = upper ? 0.56 + (i % 4) * 0.02 : 1.44;
    const dy = upper ? 0.9 + (i % 3) * 0.08 : Math.sin(i * 1.4) * 0.34;
    placeLuminousPart(
      sparkParts,
      buildRawFacetedGem(0.032, 0.068, 0.056, 6),
      i % 3 === 0 ? [0.9, 0.8, 0.34] : [0.58, 0.88, 0.9],
      [0.2, 0.58, 0.9],
      Math.sin(a) * rad,
      dy,
      Math.cos(a) * rad,
      0.24,
      a,
      0.18,
    );
  }

  return {
    brazierSolid: mergeSculptedGeos(solidParts, true, true),
    coilAccentsGlow: mergeSculptedGeos(coilGlowParts, true, false),
    teslaOuterGyroSolid: mergeSculptedGeos(outerGyroParts, true, false),
    teslaInnerGyroSolid: mergeSculptedGeos(innerGyroParts, true, false),
    teslaHeartGlow: mergeSculptedGeos(heartGlowParts, true, false),
    arcFilaments: mergeUvEffectGeos(filamentParts),
    galeSparksGlow: mergeSculptedGeos(sparkParts, true, false),
  };
}

function instantiateTempestArcRig(
  geos: TempestArcGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): TempestArcRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_arc_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.brazierSolid, solidMat);
  solidMesh.name = `${prefix}_tempest_arc_solid`;
  root.add(solidMesh);

  const coilAccentsMat = createLuminousMat(
    `${prefix}_tempest_coil_accents_mat`,
    0.46,
    1.44,
    1.74,
    TEMPEST_COIL_MAX_HDR,
    matsOut,
  );
  const coilAccentsMesh = new THREE.Mesh(geos.coilAccentsGlow, coilAccentsMat);
  coilAccentsMesh.name = `${prefix}_tempest_coil_accents`;
  root.add(coilAccentsMesh);

  const teslaCorePivot = new THREE.Group();
  teslaCorePivot.name = `${prefix}_tempest_tesla_core_pivot`;
  teslaCorePivot.position.set(0, 2.48, 0);
  teslaCorePivot.rotation.order = 'ZYX';

  const teslaOuterGyroPivot = new THREE.Group();
  teslaOuterGyroPivot.name = `${prefix}_tempest_tesla_outer_gyro_pivot`;
  teslaOuterGyroPivot.rotation.order = 'ZYX';
  const outerGyroMesh = new THREE.Mesh(geos.teslaOuterGyroSolid, solidMat);
  outerGyroMesh.name = `${prefix}_tempest_tesla_outer_gyro`;
  teslaOuterGyroPivot.add(outerGyroMesh);
  teslaCorePivot.add(teslaOuterGyroPivot);

  const teslaInnerGyroPivot = new THREE.Group();
  teslaInnerGyroPivot.name = `${prefix}_tempest_tesla_inner_gyro_pivot`;
  teslaInnerGyroPivot.rotation.order = 'ZYX';
  const innerGyroMesh = new THREE.Mesh(geos.teslaInnerGyroSolid, solidMat);
  innerGyroMesh.name = `${prefix}_tempest_tesla_inner_gyro`;
  teslaInnerGyroPivot.add(innerGyroMesh);
  teslaCorePivot.add(teslaInnerGyroPivot);

  const teslaHeartMat = createLuminousMat(
    `${prefix}_tempest_tesla_heart_mat`,
    0.66,
    1.54,
    1.76,
    TEMPEST_CORE_MAX_HDR,
    matsOut,
  );
  const heartMesh = new THREE.Mesh(geos.teslaHeartGlow, teslaHeartMat);
  heartMesh.name = `${prefix}_tempest_tesla_heart`;
  teslaCorePivot.add(heartMesh);
  root.add(teslaCorePivot);

  const arcFilamentsMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRAZIER_UV_NORMAL_VERT,
    fragmentShader: TEMPEST_ARC_FILAMENT_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uKindled: { value: 1 },
      uCobaltArc: { value: makeClampedColor(0.24, 0.86, 1.72, TEMPEST_ARC_MAX_HDR) },
      uCyanCore: { value: makeClampedColor(1.02, 1.66, 1.78, TEMPEST_ARC_MAX_HDR) },
      uGoldSpark: { value: makeClampedColor(1.76, 1.46, 0.56, TEMPEST_ARC_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  arcFilamentsMat.name = `${prefix}_tempest_arc_filaments_mat`;
  matsOut.push(arcFilamentsMat);

  const arcFilamentsMesh = new THREE.Mesh(geos.arcFilaments, arcFilamentsMat);
  arcFilamentsMesh.name = `${prefix}_tempest_arc_filaments`;
  root.add(arcFilamentsMesh);

  const galeSparksPivot = new THREE.Group();
  galeSparksPivot.name = `${prefix}_tempest_gale_sparks_pivot`;
  galeSparksPivot.position.set(0, 2.48, 0);
  galeSparksPivot.rotation.order = 'ZYX';

  const galeSparksMat = createLuminousMat(
    `${prefix}_tempest_gale_sparks_mat`,
    0.78,
    1.56,
    1.76,
    TEMPEST_SPARK_MAX_HDR,
    matsOut,
  );
  const galeSparksMesh = new THREE.Mesh(geos.galeSparksGlow, galeSparksMat);
  galeSparksMesh.name = `${prefix}_tempest_gale_sparks`;
  galeSparksPivot.add(galeSparksMesh);
  root.add(galeSparksPivot);

  return {
    root,
    teslaCorePivot,
    teslaOuterGyroPivot,
    teslaInnerGyroPivot,
    galeSparksPivot,
    coilAccentsMat,
    teslaHeartMat,
    galeSparksMat,
    arcFilamentsMat,
  };
}

function animateTempestArcRig(
  rig: TempestArcRig,
  time: number,
  kindled: number,
  phase: number,
): void {
  const k = clamp(kindled, 0, 1);
  const t = time + phase;
  const crackle = 0.9 + 0.1 * Math.sin(t * 9.3) * Math.cos(t * 5.7);

  rig.arcFilamentsMat.uniforms.uTime.value = time;
  rig.arcFilamentsMat.uniforms.uKindled.value = k;

  // Levitating Tesla core gentle hover + counter-rotating brass gyro rings
  rig.teslaCorePivot.position.y = 2.48 + Math.sin(t * (1.35 + 1.15 * k)) * (0.025 + 0.035 * k);
  rig.teslaCorePivot.rotation.set(0, t * (0.28 + 0.72 * k), 0);

  rig.teslaOuterGyroPivot.rotation.set(
    Math.sin(t * (0.85 + 0.9 * k)) * (0.24 + 0.28 * k),
    t * (0.55 + 1.35 * k),
    Math.cos(t * (0.75 + 0.8 * k)) * (0.18 + 0.22 * k),
  );
  rig.teslaInnerGyroPivot.rotation.set(
    -t * (0.62 + 1.45 * k),
    -t * (0.48 + 1.12 * k),
    Math.sin(t * 1.2) * (0.2 + 0.25 * k),
  );

  // Orbiting gale sparks
  rig.galeSparksPivot.rotation.set(
    Math.sin(t * 1.1) * (0.04 + 0.06 * k),
    -t * (0.36 + 0.88 * k),
    Math.cos(t * 0.95) * (0.04 + 0.06 * k),
  );
  const sparkScale = lerp(0.7, 1.04, k);
  rig.galeSparksPivot.scale.set(sparkScale, sparkScale, sparkScale);

  const coilGain = lerp(0.42, 1.0, k) * crackle;
  setClampedRGB(
    rig.coilAccentsMat.color,
    0.46 * coilGain,
    1.44 * coilGain,
    1.74 * coilGain,
    TEMPEST_COIL_MAX_HDR,
  );

  const coreGain = lerp(0.46, 1.0, k) * (0.92 + 0.08 * Math.sin(t * 7.8));
  setClampedRGB(
    rig.teslaHeartMat.color,
    0.66 * coreGain,
    1.54 * coreGain,
    1.76 * coreGain,
    TEMPEST_CORE_MAX_HDR,
  );

  const sparkGain = lerp(0.32, 1.0, k) * crackle;
  setClampedRGB(
    rig.galeSparksMat.color,
    0.78 * sparkGain,
    1.56 * sparkGain,
    1.76 * sparkGain,
    TEMPEST_SPARK_MAX_HDR,
  );
}

// ============================================================================
// 11. Brazier 4: Nightlord Censer Brazier (`nightlord_censer_brazier`)
//     Abyssal Cloister — Dusk-Incense Resolve (~2.7m W x 3.60m H, minY = 0.0000)
// ============================================================================

interface NightlordCenserGeos {
  censerSolid: THREE.BufferGeometry;
  daisRunesGlow: THREE.BufferGeometry;
  cauldronVentsGlow: THREE.BufferGeometry;
  incensePlumes: THREE.BufferGeometry;
  ashMotesSolid: THREE.BufferGeometry;
  ashMotesGlow: THREE.BufferGeometry;
}

interface NightlordCenserRig {
  root: THREE.Group;
  incensePivot: THREE.Group;
  ashMotesPivot: THREE.Group;
  daisRunesMat: THREE.MeshBasicMaterial;
  cauldronVentsMat: THREE.MeshBasicMaterial;
  ashMotesGlowMat: THREE.MeshBasicMaterial;
  incensePlumesMat: THREE.ShaderMaterial;
}

function buildNightlordCenserGeos(): NightlordCenserGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];
  const ventParts: THREE.BufferGeometry[] = [];
  const plumeParts: THREE.BufferGeometry[] = [];
  const ashSolidParts: THREE.BufferGeometry[] = [];
  const ashGlowParts: THREE.BufferGeometry[] = [];

  const octOff = Math.PI / 8;

  // --- A. 3-Tier Stepped Dark Volcanic Basalt Dais (y = 0.00..0.58m, R = 1.32m) ---
  // Tier 1 (strictly flush minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.32 },
        { y: 0.035, rx: 1.33 },
        { y: 0.17, rx: 1.29 },
        { y: 0.2, rx: 1.23 },
      ],
      8,
      { angleOffset: octOff },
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
  // Tier 2
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.18, rx: 1.14 },
        { y: 0.22, rx: 1.13 },
        { y: 0.36, rx: 1.09 },
        { y: 0.39, rx: 1.03 },
      ],
      8,
      { angleOffset: octOff },
    ),
    TONE.basaltMid,
  );
  // Tier 3
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.37, rx: 0.96 },
        { y: 0.41, rx: 0.95 },
        { y: 0.55, rx: 0.92 },
        { y: 0.58, rx: 0.87 },
      ],
      8,
      { angleOffset: octOff },
    ),
    TONE.volcanicBasalt,
  );

  // Front (+Z) ceremonial basalt approach step
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.82, 0.2, 0.32, 0.032, { topTaperX: 0.9, topTaperZ: 0.88 }),
    TONE.basaltMid,
    0,
    0.0,
    1.15,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );

  // Burnished-gold eclipse inlay rings & 8 radial eclipse ticks around dais bevels
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.02, 0.37],
        [1.08, 0.38],
        [1.07, 0.41],
        [1.01, 0.41],
      ],
      8,
      { angleOffset: octOff },
    ),
    TONE.eclipseGold,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.89, 0.018, 6, 16, 0.8),
    TONE.darkGold,
    0,
    0.575,
    0,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.055, 0.032, 0.16, 0.008),
      TONE.eclipseGold,
      Math.sin(a) * 1.16,
      0.19,
      Math.cos(a) * 1.16,
      0,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
    // Recessed violet rune channel glow strips between eclipse ticks (<= 1.74 HDR)
    const ar = a + octOff;
    placeLuminousPart(
      runeParts,
      buildRawChamferedBlock(0.03, 0.022, 0.18, 0.006),
      [0.82, 0.46, 0.9],
      [0.44, 0.14, 0.78],
      Math.sin(ar) * 1.0,
      0.382,
      Math.cos(ar) * 1.0,
      0,
      ar,
      0,
      1,
      1,
      1,
      'YXZ',
    );
  }

  // Central sculpted obsidian pedestal stem & gothic lotus calyx supporting the cauldron (y = 0.56..1.38m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.56, rx: 0.46 },
        { y: 0.68, rx: 0.38 },
        { y: 0.94, rx: 0.28, fluteAmp: 0.06 },
        { y: 1.16, rx: 0.34, fluteAmp: 0.06 },
        { y: 1.38, rx: 0.52 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.obsidianPitch,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.35, 0.026, 6, 16),
    TONE.darkGold,
    0,
    1.14,
    0,
  );

  // --- B. 4 Arched Gothic Obsidian Stanchions (45, 135, 225, 315 deg, y = 0.54..2.38m) ---
  const stanchionBase = Math.PI * 0.25;
  const stanchionStep = Math.PI * 0.5;
  for (let i = 0; i < 4; i++) {
    const a = stanchionBase + i * stanchionStep;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    const tx = cA;
    const tz = -sA;

    const stanchionProfile: readonly [number, number, number, number][] = [
      [0.84, 0.54, 0.082, 0.088],
      [0.95, 0.78, 0.08, 0.086],
      [1.1, 1.08, 0.076, 0.084],
      [1.18, 1.42, 0.072, 0.08],
      [1.16, 1.72, 0.066, 0.074],
      [1.07, 1.98, 0.062, 0.068],
      [0.98, 2.16, 0.056, 0.062],
      [0.95, 2.26, 0.044, 0.048],
    ];
    const pts: [number, number, number][] = [];
    const hws: number[] = [];
    const hts: number[] = [];
    for (let k = 0; k < stanchionProfile.length; k++) {
      const [rr, yy, hw, ht] = stanchionProfile[k];
      pts.push([sA * rr, yy, cA * rr]);
      hws.push(hw);
      hts.push(ht);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(pts, hws, hts, { refAxis: [tx, 0, tz], bevelRatio: 0.34 }),
      TONE.obsidianFacet,
    );

    // Gilded Gothic dorsal rib riding along each stanchion
    const gPts: [number, number, number][] = [];
    const gHws: number[] = [];
    const gHts: number[] = [];
    for (let k = 1; k < stanchionProfile.length; k++) {
      const [rr, yy] = stanchionProfile[k];
      gPts.push([sA * (rr + 0.048), yy, cA * (rr + 0.048)]);
      gHws.push(0.02);
      gHts.push(0.024);
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(gPts, gHws, gHts, { refAxis: [tx, 0, tz] }),
      TONE.darkGold,
    );

    // Gothic lancet finial crowning each stanchion cleanly into the cauldron rim (y = 2.16..2.38m)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.058, 0.052, 0.24, 6, { midBulge: 0.68 }),
      TONE.eclipseGold,
      sA * 0.96,
      2.15,
      cA * 0.96,
    );
    // Gold strap bracket tying stanchion shoulder into the cauldron belly
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sA * 0.82, 1.56, cA * 0.82],
          [sA * 1.15, 1.56, cA * 1.15],
        ],
        [0.036, 0.036],
        [0.03, 0.03],
        { refAxis: [0, 1, 0] },
      ),
      TONE.darkGold,
    );
  }

  // --- C. Monumental Perforated Dark-Gold & Obsidian Incense Cauldron (y = 1.32..2.32m, R = 0.94m) ---
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.16, 1.32],
        [0.44, 1.36],
        [0.68, 1.48],
        [0.86, 1.66],
        [0.94, 1.88],
        [0.93, 2.06],
        [0.955, 2.18],
        [0.94, 2.28],
        [0.86, 2.29],
        [0.8, 2.18],
        [0.74, 2.02],
        [0.58, 1.9],
        [0.24, 1.85],
        [0.06, 1.85],
      ],
      32,
      { fluteLobes: 16, fluteAmp: 0.03 },
    ),
    TONE.obsidianPitch,
  );
  // Heavy dark-gold cauldron lip collar & equatorial frieze band
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.925, 0.042, 8, 32, 0.9),
    TONE.darkGold,
    0,
    2.24,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.935, 0.026, 6, 32, 0.82),
    TONE.eclipseGold,
    0,
    1.86,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.84, 0.022, 6, 32, 0.8),
    TONE.darkGold,
    0,
    1.62,
    0,
  );

  // 12 perforated pale-violet glowing incense vents inlaid around cauldron frieze (y = 1.98m, <= 1.76 HDR)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + Math.PI / 12;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    // Dark-gold lancet vent frame
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.068, 0.018, 6, 10, 1.25),
      TONE.darkGold,
      sA * 0.925,
      1.98,
      cA * 0.925,
      Math.PI * 0.5,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
    // Glowing pale-violet incense vent core
    placeLuminousPart(
      ventParts,
      buildRawFacetedGem(0.052, 0.072, 0.072, 8),
      [0.88, 0.58, 0.9],
      [0.48, 0.16, 0.84],
      sA * 0.935,
      1.98,
      cA * 0.935,
    );
  }

  // Dark smoldering incense ash bed & violet glowing incense coals inside cauldron
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 1.86, rx: 0.72 },
        { y: 1.97, rx: 0.7, fluteAmp: 0.04 },
        { y: 2.06, rx: 0.52, fluteAmp: 0.06 },
        { y: 2.11, rx: 0.24 },
      ],
      16,
      { fluteLobes: 8 },
    ),
    TONE.censerAshBed,
  );
  placeLuminousPart(
    ventParts,
    buildRawTurnedLoft(
      [
        { y: 1.98, rx: 0.52 },
        { y: 2.07, rx: 0.4, fluteAmp: 0.07 },
        { y: 2.13, rx: 0.2, fluteAmp: 0.09 },
        { y: 2.16, rx: 0.06 },
      ],
      12,
      { fluteLobes: 6 },
    ),
    [0.88, 0.54, 0.9],
    [0.44, 0.14, 0.8],
  );
  // 10 dark faceted obsidian ash/charcoal chunks seated on the glowing pale-violet coal dome (matching Solar Hearth ember contrast)
  for (let i = 0; i < 10; i++) {
    const inner = i < 4;
    const a = inner ? (i / 4) * TAU + 0.42 : ((i - 4) / 6) * TAU + 0.18;
    const rad = inner ? 0.17 + (i % 2) * 0.05 : 0.34 + (i % 3) * 0.065;
    const yChunk = inner ? 2.135 - rad * 0.08 : 2.09 - (rad - 0.32) * 0.28;
    placeTonePart(
      solidParts,
      buildRawFacetedGem(
        inner ? 0.068 + (i % 2) * 0.014 : 0.082 + (i % 2) * 0.018,
        inner ? 0.052 : 0.06,
        0.04,
        7,
      ),
      i % 2 === 0 ? TONE.obsidianPitch : TONE.censerAshBed,
      Math.sin(a) * rad,
      yChunk,
      Math.cos(a) * rad,
      0.24 * (i % 3),
      a,
      0.19,
    );
  }
  // 6 glowing pale-violet ember nuggets nestled between the obsidian charcoal chunks
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.52;
    const rad = 0.24 + (i % 2) * 0.13;
    const yEmber = 2.11 - (rad - 0.22) * 0.22;
    placeLuminousPart(
      ventParts,
      buildRawFacetedGem(0.05 + (i % 2) * 0.012, 0.044, 0.03, 6),
      [0.9, 0.6, 0.9],
      [0.48, 0.16, 0.84],
      Math.sin(a) * rad,
      yEmber,
      Math.cos(a) * rad,
      0.26 * (i % 2),
      a,
      0.2,
    );
  }

  // --- D. 4 Anchored Eclipsed Golden Crescent Rim Ornaments (0, 90, 180, 270 deg — ZERO floating tips!) ---
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    const rRim = 0.915;

    // 1. Solid sculpted dark-gold mounting saddle sunk cleanly INTO the cauldron lip (y = 2.10..2.30m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.18, 0.2, 0.14, 0.022, { topTaperX: 0.82, topTaperZ: 0.85 }),
      TONE.darkGold,
      sA * rRim,
      2.1,
      cA * rRim,
      0,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
    // 2. Sculpted vertical golden crescent cradle whose lower belly is embedded INTO the saddle (y = 2.25..2.65m)
    placeTonePart(
      solidParts,
      buildRawVerticalCrescent(0.21, 2.38, 16, 0.036, 0.026),
      TONE.eclipseGold,
      sA * rRim,
      2.24,
      cA * rRim,
      0,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
    // 3. Central golden stem bridging saddle up to the eclipsed obsidian disc (guaranteed physical anchor!)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 2.24, rx: 0.028 },
          { y: 2.41, rx: 0.022 },
        ],
        8,
      ),
      TONE.darkGold,
      sA * rRim,
      0,
      cA * rRim,
    );
    // 4. Faceted dark obsidian eclipse disc seated solidly onto the golden stem inside the crescent
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: -0.028, rx: 0.095 },
          { y: 0.0, rx: 0.102 },
          { y: 0.028, rx: 0.095 },
        ],
        14,
      ),
      TONE.obsidianFacet,
      sA * rRim,
      2.44,
      cA * rRim,
      Math.PI * 0.5,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
    // Fine golden eclipse rim collar around the obsidian disc
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.102, 0.014, 6, 16),
      TONE.eclipseGold,
      sA * rRim,
      2.44,
      cA * rRim,
      Math.PI * 0.5,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
      'YXZ',
    );
  }

  // --- E. 5 Outer + 2 Central High-Tessellation (segs = 28) Wispy S-Spiraling Velvet-Violet Incense Tendrils (y = 2.10..3.64m) ---
  const plumeSegs = 28;
  for (let i = 0; i < 5; i++) {
    const baseAng = (i / 5) * TAU + 0.3;
    const startR = 0.07 + (i % 2) * 0.07;
    const endR = 0.24 + (i % 3) * 0.075;
    const topY = 3.26 + (i % 3) * 0.15;
    const pts: [number, number, number][] = [];
    for (let s = 0; s <= plumeSegs; s++) {
      const t = s / plumeSegs;
      const swirl = baseAng + t * (2.35 + (i % 2) * 0.35) + Math.sin(t * Math.PI * 2.0 + i) * 0.34;
      const rad = lerp(startR, endR, smoothstep(0.0, 0.82, t)) + Math.sin(t * Math.PI * 1.6 + i) * 0.055;
      pts.push([Math.sin(swirl) * rad, lerp(2.1, topY, t), Math.cos(swirl) * rad]);
    }
    plumeParts.push(
      buildUvSpiralIncenseRibbon(
        pts,
        0.095 + (i % 2) * 0.01,
        0.135 + (i % 3) * 0.01,
        0.82 + (i % 2) * 0.16,
        i * 1.15,
      ),
    );
  }
  // 2 narrower spiraling central incense wisps rising out of the coal dome core (zero rigid revolve shell!)
  for (let i = 0; i < 2; i++) {
    const baseAng = i * Math.PI + 0.7;
    const startR = 0.025 + i * 0.02;
    const endR = 0.13 + i * 0.04;
    const topY = 3.5 + i * 0.13;
    const dir = i === 0 ? 1 : -1;
    const pts: [number, number, number][] = [];
    for (let s = 0; s <= plumeSegs; s++) {
      const t = s / plumeSegs;
      const swirl = baseAng + dir * t * 2.85 + Math.sin(t * Math.PI * 2.2 + i * 1.7) * 0.28;
      const rad = lerp(startR, endR, smoothstep(0.0, 0.78, t)) + Math.sin(t * Math.PI * 2.0 + i) * 0.035;
      pts.push([Math.sin(swirl) * rad, lerp(2.12, topY, t), Math.cos(swirl) * rad]);
    }
    plumeParts.push(buildUvSpiralIncenseRibbon(pts, 0.085, 0.125, dir * 0.92, i * 1.6));
  }

  // --- F. 8 Slow-Orbiting Obsidian-and-Gold Ash Motes (local to ashMotesPivot at y = 2.68m) ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    const rad = 1.08 + (i % 3) * 0.09;
    const dy = -0.22 + (i / 8) * 0.82;
    placeTonePart(
      ashSolidParts,
      buildRawFacetedGem(0.044, 0.068, 0.052, 6),
      TONE.obsidianFacet,
      Math.sin(a) * rad,
      dy,
      Math.cos(a) * rad,
      0.34,
      a,
      0.26,
    );
    // Tiny glowing gold-violet ember fleck nestled beside each ash mote
    placeLuminousPart(
      ashGlowParts,
      buildRawFacetedGem(0.022, 0.032, 0.026, 5),
      i % 2 === 0 ? [0.88, 0.64, 0.9] : [0.9, 0.72, 0.32],
      [0.52, 0.2, 0.84],
      Math.sin(a + 0.14) * (rad - 0.08),
      dy + 0.06,
      Math.cos(a + 0.14) * (rad - 0.08),
    );
  }

  return {
    censerSolid: mergeSculptedGeos(solidParts, true, true),
    daisRunesGlow: mergeSculptedGeos(runeParts, true, false),
    cauldronVentsGlow: mergeSculptedGeos(ventParts, true, false),
    incensePlumes: mergeUvEffectGeos(plumeParts),
    ashMotesSolid: mergeSculptedGeos(ashSolidParts, true, false),
    ashMotesGlow: mergeSculptedGeos(ashGlowParts, true, false),
  };
}

function instantiateNightlordCenserRig(
  geos: NightlordCenserGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): NightlordCenserRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_censer_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.censerSolid, solidMat);
  solidMesh.name = `${prefix}_nightlord_censer_solid`;
  root.add(solidMesh);

  const daisRunesMat = createLuminousMat(
    `${prefix}_nightlord_dais_runes_mat`,
    1.16,
    0.58,
    1.72,
    NIGHTLORD_RUNE_MAX_HDR,
    matsOut,
  );
  const daisRunesMesh = new THREE.Mesh(geos.daisRunesGlow, daisRunesMat);
  daisRunesMesh.name = `${prefix}_nightlord_dais_runes`;
  root.add(daisRunesMesh);

  const cauldronVentsMat = createLuminousMat(
    `${prefix}_nightlord_cauldron_vents_mat`,
    1.36,
    0.72,
    1.76,
    NIGHTLORD_VENT_MAX_HDR,
    matsOut,
  );
  const cauldronVentsMesh = new THREE.Mesh(geos.cauldronVentsGlow, cauldronVentsMat);
  cauldronVentsMesh.name = `${prefix}_nightlord_cauldron_vents`;
  root.add(cauldronVentsMesh);

  const incensePivot = new THREE.Group();
  incensePivot.name = `${prefix}_nightlord_incense_pivot`;
  incensePivot.position.set(0, 0, 0);
  incensePivot.rotation.order = 'ZYX';

  const incensePlumesMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRAZIER_UV_NORMAL_VERT,
    fragmentShader: DUSK_INCENSE_PLUME_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uKindled: { value: 1 },
      uVelvetCore: { value: makeClampedColor(0.56, 0.2, 1.18, NIGHTLORD_PLUME_MAX_HDR) },
      uPaleViolet: { value: makeClampedColor(1.24, 0.72, 1.76, NIGHTLORD_PLUME_MAX_HDR) },
      uEclipseGold: { value: makeClampedColor(1.74, 1.32, 0.56, NIGHTLORD_PLUME_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  incensePlumesMat.name = `${prefix}_nightlord_incense_plumes_mat`;
  matsOut.push(incensePlumesMat);

  const incensePlumesMesh = new THREE.Mesh(geos.incensePlumes, incensePlumesMat);
  incensePlumesMesh.name = `${prefix}_nightlord_incense_plumes`;
  incensePivot.add(incensePlumesMesh);
  root.add(incensePivot);

  const ashMotesPivot = new THREE.Group();
  ashMotesPivot.name = `${prefix}_nightlord_ash_motes_pivot`;
  ashMotesPivot.position.set(0, 2.68, 0);
  ashMotesPivot.rotation.order = 'ZYX';

  const ashSolidMesh = new THREE.Mesh(geos.ashMotesSolid, solidMat);
  ashSolidMesh.name = `${prefix}_nightlord_ash_motes_solid`;
  ashMotesPivot.add(ashSolidMesh);

  const ashMotesGlowMat = createLuminousMat(
    `${prefix}_nightlord_ash_motes_glow_mat`,
    1.32,
    0.78,
    1.72,
    NIGHTLORD_ASH_MAX_HDR,
    matsOut,
  );
  const ashGlowMesh = new THREE.Mesh(geos.ashMotesGlow, ashMotesGlowMat);
  ashGlowMesh.name = `${prefix}_nightlord_ash_motes_glow`;
  ashMotesPivot.add(ashGlowMesh);
  root.add(ashMotesPivot);

  return {
    root,
    incensePivot,
    ashMotesPivot,
    daisRunesMat,
    cauldronVentsMat,
    ashMotesGlowMat,
    incensePlumesMat,
  };
}

function animateNightlordCenserRig(
  rig: NightlordCenserRig,
  time: number,
  kindled: number,
  phase: number,
): void {
  const k = clamp(kindled, 0, 1);
  const t = time + phase;
  const pulse = 0.92 + 0.08 * Math.sin(t * 3.4);

  rig.incensePlumesMat.uniforms.uTime.value = time;
  rig.incensePlumesMat.uniforms.uKindled.value = k;

  // Gentle swirling rise of the velvet-violet incense ribbons
  rig.incensePivot.rotation.set(
    Math.sin(t * 0.72) * (0.015 + 0.025 * k),
    t * (0.14 + 0.3 * k),
    Math.cos(t * 0.65) * (0.015 + 0.025 * k),
  );

  // Slow ritual orbit of obsidian-and-gold ash motes
  rig.ashMotesPivot.rotation.set(
    Math.sin(t * 0.55) * (0.03 + 0.04 * k),
    -t * (0.16 + 0.34 * k),
    Math.cos(t * 0.48) * (0.03 + 0.04 * k),
  );
  rig.ashMotesPivot.position.y = 2.68 + Math.sin(t * 0.9) * (0.04 + 0.07 * k);
  const ashScale = lerp(0.84, 1.04, k);
  rig.ashMotesPivot.scale.set(ashScale, ashScale, ashScale);

  const runeGain = lerp(0.38, 1.0, k) * pulse;
  setClampedRGB(
    rig.daisRunesMat.color,
    1.16 * runeGain,
    0.58 * runeGain,
    1.72 * runeGain,
    NIGHTLORD_RUNE_MAX_HDR,
  );

  const ventGain = lerp(0.42, 1.0, k) * (0.9 + 0.1 * Math.sin(t * 4.5));
  setClampedRGB(
    rig.cauldronVentsMat.color,
    1.36 * ventGain,
    0.72 * ventGain,
    1.76 * ventGain,
    NIGHTLORD_VENT_MAX_HDR,
  );

  const ashGain = lerp(0.34, 1.0, k) * pulse;
  setClampedRGB(
    rig.ashMotesGlowMat.color,
    1.32 * ashGain,
    0.78 * ashGain,
    1.72 * ashGain,
    NIGHTLORD_ASH_MAX_HDR,
  );
}

// ============================================================================
// 12. Shared Geometry Builder & Standalone Model Factory
// ============================================================================

interface AllSanctuaryBrazierGeos {
  solar: SolarHearthGeos;
  glacial: GlacialCairnGeos;
  tempest: TempestArcGeos;
  nightlord: NightlordCenserGeos;
  all: THREE.BufferGeometry[];
}

function buildAllSanctuaryBrazierGeos(): AllSanctuaryBrazierGeos {
  const solar = buildSolarHearthGeos();
  const glacial = buildGlacialCairnGeos();
  const tempest = buildTempestArcGeos();
  const nightlord = buildNightlordCenserGeos();
  const all: THREE.BufferGeometry[] = [
    solar.brazierSolid,
    solar.emberCoalsGlow,
    solar.flameTongues,
    solar.emberSparksGlow,
    glacial.cairnSolid,
    glacial.cryoCoalsGlow,
    glacial.cryoFlameTongues,
    glacial.frostSparksGlow,
    glacial.coldMistCollar,
    tempest.brazierSolid,
    tempest.coilAccentsGlow,
    tempest.teslaOuterGyroSolid,
    tempest.teslaInnerGyroSolid,
    tempest.teslaHeartGlow,
    tempest.arcFilaments,
    tempest.galeSparksGlow,
    nightlord.censerSolid,
    nightlord.daisRunesGlow,
    nightlord.cauldronVentsGlow,
    nightlord.incensePlumes,
    nightlord.ashMotesSolid,
    nightlord.ashMotesGlow,
  ];
  return { solar, glacial, tempest, nightlord, all };
}

function resolveInitialKindled(options?: SanctuaryBrazierModelOptions): number {
  if (!options) return 1.0;
  if (typeof options.activeBlend === 'number' && Number.isFinite(options.activeBlend)) {
    return clamp(options.activeBlend, 0, 1);
  }
  if (typeof options.kindled === 'boolean') {
    return options.kindled ? 1.0 : 0.0;
  }
  return 1.0;
}

export function createSanctuaryBrazierModel(
  kind: SanctuaryBrazierKind,
  options?: SanctuaryBrazierModelOptions,
): SanctuaryBrazierModelHandle {
  const idx = resolveKindIndex(kind);
  const resolvedKind: SanctuaryBrazierKind =
    idx >= 0 ? SANCTUARY_BRAZIER_KINDS[idx] : 'solar_hearth_brazier';

  const group = new THREE.Group();
  group.name = `sanctuary_brazier_standalone_${resolvedKind}`;
  group.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(
    `sanctuary_brazier_standalone_${resolvedKind}_solid_mat`,
    materials,
  );

  let disposed = false;
  let lastTime = 0;
  const defaultKindled = resolveInitialKindled(options);

  if (resolvedKind === 'solar_hearth_brazier') {
    const geos = buildSolarHearthGeos();
    geometries.push(
      geos.brazierSolid,
      geos.emberCoalsGlow,
      geos.flameTongues,
      geos.emberSparksGlow,
    );
    const rig = instantiateSolarHearthRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateSolarHearthRig(rig, 0, defaultKindled, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, kindledFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeKindled =
          typeof kindledFactor === 'number' && Number.isFinite(kindledFactor)
            ? clamp(kindledFactor, 0, 1)
            : defaultKindled;
        lastTime = safeTime;
        animateSolarHearthRig(rig, safeTime, safeKindled, 0);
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

  if (resolvedKind === 'glacial_cairn_brazier') {
    const geos = buildGlacialCairnGeos();
    geometries.push(
      geos.cairnSolid,
      geos.cryoCoalsGlow,
      geos.cryoFlameTongues,
      geos.frostSparksGlow,
      geos.coldMistCollar,
    );
    const rig = instantiateGlacialCairnRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateGlacialCairnRig(rig, 0, defaultKindled, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, kindledFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeKindled =
          typeof kindledFactor === 'number' && Number.isFinite(kindledFactor)
            ? clamp(kindledFactor, 0, 1)
            : defaultKindled;
        lastTime = safeTime;
        animateGlacialCairnRig(rig, safeTime, safeKindled, 0);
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

  if (resolvedKind === 'tempest_arc_brazier') {
    const geos = buildTempestArcGeos();
    geometries.push(
      geos.brazierSolid,
      geos.coilAccentsGlow,
      geos.teslaOuterGyroSolid,
      geos.teslaInnerGyroSolid,
      geos.teslaHeartGlow,
      geos.arcFilaments,
      geos.galeSparksGlow,
    );
    const rig = instantiateTempestArcRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestArcRig(rig, 0, defaultKindled, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, kindledFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeKindled =
          typeof kindledFactor === 'number' && Number.isFinite(kindledFactor)
            ? clamp(kindledFactor, 0, 1)
            : defaultKindled;
        lastTime = safeTime;
        animateTempestArcRig(rig, safeTime, safeKindled, 0);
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

  // nightlord_censer_brazier
  const geos = buildNightlordCenserGeos();
  geometries.push(
    geos.censerSolid,
    geos.daisRunesGlow,
    geos.cauldronVentsGlow,
    geos.incensePlumes,
    geos.ashMotesSolid,
    geos.ashMotesGlow,
  );
  const rig = instantiateNightlordCenserRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordCenserRig(rig, 0, defaultKindled, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, kindledFactor?: number): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeKindled =
        typeof kindledFactor === 'number' && Number.isFinite(kindledFactor)
          ? clamp(kindledFactor, 0, 1)
          : defaultKindled;
      lastTime = safeTime;
      animateNightlordCenserRig(rig, safeTime, safeKindled, 0);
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
// 13. Pooled Zero-Allocation Sanctuary Braziers View (`SanctuaryBraziersView`)
// ============================================================================

interface PooledSanctuaryBrazierSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  kindledFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  kindledFactor: number;
  root: THREE.Group;
  solar: SolarHearthRig;
  glacial: GlacialCairnRig;
  tempest: TempestArcRig;
  nightlord: NightlordCenserRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class SanctuaryBraziersView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledSanctuaryBrazierSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | SanctuaryBraziersViewOptions | null,
    opts?: SanctuaryBraziersViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: SanctuaryBraziersViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : SANCTUARY_BRAZIER_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : SANCTUARY_BRAZIER_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'SanctuaryBraziersViewRoot';
    this.group.rotation.order = 'YXZ';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllSanctuaryBrazierGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'sanctuary_braziers_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `sanctuary_brazier_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.rotation.order = 'YXZ';
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const solar = instantiateSolarHearthRig(
          geoSets.solar,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const glacial = instantiateGlacialCairnRig(
          geoSets.glacial,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestArcRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordCenserRig(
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
          kindledFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          kindledFactor: 0,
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

  private resetSlot(slot: PooledSanctuaryBrazierSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.kindledFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.kindledFactor = 0;
    slot.root.visible = false;
    slot.solar.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlot(
    slot: PooledSanctuaryBrazierSlot,
    entry: SanctuaryBrazierSlot,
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
    slot.kindledFlag = Boolean(entry.kindled || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.kindledFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.kindledFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.kindledFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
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
    slot.glacial.cryoFlameMat.uniforms.uPhase.value = phase;
    slot.glacial.coldMistMat.uniforms.uPhase.value = phase;
    slot.tempest.arcFilamentsMat.uniforms.uPhase.value = phase;
    slot.nightlord.incensePlumesMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledSanctuaryBrazierSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.kindledFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateSolarHearthRig(slot.solar, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialCairnRig(slot.glacial, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestArcRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordCenserRig(slot.nightlord, time, b, phase);
    }
  }

  setBrazier(entry: SanctuaryBrazierSlot): boolean {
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

  place(entry: SanctuaryBrazierSlot): boolean {
    return this.setBrazier(entry);
  }

  removeBrazier(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncBraziers(
    entries: readonly SanctuaryBrazierSlot[],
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

  setBrazierKindled(id: string, kindled: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.kindledFlag = Boolean(kindled);
    if (snap) {
      slot.kindledFactor = slot.kindledFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.kindledFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.kindledFactor !== targetBlend) {
        const diff = targetBlend - slot.kindledFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.kindledFactor = targetBlend;
        } else {
          slot.kindledFactor = clamp(slot.kindledFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getKindledFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].kindledFactor;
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
