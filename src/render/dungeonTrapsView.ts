// Sculpted 3D Ancient Dungeon Trap Mechanisms (`DungeonTrapsView`):
// Renders four pooled, zero-allocation, articulated, proximity-responsive dungeon trap
// mechanisms for PeoplsCraft vaults & crypt corridors (front facing +Z, flush minY = 0.000):
//   1. Swinging Pendulum Arch (`swinging_pendulum_arch`, width ~3.70m, height ~4.15m):
//      - Twin chamfered basalt vault piers (`x = ±1.60m`, inner pier face `|x| = 1.32m`) bound
//        by proud forged-bronze collars & iron anchor bolts, seated on a grounded beveled stone
//        threshold slab (`minY = 0.000`), arching into a pointed gothic vault crown (`y = 4.14m`)
//        with a heavy riveted bronze pendulum axle housing at `(0, 3.46, 0)`.
//      - Articulated counterweighted yoke, ribbed dark-steel pendulum shaft (`L = 2.38m`), and
//        razor-faceted wide crescent guillotine blade inlaid with a glowing crimson-amber rune
//        edge (`<= 1.75` HDR) + sweeping dark-core HDR-rimmed motion-trail ribbon
//        (`PENDULUM_TRAIL_FRAG`, NormalBlending, depthWrite: false, <= 1.80 HDR).
//      - Strict zero-pier-clipping swing bounded to `±0.34 rad` (`max reach <= 1.10m`, guaranteed
//        `>= 0.21m` air-gap to inner piers) driven by a weighted apex-hang -> center-whip curve.
//   2. Ember Brazier Jet (`ember_brazier_jet`, width ~2.20m, height ~3.45m peak eruption):
//      - Stepped octagonal charcoal volcanic-basalt floor nozzle pedestal (`minY = 0.000..0.92m`)
//        collared in riveted forged-iron & bronze bands with a truly open-rimmed recessed furnace
//        throat (`y = 0.56..0.92m`) and glowing magma grate (`EMBER_THROAT_FRAG`, <= 1.76 HDR).
//      - 4 articulated curved dark-iron & bronze armored vent petals (`ventPetalPivots[0..3]`)
//        hinged around the nozzle lip (`r = 0.56m, y = 0.88m`): flexing open in anticipation
//        (`easeInBack`), locking wide open with snap overshoot during explosive flame-plume
//        eruption (`EMBER_JET_PLUME_FRAG`, dark-crimson core + golden HDR rim up to `y = 3.44m`,
//        plus 6 rising ember sparks), and closing with weighted recovery.
//   3. Frost Spike Portcullis (`frost_spike_portcullis`, width ~2.35m, height ~2.25m peak snap):
//      - Grounded chamfered frost-granite pressure plinth (`minY = 0.000..0.34m`, `2.35m x 2.35m`)
//        with 4 corner cryo-rune pylons, heavy dark-iron grate cross-bars, and 9 open beveled iron
//        collar sockets (`3x3` grid at `x, z in {-0.62, 0, +0.62}`, inner radius `0.168m`) over a
//        glowing cryo-blue frost-telegraph rune lattice (`FROST_TELEGRAPH_FRAG`, <= 1.74 HDR).
//      - 9 articulated multi-faceted glacial-ice spear blades (`spikePivots[0..8]`, max radius
//        `0.110m`, guaranteed `>= 0.058m` radial clearance inside every collar) telescoping cleanly
//        inside `[0.05m, 2.24m]` so no vertex ever drops below `y = 0.000`: trembling tip emerge
//        in anticipation -> explosive center-first wave snap (`easeOutBack`) -> weighted retract.
//   4. Eclipse Prism Turret (`eclipse_prism_turret`, width ~2.30m, height ~3.80m):
//      - Grounded stepped octagonal obsidian & burnished-gold relay plinth (`minY = 0.000..1.42m`)
//        supported by 4 swept obsidian-and-gold arc buttresses cradling a scalloped gilt relay
//        dish inlaid with glowing lavender-gold circuit runes (`ECLIPSE_DISH_RUNE_FRAG`).
//      - Floating counter-rotating beveled antique-gold & obsidian eclipse gimbal rings
//        (`rOuter = 0.78m`, `rInner = 0.55m`, `0.149m` radial clearance, zero clipping) framing an
//        elongated 8-faceted amethyst prism crystal (`<= 1.78` HDR) at `y = 2.70m` (guaranteed
//        `>= 0.10m` crown-finial clearance above the `1.52m` gilt dish petals across all angles).
//      - Anticipation aperture alignment toward `+Z` -> crisp dark-core + HDR-rimmed void beam
//        discharge rings (`ECLIPSE_VOID_RING_FRAG`, `z = +0.55..+1.35m`, zero gimbal clipping) ->
//        weighted recovery back to steady surveillance rotation.
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, hollow-ring, wedged & swept geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`DUNGEON_TRAPS_MAX_HDR`) across colors, uniforms & GLSL output.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, and `normal`.
//   - Architectural vertex-baker (`bakeArchitecturalGeo` / `enforceTopCapLuminanceGuard`):
//     attenuates horizontal top-cap rim lighting by `(1 - ny * ny * 0.85)`, decodes sRGB->linear
//     (`Math.pow(c, 2.2)`), clamps all baked channels `<= DUNGEON_TRAPS_MAX_VERT_COLOR` (`0.90`),
//     and enforces linear luminance `<= DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA` for `ny > 0.5`.
//   - Zero per-frame heap allocations inside `syncTraps`, `setTrap`, `removeTrap`, `update`, `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type DungeonTrapKind =
  | 'swinging_pendulum_arch'
  | 'ember_brazier_jet'
  | 'frost_spike_portcullis'
  | 'eclipse_prism_turret';

export const DUNGEON_TRAPS_MAX_HDR = 1.8;
export const DUNGEON_TRAPS_PROXIMITY_RADIUS = 10.0;
export const DUNGEON_TRAPS_DEFAULT_POOL_SIZE = 24;
export const DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA = Math.pow(0.82, 2.2);
export const DUNGEON_TRAPS_MAX_VERT_COLOR = 0.9;

export const DUNGEON_TRAP_KINDS: readonly DungeonTrapKind[] = [
  'swinging_pendulum_arch',
  'ember_brazier_jet',
  'frost_spike_portcullis',
  'eclipse_prism_turret',
] as const;

export interface DungeonTrapSpec {
  readonly kind: DungeonTrapKind;
  readonly label: string;
  readonly hazardType: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly cycleSeconds: number;
  readonly maxHdr: number;
}

export const DUNGEON_TRAP_SPECS: Readonly<Record<DungeonTrapKind, DungeonTrapSpec>> = {
  swinging_pendulum_arch: {
    kind: 'swinging_pendulum_arch',
    label: 'Swinging Pendulum Arch',
    hazardType: 'Kinetic Guillotine Sweep',
    footprintRadius: 2.05,
    approxWidth: 3.7,
    approxHeight: 4.15,
    cycleSeconds: 3.2,
    maxHdr: 1.75,
  },
  ember_brazier_jet: {
    kind: 'ember_brazier_jet',
    label: 'Ember Brazier Jet',
    hazardType: 'Thermal Plume Eruption',
    footprintRadius: 1.25,
    approxWidth: 2.2,
    approxHeight: 3.45,
    cycleSeconds: 3.6,
    maxHdr: 1.78,
  },
  frost_spike_portcullis: {
    kind: 'frost_spike_portcullis',
    label: 'Frost Spike Portcullis',
    hazardType: 'Cryo Spear Impale',
    footprintRadius: 1.35,
    approxWidth: 2.35,
    approxHeight: 2.25,
    cycleSeconds: 3.0,
    maxHdr: 1.74,
  },
  eclipse_prism_turret: {
    kind: 'eclipse_prism_turret',
    label: 'Eclipse Prism Turret',
    hazardType: 'Arcane Void Relay Pulse',
    footprintRadius: 1.35,
    approxWidth: 2.3,
    approxHeight: 3.8,
    cycleSeconds: 3.4,
    maxHdr: 1.78,
  },
};

export interface DungeonTrapEntry {
  id: string;
  kind: DungeonTrapKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  armed?: number; // optional 0..1 armed/alertness override
  cyclePhase?: number; // optional deterministic [0, 1] mechanical cycle phase override
}

export interface DungeonTrapsViewOptions {
  maxTraps?: number; // default 24, clamped [0, 64]
}

// ============================================================================
// 2. Internal Constants, Easing Curves & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_SAFE = DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA * 0.995;

const PENDULUM_MAX_HDR = 1.75;
const EMBER_MAX_HDR = 1.78;
const EMBER_THROAT_HDR = 1.76;
const FROST_MAX_HDR = 1.74;
const ECLIPSE_MAX_HDR = 1.78;

const PENDULUM_MAX_SWING_RAD = 0.34;
const PENDULUM_TRAIL_PHI_START = 0.14;
const PENDULUM_TRAIL_ARC_SPAN = 0.54;
const PENDULUM_TRAIL_PIER_SAFE_ANGLE = 0.51;
const ECLIPSE_GIMBAL_PIVOT_Y = 2.7;
const EMBER_PETAL_COUNT = 4;
const EMBER_SPARK_COUNT = 6;
const FROST_SPIKE_COUNT = 9;
const FROST_GRID_OFFSETS: readonly number[] = [-0.62, 0.0, 0.62];
const FROST_SPIKE_STAGGER: readonly number[] = [
  0.048, 0.024, 0.048,
  0.024, 0.000, 0.024,
  0.048, 0.024, 0.048,
];

const KIND_CYCLE_SECONDS: readonly number[] = [
  DUNGEON_TRAP_SPECS.swinging_pendulum_arch.cycleSeconds,
  DUNGEON_TRAP_SPECS.ember_brazier_jet.cycleSeconds,
  DUNGEON_TRAP_SPECS.frost_spike_portcullis.cycleSeconds,
  DUNGEON_TRAP_SPECS.eclipse_prism_turret.cycleSeconds,
];

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'swinging_pendulum_arch':
      return 0;
    case 'ember_brazier_jet':
      return 1;
    case 'frost_spike_portcullis':
      return 2;
    case 'eclipse_prism_turret':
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

function normalizeCyclePhase(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  if (raw >= 0 && raw <= 1) return raw;
  const wrapped = ((raw % 1) + 1) % 1;
  return Number.isFinite(wrapped) ? wrapped : 0;
}

function easeInQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x;
}

function easeOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - (1 - x) * (1 - x);
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) * 0.5;
}

function easeInBack(t: number, overshoot = 1.5): number {
  const x = clamp(t, 0, 1);
  return (overshoot + 1) * x * x * x - overshoot * x * x;
}

function easeOutBack(t: number, overshoot = 1.55): number {
  const x = clamp(t, 0, 1);
  const xm = x - 1;
  return 1 + (overshoot + 1) * xm * xm * xm + overshoot * xm * xm;
}

// ============================================================================
// 3. Material Palette (Rich Dark-Fantasy Dungeon sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // Swinging Pendulum Arch
  vaultBasalt: { base: [0.19, 0.2, 0.24], rim: [0.4, 0.43, 0.52], ao: 0.32, spec: 0.14, rimStr: 0.44 },
  vaultStone: { base: [0.29, 0.3, 0.34], rim: [0.52, 0.55, 0.62], ao: 0.28, spec: 0.12, rimStr: 0.4 },
  vaultShadow: { base: [0.12, 0.13, 0.16], rim: [0.29, 0.31, 0.38], ao: 0.36, spec: 0.1, rimStr: 0.36 },
  forgedBronze: { base: [0.64, 0.46, 0.21], rim: [0.88, 0.7, 0.38], ao: 0.22, spec: 0.44, rimStr: 0.46 },
  forgedBronzeDark: { base: [0.46, 0.32, 0.15], rim: [0.72, 0.54, 0.28], ao: 0.26, spec: 0.38, rimStr: 0.42 },
  forgedIron: { base: [0.2, 0.21, 0.25], rim: [0.46, 0.49, 0.58], ao: 0.28, spec: 0.34, rimStr: 0.46 },
  darkSteel: { base: [0.3, 0.33, 0.39], rim: [0.64, 0.7, 0.82], ao: 0.22, spec: 0.44, rimStr: 0.48 },
  bladeEdgeSteel: { base: [0.48, 0.52, 0.59], rim: [0.8, 0.86, 0.94], ao: 0.16, spec: 0.52, rimStr: 0.5 },

  // Ember Brazier Jet
  volcanicBasalt: { base: [0.16, 0.15, 0.17], rim: [0.38, 0.32, 0.34], ao: 0.34, spec: 0.16, rimStr: 0.44 },
  volcanicScorch: { base: [0.1, 0.09, 0.11], rim: [0.27, 0.22, 0.22], ao: 0.38, spec: 0.14, rimStr: 0.38 },
  brazierIron: { base: [0.21, 0.19, 0.22], rim: [0.48, 0.41, 0.43], ao: 0.28, spec: 0.38, rimStr: 0.46 },
  brazierBronze: { base: [0.62, 0.42, 0.19], rim: [0.88, 0.66, 0.34], ao: 0.22, spec: 0.44, rimStr: 0.48 },

  // Frost Spike Portcullis
  frostGranite: { base: [0.38, 0.44, 0.53], rim: [0.62, 0.72, 0.84], ao: 0.28, spec: 0.16, rimStr: 0.42 },
  frostSlate: { base: [0.23, 0.29, 0.38], rim: [0.46, 0.56, 0.7], ao: 0.32, spec: 0.18, rimStr: 0.44 },
  portcullisIron: { base: [0.18, 0.21, 0.26], rim: [0.44, 0.5, 0.62], ao: 0.28, spec: 0.36, rimStr: 0.46 },
  cryoSilver: { base: [0.44, 0.52, 0.62], rim: [0.74, 0.84, 0.94], ao: 0.2, spec: 0.46, rimStr: 0.48 },
  glacialIce: { base: [0.34, 0.64, 0.82], rim: [0.66, 0.9, 0.98], ao: 0.18, spec: 0.46, rimStr: 0.48 },
  glacialIceDeep: { base: [0.19, 0.44, 0.66], rim: [0.48, 0.76, 0.94], ao: 0.22, spec: 0.42, rimStr: 0.46 },

  // Eclipse Prism Turret
  obsidianDark: { base: [0.13, 0.11, 0.19], rim: [0.37, 0.31, 0.56], ao: 0.32, spec: 0.28, rimStr: 0.5 },
  obsidianFacet: { base: [0.19, 0.16, 0.28], rim: [0.48, 0.41, 0.7], ao: 0.26, spec: 0.34, rimStr: 0.52 },
  obsidianSlate: { base: [0.23, 0.21, 0.31], rim: [0.46, 0.42, 0.62], ao: 0.3, spec: 0.22, rimStr: 0.44 },
  burnishedGold: { base: [0.76, 0.58, 0.22], rim: [0.94, 0.82, 0.46], ao: 0.18, spec: 0.48, rimStr: 0.48 },
  burnishedGoldDark: { base: [0.54, 0.4, 0.16], rim: [0.8, 0.65, 0.32], ao: 0.22, spec: 0.42, rimStr: 0.44 },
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
}

/**
 * Hard top-cap linear luminance & max vertex-color safety guard:
 * Clamps every baked channel `<= DUNGEON_TRAPS_MAX_VERT_COLOR` (0.90), and for EVERY vertex
 * with upward-facing normal (`ny > 0.5`) enforces linear luminance
 * `0.2126*r + 0.7152*g + 0.0722*b <= DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA` (scaled to 99.5%
 * of cap when exceeded) so zero stone caps, iron ledges, or bronze collars blow out to white.
 */
