// Sculpted 3D Sanctuary Bridges & Watch-Gatehouses (`SanctuaryBridgesView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental great bridges across PeoplsCraft biomes (bridge crossing along X, broadside
// showcase view from +Z 3/4 angle, strict flush grounding minY = 0.0000):
//   1. Dawn Arch Viaduct (`dawn_arch_viaduct`, Sanctuary River Crossing,
//      span ~6.8m along X, deck width ~2.2m along Z, height ~3.65m, minY = 0.0000):
//      - Twin fluted weathered-limestone river-cutwater pier abutments (`x = +-2.85m`,
//        `y = 0.00..2.10m`) with dark-stone waterline plinths, triangular cutwater prows,
//        fluted pilasters, approach cheek-wings (`x = +-3.40m`), and bronze mooring rings.
//      - Gracefully cambered segmental masonry arch barrel (`x = -2.85..+2.85m`) with 13 proud
//        alternating sculpted voussoir arch-blocks, ornate central gilded-limestone sunburst
//        keystone crests on both faces (`z = +-1.14m`), cambered cobblestone walkway deck, and
//        beveled stone parapets with recessed Gothic balustrade bays.
//      - 4 ornate antique-bronze finial lampposts (`x = +-2.75m, z = +-0.98m`, height 3.65m)
//        cradling faceted amber dawn lanterns (`dawnLanternGlow` + `DAWN_LANTERN_HALO_FRAG`,
//        NormalBlending, `<= 1.76` HDR).
//      - Gently swaying crimson-and-gold sanctuary watch-banners (`bannerPivot`) hanging beneath
//        the central keystone crests.
//   2. Frost Suspension Span (`frost_suspension_span`, Frostpeak Gorge Crossing,
//      span ~7.0m along X, deck width ~2.1m along Z, height ~4.45m, minY = 0.0000):
//      - Twin tapered dark-granite suspension bridge towers (`x = +-2.55m`, `y = 0.00..4.10m`)
//        linked by chamfered overhead stone cross-lintels (clear walkable portal height 2.37m),
//        braced by faceted sapphire-ice buttress fins & riveted forged-iron cable saddles (`y = 3.72m`).
//      - Twin heavy catenary dark-iron main suspension cables (`z = +-0.96m`) sweeping from
//        `y = 3.72m` down to `y = 1.65m` at mid-span and anchoring to grounded backstay blocks
//        (`x = +-3.45m, minY = 0.0000`), plus 9 vertical forged-iron suspender hanger rods per side.
//      - Gently swaying cambered oak-and-froststone walkway deck (`deckSwayPivot` at `y = 1.18m`,
//        cleanly suspended above the gorge, never touching `y = 0`).
//      - Twin forged-iron simmering frost-cyan brazier bowls atop both tower crowns
//        (`x = +-2.55m, y = 4.10..4.45m`, `brazierFlameMesh` + `FROST_BRAZIER_FRAG`,
//        NormalBlending, `<= 1.76` HDR).
//   3. Sky Aether Causeway (`sky_aether_causeway`, Sky Citadel Approach Archway,
//      span ~6.8m along X, deck width ~2.3m along Z, height ~4.35m, minY = 0.0000):
//      - Twin sculpted octagonal alabaster-limestone & brushed-gold celestial portal piers
//        (`x = +-2.55m`, `y = 0.00..4.25m`) linked overhead by soaring split celestial arch ribs
//        and crowned with articulated curved antique-bronze wind-vane wings (`windVanePivotL/R`).
//      - Gracefully arched ivory-alabaster walkway deck (`x = -3.35..+3.35m`) supported by curved
//        underside alabaster keel ribs, open gold-filigree balustrades, and recessed glowing azure
//        guide strips (`<= 1.74` HDR).
//      - 4 flanking levitating aquamarine-and-gold diamond guide-prisms (`aetherPrismsPivot` at
//        `x = +-1.25m, z = +-1.36m, y = 1.98m`, `>= 22cm` clearance outside balustrades).
//      - Sleek midnight-indigo & cyan-gold aerodynamic wind-stream ribbons (`windStreamMesh` +
//        `AETHER_WIND_STREAM_FRAG`, NormalBlending, depthWrite: false, `<= 1.76` HDR).
//   4. Abyssal Chain Drawbridge (`abyssal_chain_drawbridge`, Hollow Threshold Chasm Gatehouse,
//      span ~6.6m along X, width ~3.1m along Z, height ~4.40m, minY = 0.0000):
//      - Twin battered octagonal volcanic-basalt watch-gatehouse towers (`x = -2.25m, z = +-1.22m`,
//        `y = 0.00..4.35m`) bound by gilded abyssal rune-bands (`<= 1.76` HDR) and bridged at
//        `y = 2.68..3.98m` by a crenellated basalt parapet arch with 7 spiked iron portcullis teeth.
//      - Far-side beveled basalt receiving abutment pier (`x = +2.55m`, `y = 0.00..0.72m`) with
//        forged-iron lock-dogs and basalt bollards.
//      - Heavy articulated iron-shod basalt drawbridge leaf (`drawbridgeLeafPivot` hinged at
//        `x = -1.62m, y = 0.62m`, length `4.05m`, width `1.88m`, thickness `0.20m`) lowering
//        smoothly from raised guard angle (`rotZ = +0.88 rad`) to locked horizontal crossing
//        (`rotZ = 0.00 rad`), staying strictly above `y = 0.44m` across all angles.
//      - Cranking notched iron winch drums (`winchPivotL/R`) and dynamically aimed taut braided
//        iron hoist chains (`hoistChainPivotL/R`) tracking the leaf's hoist rings at every angle.
//      - Twin wrought-iron spiked dark-violet abyssal ward lanterns (`wardLanternGlow` +
//        `ABYSSAL_WARD_FRAG`, NormalBlending, `<= 1.78` HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed & swept geometry (zero raw cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`SANCTUARY_BRIDGE_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`, uniforms.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) across ALL solid bridge
//     decks, arches, towers, drawbridge leaves, and stonework caps.
//   - Zero per-frame heap allocations inside `setBridge`, `removeBridge`, `syncBridges`,
//     `setBridgeActive`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type SanctuaryBridgeKind =
  | 'dawn_arch_viaduct'
  | 'frost_suspension_span'
  | 'sky_aether_causeway'
  | 'abyssal_chain_drawbridge';

export const SANCTUARY_BRIDGE_MAX_HDR = 1.8;
export const SANCTUARY_BRIDGE_PROXIMITY_RADIUS = 14.0;
export const SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE = 8;
export const SANCTUARY_BRIDGE_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const SANCTUARY_BRIDGE_MAX_VERT_COLOR = 0.9;

export const SANCTUARY_BRIDGE_KINDS: readonly SanctuaryBridgeKind[] = [
  'dawn_arch_viaduct',
  'frost_suspension_span',
  'sky_aether_causeway',
  'abyssal_chain_drawbridge',
] as const;

export interface SanctuaryBridgeSpec {
  readonly kind: SanctuaryBridgeKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly spanLength: number;
  readonly deckWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const SANCTUARY_BRIDGE_SPECS: Readonly<Record<SanctuaryBridgeKind, SanctuaryBridgeSpec>> = {
  dawn_arch_viaduct: {
    kind: 'dawn_arch_viaduct',
    label: 'Dawn Arch Viaduct',
    roleTheme: 'Sanctuary River Crossing',
    spanLength: 6.8,
    deckWidth: 2.2,
    approxHeight: 3.65,
    accentHex: 0xf4b94b,
  },
  frost_suspension_span: {
    kind: 'frost_suspension_span',
    label: 'Frost Suspension Span',
    roleTheme: 'Frostpeak Gorge Crossing',
    spanLength: 7.0,
    deckWidth: 2.1,
    approxHeight: 4.45,
    accentHex: 0x5ce0ff,
  },
  sky_aether_causeway: {
    kind: 'sky_aether_causeway',
    label: 'Sky Aether Causeway',
    roleTheme: 'Sky Citadel Approach Archway',
    spanLength: 6.8,
    deckWidth: 2.3,
    approxHeight: 4.35,
    accentHex: 0x58c8ff,
  },
  abyssal_chain_drawbridge: {
    kind: 'abyssal_chain_drawbridge',
    label: 'Abyssal Chain Drawbridge',
    roleTheme: 'Hollow Threshold Chasm Gatehouse',
    spanLength: 6.6,
    deckWidth: 2.3,
    approxHeight: 4.4,
    accentHex: 0xc24eff,
  },
};

export interface SanctuaryBridgeSlot {
  id: string;
  kind: SanctuaryBridgeKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  active?: boolean;
  open?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface SanctuaryBridgesViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface SanctuaryBridgeModelHandle {
  readonly group: THREE.Group;
  readonly kind: SanctuaryBridgeKind;
  update(dt: number, time: number, activeBlend?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < SANCTUARY_BRIDGE_TOP_CAP_MAX_LINEAR_LUMA (0.65)
const DAWN_MAX_HDR = 1.76;
const FROST_MAX_HDR = 1.76;
const SKY_STRIP_MAX_HDR = 1.74;
const SKY_STREAM_MAX_HDR = 1.76;
const ABYSSAL_RUNE_MAX_HDR = 1.76;
const ABYSSAL_WARD_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'dawn_arch_viaduct':
      return 0;
    case 'frost_suspension_span':
      return 1;
    case 'sky_aether_causeway':
      return 2;
    case 'abyssal_chain_drawbridge':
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
  maxVal = SANCTUARY_BRIDGE_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, SANCTUARY_BRIDGE_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Sanctuary Bridges Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Dawn Arch Viaduct (Weathered Limestone, River Waterline Stone, Cobble, Antique Bronze & Crimson)
  limestoneLight: { base: [0.64, 0.59, 0.5], rim: [0.8, 0.75, 0.65], ao: 0.28, spec: 0.18, rimStr: 0.36 },
  limestoneMid: { base: [0.52, 0.47, 0.4], rim: [0.72, 0.66, 0.56], ao: 0.32, spec: 0.18, rimStr: 0.38 },
  limestoneShadow: { base: [0.38, 0.35, 0.31], rim: [0.58, 0.54, 0.48], ao: 0.36, spec: 0.16, rimStr: 0.38 },
  waterlineStone: { base: [0.24, 0.26, 0.25], rim: [0.42, 0.46, 0.44], ao: 0.38, spec: 0.2, rimStr: 0.38 },
  cobbleWarm: { base: [0.45, 0.4, 0.34], rim: [0.66, 0.6, 0.52], ao: 0.32, spec: 0.16, rimStr: 0.34 },
  cobbleAccent: { base: [0.55, 0.48, 0.38], rim: [0.74, 0.66, 0.54], ao: 0.3, spec: 0.18, rimStr: 0.36 },
  antiqueBronze: { base: [0.46, 0.34, 0.17], rim: [0.74, 0.58, 0.3], ao: 0.26, spec: 0.48, rimStr: 0.46 },
  sunburstGold: { base: [0.76, 0.58, 0.2], rim: [0.89, 0.74, 0.38], ao: 0.2, spec: 0.54, rimStr: 0.46 },
  crimsonBanner: { base: [0.48, 0.11, 0.13], rim: [0.76, 0.32, 0.24], ao: 0.34, spec: 0.14, rimStr: 0.44 },

  // 2. Frost Suspension Span (Dark Alpine Granite, Sapphire Ice, Forged Iron, Frost Oak & Froststone)
  darkGranite: { base: [0.25, 0.29, 0.35], rim: [0.48, 0.55, 0.66], ao: 0.36, spec: 0.2, rimStr: 0.42 },
  graniteMid: { base: [0.34, 0.39, 0.46], rim: [0.58, 0.65, 0.76], ao: 0.32, spec: 0.22, rimStr: 0.42 },
  graniteLight: { base: [0.46, 0.51, 0.58], rim: [0.68, 0.75, 0.84], ao: 0.3, spec: 0.22, rimStr: 0.4 },
  sapphireIce: { base: [0.14, 0.38, 0.68], rim: [0.46, 0.78, 0.94], ao: 0.24, spec: 0.54, rimStr: 0.54 },
  froststoneSlab: { base: [0.52, 0.58, 0.66], rim: [0.74, 0.82, 0.9], ao: 0.28, spec: 0.24, rimStr: 0.4 },
  frostOak: { base: [0.34, 0.24, 0.17], rim: [0.56, 0.44, 0.34], ao: 0.34, spec: 0.18, rimStr: 0.38 },
  forgedIron: { base: [0.18, 0.21, 0.26], rim: [0.44, 0.51, 0.62], ao: 0.32, spec: 0.48, rimStr: 0.48 },
  ironCable: { base: [0.22, 0.26, 0.32], rim: [0.52, 0.6, 0.72], ao: 0.28, spec: 0.52, rimStr: 0.48 },

  // 3. Sky Aether Causeway (Alabaster Limestone, Brushed Celestial Gold, Bronze Vanes & Aquamarine)
  alabasterLight: { base: [0.65, 0.66, 0.7], rim: [0.82, 0.84, 0.89], ao: 0.26, spec: 0.24, rimStr: 0.36 },
  alabasterMid: { base: [0.53, 0.55, 0.62], rim: [0.74, 0.77, 0.85], ao: 0.3, spec: 0.24, rimStr: 0.38 },
  alabasterShadow: { base: [0.39, 0.42, 0.5], rim: [0.62, 0.67, 0.78], ao: 0.34, spec: 0.22, rimStr: 0.4 },
  celestialGold: { base: [0.76, 0.6, 0.24], rim: [0.9, 0.78, 0.42], ao: 0.2, spec: 0.56, rimStr: 0.46 },
  skyBronze: { base: [0.54, 0.4, 0.2], rim: [0.78, 0.64, 0.36], ao: 0.26, spec: 0.5, rimStr: 0.46 },
  indigoFiligree: { base: [0.16, 0.2, 0.36], rim: [0.42, 0.54, 0.82], ao: 0.32, spec: 0.44, rimStr: 0.5 },
  aetherPrism: { base: [0.18, 0.54, 0.72], rim: [0.52, 0.86, 0.94], ao: 0.2, spec: 0.58, rimStr: 0.54 },

  // 4. Abyssal Chain Drawbridge (Volcanic Basalt, Blackened Gatehouse Iron, Abyssal Gold & Obsidian)
  volcanicBasalt: { base: [0.15, 0.14, 0.19], rim: [0.38, 0.33, 0.48], ao: 0.34, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.22, 0.2, 0.26], rim: [0.46, 0.41, 0.56], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  basaltBevel: { base: [0.29, 0.26, 0.34], rim: [0.54, 0.48, 0.64], ao: 0.3, spec: 0.26, rimStr: 0.46 },
  blackIron: { base: [0.14, 0.14, 0.18], rim: [0.42, 0.4, 0.52], ao: 0.32, spec: 0.5, rimStr: 0.5 },
  chainIron: { base: [0.2, 0.19, 0.24], rim: [0.5, 0.48, 0.6], ao: 0.28, spec: 0.54, rimStr: 0.52 },
  abyssalGold: { base: [0.64, 0.47, 0.18], rim: [0.84, 0.66, 0.34], ao: 0.24, spec: 0.52, rimStr: 0.46 },
  obsidianTrim: { base: [0.1, 0.08, 0.15], rim: [0.44, 0.28, 0.64], ao: 0.32, spec: 0.52, rimStr: 0.54 },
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR) : 0;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR);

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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, SANCTUARY_BRIDGE_MAX_VERT_COLOR);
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
 * Sweeps a beveled octagonal beam/rib/deck cross-section along any 3D polyline.
 * Axis convention: `n = cross(t, refAxis)`, `b = cross(t, n)`; `halfWidths` spans `n`,
 * `halfThicknesses` spans `b`. For horizontal bridge decks, arches, and drawbridge leaves
 * swept along X (`t` in X-Y plane), pass `refAxis: [0, 1, 0]` so `n` spans horizontal Z
 * (deck width) and `b` spans vertical/normal deck thickness.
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
 * Faceted beveled torus ring in XZ plane (mooring rings, astrolabe collars, chain links).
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
 * Faceted bipyramid crystal, lantern gem core, or finial shard.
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
 * Sculpted gently curved heraldic pennant hanging downward from `y = 0` (top rod) to `y = -height`
 * with forked/pointed heraldic tail and subtle pleated folds.
 */
function buildRawHangingPennant(
  width: number,
  height: number,
  thickness: number,
  segX = 6,
  segY = 8,
  waveAmp = 0.012,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const stride = segX + 1;
  const halfT = thickness * 0.5;

  for (let side = 0; side < 2; side++) {
    const zSign = side === 0 ? 1 : -1;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY; // 0 = top rod (y=0) -> 1 = bottom tip (y=-height)
      const widthScale = v < 0.72 ? lerp(1.0, 0.92, v / 0.72) : lerp(0.92, 0.08, (v - 0.72) / 0.28);
      const y = -v * height;
      const swayZ = Math.sin(v * Math.PI * 1.1) * 0.018;
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const x = (u - 0.5) * width * widthScale;
        const pleat = Math.sin(u * Math.PI * 3) * waveAmp * v;
        pos.push(x, y, swayZ + pleat + zSign * halfT);
      }
    }
  }

  const backStart = (segY + 1) * stride;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const fA = iy * stride + ix;
      const fB = (iy + 1) * stride + ix;
      idx.push(fA, fB, fA + 1);
      idx.push(fA + 1, fB, fB + 1);

      const bA = backStart + iy * stride + ix;
      const bB = backStart + (iy + 1) * stride + ix;
      idx.push(bA, bA + 1, bB);
      idx.push(bA + 1, bB + 1, bB);
    }
  }

  for (let ix = 0; ix < segX; ix++) {
    // Top edge (iy = 0)
    idx.push(ix, ix + 1, backStart + ix);
    idx.push(ix + 1, backStart + ix + 1, backStart + ix);
    // Bottom edge (iy = segY)
    const botOff = segY * stride;
    idx.push(botOff + ix, backStart + botOff + ix, botOff + ix + 1);
    idx.push(botOff + ix + 1, backStart + botOff + ix, backStart + botOff + ix + 1);
  }
  for (let iy = 0; iy < segY; iy++) {
    const lA = iy * stride;
    const lB = (iy + 1) * stride;
    idx.push(lA, backStart + lA, lB);
    idx.push(lB, backStart + lA, backStart + lB);

    const rA = iy * stride + segX;
    const rB = (iy + 1) * stride + segX;
    idx.push(rA, rB, backStart + rA);
    idx.push(rB, backStart + rB, backStart + rA);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Faceted UV-mapped open ellipsoidal shell (used for dawn lantern halos and abyssal ward auras).
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvEllipsoidShell(
  rx: number,
  ry: number,
  rz: number,
  latSegs = 10,
  lonSegs = 14,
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

const SANCTUARY_BRIDGE_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Dawn Arch Viaduct: Warm Golden Lantern Halo (`<= 1.76` HDR, NormalBlending)
const DAWN_LANTERN_HALO_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.2 + uPhase;

  float ndv = clamp(abs(normalize(vViewNormal).z), 0.0, 1.0);
  float glowFalloff = pow(ndv, 1.55) * 0.72 + pow(1.0 - ndv, 2.2) * 0.28;
  float polarEnv = sin(v * 3.14159265);
  float flicker = 0.88 + 0.12 * sin(t * 2.7 + v * 5.0) * cos(t * 1.9);

  float energy = glowFalloff * polarEnv * flicker * (0.34 + 0.66 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uRimColor, uCoreColor, clamp(ndv * 0.85, 0.0, 1.0)) * (0.62 + 0.38 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.20 + 0.28 * k), 0.0, 0.48);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2. Frost Suspension Span: Ragged Multi-Tongue Arctic-Cyan Cryo-Flames (`<= 1.76` HDR)
const FROST_BRAZIER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uCoreColor;
uniform vec3 uTipColor;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0); // 0 = base bowl -> 1 = rising flame tip
  float t = uTime * 3.4 + uPhase;

  float crossEnv = sin(u * 3.14159265);
  float waveA = sin(u * 12.5663 + v * 6.0 - t * 2.4) * 0.16;
  float waveB = cos(u * 18.8495 - v * 9.0 + t * 1.7) * 0.10;
  float raggedTip = 1.0 - smoothstep(0.42 + waveA + waveB, 0.96, v);
  float baseFade = smoothstep(0.0, 0.14, v);
  float tongue = pow(clamp(crossEnv + 0.22 * sin(v * 14.0 - t * 3.2), 0.0, 1.0), 1.45);

  float energy = baseFade * raggedTip * tongue * (0.36 + 0.64 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uCoreColor, uTipColor, smoothstep(0.18, 0.82, v)) * (0.68 + 0.34 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.38 + 0.34 * k), 0.0, 0.72);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Sky Aether Causeway: Sleek Midnight-Indigo & Cyan-Gold Slipstream Ribbons (`<= 1.76` HDR)
