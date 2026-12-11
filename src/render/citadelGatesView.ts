// Sculpted 3D Monumental Citadel Gates & Portcullises (`CitadelGatesView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental grand citadel triumphal arches, fortified portcullises, aether pylon gates,
// and obsidian boss-vault thresholds across PeoplsCraft biomes (gate spans along X,
// players walk through along Z, front facing +Z, strict flush grounding minY = 0.0000,
// width ~5.5m-6.0m, height ~4.85m-5.05m):
//   1. Dawn Triumphal Arch (`dawn_triumphal_arch`, Sanctuary Royal Road,
//      ~5.6m W x 4.85m H, clear opening 2.6m W x 3.2m H, minY = 0.0000):
//      - Twin fluted Corinthian limestone pylon piers (x = +-2.05m, y = 0.00..3.65m) on
//        stepped beveled pedestals with 8 engaged fluted Corinthian columns, gilded acanthus
//        capitals, molded entablature frieze, and bronze laurel relief medallions.
//      - Grand coffered semicircular arch vault (R_in = 1.30m) with recessed coffer ribs,
//        13 alternating voussoir stones, tall keystone, stepped attic cornice, and a sculpted
//        12-ray gilded sunburst triumphal crest framed by bronze laurel-wreath garlands.
//      - Twin swinging openwork wrought-bronze gate leaves (`doorPivotL/R` at x = +-1.30m,
//        y = 0.08m, rotation.order = 'YXZ') with spear bars, sunburst split-medallion, and
//        locked pintle hinges swinging cleanly outward (0 -> +-1.36 rad) as gateFactor -> 1.
//      - Twin warm-amber archway braziers on grounded bronze tripod pedestals (`x = +-2.45m,
//        z = +0.86m`, `DAWN_BRAZIER_FRAG`, NormalBlending, <= 1.76 HDR).
//   2. Frost Iron Portcullis (`frost_iron_portcullis`, Frostpeak Keep Fortified Gatehouse,
//      ~5.8m W x 4.90m H, clear opening 2.5m W x 3.1m H, minY = 0.0000):
//      - Battered hexagonal dark-granite bastion towers (x = +-2.05m, y = 0.00..4.90m)
//        buttressed by tall faceted deep-sapphire glacial ice-fins, bolted iron straps,
//        arrow-slit embrasures, and crenellated stone machicolations.
//      - Recessed pointed Gothic dark-granite gatehouse archway & overhead open windlass
//        gallery housing a visible rotating forged-iron windlass drum (`windlassPivot`).
//      - Articulated forged silver-iron lattice portcullis (`2.42m W x 2.65m H`, 7 spear-
//        tipped vertical bars + 4 studded cross-rails, bottom spikes at y = 0.08m closed)
//        lifting smoothly (+1.68m) into the upper gatehouse slot with twin braided hoist
//        chains dynamically locked 0.000m from drum to top beam at all heights.
//      - Twin cryo-cyan bastion wall sconces (`x = +-1.95m, z = +0.96m, y = 2.15m`,
//        `CRYO_BRAZIER_FRAG`, NormalBlending, <= 1.76 HDR).
//   3. Tempest Aether Pylon Gate (`tempest_aether_pylon_gate`, Sky Citadel Entry Threshold,
//      ~5.8m W x 4.95m H, clear opening 3.0m W x 3.6m H, minY = 0.0000):
//      - Twin copper-banded storm-slate pylon towers (x = +-2.15m, y = 0.00..4.55m) on
//        stepped octagonal plinths bound by 4 cantilevered beveled antique-bronze & verdigris-
//        copper insulator rings, coiled copper induction ribs, and inward-leaning lightning-
//        conductor spires.
//      - Counter-spinning 4-blade gilded bronze anemometer wind-vane finial crowns
//        (`crownPivotL/R` at x = +-2.15m, y = 4.62m, centered at (0,0,0), rotation.order = 'YXZ').
//      - Organic non-uniform multi-frequency overhead plasma arc filaments bridging the
//        conductors (`TEMPEST_ARC_FRAG`, NormalBlending, depthWrite: false, <= 1.76 HDR).
//      - Parting translucent vertical cobalt-cyan & gold aether barrier veil halves
//        (`veilPivotL/R` + `AETHER_BARRIER_FRAG`, NormalBlending, depthWrite: false, <= 1.76 HDR)
//        retracting cleanly toward the pylons as gateFactor ramps 0 -> 1.
//   4. Nightlord Obsidian Gate (`nightlord_obsidian_gate`, Hollow Threshold Vault,
//      ~6.0m W x 5.05m H, clear opening 2.8m W x 3.5m H, minY = 0.0000):
//      - Twin colossal inward-canted volcanic-basalt monolith gate-pillars (x = +-2.15m,
//        y = 0.00..4.95m) inlaid with proud gold-and-violet glowing rune channels (<= 1.78 HDR)
//        and crowned by overarching pointed twin basalt horns curving to y = 5.05m without touching.
//      - Hovering counter-rotating & splitting Dark-Sun Eclipse Seal (`sealOuterPivot`,
//        `sealHalfPivotL`, `sealHalfPivotR`, centered at (0,0,0) before rotation,
//        rotation.order = 'YXZ'): locked together at y = 2.15m when closed, splitting apart
//        laterally (+-0.76m) and ascending (+1.25m to y = 3.40m) while counter-rotating open.
//      - Flowing dark-core crimson-amethyst & gold threshold wisps (`ECLIPSE_WISP_FRAG`,
//        NormalBlending, depthWrite: false, <= 1.78 HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed & swept geometry (zero raw cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`CITADEL_GATE_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, and
//     enforces isotropic linear luminance `<= 0.642` (strictly `< 0.65`) across ALL solid
//     piers, doors, portcullis bars, insulators, monoliths, crowns, and seal halves.
//   - Zero per-frame heap allocations inside `setGate`, `removeGate`, `syncGates`,
//     `setGateOpen`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type CitadelGateKind =
  | 'dawn_triumphal_arch'
  | 'frost_iron_portcullis'
  | 'tempest_aether_pylon_gate'
  | 'nightlord_obsidian_gate';

export const CITADEL_GATE_MAX_HDR = 1.8;
export const CITADEL_GATE_PROXIMITY_RADIUS = 14.0;
export const CITADEL_GATE_DEFAULT_POOL_SIZE = 8;
export const CITADEL_GATE_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const CITADEL_GATE_MAX_VERT_COLOR = 0.9;

export const CITADEL_GATE_KINDS: readonly CitadelGateKind[] = [
  'dawn_triumphal_arch',
  'frost_iron_portcullis',
  'tempest_aether_pylon_gate',
  'nightlord_obsidian_gate',
] as const;

export interface CitadelGateSpec {
  readonly kind: CitadelGateKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly spanWidth: number;
  readonly clearanceHeight: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const CITADEL_GATE_SPECS: Readonly<Record<CitadelGateKind, CitadelGateSpec>> = {
  dawn_triumphal_arch: {
    kind: 'dawn_triumphal_arch',
    label: 'Dawn Triumphal Arch',
    roleTheme: 'Sanctuary Royal Road',
    spanWidth: 5.6,
    clearanceHeight: 3.2,
    approxHeight: 4.85,
    accentHex: 0xf5b942,
  },
  frost_iron_portcullis: {
    kind: 'frost_iron_portcullis',
    label: 'Frost Iron Portcullis',
    roleTheme: 'Frostpeak Keep Fortified Gatehouse',
    spanWidth: 5.8,
    clearanceHeight: 3.1,
    approxHeight: 4.9,
    accentHex: 0x5ad8ff,
  },
  tempest_aether_pylon_gate: {
    kind: 'tempest_aether_pylon_gate',
    label: 'Tempest Aether Pylon Gate',
    roleTheme: 'Sky Citadel Entry Threshold',
    spanWidth: 5.8,
    clearanceHeight: 3.6,
    approxHeight: 4.95,
    accentHex: 0x4ec4ff,
  },
  nightlord_obsidian_gate: {
    kind: 'nightlord_obsidian_gate',
    label: 'Nightlord Obsidian Gate',
    roleTheme: 'Hollow Threshold Vault',
    spanWidth: 6.0,
    clearanceHeight: 3.5,
    approxHeight: 5.05,
    accentHex: 0xb852ff,
  },
};

export interface CitadelGateSlot {
  id: string;
  kind: CitadelGateKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  open?: boolean;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface CitadelGatesViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface CitadelGateModelHandle {
  readonly group: THREE.Group;
  readonly kind: CitadelGateKind;
  update(dt: number, time: number, gateFactor?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < CITADEL_GATE_TOP_CAP_MAX_LINEAR_LUMA (0.65)
const DAWN_EMBER_MAX_HDR = 1.72;
const DAWN_BRAZIER_MAX_HDR = 1.76;
const FROST_EMBER_MAX_HDR = 1.72;
const FROST_BRAZIER_MAX_HDR = 1.76;
const TEMPEST_CONDUIT_MAX_HDR = 1.74;
const TEMPEST_ARC_MAX_HDR = 1.76;
const TEMPEST_VEIL_MAX_HDR = 1.76;
const NIGHTLORD_RUNE_MAX_HDR = 1.78;
const NIGHTLORD_CLEFT_MAX_HDR = 1.78;
const NIGHTLORD_WISP_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'dawn_triumphal_arch':
      return 0;
    case 'frost_iron_portcullis':
      return 1;
    case 'tempest_aether_pylon_gate':
      return 2;
    case 'nightlord_obsidian_gate':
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
  maxVal = CITADEL_GATE_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, CITADEL_GATE_MAX_HDR));
  return c;
}

// ============================================================================
// 3. Citadel Gates Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Dawn Triumphal Arch (Ivory Limestone, Travertine, Wrought Bronze, Burnished Gold)
  limestoneIvory: { base: [0.66, 0.61, 0.51], rim: [0.82, 0.76, 0.65], ao: 0.28, spec: 0.18, rimStr: 0.36 },
  limestoneMid: { base: [0.53, 0.48, 0.39], rim: [0.73, 0.67, 0.57], ao: 0.32, spec: 0.18, rimStr: 0.38 },
  limestoneShadow: { base: [0.37, 0.33, 0.27], rim: [0.58, 0.52, 0.44], ao: 0.36, spec: 0.16, rimStr: 0.4 },
  travertineWarm: { base: [0.6, 0.52, 0.4], rim: [0.78, 0.7, 0.56], ao: 0.3, spec: 0.2, rimStr: 0.38 },
  burnishedGold: { base: [0.76, 0.58, 0.2], rim: [0.9, 0.76, 0.4], ao: 0.2, spec: 0.58, rimStr: 0.46 },
  wroughtBronze: { base: [0.43, 0.31, 0.16], rim: [0.72, 0.55, 0.3], ao: 0.26, spec: 0.52, rimStr: 0.48 },
  darkBronze: { base: [0.25, 0.18, 0.11], rim: [0.55, 0.42, 0.24], ao: 0.34, spec: 0.48, rimStr: 0.48 },
  laurelPatina: { base: [0.34, 0.44, 0.32], rim: [0.58, 0.7, 0.52], ao: 0.28, spec: 0.42, rimStr: 0.44 },

  // 2. Frost Iron Portcullis (Dark Alpine Granite, Sapphire Glacial Ice, Forged Silver-Iron)
  graniteDark: { base: [0.21, 0.25, 0.31], rim: [0.45, 0.53, 0.65], ao: 0.36, spec: 0.2, rimStr: 0.44 },
  graniteMid: { base: [0.32, 0.37, 0.44], rim: [0.56, 0.64, 0.76], ao: 0.32, spec: 0.22, rimStr: 0.42 },
  graniteFrost: { base: [0.46, 0.52, 0.6], rim: [0.7, 0.78, 0.88], ao: 0.28, spec: 0.24, rimStr: 0.4 },
  glacialSapphire: { base: [0.13, 0.38, 0.68], rim: [0.46, 0.8, 0.94], ao: 0.24, spec: 0.56, rimStr: 0.54 },
  deepGlacialIce: { base: [0.08, 0.23, 0.5], rim: [0.36, 0.68, 0.9], ao: 0.28, spec: 0.58, rimStr: 0.56 },
  forgedSilverIron: { base: [0.48, 0.54, 0.62], rim: [0.78, 0.84, 0.92], ao: 0.26, spec: 0.58, rimStr: 0.48 },
  darkWroughtIron: { base: [0.2, 0.23, 0.29], rim: [0.5, 0.58, 0.7], ao: 0.32, spec: 0.54, rimStr: 0.5 },
  hoistChainIron: { base: [0.34, 0.39, 0.46], rim: [0.66, 0.74, 0.84], ao: 0.28, spec: 0.56, rimStr: 0.5 },

  // 3. Tempest Aether Pylon Gate (Storm Slate, Antique Bronze, Verdigris Copper, Gilded Vane)
  stormSlateDark: { base: [0.19, 0.23, 0.31], rim: [0.43, 0.52, 0.66], ao: 0.36, spec: 0.22, rimStr: 0.44 },
  stormSlateMid: { base: [0.28, 0.33, 0.42], rim: [0.54, 0.63, 0.77], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  stormSlateBevel: { base: [0.39, 0.45, 0.54], rim: [0.65, 0.73, 0.85], ao: 0.28, spec: 0.26, rimStr: 0.42 },
  verdigrisCopper: { base: [0.18, 0.47, 0.45], rim: [0.46, 0.77, 0.74], ao: 0.26, spec: 0.46, rimStr: 0.48 },
  antiqueCopper: { base: [0.58, 0.34, 0.18], rim: [0.83, 0.57, 0.34], ao: 0.24, spec: 0.56, rimStr: 0.48 },
  insulatorBronze: { base: [0.45, 0.33, 0.17], rim: [0.74, 0.58, 0.33], ao: 0.26, spec: 0.52, rimStr: 0.48 },
  gildedAnemometer: { base: [0.77, 0.6, 0.22], rim: [0.9, 0.78, 0.42], ao: 0.2, spec: 0.58, rimStr: 0.48 },
  conductorSteel: { base: [0.36, 0.44, 0.56], rim: [0.66, 0.78, 0.92], ao: 0.26, spec: 0.58, rimStr: 0.5 },

  // 4. Nightlord Obsidian Gate (Volcanic Basalt, Fractured Obsidian, Eclipse Gold, Amethyst Metal)
  volcanicBasalt: { base: [0.15, 0.14, 0.19], rim: [0.39, 0.34, 0.5], ao: 0.34, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.23, 0.21, 0.27], rim: [0.48, 0.43, 0.58], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  obsidianPitch: { base: [0.09, 0.08, 0.14], rim: [0.48, 0.3, 0.7], ao: 0.32, spec: 0.56, rimStr: 0.56 },
  obsidianFacet: { base: [0.14, 0.12, 0.21], rim: [0.56, 0.38, 0.78], ao: 0.3, spec: 0.54, rimStr: 0.54 },
  eclipseGold: { base: [0.73, 0.55, 0.2], rim: [0.9, 0.74, 0.38], ao: 0.22, spec: 0.58, rimStr: 0.48 },
  amethystBronze: { base: [0.33, 0.18, 0.48], rim: [0.7, 0.42, 0.88], ao: 0.26, spec: 0.54, rimStr: 0.54 },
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, CITADEL_GATE_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, CITADEL_GATE_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, CITADEL_GATE_MAX_VERT_COLOR) : 0;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, CITADEL_GATE_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, CITADEL_GATE_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, CITADEL_GATE_MAX_VERT_COLOR);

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
    let r = clamp(lerp(edgeTone[0], coreTone[0], face), 0, CITADEL_GATE_MAX_VERT_COLOR);
    let g = clamp(lerp(edgeTone[1], coreTone[1], face), 0, CITADEL_GATE_MAX_VERT_COLOR);
    let b = clamp(lerp(edgeTone[2], coreTone[2], face), 0, CITADEL_GATE_MAX_VERT_COLOR);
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
 * `halfThicknesses` spans `b`.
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
 * Faceted beveled torus ring in XZ plane (medallion wreaths, eclipse rune rings, insulator collars).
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
 * Tapered faceted spire/blade/shard rising from `y = 0` to `y = height`.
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
 * Thick faceted beveled semicircular Dark-Sun seal half centered strictly around `(0, 0, 0)`
 * in the XY plane (`side = -1` for left half `x <= 0`, `side = +1` for right half `x >= 0`).
 * Features a sculpted jagged fracture cleft edge along `x = 0` so both halves interlock cleanly.
 */
