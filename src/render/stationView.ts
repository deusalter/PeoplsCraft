// Sculpted 3D Crafting Stations & Hearth Sanctuaries Overlay Renderer (`StationView`):
// Renders bespoke, multi-part, animated sculpted 3D toppers perched cleanly on top of placed
// crafting stations and hearth sanctuaries across all dimensions with:
//   - Zero raw cube primitives (100% lofted, lathe-turned, curved-tube & faceted sculpted geometry)
//   - Strictly NormalBlending on every material (zero additive whiteout)
//   - Strict HDR ceiling <= 1.8 (`STATION_MAX_HDR`) even at peak proximity flourish
//   - Proximity-reactive flourish when the player approaches within 6 blocks (`STATION_PROXIMITY_RADIUS`)
//   - Throttled zero-allocation chunk scanning, distance culling, per-kind pooling, & idempotent dispose()
//
// Station archetypes & covered blocks from `src/data/blocks.ts` (17 real station blocks):
//   1. Workbench / Artisan Table (`workbench`, `bench2`, `bench3`, `bench4`, `bench5`, `sealed_bench`):
//      chamfered timber top, angled iron woodworking vise, brass calipers, rolled blueprint scroll,
//      and floating tier-tinted glowing drafting crystal + brass compass ring.
//   2. Anvil / Forged Tempering Anvil (`anvil`):
//      classic horned steel blacksmith anvil (`LatheGeometry` foot/waist + beveled face + curved horn),
//      glowing red-hot forged blade resting across the face, cross-peen hammer & tongs, rising forge sparks.
//   3. Furnace / Smelter (`furnace`, `furnace_lit`):
//      domed stone-and-iron crucible hood, arched fire-grate mouth with pulsing warm ember hearth core
//      (<= 1.8 HDR), twin iron chimney pipes, rising heat-shimmer rings & ember motes.
//   4. Alchemy / Precision Alembic Stand (`tinker_bench`):
//      sculpted brass tripod alembic, faceted crystal retort flasks with bubbling emerald & violet
//      elixir cores, curved brass condenser coil, and orbiting herbal/alchemical motes.
//   5. Enchanting / Arcane Rune-Loom & Grimoire Shrine (`runeloom`):
//      floating astrolabe rune-weave rings, sculpted open arcane grimoire centerpiece, twin counter-weaving
//      astral spindles, and custom GLSL pulsing rune circle halo.
//   6. Hearth Sanctuary Brazier (`hearth_brazier`):
//      fluted wrought-iron sanctuary fire-bowl, glowing ember heartwood core, swaying sculpted flame
//      petals, pulsing warm sanctuary rune halo, and rising golden hearth motes.
//   7. Whetstone Grinding Post (`whetstone_post`):
//      forked forged-iron brackets, spinning beveled sandstone grindstone wheel, resting tempered blade,
//      and tangential sharpening sparks.
//   8. Prism Crucible (`prism_crucible`):
//      counter-rotating faceted refraction prism crystals, gilded astrolabe calibration ring, orbiting
//      prismatic satellites, and custom GLSL pulsing rune halo.
//   9. Eclipse Forge (`eclipse_forge`):
//      levitating dark-core obsidian eclipse orb, brushed-gold solar-eclipse corona ring + 8 spurs,
//      counter-tilted violet halo, and 6 orbiting anvil sparks.
//  10. Void Kiln (`voidkiln`):
//      hexagonal basalt kiln crown + 3 curved basalt-violet horns, hovering dark-core singularity ember
//      orb + violet veil + accretion ring + 3 spiraling singularity shards.
//  11. Ember Forge (`emberforge`):
//      4 forged-iron brazier corner ribs, iron-bronze brazier halo + molten-amber filigree, pulsing
//      molten hearth crystal, and 4 rising helical cinder shards.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public Contract Types, Block IDs & Constants
// ============================================================================

export type StationKind =
  | 'workbench'
  | 'tinker_bench'
  | 'anvil'
  | 'furnace'
  | 'furnace_lit'
  | 'whetstone_post'
  | 'hearth_brazier'
  | 'bench2'
  | 'bench3'
  | 'bench4'
  | 'bench5'
  | 'sealed_bench'
  | 'prism_crucible'
  | 'eclipse_forge'
  | 'runeloom'
  | 'voidkiln'
  | 'emberforge';

export type StationArchetype =
  | 'workbench'
  | 'anvil'
  | 'furnace'
  | 'alchemy'
  | 'enchanting'
  | 'hearth'
  | 'whetstone'
  | 'prism_crucible'
  | 'eclipse_forge'
  | 'voidkiln'
  | 'emberforge';

export const STATION_KEYS: readonly StationKind[] = [
  'workbench',
  'tinker_bench',
  'anvil',
  'furnace',
  'furnace_lit',
  'whetstone_post',
  'hearth_brazier',
  'bench2',
  'bench3',
  'bench4',
  'bench5',
  'sealed_bench',
  'prism_crucible',
  'eclipse_forge',
  'runeloom',
  'voidkiln',
  'emberforge',
] as const;

export const STATION_ARCHETYPES: readonly StationArchetype[] = [
  'workbench',
  'anvil',
  'furnace',
  'alchemy',
  'enchanting',
  'hearth',
  'whetstone',
  'prism_crucible',
  'eclipse_forge',
  'voidkiln',
  'emberforge',
] as const;

export const STATION_MAX_HDR = 1.8;
export const STATION_PROXIMITY_RADIUS = 6.0;

export interface StationRecord {
  kind: StationKind;
  x: number;
  y: number;
  z: number;
  dim?: number;
}

export interface StationWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

export interface StationScanOptions {
  radius?: number;
  yRadius?: number;
}

export interface StationViewOptions {
  poolPerKind?: number;
  maxPerKind?: number;
  maxDistance?: number;
  scanRadius?: number;
  scanYRadius?: number;
  scanInterval?: number;
}

const MAX_HDR = STATION_MAX_HDR;
const PROX_RADIUS = STATION_PROXIMITY_RADIUS;
const PROX_PEAK_DIST = 1.25;
const DEFAULT_POOL_PER_KIND = 2;
const DEFAULT_MAX_PER_KIND = 16;
const DEFAULT_MAX_DISTANCE = 28;
const DEFAULT_SCAN_RADIUS = 20;
const DEFAULT_SCAN_Y_RADIUS = 8;
const DEFAULT_SCAN_INTERVAL = 0.65;
const SCAN_RETRIGGER_DIST_SQ = 12.25; // 3.5 blocks
const MAX_SCAN_BUFFER = 256;

// Exact block IDs resolved from src/data/blocks.ts
export const STATION_BLOCK_IDS: Readonly<Record<StationKind, number>> = {
  workbench: B.workbench,
  tinker_bench: B.tinker_bench,
  anvil: B.anvil,
  furnace: B.furnace,
  furnace_lit: B.furnace_lit,
  whetstone_post: B.whetstone_post,
  hearth_brazier: B.hearth_brazier,
  bench2: B.bench2,
  bench3: B.bench3,
  bench4: B.bench4,
  bench5: B.bench5,
  sealed_bench: B.sealed_bench,
  prism_crucible: B.prism_crucible,
  eclipse_forge: B.eclipse_forge,
  runeloom: B.runeloom,
  voidkiln: B.voidkiln,
  emberforge: B.emberforge,
};

export const STATION_ARCHETYPE_BY_KIND: Readonly<Record<StationKind, StationArchetype>> = {
  workbench: 'workbench',
  bench2: 'workbench',
  bench3: 'workbench',
  bench4: 'workbench',
  bench5: 'workbench',
  sealed_bench: 'workbench',
  anvil: 'anvil',
  furnace: 'furnace',
  furnace_lit: 'furnace',
  tinker_bench: 'alchemy',
  runeloom: 'enchanting',
  hearth_brazier: 'hearth',
  whetstone_post: 'whetstone',
  prism_crucible: 'prism_crucible',
  eclipse_forge: 'eclipse_forge',
  voidkiln: 'voidkiln',
  emberforge: 'emberforge',
};

// Fast O(1) lookup tables
const KIND_IDX_BY_BLOCK_ID = new Uint8Array(256);
const KIND_IDX_BY_KEY = new Map<StationKind, number>();
for (let i = 0; i < STATION_KEYS.length; i++) {
  const kind = STATION_KEYS[i];
  KIND_IDX_BY_KEY.set(kind, i);
  const id = STATION_BLOCK_IDS[kind];
  if (id > 0 && id < 256) KIND_IDX_BY_BLOCK_ID[id] = i + 1;
}

const STATION_KEY_SET = new Set<string>(STATION_KEYS);

export function isStationKey(key: string): key is StationKind {
  return STATION_KEY_SET.has(key);
}

export function stationKindFromBlockId(blockId: number): StationKind | null {
  if (!Number.isInteger(blockId) || blockId <= 0 || blockId >= 256) return null;
  const idx = KIND_IDX_BY_BLOCK_ID[blockId];
  return idx > 0 ? STATION_KEYS[idx - 1] : null;
}

export function stationArchetypeForKind(kind: StationKind): StationArchetype {
  return STATION_ARCHETYPE_BY_KIND[kind];
}

// ============================================================================
// 2. Sculpted Palettes, Clamped HDR Helpers (<= 1.8) & Custom Rune Halo Shader
// ============================================================================

const TIMBER_BASE: RGB = [0.34, 0.21, 0.11];
const TIMBER_RIM: RGB = [0.68, 0.48, 0.26];
const DARK_TIMBER_BASE: RGB = [0.22, 0.14, 0.08];
const DARK_TIMBER_RIM: RGB = [0.50, 0.34, 0.20];
const PARCHMENT_BASE: RGB = [0.66, 0.58, 0.42];
const PARCHMENT_RIM: RGB = [0.92, 0.85, 0.68];
const LEATHER_BASE: RGB = [0.24, 0.09, 0.10];
const LEATHER_RIM: RGB = [0.58, 0.28, 0.22];
const BRASS_BASE: RGB = [0.56, 0.42, 0.16];
const BRASS_RIM: RGB = [0.94, 0.80, 0.42];
const STEEL_BASE: RGB = [0.18, 0.20, 0.25];
const STEEL_RIM: RGB = [0.64, 0.72, 0.84];
const FORGED_IRON_BASE: RGB = [0.11, 0.11, 0.13];
const FORGED_IRON_RIM: RGB = [0.46, 0.48, 0.56];
const STONE_HOOD_BASE: RGB = [0.16, 0.16, 0.18];
const STONE_HOOD_RIM: RGB = [0.48, 0.44, 0.40];
const SANDSTONE_WHEEL_BASE: RGB = [0.46, 0.40, 0.30];
const SANDSTONE_WHEEL_RIM: RGB = [0.78, 0.70, 0.56];
const GLASS_FLASK_BASE: RGB = [0.38, 0.50, 0.54];
const GLASS_FLASK_RIM: RGB = [0.84, 0.96, 1.00];

const GOLD_BASE: RGB = [0.62, 0.45, 0.16];
const GOLD_RIM: RGB = [0.96, 0.84, 0.44];
const OBSIDIAN_DARK_BASE: RGB = [0.045, 0.04, 0.075];
const OBSIDIAN_GOLD_RIM: RGB = [0.46, 0.34, 0.22];
const OBSIDIAN_ECLIPSE_RIM: RGB = [0.44, 0.28, 0.58];
const SILVER_BASE: RGB = [0.22, 0.25, 0.34];
const SILVER_RIM: RGB = [0.66, 0.76, 0.94];
const BASALT_BASE: RGB = [0.08, 0.06, 0.12];
const BASALT_VIOLET_RIM: RGB = [0.54, 0.28, 0.84];
const VOID_CORE_BASE: RGB = [0.025, 0.018, 0.05];
const VOID_CORE_RIM: RGB = [0.42, 0.18, 0.72];
const IRON_BASE: RGB = [0.14, 0.11, 0.10];
const BRONZE_RIM: RGB = [0.74, 0.44, 0.20];
const CRYSTAL_SHADE_BASE: RGB = [0.56, 0.60, 0.66];
const CRYSTAL_SHADE_RIM: RGB = [0.32, 0.34, 0.38];

// Per-tier drafting crystal & scroll accent HDR palettes (strictly <= 1.8)
const BENCH_HDR_PALETTE: Readonly<Record<string, { primary: RGB; secondary: RGB }>> = {
  workbench: { primary: [0.54, 1.56, 1.72], secondary: [1.66, 1.32, 0.48] },
  bench2: { primary: [1.74, 0.96, 0.26], secondary: [1.62, 1.36, 0.48] },
  bench3: { primary: [0.38, 1.66, 1.24], secondary: [0.84, 1.56, 1.44] },
  bench4: { primary: [1.68, 0.92, 1.70], secondary: [0.76, 1.54, 1.74] },
  bench5: { primary: [1.34, 0.68, 1.76], secondary: [1.72, 1.36, 0.46] },
  sealed_bench: { primary: [0.58, 1.54, 1.28], secondary: [1.24, 1.38, 1.52] },
};

const RUNE_HALO_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RUNE_HALO_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform float uTime;
uniform float uProximity;
uniform float uSymmetry;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0 || r < 0.26) discard;

  float ang = atan(p.y, p.x);
  float prox = clamp(uProximity, 0.0, 1.0);
  float t = uTime * (1.0 + prox * 0.75);

  float outerRing = 1.0 - smoothstep(0.014, 0.056, abs(r - 0.90));
  float midRing = 1.0 - smoothstep(0.012, 0.044, abs(r - 0.62));
  float innerRing = 1.0 - smoothstep(0.014, 0.050, abs(r - 0.36));

  float sym = max(4.0, uSymmetry);
  float ticksOuter = smoothstep(0.68, 0.94, cos((ang + t * 0.68) * sym * 2.0)) *
                     step(0.66, r) * step(r, 0.86);
  float ticksInner = smoothstep(0.72, 0.95, cos((ang - t * 0.92) * sym)) *
                     step(0.40, r) * step(r, 0.58);
  float shimmer = pow(max(0.0, sin(r * 16.0 - t * 4.2) * 0.5 + 0.5), 4.0) *
                  (0.28 + 0.72 * prox) *
                  smoothstep(0.30, 0.44, r) * (1.0 - smoothstep(0.84, 0.98, r));

  float mask = clamp(
    outerRing * 0.95 + midRing * 0.72 + innerRing * 0.84 +
    ticksOuter * 0.78 + ticksInner * 0.70 + shimmer * 0.82,
    0.0,
    1.0
  );

  float hueMix = clamp(ticksInner * 0.70 + midRing * 0.45 + shimmer * 0.50, 0.0, 1.0);
  vec3 hiCol = mix(uPrimaryColor, uSecondaryColor, hueMix) *
               (0.82 + 0.16 * prox + 0.06 * sin(t * 2.9));
  vec3 col = mix(uCoreColor * 0.52, hiCol, smoothstep(0.16, 0.82, mask));
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float edgeFade = smoothstep(0.26, 0.33, r) * (1.0 - smoothstep(0.92, 1.0, r));
  float alpha = mix(0.24, 0.88, mask) * edgeFade * (0.78 + 0.22 * prox);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const scratchColor = new THREE.Color();

function makeClampedColor(hex: number, boost: number, floor = 0.02, maxVal = MAX_HDR): THREE.Color {
  scratchColor.setHex(hex);
  const out = new THREE.Color();
  const cap = Math.min(maxVal, MAX_HDR);
  setClampedRGB(
    out,
    scratchColor.r * boost + floor,
    scratchColor.g * boost + floor,
    scratchColor.b * boost + floor,
    cap,
  );
  return out;
}

function setScaledRgb(target: THREE.Color, rgb: RGB, scale: number, cap = MAX_HDR): void {
  const limit = Math.min(cap, MAX_HDR);
  setClampedRGB(target, rgb[0] * scale, rgb[1] * scale, rgb[2] * scale, limit);
}

/**
 * Clamp baked vertex colors to `<= maxChannel` so luminous crystals combining `vertexColors: true`
 * with an HDR `MeshBasicMaterial` color never exceed `STATION_MAX_HDR` (1.8) after multiplication.
 */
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

function toFacetedNonIndexed(src: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!src.index) {
    src.computeVertexNormals();
    return src;
  }
  const geo = src.toNonIndexed();
  src.dispose();
  geo.computeVertexNormals();
  return geo;
}

function buildLatheSculptedGeo(
  pts: readonly THREE.Vector2[],
  segments: number,
  base: RGB,
  rim: RGB,
  opts: { aoStrength?: number; rimStrength?: number; metallicSpec?: number; maxVert?: number } = {},
): THREE.BufferGeometry {
  const src = new THREE.LatheGeometry([...pts], segments);
  const geo = toFacetedNonIndexed(src);
  return clampGeoVertexColors(
    bakeSculptedGeo(geo, base, rim, {
      aoStrength: opts.aoStrength ?? 0.24,
      rimPower: 1.75,
      rimStrength: opts.rimStrength ?? 0.44,
      metallicSpec: opts.metallicSpec ?? 0.34,
    }),
    opts.maxVert ?? 1.25,
  );
}

function buildSculptedTorusGeo(
  radius: number,
  tube: number,
  radialSegs: number,
  tubularSegs: number,
  arc: number,
  base: RGB,
  rim: RGB,
  metallicSpec = 0.44,
): THREE.BufferGeometry {
  const src = new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs, arc);
  const geo = toFacetedNonIndexed(src);
  return clampGeoVertexColors(
    bakeSculptedGeo(geo, base, rim, {
      aoStrength: 0.18,
      rimPower: 1.65,
      rimStrength: 0.46,
      metallicSpec,
    }),
    1.25,
  );
}