function enforceTopCapLuminanceGuard(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!nAttr || !cAttr) return geo;

  const nArr = nAttr.array as Float32Array;
  const cArr = cAttr.array as Float32Array;
  const count = cAttr.count;
  let modified = false;

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, DUNGEON_TRAPS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, DUNGEON_TRAPS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, DUNGEON_TRAPS_MAX_VERT_COLOR) : 0;

    const ny = nArr[o + 1];
    if (ny > 0.5) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (luma > DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA) {
        const sc = TOP_CAP_LUMA_SAFE / luma;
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
 * `<= DUNGEON_TRAPS_MAX_VERT_COLOR`, and enforcing `<= DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA`
 * for every vertex with `ny > 0.5`.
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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, DUNGEON_TRAPS_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, DUNGEON_TRAPS_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, DUNGEON_TRAPS_MAX_VERT_COLOR);

    if (ny > 0.5) {
      const luma = 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
      if (luma > DUNGEON_TRAPS_TOP_CAP_MAX_LINEAR_LUMA) {
        const sc = TOP_CAP_LUMA_SAFE / luma;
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
 * Per-Part Transform & Bake Helper: transforms an individual subpart into its final pose,
 * optionally clamps `minY >= 0`, re-bakes its own material tone separately before merging,
 * and appends it to `parts`.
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
 * Bakes linear luminous vertex shading in `[0.42, 0.90]` for glowing emissive accents whose HDR
 * intensity is controlled via `MeshBasicMaterial.color` (strictly clamped <= 1.80).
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
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, DUNGEON_TRAPS_MAX_VERT_COLOR);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, DUNGEON_TRAPS_MAX_VERT_COLOR);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, DUNGEON_TRAPS_MAX_VERT_COLOR);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function mergeSculptedGeos(
  parts: THREE.BufferGeometry[],
  applyTopCapGuard = true,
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
  if (applyTopCapGuard) enforceTopCapLuminanceGuard(merged);
  return merged;
}

// ============================================================================
// 5. Sculpted Procedural Geometry Builders (Zero Cubic Primitives)
// ============================================================================

/**
 * Lofts an 8-edge chamfered architectural block/pier/beam/slab with beveled top and bottom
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
  const b = Math.min(bevel, hw * 0.42, hd * 0.42, height * 0.36);
  const bY = Math.min(b, height * 0.22);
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
 * Multi-ring turned/polygonal loft builder for octagonal pedestals, fluted shafts, glacial
 * spear blades, bolts, and relay dishes.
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
 * Builds a true open-rimmed hollow polygonal collar/throat wall (`y = 0..height`) with outer
 * bevels, inner cavity wall, and beveled top lip (for the Ember Brazier's open furnace throat
 * and the Frost Portcullis's 9 open iron collar sockets).
 */