function buildRawFracturedSemiDisc(
  radius: number,
  halfDepth: number,
  side: -1 | 1,
  arcSegs = 14,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  // Perimeter points in XY: outer semicircular arc + jagged cleft diameter edge
  const outerPts: [number, number][] = [];
  const innerPts: [number, number][] = [];

  // Arc from bottom (0, -R) through outer equator (side * R, 0) to top (0, +R)
  for (let i = 0; i <= arcSegs; i++) {
    const t = i / arcSegs;
    const a = lerp(-Math.PI * 0.5, Math.PI * 0.5, t);
    const x = side * Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    outerPts.push([x, y]);
  }
  // Cleft edge descending from top (0, +R) to bottom (0, -R) with subtle interlocking zig
  const cleftSteps = 6;
  for (let i = 1; i < cleftSteps; i++) {
    const t = i / cleftSteps;
    const y = lerp(radius * 0.86, -radius * 0.86, t);
    const zig = (i % 2 === 0 ? 0.036 : -0.024) * side;
    outerPts.push([zig, y]);
  }

  const n = outerPts.length;
  const bevelScale = 0.86;
  const cx = side * radius * 0.42;
  for (let i = 0; i < n; i++) {
    const px = outerPts[i][0];
    const py = outerPts[i][1];
    innerPts.push([lerp(cx, px, bevelScale), py * bevelScale]);
  }

  const zMid = halfDepth * 0.58;
  const zFace = halfDepth;

  // 4 rings: front bevel face (0..n-1), front rim (n..2n-1), back rim (2n..3n-1), back bevel face (3n..4n-1)
  for (let i = 0; i < n; i++) pos.push(innerPts[i][0], innerPts[i][1], zFace);
  for (let i = 0; i < n; i++) pos.push(outerPts[i][0], outerPts[i][1], zMid);
  for (let i = 0; i < n; i++) pos.push(outerPts[i][0], outerPts[i][1], -zMid);
  for (let i = 0; i < n; i++) pos.push(innerPts[i][0], innerPts[i][1], -zFace);

  const flip = side < 0;
  const pushTri = (a: number, b: number, c: number) => {
    if (flip) idx.push(a, c, b);
    else idx.push(a, b, c);
  };

  for (let ring = 0; ring < 3; ring++) {
    const rA = ring * n;
    const rB = (ring + 1) * n;
    for (let i = 0; i < n; i++) {
      const iN = (i + 1) % n;
      pushTri(rA + i, rB + i, rA + iN);
      pushTri(rA + iN, rB + i, rB + iN);
    }
  }

  // Front & back cap centers
  const frontC = pos.length / 3;
  pos.push(cx, 0, zFace + 0.018);
  for (let i = 0; i < n; i++) {
    const iN = (i + 1) % n;
    pushTri(frontC, i, iN);
  }

  const backC = pos.length / 3;
  pos.push(cx, 0, -zFace - 0.018);
  const backRow = 3 * n;
  for (let i = 0; i < n; i++) {
    const iN = (i + 1) % n;
    pushTri(backC, backRow + iN, backRow + i);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Crossed & curved UV-mapped flame shells (`position + normal + uv`, WebGL2 safe)
 * seated at `y = 0..height` for archway braziers and bastion sconces.
 */
function buildUvFlameCluster(
  radius: number,
  height: number,
  shells = 3,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const ySegs = 8;
  const xSegs = 6;
  let vertBase = 0;

  for (let sh = 0; sh < shells; sh++) {
    const yaw = (sh / shells) * Math.PI;
    const cY = Math.cos(yaw);
    const sY = Math.sin(yaw);
    const hScale = 1.0 - sh * 0.08;
    const rScale = 1.0 - sh * 0.06;
    const stride = xSegs + 1;

    for (let iy = 0; iy <= ySegs; iy++) {
      const v = iy / ySegs;
      const y = v * height * hScale;
      const widthEnv = Math.sin(Math.pow(v, 0.72) * Math.PI) * radius * rScale;
      const bow = Math.sin(v * Math.PI) * radius * 0.14 * (sh % 2 === 0 ? 1 : -1);
      for (let ix = 0; ix <= xSegs; ix++) {
        const u = ix / xSegs;
        const lx = (u - 0.5) * 2.0 * widthEnv;
        const lz = bow * (1.0 - Math.abs(u - 0.5) * 1.4);
        pos.push(lx * cY - lz * sY, y, lx * sY + lz * cY);
        uvs.push(u, v);
      }
    }

    for (let iy = 0; iy < ySegs; iy++) {
      const rA = vertBase + iy * stride;
      const rB = vertBase + (iy + 1) * stride;
      for (let ix = 0; ix < xSegs; ix++) {
        idx.push(rA + ix, rA + ix + 1, rB + ix);
        idx.push(rA + ix + 1, rB + ix + 1, rB + ix);
      }
    }

    vertBase += (ySegs + 1) * stride;
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * UV-mapped 3D ribbon strip swept along any 3D polyline with perpendicular width vector.
 * Pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvRibbonAlongCurve(
  points: readonly (readonly [number, number, number])[],
  halfWidth: number,
  widthAxis: readonly [number, number, number] = [0, 1, 0],
): THREE.BufferGeometry {
  const nPts = points.length;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  const wx = widthAxis[0];
  const wy = widthAxis[1];
  const wz = widthAxis[2];
  const wLen = Math.hypot(wx, wy, wz) || 1;
  const nwx = wx / wLen;
  const nwy = wy / wLen;
  const nwz = wz / wLen;

  for (let i = 0; i < nPts; i++) {
    const v = nPts > 1 ? i / (nPts - 1) : 0;
    const p = points[i];
    const hw = halfWidth * (0.48 + 0.52 * Math.sin(v * Math.PI));
    pos.push(p[0] - nwx * hw, p[1] - nwy * hw, p[2] - nwz * hw);
    uvs.push(0, v);
    pos.push(p[0] + nwx * hw, p[1] + nwy * hw, p[2] + nwz * hw);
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
 * Gently bowed vertical UV energy curtain panel centered around local `x = 0`
 * (`u = 0` at pylon edge `-dir * width/2`, `u = 1` at parting center seam `+dir * width/2`),
 * height `y = 0..height`, pure `position + normal + uv` (WebGL2 safe).
 */
function buildUvCurtainPanel(
  width: number,
  height: number,
  dir: -1 | 1,
  bowZ = 0.08,
  xSegs = 12,
  ySegs = 14,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = xSegs + 1;

  for (let iy = 0; iy <= ySegs; iy++) {
    const v = iy / ySegs;
    const y = v * height;
    const archTrim = 1.0 - 0.04 * Math.sin(v * Math.PI);
    for (let ix = 0; ix <= xSegs; ix++) {
      const u = ix / xSegs; // 0 at pylon edge, 1 at center seam
      const x = dir * (u - 0.5) * width * archTrim;
      const z = Math.sin(u * Math.PI * 0.5) * Math.sin(v * Math.PI) * bowZ;
      pos.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < ySegs; iy++) {
    const rA = iy * stride;
    const rB = (iy + 1) * stride;
    for (let ix = 0; ix < xSegs; ix++) {
      if (dir > 0) {
        idx.push(rA + ix, rA + ix + 1, rB + ix);
        idx.push(rA + ix + 1, rB + ix + 1, rB + ix);
      } else {
        idx.push(rA + ix, rB + ix, rA + ix + 1);
        idx.push(rA + ix + 1, rB + ix, rB + ix + 1);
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

const CITADEL_GATE_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Dawn Triumphal Arch: Ragged Multi-Tongue Warm-Amber Brazier Flames (`<= 1.76` HDR)
const DAWN_BRAZIER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uGate;
uniform vec3 uCoreAmber;
uniform vec3 uOuterFlame;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uGate, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 3.4 + uPhase;

  float sway = sin(v * 6.2 - t * 1.9) * 0.14 * v + cos(v * 11.4 - t * 2.7) * 0.06 * v;
  float x = (u - 0.5) * 2.0 + sway;
  float tongue = 0.68
    + 0.20 * sin(u * 15.707 + v * 5.0 - t * 2.4)
    + 0.12 * cos(u * 25.132 - v * 8.0 + t * 3.1);
  float widthLim = max(0.08, (1.0 - pow(v, 0.82)) * tongue);
  float radial = abs(x) / widthLim;

  float body = smoothstep(1.0, 0.18, radial) * smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.76, 1.0, v));
  float innerCore = exp(-radial * radial * 3.6) * (1.0 - smoothstep(0.45, 0.88, v));
  float flicker = 0.84 + 0.16 * sin(t * 4.3 + v * 4.0);

  float energy = body * flicker * (0.72 + 0.28 * k);
  if (energy < 0.03) discard;

  vec3 col = mix(uOuterFlame, uCoreAmber, clamp(innerCore * 1.15 + (1.0 - v) * 0.35, 0.0, 1.0)) * (0.74 + 0.26 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.58 + 0.24 * k), 0.0, 0.82);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2. Frost Iron Portcullis: Crisp Icy-Cyan Bastion Sconce Flames (`<= 1.76` HDR)
const CRYO_BRAZIER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uGate;
uniform vec3 uIceCore;
uniform vec3 uCyanFlame;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uGate, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 3.1 + uPhase;

  float drift = sin(v * 7.4 - t * 2.2) * 0.12 * v + sin(v * 13.0 + t * 1.5) * 0.05 * v;
  float x = (u - 0.5) * 2.0 + drift;
  float spire = 0.66
    + 0.22 * sin(u * 18.849 - t * 2.6 + v * 4.2)
    + 0.12 * cos(u * 28.274 + t * 2.1 - v * 6.5);
  float widthLim = max(0.08, (1.0 - pow(v, 0.78)) * spire);
  float radial = abs(x) / widthLim;

  float body = smoothstep(1.0, 0.16, radial) * smoothstep(0.0, 0.10, v) * (1.0 - smoothstep(0.78, 1.0, v));
  float frostyCore = exp(-radial * radial * 4.2) * (1.0 - smoothstep(0.42, 0.86, v));
  float shimmer = 0.82 + 0.18 * cos(t * 3.8 - v * 6.0);

  float energy = body * shimmer * (0.72 + 0.28 * k);
  if (energy < 0.03) discard;

  vec3 col = mix(uCyanFlame, uIceCore, clamp(frostyCore * 1.2 + (1.0 - v) * 0.28, 0.0, 1.0)) * (0.74 + 0.26 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.56 + 0.24 * k), 0.0, 0.80);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3a. Tempest Aether Pylon Gate: Organic Non-Uniform Overhead Plasma Arc Filaments (`<= 1.76` HDR)
const TEMPEST_ARC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uGate;
uniform vec3 uCobaltCore;
uniform vec3 uCyanGlow;
uniform vec3 uGoldThread;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uGate, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 3.2 + uPhase;

  // Multi-frequency organic domain-warped curve (zero uniform sawtooth zigzags)
  float env = sin(v * 3.14159265);
  float w1 = sin(v * 7.3 - t * 2.1 + sin(v * 4.1 + t * 0.9) * 0.85) * 0.24;
  float w2 = cos(v * 15.7 + t * 2.9 - cos(v * 6.3 - t * 1.4) * 0.65) * 0.11;
  float w3 = sin(v * 23.1 - t * 3.8) * 0.045;
  float center = (w1 + w2 + w3) * env;

  float laneA = abs((u - 0.5) * 2.0 - center);
  float laneB = abs((u - 0.5) * 2.0 + center * 0.72 + sin(v * 11.2 + t * 2.4) * 0.14 * env);

  float mainArc = exp(-laneA * laneA * 18.0);
  float haloArc = exp(-laneA * laneA * 4.5) * 0.52;
  float twinArc = exp(-laneB * laneB * 22.0) * 0.72;

  float pulse = 0.68 + 0.32 * sin(v * 9.0 - t * 3.4) * cos(v * 5.0 + t * 1.7);
  float crossMask = 1.0 - smoothstep(0.82, 1.0, abs(u - 0.5) * 2.0);
  float endCap = smoothstep(0.0, 0.08, v) * (1.0 - smoothstep(0.92, 1.0, v));

  float energy = (mainArc + haloArc + twinArc) * pulse * crossMask * endCap * (0.58 + 0.42 * k);
  if (energy < 0.025) discard;

  vec3 col = uCobaltCore * haloArc
    + uCyanGlow * mainArc * (0.76 + 0.24 * k)
    + uGoldThread * twinArc * (0.72 + 0.28 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.44 + 0.34 * k), 0.0, 0.78);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3b. Tempest Aether Pylon Gate: Parting Translucent Vertical Aether Barrier Veil (`<= 1.76` HDR)
const AETHER_BARRIER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uGate;
uniform vec3 uVeilCobalt;
uniform vec3 uVeilCyan;
uniform vec3 uVeilGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uGate, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0); // 0 = pylon anchor, 1 = parting seam edge
  float v = clamp(vUv.y, 0.0, 1.0); // 0 = bottom, 1 = top
  float t = uTime * 2.1 + uPhase;

  float vertFade = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.84, 1.0, v));
  float pylonEdge = smoothstep(0.0, 0.08, u);

  // Flowing organic vertical energy ribbons + glowing leading edge seam
  float warp = sin(v * 8.5 - t * 1.8 + sin(u * 6.283 + t * 1.1) * 0.9) * 0.5 + 0.5;
  float stream = 0.55 + 0.45 * sin(u * 14.0 + warp * 2.4 - t * 1.5);
  float seamGlow = exp(-pow((1.0 - u) * 7.5, 2.0));
  float goldFilament = exp(-pow(sin(u * 9.424 + v * 3.6 - t * 1.3) * 3.8, 2.0)) * 0.55;

  float closedFill = lerp_veil(0.42, 0.18, k);
  float body = (closedFill * stream + seamGlow * 0.88 + goldFilament * 0.64) * vertFade * pylonEdge;
  if (body < 0.025) discard;

  vec3 col = mix(uVeilCobalt, uVeilCyan, clamp(warp * 0.65 + seamGlow * 0.55, 0.0, 1.0))
    + uVeilGold * (goldFilament * 0.62 + seamGlow * 0.34);
  col = min(col, vec3(1.8));
  float alpha = clamp(body * (0.48 - 0.12 * k), 0.0, 0.58);
  gl_FragColor = vec4(col, alpha);
}
`.replace('lerp_veil(0.42, 0.18, k)', 'mix(0.42, 0.18, k)');

// 4. Nightlord Obsidian Gate: Dark-Core Crimson-Amethyst & Gold Threshold Wisps (`<= 1.78` HDR)
const ECLIPSE_WISP_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uGate;
uniform vec3 uDarkCore;
uniform vec3 uCrimsonAmethyst;
uniform vec3 uEclipseGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uGate, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.0 + uPhase;

  float endEnv = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.84, 1.0, v));
  float drift = sin(v * 6.8 - t * 1.6 + sin(v * 3.7 + t * 0.8) * 0.9) * 0.22
    + cos(v * 11.4 + t * 1.2) * 0.08;
  float dist = abs((u - 0.5) * 2.0 + drift);

  // Dark-core interior + razor-thin crimson-amethyst & gold luminous rim
  float darkCore = exp(-dist * dist * 11.0);
  float rimBand = pow(clamp(1.0 - abs(dist - 0.34) * 3.4, 0.0, 1.0), 2.0);
  float goldEdge = pow(clamp(1.0 - abs(dist - 0.22) * 6.5, 0.0, 1.0), 2.2);
  float surge = 0.66 + 0.34 * sin(v * 9.5 - t * 2.5);
  float crossMask = 1.0 - smoothstep(0.84, 1.0, abs(u - 0.5) * 2.0);

  float shape = clamp(darkCore * 0.72 + rimBand * 0.92 + goldEdge * 0.86, 0.0, 1.0);
  float energy = endEnv * crossMask * shape * surge * (0.56 + 0.44 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uDarkCore, uCrimsonAmethyst, clamp(rimBand * 1.15, 0.0, 1.0))
    + uEclipseGold * goldEdge * (0.68 + 0.32 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.44 + 0.30 * k), 0.0, 0.74);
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
    color: makeClampedColor(r, g, b, Math.min(maxHdr, CITADEL_GATE_MAX_HDR)),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Gate 1: Dawn Triumphal Arch (`dawn_triumphal_arch`)
// ============================================================================

interface DawnTriumphalGeos {
  archStone: THREE.BufferGeometry;
  brazierEmberGlow: THREE.BufferGeometry;
  doorLeafL: THREE.BufferGeometry;
  doorLeafR: THREE.BufferGeometry;
  brazierFlames: THREE.BufferGeometry;
}

interface DawnTriumphalRig {
  root: THREE.Group;
  doorPivotL: THREE.Group;
  doorPivotR: THREE.Group;
  emberMat: THREE.MeshBasicMaterial;
  brazierFlameMat: THREE.ShaderMaterial;
  brazierFlameMesh: THREE.Mesh;
}

function buildDawnGateLeafGeo(dir: -1 | 1): THREE.BufferGeometry {
  // Built in local pivot space: hinge stile at x = 0, swinging edge at x = dir * 1.26,
  // vertical span y = 0.00..2.94 (pivot mounted at y = 0.08 -> world bottom = 0.08m >= 0.06m).
  const parts: THREE.BufferGeometry[] = [];
  const leafW = 1.26;

  // Heavy bronze hinge stile (x = 0) with 3 pintle barrel sleeves locked onto pier jamb
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.055 },
        { y: 0.08, rx: 0.064 },
        { y: 1.88, rx: 0.058 },
        { y: 1.96, rx: 0.048 },
      ],
      10,
    ),
    TONE.darkBronze,
    dir * 0.03,
    0,
    0,
  );
  const pintleYs = [0.24, 1.06, 1.84];
  for (let i = 0; i < pintleYs.length; i++) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: -0.075, rx: 0.076 },
          { y: -0.05, rx: 0.086 },
          { y: 0.05, rx: 0.086 },
          { y: 0.075, rx: 0.076 },
        ],
        12,
      ),
      TONE.burnishedGold,
      0,
      pintleYs[i],
      0,
    );
  }

  // Meeting stile at x = dir * 1.24 (rises to arch apex height y = 2.94m!)
  placeTonePart(
    parts,
    buildRawChamferedBlock(0.085, 2.92, 0.085, 0.018),
    TONE.wroughtBronze,
    dir * (leafW - 0.042),
    0.0,
    0,
  );

  // Lower solid bronze kick-panel (y = 0.00..0.52m) with burnished-gold inset relief frame
  placeTonePart(
    parts,
    buildRawChamferedBlock(leafW - 0.06, 0.52, 0.065, 0.016),
    TONE.darkBronze,
    dir * (leafW * 0.5),
    0.0,
    0,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(leafW - 0.24, 0.32, 0.086, 0.014),
    TONE.burnishedGold,
    dir * (leafW * 0.5),
    0.1,
    0,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(leafW - 0.34, 0.22, 0.094, 0.012),
    TONE.wroughtBronze,
    dir * (leafW * 0.5),
    0.15,
    0,
  );

  // Mid horizontal lock-rail (y = 1.24..1.38m) + upper transom rail (y = 1.88..1.98m)
  placeTonePart(
    parts,
    buildRawChamferedBlock(leafW - 0.04, 0.13, 0.08, 0.016),
    TONE.wroughtBronze,
    dir * (leafW * 0.5),
    1.24,
    0,
  );
  placeTonePart(
    parts,
    buildRawChamferedBlock(leafW - 0.06, 0.095, 0.072, 0.014),
    TONE.burnishedGold,
    dir * (leafW * 0.5),
    1.88,
    0,
  );

  // Arched top rail curving gracefully from hinge (x = 0, y = 1.94m) to meeting stile apex (x = dir*1.24, y = 2.94m)
  const archPts: [number, number, number][] = [];
  const archHW: number[] = [];
  const archHT: number[] = [];
  const aSegs = 12;
  for (let i = 0; i <= aSegs; i++) {
    const t = i / aSegs;
    const ang = lerp(Math.PI, Math.PI * 0.5, t); // cos = -1..0, sin = 0..1
    const ax = dir * (leafW * (1 + Math.cos(ang)));
    const ay = 1.92 + Math.sin(ang) * 1.02;
    archPts.push([ax, ay, 0]);
    archHW.push(0.052);
    archHT.push(0.042);
  }
  placeTonePart(
    parts,
    buildRawSweptRib(archPts, archHW, archHT, { bevelRatio: 0.3, refAxis: [0, 0, 1] }),
    TONE.wroughtBronze,
  );

  // 5 vertical forged bronze spear-bars + gilded spearhead tips following the arch profile
  const spearFrac = [0.16, 0.32, 0.5, 0.68, 0.84];
  for (let i = 0; i < spearFrac.length; i++) {
    const f = spearFrac[i];
    const sx = dir * (leafW * f);
    const dx = 1 - f;
    const archTopY = 1.92 + Math.sqrt(Math.max(0.02, 1 - dx * dx)) * 1.0;
    const shaftH = Math.max(1.4, archTopY - 0.52);
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.48, rx: 0.022 },
          { y: 0.48 + shaftH * 0.5, rx: 0.02 },
          { y: 0.48 + shaftH, rx: 0.022 },
        ],
        8,
      ),
      TONE.wroughtBronze,
      sx,
      0,
      0,
    );
    // Ornamental bronze collar + gilded spearhead tip beneath arch rail
    placeTonePart(
      parts,
      buildRawTaperedSpire(0.042, 0.024, 0.19, 6),
      TONE.burnishedGold,
      sx,
      Math.max(1.55, archTopY - 0.24),
      0,
    );
  }

  // Split central openwork gilded sunburst ring-medallion on meeting stile (y = 1.62m)
  const medPts: [number, number, number][] = [];
  const medHW: number[] = [];
  const medHT: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = lerp(-Math.PI * 0.5, Math.PI * 0.5, i / 10);
    const mx = dir * (leafW - 0.02 - Math.cos(a) * 0.34);
    const my = 1.6 + Math.sin(a) * 0.34;
    medPts.push([mx, my, 0]);
    medHW.push(0.03);
    medHT.push(0.036);
  }
  placeTonePart(
    parts,
    buildRawSweptRib(medPts, medHW, medHT, { bevelRatio: 0.28, refAxis: [0, 0, 1] }),
    TONE.burnishedGold,
  );
  // Radial sunburst spokes inside the medallion half
  for (let r = 0; r < 5; r++) {
    const a = lerp(-Math.PI * 0.38, Math.PI * 0.38, r / 4);
    const x0 = dir * (leafW - 0.04);
    const y0 = 1.6;
    const x1 = dir * (leafW - 0.02 - Math.cos(a) * 0.31);
    const y1 = 1.6 + Math.sin(a) * 0.31;
    placeTonePart(
      parts,
      buildRawCurvedTube(
        [
          [x0, y0, 0],
          [x1, y1, 0],
        ],
        0.016,
        6,
      ),
      TONE.burnishedGold,
    );
  }

  // Sculpted bronze ring-pull handles on both front (+Z) and back (-Z) faces
  for (const sz of [-1, 1] as const) {
    placeTonePart(
      parts,
      buildRawFacetedRing(0.085, 0.018, 6, 12),
      TONE.burnishedGold,
      dir * (leafW - 0.19),
      1.26,
      sz * 0.068,
      Math.PI * 0.5,
      0,
      0,
    );
  }

  return mergeSculptedGeos(parts, true, false);
}

function buildDawnTriumphalGeos(): DawnTriumphalGeos {
  const stoneParts: THREE.BufferGeometry[] = [];
  const emberParts: THREE.BufferGeometry[] = [];

  // 1) Twin Fluted Corinthian Limestone Pylon Piers (`x = +-2.05m`, `y = 0.00..3.65m`, flush minY = 0)
  for (const side of [-1, 1] as const) {
    const px = side * 2.05;

    // Stepped beveled ivory-limestone pedestal plinth (`y = 0.00..0.66m`, grounded flush)
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(1.54, 0.2, 1.42, 0.05),
      TONE.limestoneShadow,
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
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(1.42, 0.36, 1.3, 0.045),
      TONE.limestoneMid,
      px,
      0.18,
      0,
    );
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(1.5, 0.14, 1.38, 0.036),
      TONE.limestoneIvory,
      px,
      0.52,
      0,
    );

    // Main sculpted pier core (`y = 0.64..3.32m`, inner jamb face at x = +-1.38m)
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(1.32, 2.68, 1.14, 0.045),
      TONE.limestoneIvory,
      px,
      0.64,
      0,
    );

    // Inner bronze pintle-hinge jamb pilasters (`x = +-1.34m`, locking leaf hinges cleanly)
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.11, 2.0, 0.24, 0.022),
      TONE.darkBronze,
      side * 1.35,
      0.02,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );

    // Impost arch-springing molding wrapping the pier (`y = 1.90..2.06m`)
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(1.44, 0.15, 1.24, 0.032),
      TONE.travertineWarm,
      px,
      1.9,
      0,
    );

    // Paired Engaged Fluted Corinthian Columns flanking front (+Z) & rear (-Z) pier faces (4 per pier = 8 total)
    const colOffsetsX = [-0.48, 0.48];
    const colOffsetsZ = [-0.57, 0.57];
    for (let cxI = 0; cxI < colOffsetsX.length; cxI++) {
      for (let czI = 0; czI < colOffsetsZ.length; czI++) {
        const cx = px + colOffsetsX[cxI];
        const cz = colOffsetsZ[czI];

        // Attic torus/scotia base (`y = 0.64..0.82m`)
        placeTonePart(
          stoneParts,
          buildRawTurnedLoft(
            [
              { y: 0.64, rx: 0.185 },
              { y: 0.7, rx: 0.175 },
              { y: 0.74, rx: 0.15 },
              { y: 0.79, rx: 0.165 },
              { y: 0.83, rx: 0.145 },
            ],
            14,
          ),
          TONE.limestoneMid,
          cx,
          0,
          cz,
        );

        // 12-flute tapered Corinthian shaft (`y = 0.82..2.98m`)
        placeTonePart(
          stoneParts,
          buildRawTurnedLoft(
            [
              { y: 0.82, rx: 0.145, fluteAmp: 0.075 },
              { y: 1.54, rx: 0.138, fluteAmp: 0.075 },
              { y: 2.32, rx: 0.128, fluteAmp: 0.075 },
              { y: 2.98, rx: 0.122, fluteAmp: 0.07 },
            ],
            24,
            { fluteLobes: 12 },
          ),
          TONE.limestoneIvory,
          cx,
          0,
          cz,
        );

        // Sculpted gilded Corinthian capital (flared acanthus bell + volutes + abacus, `y = 2.96..3.28m`)
        placeTonePart(
          stoneParts,
          buildRawTurnedLoft(
            [
              { y: 2.96, rx: 0.135, fluteAmp: 0.04 },
              { y: 3.05, rx: 0.165, fluteAmp: 0.11 },
              { y: 3.16, rx: 0.2, fluteAmp: 0.13 },
              { y: 3.24, rx: 0.215, fluteAmp: 0.06 },
            ],
            16,
            { fluteLobes: 8 },
          ),
          TONE.burnishedGold,
          cx,
          0,
          cz,
        );
        placeTonePart(
          stoneParts,
          buildRawChamferedBlock(0.4, 0.065, 0.4, 0.018),
          TONE.limestoneIvory,
          cx,
          3.22,
          cz,
        );
      }
    }

    // Pier Relief Niches & Bronze Laurel Relief Medallions on front & rear faces
    for (const sz of [-1, 1] as const) {
      const fz = sz * 0.59;
      // Recessed bronze wreath ring + solar boss at y = 1.72m
      placeTonePart(
        stoneParts,
        buildRawFacetedRing(0.24, 0.036, 8, 16),
        TONE.laurelPatina,
        px,
        1.72,
        fz,
        Math.PI * 0.5,
        0,
        0,
      );
      placeTonePart(
        stoneParts,
        buildRawTurnedLoft(
          [
            { y: -0.05, rx: 0.12 },
            { y: 0.0, rx: 0.135 },
            { y: 0.06, rx: 0.06 },
            { y: 0.08, rx: 0.01 },
          ],
          10,
        ),
        TONE.burnishedGold,
        px,
        1.72,
        fz + sz * 0.02,
        sz * Math.PI * 0.5,
        0,
        0,
      );
      // Flanking vertical bronze spear-finial trim on pier face
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.44, 0.62, 0.06, 0.014),
        TONE.travertineWarm,
        px,
        2.3,
        fz - sz * 0.01,
      );
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.32, 0.48, 0.075, 0.012),
        TONE.wroughtBronze,
        px,
        2.37,
        fz,
      );
    }

    // Twin Grounded Tripod Brazier Pedestals (`x = +-2.45m, z = +0.86m, y = 0.00..1.45m`)
    const bx = side * 2.45;
    const bz = 0.86;
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.34 },
          { y: 0.11, rx: 0.32 },
          { y: 0.16, rx: 0.27 },
        ],
        6,
      ),
      TONE.limestoneShadow,
      bx,
      0.0,
      bz,
      0,
      Math.PI / 6,
      0,
      1,
      1,
      1,
      true,
    );
    // 3 curved bronze tripod legs rising to brazier bowl
    for (let leg = 0; leg < 3; leg++) {
      const a = (leg / 3) * TAU + Math.PI / 6;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      placeTonePart(
        stoneParts,
        buildRawCurvedTube(
          [
            [bx + ca * 0.24, 0.14, bz + sa * 0.24],
            [bx + ca * 0.16, 0.56, bz + sa * 0.16],
            [bx + ca * 0.12, 0.92, bz + sa * 0.12],
            [bx + ca * 0.25, 1.24, bz + sa * 0.25],
          ],
          [0.036, 0.028, 0.026, 0.032],
          8,
        ),
        TONE.wroughtBronze,
      );
    }
    // Central bronze stabilizer ring + gadrooned brazier bowl (`y = 1.16..1.45m`)
    placeTonePart(
      stoneParts,
      buildRawFacetedRing(0.15, 0.024, 6, 12),
      TONE.burnishedGold,
      bx,
      0.74,
      bz,
    );
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 1.12, rx: 0.12 },
          { y: 1.22, rx: 0.24, fluteAmp: 0.06 },
          { y: 1.38, rx: 0.31, fluteAmp: 0.05 },
          { y: 1.45, rx: 0.33 },
          { y: 1.43, rx: 0.26 },
          { y: 1.32, rx: 0.18 },
        ],
        16,
        { fluteLobes: 8 },
      ),
      TONE.darkBronze,
      bx,
      0,
      bz,
    );
    // Glowing warm-amber ember bed seated inside brazier bowl (`<= 1.72` HDR)
    placeLuminousPart(
      emberParts,
      buildRawTurnedLoft(
        [
          { y: 1.34, rx: 0.21 },
          { y: 1.43, rx: 0.23 },
          { y: 1.47, rx: 0.14 },
          { y: 1.48, rx: 0.02 },
        ],
        12,
      ),
      [0.9, 0.62, 0.2],
      [0.72, 0.28, 0.06],
      bx,
      0,
      bz,
    );
  }

  // 2) Grand Coffered Semicircular Arch Vault (`R_in = 1.30m` centered at `(0, 1.95, 0)` -> zenith 3.25m)
  const archCenterY = 1.95;
  const archRIn = 1.3;
  const archRMid = 1.46;
  const vaultSegs = 20;
  const vaultPts: [number, number, number][] = [];
  const vaultHW: number[] = [];
  const vaultHT: number[] = [];
  for (let i = 0; i <= vaultSegs; i++) {
    const a = lerp(Math.PI, 0, i / vaultSegs);
    vaultPts.push([Math.cos(a) * archRMid, archCenterY + Math.sin(a) * archRMid, 0]);
    vaultHW.push(0.56); // along Z (refAxis = 0,0,1 -> n along radial, b along Z? Let's verify!)
    vaultHT.push(0.16);
  }
  // Check buildRawSweptRib axis convention:
  // Tangent t is in XY plane (tz = 0). If refAxis = [0, 0, 1], n = cross(t, [0,0,1]) = (ty, -tx, 0) (RADIAL in XY!),
  // b = cross(t, n) = (0, 0, -1) (along Z!).
  // So halfWidths = radial thickness (0.16), halfThicknesses = Z depth (0.56)!
  const vaultRadHW = vaultPts.map(() => 0.16);
  const vaultDepthHT = vaultPts.map(() => 0.56);
  placeTonePart(
    stoneParts,
    buildRawSweptRib(vaultPts, vaultRadHW, vaultDepthHT, {
      bevelRatio: 0.18,
      refAxis: [0, 0, 1],
    }),
    TONE.limestoneMid,
  );

  // 5 Proud Transverse Coffer Arch Ribs lining the barrel vault soffit
  const cofferZs = [-0.52, -0.26, 0.0, 0.26, 0.52];
  for (let rzI = 0; rzI < cofferZs.length; rzI++) {
    const cz = cofferZs[rzI];
    const ribPts: [number, number, number][] = [];
    const ribHW: number[] = [];
    const ribHT: number[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = lerp(Math.PI, 0, i / 16);
      ribPts.push([Math.cos(a) * (archRIn + 0.04), archCenterY + Math.sin(a) * (archRIn + 0.04), cz]);
      ribHW.push(0.055);
      ribHT.push(0.046);
    }
    placeTonePart(
      stoneParts,
      buildRawSweptRib(ribPts, ribHW, ribHT, { bevelRatio: 0.28, refAxis: [0, 0, 1] }),
      rzI === 0 || rzI === cofferZs.length - 1 ? TONE.limestoneIvory : TONE.travertineWarm,
    );
  }

  // 13 Proud Alternating Voussoir Stones & Tall Gilded-Scrolled Keystone front & rear
  const nVoussoirs = 13;
  for (let v = 0; v < nVoussoirs; v++) {
    const a = lerp(Math.PI * 0.94, Math.PI * 0.06, v / (nVoussoirs - 1));
    const isKeystone = v === Math.floor(nVoussoirs / 2);
    const vRad = isKeystone ? 1.54 : v % 2 === 0 ? 1.5 : 1.47;
    const vx = Math.cos(a) * vRad;
    const vy = archCenterY + Math.sin(a) * vRad;
    const tiltZ = a - Math.PI * 0.5;
    const vW = isKeystone ? 0.34 : 0.25;
    const vH = isKeystone ? 0.46 : v % 2 === 0 ? 0.32 : 0.27;
    const vD = isKeystone ? 1.28 : 1.22;
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(vW, vH, vD, 0.028, { bottomTaperX: 0.78 }),
      isKeystone ? TONE.burnishedGold : v % 2 === 0 ? TONE.limestoneIvory : TONE.travertineWarm,
      vx - Math.cos(a) * (vH * 0.5),
      vy - Math.sin(a) * (vH * 0.5),
      0,
      0,
      0,
      tiltZ,
    );
  }

  // Sculpted spandrel infill haunches bridging arch outer curve to entablature (`y = 2.86..3.32m`)
  for (const side of [-1, 1] as const) {
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.66, 0.62, 1.06, 0.03, { bottomTaperX: 0.45 }),
      TONE.limestoneMid,
      side * 1.18,
      2.72,
      0,
    );
    // Bronze winged-laurel spandrel relief boss
    for (const sz of [-1, 1] as const) {
      placeTonePart(
        stoneParts,
        buildRawFacetedRing(0.14, 0.026, 6, 12),
        TONE.burnishedGold,
        side * 1.14,
        3.04,
        sz * 0.56,
        Math.PI * 0.5,
        0,
        0,
      );
    }
  }

  // 3) Molded Entablature Frieze & Stepped Attic Cornice (`y = 3.28..4.16m`)
  // Architrave beam
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(5.62, 0.2, 1.32, 0.04),
    TONE.limestoneIvory,
    0,
    3.28,
    0,
  );
  // Sculpted frieze band (`y = 3.46..3.74m`)
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(5.46, 0.28, 1.22, 0.034),
    TONE.travertineWarm,
    0,
    3.46,
    0,
  );
  // Gilded frieze dentil blocks + 3 bronze laurel relief medallions on front & rear
  for (let d = -6; d <= 6; d++) {
    const dx = d * 0.42;
    for (const sz of [-1, 1] as const) {
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.11, 0.14, 0.09, 0.014),
        TONE.burnishedGold,
        dx,
        3.53,
        sz * 0.62,
      );
    }
  }
  const friezeMedXs = [-2.05, 0.0, 2.05];
  for (let m = 0; m < friezeMedXs.length; m++) {
    for (const sz of [-1, 1] as const) {
      placeTonePart(
        stoneParts,
        buildRawFacetedRing(0.13, 0.025, 6, 12),
        TONE.laurelPatina,
        friezeMedXs[m],
        3.6,
        sz * 0.65,
        Math.PI * 0.5,
        0,
        0,
      );
    }
  }

  // Projecting Stepped Attic Cornice (`y = 3.72..3.94m`, width 5.74m)
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(5.74, 0.22, 1.44, 0.045, { bottomTaperX: 0.94, bottomTaperZ: 0.9 }),
    TONE.limestoneIvory,
    0,
    3.72,
    0,
  );
  // Recessed Attic Parapet (`y = 3.92..4.16m`) + Corner Gilded Acroteria Urns (`x = +-2.36m`)
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(4.84, 0.24, 1.06, 0.036),
    TONE.limestoneMid,
    0,
    3.92,
    0,
  );
  placeTonePart(
    stoneParts,
    buildRawChamferedBlock(2.24, 0.12, 0.78, 0.026),
    TONE.limestoneIvory,
    0,
    4.14,
    0,
  );
  for (const side of [-1, 1] as const) {
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 4.14, rx: 0.16 },
          { y: 4.24, rx: 0.11 },
          { y: 4.38, rx: 0.19, fluteAmp: 0.07 },
          { y: 4.5, rx: 0.13 },
          { y: 4.58, rx: 0.04 },
          { y: 4.62, rx: 0.005 },
        ],
        12,
        { fluteLobes: 6 },
      ),
      TONE.burnishedGold,
      side * 2.32,
      0,
      0,
    );
  }

  // 4) 12-Ray Gilded Sunburst Triumphal Crest & Bronze Laurel-Wreath Garlands (`y = 4.16..4.85m`)
  const sunY = 4.44;
  // Sculpted golden solar medallion disc
  placeTonePart(
    stoneParts,
    buildRawTurnedLoft(
      [
        { y: -0.09, rx: 0.18 },
        { y: -0.05, rx: 0.23 },
        { y: 0.05, rx: 0.23 },
        { y: 0.09, rx: 0.18 },
        { y: 0.12, rx: 0.07 },
      ],
      14,
    ),
    TONE.burnishedGold,
    0,
    sunY,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    stoneParts,
    buildRawFacetedRing(0.26, 0.036, 8, 16),
    TONE.wroughtBronze,
    0,
    sunY,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // 12 Alternating Long & Short Gilded Sunburst Rays radiating from `(0, 4.44, 0)` (top ray tip = 4.85m!)
  for (let r = 0; r < 12; r++) {
    // r = 0 straight up (a = PI/2), stepping around full circle
    const a = Math.PI * 0.5 + (r / 12) * TAU;
    const isLong = r % 2 === 0;
    // Clamp lower rays slightly so they seat gracefully into the attic pedestal
    const rayLen = Math.sin(a) < -0.4 ? 0.2 : isLong ? 0.41 : 0.29;
    const baseR = 0.22;
    const rx0 = Math.cos(a) * baseR;
    const ry0 = sunY + Math.sin(a) * baseR;
    const tiltZ = a - Math.PI * 0.5;
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(isLong ? 0.052 : 0.036, 0.032, rayLen, 6),
      TONE.burnishedGold,
      rx0,
      ry0,
      0,
      0,
      0,
      tiltZ,
    );
  }

  // Twin Sculpted Bronze Laurel-Wreath Garlands sweeping from attic corners to sunburst crest
  for (const side of [-1, 1] as const) {
    const garPts: [number, number, number][] = [];
    const garRads: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const gx = side * lerp(1.62, 0.34, t);
      const gy = 4.18 + Math.sin(t * Math.PI * 0.85) * 0.32 + t * 0.14;
      const gz = Math.sin(t * Math.PI) * 0.1;
      garPts.push([gx, gy, gz]);
      garRads.push(lerp(0.052, 0.036, t));
    }
    placeTonePart(stoneParts, buildRawCurvedTube(garPts, garRads, 8), TONE.laurelPatina);
    // Decorative gilded laurel-leaf bosses along the garland arc
    for (let k = 2; k <= 8; k += 2) {
      const p = garPts[k];
      placeTonePart(
        stoneParts,
        buildRawTaperedSpire(0.038, 0.024, 0.13, 6),
        TONE.burnishedGold,
        p[0],
        p[1],
        p[2],
        0,
        0,
        -side * 0.72,
      );
    }
  }

  // 5) Twin Warm-Amber Brazier Flames (`x = +-2.45m, z = +0.86m, y = 1.40..2.06m`)
  const flameParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const fGeo = buildUvFlameCluster(0.24, 0.68, 3);
    transformGeo(fGeo, side * 2.45, 1.38, 0.86);
    flameParts.push(fGeo);
  }

  return {
    archStone: mergeSculptedGeos(stoneParts, true, true),
    brazierEmberGlow: mergeSculptedGeos(emberParts, true, false),
    doorLeafL: buildDawnGateLeafGeo(1),
    doorLeafR: buildDawnGateLeafGeo(-1),
    brazierFlames: mergeUvEffectGeos(flameParts),
  };
}

function instantiateDawnTriumphalRig(
  geos: DawnTriumphalGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): DawnTriumphalRig {
  const root = new THREE.Group();
  root.name = `${prefix}_dawn_triumphal_arch_root`;
  root.rotation.order = 'YXZ';

  const archMesh = new THREE.Mesh(geos.archStone, solidMat);
  archMesh.name = `${prefix}_dawn_arch_stone`;
  root.add(archMesh);

  const emberMat = createLuminousMat(
    `${prefix}_dawn_ember_mat`,
    1.55,
    0.88,
    0.26,
    DAWN_EMBER_MAX_HDR,
    matsOut,
  );
  const emberMesh = new THREE.Mesh(geos.brazierEmberGlow, emberMat);
  emberMesh.name = `${prefix}_dawn_brazier_embers`;
  root.add(emberMesh);

  // Twin Swinging Wrought-Bronze Gate Leaves locked at x = +-1.30m, y = 0.08m
  const doorPivotL = new THREE.Group();
  doorPivotL.name = `${prefix}_dawn_door_pivot_L`;
  doorPivotL.rotation.order = 'YXZ';
  doorPivotL.position.set(-1.3, 0.08, 0);
  const doorMeshL = new THREE.Mesh(geos.doorLeafL, solidMat);
  doorMeshL.name = `${prefix}_dawn_door_leaf_L`;
  doorPivotL.add(doorMeshL);
  root.add(doorPivotL);

  const doorPivotR = new THREE.Group();
  doorPivotR.name = `${prefix}_dawn_door_pivot_R`;
  doorPivotR.rotation.order = 'YXZ';
  doorPivotR.position.set(1.3, 0.08, 0);
  const doorMeshR = new THREE.Mesh(geos.doorLeafR, solidMat);
  doorMeshR.name = `${prefix}_dawn_door_leaf_R`;
  doorPivotR.add(doorMeshR);
  root.add(doorPivotR);

  // Twin Warm-Amber Archway Brazier Flames
  const brazierFlameMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_GATE_UV_NORMAL_VERT,
    fragmentShader: DAWN_BRAZIER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uGate: { value: 0 },
      uCoreAmber: { value: makeClampedColor(1.74, 1.38, 0.56, DAWN_BRAZIER_MAX_HDR) },
      uOuterFlame: { value: makeClampedColor(1.62, 0.62, 0.14, DAWN_BRAZIER_MAX_HDR) },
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
  brazierFlameMesh.name = `${prefix}_dawn_brazier_flames`;
  brazierFlameMesh.renderOrder = 4;
  root.add(brazierFlameMesh);

  return {
    root,
    doorPivotL,
    doorPivotR,
    emberMat,
    brazierFlameMat,
    brazierFlameMesh,
  };
}

function animateDawnTriumphalRig(
  rig: DawnTriumphalRig,
  time: number,
  gateFactor: number,
  phase: number,
): void {
  const k = clamp(gateFactor, 0, 1);
  // Smooth ease-in-out curve for weighty bronze double-gate swing (`0 -> +-1.36 rad`, ~78 deg outward toward +Z)
  const ease = k * k * (3 - 2 * k);
  const settle = Math.sin(time * 1.4 + phase) * 0.012 * ease;
  const swingAngle = ease * 1.36 + settle;

  rig.doorPivotL.rotation.set(0, -swingAngle, 0);
  rig.doorPivotR.rotation.set(0, swingAngle, 0);

  const emberPulse = 0.94 + 0.06 * Math.sin(time * 3.8 + phase);
  setClampedRGB(
    rig.emberMat.color,
    (0.86 + 0.84 * k) * emberPulse,
    (0.46 + 0.52 * k) * emberPulse,
    (0.14 + 0.18 * k) * emberPulse,
    DAWN_EMBER_MAX_HDR,
  );

  rig.brazierFlameMat.uniforms.uTime.value = time;
  rig.brazierFlameMat.uniforms.uGate.value = k;
}

// ============================================================================
// 9. Gate 2: Frost Iron Portcullis (`frost_iron_portcullis`)
// ============================================================================

const FROST_PORTCULLIS_BASE_Y = 0.08;
const FROST_PORTCULLIS_HEIGHT = 2.65;
const FROST_PORTCULLIS_TOP_CLOSED_Y = FROST_PORTCULLIS_BASE_Y + FROST_PORTCULLIS_HEIGHT; // 2.73m
const FROST_PORTCULLIS_LIFT = 1.68;
const FROST_WINDLASS_Y = 4.54;

interface FrostPortcullisGeos {
  keepStoneAndIce: THREE.BufferGeometry;
  sconceEmberGlow: THREE.BufferGeometry;
  portcullisLattice: THREE.BufferGeometry;
  windlassDrum: THREE.BufferGeometry;
  hoistChainUnit: THREE.BufferGeometry;
  cryoFlames: THREE.BufferGeometry;
}

interface FrostPortcullisRig {
  root: THREE.Group;
  portcullisPivot: THREE.Group;
  windlassPivot: THREE.Group;
  chainPivotL: THREE.Group;
  chainPivotR: THREE.Group;
  sconceEmberMat: THREE.MeshBasicMaterial;
  cryoFlameMat: THREE.ShaderMaterial;
  cryoFlameMesh: THREE.Mesh;
}

function buildFrostPortcullisLatticeGeo(): THREE.BufferGeometry {
  // Built in local pivot space (`y = 0.00..2.65m`, mounted at y = 0.08m -> world 0.08..2.73m closed).
  // 2.42m W x 2.65m H: 7 vertical spear-tipped bars + 4 horizontal studded cross-rails!
  const parts: THREE.BufferGeometry[] = [];
  const totalW = 2.42;
  const totalH = FROST_PORTCULLIS_HEIGHT;

  // 7 Vertical forged silver-iron bars with sharp downward spear spikes (tip at exact y = 0.00m local -> 0.08m world!)
  const nBars = 7;
  for (let i = 0; i < nBars; i++) {
    const bx = lerp(-totalW * 0.47, totalW * 0.47, i / (nBars - 1));
    // Downward forged spearhead spike (`y = 0.00..0.28m`)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.003, rz: 0.003 },
          { y: 0.14, rx: 0.044, rz: 0.036 },
          { y: 0.24, rx: 0.048, rz: 0.038 },
          { y: 0.29, rx: 0.03, rz: 0.03 },
        ],
        6,
      ),
      TONE.forgedSilverIron,
      bx,
      0,
      0,
    );
    // Vertical octagonal forged bar (`y = 0.26..2.62m`)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.26, rx: 0.03, rz: 0.028 },
          { y: totalH - 0.04, rx: 0.03, rz: 0.028 },
        ],
        8,
      ),
      i === 0 || i === nBars - 1 ? TONE.darkWroughtIron : TONE.forgedSilverIron,
      bx,
      0,
      0,
    );
  }

  // 4 Horizontal studded cross-rails (`y = 0.36, 1.08, 1.82, 2.52m`)
  const railYs = [0.36, 1.08, 1.82, 2.52];
  for (let r = 0; r < railYs.length; r++) {
    const ry = railYs[r];
    const isTop = r === railYs.length - 1;
    placeTonePart(
      parts,
      buildRawChamferedBlock(totalW, isTop ? 0.13 : 0.095, isTop ? 0.12 : 0.095, 0.018),
      isTop ? TONE.darkWroughtIron : TONE.forgedSilverIron,
      0,
      ry,
      0,
    );
    // Forged iron intersection boss rivets at every vertical-bar crossing
    for (let i = 0; i < nBars; i++) {
      const bx = lerp(-totalW * 0.47, totalW * 0.47, i / (nBars - 1));
      for (const sz of [-1, 1] as const) {
        placeTonePart(
          parts,
          buildRawTurnedLoft(
            [
              { y: 0, rx: 0.032 },
              { y: 0.024, rx: 0.022 },
              { y: 0.034, rx: 0.006 },
            ],
            6,
          ),
          TONE.hoistChainIron,
          bx,
          ry + (isTop ? 0.065 : 0.048),
          sz * (isTop ? 0.056 : 0.044),
          sz * Math.PI * 0.5,
          0,
          0,
        );
      }
    }
  }

  // Diagonal X-bracing iron straps across upper bay for fortified look
  for (const side of [-1, 1] as const) {
    placeTonePart(
      parts,
      buildRawSweptRib(
        [
          [side * 0.1, 1.88, 0],
          [side * 1.12, 2.54, 0],
        ],
        [0.028, 0.028],
        [0.03, 0.03],
        { refAxis: [0, 0, 1] },
      ),
      TONE.darkWroughtIron,
    );
  }

  // Twin Hoist Shackle Eye-Rings mounted on top cross-beam (`x = +-0.76m, y = 2.65m` local -> 2.73m world!)
  for (const side of [-1, 1] as const) {
    placeTonePart(
      parts,
      buildRawFacetedRing(0.068, 0.02, 6, 12),
      TONE.hoistChainIron,
      side * 0.76,
      totalH - 0.02,
      0,
      Math.PI * 0.5,
      0,
      0,
    );
  }

  return mergeSculptedGeos(parts, true, false);
}

function buildFrostWindlassDrumGeo(): THREE.BufferGeometry {
  // Centered at local (0, 0, 0) along X axis (`x = -1.10..+1.10m`) so rotX spins cleanly!
  const parts: THREE.BufferGeometry[] = [];
  // Central forged-iron hoist barrel rotated along X
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -1.12, rx: 0.08 },
        { y: -1.02, rx: 0.11 },
        { y: 1.02, rx: 0.11 },
        { y: 1.12, rx: 0.08 },
      ],
      14,
    ),
    TONE.darkWroughtIron,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
  );
  // Wound chain-coil drums at x = +-0.76m
  for (const side of [-1, 1] as const) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: -0.14, rx: 0.125, fluteAmp: 0.05 },
          { y: 0.0, rx: 0.142, fluteAmp: 0.07 },
          { y: 0.14, rx: 0.125, fluteAmp: 0.05 },
        ],
        14,
        { fluteLobes: 8 },
      ),
      TONE.hoistChainIron,
      side * 0.76,
      0,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
    // Spoked iron ratchet gear wheels at x = +-0.98m
    placeTonePart(
      parts,
      buildRawFacetedRing(0.2, 0.028, 6, 14),
      TONE.forgedSilverIron,
      side * 0.98,
      0,
      0,
      0,
      0,
      Math.PI * 0.5,
    );
    for (let sp = 0; sp < 4; sp++) {
      const a = (sp / 4) * Math.PI;
      placeTonePart(
        parts,
        buildRawTurnedLoft(
          [
            { y: -0.19, rx: 0.02 },
            { y: 0.19, rx: 0.02 },
          ],
          6,
        ),
        TONE.forgedSilverIron,
        side * 0.98,
        0,
        0,
        a,
        0,
        0,
      );
    }
  }
  return mergeSculptedGeos(parts, true, false);
}

function buildFrostHoistChainUnitGeo(): THREE.BufferGeometry {
  // Unit-length braided iron hoist chain extending from `y = 0` down to `y = -1.0`.
  // Mounted at `windlassY`, scaled by `scale.y = windlassY - topBeamY` -> exact 0.000m lock!
  const parts: THREE.BufferGeometry[] = [];
  const links = 10;
  for (let i = 0; i < links; i++) {
    const yc = -((i + 0.5) / links);
    const rotY = i % 2 === 0 ? 0 : Math.PI * 0.5;
    placeTonePart(
      parts,
      buildRawFacetedRing(0.044, 0.015, 6, 10, 1.0, 1.38),
      i % 2 === 0 ? TONE.hoistChainIron : TONE.forgedSilverIron,
      0,
      yc,
      0,
      Math.PI * 0.5,
      rotY,
      0,
    );
  }
  return mergeSculptedGeos(parts, true, false);
}

function buildFrostPortcullisGeos(): FrostPortcullisGeos {
  const stoneParts: THREE.BufferGeometry[] = [];
  const emberParts: THREE.BufferGeometry[] = [];

  // 1) Twin Battered Hexagonal Granite Bastion Towers (`x = +-2.05m`, `y = 0.00..4.90m`, flush minY = 0)
  for (const side of [-1, 1] as const) {
    const tx = side * 2.05;

    // Grounded battered hexagonal plinth & tower shaft (`y = 0.00..4.05m`)
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.95, rz: 0.96 },
          { y: 0.32, rx: 0.92, rz: 0.93 },
          { y: 0.72, rx: 0.84, rz: 0.85 },
          { y: 2.35, rx: 0.79, rz: 0.8 },
          { y: 3.85, rx: 0.75, rz: 0.76 },
          { y: 4.02, rx: 0.88, rz: 0.89 },
          { y: 4.44, rx: 0.9, rz: 0.91 },
        ],
        6,
        { angleOffset: Math.PI / 6 },
      ),
      TONE.graniteDark,
      tx,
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

    // 6 Crenellated Stone Merlons atop each bastion tower (`y = 4.42..4.78m`)
    for (let m = 0; m < 6; m++) {
      const a = (m / 6) * TAU + Math.PI / 6;
      const mx = tx + Math.sin(a) * 0.74;
      const mz = Math.cos(a) * 0.74;
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.38, 0.36, 0.26, 0.03),
        TONE.graniteMid,
        mx,
        4.42,
        mz,
        0,
        a,
        0,
      );
    }

    // Corbel machicolation brackets under tower parapet (`y = 3.84..4.08m`)
    for (let c = 0; c < 6; c++) {
      const a = (c / 6) * TAU;
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.18, 0.24, 0.26, 0.025, { bottomTaperZ: 0.45 }),
        TONE.graniteFrost,
        tx + Math.sin(a) * 0.78,
        3.82,
        Math.cos(a) * 0.78,
        0,
        a,
        0,
      );
    }

    // Central tower frost-iron cap & finial spire (`y = 4.42..4.90m`)
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 4.42, rx: 0.44 },
          { y: 4.6, rx: 0.26 },
          { y: 4.74, rx: 0.09 },
          { y: 4.9, rx: 0.005 },
        ],
        6,
      ),
      TONE.forgedSilverIron,
      tx,
      0,
      0,
    );

    // 3 Heavy Bolted Iron Reinforcement Straps cinching each bastion tower
    const strapYs = [1.22, 2.52, 3.68];
    for (let st = 0; st < strapYs.length; st++) {
      const sy = strapYs[st];
      const sr = lerp(0.84, 0.77, st / 2);
      placeTonePart(
        stoneParts,
        buildRawTurnedLoft(
          [
            { y: sy - 0.06, rx: sr + 0.025 },
            { y: sy + 0.06, rx: sr + 0.025 },
          ],
          6,
          { angleOffset: Math.PI / 6 },
        ),
        TONE.darkWroughtIron,
        tx,
        0,
        0,
      );
    }

    // Arrow-slit embrasure frames on front (+Z) & rear (-Z) tower faces
    for (const sz of [-1, 1] as const) {
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.26, 0.88, 0.14, 0.024),
        TONE.graniteFrost,
        tx,
        2.78,
        sz * 0.72,
      );
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.08, 0.68, 0.17, 0.01),
        TONE.obsidianPitch,
        tx,
        2.88,
        sz * 0.73,
      );
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.24, 0.08, 0.17, 0.01),
        TONE.obsidianPitch,
        tx,
        3.22,
        sz * 0.73,
      );
    }

    // Tall Faceted Deep-Sapphire Glacial Ice-Fins buttressing the outer flanks (`x = +-2.62..+-2.92m`, minY = 0)
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.32, 0.48, 3.62, 6, { leanX: -side * 0.18, midBulge: 0.74 }),
      TONE.glacialSapphire,
      side * 2.68,
      0.0,
      0.0,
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
      buildRawTaperedSpire(0.22, 0.3, 2.35, 6, { leanX: -side * 0.12, leanZ: 0.12 }),
      TONE.deepGlacialIce,
      side * 2.74,
      0.0,
      0.42,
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
      buildRawTaperedSpire(0.22, 0.3, 2.25, 6, { leanX: -side * 0.12, leanZ: -0.12 }),
      TONE.deepGlacialIce,
      side * 2.74,
      0.0,
      -0.42,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
    // Low frost-crystal knee shard flanking outer front base
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.18, 0.22, 1.32, 6, { leanX: side * 0.08, leanZ: 0.14 }),
      TONE.glacialSapphire,
      side * 2.58,
      0.0,
      0.66,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );

    // Iron Wall-Mounted Bastion Sconce Braziers (`x = +-1.95m, z = +0.96m, y = 1.65..2.18m`)
    const sx = side * 1.95;
    const szPos = 0.96;
    // Forged wall bracket bolted to front tower face
    placeTonePart(
      stoneParts,
      buildRawCurvedTube(
        [
          [sx, 1.62, 0.72],
          [sx, 1.88, 0.86],
          [sx, 2.04, szPos],
        ],
        [0.036, 0.03, 0.032],
        6,
      ),
      TONE.darkWroughtIron,
    );
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.16, 0.42, 0.08, 0.016),
      TONE.forgedSilverIron,
      sx,
      1.56,
      0.74,
    );
    // Ribbed octagonal iron sconce cup (`y = 1.96..2.22m`)
    placeTonePart(
      stoneParts,
      buildRawTurnedLoft(
        [
          { y: 1.96, rx: 0.09 },
          { y: 2.06, rx: 0.18, fluteAmp: 0.06 },
          { y: 2.18, rx: 0.22, fluteAmp: 0.05 },
          { y: 2.22, rx: 0.19 },
        ],
        8,
        { fluteLobes: 8 },
      ),
      TONE.darkWroughtIron,
      sx,
      0,
      szPos,
    );
    // Glowing icy-cyan ember core inside sconce (`<= 1.72` HDR)
    placeLuminousPart(
      emberParts,
      buildRawTurnedLoft(
        [
          { y: 2.12, rx: 0.14 },
          { y: 2.2, rx: 0.16 },
          { y: 2.24, rx: 0.08 },
          { y: 2.25, rx: 0.02 },
        ],
        10,
      ),
      [0.42, 0.86, 0.9],
      [0.14, 0.48, 0.78],
      sx,
      0,
      szPos,
    );
  }

  // 2) Recessed Pointed Gothic Gatehouse Archway & Overhead Open Windlass Gallery (`y = 2.65..4.86m`)
  // Inner vertical portcullis guide tracks on tower jambs (`x = +-1.27m`)
  for (const side of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.16, 2.84, 0.24, 0.024),
        TONE.graniteMid,
        side * 1.29,
        0.0,
        sz * 0.24,
        0,
        0,
        0,
        1,
        1,
        1,
        true,
      );
    }
  }

  // Twin Pointed Gothic Archway Ribs front (`z = +0.44m`) & rear (`z = -0.44m`), leaving central slot for portcullis!
  // Clear width = 2.50m (x = -1.25..+1.25), springing at y = 1.98m, pointed Gothic apex at y = 3.18m
  for (const sz of [-1, 1] as const) {
    const az = sz * 0.42;
    for (const side of [-1, 1] as const) {
      const gPts: [number, number, number][] = [];
      const gHW: number[] = [];
      const gHT: number[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        // Pointed ogival Gothic curve from `(side * 1.32, 1.98)` to `(0, 3.24)`
        const gx = side * 1.32 * Math.pow(1 - t, 0.82);
        const gy = 1.98 + Math.sin(t * Math.PI * 0.5) * 1.26;
        gPts.push([gx, gy, az]);
        gHW.push(0.14);
        gHT.push(0.2);
      }
      placeTonePart(
        stoneParts,
        buildRawSweptRib(gPts, gHW, gHT, { bevelRatio: 0.24, refAxis: [0, 0, 1] }),
        TONE.graniteFrost,
      );
    }

    // Upper gatehouse curtain spandrel walls flanking the open windlass gallery (`z = +-0.42m`)
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(2.74, 0.92, 0.38, 0.036),
      TONE.graniteDark,
      0,
      3.16,
      az,
    );
    // Flanking gallery piers left & right of windlass drum (`x = +-1.18m, y = 4.06..4.76m`)
    for (const side of [-1, 1] as const) {
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.46, 0.72, 0.4, 0.028),
        TONE.graniteMid,
        side * 1.18,
        4.04,
        az,
      );
    }
    // Overhead gallery lintel & crenellated battlement parapet (`y = 4.68..4.88m`, leaving windlass open at y = 4.10..4.68m!)
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(2.86, 0.2, 0.46, 0.03),
      TONE.graniteMid,
      0,
      4.68,
      az,
    );
  }

  // Battlement crenellations across curtain wall roof (`y = 4.74..4.92m`)
  const merlonXs = [-0.92, -0.32, 0.32, 0.92];
  for (let m = 0; m < merlonXs.length; m++) {
    for (const sz of [-1, 1] as const) {
      placeTonePart(
        stoneParts,
        buildRawChamferedBlock(0.34, 0.2, 0.26, 0.024),
        TONE.graniteFrost,
        merlonXs[m],
        4.7,
        sz * 0.48,
      );
    }
  }

  // Central Frost-Iron Heraldic Escutcheon Shield above pointed arch apex (`y = 3.28..3.94m, z = +-0.64m`)
  for (const sz of [-1, 1] as const) {
    placeTonePart(
      stoneParts,
      buildRawChamferedBlock(0.56, 0.62, 0.1, 0.026, { bottomTaperX: 0.42 }),
      TONE.forgedSilverIron,
      0,
      3.3,
      sz * 0.63,
    );
    placeTonePart(
      stoneParts,
      buildRawTaperedSpire(0.11, 0.06, 0.44, 6),
      TONE.glacialSapphire,
      0,
      3.4,
      sz * 0.68,
    );
  }

  // 3) Twin Cryo-Cyan Sconce Brazier Flames (`x = +-1.95m, z = +0.96m, y = 2.18..2.76m`)
  const cryoParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const fGeo = buildUvFlameCluster(0.2, 0.58, 3);
    transformGeo(fGeo, side * 1.95, 2.16, 0.96);
    cryoParts.push(fGeo);
  }

  return {
    keepStoneAndIce: mergeSculptedGeos(stoneParts, true, true),
    sconceEmberGlow: mergeSculptedGeos(emberParts, true, false),
    portcullisLattice: buildFrostPortcullisLatticeGeo(),
    windlassDrum: buildFrostWindlassDrumGeo(),
    hoistChainUnit: buildFrostHoistChainUnitGeo(),
    cryoFlames: mergeUvEffectGeos(cryoParts),
  };
}

function instantiateFrostPortcullisRig(
  geos: FrostPortcullisGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): FrostPortcullisRig {
  const root = new THREE.Group();
  root.name = `${prefix}_frost_iron_portcullis_root`;
  root.rotation.order = 'YXZ';

  const keepMesh = new THREE.Mesh(geos.keepStoneAndIce, solidMat);
  keepMesh.name = `${prefix}_frost_keep_stone_ice`;
  root.add(keepMesh);

  const sconceEmberMat = createLuminousMat(
    `${prefix}_frost_sconce_ember_mat`,
    0.58,
    1.48,
    1.7,
    FROST_EMBER_MAX_HDR,
    matsOut,
  );
  const sconceEmberMesh = new THREE.Mesh(geos.sconceEmberGlow, sconceEmberMat);
  sconceEmberMesh.name = `${prefix}_frost_sconce_embers`;
  root.add(sconceEmberMesh);

  // Articulated Portcullis Lattice (`portcullisPivot` at y = 0.08m closed -> +1.68m open)
  const portcullisPivot = new THREE.Group();
  portcullisPivot.name = `${prefix}_frost_portcullis_pivot`;
  portcullisPivot.rotation.order = 'YXZ';
  portcullisPivot.position.set(0, FROST_PORTCULLIS_BASE_Y, 0);
  const portcullisMesh = new THREE.Mesh(geos.portcullisLattice, solidMat);
  portcullisMesh.name = `${prefix}_frost_portcullis_lattice`;
  portcullisPivot.add(portcullisMesh);
  root.add(portcullisPivot);

  // Rotating Overhead Iron Windlass Drum (`windlassPivot` at y = 4.54m)
  const windlassPivot = new THREE.Group();
  windlassPivot.name = `${prefix}_frost_windlass_pivot`;
  windlassPivot.rotation.order = 'YXZ';
  windlassPivot.position.set(0, FROST_WINDLASS_Y, 0);
  const windlassMesh = new THREE.Mesh(geos.windlassDrum, solidMat);
  windlassMesh.name = `${prefix}_frost_windlass_drum`;
  windlassPivot.add(windlassMesh);
  root.add(windlassPivot);

  // Twin Dynamically-Shortening Braided Hoist Chains (`0.000m` locked drum -> top beam!)
  const chainPivotL = new THREE.Group();
  chainPivotL.name = `${prefix}_frost_hoist_chain_pivot_L`;
  chainPivotL.rotation.order = 'YXZ';
  chainPivotL.position.set(-0.76, FROST_WINDLASS_Y, 0);
  const chainMeshL = new THREE.Mesh(geos.hoistChainUnit, solidMat);
  chainMeshL.name = `${prefix}_frost_hoist_chain_L`;
  chainPivotL.add(chainMeshL);
  root.add(chainPivotL);

  const chainPivotR = new THREE.Group();
  chainPivotR.name = `${prefix}_frost_hoist_chain_pivot_R`;
  chainPivotR.rotation.order = 'YXZ';
  chainPivotR.position.set(0.76, FROST_WINDLASS_Y, 0);
  const chainMeshR = new THREE.Mesh(geos.hoistChainUnit, solidMat);
  chainMeshR.name = `${prefix}_frost_hoist_chain_R`;
  chainPivotR.add(chainMeshR);
  root.add(chainPivotR);

  // Twin Cryo-Cyan Sconce Brazier Flames
  const cryoFlameMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_GATE_UV_NORMAL_VERT,
    fragmentShader: CRYO_BRAZIER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uGate: { value: 0 },
      uIceCore: { value: makeClampedColor(1.36, 1.72, 1.76, FROST_BRAZIER_MAX_HDR) },
      uCyanFlame: { value: makeClampedColor(0.24, 1.18, 1.74, FROST_BRAZIER_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  cryoFlameMat.name = `${prefix}_frost_cryo_flame_mat`;
  matsOut.push(cryoFlameMat);

  const cryoFlameMesh = new THREE.Mesh(geos.cryoFlames, cryoFlameMat);
  cryoFlameMesh.name = `${prefix}_frost_cryo_flames`;
  cryoFlameMesh.renderOrder = 4;
  root.add(cryoFlameMesh);

  return {
    root,
    portcullisPivot,
    windlassPivot,
    chainPivotL,
    chainPivotR,
    sconceEmberMat,
    cryoFlameMat,
    cryoFlameMesh,
  };
}

function animateFrostPortcullisRig(
  rig: FrostPortcullisRig,
  time: number,
  gateFactor: number,
  phase: number,
): void {
  const k = clamp(gateFactor, 0, 1);
  const ease = k * k * (3 - 2 * k);
  const lift = ease * FROST_PORTCULLIS_LIFT;
  const microRattle = k > 0.02 && k < 0.98 ? Math.sin(time * 26.0 + phase) * 0.008 : 0;

  rig.portcullisPivot.position.set(0, FROST_PORTCULLIS_BASE_Y + lift, microRattle);

  // Windlass drum rotation physically coupled to lift distance
  rig.windlassPivot.rotation.set(-lift / 0.135, 0, 0);

  // Hoist chains locked 0.000m from drum (`y = 4.54m`) down to top beam (`y = 2.73m + lift`)
  const topBeamY = FROST_PORTCULLIS_TOP_CLOSED_Y + lift;
  const chainLen = Math.max(0.06, FROST_WINDLASS_Y - topBeamY);
  rig.chainPivotL.scale.set(1, chainLen, 1);
  rig.chainPivotR.scale.set(1, chainLen, 1);

  const pulse = 0.94 + 0.06 * Math.sin(time * 3.4 + phase);
  setClampedRGB(
    rig.sconceEmberMat.color,
    (0.28 + 0.38 * k) * pulse,
    (0.84 + 0.84 * k) * pulse,
    (1.02 + 0.7 * k) * pulse,
    FROST_EMBER_MAX_HDR,
  );

  rig.cryoFlameMat.uniforms.uTime.value = time;
  rig.cryoFlameMat.uniforms.uGate.value = k;
}

// ============================================================================
// 10. Gate 3: Tempest Aether Pylon Gate (`tempest_aether_pylon_gate`)
// ============================================================================

interface TempestPylonGeos {
  pylonsSolid: THREE.BufferGeometry;
  conduitGlow: THREE.BufferGeometry;
  windVaneCrown: THREE.BufferGeometry;
  overheadArcs: THREE.BufferGeometry;
  veilHalfL: THREE.BufferGeometry;
  veilHalfR: THREE.BufferGeometry;
}

interface TempestPylonRig {
  root: THREE.Group;
  crownPivotL: THREE.Group;
  crownPivotR: THREE.Group;
  veilPivotL: THREE.Group;
  veilPivotR: THREE.Group;
  conduitMat: THREE.MeshBasicMaterial;
  arcMat: THREE.ShaderMaterial;
  veilMat: THREE.ShaderMaterial;
  arcMesh: THREE.Mesh;
  veilMeshL: THREE.Mesh;
  veilMeshR: THREE.Mesh;
}

function buildTempestWindVaneCrownGeo(): THREE.BufferGeometry {
  // Centered strictly around local (0, 0, 0) BEFORE rotating! Mounted at (x = +-2.15m, y = 4.62m)
  // Height local y = 0.00..0.34m -> world y = 4.62..4.96m!
  const parts: THREE.BufferGeometry[] = [];

  // Central gilded spindle hub + lightning finial tip
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -0.02, rx: 0.095 },
        { y: 0.06, rx: 0.115 },
        { y: 0.14, rx: 0.09 },
        { y: 0.22, rx: 0.055 },
        { y: 0.33, rx: 0.005 },
      ],
      10,
    ),
    TONE.gildedAnemometer,
  );
  // Verdigris bronze equatorial rotor collar
  placeTonePart(
    parts,
    buildRawFacetedRing(0.11, 0.024, 6, 12),
    TONE.verdigrisCopper,
    0,
    0.1,
    0,
  );

  // 4 Radiating Curved Gilded Bronze Anemometer-Vane Turbine Blades (`R = 0.34m`)
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;

    // Horizontal spoke arm
    placeTonePart(
      parts,
      buildRawCurvedTube(
        [
          [ca * 0.09, 0.1, sa * 0.09],
          [ca * 0.22, 0.12, sa * 0.22],
          [ca * 0.32, 0.14, sa * 0.32],
        ],
        [0.022, 0.018, 0.016],
        6,
      ),
      TONE.antiqueCopper,
    );

    // Swept aerodynamic curved turbine vane blade angled to catch storm winds
    const bladePts: [number, number, number][] = [
      [ca * 0.24 - tx * 0.06, 0.02, sa * 0.24 - tz * 0.06],
      [ca * 0.31, 0.13, sa * 0.31],
      [ca * 0.35 + tx * 0.08, 0.24, sa * 0.35 + tz * 0.08],
      [ca * 0.27 + tx * 0.11, 0.31, sa * 0.27 + tz * 0.11],
    ];
    placeTonePart(
      parts,
      buildRawSweptRib(bladePts, [0.052, 0.072, 0.062, 0.024], [0.016, 0.018, 0.016, 0.01], {
        bevelRatio: 0.3,
        refAxis: [ca, 0, sa],
      }),
      b % 2 === 0 ? TONE.gildedAnemometer : TONE.verdigrisCopper,
    );
  }

  return mergeSculptedGeos(parts, true, false);
}

function buildTempestPylonGeos(): TempestPylonGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];

  // 1) Twin Copper-Banded Storm-Slate Pylon Towers (`x = +-2.15m`, `y = 0.00..4.55m`, flush minY = 0)
  for (const side of [-1, 1] as const) {
    const px = side * 2.15;

    // Stepped octagonal blue-slate & granite tower plinth (`y = 0.00..0.60m`, R = 0.78m -> span 5.86m)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.78 },
          { y: 0.22, rx: 0.76 },
          { y: 0.28, rx: 0.68 },
          { y: 0.48, rx: 0.65 },
          { y: 0.58, rx: 0.58 },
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

    // Tapered octagonal storm-slate pylon shaft (`y = 0.54..4.34m`, fluted vertical grooves)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 0.54, rx: 0.54, fluteAmp: 0.04 },
          { y: 1.85, rx: 0.48, fluteAmp: 0.045 },
          { y: 3.2, rx: 0.42, fluteAmp: 0.045 },
          { y: 4.32, rx: 0.36, fluteAmp: 0.03 },
        ],
        16,
        { fluteLobes: 8 },
      ),
      TONE.stormSlateMid,
      px,
      0,
      0,
    );

    // 4 Cantilevered Beveled Antique-Bronze & Verdigris-Copper Insulator Rings (`y = 1.25, 2.15, 3.05, 3.92m`)
    const insYs = [1.25, 2.15, 3.05, 3.92];
    const insRs = [0.68, 0.64, 0.6, 0.55];
    for (let k = 0; k < insYs.length; k++) {
      const iy = insYs[k];
      const ir = insRs[k];
      // Lower antique-bronze clamping collar
      placeTonePart(
        solidParts,
        buildRawTurnedLoft(
          [
            { y: iy - 0.14, rx: ir * 0.82 },
            { y: iy - 0.07, rx: ir * 0.92 },
            { y: iy - 0.02, rx: ir * 0.86 },
          ],
          8,
          { angleOffset: Math.PI / 8 },
        ),
        TONE.insulatorBronze,
        px,
        0,
        0,
      );
      // Cantilevered skirted verdigris-copper insulator bell disc
      placeTonePart(
        solidParts,
        buildRawTurnedLoft(
          [
            { y: iy - 0.06, rx: ir * 0.88 },
            { y: iy + 0.02, rx: ir * 1.04 },
            { y: iy + 0.1, rx: ir * 0.96 },
            { y: iy + 0.16, rx: ir * 0.82 },
          ],
          12,
        ),
        k % 2 === 0 ? TONE.verdigrisCopper : TONE.antiqueCopper,
        px,
        0,
        0,
      );
      // Beveled gilded rim accent ring
      placeTonePart(
        solidParts,
        buildRawFacetedRing(ir * 0.98, 0.024, 6, 16),
        TONE.gildedAnemometer,
        px,
        iy + 0.03,
        0,
      );
    }

    // Flanking Coiled Copper Induction Ribs hugging front, rear, and outer pylon flanks
    const ribAngles = [0, Math.PI, side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5];
    for (let r = 0; r < ribAngles.length; r++) {
      const a = ribAngles[r];
      const ca = Math.sin(a);
      const cz = Math.cos(a);
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const ry = lerp(0.62, 4.12, t);
        const rad = lerp(0.57, 0.42, t) + Math.sin(t * Math.PI * 4) * 0.045;
        pts.push([px + ca * rad, ry, cz * rad]);
      }
      placeTonePart(solidParts, buildRawCurvedTube(pts, 0.038, 8), TONE.antiqueCopper);
    }

    // Inner-face Recessed Cobalt Aether-Core Conduit Channel (`x = +-1.64m`, `<= 1.74` HDR)
    const innerX = px - side * 0.46;
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(0.16, 3.58, 0.34, 0.024),
      TONE.stormSlateBevel,
      innerX + side * 0.06,
      0.56,
      0,
    );
    placeLuminousPart(
      glowParts,
      buildRawChamferedBlock(0.08, 3.36, 0.14, 0.014),
      [0.38, 0.84, 0.9],
      [0.14, 0.46, 0.82],
      innerX,
      0.66,
      0,
    );

    // Overhead Inward-Leaning Lightning-Conductor Spires + Gilded Discharge Anodes (`x = +-1.48m, y = 4.46m`)
    const spirePts: [number, number, number][] = [
      [px - side * 0.18, 3.82, 0],
      [px - side * 0.42, 4.18, 0],
      [px - side * 0.67, 4.46, 0],
    ];
    placeTonePart(
      solidParts,
      buildRawSweptRib(spirePts, [0.095, 0.078, 0.045], [0.095, 0.078, 0.045], {
        bevelRatio: 0.28,
        refAxis: [0, 0, 1],
      }),
      TONE.conductorSteel,
    );
    // Gilded spherical discharge anode at primary conductor tip `(+-1.48, 4.46, 0)`
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: -0.1, rx: 0.02 },
          { y: -0.06, rx: 0.085 },
          { y: 0.0, rx: 0.105 },
          { y: 0.06, rx: 0.085 },
          { y: 0.1, rx: 0.02 },
        ],
        12,
      ),
      TONE.gildedAnemometer,
      px - side * 0.67,
      4.46,
      0,
    );
    // Secondary lower inward conductor prong `(+-1.56, 3.98, 0)`
    placeTonePart(
      solidParts,
      buildRawCurvedTube(
        [
          [px - side * 0.34, 3.74, 0],
          [px - side * 0.58, 3.96, 0],
        ],
        [0.048, 0.028],
        8,
      ),
      TONE.antiqueCopper,
    );
    placeLuminousPart(
      glowParts,
      buildRawTurnedLoft(
        [
          { y: -0.055, rx: 0.015 },
          { y: 0.0, rx: 0.062 },
          { y: 0.055, rx: 0.015 },
        ],
        10,
      ),
      [0.44, 0.88, 0.9],
      [0.18, 0.56, 0.88],
      px - side * 0.59,
      3.97,
      0,
    );

    // Sculpted Copper Crown Pedestal Collar supporting spinning wind-vane crown (`y = 4.30..4.62m`)
    placeTonePart(
      solidParts,
      buildRawTurnedLoft(
        [
          { y: 4.3, rx: 0.4 },
          { y: 4.44, rx: 0.34 },
          { y: 4.54, rx: 0.24 },
          { y: 4.62, rx: 0.16 },
        ],
        10,
      ),
      TONE.insulatorBronze,
      px,
      0,
      0,
    );
  }

  // 2) Organic Non-Uniform Overhead Plasma Arc Filaments bridging conductors (`x = -1.48..+1.48m, y = 4.18..4.64m`)
  const arcParts: THREE.BufferGeometry[] = [];
  const arcSpecs: readonly { y0: number; yMid: number; zOff: number; halfW: number; xSpan: number }[] = [
    { y0: 4.46, yMid: 4.64, zOff: 0.0, halfW: 0.16, xSpan: 1.48 },
    { y0: 4.44, yMid: 4.32, zOff: 0.06, halfW: 0.13, xSpan: 1.48 },
    { y0: 3.98, yMid: 4.18, zOff: -0.05, halfW: 0.13, xSpan: 1.56 },
  ];
  for (let a = 0; a < arcSpecs.length; a++) {
    const sp = arcSpecs[a];
    const pts: [number, number, number][] = [];
    const segs = 26;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = lerp(-sp.xSpan, sp.xSpan, t);
      const arch = Math.sin(t * Math.PI);
      const y = lerp(sp.y0, sp.yMid, arch);
      const z = sp.zOff * Math.sin(t * Math.PI);
      pts.push([x, y, z]);
    }
    // Crossed vertical + depth ribbons so plasma arc reads volumetrically from every camera angle!
    arcParts.push(buildUvRibbonAlongCurve(pts, sp.halfW, [0, 1, 0]));
    arcParts.push(buildUvRibbonAlongCurve(pts, sp.halfW * 0.72, [0, 0, 1]));
  }

  // 3) Parting Translucent Vertical Aether Barrier Veil Halves (`x = +-1.52m` anchored inward to `x = 0`)
  const veilHalfL = buildUvCurtainPanel(1.52, 3.68, 1, 0.08, 12, 14);
  const veilHalfR = buildUvCurtainPanel(1.52, 3.68, -1, 0.08, 12, 14);

  return {
    pylonsSolid: mergeSculptedGeos(solidParts, true, true),
    conduitGlow: mergeSculptedGeos(glowParts, true, false),
    windVaneCrown: buildTempestWindVaneCrownGeo(),
    overheadArcs: mergeUvEffectGeos(arcParts),
    veilHalfL,
    veilHalfR,
  };
}

function instantiateTempestPylonRig(
  geos: TempestPylonGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): TempestPylonRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_aether_pylon_root`;
  root.rotation.order = 'YXZ';

  const pylonsMesh = new THREE.Mesh(geos.pylonsSolid, solidMat);
  pylonsMesh.name = `${prefix}_tempest_pylons_solid`;
  root.add(pylonsMesh);

  const conduitMat = createLuminousMat(
    `${prefix}_tempest_conduit_mat`,
    0.42,
    1.28,
    1.72,
    TEMPEST_CONDUIT_MAX_HDR,
    matsOut,
  );
  const conduitMesh = new THREE.Mesh(geos.conduitGlow, conduitMat);
  conduitMesh.name = `${prefix}_tempest_conduit_glow`;
  root.add(conduitMesh);

  // Counter-spinning 4-blade Wind-Vane Finial Crowns centered at (0,0,0) before rotation
  const crownPivotL = new THREE.Group();
  crownPivotL.name = `${prefix}_tempest_crown_pivot_L`;
  crownPivotL.rotation.order = 'YXZ';
  crownPivotL.position.set(-2.15, 4.62, 0);
  const crownMeshL = new THREE.Mesh(geos.windVaneCrown, solidMat);
  crownMeshL.name = `${prefix}_tempest_crown_vane_L`;
  crownPivotL.add(crownMeshL);
  root.add(crownPivotL);

  const crownPivotR = new THREE.Group();
  crownPivotR.name = `${prefix}_tempest_crown_pivot_R`;
  crownPivotR.rotation.order = 'YXZ';
  crownPivotR.position.set(2.15, 4.62, 0);
  const crownMeshR = new THREE.Mesh(geos.windVaneCrown, solidMat);
  crownMeshR.name = `${prefix}_tempest_crown_vane_R`;
  crownPivotR.add(crownMeshR);
  root.add(crownPivotR);

  // Organic Overhead Lightning Arc Filaments
  const arcMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_GATE_UV_NORMAL_VERT,
    fragmentShader: TEMPEST_ARC_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uGate: { value: 0 },
      uCobaltCore: { value: makeClampedColor(0.24, 0.72, 1.66, TEMPEST_ARC_MAX_HDR) },
      uCyanGlow: { value: makeClampedColor(0.56, 1.54, 1.76, TEMPEST_ARC_MAX_HDR) },
      uGoldThread: { value: makeClampedColor(1.72, 1.38, 0.48, TEMPEST_ARC_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  arcMat.name = `${prefix}_tempest_arc_mat`;
  matsOut.push(arcMat);

  const arcMesh = new THREE.Mesh(geos.overheadArcs, arcMat);
  arcMesh.name = `${prefix}_tempest_overhead_arcs`;
  arcMesh.renderOrder = 5;
  root.add(arcMesh);

  // Parting Translucent Vertical Aether Barrier Veil Halves (`veilPivotL/R` anchored at x = +-1.52m, y = 0.14m)
  const veilMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_GATE_UV_NORMAL_VERT,
    fragmentShader: AETHER_BARRIER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uGate: { value: 0 },
      uVeilCobalt: { value: makeClampedColor(0.18, 0.54, 1.48, TEMPEST_VEIL_MAX_HDR) },
      uVeilCyan: { value: makeClampedColor(0.42, 1.42, 1.74, TEMPEST_VEIL_MAX_HDR) },
      uVeilGold: { value: makeClampedColor(1.68, 1.32, 0.44, TEMPEST_VEIL_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  veilMat.name = `${prefix}_tempest_aether_veil_mat`;
  matsOut.push(veilMat);

  const veilPivotL = new THREE.Group();
  veilPivotL.name = `${prefix}_tempest_veil_pivot_L`;
  veilPivotL.rotation.order = 'YXZ';
  veilPivotL.position.set(-0.76, 0.14, 0);
  const veilMeshL = new THREE.Mesh(geos.veilHalfL, veilMat);
  veilMeshL.name = `${prefix}_tempest_veil_mesh_L`;
  veilMeshL.renderOrder = 4;
  veilPivotL.add(veilMeshL);
  root.add(veilPivotL);

  const veilPivotR = new THREE.Group();
  veilPivotR.name = `${prefix}_tempest_veil_pivot_R`;
  veilPivotR.rotation.order = 'YXZ';
  veilPivotR.position.set(0.76, 0.14, 0);
  const veilMeshR = new THREE.Mesh(geos.veilHalfR, veilMat);
  veilMeshR.name = `${prefix}_tempest_veil_mesh_R`;
  veilMeshR.renderOrder = 4;
  veilPivotR.add(veilMeshR);
  root.add(veilPivotR);

  return {
    root,
    crownPivotL,
    crownPivotR,
    veilPivotL,
    veilPivotR,
    conduitMat,
    arcMat,
    veilMat,
    arcMesh,
    veilMeshL,
    veilMeshR,
  };
}

function animateTempestPylonRig(
  rig: TempestPylonRig,
  time: number,
  gateFactor: number,
  phase: number,
): void {
  const k = clamp(gateFactor, 0, 1);
  const ease = k * k * (3 - 2 * k);

  // Opposing wind-vane finial crown spins (brisker when portal energizes open)
  const spinAngle = time * (2.2 + 1.4 * k) + phase;
  rig.crownPivotL.rotation.set(0, spinAngle, 0);
  rig.crownPivotR.rotation.set(0, -spinAngle * 1.07 + 0.5, 0);

  // Aether barrier curtains cleanly slide outward & retract toward the inner pylons
  // while keeping outer edges locked 0.000m flush at x = +-1.52m!
  const veilScaleX = lerp(1.0, 0.16, ease);
  const veilHalfW = 0.76 * veilScaleX;
  rig.veilPivotL.position.set(-1.52 + veilHalfW, 0.14, 0);
  rig.veilPivotR.position.set(1.52 - veilHalfW, 0.14, 0);
  rig.veilPivotL.scale.set(veilScaleX, 1, 1);
  rig.veilPivotR.scale.set(veilScaleX, 1, 1);

  const pulse = 0.94 + 0.06 * Math.sin(time * 4.2 + phase);
  setClampedRGB(
    rig.conduitMat.color,
    (0.24 + 0.38 * k) * pulse,
    (0.76 + 0.88 * k) * pulse,
    (1.04 + 0.7 * k) * pulse,
    TEMPEST_CONDUIT_MAX_HDR,
  );

  rig.arcMat.uniforms.uTime.value = time;
  rig.arcMat.uniforms.uGate.value = k;
  rig.veilMat.uniforms.uTime.value = time;
  rig.veilMat.uniforms.uGate.value = k;
}

// ============================================================================
// 11. Gate 4: Nightlord Obsidian Gate (`nightlord_obsidian_gate`)
// ============================================================================

interface NightlordGateGeos {
  monolithsSolid: THREE.BufferGeometry;
  runeChannelsGlow: THREE.BufferGeometry;
  sealOuterRingSolid: THREE.BufferGeometry;
  sealOuterRingGlow: THREE.BufferGeometry;
  sealHalfSolidL: THREE.BufferGeometry;
  sealHalfGlowL: THREE.BufferGeometry;
  sealHalfSolidR: THREE.BufferGeometry;
  sealHalfGlowR: THREE.BufferGeometry;
  thresholdWisps: THREE.BufferGeometry;
}

interface NightlordGateRig {
  root: THREE.Group;
  sealAssemblyPivot: THREE.Group;
  sealOuterPivot: THREE.Group;
  sealHalfPivotL: THREE.Group;
  sealHalfPivotR: THREE.Group;
  runeMat: THREE.MeshBasicMaterial;
  cleftMat: THREE.MeshBasicMaterial;
  wispMat: THREE.ShaderMaterial;
  wispMesh: THREE.Mesh;
}

function buildNightlordSealOuterRingGeos(): {
  solid: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
} {
  // Centered strictly at local (0, 0, 0) in XY plane BEFORE rotation!
  const solidParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const ringR = 1.06;

  // Primary pitch-obsidian beveled ring in XY plane
  placeTonePart(
    solidParts,
    buildRawFacetedRing(ringR, 0.075, 8, 28, 1.35, 1.0),
    TONE.obsidianPitch,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Inner burnished eclipse-gold trim ring
  placeTonePart(
    solidParts,
    buildRawFacetedRing(ringR - 0.08, 0.026, 6, 28),
    TONE.eclipseGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // 8 Protruding gilded compass-thorn spikes around outer circumference
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isCard = i % 2 === 0;
    const spikeLen = isCard ? 0.28 : 0.17;
    const bx = Math.cos(a) * (ringR + 0.04);
    const by = Math.sin(a) * (ringR + 0.04);
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(isCard ? 0.056 : 0.038, 0.036, spikeLen, 6),
      isCard ? TONE.eclipseGold : TONE.amethystBronze,
      bx,
      by,
      0,
      0,
      0,
      a - Math.PI * 0.5,
    );
    if (isCard) {
      // Glowing amethyst-gold cardinal rune diamond inset (`<= 1.78` HDR)
      placeLuminousPart(
        glowParts,
        buildRawTurnedLoft(
          [
            { y: -0.055, rx: 0.014 },
            { y: 0.0, rx: 0.058 },
            { y: 0.055, rx: 0.014 },
          ],
          6,
        ),
        [0.86, 0.44, 0.9],
        [0.9, 0.62, 0.24],
        Math.cos(a) * ringR,
        Math.sin(a) * ringR,
        0,
        Math.PI * 0.5,
        0,
        0,
      );
    }
  }

  return {
    solid: mergeSculptedGeos(solidParts, true, false),
    glow: mergeSculptedGeos(glowParts, true, false),
  };
}

function buildNightlordSealHalfGeos(side: -1 | 1): {
  solid: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
} {
  // Centered strictly at local (0, 0, 0) BEFORE rotation!
  const solidParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const radius = 0.68;

  // Fractured pitch-obsidian semicircular Dark-Sun body
  placeTonePart(
    solidParts,
    buildRawFracturedSemiDisc(radius, 0.085, side, 14),
    TONE.obsidianPitch,
  );

  // Raised burnished-gold eclipse crescent rim along the outer semicircle
  const rimPts: [number, number, number][] = [];
  const rimHW: number[] = [];
  const rimHT: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = lerp(-Math.PI * 0.48, Math.PI * 0.48, i / 12);
    rimPts.push([side * Math.cos(a) * (radius + 0.01), Math.sin(a) * (radius + 0.01), 0]);
    rimHW.push(0.044);
    rimHT.push(0.068);
  }
  placeTonePart(
    solidParts,
    buildRawSweptRib(rimPts, rimHW, rimHT, { bevelRatio: 0.3, refAxis: [0, 0, 1] }),
    TONE.eclipseGold,
  );

  // Sculpted concentric inner eclipse-gold crescent relief on front & rear faces
  const inPts: [number, number, number][] = [];
  const inRads: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = lerp(-Math.PI * 0.42, Math.PI * 0.42, i / 10);
    inPts.push([side * Math.cos(a) * (radius * 0.58), Math.sin(a) * (radius * 0.58), 0]);
    inRads.push(0.028);
  }
  for (const sz of [-1, 1] as const) {
    const shifted = inPts.map(([x, y]) => [x, y, sz * 0.086] as const);
    placeTonePart(solidParts, buildRawCurvedTube(shifted, inRads, 6), TONE.amethystBronze);
  }

  // Blazing gold-crimson fracture cleft energy channel along x = 0 seam (`<= 1.78` HDR)
  const cleftPts: [number, number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const y = lerp(-radius * 0.88, radius * 0.88, t);
    const zig = (i % 2 === 0 ? 0.022 : -0.016) * side;
    cleftPts.push([zig, y, 0]);
  }
  placeLuminousPart(
    glowParts,
    buildRawSweptRib(
      cleftPts,
      cleftPts.map(() => 0.028),
      cleftPts.map(() => 0.094),
      { bevelRatio: 0.25, refAxis: [0, 0, 1] },
    ),
    [0.9, 0.58, 0.28],
    [0.78, 0.24, 0.86],
  );

  return {
    solid: mergeSculptedGeos(solidParts, true, false),
    glow: mergeSculptedGeos(glowParts, true, false),
  };
}

function buildNightlordGateGeos(): NightlordGateGeos {
  const solidParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // 1) Twin Colossal Canted Volcanic-Basalt Monolith Gate-Pillars (`x = +-2.15m`, `y = 0.00..5.05m`, minY = 0)
  for (const side of [-1, 1] as const) {
    const mx = side * 2.15;

    // Massive 3-tier stepped volcanic-basalt monolith plinth (`y = 0.00..0.64m`, outer x = +-2.99m -> span 5.98m)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.68, 0.22, 1.54, 0.06),
      TONE.volcanicBasalt,
      mx,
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
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.5, 0.24, 1.38, 0.052),
      TONE.basaltMid,
      mx,
      0.2,
      0,
    );
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.36, 0.22, 1.24, 0.044),
      TONE.obsidianFacet,
      mx,
      0.42,
      0,
    );

    // Dramatic inward-canted fractured obsidian monolith shaft (`y = 0.58..3.82m`, inner clear opening 2.8m+)
    placeTonePart(
      solidParts,
      buildRawChamferedBlock(1.26, 3.24, 1.12, 0.08, {
        topTaperX: 0.78,
        topTaperZ: 0.82,
        topOffsetX: -side * 0.14,
      }),
      TONE.obsidianPitch,
      mx,
      0.58,
      0,
    );

    // Layered fractured basalt armor buttress plates along outer spine
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.36, 0.44, 3.18, 6, { leanX: -side * 0.22, midBulge: 0.78 }),
      TONE.volcanicBasalt,
      mx + side * 0.54,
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
    // Secondary outer fractured obsidian crown spur (`x = +-2.58m, y = 2.60..4.34m`)
    placeTonePart(
      solidParts,
      buildRawTaperedSpire(0.24, 0.28, 1.76, 6, { leanX: side * 0.26, midBulge: 0.7 }),
      TONE.obsidianFacet,
      mx + side * 0.36,
      2.62,
      0,
    );

    // Sculpted eclipse-gold structural binding bands clamping the obsidian monolith
    const bandYs = [1.45, 2.75, 3.62];
    for (let b = 0; b < bandYs.length; b++) {
      const by = bandYs[b];
      const frac = (by - 0.58) / 3.24;
      const bw = lerp(1.3, 1.04, frac);
      const bd = lerp(1.16, 0.96, frac);
      const bx = mx - side * 0.14 * frac;
      placeTonePart(
        solidParts,
        buildRawChamferedBlock(bw, 0.12, bd, 0.026),
        b === 1 ? TONE.amethystBronze : TONE.eclipseGold,
        bx,
        by,
        0,
      );
    }

    // Proud Gold-and-Violet Glowing Rune Channels running vertically up front (+Z), rear (-Z), & inner jambs (`<= 1.78` HDR)
    const runeYs = [0.82, 1.68, 2.24, 2.98];
    for (let r = 0; r < runeYs.length; r++) {
      const ry = runeYs[r];
      const frac = (ry - 0.58) / 3.24;
      const bx = mx - side * 0.14 * frac;
      const halfZ = lerp(0.57, 0.47, frac);
      const halfX = lerp(0.62, 0.48, frac);

      // Front & rear monolith face runes
      for (const sz of [-1, 1] as const) {
        placeLuminousPart(
          runeParts,
          buildRawChamferedBlock(0.11, 0.44, 0.055, 0.014),
          r % 2 === 0 ? [0.9, 0.62, 0.24] : [0.76, 0.32, 0.9],
          [0.52, 0.18, 0.78],
          bx,
          ry,
          sz * halfZ,
        );
        // Angled eldritch chevron accent flanking the vertical rune bar
        placeLuminousPart(
          runeParts,
          buildRawChamferedBlock(0.28, 0.065, 0.055, 0.01),
          [0.9, 0.64, 0.26],
          [0.68, 0.26, 0.84],
          bx,
          ry + 0.19,
          sz * halfZ,
          0,
          0,
          side * 0.38,
        );
      }

      // Inner portal jamb glowing rune inlay (`x ~ +-1.48m`)
      placeLuminousPart(
        runeParts,
        buildRawChamferedBlock(0.055, 0.42, 0.14, 0.012),
        [0.82, 0.36, 0.9],
        [0.9, 0.58, 0.22],
        bx - side * halfX,
        ry,
        0,
      );
    }

    // Overarching Pointed Twin Basalt Horns curving dramatically to `y = 5.05m` WITHOUT touching! (`x = +-0.44m` zenith gap)
    const hornPts: [number, number, number][] = [];
    const hornHW: number[] = [];
    const hornHT: number[] = [];
    const hSegs = 14;
    for (let i = 0; i <= hSegs; i++) {
      const t = i / hSegs;
      // Start seated inside monolith crown `(side * 1.98, 3.55)`, arc high & inward to `(side * 0.44, 5.05)`
      const hx = side * lerp(1.98, 0.44, Math.pow(t, 1.15));
      const hy = 3.55 + Math.sin(t * Math.PI * 0.52) * 1.5;
      hornPts.push([hx, hy, 0]);
      hornHW.push(lerp(0.32, 0.025, Math.pow(t, 0.92)));
      hornHT.push(lerp(0.36, 0.03, Math.pow(t, 0.92)));
    }
    placeTonePart(
      solidParts,
      buildRawSweptRib(hornPts, hornHW, hornHT, { bevelRatio: 0.34, refAxis: [0, 0, 1] }),
      TONE.obsidianPitch,
    );
    // Gold rune spine rib inlaid along the underside of each overarching horn
    const spinePts = hornPts.slice(1, hSegs - 1).map(([hx, hy]) => [hx - side * 0.04, hy - 0.08, 0] as const);
    placeLuminousPart(
      runeParts,
      buildRawCurvedTube(
        spinePts,
        spinePts.map((_, idx) => lerp(0.045, 0.016, idx / Math.max(1, spinePts.length - 1))),
        6,
      ),
      [0.88, 0.46, 0.9],
      [0.9, 0.62, 0.24],
    );
  }

  // 2) Hovering Dark-Sun Eclipse Seal Geometries (all centered strictly at `(0, 0, 0)`)
  const outerRing = buildNightlordSealOuterRingGeos();
  const halfL = buildNightlordSealHalfGeos(-1);
  const halfR = buildNightlordSealHalfGeos(1);

  // 3) Dark-Core Crimson-Amethyst & Gold Threshold Wisps curling along inner monolith jambs (`y = 0.16..3.48m`)
  const wispParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    for (let strand = 0; strand < 2; strand++) {
      const pts: [number, number, number][] = [];
      const segs = 22;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const wy = lerp(0.16, 3.48, t);
        const wx =
          side * (1.36 - Math.sin(t * Math.PI) * 0.16 + (strand === 0 ? 0.05 : -0.05) * Math.sin(t * TAU));
        const wz =
          (strand === 0 ? 0.28 : -0.28) * Math.cos(t * Math.PI * 1.4) +
          Math.sin(t * Math.PI * 2.5 + strand) * 0.08;
        pts.push([wx, wy, wz]);
      }
      wispParts.push(buildUvRibbonAlongCurve(pts, 0.17, [1, 0, 0]));
      wispParts.push(buildUvRibbonAlongCurve(pts, 0.14, [0, 0, 1]));
    }
  }
  // Low arching threshold wisp curl sweeping below the seal across the upper vault opening
  const archWispPts: [number, number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const x = lerp(-1.32, 1.32, t);
    const y = 3.22 + Math.sin(t * Math.PI) * 0.56;
    const z = Math.sin(t * TAU) * 0.08;
    archWispPts.push([x, y, z]);
  }
  wispParts.push(buildUvRibbonAlongCurve(archWispPts, 0.18, [0, 1, 0]));

  return {
    monolithsSolid: mergeSculptedGeos(solidParts, true, true),
    runeChannelsGlow: mergeSculptedGeos(runeParts, true, false),
    sealOuterRingSolid: outerRing.solid,
    sealOuterRingGlow: outerRing.glow,
    sealHalfSolidL: halfL.solid,
    sealHalfGlowL: halfL.glow,
    sealHalfSolidR: halfR.solid,
    sealHalfGlowR: halfR.glow,
    thresholdWisps: mergeUvEffectGeos(wispParts),
  };
}

