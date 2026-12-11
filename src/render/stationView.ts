// Sculpted 3D Endgame Crafting Station Overlay Renderer (`StationView`):
// Renders bespoke, multi-part, animated floating 3D toppers above placed endgame crafting
// stations in the active dimension with zero raw cube primitives, strictly clamped HDR <= 2.0,
// NormalBlending only (zero additive whiteout), pooled per-kind meshes, and distance culling:
//   1. `prism_crucible`: counter-rotating faceted refraction prism crystal + gilded calibration ring
//   2. `eclipse_forge`:  levitating dark-core obsidian-gold eclipse corona ring + orbiting anvil sparks
//   3. `runeloom`:       floating twin sculpted astral spindles + taut glowing rune-weave geometric ring
//   4. `voidkiln`:       hovering dark-core singularity ember orb cradled by 3 curved basalt-violet horns
//   5. `emberforge`:     pulsing faceted molten-amber hearth crystal in an iron-bronze brazier halo
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

export type StationKind =
  | 'prism_crucible'
  | 'eclipse_forge'
  | 'runeloom'
  | 'voidkiln'
  | 'emberforge';

export const STATION_KEYS: readonly StationKind[] = [
  'prism_crucible',
  'eclipse_forge',
  'runeloom',
  'voidkiln',
  'emberforge',
] as const;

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

const MAX_HDR = 2.0;
const DEFAULT_POOL_PER_KIND = 6;
const DEFAULT_MAX_PER_KIND = 16;
const DEFAULT_MAX_DISTANCE = 28;
const DEFAULT_SCAN_RADIUS = 20;
const DEFAULT_SCAN_Y_RADIUS = 8;
const DEFAULT_SCAN_INTERVAL = 0.65;
const SCAN_RETRIGGER_DIST_SQ = 12.25; // 3.5 blocks
const MAX_SCAN_BUFFER = 128;

// Exact block IDs resolved from src/data/blocks.ts
export const STATION_BLOCK_IDS: Readonly<Record<StationKind, number>> = {
  prism_crucible: B.prism_crucible,
  eclipse_forge: B.eclipse_forge,
  runeloom: B.runeloom,
  voidkiln: B.voidkiln,
  emberforge: B.emberforge,
};

// Fast O(1) lookup table from uint8 block ID -> 1..5 (0 = not a crafting station)
const KIND_IDX_BY_BLOCK_ID = new Uint8Array(256);
for (let i = 0; i < STATION_KEYS.length; i++) {
  const id = STATION_BLOCK_IDS[STATION_KEYS[i]];
  if (id > 0 && id < 256) KIND_IDX_BY_BLOCK_ID[id] = i + 1;
}

const STATION_KEY_SET = new Set<string>(STATION_KEYS);

export function isStationKey(key: string): key is StationKind {
  return STATION_KEY_SET.has(key);
}

export function stationKindFromBlockId(blockId: number): StationKind | null {
  if (blockId <= 0 || blockId >= 256) return null;
  const idx = KIND_IDX_BY_BLOCK_ID[blockId];
  return idx > 0 ? STATION_KEYS[idx - 1] : null;
}

// ============================================================================
// Sculpted Palette & Strictly Clamped HDR Helpers (<= 2.0, NormalBlending)
// ============================================================================

const GOLD_BASE: RGB = [0.64, 0.46, 0.16];
const GOLD_RIM: RGB = [0.98, 0.86, 0.46];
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
const BRONZE_RIM: RGB = [0.76, 0.46, 0.20];
const CRYSTAL_SHADE_BASE: RGB = [0.58, 0.62, 0.68];
const CRYSTAL_SHADE_RIM: RGB = [0.34, 0.36, 0.40];

const scratchColor = new THREE.Color();

