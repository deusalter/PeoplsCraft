// Sculpted 3D Sky-Ship Docks & Siege War-Engines (`SkyDocksView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// maritime/sky-citadel dock & siege landmarks across PeoplsCraft biomes (front facing +Z,
// flush grounding minY = 0.0000):
//   1. Harbor Gondola Crane (`harbor_gondola_crane`, Sanctuary Harbor Wharf,
//      ~3.90m W x 4.45m H, minY = 0.0000):
//      - Tiered chamfered granite-and-ashlar wharf quay (`y = 0..0.52m`, flush `minY = 0.0000`)
//        studded with 2 cast-iron mooring bollards & bronze mooring rings, coiled dockside hemp
//        hawser rope, cargo barrel accent, and a grounded bronze turntable bearing collar.
//      - Chamfered oak-beam A-frame gantry mast & swiveling counterweighted jib boom
//        (`craneSlewPivot`, isotropic luma guard `<= 0.642`) braced by forged-iron truss struts,
//        stone-and-iron rear counterweight block, 2 rotating grooved bronze pulley sheaves, taut
//        hoist ropes, and a warm glowing brass harbor signal lantern (`<= 1.76` HDR).
//      - Suspended iron-banded cargo gondola crate/sling (`gondolaSwayPivot`, hanging cleanly from
//        boom tip at `z = +1.55m`, bottom always `>= 1.05m`), hoisting and swaying with pendulum
//        lag as the crane slews smoothly when `activeBlend` rises.
//   2. Sky-Skiff Mooring (`sky_skiff_mooring`, Aether-Spire Sky-Citadel Dock,
//      ~4.10m W x 3.60m H, minY = 0.0000):
//      - Stepped octagonal carved alabaster-limestone & brushed-gold mooring dock (`minY = 0.0000`,
//        `y = 0..0.58m`) with a sloped beveled timber-and-gold boarding gangway ramp touching flush
//        at `minY = 0.0000`, rising into an ornate aether-spire mooring pylon (`y = 0.58..3.58m`)
//        with curved bronze docking clamps, glowing sky-beacon lantern cap (`<= 1.76` HDR), and
//        2 taut braided tether cables.
//      - Docked streamlined hovering sky-skiff (`skiffHoverPivot` at `y = 1.48m, x = +0.76m`,
//        isotropic luma guard `<= 0.642`) with multi-ribbed swept wooden hull, carved deck planking,
//        open helm cockpit & brass ship's wheel, sculpted gilded winged prow figurehead, twin swept
//        azure-cream ribbed stabilizer fins, and twin aft spinning beveled bronze gyro-thruster
//        rings (`thrusterPivotL`, `thrusterPivotR`) with cyan-gold plasma thruster plumes
//        (`AETHER_THRUSTER_FRAG`, NormalBlending, `<= 1.76` HDR).
//   3. Siege Sun Ballista (`siege_sun_ballista`, Fortress Bastion Parapet,
//      ~3.25m W x 2.85m H, minY = 0.0000):
//      - Terraced bastion granite-and-iron octagonal parapet emplacement (`minY = 0.0000`,
//        `y = 0..0.68m`) with heavy iron pivot pintle and stacked spare solar siege bolts in a
//        side bronze-bound quiver.
//      - Rotating timber-and-iron turntable (`ballistaYawPivot`) with proud notched bronze
//        elevation gear-arc and elevating prod carriage (`ballistaPitchPivot` at `y = 1.28m`,
//        isotropic luma guard `<= 0.642`): carved dark-oak stock, twin heat-vented sculpted
//        antique-bronze shield cheeks, twin vertical bronze-bound twisted sinew torsion coil drums,
//        twin curved composite torsion prod arms, taut bowstrings, cranked rear iron winch drum &
//        ratchet pawl (`winchDrumPivot`), and grooved central bolt trough holding a massive
//        gold-fletched solar siege bolt (`solarBoltPivot`) with a charging amber-gold solar
//        spearhead core (`SOLAR_BOLT_FRAG`, NormalBlending, `<= 1.78` HDR).
//   4. Rift Anchor Winch (`rift_anchor_winch`, Abyssal Edge Anchorage Pier,
//      ~3.45m W x 3.75m H, minY = 0.0000):
//      - Asymmetric fractured volcanic charcoal-basalt anchorage pier (`minY = 0.0000`,
//        `y = 0..0.64m`) anchored by 4 heavy spiked forged-iron rock pitons.
//      - Rotating 6-spoke forged-iron & dark-bronze capstan drum (`capstanPivot` at `z = -0.58m`,
//        isotropic luma guard `<= 0.642`) wound with thick sculpted braided dark-iron anchor chain
//        coils.
//      - Twin arched obsidian-and-iron containment davits (`y = 0.56..3.74m`) sweeping forward over
//        the abyssal pier edge (`z = +1.18m`), joined by a grooved overhead chain sheave beam
//        (`davitSheavePivot`).
//      - Suspended barbed twin-fluke obsidian & antique-gold rift-anchor (`riftAnchorPivot`, bottom
//        always `>= 0.78m`) etched with glowing violet-magenta abyssal runes (`<= 1.78` HDR),
//        hoisting and swaying amidst restrained dark-violet/magenta abyssal arc wisps
//        (`RIFT_ARC_FRAG`, NormalBlending, depthWrite: false, `<= 1.78` HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed & swept geometry (zero raw cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`SKY_DOCKS_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`, uniforms.
//   - Architectural vertex-baker (`bakeArchitecturalGeo` / `enforceTopCapLuminanceGuard` /
//     `enforceIsotropicLuminanceGuard`): attenuates upward-facing rim lighting by
//     `(1 - ny * ny * 0.85)`, decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps all baked channels
//     `<= 0.90`, enforces linear luminance `<= 0.642` for `ny > 0.5` on static bases AND on ALL
//     vertices of every articulated/rotating/tilting/bobbing solid mesh.
//   - Zero per-frame heap allocations inside `setSlots`, `setSlotActive`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type SkyDockKind =
  | 'harbor_gondola_crane'
  | 'sky_skiff_mooring'
  | 'siege_sun_ballista'
  | 'rift_anchor_winch';

export const SKY_DOCKS_MAX_HDR = 1.8;
export const SKY_DOCKS_PROXIMITY_RADIUS = 10.0;
export const SKY_DOCKS_DEFAULT_POOL_SIZE = 16;
export const SKY_DOCKS_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const SKY_DOCKS_MAX_VERT_COLOR = 0.9;

export const SKY_DOCK_KINDS: readonly SkyDockKind[] = [
  'harbor_gondola_crane',
  'sky_skiff_mooring',
  'siege_sun_ballista',
  'rift_anchor_winch',
] as const;

export interface SkyDockSpec {
  readonly kind: SkyDockKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly maxHdr: number;
}

export const SKY_DOCK_SPECS: Readonly<Record<SkyDockKind, SkyDockSpec>> = {
  harbor_gondola_crane: {
    kind: 'harbor_gondola_crane',
    label: 'Harbor Gondola Crane',
    roleTheme: 'Sanctuary Harbor Wharf',
    footprintRadius: 2.05,
    approxWidth: 3.9,
    approxHeight: 4.45,
    maxHdr: 1.76,
  },
  sky_skiff_mooring: {
    kind: 'sky_skiff_mooring',
    label: 'Sky-Skiff Mooring',
    roleTheme: 'Aether-Spire Sky-Citadel Dock',
    footprintRadius: 2.15,
    approxWidth: 4.1,
    approxHeight: 3.6,
    maxHdr: 1.76,
  },
  siege_sun_ballista: {
    kind: 'siege_sun_ballista',
    label: 'Siege Sun Ballista',
    roleTheme: 'Fortress Bastion Parapet',
    footprintRadius: 1.75,
    approxWidth: 3.25,
    approxHeight: 2.85,
    maxHdr: 1.78,
  },
  rift_anchor_winch: {
    kind: 'rift_anchor_winch',
    label: 'Rift Anchor Winch',
    roleTheme: 'Abyssal Edge Anchorage Pier',
    footprintRadius: 1.9,
    approxWidth: 3.45,
    approxHeight: 3.75,
    maxHdr: 1.78,
  },
};

export interface SkyDockSlot {
  id: string;
  kind: SkyDockKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface SkyDocksViewOptions {
  maxSlots?: number; // default 16, clamped [0, 64]
}

export interface SkyDockModelHandle {
  readonly group: THREE.Group;
  readonly kind: SkyDockKind;
  update(dt: number, time: number, activeBlend?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < SKY_DOCKS_TOP_CAP_MAX_LINEAR_LUMA (0.65)
const CRANE_MAX_HDR = 1.76;
const SKIFF_MAX_HDR = 1.76;
const BALLISTA_MAX_HDR = 1.78;
const RIFT_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'harbor_gondola_crane':
      return 0;
    case 'sky_skiff_mooring':
      return 1;
    case 'siege_sun_ballista':
      return 2;
    case 'rift_anchor_winch':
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

function makeClampedColor(r: number, g: number, b: number, maxVal = SKY_DOCKS_MAX_HDR): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, maxVal);
  return c;
}

// ============================================================================
// 3. Sky-Docks & Siege War-Engines Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Harbor Gondola Crane (Granite Wharf, Weathered Oak, Forged Iron, Marine Bronze & Hemp)
  harborGranite: { base: [0.43, 0.44, 0.45], rim: [0.64, 0.66, 0.68], ao: 0.34, spec: 0.16, rimStr: 0.38 },
  harborAshlar: { base: [0.54, 0.52, 0.48], rim: [0.74, 0.72, 0.66], ao: 0.3, spec: 0.18, rimStr: 0.38 },
  quayDarkStone: { base: [0.27, 0.3, 0.31], rim: [0.48, 0.53, 0.54], ao: 0.36, spec: 0.16, rimStr: 0.4 },
  weatheredOak: { base: [0.42, 0.28, 0.16], rim: [0.66, 0.48, 0.3], ao: 0.32, spec: 0.18, rimStr: 0.4 },
  cargoOak: { base: [0.52, 0.36, 0.2], rim: [0.74, 0.56, 0.34], ao: 0.3, spec: 0.18, rimStr: 0.4 },
  cargoCanvas: { base: [0.62, 0.56, 0.44], rim: [0.78, 0.72, 0.58], ao: 0.32, spec: 0.12, rimStr: 0.34 },
  forgedIron: { base: [0.22, 0.24, 0.27], rim: [0.5, 0.54, 0.6], ao: 0.32, spec: 0.44, rimStr: 0.46 },
  darkIron: { base: [0.15, 0.16, 0.19], rim: [0.4, 0.44, 0.5], ao: 0.36, spec: 0.4, rimStr: 0.44 },
  marineBronze: { base: [0.62, 0.45, 0.2], rim: [0.84, 0.68, 0.36], ao: 0.24, spec: 0.5, rimStr: 0.46 },
  lanternBrass: { base: [0.74, 0.58, 0.24], rim: [0.88, 0.74, 0.4], ao: 0.22, spec: 0.54, rimStr: 0.48 },
  hempRope: { base: [0.58, 0.49, 0.33], rim: [0.76, 0.68, 0.48], ao: 0.34, spec: 0.1, rimStr: 0.34 },

  // 2. Sky-Skiff Mooring (Carved Limestone, Brushed Gold, Cedar/Mahogany Hull & Azure-Cream Sails)
  alabasterLight: { base: [0.64, 0.62, 0.58], rim: [0.8, 0.78, 0.74], ao: 0.28, spec: 0.2, rimStr: 0.36 },
  alabasterMid: { base: [0.52, 0.51, 0.49], rim: [0.72, 0.71, 0.68], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  limestoneShadow: { base: [0.4, 0.41, 0.44], rim: [0.62, 0.64, 0.68], ao: 0.34, spec: 0.18, rimStr: 0.38 },
  brushedGold: { base: [0.75, 0.58, 0.22], rim: [0.88, 0.74, 0.4], ao: 0.2, spec: 0.54, rimStr: 0.48 },
  skyBronze: { base: [0.54, 0.4, 0.18], rim: [0.78, 0.62, 0.32], ao: 0.26, spec: 0.46, rimStr: 0.44 },
  skiffCedar: { base: [0.48, 0.29, 0.16], rim: [0.72, 0.5, 0.32], ao: 0.28, spec: 0.28, rimStr: 0.42 },
  skiffMahogany: { base: [0.3, 0.16, 0.1], rim: [0.58, 0.34, 0.22], ao: 0.32, spec: 0.3, rimStr: 0.44 },
  deckTimber: { base: [0.56, 0.43, 0.26], rim: [0.76, 0.62, 0.42], ao: 0.28, spec: 0.18, rimStr: 0.38 },
  sailAzure: { base: [0.16, 0.38, 0.64], rim: [0.46, 0.72, 0.92], ao: 0.26, spec: 0.22, rimStr: 0.46 },
  sailCream: { base: [0.68, 0.65, 0.56], rim: [0.82, 0.8, 0.72], ao: 0.26, spec: 0.16, rimStr: 0.36 },
  tetherCable: { base: [0.46, 0.5, 0.56], rim: [0.7, 0.76, 0.84], ao: 0.28, spec: 0.46, rimStr: 0.44 },

  // 3. Siege Sun Ballista (Bastion Granite, Dark Siege Oak, Antique Bronze & Sinew)
  bastionGranite: { base: [0.34, 0.35, 0.38], rim: [0.56, 0.58, 0.62], ao: 0.34, spec: 0.18, rimStr: 0.4 },
  bastionDarkStone: { base: [0.22, 0.23, 0.27], rim: [0.44, 0.46, 0.52], ao: 0.36, spec: 0.18, rimStr: 0.42 },
  siegeOak: { base: [0.34, 0.22, 0.13], rim: [0.58, 0.42, 0.26], ao: 0.32, spec: 0.2, rimStr: 0.42 },
  darkOakTrim: { base: [0.23, 0.15, 0.09], rim: [0.46, 0.32, 0.2], ao: 0.36, spec: 0.22, rimStr: 0.42 },
  bastionIron: { base: [0.2, 0.21, 0.25], rim: [0.48, 0.5, 0.58], ao: 0.32, spec: 0.48, rimStr: 0.46 },
  antiqueBronze: { base: [0.58, 0.41, 0.18], rim: [0.82, 0.64, 0.32], ao: 0.24, spec: 0.5, rimStr: 0.46 },
  sunBronze: { base: [0.72, 0.53, 0.2], rim: [0.88, 0.72, 0.36], ao: 0.22, spec: 0.54, rimStr: 0.48 },
  sinewCord: { base: [0.62, 0.53, 0.36], rim: [0.8, 0.72, 0.54], ao: 0.3, spec: 0.14, rimStr: 0.36 },

  // 4. Rift Anchor Winch (Volcanic Basalt, Pitch Obsidian, Forged Abyss-Iron & Rift Gold)
  volcanicBasalt: { base: [0.16, 0.15, 0.19], rim: [0.38, 0.34, 0.48], ao: 0.34, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.23, 0.22, 0.27], rim: [0.46, 0.42, 0.56], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  pitchObsidian: { base: [0.09, 0.07, 0.14], rim: [0.4, 0.26, 0.58], ao: 0.32, spec: 0.48, rimStr: 0.54 },
  obsidianBevel: { base: [0.14, 0.1, 0.2], rim: [0.48, 0.3, 0.66], ao: 0.28, spec: 0.52, rimStr: 0.56 },
  forgedAbyssIron: { base: [0.18, 0.19, 0.24], rim: [0.46, 0.44, 0.58], ao: 0.32, spec: 0.46, rimStr: 0.48 },
  chainSteel: { base: [0.25, 0.26, 0.31], rim: [0.54, 0.54, 0.64], ao: 0.3, spec: 0.5, rimStr: 0.48 },
  darkRiftBronze: { base: [0.42, 0.31, 0.15], rim: [0.68, 0.52, 0.28], ao: 0.28, spec: 0.44, rimStr: 0.44 },
  antiqueRiftGold: { base: [0.68, 0.5, 0.18], rim: [0.86, 0.68, 0.34], ao: 0.22, spec: 0.52, rimStr: 0.46 },
} as const satisfies Record<string, MatTone>;

// ============================================================================
// 4. Shared Scratch Objects & Architectural Vertex-Baker (World-Space Guarded)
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
  isotropicGuard?: boolean;
}

/**
 * World-space isotropic linear luminance guard for ALL articulated / rotating / tilting /
 * bobbing solid sky-dock & siege-engine meshes: clamps every channel `<= SKY_DOCKS_MAX_VERT_COLOR`
 * (0.90) AND enforces linear luminance `0.2126*r + 0.7152*g + 0.0722*b <= maxLuma` (`0.642`,
 * strictly `< 0.65`) on EVERY vertex regardless of local normal so ANY world-space rotation
 * guarantees `worldNormal.y > 0.5 => luma <= 0.65`.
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, SKY_DOCKS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, SKY_DOCKS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, SKY_DOCKS_MAX_VERT_COLOR) : 0;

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
 * Static top-cap linear luminance & max vertex-color guard for grounded quay/dock/parapet/pier
 * meshes: clamps every baked channel `<= SKY_DOCKS_MAX_VERT_COLOR` (0.90), and for every
 * vertex with `ny > 0.5` enforces linear luminance `<= 0.642` (strictly `< 0.65`).
 */
function enforceTopCapLuminanceGuard(
  geo: THREE.BufferGeometry,
  isotropic = false,
): THREE.BufferGeometry {
  if (isotropic) return enforceIsotropicLuminanceGuard(geo, TOP_CAP_LUMA_CAP);

  const nAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!nAttr || !cAttr) return geo;

  const nArr = nAttr.array as Float32Array;
  const cArr = cAttr.array as Float32Array;
  const count = cAttr.count;
  let modified = false;

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, SKY_DOCKS_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, SKY_DOCKS_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, SKY_DOCKS_MAX_VERT_COLOR) : 0;

    const ny = nArr[o + 1];
    if (ny > 0.5) {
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
 * into linear vertex colors, attenuating upward-facing rim by `(1 - ny * ny * 0.85)`,
 * decoding sRGB->linear (`Math.pow(c, 2.2)`), clamping every channel `<= 0.90`, and enforcing
 * linear luma `<= 0.642` for `ny > 0.5` (or every vertex when `isotropicGuard = true`).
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
  const isotropicGuard = opts.isotropicGuard ?? false;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, SKY_DOCKS_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, SKY_DOCKS_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, SKY_DOCKS_MAX_VERT_COLOR);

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
  isotropicGuard = false,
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
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, SKY_DOCKS_MAX_VERT_COLOR);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, SKY_DOCKS_MAX_VERT_COLOR);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, SKY_DOCKS_MAX_VERT_COLOR);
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
  isotropicGuard = false,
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
      col.fill(0.4, off * 3, (off + count) * 3);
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
  if (applyTopCapGuard) enforceTopCapLuminanceGuard(merged, isotropicGuard);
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
 * Lofts an 8-edge chamfered architectural member (wharf blocks, timber beams, crates, parapets,
 * basalt pier strata) with beveled top and bottom lips (base flush at `y = 0`, top at `y = height`).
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
 * Sweeps a faceted circular tube along any 3D polyline using parallel-transport frames
 * (hoist ropes, tether cables, bowstrings, torsion prod arms, lantern brackets & handles).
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
 * Sweeps a beveled octagonal beam/rib cross-section along any 3D polyline
 * (gantry legs, jib spars, docking clamps, figurehead wings, prod arms, arched obsidian davits,
 * barbed anchor flukes).
 */
