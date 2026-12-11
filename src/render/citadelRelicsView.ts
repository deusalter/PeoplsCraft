// Sculpted 3D Citadel Sanctum Relics (`CitadelRelicsView`):
// Renders four pooled, zero-allocation, sculpted, articulated, and proximity-reactive
// monumental citadel sanctum relics across PeoplsCraft biomes (front facing +Z,
// flush grounding minY = 0.0000):
//   1. Sunforged Sovereign Throne (`sunforged_sovereign_throne`, Sunforged Grand Sanctum,
//      ~3.10m W x 3.95m H, minY = 0.0000):
//      - Stepped 3-tier circular ivory-limestone & brushed-gold dais (`y = 0.00..0.52m`,
//        flush `minY = 0.0000`) with front royal approach stairs (`+Z`) and sculpted beveled
//        gilded cheek curbs.
//      - Carved ivory-limestone throne plinth & stepped back-wall flanked by twin 12-fluted
//        Corinthian column piers with gilded capitals & urn finials (`y = 0.52..2.88m`),
//        quilted crimson-ochre velvet seat cushion, draped fringed tapestry backrest banner,
//        and twin sculpted winged-lion antique-bronze armrests.
//      - Rotating 12-ray golden sunburst halo crown wheel (`sunburstHaloPivot` at
//        `y = 2.78m, z = -0.38m`, isotropic luma guard `<= 0.642`, `>= 8cm` clearance behind
//        columns & cornice) framing a warm dawn-gold solar core (`<= 1.76` HDR).
//      - Floating dawn-ember motes & sheer rising solar shimmer veil (`dawnMotesPivot` +
//        `DAWN_EMBER_FRAG`, NormalBlending, depthWrite: false, `<= 1.76` HDR).
//   2. Glacial Astrolabe Lectern (`glacial_astrolabe_lectern`, Frostpeak Grand Observatory,
//      ~2.60m W x 3.75m H, minY = 0.0000):
//      - Two-tier chamfered frosty-granite & pale-marble hexagonal pedestal (`minY = 0.0000`,
//        `y = 0.00..1.52m`) buttressed by 6 angled deep-sapphire cryo-crystal ribs & hammered
//        silver collar bands rising into a waisted fluted observatory column.
//      - Angled engraved marble & silver reading desk (`y = 1.48..1.84m`, tilted toward `+Z`)
//        supporting an open indigo-leather & gold celestial grimoire with arched curved ivory
//        parchment pages, draped crimson silk bookmark, and subtle rune-page shimmer
//        (`grimoireShimmerMesh`, `GRIMOIRE_SHIMMER_FRAG`, NormalBlending, `<= 1.74` HDR).
//      - Twin overarching hammered-silver meridian support horns (`y = 1.44..3.75m`) cradling
//        counter-rotating engraved silver outer ecliptic (`R = 0.78m`) and inner tilted
//        meridian (`R = 0.58m`) armillary rings (`armillaryOuterPivot`, `armillaryInnerPivot`
//        at `y = 2.78m, z = -0.06m`, isotropic luma guard `<= 0.642`, `>= 13cm` inter-ring
//        clearance, `>= 14cm` above lectern).
//      - Hovering faceted 8-point glacial sapphire cryo-star prism & restrained cyan-ice aurora
//        halo (`cryoPrismPivot` + `FROST_AURA_FRAG`, NormalBlending, `<= 1.76` HDR).
//   3. Tempest Spire Belltower (`tempest_spire_belltower`, Sky Citadel Bastion Spire,
//      ~3.10m W x 4.65m H, minY = 0.0000):
//      - Stepped octagonal granite & blue-slate plinth (`minY = 0.0000`, `y = 0.00..0.52m`)
//        supporting 4 chamfered blue-slate belfry corner piers (`x/z = +-0.86m`, open central
//        bay `1.38m >= 1.15m`) strapped with riveted antique-bronze tie-bands and linked at
//        the crown by 4 carved gothic-pointed arch spandrels & cross-yoke belfry beam.
//      - Flared 8-ribbed verdigris-copper pagoda canopy (`y = 3.05..3.84m`) with upturned eaves,
//        curved bronze hip-ridges, octagonal cupola lantern cap, and tall burnished-bronze
//        lightning-rod spire (`y = 4.65m`) crowned by a cobalt-gold storm orb (`<= 1.76` HDR).
//      - Heavy suspended hollow turned bronze resonance bell (`bellSwingPivot` at `y = 2.84m`,
//        `R_mouth = 0.44m`, height `0.78m`, `>= 30cm` pier clearance at peak swing `+-0.25 rad`,
//        isotropic luma guard `<= 0.642`) with nested independently lagged articulated bronze
//        clapper (`clapperSwingPivot`, `>= 11cm` inner bell-wall clearance).
//      - Expanding cobalt-gold gale-ring shockwaves (`galeRingPivot` + `GALE_SHOCKWAVE_FRAG`,
//        NormalBlending, depthWrite: false, `<= 1.76` HDR).
//   4. Nightlord Eclipse Cenotaph (`nightlord_eclipse_cenotaph`, Abyssal Threshold Memorial,
//      ~3.20m W x 3.90m H, minY = 0.0000):
//      - Stepped volcanic-basalt & obsidian octagonal memorial dais (`minY = 0.0000`,
//        `y = 0.00..0.52m`) supporting a faceted obsidian cenotaph sarcophagus-bier draped
//        with a sculpted deep-plum velvet mantle trimmed in burnished gold, framed by 4
//        dramatic inward-curving obsidian-and-gold rib-buttresses (`R_inner >= 1.04m`,
//        reaching `y = 3.88m` with open zenith).
//      - Floating fractured Dark-Sun reliquary urn (`eclipseUrnPivot` at `y = 2.35m`,
//        isotropic luma guard `<= 0.642`, `>= 37cm` above bier mantle) cleft by a glowing
//        crimson-amethyst & gold fissure seam (`<= 1.78` HDR).
//      - Twin hovering beveled obsidian stele rune tablets (`tabletPivotL`, `tabletPivotR` at
//        `x = +-0.72m, y = 2.15m`, isotropic luma guard `<= 0.642`, `>= 22cm` clearance from
//        urn) inlaid with proud glowing violet-gold rune glyphs (`<= 1.78` HDR) bobbing &
//        tilting on opposing phases.
//      - Crisp domain-warped dark-core + razor-thin violet-gold & crimson-amethyst eclipse
//        filament ribbons (`eclipseVeilPivot` + `ECLIPSE_FILAMENT_FRAG`, NormalBlending,
//        depthWrite: false, `<= 1.78` HDR).
//
// Craft, Shading & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, ribbed & swept geometry (zero raw cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`CITADEL_RELIC_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, `normal`, uniforms.
//   - Architectural vertex-baker: attenuates upward-facing rim lighting by `(1 - ny * ny * 0.85)`,
//     decodes sRGB->linear (`Math.pow(c, 2.2)`), clamps every baked channel `<= 0.90`, enforces
//     linear luminance `<= 0.642` for `ny > 0.5` on static bases AND isotropically on ALL
//     vertices of every rotating, swinging, hovering, or tilting solid mesh.
//   - Zero per-frame heap allocations inside `setRelic`, `removeRelic`, `syncRelics`,
//     `setRelicActive`, `update`, or `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Locked Public API Contract Types & Constants
// ============================================================================

export type CitadelRelicKind =
  | 'sunforged_sovereign_throne'
  | 'glacial_astrolabe_lectern'
  | 'tempest_spire_belltower'
  | 'nightlord_eclipse_cenotaph';

export const CITADEL_RELIC_MAX_HDR = 1.8;
export const CITADEL_RELIC_PROXIMITY_RADIUS = 10.0;
export const CITADEL_RELIC_DEFAULT_POOL_SIZE = 12;
export const CITADEL_RELIC_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
export const CITADEL_RELIC_MAX_VERT_COLOR = 0.9;

export const CITADEL_RELIC_KINDS: readonly CitadelRelicKind[] = [
  'sunforged_sovereign_throne',
  'glacial_astrolabe_lectern',
  'tempest_spire_belltower',
  'nightlord_eclipse_cenotaph',
] as const;

export interface CitadelRelicSpec {
  readonly kind: CitadelRelicKind;
  readonly label: string;
  readonly roleTheme: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly accentHex: number;
}

export const CITADEL_RELIC_SPECS: Readonly<Record<CitadelRelicKind, CitadelRelicSpec>> = {
  sunforged_sovereign_throne: {
    kind: 'sunforged_sovereign_throne',
    label: 'Sunforged Sovereign Throne',
    roleTheme: 'Sunforged Grand Sanctum',
    footprintRadius: 1.62,
    approxWidth: 3.1,
    approxHeight: 3.95,
    accentHex: 0xf5b841,
  },
  glacial_astrolabe_lectern: {
    kind: 'glacial_astrolabe_lectern',
    label: 'Glacial Astrolabe Lectern',
    roleTheme: 'Frostpeak Grand Observatory',
    footprintRadius: 1.38,
    approxWidth: 2.6,
    approxHeight: 3.75,
    accentHex: 0x64d6ff,
  },
  tempest_spire_belltower: {
    kind: 'tempest_spire_belltower',
    label: 'Tempest Spire Belltower',
    roleTheme: 'Sky Citadel Bastion Spire',
    footprintRadius: 1.62,
    approxWidth: 3.1,
    approxHeight: 4.65,
    accentHex: 0x56a8ff,
  },
  nightlord_eclipse_cenotaph: {
    kind: 'nightlord_eclipse_cenotaph',
    label: 'Nightlord Eclipse Cenotaph',
    roleTheme: 'Abyssal Threshold Memorial',
    footprintRadius: 1.66,
    approxWidth: 3.2,
    approxHeight: 3.9,
    accentHex: 0xc258ff,
  },
};

export interface CitadelRelicSlot {
  id: string;
  kind: CitadelRelicKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  active?: boolean;
  activeBlend?: number;
  snapActive?: boolean;
}

export interface CitadelRelicsViewOptions {
  maxSlots?: number;
  proximityRadius?: number;
}

export interface CitadelRelicModelHandle {
  readonly group: THREE.Group;
  readonly kind: CitadelRelicKind;
  update(dt: number, time: number, activeBlend?: number): void;
  dispose(): void;
}

// ============================================================================
// 2. Internal Constants & Deterministic Helpers
// ============================================================================

const TAU = Math.PI * 2;
const TOP_CAP_LUMA_CAP = 0.642; // strictly < CITADEL_RELIC_TOP_CAP_MAX_LINEAR_LUMA (0.65)
const THRONE_MAX_HDR = 1.76;
const ASTROLABE_MAX_HDR = 1.76;
const GRIMOIRE_MAX_HDR = 1.74;
const BELLTOWER_MAX_HDR = 1.76;
const CENOTAPH_MAX_HDR = 1.78;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'sunforged_sovereign_throne':
      return 0;
    case 'glacial_astrolabe_lectern':
      return 1;
    case 'tempest_spire_belltower':
      return 2;
    case 'nightlord_eclipse_cenotaph':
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
  maxVal = CITADEL_RELIC_MAX_HDR,
): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, maxVal);
  return c;
}

// ============================================================================
// 3. Citadel Relics Material Palette (sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  // 1. Sunforged Sovereign Throne (Ivory Limestone, Brushed Gold, Crimson-Ochre Velvet & Lion Bronze)
  ivoryLight: { base: [0.66, 0.62, 0.55], rim: [0.82, 0.78, 0.7], ao: 0.28, spec: 0.2, rimStr: 0.36 },
  ivoryMid: { base: [0.54, 0.5, 0.44], rim: [0.74, 0.7, 0.62], ao: 0.32, spec: 0.2, rimStr: 0.38 },
  ivoryShadow: { base: [0.4, 0.37, 0.34], rim: [0.62, 0.58, 0.52], ao: 0.36, spec: 0.18, rimStr: 0.38 },
  brushedGold: { base: [0.76, 0.58, 0.2], rim: [0.89, 0.74, 0.38], ao: 0.2, spec: 0.54, rimStr: 0.46 },
  solarGold: { base: [0.82, 0.64, 0.22], rim: [0.9, 0.78, 0.42], ao: 0.18, spec: 0.56, rimStr: 0.46 },
  lionBronze: { base: [0.52, 0.37, 0.16], rim: [0.78, 0.6, 0.3], ao: 0.26, spec: 0.48, rimStr: 0.46 },
  crimsonVelvet: { base: [0.48, 0.11, 0.12], rim: [0.78, 0.34, 0.24], ao: 0.34, spec: 0.14, rimStr: 0.44 },
  ochreTrim: { base: [0.64, 0.38, 0.14], rim: [0.84, 0.58, 0.28], ao: 0.26, spec: 0.32, rimStr: 0.42 },

  // 2. Glacial Astrolabe Lectern (Frosty Granite, Pale Marble, Hammered Silver, Sapphire Ice & Grimoire)
  frostyGranite: { base: [0.38, 0.42, 0.48], rim: [0.62, 0.68, 0.78], ao: 0.34, spec: 0.22, rimStr: 0.42 },
  paleMarble: { base: [0.62, 0.65, 0.7], rim: [0.8, 0.84, 0.89], ao: 0.28, spec: 0.26, rimStr: 0.38 },
  marbleShadow: { base: [0.46, 0.5, 0.57], rim: [0.68, 0.74, 0.82], ao: 0.32, spec: 0.24, rimStr: 0.4 },
  hammeredSilver: { base: [0.58, 0.63, 0.7], rim: [0.82, 0.87, 0.92], ao: 0.22, spec: 0.56, rimStr: 0.48 },
  darkSilver: { base: [0.36, 0.41, 0.49], rim: [0.64, 0.72, 0.82], ao: 0.28, spec: 0.5, rimStr: 0.46 },
  sapphireIce: { base: [0.14, 0.36, 0.66], rim: [0.46, 0.76, 0.94], ao: 0.24, spec: 0.54, rimStr: 0.54 },
  cryoPrismFacet: { base: [0.22, 0.52, 0.78], rim: [0.58, 0.84, 0.94], ao: 0.2, spec: 0.58, rimStr: 0.52 },
  grimoireLeather: { base: [0.15, 0.17, 0.32], rim: [0.38, 0.44, 0.66], ao: 0.34, spec: 0.24, rimStr: 0.44 },
  parchmentIvory: { base: [0.68, 0.64, 0.54], rim: [0.82, 0.78, 0.68], ao: 0.28, spec: 0.12, rimStr: 0.34 },
  bookmarkCrimson: { base: [0.54, 0.12, 0.16], rim: [0.82, 0.32, 0.34], ao: 0.32, spec: 0.16, rimStr: 0.42 },

  // 3. Tempest Spire Belltower (Granite, Blue-Slate, Antique Bronze, Verdigris Copper & Bell Bronze)
  spireGranite: { base: [0.36, 0.38, 0.42], rim: [0.58, 0.62, 0.68], ao: 0.34, spec: 0.18, rimStr: 0.4 },
  blueSlate: { base: [0.25, 0.31, 0.4], rim: [0.48, 0.58, 0.72], ao: 0.32, spec: 0.24, rimStr: 0.44 },
  darkSlate: { base: [0.17, 0.22, 0.3], rim: [0.38, 0.48, 0.62], ao: 0.36, spec: 0.24, rimStr: 0.44 },
  antiqueBronze: { base: [0.54, 0.39, 0.18], rim: [0.78, 0.62, 0.32], ao: 0.26, spec: 0.48, rimStr: 0.46 },
  castBellBronze: { base: [0.66, 0.48, 0.21], rim: [0.86, 0.7, 0.36], ao: 0.22, spec: 0.54, rimStr: 0.48 },
  verdigrisCopper: { base: [0.22, 0.5, 0.46], rim: [0.46, 0.78, 0.72], ao: 0.28, spec: 0.34, rimStr: 0.46 },
  verdigrisDark: { base: [0.15, 0.36, 0.34], rim: [0.36, 0.64, 0.6], ao: 0.32, spec: 0.3, rimStr: 0.44 },
  belfryOak: { base: [0.34, 0.22, 0.13], rim: [0.58, 0.42, 0.26], ao: 0.34, spec: 0.18, rimStr: 0.4 },
  stormIron: { base: [0.2, 0.22, 0.27], rim: [0.46, 0.52, 0.62], ao: 0.32, spec: 0.46, rimStr: 0.46 },

  // 4. Nightlord Eclipse Cenotaph (Volcanic Basalt, Pitch Obsidian, Deep Plum Velvet & Eclipse Gold)
  volcanicBasalt: { base: [0.16, 0.15, 0.19], rim: [0.38, 0.34, 0.48], ao: 0.34, spec: 0.22, rimStr: 0.46 },
  basaltMid: { base: [0.23, 0.21, 0.27], rim: [0.46, 0.42, 0.56], ao: 0.32, spec: 0.24, rimStr: 0.46 },
  pitchObsidian: { base: [0.09, 0.07, 0.14], rim: [0.42, 0.26, 0.62], ao: 0.32, spec: 0.5, rimStr: 0.54 },
  obsidianBevel: { base: [0.14, 0.1, 0.22], rim: [0.5, 0.32, 0.7], ao: 0.28, spec: 0.54, rimStr: 0.56 },
  plumVelvet: { base: [0.24, 0.09, 0.26], rim: [0.56, 0.28, 0.62], ao: 0.34, spec: 0.16, rimStr: 0.48 },
  eclipseGold: { base: [0.68, 0.5, 0.18], rim: [0.86, 0.68, 0.34], ao: 0.22, spec: 0.52, rimStr: 0.46 },
  darkEclipseBronze: { base: [0.42, 0.3, 0.15], rim: [0.68, 0.52, 0.28], ao: 0.28, spec: 0.44, rimStr: 0.44 },
} as const satisfies Record<string, MatTone>;

