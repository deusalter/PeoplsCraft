// Sculpted 3D Boss Altars, Waystone Pylons & Cleft-Moon Obelisks Renderer (`AltarView`):
// Detects and renders bespoke, multi-part, animated sculpted 3D monument toppers above:
//   - All 8 Story Boss Stones (`altar1..altar8`) with biome-specific palettes, unique sculpted
//     ornament silhouettes, hovering dark-core Boss Seal Ring + custom GLSL resonance shimmer,
//     and live awakened (undefeated) vs dormant memorial (defeated via `boss:1..8` flags) states.
//   - Waystone Pylons (`town_pylon`): grounded gilded collar, floating beveled hexagonal
//     compass-prism with 4 cardinal fins, precessing gilded orientation ring, and warm
//     hearth-gold core strictly clamped <= 1.75 HDR.
//   - Cleft-Moon Obelisks (`seam_beacon`): grounded deepstone collar, hovering fractured
//     crimson-violet crescent moon shard cradling a rift-seam crystal, and dual oblique
//     counter-rotating dark-core eclipse bands.
//
// Craft invariants:
//   - Zero raw cube primitives (100% lofted, curved, faceted & vertex-shaded sculpted geometry).
//   - NormalBlending only on every material (never additive whiteout).
//   - Strict HDR ceiling <= 1.8 (`ALTAR_MAX_HDR`), Waystone core <= 1.75 (`WAYSTONE_CORE_MAX_HDR`).
//   - Zero per-frame heap allocations inside `update()` via typed scan buffers & pooled slots.
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public Contract Types & Constants
// ============================================================================

export type BossAltarKind =
  | 'altar1' | 'altar2' | 'altar3' | 'altar4'
  | 'altar5' | 'altar6' | 'altar7' | 'altar8';

export type MonumentKind = BossAltarKind | 'town_pylon' | 'seam_beacon';

export const BOSS_ALTAR_KEYS: readonly BossAltarKind[] = [
  'altar1', 'altar2', 'altar3', 'altar4',
  'altar5', 'altar6', 'altar7', 'altar8',
] as const;

export const MONUMENT_KEYS: readonly MonumentKind[] = [
  'altar1', 'altar2', 'altar3', 'altar4',
  'altar5', 'altar6', 'altar7', 'altar8',
  'town_pylon',
  'seam_beacon',
] as const;

export const ALTAR_MAX_HDR = 1.8;
export const WAYSTONE_CORE_MAX_HDR = 1.75;

export interface AltarWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface DetectedMonument {
  key: string;       // `${kind}:${x},${y},${z}`
  kind: MonumentKind;
  x: number;
  y: number;
  z: number;
  cx: number;        // x + 0.5
  cy: number;        // y + 1.0
  cz: number;        // z + 0.5
  bossIndex: number; // 1..8 for altar1..altar8, 0 for town_pylon / seam_beacon
}

export interface MonumentTheme {
  kind: MonumentKind;
  bossIndex: number;
  flagKey: string | null; // 'boss:1'..'boss:8' or null
  label: string;
  stoneBase: [number, number, number];
  stoneRim: [number, number, number];
  metalBase: [number, number, number];
  metalRim: [number, number, number];
  coreDark: [number, number, number];
  primaryHdr: [number, number, number];
  secondaryHdr: [number, number, number];
  defeatedHdr: [number, number, number];
}

export const MONUMENT_BLOCK_IDS: Readonly<Record<MonumentKind, number>> = {
  altar1: B.altar1,
  altar2: B.altar2,
  altar3: B.altar3,
  altar4: B.altar4,
  altar5: B.altar5,
  altar6: B.altar6,
  altar7: B.altar7,
  altar8: B.altar8,
  town_pylon: B.town_pylon,
  seam_beacon: B.seam_beacon,
};

export const MONUMENT_THEMES: Readonly<Record<MonumentKind, MonumentTheme>> = {
  altar1: {
    kind: 'altar1',
    bossIndex: 1,
    flagKey: 'boss:1',
    label: 'Vanahar — Grove Colossus',
    stoneBase: [0.10, 0.14, 0.10],
    stoneRim: [0.34, 0.56, 0.30],
    metalBase: [0.36, 0.34, 0.16],
    metalRim: [0.76, 0.72, 0.38],
    coreDark: [0.03, 0.08, 0.04],
    primaryHdr: [0.46, 1.66, 0.68],
    secondaryHdr: [1.38, 1.48, 0.44],
    defeatedHdr: [0.64, 0.74, 0.68],
  },
  altar2: {
    kind: 'altar2',
    bossIndex: 2,
    flagKey: 'boss:2',
    label: 'Maruhar — Dune Maw',
    stoneBase: [0.16, 0.11, 0.08],
    stoneRim: [0.62, 0.40, 0.20],
    metalBase: [0.44, 0.28, 0.12],
    metalRim: [0.88, 0.62, 0.28],
    coreDark: [0.10, 0.04, 0.02],
    primaryHdr: [1.74, 1.06, 0.28],
    secondaryHdr: [1.66, 0.54, 0.18],
    defeatedHdr: [0.78, 0.72, 0.60],
  },
  altar3: {
    kind: 'altar3',
    bossIndex: 3,
    flagKey: 'boss:3',
    label: 'Kankāl — Crypt Warden',
    stoneBase: [0.09, 0.11, 0.15],
    stoneRim: [0.38, 0.52, 0.66],
    metalBase: [0.22, 0.27, 0.34],
    metalRim: [0.64, 0.80, 0.94],
    coreDark: [0.03, 0.06, 0.11],
    primaryHdr: [0.48, 1.42, 1.76],
    secondaryHdr: [1.02, 1.34, 1.62],
    defeatedHdr: [0.64, 0.72, 0.80],
  },
  altar4: {
    kind: 'altar4',
    bossIndex: 4,
    flagKey: 'boss:4',
    label: 'Guhamāt — Sporemother',
    stoneBase: [0.13, 0.08, 0.16],
    stoneRim: [0.42, 0.34, 0.58],
    metalBase: [0.20, 0.32, 0.30],
    metalRim: [0.48, 0.82, 0.72],
    coreDark: [0.05, 0.03, 0.09],
    primaryHdr: [0.34, 1.68, 1.32],
    secondaryHdr: [1.14, 0.52, 1.56],
    defeatedHdr: [0.64, 0.76, 0.74],
  },
  altar5: {
    kind: 'altar5',
    bossIndex: 5,
    flagKey: 'boss:5',
    label: 'Jīmūt — Storm Regent',
    stoneBase: [0.08, 0.10, 0.16],
    stoneRim: [0.38, 0.54, 0.82],
    metalBase: [0.28, 0.34, 0.44],
    metalRim: [0.76, 0.86, 0.98],
    coreDark: [0.03, 0.05, 0.12],
    primaryHdr: [0.56, 1.18, 1.78],
    secondaryHdr: [1.28, 1.52, 1.76],
    defeatedHdr: [0.68, 0.74, 0.84],
  },
  altar6: {
    kind: 'altar6',
    bossIndex: 6,
    flagKey: 'boss:6',
    label: 'Ratan — Prism Luminarch',
    stoneBase: [0.30, 0.31, 0.36],
    stoneRim: [0.84, 0.86, 0.94],
    metalBase: [0.62, 0.52, 0.26],
    metalRim: [0.98, 0.90, 0.62],
    coreDark: [0.08, 0.11, 0.16],
    primaryHdr: [1.08, 1.68, 1.78],
    secondaryHdr: [1.72, 1.46, 0.84],
    defeatedHdr: [0.78, 0.80, 0.76],
  },
  altar7: {
    kind: 'altar7',
    bossIndex: 7,
    flagKey: 'boss:7',
    label: 'Kuranga — Eclipse Hart',
    stoneBase: [0.05, 0.04, 0.08],
    stoneRim: [0.56, 0.22, 0.48],
    metalBase: [0.24, 0.12, 0.28],
    metalRim: [0.84, 0.38, 0.74],
    coreDark: [0.04, 0.015, 0.06],
    primaryHdr: [1.72, 0.38, 0.86],
    secondaryHdr: [1.18, 0.44, 1.74],
    defeatedHdr: [0.74, 0.68, 0.78],
  },
  altar8: {
    kind: 'altar8',
    bossIndex: 8,
    flagKey: 'boss:8',
    label: 'Cairn — Sovereign Nihān',
    stoneBase: [0.06, 0.055, 0.08],
    stoneRim: [0.74, 0.60, 0.30],
    metalBase: [0.66, 0.50, 0.18],
    metalRim: [1.00, 0.92, 0.56],
    coreDark: [0.05, 0.04, 0.03],
    primaryHdr: [1.76, 1.42, 0.58],
    secondaryHdr: [1.68, 1.60, 1.32],
    defeatedHdr: [0.46, 0.56, 0.72],
  },
  town_pylon: {
    kind: 'town_pylon',
    bossIndex: 0,
    flagKey: null,
    label: 'Waystone Pylon',
    stoneBase: [0.09, 0.11, 0.15],
    stoneRim: [0.38, 0.34, 0.28],
    metalBase: [0.58, 0.42, 0.15],
    metalRim: [0.96, 0.84, 0.44],
    coreDark: [0.10, 0.07, 0.03],
    primaryHdr: [1.68, 1.26, 0.44],
    secondaryHdr: [1.56, 1.34, 0.66],
    defeatedHdr: [0.64, 0.60, 0.52],
  },
  seam_beacon: {
    kind: 'seam_beacon',
    bossIndex: 0,
    flagKey: null,
    label: 'Cleft-Moon Obelisk',
    stoneBase: [0.085, 0.068, 0.135],
    stoneRim: [0.56, 0.28, 0.58],
    metalBase: [0.18, 0.11, 0.26],
    metalRim: [0.88, 0.44, 0.78],
    coreDark: [0.035, 0.012, 0.048],
    primaryHdr: [1.74, 0.28, 0.66],
    secondaryHdr: [1.18, 0.30, 1.74],
    defeatedHdr: [0.56, 0.50, 0.62],
  },
};

export interface AltarViewOptions {
  maxMonuments?: number;    // default 18
  scanRadius?: number;      // default 28
  scanYRadius?: number;     // default 14
  scanInterval?: number;    // default 0.4
  maxDistance?: number;     // default 36
}

// ============================================================================
// 2. Fast O(1) Block Lookup & World Monument Scanner
// ============================================================================

const DEFAULT_MAX_MONUMENTS = 18;
const DEFAULT_SCAN_RADIUS = 28;
const DEFAULT_SCAN_Y_RADIUS = 14;
const DEFAULT_SCAN_INTERVAL = 0.4;
const DEFAULT_MAX_DISTANCE = 36;
const SCAN_RETRIGGER_DIST_SQ = 3.5 * 3.5;
const MIN_WORLD_Y = 0;
const MAX_WORLD_Y = 255;
const MAX_SCAN_BUFFER = 256;

const KIND_IDX_BY_BLOCK_ID = new Uint8Array(256);
const KIND_IDX_BY_NAME: Record<MonumentKind, number> = {
  altar1: 1,
  altar2: 2,
  altar3: 3,
  altar4: 4,
  altar5: 5,
  altar6: 6,
  altar7: 7,
  altar8: 8,
  town_pylon: 9,
  seam_beacon: 10,
};

for (let i = 0; i < MONUMENT_KEYS.length; i++) {
  const id = MONUMENT_BLOCK_IDS[MONUMENT_KEYS[i]];
  if (id > 0 && id < 256) KIND_IDX_BY_BLOCK_ID[id] = i + 1;
}

export function monumentKindFromBlockId(blockId: number): MonumentKind | null {
  if (!Number.isInteger(blockId) || blockId <= 0 || blockId >= 256) return null;
  const idx = KIND_IDX_BY_BLOCK_ID[blockId];
  return idx > 0 ? MONUMENT_KEYS[idx - 1] : null;
}

export function bossFlagForMonument(kind: MonumentKind): string | null {
  return MONUMENT_THEMES[kind]?.flagKey ?? null;
}

function phaseFromCoord(x: number, y: number, z: number): number {
  const h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(z | 0, 83492791)) >>> 0;
  return ((h % 1024) / 1024) * Math.PI * 2;
}

export function scanNearbyMonuments(
  world: AltarWorldReader,
  px: number,
  py: number,
  pz: number,
  maxMonuments = DEFAULT_MAX_MONUMENTS,
  scanR = DEFAULT_SCAN_RADIUS,
  scanY = DEFAULT_SCAN_Y_RADIUS,
): DetectedMonument[] {
  const limit = Math.max(0, Math.floor(maxMonuments));
  if (limit === 0) return [];

  const r = Math.max(0, Math.floor(scanR));
  const ry = Math.max(0, Math.floor(scanY));
  const safePx = Number.isFinite(px) ? px : 0;
  const safePy = Number.isFinite(py) ? py : 0;
  const safePz = Number.isFinite(pz) ? pz : 0;
  const ox = Math.floor(safePx);
  const oy = Math.floor(safePy);
  const oz = Math.floor(safePz);

  const minX = ox - r;
  const maxX = ox + r;
  const minZ = oz - r;
  const maxZ = oz + r;
  const minY = Math.max(MIN_WORLD_Y, oy - ry);
  const maxY = Math.min(MAX_WORLD_Y, oy + ry);
  if (minY > maxY) return [];

  const found: DetectedMonument[] = [];
  for (let x = minX; x <= maxX; x++) {
    for (let z = minZ; z <= maxZ; z++) {
      for (let y = minY; y <= maxY; y++) {
        const id = world.getBlock(x, y, z);
        if (id <= 0 || id >= 256) continue;
        const kIdx = KIND_IDX_BY_BLOCK_ID[id];
        if (kIdx === 0) continue;
        const kind = MONUMENT_KEYS[kIdx - 1];
        const theme = MONUMENT_THEMES[kind];
        found.push({
          key: `${kind}:${x},${y},${z}`,
          kind,
          x,
          y,
          z,
          cx: x + 0.5,
          cy: y + 1.0,
          cz: z + 0.5,
          bossIndex: theme.bossIndex,
        });
      }
    }
  }

  found.sort((a, b) => {
    const da =
      (a.cx - safePx) * (a.cx - safePx) +
      (a.cy - safePy) * (a.cy - safePy) +
      (a.cz - safePz) * (a.cz - safePz);
    const db =
      (b.cx - safePx) * (b.cx - safePx) +
      (b.cy - safePy) * (b.cy - safePy) +
      (b.cz - safePz) * (b.cz - safePz);
    return da !== db ? da - db : a.key.localeCompare(b.key);
  });

  return found.length > limit ? found.slice(0, limit) : found;
}