function buildRawHollowRing(
  innerR: number,
  outerR: number,
  height: number,
  sides: number,
  opts: {
    topOuterR?: number;
    topInnerR?: number;
    bevelY?: number;
    bevelR?: number;
    angleOffset?: number;
  } = {},
): THREE.BufferGeometry {
  const topOut = opts.topOuterR ?? outerR;
  const topIn = opts.topInnerR ?? innerR;
  const bY = Math.min(opts.bevelY ?? height * 0.16, height * 0.32);
  const bR = Math.min(opts.bevelR ?? (outerR - innerR) * 0.18, (outerR - innerR) * 0.35);
  const angleOffset = opts.angleOffset ?? 0;

  // Closed cross-section profile loop (r, y) traversed around the ring wall:
  // outer-bottom -> outer-mid -> outer-top-bevel -> top-outer -> top-inner -> inner-top-bevel -> inner-bottom
  const prof: readonly [number, number][] = [
    [outerR, 0],
    [outerR, height - bY],
    [topOut, height - bY * 0.35],
    [topOut - bR, height],
    [topIn + bR, height],
    [topIn, height - bY * 0.35],
    [innerR, 0],
  ];
  const nProf = prof.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let p = 0; p < nProf; p++) {
    const rad = prof[p][0];
    const y = prof[p][1];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + angleOffset;
      pos.push(Math.sin(a) * rad, y, Math.cos(a) * rad);
    }
  }

  for (let p = 0; p < nProf; p++) {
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
 * Builds a single beveled masonry voussoir wedge in XY plane centered on arch origin `(0, 0, 0)`.
 */
function buildRawVoussoirWedge(
  rInner: number,
  rOuter: number,
  angleStart: number,
  angleEnd: number,
  depth: number,
  bevel: number,
): THREE.BufferGeometry {
  const hd = depth * 0.5;
  const bz = Math.min(bevel, hd * 0.42);
  const br = Math.min(bevel, (rOuter - rInner) * 0.22);
  const ba = Math.min(0.016, Math.abs(angleEnd - angleStart) * 0.14);

  const zLayers = [-hd, -hd + bz, hd - bz, hd];
  const rInsets = [br * 0.7, 0, 0, br * 0.7];
  const aInsets = [ba * 0.75, 0, 0, ba * 0.75];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let l = 0; l < 4; l++) {
    const z = zLayers[l];
    const rI = rInner + rInsets[l];
    const rO = rOuter - rInsets[l];
    const a0 = angleStart + aInsets[l];
    const a1 = angleEnd - aInsets[l];
    const a0b = lerp(a0, a1, 0.12);
    const a1b = lerp(a0, a1, 0.88);
    const rIb = lerp(rI, rO, 0.12);
    const rOb = lerp(rI, rO, 0.88);

    const pts: readonly [number, number][] = [
      [Math.cos(a0b) * rI, Math.sin(a0b) * rI],
      [Math.cos(a1b) * rI, Math.sin(a1b) * rI],
      [Math.cos(a1) * rIb, Math.sin(a1) * rIb],
      [Math.cos(a1) * rOb, Math.sin(a1) * rOb],
      [Math.cos(a1b) * rO, Math.sin(a1b) * rO],
      [Math.cos(a0b) * rO, Math.sin(a0b) * rO],
      [Math.cos(a0) * rOb, Math.sin(a0) * rOb],
      [Math.cos(a0) * rIb, Math.sin(a0) * rIb],
    ];
    for (let s = 0; s < sides; s++) {
      pos.push(pts[s][0], pts[s][1], z);
    }
  }

  for (let l = 0; l < 3; l++) {
    const rowA = l * sides;
    const rowB = (l + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const aMid = (angleStart + angleEnd) * 0.5;
  const rMid = (rInner + rOuter) * 0.5;
  const cx = Math.cos(aMid) * rMid;
  const cy = Math.sin(aMid) * rMid;

  const backC = pos.length / 3;
  pos.push(cx, cy, -hd);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(backC, s, sn);
  }

  const frontC = pos.length / 3;
  const lastRow = 3 * sides;
  pos.push(cx, cy, hd);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(frontC, lastRow + sn, lastRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sweeps a beveled octagonal cross-section rib along a 3D polyline (for arc buttresses,
 * curved armored vent petals, gothic arch moldings, and yoke brackets).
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
 * Sculpted faceted torus-style ring in XZ plane (for eclipse gimbals, axle collars, and trim bands).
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
 * Faceted bipyramid crystal (for the Eclipse Prism Turret's amethyst crystal and ember sparks).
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
      { y: -botH, rx: 0.003, rz: 0.003 },
      { y: -botH * 0.28, rx: rx * 0.85, rz: rz * 0.85 },
      { y: 0, rx, rz },
      { y: topH * 0.28, rx: rx * 0.85, rz: rz * 0.85 },
      { y: topH, rx: 0.003, rz: 0.003 },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

/**
 * Builds a sculpted curved crescent blade band between two curves `(xA, yA, zA)` and
 * `(xB, yB, zB)` in XY plane with mirrored Z thickness for the Pendulum Arch's guillotine blade.
 */
function buildRawCrescentBand(
  segs: number,
  evalTop: (u: number) => readonly [number, number, number],
  evalBot: (u: number) => readonly [number, number, number],
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const stride = 4; // 0: top+Z, 1: bot+Z, 2: bot-Z, 3: top-Z

  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * 2 - 1;
    const t = evalTop(u);
    const b = evalBot(u);
    pos.push(t[0], t[1], t[2]);
    pos.push(b[0], b[1], b[2]);
    pos.push(b[0], b[1], -b[2]);
    pos.push(t[0], t[1], -t[2]);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * stride;
    const b = (i + 1) * stride;
    // Front (+Z) face: a0, a1, b1, b0
    idx.push(a + 0, a + 1, b + 0);
    idx.push(b + 0, a + 1, b + 1);
    // Bottom edge: a1, a2, b2, b1
    idx.push(a + 1, a + 2, b + 1);
    idx.push(b + 1, a + 2, b + 2);
    // Back (-Z) face: a2, a3, b3, b2
    idx.push(a + 2, a + 3, b + 2);
    idx.push(b + 2, a + 3, b + 3);
    // Top spine: a3, a0, b0, b3
    idx.push(a + 3, a + 0, b + 3);
    idx.push(b + 3, a + 0, b + 0);
  }

  // Cap left & right horn tips
  idx.push(0, 3, 1);
  idx.push(1, 3, 2);
  const last = segs * stride;
  idx.push(last + 0, last + 1, last + 3);
  idx.push(last + 1, last + 2, last + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a UV-mapped curved annular motion-trail ribbon trailing behind the pendulum blade
 * in XY plane (`phi in [phiStart, phiStart + arcSpan]`, `u = 0` behind trailing horn -> `u = 1`
 * at trailing tail, `v = 0` at inner spine -> `v = 1` at outer cutting rim), with twin flank
 * Z-offsets (`±flankOffsetZ`) so the ribbon cleanly clears the opaque crescent blade body.
 */
function buildUvPendulumTrailRibbon(
  rInner: number,
  rOuter: number,
  arcSpan: number,
  arcSegs = 22,
  radSegs = 4,
  phiStart = PENDULUM_TRAIL_PHI_START,
  flankOffsetZ = 0.022,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = radSegs + 1;
  const zOffsets = flankOffsetZ > 0 ? [-flankOffsetZ, flankOffsetZ] : [0];

  for (let f = 0; f < zOffsets.length; f++) {
    const zOff = zOffsets[f];
    const baseVert = pos.length / 3;
    for (let i = 0; i <= arcSegs; i++) {
      const u = i / arcSegs;
      const phi = phiStart + u * arcSpan;
      const sP = Math.sin(phi);
      const cP = Math.cos(phi);
      for (let j = 0; j <= radSegs; j++) {
        const v = j / radSegs;
        const r = lerp(rInner, rOuter, v);
        // Trails behind in -X direction when swinging right (+theta)
        pos.push(-sP * r, -cP * r, zOff);
        uvs.push(u, v);
      }
    }

    for (let i = 0; i < arcSegs; i++) {
      const rowA = baseVert + i * stride;
      const rowB = baseVert + (i + 1) * stride;
      for (let j = 0; j < radSegs; j++) {
        idx.push(rowA + j, rowB + j, rowA + j + 1);
        idx.push(rowA + j + 1, rowB + j, rowB + j + 1);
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
 * Builds a UV-mapped multi-ring sculpted flame plume column (`y = 0..height`, open tapered shell)
 * for the Ember Brazier Jet's outer plume and inner core.
 */
function buildUvFlameColumn(
  rings: readonly { y: number; r: number; v: number }[],
  sides = 16,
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
      pos.push(Math.sin(a) * rd.r, rd.y, Math.cos(a) * rd.r);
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
 * UV-mapped multi-ring faceted circular disk (XZ plane, pure position + uv + normal).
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

/**
 * UV-mapped subdivided square plate in XZ plane (for the Frost Spike Portcullis telegraph lattice).
 */
function buildUvSquareGeo(width: number, depth: number, segs = 6): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = segs + 1;

  for (let iz = 0; iz <= segs; iz++) {
    const v = iz / segs;
    const z = (v - 0.5) * depth;
    for (let ix = 0; ix <= segs; ix++) {
      const u = ix / segs;
      const x = (u - 0.5) * width;
      pos.push(x, 0, z);
      uvs.push(u, v);
    }
  }

  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iz * stride + ix;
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
// 6. Custom WebGL2-Safe GLSL Shaders (NormalBlending, HDR strictly <= 1.80)
// ============================================================================

const TRAP_UV_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Kind 0: Swinging Pendulum Arch — dark-core + HDR-rimmed crimson-amber blade motion-trail ribbon
const PENDULUM_TRAIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uMaxU;
uniform vec3 uCoreDark;
uniform vec3 uRimBright;
varying vec2 vUv;

void main() {
  // vUv.x: 0 behind trailing blade horn -> 1 at trailing tail (clipped cleanly at uMaxU before piers)
  // vUv.y: 0 at inner blade spine -> 1 at outer razor edge
  if (uMaxU <= 0.02 || vUv.x > uMaxU) discard;
  float uNorm = clamp(vUv.x / uMaxU, 0.0, 1.0);
  float tailFade = pow(clamp(1.0 - uNorm, 0.0, 1.0), 1.55);
  float leadSoft = smoothstep(0.0, 0.05, uNorm);
  float innerSoft = smoothstep(0.0, 0.22, vUv.y);
  float outerSharp = 1.0 - smoothstep(0.93, 1.0, vUv.y);

  // Dark-core interior framed by razor-hot HDR crimson-gold outer rim & subtle inner spine highlight
  float rimBand = smoothstep(0.56, 0.88, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
  float innerRim = smoothstep(0.08, 0.22, vUv.y) * (1.0 - smoothstep(0.24, 0.38, vUv.y)) * 0.42;
  float streak = 0.84 + 0.16 * sin(uNorm * 18.0 - uTime * 9.5 + vUv.y * 6.0);

  vec3 col = mix(uCoreDark, uRimBright, clamp(rimBand * 1.22 + innerRim + (1.0 - uNorm) * 0.28, 0.0, 1.0));
  col *= streak * (0.76 + 0.32 * uIntensity);
  col = min(col, vec3(1.8));

  float alpha = tailFade * leadSoft * innerSoft * outerSharp * uIntensity * 0.78;
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
}
`;

// Kind 1: Ember Brazier Jet — recessed incandescent magma throat grate
const EMBER_THROAT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uHeat;
uniform vec3 uMagmaDeep;
uniform vec3 uMagmaHot;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  float swirl = sin(ang * 5.0 - uTime * 2.4 + r * 7.5 + uPhase) * 0.5 + 0.5;
  float pulse = 0.86 + 0.14 * sin(uTime * 4.5 + r * 6.0 + uPhase);
  float crack = smoothstep(0.28, 0.78, swirl * 0.65 + (1.0 - r) * 0.58);

  vec3 darkCrust = vec3(0.11, 0.03, 0.02);
  vec3 hotMix = mix(uMagmaDeep, uMagmaHot, clamp(crack * (0.55 + 0.55 * uHeat), 0.0, 1.0));
  vec3 col = mix(darkCrust, hotMix, smoothstep(0.12, 0.75, crack + uHeat * 0.38)) * pulse;
  col *= mix(0.68, 1.12, uHeat);
  col = min(col, vec3(1.8));

  float edgeFade = 1.0 - smoothstep(0.82, 1.0, r);
  gl_FragColor = vec4(col, clamp(edgeFade * 0.96, 0.0, 0.98));
}
`;

// Kind 1: Ember Brazier Jet — sculpted swirling crimson-orange flame plume column
const EMBER_JET_PLUME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uErupt;
uniform float uIsCore;
uniform vec3 uFlameDeep;
uniform vec3 uFlameBright;
varying vec2 vUv;

void main() {
  // vUv.x: circumference [0..1], vUv.y: nozzle base 0 -> plume tip 1
  float scrollY = vUv.y * 5.6 - uTime * (5.2 + uIsCore * 1.9) + uPhase;
  float waveA = sin(vUv.x * 18.84955 + scrollY * 1.35 + sin(vUv.y * 8.5 - uTime * 3.2));
  float waveB = cos(vUv.x * 31.4159 - scrollY * 1.9 + uPhase * 1.4);
  float waveC = sin(vUv.x * 12.56637 + vUv.y * 7.5 - uTime * 4.1 + uPhase * 0.7);
  float turb = clamp(0.5 + 0.28 * waveA + 0.16 * waveB + 0.08 * waveC, 0.0, 1.0);

  float baseFade = smoothstep(0.0, 0.11, vUv.y);
  float tipMask = 1.0 - smoothstep(0.48, 0.98, vUv.y + (0.50 - turb) * 0.36);
  float ribbon = smoothstep(0.14, 0.86, turb + (1.0 - vUv.y) * 0.28);

  // Volcanic crimson-orange ember base -> vibrant vermilion-orange outer flame -> golden-amber inner core wisps
  vec3 emberGlow = mix(vec3(0.46, 0.07, 0.02), vec3(0.86, 0.16, 0.03), smoothstep(0.06, 0.52, vUv.y));
  vec3 midFire = mix(emberGlow, uFlameDeep, smoothstep(0.12, 0.62, ribbon));
  float hotRidge = smoothstep(0.56, 0.96, ribbon * (1.0 - vUv.y * 0.42) + uIsCore * (0.14 * (1.0 - vUv.y * 0.50)));
  vec3 col = mix(midFire, uFlameBright, hotRidge);
  col *= (0.82 + 0.24 * uErupt);
  col = min(col, vec3(1.8));

  // Tie alpha tightly to ribbon near the upper tip so wisps fade cleanly through crimson ember glow (zero dark soot!)
  float ribbonOpacity = mix(0.36 + 0.58 * ribbon, pow(ribbon, 1.35), smoothstep(0.32, 0.88, vUv.y));
  float alpha = baseFade * tipMask * ribbonOpacity * uErupt * mix(0.84, 0.90, uIsCore);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;

// Kind 2: Frost Spike Portcullis — 3x3 cryo-blue frost-telegraph rune lattice
const FROST_TELEGRAPH_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uCharge;
uniform vec3 uFrostDeep;
uniform vec3 uFrostBright;
varying vec2 vUv;

void main() {
  // 3x3 cell coordinates matching the 9 spike collar sockets
  vec2 cellUv = fract(vUv * 3.0) - 0.5;
  float cellR = length(cellUv);

  float ringA = 1.0 - smoothstep(0.045, 0.095, abs(cellR - 0.30));
  float ringB = 1.0 - smoothstep(0.03, 0.075, abs(cellR - 0.18));
  float coreGlow = 1.0 - smoothstep(0.0, 0.34, cellR);

  // Subtle square arcane grid traces along socket seams
  float gridX = 1.0 - smoothstep(0.015, 0.045, abs(cellUv.x));
  float gridY = 1.0 - smoothstep(0.015, 0.045, abs(cellUv.y));
  float crossLine = max(gridX, gridY) * smoothstep(0.20, 0.48, cellR);

  float pulse = 0.82 + 0.18 * sin(uTime * 5.2 - cellR * 12.0 + uPhase);
  float pattern = clamp(ringA * 0.95 + ringB * 0.72 + crossLine * 0.45 + coreGlow * 0.42, 0.0, 1.0);

  vec3 darkIce = vec3(0.05, 0.14, 0.24);
  vec3 col = mix(darkIce, mix(uFrostDeep, uFrostBright, clamp(ringA + ringB * 0.7 + uCharge * 0.35, 0.0, 1.0)), pattern);
  col *= pulse * mix(0.45, 1.08, uCharge);
  col = min(col, vec3(1.8));

  vec2 edge = abs(vUv - 0.5) * 2.0;
  float borderMask = 1.0 - smoothstep(0.88, 1.0, max(edge.x, edge.y));
  float alpha = borderMask * (0.28 + 0.64 * pattern) * mix(0.42, 0.94, uCharge);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
}
`;

// Kind 3: Eclipse Prism Turret — gilt relay dish lavender-gold circuit runes
const ECLIPSE_DISH_RUNE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uCharge;
uniform vec3 uVoidViolet;
uniform vec3 uEclipseGold;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  float outerRing = 1.0 - smoothstep(0.035, 0.08, abs(r - 0.82));
  float innerRing = 1.0 - smoothstep(0.03, 0.075, abs(r - 0.48));
  float spokes = pow(abs(cos(ang * 4.0 + uTime * 0.55 + uPhase)), 14.0) * smoothstep(0.22, 0.85, r);
  float center = 1.0 - smoothstep(0.0, 0.36, r);

  float pulse = 0.85 + 0.15 * sin(uTime * 3.8 - r * 7.0 + uPhase);
  float mask = clamp(outerRing + innerRing * 0.85 + spokes * 0.72 + center * 0.55, 0.0, 1.0);

  vec3 col = mix(uVoidViolet, uEclipseGold, clamp(outerRing * 0.75 + spokes * 0.6, 0.0, 1.0));
  col *= pulse * mix(0.48, 1.06, uCharge);
  col = min(col, vec3(1.8));

  float edgeFade = 1.0 - smoothstep(0.88, 1.0, r);
  float alpha = edgeFade * mask * mix(0.45, 0.92, uCharge);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;

// Kind 3: Eclipse Prism Turret — dark-core + HDR-rimmed void beam aperture & expanding pulse rings
const ECLIPSE_VOID_RING_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uPulse;
uniform float uApertureMode;
uniform vec3 uVoidRim;
uniform vec3 uGoldEdge;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  float ripple = 0.025 * sin(ang * 6.0 - uTime * 6.0 + uPhase);
  float rr = r + ripple;

  // Crisp abyssal void framing annulus + narrow HDR amethyst-gold corona ring (clear center window so prism shines!)
  float ringRadius = mix(0.79, 0.72, uApertureMode);
  float ringWidth = mix(0.068, 0.088, uApertureMode);
  float mainRing = 1.0 - smoothstep(ringWidth * 0.28, ringWidth, abs(rr - ringRadius));
  float innerGold = 1.0 - smoothstep(0.016, 0.044, abs(rr - (ringRadius - 0.055)));
  float darkInnerBand = (1.0 - smoothstep(0.04, 0.13, abs(rr - (ringRadius - 0.09)))) * mix(0.74, 0.92, uApertureMode);
  float darkOuterRim = (1.0 - smoothstep(0.02, 0.08, abs(rr - (ringRadius + 0.058)))) * 0.72;
  float darkCoreMask = clamp(darkInnerBand + darkOuterRim, 0.0, 1.0);

  vec3 voidCore = vec3(0.03, 0.01, 0.08);
  vec3 rimCol = mix(uVoidRim, uGoldEdge, clamp(innerGold * 0.92, 0.0, 1.0));
  float brightWeight = clamp(mainRing * 0.95 + innerGold * 0.90, 0.0, 1.0);
  vec3 col = mix(voidCore, rimCol, smoothstep(0.18, 0.82, brightWeight));
  col *= (0.78 + 0.30 * uPulse);
  col = min(col, vec3(1.8));

  float edgeFade = 1.0 - smoothstep(0.92, 1.0, r);
  float alpha = edgeFade * clamp(mainRing * 0.94 + innerGold * 0.90 + darkCoreMask * 0.84, 0.0, 1.0) * uPulse;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
}
`;

// ============================================================================
// 7. Kind 0 Geometry: Swinging Pendulum Arch (`swinging_pendulum_arch`)
// ============================================================================

interface PendulumArchGeos {
  staticMesh: THREE.BufferGeometry;
  pendulumStatic: THREE.BufferGeometry;
  pendulumRuneEdge: THREE.BufferGeometry;
  pendulumTrail: THREE.BufferGeometry;
}

function buildPendulumArchGeos(): PendulumArchGeos {
  const staticParts: THREE.BufferGeometry[] = [];

  // 1. Grounded Beveled Stone Threshold Slab (`y = 0.000..0.14m`, width = 3.70m, depth = 1.24m)
  placeTonePart(
    staticParts,
    buildRawChamferedBeam(3.7, 0.14, 1.24, 0.055, { topTaperX: 0.985, topTaperZ: 0.96 }),
    TONE.vaultBasalt,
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
  // Central recessed dark-iron pendulum trough bed & bronze warning trim rails
  placeTonePart(
    staticParts,
    buildRawChamferedBeam(2.36, 0.024, 0.32, 0.01),
    TONE.vaultShadow,
    0,
    0.132,
    0,
  );
  for (const sZ of [-1, 1]) {
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(2.44, 0.032, 0.065, 0.012),
      TONE.forgedBronze,
      0,
      0.132,
      sZ * 0.24,
    );
    for (let r = -3; r <= 3; r++) {
      placeTonePart(
        staticParts,
        buildRawTurnedLoft(
          [
            { y: 0, rx: 0.022 },
            { y: 0.018, rx: 0.016 },
          ],
          6,
        ),
        TONE.forgedIron,
        r * 0.36,
        0.16,
        sZ * 0.24,
      );
    }
  }

  // 2. Twin Chamfered Basalt Vault Piers (`x = ±1.60m`, inner pier face strictly at `|x| = 1.32m`!)
  for (const side of [-1, 1]) {
    const px = side * 1.6;

    // Stepped pier pedestal base (width 0.56m centered at ±1.60m -> inner face at |x| = 1.32m)
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.56, 0.28, 1.04, 0.045, { topTaperX: 0.94, topTaperZ: 0.94 }),
      TONE.vaultStone,
      px,
      0.12,
      0,
    );

    // Main pier column shaft (width 0.52m -> inner face |x| = 1.34m)
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.52, 2.28, 0.88, 0.048, { topTaperX: 0.96, topTaperZ: 0.95 }),
      TONE.vaultBasalt,
      px,
      0.36,
      0,
    );

    // Outer stepped buttress spur grounding flush onto the threshold slab
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.24, 1.48, 0.66, 0.036, {
        topTaperX: 0.52,
        topTaperZ: 0.82,
        topOffsetX: -side * 0.07,
      }),
      TONE.vaultStone,
      side * 1.73,
      0.12,
      0,
    );

    // 3 proud forged-bronze binding collars & iron hex anchor bolts per pier (inner face >= 1.325m)
    const collarYs = [0.62, 1.46, 2.3];
    for (let c = 0; c < collarYs.length; c++) {
      placeTonePart(
        staticParts,
        buildRawChamferedBeam(0.55, 0.11, 0.94, 0.022),
        TONE.forgedBronze,
        px,
        collarYs[c],
        0,
      );
      for (const sZ of [-1, 1]) {
        for (const bx of [-0.14, 0.14]) {
          placeTonePart(
            staticParts,
            buildRawTurnedLoft(
              [
                { y: 0, rx: 0.032 },
                { y: 0.04, rx: 0.024 },
              ],
              6,
            ),
            TONE.forgedIron,
            px + bx,
            collarYs[c] + 0.055,
            sZ * 0.46,
            sZ * Math.PI * 0.5,
            0,
            0,
          );
        }
      }
    }

    // Beveled pier springline capital cornice (`y = 2.58..2.84m`, inner face |x| = 1.32m)
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.58, 0.14, 1.0, 0.035),
      TONE.vaultStone,
      side * 1.61,
      2.58,
      0,
    );
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.54, 0.12, 0.96, 0.03),
      TONE.forgedBronzeDark,
      side * 1.59,
      2.72,
      0,
    );
  }

  // 3. Pointed Gothic Vault Arch (10 interlocking chamfered basalt voussoirs rising to y = 4.04m)
  // Left arc center at (+0.24, 2.00), right arc center at (-0.24, 2.00) for a crisp 4.15m crown!
  const archRIn = 1.69;
  const archROut = 2.05;
  const segsPerSide = 5;
  const startTheta = 0.4;
  const maxTheta = Math.acos(0.24 / 1.87); // angle where left & right arcs meet cleanly at x = 0

  for (let i = 0; i < segsPerSide; i++) {
    const t0 = i / segsPerSide;
    const t1 = (i + 1) / segsPerSide;
    const tone = i % 2 === 0 ? TONE.vaultBasalt : TONE.vaultStone;

    // Right arch side (from right pier x = +1.60 up toward pointed apex x = 0)
    const aR0 = lerp(startTheta, maxTheta - 0.05, t0);
    const aR1 = lerp(startTheta, maxTheta - 0.05, t1);
    placeTonePart(
      staticParts,
      buildRawVoussoirWedge(archRIn, archROut, aR0, aR1, 0.84, 0.038),
      tone,
      -0.24,
      2.0,
      0,
    );

    // Left arch side (mirror from left pier x = -1.60 up toward pointed apex x = 0)
    const aL0 = Math.PI - aR1;
    const aL1 = Math.PI - aR0;
    placeTonePart(
      staticParts,
      buildRawVoussoirWedge(archRIn, archROut, aL0, aL1, 0.84, 0.038),
      tone,
      0.24,
      2.0,
      0,
    );
  }

  // Sculpted projecting pointed keystone crown (`y = 3.58..4.14m`)
  placeTonePart(
    staticParts,
    buildRawChamferedBeam(0.56, 0.44, 0.98, 0.048, {
      bottomTaperX: 0.72,
      topTaperX: 1.08,
      topTaperZ: 1.04,
    }),
    TONE.vaultStone,
    0,
    3.6,
    0,
  );
  // Pointed bronze keystone crown cap & finial ridge (`y = 4.00..4.14m`)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.34, rz: 0.46 },
        { y: 0.08, rx: 0.24, rz: 0.32 },
        { y: 0.14, rx: 0.05, rz: 0.12 },
      ],
      8,
      { angleOffset: Math.PI * 0.125 },
    ),
    TONE.forgedBronze,
    0,
    4.0,
    0,
  );
  // Front & rear keystone bronze relief crests
  for (const sZ of [-1, 1]) {
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.28, 0.34, 0.08, 0.02, { bottomTaperX: 0.58, topTaperX: 1.05 }),
      TONE.forgedBronze,
      0,
      3.66,
      sZ * 0.49,
    );
  }

  // 4. Heavy Riveted Bronze Pendulum Axle Housing centered at `(0, 3.46, 0)`
  for (const sZ of [-1, 1]) {
    // Cantilevered iron bearing hanger descending cleanly from keystone underside to axle
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.46, 0.46, 0.16, 0.028, { topTaperX: 1.18, bottomTaperX: 0.84 }),
      TONE.forgedIron,
      0,
      3.34,
      sZ * 0.28,
    );
    // Bronze bearing ring boss & front/rear axle cap
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: -0.09, rx: 0.21 },
          { y: 0.0, rx: 0.23, fluteAmp: 0.06 },
          { y: 0.08, rx: 0.18 },
          { y: 0.12, rx: 0.11 },
        ],
        12,
        { fluteLobes: 6 },
      ),
      TONE.forgedBronze,
      0,
      3.46,
      sZ * 0.34,
      sZ * Math.PI * 0.5,
      0,
      0,
    );
  }
  // Central horizontal forged-iron axle spindle connecting both hangers
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: -0.36, rx: 0.11 },
        { y: 0.36, rx: 0.11 },
      ],
      10,
    ),
    TONE.forgedIron,
    0,
    3.46,
    0,
    Math.PI * 0.5,
    0,
    0,
  );

  // 5. Articulated Pendulum Guillotine (`pendulumPivot` local space, origin at axle `(0, 3.46, 0)`)
  const pendParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // Counterweighted upper forged-bronze yoke (`localY = -0.10..+0.34m`, well below keystone!)
  placeTonePart(
    pendParts,
    buildRawTurnedLoft(
      [
        { y: -0.14, rx: 0.16 },
        { y: 0.0, rx: 0.19 },
        { y: 0.14, rx: 0.16 },
      ],
      10,
    ),
    TONE.forgedBronze,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    pendParts,
    buildRawChamferedBeam(0.36, 0.26, 0.2, 0.032, { bottomTaperX: 0.65, topTaperX: 1.12 }),
    TONE.forgedIron,
    0,
    0.06,
    0,
  );
  placeTonePart(
    pendParts,
    buildRawChamferedBeam(0.42, 0.09, 0.24, 0.022),
    TONE.forgedBronze,
    0,
    0.26,
    0,
  );

  // Ribbed Dark-Steel Pendulum Shaft (`L = 2.38m`: `localY = -0.06..-2.38m`)
  placeTonePart(
    pendParts,
    buildRawTurnedLoft(
      [
        { y: -2.32, rx: 0.072, rz: 0.056 },
        { y: -1.86, rx: 0.056, rz: 0.048 },
        { y: -0.96, rx: 0.064, rz: 0.052 },
        { y: -0.06, rx: 0.082, rz: 0.066 },
      ],
      8,
      { angleOffset: Math.PI * 0.125 },
    ),
    TONE.darkSteel,
  );
  // Twin lateral iron tension ribs & 3 bronze reinforcing shaft collars
  for (const sx of [-1, 1]) {
    placeTonePart(
      pendParts,
      buildRawChamferedBeam(0.032, 2.04, 0.042, 0.008),
      TONE.forgedIron,
      sx * 0.088,
      -2.16,
      0,
    );
  }
  for (const cy of [-0.58, -1.24, -1.88]) {
    placeTonePart(
      pendParts,
      buildRawChamferedBeam(0.22, 0.095, 0.14, 0.02),
      TONE.forgedBronze,
      0,
      cy,
      0,
    );
  }
  // Heavy sculpted bronze blade-mount socket collar (`localY = -2.18..-1.94m`)
  placeTonePart(
    pendParts,
    buildRawChamferedBeam(0.32, 0.24, 0.16, 0.026, { bottomTaperX: 1.24, topTaperX: 0.78 }),
    TONE.forgedBronze,
    0,
    -2.22,
    0,
  );

  // Sculpted Wide Crescent Guillotine Blade (max reach at ±0.34 rad = 1.09m <= 1.15m!)
  const evalTop = (u: number): readonly [number, number, number] => [
    u * 0.415,
    -2.06 + 0.14 * u * u,
    0.036 * (1 - 0.54 * u * u),
  ];
  const evalMid = (u: number): readonly [number, number, number] => [
    u * 0.42,
    -2.31 + 0.24 * u * u,
    0.044 * (1 - 0.56 * u * u),
  ];
  const evalEdge = (u: number): readonly [number, number, number] => [
    u * 0.4,
    -2.47 + 0.36 * u * u,
    0.004,
  ];

  // Upper blade body (dark forged steel)
  placeTonePart(pendParts, buildRawCrescentBand(16, evalTop, evalMid), TONE.darkSteel);
  // Lower honed cutting bevel (razor-bright steel)
  placeTonePart(pendParts, buildRawCrescentBand(16, evalMid, evalEdge), TONE.bladeEdgeSteel);

  // Glowing crimson-amber rune-edge inlay strip proudly flanking the crescent fuller ridge
  const evalRuneTop = (u: number): readonly [number, number, number] => [
    u * 0.37,
    -2.25 + 0.22 * u * u,
    0.047 * (1 - 0.52 * u * u),
  ];
  const evalRuneBot = (u: number): readonly [number, number, number] => [
    u * 0.36,
    -2.34 + 0.26 * u * u,
    0.039 * (1 - 0.52 * u * u),
  ];
  runeParts.push(
    bakeLuminousGeo(
      buildRawCrescentBand(14, evalRuneTop, evalRuneBot),
      [0.9, 0.62, 0.24],
      [0.82, 0.22, 0.1],
    ),
  );

  // Curved sweeping motion-trail ribbon (`PENDULUM_TRAIL_FRAG`) starting cleanly behind the trailing crescent horn
  const pendulumTrail = buildUvPendulumTrailRibbon(
    2.02,
    2.47,
    PENDULUM_TRAIL_ARC_SPAN,
    22,
    4,
    PENDULUM_TRAIL_PHI_START,
    0.022,
  );

  return {
    staticMesh: mergeSculptedGeos(staticParts, true),
    pendulumStatic: mergeSculptedGeos(pendParts, true),
    pendulumRuneEdge: mergeSculptedGeos(runeParts, false),
    pendulumTrail,
  };
}

