// Sculpted 3D Boss Trophy Pedestals & Sanctuary Trophies (`trophyView.ts`):
// Builds high-craft tiered octagonal stone-and-obsidian trophy pedestals crowned with
// 13 bespoke levitating & counter-rotating 3D boss crests (8 Story Bosses + 5 Endgame
// Domain Bosses). Strictly zero raw cube primitives, NormalBlending only, clamped HDR <= 1.70,
// smooth idle levitation, proximity resonance shimmer, and deterministic resource disposal.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  BOSS_TROPHIES,
  BOSS_TROPHY_BY_ID,
  resolveBossTrophy,
  type BossTrophyDef,
  type TrophyArchetype,
} from '../data/trophies';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

export const TROPHY_MAX_HDR = 1.7;
const DEFAULT_MAX_DISTANCE = 36;
const DEFAULT_RESONANCE_RADIUS = 5.5;
const BASE_CREST_Y = 1.54;

// ============================================================================
// Sculpted Palette & Strictly Clamped HDR Helpers (<= 1.70, NormalBlending)
// ============================================================================

const STONE_DARK: RGB = [0.11, 0.115, 0.145];
const STONE_RIM: RGB = [0.36, 0.37, 0.44];
const OBSIDIAN_BASE: RGB = [0.055, 0.052, 0.088];
const OBSIDIAN_RIM: RGB = [0.34, 0.28, 0.46];
const GILDED_BASE: RGB = [0.42, 0.25, 0.055];
const GILDED_RIM: RGB = [0.88, 0.64, 0.22];
const TARNISHED_SILVER_BASE: RGB = [0.24, 0.26, 0.34];
const TARNISHED_SILVER_RIM: RGB = [0.68, 0.76, 0.92];
const IRONWOOD_BASE: RGB = [0.18, 0.14, 0.10];
const IRONWOOD_RIM: RGB = [0.46, 0.62, 0.34];
const BONE_BASE: RGB = [0.62, 0.59, 0.50];
const BONE_RIM: RGB = [0.88, 0.86, 0.78];
const MIRE_BASE: RGB = [0.11, 0.17, 0.16];
const MIRE_RIM: RGB = [0.42, 0.78, 0.66];
const BRONZE_BASE: RGB = [0.54, 0.34, 0.15];
const BRONZE_RIM: RGB = [0.94, 0.72, 0.36];
const SAND_CARAPACE_BASE: RGB = [0.34, 0.22, 0.12];
const SAND_CARAPACE_RIM: RGB = [0.84, 0.56, 0.26];
const FROST_NAVY_BASE: RGB = [0.10, 0.18, 0.30];
const FROST_NAVY_RIM: RGB = [0.58, 0.88, 0.98];
const NIGHT_STEEL_BASE: RGB = [0.09, 0.085, 0.14];
const NIGHT_STEEL_RIM: RGB = [0.58, 0.64, 0.88];
const NIGHT_VOID_BASE: RGB = [0.02, 0.018, 0.048];
const NIGHT_VOID_RIM: RGB = [0.48, 0.62, 0.96];
const VOLCANIC_BASE: RGB = [0.075, 0.048, 0.044];
const VOLCANIC_RIM: RGB = [0.86, 0.44, 0.16];
const CRYSTAL_SHADE_BASE: RGB = [0.58, 0.62, 0.68];
const CRYSTAL_SHADE_RIM: RGB = [0.34, 0.36, 0.40];

const scratchColor = new THREE.Color();

function hexToRgb(hex: number, scale = 1): RGB {
  scratchColor.setHex(hex);
  return [
    clamp(scratchColor.r * scale, 0, 1),
    clamp(scratchColor.g * scale, 0, 1),
    clamp(scratchColor.b * scale, 0, 1),
  ];
}

function makeClampedHdrColor(
  hex: number,
  boost: number,
  floor = 0.03,
  maxVal = TROPHY_MAX_HDR,
): THREE.Color {
  scratchColor.setHex(hex);
  const out = new THREE.Color();
  const cap = Math.min(maxVal, TROPHY_MAX_HDR);
  setClampedRGB(
    out,
    scratchColor.r * boost + floor,
    scratchColor.g * boost + floor,
    scratchColor.b * boost + floor,
    cap,
  );
  return out;
}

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
    color: makeClampedHdrColor(hex, boost, opts.floor ?? 0.03, TROPHY_MAX_HDR),
    vertexColors: opts.vertexColors ?? false,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    blending: THREE.NormalBlending,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    side: opts.side ?? THREE.FrontSide,
    toneMapped: false,
  });
}

function makeSculptedMat(side: THREE.Side = THREE.FrontSide): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    blending: THREE.NormalBlending,
    side,
  });
}

function phaseFromCoord(x: number, y: number, z: number, salt = 0): number {
  const h =
    (Math.imul(Math.round(x * 16) | 0, 73856093) ^
      Math.imul(Math.round(y * 16) | 0, 19349663) ^
      Math.imul(Math.round(z * 16) | 0, 83492791) ^
      Math.imul(salt | 0, 2654435761)) >>>
    0;
  return ((h % 1024) / 1024) * Math.PI * 2;
}

// ============================================================================
// Reusable Sculpted Geometry Builders (Lathe, Beveled Extrude, Loft, Horn)
// ============================================================================

function ensureNonIndexed(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!raw.index) return raw;
  const geo = raw.toNonIndexed();
  raw.dispose();
  return geo;
}

/** Stepped octagonal stone-and-obsidian pedestal base turned via LatheGeometry. */
function buildLathePlinthGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.54, 0.0),
    new THREE.Vector2(0.54, 0.09),
    new THREE.Vector2(0.47, 0.14),
    new THREE.Vector2(0.45, 0.21),
    new THREE.Vector2(0.35, 0.27),
    new THREE.Vector2(0.28, 0.34),
    new THREE.Vector2(0.26, 0.60),
    new THREE.Vector2(0.32, 0.68),
    new THREE.Vector2(0.44, 0.76),
    new THREE.Vector2(0.48, 0.84),
    new THREE.Vector2(0.43, 0.90),
    new THREE.Vector2(0.001, 0.90),
  ];
  const geo = ensureNonIndexed(new THREE.LatheGeometry(pts, 8));
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.32, metallicSpec: 0.24 });
}

/** Beveled octagonal plinth collar ring built with ExtrudeGeometry (zero cubes). */
function buildBeveledOctagonRingGeo(
  outerR: number,
  innerR: number,
  depth: number,
  bevel: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);

  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });
  raw.rotateX(-Math.PI * 0.5);
  raw.translate(0, -depth * 0.5, 0);
  const geo = ensureNonIndexed(raw);
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.2, metallicSpec: 0.44 });
}

/** Tapered faceted diamond shard for crystals, spores, and cosmic fragments. */
function buildFacetedShardGeo(
  halfH: number,
  radius: number,
  sides: number,
  asymmetry = 0.08,
): THREE.BufferGeometry {
  return clampGeoVertexColors(
    buildLoftedArmorGeo(
      [
        { y: -halfH, rx: 0.004, rz: 0.004 },
        { y: -halfH * 0.25, rx: radius * 0.85, rz: radius * 0.85, sideFlare: 0.16 },
        {
          y: halfH * asymmetry,
          rx: radius,
          rz: radius,
          sideFlare: 0.22,
          frontCrest: radius * 0.16,
          backCrest: radius * 0.14,
        },
        { y: halfH * 0.55, rx: radius * 0.62, rz: radius * 0.62, sideFlare: 0.14 },
        { y: halfH, rx: 0.004, rz: 0.004 },
      ],
      sides,
      CRYSTAL_SHADE_BASE,
      CRYSTAL_SHADE_RIM,
      { aoStrength: 0.1, metallicSpec: 0.18 },
    ),
    1.0,
  );
}

/** Tapered curved crescent blade built via multi-ring lofting. */
function buildCrescentBladeGeo(
  length: number,
  width: number,
  thickness: number,
  curveX: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0.0, rx: width * 0.42, rz: thickness * 0.9, xOff: 0 },
      { y: length * 0.25, rx: width * 0.88, rz: thickness, xOff: curveX * 0.18, sideFlare: 0.26 },
      {
        y: length * 0.58,
        rx: width,
        rz: thickness * 0.85,
        xOff: curveX * 0.52,
        sideFlare: 0.34,
        frontCrest: thickness * 0.5,
      },
      { y: length * 0.84, rx: width * 0.56, rz: thickness * 0.55, xOff: curveX * 0.85, sideFlare: 0.28 },
      { y: length, rx: 0.006, rz: 0.006, xOff: curveX },
    ],
    6,
    base,
    rim,
    { aoStrength: 0.18, metallicSpec: 0.42 },
  );
}

// ============================================================================
// Public Types & Rig Metadata
// ============================================================================

export interface TrophyPlacement {
  readonly id?: string;
  readonly trophyId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw?: number;
  readonly dim?: number;
  readonly scale?: number;
}

export interface TrophyRigData {
  readonly trophyId: string;
  readonly mobKey: string;
  readonly archetype: TrophyArchetype;
  readonly tier: number;
  readonly accentHex: number;
  readonly coreHex: number;
  readonly crestPivot: THREE.Group;
  readonly outerOrbit: THREE.Group;
  readonly innerCore: THREE.Group;
  readonly haloRing: THREE.Mesh;
  readonly haloMat: THREE.MeshBasicMaterial;
  readonly resonanceRing: THREE.Mesh;
  readonly resonanceMat: THREE.MeshBasicMaterial;
  readonly runeBandMat: THREE.MeshBasicMaterial;
  readonly accentGlowMat: THREE.MeshBasicMaterial;
  readonly baseCrestY: number;
  readonly phase: number;
  readonly geos: THREE.BufferGeometry[];
  readonly mats: THREE.Material[];
}

interface CrestContext {
  readonly def: BossTrophyDef;
  readonly sculptedMat: THREE.MeshBasicMaterial;
  readonly sculptedDoubleMat: THREE.MeshBasicMaterial;
  readonly accentGlowMat: THREE.MeshBasicMaterial;
  readonly coreGlowMat: THREE.MeshBasicMaterial;
  readonly accentCrystalMat: THREE.MeshBasicMaterial;
  readonly coreCrystalMat: THREE.MeshBasicMaterial;
  readonly accentRingMat: THREE.MeshBasicMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly trackMat: <T extends THREE.Material>(m: T) => T;
  readonly crestPivot: THREE.Group;
  readonly outerOrbit: THREE.Group;
  readonly innerCore: THREE.Group;
}