const AETHER_WIND_STREAM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uIndigoCore;
uniform vec3 uCyanRim;
uniform vec3 uGoldThread;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0); // cross-ribbon width
  float v = clamp(vUv.y, 0.0, 1.0); // longitudinal arch span
  float t = uTime * 2.3 + uPhase;

  float endEnv = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.86, 1.0, v));
  float crossCenter = abs(u - 0.5) * 2.0;
  float shear = sin(v * 9.0 - t * 2.1) * 0.14;
  float lane = clamp(abs((u - 0.5) * 2.0 + shear), 0.0, 1.0);

  float coreBand = exp(-lane * lane * 5.2);
  float cyanEdge = pow(clamp(1.0 - abs(lane - 0.48) * 3.4, 0.0, 1.0), 2.0);
  float goldLine = pow(clamp(1.0 - abs(lane - 0.68) * 5.2, 0.0, 1.0), 2.4);
  float flowPulse = 0.62 + 0.38 * sin(v * 16.0 - t * 3.1);

  float shape = clamp(coreBand * 0.68 + cyanEdge * 0.92 + goldLine * 0.85, 0.0, 1.0);
  float energy = endEnv * (1.0 - smoothstep(0.82, 1.0, crossCenter)) * shape * flowPulse * (0.28 + 0.72 * k);
  if (energy < 0.02) discard;

  vec3 col = uIndigoCore * coreBand + uCyanRim * cyanEdge * (0.64 + 0.36 * k)
    + uGoldThread * goldLine * (0.66 + 0.34 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.26 + 0.34 * k), 0.0, 0.58);
  gl_FragColor = vec4(col, alpha);
}
`;

// 4. Abyssal Chain Drawbridge: Restrained Dark-Violet Abyssal Ward Aura (`<= 1.78` HDR)
const ABYSSAL_WARD_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uDarkCore;
uniform vec3 uVioletRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.0 + uPhase;

  float ndv = clamp(abs(normalize(vViewNormal).z), 0.0, 1.0);
  float rimFactor = pow(1.0 - ndv, 1.55) * 0.78 + pow(ndv, 2.4) * 0.22;
  float polarEnv = sin(v * 3.14159265);
  float wisp = 0.68 + 0.32 * sin(u * 12.566 + sin(v * 7.0 - t * 1.8) * 1.4 - t * 1.6);

  float energy = rimFactor * polarEnv * wisp * (0.34 + 0.66 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uDarkCore, uVioletRim, clamp(rimFactor * wisp * 1.15, 0.0, 1.0)) * (0.62 + 0.38 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.26 + 0.30 * k), 0.0, 0.54);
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, SANCTUARY_BRIDGE_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Bridge 1: Dawn Arch Viaduct (`dawn_arch_viaduct`)
// ============================================================================

interface DawnViaductGeos {
  viaductBase: THREE.BufferGeometry;
  lanternGlow: THREE.BufferGeometry;
  lanternHalo: THREE.BufferGeometry;
  watchBanner: THREE.BufferGeometry;
}

interface DawnViaductRig {
  root: THREE.Group;
  bannerPivot: THREE.Group;
  lanternGlowMat: THREE.MeshBasicMaterial;
  lanternHaloMat: THREE.ShaderMaterial;
}

function dawnArchY(x: number): number {
  const u = clamp(x / 2.65, -1, 1);
  return 0.72 + 1.18 * (1 - u * u);
}

function dawnDeckY(x: number): number {
  const u = clamp(x / 3.4, -1, 1);
  return 1.66 + 0.56 * (1 - u * u);
}

function buildDawnViaductGeos(): DawnViaductGeos {
  const baseParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const haloParts: THREE.BufferGeometry[] = [];

  // 1) Twin Fluted Ashlar Pier Abutments (`x = +-2.85m`, `y = 0.00..2.10m`, flush minY = 0)
  for (let side = -1; side <= 1; side += 2) {
    const px = side * 2.85;

    // Dark-stone waterline footing plinth (flush at y = 0.0000)
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(1.36, 0.38, 2.62, 0.06, { topTaperX: 0.94, topTaperZ: 0.95 }),
      TONE.waterlineStone,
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

    // Sculpted river-cutwater triangular prows on +Z and -Z (flush at y = 0.0000)
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: 0.0, rx: 0.44, rz: 0.44 },
            { y: 0.36, rx: 0.42, rz: 0.42 },
            { y: 1.56, rx: 0.34, rz: 0.34 },
            { y: 1.88, rx: 0.04, rz: 0.04 },
          ],
          3,
          { angleOffset: zSign > 0 ? 0 : Math.PI },
        ),
        TONE.limestoneMid,
        px,
        0,
        zSign * 1.24,
        0,
        0,
        0,
        1,
        1,
        1,
        true,
      );
      // Dark waterline collar around cutwater
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: 0.0, rx: 0.48, rz: 0.48 },
            { y: 0.38, rx: 0.45, rz: 0.45 },
          ],
          3,
          { angleOffset: zSign > 0 ? 0 : Math.PI },
        ),
        TONE.waterlineStone,
        px,
        0,
        zSign * 1.24,
        0,
        0,
        0,
        1,
        1,
        1,
        true,
      );
      // Bronze mooring ring & escutcheon boss on cutwater face
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: -0.04, rx: 0.085 },
            { y: 0.03, rx: 0.06 },
          ],
          8,
        ),
        TONE.antiqueBronze,
        px,
        0.82,
        zSign * 1.54,
        zSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        0,
        0,
      );
      placeTonePart(
        baseParts,
        buildRawFacetedRing(0.11, 0.022, 6, 12),
        TONE.antiqueBronze,
        px,
        0.72,
        zSign * 1.58,
        Math.PI * 0.5,
        0,
        0,
      );
    }

    // Main stepped ashlar pier shaft (`y = 0.34..1.90m`)
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(1.16, 1.56, 2.38, 0.055, { topTaperX: 0.96, topTaperZ: 0.97 }),
      TONE.limestoneMid,
      px,
      0.34,
      0,
    );
    // Horizontal rustication belt courses on pier
    for (let c = 0; c < 3; c++) {
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(1.22, 0.09, 2.44, 0.02),
        TONE.limestoneLight,
        px,
        0.64 + c * 0.44,
        0,
      );
    }
    // Molded pier capital cornice (`y = 1.84..2.08m`)
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(1.3, 0.24, 2.52, 0.045, { bottomTaperX: 0.9, bottomTaperZ: 0.92 }),
      TONE.limestoneLight,
      px,
      1.84,
      0,
    );

    // Fluted vertical pilasters on front & back pier faces (`z = +-1.16m`)
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      for (let ox = -0.36; ox <= 0.37; ox += 0.72) {
        placeTonePart(
          baseParts,
          buildRawTurnedLoft(
            [
              { y: 0.36, rx: 0.11, fluteAmp: 0.0 },
              { y: 0.46, rx: 0.09, fluteAmp: 0.07 },
              { y: 1.74, rx: 0.088, fluteAmp: 0.07 },
              { y: 1.88, rx: 0.115, fluteAmp: 0.0 },
            ],
            12,
            { fluteLobes: 6 },
          ),
          TONE.limestoneLight,
          px + ox,
          0,
          zSign * 1.15,
        );
      }
    }

    // Grounded approach abutment wings extending out to `x = +-3.40m` (flush minY = 0)
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.56, 1.66, 2.28, 0.045, { topTaperX: 0.96, topTaperZ: 0.96 }),
      TONE.limestoneShadow,
      side * 3.16,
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
      baseParts,
      buildRawChamferedBlock(0.62, 0.34, 2.42, 0.04),
      TONE.waterlineStone,
      side * 3.16,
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

  // 2) Gracefully Cambered Segmental Masonry Arch Barrel (`x = -2.65..+2.65m`)
  const archPts: [number, number, number][] = [];
  const archHW: number[] = [];
  const archHT: number[] = [];
  const archSteps = 20;
  for (let i = 0; i <= archSteps; i++) {
    const t = i / archSteps;
    const x = lerp(-2.65, 2.65, t);
    archPts.push([x, dawnArchY(x), 0]);
    archHW.push(1.06);
    archHT.push(0.14);
  }
  placeTonePart(
    baseParts,
    buildRawSweptRib(archPts, archHW, archHT, { refAxis: [0, 1, 0], bevelRatio: 0.2 }),
    TONE.limestoneShadow,
  );

  // 13 proud alternating sculpted voussoir arch-blocks along both broadside faces (`z = +-1.08m`)
  const voussoirCount = 13;
  for (let i = 0; i < voussoirCount; i++) {
    const t = (i + 0.5) / voussoirCount;
    const x = lerp(-2.45, 2.45, t);
    const y = dawnArchY(x);
    const dyDx = (-2 * 1.18 * x) / (2.65 * 2.65);
    const angle = Math.atan2(dyDx, 1);
    const isCenter = i === Math.floor(voussoirCount / 2);
    const isLong = i % 2 === 0;
    const vHeight = isCenter ? 0.42 : isLong ? 0.32 : 0.25;
    const vWidth = isCenter ? 0.34 : 0.3;
    const vDepth = isCenter ? 0.22 : isLong ? 0.16 : 0.13;

    for (let zSign = -1; zSign <= 1; zSign += 2) {
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(vWidth, vHeight, vDepth, 0.025, {
          bottomTaperX: 0.8,
          topTaperX: 1.08,
        }),
        isCenter ? TONE.limestoneLight : isLong ? TONE.limestoneLight : TONE.limestoneMid,
        x,
        y - 0.06,
        zSign * 1.08,
        0,
        0,
        angle,
      );
    }
  }

  // Central carved gilded-limestone sunburst keystone crest on both faces (`z = +-1.17m`)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    // Medallion disc
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: -0.04, rx: 0.17 },
          { y: 0.02, rx: 0.15 },
          { y: 0.055, rx: 0.1 },
        ],
        12,
      ),
      TONE.sunburstGold,
      0,
      2.03,
      zSign * 1.17,
      zSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      0,
      0,
    );
    // 7 fanned sunburst rays radiating around keystone crest
    for (let r = 0; r < 7; r++) {
      const ang = lerp(-1.18, 1.18, r / 6);
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: 0.0, rx: 0.026, rz: 0.016 },
            { y: 0.16, rx: 0.018, rz: 0.014 },
            { y: 0.26, rx: 0.004, rz: 0.004 },
          ],
          4,
        ),
        TONE.sunburstGold,
        Math.sin(ang) * 0.13,
        2.03 + Math.cos(ang) * 0.13,
        zSign * 1.18,
        0,
        0,
        -ang,
      );
    }
  }

  // Spandrel masonry walls filling between arch barrel & cambered deck (`x = +-0.55..+-2.35m`)
  for (let side = -1; side <= 1; side += 2) {
    const spandrelXs = [0.65, 1.12, 1.58, 2.02, 2.38];
    for (let i = 0; i < spandrelXs.length; i++) {
      const sx = side * spandrelXs[i];
      const botY = dawnArchY(sx) + 0.04;
      const topY = dawnDeckY(sx) - 0.06;
      const h = Math.max(0.14, topY - botY);
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(0.48, h, 2.04, 0.024),
        i % 2 === 0 ? TONE.limestoneMid : TONE.limestoneShadow,
        sx,
        botY,
        0,
      );
    }
    // Decorative recessed bronze spandrel roundels
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      placeTonePart(
        baseParts,
        buildRawFacetedRing(0.17, 0.028, 6, 14),
        TONE.antiqueBronze,
        side * 1.72,
        1.64,
        zSign * 1.04,
        Math.PI * 0.5,
        0,
        0,
      );
    }
  }

  // 3) Cambered Cobblestone Walkway Deck (`x = -3.40..+3.40m`, `refAxis: [0, 1, 0]`)
  const deckPts: [number, number, number][] = [];
  const deckHW: number[] = [];
  const deckHT: number[] = [];
  const deckSteps = 22;
  for (let i = 0; i <= deckSteps; i++) {
    const t = i / deckSteps;
    const x = lerp(-3.4, 3.4, t);
    deckPts.push([x, dawnDeckY(x), 0]);
    deckHW.push(1.12);
    deckHT.push(0.12);
  }
  placeTonePart(
    baseParts,
    buildRawSweptRib(deckPts, deckHW, deckHT, { refAxis: [0, 1, 0], bevelRatio: 0.24 }),
    TONE.cobbleWarm,
  );

  // Raised cobblestone paving bands across walkway crown
  for (let i = 0; i < 19; i++) {
    const x = lerp(-3.1, 3.1, i / 18);
    const y = dawnDeckY(x) + 0.11;
    const dyDx = (-2 * 0.56 * x) / (3.4 * 3.4);
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.24, 0.032, 1.76, 0.01),
      i % 2 === 0 ? TONE.cobbleAccent : TONE.cobbleWarm,
      x,
      y,
      0,
      0,
      0,
      Math.atan2(dyDx, 1),
    );
  }

  // Twin Beveled Stone Parapets with Gothic Balustrade Bays (`z = +-1.02m`)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    const zRail = zSign * 1.02;
    const curbPts: [number, number, number][] = [];
    const copePts: [number, number, number][] = [];
    const railHW: number[] = [];
    const railHT: number[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const x = lerp(-3.36, 3.36, t);
      const yBase = dawnDeckY(x) + 0.14;
      curbPts.push([x, yBase + 0.06, zRail]);
      copePts.push([x, yBase + 0.58, zRail]);
      railHW.push(0.11);
      railHT.push(0.065);
    }
    placeTonePart(
      baseParts,
      buildRawSweptRib(curbPts, railHW, railHT, { refAxis: [0, 1, 0], bevelRatio: 0.28 }),
      TONE.limestoneMid,
    );
    placeTonePart(
      baseParts,
      buildRawSweptRib(copePts, railHW, railHT, { refAxis: [0, 1, 0], bevelRatio: 0.3 }),
      TONE.limestoneLight,
    );

    // Sculpted stone balusters & Gothic mullion arches along parapet
    const balusterCount = 15;
    for (let b = 0; b < balusterCount; b++) {
      const bx = lerp(-3.12, 3.12, b / (balusterCount - 1));
      const by = dawnDeckY(bx) + 0.2;
      const isPierPost = b === 0 || b === 2 || b === 7 || b === 12 || b === 14;
      if (isPierPost) {
        placeTonePart(
          baseParts,
          buildRawChamferedBlock(0.22, 0.58, 0.24, 0.025),
          TONE.limestoneLight,
          bx,
          by - 0.04,
          zRail,
        );
      } else {
        placeTonePart(
          baseParts,
          buildRawTurnedLoft(
            [
              { y: 0.0, rx: 0.062 },
              { y: 0.08, rx: 0.044 },
              { y: 0.24, rx: 0.066 },
              { y: 0.38, rx: 0.042 },
              { y: 0.48, rx: 0.064 },
            ],
            8,
          ),
          TONE.limestoneMid,
          bx,
          by,
          zRail,
        );
      }
    }
  }

  // 4) 4 Ornate Bronze Finial Lampposts & Dawn Lanterns (`x = +-2.75m, z = +-0.98m`, height 3.65m)
  for (let side = -1; side <= 1; side += 2) {
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const lx = side * 2.75;
      const lz = zSign * 0.98;
      const pedY = dawnDeckY(lx) + 0.1;

      // Limestone lamppost plinth pedestal
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(0.36, 0.46, 0.36, 0.035, { topTaperX: 0.88, topTaperZ: 0.88 }),
        TONE.limestoneLight,
        lx,
        pedY,
        lz,
      );

      // Ornate bronze lamppost column shaft (`y = pedY+0.44 .. 3.14m`)
      const basePostY = pedY + 0.44;
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: basePostY, rx: 0.115 },
            { y: basePostY + 0.12, rx: 0.08 },
            { y: basePostY + 0.3, rx: 0.064, fluteAmp: 0.08 },
            { y: 2.86, rx: 0.052, fluteAmp: 0.08 },
            { y: 2.98, rx: 0.082 },
            { y: 3.12, rx: 0.11 },
          ],
          10,
          { fluteLobes: 5 },
        ),
        TONE.antiqueBronze,
        lx,
        0,
        lz,
      );

      // 4 decorative scrolled bronze brackets under lantern cage
      for (let br = 0; br < 4; br++) {
        const ang = (br / 4) * TAU + Math.PI * 0.25;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        placeTonePart(
          baseParts,
          buildRawCurvedTube(
            [
              [lx + ca * 0.05, 2.82, lz + sa * 0.05],
              [lx + ca * 0.16, 2.94, lz + sa * 0.16],
              [lx + ca * 0.13, 3.09, lz + sa * 0.13],
            ],
            0.016,
            6,
          ),
          TONE.antiqueBronze,
        );
      }

      // Openwork hexagonal lantern frame struts (`y = 3.12..3.46m`)
      for (let st = 0; st < 6; st++) {
        const ang = (st / 6) * TAU;
        placeTonePart(
          baseParts,
          buildRawCurvedTube(
            [
              [lx + Math.cos(ang) * 0.1, 3.12, lz + Math.sin(ang) * 0.1],
              [lx + Math.cos(ang) * 0.135, 3.44, lz + Math.sin(ang) * 0.135],
            ],
            0.012,
            6,
          ),
          TONE.antiqueBronze,
        );
      }

      // Flared bronze lantern pagoda roof cap & finial spire (`y = 3.44..3.65m`)
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: 3.43, rx: 0.165 },
            { y: 3.51, rx: 0.11 },
            { y: 3.57, rx: 0.045 },
            { y: 3.65, rx: 0.006 },
          ],
          6,
        ),
        TONE.sunburstGold,
        lx,
        0,
        lz,
      );

      // Faceted amber dawn lantern core (`glowParts`)
      placeLuminousPart(
        glowParts,
        buildRawBipyramid(0.088, 0.088, 0.145, 0.135, 6),
        [0.88, 0.62, 0.24],
        [0.72, 0.44, 0.14],
        lx,
        3.28,
        lz,
      );

      // Soft golden halo shell (`haloParts`)
      const halo = buildUvEllipsoidShell(0.24, 0.26, 0.24, 10, 14);
      transformGeo(halo, lx, 3.28, lz);
      haloParts.push(halo);
    }
  }

  // 5) Twin Hanging Dawn Sanctuary Watch-Banners (`bannerPivot` at `y = 1.88m`, z = +-1.12m)
  const bannerParts: THREE.BufferGeometry[] = [];
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    // Gilded banner crossbar
    placeTonePart(
      bannerParts,
      buildRawTurnedLoft(
        [
          { y: -0.26, rx: 0.018 },
          { y: 0.26, rx: 0.018 },
        ],
        8,
      ),
      TONE.sunburstGold,
      0,
      0,
      zSign * 1.12,
      0,
      0,
      Math.PI * 0.5,
    );
    // Crimson cloth pennant hanging downward (`local y = 0..-0.62m`, world `y = 1.88..1.26m`)
    placeTonePart(
      bannerParts,
      buildRawHangingPennant(0.42, 0.62, 0.022, 6, 8, 0.012),
      TONE.crimsonBanner,
      0,
      -0.01,
      zSign * 1.12,
    );
    // Gold heraldic sun-stripe trim
    placeTonePart(
      bannerParts,
      buildRawChamferedBlock(0.1, 0.24, 0.032, 0.008),
      TONE.sunburstGold,
      0,
      -0.38,
      zSign * 1.12,
    );
  }

  return {
    viaductBase: mergeSculptedGeos(baseParts, true, true),
    lanternGlow: mergeSculptedGeos(glowParts, true, false),
    lanternHalo: mergeUvEffectGeos(haloParts),
    watchBanner: mergeSculptedGeos(bannerParts, true, false),
  };
}

function instantiateDawnViaductRig(
  geos: DawnViaductGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): DawnViaductRig {
  const root = new THREE.Group();
  root.name = `${prefix}_dawn_arch_viaduct_root`;

  const baseMesh = new THREE.Mesh(geos.viaductBase, solidMat);
  baseMesh.name = `${prefix}_dawn_viaduct_masonry_mesh`;
  root.add(baseMesh);

  const lanternGlowMat = createLuminousMat(
    `${prefix}_dawn_lantern_glow_mat`,
    1.72,
    1.36,
    0.72,
    DAWN_MAX_HDR,
    matsOut,
  );
  const lanternGlowMesh = new THREE.Mesh(geos.lanternGlow, lanternGlowMat);
  lanternGlowMesh.name = `${prefix}_dawn_lantern_glow_mesh`;
  root.add(lanternGlowMesh);

  const lanternHaloMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRIDGE_UV_NORMAL_VERT,
    fragmentShader: DAWN_LANTERN_HALO_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uActive: { value: 0 },
      uCoreColor: { value: makeClampedColor(1.74, 1.4, 0.78, DAWN_MAX_HDR) },
      uRimColor: { value: makeClampedColor(1.52, 0.94, 0.32, DAWN_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  lanternHaloMat.name = `${prefix}_dawn_lantern_halo_mat`;
  matsOut.push(lanternHaloMat);

  const lanternHaloMesh = new THREE.Mesh(geos.lanternHalo, lanternHaloMat);
  lanternHaloMesh.name = `${prefix}_dawn_lantern_halo_mesh`;
  root.add(lanternHaloMesh);

  const bannerPivot = new THREE.Group();
  bannerPivot.name = `${prefix}_dawn_banner_pivot`;
  bannerPivot.position.set(0, 1.88, 0);
  const bannerMesh = new THREE.Mesh(geos.watchBanner, solidMat);
  bannerMesh.name = `${prefix}_dawn_watch_banner_mesh`;
  bannerPivot.add(bannerMesh);
  root.add(bannerPivot);

  return {
    root,
    bannerPivot,
    lanternGlowMat,
    lanternHaloMat,
  };
}

function animateDawnViaductRig(
  rig: DawnViaductRig,
  time: number,
  bridgeFactor: number,
  phase: number,
): void {
  const k = clamp(bridgeFactor, 0, 1);
  const t = time + phase;

  // Subtle river-breeze watch-banner sway under keystone crest
  const windAmp = lerp(0.055, 0.13, k);
  rig.bannerPivot.rotation.x = Math.sin(t * 1.9) * windAmp + Math.sin(t * 3.3) * windAmp * 0.25;
  rig.bannerPivot.rotation.z = Math.cos(t * 1.45) * windAmp * 0.45;

  // Warm dawn lantern brightness & golden halo pulse
  const pulse = 0.92 + 0.08 * Math.sin(t * 2.8);
  const hdrScale = lerp(0.68, 1.0, k) * pulse;
  setClampedRGB(
    rig.lanternGlowMat.color,
    1.72 * hdrScale,
    1.36 * hdrScale,
    0.72 * hdrScale,
    DAWN_MAX_HDR,
  );
  rig.lanternHaloMat.uniforms.uTime.value = time;
  rig.lanternHaloMat.uniforms.uActive.value = k;
}

// ============================================================================
// 9. Bridge 2: Frost Suspension Span (`frost_suspension_span`)
// ============================================================================

interface FrostSuspensionGeos {
  towersAndCables: THREE.BufferGeometry;
  swayingDeck: THREE.BufferGeometry;
  brazierCores: THREE.BufferGeometry;
  brazierFlames: THREE.BufferGeometry;
}

interface FrostSuspensionRig {
  root: THREE.Group;
  deckSwayPivot: THREE.Group;
  brazierCoreMat: THREE.MeshBasicMaterial;
  brazierFlameMat: THREE.ShaderMaterial;
}

function frostCatenaryY(x: number): number {
  const u = clamp(x / 2.55, -1, 1);
  return 1.65 + (3.72 - 1.65) * u * u;
}

function frostDeckCamberY(x: number): number {
  const u = clamp(x / 2.45, -1, 1);
  return 0.1 * (1 - u * u);
}

function buildFrostFlameShell(cx: number, baseY: number, cz: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const tongues = 4;
  const segU = 4;
  const segV = 8;
  const stride = segU + 1;

  for (let t = 0; t < tongues; t++) {
    const baseVert = pos.length / 3;
    const ang = (t / tongues) * Math.PI + 0.25;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const halfW = 0.17 - (t % 2) * 0.025;
    const height = 0.34 + (t % 2) * 0.06;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const y = baseY + v * height;
      const wScale = Math.sin((1 - v * 0.85) * Math.PI * 0.65) * (1 - v * 0.65);
      const twist = Math.sin(v * Math.PI * 1.4 + t * 1.2) * 0.03;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const off = (u - 0.5) * 2 * halfW * wScale;
        pos.push(cx + ca * off - sa * twist, y, cz + sa * off + ca * twist);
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

function buildFrostSuspensionGeos(): FrostSuspensionGeos {
  const staticParts: THREE.BufferGeometry[] = [];
  const deckParts: THREE.BufferGeometry[] = [];
  const coreParts: THREE.BufferGeometry[] = [];
  const flameParts: THREE.BufferGeometry[] = [];

  // 1) Twin Tapered Dark-Granite Suspension Towers (`x = +-2.55m`, `y = 0.00..4.10m`)
  for (let side = -1; side <= 1; side += 2) {
    const tx = side * 2.55;

    // Grounded approach abutment sill beneath each tower portal (`x = +-2.55..+-3.48m`, flush minY = 0)
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(0.96, 1.14, 2.26, 0.055, { topTaperX: 0.94, topTaperZ: 0.95 }),
      TONE.darkGranite,
      side * 2.98,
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
    // Approach oak-and-froststone landing tread slab (`y = 1.10..1.20m`)
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(0.98, 0.12, 2.02, 0.025),
      TONE.froststoneSlab,
      side * 2.98,
      1.09,
      0,
    );

    // Twin battered dark-granite tower pylon legs (`z = +-1.08m`, clear opening `1.66m`)
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const pz = zSign * 1.08;

      // Grounded footing plinth (flush minY = 0.0000)
      placeTonePart(
        staticParts,
        buildRawChamferedBlock(0.76, 0.44, 0.72, 0.05, { topTaperX: 0.9, topTaperZ: 0.9 }),
        TONE.darkGranite,
        tx,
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

      // Tapered battered pylon shaft (`y = 0.40..3.88m`)
      placeTonePart(
        staticParts,
        buildRawChamferedBlock(0.62, 3.48, 0.56, 0.055, { topTaperX: 0.72, topTaperZ: 0.74 }),
        TONE.graniteMid,
        tx,
        0.4,
        pz,
      );

      // Stepped pylon crown cornice (`y = 3.84..4.08m`)
      placeTonePart(
        staticParts,
        buildRawChamferedBlock(0.56, 0.24, 0.52, 0.04, { bottomTaperX: 0.84, bottomTaperZ: 0.84 }),
        TONE.graniteLight,
        tx,
        3.84,
        pz,
      );

      // Forged-iron tension collar bands around pylon shaft
      const collarYs = [1.26, 2.38, 3.36];
      for (let c = 0; c < collarYs.length; c++) {
        const sc = lerp(0.95, 0.78, c / 2);
        placeTonePart(
          staticParts,
          buildRawChamferedBlock(0.66 * sc, 0.1, 0.6 * sc, 0.02),
          TONE.forgedIron,
          tx,
          collarYs[c],
          pz,
        );
      }

      // Faceted sapphire-ice buttress fins bracing outer flanks (`z = +-1.34m`)
      placeTonePart(
        staticParts,
        buildRawChamferedBlock(0.24, 2.45, 0.34, 0.045, {
          topTaperX: 0.22,
          topTaperZ: 0.16,
          topOffsetZ: -zSign * 0.14,
        }),
        TONE.sapphireIce,
        tx,
        0.34,
        zSign * 1.38,
      );

      // Riveted forged-iron cable saddle atop pylon shoulder (`y = 3.72m`, `z = +-0.96m`)
      placeTonePart(
        staticParts,
        buildRawChamferedBlock(0.56, 0.22, 0.24, 0.03, { topTaperX: 0.8 }),
        TONE.forgedIron,
        tx,
        3.62,
        zSign * 0.96,
      );
      placeTonePart(
        staticParts,
        buildRawTurnedLoft(
          [
            { y: -0.14, rx: 0.12 },
            { y: 0.0, rx: 0.095 },
            { y: 0.14, rx: 0.12 },
          ],
          10,
        ),
        TONE.ironCable,
        tx,
        3.74,
        zSign * 0.96,
        Math.PI * 0.5,
        0,
        0,
      );
    }

    // Chamfered Overhead Stone Cross-Lintel (`y = 3.55..3.98m`, clear portal height 2.37m above deck)
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(0.52, 0.42, 2.28, 0.045, { topTaperX: 0.92 }),
      TONE.graniteMid,
      tx,
      3.55,
      0,
    );
    // Upper stepped lintel crown & central glacial keystone (`y = 3.94..4.10m`)
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(0.62, 0.16, 2.48, 0.035),
      TONE.graniteLight,
      tx,
      3.94,
      0,
    );
    placeTonePart(
      staticParts,
      buildRawChamferedBlock(0.68, 0.52, 0.42, 0.04, { bottomTaperZ: 0.72 }),
      TONE.sapphireIce,
      tx,
      3.48,
      0,
    );

    // 4) Forged-iron simmering frost-cyan brazier bowl atop tower crown (`y = 4.08..4.45m`)
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 4.08, rx: 0.24 },
          { y: 4.13, rx: 0.15 },
          { y: 4.19, rx: 0.28 },
          { y: 4.25, rx: 0.34 },
          { y: 4.27, rx: 0.31 },
          { y: 4.21, rx: 0.24 },
        ],
        12,
      ),
      TONE.forgedIron,
      tx,
      0,
      0,
    );
    // 4 forged-iron brazier prongs
    for (let p = 0; p < 4; p++) {
      const ang = (p / 4) * TAU + Math.PI * 0.25;
      placeTonePart(
        staticParts,
        buildRawCurvedTube(
          [
            [tx + Math.cos(ang) * 0.22, 4.16, Math.sin(ang) * 0.22],
            [tx + Math.cos(ang) * 0.34, 4.26, Math.sin(ang) * 0.34],
            [tx + Math.cos(ang) * 0.3, 4.34, Math.sin(ang) * 0.3],
          ],
          0.018,
          6,
        ),
        TONE.forgedIron,
      );
    }

    // Glowing cryo-coal bed inside brazier (`coreParts`)
    placeLuminousPart(
      coreParts,
      buildRawBipyramid(0.21, 0.21, 0.09, 0.04, 8),
      [0.44, 0.82, 0.9],
      [0.18, 0.56, 0.86],
      tx,
      4.23,
      0,
    );

    // Multi-tongue ragged arctic-cyan cryo-flame shell (`flameParts`, reaches y ~ 4.45m)
    flameParts.push(buildFrostFlameShell(tx, 4.18, 0));

    // Grounded Backstay Cable Anchor Blocks (`x = +-3.45m, z = +-0.96m`, flush minY = 0.0000)
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const az = zSign * 0.96;
      placeTonePart(
        staticParts,
        buildRawChamferedBlock(0.54, 0.54, 0.44, 0.045, { topTaperX: 0.78, topTaperZ: 0.82 }),
        TONE.darkGranite,
        side * 3.45,
        0,
        az,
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
        buildRawFacetedRing(0.11, 0.028, 6, 10),
        TONE.forgedIron,
        side * 3.36,
        0.48,
        az,
        0,
        0,
        Math.PI * 0.5,
      );
    }
  }

  // 2) Catenary Twisted Iron Suspension Cables & 9 Vertical Hanger Rods per side (`z = +-0.96m`)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    const cz = zSign * 0.96;

    // Main catenary span cable (`x = -2.55..+2.55m`, `y = 3.72m -> 1.65m -> 3.72m`)
    const mainCablePts: [number, number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const x = lerp(-2.55, 2.55, i / 24);
      mainCablePts.push([x, frostCatenaryY(x), cz]);
    }
    placeTonePart(staticParts, buildRawCurvedTube(mainCablePts, 0.056, 8), TONE.ironCable);

    // Backstay cables descending from saddles (`x = +-2.55, y = 3.72`) to anchor blocks (`x = +-3.45, y = 0.46`)
    for (let side = -1; side <= 1; side += 2) {
      const backPts: [number, number, number][] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = lerp(side * 2.55, side * 3.45, t);
        const y = lerp(3.72, 0.46, t) - Math.sin(t * Math.PI) * 0.08;
        backPts.push([x, y, cz]);
      }
      placeTonePart(staticParts, buildRawCurvedTube(backPts, 0.052, 8), TONE.ironCable);
    }

    // 9 Vertical Forged-Iron Suspender Hanger Rods per side (`x = -2.0..+2.0m`)
    const hangerCount = 9;
    for (let h = 0; h < hangerCount; h++) {
      const hx = lerp(-2.0, 2.0, h / (hangerCount - 1));
      const topY = frostCatenaryY(hx);
      const botY = 1.18 + frostDeckCamberY(hx);

      // Cable saddle clamp collar
      placeTonePart(
        staticParts,
        buildRawTurnedLoft(
          [
            { y: -0.05, rx: 0.075 },
            { y: 0.05, rx: 0.075 },
          ],
          8,
        ),
        TONE.forgedIron,
        hx,
        topY,
        cz,
        0,
        0,
        Math.PI * 0.5,
      );

      // Vertical hanger rod with forged turnbuckle
      placeTonePart(
        staticParts,
        buildRawCurvedTube(
          [
            [hx, topY - 0.02, cz],
            [hx, botY + 0.04, cz],
          ],
          0.02,
          6,
        ),
        TONE.forgedIron,
      );
      placeTonePart(
        staticParts,
        buildRawTurnedLoft(
          [
            { y: 0.0, rx: 0.038 },
            { y: 0.14, rx: 0.038 },
          ],
          6,
        ),
        TONE.ironCable,
        hx,
        lerp(botY, topY, 0.32),
        cz,
      );
    }
  }

  // 3) Swaying Curved Timber-and-Froststone Suspension Deck (local origin at `y = 1.18m`)
  // Twin forged-iron longitudinal side box-stringers (`refAxis: [0, 1, 0]`)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    const sz = zSign * 0.94;
    const strPts: [number, number, number][] = [];
    const strHW: number[] = [];
    const strHT: number[] = [];
    const guardPts: [number, number, number][] = [];
    const midCablePts: [number, number, number][] = [];
    for (let i = 0; i <= 16; i++) {
      const x = lerp(-2.46, 2.46, i / 16);
      const cy = frostDeckCamberY(x);
      strPts.push([x, cy - 0.04, sz]);
      strHW.push(0.085);
      strHT.push(0.095);
      guardPts.push([x, cy + 0.56, sz]);
      midCablePts.push([x, cy + 0.3, sz]);
    }
    placeTonePart(
      deckParts,
      buildRawSweptRib(strPts, strHW, strHT, { refAxis: [0, 1, 0], bevelRatio: 0.25 }),
      TONE.forgedIron,
    );
    // Side suspension guardrails & mid safety cables
    placeTonePart(deckParts, buildRawCurvedTube(guardPts, 0.026, 6), TONE.ironCable);
    placeTonePart(deckParts, buildRawCurvedTube(midCablePts, 0.016, 6), TONE.forgedIron);

    // 9 forged-iron handrail stanchions along swaying deck
    for (let p = 0; p < 9; p++) {
      const px = lerp(-2.2, 2.2, p / 8);
      const py = frostDeckCamberY(px);
      placeTonePart(
        deckParts,
        buildRawTurnedLoft(
          [
            { y: py - 0.02, rx: 0.036 },
            { y: py + 0.58, rx: 0.026 },
            { y: py + 0.64, rx: 0.04 },
          ],
          6,
        ),
        TONE.forgedIron,
        px,
        0,
        sz,
      );
    }
  }

  // Central curved underside froststone & iron keel spine (local y >= -0.18m -> world y >= 0.96m)
  const keelPts: [number, number, number][] = [];
  const keelHW: number[] = [];
  const keelHT: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const x = lerp(-2.4, 2.4, i / 14);
    keelPts.push([x, frostDeckCamberY(x) - 0.11, 0]);
    keelHW.push(0.24);
    keelHT.push(0.065);
  }
  placeTonePart(
    deckParts,
    buildRawSweptRib(keelPts, keelHW, keelHT, { refAxis: [0, 1, 0], bevelRatio: 0.28 }),
    TONE.darkGranite,
  );

  // 19 individual beveled oak-and-froststone slatted walkway deck planks
  const plankCount = 19;
  for (let i = 0; i < plankCount; i++) {
    const x = lerp(-2.34, 2.34, i / (plankCount - 1));
    const y = frostDeckCamberY(x);
    const dyDx = (-2 * 0.1 * x) / (2.45 * 2.45);
    const isFroststone = i % 3 === 1;
    placeTonePart(
      deckParts,
      buildRawChamferedBlock(0.21, 0.075, 1.88, 0.014),
      isFroststone ? TONE.froststoneSlab : TONE.frostOak,
      x,
      y - 0.02,
      0,
      0,
      0,
      Math.atan2(dyDx, 1),
    );
  }

  return {
    towersAndCables: mergeSculptedGeos(staticParts, true, true),
    swayingDeck: mergeSculptedGeos(deckParts, true, false),
    brazierCores: mergeSculptedGeos(coreParts, true, false),
    brazierFlames: mergeUvEffectGeos(flameParts),
  };
}

function instantiateFrostSuspensionRig(
  geos: FrostSuspensionGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): FrostSuspensionRig {
  const root = new THREE.Group();
  root.name = `${prefix}_frost_suspension_span_root`;

  const staticMesh = new THREE.Mesh(geos.towersAndCables, solidMat);
  staticMesh.name = `${prefix}_frost_towers_cables_mesh`;
  root.add(staticMesh);

  const deckSwayPivot = new THREE.Group();
  deckSwayPivot.name = `${prefix}_frost_deck_sway_pivot`;
  deckSwayPivot.position.set(0, 1.18, 0);
  const deckMesh = new THREE.Mesh(geos.swayingDeck, solidMat);
  deckMesh.name = `${prefix}_frost_swaying_deck_mesh`;
  deckSwayPivot.add(deckMesh);
  root.add(deckSwayPivot);

  const brazierCoreMat = createLuminousMat(
    `${prefix}_frost_brazier_core_mat`,
    0.78,
    1.56,
    1.76,
    FROST_MAX_HDR,
    matsOut,
  );
  const brazierCoreMesh = new THREE.Mesh(geos.brazierCores, brazierCoreMat);
  brazierCoreMesh.name = `${prefix}_frost_brazier_cores_mesh`;
  root.add(brazierCoreMesh);

  const brazierFlameMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRIDGE_UV_NORMAL_VERT,
    fragmentShader: FROST_BRAZIER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uActive: { value: 0 },
      uCoreColor: { value: makeClampedColor(0.84, 1.62, 1.76, FROST_MAX_HDR) },
      uTipColor: { value: makeClampedColor(0.28, 1.12, 1.68, FROST_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  brazierFlameMat.name = `${prefix}_frost_brazier_flame_mat`;
  matsOut.push(brazierFlameMat);

  const brazierFlameMesh = new THREE.Mesh(geos.brazierFlames, brazierFlameMat);
  brazierFlameMesh.name = `${prefix}_frost_brazier_flames_mesh`;
  root.add(brazierFlameMesh);

  return {
    root,
    deckSwayPivot,
    brazierCoreMat,
    brazierFlameMat,
  };
}

function animateFrostSuspensionRig(
  rig: FrostSuspensionRig,
  time: number,
  bridgeFactor: number,
  phase: number,
): void {
  const k = clamp(bridgeFactor, 0, 1);
  const t = time + phase;

  // Gorge wind sway on suspended oak-and-froststone deck (kept well above y = 0)
  const swayAmp = lerp(0.018, 0.048, k);
  rig.deckSwayPivot.rotation.x = Math.sin(t * 1.45) * swayAmp;
  rig.deckSwayPivot.rotation.z = Math.cos(t * 1.05) * swayAmp * 0.22;
  rig.deckSwayPivot.position.y = 1.18 + Math.sin(t * 2.1) * lerp(0.008, 0.024, k);

  // Cryo-brazier flare & core pulse
  const pulse = 0.9 + 0.1 * Math.sin(t * 3.8);
  const hdrScale = lerp(0.72, 1.0, k) * pulse;
  setClampedRGB(
    rig.brazierCoreMat.color,
    0.78 * hdrScale,
    1.56 * hdrScale,
    1.76 * hdrScale,
    FROST_MAX_HDR,
  );
  rig.brazierFlameMat.uniforms.uTime.value = time;
  rig.brazierFlameMat.uniforms.uActive.value = k;
}

// ============================================================================
// 10. Bridge 3: Sky Aether Causeway (`sky_aether_causeway`)
// ============================================================================

interface SkyCausewayGeos {
  causewayBase: THREE.BufferGeometry;
  guideStrips: THREE.BufferGeometry;
  windVaneWing: THREE.BufferGeometry;
  aetherPrismSolid: THREE.BufferGeometry;
  aetherPrismCore: THREE.BufferGeometry;
  windStreamRibbons: THREE.BufferGeometry;
}

interface SkyCausewayRig {
  root: THREE.Group;
  windVanePivotL: THREE.Group;
  windVanePivotR: THREE.Group;
  aetherPrismsPivot: THREE.Group;
  prismNodes: THREE.Group[];
  guideStripMat: THREE.MeshBasicMaterial;
  prismCoreMat: THREE.MeshBasicMaterial;
  windStreamMat: THREE.ShaderMaterial;
}

function skyCausewayDeckY(x: number): number {
  const u = clamp(x / 3.35, -1, 1);
  return 0.92 + 0.7 * (1 - u * u);
}

function buildSkyWindStreamGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const segV = 28;
  const segU = 4;
  const stride = segU + 1;

  // 4 sleek aerodynamic slipstream ribbons sweeping along the causeway flanks & upper arch
  const specs: readonly { zOff: number; yBase: number; yArch: number; halfW: number; tilt: number }[] =
    [
      { zOff: 1.28, yBase: 1.48, yArch: 0.72, halfW: 0.11, tilt: 0.35 },
      { zOff: -1.28, yBase: 1.48, yArch: 0.72, halfW: 0.11, tilt: -0.35 },
      { zOff: 0.92, yBase: 2.55, yArch: 0.85, halfW: 0.12, tilt: 0.65 },
      { zOff: -0.92, yBase: 2.55, yArch: 0.85, halfW: 0.12, tilt: -0.65 },
    ];

  for (let r = 0; r < specs.length; r++) {
    const sp = specs[r];
    const baseVert = pos.length / 3;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const x = lerp(-3.18, 3.18, v);
      const uNorm = (v - 0.5) * 2;
      const archEnv = 1 - uNorm * uNorm;
      const y = sp.yBase + sp.yArch * archEnv + Math.sin(v * Math.PI * 2 + r) * 0.08;
      const z = sp.zOff + Math.sin(v * Math.PI * 1.5 + r) * 0.08;
      const taper = Math.sin(v * Math.PI);
      const hw = sp.halfW * (0.25 + 0.75 * taper);

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const off = (u - 0.5) * 2 * hw;
        pos.push(x, y + off * Math.cos(sp.tilt), z + off * Math.sin(sp.tilt));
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

function buildSkyCausewayGeos(): SkyCausewayGeos {
  const baseParts: THREE.BufferGeometry[] = [];
  const stripParts: THREE.BufferGeometry[] = [];

  // 1) Twin Sculpted Celestial Portal Piers (`x = +-2.55m`, `y = 0.00..4.25m`, flush minY = 0)
  for (let side = -1; side <= 1; side += 2) {
    const px = side * 2.55;

    // Grounded stepped alabaster approach plinth under causeway ends (`x = +-3.05m`, flush minY = 0)
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.84, 0.94, 2.38, 0.06, { topTaperX: 0.92, topTaperZ: 0.94 }),
      TONE.alabasterShadow,
      side * 3.02,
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
      baseParts,
      buildRawChamferedBlock(0.92, 0.24, 2.52, 0.045),
      TONE.alabasterMid,
      side * 3.02,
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

    // Twin octagonal alabaster & brushed-gold spire abutments (`z = +-1.22m`)
    for (let zSign = -1; zSign <= 1; zSign += 2) {
      const pz = zSign * 1.22;

      // Stepped octagonal pier pedestal (flush minY = 0.0000)
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: 0.0, rx: 0.48 },
            { y: 0.24, rx: 0.46 },
            { y: 0.34, rx: 0.38 },
            { y: 1.12, rx: 0.34 },
            { y: 1.26, rx: 0.38 },
          ],
          8,
        ),
        TONE.alabasterMid,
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

      // Fluted alabaster spire column (`y = 1.24..3.72m`)
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: 1.24, rx: 0.3, fluteAmp: 0.0 },
            { y: 1.42, rx: 0.26, fluteAmp: 0.06 },
            { y: 3.36, rx: 0.21, fluteAmp: 0.06 },
            { y: 3.56, rx: 0.27, fluteAmp: 0.0 },
            { y: 3.74, rx: 0.22, fluteAmp: 0.0 },
            { y: 3.98, rx: 0.04, fluteAmp: 0.0 },
          ],
          16,
          { fluteLobes: 8 },
        ),
        TONE.alabasterLight,
        px,
        0,
        pz,
      );

      // Brushed-gold astrolabe rings around each spire
      const ringYs = [1.26, 2.32, 3.52];
      const ringRs = [0.34, 0.27, 0.29];
      for (let r = 0; r < ringYs.length; r++) {
        placeTonePart(
          baseParts,
          buildRawFacetedRing(ringRs[r], 0.032, 8, 16, 0.8),
          TONE.celestialGold,
          px,
          ringYs[r],
          pz,
        );
      }
    }

    // Soaring Split Celestial Arch Ribs bridging overhead across each portal (`z = -1.22..+1.22m`)
    for (let xOff = -0.14; xOff <= 0.15; xOff += 0.28) {
      const archPts: [number, number, number][] = [];
      const archHW: number[] = [];
      const archHT: number[] = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const z = lerp(-1.22, 1.22, t);
        const u = (t - 0.5) * 2;
        const y = 3.22 + 0.92 * (1 - u * u * 0.88) + Math.pow(1 - Math.abs(u), 2) * 0.14;
        archPts.push([px + xOff, y, z]);
        archHW.push(0.065);
        archHT.push(0.11);
      }
      placeTonePart(
        baseParts,
        buildRawSweptRib(archPts, archHW, archHT, { refAxis: [1, 0, 0], bevelRatio: 0.3 }),
        TONE.alabasterLight,
      );
    }

    // Brushed-gold portal crown finial spire (`y = 4.02..4.28m`)
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 3.92, rx: 0.18 },
          { y: 4.08, rx: 0.12 },
          { y: 4.24, rx: 0.04 },
          { y: 4.32, rx: 0.008 },
        ],
        8,
      ),
      TONE.celestialGold,
      px,
      0,
      0,
    );
    placeTonePart(
      baseParts,
      buildRawFacetedRing(0.24, 0.026, 6, 16),
      TONE.celestialGold,
      px,
      3.98,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
  }

  // 2) Gracefully Arched Ivory-Alabaster Walkway Deck (`x = -3.35..+3.35m`, `refAxis: [0, 1, 0]`)
  const deckPts: [number, number, number][] = [];
  const deckHW: number[] = [];
  const deckHT: number[] = [];
  for (let i = 0; i <= 24; i++) {
    const x = lerp(-3.35, 3.35, i / 24);
    deckPts.push([x, skyCausewayDeckY(x), 0]);
    deckHW.push(1.14);
    deckHT.push(0.105);
  }
  placeTonePart(
    baseParts,
    buildRawSweptRib(deckPts, deckHW, deckHT, { refAxis: [0, 1, 0], bevelRatio: 0.28 }),
    TONE.alabasterLight,
  );

  // 3 Sculpted Curved Underside Alabaster Keel Ribs
  const keelZs = [-0.74, 0, 0.74];
  for (let k = 0; k < keelZs.length; k++) {
    const kz = keelZs[k];
    const ribPts: [number, number, number][] = [];
    const ribHW: number[] = [];
    const ribHT: number[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const x = lerp(-2.72, 2.72, t);
      const u = (t - 0.5) * 2;
      const drop = 0.2 + 0.34 * u * u;
      ribPts.push([x, skyCausewayDeckY(x) - drop, kz]);
      ribHW.push(k === 1 ? 0.14 : 0.09);
      ribHT.push(k === 1 ? 0.11 : 0.085);
    }
    placeTonePart(
      baseParts,
      buildRawSweptRib(ribPts, ribHW, ribHT, { refAxis: [0, 1, 0], bevelRatio: 0.28 }),
      TONE.alabasterMid,
    );
  }

  // Brushed-gold celestial inlay rings along deck centerline
  for (let i = -2; i <= 2; i++) {
    const mx = i * 1.1;
    const my = skyCausewayDeckY(mx) + 0.105;
    const dyDx = (-2 * 0.7 * mx) / (3.35 * 3.35);
    placeTonePart(
      baseParts,
      buildRawFacetedRing(0.28, 0.022, 6, 16, 0.45),
      TONE.celestialGold,
      mx,
      my,
      0,
      0,
      0,
      Math.atan2(dyDx, 1),
    );
  }

  // Open Gold-Filigree Side Balustrades & Recessed Glowing Azure Guide Strips (`z = +-1.08m`)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    const zBal = zSign * 1.08;
    const zStrip = zSign * 0.94;
    const topPts: [number, number, number][] = [];
    const midPts: [number, number, number][] = [];
    const stripPts: [number, number, number][] = [];
    const topHW: number[] = [];
    const topHT: number[] = [];
    const stripHW: number[] = [];
    const stripHT: number[] = [];

    for (let i = 0; i <= 20; i++) {
      const x = lerp(-3.28, 3.28, i / 20);
      const dy = skyCausewayDeckY(x);
      topPts.push([x, dy + 0.62, zBal]);
      midPts.push([x, dy + 0.36, zBal]);
      stripPts.push([x, dy + 0.115, zStrip]);
      topHW.push(0.068);
      topHT.push(0.042);
      stripHW.push(0.036);
      stripHT.push(0.016);
    }

    placeTonePart(
      baseParts,
      buildRawSweptRib(topPts, topHW, topHT, { refAxis: [0, 1, 0], bevelRatio: 0.32 }),
      TONE.alabasterLight,
    );
    placeTonePart(baseParts, buildRawCurvedTube(midPts, 0.02, 6), TONE.celestialGold);

    // Gold-filigree stanchions & curved scroll ribs
    for (let s = 0; s < 13; s++) {
      const sx = lerp(-3.0, 3.0, s / 12);
      const sy = skyCausewayDeckY(sx) + 0.08;
      placeTonePart(
        baseParts,
        buildRawTurnedLoft(
          [
            { y: sy, rx: 0.04 },
            { y: sy + 0.26, rx: 0.024 },
            { y: sy + 0.54, rx: 0.036 },
          ],
          6,
        ),
        TONE.celestialGold,
        sx,
        0,
        zBal,
      );
      if (s < 12) {
        const nx = lerp(-3.0, 3.0, (s + 0.5) / 12);
        const ny = skyCausewayDeckY(nx) + 0.36;
        placeTonePart(
          baseParts,
          buildRawFacetedRing(0.11, 0.016, 6, 12),
          TONE.celestialGold,
          nx,
          ny,
          zBal,
          Math.PI * 0.5,
          0,
          0,
        );
      }
    }

    // Recessed glowing azure guide strips (`<= 1.74` HDR)
    placeLuminousPart(
      stripParts,
      buildRawSweptRib(stripPts, stripHW, stripHT, { refAxis: [0, 1, 0], bevelRatio: 0.2 }),
      [0.36, 0.8, 0.9],
      [0.14, 0.52, 0.84],
    );
  }

  // 3) Articulated Curved Antique-Bronze Wind-Vane Wing Assembly (shared by L & R portals)
  const vaneParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    vaneParts,
    buildRawTurnedLoft(
      [
        { y: -0.06, rx: 0.042 },
        { y: 0.12, rx: 0.03 },
        { y: 0.24, rx: 0.012 },
      ],
      8,
    ),
    TONE.celestialGold,
  );
  // Swept crescent bronze feather-wings extending along +X/-X from local pivot
  for (let wSide = -1; wSide <= 1; wSide += 2) {
    const wingPts: [number, number, number][] = [
      [wSide * 0.04, 0.04, 0],
      [wSide * 0.22, 0.14, 0.02],
      [wSide * 0.44, 0.22, 0.0],
      [wSide * 0.64, 0.16, -0.02],
    ];
    placeTonePart(
      vaneParts,
      buildRawSweptRib(wingPts, [0.05, 0.085, 0.065, 0.018], [0.022, 0.026, 0.02, 0.008], {
        refAxis: [0, 1, 0],
        bevelRatio: 0.35,
      }),
      TONE.skyBronze,
    );
    // Secondary lower feather vane
    const subPts: [number, number, number][] = [
      [wSide * 0.08, -0.02, 0],
      [wSide * 0.28, 0.02, -0.01],
      [wSide * 0.46, -0.02, 0],
    ];
    placeTonePart(
      vaneParts,
      buildRawSweptRib(subPts, [0.032, 0.048, 0.014], [0.014, 0.016, 0.008], {
        refAxis: [0, 1, 0],
        bevelRatio: 0.35,
      }),
      TONE.celestialGold,
    );
  }

  // 4) Flanking Levitating Aether Guide-Prism (shared by 4 flanking prism pivots)
  const prismSolidParts: THREE.BufferGeometry[] = [];
  const prismCoreParts: THREE.BufferGeometry[] = [];
  // Sculpted brushed-gold meridian cage rings around diamond prism
  placeTonePart(
    prismSolidParts,
    buildRawFacetedRing(0.24, 0.018, 6, 16),
    TONE.celestialGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    prismSolidParts,
    buildRawFacetedRing(0.22, 0.016, 6, 16),
    TONE.celestialGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    Math.PI * 0.5,
    0,
  );
  placeTonePart(
    prismSolidParts,
    buildRawFacetedRing(0.2, 0.016, 6, 16),
    TONE.indigoFiligree,
    0,
    0,
    0,
  );
  // Faceted aquamarine crystal shell & luminous inner diamond core
  placeTonePart(
    prismSolidParts,
    buildRawBipyramid(0.135, 0.135, 0.22, 0.22, 6),
    TONE.aetherPrism,
  );
  placeLuminousPart(
    prismCoreParts,
    buildRawBipyramid(0.082, 0.082, 0.14, 0.14, 6),
    [0.42, 0.84, 0.9],
    [0.18, 0.6, 0.86],
  );

  return {
    causewayBase: mergeSculptedGeos(baseParts, true, true),
    guideStrips: mergeSculptedGeos(stripParts, true, false),
    windVaneWing: mergeSculptedGeos(vaneParts, true, false),
    aetherPrismSolid: mergeSculptedGeos(prismSolidParts, true, false),
    aetherPrismCore: mergeSculptedGeos(prismCoreParts, true, false),
    windStreamRibbons: buildSkyWindStreamGeo(),
  };
}

function instantiateSkyCausewayRig(
  geos: SkyCausewayGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): SkyCausewayRig {
  const root = new THREE.Group();
  root.name = `${prefix}_sky_aether_causeway_root`;

  const baseMesh = new THREE.Mesh(geos.causewayBase, solidMat);
  baseMesh.name = `${prefix}_sky_causeway_masonry_mesh`;
  root.add(baseMesh);

  const guideStripMat = createLuminousMat(
    `${prefix}_sky_guide_strip_mat`,
    0.66,
    1.46,
    1.74,
    SKY_STRIP_MAX_HDR,
    matsOut,
  );
  const guideStripMesh = new THREE.Mesh(geos.guideStrips, guideStripMat);
  guideStripMesh.name = `${prefix}_sky_guide_strips_mesh`;
  root.add(guideStripMesh);

  const windVanePivotL = new THREE.Group();
  windVanePivotL.name = `${prefix}_sky_wind_vane_pivot_L`;
  windVanePivotL.position.set(-2.55, 4.14, 0);
  const vaneMeshL = new THREE.Mesh(geos.windVaneWing, solidMat);
  vaneMeshL.name = `${prefix}_sky_wind_vane_mesh_L`;
  windVanePivotL.add(vaneMeshL);
  root.add(windVanePivotL);

  const windVanePivotR = new THREE.Group();
  windVanePivotR.name = `${prefix}_sky_wind_vane_pivot_R`;
  windVanePivotR.position.set(2.55, 4.14, 0);
  const vaneMeshR = new THREE.Mesh(geos.windVaneWing, solidMat);
  vaneMeshR.name = `${prefix}_sky_wind_vane_mesh_R`;
  windVanePivotR.add(vaneMeshR);
  root.add(windVanePivotR);

  const prismCoreMat = createLuminousMat(
    `${prefix}_sky_prism_core_mat`,
    0.72,
    1.56,
    1.76,
    SKY_STREAM_MAX_HDR,
    matsOut,
  );

  const aetherPrismsPivot = new THREE.Group();
  aetherPrismsPivot.name = `${prefix}_sky_aether_prisms_pivot`;
  const prismCoords: readonly [number, number, number, string][] = [
    [-1.25, 1.98, 1.38, 'FL'],
    [1.25, 1.98, 1.38, 'FR'],
    [-1.25, 1.98, -1.38, 'BL'],
    [1.25, 1.98, -1.38, 'BR'],
  ];
  const prismNodes: THREE.Group[] = [];
  for (let i = 0; i < prismCoords.length; i++) {
    const [px, py, pz, tag] = prismCoords[i];
    const pNode = new THREE.Group();
    pNode.name = `${prefix}_sky_aether_prism_node_${tag}`;
    pNode.position.set(px, py, pz);

    const pSolid = new THREE.Mesh(geos.aetherPrismSolid, solidMat);
    pSolid.name = `${prefix}_sky_aether_prism_solid_${tag}`;
    const pCore = new THREE.Mesh(geos.aetherPrismCore, prismCoreMat);
    pCore.name = `${prefix}_sky_aether_prism_core_${tag}`;
    pNode.add(pSolid, pCore);
    aetherPrismsPivot.add(pNode);
    prismNodes.push(pNode);
  }
  root.add(aetherPrismsPivot);

  const windStreamMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRIDGE_UV_NORMAL_VERT,
    fragmentShader: AETHER_WIND_STREAM_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uActive: { value: 0 },
      uIndigoCore: { value: makeClampedColor(0.22, 0.28, 0.72, SKY_STREAM_MAX_HDR) },
      uCyanRim: { value: makeClampedColor(0.62, 1.52, 1.76, SKY_STREAM_MAX_HDR) },
      uGoldThread: { value: makeClampedColor(1.66, 1.38, 0.64, SKY_STREAM_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  windStreamMat.name = `${prefix}_sky_wind_stream_mat`;
  matsOut.push(windStreamMat);

  const windStreamMesh = new THREE.Mesh(geos.windStreamRibbons, windStreamMat);
  windStreamMesh.name = `${prefix}_sky_wind_stream_mesh`;
  root.add(windStreamMesh);

  return {
    root,
    windVanePivotL,
    windVanePivotR,
    aetherPrismsPivot,
    prismNodes,
    guideStripMat,
    prismCoreMat,
    windStreamMat,
  };
}

function animateSkyCausewayRig(
  rig: SkyCausewayRig,
  time: number,
  bridgeFactor: number,
  phase: number,
): void {
  const k = clamp(bridgeFactor, 0, 1);
  const t = time + phase;

  // Feathering curved antique-bronze wind-vane wings
  const vaneAmp = lerp(0.18, 0.42, k);
  rig.windVanePivotL.rotation.y = Math.sin(t * 1.15) * vaneAmp;
  rig.windVanePivotL.rotation.z = Math.cos(t * 1.8) * 0.06;
  rig.windVanePivotR.rotation.y = Math.sin(t * 1.15 + 0.9) * vaneAmp;
  rig.windVanePivotR.rotation.z = Math.cos(t * 1.8 + 0.9) * 0.06;

  // 4 flanking levitating aether guide-prisms bobbing & spinning cleanly outside balustrades
  const bobAmp = lerp(0.05, 0.14, k);
  const spinRate = lerp(0.55, 1.35, k);
  for (let i = 0; i < rig.prismNodes.length; i++) {
    const node = rig.prismNodes[i];
    const pOff = i * 1.57;
    node.position.y = 1.98 + Math.sin(t * 1.85 + pOff) * bobAmp;
    node.rotation.y = t * spinRate * (i % 2 === 0 ? 1 : -1) + pOff;
    node.rotation.x = Math.sin(t * 1.2 + pOff) * 0.14;
  }

  // Luminous guide strips & prism core brightness
  const pulse = 0.92 + 0.08 * Math.sin(t * 2.6);
  const stripScale = lerp(0.62, 1.0, k) * pulse;
  setClampedRGB(
    rig.guideStripMat.color,
    0.66 * stripScale,
    1.46 * stripScale,
    1.74 * stripScale,
    SKY_STRIP_MAX_HDR,
  );
  const prismScale = lerp(0.7, 1.0, k) * pulse;
  setClampedRGB(
    rig.prismCoreMat.color,
    0.72 * prismScale,
    1.56 * prismScale,
    1.76 * prismScale,
    SKY_STREAM_MAX_HDR,
  );

  rig.windStreamMat.uniforms.uTime.value = time;
  rig.windStreamMat.uniforms.uActive.value = k;
}

// ============================================================================
// 11. Bridge 4: Abyssal Chain Drawbridge (`abyssal_chain_drawbridge`)
// ============================================================================

interface AbyssalDrawbridgeGeos {
  gatehouseBase: THREE.BufferGeometry;
  runeBands: THREE.BufferGeometry;
  drawbridgeLeaf: THREE.BufferGeometry;
  winchDrum: THREE.BufferGeometry;
  unitHoistChain: THREE.BufferGeometry;
  wardLanternGlow: THREE.BufferGeometry;
  wardLanternAura: THREE.BufferGeometry;
}

interface AbyssalDrawbridgeRig {
  root: THREE.Group;
  drawbridgeLeafPivot: THREE.Group;
  winchPivotL: THREE.Group;
  winchPivotR: THREE.Group;
  hoistChainPivotL: THREE.Group;
  hoistChainPivotR: THREE.Group;
  runeBandMat: THREE.MeshBasicMaterial;
  wardGlowMat: THREE.MeshBasicMaterial;
  wardAuraMat: THREE.ShaderMaterial;
}

// Geometric constants shared between geometry build & dynamic chain tracking
const DRAWBRIDGE_HINGE_X = -1.62;
const DRAWBRIDGE_HINGE_Y = 0.62;
const DRAWBRIDGE_RING_U = 3.15;
const DRAWBRIDGE_RING_LOCAL_Y = 0.16;
const CHAIN_PORT_X = -1.78;
const CHAIN_PORT_Y = 3.05;
const CHAIN_Z_OFFSET = 0.96;

function buildAbyssalDrawbridgeGeos(): AbyssalDrawbridgeGeos {
  const baseParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];
  const winchParts: THREE.BufferGeometry[] = [];
  const chainParts: THREE.BufferGeometry[] = [];
  const wardGlowParts: THREE.BufferGeometry[] = [];
  const wardAuraParts: THREE.BufferGeometry[] = [];

  // 1) Grounded Gatehouse Approach Ramp behind hinge (`x = -3.25..-1.62m`, `y = 0.00..0.62m`, minY = 0)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.66, 0.64, 2.34, 0.055, { topTaperX: 0.96, topTaperZ: 0.96 }),
    TONE.volcanicBasalt,
    -2.44,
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
  // Forged-iron hinge trunnion journals at `x = -1.62m, y = 0.62m, z = +-1.02m`
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: -0.14, rx: 0.14 },
          { y: 0.14, rx: 0.14 },
        ],
        10,
      ),
      TONE.blackIron,
      DRAWBRIDGE_HINGE_X,
      DRAWBRIDGE_HINGE_Y,
      zSign * 1.02,
      Math.PI * 0.5,
      0,
      0,
    );
  }

  // 2) Twin Battered Volcanic-Basalt Watch-Gatehouse Towers (`x = -2.25m, z = +-1.22m, y = 0.00..4.35m`)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    const tz = zSign * 1.22;

    // Octagonal battered basalt tower shaft (flush minY = 0.0000)
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.72, rz: 0.72 },
          { y: 0.42, rx: 0.66, rz: 0.66 },
          { y: 1.56, rx: 0.6, rz: 0.6 },
          { y: 1.72, rx: 0.63, rz: 0.63 },
          { y: 3.44, rx: 0.55, rz: 0.55 },
          { y: 3.68, rx: 0.64, rz: 0.64 },
          { y: 3.92, rx: 0.66, rz: 0.66 },
        ],
        8,
        { angleOffset: Math.PI / 8 },
      ),
      TONE.volcanicBasalt,
      -2.25,
      0,
      tz,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );

    // 4 heavy vertical volcanic-basalt buttress ribs clasping tower base
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * TAU + Math.PI * 0.25;
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(0.24, 1.9, 0.24, 0.03, { topTaperX: 0.45, topTaperZ: 0.45 }),
        TONE.basaltMid,
        -2.25 + Math.cos(ang) * 0.58,
        0,
        tz + Math.sin(ang) * 0.58,
        0,
        -ang,
        0,
        1,
        1,
        1,
        true,
      );
    }

    // 6 Crenellated Battlement Merlons atop each tower (`y = 3.90..4.35m`)
    for (let m = 0; m < 6; m++) {
      const ang = (m / 6) * TAU;
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(0.22, 0.45, 0.2, 0.025, { topTaperX: 0.84 }),
        TONE.basaltBevel,
        -2.25 + Math.cos(ang) * 0.54,
        3.9,
        tz + Math.sin(ang) * 0.54,
        0,
        -ang,
        0,
      );
    }

    // Recessed gilded abyssal rune-bands circling each tower (`y = 1.64m` and `y = 3.56m`, `<= 1.76` HDR)
    placeLuminousPart(
      runeParts,
      buildRawFacetedRing(0.625, 0.028, 6, 16, 1.1),
      [0.86, 0.56, 0.24],
      [0.64, 0.34, 0.14],
      -2.25,
      1.64,
      tz,
    );
    placeLuminousPart(
      runeParts,
      buildRawFacetedRing(0.615, 0.028, 6, 16, 1.1),
      [0.86, 0.56, 0.24],
      [0.64, 0.34, 0.14],
      -2.25,
      3.56,
      tz,
    );

    // Forged-iron chain-port guide collar jutting from tower face (`x = -1.78, y = 3.05, z = +-0.96`)
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: -0.14, rx: 0.13 },
          { y: 0.08, rx: 0.105 },
        ],
        8,
      ),
      TONE.blackIron,
      CHAIN_PORT_X,
      CHAIN_PORT_Y,
      zSign * CHAIN_Z_OFFSET,
      0,
      0,
      -Math.PI * 0.5,
    );

    // Wrought-iron spiked abyssal ward lantern jutting from gatehouse facade (`x = -1.56, y = 2.48, z = +-1.22`)
    placeTonePart(
      baseParts,
      buildRawCurvedTube(
        [
          [-1.78, 2.74, tz],
          [-1.56, 2.74, tz],
          [-1.56, 2.62, tz],
        ],
        0.024,
        6,
      ),
      TONE.blackIron,
    );
    // Spiked iron ward cage cap & bottom spike
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 2.58, rx: 0.14 },
          { y: 2.66, rx: 0.06 },
          { y: 2.74, rx: 0.01 },
        ],
        6,
      ),
      TONE.obsidianTrim,
      -1.56,
      0,
      tz,
    );
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 2.24, rx: 0.008 },
          { y: 2.34, rx: 0.11 },
        ],
        6,
      ),
      TONE.obsidianTrim,
      -1.56,
      0,
      tz,
    );
    // Dark-violet ward crystal core (`wardGlowParts`, `<= 1.78` HDR)
    placeLuminousPart(
      wardGlowParts,
      buildRawBipyramid(0.085, 0.085, 0.13, 0.13, 6),
      [0.72, 0.34, 0.9],
      [0.44, 0.14, 0.78],
      -1.56,
      2.46,
      tz,
    );
    // Restrained dark-violet ward aura shell (`wardAuraParts`)
    const aura = buildUvEllipsoidShell(0.23, 0.26, 0.23, 10, 14);
    transformGeo(aura, -1.56, 2.46, tz);
    wardAuraParts.push(aura);
  }

  // 3) Crenellated Basalt Gatehouse Parapet Arch & 7 Spiked Iron Portcullis Teeth (`y = 2.68..3.98m`)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.92, 1.06, 2.18, 0.055),
    TONE.basaltMid,
    -2.25,
    2.74,
    0,
  );
  // Archway stepped brow cornice & 5 crenellations across bridge header (`y = 3.76..4.14m`)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.06, 0.18, 2.26, 0.035),
    TONE.basaltBevel,
    -2.25,
    3.74,
    0,
  );
  for (let m = -2; m <= 2; m++) {
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.24, 0.3, 0.26, 0.022),
      TONE.basaltBevel,
      -1.88,
      3.88,
      m * 0.44,
    );
  }
  // Ornate obsidian-and-gold gatehouse keystone shield above archway
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.18, 0.56, 0.42, 0.035, { bottomTaperZ: 0.45 }),
    TONE.obsidianTrim,
    -1.76,
    2.96,
    0,
  );
  placeLuminousPart(
    runeParts,
    buildRawBipyramid(0.06, 0.12, 0.18, 0.18, 4),
    [0.86, 0.54, 0.26],
    [0.64, 0.26, 0.72],
    -1.68,
    3.24,
    0,
  );

  // 7 Spiked Forged-Iron Portcullis Teeth hanging across archway header (`y = 2.34..2.76m`)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.12, 0.12, 1.92, 0.02),
    TONE.blackIron,
    -1.88,
    2.64,
    0,
  );
  for (let t = 0; t < 7; t++) {
    const pz = lerp(-0.84, 0.84, t / 6);
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 2.32, rx: 0.008, rz: 0.008 },
          { y: 2.48, rx: 0.044, rz: 0.044 },
          { y: 2.74, rx: 0.038, rz: 0.038 },
        ],
        4,
      ),
      TONE.chainIron,
      -1.88,
      0,
      pz,
    );
  }

  // 4) Far-Side Basalt Receiving Abutment Pier (`x = +2.55m, y = 0.00..0.72m`, flush minY = 0)
  // Lower landing seat (`x = +2.15..+2.60m, y = 0.00..0.52m`) where leaf nose rests cleanly
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.56, 0.52, 2.44, 0.045, { topTaperX: 0.94, topTaperZ: 0.96 }),
    TONE.volcanicBasalt,
    2.32,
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
  // Main far-side pier block (`x = +2.50..+3.28m, y = 0.00..0.72m`, flush minY = 0)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.84, 0.72, 2.54, 0.055, { topTaperX: 0.95, topTaperZ: 0.96 }),
    TONE.basaltMid,
    2.88,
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
  // Forged-iron lock-dogs & squat basalt bollards flanking far-side landing pier
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.32, 0.3, 0.2, 0.025, { topTaperX: 0.7 }),
      TONE.blackIron,
      2.38,
      0.5,
      zSign * 1.04,
    );
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.7, rx: 0.24 },
          { y: 1.24, rx: 0.19 },
          { y: 1.38, rx: 0.23 },
          { y: 1.5, rx: 0.1 },
        ],
        8,
      ),
      TONE.basaltBevel,
      2.92,
      0,
      zSign * 1.06,
    );
    placeTonePart(
      baseParts,
      buildRawFacetedRing(0.18, 0.028, 6, 12),
      TONE.abyssalGold,
      2.92,
      1.12,
      zSign * 1.06,
    );
  }

  // 5) Heavy Articulated Iron-Shod Basalt Drawbridge Leaf (`drawbridgeLeafPivot` at `x = -1.62, y = 0.62`)
  // Main slab swept along local X (`u = -0.10..+4.05m`, width `1.88m`, thickness `0.20m`, `refAxis: [0, 1, 0]`)
  placeTonePart(
    leafParts,
    buildRawSweptRib(
      [
        [-0.1, 0, 0],
        [0.4, 0, 0],
        [2.0, 0, 0],
        [3.65, 0, 0],
        [4.05, 0, 0],
      ],
      [0.94, 0.94, 0.94, 0.94, 0.9],
      [0.1, 0.1, 0.1, 0.1, 0.085],
      { refAxis: [0, 1, 0], bevelRatio: 0.26 },
    ),
    TONE.volcanicBasalt,
  );

  // Heavy forged-iron hinge barrel axle (`u = 0`)
  placeTonePart(
    leafParts,
    buildRawTurnedLoft(
      [
        { y: -1.04, rx: 0.11 },
        { y: 1.04, rx: 0.11 },
      ],
      10,
    ),
    TONE.blackIron,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // Riveted forged-iron side cheek-beams (`z = +-0.92m`) & hoist rings (`u = 3.15m`)
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    const cz = zSign * 0.92;
    placeTonePart(
      leafParts,
      buildRawSweptRib(
        [
          [-0.06, 0.01, cz],
          [2.0, 0.01, cz],
          [4.04, 0.01, cz],
        ],
        [0.095, 0.095, 0.085],
        [0.12, 0.12, 0.105],
        { refAxis: [0, 1, 0], bevelRatio: 0.28 },
      ),
      TONE.blackIron,
    );
    // Heavy forged-iron hoist ring lug at `u = DRAWBRIDGE_RING_U` (3.15m)
    placeTonePart(
      leafParts,
      buildRawChamferedBlock(0.24, 0.16, 0.14, 0.02),
      TONE.blackIron,
      DRAWBRIDGE_RING_U,
      0.04,
      zSign * CHAIN_Z_OFFSET,
    );
    placeTonePart(
      leafParts,
      buildRawFacetedRing(0.095, 0.026, 6, 12),
      TONE.chainIron,
      DRAWBRIDGE_RING_U,
      DRAWBRIDGE_RING_LOCAL_Y,
      zSign * CHAIN_Z_OFFSET,
      Math.PI * 0.5,
      0,
      0,
    );
  }

  // 13 Chamfered basalt & forged-iron transverse tread ribs across drawbridge deck
  const treadCount = 13;
  for (let i = 0; i < treadCount; i++) {
    const u = lerp(0.26, 3.86, i / (treadCount - 1));
    const isIronBar = i % 3 === 0;
    placeTonePart(
      leafParts,
      buildRawChamferedBlock(isIronBar ? 0.14 : 0.22, 0.042, 1.72, 0.01),
      isIronBar ? TONE.blackIron : TONE.basaltBevel,
      u,
      0.092,
      0,
    );
    // Underside iron cross-ribs so the underside reads powerfully when raised!
    if (i % 2 === 0) {
      placeTonePart(
        leafParts,
        buildRawChamferedBlock(0.14, 0.055, 1.76, 0.012),
        TONE.blackIron,
        u,
        -0.135,
        0,
      );
    }
  }
  // Underside diagonal iron X-bracing beams
  for (let b = 0; b < 2; b++) {
    const uA = 0.4 + b * 1.65;
    const uB = uA + 1.55;
    placeTonePart(
      leafParts,
      buildRawCurvedTube(
        [
          [uA, -0.12, -0.78],
          [uB, -0.12, 0.78],
        ],
        0.04,
        6,
      ),
      TONE.chainIron,
    );
    placeTonePart(
      leafParts,
      buildRawCurvedTube(
        [
          [uA, -0.12, 0.78],
          [uB, -0.12, -0.78],
        ],
        0.04,
        6,
      ),
      TONE.chainIron,
    );
  }

  // 6) Forged-Iron Notched Winch Drum (shared by L & R winch pivots at `x = -2.02, y = 3.15, z = +-0.96`)
  placeTonePart(
    winchParts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.26 },
        { y: -0.17, rx: 0.26 },
        { y: -0.16, rx: 0.14 },
        { y: 0.16, rx: 0.14 },
        { y: 0.17, rx: 0.26 },
        { y: 0.22, rx: 0.26 },
      ],
      10,
    ),
    TONE.blackIron,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 8 Ratchet cog teeth around winch drum perimeter
  for (let c = 0; c < 8; c++) {
    const ang = (c / 8) * TAU;
    placeTonePart(
      winchParts,
      buildRawChamferedBlock(0.07, 0.09, 0.08, 0.012),
      TONE.abyssalGold,
      Math.cos(ang) * 0.26,
      Math.sin(ang) * 0.26,
      0.19,
      0,
      0,
      ang,
    );
  }

  // 7) Unit-Length Braided Forged-Iron Hoist Chain (`x = 0..1` along `+X`, scaled dynamically by chain length)
  const linkCount = 20;
  const stepX = 1.0 / linkCount;
  for (let i = 0; i < linkCount; i++) {
    const lx = (i + 0.5) * stepX;
    const verticalLink = i % 2 === 0;
    placeTonePart(
      chainParts,
      buildRawFacetedRing(stepX * 0.58, 0.022, 6, 10, 0.7, 1.25),
      TONE.chainIron,
      lx,
      0,
      0,
      verticalLink ? Math.PI * 0.5 : 0,
      0,
      0,
    );
  }

  return {
    gatehouseBase: mergeSculptedGeos(baseParts, true, true),
    runeBands: mergeSculptedGeos(runeParts, true, false),
    drawbridgeLeaf: mergeSculptedGeos(leafParts, true, false),
    winchDrum: mergeSculptedGeos(winchParts, true, false),
    unitHoistChain: mergeSculptedGeos(chainParts, true, false),
    wardLanternGlow: mergeSculptedGeos(wardGlowParts, true, false),
    wardLanternAura: mergeUvEffectGeos(wardAuraParts),
  };
}

function instantiateAbyssalDrawbridgeRig(
  geos: AbyssalDrawbridgeGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  initPhase: number,
): AbyssalDrawbridgeRig {
  const root = new THREE.Group();
  root.name = `${prefix}_abyssal_chain_drawbridge_root`;

  const baseMesh = new THREE.Mesh(geos.gatehouseBase, solidMat);
  baseMesh.name = `${prefix}_abyssal_gatehouse_masonry_mesh`;
  root.add(baseMesh);

  const runeBandMat = createLuminousMat(
    `${prefix}_abyssal_rune_band_mat`,
    1.72,
    1.18,
    0.58,
    ABYSSAL_RUNE_MAX_HDR,
    matsOut,
  );
  const runeBandMesh = new THREE.Mesh(geos.runeBands, runeBandMat);
  runeBandMesh.name = `${prefix}_abyssal_rune_bands_mesh`;
  root.add(runeBandMesh);

  const drawbridgeLeafPivot = new THREE.Group();
  drawbridgeLeafPivot.name = `${prefix}_abyssal_drawbridge_leaf_pivot`;
  drawbridgeLeafPivot.position.set(DRAWBRIDGE_HINGE_X, DRAWBRIDGE_HINGE_Y, 0);
  const leafMesh = new THREE.Mesh(geos.drawbridgeLeaf, solidMat);
  leafMesh.name = `${prefix}_abyssal_drawbridge_leaf_mesh`;
  drawbridgeLeafPivot.add(leafMesh);
  root.add(drawbridgeLeafPivot);

  const winchPivotL = new THREE.Group();
  winchPivotL.name = `${prefix}_abyssal_winch_pivot_L`;
  winchPivotL.position.set(-2.02, 3.15, -CHAIN_Z_OFFSET);
  const winchMeshL = new THREE.Mesh(geos.winchDrum, solidMat);
  winchMeshL.name = `${prefix}_abyssal_winch_mesh_L`;
  winchPivotL.add(winchMeshL);
  root.add(winchPivotL);

  const winchPivotR = new THREE.Group();
  winchPivotR.name = `${prefix}_abyssal_winch_pivot_R`;
  winchPivotR.position.set(-2.02, 3.15, CHAIN_Z_OFFSET);
  const winchMeshR = new THREE.Mesh(geos.winchDrum, solidMat);
  winchMeshR.name = `${prefix}_abyssal_winch_mesh_R`;
  winchPivotR.add(winchMeshR);
  root.add(winchPivotR);

  const hoistChainPivotL = new THREE.Group();
  hoistChainPivotL.name = `${prefix}_abyssal_hoist_chain_pivot_L`;
  hoistChainPivotL.position.set(CHAIN_PORT_X, CHAIN_PORT_Y, -CHAIN_Z_OFFSET);
  const chainMeshL = new THREE.Mesh(geos.unitHoistChain, solidMat);
  chainMeshL.name = `${prefix}_abyssal_hoist_chain_mesh_L`;
  hoistChainPivotL.add(chainMeshL);
  root.add(hoistChainPivotL);

  const hoistChainPivotR = new THREE.Group();
  hoistChainPivotR.name = `${prefix}_abyssal_hoist_chain_pivot_R`;
  hoistChainPivotR.position.set(CHAIN_PORT_X, CHAIN_PORT_Y, CHAIN_Z_OFFSET);
  const chainMeshR = new THREE.Mesh(geos.unitHoistChain, solidMat);
  chainMeshR.name = `${prefix}_abyssal_hoist_chain_mesh_R`;
  hoistChainPivotR.add(chainMeshR);
  root.add(hoistChainPivotR);

  const wardGlowMat = createLuminousMat(
    `${prefix}_abyssal_ward_glow_mat`,
    1.54,
    0.66,
    1.78,
    ABYSSAL_WARD_MAX_HDR,
    matsOut,
  );
  const wardGlowMesh = new THREE.Mesh(geos.wardLanternGlow, wardGlowMat);
  wardGlowMesh.name = `${prefix}_abyssal_ward_lantern_glow_mesh`;
  root.add(wardGlowMesh);

  const wardAuraMat = new THREE.ShaderMaterial({
    vertexShader: SANCTUARY_BRIDGE_UV_NORMAL_VERT,
    fragmentShader: ABYSSAL_WARD_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: initPhase },
      uActive: { value: 0 },
      uDarkCore: { value: makeClampedColor(0.32, 0.08, 0.46, ABYSSAL_WARD_MAX_HDR) },
      uVioletRim: { value: makeClampedColor(1.56, 0.62, 1.78, ABYSSAL_WARD_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  wardAuraMat.name = `${prefix}_abyssal_ward_aura_mat`;
  matsOut.push(wardAuraMat);

  const wardAuraMesh = new THREE.Mesh(geos.wardLanternAura, wardAuraMat);
  wardAuraMesh.name = `${prefix}_abyssal_ward_lantern_aura_mesh`;
  root.add(wardAuraMesh);

  return {
    root,
    drawbridgeLeafPivot,
    winchPivotL,
    winchPivotR,
    hoistChainPivotL,
    hoistChainPivotR,
    runeBandMat,
    wardGlowMat,
    wardAuraMat,
  };
}

function animateAbyssalDrawbridgeRig(
  rig: AbyssalDrawbridgeRig,
  time: number,
  bridgeFactor: number,
  phase: number,
): void {
  const k = clamp(bridgeFactor, 0, 1);
  const t = time + phase;

  // Weighted deployment curve: raised guard angle (+0.88 rad) -> locked horizontal (0.00 rad)
  const eased = smoothstep(0, 1, k);
  const leafRotZ = lerp(0.88, 0.0, eased);
  rig.drawbridgeLeafPivot.rotation.z = leafRotZ;

  // Cranking notched winch drums driven by chain payout + subtle chasm-wind tension play
  const winchTensionRock = Math.sin(t * 1.9) * lerp(0.035, 0.085, k);
  const winchRot = -eased * TAU * 1.65 + winchTensionRock;
  rig.winchPivotL.rotation.z = winchRot;
  rig.winchPivotR.rotation.z = winchRot;

  // Dynamically aim & scale both braided iron hoist chains from tower ports to leaf hoist rings
  const cR = Math.cos(leafRotZ);
  const sR = Math.sin(leafRotZ);
  const ringX = DRAWBRIDGE_HINGE_X + DRAWBRIDGE_RING_U * cR - DRAWBRIDGE_RING_LOCAL_Y * sR;
  const ringY = DRAWBRIDGE_HINGE_Y + DRAWBRIDGE_RING_U * sR + DRAWBRIDGE_RING_LOCAL_Y * cR;

  const dx = ringX - CHAIN_PORT_X;
  const dy = ringY - CHAIN_PORT_Y;
  const chainLen = Math.max(0.25, Math.hypot(dx, dy));
  const chainAng = Math.atan2(dy, dx);

  // Subtle axial chain tremor around local +X (ZYX applies Rx twist before Rz aim so endpoints stay locked)
  const chainTwistAmp = lerp(0.04, 0.09, k);
  rig.hoistChainPivotL.rotation.set(Math.sin(t * 2.3) * chainTwistAmp, 0, chainAng, 'ZYX');
  rig.hoistChainPivotL.scale.set(chainLen, 1, 1);
  rig.hoistChainPivotR.rotation.set(-Math.sin(t * 2.3 + 0.7) * chainTwistAmp, 0, chainAng, 'ZYX');
  rig.hoistChainPivotR.scale.set(chainLen, 1, 1);

  // Restrained dark-violet abyssal ward lanterns & gilded rune-band pulse
  const pulse = 0.9 + 0.1 * Math.sin(t * 2.5);
  const wardScale = lerp(0.66, 1.0, k) * pulse;
  setClampedRGB(
    rig.wardGlowMat.color,
    1.54 * wardScale,
    0.66 * wardScale,
    1.78 * wardScale,
    ABYSSAL_WARD_MAX_HDR,
  );
  const runeScale = lerp(0.62, 1.0, k) * (0.94 + 0.06 * Math.cos(t * 2.1));
  setClampedRGB(
    rig.runeBandMat.color,
    1.72 * runeScale,
    1.18 * runeScale,
    0.58 * runeScale,
    ABYSSAL_RUNE_MAX_HDR,
  );

  rig.wardAuraMat.uniforms.uTime.value = time;
  rig.wardAuraMat.uniforms.uActive.value = k;
}

// ============================================================================
// 12. Shared Geometry Set Builder & Standalone Factory (`createSanctuaryBridgeModel`)
// ============================================================================

interface AllSanctuaryBridgeGeos {
  dawn: DawnViaductGeos;
  frost: FrostSuspensionGeos;
  sky: SkyCausewayGeos;
  abyssal: AbyssalDrawbridgeGeos;
  all: THREE.BufferGeometry[];
}

function buildAllSanctuaryBridgeGeos(): AllSanctuaryBridgeGeos {
  const dawn = buildDawnViaductGeos();
  const frost = buildFrostSuspensionGeos();
  const sky = buildSkyCausewayGeos();
  const abyssal = buildAbyssalDrawbridgeGeos();
  return {
    dawn,
    frost,
    sky,
    abyssal,
    all: [
      dawn.viaductBase,
      dawn.lanternGlow,
      dawn.lanternHalo,
      dawn.watchBanner,
      frost.towersAndCables,
      frost.swayingDeck,
      frost.brazierCores,
      frost.brazierFlames,
      sky.causewayBase,
      sky.guideStrips,
      sky.windVaneWing,
      sky.aetherPrismSolid,
      sky.aetherPrismCore,
      sky.windStreamRibbons,
      abyssal.gatehouseBase,
      abyssal.runeBands,
      abyssal.drawbridgeLeaf,
      abyssal.winchDrum,
      abyssal.unitHoistChain,
      abyssal.wardLanternGlow,
      abyssal.wardLanternAura,
    ],
  };
}

export function createSanctuaryBridgeModel(kind: SanctuaryBridgeKind): SanctuaryBridgeModelHandle {
  const kindIdx = resolveKindIndex(kind);
  const resolvedKind: SanctuaryBridgeKind = kindIdx >= 0 ? kind : 'dawn_arch_viaduct';

  const group = new THREE.Group();
  group.name = `sanctuary_bridge_standalone_${resolvedKind}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(`standalone_${resolvedKind}_solid_mat`, materials);

  let disposed = false;
  let lastTime = 0;

  if (resolvedKind === 'dawn_arch_viaduct') {
    const geos = buildDawnViaductGeos();
    geometries.push(geos.viaductBase, geos.lanternGlow, geos.lanternHalo, geos.watchBanner);
    const rig = instantiateDawnViaductRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateDawnViaductRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateDawnViaductRig(rig, safeTime, safeBlend, 0);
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

  if (resolvedKind === 'frost_suspension_span') {
    const geos = buildFrostSuspensionGeos();
    geometries.push(
      geos.towersAndCables,
      geos.swayingDeck,
      geos.brazierCores,
      geos.brazierFlames,
    );
    const rig = instantiateFrostSuspensionRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateFrostSuspensionRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateFrostSuspensionRig(rig, safeTime, safeBlend, 0);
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

  if (resolvedKind === 'sky_aether_causeway') {
    const geos = buildSkyCausewayGeos();
    geometries.push(
      geos.causewayBase,
      geos.guideStrips,
      geos.windVaneWing,
      geos.aetherPrismSolid,
      geos.aetherPrismCore,
      geos.windStreamRibbons,
    );
    const rig = instantiateSkyCausewayRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateSkyCausewayRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateSkyCausewayRig(rig, safeTime, safeBlend, 0);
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

  // 'abyssal_chain_drawbridge'
  const geos = buildAbyssalDrawbridgeGeos();
  geometries.push(
    geos.gatehouseBase,
    geos.runeBands,
    geos.drawbridgeLeaf,
    geos.winchDrum,
    geos.unitHoistChain,
    geos.wardLanternGlow,
    geos.wardLanternAura,
  );
  const rig = instantiateAbyssalDrawbridgeRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateAbyssalDrawbridgeRig(rig, 0, 1.0, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, activeBlend = 1.0): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
      lastTime = safeTime;
      animateAbyssalDrawbridgeRig(rig, safeTime, safeBlend, 0);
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
// 13. Pooled Zero-Allocation Sanctuary Bridges View (`SanctuaryBridgesView`)
// ============================================================================

interface PooledSanctuaryBridgeSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  activeFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  bridgeFactor: number;
  root: THREE.Group;
  dawn: DawnViaductRig;
  frost: FrostSuspensionRig;
  sky: SkyCausewayRig;
  abyssal: AbyssalDrawbridgeRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class SanctuaryBridgesView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledSanctuaryBridgeSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | SanctuaryBridgesViewOptions | null,
    opts?: SanctuaryBridgesViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: SanctuaryBridgesViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : SANCTUARY_BRIDGE_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : SANCTUARY_BRIDGE_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'SanctuaryBridgesViewRoot';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllSanctuaryBridgeGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'sanctuary_bridges_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `sanctuary_bridge_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const dawn = instantiateDawnViaductRig(
          geoSets.dawn,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const frost = instantiateFrostSuspensionRig(
          geoSets.frost,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const sky = instantiateSkyCausewayRig(
          geoSets.sky,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const abyssal = instantiateAbyssalDrawbridgeRig(
          geoSets.abyssal,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );

        dawn.root.visible = false;
        frost.root.visible = false;
        sky.root.visible = false;
        abyssal.root.visible = false;

        slotRoot.add(dawn.root, frost.root, sky.root, abyssal.root);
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
          activeFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          bridgeFactor: 0,
          root: slotRoot,
          dawn,
          frost,
          sky,
          abyssal,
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

  private resetSlot(slot: PooledSanctuaryBridgeSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.activeFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.bridgeFactor = 0;
    slot.root.visible = false;
    slot.dawn.root.visible = false;
    slot.frost.root.visible = false;
    slot.sky.root.visible = false;
    slot.abyssal.root.visible = false;
  }

  private bindSlot(
    slot: PooledSanctuaryBridgeSlot,
    entry: SanctuaryBridgeSlot,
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
    slot.activeFlag = Boolean(entry.active || entry.open);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.activeFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.bridgeFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.bridgeFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
    }

    slot.root.visible = true;
    slot.root.position.set(slot.x, slot.y, slot.z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.set(slot.scale, slot.scale, slot.scale);

    slot.dawn.root.visible = kindIdx === 0;
    slot.frost.root.visible = kindIdx === 1;
    slot.sky.root.visible = kindIdx === 2;
    slot.abyssal.root.visible = kindIdx === 3;

    const phase = slot.seed * TAU;
    slot.dawn.lanternHaloMat.uniforms.uPhase.value = phase;
    slot.frost.brazierFlameMat.uniforms.uPhase.value = phase;
    slot.sky.windStreamMat.uniforms.uPhase.value = phase;
    slot.abyssal.wardAuraMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledSanctuaryBridgeSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.bridgeFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateDawnViaductRig(slot.dawn, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateFrostSuspensionRig(slot.frost, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateSkyCausewayRig(slot.sky, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateAbyssalDrawbridgeRig(slot.abyssal, time, b, phase);
    }
  }

  setBridge(entry: SanctuaryBridgeSlot): boolean {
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

  removeBridge(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncBridges(
    entries: readonly SanctuaryBridgeSlot[],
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

  setBridgeActive(id: string, active: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.activeFlag = Boolean(active);
    if (snap) {
      slot.bridgeFactor = slot.activeFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.activeFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.bridgeFactor !== targetBlend) {
        const diff = targetBlend - slot.bridgeFactor;
        const rate = diff > 0 ? 2.4 : 1.6;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.bridgeFactor = targetBlend;
        } else {
          slot.bridgeFactor = clamp(slot.bridgeFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getBridgeFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].bridgeFactor;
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