// ============================================================================
// 8. Kind 1 Geometry: Ember Brazier Jet (`ember_brazier_jet`)
// ============================================================================

interface EmberBrazierGeos {
  staticMesh: THREE.BufferGeometry;
  ventPetal: THREE.BufferGeometry;
  throatDisk: THREE.BufferGeometry;
  flameOuter: THREE.BufferGeometry;
  flameCore: THREE.BufferGeometry;
  emberSpark: THREE.BufferGeometry;
}

function buildEmberBrazierGeos(): EmberBrazierGeos {
  const staticParts: THREE.BufferGeometry[] = [];

  // 1. Stepped Octagonal Volcanic-Basalt Floor Nozzle Pedestal (`minY = 0.000..0.92m`, width = 2.20m)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.1 },
        { y: 0.16, rx: 1.07 },
        { y: 0.24, rx: 0.96 },
      ],
      8,
      { angleOffset: Math.PI * 0.125 },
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

  // Mid octagonal volcanic furnace body (`y = 0.22..0.58m`, solid lower chamber floor)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.22, rx: 0.94 },
        { y: 0.42, rx: 0.86 },
        { y: 0.58, rx: 0.78 },
      ],
      8,
      { angleOffset: Math.PI * 0.125 },
    ),
    TONE.volcanicScorch,
  );

  // Truly open-rimmed recessed furnace throat wall (`y = 0.56..0.92m`, inner cavity r = 0.50m!)
  placeTonePart(
    staticParts,
    buildRawHollowRing(0.5, 0.78, 0.36, 8, {
      topOuterR: 0.72,
      topInnerR: 0.52,
      bevelY: 0.06,
      bevelR: 0.04,
      angleOffset: Math.PI * 0.125,
    }),
    TONE.volcanicBasalt,
    0,
    0.56,
    0,
  );

  // Proud riveted forged-iron & bronze containment bands wrapping the nozzle pedestal
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.92, 0.048, 6, 8, 1.35),
    TONE.brazierIron,
    0,
    0.34,
    0,
    0,
    Math.PI * 0.125,
    0,
  );
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.76, 0.044, 6, 8, 1.25),
    TONE.brazierBronze,
    0,
    0.72,
    0,
    0,
    Math.PI * 0.125,
    0,
  );
  placeTonePart(
    staticParts,
    buildRawHollowRing(0.53, 0.69, 0.055, 8, {
      bevelY: 0.015,
      bevelR: 0.02,
      angleOffset: Math.PI * 0.125,
    }),
    TONE.brazierIron,
    0,
    0.875,
    0,
  );

  // 8 radial forged-iron cooling ribs, anchor cleats & bronze rivets around the octagon
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);

    // Grounded outer forged-iron anchor foot cleat (`minY = 0.000`)
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.18, 0.24, 0.28, 0.026, { topTaperX: 0.76, topTaperZ: 0.65 }),
      TONE.brazierIron,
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

    // Swept vertical volcanic rib bracing the furnace throat
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.11, 0.56, 0.16, 0.018, {
        topTaperX: 0.8,
        topTaperZ: 0.72,
        topOffsetZ: -0.14,
      }),
      i % 2 === 0 ? TONE.brazierIron : TONE.brazierBronze,
      sa * 0.84,
      0.24,
      ca * 0.84,
      0,
      a,
      0,
    );

    // Bronze band rivet stud
    placeTonePart(
      staticParts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.032 },
          { y: 0.032, rx: 0.022 },
        ],
        6,
      ),
      TONE.brazierBronze,
      sa * 0.91,
      0.34,
      ca * 0.91,
      Math.PI * 0.5,
      a,
      0,
    );
  }

  // 4 forged-iron hinge knuckles around the nozzle lip (matching the 4 diagonal vent petals!)
  for (let p = 0; p < EMBER_PETAL_COUNT; p++) {
    const a = (p / EMBER_PETAL_COUNT) * TAU + Math.PI * 0.25;
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.24, 0.11, 0.14, 0.02),
      TONE.brazierBronze,
      Math.sin(a) * 0.61,
      0.83,
      Math.cos(a) * 0.61,
      0,
      a,
      0,
    );
  }

  // Slotted dark-iron grate bars crossing inside the recessed throat above the magma bed (`y = 0.61m`)
  for (let b = -1; b <= 1; b++) {
    const off = b * 0.18;
    const len = b === 0 ? 0.94 : 0.84;
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(len, 0.036, 0.046, 0.008),
      TONE.brazierIron,
      0,
      0.615,
      off,
    );
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.046, 0.036, len, 0.008),
      TONE.brazierIron,
      off,
      0.615,
      0,
    );
  }

  // 2. Sculpted Curved Armored Vent Petal (in `ventPetalPivot` local space: +Z outward, -Z inward)
  const petalParts: THREE.BufferGeometry[] = [];
  const petalCurve: readonly (readonly [number, number, number])[] = [
    [0, 0.0, 0.02],
    [0, 0.14, -0.02],
    [0, 0.28, -0.09],
    [0, 0.4, -0.18],
    [0, 0.48, -0.25],
  ];
  // Dark forged-iron curved blast petal shield
  placeTonePart(
    petalParts,
    buildRawSweptRib(petalCurve, [0.22, 0.24, 0.2, 0.13, 0.05], [0.034, 0.036, 0.032, 0.026, 0.016]),
    TONE.brazierIron,
  );
  // Proud antique-bronze central armor ridge along outer petal face
  const ridgeCurve: readonly (readonly [number, number, number])[] = [
    [0, 0.02, 0.052],
    [0, 0.16, 0.014],
    [0, 0.3, -0.056],
    [0, 0.42, -0.148],
    [0, 0.49, -0.225],
  ];
  placeTonePart(
    petalParts,
    buildRawSweptRib(ridgeCurve, [0.068, 0.064, 0.054, 0.04, 0.022], [0.024, 0.024, 0.022, 0.018, 0.012]),
    TONE.brazierBronze,
  );
  // Hinge axle pin at petal base
  placeTonePart(
    petalParts,
    buildRawTurnedLoft(
      [
        { y: -0.16, rx: 0.036 },
        { y: 0.16, rx: 0.036 },
      ],
      8,
    ),
    TONE.brazierBronze,
    0,
    0.01,
    0.02,
    0,
    0,
    Math.PI * 0.5,
  );

  // 3. Incandescent Magma Throat Disk (`EMBER_THROAT_FRAG`, seated at y = 0.59m inside throat)
  const throatDisk = buildUvDiskGeo(0.49, 0.49, 24, 3);
  transformGeo(throatDisk, 0, 0.59, 0);
  ensureNonIndexedValid(throatDisk);

  // 4. Sculpted Swirling Flame Plume Outer Shell & Slimmer 9-Ring Golden-Amber Core (pivot at y = 0.72m -> tip at 3.42m!)
  const flameOuter = buildUvFlameColumn(
    [
      { y: 0.0, r: 0.34, v: 0.0 },
      { y: 0.28, r: 0.42, v: 0.104 },
      { y: 0.62, r: 0.44, v: 0.23 },
      { y: 0.98, r: 0.41, v: 0.363 },
      { y: 1.36, r: 0.36, v: 0.504 },
      { y: 1.74, r: 0.29, v: 0.644 },
      { y: 2.1, r: 0.21, v: 0.778 },
      { y: 2.42, r: 0.12, v: 0.896 },
      { y: 2.7, r: 0.03, v: 1.0 },
    ],
    20,
  );
  const flameCore = buildUvFlameColumn(
    [
      { y: 0.0, r: 0.15, v: 0.0 },
      { y: 0.24, r: 0.19, v: 0.108 },
      { y: 0.52, r: 0.2, v: 0.234 },
      { y: 0.82, r: 0.185, v: 0.369 },
      { y: 1.14, r: 0.155, v: 0.514 },
      { y: 1.44, r: 0.12, v: 0.649 },
      { y: 1.74, r: 0.082, v: 0.784 },
      { y: 2.0, r: 0.044, v: 0.901 },
      { y: 2.22, r: 0.014, v: 1.0 },
    ],
    16,
  );

  // 5. Rising Faceted Ember Spark
  const emberSpark = bakeLuminousGeo(
    buildRawBipyramid(0.048, 0.048, 0.095, 0.075, 6),
    [0.9, 0.74, 0.32],
    [0.86, 0.34, 0.1],
  );

  return {
    staticMesh: mergeSculptedGeos(staticParts, true),
    ventPetal: mergeSculptedGeos(petalParts, true),
    throatDisk,
    flameOuter,
    flameCore,
    emberSpark,
  };
}

// ============================================================================
// 9. Kind 2 Geometry: Frost Spike Portcullis (`frost_spike_portcullis`)
// ============================================================================

interface FrostPortcullisGeos {
  staticMesh: THREE.BufferGeometry;
  cornerRuneGlow: THREE.BufferGeometry;
  telegraphPlate: THREE.BufferGeometry;
  spikeStatic: THREE.BufferGeometry;
  spikeGlowCore: THREE.BufferGeometry;
}