// ============================================================================
// Tiered Sculpted Stone-and-Obsidian Pedestal Builder
// ============================================================================

function buildPedestalBase(
  root: THREE.Group,
  def: BossTrophyDef,
  ctx: {
    sculptedMat: THREE.MeshBasicMaterial;
    accentRingMat: THREE.MeshBasicMaterial;
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
    trackMat: <T extends THREE.Material>(m: T) => T;
  },
): {
  haloRing: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  resonanceRing: THREE.Mesh;
  resonanceMat: THREE.MeshBasicMaterial;
  runeBandMat: THREE.MeshBasicMaterial;
} {
  const isEndgame = def.tier >= 5;
  const accentRim = hexToRgb(def.accentHex, isEndgame ? 0.42 : 0.28);
  const stoneBase: RGB = isEndgame ? OBSIDIAN_BASE : STONE_DARK;
  const stoneRim: RGB = [
    clamp((isEndgame ? OBSIDIAN_RIM[0] : STONE_RIM[0]) * 0.65 + accentRim[0] * 0.55, 0, 1),
    clamp((isEndgame ? OBSIDIAN_RIM[1] : STONE_RIM[1]) * 0.65 + accentRim[1] * 0.55, 0, 1),
    clamp((isEndgame ? OBSIDIAN_RIM[2] : STONE_RIM[2]) * 0.65 + accentRim[2] * 0.55, 0, 1),
  ];
  const trimBase: RGB = def.archetype === 'shattered_night_crown' ? TARNISHED_SILVER_BASE : GILDED_BASE;
  const trimRim: RGB = def.archetype === 'shattered_night_crown' ? TARNISHED_SILVER_RIM : GILDED_RIM;

  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'trophy_pedestal';
  plinthGroup.frustumCulled = false;

  // 1. Stepped octagonal stone-and-obsidian altar body (LatheGeometry)
  const plinthGeo = ctx.trackGeo(buildLathePlinthGeo(stoneBase, stoneRim));
  const plinthMesh = new THREE.Mesh(plinthGeo, ctx.sculptedMat);
  plinthMesh.name = 'pedestal_body';
  plinthMesh.frustumCulled = false;
  plinthGroup.add(plinthMesh);

  // 2. Beveled octagonal gilded base plinth ring (ExtrudeGeometry)
  const baseCollarGeo = ctx.trackGeo(
    buildBeveledOctagonRingGeo(0.55, 0.42, 0.055, 0.018, trimBase, trimRim),
  );
  const baseCollar = new THREE.Mesh(baseCollarGeo, ctx.sculptedMat);
  baseCollar.name = 'pedestal_base_collar';
  baseCollar.position.y = 0.12;
  baseCollar.frustumCulled = false;
  plinthGroup.add(baseCollar);

  // 3. Fluted waist column sleeve with sharp armored bevel ridges (buildLoftedArmorGeo)
  const flutedShaftGeo = ctx.trackGeo(
    buildLoftedArmorGeo(
      [
        { y: 0.25, rx: 0.34, rz: 0.34, sideFlare: 0.14 },
        { y: 0.36, rx: 0.28, rz: 0.28, sideFlare: 0.12, frontCrest: 0.035, backCrest: 0.035 },
        { y: 0.50, rx: 0.25, rz: 0.25, sideFlare: 0.10, frontCrest: 0.03, backCrest: 0.03 },
        { y: 0.64, rx: 0.31, rz: 0.31, sideFlare: 0.14 },
        { y: 0.72, rx: 0.39, rz: 0.39, sideFlare: 0.16, frontCrest: 0.04, backCrest: 0.04 },
      ],
      8,
      OBSIDIAN_BASE,
      stoneRim,
      { aoStrength: 0.28, metallicSpec: 0.34 },
    ),
  );
  const flutedShaft = new THREE.Mesh(flutedShaftGeo, ctx.sculptedMat);
  flutedShaft.name = 'pedestal_fluted_shaft';
  flutedShaft.frustumCulled = false;
  plinthGroup.add(flutedShaft);

  // 4. Four tapered fluted corner pilasters (CylinderGeometry, zero cubes)
  const pilasterGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.CylinderGeometry(0.038, 0.056, 0.48, 6, 1)), trimBase, trimRim, {
      aoStrength: 0.22,
      metallicSpec: 0.42,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const ang = i * Math.PI * 0.5 + Math.PI * 0.25;
    const pil = new THREE.Mesh(pilasterGeo, ctx.sculptedMat);
    pil.name = `pedestal_pilaster_${i}`;
    pil.position.set(Math.cos(ang) * 0.31, 0.48, Math.sin(ang) * 0.31);
    pil.rotation.y = -ang;
    pil.frustumCulled = false;
    plinthGroup.add(pil);
  }

  // 5. Beveled upper gilded altar table crown (ExtrudeGeometry)
  const topCrownGeo = ctx.trackGeo(
    buildBeveledOctagonRingGeo(0.50, 0.30, 0.06, 0.022, trimBase, trimRim),
  );
  const topCrown = new THREE.Mesh(topCrownGeo, ctx.sculptedMat);
  topCrown.name = 'pedestal_crown_rim';
  topCrown.position.y = 0.85;
  topCrown.frustumCulled = false;
  plinthGroup.add(topCrown);

  // 6. Four curved gilded cradle prongs rising from the altar crown
  const clawGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.26, 0.034, 0.065, -0.03, 0.018, 6, 5, trimBase, trimRim),
  );
  for (let c = 0; c < 4; c++) {
    const ang = c * Math.PI * 0.5 + Math.PI * 0.25;
    const claw = new THREE.Mesh(clawGeo, ctx.sculptedMat);
    claw.name = `pedestal_claw_${c}`;
    claw.position.set(Math.cos(ang) * 0.37, 0.86, Math.sin(ang) * 0.37);
    claw.rotation.y = -ang + Math.PI * 0.5;
    claw.rotation.z = -0.2;
    claw.frustumCulled = false;
    plinthGroup.add(claw);
  }

  // 7. Recessed arcane rune trim band around the upper capital (NormalBlending, HDR <= 1.70)
  const runeBandGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.455, 0.475, 0.055, 8, 1, true));
  const runeBandMat = ctx.trackMat(
    makeNormalHdrMat(def.accentHex, 1.48, {
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const runeBand = new THREE.Mesh(runeBandGeo, runeBandMat);
  runeBand.name = 'pedestal_rune_band';
  runeBand.position.y = 0.80;
  runeBand.renderOrder = 4;
  runeBand.frustumCulled = false;
  plinthGroup.add(runeBand);

  // 8. Arcane plinth halo ring hovering above the altar table (NormalBlending, HDR <= 1.70)
  const haloGeo = ctx.trackGeo(new THREE.TorusGeometry(0.42, 0.015, 6, 24));
  const haloMat = ctx.trackMat(
    makeNormalHdrMat(def.accentHex, 1.56, {
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  const haloRing = new THREE.Mesh(haloGeo, haloMat);
  haloRing.name = 'pedestal_arcane_halo';
  haloRing.rotation.x = Math.PI * 0.5;
  haloRing.position.y = 0.99;
  haloRing.renderOrder = 5;
  haloRing.frustumCulled = false;
  plinthGroup.add(haloRing);

  // 9. Outer proximity resonance ring (subtle at idle, brightens when player approaches)
  const resonanceGeo = ctx.trackGeo(new THREE.TorusGeometry(0.55, 0.011, 5, 24));
  const resonanceMat = ctx.trackMat(
    makeNormalHdrMat(def.coreHex, 1.44, {
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  const resonanceRing = new THREE.Mesh(resonanceGeo, resonanceMat);
  resonanceRing.name = 'pedestal_resonance_ring';
  resonanceRing.rotation.x = Math.PI * 0.5;
  resonanceRing.position.y = 0.14;
  resonanceRing.renderOrder = 5;
  resonanceRing.frustumCulled = false;
  plinthGroup.add(resonanceRing);

  // Optional Tier 5-6 tier medallion collar for Endgame Domain Bosses
  if (isEndgame) {
    const medGeo = ctx.trackGeo(new THREE.TorusGeometry(0.32, 0.013, 5, 16));
    const med = new THREE.Mesh(medGeo, ctx.accentRingMat);
    med.name = 'pedestal_domain_ring';
    med.rotation.x = Math.PI * 0.5;
    med.position.y = 0.48;
    med.renderOrder = 4;
    med.frustumCulled = false;
    plinthGroup.add(med);
  }

  root.add(plinthGroup);
  return { haloRing, haloMat, resonanceRing, resonanceMat, runeBandMat };
}

// ============================================================================
// 13 Bespoke 3D Boss Crest Sculptors
// ============================================================================

/** 1. Vanahar (`iron_horn`): Forged ironwood heart-core cradled by 4 sweeping mossy horns. */
function buildIronHornCrest(ctx: CrestContext): void {
  const heartGeo = ctx.trackGeo(
    buildLoftedArmorGeo(
      [
        { y: -0.24, rx: 0.015, rz: 0.015 },
        { y: -0.10, rx: 0.15, rz: 0.11, sideFlare: 0.18, frontCrest: 0.03 },
        { y: 0.06, rx: 0.20, rz: 0.13, sideFlare: 0.22, frontCrest: 0.045, backCrest: 0.03 },
        { y: 0.20, rx: 0.13, rz: 0.09, sideFlare: 0.14 },
        { y: 0.28, rx: 0.02, rz: 0.02 },
      ],
      6,
      IRONWOOD_BASE,
      IRONWOOD_RIM,
      { aoStrength: 0.26, metallicSpec: 0.24 },
    ),
  );
  const heartMesh = new THREE.Mesh(heartGeo, ctx.sculptedMat);
  heartMesh.frustumCulled = false;
  ctx.innerCore.add(heartMesh);

  const gemGeo = ctx.trackGeo(buildFacetedShardGeo(0.14, 0.065, 6));
  const gem = new THREE.Mesh(gemGeo, ctx.accentCrystalMat);
  gem.position.set(0, 0.02, 0.11);
  gem.renderOrder = 5;
  gem.frustumCulled = false;
  ctx.innerCore.add(gem);

  const grandHornGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.46, 0.064, 0.22, -0.06, -0.05, 7, 6, IRONWOOD_BASE, IRONWOOD_RIM),
  );
  const tuskGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.28, 0.044, 0.14, 0.04, 0.06, 6, 5, GILDED_BASE, GILDED_RIM),
  );

  for (const s of [-1, 1] as const) {
    const horn = new THREE.Mesh(grandHornGeo, ctx.sculptedMat);
    horn.position.set(s * 0.12, 0.10, 0);
    horn.scale.x = s;
    horn.rotation.z = -s * 0.18;
    horn.frustumCulled = false;
    ctx.innerCore.add(horn);

    const tusk = new THREE.Mesh(tuskGeo, ctx.sculptedMat);
    tusk.position.set(s * 0.13, -0.10, 0.03);
    tusk.scale.x = s;
    tusk.rotation.z = -s * 0.62;
    tusk.frustumCulled = false;
    ctx.innerCore.add(tusk);
  }

  const vineRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.38, 0.014, 6, 20));
  const vineRing = new THREE.Mesh(vineRingGeo, ctx.accentRingMat);
  vineRing.rotation.set(1.12, 0.2, 0);
  vineRing.renderOrder = 5;
  vineRing.frustumCulled = false;
  ctx.outerOrbit.add(vineRing);

  const leafGeo = ctx.trackGeo(buildFacetedShardGeo(0.08, 0.036, 4));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) * 0.5;
    const leaf = new THREE.Mesh(leafGeo, ctx.accentCrystalMat);
    leaf.position.set(Math.cos(a) * 0.36, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.36);
    leaf.rotation.z = a;
    leaf.renderOrder = 5;
    leaf.frustumCulled = false;
    ctx.outerOrbit.add(leaf);
  }
}

