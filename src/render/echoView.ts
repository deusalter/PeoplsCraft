// Sculpted 3D Floating Echo Companions rendered as dark-fantasy miniature boss-spirit avatars
// hovering smoothly beside the player's shoulder with velocity-banked spring-damped follow physics:
// 1. `wisp_lantern_echo` — Hearth-Wisp Spirit (filigreed gothic obsidian-gold lantern spire, dark-core ember-flame
//    spirit with horned ember visor, hovering ember rune-ring, 3 sculpted spark crystals, 2-segment gilded chain
//    & flowing crimson-gold spectral ribbon cloak)
// 2. `spore_sprite_echo` — Hollow Spore-Sprite (sculpted dark-indigo/teal bioluminescent mushroom-cap spirit,
//    curved gill ribs, obsidian calyx mantle, luminous cyan eyes, 2-segment NormalBlending crystal wings framed
//    by dark-chitin veins, hovering mycelial rune-ring, dual 2-segment spectral veil ribbons & 4 spore motes)
// 3. `storm_owl_echo`    — Tempest Owl Spirit (sculpted obsidian-sapphire & ivory armored storm-owl with sweeping
//    curved brow-horns, gilded raptor beak, blazing cyan eyes, 2-segment articulated feathered raptor wings with
//    crisp cyan pinion rims, crackling lightning rune-crown halo & dual 2-segment storm-silk tail streamers)
// 4. `prism_seraph_echo` — Prism Seraph Spirit (dark-obsidian inner monolith encased in faceted prismatic diamond
//    shell, twin counter-rotating gilded rune-studded astrolabe rings, 4 sweeping obsidian-ribbed stained-glass
//    crystal wings & dual 2-segment flowing spectral seraph ribbons)
// 5. `cleft_moon_echo`   — Sundered-Moon Spirit (split 3D silver-obsidian lunar crescent hemispheres with horned
//    polar crowns & crater rings, dark-core crimson-violet rift prism core, rune-studded gilded astrolabe halo,
//    dual 2-segment trailing lunar-veil ribbons & 2 razor-sculpted obsidian-steel curved mini-Odachi blades)
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type RGB,
  WeaponTrailRibbon,
  angleDiff,
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  easeOutBack,
  easeOutExpo,
  setClampedRGB,
  strikeSnapCurve,
} from './bossRig';

export type EchoKey =
  | 'wisp_lantern_echo'
  | 'spore_sprite_echo'
  | 'storm_owl_echo'
  | 'prism_seraph_echo'
  | 'cleft_moon_echo';

export const ECHO_KEYS: readonly EchoKey[] = [
  'wisp_lantern_echo',
  'spore_sprite_echo',
  'storm_owl_echo',
  'prism_seraph_echo',
  'cleft_moon_echo',
];

const PULSE_DURATION = 0.35;
const DEFAULT_STRIKE_DURATION = 0.55;
const FOLLOW_SPEED = 8;
const SHOULDER_OFFSET_X = -0.92;
const SHOULDER_OFFSET_Z = 0.28;
const HOVER_HEIGHT = 1.65;
const BOB_AMP = 0.14;
const BOB_FREQ = 2.8;
const TELEPORT_SNAP_SQ = 100 * 100;
const ECHO_MAX_HDR = 1.8;

const ECHO_TRAIL_PALETTES: Record<EchoKey, { core: RGB; rim: RGB }> = {
  wisp_lantern_echo: { core: [0.16, 0.05, 0.03], rim: [1.74, 0.78, 0.20] },
  spore_sprite_echo: { core: [0.06, 0.14, 0.16], rim: [0.38, 1.56, 1.46] },
  storm_owl_echo: { core: [0.06, 0.09, 0.20], rim: [0.46, 1.48, 1.76] },
  prism_seraph_echo: { core: [0.12, 0.06, 0.20], rim: [1.42, 0.72, 1.76] },
  cleft_moon_echo: { core: [0.16, 0.04, 0.12], rim: [1.72, 0.34, 1.02] },
};

function isEchoKey(key: string | null): key is EchoKey {
  return (
    key === 'wisp_lantern_echo'
    || key === 'spore_sprite_echo'
    || key === 'storm_owl_echo'
    || key === 'prism_seraph_echo'
    || key === 'cleft_moon_echo'
  );
}

/** Strictly clamps every HDR accent channel to <= 1.8 so silhouettes stay razor-crisp under bloom. */
function setEchoHDR(c: THREE.Color, r: number, g: number, b: number): void {
  setClampedRGB(c, r, g, b, ECHO_MAX_HDR);
}

/**
 * Builds a faceted tapered crystal / stained-glass pinion blade extending along +X from origin.
 * Sculpted diamond cross-section tapering to a sharp swept tip (zero cubic bricks).
 */