function buildFrostPortcullisGeos(): FrostPortcullisGeos {
  const staticParts: THREE.BufferGeometry[] = [];
  const cornerGlowParts: THREE.BufferGeometry[] = [];

  // 1. Grounded Chamfered Frost-Granite Pressure Plinth (`minY = 0.000`, 2.35m x 2.35m)
  // Solid recessed lower pressure bed (`y = 0.000..0.16m`) flush on ground
  placeTonePart(
    staticParts,
    buildRawChamferedBeam(2.35, 0.16, 2.35, 0.06, { topTaperX: 0.99, topTaperZ: 0.99 }),
    TONE.frostSlate,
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

  // Raised chamfered frost-granite perimeter coping beams (`y = 0.14..0.32m`, framing 1.84m basin)
  for (const s of [-1, 1]) {
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(2.34, 0.18, 0.26, 0.036, { topTaperX: 0.985, topTaperZ: 0.92 }),
      TONE.frostGranite,
      0,
      0.14,
      s * 1.04,
    );
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.26, 0.18, 1.88, 0.036, { topTaperX: 0.92, topTaperZ: 0.985 }),
      TONE.frostGranite,
      s * 1.04,
      0.14,
      0,
    );
  }

  // 4 Corner Cryo-Rune Pylons (`x, z = ±1.02m`, `y = 0.000..0.60m`)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * 1.02;
      const cz = sz * 1.02;
      placeTonePart(
        staticParts,
        buildRawTurnedLoft(
          [
            { y: 0.0, rx: 0.22 },
            { y: 0.34, rx: 0.2 },
            { y: 0.44, rx: 0.16 },
            { y: 0.54, rx: 0.17 },
            { y: 0.6, rx: 0.1 },
          ],
          8,
          { angleOffset: Math.PI * 0.125 },
        ),
        TONE.frostGranite,
        cx,
        0,
        cz,
        0,
        0,
        0,
        1,
        1,
        1,
        true,
      );
      // Forged-iron corner strap collar
      placeTonePart(
        staticParts,
        buildRawFacetedRing(0.18, 0.026, 6, 8, 1.3),
        TONE.portcullisIron,
        cx,
        0.38,
        cz,
        0,
        Math.PI * 0.125,
        0,
      );
      // Glowing faceted cryo-rune apex crystal on each corner pylon
      const cGem = buildRawBipyramid(0.068, 0.068, 0.12, 0.06, 6);
      transformGeo(cGem, cx, 0.62, cz);
      cornerGlowParts.push(bakeLuminousGeo(cGem, [0.76, 0.9, 0.9], [0.28, 0.68, 0.88]));
    }
  }

  // 2. Heavy Forged-Iron Grate Cross-Bars (`y = 0.24..0.33m`) framing the 3x3 socket matrix
  const barPos = [-0.93, -0.31, 0.31, 0.93];
  for (let i = 0; i < barPos.length; i++) {
    const p = barPos[i];
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(1.94, 0.085, 0.075, 0.015),
      TONE.portcullisIron,
      0,
      0.245,
      p,
    );
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.075, 0.085, 1.94, 0.015),
      TONE.portcullisIron,
      p,
      0.245,
      0,
    );
  }

  // 3. 9 Distinct Open Beveled Iron Collar Sockets (`3x3` at x, z in {-0.62, 0, +0.62})
  // Socket inner radius = 0.168m (> 0.165m), spike max radius = 0.110m -> >= 0.058m radial clearance!
  for (let gz = 0; gz < 3; gz++) {
    for (let gx = 0; gx < 3; gx++) {
      const sx = FROST_GRID_OFFSETS[gx];
      const sz = FROST_GRID_OFFSETS[gz];

      placeTonePart(
        staticParts,
        buildRawHollowRing(0.168, 0.242, 0.175, 12, {
          topOuterR: 0.228,
          topInnerR: 0.172,
          bevelY: 0.032,
          bevelR: 0.018,
        }),
        TONE.portcullisIron,
        sx,
        0.16,
        sz,
      );
      // Crisp frosted-silver lip ring crowning each collar socket
      placeTonePart(
        staticParts,
        buildRawHollowRing(0.172, 0.224, 0.028, 12, {
          bevelY: 0.008,
          bevelR: 0.01,
        }),
        TONE.cryoSilver,
        sx,
        0.315,
        sz,
      );
    }
  }

  // 4. Glowing Cryo-Blue Frost-Telegraph Rune Lattice (`FROST_TELEGRAPH_FRAG`, seated at y = 0.175m)
  const telegraphPlate = buildUvSquareGeo(1.86, 1.86, 6);
  transformGeo(telegraphPlate, 0, 0.175, 0);
  ensureNonIndexedValid(telegraphPlate);

  // 5. Articulated Multi-Faceted Glacial-Ice Spear Blade (`localY = 0.000..1.88m`, maxR = 0.110m)
  // Base always at localY = 0.000; scaled & positioned strictly inside [0.05m, 2.24m] -> NEVER < 0!
  const spikeParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    spikeParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.092, rz: 0.092 },
        { y: 0.28, rx: 0.108, rz: 0.102, fluteAmp: 0.04 },
        { y: 0.56, rx: 0.102, rz: 0.096, fluteAmp: 0.07, twist: 0.12 },
        { y: 1.04, rx: 0.08, rz: 0.074, fluteAmp: 0.08, twist: 0.24 },
        { y: 1.48, rx: 0.046, rz: 0.042, fluteAmp: 0.06, twist: 0.34 },
        { y: 1.88, rx: 0.003, rz: 0.003, twist: 0.4 },
      ],
      6,
      { fluteLobes: 3 },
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
  // 3 sculpted icy crystalline barb fins hugging the lower spear shaft (staying <= 0.110m radius!)
  for (let f = 0; f < 3; f++) {
    const a = (f / 3) * TAU + Math.PI * 0.16;
    placeTonePart(
      spikeParts,
      buildRawTurnedLoft(
        [
          { y: 0.16, rx: 0.022, rz: 0.016 },
          { y: 0.52, rx: 0.036, rz: 0.022 },
          { y: 0.96, rx: 0.016, rz: 0.012 },
          { y: 1.18, rx: 0.003, rz: 0.003 },
        ],
        4,
      ),
      TONE.glacialIceDeep,
      Math.sin(a) * 0.072,
      0,
      Math.cos(a) * 0.072,
      0,
      a,
      0,
    );
  }

  // 3 Proud Luminous Cryo-Vein Ribs tracing the 3 twisted outer fluted spear ridges (`rx > body`, maxR <= 0.130m < 0.168m socket!)
  const cryoVeinParts: THREE.BufferGeometry[] = [];
  const veinRings: readonly {
    y: number;
    rx: number;
    rz: number;
    fluteAmp: number;
    twist: number;
    outOffset: number;
  }[] = [
    { y: 0.08, rx: 0.098, rz: 0.096, fluteAmp: 0.02, twist: 0.0, outOffset: 0.006 },
    { y: 0.28, rx: 0.108, rz: 0.102, fluteAmp: 0.04, twist: 0.0, outOffset: 0.006 },
    { y: 0.56, rx: 0.102, rz: 0.096, fluteAmp: 0.07, twist: 0.12, outOffset: 0.006 },
    { y: 1.04, rx: 0.08, rz: 0.074, fluteAmp: 0.08, twist: 0.24, outOffset: 0.005 },
    { y: 1.48, rx: 0.046, rz: 0.042, fluteAmp: 0.06, twist: 0.34, outOffset: 0.004 },
    { y: 1.78, rx: 0.014, rz: 0.013, fluteAmp: 0.02, twist: 0.38, outOffset: 0.002 },
  ];
  const veinHalfW = [0.011, 0.013, 0.012, 0.01, 0.007, 0.003];
  const veinHalfT = [0.01, 0.012, 0.011, 0.009, 0.006, 0.003];
  for (let k = 0; k < 3; k++) {
    const baseAng = (k / 3) * TAU;
    const pts: (readonly [number, number, number])[] = [];
    for (let r = 0; r < veinRings.length; r++) {
      const vr = veinRings[r];
      const ang = baseAng + vr.twist;
      const flute = 1 + vr.fluteAmp;
      const px = Math.sin(ang) * (vr.rx * flute + vr.outOffset);
      const pz = Math.cos(ang) * (vr.rz * flute + vr.outOffset);
      pts.push([px, vr.y, pz]);
    }
    cryoVeinParts.push(
      bakeLuminousGeo(
        buildRawSweptRib(pts, veinHalfW, veinHalfT),
        [0.72, 0.9, 0.9],
        [0.24, 0.66, 0.88],
      ),
    );
  }
  const spikeGlowCore = mergeSculptedGeos(cryoVeinParts, false);

  return {
    staticMesh: mergeSculptedGeos(staticParts, true),
    cornerRuneGlow: mergeSculptedGeos(cornerGlowParts, false),
    telegraphPlate,
    spikeStatic: mergeSculptedGeos(spikeParts, true),
    spikeGlowCore,
  };
}

// ============================================================================
// 10. Kind 3 Geometry: Eclipse Prism Turret (`eclipse_prism_turret`)
// ============================================================================

interface EclipseTurretGeos {
  staticMesh: THREE.BufferGeometry;
  dishRuneDisk: THREE.BufferGeometry;
  gimbalOuter: THREE.BufferGeometry;
  gimbalInner: THREE.BufferGeometry;
  prismCore: THREE.BufferGeometry;
  prismCollar: THREE.BufferGeometry;
  voidApertureDisk: THREE.BufferGeometry;
  voidPulseRingDisk: THREE.BufferGeometry;
}

function buildEclipseTurretGeos(): EclipseTurretGeos {
  const staticParts: THREE.BufferGeometry[] = [];

  // 1. Stepped Octagonal Obsidian & Burnished-Gold Relay Plinth (`minY = 0.000..1.42m`)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.06 },
        { y: 0.16, rx: 1.03 },
        { y: 0.26, rx: 0.92 },
      ],
      8,
      { angleOffset: Math.PI * 0.125 },
    ),
    TONE.obsidianSlate,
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
  // Burnished-gold plinth collar ring
  placeTonePart(
    staticParts,
    buildRawFacetedRing(0.94, 0.036, 6, 8, 1.25),
    TONE.burnishedGold,
    0,
    0.25,
    0,
    0,
    Math.PI * 0.125,
    0,
  );

  // Tapered obsidian relay column (`y = 0.24..1.22m`)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 0.24, rx: 0.72 },
        { y: 0.56, rx: 0.54 },
        { y: 0.92, rx: 0.44 },
        { y: 1.18, rx: 0.56 },
        { y: 1.24, rx: 0.66 },
      ],
      8,
      { angleOffset: Math.PI * 0.125 },
    ),
    TONE.obsidianDark,
  );

  // 4 Swept Obsidian-and-Gold Arc Buttresses (`y = 0.000..1.38m`, outer reach 1.15m -> width 2.30m)
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * TAU + Math.PI * 0.25;
    const sa = Math.sin(a);
    const ca = Math.cos(a);

    // Grounded angled buttress foot pad (`minY = 0.000`)
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.28, 0.24, 0.34, 0.032, { topTaperX: 0.8, topTaperZ: 0.72 }),
      TONE.obsidianFacet,
      sa * 1.0,
      0,
      ca * 1.0,
      0,
      a,
      0,
      1,
      1,
      1,
      true,
    );

    // Swept obsidian buttress arc rising from foot pad to support the scalloped relay dish
    const arcPts: readonly (readonly [number, number, number])[] = [
      [sa * 1.02, 0.14, ca * 1.02],
      [sa * 0.92, 0.52, ca * 0.92],
      [sa * 0.76, 0.92, ca * 0.76],
      [sa * 0.74, 1.24, ca * 0.74],
      [sa * 0.84, 1.4, ca * 0.84],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(arcPts, [0.1, 0.092, 0.082, 0.086, 0.068], [0.11, 0.095, 0.085, 0.088, 0.062]),
      TONE.obsidianFacet,
    );

    // Proud burnished-gold spine trim hugging the outer face of each buttress
    const trimPts: readonly (readonly [number, number, number])[] = [
      [sa * 1.08, 0.18, ca * 1.08],
      [sa * 0.99, 0.54, ca * 0.99],
      [sa * 0.83, 0.94, ca * 0.83],
      [sa * 0.81, 1.25, ca * 0.81],
      [sa * 0.89, 1.42, ca * 0.89],
    ];
    placeTonePart(
      staticParts,
      buildRawSweptRib(trimPts, [0.038, 0.036, 0.032, 0.034, 0.026], [0.032, 0.03, 0.028, 0.028, 0.022]),
      TONE.burnishedGold,
    );
  }

  // Scalloped Gilt Relay Dish (`y = 1.22..1.44m`)
  placeTonePart(
    staticParts,
    buildRawTurnedLoft(
      [
        { y: 1.22, rx: 0.56 },
        { y: 1.32, rx: 0.76 },
        { y: 1.38, rx: 0.8 },
      ],
      8,
      { angleOffset: Math.PI * 0.125 },
    ),
    TONE.obsidianSlate,
  );
  placeTonePart(
    staticParts,
    buildRawHollowRing(0.68, 0.84, 0.12, 8, {
      topOuterR: 0.88,
      topInnerR: 0.74,
      bevelY: 0.026,
      bevelR: 0.02,
      angleOffset: Math.PI * 0.125,
    }),
    TONE.burnishedGold,
    0,
    1.32,
    0,
  );
  // 8 scalloped pointed gilt dish petals around the upper rim
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * TAU;
    placeTonePart(
      staticParts,
      buildRawChamferedBeam(0.14, 0.18, 0.055, 0.014, { topTaperX: 0.28, topOffsetZ: 0.08 }),
      TONE.burnishedGoldDark,
      Math.sin(a) * 0.81,
      1.34,
      Math.cos(a) * 0.81,
      0,
      a,
      0,
    );
  }

  // Glowing Lavender-Gold Circuit Rune Dish Disk (`ECLIPSE_DISH_RUNE_FRAG`, seated at y = 1.39m)
  const dishRuneDisk = buildUvDiskGeo(0.71, 0.71, 24, 3);
  transformGeo(dishRuneDisk, 0, 1.39, 0);
  ensureNonIndexedValid(dishRuneDisk);

  // 2. Outer Beveled Eclipse Gimbal Ring (`rOuter = 0.78m`, cross-section half-width `0.044m` -> inner edge 0.736m)
  // Oriented in XY plane (aperture facing +Z when rotation = 0!)
  const outerParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    outerParts,
    buildRawFacetedRing(0.78, 0.044, 6, 32, 1.3),
    TONE.burnishedGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // Dark obsidian outer armor collar flanking the gold ring
  placeTonePart(
    outerParts,
    buildRawFacetedRing(0.81, 0.028, 6, 32, 0.9),
    TONE.obsidianFacet,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 4 cardinal pointed eclipse finials (top finial reaches localY = +1.08m -> world y = 3.78m, minY >= 1.62m > 1.52m dish petals!)
  const finialAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  for (let f = 0; f < 4; f++) {
    const ang = finialAngles[f];
    const fx = Math.sin(ang) * 0.84;
    const fy = Math.cos(ang) * 0.84;
    const len = f === 0 ? 0.24 : 0.16; // taller crown crest on top!
    placeTonePart(
      outerParts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.056, rz: 0.042 },
          { y: len * 0.45, rx: 0.044, rz: 0.032 },
          { y: len, rx: 0.004, rz: 0.004 },
        ],
        4,
        { angleOffset: Math.PI * 0.25 },
      ),
      f % 2 === 0 ? TONE.burnishedGold : TONE.obsidianFacet,
      fx,
      fy,
      0,
      0,
      0,
      -ang,
    );
  }

  // 3. Inner Beveled Eclipse Gimbal Ring (`rInner = 0.55m`, cross-section half-width `0.036m` -> outer edge 0.586m)
  // Radial clearance between outer inner edge (0.736m) and inner outer edge (0.586m) = 0.150m (>= 0.14m!)
  const innerParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    innerParts,
    buildRawFacetedRing(0.55, 0.036, 6, 28, 1.25),
    TONE.obsidianFacet,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  placeTonePart(
    innerParts,
    buildRawFacetedRing(0.575, 0.02, 6, 28, 1.1),
    TONE.burnishedGold,
    0,
    0,
    0,
    Math.PI * 0.5,
    0,
    0,
  );
  // 4 inner calibration prong brackets pointing gently inward (staying >= 0.42m from center, well clear of prism!)
  for (let c = 0; c < 4; c++) {
    const ang = (c / 4) * TAU + Math.PI * 0.25;
    placeTonePart(
      innerParts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.034, rz: 0.026 },
          { y: 0.095, rx: 0.006, rz: 0.006 },
        ],
        4,
      ),
      TONE.burnishedGold,
      Math.sin(ang) * 0.52,
      Math.cos(ang) * 0.52,
      0,
      0,
      0,
      -ang + Math.PI,
    );
  }

  // 4. Levitating Elongated 8-Faceted Amethyst Prism Crystal & Equatorial Gold Collar
  const prismCore = bakeLuminousGeo(
    buildRawBipyramid(0.19, 0.19, 0.42, 0.42, 8),
    [0.88, 0.62, 0.9],
    [0.48, 0.22, 0.86],
  );
  const collarParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    collarParts,
    buildRawFacetedRing(0.24, 0.018, 6, 16, 1.2),
    TONE.burnishedGold,
  );

  // 5. Void Beam Aperture & Expanding Pulse Ring Disks (XY plane facing +Z!)
  const voidApertureDisk = buildUvDiskGeo(0.46, 0.46, 28, 3);
  transformGeo(voidApertureDisk, 0, 0, 0, Math.PI * 0.5, 0, 0);
  ensureNonIndexedValid(voidApertureDisk);

  const voidPulseRingDisk = buildUvDiskGeo(0.58, 0.58, 28, 3);
  transformGeo(voidPulseRingDisk, 0, 0, 0, Math.PI * 0.5, 0, 0);
  ensureNonIndexedValid(voidPulseRingDisk);

  return {
    staticMesh: mergeSculptedGeos(staticParts, true),
    dishRuneDisk,
    gimbalOuter: mergeSculptedGeos(outerParts, true),
    gimbalInner: mergeSculptedGeos(innerParts, true),
    prismCore,
    prismCollar: mergeSculptedGeos(collarParts, true),
    voidApertureDisk,
    voidPulseRingDisk,
  };
}