/** 2. Maruhar (`serpent_fang`): Armored sand-wyrm jaw crest with 4 curved fangs & molten core. */
function buildSerpentFangCrest(ctx: CrestContext): void {
  const plateGeo = ctx.trackGeo(
    buildLoftedArmorGeo(
      [
        { y: -0.16, rx: 0.14, rz: 0.20, sideFlare: 0.16 },
        { y: 0.0, rx: 0.22, rz: 0.24, sideFlare: 0.24, frontCrest: 0.08, backCrest: 0.04 },
        { y: 0.14, rx: 0.17, rz: 0.18, sideFlare: 0.20, frontCrest: 0.05 },
        { y: 0.24, rx: 0.06, rz: 0.08 },
      ],
      6,
      SAND_CARAPACE_BASE,
      SAND_CARAPACE_RIM,
      { aoStrength: 0.26, metallicSpec: 0.32 },
    ),
  );
  const plate = new THREE.Mesh(plateGeo, ctx.sculptedMat);
  plate.position.y = 0.08;
  plate.frustumCulled = false;
  ctx.innerCore.add(plate);

  const orbGeo = ctx.trackGeo(
    bakeSculptedGeo(new THREE.IcosahedronGeometry(0.11, 1), VOLCANIC_BASE, VOLCANIC_RIM, {
      aoStrength: 0.25,
      rimStrength: 0.6,
    }),
  );
  const orb = new THREE.Mesh(orbGeo, ctx.sculptedMat);
  orb.position.set(0, -0.06, 0.04);
  orb.frustumCulled = false;
  ctx.innerCore.add(orb);

  const coreHaloGeo = ctx.trackGeo(new THREE.TorusGeometry(0.145, 0.012, 5, 16));
  const coreHalo = new THREE.Mesh(coreHaloGeo, ctx.coreGlowMat);
  coreHalo.position.set(0, -0.06, 0.04);
  coreHalo.rotation.x = Math.PI * 0.45;
  coreHalo.renderOrder = 5;
  coreHalo.frustumCulled = false;
  ctx.innerCore.add(coreHalo);

  const bigFangGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.42, 0.056, -0.14, -0.06, 0.10, 7, 5, BONE_BASE, SAND_CARAPACE_RIM),
  );
  const sideFangGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.30, 0.038, -0.10, -0.03, 0.06, 6, 5, OBSIDIAN_BASE, BRONZE_RIM),
  );
  for (const s of [-1, 1] as const) {
    const f1 = new THREE.Mesh(bigFangGeo, ctx.sculptedMat);
    f1.position.set(s * 0.16, 0.04, 0.10);
    f1.scale.set(s, -1, 1);
    f1.rotation.z = s * 0.22;
    f1.frustumCulled = false;
    ctx.innerCore.add(f1);

    const f2 = new THREE.Mesh(sideFangGeo, ctx.sculptedMat);
    f2.position.set(s * 0.22, 0.14, -0.04);
    f2.scale.set(s, 1, 1);
    f2.rotation.z = -s * 0.45;
    f2.frustumCulled = false;
    ctx.innerCore.add(f2);
  }

  const sandRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.40, 0.013, 5, 20));
  const sandRing = new THREE.Mesh(sandRingGeo, ctx.accentRingMat);
  sandRing.rotation.set(1.24, 0, -0.24);
  sandRing.renderOrder = 5;
  sandRing.frustumCulled = false;
  ctx.outerOrbit.add(sandRing);

  const emberShardGeo = ctx.trackGeo(buildFacetedShardGeo(0.075, 0.032, 4));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) * 0.5 + 0.4;
    const sh = new THREE.Mesh(emberShardGeo, ctx.accentCrystalMat);
    sh.position.set(Math.cos(a) * 0.39, (i % 2 === 0 ? 1 : -1) * 0.08, Math.sin(a) * 0.39);
    sh.renderOrder = 5;
    sh.frustumCulled = false;
    ctx.outerOrbit.add(sh);
  }
}

/** 3. Kankāl (`bone_crest`): Sculpted pale-bone warden skull framed by lumenite bell-sigils. */
function buildBoneCrest(ctx: CrestContext): void {
  const craniumGeo = ctx.trackGeo(
    buildLoftedArmorGeo(
      [
        { y: -0.18, rx: 0.10, rz: 0.12, frontCrest: 0.04 },
        { y: -0.06, rx: 0.15, rz: 0.17, sideFlare: 0.16, frontCrest: 0.05 },
        { y: 0.08, rx: 0.19, rz: 0.21, sideFlare: 0.18, frontCrest: 0.04 },
        { y: 0.20, rx: 0.16, rz: 0.18, sideFlare: 0.12 },
        { y: 0.27, rx: 0.07, rz: 0.08 },
      ],
      8,
      BONE_BASE,
      BONE_RIM,
      { aoStrength: 0.28, metallicSpec: 0.22 },
    ),
  );
  const cranium = new THREE.Mesh(craniumGeo, ctx.sculptedMat);
  cranium.frustumCulled = false;
  ctx.innerCore.add(cranium);

  const eyeGeo = ctx.trackGeo(buildFacetedShardGeo(0.045, 0.036, 4));
  for (const s of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, ctx.accentCrystalMat);
    eye.position.set(s * 0.075, 0.03, 0.19);
    eye.rotation.z = s * 0.22;
    eye.renderOrder = 5;
    eye.frustumCulled = false;
    ctx.innerCore.add(eye);
  }

  const ribHornGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.38, 0.042, 0.18, 0.04, -0.06, 7, 5, BONE_BASE, GILDED_RIM),
  );
  for (const s of [-1, 1] as const) {
    const h = new THREE.Mesh(ribHornGeo, ctx.sculptedMat);
    h.position.set(s * 0.14, 0.14, -0.02);
    h.scale.x = s;
    h.rotation.z = -s * 0.30;
    h.frustumCulled = false;
    ctx.innerCore.add(h);
  }

  const bellHaloGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.TorusGeometry(0.36, 0.022, 6, 10)), GILDED_BASE, GILDED_RIM, {
      aoStrength: 0.18,
      metallicSpec: 0.46,
    }),
  );
  const bellHalo = new THREE.Mesh(bellHaloGeo, ctx.sculptedMat);
  bellHalo.position.z = -0.05;
  bellHalo.frustumCulled = false;
  ctx.outerOrbit.add(bellHalo);

  const sigilRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.30, 0.011, 5, 18));
  const sigilRing = new THREE.Mesh(sigilRingGeo, ctx.accentRingMat);
  sigilRing.position.z = -0.05;
  sigilRing.renderOrder = 5;
  sigilRing.frustumCulled = false;
  ctx.outerOrbit.add(sigilRing);

  const studGeo = ctx.trackGeo(buildFacetedShardGeo(0.065, 0.03, 4));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) * 0.5;
    const stud = new THREE.Mesh(studGeo, ctx.coreCrystalMat);
    stud.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.05);
    stud.rotation.z = a;
    stud.renderOrder = 5;
    stud.frustumCulled = false;
    ctx.outerOrbit.add(stud);
  }
}

/** 4. Guhamāt (`mire_skull`): Mycelial horned skull crowned by a pleated bioluminescent canopy. */
function buildMireSkullCrest(ctx: CrestContext): void {
  const skullGeo = ctx.trackGeo(
    buildLoftedArmorGeo(
      [
        { y: -0.22, rx: 0.09, rz: 0.11 },
        { y: -0.08, rx: 0.16, rz: 0.18, sideFlare: 0.18, frontCrest: 0.05 },
        { y: 0.06, rx: 0.14, rz: 0.15, sideFlare: 0.12 },
        { y: 0.16, rx: 0.08, rz: 0.09 },
      ],
      6,
      MIRE_BASE,
      MIRE_RIM,
      { aoStrength: 0.3, metallicSpec: 0.2 },
    ),
  );
  const skull = new THREE.Mesh(skullGeo, ctx.sculptedMat);
  skull.frustumCulled = false;
  ctx.innerCore.add(skull);

  // Pleated mushroom-cap canopy sculpted with LatheGeometry
  const capPts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.34),
    new THREE.Vector2(0.12, 0.32),
    new THREE.Vector2(0.27, 0.25),
    new THREE.Vector2(0.36, 0.15),
    new THREE.Vector2(0.32, 0.11),
    new THREE.Vector2(0.12, 0.14),
    new THREE.Vector2(0.001, 0.14),
  ];
  const capGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.LatheGeometry(capPts, 10)), MIRE_BASE, hexToRgb(ctx.def.coreHex, 0.85), {
      aoStrength: 0.24,
      metallicSpec: 0.28,
    }),
  );
  const cap = new THREE.Mesh(capGeo, ctx.sculptedMat);
  cap.frustumCulled = false;
  ctx.innerCore.add(cap);

  // Bioluminescent underside gill ring
  const gillGeo = ctx.trackGeo(new THREE.TorusGeometry(0.24, 0.018, 5, 16));
  const gill = new THREE.Mesh(gillGeo, ctx.accentGlowMat);
  gill.rotation.x = Math.PI * 0.5;
  gill.position.y = 0.125;
  gill.renderOrder = 5;
  gill.frustumCulled = false;
  ctx.innerCore.add(gill);

  const fangStalkGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.28, 0.036, 0.12, 0.05, 0.04, 6, 5, MIRE_BASE, MIRE_RIM),
  );
  for (const s of [-1, 1] as const) {
    const st = new THREE.Mesh(fangStalkGeo, ctx.sculptedMat);
    st.position.set(s * 0.12, -0.06, 0.06);
    st.scale.x = s;
    st.rotation.z = -s * 0.42;
    st.frustumCulled = false;
    ctx.innerCore.add(st);
  }

  const sporeGeo = ctx.trackGeo(buildFacetedShardGeo(0.065, 0.036, 5));
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const sp = new THREE.Mesh(sporeGeo, i % 2 === 0 ? ctx.accentCrystalMat : ctx.coreCrystalMat);
    sp.position.set(Math.cos(a) * 0.38, -0.08 + (i % 3 - 1) * 0.09, Math.sin(a) * 0.38);
    sp.renderOrder = 5;
    sp.frustumCulled = false;
    ctx.outerOrbit.add(sp);
  }
}