function buildFacetedCrystalGeo(radius: number, halfH: number, sides = 6): THREE.BufferGeometry {
  return clampGeoVertexColors(
    buildLoftedArmorGeo(
      [
        { y: -halfH, rx: radius * 0.05, rz: radius * 0.05 },
        { y: -halfH * 0.32, rx: radius * 0.84, rz: radius * 0.84, sideFlare: 0.16 },
        { y: halfH * 0.18, rx: radius, rz: radius, sideFlare: 0.20, frontCrest: radius * 0.12, backCrest: radius * 0.12 },
        { y: halfH, rx: radius * 0.04, rz: radius * 0.04 },
      ],
      sides,
      CRYSTAL_SHADE_BASE,
      CRYSTAL_SHADE_RIM,
      { aoStrength: 0.10, metallicSpec: 0.20 },
    ),
    1.0,
  );
}

function buildSparkDiamondGeo(radius: number, halfH: number): THREE.BufferGeometry {
  return clampGeoVertexColors(
    buildLoftedArmorGeo(
      [
        { y: -halfH, rx: 0.004, rz: 0.004 },
        { y: 0.0, rx: radius, rz: radius, sideFlare: 0.20 },
        { y: halfH * 1.15, rx: 0.004, rz: 0.004 },
      ],
      4,
      CRYSTAL_SHADE_BASE,
      CRYSTAL_SHADE_RIM,
      { aoStrength: 0.08, metallicSpec: 0.15 },
    ),
    1.0,
  );
}

function phaseFromCoord(x: number, y: number, z: number): number {
  const h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(z | 0, 83492791)) >>> 0;
  return ((h % 1024) / 1024) * Math.PI * 2;
}

function makeNormalHdrMat(
  hex: number,
  boost: number,
  opts: {
    opacity?: number;
    transparent?: boolean;
    depthWrite?: boolean;
    vertexColors?: boolean;
    side?: THREE.Side;
    floor?: number;
  } = {},
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: makeClampedColor(hex, boost, opts.floor ?? 0.02, MAX_HDR),
    vertexColors: opts.vertexColors ?? false,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    blending: THREE.NormalBlending,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    side: opts.side ?? THREE.FrontSide,
    toneMapped: false,
  });
}

function makeRgbHdrMat(
  rgb: RGB,
  scale = 1.0,
  opts: {
    opacity?: number;
    transparent?: boolean;
    depthWrite?: boolean;
    vertexColors?: boolean;
    side?: THREE.Side;
  } = {},
): THREE.MeshBasicMaterial {
  const col = new THREE.Color();
  setScaledRgb(col, rgb, scale, MAX_HDR);
  return new THREE.MeshBasicMaterial({
    color: col,
    vertexColors: opts.vertexColors ?? false,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    blending: THREE.NormalBlending,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    side: opts.side ?? THREE.FrontSide,
    toneMapped: false,
  });
}