// ============================================================================
// 11. Shared Geometry Container & Pre-Allocated Trap Slot Structures
// ============================================================================

interface SharedTrapsGeos {
  pendulum: PendulumArchGeos;
  ember: EmberBrazierGeos;
  frost: FrostPortcullisGeos;
  eclipse: EclipseTurretGeos;
}

function buildAllSharedTrapsGeos(): SharedTrapsGeos {
  return {
    pendulum: buildPendulumArchGeos(),
    ember: buildEmberBrazierGeos(),
    frost: buildFrostPortcullisGeos(),
    eclipse: buildEclipseTurretGeos(),
  };
}

interface TrapSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  explicitArmed: number;
  armedFactor: number;
  needsArmedSnap: boolean;
  hasExplicitPhase: boolean;
  explicitPhase: number;
  cyclePhase: number;

  root: THREE.Group;
  kindRoots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  // Kind 0: Swinging Pendulum Arch
  pendulumPivot: THREE.Group;
  pendulumTrailPivot: THREE.Group;
  pendulumRuneMat: THREE.MeshBasicMaterial;
  pendulumTrailMat: THREE.ShaderMaterial;

  // Kind 1: Ember Brazier Jet
  ventPetalPivots: THREE.Group[];
  flamePlumePivot: THREE.Group;
  emberSparks: THREE.Mesh[];
  emberThroatMat: THREE.ShaderMaterial;
  emberPlumeOuterMat: THREE.ShaderMaterial;
  emberPlumeCoreMat: THREE.ShaderMaterial;
  emberSparkMat: THREE.MeshBasicMaterial;

  // Kind 2: Frost Spike Portcullis
  spikeClusterPivot: THREE.Group;
  spikePivots: THREE.Group[];
  frostTelegraphMat: THREE.ShaderMaterial;
  frostCornerGlowMat: THREE.MeshBasicMaterial;
  frostSpikeGlowMat: THREE.MeshBasicMaterial;

  // Kind 3: Eclipse Prism Turret
  gimbalOuterPivot: THREE.Group;
  gimbalInnerPivot: THREE.Group;
  prismCorePivot: THREE.Group;
  voidBeamPivot: THREE.Group;
  voidApertureMesh: THREE.Mesh;
  voidRingPrimaryMesh: THREE.Mesh;
  voidRingSecondaryMesh: THREE.Mesh;
  eclipseDishRuneMat: THREE.ShaderMaterial;
  eclipsePrismMat: THREE.MeshBasicMaterial;
  eclipseApertureMat: THREE.ShaderMaterial;
  eclipseRingPrimaryMat: THREE.ShaderMaterial;
  eclipseRingSecondaryMat: THREE.ShaderMaterial;
}

// ============================================================================
// 12. DungeonTrapsView Pooled Renderer Class
// ============================================================================

export class DungeonTrapsView {
  readonly group: THREE.Group;
  readonly maxTraps: number;