/** 5. Jīmūt (`tidal_trident`): Sky-storm ceremonial trident with swept pinion wings & storm ring. */
function buildTidalTridentCrest(ctx: CrestContext): void {
  const haftPts = [
    new THREE.Vector2(0.004, -0.34),
    new THREE.Vector2(0.042, -0.26),
    new THREE.Vector2(0.026, -0.14),
    new THREE.Vector2(0.032, 0.04),
    new THREE.Vector2(0.065, 0.10),
    new THREE.Vector2(0.036, 0.16),
    new THREE.Vector2(0.004, 0.18),
  ];
  const haftGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.LatheGeometry(haftPts, 6)), TARNISHED_SILVER_BASE, TARNISHED_SILVER_RIM, {
      aoStrength: 0.2,
      metallicSpec: 0.46,
    }),
  );
  const haft = new THREE.Mesh(haftGeo, ctx.sculptedMat);
  haft.frustumCulled = false;
  ctx.innerCore.add(haft);

  // Central lance tine
  const centerTineGeo = ctx.trackGeo(
    buildLoftedArmorGeo(
      [
        { y: 0.08, rx: 0.042, rz: 0.028 },
        { y: 0.22, rx: 0.062, rz: 0.034, sideFlare: 0.32, frontCrest: 0.02 },
        { y: 0.38, rx: 0.038, rz: 0.022, sideFlare: 0.26 },
        { y: 0.50, rx: 0.004, rz: 0.004 },
      ],
      6,
      TARNISHED_SILVER_BASE,
      hexToRgb(ctx.def.accentHex, 0.9),
      { aoStrength: 0.16, metallicSpec: 0.48 },
    ),
  );
  const centerTine = new THREE.Mesh(centerTineGeo, ctx.sculptedMat);
  centerTine.frustumCulled = false;
  ctx.innerCore.add(centerTine);

  // Swept outer trident prongs + pinion cross-wings
  const outerProngGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.40, 0.042, -0.06, 0.02, 0.0, 7, 5, TARNISHED_SILVER_BASE, GILDED_RIM),
  );
  const wingVaneGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.32, 0.036, 0.16, -0.04, -0.06, 6, 5, GILDED_BASE, GILDED_RIM),
  );
  for (const s of [-1, 1] as const) {
    const pr = new THREE.Mesh(outerProngGeo, ctx.sculptedMat);
    pr.position.set(s * 0.14, 0.08, 0);
    pr.scale.x = s;
    pr.rotation.z = -s * 0.14;
    pr.frustumCulled = false;
    ctx.innerCore.add(pr);

    const wv = new THREE.Mesh(wingVaneGeo, ctx.sculptedMat);
    wv.position.set(s * 0.06, 0.06, -0.01);
    wv.scale.x = s;
    wv.rotation.z = -s * 0.92;
    wv.frustumCulled = false;
    ctx.innerCore.add(wv);
  }

  const coreGemGeo = ctx.trackGeo(buildFacetedShardGeo(0.09, 0.055, 6));
  const coreGem = new THREE.Mesh(coreGemGeo, ctx.coreCrystalMat);
  coreGem.position.set(0, 0.09, 0.04);
  coreGem.renderOrder = 5;
  coreGem.frustumCulled = false;
  ctx.innerCore.add(coreGem);

  const galeRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.38, 0.013, 5, 22));
  const galeRing = new THREE.Mesh(galeRingGeo, ctx.accentRingMat);
  galeRing.rotation.set(1.22, 0.18, 0);
  galeRing.renderOrder = 5;
  galeRing.frustumCulled = false;
  ctx.outerOrbit.add(galeRing);

  const galeRing2 = new THREE.Mesh(galeRingGeo, ctx.coreGlowMat);
  galeRing2.scale.setScalar(0.78);
  galeRing2.rotation.set(-1.1, -0.25, 0);
  galeRing2.renderOrder = 5;
  galeRing2.frustumCulled = false;
  ctx.outerOrbit.add(galeRing2);
}

/** 6. Ratan (`prism_shard`): Multi-faceted refraction prism monolith & 5 orbiting crystal splinters. */
function buildPrismShardCrest(ctx: CrestContext): void {
  const outerPrismGeo = ctx.trackGeo(buildFacetedShardGeo(0.42, 0.17, 6, 0.06));
  const outerMat = ctx.trackMat(
    makeNormalHdrMat(ctx.def.accentHex, 1.52, {
      vertexColors: true,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  const outerPrism = new THREE.Mesh(outerPrismGeo, outerMat);
  outerPrism.renderOrder = 5;
  outerPrism.frustumCulled = false;
  ctx.innerCore.add(outerPrism);

  const innerPrismGeo = ctx.trackGeo(buildFacetedShardGeo(0.28, 0.095, 6, 0.04));
  const innerPrism = new THREE.Mesh(innerPrismGeo, ctx.coreCrystalMat);
  innerPrism.renderOrder = 4;
  innerPrism.frustumCulled = false;
  ctx.innerCore.add(innerPrism);

  const hexCollarGeo = ctx.trackGeo(
    buildBeveledOctagonRingGeo(0.24, 0.16, 0.04, 0.012, GILDED_BASE, GILDED_RIM),
  );
  const hexCollar = new THREE.Mesh(hexCollarGeo, ctx.sculptedMat);
  hexCollar.rotation.z = 0.24;
  hexCollar.frustumCulled = false;
  ctx.innerCore.add(hexCollar);

  const ringGeo = ctx.trackGeo(new THREE.TorusGeometry(0.39, 0.014, 6, 18));
  const ringA = new THREE.Mesh(ringGeo, ctx.accentRingMat);
  ringA.rotation.set(1.08, 0, 0.3);
  ringA.renderOrder = 5;
  ringA.frustumCulled = false;
  ctx.outerOrbit.add(ringA);

  const splinterGeo = ctx.trackGeo(buildFacetedShardGeo(0.11, 0.04, 4, 0.1));
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const sp = new THREE.Mesh(splinterGeo, i % 2 === 0 ? ctx.accentCrystalMat : ctx.coreCrystalMat);
    sp.position.set(Math.cos(a) * 0.36, Math.sin(a * 2) * 0.12, Math.sin(a) * 0.36);
    sp.rotation.set(0.3, -a, 0.45);
    sp.renderOrder = 5;
    sp.frustumCulled = false;
    ctx.outerOrbit.add(sp);
  }
}

/** 7. Kuranga (`antler_crown`): Soaring 6-branch eclipse-stag antlers cradling a lunar orb. */
function buildAntlerCrownCrest(ctx: CrestContext): void {
  const circletGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.TorusGeometry(0.22, 0.024, 6, 16)), OBSIDIAN_BASE, OBSIDIAN_RIM, {
      aoStrength: 0.24,
      metallicSpec: 0.38,
    }),
  );
  const circlet = new THREE.Mesh(circletGeo, ctx.sculptedMat);
  circlet.rotation.x = Math.PI * 0.5;
  circlet.position.y = -0.10;
  circlet.frustumCulled = false;
  ctx.innerCore.add(circlet);

  const mainAntlerGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.50, 0.044, 0.24, 0.04, -0.06, 8, 5, BONE_BASE, hexToRgb(ctx.def.accentHex, 0.8)),
  );
  const midTineGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.24, 0.026, -0.09, 0.05, 0.08, 6, 4, BONE_BASE, BONE_RIM),
  );
  const browTineGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.18, 0.022, 0.06, 0.03, 0.12, 5, 4, BONE_BASE, BONE_RIM),
  );

  for (const s of [-1, 1] as const) {
    const beam = new THREE.Mesh(mainAntlerGeo, ctx.sculptedMat);
    beam.position.set(s * 0.14, -0.08, 0);
    beam.scale.x = s;
    beam.rotation.z = -s * 0.18;
    beam.frustumCulled = false;
    ctx.innerCore.add(beam);

    const mid = new THREE.Mesh(midTineGeo, ctx.sculptedMat);
    mid.position.set(s * 0.26, 0.12, 0.01);
    mid.scale.x = s;
    mid.rotation.z = s * 0.24;
    mid.frustumCulled = false;
    ctx.innerCore.add(mid);

    const brow = new THREE.Mesh(browTineGeo, ctx.sculptedMat);
    brow.position.set(s * 0.19, 0.0, 0.04);
    brow.scale.x = s;
    brow.rotation.x = 0.42;
    brow.frustumCulled = false;
    ctx.innerCore.add(brow);
  }

  // Dark-core eclipse moon suspended between the antlers
  const moonGeo = ctx.trackGeo(
    bakeSculptedGeo(new THREE.IcosahedronGeometry(0.115, 1), NIGHT_VOID_BASE, OBSIDIAN_RIM, {
      aoStrength: 0.34,
      rimStrength: 0.65,
    }),
  );
  const moon = new THREE.Mesh(moonGeo, ctx.sculptedMat);
  moon.position.y = 0.16;
  moon.frustumCulled = false;
  ctx.innerCore.add(moon);

  const crescentRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.165, 0.014, 5, 18));
  const crescentRing = new THREE.Mesh(crescentRingGeo, ctx.accentRingMat);
  crescentRing.position.y = 0.16;
  crescentRing.rotation.set(0.35, 0.2, 0.5);
  crescentRing.renderOrder = 5;
  crescentRing.frustumCulled = false;
  ctx.outerOrbit.add(crescentRing);

  const outerMoonRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.41, 0.011, 5, 22));
  const outerMoonRing = new THREE.Mesh(outerMoonRingGeo, ctx.coreGlowMat);
  outerMoonRing.rotation.set(1.26, 0, -0.22);
  outerMoonRing.renderOrder = 5;
  outerMoonRing.frustumCulled = false;
  ctx.outerOrbit.add(outerMoonRing);
}

