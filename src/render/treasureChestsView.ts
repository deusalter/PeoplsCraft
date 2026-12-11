// Sculpted 3D Articulated Dungeon Treasure Chests (`TreasureChestsView`):
// Renders four pooled, zero-allocation, truly open-hollow, rear-hinged articulated treasure
// chests for PeoplsCraft vaults, crypts & sanctuaries (front facing +Z, flush minY = 0.000):
//   1. Oak Wayfarer Chest (`oak_wayfarer_chest`, Rare, ~1.55m W x 1.15m closed / 1.85m open):
//      - Grounded beveled oak skid-feet & open-hollow iron-banded oak plank trunk (`minY = 0.000`)
//        wrapped in proud forged-iron straps, brass-riveted corner L-brackets, and side carry rings.
//      - Curved barrel-vaulted hollow oak lid hinged cleanly at the rear top edge (`lidPivot`)
//        with forged-iron hinge barrels & an articulated brass keyhole clasp (`claspPivot`).
//      - Recessed crimson-velvet interior treasure mound (heaped gold coins, 3 glowing faceted ruby
//        gems, rolled brass-buckled relic scroll) + warm amber-gold reward ribbon plume (`<= 1.74`
//        HDR, NormalBlending) & 6 rising golden reward motes (`motesPivot`).
//   2. Gilt Crucible Coffer (`gilt_crucible_coffer`, Epic, ~1.75m W x 1.32m closed / 2.05m open):
//      - 4 sculpted burnished-gold lion-claw feet (`minY = 0.000`) lifting an open-hollow chamfered
//        ivory-travertine marble coffer trimmed in proud antique-gold acanthus moldings & fluted
//        corner pilasters.
//      - Tiered arched marble-and-gold domed crown lid (`lidPivot`) topped by a sculpted gilded
//        crown-ridge finial and a proud golden sunburst lock medallion (`claspPivot`).
//      - Radiant dawn-gold interior cache (stacked imperial ingots, sculpted sanctuary chalice,
//        glowing sun-gems) + surging dawn-gold reward ribbon plume & rising motes (`<= 1.76` HDR).
//   3. Frost Vault Strongbox (`frost_vault_strongbox`, Legendary, ~1.68m W x 1.24m / 1.98m open):
//      - Beveled steel corner shoes (`minY = 0.000`) anchoring an open-hollow faceted glacial-slate
//        armored vault box framed by proud hammered-silver reinforcement rails & 4 crystalline
//        frost-filigree corner clusters.
//      - Multi-beveled glacial-slate vault lid (`lidPivot`) bound by twin hammered-silver straps &
//        twin articulated rune-etched ice-crystal clasps (`claspPivot`, `<= 1.76` HDR).
//      - Shimmering cryo-sapphire interior cache (faceted cryo-crystal clusters, silver bullion
//        bars, luminous frost-orb core) + cryo-sapphire ribbon plume & frost-spark motes (`<= 1.76`).
//   4. Nightlord Eclipse Casket (`nightlord_eclipse_casket`, Mythic, ~1.88m W x 1.38m / 2.18m open):
//      - Stepped dark-obsidian & burnished-gold reliquary plinth (`minY = 0.000`) cradling an
//        open-hollow hexagonal obsidian sarcophagus inlaid with proud amethyst-violet rune fillets.
//      - Vaulted obsidian lid (`lidPivot`) sculpted with sweeping twin gilded crescent-horn lid
//        ribs + a floating rotating gilded eclipse-ring seal lock (`sealPivot`) hovering cleanly
//        proud in front of the lock face (`z = +0.58m`) that spins up & parts upward as it opens.
//      - Levitating luminous amethyst eclipse-orb & void-crystal reliquary hoard + dramatic
//        dark-core + violet-gold HDR-rimmed abyssal reward ribbon plume & motes (`<= 1.76` HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, open-hollow, arched & swept geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`TREASURE_CHESTS_MAX_HDR`) across colors, uniforms & GLSL output.
//   - WebGL2 shader safety: custom vertex shaders reference only `position` and `uv`.
//   - Architectural vertex-baker (`bakeArchitecturalGeo` / `enforceTopCapLuminanceGuard`):
//     attenuates horizontal top-cap rim lighting by `(1 - ny * ny * 0.85)`, decodes sRGB->linear
//     (`Math.pow(c, 2.2)`), clamps all baked channels `<= TREASURE_CHESTS_MAX_VERT_COLOR` (`0.90`),
//     and enforces linear luminance `<= 0.642` (`< Math.pow(0.82, 2.2) < 0.65`) for `ny > 0.5`.
//   - Zero per-frame heap allocations inside `syncChests`, `setChest`, `removeChest`, `update`, `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type TreasureChestKind =
  | 'oak_wayfarer_chest'
  | 'gilt_crucible_coffer'
  | 'frost_vault_strongbox'
  | 'nightlord_eclipse_casket';

export const TREASURE_CHESTS_MAX_HDR = 1.8;
export const TREASURE_CHESTS_PROXIMITY_RADIUS = 8.0;
export const TREASURE_CHESTS_DEFAULT_POOL_SIZE = 24;
export const TREASURE_CHESTS_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const TREASURE_CHESTS_MAX_VERT_COLOR = 0.9;

export const TREASURE_CHEST_KINDS: readonly TreasureChestKind[] = [
  'oak_wayfarer_chest',
  'gilt_crucible_coffer',
  'frost_vault_strongbox',
  'nightlord_eclipse_casket',
] as const;

export interface TreasureChestSpec {
  readonly kind: TreasureChestKind;
  readonly label: string;
  readonly rarityTier: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeightClosed: number;
  readonly approxHeightOpen: number;
  readonly maxHdr: number;
}

export const TREASURE_CHEST_SPECS: Readonly<Record<TreasureChestKind, TreasureChestSpec>> = {
  oak_wayfarer_chest: {
    kind: 'oak_wayfarer_chest',
    label: 'Oak Wayfarer Chest',
    rarityTier: 'Rare',
    footprintRadius: 0.95,
    approxWidth: 1.55,
    approxHeightClosed: 1.15,
    approxHeightOpen: 1.85,
    maxHdr: 1.74,
  },
  gilt_crucible_coffer: {
    kind: 'gilt_crucible_coffer',
    label: 'Gilt Crucible Coffer',
    rarityTier: 'Epic',
    footprintRadius: 1.05,
    approxWidth: 1.75,
    approxHeightClosed: 1.32,
    approxHeightOpen: 2.05,
    maxHdr: 1.76,
  },
  frost_vault_strongbox: {
    kind: 'frost_vault_strongbox',
    label: 'Frost Vault Strongbox',
    rarityTier: 'Legendary',
    footprintRadius: 1.02,
    approxWidth: 1.68,
    approxHeightClosed: 1.24,
    approxHeightOpen: 1.98,
    maxHdr: 1.76,
  },
  nightlord_eclipse_casket: {
    kind: 'nightlord_eclipse_casket',
    label: 'Nightlord Eclipse Casket',
    rarityTier: 'Mythic',
    footprintRadius: 1.12,
    approxWidth: 1.88,
    approxHeightClosed: 1.38,
    approxHeightOpen: 2.18,
    maxHdr: 1.76,
  },
};

export interface TreasureChestEntry {
  id: string;
  kind: TreasureChestKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  openT?: number;
  snapOpen?: boolean;
}

export interface TreasureChestsViewOptions {
  maxChests?: number; // default 24, clamped [0, 64]
}

// ============================================================================
// 2. Internal Constants, Articulation Curves & Helpers
// ============================================================================

const TAU = Math.PI * 2;
// Strictly <= 0.642 (< Math.pow(0.82, 2.2) ≈ 0.6464 < 0.65)
const TOP_CAP_LUMA_CAP = 0.642;
const REWARD_MOTE_COUNT = 6;

const OAK_MAX_HDR = 1.74;
const GILT_MAX_HDR = 1.76;
const FROST_MAX_HDR = 1.76;
const NIGHTLORD_MAX_HDR = 1.76;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'oak_wayfarer_chest':
      return 0;
    case 'gilt_crucible_coffer':
      return 1;
    case 'frost_vault_strongbox':
      return 2;
    case 'nightlord_eclipse_casket':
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

function easeOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - (1 - x) * (1 - x);
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) * 0.5;
}

function easeOutBack(t: number, overshoot = 1.12): number {
  const x = clamp(t, 0, 1);
  const xm = x - 1;
  return 1 + (overshoot + 1) * xm * xm * xm + overshoot * xm * xm;
}

/**
 * Shaped rear-hinge lid articulation curve (`lidPivot.rotation.x` in radians):
 *   - `openT = 0`: `0.0 rad` (sealed tight flush on body rim, zero gap)
 *   - `openT in (0, 0.18]`: anticipation latch click (`0 -> -0.08 rad`)
 *   - `openT in (0.18, 0.85]`: explosive hinged lid pop with `easeOutBack` overshoot peaking ~`-1.74 rad`
 *   - `openT in (0.85, 1.0]`: weighted hinge settle to `-1.64 rad`
 */
function computeLidAngle(openT: number): number {
  const t = Number.isFinite(openT) ? clamp(openT, 0, 1) : 0;
  if (t <= 0) return 0;
  if (t <= 0.18) {
    const u = t / 0.18;
    return -0.08 * easeOutQuad(u);
  }
  if (t <= 0.85) {
    const u = (t - 0.18) / 0.67;
    // Peak of easeOutBack(u, 1.12) ≈ 1.0463 -> -0.08 - 1.59 * 1.0463 ≈ -1.7436 rad
    const pop = easeOutBack(u, 1.12);
    return -0.08 + (-1.67 - -0.08) * pop;
  }
  const v = (t - 0.85) / 0.15;
  return lerp(-1.67, -1.64, easeInOutCubic(v));
}

/**
 * Shaped front lock-clasp unlatch curve (`claspPivot.rotation.x` in radians):
 * Flips cleanly upward/outward during anticipation (`0..0.18`) and stays retracted while open.
 */
function computeClaspAngle(openT: number): number {
  const t = Number.isFinite(openT) ? clamp(openT, 0, 1) : 0;
  if (t <= 0) return 0;
  if (t <= 0.18) {
    const u = t / 0.18;
    return -0.68 * easeOutBack(u, 1.25);
  }
  const settle = smoothstep(0.18, 0.42, t);
  return lerp(-0.68, -0.58, settle);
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
  // Oak Wayfarer Chest
  oakWarm: { base: [0.43, 0.25, 0.13], rim: [0.68, 0.44, 0.24], ao: 0.3, spec: 0.16, rimStr: 0.42 },
  oakDark: { base: [0.27, 0.15, 0.08], rim: [0.48, 0.3, 0.17], ao: 0.35, spec: 0.12, rimStr: 0.38 },
  oakInterior: { base: [0.22, 0.12, 0.07], rim: [0.38, 0.22, 0.12], ao: 0.4, spec: 0.1, rimStr: 0.32 },
  ironForged: { base: [0.18, 0.19, 0.23], rim: [0.46, 0.5, 0.58], ao: 0.28, spec: 0.38, rimStr: 0.48 },
  ironBand: { base: [0.24, 0.26, 0.31], rim: [0.56, 0.6, 0.7], ao: 0.24, spec: 0.44, rimStr: 0.5 },
  brassRich: { base: [0.74, 0.55, 0.2], rim: [0.94, 0.79, 0.42], ao: 0.2, spec: 0.5, rimStr: 0.48 },
  brassDark: { base: [0.54, 0.38, 0.14], rim: [0.8, 0.62, 0.28], ao: 0.24, spec: 0.42, rimStr: 0.44 },
  velvetCrimson: { base: [0.36, 0.08, 0.11], rim: [0.62, 0.18, 0.22], ao: 0.36, spec: 0.14, rimStr: 0.38 },
  scrollParchment: { base: [0.66, 0.56, 0.38], rim: [0.82, 0.74, 0.54], ao: 0.24, spec: 0.12, rimStr: 0.34 },

  // Gilt Crucible Coffer
  marbleIvory: { base: [0.64, 0.59, 0.51], rim: [0.82, 0.77, 0.67], ao: 0.26, spec: 0.2, rimStr: 0.38 },
  marbleTravertine: { base: [0.52, 0.46, 0.38], rim: [0.72, 0.66, 0.56], ao: 0.3, spec: 0.16, rimStr: 0.36 },
  giltImperial: { base: [0.8, 0.62, 0.22], rim: [0.96, 0.84, 0.46], ao: 0.18, spec: 0.52, rimStr: 0.5 },
  giltDeep: { base: [0.58, 0.42, 0.15], rim: [0.84, 0.66, 0.3], ao: 0.24, spec: 0.46, rimStr: 0.46 },
  velvetBurgundy: { base: [0.32, 0.07, 0.14], rim: [0.56, 0.18, 0.28], ao: 0.36, spec: 0.14, rimStr: 0.38 },

  // Frost Vault Strongbox
  frostSlate: { base: [0.24, 0.32, 0.44], rim: [0.5, 0.64, 0.82], ao: 0.3, spec: 0.22, rimStr: 0.46 },
  frostSlateDeep: { base: [0.15, 0.21, 0.31], rim: [0.36, 0.48, 0.66], ao: 0.34, spec: 0.2, rimStr: 0.44 },
  vaultSteel: { base: [0.2, 0.24, 0.31], rim: [0.46, 0.54, 0.68], ao: 0.28, spec: 0.4, rimStr: 0.48 },
  hammeredSilver: { base: [0.54, 0.62, 0.72], rim: [0.82, 0.9, 0.96], ao: 0.2, spec: 0.5, rimStr: 0.5 },
  silverDark: { base: [0.36, 0.43, 0.53], rim: [0.64, 0.74, 0.86], ao: 0.24, spec: 0.44, rimStr: 0.46 },
  glacialCrystal: { base: [0.34, 0.68, 0.88], rim: [0.68, 0.92, 0.98], ao: 0.16, spec: 0.48, rimStr: 0.5 },

  // Nightlord Eclipse Casket
  obsidianDark: { base: [0.12, 0.1, 0.18], rim: [0.38, 0.3, 0.58], ao: 0.32, spec: 0.3, rimStr: 0.52 },
  obsidianFacet: { base: [0.18, 0.15, 0.27], rim: [0.48, 0.4, 0.72], ao: 0.26, spec: 0.36, rimStr: 0.54 },
  eclipseSlate: { base: [0.22, 0.19, 0.3], rim: [0.46, 0.42, 0.62], ao: 0.3, spec: 0.24, rimStr: 0.46 },
  eclipseGold: { base: [0.78, 0.58, 0.2], rim: [0.95, 0.82, 0.44], ao: 0.18, spec: 0.52, rimStr: 0.5 },
  eclipseGoldDark: { base: [0.54, 0.39, 0.14], rim: [0.8, 0.64, 0.28], ao: 0.24, spec: 0.44, rimStr: 0.46 },
  velvetVoid: { base: [0.14, 0.06, 0.24], rim: [0.38, 0.2, 0.56], ao: 0.38, spec: 0.16, rimStr: 0.42 },

  // Shared Treasure Hoard Metals
  treasureGold: { base: [0.82, 0.64, 0.18], rim: [0.98, 0.86, 0.44], ao: 0.18, spec: 0.54, rimStr: 0.5 },
  treasureGoldDeep: { base: [0.64, 0.46, 0.12], rim: [0.88, 0.72, 0.3], ao: 0.22, spec: 0.48, rimStr: 0.46 },
  treasureSilver: { base: [0.58, 0.65, 0.74], rim: [0.84, 0.9, 0.98], ao: 0.2, spec: 0.52, rimStr: 0.48 },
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
  isotropic?: boolean;
}

/**
 * Hard top-cap linear luminance & max vertex-color guard:
 * Clamps every baked channel `<= TREASURE_CHESTS_MAX_VERT_COLOR` (0.90), and for EVERY vertex
 * with upward-facing normal (`ny > 0.45` on static bodies, or ALL normals when `isotropic = true`
 * for articulated/rotating lids, clasps, medallions, seals, and levitating orb rings) enforces
 * linear luminance `0.2126*r + 0.7152*g + 0.0722*b <= 0.642` (strictly `< Math.pow(0.82, 2.2)`
 * and `< 0.65`) so zero marble domes, gold lids, silver plates, or oak tops blow out to white
 * at any hinge or spin angle.
 */
function enforceTopCapLuminanceGuard(
  geo: THREE.BufferGeometry,
  isotropic = false,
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, TREASURE_CHESTS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, TREASURE_CHESTS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, TREASURE_CHESTS_MAX_VERT_COLOR) : 0;

    const ny = nArr[o + 1];
    if (isotropic || ny > 0.45) {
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
 * highlight into linear vertex colors, attenuating horizontal top-cap rim lighting by
 * `(1 - ny * ny * 0.85)`, decoding sRGB->linear (`Math.pow(c, 2.2)`), clamping every channel
 * `<= TREASURE_CHESTS_MAX_VERT_COLOR`, and enforcing `luma <= 0.642` for every vertex with `ny > 0.5`.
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
  const isotropic = opts.isotropic ?? false;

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

    // Attenuate horizontal top-cap rim lighting by `(1 - ny * ny * 0.85)`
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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, TREASURE_CHESTS_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, TREASURE_CHESTS_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, TREASURE_CHESTS_MAX_VERT_COLOR);

    if (isotropic || ny > 0.45) {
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

function reBakeArchAfterTransform(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: ArchBakeOpts = {},
): THREE.BufferGeometry {
  const nonIdx = ensureNonIndexedValid(geo);
  return bakeArchitecturalGeo(nonIdx, base, rim, opts);
}

/**
 * Per-Part Transform & Bake Helper: transforms an individual material subpart into its final pose,
 * optionally clamps `minY >= 0`, re-bakes its own material tone separately before merging,
 * and pushes it onto `parts`.
 */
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
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz);
  if (clampFloor) clampGeoMinY(rawGeo, 0);
  const baked = reBakeArchAfterTransform(rawGeo, tone.base, tone.rim, {
    aoStrength: tone.ao,
    metallicSpec: tone.spec,
    rimStrength: tone.rimStr,
  });
  parts.push(baked);
}

