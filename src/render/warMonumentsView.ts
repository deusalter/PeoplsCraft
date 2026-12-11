// Sculpted 3D Monumental War-Monuments & Oath Cenotaphs (`WarMonumentsView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental war-monuments & oath cenotaphs across PeoplsCraft biomes
// (front facing +Z, strict flush grounding minY = 0.0000, width ~3.4m-3.8m, height ~4.85m-5.20m):
//   1. Dawn Paladin Cenotaph (`dawn_paladin_cenotaph`, Royal Court — Gilded Blade / Valor Aura,
//      auraRadiusM = 22, ~3.4m W x 4.95m H, minY = 0.0000):
//      - 3-tier chamfered octagonal ivory-marble & dark-bronze dais (y = 0.00..0.64m) with front
//        ceremonial stairs (+Z), stair cheek-walls, and gilded corner studs.
//      - Carved marble cenotaph sarcophagus plinth (y = 0.64..1.62m) with recessed bronze oath
//        relief panels, corner scroll pilasters, inlaid valor oath inscriptions, and capstone.
//      - Monumental sculpted gilded paladin greatsword (y = 1.48..4.58m) thrust vertically
//        blade-down into the capstone: double-edged diamond-section fuller blade with raised gold
//        ridge, 1.18m winged crossguard, wire-wrapped crimson grip, and sunburst pommel.
//      - Sweeping dark-bronze & gold gothic solar-sunburst reliquary arch (y = 1.56..4.95m,
//        z = -0.36m) cradling a rotating 12-ray gilded solar sunburst halo (`sunburstPivot`
//        centered at (0, 3.68, -0.36)).
//      - Flanking carved bronze tripod oath braziers (x = +-1.18m, z = +0.58m,
//        `DAWN_OATH_BRAZIER_FRAG`, NormalBlending, <= 1.76 HDR) and bronze banner-poles flying
//        sculpted rippled crimson-gold war pennants (`pennantPivotL/R` at x = +-1.24m, y = 3.25m,
//        explicit 'ZYX' Euler order).
//   2. Glacial Vanguard Stele (`glacial_vanguard_stele`, Frost Bastion — Granite Shield / Ice Ward,
//      auraRadiusM = 18, ~3.4m W x 4.85m H, minY = 0.0000):
//      - 3-tier stepped hexagonal frost-granite bastion pedestal (y = 0.00..0.72m) with hammered-
//        silver corner cleats and front approach steps (+Z).
//      - Massive relief-sculpted kite tower-shield stele (y = 0.72..3.92m, W = 1.68m) with
//        riveted hammered-silver rim, protruding central umbo shield boss, cross-strap chevrons,
//        and proud glowing faceted frost-crystal veins (<= 1.74 HDR).
//      - Twin flanking carved sapphire glacier wing-buttresses (x = +-1.08m, y = 0.45..3.55m)
//        and twin grounded frosted oath tablets (x = +-1.12m, z = +0.72m) inscribed with cryo runes.
//      - Suspended rotating hexagonal ice-ward halo ring (`iceHaloPivot` at (0, 3.85, -0.18),
//        R = 0.96m, centered at (0,0,0), >= 11cm clearance) paired with a low face-on alpha
//        grazing-Fresnel cryo-ward veil (`ICE_WARD_VEIL_FRAG`, NormalBlending, <= 1.76 HDR).
//   3. Tempest Valkyrie Obelisk (`tempest_valkyrie_obelisk`, Sky Plaza — Winged Spire / Gale Oath,
//      auraRadiusM = 24, ~3.8m W x 5.20m H, minY = 0.0000):
//      - 2-tier octagonal fluted storm-marble & weathered-bronze plinth (y = 0.00..0.82m) with
//        four compass-point bronze volute buttresses.
//      - Gracefully tapered four-fluted storm-marble obelisk shaft (y = 0.82..5.20m) inlaid with
//        recessed bronze & cobalt lightning channels and topped by a gilded spear-pyramidion finial.
//      - Dramatic sweeping sculpted twin valkyrie feathered wings (`wingPivotL/R` at
//        x = +-0.42m, y = 2.85m, z = -0.14m, explicit 'ZYX' Euler order, 7 layered primary +
//        5 covert sculpted feather blades per wing spanning ~3.8m).
//      - Counter-rotating bronze & verdigris storm-conductor astrolabe rings
//        (`astrolabeOuterPivot`, `astrolabeInnerPivot` at (0, 3.68, 0), R = 0.92m / 0.68m,
//        >= 16cm radial clearance).
//      - Gently streaming translucent cobalt-gold gale-oath ribbons (`GALE_OATH_RIBBON_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.76 HDR).
//   4. Nightlord Requiem Spire (`nightlord_requiem_spire`, Hollow Vault — Basalt Sword / Dusk Vow,
//      auraRadiusM = 20, ~3.4m W x 5.05m H, minY = 0.0000):
//      - 3-tier chamfered volcanic-basalt & obsidian octagonal dais (y = 0.00..0.76m) inlaid with
//        burnished eclipse-gold vow-rings and glowing violet fissure seams (<= 1.76 HDR).
//      - 4 inward-sweeping fractured volcanic-obsidian gothic rib-arches (y = 0.76..4.72m,
//        R_inner >= 0.86m) framing a hollowed sanctuary core beneath a jagged obsidian crown
//        peaking at y = 5.05m.
//      - Suspended inverted dark-steel & pale-violet ritual requiem greatsword
//        (`requiemSwordPivot` at (0, 2.55, 0), tip down at y = 1.05m, horned crossguard &
//        amethyst pommel aloft at y = 3.92m, glowing pale-violet fuller rune spine <= 1.78 HDR).
//      - Sculpted eclipsed crescent dusk-vow halo (`crescentHaloPivot` at (0, 3.62, -0.22),
//        centered at (0,0,0)).
//      - 6 slow-orbiting faceted obsidian rune shards (`runeShardsPivot` at (0, 2.35, 0),
//        R = 1.18m, >= 18cm clear from gothic arches) amidst a low face-on alpha grazing-Fresnel
//        violet mist corona (`REQUIEM_MIST_FRAG`, NormalBlending, depthWrite: false, <= 1.78 HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, fluted, beveled, turned, ribbed, and swept geometry.
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`WAR_MONUMENT_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) on ALL geometry.
//   - Zero per-frame heap allocations inside `place`, `setMonument`, `removeMonument`,
//     `setMonuments`, `syncMonuments`, `setHonored`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type WarMonumentKind =
  | 'dawn_paladin_cenotaph'
  | 'glacial_vanguard_stele'
  | 'tempest_valkyrie_obelisk'
  | 'nightlord_requiem_spire';

export const WAR_MONUMENT_MAX_HDR = 1.8;
export const WAR_MONUMENT_PROXIMITY_RADIUS = 16.0;
export const WAR_MONUMENT_DEFAULT_POOL_SIZE = 8;
export const WAR_MONUMENT_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const WAR_MONUMENT_MAX_VERT_COLOR = 0.9;

export const WAR_MONUMENT_KINDS = [
  'dawn_paladin_cenotaph',
  'glacial_vanguard_stele',
  'tempest_valkyrie_obelisk',
  'nightlord_requiem_spire',
] as const;

export interface WarMonumentSpec {
  readonly kind: WarMonumentKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly auraRadiusM: number;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const WAR_MONUMENT_SPECS: Readonly<Record<WarMonumentKind, WarMonumentSpec>> = {
  dawn_paladin_cenotaph: {
    kind: 'dawn_paladin_cenotaph',
    label: 'Dawn Paladin Cenotaph',
    roleTheme: 'Royal Court — Gilded Blade / Valor Aura',
    auraRadiusM: 22,
    footprintRadius: 1.7,
    approxWidth: 3.4,
    approxHeight: 4.95,
    accentHex: 0xf5b942,
  },
  glacial_vanguard_stele: {
    kind: 'glacial_vanguard_stele',
    label: 'Glacial Vanguard Stele',
    roleTheme: 'Frost Bastion — Granite Shield / Ice Ward',
    auraRadiusM: 18,
    footprintRadius: 1.7,
    approxWidth: 3.4,
    approxHeight: 4.85,
    accentHex: 0x5ad8ff,
  },
  tempest_valkyrie_obelisk: {
    kind: 'tempest_valkyrie_obelisk',
    label: 'Tempest Valkyrie Obelisk',
    roleTheme: 'Sky Plaza — Winged Spire / Gale Oath',
    auraRadiusM: 24,
    footprintRadius: 1.9,
    approxWidth: 3.8,
    approxHeight: 5.2,
    accentHex: 0x45c8ff,
  },
  nightlord_requiem_spire: {
    kind: 'nightlord_requiem_spire',
    label: 'Nightlord Requiem Spire',
    roleTheme: 'Hollow Vault — Basalt Sword / Dusk Vow',
    auraRadiusM: 20,
    footprintRadius: 1.7,
    approxWidth: 3.4,
    approxHeight: 5.05,
    accentHex: 0xb852ff,
  },
};

export interface WarMonumentSlot {
  id: string;
  kind: WarMonumentKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  honored?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface WarMonumentModelOptions {
  honored?: boolean;
  activeBlend?: number;
}

export interface WarMonumentsViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface WarMonumentModelHandle {
  readonly group: THREE.Group;
  readonly kind: WarMonumentKind;
  update(dt: number, time: number, honoredFactor?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < WAR_MONUMENT_TOP_CAP_MAX_LINEAR_LUMA (0.65)
const DAWN_VALOR_MAX_HDR = 1.74;
const DAWN_BRAZIER_MAX_HDR = 1.76;
const GLACIAL_VEIN_MAX_HDR = 1.74;
const GLACIAL_VEIL_MAX_HDR = 1.76;
const TEMPEST_RUNE_MAX_HDR = 1.74;
const TEMPEST_RIBBON_MAX_HDR = 1.76;
const NIGHTLORD_RUNE_MAX_HDR = 1.76;
const NIGHTLORD_SWORD_MAX_HDR = 1.78;
const NIGHTLORD_MIST_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'dawn_paladin_cenotaph':
      return 0;
    case 'glacial_vanguard_stele':
      return 1;
    case 'tempest_valkyrie_obelisk':
      return 2;
    case 'nightlord_requiem_spire':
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
  maxVal = WAR_MONUMENT_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, WAR_MONUMENT_MAX_HDR));
  return c;
}

// ============================================================================
// 3. War-Monuments Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Dawn Paladin Cenotaph (Ivory Marble, Warm Shadow Stone, Dark Bronze, Gilded Gold, Paladin Steel, Crimson Velvet)
  marbleIvory: { base: [0.66, 0.62, 0.54], rim: [0.83, 0.78, 0.68], ao: 0.28, spec: 0.22, rimStr: 0.36 },
  marbleWarmMid: { base: [0.52, 0.47, 0.4], rim: [0.73, 0.67, 0.58], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  marbleShadow: { base: [0.34, 0.3, 0.25], rim: [0.56, 0.5, 0.43], ao: 0.36, spec: 0.18, rimStr: 0.4 },
  darkBronze: { base: [0.28, 0.21, 0.13], rim: [0.62, 0.46, 0.25], ao: 0.3, spec: 0.54, rimStr: 0.48 },
  burnishedBronze: { base: [0.46, 0.33, 0.16], rim: [0.76, 0.58, 0.32], ao: 0.26, spec: 0.56, rimStr: 0.48 },
  gildedGold: { base: [0.76, 0.59, 0.22], rim: [0.9, 0.78, 0.42], ao: 0.2, spec: 0.6, rimStr: 0.46 },
  paladinSteel: { base: [0.54, 0.57, 0.64], rim: [0.84, 0.87, 0.92], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  crimsonVelvet: { base: [0.48, 0.09, 0.11], rim: [0.82, 0.28, 0.24], ao: 0.32, spec: 0.22, rimStr: 0.46 },
  crimsonLeather: { base: [0.36, 0.08, 0.09], rim: [0.68, 0.22, 0.2], ao: 0.34, spec: 0.28, rimStr: 0.42 },
  charredBrazier: { base: [0.15, 0.12, 0.11], rim: [0.44, 0.32, 0.22], ao: 0.38, spec: 0.36, rimStr: 0.44 },

  // 2. Glacial Vanguard Stele (Frost Granite, Bastion Slate, Hammered Silver, Sapphire Glacier, Frost Ice)
  graniteDark: { base: [0.18, 0.22, 0.3], rim: [0.44, 0.53, 0.66], ao: 0.36, spec: 0.2, rimStr: 0.44 },
  graniteMid: { base: [0.29, 0.35, 0.44], rim: [0.56, 0.65, 0.78], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  granitePale: { base: [0.44, 0.52, 0.62], rim: [0.72, 0.81, 0.9], ao: 0.28, spec: 0.28, rimStr: 0.42 },
  hammeredSilver: { base: [0.52, 0.58, 0.68], rim: [0.82, 0.88, 0.94], ao: 0.22, spec: 0.6, rimStr: 0.5 },
  ironRivets: { base: [0.27, 0.32, 0.4], rim: [0.58, 0.66, 0.78], ao: 0.28, spec: 0.56, rimStr: 0.48 },
  sapphireGlacier: { base: [0.11, 0.36, 0.7], rim: [0.46, 0.8, 0.95], ao: 0.22, spec: 0.6, rimStr: 0.56 },
  deepGlacier: { base: [0.08, 0.21, 0.5], rim: [0.36, 0.68, 0.9], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  frostIce: { base: [0.33, 0.6, 0.8], rim: [0.68, 0.87, 0.95], ao: 0.22, spec: 0.6, rimStr: 0.52 },

  // 3. Tempest Valkyrie Obelisk (Storm Marble, Storm Slate, Alabaster Feather, Antique Bronze, Verdigris, Sky Gold)
  stormMarble: { base: [0.56, 0.61, 0.67], rim: [0.8, 0.85, 0.9], ao: 0.26, spec: 0.26, rimStr: 0.4 },
  stormMarbleShadow: { base: [0.34, 0.4, 0.49], rim: [0.6, 0.68, 0.79], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  stormSlate: { base: [0.19, 0.24, 0.33], rim: [0.46, 0.54, 0.68], ao: 0.36, spec: 0.24, rimStr: 0.46 },
  alabasterWing: { base: [0.63, 0.65, 0.69], rim: [0.84, 0.87, 0.92], ao: 0.24, spec: 0.3, rimStr: 0.42 },
  antiqueBronze: { base: [0.44, 0.32, 0.16], rim: [0.74, 0.58, 0.32], ao: 0.26, spec: 0.56, rimStr: 0.48 },
  verdigrisBronze: { base: [0.17, 0.46, 0.44], rim: [0.46, 0.78, 0.74], ao: 0.26, spec: 0.48, rimStr: 0.48 },
  skyGold: { base: [0.74, 0.57, 0.22], rim: [0.89, 0.76, 0.4], ao: 0.2, spec: 0.6, rimStr: 0.48 },

  // 4. Nightlord Requiem Spire (Volcanic Basalt, Pitch Obsidian, Dark Steel, Eclipse Gold, Amethyst Metal)
  volcanicBasalt: { base: [0.14, 0.13, 0.18], rim: [0.38, 0.33, 0.49], ao: 0.36, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.22, 0.2, 0.27], rim: [0.48, 0.42, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.5, 0.32, 0.72], ao: 0.32, spec: 0.58, rimStr: 0.56 },
  obsidianFacet: { base: [0.15, 0.13, 0.23], rim: [0.58, 0.4, 0.8], ao: 0.28, spec: 0.56, rimStr: 0.56 },
  darkSteel: { base: [0.22, 0.22, 0.3], rim: [0.62, 0.54, 0.78], ao: 0.26, spec: 0.6, rimStr: 0.54 },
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, WAR_MONUMENT_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, WAR_MONUMENT_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, WAR_MONUMENT_MAX_VERT_COLOR) : 0;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, WAR_MONUMENT_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, WAR_MONUMENT_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, WAR_MONUMENT_MAX_VERT_COLOR);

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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, WAR_MONUMENT_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, WAR_MONUMENT_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, WAR_MONUMENT_MAX_VERT_COLOR);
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
 * Closed hollow polygonal ring/collar/bezel/bowl by revolving a `(r, y)` cross-section around Y.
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
 * Symmetric faceted bipyramidal gem/orb/boss/shard centered strictly at `(0, 0, 0)`.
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
 * Sculpted double-edged diamond-section greatsword blade with concave fuller channels
 * and a proud central ridge spine. Runs from `y = yTip` (pointed tip) to `y = yHilt`
 * (ricasso shoulder); works seamlessly both tip-down (`yTip < yHilt`) and tip-up.
 */
function buildRawGreatswordBlade(
  yTip: number,
  yHilt: number,
  hiltHalfW: number,
  midHalfW: number,
  halfThick: number,
  fullerDepth = 0.34,
  notched = false,
): THREE.BufferGeometry {
  const segs = 12;
  const sides = 12;
  const pos: number[] = [];
  const idx: number[] = [];
  const yDir = yHilt >= yTip ? 1 : -1;

  for (let r = 0; r <= segs; r++) {
    const t = r / segs; // 0 = tip, 1 = hilt ricasso
    const y = lerp(yTip, yHilt, t);
    let wFactor: number;
    if (t < 0.16) {
      wFactor = smoothstep(0, 0.16, t) * 0.72;
    } else {
      const u = (t - 0.16) / 0.84;
      wFactor = lerp(0.72, 1.0, Math.pow(u, 0.72)) * lerp(midHalfW / hiltHalfW, 1.0, u);
      if (notched && t > 0.78 && t < 0.88) {
        wFactor *= 0.84;
      }
    }
    const hw = Math.max(0.003, hiltHalfW * wFactor);
    const ht = Math.max(0.0025, halfThick * lerp(0.18, 1.0, Math.pow(t, 0.55)));
    const fFrac = t > 0.22 && t < 0.92 ? fullerDepth * Math.sin(((t - 0.22) / 0.7) * Math.PI) : 0;
    const ridgeZ = ht * 1.12;
    const fullerZ = ht * (1 - fFrac) * 0.62;
    const bevelZ = ht * 0.54;
    const edgeZ = ht * 0.08;

    // 12-point cross-section around blade perimeter (CCW looking from +Y)
    const prof: readonly [number, number][] = [
      [0, ridgeZ],
      [hw * 0.26, fullerZ],
      [hw * 0.6, bevelZ],
      [hw, edgeZ],
      [hw, -edgeZ],
      [hw * 0.6, -bevelZ],
      [hw * 0.26, -fullerZ],
      [0, -ridgeZ],
      [-hw * 0.26, -fullerZ],
      [-hw * 0.6, -bevelZ],
      [-hw, -edgeZ],
      [-hw, edgeZ],
    ];
    for (let s = 0; s < sides; s++) {
      pos.push(prof[s][0], y, prof[s][1]);
    }
  }

  for (let r = 0; r < segs; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      if (yDir > 0) {
        idx.push(rowA + s, rowB + s, rowA + sn);
        idx.push(rowA + sn, rowB + s, rowB + sn);
      } else {
        idx.push(rowA + s, rowA + sn, rowB + s);
        idx.push(rowA + sn, rowB + sn, rowB + s);
      }
    }
  }

  // Cap tip and hilt ends
  const tipC = pos.length / 3;
  pos.push(0, yTip - yDir * 0.02, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    if (yDir > 0) idx.push(tipC, s, sn);
    else idx.push(tipC, sn, s);
  }
  const hiltC = pos.length / 3;
  const lastRow = segs * sides;
  pos.push(0, yHilt, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    if (yDir > 0) idx.push(hiltC, lastRow + sn, lastRow + s);
    else idx.push(hiltC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sculpted relief kite tower-shield monolith with convex front armor face, chamfered edge
 * bevels, broad arched top shoulders, and sturdy tapered toe (`yBase` to `yBase + height`).
 */
function buildRawKiteShieldBody(
  maxWidth: number,
  height: number,
  thickness: number,
  yBase: number,
  zBack = -0.02,
): THREE.BufferGeometry {
  const rows = 12;
  const sides = 12;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = bottom toe, 1 = top crest
    const y = yBase + v * height;
    let wFrac: number;
    if (v < 0.72) {
      wFrac = lerp(0.14, 1.0, Math.pow(v / 0.72, 0.62));
    } else {
      const topU = (v - 0.72) / 0.28;
      wFrac = Math.cos(topU * Math.PI * 0.44);
    }
    const hw = Math.max(0.06, maxWidth * 0.5 * wFrac);
    const zFrontPeak = zBack + thickness * (0.76 + 0.24 * Math.sin(v * Math.PI));
    const zFrontEdge = zBack + thickness * 0.42;
    const zBackEdge = zBack;

    // 12-vertex beveled armored cross-section (convex front, flat beveled back)
    const prof: readonly [number, number][] = [
      [0, zFrontPeak],
      [hw * 0.42, lerp(zFrontEdge, zFrontPeak, 0.74)],
      [hw * 0.82, lerp(zFrontEdge, zFrontPeak, 0.26)],
      [hw, zFrontEdge],
      [hw * 0.94, lerp(zBackEdge, zFrontEdge, 0.35)],
      [hw * 0.78, zBackEdge],
      [0, zBackEdge - 0.015],
      [-hw * 0.78, zBackEdge],
      [-hw * 0.94, lerp(zBackEdge, zFrontEdge, 0.35)],
      [-hw, zFrontEdge],
      [-hw * 0.82, lerp(zFrontEdge, zFrontPeak, 0.26)],
      [-hw * 0.42, lerp(zFrontEdge, zFrontPeak, 0.74)],
    ];

    for (let s = 0; s < sides; s++) {
      pos.push(prof[s][0], y, prof[s][1]);
    }
  }

  for (let r = 0; r < rows; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const botC = pos.length / 3;
  pos.push(0, yBase - 0.02, zBack + thickness * 0.35);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, s, sn);
  }
  const topC = pos.length / 3;
  const lastRow = rows * sides;
  pos.push(0, yBase + height + 0.03, zBack + thickness * 0.38);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + sn, lastRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sculpted rippled double-sided swallowtail war-pennant hanging downward from `y = 0` to `y = -length`.
 */
function buildRawPennantCloth(
  width: number,
  length: number,
  thickness: number,
  waveAmp = 0.045,
  swallowtailDepth = 0.24,
): THREE.BufferGeometry {
  const rows = 10;
  const cols = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  const hw = width * 0.5;
  const ht = thickness * 0.5;

  const samplePt = (u: number, v: number): [number, number, number] => {
    const xNorm = u * 2 - 1; // -1..1
    const taper = lerp(1.0, 0.86, v);
    const x = xNorm * hw * taper;
    const notch = (1 - Math.abs(xNorm)) * swallowtailDepth * Math.pow(v, 1.8);
    const y = -(v * length - notch);
    const wave =
      Math.sin(v * Math.PI * 2.1 + xNorm * 0.6) * waveAmp * Math.pow(v, 0.85) +
      Math.cos(xNorm * Math.PI * 0.5) * 0.018 * v;
    return [x, y, wave];
  };

  // Front face vertices
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const [x, y, z] = samplePt(u, v);
      pos.push(x, y, z + ht);
    }
  }
  const backStart = pos.length / 3;
  // Back face vertices
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const [x, y, z] = samplePt(u, v);
      pos.push(x, y, z - ht);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const f00 = r * stride + c;
      const f10 = f00 + 1;
      const f01 = f00 + stride;
      const f11 = f01 + 1;
      idx.push(f00, f01, f10);
      idx.push(f10, f01, f11);

      const b00 = backStart + f00;
      const b10 = backStart + f10;
      const b01 = backStart + f01;
      const b11 = backStart + f11;
      idx.push(b00, b10, b01);
      idx.push(b10, b11, b01);
    }
  }

  // Stitch left and right edges
  for (let r = 0; r < rows; r++) {
    const fl0 = r * stride;
    const fl1 = (r + 1) * stride;
    const bl0 = backStart + fl0;
    const bl1 = backStart + fl1;
    idx.push(fl0, bl0, fl1);
    idx.push(fl1, bl0, bl1);

    const fr0 = r * stride + cols;
    const fr1 = (r + 1) * stride + cols;
    const br0 = backStart + fr0;
    const br1 = backStart + fr1;
    idx.push(fr0, fr1, br0);
    idx.push(fr1, br1, br0);
  }

  // Stitch bottom edge
  for (let c = 0; c < cols; c++) {
    const f0 = rows * stride + c;
    const f1 = f0 + 1;
    const b0 = backStart + f0;
    const b1 = backStart + f1;
    idx.push(f0, b0, f1);
    idx.push(f1, b0, b1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sculpted curved valkyrie pinion feather blade extending along `+X` (from `x = 0` to `length`),
 * with raised central quill spine, arched aerodynamic camber, and razor-tapered tip.
 */
function buildRawFeatherBlade(
  length: number,
  maxWidth: number,
  thickness: number,
  archY = 0.08,
  sweepZ = -0.05,
): THREE.BufferGeometry {
  const segs = 8;
  const sides = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * length;
    const yC = Math.sin(t * Math.PI) * archY - Math.pow(t, 2.2) * archY * 0.45;
    const zC = Math.sin(t * Math.PI * 0.85) * sweepZ;
    const wEnv =
      t < 0.2 ? lerp(0.32, 1.0, t / 0.2) : Math.pow(Math.max(0.01, 1 - (t - 0.2) / 0.8), 0.72);
    const hw = Math.max(0.003, maxWidth * 0.5 * wEnv);
    const ht = Math.max(0.002, thickness * 0.5 * lerp(1.0, 0.24, t));

    // 6-vertex airfoil/quill cross-section in YZ plane
    const prof: readonly [number, number][] = [
      [0, ht * 1.35],
      [hw * 0.68, ht * 0.42],
      [hw, 0],
      [0, -ht * 0.95],
      [-hw, 0],
      [-hw * 0.68, ht * 0.42],
    ];
    for (let s = 0; s < sides; s++) {
      pos.push(x, yC + prof[s][0], zC + prof[s][1]);
    }
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const rootC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(rootC, sn, s);
  }
  const tipC = pos.length / 3;
  const lastRow = segs * sides;
  pos.push(length + 0.015, archY * 0.15, sweepZ * 0.4);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(tipC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sculpted eclipsed crescent arc centered strictly at `(0, 0, 0)` in XY plane, swelling richly
 * at the mid-arc and tapering smoothly to twin razor-sharp horned tips.
 */
function buildRawCrescentArc(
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
    pts.push([Math.cos(a) * rOff, Math.sin(a) * rOff, 0]);
    hws.push(Math.max(0.005, maxHalfW * bulge));
    hts.push(Math.max(0.004, maxHalfT * (0.28 + 0.72 * bulge)));
  }
  return buildRawSweptRib(pts, hws, hts, { capEnds: true, bevelRatio: 0.34, refAxis: [0, 0, 1] });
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
    const env = taperEnds ? 0.34 + 0.66 * Math.sin(v * Math.PI) : 1.0;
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
 * UV-mapped open sculpted shell around Y axis with seamless wrapped UVs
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

/**
 * UV-mapped annular veil disc in XY plane centered strictly at `(0, 0, 0)` facing `+Z`
 * (`u` = normalized radial `0..1` from innerR to outerR, `v` = angle `0..1`).
 */
function buildUvAnnularVeil(
  innerR: number,
  outerR: number,
  segs = 24,
  zBulge = 0.03,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const radSteps = 4;

  for (let r = 0; r <= radSteps; r++) {
    const u = r / radSteps;
    const rad = lerp(innerR, outerR, u);
    const z = Math.sin(u * Math.PI) * zBulge;
    for (let s = 0; s <= segs; s++) {
      const v = s / segs;
      const a = v * TAU;
      pos.push(Math.cos(a) * rad, Math.sin(a) * rad, z);
      uvs.push(u, v);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < radSteps; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b);
      idx.push(b, c, d);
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

const WAR_MONUMENT_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Dawn Paladin Cenotaph: Smooth Flowing Oath-Brazier Fire Plumes (`<= 1.76` HDR)
const DAWN_OATH_BRAZIER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uHonored;
uniform vec3 uEmberDeep;
uniform vec3 uAmberFlame;
uniform vec3 uGoldCore;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uHonored, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (2.2 + 2.0 * k) + uPhase;

  // Smooth organic upward flame waves (zero diamond grids or polka-dots)
  float ang = u * 6.2831853;
  float waveA = sin(ang * 3.0 - t * 2.1 + v * 4.5) * 0.5 + 0.5;
  float waveB = sin(ang * 2.0 + t * 1.4 - v * 6.0) * 0.5 + 0.5;
  float lick = pow(waveA * 0.58 + waveB * 0.42, 1.35);

  float heightCut = mix(0.58, 0.96, k) * (0.76 + 0.24 * lick);
  float bodyMask = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(heightCut * 0.55, heightCut, v));
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.45);
  float coreHeat = (1.0 - v) * (0.55 + 0.45 * k);

  float density = bodyMask * (0.52 + 0.48 * lick) * (0.48 + 0.52 * k);
  if (density < 0.03) discard;

  vec3 col = mix(uEmberDeep, uAmberFlame, clamp(coreHeat * 0.72 + lick * 0.35, 0.0, 1.0));
  col = mix(col, uGoldCore, clamp(coreHeat * (1.0 - fresnel * 0.5) * (0.45 + 0.45 * k), 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(density * (0.54 + 0.32 * k), 0.0, 0.84);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2. Glacial Vanguard Stele: Low Face-On Alpha Grazing-Fresnel Cryo-Ward Veil (`<= 1.76` HDR)
const ICE_WARD_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uHonored;
uniform vec3 uDeepSapphire;
uniform vec3 uCryoCyan;
uniform vec3 uFrostRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uHonored, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.9 + 1.2 * k) + uPhase;

  // Smooth radial/edge cryo-ward veil with low face-on alpha so shield silhouette stays crisp
  float radEnv = smoothstep(0.0, 0.22, u) * (1.0 - smoothstep(0.76, 1.0, u));
  float rimBand = exp(-pow((u - 0.72) * 5.2, 2.0));
  float drift = 0.62 + 0.38 * sin(v * 6.2831853 * 2.0 - t * 1.8 + u * 3.0);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.85);

  float energy = radEnv * (0.42 + 0.58 * drift) * (0.28 + 0.72 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uDeepSapphire, uCryoCyan, clamp(drift * 0.6 + rimBand * 0.4, 0.0, 1.0));
  col += uFrostRim * (rimBand * 0.42 + fresnel * 0.36) * (0.45 + 0.55 * k);
  col = min(col, vec3(1.8));

  // Low face-on alpha (~0.10-0.18), rising smoothly along grazing Fresnel & outer ward ring
  float alpha = clamp(radEnv * (0.11 + 0.24 * fresnel + 0.22 * rimBand * drift) * (0.38 + 0.62 * k), 0.0, 0.58);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Tempest Valkyrie Obelisk: Smooth Streaming Cobalt-Gold Gale-Oath Ribbons (`<= 1.76` HDR)
const GALE_OATH_RIBBON_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uHonored;
uniform vec3 uCobaltGale;
uniform vec3 uSkyGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uHonored, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (1.4 + 1.6 * k) + uPhase;

  // Smooth streaming wind-silk ribbon (zero crossing grids or zigzags)
  float endEnv = smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.82, 1.0, v));
  float crossEnv = smoothstep(0.0, 0.22, u) * (1.0 - smoothstep(0.78, 1.0, u));
  float streamOffset = sin(v * 5.2 - t * 2.1) * 0.14;
  float distAxis = abs((u - 0.5) * 2.0 + streamOffset);
  float silkCore = exp(-distAxis * distAxis * 6.5);
  float goldThread = exp(-pow(distAxis - 0.34, 2.0) * 18.0);
  float surge = 0.64 + 0.36 * sin(v * 7.5 - t * 2.8);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.6);

  float shape = clamp(silkCore * 0.68 + goldThread * 0.72, 0.0, 1.0);
  float energy = endEnv * crossEnv * shape * surge * (0.34 + 0.66 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uCobaltGale, uSkyGold, clamp(goldThread * 0.8 + fresnel * 0.22, 0.0, 1.0));
  col = min(col, vec3(1.8));
  float alpha = clamp(endEnv * crossEnv * (0.14 + 0.24 * silkCore + 0.22 * goldThread + 0.14 * fresnel) * surge * (0.4 + 0.6 * k), 0.0, 0.62);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 4. Nightlord Requiem Spire: Low Face-On Alpha Grazing-Fresnel Violet Mist Corona (`<= 1.78` HDR)
const REQUIEM_MIST_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uHonored;
uniform vec3 uVoidCore;
uniform vec3 uPaleViolet;
uniform vec3 uDuskGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uHonored, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * (0.85 + 1.05 * k) + uPhase;

  // Smooth swirling dusk mist veil with low face-on alpha preserving dark basalt & steel sword
  float vertEnv = smoothstep(0.0, 0.2, v) * (1.0 - smoothstep(0.72, 1.0, v));
  float ang = u * 6.2831853;
  float swirlA = sin(ang * 2.0 - t * 1.15 + v * 3.6) * 0.5 + 0.5;
  float swirlB = sin(ang * 3.0 + t * 0.72 - v * 2.4) * 0.5 + 0.5;
  float mistWave = pow(swirlA * 0.62 + swirlB * 0.38, 1.4);
  float fresnel = pow(clamp(1.0 - abs(normalize(vViewNormal).z), 0.0, 1.0), 1.95);

  float density = vertEnv * (0.42 + 0.58 * mistWave) * (0.3 + 0.7 * k);
  if (density < 0.02) discard;

  vec3 col = mix(uVoidCore, uPaleViolet, clamp(fresnel * 0.72 + mistWave * 0.38, 0.0, 1.0));
  col += uDuskGold * pow(fresnel, 2.4) * mistWave * (0.25 + 0.45 * k);
  col = min(col, vec3(1.8));

  // Strictly low face-on alpha (~0.07-0.12), peaking gently along grazing edges
  float alpha = clamp(vertEnv * (0.07 + 0.22 * fresnel + 0.06 * mistWave) * (0.32 + 0.68 * k), 0.0, 0.34);
  if (alpha < 0.02) discard;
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, WAR_MONUMENT_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Monument 1: Dawn Paladin Cenotaph (`dawn_paladin_cenotaph`)
// ============================================================================

interface DawnPaladinGeos {
  cenotaphSolid: THREE.BufferGeometry;
  valorGlow: THREE.BufferGeometry;
  sunburstHalo: THREE.BufferGeometry;
  pennant: THREE.BufferGeometry;
  brazierFlames: THREE.BufferGeometry;
}

interface DawnPaladinRig {
  root: THREE.Group;
  sunburstPivot: THREE.Group;
  pennantPivotL: THREE.Group;
  pennantPivotR: THREE.Group;
  valorGlowMat: THREE.MeshBasicMaterial;
  brazierFlameMat: THREE.ShaderMaterial;
  brazierFlameMesh: THREE.Mesh;
}

function buildDawnPaladinGeos(): DawnPaladinGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. Stepped Octagonal Marble & Dark Bronze Dais (y = 0.00..0.64m, R = 1.66m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.66 },
        { y: 0.18, rx: 1.64 },
        { y: 0.22, rx: 1.5 },
        { y: 0.4, rx: 1.46 },
        { y: 0.44, rx: 1.32 },
        { y: 0.6, rx: 1.28 },
        { y: 0.64, rx: 1.22 },
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.marbleWarmMid,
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

  // Burnished bronze inlaid step-trim rings on all 3 dais tiers
  const tierTrim: readonly [number, number][] = [
    [1.62, 0.2],
    [1.44, 0.42],
    [1.26, 0.62],
  ];
  for (let t = 0; t < tierTrim.length; t++) {
    const [rad, y] = tierTrim[t];
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [rad + 0.025, y - 0.02],
          [rad + 0.04, y],
          [rad + 0.02, y + 0.022],
          [rad - 0.03, y + 0.022],
          [rad - 0.03, y - 0.02],
        ],
        8,
        { angleOffset: octOffset },
      ),
      t === 2 ? TONE.gildedGold : TONE.burnishedBronze,
    );
  }

  // 8 Sculpted Corner Dais Buttresses & Gilded Boss Studs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + octOffset;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.18, 0.46, 0.26, 0.032, { topTaperX: 0.72, topTaperZ: 0.68 }),
      TONE.darkBronze,
      sx * 1.48,
      0.0,
      cz * 1.48,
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
      buildRawFacetedGem(0.068, 0.088, 0.05, 6),
      TONE.gildedGold,
      sx * 1.44,
      0.48,
      cz * 1.44,
      0,
      a,
      0,
    );
  }

  // Front Ceremonial Stairs (+Z, flush at y = 0.00) with bronze nosing strips & cheek-walls
  const stepSpecs: readonly [number, number, number, number][] = [
    [1.14, 0.18, 0.42, 1.46],
    [1.04, 0.36, 0.32, 1.32],
    [0.94, 0.54, 0.24, 1.2],
  ];
  for (let s = 0; s < stepSpecs.length; s++) {
    const [w, h, d, zPos] = stepSpecs[s];
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w, h, d, 0.028),
      TONE.marbleIvory,
      0,
      0.0,
      zPos,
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
      buildRawChamferedBlock(w * 0.94, 0.024, 0.045, 0.008),
      TONE.burnishedBronze,
      0,
      h - 0.02,
      zPos + d * 0.46,
    );
  }
  for (const side of [-1, 1]) {
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.16, 0.58, 0.62, 0.028, { topTaperZ: 0.74 }),
      TONE.marbleShadow,
      side * 0.58,
      0.0,
      1.36,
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
      buildRawFacetedGem(0.075, 0.11, 0.045, 8),
      TONE.gildedGold,
      side * 0.58,
      0.64,
      1.42,
    );
  }

  // 2. Carved Cenotaph Sarcophagus Plinth (y = 0.64..1.62m)
  // Molded lower bier base
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.64, 0.14, 1.08, 0.04, { topTaperX: 0.95, topTaperZ: 0.94 }),
    TONE.marbleShadow,
    0,
    0.64,
    0,
  );
  // Main marble sarcophagus body
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.52, 0.72, 0.98, 0.048),
    TONE.marbleIvory,
    0,
    0.76,
    0,
  );
  // Overhanging beveled marble capstone with gold frieze
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.66, 0.07, 1.1, 0.025),
    TONE.burnishedBronze,
    0,
    1.44,
    0,
  );
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.74, 0.14, 1.18, 0.044, { topTaperX: 0.92, topTaperZ: 0.9 }),
    TONE.marbleIvory,
    0,
    1.48,
    0,
  );

  // Recessed bronze oath relief panels (front +Z, back -Z, sides +-X)
  for (const dir of [1, -1]) {
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.16, 0.5, 0.06, 0.018),
      TONE.darkBronze,
      0,
      0.86,
      dir * 0.48,
    );
    // Raised gold relief border ribs
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.22, 0.04, 0.045, 0.01),
      TONE.gildedGold,
      0,
      1.34,
      dir * 0.5,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.22, 0.04, 0.045, 0.01),
      TONE.gildedGold,
      0,
      0.84,
      dir * 0.5,
    );
    // Relief sword-and-laurel crest medallion on front & back
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.16, 0.024, 6, 16, 0.8),
      TONE.gildedGold,
      0,
      1.11,
      dir * 0.515,
      Math.PI * 0.5,
      0,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.042, 0.34, 0.032, 0.01),
      TONE.gildedGold,
      0,
      0.94,
      dir * 0.525,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.18, 0.038, 0.032, 0.01),
      TONE.gildedGold,
      0,
      1.17,
      dir * 0.525,
    );
    // Inlaid glowing valor oath inscription bars flanking medallion
    for (const s of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        placeLuminousPart(
          glowParts,
          buildRawChamferedBlock(0.24 - row * 0.03, 0.022, 0.022, 0.005),
          [0.9, 0.74, 0.34],
          [0.78, 0.5, 0.14],
          s * 0.36,
          1.2 - row * 0.095,
          dir * 0.515,
        );
      }
    }
  }
  for (const side of [-1, 1]) {
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.06, 0.48, 0.64, 0.016),
      TONE.darkBronze,
      side * 0.75,
      0.87,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.09, 0.16, 0.16, 6),
      TONE.gildedGold,
      side * 0.785,
      1.11,
      0,
      0,
      0,
      0,
      0.38,
      1.0,
      0.9,
    );
  }

  // 4 Sculpted Corner Scroll Pilasters with gilded capitals
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      placeTonePart(
        solidParts,
        buildRawTurnedLoft(
          [
            { y: 0.7, rx: 0.125 },
            { y: 0.78, rx: 0.105, fluteAmp: 0.04 },
            { y: 1.38, rx: 0.095, fluteAmp: 0.04 },
            { y: 1.46, rx: 0.132 },
          ],
          12,
          { fluteLobes: 6 },
        ),
        TONE.marbleWarmMid,
        sx * 0.74,
        0,
        sz * 0.46,
      );
      placeTonePart(
        solidParts,
        buildRawTurnedLoft(
          [
            { y: 1.38, rx: 0.11 },
            { y: 1.46, rx: 0.145 },
            { y: 1.5, rx: 0.125 },
          ],
          8,
        ),
        TONE.gildedGold,
        sx * 0.74,
        0,
        sz * 0.46,
      );
    }
  }

  // Sculpted bronze & gold blade-socket collar where greatsword plunges into capstone
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 1.58, rx: 0.36, rz: 0.24 },
        { y: 1.66, rx: 0.3, rz: 0.2 },
        { y: 1.72, rx: 0.24, rz: 0.15 },
      ],
      8,
    ),
    TONE.darkBronze,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.24, 0.028, 6, 16, 0.85, 1.32),
    TONE.gildedGold,
    0,
    1.71,
    0,
  );

  // 3. Monumental Sculpted Gilded Paladin Greatsword (y = 1.48..4.58m, blade thrust down)
  // Deep double-edged diamond-section fuller blade (y = 1.48..3.52m)
  placeTonePart(
    solidParts,
    buildRawGreatswordBlade(1.48, 3.52, 0.195, 0.145, 0.056, 0.36, false),
    TONE.paladinSteel,
  );
  // Proud golden central ridge spine along blade
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.044, 1.84, 0.134, 0.014, { topTaperX: 1.15, bottomTaperX: 0.48 }),
    TONE.gildedGold,
    0,
    1.66,
    0,
  );
  // Subtle warm valor edge-glow fillets recessed inside front & back blade fullers (<= 1.74 HDR)
  for (const dir of [1, -1]) {
    for (const side of [-1, 1]) {
      placeLuminousPart(
        glowParts,
        buildRawChamferedBlock(0.018, 1.66, 0.016, 0.004, {
          topTaperX: 1.0,
          bottomTaperX: 0.42,
        }),
        [0.9, 0.78, 0.38],
        [0.82, 0.56, 0.16],
        side * 0.046,
        1.78,
        dir * 0.042,
      );
    }
  }
  // Ornate golden ricasso collar
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.27, 0.18, 0.15, 0.024, { topTaperX: 1.12, bottomTaperX: 0.88 }),
    TONE.gildedGold,
    0,
    3.42,
    0,
  );

  // Wide Swept Winged Crossguard (y = 3.48..3.88m, 1.18m span -> x = -0.59..+0.59m)
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.32, 0.24, 0.18, 0.036, { topTaperX: 0.88, bottomTaperX: 0.82 }),
    TONE.gildedGold,
    0,
    3.52,
    0,
  );
  // Central crimson-gold shield ecusson & glowing valor core jewel on front & back of crossguard
  for (const dir of [1, -1]) {
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.11, 0.13, 0.13, 8),
      TONE.darkBronze,
      0,
      3.64,
      dir * 0.095,
      0,
      0,
      0,
      1.0,
      1.0,
      0.38,
    );
    placeLuminousPart(
      glowParts,
      buildRawFacetedGem(0.068, 0.088, 0.088, 6),
      [0.9, 0.82, 0.44],
      [0.86, 0.56, 0.14],
      0,
      3.64,
      dir * 0.12,
      0,
      0,
      0,
      1.0,
      1.0,
      0.42,
    );
  }
  // Twin sweeping 3-tier winged quillons (span = 1.18m)
  for (const side of [-1, 1]) {
    // Primary upper wing-arm sweeping outward and upward to x = +-0.59m
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [side * 0.12, 3.63, 0],
          [side * 0.3, 3.68, 0],
          [side * 0.47, 3.77, 0],
          [side * 0.59, 3.88, 0],
        ],
        [0.062, 0.056, 0.042, 0.014],
        [0.056, 0.048, 0.036, 0.012],
        { refAxis: [0, 0, 1] },
      ),
      TONE.gildedGold,
    );
    // Secondary middle feather-quillon
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [side * 0.14, 3.58, 0],
          [side * 0.31, 3.61, 0],
          [side * 0.46, 3.67, 0],
          [side * 0.53, 3.73, 0],
        ],
        [0.044, 0.04, 0.03, 0.01],
        [0.042, 0.036, 0.026, 0.01],
        { refAxis: [0, 0, 1] },
      ),
      TONE.burnishedBronze,
    );
    // Lower swept guard flare
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [side * 0.13, 3.54, 0],
          [side * 0.27, 3.52, 0],
          [side * 0.39, 3.56, 0],
        ],
        [0.034, 0.03, 0.012],
        [0.036, 0.03, 0.012],
        { refAxis: [0, 0, 1] },
      ),
      TONE.gildedGold,
    );
  }

  // Wire-Wrapped Crimson-Leather Grip (y = 3.74..4.30m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 3.74, rx: 0.068, rz: 0.054 },
        { y: 3.92, rx: 0.058, rz: 0.048 },
        { y: 4.14, rx: 0.054, rz: 0.045 },
        { y: 4.3, rx: 0.064, rz: 0.052 },
      ],
      10,
    ),
    TONE.crimsonLeather,
  );
  // 8 angled gilded wire grip wraps + grip ferrules
  for (let w = 0; w < 8; w++) {
    const wy = lerp(3.79, 4.25, w / 7);
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.062, 0.011, 6, 12, 0.72, 1.14),
      TONE.gildedGold,
      0,
      wy,
      0,
      0.16,
      0,
      0.14,
    );
  }

  // Faceted Sunburst Pommel (y = 4.30..4.58m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.28, rx: 0.088 },
        { y: 4.35, rx: 0.115 },
        { y: 4.46, rx: 0.135 },
        { y: 4.54, rx: 0.095 },
        { y: 4.58, rx: 0.025 },
      ],
      8,
    ),
    TONE.gildedGold,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.024, 0.02, 0.1, 4),
      TONE.gildedGold,
      Math.sin(a) * 0.09,
      4.45,
      Math.cos(a) * 0.09,
      0,
      a,
      -0.85,
    );
  }
  for (const dir of [1, -1]) {
    placeLuminousPart(
      glowParts,
      buildRawFacetedGem(0.052, 0.06, 0.06, 6),
      [0.9, 0.84, 0.46],
      [0.86, 0.58, 0.16],
      0,
      4.45,
      dir * 0.105,
      0,
      0,
      0,
      1,
      1,
      0.42,
    );
  }

  // 4. Arched Solar-Sunburst Reliquary Frame (y = 1.56..4.95m, z = -0.36m)
  for (const side of [-1, 1]) {
    // Gothic pointed outer dark-bronze arch rib
    const outerArchPts: [number, number, number][] = [];
    const innerArchPts: [number, number, number][] = [];
    const archSegs = 12;
    for (let i = 0; i <= archSegs; i++) {
      const t = i / archSegs;
      if (t < 0.45) {
        const u = t / 0.45;
        const y = lerp(1.56, 3.42, u);
        const x = side * lerp(1.02, 1.06, Math.sin(u * Math.PI));
        outerArchPts.push([x, y, -0.36]);
        innerArchPts.push([x - side * 0.1, y, -0.36]);
      } else {
        const u = (t - 0.45) / 0.55;
        const ang = u * Math.PI * 0.5;
        const x = side * Math.cos(ang) * 1.04;
        const y = 3.42 + Math.sin(ang) * 1.42 + Math.pow(u, 2.2) * 0.11;
        outerArchPts.push([x, y, -0.36]);
        innerArchPts.push([x * 0.89, y - 0.1, -0.36]);
      }
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        outerArchPts,
        [0.095, 0.088, 0.082, 0.078, 0.078, 0.078, 0.076, 0.072, 0.068, 0.064, 0.058, 0.052, 0.044],
        [0.095, 0.085, 0.08, 0.078, 0.078, 0.076, 0.074, 0.07, 0.066, 0.062, 0.056, 0.05, 0.044],
        { refAxis: [0, 0, 1] },
      ),
      TONE.darkBronze,
    );
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        innerArchPts,
        [0.036, 0.034, 0.032, 0.032, 0.032, 0.032, 0.032, 0.03, 0.028, 0.026, 0.024, 0.022, 0.02],
        [0.048, 0.046, 0.044, 0.044, 0.044, 0.044, 0.042, 0.04, 0.038, 0.036, 0.034, 0.03, 0.028],
        { refAxis: [0, 0, 1] },
      ),
      TONE.gildedGold,
    );

    // Shoulder pinnacle spirelets on reliquary frame
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.085, 0.085, 0.56, 6),
      TONE.gildedGold,
      side * 1.06,
      3.52,
      -0.36,
    );
    // Arch base pedestals anchored onto dais
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.32, 0.96, 0.34, 0.04, { topTaperX: 0.84, topTaperZ: 0.84 }),
      TONE.marbleShadow,
      side * 1.02,
      0.62,
      -0.36,
    );
  }
  // Reliquary apex gothic finial peaking cleanly at y = 4.95m
  placeTonePart(
    solidParts,
    buildRawTaperedSpire(0.09, 0.09, 0.24, 6),
    TONE.gildedGold,
    0,
    4.71,
    -0.36,
  );

  // 5. Flanking Carved Bronze Tripod Oath Braziers (x = +-1.18m, z = +0.58m, flush at y = 0.00)
  const flameParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const bx = side * 1.18;
    const bz = 0.58;
    // Grounded hexagonal bronze tripod base plate
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.34 },
          { y: 0.09, rx: 0.32 },
          { y: 0.14, rx: 0.26 },
        ],
        6,
      ),
      TONE.darkBronze,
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
    // 3 curved bronze tripod legs rising from y = 0.08 to fire-bowl at y = 1.08m
    for (let leg = 0; leg < 3; leg++) {
      const a = (leg / 3) * TAU + (side > 0 ? 0.3 : -0.3);
      const cx = Math.sin(a);
      const cz = Math.cos(a);
      placeTonePart(
        solidParts,
        buildRawSweptRib(
          [
            [bx + cx * 0.28, 0.08, bz + cz * 0.28],
            [bx + cx * 0.16, 0.42, bz + cz * 0.16],
            [bx + cx * 0.12, 0.78, bz + cz * 0.12],
            [bx + cx * 0.24, 1.1, bz + cz * 0.24],
          ],
          [0.044, 0.036, 0.034, 0.042],
          [0.042, 0.034, 0.032, 0.038],
        ),
        TONE.burnishedBronze,
      );
    }
    // Central turned stem & fluted bronze fire-bowl (y = 0.96..1.34m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.12, rx: 0.075 },
          { y: 0.56, rx: 0.058 },
          { y: 0.94, rx: 0.09 },
          { y: 1.06, rx: 0.19, fluteAmp: 0.05 },
          { y: 1.24, rx: 0.3, fluteAmp: 0.06 },
          { y: 1.34, rx: 0.33, fluteAmp: 0.04 },
        ],
        12,
        { fluteLobes: 6 },
      ),
      TONE.charredBrazier,
      bx,
      0,
      bz,
    );
    // Gilded rim hoop around brazier lip
    placeTonePart(
      solidParts,
      buildRawFacetedRing(0.32, 0.026, 6, 12, 0.8),
      TONE.gildedGold,
      bx,
      1.32,
      bz,
    );
    // Glowing ember coal dome inside bowl
    placeLuminousPart(
      glowParts,
      buildRawTurnedLoft(
        [
          { y: 1.28, rx: 0.24 },
          { y: 1.36, rx: 0.18 },
          { y: 1.4, rx: 0.04 },
        ],
        8,
      ),
      [0.9, 0.72, 0.28],
      [0.86, 0.36, 0.08],
      bx,
      0,
      bz,
    );

    // Outer & inner sculpted flame plume shells (Pure position + normal + uv)
    const outerFlame = buildUvRevolveShell(
      [
        { y: 1.32, r: 0.21, twist: 0 },
        { y: 1.48, r: 0.24, twist: 0.25 },
        { y: 1.68, r: 0.16, twist: 0.55 },
        { y: 1.9, r: 0.07, twist: 0.85 },
        { y: 2.04, r: 0.008, twist: 1.1 },
      ],
      12,
    );
    transformGeo(outerFlame, bx, 0, bz);
    flameParts.push(outerFlame);

    const innerFlame = buildUvRevolveShell(
      [
        { y: 1.33, r: 0.13, twist: 0.4 },
        { y: 1.5, r: 0.14, twist: 0.7 },
        { y: 1.72, r: 0.08, twist: 1.0 },
        { y: 1.92, r: 0.006, twist: 1.3 },
      ],
      10,
    );
    transformGeo(innerFlame, bx, 0, bz);
    flameParts.push(innerFlame);
  }

  // 6. Flanking Bronze Banner-Poles (x = +-1.24m, z = -0.08m, flush at y = 0.00..3.62m)
  for (const side of [-1, 1]) {
    const px = side * 1.24;
    const pz = -0.08;
    // Grounded chamfered bronze pole socket
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.19 },
          { y: 0.14, rx: 0.17 },
          { y: 0.26, rx: 0.12 },
          { y: 0.36, rx: 0.07 },
        ],
        8,
      ),
      TONE.darkBronze,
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
    // Fluted bronze mast pole
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.32, rx: 0.048 },
          { y: 1.85, rx: 0.042 },
          { y: 3.32, rx: 0.036 },
        ],
        8,
      ),
      TONE.burnishedBronze,
      px,
      0,
      pz,
    );
    // Gilded spear finial crowning banner-pole at y = 3.62m
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.056, 0.036, 0.32, 6),
      TONE.gildedGold,
      px,
      3.3,
      pz,
    );
    // Crossbar mount collar at y = 3.25m
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.068, 0.075, 0.075, 8),
      TONE.gildedGold,
      px,
      3.25,
      pz,
    );
  }

  // 7. Articulated Rotating 12-Ray Gilded Solar Sunburst Halo (centered strictly at (0, 0, 0) in XY plane)
  const haloParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    haloParts,
    buildRawFacetedRing(0.76, 0.044, 8, 24, 0.72),
    TONE.gildedGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    haloParts,
    buildRawFacetedRing(0.56, 0.03, 6, 20, 0.75),
    TONE.burnishedBronze,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 12 radial solar rays (6 long diamond-flame rays + 6 intermediate beveled rays)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const isMajor = i % 2 === 0;
    const rayLen = isMajor ? 0.34 : 0.2;
    const rayW = isMajor ? 0.052 : 0.034;
    const startR = 0.75;
    placeTonePart(
      haloParts,
      buildRawTaperedSpire(rayW, 0.022, rayLen, 4, { midBulge: 0.64 }),
      isMajor ? TONE.gildedGold : TONE.burnishedBronze,
      Math.sin(a) * startR,
      Math.cos(a) * startR,
      0,
      0,
      0,
      -a,
    );
    // Connecting spoke from inner ring to outer ring
    if (isMajor) {
      placeTonePart(
        haloParts,
        buildRawChamferedBlock(0.03, 0.21, 0.026, 0.008),
        TONE.gildedGold,
        Math.sin(a) * 0.56,
        Math.cos(a) * 0.56,
        0,
        0,
        0,
        -a,
      );
    }
  }

  // 8. Articulated Sculpted Crimson-Gold War Pennant (local origin at crossbar y = 0, hangs to y = -1.68m)
  const pennantParts: THREE.BufferGeometry[] = [];
  // Horizontal bronze crossbar with gilded end finials
  placeTonePart(
    pennantParts,
    buildRawTurnedLoft(
      [
        { y: -0.34, rx: 0.022 },
        { y: 0.34, rx: 0.022 },
      ],
      8,
    ),
    TONE.burnishedBronze,
    0,
    0,
    0.04,
    0,
    0,
    Math.PI * 0.5,
  );
  for (const end of [-1, 1]) {
    placeTonePart(
      pennantParts,
      buildRawFacetedGem(0.038, 0.045, 0.045, 6),
      TONE.gildedGold,
      end * 0.36,
      0,
      0.04,
    );
  }
  // Sculpted rippled crimson-velvet swallowtail cloth
  placeTonePart(
    pennantParts,
    buildRawPennantCloth(0.54, 1.64, 0.026, 0.042, 0.28),
    TONE.crimsonVelvet,
    0,
    -0.02,
    0.04,
  );
  // Raised gilded border trim & central solar-blade crest on pennant
  placeTonePart(
    pennantParts,
    buildRawChamferedBlock(0.56, 0.055, 0.04, 0.012),
    TONE.gildedGold,
    0,
    -0.06,
    0.04,
  );
  for (const side of [-1, 1]) {
    placeTonePart(
      pennantParts,
      buildRawSweptRib(
        [
          [side * 0.255, -0.06, 0.045],
          [side * 0.245, -0.56, 0.065],
          [side * 0.235, -1.08, 0.035],
          [side * 0.225, -1.58, 0.065],
        ],
        [0.022, 0.02, 0.02, 0.018],
        [0.02, 0.018, 0.018, 0.016],
        { refAxis: [0, 0, 1] },
      ),
      TONE.gildedGold,
    );
    // Gold pennant bottom tassels
    placeTonePart(
      pennantParts,
      buildRawTaperedSpire(0.028, 0.028, 0.12, 6),
      TONE.gildedGold,
      side * 0.22,
      -1.56,
      0.062,
      Math.PI,
      0,
      0,
    );
  }
  // Gilded crest medallion in upper pennant center
  placeTonePart(
    pennantParts,
    buildRawFacetedGem(0.095, 0.14, 0.14, 6),
    TONE.gildedGold,
    0,
    -0.56,
    0.072,
    0,
    0,
    0,
    1.0,
    1.0,
    0.34,
  );

  return {
    cenotaphSolid: mergeSculptedGeos(solidParts, true, true),
    valorGlow: mergeSculptedGeos(glowParts, true, false),
    sunburstHalo: mergeSculptedGeos(haloParts, true, false),
    pennant: mergeSculptedGeos(pennantParts, true, false),
    brazierFlames: mergeUvEffectGeos(flameParts),
  };
}

function instantiateDawnPaladinRig(
  geos: DawnPaladinGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): DawnPaladinRig {
  const root = new THREE.Group();
  root.name = `${prefix}_dawn_paladin_cenotaph_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.cenotaphSolid, solidMat);
  solidMesh.name = `${prefix}_dawn_cenotaph_solid_mesh`;
  root.add(solidMesh);

  const valorGlowMat = createLuminousMat(
    `${prefix}_dawn_valor_glow_mat`,
    1.05,
    0.78,
    0.26,
    DAWN_VALOR_MAX_HDR,
    matsOut,
  );
  const valorGlowMesh = new THREE.Mesh(geos.valorGlow, valorGlowMat);
  valorGlowMesh.name = `${prefix}_dawn_valor_glow_mesh`;
  root.add(valorGlowMesh);

  // Rotating 12-Ray Gilded Solar Sunburst Halo centered at (0, 3.68, -0.36)
  const sunburstPivot = new THREE.Group();
  sunburstPivot.name = `${prefix}_dawn_sunburst_pivot`;
  sunburstPivot.position.set(0, 3.68, -0.36);
  const sunburstMesh = new THREE.Mesh(geos.sunburstHalo, solidMat);
  sunburstMesh.name = `${prefix}_dawn_sunburst_halo_mesh`;
  sunburstPivot.add(sunburstMesh);
  root.add(sunburstPivot);

  // Swaying Crimson-Gold War Pennants (explicit 'ZYX' Euler order!)
  const pennantPivotL = new THREE.Group();
  pennantPivotL.name = `${prefix}_dawn_pennant_pivot_L`;
  pennantPivotL.rotation.order = 'ZYX';
  pennantPivotL.position.set(-1.24, 3.25, -0.08);
  const pennantMeshL = new THREE.Mesh(geos.pennant, solidMat);
  pennantMeshL.name = `${prefix}_dawn_pennant_mesh_L`;
  pennantPivotL.add(pennantMeshL);
  root.add(pennantPivotL);

  const pennantPivotR = new THREE.Group();
  pennantPivotR.name = `${prefix}_dawn_pennant_pivot_R`;
  pennantPivotR.rotation.order = 'ZYX';
  pennantPivotR.position.set(1.24, 3.25, -0.08);
  const pennantMeshR = new THREE.Mesh(geos.pennant, solidMat);
  pennantMeshR.name = `${prefix}_dawn_pennant_mesh_R`;
  pennantPivotR.add(pennantMeshR);
  root.add(pennantPivotR);

  // Flanking Oath Brazier Flames Shader (`DAWN_OATH_BRAZIER_FRAG`, NormalBlending, <= 1.76 HDR)
  const brazierFlameMat = new THREE.ShaderMaterial({
    vertexShader: WAR_MONUMENT_UV_NORMAL_VERT,
    fragmentShader: DAWN_OATH_BRAZIER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uHonored: { value: 0 },
      uEmberDeep: { value: makeClampedColor(1.05, 0.28, 0.06, DAWN_BRAZIER_MAX_HDR) },
      uAmberFlame: { value: makeClampedColor(1.56, 0.78, 0.16, DAWN_BRAZIER_MAX_HDR) },
      uGoldCore: { value: makeClampedColor(1.74, 1.38, 0.62, DAWN_BRAZIER_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  brazierFlameMat.name = `${prefix}_dawn_brazier_flame_mat`;
  matsOut.push(brazierFlameMat);

  const brazierFlameMesh = new THREE.Mesh(geos.brazierFlames, brazierFlameMat);
  brazierFlameMesh.name = `${prefix}_dawn_brazier_flame_mesh`;
  brazierFlameMesh.renderOrder = 3;
  root.add(brazierFlameMesh);

  return {
    root,
    sunburstPivot,
    pennantPivotL,
    pennantPivotR,
    valorGlowMat,
    brazierFlameMat,
    brazierFlameMesh,
  };
}

function animateDawnPaladinRig(
  rig: DawnPaladinRig,
  time: number,
  honoredFactor: number,
  phase: number,
): void {
  const k = clamp(honoredFactor, 0, 1);

  // Solar Sunburst Halo rotation around local Z (steady dignified turn -> brisk honored spin)
  const haloSpeed = lerp(0.16, 0.72, k);
  rig.sunburstPivot.rotation.set(0, 0, (time * haloSpeed + phase) % TAU);

  // Gently swaying crimson-gold war pennants (explicit 'ZYX' Euler order)
  const breezePitch = lerp(0.055, 0.165, k);
  const breezeRoll = lerp(0.035, 0.085, k);
  const freq = lerp(1.15, 1.85, k);
  rig.pennantPivotL.rotation.set(
    lerp(0.04, 0.12, k) + Math.sin(time * freq + phase) * breezePitch,
    Math.sin(time * 0.65 + phase) * 0.08,
    Math.cos(time * (freq * 0.82) + phase) * breezeRoll,
  );
  rig.pennantPivotR.rotation.set(
    lerp(0.04, 0.12, k) + Math.sin(time * freq + phase + 0.9) * breezePitch,
    Math.sin(time * 0.65 + phase + 1.1) * 0.08,
    Math.cos(time * (freq * 0.82) + phase + 0.7) * breezeRoll,
  );

  // Valor blade edge & oath inscription luminous intensity (strictly <= 1.74 HDR)
  const pulse = 0.9 + 0.1 * Math.sin(time * (1.8 + 1.4 * k) + phase);
  setClampedRGB(
    rig.valorGlowMat.color,
    lerp(0.66, 1.72, k) * pulse,
    lerp(0.46, 1.32, k) * pulse,
    lerp(0.16, 0.48, k) * pulse,
    DAWN_VALOR_MAX_HDR,
  );

  rig.brazierFlameMat.uniforms.uTime.value = time;
  rig.brazierFlameMat.uniforms.uHonored.value = k;
}

// ============================================================================
// 9. Monument 2: Glacial Vanguard Stele (`glacial_vanguard_stele`)
// ============================================================================

interface GlacialVanguardGeos {
  steleSolid: THREE.BufferGeometry;
  frostVeinsGlow: THREE.BufferGeometry;
  iceHaloSolid: THREE.BufferGeometry;
  iceHaloGlow: THREE.BufferGeometry;
  iceWardVeil: THREE.BufferGeometry;
}

interface GlacialVanguardRig {
  root: THREE.Group;
  iceHaloPivot: THREE.Group;
  frostVeinsMat: THREE.MeshBasicMaterial;
  iceWardVeilMat: THREE.ShaderMaterial;
  iceWardVeilMesh: THREE.Mesh;
}

function buildGlacialVanguardGeos(): GlacialVanguardGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const hexOffset = Math.PI / 6; // flat front face along +Z

  // 1. Stepped Hexagonal Frost-Granite Bastion Pedestal (y = 0.00..0.72m, R = 1.68m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.68 },
        { y: 0.22, rx: 1.64 },
        { y: 0.27, rx: 1.48 },
        { y: 0.48, rx: 1.44 },
        { y: 0.53, rx: 1.26 },
        { y: 0.68, rx: 1.22 },
        { y: 0.72, rx: 1.15 },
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

  // Hammered-silver upper pedestal cornice band
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [1.24, 0.64],
        [1.29, 0.69],
        [1.23, 0.73],
        [1.13, 0.73],
        [1.13, 0.64],
      ],
      6,
      { angleOffset: hexOffset },
    ),
    TONE.hammeredSilver,
  );

  // 6 Hammered-Silver Bastion Corner Cleats gripping hexagon vertices (flush at y = 0.00)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hexOffset;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.24, 0.64, 0.34, 0.038, { topTaperX: 0.68, topTaperZ: 0.62 }),
      TONE.hammeredSilver,
      sx * 1.5,
      0.0,
      cz * 1.5,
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
      buildRawTaperedSpire(0.08, 0.09, 0.36, 5),
      TONE.sapphireGlacier,
      sx * 1.46,
      0.52,
      cz * 1.46,
      0,
      a,
      0,
    );
  }

  // Front Approach Steps (+Z, flush at y = 0.00)
  const stepSpecs: readonly [number, number, number, number][] = [
    [1.06, 0.2, 0.38, 1.46],
    [0.94, 0.4, 0.3, 1.3],
    [0.82, 0.58, 0.22, 1.16],
  ];
  for (let s = 0; s < stepSpecs.length; s++) {
    const [w, h, d, zPos] = stepSpecs[s];
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(w, h, d, 0.03),
      TONE.graniteMid,
      0,
      0.0,
      zPos,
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
      buildRawChamferedBlock(w * 0.92, 0.026, 0.048, 0.008),
      TONE.hammeredSilver,
      0,
      h - 0.02,
      zPos + d * 0.45,
    );
  }

  // Carved granite shield-cradle socket on top of dais (y = 0.68..1.02m)
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.16, 0.32, 0.64, 0.048, { topTaperX: 0.88, topTaperZ: 0.84 }),
    TONE.graniteMid,
    0,
    0.7,
    0.08,
  );

  // 2. Massive Relief-Sculpted Kite Tower-Shield Stele (y = 0.72..3.92m, W = 1.68m, z = -0.02..+0.26m)
  // Main faceted granite shield monolith (shifted forward zBack = -0.02 so z = -0.18 halo has >= 11.5cm clearance!)
  placeTonePart(
    solidParts,
    buildRawKiteShieldBody(1.68, 3.2, 0.27, 0.72, -0.02),
    TONE.granitePale,
  );
  // Inner recessed dark-granite shield field face
  placeTonePart(
    solidParts,
    buildRawKiteShieldBody(1.42, 2.86, 0.08, 0.92, 0.19),
    TONE.graniteDark,
  );

  // Hammered-silver armored kite perimeter rim (left & right swept ribs) + 16 perimeter silver rivets
  for (const side of [-1, 1]) {
    const rimPts: [number, number, number][] = [];
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const v = i / segs;
      const y = 0.72 + v * 3.2;
      let wFrac: number;
      if (v < 0.72) wFrac = lerp(0.14, 1.0, Math.pow(v / 0.72, 0.62));
      else wFrac = Math.cos(((v - 0.72) / 0.28) * Math.PI * 0.44);
      const x = side * Math.max(0.04, 0.84 * wFrac);
      const z = 0.14 + 0.04 * Math.sin(v * Math.PI);
      rimPts.push([x, y, z]);

      if (i > 0 && i < segs && i % 2 === 1) {
        placeTonePart(
          solidParts,
          buildRawFacetedGem(0.036, 0.036, 0.02, 6),
          TONE.ironRivets,
          x * 0.94,
          y,
          z + 0.068,
          Math.PI * 0.5,
          0,
          0,
        );
      }
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        rimPts,
        [0.055, 0.068, 0.074, 0.078, 0.082, 0.084, 0.084, 0.084, 0.082, 0.078, 0.072, 0.066, 0.058],
        [0.062, 0.068, 0.072, 0.074, 0.076, 0.076, 0.076, 0.076, 0.074, 0.072, 0.068, 0.064, 0.058],
        { refAxis: [0, 0, 1] },
      ),
      TONE.hammeredSilver,
    );
  }

  // Bold Protruding Hammered-Silver Central Shield Boss (y = 2.62m, z = +0.28m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.34 },
        { y: 0.06, rx: 0.31 },
        { y: 0.14, rx: 0.23 },
        { y: 0.21, rx: 0.11 },
        { y: 0.25, rx: 0.012 },
      ],
      8,
    ),
    TONE.hammeredSilver,
    0,
    2.62,
    0.24,
    Math.PI * 0.5,
    0,
    0,
  );
  // Boss flanged silver ring + 8 radial boss cleats
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.32, 0.032, 6, 16, 0.8),
    TONE.ironRivets,
    0,
    2.62,
    0.27,
    Math.PI * 0.5,
    0,
    0,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.034, 0.026, 0.16, 4),
      TONE.hammeredSilver,
      Math.sin(a) * 0.3,
      2.62 + Math.cos(a) * 0.3,
      0.275,
      0,
      0,
      -a,
    );
  }

  // Sculpted Cross-Strap Chevrons across the shield face
  // Vertical central ridge-strap
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(0.11, 2.94, 0.072, 0.02, { topTaperX: 0.72, bottomTaperX: 0.52 }),
    TONE.hammeredSilver,
    0,
    0.88,
    0.25,
  );
  // Horizontal shoulder-strap across boss
  placeTonePart(
    solidParts,
    buildRawChamferedBlock(1.48, 0.11, 0.066, 0.02),
    TONE.hammeredSilver,
    0,
    2.565,
    0.245,
  );
  // Twin angled bastion chevron ribs below and above boss
  for (const side of [-1, 1]) {
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [0, 1.72, 0.275],
          [side * 0.28, 2.02, 0.255],
          [side * 0.58, 2.24, 0.225],
        ],
        [0.044, 0.042, 0.036],
        [0.032, 0.03, 0.028],
        { refAxis: [0, 0, 1] },
      ),
      TONE.hammeredSilver,
    );
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [0, 3.38, 0.26],
          [side * 0.32, 3.16, 0.245],
          [side * 0.62, 2.92, 0.22],
        ],
        [0.044, 0.04, 0.036],
        [0.032, 0.03, 0.028],
        { refAxis: [0, 0, 1] },
      ),
      TONE.hammeredSilver,
    );
  }

  // Proud Glowing Faceted Frost-Crystal Veins branching from the shield boss (<= 1.74 HDR)
  placeLuminousPart(
    glowParts,
    buildRawFacetedGem(0.11, 0.11, 0.09, 6),
    [0.54, 0.88, 0.9],
    [0.14, 0.58, 0.88],
    0,
    2.62,
    0.45,
    Math.PI * 0.5,
    0,
    0,
  );
  const veinDirs: readonly [number, number, number, number][] = [
    [0, 2.86, 0.0, 0.72],
    [0, 2.34, Math.PI, 1.15],
    [0.24, 2.74, -0.78, 0.56],
    [-0.24, 2.74, 0.78, 0.56],
    [0.22, 2.42, -2.32, 0.68],
    [-0.22, 2.42, 2.32, 0.68],
  ];
  for (let i = 0; i < veinDirs.length; i++) {
    const [vx, vy, rz, len] = veinDirs[i];
    placeLuminousPart(
      glowParts,
      buildRawTaperedSpire(0.038, 0.028, len, 4, { midBulge: 0.78 }),
      [0.54, 0.88, 0.9],
      [0.12, 0.56, 0.86],
      vx,
      vy,
      0.285,
      0,
      0,
      rz,
    );
  }

  // 3. Twin Flanking Carved Glacier Wing-Buttresses (x = +-1.08m, y = 0.45..3.55m)
  // Keep wing crystals outside R > 1.06m above y = 2.9m so rotating ice halo at (0, 3.85, -0.18) R=0.96m stays >= 12cm clear!
  for (const side of [-1, 1]) {
    // Grounded granite haunch bracing the glacier wing into pedestal
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.52, 0.92, 0.66, 0.048, { topTaperX: 0.76, topTaperZ: 0.76 }),
      TONE.graniteDark,
      side * 1.04,
      0.42,
      -0.06,
    );
    // Primary tall sweeping jagged sapphire glacier wing blade (peaking at y = 3.55m, x = +-1.64m)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.24, 0.16, 2.95, 6, {
        leanX: side * 0.58,
        leanZ: -0.06,
        midBulge: 0.78,
      }),
      TONE.sapphireGlacier,
      side * 1.08,
      0.62,
      -0.02,
    );
    // Secondary outer ice-wing shard
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.18, 0.13, 2.22, 5, {
        leanX: side * 0.62,
        leanZ: 0.08,
        midBulge: 0.72,
      }),
      TONE.frostIce,
      side * 1.18,
      0.52,
      0.08,
    );
    // Inner crystalline buttress spur
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.16, 0.14, 1.85, 6, {
        leanX: side * 0.24,
        leanZ: -0.1,
        midBulge: 0.75,
      }),
      TONE.deepGlacier,
      side * 0.94,
      0.68,
      -0.08,
    );
    // Lower faceted glacier cluster crystals around buttress foot
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.14, 0.12, 1.24, 5, { leanX: side * 0.34, leanZ: 0.18 }),
      TONE.frostIce,
      side * 1.26,
      0.45,
      0.16,
    );
    // Glowing frost vein along primary glacier wing spine
    placeLuminousPart(
      glowParts,
      buildRawTaperedSpire(0.042, 0.032, 1.95, 4, { leanX: side * 0.38, leanZ: 0.04 }),
      [0.54, 0.88, 0.9],
      [0.14, 0.58, 0.88],
      side * 1.1,
      0.95,
      0.13,
    );
  }

  // 4. Twin Grounded Frosted Oath Tablets (x = +-1.12m, z = +0.72m, flush at y = 0.00..1.38m)
  for (const side of [-1, 1]) {
    const tx = side * 1.12;
    const tz = 0.72;
    const ry = -side * 0.32;
    // Grounded granite tablet plinth foot
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.56, 0.22, 0.34, 0.032),
      TONE.graniteDark,
      tx,
      0.0,
      tz,
      0,
      ry,
      0,
      1,
      1,
      1,
      true,
    );
    // Beveled frost-granite oath stele slab
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.46, 1.06, 0.18, 0.03, { topTaperX: 0.82, topTaperZ: 0.8 }),
      TONE.graniteMid,
      tx,
      0.2,
      tz,
      0,
      ry,
      0,
    );
    // Hammered-silver gable hood crowning tablet
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.5, 0.14, 0.22, 0.028, { topTaperX: 0.52, topTaperZ: 0.65 }),
      TONE.hammeredSilver,
      tx,
      1.24,
      tz,
      0,
      ry,
      0,
    );
    // Glowing cryo-cyan vow rune strokes on front tablet face
    const cRy = Math.cos(ry);
    const sRy = Math.sin(ry);
    const faceZ = 0.092;
    for (let r = 0; r < 4; r++) {
      const rw = r === 0 ? 0.24 : 0.2 - (r % 2) * 0.05;
      placeLuminousPart(
        glowParts,
        buildRawChamferedBlock(rw, 0.03, 0.022, 0.006),
        [0.54, 0.88, 0.9],
        [0.14, 0.56, 0.88],
        tx + sRy * faceZ,
        1.04 - r * 0.16,
        tz + cRy * faceZ,
        0,
        ry,
        0,
      );
    }
  }

  // 5. Suspended Rotating Hexagonal Ice-Ward Halo Ring (centered strictly at (0, 0, 0), R = 0.96m)
  // Positioned at (0, 3.85, -0.18) -> top reaches 4.85m, >= 11.5cm Z clearance from shield back!
  const haloSolidParts: THREE.BufferGeometry[] = [];
  const haloGlowParts: THREE.BufferGeometry[] = [];
  const hexR = 0.96;

  // Beveled outer hammered-silver hexagonal ring (in XY plane via +90 deg X rotation)
  placeTonePart(
    haloSolidParts,
    buildRawHollowRevolve(
      [
        [hexR + 0.055, -0.022],
        [hexR + 0.032, -0.042],
        [hexR - 0.042, -0.042],
        [hexR - 0.062, -0.02],
        [hexR - 0.062, 0.02],
        [hexR - 0.042, 0.042],
        [hexR + 0.032, 0.042],
        [hexR + 0.055, 0.022],
      ],
      6,
    ),
    TONE.hammeredSilver,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Inner beveled sapphire-crystal hexagonal ring
  placeTonePart(
    haloSolidParts,
    buildRawHollowRevolve(
      [
        [hexR - 0.072, -0.018],
        [hexR - 0.095, -0.03],
        [hexR - 0.13, -0.018],
        [hexR - 0.13, 0.018],
        [hexR - 0.095, 0.03],
        [hexR - 0.072, 0.018],
      ],
      6,
    ),
    TONE.sapphireGlacier,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 6 Protruding faceted sapphire ward prongs & glowing cryo rune studs at hexagon corners
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sx = Math.sin(a);
    const cy = Math.cos(a);
    placeTonePart(
      haloSolidParts,
      buildRawTaperedSpire(0.052, 0.034, 0.22, 4),
      TONE.frostIce,
      sx * (hexR - 0.02),
      cy * (hexR - 0.02),
      0,
      0,
      0,
      -a,
    );
    placeLuminousPart(
      haloGlowParts,
      buildRawFacetedGem(0.045, 0.058, 0.058, 6),
      [0.54, 0.88, 0.9],
      [0.14, 0.58, 0.88],
      sx * (hexR - 0.02),
      cy * (hexR - 0.02),
      0,
      0,
      0,
      -a,
    );
  }

  // 6. Low Face-On Alpha Grazing-Fresnel Cryo-Ward Veil (centered at (0, 3.85, -0.22) + base mist)
  const veilParts: THREE.BufferGeometry[] = [];
  const wardDisc = buildUvAnnularVeil(0.42, 0.9, 24, 0.045);
  transformGeo(wardDisc, 0, 3.85, -0.22);
  veilParts.push(wardDisc);

  // Subtle low frost-ward mist curtain hugging the shield pedestal waist
  const baseMist = buildUvRevolveShell(
    [
      { y: 0.72, r: 1.18, twist: 0 },
      { y: 1.16, r: 1.12, twist: 0.2 },
      { y: 1.62, r: 1.04, twist: 0.4 },
    ],
    18,
  );
  veilParts.push(baseMist);

  return {
    steleSolid: mergeSculptedGeos(solidParts, true, true),
    frostVeinsGlow: mergeSculptedGeos(glowParts, true, false),
    iceHaloSolid: mergeSculptedGeos(haloSolidParts, true, false),
    iceHaloGlow: mergeSculptedGeos(haloGlowParts, true, false),
    iceWardVeil: mergeUvEffectGeos(veilParts),
  };
}