/** 8. Nihān (`ember_mask`): Cairn Sovereign golden-obsidian visage mask with 5-ray diadem & stars. */
function buildEmberMaskCrest(ctx: CrestContext): void {
  const maskGeo = ctx.trackGeo(
    buildLoftedArmorGeo(
      [
        { y: -0.26, rx: 0.05, rz: 0.06, frontCrest: 0.04 },
        { y: -0.14, rx: 0.14, rz: 0.10, sideFlare: 0.22, frontCrest: 0.06 },
        { y: 0.02, rx: 0.20, rz: 0.12, sideFlare: 0.28, frontCrest: 0.07 },
        { y: 0.15, rx: 0.18, rz: 0.11, sideFlare: 0.22, frontCrest: 0.05 },
        { y: 0.24, rx: 0.09, rz: 0.07 },
      ],
      6,
      GILDED_BASE,
      GILDED_RIM,
      { aoStrength: 0.24, metallicSpec: 0.48 },
    ),
  );
  const mask = new THREE.Mesh(maskGeo, ctx.sculptedMat);
  mask.frustumCulled = false;
  ctx.innerCore.add(mask);

  // Dark obsidian face backing plate
  const backplateGeo = ctx.trackGeo(
    buildLoftedArmorGeo(
      [
        { y: -0.22, rx: 0.08, rz: 0.05 },
        { y: 0.02, rx: 0.22, rz: 0.06, sideFlare: 0.24 },
        { y: 0.20, rx: 0.14, rz: 0.05 },
      ],
      6,
      OBSIDIAN_BASE,
      GILDED_RIM,
      { aoStrength: 0.3, metallicSpec: 0.32 },
    ),
  );
  const backplate = new THREE.Mesh(backplateGeo, ctx.sculptedMat);
  backplate.position.z = -0.05;
  backplate.frustumCulled = false;
  ctx.innerCore.add(backplate);

  // Piercing ember eye-slits
  const slitGeo = ctx.trackGeo(buildFacetedShardGeo(0.024, 0.052, 4));
  for (const s of [-1, 1] as const) {
    const slit = new THREE.Mesh(slitGeo, ctx.accentCrystalMat);
    slit.position.set(s * 0.08, 0.04, 0.125);
    slit.rotation.z = Math.PI * 0.5 - s * 0.18;
    slit.renderOrder = 5;
    slit.frustumCulled = false;
    ctx.innerCore.add(slit);
  }

  // 5-ray sunburst diadem
  const rayGeo = ctx.trackGeo(buildCurvedHornGeo(0.28, 0.028, 0.04, 0.01, -0.02, 5, 4, GILDED_BASE, GILDED_RIM));
  for (let r = -2; r <= 2; r++) {
    const ray = new THREE.Mesh(rayGeo, ctx.sculptedMat);
    ray.position.set(r * 0.065, 0.18 - Math.abs(r) * 0.025, 0);
    ray.rotation.z = -r * 0.36;
    ray.scale.y = 1.15 - Math.abs(r) * 0.16;
    ray.frustumCulled = false;
    ctx.innerCore.add(ray);
  }

  // Counter-rotating cairn-star halo ring with 4 star points
  const starHaloGeo = ctx.trackGeo(new THREE.TorusGeometry(0.40, 0.013, 5, 20));
  const starHalo = new THREE.Mesh(starHaloGeo, ctx.accentRingMat);
  starHalo.position.z = -0.06;
  starHalo.renderOrder = 5;
  starHalo.frustumCulled = false;
  ctx.outerOrbit.add(starHalo);

  const starGeo = ctx.trackGeo(buildFacetedShardGeo(0.085, 0.032, 4));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) * 0.5 + Math.PI * 0.25;
    const st = new THREE.Mesh(starGeo, ctx.coreCrystalMat);
    st.position.set(Math.cos(a) * 0.40, Math.sin(a) * 0.40, -0.06);
    st.rotation.z = a;
    st.renderOrder = 5;
    st.frustumCulled = false;
    ctx.outerOrbit.add(st);
  }
}

/** 9. Veiled Eclipse (`obsidian_blade`): Miniature Cleft-Moon odachi piercing an eclipsed lunar ring. */
function buildObsidianBladeCrest(ctx: CrestContext): void {
  const bladeGroup = new THREE.Group();
  bladeGroup.rotation.z = -0.34;
  bladeGroup.frustumCulled = false;

  const bladeGeo = ctx.trackGeo(buildCrescentBladeGeo(0.68, 0.072, 0.022, 0.08, OBSIDIAN_BASE, OBSIDIAN_RIM));
  const blade = new THREE.Mesh(bladeGeo, ctx.sculptedMat);
  blade.position.y = -0.14;
  blade.frustumCulled = false;
  bladeGroup.add(blade);

  const edgeVeinGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.60, 0.012, 0.075, 0.0, 0.0, 7, 4, CRYSTAL_SHADE_BASE, CRYSTAL_SHADE_RIM),
  );
  const edgeVein = new THREE.Mesh(clampGeoVertexColors(edgeVeinGeo, 1.0), ctx.accentCrystalMat);
  edgeVein.position.set(0.035, -0.10, 0.014);
  edgeVein.renderOrder = 5;
  edgeVein.frustumCulled = false;
  bladeGroup.add(edgeVein);

  const tsubaGeo = ctx.trackGeo(buildBeveledOctagonRingGeo(0.11, 0.035, 0.024, 0.008, GILDED_BASE, GILDED_RIM));
  const tsuba = new THREE.Mesh(tsubaGeo, ctx.sculptedMat);
  tsuba.position.y = -0.14;
  tsuba.frustumCulled = false;
  bladeGroup.add(tsuba);

  const hiltGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 6, 1)), OBSIDIAN_BASE, GILDED_RIM, {
      aoStrength: 0.22,
      metallicSpec: 0.36,
    }),
  );
  const hilt = new THREE.Mesh(hiltGeo, ctx.sculptedMat);
  hilt.position.y = -0.25;
  hilt.frustumCulled = false;
  bladeGroup.add(hilt);

  const pommelGeo = ctx.trackGeo(buildFacetedShardGeo(0.055, 0.032, 4));
  const pommel = new THREE.Mesh(pommelGeo, ctx.coreCrystalMat);
  pommel.position.y = -0.37;
  pommel.renderOrder = 5;
  pommel.frustumCulled = false;
  bladeGroup.add(pommel);

  ctx.innerCore.add(bladeGroup);

  // Dark-core eclipsed moon orb & gilded/crimson astrolabe rings
  const eclipseOrbGeo = ctx.trackGeo(
    bakeSculptedGeo(new THREE.IcosahedronGeometry(0.125, 1), NIGHT_VOID_BASE, OBSIDIAN_RIM, {
      aoStrength: 0.36,
      rimStrength: 0.62,
    }),
  );
  const eclipseOrb = new THREE.Mesh(eclipseOrbGeo, ctx.sculptedMat);
  eclipseOrb.position.set(0, 0.04, -0.07);
  eclipseOrb.frustumCulled = false;
  ctx.innerCore.add(eclipseOrb);

  const goldCoronaGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.TorusGeometry(0.36, 0.02, 6, 14)), GILDED_BASE, GILDED_RIM, {
      aoStrength: 0.16,
      metallicSpec: 0.48,
    }),
  );
  const goldCorona = new THREE.Mesh(goldCoronaGeo, ctx.sculptedMat);
  goldCorona.rotation.set(0.52, 0.3, 0);
  goldCorona.frustumCulled = false;
  ctx.outerOrbit.add(goldCorona);

  const crimsonArcGeo = ctx.trackGeo(new THREE.TorusGeometry(0.42, 0.012, 5, 22));
  const crimsonArc = new THREE.Mesh(crimsonArcGeo, ctx.accentRingMat);
  crimsonArc.rotation.set(-0.92, 0.22, 0.4);
  crimsonArc.renderOrder = 5;
  crimsonArc.frustumCulled = false;
  ctx.outerOrbit.add(crimsonArc);
}

/** 10. Vajra-Jīmūt (`tempest_halberd`): Crossed twin-crescent storm halberds + crackling arcs. */
function buildTempestHalberdCrest(ctx: CrestContext): void {
  const haftGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.CylinderGeometry(0.019, 0.024, 0.72, 6, 1)), TARNISHED_SILVER_BASE, TARNISHED_SILVER_RIM, {
      aoStrength: 0.2,
      metallicSpec: 0.46,
    }),
  );

  const axeBladeGeo = ctx.trackGeo(
    buildCrescentBladeGeo(0.28, 0.088, 0.02, 0.09, FROST_NAVY_BASE, hexToRgb(ctx.def.accentHex, 0.95)),
  );
  const spearTipGeo = ctx.trackGeo(buildFacetedShardGeo(0.11, 0.038, 4));
  const beakGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.16, 0.024, -0.09, -0.02, 0, 5, 4, TARNISHED_SILVER_BASE, TARNISHED_SILVER_RIM),
  );

  for (const s of [-1, 1] as const) {
    const halberd = new THREE.Group();
    halberd.rotation.z = s * 0.56;
    halberd.position.z = s * 0.025;
    halberd.frustumCulled = false;

    const haft = new THREE.Mesh(haftGeo, ctx.sculptedMat);
    haft.frustumCulled = false;
    halberd.add(haft);

    const blade = new THREE.Mesh(axeBladeGeo, ctx.sculptedMat);
    blade.position.set(s * 0.03, 0.08, 0);
    blade.scale.x = s;
    blade.frustumCulled = false;
    halberd.add(blade);

    const beak = new THREE.Mesh(beakGeo, ctx.sculptedMat);
    beak.position.set(-s * 0.02, 0.20, 0);
    beak.scale.x = s;
    beak.rotation.z = s * 1.15;
    beak.frustumCulled = false;
    halberd.add(beak);

    const tip = new THREE.Mesh(spearTipGeo, ctx.accentCrystalMat);
    tip.position.y = 0.41;
    tip.renderOrder = 5;
    tip.frustumCulled = false;
    halberd.add(tip);

    ctx.innerCore.add(halberd);
  }

  // Central storm-eye core + 4 crackling lightning arcs
  const eyeGeo = ctx.trackGeo(buildFacetedShardGeo(0.11, 0.078, 6));
  const eye = new THREE.Mesh(eyeGeo, ctx.coreCrystalMat);
  eye.renderOrder = 5;
  eye.frustumCulled = false;
  ctx.innerCore.add(eye);

  const arcGeo = ctx.trackGeo(
    clampGeoVertexColors(
      buildCurvedHornGeo(0.28, 0.015, 0.11, -0.04, 0.05, 6, 4, CRYSTAL_SHADE_BASE, CRYSTAL_SHADE_RIM),
      1.0,
    ),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) * 0.5 + Math.PI * 0.25;
    const arc = new THREE.Mesh(arcGeo, ctx.accentCrystalMat);
    arc.position.set(Math.cos(a) * 0.24, -0.06, Math.sin(a) * 0.24);
    arc.rotation.y = -a;
    arc.rotation.z = 0.45;
    arc.renderOrder = 5;
    arc.frustumCulled = false;
    ctx.outerOrbit.add(arc);
  }

  const stormHaloGeo = ctx.trackGeo(new THREE.TorusGeometry(0.42, 0.014, 5, 20));
  const stormHalo = new THREE.Mesh(stormHaloGeo, ctx.accentRingMat);
  stormHalo.rotation.set(1.18, 0.2, 0);
  stormHalo.renderOrder = 5;
  stormHalo.frustumCulled = false;
  ctx.outerOrbit.add(stormHalo);
}