function buildRawSweptRib(
  points: readonly (readonly [number, number, number])[],
  halfWidths: readonly number[],
  halfThicknesses: readonly number[],
  opts: { capEnds?: boolean; bevelRatio?: number; refAxis?: readonly [number, number, number] } = {},
): THREE.BufferGeometry {
  const nPts = points.length;
  const capEnds = opts.capEnds ?? true;
  const bev = opts.bevelRatio ?? 0.32;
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
 * Faceted beveled torus ring in XZ plane (pulley sheaves, mooring rings, gyro-thruster shrouds,
 * coiled hemp hawsers, ship's wheel rim & anchor chain links).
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
 * Faceted bipyramid crystal / solar spearhead / lantern core / finial jewel.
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
 * Grooved pulley sheave wheel in YZ plane (axle along X) for crane & davit sheaves.
 */
function buildRawGroovedSheave(outerR: number, width: number, sides = 16): THREE.BufferGeometry {
  const hw = width * 0.5;
  const grooveR = outerR * 0.78;
  const hubR = outerR * 0.34;
  const geo = buildRawTurnedLoft(
    [
      { y: -hw, rx: hubR, rz: hubR },
      { y: -hw, rx: outerR, rz: outerR },
      { y: -hw * 0.55, rx: outerR, rz: outerR },
      { y: -hw * 0.3, rx: grooveR, rz: grooveR },
      { y: hw * 0.3, rx: grooveR, rz: grooveR },
      { y: hw * 0.55, rx: outerR, rz: outerR },
      { y: hw, rx: outerR, rz: outerR },
      { y: hw, rx: hubR, rz: hubR },
    ],
    sides,
    { capTop: true, capBottom: true },
  );
  // Rotate so axle aligns along X (wheel spins around X)
  return transformGeo(geo, 0, 0, 0, 0, 0, Math.PI * 0.5);
}

/**
 * Sculpted multi-station streamlined air-skiff hull (length along Z, keel down -Y, deck up +Y).
 */
function buildRawSkiffHull(): THREE.BufferGeometry {
  const stations: readonly { z: number; beam: number; keelY: number; gunwaleY: number; bilgeY: number }[] = [
    { z: -1.28, beam: 0.2, keelY: -0.08, bilgeY: -0.02, gunwaleY: 0.24 },
    { z: -1.04, beam: 0.34, keelY: -0.18, bilgeY: -0.08, gunwaleY: 0.26 },
    { z: -0.68, beam: 0.44, keelY: -0.26, bilgeY: -0.13, gunwaleY: 0.25 },
    { z: -0.22, beam: 0.48, keelY: -0.31, bilgeY: -0.15, gunwaleY: 0.24 },
    { z: 0.26, beam: 0.46, keelY: -0.3, bilgeY: -0.14, gunwaleY: 0.26 },
    { z: 0.7, beam: 0.36, keelY: -0.24, bilgeY: -0.1, gunwaleY: 0.3 },
    { z: 1.08, beam: 0.21, keelY: -0.13, bilgeY: -0.03, gunwaleY: 0.36 },
    { z: 1.38, beam: 0.04, keelY: 0.08, bilgeY: 0.14, gunwaleY: 0.44 },
  ];

  // 10-point cross-section per station (keel -> starboard bilge -> stbd chine -> stbd gunwale -> deck -> port gunwale -> port chine -> port bilge)
  const ringSides = 10;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const deckY = s.gunwaleY - 0.05;
    const pts: readonly [number, number][] = [
      [0, s.keelY],
      [s.beam * 0.52, s.bilgeY],
      [s.beam * 0.92, lerp(s.bilgeY, s.gunwaleY, 0.42)],
      [s.beam, s.gunwaleY],
      [s.beam * 0.78, deckY],
      [0, deckY + 0.02],
      [-s.beam * 0.78, deckY],
      [-s.beam, s.gunwaleY],
      [-s.beam * 0.92, lerp(s.bilgeY, s.gunwaleY, 0.42)],
      [-s.beam * 0.52, s.bilgeY],
    ];
    for (let k = 0; k < ringSides; k++) {
      pos.push(pts[k][0], pts[k][1], s.z);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const rowA = i * ringSides;
    const rowB = (i + 1) * ringSides;
    for (let k = 0; k < ringSides; k++) {
      const kn = (k + 1) % ringSides;
      idx.push(rowA + k, rowB + k, rowA + kn);
      idx.push(rowA + kn, rowB + k, rowB + kn);
    }
  }

  // Stern transom cap
  const sternC = pos.length / 3;
  const s0 = stations[0];
  pos.push(0, (s0.keelY + s0.gunwaleY) * 0.5, s0.z);
  for (let k = 0; k < ringSides; k++) {
    const kn = (k + 1) % ringSides;
    idx.push(sternC, k, kn);
  }

  // Bow stem cap
  const bowC = pos.length / 3;
  const sLast = stations[stations.length - 1];
  const lastRow = (stations.length - 1) * ringSides;
  pos.push(0, (sLast.keelY + sLast.gunwaleY) * 0.5, sLast.z + 0.04);
  for (let k = 0; k < ringSides; k++) {
    const kn = (k + 1) % ringSides;
    idx.push(bowC, lastRow + kn, lastRow + k);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Swept ribbed fabric/aether stabilizer fin wing extending outward along `sideSign * X`
 * (cambered wing foil cross-section tapering cleanly toward swept wingtip).
 */
function buildRawStabilizerFin(sideSign: 1 | -1): THREE.BufferGeometry {
  const stations: readonly { x: number; zLead: number; zTrail: number; yOff: number; thick: number }[] = [
    { x: 0.0, zLead: 0.34, zTrail: -0.34, yOff: 0.0, thick: 0.042 },
    { x: 0.24, zLead: 0.26, zTrail: -0.4, yOff: 0.04, thick: 0.036 },
    { x: 0.52, zLead: 0.14, zTrail: -0.44, yOff: 0.09, thick: 0.028 },
    { x: 0.78, zLead: -0.02, zTrail: -0.46, yOff: 0.15, thick: 0.02 },
    { x: 0.98, zLead: -0.18, zTrail: -0.44, yOff: 0.2, thick: 0.011 },
  ];

  const ringSides = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const x = sideSign * st.x;
    const zMid = (st.zLead + st.zTrail) * 0.5;
    const camber = st.thick * 0.55;
    const pts: readonly [number, number][] = [
      [st.zLead, st.yOff],
      [lerp(st.zLead, zMid, 0.55), st.yOff + st.thick + camber],
      [lerp(zMid, st.zTrail, 0.45), st.yOff + st.thick * 0.75 + camber * 0.6],
      [st.zTrail, st.yOff - st.thick * 0.15],
      [lerp(zMid, st.zTrail, 0.45), st.yOff - st.thick * 0.55],
      [lerp(st.zLead, zMid, 0.55), st.yOff - st.thick * 0.7],
    ];
    for (let k = 0; k < ringSides; k++) {
      pos.push(x, pts[k][1], pts[k][0]);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const rowA = i * ringSides;
    const rowB = (i + 1) * ringSides;
    for (let k = 0; k < ringSides; k++) {
      const kn = (k + 1) % ringSides;
      if (sideSign > 0) {
        idx.push(rowA + k, rowA + kn, rowB + k);
        idx.push(rowA + kn, rowB + kn, rowB + k);
      } else {
        idx.push(rowA + k, rowB + k, rowA + kn);
        idx.push(rowA + kn, rowB + k, rowB + kn);
      }
    }
  }

  // Wingtip cap
  const tipC = pos.length / 3;
  const last = stations[stations.length - 1];
  const lastRow = (stations.length - 1) * ringSides;
  pos.push(sideSign * (last.x + 0.04), last.yOff + 0.01, (last.zLead + last.zTrail) * 0.5);
  for (let k = 0; k < ringSides; k++) {
    const kn = (k + 1) % ringSides;
    if (sideSign > 0) {
      idx.push(tipC, lastRow + k, lastRow + kn);
    } else {
      idx.push(tipC, lastRow + kn, lastRow + k);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a vertical braided anchor-chain segment (`y = 0` at top -> `y = -length` at bottom)
 * composed of alternating orthogonal faceted chain links.
 */
function buildRawVerticalChain(
  length: number,
  linkCount: number,
  linkRadius: number,
  wireRadius: number,
): THREE.BufferGeometry[] {
  const links: THREE.BufferGeometry[] = [];
  const step = length / Math.max(1, linkCount);
  for (let i = 0; i < linkCount; i++) {
    const y = -step * (i + 0.5);
    const link = buildRawFacetedRing(linkRadius, wireRadius, 6, 12, 1.0);
    // Elongate vertically into an oval anchor chain link
    transformGeo(
      link,
      0,
      y,
      0,
      Math.PI * 0.5,
      i % 2 === 0 ? 0 : Math.PI * 0.5,
      0,
      0.85,
      1.35,
      0.85,
    );
    links.push(link);
  }
  return links;
}

/**
 * UV-mapped dual-shell plasma thruster plume extending along `-Z` (`uv.y = 0` nozzle -> `1` tip;
 * pure `position + normal + uv`, WebGL2 safe).
 */
function buildThrusterPlumeGeo(
  length = 0.62,
  radialSegs = 20,
  lenSegs = 8,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = radialSegs + 1;

  const shells: readonly { r0: number; rMid: number; r1: number; lenScale: number }[] = [
    { r0: 0.175, rMid: 0.135, r1: 0.028, lenScale: 1.0 },
    { r0: 0.098, rMid: 0.072, r1: 0.014, lenScale: 0.8 },
  ];

  for (let sh = 0; sh < shells.length; sh++) {
    const shell = shells[sh];
    const baseVert = pos.length / 3;
    for (let il = 0; il <= lenSegs; il++) {
      const v = il / lenSegs;
      const z = -v * length * shell.lenScale;
      const rad =
        v < 0.35
          ? lerp(shell.r0, shell.rMid, v / 0.35)
          : lerp(shell.rMid, shell.r1, (v - 0.35) / 0.65);
      for (let s = 0; s <= radialSegs; s++) {
        const u = s / radialSegs;
        const a = u * TAU;
        pos.push(Math.cos(a) * rad, Math.sin(a) * rad, z);
        uvs.push(u, v);
      }
    }
    for (let il = 0; il < lenSegs; il++) {
      const rowA = baseVert + il * stride;
      const rowB = baseVert + (il + 1) * stride;
      for (let s = 0; s < radialSegs; s++) {
        idx.push(rowA + s, rowA + s + 1, rowB + s);
        idx.push(rowA + s + 1, rowB + s + 1, rowB + s);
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
 * UV-mapped soft radial lantern halo shell (`position + normal + uv`, WebGL2 safe).
 */
function buildLanternHaloGeo(radius = 0.28, latSegs = 10, lonSegs = 16): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = lonSegs + 1;

  for (let iy = 0; iy <= latSegs; iy++) {
    const v = iy / latSegs;
    const phi = (v - 0.5) * Math.PI;
    const y = Math.sin(phi) * radius * 1.15;
    const r = Math.max(0.004, Math.cos(phi) * radius);
    for (let ix = 0; ix <= lonSegs; ix++) {
      const u = ix / lonSegs;
      const a = u * TAU;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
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
 * UV-mapped tapered solar spearhead plasma sheath along `+Z` (`z = zStart..zEnd`,
 * pure `position + normal + uv`, WebGL2 safe).
 */
function buildSolarBoltAuraGeo(
  zStart = 0.86,
  zEnd = 1.66,
  radialSegs = 20,
  lenSegs = 10,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = radialSegs + 1;

  const shells: readonly { rPeak: number; zPeakT: number }[] = [
    { rPeak: 0.16, zPeakT: 0.34 },
    { rPeak: 0.095, zPeakT: 0.38 },
  ];

  for (let sh = 0; sh < shells.length; sh++) {
    const shell = shells[sh];
    const baseVert = pos.length / 3;
    for (let il = 0; il <= lenSegs; il++) {
      const v = il / lenSegs;
      const z = lerp(zStart, zEnd, v);
      const rad =
        v < shell.zPeakT
          ? lerp(0.03, shell.rPeak, smoothstep(0, shell.zPeakT, v))
          : lerp(shell.rPeak, 0.008, Math.pow((v - shell.zPeakT) / (1 - shell.zPeakT), 1.1));
      for (let s = 0; s <= radialSegs; s++) {
        const u = s / radialSegs;
        const a = u * TAU;
        pos.push(Math.cos(a) * rad, Math.sin(a) * rad, z);
        uvs.push(u, v);
      }
    }
    for (let il = 0; il < lenSegs; il++) {
      const rowA = baseVert + il * stride;
      const rowB = baseVert + (il + 1) * stride;
      for (let s = 0; s < radialSegs; s++) {
        idx.push(rowA + s, rowB + s, rowA + s + 1);
        idx.push(rowA + s + 1, rowB + s, rowB + s + 1);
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
 * UV-mapped helical dark-violet/magenta abyssal arc wisp ribbons curling gracefully around
 * the suspended Obsidian Rift-Anchor (`y = -1.02..+0.02`, pure `position + normal + uv`, WebGL2 safe).
 */
function buildRiftArcWispsGeo(
  ribbonCount = 3,
  segV = 22,
  segU = 4,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = segU + 1;

  for (let r = 0; r < ribbonCount; r++) {
    const baseVert = pos.length / 3;
    const baseAng = (r / ribbonCount) * TAU;
    const halfW = 0.075 + (r % 2) * 0.018;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const y = lerp(-1.02, -0.02, v);
      const swirl = baseAng + v * Math.PI * 1.85;
      const rad = 0.44 + 0.14 * Math.sin(v * Math.PI) + (r % 2) * 0.06;
      const cx = Math.cos(swirl) * rad;
      const cz = Math.sin(swirl) * rad;
      const rx = Math.cos(swirl);
      const rz = Math.sin(swirl);

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const off = (u - 0.5) * 2.0 * halfW * Math.sin(v * Math.PI);
        pos.push(cx + rx * off * 0.35, y + off * 0.92, cz + rz * off * 0.35);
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

// ============================================================================
// 6. Custom WebGL2-Safe GLSL Shaders (NormalBlending, HDR strictly <= 1.80)
// ============================================================================

const SKY_DOCK_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Harbor Crane Brass Signal Lantern Soft Halo (NormalBlending, <= 1.76 HDR)
const HARBOR_LANTERN_HALO_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uCoreColor;
uniform vec3 uEdgeColor;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float fresnel = pow(clamp(abs(normalize(vViewNormal).z), 0.0, 1.0), 1.65);
  float pulse = 0.92 + 0.08 * sin(uTime * 2.6 + uPhase);
  float energy = fresnel * (0.45 + 0.55 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uEdgeColor, uCoreColor, fresnel) * (0.68 + 0.36 * k) * pulse;
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.22 + 0.20 * k), 0.0, 0.42);
  gl_FragColor = vec4(col, alpha);
}
`;

// Sky-Skiff Aft Gyro-Thruster Cyan-Gold Plasma Plume (NormalBlending, <= 1.76 HDR)
const AETHER_THRUSTER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uCoreColor;
uniform vec3 uOuterColor;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0); // 0 = thruster nozzle -> 1 = plume tail
  float t = uTime * 5.2 + uPhase;

  float viewSoft = pow(clamp(abs(normalize(vViewNormal).z), 0.0, 1.0), 0.85);
  float nozzleIn = smoothstep(0.0, 0.08, v);
  float tailFade = pow(1.0 - smoothstep(0.12, 1.0, v), 1.35);

  float machRings = 0.72 + 0.28 * sin(v * 22.0 - t * 2.1);
  float swirl = 0.78 + 0.22 * cos(u * 18.8495 - v * 7.5 + t * 1.4);

  float energy = nozzleIn * tailFade * viewSoft * machRings * swirl;
  float intensity = 0.38 + 0.62 * k;
  if (energy * intensity < 0.015) discard;

  float coreMix = clamp((1.0 - v) * 0.72 + viewSoft * 0.28, 0.0, 1.0);
  vec3 col = mix(uOuterColor, uCoreColor, coreMix) * (0.72 + 0.34 * k);
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.28 + 0.30 * k), 0.0, 0.56);
  gl_FragColor = vec4(col, alpha);
}
`;

// Siege Sun Ballista Charging Solar Spearhead Sheath (NormalBlending, <= 1.78 HDR)
const SOLAR_BOLT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uSolarCore;
uniform vec3 uSolarRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 3.8 + uPhase;

  float viewSoft = pow(clamp(abs(normalize(vViewNormal).z), 0.0, 1.0), 0.8);
  float env = smoothstep(0.0, 0.18, v) * (1.0 - smoothstep(0.68, 1.0, v));
  float flares = 0.68 + 0.32 * sin(u * 18.8495 + v * 9.0 - t * 1.9);
  float chargePulse = 0.88 + 0.12 * sin(uTime * 4.4 + uPhase);

  float energy = env * viewSoft * flares * (0.28 + 0.72 * k);
  if (energy < 0.015) discard;

  vec3 col = mix(uSolarRim, uSolarCore, clamp(viewSoft * 0.65 + (1.0 - v) * 0.35, 0.0, 1.0));
  col *= (0.64 + 0.42 * k) * chargePulse;
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.22 + 0.34 * k), 0.0, 0.54);
  gl_FragColor = vec4(col, alpha);
}
`;

// Rift Anchor Winch Abyssal Violet-Magenta Arc Wisps (NormalBlending, <= 1.78 HDR)
const RIFT_ARC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uRiftCore;
uniform vec3 uRiftEdge;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.8 + uPhase;

  float crossFade = sin(clamp(u, 0.0, 1.0) * 3.14159265);
  float endFade = smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.84, 1.0, v));

  float arcWave = sin(v * 20.0 - t * 2.4 + sin(v * 7.0 + t) * 1.4);
  float filament = pow(clamp(0.55 + 0.45 * arcWave, 0.0, 1.0), 1.6);
  float crackle = 0.72 + 0.28 * cos(v * 34.0 + t * 3.1);

  float energy = crossFade * endFade * filament * crackle * (0.26 + 0.74 * k);
  if (energy < 0.015) discard;

  vec3 col = mix(uRiftEdge, uRiftCore, clamp(crossFade * filament, 0.0, 1.0));
  col *= 0.66 + 0.40 * k;
  col = min(col, vec3(1.8));

  float alpha = clamp(energy * (0.24 + 0.26 * k), 0.0, 0.48);
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 7. Sculpted Geometry Assembly for the 4 Sky-Ship Docks & Siege War-Engines
// ============================================================================

interface HarborCraneGeoSet {
  quayBase: THREE.BufferGeometry;
  gantryBoom: THREE.BufferGeometry;
  sheaveWheel: THREE.BufferGeometry;
  lanternGlow: THREE.BufferGeometry;
  lanternHalo: THREE.BufferGeometry;
  hoistCable: THREE.BufferGeometry;
  cargoGondola: THREE.BufferGeometry;
}

interface SkySkiffGeoSet {
  dockBase: THREE.BufferGeometry;
  beaconGlow: THREE.BufferGeometry;
  tetherCables: THREE.BufferGeometry;
  skiffHull: THREE.BufferGeometry;
  skiffTrimGlow: THREE.BufferGeometry;
  thrusterRing: THREE.BufferGeometry;
  thrusterPlume: THREE.BufferGeometry;
}

interface SiegeBallistaGeoSet {
  parapetBase: THREE.BufferGeometry;
  turntableCarriage: THREE.BufferGeometry;
  stockAndArms: THREE.BufferGeometry;
  winchDrum: THREE.BufferGeometry;
  boltShaft: THREE.BufferGeometry;
  boltCore: THREE.BufferGeometry;
  boltAura: THREE.BufferGeometry;
}

interface RiftWinchGeoSet {
  pierAndDavits: THREE.BufferGeometry;
  davitRunes: THREE.BufferGeometry;
  capstanDrum: THREE.BufferGeometry;
  overheadSheave: THREE.BufferGeometry;
  verticalChain: THREE.BufferGeometry;
  obsidianAnchor: THREE.BufferGeometry;
  anchorRunes: THREE.BufferGeometry;
  arcWisps: THREE.BufferGeometry;
}

interface AllSkyDockGeoSets {
  crane: HarborCraneGeoSet;
  skiff: SkySkiffGeoSet;
  ballista: SiegeBallistaGeoSet;
  rift: RiftWinchGeoSet;
  all: THREE.BufferGeometry[];
}

// ----------------------------------------------------------------------------
// 7A. Harbor Gondola Crane (`harbor_gondola_crane`, ~3.90m W x 4.45m H)
// ----------------------------------------------------------------------------
function buildHarborCraneGeos(): HarborCraneGeoSet {
  // 1. Static Grounded Wharf Quay (`minY = 0.0000`, `y = 0..0.58m`)
  const quayParts: THREE.BufferGeometry[] = [];

  // Tier 1 main stepped chamfered harbor granite wharf quay
  placeTonePart(
    quayParts,
    buildRawChamferedBlock(3.52, 0.3, 2.86, 0.14, { topTaperX: 0.96, topTaperZ: 0.96 }),
    TONE.harborGranite,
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
  // Darkened waterline ashlar foundation apron flush at y = 0.0000
  placeTonePart(
    quayParts,
    buildRawChamferedBlock(3.74, 0.14, 3.06, 0.12),
    TONE.quayDarkStone,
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
  // Front wharf timber bumper fenders along +Z edge
  for (let i = -1; i <= 1; i++) {
    placeTonePart(
      quayParts,
      buildRawChamferedBlock(0.92, 0.24, 0.18, 0.04),
      TONE.weatheredOak,
      i * 1.08,
      0.03,
      1.46,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
  }
  // Raised ashlar stone coping slabs on deck corners
  placeTonePart(
    quayParts,
    buildRawChamferedBlock(3.26, 0.06, 2.6, 0.08),
    TONE.harborAshlar,
    0,
    0.28,
    0,
  );

  // Tier 2 octagonal masonry turntable plinth centered at z = -0.25
  placeTonePart(
    quayParts,
    buildRawTurnedLoft(
      [
        { y: 0.28, rx: 1.16, rz: 1.16 },
        { y: 0.36, rx: 1.12, rz: 1.12 },
        { y: 0.48, rx: 1.02, rz: 1.02 },
        { y: 0.54, rx: 0.96, rz: 0.96 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.harborAshlar,
    0,
    0,
    -0.25,
  );
  // Grounded bronze turntable bearing collar ring + 8 bolted lugs
  placeTonePart(
    quayParts,
    buildRawFacetedRing(0.88, 0.065, 8, 24, 0.9),
    TONE.marineBronze,
    0,
    0.55,
    -0.25,
  );
  for (let b = 0; b < 8; b++) {
    const a = (b / 8) * TAU;
    placeTonePart(
      quayParts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.055 },
          { y: 0.08, rx: 0.042 },
        ],
        6,
      ),
      TONE.forgedIron,
      Math.cos(a) * 0.94,
      0.51,
      -0.25 + Math.sin(a) * 0.94,
    );
  }

  // 2 Cast-Iron Mooring Bollards & Bronze Mooring Rings (front-left & front-right wharf corners)
  for (const sx of [-1, 1] as const) {
    const bx = sx * 1.34;
    const bz = 1.04;
    placeTonePart(
      quayParts,
      buildRawTurnedLoft(
        [
          { y: 0.32, rx: 0.22 },
          { y: 0.38, rx: 0.19 },
          { y: 0.42, rx: 0.13 },
          { y: 0.62, rx: 0.125 },
          { y: 0.67, rx: 0.18 },
          { y: 0.72, rx: 0.165 },
          { y: 0.75, rx: 0.09 },
        ],
        10,
      ),
      TONE.darkIron,
      bx,
      0,
      bz,
    );
    // Horizontal iron cross-pin on bollard
    placeTonePart(
      quayParts,
      buildRawTurnedLoft(
        [
          { y: -0.2, rx: 0.032 },
          { y: 0.2, rx: 0.032 },
        ],
        8,
      ),
      TONE.forgedIron,
      bx,
      0.56,
      bz,
      0,
      0,
      Math.PI * 0.5,
    );
    // Bronze mooring ring mounted on +Z quay face
    placeTonePart(
      quayParts,
      buildRawFacetedRing(0.11, 0.024, 6, 14),
      TONE.marineBronze,
      bx * 0.74,
      0.22,
      1.52,
      Math.PI * 0.42,
      0,
      0,
    );
    placeTonePart(
      quayParts,
      buildRawTurnedLoft(
        [
          { y: -0.05, rx: 0.055 },
          { y: 0.05, rx: 0.055 },
        ],
        8,
      ),
      TONE.forgedIron,
      bx * 0.74,
      0.28,
      1.47,
      Math.PI * 0.5,
      0,
      0,
    );
  }

  // Coiled dockside hemp hawser rope pile (west quay deck)
  for (let layer = 0; layer < 3; layer++) {
    placeTonePart(
      quayParts,
      buildRawFacetedRing(0.24 - layer * 0.035, 0.042, 7, 18, 0.9),
      TONE.hempRope,
      -1.28,
      0.37 + layer * 0.068,
      0.22,
    );
  }
  // Dockside iron-hooped cargo supply barrel (east rear quay corner)
  placeTonePart(
    quayParts,
    buildRawTurnedLoft(
      [
        { y: 0.33, rx: 0.22 },
        { y: 0.48, rx: 0.27 },
        { y: 0.64, rx: 0.27 },
        { y: 0.79, rx: 0.22 },
      ],
      10,
    ),
    TONE.cargoOak,
    1.34,
    0,
    -0.84,
  );
  for (const hy of [0.43, 0.69]) {
    placeTonePart(
      quayParts,
      buildRawFacetedRing(0.265, 0.018, 6, 16, 1.2),
      TONE.forgedIron,
      1.34,
      hy,
      -0.84,
    );
  }

  const quayBase = mergeSculptedGeos(quayParts, true, false, true);

  // 2. Articulated Rotating Gantry Mast + Counterweighted Jib Boom (isotropicGuard = true!)
  // Local origin at craneSlewPivot = (0, 0.56, -0.25)
  const boomParts: THREE.BufferGeometry[] = [];

  // Heavy turntable carriage deck plate & iron rim
  placeTonePart(
    boomParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.86 },
        { y: 0.14, rx: 0.84 },
        { y: 0.18, rx: 0.78 },
      ],
      12,
    ),
    TONE.forgedIron,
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
  // Deck winch housing drum at rear of turntable
  placeTonePart(
    boomParts,
    buildRawTurnedLoft(
      [
        { y: -0.34, rx: 0.18 },
        { y: -0.28, rx: 0.14 },
        { y: 0.28, rx: 0.14 },
        { y: 0.34, rx: 0.18 },
      ],
      12,
    ),
    TONE.marineBronze,
    0,
    0.38,
    -0.54,
    0,
    0,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  placeTonePart(
    boomParts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.165 },
        { y: 0.22, rx: 0.165 },
      ],
      12,
    ),
    TONE.hempRope,
    0,
    0.38,
    -0.54,
    0,
    0,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      boomParts,
      buildRawChamferedBlock(0.1, 0.42, 0.32, 0.025, { topTaperZ: 0.7 }),
      TONE.darkIron,
      sx * 0.38,
      0.14,
      -0.54,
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

  // Twin Chamfered Oak A-Frame Gantry Legs rising from turntable to kingpost crown (local y = 0.14..2.98)
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      boomParts,
      buildRawSweptRib(
        [
          [sx * 0.56, 0.12, -0.08],
          [sx * 0.44, 1.05, -0.05],
          [sx * 0.3, 2.02, -0.02],
          [sx * 0.16, 2.96, 0.02],
        ],
        [0.11, 0.1, 0.09, 0.085],
        [0.11, 0.1, 0.09, 0.085],
        { refAxis: [0, 0, 1] },
      ),
      TONE.weatheredOak,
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
    // Forged-iron gusset footing & mid-straps on A-frame legs
    placeTonePart(
      boomParts,
      buildRawChamferedBlock(0.26, 0.22, 0.28, 0.03),
      TONE.forgedIron,
      sx * 0.56,
      0.12,
      -0.08,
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
  // 3 Horizontal oak cross-ties + iron collar plates on A-frame
  for (const [cy, cw] of [
    [0.86, 0.92],
    [1.64, 0.72],
    [2.38, 0.54],
  ] as const) {
    placeTonePart(
      boomParts,
      buildRawChamferedBlock(cw, 0.13, 0.16, 0.028),
      TONE.weatheredOak,
      0,
      cy,
      -0.03,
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
      boomParts,
      buildRawChamferedBlock(cw + 0.06, 0.05, 0.19, 0.015),
      TONE.forgedIron,
      0,
      cy + 0.04,
      -0.03,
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
  // Rear raking oak & iron backstay strut
  placeTonePart(
    boomParts,
    buildRawSweptRib(
      [
        [0, 0.14, -0.74],
        [0, 1.48, -0.42],
        [0, 2.86, -0.06],
      ],
      [0.09, 0.08, 0.075],
      [0.09, 0.08, 0.075],
      { refAxis: [1, 0, 0] },
    ),
    TONE.weatheredOak,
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

  // Bolted Bronze Kingpost Cap (local y = 2.86..3.26, world 3.42..3.82)
  placeTonePart(
    boomParts,
    buildRawTurnedLoft(
      [
        { y: 2.84, rx: 0.28, rz: 0.26 },
        { y: 2.98, rx: 0.25, rz: 0.24 },
        { y: 3.1, rx: 0.16, rz: 0.16 },
        { y: 3.24, rx: 0.04, rz: 0.04 },
      ],
      8,
    ),
    TONE.marineBronze,
    0,
    0,
    0.02,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Twin bronze crown sheave cheek plates
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      boomParts,
      buildRawChamferedBlock(0.045, 0.34, 0.34, 0.015),
      TONE.marineBronze,
      sx * 0.12,
      2.88,
      0.06,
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

  // Angled Counterweighted Jib Boom (twin chamfered oak spars from rear z = -1.18 to jib tip z = +1.80, local y = 1.88..3.84 -> world 2.44..4.40)
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      boomParts,
      buildRawSweptRib(
        [
          [sx * 0.16, 1.88, -1.18],
          [sx * 0.16, 2.52, 0.02],
          [sx * 0.13, 3.18, 0.92],
          [sx * 0.1, 3.82, 1.8],
        ],
        [0.078, 0.088, 0.082, 0.072],
        [0.092, 0.102, 0.094, 0.08],
        { refAxis: [1, 0, 0] },
      ),
      TONE.weatheredOak,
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
    // Forged-iron diagonal truss brace supporting jib underside
    placeTonePart(
      boomParts,
      buildRawSweptRib(
        [
          [sx * 0.28, 1.54, 0.08],
          [sx * 0.14, 3.1, 0.92],
        ],
        [0.048, 0.042],
        [0.052, 0.045],
        { refAxis: [1, 0, 0] },
      ),
      TONE.forgedIron,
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
    // Bronze jib-head cheek plates holding the tip sheave (local z = 1.76, y = 3.74)
    placeTonePart(
      boomParts,
      buildRawChamferedBlock(0.045, 0.34, 0.36, 0.015),
      TONE.marineBronze,
      sx * 0.11,
      3.56,
      1.76,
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
  // Forged-iron jib cross-battens & tip finial cap (reaches world y = 4.45m!)
  for (const [bz, by] of [
    [-0.62, 2.18],
    [0.54, 2.86],
    [1.36, 3.48],
  ] as const) {
    placeTonePart(
      boomParts,
      buildRawChamferedBlock(0.42, 0.09, 0.12, 0.02),
      TONE.forgedIron,
      0,
      by,
      bz,
      -0.46,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );
  }
  placeTonePart(
    boomParts,
    buildRawBipyramid(0.075, 0.075, 0.2, 0.06, 6),
    TONE.lanternBrass,
    0,
    3.68,
    1.86,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );

  // Stone-and-Iron Rear Counterweight Block hanging cleanly at local z = -1.16, y = 1.38..2.06 (world y = 1.94..2.62)
  placeTonePart(
    boomParts,
    buildRawChamferedBlock(0.68, 0.62, 0.56, 0.06),
    TONE.harborGranite,
    0,
    1.36,
    -1.16,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  for (const sx of [-0.24, 0.24]) {
    placeTonePart(
      boomParts,
      buildRawChamferedBlock(0.07, 0.66, 0.6, 0.015),
      TONE.forgedIron,
      sx,
      1.34,
      -1.16,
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

  // Taut Hoist Ropes (winch -> crown sheave -> jib tip sheave + kingpost stay cables)
  placeTonePart(
    boomParts,
    buildRawCurvedTube(
      [
        [0, 0.44, -0.54],
        [0, 3.04, 0.02],
        [0, 3.8, 1.76],
      ],
      0.024,
      7,
    ),
    TONE.hempRope,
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
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      boomParts,
      buildRawCurvedTube(
        [
          [sx * 0.14, 3.06, 0.02],
          [sx * 0.11, 3.84, 1.72],
        ],
        0.016,
        6,
      ),
      TONE.darkIron,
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

  // Brass Harbor Signal Lantern Housing hanging from front mast crown bracket (local z = +0.52, y = 2.18..2.66)
  placeTonePart(
    boomParts,
    buildRawCurvedTube(
      [
        [0, 2.52, 0.06],
        [0, 2.72, 0.34],
        [0, 2.62, 0.52],
      ],
      0.024,
      7,
    ),
    TONE.marineBronze,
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
  // Lantern top cap & base cup
  placeTonePart(
    boomParts,
    buildRawTurnedLoft(
      [
        { y: 2.46, rx: 0.16 },
        { y: 2.54, rx: 0.12 },
        { y: 2.63, rx: 0.04 },
      ],
      8,
    ),
    TONE.lanternBrass,
    0,
    0,
    0.52,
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
    boomParts,
    buildRawTurnedLoft(
      [
        { y: 2.12, rx: 0.05 },
        { y: 2.2, rx: 0.14 },
        { y: 2.25, rx: 0.15 },
      ],
      8,
    ),
    TONE.lanternBrass,
    0,
    0,
    0.52,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * TAU + Math.PI * 0.25;
    placeTonePart(
      boomParts,
      buildRawTurnedLoft(
        [
          { y: 2.22, rx: 0.015 },
          { y: 2.48, rx: 0.015 },
        ],
        6,
      ),
      TONE.lanternBrass,
      Math.cos(a) * 0.12,
      0,
      0.52 + Math.sin(a) * 0.12,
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

  const gantryBoom = mergeSculptedGeos(boomParts, true, true);

  // 3. Rotating Grooved Bronze Pulley Sheave (shared between crown & jib tip, isotropicGuard = true)
  const sheaveParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    sheaveParts,
    buildRawGroovedSheave(0.18, 0.12, 16),
    TONE.marineBronze,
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
    sheaveParts,
    buildRawTurnedLoft(
      [
        { y: -0.14, rx: 0.036 },
        { y: 0.14, rx: 0.036 },
      ],
      8,
    ),
    TONE.forgedIron,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  const sheaveWheel = mergeSculptedGeos(sheaveParts, true, true);

  // 4. Harbor Signal Lantern Glowing Flame Core & Halo
  const lanternGlowParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    lanternGlowParts,
    buildRawBipyramid(0.088, 0.088, 0.12, 0.11, 8),
    [0.9, 0.84, 0.62],
    [0.86, 0.62, 0.26],
    0,
    2.35,
    0.52,
  );
  const lanternGlow = mergeSculptedGeos(lanternGlowParts, false, false);
  const lanternHalo = transformGeo(buildLanternHaloGeo(0.24, 10, 14), 0, 2.35, 0.52);

  // 5. Hoist Cable (unit length 1.0 down -Y from jib tip sheave, isotropicGuard = true)
  const cableParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    cableParts,
    buildRawTurnedLoft(
      [
        { y: -1.0, rx: 0.024 },
        { y: 0.0, rx: 0.024 },
      ],
      8,
    ),
    TONE.hempRope,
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
  const hoistCable = mergeSculptedGeos(cableParts, true, true);

  // 6. Suspended Iron-Banded Cargo Gondola Crate/Sling (origin at crane hook y = 0, extends down to y = -1.12)
  const gondolaParts: THREE.BufferGeometry[] = [];
  // Forged-iron hook block & oak spreader yoke
  placeTonePart(
    gondolaParts,
    buildRawChamferedBlock(0.16, 0.2, 0.14, 0.03),
    TONE.forgedIron,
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
    gondolaParts,
    buildRawChamferedBlock(0.74, 0.1, 0.14, 0.024),
    TONE.weatheredOak,
    0,
    -0.22,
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
  // 4 Taut Rope Slings from spreader yoke down to cargo gondola corner rings
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      placeTonePart(
        gondolaParts,
        buildRawCurvedTube(
          [
            [sx * 0.28, -0.2, sz * 0.04],
            [sx * 0.54, -0.62, sz * 0.4],
          ],
          0.019,
          6,
        ),
        TONE.hempRope,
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
        gondolaParts,
        buildRawFacetedRing(0.045, 0.014, 6, 10),
        TONE.marineBronze,
        sx * 0.54,
        -0.63,
        sz * 0.4,
        Math.PI * 0.5,
        0,
        0,
        1,
        1,
        1,
        false,
        true,
      );
    }
  }
  // Gondola wooden pallet tray & main iron-banded cargo crate (local y = -1.12..-0.60)
  placeTonePart(
    gondolaParts,
    buildRawChamferedBlock(1.16, 0.12, 0.88, 0.03),
    TONE.weatheredOak,
    0,
    -1.12,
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
    gondolaParts,
    buildRawChamferedBlock(0.96, 0.44, 0.72, 0.04),
    TONE.cargoOak,
    0,
    -1.02,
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
  // Riveted dark-iron corner bands strapping the cargo crate
  for (const sx of [-0.46, 0.46]) {
    placeTonePart(
      gondolaParts,
      buildRawChamferedBlock(0.08, 0.48, 0.76, 0.015),
      TONE.forgedIron,
      sx,
      -1.04,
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
  // Tied canvas supply roll tucked cleanly atop the cargo crate
  placeTonePart(
    gondolaParts,
    buildRawTurnedLoft(
      [
        { y: -0.36, rx: 0.13 },
        { y: 0.0, rx: 0.15 },
        { y: 0.36, rx: 0.13 },
      ],
      10,
    ),
    TONE.cargoCanvas,
    -0.06,
    -0.5,
    -0.08,
    0,
    0.2,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  const cargoGondola = mergeSculptedGeos(gondolaParts, true, true);

  return {
    quayBase,
    gantryBoom,
    sheaveWheel,
    lanternGlow,
    lanternHalo,
    hoistCable,
    cargoGondola,
  };
}

// ----------------------------------------------------------------------------
// 7B. Sky-Skiff Mooring (`sky_skiff_mooring`, ~4.10m W x 3.60m H)
// ----------------------------------------------------------------------------
function buildSkySkiffGeos(): SkySkiffGeoSet {
  // 1. Static Grounded Octagonal Limestone & Gold Mooring Dock + Gangway + Aether-Spire Pylon (`minY = 0.0000`)
  const dockParts: THREE.BufferGeometry[] = [];
  const dockX = -0.68;
  const dockZ = -0.06;

  // Stepped octagonal carved limestone mooring dock (y = 0.00..0.58)
  placeTonePart(
    dockParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.42, rz: 1.42 },
        { y: 0.18, rx: 1.38, rz: 1.38 },
        { y: 0.22, rx: 1.28, rz: 1.28 },
        { y: 0.52, rx: 1.24, rz: 1.24 },
        { y: 0.58, rx: 1.18, rz: 1.18 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.alabasterMid,
    dockX,
    0,
    dockZ,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  // Brushed-gold fascia trim ring & inlaid octagonal compass-rose deck medallion
  placeTonePart(
    dockParts,
    buildRawFacetedRing(1.23, 0.048, 8, 8, 0.9),
    TONE.brushedGold,
    dockX,
    0.53,
    dockZ,
    0,
    Math.PI / 8,
    0,
  );
  placeTonePart(
    dockParts,
    buildRawFacetedRing(0.68, 0.025, 6, 16, 0.55),
    TONE.brushedGold,
    dockX,
    0.585,
    dockZ,
  );
  // Fluted corner pilaster buttresses around dock perimeter (flush minY = 0)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    placeTonePart(
      dockParts,
      buildRawChamferedBlock(0.18, 0.54, 0.22, 0.04, { topTaperX: 0.85, topTaperZ: 0.85 }),
      TONE.alabasterLight,
      dockX + Math.cos(a) * 1.26,
      0,
      dockZ + Math.sin(a) * 1.26,
      0,
      -a + Math.PI * 0.5,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // Sloped Beveled Timber-and-Gold Boarding Gangway Ramp touching flush at y = 0.0000
  // Connects dock front edge (z = +1.00, y = 0.54) to ground (z = +1.96, y = 0.00)
  // Note: refAxis [0, 1, 0] puts halfWidths along horizontal X and halfThicknesses along deck normal!
  const rampPts: readonly (readonly [number, number, number])[] = [
    [dockX, 0.52, dockZ + 1.02],
    [dockX, 0.27, dockZ + 1.5],
    [dockX, 0.04, dockZ + 1.96],
  ];
  placeTonePart(
    dockParts,
    buildRawSweptRib(rampPts, [0.46, 0.48, 0.5], [0.055, 0.055, 0.045], { refAxis: [0, 1, 0] }),
    TONE.deckTimber,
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
  // Transverse sculpted bronze grip treads across the sloped boarding gangway
  const rampPitch = Math.atan2(0.48, 0.94);
  for (let tr = 0; tr < 4; tr++) {
    const f = 0.16 + tr * 0.22;
    const ty = lerp(0.52, 0.04, f) + 0.048;
    const tz = lerp(dockZ + 1.02, dockZ + 1.96, f);
    placeTonePart(
      dockParts,
      buildRawChamferedBlock(0.84, 0.028, 0.055, 0.01),
      TONE.skyBronze,
      dockX,
      ty,
      tz,
      rampPitch,
      0,
      0,
      1,
      1,
      1,
      true,
    );
  }
  // Grounded stone apron toe-plate ensuring exact flush minY = 0.0000 at ramp base
  placeTonePart(
    dockParts,
    buildRawChamferedBlock(1.06, 0.08, 0.3, 0.03),
    TONE.alabasterLight,
    dockX,
    0,
    dockZ + 1.94,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  // Brushed-gold gangway side curbs & handrail stanchions
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      dockParts,
      buildRawSweptRib(
        [
          [dockX + sx * 0.48, 0.58, dockZ + 1.02],
          [dockX + sx * 0.5, 0.1, dockZ + 1.94],
        ],
        [0.045, 0.045],
        [0.065, 0.055],
        { refAxis: [0, 1, 0] },
      ),
      TONE.brushedGold,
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
    placeTonePart(
      dockParts,
      buildRawTurnedLoft(
        [
          { y: 0.54, rx: 0.04 },
          { y: 1.02, rx: 0.032 },
        ],
        8,
      ),
      TONE.brushedGold,
      dockX + sx * 0.48,
      0,
      dockZ + 1.04,
    );
    placeTonePart(
      dockParts,
      buildRawTurnedLoft(
        [
          { y: 0.04, rx: 0.04 },
          { y: 0.56, rx: 0.032 },
        ],
        8,
      ),
      TONE.brushedGold,
      dockX + sx * 0.5,
      0,
      dockZ + 1.9,
    );
    placeTonePart(
      dockParts,
      buildRawCurvedTube(
        [
          [dockX + sx * 0.48, 1.0, dockZ + 1.04],
          [dockX + sx * 0.5, 0.54, dockZ + 1.9],
        ],
        0.024,
        8,
      ),
      TONE.brushedGold,
    );
  }

  // Ornate Aether-Spire Mooring Pylon (x = -1.34, z = -0.58, y = 0.52..3.58)
  const pyX = -1.34;
  const pyZ = -0.58;
  placeTonePart(
    dockParts,
    buildRawTurnedLoft(
      [
        { y: 0.52, rx: 0.34, rz: 0.34 },
        { y: 0.72, rx: 0.28, rz: 0.28, fluteAmp: 0.06 },
        { y: 1.6, rx: 0.22, rz: 0.22, fluteAmp: 0.08 },
        { y: 2.55, rx: 0.18, rz: 0.18, fluteAmp: 0.07 },
        { y: 2.98, rx: 0.24, rz: 0.24 },
        { y: 3.06, rx: 0.21, rz: 0.21 },
      ],
      8,
      { fluteLobes: 8 },
    ),
    TONE.alabasterLight,
    pyX,
    0,
    pyZ,
  );
  // 3 Beveled gold collars on pylon shaft
  for (const [cy, cr] of [
    [0.82, 0.29],
    [1.82, 0.23],
    [2.98, 0.25],
  ] as const) {
    placeTonePart(
      dockParts,
      buildRawFacetedRing(cr, 0.036, 6, 12, 0.9),
      TONE.brushedGold,
      pyX,
      cy,
      pyZ,
    );
  }
  // Open 4-ribbed gold sky-beacon lantern crown cap (y = 3.04..3.58)
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * TAU + Math.PI * 0.25;
    placeTonePart(
      dockParts,
      buildRawSweptRib(
        [
          [pyX + Math.cos(a) * 0.19, 3.02, pyZ + Math.sin(a) * 0.19],
          [pyX + Math.cos(a) * 0.22, 3.28, pyZ + Math.sin(a) * 0.22],
          [pyX + Math.cos(a) * 0.04, 3.52, pyZ + Math.sin(a) * 0.04],
        ],
        [0.025, 0.022, 0.016],
        [0.025, 0.022, 0.016],
      ),
      TONE.brushedGold,
    );
  }
  placeTonePart(
    dockParts,
    buildRawBipyramid(0.06, 0.06, 0.14, 0.05, 6),
    TONE.brushedGold,
    pyX,
    3.48,
    pyZ,
  );

  // Curved Bronze Docking Clamps jutting from pylon toward the sky-skiff (+X)
  for (const cy of [1.74, 2.28]) {
    placeTonePart(
      dockParts,
      buildRawSweptRib(
        [
          [pyX + 0.16, cy, pyZ + 0.06],
          [pyX + 0.56, cy + 0.06, pyZ + 0.2],
          [pyX + 0.92, cy - 0.04, pyZ + 0.34],
        ],
        [0.055, 0.046, 0.038],
        [0.052, 0.044, 0.036],
        { refAxis: [0, 1, 0] },
      ),
      TONE.skyBronze,
    );
  }
  // Forward bronze mooring bollard on dock's starboard edge (facing skiff)
  placeTonePart(
    dockParts,
    buildRawTurnedLoft(
      [
        { y: 0.56, rx: 0.12 },
        { y: 0.78, rx: 0.085 },
        { y: 0.85, rx: 0.125 },
        { y: 0.9, rx: 0.06 },
      ],
      8,
    ),
    TONE.skyBronze,
    dockX + 0.88,
    0,
    dockZ + 0.54,
  );

  const dockBase = mergeSculptedGeos(dockParts, true, false, true);

  // 2. Sky-Beacon Glowing Crystal inside Pylon Crown
  const beaconGlowParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    beaconGlowParts,
    buildRawBipyramid(0.11, 0.11, 0.19, 0.17, 8),
    [0.64, 0.9, 0.9],
    [0.86, 0.78, 0.36],
    pyX,
    3.26,
    pyZ,
  );
  const beaconGlow = mergeSculptedGeos(beaconGlowParts, false, false);

  // 3. 2 Taut Braided Tether Cables (origin at dock pylon/bollard -> skiff mooring rings, isotropicGuard = true)
  const tetherParts: THREE.BufferGeometry[] = [];
  // Upper aft tether from upper docking clamp to skiff port aft cleat
  placeTonePart(
    tetherParts,
    buildRawCurvedTube(
      [
        [pyX + 0.9, 2.24, pyZ + 0.32],
        [0.02, 1.94, -0.34],
        [0.42, 1.66, -0.44],
      ],
      0.018,
      7,
    ),
    TONE.tetherCable,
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
  // Lower fore tether from starboard dock bollard to skiff port bow cleat
  placeTonePart(
    tetherParts,
    buildRawCurvedTube(
      [
        [dockX + 0.88, 0.8, dockZ + 0.54],
        [0.36, 1.18, 0.68],
        [0.54, 1.62, 0.84],
      ],
      0.018,
      7,
    ),
    TONE.tetherCable,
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
  const tetherCables = mergeSculptedGeos(tetherParts, true, true);

  // 4. Docked Streamlined Hovering Sky-Skiff Hull + Figurehead + Stabilizer Fins (local origin at skiffHoverPivot, isotropicGuard = true!)
  const skiffParts: THREE.BufferGeometry[] = [];

  // Swept wooden hull shell
  placeTonePart(
    skiffParts,
    buildRawSkiffHull(),
    TONE.skiffCedar,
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
  // Sculpted ventral keel fin rib underneath hull
  placeTonePart(
    skiffParts,
    buildRawSweptRib(
      [
        [0, -0.1, -1.24],
        [0, -0.3, -0.32],
        [0, -0.32, 0.36],
        [0, -0.16, 1.06],
        [0, 0.08, 1.38],
      ],
      [0.032, 0.042, 0.042, 0.034, 0.024],
      [0.055, 0.085, 0.08, 0.06, 0.04],
      { refAxis: [1, 0, 0] },
    ),
    TONE.skiffMahogany,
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
  // Beveled gold hull rubbing strakes along port & starboard gunwales
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      skiffParts,
      buildRawSweptRib(
        [
          [sx * 0.21, 0.24, -1.26],
          [sx * 0.45, 0.25, -0.58],
          [sx * 0.49, 0.24, 0.06],
          [sx * 0.37, 0.3, 0.7],
          [sx * 0.06, 0.44, 1.36],
        ],
        [0.028, 0.032, 0.032, 0.028, 0.024],
        [0.03, 0.034, 0.034, 0.03, 0.024],
        { refAxis: [0, 1, 0] },
      ),
      TONE.brushedGold,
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
  // Carved deck planking inlay & cockpit coaming
  placeTonePart(
    skiffParts,
    buildRawChamferedBlock(0.62, 0.05, 1.72, 0.04, { topTaperX: 0.92 }),
    TONE.deckTimber,
    0,
    0.19,
    0.04,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Open Helm Cockpit: turned mahogany binnacle & spoked brass ship's wheel (local z = -0.36)
  placeTonePart(
    skiffParts,
    buildRawTurnedLoft(
      [
        { y: 0.22, rx: 0.11 },
        { y: 0.56, rx: 0.075 },
        { y: 0.62, rx: 0.1 },
      ],
      8,
    ),
    TONE.skiffMahogany,
    0,
    0,
    -0.36,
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
    skiffParts,
    buildRawFacetedRing(0.19, 0.02, 6, 16),
    TONE.brushedGold,
    0,
    0.58,
    -0.44,
    Math.PI * 0.5,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  for (let sp = 0; sp < 6; sp++) {
    const a = (sp / 6) * TAU;
    placeTonePart(
      skiffParts,
      buildRawTurnedLoft(
        [
          { y: -0.24, rx: 0.012 },
          { y: 0.24, rx: 0.012 },
        ],
        6,
      ),
      TONE.brushedGold,
      0,
      0.58,
      -0.44,
      0,
      0,
      a,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // Swept brushed-gold aft taffrail
  placeTonePart(
    skiffParts,
    buildRawCurvedTube(
      [
        [-0.36, 0.44, -0.82],
        [-0.24, 0.48, -1.2],
        [0, 0.5, -1.26],
        [0.24, 0.48, -1.2],
        [0.36, 0.44, -0.82],
      ],
      0.02,
      7,
    ),
    TONE.brushedGold,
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
  for (const [rx, rz] of [
    [-0.35, -0.84],
    [-0.22, -1.18],
    [0.22, -1.18],
    [0.35, -0.84],
  ] as const) {
    placeTonePart(
      skiffParts,
      buildRawTurnedLoft(
        [
          { y: 0.22, rx: 0.018 },
          { y: 0.47, rx: 0.015 },
        ],
        6,
      ),
      TONE.brushedGold,
      rx,
      0,
      rz,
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

  // Sculpted Gilded Winged Prow Figurehead (local z = +1.32..+1.84, y = 0.28..0.76)
  placeTonePart(
    skiffParts,
    buildRawSweptRib(
      [
        [0, 0.3, 1.24],
        [0, 0.46, 1.56],
        [0, 0.62, 1.84],
      ],
      [0.05, 0.036, 0.014],
      [0.065, 0.048, 0.016],
      { refAxis: [1, 0, 0] },
    ),
    TONE.brushedGold,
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
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      skiffParts,
      buildRawSweptRib(
        [
          [sx * 0.04, 0.42, 1.48],
          [sx * 0.16, 0.56, 1.32],
          [sx * 0.24, 0.72, 1.06],
        ],
        [0.022, 0.048, 0.018],
        [0.042, 0.026, 0.014],
        { refAxis: [0, 1, 0] },
      ),
      TONE.brushedGold,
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

  // Twin Swept Sculpted Fabric/Aether Stabilizer Fins (deep azure-cream ribbed wings)
  for (const sx of [-1, 1] as const) {
    // Main azure cambered sail fin panel
    placeTonePart(
      skiffParts,
      buildRawStabilizerFin(sx),
      TONE.sailAzure,
      sx * 0.42,
      0.08,
      -0.02,
      0,
      0,
      0,
      0.86,
      1,
      1,
      false,
      true,
    );
    // Cream accent inner trim band along fin chord
    placeTonePart(
      skiffParts,
      buildRawStabilizerFin(sx),
      TONE.sailCream,
      sx * 0.42,
      0.085,
      -0.08,
      0,
      0,
      0,
      0.56,
      1.08,
      0.66,
      false,
      true,
    );
    // Gold-bronze leading-edge spar & 2 structural wing ribs
    placeTonePart(
      skiffParts,
      buildRawSweptRib(
        [
          [sx * 0.42, 0.08, 0.32],
          [sx * 0.84, 0.16, 0.12],
          [sx * 1.24, 0.28, -0.18],
        ],
        [0.032, 0.026, 0.016],
        [0.028, 0.022, 0.014],
        { refAxis: [0, 1, 0] },
      ),
      TONE.brushedGold,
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
    // Aft bronze thruster nacelle mount strut
    placeTonePart(
      skiffParts,
      buildRawSweptRib(
        [
          [sx * 0.24, 0.08, -1.04],
          [sx * 0.46, 0.14, -1.16],
        ],
        [0.042, 0.036],
        [0.042, 0.036],
        { refAxis: [0, 1, 0] },
      ),
      TONE.skyBronze,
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
    // Outer fixed thruster shroud cowl around gyro-ring
    placeTonePart(
      skiffParts,
      buildRawFacetedRing(0.21, 0.032, 8, 16, 1.35),
      TONE.skyBronze,
      sx * 0.46,
      0.14,
      -1.18,
      Math.PI * 0.5,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );
  }

  const skiffHull = mergeSculptedGeos(skiffParts, true, true);

  // 5. Skiff Luminous Hull Aether Trim & Helm Compass Crystal
  const trimGlowParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1] as const) {
    placeLuminousPart(
      trimGlowParts,
      buildRawCurvedTube(
        [
          [sx * 0.36, 0.06, -0.78],
          [sx * 0.46, 0.05, 0.08],
          [sx * 0.3, 0.16, 0.88],
        ],
        0.016,
        6,
      ),
      [0.52, 0.9, 0.9],
      [0.32, 0.72, 0.88],
    );
  }
  placeLuminousPart(
    trimGlowParts,
    buildRawBipyramid(0.055, 0.055, 0.08, 0.05, 6),
    [0.72, 0.9, 0.9],
    [0.86, 0.76, 0.36],
    0,
    0.66,
    -0.36,
  );
  const skiffTrimGlow = mergeSculptedGeos(trimGlowParts, false, false);

  // 6. Spinning Beveled Bronze Gyro-Thruster Ring + Turbine Blades (isotropicGuard = true!)
  const ringParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    ringParts,
    buildRawFacetedRing(0.165, 0.022, 6, 14, 1.0),
    TONE.brushedGold,
    0,
    0,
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
  // Central turbine spinner hub
  placeTonePart(
    ringParts,
    buildRawBipyramid(0.055, 0.055, 0.09, 0.07, 6),
    TONE.brushedGold,
    0,
    0,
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
  // 6 angled bronze turbine blades
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * TAU;
    placeTonePart(
      ringParts,
      buildRawChamferedBlock(0.048, 0.14, 0.018, 0.008),
      TONE.skyBronze,
      Math.cos(a) * 0.09,
      Math.sin(a) * 0.09,
      0,
      0.34,
      0,
      a - Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  const thrusterRing = mergeSculptedGeos(ringParts, true, true);

  // 7. Cyan-Gold Plasma Thruster Plume Cone (extending -Z behind thruster ring)
  const thrusterPlume = buildThrusterPlumeGeo(0.86, 20, 8);

  return {
    dockBase,
    beaconGlow,
    tetherCables,
    skiffHull,
    skiffTrimGlow,
    thrusterRing,
    thrusterPlume,
  };
}

// ----------------------------------------------------------------------------
// 7C. Siege Sun Ballista (`siege_sun_ballista`, ~3.25m W x 2.85m H)
// ----------------------------------------------------------------------------
function buildSiegeBallistaGeos(): SiegeBallistaGeoSet {
  // 1. Terraced Fortress Stone Parapet Mount (`minY = 0.0000`, `y = 0..0.68m`) + Spare Solar Bolt Quiver
  const parapetParts: THREE.BufferGeometry[] = [];

  // Tier 1 broad octagonal bastion granite base (flush minY = 0.0000)
  placeTonePart(
    parapetParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.62, rz: 1.62 },
        { y: 0.14, rx: 1.56, rz: 1.56 },
        { y: 0.34, rx: 1.44, rz: 1.44 },
        { y: 0.4, rx: 1.38, rz: 1.38 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.bastionGranite,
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
  // Corner iron anchor brackets around tier 1 base
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    placeTonePart(
      parapetParts,
      buildRawChamferedBlock(0.2, 0.32, 0.24, 0.035, { topTaperX: 0.78, topTaperZ: 0.78 }),
      TONE.bastionIron,
      Math.cos(a) * 1.46,
      0,
      Math.sin(a) * 1.46,
      0,
      -a + Math.PI * 0.5,
      0,
      1,
      1,
      1,
      true,
    );
  }
  // Low front parapet embrasure merlons along +Z arc
  for (const ang of [-0.58, 0.0, 0.58]) {
    placeTonePart(
      parapetParts,
      buildRawChamferedBlock(0.56, 0.3, 0.26, 0.045, { topTaperX: 0.9 }),
      TONE.bastionDarkStone,
      Math.sin(ang) * 1.24,
      0.38,
      Math.cos(ang) * 1.24,
      0,
      ang,
      0,
    );
  }
  // Tier 2 circular fortress turntable drum (y = 0.38..0.68) + bronze azimuth gear ring + iron pintle
  placeTonePart(
    parapetParts,
    buildRawTurnedLoft(
      [
        { y: 0.36, rx: 1.04, rz: 1.04 },
        { y: 0.62, rx: 0.94, rz: 0.94 },
        { y: 0.68, rx: 0.88, rz: 0.88 },
      ],
      16,
    ),
    TONE.bastionDarkStone,
  );
  placeTonePart(
    parapetParts,
    buildRawFacetedRing(0.84, 0.048, 8, 24, 0.85),
    TONE.antiqueBronze,
    0,
    0.68,
    0,
  );
  placeTonePart(
    parapetParts,
    buildRawTurnedLoft(
      [
        { y: 0.66, rx: 0.22 },
        { y: 0.96, rx: 0.16 },
        { y: 1.02, rx: 0.12 },
      ],
      10,
    ),
    TONE.bastionIron,
  );

  // Stacked Spare Solar Siege Bolts in a Side Quiver (rear-left parapet terrace)
  const qx = -1.04;
  const qz = -0.64;
  placeTonePart(
    parapetParts,
    buildRawTurnedLoft(
      [
        { y: 0.38, rx: 0.2 },
        { y: 0.58, rx: 0.22 },
        { y: 0.94, rx: 0.25 },
      ],
      8,
    ),
    TONE.siegeOak,
    qx,
    0,
    qz,
    0.16,
    0.35,
    0.12,
  );
  for (const qy of [0.54, 0.84]) {
    placeTonePart(
      parapetParts,
      buildRawFacetedRing(0.24, 0.02, 6, 12),
      TONE.antiqueBronze,
      qx,
      qy,
      qz,
      0.16,
      0.35,
      0.12,
    );
  }
  for (let b = 0; b < 3; b++) {
    const ba = (b / 3) * TAU + 0.4;
    const ox = qx + Math.cos(ba) * 0.085;
    const oz = qz + Math.sin(ba) * 0.085;
    placeTonePart(
      parapetParts,
      buildRawTurnedLoft(
        [
          { y: 0.64, rx: 0.03 },
          { y: 1.24, rx: 0.028 },
        ],
        6,
      ),
      TONE.antiqueBronze,
      ox,
      0,
      oz,
      0.16,
      0.35,
      0.12,
    );
    placeTonePart(
      parapetParts,
      buildRawBipyramid(0.052, 0.052, 0.16, 0.05, 6),
      TONE.sunBronze,
      ox + 0.02,
      1.3,
      oz + 0.04,
      0.16,
      0.35,
      0.12,
    );
  }

  const parapetBase = mergeSculptedGeos(parapetParts, true, false, true);

  // 2. Rotating Turntable Carriage + Proud Notched Bronze Elevation Gear-Arc (local origin at y = 0.68, isotropicGuard = true!)
  const carriageParts: THREE.BufferGeometry[] = [];
  // Heavy turntable oak-and-iron circular chassis
  placeTonePart(
    carriageParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.8 },
        { y: 0.14, rx: 0.76 },
      ],
      12,
    ),
    TONE.bastionIron,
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
  // Twin splayed oak-and-iron trunnion A-frame cheeks rising to pitch axle (local y = 0.60 -> world 1.28)
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      carriageParts,
      buildRawChamferedBlock(0.16, 0.64, 0.72, 0.035, { topTaperZ: 0.56 }),
      TONE.siegeOak,
      sx * 0.34,
      0.1,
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
      carriageParts,
      buildRawFacetedRing(0.13, 0.032, 6, 12),
      TONE.antiqueBronze,
      sx * 0.42,
      0.6,
      0,
      0,
      0,
      Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // Proud Notched Bronze Elevation Gear-Arc sweeping cleanly under the rear stock
  const arcPts: [number, number, number][] = [];
  const arcRadius = 0.72;
  for (let i = 0; i <= 10; i++) {
    const ang = lerp(-0.42, 0.58, i / 10);
    arcPts.push([0, 0.6 - Math.sin(ang) * arcRadius, -Math.cos(ang) * arcRadius]);
  }
  placeTonePart(
    carriageParts,
    buildRawSweptRib(arcPts, [0.05, 0.05], [0.055, 0.055], { refAxis: [1, 0, 0] }),
    TONE.sunBronze,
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
  // Crisp sculpted gear teeth along the elevation quadrant arc
  for (let t = 0; t < 9; t++) {
    const ang = lerp(-0.34, 0.5, t / 8);
    const ty = 0.6 - Math.sin(ang) * (arcRadius + 0.055);
    const tz = -Math.cos(ang) * (arcRadius + 0.055);
    placeTonePart(
      carriageParts,
      buildRawChamferedBlock(0.085, 0.055, 0.055, 0.012),
      TONE.antiqueBronze,
      0,
      ty,
      tz,
      ang,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );
  }
  const turntableCarriage = mergeSculptedGeos(carriageParts, true, true);

  // 3. Elevating Ballista Stock + Shield Cheeks + Torsion Coil Drums + Curved Prod Arms + Bowstrings (local origin at y = 1.28, isotropicGuard = true!)
  const stockParts: THREE.BufferGeometry[] = [];

  // Heavy dark-oak & bronze-bound stock spine (z = -1.16..+1.04)
  placeTonePart(
    stockParts,
    buildRawChamferedBlock(0.36, 0.26, 2.22, 0.045, { topTaperX: 0.92 }),
    TONE.siegeOak,
    0,
    -0.06,
    -0.06,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Grooved central bronze-lined bolt trough rails (left & right guide cheeks flanking bolt shaft)
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      stockParts,
      buildRawChamferedBlock(0.08, 0.14, 2.1, 0.02),
      TONE.antiqueBronze,
      sx * 0.13,
      0.16,
      -0.02,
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
  // Heavy iron crosshead beam spanning the twin torsion coil cages (z = +0.62)
  placeTonePart(
    stockParts,
    buildRawChamferedBlock(1.42, 0.24, 0.34, 0.04),
    TONE.darkOakTrim,
    0,
    -0.08,
    0.62,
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
    stockParts,
    buildRawChamferedBlock(1.46, 0.16, 0.36, 0.03),
    TONE.bastionIron,
    0,
    0.58,
    0.62,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Upper solar sighting crest arch crowning the muzzle (gives heroic height ~2.75-2.85m!)
  placeTonePart(
    stockParts,
    buildRawSweptRib(
      [
        [-0.56, 0.68, 0.66],
        [-0.38, 1.06, 0.68],
        [0.0, 1.24, 0.72],
        [0.38, 1.06, 0.68],
        [0.56, 0.68, 0.66],
      ],
      [0.05, 0.055, 0.062, 0.055, 0.05],
      [0.045, 0.048, 0.052, 0.048, 0.045],
      { refAxis: [0, 0, 1] },
    ),
    TONE.sunBronze,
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
    stockParts,
    buildRawBipyramid(0.065, 0.065, 0.22, 0.08, 6),
    TONE.sunBronze,
    0,
    1.32,
    0.72,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );

  // Twin Vertical Bronze-Bound Twisted Sinew Torsion Coil Drums + Curved Composite Prod Arms + Heat-Vented Shield Cheeks
  for (const sx of [-1, 1] as const) {
    // Vertical bronze torsion frame uprights
    for (const dx of [-0.17, 0.17]) {
      placeTonePart(
        stockParts,
        buildRawChamferedBlock(0.065, 0.76, 0.22, 0.015),
        TONE.antiqueBronze,
        sx * 0.48 + dx,
        -0.08,
        0.62,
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
    // Twisted sinew torsion coil bundle (fluted twisted turned loft!)
    placeTonePart(
      stockParts,
      buildRawTurnedLoft(
        [
          { y: -0.02, rx: 0.145, fluteAmp: 0.11, twist: 0 },
          { y: 0.16, rx: 0.15, fluteAmp: 0.11, twist: 0.42 },
          { y: 0.38, rx: 0.15, fluteAmp: 0.11, twist: 0.84 },
          { y: 0.58, rx: 0.145, fluteAmp: 0.11, twist: 1.26 },
        ],
        12,
        { fluteLobes: 6 },
      ),
      TONE.sinewCord,
      sx * 0.48,
      0,
      0.62,
      0,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );
    // Ratcheting bronze tension cap nut atop each torsion drum
    placeTonePart(
      stockParts,
      buildRawTurnedLoft(
        [
          { y: 0.68, rx: 0.16 },
          { y: 0.8, rx: 0.13 },
          { y: 0.86, rx: 0.07 },
        ],
        8,
      ),
      TONE.sunBronze,
      sx * 0.48,
      0,
      0.62,
      0,
      0,
      0,
      1,
      1,
      1,
      false,
      true,
    );

    // Curved Composite Torsion Prod Arm sweeping outward to (±1.58, 0.28, 0.18)
    placeTonePart(
      stockParts,
      buildRawSweptRib(
        [
          [sx * 0.48, 0.26, 0.62],
          [sx * 0.86, 0.28, 0.56],
          [sx * 1.24, 0.3, 0.4],
          [sx * 1.56, 0.32, 0.18],
        ],
        [0.068, 0.058, 0.048, 0.036],
        [0.092, 0.078, 0.062, 0.042],
        { refAxis: [0, 1, 0] },
      ),
      TONE.siegeOak,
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
    // Bronze-tipped prod arm nock cap & reinforcing mid-sleeve
    placeTonePart(
      stockParts,
      buildRawBipyramid(0.052, 0.052, 0.12, 0.06, 6),
      TONE.sunBronze,
      sx * 1.58,
      0.32,
      0.16,
      0,
      sx * -0.6,
      sx * -Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
    placeTonePart(
      stockParts,
      buildRawChamferedBlock(0.14, 0.16, 0.12, 0.02),
      TONE.antiqueBronze,
      sx * 1.02,
      0.21,
      0.49,
      0,
      sx * -0.35,
      0,
      1,
      1,
      1,
      false,
      true,
    );

    // Taut Bowstring Cord from prod tip back to bolt nock trigger carriage
    placeTonePart(
      stockParts,
      buildRawCurvedTube(
        [
          [sx * 1.54, 0.32, 0.17],
          [sx * 0.78, 0.31, -0.22],
          [sx * 0.06, 0.3, -0.58],
        ],
        0.02,
        7,
      ),
      TONE.sinewCord,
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

    // Twin Heat-Vented Sculpted Antique-Bronze Shield Cheeks flanking front muzzle
    placeTonePart(
      stockParts,
      buildRawChamferedBlock(0.42, 0.9, 0.09, 0.035, { topTaperX: 0.78 }),
      TONE.antiqueBronze,
      sx * 0.54,
      -0.06,
      0.94,
      -0.14,
      sx * -0.44,
      sx * -0.08,
      1,
      1,
      1,
      false,
      true,
    );
    // Sculpted angled heat-vent louver ribs across each bronze shield cheek
    for (let lv = 0; lv < 3; lv++) {
      placeTonePart(
        stockParts,
        buildRawChamferedBlock(0.32, 0.06, 0.06, 0.015),
        TONE.sunBronze,
        sx * 0.55,
        0.18 + lv * 0.22,
        0.99,
        0.24,
        sx * -0.44,
        sx * -0.08,
        1,
        1,
        1,
        false,
        true,
      );
    }

    // Rear iron winch bracket cheek + ratchet pawl
    placeTonePart(
      stockParts,
      buildRawChamferedBlock(0.08, 0.34, 0.28, 0.02),
      TONE.bastionIron,
      sx * 0.22,
      0.06,
      -1.04,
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
  // Ratchet pawl & brass trigger release nut
  placeTonePart(
    stockParts,
    buildRawChamferedBlock(0.18, 0.12, 0.16, 0.025),
    TONE.sunBronze,
    0,
    0.22,
    -0.62,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
    true,
  );
  // Draw rope from trigger nut back to rear winch drum
  placeTonePart(
    stockParts,
    buildRawCurvedTube(
      [
        [0, 0.26, -0.64],
        [0, 0.25, -1.04],
      ],
      0.018,
      6,
    ),
    TONE.sinewCord,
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

  const stockAndArms = mergeSculptedGeos(stockParts, true, true);

  // 4. Cranked Rear Iron Winch Drum & Ratchet Wheel (local origin at winchDrumPivot, isotropicGuard = true!)
  const winchParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    winchParts,
    buildRawTurnedLoft(
      [
        { y: -0.22, rx: 0.12 },
        { y: -0.18, rx: 0.085 },
        { y: 0.18, rx: 0.085 },
        { y: 0.22, rx: 0.12 },
      ],
      10,
    ),
    TONE.bastionIron,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  // Coiled winch rope on barrel
  placeTonePart(
    winchParts,
    buildRawTurnedLoft(
      [
        { y: -0.14, rx: 0.105 },
        { y: 0.14, rx: 0.105 },
      ],
      10,
    ),
    TONE.sinewCord,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  // Twin bronze crank arms & handles on ±X
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      winchParts,
      buildRawTurnedLoft(
        [
          { y: -0.26, rx: 0.022 },
          { y: 0.26, rx: 0.022 },
        ],
        6,
      ),
      TONE.sunBronze,
      sx * 0.28,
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
      winchParts,
      buildRawTurnedLoft(
        [
          { y: -0.26, rx: 0.022 },
          { y: 0.26, rx: 0.022 },
        ],
        6,
      ),
      TONE.sunBronze,
      sx * 0.28,
      0,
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
  }
  const winchDrum = mergeSculptedGeos(winchParts, true, true);

  // 5. Massive Gold-Fletched Solar Siege Bolt Shaft (local origin at solarBoltPivot, isotropicGuard = true!)
  const boltParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    boltParts,
    buildRawTurnedLoft(
      [
        { y: -0.76, rx: 0.036 },
        { y: 0.88, rx: 0.044 },
        { y: 0.96, rx: 0.068 },
      ],
      8,
    ),
    TONE.bastionIron,
    0,
    0,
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
  // Ribbed bronze spearhead collar & 4 bronze spear-guard flanges cradling the blazing solar core
  for (let fl = 0; fl < 4; fl++) {
    const a = (fl / 4) * TAU + Math.PI * 0.25;
    placeTonePart(
      boltParts,
      buildRawSweptRib(
        [
          [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.86],
          [Math.cos(a) * 0.11, Math.sin(a) * 0.11, 1.06],
          [Math.cos(a) * 0.03, Math.sin(a) * 0.03, 1.38],
        ],
        [0.016, 0.022, 0.01],
        [0.02, 0.024, 0.012],
      ),
      TONE.sunBronze,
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
  // 3 Sculpted Sweeping Gold-Fletched Stabilizer Vanes at bolt tail
  for (let v = 0; v < 3; v++) {
    const a = (v / 3) * TAU + Math.PI * 0.5;
    placeTonePart(
      boltParts,
      buildRawSweptRib(
        [
          [Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.28],
          [Math.cos(a) * 0.13, Math.sin(a) * 0.13, -0.54],
          [Math.cos(a) * 0.16, Math.sin(a) * 0.16, -0.74],
        ],
        [0.012, 0.016, 0.01],
        [0.022, 0.048, 0.024],
      ),
      TONE.sunBronze,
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
  const boltShaft = mergeSculptedGeos(boltParts, true, true);

  // 6. Blazing Amber-Gold Solar Spearhead Core & Plasma Corona Sheath
  const boltCoreParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    boltCoreParts,
    buildRawBipyramid(0.088, 0.088, 0.52, 0.16, 8),
    [0.9, 0.84, 0.54],
    [0.9, 0.54, 0.16],
    0,
    0,
    1.08,
    Math.PI * 0.5,
    0,
    0,
  );
  const boltCore = mergeSculptedGeos(boltCoreParts, false, false);
  const boltAura = buildSolarBoltAuraGeo(0.86, 1.66, 20, 10);

  return {
    parapetBase,
    turntableCarriage,
    stockAndArms,
    winchDrum,
    boltShaft,
    boltCore,
    boltAura,
  };
}

// ----------------------------------------------------------------------------
// 7D. Rift Anchor Winch (`rift_anchor_winch`, ~3.45m W x 3.75m H)
// ----------------------------------------------------------------------------
function buildRiftWinchGeos(): RiftWinchGeoSet {
  // 1. Fractured Volcanic Basalt Anchorage Pier (`minY = 0.0000`) + 4 Spiked Pitons + Twin Arched Obsidian Davits
  const pierParts: THREE.BufferGeometry[] = [];

  // Asymmetric fractured volcanic charcoal-basalt pier (centered at z = -0.40, front edge ends at z = +0.74)
  placeTonePart(
    pierParts,
    buildRawChamferedBlock(2.96, 0.36, 2.26, 0.22, { topTaperX: 0.94, topTaperZ: 0.94 }),
    TONE.volcanicBasalt,
    0,
    0,
    -0.4,
    0,
    0,
    0,
    1,
    1,
    1,
    true,
  );
  // Secondary offset fractured basalt ledge strata for jagged volcanic silhouette
  placeTonePart(
    pierParts,
    buildRawChamferedBlock(2.64, 0.28, 1.98, 0.18, { topTaperX: 0.92, topTaperZ: 0.9 }),
    TONE.basaltMid,
    0.06,
    0.34,
    -0.44,
    0,
    0.04,
    0,
  );
  placeTonePart(
    pierParts,
    buildRawChamferedBlock(1.48, 0.22, 1.18, 0.14),
    TONE.volcanicBasalt,
    -0.86,
    0,
    -0.78,
    0,
    -0.14,
    0,
    1,
    1,
    1,
    true,
  );
  placeTonePart(
    pierParts,
    buildRawChamferedBlock(1.38, 0.24, 1.12, 0.14),
    TONE.volcanicBasalt,
    0.92,
    0,
    -0.62,
    0,
    0.16,
    0,
    1,
    1,
    1,
    true,
  );

  // 4 Heavy Spiked Forged-Iron Rock Pitons driven into the pier corners (minY = 0.0000)
  const pitons: readonly [number, number, number][] = [
    [-1.42, -1.24, -0.22],
    [1.42, -1.2, 0.22],
    [-1.36, 0.42, -0.18],
    [1.36, 0.42, 0.18],
  ];
  for (const [px, pz, tiltZ] of pitons) {
    placeTonePart(
      pierParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.17 },
          { y: 0.44, rx: 0.13 },
          { y: 0.78, rx: 0.085 },
          { y: 0.92, rx: 0.12 },
          { y: 1.0, rx: 0.04 },
        ],
        6,
      ),
      TONE.forgedAbyssIron,
      px,
      0,
      pz,
      0,
      0,
      tiltZ,
      1,
      1,
      1,
      true,
    );
    // Forged iron ring-eye on piton head
    placeTonePart(
      pierParts,
      buildRawFacetedRing(0.095, 0.022, 6, 12),
      TONE.darkRiftBronze,
      px - Math.sign(px) * 0.04,
      0.8,
      pz,
      Math.PI * 0.5,
      Math.sign(px) * 0.4,
      0,
    );
  }

  // Grounded bronze & iron capstan deck collar at z = -0.58
  placeTonePart(
    pierParts,
    buildRawTurnedLoft(
      [
        { y: 0.58, rx: 0.58 },
        { y: 0.68, rx: 0.5 },
      ],
      12,
    ),
    TONE.darkRiftBronze,
    0,
    0,
    -0.58,
  );

  // Twin Arched Obsidian-and-Iron Containment Davits sweeping over the abyssal pier edge to z = +1.18, y = 3.74m
  for (const sx of [-1, 1] as const) {
    // Basalt-and-iron davit footing plinth
    placeTonePart(
      pierParts,
      buildRawChamferedBlock(0.44, 0.54, 0.64, 0.06, { topTaperX: 0.84, topTaperZ: 0.84 }),
      TONE.pitchObsidian,
      sx * 0.84,
      0.46,
      -0.1,
    );
    // Dramatic curved obsidian davit arch spine
    placeTonePart(
      pierParts,
      buildRawSweptRib(
        [
          [sx * 0.84, 0.62, -0.14],
          [sx * 0.94, 1.56, -0.22],
          [sx * 0.88, 2.58, 0.02],
          [sx * 0.7, 3.38, 0.58],
          [sx * 0.44, 3.66, 1.18],
        ],
        [0.14, 0.135, 0.125, 0.11, 0.095],
        [0.19, 0.18, 0.165, 0.14, 0.115],
        { refAxis: [1, 0, 0] },
      ),
      TONE.pitchObsidian,
    );
    // Beveled antique-gold & iron outer containment crest spine along each davit
    placeTonePart(
      pierParts,
      buildRawSweptRib(
        [
          [sx * 0.98, 1.16, -0.34],
          [sx * 1.0, 2.52, -0.12],
          [sx * 0.78, 3.48, 0.54],
          [sx * 0.46, 3.74, 1.22],
        ],
        [0.042, 0.048, 0.044, 0.036],
        [0.065, 0.072, 0.064, 0.046],
        { refAxis: [1, 0, 0] },
      ),
      TONE.antiqueRiftGold,
    );
    // Diagonal forged-iron backstay tension tie-rod from davit shoulder to rear pier
    placeTonePart(
      pierParts,
      buildRawSweptRib(
        [
          [sx * 0.86, 2.48, -0.06],
          [sx * 0.94, 0.58, -1.24],
        ],
        [0.046, 0.056],
        [0.046, 0.056],
        { refAxis: [1, 0, 0] },
      ),
      TONE.forgedAbyssIron,
    );
    // Overhead sheave cheek plate at davit tip (z = +1.18, y = 3.48)
    placeTonePart(
      pierParts,
      buildRawChamferedBlock(0.08, 0.42, 0.42, 0.02),
      TONE.forgedAbyssIron,
      sx * 0.22,
      3.26,
      1.18,
    );
  }
  // Overhead Crosshead Sheave Beam joining the twin davits (z = +1.18, y = 3.54..3.74)
  placeTonePart(
    pierParts,
    buildRawChamferedBlock(1.06, 0.22, 0.3, 0.04),
    TONE.obsidianBevel,
    0,
    3.52,
    1.18,
  );
  placeTonePart(
    pierParts,
    buildRawChamferedBlock(1.16, 0.09, 0.34, 0.02),
    TONE.antiqueRiftGold,
    0,
    3.64,
    1.18,
  );
  // Mid-height cross-bracing iron beam + fairlead guide collar between davits
  placeTonePart(
    pierParts,
    buildRawChamferedBlock(1.74, 0.16, 0.2, 0.03),
    TONE.forgedAbyssIron,
    0,
    2.44,
    -0.02,
  );
  // Taut feeder anchor-chain run from capstan drum up through fairlead to overhead davit sheave
  placeTonePart(
    pierParts,
    buildRawCurvedTube(
      [
        [0, 1.18, -0.28],
        [0, 2.52, 0.04],
        [0, 3.48, 1.14],
      ],
      0.034,
      8,
    ),
    TONE.chainSteel,
  );

  const pierAndDavits = mergeSculptedGeos(pierParts, true, false, true);

  // 2. Luminous Violet-Magenta Rune Inlays along the Obsidian Davit Arches
  const davitRuneParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1] as const) {
    placeLuminousPart(
      davitRuneParts,
      buildRawCurvedTube(
        [
          [sx * 0.88, 1.38, -0.06],
          [sx * 0.84, 2.48, 0.16],
          [sx * 0.64, 3.3, 0.68],
        ],
        0.02,
        6,
      ),
      [0.88, 0.44, 0.9],
      [0.64, 0.18, 0.86],
    );
  }
  const davitRunes = mergeSculptedGeos(davitRuneParts, false, false);

  // 3. Rotating 6-Spoke Forged Capstan Drum + Braided Anchor Chain Coils (local origin at (0, 0.66, -0.58), isotropicGuard = true!)
  const capstanParts: THREE.BufferGeometry[] = [];
  // Waisted ribbed forged-iron capstan barrel (local y = 0..1.04)
  placeTonePart(
    capstanParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 0.45 },
        { y: 0.14, rx: 0.42 },
        { y: 0.28, rx: 0.34, fluteAmp: 0.06 },
        { y: 0.68, rx: 0.34, fluteAmp: 0.06 },
        { y: 0.82, rx: 0.46 },
        { y: 0.98, rx: 0.48 },
        { y: 1.04, rx: 0.42 },
      ],
      12,
      { fluteLobes: 6 },
    ),
    TONE.forgedAbyssIron,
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
  // Domed antique-gold capstan crown finial
  placeTonePart(
    capstanParts,
    buildRawTurnedLoft(
      [
        { y: 1.02, rx: 0.32 },
        { y: 1.12, rx: 0.22 },
        { y: 1.2, rx: 0.06 },
      ],
      8,
    ),
    TONE.antiqueRiftGold,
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
  // 5 Thick Sculpted Braided Dark-Iron Anchor Chain Coils wound around the capstan waist
  for (let c = 0; c < 5; c++) {
    placeTonePart(
      capstanParts,
      buildRawFacetedRing(0.39 + (c % 2) * 0.014, 0.044, 7, 18, 0.95),
      TONE.chainSteel,
      0,
      0.24 + c * 0.105,
      0,
      0,
      c * 0.28,
      0,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // 6 Radiating Forged-Iron & Dark-Bronze Capstan Hand-Spokes
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * TAU;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    placeTonePart(
      capstanParts,
      buildRawSweptRib(
        [
          [cx * 0.38, 0.9, cz * 0.38],
          [cx * 0.86, 0.93, cz * 0.86],
          [cx * 1.04, 0.94, cz * 1.04],
        ],
        [0.046, 0.04, 0.032],
        [0.046, 0.04, 0.032],
        { refAxis: [0, 1, 0] },
      ),
      TONE.darkRiftBronze,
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
      capstanParts,
      buildRawFacetedRing(0.052, 0.018, 6, 10),
      TONE.antiqueRiftGold,
      cx * 0.96,
      0.94,
      cz * 0.96,
      0,
      -a,
      Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  const capstanDrum = mergeSculptedGeos(capstanParts, true, true);

  // 4. Grooved Overhead Anchor-Chain Sheave Wheel (isotropicGuard = true)
  const sheaveParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    sheaveParts,
    buildRawGroovedSheave(0.22, 0.16, 16),
    TONE.darkRiftBronze,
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
    sheaveParts,
    buildRawTurnedLoft(
      [
        { y: -0.26, rx: 0.044 },
        { y: 0.26, rx: 0.044 },
      ],
      8,
    ),
    TONE.forgedAbyssIron,
    0,
    0,
    0,
    0,
    0,
    Math.PI * 0.5,
    1,
    1,
    1,
    false,
    true,
  );
  const overheadSheave = mergeSculptedGeos(sheaveParts, true, true);

  // 5. Vertical Braided Anchor Chain (unit length 1.0 down -Y, isotropicGuard = true!)
  const chainParts: THREE.BufferGeometry[] = [];
  const rawLinks = buildRawVerticalChain(1.0, 10, 0.046, 0.017);
  for (let i = 0; i < rawLinks.length; i++) {
    placeTonePart(
      chainParts,
      rawLinks[i],
      TONE.chainSteel,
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
  const verticalChain = mergeSculptedGeos(chainParts, true, true);

  // 6. Suspended Barbed Twin-Fluke Obsidian & Antique-Gold Rift-Anchor (origin at top shackle y = 0, bottom at y = -1.04, isotropicGuard = true!)
  const anchorParts: THREE.BufferGeometry[] = [];
  // Heavy iron top shackle ring
  placeTonePart(
    anchorParts,
    buildRawFacetedRing(0.11, 0.028, 6, 14),
    TONE.forgedAbyssIron,
    0,
    -0.05,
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
  // Heavy beveled obsidian & antique-gold anchor stock cross-bar (local y = -0.22, width 0.96)
  placeTonePart(
    anchorParts,
    buildRawSweptRib(
      [
        [-0.48, -0.22, 0],
        [-0.22, -0.2, 0],
        [0, -0.2, 0],
        [0.22, -0.2, 0],
        [0.48, -0.22, 0],
      ],
      [0.055, 0.072, 0.084, 0.072, 0.055],
      [0.055, 0.072, 0.084, 0.072, 0.055],
      { refAxis: [0, 1, 0] },
    ),
    TONE.obsidianBevel,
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
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      anchorParts,
      buildRawBipyramid(0.075, 0.075, 0.12, 0.06, 6),
      TONE.antiqueRiftGold,
      sx * 0.48,
      -0.22,
      0,
      0,
      0,
      sx * -Math.PI * 0.5,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // Tapered faceted obsidian central shank (local y = -0.08..-0.98)
  placeTonePart(
    anchorParts,
    buildRawTurnedLoft(
      [
        { y: -1.04, rx: 0.04, rz: 0.04 },
        { y: -0.92, rx: 0.16, rz: 0.14 },
        { y: -0.78, rx: 0.13, rz: 0.11 },
        { y: -0.24, rx: 0.1, rz: 0.09 },
        { y: -0.1, rx: 0.08, rz: 0.08 },
      ],
      8,
    ),
    TONE.pitchObsidian,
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
  // Heavy Barbed Twin-Fluke Curved Obsidian & Antique-Gold Anchor Arms
  for (const sx of [-1, 1] as const) {
    placeTonePart(
      anchorParts,
      buildRawSweptRib(
        [
          [0, -0.9, 0],
          [sx * 0.28, -0.88, 0],
          [sx * 0.52, -0.74, 0],
          [sx * 0.66, -0.48, 0],
        ],
        [0.082, 0.092, 0.086, 0.05],
        [0.09, 0.084, 0.074, 0.036],
        { refAxis: [0, 0, 1] },
      ),
      TONE.pitchObsidian,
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
    // Razor-faceted barbed antique-gold anchor palm & hook tip
    placeTonePart(
      anchorParts,
      buildRawBipyramid(0.14, 0.085, 0.28, 0.12, 6),
      TONE.antiqueRiftGold,
      sx * 0.64,
      -0.48,
      0,
      0,
      0,
      sx * -0.42,
      1,
      1,
      1,
      false,
      true,
    );
    // Inner barbed spur tooth
    placeTonePart(
      anchorParts,
      buildRawBipyramid(0.055, 0.045, 0.16, 0.04, 6),
      TONE.antiqueRiftGold,
      sx * 0.44,
      -0.64,
      0,
      0,
      0,
      sx * 0.72,
      1,
      1,
      1,
      false,
      true,
    );
  }
  const obsidianAnchor = mergeSculptedGeos(anchorParts, true, true);

  // 7. Etched Glowing Violet-Magenta Abyssal Runes on Anchor Shank & Flukes
  const anchorRuneParts: THREE.BufferGeometry[] = [];
  for (const sz of [-1, 1] as const) {
    placeLuminousPart(
      anchorRuneParts,
      buildRawBipyramid(0.038, 0.018, 0.26, 0.22, 6),
      [0.9, 0.46, 0.9],
      [0.64, 0.16, 0.88],
      0,
      -0.56,
      sz * 0.105,
    );
    for (const sx of [-1, 1] as const) {
      placeLuminousPart(
        anchorRuneParts,
        buildRawCurvedTube(
          [
            [sx * 0.18, -0.86, sz * 0.08],
            [sx * 0.46, -0.74, sz * 0.072],
            [sx * 0.6, -0.54, sz * 0.055],
          ],
          0.017,
          6,
        ),
        [0.9, 0.44, 0.9],
        [0.66, 0.18, 0.88],
      );
    }
  }
  const anchorRunes = mergeSculptedGeos(anchorRuneParts, false, false);

  // 8. Restrained Dark-Violet/Magenta Abyssal Arc Wisps curling around Rift-Anchor
  const arcWisps = buildRiftArcWispsGeo(3, 22, 4);

  return {
    pierAndDavits,
    davitRunes,
    capstanDrum,
    overheadSheave,
    verticalChain,
    obsidianAnchor,
    anchorRunes,
    arcWisps,
  };
}

function buildAllSkyDockGeos(): AllSkyDockGeoSets {
  const crane = buildHarborCraneGeos();
  const skiff = buildSkySkiffGeos();
  const ballista = buildSiegeBallistaGeos();
  const rift = buildRiftWinchGeos();
  const all: THREE.BufferGeometry[] = [
    crane.quayBase,
    crane.gantryBoom,
    crane.sheaveWheel,
    crane.lanternGlow,
    crane.lanternHalo,
    crane.hoistCable,
    crane.cargoGondola,
    skiff.dockBase,
    skiff.beaconGlow,
    skiff.tetherCables,
    skiff.skiffHull,
    skiff.skiffTrimGlow,
    skiff.thrusterRing,
    skiff.thrusterPlume,
    ballista.parapetBase,
    ballista.turntableCarriage,
    ballista.stockAndArms,
    ballista.winchDrum,
    ballista.boltShaft,
    ballista.boltCore,
    ballista.boltAura,
    rift.pierAndDavits,
    rift.davitRunes,
    rift.capstanDrum,
    rift.overheadSheave,
    rift.verticalChain,
    rift.obsidianAnchor,
    rift.anchorRunes,
    rift.arcWisps,
  ];
  return { crane, skiff, ballista, rift, all };
}

// ============================================================================
// 8. Rig Instantiation & Per-Kind Animation Choreography (Zero Allocations)
// ============================================================================

interface HarborCraneRig {
  root: THREE.Group;
  craneSlewPivot: THREE.Group;
  sheaveUpperPivot: THREE.Group;
  sheaveTipPivot: THREE.Group;
  gondolaSwayPivot: THREE.Group;
  hoistCableMesh: THREE.Mesh;
  gondolaBasketPivot: THREE.Group;
  lanternGlowMat: THREE.MeshBasicMaterial;
  lanternHaloMat: THREE.ShaderMaterial;
}

interface SkySkiffRig {
  root: THREE.Group;
  tetherPivot: THREE.Group;
  skiffHoverPivot: THREE.Group;
  thrusterPivotL: THREE.Group;
  thrusterPivotR: THREE.Group;
  plumeMeshL: THREE.Mesh;
  plumeMeshR: THREE.Mesh;
  beaconGlowMat: THREE.MeshBasicMaterial;
  skiffTrimGlowMat: THREE.MeshBasicMaterial;
  thrusterShaderMat: THREE.ShaderMaterial;
}

interface SiegeBallistaRig {
  root: THREE.Group;
  ballistaYawPivot: THREE.Group;
  ballistaPitchPivot: THREE.Group;
  winchDrumPivot: THREE.Group;
  solarBoltPivot: THREE.Group;
  boltAuraMesh: THREE.Mesh;
  boltCoreMat: THREE.MeshBasicMaterial;
  boltAuraShaderMat: THREE.ShaderMaterial;
}

interface RiftWinchRig {
  root: THREE.Group;
  capstanPivot: THREE.Group;
  davitSheavePivot: THREE.Group;
  riftAnchorPivot: THREE.Group;
  verticalChainMesh: THREE.Mesh;
  riftAnchorBodyPivot: THREE.Group;
  arcWispsMesh: THREE.Mesh;
  davitRuneMat: THREE.MeshBasicMaterial;
  anchorRuneMat: THREE.MeshBasicMaterial;
  arcShaderMat: THREE.ShaderMaterial;
}

function createSolidBakedMat(name: string, sink: THREE.Material[]): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    blending: THREE.NormalBlending,
  });
  mat.name = name;
  sink.push(mat);
  return mat;
}

function createEmissiveGlowMat(name: string, sink: THREE.Material[]): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    toneMapped: false,
    blending: THREE.NormalBlending,
  });
  mat.name = name;
  sink.push(mat);
  return mat;
}

function instantiateHarborCraneRig(
  geos: HarborCraneGeoSet,
  solidMat: THREE.MeshBasicMaterial,
  matSink: THREE.Material[],
  prefix: string,
  phase: number,
): HarborCraneRig {
  const root = new THREE.Group();
  root.name = `${prefix}_harbor_gondola_crane_root`;

  const quayMesh = new THREE.Mesh(geos.quayBase, solidMat);
  quayMesh.name = `${prefix}_harbor_crane_quay_base`;
  root.add(quayMesh);

  const craneSlewPivot = new THREE.Group();
  craneSlewPivot.name = `${prefix}_craneSlewPivot`;
  craneSlewPivot.position.set(0, 0.56, -0.25);
  root.add(craneSlewPivot);

  const boomMesh = new THREE.Mesh(geos.gantryBoom, solidMat);
  boomMesh.name = `${prefix}_harbor_crane_gantry_boom`;
  craneSlewPivot.add(boomMesh);

  const sheaveUpperPivot = new THREE.Group();
  sheaveUpperPivot.name = `${prefix}_harbor_crane_sheave_upper_pivot`;
  sheaveUpperPivot.position.set(0, 3.02, 0.06);
  const sheaveUpperMesh = new THREE.Mesh(geos.sheaveWheel, solidMat);
  sheaveUpperMesh.name = `${prefix}_harbor_crane_sheave_upper_mesh`;
  sheaveUpperPivot.add(sheaveUpperMesh);
  craneSlewPivot.add(sheaveUpperPivot);

  const sheaveTipPivot = new THREE.Group();
  sheaveTipPivot.name = `${prefix}_harbor_crane_sheave_tip_pivot`;
  sheaveTipPivot.position.set(0, 3.74, 1.76);
  const sheaveTipMesh = new THREE.Mesh(geos.sheaveWheel, solidMat);
  sheaveTipMesh.name = `${prefix}_harbor_crane_sheave_tip_mesh`;
  sheaveTipPivot.add(sheaveTipMesh);
  craneSlewPivot.add(sheaveTipPivot);

  const lanternGlowMat = createEmissiveGlowMat(`${prefix}_harbor_lantern_glow_mat`, matSink);
  const lanternGlowMesh = new THREE.Mesh(geos.lanternGlow, lanternGlowMat);
  lanternGlowMesh.name = `${prefix}_harbor_crane_lantern_glow`;
  craneSlewPivot.add(lanternGlowMesh);

  const lanternHaloMat = new THREE.ShaderMaterial({
    vertexShader: SKY_DOCK_UV_NORMAL_VERT,
    fragmentShader: HARBOR_LANTERN_HALO_FRAG,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0.5 },
      uCoreColor: { value: makeClampedColor(1.74, 1.38, 0.56, CRANE_MAX_HDR) },
      uEdgeColor: { value: makeClampedColor(1.62, 0.88, 0.24, CRANE_MAX_HDR) },
    },
  });
  lanternHaloMat.name = `${prefix}_harbor_lantern_halo_mat`;
  matSink.push(lanternHaloMat);

  const lanternHaloMesh = new THREE.Mesh(geos.lanternHalo, lanternHaloMat);
  lanternHaloMesh.name = `${prefix}_harbor_crane_lantern_halo`;
  craneSlewPivot.add(lanternHaloMesh);

  const gondolaSwayPivot = new THREE.Group();
  gondolaSwayPivot.name = `${prefix}_gondolaSwayPivot`;
  gondolaSwayPivot.position.set(0, 3.7, 1.76);
  craneSlewPivot.add(gondolaSwayPivot);

  const hoistCableMesh = new THREE.Mesh(geos.hoistCable, solidMat);
  hoistCableMesh.name = `${prefix}_harbor_crane_hoist_cable`;
  gondolaSwayPivot.add(hoistCableMesh);

  const gondolaBasketPivot = new THREE.Group();
  gondolaBasketPivot.name = `${prefix}_gondolaBasketPivot`;
  gondolaBasketPivot.position.set(0, -1.5, 0);
  const cargoMesh = new THREE.Mesh(geos.cargoGondola, solidMat);
  cargoMesh.name = `${prefix}_harbor_crane_cargo_gondola`;
  gondolaBasketPivot.add(cargoMesh);
  gondolaSwayPivot.add(gondolaBasketPivot);

  return {
    root,
    craneSlewPivot,
    sheaveUpperPivot,
    sheaveTipPivot,
    gondolaSwayPivot,
    hoistCableMesh,
    gondolaBasketPivot,
    lanternGlowMat,
    lanternHaloMat,
  };
}

function animateHarborCraneRig(
  rig: HarborCraneRig,
  time: number,
  activeBlend: number,
  phase: number,
): void {
  const b = clamp(activeBlend, 0, 1);
  const slewAmp = lerp(0.06, 0.42, b);
  const slewFreq = 0.54;
  const slewAngle = Math.sin(time * slewFreq + phase) * slewAmp;
  const slewVel = Math.cos(time * slewFreq + phase) * slewAmp * slewFreq;
  rig.craneSlewPivot.rotation.set(0, slewAngle, 0);

  // Hoist cargo gondola cleanly between drop 1.15m and 1.72m (basket bottom always >= 1.40m world Y!)
  const hoistCycle = 0.5 + 0.5 * Math.sin(time * 0.88 + phase * 1.3);
  const hoistDrop = lerp(1.66, 1.14, hoistCycle * (0.35 + 0.65 * b));
  rig.gondolaBasketPivot.position.set(0, -hoistDrop, 0);
  rig.hoistCableMesh.scale.set(1, hoistDrop + 0.08, 1);

  // Grooved pulley sheaves rotate synchronously with hoist movement
  const sheaveSpin = hoistDrop * 5.2 + time * (0.25 + b * 0.75);
  rig.sheaveUpperPivot.rotation.set(sheaveSpin, 0, 0);
  rig.sheaveTipPivot.rotation.set(sheaveSpin, 0, 0);

  // Pendulum wind + crane-slew lag sway on suspended gondola
  const swayZ = clamp(-slewVel * 0.28 + Math.sin(time * 1.45 + phase) * (0.025 + b * 0.055), -0.14, 0.14);
  const swayX = clamp(Math.cos(time * 1.18 + phase * 0.7) * (0.02 + b * 0.045), -0.12, 0.12);
  rig.gondolaSwayPivot.rotation.set(swayX, 0, swayZ);

  // Warm brass signal lantern pulse (strictly <= 1.76 HDR)
  const breath = 0.92 + 0.08 * Math.sin(time * 2.6 + phase);
  const lum = lerp(0.46, 1.0, b) * breath;
  setClampedRGB(
    SCRATCH_COLOR,
    CRANE_MAX_HDR * lum,
    1.34 * lum,
    0.48 * lum,
    CRANE_MAX_HDR,
  );
  rig.lanternGlowMat.color.copy(SCRATCH_COLOR);
  rig.lanternHaloMat.uniforms.uTime.value = time;
  rig.lanternHaloMat.uniforms.uActive.value = b;
}

function instantiateSkySkiffRig(
  geos: SkySkiffGeoSet,
  solidMat: THREE.MeshBasicMaterial,
  matSink: THREE.Material[],
  prefix: string,
  phase: number,
): SkySkiffRig {
  const root = new THREE.Group();
  root.name = `${prefix}_sky_skiff_mooring_root`;

  const dockMesh = new THREE.Mesh(geos.dockBase, solidMat);
  dockMesh.name = `${prefix}_sky_skiff_dock_base`;
  root.add(dockMesh);

  const beaconGlowMat = createEmissiveGlowMat(`${prefix}_sky_beacon_glow_mat`, matSink);
  const beaconMesh = new THREE.Mesh(geos.beaconGlow, beaconGlowMat);
  beaconMesh.name = `${prefix}_sky_skiff_beacon_glow`;
  root.add(beaconMesh);

  const tetherPivot = new THREE.Group();
  tetherPivot.name = `${prefix}_sky_skiff_tether_pivot`;
  const tetherMesh = new THREE.Mesh(geos.tetherCables, solidMat);
  tetherMesh.name = `${prefix}_sky_skiff_tether_cables`;
  tetherPivot.add(tetherMesh);
  root.add(tetherPivot);

  const skiffHoverPivot = new THREE.Group();
  skiffHoverPivot.name = `${prefix}_skiffHoverPivot`;
  skiffHoverPivot.position.set(0.76, 1.48, 0.06);
  root.add(skiffHoverPivot);

  const hullMesh = new THREE.Mesh(geos.skiffHull, solidMat);
  hullMesh.name = `${prefix}_sky_skiff_hull_mesh`;
  skiffHoverPivot.add(hullMesh);

  const skiffTrimGlowMat = createEmissiveGlowMat(`${prefix}_sky_skiff_trim_glow_mat`, matSink);
  const trimMesh = new THREE.Mesh(geos.skiffTrimGlow, skiffTrimGlowMat);
  trimMesh.name = `${prefix}_sky_skiff_trim_glow`;
  skiffHoverPivot.add(trimMesh);

  const thrusterShaderMat = new THREE.ShaderMaterial({
    vertexShader: SKY_DOCK_UV_NORMAL_VERT,
    fragmentShader: AETHER_THRUSTER_FRAG,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0.5 },
      uCoreColor: { value: makeClampedColor(0.72, 1.66, 1.76, SKIFF_MAX_HDR) },
      uOuterColor: { value: makeClampedColor(1.64, 1.24, 0.42, SKIFF_MAX_HDR) },
    },
  });
  thrusterShaderMat.name = `${prefix}_aether_thruster_shader_mat`;
  matSink.push(thrusterShaderMat);

  const thrusterPivotL = new THREE.Group();
  thrusterPivotL.name = `${prefix}_thrusterPivotL`;
  thrusterPivotL.position.set(-0.46, 0.14, -1.19);
  const ringMeshL = new THREE.Mesh(geos.thrusterRing, solidMat);
  ringMeshL.name = `${prefix}_sky_skiff_thruster_ring_L`;
  thrusterPivotL.add(ringMeshL);
  const plumeMeshL = new THREE.Mesh(geos.thrusterPlume, thrusterShaderMat);
  plumeMeshL.name = `${prefix}_sky_skiff_thruster_plume_L`;
  plumeMeshL.position.set(0, 0, -0.04);
  thrusterPivotL.add(plumeMeshL);
  skiffHoverPivot.add(thrusterPivotL);

  const thrusterPivotR = new THREE.Group();
  thrusterPivotR.name = `${prefix}_thrusterPivotR`;
  thrusterPivotR.position.set(0.46, 0.14, -1.19);
  const ringMeshR = new THREE.Mesh(geos.thrusterRing, solidMat);
  ringMeshR.name = `${prefix}_sky_skiff_thruster_ring_R`;
  thrusterPivotR.add(ringMeshR);
  const plumeMeshR = new THREE.Mesh(geos.thrusterPlume, thrusterShaderMat);
  plumeMeshR.name = `${prefix}_sky_skiff_thruster_plume_R`;
  plumeMeshR.position.set(0, 0, -0.04);
  thrusterPivotR.add(plumeMeshR);
  skiffHoverPivot.add(thrusterPivotR);

  return {
    root,
    tetherPivot,
    skiffHoverPivot,
    thrusterPivotL,
    thrusterPivotR,
    plumeMeshL,
    plumeMeshR,
    beaconGlowMat,
    skiffTrimGlowMat,
    thrusterShaderMat,
  };
}

function animateSkySkiffRig(
  rig: SkySkiffRig,
  time: number,
  activeBlend: number,
  phase: number,
): void {
  const b = clamp(activeBlend, 0, 1);

  // Gentle sky-current hover bob, pitch & roll (always safely above y >= 1.05m!)
  const hoverAmp = lerp(0.035, 0.095, b);
  const bobY = Math.sin(time * 1.45 + phase) * hoverAmp + b * 0.05;
  const pitchX = Math.sin(time * 1.12 + phase * 0.8) * (0.028 + b * 0.045);
  const rollZ = Math.cos(time * 0.96 + phase * 1.2) * (0.032 + b * 0.055);
  const yawY = Math.sin(time * 0.62 + phase) * (0.02 + b * 0.035);

  rig.skiffHoverPivot.position.set(0.76, 1.48 + bobY, 0.06);
  rig.skiffHoverPivot.rotation.set(pitchX, yawY, rollZ);

  // Subtle tether sway matching skiff vertical hover
  rig.tetherPivot.position.set(0, bobY * 0.35, 0);

  // Counter-rotating aft gyro-thruster rings spinning up with activeBlend
  const spinRate = lerp(1.6, 8.8, b);
  rig.thrusterPivotL.rotation.set(0, 0, time * spinRate + phase);
  rig.thrusterPivotR.rotation.set(0, 0, -time * spinRate - phase);

  const plumeScale = lerp(0.55, 1.18, b) * (0.94 + 0.06 * Math.sin(time * 9.0 + phase));
  rig.plumeMeshL.scale.set(1, 1, plumeScale);
  rig.plumeMeshR.scale.set(1, 1, plumeScale);
  rig.thrusterShaderMat.uniforms.uTime.value = time;
  rig.thrusterShaderMat.uniforms.uActive.value = b;

  // Sky-beacon lantern cap & hull aether trim glow (strictly <= 1.76 HDR)
  const breath = 0.92 + 0.08 * Math.sin(time * 2.4 + phase);
  const lum = lerp(0.48, 1.0, b) * breath;
  setClampedRGB(
    SCRATCH_COLOR,
    0.76 * lum,
    1.62 * lum,
    SKIFF_MAX_HDR * lum,
    SKIFF_MAX_HDR,
  );
  rig.beaconGlowMat.color.copy(SCRATCH_COLOR);

  setClampedRGB(
    SCRATCH_COLOR,
    0.64 * lum,
    1.54 * lum,
    SKIFF_MAX_HDR * lum,
    SKIFF_MAX_HDR,
  );
  rig.skiffTrimGlowMat.color.copy(SCRATCH_COLOR);
}

function instantiateSiegeBallistaRig(
  geos: SiegeBallistaGeoSet,
  solidMat: THREE.MeshBasicMaterial,
  matSink: THREE.Material[],
  prefix: string,
  phase: number,
): SiegeBallistaRig {
  const root = new THREE.Group();
  root.name = `${prefix}_siege_sun_ballista_root`;

  const parapetMesh = new THREE.Mesh(geos.parapetBase, solidMat);
  parapetMesh.name = `${prefix}_siege_ballista_parapet_base`;
  root.add(parapetMesh);

  const ballistaYawPivot = new THREE.Group();
  ballistaYawPivot.name = `${prefix}_ballistaYawPivot`;
  ballistaYawPivot.position.set(0, 0.68, 0);
  root.add(ballistaYawPivot);

  const carriageMesh = new THREE.Mesh(geos.turntableCarriage, solidMat);
  carriageMesh.name = `${prefix}_siege_ballista_turntable_carriage`;
  ballistaYawPivot.add(carriageMesh);

  const ballistaPitchPivot = new THREE.Group();
  ballistaPitchPivot.name = `${prefix}_ballistaPitchPivot`;
  ballistaPitchPivot.position.set(0, 0.6, 0);
  ballistaYawPivot.add(ballistaPitchPivot);

  const stockMesh = new THREE.Mesh(geos.stockAndArms, solidMat);
  stockMesh.name = `${prefix}_siege_ballista_stock_and_arms`;
  ballistaPitchPivot.add(stockMesh);

  const winchDrumPivot = new THREE.Group();
  winchDrumPivot.name = `${prefix}_winchDrumPivot`;
  winchDrumPivot.position.set(0, 0.24, -1.04);
  const winchMesh = new THREE.Mesh(geos.winchDrum, solidMat);
  winchMesh.name = `${prefix}_siege_ballista_winch_drum`;
  winchDrumPivot.add(winchMesh);
  ballistaPitchPivot.add(winchDrumPivot);

  const solarBoltPivot = new THREE.Group();
  solarBoltPivot.name = `${prefix}_solarBoltPivot`;
  solarBoltPivot.position.set(0, 0.28, 0.08);
  ballistaPitchPivot.add(solarBoltPivot);

  const boltShaftMesh = new THREE.Mesh(geos.boltShaft, solidMat);
  boltShaftMesh.name = `${prefix}_siege_ballista_bolt_shaft`;
  solarBoltPivot.add(boltShaftMesh);

  const boltCoreMat = createEmissiveGlowMat(`${prefix}_solar_bolt_core_mat`, matSink);
  const boltCoreMesh = new THREE.Mesh(geos.boltCore, boltCoreMat);
  boltCoreMesh.name = `${prefix}_siege_ballista_bolt_core`;
  solarBoltPivot.add(boltCoreMesh);

  const boltAuraShaderMat = new THREE.ShaderMaterial({
    vertexShader: SKY_DOCK_UV_NORMAL_VERT,
    fragmentShader: SOLAR_BOLT_FRAG,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0.5 },
      uSolarCore: { value: makeClampedColor(1.78, 1.54, 0.68, BALLISTA_MAX_HDR) },
      uSolarRim: { value: makeClampedColor(1.74, 0.94, 0.22, BALLISTA_MAX_HDR) },
    },
  });
  boltAuraShaderMat.name = `${prefix}_solar_bolt_aura_mat`;
  matSink.push(boltAuraShaderMat);

  const boltAuraMesh = new THREE.Mesh(geos.boltAura, boltAuraShaderMat);
  boltAuraMesh.name = `${prefix}_siege_ballista_bolt_aura`;
  solarBoltPivot.add(boltAuraMesh);

  return {
    root,
    ballistaYawPivot,
    ballistaPitchPivot,
    winchDrumPivot,
    solarBoltPivot,
    boltAuraMesh,
    boltCoreMat,
    boltAuraShaderMat,
  };
}

function animateSiegeBallistaRig(
  rig: SiegeBallistaRig,
  time: number,
  activeBlend: number,
  phase: number,
): void {
  const b = clamp(activeBlend, 0, 1);

  // Smooth parapet azimuth tracking + skyward elevation pitch (-X pitches +Z muzzle upward)
  const yawAngle = Math.sin(time * 0.68 + phase) * lerp(0.06, 0.38, b);
  const pitchAngle = -lerp(0.14, 0.3, b) - Math.sin(time * 0.96 + phase * 1.1) * (0.025 + b * 0.065);
  rig.ballistaYawPivot.rotation.set(0, yawAngle, 0);
  rig.ballistaPitchPivot.rotation.set(pitchAngle, 0, 0);

  // Rear winch crank winds smoothly when activeBlend rises, drawing solar bolt slightly back under tension
  const winchSpin = time * lerp(0.25, 2.4, b) + b * 3.14;
  rig.winchDrumPivot.rotation.set(winchSpin, 0, 0);

  const drawBack = -0.1 * b + Math.sin(time * 2.2 + phase) * 0.015 * b;
  rig.solarBoltPivot.position.set(0, 0.28, 0.08 + drawBack);

  // Blazing amber-gold solar spearhead charging intensity (strictly <= 1.78 HDR)
  const chargePulse = 0.88 + 0.12 * Math.sin(time * 4.4 + phase);
  const lum = lerp(0.4, 1.0, b) * chargePulse;
  setClampedRGB(
    SCRATCH_COLOR,
    BALLISTA_MAX_HDR * lum,
    1.38 * lum,
    0.44 * lum,
    BALLISTA_MAX_HDR,
  );
  rig.boltCoreMat.color.copy(SCRATCH_COLOR);

  const auraScale = lerp(0.72, 1.16, b) * chargePulse;
  rig.boltAuraMesh.scale.set(auraScale, auraScale, lerp(0.85, 1.12, b));
  rig.boltAuraShaderMat.uniforms.uTime.value = time;
  rig.boltAuraShaderMat.uniforms.uActive.value = b;
}

function instantiateRiftWinchRig(
  geos: RiftWinchGeoSet,
  solidMat: THREE.MeshBasicMaterial,
  matSink: THREE.Material[],
  prefix: string,
  phase: number,
): RiftWinchRig {
  const root = new THREE.Group();
  root.name = `${prefix}_rift_anchor_winch_root`;

  const pierMesh = new THREE.Mesh(geos.pierAndDavits, solidMat);
  pierMesh.name = `${prefix}_rift_winch_pier_and_davits`;
  root.add(pierMesh);

  const davitRuneMat = createEmissiveGlowMat(`${prefix}_rift_davit_rune_mat`, matSink);
  const davitRuneMesh = new THREE.Mesh(geos.davitRunes, davitRuneMat);
  davitRuneMesh.name = `${prefix}_rift_winch_davit_runes`;
  root.add(davitRuneMesh);

  const capstanPivot = new THREE.Group();
  capstanPivot.name = `${prefix}_capstanPivot`;
  capstanPivot.position.set(0, 0.66, -0.58);
  const capstanMesh = new THREE.Mesh(geos.capstanDrum, solidMat);
  capstanMesh.name = `${prefix}_rift_winch_capstan_drum`;
  capstanPivot.add(capstanMesh);
  root.add(capstanPivot);

  const davitSheavePivot = new THREE.Group();
  davitSheavePivot.name = `${prefix}_davitSheavePivot`;
  davitSheavePivot.position.set(0, 3.46, 1.18);
  const sheaveMesh = new THREE.Mesh(geos.overheadSheave, solidMat);
  sheaveMesh.name = `${prefix}_rift_winch_overhead_sheave`;
  davitSheavePivot.add(sheaveMesh);
  root.add(davitSheavePivot);

  const riftAnchorPivot = new THREE.Group();
  riftAnchorPivot.name = `${prefix}_riftAnchorPivot`;
  riftAnchorPivot.position.set(0, 3.44, 1.18);
  root.add(riftAnchorPivot);

  const verticalChainMesh = new THREE.Mesh(geos.verticalChain, solidMat);
  verticalChainMesh.name = `${prefix}_rift_winch_vertical_chain`;
  riftAnchorPivot.add(verticalChainMesh);

  const riftAnchorBodyPivot = new THREE.Group();
  riftAnchorBodyPivot.name = `${prefix}_riftAnchorBodyPivot`;
  riftAnchorBodyPivot.position.set(0, -1.35, 0);
  riftAnchorPivot.add(riftAnchorBodyPivot);

  const anchorMesh = new THREE.Mesh(geos.obsidianAnchor, solidMat);
  anchorMesh.name = `${prefix}_rift_winch_obsidian_anchor`;
  riftAnchorBodyPivot.add(anchorMesh);

  const anchorRuneMat = createEmissiveGlowMat(`${prefix}_rift_anchor_rune_mat`, matSink);
  const anchorRuneMesh = new THREE.Mesh(geos.anchorRunes, anchorRuneMat);
  anchorRuneMesh.name = `${prefix}_rift_winch_anchor_runes`;
  riftAnchorBodyPivot.add(anchorRuneMesh);

  const arcShaderMat = new THREE.ShaderMaterial({
    vertexShader: SKY_DOCK_UV_NORMAL_VERT,
    fragmentShader: RIFT_ARC_FRAG,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0.5 },
      uRiftCore: { value: makeClampedColor(1.72, 0.72, 1.78, RIFT_MAX_HDR) },
      uRiftEdge: { value: makeClampedColor(1.16, 0.24, 1.66, RIFT_MAX_HDR) },
    },
  });
  arcShaderMat.name = `${prefix}_rift_arc_wisps_mat`;
  matSink.push(arcShaderMat);

  const arcWispsMesh = new THREE.Mesh(geos.arcWisps, arcShaderMat);
  arcWispsMesh.name = `${prefix}_rift_winch_arc_wisps`;
  riftAnchorBodyPivot.add(arcWispsMesh);

  return {
    root,
    capstanPivot,
    davitSheavePivot,
    riftAnchorPivot,
    verticalChainMesh,
    riftAnchorBodyPivot,
    arcWispsMesh,
    davitRuneMat,
    anchorRuneMat,
    arcShaderMat,
  };
}

function animateRiftWinchRig(
  rig: RiftWinchRig,
  time: number,
  activeBlend: number,
  phase: number,
): void {
  const b = clamp(activeBlend, 0, 1);

  // Rotating 6-spoke capstan windlass drum turns steadily faster as activeBlend rises
  const capstanSpeed = lerp(0.16, 1.35, b);
  rig.capstanPivot.rotation.set(0, time * capstanSpeed + phase, 0);

  // Suspended Obsidian Rift-Anchor hoists gently between drop 1.12m and 1.54m
  // (Anchor bottom sits at 3.44 - drop - 1.04 >= 0.86m world Y ALWAYS!)
  const hoistWave = 0.5 + 0.5 * Math.sin(time * 0.94 + phase * 1.4);
  const anchorDrop = lerp(1.5, 1.12, hoistWave * (0.35 + 0.65 * b));
  rig.riftAnchorBodyPivot.position.set(0, -anchorDrop, 0);
  rig.verticalChainMesh.scale.set(1, anchorDrop + 0.04, 1);

  // Overhead anchor sheave turns in sync with hoist + capstan
  rig.davitSheavePivot.rotation.set(anchorDrop * 4.5 + time * capstanSpeed * 0.8, 0, 0);

  // Pendulum sway + subtle abyssal yaw twist on suspended obsidian rift-anchor
  const swayX = Math.sin(time * 1.24 + phase) * (0.025 + b * 0.055);
  const swayZ = Math.cos(time * 1.04 + phase * 0.8) * (0.025 + b * 0.06);
  rig.riftAnchorPivot.rotation.set(swayX, 0, swayZ);
  rig.riftAnchorBodyPivot.rotation.set(0, Math.sin(time * 0.72 + phase) * (0.08 + b * 0.18), 0);

  // Swirling violet-magenta abyssal arc wisps & etched runes (strictly <= 1.78 HDR)
  rig.arcWispsMesh.rotation.set(0, time * (0.55 + b * 0.95) + phase, 0);
  rig.arcShaderMat.uniforms.uTime.value = time;
  rig.arcShaderMat.uniforms.uActive.value = b;

  const pulse = 0.9 + 0.1 * Math.sin(time * 3.1 + phase);
  const lum = lerp(0.38, 1.0, b) * pulse;
  setClampedRGB(
    SCRATCH_COLOR,
    1.56 * lum,
    0.44 * lum,
    RIFT_MAX_HDR * lum,
    RIFT_MAX_HDR,
  );
  rig.davitRuneMat.color.copy(SCRATCH_COLOR);

  setClampedRGB(
    SCRATCH_COLOR,
    1.72 * lum,
    0.58 * lum,
    RIFT_MAX_HDR * lum,
    RIFT_MAX_HDR,
  );
  rig.anchorRuneMat.color.copy(SCRATCH_COLOR);
}

// ============================================================================
// 9. Standalone Sculpted Model Factory (`createSkyDockModel`)
// ============================================================================

export function createSkyDockModel(kind: SkyDockKind): SkyDockModelHandle {
  const kindIdx = resolveKindIndex(kind);
  const resolvedKind: SkyDockKind = kindIdx >= 0 ? SKY_DOCK_KINDS[kindIdx] : 'harbor_gondola_crane';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const solidMat = createSolidBakedMat(`standalone_${resolvedKind}_solid_mat`, materials);
  const group = new THREE.Group();
  group.name = `standalone_${resolvedKind}_group`;

  let disposed = false;
  let lastTime = 0;

  if (resolvedKind === 'harbor_gondola_crane') {
    const geos = buildHarborCraneGeos();
    geometries.push(
      geos.quayBase,
      geos.gantryBoom,
      geos.sheaveWheel,
      geos.lanternGlow,
      geos.lanternHalo,
      geos.hoistCable,
      geos.cargoGondola,
    );
    const rig = instantiateHarborCraneRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateHarborCraneRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateHarborCraneRig(rig, safeTime, safeBlend, 0);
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

  if (resolvedKind === 'sky_skiff_mooring') {
    const geos = buildSkySkiffGeos();
    geometries.push(
      geos.dockBase,
      geos.beaconGlow,
      geos.tetherCables,
      geos.skiffHull,
      geos.skiffTrimGlow,
      geos.thrusterRing,
      geos.thrusterPlume,
    );
    const rig = instantiateSkySkiffRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateSkySkiffRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateSkySkiffRig(rig, safeTime, safeBlend, 0);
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

  if (resolvedKind === 'siege_sun_ballista') {
    const geos = buildSiegeBallistaGeos();
    geometries.push(
      geos.parapetBase,
      geos.turntableCarriage,
      geos.stockAndArms,
      geos.winchDrum,
      geos.boltShaft,
      geos.boltCore,
      geos.boltAura,
    );
    const rig = instantiateSiegeBallistaRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateSiegeBallistaRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateSiegeBallistaRig(rig, safeTime, safeBlend, 0);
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

  // Default / 'rift_anchor_winch'
  const geos = buildRiftWinchGeos();
  geometries.push(
    geos.pierAndDavits,
    geos.davitRunes,
    geos.capstanDrum,
    geos.overheadSheave,
    geos.verticalChain,
    geos.obsidianAnchor,
    geos.anchorRunes,
    geos.arcWisps,
  );
  const rig = instantiateRiftWinchRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateRiftWinchRig(rig, 0, 1.0, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, activeBlend = 1.0): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
      lastTime = safeTime;
      animateRiftWinchRig(rig, safeTime, safeBlend, 0);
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
// 10. Pooled Zero-Allocation Sky-Ship Docks & Siege War-Engines View (`SkyDocksView`)
// ============================================================================

interface PooledSkyDockSlot {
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
  activeBlend: number;
  root: THREE.Group;
  crane: HarborCraneRig;
  skiff: SkySkiffRig;
  ballista: SiegeBallistaRig;
  rift: RiftWinchRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class SkyDocksView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledSkyDockSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(scene?: THREE.Scene | SkyDocksViewOptions, opts?: SkyDocksViewOptions) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: SkyDocksViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : SKY_DOCKS_DEFAULT_POOL_SIZE;

    this.group = new THREE.Group();
    this.group.name = 'SkyDocksViewRoot';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllSkyDockGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat('sky_docks_shared_solid_mat', this.materials);

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `sky_dock_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const crane = instantiateHarborCraneRig(geoSets.crane, sharedSolidMat, this.materials, prefix, initPhase);
        const skiff = instantiateSkySkiffRig(geoSets.skiff, sharedSolidMat, this.materials, prefix, initPhase);
        const ballista = instantiateSiegeBallistaRig(geoSets.ballista, sharedSolidMat, this.materials, prefix, initPhase);
        const rift = instantiateRiftWinchRig(geoSets.rift, sharedSolidMat, this.materials, prefix, initPhase);

        crane.root.visible = false;
        skiff.root.visible = false;
        ballista.root.visible = false;
        rift.root.visible = false;

        slotRoot.add(crane.root, skiff.root, ballista.root, rift.root);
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
          activeBlend: 0,
          root: slotRoot,
          crane,
          skiff,
          ballista,
          rift,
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

  private resetSlot(slot: PooledSkyDockSlot): void {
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
    slot.activeBlend = 0;
    slot.root.visible = false;
    slot.crane.root.visible = false;
    slot.skiff.root.visible = false;
    slot.ballista.root.visible = false;
    slot.rift.root.visible = false;
  }

  private bindSlot(slot: PooledSkyDockSlot, entry: SkyDockSlot, kindIdx: number): void {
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
    slot.activeFlag = Boolean(entry.active);

    const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.activeFlag ? 1 : 0;
    if (entry.snapActive === true) {
      slot.activeBlend = baseTarget;
    } else if (!wasActiveSameId) {
      slot.activeBlend = slot.hasExplicitBlend ? slot.explicitBlend : 0;
    }

    slot.root.visible = true;
    slot.root.position.set(slot.x, slot.y, slot.z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.set(slot.scale, slot.scale, slot.scale);

    slot.crane.root.visible = kindIdx === 0;
    slot.skiff.root.visible = kindIdx === 1;
    slot.ballista.root.visible = kindIdx === 2;
    slot.rift.root.visible = kindIdx === 3;

    const phase = slot.seed * TAU;
    slot.crane.lanternHaloMat.uniforms.uPhase.value = phase;
    slot.skiff.thrusterShaderMat.uniforms.uPhase.value = phase;
    slot.ballista.boltAuraShaderMat.uniforms.uPhase.value = phase;
    slot.rift.arcShaderMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledSkyDockSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.activeBlend, 0, 1);
    if (slot.kindIdx === 0) {
      animateHarborCraneRig(slot.crane, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateSkySkiffRig(slot.skiff, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateSiegeBallistaRig(slot.ballista, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateRiftWinchRig(slot.rift, time, b, phase);
    }
  }

  setSlots(slots: readonly SkyDockSlot[]): void {
    if (this.disposed) return;

    this.slotMatched.fill(0);

    if (slots && typeof slots.length === 'number') {
      // Pass 1: update already-active IDs in place (zero heap allocations)
      for (let e = 0; e < slots.length; e++) {
        const entry = slots[e];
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
      for (let e = 0; e < slots.length; e++) {
        const entry = slots[e];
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
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) {
        this.animateSlot(this.slots[i], this.lastTime);
      }
    }
  }

  setSlotActive(id: string, active: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.activeFlag = Boolean(active);
    if (snap) {
      slot.activeBlend = slot.activeFlag ? 1 : 0;
      this.animateSlot(slot, this.lastTime);
    }
    return true;
  }

  update(
    dt: number,
    time: number,
    playerPos?: THREE.Vector3 | { x: number; y: number; z: number } | null,
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const safeTime = Number.isFinite(time) ? time : this.lastTime + safeDt;
    this.lastTime = safeTime;

    const hasPlayer =
      playerPos != null &&
      typeof playerPos === 'object' &&
      typeof playerPos.x === 'number' &&
      Number.isFinite(playerPos.x) &&
      typeof playerPos.z === 'number' &&
      Number.isFinite(playerPos.z);
    const hasPlayerY =
      hasPlayer && typeof playerPos.y === 'number' && Number.isFinite(playerPos.y);
    const px = hasPlayer ? playerPos.x : 0;
    const py = hasPlayerY ? playerPos.y : 0;
    const pz = hasPlayer ? playerPos.z : 0;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      const baseTarget = slot.hasExplicitBlend ? slot.explicitBlend : slot.activeFlag ? 1 : 0;
      let proxFactor = 0;
      if (hasPlayer) {
        const dx = px - slot.x;
        const dy = hasPlayerY ? py - slot.y : 0;
        const dz = pz - slot.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < SKY_DOCKS_PROXIMITY_RADIUS) {
          proxFactor = smoothstep(SKY_DOCKS_PROXIMITY_RADIUS, 2.0, dist);
        }
      }

      const targetBlend = clamp(Math.max(baseTarget, proxFactor), 0, 1);
      if (safeDt > 0 && slot.activeBlend !== targetBlend) {
        const diff = targetBlend - slot.activeBlend;
        const rate = diff > 0 ? 1.85 : 1.45;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.activeBlend = targetBlend;
        } else {
          slot.activeBlend = clamp(slot.activeBlend + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getActiveBlend(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].activeBlend;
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