function instantiateGlacialVanguardRig(
  geos: GlacialVanguardGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): GlacialVanguardRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_vanguard_stele_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.steleSolid, solidMat);
  solidMesh.name = `${prefix}_glacial_stele_solid_mesh`;
  root.add(solidMesh);

  const frostVeinsMat = createLuminousMat(
    `${prefix}_glacial_frost_veins_mat`,
    0.42,
    1.12,
    1.42,
    GLACIAL_VEIN_MAX_HDR,
    matsOut,
  );
  const frostVeinsMesh = new THREE.Mesh(geos.frostVeinsGlow, frostVeinsMat);
  frostVeinsMesh.name = `${prefix}_glacial_frost_veins_mesh`;
  root.add(frostVeinsMesh);

  // Suspended Rotating Hexagonal Ice-Ward Halo Ring at (0, 3.85, -0.18), R = 0.96m
  const iceHaloPivot = new THREE.Group();
  iceHaloPivot.name = `${prefix}_glacial_ice_halo_pivot`;
  iceHaloPivot.position.set(0, 3.85, -0.18);
  const iceHaloSolidMesh = new THREE.Mesh(geos.iceHaloSolid, solidMat);
  iceHaloSolidMesh.name = `${prefix}_glacial_ice_halo_solid_mesh`;
  const iceHaloGlowMesh = new THREE.Mesh(geos.iceHaloGlow, frostVeinsMat);
  iceHaloGlowMesh.name = `${prefix}_glacial_ice_halo_glow_mesh`;
  iceHaloPivot.add(iceHaloSolidMesh, iceHaloGlowMesh);
  root.add(iceHaloPivot);

  // Grazing-Fresnel Cryo-Ward Veil (`ICE_WARD_VEIL_FRAG`, NormalBlending, <= 1.76 HDR)
  const iceWardVeilMat = new THREE.ShaderMaterial({
    vertexShader: WAR_MONUMENT_UV_NORMAL_VERT,
    fragmentShader: ICE_WARD_VEIL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uHonored: { value: 0 },
      uDeepSapphire: { value: makeClampedColor(0.14, 0.44, 1.08, GLACIAL_VEIL_MAX_HDR) },
      uCryoCyan: { value: makeClampedColor(0.42, 1.24, 1.68, GLACIAL_VEIL_MAX_HDR) },
      uFrostRim: { value: makeClampedColor(0.86, 1.56, 1.76, GLACIAL_VEIL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  iceWardVeilMat.name = `${prefix}_glacial_ice_ward_veil_mat`;
  matsOut.push(iceWardVeilMat);

  const iceWardVeilMesh = new THREE.Mesh(geos.iceWardVeil, iceWardVeilMat);
  iceWardVeilMesh.name = `${prefix}_glacial_ice_ward_veil_mesh`;
  iceWardVeilMesh.renderOrder = 3;
  root.add(iceWardVeilMesh);

  return {
    root,
    iceHaloPivot,
    frostVeinsMat,
    iceWardVeilMat,
    iceWardVeilMesh,
  };
}

function animateGlacialVanguardRig(
  rig: GlacialVanguardRig,
  time: number,
  honoredFactor: number,
  phase: number,
): void {
  const k = clamp(honoredFactor, 0, 1);

  // Rotating Hexagonal Ice-Ward Halo Ring (calm crystalline drift -> brisk ward spin)
  const spinSpeed = lerp(0.18, 0.96, k);
  rig.iceHaloPivot.rotation.set(0, 0, -(time * spinSpeed + phase) % TAU);

  // Frost-crystal vein & rune tablet glow intensity (<= 1.74 HDR)
  const pulse = 0.9 + 0.1 * Math.sin(time * (1.6 + 1.4 * k) + phase);
  setClampedRGB(
    rig.frostVeinsMat.color,
    lerp(0.28, 0.68, k) * pulse,
    lerp(0.66, 1.48, k) * pulse,
    lerp(0.88, 1.72, k) * pulse,
    GLACIAL_VEIN_MAX_HDR,
  );

  rig.iceWardVeilMat.uniforms.uTime.value = time;
  rig.iceWardVeilMat.uniforms.uHonored.value = k;
}

// ============================================================================
// 10. Monument 3: Tempest Valkyrie Obelisk (`tempest_valkyrie_obelisk`)
// ============================================================================

interface TempestValkyrieGeos {
  obeliskSolid: THREE.BufferGeometry;
  lightningRunesGlow: THREE.BufferGeometry;
  wingL: THREE.BufferGeometry;
  wingR: THREE.BufferGeometry;
  astrolabeOuter: THREE.BufferGeometry;
  astrolabeInner: THREE.BufferGeometry;
  galeRibbons: THREE.BufferGeometry;
}

interface TempestValkyrieRig {
  root: THREE.Group;
  wingPivotL: THREE.Group;
  wingPivotR: THREE.Group;
  astrolabeOuterPivot: THREE.Group;
  astrolabeInnerPivot: THREE.Group;
  lightningRunesMat: THREE.MeshBasicMaterial;
  galeRibbonMat: THREE.ShaderMaterial;
  galeRibbonMesh: THREE.Mesh;
}

function buildValkyrieWingGeo(side: -1 | 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Sculpted antique-bronze leading-edge wing spar arching gracefully outward & upward
  // Stays below y_local = +0.16 inside |x| < 0.64m (so world y <= 3.01m) -> >= 18cm clear from astrolabe rings!
  const sparPts: [number, number, number][] = [
    [0, 0, 0],
    [side * 0.28, 0.06, -0.05],
    [side * 0.58, 0.2, -0.12],
    [side * 0.9, 0.52, -0.19],
    [side * 1.18, 0.84, -0.25],
  ];
  placeTonePart(
    parts,
    buildRawSweptRib(
      sparPts,
      [0.062, 0.056, 0.05, 0.038, 0.018],
      [0.066, 0.058, 0.05, 0.036, 0.018],
      { refAxis: [0, 0, 1] },
    ),
    TONE.antiqueBronze,
  );
  // Verdigris-bronze decorative shoulder crest & elbow talon
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.22, 0.15, 0.15, 0.032),
    TONE.verdigrisBronze,
    side * 0.1,
    -0.06,
    0,
  );
  placeTonePart(
    parts,
    buildRawTaperedSpire(0.034, 0.03, 0.22, 5),
    TONE.skyGold,
    side * 0.6,
    0.24,
    -0.12,
    0,
    0,
    -side * 0.48,
  );

  // 7 Layered Arched Primary Valkyrie Feather Blades fanning across ~1.50m per wing (~3.8m total span!)
  const primarySpecs: readonly {
    anchorX: number;
    anchorY: number;
    anchorZ: number;
    len: number;
    w: number;
    rz: number;
    ry: number;
  }[] = [
    { anchorX: 1.0, anchorY: 0.68, anchorZ: -0.22, len: 0.56, w: 0.145, rz: 0.46, ry: -0.18 },
    { anchorX: 0.86, anchorY: 0.5, anchorZ: -0.18, len: 0.68, w: 0.16, rz: 0.24, ry: -0.16 },
    { anchorX: 0.72, anchorY: 0.34, anchorZ: -0.15, len: 0.76, w: 0.17, rz: 0.02, ry: -0.14 },
    { anchorX: 0.56, anchorY: 0.2, anchorZ: -0.11, len: 0.82, w: 0.175, rz: -0.2, ry: -0.12 },
    { anchorX: 0.42, anchorY: 0.1, anchorZ: -0.08, len: 0.8, w: 0.17, rz: -0.42, ry: -0.1 },
    { anchorX: 0.28, anchorY: 0.03, anchorZ: -0.05, len: 0.72, w: 0.16, rz: -0.66, ry: -0.08 },
    { anchorX: 0.16, anchorY: -0.02, anchorZ: -0.03, len: 0.62, w: 0.145, rz: -0.92, ry: -0.06 },
  ];
  for (let i = 0; i < primarySpecs.length; i++) {
    const f = primarySpecs[i];
    const blade = buildRawFeatherBlade(f.len, f.w, 0.036, 0.055, -0.032);
    const sx = side;
    placeTonePart(
      parts,
      blade,
      i % 2 === 0 ? TONE.alabasterWing : TONE.stormMarble,
      side * f.anchorX,
      f.anchorY,
      f.anchorZ,
      0,
      side * f.ry,
      side * f.rz,
      sx,
      1,
      1,
      false,
      true,
      'ZYX',
    );
    // Raised antique-bronze feather quill spine
    const quill = buildRawFeatherBlade(f.len * 0.84, f.w * 0.24, 0.046, 0.05, -0.028);
    placeTonePart(
      parts,
      quill,
      TONE.antiqueBronze,
      side * f.anchorX,
      f.anchorY,
      f.anchorZ + 0.008,
      0,
      side * f.ry,
      side * f.rz,
      sx,
      1,
      1,
      false,
      true,
      'ZYX',
    );
  }

  // 5 Overlapping Secondary Covert Feather Pinions (gilded & verdigris bronze accents)
  for (let c = 0; c < 5; c++) {
    const t = c / 4;
    const ax = lerp(0.2, 0.84, t);
    const ay = lerp(0.02, 0.48, Math.pow(t, 1.25));
    const az = lerp(-0.02, -0.16, t) + 0.035;
    const len = lerp(0.44, 0.38, t);
    const rz = lerp(-0.62, 0.24, t);
    placeTonePart(
      parts,
      buildRawFeatherBlade(len, 0.13, 0.032, 0.04, -0.02),
      c % 2 === 0 ? TONE.skyGold : TONE.verdigrisBronze,
      side * ax,
      ay,
      az,
      0,
      side * -0.12,
      side * rz,
      side,
      1,
      1,
      false,
      true,
      'ZYX',
    );
  }

  return mergeSculptedGeos(parts, true, false);
}

function buildAstrolabeRingGeo(
  radius: number,
  minorR: number,
  nodeCount: number,
  ringTone: MatTone,
  accentTone: MatTone,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Main beveled astrolabe ring in XZ plane centered strictly at (0, 0, 0)
  placeTonePart(parts, buildRawFacetedRing(radius, minorR, 8, 28, 0.72), ringTone);
  // Inner hairline conductor fillet
  placeTonePart(
    parts,
    buildRawFacetedRing(radius - minorR * 0.78, minorR * 0.36, 6, 28, 0.85),
    accentTone,
  );
  // Radial compass star nodes around perimeter
  for (let i = 0; i < nodeCount; i++) {
    const a = (i / nodeCount) * TAU;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    const isCardinal = i % 2 === 0;
    placeTonePart(
      parts,
      buildRawFacetedGem(
        minorR * (isCardinal ? 1.35 : 0.95),
        minorR * (isCardinal ? 1.55 : 1.05),
        minorR * (isCardinal ? 1.55 : 1.05),
        6,
      ),
      isCardinal ? TONE.skyGold : accentTone,
      sx * radius,
      0,
      cz * radius,
      0,
      a,
      0,
    );
  }
  return mergeSculptedGeos(parts, true, false);
}

function buildTempestValkyrieGeos(): TempestValkyrieGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. Fluted Storm-Marble & Weathered Bronze Plinth (y = 0.00..0.82m, R = 1.54m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.54 },
        { y: 0.24, rx: 1.5 },
        { y: 0.3, rx: 1.32 },
        { y: 0.56, rx: 1.24, fluteAmp: 0.024 },
        { y: 0.62, rx: 1.04 },
        { y: 0.78, rx: 0.98 },
        { y: 0.82, rx: 0.9 },
      ],
      16,
      { fluteLobes: 8, angleOffset: octOffset },
    ),
    TONE.stormMarbleShadow,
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

  // Weathered bronze & verdigris plinth cornice hoops
  const plinthBands: readonly [number, number, MatTone][] = [
    [1.48, 0.26, TONE.antiqueBronze],
    [1.24, 0.58, TONE.verdigrisBronze],
    [0.97, 0.8, TONE.skyGold],
  ];
  for (let i = 0; i < plinthBands.length; i++) {
    const [rad, y, tone] = plinthBands[i];
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [rad + 0.03, y - 0.025],
          [rad + 0.048, y],
          [rad + 0.024, y + 0.028],
          [rad - 0.03, y + 0.028],
          [rad - 0.03, y - 0.025],
        ],
        8,
        { angleOffset: octOffset },
      ),
      tone,
    );
  }

  // 4 Compass-Point Sculpted Bronze Volute Buttresses (N/S/E/W, grounded at y = 0.00..1.18m)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.32, 0.44, 0.48, 0.04, { topTaperX: 0.8, topTaperZ: 0.76 }),
      TONE.stormSlate,
      sx * 1.38,
      0.0,
      cz * 1.38,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );
    // Sweeping curved bronze volute rib rising into lower obelisk shaft
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sx * 1.46, 0.34, cz * 1.46],
          [sx * 1.18, 0.62, cz * 1.18],
          [sx * 0.84, 0.94, cz * 0.84],
          [sx * 0.52, 1.24, cz * 0.52],
        ],
        [0.088, 0.078, 0.068, 0.056],
        [0.095, 0.084, 0.072, 0.058],
      ),
      TONE.antiqueBronze,
    );
    // Scroll medallion boss on volute knee
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.085, 0.095, 0.06, 6),
      TONE.skyGold,
      sx * 1.28,
      0.56,
      cz * 1.28,
      0,
      a,
      0,
    );
  }

  // 2. Gracefully Tapered Four-Fluted Obelisk Shaft (y = 0.82..5.20m)
  // 4-sided fluted loft with 16 radial segments (fluteLobes: 4, angleOffset: Math.PI/4 puts corner chamfers at diagonals and recessed flutes on N/S/E/W)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.82, rx: 0.54, fluteAmp: -0.055 },
        { y: 1.55, rx: 0.47, fluteAmp: -0.07 },
        { y: 2.55, rx: 0.4, fluteAmp: -0.072 },
        { y: 3.55, rx: 0.32, fluteAmp: -0.065 },
        { y: 4.42, rx: 0.25, fluteAmp: -0.045 },
      ],
      16,
      { fluteLobes: 4, angleOffset: Math.PI / 4 },
    ),
    TONE.stormMarble,
  );

  // 4 Diagonal Bronze Corner Pilaster Mouldings & 3 Decorative Shaft Collars
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sx * 0.52, 0.84, cz * 0.52],
          [sx * 0.39, 2.55, cz * 0.39],
          [sx * 0.25, 4.42, cz * 0.25],
        ],
        [0.052, 0.042, 0.032],
        [0.048, 0.038, 0.03],
      ),
      TONE.antiqueBronze,
    );
  }
  const shaftCollars: readonly [number, number, MatTone][] = [
    [1.64, 0.48, TONE.verdigrisBronze],
    [2.72, 0.41, TONE.antiqueBronze],
    [4.4, 0.28, TONE.skyGold],
  ];
  for (let i = 0; i < shaftCollars.length; i++) {
    const [y, rad, tone] = shaftCollars[i];
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [rad + 0.032, y - 0.04],
          [rad + 0.052, y],
          [rad + 0.032, y + 0.04],
          [rad - 0.02, y + 0.04],
          [rad - 0.02, y - 0.04],
        ],
        8,
        { angleOffset: octOffset },
      ),
      tone,
    );
  }

  // 4 Recessed Bronze & Luminous Cobalt Lightning Channels along cardinal flutes (N/S/E/W)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        [
          [sx * 0.49, 1.02, cz * 0.49],
          [sx * 0.37, 2.58, cz * 0.37],
          [sx * 0.24, 4.28, cz * 0.24],
        ],
        [0.048, 0.04, 0.03],
        [0.026, 0.024, 0.02],
      ),
      TONE.stormSlate,
    );
    placeLuminousPart(
      glowParts,
      buildRawSweptRib(
        [
          [sx * 0.505, 1.08, cz * 0.505],
          [sx * 0.382, 2.58, cz * 0.382],
          [sx * 0.254, 4.24, cz * 0.254],
        ],
        [0.02, 0.018, 0.014],
        [0.018, 0.016, 0.014],
      ),
      [0.52, 0.86, 0.9],
      [0.18, 0.54, 0.88],
    );
  }

  // Gilded Spear-Pyramidion Finial (y = 4.42..5.20m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.42, rx: 0.27 },
        { y: 4.54, rx: 0.22 },
        { y: 4.86, rx: 0.095 },
        { y: 5.2, rx: 0.003 },
      ],
      4,
      { angleOffset: Math.PI / 4 },
    ),
    TONE.skyGold,
  );
  // 4 Sculpted gilded finial wing-crests on pyramidion corners
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.038, 0.028, 0.34, 4),
      TONE.verdigrisBronze,
      Math.sin(a) * 0.24,
      4.42,
      Math.cos(a) * 0.24,
      0,
      a,
      0,
    );
  }
  // Luminous storm-conductor jewel nested beneath spear tip
  placeLuminousPart(
    glowParts,
    buildRawFacetedGem(0.085, 0.14, 0.11, 6),
    [0.64, 0.88, 0.9],
    [0.24, 0.62, 0.88],
    0,
    4.64,
    0,
  );

  // Sculpted bronze wing-socket mounts at (x = +-0.36m, y = 2.85m, z = -0.14m)
  for (const side of [-1, 1]) {
    placeTonePart(
      solidParts,
      buildRawFacetedGem(0.14, 0.2, 0.18, 8),
      TONE.antiqueBronze,
      side * 0.36,
      2.85,
      -0.14,
    );
  }

  // 3. Articulated Sculpted Twin Valkyrie Feathered Wings
  const wingL = buildValkyrieWingGeo(-1);
  const wingR = buildValkyrieWingGeo(1);

  // 4. Counter-Rotating Storm-Conductor Astrolabe Rings (R = 0.92m / 0.68m -> >= 16cm radial clearance!)
  const astrolabeOuter = buildAstrolabeRingGeo(
    0.92,
    0.04,
    8,
    TONE.antiqueBronze,
    TONE.verdigrisBronze,
  );
  const astrolabeInner = buildAstrolabeRingGeo(
    0.68,
    0.034,
    6,
    TONE.verdigrisBronze,
    TONE.skyGold,
  );

  // 5. Gently Streaming Gale-Oath Ribbons (`GALE_OATH_RIBBON_FRAG`, Pure position + normal + uv)
  const ribbonParts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 4; r++) {
    const baseA = (r / 4) * TAU + 0.35;
    const pts: [number, number, number][] = [];
    const segs = 20;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = baseA + t * Math.PI * 1.65;
      const rad = lerp(1.26, 0.82, t) + Math.sin(t * Math.PI * 2) * 0.14;
      const y = lerp(1.18, 4.48, t);
      pts.push([Math.sin(a) * rad, y, Math.cos(a) * rad]);
    }
    ribbonParts.push(buildUvFlowRibbon(pts, 0.11, true));
  }

  return {
    obeliskSolid: mergeSculptedGeos(solidParts, true, true),
    lightningRunesGlow: mergeSculptedGeos(glowParts, true, false),
    wingL,
    wingR,
    astrolabeOuter,
    astrolabeInner,
    galeRibbons: mergeUvEffectGeos(ribbonParts),
  };
}