/** 11. Glacies Frost-Crown (`frost_spire`): Faceted glacial antler-spire crown & aurora ring. */
function buildFrostSpireCrest(ctx: CrestContext): void {
  const spireGeo = ctx.trackGeo(buildFacetedShardGeo(0.44, 0.14, 6, 0.04));
  const spireMat = ctx.trackMat(
    makeNormalHdrMat(ctx.def.accentHex, 1.54, {
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  const spire = new THREE.Mesh(spireGeo, spireMat);
  spire.position.y = 0.06;
  spire.renderOrder = 5;
  spire.frustumCulled = false;
  ctx.innerCore.add(spire);

  const coreHeartGeo = ctx.trackGeo(buildFacetedShardGeo(0.24, 0.075, 6));
  const coreHeart = new THREE.Mesh(coreHeartGeo, ctx.coreCrystalMat);
  coreHeart.position.y = 0.04;
  coreHeart.renderOrder = 4;
  coreHeart.frustumCulled = false;
  ctx.innerCore.add(coreHeart);

  // Sculpted glacial navy diadem collar
  const crownRingGeo = ctx.trackGeo(
    buildBeveledOctagonRingGeo(0.26, 0.17, 0.045, 0.014, FROST_NAVY_BASE, FROST_NAVY_RIM),
  );
  const crownRing = new THREE.Mesh(crownRingGeo, ctx.sculptedMat);
  crownRing.position.y = -0.12;
  crownRing.frustumCulled = false;
  ctx.innerCore.add(crownRing);

  // 6 sweeping crystalline glacial antler-petals radiating upward
  const iceAntlerGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.38, 0.038, 0.16, 0.02, 0.0, 6, 5, FROST_NAVY_BASE, FROST_NAVY_RIM),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const petal = new THREE.Mesh(iceAntlerGeo, ctx.sculptedMat);
    petal.position.set(Math.cos(a) * 0.19, -0.10, Math.sin(a) * 0.19);
    petal.rotation.y = -a;
    petal.rotation.z = -0.22;
    petal.scale.y = i % 2 === 0 ? 1.12 : 0.84;
    petal.frustumCulled = false;
    ctx.innerCore.add(petal);
  }

  // Counter-rotating hexagonal aurora frost-diamond ring
  const hexRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.41, 0.013, 5, 6));
  const hexRing = new THREE.Mesh(hexRingGeo, ctx.accentRingMat);
  hexRing.rotation.x = Math.PI * 0.5;
  hexRing.position.y = 0.04;
  hexRing.renderOrder = 5;
  hexRing.frustumCulled = false;
  ctx.outerOrbit.add(hexRing);

  const nodeGeo = ctx.trackGeo(buildFacetedShardGeo(0.065, 0.032, 4));
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const node = new THREE.Mesh(nodeGeo, ctx.coreCrystalMat);
    node.position.set(Math.cos(a) * 0.41, 0.04, Math.sin(a) * 0.41);
    node.renderOrder = 5;
    node.frustumCulled = false;
    ctx.outerOrbit.add(node);
  }
}

/** 12. Ignis Solar-Forge (`solar_halo`): Molten ringed solar astrolabe around cracked volcanic sun. */
function buildSolarHaloCrest(ctx: CrestContext): void {
  const sunGeo = ctx.trackGeo(
    bakeSculptedGeo(new THREE.IcosahedronGeometry(0.155, 1), VOLCANIC_BASE, VOLCANIC_RIM, {
      aoStrength: 0.3,
      rimPower: 1.5,
      rimStrength: 0.68,
      metallicSpec: 0.28,
    }),
  );
  const sun = new THREE.Mesh(sunGeo, ctx.sculptedMat);
  sun.frustumCulled = false;
  ctx.innerCore.add(sun);

  const magmaSeamGeo = ctx.trackGeo(new THREE.TorusGeometry(0.172, 0.013, 5, 18));
  const seamA = new THREE.Mesh(magmaSeamGeo, ctx.accentGlowMat);
  seamA.rotation.set(0.75, 0.3, 0);
  seamA.renderOrder = 5;
  seamA.frustumCulled = false;
  const seamB = new THREE.Mesh(magmaSeamGeo, ctx.coreGlowMat);
  seamB.rotation.set(-0.85, -0.4, 0.5);
  seamB.renderOrder = 5;
  seamB.frustumCulled = false;
  ctx.innerCore.add(seamA, seamB);

  // Two gimballed forged gold-bronze solar astrolabe rings
  const astroOuterGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.TorusGeometry(0.39, 0.024, 6, 16)), BRONZE_BASE, GILDED_RIM, {
      aoStrength: 0.16,
      metallicSpec: 0.48,
    }),
  );
  const astroInnerGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.TorusGeometry(0.30, 0.018, 6, 12)), GILDED_BASE, GILDED_RIM, {
      aoStrength: 0.16,
      metallicSpec: 0.46,
    }),
  );

  const astroOuter = new THREE.Mesh(astroOuterGeo, ctx.sculptedMat);
  astroOuter.rotation.set(0.58, 0.2, 0);
  astroOuter.frustumCulled = false;
  ctx.outerOrbit.add(astroOuter);

  const astroInner = new THREE.Mesh(astroInnerGeo, ctx.sculptedMat);
  astroInner.rotation.set(-1.05, 0.35, 0.4);
  astroInner.frustumCulled = false;
  ctx.innerCore.add(astroInner);

  // 6 curved molten crucible solar spurs radiating from the outer astrolabe
  const spurGeo = ctx.trackGeo(
    buildCurvedHornGeo(0.19, 0.028, 0.06, -0.01, 0.01, 5, 4, VOLCANIC_BASE, GILDED_RIM),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const sp = new THREE.Mesh(spurGeo, ctx.sculptedMat);
    sp.position.set(Math.cos(a) * 0.39, Math.sin(a) * 0.39 * Math.sin(0.58), Math.sin(a) * 0.39 * Math.cos(0.58));
    sp.rotation.z = a - Math.PI * 0.5;
    sp.frustumCulled = false;
    ctx.outerOrbit.add(sp);
  }

  // Radiant HDR solar corona ring
  const coronaGeo = ctx.trackGeo(new THREE.TorusGeometry(0.45, 0.012, 5, 22));
  const corona = new THREE.Mesh(coronaGeo, ctx.accentRingMat);
  corona.rotation.x = Math.PI * 0.5;
  corona.renderOrder = 5;
  corona.frustumCulled = false;
  ctx.outerOrbit.add(corona);
}

/**
 * 13. Kāla-Nāsa (`shattered_night_crown`): Crooked 7-spike shattered obsidian-silver crown
 * orbiting a dark-core Night-Tear sphere with starry moonlight-cyan rim & cosmic shards.
 */