function buildCrystalPinionGeo(
  length: number,
  width: number,
  thickness: number,
  sweepY: number,
  sweepZ: number,
): THREE.BufferGeometry {
  const segs = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = u * length;
    const yOff = sweepY * Math.pow(u, 1.55);
    const zOff = sweepZ * Math.sin(u * Math.PI * 0.85);
    const profile = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const halfW = Math.max(0.002, width * 0.5 * (0.18 + 0.82 * profile) * (1 - u * 0.85));
    const halfT = Math.max(0.0015, thickness * 0.5 * (0.25 + 0.75 * profile) * (1 - u * 0.75));

    // 4-point diamond cross-section (top, back, bottom, front)
    positions.push(
      x, yOff + halfW, zOff,
      x, yOff, zOff + halfT,
      x, yOff - halfW, zOff,
      x, yOff, zOff - halfT,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      indices.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  const tipIdx = positions.length / 3;
  positions.push(length * 1.06, sweepY * 1.06, sweepZ * 0.5);
  const lastRow = segs * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    indices.push(lastRow + s, tipIdx, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted faceted rune glyph chevron / diamond shard for hovering inscribed rune rings.
 */
function buildRuneChevronGeo(
  width: number,
  height: number,
  depth: number,
  shade?: { base: RGB; rim: RGB },
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;
  const notch = height * 0.18;

  // Sculpted 6-vertex faceted chevron prism with sharp front & back apex ridges
  const positions = [
    0, hh, 0,           // 0: top apex
    hw, -hh * 0.12, 0,  // 1: right outer wing
    hw * 0.42, -hh, 0,  // 2: right lower serif
    0, -notch, 0,       // 3: inner chevron notch
    -hw * 0.42, -hh, 0, // 4: left lower serif
    -hw, -hh * 0.12, 0, // 5: left outer wing
    0, hh * 0.24, hd,   // 6: front ridge peak
    0, hh * 0.24, -hd,  // 7: back ridge peak
  ];

  const indices = [
    // Front facets
    6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0,
    // Back facets
    7, 1, 0, 7, 2, 1, 7, 3, 2, 7, 4, 3, 7, 5, 4, 7, 0, 5,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeSculptedGeo(geo, shade.base, shade.rim, { aoStrength: 0.20, metallicSpec: 0.36 });
  }
  return geo;
}

/**
 * Builds a sculpted curved mini-Odachi blade extending from y = 0 to y = length with authentic
 * sori curvature, tapered fuller spine, razor kissaki tip, and optional baked metallic shading.
 */
function buildCurvedOdachiGeo(
  length: number,
  width: number,
  thickness: number,
  soriCurveX: number,
  shade?: { base: RGB; rim: RGB },
): THREE.BufferGeometry {
  const segs = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const cx = soriCurveX * u * u;
    const taper = 1 - Math.pow(u, 1.75) * 0.78;
    const w = Math.max(0.0025, width * taper);
    const t = Math.max(0.0015, thickness * (1 - u * 0.65));

    // Asymmetric katana cross-section: sharp cutting edge (+X), fuller ridge center, flat mune spine (-X)
    positions.push(
      cx + w * 0.62, y, 0,       // cutting edge
      cx - w * 0.08, y, t * 0.55, // shinogi ridge (+Z)
      cx - w * 0.38, y, t * 0.30, // spine (+Z)
      cx - w * 0.38, y, -t * 0.30, // spine (-Z)
      cx - w * 0.08, y, -t * 0.55, // shinogi ridge (-Z)
    );
  }

  const ringN = 5;
  for (let i = 0; i < segs; i++) {
    const rowA = i * ringN;
    const rowB = (i + 1) * ringN;
    for (let s = 0; s < ringN; s++) {
      const sn = (s + 1) % ringN;
      indices.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
    }
  }

  // Sharp kissaki point
  const tipIdx = positions.length / 3;
  positions.push(soriCurveX * 1.18 + width * 0.08, length * 1.09, 0);
  const lastRow = segs * ringN;
  for (let s = 0; s < ringN; s++) {
    const sn = (s + 1) % ringN;
    indices.push(lastRow + s, tipIdx, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeSculptedGeo(geo, shade.base, shade.rim, { aoStrength: 0.22, metallicSpec: 0.38 });
  }
  return geo;
}

/**
 * Builds a slim curved glowing hamon cutting-edge strip tracking the outer curve of a mini-Odachi.
 */
function buildOdachiEdgeArcGeo(
  length: number,
  width: number,
  soriCurveX: number,
): THREE.BufferGeometry {
  const segs = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length * 1.04;
    const cx = soriCurveX * u * u;
    const taper = 1 - Math.pow(u, 1.75) * 0.78;
    const w = width * taper;
    const innerX = cx + w * 0.34;
    const outerX = cx + w * 0.74;
    positions.push(innerX, y, 0.0022, outerX, y, 0, innerX, y, -0.0022);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
    indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted faceted gothic flame / spirit teardrop volume with optional baked dark-core shading.
 */
function buildFlameCoreGeo(
  radius: number,
  height: number,
  shade?: { base: RGB; rim: RGB },
): THREE.BufferGeometry {
  const rings = [
    { y: -height * 0.42, rx: radius * 0.16, rz: radius * 0.16 },
    { y: -height * 0.22, rx: radius * 0.80, rz: radius * 0.80, sideFlare: 0.12 },
    { y: 0.0, rx: radius * 1.0, rz: radius * 0.96, frontCrest: radius * 0.18, backCrest: radius * 0.12 },
    { y: height * 0.26, rx: radius * 0.64, rz: radius * 0.62, xOff: radius * 0.05 },
    { y: height * 0.56, rx: radius * 0.16, rz: radius * 0.16, xOff: -radius * 0.04 },
  ];
  const geo = buildLoftedArmorGeo(
    rings,
    6,
    shade ? shade.base : [1, 1, 1],
    shade ? shade.rim : [1, 1, 1],
    { capTop: true, capBottom: true, aoStrength: 0.26, metallicSpec: 0.30 },
  );
  if (!shade) geo.deleteAttribute('color');
  return geo;
}

/**
 * Miniature-scaled flowing spectral silk ribbon segment hanging from y = 0 to y = -height,
 * with proportional tatter & smooth backward (+Z) sweep so small Echo ribbons flow gracefully
 * without flipping upward or curling into the companion body.
 */
function buildEchoRibbonGeo(
  topW: number,
  botW: number,
  height: number,
  clothBase: RGB,
  trimCol: RGB,
  opts: { tattered?: boolean; pleatDepth?: number; hemGlow?: boolean; backSweep?: number } = {},
): THREE.BufferGeometry {
  const segX = 8;
  const segY = 5;
  const tattered = opts.tattered ?? false;
  const pleatDepth = opts.pleatDepth ?? 0.008;
  const hemGlow = opts.hemGlow ?? true;
  const backSweep = opts.backSweep ?? height * 0.26;

  const pos = new Float32Array((segX + 1) * (segY + 1) * 3);
  const col = new Float32Array((segX + 1) * (segY + 1) * 3);
  const idx: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const w = lerp(topW, botW, v);
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const sx = (u - 0.5) * 2;
      const tatter = tattered && v > 0.60
        ? Math.abs(Math.sin(u * Math.PI * 3.0 + 0.35)) * (height * 0.16) * ((v - 0.60) / 0.40)
        : 0;
      const pleat = Math.sin(u * Math.PI * 4.0) * pleatDepth * (0.35 + 0.65 * v);
      const x = sx * w * 0.5;
      const y = -v * height + tatter;
      const z = v * v * backSweep + Math.cos(sx * Math.PI * 0.5) * (height * 0.04) + pleat;

      const i = iy * (segX + 1) + ix;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      const foldShade = 0.78 + 0.24 * Math.sin(u * Math.PI * 4.0);
      const edgeTrim = Math.pow(Math.abs(sx), 2.6) * 0.68 + (hemGlow ? Math.pow(v, 2.2) * 0.64 : 0);
      col[i * 3] = Math.min(1.5, clothBase[0] * foldShade + trimCol[0] * edgeTrim);
      col[i * 3 + 1] = Math.min(1.5, clothBase[1] * foldShade + trimCol[1] * edgeTrim);
      col[i * 3 + 2] = Math.min(1.5, clothBase[2] * foldShade + trimCol[2] * edgeTrim);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

interface RibbonChain {
  seg1: THREE.Group;
  seg2: THREE.Group;
  phase: number;
  side: number;
}

interface TrailAnchors {
  baseL: THREE.Object3D;
  tipL: THREE.Object3D;
  baseR: THREE.Object3D;
  tipR: THREE.Object3D;
}

export class EchoView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Live dark-core + clamped HDR-rim world-space strike motion-trail ribbons
  private readonly strikeTrailL: WeaponTrailRibbon;
  private readonly strikeTrailR: WeaponTrailRibbon;
  private readonly trailAnchors: Record<EchoKey, TrailAnchors>;

  // Velocity-driven banking & cast-surge pivot -> pulsePivot ('echoPivot') -> 5 companion groups
  private readonly bankPivot = new THREE.Group();
  private readonly pulsePivot = new THREE.Group();

  // 5 distinct pre-allocated companion sub-groups (all face local -Z forward)
  private readonly wispGroup = new THREE.Group();
  private readonly sporeGroup = new THREE.Group();
  private readonly owlGroup = new THREE.Group();
  private readonly seraphGroup = new THREE.Group();
  private readonly moonGroup = new THREE.Group();

  // 1. Hearth-Wisp Spirit (`wisp_lantern_echo`)
  private readonly wispCage = new THREE.Group();
  private readonly wispCore: THREE.Mesh;
  private readonly wispHeart: THREE.Mesh;
  private readonly wispRuneRing = new THREE.Group();
  private readonly wispTassel1 = new THREE.Group();
  private readonly wispTassel2 = new THREE.Group();
  private readonly wispArmL = new THREE.Group();
  private readonly wispArmR = new THREE.Group();
  private readonly wispSpearL = new THREE.Group();
  private readonly wispSpearR = new THREE.Group();
  private readonly wispCloak: RibbonChain;
  private readonly wispEmbers: THREE.Group[] = [];
  private readonly wispCoreMat: THREE.MeshBasicMaterial;
  private readonly wispHeartMat: THREE.MeshBasicMaterial;
  private readonly wispEmberMat: THREE.MeshBasicMaterial;
  private readonly wispGlassMat: THREE.MeshBasicMaterial;

  // 2. Hollow Spore-Sprite (`spore_sprite_echo`)
  private readonly sporeBody = new THREE.Group();
  private readonly sporeWingL = new THREE.Group();
  private readonly sporeWingR = new THREE.Group();
  private readonly sporeWingTipL = new THREE.Group();
  private readonly sporeWingTipR = new THREE.Group();
  private readonly sporeArmL = new THREE.Group();
  private readonly sporeArmR = new THREE.Group();
  private readonly sporeScytheL = new THREE.Group();
  private readonly sporeScytheR = new THREE.Group();
  private readonly sporeRuneRing = new THREE.Group();
  private readonly sporeVeils: RibbonChain[] = [];
  private readonly sporeMotes: THREE.Group[] = [];
  private readonly sporeEyeMat: THREE.MeshBasicMaterial;
  private readonly sporeGillGlowMat: THREE.MeshBasicMaterial;
  private readonly sporeWingTealMat: THREE.MeshBasicMaterial;
  private readonly sporeWingVioletMat: THREE.MeshBasicMaterial;

  // 3. Tempest Owl Spirit (`storm_owl_echo`)
  private readonly owlBody = new THREE.Group();
  private readonly owlHead = new THREE.Group();
  private readonly owlWingL = new THREE.Group();
  private readonly owlWingR = new THREE.Group();
  private readonly owlWingOuterL = new THREE.Group();
  private readonly owlWingOuterR = new THREE.Group();
  private readonly owlTalonL = new THREE.Group();
  private readonly owlTalonR = new THREE.Group();
  private readonly owlClawL = new THREE.Group();
  private readonly owlClawR = new THREE.Group();
  private readonly owlTail = new THREE.Group();
  private readonly owlStreamers: RibbonChain[] = [];
  private readonly stormCrown = new THREE.Group();
  private readonly stormSparks: THREE.Mesh[] = [];
  private readonly owlEyeMat: THREE.MeshBasicMaterial;
  private readonly owlFeatherGlowMat: THREE.MeshBasicMaterial;
  private readonly owlCrownMat: THREE.MeshBasicMaterial;

  // 4. Prism Seraph Spirit (`prism_seraph_echo`)
  private readonly prismCore = new THREE.Group();
  private readonly astrolabeRingA = new THREE.Group();
  private readonly astrolabeRingB = new THREE.Group();
  private readonly seraphWings: THREE.Group[] = [];
  private readonly seraphArmL = new THREE.Group();
  private readonly seraphArmR = new THREE.Group();
  private readonly seraphLanceL = new THREE.Group();
  private readonly seraphLanceR = new THREE.Group();
  private readonly seraphRibbons: RibbonChain[] = [];
  private readonly prismCoreMat: THREE.MeshBasicMaterial;
  private readonly prismHeartMat: THREE.MeshBasicMaterial;
  private readonly prismNodeMat: THREE.MeshBasicMaterial;
  private readonly seraphWingMatA: THREE.MeshBasicMaterial;
  private readonly seraphWingMatB: THREE.MeshBasicMaterial;

  // 5. Sundered-Moon Spirit (`cleft_moon_echo`)
  private readonly moonBody = new THREE.Group();
  private readonly moonHalfL = new THREE.Group();
  private readonly moonHalfR = new THREE.Group();
  private readonly moonCleftCore = new THREE.Group();
  private readonly moonAstrolabe = new THREE.Group();
  private readonly moonRibbons: RibbonChain[] = [];
  private readonly crescentSwords: THREE.Group[] = [];
  private readonly moonRiftMat: THREE.MeshBasicMaterial;
  private readonly moonAuraMat: THREE.MeshBasicMaterial;
  private readonly swordEdgeMat: THREE.MeshBasicMaterial;
  private readonly swordHaloMat: THREE.MeshBasicMaterial;

  // Spring-follow, velocity-banking, strike & cast-surge pulse state
  private _activeEcho: EchoKey | null = null;
  private lastTrailEcho: EchoKey | null = null;
  private curX = 0;
  private curY = 0;
  private curZ = 0;
  private curYaw = 0;
  private hasPos = false;
  private bankPitch = 0;
  private bankRoll = 0;
  private trailLagX = 0;
  private trailLagZ = 0;
  private smoothSpeed = 0;
  private pulseTime = 0;
  private strikeTime = 0;
  private strikeDuration = DEFAULT_STRIKE_DURATION;
  private wispSpinPhase = 0;
  private wispRunePhase = 0;
  private sporeRunePhase = 0;
  private stormCrownPhase = 0;
  private prismSpinPhase = 0;
  private astrolabePhase = 0;
  private moonRiftPhase = 0;
  private swordOrbitPhase = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    this.group.frustumCulled = false;
    this.bankPivot.name = 'echoBankPivot';
    this.pulsePivot.name = 'echoPivot';

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    }));

    // Helper: creates a 2-segment articulated velocity-lagged spectral ribbon chain
    const buildSpectralRibbon = (
      parent: THREE.Object3D,
      namePrefix: string,
      origin: readonly [number, number, number],
      seg1Geo: THREE.BufferGeometry,
      seg2Geo: THREE.BufferGeometry,
      seg1Len: number,
      side: number,
      phase: number,
    ): RibbonChain => {
      const seg1 = new THREE.Group();
      seg1.name = `${namePrefix}1`;
      seg1.position.set(origin[0], origin[1], origin[2]);
      seg1.add(new THREE.Mesh(seg1Geo, shadedMat));

      const seg2 = new THREE.Group();
      seg2.name = `${namePrefix}2`;
      seg2.position.set(0, -seg1Len, seg1Len * 0.25);
      seg2.add(new THREE.Mesh(seg2Geo, shadedMat));
      seg1.add(seg2);

      parent.add(seg1);
      return { seg1, seg2, phase, side };
    };

    // Helper: populates a hovering inscribed obsidian/gilded rune ring with crisp HDR rim & radial rune chevrons
    const populateRuneRing = (
      ringGroup: THREE.Group,
      radius: number,
      tube: number,
      ringCol: RGB,
      ringRim: RGB,
      hdrMat: THREE.MeshBasicMaterial,
      glyphCount: number,
      glyphSize: number,
    ): void => {
      const outerGeo = trackGeo(bakeSculptedGeo(
        new THREE.TorusGeometry(radius, tube, 6, 24),
        ringCol,
        ringRim,
        { aoStrength: 0.24, metallicSpec: 0.38 },
      ));
      const innerRimGeo = trackGeo(new THREE.TorusGeometry(radius * 0.91, tube * 0.44, 5, 24));
      const chevronDarkGeo = trackGeo(buildRuneChevronGeo(
        glyphSize * 0.92, glyphSize * 1.25, glyphSize * 0.34, { base: ringCol, rim: ringRim },
      ));
      const chevronGlowGeo = trackGeo(buildRuneChevronGeo(
        glyphSize * 0.54, glyphSize * 0.86, glyphSize * 0.42,
      ));

      const outerMesh = new THREE.Mesh(outerGeo, shadedMat);
      outerMesh.rotation.x = Math.PI * 0.5;
      const innerMesh = new THREE.Mesh(innerRimGeo, hdrMat);
      innerMesh.rotation.x = Math.PI * 0.5;
      ringGroup.add(outerMesh, innerMesh);

      for (let i = 0; i < glyphCount; i++) {
        const a = (i / glyphCount) * Math.PI * 2;
        const holder = new THREE.Group();
        holder.position.set(Math.cos(a) * (radius + tube * 1.6), 0, Math.sin(a) * (radius + tube * 1.6));
        holder.rotation.y = -a + Math.PI * 0.5;

        const darkGlyph = new THREE.Mesh(chevronDarkGeo, shadedMat);
        const glowGlyph = new THREE.Mesh(chevronGlowGeo, hdrMat);
        glowGlyph.position.z = 0.002;
        holder.add(darkGlyph, glowGlyph);
        ringGroup.add(holder);
      }
    };

    // =========================================================================
    // 1. HEARTH-WISP SPIRIT (`wisp_lantern_echo`)
    // Filigreed gothic obsidian-gold lantern spire, dark-core ember-flame wisp
    // spirit with horned ember visor inside, hovering ember rune-ring, 3 dark-core
    // spark crystals, 2-segment gilded chain & flowing crimson-gold spectral cloak.
    // =========================================================================
    this.wispGroup.name = 'wisp_lantern_echo';
    this.wispGroup.visible = false;

    const GILDED_GOLD: RGB = [0.64, 0.44, 0.12];
    const ANTIQUE_BRONZE: RGB = [0.14, 0.08, 0.05];
    const OBSIDIAN_IRON: RGB = [0.04, 0.035, 0.055];
    const EMBER_CORE_OBS: RGB = [0.06, 0.03, 0.04];
    const WARM_RIM: RGB = [0.62, 0.28, 0.08];
    const TASSEL_CRIMSON: RGB = [0.24, 0.04, 0.06];

    this.wispCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
    }));
    setEchoHDR(this.wispCoreMat.color, 1.68, 0.92, 0.22);

    this.wispHeartMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.56,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.wispHeartMat.color, 1.72, 1.16, 0.34);

    this.wispEmberMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.88,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.wispEmberMat.color, 1.74, 0.80, 0.18);

    this.wispGlassMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.26,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.wispGlassMat.color, 0.84, 0.42, 0.14);

    // Sculpted hexagonal gothic obsidian-gold spire roof (7 lofted rings, 6 sides)
    const lanternSpireRoofGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.115, rx: 0.152, rz: 0.152, sideFlare: 0.10 },
      { y: 0.142, rx: 0.168, rz: 0.168, sideFlare: 0.14 },
      { y: 0.168, rx: 0.132, rz: 0.132 },
      { y: 0.208, rx: 0.092, rz: 0.092 },
      { y: 0.252, rx: 0.048, rz: 0.048 },
      { y: 0.296, rx: 0.022, rz: 0.022 },
      { y: 0.342, rx: 0.006, rz: 0.006 },
    ], 6, GILDED_GOLD, WARM_RIM, { metallicSpec: 0.38 }));

    // Sculpted obsidian-bronze cornice collar band
    const lanternCollarGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.092, rx: 0.126, rz: 0.126 },
      { y: 0.106, rx: 0.148, rz: 0.148, sideFlare: 0.12 },
      { y: 0.120, rx: 0.132, rz: 0.132 },
    ], 6, OBSIDIAN_IRON, WARM_RIM, { metallicSpec: 0.34 }));

    // Sculpted hexagonal base plinth & tapered drop cup
    const lanternBaseGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.240, rx: 0.010, rz: 0.010 },
      { y: -0.204, rx: 0.048, rz: 0.048 },
      { y: -0.172, rx: 0.094, rz: 0.094 },
      { y: -0.142, rx: 0.152, rz: 0.152, sideFlare: 0.12 },
      { y: -0.118, rx: 0.134, rz: 0.134 },
      { y: -0.105, rx: 0.118, rz: 0.118 },
    ], 6, ANTIQUE_BRONZE, WARM_RIM, { metallicSpec: 0.32 }));

    const lanternBailGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.058, 0.012, 6, 16),
      GILDED_GOLD,
      WARM_RIM,
      { metallicSpec: 0.36 },
    ));

    // Faceted hexagonal smoked-amber chamber
    const lanternGlassGeo = trackGeo(new THREE.CylinderGeometry(0.112, 0.096, 0.215, 6, 1, true));

    // 6 curved gothic corner arch ribs, finials & filigree crown gables
    const gothicRibGeo = trackGeo(buildCurvedHornGeo(
      0.248, 0.016, 0.0, 0.0, 0.044, 7, 5, GILDED_GOLD, WARM_RIM,
    ));
    const gothicCrestGeo = trackGeo(buildCurvedPlateGeo(
      0.074, 0.052, 0.016, 0.011, OBSIDIAN_IRON, WARM_RIM,
      { taperBot: 0.56, flareOut: 0.02, notchBot: 0.014 },
    ));
    const gothicClawGeo = trackGeo(buildCurvedHornGeo(
      0.072, 0.011, 0.0, -0.016, 0.026, 5, 4, OBSIDIAN_IRON, WARM_RIM,
    ));

    const spireRoof = new THREE.Mesh(lanternSpireRoofGeo, shadedMat);
    const collar = new THREE.Mesh(lanternCollarGeo, shadedMat);
    const basePlinth = new THREE.Mesh(lanternBaseGeo, shadedMat);
    const bailRing = new THREE.Mesh(lanternBailGeo, shadedMat);
    bailRing.position.set(0, 0.368, 0);
    const glassChamber = new THREE.Mesh(lanternGlassGeo, this.wispGlassMat);
    glassChamber.position.set(0, -0.005, 0);

    this.wispCage.add(spireRoof, collar, basePlinth, bailRing, glassChamber);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const ribHolder = new THREE.Group();
      ribHolder.rotation.y = a;

      const rib = new THREE.Mesh(gothicRibGeo, shadedMat);
      rib.position.set(0, -0.132, 0.112);
      ribHolder.add(rib);

      const crest = new THREE.Mesh(gothicCrestGeo, shadedMat);
      crest.position.set(0, 0.136, 0.126);
      crest.rotation.y = Math.PI / 6;
      ribHolder.add(crest);

      const baseClaw = new THREE.Mesh(gothicClawGeo, shadedMat);
      baseClaw.position.set(0, -0.148, 0.128);
      baseClaw.rotation.x = Math.PI * 0.78;
      ribHolder.add(baseClaw);

      this.wispCage.add(ribHolder);
    }

    // Dark-core ember-flame wisp spirit with horned ember visor inside (`wispCore` + translucent flame mantle)
    const wispCoreDarkGeo = trackGeo(buildFlameCoreGeo(0.064, 0.175, { base: EMBER_CORE_OBS, rim: WARM_RIM }));
    const wispVisorGeo = trackGeo(buildRuneChevronGeo(0.088, 0.036, 0.022));
    const wispHornGeo = trackGeo(buildCurvedHornGeo(
      0.072, 0.012, 0.022, 0.014, 0.018, 5, 4, OBSIDIAN_IRON, WARM_RIM,
    ));
    const wispHeartGeo = trackGeo(buildFlameCoreGeo(0.080, 0.21));

    this.wispCore = new THREE.Mesh(wispCoreDarkGeo, shadedMat);
    this.wispCore.name = 'wispCore';

    const wispVisor = new THREE.Mesh(wispVisorGeo, this.wispCoreMat);
    wispVisor.position.set(0, 0.012, -0.056);
    wispVisor.rotation.z = Math.PI;
    const wispHornL = new THREE.Mesh(wispHornGeo, shadedMat);
    wispHornL.position.set(-0.028, 0.044, -0.014);
    wispHornL.scale.x = -1;
    wispHornL.rotation.set(-0.18, 0.12, 0.34);
    const wispHornR = new THREE.Mesh(wispHornGeo, shadedMat);
    wispHornR.position.set(0.028, 0.044, -0.014);
    wispHornR.rotation.set(-0.18, -0.12, -0.34);
    this.wispCore.add(wispVisor, wispHornL, wispHornR);

    this.wispHeart = new THREE.Mesh(wispHeartGeo, this.wispHeartMat);
    this.wispCage.add(this.wispCore, this.wispHeart);

    // Hovering inscribed ember rune-ring around lantern waist
    this.wispRuneRing.name = 'wispRuneRing';
    this.wispRuneRing.position.set(0, -0.025, 0);
    populateRuneRing(this.wispRuneRing, 0.215, 0.010, OBSIDIAN_IRON, GILDED_GOLD, this.wispCoreMat, 6, 0.040);
    this.wispGroup.add(this.wispRuneRing);

    // Dangling 2-segment gilded chain + crimson-gold cloth tassel below lantern plinth
    const chainLinkGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.020, 0.006, 5, 10),
      GILDED_GOLD,
      WARM_RIM,
    ));
    const tasselCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.0, rx: 0.012, rz: 0.012 },
      { y: -0.022, rx: 0.028, rz: 0.028 },
      { y: -0.036, rx: 0.022, rz: 0.022 },
    ], 6, GILDED_GOLD, WARM_RIM));
    const tasselClothGeo = trackGeo(buildEchoRibbonGeo(
      0.038, 0.064, 0.135, TASSEL_CRIMSON, GILDED_GOLD,
      { tattered: true, pleatDepth: 0.008, hemGlow: true, backSweep: 0.022 },
    ));

    this.wispTassel1.name = 'wispTassel1';
    this.wispTassel1.position.set(0, -0.242, 0);
    const link1 = new THREE.Mesh(chainLinkGeo, shadedMat);
    link1.position.set(0, -0.018, 0);
    const link2 = new THREE.Mesh(chainLinkGeo, shadedMat);
    link2.position.set(0, -0.046, 0);
    link2.rotation.y = Math.PI * 0.5;
    this.wispTassel1.add(link1, link2);

    this.wispTassel2.name = 'wispTassel2';
    this.wispTassel2.position.set(0, -0.068, 0);
    const tCap = new THREE.Mesh(tasselCapGeo, shadedMat);
    const tCloth = new THREE.Mesh(tasselClothGeo, shadedMat);
    tCloth.position.set(0, -0.028, 0.0);
    this.wispTassel2.add(tCap, tCloth);
    this.wispTassel1.add(this.wispTassel2);
    this.wispCage.add(this.wispTassel1);

    // 2-segment flowing crimson-gold spectral ribbon cloak trailing behind lantern
    const wispCloakSeg1Geo = trackGeo(buildEchoRibbonGeo(
      0.066, 0.088, 0.125, TASSEL_CRIMSON, GILDED_GOLD,
      { tattered: false, pleatDepth: 0.008, hemGlow: true },
    ));
    const wispCloakSeg2Geo = trackGeo(buildEchoRibbonGeo(
      0.084, 0.036, 0.135, OBSIDIAN_IRON, WARM_RIM,
      { tattered: true, pleatDepth: 0.010, hemGlow: true },
    ));
    this.wispCloak = buildSpectralRibbon(
      this.wispGroup, 'wispCloakSeg', [0, 0.085, 0.115],
      wispCloakSeg1Geo, wispCloakSeg2Geo, 0.128, 0, 0.4,
    );

    this.wispGroup.add(this.wispCage);

    // 3 sculpted orbiting dark-core spark crystals (`emberMote0..2`)
    const emberCoreGeo = trackGeo(buildFlameCoreGeo(0.022, 0.064, { base: EMBER_CORE_OBS, rim: WARM_RIM }));
    const emberRimGeo = trackGeo(buildRuneChevronGeo(0.042, 0.066, 0.024));
    for (let i = 0; i < 3; i++) {
      const mote = new THREE.Group();
      mote.name = `emberMote${i}`;
      mote.add(new THREE.Mesh(emberCoreGeo, shadedMat), new THREE.Mesh(emberRimGeo, this.wispEmberMat));
      this.wispEmbers.push(mote);
      this.wispGroup.add(mote);
    }

    // Articulated floating spectral arms (`wispArmL`, `wispArmR`) wielding miniature ember flame-spears
    const wispPauldronGeo = trackGeo(buildCurvedPlateGeo(
      0.066, 0.052, 0.018, 0.010, OBSIDIAN_IRON, GILDED_GOLD,
      { taperBot: 0.60, flareOut: 0.06, notchBot: 0.010 },
    ));
    const wispCuffRingGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.028, 0.007, 5, 14),
      GILDED_GOLD,
      WARM_RIM,
      { metallicSpec: 0.42 },
    ));
    const wispGauntletGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.056, rx: 0.016, rz: 0.018 },
      { y: -0.028, rx: 0.024, rz: 0.026, sideFlare: 0.12 },
      { y: 0.004, rx: 0.028, rz: 0.030, frontCrest: 0.008 },
      { y: 0.034, rx: 0.022, rz: 0.024 },
      { y: 0.054, rx: 0.014, rz: 0.014 },
    ], 6, OBSIDIAN_IRON, WARM_RIM, { aoStrength: 0.28, metallicSpec: 0.36 }));
    const wispElbowFinGeo = trackGeo(buildCurvedHornGeo(
      0.058, 0.009, 0.014, -0.008, 0.024, 5, 4, GILDED_GOLD, WARM_RIM,
    ));
    const wispSpearHaftGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.155, rx: 0.007, rz: 0.007 },
      { y: -0.060, rx: 0.009, rz: 0.009 },
      { y: 0.040, rx: 0.010, rz: 0.010 },
      { y: 0.095, rx: 0.014, rz: 0.014, sideFlare: 0.14 },
      { y: 0.118, rx: 0.009, rz: 0.009 },
    ], 6, ANTIQUE_BRONZE, WARM_RIM, { metallicSpec: 0.34 }));
    const wispSpearProngGeo = trackGeo(buildCurvedHornGeo(
      0.066, 0.009, 0.024, 0.016, 0.0, 5, 4, GILDED_GOLD, WARM_RIM,
    ));
    const wispSpearCoreGeo = trackGeo(bakeSculptedGeo(
      buildCrystalPinionGeo(0.168, 0.046, 0.016, 0.0, 0.0),
      EMBER_CORE_OBS,
      WARM_RIM,
      { aoStrength: 0.24, metallicSpec: 0.36 },
    ));
    const wispSpearFlameGeo = trackGeo(buildCrystalPinionGeo(0.196, 0.064, 0.012, 0.0, 0.0));
    const wispSpearGemGeo = trackGeo(new THREE.OctahedronGeometry(0.016, 0));

    const wispTrailBaseL = new THREE.Object3D();
    const wispTrailTipL = new THREE.Object3D();
    const wispTrailBaseR = new THREE.Object3D();
    const wispTrailTipR = new THREE.Object3D();

    const buildWispArm = (
      armGroup: THREE.Group,
      spearGroup: THREE.Group,
      name: string,
      side: -1 | 1,
      trailBase: THREE.Object3D,
      trailTip: THREE.Object3D,
    ): void => {
      armGroup.name = name;
      armGroup.position.set(side * 0.225, -0.015, -0.025);

      const pauldron = new THREE.Mesh(wispPauldronGeo, shadedMat);
      pauldron.position.set(side * 0.018, 0.044, 0.012);
      pauldron.rotation.set(0.16, side * 1.15, side * -0.26);

      const cuff = new THREE.Mesh(wispCuffRingGeo, shadedMat);
      cuff.position.set(0, 0.018, 0);
      cuff.rotation.x = Math.PI * 0.5;

      const gauntlet = new THREE.Mesh(wispGauntletGeo, shadedMat);
      gauntlet.rotation.x = 0.52;

      const fin = new THREE.Mesh(wispElbowFinGeo, shadedMat);
      fin.position.set(side * 0.018, 0.010, 0.026);
      fin.scale.x = side;
      fin.rotation.set(-0.55, 0, side * -0.22);

      spearGroup.name = `${name}Spear`;
      spearGroup.position.set(0, -0.028, -0.046);
      // Point spear forward (-Z) and slightly upward in local frame
      const spearAxis = new THREE.Group();
      spearAxis.rotation.x = -Math.PI * 0.48;

      const haft = new THREE.Mesh(wispSpearHaftGeo, shadedMat);
      const prongA = new THREE.Mesh(wispSpearProngGeo, shadedMat);
      prongA.position.set(0.008, 0.092, 0);
      prongA.rotation.z = -0.32;
      const prongB = new THREE.Mesh(wispSpearProngGeo, shadedMat);
      prongB.position.set(-0.008, 0.092, 0);
      prongB.scale.x = -1;
      prongB.rotation.z = 0.32;

      const bladeCore = new THREE.Mesh(wispSpearCoreGeo, shadedMat);
      bladeCore.position.set(0, 0.104, 0);
      bladeCore.rotation.z = Math.PI * 0.5;
      const bladeRim = new THREE.Mesh(wispSpearFlameGeo, this.wispEmberMat);
      bladeRim.position.set(0, 0.098, 0);
      bladeRim.rotation.z = Math.PI * 0.5;
      const bladeGem = new THREE.Mesh(wispSpearGemGeo, this.wispCoreMat);
      bladeGem.position.set(0, 0.106, 0);

      trailBase.name = `${name}TrailBase`;
      trailBase.position.set(0, 0.095, 0);
      trailTip.name = `${name}TrailTip`;
      trailTip.position.set(0, 0.305, 0);

      spearAxis.add(haft, prongA, prongB, bladeCore, bladeRim, bladeGem, trailBase, trailTip);
      spearGroup.add(spearAxis);
      armGroup.add(pauldron, cuff, gauntlet, fin, spearGroup);
      this.wispGroup.add(armGroup);
    };

    buildWispArm(this.wispArmL, this.wispSpearL, 'wispArmL', -1, wispTrailBaseL, wispTrailTipL);
    buildWispArm(this.wispArmR, this.wispSpearR, 'wispArmR', 1, wispTrailBaseR, wispTrailTipR);

    // =========================================================================
    // 2. HOLLOW SPORE-SPRITE (`spore_sprite_echo`)
    // Sculpted dark-indigo/teal bioluminescent mushroom-cap spirit with curved
    // gill ribs, obsidian calyx mantle, luminous cyan eyes, articulated 2-segment
    // NormalBlending crystal wings framed by dark-chitin veins, hovering mycelial
    // rune-ring, dual 2-segment spectral veil ribbons & 4 orbiting spore motes.
    // =========================================================================
    this.sporeGroup.name = 'spore_sprite_echo';
    this.sporeGroup.visible = false;

    const SPORE_TEAL: RGB = [0.028, 0.22, 0.26];
    const SPORE_INDIGO: RGB = [0.075, 0.036, 0.20];
    const SPORE_OBSIDIAN: RGB = [0.032, 0.028, 0.075];
    const SPORE_STEM: RGB = [0.34, 0.40, 0.52];
    const SPORE_RIM: RGB = [0.16, 0.66, 0.64];
    const SPORE_CLOTH: RGB = [0.04, 0.13, 0.22];

    this.sporeEyeMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
    }));
    setEchoHDR(this.sporeEyeMat.color, 0.64, 1.72, 1.56);

    this.sporeGillGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.84,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.sporeGillGlowMat.color, 0.38, 1.54, 1.38);

    this.sporeWingTealMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.72,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.sporeWingTealMat.color, 0.32, 1.58, 1.44);

    this.sporeWingVioletMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.68,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.sporeWingVioletMat.color, 1.18, 0.46, 1.70);

    // Sculpted organic undulating dark-indigo/teal mushroom cap (8 lofted rings, 10 sides)
    const sporeCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.055, rx: 0.238, rz: 0.230, sideFlare: 0.12 },
      { y: 0.088, rx: 0.276, rz: 0.268, sideFlare: 0.15, frontCrest: 0.024 },
      { y: 0.132, rx: 0.240, rz: 0.232, sideFlare: 0.08 },
      { y: 0.176, rx: 0.176, rz: 0.170 },
      { y: 0.214, rx: 0.114, rz: 0.110, zOff: 0.010 },
      { y: 0.244, rx: 0.058, rz: 0.055, zOff: 0.018 },
      { y: 0.272, rx: 0.016, rz: 0.016, zOff: 0.026 },
    ], 10, SPORE_TEAL, SPORE_RIM, { aoStrength: 0.30, metallicSpec: 0.26 }));

    // Sculpted dark-indigo crown mantle sitting cleanly proud of upper cap dome (zero Z-fighting)
    const sporeCrownCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.144, rx: 0.232, rz: 0.224, sideFlare: 0.06 },
      { y: 0.186, rx: 0.174, rz: 0.168 },
      { y: 0.224, rx: 0.106, rz: 0.102, zOff: 0.012 },
      { y: 0.258, rx: 0.040, rz: 0.038, zOff: 0.020 },
      { y: 0.280, rx: 0.012, rz: 0.012, zOff: 0.026 },
    ], 10, SPORE_INDIGO, SPORE_RIM, { aoStrength: 0.26, metallicSpec: 0.28 }));

    // Delicate tapered sprite body & root-tail (7 rings, 8 sides)
    const sporeStemGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.200, rx: 0.018, rz: 0.020, zOff: 0.028 },
      { y: -0.150, rx: 0.048, rz: 0.052, zOff: 0.016 },
      { y: -0.096, rx: 0.082, rz: 0.078, frontCrest: 0.014 },
      { y: -0.038, rx: 0.090, rz: 0.086, frontCrest: 0.016 },
      { y: 0.016, rx: 0.072, rz: 0.070 },
      { y: 0.062, rx: 0.056, rz: 0.054 },
      { y: 0.095, rx: 0.078, rz: 0.076 },
    ], 8, SPORE_STEM, SPORE_RIM, { aoStrength: 0.28, metallicSpec: 0.20 }));

    // Sculpted obsidian calyx mantle petals (compact diagonal shoulder petals leaving spirit face open)
    const sporeCollarGeo = trackGeo(buildCurvedPlateGeo(
      0.095, 0.056, 0.016, 0.011, SPORE_OBSIDIAN, SPORE_RIM,
      { taperBot: 0.56, flareOut: 0.01, notchBot: 0.012 },
    ));
    // Dark recessed visor brow framing luminous cyan eyes
    const sporeBrowMaskGeo = trackGeo(buildCurvedPlateGeo(
      0.112, 0.038, 0.014, 0.010, SPORE_OBSIDIAN, SPORE_RIM,
      { taperBot: 0.72, flareOut: 0.0, notchBot: 0.008 },
    ));

    // Curved bioluminescent radial gill ribs tucked under cap
    const gillRibGeo = trackGeo(buildCurvedHornGeo(
      0.148, 0.016, 0.0, -0.042, 0.074, 6, 4, SPORE_INDIGO, SPORE_RIM,
    ));
    const gillRimGeo = trackGeo(buildCurvedHornGeo(
      0.144, 0.010, 0.0, -0.042, 0.072, 6, 4, [1, 1, 1], [1, 1, 1],
    ));
    gillRimGeo.deleteAttribute('color');

    const sporeEyeGeo = trackGeo(new THREE.OctahedronGeometry(0.026, 0));
    const sporeSpotGeo = trackGeo(new THREE.IcosahedronGeometry(0.022, 0));
    const sporeSocketGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.022, 0.006, 5, 10),
      SPORE_OBSIDIAN,
      SPORE_RIM,
    ));

    const capMain = new THREE.Mesh(sporeCapGeo, shadedMat);
    const capCrown = new THREE.Mesh(sporeCrownCapGeo, shadedMat);
    const stemMesh = new THREE.Mesh(sporeStemGeo, shadedMat);

    const browMask = new THREE.Mesh(sporeBrowMaskGeo, shadedMat);
    browMask.position.set(0, 0.010, -0.078);
    browMask.rotation.y = Math.PI;

    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      const petal = new THREE.Mesh(sporeCollarGeo, shadedMat);
      petal.position.set(Math.sin(a) * 0.068, 0.054, Math.cos(a) * 0.068);
      petal.rotation.y = a;
      this.sporeBody.add(petal);
    }

    const spEyeL = new THREE.Mesh(sporeEyeGeo, this.sporeEyeMat);
    spEyeL.position.set(-0.038, -0.018, -0.098);
    spEyeL.scale.set(0.78, 1.28, 0.65);
    const spEyeR = new THREE.Mesh(sporeEyeGeo, this.sporeEyeMat);
    spEyeR.position.set(0.038, -0.018, -0.098);
    spEyeR.scale.set(0.78, 1.28, 0.65);

    this.sporeBody.add(capMain, capCrown, stemMesh, browMask, spEyeL, spEyeR);

    // 8 curved gill ribs radiating beneath the mushroom cap (dark chitin + glowing cyan rim)
    for (let g = 0; g < 8; g++) {
      const a = (g / 8) * Math.PI * 2;
      const gillHolder = new THREE.Group();
      gillHolder.rotation.y = a;
      const gillMesh = new THREE.Mesh(g % 2 === 0 ? gillRibGeo : gillRimGeo, g % 2 === 0 ? shadedMat : this.sporeGillGlowMat);
      gillMesh.position.set(0, 0.068, 0.055);
      gillMesh.rotation.x = 1.22;
      gillHolder.add(gillMesh);
      this.sporeBody.add(gillHolder);
    }

    // 6 bioluminescent cap nodules seated inside dark chitin sockets
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + 0.35;
      const ringR = s % 2 === 0 ? 0.196 : 0.136;
      const ringY = s % 2 === 0 ? 0.138 : 0.195;
      const px = Math.cos(a) * ringR;
      const pz = Math.sin(a) * ringR;
      const socket = new THREE.Mesh(sporeSocketGeo, shadedMat);
      socket.position.set(px, ringY - 0.004, pz);
      socket.rotation.x = Math.PI * 0.5;
      const spot = new THREE.Mesh(sporeSpotGeo, s % 2 === 0 ? this.sporeWingTealMat : this.sporeWingVioletMat);
      spot.position.set(px, ringY, pz);
      spot.scale.set(1.12, 0.58, 1.12);
      this.sporeBody.add(socket, spot);
    }

    // Hovering mycelial rune-ring encircling lower sprite
    this.sporeRuneRing.name = 'sporeRuneRing';
    this.sporeRuneRing.position.set(0, -0.105, 0);
    populateRuneRing(this.sporeRuneRing, 0.185, 0.009, SPORE_OBSIDIAN, SPORE_RIM, this.sporeGillGlowMat, 6, 0.036);
    this.sporeGroup.add(this.sporeRuneRing);

    // Dual 2-segment trailing spectral veil ribbons (sleek backward sweep)
    const sporeVeilSeg1Geo = trackGeo(buildEchoRibbonGeo(
      0.038, 0.050, 0.115, SPORE_CLOTH, SPORE_RIM,
      { tattered: false, pleatDepth: 0.006, hemGlow: true },
    ));
    const sporeVeilSeg2Geo = trackGeo(buildEchoRibbonGeo(
      0.048, 0.018, 0.125, SPORE_INDIGO, SPORE_RIM,
      { tattered: true, pleatDepth: 0.008, hemGlow: true },
    ));
    for (const side of [-1, 1] as const) {
      this.sporeVeils.push(buildSpectralRibbon(
        this.sporeBody,
        side === -1 ? 'sporeVeilL' : 'sporeVeilR',
        [side * 0.052, -0.040, 0.088],
        sporeVeilSeg1Geo,
        sporeVeilSeg2Geo,
        0.108,
        side,
        side === -1 ? 0.2 : 1.7,
      ));
    }

    // Articulated 2-segment NormalBlending crystal wings (`wingL`, `wingR`) framed by dark-chitin veins
    const sporeForeWingGeo = trackGeo(buildCrystalPinionGeo(0.24, 0.112, 0.018, 0.068, 0.024));
    const sporeHindWingGeo = trackGeo(buildCrystalPinionGeo(0.17, 0.080, 0.015, -0.048, 0.018));
    const sporeTipWingGeo = trackGeo(buildCrystalPinionGeo(0.118, 0.054, 0.013, 0.032, 0.014));
    const sporeLeadVeinGeo = trackGeo(buildCurvedHornGeo(
      0.225, 0.011, 0.062, 0.0, 0.024, 6, 4, SPORE_OBSIDIAN, SPORE_RIM,
    ));
    const sporeTrailVeinGeo = trackGeo(buildCurvedHornGeo(
      0.165, 0.009, -0.044, 0.0, 0.018, 5, 4, SPORE_OBSIDIAN, SPORE_RIM,
    ));
    const sporeTipVeinGeo = trackGeo(buildCurvedHornGeo(
      0.112, 0.008, 0.028, 0.0, 0.012, 5, 4, SPORE_OBSIDIAN, SPORE_RIM,
    ));

    const buildSporeWing = (wing: THREE.Group, tipGroup: THREE.Group, name: string, side: -1 | 1): void => {
      wing.name = name;
      wing.position.set(side * 0.078, -0.008, 0.058);

      const mirrorWrap = new THREE.Group();
      mirrorWrap.scale.x = side;

      const fore = new THREE.Mesh(sporeForeWingGeo, this.sporeWingTealMat);
      fore.position.set(0, 0.028, 0.012);
      fore.rotation.set(0.10, -0.16, 0.24);

      const hind = new THREE.Mesh(sporeHindWingGeo, this.sporeWingVioletMat);
      hind.position.set(0.01, -0.038, 0.008);
      hind.rotation.set(-0.08, -0.12, -0.22);

      const leadVein = new THREE.Mesh(sporeLeadVeinGeo, shadedMat);
      leadVein.position.set(0, 0.030, 0.010);
      leadVein.rotation.z = -1.22;

      const trailVein = new THREE.Mesh(sporeTrailVeinGeo, shadedMat);
      trailVein.position.set(0.008, -0.034, 0.008);
      trailVein.rotation.z = -1.84;

      tipGroup.position.set(0.195, 0.072, 0.028);
      const tipBlade = new THREE.Mesh(sporeTipWingGeo, this.sporeWingTealMat);
      const tipVein = new THREE.Mesh(sporeTipVeinGeo, shadedMat);
      tipVein.rotation.z = -1.32;
      tipGroup.add(tipBlade, tipVein);

      mirrorWrap.add(fore, hind, leadVein, trailVein, tipGroup);
      wing.add(mirrorWrap);
      this.sporeBody.add(wing);
    };
    buildSporeWing(this.sporeWingL, this.sporeWingTipL, 'wingL', -1);
    buildSporeWing(this.sporeWingR, this.sporeWingTipR, 'wingR', 1);

    // 4 orbiting dark-core bioluminescent spore motes
    const sporeMoteCoreGeo = trackGeo(bakeSculptedGeo(
      new THREE.OctahedronGeometry(0.016, 0),
      SPORE_OBSIDIAN,
      SPORE_RIM,
    ));
    const sporeMoteRimGeo = trackGeo(buildRuneChevronGeo(0.036, 0.044, 0.020));
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Group();
      m.add(
        new THREE.Mesh(sporeMoteCoreGeo, shadedMat),
        new THREE.Mesh(sporeMoteRimGeo, i % 2 === 0 ? this.sporeWingTealMat : this.sporeWingVioletMat),
      );
      this.sporeMotes.push(m);
      this.sporeGroup.add(m);
    }

    // Articulated floating mycelial tendril-arms (`sporeArmL`, `sporeArmR`) tipped with spore-scythes
    const sporeShoulderRingGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.024, 0.006, 5, 12),
      SPORE_OBSIDIAN,
      SPORE_RIM,
    ));
    const sporeTendrilGeo = trackGeo(buildCurvedHornGeo(
      0.115, 0.015, 0.026, -0.018, -0.044, 6, 5, SPORE_INDIGO, SPORE_RIM,
    ));
    const sporeForearmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.046, rx: 0.012, rz: 0.014 },
      { y: -0.018, rx: 0.019, rz: 0.020, sideFlare: 0.14 },
      { y: 0.014, rx: 0.022, rz: 0.022, frontCrest: 0.008 },
      { y: 0.044, rx: 0.015, rz: 0.016 },
    ], 6, SPORE_OBSIDIAN, SPORE_RIM, { aoStrength: 0.28, metallicSpec: 0.30 }));
    const sporeScytheBladeGeo = trackGeo(buildCurvedOdachiGeo(
      0.215, 0.036, 0.012, -0.088, { base: SPORE_OBSIDIAN, rim: SPORE_RIM },
    ));
    const sporeScytheEdgeGeo = trackGeo(buildOdachiEdgeArcGeo(0.215, 0.036, -0.088));
    const sporeScytheGlandGeo = trackGeo(new THREE.OctahedronGeometry(0.016, 0));

    const sporeTrailBaseL = new THREE.Object3D();
    const sporeTrailTipL = new THREE.Object3D();
    const sporeTrailBaseR = new THREE.Object3D();
    const sporeTrailTipR = new THREE.Object3D();

    const buildSporeArm = (
      armGroup: THREE.Group,
      scytheGroup: THREE.Group,
      name: string,
      side: -1 | 1,
      trailBase: THREE.Object3D,
      trailTip: THREE.Object3D,
    ): void => {
      armGroup.name = name;
      armGroup.position.set(side * 0.132, -0.052, -0.026);

      const shoulderRing = new THREE.Mesh(sporeShoulderRingGeo, shadedMat);
      shoulderRing.rotation.y = Math.PI * 0.5;

      const tendril = new THREE.Mesh(sporeTendrilGeo, shadedMat);
      tendril.scale.x = side;
      tendril.rotation.set(-1.18, 0, side * -0.45);

      scytheGroup.name = `${name}Scythe`;
      scytheGroup.position.set(side * 0.068, -0.032, -0.066);

      const forearm = new THREE.Mesh(sporeForearmGeo, shadedMat);
      forearm.rotation.x = 0.68;

      const gland = new THREE.Mesh(sporeScytheGlandGeo, this.sporeWingVioletMat);
      gland.position.set(0, 0.008, -0.022);

      // Curved spore-scythe sweeping forward (-Z) and curving inward toward centerline
      const bladeWrap = new THREE.Group();
      bladeWrap.position.set(0, 0.0, -0.024);
      bladeWrap.rotation.set(-Math.PI * 0.50, 0, side * 0.24);
      bladeWrap.scale.x = side;

      const blade = new THREE.Mesh(sporeScytheBladeGeo, shadedMat);
      const edge = new THREE.Mesh(sporeScytheEdgeGeo, this.sporeWingTealMat);

      trailBase.name = `${name}TrailBase`;
      trailBase.position.set(0, 0.012, 0);
      trailTip.name = `${name}TrailTip`;
      trailTip.position.set(-0.095, 0.232, 0);

      bladeWrap.add(blade, edge, trailBase, trailTip);
      scytheGroup.add(forearm, gland, bladeWrap);
      armGroup.add(shoulderRing, tendril, scytheGroup);
      this.sporeBody.add(armGroup);
    };

    buildSporeArm(this.sporeArmL, this.sporeScytheL, 'sporeArmL', -1, sporeTrailBaseL, sporeTrailTipL);
    buildSporeArm(this.sporeArmR, this.sporeScytheR, 'sporeArmR', 1, sporeTrailBaseR, sporeTrailTipR);

    this.sporeGroup.add(this.sporeBody);

    // =========================================================================
    // 3. TEMPEST OWL SPIRIT (`storm_owl_echo`)
    // Sculpted obsidian-sapphire & ivory armored storm-owl spirit with sweeping
    // curved brow-horns, gilded raptor beak, blazing cyan eyes (<= 1.8), 2-segment
    // articulated feathered raptor wings with crisp cyan pinion rims, crackling
    // sculpted lightning rune-crown halo & dual 2-segment storm-silk tail streamers.
    // =========================================================================
    this.owlGroup.name = 'storm_owl_echo';
    this.owlGroup.visible = false;

    const OWL_SAPPHIRE: RGB = [0.042, 0.14, 0.42];
    const OWL_OBSIDIAN: RGB = [0.026, 0.045, 0.14];
    const OWL_IVORY: RGB = [0.76, 0.78, 0.74];
    const OWL_GOLD: RGB = [0.68, 0.48, 0.12];
    const OWL_RIM: RGB = [0.18, 0.62, 0.90];

    // Blazing cyan eyes & crisp NormalBlending storm rims (clamped <= 1.8)
    this.owlEyeMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
    }));
    setEchoHDR(this.owlEyeMat.color, 0.36, 1.56, 1.76);

    this.owlFeatherGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.84,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.owlFeatherGlowMat.color, 0.38, 1.38, 1.76);

    this.owlCrownMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.90,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.owlCrownMat.color, 0.58, 1.50, 1.78);

    // Sculpted raptor torso (6 rings, 8 sides — proud armored chest, tapered tail root)
    const owlTorsoGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.158, rx: 0.048, rz: 0.058, zOff: 0.036 },
      { y: -0.100, rx: 0.086, rz: 0.088, zOff: 0.020 },
      { y: -0.035, rx: 0.118, rz: 0.108, frontCrest: 0.028, sideFlare: 0.08 },
      { y: 0.030, rx: 0.124, rz: 0.112, frontCrest: 0.030, sideFlare: 0.10 },
      { y: 0.082, rx: 0.098, rz: 0.094 },
      { y: 0.112, rx: 0.072, rz: 0.070 },
    ], 8, OWL_SAPPHIRE, OWL_RIM, { aoStrength: 0.28, metallicSpec: 0.30 }));

    // Body-hugging sculpted ivory breastplate feathers + obsidian pauldrons (zero outward flare wedge)
    const owlChestPlateGeo = trackGeo(buildCurvedPlateGeo(
      0.132, 0.150, 0.020, 0.012, OWL_IVORY, OWL_RIM,
      { taperBot: 0.52, flareOut: 0.0, notchBot: 0.016 },
    ));
    const owlPauldronGeo = trackGeo(buildCurvedPlateGeo(
      0.082, 0.062, 0.018, 0.011, OWL_OBSIDIAN, OWL_RIM,
      { taperBot: 0.64, flareOut: 0.01, notchBot: 0.012 },
    ));

    // Sculpted owl cranium (5 rings, 8 sides)
    const owlHeadGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.055, rx: 0.074, rz: 0.072 },
      { y: -0.018, rx: 0.108, rz: 0.102, sideFlare: 0.08 },
      { y: 0.026, rx: 0.114, rz: 0.108, sideFlare: 0.10 },
      { y: 0.068, rx: 0.094, rz: 0.090 },
      { y: 0.096, rx: 0.056, rz: 0.054 },
    ], 8, OWL_SAPPHIRE, OWL_RIM, { aoStrength: 0.24, metallicSpec: 0.30 }));

    // Flush-fitted curved ivory facial disc mask + dark eye-socket frames (leaves eyes & beak proudly exposed)
    const owlFacePlateGeo = trackGeo(buildCurvedPlateGeo(
      0.136, 0.078, 0.014, 0.010, OWL_IVORY, OWL_RIM,
      { taperBot: 0.68, flareOut: 0.0, notchBot: 0.010 },
    ));
    const owlEyeSocketGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.030, 0.008, 5, 12),
      OWL_OBSIDIAN,
      OWL_RIM,
    ));

    // Sweeping curved brow-horns + gilded inner trims
    const owlBrowHornGeo = trackGeo(buildCurvedHornGeo(
      0.142, 0.025, 0.062, 0.018, 0.054, 7, 5, OWL_OBSIDIAN, OWL_RIM,
    ));
    const owlBrowGoldTrimGeo = trackGeo(buildCurvedHornGeo(
      0.102, 0.013, 0.044, 0.012, 0.038, 6, 4, OWL_GOLD, OWL_RIM,
    ));

    // Proud hooked gilded raptor beak
    const owlBeakGeo = trackGeo(buildCurvedHornGeo(
      0.094, 0.026, 0.0, -0.044, -0.032, 6, 5, OWL_GOLD, OWL_RIM,
    ));

    const owlEyeGeo = trackGeo(new THREE.OctahedronGeometry(0.028, 0));
    const owlTalonGeo = trackGeo(buildCurvedHornGeo(
      0.064, 0.014, 0.0, -0.026, -0.034, 5, 4, OWL_GOLD, OWL_RIM,
    ));
    const owlTailFeatherGeo = trackGeo(buildCurvedPlateGeo(
      0.066, 0.160, 0.014, 0.010, OWL_OBSIDIAN, OWL_RIM,
      { taperBot: 0.42, flareOut: 0.0, notchBot: 0.018 },
    ));

    const oTorso = new THREE.Mesh(owlTorsoGeo, shadedMat);
    oTorso.rotation.x = 0.16;

    const oChest = new THREE.Mesh(owlChestPlateGeo, shadedMat);
    oChest.position.set(0, 0.072, -0.102);
    oChest.rotation.set(0.14, Math.PI, 0);

    for (const sx of [-1, 1] as const) {
      const p = new THREE.Mesh(owlPauldronGeo, shadedMat);
      p.position.set(sx * 0.104, 0.082, 0.008);
      p.rotation.set(0.14, sx * 1.12, sx * -0.22);
      this.owlBody.add(p);
    }

    // Articulated owl head group
    this.owlHead.name = 'owlHead';
    this.owlHead.position.set(0, 0.148, -0.022);

    const oCranium = new THREE.Mesh(owlHeadGeo, shadedMat);
    const oFace = new THREE.Mesh(owlFacePlateGeo, shadedMat);
    oFace.position.set(0, 0.058, -0.096);
    oFace.rotation.y = Math.PI;

    const oHornL = new THREE.Mesh(owlBrowHornGeo, shadedMat);
    oHornL.position.set(-0.056, 0.062, -0.054);
    oHornL.scale.x = -1;
    oHornL.rotation.set(-0.22, 0.18, 0.26);

    const oHornR = new THREE.Mesh(owlBrowHornGeo, shadedMat);
    oHornR.position.set(0.056, 0.062, -0.054);
    oHornR.rotation.set(-0.22, -0.18, -0.26);

    const oHornTrimL = new THREE.Mesh(owlBrowGoldTrimGeo, shadedMat);
    oHornTrimL.position.set(-0.048, 0.052, -0.066);
    oHornTrimL.scale.x = -1;
    oHornTrimL.rotation.set(-0.18, 0.15, 0.34);

    const oHornTrimR = new THREE.Mesh(owlBrowGoldTrimGeo, shadedMat);
    oHornTrimR.position.set(0.048, 0.052, -0.066);
    oHornTrimR.rotation.set(-0.18, -0.15, -0.34);

    const oBeak = new THREE.Mesh(owlBeakGeo, shadedMat);
    oBeak.position.set(0, 0.008, -0.112);
    oBeak.rotation.x = -Math.PI * 0.56;

    const oSockL = new THREE.Mesh(owlEyeSocketGeo, shadedMat);
    oSockL.position.set(-0.046, 0.030, -0.112);
    const oSockR = new THREE.Mesh(owlEyeSocketGeo, shadedMat);
    oSockR.position.set(0.046, 0.030, -0.112);

    const oEyeL = new THREE.Mesh(owlEyeGeo, this.owlEyeMat);
    oEyeL.position.set(-0.046, 0.030, -0.120);
    oEyeL.scale.set(1.18, 0.86, 0.65);
    oEyeL.rotation.z = -0.24;

    const oEyeR = new THREE.Mesh(owlEyeGeo, this.owlEyeMat);
    oEyeR.position.set(0.046, 0.030, -0.120);
    oEyeR.scale.set(1.18, 0.86, 0.65);
    oEyeR.rotation.z = 0.24;

    this.owlHead.add(
      oCranium, oFace, oHornL, oHornR, oHornTrimL, oHornTrimR,
      oBeak, oSockL, oSockR, oEyeL, oEyeR,
    );

    // Sculpted 3-feather fan tail + sleek swept-back dual 2-segment storm-silk tail streamers
    this.owlTail.name = 'owlTail';
    this.owlTail.position.set(0, -0.115, 0.088);
    for (let i = -1; i <= 1; i++) {
      const tf = new THREE.Mesh(owlTailFeatherGeo, shadedMat);
      tf.position.set(i * 0.036, 0, Math.abs(i) * -0.008);
      tf.rotation.set(-1.12, i * 0.24, -i * 0.16);
      this.owlTail.add(tf);
    }

    const owlStreamerSeg1Geo = trackGeo(buildEchoRibbonGeo(
      0.030, 0.038, 0.135, OWL_OBSIDIAN, OWL_RIM,
      { tattered: false, pleatDepth: 0.006, hemGlow: true, backSweep: 0.048 },
    ));
    const owlStreamerSeg2Geo = trackGeo(buildEchoRibbonGeo(
      0.036, 0.012, 0.145, OWL_SAPPHIRE, OWL_RIM,
      { tattered: true, pleatDepth: 0.008, hemGlow: true, backSweep: 0.056 },
    ));
    for (const side of [-1, 1] as const) {
      this.owlStreamers.push(buildSpectralRibbon(
        this.owlTail,
        side === -1 ? 'owlStreamerL' : 'owlStreamerR',
        [side * 0.042, -0.006, 0.032],
        owlStreamerSeg1Geo,
        owlStreamerSeg2Geo,
        0.128,
        side,
        side === -1 ? 0.5 : 2.1,
      ));
    }

    // Articulated raptor lightning-talon legs & claws (`owlTalonL`, `owlTalonR`)
    const owlThighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.056, rx: 0.018, rz: 0.020 },
      { y: -0.028, rx: 0.030, rz: 0.032, sideFlare: 0.10 },
      { y: 0.002, rx: 0.034, rz: 0.036, frontCrest: 0.008 },
      { y: 0.022, rx: 0.026, rz: 0.028 },
    ], 6, OWL_SAPPHIRE, OWL_RIM, { aoStrength: 0.28, metallicSpec: 0.28 }));
    const owlKneeBandGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.022, 0.006, 5, 12),
      OWL_GOLD,
      OWL_RIM,
      { metallicSpec: 0.40 },
    ));
    const owlTarsusGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.052, rx: 0.014, rz: 0.016 },
      { y: -0.026, rx: 0.012, rz: 0.014 },
      { y: 0.004, rx: 0.016, rz: 0.018 },
    ], 5, OWL_OBSIDIAN, OWL_GOLD, { metallicSpec: 0.36 }));
    const owlArcTipGeo = trackGeo(buildRuneChevronGeo(0.024, 0.044, 0.012));

    const buildOwlTalon = (
      legGroup: THREE.Group,
      clawGroup: THREE.Group,
      name: string,
      side: -1 | 1,
    ): void => {
      legGroup.name = name;
      legGroup.position.set(side * 0.062, -0.102, -0.010);

      const thigh = new THREE.Mesh(owlThighGeo, shadedMat);
      const kneeBand = new THREE.Mesh(owlKneeBandGeo, shadedMat);
      kneeBand.position.set(0, -0.052, -0.004);
      kneeBand.rotation.x = Math.PI * 0.5;

      clawGroup.name = `${name}Claw`;
      clawGroup.position.set(0, -0.054, -0.006);

      const tarsus = new THREE.Mesh(owlTarsusGeo, shadedMat);
      clawGroup.add(tarsus);

      // 3 forward gilded/obsidian talons + crackling cyan arc tips
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(owlTalonGeo, shadedMat);
        claw.position.set(c * 0.015, -0.046, -0.012);
        claw.rotation.set(-2.22, c * 0.30, 0);
        clawGroup.add(claw);

        const arcTip = new THREE.Mesh(owlArcTipGeo, c === 0 ? this.owlEyeMat : this.owlCrownMat);
        arcTip.position.set(c * 0.022, -0.072, -0.046);
        arcTip.rotation.set(-0.85, c * 0.28, 0);
        clawGroup.add(arcTip);
      }
      // Rear hallux talon
      const rearClaw = new THREE.Mesh(owlTalonGeo, shadedMat);
      rearClaw.position.set(0, -0.044, 0.014);
      rearClaw.rotation.set(2.35, 0, 0);
      rearClaw.scale.setScalar(0.80);
      clawGroup.add(rearClaw);

      legGroup.add(thigh, kneeBand, clawGroup);
      this.owlBody.add(legGroup);
    };

    buildOwlTalon(this.owlTalonL, this.owlClawL, 'owlTalonL', -1);
    buildOwlTalon(this.owlTalonR, this.owlClawR, 'owlTalonR', 1);

    this.owlBody.add(oTorso, oChest, this.owlHead, this.owlTail);

    // 2-segment articulated flapping raptor wings (`wingL` -> `wingLOuter`, `wingR` -> `wingROuter`)
    const owlShoulderCovertGeo = trackGeo(buildCurvedPlateGeo(
      0.168, 0.128, 0.034, 0.016, OWL_SAPPHIRE, OWL_RIM,
      { taperBot: 0.76, flareOut: 0.14, notchBot: 0.022 },
    ));
    const owlIvoryCovertGeo = trackGeo(buildCurvedPlateGeo(
      0.138, 0.084, 0.026, 0.014, OWL_IVORY, OWL_RIM,
      { taperBot: 0.68, flareOut: 0.10, notchBot: 0.018 },
    ));
    const owlLeadingSparGeo = trackGeo(buildCurvedHornGeo(
      0.188, 0.018, -0.026, 0.0, 0.038, 6, 5, OWL_GOLD, OWL_RIM,
    ));
    const owlPrimaryShadedGeo = trackGeo(bakeSculptedGeo(
      buildCrystalPinionGeo(0.220, 0.066, 0.016, 0.016, 0.034),
      OWL_OBSIDIAN,
      OWL_RIM,
      { aoStrength: 0.24, metallicSpec: 0.32 },
    ));
    const owlPrimaryRimGeo = trackGeo(buildCrystalPinionGeo(0.238, 0.036, 0.011, 0.014, 0.042));

    const owlTrailBaseL = new THREE.Object3D();
    const owlTrailTipL = new THREE.Object3D();
    const owlTrailBaseR = new THREE.Object3D();
    const owlTrailTipR = new THREE.Object3D();

    const buildOwlWing = (
      innerWing: THREE.Group,
      outerWing: THREE.Group,
      name: string,
      side: -1 | 1,
      trailBase: THREE.Object3D,
      trailTip: THREE.Object3D,
    ): void => {
      innerWing.name = name;
      innerWing.position.set(side * 0.105, 0.042, 0.012);

      const mirrorWrap = new THREE.Group();
      mirrorWrap.scale.x = side;

      const innerCovert = new THREE.Mesh(owlShoulderCovertGeo, shadedMat);
      innerCovert.position.set(0.085, 0.008, -0.022);
      innerCovert.rotation.set(-Math.PI * 0.46, 0, -0.14);

      const ivoryBand = new THREE.Mesh(owlIvoryCovertGeo, shadedMat);
      ivoryBand.position.set(0.072, 0.022, -0.036);
      ivoryBand.rotation.set(-Math.PI * 0.42, 0, -0.10);

      const spar = new THREE.Mesh(owlLeadingSparGeo, shadedMat);
      spar.position.set(0, 0.015, -0.038);
      spar.rotation.set(0.18, 0.12, -Math.PI * 0.48);

      outerWing.name = `${name}Outer`;
      outerWing.position.set(0.155, 0.004, 0.005);

      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(owlPrimaryShadedGeo, shadedMat);
        feather.position.set(0.0, -f * 0.006, 0.016 + f * 0.036);
        feather.rotation.set(0.06, -0.12 - f * 0.20, 0.08 - f * 0.08);
        feather.scale.set(1 - f * 0.13, 1, 1);
        outerWing.add(feather);

        if (f < 2) {
          const rimPinion = new THREE.Mesh(owlPrimaryRimGeo, this.owlFeatherGlowMat);
          rimPinion.position.set(0.018, -f * 0.006 + 0.003, 0.026 + f * 0.038);
          rimPinion.rotation.set(0.06, -0.15 - f * 0.20, 0.07 - f * 0.08);
          rimPinion.scale.set(1 - f * 0.15, 0.85, 1);
          outerWing.add(rimPinion);
        }
      }

      // Pinion wingtip trail anchors (span inner pinion root to razor cyan wingtip)
      trailBase.name = `${name}TrailBase`;
      trailBase.position.set(0.045, 0.0, 0.026);
      trailTip.name = `${name}TrailTip`;
      trailTip.position.set(0.258, 0.016, 0.052);
      outerWing.add(trailBase, trailTip);

      mirrorWrap.add(innerCovert, ivoryBand, spar, outerWing);
      innerWing.add(mirrorWrap);
      this.owlBody.add(innerWing);
    };
    buildOwlWing(this.owlWingL, this.owlWingOuterL, 'wingL', -1, owlTrailBaseL, owlTrailTipL);
    buildOwlWing(this.owlWingR, this.owlWingOuterR, 'wingR', 1, owlTrailBaseR, owlTrailTipR);

    // Crackling sculpted lightning rune-crown halo above horned brow (`stormCrown`)
    this.stormCrown.name = 'stormCrown';
    this.stormCrown.position.set(0, 0.308, -0.015);
    populateRuneRing(this.stormCrown, 0.126, 0.010, OWL_OBSIDIAN, OWL_GOLD, this.owlCrownMat, 6, 0.034);

    const sparkBoltGeo = trackGeo(buildCurvedHornGeo(
      0.084, 0.013, 0.028, 0.0, -0.018, 5, 4, [1, 1, 1], [1, 1, 1],
    ));
    sparkBoltGeo.deleteAttribute('color');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const spark = new THREE.Mesh(sparkBoltGeo, i % 2 === 0 ? this.owlCrownMat : this.owlEyeMat);
      spark.position.set(Math.cos(a) * 0.124, -0.008, Math.sin(a) * 0.124);
      spark.rotation.set(0.28, -a, 0.36);
      this.stormSparks.push(spark);
      this.stormCrown.add(spark);
    }
    this.owlBody.add(this.stormCrown);
    this.owlGroup.add(this.owlBody);

    // =========================================================================
    // 4. PRISM SERAPH SPIRIT (`prism_seraph_echo`)
    // Dark-obsidian inner monolith core encased in a faceted prismatic diamond
    // shell (NormalBlending, HDR <= 1.8), twin counter-rotating gilded rune-studded
    // astrolabe rings, 4 sweeping obsidian-ribbed stained-glass crystal wings &
    // dual 2-segment flowing spectral seraph ribbons.
    // =========================================================================
    this.seraphGroup.name = 'prism_seraph_echo';
    this.seraphGroup.visible = false;

    const ASTRO_GOLD: RGB = [0.68, 0.48, 0.14];
    const ASTRO_OBSIDIAN: RGB = [0.032, 0.022, 0.068];
    const PRISM_RIM: RGB = [0.46, 0.34, 0.84];
    const SERAPH_SILK: RGB = [0.10, 0.055, 0.24];

    this.prismCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.44,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.prismCoreMat.color, 1.24, 0.88, 1.74);

    this.prismHeartMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.88,
      blending: THREE.NormalBlending,
      depthWrite: false,
    }));
    setEchoHDR(this.prismHeartMat.color, 1.48, 1.24, 1.76);

    this.prismNodeMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
    }));
    setEchoHDR(this.prismNodeMat.color, 0.56, 1.54, 1.76);

    this.seraphWingMatA = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.76,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.seraphWingMatA.color, 1.42, 0.72, 1.76);

    this.seraphWingMatB = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.74,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.seraphWingMatB.color, 0.48, 1.46, 1.76);

    // Dark-obsidian inner core encased in a faceted prismatic diamond shell + gilded crown/nadir bezels
    this.prismCore.name = 'prismCore';
    const prismObsidianCoreGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.118, rx: 0.008, rz: 0.008 },
      { y: -0.056, rx: 0.054, rz: 0.054 },
      { y: 0.0, rx: 0.072, rz: 0.072, sideFlare: 0.14 },
      { y: 0.056, rx: 0.054, rz: 0.054 },
      { y: 0.118, rx: 0.008, rz: 0.008 },
    ], 6, ASTRO_OBSIDIAN, PRISM_RIM, { aoStrength: 0.28, metallicSpec: 0.36 }));

    const prismShellGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.162, rx: 0.006, rz: 0.006 },
      { y: -0.078, rx: 0.082, rz: 0.082 },
      { y: 0.0, rx: 0.110, rz: 0.110, sideFlare: 0.12 },
      { y: 0.078, rx: 0.082, rz: 0.082 },
      { y: 0.162, rx: 0.006, rz: 0.006 },
    ], 6, [1, 1, 1], [1, 1, 1]));
    prismShellGeo.deleteAttribute('color');

    const prismBandGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.088, 0.009, 5, 18),
      ASTRO_OBSIDIAN,
      ASTRO_GOLD,
      { metallicSpec: 0.38 },
    ));
    const prismInnerGemGeo = trackGeo(new THREE.OctahedronGeometry(0.044, 0));
    const prismCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.108, rx: 0.058, rz: 0.058 },
      { y: 0.142, rx: 0.036, rz: 0.036 },
      { y: 0.192, rx: 0.006, rz: 0.006 },
    ], 6, ASTRO_GOLD, PRISM_RIM, { metallicSpec: 0.42 }));

    const obsidianMonolith = new THREE.Mesh(prismObsidianCoreGeo, shadedMat);
    const diamondShell = new THREE.Mesh(prismShellGeo, this.prismCoreMat);
    const eqBand = new THREE.Mesh(prismBandGeo, shadedMat);
    eqBand.rotation.x = Math.PI * 0.5;
    const diamondHeart = new THREE.Mesh(prismInnerGemGeo, this.prismHeartMat);
    diamondHeart.position.set(0, 0, -0.068);
    diamondHeart.scale.set(0.62, 1.18, 0.42);
    const capTop = new THREE.Mesh(prismCapGeo, shadedMat);
    const capBot = new THREE.Mesh(prismCapGeo, shadedMat);
    capBot.rotation.x = Math.PI;
    this.prismCore.add(obsidianMonolith, eqBand, diamondHeart, diamondShell, capTop, capBot);

    // Twin counter-rotating gilded rune-studded astrolabe rings (`astrolabeRingA`, `astrolabeRingB`)
    const ringAGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.220, 0.016, 6, 28),
      ASTRO_GOLD,
      PRISM_RIM,
      { metallicSpec: 0.42 },
    ));
    const ringAInnerGeo = trackGeo(new THREE.TorusGeometry(0.200, 0.006, 5, 28));
    const ringBGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.172, 0.014, 6, 24),
      ASTRO_OBSIDIAN,
      ASTRO_GOLD,
      { metallicSpec: 0.40 },
    ));
    const ringBInnerGeo = trackGeo(new THREE.TorusGeometry(0.156, 0.006, 5, 24));
    const ringSpikeGeo = trackGeo(buildCurvedHornGeo(
      0.072, 0.012, 0.016, 0.0, 0.008, 5, 4, ASTRO_GOLD, PRISM_RIM,
    ));
    const ringRuneDarkGeo = trackGeo(buildRuneChevronGeo(0.036, 0.048, 0.016, { base: ASTRO_OBSIDIAN, rim: ASTRO_GOLD }));
    const ringRuneGlowGeo = trackGeo(buildRuneChevronGeo(0.022, 0.032, 0.020));
    const ringNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.023, 0));

    this.astrolabeRingA.name = 'astrolabeRingA';
    this.astrolabeRingA.add(
      new THREE.Mesh(ringAGeo, shadedMat),
      new THREE.Mesh(ringAInnerGeo, this.prismNodeMat),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cx = Math.cos(a) * 0.222;
      const cy = Math.sin(a) * 0.222;
      if (i % 2 === 0) {
        const node = new THREE.Mesh(ringNodeGeo, this.prismNodeMat);
        node.position.set(cx, cy, 0);
        const spike = new THREE.Mesh(ringSpikeGeo, shadedMat);
        spike.position.set(cx, cy, 0);
        spike.rotation.z = a - Math.PI * 0.5;
        this.astrolabeRingA.add(node, spike);
      } else {
        const rHolder = new THREE.Group();
        rHolder.position.set(cx * 1.06, cy * 1.06, 0);
        rHolder.rotation.z = a - Math.PI * 0.5;
        rHolder.add(new THREE.Mesh(ringRuneDarkGeo, shadedMat), new THREE.Mesh(ringRuneGlowGeo, this.seraphWingMatA));
        this.astrolabeRingA.add(rHolder);
      }
    }

    this.astrolabeRingB.name = 'astrolabeRingB';
    this.astrolabeRingB.add(
      new THREE.Mesh(ringBGeo, shadedMat),
      new THREE.Mesh(ringBInnerGeo, this.seraphWingMatA),
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const cx = Math.cos(a) * 0.172;
      const cy = Math.sin(a) * 0.172;
      const node = new THREE.Mesh(ringNodeGeo, i % 2 === 0 ? this.prismHeartMat : this.prismNodeMat);
      node.position.set(cx, cy, 0);
      const innerPlate = new THREE.Mesh(ringSpikeGeo, shadedMat);
      innerPlate.position.set(cx, cy, 0);
      innerPlate.rotation.z = a - Math.PI * 0.5;
      innerPlate.scale.setScalar(0.76);
      this.astrolabeRingB.add(node, innerPlate);
    }

    // 4 sweeping obsidian-ribbed stained-glass crystal wings (`seraphWing0`..`seraphWing3`)
    const seraphSparGeo = trackGeo(buildCurvedHornGeo(
      0.280, 0.015, 0.068, 0.0, 0.028, 7, 5, ASTRO_GOLD, PRISM_RIM,
    ));
    const seraphObsRibGeo = trackGeo(buildCurvedHornGeo(
      0.225, 0.011, 0.036, 0.0, 0.022, 6, 4, ASTRO_OBSIDIAN, PRISM_RIM,
    ));
    const seraphShoulderGeo = trackGeo(buildCurvedPlateGeo(
      0.092, 0.072, 0.028, 0.014, ASTRO_OBSIDIAN, PRISM_RIM,
      { taperBot: 0.60, flareOut: 0.18, notchBot: 0.018 },
    ));
    const seraphPinionLongGeo = trackGeo(buildCrystalPinionGeo(0.285, 0.062, 0.018, 0.072, 0.022));
    const seraphPinionMidGeo = trackGeo(buildCrystalPinionGeo(0.215, 0.050, 0.015, 0.028, 0.018));
    const seraphPinionShortGeo = trackGeo(buildCrystalPinionGeo(0.148, 0.040, 0.013, -0.014, 0.014));
    const seraphRibbonSeg1Geo = trackGeo(buildEchoRibbonGeo(
      0.038, 0.032, 0.120, SERAPH_SILK, ASTRO_GOLD,
      { tattered: false, pleatDepth: 0.006, hemGlow: true },
    ));
    const seraphRibbonSeg2Geo = trackGeo(buildEchoRibbonGeo(
      0.032, 0.014, 0.130, ASTRO_OBSIDIAN, PRISM_RIM,
      { tattered: true, pleatDepth: 0.008, hemGlow: true },
    ));

    const wingSpecs: readonly { side: -1 | 1; y: number; upper: boolean }[] = [
      { side: -1, y: 0.084, upper: true },
      { side: 1, y: 0.084, upper: true },
      { side: -1, y: -0.056, upper: false },
      { side: 1, y: -0.056, upper: false },
    ];
    for (let i = 0; i < wingSpecs.length; i++) {
      const spec = wingSpecs[i];
      const wg = new THREE.Group();
      wg.name = `seraphWing${i}`;
      wg.position.set(spec.side * 0.116, spec.y, 0.058);

      const mirrorWrap = new THREE.Group();
      mirrorWrap.scale.x = spec.side;

      const matPrimary = spec.upper ? this.seraphWingMatA : this.seraphWingMatB;
      const matSecondary = spec.upper ? this.seraphWingMatB : this.seraphWingMatA;
      const scaleK = spec.upper ? 1.0 : 0.84;

      const spar = new THREE.Mesh(seraphSparGeo, shadedMat);
      spar.rotation.z = -1.26;
      spar.scale.setScalar(scaleK);

      const obsRib = new THREE.Mesh(seraphObsRibGeo, shadedMat);
      obsRib.position.set(0.014, -0.022, 0.010);
      obsRib.rotation.z = -1.52;
      obsRib.scale.setScalar(scaleK);

      const mountPlate = new THREE.Mesh(seraphShoulderGeo, shadedMat);
      mountPlate.position.set(0.032, 0.024, 0.008);
      mountPlate.rotation.z = -0.35;

      const f1 = new THREE.Mesh(seraphPinionLongGeo, matPrimary);
      f1.position.set(0.02, 0.022, 0.0);
      f1.rotation.z = spec.upper ? 0.24 : -0.18;
      f1.scale.setScalar(scaleK);

      const f2 = new THREE.Mesh(seraphPinionMidGeo, matSecondary);
      f2.position.set(0.015, -0.018, 0.012);
      f2.rotation.z = spec.upper ? 0.04 : -0.32;
      f2.scale.setScalar(scaleK);

      const f3 = new THREE.Mesh(seraphPinionShortGeo, matPrimary);
      f3.position.set(0.01, -0.056, 0.022);
      f3.rotation.z = spec.upper ? -0.16 : -0.46;
      f3.scale.setScalar(scaleK);

      mirrorWrap.add(spar, obsRib, mountPlate, f1, f2, f3);

      if (!spec.upper) {
        this.seraphRibbons.push(buildSpectralRibbon(
          mirrorWrap,
          `seraphRibbon${spec.side === -1 ? 'L' : 'R'}`,
          [0.036, -0.024, 0.016],
          seraphRibbonSeg1Geo,
          seraphRibbonSeg2Geo,
          0.112,
          spec.side,
          i * 1.4,
        ));
      }

      wg.add(mirrorWrap);
      this.seraphWings.push(wg);
      this.seraphGroup.add(wg);
    }

    // Articulated floating prismatic lance-arms (`seraphArmL`, `seraphArmR`) wielding crystal spears
    const seraphArmHaloGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.034, 0.007, 5, 14),
      ASTRO_GOLD,
      PRISM_RIM,
      { metallicSpec: 0.42 },
    ));
    const seraphPylonGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.052, rx: 0.014, rz: 0.016 },
      { y: -0.020, rx: 0.024, rz: 0.024, sideFlare: 0.16 },
      { y: 0.018, rx: 0.026, rz: 0.026, frontCrest: 0.010 },
      { y: 0.048, rx: 0.014, rz: 0.014 },
    ], 6, ASTRO_OBSIDIAN, PRISM_RIM, { aoStrength: 0.28, metallicSpec: 0.38 }));
    const seraphLanceShaftGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.180, rx: 0.006, rz: 0.006 },
      { y: -0.080, rx: 0.009, rz: 0.009 },
      { y: 0.040, rx: 0.011, rz: 0.011 },
      { y: 0.092, rx: 0.018, rz: 0.018, sideFlare: 0.18 },
      { y: 0.112, rx: 0.010, rz: 0.010 },
    ], 6, ASTRO_GOLD, PRISM_RIM, { metallicSpec: 0.44 }));
    const seraphCrossWingGeo = trackGeo(buildCurvedHornGeo(
      0.072, 0.010, 0.032, 0.012, 0.006, 5, 4, ASTRO_OBSIDIAN, ASTRO_GOLD,
    ));
    const seraphBladeCoreGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.105, rx: 0.018, rz: 0.012 },
      { y: 0.168, rx: 0.026, rz: 0.014, sideFlare: 0.16 },
      { y: 0.242, rx: 0.014, rz: 0.009 },
      { y: 0.305, rx: 0.003, rz: 0.003 },
    ], 4, ASTRO_OBSIDIAN, PRISM_RIM, { aoStrength: 0.24, metallicSpec: 0.40 }));
    const seraphBladeCrystalGeo = trackGeo(buildCrystalPinionGeo(0.228, 0.056, 0.016, 0.0, 0.0));
    const seraphBladeFinGeo = trackGeo(buildCrystalPinionGeo(0.168, 0.038, 0.012, 0.0, 0.0));

    const seraphTrailBaseL = new THREE.Object3D();
    const seraphTrailTipL = new THREE.Object3D();
    const seraphTrailBaseR = new THREE.Object3D();
    const seraphTrailTipR = new THREE.Object3D();

    const buildSeraphArm = (
      armGroup: THREE.Group,
      lanceGroup: THREE.Group,
      name: string,
      side: -1 | 1,
      trailBase: THREE.Object3D,
      trailTip: THREE.Object3D,
    ): void => {
      armGroup.name = name;
      armGroup.position.set(side * 0.245, -0.012, -0.028);

      const halo = new THREE.Mesh(seraphArmHaloGeo, shadedMat);
      halo.position.set(0, 0.028, 0);
      halo.rotation.x = Math.PI * 0.5;

      const pylon = new THREE.Mesh(seraphPylonGeo, shadedMat);
      pylon.rotation.x = 0.48;

      const cowl = new THREE.Mesh(seraphShoulderGeo, shadedMat);
      cowl.position.set(side * 0.018, 0.044, 0.012);
      cowl.scale.setScalar(0.68);
      cowl.rotation.set(0.14, side * 1.18, side * -0.22);

      lanceGroup.name = `${name}Lance`;
      lanceGroup.position.set(0, -0.020, -0.046);

      const lanceAxis = new THREE.Group();
      lanceAxis.rotation.x = -Math.PI * 0.48;

      const shaft = new THREE.Mesh(seraphLanceShaftGeo, shadedMat);
      const pommel = new THREE.Mesh(ringNodeGeo, this.prismNodeMat);
      pommel.position.set(0, -0.188, 0);
      pommel.scale.setScalar(0.80);

      const wingA = new THREE.Mesh(seraphCrossWingGeo, shadedMat);
      wingA.position.set(0.010, 0.088, 0);
      wingA.rotation.z = -0.36;
      const wingB = new THREE.Mesh(seraphCrossWingGeo, shadedMat);
      wingB.position.set(-0.010, 0.088, 0);
      wingB.scale.x = -1;
      wingB.rotation.z = 0.36;

      const coreBlade = new THREE.Mesh(seraphBladeCoreGeo, shadedMat);
      const crystalMatMain = side === -1 ? this.seraphWingMatA : this.seraphWingMatB;
      const crystalMatAlt = side === -1 ? this.seraphWingMatB : this.seraphWingMatA;
      const crystalEdge = new THREE.Mesh(seraphBladeCrystalGeo, crystalMatMain);
      crystalEdge.position.set(0, 0.100, 0);
      crystalEdge.rotation.z = Math.PI * 0.5;
      const crystalFin = new THREE.Mesh(seraphBladeFinGeo, crystalMatAlt);
      crystalFin.position.set(0, 0.118, 0);
      crystalFin.rotation.set(0, Math.PI * 0.5, Math.PI * 0.5);

      trailBase.name = `${name}TrailBase`;
      trailBase.position.set(0, 0.095, 0);
      trailTip.name = `${name}TrailTip`;
      trailTip.position.set(0, 0.335, 0);

      lanceAxis.add(shaft, pommel, wingA, wingB, coreBlade, crystalEdge, crystalFin, trailBase, trailTip);
      lanceGroup.add(lanceAxis);
      armGroup.add(halo, pylon, cowl, lanceGroup);
      this.seraphGroup.add(armGroup);
    };

    buildSeraphArm(this.seraphArmL, this.seraphLanceL, 'seraphArmL', -1, seraphTrailBaseL, seraphTrailTipL);
    buildSeraphArm(this.seraphArmR, this.seraphLanceR, 'seraphArmR', 1, seraphTrailBaseR, seraphTrailTipR);

    this.seraphGroup.add(this.prismCore, this.astrolabeRingA, this.astrolabeRingB);

    // =========================================================================
    // 5. SUNDERED-MOON SPIRIT (`cleft_moon_echo`)
    // Split 3D silver-obsidian lunar crescent hemispheres with horned polar crowns
    // & crater rings, dark-core crimson-violet rift prism core (NormalBlending,
    // HDR <= 1.8), rune-studded gilded astrolabe halo, dual 2-segment trailing
    // lunar-veil ribbons & 2 razor-sculpted obsidian-steel curved mini-Odachi blades.
    // =========================================================================
    this.moonGroup.name = 'cleft_moon_echo';
    this.moonGroup.visible = false;

    const MOON_SILVER: RGB = [0.42, 0.45, 0.56];
    const MOON_CRATER: RGB = [0.22, 0.24, 0.34];
    const MOON_OBSIDIAN: RGB = [0.028, 0.022, 0.055];
    const MOON_OBS_STEEL: RGB = [0.16, 0.18, 0.28];
    const MOON_GOLD: RGB = [0.68, 0.48, 0.14];
    const MOON_RIM: RGB = [0.70, 0.18, 0.46];
    const MOON_VEIL: RGB = [0.07, 0.045, 0.14];

    this.moonRiftMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.moonRiftMat.color, 1.72, 0.28, 0.84);

    this.moonAuraMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.76,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.moonAuraMat.color, 1.76, 0.36, 1.02);

    this.swordEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.92,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setEchoHDR(this.swordEdgeMat.color, 1.76, 0.38, 1.04);

    this.swordHaloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
    }));
    setEchoHDR(this.swordHaloMat.color, 1.74, 1.08, 1.56);

    // Split 3D silver-obsidian lunar hemispheres with sculpted obsidian crescent rims & crater rings
    const moonRad = 0.168;
    const hemiLGeo = trackGeo(bakeSculptedGeo(
      new THREE.SphereGeometry(moonRad, 16, 12, -Math.PI * 0.5, Math.PI),
      MOON_SILVER,
      MOON_RIM,
      { aoStrength: 0.28, metallicSpec: 0.32 },
    ));
    const hemiRGeo = trackGeo(bakeSculptedGeo(
      new THREE.SphereGeometry(moonRad, 16, 12, Math.PI * 0.5, Math.PI),
      MOON_SILVER,
      MOON_RIM,
      { aoStrength: 0.28, metallicSpec: 0.32 },
    ));
    const fractureCapGeo = trackGeo(new THREE.CircleGeometry(moonRad * 0.97, 16));
    const fractureRimGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(moonRad * 0.98, 0.017, 6, 20),
      MOON_OBSIDIAN,
      MOON_RIM,
      { metallicSpec: 0.38 },
    ));
    const crescentHornGeo = trackGeo(buildCurvedHornGeo(
      0.168, 0.026, -0.054, 0.018, 0.0, 7, 5, MOON_OBSIDIAN, MOON_RIM,
    ));
    const craterRingGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.032, 0.009, 5, 12),
      MOON_CRATER,
      MOON_RIM,
    ));

    const buildMoonHalf = (
      halfGroup: THREE.Group,
      name: string,
      hemiGeo: THREE.BufferGeometry,
      side: -1 | 1,
    ): void => {
      halfGroup.name = name;
      const hemiMesh = new THREE.Mesh(hemiGeo, shadedMat);
      const capMesh = new THREE.Mesh(fractureCapGeo, this.moonRiftMat);
      capMesh.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const rimMesh = new THREE.Mesh(fractureRimGeo, shadedMat);
      rimMesh.rotation.y = Math.PI * 0.5;

      const hornTop = new THREE.Mesh(crescentHornGeo, shadedMat);
      hornTop.position.set(side * 0.068, 0.115, 0);
      hornTop.scale.x = side === -1 ? 1 : -1;
      hornTop.rotation.z = side * -0.42;

      const hornBot = new THREE.Mesh(crescentHornGeo, shadedMat);
      hornBot.position.set(side * 0.068, -0.115, 0);
      hornBot.scale.set(side === -1 ? 1 : -1, -1, 1);
      hornBot.rotation.z = side * 0.42;

      const c1 = new THREE.Mesh(craterRingGeo, shadedMat);
      c1.position.set(side * 0.132, 0.052, -0.072);
      c1.lookAt(side * 0.28, 0.11, -0.15);
      const c2 = new THREE.Mesh(craterRingGeo, shadedMat);
      c2.position.set(side * 0.122, -0.064, 0.068);
      c2.scale.setScalar(0.78);
      c2.lookAt(side * 0.26, -0.14, 0.15);

      halfGroup.add(hemiMesh, capMesh, rimMesh, hornTop, hornBot, c1, c2);
      halfGroup.position.set(side * 0.046, 0, 0);
    };

    buildMoonHalf(this.moonHalfL, 'moonHalfL', hemiLGeo, -1);
    buildMoonHalf(this.moonHalfR, 'moonHalfR', hemiRGeo, 1);

    // Dark-core crimson-violet rift prism core & curved plasma rift tendrils
    this.moonCleftCore.name = 'moonCleftCore';
    const riftObsidianShardGeo = trackGeo(buildFlameCoreGeo(0.048, 0.185, { base: MOON_OBSIDIAN, rim: MOON_RIM }));
    const riftPrismCageGeo = trackGeo(buildFlameCoreGeo(0.068, 0.225));
    const riftHaloDiscGeo = trackGeo(new THREE.TorusGeometry(0.132, 0.011, 5, 20));
    const riftTendrilGeo = trackGeo(buildCurvedHornGeo(
      0.136, 0.014, 0.024, 0.0, 0.032, 6, 4, [1, 1, 1], [1, 1, 1],
    ));
    riftTendrilGeo.deleteAttribute('color');

    const riftObsidianShard = new THREE.Mesh(riftObsidianShardGeo, shadedMat);
    const riftCageMesh = new THREE.Mesh(riftPrismCageGeo, this.moonAuraMat);
    const riftDiscMesh = new THREE.Mesh(riftHaloDiscGeo, this.moonRiftMat);
    riftDiscMesh.rotation.y = Math.PI * 0.5;
    this.moonCleftCore.add(riftObsidianShard, riftCageMesh, riftDiscMesh);

    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const tendril = new THREE.Mesh(riftTendrilGeo, this.moonAuraMat);
      tendril.rotation.set(a, 0, Math.PI * 0.5 * (t % 2 === 0 ? 1 : -1));
      this.moonCleftCore.add(tendril);
    }

    // Rune-studded gilded astrolabe halo framing the sundered moon
    this.moonAstrolabe.name = 'moonAstrolabe';
    const moonRingGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.252, 0.013, 6, 28),
      MOON_GOLD,
      MOON_RIM,
      { metallicSpec: 0.42 },
    ));
    const moonRingInnerGeo = trackGeo(new THREE.TorusGeometry(0.232, 0.005, 5, 28));
    const moonBeadGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
    const moonAstrolabeHornGeo = trackGeo(buildCurvedHornGeo(
      0.064, 0.011, 0.018, 0.0, 0.0, 5, 4, MOON_OBSIDIAN, MOON_RIM,
    ));
    const moonRuneDarkGeo = trackGeo(buildRuneChevronGeo(0.036, 0.048, 0.016, { base: MOON_OBSIDIAN, rim: MOON_GOLD }));
    const moonRuneGlowGeo = trackGeo(buildRuneChevronGeo(0.022, 0.032, 0.020));

    this.moonAstrolabe.add(
      new THREE.Mesh(moonRingGeo, shadedMat),
      new THREE.Mesh(moonRingInnerGeo, this.moonRiftMat),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cx = Math.cos(a) * 0.252;
      const cy = Math.sin(a) * 0.252;
      if (i % 2 === 0) {
        const bead = new THREE.Mesh(moonBeadGeo, this.moonRiftMat);
        bead.position.set(cx, cy, 0);
        const marker = new THREE.Mesh(moonAstrolabeHornGeo, shadedMat);
        marker.position.set(cx * 1.02, cy * 1.02, 0);
        marker.rotation.z = a - Math.PI * 0.5;
        this.moonAstrolabe.add(bead, marker);
      } else {
        const rHolder = new THREE.Group();
        rHolder.position.set(cx * 1.05, cy * 1.05, 0);
        rHolder.rotation.z = a - Math.PI * 0.5;
        rHolder.add(new THREE.Mesh(moonRuneDarkGeo, shadedMat), new THREE.Mesh(moonRuneGlowGeo, this.moonRiftMat));
        this.moonAstrolabe.add(rHolder);
      }
    }

    // Dual 2-segment trailing lunar-veil ribbons (sleek swept-back silk)
    const moonRibbonSeg1Geo = trackGeo(buildEchoRibbonGeo(
      0.038, 0.048, 0.130, MOON_VEIL, MOON_RIM,
      { tattered: false, pleatDepth: 0.007, hemGlow: true, backSweep: 0.046 },
    ));
    const moonRibbonSeg2Geo = trackGeo(buildEchoRibbonGeo(
      0.044, 0.016, 0.142, MOON_OBSIDIAN, MOON_RIM,
      { tattered: true, pleatDepth: 0.009, hemGlow: true, backSweep: 0.054 },
    ));
    for (const side of [-1, 1] as const) {
      this.moonRibbons.push(buildSpectralRibbon(
        this.moonGroup,
        side === -1 ? 'moonRibbonL' : 'moonRibbonR',
        [side * 0.088, -0.078, 0.115],
        moonRibbonSeg1Geo,
        moonRibbonSeg2Geo,
        0.122,
        side,
        side === -1 ? 0.8 : 2.4,
      ));
    }

    this.moonBody.rotation.z = 0.28;
    this.moonBody.add(this.moonHalfL, this.moonHalfR, this.moonCleftCore);
    this.moonGroup.add(this.moonBody, this.moonAstrolabe);

    // 2 razor-sculpted obsidian-steel curved mini-Odachi blades orbiting in inclined planes
    const odachiHiltGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.118, rx: 0.016, rz: 0.018 },
      { y: -0.096, rx: 0.012, rz: 0.014 },
      { y: -0.055, rx: 0.013, rz: 0.015 },
      { y: -0.022, rx: 0.016, rz: 0.018 },
    ], 6, MOON_OBSIDIAN, MOON_RIM, { metallicSpec: 0.28 }));

    const odachiTsubaGeo = trackGeo(buildCurvedPlateGeo(
      0.092, 0.028, 0.020, 0.014, MOON_GOLD, MOON_RIM,
      { taperBot: 0.82, flareOut: 0.16, notchBot: 0.008 },
    ));
    const odachiBladeGeo = trackGeo(buildCurvedOdachiGeo(
      0.315, 0.038, 0.014, -0.072, { base: MOON_OBS_STEEL, rim: MOON_RIM },
    ));
    const odachiEdgeGeo = trackGeo(buildOdachiEdgeArcGeo(0.315, 0.038, -0.072));
    const odachiHabakiGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.018, rx: 0.018, rz: 0.012 },
      { y: 0.008, rx: 0.022, rz: 0.011, sideFlare: 0.14 },
      { y: 0.026, rx: 0.017, rz: 0.009 },
    ], 6, MOON_OBSIDIAN, MOON_GOLD, { metallicSpec: 0.42 }));
    const odachiGuardHornGeo = trackGeo(buildCurvedHornGeo(
      0.056, 0.008, 0.022, 0.014, 0.0, 5, 4, MOON_OBSIDIAN, MOON_RIM,
    ));
    const odachiPommelGeo = trackGeo(new THREE.OctahedronGeometry(0.018, 0));

    const moonTrailBaseL = new THREE.Object3D();
    const moonTrailTipL = new THREE.Object3D();
    const moonTrailBaseR = new THREE.Object3D();
    const moonTrailTipR = new THREE.Object3D();

    for (let i = 0; i < 2; i++) {
      const sword = new THREE.Group();
      sword.name = `crescentSword${i}`;

      const hilt = new THREE.Mesh(odachiHiltGeo, shadedMat);
      const tsuba = new THREE.Mesh(odachiTsubaGeo, shadedMat);
      tsuba.position.set(0, -0.014, 0);
      tsuba.rotation.x = Math.PI * 0.5;
      const habaki = new THREE.Mesh(odachiHabakiGeo, shadedMat);
      const hornA = new THREE.Mesh(odachiGuardHornGeo, shadedMat);
      hornA.position.set(0.016, -0.010, 0);
      hornA.rotation.z = -0.45;
      const hornB = new THREE.Mesh(odachiGuardHornGeo, shadedMat);
      hornB.position.set(-0.016, -0.010, 0);
      hornB.scale.x = -1;
      hornB.rotation.z = 0.45;
      const pommel = new THREE.Mesh(odachiPommelGeo, this.swordHaloMat);
      pommel.position.set(0, -0.124, 0);

      const blade = new THREE.Mesh(odachiBladeGeo, shadedMat);
      blade.position.set(0, -0.018, 0);
      const edge = new THREE.Mesh(odachiEdgeGeo, this.swordEdgeMat);
      edge.position.set(0, -0.018, 0);

      const trailBase = i === 0 ? moonTrailBaseL : moonTrailBaseR;
      const trailTip = i === 0 ? moonTrailTipL : moonTrailTipR;
      trailBase.name = `crescentSword${i}TrailBase`;
      trailBase.position.set(0, 0.016, 0);
      trailTip.name = `crescentSword${i}TrailTip`;
      trailTip.position.set(-0.078, 0.326, 0);

      sword.add(hilt, tsuba, habaki, hornA, hornB, pommel, blade, edge, trailBase, trailTip);
      this.crescentSwords.push(sword);
      this.moonGroup.add(sword);
    }

    this.trailAnchors = {
      wisp_lantern_echo: { baseL: wispTrailBaseL, tipL: wispTrailTipL, baseR: wispTrailBaseR, tipR: wispTrailTipR },
      spore_sprite_echo: { baseL: sporeTrailBaseL, tipL: sporeTrailTipL, baseR: sporeTrailBaseR, tipR: sporeTrailTipR },
      storm_owl_echo: { baseL: owlTrailBaseL, tipL: owlTrailTipL, baseR: owlTrailBaseR, tipR: owlTrailTipR },
      prism_seraph_echo: { baseL: seraphTrailBaseL, tipL: seraphTrailTipL, baseR: seraphTrailBaseR, tipR: seraphTrailTipR },
      cleft_moon_echo: { baseL: moonTrailBaseL, tipL: moonTrailTipL, baseR: moonTrailBaseR, tipR: moonTrailTipR },
    };

    const initPal = ECHO_TRAIL_PALETTES.wisp_lantern_echo;
    this.strikeTrailL = new WeaponTrailRibbon(this.scene, initPal.core, initPal.rim, 20, 0.28);
    this.strikeTrailR = new WeaponTrailRibbon(this.scene, initPal.core, initPal.rim, 20, 0.28);
    this.strikeTrailL.mesh.name = 'echoStrikeTrailL';
    this.strikeTrailR.mesh.name = 'echoStrikeTrailR';
    (this.strikeTrailL.mesh.material as THREE.ShaderMaterial).blending = THREE.NormalBlending;
    (this.strikeTrailR.mesh.material as THREE.ShaderMaterial).blending = THREE.NormalBlending;

    // Assemble hierarchy: group -> bankPivot -> pulsePivot ('echoPivot') -> 5 companions
    this.pulsePivot.add(
      this.wispGroup,
      this.sporeGroup,
      this.owlGroup,
      this.seraphGroup,
      this.moonGroup,
    );
    this.bankPivot.add(this.pulsePivot);
    this.group.add(this.bankPivot);
    this.group.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(this.group);
  }

  get activeEcho(): string | null {
    return this._activeEcho;
  }

  get isStriking(): boolean {
    return this.strikeTime > 0;
  }

  get strikeProgress(): number {
    return this.strikeTime > 0 && this.strikeDuration > 0
      ? clamp(1 - this.strikeTime / this.strikeDuration, 0, 1)
      : 0;
  }

  getTrailMeshes(): readonly THREE.Mesh[] {
    return [this.strikeTrailL.mesh, this.strikeTrailR.mesh];
  }

  /** Triggers an articulated boss-spirit combat strike (anticipation -> explosive snap -> recovery). */
  strike(duration = DEFAULT_STRIKE_DURATION): void {
    if (this.disposed) return;
    this.strikeDuration = Math.max(0.15, duration);
    this.strikeTime = this.strikeDuration;
  }

  /** Triggers a 0.35s cast-surge flare on echoPivot AND synchronised strike choreography + trails. */
  pulse(): void {
    if (this.disposed) return;
    this.pulseTime = PULSE_DURATION;
    this.strikeDuration = PULSE_DURATION;
    this.strikeTime = PULSE_DURATION;
  }

  private applyTrailPalette(echoKey: EchoKey): void {
    const pal = ECHO_TRAIL_PALETTES[echoKey];
    const clampedRim: RGB = [
      clamp(pal.rim[0], 0, ECHO_MAX_HDR),
      clamp(pal.rim[1], 0, ECHO_MAX_HDR),
      clamp(pal.rim[2], 0, ECHO_MAX_HDR),
    ];
    this.strikeTrailL.setColors(pal.core, clampedRim);
    this.strikeTrailR.setColors(pal.core, clampedRim);
  }

  /** Drives velocity-lagged angular whip & cast-surge recoil on a 2-segment spectral ribbon chain. */
  private animateRibbon(
    chain: RibbonChain,
    time: number,
    speedNorm: number,
    castSnap: number,
    basePitch = -0.20,
    recoveryWhip = 0,
  ): void {
    const whip = castSnap + recoveryWhip * 0.55;
    const wave1 = Math.sin(time * 4.4 + chain.phase) * (0.11 + speedNorm * 0.12 + whip * 0.16);
    const wave2 = Math.sin(time * 4.9 + chain.phase - 1.15) * (0.15 + speedNorm * 0.16 + whip * 0.24);
    const sway1 = Math.cos(time * 3.6 + chain.phase) * 0.09 + chain.side * (0.06 + whip * 0.15);
    const sway2 = Math.cos(time * 4.1 + chain.phase - 1.0) * 0.13 + chain.side * recoveryWhip * 0.12;

    chain.seg1.rotation.set(
      basePitch - this.trailLagX * 0.68 - whip * 0.34 + wave1,
      0,
      this.trailLagZ * 0.56 + sway1,
    );
    chain.seg2.rotation.set(
      -0.12 - this.trailLagX * 0.48 - whip * 0.28 + wave2,
      0,
      this.trailLagZ * 0.44 + sway2,
    );
  }

  update(
    dt: number,
    time: number,
    echoKey: string | null,
    px: number,
    py: number,
    pz: number,
    yaw: number,
  ): void {
    if (this.disposed || !isEchoKey(echoKey)) {
      this._activeEcho = null;
      this.lastTrailEcho = null;
      this.hasPos = false;
      this.pulseTime = 0;
      this.strikeTime = 0;
      this.bankPitch = 0;
      this.bankRoll = 0;
      this.trailLagX = 0;
      this.trailLagZ = 0;
      this.smoothSpeed = 0;
      this.group.visible = false;
      this.wispGroup.visible = false;
      this.sporeGroup.visible = false;
      this.owlGroup.visible = false;
      this.seraphGroup.visible = false;
      this.moonGroup.visible = false;
      this.strikeTrailL.clear();
      this.strikeTrailR.clear();
      return;
    }

    if (this.lastTrailEcho !== echoKey) {
      this.lastTrailEcho = echoKey;
      this.applyTrailPalette(echoKey);
      this.strikeTrailL.clear();
      this.strikeTrailR.clear();
    }

    this._activeEcho = echoKey;
    this.group.visible = true;
    this.wispGroup.visible = echoKey === 'wisp_lantern_echo';
    this.sporeGroup.visible = echoKey === 'spore_sprite_echo';
    this.owlGroup.visible = echoKey === 'storm_owl_echo';
    this.seraphGroup.visible = echoKey === 'prism_seraph_echo';
    this.moonGroup.visible = echoKey === 'cleft_moon_echo';

    const step = clamp(dt, 0, 0.25);

    // Shoulder hover target offset to player's left-rear/side rotated by yaw, gently bobbing
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const targetX = px + SHOULDER_OFFSET_X * cy + SHOULDER_OFFSET_Z * sy;
    const targetY = py + HOVER_HEIGHT + Math.sin(time * BOB_FREQ) * BOB_AMP;
    const targetZ = pz - SHOULDER_OFFSET_X * sy + SHOULDER_OFFSET_Z * cy;

    let vx = 0;
    let vy = 0;
    let vz = 0;
    let yawVel = 0;

    // Smooth exponential spring-damped follow (`1 - Math.exp(-dt * 8)`)
    if (!this.hasPos || step <= 0) {
      this.curX = targetX;
      this.curY = targetY;
      this.curZ = targetZ;
      this.curYaw = yaw;
      this.hasPos = true;
      this.bankPitch = 0;
      this.bankRoll = 0;
      this.trailLagX = 0;
      this.trailLagZ = 0;
      this.smoothSpeed = 0;
    } else {
      const dx = targetX - this.curX;
      const dy = targetY - this.curY;
      const dz = targetZ - this.curZ;
      if (dx * dx + dy * dy + dz * dz > TELEPORT_SNAP_SQ) {
        this.curX = targetX;
        this.curY = targetY;
        this.curZ = targetZ;
        this.curYaw = yaw;
        this.bankPitch = 0;
        this.bankRoll = 0;
        this.trailLagX = 0;
        this.trailLagZ = 0;
        this.smoothSpeed = 0;
        this.strikeTrailL.clear();
        this.strikeTrailR.clear();
      } else {
        const prevX = this.curX;
        const prevY = this.curY;
        const prevZ = this.curZ;
        const prevYaw = this.curYaw;
        const followK = 1 - Math.exp(-step * FOLLOW_SPEED);
        this.curX += dx * followK;
        this.curY += dy * followK;
        this.curZ += dz * followK;
        this.curYaw += angleDiff(this.curYaw, yaw) * followK;

        const invStep = 1 / Math.max(1e-4, step);
        vx = (this.curX - prevX) * invStep;
        vy = (this.curY - prevY) * invStep;
        vz = (this.curZ - prevZ) * invStep;
        yawVel = clamp(angleDiff(prevYaw, this.curYaw) * invStep, -10, 10);
      }
    }

    // Velocity-driven banking roll/pitch & trailing secondary cloth/tassel lag
    const cYaw = Math.cos(this.curYaw);
    const sYaw = Math.sin(this.curYaw);
    const localFwdVel = -vx * sYaw - vz * cYaw;
    const localRightVel = vx * cYaw - vz * sYaw;
    const horizSpeed = Math.hypot(vx, vz);

    const bankK = step > 0 ? 1 - Math.exp(-step * 10.5) : 1;
    const lagK = step > 0 ? 1 - Math.exp(-step * 7.5) : 1;
    const targetBankPitch = clamp(-localFwdVel * 0.048 + vy * 0.042, -0.34, 0.34);
    const targetBankRoll = clamp(-localRightVel * 0.056 - yawVel * 0.055, -0.42, 0.42);
    this.bankPitch = lerp(this.bankPitch, targetBankPitch, bankK);
    this.bankRoll = lerp(this.bankRoll, targetBankRoll, bankK);
    this.trailLagX = lerp(this.trailLagX, clamp(localFwdVel * 0.068, -0.58, 0.68), lagK);
    this.trailLagZ = lerp(this.trailLagZ, clamp(-localRightVel * 0.068 - yawVel * 0.05, -0.52, 0.52), lagK);
    this.smoothSpeed = lerp(this.smoothSpeed, clamp(horizSpeed, 0, 14), bankK);

    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.set(0, this.curYaw, 0);

    // 1) Cast-surge pulse burst on echoPivot (strictly 0.35s, cleanly 1.0 / 0 at rest)
    if (this.pulseTime > 0) {
      this.pulseTime = Math.max(0, this.pulseTime - step);
    }
    const pulseNorm = this.pulseTime > 0 ? this.pulseTime / PULSE_DURATION : 0;
    const pulseElapsed = pulseNorm > 0 ? 1 - pulseNorm : 0;
    const pulseSurgeEnv = pulseNorm > 0 ? Math.sin(pulseNorm * Math.PI * 0.5) : 0;
    const scaleEnv = pulseNorm > 0 ? easeOutBack(clamp(pulseElapsed / 0.22, 0, 1), 1.35) * pulseSurgeEnv : 0;
    const pulseScale = pulseNorm > 0 ? Math.max(0.92, 1.0 + scaleEnv * 0.36) : 1.0;
    const pulseSpinY = pulseNorm > 0 ? easeOutExpo(pulseElapsed) * Math.PI * 2 : 0;
    this.pulsePivot.scale.setScalar(pulseScale);
    this.pulsePivot.rotation.set(0, pulseSpinY, 0);

    // 2) Articulated 3-phase combat strike envelope:
    //    Anticipation (0%..24%) -> Explosive Snap + Overshoot (24%..56%) -> Weighted Recovery (56%..100%)
    if (this.strikeTime > 0) {
      this.strikeTime = Math.max(0, this.strikeTime - step);
    }
    const strikeActive = this.strikeTime > 0;
    const strikeElapsed = strikeActive
      ? clamp(1 - this.strikeTime / Math.max(1e-4, this.strikeDuration), 0, 1)
      : 0;

    let anticipation = 0;
    let strikeSnap = 0;
    let strikeRecovery = 0;
    let strikeBlend = 0;
    let impactPulse = 0;

    if (strikeActive) {
      const snapCurve = strikeSnapCurve(strikeElapsed, 0.24, 0.56, 0.22);
      impactPulse = snapCurve.impactPulse;
      if (strikeElapsed < 0.24) {
        const w = strikeElapsed / 0.24;
        anticipation = smoothstep(0, 1, w);
        strikeBlend = anticipation;
      } else if (strikeElapsed < 0.56) {
        const s = (strikeElapsed - 0.24) / 0.32;
        anticipation = strikeElapsed < 0.34 ? 1 - smoothstep(0, 1, (strikeElapsed - 0.24) / 0.10) : 0;
        const backOvershoot = easeOutBack(s, 1.65);
        strikeSnap = clamp(lerp(snapCurve.strike, backOvershoot, 0.55), 0, 1.24);
        strikeBlend = 1;
      } else {
        const r = (strikeElapsed - 0.56) / 0.44;
        // Brief hitstop hold at peak extension, then weighted settle back to idle hover poise
        const holdSettle = r < 0.20
          ? lerp(1.0, 0.94, r / 0.20)
          : (1 - smoothstep(0, 1, (r - 0.20) / 0.80)) * 0.94;
        strikeSnap = holdSettle;
        strikeRecovery = Math.sin(clamp(r, 0, 1) * Math.PI);
        strikeBlend = r < 0.20 ? 1 : 1 - smoothstep(0, 1, (r - 0.20) / 0.80);
      }
    }

    const activeStrikeSnap = strikeActive && strikeElapsed >= 0.18 && strikeElapsed <= 0.72;
    const castSnap = strikeSnap;
    const flare = Math.max(pulseSurgeEnv, strikeSnap * 0.85);

    // Velocity-banked attitude + anticipation coil (+Z/+Y) -> forward strike lunge (-Z, pitch forward)
    const breathBob = Math.sin(time * BOB_FREQ * 2.0) * 0.016;
    this.bankPivot.position.set(
      0,
      breathBob + anticipation * 0.056 - castSnap * 0.028 + impactPulse * 0.020,
      anticipation * 0.095 - castSnap * 0.185,
    );
    this.bankPivot.rotation.set(
      this.bankPitch + anticipation * 0.22 - castSnap * 0.36,
      0,
      this.bankRoll + Math.sin(strikeElapsed * Math.PI * 2) * 0.14 * strikeRecovery,
    );

    // Gather dark-core contrast in anticipation, then flare crisply on snap (clamped <= 1.80)
    const glowBoost = 1.0 - anticipation * 0.14 + castSnap * 0.30;
    const speedNorm = clamp(this.smoothSpeed / 10, 0, 1);

    // Per-companion bespoke sculpted animation & combat strike choreography
    if (echoKey === 'wisp_lantern_echo') {
      this.wispSpinPhase += step * (0.68 + castSnap * 2.8);
      this.wispRunePhase -= step * (1.85 + castSnap * 4.5);

      const swayX = Math.sin(time * 2.2) * 0.075 - this.trailLagX * 0.28;
      const swayZ = Math.cos(time * 1.9) * 0.085 + this.trailLagZ * 0.32;
      this.wispCage.rotation.set(swayX, this.wispSpinPhase, swayZ);

      // Hovering ember rune-ring tightens on anticipation, flares wide on explosive snap
      this.wispRuneRing.rotation.set(
        0.16 + Math.sin(time * 2.1) * 0.10 - castSnap * 0.22,
        this.wispRunePhase,
        Math.cos(time * 1.8) * 0.10,
      );
      this.wispRuneRing.scale.setScalar(1.0 - anticipation * 0.16 + castSnap * 0.26);

      // Articulated floating spectral arms wielding twin ember flame-spears
      const armBobL = Math.sin(time * 3.1) * 0.018;
      const armBobR = Math.sin(time * 3.1 + 1.8) * 0.018;
      this.wispArmL.position.set(
        -0.225 - anticipation * 0.068 + castSnap * 0.145,
        -0.008 + armBobL + anticipation * 0.072 - castSnap * 0.056,
        -0.032 + anticipation * 0.105 - castSnap * 0.225,
      );
      this.wispArmL.rotation.set(
        0.10 + anticipation * 0.48 - castSnap * 0.68,
        0.18 - anticipation * 0.42 + castSnap * 0.96,
        -0.14 - anticipation * 0.30 + castSnap * 0.56,
      );
      this.wispSpearL.rotation.set(
        0.08 + Math.sin(time * 2.7) * 0.06 + anticipation * 0.46 - castSnap * 0.72,
        castSnap * 0.34,
        -0.12 + castSnap * 0.44,
      );

      this.wispArmR.position.set(
        0.225 + anticipation * 0.068 - castSnap * 0.145,
        -0.024 + armBobR + anticipation * 0.048 + castSnap * 0.042,
        -0.018 + anticipation * 0.115 - castSnap * 0.235,
      );
      this.wispArmR.rotation.set(
        0.04 + anticipation * 0.38 - castSnap * 0.58,
        -0.22 + anticipation * 0.44 - castSnap * 0.96,
        0.16 + anticipation * 0.30 - castSnap * 0.54,
      );
      this.wispSpearR.rotation.set(
        0.12 + Math.cos(time * 2.5) * 0.06 + anticipation * 0.42 - castSnap * 0.68,
        -castSnap * 0.34,
        0.14 - castSnap * 0.42,
      );

      // Dangling 2-segment gilded tassel chain & flowing crimson-gold spectral cloak
      const whip = castSnap + strikeRecovery * 0.50;
      this.wispTassel1.rotation.set(
        -0.12 - this.trailLagX * 0.62 - whip * 0.26 + Math.sin(time * 3.8 - 0.6) * (0.10 + speedNorm * 0.10),
        0,
        this.trailLagZ * 0.58 + Math.cos(time * 3.3 - 0.5) * 0.10,
      );
      this.wispTassel2.rotation.set(
        -0.08 - this.trailLagX * 0.45 - whip * 0.22 + Math.sin(time * 4.4 - 1.5) * (0.14 + speedNorm * 0.14),
        0,
        this.trailLagZ * 0.42 + Math.cos(time * 3.9 - 1.4) * 0.14,
      );
      this.animateRibbon(this.wispCloak, time, speedNorm, castSnap, -0.18, strikeRecovery);

      const flicker = 0.92 + 0.12 * Math.sin(time * 15.0) + 0.06 * Math.cos(time * 26.0);
      this.wispCore.scale.set(0.94 * flicker, (1.05 + castSnap * 0.24) * flicker, 0.94 * flicker);
      this.wispCore.rotation.y = time * 2.8;
      this.wispHeart.scale.set(0.90 * flicker, (1.06 + castSnap * 0.22) * flicker, 0.90 * flicker);
      this.wispHeart.rotation.y = -time * 4.0;

      const coreK = flicker * glowBoost;
      setEchoHDR(this.wispCoreMat.color, 1.58 * coreK, 0.88 * coreK, 0.20 * coreK);
      setEchoHDR(this.wispHeartMat.color, 1.62 * coreK, 1.10 * coreK, 0.30 * coreK);
      setEchoHDR(this.wispEmberMat.color, 1.64 * glowBoost, 0.76 * glowBoost, 0.18 * glowBoost);
      setEchoHDR(this.wispGlassMat.color, 0.82 * glowBoost, 0.40 * glowBoost, 0.14 * glowBoost);

      for (let i = 0; i < this.wispEmbers.length; i++) {
        const a = time * (2.65 + i * 0.45) + (i * Math.PI * 2) / 3;
        const rad = 0.275 + 0.036 * Math.sin(time * 3.4 + i * 2.0) - anticipation * 0.052 + castSnap * 0.11;
        const mote = this.wispEmbers[i];
        mote.position.set(
          Math.cos(a) * rad,
          Math.sin(time * 4.2 + i * 2.1) * 0.13,
          Math.sin(a) * rad,
        );
        mote.rotation.set(time * 2.8 + i, time * 4.2, Math.sin(a) * 0.45);
        mote.scale.setScalar(0.86 + 0.22 * Math.sin(time * 11.0 + i * 2.3) + castSnap * 0.22);
      }
    } else if (echoKey === 'spore_sprite_echo') {
      this.sporeRunePhase += step * (1.55 + castSnap * 3.8);
      this.sporeBody.rotation.set(
        Math.sin(time * 2.6) * 0.08 + this.trailLagX * 0.14 + anticipation * 0.14 - castSnap * 0.18,
        Math.sin(time * 1.7) * 0.16,
        Math.cos(time * 2.2) * 0.07,
      );

      // Hovering mycelial rune-ring tightens on anticipation, expands wide on strike snap
      this.sporeRuneRing.rotation.set(
        Math.sin(time * 1.9) * 0.14 - castSnap * 0.18,
        this.sporeRunePhase,
        Math.cos(time * 1.7) * 0.12,
      );
      this.sporeRuneRing.scale.setScalar(1.0 - anticipation * 0.16 + castSnap * 0.28);

      // High-frequency fairy flutter with exact mirrored left/right symmetry (`wingL.rot.y + wingR.rot.y === 0`)
      const wingFreq = 18.5 + flare * 13.0 + speedNorm * 4.5;
      const flutter = Math.sin(time * wingFreq);
      const flutterLag = Math.sin(time * wingFreq - 0.85);
      const flapY = 0.34 + flutter * (0.54 + castSnap * 0.18) - anticipation * 0.22;
      const flapZ = 0.14 + flutter * 0.28 + castSnap * 0.14;
      this.sporeWingL.rotation.set(0.08, flapY, -flapZ);
      this.sporeWingR.rotation.set(0.08, -flapY, flapZ);

      const tipFlexY = -0.18 + flutterLag * 0.38;
      this.sporeWingTipL.rotation.set(0, tipFlexY, flutterLag * 0.16);
      this.sporeWingTipR.rotation.set(0, tipFlexY, flutterLag * 0.16);

      // Articulated floating mycelial tendril-arms & spore-scythe scissor-cleave choreography
      const swayS = Math.sin(time * 3.4) * 0.08;
      this.sporeArmL.position.set(
        -0.132 - anticipation * 0.072 + castSnap * 0.086,
        -0.052 + anticipation * 0.058 - castSnap * 0.032,
        -0.026 + anticipation * 0.075 - castSnap * 0.145,
      );
      this.sporeArmL.rotation.set(
        0.12 + swayS + anticipation * 0.56 - castSnap * 0.62,
        0.20 - anticipation * 0.64 + castSnap * 0.94,
        -0.16 - anticipation * 0.38 + castSnap * 0.46,
      );
      this.sporeScytheL.rotation.set(
        -0.08 + anticipation * 0.36 - castSnap * 0.52,
        -0.18 - anticipation * 0.42 + castSnap * 0.86,
        0.10 + castSnap * 0.34,
      );

      this.sporeArmR.position.set(
        0.132 + anticipation * 0.072 - castSnap * 0.086,
        -0.052 + anticipation * 0.058 - castSnap * 0.018,
        -0.026 + anticipation * 0.075 - castSnap * 0.145,
      );
      this.sporeArmR.rotation.set(
        0.12 - swayS + anticipation * 0.56 - castSnap * 0.56,
        -0.20 + anticipation * 0.64 - castSnap * 0.94,
        0.16 + anticipation * 0.38 - castSnap * 0.46,
      );
      this.sporeScytheR.rotation.set(
        -0.08 + anticipation * 0.36 - castSnap * 0.48,
        0.18 + anticipation * 0.42 - castSnap * 0.86,
        -0.10 - castSnap * 0.34,
      );

      // Dual 2-segment trailing spectral veil ribbons
      for (let i = 0; i < this.sporeVeils.length; i++) {
        this.animateRibbon(this.sporeVeils[i], time, speedNorm, castSnap, -0.22, strikeRecovery);
      }

      const bioPulse = (0.94 + 0.10 * Math.sin(time * 5.2)) * glowBoost;
      setEchoHDR(this.sporeEyeMat.color, 0.60 * bioPulse, 1.56 * bioPulse, 1.44 * bioPulse);
      setEchoHDR(this.sporeGillGlowMat.color, 0.36 * bioPulse, 1.42 * bioPulse, 1.30 * bioPulse);
      setEchoHDR(this.sporeWingTealMat.color, 0.30 * bioPulse, 1.48 * bioPulse, 1.36 * bioPulse);
      setEchoHDR(this.sporeWingVioletMat.color, 1.10 * bioPulse, 0.44 * bioPulse, 1.58 * bioPulse);

      for (let i = 0; i < this.sporeMotes.length; i++) {
        const a = time * (1.9 + (i % 2) * 0.55) + (i * Math.PI) / 2;
        const rad = 0.19 + (i % 2) * 0.055 - anticipation * 0.042 + castSnap * 0.095;
        const m = this.sporeMotes[i];
        m.position.set(
          Math.cos(a) * rad,
          -0.13 + Math.sin(time * 3.6 + i * 1.7) * 0.075 + castSnap * 0.06,
          Math.sin(a) * rad,
        );
        m.rotation.set(time * 2.2, time * 3.1 + i, 0);
        m.scale.setScalar(0.84 + 0.22 * Math.sin(time * 6.5 + i * 1.4) + castSnap * 0.16);
      }
    } else if (echoKey === 'storm_owl_echo') {
      const beatFreq = 8.4 + speedNorm * 2.2;
      const wingCycle = Math.sin(time * beatFreq);
      const wingLag = Math.sin(time * beatFreq - 0.92);

      // Subtle raptor heave opposite wing downstroke + predator dive attitude during strike
      this.owlBody.position.y = -wingCycle * 0.036 + anticipation * 0.028 - castSnap * 0.022;
      this.owlBody.rotation.set(
        0.06 + Math.cos(time * beatFreq) * 0.055 + anticipation * 0.18 - castSnap * 0.28,
        Math.sin(time * 1.6) * 0.10,
        0,
      );
      this.owlHead.rotation.set(
        -0.06 - this.bankPitch * 0.35 + Math.sin(time * 2.4) * 0.05 - anticipation * 0.16 + castSnap * 0.22,
        Math.sin(time * 1.8) * 0.18,
        -this.bankRoll * 0.42,
      );
      this.owlTail.rotation.x = 0.12 - this.trailLagX * 0.28 + wingCycle * 0.12 - castSnap * 0.26;
      for (let i = 0; i < this.owlStreamers.length; i++) {
        this.animateRibbon(this.owlStreamers[i], time, speedNorm, castSnap, -0.68, strikeRecovery);
      }

      // Articulated raptor lightning-talon legs: draw up/back on windup, rake forward on strike
      const talonIdleL = 0.22 + wingCycle * 0.12;
      const talonIdleR = 0.22 + Math.sin(time * beatFreq + 0.45) * 0.12;
      this.owlTalonL.position.set(
        -0.062 - castSnap * 0.026,
        -0.102 + anticipation * 0.034 - castSnap * 0.024,
        -0.010 + anticipation * 0.028 - castSnap * 0.088,
      );
      this.owlTalonL.rotation.set(
        talonIdleL + anticipation * 0.56 - castSnap * 1.24,
        -0.08 + castSnap * 0.18,
        -0.06 - castSnap * 0.14,
      );
      this.owlClawL.rotation.set(
        0.18 + anticipation * 0.48 - castSnap * 0.72,
        0,
        -castSnap * 0.12,
      );

      this.owlTalonR.position.set(
        0.062 + castSnap * 0.026,
        -0.102 + anticipation * 0.034 - castSnap * 0.016,
        -0.010 + anticipation * 0.028 - castSnap * 0.096,
      );
      this.owlTalonR.rotation.set(
        talonIdleR + anticipation * 0.56 - castSnap * 1.32,
        0.08 - castSnap * 0.18,
        0.06 + castSnap * 0.14,
      );
      this.owlClawR.rotation.set(
        0.18 + anticipation * 0.48 - castSnap * 0.76,
        0,
        castSnap * 0.12,
      );

      // 2-segment articulated raptor wing beat + thunderous forward-downward wing-buffet strike sweep
      const flapZ = 0.08 + wingCycle * (0.56 + castSnap * 0.24) + anticipation * 0.58 - castSnap * 0.62;
      const sweepY = 0.16 - wingCycle * 0.12 + speedNorm * 0.14 + anticipation * 0.36 - castSnap * 0.68;
      this.owlWingL.rotation.set(0.06 + castSnap * 0.22, sweepY, -flapZ);
      this.owlWingR.rotation.set(0.06 + castSnap * 0.22, -sweepY, flapZ);

      const outerFoldZ = -0.18 + wingLag * (0.48 + castSnap * 0.20) - anticipation * 0.34 + castSnap * 0.44;
      const outerSweepY = -0.10 - wingLag * 0.18 + anticipation * 0.22 - castSnap * 0.36;
      this.owlWingOuterL.rotation.set(0, outerSweepY, outerFoldZ);
      this.owlWingOuterR.rotation.set(0, outerSweepY, outerFoldZ);

      // Crackling lightning rune-crown halo
      this.stormCrownPhase += step * (3.6 + castSnap * 6.8);
      this.stormCrown.rotation.y = this.stormCrownPhase;
      this.stormCrown.rotation.z = Math.sin(time * 5.0) * 0.08;
      this.stormCrown.scale.setScalar(1.0 - anticipation * 0.14 + castSnap * 0.26);

      const crackle = 0.88 + 0.18 * Math.abs(Math.sin(time * 29.0)) + 0.08 * Math.cos(time * 43.0);
      for (let i = 0; i < this.stormSparks.length; i++) {
        const s = this.stormSparks[i];
        const jolt = 0.68 + 0.52 * Math.abs(Math.sin(time * 24.0 + i * 1.9)) + castSnap * 0.36;
        s.scale.set(1, jolt, 1);
      }

      const eyeK = (0.94 + 0.08 * Math.sin(time * 7.0)) * glowBoost;
      const stormK = crackle * glowBoost;
      setEchoHDR(this.owlEyeMat.color, 0.34 * eyeK, 1.48 * eyeK, 1.66 * eyeK);
      setEchoHDR(this.owlFeatherGlowMat.color, 0.36 * stormK, 1.32 * stormK, 1.66 * stormK);
      setEchoHDR(this.owlCrownMat.color, 0.56 * stormK, 1.44 * stormK, 1.70 * stormK);
    } else if (echoKey === 'prism_seraph_echo') {
      this.prismSpinPhase += step * (2.2 + castSnap * 4.4);
      this.astrolabePhase += step * (2.15 + speedNorm * 0.65 + castSnap * 3.0);
      this.prismCore.rotation.set(
        Math.sin(time * 1.8) * 0.18,
        this.prismSpinPhase,
        Math.cos(time * 1.5) * 0.14,
      );
      const corePulse = 0.94 + 0.08 * Math.sin(time * 6.0) - anticipation * 0.10 + castSnap * 0.20;
      this.prismCore.scale.setScalar(corePulse);

      // Twin counter-rotating gilded rune-studded astrolabe rings (A strictly +Y, B strictly -Y)
      this.astrolabeRingA.rotation.set(
        0.55 + Math.sin(time * 1.1) * 0.16,
        this.astrolabePhase,
        this.astrolabePhase * 0.42,
      );
      this.astrolabeRingA.scale.setScalar(1.0 - anticipation * 0.14 + castSnap * 0.20);
      this.astrolabeRingB.rotation.set(
        -0.72 + Math.cos(time * 1.3) * 0.12,
        -this.astrolabePhase * 1.32,
        -this.astrolabePhase * 0.62,
      );
      this.astrolabeRingB.scale.setScalar(1.0 - anticipation * 0.08 + castSnap * 0.16);

      // 4 sculpted obsidian-ribbed stained-glass wings: anticipation tuck -> explosive flare snap
      const fanBeat = Math.sin(time * 4.6) * 0.16;
      for (let i = 0; i < this.seraphWings.length; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const upper = i < 2;
        const w = this.seraphWings[i];
        const spreadY = (upper ? 0.28 : 0.40) + anticipation * 0.28 - castSnap * 0.42 + fanBeat * 0.42;
        const liftZ = (upper ? 0.18 : -0.16)
          + fanBeat * (upper ? 1.0 : -0.8)
          + (castSnap - anticipation * 0.50) * (upper ? 0.44 : -0.32);
        w.rotation.set(castSnap * (upper ? -0.18 : 0.18), side * -spreadY, side * liftZ);
      }

      // Articulated floating prismatic lance-arms: cruciform windup -> converging X-lance thrust & cleave
      const lanceBobL = Math.sin(time * 2.8) * 0.020;
      const lanceBobR = Math.sin(time * 2.8 + Math.PI) * 0.020;
      this.seraphArmL.position.set(
        -0.245 - anticipation * 0.085 + castSnap * 0.165,
        -0.012 + lanceBobL + anticipation * 0.068 - castSnap * 0.044,
        -0.028 + anticipation * 0.115 - castSnap * 0.255,
      );
      this.seraphArmL.rotation.set(
        0.08 + anticipation * 0.42 - castSnap * 0.64,
        0.16 - anticipation * 0.48 + castSnap * 0.92,
        -0.12 - anticipation * 0.34 + castSnap * 0.52,
      );
      this.seraphLanceL.rotation.set(
        0.06 + Math.sin(time * 2.4) * 0.05 + anticipation * 0.44 - castSnap * 0.68,
        castSnap * 0.32,
        -0.10 + castSnap * 0.38,
      );

      this.seraphArmR.position.set(
        0.245 + anticipation * 0.085 - castSnap * 0.165,
        -0.012 + lanceBobR + anticipation * 0.044 + castSnap * 0.046,
        -0.028 + anticipation * 0.115 - castSnap * 0.255,
      );
      this.seraphArmR.rotation.set(
        0.08 + anticipation * 0.36 - castSnap * 0.56,
        -0.16 + anticipation * 0.48 - castSnap * 0.92,
        0.12 + anticipation * 0.34 - castSnap * 0.52,
      );
      this.seraphLanceR.rotation.set(
        0.06 + Math.cos(time * 2.4) * 0.05 + anticipation * 0.40 - castSnap * 0.64,
        -castSnap * 0.32,
        0.10 - castSnap * 0.38,
      );

      for (let i = 0; i < this.seraphRibbons.length; i++) {
        this.animateRibbon(this.seraphRibbons[i], time, speedNorm, castSnap, -0.24, strikeRecovery);
      }

      const prismK = (0.94 + 0.10 * Math.sin(time * 7.2)) * glowBoost;
      setEchoHDR(this.prismCoreMat.color, 1.18 * prismK, 0.84 * prismK, 1.62 * prismK);
      setEchoHDR(this.prismHeartMat.color, 1.42 * prismK, 1.18 * prismK, 1.66 * prismK);
      setEchoHDR(this.prismNodeMat.color, 0.54 * prismK, 1.46 * prismK, 1.66 * prismK);
      setEchoHDR(this.seraphWingMatA.color, 1.34 * prismK, 0.68 * prismK, 1.66 * prismK);
      setEchoHDR(this.seraphWingMatB.color, 0.46 * prismK, 1.38 * prismK, 1.66 * prismK);
    } else {
      // Sundered-Moon Spirit (`cleft_moon_echo`)
      this.moonBody.rotation.set(
        Math.sin(time * 1.4) * 0.12,
        time * 0.85,
        0.28 + Math.cos(time * 1.7) * 0.06,
      );

      // Split gap compresses on anticipation (strictly >= 0.032 > 0.02) and sunders wide on snap
      this.moonRiftPhase += step * (1.8 + castSnap * 4.4);
      const splitGap = Math.max(
        0.032,
        0.046 + Math.sin(time * 3.6) * 0.012 - anticipation * 0.014 + castSnap * 0.056,
      );
      this.moonHalfL.position.x = -splitGap;
      this.moonHalfR.position.x = splitGap;
      this.moonCleftCore.rotation.x = this.moonRiftPhase;
      this.moonCleftCore.scale.set(
        1 - anticipation * 0.14 + castSnap * 0.56,
        1 + Math.sin(time * 7.0) * 0.08 + castSnap * 0.18,
        1 + Math.cos(time * 6.0) * 0.08 + castSnap * 0.18,
      );

      // Rune-studded gilded astrolabe halo precessing around the sundered lunar relic
      this.moonAstrolabe.rotation.set(
        0.92 + Math.sin(time * 1.3) * 0.14,
        -this.moonRiftPhase * 0.85,
        0.38 + this.moonRiftPhase * 0.32,
      );
      this.moonAstrolabe.scale.setScalar(1.0 - anticipation * 0.14 + castSnap * 0.22);

      // Dual 2-segment trailing lunar-veil ribbons
      for (let i = 0; i < this.moonRibbons.length; i++) {
        this.animateRibbon(this.moonRibbons[i], time, speedNorm, castSnap, -0.22, strikeRecovery);
      }

      const riftK = (0.92 + 0.12 * Math.sin(time * 9.5)) * glowBoost;
      setEchoHDR(this.moonRiftMat.color, 1.62 * riftK, 0.26 * riftK, 0.78 * riftK);
      setEchoHDR(this.moonAuraMat.color, 1.66 * riftK, 0.34 * riftK, 0.96 * riftK);
      setEchoHDR(this.swordEdgeMat.color, 1.66 * glowBoost, 0.36 * glowBoost, 0.98 * glowBoost);
      setEchoHDR(this.swordHaloMat.color, 1.64 * glowBoost, 1.02 * glowBoost, 1.48 * glowBoost);

      // 2 razor-sculpted obsidian-steel curved mini-Odachi blades:
      // Idle inclined orbit -> dramatic mirrored Twin-Moon X-Cross-Cleave during strike
      // Strictly preserves `sword0.position.x + sword1.position.x === 0` at every single frame!
      this.swordOrbitPhase += step * (3.25 + castSnap * 8.4 + speedNorm * 1.1);
      const a0 = this.swordOrbitPhase;
      const orbitRad = 0.345 - anticipation * 0.04 + castSnap * 0.08;
      const orbX0 = Math.cos(a0) * orbitRad;
      const orbY0 = Math.sin(a0) * orbitRad * 0.48;
      const orbZ0 = Math.sin(a0) * orbitRad * 0.88;

      // Cross-cleave arc: draw wide & high on anticipation, whip across centerline forward (-Z) on snap
      const cleaveX0 = -0.44 * anticipation + (-0.44 + castSnap * 0.68) * (1 - anticipation * 0.85);
      const cleaveY0 = 0.16 * anticipation + (0.14 - castSnap * 0.30) * (1 - anticipation * 0.75);
      const cleaveY1 = 0.16 * anticipation + (-0.12 + castSnap * 0.28) * (1 - anticipation * 0.75);
      const cleaveZ = 0.14 * anticipation - castSnap * 0.32;

      const x0 = lerp(orbX0, cleaveX0, strikeBlend);
      const y0 = lerp(orbY0, cleaveY0, strikeBlend);
      const z0 = lerp(orbZ0, cleaveZ, strikeBlend);
      const y1 = lerp(orbY0, cleaveY1, strikeBlend);
      const z1 = lerp(-orbZ0, cleaveZ, strikeBlend);

      const sw0 = this.crescentSwords[0];
      const sw1 = this.crescentSwords[1];

      // Exact negated X guarantees `sw0.position.x + sw1.position.x === 0` always
      sw0.position.set(x0, y0, z0);
      sw1.position.set(-x0, y1, z1);

      const orbRx0 = 0.35 + Math.sin(a0) * 0.45 + time * 2.8;
      const orbRy0 = -a0 + Math.PI * 0.5;
      const orbRz0 = 0.48 * 1.15 + Math.cos(a0) * 0.32;

      const a1 = a0 + Math.PI;
      const orbRx1 = 0.35 + Math.sin(a1) * 0.45 + time * 2.8 + Math.PI;
      const orbRy1 = -a1 + Math.PI * 0.5;
      const orbRz1 = -0.48 * 1.15 + Math.cos(a1) * 0.32;

      const clvRx0 = -0.45 + anticipation * 0.85 - castSnap * 1.65;
      const clvRy0 = 0.35 - anticipation * 0.55 + castSnap * 1.45;
      const clvRz0 = -0.78 - anticipation * 0.38 + castSnap * 1.68;

      const clvRx1 = -0.45 + anticipation * 0.85 - castSnap * 1.55;
      const clvRy1 = -0.35 + anticipation * 0.55 - castSnap * 1.45;
      const clvRz1 = 0.78 + anticipation * 0.38 - castSnap * 1.68;

      sw0.rotation.set(
        lerp(orbRx0, clvRx0, strikeBlend),
        lerp(orbRy0, clvRy0, strikeBlend),
        lerp(orbRz0, clvRz0, strikeBlend),
      );
      sw1.rotation.set(
        lerp(orbRx1, clvRx1, strikeBlend),
        lerp(orbRy1, clvRy1, strikeBlend),
        lerp(orbRz1, clvRz1, strikeBlend),
      );
    }

    // Update world matrices before sampling left/right weapon/pinion anchors into live trail ribbons
    this.group.updateMatrixWorld(true);
    const anchors = this.trailAnchors[echoKey];
    this.strikeTrailL.update(step, time, anchors.baseL, anchors.tipL, activeStrikeSnap);
    this.strikeTrailR.update(step, time, anchors.baseR, anchors.tipR, activeStrikeSnap);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._activeEcho = null;
    this.lastTrailEcho = null;
    this.hasPos = false;
    this.pulseTime = 0;
    this.strikeTime = 0;
    this.bankPitch = 0;
    this.bankRoll = 0;
    this.trailLagX = 0;
    this.trailLagZ = 0;
    this.smoothSpeed = 0;
    this.group.visible = false;
    this.scene.remove(this.group);
    this.strikeTrailL.dispose(this.scene);
    this.strikeTrailR.dispose(this.scene);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