function instantiateTempestValkyrieRig(
  geos: TempestValkyrieGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): TempestValkyrieRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_valkyrie_obelisk_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.obeliskSolid, solidMat);
  solidMesh.name = `${prefix}_tempest_obelisk_solid_mesh`;
  root.add(solidMesh);

  const lightningRunesMat = createLuminousMat(
    `${prefix}_tempest_lightning_runes_mat`,
    0.36,
    1.04,
    1.46,
    TEMPEST_RUNE_MAX_HDR,
    matsOut,
  );
  const lightningRunesMesh = new THREE.Mesh(geos.lightningRunesGlow, lightningRunesMat);
  lightningRunesMesh.name = `${prefix}_tempest_lightning_runes_mesh`;
  root.add(lightningRunesMesh);

  // Twin Sculpted Valkyrie Feathered Wings (explicit 'ZYX' Euler order!)
  const wingPivotL = new THREE.Group();
  wingPivotL.name = `${prefix}_tempest_wing_pivot_L`;
  wingPivotL.rotation.order = 'ZYX';
  wingPivotL.position.set(-0.42, 2.85, -0.14);
  const wingMeshL = new THREE.Mesh(geos.wingL, solidMat);
  wingMeshL.name = `${prefix}_tempest_wing_mesh_L`;
  wingPivotL.add(wingMeshL);
  root.add(wingPivotL);

  const wingPivotR = new THREE.Group();
  wingPivotR.name = `${prefix}_tempest_wing_pivot_R`;
  wingPivotR.rotation.order = 'ZYX';
  wingPivotR.position.set(0.42, 2.85, -0.14);
  const wingMeshR = new THREE.Mesh(geos.wingR, solidMat);
  wingMeshR.name = `${prefix}_tempest_wing_mesh_R`;
  wingPivotR.add(wingMeshR);
  root.add(wingPivotR);

  // Counter-Rotating Storm-Conductor Astrolabe Rings at (0, 3.68, 0)
  const astrolabeOuterPivot = new THREE.Group();
  astrolabeOuterPivot.name = `${prefix}_tempest_astrolabe_outer_pivot`;
  astrolabeOuterPivot.rotation.order = 'ZYX';
  astrolabeOuterPivot.position.set(0, 3.68, 0);
  const astrolabeOuterMesh = new THREE.Mesh(geos.astrolabeOuter, solidMat);
  astrolabeOuterMesh.name = `${prefix}_tempest_astrolabe_outer_mesh`;
  astrolabeOuterPivot.add(astrolabeOuterMesh);
  root.add(astrolabeOuterPivot);

  const astrolabeInnerPivot = new THREE.Group();
  astrolabeInnerPivot.name = `${prefix}_tempest_astrolabe_inner_pivot`;
  astrolabeInnerPivot.rotation.order = 'ZYX';
  astrolabeInnerPivot.position.set(0, 3.68, 0);
  const astrolabeInnerMesh = new THREE.Mesh(geos.astrolabeInner, solidMat);
  astrolabeInnerMesh.name = `${prefix}_tempest_astrolabe_inner_mesh`;
  astrolabeInnerPivot.add(astrolabeInnerMesh);
  root.add(astrolabeInnerPivot);

  // Gently Streaming Gale-Oath Ribbons (`GALE_OATH_RIBBON_FRAG`, NormalBlending, <= 1.76 HDR)
  const galeRibbonMat = new THREE.ShaderMaterial({
    vertexShader: WAR_MONUMENT_UV_NORMAL_VERT,
    fragmentShader: GALE_OATH_RIBBON_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uHonored: { value: 0 },
      uCobaltGale: { value: makeClampedColor(0.28, 1.06, 1.72, TEMPEST_RIBBON_MAX_HDR) },
      uSkyGold: { value: makeClampedColor(1.74, 1.38, 0.56, TEMPEST_RIBBON_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  galeRibbonMat.name = `${prefix}_tempest_gale_ribbon_mat`;
  matsOut.push(galeRibbonMat);

  const galeRibbonMesh = new THREE.Mesh(geos.galeRibbons, galeRibbonMat);
  galeRibbonMesh.name = `${prefix}_tempest_gale_ribbon_mesh`;
  galeRibbonMesh.renderOrder = 3;
  root.add(galeRibbonMesh);

  return {
    root,
    wingPivotL,
    wingPivotR,
    astrolabeOuterPivot,
    astrolabeInnerPivot,
    lightningRunesMat,
    galeRibbonMat,
    galeRibbonMesh,
  };
}

function animateTempestValkyrieRig(
  rig: TempestValkyrieRig,
  time: number,
  honoredFactor: number,
  phase: number,
): void {
  const k = clamp(honoredFactor, 0, 1);

  // Valkyrie Feathered Wings: calm breathing in dormancy -> dramatic sweeping unfurl when honored ('ZYX' Euler order)
  const breath = Math.sin(time * lerp(0.95, 1.65, k) + phase);
  const sweepYaw = lerp(0.32, 0.12, k) + breath * lerp(0.04, 0.08, k);
  const liftRoll = lerp(-0.08, 0.14, k) + breath * lerp(0.03, 0.075, k);
  const pitch = Math.cos(time * 0.8 + phase) * 0.03;

  rig.wingPivotL.rotation.set(pitch, sweepYaw, -liftRoll);
  rig.wingPivotR.rotation.set(pitch, -sweepYaw, liftRoll);

  // Counter-Rotating Storm-Conductor Astrolabe Rings (bounded tilt keeps >= 15cm clearance from wings!)
  const outerSpeed = lerp(0.26, 1.05, k);
  const innerSpeed = lerp(-0.42, -1.55, k);
  const outerTilt = lerp(0.24, 0.34, k);
  const innerTilt = lerp(0.3, 0.44, k);

  rig.astrolabeOuterPivot.rotation.set(
    Math.sin(time * 0.52 + phase) * outerTilt,
    (time * outerSpeed + phase) % TAU,
    Math.cos(time * 0.44 + phase) * (outerTilt * 0.72),
  );
  rig.astrolabeInnerPivot.rotation.set(
    Math.cos(time * 0.68 + phase * 0.7) * innerTilt,
    (time * innerSpeed - phase * 0.5) % TAU,
    Math.sin(time * 0.58 + phase * 1.2) * (innerTilt * 0.78),
  );

  // Obelisk lightning channels luminous glow (<= 1.74 HDR)
  const pulse = 0.88 + 0.12 * Math.sin(time * (2.2 + 1.8 * k) + phase);
  setClampedRGB(
    rig.lightningRunesMat.color,
    lerp(0.24, 0.72, k) * pulse,
    lerp(0.62, 1.44, k) * pulse,
    lerp(0.92, 1.72, k) * pulse,
    TEMPEST_RUNE_MAX_HDR,
  );

  rig.galeRibbonMat.uniforms.uTime.value = time;
  rig.galeRibbonMat.uniforms.uHonored.value = k;
}

// ============================================================================
// 11. Monument 4: Nightlord Requiem Spire (`nightlord_requiem_spire`)
// ============================================================================

interface NightlordRequiemGeos {
  spireSolid: THREE.BufferGeometry;
  fissureRunesGlow: THREE.BufferGeometry;
  requiemSwordSolid: THREE.BufferGeometry;
  requiemSwordGlow: THREE.BufferGeometry;
  crescentHalo: THREE.BufferGeometry;
  runeShardsSolid: THREE.BufferGeometry;
  runeShardsGlow: THREE.BufferGeometry;
  violetMist: THREE.BufferGeometry;
}

interface NightlordRequiemRig {
  root: THREE.Group;
  requiemSwordPivot: THREE.Group;
  crescentHaloPivot: THREE.Group;
  runeShardsPivot: THREE.Group;
  fissureRunesMat: THREE.MeshBasicMaterial;
  swordRuneMat: THREE.MeshBasicMaterial;
  violetMistMat: THREE.ShaderMaterial;
  violetMistMesh: THREE.Mesh;
}

function buildNightlordRequiemGeos(): NightlordRequiemGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const fissureParts: THREE.BufferGeometry[] = [];
  const octOffset = Math.PI / 8;

  // 1. Stepped Dark Volcanic Basalt & Obsidian Dais (y = 0.00..0.76m, R = 1.66m, minY = 0.0000)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.66 },
        { y: 0.24, rx: 1.62 },
        { y: 0.28, rx: 1.44 },
        { y: 0.5, rx: 1.4 },
        { y: 0.54, rx: 1.2 },
        { y: 0.72, rx: 1.16 },
        { y: 0.76, rx: 1.08 },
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

  // Burnished eclipse-gold inlaid vow-rings at all 3 dais steps
  const goldRings: readonly [number, number][] = [
    [1.6, 0.25],
    [1.38, 0.51],
    [1.14, 0.74],
  ];
  for (let i = 0; i < goldRings.length; i++) {
    const [rad, y] = goldRings[i];
    placeTonePart(
      solidParts,
      buildRawHollowRevolve(
        [
          [rad + 0.024, y - 0.018],
          [rad + 0.038, y],
          [rad + 0.02, y + 0.02],
          [rad - 0.025, y + 0.02],
          [rad - 0.025, y - 0.018],
        ],
        8,
        { angleOffset: octOffset },
      ),
      TONE.eclipseGold,
    );
  }

  // 8 Radial Volcanic Fissure Seams inlaid with glowing pale-violet dusk-vow veins (<= 1.76 HDR)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    placeLuminousPart(
      fissureParts,
      buildRawSweptRib(
        [
          [sx * 0.42, 0.77, cz * 0.42],
          [sx * 1.1, 0.77, cz * 1.1],
          [sx * 1.38, 0.53, cz * 1.38],
          [sx * 1.56, 0.26, cz * 1.56],
        ],
        [0.022, 0.02, 0.018, 0.016],
        [0.014, 0.014, 0.014, 0.014],
      ),
      [0.78, 0.56, 0.9],
      [0.44, 0.16, 0.78],
    );
  }

  // Central Obsidian Dusk-Vow Basin Socket beneath inverted sword tip (y = 0.74..0.90m)
  placeTonePart(
    solidParts,
    buildRawHollowRevolve(
      [
        [0.48, 0.74],
        [0.52, 0.84],
        [0.44, 0.9],
        [0.32, 0.86],
        [0.28, 0.76],
      ],
      8,
      { angleOffset: octOffset },
    ),
    TONE.obsidianPitch,
  );
  placeLuminousPart(
    fissureParts,
    buildRawTurnedLoft(
      [
        { y: 0.76, rx: 0.3 },
        { y: 0.81, rx: 0.22 },
        { y: 0.82, rx: 0.04 },
      ],
      8,
    ),
    [0.82, 0.62, 0.9],
    [0.42, 0.14, 0.76],
  );

  // 2. Fractured Gothic Rib-Arch Monolith (4 diagonal arches, y = 0.76..4.72m, R_inner >= 0.86m)
  // Carefully profiled radial half-thickness = 0.04m at y = 1.6..3.1m centered at r = 0.90m:
  //   R_inner = 0.860m (>= 0.86m), R_outer = 0.940m -> >= 18.8cm radial clearance to shards at R = 1.18m!
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    const tangentRef: readonly [number, number, number] = [-cz, 0, sx];

    // Grounded fractured basalt & obsidian arch haunch buttress on dais (y = 0.00..1.42m, well below shards at y = 2.07..2.67m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.42, 0.82, 0.48, 0.048, { topTaperX: 0.78, topTaperZ: 0.74 }),
      TONE.basaltMid,
      sx * 1.16,
      0.0,
      cz * 1.16,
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
      buildRawChamferedBlock(0.32, 0.68, 0.34, 0.04, { topTaperX: 0.72, topTaperZ: 0.68 }),
      TONE.obsidianPitch,
      sx * 0.98,
      0.72,
      cz * 0.98,
      0,
      a,
      0,
    );

    // Sweeping Fractured Gothic Rib-Arch converging into spire crown at y = 4.72m
    const archPts: [number, number, number][] = [
      [sx * 0.96, 1.05, cz * 0.96],
      [sx * 0.9, 1.65, cz * 0.9],
      [sx * 0.9, 2.35, cz * 0.9],
      [sx * 0.9, 3.05, cz * 0.9],
      [sx * 0.84, 3.65, cz * 0.84],
      [sx * 0.64, 4.16, cz * 0.64],
      [sx * 0.34, 4.54, cz * 0.34],
      [sx * 0.08, 4.74, cz * 0.08],
    ];
    // refAxis = tangentRef -> nx points radially inward/outward, bx points tangentially!
    // Keep radial halfWidth = 0.040m at shard band (y=1.65..3.05m) so R_inner=0.86m & R_outer=0.94m!
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        archPts,
        [0.068, 0.04, 0.04, 0.04, 0.052, 0.064, 0.062, 0.048],
        [0.125, 0.105, 0.1, 0.1, 0.108, 0.102, 0.086, 0.062],
        { refAxis: tangentRef },
      ),
      TONE.obsidianFacet,
    );

    // Inner burnished eclipse-gold gothic arch trim filament
    const trimPts: [number, number, number][] = [
      [sx * 0.88, 1.12, cz * 0.88],
      [sx * 0.855, 1.68, cz * 0.855],
      [sx * 0.855, 2.35, cz * 0.855],
      [sx * 0.855, 3.02, cz * 0.855],
      [sx * 0.78, 3.62, cz * 0.78],
      [sx * 0.56, 4.12, cz * 0.56],
      [sx * 0.28, 4.48, cz * 0.28],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(
        trimPts,
        [0.018, 0.016, 0.016, 0.016, 0.018, 0.018, 0.016],
        [0.032, 0.028, 0.028, 0.028, 0.028, 0.026, 0.022],
        { refAxis: tangentRef },
      ),
      TONE.eclipseGold,
    );

    // Upper gothic crocket spires above shard band (y = 3.55..4.60m -> clear of shards at y = 2.07..2.67m!)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.075, 0.068, 0.52, 5, { leanX: sx * 0.12, leanZ: cz * 0.12 }),
      TONE.obsidianPitch,
      sx * 0.86,
      3.56,
      cz * 0.86,
      0,
      a,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.06, 0.055, 0.42, 5, { leanX: sx * 0.08, leanZ: cz * 0.08 }),
      TONE.amethystMetal,
      sx * 0.62,
      4.1,
      cz * 0.62,
      0,
      a,
      0,
    );
  }

  // Jagged Fractured Obsidian Spire Crown crowning the converged rib-arches (y = 4.52..5.05m)
  placeTonePart(
    solidParts,
    buildRawTurnedLoft(
      [
        { y: 4.52, rx: 0.34 },
        { y: 4.68, rx: 0.26 },
        { y: 4.86, rx: 0.14 },
        { y: 5.05, rx: 0.004 },
      ],
      8,
    ),
    TONE.obsidianPitch,
  );
  placeTonePart(
    solidParts,
    buildRawFacetedRing(0.28, 0.028, 6, 16, 0.85),
    TONE.eclipseGold,
    0,
    4.64,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.05, 0.045, 0.38, 4, { leanX: Math.sin(a) * 0.07, leanZ: Math.cos(a) * 0.07 }),
      TONE.obsidianFacet,
      Math.sin(a) * 0.24,
      4.58,
      Math.cos(a) * 0.24,
      0,
      a,
      0,
    );
  }

  // 3. Inverted Dark-Steel & Pale-Violet Ritual Requiem Greatsword (pivot at (0, 2.55, 0))
  // Local coords: tip at y = -1.50 (world 1.05m), horned crossguard at y = +0.58..+0.88 (world 3.13..3.43m),
  // amethyst pommel peaking at y = +1.37 (world 3.92m)!
  const swordSolidParts: THREE.BufferGeometry[] = [];
  const swordGlowParts: THREE.BufferGeometry[] = [];

  // Fluted dark-steel inverted greatsword blade with notched blood-grooves
  placeTonePart(
    swordSolidParts,
    buildRawGreatswordBlade(-1.5, 0.62, 0.185, 0.14, 0.054, 0.38, true),
    TONE.darkSteel,
  );
  // Dark obsidian-steel central spine ridge
  placeTonePart(
    swordSolidParts,
    buildRawChamferedBlock(0.04, 1.78, 0.126, 0.012, { topTaperX: 1.1, bottomTaperX: 0.36 }),
    TONE.obsidianPitch,
    0,
    -1.26,
    0,
  );
  // Glowing pale-violet fuller rune spine running along both faces of the inverted blade (<= 1.78 HDR)
  for (const dir of [1, -1]) {
    placeLuminousPart(
      swordGlowParts,
      buildRawChamferedBlock(0.036, 1.66, 0.02, 0.005, { topTaperX: 1.0, bottomTaperX: 0.34 }),
      [0.84, 0.66, 0.9],
      [0.52, 0.2, 0.88],
      0,
      -1.18,
      dir * 0.062,
    );
    for (let r = 0; r < 5; r++) {
      const ry = lerp(-0.88, 0.32, r / 4);
      placeLuminousPart(
        swordGlowParts,
        buildRawChamferedBlock(0.11, 0.022, 0.018, 0.005),
        [0.86, 0.72, 0.9],
        [0.54, 0.22, 0.88],
        0,
        ry,
        dir * 0.058,
      );
    }
  }

  // Broad Horned Requiem Crossguard (y_local = +0.58..+0.88m, span = 1.04m)
  placeTonePart(
    swordSolidParts,
    buildRawChamferedBlock(0.3, 0.24, 0.17, 0.034),
    TONE.obsidianPitch,
    0,
    0.58,
    0,
  );
  for (const dir of [1, -1]) {
    placeLuminousPart(
      swordGlowParts,
      buildRawFacetedGem(0.068, 0.095, 0.095, 6),
      [0.86, 0.68, 0.9],
      [0.52, 0.18, 0.88],
      0,
      0.7,
      dir * 0.092,
      0,
      0,
      0,
      1.0,
      1.0,
      0.44,
    );
  }
  for (const side of [-1, 1]) {
    // Sweeping eclipse-fang horned quillons curving outward & downward
    placeTonePart(
      swordSolidParts,
      buildRawSweptRib(
        [
          [side * 0.12, 0.7, 0],
          [side * 0.3, 0.66, 0],
          [side * 0.44, 0.56, 0],
          [side * 0.52, 0.42, 0],
        ],
        [0.058, 0.05, 0.038, 0.012],
        [0.056, 0.048, 0.034, 0.012],
        { refAxis: [0, 0, 1] },
      ),
      TONE.darkSteel,
    );
    // Upper eclipse-gold horn crest
    placeTonePart(
      swordSolidParts,
      buildRawSweptRib(
        [
          [side * 0.12, 0.76, 0],
          [side * 0.26, 0.82, 0],
          [side * 0.38, 0.9, 0],
        ],
        [0.034, 0.028, 0.01],
        [0.034, 0.026, 0.01],
        { refAxis: [0, 0, 1] },
      ),
      TONE.eclipseGold,
    );
  }

  // Fluted Dark-Iron Grip & Amethyst Pommel Cage aloft (y_local = +0.82..+1.37m -> world 3.92m)
  placeTonePart(
    swordSolidParts,
    buildRawTurnedLoft(
      [
        { y: 0.82, rx: 0.062, rz: 0.05 },
        { y: 1.0, rx: 0.05, rz: 0.042 },
        { y: 1.16, rx: 0.056, rz: 0.046 },
      ],
      8,
    ),
    TONE.obsidianPitch,
  );
  for (let w = 0; w < 5; w++) {
    placeTonePart(
      swordSolidParts,
      buildRawFacetedRing(0.056, 0.01, 6, 10, 0.72),
      TONE.eclipseGold,
      0,
      lerp(0.86, 1.12, w / 4),
      0,
    );
  }
  // Spiked eclipse-gold pommel cage cradling glowing amethyst pommel jewel at y_local = +1.25..+1.37m
  placeTonePart(
    swordSolidParts,
    buildRawFacetedRing(0.095, 0.02, 6, 12, 0.8),
    TONE.eclipseGold,
    0,
    1.18,
    0,
  );
  placeLuminousPart(
    swordGlowParts,
    buildRawFacetedGem(0.072, 0.12, 0.08, 6),
    [0.86, 0.68, 0.9],
    [0.5, 0.16, 0.88],
    0,
    1.25,
    0,
  );

  // 4. Sculpted Eclipsed Crescent Dusk-Vow Halo (centered strictly at (0, 0, 0) in XY plane)
  // Mounted at (0, 3.62, -0.22) cradling the inverted crossguard/pommel!
  const crescentParts: THREE.BufferGeometry[] = [];
  // Sweeping outer pitch-obsidian crescent open at the top (angles -220 deg to +40 deg -> belly at bottom -90 deg)
  placeTonePart(
    crescentParts,
    buildRawCrescentArc(0.66, -Math.PI * 1.18, Math.PI * 0.18, 22, 0.068, 0.036),
    TONE.obsidianPitch,
  );
  // Inner burnished eclipse-gold crescent rim
  placeTonePart(
    crescentParts,
    buildRawCrescentArc(0.6, -Math.PI * 1.12, Math.PI * 0.12, 20, 0.024, 0.044),
    TONE.eclipseGold,
  );
  // Fine full eclipse-gold meridian halo thread inside the crescent
  placeTonePart(
    crescentParts,
    buildRawFacetedRing(0.5, 0.016, 6, 24, 0.8),
    TONE.eclipseGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // 5. Six Slow-Orbiting Obsidian Rune Shards (centered around (0, 0, 0), R = 1.18m, >= 18cm clear!)
  const shardsSolidParts: THREE.BufferGeometry[] = [];
  const shardsGlowParts: THREE.BufferGeometry[] = [];
  const shardOrbitR = 1.18;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sx = Math.sin(a) * shardOrbitR;
    const sz = Math.cos(a) * shardOrbitR;
    const yOff = (i % 2 === 0 ? 1 : -1) * 0.12;
    // Faceted double-tapered obsidian monolith shard (radial half-width = 0.052m -> inner face 1.128m vs arch 0.94m -> 18.8cm gap!)
    placeTonePart(
      shardsSolidParts,
      buildRawFacetedGem(0.052, 0.26, 0.22, 6, 0.03),
      i % 2 === 0 ? TONE.obsidianPitch : TONE.obsidianFacet,
      sx,
      yOff,
      sz,
      0.08 * (i % 2 === 0 ? 1 : -1),
      a,
      0,
    );
    // Thin eclipse-gold shard collar
    placeTonePart(
      shardsSolidParts,
      buildRawFacetedRing(0.056, 0.012, 6, 8, 0.8),
      TONE.eclipseGold,
      sx,
      yOff + 0.03,
      sz,
    );
    // Inscribed glowing pale-violet dusk-vow rune chevron on outer & inner shard faces
    placeLuminousPart(
      shardsGlowParts,
      buildRawChamferedBlock(0.026, 0.16, 0.018, 0.005),
      [0.86, 0.68, 0.9],
      [0.52, 0.18, 0.88],
      Math.sin(a) * (shardOrbitR + 0.044),
      yOff - 0.05,
      Math.cos(a) * (shardOrbitR + 0.044),
      0,
      a,
      0,
    );
  }

  // 6. Subtle Low Face-On Alpha Grazing-Fresnel Violet Mist Corona (`REQUIEM_MIST_FRAG`, <= 1.78 HDR)
  const mistParts: THREE.BufferGeometry[] = [];
  // Outer sweeping mist corona tucked strictly inside the 4 gothic rib-arches (r <= 0.76m, y = 0.78..2.60m)
  mistParts.push(
    buildUvRevolveShell(
      [
        { y: 0.78, r: 0.76, twist: 0 },
        { y: 1.32, r: 0.68, twist: 0.25 },
        { y: 1.94, r: 0.60, twist: 0.55 },
        { y: 2.60, r: 0.52, twist: 0.85 },
      ],
      20,
    ),
  );
  // Inner lower dusk-vow mist veil rising from the obsidian basin around the sword tip
  mistParts.push(
    buildUvRevolveShell(
      [
        { y: 0.82, r: 0.48, twist: 0.4 },
        { y: 1.24, r: 0.42, twist: 0.8 },
        { y: 1.76, r: 0.34, twist: 1.2 },
      ],
      16,
    ),
  );

  return {
    spireSolid: mergeSculptedGeos(solidParts, true, true),
    fissureRunesGlow: mergeSculptedGeos(fissureParts, true, false),
    requiemSwordSolid: mergeSculptedGeos(swordSolidParts, true, false),
    requiemSwordGlow: mergeSculptedGeos(swordGlowParts, true, false),
    crescentHalo: mergeSculptedGeos(crescentParts, true, false),
    runeShardsSolid: mergeSculptedGeos(shardsSolidParts, true, false),
    runeShardsGlow: mergeSculptedGeos(shardsGlowParts, true, false),
    violetMist: mergeUvEffectGeos(mistParts),
  };
}