// ============================================================================
// 3. Custom GLSL Resonance Seal Ring Shader (NormalBlending, Clamped <= 1.8)
// ============================================================================

const SEAL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SEAL_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform vec3 uDefeatedColor;
uniform float uTime;
uniform float uProximity;
uniform float uDefeated;
uniform float uSymmetry;
uniform float uMaxHdr;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0 || r < 0.24) discard;

  float ang = atan(p.y, p.x);
  float prox = clamp(uProximity, 0.0, 1.0);
  float def = clamp(uDefeated, 0.0, 1.0);
  float speed = mix(1.0 + prox * 0.85, 0.42, def);
  float t = uTime * speed;

  // Crisp outer & inner dark-core rune borders
  float outerRing = 1.0 - smoothstep(0.012, 0.055, abs(r - 0.91));
  float midRing = 1.0 - smoothstep(0.010, 0.042, abs(r - 0.64));
  float innerRing = 1.0 - smoothstep(0.012, 0.046, abs(r - 0.34));

  // Counter-rotating sacred tick filigree & radial spoke runes
  float sym = max(4.0, uSymmetry);
  float ticksOuter = smoothstep(0.66, 0.94, cos((ang + t * 0.72) * sym * 2.0)) *
                     step(0.68, r) * step(r, 0.88);
  float ticksInner = smoothstep(0.72, 0.95, cos((ang - t * 0.96) * sym)) *
                     step(0.38, r) * step(r, 0.60);

  // Proximity resonance shimmer wave sweeping across the seal ring
  float waveAmp = mix(0.34 + 0.66 * prox, 0.16, def);
  float shimmer = pow(max(0.0, sin(r * 19.0 - t * 4.8) * 0.5 + 0.5), 4.0) * waveAmp *
                  smoothstep(0.28, 0.44, r) * (1.0 - smoothstep(0.84, 0.98, r));

  float runeMask = clamp(
    outerRing * 0.95 + midRing * 0.72 + innerRing * 0.85 +
    ticksOuter * 0.78 + ticksInner * 0.70 + shimmer * 0.88,
    0.0,
    1.0
  );

  // Dark obsidian ring bed framing glowing clamped HDR filigree
  float hueMix = clamp(ticksInner * 0.72 + midRing * 0.45 + shimmer * 0.55, 0.0, 1.0);
  vec3 awakeHue = mix(uPrimaryColor, uSecondaryColor, hueMix) *
                  (0.84 + 0.14 * prox + 0.05 * sin(t * 3.1));
  vec3 calmHue = uDefeatedColor * (0.76 + 0.08 * sin(t * 1.4));
  vec3 energyHue = mix(awakeHue, calmHue, def);

  vec3 col = mix(uCoreColor * 0.48, energyHue, smoothstep(0.18, 0.82, runeMask));
  float ceiling = min(uMaxHdr, 1.8);
  col = min(col, vec3(ceiling));

  float edgeFade = smoothstep(0.24, 0.31, r) * (1.0 - smoothstep(0.92, 1.0, r));
  float baseAlpha = mix(0.34, 0.92, runeMask) * edgeFade;
  float alpha = baseAlpha * mix(0.88 + 0.10 * prox, 0.56, def);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 4. Sculpted Procedural Geometry Builders (Zero Raw Cube Primitives)
// ============================================================================

const CRYSTAL_SHADE_BASE: RGB = [0.60, 0.64, 0.70];
const CRYSTAL_SHADE_RIM: RGB = [0.34, 0.36, 0.40];

/** Clamp vertex colors so vertex-colored meshes never exceed `maxChannel` even after mat tinting. */
function clampGeoVertexColors(geo: THREE.BufferGeometry, maxChannel = 1.0): THREE.BufferGeometry {
  const col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) return geo;
  for (let i = 0; i < col.count; i++) {
    col.setXYZ(
      i,
      clamp(col.getX(i), 0, maxChannel),
      clamp(col.getY(i), 0, maxChannel),
      clamp(col.getZ(i), 0, maxChannel),
    );
  }
  col.needsUpdate = true;
  return geo;
}

function buildSculptedTorusGeo(
  radius: number,
  tube: number,
  radialSegs: number,
  tubularSegs: number,
  arc: number,
  base: RGB,
  rim: RGB,
  metallicSpec = 0.42,
): THREE.BufferGeometry {
  const indexed = new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs, arc);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return clampGeoVertexColors(
    bakeSculptedGeo(geo, base, rim, {
      aoStrength: 0.20,
      rimPower: 1.65,
      rimStrength: 0.48,
      metallicSpec,
    }),
    1.25,
  );
}

function buildPlinthCollarGeo(radius: number, height: number, sides: number, base: RGB, rim: RGB): THREE.BufferGeometry {
  // Stepped dark carved stone socket collar with a recessed inner altar basin (zero bright dome/pillow look)
  const darkBase: RGB = [base[0] * 0.62, base[1] * 0.62, base[2] * 0.62];
  const mutedRim: RGB = [rim[0] * 0.46, rim[1] * 0.46, rim[2] * 0.46];
  const rings: LoftRing[] = [
    { y: 0.0, rx: radius * 1.0, rz: radius * 1.0, sideFlare: 0.06 },
    { y: height * 0.48, rx: radius * 0.96, rz: radius * 0.96, sideFlare: 0.08, frontCrest: radius * 0.04, backCrest: radius * 0.04 },
    { y: height * 0.96, rx: radius * 0.82, rz: radius * 0.82, sideFlare: 0.05 },
    { y: height * 0.84, rx: radius * 0.62, rz: radius * 0.62 },
    { y: height * 0.56, rx: radius * 0.42, rz: radius * 0.42 },
  ];
  return clampGeoVertexColors(
    buildLoftedArmorGeo(rings, sides, darkBase, mutedRim, { aoStrength: 0.44, metallicSpec: 0.12 }),
    1.15,
  );
}

function buildCrystalGeo(radius: number, halfH: number, sides = 6): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -halfH, rx: radius * 0.05, rz: radius * 0.05 },
    { y: -halfH * 0.28, rx: radius * 0.86, rz: radius * 0.86, sideFlare: 0.16 },
    { y: halfH * 0.18, rx: radius, rz: radius, sideFlare: 0.22, frontCrest: radius * 0.12, backCrest: radius * 0.12 },
    { y: halfH, rx: radius * 0.04, rz: radius * 0.04 },
  ];
  return clampGeoVertexColors(
    buildLoftedArmorGeo(rings, sides, CRYSTAL_SHADE_BASE, CRYSTAL_SHADE_RIM, {
      aoStrength: 0.08,
      metallicSpec: 0.24,
    }),
    1.0,
  );
}

function buildLeafBladeGeo(width: number, length: number): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -length * 0.5, rx: 0.005, rz: 0.005 },
    { y: -length * 0.18, rx: width * 0.76, rz: width * 0.22, sideFlare: 0.20 },
    { y: length * 0.14, rx: width, rz: width * 0.26, sideFlare: 0.24 },
    { y: length * 0.5, rx: 0.004, rz: 0.004 },
  ];
  return clampGeoVertexColors(
    buildLoftedArmorGeo(rings, 4, CRYSTAL_SHADE_BASE, CRYSTAL_SHADE_RIM, {
      aoStrength: 0.10,
      metallicSpec: 0.22,
    }),
    1.0,
  );
}

function buildBossObeliskGeo(bossIdx: number, theme: MonumentTheme): THREE.BufferGeometry {
  let rings: LoftRing[];
  let sides = 6;
  switch (bossIdx) {
    case 1: // Vanahar — organic tapered heartroot monolith with recessed waist core
      sides = 6;
      rings = [
        { y: -0.44, rx: 0.02, rz: 0.02 },
        { y: -0.26, rx: 0.14, rz: 0.13, sideFlare: 0.16, frontCrest: 0.025, backCrest: 0.025 },
        { y: -0.02, rx: 0.078, rz: 0.074, sideFlare: 0.08 },
        { y: 0.24, rx: 0.135, rz: 0.125, sideFlare: 0.20, frontCrest: 0.03, backCrest: 0.03 },
        { y: 0.46, rx: 0.072, rz: 0.068, sideFlare: 0.14 },
        { y: 0.64, rx: 0.01, rz: 0.01 },
      ];
      break;
    case 2: // Maruhar — aggressive 4-sided serrated obsidian fang spire
      sides = 4;
      rings = [
        { y: -0.46, rx: 0.015, rz: 0.015 },
        { y: -0.22, rx: 0.165, rz: 0.135, sideFlare: 0.26, frontCrest: 0.04, backCrest: 0.03 },
        { y: 0.02, rx: 0.078, rz: 0.072, sideFlare: 0.10 },
        { y: 0.22, rx: 0.145, rz: 0.118, sideFlare: 0.24, frontCrest: 0.04, backCrest: 0.03 },
        { y: 0.48, rx: 0.065, rz: 0.055, sideFlare: 0.18 },
        { y: 0.68, rx: 0.008, rz: 0.008 },
      ];
      break;
    case 3: // Kankāl — fluted 8-sided gothic crypt reliquary finial
      sides = 8;
      rings = [
        { y: -0.42, rx: 0.018, rz: 0.018 },
        { y: -0.26, rx: 0.13, rz: 0.13, sideFlare: 0.14 },
        { y: -0.06, rx: 0.072, rz: 0.072 },
        { y: 0.16, rx: 0.076, rz: 0.076 },
        { y: 0.34, rx: 0.14, rz: 0.14, sideFlare: 0.18, frontCrest: 0.03, backCrest: 0.03 },
        { y: 0.58, rx: 0.012, rz: 0.012 },
      ];
      break;
    case 4: // Guhamāt — flared mycelium stem supporting chalice canopy
      sides = 6;
      rings = [
        { y: -0.42, rx: 0.02, rz: 0.02 },
        { y: -0.24, rx: 0.145, rz: 0.145, sideFlare: 0.12 },
        { y: -0.02, rx: 0.074, rz: 0.074 },
        { y: 0.18, rx: 0.082, rz: 0.082, sideFlare: 0.08 },
        { y: 0.36, rx: 0.16, rz: 0.16, sideFlare: 0.16 },
        { y: 0.48, rx: 0.04, rz: 0.04 },
      ];
      break;
    case 5: // Jīmūt — razor-faceted 4-sided thunder-rod spire
      sides = 4;
      rings = [
        { y: -0.46, rx: 0.012, rz: 0.012 },
        { y: -0.22, rx: 0.125, rz: 0.125, sideFlare: 0.28 },
        { y: 0.02, rx: 0.078, rz: 0.078, sideFlare: 0.18 },
        { y: 0.26, rx: 0.135, rz: 0.135, sideFlare: 0.28, frontCrest: 0.035, backCrest: 0.035 },
        { y: 0.72, rx: 0.008, rz: 0.008 },
      ];
      break;
    case 6: // Ratan — tall celestial 6-sided refraction prism obelisk
      sides = 6;
      rings = [
        { y: -0.48, rx: 0.012, rz: 0.012 },
        { y: -0.24, rx: 0.135, rz: 0.135, sideFlare: 0.18 },
        { y: 0.02, rx: 0.078, rz: 0.078, sideFlare: 0.14 },
        { y: 0.32, rx: 0.145, rz: 0.145, sideFlare: 0.20, frontCrest: 0.025, backCrest: 0.025 },
        { y: 0.74, rx: 0.008, rz: 0.008 },
      ];
      break;
    case 7: // Kuranga — sleek notched midnight eclipse monolith
      sides = 6;
      rings = [
        { y: -0.44, rx: 0.014, rz: 0.014 },
        { y: -0.22, rx: 0.14, rz: 0.115, sideFlare: 0.22, frontCrest: 0.035, backCrest: 0.035 },
        { y: 0.02, rx: 0.074, rz: 0.068, sideFlare: 0.10 },
        { y: 0.28, rx: 0.135, rz: 0.11, sideFlare: 0.22, frontCrest: 0.04, backCrest: 0.04 },
        { y: 0.64, rx: 0.01, rz: 0.01 },
      ];
      break;
    default: // Cairn (boss 8) — grand stepped imperial cathedral obelisk
      sides = 8;
      rings = [
        { y: -0.46, rx: 0.02, rz: 0.02 },
        { y: -0.28, rx: 0.16, rz: 0.16, sideFlare: 0.16 },
        { y: -0.02, rx: 0.082, rz: 0.082, sideFlare: 0.10 },
        { y: 0.24, rx: 0.165, rz: 0.165, sideFlare: 0.22, frontCrest: 0.035, backCrest: 0.035 },
        { y: 0.46, rx: 0.11, rz: 0.11, sideFlare: 0.16 },
        { y: 0.74, rx: 0.01, rz: 0.01 },
      ];
      break;
  }
  return clampGeoVertexColors(
    buildLoftedArmorGeo(rings, sides, theme.stoneBase, theme.stoneRim, {
      aoStrength: 0.24,
      metallicSpec: 0.36,
    }),
    1.25,
  );
}

// ============================================================================
// 5. Shared Pre-Baked Geometry Catalog
// ============================================================================

interface BossThemeGeos {
  plinth: THREE.BufferGeometry;
  clasp: THREE.BufferGeometry;
  sealOuter: THREE.BufferGeometry;
  sealSpur: THREE.BufferGeometry;
  obelisk: THREE.BufferGeometry;
  band: THREE.BufferGeometry;
}