/**
 * Bakes linear luminous vertex shading in `[0.38, 0.90]` for glowing gems, crystal clasps & rune
 * inlays whose HDR intensity is strictly clamped `<= TREASURE_CHESTS_MAX_HDR` on the material.
 */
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
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, TREASURE_CHESTS_MAX_VERT_COLOR);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, TREASURE_CHESTS_MAX_VERT_COLOR);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, TREASURE_CHESTS_MAX_VERT_COLOR);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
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
      col.fill(0.45, off * 3, (off + count) * 3);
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

/**
 * Lofts an 8-edge chamfered architectural block/plinth/molding/ingot with beveled top and bottom
 * lips (base flush at y = 0, top at y = height).
 */
function buildRawChamferedBeam(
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
  const insetXZ = [b * 0.45, 0, 0, b * 0.52];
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
 * Generates an ordered 8-point chamfered rectangular polygon in XZ plane oriented so that
 * increasing vertex index moves from +Z toward +X (matching outward normal winding for upward lofts).
 */
function makeChamferedRectPolygon(
  halfW: number,
  halfD: number,
  chamfer: number,
): readonly [number, number][] {
  const c = Math.min(chamfer, halfW * 0.42, halfD * 0.42);
  const xi = Math.max(0.01, halfW - c);
  const zi = Math.max(0.01, halfD - c);
  return [
    [-xi, halfD],
    [xi, halfD],
    [halfW, zi],
    [halfW, -zi],
    [xi, -halfD],
    [-xi, -halfD],
    [-halfW, -zi],
    [-halfW, zi],
  ];
}

/**
 * Generates an ordered elongated 8-point hexagonal-sarcophagus polygon in XZ plane
 * (broad chamfered front & back faces with pronounced faceted side prows) for the
 * Nightlord Eclipse Casket.
 */
function makeHexSarcophagusPolygon(
  halfW: number,
  halfD: number,
  prowInsetX: number,
  prowHalfZ: number,
): readonly [number, number][] {
  const xFace = Math.max(0.05, halfW - prowInsetX);
  const zProw = Math.min(halfD * 0.65, prowHalfZ);
  return [
    [-xFace, halfD],
    [xFace, halfD],
    [halfW, zProw],
    [halfW, -zProw],
    [xFace, -halfD],
    [-xFace, -halfD],
    [-halfW, -zProw],
    [-halfW, zProw],
  ];
}

/**
 * Builds a TRUE OPEN-HOLLOW sculpted chest basin from matching outer & inner polygonal footprints:
 * beveled lower foot-collar -> sculpted outer walls (optional belly/taper) -> proud beveled top rim
 * lip -> recessed inner walls descending to `yFloor` -> sealed underside (interior velvet floor is
 * placed cleanly as its own separately-baked part at `yFloor`).
 * Guarantees 100% unobstructed open interior basin when `lidPivot` rotates open!
 */
function buildRawHollowChestBody(
  outerPoly: readonly [number, number][],
  innerPoly: readonly [number, number][],
  yBot: number,
  yTop: number,
  yFloor: number,
  opts: {
    botScale?: number;
    midScale?: number;
    topScale?: number;
    bevelY?: number;
    lipBevelFrac?: number;
  } = {},
): THREE.BufferGeometry {
  const n = outerPoly.length;
  const h = Math.max(0.05, yTop - yBot);
  const botS = opts.botScale ?? 0.96;
  const midS = opts.midScale ?? 1.02;
  const topS = opts.topScale ?? 1.0;
  const bY = Math.min(opts.bevelY ?? 0.032, h * 0.14);
  const lipFrac = clamp(opts.lipBevelFrac ?? 0.16, 0.06, 0.32);

  // Profile rings along the continuous closed cross-section of the hollow wall:
  // 0: outer bottom bevel -> 1: outer lower -> 2: outer mid-belly -> 3: outer upper
  // -> 4: outer top lip bevel -> 5: inner top lip bevel -> 6: inner upper -> 7: inner floor rim
  interface WallRing {
    y: number;
    mixInner: number;
    scale: number;
  }

  const wallRings: readonly WallRing[] = [
    { y: yBot, mixInner: 0.0, scale: botS * 0.975 },
    { y: yBot + bY, mixInner: 0.0, scale: botS },
    { y: lerp(yBot, yTop, 0.48), mixInner: 0.0, scale: midS },
    { y: yTop - bY, mixInner: 0.0, scale: topS },
    { y: yTop, mixInner: lipFrac, scale: topS },
    { y: yTop, mixInner: 1.0 - lipFrac, scale: 1.0 },
    { y: yTop - bY * 0.65, mixInner: 1.0, scale: 1.0 },
    { y: yFloor, mixInner: 1.0, scale: 0.99 },
  ];

  const pos: number[] = [];
  const idx: number[] = [];
  const nRings = wallRings.length;

  for (let r = 0; r < nRings; r++) {
    const wr = wallRings[r];
    for (let s = 0; s < n; s++) {
      const ox = outerPoly[s][0] * wr.scale;
      const oz = outerPoly[s][1] * wr.scale;
      const ix = innerPoly[s][0];
      const iz = innerPoly[s][1];
      const x = lerp(ox, ix, wr.mixInner);
      const z = lerp(oz, iz, wr.mixInner);
      pos.push(x, wr.y, z);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * n;
    const rowB = (r + 1) * n;
    for (let s = 0; s < n; s++) {
      const sn = (s + 1) % n;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  // Seal outer underside at yBot (downward facing normal)
  const botC = pos.length / 3;
  pos.push(0, yBot, 0);
  for (let s = 0; s < n; s++) {
    const sn = (s + 1) % n;
    idx.push(botC, sn, s);
  }

  // Seal inner cavity floor base slightly beneath velvet cushion (`yFloor`) so zero underside leaks
  const innerFloorC = pos.length / 3;
  const lastRow = (nRings - 1) * n;
  pos.push(0, yFloor, 0);
  for (let s = 0; s < n; s++) {
    const sn = (s + 1) % n;
    idx.push(innerFloorC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a proud open perimeter trim collar / molding frame (`+0.015..0.025m` proud outside the
 * chest body panels) following any polygonal contour without burying interior cavities.
 */
function buildRawPerimeterFrame(
  outerPoly: readonly [number, number][],
  innerPoly: readonly [number, number][],
  yBot: number,
  yTop: number,
  bevel = 0.014,
): THREE.BufferGeometry {
  const n = outerPoly.length;
  const bY = Math.min(bevel, (yTop - yBot) * 0.28);
  const rings: readonly { y: number; m: number }[] = [
    { y: yBot, m: 0.14 },
    { y: yBot + bY, m: 0.0 },
    { y: yTop - bY, m: 0.0 },
    { y: yTop, m: 0.16 },
    { y: yTop, m: 0.88 },
    { y: yTop - bY * 0.5, m: 1.0 },
    { y: yBot + bY * 0.5, m: 1.0 },
    { y: yBot, m: 0.88 },
  ];
  const nRings = rings.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const m = rings[r].m;
    const y = rings[r].y;
    for (let s = 0; s < n; s++) {
      pos.push(
        lerp(outerPoly[s][0], innerPoly[s][0], m),
        y,
        lerp(outerPoly[s][1], innerPoly[s][1], m),
      );
    }
  }

  for (let r = 0; r < nRings; r++) {
    const rNext = (r + 1) % nRings;
    const rowA = r * n;
    const rowB = rNext * n;
    for (let s = 0; s < n; s++) {
      const sn = (s + 1) % n;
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
 * Builds a sculpted arched or beveled HOLLOW chest lid shell in `lidPivot` local coordinates:
 *   - Rear hinge edge sits flush at `z = 0, y = 0`
 *   - Front lip edge sits flush at `z = depth, y = 0`
 *   - Width spans `[-halfW, +halfW]` with beveled side gables and a recessed underside ceiling
 *     so opening the lid exposes an authentic hollow dark interior framed by a solid lip!
 */
function buildRawHollowArchedLid(
  width: number,
  depth: number,
  archHeight: number,
  wallThick: number,
  profilePts: readonly (readonly [number, number])[], // [zFrac in 0..1, yFrac in 0..1]
  opts: {
    endBevelX?: number;
    endTaperTop?: number;
  } = {},
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const endBevel = Math.min(opts.endBevelX ?? 0.045, hw * 0.25);
  const topTaper = opts.endTaperTop ?? 0.96;
  const nProf = profilePts.length;

  // Build closed 2D loop in YZ plane for outer arch + recessed inner cavity:
  // Outer arch: i = 0..nProf-1 (z from 0 -> depth)
  // Inner cavity: i = nProf-1..0 inset by wallThick (leaving flat seating rim at y = 0)
  const loopYZ: [number, number][] = [];
  for (let i = 0; i < nProf; i++) {
    const z = profilePts[i][0] * depth;
    const y = profilePts[i][1] * archHeight;
    loopYZ.push([z, y]);
  }
  // Inner return (front lip -> inner arch -> rear lip)
  for (let i = nProf - 1; i >= 0; i--) {
    const zf = profilePts[i][0];
    const yf = profilePts[i][1];
    const zRaw = zf * depth;
    const yRaw = yf * archHeight;
    const zIn = clamp(zRaw + (0.5 - zf) * wallThick * 2.0, wallThick, depth - wallThick);
    const yIn = i === 0 || i === nProf - 1 ? 0 : Math.max(0.02, yRaw - wallThick);
    loopYZ.push([zIn, yIn]);
  }

  const loopLen = loopYZ.length;
  const xSlices = [-hw, -hw + endBevel, hw - endBevel, hw];
  const insetXZ = [0.025, 0.0, 0.0, 0.025];

  const pos: number[] = [];
  const idx: number[] = [];

  // Loft outer barrel surface + inner vaulted ceiling along X
  for (let s = 0; s < xSlices.length; s++) {
    const xBase = xSlices[s];
    const bevelScale = 1 - insetXZ[s];
    for (let k = 0; k < loopLen; k++) {
      const z0 = loopYZ[k][0];
      const y0 = loopYZ[k][1];
      const yNorm = clamp(y0 / Math.max(0.01, archHeight), 0, 1);
      const xScaled = xBase * lerp(1.0, topTaper, yNorm);
      const zCentered = (z0 - depth * 0.5) * bevelScale + depth * 0.5;
      const yScaled = y0 * (s === 0 || s === xSlices.length - 1 ? 0.96 : 1.0);
      pos.push(xScaled, yScaled, zCentered);
    }
  }

  for (let s = 0; s < xSlices.length - 1; s++) {
    const rowA = s * loopLen;
    const rowB = (s + 1) * loopLen;
    for (let k = 0; k < loopLen; k++) {
      const kn = (k + 1) % loopLen;
      idx.push(rowA + k, rowB + k, rowA + kn);
      idx.push(rowA + kn, rowB + k, rowB + kn);
    }
  }

  // Cap left gable (`-hw`) and right gable (`+hw`) cleanly around the arch center
  const gableZ = depth * 0.5;
  const gableY = archHeight * 0.42;

  const leftC = pos.length / 3;
  pos.push(-hw * lerp(1, topTaper, 0.42), gableY, gableZ);
  for (let k = 0; k < loopLen; k++) {
    const kn = (k + 1) % loopLen;
    idx.push(leftC, k, kn);
  }

  const rightC = pos.length / 3;
  const lastSlice = (xSlices.length - 1) * loopLen;
  pos.push(hw * lerp(1, topTaper, 0.42), gableY, gableZ);
  for (let k = 0; k < loopLen; k++) {
    const kn = (k + 1) % loopLen;
    idx.push(rightC, lastSlice + kn, lastSlice + k);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a proud arched strap band following a lid profile `[zFrac, yFrac]` at width `bandWidth`
 * and proud offset `+proud` outside the lid outer surface (never coplanar!).
 */
function buildRawLidStrapBand(
  depth: number,
  archHeight: number,
  bandWidth: number,
  bandThick: number,
  proud: number,
  profilePts: readonly (readonly [number, number])[],
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const hws: number[] = [];
  const hts: number[] = [];
  const n = profilePts.length;
  for (let i = 0; i < n; i++) {
    const zf = profilePts[i][0];
    const yf = profilePts[i][1];
    // Outward normal direction in YZ plane relative to arch center `(depth*0.5, 0)`
    const dz = (zf - 0.5) * depth;
    const dy = yf * archHeight;
    const len = Math.hypot(dz, dy) || 1;
    const nz = dz / len;
    const ny = dy / len;
    const z = zf * depth + nz * (proud + bandThick * 0.5);
    const y = Math.max(0.014, yf * archHeight + ny * (proud + bandThick * 0.5));
    pts.push([0, y, z]);
    hws.push(bandWidth * 0.5);
    hts.push(bandThick * 0.5);
  }
  return buildRawSweptRib(pts, hws, hts, { capEnds: true, bevelRatio: 0.3 });
}

interface TurnedRing {
  y: number;
  rx: number;
  rz?: number;
  xOff?: number;
  zOff?: number;
  fluteAmp?: number;
  twist?: number;
}

/**
 * Multi-ring turned/polygonal loft builder for coins, chalices, hinge barrels, rivets,
 * fluted pilasters, crystal spires, and relic scrolls.
 */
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
 * Sweeps a beveled octagonal cross-section rib along a 3D polyline (for curved lid straps,
 * gilded crescent-horn lid ribs, lion-claw scroll legs, and corner buttresses).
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
 * Sculpted faceted torus-style ring in XZ plane (for forged carry rings, gilded eclipse seal lock,
 * and chalice rims).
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
 * Faceted bipyramid crystal/gem (for ruby gems, dawn sun-gems, cryo-crystals, eclipse motes,
 * and floating abyssal shards).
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
      { y: -botH * 0.3, rx: rx * 0.84, rz: rz * 0.84 },
      { y: 0, rx, rz },
      { y: topH * 0.3, rx: rx * 0.84, rz: rz * 0.84 },
      { y: topH, rx: 0.002, rz: 0.002 },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

/**
 * Sculpted domed treasure mound (organic heaped bed of coins/gems fitting cleanly inside an
 * open-hollow chest cavity).
 */
function buildRawCoinMound(
  halfW: number,
  halfD: number,
  height: number,
  rings = 5,
  sides = 14,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const f = r / rings;
    const radScale = Math.cos(f * Math.PI * 0.5);
    const yBase = Math.sin(f * Math.PI * 0.5) * height;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ripple = 1 + 0.06 * Math.sin(a * 3.0 + f * 4.0) * (1 - f);
      const bumpY = 0.025 * Math.cos(a * 5.0 + f * 3.0) * Math.sin(f * Math.PI);
      const rx = Math.max(0.012, halfW * radScale * ripple);
      const rz = Math.max(0.012, halfD * radScale * ripple);
      pos.push(Math.sin(a) * rx, Math.max(0, yBase + bumpY), Math.cos(a) * rz);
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
  pos.push(0, height + 0.012, 0);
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
 * Builds a UV-mapped multi-ring rising reward ribbon plume column (`y = 0..height`, open tapered
 * shell with elliptical cross-section matching the open chest mouth). Pure `position + uv + normal`.
 */
function buildUvRewardPlume(
  rings: readonly { y: number; rx: number; rz: number; v: number }[],
  sides = 18,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = sides + 1;

  for (let r = 0; r < rings.length; r++) {
    const rd = rings[r];
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU;
      pos.push(Math.sin(a) * rd.rx, rd.y, Math.cos(a) * rd.rz);
      uvs.push(u, rd.v);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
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
 * UV-mapped elliptical floor discovery aura / interior glow disk (XZ plane, pure `position + uv + normal`).
 */
function buildUvDiskGeo(
  radiusX: number,
  radiusZ: number,
  radialSegs = 24,
  rings = 3,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  pos.push(0, 0, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const f = r / rings;
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(ca * radiusX * f, 0, sa * radiusZ * f);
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

// ============================================================================
// 6. Custom WebGL2-Safe GLSL Shaders (NormalBlending, HDR strictly <= 1.80)
// ============================================================================

const CHEST_UV_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Rising Treasure Reward Ribbon Plume (sheer ethereal light-ribbons keeping interior treasure hoards crystal-clear)
const REWARD_PLUME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uOpen;
uniform float uAbyssalMode;
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
varying vec2 vUv;

void main() {
  // vUv.x: circumference [0..1], vUv.y: chest mouth 0 -> plume peak 1
  float scrollY = vUv.y * 4.4 - uTime * 2.4 + uPhase;
  float ribbonA = sin(vUv.x * 25.13274 + scrollY * 1.75 + sin(vUv.y * 5.2 - uTime * 1.6) * 0.65);
  float ribbonB = cos(vUv.x * 37.69911 - scrollY * 1.35 + uPhase * 1.3);
  float wisps = 0.5 + 0.34 * ribbonA + 0.16 * ribbonB;

  float baseSoft = smoothstep(0.18, 0.46, vUv.y);
  float topFade = pow(1.0 - smoothstep(0.32, 0.96, vUv.y + (0.48 - wisps) * 0.18), 1.35);
  float streak = pow(smoothstep(0.32, 0.88, wisps), 1.9);

  // Dark-core abyssal contrast for Nightlord Eclipse Casket vs luminous warm/cryo ribbons
  vec3 abyssCore = vec3(0.14, 0.04, 0.24);
  vec3 lowCol = mix(uCoreColor * 0.65, abyssCore, uAbyssalMode);
  float rimFactor = clamp(smoothstep(0.28, 0.88, streak) + (1.0 - vUv.y) * 0.14, 0.0, 1.0);
  vec3 col = mix(lowCol, uRimColor, rimFactor);
  col = mix(col, uCoreColor, smoothstep(0.72, 0.98, streak) * (1.0 - uAbyssalMode * 0.45));
  col *= (0.76 + 0.28 * uOpen);
  col = min(col, vec3(1.8));

  float alpha = baseSoft * topFade * (0.10 + 0.42 * streak) * uOpen * 0.62;
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.34));
}
`;

// Subtle Sealed Floor Discovery Aura Ring (pulses gently when closed, brightens on proximity)
const DISCOVERY_AURA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uStrength;
uniform vec3 uOuterColor;
uniform vec3 uInnerColor;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  float ring = 1.0 - smoothstep(0.05, 0.14, abs(r - 0.78));
  float innerSoft = (1.0 - smoothstep(0.25, 0.92, r)) * 0.42;
  float shimmer = 0.82 + 0.18 * sin(ang * 4.0 - uTime * 2.2 + uPhase);
  float pulse = 0.86 + 0.14 * sin(uTime * 3.0 + uPhase);

  float mask = clamp(ring * 0.88 + innerSoft, 0.0, 1.0) * shimmer;
  vec3 col = mix(uOuterColor, uInnerColor, clamp(ring * 0.75 + (1.0 - r) * 0.35, 0.0, 1.0));
  col *= pulse * (0.62 + 0.42 * uStrength);
  col = min(col, vec3(1.8));

  float edgeFade = 1.0 - smoothstep(0.86, 1.0, r);
  float alpha = edgeFade * mask * uStrength * 0.58;
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
}
`;

// ============================================================================
// 7. Shared Chest Geometry Builders (4 Sculpted Articulated Kinds)
// ============================================================================

interface OakChestGeos {
  bodyStatic: THREE.BufferGeometry;
  hoardStatic: THREE.BufferGeometry;
  hoardGems: THREE.BufferGeometry;
  lidStatic: THREE.BufferGeometry;
  claspStatic: THREE.BufferGeometry;
  claspGlow: THREE.BufferGeometry;
  plumeOuter: THREE.BufferGeometry;
  plumeCore: THREE.BufferGeometry;
  moteGeo: THREE.BufferGeometry;
  auraDisk: THREE.BufferGeometry;
}

interface GiltChestGeos {
  bodyStatic: THREE.BufferGeometry;
  hoardStatic: THREE.BufferGeometry;
  hoardGems: THREE.BufferGeometry;
  lidStatic: THREE.BufferGeometry;
  claspStatic: THREE.BufferGeometry;
  claspGlow: THREE.BufferGeometry;
  plumeOuter: THREE.BufferGeometry;
  plumeCore: THREE.BufferGeometry;
  moteGeo: THREE.BufferGeometry;
  auraDisk: THREE.BufferGeometry;
}

interface FrostChestGeos {
  bodyStatic: THREE.BufferGeometry;
  bodyCrystalGlow: THREE.BufferGeometry;
  hoardStatic: THREE.BufferGeometry;
  hoardGems: THREE.BufferGeometry;
  lidStatic: THREE.BufferGeometry;
  claspStatic: THREE.BufferGeometry;
  claspGlow: THREE.BufferGeometry;
  plumeOuter: THREE.BufferGeometry;
  plumeCore: THREE.BufferGeometry;
  moteGeo: THREE.BufferGeometry;
  auraDisk: THREE.BufferGeometry;
}

interface NightlordChestGeos {
  bodyStatic: THREE.BufferGeometry;
  bodyRuneGlow: THREE.BufferGeometry;
  hoardStatic: THREE.BufferGeometry;
  hoardGems: THREE.BufferGeometry;
  orbStatic: THREE.BufferGeometry;
  orbGlow: THREE.BufferGeometry;
  lidStatic: THREE.BufferGeometry;
  lidRuneGlow: THREE.BufferGeometry;
  sealStatic: THREE.BufferGeometry;
  sealGlow: THREE.BufferGeometry;
  plumeOuter: THREE.BufferGeometry;
  plumeCore: THREE.BufferGeometry;
  moteGeo: THREE.BufferGeometry;
  auraDisk: THREE.BufferGeometry;
}

interface SharedChestsGeos {
  oak: OakChestGeos;
  gilt: GiltChestGeos;
  frost: FrostChestGeos;
  nightlord: NightlordChestGeos;
}

// Helper: add domed rivet stud
function addRivetStud(
  parts: THREE.BufferGeometry[],
  tone: MatTone,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  radius = 0.022,
  height = 0.018,
): void {
  const raw = buildRawTurnedLoft(
    [
      { y: 0, rx: radius, rz: radius },
      { y: height * 0.55, rx: radius * 0.85, rz: radius * 0.85 },
      { y: height, rx: radius * 0.25, rz: radius * 0.25 },
    ],
    8,
    { capBottom: false, capTop: true },
  );
  placeTonePart(parts, raw, tone, x, y, z, rx, ry, rz);
}

// Helper: add a sculpted cylindrical hinge barrel oriented along X
function addHingeBarrelX(
  parts: THREE.BufferGeometry[],
  tone: MatTone,
  cx: number,
  cy: number,
  cz: number,
  length: number,
  radius: number,
): void {
  const halfL = length * 0.5;
  const raw = buildRawTurnedLoft(
    [
      { y: -halfL, rx: radius * 0.82 },
      { y: -halfL + 0.016, rx: radius },
      { y: -halfL * 0.35, rx: radius * 1.1 },
      { y: halfL * 0.35, rx: radius * 1.1 },
      { y: halfL - 0.016, rx: radius },
      { y: halfL, rx: radius * 0.82 },
    ],
    10,
    { capBottom: true, capTop: true },
  );
  placeTonePart(parts, raw, tone, cx, cy, cz, 0, 0, Math.PI * 0.5);
}

// Helper: add a small stack of sculpted beveled gold/silver coins
function addCoinStack(
  parts: THREE.BufferGeometry[],
  tone: MatTone,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  tiltX = 0,
  tiltZ = 0,
): void {
  const raw = buildRawTurnedLoft(
    [
      { y: 0, rx: radius * 0.94 },
      { y: height * 0.14, rx: radius },
      { y: height * 0.5, rx: radius * 0.98 },
      { y: height * 0.86, rx: radius },
      { y: height, rx: radius * 0.92 },
    ],
    10,
    { capBottom: true, capTop: true },
  );
  placeTonePart(parts, raw, tone, x, y, z, tiltX, 0, tiltZ);
}

// ----------------------------------------------------------------------------
// Kind 0 Builder: Oak Wayfarer Chest (`oak_wayfarer_chest`)
// ----------------------------------------------------------------------------
function buildOakWayfarerChestGeos(): OakChestGeos {
  const bodyParts: THREE.BufferGeometry[] = [];
  const hoardParts: THREE.BufferGeometry[] = [];
  const hoardGemParts: THREE.BufferGeometry[] = [];
  const lidParts: THREE.BufferGeometry[] = [];
  const claspParts: THREE.BufferGeometry[] = [];
  const claspGlowParts: THREE.BufferGeometry[] = [];

  const bodyHalfW = 0.71; // 1.42m body width
  const bodyHalfD = 0.47; // 0.94m body depth (rear hinge at z = -0.47, y = 0.72)
  const hingeY = 0.72;

  // 1. Grounded Beveled Oak Skid-Feet + Iron Toe Caps (`minY = 0.000`)
  for (const sx of [-1, 1]) {
    const fx = sx * 0.54;
    placeTonePart(
      bodyParts,
      buildRawChamferedBeam(0.18, 0.11, 0.98, 0.025, { topTaperX: 0.9, topTaperZ: 0.94 }),
      TONE.oakDark,
      fx,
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
    // Forged-iron toe caps front & back on skids (`minY = 0.000`)
    for (const sz of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(0.20, 0.085, 0.14, 0.02),
        TONE.ironForged,
        fx,
        0.0,
        sz * 0.44,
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

  // 2. TRUE OPEN-HOLLOW Chamfered Oak Trunk Basin (`y = 0.09..0.72m`, recessed floor at `y = 0.24m`)
  const outerPoly = makeChamferedRectPolygon(bodyHalfW, bodyHalfD, 0.06);
  const innerPoly = makeChamferedRectPolygon(bodyHalfW - 0.095, bodyHalfD - 0.095, 0.04);
  placeTonePart(
    bodyParts,
    buildRawHollowChestBody(outerPoly, innerPoly, 0.09, hingeY, 0.24, {
      botScale: 0.96,
      midScale: 1.025,
      topScale: 1.0,
      bevelY: 0.032,
    }),
    TONE.oakWarm,
  );

  // Recessed interior crimson-velvet cushion lining (`y = 0.24..0.285m`)
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(1.20, 0.045, 0.72, 0.02),
    TONE.velvetCrimson,
    0,
    0.24,
    0,
  );

  // Subtle dark-oak horizontal plank groove moldings along front/back & sides (+0.012m proud)
  for (const py of [0.29, 0.48]) {
    for (const sz of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(1.36, 0.032, 0.022, 0.008),
        TONE.oakDark,
        0,
        py,
        sz * (bodyHalfD + 0.008),
      );
    }
    for (const sx of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(0.022, 0.032, 0.86, 0.008),
        TONE.oakDark,
        sx * (bodyHalfW + 0.008),
        py,
        0,
      );
    }
  }

  // 3. Proud Forged-Iron Perimeter Collar Bands (bottom & top lip, `+0.022m` proud)
  const collarOuter = makeChamferedRectPolygon(bodyHalfW + 0.022, bodyHalfD + 0.022, 0.065);
  const collarInner = makeChamferedRectPolygon(bodyHalfW - 0.018, bodyHalfD - 0.018, 0.05);
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(collarOuter, collarInner, 0.11, 0.19, 0.012),
    TONE.ironForged,
  );
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(collarOuter, collarInner, hingeY - 0.085, hingeY - 0.006, 0.012),
    TONE.ironBand,
  );

  // 4. Proud Forged-Iron Corner Brackets & Vertical Strap Bands (+0.022m proud) + Brass Rivets
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(0.11, 0.56, 0.11, 0.022),
        TONE.ironBand,
        sx * (bodyHalfW - 0.012),
        0.13,
        sz * (bodyHalfD - 0.012),
      );
      for (const ry of [0.22, 0.41, 0.60]) {
        addRivetStud(
          bodyParts,
          TONE.brassRich,
          sx * (bodyHalfW - 0.02),
          ry,
          sz * (bodyHalfD + 0.038),
          sz > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
          0,
          0,
          0.02,
          0.016,
        );
      }
    }
  }

  for (const strapX of [-0.41, 0.41]) {
    for (const sz of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(0.105, 0.58, 0.034, 0.01),
        TONE.ironBand,
        strapX,
        0.12,
        sz * (bodyHalfD + 0.012),
      );
      for (const ry of [0.24, 0.43, 0.60]) {
        addRivetStud(
          bodyParts,
          TONE.brassRich,
          strapX,
          ry,
          sz * (bodyHalfD + 0.028),
          sz > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
          0,
          0,
          0.019,
          0.015,
        );
      }
    }
  }

  // Front Brass Keyhole Escutcheon Plate on body rim (clasp seats over this)
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(0.18, 0.19, 0.032, 0.012),
    TONE.brassDark,
    0,
    0.50,
    bodyHalfD + 0.018,
  );
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(0.034, 0.075, 0.018, 0.006),
    TONE.ironForged,
    0,
    0.555,
    bodyHalfD + 0.032,
  );

  // 5. Forged-Iron Side Carry Rings (`x = ±0.74..0.78m` -> total width `~1.56m`)
  for (const sx of [-1, 1]) {
    placeTonePart(
      bodyParts,
      buildRawChamferedBeam(0.035, 0.18, 0.22, 0.012),
      TONE.ironForged,
      sx * (bodyHalfW + 0.016),
      0.35,
      0,
    );
    placeTonePart(
      bodyParts,
      buildRawFacetedRing(0.105, 0.022, 8, 14, 1.0),
      TONE.ironBand,
      sx * (bodyHalfW + 0.056),
      0.38,
      0,
      0,
      0,
      sx * 1.24,
    );
  }

  // 6. Rear Forged-Iron Hinge Barrels (lower anchors at `y = hingeY, z = -bodyHalfD`)
  for (const hx of [-0.41, 0.41]) {
    addHingeBarrelX(bodyParts, TONE.ironBand, hx - 0.055, hingeY - 0.008, -bodyHalfD - 0.016, 0.075, 0.032);
    addHingeBarrelX(bodyParts, TONE.ironBand, hx + 0.055, hingeY - 0.008, -bodyHalfD - 0.016, 0.075, 0.032);
  }

  // 7. Interior Treasure Mound (heaped gold coins + 3 ruby gems + rolled brass-buckled scroll)
  placeTonePart(
    hoardParts,
    buildRawCoinMound(0.56, 0.33, 0.34, 5, 14),
    TONE.treasureGold,
    -0.04,
    0.27,
    0.0,
  );
  // Scattered coin stacks & tilted gold coins crowning the mound
  const coinStacks: readonly [number, number, number, number, number, number, number][] = [
    [-0.36, 0.41, 0.12, 0.068, 0.11, 0.08, -0.1],
    [-0.22, 0.50, -0.08, 0.064, 0.13, -0.06, 0.12],
    [-0.08, 0.56, 0.06, 0.072, 0.10, 0.1, 0.04],
    [0.09, 0.54, -0.10, 0.062, 0.11, -0.09, -0.08],
    [-0.44, 0.37, -0.12, 0.058, 0.09, 0.12, 0.06],
    [0.18, 0.47, 0.14, 0.060, 0.08, -0.08, 0.14],
    [-0.14, 0.54, 0.18, 0.054, 0.07, 0.16, -0.12],
    [0.34, 0.39, -0.14, 0.056, 0.08, -0.12, -0.06],
  ];
  for (let i = 0; i < coinStacks.length; i++) {
    const [cx, cy, cz, cr, ch, rx, rz] = coinStacks[i];
    addCoinStack(
      hoardParts,
      i % 2 === 0 ? TONE.treasureGold : TONE.treasureGoldDeep,
      cx,
      cy,
      cz,
      cr,
      ch,
      rx,
      rz,
    );
  }

  // Rolled Brass-Buckled Wayfarer Relic Scroll resting diagonally on the right side
  const scrollRaw = buildRawTurnedLoft(
    [
      { y: -0.22, rx: 0.074 },
      { y: -0.18, rx: 0.08 },
      { y: 0.18, rx: 0.08 },
      { y: 0.22, rx: 0.074 },
    ],
    12,
  );
  placeTonePart(hoardParts, scrollRaw, TONE.scrollParchment, 0.30, 0.54, 0.04, 0.24, 0.32, 1.34);
  for (const bandOff of [-0.12, 0.12]) {
    const capRaw = buildRawTurnedLoft(
      [
        { y: bandOff - 0.022, rx: 0.087 },
        { y: bandOff + 0.022, rx: 0.087 },
      ],
      12,
    );
    placeTonePart(hoardParts, capRaw, TONE.brassRich, 0.30, 0.54, 0.04, 0.24, 0.32, 1.34);
  }

  // 3 Luminous Faceted Ruby Gems nestled inside the coin heap
  const rubies: readonly [number, number, number, number, number, number][] = [
    [-0.20, 0.61, 0.05, 0.075, 0.11, 0.22],
    [0.04, 0.63, -0.04, 0.082, 0.12, -0.18],
    [-0.04, 0.57, 0.18, 0.064, 0.09, 0.34],
  ];
  for (const [gx, gy, gz, gr, gh, rotZ] of rubies) {
    const g = buildRawBipyramid(gr, gr * 0.88, gh, gh * 0.65, 8);
    transformGeo(g, gx, gy, gz, 0.18, rotZ * 2.0, rotZ);
    hoardGemParts.push(bakeLuminousGeo(g, [0.9, 0.32, 0.24], [0.58, 0.1, 0.08]));
  }

  // 8. Articulated Curved Barrel-Vaulted Oak Lid (`lidPivot` local space: rear hinge at z=0, y=0)
  const lidDepth = bodyHalfD * 2; // 0.94m
  const lidArchH = 0.41; // closed height = 0.72 + 0.41 (+0.02 strap) = 1.15m!
  const oakLidProfile: readonly [number, number][] = [
    [0.0, 0.0],
    [0.04, 0.36],
    [0.14, 0.68],
    [0.30, 0.91],
    [0.50, 1.0],
    [0.70, 0.91],
    [0.86, 0.68],
    [0.96, 0.36],
    [1.0, 0.0],
  ];

  placeTonePart(
    lidParts,
    buildRawHollowArchedLid(1.42, lidDepth, lidArchH, 0.075, oakLidProfile, {
      endBevelX: 0.04,
      endTaperTop: 0.97,
    }),
    TONE.oakWarm,
  );

  // Proud Curved Forged-Iron Lid Strap Bands (`+0.018m` proud) & Brass Rivets
  for (const sx of [-0.675, -0.41, 0.41, 0.675]) {
    const isEnd = Math.abs(sx) > 0.55;
    placeTonePart(
      lidParts,
      buildRawLidStrapBand(lidDepth, lidArchH, isEnd ? 0.095 : 0.105, 0.026, 0.018, oakLidProfile),
      TONE.ironBand,
      sx,
      0,
      0,
    );
    // Brass rivets along the curved strap crest
    for (const [zf, yf] of [
      [0.14, 0.68],
      [0.5, 1.0],
      [0.86, 0.68],
    ] as const) {
      const zPos = zf * lidDepth;
      const yPos = yf * lidArchH + 0.036;
      const tilt = (zf - 0.5) * 1.45;
      addRivetStud(lidParts, TONE.brassRich, sx, yPos, zPos, tilt, 0, 0, 0.018, 0.014);
    }
  }

  // Proud front & rear iron lip trim on lid
  placeTonePart(
    lidParts,
    buildRawChamferedBeam(1.45, 0.055, 0.032, 0.01),
    TONE.ironBand,
    0,
    0.004,
    lidDepth + 0.012,
  );
  placeTonePart(
    lidParts,
    buildRawChamferedBeam(1.45, 0.055, 0.032, 0.01),
    TONE.ironBand,
    0,
    0.004,
    -0.012,
  );

  // Upper Rear Hinge Knuckles interlocking seamlessly at `z = 0, y = 0`
  for (const hx of [-0.41, 0.41]) {
    addHingeBarrelX(lidParts, TONE.ironBand, hx, 0.0, -0.016, 0.055, 0.034);
  }

  // 9. Articulated Front Brass Keyhole Clasp (`claspPivot` at `(0, 0.04, lidDepth)` in `lidPivot`)
  placeTonePart(
    claspParts,
    buildRawChamferedBeam(0.15, 0.21, 0.036, 0.012, { bottomTaperX: 0.78 }),
    TONE.brassRich,
    0,
    -0.16,
    0.022,
  );
  addHingeBarrelX(claspParts, TONE.brassDark, 0, 0.0, 0.02, 0.14, 0.022);
  const oakLockGem = buildRawBipyramid(0.032, 0.022, 0.042, 0.042, 6);
  transformGeo(oakLockGem, 0, -0.075, 0.042, Math.PI * 0.5, 0, 0);
  claspGlowParts.push(bakeLuminousGeo(oakLockGem, [0.9, 0.68, 0.24], [0.68, 0.36, 0.08]));

  // 10. Reward Plume Column & Rising Motes (`y = 0.52..1.85m` in chest space)
  const plumeOuter = buildUvRewardPlume(
    [
      { y: 0.0, rx: 0.46, rz: 0.26, v: 0.0 },
      { y: 0.32, rx: 0.54, rz: 0.32, v: 0.25 },
      { y: 0.78, rx: 0.44, rz: 0.28, v: 0.6 },
      { y: 1.28, rx: 0.24, rz: 0.16, v: 1.0 },
    ],
    18,
  );
  const plumeCore = buildUvRewardPlume(
    [
      { y: 0.0, rx: 0.28, rz: 0.16, v: 0.0 },
      { y: 0.36, rx: 0.34, rz: 0.20, v: 0.3 },
      { y: 0.84, rx: 0.24, rz: 0.14, v: 0.7 },
      { y: 1.18, rx: 0.10, rz: 0.07, v: 1.0 },
    ],
    14,
  );
  const moteGeo = bakeLuminousGeo(
    buildRawBipyramid(0.036, 0.036, 0.068, 0.055, 6),
    [0.9, 0.78, 0.36],
    [0.72, 0.44, 0.12],
  );
  const auraDisk = buildUvDiskGeo(0.96, 0.72, 24, 3);

  return {
    bodyStatic: mergeSculptedGeos(bodyParts, true),
    hoardStatic: mergeSculptedGeos(hoardParts, true),
    hoardGems: mergeSculptedGeos(hoardGemParts, false),
    lidStatic: mergeSculptedGeos(lidParts, true, true),
    claspStatic: mergeSculptedGeos(claspParts, true, true),
    claspGlow: mergeSculptedGeos(claspGlowParts, false),
    plumeOuter,
    plumeCore,
    moteGeo,
    auraDisk,
  };
}

// ----------------------------------------------------------------------------
// Kind 1 Builder: Gilt Crucible Coffer (`gilt_crucible_coffer`)
// ----------------------------------------------------------------------------
function buildGiltCrucibleCofferGeos(): GiltChestGeos {
  const bodyParts: THREE.BufferGeometry[] = [];
  const hoardParts: THREE.BufferGeometry[] = [];
  const hoardGemParts: THREE.BufferGeometry[] = [];
  const lidParts: THREE.BufferGeometry[] = [];
  const claspParts: THREE.BufferGeometry[] = [];
  const claspGlowParts: THREE.BufferGeometry[] = [];

  const bodyHalfW = 0.79; // 1.58m body, ~1.75m across pilasters & cornice
  const bodyHalfD = 0.52; // 1.04m depth (rear hinge at z = -0.52, y = 0.80)
  const hingeY = 0.8;

  // 1. Four Sculpted Burnished-Gold Lion-Claw Feet (`minY = 0.000..0.22m`)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = sx * 0.70;
      const fz = sz * 0.43;
      const footYaw = Math.atan2(sx, sz);
      // Paw pad seated flush on ground (`minY = 0.000`)
      placeTonePart(
        bodyParts,
        buildRawTurnedLoft(
          [
            { y: 0.0, rx: 0.125, rz: 0.14 },
            { y: 0.055, rx: 0.132, rz: 0.145, fluteAmp: 0.12 },
            { y: 0.11, rx: 0.095, rz: 0.105 },
            { y: 0.18, rx: 0.115, rz: 0.115 },
          ],
          10,
          { fluteLobes: 4 },
        ),
        TONE.giltImperial,
        fx,
        0.0,
        fz,
        0,
        footYaw,
        0,
        1,
        1,
        1,
        true,
      );
      // 3 sculpted forward-gripping lion claws per paw (`minY = 0.000`)
      for (const ca of [-0.45, 0, 0.45]) {
        const ang = footYaw + ca;
        placeTonePart(
          bodyParts,
          buildRawChamferedBeam(0.044, 0.075, 0.095, 0.014, { topTaperX: 0.65, topTaperZ: 0.65 }),
          TONE.giltDeep,
          fx + Math.sin(ang) * 0.095,
          0.0,
          fz + Math.cos(ang) * 0.095,
          0,
          ang,
          0,
          1,
          1,
          1,
          true,
        );
      }
      // Curved lion-scroll ankle bracket hugging the coffer corner
      placeTonePart(
        bodyParts,
        buildRawSweptRib(
          [
            [0, 0.12, 0.08],
            [0, 0.18, 0.05],
            [0, 0.25, 0.0],
          ],
          [0.068, 0.056, 0.064],
          [0.042, 0.036, 0.038],
        ),
        TONE.giltImperial,
        fx,
        0,
        fz,
        0,
        footYaw,
        0,
      );
    }
  }

  // 2. Stepped Antique-Gold Lower Plinth Frame (`y = 0.16..0.24m`)
  const plinthOuter = makeChamferedRectPolygon(bodyHalfW + 0.06, bodyHalfD + 0.05, 0.08);
  const plinthInner = makeChamferedRectPolygon(bodyHalfW - 0.12, bodyHalfD - 0.12, 0.05);
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(plinthOuter, plinthInner, 0.16, 0.245, 0.016),
    TONE.giltImperial,
  );

  // 3. TRUE OPEN-HOLLOW Chamfered Ivory-Travertine Marble Coffer Body (`y = 0.22..0.80m`)
  const outerPoly = makeChamferedRectPolygon(bodyHalfW, bodyHalfD, 0.08);
  const innerPoly = makeChamferedRectPolygon(bodyHalfW - 0.11, bodyHalfD - 0.11, 0.05);
  placeTonePart(
    bodyParts,
    buildRawHollowChestBody(outerPoly, innerPoly, 0.22, hingeY, 0.34, {
      botScale: 0.96,
      midScale: 1.0,
      topScale: 1.02,
      bevelY: 0.035,
    }),
    TONE.marbleIvory,
  );

  // Recessed interior royal-burgundy velvet floor (`y = 0.34..0.385m`)
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(1.32, 0.045, 0.76, 0.02),
    TONE.velvetBurgundy,
    0,
    0.34,
    0,
  );

  // Recessed travertine relief inset panels along front/back & sides (+0.012m proud)
  for (const sz of [-1, 1]) {
    placeTonePart(
      bodyParts,
      buildRawChamferedBeam(1.16, 0.36, 0.024, 0.01),
      TONE.marbleTravertine,
      0,
      0.32,
      sz * (bodyHalfD + 0.008),
    );
    // Proud antique-gold acanthus panel framing rails (+0.024m proud)
    for (const fy of [0.30, 0.66]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(1.24, 0.046, 0.034, 0.012),
        TONE.giltImperial,
        0,
        fy,
        sz * (bodyHalfD + 0.018),
      );
    }
    for (const fx of [-0.58, 0.58]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(0.052, 0.38, 0.036, 0.012),
        TONE.giltImperial,
        fx,
        0.31,
        sz * (bodyHalfD + 0.018),
      );
    }
  }

  // 4. Four Fluted Antique-Gold Corner Pilasters (`x = ±0.79m, z = ±0.51m`) + Upper Cornice
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawTurnedLoft(
          [
            { y: 0.22, rx: 0.088 },
            { y: 0.27, rx: 0.068, fluteAmp: 0.08 },
            { y: 0.68, rx: 0.068, fluteAmp: 0.08 },
            { y: 0.74, rx: 0.092 },
            { y: 0.79, rx: 0.082 },
          ],
          12,
          { fluteLobes: 6 },
        ),
        TONE.giltImperial,
        sx * (bodyHalfW - 0.01),
        0,
        sz * (bodyHalfD - 0.01),
      );
    }
  }

  // Proud Upper Gilded Cornice Collar (`+0.026m` proud around rim)
  const corniceOuter = makeChamferedRectPolygon(bodyHalfW + 0.055, bodyHalfD + 0.045, 0.085);
  const corniceInner = makeChamferedRectPolygon(bodyHalfW - 0.025, bodyHalfD - 0.025, 0.06);
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(corniceOuter, corniceInner, hingeY - 0.075, hingeY - 0.005, 0.014),
    TONE.giltImperial,
  );

  // Side Gilded Ring Handles (`x = ±0.84..0.875m` -> width `~1.75m`)
  for (const sx of [-1, 1]) {
    placeTonePart(
      bodyParts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.095 },
          { y: 0.032, rx: 0.075 },
          { y: 0.052, rx: 0.04 },
        ],
        10,
      ),
      TONE.giltDeep,
      sx * (bodyHalfW + 0.012),
      0.50,
      0,
      0,
      0,
      sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
    );
    placeTonePart(
      bodyParts,
      buildRawFacetedRing(0.105, 0.02, 8, 14, 1.0),
      TONE.giltImperial,
      sx * (bodyHalfW + 0.055),
      0.46,
      0,
      0,
      0,
      sx * 1.28,
    );
  }

  // 3 Rear Gilded Hinge Barrels along `z = -bodyHalfD, y = hingeY`
  for (const hx of [-0.48, 0.0, 0.48]) {
    addHingeBarrelX(bodyParts, TONE.giltDeep, hx - 0.05, hingeY - 0.008, -bodyHalfD - 0.018, 0.065, 0.032);
    addHingeBarrelX(bodyParts, TONE.giltDeep, hx + 0.05, hingeY - 0.008, -bodyHalfD - 0.018, 0.065, 0.032);
  }

  // 5. Interior Radiant Dawn-Gold Cache (ingots + coin bed + sanctuary chalice + sun-gems)
  placeTonePart(
    hoardParts,
    buildRawCoinMound(0.60, 0.34, 0.30, 5, 14),
    TONE.treasureGoldDeep,
    0.04,
    0.36,
    0.0,
  );
  // Stacked Imperial Burnished-Gold Ingots (trapezoidal chamfered gold bars!)
  const ingots: readonly [number, number, number, number, number][] = [
    [0.24, 0.54, 0.06, 0.25, 0.08],
    [0.28, 0.54, -0.10, -0.18, -0.05],
    [0.25, 0.62, -0.02, 0.72, 0.04],
    [-0.02, 0.60, -0.14, 0.14, 0.06],
    [0.44, 0.49, 0.0, -0.55, -0.12],
    [-0.42, 0.50, 0.10, 0.42, 0.1],
  ];
  for (const [ix, iy, iz, ry, rz] of ingots) {
    placeTonePart(
      hoardParts,
      buildRawChamferedBeam(0.24, 0.082, 0.105, 0.018, { topTaperX: 0.76, topTaperZ: 0.72 }),
      TONE.treasureGold,
      ix,
      iy,
      iz,
      0,
      ry,
      rz,
    );
  }

  // Sculpted Golden Sanctuary Chalice resting proudly in center-left
  const chaliceRaw = buildRawTurnedLoft(
    [
      { y: 0.0, rx: 0.095 },
      { y: 0.035, rx: 0.08 },
      { y: 0.08, rx: 0.032 },
      { y: 0.14, rx: 0.052 },
      { y: 0.19, rx: 0.034 },
      { y: 0.24, rx: 0.095 },
      { y: 0.34, rx: 0.135 },
      { y: 0.39, rx: 0.145 },
      { y: 0.40, rx: 0.128 },
      { y: 0.29, rx: 0.082 },
    ],
    14,
    { capBottom: true, capTop: true },
  );
  placeTonePart(hoardParts, chaliceRaw, TONE.giltImperial, -0.24, 0.54, 0.04, 0.28, 0.2, -0.48);

  // 4 Luminous Dawn-Gold Sun-Gems nestled in the cache
  const sunGems: readonly [number, number, number, number, number][] = [
    [-0.04, 0.68, 0.08, 0.082, 0.12],
    [0.14, 0.70, -0.02, 0.072, 0.105],
    [-0.36, 0.62, -0.08, 0.068, 0.10],
    [0.36, 0.61, 0.12, 0.064, 0.095],
  ];
  for (let i = 0; i < sunGems.length; i++) {
    const [gx, gy, gz, gr, gh] = sunGems[i];
    const g = buildRawBipyramid(gr, gr * 0.9, gh, gh * 0.65, 8);
    transformGeo(g, gx, gy, gz, 0.14, i * 0.9, (i - 1.5) * 0.18);
    hoardGemParts.push(bakeLuminousGeo(g, [0.9, 0.76, 0.28], [0.74, 0.42, 0.08]));
  }

  // 6. Articulated Tiered Arched Marble-and-Gold Crown Lid (`lidPivot` at `(0, 0.80, -0.52)`)
  const lidDepth = bodyHalfD * 2; // 1.04m
  const lidArchH = 0.42; // dome to 1.22m + crown finial 0.10m = 1.32m closed!
  const giltLidProfile: readonly [number, number][] = [
    [0.0, 0.0],
    [0.05, 0.28],
    [0.12, 0.48],
    [0.24, 0.74],
    [0.38, 0.92],
    [0.5, 1.0],
    [0.62, 0.92],
    [0.76, 0.74],
    [0.88, 0.48],
    [0.95, 0.28],
    [1.0, 0.0],
  ];

  // Lower gilded cornice collar on lid base
  const lidCollarOut = makeChamferedRectPolygon(bodyHalfW + 0.045, lidDepth * 0.5 + 0.035, 0.085);
  const lidCollarIn = makeChamferedRectPolygon(bodyHalfW - 0.05, lidDepth * 0.5 - 0.05, 0.06);
  placeTonePart(
    lidParts,
    buildRawPerimeterFrame(lidCollarOut, lidCollarIn, 0.0, 0.075, 0.014),
    TONE.giltImperial,
    0,
    0,
    lidDepth * 0.5,
  );

  // Sculpted ivory-marble arched crown shell
  placeTonePart(
    lidParts,
    buildRawHollowArchedLid(1.56, lidDepth, lidArchH, 0.08, giltLidProfile, {
      endBevelX: 0.055,
      endTaperTop: 0.9,
    }),
    TONE.marbleIvory,
  );

  // Proud Gilded Acanthus Arch Ribs across the marble crown (`+0.020m` proud)
  for (const rx of [-0.71, -0.36, 0.36, 0.71]) {
    placeTonePart(
      lidParts,
      buildRawLidStrapBand(lidDepth, lidArchH, 0.085, 0.028, 0.02, giltLidProfile),
      TONE.giltImperial,
      rx,
      0,
      0,
    );
  }

  // Sculpted Gilded Crown-Ridge Finial crowning the lid apex (`y = 0.41..0.52m` -> closed 1.32m!)
  placeTonePart(
    lidParts,
    buildRawChamferedBeam(1.24, 0.055, 0.15, 0.018, { topTaperX: 0.9, topTaperZ: 0.65 }),
    TONE.giltImperial,
    0,
    lidArchH - 0.005,
    lidDepth * 0.5,
  );
  // 5 gilded crown crest points along the ridge finial
  for (const fx of [-0.46, -0.23, 0.0, 0.23, 0.46]) {
    const hCrest = fx === 0 ? 0.115 : Math.abs(fx) < 0.3 ? 0.088 : 0.072;
    placeTonePart(
      lidParts,
      buildRawBipyramid(0.052, 0.044, hCrest, 0.02, 6),
      TONE.giltImperial,
      fx,
      lidArchH + 0.032,
      lidDepth * 0.5,
    );
  }

  // 3 Upper Gilded Hinge Knuckles at `z = 0, y = 0`
  for (const hx of [-0.48, 0.0, 0.48]) {
    addHingeBarrelX(lidParts, TONE.giltImperial, hx, 0.0, -0.018, 0.052, 0.034);
  }

  // 7. Articulated Golden Sunburst Lock Medallion (`claspPivot` at `(0, 0.04, lidDepth)`)
  placeTonePart(
    claspParts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.125 },
        { y: 0.028, rx: 0.132 },
        { y: 0.046, rx: 0.092 },
      ],
      12,
    ),
    TONE.giltImperial,
    0,
    -0.06,
    0.025,
    Math.PI * 0.5,
    0,
    0,
  );
  // 12 sculpted radial gilded sunburst rays around the medallion
  for (let r = 0; r < 12; r++) {
    const a = (r / 12) * TAU;
    const rayLen = r % 2 === 0 ? 0.115 : 0.082;
    placeTonePart(
      claspParts,
      buildRawChamferedBeam(0.03, rayLen, 0.022, 0.006, { topTaperX: 0.25 }),
      TONE.giltImperial,
      Math.cos(a) * 0.105,
      -0.06 + Math.sin(a) * 0.105,
      0.036,
      0,
      0,
      a - Math.PI * 0.5,
    );
  }
  const sunCore = buildRawBipyramid(0.056, 0.03, 0.056, 0.056, 8);
  transformGeo(sunCore, 0, -0.06, 0.055, Math.PI * 0.5, 0, 0);
  claspGlowParts.push(bakeLuminousGeo(sunCore, [0.9, 0.8, 0.34], [0.76, 0.48, 0.12]));

  // 8. Dawn-Gold Reward Plume & Rising Sun-Motes (`y = 0.58..2.05m`)
  const plumeOuter = buildUvRewardPlume(
    [
      { y: 0.0, rx: 0.52, rz: 0.28, v: 0.0 },
      { y: 0.38, rx: 0.62, rz: 0.36, v: 0.26 },
      { y: 0.92, rx: 0.50, rz: 0.30, v: 0.64 },
      { y: 1.44, rx: 0.26, rz: 0.16, v: 1.0 },
    ],
    18,
  );
  const plumeCore = buildUvRewardPlume(
    [
      { y: 0.0, rx: 0.30, rz: 0.17, v: 0.0 },
      { y: 0.42, rx: 0.38, rz: 0.22, v: 0.3 },
      { y: 0.98, rx: 0.26, rz: 0.15, v: 0.7 },
      { y: 1.34, rx: 0.11, rz: 0.07, v: 1.0 },
    ],
    14,
  );
  const moteGeo = bakeLuminousGeo(
    buildRawBipyramid(0.04, 0.04, 0.076, 0.06, 8),
    [0.9, 0.82, 0.4],
    [0.78, 0.52, 0.14],
  );
  const auraDisk = buildUvDiskGeo(1.06, 0.78, 24, 3);

  return {
    bodyStatic: mergeSculptedGeos(bodyParts, true),
    hoardStatic: mergeSculptedGeos(hoardParts, true),
    hoardGems: mergeSculptedGeos(hoardGemParts, false),
    lidStatic: mergeSculptedGeos(lidParts, true, true),
    claspStatic: mergeSculptedGeos(claspParts, true, true),
    claspGlow: mergeSculptedGeos(claspGlowParts, false),
    plumeOuter,
    plumeCore,
    moteGeo,
    auraDisk,
  };
}