function instantiateNightlordRequiemRig(
  geos: NightlordRequiemGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): NightlordRequiemRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_requiem_spire_root`;
  root.rotation.order = 'YXZ';

  const solidMesh = new THREE.Mesh(geos.spireSolid, solidMat);
  solidMesh.name = `${prefix}_nightlord_spire_solid_mesh`;
  root.add(solidMesh);

  const fissureRunesMat = createLuminousMat(
    `${prefix}_nightlord_fissure_runes_mat`,
    0.72,
    0.34,
    1.28,
    NIGHTLORD_RUNE_MAX_HDR,
    matsOut,
  );
  const fissureRunesMesh = new THREE.Mesh(geos.fissureRunesGlow, fissureRunesMat);
  fissureRunesMesh.name = `${prefix}_nightlord_fissure_runes_mesh`;
  root.add(fissureRunesMesh);

  const swordRuneMat = createLuminousMat(
    `${prefix}_nightlord_sword_rune_mat`,
    0.88,
    0.48,
    1.46,
    NIGHTLORD_SWORD_MAX_HDR,
    matsOut,
  );

  // Suspended Inverted Requiem Greatsword at (0, 2.55, 0)
  const requiemSwordPivot = new THREE.Group();
  requiemSwordPivot.name = `${prefix}_nightlord_requiem_sword_pivot`;
  requiemSwordPivot.position.set(0, 2.55, 0);
  const swordSolidMesh = new THREE.Mesh(geos.requiemSwordSolid, solidMat);
  swordSolidMesh.name = `${prefix}_nightlord_requiem_sword_solid_mesh`;
  const swordGlowMesh = new THREE.Mesh(geos.requiemSwordGlow, swordRuneMat);
  swordGlowMesh.name = `${prefix}_nightlord_requiem_sword_glow_mesh`;
  requiemSwordPivot.add(swordSolidMesh, swordGlowMesh);
  root.add(requiemSwordPivot);

  // Sculpted Eclipsed Crescent Dusk-Vow Halo centered at (0, 3.62, -0.22)
  const crescentHaloPivot = new THREE.Group();
  crescentHaloPivot.name = `${prefix}_nightlord_crescent_halo_pivot`;
  crescentHaloPivot.rotation.order = 'ZYX';
  crescentHaloPivot.position.set(0, 3.62, -0.22);
  const crescentHaloMesh = new THREE.Mesh(geos.crescentHalo, solidMat);
  crescentHaloMesh.name = `${prefix}_nightlord_crescent_halo_mesh`;
  crescentHaloPivot.add(crescentHaloMesh);
  root.add(crescentHaloPivot);

  // Slow-Orbiting Obsidian Rune Shards at (0, 2.35, 0), R = 1.18m
  const runeShardsPivot = new THREE.Group();
  runeShardsPivot.name = `${prefix}_nightlord_rune_shards_pivot`;
  runeShardsPivot.rotation.order = 'ZYX';
  runeShardsPivot.position.set(0, 2.35, 0);
  const runeShardsSolidMesh = new THREE.Mesh(geos.runeShardsSolid, solidMat);
  runeShardsSolidMesh.name = `${prefix}_nightlord_rune_shards_solid_mesh`;
  const runeShardsGlowMesh = new THREE.Mesh(geos.runeShardsGlow, swordRuneMat);
  runeShardsGlowMesh.name = `${prefix}_nightlord_rune_shards_glow_mesh`;
  runeShardsPivot.add(runeShardsSolidMesh, runeShardsGlowMesh);
  root.add(runeShardsPivot);

  // Subtle Violet Mist Corona (`REQUIEM_MIST_FRAG`, NormalBlending, depthWrite: false, <= 1.78 HDR)
  const violetMistMat = new THREE.ShaderMaterial({
    vertexShader: WAR_MONUMENT_UV_NORMAL_VERT,
    fragmentShader: REQUIEM_MIST_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uHonored: { value: 0 },
      uVoidCore: { value: makeClampedColor(0.24, 0.08, 0.44, NIGHTLORD_MIST_MAX_HDR) },
      uPaleViolet: { value: makeClampedColor(1.24, 0.72, 1.76, NIGHTLORD_MIST_MAX_HDR) },
      uDuskGold: { value: makeClampedColor(1.66, 1.24, 0.46, NIGHTLORD_MIST_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  violetMistMat.name = `${prefix}_nightlord_violet_mist_mat`;
  matsOut.push(violetMistMat);

  const violetMistMesh = new THREE.Mesh(geos.violetMist, violetMistMat);
  violetMistMesh.name = `${prefix}_nightlord_violet_mist_mesh`;
  violetMistMesh.renderOrder = 3;
  root.add(violetMistMesh);

  return {
    root,
    requiemSwordPivot,
    crescentHaloPivot,
    runeShardsPivot,
    fissureRunesMat,
    swordRuneMat,
    violetMistMat,
    violetMistMesh,
  };
}

function animateNightlordRequiemRig(
  rig: NightlordRequiemRig,
  time: number,
  honoredFactor: number,
  phase: number,
): void {
  const k = clamp(honoredFactor, 0, 1);

  // Inverted Requiem Greatsword: solemn levitation & subtle yaw breathing (tip stays safely above y = 0.96m!)
  const bobAmp = lerp(0.035, 0.085, k);
  const bobFreq = lerp(0.9, 1.45, k);
  rig.requiemSwordPivot.position.set(0, 2.55 + Math.sin(time * bobFreq + phase) * bobAmp, 0);
  rig.requiemSwordPivot.rotation.set(
    0,
    Math.sin(time * 0.55 + phase) * lerp(0.06, 0.16, k),
    0,
  );

  // Eclipsed Crescent Dusk-Vow Halo: dignified oscillation & subtle honored tilt ('ZYX' Euler order)
  const crescentRoll = Math.sin(time * lerp(0.6, 1.15, k) + phase) * lerp(0.08, 0.2, k);
  const crescentPitch = lerp(0.04, 0.12, k) + Math.cos(time * 0.48 + phase) * 0.04;
  rig.crescentHaloPivot.rotation.set(crescentPitch, 0, crescentRoll);

  // Slow-Orbiting Obsidian Rune Shards at R = 1.18m
  const orbitSpeed = lerp(0.18, 0.74, k);
  const orbitTilt = lerp(0.04, 0.1, k);
  rig.runeShardsPivot.position.set(0, 2.35 + Math.cos(time * 0.85 + phase) * 0.04, 0);
  rig.runeShardsPivot.rotation.set(
    Math.sin(time * 0.5 + phase) * orbitTilt,
    (time * orbitSpeed + phase) % TAU,
    Math.cos(time * 0.42 + phase) * (orbitTilt * 0.8),
  );

  // Volcanic fissure seams & inverted blade fuller pale-violet rune pulse (<= 1.78 HDR)
  const pulse = 0.88 + 0.12 * Math.sin(time * (1.7 + 1.5 * k) + phase);
  setClampedRGB(
    rig.fissureRunesMat.color,
    lerp(0.46, 1.24, k) * pulse,
    lerp(0.2, 0.68, k) * pulse,
    lerp(0.76, 1.74, k) * pulse,
    NIGHTLORD_RUNE_MAX_HDR,
  );
  setClampedRGB(
    rig.swordRuneMat.color,
    lerp(0.56, 1.38, k) * pulse,
    lerp(0.32, 0.84, k) * pulse,
    lerp(0.88, 1.78, k) * pulse,
    NIGHTLORD_SWORD_MAX_HDR,
  );

  rig.violetMistMat.uniforms.uTime.value = time;
  rig.violetMistMat.uniforms.uHonored.value = k;
}

// ============================================================================
// 12. Shared Geometry Cache Builder & Standalone Factory (`createWarMonumentModel`)
// ============================================================================

interface AllWarMonumentGeos {
  dawn: DawnPaladinGeos;
  glacial: GlacialVanguardGeos;
  tempest: TempestValkyrieGeos;
  nightlord: NightlordRequiemGeos;
  all: THREE.BufferGeometry[];
}

function buildAllWarMonumentGeos(): AllWarMonumentGeos {
  const dawn = buildDawnPaladinGeos();
  const glacial = buildGlacialVanguardGeos();
  const tempest = buildTempestValkyrieGeos();
  const nightlord = buildNightlordRequiemGeos();

  const all: THREE.BufferGeometry[] = [
    dawn.cenotaphSolid,
    dawn.valorGlow,
    dawn.sunburstHalo,
    dawn.pennant,
    dawn.brazierFlames,
    glacial.steleSolid,
    glacial.frostVeinsGlow,
    glacial.iceHaloSolid,
    glacial.iceHaloGlow,
    glacial.iceWardVeil,
    tempest.obeliskSolid,
    tempest.lightningRunesGlow,
    tempest.wingL,
    tempest.wingR,
    tempest.astrolabeOuter,
    tempest.astrolabeInner,
    tempest.galeRibbons,
    nightlord.spireSolid,
    nightlord.fissureRunesGlow,
    nightlord.requiemSwordSolid,
    nightlord.requiemSwordGlow,
    nightlord.crescentHalo,
    nightlord.runeShardsSolid,
    nightlord.runeShardsGlow,
    nightlord.violetMist,
  ];

  return { dawn, glacial, tempest, nightlord, all };
}

function resolveInitialHonored(options?: WarMonumentModelOptions): number {
  if (!options) return 1.0;
  if (typeof options.activeBlend === 'number' && Number.isFinite(options.activeBlend)) {
    return clamp(options.activeBlend, 0, 1);
  }
  if (typeof options.honored === 'boolean') {
    return options.honored ? 1.0 : 0.0;
  }
  return 1.0;
}

export function createWarMonumentModel(
  kind: WarMonumentKind,
  options?: WarMonumentModelOptions,
): WarMonumentModelHandle {
  const idx = resolveKindIndex(kind);
  const resolvedKind: WarMonumentKind = idx >= 0 ? WAR_MONUMENT_KINDS[idx] : 'dawn_paladin_cenotaph';

  const group = new THREE.Group();
  group.name = `war_monument_standalone_${resolvedKind}`;
  group.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(
    `war_monument_standalone_${resolvedKind}_solid_mat`,
    materials,
  );

  let disposed = false;
  let lastTime = 0;
  const defaultHonored = resolveInitialHonored(options);

  if (resolvedKind === 'dawn_paladin_cenotaph') {
    const geos = buildDawnPaladinGeos();
    geometries.push(
      geos.cenotaphSolid,
      geos.valorGlow,
      geos.sunburstHalo,
      geos.pennant,
      geos.brazierFlames,
    );
    const rig = instantiateDawnPaladinRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateDawnPaladinRig(rig, 0, defaultHonored, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, honoredFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeHonored =
          typeof honoredFactor === 'number' && Number.isFinite(honoredFactor)
            ? clamp(honoredFactor, 0, 1)
            : defaultHonored;
        lastTime = safeTime;
        animateDawnPaladinRig(rig, safeTime, safeHonored, 0);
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

  if (resolvedKind === 'glacial_vanguard_stele') {
    const geos = buildGlacialVanguardGeos();
    geometries.push(
      geos.steleSolid,
      geos.frostVeinsGlow,
      geos.iceHaloSolid,
      geos.iceHaloGlow,
      geos.iceWardVeil,
    );
    const rig = instantiateGlacialVanguardRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateGlacialVanguardRig(rig, 0, defaultHonored, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, honoredFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeHonored =
          typeof honoredFactor === 'number' && Number.isFinite(honoredFactor)
            ? clamp(honoredFactor, 0, 1)
            : defaultHonored;
        lastTime = safeTime;
        animateGlacialVanguardRig(rig, safeTime, safeHonored, 0);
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

  if (resolvedKind === 'tempest_valkyrie_obelisk') {
    const geos = buildTempestValkyrieGeos();
    geometries.push(
      geos.obeliskSolid,
      geos.lightningRunesGlow,
      geos.wingL,
      geos.wingR,
      geos.astrolabeOuter,
      geos.astrolabeInner,
      geos.galeRibbons,
    );
    const rig = instantiateTempestValkyrieRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestValkyrieRig(rig, 0, defaultHonored, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, honoredFactor?: number): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeHonored =
          typeof honoredFactor === 'number' && Number.isFinite(honoredFactor)
            ? clamp(honoredFactor, 0, 1)
            : defaultHonored;
        lastTime = safeTime;
        animateTempestValkyrieRig(rig, safeTime, safeHonored, 0);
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

  // nightlord_requiem_spire
  const geos = buildNightlordRequiemGeos();
  geometries.push(
    geos.spireSolid,
    geos.fissureRunesGlow,
    geos.requiemSwordSolid,
    geos.requiemSwordGlow,
    geos.crescentHalo,
    geos.runeShardsSolid,
    geos.runeShardsGlow,
    geos.violetMist,
  );
  const rig = instantiateNightlordRequiemRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordRequiemRig(rig, 0, defaultHonored, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, honoredFactor?: number): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeHonored =
        typeof honoredFactor === 'number' && Number.isFinite(honoredFactor)
          ? clamp(honoredFactor, 0, 1)
          : defaultHonored;
      lastTime = safeTime;
      animateNightlordRequiemRig(rig, safeTime, safeHonored, 0);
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
// 13. Pooled Zero-Allocation War-Monuments View (`WarMonumentsView`)
// ============================================================================

interface PooledWarMonumentSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  honoredFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  honoredFactor: number;
  root: THREE.Group;
  dawn: DawnPaladinRig;
  glacial: GlacialVanguardRig;
  tempest: TempestValkyrieRig;
  nightlord: NightlordRequiemRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class WarMonumentsView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledWarMonumentSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | WarMonumentsViewOptions | null,
    opts?: WarMonumentsViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: WarMonumentsViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : WAR_MONUMENT_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : WAR_MONUMENT_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'WarMonumentsViewRoot';
    this.group.rotation.order = 'YXZ';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllWarMonumentGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'war_monuments_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `war_monument_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.rotation.order = 'YXZ';
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const dawn = instantiateDawnPaladinRig(
          geoSets.dawn,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const glacial = instantiateGlacialVanguardRig(
          geoSets.glacial,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestValkyrieRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordRequiemRig(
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
          honoredFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          honoredFactor: 0,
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

  private resetSlot(slot: PooledWarMonumentSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.honoredFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.honoredFactor = 0;
    slot.root.visible = false;
    slot.dawn.root.visible = false;
    slot.glacial.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlot(slot: PooledWarMonumentSlot, entry: WarMonumentSlot, kindIdx: number): void {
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
    slot.honoredFlag = Boolean(entry.honored || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.honoredFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.honoredFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.honoredFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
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
    slot.dawn.brazierFlameMat.uniforms.uPhase.value = phase;
    slot.glacial.iceWardVeilMat.uniforms.uPhase.value = phase;
    slot.tempest.galeRibbonMat.uniforms.uPhase.value = phase;
    slot.nightlord.violetMistMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledWarMonumentSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.honoredFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateDawnPaladinRig(slot.dawn, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialVanguardRig(slot.glacial, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestValkyrieRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordRequiemRig(slot.nightlord, time, b, phase);
    }
  }

  place(entry: WarMonumentSlot): boolean {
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

  setMonument(entry: WarMonumentSlot): boolean {
    return this.place(entry);
  }

  removeMonument(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  setMonuments(
    entries: readonly WarMonumentSlot[],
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

  syncMonuments(
    entries: readonly WarMonumentSlot[],
    dt?: number,
    time?: number,
    camPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
  ): void {
    this.setMonuments(entries, dt, time, camPos);
  }

  setHonored(id: string, honored: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.honoredFlag = Boolean(honored);
    if (snap) {
      slot.honoredFactor = slot.honoredFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.honoredFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.honoredFactor !== targetBlend) {
        const diff = targetBlend - slot.honoredFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.honoredFactor = targetBlend;
        } else {
          slot.honoredFactor = clamp(slot.honoredFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getHonoredFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].honoredFactor;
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