function buildShatteredNightCrownCrest(ctx: CrestContext): void {
  // Dark-core Night-Tear sphere at the heart of the crest
  const tearGeo = ctx.trackGeo(
    bakeSculptedGeo(new THREE.IcosahedronGeometry(0.145, 2), NIGHT_VOID_BASE, NIGHT_VOID_RIM, {
      aoStrength: 0.38,
      rimPower: 1.4,
      rimStrength: 0.72,
      metallicSpec: 0.24,
    }),
  );
  const tearSphere = new THREE.Mesh(tearGeo, ctx.sculptedMat);
  tearSphere.frustumCulled = false;
  ctx.innerCore.add(tearSphere);

  // Pale starry moonlight-cyan rim hugging the Night-Tear sphere
  const starryRimGeo = ctx.trackGeo(new THREE.TorusGeometry(0.178, 0.012, 5, 20));
  const starryRim = new THREE.Mesh(starryRimGeo, ctx.coreGlowMat);
  starryRim.rotation.set(0.68, 0.25, 0.3);
  starryRim.renderOrder = 5;
  starryRim.frustumCulled = false;
  ctx.innerCore.add(starryRim);

  // Crooked 7-spike shattered obsidian-silver crown tilting asymmetrically around the orb
  const crownGroup = new THREE.Group();
  crownGroup.rotation.set(0.24, 0, -0.22);
  crownGroup.position.y = 0.02;
  crownGroup.frustumCulled = false;

  const bandGeo = ctx.trackGeo(
    bakeSculptedGeo(ensureNonIndexed(new THREE.TorusGeometry(0.31, 0.022, 6, 14)), NIGHT_STEEL_BASE, NIGHT_STEEL_RIM, {
      aoStrength: 0.26,
      metallicSpec: 0.44,
    }),
  );
  const band = new THREE.Mesh(bandGeo, ctx.sculptedMat);
  band.rotation.x = Math.PI * 0.5;
  band.position.y = -0.06;
  band.frustumCulled = false;
  crownGroup.add(band);

  // 7 asymmetric crooked gothic spikes (tall jagged spires + shattered broken tines)
  const spikeSpecs: readonly [height: number, bend: number, tiltZ: number, yShift: number][] = [
    [0.44, 0.04, -0.08, 0.02], // towering center spire
    [0.34, 0.08, -0.18, 0.0],
    [0.21, -0.05, -0.26, 0.05], // shattered hovering broken spike
    [0.31, 0.06, -0.14, -0.01],
    [0.27, -0.04, -0.20, 0.01],
    [0.19, 0.07, -0.28, 0.06], // second fractured hovering tine
    [0.36, -0.06, -0.16, 0.0],
  ];

  for (let i = 0; i < 7; i++) {
    const [h, bend, tilt, yShift] = spikeSpecs[i];
    const ang = (i * Math.PI * 2) / 7;
    const spGeo = ctx.trackGeo(
      buildCurvedHornGeo(h, 0.032, bend, 0.0, 0.02, 6, 5, NIGHT_STEEL_BASE, NIGHT_STEEL_RIM),
    );
    const sp = new THREE.Mesh(spGeo, ctx.sculptedMat);
    sp.position.set(Math.cos(ang) * 0.30, -0.05 + yShift, Math.sin(ang) * 0.30);
    sp.rotation.y = -ang;
    sp.rotation.z = tilt;
    sp.frustumCulled = false;
    crownGroup.add(sp);
  }

  ctx.outerOrbit.add(crownGroup);

  // Fractured astral-violet orbit halo + 5 drifting starry cosmic fragments
  const riftRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.44, 0.012, 5, 24));
  const riftRing = new THREE.Mesh(riftRingGeo, ctx.accentRingMat);
  riftRing.rotation.set(1.18, -0.26, 0.18);
  riftRing.renderOrder = 5;
  riftRing.frustumCulled = false;
  ctx.outerOrbit.add(riftRing);

  const starShardGeo = ctx.trackGeo(buildFacetedShardGeo(0.065, 0.028, 4));
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.3;
    const shard = new THREE.Mesh(starShardGeo, i % 2 === 0 ? ctx.coreCrystalMat : ctx.accentCrystalMat);
    shard.position.set(Math.cos(a) * 0.43, Math.sin(a * 2.5) * 0.16, Math.sin(a) * 0.43);
    shard.rotation.set(0.4, -a, 0.35);
    shard.renderOrder = 5;
    shard.frustumCulled = false;
    ctx.outerOrbit.add(shard);
  }
}

function populateBossCrest(ctx: CrestContext): void {
  switch (ctx.def.archetype) {
    case 'iron_horn':
      buildIronHornCrest(ctx);
      break;
    case 'serpent_fang':
      buildSerpentFangCrest(ctx);
      break;
    case 'bone_crest':
      buildBoneCrest(ctx);
      break;
    case 'mire_skull':
      buildMireSkullCrest(ctx);
      break;
    case 'tidal_trident':
      buildTidalTridentCrest(ctx);
      break;
    case 'prism_shard':
      buildPrismShardCrest(ctx);
      break;
    case 'antler_crown':
      buildAntlerCrownCrest(ctx);
      break;
    case 'ember_mask':
      buildEmberMaskCrest(ctx);
      break;
    case 'obsidian_blade':
      buildObsidianBladeCrest(ctx);
      break;
    case 'tempest_halberd':
      buildTempestHalberdCrest(ctx);
      break;
    case 'frost_spire':
      buildFrostSpireCrest(ctx);
      break;
    case 'solar_halo':
      buildSolarHaloCrest(ctx);
      break;
    case 'shattered_night_crown':
      buildShatteredNightCrownCrest(ctx);
      break;
  }
}

// ============================================================================
// Standalone Sculpted Boss Trophy Builder & Disposal Helper
// ============================================================================

/**
 * Build a complete sculpted 3D Boss Trophy Pedestal + floating bespoke boss crest
 * for any of the 13 PeoplsCraft bosses (accepts canonical trophyId, mobKey, or alias).
 */