function instantiateNightlordGateRig(
  geos: NightlordGateGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): NightlordGateRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_obsidian_gate_root`;
  root.rotation.order = 'YXZ';

  const monolithMesh = new THREE.Mesh(geos.monolithsSolid, solidMat);
  monolithMesh.name = `${prefix}_nightlord_monoliths_solid`;
  root.add(monolithMesh);

  const runeMat = createLuminousMat(
    `${prefix}_nightlord_rune_mat`,
    1.56,
    0.76,
    1.74,
    NIGHTLORD_RUNE_MAX_HDR,
    matsOut,
  );
  const runeMesh = new THREE.Mesh(geos.runeChannelsGlow, runeMat);
  runeMesh.name = `${prefix}_nightlord_rune_channels`;
  root.add(runeMesh);

  const cleftMat = createLuminousMat(
    `${prefix}_nightlord_cleft_mat`,
    1.76,
    0.94,
    0.58,
    NIGHTLORD_CLEFT_MAX_HDR,
    matsOut,
  );

  // Hovering Counter-Rotating & Splitting Dark-Sun Eclipse Seal Assembly
  const sealAssemblyPivot = new THREE.Group();
  sealAssemblyPivot.name = `${prefix}_nightlord_seal_assembly_pivot`;
  sealAssemblyPivot.rotation.order = 'YXZ';
  sealAssemblyPivot.position.set(0, 2.15, 0);

  // Outer Gilded-Obsidian Rune Ring centered at local (0, 0, 0)
  const sealOuterPivot = new THREE.Group();
  sealOuterPivot.name = `${prefix}_nightlord_seal_outer_pivot`;
  sealOuterPivot.rotation.order = 'YXZ';
  const outerRingMesh = new THREE.Mesh(geos.sealOuterRingSolid, solidMat);
  outerRingMesh.name = `${prefix}_nightlord_seal_outer_ring`;
  const outerGlowMesh = new THREE.Mesh(geos.sealOuterRingGlow, runeMat);
  outerGlowMesh.name = `${prefix}_nightlord_seal_outer_runes`;
  sealOuterPivot.add(outerRingMesh, outerGlowMesh);
  sealAssemblyPivot.add(sealOuterPivot);

  // Left & Right Fractured Dark-Sun Seal Halves centered at local (0, 0, 0) BEFORE rotating
  const sealHalfPivotL = new THREE.Group();
  sealHalfPivotL.name = `${prefix}_nightlord_seal_half_pivot_L`;
  sealHalfPivotL.rotation.order = 'YXZ';
  const halfSolidL = new THREE.Mesh(geos.sealHalfSolidL, solidMat);
  halfSolidL.name = `${prefix}_nightlord_seal_half_solid_L`;
  const halfGlowL = new THREE.Mesh(geos.sealHalfGlowL, cleftMat);
  halfGlowL.name = `${prefix}_nightlord_seal_half_cleft_L`;
  sealHalfPivotL.add(halfSolidL, halfGlowL);
  sealAssemblyPivot.add(sealHalfPivotL);

  const sealHalfPivotR = new THREE.Group();
  sealHalfPivotR.name = `${prefix}_nightlord_seal_half_pivot_R`;
  sealHalfPivotR.rotation.order = 'YXZ';
  const halfSolidR = new THREE.Mesh(geos.sealHalfSolidR, solidMat);
  halfSolidR.name = `${prefix}_nightlord_seal_half_solid_R`;
  const halfGlowR = new THREE.Mesh(geos.sealHalfGlowR, cleftMat);
  halfGlowR.name = `${prefix}_nightlord_seal_half_cleft_R`;
  sealHalfPivotR.add(halfSolidR, halfGlowR);
  sealAssemblyPivot.add(sealHalfPivotR);

  root.add(sealAssemblyPivot);

  // Dark-Core Crimson-Amethyst & Gold Threshold Wisps
  const wispMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_GATE_UV_NORMAL_VERT,
    fragmentShader: ECLIPSE_WISP_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uGate: { value: 0 },
      uDarkCore: { value: makeClampedColor(0.11, 0.04, 0.16, NIGHTLORD_WISP_MAX_HDR) },
      uCrimsonAmethyst: { value: makeClampedColor(1.48, 0.24, 1.56, NIGHTLORD_WISP_MAX_HDR) },
      uEclipseGold: { value: makeClampedColor(1.76, 1.18, 0.34, NIGHTLORD_WISP_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  wispMat.name = `${prefix}_nightlord_wisp_mat`;
  matsOut.push(wispMat);

  const wispMesh = new THREE.Mesh(geos.thresholdWisps, wispMat);
  wispMesh.name = `${prefix}_nightlord_threshold_wisps`;
  wispMesh.renderOrder = 5;
  root.add(wispMesh);

  return {
    root,
    sealAssemblyPivot,
    sealOuterPivot,
    sealHalfPivotL,
    sealHalfPivotR,
    runeMat,
    cleftMat,
    wispMat,
    wispMesh,
  };
}

function animateNightlordGateRig(
  rig: NightlordGateRig,
  time: number,
  gateFactor: number,
  phase: number,
): void {
  const k = clamp(gateFactor, 0, 1);
  const ease = k * k * (3 - 2 * k);

  // Vertical ascent: y = 2.15m closed -> +1.25m ascent to y = 3.40m open!
  const hover = Math.sin(time * 1.6 + phase) * 0.04;
  rig.sealAssemblyPivot.position.set(0, lerp(2.15, 3.4, ease) + hover, 0);

  // Outer gilded-obsidian rune ring counter-rotates smoothly in XY plane
  rig.sealOuterPivot.rotation.set(0, 0, -time * (0.24 + 0.32 * k) - phase * 0.5);

  // Cleft Dark-Sun halves lock tightly at x = 0 when closed, split laterally to +-0.76m & counter-rotate when open!
  const splitX = ease * 0.76;
  const halfSpin = ease * (0.48 + time * 0.42);
  rig.sealHalfPivotL.position.set(-splitX, 0, 0);
  rig.sealHalfPivotR.position.set(splitX, 0, 0);
  rig.sealHalfPivotL.rotation.set(0, 0, halfSpin);
  rig.sealHalfPivotR.rotation.set(0, 0, -halfSpin);

  const pulse = 0.94 + 0.06 * Math.sin(time * 2.8 + phase);
  setClampedRGB(
    rig.runeMat.color,
    (0.78 + 0.92 * k) * pulse,
    (0.34 + 0.56 * k) * pulse,
    (0.96 + 0.8 * k) * pulse,
    NIGHTLORD_RUNE_MAX_HDR,
  );
  setClampedRGB(
    rig.cleftMat.color,
    (0.98 + 0.8 * k) * pulse,
    (0.46 + 0.68 * k) * pulse,
    (0.26 + 0.58 * k) * pulse,
    NIGHTLORD_CLEFT_MAX_HDR,
  );

  rig.wispMat.uniforms.uTime.value = time;
  rig.wispMat.uniforms.uGate.value = k;
}

// ============================================================================
// 12. Shared Geometry Pack & Standalone Model Factory (`createCitadelGateModel`)
// ============================================================================

interface AllCitadelGateGeos {
  dawn: DawnTriumphalGeos;
  frost: FrostPortcullisGeos;
  tempest: TempestPylonGeos;
  nightlord: NightlordGateGeos;
  all: THREE.BufferGeometry[];
}

function buildAllCitadelGateGeos(): AllCitadelGateGeos {
  const dawn = buildDawnTriumphalGeos();
  const frost = buildFrostPortcullisGeos();
  const tempest = buildTempestPylonGeos();
  const nightlord = buildNightlordGateGeos();
  const all: THREE.BufferGeometry[] = [
    dawn.archStone,
    dawn.brazierEmberGlow,
    dawn.doorLeafL,
    dawn.doorLeafR,
    dawn.brazierFlames,
    frost.keepStoneAndIce,
    frost.sconceEmberGlow,
    frost.portcullisLattice,
    frost.windlassDrum,
    frost.hoistChainUnit,
    frost.cryoFlames,
    tempest.pylonsSolid,
    tempest.conduitGlow,
    tempest.windVaneCrown,
    tempest.overheadArcs,
    tempest.veilHalfL,
    tempest.veilHalfR,
    nightlord.monolithsSolid,
    nightlord.runeChannelsGlow,
    nightlord.sealOuterRingSolid,
    nightlord.sealOuterRingGlow,
    nightlord.sealHalfSolidL,
    nightlord.sealHalfGlowL,
    nightlord.sealHalfSolidR,
    nightlord.sealHalfGlowR,
    nightlord.thresholdWisps,
  ];
  return { dawn, frost, tempest, nightlord, all };
}

export function createCitadelGateModel(kind: CitadelGateKind): CitadelGateModelHandle {
  const resolvedKind: CitadelGateKind =
    resolveKindIndex(kind) >= 0 ? kind : 'dawn_triumphal_arch';
  const group = new THREE.Group();
  group.name = `citadel_gate_standalone_${resolvedKind}`;
  group.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(
    `citadel_gate_standalone_${resolvedKind}_solid_mat`,
    materials,
  );
  let disposed = false;
  let lastTime = 0;

  if (resolvedKind === 'dawn_triumphal_arch') {
    const geos = buildDawnTriumphalGeos();
    geometries.push(
      geos.archStone,
      geos.brazierEmberGlow,
      geos.doorLeafL,
      geos.doorLeafR,
      geos.brazierFlames,
    );
    const rig = instantiateDawnTriumphalRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateDawnTriumphalRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, gateFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeGate = Number.isFinite(gateFactor) ? clamp(gateFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateDawnTriumphalRig(rig, safeTime, safeGate, 0);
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

  if (resolvedKind === 'frost_iron_portcullis') {
    const geos = buildFrostPortcullisGeos();
    geometries.push(
      geos.keepStoneAndIce,
      geos.sconceEmberGlow,
      geos.portcullisLattice,
      geos.windlassDrum,
      geos.hoistChainUnit,
      geos.cryoFlames,
    );
    const rig = instantiateFrostPortcullisRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateFrostPortcullisRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, gateFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeGate = Number.isFinite(gateFactor) ? clamp(gateFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateFrostPortcullisRig(rig, safeTime, safeGate, 0);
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

  if (resolvedKind === 'tempest_aether_pylon_gate') {
    const geos = buildTempestPylonGeos();
    geometries.push(
      geos.pylonsSolid,
      geos.conduitGlow,
      geos.windVaneCrown,
      geos.overheadArcs,
      geos.veilHalfL,
      geos.veilHalfR,
    );
    const rig = instantiateTempestPylonRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestPylonRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, gateFactor = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeGate = Number.isFinite(gateFactor) ? clamp(gateFactor, 0, 1) : 1.0;
        lastTime = safeTime;
        animateTempestPylonRig(rig, safeTime, safeGate, 0);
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

  const geos = buildNightlordGateGeos();
  geometries.push(
    geos.monolithsSolid,
    geos.runeChannelsGlow,
    geos.sealOuterRingSolid,
    geos.sealOuterRingGlow,
    geos.sealHalfSolidL,
    geos.sealHalfGlowL,
    geos.sealHalfSolidR,
    geos.sealHalfGlowR,
    geos.thresholdWisps,
  );
  const rig = instantiateNightlordGateRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordGateRig(rig, 0, 1.0, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, gateFactor = 1.0): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeGate = Number.isFinite(gateFactor) ? clamp(gateFactor, 0, 1) : 1.0;
      lastTime = safeTime;
      animateNightlordGateRig(rig, safeTime, safeGate, 0);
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
// 13. Pooled Zero-Allocation Citadel Gates View (`CitadelGatesView`)
// ============================================================================

interface PooledCitadelGateSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  openFlag: boolean;
  hasExplicitBlend: boolean;
  explicitBlend: number;
  gateFactor: number;
  root: THREE.Group;
  dawn: DawnTriumphalRig;
  frost: FrostPortcullisRig;
  tempest: TempestPylonRig;
  nightlord: NightlordGateRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class CitadelGatesView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledCitadelGateSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | CitadelGatesViewOptions | null,
    opts?: CitadelGatesViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: CitadelGatesViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : CITADEL_GATE_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : CITADEL_GATE_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'CitadelGatesViewRoot';
    this.group.rotation.order = 'YXZ';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllCitadelGateGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat(
        'citadel_gates_shared_solid_mat',
        this.materials,
      );

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `citadel_gate_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.rotation.order = 'YXZ';
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const dawn = instantiateDawnTriumphalRig(
          geoSets.dawn,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const frost = instantiateFrostPortcullisRig(
          geoSets.frost,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const tempest = instantiateTempestPylonRig(
          geoSets.tempest,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const nightlord = instantiateNightlordGateRig(
          geoSets.nightlord,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );

        dawn.root.visible = false;
        frost.root.visible = false;
        tempest.root.visible = false;
        nightlord.root.visible = false;

        slotRoot.add(dawn.root, frost.root, tempest.root, nightlord.root);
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
          openFlag: false,
          hasExplicitBlend: false,
          explicitBlend: 0,
          gateFactor: 0,
          root: slotRoot,
          dawn,
          frost,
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

  private resetSlot(slot: PooledCitadelGateSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.x = 0;
    slot.y = 0;
    slot.z = 0;
    slot.yaw = 0;
    slot.scale = 1;
    slot.seed = 0;
    slot.openFlag = false;
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.gateFactor = 0;
    slot.root.visible = false;
    slot.dawn.root.visible = false;
    slot.frost.root.visible = false;
    slot.tempest.root.visible = false;
    slot.nightlord.root.visible = false;
  }

  private bindSlot(
    slot: PooledCitadelGateSlot,
    entry: CitadelGateSlot,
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
    slot.openFlag = Boolean(entry.open || entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.openFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.gateFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.gateFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
    }

    slot.root.visible = true;
    slot.root.position.set(slot.x, slot.y, slot.z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.set(slot.scale, slot.scale, slot.scale);

    slot.dawn.root.visible = kindIdx === 0;
    slot.frost.root.visible = kindIdx === 1;
    slot.tempest.root.visible = kindIdx === 2;
    slot.nightlord.root.visible = kindIdx === 3;

    const phase = slot.seed * TAU;
    slot.dawn.brazierFlameMat.uniforms.uPhase.value = phase;
    slot.frost.cryoFlameMat.uniforms.uPhase.value = phase;
    slot.tempest.arcMat.uniforms.uPhase.value = phase;
    slot.tempest.veilMat.uniforms.uPhase.value = phase;
    slot.nightlord.wispMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledCitadelGateSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.gateFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateDawnTriumphalRig(slot.dawn, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateFrostPortcullisRig(slot.frost, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestPylonRig(slot.tempest, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordGateRig(slot.nightlord, time, b, phase);
    }
  }

  setGate(entry: CitadelGateSlot): boolean {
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

  removeGate(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncGates(
    entries: readonly CitadelGateSlot[],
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

  setGateOpen(id: string, open: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.openFlag = Boolean(open);
    if (snap) {
      slot.gateFactor = slot.openFlag ? 1 : 0;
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

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.openFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.gateFactor !== targetBlend) {
        const diff = targetBlend - slot.gateFactor;
        const rate = diff > 0 ? 2.0 : 1.4;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.gateFactor = targetBlend;
        } else {
          slot.gateFactor = clamp(slot.gateFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getGateFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].gateFactor;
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