// ============================================================================
// 4. Shared Scratch Objects & Architectural Vertex-Baker (World-Space Guarded)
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
 * World-space isotropic linear luminance guard for ALL rotating, swinging, hovering,
 * or tilting solid relic meshes: clamps every channel `<= CITADEL_RELIC_MAX_VERT_COLOR` (0.90)
 * AND enforces linear luminance `0.2126*r + 0.7152*g + 0.0722*b <= maxLuma` (`0.642`,
 * strictly `< 0.65`) on EVERY vertex so ANY world-space rotation guarantees `luma <= 0.65`.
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, CITADEL_RELIC_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, CITADEL_RELIC_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, CITADEL_RELIC_MAX_VERT_COLOR) : 0;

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
 * Static top-cap linear luminance & max vertex-color guard for grounded sanctum meshes:
 * clamps every baked channel `<= CITADEL_RELIC_MAX_VERT_COLOR` (0.90), and for every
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
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, CITADEL_RELIC_MAX_VERT_COLOR) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, CITADEL_RELIC_MAX_VERT_COLOR) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, CITADEL_RELIC_MAX_VERT_COLOR) : 0;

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

    let rLin = clamp(decodeSrgb ? srgbToLinear(rRaw) : rRaw, 0, CITADEL_RELIC_MAX_VERT_COLOR);
    let gLin = clamp(decodeSrgb ? srgbToLinear(gRaw) : gRaw, 0, CITADEL_RELIC_MAX_VERT_COLOR);
    let bLin = clamp(decodeSrgb ? srgbToLinear(bRaw) : bRaw, 0, CITADEL_RELIC_MAX_VERT_COLOR);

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
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, CITADEL_RELIC_MAX_VERT_COLOR);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, CITADEL_RELIC_MAX_VERT_COLOR);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, CITADEL_RELIC_MAX_VERT_COLOR);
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
 * Sweeps a beveled octagonal beam/rib cross-section along any 3D polyline.
 * Axis convention: `n = cross(t, refAxis)`, `b = cross(t, n)`; `halfWidths` spans `n`,
 * `halfThicknesses` spans `b`. For horizontal slabs swept along Z, pass `refAxis: [0, 1, 0]`
 * so `halfWidths` spans horizontal X and `halfThicknesses` spans vertical Y.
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
 * Faceted beveled torus ring in XZ plane (gold dais inlays, armillary bands, cradle rings).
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
 * Faceted bipyramid crystal, sunburst ray spear, storm orb, or finial gem.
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
 * Sculpted tapered 4-faceted solar spear-ray extending upward along `+Y` (`y = 0..length`).
 */
function buildRawSunRayBlade(
  length: number,
  halfWidth: number,
  halfDepth: number,
): THREE.BufferGeometry {
  return buildRawTurnedLoft(
    [
      { y: 0, rx: halfWidth * 0.72, rz: halfDepth * 0.78 },
      { y: length * 0.14, rx: halfWidth, rz: halfDepth },
      { y: length * 0.52, rx: halfWidth * 0.68, rz: halfDepth * 0.76 },
      { y: length * 0.84, rx: halfWidth * 0.28, rz: halfDepth * 0.42 },
      { y: length, rx: 0.003, rz: 0.003 },
    ],
    4,
    { capBottom: true, capTop: true },
  );
}

/**
 * Sculpted gently curved velvet tapestry banner or draped cloth hanging vertically along Y
 * with realistic cloth thickness and pleated wave folds (`y = 0` bottom hem -> `height` top).
 */