export function buildBossTrophyMesh(trophyId: string): THREE.Group {
  const def = BOSS_TROPHY_BY_ID.get(trophyId) ?? resolveBossTrophy(trophyId);
  if (!def) {
    throw new Error(`Unknown boss trophy: ${trophyId}`);
  }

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

  const root = new THREE.Group();
  root.name = `boss_trophy_${def.id}`;
  root.frustumCulled = false;

  const sculptedMat = trackMat(makeSculptedMat(THREE.FrontSide));
  const sculptedDoubleMat = trackMat(makeSculptedMat(THREE.DoubleSide));
  const accentGlowMat = trackMat(
    makeNormalHdrMat(def.accentHex, 1.58, {
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  const coreGlowMat = trackMat(
    makeNormalHdrMat(def.coreHex, 1.54, {
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  const accentCrystalMat = trackMat(
    makeNormalHdrMat(def.accentHex, 1.62, {
      vertexColors: true,
      transparent: false,
    }),
  );
  const coreCrystalMat = trackMat(
    makeNormalHdrMat(def.coreHex, 1.58, {
      vertexColors: true,
      transparent: false,
    }),
  );
  const accentRingMat = trackMat(
    makeNormalHdrMat(def.accentHex, 1.56, {
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  );

  // Sculpted stone-and-obsidian pedestal + arcane plinth halo
  const { haloRing, haloMat, resonanceRing, resonanceMat, runeBandMat } = buildPedestalBase(
    root,
    def,
    { sculptedMat, accentRingMat, trackGeo, trackMat },
  );

  // Floating, counter-rotating bespoke 3D Boss Crest assembly
  const crestPivot = new THREE.Group();
  crestPivot.name = `trophy_crest_${def.archetype}`;
  crestPivot.position.set(0, BASE_CREST_Y, 0);
  crestPivot.frustumCulled = false;

  const innerCore = new THREE.Group();
  innerCore.name = 'trophy_inner_core';
  innerCore.frustumCulled = false;

  const outerOrbit = new THREE.Group();
  outerOrbit.name = 'trophy_outer_orbit';
  outerOrbit.frustumCulled = false;

  crestPivot.add(innerCore, outerOrbit);
  root.add(crestPivot);

  populateBossCrest({
    def,
    sculptedMat,
    sculptedDoubleMat,
    accentGlowMat,
    coreGlowMat,
    accentCrystalMat,
    coreCrystalMat,
    accentRingMat,
    trackGeo,
    trackMat,
    crestPivot,
    outerOrbit,
    innerCore,
  });

  const rigData: TrophyRigData = {
    trophyId: def.id,
    mobKey: def.mobKey,
    archetype: def.archetype,
    tier: def.tier,
    accentHex: def.accentHex,
    coreHex: def.coreHex,
    crestPivot,
    outerOrbit,
    innerCore,
    haloRing,
    haloMat,
    resonanceRing,
    resonanceMat,
    runeBandMat,
    accentGlowMat,
    baseCrestY: BASE_CREST_Y,
    phase: (def.order * 1.13) % (Math.PI * 2),
    geos,
    mats,
  };
  root.userData.trophyRig = rigData;

  return root;
}

/** Dispose every geometry and material belonging to a trophy mesh created by `buildBossTrophyMesh`. */
export function disposeBossTrophyMesh(root: THREE.Object3D): void {
  const rig = root.userData.trophyRig as TrophyRigData | undefined;
  const geoSet = new Set<THREE.BufferGeometry>();
  const matSet = new Set<THREE.Material>();

  if (rig) {
    for (const g of rig.geos) geoSet.add(g);
    for (const m of rig.mats) matSet.add(m);
  }
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) geoSet.add(obj.geometry);
    if (Array.isArray(obj.material)) {
      for (const m of obj.material) matSet.add(m);
    } else if (obj.material) {
      matSet.add(obj.material);
    }
  });

  for (const g of geoSet) g.dispose();
  for (const m of matSet) m.dispose();

  if (rig) {
    rig.geos.length = 0;
    rig.mats.length = 0;
  }
}

// ============================================================================
// Live Sanctuary Trophy Collection & Semicircular Arc Layout Helpers
// ============================================================================

export const SANCTUARY_ARC_RADIUS = 6.0;

export type TrophyInventorySlot =
  | { readonly id?: string; readonly k?: string; readonly n?: number }
  | null
  | undefined;

const DEFEATED_FLAG_TO_TROPHY_ID: ReadonlyMap<string, string> = new Map([
  ['boss:1', 'trophy_colossus'],
  ['boss:2', 'trophy_maw'],
  ['boss:3', 'trophy_warden'],
  ['boss:4', 'trophy_sporemother'],
  ['boss:5', 'trophy_regent'],
  ['boss:6', 'trophy_luminarch'],
  ['boss:7', 'trophy_hart'],
  ['boss:8', 'trophy_sovereign'],
  ['domain:moonsword', 'trophy_eclipse'],
  ['domain:eclipse', 'trophy_eclipse'],
  ['domain:tempest', 'trophy_tempest'],
  ['domain:frost', 'trophy_glacies'],
  ['domain:glacies', 'trophy_glacies'],
  ['domain:solar', 'trophy_ignis'],
  ['domain:ignis', 'trophy_ignis'],
  ['domain:void', 'trophy_void'],
]);

/** Collect all unique canonical `BOSS_TROPHIES` IDs carried in inventory slots
 *  (plus any trophy whose boss is in `defeatedBossFlags`), preserving canonical tier/catalog order. */
export function collectOwnedTrophyIds(
  invSlots: readonly TrophyInventorySlot[],
  defeatedBossFlags?: ReadonlySet<string>,
): string[] {
  const owned = new Set<string>();

  for (let i = 0; i < invSlots.length; i++) {
    const slot = invSlots[i];
    if (!slot) continue;
    if (slot.n !== undefined && slot.n <= 0) continue;
    const raw = slot.id ?? slot.k;
    if (!raw) continue;
    const def = BOSS_TROPHY_BY_ID.get(raw) ?? resolveBossTrophy(raw);
    if (def) owned.add(def.id);
  }

  if (defeatedBossFlags) {
    for (const flag of defeatedBossFlags) {
      const mapped = DEFEATED_FLAG_TO_TROPHY_ID.get(flag);
      if (mapped) {
        owned.add(mapped);
        continue;
      }
      const def = resolveBossTrophy(flag);
      if (def) owned.add(def.id);
    }
  }

  if (owned.size === 0) return [];

  const out: string[] = [];
  for (let i = 0; i < BOSS_TROPHIES.length; i++) {
    const id = BOSS_TROPHIES[i].id;
    if (owned.has(id)) out.push(id);
  }
  return out;
}

/** Arrange collected trophies in a regal semicircular Sanctuary Arc around `(anchorX, anchorZ)`,
 *  facing inward toward the anchor and snapped onto solid ground via `groundYAt(x, z)`. */
export function buildSanctuaryTrophyPlacements(
  trophyIds: readonly string[],
  anchorX: number,
  anchorZ: number,
  groundYAt: (x: number, z: number) => number,
  dim = 0,
): TrophyPlacement[] {
  const resolvedIds: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < trophyIds.length; i++) {
    const def = resolveBossTrophy(trophyIds[i]);
    if (!def || seen.has(def.id)) continue;
    seen.add(def.id);
    resolvedIds.push(def.id);
  }

  const count = resolvedIds.length;
  if (count === 0) return [];

  const radius = SANCTUARY_ARC_RADIUS;
  const arcSpan = count === 1 ? 0 : Math.min(Math.PI, (count - 1) * (Math.PI / 6));
  const placements: TrophyPlacement[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const id = resolvedIds[i];
    const offset = count === 1 ? 0 : -arcSpan * 0.5 + (i / (count - 1)) * arcSpan;
    const x = anchorX + Math.sin(offset) * radius;
    const z = anchorZ - Math.cos(offset) * radius;
    const rawY = groundYAt(x, z);
    const y = Number.isFinite(rawY) ? rawY : 0;
    const yaw = Math.atan2(anchorX - x, anchorZ - z);

    placements[i] = {
      id: `sanctuary_trophy_${id}`,
      trophyId: id,
      x,
      y,
      z,
      yaw,
      dim,
    };
  }

  return placements;
}

// ============================================================================
// BossTrophyGallery Controller (`sync()`, `update(dt)`, `dispose()`)
// ============================================================================

export interface BossTrophyGalleryOptions {
  readonly maxDistance?: number;
  readonly resonanceRadius?: number;
}

interface GalleryEntry {
  readonly key: string;
  placement: TrophyPlacement;
  dim: number;
  readonly root: THREE.Group;
  readonly rig: TrophyRigData;
  readonly phase: number;
  resonance: number;
}

export class BossTrophyGallery {
  readonly group = new THREE.Group();

  private scene: THREE.Scene | null = null;
  private entries = new Map<string, GalleryEntry>();
  private maxDistSq: number;
  private resonanceRadius: number;
  private activeDim = 0;
  private elapsed = 0;
  private hasPlayerPos = false;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private disposed = false;

  constructor(scene?: THREE.Scene, opts: BossTrophyGalleryOptions = {}) {
    this.scene = scene ?? null;
    this.group.name = 'boss_trophy_gallery';
    this.group.frustumCulled = false;

    const maxDistance = Math.max(6, opts.maxDistance ?? DEFAULT_MAX_DISTANCE);
    this.maxDistSq = maxDistance * maxDistance;
    this.resonanceRadius = Math.max(1.5, opts.resonanceRadius ?? DEFAULT_RESONANCE_RADIUS);

    if (this.scene) this.scene.add(this.group);
  }

  private placementKey(p: TrophyPlacement, index: number): string {
    if (p.id) return p.id;
    const dim = p.dim ?? 0;
    return `${dim}:${p.trophyId}:${Math.round(p.x * 16)},${Math.round(p.y * 16)},${Math.round(p.z * 16)}:${index}`;
  }

  /** Reconcile placed sanctuary trophies against a snapshot list. */
  sync(placements: readonly TrophyPlacement[], activeDim?: number): void {
    if (this.disposed) return;
    if (activeDim !== undefined) this.activeDim = activeDim;

    const keep = new Set<string>();

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const def = resolveBossTrophy(p.trophyId);
      if (!def) continue;

      const key = this.placementKey(p, i);
      keep.add(key);

      const dim = p.dim ?? 0;
      const existing = this.entries.get(key);

      if (existing && existing.rig.trophyId === def.id) {
        existing.placement = { ...p, trophyId: def.id, dim };
        existing.dim = dim;
        existing.root.position.set(p.x, p.y, p.z);
        existing.root.rotation.y = p.yaw ?? 0;
        existing.root.scale.setScalar(p.scale ?? 1);
        existing.root.visible = dim === this.activeDim;
        continue;
      }

      if (existing) {
        this.group.remove(existing.root);
        disposeBossTrophyMesh(existing.root);
        this.entries.delete(key);
      }

      const root = buildBossTrophyMesh(def.id);
      const rig = root.userData.trophyRig as TrophyRigData;
      root.position.set(p.x, p.y, p.z);
      root.rotation.y = p.yaw ?? 0;
      root.scale.setScalar(p.scale ?? 1);
      root.visible = dim === this.activeDim;

      this.group.add(root);
      this.entries.set(key, {
        key,
        placement: { ...p, trophyId: def.id, dim },
        dim,
        root,
        rig,
        phase: phaseFromCoord(p.x, p.y, p.z, def.order),
        resonance: 0,
      });
    }

    for (const [key, entry] of this.entries) {
      if (!keep.has(key)) {
        this.group.remove(entry.root);
        disposeBossTrophyMesh(entry.root);
        this.entries.delete(key);
      }
    }
  }

  /** Switch the active dimension for visibility filtering. */
  setDim(dim: number): void {
    if (this.disposed) return;
    this.activeDim = dim;
    for (const entry of this.entries.values()) {
      entry.root.visible = entry.dim === dim;
    }
  }

  /** Update cached player coordinates used for proximity resonance & distance culling. */
  setPlayerPos(x: number, y: number, z: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    this.hasPlayerPos = true;
    this.playerX = x;
    this.playerY = y;
    this.playerZ = z;
  }

  /** Animate idle levitation, gentle counter-rotation, and proximity resonance shimmer. */
  update(dt: number, playerPos?: { readonly x: number; readonly y: number; readonly z: number }): void {
    if (this.disposed) return;

    if (playerPos) {
      this.setPlayerPos(playerPos.x, playerPos.y, playerPos.z);
    }

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    this.elapsed += safeDt;
    const t = this.elapsed;

    for (const entry of this.entries.values()) {
      if (entry.dim !== this.activeDim) {
        entry.root.visible = false;
        continue;
      }

      let targetResonance = 0;
      if (this.hasPlayerPos) {
        const dx = entry.root.position.x - this.playerX;
        const dy = entry.root.position.y - this.playerY;
        const dz = entry.root.position.z - this.playerZ;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq > this.maxDistSq) {
          entry.root.visible = false;
          continue;
        }
        entry.root.visible = true;
        const dist = Math.sqrt(distSq);
        targetResonance = 1 - smoothstep(0.9, this.resonanceRadius, dist);
      } else {
        entry.root.visible = true;
      }

      const blend = safeDt > 0 ? 1 - Math.exp(-safeDt * 6.5) : 1;
      entry.resonance = lerp(entry.resonance, targetResonance, blend);
      const res = clamp(entry.resonance, 0, 1);

      const rig = entry.rig;
      const ph = entry.phase;

      // Gentle levitation bob + proximity lift
      const bob = Math.sin(t * 1.9 + ph) * (0.055 + res * 0.025);
      rig.crestPivot.position.y = rig.baseCrestY + bob + res * 0.075;

      // Smooth crest yaw rotation + subtle harmonic tilt precession
      const spinRate = 0.58 + rig.tier * 0.04 + res * 0.42;
      rig.innerCore.rotation.y += safeDt * spinRate;
      rig.innerCore.rotation.x = Math.sin(t * 1.15 + ph) * (0.06 + res * 0.04);
      rig.innerCore.rotation.z = Math.cos(t * 0.95 + ph * 1.3) * (0.05 + res * 0.03);

      // Counter-rotating outer orbit & crown/astrolabe elements
      rig.outerOrbit.rotation.y -= safeDt * (0.86 + rig.tier * 0.05 + res * 0.55);
      rig.outerOrbit.rotation.x = Math.cos(t * 1.05 + ph) * (0.08 + res * 0.05);

      // Arcane plinth halo gentle spin & proximity shimmer (strictly clamped HDR <= 1.70)
      rig.haloRing.rotation.z = t * (0.45 + res * 0.65) + ph;
      const haloScale = 1 + Math.sin(t * 2.6 + ph) * 0.025 + res * 0.07;
      rig.haloRing.scale.setScalar(haloScale);
      rig.haloMat.opacity = clamp(0.68 + Math.sin(t * 2.4 + ph) * 0.08 + res * 0.22, 0.2, 0.96);

      // Proximity resonance ring expansion + shimmer pulse
      const resWave = 0.5 + 0.5 * Math.sin(t * 4.2 + ph);
      rig.resonanceRing.rotation.z = -t * (0.65 + res * 1.1) + ph;
      rig.resonanceRing.position.y = 0.14 + res * (0.16 + resWave * 0.14);
      rig.resonanceRing.scale.setScalar(1 + res * (0.08 + resWave * 0.06));
      rig.resonanceMat.opacity = clamp(0.16 + res * (0.56 + resWave * 0.18), 0.1, 0.92);

      // Pedestal rune band breathing shimmer (clamped <= 1.70)
      const boost = clamp(1.38 + res * (0.24 + resWave * 0.08), 1.0, TROPHY_MAX_HDR);
      scratchColor.setHex(rig.accentHex);
      setClampedRGB(
        rig.runeBandMat.color,
        scratchColor.r * boost + 0.03,
        scratchColor.g * boost + 0.03,
        scratchColor.b * boost + 0.03,
        TROPHY_MAX_HDR,
      );
      rig.runeBandMat.opacity = clamp(0.76 + res * 0.2, 0.4, 0.96);
    }
  }

  getCount(): number {
    return this.entries.size;
  }

  getActiveCount(): number {
    let n = 0;
    for (const e of this.entries.values()) {
      if (e.root.visible) n++;
    }
    return n;
  }

  getPlacements(): readonly TrophyPlacement[] {
    const out: TrophyPlacement[] = [];
    for (const e of this.entries.values()) out.push(e.placement);
    return out;
  }

  /** Cleanly dispose every trophy geometry & material and detach from the scene. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const entry of this.entries.values()) {
      this.group.remove(entry.root);
      disposeBossTrophyMesh(entry.root);
    }
    this.entries.clear();
    if (this.scene) {
      this.scene.remove(this.group);
      this.scene = null;
    }
  }
}