interface AltarAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  sculptedMat: THREE.MeshBasicMaterial;

  // Shared across boss altars
  sealInnerRim: THREE.BufferGeometry;
  sealDisc: THREE.BufferGeometry;
  coreCrystal: THREE.BufferGeometry;
  capstoneCrystal: THREE.BufferGeometry;
  smallShard: THREE.BufferGeometry;
  bossThemes: BossThemeGeos[];

  // Bespoke boss 1..8 ornament geos
  b1AntlerMain: THREE.BufferGeometry;
  b1AntlerTine: THREE.BufferGeometry;
  b1RootSpur: THREE.BufferGeometry;
  b1LeafBlade: THREE.BufferGeometry;

  b2Mandible: THREE.BufferGeometry;
  b2BarbTooth: THREE.BufferGeometry;
  b2FangCrest: THREE.BufferGeometry;

  b3WardRib: THREE.BufferGeometry;
  b3SoulCore: THREE.BufferGeometry;
  b3HaloRing: THREE.BufferGeometry;
  b3HaloPip: THREE.BufferGeometry;

  b4CanopyCap: THREE.BufferGeometry;
  b4Tendril: THREE.BufferGeometry;
  b4SporeCrystal: THREE.BufferGeometry;

  b5WingUpper: THREE.BufferGeometry;
  b5WingLower: THREE.BufferGeometry;
  b5WingHorn: THREE.BufferGeometry;
  b5BoltRingA: THREE.BufferGeometry;
  b5BoltRingB: THREE.BufferGeometry;

  b6MirrorVane: THREE.BufferGeometry;
  b6AstroOuter: THREE.BufferGeometry;
  b6AstroInner: THREE.BufferGeometry;
  b6AstroRim: THREE.BufferGeometry;

  b7StagBeam: THREE.BufferGeometry;
  b7StagTine: THREE.BufferGeometry;
  b7CrescentBrow: THREE.BufferGeometry;
  b7EclipseOrb: THREE.BufferGeometry;
  b7EclipseRim: THREE.BufferGeometry;

  b8CathedralSpire: THREE.BufferGeometry;
  b8SunCrown: THREE.BufferGeometry;
  b8RoyalRingOuter: THREE.BufferGeometry;
  b8RoyalRingInner: THREE.BufferGeometry;

  // Waystone Pylon (`town_pylon`)
  pylonCollar: THREE.BufferGeometry;
  pylonAnchor: THREE.BufferGeometry;
  pylonPrism: THREE.BufferGeometry;
  pylonBand: THREE.BufferGeometry;
  pylonCompassFin: THREE.BufferGeometry;
  pylonOrientRing: THREE.BufferGeometry;
  pylonOrientRim: THREE.BufferGeometry;
  pylonNeedlePip: THREE.BufferGeometry;
  pylonCore: THREE.BufferGeometry;
  pylonCapstone: THREE.BufferGeometry;

  // Cleft-Moon Obelisk (`seam_beacon`)
  beaconCollar: THREE.BufferGeometry;
  beaconCleat: THREE.BufferGeometry;
  beaconHaloRing: THREE.BufferGeometry;
  beaconCrescentUpper: THREE.BufferGeometry;
  beaconCrescentLower: THREE.BufferGeometry;
  beaconCleftFrame: THREE.BufferGeometry;
  beaconCleftCrystal: THREE.BufferGeometry;
  beaconBandOuter: THREE.BufferGeometry;
  beaconBandOuterRim: THREE.BufferGeometry;
  beaconBandInner: THREE.BufferGeometry;
  beaconBandInnerRim: THREE.BufferGeometry;
}

// ============================================================================
// 6. Per-Slot Pooled Assembly Types
// ============================================================================

interface BossSlotGroup {
  root: THREE.Group;
  plinth: THREE.Mesh;
  clasps: THREE.Mesh[];
  sealGroup: THREE.Group;
  sealOuter: THREE.Mesh;
  sealInnerRim: THREE.Mesh;
  sealSpurs: THREE.Mesh[];
  sealDisc: THREE.Mesh;
  obeliskGroup: THREE.Group;
  obeliskMesh: THREE.Mesh;
  bandMesh: THREE.Mesh;
  coreCrystal: THREE.Mesh;
  capstoneCrystal: THREE.Mesh;
  // 8 bespoke boss ornament groups (only active boss index is visible)
  ornaments: THREE.Group[];
  // Per-boss animated sub-handles
  b1Leaves: THREE.Mesh[];
  b2Shards: THREE.Mesh[];
  b3SoulCore: THREE.Mesh;
  b3Halo: THREE.Group;
  b4Spores: THREE.Mesh[];
  b5RingA: THREE.Mesh;
  b5RingB: THREE.Mesh;
  b5Wings: THREE.Group;
  b6Vanes: THREE.Group;
  b6AstroA: THREE.Group;
  b6AstroB: THREE.Group;
  b7Antlers: THREE.Group;
  b7EclipseCore: THREE.Group;
  b8RingOuter: THREE.Mesh;
  b8RingInner: THREE.Mesh;
  b8Crown: THREE.Mesh;
}

interface PylonSlotGroup {
  root: THREE.Group;
  prismGroup: THREE.Group;
  orientRingGroup: THREE.Group;
  coreCrystal: THREE.Mesh;
  capstone: THREE.Mesh;
  haloDisc: THREE.Mesh;
}

interface BeaconSlotGroup {
  root: THREE.Group;
  haloGroup: THREE.Group;
  haloDisc: THREE.Mesh;
  crescentGroup: THREE.Group;
  upperHalf: THREE.Group;
  lowerHalf: THREE.Group;
  cleftCrystal: THREE.Mesh;
  bandA: THREE.Group;
  bandB: THREE.Group;
  splinters: THREE.Mesh[];
}

interface MonumentSlot {
  active: boolean;
  inRange: boolean;
  dim: number;
  kindIdx: number; // 1..10
  kind: MonumentKind;
  x: number;
  y: number;
  z: number;
  phase: number;
  animAngle: number;
  hasAnimated: boolean;
  monument: DetectedMonument;

  root: THREE.Group;
  boss: BossSlotGroup;
  pylon: PylonSlotGroup;
  beacon: BeaconSlotGroup;

  // Per-slot emissive & shader materials (strictly NormalBlending, clamped HDR)
  primaryHdrMat: THREE.MeshBasicMaterial;
  primaryCrystalMat: THREE.MeshBasicMaterial;
  secondaryHdrMat: THREE.MeshBasicMaterial;
  secondaryCrystalMat: THREE.MeshBasicMaterial;
  sealShaderMat: THREE.ShaderMaterial;
}

// ============================================================================
// 7. AltarView Implementation
// ============================================================================

export class AltarView {
  readonly root: THREE.Group;

  private scene: THREE.Scene | null;
  private assets: AltarAssets;
  private slots: MonumentSlot[] = [];
  private activeMonuments: DetectedMonument[] = [];

  private maxMonuments: number;
  private scanRadius: number;
  private scanYRadius: number;
  private scanInterval: number;
  private maxDistance: number;
  private maxDistSq: number;

  private activeDim = 0;
  private hasScanned = false;
  private scanTimer = 0;
  private lastScanDim = -999;
  private lastScanX = NaN;
  private lastScanY = NaN;
  private lastScanZ = NaN;
  private disposed = false;
  private _visibleCount = 0;

  // Zero-alloc reusable scan & reconciliation buffers
  private scanX = new Int32Array(MAX_SCAN_BUFFER);
  private scanY = new Int32Array(MAX_SCAN_BUFFER);
  private scanZ = new Int32Array(MAX_SCAN_BUFFER);
  private scanKindIdx = new Uint8Array(MAX_SCAN_BUFFER);
  private scanDistSq = new Float32Array(MAX_SCAN_BUFFER);
  private scanOrder = new Int32Array(MAX_SCAN_BUFFER);
  private matchedFlags = new Uint8Array(MAX_SCAN_BUFFER);
  private slotKept: Uint8Array;

  constructor(scene?: THREE.Scene, opts: AltarViewOptions = {}) {
    this.scene = scene ?? null;
    this.root = new THREE.Group();
    this.root.name = 'altar_view';
    this.root.frustumCulled = false;

    this.maxMonuments = Math.max(1, Math.floor(opts.maxMonuments ?? DEFAULT_MAX_MONUMENTS));
    this.scanRadius = Math.max(1, Math.floor(opts.scanRadius ?? DEFAULT_SCAN_RADIUS));
    this.scanYRadius = Math.max(1, Math.floor(opts.scanYRadius ?? DEFAULT_SCAN_Y_RADIUS));
    this.scanInterval = Math.max(0.05, opts.scanInterval ?? DEFAULT_SCAN_INTERVAL);
    this.maxDistance = Math.max(4, opts.maxDistance ?? DEFAULT_MAX_DISTANCE);
    this.maxDistSq = this.maxDistance * this.maxDistance;
    this.slotKept = new Uint8Array(this.maxMonuments);

    this.assets = this.buildAssets();

    for (let i = 0; i < this.maxMonuments; i++) {
      const slot = this.createSlot(i);
      this.root.add(slot.root);
      this.slots.push(slot);
    }

    if (this.scene) this.scene.add(this.root);
  }

  get activeCount(): number {
    return this.activeMonuments.length;
  }

  get visibleCount(): number {
    return this._visibleCount;
  }

  getActiveMonuments(): readonly DetectedMonument[] {
    return this.activeMonuments;
  }

  setMonuments(monuments: readonly DetectedMonument[], dim = 0): void {
    if (this.disposed) return;
    this.activeDim = dim;
    const take = Math.min(monuments.length, this.maxMonuments);

    // Clear previous assignments
    for (let i = 0; i < this.slots.length; i++) {
      this.deactivateSlot(this.slots[i]);
    }

    this.activeMonuments.length = 0;
    let vis = 0;
    for (let i = 0; i < take; i++) {
      const src = monuments[i];
      const kIdx = KIND_IDX_BY_NAME[src.kind];
      if (!kIdx) continue;
      const slot = this.slots[i];
      this.assignSlot(slot, kIdx, src.x, src.y, src.z, dim, src.key);
      slot.inRange = true;
      slot.root.visible = true;
      slot.root.scale.setScalar(1);
      this.activeMonuments.push(slot.monument);
      vis++;
    }
    this._visibleCount = vis;
  }

  update(
    dt: number,
    time: number,
    world: AltarWorldReader | null,
    px: number,
    py: number,
    pz: number,
    dim = 0,
    flags?: ReadonlySet<string>,
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
    const t = Number.isFinite(time) ? time : 0;
    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;
    this.activeDim = dim;

    if (world !== null) {
      this.scanTimer += safeDt;
      const dxScan = safePx - this.lastScanX;
      const dyScan = safePy - this.lastScanY;
      const dzScan = safePz - this.lastScanZ;
      const movedSq =
        Number.isFinite(this.lastScanX)
          ? dxScan * dxScan + dyScan * dyScan + dzScan * dzScan
          : Infinity;

      const shouldScan =
        !this.hasScanned ||
        dim !== this.lastScanDim ||
        movedSq >= SCAN_RETRIGGER_DIST_SQ ||
        this.scanTimer >= this.scanInterval;

      if (shouldScan) {
        this.hasScanned = true;
        this.scanTimer = 0;
        this.lastScanDim = dim;
        this.lastScanX = safePx;
        this.lastScanY = safePy;
        this.lastScanZ = safePz;
        this.scanWorldZeroAlloc(world, safePx, safePy, safePz, dim);
      }
    }

    let vis = 0;
    const fadeStart = Math.max(0, this.maxDistance - 3.0);
    const fadeStartSq = fadeStart * fadeStart;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      if (slot.dim !== dim) {
        slot.inRange = false;
        slot.root.visible = false;
        continue;
      }

      const m = slot.monument;
      const dx = m.cx - safePx;
      const dy = m.cy - safePy;
      const dz = m.cz - safePz;
      const d2 = dx * dx + dy * dy + dz * dz;
      const inRange = d2 <= this.maxDistSq;
      slot.inRange = inRange;
      slot.root.visible = inRange;
      if (!inRange) continue;

      vis++;
      const dist = Math.sqrt(d2);
      if (d2 > fadeStartSq) {
        const s = 1 - smoothstep(fadeStart, this.maxDistance, dist) * 0.45;
        slot.root.scale.setScalar(s);
      } else {
        slot.root.scale.setScalar(1);
      }

      this.animateSlot(slot, safeDt, t, dist, flags);
    }