function makeClampedColor(hex: number, boost: number, floor = 0.03, maxVal = MAX_HDR): THREE.Color {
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

/**
 * Clamp baked vertex colors to `<= maxChannel` so luminous crystals combining `vertexColors: true`
 * with an HDR `MeshBasicMaterial` color never exceed `MAX_HDR` (2.0) even after multiplication.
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
    color: makeClampedColor(hex, boost, opts.floor ?? 0.03, MAX_HDR),
    vertexColors: opts.vertexColors ?? false,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    blending: THREE.NormalBlending,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    side: opts.side ?? THREE.FrontSide,
    toneMapped: false,
  });
}

// ============================================================================
// Shared Geometries & Materials Container (Instance-Owned for Clean Disposal)
// ============================================================================

interface StationAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];

  // Shared sculpted vertex-color opaque material
  sculptedMat: THREE.MeshBasicMaterial;

  // 1. prism_crucible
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

  // 2. eclipse_forge
  eclipseTalonGeo: THREE.BufferGeometry;
  eclipseOrbGeo: THREE.BufferGeometry;
  eclipseRimGeo: THREE.BufferGeometry;
  eclipseCoronaGeo: THREE.BufferGeometry;
  eclipseSpurGeo: THREE.BufferGeometry;
  eclipseSubRingGeo: THREE.BufferGeometry;
  eclipseSparkGeo: THREE.BufferGeometry;
  eclipseGoldHdrMat: THREE.MeshBasicMaterial;
  eclipseGoldRingMat: THREE.MeshBasicMaterial;
  eclipseVioletHdrMat: THREE.MeshBasicMaterial;

  // 3. runeloom
  loomCollarGeo: THREE.BufferGeometry;
  loomPostGeo: THREE.BufferGeometry;
  loomFrameGeo: THREE.BufferGeometry;
  loomHexRingGeo: THREE.BufferGeometry;
  loomThreadGeo: THREE.BufferGeometry;
  loomSpindleGeo: THREE.BufferGeometry;
  loomSpindleCoreGeo: THREE.BufferGeometry;
  loomCyanCoreMat: THREE.MeshBasicMaterial;
  loomCyanRingMat: THREE.MeshBasicMaterial;
  loomIndigoHdrMat: THREE.MeshBasicMaterial;

  // 4. voidkiln
  voidCrownGeo: THREE.BufferGeometry;
  voidHornGeo: THREE.BufferGeometry;
  voidSpurGeo: THREE.BufferGeometry;
  voidOrbGeo: THREE.BufferGeometry;
  voidVeilGeo: THREE.BufferGeometry;
  voidAccretionGeo: THREE.BufferGeometry;
  voidShardGeo: THREE.BufferGeometry;
  voidVioletShardMat: THREE.MeshBasicMaterial;
  voidVioletRingMat: THREE.MeshBasicMaterial;
  voidVeilMat: THREE.MeshBasicMaterial;

  // 5. emberforge
  emberRibGeo: THREE.BufferGeometry;
  emberBrazierGeo: THREE.BufferGeometry;
  emberFiligreeGeo: THREE.BufferGeometry;
  emberCrystalGeo: THREE.BufferGeometry;
  emberClaspGeo: THREE.BufferGeometry;
  emberCinderGeo: THREE.BufferGeometry;
  emberCrystalMat: THREE.MeshBasicMaterial;
  emberGlowMat: THREE.MeshBasicMaterial;
}

// ============================================================================
// Per-Kind Animated Slot Handles
// ============================================================================

interface PrismParts {
  outerCrystal: THREE.Mesh;
  innerCore: THREE.Group;
  calibRing: THREE.Group;
  satellites: THREE.Group;
}

interface EclipseParts {
  orbGroup: THREE.Group;
  coronaRing: THREE.Group;
  subRing: THREE.Mesh;
  sparks: THREE.Mesh[];
}

interface RuneloomParts {
  weaveGroup: THREE.Group;
  hexA: THREE.Mesh;
  hexB: THREE.Mesh;
  spindleOrbit: THREE.Group;
  spindleA: THREE.Group;
  spindleB: THREE.Group;
}

interface VoidkilnParts {
  orbGroup: THREE.Group;
  veil: THREE.Mesh;
  accretion: THREE.Mesh;
  shards: THREE.Mesh[];
}

interface EmberforgeParts {
  brazierGroup: THREE.Group;
  crystalGroup: THREE.Group;
  cinders: THREE.Mesh[];
}

type StationParts =
  | { kind: 'prism_crucible'; p: PrismParts }
  | { kind: 'eclipse_forge'; p: EclipseParts }
  | { kind: 'runeloom'; p: RuneloomParts }
  | { kind: 'voidkiln'; p: VoidkilnParts }
  | { kind: 'emberforge'; p: EmberforgeParts };

interface StationSlot {
  kind: StationKind;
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
  root: THREE.Group;
  parts: StationParts;
}

// ============================================================================
// StationView Implementation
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

  // Zero-alloc reusable scan buffers
  private scanX = new Int32Array(MAX_SCAN_BUFFER);
  private scanY = new Int32Array(MAX_SCAN_BUFFER);
  private scanZ = new Int32Array(MAX_SCAN_BUFFER);
  private scanKindIdx = new Uint8Array(MAX_SCAN_BUFFER);
  private scanDistSq = new Float32Array(MAX_SCAN_BUFFER);
  private scanOrder = new Int32Array(MAX_SCAN_BUFFER);
  private kindCounts = new Uint16Array(STATION_KEYS.length);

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

    this.assets = this.buildAssets();
    this.pools = {
      prism_crucible: [],
      eclipse_forge: [],
      runeloom: [],
      voidkiln: [],
      emberforge: [],
    };

    for (const kind of STATION_KEYS) {
      for (let i = 0; i < poolPerKind; i++) {
        this.createSlot(kind);
      }
    }

    if (this.scene) this.scene.add(this.group);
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

    // ---- 1. prism_crucible geometries & materials ----
    const prismCollarGeo = trackGeo(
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
    );
    const prismProngGeo = trackGeo(
      buildCurvedHornGeo(0.32, 0.032, 0.055, -0.02, 0.015, 6, 5, GOLD_BASE, GOLD_RIM),
    );
    const prismOuterGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.32, rx: 0.008, rz: 0.008 },
            { y: -0.14, rx: 0.16, rz: 0.16, sideFlare: 0.16 },
            { y: 0.04, rx: 0.20, rz: 0.20, sideFlare: 0.20, frontCrest: 0.03, backCrest: 0.03 },
            { y: 0.18, rx: 0.14, rz: 0.14, sideFlare: 0.14 },
            { y: 0.35, rx: 0.008, rz: 0.008 },
          ],
          6,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.12, metallicSpec: 0.20 },
        ),
        1.0,
      ),
    );
    const prismInnerGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.21, rx: 0.006, rz: 0.006 },
            { y: -0.06, rx: 0.095, rz: 0.095, sideFlare: 0.18 },
            { y: 0.05, rx: 0.11, rz: 0.11, sideFlare: 0.22 },
            { y: 0.22, rx: 0.006, rz: 0.006 },
          ],
          6,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.10, metallicSpec: 0.18 },
        ),
        1.0,
      ),
    );
    const prismClaspGeo = trackGeo(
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
    );
    const prismRingGeo = trackGeo(
      bakeSculptedGeo(
        new THREE.TorusGeometry(0.43, 0.023, 6, 8).toNonIndexed(),
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.16, metallicSpec: 0.46 },
      ),
    );
    const prismTrackGeo = trackGeo(new THREE.TorusGeometry(0.365, 0.011, 5, 16));
    const prismNodeGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.06, rx: 0.005, rz: 0.005 },
            { y: 0.0, rx: 0.036, rz: 0.036, sideFlare: 0.18 },
            { y: 0.06, rx: 0.005, rz: 0.005 },
          ],
          4,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.08, metallicSpec: 0.16 },
        ),
        1.0,
      ),
    );
    const prismOuterMat = trackMat(
      makeNormalHdrMat(0x88eeff, 1.62, {
        vertexColors: true,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    );
    const prismInnerMat = trackMat(
      makeNormalHdrMat(0xd4a8ff, 1.82, {
        vertexColors: true,
        transparent: false,
      }),
    );
    const prismGlowMat = trackMat(
      makeNormalHdrMat(0x7ae8ff, 1.78, {
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );

    // ---- 2. eclipse_forge geometries & materials ----
    const eclipseTalonGeo = trackGeo(
      buildCurvedHornGeo(0.36, 0.038, 0.065, -0.03, 0.02, 6, 5, OBSIDIAN_DARK_BASE, OBSIDIAN_GOLD_RIM),
    );
    const eclipseOrbGeo = trackGeo(
      bakeSculptedGeo(
        new THREE.IcosahedronGeometry(0.155, 1),
        OBSIDIAN_DARK_BASE,
        OBSIDIAN_ECLIPSE_RIM,
        { aoStrength: 0.34, rimPower: 1.5, rimStrength: 0.62, metallicSpec: 0.28 },
      ),
    );
    const eclipseRimGeo = trackGeo(new THREE.TorusGeometry(0.185, 0.013, 5, 18));
    const eclipseCoronaGeo = trackGeo(
      bakeSculptedGeo(
        new THREE.TorusGeometry(0.41, 0.025, 6, 12).toNonIndexed(),
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.18, metallicSpec: 0.48 },
      ),
    );
    const eclipseSpurGeo = trackGeo(
      buildCurvedHornGeo(0.17, 0.024, 0.055, -0.01, 0.01, 5, 4, OBSIDIAN_DARK_BASE, GOLD_RIM),
    );
    const eclipseSubRingGeo = trackGeo(new THREE.TorusGeometry(0.33, 0.011, 5, 16));
    const eclipseSparkGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.055, rx: 0.004, rz: 0.004 },
            { y: 0.0, rx: 0.026, rz: 0.026, sideFlare: 0.20 },
            { y: 0.065, rx: 0.004, rz: 0.004 },
          ],
          4,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.08, metallicSpec: 0.15 },
        ),
        1.0,
      ),
    );
    const eclipseGoldHdrMat = trackMat(
      makeNormalHdrMat(0xffbe48, 1.88, {
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
      }),
    );
    const eclipseGoldRingMat = trackMat(
      makeNormalHdrMat(0xffc24c, 1.86, {
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    const eclipseVioletHdrMat = trackMat(
      makeNormalHdrMat(0xc46aff, 1.76, {
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      }),
    );

    // ---- 3. runeloom geometries & materials ----
    const loomCollarGeo = trackGeo(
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
    );
    const loomPostGeo = trackGeo(
      buildCurvedHornGeo(0.38, 0.034, 0.06, -0.02, 0.015, 6, 5, SILVER_BASE, SILVER_RIM),
    );
    const loomFrameGeo = trackGeo(
      bakeSculptedGeo(
        new THREE.TorusGeometry(0.44, 0.020, 6, 8).toNonIndexed(),
        SILVER_BASE,
        SILVER_RIM,
        { aoStrength: 0.18, metallicSpec: 0.42 },
      ),
    );
    const loomHexRingGeo = trackGeo(new THREE.TorusGeometry(0.35, 0.011, 5, 6));
    const loomThreadGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.68, 4, 1));
    const loomSpindleGeo = trackGeo(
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
    const loomCyanCoreMat = trackMat(
      makeNormalHdrMat(0x74d8ff, 1.82, {
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const loomCyanRingMat = trackMat(
      makeNormalHdrMat(0x74d8ff, 1.80, {
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    const loomIndigoHdrMat = trackMat(
      makeNormalHdrMat(0x9a7aff, 1.76, {
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      }),
    );

    // ---- 4. voidkiln geometries & materials ----
    const voidCrownGeo = trackGeo(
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
    );
    const voidHornGeo = trackGeo(
      buildCurvedHornGeo(0.76, 0.068, -0.15, -0.05, 0.04, 7, 5, BASALT_BASE, BASALT_VIOLET_RIM),
    );
    const voidSpurGeo = trackGeo(
      buildCurvedHornGeo(0.28, 0.036, 0.09, -0.02, 0.02, 5, 4, BASALT_BASE, BASALT_VIOLET_RIM),
    );
    const voidOrbGeo = trackGeo(
      bakeSculptedGeo(
        new THREE.IcosahedronGeometry(0.165, 1),
        VOID_CORE_BASE,
        VOID_CORE_RIM,
        { aoStrength: 0.38, rimPower: 1.45, rimStrength: 0.68, metallicSpec: 0.22 },
      ),
    );
    const voidVeilGeo = trackGeo(new THREE.IcosahedronGeometry(0.195, 1));
    const voidAccretionGeo = trackGeo(new THREE.TorusGeometry(0.285, 0.013, 5, 18));
    const voidShardGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.065, rx: 0.005, rz: 0.005 },
            { y: 0.0, rx: 0.030, rz: 0.030, sideFlare: 0.18 },
            { y: 0.075, rx: 0.005, rz: 0.005 },
          ],
          4,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.08, metallicSpec: 0.15 },
        ),
        1.0,
      ),
    );
    const voidVioletShardMat = trackMat(
      makeNormalHdrMat(0xc85eff, 1.88, {
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const voidVioletRingMat = trackMat(
      makeNormalHdrMat(0xc85eff, 1.84, {
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    const voidVeilMat = trackMat(
      makeNormalHdrMat(0xb44cff, 1.72, {
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
    );

    // ---- 5. emberforge geometries & materials ----
    const emberRibGeo = trackGeo(
      buildCurvedHornGeo(0.46, 0.042, -0.075, -0.02, 0.02, 6, 5, IRON_BASE, BRONZE_RIM),
    );
    const emberBrazierGeo = trackGeo(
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
    );
    const emberFiligreeGeo = trackGeo(new THREE.TorusGeometry(0.365, 0.013, 5, 16));
    const emberCrystalGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.29, rx: 0.008, rz: 0.008 },
            { y: -0.13, rx: 0.145, rz: 0.145, sideFlare: 0.18 },
            { y: 0.04, rx: 0.185, rz: 0.185, sideFlare: 0.22, frontCrest: 0.035, backCrest: 0.035 },
            { y: 0.17, rx: 0.125, rz: 0.125, sideFlare: 0.14 },
            { y: 0.33, rx: 0.008, rz: 0.008 },
          ],
          6,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.10, metallicSpec: 0.18 },
        ),
        1.0,
      ),
    );
    const emberClaspGeo = trackGeo(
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
    );
    const emberCinderGeo = trackGeo(
      clampGeoVertexColors(
        buildLoftedArmorGeo(
          [
            { y: -0.05, rx: 0.004, rz: 0.004 },
            { y: 0.0, rx: 0.028, rz: 0.028, sideFlare: 0.16 },
            { y: 0.055, rx: 0.004, rz: 0.004 },
          ],
          4,
          CRYSTAL_SHADE_BASE,
          CRYSTAL_SHADE_RIM,
          { aoStrength: 0.08, metallicSpec: 0.14 },
        ),
        1.0,
      ),
    );
    const emberCrystalMat = trackMat(
      makeNormalHdrMat(0xff9a28, 1.90, {
        vertexColors: true,
        transparent: false,
      }),
    );
    const emberGlowMat = trackMat(
      makeNormalHdrMat(0xffb440, 1.84, {
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );

    return {
      geos,
      mats,
      sculptedMat,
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
      eclipseSparkGeo,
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
      loomCyanCoreMat,
      loomCyanRingMat,
      loomIndigoHdrMat,
      voidCrownGeo,
      voidHornGeo,
      voidSpurGeo,
      voidOrbGeo,
      voidVeilGeo,
      voidAccretionGeo,
      voidShardGeo,
      voidVioletShardMat,
      voidVioletRingMat,
      voidVeilMat,
      emberRibGeo,
      emberBrazierGeo,
      emberFiligreeGeo,
      emberCrystalGeo,
      emberClaspGeo,
      emberCinderGeo,
      emberCrystalMat,
      emberGlowMat,
    };
  }

  // --------------------------------------------------------------------------
  // Pooled Topper Rig Builders (1 per StationKind)
  // --------------------------------------------------------------------------

  private createSlot(kind: StationKind): StationSlot {
    const root = new THREE.Group();
    root.name = `station_${kind}`;
    root.visible = false;
    root.frustumCulled = false;

    let parts: StationParts;
    switch (kind) {
      case 'prism_crucible':
        parts = { kind, p: this.populatePrismCrucible(root) };
        break;
      case 'eclipse_forge':
        parts = { kind, p: this.populateEclipseForge(root) };
        break;
      case 'runeloom':
        parts = { kind, p: this.populateRuneloom(root) };
        break;
      case 'voidkiln':
        parts = { kind, p: this.populateVoidkiln(root) };
        break;
      case 'emberforge':
        parts = { kind, p: this.populateEmberforge(root) };
        break;
    }

    this.group.add(root);
    const slot: StationSlot = {
      kind,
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
      root,
      parts,
    };
    this.pools[kind].push(slot);
    this.allSlots.push(slot);
    return slot;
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
    const innerShard = new THREE.Mesh(a.prismInnerGeo, a.prismInnerMat);
    const innerClasp = new THREE.Mesh(a.prismClaspGeo, a.sculptedMat);
    innerShard.frustumCulled = false;
    innerClasp.frustumCulled = false;
    innerShard.renderOrder = 4;
    innerCore.add(innerShard, innerClasp);
    root.add(innerCore);

    // Gilded calibration ring + luminous vernier track + 4 cardinal calibration nodes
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
      const node = new THREE.Mesh(a.prismNodeGeo, a.prismInnerMat);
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

    return { outerCrystal, innerCore, calibRing, satellites };
  }

  private populateEclipseForge(root: THREE.Group): EclipseParts {
    const a = this.assets;

    // 4 curved obsidian-gold containment talons hugging forge top
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * 0.5 + Math.PI * 0.25;
      const talon = new THREE.Mesh(a.eclipseTalonGeo, a.sculptedMat);
      talon.position.set(Math.cos(ang) * 0.34, 1.0, Math.sin(ang) * 0.34);
      talon.rotation.y = -ang + Math.PI * 0.5;
      talon.rotation.z = -0.22;
      talon.frustumCulled = false;
      root.add(talon);
    }

    // Levitating dark-core obsidian eclipse orb + molten-gold eclipse rim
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

    // Sculpted brushed-gold eclipse corona ring with 8 curved solar-eclipse spurs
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

    // Counter-tilted eclipse violet halo ring
    const subRing = new THREE.Mesh(a.eclipseSubRingGeo, a.eclipseVioletHdrMat);
    subRing.position.set(0, 1.56, 0);
    subRing.rotation.set(1.02, 0, -0.35);
    subRing.frustumCulled = false;
    subRing.renderOrder = 5;
    root.add(subRing);

    // 6 orbiting faceted anvil sparks
    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const sparkMat = i % 2 === 0 ? a.eclipseGoldHdrMat : a.eclipseVioletHdrMat;
      const spark = new THREE.Mesh(a.eclipseSparkGeo, sparkMat);
      spark.frustumCulled = false;
      spark.renderOrder = 5;
      root.add(spark);
      sparks.push(spark);
    }

    return { orbGroup, coronaRing, subRing, sparks };
  }

  private populateRuneloom(root: THREE.Group): RuneloomParts {
    const a = this.assets;

    // Astral loom collar + twin curved tension posts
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

    // Taut glowing rune-weave geometric ring + outer silver frame + 6 taut warp threads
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

    // 6 taut geometric warp threads forming a star-weave across the ring plane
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

    const spindleA = makeSpindle(0.25, 0.34);
    const spindleB = makeSpindle(-0.25, -0.34);
    spindleOrbit.add(spindleA, spindleB);
    root.add(spindleOrbit);

    return { weaveGroup, hexA, hexB, spindleOrbit, spindleA, spindleB };
  }

  private populateVoidkiln(root: THREE.Group): VoidkilnParts {
    const a = this.assets;

    // Hexagonal basalt kiln crown + 3 curved basalt-violet horns with dorsal spurs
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

    // Hovering dark-core singularity ember orb + violet veil + accretion ring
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

    // 3 orbiting singularity ember shards spiraling between the horns
    const shards: THREE.Mesh[] = [];
    for (let s = 0; s < 3; s++) {
      const shard = new THREE.Mesh(a.voidShardGeo, a.voidVioletShardMat);
      shard.frustumCulled = false;
      shard.renderOrder = 5;
      root.add(shard);
      shards.push(shard);
    }

    return { orbGroup, veil, accretion, shards };
  }

  private populateEmberforge(root: THREE.Group): EmberforgeParts {
    const a = this.assets;

    // 4 curved forged-iron brazier corner ribs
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

    // Iron-bronze brazier halo + inset glowing molten-amber filigree ring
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

    // Pulsing faceted molten-amber hearth crystal + forged-iron waist clasp
    const crystalGroup = new THREE.Group();
    crystalGroup.position.set(0, 1.52, 0);
    crystalGroup.frustumCulled = false;
    const crystal = new THREE.Mesh(a.emberCrystalGeo, a.emberCrystalMat);
    crystal.frustumCulled = false;
    crystal.renderOrder = 5;
    const clasp = new THREE.Mesh(a.emberClaspGeo, a.sculptedMat);
    clasp.frustumCulled = false;
    crystalGroup.add(crystal, clasp);
    root.add(crystalGroup);

    // 4 rising molten cinder shards
    const cinders: THREE.Mesh[] = [];
    for (let c = 0; c < 4; c++) {
      const cinder = new THREE.Mesh(a.emberCinderGeo, a.emberGlowMat);
      cinder.frustumCulled = false;
      cinder.renderOrder = 5;
      root.add(cinder);
      cinders.push(cinder);
    }

    return { brazierGroup, crystalGroup, cinders };
  }

  // --------------------------------------------------------------------------
  // Public API: setStations, scanAround, setDim, setViewerPosition, update, dispose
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

  /** Update viewer coordinates used for distance culling without triggering a voxel scan. */
  setViewerPosition(x: number, y: number, z: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    this.hasViewerPos = true;
    this.viewerX = x;
    this.viewerY = y;
    this.viewerZ = z;
    this.refreshVisibility();
  }

  /** Replace the full set of endgame crafting station overlays (with pooling & dimension filtering). */
  setStations(stations: readonly StationRecord[], activeDim?: number): void {
    if (this.disposed) return;
    if (activeDim !== undefined) this.activeDim = activeDim;

    this.kindCounts.fill(0);

    for (let i = 0; i < stations.length; i++) {
      const rec = stations[i];
      if (!rec || !isStationKey(rec.kind)) continue;
      const kIdx = STATION_KEYS.indexOf(rec.kind);
      const used = this.kindCounts[kIdx];
      if (used >= this.maxPerKind) continue;

      const pool = this.pools[rec.kind];
      const slot = used < pool.length ? pool[used] : this.createSlot(rec.kind);
      this.kindCounts[kIdx] = used + 1;

      const dim = rec.dim ?? this.activeDim;
      this.assignSlot(slot, rec.x, rec.y, rec.z, dim);
    }

    // Hide any unused pooled slots
    for (let k = 0; k < STATION_KEYS.length; k++) {
      const pool = this.pools[STATION_KEYS[k]];
      const used = this.kindCounts[k];
      for (let i = used; i < pool.length; i++) {
        pool[i].active = false;
        pool[i].root.visible = false;
      }
    }
  }

  /**
   * Scan nearby loaded voxels around `(px, py, pz)` for placed endgame crafting stations
   * (`prism_crucible`, `eclipse_forge`, `runeloom`, `voidkiln`, `emberforge`) using a zero-alloc
   * flat lookup pass, binding closest stations into the per-kind mesh pools.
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

    this.hasViewerPos = true;
    this.viewerX = px;
    this.viewerY = py;
    this.viewerZ = pz;
    this.lastScanX = px;
    this.lastScanY = py;
    this.lastScanZ = pz;
    this.lastScanDim = this.activeDim;
    this.scanTimer = this.scanInterval;

    const r = Math.max(1, Math.floor(opts?.radius ?? this.scanRadius));
    const yr = Math.max(1, Math.floor(opts?.yRadius ?? this.scanYRadius));
    const bx = Math.floor(px);
    const by = Math.floor(py);
    const bz = Math.floor(pz);
    const y0 = Math.max(0, by - yr);
    const y1 = by + yr;

    let found = 0;
    for (let y = y0; y <= y1 && found < MAX_SCAN_BUFFER; y++) {
      const dy = y - py;
      const dy2 = dy * dy;
      for (let dz = -r; dz <= r && found < MAX_SCAN_BUFFER; dz++) {
        const z = bz + dz;
        const fz = z + 0.5 - pz;
        const dyz2 = dy2 + fz * fz;
        for (let dx = -r; dx <= r && found < MAX_SCAN_BUFFER; dx++) {
          const x = bx + dx;
          const id = world.getBlock(x, y, z);
          if (id <= 0 || id >= 256) continue;
          const kIdx = KIND_IDX_BY_BLOCK_ID[id];
          if (kIdx === 0) continue;

          const fx = x + 0.5 - px;
          this.scanX[found] = x;
          this.scanY[found] = y;
          this.scanZ[found] = z;
          this.scanKindIdx[found] = kIdx - 1;
          this.scanDistSq[found] = dyz2 + fx * fx;
          this.scanOrder[found] = found;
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

    this.kindCounts.fill(0);
    let assigned = 0;
    for (let i = 0; i < found; i++) {
      const idx = this.scanOrder[i];
      const kIdx = this.scanKindIdx[idx];
      const used = this.kindCounts[kIdx];
      if (used >= this.maxPerKind) continue;

      const kind = STATION_KEYS[kIdx];
      const pool = this.pools[kind];
      const slot = used < pool.length ? pool[used] : this.createSlot(kind);
      this.kindCounts[kIdx] = used + 1;
      this.assignSlot(slot, this.scanX[idx], this.scanY[idx], this.scanZ[idx], this.activeDim);
      assigned++;
    }

    for (let k = 0; k < STATION_KEYS.length; k++) {
      const pool = this.pools[STATION_KEYS[k]];
      const used = this.kindCounts[k];
      for (let i = used; i < pool.length; i++) {
        pool[i].active = false;
        pool[i].root.visible = false;
      }
    }

    return assigned;
  }

  private assignSlot(slot: StationSlot, x: number, y: number, z: number, dim: number): void {
    slot.active = true;
    slot.dim = dim;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.wx = x + 0.5;
    slot.wy = y;
    slot.wz = z + 0.5;
    slot.phase = phaseFromCoord(x, y, z);
    slot.root.position.set(slot.wx, slot.wy, slot.wz);

    this.updateSlotVisibility(slot);
  }

  private updateSlotVisibility(slot: StationSlot): void {
    if (!slot.active || slot.dim !== this.activeDim) {
      slot.inRange = false;
      slot.root.visible = false;
      return;
    }
    if (!this.hasViewerPos) {
      slot.inRange = true;
      slot.root.visible = true;
      slot.root.scale.setScalar(1);
      return;
    }
    const dx = slot.wx - this.viewerX;
    const dy = slot.wy - this.viewerY;
    const dz = slot.wz - this.viewerZ;
    const d2 = dx * dx + dy * dy + dz * dz;
    const inRange = d2 <= this.maxDistSq;
    slot.inRange = inRange;
    slot.root.visible = inRange;
    if (inRange) {
      // Smooth scale ease-out across the outer 2.5 blocks before culling
      const fadeStart = Math.max(0, this.maxDistance - 2.5);
      if (d2 > fadeStart * fadeStart) {
        const dist = Math.sqrt(d2);
        const s = 1 - smoothstep(fadeStart, this.maxDistance, dist) * 0.45;
        slot.root.scale.setScalar(s);
      } else {
        slot.root.scale.setScalar(1);
      }
    }
  }

  private refreshVisibility(): void {
    for (let i = 0; i < this.allSlots.length; i++) {
      this.updateSlotVisibility(this.allSlots[i]);
    }
  }

  /**
   * Animate all visible endgame crafting station toppers.
   * Optionally accepts `(world, px, py, pz, activeDim)` to run throttled `scanAround` + live distance culling.
   */
  update(
    dt: number,
    time: number,
    world?: StationWorldReader,
    px?: number,
    py?: number,
    pz?: number,
    activeDim?: number,
  ): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
    const t = Number.isFinite(time) ? time : 0;

    if (
      world &&
      px !== undefined &&
      py !== undefined &&
      pz !== undefined &&
      Number.isFinite(px) &&
      Number.isFinite(py) &&
      Number.isFinite(pz)
    ) {
      if (activeDim !== undefined && activeDim !== this.activeDim) {
        this.activeDim = activeDim;
      }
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
    }

    for (let i = 0; i < this.allSlots.length; i++) {
      const slot = this.allSlots[i];
      if (!slot.active || !slot.root.visible) continue;

      const ph = slot.phase;
      const parts = slot.parts;

      switch (parts.kind) {
        case 'prism_crucible': {
          const { outerCrystal, innerCore, calibRing, satellites } = parts.p;
          const bob = Math.sin(t * 2.1 + ph) * 0.065;
          outerCrystal.position.y = 1.54 + bob;
          outerCrystal.rotation.set(
            Math.sin(t * 1.15 + ph) * 0.10,
            t * 1.25 + ph,
            Math.cos(t * 0.95 + ph) * 0.10,
          );

          // Inner prism counter-rotates briskly in reverse with subtle breath pulse
          innerCore.position.y = 1.54 - bob * 0.45;
          innerCore.rotation.set(
            Math.cos(t * 1.35 + ph) * 0.14,
            -t * 2.1 + ph,
            Math.sin(t * 1.1 + ph) * 0.14,
          );
          const pulse = 0.96 + 0.08 * Math.sin(t * 3.1 + ph);
          innerCore.scale.setScalar(pulse);

          // Gilded calibration ring precesses like a celestial astrolabe
          calibRing.position.y = 1.54 + bob * 0.5;
          calibRing.rotation.set(
            0.34 * Math.sin(t * 0.85 + ph),
            -t * 0.72 + ph,
            0.34 * Math.cos(t * 0.75 + ph),
          );

          satellites.position.y = 1.54 + bob * 0.7;
          satellites.rotation.set(0.32, t * 1.85 + ph, -0.24);
          break;
        }

        case 'eclipse_forge': {
          const { orbGroup, coronaRing, subRing, sparks } = parts.p;
          const bob = Math.sin(t * 1.85 + ph) * 0.055;
          const throb = 0.97 + 0.06 * Math.sin(t * 2.8 + ph);
          orbGroup.position.y = 1.56 + bob;
          orbGroup.rotation.set(Math.sin(t * 0.9 + ph) * 0.12, t * 0.9 + ph, 0);
          orbGroup.scale.setScalar(throb);

          // Corona ring + 8 spurs tilt and spin smoothly
          coronaRing.position.y = 1.56 + bob * 0.6;
          coronaRing.rotation.set(
            0.52 + Math.sin(t * 0.8 + ph) * 0.18,
            t * 1.15 + ph,
            0.22 * Math.cos(t * 0.95 + ph),
          );

          subRing.position.y = 1.56 + bob * 0.8;
          subRing.rotation.set(1.02 + Math.cos(t * 1.1 + ph) * 0.22, -t * 1.65 + ph, -0.35);

          // 6 orbiting anvil sparks along staggered inclined ellipses
          for (let s = 0; s < sparks.length; s++) {
            const sp = sparks[s];
            const ang = t * (1.8 + (s % 3) * 0.42) + ph + (s * Math.PI * 2) / sparks.length;
            const rad = 0.34 + (s % 2) * 0.11;
            const inc = (s % 2 === 0 ? 0.14 : -0.14) * Math.sin(ang * 1.5 + s);
            sp.position.set(
              Math.cos(ang) * rad,
              1.56 + bob * 0.4 + inc,
              Math.sin(ang) * rad,
            );
            sp.rotation.set(ang * 0.7, -ang, 0.35);
            const flicker = 0.75 + 0.35 * (0.5 + 0.5 * Math.sin(t * 6.4 + ph + s * 1.7));
            sp.scale.setScalar(flicker);
          }
          break;
        }

        case 'runeloom': {
          const { weaveGroup, hexA, hexB, spindleOrbit, spindleA, spindleB } = parts.p;
          const bob = Math.sin(t * 1.9 + ph) * 0.045;
          weaveGroup.position.y = 1.50 + bob * 0.5;
          weaveGroup.rotation.set(
            0.16 * Math.sin(t * 0.85 + ph),
            t * 0.55 + ph,
            0.16 * Math.cos(t * 0.75 + ph),
          );

          hexA.rotation.z = t * 0.95 + ph;
          hexB.rotation.z = Math.PI / 6 - t * 1.25 - ph;
          const weavePulse = 0.96 + 0.06 * Math.sin(t * 3.0 + ph);
          hexA.scale.setScalar(weavePulse);
          hexB.scale.setScalar(1.98 - weavePulse);

          // Twin astral spindles orbit & bob in anti-phase while spinning rapidly on their own axes
          spindleOrbit.position.y = 1.54 + bob * 0.6;
          spindleOrbit.rotation.y = -t * 1.35 + ph;
          const shuttle = Math.sin(t * 2.8 + ph) * 0.095;
          spindleA.position.y = shuttle;
          spindleB.position.y = -shuttle;
          spindleA.rotation.y = t * 4.2 + ph;
          spindleB.rotation.y = -t * 4.2 - ph;
          break;
        }

        case 'voidkiln': {
          const { orbGroup, veil, accretion, shards } = parts.p;
          const bob = Math.sin(t * 1.75 + ph) * 0.06;
          // Deep gravitational singularity pulse
          const breath = 0.94 + 0.10 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + ph), 1.6);
          orbGroup.position.y = 1.50 + bob;
          orbGroup.rotation.y = t * 0.85 + ph;
          orbGroup.scale.setScalar(breath);

          veil.rotation.set(-t * 1.1 + ph, t * 0.75, 0);
          const veilScale = 1.0 + 0.09 * Math.sin(t * 3.8 + ph);
          veil.scale.setScalar(veilScale);

          accretion.rotation.set(
            1.18 + Math.sin(t * 1.05 + ph) * 0.24,
            t * 1.95 + ph,
            0.28 + Math.cos(t * 0.9 + ph) * 0.16,
          );

          for (let s = 0; s < shards.length; s++) {
            const sh = shards[s];
            const ang = -t * 1.75 + ph + (s * Math.PI * 2) / shards.length;
            const rad = 0.27 + 0.04 * Math.sin(t * 2.4 + ph + s * 2.1);
            sh.position.set(
              Math.cos(ang) * rad,
              1.50 + bob * 0.5 + Math.sin(t * 2.9 + ph + s * 2.09) * 0.11,
              Math.sin(ang) * rad,
            );
            sh.rotation.set(0.4, -ang, t * 2.2 + s);
          }
          break;
        }

        case 'emberforge': {
          const { brazierGroup, crystalGroup, cinders } = parts.p;
          const bob = Math.sin(t * 2.2 + ph) * 0.055;
          // Rhythmic bellows heartbeat: gentle dip -> sharp molten swell -> settle
          const rawBeat = 0.5 + 0.5 * Math.sin(t * 3.2 + ph);
          const bellows = 0.93 + 0.14 * Math.pow(rawBeat, 2.2);

          brazierGroup.position.y = 1.38 + bob * 0.4;
          brazierGroup.rotation.set(
            0.10 * Math.sin(t * 1.1 + ph),
            -t * 0.65 + ph,
            0.10 * Math.cos(t * 0.95 + ph),
          );

          crystalGroup.position.y = 1.52 + bob;
          crystalGroup.rotation.set(
            Math.sin(t * 1.2 + ph) * 0.08,
            t * 1.45 + ph,
            Math.cos(t * 1.0 + ph) * 0.08,
          );
          crystalGroup.scale.set(brazierScale(bellows), bellows, brazierScale(bellows));

          // 4 rising helical molten cinder shards
          for (let c = 0; c < cinders.length; c++) {
            const ci = cinders[c];
            const u = ((t * 0.55 + ph * 0.16 + c * 0.25) % 1 + 1) % 1;
            const ang = u * Math.PI * 2.4 + ph + c * (Math.PI * 0.5);
            const rad = 0.28 * (1 - u * 0.42);
            ci.position.set(
              Math.cos(ang) * rad,
              1.18 + u * 0.72,
              Math.sin(ang) * rad,
            );
            ci.rotation.set(u * 3.0, ang, u * 2.0);
            const fade = Math.sin(u * Math.PI);
            ci.scale.setScalar(0.35 + fade * 0.85);
          }
          break;
        }
      }
    }
  }

  /** Hide all active station overlays and reset scanner cache. */
  clear(): void {
    for (let i = 0; i < this.allSlots.length; i++) {
      this.allSlots[i].active = false;
      this.allSlots[i].inRange = false;
      this.allSlots[i].root.visible = false;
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
  return 0.95 + (bellows - 0.93) * 0.72;
}