// ----------------------------------------------------------------------------
// Kind 2 Builder: Frost Vault Strongbox (`frost_vault_strongbox`)
// ----------------------------------------------------------------------------
function buildFrostVaultStrongboxGeos(): FrostChestGeos {
  const bodyParts: THREE.BufferGeometry[] = [];
  const bodyCrystalGlowParts: THREE.BufferGeometry[] = [];
  const hoardParts: THREE.BufferGeometry[] = [];
  const hoardGemParts: THREE.BufferGeometry[] = [];
  const lidParts: THREE.BufferGeometry[] = [];
  const claspParts: THREE.BufferGeometry[] = [];
  const claspGlowParts: THREE.BufferGeometry[] = [];

  const bodyHalfW = 0.76; // 1.52m armored box, ~1.68m across frost-filigree corner clusters
  const bodyHalfD = 0.50; // 1.00m depth (rear hinge at z = -0.50, y = 0.76)
  const hingeY = 0.76;

  // 1. Four Heavy Beveled Steel Corner Shoes (`minY = 0.000..0.15m`)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(0.28, 0.15, 0.26, 0.036, { topTaperX: 0.88, topTaperZ: 0.88 }),
        TONE.vaultSteel,
        sx * 0.64,
        0.0,
        sz * 0.39,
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

  // Steel armored under-frame linking corner shoes (`y = 0.08..0.15m`)
  const subOuter = makeChamferedRectPolygon(bodyHalfW + 0.02, bodyHalfD + 0.02, 0.09);
  const subInner = makeChamferedRectPolygon(bodyHalfW - 0.12, bodyHalfD - 0.12, 0.06);
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(subOuter, subInner, 0.08, 0.16, 0.015),
    TONE.vaultSteel,
  );

  // 2. TRUE OPEN-HOLLOW Faceted Glacial-Slate Vault Box (`y = 0.13..0.76m`, recessed floor at `y = 0.28m`)
  const outerPoly = makeChamferedRectPolygon(bodyHalfW, bodyHalfD, 0.11);
  const innerPoly = makeChamferedRectPolygon(bodyHalfW - 0.11, bodyHalfD - 0.11, 0.065);
  placeTonePart(
    bodyParts,
    buildRawHollowChestBody(outerPoly, innerPoly, 0.13, hingeY, 0.28, {
      botScale: 1.02,
      midScale: 1.0,
      topScale: 0.98,
      bevelY: 0.036,
    }),
    TONE.frostSlate,
  );

  // Recessed dark frost-slate vault basin floor (`y = 0.28..0.32m`)
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(1.26, 0.04, 0.74, 0.02),
    TONE.frostSlateDeep,
    0,
    0.28,
    0,
  );

  // 3. Proud Hammered-Silver Reinforcement Rails (`+0.024m` proud) & Corner Gussets
  const railOuter = makeChamferedRectPolygon(bodyHalfW + 0.024, bodyHalfD + 0.024, 0.11);
  const railInner = makeChamferedRectPolygon(bodyHalfW - 0.02, bodyHalfD - 0.02, 0.085);
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(railOuter, railInner, 0.16, 0.24, 0.014),
    TONE.hammeredSilver,
  );
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(railOuter, railInner, hingeY - 0.095, hingeY - 0.008, 0.014),
    TONE.hammeredSilver,
  );

  // Twin vertical hammered-silver vault ribs front & back + rivets
  for (const rx of [-0.36, 0.36]) {
    for (const sz of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(0.11, 0.56, 0.038, 0.012),
        TONE.hammeredSilver,
        rx,
        0.17,
        sz * (bodyHalfD + 0.012),
      );
      for (const ry of [0.27, 0.45, 0.63]) {
        addRivetStud(
          bodyParts,
          TONE.silverDark,
          rx,
          ry,
          sz * (bodyHalfD + 0.03),
          sz > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
          0,
          0,
          0.019,
          0.014,
        );
      }
    }
  }

  // Faceted dark-slate armor cheek plates on front & sides
  for (const sz of [-1, 1]) {
    placeTonePart(
      bodyParts,
      buildRawChamferedBeam(0.46, 0.34, 0.028, 0.014),
      TONE.frostSlateDeep,
      0,
      0.28,
      sz * (bodyHalfD + 0.008),
    );
  }
  for (const sx of [-1, 1]) {
    placeTonePart(
      bodyParts,
      buildRawChamferedBeam(0.032, 0.36, 0.56, 0.016),
      TONE.hammeredSilver,
      sx * (bodyHalfW + 0.012),
      0.28,
      0,
    );
  }

  // 4. Sculpted Crystalline Frost-Filigree Corner Clusters (extending width to `~1.68m`!)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (bodyHalfW - 0.02);
      const cz = sz * (bodyHalfD - 0.02);
      const diagYaw = Math.atan2(sx, sz);
      // Hammered-silver filigree cradle gripping the corner
      placeTonePart(
        bodyParts,
        buildRawChamferedBeam(0.15, 0.50, 0.12, 0.024),
        TONE.silverDark,
        cx,
        0.20,
        cz,
        0,
        diagYaw,
        0,
      );
      // 3 angled faceted frost-crystal spires bursting from each corner cradle
      const spurs: readonly [number, number, number, number, number][] = [
        [0.055, 0.42, 0.048, 0.16, 0.36],
        [0.082, 0.28, 0.038, 0.12, 0.62],
        [0.052, 0.56, 0.036, 0.11, 0.24],
      ];
      for (const [radOff, sy, cr, ch, tilt] of spurs) {
        const px = cx + Math.sin(diagYaw) * radOff;
        const pz = cz + Math.cos(diagYaw) * radOff;
        const shard = buildRawBipyramid(cr, cr * 0.82, ch, ch * 0.45, 6);
        transformGeo(shard, px, sy, pz, tilt, diagYaw, 0);
        bodyCrystalGlowParts.push(bakeLuminousGeo(shard, [0.46, 0.84, 0.9], [0.16, 0.44, 0.68]));
      }
    }
  }

  // 2 Heavy Armored Silver Hinge Barrels along `z = -bodyHalfD, y = hingeY`
  for (const hx of [-0.36, 0.36]) {
    addHingeBarrelX(bodyParts, TONE.hammeredSilver, hx - 0.055, hingeY - 0.008, -bodyHalfD - 0.018, 0.072, 0.034);
    addHingeBarrelX(bodyParts, TONE.hammeredSilver, hx + 0.055, hingeY - 0.008, -bodyHalfD - 0.018, 0.072, 0.034);
  }

  // 5. Interior Shimmering Cryo-Sapphire Cache (frozen silver bars + crystal clusters + frost-orb core)
  placeTonePart(
    hoardParts,
    buildRawCoinMound(0.58, 0.32, 0.22, 4, 12),
    TONE.frostSlateDeep,
    0,
    0.30,
    0,
  );
  // Stacked Hammered-Silver Bullion Bars flanking the frost-orb
  const silverBars: readonly [number, number, number, number][] = [
    [-0.36, 0.44, 0.08, 0.28],
    [-0.34, 0.44, -0.10, -0.15],
    [-0.35, 0.52, -0.01, 0.65],
    [0.36, 0.44, 0.06, -0.32],
    [0.35, 0.44, -0.10, 0.18],
    [0.36, 0.52, -0.02, -0.58],
  ];
  for (const [bx, by, bz, ry] of silverBars) {
    placeTonePart(
      hoardParts,
      buildRawChamferedBeam(0.24, 0.078, 0.10, 0.016, { topTaperX: 0.78, topTaperZ: 0.74 }),
      TONE.treasureSilver,
      bx,
      by,
      bz,
      0,
      ry,
      0,
    );
  }
  // Silver prong cradle for the central frost-orb core
  placeTonePart(
    hoardParts,
    buildRawFacetedRing(0.14, 0.022, 6, 12, 1.0),
    TONE.hammeredSilver,
    0,
    0.53,
    0,
  );

  // Luminous Central Cryo-Frost Orb + 8 Radiating Cryo-Sapphire Crystal Spires
  const frostCore = buildRawBipyramid(0.13, 0.13, 0.16, 0.13, 8);
  transformGeo(frostCore, 0, 0.61, 0, 0.12, 0.35, 0.08);
  hoardGemParts.push(bakeLuminousGeo(frostCore, [0.54, 0.88, 0.9], [0.18, 0.52, 0.8]));

  const cryoSpires: readonly [number, number, number, number, number, number, number][] = [
    [-0.22, 0.56, 0.14, 0.052, 0.18, 0.22, 0.28],
    [-0.18, 0.58, -0.14, 0.056, 0.20, -0.25, 0.18],
    [0.20, 0.57, 0.13, 0.054, 0.19, 0.24, -0.24],
    [0.22, 0.58, -0.12, 0.050, 0.18, -0.22, -0.22],
    [-0.44, 0.52, 0.0, 0.044, 0.15, 0.08, 0.42],
    [0.44, 0.52, 0.02, 0.044, 0.15, -0.06, -0.4],
    [0.02, 0.54, 0.22, 0.046, 0.14, 0.38, 0.04],
    [-0.02, 0.55, -0.22, 0.048, 0.16, -0.34, -0.06],
  ];
  for (const [cx, cy, cz, cr, ch, rx, rz] of cryoSpires) {
    const sp = buildRawBipyramid(cr, cr * 0.85, ch, ch * 0.45, 6);
    transformGeo(sp, cx, cy, cz, rx, cx * 2.0, rz);
    hoardGemParts.push(bakeLuminousGeo(sp, [0.44, 0.82, 0.9], [0.14, 0.42, 0.72]));
  }

  // 6. Articulated Multi-Beveled Glacial-Slate Vault Lid (`lidPivot` at `(0, 0.76, -0.50)`)
  const lidDepth = bodyHalfD * 2; // 1.00m
  const lidArchH = 0.42; // closed height = 0.76 + 0.42 (+0.06 spine crest) = 1.24m!
  const frostLidProfile: readonly [number, number][] = [
    [0.0, 0.0],
    [0.03, 0.24],
    [0.14, 0.66],
    [0.28, 0.94],
    [0.5, 1.0],
    [0.72, 0.94],
    [0.86, 0.66],
    [0.97, 0.24],
    [1.0, 0.0],
  ];

  placeTonePart(
    lidParts,
    buildRawHollowArchedLid(1.52, lidDepth, lidArchH, 0.082, frostLidProfile, {
      endBevelX: 0.075,
      endTaperTop: 0.86,
    }),
    TONE.frostSlate,
  );

  // Twin Proud Hammered-Silver Binding Straps (`x = ±0.36m`) + End Armor Flanges (`x = ±0.69m`)
  for (const sx of [-0.68, -0.36, 0.36, 0.68]) {
    placeTonePart(
      lidParts,
      buildRawLidStrapBand(lidDepth, lidArchH, Math.abs(sx) > 0.5 ? 0.085 : 0.11, 0.028, 0.02, frostLidProfile),
      TONE.hammeredSilver,
      sx,
      0,
      0,
    );
  }

  // Central Faceted Silver Vault Spine Crest along lid apex (`y = 0.42..0.48m` -> closed 1.24m!)
  placeTonePart(
    lidParts,
    buildRawChamferedBeam(1.16, 0.062, 0.22, 0.022, { topTaperX: 0.84, topTaperZ: 0.55 }),
    TONE.hammeredSilver,
    0,
    lidArchH - 0.004,
    lidDepth * 0.5,
  );

  // Proud Silver Front & Rear Lid Rim Rails
  placeTonePart(
    lidParts,
    buildRawChamferedBeam(1.54, 0.06, 0.036, 0.012),
    TONE.hammeredSilver,
    0,
    0.004,
    lidDepth + 0.014,
  );
  placeTonePart(
    lidParts,
    buildRawChamferedBeam(1.54, 0.06, 0.036, 0.012),
    TONE.hammeredSilver,
    0,
    0.004,
    -0.014,
  );

  // 2 Upper Armored Silver Hinge Knuckles at `z = 0, y = 0`
  for (const hx of [-0.36, 0.36]) {
    addHingeBarrelX(lidParts, TONE.hammeredSilver, hx, 0.0, -0.018, 0.056, 0.036);
  }

  // 7. Twin Articulated Rune-Etched Ice-Crystal Clasps (`claspPivot` at `(0, 0.04, lidDepth)`)
  for (const cx of [-0.36, 0.36]) {
    placeTonePart(
      claspParts,
      buildRawChamferedBeam(0.145, 0.23, 0.042, 0.014, { bottomTaperX: 0.72 }),
      TONE.hammeredSilver,
      cx,
      -0.18,
      0.024,
    );
    addHingeBarrelX(claspParts, TONE.silverDark, cx, 0.0, 0.022, 0.135, 0.024);
    const iceGem = buildRawBipyramid(0.044, 0.026, 0.088, 0.078, 6);
    transformGeo(iceGem, cx, -0.085, 0.048, 0, 0, 0);
    claspGlowParts.push(bakeLuminousGeo(iceGem, [0.5, 0.88, 0.9], [0.16, 0.48, 0.78]));
  }
  // Central silver cryo-sigil diamond bridge between the twin clasps
  placeTonePart(
    claspParts,
    buildRawChamferedBeam(0.24, 0.11, 0.03, 0.014),
    TONE.vaultSteel,
    0,
    -0.095,
    0.022,
  );
  const centerRune = buildRawBipyramid(0.046, 0.022, 0.046, 0.046, 4);
  transformGeo(centerRune, 0, -0.042, 0.042, Math.PI * 0.5, 0, 0);
  claspGlowParts.push(bakeLuminousGeo(centerRune, [0.54, 0.88, 0.9], [0.2, 0.52, 0.82]));

  // 8. Cryo-Sapphire Reward Plume & Rising Frost-Spark Motes (`y = 0.56..1.98m`)
  const plumeOuter = buildUvRewardPlume(
    [
      { y: 0.0, rx: 0.50, rz: 0.28, v: 0.0 },
      { y: 0.36, rx: 0.58, rz: 0.34, v: 0.26 },
      { y: 0.88, rx: 0.46, rz: 0.28, v: 0.64 },
      { y: 1.38, rx: 0.24, rz: 0.15, v: 1.0 },
    ],
    18,
  );
  const plumeCore = buildUvRewardPlume(
    [
      { y: 0.0, rx: 0.28, rz: 0.16, v: 0.0 },
      { y: 0.40, rx: 0.35, rz: 0.20, v: 0.3 },
      { y: 0.92, rx: 0.24, rz: 0.14, v: 0.7 },
      { y: 1.28, rx: 0.10, rz: 0.06, v: 1.0 },
    ],
    14,
  );
  const moteGeo = bakeLuminousGeo(
    buildRawBipyramid(0.038, 0.038, 0.082, 0.066, 6),
    [0.54, 0.88, 0.9],
    [0.2, 0.56, 0.86],
  );
  const auraDisk = buildUvDiskGeo(1.04, 0.76, 24, 3);

  return {
    bodyStatic: mergeSculptedGeos(bodyParts, true),
    bodyCrystalGlow: mergeSculptedGeos(bodyCrystalGlowParts, false),
    hoardStatic: mergeSculptedGeos(hoardParts, true),
    hoardGems: mergeSculptedGeos(hoardGemParts, false),
    lidStatic: mergeSculptedGeos(lidParts, true, true),
    claspStatic: mergeSculptedGeos(claspParts, true, true),
    claspGlow: mergeSculptedGeos(claspGlowParts, false),
    plumeOuter,
    plumeCore,
    moteGeo,
    auraDisk,
  };
}