function buildRawDrapedCloth(
  width: number,
  height: number,
  thickness: number,
  segX = 8,
  segY = 8,
  waveAmp = 0.014,
  bellAmp = 0.022,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const stride = segX + 1;
  const halfT = thickness * 0.5;

  // Front face (offset +halfT in Z)
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = bottom -> 1 = top
    const y = v * height;
    const bell = Math.sin((1 - v) * Math.PI * 0.85) * bellAmp;
    const widthScale = lerp(0.94, 1.0, v);
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width * widthScale;
      const pleat = Math.sin(u * Math.PI * 4) * waveAmp * (1 - v * 0.65);
      pos.push(x, y, bell + pleat + halfT);
    }
  }

  // Back face (offset -halfT in Z)
  const backStart = pos.length / 3;
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = v * height;
    const bell = Math.sin((1 - v) * Math.PI * 0.85) * bellAmp;
    const widthScale = lerp(0.94, 1.0, v);
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width * widthScale;
      const pleat = Math.sin(u * Math.PI * 4) * waveAmp * (1 - v * 0.65);
      pos.push(x, y, bell + pleat - halfT);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const fA = iy * stride + ix;
      const fB = (iy + 1) * stride + ix;
      idx.push(fA, fA + 1, fB);
      idx.push(fA + 1, fB + 1, fB);

      const bA = backStart + iy * stride + ix;
      const bB = backStart + (iy + 1) * stride + ix;
      idx.push(bA, bB, bA + 1);
      idx.push(bA + 1, bB, bB + 1);
    }
  }

  // Stitch perimeter edges cleanly
  for (let ix = 0; ix < segX; ix++) {
    // Bottom edge (iy = 0)
    idx.push(ix, backStart + ix, ix + 1);
    idx.push(ix + 1, backStart + ix, backStart + ix + 1);
    // Top edge (iy = segY)
    const topOff = segY * stride;
    idx.push(topOff + ix, topOff + ix + 1, backStart + topOff + ix);
    idx.push(topOff + ix + 1, backStart + topOff + ix + 1, backStart + topOff + ix);
  }
  for (let iy = 0; iy < segY; iy++) {
    // Left edge (ix = 0)
    const lA = iy * stride;
    const lB = (iy + 1) * stride;
    idx.push(lA, lB, backStart + lA);
    idx.push(lB, backStart + lB, backStart + lA);
    // Right edge (ix = segX)
    const rA = iy * stride + segX;
    const rB = (iy + 1) * stride + segX;
    idx.push(rA, backStart + rA, rB);
    idx.push(rB, backStart + rA, backStart + rB);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Sculpted arched open celestial grimoire page-block (one side: `sideSign = -1` left, `+1` right),
 * resting cleanly in local XZ plane (`y >= 0`) with realistic upward parchment page arch.
 */
function buildRawGrimoirePageBlock(
  sideSign: 1 | -1,
  pageWidth = 0.28,
  pageDepth = 0.42,
  blockHeight = 0.044,
  segU = 8,
  segV = 4,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const stride = segU + 1;

  // Top arched surface
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const z = (v - 0.5) * pageDepth;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 = spine -> 1 = outer edge
      const x = sideSign * (0.008 + u * pageWidth);
      const arch = Math.sin(u * Math.PI * 0.92) * 0.032 + smoothstep(0, 0.22, u) * blockHeight;
      pos.push(x, arch, z);
    }
  }

  // Bottom flat cover-resting surface
  const botStart = pos.length / 3;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const z = (v - 0.5) * pageDepth;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const x = sideSign * (0.008 + u * pageWidth);
      pos.push(x, 0.0, z);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const tA = iv * stride + iu;
      const tB = (iv + 1) * stride + iu;
      const bA = botStart + iv * stride + iu;
      const bB = botStart + (iv + 1) * stride + iu;
      if (sideSign > 0) {
        idx.push(tA, tB, tA + 1);
        idx.push(tA + 1, tB, tB + 1);
        idx.push(bA, bA + 1, bB);
        idx.push(bA + 1, bB + 1, bB);
      } else {
        idx.push(tA, tA + 1, tB);
        idx.push(tA + 1, tB + 1, tB);
        idx.push(bA, bB, bA + 1);
        idx.push(bA + 1, bB, bB + 1);
      }
    }
  }

  // Stitch outer edge (iu = segU), spine (iu = 0), front (iv = segV), back (iv = 0)
  for (let iv = 0; iv < segV; iv++) {
    const oA = iv * stride + segU;
    const oB = (iv + 1) * stride + segU;
    const sA = iv * stride;
    const sB = (iv + 1) * stride;
    if (sideSign > 0) {
      idx.push(oA, oB, botStart + oA);
      idx.push(oB, botStart + oB, botStart + oA);
      idx.push(sA, botStart + sA, sB);
      idx.push(sB, botStart + sA, botStart + sB);
    } else {
      idx.push(oA, botStart + oA, oB);
      idx.push(oB, botStart + oA, botStart + oB);
      idx.push(sA, sB, botStart + sA);
      idx.push(sB, botStart + sB, botStart + sA);
    }
  }
  for (let iu = 0; iu < segU; iu++) {
    const fOff = segV * stride;
    if (sideSign > 0) {
      idx.push(fOff + iu, botStart + fOff + iu, fOff + iu + 1);
      idx.push(fOff + iu + 1, botStart + fOff + iu, botStart + fOff + iu + 1);
      idx.push(iu, iu + 1, botStart + iu);
      idx.push(iu + 1, botStart + iu + 1, botStart + iu);
    } else {
      idx.push(fOff + iu, fOff + iu + 1, botStart + fOff + iu);
      idx.push(fOff + iu + 1, botStart + fOff + iu + 1, botStart + fOff + iu);
      idx.push(iu, botStart + iu, iu + 1);
      idx.push(iu + 1, botStart + iu, botStart + iu + 1);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * True hollow multi-ring turned bronze bell (`y = -0.14` crown down to `-0.92` mouth,
 * `R_mouth = 0.44m`, inner cavity `R_inner = 0.36m`) with watertight continuous winding
 * so exterior, mouth rim, and inner acoustic cavity all have strictly outward-facing normals.
 */
function buildRawHollowBell(sides = 24): THREE.BufferGeometry {
  const rings: TurnedRing[] = [
    // Inner ceiling & inner cavity wall (y decreasing -> normals face INWARD into cavity)
    { y: -0.22, rx: 0.14 },
    { y: -0.34, rx: 0.18 },
    { y: -0.52, rx: 0.22 },
    { y: -0.7, rx: 0.27 },
    { y: -0.84, rx: 0.34 },
    { y: -0.92, rx: 0.36 },
    // Sound-bow mouth rim (r increasing -> normals face DOWN)
    { y: -0.92, rx: 0.44 },
    // Outer flared bell profile (y increasing -> normals face OUTWARD)
    { y: -0.86, rx: 0.425 },
    { y: -0.78, rx: 0.365 },
    { y: -0.66, rx: 0.295 },
    { y: -0.5, rx: 0.255 },
    { y: -0.34, rx: 0.235 },
    { y: -0.22, rx: 0.215 },
    { y: -0.14, rx: 0.145 },
  ];
  return buildRawTurnedLoft(rings, sides, { capBottom: true, capTop: true });
}

/**
 * Watertight flared 8-sided concave pagoda roof canopy with soffit underside & upturned eaves
 * (`y = 3.05..3.84m`, outer eave radius `1.56m`, cupola collar radius `0.46m`).
 */
function buildRawPagodaCanopy(sides = 8): THREE.BufferGeometry {
  const rings: TurnedRing[] = [
    // Inner soffit underside (r increasing, y decreasing -> normals face DOWN & IN)
    { y: 3.74, rx: 0.44 },
    { y: 3.46, rx: 0.84 },
    { y: 3.16, rx: 1.24 },
    { y: 3.05, rx: 1.5 },
    // Upturned eave fascia lip
    { y: 3.11, rx: 1.56 },
    { y: 3.17, rx: 1.52 },
    // Sculpted concave verdigris copper upper roof slope (r decreasing, y increasing -> normals face UP & OUT)
    { y: 3.24, rx: 1.26 },
    { y: 3.4, rx: 0.94 },
    { y: 3.6, rx: 0.68 },
    { y: 3.84, rx: 0.46 },
  ];
  return buildRawTurnedLoft(rings, sides, {
    capBottom: false,
    capTop: true,
    angleOffset: Math.PI / 8,
  });
}

// ============================================================================
// 5b. Custom UV-Mapped Shader Effect Geometries (`position + normal + uv`)
// ============================================================================

/**
 * Rising golden dawn-ember veil + faceted ember diamonds circling the Sunforged Throne sunburst
 * (`y = 1.45..3.88m`, pure `position + normal + uv`, WebGL2 safe).
 */
function buildDawnEmberMotesGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  // 1) Sheer open conical shimmer ribbons curving softly around the upper throne & sunburst
  const ribbonCount = 3;
  const segV = 18;
  const segU = 4;
  const stride = segU + 1;
  for (let r = 0; r < ribbonCount; r++) {
    const baseVert = pos.length / 3;
    const baseAng = (r / ribbonCount) * TAU + 0.35;
    const halfW = 0.085;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const y = lerp(1.55, 3.82, v);
      const ang = baseAng + v * Math.PI * 1.45;
      const rad = lerp(0.96, 1.18, Math.sin(v * Math.PI * 0.8)) + (r % 2) * 0.06;
      const cx = Math.cos(ang) * rad;
      const cz = -0.2 + Math.sin(ang) * rad * 0.55;
      const rx = Math.cos(ang);
      const rz = Math.sin(ang);
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const off = (u - 0.5) * 2 * halfW * Math.sin(v * Math.PI);
        pos.push(cx + rx * off * 0.3, y + off * 0.9, cz + rz * off * 0.3);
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

  // 2) 12 crisp small golden diamond ember shards floating around the sunburst perimeter
  const moteCount = 12;
  for (let m = 0; m < moteCount; m++) {
    const ang = (m / moteCount) * TAU + 0.18;
    const rad = 0.88 + (m % 3) * 0.14;
    const my = 1.85 + ((m * 0.37) % 1.0) * 1.85;
    const mx = Math.cos(ang) * rad;
    const mz = -0.24 + Math.sin(ang) * rad * 0.48;
    const sz = 0.032 + (m % 2) * 0.012;
    const baseV = pos.length / 3;
    // Double-sided vertical diamond quad
    pos.push(mx, my + sz * 1.5, mz);
    uvs.push(0.5, 1.0);
    pos.push(mx - sz, my, mz + sz * 0.25);
    uvs.push(0.0, 0.5);
    pos.push(mx, my - sz * 1.5, mz);
    uvs.push(0.5, 0.0);
    pos.push(mx + sz, my, mz - sz * 0.25);
    uvs.push(1.0, 0.5);
    idx.push(baseV, baseV + 1, baseV + 2);
    idx.push(baseV, baseV + 2, baseV + 3);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Arched rune-page shimmer sheet hovering cleanly 6mm above the open Celestial Grimoire pages
 * (pure `position + normal + uv`, WebGL2 safe).
 */
function buildGrimoireShimmerGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const segU = 12;
  const segV = 4;
  const stride = segU + 1;

  for (let side = -1; side <= 1; side += 2) {
    const baseVert = pos.length / 3;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const z = (v - 0.5) * 0.36;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const x = side * (0.025 + u * 0.24);
        const y = 0.052 + Math.sin(u * Math.PI * 0.92) * 0.032;
        pos.push(x, y, z);
        uvs.push(u, v);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      const rowA = baseVert + iv * stride;
      const rowB = baseVert + (iv + 1) * stride;
      for (let iu = 0; iu < segU; iu++) {
        if (side > 0) {
          idx.push(rowA + iu, rowB + iu, rowA + iu + 1);
          idx.push(rowA + iu + 1, rowB + iu, rowB + iu + 1);
        } else {
          idx.push(rowA + iu, rowA + iu + 1, rowB + iu);
          idx.push(rowA + iu + 1, rowB + iu + 1, rowB + iu);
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
 * Restrained dual-shell cyan-ice aurora halo cradling the hovering Cryo-Star Prism
 * (radius `<= 0.34m`, strictly clear of the `R = 0.55m` inner armillary ring; WebGL2 safe).
 */
function buildFrostAuraGeo(radius = 0.32, latSegs = 12, lonSegs = 18): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = lonSegs + 1;

  for (let iy = 0; iy <= latSegs; iy++) {
    const v = iy / latSegs;
    const phi = (v - 0.5) * Math.PI;
    const y = Math.sin(phi) * radius * 1.24;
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
 * Dual stacked annular gale-ring resonance discs expanding horizontally beneath the bell mouth
 * (`R = 0.24..1.28m`, pure `position + normal + uv`, WebGL2 safe).
 */
function buildGaleShockwaveGeo(
  innerR = 0.24,
  outerR = 1.28,
  radialSegs = 32,
  ringSteps = 8,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = radialSegs + 1;

  const layers: readonly { yOff: number; rScale: number; dish: number }[] = [
    { yOff: 0.0, rScale: 1.0, dish: -0.05 },
    { yOff: -0.26, rScale: 0.84, dish: -0.08 },
  ];

  for (let l = 0; l < layers.length; l++) {
    const layer = layers[l];
    const baseVert = pos.length / 3;
    for (let ir = 0; ir <= ringSteps; ir++) {
      const v = ir / ringSteps;
      const r = lerp(innerR, outerR, v) * layer.rScale;
      const y = layer.yOff + v * v * layer.dish;
      for (let s = 0; s <= radialSegs; s++) {
        const u = s / radialSegs;
        const a = u * TAU;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push(u, v);
      }
    }
    for (let ir = 0; ir < ringSteps; ir++) {
      const rowA = baseVert + ir * stride;
      const rowB = baseVert + (ir + 1) * stride;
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
 * 3 helical flowing dark-core eclipse filament ribbons swirling around the Dark-Sun Reliquary Urn
 * (`R = 0.42..0.52m`, cleanly between urn `0.31m` and rune tablets `0.53m`, WebGL2 safe).
 */
function buildEclipseFilamentsGeo(
  ribbonCount = 3,
  segV = 24,
  segU = 4,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = segU + 1;

  for (let r = 0; r < ribbonCount; r++) {
    const baseVert = pos.length / 3;
    const baseAng = (r / ribbonCount) * TAU;
    const halfW = 0.088 + (r % 2) * 0.016;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const y = lerp(-0.62, 0.64, v);
      const swirl = baseAng + v * Math.PI * 2.1;
      const rad = 0.41 + 0.095 * Math.sin(v * Math.PI) + (r % 2) * 0.025;
      const cx = Math.cos(swirl) * rad;
      const cz = Math.sin(swirl) * rad;
      const rx = Math.cos(swirl);
      const rz = Math.sin(swirl);

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const off = (u - 0.5) * 2.0 * halfW * Math.sin(v * Math.PI);
        pos.push(cx + rx * off * 0.28, y + off * 0.94, cz + rz * off * 0.28);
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

const CITADEL_RELIC_UV_NORMAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 1. Sunforged Sovereign Throne: Rising Dawn-Ember Motes & Sheer Solar Veil (<= 1.76 HDR)
const DAWN_EMBER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.1 + uPhase;

  float crossEnv = sin(u * 3.14159265);
  float endEnv = smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.84, 1.0, v));
  float streak = pow(clamp(0.5 + 0.5 * sin(v * 18.0 - t * 2.2 + sin(u * 6.2831 + t) * 0.8), 0.0, 1.0), 1.9);
  float sparkle = 0.72 + 0.28 * cos(v * 32.0 - t * 3.4);

  float energy = crossEnv * endEnv * (0.28 + 0.72 * streak) * sparkle * (0.22 + 0.78 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uRimColor, uCoreColor, clamp(crossEnv * streak, 0.0, 1.0)) * (0.64 + 0.36 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.18 + 0.24 * k), 0.0, 0.42);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2a. Glacial Astrolabe Lectern: Open Grimoire Rune-Page Shimmer (<= 1.74 HDR)
const GRIMOIRE_SHIMMER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uRuneCore;
uniform vec3 uRuneEdge;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.4 + uPhase;

  float marginU = smoothstep(0.06, 0.18, u) * (1.0 - smoothstep(0.82, 0.94, u));
  float marginV = smoothstep(0.08, 0.18, v) * (1.0 - smoothstep(0.82, 0.92, v));
  float lines = pow(clamp(0.5 + 0.5 * sin(v * 42.0), 0.0, 1.0), 3.0);
  float glyphs = 0.55 + 0.45 * cos(u * 26.0 + floor(v * 7.0) * 1.9);
  float scan = 0.65 + 0.35 * sin(v * 8.0 - t * 1.8);

  float energy = marginU * marginV * lines * glyphs * scan * (0.28 + 0.72 * k);
  if (energy < 0.025) discard;

  vec3 col = mix(uRuneEdge, uRuneCore, clamp(lines * scan, 0.0, 1.0)) * (0.62 + 0.38 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.22 + 0.34 * k), 0.0, 0.52);
  gl_FragColor = vec4(col, alpha);
}
`;

// 2b. Glacial Astrolabe Lectern: Cryo-Star Prism Cyan-Ice Aurora Halo (<= 1.76 HDR)
const FROST_AURA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uIceCore;
uniform vec3 uIceRim;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.5 + uPhase;

  float ndv = clamp(abs(normalize(vViewNormal).z), 0.0, 1.0);
  float rimSheen = pow(1.0 - ndv, 1.45) * 0.75 + pow(ndv, 2.2) * 0.25;
  float polarEnv = sin(v * 3.14159265);
  float auroraWave = 0.65 + 0.35 * sin(u * 18.8495 + sin(v * 8.0 - t) * 1.6 - t * 1.7);

  float energy = rimSheen * polarEnv * auroraWave * (0.28 + 0.72 * k);
  if (energy < 0.02) discard;

  vec3 col = mix(uIceRim, uIceCore, clamp(auroraWave * polarEnv, 0.0, 1.0)) * (0.64 + 0.36 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.18 + 0.24 * k), 0.0, 0.42);
  gl_FragColor = vec4(col, alpha);
}
`;

// 3. Tempest Spire Belltower: Cobalt-Gold Gale-Ring Shockwaves (<= 1.76 HDR)
const GALE_SHOCKWAVE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uGaleCobalt;
uniform vec3 uGaleGold;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0); // 0 = inner ring -> 1 = outer ring
  float t = uTime * 2.4 + uPhase;

  float radEnv = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.68, 1.0, v));
  float ringPhase = fract(v * 2.4 - t * 0.55);
  float waveCrest = exp(-pow((ringPhase - 0.5) * 5.2, 2.0));
  float windStreak = 0.72 + 0.28 * cos(u * 37.6991 - t * 2.6 + v * 6.0);

  float energy = radEnv * waveCrest * windStreak * (0.18 + 0.82 * k);
  if (energy < 0.02) discard;

  float goldMix = clamp(pow(waveCrest, 1.6) * (0.55 + 0.45 * sin(u * 12.566 + t)), 0.0, 1.0);
  vec3 col = mix(uGaleCobalt, uGaleGold, goldMix) * (0.66 + 0.36 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.22 + 0.34 * k), 0.0, 0.52);
  gl_FragColor = vec4(col, alpha);
}
`;

// 4. Nightlord Eclipse Cenotaph: Crisp Domain-Warped Dark-Core Eclipse Filaments (<= 1.78 HDR)
const ECLIPSE_FILAMENT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActive;
uniform vec3 uDarkCore;
uniform vec3 uVioletEdge;
uniform vec3 uGoldFilament;
varying vec2 vUv;
varying vec3 vViewNormal;

void main() {
  float k = clamp(uActive, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);
  float v = clamp(vUv.y, 0.0, 1.0);
  float t = uTime * 2.2 + uPhase;

  float crossEnv = sin(u * 3.14159265);
  float endEnv = smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.86, 1.0, v));

  // Two-stage domain-warped ridge coordinates for sharp eclipse ribbons (zero circular spots)
  float warp1 = sin(v * 11.0 - t * 1.9 + u * 5.0) * 0.32;
  float warp2 = cos(v * 19.0 + t * 1.4 - warp1 * 3.5) * 0.18;
  float coord = (u - 0.5) * 2.6 + warp1 + warp2;

  float darkBand = exp(-coord * coord * 6.5);
  float sharpRim = pow(clamp(1.0 - abs(abs(coord) - 0.52) * 3.8, 0.0, 1.0), 2.2);
  float goldThread = pow(clamp(1.0 - abs(abs(coord) - 0.66) * 6.0, 0.0, 1.0), 2.8)
    * (0.65 + 0.35 * sin(v * 24.0 - t * 3.0));

  float shape = clamp(darkBand * 0.72 + sharpRim * 0.95 + goldThread, 0.0, 1.0);
  float energy = crossEnv * endEnv * shape * (0.28 + 0.72 * k);
  if (energy < 0.025) discard;

  vec3 col = uDarkCore * darkBand + uVioletEdge * sharpRim * (0.65 + 0.38 * k)
    + uGoldFilament * goldThread * (0.72 + 0.34 * k);
  col = min(col, vec3(1.8));
  float alpha = clamp(energy * (0.36 + 0.34 * k), 0.0, 0.68);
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
    color: makeClampedColor(r, g, b, maxHdr),
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  mat.name = name;
  matsOut.push(mat);
  return mat;
}

// ============================================================================
// 8. Relic 1: Sunforged Sovereign Throne (`sunforged_sovereign_throne`)
// ============================================================================

interface SunforgedThroneGeos {
  throneBase: THREE.BufferGeometry;
  sunburstHalo: THREE.BufferGeometry;
  solarCore: THREE.BufferGeometry;
  dawnEmbers: THREE.BufferGeometry;
}

interface SunforgedThroneRig {
  root: THREE.Group;
  sunburstHaloPivot: THREE.Group;
  dawnMotesPivot: THREE.Group;
  solarCoreMat: THREE.MeshBasicMaterial;
  dawnEmberMat: THREE.ShaderMaterial;
}

function buildSunforgedThroneGeos(): SunforgedThroneGeos {
  const baseParts: THREE.BufferGeometry[] = [];

  // 1) Stepped 3-tier circular ivory-limestone & brushed-gold dais (`y = 0.00..0.52m`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.54 },
        { y: 0.02, rx: 1.54 },
        { y: 0.15, rx: 1.51 },
        { y: 0.18, rx: 1.47 },
      ],
      24,
    ),
    TONE.ivoryMid,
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
    baseParts,
    buildRawFacetedRing(1.48, 0.022, 8, 28, 0.72),
    TONE.brushedGold,
    0,
    0.172,
    0,
  );

  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.17, rx: 1.33 },
        { y: 0.32, rx: 1.29 },
        { y: 0.35, rx: 1.25 },
      ],
      24,
    ),
    TONE.ivoryLight,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.26, 0.022, 8, 26, 0.72),
    TONE.brushedGold,
    0,
    0.342,
    0,
  );

  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.34, rx: 1.11 },
        { y: 0.49, rx: 1.07 },
        { y: 0.52, rx: 1.03 },
      ],
      24,
    ),
    TONE.ivoryLight,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.04, 0.024, 8, 24, 0.72),
    TONE.brushedGold,
    0,
    0.512,
    0,
  );

  // 8 inlaid gold sunburst spokes flush on upper dais deck
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.036, 0.014, 0.42, 0.008),
      TONE.brushedGold,
      Math.sin(a) * 0.8,
      0.514,
      Math.cos(a) * 0.8,
      0,
      a,
      0,
    );
  }

  // 2) Front royal approach stairs (+Z) & beveled gilded cheek curbs (flush at minY = 0)
  const stepSpecs: readonly { w: number; h: number; d: number; y: number; z: number }[] = [
    { w: 1.18, h: 0.175, d: 0.32, y: 0.0, z: 1.4 },
    { w: 1.1, h: 0.175, d: 0.3, y: 0.17, z: 1.18 },
    { w: 1.02, h: 0.175, d: 0.28, y: 0.34, z: 0.96 },
  ];
  for (let i = 0; i < stepSpecs.length; i++) {
    const st = stepSpecs[i];
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(st.w, st.h, st.d, 0.022),
      TONE.ivoryLight,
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
    // Gold step nosing bar
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(st.w * 0.97, 0.022, 0.036, 0.006),
      TONE.brushedGold,
      0,
      st.y + st.h - 0.016,
      st.z + st.d * 0.46,
    );
  }
  // Royal crimson carpet runner descending the stairs
  placeTonePart(
    baseParts,
    buildRawSweptRib(
      [
        [0, 0.526, 0.56],
        [0, 0.524, 0.86],
        [0, 0.355, 1.08],
        [0, 0.185, 1.32],
        [0, 0.018, 1.54],
      ],
      [0.34, 0.34, 0.36, 0.38, 0.4],
      [0.012, 0.012, 0.012, 0.012, 0.012],
      { refAxis: [0, 1, 0], bevelRatio: 0.25 },
    ),
    TONE.crimsonVelvet,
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

  // Twin gilded cheek curbs flanking the stairs
  for (let side = -1; side <= 1; side += 2) {
    const sx = side * 0.61;
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.14, 0.24, 0.72, 0.024, { topTaperZ: 0.88 }),
      TONE.ivoryMid,
      sx,
      0.0,
      1.2,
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
      buildRawSweptRib(
        [
          [sx, 0.6, 0.86],
          [sx, 0.44, 1.12],
          [sx, 0.28, 1.38],
          [sx, 0.2, 1.56],
        ],
        [0.072, 0.07, 0.068, 0.076],
        [0.042, 0.042, 0.042, 0.048],
        { refAxis: [0, 1, 0], bevelRatio: 0.34 },
      ),
      TONE.brushedGold,
    );
    // Bronze scroll finial at front foot of curb
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.085 },
          { y: 0.12, rx: 0.095 },
          { y: 0.24, rx: 0.075 },
          { y: 0.31, rx: 0.03 },
        ],
        10,
      ),
      TONE.lionBronze,
      sx,
      0.0,
      1.54,
      0,
      0,
      0,
      1,
      1,
      1,
      true,
    );
  }

  // 3) High Royal Throne Core (`y = 0.52..2.58m`)
  // Seat plinth block (`z = -0.24..+0.54m`, centered `z = +0.15m`)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.36, 0.14, 0.84, 0.03),
    TONE.ivoryShadow,
    0,
    0.51,
    0.15,
  );
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.24, 0.48, 0.76, 0.032),
    TONE.ivoryLight,
    0,
    0.64,
    0.15,
  );
  // Front antique-bronze solar relief apron on seat plinth
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.92, 0.34, 0.05, 0.014),
    TONE.lionBronze,
    0,
    0.7,
    0.53,
  );
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.46, 0.2, 0.045, 0.012),
    TONE.brushedGold,
    0,
    0.77,
    0.55,
  );

  // Stepped throne back-wall (`z = -0.24..-0.12m`, cornice rear `-0.25m`, well clear of halo at `-0.38m`!)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.18, 1.98, 0.13, 0.028, { topTaperX: 0.92 }),
    TONE.ivoryMid,
    0,
    0.52,
    -0.18,
  );
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.96, 0.24, 0.14, 0.026, { topTaperX: 0.84 }),
    TONE.ivoryLight,
    0,
    2.44,
    -0.18,
  );
  // Gilded royal cornice hood & arch molding
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.28, 0.09, 0.16, 0.022),
    TONE.brushedGold,
    0,
    2.46,
    -0.17,
  );
  placeTonePart(
    baseParts,
    buildRawSweptRib(
      [
        [-0.46, 2.38, -0.11],
        [-0.36, 2.6, -0.11],
        [0, 2.74, -0.11],
        [0.36, 2.6, -0.11],
        [0.46, 2.38, -0.11],
      ],
      [0.036, 0.04, 0.048, 0.04, 0.036],
      [0.032, 0.034, 0.038, 0.034, 0.032],
      { refAxis: [0, 0, 1], bevelRatio: 0.34 },
    ),
    TONE.brushedGold,
  );

  // 4) Twin 12-fluted Corinthian ivory-limestone & gold column piers (`x = +-0.68m, z = -0.14m`)
  for (let side = -1; side <= 1; side += 2) {
    const cx = side * 0.68;
    const cz = -0.14;
    // Attic base
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.52, rx: 0.18 },
          { y: 0.59, rx: 0.17 },
          { y: 0.66, rx: 0.14 },
          { y: 0.72, rx: 0.155 },
          { y: 0.77, rx: 0.125 },
        ],
        14,
      ),
      TONE.ivoryShadow,
      cx,
      0,
      cz,
    );
    // 12-fluted shaft (`R = 0.115 -> 0.098m`)
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.76, rx: 0.118, fluteAmp: 0.055 },
          { y: 1.32, rx: 0.112, fluteAmp: 0.06 },
          { y: 1.88, rx: 0.104, fluteAmp: 0.06 },
          { y: 2.38, rx: 0.096, fluteAmp: 0.055 },
        ],
        24,
        { fluteLobes: 12 },
      ),
      TONE.ivoryLight,
      cx,
      0,
      cz,
    );
    // Gilded astragal & Corinthian acanthus capital (`y = 2.36..2.60m`, rear `-0.27m`)
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 2.35, rx: 0.115 },
          { y: 2.4, rx: 0.105 },
          { y: 2.48, rx: 0.132, fluteAmp: 0.08 },
          { y: 2.56, rx: 0.148, fluteAmp: 0.07 },
          { y: 2.61, rx: 0.13 },
        ],
        16,
        { fluteLobes: 8 },
      ),
      TONE.brushedGold,
      cx,
      0,
      cz,
    );
    // Turned brushed-gold flame-urn finial (`y = 2.61..2.88m`, `R <= 0.075m`, rear `-0.215m`)
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 2.61, rx: 0.072 },
          { y: 2.66, rx: 0.048 },
          { y: 2.74, rx: 0.074 },
          { y: 2.81, rx: 0.042 },
          { y: 2.88, rx: 0.008 },
        ],
        12,
      ),
      TONE.solarGold,
      cx,
      0,
      cz,
    );
  }

  // 5) Quilted Crimson-Ochre Velvet Seat Cushion & Draped Backrest Tapestry Banner
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.08, 0.17, 0.66, 0.052, { topTaperX: 0.96, topTaperZ: 0.96 }),
    TONE.crimsonVelvet,
    0,
    1.11,
    0.17,
  );
  // Gold cord piping & quilt tufts on seat cushion
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.11, 0.026, 0.69, 0.01),
    TONE.brushedGold,
    0,
    1.11,
    0.17,
  );
  for (let tx = -1; tx <= 1; tx++) {
    for (let tz = -1; tz <= 1; tz += 2) {
      placeTonePart(
        baseParts,
        buildRawBipyramid(0.024, 0.024, 0.016, 0.008, 6),
        TONE.solarGold,
        tx * 0.28,
        1.278,
        0.17 + tz * 0.14,
      );
    }
  }
  // Draped crimson backrest tapestry banner hanging down throne back (`y = 1.26..2.42m`)
  placeTonePart(
    baseParts,
    buildRawDrapedCloth(0.74, 1.14, 0.028, 8, 8, 0.012, 0.02),
    TONE.crimsonVelvet,
    0,
    1.28,
    -0.095,
  );
  // Gold banner valance bar & solar chevron trim
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.8, 0.044, 0.044, 0.012),
    TONE.brushedGold,
    0,
    2.4,
    -0.095,
  );
  // Scalloped gold fringe tassels along banner bottom
  for (let f = -3; f <= 3; f++) {
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 0.0, rx: 0.014 },
          { y: 0.05, rx: 0.022 },
          { y: 0.08, rx: 0.012 },
        ],
        6,
      ),
      TONE.ochreTrim,
      f * 0.1,
      1.21,
      -0.082,
    );
  }

  // 6) Sculpted Winged-Lion Antique-Bronze Armrests (`x = +-0.64m`)
  for (let side = -1; side <= 1; side += 2) {
    const ax = side * 0.64;
    // Carved bronze front & mid support pedestals
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: 1.08, rx: 0.095, rz: 0.11 },
          { y: 1.24, rx: 0.072, rz: 0.085 },
          { y: 1.44, rx: 0.084, rz: 0.096 },
          { y: 1.54, rx: 0.096, rz: 0.11 },
        ],
        10,
      ),
      TONE.lionBronze,
      ax,
      0,
      0.44,
    );
    // Swept armrest beam curving forward from column pier to lion-head finial
    placeTonePart(
      baseParts,
      buildRawSweptRib(
        [
          [ax, 1.58, -0.08],
          [ax, 1.55, 0.14],
          [ax, 1.58, 0.36],
          [ax, 1.62, 0.52],
        ],
        [0.078, 0.074, 0.078, 0.086],
        [0.052, 0.048, 0.054, 0.062],
        { refAxis: [0, 1, 0], bevelRatio: 0.35 },
      ),
      TONE.lionBronze,
    );
    // Sculpted chamfered lion-head finial (`z = +0.54m`, facing `+Z`)
    // Mane ruff
    placeTonePart(
      baseParts,
      buildRawTurnedLoft(
        [
          { y: -0.06, rx: 0.105, rz: 0.11, fluteAmp: 0.12 },
          { y: 0.0, rx: 0.125, rz: 0.128, fluteAmp: 0.14 },
          { y: 0.07, rx: 0.092, rz: 0.096, fluteAmp: 0.1 },
        ],
        12,
        { fluteLobes: 6 },
      ),
      TONE.brushedGold,
      ax,
      1.63,
      0.52,
      Math.PI * 0.45,
      0,
      0,
    );
    // Lion brow & snout
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.11, 0.11, 0.13, 0.032, { topTaperX: 0.78, topTaperZ: 0.74 }),
      TONE.lionBronze,
      ax,
      1.58,
      0.6,
      0.14,
      0,
      0,
    );
    // Swept feathered bronze wing volute fanning outward & back along each armrest flank
    for (let w = 0; w < 3; w++) {
      const wy = 1.52 - w * 0.075;
      const wzEnd = 0.02 - w * 0.06;
      const wOut = side * (0.71 + w * 0.028);
      placeTonePart(
        baseParts,
        buildRawSweptRib(
          [
            [ax + side * 0.04, 1.58 - w * 0.04, 0.44 - w * 0.05],
            [wOut, wy + 0.04, 0.24 - w * 0.05],
            [wOut + side * 0.03, wy - 0.04, wzEnd],
          ],
          [0.026, 0.024, 0.014],
          [0.044, 0.038, 0.018],
          { refAxis: [0, 1, 0], bevelRatio: 0.32 },
        ),
        w === 0 ? TONE.brushedGold : TONE.lionBronze,
      );
    }
  }

  // 7) Rotating Multi-Ray Golden Sunburst Halo Arch (local origin at pivot `(0, 2.78, -0.38)`, isotropicGuard = true)
  const haloParts: THREE.BufferGeometry[] = [];
  // Outer solar crown ring in XY plane (`R = 0.62m`, half-thickness `0.026m` -> Z extent `+-0.026m`)
  placeTonePart(
    haloParts,
    buildRawFacetedRing(0.62, 0.032, 8, 32, 0.8),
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
  // Inner antique-bronze bezel filigree ring (`R = 0.42m`)
  placeTonePart(
    haloParts,
    buildRawFacetedRing(0.42, 0.024, 8, 24, 0.82),
    TONE.lionBronze,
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
  // Central dark-bronze solar core bezel collar (`R = 0.20m`)
  placeTonePart(
    haloParts,
    buildRawFacetedRing(0.2, 0.026, 8, 20, 0.85),
    TONE.lionBronze,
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

  // 12 alternating long/short tapered faceted sun-rays (peak reach `0.62 + 0.54 = 1.16m` -> top `y = 3.94m`!)
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU;
    const isLong = i % 2 === 0;
    const rayLen = isLong ? 0.54 : 0.3;
    const rayW = isLong ? 0.068 : 0.048;
    const rayD = isLong ? 0.026 : 0.02;
    const baseR = 0.62;
    // Spoke from center collar to outer wheel
    placeTonePart(
      haloParts,
      buildRawSunRayBlade(0.42, 0.022, 0.016),
      TONE.lionBronze,
      Math.sin(ang) * 0.2,
      Math.cos(ang) * 0.2,
      0,
      0,
      0,
      -ang,
      1,
      1,
      1,
      false,
      true,
    );
    // Radiant outer sun-ray blade
    placeTonePart(
      haloParts,
      buildRawSunRayBlade(rayLen, rayW, rayD),
      isLong ? TONE.solarGold : TONE.brushedGold,
      Math.sin(ang) * baseR,
      Math.cos(ang) * baseR,
      0,
      0,
      0,
      -ang,
      1,
      1,
      1,
      false,
      true,
    );
  }

  // 8) Central Dawn-Gold Solar Core Jewel (`<= 1.76` HDR)
  const coreParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    coreParts,
    buildRawBipyramid(0.15, 0.055, 0.16, 0.16, 10),
    [0.88, 0.74, 0.34],
    [0.72, 0.44, 0.14],
    0,
    0,
    0.01,
  );

  return {
    throneBase: mergeSculptedGeos(baseParts, true, false, true),
    sunburstHalo: mergeSculptedGeos(haloParts, true, true, false),
    solarCore: mergeSculptedGeos(coreParts, false, false, false),
    dawnEmbers: buildDawnEmberMotesGeo(),
  };
}

function instantiateSunforgedThroneRig(
  geos: SunforgedThroneGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): SunforgedThroneRig {
  const root = new THREE.Group();
  root.name = `${prefix}_sunforged_sovereign_throne_root`;

  const baseMesh = new THREE.Mesh(geos.throneBase, solidMat);
  baseMesh.name = `${prefix}_throne_base_mesh`;
  root.add(baseMesh);

  const sunburstHaloPivot = new THREE.Group();
  sunburstHaloPivot.name = `${prefix}_sunburst_halo_pivot`;
  sunburstHaloPivot.position.set(0, 2.78, -0.38);
  root.add(sunburstHaloPivot);

  const haloMesh = new THREE.Mesh(geos.sunburstHalo, solidMat);
  haloMesh.name = `${prefix}_sunburst_halo_mesh`;
  sunburstHaloPivot.add(haloMesh);

  const solarCoreMat = createLuminousMat(
    `${prefix}_solar_core_mat`,
    1.55,
    1.18,
    0.42,
    THRONE_MAX_HDR,
    matsOut,
  );
  const solarCoreMesh = new THREE.Mesh(geos.solarCore, solarCoreMat);
  solarCoreMesh.name = `${prefix}_solar_core_mesh`;
  sunburstHaloPivot.add(solarCoreMesh);

  const dawnMotesPivot = new THREE.Group();
  dawnMotesPivot.name = `${prefix}_dawn_motes_pivot`;
  root.add(dawnMotesPivot);

  const dawnEmberMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_RELIC_UV_NORMAL_VERT,
    fragmentShader: DAWN_EMBER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0 },
      uCoreColor: { value: makeClampedColor(1.74, 1.38, 0.56, THRONE_MAX_HDR) },
      uRimColor: { value: makeClampedColor(1.42, 0.72, 0.18, THRONE_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  dawnEmberMat.name = `${prefix}_dawn_ember_shader_mat`;
  matsOut.push(dawnEmberMat);

  const dawnMotesMesh = new THREE.Mesh(geos.dawnEmbers, dawnEmberMat);
  dawnMotesMesh.name = `${prefix}_dawn_motes_mesh`;
  dawnMotesPivot.add(dawnMotesMesh);

  return {
    root,
    sunburstHaloPivot,
    dawnMotesPivot,
    solarCoreMat,
    dawnEmberMat,
  };
}

function animateSunforgedThroneRig(
  rig: SunforgedThroneRig,
  time: number,
  activeBlend: number,
  phase: number,
): void {
  const b = clamp(activeBlend, 0, 1);
  // Steady royal rotation of the 12-ray golden sunburst halo around Z
  const spinRate = lerp(0.12, 0.42, b);
  rig.sunburstHaloPivot.rotation.set(0, 0, time * spinRate + phase * 0.25);

  // Subtle breathing pulse on dawn-gold solar core (strictly <= 1.76 HDR)
  const pulse = 0.92 + 0.08 * Math.sin(time * 2.6 + phase);
  const gain = lerp(0.76, 1.0, b) * pulse;
  setClampedRGB(rig.solarCoreMat.color, 1.72 * gain, 1.28 * gain, 0.44 * gain, THRONE_MAX_HDR);

  // Gentle helical drift of rising dawn-ember motes
  rig.dawnMotesPivot.rotation.set(0, Math.sin(time * 0.55 + phase) * 0.22 + time * lerp(0.08, 0.26, b), 0);
  rig.dawnMotesPivot.position.set(0, Math.sin(time * 1.3 + phase) * 0.04 * (0.3 + 0.7 * b), 0);

  rig.dawnEmberMat.uniforms.uTime.value = time;
  rig.dawnEmberMat.uniforms.uActive.value = b;
}

// ============================================================================
// 9. Relic 2: Glacial Astrolabe Lectern (`glacial_astrolabe_lectern`)
// ============================================================================

interface GlacialAstrolabeGeos {
  lecternBase: THREE.BufferGeometry;
  grimoireShimmer: THREE.BufferGeometry;
  armillaryOuter: THREE.BufferGeometry;
  armillaryInner: THREE.BufferGeometry;
  cryoPrismSolid: THREE.BufferGeometry;
  cryoPrismCore: THREE.BufferGeometry;
  frostAura: THREE.BufferGeometry;
}

interface GlacialAstrolabeRig {
  root: THREE.Group;
  armillaryOuterPivot: THREE.Group;
  armillaryInnerPivot: THREE.Group;
  cryoPrismPivot: THREE.Group;
  cryoCoreMat: THREE.MeshBasicMaterial;
  grimoireShimmerMat: THREE.ShaderMaterial;
  frostAuraMat: THREE.ShaderMaterial;
}

function buildGlacialAstrolabeGeos(): GlacialAstrolabeGeos {
  const baseParts: THREE.BufferGeometry[] = [];

  // 1) Two-tier chamfered frosty-granite & pale-marble hexagonal pedestal (`y = 0.00..0.46m`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.24 },
        { y: 0.03, rx: 1.24 },
        { y: 0.2, rx: 1.2 },
        { y: 0.24, rx: 1.14 },
      ],
      6,
      { angleOffset: Math.PI / 6 },
    ),
    TONE.frostyGranite,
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
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.23, rx: 0.98 },
        { y: 0.42, rx: 0.94 },
        { y: 0.46, rx: 0.88 },
      ],
      6,
      { angleOffset: Math.PI / 6 },
    ),
    TONE.paleMarble,
  );
  // Hammered-silver hexagonal skirt & collar moldings
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.06, 0.022, 6, 6, 0.8),
    TONE.hammeredSilver,
    0,
    0.242,
    0,
    0,
    Math.PI / 6,
    0,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.84, 0.02, 6, 6, 0.8),
    TONE.hammeredSilver,
    0,
    0.462,
    0,
    0,
    Math.PI / 6,
    0,
  );

  // 2) Waisted fluted marble observatory column (`y = 0.45..1.52m`) & 3 silver collar bands
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.45, rx: 0.46, fluteAmp: 0.04 },
        { y: 0.66, rx: 0.36, fluteAmp: 0.06 },
        { y: 1.0, rx: 0.3, fluteAmp: 0.065 },
        { y: 1.32, rx: 0.38, fluteAmp: 0.05 },
        { y: 1.5, rx: 0.49, fluteAmp: 0.03 },
      ],
      18,
      { fluteLobes: 6 },
    ),
    TONE.paleMarble,
  );
  const collarSpecs: readonly { y: number; r: number }[] = [
    { y: 0.56, r: 0.41 },
    { y: 1.0, r: 0.325 },
    { y: 1.44, r: 0.465 },
  ];
  for (let i = 0; i < collarSpecs.length; i++) {
    placeTonePart(
      baseParts,
      buildRawFacetedRing(collarSpecs[i].r, 0.028, 8, 18, 0.9),
      TONE.hammeredSilver,
      0,
      collarSpecs[i].y,
      0,
    );
  }

  // 3) 6 angled deep-sapphire cryo-crystal buttress ribs anchored around the hexagonal plinth
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    placeTonePart(
      baseParts,
      buildRawSweptRib(
        [
          [sa * 1.02, 0.22, ca * 1.02],
          [sa * 0.82, 0.62, ca * 0.82],
          [sa * 0.6, 1.04, ca * 0.6],
          [sa * 0.46, 1.42, ca * 0.46],
        ],
        [0.056, 0.064, 0.052, 0.04],
        [0.068, 0.074, 0.06, 0.044],
        { refAxis: [0, 1, 0], bevelRatio: 0.36 },
      ),
      TONE.sapphireIce,
    );
    // Hammered-silver crystal foot shoe & upper bracket clasp
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.14, 0.14, 0.18, 0.024),
      TONE.darkSilver,
      sa * 1.04,
      0.18,
      ca * 1.04,
      0,
      a,
      0,
    );
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.11, 0.09, 0.13, 0.018),
      TONE.hammeredSilver,
      sa * 0.48,
      1.37,
      ca * 0.48,
      0,
      a,
      0,
    );
  }

  // 4) Angled Engraved Marble & Silver Reading Desk + Open Celestial Grimoire (`y = 1.48..1.84m`, tilted toward +Z)
  const deskTiltX = 0.44; // ~25.2 deg tilted toward reader at +Z
  const deskY = 1.62;
  const deskZ = 0.24;

  // Under-desk carved marble corbel bracket
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.68, 0.18, 0.5, 0.03, { bottomTaperX: 0.72, bottomTaperZ: 0.74 }),
    TONE.marbleShadow,
    0,
    1.44,
    0.14,
  );
  // Sloped marble lectern slab & hammered-silver rim frame
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.96, 0.064, 0.64, 0.018),
    TONE.paleMarble,
    0,
    deskY,
    deskZ,
    deskTiltX,
    0,
    0,
  );
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.0, 0.036, 0.68, 0.012),
    TONE.hammeredSilver,
    0,
    deskY - 0.012,
    deskZ,
    deskTiltX,
    0,
    0,
  );
  // Lower book-stop silver lip ledge at +Z edge
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.94, 0.056, 0.044, 0.01),
    TONE.hammeredSilver,
    0,
    deskY - 0.125,
    deskZ + 0.275,
    deskTiltX,
    0,
    0,
  );

  // Open Celestial Grimoire resting cleanly atop the angled desk
  // Indigo leather twin covers + spine
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(0.66, 0.022, 0.46, 0.008),
    TONE.grimoireLeather,
    0,
    deskY + 0.054,
    deskZ + 0.02,
    deskTiltX,
    0,
    0,
  );
  // Gold corner clasps on grimoire cover
  for (let cx = -1; cx <= 1; cx += 2) {
    for (let cz = -1; cz <= 1; cz += 2) {
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(0.065, 0.028, 0.065, 0.006),
        TONE.brushedGold,
        cx * 0.305,
        deskY + 0.056 - cz * 0.088,
        deskZ + 0.02 + cz * 0.195,
        deskTiltX,
        0,
        0,
      );
    }
  }
  // Sculpted arched curved ivory parchment page-blocks (left & right)
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      baseParts,
      buildRawGrimoirePageBlock(side as 1 | -1, 0.28, 0.42, 0.042),
      TONE.parchmentIvory,
      0,
      deskY + 0.068,
      deskZ + 0.024,
      deskTiltX,
      0,
      0,
    );
  }
  // Draped crimson silk ribbon bookmark spilling down over the lower desk lip
  placeTonePart(
    baseParts,
    buildRawSweptRib(
      [
        [0.01, deskY + 0.12, deskZ - 0.04],
        [0.02, deskY + 0.03, deskZ + 0.16],
        [0.03, deskY - 0.08, deskZ + 0.31],
        [0.035, deskY - 0.26, deskZ + 0.35],
        [0.04, deskY - 0.38, deskZ + 0.34],
      ],
      [0.018, 0.02, 0.022, 0.024, 0.028],
      [0.006, 0.006, 0.006, 0.006, 0.006],
      { refAxis: [0, 1, 0], bevelRatio: 0.2 },
    ),
    TONE.bookmarkCrimson,
  );

  // 5) Twin Overarching Hammered-Silver Meridian Support Horns (`y = 1.44..3.75m`)
  // Center of armillary is `(0, 2.78, -0.06)`, outer ring reaches `R = 0.816m`.
  // Support horns sweep outside at `R >= 0.94m` (inner edge `>= 0.895m` -> `>= 7.9cm` clearance!).
  for (let side = -1; side <= 1; side += 2) {
    const pts: [number, number, number][] = [
      [side * 0.42, 1.44, -0.26],
      [side * 0.78, 1.78, -0.18],
      [side * 1.0, 2.28, -0.09],
      [side * 1.04, 2.78, -0.06],
      [side * 0.92, 3.28, -0.06],
      [side * 0.56, 3.58, -0.06],
      [side * 0.06, 3.68, -0.06],
    ];
    placeTonePart(
      baseParts,
      buildRawSweptRib(
        pts,
        [0.055, 0.052, 0.048, 0.046, 0.044, 0.04, 0.034],
        [0.052, 0.048, 0.044, 0.042, 0.04, 0.036, 0.032],
        { refAxis: [0, 0, 1], bevelRatio: 0.34 },
      ),
      TONE.hammeredSilver,
    );
    // Decorative sapphire-and-silver wing-finial at equatorial meridian elbow (`x = +-1.14m, y = 2.78m`)
    placeTonePart(
      baseParts,
      buildRawBipyramid(0.065, 0.05, 0.16, 0.14, 6),
      TONE.sapphireIce,
      side * 1.15,
      2.78,
      -0.06,
      0,
      0,
      -side * Math.PI * 0.5,
    );
    placeTonePart(
      baseParts,
      buildRawFacetedRing(0.062, 0.018, 6, 12, 0.9),
      TONE.brushedGold,
      side * 1.06,
      2.78,
      -0.06,
      0,
      0,
      Math.PI * 0.5,
    );
  }
  // Zenith celestial spire finial (`y = 3.64..3.76m`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 3.64, rx: 0.085 },
        { y: 3.69, rx: 0.062 },
        { y: 3.75, rx: 0.01 },
      ],
      10,
    ),
    TONE.brushedGold,
    0,
    0,
    -0.06,
  );

  // 6) Outer Engraved Silver Armillary Ecliptic Ring (`R = 0.78m`, `isotropicGuard = true`)
  const outerParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    outerParts,
    buildRawFacetedRing(0.78, 0.036, 8, 36, 0.92),
    TONE.hammeredSilver,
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
  // Subtle brushed-gold inner engraved meridian band (`R = 0.76m`, `minorR = 0.014m` -> inner edge `0.746m`)
  placeTonePart(
    outerParts,
    buildRawFacetedRing(0.76, 0.014, 6, 32, 1.35),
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
  // 12 brushed-gold zodiac degree markers around the outer rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    placeTonePart(
      outerParts,
      buildRawChamferedBlock(0.034, 0.056, 0.072, 0.008),
      TONE.brushedGold,
      Math.cos(a) * 0.79,
      Math.sin(a) * 0.79,
      0,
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

  // 7) Inner Counter-Rotating Tilted Meridian Ring (`R = 0.58m`, `isotropicGuard = true`, `>= 13.4cm` clearance!)
  const innerParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    innerParts,
    buildRawFacetedRing(0.58, 0.03, 8, 32, 0.9),
    TONE.hammeredSilver,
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
  // 8 sapphire-ice degree gems inset on the inner meridian ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    placeTonePart(
      innerParts,
      buildRawBipyramid(0.026, 0.026, 0.032, 0.032, 6),
      TONE.sapphireIce,
      Math.cos(a) * 0.58,
      Math.sin(a) * 0.58,
      0,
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

  // 8) Hovering Faceted 8-Point Glacial Sapphire Cryo-Star Prism (`isotropicGuard = true`)
  const prismSolidParts: THREE.BufferGeometry[] = [];
  // Central sculpted vertical glacial sapphire octahedron-prism (`H = 0.52m`, `R = 0.16m`)
  placeTonePart(
    prismSolidParts,
    buildRawBipyramid(0.16, 0.16, 0.27, 0.27, 8),
    TONE.cryoPrismFacet,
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
  // 4 horizontal equatorial crystal star points (`reach = 0.24m`)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      prismSolidParts,
      buildRawBipyramid(0.056, 0.056, 0.23, 0.04, 4),
      TONE.sapphireIce,
      0,
      0,
      0,
      Math.PI * 0.5,
      a,
      0,
      1,
      1,
      1,
      false,
      true,
    );
  }
  // Delicate silver-and-gold equatorial cage ring clasping the prism
  placeTonePart(
    prismSolidParts,
    buildRawFacetedRing(0.18, 0.015, 6, 16, 0.9),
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

  // Luminous inner glacial star heart edges (`<= 1.76` HDR)
  const prismCoreParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    prismCoreParts,
    buildRawBipyramid(0.088, 0.088, 0.295, 0.295, 6),
    [0.54, 0.88, 0.9],
    [0.24, 0.62, 0.88],
  );

  // Position grimoire shimmer directly above the tilted pages
  const grimoireShimmer = transformGeo(
    buildGrimoireShimmerGeo(),
    0,
    deskY + 0.072,
    deskZ + 0.026,
    deskTiltX,
    0,
    0,
  );

  return {
    lecternBase: mergeSculptedGeos(baseParts, true, false, true),
    grimoireShimmer,
    armillaryOuter: mergeSculptedGeos(outerParts, true, true, false),
    armillaryInner: mergeSculptedGeos(innerParts, true, true, false),
    cryoPrismSolid: mergeSculptedGeos(prismSolidParts, true, true, false),
    cryoPrismCore: mergeSculptedGeos(prismCoreParts, false, false, false),
    frostAura: buildFrostAuraGeo(0.32, 12, 18),
  };
}

function instantiateGlacialAstrolabeRig(
  geos: GlacialAstrolabeGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): GlacialAstrolabeRig {
  const root = new THREE.Group();
  root.name = `${prefix}_glacial_astrolabe_lectern_root`;

  const baseMesh = new THREE.Mesh(geos.lecternBase, solidMat);
  baseMesh.name = `${prefix}_lectern_base_mesh`;
  root.add(baseMesh);

  const grimoireShimmerMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_RELIC_UV_NORMAL_VERT,
    fragmentShader: GRIMOIRE_SHIMMER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0 },
      uRuneCore: { value: makeClampedColor(1.22, 1.66, 1.74, GRIMOIRE_MAX_HDR) },
      uRuneEdge: { value: makeClampedColor(0.42, 0.96, 1.48, GRIMOIRE_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  grimoireShimmerMat.name = `${prefix}_grimoire_shimmer_shader_mat`;
  matsOut.push(grimoireShimmerMat);

  const grimoireShimmerMesh = new THREE.Mesh(geos.grimoireShimmer, grimoireShimmerMat);
  grimoireShimmerMesh.name = `${prefix}_grimoire_shimmer_mesh`;
  root.add(grimoireShimmerMesh);

  const armillaryOuterPivot = new THREE.Group();
  armillaryOuterPivot.name = `${prefix}_armillary_outer_pivot`;
  armillaryOuterPivot.position.set(0, 2.78, -0.06);
  root.add(armillaryOuterPivot);

  const armillaryOuterMesh = new THREE.Mesh(geos.armillaryOuter, solidMat);
  armillaryOuterMesh.name = `${prefix}_armillary_outer_mesh`;
  armillaryOuterPivot.add(armillaryOuterMesh);

  const armillaryInnerPivot = new THREE.Group();
  armillaryInnerPivot.name = `${prefix}_armillary_inner_pivot`;
  armillaryInnerPivot.position.set(0, 2.78, -0.06);
  root.add(armillaryInnerPivot);

  const armillaryInnerMesh = new THREE.Mesh(geos.armillaryInner, solidMat);
  armillaryInnerMesh.name = `${prefix}_armillary_inner_mesh`;
  armillaryInnerPivot.add(armillaryInnerMesh);

  const cryoPrismPivot = new THREE.Group();
  cryoPrismPivot.name = `${prefix}_cryo_prism_pivot`;
  cryoPrismPivot.position.set(0, 2.78, -0.06);
  root.add(cryoPrismPivot);

  const cryoPrismSolidMesh = new THREE.Mesh(geos.cryoPrismSolid, solidMat);
  cryoPrismSolidMesh.name = `${prefix}_cryo_prism_solid_mesh`;
  cryoPrismPivot.add(cryoPrismSolidMesh);

  const cryoCoreMat = createLuminousMat(
    `${prefix}_cryo_core_mat`,
    0.72,
    1.54,
    1.74,
    ASTROLABE_MAX_HDR,
    matsOut,
  );
  const cryoPrismCoreMesh = new THREE.Mesh(geos.cryoPrismCore, cryoCoreMat);
  cryoPrismCoreMesh.name = `${prefix}_cryo_prism_core_mesh`;
  cryoPrismPivot.add(cryoPrismCoreMesh);

  const frostAuraMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_RELIC_UV_NORMAL_VERT,
    fragmentShader: FROST_AURA_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0 },
      uIceCore: { value: makeClampedColor(0.95, 1.62, 1.76, ASTROLABE_MAX_HDR) },
      uIceRim: { value: makeClampedColor(0.28, 0.92, 1.56, ASTROLABE_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  frostAuraMat.name = `${prefix}_frost_aura_shader_mat`;
  matsOut.push(frostAuraMat);

  const frostAuraMesh = new THREE.Mesh(geos.frostAura, frostAuraMat);
  frostAuraMesh.name = `${prefix}_frost_aura_mesh`;
  cryoPrismPivot.add(frostAuraMesh);

  return {
    root,
    armillaryOuterPivot,
    armillaryInnerPivot,
    cryoPrismPivot,
    cryoCoreMat,
    grimoireShimmerMat,
    frostAuraMat,
  };
}

function animateGlacialAstrolabeRig(
  rig: GlacialAstrolabeRig,
  time: number,
  activeBlend: number,
  phase: number,
): void {
  const b = clamp(activeBlend, 0, 1);

  // Outer silver ecliptic ring spins gracefully around Y with gentle nutation
  const outerSpeed = lerp(0.18, 0.62, b);
  rig.armillaryOuterPivot.rotation.set(
    Math.sin(time * 0.72 + phase) * lerp(0.06, 0.14, b),
    time * outerSpeed + phase,
    Math.cos(time * 0.58 + phase) * 0.08,
  );

  // Inner meridian ring counter-rotates briskly on an inclined celestial axis
  const innerSpeed = lerp(0.28, 0.96, b);
  rig.armillaryInnerPivot.rotation.set(
    0.46 + Math.cos(time * 0.85 + phase) * lerp(0.12, 0.24, b),
    -time * innerSpeed - phase * 0.7,
    0.34 + Math.sin(time * 0.64 + phase) * 0.18,
  );

  // Hovering Cryo-Star Prism levitates & spins smoothly at the astrolabe focus
  const bob = Math.sin(time * 1.9 + phase) * lerp(0.018, 0.044, b);
  rig.cryoPrismPivot.position.set(0, 2.78 + bob, -0.06);
  rig.cryoPrismPivot.rotation.set(
    Math.sin(time * 1.1 + phase) * 0.09,
    time * lerp(0.45, 1.35, b) + phase,
    0,
  );

  const pulse = 0.92 + 0.08 * Math.sin(time * 3.1 + phase);
  const gain = lerp(0.74, 1.0, b) * pulse;
  setClampedRGB(rig.cryoCoreMat.color, 0.72 * gain, 1.54 * gain, 1.74 * gain, ASTROLABE_MAX_HDR);

  rig.grimoireShimmerMat.uniforms.uTime.value = time;
  rig.grimoireShimmerMat.uniforms.uActive.value = b;
  rig.frostAuraMat.uniforms.uTime.value = time;
  rig.frostAuraMat.uniforms.uActive.value = b;
}

// ============================================================================
// 10. Relic 3: Tempest Spire Belltower (`tempest_spire_belltower`)
// ============================================================================

interface TempestBelltowerGeos {
  belltowerBase: THREE.BufferGeometry;
  stormOrb: THREE.BufferGeometry;
  bronzeBell: THREE.BufferGeometry;
  bronzeClapper: THREE.BufferGeometry;
  galeRings: THREE.BufferGeometry;
}

interface TempestBelltowerRig {
  root: THREE.Group;
  bellSwingPivot: THREE.Group;
  clapperSwingPivot: THREE.Group;
  galeRingPivot: THREE.Group;
  stormOrbMat: THREE.MeshBasicMaterial;
  galeRingMat: THREE.ShaderMaterial;
}

function buildTempestBelltowerGeos(): TempestBelltowerGeos {
  const baseParts: THREE.BufferGeometry[] = [];

  // 1) Stepped octagonal granite & blue-slate plinth (`y = 0.00..0.52m`, width ~3.08m)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.54 },
        { y: 0.03, rx: 1.54 },
        { y: 0.24, rx: 1.5 },
        { y: 0.28, rx: 1.44 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.spireGranite,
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
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.27, rx: 1.32 },
        { y: 0.48, rx: 1.28 },
        { y: 0.52, rx: 1.22 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.blueSlate,
  );
  // Central inlaid bronze wind-rose acoustic medallion on floor (`y = 0.522m`)
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.56, 0.022, 8, 24, 0.55),
    TONE.antiqueBronze,
    0,
    0.522,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.04, 0.014, 1.06, 0.006),
      TONE.antiqueBronze,
      0,
      0.516,
      0,
      0,
      a,
      0,
    );
  }

  // 2) 4 Sturdy Chamfered Blue-Slate Belfry Corner Piers (`x/z = +-0.86m`, open central bay `1.38m`)
  const pierCoords: readonly [number, number][] = [
    [-0.86, -0.86],
    [0.86, -0.86],
    [0.86, 0.86],
    [-0.86, 0.86],
  ];
  const bandYs = [1.14, 1.94, 2.74];
  for (let i = 0; i < pierCoords.length; i++) {
    const [px, pz] = pierCoords[i];
    // Pier granite plinth shoe
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.42, 0.24, 0.42, 0.032, { topTaperX: 0.88, topTaperZ: 0.88 }),
      TONE.spireGranite,
      px,
      0.5,
      pz,
    );
    // Tapered chamfered blue-slate corner pier (`y = 0.72..3.08m`)
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.34, 2.36, 0.34, 0.042, { topTaperX: 0.78, topTaperZ: 0.78 }),
      TONE.blueSlate,
      px,
      0.72,
      pz,
    );
    // 3 riveted antique-bronze structural tie-bands around each pier
    for (let b = 0; b < bandYs.length; b++) {
      const by = bandYs[b];
      const t = (by - 0.72) / 2.36;
      const bw = lerp(0.37, 0.3, t);
      placeTonePart(
        baseParts,
        buildRawChamferedBlock(bw, 0.072, bw, 0.018),
        TONE.antiqueBronze,
        px,
        by,
        pz,
      );
    }
    // Pier capital bolster block
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.36, 0.12, 0.36, 0.026),
      TONE.darkSlate,
      px,
      2.98,
      pz,
    );
  }

  // 3) 4 Carved Gothic-Pointed Arch Spandrels linking the 4 corner piers at the crown (`y = 2.52..3.10m`)
  for (let side = 0; side < 4; side++) {
    const ry = (side / 4) * TAU;
    for (let h = -1; h <= 1; h += 2) {
      const archPts: [number, number, number][] = [
        [h * 0.76, 2.48, 0.86],
        [h * 0.62, 2.76, 0.86],
        [h * 0.34, 2.95, 0.86],
        [0, 3.04, 0.86],
      ];
      placeTonePart(
        baseParts,
        buildRawSweptRib(
          archPts,
          [0.085, 0.078, 0.072, 0.074],
          [0.095, 0.088, 0.082, 0.084],
          { refAxis: [0, 0, 1], bevelRatio: 0.32 },
        ),
        TONE.darkSlate,
        0,
        0,
        0,
        0,
        ry,
        0,
      );
    }
    // Crown tie-beam cornice above each arch
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(1.88, 0.11, 0.24, 0.024),
      TONE.antiqueBronze,
      0,
      3.02,
      0.86,
      0,
      ry,
      0,
    );
  }

  // 4) Heavy Belfry Cross-Yoke Beam & Twin Bronze Bell-Bearing Brackets (`y = 2.86..3.04m`, spanning X)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.96, 0.16, 0.22, 0.028),
    TONE.belfryOak,
    0,
    2.92,
    0,
  );
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.08, 0.24, 0.26, 0.016),
      TONE.stormIron,
      side * 0.42,
      2.8,
      0,
    );
  }

  // 5) Swept 8-Ribbed Verdigris-Copper Pagoda Canopy (`y = 3.05..3.84m`, eaves `R = 1.56m`)
  placeTonePart(baseParts, buildRawPagodaCanopy(8), TONE.verdigrisCopper);

  // 8 proud curved antique-bronze hip-ridge ribs + upturned dragon-scroll eave finials
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ridgePts: [number, number, number][] = [
      [sa * 0.46, 3.85, ca * 0.46],
      [sa * 0.72, 3.61, ca * 0.72],
      [sa * 1.0, 3.4, ca * 1.0],
      [sa * 1.32, 3.23, ca * 1.32],
      [sa * 1.56, 3.16, ca * 1.56],
      [sa * 1.66, 3.24, ca * 1.66],
    ];
    placeTonePart(
      baseParts,
      buildRawSweptRib(
        ridgePts,
        [0.032, 0.034, 0.036, 0.038, 0.04, 0.022],
        [0.04, 0.042, 0.044, 0.046, 0.044, 0.026],
        { refAxis: [0, 1, 0], bevelRatio: 0.34 },
      ),
      TONE.antiqueBronze,
    );
  }

  // 6) Octagonal Cupola Lantern Cap (`y = 3.82..4.18m`) & Lightning-Rod Spire (`y = 4.18..4.65m`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 3.82, rx: 0.48 },
        { y: 3.92, rx: 0.44 },
        { y: 4.08, rx: 0.34 },
        { y: 4.18, rx: 0.16 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.verdigrisDark,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.45, 0.026, 8, 8, 0.8),
    TONE.antiqueBronze,
    0,
    3.85,
    0,
    0,
    Math.PI / 8,
    0,
  );
  // Burnished-bronze lightning-rod spire shaft & twin storm collector rings
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 4.16, rx: 0.12 },
        { y: 4.24, rx: 0.055 },
        { y: 4.48, rx: 0.028 },
        { y: 4.54, rx: 0.042 },
      ],
      10,
    ),
    TONE.castBellBronze,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.14, 0.016, 6, 16, 0.9),
    TONE.antiqueBronze,
    0,
    4.32,
    0,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.1, 0.014, 6, 14, 0.9),
    TONE.antiqueBronze,
    0,
    4.44,
    0,
  );

  // 7) Cobalt-Gold Storm Orb Finial at `y = 4.58m` (`<= 1.76` HDR)
  const orbParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    orbParts,
    buildRawBipyramid(0.088, 0.088, 0.11, 0.09, 10),
    [0.64, 0.88, 0.9],
    [0.32, 0.56, 0.88],
    0,
    4.56,
    0,
  );

  // 8) Heavy Suspended Carved Bronze Resonance Bell (local origin at `bellSwingPivot (0, 2.84, 0)`, isotropicGuard = true)
  const bellParts: THREE.BufferGeometry[] = [];
  // Iron-strapped timber headstock counterweight & bronze trunnion axle
  placeTonePart(
    bellParts,
    buildRawChamferedBlock(0.76, 0.16, 0.24, 0.028, { topTaperX: 0.86 }),
    TONE.belfryOak,
    0,
    -0.05,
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
    bellParts,
    buildRawTurnedLoft(
      [
        { y: -0.44, rx: 0.036 },
        { y: 0.44, rx: 0.036 },
      ],
      10,
    ),
    TONE.stormIron,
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
  // 4 sculpted bronze cannon-loops uniting crown to headstock
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    placeTonePart(
      bellParts,
      buildRawSweptRib(
        [
          [Math.cos(a) * 0.12, -0.15, Math.sin(a) * 0.12],
          [Math.cos(a) * 0.15, -0.09, Math.sin(a) * 0.15],
          [Math.cos(a) * 0.09, -0.04, Math.sin(a) * 0.09],
        ],
        [0.024, 0.022, 0.024],
        [0.024, 0.022, 0.024],
        { refAxis: [0, 1, 0], bevelRatio: 0.32 },
      ),
      TONE.castBellBronze,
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
  // Hollow flared multi-ring turned bronze bell body (`y = -0.14..-0.92m`, `R_mouth = 0.44m`, `R_inner = 0.36m`)
  placeTonePart(
    bellParts,
    buildRawHollowBell(24),
    TONE.castBellBronze,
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
  // Sculpted raised bronze relief bands around shoulder & sound-bow
  placeTonePart(
    bellParts,
    buildRawFacetedRing(0.242, 0.018, 8, 24, 0.9),
    TONE.antiqueBronze,
    0,
    -0.31,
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
    bellParts,
    buildRawFacetedRing(0.395, 0.022, 8, 28, 0.85),
    TONE.antiqueBronze,
    0,
    -0.81,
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

  // 9) Independently Lagged Articulated Bronze Clapper (local origin at `clapperSwingPivot (0, -0.22, 0)`, isotropicGuard = true)
  const clapperParts: THREE.BufferGeometry[] = [];
  placeTonePart(
    clapperParts,
    buildRawTurnedLoft(
      [
        { y: -0.78, rx: 0.012 },
        { y: -0.72, rx: 0.042 },
        { y: -0.66, rx: 0.088 },
        { y: -0.6, rx: 0.068 },
        { y: -0.55, rx: 0.026 },
        { y: -0.02, rx: 0.022 },
        { y: 0.0, rx: 0.032 },
      ],
      12,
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

  return {
    belltowerBase: mergeSculptedGeos(baseParts, true, false, true),
    stormOrb: mergeSculptedGeos(orbParts, false, false, false),
    bronzeBell: mergeSculptedGeos(bellParts, true, true, false),
    bronzeClapper: mergeSculptedGeos(clapperParts, true, true, false),
    galeRings: buildGaleShockwaveGeo(0.24, 1.28, 32, 8),
  };
}

function instantiateTempestBelltowerRig(
  geos: TempestBelltowerGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): TempestBelltowerRig {
  const root = new THREE.Group();
  root.name = `${prefix}_tempest_spire_belltower_root`;

  const baseMesh = new THREE.Mesh(geos.belltowerBase, solidMat);
  baseMesh.name = `${prefix}_belltower_base_mesh`;
  root.add(baseMesh);

  const stormOrbMat = createLuminousMat(
    `${prefix}_storm_orb_mat`,
    0.88,
    1.46,
    1.74,
    BELLTOWER_MAX_HDR,
    matsOut,
  );
  const stormOrbMesh = new THREE.Mesh(geos.stormOrb, stormOrbMat);
  stormOrbMesh.name = `${prefix}_storm_orb_mesh`;
  root.add(stormOrbMesh);

  const bellSwingPivot = new THREE.Group();
  bellSwingPivot.name = `${prefix}_bell_swing_pivot`;
  bellSwingPivot.position.set(0, 2.84, 0);
  root.add(bellSwingPivot);

  const bellMesh = new THREE.Mesh(geos.bronzeBell, solidMat);
  bellMesh.name = `${prefix}_bronze_bell_mesh`;
  bellSwingPivot.add(bellMesh);

  const clapperSwingPivot = new THREE.Group();
  clapperSwingPivot.name = `${prefix}_clapper_swing_pivot`;
  clapperSwingPivot.position.set(0, -0.22, 0);
  bellSwingPivot.add(clapperSwingPivot);

  const clapperMesh = new THREE.Mesh(geos.bronzeClapper, solidMat);
  clapperMesh.name = `${prefix}_bronze_clapper_mesh`;
  clapperSwingPivot.add(clapperMesh);

  const galeRingPivot = new THREE.Group();
  galeRingPivot.name = `${prefix}_gale_ring_pivot`;
  galeRingPivot.position.set(0, 1.56, 0);
  root.add(galeRingPivot);

  const galeRingMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_RELIC_UV_NORMAL_VERT,
    fragmentShader: GALE_SHOCKWAVE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0 },
      uGaleCobalt: { value: makeClampedColor(0.36, 0.94, 1.74, BELLTOWER_MAX_HDR) },
      uGaleGold: { value: makeClampedColor(1.74, 1.36, 0.48, BELLTOWER_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  galeRingMat.name = `${prefix}_gale_ring_shader_mat`;
  matsOut.push(galeRingMat);

  const galeRingMesh = new THREE.Mesh(geos.galeRings, galeRingMat);
  galeRingMesh.name = `${prefix}_gale_ring_mesh`;
  galeRingPivot.add(galeRingMesh);

  return {
    root,
    bellSwingPivot,
    clapperSwingPivot,
    galeRingPivot,
    stormOrbMat,
    galeRingMat,
  };
}

function animateTempestBelltowerRig(
  rig: TempestBelltowerRig,
  time: number,
  activeBlend: number,
  phase: number,
): void {
  const b = clamp(activeBlend, 0, 1);

  // Heavy pendulum bell swing around X (peak <= 0.25 rad -> >= 30cm pier clearance!)
  const tollFreq = lerp(1.15, 1.75, b);
  const bellAmp = lerp(0.055, 0.245, b);
  const bellAngle = Math.sin(time * tollFreq + phase) * bellAmp;
  rig.bellSwingPivot.rotation.set(bellAngle, 0, 0);

  // Independently lagged clapper articulation inside bell cavity (|rel| <= 0.19 rad -> >= 11cm wall clearance!)
  const clapperAmp = lerp(0.04, 0.185, b);
  const clapperRel = Math.sin(time * tollFreq + phase - 0.72) * clapperAmp;
  rig.clapperSwingPivot.rotation.set(clapperRel, 0, 0);

  // Crackling storm orb pulse (clamped <= 1.76 HDR)
  const crackle = 0.86 + 0.14 * Math.sin(time * 6.4 + phase) * Math.cos(time * 2.9 + phase);
  const gain = lerp(0.72, 1.0, b) * crackle;
  setClampedRGB(rig.stormOrbMat.color, 0.92 * gain, 1.48 * gain, 1.74 * gain, BELLTOWER_MAX_HDR);

  // Expanding cobalt-gold gale-ring shockwave rotation & shader advance
  rig.galeRingPivot.rotation.set(0, time * lerp(0.14, 0.48, b) + phase, 0);
  rig.galeRingMat.uniforms.uTime.value = time;
  rig.galeRingMat.uniforms.uActive.value = b;
}

// ============================================================================
// 11. Relic 4: Nightlord Eclipse Cenotaph (`nightlord_eclipse_cenotaph`)
// ============================================================================

interface NightlordCenotaphGeos {
  cenotaphBase: THREE.BufferGeometry;
  eclipseUrn: THREE.BufferGeometry;
  urnFissure: THREE.BufferGeometry;
  tabletStone: THREE.BufferGeometry;
  tabletRunes: THREE.BufferGeometry;
  eclipseFilaments: THREE.BufferGeometry;
}

interface NightlordCenotaphRig {
  root: THREE.Group;
  eclipseUrnPivot: THREE.Group;
  tabletPivotL: THREE.Group;
  tabletPivotR: THREE.Group;
  eclipseVeilPivot: THREE.Group;
  urnFissureMat: THREE.MeshBasicMaterial;
  tabletRunesMat: THREE.MeshBasicMaterial;
  eclipseFilamentMat: THREE.ShaderMaterial;
}

function buildNightlordCenotaphGeos(): NightlordCenotaphGeos {
  const baseParts: THREE.BufferGeometry[] = [];

  // 1) Stepped volcanic-basalt & obsidian octagonal memorial dais (`y = 0.00..0.52m`, width ~3.16m)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.0, rx: 1.58 },
        { y: 0.03, rx: 1.58 },
        { y: 0.24, rx: 1.53 },
        { y: 0.28, rx: 1.47 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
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
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 0.27, rx: 1.29 },
        { y: 0.48, rx: 1.25 },
        { y: 0.52, rx: 1.19 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    TONE.pitchObsidian,
  );
  // Burnished eclipse-gold dais molding rings
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.48, 0.02, 8, 8, 0.72),
    TONE.eclipseGold,
    0,
    0.276,
    0,
    0,
    Math.PI / 8,
    0,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(1.2, 0.02, 8, 8, 0.72),
    TONE.eclipseGold,
    0,
    0.516,
    0,
    0,
    Math.PI / 8,
    0,
  );

  // 2) Faceted Obsidian Cenotaph Sarcophagus-Bier & Sculpted Deep-Plum Velvet Mantle (`y = 0.52..1.44m`)
  // Stepped basalt bier skirt
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.56, 0.16, 1.04, 0.038, { topTaperX: 0.94, topTaperZ: 0.94 }),
    TONE.basaltMid,
    0,
    0.51,
    0,
  );
  // Main faceted pitch-obsidian sarcophagus body (`y = 0.66..1.24m`)
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.42, 0.58, 0.92, 0.048, { topTaperX: 0.92, topTaperZ: 0.92 }),
    TONE.pitchObsidian,
    0,
    0.66,
    0,
  );
  // Gilded memorial relief cartouches on front (+Z) and back (-Z)
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.76, 0.34, 0.045, 0.014),
      TONE.darkEclipseBronze,
      0,
      0.78,
      side * 0.45,
    );
    placeTonePart(
      baseParts,
      buildRawBipyramid(0.11, 0.032, 0.13, 0.13, 6),
      TONE.eclipseGold,
      0,
      0.95,
      side * 0.475,
    );
  }
  // Draped deep-plum velvet mantle across bier top & cascading down front/back lips
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.06, 0.088, 0.88, 0.026),
    TONE.plumVelvet,
    0,
    1.23,
    0,
  );
  placeTonePart(
    baseParts,
    buildRawChamferedBlock(1.1, 0.026, 0.91, 0.008),
    TONE.eclipseGold,
    0,
    1.23,
    0,
  );
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      baseParts,
      buildRawDrapedCloth(0.74, 0.52, 0.026, 8, 6, 0.012, 0.016),
      TONE.plumVelvet,
      0,
      0.74,
      side * 0.455,
      0,
      side > 0 ? 0 : Math.PI,
      0,
    );
    // Gold braid hem trim on velvet drape
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.72, 0.03, 0.032, 0.008),
      TONE.eclipseGold,
      0,
      0.73,
      side * 0.465,
    );
  }
  // Top obsidian & gold levitation cradle ring (`y = 1.32..1.42m`)
  placeTonePart(
    baseParts,
    buildRawTurnedLoft(
      [
        { y: 1.31, rx: 0.4 },
        { y: 1.37, rx: 0.36 },
        { y: 1.42, rx: 0.32 },
      ],
      12,
    ),
    TONE.obsidianBevel,
  );
  placeTonePart(
    baseParts,
    buildRawFacetedRing(0.35, 0.02, 8, 20, 0.8),
    TONE.eclipseGold,
    0,
    1.415,
    0,
  );

  // 3) 4 Dramatic Inward-Curving Obsidian-and-Gold Rib-Buttresses (`45°, 135°, 225°, 315°`, `R_inner >= 1.04m`, zenith `3.88m`)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ribPts: [number, number, number][] = [
      [sa * 1.36, 0.24, ca * 1.36],
      [sa * 1.46, 0.96, ca * 1.46],
      [sa * 1.36, 1.72, ca * 1.36],
      [sa * 1.18, 2.48, ca * 1.18],
      [sa * 0.94, 3.22, ca * 0.94],
      [sa * 0.62, 3.86, ca * 0.62],
    ];
    // Obsidian primary buttress rib
    placeTonePart(
      baseParts,
      buildRawSweptRib(
        ribPts,
        [0.095, 0.088, 0.08, 0.072, 0.058, 0.022],
        [0.115, 0.105, 0.094, 0.084, 0.068, 0.028],
        { refAxis: [0, 1, 0], bevelRatio: 0.36 },
      ),
      TONE.obsidianBevel,
    );
    // Proud burnished-gold inner spine trim along each rib
    const goldPts: [number, number, number][] = ribPts.map(([x, y, z], idx) => {
      const pull = idx === 5 ? 0.97 : 0.92;
      return [x * pull, y, z * pull];
    });
    placeTonePart(
      baseParts,
      buildRawSweptRib(
        goldPts,
        [0.028, 0.026, 0.024, 0.022, 0.02, 0.014],
        [0.036, 0.034, 0.032, 0.028, 0.024, 0.018],
        { refAxis: [0, 1, 0], bevelRatio: 0.3 },
      ),
      TONE.eclipseGold,
    );
    // Corner buttress anchor shoe on basalt dais
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.28, 0.24, 0.34, 0.032),
      TONE.volcanicBasalt,
      sa * 1.38,
      0.22,
      ca * 1.38,
      0,
      a,
      0,
    );
    // Bronze collar bands along the rib
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.23, 0.09, 0.25, 0.02),
      TONE.darkEclipseBronze,
      sa * 1.38,
      1.66,
      ca * 1.38,
      0,
      a,
      0,
    );
    placeTonePart(
      baseParts,
      buildRawChamferedBlock(0.19, 0.08, 0.21, 0.018),
      TONE.eclipseGold,
      sa * 1.12,
      2.66,
      ca * 1.12,
      0,
      a,
      0,
    );
  }

  // 4) Floating Fractured Dark-Sun Reliquary Urn (local origin at `eclipseUrnPivot (0, 2.35, 0)`, isotropicGuard = true)
  const urnParts: THREE.BufferGeometry[] = [];
  // Lower fluted obsidian urn vessel (`y_local = -0.48..-0.05m`)
  placeTonePart(
    urnParts,
    buildRawTurnedLoft(
      [
        { y: -0.48, rx: 0.012 },
        { y: -0.38, rx: 0.12, fluteAmp: 0.06 },
        { y: -0.24, rx: 0.25, fluteAmp: 0.07 },
        { y: -0.1, rx: 0.3, fluteAmp: 0.065 },
        { y: -0.05, rx: 0.27, fluteAmp: 0.05 },
      ],
      16,
      { fluteLobes: 8 },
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
  // Gold collar rings framing the lower & upper fractured lips
  placeTonePart(
    urnParts,
    buildRawFacetedRing(0.285, 0.02, 8, 20, 0.85),
    TONE.eclipseGold,
    0,
    -0.06,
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
    urnParts,
    buildRawFacetedRing(0.265, 0.02, 8, 20, 0.85),
    TONE.eclipseGold,
    0,
    0.06,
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
  // Upper fractured Dark-Sun crown lid hovering cleanly across the fissure (`y_local = +0.05..+0.48m`)
  placeTonePart(
    urnParts,
    buildRawTurnedLoft(
      [
        { y: 0.05, rx: 0.255, fluteAmp: 0.05 },
        { y: 0.14, rx: 0.275, fluteAmp: 0.065 },
        { y: 0.28, rx: 0.18, fluteAmp: 0.06 },
        { y: 0.37, rx: 0.085 },
        { y: 0.48, rx: 0.014 },
      ],
      16,
      { fluteLobes: 8 },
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
  // 4 vertical gilded fracture-strap clasps bridging upper/lower urn silhouettes cleanly outside the glowing cleft
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    placeTonePart(
      urnParts,
      buildRawSweptRib(
        [
          [Math.cos(a) * 0.22, -0.28, Math.sin(a) * 0.22],
          [Math.cos(a) * 0.31, -0.1, Math.sin(a) * 0.31],
          [Math.cos(a) * 0.29, 0.14, Math.sin(a) * 0.29],
          [Math.cos(a) * 0.19, 0.3, Math.sin(a) * 0.19],
        ],
        [0.018, 0.022, 0.022, 0.016],
        [0.016, 0.018, 0.018, 0.014],
        { refAxis: [0, 1, 0], bevelRatio: 0.3 },
      ),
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
  }

  // Glowing Crimson-Amethyst & Gold Fissure Seam Heart inside the cleft (`<= 1.78` HDR)
  const fissureParts: THREE.BufferGeometry[] = [];
  placeLuminousPart(
    fissureParts,
    buildRawBipyramid(0.24, 0.24, 0.14, 0.14, 10),
    [0.9, 0.42, 0.82],
    [0.82, 0.24, 0.48],
  );
  placeLuminousPart(
    fissureParts,
    buildRawFacetedRing(0.255, 0.022, 6, 18, 1.15),
    [0.9, 0.68, 0.34],
    [0.84, 0.3, 0.72],
  );

  // 5) Twin Hovering Violet-Gold Rune Tablets (shared local geometry, `isotropicGuard = true`)
  const tabletStoneParts: THREE.BufferGeometry[] = [];
  // Pointed hexagonal beveled obsidian stele slab (`W = 0.34m, H = 0.72m, D = 0.072m`)
  placeTonePart(
    tabletStoneParts,
    buildRawChamferedBlock(0.34, 0.56, 0.072, 0.022),
    TONE.pitchObsidian,
    0,
    -0.28,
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
  // Pointed top & bottom stele crowns
  placeTonePart(
    tabletStoneParts,
    buildRawChamferedBlock(0.32, 0.1, 0.064, 0.018, { topTaperX: 0.25, topTaperZ: 0.5 }),
    TONE.obsidianBevel,
    0,
    0.27,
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
    tabletStoneParts,
    buildRawChamferedBlock(0.32, 0.1, 0.064, 0.018, { bottomTaperX: 0.25, bottomTaperZ: 0.5 }),
    TONE.obsidianBevel,
    0,
    -0.37,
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
  // Burnished-gold corner frame clasps
  for (let sy = -1; sy <= 1; sy += 2) {
    placeTonePart(
      tabletStoneParts,
      buildRawChamferedBlock(0.36, 0.04, 0.082, 0.01),
      TONE.eclipseGold,
      0,
      sy * 0.24 - 0.02,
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

  // Proud Glowing Violet-Gold Rune Glyphs on BOTH front (+Z) and back (-Z) faces (`<= 1.78` HDR)
  const tabletRuneParts: THREE.BufferGeometry[] = [];
  for (let face = -1; face <= 1; face += 2) {
    const fz = face * 0.042;
    // Vertical central rune spine
    placeLuminousPart(
      tabletRuneParts,
      buildRawChamferedBlock(0.024, 0.42, 0.014, 0.004),
      [0.86, 0.56, 0.9],
      [0.64, 0.24, 0.88],
      0,
      -0.21,
      fz,
    );
    // Upper diamond eclipse glyph
    placeLuminousPart(
      tabletRuneParts,
      buildRawBipyramid(0.072, 0.014, 0.072, 0.072, 4),
      [0.9, 0.72, 0.42],
      [0.78, 0.34, 0.88],
      0,
      0.11,
      fz,
    );
    // Lower chevron rune bars
    for (let b = -1; b <= 1; b += 2) {
      placeLuminousPart(
        tabletRuneParts,
        buildRawChamferedBlock(0.095, 0.02, 0.014, 0.004),
        [0.84, 0.5, 0.9],
        [0.58, 0.22, 0.86],
        b * 0.042,
        -0.06,
        fz,
        0,
        0,
        b * 0.48,
      );
      placeLuminousPart(
        tabletRuneParts,
        buildRawChamferedBlock(0.08, 0.018, 0.014, 0.004),
        [0.9, 0.68, 0.4],
        [0.72, 0.32, 0.86],
        b * 0.036,
        -0.16,
        fz,
        0,
        0,
        -b * 0.42,
      );
    }
  }

  return {
    cenotaphBase: mergeSculptedGeos(baseParts, true, false, true),
    eclipseUrn: mergeSculptedGeos(urnParts, true, true, false),
    urnFissure: mergeSculptedGeos(fissureParts, false, false, false),
    tabletStone: mergeSculptedGeos(tabletStoneParts, true, true, false),
    tabletRunes: mergeSculptedGeos(tabletRuneParts, false, false, false),
    eclipseFilaments: buildEclipseFilamentsGeo(3, 24, 4),
  };
}

function instantiateNightlordCenotaphRig(
  geos: NightlordCenotaphGeos,
  solidMat: THREE.MeshBasicMaterial,
  matsOut: THREE.Material[],
  prefix: string,
  phase: number,
): NightlordCenotaphRig {
  const root = new THREE.Group();
  root.name = `${prefix}_nightlord_eclipse_cenotaph_root`;

  const baseMesh = new THREE.Mesh(geos.cenotaphBase, solidMat);
  baseMesh.name = `${prefix}_cenotaph_base_mesh`;
  root.add(baseMesh);

  const eclipseUrnPivot = new THREE.Group();
  eclipseUrnPivot.name = `${prefix}_eclipse_urn_pivot`;
  eclipseUrnPivot.position.set(0, 2.35, 0);
  root.add(eclipseUrnPivot);

  const urnMesh = new THREE.Mesh(geos.eclipseUrn, solidMat);
  urnMesh.name = `${prefix}_eclipse_urn_mesh`;
  eclipseUrnPivot.add(urnMesh);

  const urnFissureMat = createLuminousMat(
    `${prefix}_urn_fissure_mat`,
    1.72,
    0.72,
    1.56,
    CENOTAPH_MAX_HDR,
    matsOut,
  );
  const urnFissureMesh = new THREE.Mesh(geos.urnFissure, urnFissureMat);
  urnFissureMesh.name = `${prefix}_urn_fissure_mesh`;
  eclipseUrnPivot.add(urnFissureMesh);

  const tabletRunesMat = createLuminousMat(
    `${prefix}_tablet_runes_mat`,
    1.56,
    0.84,
    1.76,
    CENOTAPH_MAX_HDR,
    matsOut,
  );

  const tabletPivotL = new THREE.Group();
  tabletPivotL.name = `${prefix}_tablet_pivot_left`;
  tabletPivotL.position.set(-0.72, 2.15, 0.08);
  root.add(tabletPivotL);

  const tabletStoneL = new THREE.Mesh(geos.tabletStone, solidMat);
  tabletStoneL.name = `${prefix}_tablet_stone_left_mesh`;
  tabletPivotL.add(tabletStoneL);

  const tabletRunesL = new THREE.Mesh(geos.tabletRunes, tabletRunesMat);
  tabletRunesL.name = `${prefix}_tablet_runes_left_mesh`;
  tabletPivotL.add(tabletRunesL);

  const tabletPivotR = new THREE.Group();
  tabletPivotR.name = `${prefix}_tablet_pivot_right`;
  tabletPivotR.position.set(0.72, 2.15, 0.08);
  root.add(tabletPivotR);

  const tabletStoneR = new THREE.Mesh(geos.tabletStone, solidMat);
  tabletStoneR.name = `${prefix}_tablet_stone_right_mesh`;
  tabletPivotR.add(tabletStoneR);

  const tabletRunesR = new THREE.Mesh(geos.tabletRunes, tabletRunesMat);
  tabletRunesR.name = `${prefix}_tablet_runes_right_mesh`;
  tabletPivotR.add(tabletRunesR);

  const eclipseVeilPivot = new THREE.Group();
  eclipseVeilPivot.name = `${prefix}_eclipse_veil_pivot`;
  eclipseVeilPivot.position.set(0, 2.35, 0);
  root.add(eclipseVeilPivot);

  const eclipseFilamentMat = new THREE.ShaderMaterial({
    vertexShader: CITADEL_RELIC_UV_NORMAL_VERT,
    fragmentShader: ECLIPSE_FILAMENT_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uActive: { value: 0 },
      uDarkCore: { value: makeClampedColor(0.08, 0.04, 0.14, CENOTAPH_MAX_HDR) },
      uVioletEdge: { value: makeClampedColor(1.42, 0.42, 1.76, CENOTAPH_MAX_HDR) },
      uGoldFilament: { value: makeClampedColor(1.76, 1.24, 0.46, CENOTAPH_MAX_HDR) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  eclipseFilamentMat.name = `${prefix}_eclipse_filament_shader_mat`;
  matsOut.push(eclipseFilamentMat);

  const eclipseVeilMesh = new THREE.Mesh(geos.eclipseFilaments, eclipseFilamentMat);
  eclipseVeilMesh.name = `${prefix}_eclipse_veil_mesh`;
  eclipseVeilPivot.add(eclipseVeilMesh);

  return {
    root,
    eclipseUrnPivot,
    tabletPivotL,
    tabletPivotR,
    eclipseVeilPivot,
    urnFissureMat,
    tabletRunesMat,
    eclipseFilamentMat,
  };
}

function animateNightlordCenotaphRig(
  rig: NightlordCenotaphRig,
  time: number,
  activeBlend: number,
  phase: number,
): void {
  const b = clamp(activeBlend, 0, 1);

  // Floating fractured Dark-Sun Reliquary Urn hovers & smoothly precesses
  const urnBob = Math.sin(time * 1.45 + phase) * lerp(0.022, 0.055, b);
  rig.eclipseUrnPivot.position.set(0, 2.35 + urnBob, 0);
  rig.eclipseUrnPivot.rotation.set(
    Math.sin(time * 0.95 + phase) * lerp(0.04, 0.11, b),
    time * lerp(0.2, 0.58, b) + phase,
    Math.cos(time * 0.82 + phase) * lerp(0.04, 0.1, b),
  );

  // Twin violet-gold rune tablets bob & gently tilt on opposing phases
  const tabBob = Math.sin(time * 1.75 + phase) * lerp(0.018, 0.048, b);
  const tabTilt = Math.cos(time * 1.35 + phase) * lerp(0.04, 0.11, b);
  rig.tabletPivotL.position.set(-0.72, 2.15 + tabBob, 0.08);
  rig.tabletPivotL.rotation.set(tabTilt * 0.7, 0.24, tabTilt);

  rig.tabletPivotR.position.set(0.72, 2.15 - tabBob, 0.08);
  rig.tabletPivotR.rotation.set(-tabTilt * 0.7, -0.24, -tabTilt);

  // Swirling dark-core eclipse filaments
  rig.eclipseVeilPivot.position.set(0, 2.35 + urnBob * 0.65, 0);
  rig.eclipseVeilPivot.rotation.set(0, -time * lerp(0.24, 0.68, b) - phase * 0.5, 0);

  // Pulsing fissure core & rune glyphs (strictly <= 1.78 HDR)
  const pulse = 0.9 + 0.1 * Math.sin(time * 2.8 + phase);
  const gain = lerp(0.72, 1.0, b) * pulse;
  setClampedRGB(rig.urnFissureMat.color, 1.74 * gain, 0.72 * gain, 1.56 * gain, CENOTAPH_MAX_HDR);
  setClampedRGB(rig.tabletRunesMat.color, 1.56 * gain, 0.86 * gain, 1.76 * gain, CENOTAPH_MAX_HDR);

  rig.eclipseFilamentMat.uniforms.uTime.value = time;
  rig.eclipseFilamentMat.uniforms.uActive.value = b;
}

// ============================================================================
// 12. Shared Geometry Set Builder & Standalone Factory (`createCitadelRelicModel`)
// ============================================================================

interface AllCitadelRelicGeos {
  throne: SunforgedThroneGeos;
  astrolabe: GlacialAstrolabeGeos;
  belltower: TempestBelltowerGeos;
  cenotaph: NightlordCenotaphGeos;
  all: THREE.BufferGeometry[];
}

function buildAllCitadelRelicGeos(): AllCitadelRelicGeos {
  const throne = buildSunforgedThroneGeos();
  const astrolabe = buildGlacialAstrolabeGeos();
  const belltower = buildTempestBelltowerGeos();
  const cenotaph = buildNightlordCenotaphGeos();

  const all: THREE.BufferGeometry[] = [
    throne.throneBase,
    throne.sunburstHalo,
    throne.solarCore,
    throne.dawnEmbers,
    astrolabe.lecternBase,
    astrolabe.grimoireShimmer,
    astrolabe.armillaryOuter,
    astrolabe.armillaryInner,
    astrolabe.cryoPrismSolid,
    astrolabe.cryoPrismCore,
    astrolabe.frostAura,
    belltower.belltowerBase,
    belltower.stormOrb,
    belltower.bronzeBell,
    belltower.bronzeClapper,
    belltower.galeRings,
    cenotaph.cenotaphBase,
    cenotaph.eclipseUrn,
    cenotaph.urnFissure,
    cenotaph.tabletStone,
    cenotaph.tabletRunes,
    cenotaph.eclipseFilaments,
  ];

  return { throne, astrolabe, belltower, cenotaph, all };
}

export function createCitadelRelicModel(kind: CitadelRelicKind): CitadelRelicModelHandle {
  const resolvedKind: CitadelRelicKind =
    resolveKindIndex(kind) >= 0 ? kind : 'sunforged_sovereign_throne';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const solidMat = createSolidBakedMat(`standalone_${resolvedKind}_solid_mat`, materials);

  const group = new THREE.Group();
  group.name = `standalone_${resolvedKind}_group`;

  let disposed = false;
  let lastTime = 0;

  if (resolvedKind === 'sunforged_sovereign_throne') {
    const geos = buildSunforgedThroneGeos();
    geometries.push(geos.throneBase, geos.sunburstHalo, geos.solarCore, geos.dawnEmbers);
    const rig = instantiateSunforgedThroneRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateSunforgedThroneRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateSunforgedThroneRig(rig, safeTime, safeBlend, 0);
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

  if (resolvedKind === 'glacial_astrolabe_lectern') {
    const geos = buildGlacialAstrolabeGeos();
    geometries.push(
      geos.lecternBase,
      geos.grimoireShimmer,
      geos.armillaryOuter,
      geos.armillaryInner,
      geos.cryoPrismSolid,
      geos.cryoPrismCore,
      geos.frostAura,
    );
    const rig = instantiateGlacialAstrolabeRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateGlacialAstrolabeRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateGlacialAstrolabeRig(rig, safeTime, safeBlend, 0);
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

  if (resolvedKind === 'tempest_spire_belltower') {
    const geos = buildTempestBelltowerGeos();
    geometries.push(
      geos.belltowerBase,
      geos.stormOrb,
      geos.bronzeBell,
      geos.bronzeClapper,
      geos.galeRings,
    );
    const rig = instantiateTempestBelltowerRig(geos, solidMat, materials, 'standalone', 0);
    group.add(rig.root);
    animateTempestBelltowerRig(rig, 0, 1.0, 0);

    return {
      group,
      kind: resolvedKind,
      update(dt: number, time: number, activeBlend = 1.0): void {
        if (disposed) return;
        const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
        const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
        const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
        lastTime = safeTime;
        animateTempestBelltowerRig(rig, safeTime, safeBlend, 0);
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

  // 'nightlord_eclipse_cenotaph'
  const geos = buildNightlordCenotaphGeos();
  geometries.push(
    geos.cenotaphBase,
    geos.eclipseUrn,
    geos.urnFissure,
    geos.tabletStone,
    geos.tabletRunes,
    geos.eclipseFilaments,
  );
  const rig = instantiateNightlordCenotaphRig(geos, solidMat, materials, 'standalone', 0);
  group.add(rig.root);
  animateNightlordCenotaphRig(rig, 0, 1.0, 0);

  return {
    group,
    kind: resolvedKind,
    update(dt: number, time: number, activeBlend = 1.0): void {
      if (disposed) return;
      const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
      const safeTime = Number.isFinite(time) ? time : lastTime + safeDt;
      const safeBlend = Number.isFinite(activeBlend) ? clamp(activeBlend, 0, 1) : 1.0;
      lastTime = safeTime;
      animateNightlordCenotaphRig(rig, safeTime, safeBlend, 0);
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
// 13. Pooled Zero-Allocation Citadel Sanctum Relics View (`CitadelRelicsView`)
// ============================================================================

interface PooledCitadelRelicSlot {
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
  resonanceFactor: number;
  root: THREE.Group;
  throne: SunforgedThroneRig;
  astrolabe: GlacialAstrolabeRig;
  belltower: TempestBelltowerRig;
  cenotaph: NightlordCenotaphRig;
}

function isSceneLike(obj: unknown): obj is THREE.Scene {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as THREE.Scene).add === 'function' &&
    typeof (obj as THREE.Scene).remove === 'function'
  );
}

export class CitadelRelicsView {
  readonly group: THREE.Group;
  readonly maxSlots: number;

  private readonly proximityRadius: number;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: PooledCitadelRelicSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | CitadelRelicsViewOptions | null,
    opts?: CitadelRelicsViewOptions,
  ) {
    let parentScene: THREE.Scene | null = null;
    let resolvedOpts: CitadelRelicsViewOptions | undefined = opts;
    if (isSceneLike(scene)) {
      parentScene = scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene;
    }

    const rawMax = resolvedOpts?.maxSlots;
    this.maxSlots =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? Math.floor(clamp(rawMax, 0, 64))
        : CITADEL_RELIC_DEFAULT_POOL_SIZE;

    const rawProx = resolvedOpts?.proximityRadius;
    this.proximityRadius =
      typeof rawProx === 'number' && Number.isFinite(rawProx) && rawProx > 0.1
        ? rawProx
        : CITADEL_RELIC_PROXIMITY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'CitadelRelicsViewRoot';
    if (parentScene) {
      parentScene.add(this.group);
    }

    this.slotMatched = new Uint8Array(this.maxSlots);

    if (this.maxSlots > 0) {
      const geoSets = buildAllCitadelRelicGeos();
      for (let i = 0; i < geoSets.all.length; i++) {
        this.geometries.push(geoSets.all[i]);
      }

      const sharedSolidMat = createSolidBakedMat('citadel_relics_shared_solid_mat', this.materials);

      for (let i = 0; i < this.maxSlots; i++) {
        const prefix = `citadel_relic_slot_${i}`;
        const slotRoot = new THREE.Group();
        slotRoot.name = `${prefix}_root`;
        slotRoot.visible = false;

        const initPhase = (i / Math.max(1, this.maxSlots)) * TAU;
        const throne = instantiateSunforgedThroneRig(
          geoSets.throne,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const astrolabe = instantiateGlacialAstrolabeRig(
          geoSets.astrolabe,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const belltower = instantiateTempestBelltowerRig(
          geoSets.belltower,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );
        const cenotaph = instantiateNightlordCenotaphRig(
          geoSets.cenotaph,
          sharedSolidMat,
          this.materials,
          prefix,
          initPhase,
        );

        throne.root.visible = false;
        astrolabe.root.visible = false;
        belltower.root.visible = false;
        cenotaph.root.visible = false;

        slotRoot.add(throne.root, astrolabe.root, belltower.root, cenotaph.root);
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
          resonanceFactor: 0,
          root: slotRoot,
          throne,
          astrolabe,
          belltower,
          cenotaph,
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

  private resetSlot(slot: PooledCitadelRelicSlot): void {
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
    slot.resonanceFactor = 0;
    slot.root.visible = false;
    slot.throne.root.visible = false;
    slot.astrolabe.root.visible = false;
    slot.belltower.root.visible = false;
    slot.cenotaph.root.visible = false;
  }

  private bindSlot(slot: PooledCitadelRelicSlot, entry: CitadelRelicSlot, kindIdx: number): void {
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
      slot.resonanceFactor = baseTarget;
    } else if (!wasActiveSameId) {
      slot.resonanceFactor = slot.hasExplicitBlend ? slot.explicitBlend : 0;
    }

    slot.root.visible = true;
    slot.root.position.set(slot.x, slot.y, slot.z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.set(slot.scale, slot.scale, slot.scale);

    slot.throne.root.visible = kindIdx === 0;
    slot.astrolabe.root.visible = kindIdx === 1;
    slot.belltower.root.visible = kindIdx === 2;
    slot.cenotaph.root.visible = kindIdx === 3;

    const phase = slot.seed * TAU;
    slot.throne.dawnEmberMat.uniforms.uPhase.value = phase;
    slot.astrolabe.grimoireShimmerMat.uniforms.uPhase.value = phase;
    slot.astrolabe.frostAuraMat.uniforms.uPhase.value = phase;
    slot.belltower.galeRingMat.uniforms.uPhase.value = phase;
    slot.cenotaph.eclipseFilamentMat.uniforms.uPhase.value = phase;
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

  private animateSlot(slot: PooledCitadelRelicSlot, time: number): void {
    const phase = slot.seed * TAU;
    const b = clamp(slot.resonanceFactor, 0, 1);
    if (slot.kindIdx === 0) {
      animateSunforgedThroneRig(slot.throne, time, b, phase);
    } else if (slot.kindIdx === 1) {
      animateGlacialAstrolabeRig(slot.astrolabe, time, b, phase);
    } else if (slot.kindIdx === 2) {
      animateTempestBelltowerRig(slot.belltower, time, b, phase);
    } else if (slot.kindIdx === 3) {
      animateNightlordCenotaphRig(slot.cenotaph, time, b, phase);
    }
  }

  setRelic(entry: CitadelRelicSlot): boolean {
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

  removeRelic(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;
    this.resetSlot(this.slots[idx]);
    this.rebuildActiveIds();
    return true;
  }

  syncRelics(
    entries: readonly CitadelRelicSlot[],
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

  setRelicActive(id: string, active: boolean, snap = false): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.hasExplicitBlend = false;
    slot.explicitBlend = 0;
    slot.activeFlag = Boolean(active);
    if (snap) {
      slot.resonanceFactor = slot.activeFlag ? 1 : 0;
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
      if (safeDt > 0 && slot.resonanceFactor !== targetBlend) {
        const diff = targetBlend - slot.resonanceFactor;
        const rate = diff > 0 ? 3.2 : 2.0;
        const maxStep = safeDt * rate;
        if (Math.abs(diff) <= maxStep) {
          slot.resonanceFactor = targetBlend;
        } else {
          slot.resonanceFactor = clamp(slot.resonanceFactor + Math.sign(diff) * maxStep, 0, 1);
        }
      }

      this.animateSlot(slot, safeTime);
    }
  }

  getResonanceFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].resonanceFactor;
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