function makeRuneHaloShaderMat(
  coreDark: RGB,
  primaryHdr: RGB,
  secondaryHdr: RGB,
  symmetry: number,
): THREE.ShaderMaterial {
  const core = new THREE.Color();
  const primary = new THREE.Color();
  const secondary = new THREE.Color();
  setScaledRgb(core, coreDark, 1, MAX_HDR);
  setScaledRgb(primary, primaryHdr, 1, MAX_HDR);
  setScaledRgb(secondary, secondaryHdr, 1, MAX_HDR);
  return new THREE.ShaderMaterial({
    vertexShader: RUNE_HALO_VERT,
    fragmentShader: RUNE_HALO_FRAG,
    uniforms: {
      uCoreColor: { value: core },
      uPrimaryColor: { value: primary },
      uSecondaryColor: { value: secondary },
      uTime: { value: 0 },
      uProximity: { value: 0 },
      uSymmetry: { value: symmetry },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 3. Shared Pre-Baked Geometry Catalog (Instance-Owned for Clean Disposal)
// ============================================================================

interface StationAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];

  // Shared sculpted vertex-color opaque material & rune halo disc
  sculptedMat: THREE.MeshBasicMaterial;
  runeHaloDiscGeo: THREE.BufferGeometry;
  sparkDiamondGeo: THREE.BufferGeometry;

  // 1. Workbench / Artisan Table (`workbench`, `bench2..5`, `sealed_bench`)
  benchTopGeo: THREE.BufferGeometry;
  benchViseJawGeo: THREE.BufferGeometry;
  benchViseScrewGeo: THREE.BufferGeometry;
  benchViseHandleGeo: THREE.BufferGeometry;
  benchCaliperArmGeo: THREE.BufferGeometry;
  benchCaliperPivotGeo: THREE.BufferGeometry;
  benchScrollGeo: THREE.BufferGeometry;
  benchScrollCapGeo: THREE.BufferGeometry;
  benchScrollTieGeo: THREE.BufferGeometry;
  benchCrystalStandGeo: THREE.BufferGeometry;
  benchCrystalGeo: THREE.BufferGeometry;
  benchCompassRingGeo: THREE.BufferGeometry;

  // 2. Anvil / Forged Tempering Anvil (`anvil`)
  anvilBaseGeo: THREE.BufferGeometry;
  anvilFaceGeo: THREE.BufferGeometry;
  anvilHornGeo: THREE.BufferGeometry;
  anvilHeelGeo: THREE.BufferGeometry;
  anvilBladeGeo: THREE.BufferGeometry;
  anvilTangGeo: THREE.BufferGeometry;
  anvilHammerHaftGeo: THREE.BufferGeometry;
  anvilHammerHeadGeo: THREE.BufferGeometry;
  anvilTongArmGeo: THREE.BufferGeometry;

  // 3. Furnace / Smelter (`furnace`, `furnace_lit`)
  furnaceDomeGeo: THREE.BufferGeometry;
  furnaceStrapGeo: THREE.BufferGeometry;
  furnaceArchGeo: THREE.BufferGeometry;
  furnaceGrateBarGeo: THREE.BufferGeometry;
  furnaceCoreGeo: THREE.BufferGeometry;
  furnaceChimneyGeo: THREE.BufferGeometry;
  furnaceShimmerRingGeo: THREE.BufferGeometry;

  // 4. Alchemy / Brewing Alembic Stand (`tinker_bench`)
  alembicLegGeo: THREE.BufferGeometry;
  alembicRingGeo: THREE.BufferGeometry;
  alembicBurnerGeo: THREE.BufferGeometry;
  alembicFlaskMainGeo: THREE.BufferGeometry;
  alembicFlaskSideGeo: THREE.BufferGeometry;
  alembicElixirMainGeo: THREE.BufferGeometry;
  alembicElixirSideGeo: THREE.BufferGeometry;
  alembicCondenserGeo: THREE.BufferGeometry;
  alembicGlassMat: THREE.MeshBasicMaterial;

  // 5. Hearth Sanctuary Brazier (`hearth_brazier`)
  hearthBowlGeo: THREE.BufferGeometry;
  hearthClawGeo: THREE.BufferGeometry;
  hearthEmberBedGeo: THREE.BufferGeometry;
  hearthFlameBladeGeo: THREE.BufferGeometry;

  // 6. Whetstone Grinding Post (`whetstone_post`)
  whetBaseGeo: THREE.BufferGeometry;
  whetBracketGeo: THREE.BufferGeometry;
  whetWheelGeo: THREE.BufferGeometry;
  whetHubGeo: THREE.BufferGeometry;
  whetBladeGeo: THREE.BufferGeometry;

  // 7. Prism Crucible (`prism_crucible`)
  prismCollarGeo: THREE.BufferGeometry;
  prismProngGeo: THREE.BufferGeometry;
  prismOuterGeo: THREE.BufferGeometry;
  prismInnerGeo: THREE.BufferGeometry;
  prismClaspGeo: THREE.BufferGeometry;
  prismRingGeo: THREE.BufferGeometry;
  prismTrackGeo: THREE.BufferGeometry;
  prismNodeGeo: THREE.BufferGeometry;
  prismOuterMat: THREE.MeshBasicMaterial;
  prismInnerMat: THREE.MeshBasicMaterial;
  prismGlowMat: THREE.MeshBasicMaterial;

  // 8. Eclipse Forge (`eclipse_forge`)
  eclipseTalonGeo: THREE.BufferGeometry;
  eclipseOrbGeo: THREE.BufferGeometry;
  eclipseRimGeo: THREE.BufferGeometry;
  eclipseCoronaGeo: THREE.BufferGeometry;
  eclipseSpurGeo: THREE.BufferGeometry;
  eclipseSubRingGeo: THREE.BufferGeometry;
  eclipseGoldHdrMat: THREE.MeshBasicMaterial;
  eclipseGoldRingMat: THREE.MeshBasicMaterial;
  eclipseVioletHdrMat: THREE.MeshBasicMaterial;

  // 9. Runeloom / Enchanting Grimoire Shrine (`runeloom`)
  loomCollarGeo: THREE.BufferGeometry;
  loomPostGeo: THREE.BufferGeometry;
  loomFrameGeo: THREE.BufferGeometry;
  loomHexRingGeo: THREE.BufferGeometry;
  loomThreadGeo: THREE.BufferGeometry;
  loomSpindleGeo: THREE.BufferGeometry;
  loomSpindleCoreGeo: THREE.BufferGeometry;
  grimoireCoverGeo: THREE.BufferGeometry;
  grimoirePageGeo: THREE.BufferGeometry;
  grimoireSpineGeo: THREE.BufferGeometry;
  loomCyanCoreMat: THREE.MeshBasicMaterial;
  loomCyanRingMat: THREE.MeshBasicMaterial;
  loomIndigoHdrMat: THREE.MeshBasicMaterial;

  // 10. Void Kiln (`voidkiln`)
  voidCrownGeo: THREE.BufferGeometry;
  voidHornGeo: THREE.BufferGeometry;
  voidSpurGeo: THREE.BufferGeometry;
  voidOrbGeo: THREE.BufferGeometry;
  voidVeilGeo: THREE.BufferGeometry;
  voidAccretionGeo: THREE.BufferGeometry;
  voidVioletShardMat: THREE.MeshBasicMaterial;
  voidVioletRingMat: THREE.MeshBasicMaterial;
  voidVeilMat: THREE.MeshBasicMaterial;

  // 11. Ember Forge (`emberforge`)
  emberRibGeo: THREE.BufferGeometry;
  emberBrazierGeo: THREE.BufferGeometry;
  emberFiligreeGeo: THREE.BufferGeometry;
  emberCrystalGeo: THREE.BufferGeometry;
  emberClaspGeo: THREE.BufferGeometry;
  emberCrystalMat: THREE.MeshBasicMaterial;
  emberGlowMat: THREE.MeshBasicMaterial;
}

// ============================================================================
// 4. Per-Archetype Animated Slot Handles
// ============================================================================

interface WorkbenchParts {
  crystalGroup: THREE.Group;
  crystalMesh: THREE.Mesh;
  compassRing: THREE.Mesh;
  viseHandle: THREE.Mesh;
  crystalMat: THREE.MeshBasicMaterial;
  primaryRgb: RGB;
}

interface AnvilParts {
  hotBlade: THREE.Mesh;
  bladeMat: THREE.MeshBasicMaterial;
  sparkMat: THREE.MeshBasicMaterial;
  sparks: THREE.Mesh[];
}

interface FurnaceParts {
  lit: boolean;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  shimmerMat: THREE.MeshBasicMaterial;
  shimmerRings: THREE.Mesh[];
  motes: THREE.Mesh[];
}

interface AlchemyParts {
  emeraldCore: THREE.Mesh;
  violetCore: THREE.Mesh;
  burnerFlame: THREE.Mesh;
  emeraldMat: THREE.MeshBasicMaterial;
  violetMat: THREE.MeshBasicMaterial;
  motes: THREE.Mesh[];
}

interface HearthParts {
  emberCore: THREE.Mesh;
  flameGroup: THREE.Group;
  flames: THREE.Mesh[];
  sparks: THREE.Mesh[];
  coreMat: THREE.MeshBasicMaterial;
  flameMat: THREE.MeshBasicMaterial;
  runeHaloMat: THREE.ShaderMaterial;
}

interface WhetstoneParts {
  wheelGroup: THREE.Group;
  sparks: THREE.Mesh[];
  sparkMat: THREE.MeshBasicMaterial;
}

interface PrismParts {
  outerCrystal: THREE.Mesh;
  innerCore: THREE.Group;
  calibRing: THREE.Group;
  satellites: THREE.Group;
  runeHaloMat: THREE.ShaderMaterial;
  accentMat: THREE.MeshBasicMaterial;
}

interface EclipseParts {
  orbGroup: THREE.Group;
  coronaRing: THREE.Group;
  subRing: THREE.Mesh;
  sparks: THREE.Mesh[];
  accentMat: THREE.MeshBasicMaterial;
}

interface RuneloomParts {
  weaveGroup: THREE.Group;
  hexA: THREE.Mesh;
  hexB: THREE.Mesh;
  spindleOrbit: THREE.Group;
  spindleA: THREE.Group;
  spindleB: THREE.Group;
  grimoireGroup: THREE.Group;
  pageL: THREE.Mesh;
  pageR: THREE.Mesh;
  runeHaloMat: THREE.ShaderMaterial;
  pageMat: THREE.MeshBasicMaterial;
}

interface VoidkilnParts {
  orbGroup: THREE.Group;
  veil: THREE.Mesh;
  accretion: THREE.Mesh;
  shards: THREE.Mesh[];
  accentMat: THREE.MeshBasicMaterial;
}

interface EmberforgeParts {
  brazierGroup: THREE.Group;
  crystalGroup: THREE.Group;
  cinders: THREE.Mesh[];
  accentMat: THREE.MeshBasicMaterial;
}

type StationParts =
  | { archetype: 'workbench'; p: WorkbenchParts }
  | { archetype: 'anvil'; p: AnvilParts }
  | { archetype: 'furnace'; p: FurnaceParts }
  | { archetype: 'alchemy'; p: AlchemyParts }
  | { archetype: 'hearth'; p: HearthParts }
  | { archetype: 'whetstone'; p: WhetstoneParts }
  | { archetype: 'prism_crucible'; p: PrismParts }
  | { archetype: 'eclipse_forge'; p: EclipseParts }
  | { archetype: 'enchanting'; p: RuneloomParts }
  | { archetype: 'voidkiln'; p: VoidkilnParts }
  | { archetype: 'emberforge'; p: EmberforgeParts };

interface StationSlot {
  kind: StationKind;
  archetype: StationArchetype;
  active: boolean;
  inRange: boolean;
  dim: number;
  x: number;
  y: number;
  z: number;
  wx: number;
  wy: number;
  wz: number;
  phase: number;
  proximity: number;
  proxPhase: number;
  root: THREE.Group;
  parts: StationParts;
}

// ============================================================================
// 5. StationView Implementation
// ============================================================================

export class StationView {
  readonly group = new THREE.Group();

  private scene: THREE.Scene | null = null;
  private assets: StationAssets;
  private pools: Record<StationKind, StationSlot[]>;
  private allSlots: StationSlot[] = [];

  private maxPerKind: number;
  private maxDistance: number;
  private maxDistSq: number;
  private scanRadius: number;
  private scanYRadius: number;
  private scanInterval: number;

  private activeDim = 0;
  private hasViewerPos = false;
  private viewerX = 0;
  private viewerY = 0;
  private viewerZ = 0;

  private scanTimer = 0;
  private lastScanDim = -999;
  private lastScanX = NaN;
  private lastScanY = NaN;
  private lastScanZ = NaN;
  private disposed = false;

  // Zero-alloc reusable scan & reconciliation buffers
  private scanX = new Int32Array(MAX_SCAN_BUFFER);
  private scanY = new Int32Array(MAX_SCAN_BUFFER);
  private scanZ = new Int32Array(MAX_SCAN_BUFFER);
  private scanKindIdx = new Uint8Array(MAX_SCAN_BUFFER);
  private scanDistSq = new Float32Array(MAX_SCAN_BUFFER);
  private scanOrder = new Int32Array(MAX_SCAN_BUFFER);
  private kindCounts = new Uint16Array(STATION_KEYS.length);
  private scanMatched = new Uint8Array(MAX_SCAN_BUFFER);
  private poolKept = new Uint8Array(64);

  constructor(scene?: THREE.Scene, opts: StationViewOptions = {}) {
    this.scene = scene ?? null;
    this.group.name = 'station_view';
    this.group.frustumCulled = false;

    const poolPerKind = Math.max(1, Math.floor(opts.poolPerKind ?? DEFAULT_POOL_PER_KIND));
    this.maxPerKind = Math.max(poolPerKind, Math.floor(opts.maxPerKind ?? DEFAULT_MAX_PER_KIND));
    this.maxDistance = Math.max(4, opts.maxDistance ?? DEFAULT_MAX_DISTANCE);
    this.maxDistSq = this.maxDistance * this.maxDistance;
    this.scanRadius = Math.max(2, Math.floor(opts.scanRadius ?? DEFAULT_SCAN_RADIUS));
    this.scanYRadius = Math.max(1, Math.floor(opts.scanYRadius ?? DEFAULT_SCAN_Y_RADIUS));
    this.scanInterval = Math.max(0.05, opts.scanInterval ?? DEFAULT_SCAN_INTERVAL);

    if (this.maxPerKind > this.poolKept.length) {
      this.poolKept = new Uint8Array(this.maxPerKind);
    }

    this.assets = this.buildAssets();
    this.pools = {} as Record<StationKind, StationSlot[]>;
    for (const kind of STATION_KEYS) {
      this.pools[kind] = [];
      for (let i = 0; i < poolPerKind; i++) {
        this.createSlot(kind);
      }
    }

    if (this.scene) this.scene.add(this.group);
  }

  /** Alias matching AltarView's `root` scene graph convention. */
  get root(): THREE.Group {
    return this.group;
  }

  /** Alias matching AltarView's `activeCount` getter. */
  get activeCount(): number {
    return this.getActiveCount();
  }

  /** Alias matching AltarView's `visibleCount` getter. */
  get visibleCount(): number {
    return this.getVisibleCount();
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.assets.mats.push(m);
    return m;
  }

  // --------------------------------------------------------------------------
  // Sculpted Shared Geometry & Material Factory (Zero Raw Cube Primitives)
  // --------------------------------------------------------------------------

  private buildAssets(): StationAssets {
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const sculptedMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    const runeHaloDiscGeo = trackGeo(new THREE.PlaneGeometry(0.92, 0.92, 3, 3));
    const sparkDiamondGeo = trackGeo(buildSparkDiamondGeo(0.024, 0.052));

    // ---- 1. Workbench / Artisan Table ----
    const benchTopGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.992, rx: 0.46, rz: 0.46, sideFlare: 0.06 },
            { y: 1.028, rx: 0.47, rz: 0.47, sideFlare: 0.08, frontCrest: 0.015, backCrest: 0.015 },
            { y: 1.055, rx: 0.43, rz: 0.43, sideFlare: 0.05 },
          ],
          8,
          TIMBER_BASE,
          TIMBER_RIM,
          { aoStrength: 0.24, metallicSpec: 0.16 },
        ),
        1.25,
      ),
    );
    const benchViseJawGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedPlateGeo(0.18, 0.16, 0.032, 0.028, FORGED_IRON_BASE, FORGED_IRON_RIM, {
          taperBot: 0.78,
          flareOut: 0.04,
        }),
        1.25,
      ),
    );
    const benchViseScrewGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, 0.0),
          new THREE.Vector2(0.024, 0.0),
          new THREE.Vector2(0.024, 0.09),
          new THREE.Vector2(0.038, 0.105),
          new THREE.Vector2(0.038, 0.135),
          new THREE.Vector2(0.014, 0.145),
        ],
        8,
        STEEL_BASE,
        STEEL_RIM,
        { metallicSpec: 0.48 },
      ),
    );
    const benchViseHandleGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, -0.105),
          new THREE.Vector2(0.020, -0.095),
          new THREE.Vector2(0.011, -0.075),
          new THREE.Vector2(0.011, 0.075),
          new THREE.Vector2(0.020, 0.095),
          new THREE.Vector2(0.004, 0.105),
        ],
        6,
        DARK_TIMBER_BASE,
        BRASS_RIM,
        { metallicSpec: 0.36 },
      ),
    );
    const benchCaliperArmGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.24, 0.018, 0.085, 0.0, 0.01, 6, 4, BRASS_BASE, BRASS_RIM),
        1.25,
      ),
    );
    const benchCaliperPivotGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, 0.0),
          new THREE.Vector2(0.028, 0.004),
          new THREE.Vector2(0.026, 0.024),
          new THREE.Vector2(0.004, 0.032),
        ],
        8,
        BRASS_BASE,
        BRASS_RIM,
        { metallicSpec: 0.52 },
      ),
    );
    const benchScrollGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.006, -0.17),
          new THREE.Vector2(0.056, -0.165),
          new THREE.Vector2(0.048, -0.11),
          new THREE.Vector2(0.046, 0.11),
          new THREE.Vector2(0.056, 0.165),
          new THREE.Vector2(0.006, 0.17),
        ],
        10,
        PARCHMENT_BASE,
        PARCHMENT_RIM,
        { aoStrength: 0.20, metallicSpec: 0.10 },
      ),
    );
    const benchScrollCapGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, -0.022),
          new THREE.Vector2(0.026, -0.018),
          new THREE.Vector2(0.018, 0.014),
          new THREE.Vector2(0.004, 0.026),
        ],
        8,
        BRASS_BASE,
        BRASS_RIM,
        { metallicSpec: 0.50 },
      ),
    );
    const benchScrollTieGeo = trackGeo(
      buildSculptedTorusGeo(0.049, 0.009, 5, 10, Math.PI * 2, LEATHER_BASE, LEATHER_RIM, 0.18),
    );
    const benchCrystalStandGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.095, 0.0),
          new THREE.Vector2(0.088, 0.030),
          new THREE.Vector2(0.052, 0.068),
          new THREE.Vector2(0.068, 0.095),
          new THREE.Vector2(0.042, 0.082),
        ],
        8,
        BRASS_BASE,
        BRASS_RIM,
        { metallicSpec: 0.48 },
      ),
    );
    const benchCrystalGeo = trackGeo(buildFacetedCrystalGeo(0.072, 0.145, 6));
    const benchCompassRingGeo = trackGeo(
      buildSculptedTorusGeo(0.145, 0.010, 5, 16, Math.PI * 2, BRASS_BASE, BRASS_RIM, 0.50),
    );

    // ---- 2. Anvil / Forged Tempering Anvil ----
    const anvilBaseGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.24, 0.995),
          new THREE.Vector2(0.22, 1.045),
          new THREE.Vector2(0.135, 1.095),
          new THREE.Vector2(0.105, 1.155),
          new THREE.Vector2(0.135, 1.205),
          new THREE.Vector2(0.006, 1.215),
        ],
        8,
        FORGED_IRON_BASE,
        STEEL_RIM,
        { aoStrength: 0.30, metallicSpec: 0.46 },
      ),
    );
    const anvilFaceGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 1.19, rx: 0.21, rz: 0.11, sideFlare: 0.18 },
            { y: 1.25, rx: 0.25, rz: 0.132, sideFlare: 0.24, frontCrest: 0.015, backCrest: 0.015 },
            { y: 1.315, rx: 0.24, rz: 0.128, sideFlare: 0.22 },
          ],
          6,
          STEEL_BASE,
          STEEL_RIM,
          { aoStrength: 0.22, metallicSpec: 0.54 },
        ),
        1.25,
      ),
    );
    const anvilHornGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.32, 0.076, -0.055, 0.0, 0.0, 7, 6, STEEL_BASE, STEEL_RIM),
        1.25,
      ),
    );
    const anvilHeelGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.0, rx: 0.085, rz: 0.105, sideFlare: 0.16 },
            { y: 0.11, rx: 0.078, rz: 0.092, sideFlare: 0.14 },
            { y: 0.18, rx: 0.052, rz: 0.068 },
          ],
          6,
          FORGED_IRON_BASE,
          STEEL_RIM,
          { aoStrength: 0.26, metallicSpec: 0.46 },
        ),
        1.25,
      ),
    );
    const anvilBladeGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.22, rx: 0.028, rz: 0.010, sideFlare: 0.18 },
            { y: -0.02, rx: 0.044, rz: 0.014, sideFlare: 0.24, frontCrest: 0.008, backCrest: 0.008 },
            { y: 0.16, rx: 0.032, rz: 0.011, sideFlare: 0.20 },
            { y: 0.27, rx: 0.004, rz: 0.003 },
          ],
          4,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.08, metallicSpec: 0.24 },
        ),
        1.0,
      ),
    );
    const anvilTangGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, -0.09),
          new THREE.Vector2(0.018, -0.08),
          new THREE.Vector2(0.014, 0.02),
          new THREE.Vector2(0.028, 0.032),
          new THREE.Vector2(0.004, 0.04),
        ],
        6,
        FORGED_IRON_BASE,
        BRONZE_RIM,
        { metallicSpec: 0.44 },
      ),
    );
    const anvilHammerHaftGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, -0.15),
          new THREE.Vector2(0.020, -0.14),
          new THREE.Vector2(0.015, 0.02),
          new THREE.Vector2(0.018, 0.15),
          new THREE.Vector2(0.004, 0.16),
        ],
        6,
        DARK_TIMBER_BASE,
        TIMBER_RIM,
        { metallicSpec: 0.14 },
      ),
    );
    const anvilHammerHeadGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.095, rx: 0.034, rz: 0.034, sideFlare: 0.16 },
            { y: -0.03, rx: 0.042, rz: 0.040, sideFlare: 0.20 },
            { y: 0.04, rx: 0.038, rz: 0.034, sideFlare: 0.18 },
            { y: 0.10, rx: 0.008, rz: 0.032, sideFlare: 0.10 },
          ],
          6,
          STEEL_BASE,
          STEEL_RIM,
          { aoStrength: 0.22, metallicSpec: 0.52 },
        ),
        1.25,
      ),
    );
    const anvilTongArmGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.29, 0.014, 0.055, 0.0, 0.008, 6, 4, FORGED_IRON_BASE, STEEL_RIM),
        1.25,
      ),
    );

    // ---- 3. Furnace / Smelter (`furnace`, `furnace_lit`) ----
    const furnaceDomeGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.41, 0.995),
          new THREE.Vector2(0.42, 1.07),
          new THREE.Vector2(0.39, 1.22),
          new THREE.Vector2(0.32, 1.36),
          new THREE.Vector2(0.20, 1.45),
          new THREE.Vector2(0.11, 1.49),
          new THREE.Vector2(0.006, 1.50),
        ],
        10,
        STONE_HOOD_BASE,
        STONE_HOOD_RIM,
        { aoStrength: 0.30, metallicSpec: 0.18 },
      ),
    );
    const furnaceStrapGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.50, 0.026, -0.22, 0.0, 0.0, 7, 4, FORGED_IRON_BASE, BRONZE_RIM),
        1.25,
      ),
    );
    const furnaceArchGeo = trackGeo(
      buildSculptedTorusGeo(0.165, 0.028, 6, 12, Math.PI, FORGED_IRON_BASE, BRONZE_RIM, 0.44),
    );
    const furnaceGrateBarGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, 0.0),
          new THREE.Vector2(0.012, 0.01),
          new THREE.Vector2(0.011, 0.16),
          new THREE.Vector2(0.004, 0.17),
        ],
        5,
        FORGED_IRON_BASE,
        STEEL_RIM,
        { metallicSpec: 0.46 },
      ),
    );
    const furnaceCoreGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 1.01, rx: 0.17, rz: 0.13, sideFlare: 0.12 },
            { y: 1.11, rx: 0.16, rz: 0.12, sideFlare: 0.16, frontCrest: 0.03 },
            { y: 1.21, rx: 0.10, rz: 0.08 },
            { y: 1.27, rx: 0.02, rz: 0.02 },
          ],
          6,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.08, metallicSpec: 0.16 },
        ),
        1.0,
      ),
    );
    const furnaceChimneyGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.082, 0.0),
          new THREE.Vector2(0.072, 0.16),
          new THREE.Vector2(0.062, 0.34),
          new THREE.Vector2(0.088, 0.38),
          new THREE.Vector2(0.076, 0.42),
          new THREE.Vector2(0.048, 0.40),
        ],
        8,
        FORGED_IRON_BASE,
        BRONZE_RIM,
        { aoStrength: 0.26, metallicSpec: 0.44 },
      ),
    );
    const furnaceShimmerRingGeo = trackGeo(new THREE.TorusGeometry(0.10, 0.011, 5, 16));

    // ---- 4. Alchemy / Precision Alembic Stand (`tinker_bench`) ----
    const alembicLegGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.34, 0.024, -0.07, 0.0, 0.01, 6, 5, BRASS_BASE, BRASS_RIM),
        1.25,
      ),
    );
    const alembicRingGeo = trackGeo(
      buildSculptedTorusGeo(0.175, 0.018, 6, 14, Math.PI * 2, BRASS_BASE, BRASS_RIM, 0.52),
    );
    const alembicBurnerGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.095, 0.995),
          new THREE.Vector2(0.085, 1.035),
          new THREE.Vector2(0.052, 1.08),
          new THREE.Vector2(0.068, 1.12),
          new THREE.Vector2(0.022, 1.14),
        ],
        8,
        BRASS_BASE,
        BRASS_RIM,
        { metallicSpec: 0.50 },
      ),
    );
    const alembicFlaskMainGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.012, 0.0),
          new THREE.Vector2(0.115, 0.035),
          new THREE.Vector2(0.145, 0.115),
          new THREE.Vector2(0.118, 0.205),
          new THREE.Vector2(0.046, 0.265),
          new THREE.Vector2(0.042, 0.345),
          new THREE.Vector2(0.058, 0.365),
        ],
        8,
        GLASS_FLASK_BASE,
        GLASS_FLASK_RIM,
        { aoStrength: 0.10, rimStrength: 0.58, metallicSpec: 0.45, maxVert: 1.0 },
      ),
    );
    const alembicFlaskSideGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.010, 0.0),
          new THREE.Vector2(0.088, 0.028),
          new THREE.Vector2(0.102, 0.090),
          new THREE.Vector2(0.075, 0.155),
          new THREE.Vector2(0.034, 0.215),
          new THREE.Vector2(0.046, 0.235),
        ],
        8,
        GLASS_FLASK_BASE,
        GLASS_FLASK_RIM,
        { aoStrength: 0.10, rimStrength: 0.56, metallicSpec: 0.44, maxVert: 1.0 },
      ),
    );
    const alembicElixirMainGeo = trackGeo(buildFacetedCrystalGeo(0.105, 0.115, 6));
    const alembicElixirSideGeo = trackGeo(buildFacetedCrystalGeo(0.072, 0.082, 6));
    const condenserCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 1.56, -0.02),
      new THREE.Vector3(0.04, 1.69, 0.02),
      new THREE.Vector3(0.18, 1.64, 0.08),
      new THREE.Vector3(0.24, 1.46, 0.13),
      new THREE.Vector3(0.23, 1.29, 0.14),
    ]);
    const alembicCondenserGeo = trackGeo(
      clampGeoVertexColors(
        bakeSculptedGeo(
          toFacetedNonIndexed(new THREE.TubeGeometry(condenserCurve, 14, 0.016, 6, false)),
          BRASS_BASE,
          BRASS_RIM,
          { aoStrength: 0.18, metallicSpec: 0.52 },
        ),
        1.25,
      ),
    );
    const alembicGlassMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    );

    // ---- 5. Hearth Sanctuary Brazier (`hearth_brazier`, top Y = 13/16 = 0.8125) ----
    const hearthBowlGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.20, 0.81),
          new THREE.Vector2(0.28, 0.86),
          new THREE.Vector2(0.36, 0.97),
          new THREE.Vector2(0.39, 1.03),
          new THREE.Vector2(0.34, 1.04),
          new THREE.Vector2(0.24, 0.92),
          new THREE.Vector2(0.08, 0.88),
        ],
        10,
        FORGED_IRON_BASE,
        BRONZE_RIM,
        { aoStrength: 0.28, metallicSpec: 0.46 },
      ),
    );
    const hearthClawGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.28, 0.032, 0.075, -0.02, 0.01, 6, 4, FORGED_IRON_BASE, BRONZE_RIM),
        1.25,
      ),
    );
    const hearthEmberBedGeo = trackGeo(buildFacetedCrystalGeo(0.18, 0.11, 6));
    const hearthFlameBladeGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedPlateGeo(0.11, 0.38, 0.035, 0.016, CRYSTAL_SHADE_BASE, CRYSTAL_SHADE_RIM, {
          taperBot: 0.35,
          flareOut: 0.08,
        }),
        1.0,
      ),
    );

    // ---- 6. Whetstone Grinding Post (`whetstone_post`, top Y = 14/16 = 0.875) ----
    const whetBaseGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.872, rx: 0.36, rz: 0.30, sideFlare: 0.06 },
            { y: 0.915, rx: 0.34, rz: 0.28, sideFlare: 0.08 },
          ],
          6,
          DARK_TIMBER_BASE,
          TIMBER_RIM,
          { aoStrength: 0.24, metallicSpec: 0.14 },
        ),
        1.25,
      ),
    );
    const whetBracketGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.91, rx: 0.032, rz: 0.14, sideFlare: 0.10 },
            { y: 1.06, rx: 0.028, rz: 0.10, sideFlare: 0.12 },
            { y: 1.23, rx: 0.024, rz: 0.052, sideFlare: 0.12 },
          ],
          6,
          FORGED_IRON_BASE,
          STEEL_RIM,
          { aoStrength: 0.24, metallicSpec: 0.44 },
        ),
        1.25,
      ),
    );
    const whetWheelGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.05, -0.075),
          new THREE.Vector2(0.21, -0.075),
          new THREE.Vector2(0.235, -0.048),
          new THREE.Vector2(0.235, 0.048),
          new THREE.Vector2(0.21, 0.075),
          new THREE.Vector2(0.05, 0.075),
        ],
        14,
        SANDSTONE_WHEEL_BASE,
        SANDSTONE_WHEEL_RIM,
        { aoStrength: 0.20, metallicSpec: 0.14 },
      ),
    );
    const whetHubGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, -0.22),
          new THREE.Vector2(0.026, -0.21),
          new THREE.Vector2(0.055, -0.10),
          new THREE.Vector2(0.055, 0.10),
          new THREE.Vector2(0.026, 0.21),
          new THREE.Vector2(0.004, 0.22),
        ],
        8,
        STEEL_BASE,
        STEEL_RIM,
        { metallicSpec: 0.50 },
      ),
    );
    const whetBladeGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.16, rx: 0.022, rz: 0.008, sideFlare: 0.18 },
            { y: 0.02, rx: 0.032, rz: 0.010, sideFlare: 0.22 },
            { y: 0.18, rx: 0.004, rz: 0.003 },
          ],
          4,
          STEEL_BASE,
          STEEL_RIM,
          { aoStrength: 0.16, metallicSpec: 0.58 },
        ),
        1.25,
      ),
    );

    // ---- 7. Prism Crucible (`prism_crucible`, HDR <= 1.8) ----
    const prismCollarGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.99, rx: 0.36, rz: 0.36, sideFlare: 0.08 },
            { y: 1.04, rx: 0.32, rz: 0.32, sideFlare: 0.10, frontCrest: 0.025, backCrest: 0.025 },
            { y: 1.09, rx: 0.24, rz: 0.24 },
          ],
          8,
          GOLD_BASE,
          GOLD_RIM,
          { aoStrength: 0.20, metallicSpec: 0.44 },
        ),
        1.25,
      ),
    );
    const prismProngGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.32, 0.032, 0.055, -0.02, 0.015, 6, 5, GOLD_BASE, GOLD_RIM),
        1.25,
      ),
    );
    const prismOuterGeo = trackGeo(buildFacetedCrystalGeo(0.20, 0.34, 6));
    const prismInnerGeo = trackGeo(buildFacetedCrystalGeo(0.11, 0.22, 6));
    const prismClaspGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.035, rx: 0.115, rz: 0.115, sideFlare: 0.14 },
            { y: 0.0, rx: 0.135, rz: 0.135, sideFlare: 0.18 },
            { y: 0.035, rx: 0.115, rz: 0.115, sideFlare: 0.14 },
          ],
          6,
          GOLD_BASE,
          GOLD_RIM,
          { aoStrength: 0.16, metallicSpec: 0.45 },
        ),
        1.25,
      ),
    );
    const prismRingGeo = trackGeo(
      buildSculptedTorusGeo(0.43, 0.023, 6, 12, Math.PI * 2, GOLD_BASE, GOLD_RIM, 0.46),
    );
    const prismTrackGeo = trackGeo(new THREE.TorusGeometry(0.365, 0.011, 5, 16));
    const prismNodeGeo = trackGeo(buildSparkDiamondGeo(0.036, 0.060));
    const prismOuterMat = trackMat(
      makeNormalHdrMat(0x88eeff, 1.56, {
        vertexColors: true,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    );
    const prismInnerMat = trackMat(
      makeNormalHdrMat(0xd4a8ff, 1.72, {
        vertexColors: true,
        transparent: false,
      }),
    );
    const prismGlowMat = trackMat(
      makeNormalHdrMat(0x7ae8ff, 1.70, {
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );

    // ---- 8. Eclipse Forge (`eclipse_forge`, HDR <= 1.8) ----
    const eclipseTalonGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.36, 0.038, 0.065, -0.03, 0.02, 6, 5, OBSIDIAN_DARK_BASE, OBSIDIAN_GOLD_RIM),
        1.25,
      ),
    );
    const eclipseOrbGeo = trackGeo(
      clampGeoVertexColors(
        bakeSculptedGeo(
          new THREE.IcosahedronGeometry(0.155, 1),
          OBSIDIAN_DARK_BASE,
          OBSIDIAN_ECLIPSE_RIM,
          { aoStrength: 0.34, rimPower: 1.5, rimStrength: 0.62, metallicSpec: 0.28 },
        ),
        1.25,
      ),
    );
    const eclipseRimGeo = trackGeo(new THREE.TorusGeometry(0.185, 0.013, 5, 18));
    const eclipseCoronaGeo = trackGeo(
      buildSculptedTorusGeo(0.41, 0.025, 6, 12, Math.PI * 2, GOLD_BASE, GOLD_RIM, 0.48),
    );
    const eclipseSpurGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.17, 0.024, 0.055, -0.01, 0.01, 5, 4, OBSIDIAN_DARK_BASE, GOLD_RIM),
        1.25,
      ),
    );
    const eclipseSubRingGeo = trackGeo(new THREE.TorusGeometry(0.33, 0.011, 5, 16));
    const eclipseGoldHdrMat = trackMat(
      makeNormalHdrMat(0xffbe48, 1.74, {
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
      }),
    );
    const eclipseGoldRingMat = trackMat(
      makeNormalHdrMat(0xffc24c, 1.72, {
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    const eclipseVioletHdrMat = trackMat(
      makeNormalHdrMat(0xc46aff, 1.68, {
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      }),
    );

    // ---- 9. Runeloom / Enchanting Grimoire Shrine (`runeloom`, HDR <= 1.8) ----
    const loomCollarGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.99, rx: 0.35, rz: 0.35, sideFlare: 0.08 },
            { y: 1.05, rx: 0.31, rz: 0.31, sideFlare: 0.08 },
            { y: 1.09, rx: 0.25, rz: 0.25 },
          ],
          8,
          SILVER_BASE,
          SILVER_RIM,
          { aoStrength: 0.24, metallicSpec: 0.36 },
        ),
        1.25,
      ),
    );
    const loomPostGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.38, 0.034, 0.06, -0.02, 0.015, 6, 5, SILVER_BASE, SILVER_RIM),
        1.25,
      ),
    );
    const loomFrameGeo = trackGeo(
      buildSculptedTorusGeo(0.44, 0.020, 6, 12, Math.PI * 2, SILVER_BASE, SILVER_RIM, 0.42),
    );
    const loomHexRingGeo = trackGeo(new THREE.TorusGeometry(0.35, 0.011, 5, 6));
    const loomThreadGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.68, 4, 1));
    const loomSpindleGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.25, rx: 0.006, rz: 0.006 },
            { y: -0.15, rx: 0.068, rz: 0.068, sideFlare: 0.14 },
            { y: -0.10, rx: 0.036, rz: 0.036 },
            { y: 0.0, rx: 0.028, rz: 0.028 },
            { y: 0.10, rx: 0.036, rz: 0.036 },
            { y: 0.15, rx: 0.068, rz: 0.068, sideFlare: 0.14 },
            { y: 0.25, rx: 0.006, rz: 0.006 },
          ],
          6,
          SILVER_BASE,
          SILVER_RIM,
          { aoStrength: 0.20, metallicSpec: 0.40 },
        ),
        1.25,
      ),
    );
    const loomSpindleCoreGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.105, rx: 0.044, rz: 0.044 },
            { y: 0.0, rx: 0.058, rz: 0.058, sideFlare: 0.12 },
            { y: 0.105, rx: 0.044, rz: 0.044 },
          ],
          6,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.10, metallicSpec: 0.15 },
        ),
        1.0,
      ),
    );
    const grimoireCoverGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedPlateGeo(0.15, 0.21, 0.016, 0.014, LEATHER_BASE, GOLD_RIM, {
          taperBot: 0.96,
          flareOut: 0.02,
        }),
        1.25,
      ),
    );
    const grimoirePageGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedPlateGeo(0.135, 0.19, 0.022, 0.010, PARCHMENT_BASE, PARCHMENT_RIM, {
          taperBot: 0.96,
          flareOut: 0.02,
        }),
        1.0,
      ),
    );
    const grimoireSpineGeo = trackGeo(
      buildLatheSculptedGeo(
        [
          new THREE.Vector2(0.004, -0.11),
          new THREE.Vector2(0.022, -0.10),
          new THREE.Vector2(0.020, 0.10),
          new THREE.Vector2(0.004, 0.11),
        ],
        6,
        GOLD_BASE,
        GOLD_RIM,
        { metallicSpec: 0.50 },
      ),
    );
    const loomCyanCoreMat = trackMat(
      makeNormalHdrMat(0x74d8ff, 1.72, {
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const loomCyanRingMat = trackMat(
      makeNormalHdrMat(0x74d8ff, 1.70, {
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    const loomIndigoHdrMat = trackMat(
      makeNormalHdrMat(0x9a7aff, 1.68, {
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      }),
    );

    // ---- 10. Void Kiln (`voidkiln`, HDR <= 1.8) ----
    const voidCrownGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: 0.99, rx: 0.38, rz: 0.38, sideFlare: 0.10 },
            { y: 1.06, rx: 0.34, rz: 0.34, sideFlare: 0.12, frontCrest: 0.03, backCrest: 0.03 },
            { y: 1.12, rx: 0.26, rz: 0.26 },
          ],
          6,
          BASALT_BASE,
          BASALT_VIOLET_RIM,
          { aoStrength: 0.30, metallicSpec: 0.28 },
        ),
        1.25,
      ),
    );
    const voidHornGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.76, 0.068, -0.15, -0.05, 0.04, 7, 5, BASALT_BASE, BASALT_VIOLET_RIM),
        1.25,
      ),
    );
    const voidSpurGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.28, 0.036, 0.09, -0.02, 0.02, 5, 4, BASALT_BASE, BASALT_VIOLET_RIM),
        1.25,
      ),
    );
    const voidOrbGeo = trackGeo(
      clampGeoVertexColors(
        bakeSculptedGeo(
          new THREE.IcosahedronGeometry(0.165, 1),
          VOID_CORE_BASE,
          VOID_CORE_RIM,
          { aoStrength: 0.38, rimPower: 1.45, rimStrength: 0.68, metallicSpec: 0.22 },
        ),
        1.25,
      ),
    );
    const voidVeilGeo = trackGeo(new THREE.IcosahedronGeometry(0.195, 1));
    const voidAccretionGeo = trackGeo(new THREE.TorusGeometry(0.285, 0.013, 5, 18));
    const voidVioletShardMat = trackMat(
      makeNormalHdrMat(0xc85eff, 1.72, {
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const voidVioletRingMat = trackMat(
      makeNormalHdrMat(0xc85eff, 1.70, {
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    const voidVeilMat = trackMat(
      makeNormalHdrMat(0xb44cff, 1.62, {
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
    );

    // ---- 11. Ember Forge (`emberforge`, HDR <= 1.8) ----
    const emberRibGeo = trackGeo(
      clampGeoVertexColors(
        buildCurvedHornGeo(0.46, 0.042, -0.075, -0.02, 0.02, 6, 5, IRON_BASE, BRONZE_RIM),
        1.25,
      ),
    );
    const emberBrazierGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.065, rx: 0.36, rz: 0.36, sideFlare: 0.10 },
            { y: 0.0, rx: 0.43, rz: 0.43, sideFlare: 0.14, frontCrest: 0.03, backCrest: 0.03 },
            { y: 0.055, rx: 0.39, rz: 0.39, sideFlare: 0.10 },
          ],
          8,
          IRON_BASE,
          BRONZE_RIM,
          { capTop: false, capBottom: false, aoStrength: 0.24, metallicSpec: 0.40 },
        ),
        1.25,
      ),
    );
    const emberFiligreeGeo = trackGeo(new THREE.TorusGeometry(0.365, 0.013, 5, 16));
    const emberCrystalGeo = trackGeo(buildFacetedCrystalGeo(0.185, 0.31, 6));
    const emberClaspGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.045, rx: 0.175, rz: 0.175, sideFlare: 0.16 },
            { y: 0.0, rx: 0.205, rz: 0.205, sideFlare: 0.20 },
            { y: 0.045, rx: 0.175, rz: 0.175, sideFlare: 0.16 },
          ],
          6,
          IRON_BASE,
          BRONZE_RIM,
          { aoStrength: 0.22, metallicSpec: 0.42 },
        ),
        1.25,
      ),
    );
    const emberCrystalMat = trackMat(
      makeNormalHdrMat(0xff9a28, 1.74, {
        vertexColors: true,
        transparent: false,
      }),
    );
    const emberGlowMat = trackMat(
      makeNormalHdrMat(0xffb440, 1.72, {
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );

    return {
      geos,
      mats,
      sculptedMat,
      runeHaloDiscGeo,
      sparkDiamondGeo,
      benchTopGeo,
      benchViseJawGeo,
      benchViseScrewGeo,
      benchViseHandleGeo,
      benchCaliperArmGeo,
      benchCaliperPivotGeo,
      benchScrollGeo,
      benchScrollCapGeo,
      benchScrollTieGeo,
      benchCrystalStandGeo,
      benchCrystalGeo,
      benchCompassRingGeo,
      anvilBaseGeo,
      anvilFaceGeo,
      anvilHornGeo,
      anvilHeelGeo,
      anvilBladeGeo,
      anvilTangGeo,
      anvilHammerHaftGeo,
      anvilHammerHeadGeo,
      anvilTongArmGeo,
      furnaceDomeGeo,
      furnaceStrapGeo,
      furnaceArchGeo,
      furnaceGrateBarGeo,
      furnaceCoreGeo,
      furnaceChimneyGeo,
      furnaceShimmerRingGeo,
      alembicLegGeo,
      alembicRingGeo,
      alembicBurnerGeo,
      alembicFlaskMainGeo,
      alembicFlaskSideGeo,
      alembicElixirMainGeo,
      alembicElixirSideGeo,
      alembicCondenserGeo,
      alembicGlassMat,
      hearthBowlGeo,
      hearthClawGeo,
      hearthEmberBedGeo,
      hearthFlameBladeGeo,
      whetBaseGeo,
      whetBracketGeo,
      whetWheelGeo,
      whetHubGeo,
      whetBladeGeo,
      prismCollarGeo,
      prismProngGeo,
      prismOuterGeo,
      prismInnerGeo,
      prismClaspGeo,
      prismRingGeo,
      prismTrackGeo,
      prismNodeGeo,
      prismOuterMat,
      prismInnerMat,
      prismGlowMat,
      eclipseTalonGeo,
      eclipseOrbGeo,
      eclipseRimGeo,
      eclipseCoronaGeo,
      eclipseSpurGeo,
      eclipseSubRingGeo,
      eclipseGoldHdrMat,
      eclipseGoldRingMat,
      eclipseVioletHdrMat,
      loomCollarGeo,
      loomPostGeo,
      loomFrameGeo,
      loomHexRingGeo,
      loomThreadGeo,
      loomSpindleGeo,
      loomSpindleCoreGeo,
      grimoireCoverGeo,
      grimoirePageGeo,
      grimoireSpineGeo,
      loomCyanCoreMat,
      loomCyanRingMat,
      loomIndigoHdrMat,
      voidCrownGeo,
      voidHornGeo,
      voidSpurGeo,
      voidOrbGeo,
      voidVeilGeo,
      voidAccretionGeo,
      voidVioletShardMat,
      voidVioletRingMat,
      voidVeilMat,
      emberRibGeo,
      emberBrazierGeo,
      emberFiligreeGeo,
      emberCrystalGeo,
      emberClaspGeo,
      emberCrystalMat,
      emberGlowMat,
    };
  }

  // --------------------------------------------------------------------------
  // Pooled Topper Rig Builders (11 Distinct Sculpted Archetypes)
  // --------------------------------------------------------------------------

  private createSlot(kind: StationKind): StationSlot {
    const archetype = STATION_ARCHETYPE_BY_KIND[kind];
    const root = new THREE.Group();
    root.name = `station_${kind}`;
    root.visible = false;
    root.frustumCulled = false;

    let parts: StationParts;
    switch (archetype) {
      case 'workbench':
        parts = { archetype, p: this.populateWorkbench(root, kind) };
        break;
      case 'anvil':
        parts = { archetype, p: this.populateAnvil(root) };
        break;
      case 'furnace':
        parts = { archetype, p: this.populateFurnace(root, kind === 'furnace_lit') };
        break;
      case 'alchemy':
        parts = { archetype, p: this.populateAlchemy(root) };
        break;
      case 'hearth':
        parts = { archetype, p: this.populateHearth(root) };
        break;
      case 'whetstone':
        parts = { archetype, p: this.populateWhetstone(root) };
        break;
      case 'prism_crucible':
        parts = { archetype, p: this.populatePrismCrucible(root) };
        break;
      case 'eclipse_forge':
        parts = { archetype, p: this.populateEclipseForge(root) };
        break;
      case 'enchanting':
        parts = { archetype, p: this.populateRuneloom(root) };
        break;
      case 'voidkiln':
        parts = { archetype, p: this.populateVoidkiln(root) };
        break;
      case 'emberforge':
        parts = { archetype, p: this.populateEmberforge(root) };
        break;
    }

    this.group.add(root);
    const slot: StationSlot = {
      kind,
      archetype,
      active: false,
      inRange: true,
      dim: 0,
      x: 0,
      y: 0,
      z: 0,
      wx: 0.5,
      wy: 0,
      wz: 0.5,
      phase: 0,
      proximity: 0,
      proxPhase: 0,
      root,
      parts,
    };
    this.pools[kind].push(slot);
    this.allSlots.push(slot);
    return slot;
  }

  private populateWorkbench(root: THREE.Group, kind: StationKind): WorkbenchParts {
    const a = this.assets;
    const pal = BENCH_HDR_PALETTE[kind] ?? BENCH_HDR_PALETTE.workbench;

    // Chamfered timber tabletop collar
    const top = new THREE.Mesh(a.benchTopGeo, a.sculptedMat);
    top.frustumCulled = false;
    root.add(top);

    // Angled iron woodworking vise at front-left edge
    const viseGroup = new THREE.Group();
    viseGroup.position.set(-0.28, 1.03, 0.495);
    viseGroup.rotation.y = -0.14;
    viseGroup.frustumCulled = false;
    const jaw = new THREE.Mesh(a.benchViseJawGeo, a.sculptedMat);
    jaw.rotation.x = 0.16;
    jaw.frustumCulled = false;
    const screw = new THREE.Mesh(a.benchViseScrewGeo, a.sculptedMat);
    screw.rotation.x = Math.PI * 0.5;
    screw.position.set(0, -0.02, 0.01);
    screw.frustumCulled = false;
    const viseHandle = new THREE.Mesh(a.benchViseHandleGeo, a.sculptedMat);
    viseHandle.position.set(0, -0.02, 0.13);
    viseHandle.rotation.z = 0.65;
    viseHandle.frustumCulled = false;
    viseGroup.add(jaw, screw, viseHandle);
    root.add(viseGroup);

    // Brass outside calipers resting diagonally on right tabletop
    const caliperGroup = new THREE.Group();
    caliperGroup.position.set(0.22, 1.058, 0.22);
    caliperGroup.rotation.y = 0.48;
    caliperGroup.frustumCulled = false;
    const pivot = new THREE.Mesh(a.benchCaliperPivotGeo, a.sculptedMat);
    pivot.frustumCulled = false;
    const armL = new THREE.Mesh(a.benchCaliperArmGeo, a.sculptedMat);
    armL.rotation.set(Math.PI * 0.5, 0, 0.36);
    armL.position.set(-0.01, 0.012, 0);
    armL.frustumCulled = false;
    const armR = new THREE.Mesh(a.benchCaliperArmGeo, a.sculptedMat);
    armR.rotation.set(Math.PI * 0.5, 0, -0.36);
    armR.scale.x = -1;
    armR.position.set(0.01, 0.012, 0);
    armR.frustumCulled = false;
    caliperGroup.add(pivot, armL, armR);
    root.add(caliperGroup);

    // Rolled blueprint scroll with brass rod end-caps & leather ribbon
    const scrollGroup = new THREE.Group();
    scrollGroup.position.set(-0.20, 1.102, -0.20);
    scrollGroup.rotation.set(0, 0.38, Math.PI * 0.5);
    scrollGroup.frustumCulled = false;
    const scrollBody = new THREE.Mesh(a.benchScrollGeo, a.sculptedMat);
    scrollBody.frustumCulled = false;
    const capA = new THREE.Mesh(a.benchScrollCapGeo, a.sculptedMat);
    capA.position.y = 0.185;
    capA.frustumCulled = false;
    const capB = new THREE.Mesh(a.benchScrollCapGeo, a.sculptedMat);
    capB.position.y = -0.185;
    capB.rotation.z = Math.PI;
    capB.frustumCulled = false;
    const tie = new THREE.Mesh(a.benchScrollTieGeo, a.sculptedMat);
    tie.rotation.x = Math.PI * 0.5;
    tie.frustumCulled = false;
    scrollGroup.add(scrollBody, capA, capB, tie);
    root.add(scrollGroup);

    // Turned brass socket + hovering glowing drafting crystal + inclined compass ring
    const stand = new THREE.Mesh(a.benchCrystalStandGeo, a.sculptedMat);
    stand.position.set(0.11, 1.052, -0.10);
    stand.frustumCulled = false;
    root.add(stand);

    const crystalMat = this.trackMat(makeRgbHdrMat(pal.primary, 0.84, { vertexColors: true }));
    const crystalGroup = new THREE.Group();
    crystalGroup.position.set(0.11, 1.36, -0.10);
    crystalGroup.frustumCulled = false;
    const crystalMesh = new THREE.Mesh(a.benchCrystalGeo, crystalMat);
    crystalMesh.frustumCulled = false;
    crystalMesh.renderOrder = 5;
    const compassRing = new THREE.Mesh(a.benchCompassRingGeo, a.sculptedMat);
    compassRing.rotation.x = Math.PI * 0.42;
    compassRing.frustumCulled = false;
    crystalGroup.add(crystalMesh, compassRing);
    root.add(crystalGroup);

    return { crystalGroup, crystalMesh, compassRing, viseHandle, crystalMat, primaryRgb: pal.primary };
  }

  private populateAnvil(root: THREE.Group): AnvilParts {
    const a = this.assets;

    // Classic horned steel blacksmith anvil perched on top
    const base = new THREE.Mesh(a.anvilBaseGeo, a.sculptedMat);
    base.frustumCulled = false;
    const face = new THREE.Mesh(a.anvilFaceGeo, a.sculptedMat);
    face.frustumCulled = false;
    const horn = new THREE.Mesh(a.anvilHornGeo, a.sculptedMat);
    horn.position.set(0.20, 1.255, 0);
    horn.rotation.z = -Math.PI * 0.46;
    horn.frustumCulled = false;
    const heel = new THREE.Mesh(a.anvilHeelGeo, a.sculptedMat);
    heel.position.set(-0.20, 1.255, 0);
    heel.rotation.z = Math.PI * 0.5;
    heel.frustumCulled = false;
    root.add(base, face, horn, heel);

    // Glowing red-hot forged blade resting diagonally across the anvil face
    const bladeMat = this.trackMat(makeRgbHdrMat([1.76, 0.62, 0.14], 0.84, { vertexColors: true }));
    const hotBlade = new THREE.Mesh(a.anvilBladeGeo, bladeMat);
    hotBlade.position.set(0.03, 1.332, 0.01);
    hotBlade.rotation.set(Math.PI * 0.5, 0.32, Math.PI * 0.5);
    hotBlade.frustumCulled = false;
    hotBlade.renderOrder = 5;
    const tang = new THREE.Mesh(a.anvilTangGeo, a.sculptedMat);
    tang.position.set(0, -0.24, 0);
    tang.frustumCulled = false;
    hotBlade.add(tang);
    root.add(hotBlade);

    // Cross-peen blacksmith hammer resting beside the anvil foot
    const hammerGroup = new THREE.Group();
    hammerGroup.position.set(-0.24, 1.035, 0.28);
    hammerGroup.rotation.set(Math.PI * 0.48, 0.42, -0.65);
    hammerGroup.frustumCulled = false;
    const haft = new THREE.Mesh(a.anvilHammerHaftGeo, a.sculptedMat);
    haft.frustumCulled = false;
    const head = new THREE.Mesh(a.anvilHammerHeadGeo, a.sculptedMat);
    head.position.set(0, 0.125, 0);
    head.rotation.z = Math.PI * 0.5;
    head.frustumCulled = false;
    hammerGroup.add(haft, head);
    root.add(hammerGroup);

    // Forged blacksmith tongs resting on the right flank
    const tongsGroup = new THREE.Group();
    tongsGroup.position.set(0.22, 1.028, 0.28);
    tongsGroup.rotation.y = -0.58;
    tongsGroup.frustumCulled = false;
    const tongA = new THREE.Mesh(a.anvilTongArmGeo, a.sculptedMat);
    tongA.rotation.set(Math.PI * 0.5, 0, 0.14);
    tongA.frustumCulled = false;
    const tongB = new THREE.Mesh(a.anvilTongArmGeo, a.sculptedMat);
    tongB.rotation.set(Math.PI * 0.5, 0, -0.14);
    tongB.scale.x = -1;
    tongB.frustumCulled = false;
    tongsGroup.add(tongA, tongB);
    root.add(tongsGroup);

    // 6 animated rising forge sparks
    const sparkMat = this.trackMat(
      makeRgbHdrMat([1.78, 1.18, 0.34], 0.86, { vertexColors: true, transparent: true, opacity: 0.92 }),
    );
    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(a.sparkDiamondGeo, sparkMat);
      sp.frustumCulled = false;
      sp.renderOrder = 5;
      root.add(sp);
      sparks.push(sp);
    }

    return { hotBlade, bladeMat, sparkMat, sparks };
  }

  private populateFurnace(root: THREE.Group, lit: boolean): FurnaceParts {
    const a = this.assets;

    // Domed stone-and-iron crucible hood + 4 forged-iron meridian straps
    const dome = new THREE.Mesh(a.furnaceDomeGeo, a.sculptedMat);
    dome.frustumCulled = false;
    root.add(dome);
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5 + Math.PI * 0.25;
      const strap = new THREE.Mesh(a.furnaceStrapGeo, a.sculptedMat);
      strap.position.set(Math.cos(ang) * 0.40, 1.03, Math.sin(ang) * 0.40);
      strap.rotation.y = -ang;
      strap.rotation.z = 0.32;
      strap.frustumCulled = false;
      root.add(strap);
    }

    // Arched fire-grate mouth & vertical iron grate bars (+Z front)
    const arch = new THREE.Mesh(a.furnaceArchGeo, a.sculptedMat);
    arch.position.set(0, 1.045, 0.415);
    arch.frustumCulled = false;
    root.add(arch);
    for (let b = -1; b <= 1; b++) {
      const bar = new THREE.Mesh(a.furnaceGrateBarGeo, a.sculptedMat);
      bar.position.set(b * 0.068, 1.02, 0.43);
      bar.frustumCulled = false;
      root.add(bar);
    }

    // Pulsing warm ember hearth core behind the grate
    const coreMat = this.trackMat(
      makeRgbHdrMat(lit ? [1.76, 0.88, 0.22] : [0.58, 0.22, 0.08], 0.84, { vertexColors: true }),
    );
    const coreMesh = new THREE.Mesh(a.furnaceCoreGeo, coreMat);
    coreMesh.position.set(0, 0.01, 0.35);
    coreMesh.scale.set(1.06, 1.0, 0.65);
    coreMesh.frustumCulled = false;
    coreMesh.renderOrder = 5;
    root.add(coreMesh);

    // Twin iron chimney pipes
    for (let s = -1; s <= 1; s += 2) {
      const pipe = new THREE.Mesh(a.furnaceChimneyGeo, a.sculptedMat);
      pipe.position.set(s * 0.21, 1.32, -0.06);
      pipe.rotation.z = -s * 0.08;
      pipe.frustumCulled = false;
      root.add(pipe);
    }

    // Rising heat-shimmer rings & chimney ember motes
    const shimmerMat = this.trackMat(
      makeRgbHdrMat(lit ? [1.70, 1.14, 0.42] : [0.72, 0.56, 0.44], 0.80, {
        transparent: true,
        opacity: lit ? 0.64 : 0.30,
        depthWrite: false,
      }),
    );
    const shimmerRings: THREE.Mesh[] = [];
    for (let r = 0; r < 2; r++) {
      const ring = new THREE.Mesh(a.furnaceShimmerRingGeo, shimmerMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.frustumCulled = false;
      ring.renderOrder = 5;
      root.add(ring);
      shimmerRings.push(ring);
    }

    const motes: THREE.Mesh[] = [];
    for (let m = 0; m < 4; m++) {
      const mote = new THREE.Mesh(a.sparkDiamondGeo, coreMat);
      mote.frustumCulled = false;
      mote.renderOrder = 5;
      root.add(mote);
      motes.push(mote);
    }

    return { lit, coreMesh, coreMat, shimmerMat, shimmerRings, motes };
  }

  private populateAlchemy(root: THREE.Group): AlchemyParts {
    const a = this.assets;

    // Sculpted brass tripod alembic (3 splayed curved brass legs + burner ring + spirit lamp)
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
      const leg = new THREE.Mesh(a.alembicLegGeo, a.sculptedMat);
      leg.position.set(-0.04 + Math.cos(ang) * 0.23, 1.0, -0.02 + Math.sin(ang) * 0.23);
      leg.rotation.y = -ang;
      leg.rotation.z = 0.28;
      leg.frustumCulled = false;
      root.add(leg);
    }
    const ring = new THREE.Mesh(a.alembicRingGeo, a.sculptedMat);
    ring.position.set(-0.04, 1.24, -0.02);
    ring.rotation.x = Math.PI * 0.5;
    ring.frustumCulled = false;
    const burner = new THREE.Mesh(a.alembicBurnerGeo, a.sculptedMat);
    burner.position.set(-0.04, 0, -0.02);
    burner.frustumCulled = false;
    root.add(ring, burner);

    // Primary faceted crystal retort flask + bubbling emerald elixir core
    const emeraldMat = this.trackMat(makeRgbHdrMat([0.28, 1.72, 0.96], 0.84, { vertexColors: true }));
    const mainFlask = new THREE.Mesh(a.alembicFlaskMainGeo, a.alembicGlassMat);
    mainFlask.position.set(-0.04, 1.21, -0.02);
    mainFlask.frustumCulled = false;
    mainFlask.renderOrder = 6;
    const emeraldCore = new THREE.Mesh(a.alembicElixirMainGeo, emeraldMat);
    emeraldCore.position.set(-0.04, 1.33, -0.02);
    emeraldCore.frustumCulled = false;
    emeraldCore.renderOrder = 5;
    root.add(emeraldCore, mainFlask);

    // Secondary receiving crystal flask + bubbling violet elixir core
    const violetMat = this.trackMat(makeRgbHdrMat([1.36, 0.44, 1.76], 0.84, { vertexColors: true }));
    const sideFlask = new THREE.Mesh(a.alembicFlaskSideGeo, a.alembicGlassMat);
    sideFlask.position.set(0.23, 1.05, 0.14);
    sideFlask.frustumCulled = false;
    sideFlask.renderOrder = 6;
    const violetCore = new THREE.Mesh(a.alembicElixirSideGeo, violetMat);
    violetCore.position.set(0.23, 1.15, 0.14);
    violetCore.frustumCulled = false;
    violetCore.renderOrder = 5;
    root.add(violetCore, sideFlask);

    // Arched brass condenser coil connecting retort neck to receiving flask
    const condenser = new THREE.Mesh(a.alembicCondenserGeo, a.sculptedMat);
    condenser.frustumCulled = false;
    root.add(condenser);

    // Gentle spirit-lamp flame under main retort
    const burnerFlame = new THREE.Mesh(a.sparkDiamondGeo, emeraldMat);
    burnerFlame.position.set(-0.04, 1.175, -0.02);
    burnerFlame.frustumCulled = false;
    burnerFlame.renderOrder = 5;
    root.add(burnerFlame);

    // 4 orbiting herbal/alchemical motes
    const motes: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const mote = new THREE.Mesh(a.sparkDiamondGeo, i % 2 === 0 ? emeraldMat : violetMat);
      mote.frustumCulled = false;
      mote.renderOrder = 5;
      root.add(mote);
      motes.push(mote);
    }

    return { emeraldCore, violetCore, burnerFlame, emeraldMat, violetMat, motes };
  }

  private populateHearth(root: THREE.Group): HearthParts {
    const a = this.assets;

    // Fluted wrought-iron sanctuary brazier bowl + 4 claw supports on y = 0.8125
    const bowl = new THREE.Mesh(a.hearthBowlGeo, a.sculptedMat);
    bowl.frustumCulled = false;
    root.add(bowl);
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5 + Math.PI * 0.25;
      const claw = new THREE.Mesh(a.hearthClawGeo, a.sculptedMat);
      claw.position.set(Math.cos(ang) * 0.30, 0.84, Math.sin(ang) * 0.30);
      claw.rotation.y = -ang + Math.PI * 0.5;
      claw.rotation.z = -0.24;
      claw.frustumCulled = false;
      root.add(claw);
    }

    // Pulsing warm sanctuary rune circle halo
    const runeHaloMat = this.trackMat(
      makeRuneHaloShaderMat([0.14, 0.05, 0.02], [1.74, 1.02, 0.28], [1.68, 1.44, 0.56], 8),
    );
    const halo = new THREE.Mesh(a.runeHaloDiscGeo, runeHaloMat);
    halo.position.set(0, 0.86, 0);
    halo.rotation.x = -Math.PI * 0.5;
    halo.frustumCulled = false;
    halo.renderOrder = 4;
    root.add(halo);

    // Glowing ember heartwood core (deep molten orange-crimson for flame contrast)
    const coreMat = this.trackMat(makeRgbHdrMat([1.68, 0.46, 0.10], 0.85, { vertexColors: true }));
    const emberCore = new THREE.Mesh(a.hearthEmberBedGeo, coreMat);
    emberCore.position.set(0, 0.99, 0);
    emberCore.frustumCulled = false;
    emberCore.renderOrder = 5;
    root.add(emberCore);

    // 3 swaying sculpted flame-tongue petals rising proudly above the brazier bowl
    const flameMat = this.trackMat(
      makeRgbHdrMat([1.76, 1.28, 0.36], 0.84, {
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    const flameGroup = new THREE.Group();
    flameGroup.position.set(0, 1.21, 0);
    flameGroup.frustumCulled = false;
    const flames: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const fl = new THREE.Mesh(a.hearthFlameBladeGeo, flameMat);
      fl.position.set(Math.cos(ang) * 0.06, 0, Math.sin(ang) * 0.06);
      fl.rotation.y = -ang;
      fl.frustumCulled = false;
      fl.renderOrder = 5;
      flameGroup.add(fl);
      flames.push(fl);
    }
    root.add(flameGroup);

    // 5 rising golden sanctuary hearth sparks
    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(a.sparkDiamondGeo, flameMat);
      sp.frustumCulled = false;
      sp.renderOrder = 5;
      root.add(sp);
      sparks.push(sp);
    }

    return { emberCore, flameGroup, flames, sparks, coreMat, flameMat, runeHaloMat };
  }

  private populateWhetstone(root: THREE.Group): WhetstoneParts {
    const a = this.assets;

    const base = new THREE.Mesh(a.whetBaseGeo, a.sculptedMat);
    base.frustumCulled = false;
    root.add(base);

    for (let s = -1; s <= 1; s += 2) {
      const br = new THREE.Mesh(a.whetBracketGeo, a.sculptedMat);
      br.position.set(s * 0.145, 0, 0);
      br.frustumCulled = false;
      root.add(br);
    }

    // Rotating beveled sandstone grindstone wheel + steel axle hub
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 1.22, 0);
    wheelGroup.frustumCulled = false;
    const wheel = new THREE.Mesh(a.whetWheelGeo, a.sculptedMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.frustumCulled = false;
    const hub = new THREE.Mesh(a.whetHubGeo, a.sculptedMat);
    hub.rotation.z = Math.PI * 0.5;
    hub.frustumCulled = false;
    wheelGroup.add(wheel, hub);
    root.add(wheelGroup);

    // Resting steel blade angled against the wheel rim
    const blade = new THREE.Mesh(a.whetBladeGeo, a.sculptedMat);
    blade.position.set(0.0, 1.44, 0.18);
    blade.rotation.set(-0.92, 0.12, 0.08);
    blade.frustumCulled = false;
    root.add(blade);

    // 4 tangential sharpening sparks
    const sparkMat = this.trackMat(
      makeRgbHdrMat([1.76, 1.46, 0.64], 0.84, { vertexColors: true, transparent: true, opacity: 0.92 }),
    );
    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(a.sparkDiamondGeo, sparkMat);
      sp.frustumCulled = false;
      sp.renderOrder = 5;
      root.add(sp);
      sparks.push(sp);
    }

    return { wheelGroup, sparks, sparkMat };
  }

  private populatePrismCrucible(root: THREE.Group): PrismParts {
    const a = this.assets;

    const collar = new THREE.Mesh(a.prismCollarGeo, a.sculptedMat);
    collar.frustumCulled = false;
    root.add(collar);

    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5 + Math.PI * 0.25;
      const prong = new THREE.Mesh(a.prismProngGeo, a.sculptedMat);
      prong.position.set(Math.cos(ang) * 0.30, 1.03, Math.sin(ang) * 0.30);
      prong.rotation.y = -ang + Math.PI * 0.5;
      prong.rotation.z = -0.18;
      prong.frustumCulled = false;
      root.add(prong);
    }

    // Pulsing arcane rune circle halo
    const runeHaloMat = this.trackMat(
      makeRuneHaloShaderMat([0.04, 0.08, 0.14], [0.56, 1.66, 1.78], [1.46, 1.18, 1.76], 6),
    );
    const halo = new THREE.Mesh(a.runeHaloDiscGeo, runeHaloMat);
    halo.position.set(0, 1.11, 0);
    halo.rotation.x = -Math.PI * 0.5;
    halo.frustumCulled = false;
    halo.renderOrder = 4;
    root.add(halo);

    const accentMat = this.trackMat(makeRgbHdrMat([1.48, 1.18, 1.76], 0.86, { vertexColors: true }));

    // Counter-rotating outer faceted refraction prism
    const outerCrystal = new THREE.Mesh(a.prismOuterGeo, a.prismOuterMat);
    outerCrystal.position.set(0, 1.54, 0);
    outerCrystal.frustumCulled = false;
    outerCrystal.renderOrder = 5;
    root.add(outerCrystal);

    // Inner counter-rotating refraction core + gilded waist clasp
    const innerCore = new THREE.Group();
    innerCore.position.set(0, 1.54, 0);
    innerCore.frustumCulled = false;
    const innerShard = new THREE.Mesh(a.prismInnerGeo, accentMat);
    const innerClasp = new THREE.Mesh(a.prismClaspGeo, a.sculptedMat);
    innerShard.frustumCulled = false;
    innerClasp.frustumCulled = false;
    innerShard.renderOrder = 4;
    innerCore.add(innerShard, innerClasp);
    root.add(innerCore);

    // Gilded astrolabe calibration ring + luminous vernier track + 4 cardinal calibration nodes
    const calibRing = new THREE.Group();
    calibRing.position.set(0, 1.54, 0);
    calibRing.frustumCulled = false;
    const goldRing = new THREE.Mesh(a.prismRingGeo, a.sculptedMat);
    goldRing.rotation.x = Math.PI * 0.5;
    goldRing.frustumCulled = false;
    const track = new THREE.Mesh(a.prismTrackGeo, a.prismGlowMat);
    track.rotation.x = Math.PI * 0.5;
    track.frustumCulled = false;
    track.renderOrder = 5;
    calibRing.add(goldRing, track);
    for (let n = 0; n < 4; n++) {
      const ang = n * Math.PI * 0.5;
      const node = new THREE.Mesh(a.prismNodeGeo, accentMat);
      node.position.set(Math.cos(ang) * 0.43, 0, Math.sin(ang) * 0.43);
      node.frustumCulled = false;
      node.renderOrder = 5;
      calibRing.add(node);
    }
    root.add(calibRing);

    // 3 orbiting prismatic satellite facets
    const satellites = new THREE.Group();
    satellites.position.set(0, 1.54, 0);
    satellites.frustumCulled = false;
    for (let s = 0; s < 3; s++) {
      const ang = (s * Math.PI * 2) / 3;
      const shard = new THREE.Mesh(a.prismNodeGeo, a.prismGlowMat);
      shard.position.set(Math.cos(ang) * 0.29, (s - 1) * 0.06, Math.sin(ang) * 0.29);
      shard.scale.setScalar(0.85);
      shard.frustumCulled = false;
      shard.renderOrder = 5;
      satellites.add(shard);
    }
    root.add(satellites);

    return { outerCrystal, innerCore, calibRing, satellites, runeHaloMat, accentMat };
  }

  private populateEclipseForge(root: THREE.Group): EclipseParts {
    const a = this.assets;

    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5 + Math.PI * 0.25;
      const talon = new THREE.Mesh(a.eclipseTalonGeo, a.sculptedMat);
      talon.position.set(Math.cos(ang) * 0.34, 1.0, Math.sin(ang) * 0.34);
      talon.rotation.y = -ang + Math.PI * 0.5;
      talon.rotation.z = -0.22;
      talon.frustumCulled = false;
      root.add(talon);
    }

    const accentMat = this.trackMat(
      makeRgbHdrMat([1.76, 1.32, 0.46], 0.86, { vertexColors: true, transparent: true, opacity: 0.94 }),
    );

    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, 1.56, 0);
    orbGroup.frustumCulled = false;
    const orb = new THREE.Mesh(a.eclipseOrbGeo, a.sculptedMat);
    orb.frustumCulled = false;
    const rim = new THREE.Mesh(a.eclipseRimGeo, a.eclipseGoldRingMat);
    rim.rotation.x = Math.PI * 0.42;
    rim.frustumCulled = false;
    rim.renderOrder = 5;
    orbGroup.add(orb, rim);
    root.add(orbGroup);

    const coronaRing = new THREE.Group();
    coronaRing.position.set(0, 1.56, 0);
    coronaRing.frustumCulled = false;
    const corona = new THREE.Mesh(a.eclipseCoronaGeo, a.sculptedMat);
    corona.rotation.x = Math.PI * 0.5;
    corona.frustumCulled = false;
    coronaRing.add(corona);
    for (let s = 0; s < 8; s++) {
      const ang = (s * Math.PI * 2) / 8;
      const spur = new THREE.Mesh(a.eclipseSpurGeo, a.sculptedMat);
      spur.position.set(Math.cos(ang) * 0.41, 0, Math.sin(ang) * 0.41);
      spur.rotation.y = -ang + Math.PI * 0.5;
      spur.rotation.z = -1.25;
      spur.frustumCulled = false;
      coronaRing.add(spur);
    }
    root.add(coronaRing);

    const subRing = new THREE.Mesh(a.eclipseSubRingGeo, a.eclipseVioletHdrMat);
    subRing.position.set(0, 1.56, 0);
    subRing.rotation.set(1.02, 0, -0.35);
    subRing.frustumCulled = false;
    subRing.renderOrder = 5;
    root.add(subRing);

    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const sparkMat = i % 2 === 0 ? accentMat : a.eclipseVioletHdrMat;
      const spark = new THREE.Mesh(a.sparkDiamondGeo, sparkMat);
      spark.frustumCulled = false;
      spark.renderOrder = 5;
      root.add(spark);
      sparks.push(spark);
    }

    return { orbGroup, coronaRing, subRing, sparks, accentMat };
  }

  private populateRuneloom(root: THREE.Group): RuneloomParts {
    const a = this.assets;

    const collar = new THREE.Mesh(a.loomCollarGeo, a.sculptedMat);
    collar.frustumCulled = false;
    root.add(collar);
    for (let i = 0; i < 2; i++) {
      const ang = i * Math.PI;
      const post = new THREE.Mesh(a.loomPostGeo, a.sculptedMat);
      post.position.set(Math.cos(ang) * 0.34, 1.02, Math.sin(ang) * 0.34);
      post.rotation.y = -ang + Math.PI * 0.5;
      post.rotation.z = -0.18;
      post.frustumCulled = false;
      root.add(post);
    }

    // Pulsing arcane rune circle halo
    const runeHaloMat = this.trackMat(
      makeRuneHaloShaderMat([0.04, 0.05, 0.14], [0.56, 1.56, 1.78], [1.14, 0.84, 1.76], 6),
    );
    const halo = new THREE.Mesh(a.runeHaloDiscGeo, runeHaloMat);
    halo.position.set(0, 1.11, 0);
    halo.rotation.x = -Math.PI * 0.5;
    halo.frustumCulled = false;
    halo.renderOrder = 4;
    root.add(halo);

    // Taut glowing rune-weave geometric astrolabe ring + outer silver frame + 6 warp threads
    const weaveGroup = new THREE.Group();
    weaveGroup.position.set(0, 1.50, 0);
    weaveGroup.frustumCulled = false;

    const frame = new THREE.Mesh(a.loomFrameGeo, a.sculptedMat);
    frame.rotation.x = Math.PI * 0.5;
    frame.frustumCulled = false;
    weaveGroup.add(frame);

    const hexA = new THREE.Mesh(a.loomHexRingGeo, a.loomCyanRingMat);
    hexA.rotation.x = Math.PI * 0.5;
    hexA.frustumCulled = false;
    hexA.renderOrder = 5;
    weaveGroup.add(hexA);

    const hexB = new THREE.Mesh(a.loomHexRingGeo, a.loomIndigoHdrMat);
    hexB.rotation.set(Math.PI * 0.5, 0, Math.PI / 6);
    hexB.frustumCulled = false;
    hexB.renderOrder = 5;
    weaveGroup.add(hexB);

    for (let t = 0; t < 6; t++) {
      const ang = (t * Math.PI) / 3;
      const thread = new THREE.Mesh(a.loomThreadGeo, t % 2 === 0 ? a.loomCyanRingMat : a.loomIndigoHdrMat);
      thread.position.set(Math.cos(ang) * 0.14, 0, Math.sin(ang) * 0.14);
      thread.rotation.set(Math.PI * 0.5, 0, ang + Math.PI / 3);
      thread.frustumCulled = false;
      thread.renderOrder = 5;
      weaveGroup.add(thread);
    }
    root.add(weaveGroup);

    // Sculpted hovering open arcane grimoire centerpiece
    const pageMat = this.trackMat(makeRgbHdrMat([1.14, 1.58, 1.76], 0.84, { vertexColors: true }));
    const grimoireGroup = new THREE.Group();
    grimoireGroup.position.set(0, 1.52, 0);
    grimoireGroup.rotation.x = 0.24;
    grimoireGroup.frustumCulled = false;
    const spine = new THREE.Mesh(a.grimoireSpineGeo, a.sculptedMat);
    spine.rotation.x = Math.PI * 0.5;
    spine.frustumCulled = false;
    const coverL = new THREE.Mesh(a.grimoireCoverGeo, a.sculptedMat);
    coverL.position.set(-0.08, 0.015, 0);
    coverL.rotation.set(Math.PI * 0.5, 0.36, 0);
    coverL.frustumCulled = false;
    const coverR = new THREE.Mesh(a.grimoireCoverGeo, a.sculptedMat);
    coverR.position.set(0.08, 0.015, 0);
    coverR.rotation.set(Math.PI * 0.5, -0.36, 0);
    coverR.frustumCulled = false;
    const pageL = new THREE.Mesh(a.grimoirePageGeo, pageMat);
    pageL.position.set(-0.072, 0.032, 0);
    pageL.rotation.set(Math.PI * 0.5, 0.28, 0);
    pageL.frustumCulled = false;
    pageL.renderOrder = 5;
    const pageR = new THREE.Mesh(a.grimoirePageGeo, pageMat);
    pageR.position.set(0.072, 0.032, 0);
    pageR.rotation.set(Math.PI * 0.5, -0.28, 0);
    pageR.frustumCulled = false;
    pageR.renderOrder = 5;
    grimoireGroup.add(spine, coverL, coverR, pageL, pageR);
    root.add(grimoireGroup);

    // Twin sculpted astral spindles orbiting & weaving in anti-phase
    const spindleOrbit = new THREE.Group();
    spindleOrbit.position.set(0, 1.54, 0);
    spindleOrbit.frustumCulled = false;

    const makeSpindle = (xPos: number, tiltZ: number): THREE.Group => {
      const sp = new THREE.Group();
      sp.position.set(xPos, 0, 0);
      sp.rotation.z = tiltZ;
      sp.frustumCulled = false;
      const body = new THREE.Mesh(a.loomSpindleGeo, a.sculptedMat);
      const threadCore = new THREE.Mesh(a.loomSpindleCoreGeo, a.loomCyanCoreMat);
      body.frustumCulled = false;
      threadCore.frustumCulled = false;
      threadCore.renderOrder = 5;
      sp.add(body, threadCore);
      return sp;
    };

    const spindleA = makeSpindle(0.28, 0.34);
    const spindleB = makeSpindle(-0.28, -0.34);
    spindleOrbit.add(spindleA, spindleB);
    root.add(spindleOrbit);

    return { weaveGroup, hexA, hexB, spindleOrbit, spindleA, spindleB, grimoireGroup, pageL, pageR, runeHaloMat, pageMat };
  }

  private populateVoidkiln(root: THREE.Group): VoidkilnParts {
    const a = this.assets;

    const crown = new THREE.Mesh(a.voidCrownGeo, a.sculptedMat);
    crown.frustumCulled = false;
    root.add(crown);

    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const hornAnchor = new THREE.Group();
      hornAnchor.position.set(Math.cos(ang) * 0.34, 1.02, Math.sin(ang) * 0.34);
      hornAnchor.rotation.y = -ang;
      hornAnchor.frustumCulled = false;

      const horn = new THREE.Mesh(a.voidHornGeo, a.sculptedMat);
      horn.rotation.z = 0.22;
      horn.frustumCulled = false;
      hornAnchor.add(horn);

      const spur = new THREE.Mesh(a.voidSpurGeo, a.sculptedMat);
      spur.position.set(0.05, 0.22, 0);
      spur.rotation.z = -0.52;
      spur.frustumCulled = false;
      hornAnchor.add(spur);

      root.add(hornAnchor);
    }

    const accentMat = this.trackMat(
      makeRgbHdrMat([1.42, 0.64, 1.76], 0.86, { vertexColors: true, transparent: true, opacity: 0.92 }),
    );

    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, 1.50, 0);
    orbGroup.frustumCulled = false;

    const core = new THREE.Mesh(a.voidOrbGeo, a.sculptedMat);
    core.frustumCulled = false;
    orbGroup.add(core);

    const veil = new THREE.Mesh(a.voidVeilGeo, a.voidVeilMat);
    veil.frustumCulled = false;
    veil.renderOrder = 5;
    orbGroup.add(veil);

    const accretion = new THREE.Mesh(a.voidAccretionGeo, a.voidVioletRingMat);
    accretion.rotation.set(1.18, 0, 0.28);
    accretion.frustumCulled = false;
    accretion.renderOrder = 5;
    orbGroup.add(accretion);

    root.add(orbGroup);

    const shards: THREE.Mesh[] = [];
    for (let s = 0; s < 3; s++) {
      const shard = new THREE.Mesh(a.sparkDiamondGeo, accentMat);
      shard.frustumCulled = false;
      shard.renderOrder = 5;
      root.add(shard);
      shards.push(shard);
    }

    return { orbGroup, veil, accretion, shards, accentMat };
  }

  private populateEmberforge(root: THREE.Group): EmberforgeParts {
    const a = this.assets;

    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5 + Math.PI * 0.25;
      const ribAnchor = new THREE.Group();
      ribAnchor.position.set(Math.cos(ang) * 0.36, 1.0, Math.sin(ang) * 0.36);
      ribAnchor.rotation.y = -ang;
      ribAnchor.frustumCulled = false;

      const rib = new THREE.Mesh(a.emberRibGeo, a.sculptedMat);
      rib.rotation.z = 0.14;
      rib.frustumCulled = false;
      ribAnchor.add(rib);
      root.add(ribAnchor);
    }

    const accentMat = this.trackMat(makeRgbHdrMat([1.76, 1.04, 0.28], 0.86, { vertexColors: true }));

    const brazierGroup = new THREE.Group();
    brazierGroup.position.set(0, 1.38, 0);
    brazierGroup.frustumCulled = false;
    const brazierHalo = new THREE.Mesh(a.emberBrazierGeo, a.sculptedMat);
    brazierHalo.frustumCulled = false;
    const filigree = new THREE.Mesh(a.emberFiligreeGeo, a.emberGlowMat);
    filigree.rotation.x = Math.PI * 0.5;
    filigree.frustumCulled = false;
    filigree.renderOrder = 5;
    brazierGroup.add(brazierHalo, filigree);
    root.add(brazierGroup);

    const crystalGroup = new THREE.Group();
    crystalGroup.position.set(0, 1.52, 0);
    crystalGroup.frustumCulled = false;
    const crystal = new THREE.Mesh(a.emberCrystalGeo, accentMat);
    crystal.frustumCulled = false;
    crystal.renderOrder = 5;
    const clasp = new THREE.Mesh(a.emberClaspGeo, a.sculptedMat);
    clasp.frustumCulled = false;
    crystalGroup.add(crystal, clasp);
    root.add(crystalGroup);

    const cinders: THREE.Mesh[] = [];
    for (let c = 0; c < 4; c++) {
      const cinder = new THREE.Mesh(a.sparkDiamondGeo, a.emberGlowMat);
      cinder.frustumCulled = false;
      cinder.renderOrder = 5;
      root.add(cinder);
      cinders.push(cinder);
    }

    return { brazierGroup, crystalGroup, cinders, accentMat };
  }

  // --------------------------------------------------------------------------
  // Public API: setStations, scan / scanAround, setDim, setViewerPosition, update, clear, dispose
  // --------------------------------------------------------------------------

  /** Set the active dimension and immediately toggle slot visibility. */
  setDim(dim: number): void {
    this.activeDim = dim;
    this.refreshVisibility();
  }

  /** Set maximum distance-culling radius (in blocks) for active station overlays. */
  setMaxDistance(dist: number): void {
    this.maxDistance = Math.max(4, dist);
    this.maxDistSq = this.maxDistance * this.maxDistance;
    this.refreshVisibility();
  }

  /** Update viewer coordinates used for distance culling & proximity flourish without scanning. */
  setViewerPosition(x: number, y: number, z: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    this.hasViewerPos = true;
    this.viewerX = x;
    this.viewerY = y;
    this.viewerZ = z;
    this.refreshVisibility();
  }

  /** Replace the full set of crafting station overlays (with pooling & dimension filtering). */
  setStations(stations: readonly StationRecord[], activeDim?: number): void {
    if (this.disposed) return;
    if (activeDim !== undefined) this.activeDim = activeDim;

    this.kindCounts.fill(0);

    for (let i = 0; i < stations.length; i++) {
      const rec = stations[i];
      if (!rec || !isStationKey(rec.kind)) continue;
      const kIdx = KIND_IDX_BY_KEY.get(rec.kind)!;
      const used = this.kindCounts[kIdx];
      if (used >= this.maxPerKind) continue;

      const pool = this.pools[rec.kind];
      const slot = used < pool.length ? pool[used] : this.createSlot(rec.kind);
      this.kindCounts[kIdx] = used + 1;

      const dim = rec.dim ?? this.activeDim;
      this.assignSlot(slot, rec.x, rec.y, rec.z, dim);
    }

    for (let k = 0; k < STATION_KEYS.length; k++) {
      const pool = this.pools[STATION_KEYS[k]];
      const used = this.kindCounts[k];
      for (let i = used; i < pool.length; i++) {
        pool[i].active = false;
        pool[i].inRange = false;
        pool[i].root.visible = false;
      }
    }
  }

  /** Alias for `scanAround()` matching AltarView's `scan / update / clear / dispose` API. */
  scan(
    world: StationWorldReader,
    px: number,
    py: number,
    pz: number,
    activeDim?: number,
    opts?: StationScanOptions,
  ): number {
    return this.scanAround(world, px, py, pz, activeDim, opts);
  }

  /**
   * Scan nearby loaded voxels around `(px, py, pz)` for placed crafting & hearth stations
   * using a zero-allocation flat lookup pass, reconciling existing slots in place so smooth
   * proximity and phase state persist across throttled rescans.
   */
  scanAround(
    world: StationWorldReader,
    px: number,
    py: number,
    pz: number,
    activeDim?: number,
    opts?: StationScanOptions,
  ): number {
    if (this.disposed) return 0;
    if (activeDim !== undefined) this.activeDim = activeDim;

    const safePx = Number.isFinite(px) ? px : 0;
    const safePy = Number.isFinite(py) ? py : 0;
    const safePz = Number.isFinite(pz) ? pz : 0;

    this.hasViewerPos = true;
    this.viewerX = safePx;
    this.viewerY = safePy;
    this.viewerZ = safePz;
    this.lastScanX = safePx;
    this.lastScanY = safePy;
    this.lastScanZ = safePz;
    this.lastScanDim = this.activeDim;
    this.scanTimer = this.scanInterval;

    const r = Math.max(1, Math.floor(opts?.radius ?? this.scanRadius));
    const yr = Math.max(1, Math.floor(opts?.yRadius ?? this.scanYRadius));
    const bx = Math.floor(safePx);
    const by = Math.floor(safePy);
    const bz = Math.floor(safePz);
    const y0 = Math.max(0, by - yr);
    const y1 = Math.min(255, by + yr);

    let found = 0;
    for (let y = y0; y <= y1 && found < MAX_SCAN_BUFFER; y++) {
      const dy = y + 1.0 - safePy;
      const dy2 = dy * dy;
      for (let dz = -r; dz <= r && found < MAX_SCAN_BUFFER; dz++) {
        const z = bz + dz;
        const fz = z + 0.5 - safePz;
        const dyz2 = dy2 + fz * fz;
        for (let dx = -r; dx <= r && found < MAX_SCAN_BUFFER; dx++) {
          const x = bx + dx;
          const id = world.getBlock(x, y, z);
          if (id <= 0 || id >= 256) continue;
          const kIdx = KIND_IDX_BY_BLOCK_ID[id];
          if (kIdx === 0) continue;

          const fx = x + 0.5 - safePx;
          this.scanX[found] = x;
          this.scanY[found] = y;
          this.scanZ[found] = z;
          this.scanKindIdx[found] = kIdx - 1;
          this.scanDistSq[found] = dyz2 + fx * fx;
          this.scanOrder[found] = found;
          this.scanMatched[found] = 0;
          found++;
        }
      }
    }

    // Insertion-sort indices by ascending distance so closest stations always claim pool slots
    for (let i = 1; i < found; i++) {
      const curIdx = this.scanOrder[i];
      const curD = this.scanDistSq[curIdx];
      let j = i - 1;
      while (j >= 0 && this.scanDistSq[this.scanOrder[j]] > curD) {
        this.scanOrder[j + 1] = this.scanOrder[j];
        j--;
      }
      this.scanOrder[j + 1] = curIdx;
    }

    // Reconcile per-kind pools in place to preserve smooth animation & proximity state
    this.kindCounts.fill(0);
    let assigned = 0;

    for (let k = 0; k < STATION_KEYS.length; k++) {
      const kind = STATION_KEYS[k];
      const pool = this.pools[kind];
      const pLen = pool.length;
      if (pLen > this.poolKept.length) this.poolKept = new Uint8Array(Math.max(pLen, this.maxPerKind));
      for (let s = 0; s < pLen; s++) this.poolKept[s] = 0;

      // Pass 1: keep matching active slots at the exact same coordinates
      for (let i = 0; i < found; i++) {
        const idx = this.scanOrder[i];
        if (this.scanKindIdx[idx] !== k) continue;
        if (this.kindCounts[k] >= this.maxPerKind) break;
        const sx = this.scanX[idx];
        const sy = this.scanY[idx];
        const sz = this.scanZ[idx];
        for (let s = 0; s < pLen; s++) {
          const slot = pool[s];
          if (!slot.active || this.poolKept[s] || slot.dim !== this.activeDim) continue;
          if (slot.x === sx && slot.y === sy && slot.z === sz) {
            this.poolKept[s] = 1;
            this.scanMatched[i] = 1;
            this.kindCounts[k]++;
            assigned++;
            this.updateSlotVisibility(slot);
            break;
          }
        }
      }

      // Pass 2: release unmatched slots in this kind's pool
      for (let s = 0; s < pLen; s++) {
        if (!this.poolKept[s]) {
          pool[s].active = false;
          pool[s].inRange = false;
          pool[s].root.visible = false;
        }
      }

      // Pass 3: bind newly discovered stations into free slots (or grow pool up to maxPerKind)
      let freeIdx = 0;
      for (let i = 0; i < found; i++) {
        if (this.scanMatched[i]) continue;
        const idx = this.scanOrder[i];
        if (this.scanKindIdx[idx] !== k) continue;
        if (this.kindCounts[k] >= this.maxPerKind) break;

        while (freeIdx < pool.length && pool[freeIdx].active) freeIdx++;
        const slot = freeIdx < pool.length ? pool[freeIdx] : this.createSlot(kind);
        this.kindCounts[k]++;
        this.assignSlot(slot, this.scanX[idx], this.scanY[idx], this.scanZ[idx], this.activeDim);
        assigned++;
      }
    }

    return assigned;
  }

  private assignSlot(slot: StationSlot, x: number, y: number, z: number, dim: number): void {
    const sameCoord = slot.active && slot.dim === dim && slot.x === x && slot.y === y && slot.z === z;
    slot.active = true;
    slot.dim = dim;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.wx = x + 0.5;
    slot.wy = y;
    slot.wz = z + 0.5;
    slot.phase = phaseFromCoord(x, y, z);
    if (!sameCoord) {
      slot.proximity = 0;
      slot.proxPhase = 0;
    }
    slot.root.position.set(slot.wx, slot.wy, slot.wz);

    this.updateSlotVisibility(slot);
  }

  private updateSlotVisibility(slot: StationSlot): void {
    if (!slot.active || slot.dim !== this.activeDim) {
      slot.inRange = false;
      slot.proximity = 0;
      slot.root.visible = false;
      return;
    }
    if (!this.hasViewerPos) {
      slot.inRange = true;
      slot.proximity = 0;
      slot.root.visible = true;
      slot.root.scale.setScalar(1);
      return;
    }
    const dx = slot.wx - this.viewerX;
    const dy = slot.wy + 1.0 - this.viewerY;
    const dz = slot.wz - this.viewerZ;
    const d2 = dx * dx + dy * dy + dz * dz;
    const inRange = d2 <= this.maxDistSq;
    slot.inRange = inRange;
    slot.root.visible = inRange;
    if (inRange) {
      const dist = Math.sqrt(d2);
      slot.proximity = smoothstep(PROX_RADIUS, PROX_PEAK_DIST, dist);
      const fadeStart = Math.max(0, this.maxDistance - 2.5);
      if (d2 > fadeStart * fadeStart) {
        const s = 1 - smoothstep(fadeStart, this.maxDistance, dist) * 0.45;
        slot.root.scale.setScalar(s);
      } else {
        slot.root.scale.setScalar(1);
      }
    } else {
      slot.proximity = 0;
    }
  }

  private refreshVisibility(): void {
    for (let i = 0; i < this.allSlots.length; i++) {
      this.updateSlotVisibility(this.allSlots[i]);
    }
  }

  /**
   * Animate all visible crafting & hearth station toppers with smooth idle motion and
   * proximity-reactive flourishes within 6 blocks.
   * Optionally accepts `(world, px, py, pz, activeDim)` for throttled chunk scanning + culling.
   */
  update(
    dt: number,
    time: number,
    world?: StationWorldReader | null,
    px?: number,
    py?: number,
    pz?: number,
    activeDim?: number,
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
    const t = Number.isFinite(time) ? time : 0;

    const hasPos =
      px !== undefined &&
      py !== undefined &&
      pz !== undefined &&
      Number.isFinite(px) &&
      Number.isFinite(py) &&
      Number.isFinite(pz);

    if (activeDim !== undefined && activeDim !== this.activeDim) {
      this.activeDim = activeDim;
      if (!world) this.refreshVisibility();
    }

    if (world && hasPos) {
      this.scanTimer -= safeDt;
      const movedSq =
        Number.isFinite(this.lastScanX)
          ? (px - this.lastScanX) * (px - this.lastScanX) +
            (py - this.lastScanY) * (py - this.lastScanY) +
            (pz - this.lastScanZ) * (pz - this.lastScanZ)
          : Infinity;

      if (this.scanTimer <= 0 || this.activeDim !== this.lastScanDim || movedSq >= SCAN_RETRIGGER_DIST_SQ) {
        this.scanAround(world, px, py, pz, this.activeDim);
      } else {
        this.setViewerPosition(px, py, pz);
      }
    } else if (hasPos) {
      this.setViewerPosition(px, py, pz);
    }

    for (let i = 0; i < this.allSlots.length; i++) {
      const slot = this.allSlots[i];
      if (!slot.active || !slot.root.visible) continue;

      const prox = slot.proximity;
      if (safeDt > 0 && prox > 0) {
        slot.proxPhase += safeDt * prox * 0.95;
      }
      const ph = slot.phase;
      const animT = t + slot.proxPhase;
      const parts = slot.parts;

      switch (parts.archetype) {
        case 'workbench': {
          const { crystalGroup, crystalMesh, compassRing, viseHandle, crystalMat, primaryRgb } = parts.p;
          const lift = prox * 0.065;
          const bob = Math.sin(animT * 2.1 + ph) * (0.038 + prox * 0.018);
          crystalGroup.position.y = 1.36 + lift + bob;
          crystalMesh.rotation.set(
            Math.sin(animT * 1.1 + ph) * 0.12,
            animT * 1.35 + ph,
            Math.cos(animT * 0.95 + ph) * 0.12,
          );
          const pulse = 0.95 + 0.08 * Math.sin(animT * 3.0 + ph) + prox * 0.10;
          crystalMesh.scale.setScalar(pulse);
          compassRing.rotation.set(
            Math.PI * 0.42 + 0.24 * Math.sin(animT * 0.9 + ph),
            -animT * 0.95 + ph,
            0.22 * Math.cos(animT * 0.8 + ph),
          );
          viseHandle.rotation.z = 0.65 + Math.sin(animT * 1.4 + ph) * (0.06 + prox * 0.22);
          const glow = 0.80 + 0.16 * prox + 0.06 * Math.sin(animT * 3.2 + ph);
          setScaledRgb(crystalMat.color, primaryRgb, glow, MAX_HDR);
          break;
        }

        case 'anvil': {
          const { hotBlade, bladeMat, sparkMat, sparks } = parts.p;
          const heatWave = 0.5 + 0.5 * Math.sin(animT * 2.8 + ph);
          const heatScale = 0.78 + 0.16 * prox + 0.09 * heatWave;
          setScaledRgb(bladeMat.color, [1.76, 0.66 + 0.18 * prox, 0.16 + 0.08 * heatWave], heatScale, MAX_HDR);
          setScaledRgb(sparkMat.color, [1.78, 1.24, 0.38], 0.80 + 0.18 * prox, MAX_HDR);
          hotBlade.position.y = 1.332 + prox * 0.008 * Math.sin(animT * 5.0 + ph);

          const sparkSpeed = 0.62 + prox * 0.52;
          const maxRise = 0.58 + prox * 0.24;
          for (let s = 0; s < sparks.length; s++) {
            const sp = sparks[s];
            const u = ((animT * sparkSpeed + ph * 0.17 + s / sparks.length) % 1 + 1) % 1;
            const ang = u * Math.PI * 2.8 + ph + s * 1.05;
            const rad = 0.07 + u * (0.20 + prox * 0.08);
            sp.position.set(
              Math.cos(ang) * rad,
              1.34 + u * maxRise,
              Math.sin(ang) * rad,
            );
            sp.rotation.set(u * 4.0, ang, u * 2.5);
            const env = Math.sin(u * Math.PI);
            sp.scale.setScalar((0.30 + env * 0.78) * (0.85 + prox * 0.30));
          }
          break;
        }

        case 'furnace': {
          const { lit, coreMesh, coreMat, shimmerMat, shimmerRings, motes } = parts.p;
          const beat = 0.5 + 0.5 * Math.sin(animT * (lit ? 3.4 : 1.7) + ph);
          const coreScale = lit
            ? 0.94 + 0.10 * Math.pow(beat, 1.8) + prox * 0.08
            : 0.95 + 0.04 * beat + prox * 0.06;
          coreMesh.scale.set(coreScale, coreScale, coreScale);

          if (lit) {
            const glow = 0.80 + 0.15 * prox + 0.08 * beat;
            setScaledRgb(coreMat.color, [1.76, 0.92, 0.24], glow, MAX_HDR);
            setScaledRgb(shimmerMat.color, [1.70, 1.18, 0.44], 0.78 + 0.18 * prox, MAX_HDR);
            shimmerMat.opacity = clamp(0.54 + 0.22 * prox, 0, 0.82);
          } else {
            const glow = 0.44 + 0.34 * prox + 0.10 * beat;
            setScaledRgb(coreMat.color, [1.10, 0.42, 0.14], glow, MAX_HDR);
            setScaledRgb(shimmerMat.color, [0.92, 0.68, 0.48], 0.56 + 0.24 * prox, MAX_HDR);
            shimmerMat.opacity = clamp(0.22 + 0.24 * prox, 0, 0.56);
          }

          // Rising heat-shimmer rings from the twin iron chimneys
          const ringRate = lit ? 0.52 + prox * 0.30 : 0.26 + prox * 0.20;
          for (let r = 0; r < shimmerRings.length; r++) {
            const ring = shimmerRings[r];
            const side = r === 0 ? -1 : 1;
            const u = ((animT * ringRate + ph * 0.19 + r * 0.5) % 1 + 1) % 1;
            ring.position.set(
              side * 0.21 + Math.sin(u * 4.0 + ph + r) * 0.025,
              1.74 + u * (lit ? 0.44 + prox * 0.14 : 0.26 + prox * 0.10),
              -0.06 + Math.cos(u * 3.5 + ph) * 0.025,
            );
            const expand = 0.68 + u * 0.95;
            ring.scale.set(expand, expand, 1);
          }

          // Rising chimney ember motes
          const moteRate = lit ? 0.58 + prox * 0.36 : 0.28 + prox * 0.22;
          for (let m = 0; m < motes.length; m++) {
            const mo = motes[m];
            const side = m % 2 === 0 ? -1 : 1;
            const u = ((animT * moteRate + ph * 0.14 + m * 0.25) % 1 + 1) % 1;
            const ang = u * Math.PI * 2.2 + ph + m * 1.5;
            mo.position.set(
              side * 0.21 + Math.cos(ang) * (0.03 + u * 0.07),
              1.72 + u * (lit ? 0.56 + prox * 0.18 : 0.30 + prox * 0.12),
              -0.06 + Math.sin(ang) * (0.03 + u * 0.07),
            );
            mo.rotation.set(u * 3.2, ang, u * 1.8);
            const env = Math.sin(u * Math.PI);
            mo.scale.setScalar((lit ? 0.32 + env * 0.72 : 0.18 + env * 0.44) * (0.88 + prox * 0.24));
          }
          break;
        }

        case 'alchemy': {
          const { emeraldCore, violetCore, burnerFlame, emeraldMat, violetMat, motes } = parts.p;
          const bubbleA = Math.sin(animT * (3.6 + prox * 1.6) + ph);
          const bubbleB = Math.cos(animT * (3.1 + prox * 1.4) + ph * 1.3);

          emeraldCore.position.y = 1.33 + bubbleA * (0.016 + prox * 0.012);
          emeraldCore.rotation.y = animT * 1.25 + ph;
          emeraldCore.scale.set(
            0.96 + 0.06 * bubbleA + prox * 0.05,
            0.94 + 0.09 * -bubbleA + prox * 0.06,
            0.96 + 0.06 * bubbleA + prox * 0.05,
          );

          violetCore.position.y = 1.15 + bubbleB * (0.014 + prox * 0.010);
          violetCore.rotation.y = -animT * 1.45 + ph;
          violetCore.scale.setScalar(0.95 + 0.08 * bubbleB + prox * 0.06);

          burnerFlame.rotation.y = animT * 4.0 + ph;
          burnerFlame.scale.setScalar(0.75 + 0.25 * (0.5 + 0.5 * Math.sin(animT * 7.2 + ph)) + prox * 0.22);

          const glow = 0.80 + 0.16 * prox + 0.06 * bubbleA;
          setScaledRgb(emeraldMat.color, [0.28, 1.72, 0.96], glow, MAX_HDR);
          setScaledRgb(violetMat.color, [1.38, 0.46, 1.76], 0.80 + 0.16 * prox + 0.06 * bubbleB, MAX_HDR);

          for (let m = 0; m < motes.length; m++) {
            const mo = motes[m];
            const ang = animT * (1.35 + (m % 2) * 0.4) + ph + (m * Math.PI * 2) / motes.length;
            const rad = 0.26 + (m % 2) * 0.09 + prox * 0.04;
            mo.position.set(
              0.04 + Math.cos(ang) * rad,
              1.44 + Math.sin(animT * 2.2 + ph + m * 1.5) * (0.11 + prox * 0.05) + prox * 0.05,
              0.04 + Math.sin(ang) * rad,
            );
            mo.rotation.set(ang * 0.6, -ang, 0.4);
            mo.scale.setScalar(0.72 + 0.26 * Math.sin(animT * 4.0 + m) + prox * 0.18);
          }
          break;
        }

        case 'hearth': {
          const { emberCore, flameGroup, flames, sparks, coreMat, flameMat, runeHaloMat } = parts.p;
          const beat = 0.5 + 0.5 * Math.sin(animT * 3.1 + ph);
          emberCore.rotation.y = animT * 0.65 + ph;
          emberCore.scale.setScalar(0.95 + 0.08 * beat + prox * 0.08);

          flameGroup.rotation.y = animT * 1.15 + ph;
          for (let f = 0; f < flames.length; f++) {
            const fl = flames[f];
            const sway = Math.sin(animT * 4.4 + ph + f * 2.09);
            fl.scale.set(
              0.92 + 0.12 * sway + prox * 0.12,
              0.88 + 0.20 * (0.5 + 0.5 * sway) + prox * 0.22,
              0.92 + 0.12 * sway,
            );
            fl.rotation.x = 0.12 * Math.cos(animT * 3.6 + f);
          }

          setScaledRgb(coreMat.color, [1.76, 0.90, 0.24], 0.80 + 0.16 * prox + 0.06 * beat, MAX_HDR);
          setScaledRgb(flameMat.color, [1.74, 1.26, 0.40], 0.80 + 0.16 * prox + 0.06 * beat, MAX_HDR);
          runeHaloMat.uniforms.uTime.value = animT;
          runeHaloMat.uniforms.uProximity.value = prox;

          const riseRate = 0.50 + prox * 0.36;
          for (let s = 0; s < sparks.length; s++) {
            const sp = sparks[s];
            const u = ((animT * riseRate + ph * 0.15 + s / sparks.length) % 1 + 1) % 1;
            const ang = u * Math.PI * 2.4 + ph + s * 1.26;
            const rad = 0.22 * (1 - u * 0.45);
            sp.position.set(
              Math.cos(ang) * rad,
              1.02 + u * (0.64 + prox * 0.20),
              Math.sin(ang) * rad,
            );
            sp.rotation.set(u * 2.8, ang, u * 1.6);
            const env = Math.sin(u * Math.PI);
            sp.scale.setScalar((0.30 + env * 0.78) * (0.86 + prox * 0.24));
          }
          break;
        }

        case 'whetstone': {
          const { wheelGroup, sparks, sparkMat } = parts.p;
          wheelGroup.rotation.x = -(animT * (2.6 + prox * 1.8) + ph);
          setScaledRgb(sparkMat.color, [1.76, 1.48, 0.66], 0.78 + 0.20 * prox, MAX_HDR);

          const sparkRate = 0.85 + prox * 0.75;
          for (let s = 0; s < sparks.length; s++) {
            const sp = sparks[s];
            const u = ((animT * sparkRate + ph * 0.21 + s / sparks.length) % 1 + 1) % 1;
            const spread = (s - 1.5) * 0.045;
            sp.position.set(
              spread * (1 + u * 1.6),
              1.44 + u * (0.24 + prox * 0.12) - u * u * 0.14,
              0.08 - u * (0.34 + prox * 0.14),
            );
            sp.rotation.set(u * 5.0, s, u * 3.0);
            const env = Math.sin(u * Math.PI);
            sp.scale.setScalar((0.26 + env * 0.72) * (0.82 + prox * 0.34));
          }
          break;
        }

        case 'prism_crucible': {
          const { outerCrystal, innerCore, calibRing, satellites, runeHaloMat, accentMat } = parts.p;
          const bob = Math.sin(animT * 2.1 + ph) * (0.065 + prox * 0.02);
          const lift = prox * 0.055;
          outerCrystal.position.y = 1.54 + lift + bob;
          outerCrystal.rotation.set(
            Math.sin(animT * 1.15 + ph) * 0.10,
            animT * 1.25 + ph,
            Math.cos(animT * 0.95 + ph) * 0.10,
          );

          innerCore.position.y = 1.54 + lift - bob * 0.45;
          innerCore.rotation.set(
            Math.cos(animT * 1.35 + ph) * 0.14,
            -animT * 2.1 + ph,
            Math.sin(animT * 1.1 + ph) * 0.14,
          );
          const pulse = 0.96 + 0.08 * Math.sin(animT * 3.1 + ph) + prox * 0.08;
          innerCore.scale.setScalar(pulse);

          calibRing.position.y = 1.54 + lift + bob * 0.5;
          calibRing.rotation.set(
            (0.34 + prox * 0.12) * Math.sin(animT * 0.85 + ph),
            -animT * 0.72 + ph,
            (0.34 + prox * 0.12) * Math.cos(animT * 0.75 + ph),
          );

          satellites.position.y = 1.54 + lift + bob * 0.7;
          satellites.rotation.set(0.32, animT * 1.85 + ph, -0.24);

          runeHaloMat.uniforms.uTime.value = animT;
          runeHaloMat.uniforms.uProximity.value = prox;
          setScaledRgb(accentMat.color, [1.50, 1.20, 1.76], 0.82 + 0.16 * prox, MAX_HDR);
          break;
        }

        case 'eclipse_forge': {
          const { orbGroup, coronaRing, subRing, sparks, accentMat } = parts.p;
          const bob = Math.sin(animT * 1.85 + ph) * (0.055 + prox * 0.018);
          const lift = prox * 0.05;
          const throb = 0.97 + 0.06 * Math.sin(animT * 2.8 + ph) + prox * 0.07;
          orbGroup.position.y = 1.56 + lift + bob;
          orbGroup.rotation.set(Math.sin(animT * 0.9 + ph) * 0.12, animT * 0.9 + ph, 0);
          orbGroup.scale.setScalar(throb);

          coronaRing.position.y = 1.56 + lift + bob * 0.6;
          coronaRing.rotation.set(
            0.52 + Math.sin(animT * 0.8 + ph) * (0.18 + prox * 0.08),
            animT * 1.15 + ph,
            0.22 * Math.cos(animT * 0.95 + ph),
          );

          subRing.position.y = 1.56 + lift + bob * 0.8;
          subRing.rotation.set(1.02 + Math.cos(animT * 1.1 + ph) * 0.22, -animT * 1.65 + ph, -0.35);

          setScaledRgb(accentMat.color, [1.76, 1.32, 0.46], 0.82 + 0.16 * prox, MAX_HDR);

          for (let s = 0; s < sparks.length; s++) {
            const sp = sparks[s];
            const ang = animT * (1.8 + (s % 3) * 0.42) + ph + (s * Math.PI * 2) / sparks.length;
            const rad = 0.34 + (s % 2) * 0.11 + prox * 0.04;
            const inc = (s % 2 === 0 ? 0.14 : -0.14) * Math.sin(ang * 1.5 + s);
            sp.position.set(
              Math.cos(ang) * rad,
              1.56 + lift + bob * 0.4 + inc,
              Math.sin(ang) * rad,
            );
            sp.rotation.set(ang * 0.7, -ang, 0.35);
            const flicker = 0.75 + 0.35 * (0.5 + 0.5 * Math.sin(animT * 6.4 + ph + s * 1.7)) + prox * 0.15;
            sp.scale.setScalar(flicker);
          }
          break;
        }

        case 'enchanting': {
          const {
            weaveGroup,
            hexA,
            hexB,
            spindleOrbit,
            spindleA,
            spindleB,
            grimoireGroup,
            pageL,
            pageR,
            runeHaloMat,
            pageMat,
          } = parts.p;
          const bob = Math.sin(animT * 1.9 + ph) * (0.045 + prox * 0.015);
          const lift = prox * 0.055;
          weaveGroup.position.y = 1.50 + lift + bob * 0.5;
          weaveGroup.rotation.set(
            0.16 * Math.sin(animT * 0.85 + ph),
            animT * 0.55 + ph,
            0.16 * Math.cos(animT * 0.75 + ph),
          );

          hexA.rotation.z = animT * 0.95 + ph;
          hexB.rotation.z = Math.PI / 6 - animT * 1.25 - ph;
          const weavePulse = 0.96 + 0.06 * Math.sin(animT * 3.0 + ph) + prox * 0.04;
          hexA.scale.setScalar(weavePulse);
          hexB.scale.setScalar(1.98 - weavePulse);

          // Open arcane grimoire hovers & opens slightly wider as player approaches
          grimoireGroup.position.y = 1.52 + lift + bob;
          grimoireGroup.rotation.y = animT * 0.48 + ph;
          const pageSpread = 0.28 - prox * 0.10 + Math.sin(animT * 2.4 + ph) * 0.045;
          pageL.rotation.y = pageSpread;
          pageR.rotation.y = -pageSpread;
          setScaledRgb(pageMat.color, [1.14, 1.58, 1.76], 0.80 + 0.18 * prox, MAX_HDR);

          runeHaloMat.uniforms.uTime.value = animT;
          runeHaloMat.uniforms.uProximity.value = prox;

          spindleOrbit.position.y = 1.54 + lift + bob * 0.6;
          spindleOrbit.rotation.y = -animT * 1.35 + ph;
          const shuttle = Math.sin(animT * 2.8 + ph) * (0.095 + prox * 0.03);
          spindleA.position.y = shuttle;
          spindleB.position.y = -shuttle;
          spindleA.rotation.y = animT * 4.2 + ph;
          spindleB.rotation.y = -animT * 4.2 - ph;
          break;
        }

        case 'voidkiln': {
          const { orbGroup, veil, accretion, shards, accentMat } = parts.p;
          const bob = Math.sin(animT * 1.75 + ph) * (0.06 + prox * 0.018);
          const lift = prox * 0.05;
          const breath = 0.94 + 0.10 * Math.pow(0.5 + 0.5 * Math.sin(animT * 2.6 + ph), 1.6) + prox * 0.07;
          orbGroup.position.y = 1.50 + lift + bob;
          orbGroup.rotation.y = animT * 0.85 + ph;
          orbGroup.scale.setScalar(breath);

          veil.rotation.set(-animT * 1.1 + ph, animT * 0.75, 0);
          const veilScale = 1.0 + 0.09 * Math.sin(animT * 3.8 + ph) + prox * 0.06;
          veil.scale.setScalar(veilScale);

          accretion.rotation.set(
            1.18 + Math.sin(animT * 1.05 + ph) * 0.24,
            animT * 1.95 + ph,
            0.28 + Math.cos(animT * 0.9 + ph) * 0.16,
          );

          setScaledRgb(accentMat.color, [1.44, 0.66, 1.76], 0.82 + 0.16 * prox, MAX_HDR);

          for (let s = 0; s < shards.length; s++) {
            const sh = shards[s];
            const ang = -animT * 1.75 + ph + (s * Math.PI * 2) / shards.length;
            const rad = 0.27 + 0.04 * Math.sin(animT * 2.4 + ph + s * 2.1) + prox * 0.03;
            sh.position.set(
              Math.cos(ang) * rad,
              1.50 + lift + bob * 0.5 + Math.sin(animT * 2.9 + ph + s * 2.09) * 0.11,
              Math.sin(ang) * rad,
            );
            sh.rotation.set(0.4, -ang, animT * 2.2 + s);
          }
          break;
        }

        case 'emberforge': {
          const { brazierGroup, crystalGroup, cinders, accentMat } = parts.p;
          const bob = Math.sin(animT * 2.2 + ph) * (0.055 + prox * 0.018);
          const lift = prox * 0.045;
          const rawBeat = 0.5 + 0.5 * Math.sin(animT * 3.2 + ph);
          const bellows = 0.93 + 0.14 * Math.pow(rawBeat, 2.2) + prox * 0.07;

          brazierGroup.position.y = 1.38 + lift * 0.5 + bob * 0.4;
          brazierGroup.rotation.set(
            0.10 * Math.sin(animT * 1.1 + ph),
            -animT * 0.65 + ph,
            0.10 * Math.cos(animT * 0.95 + ph),
          );

          crystalGroup.position.y = 1.52 + lift + bob;
          crystalGroup.rotation.set(
            Math.sin(animT * 1.2 + ph) * 0.08,
            animT * 1.45 + ph,
            Math.cos(animT * 1.0 + ph) * 0.08,
          );
          crystalGroup.scale.set(brazierScale(bellows), bellows, brazierScale(bellows));
          setScaledRgb(accentMat.color, [1.76, 1.06, 0.28], 0.80 + 0.16 * prox + 0.06 * rawBeat, MAX_HDR);

          const cinderRate = 0.55 + prox * 0.35;
          for (let c = 0; c < cinders.length; c++) {
            const ci = cinders[c];
            const u = ((animT * cinderRate + ph * 0.16 + c * 0.25) % 1 + 1) % 1;
            const ang = u * Math.PI * 2.4 + ph + c * (Math.PI * 0.5);
            const rad = 0.28 * (1 - u * 0.42);
            ci.position.set(
              Math.cos(ang) * rad,
              1.18 + u * (0.72 + prox * 0.18),
              Math.sin(ang) * rad,
            );
            ci.rotation.set(u * 3.0, ang, u * 2.0);
            const fade = Math.sin(u * Math.PI);
            ci.scale.setScalar((0.35 + fade * 0.85) * (0.88 + prox * 0.24));
          }
          break;
        }
      }
    }
  }

  /** Hide all active station overlays and reset scanner cache. */
  clear(): void {
    for (let i = 0; i < this.allSlots.length; i++) {
      const slot = this.allSlots[i];
      slot.active = false;
      slot.inRange = false;
      slot.proximity = 0;
      slot.proxPhase = 0;
      slot.root.visible = false;
    }
    this.scanTimer = 0;
    this.lastScanDim = -999;
    this.lastScanX = NaN;
    this.lastScanY = NaN;
    this.lastScanZ = NaN;
  }

  /** Total currently assigned stations across all dimensions. */
  getActiveCount(): number {
    let n = 0;
    for (let i = 0; i < this.allSlots.length; i++) {
      if (this.allSlots[i].active) n++;
    }
    return n;
  }

  /** Total currently visible stations (active, in activeDim, within maxDistance). */
  getVisibleCount(): number {
    let n = 0;
    for (let i = 0; i < this.allSlots.length; i++) {
      if (this.allSlots[i].active && this.allSlots[i].root.visible) n++;
    }
    return n;
  }

  /** Diagnostic pool and visibility summary. */
  getStats(): {
    pooledTotal: number;
    activeTotal: number;
    visibleTotal: number;
    byKind: Record<StationKind, { pooled: number; active: number; visible: number }>;
  } {
    const byKind = {} as Record<StationKind, { pooled: number; active: number; visible: number }>;
    let activeTotal = 0;
    let visibleTotal = 0;
    for (const kind of STATION_KEYS) {
      const pool = this.pools[kind];
      let active = 0;
      let visible = 0;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].active) {
          active++;
          if (pool[i].root.visible) visible++;
        }
      }
      byKind[kind] = { pooled: pool.length, active, visible };
      activeTotal += active;
      visibleTotal += visible;
    }
    return {
      pooledTotal: this.allSlots.length,
      activeTotal,
      visibleTotal,
      byKind,
    };
  }

  /** Cleanly dispose all owned geometries & materials and detach from scene (idempotent). */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();

    if (this.scene) {
      this.scene.remove(this.group);
      this.scene = null;
    } else if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
    this.group.clear();

    for (let i = 0; i < this.assets.geos.length; i++) {
      this.assets.geos[i].dispose();
    }
    for (let i = 0; i < this.assets.mats.length; i++) {
      this.assets.mats[i].dispose();
    }
    this.assets.geos.length = 0;
    this.assets.mats.length = 0;
    this.allSlots.length = 0;
    for (const kind of STATION_KEYS) {
      this.pools[kind].length = 0;
    }
  }
}

function brazierScale(bellows: number): number {
  return lerp(0.95, 1.05, clamp((bellows - 0.93) / 0.14, 0, 1));
}