// ----------------------------------------------------------------------------
// Kind 3 Builder: Nightlord Eclipse Casket (`nightlord_eclipse_casket`)
// ----------------------------------------------------------------------------
function buildNightlordEclipseCasketGeos(): NightlordChestGeos {
  const bodyParts: THREE.BufferGeometry[] = [];
  const bodyRuneGlowParts: THREE.BufferGeometry[] = [];
  const hoardParts: THREE.BufferGeometry[] = [];
  const hoardGemParts: THREE.BufferGeometry[] = [];
  const orbStaticParts: THREE.BufferGeometry[] = [];
  const orbGlowParts: THREE.BufferGeometry[] = [];
  const lidParts: THREE.BufferGeometry[] = [];
  const lidRuneGlowParts: THREE.BufferGeometry[] = [];
  const sealStaticParts: THREE.BufferGeometry[] = [];
  const sealGlowParts: THREE.BufferGeometry[] = [];

  const bodyHalfW = 0.83; // 1.66m hexagonal sarcophagus, 1.88m across stepped plinth & crescent ribs
  const bodyHalfD = 0.54; // 1.08m depth (rear hinge at z = -0.54, y = 0.84)
  const hingeY = 0.84;

  // 1. Tapered Dark-Obsidian & Burnished-Gold Stepped Reliquary Plinth (`minY = 0.000..0.22m`)
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(1.86, 0.115, 1.14, 0.14, { topTaperX: 0.94, topTaperZ: 0.93 }),
    TONE.obsidianDark,
    0,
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
  // Proud burnished-gold step fillet around tier 1
  const step1Out = makeHexSarcophagusPolygon(0.90, 0.56, 0.24, 0.24);
  const step1In = makeHexSarcophagusPolygon(0.80, 0.48, 0.20, 0.20);
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(step1Out, step1In, 0.085, 0.125, 0.012),
    TONE.eclipseGold,
  );
  // Second stepped reliquary plinth tier (`y = 0.11..0.22m`)
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(1.70, 0.11, 1.04, 0.15, { topTaperX: 0.95, topTaperZ: 0.94 }),
    TONE.eclipseSlate,
    0,
    0.11,
    0,
  );

  // 2. TRUE OPEN-HOLLOW Hexagonal Obsidian Sarcophagus Casket (`y = 0.20..0.84m`, floor at `y = 0.36m`)
  const hexOuter = makeHexSarcophagusPolygon(bodyHalfW, bodyHalfD - 0.02, 0.24, 0.20);
  const hexInner = makeHexSarcophagusPolygon(bodyHalfW - 0.12, bodyHalfD - 0.14, 0.18, 0.15);
  placeTonePart(
    bodyParts,
    buildRawHollowChestBody(hexOuter, hexInner, 0.20, hingeY, 0.36, {
      botScale: 0.92,
      midScale: 1.0,
      topScale: 1.04,
      bevelY: 0.04,
    }),
    TONE.obsidianFacet,
  );

  // Recessed interior royal-indigo void-velvet floor (`y = 0.36..0.405m`)
  placeTonePart(
    bodyParts,
    buildRawChamferedBeam(1.32, 0.045, 0.72, 0.12),
    TONE.velvetVoid,
    0,
    0.36,
    0,
  );

  // 3. Proud Gilded Rim Molding, Corner Buttress Claws & Inlaid Amethyst Rune Fillets
  const rimOut = makeHexSarcophagusPolygon(bodyHalfW + 0.048, bodyHalfD + 0.012, 0.24, 0.21);
  const rimIn = makeHexSarcophagusPolygon(bodyHalfW - 0.035, bodyHalfD - 0.055, 0.20, 0.18);
  placeTonePart(
    bodyParts,
    buildRawPerimeterFrame(rimOut, rimIn, hingeY - 0.08, hingeY - 0.005, 0.014),
    TONE.eclipseGold,
  );

  // 4 Swept Gilded Corner Buttress Claws gripping the hexagonal casket prows
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      placeTonePart(
        bodyParts,
        buildRawSweptRib(
          [
            [sx * 0.76, 0.18, sz * 0.42],
            [sx * 0.82, 0.42, sz * 0.38],
            [sx * 0.85, 0.68, sz * 0.34],
            [sx * 0.84, 0.82, sz * 0.31],
          ],
          [0.056, 0.048, 0.046, 0.052],
          [0.036, 0.032, 0.032, 0.034],
        ),
        TONE.eclipseGold,
      );
    }
  }

  // Proud Glowing Amethyst-Violet Rune Fillets inlaid along front, back & faceted flanks (`+0.018m`)
  for (const sz of [-1, 1]) {
    // Horizontal upper & lower rune channels on front & back faces (face at z = ±0.52m)
    for (const ry of [0.34, 0.64]) {
      const bar = buildRawChamferedBeam(0.96, 0.032, 0.022, 0.006);
      transformGeo(bar, 0, ry, sz * 0.526);
      bodyRuneGlowParts.push(bakeLuminousGeo(bar, [0.76, 0.34, 0.9], [0.42, 0.12, 0.72]));
    }
    // Vertical flanking rune sigil pillars framing the floating seal lock
    for (const rx of [-0.46, 0.46]) {
      const col = buildRawChamferedBeam(0.034, 0.34, 0.024, 0.006);
      transformGeo(col, rx, 0.33, sz * 0.528);
      bodyRuneGlowParts.push(bakeLuminousGeo(col, [0.76, 0.34, 0.9], [0.42, 0.12, 0.72]));
    }
  }
  // Glowing amethyst side-prow runes
  for (const sx of [-1, 1]) {
    const sideRune = buildRawBipyramid(0.028, 0.062, 0.14, 0.14, 6);
    transformGeo(sideRune, sx * (bodyHalfW + 0.022), 0.52, 0);
    bodyRuneGlowParts.push(bakeLuminousGeo(sideRune, [0.78, 0.38, 0.9], [0.44, 0.14, 0.74]));
  }

  // 3 Rear Gilded Hinge Barrels along `z = -bodyHalfD, y = hingeY`
  for (const hx of [-0.46, 0.0, 0.46]) {
    addHingeBarrelX(bodyParts, TONE.eclipseGoldDark, hx - 0.05, hingeY - 0.008, -bodyHalfD - 0.012, 0.065, 0.034);
    addHingeBarrelX(bodyParts, TONE.eclipseGoldDark, hx + 0.05, hingeY - 0.008, -bodyHalfD - 0.012, 0.065, 0.034);
  }

  // 4. Interior Deep Violet-Gold Abyssal Relic Hoard (void crystals + gilded relics + levitating orb)
  placeTonePart(
    hoardParts,
    buildRawCoinMound(0.58, 0.32, 0.24, 5, 14),
    TONE.obsidianDark,
    0,
    0.38,
    0,
  );
  // Gilded abyssal relic goblets & ancient rings resting inside the chamber
  for (const sx of [-1, 1]) {
    placeTonePart(
      hoardParts,
      buildRawFacetedRing(0.11, 0.024, 8, 14, 1.0),
      TONE.eclipseGold,
      sx * 0.40,
      0.55,
      0.06,
      0.32,
      sx * 0.4,
      sx * 0.5,
    );
    addCoinStack(hoardParts, TONE.treasureGold, sx * 0.32, 0.50, -0.12, 0.062, 0.11, -0.08, sx * 0.12);
    addCoinStack(hoardParts, TONE.eclipseGoldDark, sx * 0.48, 0.47, -0.04, 0.055, 0.09, 0.12, -sx * 0.1);
  }

  // 6 Faceted Void-Crystal Reliquary Spires flanking the central orb
  const voidSpikes: readonly [number, number, number, number, number, number, number][] = [
    [-0.36, 0.56, 0.12, 0.056, 0.20, 0.22, 0.28],
    [-0.26, 0.60, -0.14, 0.062, 0.22, -0.24, 0.18],
    [0.36, 0.56, 0.10, 0.056, 0.20, 0.20, -0.28],
    [0.26, 0.60, -0.14, 0.062, 0.22, -0.22, -0.18],
    [-0.50, 0.52, -0.02, 0.048, 0.17, 0.06, 0.42],
    [0.50, 0.52, 0.02, 0.048, 0.17, -0.06, -0.42],
  ];
  for (const [vx, vy, vz, vr, vh, rx, rz] of voidSpikes) {
    const sp = buildRawBipyramid(vr, vr * 0.85, vh, vh * 0.45, 6);
    transformGeo(sp, vx, vy, vz, rx, vx * 1.8, rz);
    hoardGemParts.push(bakeLuminousGeo(sp, [0.78, 0.36, 0.9], [0.36, 0.1, 0.68]));
  }

  // Levitating Luminous Amethyst Eclipse-Orb (`orbPivot` centered at `(0, 0.66, 0)`)
  placeTonePart(
    orbStaticParts,
    buildRawFacetedRing(0.21, 0.022, 8, 18, 1.0),
    TONE.eclipseGold,
    0,
    0,
    0,
    0.42,
    0,
    0.26,
  );
  placeTonePart(
    orbStaticParts,
    buildRawFacetedRing(0.165, 0.015, 6, 16, 1.0),
    TONE.obsidianFacet,
    0,
    0,
    0,
    -0.55,
    0.4,
    -0.32,
  );
  const orbCoreRaw = buildRawTurnedLoft(
    [
      { y: -0.135, rx: 0.004 },
      { y: -0.095, rx: 0.098 },
      { y: -0.04, rx: 0.132 },
      { y: 0.04, rx: 0.132 },
      { y: 0.095, rx: 0.098 },
      { y: 0.135, rx: 0.004 },
    ],
    10,
  );
  orbGlowParts.push(bakeLuminousGeo(orbCoreRaw, [0.84, 0.46, 0.9], [0.46, 0.14, 0.78]));

  // 5. Articulated Vaulted Obsidian Lid with Sweeping Twin Gilded Crescent-Horn Ribs
  //    (`lidPivot` at `(0, 0.84, -0.54)`)
  const lidDepth = bodyHalfD * 2; // 1.08m
  const lidArchH = 0.44; // vaulted obsidian dome to 1.28m, crescent-horn ribs sweep to 1.38m!
  const eclipseLidProfile: readonly [number, number][] = [
    [0.0, 0.0],
    [0.04, 0.28],
    [0.14, 0.64],
    [0.30, 0.92],
    [0.5, 1.0],
    [0.70, 0.92],
    [0.86, 0.64],
    [0.96, 0.28],
    [1.0, 0.0],
  ];

  // Lower gilded sarcophagus lid rim
  const lidRimOut = makeHexSarcophagusPolygon(bodyHalfW + 0.042, lidDepth * 0.5 + 0.012, 0.24, 0.21);
  const lidRimIn = makeHexSarcophagusPolygon(bodyHalfW - 0.05, lidDepth * 0.5 - 0.06, 0.20, 0.18);
  placeTonePart(
    lidParts,
    buildRawPerimeterFrame(lidRimOut, lidRimIn, 0.0, 0.068, 0.014),
    TONE.eclipseGold,
    0,
    0,
    lidDepth * 0.5,
  );

  // Vaulted obsidian casket lid shell
  placeTonePart(
    lidParts,
    buildRawHollowArchedLid(1.62, lidDepth, lidArchH, 0.085, eclipseLidProfile, {
      endBevelX: 0.14,
      endTaperTop: 0.82,
    }),
    TONE.obsidianFacet,
  );

  // Proud Gilded Lid Arch Ribs across the obsidian vault
  for (const rx of [-0.52, 0.0, 0.52]) {
    placeTonePart(
      lidParts,
      buildRawLidStrapBand(lidDepth, lidArchH, rx === 0 ? 0.105 : 0.082, 0.028, 0.02, eclipseLidProfile),
      TONE.eclipseGold,
      rx,
      0,
      0,
    );
  }

  // Sweeping Twin Gilded Crescent-Horn Lid Ribs (`width ≈ 1.88m`, apex `y = 0.54m` -> closed 1.38m!)
  for (const sx of [-1, 1]) {
    // Swept crescent horn pair arching boldly outward then curving inward above the casket vault
    placeTonePart(
      lidParts,
      buildRawSweptRib(
        [
          [sx * 0.72, 0.06, lidDepth * 0.5],
          [sx * 0.89, 0.22, lidDepth * 0.5],
          [sx * 0.93, 0.40, lidDepth * 0.5],
          [sx * 0.78, 0.51, lidDepth * 0.5],
          [sx * 0.54, 0.54, lidDepth * 0.5],
          [sx * 0.36, 0.49, lidDepth * 0.5],
        ],
        [0.055, 0.052, 0.048, 0.042, 0.032, 0.016],
        [0.044, 0.040, 0.036, 0.030, 0.022, 0.012],
      ),
      TONE.eclipseGold,
    );
    // Secondary swept rear-to-front horn buttress rib
    placeTonePart(
      lidParts,
      buildRawSweptRib(
        [
          [sx * 0.62, 0.10, lidDepth * 0.18],
          [sx * 0.74, 0.34, lidDepth * 0.36],
          [sx * 0.72, 0.48, lidDepth * 0.5],
          [sx * 0.74, 0.34, lidDepth * 0.64],
          [sx * 0.62, 0.10, lidDepth * 0.82],
        ],
        [0.034, 0.036, 0.038, 0.036, 0.034],
        [0.028, 0.030, 0.032, 0.030, 0.028],
      ),
      TONE.eclipseGoldDark,
    );
  }

  // Luminous Amethyst Spine Rune Strip inlaid along the vaulted lid ridge
  const lidSpineRune = buildRawChamferedBeam(0.92, 0.032, 0.046, 0.008);
  transformGeo(lidSpineRune, 0, lidArchH + 0.012, lidDepth * 0.5);
  lidRuneGlowParts.push(bakeLuminousGeo(lidSpineRune, [0.8, 0.4, 0.9], [0.46, 0.14, 0.74]));

  // 3 Upper Gilded Hinge Knuckles at `z = 0, y = 0`
  for (const hx of [-0.46, 0.0, 0.46]) {
    addHingeBarrelX(lidParts, TONE.eclipseGold, hx, 0.0, -0.012, 0.054, 0.036);
  }

  // 6. Floating Rotating Gilded Eclipse Seal Lock (`sealPivot` hovering cleanly at `(0, 0.72, +0.58)`)
  // Outer beveled gilded eclipse ring oriented in XY plane (facing +Z)
  placeTonePart(
    sealStaticParts,
    buildRawFacetedRing(0.185, 0.024, 8, 20, 1.0),
    TONE.eclipseGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 4 cardinal crescent spikes around the floating eclipse ring
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    placeTonePart(
      sealStaticParts,
      buildRawBipyramid(0.028, 0.018, 0.082, 0.022, 6),
      TONE.eclipseGold,
      Math.cos(a) * 0.195,
      Math.sin(a) * 0.195,
      0,
      0,
      0,
      a - Math.PI * 0.5,
    );
  }
  // Inner dark-obsidian eclipse crescent occultation disc
  placeTonePart(
    sealStaticParts,
    buildRawTurnedLoft(
      [
        { y: -0.016, rx: 0.095 },
        { y: 0.0, rx: 0.105 },
        { y: 0.016, rx: 0.095 },
      ],
      12,
    ),
    TONE.obsidianDark,
    0.022,
    0.0,
    0.004,
    Math.PI * 0.5,
    0,
    0,
  );
  // Glowing Amethyst Eclipse Corona Ring peeking around the obsidian moon
  const coronaRaw = buildRawFacetedRing(0.128, 0.018, 6, 18, 1.0);
  transformGeo(coronaRaw, 0, 0, -0.004, Math.PI * 0.5, 0, 0);
  sealGlowParts.push(bakeLuminousGeo(coronaRaw, [0.84, 0.44, 0.9], [0.48, 0.14, 0.8]));

  // 7. Abyssal Dark-Core + Violet-Gold HDR-Rimmed Reward Plume & Motes (`y = 0.62..2.18m`)
  const plumeOuter = buildUvRewardPlume(
    [
      { y: 0.0, rx: 0.56, rz: 0.30, v: 0.0 },
      { y: 0.42, rx: 0.68, rz: 0.38, v: 0.28 },
      { y: 1.00, rx: 0.54, rz: 0.32, v: 0.66 },
      { y: 1.54, rx: 0.28, rz: 0.18, v: 1.0 },
    ],
    20,
  );
  const plumeCore = buildUvRewardPlume(
    [
      { y: 0.0, rx: 0.32, rz: 0.18, v: 0.0 },
      { y: 0.46, rx: 0.40, rz: 0.24, v: 0.32 },
      { y: 1.04, rx: 0.28, rz: 0.16, v: 0.72 },
      { y: 1.44, rx: 0.12, rz: 0.08, v: 1.0 },
    ],
    14,
  );
  const moteGeo = bakeLuminousGeo(
    buildRawBipyramid(0.042, 0.042, 0.088, 0.068, 8),
    [0.86, 0.52, 0.9],
    [0.72, 0.46, 0.18],
  );
  const auraDisk = buildUvDiskGeo(1.14, 0.82, 24, 3);

  return {
    bodyStatic: mergeSculptedGeos(bodyParts, true),
    bodyRuneGlow: mergeSculptedGeos(bodyRuneGlowParts, false),
    hoardStatic: mergeSculptedGeos(hoardParts, true),
    hoardGems: mergeSculptedGeos(hoardGemParts, false),
    orbStatic: mergeSculptedGeos(orbStaticParts, true, true),
    orbGlow: mergeSculptedGeos(orbGlowParts, false),
    lidStatic: mergeSculptedGeos(lidParts, true, true),
    lidRuneGlow: mergeSculptedGeos(lidRuneGlowParts, false),
    sealStatic: mergeSculptedGeos(sealStaticParts, true, true),
    sealGlow: mergeSculptedGeos(sealGlowParts, false),
    plumeOuter,
    plumeCore,
    moteGeo,
    auraDisk,
  };
}