    this._visibleCount = vis;
  }

  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.deactivateSlot(this.slots[i]);
      this.slots[i].hasAnimated = false;
    }
    this.activeMonuments.length = 0;
    this._visibleCount = 0;
    this.hasScanned = false;
    this.scanTimer = 0;
    this.lastScanDim = -999;
    this.lastScanX = NaN;
    this.lastScanY = NaN;
    this.lastScanZ = NaN;
  }

  private deactivateSlot(slot: MonumentSlot): void {
    slot.active = false;
    slot.inRange = false;
    slot.root.visible = false;
    slot.primaryHdrMat.color.setRGB(1, 1, 1);
    slot.primaryCrystalMat.color.setRGB(1, 1, 1);
    slot.secondaryHdrMat.color.setRGB(1, 1, 1);
    slot.secondaryCrystalMat.color.setRGB(1, 1, 1);
    const u = slot.sealShaderMat.uniforms;
    u.uPrimaryColor.value.setRGB(1, 1, 1);
    u.uSecondaryColor.value.setRGB(1, 1, 1);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();

    if (this.scene) {
      this.scene.remove(this.root);
      this.scene = null;
    } else if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.root.clear();

    for (let i = 0; i < this.assets.geos.length; i++) {
      this.assets.geos[i].dispose();
    }
    for (let i = 0; i < this.assets.mats.length; i++) {
      this.assets.mats[i].dispose();
    }
    this.assets.geos.length = 0;
    this.assets.mats.length = 0;
    this.slots.length = 0;
  }

  // ==========================================================================
  // Zero-Alloc Scanner & Slot Reconciliation
  // ==========================================================================

  private scanWorldZeroAlloc(
    world: AltarWorldReader,
    px: number,
    py: number,
    pz: number,
    dim: number,
  ): void {
    const ox = Math.floor(px);
    const oy = Math.floor(py);
    const oz = Math.floor(pz);
    const r = this.scanRadius;
    const ry = this.scanYRadius;

    const minX = ox - r;
    const maxX = ox + r;
    const minZ = oz - r;
    const maxZ = oz + r;
    const minY = Math.max(MIN_WORLD_Y, oy - ry);
    const maxY = Math.min(MAX_WORLD_Y, oy + ry);

    let count = 0;
    let maxIdx = 0;
    let maxD2 = -1;

    if (minY <= maxY) {
      for (let x = minX; x <= maxX; x++) {
        for (let z = minZ; z <= maxZ; z++) {
          for (let y = minY; y <= maxY; y++) {
            const id = world.getBlock(x, y, z);
            if (id <= 0 || id >= 256) continue;
            const kIdx = KIND_IDX_BY_BLOCK_ID[id];
            if (kIdx === 0) continue;

            const dx = x + 0.5 - px;
            const dy = y + 1.0 - py;
            const dz = z + 0.5 - pz;
            const d2 = dx * dx + dy * dy + dz * dz;

            if (count < MAX_SCAN_BUFFER) {
              this.scanX[count] = x;
              this.scanY[count] = y;
              this.scanZ[count] = z;
              this.scanKindIdx[count] = kIdx;
              this.scanDistSq[count] = d2;
              this.scanOrder[count] = count;
              if (d2 > maxD2) {
                maxD2 = d2;
                maxIdx = count;
              }
              count++;
            } else if (d2 < maxD2) {
              this.scanX[maxIdx] = x;
              this.scanY[maxIdx] = y;
              this.scanZ[maxIdx] = z;
              this.scanKindIdx[maxIdx] = kIdx;
              this.scanDistSq[maxIdx] = d2;
              // Recompute farthest index in buffer
              maxD2 = -1;
              for (let k = 0; k < MAX_SCAN_BUFFER; k++) {
                if (this.scanDistSq[k] > maxD2) {
                  maxD2 = this.scanDistSq[k];
                  maxIdx = k;
                }
              }
            }
          }
        }
      }
    }

    // Insertion-sort indices by ascending distance (deterministic coord tie-break)
    for (let i = 1; i < count; i++) {
      const idx = this.scanOrder[i];
      const d = this.scanDistSq[idx];
      const ix = this.scanX[idx];
      const iy = this.scanY[idx];
      const iz = this.scanZ[idx];
      let j = i - 1;
      while (j >= 0) {
        const prev = this.scanOrder[j];
        const pd = this.scanDistSq[prev];
        const gt =
          pd > d ||
          (pd === d &&
            (this.scanX[prev] > ix ||
              (this.scanX[prev] === ix &&
                (this.scanY[prev] > iy ||
                  (this.scanY[prev] === iy && this.scanZ[prev] > iz)))));
        if (!gt) break;
        this.scanOrder[j + 1] = prev;
        j--;
      }
      this.scanOrder[j + 1] = idx;
    }

    const take = Math.min(count, this.maxMonuments);
    for (let i = 0; i < take; i++) this.matchedFlags[i] = 0;
    for (let s = 0; s < this.slots.length; s++) this.slotKept[s] = 0;

    // Pass 1: keep matching slots in place so smooth phase & animation state persist (zero alloc!)
    for (let s = 0; s < this.slots.length; s++) {
      const slot = this.slots[s];
      if (!slot.active || slot.dim !== dim) continue;
      for (let i = 0; i < take; i++) {
        if (this.matchedFlags[i]) continue;
        const idx = this.scanOrder[i];
        if (
          slot.kindIdx === this.scanKindIdx[idx] &&
          slot.x === this.scanX[idx] &&
          slot.y === this.scanY[idx] &&
          slot.z === this.scanZ[idx]
        ) {
          this.matchedFlags[i] = 1;
          this.slotKept[s] = 1;
          break;
        }
      }
    }

    // Pass 2: release unmatched slots
    for (let s = 0; s < this.slots.length; s++) {
      if (!this.slotKept[s]) {
        this.deactivateSlot(this.slots[s]);
      }
    }

    // Pass 3: assign new monuments into free slots
    let nextFree = 0;
    for (let i = 0; i < take; i++) {
      if (this.matchedFlags[i]) continue;
      while (nextFree < this.slots.length && this.slots[nextFree].active) nextFree++;
      if (nextFree >= this.slots.length) break;
      const idx = this.scanOrder[i];
      this.assignSlot(
        this.slots[nextFree],
        this.scanKindIdx[idx],
        this.scanX[idx],
        this.scanY[idx],
        this.scanZ[idx],
        dim,
      );
      nextFree++;
    }

    // Rebuild activeMonuments view in-place without reallocating the backing array
    this.activeMonuments.length = 0;
    for (let s = 0; s < this.slots.length; s++) {
      if (this.slots[s].active) {
        this.activeMonuments.push(this.slots[s].monument);
      }
    }
  }

  private assignSlot(
    slot: MonumentSlot,
    kindIdx: number,
    x: number,
    y: number,
    z: number,
    dim: number,
    existingKey?: string,
  ): void {
    const kind = MONUMENT_KEYS[kindIdx - 1];
    const theme = MONUMENT_THEMES[kind];
    const sameCoord = slot.kindIdx === kindIdx && slot.x === x && slot.y === y && slot.z === z;

    slot.active = true;
    slot.dim = dim;
    slot.kindIdx = kindIdx;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.phase = phaseFromCoord(x, y, z);
    if (!sameCoord) {
      slot.animAngle = slot.phase;
      slot.hasAnimated = false;
    }

    const m = slot.monument;
    m.kind = kind;
    m.x = x;
    m.y = y;
    m.z = z;
    m.cx = x + 0.5;
    m.cy = y + 1.0;
    m.cz = z + 0.5;
    m.bossIndex = theme.bossIndex;
    m.key = existingKey ?? `${kind}:${x},${y},${z}`;

    slot.root.position.set(m.cx, m.cy, m.cz);
    this.configureSlotVisuals(slot, kind, theme);
  }

  private configureSlotVisuals(slot: MonumentSlot, kind: MonumentKind, theme: MonumentTheme): void {
    const isBoss = theme.bossIndex >= 1 && theme.bossIndex <= 8;
    const isPylon = kind === 'town_pylon';
    const isBeacon = kind === 'seam_beacon';

    slot.boss.root.visible = isBoss;
    slot.pylon.root.visible = isPylon;
    slot.beacon.root.visible = isBeacon;

    const maxHdr = isPylon ? WAYSTONE_CORE_MAX_HDR : ALTAR_MAX_HDR;
    const sealMaxHdr = isPylon || isBeacon ? WAYSTONE_CORE_MAX_HDR : ALTAR_MAX_HDR;

    // Seed initial colors strictly clamped to HDR cap
    setClampedRGB(slot.primaryHdrMat.color, theme.primaryHdr[0], theme.primaryHdr[1], theme.primaryHdr[2], maxHdr);
    setClampedRGB(slot.primaryCrystalMat.color, theme.primaryHdr[0], theme.primaryHdr[1], theme.primaryHdr[2], maxHdr);
    setClampedRGB(slot.secondaryHdrMat.color, theme.secondaryHdr[0], theme.secondaryHdr[1], theme.secondaryHdr[2], maxHdr);
    setClampedRGB(slot.secondaryCrystalMat.color, theme.secondaryHdr[0], theme.secondaryHdr[1], theme.secondaryHdr[2], maxHdr);

    const u = slot.sealShaderMat.uniforms;
    setClampedRGB(u.uCoreColor.value, theme.coreDark[0], theme.coreDark[1], theme.coreDark[2], sealMaxHdr);
    setClampedRGB(u.uPrimaryColor.value, theme.primaryHdr[0], theme.primaryHdr[1], theme.primaryHdr[2], sealMaxHdr);
    setClampedRGB(u.uSecondaryColor.value, theme.secondaryHdr[0], theme.secondaryHdr[1], theme.secondaryHdr[2], sealMaxHdr);
    setClampedRGB(u.uDefeatedColor.value, theme.defeatedHdr[0], theme.defeatedHdr[1], theme.defeatedHdr[2], sealMaxHdr);
    u.uMaxHdr.value = sealMaxHdr;

    if (isBoss) {
      const bIdx = theme.bossIndex - 1;
      const bGeo = this.assets.bossThemes[bIdx];
      slot.boss.plinth.geometry = bGeo.plinth;
      for (let c = 0; c < slot.boss.clasps.length; c++) {
        slot.boss.clasps[c].geometry = bGeo.clasp;
      }
      slot.boss.sealOuter.geometry = bGeo.sealOuter;
      for (let c = 0; c < slot.boss.sealSpurs.length; c++) {
        slot.boss.sealSpurs[c].geometry = bGeo.sealSpur;
      }
      slot.boss.obeliskMesh.geometry = bGeo.obelisk;
      slot.boss.bandMesh.geometry = bGeo.band;

      for (let k = 0; k < 8; k++) {
        slot.boss.ornaments[k].visible = k === bIdx;
      }
      // Subtle per-boss geometric symmetry in the resonance seal shader
      u.uSymmetry.value = 6 + (bIdx % 4) * 2;
    } else if (isPylon) {
      u.uSymmetry.value = 8;
    } else {
      u.uSymmetry.value = 6;
    }
  }

  // ==========================================================================
  // Per-Frame Zero-Alloc Animation & Dormant/Awakened Shimmer
  // ==========================================================================

  private animateSlot(
    slot: MonumentSlot,
    dt: number,
    time: number,
    dist: number,
    flags?: ReadonlySet<string>,
  ): void {
    const theme = MONUMENT_THEMES[slot.kind];
    const proximity = smoothstep(14, 2.5, dist);
    const defeated = theme.flagKey !== null ? Boolean(flags?.has(theme.flagKey)) : false;
    const ph = slot.phase;

    if (theme.bossIndex >= 1 && theme.bossIndex <= 8) {
      const speedMul = defeated ? 0.42 : 1.0 + proximity * 0.85;
      if (dt > 0) {
        slot.animAngle += dt * speedMul;
      } else if (!slot.hasAnimated) {
        slot.animAngle = ph + time * speedMul;
      }
      slot.hasAnimated = true;
      const a = slot.animAngle;

      // Dormant vs Awakened color & shimmer modulation (clamped <= ALTAR_MAX_HDR)
      const pulseWave = 0.5 + 0.5 * Math.sin(time * (defeated ? 1.5 : 3.2 + proximity * 1.4) + ph);
      const shimmerBoost = defeated
        ? 0.82 + 0.08 * pulseWave
        : 0.88 + 0.16 * proximity + 0.12 * pulseWave;

      const pR = defeated ? theme.defeatedHdr[0] * shimmerBoost : theme.primaryHdr[0] * shimmerBoost;
      const pG = defeated ? theme.defeatedHdr[1] * shimmerBoost : theme.primaryHdr[1] * shimmerBoost;
      const pB = defeated ? theme.defeatedHdr[2] * shimmerBoost : theme.primaryHdr[2] * shimmerBoost;

      const sR = defeated
        ? (theme.defeatedHdr[0] * 0.86 + 0.08) * shimmerBoost
        : theme.secondaryHdr[0] * (0.86 + 0.14 * proximity + 0.10 * (1 - pulseWave));
      const sG = defeated
        ? (theme.defeatedHdr[1] * 0.86 + 0.08) * shimmerBoost
        : theme.secondaryHdr[1] * (0.86 + 0.14 * proximity + 0.10 * (1 - pulseWave));
      const sB = defeated
        ? (theme.defeatedHdr[2] * 0.86 + 0.08) * shimmerBoost
        : theme.secondaryHdr[2] * (0.86 + 0.14 * proximity + 0.10 * (1 - pulseWave));

      setClampedRGB(slot.primaryHdrMat.color, pR, pG, pB, ALTAR_MAX_HDR);
      setClampedRGB(slot.primaryCrystalMat.color, pR, pG, pB, ALTAR_MAX_HDR);
      setClampedRGB(slot.secondaryHdrMat.color, sR, sG, sB, ALTAR_MAX_HDR);
      setClampedRGB(slot.secondaryCrystalMat.color, sR, sG, sB, ALTAR_MAX_HDR);

      // Update resonance seal shader uniforms in-place
      const u = slot.sealShaderMat.uniforms;
      u.uTime.value = time + ph * 0.35;
      u.uProximity.value = proximity;
      u.uDefeated.value = defeated ? 1.0 : 0.0;

      // Distinct hover heights & energetic vs contemplative counter-rotation
      const bobAmp = defeated ? 0.025 : 0.068 + proximity * 0.024;
      const bob = Math.sin(time * (defeated ? 1.25 : 2.1) + ph) * bobAmp;
      const sealY = (defeated ? 0.40 : 0.56 + proximity * 0.05) + bob * 0.55;
      const obeliskY = (defeated ? 0.94 : 1.18 + proximity * 0.07) + bob;

      const boss = slot.boss;
      boss.sealGroup.position.y = sealY;
      boss.sealGroup.rotation.set(
        (defeated ? 0.14 : 0.20) + Math.sin(time * 0.85 + ph) * (defeated ? 0.03 : 0.075),
        -a * 0.92,
        Math.cos(time * 0.78 + ph) * (defeated ? 0.03 : 0.075),
      );
      const sealScale = defeated ? 0.92 : 1.0 + proximity * 0.08 + pulseWave * 0.03;
      boss.sealGroup.scale.setScalar(sealScale);

      boss.obeliskGroup.position.y = obeliskY;
      boss.obeliskGroup.rotation.set(
        Math.sin(time * 0.9 + ph) * (defeated ? 0.02 : 0.055),
        a * 0.68,
        Math.cos(time * 0.8 + ph) * (defeated ? 0.02 : 0.055),
      );

      const crystalPulse = defeated ? 0.90 + 0.04 * pulseWave : 0.96 + 0.10 * pulseWave + proximity * 0.08;
      boss.coreCrystal.scale.setScalar(crystalPulse);
      boss.coreCrystal.rotation.y = -a * 1.45;
      boss.capstoneCrystal.rotation.y = a * 1.65;
      boss.capstoneCrystal.position.y = 0.74 + Math.sin(time * 2.6 + ph) * (defeated ? 0.015 : 0.04);

      // Per-boss bespoke ornament choreography
      this.animateBossOrnament(boss, theme.bossIndex, a, time, ph, obeliskY, bob, proximity, defeated);
    } else if (slot.kind === 'town_pylon') {
      const speedMul = 1.0 + proximity * 0.55;
      if (dt > 0) {
        slot.animAngle += dt * speedMul;
      } else if (!slot.hasAnimated) {
        slot.animAngle = ph + time * speedMul;
      }
      slot.hasAnimated = true;
      const a = slot.animAngle;

      // Warm hearth-gold strictly <= WAYSTONE_CORE_MAX_HDR (1.75)
      const glowPulse = 0.88 + 0.10 * proximity + 0.06 * Math.sin(time * 2.4 + ph);
      setClampedRGB(
        slot.primaryHdrMat.color,
        theme.primaryHdr[0] * glowPulse,
        theme.primaryHdr[1] * glowPulse,
        theme.primaryHdr[2] * glowPulse,
        WAYSTONE_CORE_MAX_HDR,
      );
      setClampedRGB(
        slot.primaryCrystalMat.color,
        theme.primaryHdr[0] * glowPulse,
        theme.primaryHdr[1] * glowPulse,
        theme.primaryHdr[2] * glowPulse,
        WAYSTONE_CORE_MAX_HDR,
      );
      setClampedRGB(
        slot.secondaryHdrMat.color,
        theme.secondaryHdr[0] * glowPulse,
        theme.secondaryHdr[1] * glowPulse,
        theme.secondaryHdr[2] * glowPulse,
        WAYSTONE_CORE_MAX_HDR,
      );
      setClampedRGB(
        slot.secondaryCrystalMat.color,
        theme.secondaryHdr[0] * glowPulse,
        theme.secondaryHdr[1] * glowPulse,
        theme.secondaryHdr[2] * glowPulse,
        WAYSTONE_CORE_MAX_HDR,
      );

      const u = slot.sealShaderMat.uniforms;
      u.uTime.value = time + ph * 0.4;
      u.uProximity.value = proximity;
      u.uDefeated.value = 0.0;
      u.uMaxHdr.value = WAYSTONE_CORE_MAX_HDR;

      const py = slot.pylon;
      const bob = Math.sin(time * 1.9 + ph) * 0.055;
      const baseH = 0.88 + proximity * 0.05 + bob;

      py.prismGroup.position.y = baseH;
      py.prismGroup.rotation.set(
        Math.sin(time * 0.9 + ph) * 0.05,
        a * 0.72,
        Math.cos(time * 0.85 + ph) * 0.05,
      );

      py.orientRingGroup.position.y = baseH - 0.02;
      py.orientRingGroup.rotation.set(
        0.28 + Math.sin(time * 0.95 + ph) * 0.14,
        -a * 1.05,
        0.22 * Math.cos(time * 0.8 + ph),
      );

      py.coreCrystal.rotation.y = -a * 1.6;
      const coreScale = 0.96 + 0.07 * Math.sin(time * 2.8 + ph) + proximity * 0.05;
      py.coreCrystal.scale.setScalar(coreScale);
      py.capstone.position.y = 0.46 + Math.sin(time * 2.5 + ph) * 0.025;
      py.capstone.rotation.y = a * 1.8;

      py.haloDisc.position.y = 0.34 + bob * 0.35;
      py.haloDisc.rotation.z = a * 0.45;
    } else {
      // Cleft-Moon Obelisk (`seam_beacon`)
      const speedMul = 1.0 + proximity * 0.75;
      if (dt > 0) {
        slot.animAngle += dt * speedMul;
      } else if (!slot.hasAnimated) {
        slot.animAngle = ph + time * speedMul;
      }
      slot.hasAnimated = true;
      const a = slot.animAngle;

      const riftPulse = 0.86 + 0.14 * proximity + 0.10 * Math.sin(time * 3.4 + ph);
      setClampedRGB(
        slot.primaryHdrMat.color,
        theme.primaryHdr[0] * riftPulse,
        theme.primaryHdr[1] * riftPulse,
        theme.primaryHdr[2] * riftPulse,
        ALTAR_MAX_HDR,
      );
      setClampedRGB(
        slot.primaryCrystalMat.color,
        theme.primaryHdr[0] * riftPulse,
        theme.primaryHdr[1] * riftPulse,
        theme.primaryHdr[2] * riftPulse,
        ALTAR_MAX_HDR,
      );
      setClampedRGB(
        slot.secondaryHdrMat.color,
        theme.secondaryHdr[0] * (0.86 + 0.14 * proximity),
        theme.secondaryHdr[1] * (0.86 + 0.14 * proximity),
        theme.secondaryHdr[2] * (0.86 + 0.14 * proximity),
        ALTAR_MAX_HDR,
      );
      setClampedRGB(
        slot.secondaryCrystalMat.color,
        theme.secondaryHdr[0] * (0.86 + 0.14 * proximity),
        theme.secondaryHdr[1] * (0.86 + 0.14 * proximity),
        theme.secondaryHdr[2] * (0.86 + 0.14 * proximity),
        ALTAR_MAX_HDR,
      );

      const u = slot.sealShaderMat.uniforms;
      u.uTime.value = time + ph * 0.4;
      u.uProximity.value = proximity;
      u.uDefeated.value = 0.0;
      u.uMaxHdr.value = WAYSTONE_CORE_MAX_HDR;

      const bc = slot.beacon;
      const bob = Math.sin(time * 2.0 + ph) * 0.06;
      const centerY = 1.04 + proximity * 0.05 + bob;

      bc.haloGroup.position.y = 0.36 + bob * 0.35;
      bc.haloGroup.rotation.set(
        Math.sin(time * 0.8 + ph) * 0.055,
        -a * 0.65,
        Math.cos(time * 0.75 + ph) * 0.055,
      );
      bc.haloGroup.scale.setScalar(1.0 + proximity * 0.05);

      bc.crescentGroup.position.y = centerY;
      bc.crescentGroup.rotation.set(
        Math.sin(time * 0.9 + ph) * 0.08,
        a * 0.62,
        Math.cos(time * 0.8 + ph) * 0.08,
      );

      // Subtle breathing tension across the diagonal crescent fracture cleft
      const cleftBreath = 0.016 * Math.sin(time * 2.9 + ph) + proximity * 0.020;
      bc.upperHalf.position.set(0.14 + cleftBreath * 0.5, 0.062 + cleftBreath, 0);
      bc.lowerHalf.position.set(0.14 - cleftBreath * 0.5, -0.062 - cleftBreath, 0);

      bc.cleftCrystal.rotation.y = -a * 1.9;
      bc.cleftCrystal.scale.setScalar(0.94 + 0.12 * Math.sin(time * 3.6 + ph) + proximity * 0.08);

      // Dual counter-rotating oblique eclipse bands opened to frame the crescent without obscuring its cleft
      bc.bandA.position.y = centerY;
      bc.bandA.rotation.set(
        1.12 + Math.sin(time * 0.85 + ph) * 0.11,
        a * 1.28,
        0.26 + Math.cos(time * 0.75 + ph) * 0.08,
      );

      bc.bandB.position.y = centerY;
      bc.bandB.rotation.set(
        -1.08 + Math.cos(time * 0.95 + ph) * 0.11,
        -a * 1.56,
        -0.30 + Math.sin(time * 0.85 + ph) * 0.08,
      );

      for (let s = 0; s < bc.splinters.length; s++) {
        const sp = bc.splinters[s];
        const ang = -a * (1.35 + s * 0.25) + ph + (s * Math.PI * 2) / bc.splinters.length;
        const rad = 0.34 + (s % 2) * 0.07;
        sp.position.set(
          Math.cos(ang) * rad,
          centerY + Math.sin(time * 2.7 + ph + s * 2.1) * 0.14,
          Math.sin(ang) * rad,
        );
        sp.rotation.set(ang * 0.6, -ang, time * 1.8 + s);
      }
    }
  }

  private animateBossOrnament(
    boss: BossSlotGroup,
    bossIndex: number,
    a: number,
    time: number,
    ph: number,
    obeliskY: number,
    bob: number,
    proximity: number,
    defeated: boolean,
  ): void {
    const orn = boss.ornaments[bossIndex - 1];
    const amp = defeated ? 0.45 : 1.0;

    switch (bossIndex) {
      case 1: {
        // Vanahar: swaying antlers + 3 orbiting verdant leaf-blade shards
        orn.position.y = obeliskY;
        orn.rotation.y = a * 0.48;
        for (let i = 0; i < boss.b1Leaves.length; i++) {
          const lf = boss.b1Leaves[i];
          const ang = -a * 1.35 + ph + (i * Math.PI * 2) / 3;
          const rad = 0.36 + 0.04 * Math.sin(time * 2.1 + ph + i);
          lf.position.set(
            Math.cos(ang) * rad,
            Math.sin(time * 2.4 + ph + i * 2.1) * 0.14 * amp,
            Math.sin(ang) * rad,
          );
          lf.rotation.set(0.45, -ang, Math.sin(time * 2.2 + i) * 0.35);
        }
        break;
      }
      case 2: {
        // Maruhar: predatory mandibles + 4 orbiting ember-sand shards
        orn.position.y = obeliskY;
        orn.rotation.y = a * 0.68;
        for (let i = 0; i < boss.b2Shards.length; i++) {
          const sh = boss.b2Shards[i];
          const ang = a * 1.65 + ph + (i * Math.PI * 0.5);
          const rad = 0.38 + (i % 2) * 0.07;
          sh.position.set(
            Math.cos(ang) * rad,
            -0.06 + Math.sin(time * 3.1 + ph + i * 1.6) * 0.13 * amp,
            Math.sin(ang) * rad,
          );
          sh.rotation.set(0.35, -ang, time * 2.4 * amp + i);
        }
        break;
      }
      case 3: {
        // Kankāl: gothic ward-rib cage + hovering spectral soul-core + tilted outer halo
        orn.position.y = obeliskY;
        orn.rotation.y = a * 0.52;
        boss.b3SoulCore.position.y = 0.06 + Math.sin(time * 2.8 + ph) * 0.045 * amp;
        boss.b3SoulCore.rotation.set(time * 0.9 * amp, -a * 1.7, time * 0.6 * amp);
        boss.b3SoulCore.scale.setScalar(defeated ? 0.85 : 0.98 + 0.10 * Math.sin(time * 3.0 + ph));
        boss.b3Halo.rotation.set(
          0.42 + Math.sin(time * 0.9 + ph) * 0.12 * amp,
          -a * 1.25,
          0.26 * Math.cos(time * 0.8 + ph),
        );
        break;
      }
      case 4: {
        // Guhamāt: fungal-chalice crown + 5 hovering spore-crystals under canopy
        orn.position.y = obeliskY;
        orn.rotation.y = a * 0.44;
        for (let i = 0; i < boss.b4Spores.length; i++) {
          const sp = boss.b4Spores[i];
          const ang = -a * (1.1 + (i % 2) * 0.35) + ph + (i * Math.PI * 2) / 5;
          const rad = 0.25 + (i % 3) * 0.065;
          sp.position.set(
            Math.cos(ang) * rad,
            0.08 + Math.sin(time * 2.5 + ph + i * 1.4) * 0.11 * amp,
            Math.sin(ang) * rad,
          );
          sp.rotation.set(0.25, ang, time * 1.6 * amp);
        }
        break;
      }
      case 5: {
        // Jīmūt: swept storm-wing crests + twin crossed inclined lightning rings
        orn.position.y = obeliskY;
        orn.rotation.y = a * 0.60;
        boss.b5Wings.rotation.x = Math.sin(time * 2.4 + ph) * 0.08 * amp;
        boss.b5RingA.rotation.set(0.68, a * 2.05, 0.34);
        boss.b5RingB.rotation.set(-0.74, -a * 2.35, -0.42);
        break;
      }
      case 6: {
        // Ratan: 3 prism-vane mirror blades + dual orthogonal gilded astrolabe rings
        orn.position.y = obeliskY;
        boss.b6Vanes.rotation.y = a * 0.88;
        boss.b6AstroA.rotation.set(0.45 + Math.sin(time * 0.8 + ph) * 0.18, a * 1.15, 0.18);
        boss.b6AstroB.rotation.set(Math.PI * 0.5 + Math.cos(time * 0.75 + ph) * 0.18, -a * 1.35, 0.55);
        break;
      }
      case 7: {
        // Kuranga: grand lunar-stag antlers + eclipse brow + dark-core eclipse heart
        orn.position.y = obeliskY;
        orn.rotation.y = a * 0.54;
        boss.b7Antlers.rotation.x = Math.sin(time * 1.5 + ph) * 0.06 * amp;
        boss.b7EclipseCore.rotation.set(0.32, -a * 1.65, 0.18);
        boss.b7EclipseCore.scale.setScalar(
          defeated ? 0.88 : 0.98 + 0.08 * Math.sin(time * 3.1 + ph) + proximity * 0.06,
        );
        break;
      }
      case 8: {
        // Cairn: 4 grounded cathedral spires stay anchored on plinth + sovereign dual royal rings & crown float
        orn.position.y = 0;
        boss.b8RingOuter.position.y = obeliskY - 0.12 + bob * 0.3;
        boss.b8RingOuter.scale.setScalar(defeated ? 0.86 : 1.0 + proximity * 0.05);
        boss.b8RingOuter.rotation.set(
          0.36 + Math.sin(time * 0.75 + ph) * 0.10,
          a * 0.95,
          0.16 * Math.cos(time * 0.7 + ph),
        );
        boss.b8RingInner.position.y = obeliskY - 0.12 + bob * 0.3;
        boss.b8RingInner.scale.setScalar(defeated ? 0.78 : 1.0 + proximity * 0.06);
        boss.b8RingInner.rotation.set(
          -0.44 + Math.cos(time * 0.85 + ph) * 0.12,
          -a * 1.32,
          -0.22,
        );
        boss.b8Crown.position.y = obeliskY + (defeated ? 0.36 : 0.43);
        boss.b8Crown.scale.setScalar(defeated ? 0.88 : 1.0);
        boss.b8Crown.rotation.y = -a * 0.82;
        break;
      }
    }
  }

  // ==========================================================================
  // Pooled Slot Assembly Construction
  // ==========================================================================

  private createSlot(index: number): MonumentSlot {
    const a = this.assets;
    const root = new THREE.Group();
    root.name = `monument_slot_${index}`;
    root.visible = false;

    const primaryHdrMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        blending: THREE.NormalBlending,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const primaryCrystalMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    const secondaryHdrMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        blending: THREE.NormalBlending,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const secondaryCrystalMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    const sealShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SEAL_VERT,
        fragmentShader: SEAL_FRAG,
        uniforms: {
          uCoreColor: { value: new THREE.Color(0.04, 0.04, 0.06) },
          uPrimaryColor: { value: new THREE.Color(1, 1, 1) },
          uSecondaryColor: { value: new THREE.Color(1, 1, 1) },
          uDefeatedColor: { value: new THREE.Color(0.7, 0.72, 0.7) },
          uTime: { value: 0 },
          uProximity: { value: 0 },
          uDefeated: { value: 0 },
          uSymmetry: { value: 8 },
          uMaxHdr: { value: ALTAR_MAX_HDR },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );

    const boss = this.buildBossSlotGroup(
      primaryHdrMat,
      primaryCrystalMat,
      secondaryHdrMat,
      secondaryCrystalMat,
      sealShaderMat,
    );
    const pylon = this.buildPylonSlotGroup(
      primaryHdrMat,
      primaryCrystalMat,
      secondaryHdrMat,
      secondaryCrystalMat,
      sealShaderMat,
    );
    const beacon = this.buildBeaconSlotGroup(
      primaryHdrMat,
      primaryCrystalMat,
      secondaryHdrMat,
      secondaryCrystalMat,
      sealShaderMat,
    );

    root.add(boss.root, pylon.root, beacon.root);

    // Silence unused variable lint on `a` (kept readable)
    void a;

    return {
      active: false,
      inRange: false,
      dim: 0,
      kindIdx: 0,
      kind: 'altar1',
      x: 0,
      y: 0,
      z: 0,
      phase: 0,
      animAngle: 0,
      hasAnimated: false,
      monument: {
        key: '',
        kind: 'altar1',
        x: 0,
        y: 0,
        z: 0,
        cx: 0.5,
        cy: 1.0,
        cz: 0.5,
        bossIndex: 1,
      },
      root,
      boss,
      pylon,
      beacon,
      primaryHdrMat,
      primaryCrystalMat,
      secondaryHdrMat,
      secondaryCrystalMat,
      sealShaderMat,
    };
  }

  private buildBossSlotGroup(
    primaryHdrMat: THREE.MeshBasicMaterial,
    primaryCrystalMat: THREE.MeshBasicMaterial,
    secondaryHdrMat: THREE.MeshBasicMaterial,
    secondaryCrystalMat: THREE.MeshBasicMaterial,
    sealShaderMat: THREE.ShaderMaterial,
  ): BossSlotGroup {
    const a = this.assets;
    const defaultTheme = a.bossThemes[0];
    const root = new THREE.Group();
    root.name = 'boss_altar_group';

    // Grounded beveled plinth collar flush at localY = 0
    const plinth = new THREE.Mesh(defaultTheme.plinth, a.sculptedMat);
    root.add(plinth);

    // 4 angled corner rune clasps hugging the plinth
    const clasps: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const clasp = new THREE.Mesh(defaultTheme.clasp, a.sculptedMat);
      clasp.position.set(Math.cos(ang) * 0.34, 0.04, Math.sin(ang) * 0.34);
      clasp.rotation.y = -ang + Math.PI / 2;
      root.add(clasp);
      clasps.push(clasp);
    }

    // Hovering dark-core Boss Seal Ring + custom GLSL resonance disc
    const sealGroup = new THREE.Group();
    sealGroup.name = 'boss_seal_ring';
    sealGroup.position.y = 0.56;

    const sealOuter = new THREE.Mesh(defaultTheme.sealOuter, a.sculptedMat);
    sealOuter.rotation.x = Math.PI / 2;
    sealGroup.add(sealOuter);

    const sealInnerRim = new THREE.Mesh(a.sealInnerRim, primaryHdrMat);
    sealInnerRim.rotation.x = Math.PI / 2;
    sealGroup.add(sealInnerRim);

    const sealDisc = new THREE.Mesh(a.sealDisc, sealShaderMat);
    sealDisc.rotation.x = -Math.PI / 2;
    sealGroup.add(sealDisc);

    const sealSpurs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const spur = new THREE.Mesh(defaultTheme.sealSpur, a.sculptedMat);
      spur.position.set(Math.cos(ang) * 0.46, 0, Math.sin(ang) * 0.46);
      spur.rotation.y = -ang;
      spur.rotation.z = -Math.PI * 0.38;
      sealGroup.add(spur);
      sealSpurs.push(spur);
    }
    root.add(sealGroup);

    // Hovering sculpted vertical obelisk finial
    const obeliskGroup = new THREE.Group();
    obeliskGroup.name = 'boss_obelisk_finial';
    obeliskGroup.position.y = 1.18;

    const obeliskMesh = new THREE.Mesh(defaultTheme.obelisk, a.sculptedMat);
    obeliskGroup.add(obeliskMesh);

    const bandMesh = new THREE.Mesh(defaultTheme.band, a.sculptedMat);
    bandMesh.position.y = -0.16;
    obeliskGroup.add(bandMesh);

    const coreCrystal = new THREE.Mesh(a.coreCrystal, primaryCrystalMat);
    coreCrystal.position.y = 0.04;
    obeliskGroup.add(coreCrystal);

    const capstoneCrystal = new THREE.Mesh(a.capstoneCrystal, secondaryCrystalMat);
    capstoneCrystal.position.y = 0.74;
    obeliskGroup.add(capstoneCrystal);
    root.add(obeliskGroup);

    // Build 8 bespoke boss ornament sub-groups
    const ornaments: THREE.Group[] = [];

    // --- Boss 1: Vanahar (Antler-root horns + root spurs + 3 orbiting leaf blades) ---
    const orn1 = new THREE.Group();
    orn1.name = 'ornament_altar1';
    for (let side = -1; side <= 1; side += 2) {
      const hornPivot = new THREE.Group();
      hornPivot.position.set(side * 0.14, 0.02, 0);
      hornPivot.rotation.y = side < 0 ? Math.PI : 0;
      const mainHorn = new THREE.Mesh(a.b1AntlerMain, a.sculptedMat);
      const tine = new THREE.Mesh(a.b1AntlerTine, a.sculptedMat);
      // Root seated directly onto `b1AntlerMain` spine at u = 0.44: (0.079, 0.303, -0.054)
      tine.position.set(0.078, 0.300, -0.053);
      tine.rotation.z = -0.44;
      hornPivot.add(mainHorn, tine);
      orn1.add(hornPivot);
    }
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const spur = new THREE.Mesh(a.b1RootSpur, a.sculptedMat);
      spur.position.set(Math.cos(ang) * 0.13, -0.34, Math.sin(ang) * 0.13);
      spur.rotation.y = -ang;
      orn1.add(spur);
    }
    const b1Leaves: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const leaf = new THREE.Mesh(a.b1LeafBlade, secondaryCrystalMat);
      orn1.add(leaf);
      b1Leaves.push(leaf);
    }
    ornaments.push(orn1);

    // --- Boss 2: Maruhar (Twin jagged serrated sand-fang mandibles + 4 ember-sand shards) ---
    const orn2 = new THREE.Group();
    orn2.name = 'ornament_altar2';
    for (let side = -1; side <= 1; side += 2) {
      const jawPivot = new THREE.Group();
      jawPivot.position.set(side * 0.24, -0.26, 0);
      jawPivot.rotation.y = side < 0 ? Math.PI : 0;
      const mand = new THREE.Mesh(a.b2Mandible, a.sculptedMat);
      // Seat barbs flush onto `b2Mandible` spine at u = 0.34 (-0.033, 0.256, 0.029) & u = 0.58 (-0.067, 0.434, 0.043)
      const barb1 = new THREE.Mesh(a.b2BarbTooth, a.sculptedMat);
      barb1.position.set(-0.029, 0.256, 0.029);
      barb1.rotation.z = -0.78;
      const barb2 = new THREE.Mesh(a.b2BarbTooth, a.sculptedMat);
      barb2.position.set(-0.064, 0.434, 0.043);
      barb2.rotation.z = -0.70;
      barb2.scale.setScalar(0.84);
      jawPivot.add(mand, barb1, barb2);
      orn2.add(jawPivot);
    }
    const fangCrest = new THREE.Mesh(a.b2FangCrest, primaryCrystalMat);
    fangCrest.position.y = 0.39;
    fangCrest.rotation.y = Math.PI / 4;
    orn2.add(fangCrest);
    const b2Shards: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const sh = new THREE.Mesh(a.smallShard, i % 2 === 0 ? primaryCrystalMat : secondaryCrystalMat);
      orn2.add(sh);
      b2Shards.push(sh);
    }
    ornaments.push(orn2);

    // --- Boss 3: Kankāl (4 gothic arched ward-ribs bell-lantern cage + spectral soul-core + rune halo) ---
    const orn3 = new THREE.Group();
    orn3.name = 'ornament_altar3';
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const ribPivot = new THREE.Group();
      ribPivot.rotation.y = ang;
      const rib = new THREE.Mesh(a.b3WardRib, a.sculptedMat);
      rib.position.set(0.24, -0.34, 0);
      ribPivot.add(rib);
      orn3.add(ribPivot);
    }
    const b3SoulCore = new THREE.Mesh(a.b3SoulCore, primaryCrystalMat);
    b3SoulCore.position.y = 0.06;
    orn3.add(b3SoulCore);

    const b3Halo = new THREE.Group();
    b3Halo.position.y = 0.16;
    const haloRing = new THREE.Mesh(a.b3HaloRing, secondaryHdrMat);
    b3Halo.add(haloRing);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const pip = new THREE.Mesh(a.b3HaloPip, a.sculptedMat);
      pip.position.set(Math.cos(ang) * 0.42, Math.sin(ang) * 0.42, 0);
      b3Halo.add(pip);
    }
    orn3.add(b3Halo);
    ornaments.push(orn3);

    // --- Boss 4: Guhamāt (Flared fungal-chalice crown canopy + 3 mycelial tendrils + 5 spore crystals) ---
    const orn4 = new THREE.Group();
    orn4.name = 'ornament_altar4';
    const canopy = new THREE.Mesh(a.b4CanopyCap, a.sculptedMat);
    canopy.position.y = 0.40;
    orn4.add(canopy);
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const tPivot = new THREE.Group();
      tPivot.rotation.y = ang;
      const tendril = new THREE.Mesh(a.b4Tendril, a.sculptedMat);
      tendril.position.set(0.15, -0.36, 0);
      tPivot.add(tendril);
      orn4.add(tPivot);
    }
    const b4Spores: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(a.b4SporeCrystal, i % 2 === 0 ? primaryCrystalMat : secondaryCrystalMat);
      orn4.add(sp);
      b4Spores.push(sp);
    }
    ornaments.push(orn4);

    // --- Boss 5: Jīmūt (Swept twin storm-wing crest blades + twin crossed inclined lightning rings) ---
    const orn5 = new THREE.Group();
    orn5.name = 'ornament_altar5';
    const b5Wings = new THREE.Group();
    for (let side = -1; side <= 1; side += 2) {
      const wPivot = new THREE.Group();
      wPivot.position.set(side * 0.16, 0.36, 0);
      wPivot.rotation.y = side < 0 ? Math.PI : 0;
      const upper = new THREE.Mesh(a.b5WingUpper, a.sculptedMat);
      upper.position.set(0.16, 0.14, 0);
      upper.rotation.set(0.18, 0.28, -0.68);
      const lower = new THREE.Mesh(a.b5WingLower, a.sculptedMat);
      lower.position.set(0.12, -0.06, -0.02);
      lower.rotation.set(-0.12, 0.22, -0.45);
      const wHorn = new THREE.Mesh(a.b5WingHorn, a.sculptedMat);
      wHorn.position.set(0.04, 0.05, 0.015);
      wHorn.rotation.z = -0.18;
      wPivot.add(upper, lower, wHorn);
      b5Wings.add(wPivot);
    }
    orn5.add(b5Wings);
    const b5RingA = new THREE.Mesh(a.b5BoltRingA, primaryHdrMat);
    const b5RingB = new THREE.Mesh(a.b5BoltRingB, secondaryHdrMat);
    orn5.add(b5RingA, b5RingB);
    ornaments.push(orn5);

    // --- Boss 6: Ratan (3 floating angled prism-vane mirror blades + dual orthogonal astrolabe rings) ---
    const orn6 = new THREE.Group();
    orn6.name = 'ornament_altar6';
    const b6Vanes = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const vPivot = new THREE.Group();
      vPivot.rotation.y = ang;
      const vane = new THREE.Mesh(a.b6MirrorVane, a.sculptedMat);
      // Positioned cleanly outboard of both astrolabe rings (min r ~ 0.445 > outer ring 0.428)
      vane.position.set(0, 0.22, 0.47);
      vane.rotation.x = -0.06;
      vPivot.add(vane);
      b6Vanes.add(vPivot);
    }
    orn6.add(b6Vanes);

    const b6AstroA = new THREE.Group();
    b6AstroA.add(
      new THREE.Mesh(a.b6AstroOuter, a.sculptedMat),
      new THREE.Mesh(a.b6AstroRim, primaryHdrMat),
    );
    const b6AstroB = new THREE.Group();
    const b6AstroInnerRim = new THREE.Mesh(a.b6AstroRim, secondaryHdrMat);
    b6AstroInnerRim.scale.setScalar(0.76);
    b6AstroB.add(
      new THREE.Mesh(a.b6AstroInner, a.sculptedMat),
      b6AstroInnerRim,
    );
    orn6.add(b6AstroA, b6AstroB);
    ornaments.push(orn6);

    // --- Boss 7: Kuranga (Grand twin swept lunar-stag antlers + crescent brow + eclipse heart) ---
    const orn7 = new THREE.Group();
    orn7.name = 'ornament_altar7';
    const b7Antlers = new THREE.Group();
    for (let side = -1; side <= 1; side += 2) {
      const aPivot = new THREE.Group();
      aPivot.position.set(side * 0.14, 0.08, 0);
      aPivot.rotation.y = side < 0 ? Math.PI : 0;
      const beam = new THREE.Mesh(a.b7StagBeam, a.sculptedMat);
      // Seat tines directly onto `b7StagBeam` curve at u = 0.34 (0.070, 0.263, -0.044) & u = 0.56 (0.137, 0.438, -0.064)
      const tine1 = new THREE.Mesh(a.b7StagTine, a.sculptedMat);
      tine1.position.set(0.069, 0.260, -0.044);
      tine1.rotation.z = -0.52;
      const tine2 = new THREE.Mesh(a.b7StagTine, a.sculptedMat);
      tine2.position.set(0.137, 0.438, -0.064);
      tine2.rotation.z = -0.58;
      tine2.scale.setScalar(0.78);
      aPivot.add(beam, tine1, tine2);
      b7Antlers.add(aPivot);
    }
    const brow = new THREE.Mesh(a.b7CrescentBrow, a.sculptedMat);
    brow.position.set(0, -0.06, 0.14);
    brow.rotation.z = -Math.PI * 0.08;
    b7Antlers.add(brow);
    orn7.add(b7Antlers);

    const b7EclipseCore = new THREE.Group();
    b7EclipseCore.position.y = 0.06;
    b7EclipseCore.add(
      new THREE.Mesh(a.b7EclipseOrb, a.sculptedMat),
      new THREE.Mesh(a.b7EclipseRim, primaryHdrMat),
    );
    orn7.add(b7EclipseCore);
    ornaments.push(orn7);

    // --- Boss 8: Cairn (4 royal sunburst cathedral spires + imperial crown + dual nested royal seal rings) ---
    const orn8 = new THREE.Group();
    orn8.name = 'ornament_altar8';
    for (let i = 0; i < 4; i++) {
      // Corner-mounted buttress spires canted outward so they frame cleanly outside `sealGroup` (r = 0.46)
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const spire = new THREE.Mesh(a.b8CathedralSpire, a.sculptedMat);
      spire.position.set(Math.cos(ang) * 0.52, 0.04, Math.sin(ang) * 0.52);
      spire.rotation.y = -ang;
      spire.rotation.z = -0.15;
      orn8.add(spire);
    }
    const b8Crown = new THREE.Mesh(a.b8SunCrown, a.sculptedMat);
    b8Crown.position.y = 1.61;
    orn8.add(b8Crown);

    const b8RingOuter = new THREE.Mesh(a.b8RoyalRingOuter, a.sculptedMat);
    b8RingOuter.position.y = 1.06;
    const b8RingInner = new THREE.Mesh(a.b8RoyalRingInner, secondaryHdrMat);
    b8RingInner.position.y = 1.06;
    orn8.add(b8RingOuter, b8RingInner);
    ornaments.push(orn8);

    for (let k = 0; k < ornaments.length; k++) {
      ornaments[k].visible = k === 0;
      root.add(ornaments[k]);
    }

    return {
      root,
      plinth,
      clasps,
      sealGroup,
      sealOuter,
      sealInnerRim,
      sealSpurs,
      sealDisc,
      obeliskGroup,
      obeliskMesh,
      bandMesh,
      coreCrystal,
      capstoneCrystal,
      ornaments,
      b1Leaves,
      b2Shards,
      b3SoulCore,
      b3Halo,
      b4Spores,
      b5RingA,
      b5RingB,
      b5Wings,
      b6Vanes,
      b6AstroA,
      b6AstroB,
      b7Antlers,
      b7EclipseCore,
      b8RingOuter,
      b8RingInner,
      b8Crown,
    };
  }

  private buildPylonSlotGroup(
    primaryHdrMat: THREE.MeshBasicMaterial,
    primaryCrystalMat: THREE.MeshBasicMaterial,
    secondaryHdrMat: THREE.MeshBasicMaterial,
    secondaryCrystalMat: THREE.MeshBasicMaterial,
    sealShaderMat: THREE.ShaderMaterial,
  ): PylonSlotGroup {
    const a = this.assets;
    const root = new THREE.Group();
    root.name = 'waystone_pylon_group';
    root.visible = false;

    // Grounded octagonal gilded-stone collar sized cleanly inside 10/16 pylon block (half-width 0.3125)
    const collar = new THREE.Mesh(a.pylonCollar, a.sculptedMat);
    root.add(collar);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const anchor = new THREE.Mesh(a.pylonAnchor, a.sculptedMat);
      anchor.position.set(Math.cos(ang) * 0.22, 0.03, Math.sin(ang) * 0.22);
      anchor.rotation.y = -ang + Math.PI / 2;
      root.add(anchor);
    }

    // Subtle hearth-gold resonance halo disc above collar
    const haloDisc = new THREE.Mesh(a.sealDisc, sealShaderMat);
    haloDisc.rotation.x = -Math.PI / 2;
    haloDisc.scale.setScalar(0.76);
    haloDisc.position.y = 0.34;
    root.add(haloDisc);

    // Floating beveled hexagonal compass-prism + 4 sculpted cardinal compass-point fins + warm hearth-gold core
    const prismGroup = new THREE.Group();
    prismGroup.name = 'waystone_compass_prism';
    prismGroup.position.y = 0.88;

    const prismMesh = new THREE.Mesh(a.pylonPrism, a.sculptedMat);
    const bandMesh = new THREE.Mesh(a.pylonBand, a.sculptedMat);
    prismGroup.add(prismMesh, bandMesh);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const finPivot = new THREE.Group();
      finPivot.rotation.y = ang;
      const fin = new THREE.Mesh(a.pylonCompassFin, a.sculptedMat);
      fin.position.set(0, 0, 0.165);
      fin.rotation.x = Math.PI / 2;
      finPivot.add(fin);
      prismGroup.add(finPivot);
    }

    const coreCrystal = new THREE.Mesh(a.pylonCore, primaryCrystalMat);
    prismGroup.add(coreCrystal);

    const capstone = new THREE.Mesh(a.pylonCapstone, secondaryCrystalMat);
    capstone.position.y = 0.46;
    prismGroup.add(capstone);
    root.add(prismGroup);

    // Orbiting gilded orientation ring with 4 raised cardinal needle pips & inner warm-gold trim
    const orientRingGroup = new THREE.Group();
    orientRingGroup.name = 'waystone_orientation_ring';
    orientRingGroup.position.y = 0.86;

    const orientRing = new THREE.Mesh(a.pylonOrientRing, a.sculptedMat);
    orientRing.rotation.x = Math.PI / 2;
    const orientRim = new THREE.Mesh(a.pylonOrientRim, primaryHdrMat);
    orientRim.rotation.x = Math.PI / 2;
    orientRingGroup.add(orientRing, orientRim);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const pip = new THREE.Mesh(a.pylonNeedlePip, secondaryHdrMat);
      pip.position.set(Math.cos(ang) * 0.39, 0, Math.sin(ang) * 0.39);
      pip.rotation.y = -ang;
      pip.rotation.z = -Math.PI / 2;
      orientRingGroup.add(pip);
    }
    root.add(orientRingGroup);

    return {
      root,
      prismGroup,
      orientRingGroup,
      coreCrystal,
      capstone,
      haloDisc,
    };
  }

  private buildBeaconSlotGroup(
    primaryHdrMat: THREE.MeshBasicMaterial,
    primaryCrystalMat: THREE.MeshBasicMaterial,
    secondaryHdrMat: THREE.MeshBasicMaterial,
    secondaryCrystalMat: THREE.MeshBasicMaterial,
    sealShaderMat: THREE.ShaderMaterial,
  ): BeaconSlotGroup {
    const a = this.assets;
    const root = new THREE.Group();
    root.name = 'cleft_moon_beacon_group';
    root.visible = false;

    // Grounded deepstone-obsidian collar sized cleanly inside 10/16 obelisk block (half-width 0.3125)
    const collar = new THREE.Mesh(a.beaconCollar, a.sculptedMat);
    root.add(collar);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const cleat = new THREE.Mesh(a.beaconCleat, a.sculptedMat);
      cleat.position.set(Math.cos(ang) * 0.22, 0.03, Math.sin(ang) * 0.22);
      cleat.rotation.y = -ang + Math.PI / 2;
      root.add(cleat);
    }

    // Sleek dark-core rift rune halo disc bridging the grounded collar and hovering fractured moon (HDR <= 1.75)
    const haloGroup = new THREE.Group();
    haloGroup.name = 'cleft_moon_rift_halo';
    haloGroup.position.y = 0.36;
    const haloRing = new THREE.Mesh(a.beaconHaloRing, a.sculptedMat);
    haloRing.rotation.x = Math.PI / 2;
    const haloDisc = new THREE.Mesh(a.sealDisc, sealShaderMat);
    haloDisc.rotation.x = -Math.PI / 2;
    haloDisc.scale.setScalar(0.76);
    haloGroup.add(haloRing, haloDisc);
    root.add(haloGroup);

    // Hovering fractured crimson-violet crescent moon shard cradling a rift-seam crystal in the cleft
    const crescentGroup = new THREE.Group();
    crescentGroup.name = 'cleft_moon_crescent';
    crescentGroup.position.y = 1.04;

    // True C-shaped fractured crescent: upper horn sweeps up-left, lower horn rotated around X by PI sweeps down-left
    const upperHalf = new THREE.Group();
    upperHalf.position.set(0.14, 0.062, 0);
    const upperHorn = new THREE.Mesh(a.beaconCrescentUpper, a.sculptedMat);
    const upperTrim = new THREE.Mesh(a.beaconCrescentUpper, primaryHdrMat);
    upperTrim.scale.set(0.80, 0.94, 0.68);
    upperTrim.position.set(-0.022, 0.012, 0);
    upperHalf.add(upperHorn, upperTrim);

    const lowerHalf = new THREE.Group();
    lowerHalf.position.set(0.14, -0.062, 0);
    const lowerHorn = new THREE.Mesh(a.beaconCrescentLower, a.sculptedMat);
    lowerHorn.rotation.x = Math.PI;
    const lowerTrim = new THREE.Mesh(a.beaconCrescentLower, secondaryHdrMat);
    lowerTrim.rotation.x = Math.PI;
    lowerTrim.scale.set(0.80, 0.94, 0.68);
    lowerTrim.position.set(-0.022, -0.012, 0);
    lowerHalf.add(lowerHorn, lowerTrim);

    const cleftFrame = new THREE.Mesh(a.beaconCleftFrame, a.sculptedMat);
    cleftFrame.position.set(0.05, 0, 0);
    cleftFrame.rotation.z = -0.35;
    const cleftCrystal = new THREE.Mesh(a.beaconCleftCrystal, primaryCrystalMat);
    cleftCrystal.position.set(0.05, 0, 0);
    cleftCrystal.rotation.z = -0.35;

    crescentGroup.add(upperHalf, lowerHalf, cleftFrame, cleftCrystal);
    root.add(crescentGroup);

    // Dual counter-rotating oblique dark-core eclipse bands with clamped crimson-violet inner rims
    const bandA = new THREE.Group();
    bandA.name = 'cleft_moon_band_a';
    bandA.position.y = 1.04;
    bandA.add(
      new THREE.Mesh(a.beaconBandOuter, a.sculptedMat),
      new THREE.Mesh(a.beaconBandOuterRim, primaryHdrMat),
    );
    root.add(bandA);

    const bandB = new THREE.Group();
    bandB.name = 'cleft_moon_band_b';
    bandB.position.y = 1.04;
    bandB.add(
      new THREE.Mesh(a.beaconBandInner, a.sculptedMat),
      new THREE.Mesh(a.beaconBandInnerRim, secondaryHdrMat),
    );
    root.add(bandB);

    // 3 tiny orbiting fracture splinters
    const splinters: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(a.smallShard, i === 0 ? primaryCrystalMat : secondaryCrystalMat);
      sp.scale.setScalar(0.75);
      root.add(sp);
      splinters.push(sp);
    }

    return {
      root,
      haloGroup,
      haloDisc,
      crescentGroup,
      upperHalf,
      lowerHalf,
      cleftCrystal,
      bandA,
      bandB,
      splinters,
    };
  }

  // ==========================================================================
  // Shared Asset Factory (100% Lofted / Curved / Baked, Zero Raw Cube Primitives)
  // ==========================================================================

  private buildAssets(): AltarAssets {
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const tg = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const tm = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const sculptedMat = tm(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    const sealInnerRim = tg(new THREE.TorusGeometry(0.40, 0.011, 5, 24));
    const sealDisc = tg(new THREE.PlaneGeometry(0.84, 0.84, 3, 3));
    const coreCrystal = tg(buildCrystalGeo(0.125, 0.21, 6));
    const capstoneCrystal = tg(buildCrystalGeo(0.068, 0.13, 4));
    const smallShard = tg(buildCrystalGeo(0.038, 0.095, 4));

    // Per-boss palette-baked shared foundation & distinct obelisk profiles
    const bossThemes: BossThemeGeos[] = [];
    for (let i = 0; i < BOSS_ALTAR_KEYS.length; i++) {
      const theme = MONUMENT_THEMES[BOSS_ALTAR_KEYS[i]];
      const plinth = tg(buildPlinthCollarGeo(0.40, 0.14, 8, theme.stoneBase, theme.stoneRim));
      const clasp = tg(
        clampGeoVertexColors(
          buildCurvedHornGeo(0.32, 0.048, 0.0, -0.025, -0.10, 5, 5, theme.metalBase, theme.metalRim),
          1.25,
        ),
      );
      const sealOuter = tg(
        buildSculptedTorusGeo(0.46, 0.026, 6, 16, Math.PI * 2, theme.metalBase, theme.metalRim, 0.44),
      );
      const sealSpur = tg(
        clampGeoVertexColors(
          buildCurvedHornGeo(0.15, 0.026, 0.04, -0.01, 0.01, 4, 4, theme.metalBase, theme.metalRim),
          1.25,
        ),
      );
      const obelisk = tg(buildBossObeliskGeo(theme.bossIndex, theme));
      const band = tg(
        clampGeoVertexColors(
          buildLoftedArmorGeo(
            [
              { y: -0.06, rx: 0.148, rz: 0.148, sideFlare: 0.16 },
              { y: 0.0, rx: 0.175, rz: 0.175, sideFlare: 0.22, frontCrest: 0.028, backCrest: 0.028 },
              { y: 0.06, rx: 0.148, rz: 0.148, sideFlare: 0.16 },
            ],
            6,
            theme.metalBase,
            theme.metalRim,
            { aoStrength: 0.18, metallicSpec: 0.46 },
          ),
          1.25,
        ),
      );
      bossThemes.push({ plinth, clasp, sealOuter, sealSpur, obelisk, band });
    }

    // ---- Bespoke Boss 1..8 Ornament Geometries ----
    const t1 = MONUMENT_THEMES.altar1;
    const b1AntlerMain = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.68, 0.048, 0.24, 0.02, -0.06, 7, 5, t1.stoneBase, t1.metalRim),
        1.25,
      ),
    );
    const b1AntlerTine = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.28, 0.026, 0.11, 0.01, 0.04, 5, 4, t1.metalBase, t1.metalRim),
        1.25,
      ),
    );
    const b1RootSpur = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.26, 0.036, 0.09, -0.06, 0.02, 5, 4, t1.stoneBase, t1.stoneRim),
        1.25,
      ),
    );
    const b1LeafBlade = tg(buildLeafBladeGeo(0.068, 0.22));

    const t2 = MONUMENT_THEMES.altar2;
    const b2Mandible = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.76, 0.058, -0.14, -0.02, 0.04, 7, 5, t2.stoneBase, t2.metalRim),
        1.25,
      ),
    );
    const b2BarbTooth = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.14, 0.024, -0.05, 0.0, 0.01, 4, 4, t2.metalBase, t2.metalRim),
        1.25,
      ),
    );
    const b2FangCrest = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.075, rx: 0.088, rz: 0.082, sideFlare: 0.14 },
            { y: -0.005, rx: 0.128, rz: 0.118, sideFlare: 0.24, frontCrest: 0.036, backCrest: 0.036 },
            { y: 0.06, rx: 0.104, rz: 0.096, sideFlare: 0.20, frontCrest: 0.026, backCrest: 0.026 },
            { y: 0.105, rx: 0.068, rz: 0.062, sideFlare: 0.10 },
          ],
          4,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.08, metallicSpec: 0.24 },
        ),
        1.0,
      ),
    );

    const t3 = MONUMENT_THEMES.altar3;
    const b3WardRib = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.84, 0.040, -0.22, -0.04, 0.0, 7, 5, t3.metalBase, t3.metalRim),
        1.25,
      ),
    );
    const b3SoulCore = tg(
      clampGeoVertexColors(
        bakeSculptedGeo(new THREE.IcosahedronGeometry(0.145, 1), CRYSTAL_SHADE_BASE, CRYSTAL_SHADE_RIM, {
          aoStrength: 0.10,
          metallicSpec: 0.25,
        }),
        1.0,
      ),
    );
    const b3HaloRing = tg(new THREE.TorusGeometry(0.42, 0.012, 5, 20));
    const b3HaloPip = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.05, rx: 0.012, rz: 0.012 },
            { y: 0.0, rx: 0.042, rz: 0.042, sideFlare: 0.2 },
            { y: 0.05, rx: 0.012, rz: 0.012 },
          ],
          4,
          t3.metalBase,
          t3.metalRim,
        ),
        1.25,
      ),
    );

    const t4 = MONUMENT_THEMES.altar4;
    const b4CanopyCap = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.08, rx: 0.14, rz: 0.14 },
            { y: 0.0, rx: 0.36, rz: 0.36, sideFlare: 0.16, frontCrest: 0.03, backCrest: 0.03 },
            { y: 0.10, rx: 0.39, rz: 0.39, sideFlare: 0.14 },
            { y: 0.20, rx: 0.24, rz: 0.24, sideFlare: 0.10 },
            { y: 0.28, rx: 0.04, rz: 0.04 },
          ],
          10,
          t4.stoneBase,
          t4.metalRim,
          { aoStrength: 0.24, metallicSpec: 0.30 },
        ),
        1.25,
      ),
    );
    const b4Tendril = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.64, 0.034, 0.16, -0.02, 0.18, 7, 5, t4.metalBase, t4.metalRim),
        1.25,
      ),
    );
    const b4SporeCrystal = tg(buildCrystalGeo(0.046, 0.095, 6));

    const t5 = MONUMENT_THEMES.altar5;
    const b5WingUpper = tg(
      clampGeoVertexColors(
        buildCurvedPlateGeo(0.24, 0.56, 0.06, 0.028, t5.metalBase, t5.metalRim, {
          taperBot: 0.26,
          flareOut: 0.18,
          notchBot: 0.10,
        }),
        1.25,
      ),
    );
    const b5WingLower = tg(
      clampGeoVertexColors(
        buildCurvedPlateGeo(0.18, 0.42, 0.05, 0.024, t5.stoneBase, t5.metalRim, {
          taperBot: 0.22,
          flareOut: 0.14,
          notchBot: 0.08,
        }),
        1.25,
      ),
    );
    const b5WingHorn = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.32, 0.028, 0.20, -0.01, -0.03, 6, 4, t5.metalBase, t5.metalRim),
        1.25,
      ),
    );
    const b5BoltRingA = tg(new THREE.TorusGeometry(0.38, 0.012, 5, 18));
    const b5BoltRingB = tg(new THREE.TorusGeometry(0.32, 0.011, 5, 16));

    const t6 = MONUMENT_THEMES.altar6;
    const b6MirrorVane = tg(
      clampGeoVertexColors(
        buildCurvedPlateGeo(0.15, 0.46, 0.042, 0.022, t6.stoneBase, t6.metalRim, {
          taperBot: 0.48,
          flareOut: 0.08,
          notchBot: 0.06,
        }),
        1.25,
      ),
    );
    const b6AstroOuter = tg(
      buildSculptedTorusGeo(0.41, 0.018, 6, 16, Math.PI * 2, t6.metalBase, t6.metalRim, 0.48),
    );
    const b6AstroInner = tg(
      buildSculptedTorusGeo(0.32, 0.016, 6, 14, Math.PI * 2, t6.stoneBase, t6.stoneRim, 0.46),
    );
    const b6AstroRim = tg(new THREE.TorusGeometry(0.38, 0.009, 5, 20));

    const t7 = MONUMENT_THEMES.altar7;
    const b7StagBeam = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.76, 0.046, 0.30, 0.04, -0.06, 7, 5, t7.metalBase, t7.metalRim),
        1.25,
      ),
    );
    const b7StagTine = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.28, 0.024, 0.08, 0.02, 0.04, 5, 4, t7.metalBase, t7.metalRim),
        1.25,
      ),
    );
    const b7CrescentBrow = tg(
      buildSculptedTorusGeo(0.24, 0.024, 6, 14, Math.PI * 1.15, t7.stoneBase, t7.metalRim, 0.44),
    );
    const b7EclipseOrb = tg(
      clampGeoVertexColors(
        bakeSculptedGeo(new THREE.IcosahedronGeometry(0.135, 1), t7.coreDark, t7.stoneRim, {
          aoStrength: 0.36,
          rimPower: 1.5,
          rimStrength: 0.60,
          metallicSpec: 0.28,
        }),
        1.25,
      ),
    );
    const b7EclipseRim = tg(new THREE.TorusGeometry(0.165, 0.012, 5, 20));

    const t8 = MONUMENT_THEMES.altar8;
    const b8CathedralSpire = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.0, rx: 0.072, rz: 0.072, sideFlare: 0.14 },
            { y: 0.26, rx: 0.060, rz: 0.060, sideFlare: 0.12 },
            { y: 0.56, rx: 0.044, rz: 0.044, sideFlare: 0.16 },
            { y: 0.88, rx: 0.008, rz: 0.008 },
          ],
          6,
          t8.stoneBase,
          t8.metalRim,
          { aoStrength: 0.22, metallicSpec: 0.44 },
        ),
        1.25,
      ),
    );
    const b8SunCrown = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.05, rx: 0.115, rz: 0.115, sideFlare: 0.14 },
            { y: 0.01, rx: 0.185, rz: 0.185, sideFlare: 0.26, frontCrest: 0.036, backCrest: 0.036 },
            { y: 0.10, rx: 0.155, rz: 0.155, sideFlare: 0.24, frontCrest: 0.030, backCrest: 0.030 },
            { y: 0.13, rx: 0.105, rz: 0.105, sideFlare: 0.12 },
            { y: 0.07, rx: 0.082, rz: 0.082 },
          ],
          8,
          t8.metalBase,
          t8.metalRim,
          { aoStrength: 0.18, metallicSpec: 0.52 },
        ),
        1.25,
      ),
    );
    const b8RoyalRingOuter = tg(
      buildSculptedTorusGeo(0.48, 0.022, 6, 16, Math.PI * 2, t8.metalBase, t8.metalRim, 0.50),
    );
    const b8RoyalRingInner = tg(new THREE.TorusGeometry(0.36, 0.012, 5, 20));

    // ---- Waystone Pylon (`town_pylon`) Geometries ----
    const tp = MONUMENT_THEMES.town_pylon;
    const pylonCollar = tg(buildPlinthCollarGeo(0.255, 0.11, 8, tp.stoneBase, tp.metalRim));
    const pylonAnchor = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.24, 0.034, 0.0, -0.015, -0.065, 5, 4, tp.metalBase, tp.metalRim),
        1.25,
      ),
    );
    const pylonPrism = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.36, rx: 0.01, rz: 0.01 },
            { y: -0.20, rx: 0.145, rz: 0.145, sideFlare: 0.18 },
            { y: -0.06, rx: 0.075, rz: 0.075, sideFlare: 0.08 },
            { y: 0.06, rx: 0.075, rz: 0.075, sideFlare: 0.08 },
            { y: 0.20, rx: 0.14, rz: 0.14, sideFlare: 0.18, frontCrest: 0.024, backCrest: 0.024 },
            { y: 0.36, rx: 0.01, rz: 0.01 },
          ],
          6,
          tp.stoneBase,
          tp.stoneRim,
          { aoStrength: 0.20, metallicSpec: 0.38 },
        ),
        1.25,
      ),
    );
    const pylonBand = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.025, rx: 0.155, rz: 0.155, sideFlare: 0.14 },
            { y: 0.0, rx: 0.172, rz: 0.172, sideFlare: 0.18 },
            { y: 0.025, rx: 0.155, rz: 0.155, sideFlare: 0.14 },
          ],
          6,
          tp.metalBase,
          tp.metalRim,
          { capTop: false, capBottom: false, aoStrength: 0.16, metallicSpec: 0.48 },
        ),
        1.25,
      ),
    );
    const pylonCompassFin = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.0, rx: 0.034, rz: 0.044 },
            { y: 0.08, rx: 0.026, rz: 0.062, sideFlare: 0.18 },
            { y: 0.18, rx: 0.005, rz: 0.008 },
          ],
          4,
          tp.metalBase,
          tp.metalRim,
          { aoStrength: 0.16, metallicSpec: 0.48 },
        ),
        1.25,
      ),
    );
    const pylonOrientRing = tg(
      buildSculptedTorusGeo(0.39, 0.020, 6, 16, Math.PI * 2, tp.metalBase, tp.metalRim, 0.50),
    );
    const pylonOrientRim = tg(new THREE.TorusGeometry(0.345, 0.009, 5, 24));
    const pylonNeedlePip = tg(buildCrystalGeo(0.026, 0.072, 4));
    const pylonCore = tg(buildCrystalGeo(0.132, 0.19, 6));
    const pylonCapstone = tg(buildCrystalGeo(0.058, 0.11, 4));

    // ---- Cleft-Moon Obelisk (`seam_beacon`) Geometries ----
    const sb = MONUMENT_THEMES.seam_beacon;
    const beaconCollar = tg(buildPlinthCollarGeo(0.255, 0.12, 8, sb.stoneBase, sb.stoneRim));
    const beaconCleat = tg(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.24, 0.036, 0.0, -0.02, -0.07, 5, 4, sb.stoneBase, sb.metalRim),
        1.25,
      ),
    );
    const beaconHaloRing = tg(
      buildSculptedTorusGeo(0.32, 0.015, 6, 18, Math.PI * 2, sb.metalBase, sb.metalRim, 0.52),
    );
    const beaconCrescentUpper = tg(
      clampGeoVertexColors(
        bakeSculptedGeo(
          buildCurvedHornGeo(0.44, 0.098, -0.34, -0.04, 0.0, 8, 6, sb.metalBase, sb.metalRim),
          sb.metalBase,
          sb.metalRim,
          { aoStrength: 0.18, rimPower: 1.45, rimStrength: 0.72, metallicSpec: 0.54 },
        ),
        1.25,
      ),
    );
    const beaconCrescentLower = tg(
      clampGeoVertexColors(
        bakeSculptedGeo(
          buildCurvedHornGeo(0.44, 0.098, -0.34, -0.04, 0.0, 8, 6, sb.metalBase, sb.metalRim),
          sb.metalBase,
          sb.metalRim,
          { aoStrength: 0.18, rimPower: 1.45, rimStrength: 0.72, metallicSpec: 0.54 },
        ),
        1.25,
      ),
    );
    const beaconCleftFrame = tg(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.15, rx: 0.01, rz: 0.01 },
            { y: 0.0, rx: 0.075, rz: 0.055, sideFlare: 0.18 },
            { y: 0.15, rx: 0.01, rz: 0.01 },
          ],
          4,
          sb.stoneBase,
          sb.metalRim,
          { aoStrength: 0.24, metallicSpec: 0.42 },
        ),
        1.25,
      ),
    );
    const beaconCleftCrystal = tg(buildCrystalGeo(0.082, 0.19, 4));
    const beaconBandOuter = tg(
      buildSculptedTorusGeo(0.49, 0.019, 6, 18, Math.PI * 2, sb.stoneBase, sb.metalRim, 0.48),
    );
    const beaconBandOuterRim = tg(new THREE.TorusGeometry(0.455, 0.009, 5, 24));
    const beaconBandInner = tg(
      buildSculptedTorusGeo(0.41, 0.016, 6, 16, Math.PI * 2, sb.metalBase, sb.stoneRim, 0.46),
    );
    const beaconBandInnerRim = tg(new THREE.TorusGeometry(0.378, 0.0085, 5, 22));

    return {
      geos,
      mats,
      sculptedMat,
      sealInnerRim,
      sealDisc,
      coreCrystal,
      capstoneCrystal,
      smallShard,
      bossThemes,
      b1AntlerMain,
      b1AntlerTine,
      b1RootSpur,
      b1LeafBlade,
      b2Mandible,
      b2BarbTooth,
      b2FangCrest,
      b3WardRib,
      b3SoulCore,
      b3HaloRing,
      b3HaloPip,
      b4CanopyCap,
      b4Tendril,
      b4SporeCrystal,
      b5WingUpper,
      b5WingLower,
      b5WingHorn,
      b5BoltRingA,
      b5BoltRingB,
      b6MirrorVane,
      b6AstroOuter,
      b6AstroInner,
      b6AstroRim,
      b7StagBeam,
      b7StagTine,
      b7CrescentBrow,
      b7EclipseOrb,
      b7EclipseRim,
      b8CathedralSpire,
      b8SunCrown,
      b8RoyalRingOuter,
      b8RoyalRingInner,
      pylonCollar,
      pylonAnchor,
      pylonPrism,
      pylonBand,
      pylonCompassFin,
      pylonOrientRing,
      pylonOrientRim,
      pylonNeedlePip,
      pylonCore,
      pylonCapstone,
      beaconCollar,
      beaconCleat,
      beaconHaloRing,
      beaconCrescentUpper,
      beaconCrescentLower,
      beaconCleftFrame,
      beaconCleftCrystal,
      beaconBandOuter,
      beaconBandOuterRim,
      beaconBandInner,
      beaconBandInnerRim,
    };
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.assets.mats.push(m);
    return m;
  }
}