  private readonly sharedGeos: SharedTrapsGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: TrapSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | DungeonTrapsViewOptions,
    opts?: DungeonTrapsViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: DungeonTrapsViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as DungeonTrapsViewOptions;
    }

    const rawMax = resolvedOpts?.maxTraps;
    this.maxTraps =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.floor(rawMax), 0, 64)
        : DUNGEON_TRAPS_DEFAULT_POOL_SIZE;

    this.group = new THREE.Group();
    this.group.name = 'DungeonTrapsView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedTrapsGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxTraps);
    for (let i = 0; i < this.maxTraps; i++) {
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
    const { pendulum: p, ember: e, frost: f, eclipse: c } = this.sharedGeos;

    this.trackGeo(p.staticMesh);
    this.trackGeo(p.pendulumStatic);
    this.trackGeo(p.pendulumRuneEdge);
    this.trackGeo(p.pendulumTrail);

    this.trackGeo(e.staticMesh);
    this.trackGeo(e.ventPetal);
    this.trackGeo(e.throatDisk);
    this.trackGeo(e.flameOuter);
    this.trackGeo(e.flameCore);
    this.trackGeo(e.emberSpark);

    this.trackGeo(f.staticMesh);
    this.trackGeo(f.cornerRuneGlow);
    this.trackGeo(f.telegraphPlate);
    this.trackGeo(f.spikeStatic);
    this.trackGeo(f.spikeGlowCore);

    this.trackGeo(c.staticMesh);
    this.trackGeo(c.dishRuneDisk);
    this.trackGeo(c.gimbalOuter);
    this.trackGeo(c.gimbalInner);
    this.trackGeo(c.prismCore);
    this.trackGeo(c.prismCollar);
    this.trackGeo(c.voidApertureDisk);
    this.trackGeo(c.voidPulseRingDisk);
  }

  private createSlot(index: number): TrapSlot {
    const { pendulum: pg, ember: eg, frost: fg, eclipse: cg } = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `dungeonTrapSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Swinging Pendulum Arch (`swinging_pendulum_arch`)
    // ------------------------------------------------------------------------
    const pendulumRoot = new THREE.Group();
    pendulumRoot.name = 'swinging_pendulum_arch';
    pendulumRoot.visible = false;

    const pendStaticMesh = new THREE.Mesh(pg.staticMesh, this.sharedStaticMat);
    pendStaticMesh.name = 'pendulumArchStatic';
    pendStaticMesh.frustumCulled = false;
    pendulumRoot.add(pendStaticMesh);

    const pendulumPivot = new THREE.Group();
    pendulumPivot.name = 'pendulumPivot';
    pendulumPivot.position.set(0, 3.46, 0);

    const pendBladeMesh = new THREE.Mesh(pg.pendulumStatic, this.sharedStaticMat);
    pendBladeMesh.name = 'pendulumGuillotineBody';
    pendBladeMesh.frustumCulled = false;

    const pendulumRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.56, 0.62, 0.2),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const pendRuneMesh = new THREE.Mesh(pg.pendulumRuneEdge, pendulumRuneMat);
    pendRuneMesh.name = 'pendulumBladeRuneEdge';
    pendRuneMesh.frustumCulled = false;
    pendulumPivot.add(pendBladeMesh, pendRuneMesh);

    const pendulumTrailPivot = new THREE.Group();
    pendulumTrailPivot.name = 'pendulumTrailPivot';
    pendulumTrailPivot.position.set(0, 3.46, 0);

    const pendulumTrailMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: PENDULUM_TRAIL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uMaxU: { value: 1 },
          uCoreDark: { value: new THREE.Color(0.24, 0.04, 0.03) },
          uRimBright: { value: new THREE.Color(PENDULUM_MAX_HDR, 0.88, 0.24) },
        },
      }),
    );
    const pendTrailMesh = new THREE.Mesh(pg.pendulumTrail, pendulumTrailMat);
    pendTrailMesh.name = 'pendulumMotionTrail';
    pendTrailMesh.renderOrder = 3;
    pendTrailMesh.frustumCulled = false;
    pendulumTrailPivot.add(pendTrailMesh);

    pendulumRoot.add(pendulumPivot, pendulumTrailPivot);
    root.add(pendulumRoot);

    // ------------------------------------------------------------------------
    // Kind 1: Ember Brazier Jet (`ember_brazier_jet`)
    // ------------------------------------------------------------------------
    const emberRoot = new THREE.Group();
    emberRoot.name = 'ember_brazier_jet';
    emberRoot.visible = false;

    const emberStaticMesh = new THREE.Mesh(eg.staticMesh, this.sharedStaticMat);
    emberStaticMesh.name = 'emberBrazierStatic';
    emberStaticMesh.frustumCulled = false;
    emberRoot.add(emberStaticMesh);

    const emberThroatMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: EMBER_THROAT_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uHeat: { value: 0.35 },
          uMagmaDeep: { value: new THREE.Color(1.42, 0.28, 0.06) },
          uMagmaHot: { value: new THREE.Color(EMBER_THROAT_HDR, 0.98, 0.24) },
        },
      }),
    );
    const emberThroatMesh = new THREE.Mesh(eg.throatDisk, emberThroatMat);
    emberThroatMesh.name = 'emberMagmaThroat';
    emberThroatMesh.renderOrder = 2;
    emberThroatMesh.frustumCulled = false;
    emberRoot.add(emberThroatMesh);

    // 4 Articulated Armored Vent Petals hinged around the nozzle lip (r = 0.56m, y = 0.88m)
    const ventPetalPivots: THREE.Group[] = [];
    for (let p = 0; p < EMBER_PETAL_COUNT; p++) {
      const a = (p / EMBER_PETAL_COUNT) * TAU + Math.PI * 0.25;
      const pivot = new THREE.Group();
      pivot.name = `ventPetalPivot_${p}`;
      pivot.position.set(Math.sin(a) * 0.56, 0.88, Math.cos(a) * 0.56);
      pivot.rotation.set(0.18, a, 0, 'YXZ');

      const petalMesh = new THREE.Mesh(eg.ventPetal, this.sharedStaticMat);
      petalMesh.name = `emberVentPetal_${p}`;
      petalMesh.frustumCulled = false;
      pivot.add(petalMesh);
      emberRoot.add(pivot);
      ventPetalPivots.push(pivot);
    }

    // Flame Plume Column & Rising Ember Sparks (`flamePlumePivot` at y = 0.72m)
    const flamePlumePivot = new THREE.Group();
    flamePlumePivot.name = 'flamePlumePivot';
    flamePlumePivot.position.set(0, 0.72, 0);

    const emberPlumeOuterMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: EMBER_JET_PLUME_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uErupt: { value: 0 },
          uIsCore: { value: 0 },
          uFlameDeep: { value: new THREE.Color(1.42, 0.22, 0.04) },
          uFlameBright: { value: new THREE.Color(EMBER_MAX_HDR, 0.76, 0.14) },
        },
      }),
    );
    const plumeOuterMesh = new THREE.Mesh(eg.flameOuter, emberPlumeOuterMat);
    plumeOuterMesh.name = 'emberFlamePlumeOuter';
    plumeOuterMesh.renderOrder = 3;
    plumeOuterMesh.frustumCulled = false;

    const emberPlumeCoreMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: EMBER_JET_PLUME_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uErupt: { value: 0 },
          uIsCore: { value: 1 },
          uFlameDeep: { value: new THREE.Color(1.54, 0.42, 0.08) },
          uFlameBright: { value: new THREE.Color(EMBER_MAX_HDR, 1.08, 0.22) },
        },
      }),
    );
    const plumeCoreMesh = new THREE.Mesh(eg.flameCore, emberPlumeCoreMat);
    plumeCoreMesh.name = 'emberFlamePlumeCore';
    plumeCoreMesh.renderOrder = 4;
    plumeCoreMesh.frustumCulled = false;

    flamePlumePivot.add(plumeOuterMesh, plumeCoreMesh);
    emberRoot.add(flamePlumePivot);

    const emberSparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.66, 0.96, 0.26),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const emberSparks: THREE.Mesh[] = [];
    for (let s = 0; s < EMBER_SPARK_COUNT; s++) {
      const spark = new THREE.Mesh(eg.emberSpark, emberSparkMat);
      spark.name = `emberSpark_${s}`;
      spark.frustumCulled = false;
      emberRoot.add(spark);
      emberSparks.push(spark);
    }
    root.add(emberRoot);

    // ------------------------------------------------------------------------
    // Kind 2: Frost Spike Portcullis (`frost_spike_portcullis`)
    // ------------------------------------------------------------------------
    const frostRoot = new THREE.Group();
    frostRoot.name = 'frost_spike_portcullis';
    frostRoot.visible = false;

    const frostStaticMesh = new THREE.Mesh(fg.staticMesh, this.sharedStaticMat);
    frostStaticMesh.name = 'frostPortcullisStatic';
    frostStaticMesh.frustumCulled = false;
    frostRoot.add(frostStaticMesh);

    const frostCornerGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.54, 1.38, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const frostCornerMesh = new THREE.Mesh(fg.cornerRuneGlow, frostCornerGlowMat);
    frostCornerMesh.name = 'frostCornerRuneGlow';
    frostCornerMesh.frustumCulled = false;
    frostRoot.add(frostCornerMesh);

    const frostTelegraphMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: FROST_TELEGRAPH_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uCharge: { value: 0.3 },
          uFrostDeep: { value: new THREE.Color(0.24, 0.96, 1.48) },
          uFrostBright: { value: new THREE.Color(0.76, 1.54, FROST_MAX_HDR) },
        },
      }),
    );
    const frostTelegraphMesh = new THREE.Mesh(fg.telegraphPlate, frostTelegraphMat);
    frostTelegraphMesh.name = 'frostTelegraphLattice';
    frostTelegraphMesh.renderOrder = 2;
    frostTelegraphMesh.frustumCulled = false;
    frostRoot.add(frostTelegraphMesh);

    const frostSpikeGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.58, 1.44, FROST_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const spikeClusterPivot = new THREE.Group();
    spikeClusterPivot.name = 'spikeClusterPivot';

    const spikePivots: THREE.Group[] = [];
    for (let i = 0; i < FROST_SPIKE_COUNT; i++) {
      const gx = FROST_GRID_OFFSETS[i % 3];
      const gz = FROST_GRID_OFFSETS[Math.floor(i / 3)];
      const spPivot = new THREE.Group();
      spPivot.name = `spikePivot_${i}`;
      spPivot.position.set(gx, 0.05, gz);
      spPivot.scale.set(1, 0.14, 1);

      const spBody = new THREE.Mesh(fg.spikeStatic, this.sharedStaticMat);
      spBody.name = `frostSpikeBody_${i}`;
      spBody.frustumCulled = false;
      const spCore = new THREE.Mesh(fg.spikeGlowCore, frostSpikeGlowMat);
      spCore.name = `frostSpikeGlow_${i}`;
      spCore.frustumCulled = false;
      spPivot.add(spBody, spCore);

      spikeClusterPivot.add(spPivot);
      spikePivots.push(spPivot);
    }
    frostRoot.add(spikeClusterPivot);
    root.add(frostRoot);

    // ------------------------------------------------------------------------
    // Kind 3: Eclipse Prism Turret (`eclipse_prism_turret`)
    // ------------------------------------------------------------------------
    const eclipseRoot = new THREE.Group();
    eclipseRoot.name = 'eclipse_prism_turret';
    eclipseRoot.visible = false;

    const eclipseStaticMesh = new THREE.Mesh(cg.staticMesh, this.sharedStaticMat);
    eclipseStaticMesh.name = 'eclipseTurretStatic';
    eclipseStaticMesh.frustumCulled = false;
    eclipseRoot.add(eclipseStaticMesh);

    const eclipseDishRuneMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: ECLIPSE_DISH_RUNE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uCharge: { value: 0.45 },
          uVoidViolet: { value: new THREE.Color(1.18, 0.52, ECLIPSE_MAX_HDR) },
          uEclipseGold: { value: new THREE.Color(ECLIPSE_MAX_HDR, 1.34, 0.46) },
        },
      }),
    );
    const eclipseDishMesh = new THREE.Mesh(cg.dishRuneDisk, eclipseDishRuneMat);
    eclipseDishMesh.name = 'eclipseDishRuneCircuit';
    eclipseDishMesh.renderOrder = 2;
    eclipseDishMesh.frustumCulled = false;
    eclipseRoot.add(eclipseDishMesh);

    const gimbalOuterPivot = new THREE.Group();
    gimbalOuterPivot.name = 'gimbalOuterPivot';
    gimbalOuterPivot.position.set(0, ECLIPSE_GIMBAL_PIVOT_Y, 0);
    const gOuterMesh = new THREE.Mesh(cg.gimbalOuter, this.sharedStaticMat);
    gOuterMesh.name = 'eclipseGimbalOuter';
    gOuterMesh.frustumCulled = false;
    gimbalOuterPivot.add(gOuterMesh);

    const gimbalInnerPivot = new THREE.Group();
    gimbalInnerPivot.name = 'gimbalInnerPivot';
    gimbalInnerPivot.position.set(0, ECLIPSE_GIMBAL_PIVOT_Y, 0);
    const gInnerMesh = new THREE.Mesh(cg.gimbalInner, this.sharedStaticMat);
    gInnerMesh.name = 'eclipseGimbalInner';
    gInnerMesh.frustumCulled = false;
    gimbalInnerPivot.add(gInnerMesh);

    const eclipsePrismMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.42, 0.72, ECLIPSE_MAX_HDR),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const prismCorePivot = new THREE.Group();
    prismCorePivot.name = 'prismCorePivot';
    prismCorePivot.position.set(0, ECLIPSE_GIMBAL_PIVOT_Y, 0);
    const prismMesh = new THREE.Mesh(cg.prismCore, eclipsePrismMat);
    prismMesh.name = 'eclipseAmethystPrism';
    prismMesh.frustumCulled = false;
    const prismCollarMesh = new THREE.Mesh(cg.prismCollar, this.sharedStaticMat);
    prismCollarMesh.name = 'eclipsePrismCollar';
    prismCollarMesh.frustumCulled = false;
    prismCorePivot.add(prismMesh, prismCollarMesh);

    const voidBeamPivot = new THREE.Group();
    voidBeamPivot.name = 'voidBeamPivot';
    voidBeamPivot.position.set(0, ECLIPSE_GIMBAL_PIVOT_Y, 0);

    const eclipseApertureMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: ECLIPSE_VOID_RING_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uPulse: { value: 0 },
          uApertureMode: { value: 1 },
          uVoidRim: { value: new THREE.Color(1.22, 0.28, ECLIPSE_MAX_HDR) },
          uGoldEdge: { value: new THREE.Color(ECLIPSE_MAX_HDR, 1.24, 0.34) },
        },
      }),
    );
    const voidApertureMesh = new THREE.Mesh(cg.voidApertureDisk, eclipseApertureMat);
    voidApertureMesh.name = 'eclipseVoidAperture';
    voidApertureMesh.position.set(0, 0, 0.58);
    voidApertureMesh.renderOrder = 3;
    voidApertureMesh.frustumCulled = false;

    const eclipseRingPrimaryMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: ECLIPSE_VOID_RING_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uPulse: { value: 0 },
          uApertureMode: { value: 0 },
          uVoidRim: { value: new THREE.Color(1.28, 0.32, ECLIPSE_MAX_HDR) },
          uGoldEdge: { value: new THREE.Color(ECLIPSE_MAX_HDR, 1.28, 0.36) },
        },
      }),
    );
    const voidRingPrimaryMesh = new THREE.Mesh(cg.voidPulseRingDisk, eclipseRingPrimaryMat);
    voidRingPrimaryMesh.name = 'eclipseVoidRingPrimary';
    voidRingPrimaryMesh.position.set(0, 0, 0.62);
    voidRingPrimaryMesh.renderOrder = 4;
    voidRingPrimaryMesh.frustumCulled = false;

    const eclipseRingSecondaryMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: TRAP_UV_VERT,
        fragmentShader: ECLIPSE_VOID_RING_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uPulse: { value: 0 },
          uApertureMode: { value: 0 },
          uVoidRim: { value: new THREE.Color(1.12, 0.24, ECLIPSE_MAX_HDR) },
          uGoldEdge: { value: new THREE.Color(1.66, 1.16, 0.32) },
        },
      }),
    );
    const voidRingSecondaryMesh = new THREE.Mesh(cg.voidPulseRingDisk, eclipseRingSecondaryMat);
    voidRingSecondaryMesh.name = 'eclipseVoidRingSecondary';
    voidRingSecondaryMesh.position.set(0, 0, 0.56);
    voidRingSecondaryMesh.renderOrder = 4;
    voidRingSecondaryMesh.frustumCulled = false;

    voidBeamPivot.add(voidApertureMesh, voidRingPrimaryMesh, voidRingSecondaryMesh);
    eclipseRoot.add(gimbalOuterPivot, gimbalInnerPivot, prismCorePivot, voidBeamPivot);
    root.add(eclipseRoot);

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
      explicitArmed: 0,
      armedFactor: 0,
      needsArmedSnap: false,
      hasExplicitPhase: false,
      explicitPhase: 0,
      cyclePhase: 0,
      root,
      kindRoots: [pendulumRoot, emberRoot, frostRoot, eclipseRoot],
      pendulumPivot,
      pendulumTrailPivot,
      pendulumRuneMat,
      pendulumTrailMat,
      ventPetalPivots,
      flamePlumePivot,
      emberSparks,
      emberThroatMat,
      emberPlumeOuterMat,
      emberPlumeCoreMat,
      emberSparkMat,
      spikeClusterPivot,
      spikePivots,
      frostTelegraphMat,
      frostCornerGlowMat,
      frostSpikeGlowMat,
      gimbalOuterPivot,
      gimbalInnerPivot,
      prismCorePivot,
      voidBeamPivot,
      voidApertureMesh,
      voidRingPrimaryMesh,
      voidRingSecondaryMesh,
      eclipseDishRuneMat,
      eclipsePrismMat,
      eclipseApertureMat,
      eclipseRingPrimaryMat,
      eclipseRingSecondaryMat,
    };
  }

  private computeTargetArmed(
    slot: TrapSlot,
    hasPlayerPos: boolean,
    px: number,
    hasPy: boolean,
    py: number,
    pz: number,
  ): number {
    let prox = 0;
    if (hasPlayerPos) {
      const dx = px - slot.x;
      const dy = hasPy ? py - slot.y : 0;
      const dz = pz - slot.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < DUNGEON_TRAPS_PROXIMITY_RADIUS) {
        prox = smoothstep(DUNGEON_TRAPS_PROXIMITY_RADIUS, 1.5, dist);
      }
    }
    return clamp(Math.max(slot.explicitArmed, prox), 0, 1);
  }

  private bindSlot(slot: TrapSlot, entry: DungeonTrapEntry, kindIdx: number): void {
    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : 1.0;
    const safeArmed =
      typeof entry.armed === 'number' && Number.isFinite(entry.armed)
        ? clamp(entry.armed, 0, 1)
        : 0;
    const hasExplicitPhase =
      typeof entry.cyclePhase === 'number' && Number.isFinite(entry.cyclePhase);
    const safeExplicitPhase = hasExplicitPhase ? normalizeCyclePhase(entry.cyclePhase!) : 0;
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
    slot.explicitArmed = safeArmed;
    slot.hasExplicitPhase = hasExplicitPhase;
    slot.explicitPhase = safeExplicitPhase;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = k === kindIdx;
    }

    if (changedKindOrId) {
      const basePhase = safeSeed * TAU;
      slot.armedFactor = safeArmed;
      slot.needsArmedSnap = true;
      slot.cyclePhase = hasExplicitPhase ? safeExplicitPhase : safeSeed;

      slot.emberThroatMat.uniforms.uPhase.value = basePhase;
      slot.emberPlumeOuterMat.uniforms.uPhase.value = basePhase;
      slot.emberPlumeCoreMat.uniforms.uPhase.value = basePhase * 1.17;
      slot.frostTelegraphMat.uniforms.uPhase.value = basePhase;
      slot.eclipseDishRuneMat.uniforms.uPhase.value = basePhase;
      slot.eclipseApertureMat.uniforms.uPhase.value = basePhase;
      slot.eclipseRingPrimaryMat.uniforms.uPhase.value = basePhase;
      slot.eclipseRingSecondaryMat.uniforms.uPhase.value = basePhase + 1.4;
    } else if (hasExplicitPhase) {
      slot.cyclePhase = safeExplicitPhase;
    }
  }

  private resetSlot(slot: TrapSlot): void {
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.explicitArmed = 0;
    slot.armedFactor = 0;
    slot.needsArmedSnap = false;
    slot.hasExplicitPhase = false;
    slot.explicitPhase = 0;
    slot.cyclePhase = 0;
    slot.root.visible = false;
    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = false;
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

  setTrap(entry: DungeonTrapEntry): boolean {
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
    slot.armedFactor = slot.explicitArmed;
    slot.needsArmedSnap = false;
    this.rebuildActiveIds();
    this.animateSlot(slot, this.lastTime);
    return true;
  }

  removeTrap(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncTraps(
    entries: readonly DungeonTrapEntry[],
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

    const smoothK = safeDt > 0 ? 1 - Math.exp(-safeDt * 6.0) : 1;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      const targetArmed = this.computeTargetArmed(
        slot,
        hasPlayerPos,
        safePx,
        hasPy,
        safePy,
        safePz,
      );
      if (slot.needsArmedSnap || safeDt === 0) {
        slot.armedFactor = targetArmed;
        slot.needsArmedSnap = false;
      } else {
        slot.armedFactor = clamp(lerp(slot.armedFactor, targetArmed, smoothK), 0, 1);
      }

      if (slot.hasExplicitPhase) {
        slot.cyclePhase = slot.explicitPhase;
      } else if (safeDt > 0 && slot.kindIdx >= 0 && slot.kindIdx < 4) {
        const cycleSec = KIND_CYCLE_SECONDS[slot.kindIdx];
        const speedMult = lerp(0.82, 1.38, slot.armedFactor);
        slot.cyclePhase = (slot.cyclePhase + (safeDt / cycleSec) * speedMult) % 1.0;
      }

      this.animateSlot(slot, safeTime);
    }
  }

  private animateSlot(slot: TrapSlot, time: number): void {
    const p = slot.cyclePhase;
    const armed = slot.armedFactor;
    const basePhase = slot.seed * TAU;

    if (slot.kindIdx === 0) {
      this.animatePendulumArch(slot, p, armed, time, basePhase);
    } else if (slot.kindIdx === 1) {
      this.animateEmberBrazier(slot, p, armed, time, basePhase);
    } else if (slot.kindIdx === 2) {
      this.animateFrostPortcullis(slot, p, armed, time, basePhase);
    } else if (slot.kindIdx === 3) {
      this.animateEclipseTurret(slot, p, armed, time, basePhase);
    }
  }

  // --------------------------------------------------------------------------
  // Kind 0 Animation: Swinging Pendulum Arch (Weighted Apex Hang -> Center Whip)
  // --------------------------------------------------------------------------
  private animatePendulumArch(
    slot: TrapSlot,
    phase: number,
    armed: number,
    time: number,
    basePhase: number,
  ): void {
    const rawCos = -Math.cos(phase * TAU);
    // Weighted harmonic-snap shaping: pauses briefly at apexes, accelerates rapidly through center!
    const shaped = Math.sign(rawCos) * Math.pow(Math.abs(rawCos), 0.68);
    const theta = clamp(shaped * PENDULUM_MAX_SWING_RAD, -PENDULUM_MAX_SWING_RAD, PENDULUM_MAX_SWING_RAD);

    slot.pendulumPivot.rotation.set(0, 0, theta);

    // Signed velocity proxy (peaks at bottom-center pass p = 0.25 and p = 0.75, zero at apexes)
    const signedVel = Math.sin(phase * TAU);
    const speedNorm = Math.abs(signedVel);
    const dirSign = signedVel >= 0 ? 1 : -1;

    // Trail ribbon streams cleanly behind the trailing crescent horn while staying inside pier inner clearance (`|angle| <= 0.51 rad`)
    const trailIntensity = smoothstep(0.05, 0.42, speedNorm) * lerp(0.78, 1.0, armed);
    const maxAllowedPhi = PENDULUM_TRAIL_PIER_SAFE_ANGLE + dirSign * theta;
    const maxU = clamp((maxAllowedPhi - PENDULUM_TRAIL_PHI_START) / PENDULUM_TRAIL_ARC_SPAN, 0, 1);
    slot.pendulumTrailPivot.visible = trailIntensity > 0.02 && maxU > 0.03;
    slot.pendulumTrailPivot.rotation.set(0, 0, theta);
    slot.pendulumTrailPivot.scale.set(dirSign, 1, 1);

    slot.pendulumTrailMat.uniforms.uTime.value = time;
    slot.pendulumTrailMat.uniforms.uIntensity.value = trailIntensity;
    slot.pendulumTrailMat.uniforms.uMaxU.value = maxU;

    // Crimson-amber blade rune edge flares sharply during kinetic whip (strictly <= 1.75 HDR)
    const pulse = 0.92 + 0.08 * Math.sin(time * 4.0 + basePhase);
    const glow = clamp(lerp(0.62, 0.96, armed) + speedNorm * 0.24, 0.45, 1.0) * pulse;
    setClampedRGB(
      SCRATCH_COLOR,
      PENDULUM_MAX_HDR * glow,
      0.74 * glow,
      0.22 * glow,
      PENDULUM_MAX_HDR,
    );
    slot.pendulumRuneMat.color.copy(SCRATCH_COLOR);
  }

  // --------------------------------------------------------------------------
  // Kind 1 Animation: Ember Brazier Jet (Anticipation -> Eruption -> Recovery)
  // --------------------------------------------------------------------------
  private animateEmberBrazier(
    slot: TrapSlot,
    phase: number,
    armed: number,
    time: number,
    basePhase: number,
  ): void {
    let petalAngle = 0.18;
    let plumeScaleY = 0.04;
    let plumeScaleXZ = 0.45;
    let eruptAlpha = 0.0;
    let throatHeat = 0.34;

    if (phase < 0.3) {
      // Anticipation (`0.00..0.30`): petals flex open (easeInBack), magma surges, low pre-ignition tongue
      const t = phase / 0.3;
      const openEase = clamp(easeInBack(t, 1.25), -0.06, 1.0);
      petalAngle = clamp(lerp(0.18, 0.78, openEase), 0.14, 0.96);
      throatHeat = lerp(0.35, 0.92, easeInQuad(t));
      plumeScaleY = lerp(0.04, 0.22, easeInQuad(t));
      plumeScaleXZ = lerp(0.45, 0.78, t);
      eruptAlpha = smoothstep(0.18, 1.0, t) * 0.52;
    } else if (phase < 0.68) {
      // Explosive Eruption (`0.30..0.68`): petals lock wide open with overshoot, swirling plume roars to y = 3.44m
      const t = (phase - 0.3) / 0.38;
      if (t < 0.24) {
        const snapT = t / 0.24;
        const snap = easeOutBack(snapT, 1.4);
        petalAngle = lerp(0.78, 0.88, clamp(snap, 0, 1.15));
        plumeScaleY = clamp(lerp(0.22, 1.0, snap), 0.2, 1.02);
        plumeScaleXZ = clamp(lerp(0.78, 1.04, snap), 0.72, 1.12);
        eruptAlpha = lerp(0.52, 1.0, easeOutQuad(snapT));
      } else {
        const holdT = (t - 0.24) / 0.76;
        const roar = Math.sin(holdT * TAU * 2.5 + time * 8.0 + basePhase);
        petalAngle = 0.88 + 0.024 * roar;
        plumeScaleY = 0.97 + 0.04 * roar;
        plumeScaleXZ = 1.0 + 0.05 * Math.cos(holdT * TAU * 3.0 + time * 7.0);
        eruptAlpha = 0.96 + 0.04 * roar;
      }
      throatHeat = 1.0;
    } else {
      // Weighted Recovery (`0.68..1.00`): plume collapses into throat, 4 petals close with weighted settle
      const t = (phase - 0.68) / 0.32;
      const closeEase = easeInOutCubic(t);
      const settle = Math.sin(t * Math.PI) * 0.025 * (1 - t);
      petalAngle = clamp(lerp(0.88, 0.18, closeEase) + settle, 0.16, 0.92);
      const collapse = 1 - easeOutQuad(clamp(t * 1.35, 0, 1));
      plumeScaleY = lerp(0.04, 0.96, collapse);
      plumeScaleXZ = lerp(0.45, 0.96, collapse);
      eruptAlpha = collapse * 0.92;
      throatHeat = lerp(1.0, 0.34, closeEase);
    }

    // Apply articulated vent petal rotation around each radial hinge axis
    for (let p = 0; p < EMBER_PETAL_COUNT; p++) {
      const a = (p / EMBER_PETAL_COUNT) * TAU + Math.PI * 0.25;
      slot.ventPetalPivots[p].rotation.set(petalAngle, a, 0, 'YXZ');
    }

    // Update flame plume column scale & shader uniforms
    const activePlume = eruptAlpha > 0.025;
    slot.flamePlumePivot.visible = activePlume;
    slot.flamePlumePivot.scale.set(plumeScaleXZ, plumeScaleY, plumeScaleXZ);
    slot.flamePlumePivot.rotation.set(0, time * 1.85 + basePhase, 0);

    slot.emberThroatMat.uniforms.uTime.value = time;
    slot.emberThroatMat.uniforms.uHeat.value = clamp(throatHeat * lerp(0.84, 1.0, armed), 0, 1);

    slot.emberPlumeOuterMat.uniforms.uTime.value = time;
    slot.emberPlumeOuterMat.uniforms.uErupt.value = clamp(eruptAlpha * lerp(0.86, 1.0, armed), 0, 1);

    slot.emberPlumeCoreMat.uniforms.uTime.value = time;
    slot.emberPlumeCoreMat.uniforms.uErupt.value = clamp(eruptAlpha * lerp(0.86, 1.0, armed), 0, 1);

    // 6 Rising Ember Sparks swirling upward around the erupting column (`y = 0.88..3.42m`)
    const sparkRiseSpan = lerp(0.55, 2.48, clamp(eruptAlpha, 0, 1));
    for (let s = 0; s < EMBER_SPARK_COUNT; s++) {
      const spark = slot.emberSparks[s];
      const frac = s / EMBER_SPARK_COUNT;
      const cyc = (phase * 2.0 + time * 0.32 + frac) % 1.0;
      const ang = frac * TAU + time * 1.9 + cyc * 3.4 + basePhase;
      const rad = lerp(0.24, 0.48, cyc) * lerp(0.75, 1.08, eruptAlpha);
      const yPos = 0.88 + cyc * sparkRiseSpan;
      spark.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      spark.rotation.set(time * 2.2 + s, ang, time * 1.6 + s);
      const sc = Math.max(0.08, Math.sin(cyc * Math.PI) * lerp(0.55, 1.25, eruptAlpha));
      spark.scale.set(sc, sc, sc);
    }

    const sparkGlow = clamp(lerp(0.6, 1.0, Math.max(eruptAlpha, armed * 0.65)), 0.45, 1.0);
    setClampedRGB(
      SCRATCH_COLOR,
      EMBER_MAX_HDR * sparkGlow,
      1.08 * sparkGlow,
      0.3 * sparkGlow,
      EMBER_MAX_HDR,
    );
    slot.emberSparkMat.color.copy(SCRATCH_COLOR);
  }

  // --------------------------------------------------------------------------
  // Kind 2 Animation: Frost Spike Portcullis (Tremor -> Snap -> Weighted Retract)
  // --------------------------------------------------------------------------
  private animateFrostPortcullis(
    slot: TrapSlot,
    phase: number,
    armed: number,
    time: number,
    basePhase: number,
  ): void {
    let charge = 0.3;

    if (phase < 0.32) {
      charge = lerp(0.32, 1.0, easeInQuad(phase / 0.32));
    } else if (phase < 0.62) {
      charge = 1.0;
    } else {
      charge = lerp(1.0, 0.28, easeInOutCubic((phase - 0.62) / 0.38));
    }

    // Animate all 9 glacial-ice spear blades with subtle center-first wave stagger.
    // Every spike base stays strictly inside `y in [0.05m, 0.34m]` -> ZERO vertices ever < 0.000!
    for (let i = 0; i < FROST_SPIKE_COUNT; i++) {
      const spPivot = slot.spikePivots[i];
      const gx = FROST_GRID_OFFSETS[i % 3];
      const gz = FROST_GRID_OFFSETS[Math.floor(i / 3)];
      const stagger = FROST_SPIKE_STAGGER[i];
      const sp = ((phase - stagger) % 1 + 1) % 1;

      let posY = 0.05;
      let scaleY = 0.14;
      let quiverX = 0;
      let quiverZ = 0;

      if (sp < 0.32) {
        // Anticipation (`0.00..0.32`): tips emerge ~0.16..0.24m above the 0.34m grate with crisp high-freq tremor
        const t = sp / 0.32;
        const emerge = smoothstep(0.02, 0.88, t);
        const tremor = Math.sin(time * 42.0 + i * 2.1 + basePhase) * smoothstep(0.2, 1.0, t);
        posY = lerp(0.05, 0.16, emerge);
        scaleY = lerp(0.14, 0.26, emerge) + tremor * 0.016;
        quiverX = tremor * 0.012;
        quiverZ = Math.cos(time * 38.0 + i * 1.7) * smoothstep(0.2, 1.0, t) * 0.012;
      } else if (sp < 0.62) {
        // Explosive Snap (`0.32..0.62`): easeOutBack overshoot to full height `y ≈ 2.22..2.25m`!
        const t = (sp - 0.32) / 0.3;
        if (t < 0.34) {
          const snapT = t / 0.34;
          const snap = easeOutBack(snapT, 1.5);
          posY = clamp(lerp(0.16, 0.34, snap), 0.14, 0.36);
          scaleY = clamp(lerp(0.26, 1.0, snap), 0.24, 1.02);
        } else {
          posY = 0.34;
          scaleY = 1.0;
        }
      } else if (sp < 0.85) {
        // Weighted Recovery (`0.62..0.85`): smoothly retract back into iron collars (`y >= 0.05m`)
        const t = (sp - 0.62) / 0.23;
        const retract = easeInOutCubic(t);
        posY = lerp(0.34, 0.05, retract);
        scaleY = lerp(1.0, 0.14, retract);
      } else {
        // Latched Retracted Rest (`0.85..1.00`): cleanly tucked inside the 0.34m iron collars
        posY = 0.05;
        scaleY = 0.14;
      }

      // Hard grounding floor invariant: spike base NEVER below 0.05m!
      spPivot.position.set(gx, Math.max(0.05, posY), gz);
      spPivot.scale.set(1, Math.max(0.12, scaleY), 1);
      spPivot.rotation.set(quiverX, i * 0.52, quiverZ);
    }

    const frostGlow = clamp(lerp(0.62, 1.0, Math.max(charge, armed * 0.7)), 0.45, 1.0);
    slot.frostTelegraphMat.uniforms.uTime.value = time;
    slot.frostTelegraphMat.uniforms.uCharge.value = clamp(charge * lerp(0.84, 1.0, armed), 0, 1);

    setClampedRGB(
      SCRATCH_COLOR,
      0.56 * frostGlow,
      1.42 * frostGlow,
      FROST_MAX_HDR * frostGlow,
      FROST_MAX_HDR,
    );
    slot.frostCornerGlowMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(
      SCRATCH_COLOR,
      0.64 * frostGlow,
      1.5 * frostGlow,
      FROST_MAX_HDR * frostGlow,
      FROST_MAX_HDR,
    );
    slot.frostSpikeGlowMat.color.copy(SCRATCH_COLOR);
  }

  // --------------------------------------------------------------------------
  // Kind 3 Animation: Eclipse Prism Turret (Align -> Void Discharge -> Recover)
  // --------------------------------------------------------------------------
  private animateEclipseTurret(
    slot: TrapSlot,
    phase: number,
    armed: number,
    time: number,
    basePhase: number,
  ): void {
    let outerRotX = 0;
    let outerRotY = 0;
    let outerRotZ = 0;
    let innerRotX = 0;
    let innerRotY = 0;
    let innerRotZ = 0;

    let prismBobY = 0;
    let prismRecoilZ = 0;
    let prismSpinY = time * 1.4 + basePhase;
    let chargeGlow = 0.58;

    let aperturePulse = 0.0;
    let apertureScale = 0.55;
    let primaryPulse = 0.0;
    let primaryZ = 0.62;
    let primaryScale = 0.48;
    let secondaryPulse = 0.0;
    let secondaryZ = 0.56;
    let secondaryScale = 0.42;

    if (phase < 0.32) {
      // Anticipation (`0.00..0.32`): gimbals accelerate & snap-align aperture cleanly toward `+Z`!
      const t = phase / 0.32;
      const align = easeOutQuad(t);
      const spinDecay = (1 - align) * (1 - align);
      outerRotY = Math.sin(t * TAU * 1.5 + basePhase) * 0.92 * spinDecay;
      outerRotX = Math.cos(t * TAU * 1.2 + basePhase) * 0.28 * spinDecay;
      outerRotZ = t * TAU * 0.5;

      innerRotY = -Math.sin(t * TAU * 1.8 + basePhase) * 1.15 * spinDecay;
      innerRotX = Math.sin(t * TAU * 1.4) * 0.72 * spinDecay;
      innerRotZ = -t * TAU * 0.75;

      prismBobY = lerp(0.0, 0.045, align);
      prismRecoilZ = -0.025 * easeInQuad(t);
      prismSpinY = time * 2.6 + t * 5.2 + basePhase;
      chargeGlow = lerp(0.58, 0.98, easeInQuad(t));

      aperturePulse = smoothstep(0.12, 1.0, t) * 0.85;
      apertureScale = lerp(0.32, 0.86, easeInBack(t, 0.9));
    } else if (phase < 0.66) {
      // Discharge Pulse (`0.32..0.66`): aperture locked toward `+Z`, void beam rings blast cleanly along `+Z`!
      const t = (phase - 0.32) / 0.34;
      const hum = Math.sin(t * TAU * 4.0 + time * 10.0) * 0.022;
      outerRotX = hum;
      outerRotY = 0;
      outerRotZ = Math.PI + t * 0.65;

      innerRotX = -hum;
      innerRotY = 0;
      innerRotZ = -Math.PI * 1.5 - t * 1.1;

      // Crisp kickback recoil on prism crystal at launch (`t = 0..0.35`) then settle
      const kick = Math.sin(clamp(t / 0.35, 0, 1) * Math.PI);
      prismBobY = 0.045 * (1 - t * 0.3);
      prismRecoilZ = -0.065 * kick;
      prismSpinY = time * 3.4 + t * 4.0 + basePhase;
      chargeGlow = 1.0;

      // Focus aperture blazes cleanly at `z = +0.58m` (zero gimbal clipping!)
      aperturePulse = 1.0 - smoothstep(0.75, 1.0, t) * 0.35;
      apertureScale = 0.94 + 0.08 * Math.sin(t * Math.PI * 3.0);

      // Primary expanding void beam ring blasts forward `z = +0.58 -> +1.35m`
      const travel1 = easeOutQuad(t);
      primaryZ = lerp(0.58, 1.35, travel1);
      primaryScale = lerp(0.56, 1.18, travel1);
      primaryPulse = smoothstep(0.0, 0.14, t) * (1 - smoothstep(0.72, 1.0, t));

      // Secondary expanding echo ring follows closely behind `z = +0.55 -> +1.18m`
      const t2 = clamp((t - 0.18) / 0.82, 0, 1);
      if (t2 > 0) {
        const travel2 = easeOutQuad(t2);
        secondaryZ = lerp(0.55, 1.18, travel2);
        secondaryScale = lerp(0.46, 1.04, travel2);
        secondaryPulse = smoothstep(0.0, 0.18, t2) * (1 - smoothstep(0.68, 1.0, t2)) * 0.88;
      }
    } else {
      // Weighted Recovery (`0.66..1.00`): rings dissolve smoothly, gimbals relax into counter-rotating surveillance
      const t = (phase - 0.66) / 0.34;
      const relax = easeInOutCubic(t);
      const idleA = t * TAU * 0.65 + basePhase;
      outerRotY = Math.sin(idleA) * 0.78 * relax;
      outerRotX = Math.cos(idleA * 0.85) * 0.24 * relax;
      outerRotZ = Math.PI + 0.65 + t * 0.55;

      innerRotY = -Math.sin(idleA * 1.25) * 0.95 * relax;
      innerRotX = Math.sin(idleA * 1.1) * 0.62 * relax;
      innerRotZ = -Math.PI * 1.5 - 1.1 - t * 0.85;

      prismBobY = lerp(0.03, 0.0, relax) + Math.sin(time * 2.4 + basePhase) * 0.018;
      prismRecoilZ = 0;
      chargeGlow = lerp(0.95, 0.58, relax);

      const fade = 1 - easeOutQuad(clamp(t * 1.8, 0, 1));
      aperturePulse = fade * 0.62;
      apertureScale = lerp(0.42, 0.88, fade);
      primaryPulse = 0;
      secondaryPulse = 0;
    }

    slot.gimbalOuterPivot.rotation.set(outerRotX, outerRotY, outerRotZ, 'YXZ');
    slot.gimbalInnerPivot.rotation.set(innerRotX, innerRotY, innerRotZ, 'YXZ');
    slot.prismCorePivot.position.set(0, ECLIPSE_GIMBAL_PIVOT_Y + prismBobY, prismRecoilZ);
    slot.prismCorePivot.rotation.set(0.08 * Math.sin(time * 1.7 + basePhase), prismSpinY, 0);

    // Update void aperture & pulse ring meshes strictly in front of gimbal (`z = +0.55..+1.35m`)
    const armedMult = lerp(0.84, 1.0, armed);
    slot.voidApertureMesh.visible = aperturePulse > 0.02;
    slot.voidApertureMesh.position.set(0, 0, 0.58);
    slot.voidApertureMesh.scale.set(apertureScale, apertureScale, 1);
    slot.eclipseApertureMat.uniforms.uTime.value = time;
    slot.eclipseApertureMat.uniforms.uPulse.value = clamp(aperturePulse * armedMult, 0, 1);

    slot.voidRingPrimaryMesh.visible = primaryPulse > 0.02;
    slot.voidRingPrimaryMesh.position.set(0, 0, primaryZ);
    slot.voidRingPrimaryMesh.scale.set(primaryScale, primaryScale, 1);
    slot.eclipseRingPrimaryMat.uniforms.uTime.value = time;
    slot.eclipseRingPrimaryMat.uniforms.uPulse.value = clamp(primaryPulse * armedMult, 0, 1);

    slot.voidRingSecondaryMesh.visible = secondaryPulse > 0.02;
    slot.voidRingSecondaryMesh.position.set(0, 0, secondaryZ);
    slot.voidRingSecondaryMesh.scale.set(secondaryScale, secondaryScale, 1);
    slot.eclipseRingSecondaryMat.uniforms.uTime.value = time;
    slot.eclipseRingSecondaryMat.uniforms.uPulse.value = clamp(secondaryPulse * armedMult, 0, 1);

    slot.eclipseDishRuneMat.uniforms.uTime.value = time;
    slot.eclipseDishRuneMat.uniforms.uCharge.value = clamp(chargeGlow * armedMult, 0, 1);

    const pulse = 0.92 + 0.08 * Math.sin(time * 3.6 + basePhase);
    const prismLum = clamp(chargeGlow * lerp(0.82, 1.0, armed), 0.45, 1.0) * pulse;
    setClampedRGB(
      SCRATCH_COLOR,
      1.46 * prismLum,
      0.78 * prismLum,
      ECLIPSE_MAX_HDR * prismLum,
      ECLIPSE_MAX_HDR,
    );
    slot.eclipsePrismMat.color.copy(SCRATCH_COLOR);
  }

  getArmedFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].armedFactor;
  }

  getCyclePhase(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].cyclePhase;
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