function buildAllSharedChestsGeos(): SharedChestsGeos {
  return {
    oak: buildOakWayfarerChestGeos(),
    gilt: buildGiltCrucibleCofferGeos(),
    frost: buildFrostVaultStrongboxGeos(),
    nightlord: buildNightlordEclipseCasketGeos(),
  };
}

// ============================================================================
// 8. Pooled Chest Slot Structure
// ============================================================================

interface ChestKindRig {
  root: THREE.Group;
  lidPivot: THREE.Group;
  claspPivot: THREE.Group | null;
  sealPivot: THREE.Group | null;
  orbPivot: THREE.Group | null;
  plumePivot: THREE.Group;
  motesPivot: THREE.Group;
  motes: THREE.Mesh[];
  auraMesh: THREE.Mesh;
  plumeOuterMat: THREE.ShaderMaterial;
  plumeCoreMat: THREE.ShaderMaterial;
  auraMat: THREE.ShaderMaterial;
  hoardGlowMat: THREE.MeshBasicMaterial;
  accentGlowMat: THREE.MeshBasicMaterial;
  moteMat: THREE.MeshBasicMaterial;
  plumeBaseY: number;
  moteRiseSpan: number;
  moteBaseRadiusX: number;
  moteBaseRadiusZ: number;
  maxHdr: number;
}

interface ChestSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  targetOpenT: number;
  currentOpenT: number;
  proximityFactor: number;
  root: THREE.Group;
  rigs: [ChestKindRig, ChestKindRig, ChestKindRig, ChestKindRig];
}

// ============================================================================
// 9. TreasureChestsView Pooled Renderer Class
// ============================================================================

export class TreasureChestsView {
  readonly group: THREE.Group;
  readonly maxChests: number;

  private readonly sharedGeos: SharedChestsGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: ChestSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | TreasureChestsViewOptions,
    opts?: TreasureChestsViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: TreasureChestsViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as TreasureChestsViewOptions;
    }

    const rawMax = resolvedOpts?.maxChests;
    this.maxChests =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.floor(rawMax), 0, 64)
        : TREASURE_CHESTS_DEFAULT_POOL_SIZE;

    this.group = new THREE.Group();
    this.group.name = 'TreasureChestsView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedChestsGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxChests);
    for (let i = 0; i < this.maxChests; i++) {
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
    const { oak: o, gilt: g, frost: f, nightlord: n } = this.sharedGeos;

    this.trackGeo(o.bodyStatic);
    this.trackGeo(o.hoardStatic);
    this.trackGeo(o.hoardGems);
    this.trackGeo(o.lidStatic);
    this.trackGeo(o.claspStatic);
    this.trackGeo(o.claspGlow);
    this.trackGeo(o.plumeOuter);
    this.trackGeo(o.plumeCore);
    this.trackGeo(o.moteGeo);
    this.trackGeo(o.auraDisk);

    this.trackGeo(g.bodyStatic);
    this.trackGeo(g.hoardStatic);
    this.trackGeo(g.hoardGems);
    this.trackGeo(g.lidStatic);
    this.trackGeo(g.claspStatic);
    this.trackGeo(g.claspGlow);
    this.trackGeo(g.plumeOuter);
    this.trackGeo(g.plumeCore);
    this.trackGeo(g.moteGeo);
    this.trackGeo(g.auraDisk);

    this.trackGeo(f.bodyStatic);
    this.trackGeo(f.bodyCrystalGlow);
    this.trackGeo(f.hoardStatic);
    this.trackGeo(f.hoardGems);
    this.trackGeo(f.lidStatic);
    this.trackGeo(f.claspStatic);
    this.trackGeo(f.claspGlow);
    this.trackGeo(f.plumeOuter);
    this.trackGeo(f.plumeCore);
    this.trackGeo(f.moteGeo);
    this.trackGeo(f.auraDisk);

    this.trackGeo(n.bodyStatic);
    this.trackGeo(n.bodyRuneGlow);
    this.trackGeo(n.hoardStatic);
    this.trackGeo(n.hoardGems);
    this.trackGeo(n.orbStatic);
    this.trackGeo(n.orbGlow);
    this.trackGeo(n.lidStatic);
    this.trackGeo(n.lidRuneGlow);
    this.trackGeo(n.sealStatic);
    this.trackGeo(n.sealGlow);
    this.trackGeo(n.plumeOuter);
    this.trackGeo(n.plumeCore);
    this.trackGeo(n.moteGeo);
    this.trackGeo(n.auraDisk);
  }

  private createPlumeAndMotes(
    plumeOuterGeo: THREE.BufferGeometry,
    plumeCoreGeo: THREE.BufferGeometry,
    moteGeo: THREE.BufferGeometry,
    auraDiskGeo: THREE.BufferGeometry,
    plumeBaseY: number,
    abyssalMode: number,
    coreColor: readonly [number, number, number],
    rimColor: readonly [number, number, number],
    auraOuter: readonly [number, number, number],
    auraInner: readonly [number, number, number],
    moteColor: readonly [number, number, number],
    prefix: string,
  ): {
    plumePivot: THREE.Group;
    motesPivot: THREE.Group;
    motes: THREE.Mesh[];
    auraMesh: THREE.Mesh;
    plumeOuterMat: THREE.ShaderMaterial;
    plumeCoreMat: THREE.ShaderMaterial;
    auraMat: THREE.ShaderMaterial;
    moteMat: THREE.MeshBasicMaterial;
  } {
    const plumePivot = new THREE.Group();
    plumePivot.name = `${prefix}PlumePivot`;
    plumePivot.position.set(0, plumeBaseY, 0);
    plumePivot.visible = false;

    const plumeOuterMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: CHEST_UV_VERT,
        fragmentShader: REWARD_PLUME_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uOpen: { value: 0 },
          uAbyssalMode: { value: abyssalMode },
          uCoreColor: { value: new THREE.Color(coreColor[0], coreColor[1], coreColor[2]) },
          uRimColor: { value: new THREE.Color(rimColor[0], rimColor[1], rimColor[2]) },
        },
      }),
    );
    const plumeOuterMesh = new THREE.Mesh(plumeOuterGeo, plumeOuterMat);
    plumeOuterMesh.name = `${prefix}RewardPlumeOuter`;
    plumeOuterMesh.renderOrder = 3;
    plumeOuterMesh.frustumCulled = false;

    const plumeCoreMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: CHEST_UV_VERT,
        fragmentShader: REWARD_PLUME_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uOpen: { value: 0 },
          uAbyssalMode: { value: abyssalMode * 0.75 },
          uCoreColor: { value: new THREE.Color(coreColor[0], coreColor[1], coreColor[2]) },
          uRimColor: { value: new THREE.Color(rimColor[0], rimColor[1], rimColor[2]) },
        },
      }),
    );
    const plumeCoreMesh = new THREE.Mesh(plumeCoreGeo, plumeCoreMat);
    plumeCoreMesh.name = `${prefix}RewardPlumeCore`;
    plumeCoreMesh.renderOrder = 4;
    plumeCoreMesh.frustumCulled = false;
    plumePivot.add(plumeOuterMesh, plumeCoreMesh);

    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(moteColor[0], moteColor[1], moteColor[2]),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const motesPivot = new THREE.Group();
    motesPivot.name = 'motesPivot';
    motesPivot.visible = false;
    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < REWARD_MOTE_COUNT; m++) {
      const mote = new THREE.Mesh(moteGeo, moteMat);
      mote.name = `${prefix}RewardMote_${m}`;
      mote.renderOrder = 4;
      mote.frustumCulled = false;
      motesPivot.add(mote);
      motes.push(mote);
    }

    const auraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: CHEST_UV_VERT,
        fragmentShader: DISCOVERY_AURA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uStrength: { value: 0.45 },
          uOuterColor: { value: new THREE.Color(auraOuter[0], auraOuter[1], auraOuter[2]) },
          uInnerColor: { value: new THREE.Color(auraInner[0], auraInner[1], auraInner[2]) },
        },
      }),
    );
    const auraMesh = new THREE.Mesh(auraDiskGeo, auraMat);
    auraMesh.name = `${prefix}DiscoveryAura`;
    auraMesh.position.set(0, 0.015, 0);
    auraMesh.renderOrder = 2;
    auraMesh.frustumCulled = false;

    return {
      plumePivot,
      motesPivot,
      motes,
      auraMesh,
      plumeOuterMat,
      plumeCoreMat,
      auraMat,
      moteMat,
    };
  }

  private createSlot(index: number): ChestSlot {
    const { oak: og, gilt: gg, frost: fg, nightlord: ng } = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `treasureChestSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Oak Wayfarer Chest (`oak_wayfarer_chest`)
    // ------------------------------------------------------------------------
    const oakRoot = new THREE.Group();
    oakRoot.name = 'oak_wayfarer_chest';
    oakRoot.visible = false;

    const oakBodyMesh = new THREE.Mesh(og.bodyStatic, this.sharedStaticMat);
    oakBodyMesh.name = 'oakChestBody';
    oakBodyMesh.frustumCulled = false;

    const oakHoardMesh = new THREE.Mesh(og.hoardStatic, this.sharedStaticMat);
    oakHoardMesh.name = 'oakTreasureHoard';
    oakHoardMesh.position.y = 0.11;
    oakHoardMesh.frustumCulled = false;

    const oakHoardGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(OAK_MAX_HDR, 0.62, 0.34),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const oakGemsMesh = new THREE.Mesh(og.hoardGems, oakHoardGlowMat);
    oakGemsMesh.name = 'oakRubyGems';
    oakGemsMesh.position.y = 0.11;
    oakGemsMesh.frustumCulled = false;

    const oakLidPivot = new THREE.Group();
    oakLidPivot.name = 'lidPivot';
    oakLidPivot.position.set(0, 0.72, -0.47);
    const oakLidMesh = new THREE.Mesh(og.lidStatic, this.sharedStaticMat);
    oakLidMesh.name = 'oakVaultedLid';
    oakLidMesh.frustumCulled = false;

    const oakClaspPivot = new THREE.Group();
    oakClaspPivot.name = 'claspPivot';
    oakClaspPivot.position.set(0, 0.04, 0.94);
    const oakClaspMesh = new THREE.Mesh(og.claspStatic, this.sharedStaticMat);
    oakClaspMesh.name = 'oakBrassClasp';
    oakClaspMesh.frustumCulled = false;
    const oakAccentMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(OAK_MAX_HDR, 1.18, 0.36),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const oakClaspGlowMesh = new THREE.Mesh(og.claspGlow, oakAccentMat);
    oakClaspGlowMesh.name = 'oakClaspGlow';
    oakClaspGlowMesh.frustumCulled = false;
    oakClaspPivot.add(oakClaspMesh, oakClaspGlowMesh);
    oakLidPivot.add(oakLidMesh, oakClaspPivot);

    const oakVfx = this.createPlumeAndMotes(
      og.plumeOuter,
      og.plumeCore,
      og.moteGeo,
      og.auraDisk,
      0.55,
      0,
      [OAK_MAX_HDR, 1.24, 0.34],
      [OAK_MAX_HDR, 1.46, 0.52],
      [1.42, 0.86, 0.2],
      [OAK_MAX_HDR, 1.28, 0.42],
      [OAK_MAX_HDR, 1.38, 0.48],
      'oak',
    );
    oakRoot.add(
      oakBodyMesh,
      oakHoardMesh,
      oakGemsMesh,
      oakLidPivot,
      oakVfx.plumePivot,
      oakVfx.motesPivot,
      oakVfx.auraMesh,
    );
    root.add(oakRoot);

    const oakRig: ChestKindRig = {
      root: oakRoot,
      lidPivot: oakLidPivot,
      claspPivot: oakClaspPivot,
      sealPivot: null,
      orbPivot: null,
      plumePivot: oakVfx.plumePivot,
      motesPivot: oakVfx.motesPivot,
      motes: oakVfx.motes,
      auraMesh: oakVfx.auraMesh,
      plumeOuterMat: oakVfx.plumeOuterMat,
      plumeCoreMat: oakVfx.plumeCoreMat,
      auraMat: oakVfx.auraMat,
      hoardGlowMat: oakHoardGlowMat,
      accentGlowMat: oakAccentMat,
      moteMat: oakVfx.moteMat,
      plumeBaseY: 0.55,
      moteRiseSpan: 1.24,
      moteBaseRadiusX: 0.42,
      moteBaseRadiusZ: 0.25,
      maxHdr: OAK_MAX_HDR,
    };

    // ------------------------------------------------------------------------
    // Kind 1: Gilt Crucible Coffer (`gilt_crucible_coffer`)
    // ------------------------------------------------------------------------
    const giltRoot = new THREE.Group();
    giltRoot.name = 'gilt_crucible_coffer';
    giltRoot.visible = false;

    const giltBodyMesh = new THREE.Mesh(gg.bodyStatic, this.sharedStaticMat);
    giltBodyMesh.name = 'giltCofferBody';
    giltBodyMesh.frustumCulled = false;

    const giltHoardMesh = new THREE.Mesh(gg.hoardStatic, this.sharedStaticMat);
    giltHoardMesh.name = 'giltTreasureHoard';
    giltHoardMesh.position.y = 0.13;
    giltHoardMesh.frustumCulled = false;

    const giltHoardGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(GILT_MAX_HDR, 1.38, 0.42),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const giltGemsMesh = new THREE.Mesh(gg.hoardGems, giltHoardGlowMat);
    giltGemsMesh.name = 'giltSunGems';
    giltGemsMesh.position.y = 0.13;
    giltGemsMesh.frustumCulled = false;

    const giltLidPivot = new THREE.Group();
    giltLidPivot.name = 'lidPivot';
    giltLidPivot.position.set(0, 0.80, -0.52);
    const giltLidMesh = new THREE.Mesh(gg.lidStatic, this.sharedStaticMat);
    giltLidMesh.name = 'giltCrownedLid';
    giltLidMesh.frustumCulled = false;

    const giltClaspPivot = new THREE.Group();
    giltClaspPivot.name = 'claspPivot';
    giltClaspPivot.position.set(0, 0.04, 1.04);
    const giltClaspMesh = new THREE.Mesh(gg.claspStatic, this.sharedStaticMat);
    giltClaspMesh.name = 'giltSunburstMedallion';
    giltClaspMesh.frustumCulled = false;
    const giltAccentMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(GILT_MAX_HDR, 1.44, 0.5),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const giltClaspGlowMesh = new THREE.Mesh(gg.claspGlow, giltAccentMat);
    giltClaspGlowMesh.name = 'giltSunburstCore';
    giltClaspGlowMesh.frustumCulled = false;
    giltClaspPivot.add(giltClaspMesh, giltClaspGlowMesh);
    giltLidPivot.add(giltLidMesh, giltClaspPivot);

    const giltVfx = this.createPlumeAndMotes(
      gg.plumeOuter,
      gg.plumeCore,
      gg.moteGeo,
      gg.auraDisk,
      0.60,
      0,
      [GILT_MAX_HDR, 1.42, 0.48],
      [GILT_MAX_HDR, 1.56, 0.72],
      [1.56, 1.12, 0.30],
      [GILT_MAX_HDR, 1.48, 0.62],
      [GILT_MAX_HDR, 1.52, 0.62],
      'gilt',
    );
    giltRoot.add(
      giltBodyMesh,
      giltHoardMesh,
      giltGemsMesh,
      giltLidPivot,
      giltVfx.plumePivot,
      giltVfx.motesPivot,
      giltVfx.auraMesh,
    );
    root.add(giltRoot);

    const giltRig: ChestKindRig = {
      root: giltRoot,
      lidPivot: giltLidPivot,
      claspPivot: giltClaspPivot,
      sealPivot: null,
      orbPivot: null,
      plumePivot: giltVfx.plumePivot,
      motesPivot: giltVfx.motesPivot,
      motes: giltVfx.motes,
      auraMesh: giltVfx.auraMesh,
      plumeOuterMat: giltVfx.plumeOuterMat,
      plumeCoreMat: giltVfx.plumeCoreMat,
      auraMat: giltVfx.auraMat,
      hoardGlowMat: giltHoardGlowMat,
      accentGlowMat: giltAccentMat,
      moteMat: giltVfx.moteMat,
      plumeBaseY: 0.60,
      moteRiseSpan: 1.38,
      moteBaseRadiusX: 0.48,
      moteBaseRadiusZ: 0.28,
      maxHdr: GILT_MAX_HDR,
    };

    // ------------------------------------------------------------------------
    // Kind 2: Frost Vault Strongbox (`frost_vault_strongbox`)
    // ------------------------------------------------------------------------
    const frostRoot = new THREE.Group();
    frostRoot.name = 'frost_vault_strongbox';
    frostRoot.visible = false;

    const frostBodyMesh = new THREE.Mesh(fg.bodyStatic, this.sharedStaticMat);
    frostBodyMesh.name = 'frostStrongboxBody';
    frostBodyMesh.frustumCulled = false;

    const frostAccentMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.56, 1.48, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const frostBodyCrystalsMesh = new THREE.Mesh(fg.bodyCrystalGlow, frostAccentMat);
    frostBodyCrystalsMesh.name = 'frostCornerFiligreeCrystals';
    frostBodyCrystalsMesh.frustumCulled = false;

    const frostHoardMesh = new THREE.Mesh(fg.hoardStatic, this.sharedStaticMat);
    frostHoardMesh.name = 'frostTreasureHoard';
    frostHoardMesh.position.y = 0.12;
    frostHoardMesh.frustumCulled = false;

    const frostHoardGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.62, 1.54, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const frostGemsMesh = new THREE.Mesh(fg.hoardGems, frostHoardGlowMat);
    frostGemsMesh.name = 'frostCryoCrystalHoard';
    frostGemsMesh.position.y = 0.12;
    frostGemsMesh.frustumCulled = false;

    const frostLidPivot = new THREE.Group();
    frostLidPivot.name = 'lidPivot';
    frostLidPivot.position.set(0, 0.76, -0.50);
    const frostLidMesh = new THREE.Mesh(fg.lidStatic, this.sharedStaticMat);
    frostLidMesh.name = 'frostVaultLid';
    frostLidMesh.frustumCulled = false;

    const frostClaspPivot = new THREE.Group();
    frostClaspPivot.name = 'claspPivot';
    frostClaspPivot.position.set(0, 0.04, 1.00);
    const frostClaspMesh = new THREE.Mesh(fg.claspStatic, this.sharedStaticMat);
    frostClaspMesh.name = 'frostSilverClasps';
    frostClaspMesh.frustumCulled = false;
    const frostClaspGlowMesh = new THREE.Mesh(fg.claspGlow, frostAccentMat);
    frostClaspGlowMesh.name = 'frostIceCrystalClasps';
    frostClaspGlowMesh.frustumCulled = false;
    frostClaspPivot.add(frostClaspMesh, frostClaspGlowMesh);
    frostLidPivot.add(frostLidMesh, frostClaspPivot);

    const frostVfx = this.createPlumeAndMotes(
      fg.plumeOuter,
      fg.plumeCore,
      fg.moteGeo,
      fg.auraDisk,
      0.58,
      0,
      [0.44, 1.38, FROST_MAX_HDR],
      [0.84, 1.62, FROST_MAX_HDR],
      [0.24, 0.96, 1.56],
      [0.64, 1.5, FROST_MAX_HDR],
      [0.72, 1.56, FROST_MAX_HDR],
      'frost',
    );
    frostRoot.add(
      frostBodyMesh,
      frostBodyCrystalsMesh,
      frostHoardMesh,
      frostGemsMesh,
      frostLidPivot,
      frostVfx.plumePivot,
      frostVfx.motesPivot,
      frostVfx.auraMesh,
    );
    root.add(frostRoot);

    const frostRig: ChestKindRig = {
      root: frostRoot,
      lidPivot: frostLidPivot,
      claspPivot: frostClaspPivot,
      sealPivot: null,
      orbPivot: null,
      plumePivot: frostVfx.plumePivot,
      motesPivot: frostVfx.motesPivot,
      motes: frostVfx.motes,
      auraMesh: frostVfx.auraMesh,
      plumeOuterMat: frostVfx.plumeOuterMat,
      plumeCoreMat: frostVfx.plumeCoreMat,
      auraMat: frostVfx.auraMat,
      hoardGlowMat: frostHoardGlowMat,
      accentGlowMat: frostAccentMat,
      moteMat: frostVfx.moteMat,
      plumeBaseY: 0.58,
      moteRiseSpan: 1.34,
      moteBaseRadiusX: 0.45,
      moteBaseRadiusZ: 0.26,
      maxHdr: FROST_MAX_HDR,
    };

    // ------------------------------------------------------------------------
    // Kind 3: Nightlord Eclipse Casket (`nightlord_eclipse_casket`)
    // ------------------------------------------------------------------------
    const nightRoot = new THREE.Group();
    nightRoot.name = 'nightlord_eclipse_casket';
    nightRoot.visible = false;

    const nightBodyMesh = new THREE.Mesh(ng.bodyStatic, this.sharedStaticMat);
    nightBodyMesh.name = 'nightlordCasketBody';
    nightBodyMesh.frustumCulled = false;

    const nightAccentMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.42, 0.64, NIGHTLORD_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const nightBodyRunesMesh = new THREE.Mesh(ng.bodyRuneGlow, nightAccentMat);
    nightBodyRunesMesh.name = 'nightlordRuneFillets';
    nightBodyRunesMesh.frustumCulled = false;

    const nightHoardMesh = new THREE.Mesh(ng.hoardStatic, this.sharedStaticMat);
    nightHoardMesh.name = 'nightlordRelicHoard';
    nightHoardMesh.position.y = 0.11;
    nightHoardMesh.frustumCulled = false;

    const nightHoardGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.48, 0.72, NIGHTLORD_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const nightGemsMesh = new THREE.Mesh(ng.hoardGems, nightHoardGlowMat);
    nightGemsMesh.name = 'nightlordVoidCrystals';
    nightGemsMesh.position.y = 0.11;
    nightGemsMesh.frustumCulled = false;

    // Levitating Amethyst Eclipse-Orb inside the hollow obsidian chamber
    const nightOrbPivot = new THREE.Group();
    nightOrbPivot.name = 'eclipseOrbPivot';
    nightOrbPivot.position.set(0, 0.78, 0);
    const nightOrbRings = new THREE.Mesh(ng.orbStatic, this.sharedStaticMat);
    nightOrbRings.name = 'nightlordOrbRings';
    nightOrbRings.frustumCulled = false;
    const nightOrbCore = new THREE.Mesh(ng.orbGlow, nightHoardGlowMat);
    nightOrbCore.name = 'nightlordEclipseOrbCore';
    nightOrbCore.frustumCulled = false;
    nightOrbPivot.add(nightOrbRings, nightOrbCore);

    const nightLidPivot = new THREE.Group();
    nightLidPivot.name = 'lidPivot';
    nightLidPivot.position.set(0, 0.84, -0.54);
    const nightLidMesh = new THREE.Mesh(ng.lidStatic, this.sharedStaticMat);
    nightLidMesh.name = 'nightlordCrescentHornLid';
    nightLidMesh.frustumCulled = false;
    const nightLidRunesMesh = new THREE.Mesh(ng.lidRuneGlow, nightAccentMat);
    nightLidRunesMesh.name = 'nightlordLidSpineRunes';
    nightLidRunesMesh.frustumCulled = false;
    nightLidPivot.add(nightLidMesh, nightLidRunesMesh);

    // Floating Rotating Gilded Eclipse Seal Lock hovering cleanly proud in front of lock face (`z = +0.58m`)
    const nightSealPivot = new THREE.Group();
    nightSealPivot.name = 'sealPivot';
    nightSealPivot.position.set(0, 0.72, 0.58);
    const nightSealRingMesh = new THREE.Mesh(ng.sealStatic, this.sharedStaticMat);
    nightSealRingMesh.name = 'nightlordEclipseSealRing';
    nightSealRingMesh.frustumCulled = false;
    const nightSealGlowMesh = new THREE.Mesh(ng.sealGlow, nightAccentMat);
    nightSealGlowMesh.name = 'nightlordEclipseSealCorona';
    nightSealGlowMesh.frustumCulled = false;
    nightSealPivot.add(nightSealRingMesh, nightSealGlowMesh);

    const nightVfx = this.createPlumeAndMotes(
      ng.plumeOuter,
      ng.plumeCore,
      ng.moteGeo,
      ng.auraDisk,
      0.62,
      1.0,
      [1.42, 0.58, NIGHTLORD_MAX_HDR],
      [NIGHTLORD_MAX_HDR, 1.32, 0.52],
      [1.14, 0.36, 1.62],
      [NIGHTLORD_MAX_HDR, 1.24, 0.48],
      [1.56, 0.94, NIGHTLORD_MAX_HDR],
      'nightlord',
    );
    nightRoot.add(
      nightBodyMesh,
      nightBodyRunesMesh,
      nightHoardMesh,
      nightGemsMesh,
      nightOrbPivot,
      nightLidPivot,
      nightSealPivot,
      nightVfx.plumePivot,
      nightVfx.motesPivot,
      nightVfx.auraMesh,
    );
    root.add(nightRoot);

    const nightRig: ChestKindRig = {
      root: nightRoot,
      lidPivot: nightLidPivot,
      claspPivot: null,
      sealPivot: nightSealPivot,
      orbPivot: nightOrbPivot,
      plumePivot: nightVfx.plumePivot,
      motesPivot: nightVfx.motesPivot,
      motes: nightVfx.motes,
      auraMesh: nightVfx.auraMesh,
      plumeOuterMat: nightVfx.plumeOuterMat,
      plumeCoreMat: nightVfx.plumeCoreMat,
      auraMat: nightVfx.auraMat,
      hoardGlowMat: nightHoardGlowMat,
      accentGlowMat: nightAccentMat,
      moteMat: nightVfx.moteMat,
      plumeBaseY: 0.62,
      moteRiseSpan: 1.48,
      moteBaseRadiusX: 0.50,
      moteBaseRadiusZ: 0.28,
      maxHdr: NIGHTLORD_MAX_HDR,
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
      targetOpenT: 0,
      currentOpenT: 0,
      proximityFactor: 0,
      root,
      rigs: [oakRig, giltRig, frostRig, nightRig],
    };
  }

  private bindSlot(slot: ChestSlot, entry: TreasureChestEntry, kindIdx: number): void {
    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : 1.0;
    const safeOpenT =
      typeof entry.openT === 'number' && Number.isFinite(entry.openT)
        ? clamp(entry.openT, 0, 1)
        : 0;
    const snapOpen = entry.snapOpen === true;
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
    slot.targetOpenT = safeOpenT;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    for (let k = 0; k < 4; k++) {
      slot.rigs[k].root.visible = k === kindIdx;
    }

    if (changedKindOrId) {
      slot.currentOpenT = snapOpen ? safeOpenT : 0;
      slot.proximityFactor = 0;
      const basePhase = safeSeed * TAU;
      for (let k = 0; k < 4; k++) {
        const rig = slot.rigs[k];
        rig.plumeOuterMat.uniforms.uPhase.value = basePhase;
        rig.plumeCoreMat.uniforms.uPhase.value = basePhase * 1.19;
        rig.auraMat.uniforms.uPhase.value = basePhase;
      }
    } else if (snapOpen) {
      slot.currentOpenT = safeOpenT;
    }
  }

  private resetSlot(slot: ChestSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.targetOpenT = 0;
    slot.currentOpenT = 0;
    slot.proximityFactor = 0;
    slot.root.visible = false;
    for (let k = 0; k < 4; k++) {
      slot.rigs[k].root.visible = false;
    }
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

  setChest(entry: TreasureChestEntry): boolean {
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

  removeChest(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncChests(
    entries: readonly TreasureChestEntry[],
    dt: number,
    time: number,
    px?: number,
    py?: number,
    pz?: number,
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
    this.update(dt, time, px, py, pz);
  }

  update(dt: number, time: number, px?: number, py?: number, pz?: number): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const safeTime = Number.isFinite(time) ? time : this.lastTime + safeDt;
    this.lastTime = safeTime;

    const hasPlayerPos =
      typeof px === 'number' &&
      Number.isFinite(px) &&
      typeof pz === 'number' &&
      Number.isFinite(pz);
    const hasPy = typeof py === 'number' && Number.isFinite(py);
    const safePx = hasPlayerPos ? px : 0;
    const safePy = hasPy ? py : 0;
    const safePz = hasPlayerPos ? pz : 0;

    const proxSmooth = safeDt > 0 ? 1 - Math.exp(-safeDt * 6.0) : 1;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      // Smoothly ramp `currentOpenT` toward `targetOpenT` over `dt`
      if (safeDt > 0 && slot.currentOpenT !== slot.targetOpenT) {
        const diff = slot.targetOpenT - slot.currentOpenT;
        const rampRate = diff > 0 ? 1.45 : 2.1;
        const maxStep = safeDt * rampRate;
        if (Math.abs(diff) <= maxStep) {
          slot.currentOpenT = slot.targetOpenT;
        } else {
          slot.currentOpenT = clamp(slot.currentOpenT + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      // Compute proximity discovery brightening within TREASURE_CHESTS_PROXIMITY_RADIUS (8.0m)
      let targetProx = 0;
      if (hasPlayerPos) {
        const dx = safePx - slot.x;
        const dy = hasPy ? safePy - slot.y : 0;
        const dz = safePz - slot.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < TREASURE_CHESTS_PROXIMITY_RADIUS) {
          targetProx = smoothstep(TREASURE_CHESTS_PROXIMITY_RADIUS, 1.4, dist);
        }
      }
      slot.proximityFactor = clamp(lerp(slot.proximityFactor, targetProx, proxSmooth), 0, 1);

      this.animateSlot(slot, safeTime);
    }
  }

  private animateSlot(slot: ChestSlot, time: number): void {
    const kindIdx = slot.kindIdx;
    if (kindIdx < 0 || kindIdx > 3) return;
    const rig = slot.rigs[kindIdx];
    const openT = clamp(slot.currentOpenT, 0, 1);
    const prox = clamp(slot.proximityFactor, 0, 1);
    const basePhase = slot.seed * TAU;

    // 1. Rear-Hinge Lid Articulation (`computeLidAngle(openT)`)
    const lidAngle = computeLidAngle(openT);
    rig.lidPivot.rotation.set(lidAngle, 0, 0);

    // 2. Front Clasp Unlatch (`oak`, `gilt`, `frost`)
    if (rig.claspPivot) {
      rig.claspPivot.rotation.set(computeClaspAngle(openT), 0, 0);
    }

    // 3. Nightlord Floating Gilded Eclipse Seal Lock (`sealPivot`) & Levitating Eclipse-Orb (`orbPivot`)
    if (rig.sealPivot) {
      const spinSpeed = lerp(1.05, 3.8, smoothstep(0.0, 0.35, openT));
      const hoverBob = Math.sin(time * 2.6 + basePhase) * 0.022 * (1 - openT * 0.6);
      const liftT = easeInOutCubic(smoothstep(0.12, 0.9, openT));
      const sealY = lerp(0.72, 1.46, liftT) + hoverBob;
      const sealZ = lerp(0.58, 0.72, liftT);
      const sealScale = lerp(1.0, 0.76, liftT);
      const sealSpin = time * spinSpeed + openT * 4.5 + basePhase;
      rig.sealPivot.position.set(0, sealY, sealZ);
      rig.sealPivot.rotation.set(lerp(0, -0.35, liftT), 0, sealSpin);
      rig.sealPivot.scale.set(sealScale, sealScale, sealScale);
    }
    if (rig.orbPivot) {
      const orbRise = easeOutQuad(smoothstep(0.18, 0.92, openT));
      const orbBob = Math.sin(time * 2.8 + basePhase) * 0.028;
      rig.orbPivot.position.set(0, 0.64 + orbRise * 0.36 + orbBob, 0);
      rig.orbPivot.rotation.set(
        0.14 * Math.sin(time * 1.9 + basePhase),
        time * 1.65 + basePhase,
        0.1 * Math.cos(time * 1.5 + basePhase),
      );
    }

    // 4. Rising Reward Ribbon Plume & 6 Rising Reward Motes (scales smoothly with `openT`)
    const plumeOpen = smoothstep(0.16, 0.88, openT);
    const plumeActive = plumeOpen > 0.02;
    rig.plumePivot.visible = plumeActive;
    if (plumeActive) {
      const pScaleXZ = lerp(0.55, 1.0, plumeOpen);
      const pScaleY = lerp(0.12, 1.0, easeOutBack(plumeOpen, 0.65));
      rig.plumePivot.scale.set(pScaleXZ, clamp(pScaleY, 0.1, 1.06), pScaleXZ);
      rig.plumePivot.rotation.set(0, time * 0.9 + basePhase, 0);
      rig.plumeOuterMat.uniforms.uTime.value = time;
      rig.plumeOuterMat.uniforms.uOpen.value = plumeOpen;
      rig.plumeCoreMat.uniforms.uTime.value = time;
      rig.plumeCoreMat.uniforms.uOpen.value = plumeOpen;
    }

    rig.motesPivot.visible = plumeActive;
    if (plumeActive) {
      const riseSpan = rig.moteRiseSpan * lerp(0.35, 1.0, plumeOpen);
      for (let m = 0; m < REWARD_MOTE_COUNT; m++) {
        const mote = rig.motes[m];
        const frac = m / REWARD_MOTE_COUNT;
        const cyc = (time * 0.42 + frac + slot.seed) % 1.0;
        const ang = frac * TAU + time * 1.35 + cyc * 2.6 + basePhase;
        const radScale = lerp(0.65, 1.12, cyc);
        const mx = Math.cos(ang) * rig.moteBaseRadiusX * radScale;
        const mz = Math.sin(ang) * rig.moteBaseRadiusZ * radScale;
        const my = rig.plumeBaseY + 0.06 + cyc * riseSpan;
        mote.position.set(mx, my, mz);
        mote.rotation.set(time * 2.1 + m, ang, time * 1.7 + m);
        const sc = Math.max(0.06, Math.sin(cyc * Math.PI) * lerp(0.45, 1.15, plumeOpen));
        mote.scale.set(sc, sc, sc);
      }
    }

    // 5. Sealed Floor Discovery Aura Ring (soft subtle pulse when closed, brightens on proximity)
    const closedWeight = 1 - smoothstep(0.12, 0.72, openT);
    const auraStrength = clamp(
      closedWeight * lerp(0.42, 0.96, prox) + plumeOpen * 0.28,
      0,
      1,
    );
    rig.auraMesh.visible = auraStrength > 0.02;
    rig.auraMat.uniforms.uTime.value = time;
    rig.auraMat.uniforms.uStrength.value = auraStrength;

    // 6. Clamped HDR Lock Clasp / Rune / Hoard Glow Modulation (strictly `<= rig.maxHdr <= 1.76`)
    const pulse = 0.9 + 0.1 * Math.sin(time * 3.4 + basePhase);
    const claspLum = clamp(lerp(0.62, 0.96, Math.max(prox, smoothstep(0.0, 0.22, openT))), 0.48, 1.0) * pulse;
    const hoardLum = clamp(lerp(0.55, 1.0, Math.max(plumeOpen, prox * 0.35)), 0.45, 1.0) * pulse;
    const maxHdr = rig.maxHdr;

    if (kindIdx === 0) {
      setClampedRGB(SCRATCH_COLOR, maxHdr * claspLum, 1.18 * claspLum, 0.36 * claspLum, maxHdr);
      rig.accentGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, maxHdr * hoardLum, 0.62 * hoardLum, 0.34 * hoardLum, maxHdr);
      rig.hoardGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, maxHdr * hoardLum, 1.38 * hoardLum, 0.48 * hoardLum, maxHdr);
      rig.moteMat.color.copy(SCRATCH_COLOR);
    } else if (kindIdx === 1) {
      setClampedRGB(SCRATCH_COLOR, maxHdr * claspLum, 1.44 * claspLum, 0.5 * claspLum, maxHdr);
      rig.accentGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, maxHdr * hoardLum, 1.38 * hoardLum, 0.42 * hoardLum, maxHdr);
      rig.hoardGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, maxHdr * hoardLum, 1.52 * hoardLum, 0.62 * hoardLum, maxHdr);
      rig.moteMat.color.copy(SCRATCH_COLOR);
    } else if (kindIdx === 2) {
      setClampedRGB(SCRATCH_COLOR, 0.56 * claspLum, 1.48 * claspLum, maxHdr * claspLum, maxHdr);
      rig.accentGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 0.62 * hoardLum, 1.54 * hoardLum, maxHdr * hoardLum, maxHdr);
      rig.hoardGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 0.72 * hoardLum, 1.56 * hoardLum, maxHdr * hoardLum, maxHdr);
      rig.moteMat.color.copy(SCRATCH_COLOR);
    } else {
      setClampedRGB(SCRATCH_COLOR, 1.42 * claspLum, 0.64 * claspLum, maxHdr * claspLum, maxHdr);
      rig.accentGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 1.48 * hoardLum, 0.72 * hoardLum, maxHdr * hoardLum, maxHdr);
      rig.hoardGlowMat.color.copy(SCRATCH_COLOR);
      setClampedRGB(SCRATCH_COLOR, 1.56 * hoardLum, 0.94 * hoardLum, maxHdr * hoardLum, maxHdr);
      rig.moteMat.color.copy(SCRATCH_COLOR);
    }
  }

  getOpenT(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].currentOpenT;
  }

  getLidAngle(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return computeLidAngle(this.slots[idx].currentOpenT);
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
