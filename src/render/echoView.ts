// Sculpted 3D Floating Echo Companions rendered as dark-fantasy relics & spirits
// hovering smoothly beside the player's shoulder with velocity-banked spring-damped follow physics:
// 1. `wisp_lantern_echo` — Hearth-Wisp Echo (filigreed gothic hexagonal gilded lantern spire, ember-flame core, 3 spark crystals & dangling tassel chain)
// 2. `spore_sprite_echo` — Hollow Spore-Sprite (sculpted bioluminescent mushroom-cap spirit with curved gill ribs, articulated translucent crystal wings & spore motes)
// 3. `storm_owl_echo`    — Tempest Owl Echo (sculpted sapphire-ivory storm-owl with curved brow-horns, blazing cyan eyes, 2-segment articulated raptor wings & lightning crown)
// 4. `prism_seraph_echo` — Prism Seraph Echo (faceted prismatic diamond core, twin counter-rotating gilded astrolabe rings & 4 sweeping stained-glass crystal wings)
// 5. `cleft_moon_echo`   — Sundered-Moon Echo (split 3D silver-obsidian crescent moon halves, molten crimson-violet rift core, mini astrolabe ring & 2 curved mini-Odachi blades)
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise';
import {
  type RGB,
  angleDiff,
  bakeSculptedGeo,
  buildClothSegmentGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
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
const FOLLOW_SPEED = 8;
const SHOULDER_OFFSET_X = -0.92;
const SHOULDER_OFFSET_Z = 0.28;
const HOVER_HEIGHT = 1.65;
const BOB_AMP = 0.14;
const BOB_FREQ = 2.8;
const TELEPORT_SNAP_SQ = 100 * 100;

function isEchoKey(key: string | null): key is EchoKey {
  return (
    key === 'wisp_lantern_echo'
    || key === 'spore_sprite_echo'
    || key === 'storm_owl_echo'
    || key === 'prism_seraph_echo'
    || key === 'cleft_moon_echo'
  );
}

/**
 * Builds a faceted tapered crystal / stained-glass pinion blade extending along +X from origin.
 * Zero BoxGeometry: sculpted diamond cross-section tapering to a sharp swept tip.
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
      cx + w * 0.62, y, 0, // cutting edge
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
    positions.push(innerX, y, 0.002, outerX, y, 0, innerX, y, -0.002);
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
 * Builds a sculpted faceted gothic flame / ember teardrop volume with twisted spire tip.
 */
function buildFlameCoreGeo(radius: number, height: number): THREE.BufferGeometry {
  const rings = [
    { y: -height * 0.42, rx: radius * 0.14, rz: radius * 0.14 },
    { y: -height * 0.22, rx: radius * 0.78, rz: radius * 0.78, sideFlare: 0.12 },
    { y: 0.0, rx: radius * 1.0, rz: radius * 0.96, frontCrest: radius * 0.16, backCrest: radius * 0.12 },
    { y: height * 0.26, rx: radius * 0.62, rz: radius * 0.60, xOff: radius * 0.06 },
    { y: height * 0.56, rx: radius * 0.16, rz: radius * 0.16, xOff: -radius * 0.04 },
  ];
  const geo = buildLoftedArmorGeo(rings, 6, [1, 1, 1], [1, 1, 1], { capTop: true, capBottom: true });
  geo.deleteAttribute('color');
  return geo;
}

export class EchoView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Velocity-driven banking & attack-recoil pivot -> pulsePivot ('echoPivot') -> 5 companion groups
  private readonly bankPivot = new THREE.Group();
  private readonly pulsePivot = new THREE.Group();

  // 5 distinct pre-allocated companion sub-groups (all face local -Z forward)
  private readonly wispGroup = new THREE.Group();
  private readonly sporeGroup = new THREE.Group();
  private readonly owlGroup = new THREE.Group();
  private readonly seraphGroup = new THREE.Group();
  private readonly moonGroup = new THREE.Group();

  // 1. Hearth-Wisp Echo (`wisp_lantern_echo`)
  private readonly wispCage = new THREE.Group();
  private readonly wispCore: THREE.Mesh;
  private readonly wispHeart: THREE.Mesh;
  private readonly wispTassel1 = new THREE.Group();
  private readonly wispTassel2 = new THREE.Group();
  private readonly wispEmbers: THREE.Mesh[] = [];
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
  private readonly sporeVeil = new THREE.Group();
  private readonly sporeMotes: THREE.Mesh[] = [];
  private readonly sporeEyeMat: THREE.MeshBasicMaterial;
  private readonly sporeGillGlowMat: THREE.MeshBasicMaterial;
  private readonly sporeWingTealMat: THREE.MeshBasicMaterial;
  private readonly sporeWingVioletMat: THREE.MeshBasicMaterial;

  // 3. Tempest Owl Echo (`storm_owl_echo`)
  private readonly owlBody = new THREE.Group();
  private readonly owlHead = new THREE.Group();
  private readonly owlWingL = new THREE.Group();
  private readonly owlWingR = new THREE.Group();
  private readonly owlWingOuterL = new THREE.Group();
  private readonly owlWingOuterR = new THREE.Group();
  private readonly owlTail = new THREE.Group();
  private readonly stormCrown = new THREE.Group();
  private readonly stormSparks: THREE.Mesh[] = [];
  private readonly owlEyeMat: THREE.MeshBasicMaterial;
  private readonly owlFeatherGlowMat: THREE.MeshBasicMaterial;
  private readonly owlCrownMat: THREE.MeshBasicMaterial;

  // 4. Prism Seraph Echo (`prism_seraph_echo`)
  private readonly prismCore = new THREE.Group();
  private readonly astrolabeRingA = new THREE.Group();
  private readonly astrolabeRingB = new THREE.Group();
  private readonly seraphWings: THREE.Group[] = [];
  private readonly seraphRibbons: THREE.Group[] = [];
  private readonly prismCoreMat: THREE.MeshBasicMaterial;
  private readonly prismHeartMat: THREE.MeshBasicMaterial;
  private readonly prismNodeMat: THREE.MeshBasicMaterial;
  private readonly seraphWingMatA: THREE.MeshBasicMaterial;
  private readonly seraphWingMatB: THREE.MeshBasicMaterial;

  // 5. Sundered-Moon Echo (`cleft_moon_echo`)
  private readonly moonBody = new THREE.Group();
  private readonly moonHalfL = new THREE.Group();
  private readonly moonHalfR = new THREE.Group();
  private readonly moonCleftCore = new THREE.Group();
  private readonly moonAstrolabe = new THREE.Group();
  private readonly crescentSwords: THREE.Group[] = [];
  private readonly moonRiftMat: THREE.MeshBasicMaterial;
  private readonly moonAuraMat: THREE.MeshBasicMaterial;
  private readonly swordEdgeMat: THREE.MeshBasicMaterial;
  private readonly swordHaloMat: THREE.MeshBasicMaterial;

  // Spring-follow, velocity-banking & pulse recoil state
  private _activeEcho: EchoKey | null = null;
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
  private wispSpinPhase = 0;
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

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // =========================================================================
    // 1. HEARTH-WISP ECHO (`wisp_lantern_echo`)
    // Filigreed gothic hexagonal gilded lantern spire, curved gothic arches,
    // faceted floating amber ember-flame core, 3 orbiting spark crystals,
    // and dangling articulated tassel chain.
    // =========================================================================
    this.wispGroup.name = 'wisp_lantern_echo';
    this.wispGroup.visible = false;

    const GILDED_GOLD: RGB = [0.90, 0.70, 0.26];
    const ANTIQUE_BRONZE: RGB = [0.34, 0.22, 0.13];
    const OBSIDIAN_IRON: RGB = [0.16, 0.13, 0.16];
    const WARM_RIM: RGB = [0.68, 0.42, 0.14];
    const TASSEL_CRIMSON: RGB = [0.46, 0.11, 0.12];

    this.wispCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.wispCoreMat.color, 1.85, 1.12, 0.30);

    this.wispHeartMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    setClampedRGB(this.wispHeartMat.color, 2.05, 1.55, 0.58);

    this.wispEmberMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    setClampedRGB(this.wispEmberMat.color, 1.95, 0.92, 0.24);

    this.wispGlassMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.wispGlassMat.color, 1.55, 0.88, 0.26);

    // Sculpted hexagonal gothic spire roof (7 lofted rings, 6 sides)
    const lanternSpireRoofGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.115, rx: 0.148, rz: 0.148, sideFlare: 0.08 },
      { y: 0.142, rx: 0.162, rz: 0.162, sideFlare: 0.12 },
      { y: 0.165, rx: 0.132, rz: 0.132 },
      { y: 0.205, rx: 0.092, rz: 0.092 },
      { y: 0.248, rx: 0.048, rz: 0.048 },
      { y: 0.292, rx: 0.022, rz: 0.022 },
      { y: 0.335, rx: 0.006, rz: 0.006 },
    ], 6, GILDED_GOLD, WARM_RIM, { metallicSpec: 0.36 }));

    // Sculpted hexagonal cornice collar band
    const lanternCollarGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.092, rx: 0.124, rz: 0.124 },
      { y: 0.106, rx: 0.144, rz: 0.144, sideFlare: 0.10 },
      { y: 0.120, rx: 0.130, rz: 0.130 },
    ], 6, ANTIQUE_BRONZE, WARM_RIM, { metallicSpec: 0.30 }));

    // Sculpted hexagonal base plinth & tapered drop cup
    const lanternBaseGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.235, rx: 0.010, rz: 0.010 },
      { y: -0.200, rx: 0.046, rz: 0.046 },
      { y: -0.170, rx: 0.092, rz: 0.092 },
      { y: -0.142, rx: 0.148, rz: 0.148, sideFlare: 0.10 },
      { y: -0.118, rx: 0.132, rz: 0.132 },
      { y: -0.105, rx: 0.116, rz: 0.116 },
    ], 6, ANTIQUE_BRONZE, WARM_RIM, { metallicSpec: 0.32 }));

    const lanternBailGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.056, 0.012, 6, 16),
      GILDED_GOLD,
      WARM_RIM,
      { metallicSpec: 0.35 },
    ));

    // Faceted hexagonal amber glass chamber
    const lanternGlassGeo = trackGeo(new THREE.CylinderGeometry(0.112, 0.096, 0.215, 6, 1, true));

    // 6 curved gothic corner arch ribs & filigree crown gables
    const gothicRibGeo = trackGeo(buildCurvedHornGeo(
      0.245, 0.016, 0.0, 0.0, 0.042, 7, 5, GILDED_GOLD, WARM_RIM,
    ));
    const gothicCrestGeo = trackGeo(buildCurvedPlateGeo(
      0.088, 0.068, 0.024, 0.012, OBSIDIAN_IRON, WARM_RIM,
      { taperBot: 0.55, flareOut: 0.18, notchBot: 0.025 },
    ));

    const spireRoof = new THREE.Mesh(lanternSpireRoofGeo, shadedMat);
    const collar = new THREE.Mesh(lanternCollarGeo, shadedMat);
    const basePlinth = new THREE.Mesh(lanternBaseGeo, shadedMat);
    const bailRing = new THREE.Mesh(lanternBailGeo, shadedMat);
    bailRing.position.set(0, 0.362, 0);
    const glassChamber = new THREE.Mesh(lanternGlassGeo, this.wispGlassMat);
    glassChamber.position.set(0, -0.005, 0);

    this.wispCage.add(spireRoof, collar, basePlinth, bailRing, glassChamber);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const ribHolder = new THREE.Group();
      ribHolder.rotation.y = a;

      const rib = new THREE.Mesh(gothicRibGeo, shadedMat);
      rib.position.set(0, -0.13, 0.112);
      ribHolder.add(rib);

      // Ornate filigree cusp plate perched on each hexagonal face
      const crest = new THREE.Mesh(gothicCrestGeo, shadedMat);
      crest.position.set(0, 0.135, 0.125);
      crest.rotation.y = Math.PI / 6;
      ribHolder.add(crest);

      this.wispCage.add(ribHolder);
    }

    // Faceted floating amber ember-flame core (`wispCore` + inner `wispHeart`)
    const wispCoreGeo = trackGeo(buildFlameCoreGeo(0.072, 0.19));
    const wispHeartGeo = trackGeo(buildFlameCoreGeo(0.044, 0.125));
    this.wispCore = new THREE.Mesh(wispCoreGeo, this.wispCoreMat);
    this.wispCore.name = 'wispCore';
    this.wispHeart = new THREE.Mesh(wispHeartGeo, this.wispHeartMat);
    this.wispCage.add(this.wispCore, this.wispHeart);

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
    const tasselClothGeo = trackGeo(buildClothSegmentGeo(
      0.044, 0.078, 0.145, TASSEL_CRIMSON, GILDED_GOLD,
      { tattered: true, pleatDepth: 0.014, hemGlow: true },
    ));

    this.wispTassel1.name = 'wispTassel1';
    this.wispTassel1.position.set(0, -0.238, 0);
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
    tCloth.position.set(0, -0.028, 0.022);
    this.wispTassel2.add(tCap, tCloth);
    this.wispTassel1.add(this.wispTassel2);
    this.wispCage.add(this.wispTassel1);

    this.wispGroup.add(this.wispCage);

    // 3 orbiting faceted spark crystals (`emberMote0..2`)
    const emberGeo = trackGeo(buildFlameCoreGeo(0.026, 0.074));
    for (let i = 0; i < 3; i++) {
      const mote = new THREE.Mesh(emberGeo, this.wispEmberMat);
      mote.name = `emberMote${i}`;
      this.wispEmbers.push(mote);
      this.wispGroup.add(mote);
    }

    // =========================================================================
    // 2. HOLLOW SPORE-SPRITE (`spore_sprite_echo`)
    // Sculpted bioluminescent mushroom-cap spirit with curved gill ribs,
    // delicate tapered body, articulated fluttering translucent crystal wings,
    // and orbiting spore motes.
    // =========================================================================
    this.sporeGroup.name = 'spore_sprite_echo';
    this.sporeGroup.visible = false;

    const SPORE_TEAL: RGB = [0.09, 0.54, 0.50];
    const SPORE_VIOLET: RGB = [0.36, 0.18, 0.62];
    const SPORE_STEM: RGB = [0.78, 0.80, 0.88];
    const SPORE_RIM: RGB = [0.24, 0.72, 0.66];
    const SPORE_CLOTH: RGB = [0.14, 0.34, 0.42];

    this.sporeEyeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.sporeEyeMat.color, 0.95, 1.95, 1.65);

    this.sporeGillGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sporeGillGlowMat.color, 0.55, 1.75, 1.50);

    this.sporeWingTealMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.74,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sporeWingTealMat.color, 0.48, 1.82, 1.60);

    this.sporeWingVioletMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sporeWingVioletMat.color, 1.38, 0.62, 1.96);

    // Sculpted organic undulating mushroom cap (8 lofted rings, 10 sides)
    const sporeCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.055, rx: 0.235, rz: 0.228, sideFlare: 0.10 },
      { y: 0.088, rx: 0.272, rz: 0.264, sideFlare: 0.14, frontCrest: 0.022 },
      { y: 0.132, rx: 0.238, rz: 0.230, sideFlare: 0.08 },
      { y: 0.176, rx: 0.175, rz: 0.168 },
      { y: 0.214, rx: 0.112, rz: 0.108, zOff: 0.010 },
      { y: 0.244, rx: 0.056, rz: 0.054, zOff: 0.018 },
      { y: 0.268, rx: 0.016, rz: 0.016, zOff: 0.026 },
    ], 10, SPORE_TEAL, SPORE_RIM, { aoStrength: 0.28, metallicSpec: 0.24 }));

    // Sculpted violet crown mantle hugging upper cap dome
    const sporeCrownCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.140, rx: 0.222, rz: 0.216, sideFlare: 0.06 },
      { y: 0.184, rx: 0.164, rz: 0.158 },
      { y: 0.220, rx: 0.098, rz: 0.094, zOff: 0.012 },
      { y: 0.252, rx: 0.032, rz: 0.030, zOff: 0.022 },
    ], 8, SPORE_VIOLET, SPORE_RIM, { aoStrength: 0.24, metallicSpec: 0.26 }));

    // Delicate tapered sprite body & root-tail (7 rings, 8 sides)
    const sporeStemGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.195, rx: 0.018, rz: 0.020, zOff: 0.028 },
      { y: -0.148, rx: 0.048, rz: 0.052, zOff: 0.016 },
      { y: -0.095, rx: 0.082, rz: 0.078, frontCrest: 0.014 },
      { y: -0.038, rx: 0.090, rz: 0.086, frontCrest: 0.016 },
      { y: 0.015, rx: 0.072, rz: 0.070 },
      { y: 0.062, rx: 0.056, rz: 0.054 },
      { y: 0.095, rx: 0.078, rz: 0.076 },
    ], 8, SPORE_STEM, SPORE_RIM, { aoStrength: 0.26, metallicSpec: 0.18 }));

    // Curved shoulder calyx petals
    const sporeCollarGeo = trackGeo(buildCurvedPlateGeo(
      0.14, 0.068, 0.036, 0.014, SPORE_VIOLET, SPORE_RIM,
      { taperBot: 0.62, flareOut: 0.26, notchBot: 0.02 },
    ));

    // Curved bioluminescent radial gill ribs tucked under cap
    const gillRibGeo = trackGeo(buildCurvedHornGeo(
      0.145, 0.016, 0.0, -0.042, 0.072, 6, 4, SPORE_VIOLET, SPORE_RIM,
    ));

    // Sculpted teardrop eyes & bioluminescent cap nodules (Octahedron / Icosahedron — zero boxes)
    const sporeEyeGeo = trackGeo(new THREE.OctahedronGeometry(0.026, 0));
    const sporeSpotGeo = trackGeo(new THREE.IcosahedronGeometry(0.024, 0));

    const capMain = new THREE.Mesh(sporeCapGeo, shadedMat);
    const capCrown = new THREE.Mesh(sporeCrownCapGeo, shadedMat);
    const stemMesh = new THREE.Mesh(sporeStemGeo, shadedMat);

    const collarFront = new THREE.Mesh(sporeCollarGeo, shadedMat);
    collarFront.position.set(0, 0.032, -0.055);
    collarFront.rotation.y = Math.PI;
    const collarBack = new THREE.Mesh(sporeCollarGeo, shadedMat);
    collarBack.position.set(0, 0.032, 0.055);

    const spEyeL = new THREE.Mesh(sporeEyeGeo, this.sporeEyeMat);
    spEyeL.position.set(-0.040, -0.022, -0.088);
    spEyeL.scale.set(0.72, 1.25, 0.62);
    const spEyeR = new THREE.Mesh(sporeEyeGeo, this.sporeEyeMat);
    spEyeR.position.set(0.040, -0.022, -0.088);
    spEyeR.scale.set(0.72, 1.25, 0.62);

    this.sporeBody.add(capMain, capCrown, stemMesh, collarFront, collarBack, spEyeL, spEyeR);

    // 8 curved gill ribs radiating beneath the mushroom cap
    for (let g = 0; g < 8; g++) {
      const a = (g / 8) * Math.PI * 2;
      const gillHolder = new THREE.Group();
      gillHolder.rotation.y = a;
      const gillMesh = new THREE.Mesh(gillRibGeo, g % 2 === 0 ? shadedMat : this.sporeGillGlowMat);
      gillMesh.position.set(0, 0.068, 0.055);
      gillMesh.rotation.x = 1.22;
      gillHolder.add(gillMesh);
      this.sporeBody.add(gillHolder);
    }

    // 6 glowing bioluminescent cap nodules
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + 0.35;
      const ringR = s % 2 === 0 ? 0.195 : 0.135;
      const ringY = s % 2 === 0 ? 0.138 : 0.195;
      const spot = new THREE.Mesh(sporeSpotGeo, s % 2 === 0 ? this.sporeWingTealMat : this.sporeWingVioletMat);
      spot.position.set(Math.cos(a) * ringR, ringY, Math.sin(a) * ringR);
      spot.scale.set(1.15, 0.55, 1.15);
      this.sporeBody.add(spot);
    }

    // Trailing gossamer spore-veil cloth tail
    const sporeVeilGeo = trackGeo(buildClothSegmentGeo(
      0.085, 0.135, 0.185, SPORE_CLOTH, SPORE_RIM,
      { tattered: true, pleatDepth: 0.018, hemGlow: true },
    ));
    this.sporeVeil.name = 'sporeVeil';
    this.sporeVeil.position.set(0, -0.03, 0.072);
    const veilMesh = new THREE.Mesh(sporeVeilGeo, shadedMat);
    this.sporeVeil.add(veilMesh);
    this.sporeBody.add(this.sporeVeil);

    // Articulated fluttering translucent crystal wings (`wingL`, `wingR`) + outer articulated tip
    const sporeForeWingGeo = trackGeo(buildCrystalPinionGeo(0.24, 0.115, 0.020, 0.068, 0.024));
    const sporeHindWingGeo = trackGeo(buildCrystalPinionGeo(0.17, 0.082, 0.016, -0.048, 0.018));
    const sporeTipWingGeo = trackGeo(buildCrystalPinionGeo(0.115, 0.054, 0.014, 0.032, 0.014));
    const sporeVeinGeo = trackGeo(buildCurvedHornGeo(
      0.21, 0.010, 0.055, 0.0, 0.022, 6, 4, SPORE_STEM, SPORE_RIM,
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

      const vein = new THREE.Mesh(sporeVeinGeo, shadedMat);
      vein.position.set(0, 0.025, 0.010);
      vein.rotation.z = -1.24;

      tipGroup.position.set(0.195, 0.072, 0.028);
      const tipBlade = new THREE.Mesh(sporeTipWingGeo, this.sporeWingTealMat);
      tipGroup.add(tipBlade);

      mirrorWrap.add(fore, hind, vein, tipGroup);
      wing.add(mirrorWrap);
      this.sporeBody.add(wing);
    };
    buildSporeWing(this.sporeWingL, this.sporeWingTipL, 'wingL', -1);
    buildSporeWing(this.sporeWingR, this.sporeWingTipR, 'wingR', 1);

    // 4 gentle orbiting bioluminescent spore motes
    const sporeMoteGeo = trackGeo(new THREE.OctahedronGeometry(0.024, 0));
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(sporeMoteGeo, i % 2 === 0 ? this.sporeWingTealMat : this.sporeWingVioletMat);
      this.sporeMotes.push(m);
      this.sporeGroup.add(m);
    }

    this.sporeGroup.add(this.sporeBody);

    // =========================================================================
    // 3. TEMPEST OWL ECHO (`storm_owl_echo`)
    // Sculpted sapphire-ivory storm-owl construct with angled brow-horns
    // (`buildCurvedHornGeo`), blazing cyan eyes, 2-segment articulated flapping
    // raptor wings, and crackling lightning crown halo.
    // =========================================================================
    this.owlGroup.name = 'storm_owl_echo';
    this.owlGroup.visible = false;

    const OWL_SAPPHIRE: RGB = [0.11, 0.30, 0.66];
    const OWL_DEEP: RGB = [0.07, 0.16, 0.38];
    const OWL_IVORY: RGB = [0.88, 0.89, 0.84];
    const OWL_GOLD: RGB = [0.92, 0.74, 0.28];
    const OWL_RIM: RGB = [0.24, 0.68, 0.94];

    // Blazing cyan eyes & storm accents (clamped <= 2.2)
    this.owlEyeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.owlEyeMat.color, 0.42, 1.92, 2.15);

    this.owlFeatherGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.owlFeatherGlowMat.color, 0.48, 1.56, 2.12);

    this.owlCrownMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    setClampedRGB(this.owlCrownMat.color, 0.75, 1.78, 2.18);

    // Sculpted raptor torso (7 rings, 8 sides — proud armored chest, tapered tail root)
    const owlTorsoGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.155, rx: 0.048, rz: 0.058, zOff: 0.036 },
      { y: -0.100, rx: 0.086, rz: 0.088, zOff: 0.020 },
      { y: -0.035, rx: 0.116, rz: 0.106, frontCrest: 0.026, sideFlare: 0.08 },
      { y: 0.030, rx: 0.122, rz: 0.110, frontCrest: 0.028, sideFlare: 0.10 },
      { y: 0.082, rx: 0.098, rz: 0.094 },
      { y: 0.112, rx: 0.072, rz: 0.070 },
    ], 8, OWL_SAPPHIRE, OWL_RIM, { aoStrength: 0.26, metallicSpec: 0.28 }));

    // Layered sculpted ivory breastplate feathers
    const owlChestPlateGeo = trackGeo(buildCurvedPlateGeo(
      0.165, 0.185, 0.045, 0.018, OWL_IVORY, OWL_RIM,
      { taperBot: 0.56, flareOut: 0.10, notchBot: 0.028 },
    ));

    // Sculpted owl cranium (6 rings, 8 sides)
    const owlHeadGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.055, rx: 0.074, rz: 0.072 },
      { y: -0.018, rx: 0.108, rz: 0.102, sideFlare: 0.08 },
      { y: 0.026, rx: 0.112, rz: 0.106, sideFlare: 0.10 },
      { y: 0.068, rx: 0.094, rz: 0.090 },
      { y: 0.094, rx: 0.056, rz: 0.054 },
    ], 8, OWL_SAPPHIRE, OWL_RIM, { aoStrength: 0.22, metallicSpec: 0.28 }));

    // Sculpted curved ivory facial disc mask
    const owlFacePlateGeo = trackGeo(buildCurvedPlateGeo(
      0.168, 0.102, 0.034, 0.014, OWL_IVORY, OWL_RIM,
      { taperBot: 0.72, flareOut: 0.12, notchBot: 0.020 },
    ));

    // Angled sweeping brow-horns (`buildCurvedHornGeo`)
    const owlBrowHornGeo = trackGeo(buildCurvedHornGeo(
      0.135, 0.024, 0.058, 0.018, 0.052, 7, 5, OWL_DEEP, OWL_RIM,
    ));
    const owlBrowGoldTrimGeo = trackGeo(buildCurvedHornGeo(
      0.098, 0.013, 0.042, 0.012, 0.036, 6, 4, OWL_GOLD, OWL_RIM,
    ));

    // Hooked gilded raptor beak (`buildCurvedHornGeo`)
    const owlBeakGeo = trackGeo(buildCurvedHornGeo(
      0.078, 0.024, 0.0, -0.038, -0.026, 6, 4, OWL_GOLD, OWL_RIM,
    ));

    // Faceted blazing cyan raptor eyes & curled talons
    const owlEyeGeo = trackGeo(new THREE.OctahedronGeometry(0.027, 0));
    const owlTalonGeo = trackGeo(buildCurvedHornGeo(
      0.062, 0.014, 0.0, -0.026, -0.034, 5, 4, OWL_GOLD, OWL_RIM,
    ));
    const owlTailFeatherGeo = trackGeo(buildCurvedPlateGeo(
      0.074, 0.175, 0.022, 0.012, OWL_DEEP, OWL_RIM,
      { taperBot: 0.42, flareOut: 0.08, notchBot: 0.026 },
    ));

    const oTorso = new THREE.Mesh(owlTorsoGeo, shadedMat);
    oTorso.rotation.x = 0.16;

    const oChest = new THREE.Mesh(owlChestPlateGeo, shadedMat);
    oChest.position.set(0, 0.072, -0.088);
    oChest.rotation.set(0.14, Math.PI, 0);

    // Articulated owl head group
    this.owlHead.name = 'owlHead';
    this.owlHead.position.set(0, 0.148, -0.022);

    const oCranium = new THREE.Mesh(owlHeadGeo, shadedMat);
    const oFace = new THREE.Mesh(owlFacePlateGeo, shadedMat);
    oFace.position.set(0, 0.066, -0.084);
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
    oBeak.position.set(0, 0.010, -0.098);
    oBeak.rotation.x = -Math.PI * 0.56;

    const oEyeL = new THREE.Mesh(owlEyeGeo, this.owlEyeMat);
    oEyeL.position.set(-0.048, 0.032, -0.108);
    oEyeL.scale.set(1.18, 0.84, 0.65);
    oEyeL.rotation.z = -0.24;

    const oEyeR = new THREE.Mesh(owlEyeGeo, this.owlEyeMat);
    oEyeR.position.set(0.048, 0.032, -0.108);
    oEyeR.scale.set(1.18, 0.84, 0.65);
    oEyeR.rotation.z = 0.24;

    this.owlHead.add(oCranium, oFace, oHornL, oHornR, oHornTrimL, oHornTrimR, oBeak, oEyeL, oEyeR);

    // Sculpted 3-feather fan tail (tilted backward along +Z)
    this.owlTail.name = 'owlTail';
    this.owlTail.position.set(0, -0.115, 0.088);
    for (let i = -1; i <= 1; i++) {
      const tf = new THREE.Mesh(owlTailFeatherGeo, shadedMat);
      tf.position.set(i * 0.036, 0, Math.abs(i) * -0.008);
      tf.rotation.set(-1.12, i * 0.24, -i * 0.16);
      this.owlTail.add(tf);
    }

    // Curled gilded raptor talons
    for (const sx of [-1, 1] as const) {
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(owlTalonGeo, shadedMat);
        claw.position.set(sx * 0.056 + c * 0.016, -0.132, -0.015);
        claw.rotation.set(-2.35, c * 0.28, 0);
        this.owlBody.add(claw);
      }
    }

    this.owlBody.add(oTorso, oChest, this.owlHead, this.owlTail);

    // 2-segment articulated flapping raptor wings (`wingL` -> `owlWingOuterL`, `wingR` -> `owlWingOuterR`)
    const owlShoulderCovertGeo = trackGeo(buildCurvedPlateGeo(
      0.165, 0.125, 0.032, 0.016, OWL_SAPPHIRE, OWL_RIM,
      { taperBot: 0.76, flareOut: 0.14, notchBot: 0.022 },
    ));
    const owlIvoryCovertGeo = trackGeo(buildCurvedPlateGeo(
      0.135, 0.082, 0.026, 0.014, OWL_IVORY, OWL_RIM,
      { taperBot: 0.68, flareOut: 0.10, notchBot: 0.018 },
    ));
    const owlLeadingSparGeo = trackGeo(buildCurvedHornGeo(
      0.185, 0.018, -0.026, 0.0, 0.038, 6, 5, OWL_GOLD, OWL_RIM,
    ));
    const owlPrimaryShadedGeo = trackGeo(bakeSculptedGeo(
      buildCrystalPinionGeo(0.215, 0.064, 0.016, 0.016, 0.034),
      OWL_SAPPHIRE,
      OWL_RIM,
      { aoStrength: 0.22, metallicSpec: 0.30 },
    ));
    const owlPrimaryGlowGeo = trackGeo(buildCrystalPinionGeo(0.235, 0.044, 0.012, 0.012, 0.042));

    const buildOwlWing = (
      innerWing: THREE.Group,
      outerWing: THREE.Group,
      name: string,
      side: -1 | 1,
    ): void => {
      innerWing.name = name;
      innerWing.position.set(side * 0.105, 0.042, 0.012);

      const mirrorWrap = new THREE.Group();
      mirrorWrap.scale.x = side;

      // Inner wing: curved shoulder covert + ivory plumage + gilded leading spar
      const innerCovert = new THREE.Mesh(owlShoulderCovertGeo, shadedMat);
      innerCovert.position.set(0.085, 0.008, -0.022);
      innerCovert.rotation.set(-Math.PI * 0.46, 0, -0.14);

      const ivoryBand = new THREE.Mesh(owlIvoryCovertGeo, shadedMat);
      ivoryBand.position.set(0.072, 0.022, -0.036);
      ivoryBand.rotation.set(-Math.PI * 0.42, 0, -0.10);

      const spar = new THREE.Mesh(owlLeadingSparGeo, shadedMat);
      spar.position.set(0, 0.015, -0.038);
      spar.rotation.set(0.18, 0.12, -Math.PI * 0.48);

      // Articulated outer wing wrist joint with fanned primary pinions & storm-lit tips
      outerWing.name = `${name}Outer`;
      outerWing.position.set(0.155, 0.004, 0.005);

      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(owlPrimaryShadedGeo, shadedMat);
        feather.position.set(0.0, -f * 0.006, 0.018 + f * 0.036);
        feather.rotation.set(0.06, -0.12 - f * 0.20, 0.08 - f * 0.08);
        feather.scale.set(1 - f * 0.14, 1, 1);
        outerWing.add(feather);
      }
      const stormTip = new THREE.Mesh(owlPrimaryGlowGeo, this.owlFeatherGlowMat);
      stormTip.position.set(0.025, 0.004, 0.048);
      stormTip.rotation.set(0.06, -0.22, 0.04);
      outerWing.add(stormTip);

      mirrorWrap.add(innerCovert, ivoryBand, spar, outerWing);
      innerWing.add(mirrorWrap);
      this.owlBody.add(innerWing);
    };
    buildOwlWing(this.owlWingL, this.owlWingOuterL, 'wingL', -1);
    buildOwlWing(this.owlWingR, this.owlWingOuterR, 'wingR', 1);

    // Crackling lightning crown halo above horned brow
    this.stormCrown.name = 'stormCrown';
    this.stormCrown.position.set(0, 0.305, -0.015);
    const crownRingGeo = trackGeo(new THREE.TorusGeometry(0.118, 0.012, 6, 20));
    const crownRing = new THREE.Mesh(crownRingGeo, this.owlCrownMat);
    crownRing.rotation.x = Math.PI * 0.5;
    this.stormCrown.add(crownRing);

    const sparkBoltGeo = trackGeo(buildCurvedHornGeo(
      0.082, 0.014, 0.028, 0.0, -0.018, 5, 4, [1, 1, 1], [1, 1, 1],
    ));
    sparkBoltGeo.deleteAttribute('color');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spark = new THREE.Mesh(sparkBoltGeo, i % 2 === 0 ? this.owlCrownMat : this.owlEyeMat);
      spark.position.set(Math.cos(a) * 0.122, -0.012, Math.sin(a) * 0.122);
      spark.rotation.set(0.28, -a, 0.36);
      this.stormSparks.push(spark);
      this.stormCrown.add(spark);
    }
    this.owlBody.add(this.stormCrown);
    this.owlGroup.add(this.owlBody);

    // =========================================================================
    // 4. PRISM SERAPH ECHO (`prism_seraph_echo`)
    // Faceted prismatic diamond core framed by twin counter-rotating gilded
    // astrolabe rings and 4 sculpted sweeping stained-glass crystal wings that
    // flare dramatically on `pulse()`.
    // =========================================================================
    this.seraphGroup.name = 'prism_seraph_echo';
    this.seraphGroup.visible = false;

    const ASTRO_GOLD: RGB = [0.94, 0.76, 0.32];
    const ASTRO_DARK: RGB = [0.24, 0.16, 0.34];
    const PRISM_RIM: RGB = [0.54, 0.42, 0.88];
    const SERAPH_SILK: RGB = [0.28, 0.18, 0.52];

    this.prismCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.prismCoreMat.color, 1.38, 1.02, 2.02);

    this.prismHeartMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    setClampedRGB(this.prismHeartMat.color, 1.82, 1.56, 2.15);

    this.prismNodeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.prismNodeMat.color, 0.68, 1.84, 2.12);

    this.seraphWingMatA = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.seraphWingMatA.color, 1.56, 0.86, 2.06);

    this.seraphWingMatB = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.74,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.seraphWingMatB.color, 0.62, 1.72, 2.08);

    // Sculpted faceted prismatic diamond core with gilded crown/nadir bezel caps
    this.prismCore.name = 'prismCore';
    const prismOuterGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.155, rx: 0.006, rz: 0.006 },
      { y: -0.075, rx: 0.078, rz: 0.078 },
      { y: 0.0, rx: 0.105, rz: 0.105, sideFlare: 0.10 },
      { y: 0.075, rx: 0.078, rz: 0.078 },
      { y: 0.155, rx: 0.006, rz: 0.006 },
    ], 6, [1, 1, 1], [1, 1, 1]));
    prismOuterGeo.deleteAttribute('color');

    const prismInnerGeo = trackGeo(new THREE.OctahedronGeometry(0.062, 0));
    const prismCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.105, rx: 0.056, rz: 0.056 },
      { y: 0.138, rx: 0.036, rz: 0.036 },
      { y: 0.185, rx: 0.006, rz: 0.006 },
    ], 6, ASTRO_GOLD, PRISM_RIM, { metallicSpec: 0.42 }));

    const diamondOuter = new THREE.Mesh(prismOuterGeo, this.prismCoreMat);
    const diamondInner = new THREE.Mesh(prismInnerGeo, this.prismHeartMat);
    diamondInner.scale.set(0.76, 1.38, 0.76);
    const capTop = new THREE.Mesh(prismCapGeo, shadedMat);
    const capBot = new THREE.Mesh(prismCapGeo, shadedMat);
    capBot.rotation.x = Math.PI;
    this.prismCore.add(diamondOuter, diamondInner, capTop, capBot);

    // Twin counter-rotating gilded astrolabe rings with sculpted celestial pointers
    const ringAGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.215, 0.017, 6, 28),
      ASTRO_GOLD,
      PRISM_RIM,
      { metallicSpec: 0.42 },
    ));
    const ringBGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.168, 0.015, 6, 24),
      ASTRO_GOLD,
      PRISM_RIM,
      { metallicSpec: 0.42 },
    ));
    const ringSpikeGeo = trackGeo(buildCurvedHornGeo(
      0.068, 0.012, 0.016, 0.0, 0.008, 5, 4, ASTRO_GOLD, PRISM_RIM,
    ));
    const ringNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.025, 0));

    this.astrolabeRingA.name = 'astrolabeRingA';
    this.astrolabeRingA.add(new THREE.Mesh(ringAGeo, shadedMat));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const node = new THREE.Mesh(ringNodeGeo, this.prismNodeMat);
      node.position.set(Math.cos(a) * 0.215, Math.sin(a) * 0.215, 0);
      const spike = new THREE.Mesh(ringSpikeGeo, shadedMat);
      spike.position.set(Math.cos(a) * 0.218, Math.sin(a) * 0.218, 0);
      spike.rotation.z = a - Math.PI * 0.5;
      this.astrolabeRingA.add(node, spike);
    }

    this.astrolabeRingB.name = 'astrolabeRingB';
    this.astrolabeRingB.add(new THREE.Mesh(ringBGeo, shadedMat));
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI;
      const node = new THREE.Mesh(ringNodeGeo, this.prismCoreMat);
      node.position.set(Math.cos(a) * 0.168, Math.sin(a) * 0.168, 0);
      const innerPlate = new THREE.Mesh(ringSpikeGeo, shadedMat);
      innerPlate.position.set(Math.cos(a) * 0.170, Math.sin(a) * 0.170, 0);
      innerPlate.rotation.z = a - Math.PI * 0.5;
      innerPlate.scale.setScalar(0.8);
      this.astrolabeRingB.add(node, innerPlate);
    }

    // 4 sculpted sweeping stained-glass crystal wings (`seraphWing0`..`seraphWing3`)
    const seraphSparGeo = trackGeo(buildCurvedHornGeo(
      0.275, 0.015, 0.065, 0.0, 0.028, 7, 5, ASTRO_GOLD, PRISM_RIM,
    ));
    const seraphShoulderGeo = trackGeo(buildCurvedPlateGeo(
      0.088, 0.068, 0.026, 0.014, ASTRO_DARK, PRISM_RIM,
      { taperBot: 0.62, flareOut: 0.16, notchBot: 0.018 },
    ));
    const seraphPinionLongGeo = trackGeo(buildCrystalPinionGeo(0.28, 0.062, 0.018, 0.072, 0.022));
    const seraphPinionMidGeo = trackGeo(buildCrystalPinionGeo(0.21, 0.050, 0.015, 0.028, 0.018));
    const seraphPinionShortGeo = trackGeo(buildCrystalPinionGeo(0.145, 0.040, 0.013, -0.014, 0.014));
    const seraphRibbonGeo = trackGeo(buildClothSegmentGeo(
      0.042, 0.018, 0.19, SERAPH_SILK, ASTRO_GOLD,
      { tattered: false, pleatDepth: 0.010, hemGlow: true },
    ));

    const wingSpecs: readonly { side: -1 | 1; y: number; tiltZ: number; upper: boolean }[] = [
      { side: -1, y: 0.082, tiltZ: 0.44, upper: true },
      { side: 1, y: 0.082, tiltZ: -0.44, upper: true },
      { side: -1, y: -0.056, tiltZ: -0.34, upper: false },
      { side: 1, y: -0.056, tiltZ: 0.34, upper: false },
    ];
    for (let i = 0; i < wingSpecs.length; i++) {
      const spec = wingSpecs[i];
      const wg = new THREE.Group();
      wg.name = `seraphWing${i}`;
      wg.position.set(spec.side * 0.115, spec.y, 0.058);

      const mirrorWrap = new THREE.Group();
      mirrorWrap.scale.x = spec.side;

      const matPrimary = spec.upper ? this.seraphWingMatA : this.seraphWingMatB;
      const matSecondary = spec.upper ? this.seraphWingMatB : this.seraphWingMatA;
      const scaleK = spec.upper ? 1.0 : 0.82;

      const spar = new THREE.Mesh(seraphSparGeo, shadedMat);
      spar.rotation.z = -1.26;
      spar.scale.setScalar(scaleK);

      const mountPlate = new THREE.Mesh(seraphShoulderGeo, shadedMat);
      mountPlate.position.set(0.032, 0.024, 0.008);
      mountPlate.rotation.z = -0.35;

      const f1 = new THREE.Mesh(seraphPinionLongGeo, matPrimary);
      f1.position.set(0.02, 0.022, 0.0);
      f1.rotation.z = (spec.upper ? 0.24 : -0.18);
      f1.scale.setScalar(scaleK);

      const f2 = new THREE.Mesh(seraphPinionMidGeo, matSecondary);
      f2.position.set(0.015, -0.018, 0.012);
      f2.rotation.z = (spec.upper ? 0.04 : -0.32);
      f2.scale.setScalar(scaleK);

      const f3 = new THREE.Mesh(seraphPinionShortGeo, matPrimary);
      f3.position.set(0.01, -0.056, 0.022);
      f3.rotation.z = (spec.upper ? -0.16 : -0.46);
      f3.scale.setScalar(scaleK);

      mirrorWrap.add(spar, mountPlate, f1, f2, f3);

      if (!spec.upper) {
        const ribbonGroup = new THREE.Group();
        ribbonGroup.position.set(0.08, -0.05, 0.018);
        const ribMesh = new THREE.Mesh(seraphRibbonGeo, shadedMat);
        ribbonGroup.add(ribMesh);
        mirrorWrap.add(ribbonGroup);
        this.seraphRibbons.push(ribbonGroup);
      }

      wg.add(mirrorWrap);
      this.seraphWings.push(wg);
      this.seraphGroup.add(wg);
    }

    this.seraphGroup.add(this.prismCore, this.astrolabeRingA, this.astrolabeRingB);

    // =========================================================================
    // 5. SUNDERED-MOON ECHO (`cleft_moon_echo`)
    // Split 3D silver-obsidian crescent moon halves with glowing molten
    // crimson-violet rift core, mini astrolabe ring, and 2 sculpted curved
    // mini-Odachi blades orbiting in inclined planes.
    // =========================================================================
    this.moonGroup.name = 'cleft_moon_echo';
    this.moonGroup.visible = false;

    const MOON_SILVER: RGB = [0.78, 0.82, 0.90];
    const MOON_CRATER: RGB = [0.46, 0.48, 0.60];
    const MOON_OBSIDIAN: RGB = [0.11, 0.09, 0.16];
    const MOON_STEEL: RGB = [0.62, 0.66, 0.78];
    const MOON_GOLD: RGB = [0.92, 0.74, 0.34];
    const MOON_RIM: RGB = [0.68, 0.18, 0.42];

    this.moonRiftMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.moonRiftMat.color, 2.02, 0.32, 0.96);

    this.moonAuraMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.moonAuraMat.color, 2.12, 0.42, 1.18);

    this.swordEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.swordEdgeMat.color, 2.10, 0.46, 1.24);

    this.swordHaloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    setClampedRGB(this.swordHaloMat.color, 2.15, 1.38, 1.88);

    // Split 3D silver-obsidian lunar hemispheres with sculpted obsidian crescent rims & crater rings
    const moonRad = 0.168;
    const hemiLGeo = trackGeo(bakeSculptedGeo(
      new THREE.SphereGeometry(moonRad, 16, 12, -Math.PI * 0.5, Math.PI),
      MOON_SILVER,
      MOON_RIM,
      { aoStrength: 0.28, metallicSpec: 0.30 },
    ));
    const hemiRGeo = trackGeo(bakeSculptedGeo(
      new THREE.SphereGeometry(moonRad, 16, 12, Math.PI * 0.5, Math.PI),
      MOON_SILVER,
      MOON_RIM,
      { aoStrength: 0.28, metallicSpec: 0.30 },
    ));
    const fractureCapGeo = trackGeo(new THREE.CircleGeometry(moonRad * 0.97, 16));
    const fractureRimGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(moonRad * 0.98, 0.016, 6, 20),
      MOON_OBSIDIAN,
      MOON_RIM,
      { metallicSpec: 0.36 },
    ));
    const crescentHornGeo = trackGeo(buildCurvedHornGeo(
      0.165, 0.026, -0.052, 0.018, 0.0, 7, 5, MOON_OBSIDIAN, MOON_RIM,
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

      // Sweeping obsidian crescent crown horns on top & bottom poles of each half
      const hornTop = new THREE.Mesh(crescentHornGeo, shadedMat);
      hornTop.position.set(side * 0.068, 0.115, 0);
      hornTop.scale.x = side === -1 ? 1 : -1;
      hornTop.rotation.z = side * -0.42;

      const hornBot = new THREE.Mesh(crescentHornGeo, shadedMat);
      hornBot.position.set(side * 0.068, -0.115, 0);
      hornBot.scale.set(side === -1 ? 1 : -1, -1, 1);
      hornBot.rotation.z = side * 0.42;

      // Sculpted lunar crater rings (zero boxes)
      const c1 = new THREE.Mesh(craterRingGeo, shadedMat);
      c1.position.set(side * 0.132, 0.052, -0.072);
      c1.lookAt(side * 0.28, 0.11, -0.15);
      const c2 = new THREE.Mesh(craterRingGeo, shadedMat);
      c2.position.set(side * 0.122, -0.064, 0.068);
      c2.scale.setScalar(0.78);
      c2.lookAt(side * 0.26, -0.14, 0.15);

      halfGroup.add(hemiMesh, capMesh, rimMesh, hornTop, hornBot, c1, c2);
      halfGroup.position.set(side * 0.044, 0, 0);
    };

    buildMoonHalf(this.moonHalfL, 'moonHalfL', hemiLGeo, -1);
    buildMoonHalf(this.moonHalfR, 'moonHalfR', hemiRGeo, 1);

    // Molten crimson-violet fracture inner core & curved plasma rift tendrils
    this.moonCleftCore.name = 'moonCleftCore';
    const riftCoreGeo = trackGeo(buildFlameCoreGeo(0.066, 0.22));
    const riftHaloDiscGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.018, 16));
    const riftTendrilGeo = trackGeo(buildCurvedHornGeo(
      0.135, 0.015, 0.024, 0.0, 0.032, 6, 4, [1, 1, 1], [1, 1, 1],
    ));
    riftTendrilGeo.deleteAttribute('color');

    const riftCoreMesh = new THREE.Mesh(riftCoreGeo, this.moonRiftMat);
    const riftDiscMesh = new THREE.Mesh(riftHaloDiscGeo, this.moonAuraMat);
    riftDiscMesh.rotation.z = Math.PI * 0.5;
    this.moonCleftCore.add(riftCoreMesh, riftDiscMesh);

    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const tendril = new THREE.Mesh(riftTendrilGeo, this.moonAuraMat);
      tendril.rotation.set(a, 0, Math.PI * 0.5 * (t % 2 === 0 ? 1 : -1));
      this.moonCleftCore.add(tendril);
    }

    // Mini gilded-obsidian astrolabe ring framing the sundered moon
    this.moonAstrolabe.name = 'moonAstrolabe';
    const moonRingGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.248, 0.013, 6, 28),
      MOON_GOLD,
      MOON_RIM,
      { metallicSpec: 0.40 },
    ));
    const moonBeadGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
    const moonAstrolabeHornGeo = trackGeo(buildCurvedHornGeo(
      0.062, 0.011, 0.018, 0.0, 0.0, 5, 4, MOON_OBSIDIAN, MOON_RIM,
    ));

    const moonRingMesh = new THREE.Mesh(moonRingGeo, shadedMat);
    this.moonAstrolabe.add(moonRingMesh);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const bead = new THREE.Mesh(moonBeadGeo, this.moonRiftMat);
      bead.position.set(Math.cos(a) * 0.248, Math.sin(a) * 0.248, 0);
      this.moonAstrolabe.add(bead);
      if (i % 2 === 0) {
        const marker = new THREE.Mesh(moonAstrolabeHornGeo, shadedMat);
        marker.position.set(Math.cos(a) * 0.252, Math.sin(a) * 0.252, 0);
        marker.rotation.z = a - Math.PI * 0.5;
        this.moonAstrolabe.add(marker);
      }
    }

    this.moonBody.rotation.z = 0.28;
    this.moonBody.add(this.moonHalfL, this.moonHalfR, this.moonCleftCore);
    this.moonGroup.add(this.moonBody, this.moonAstrolabe);

    // 2 sculpted curved mini-Odachi blades orbiting in inclined planes (`crescentSword0`, `crescentSword1`)
    const odachiHiltGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.115, rx: 0.016, rz: 0.018 },
      { y: -0.095, rx: 0.012, rz: 0.014 },
      { y: -0.055, rx: 0.013, rz: 0.015 },
      { y: -0.022, rx: 0.016, rz: 0.018 },
    ], 6, MOON_OBSIDIAN, MOON_RIM, { metallicSpec: 0.26 }));

    const odachiTsubaGeo = trackGeo(buildCurvedPlateGeo(
      0.088, 0.026, 0.018, 0.014, MOON_GOLD, MOON_RIM,
      { taperBot: 0.82, flareOut: 0.14, notchBot: 0.008 },
    ));
    const odachiBladeGeo = trackGeo(buildCurvedOdachiGeo(
      0.30, 0.036, 0.014, -0.068, { base: MOON_STEEL, rim: MOON_RIM },
    ));
    const odachiEdgeGeo = trackGeo(buildOdachiEdgeArcGeo(0.30, 0.036, -0.068));
    const odachiPommelGeo = trackGeo(new THREE.OctahedronGeometry(0.018, 0));

    for (let i = 0; i < 2; i++) {
      const sword = new THREE.Group();
      sword.name = `crescentSword${i}`;

      const hilt = new THREE.Mesh(odachiHiltGeo, shadedMat);
      const tsuba = new THREE.Mesh(odachiTsubaGeo, shadedMat);
      tsuba.position.set(0, -0.014, 0);
      tsuba.rotation.x = Math.PI * 0.5;
      const pommel = new THREE.Mesh(odachiPommelGeo, this.swordHaloMat);
      pommel.position.set(0, -0.122, 0);

      const blade = new THREE.Mesh(odachiBladeGeo, shadedMat);
      blade.position.set(0, -0.018, 0);
      const edge = new THREE.Mesh(odachiEdgeGeo, this.swordEdgeMat);
      edge.position.set(0, -0.018, 0);

      sword.add(hilt, tsuba, pommel, blade, edge);
      this.crescentSwords.push(sword);
      this.moonGroup.add(sword);
    }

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

  /** Triggers a brief 0.35s bright scale/spin/recoil flare when the Echo fires a bolt or heals. */
  pulse(): void {
    if (this.disposed) return;
    this.pulseTime = PULSE_DURATION;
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
      this.hasPos = false;
      this.pulseTime = 0;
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
      return;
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

    // Pulse flare timer (0.35s expressive spin-flare + snappy attack recoil)
    if (this.pulseTime > 0) {
      this.pulseTime = Math.max(0, this.pulseTime - step);
    }
    const pulseNorm = this.pulseTime > 0 ? this.pulseTime / PULSE_DURATION : 0;
    const elapsed = pulseNorm > 0 ? 1 - pulseNorm : 0;
    const flare = pulseNorm > 0 ? Math.sin(pulseNorm * Math.PI * 0.5) : 0;
    const recoilArc = pulseNorm > 0 ? Math.sin(elapsed * Math.PI) : 0;

    // Velocity-banked attitude + recoil kickback on bankPivot
    this.bankPivot.position.set(
      0,
      recoilArc * 0.075,
      recoilArc * 0.135,
    );
    this.bankPivot.rotation.set(
      this.bankPitch + recoilArc * 0.32 * pulseNorm,
      0,
      this.bankRoll + Math.sin(elapsed * Math.PI * 2) * 0.14 * pulseNorm,
    );

    // Exact scale & full spin burst on echoPivot (returns cleanly to 1.0 / 0 at rest)
    const pulseScale = pulseNorm > 0 ? 1.0 + flare * 0.36 + recoilArc * 0.08 : 1.0;
    const pulseSpinY = pulseNorm > 0 ? (1 - pulseNorm * pulseNorm) * Math.PI * 2 : 0;
    this.pulsePivot.scale.setScalar(pulseScale);
    this.pulsePivot.rotation.set(0, pulseSpinY, 0);

    const glowBoost = 1.0 + flare * 0.38;
    const speedNorm = clamp(this.smoothSpeed / 10, 0, 1);

    // Per-companion bespoke sculpted animation
    if (echoKey === 'wisp_lantern_echo') {
      this.wispSpinPhase += step * (0.68 + flare * 2.2);
      const swayX = Math.sin(time * 2.2) * 0.075 - this.trailLagX * 0.28;
      const swayZ = Math.cos(time * 1.9) * 0.085 + this.trailLagZ * 0.32;
      this.wispCage.rotation.set(swayX, this.wispSpinPhase, swayZ);

      // Dangling 2-segment tassel chain lags behind lantern sway & flight velocity (-Rx streams backward +Z)
      this.wispTassel1.rotation.set(
        -0.12 - this.trailLagX * 0.62 + Math.sin(time * 3.8 - 0.6) * (0.10 + speedNorm * 0.10),
        0,
        this.trailLagZ * 0.58 + Math.cos(time * 3.3 - 0.5) * 0.10,
      );
      this.wispTassel2.rotation.set(
        -0.08 - this.trailLagX * 0.45 + Math.sin(time * 4.4 - 1.5) * (0.14 + speedNorm * 0.14),
        0,
        this.trailLagZ * 0.42 + Math.cos(time * 3.9 - 1.4) * 0.14,
      );

      const flicker = 0.92 + 0.14 * Math.sin(time * 15.0) + 0.08 * Math.cos(time * 26.0);
      this.wispCore.scale.set(0.92 * flicker, (1.06 + flare * 0.28) * flicker, 0.92 * flicker);
      this.wispCore.rotation.y = time * 2.8;
      this.wispHeart.scale.set(0.86 * flicker, (1.08 + flare * 0.22) * flicker, 0.86 * flicker);
      this.wispHeart.rotation.y = -time * 4.0;

      const coreK = flicker * glowBoost;
      setClampedRGB(this.wispCoreMat.color, 1.72 * coreK, 1.05 * coreK, 0.28 * coreK);
      setClampedRGB(this.wispHeartMat.color, 1.95 * coreK, 1.46 * coreK, 0.54 * coreK);
      setClampedRGB(this.wispEmberMat.color, 1.85 * glowBoost, 0.88 * glowBoost, 0.22 * glowBoost);
      setClampedRGB(this.wispGlassMat.color, 1.48 * glowBoost, 0.84 * glowBoost, 0.24 * glowBoost);

      for (let i = 0; i < this.wispEmbers.length; i++) {
        const a = time * (2.65 + i * 0.45) + (i * Math.PI * 2) / 3;
        const rad = 0.265 + 0.038 * Math.sin(time * 3.4 + i * 2.0) + flare * 0.085;
        const mote = this.wispEmbers[i];
        mote.position.set(
          Math.cos(a) * rad,
          Math.sin(time * 4.2 + i * 2.1) * 0.13,
          Math.sin(a) * rad,
        );
        mote.rotation.set(time * 2.8 + i, time * 4.2, Math.sin(a) * 0.45);
        mote.scale.setScalar(0.84 + 0.26 * Math.sin(time * 11.0 + i * 2.3) + flare * 0.22);
      }
    } else if (echoKey === 'spore_sprite_echo') {
      this.sporeBody.rotation.set(
        Math.sin(time * 2.6) * 0.08 + this.trailLagX * 0.14,
        Math.sin(time * 1.7) * 0.16,
        Math.cos(time * 2.2) * 0.07,
      );

      // High-frequency fairy flutter with articulated outer wing tip lag
      const wingFreq = 18.5 + flare * 13.0 + speedNorm * 4.5;
      const flutter = Math.sin(time * wingFreq);
      const flutterLag = Math.sin(time * wingFreq - 0.85);
      const flapY = 0.34 + flutter * (0.54 + flare * 0.14);
      const flapZ = 0.14 + flutter * 0.28;
      this.sporeWingL.rotation.set(0.08, flapY, -flapZ);
      this.sporeWingR.rotation.set(0.08, -flapY, flapZ);

      const tipFlexY = -0.18 + flutterLag * 0.38;
      this.sporeWingTipL.rotation.set(0, tipFlexY, flutterLag * 0.16);
      this.sporeWingTipR.rotation.set(0, tipFlexY, flutterLag * 0.16);

      // Trailing veil secondary whip (-Rx streams backward +Z)
      this.sporeVeil.rotation.set(
        -0.22 - this.trailLagX * 0.72 + Math.sin(time * 4.6) * 0.10,
        0,
        this.trailLagZ * 0.55 + Math.cos(time * 3.8) * 0.08,
      );

      const bioPulse = (0.94 + 0.12 * Math.sin(time * 5.2)) * glowBoost;
      setClampedRGB(this.sporeEyeMat.color, 0.90 * bioPulse, 1.85 * bioPulse, 1.56 * bioPulse);
      setClampedRGB(this.sporeGillGlowMat.color, 0.52 * bioPulse, 1.68 * bioPulse, 1.44 * bioPulse);
      setClampedRGB(this.sporeWingTealMat.color, 0.46 * bioPulse, 1.74 * bioPulse, 1.54 * bioPulse);
      setClampedRGB(this.sporeWingVioletMat.color, 1.32 * bioPulse, 0.58 * bioPulse, 1.86 * bioPulse);

      for (let i = 0; i < this.sporeMotes.length; i++) {
        const a = time * (1.9 + (i % 2) * 0.55) + (i * Math.PI) / 2;
        const rad = 0.18 + (i % 2) * 0.055 + flare * 0.07;
        const m = this.sporeMotes[i];
        m.position.set(
          Math.cos(a) * rad,
          -0.13 + Math.sin(time * 3.6 + i * 1.7) * 0.075 + flare * 0.06,
          Math.sin(a) * rad,
        );
        m.rotation.set(time * 2.2, time * 3.1 + i, 0);
        m.scale.setScalar(0.82 + 0.25 * Math.sin(time * 6.5 + i * 1.4));
      }
    } else if (echoKey === 'storm_owl_echo') {
      const beatFreq = 8.4 + speedNorm * 2.2;
      const wingCycle = Math.sin(time * beatFreq);
      const wingLag = Math.sin(time * beatFreq - 0.92);

      // Subtle raptor heave opposite wing downstroke
      this.owlBody.position.y = -wingCycle * 0.036;
      this.owlBody.rotation.set(
        0.06 + Math.cos(time * beatFreq) * 0.055,
        Math.sin(time * 1.6) * 0.10,
        0,
      );
      this.owlHead.rotation.set(
        -0.06 - this.bankPitch * 0.35 + Math.sin(time * 2.4) * 0.05,
        Math.sin(time * 1.8) * 0.18,
        -this.bankRoll * 0.42,
      );
      this.owlTail.rotation.x = 0.12 - this.trailLagX * 0.28 + wingCycle * 0.12;

      // 2-segment articulated raptor wing beat (inner shoulder + delayed outer wrist snap)
      const flapZ = 0.08 + wingCycle * (0.56 + flare * 0.24);
      const sweepY = 0.16 - wingCycle * 0.12 + speedNorm * 0.14;
      this.owlWingL.rotation.set(0.06, sweepY, -flapZ);
      this.owlWingR.rotation.set(0.06, -sweepY, flapZ);

      // Outer primary wing folds on upstroke and snaps open on downstroke
      const outerFoldZ = -0.18 + wingLag * (0.48 + flare * 0.18);
      const outerSweepY = -0.10 - wingLag * 0.18;
      this.owlWingOuterL.rotation.set(0, outerSweepY, outerFoldZ);
      this.owlWingOuterR.rotation.set(0, outerSweepY, outerFoldZ);

      // Crackling lightning halo crown
      this.stormCrownPhase += step * (3.6 + flare * 6.0);
      this.stormCrown.rotation.y = this.stormCrownPhase;
      this.stormCrown.rotation.z = Math.sin(time * 5.0) * 0.08;
      const crackle = 0.88 + 0.22 * Math.abs(Math.sin(time * 29.0)) + 0.10 * Math.cos(time * 43.0);
      for (let i = 0; i < this.stormSparks.length; i++) {
        const s = this.stormSparks[i];
        const jolt = 0.68 + 0.56 * Math.abs(Math.sin(time * 24.0 + i * 1.9)) + flare * 0.35;
        s.scale.set(1, jolt, 1);
      }

      const eyeK = (0.94 + 0.10 * Math.sin(time * 7.0)) * glowBoost;
      const stormK = crackle * glowBoost;
      setClampedRGB(this.owlEyeMat.color, 0.40 * eyeK, 1.84 * eyeK, 2.08 * eyeK);
      setClampedRGB(this.owlFeatherGlowMat.color, 0.45 * stormK, 1.48 * stormK, 2.02 * stormK);
      setClampedRGB(this.owlCrownMat.color, 0.72 * stormK, 1.70 * stormK, 2.10 * stormK);
    } else if (echoKey === 'prism_seraph_echo') {
      this.prismSpinPhase += step * (2.2 + flare * 3.8);
      this.astrolabePhase += step * (2.15 + speedNorm * 0.65 + flare * 2.4);
      this.prismCore.rotation.set(
        Math.sin(time * 1.8) * 0.18,
        this.prismSpinPhase,
        Math.cos(time * 1.5) * 0.14,
      );
      const corePulse = 0.94 + 0.10 * Math.sin(time * 6.0) + flare * 0.16;
      this.prismCore.scale.setScalar(corePulse);

      // Twin counter-rotating gilded astrolabe rings (A forward, B backward)
      this.astrolabeRingA.rotation.set(
        0.55 + Math.sin(time * 1.1) * 0.16,
        this.astrolabePhase,
        this.astrolabePhase * 0.42,
      );
      this.astrolabeRingB.rotation.set(
        -0.72 + Math.cos(time * 1.3) * 0.12,
        -this.astrolabePhase * 1.32,
        -this.astrolabePhase * 0.62,
      );

      // 4 sculpted stained-glass wings breathing serenely and flaring wide on pulse()
      const fanBeat = Math.sin(time * 4.6) * 0.16;
      for (let i = 0; i < this.seraphWings.length; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const upper = i < 2;
        const w = this.seraphWings[i];
        const spreadY = (upper ? 0.28 : 0.40) - flare * 0.34 + fanBeat * 0.42;
        const liftZ = (upper ? 0.18 : -0.16) + fanBeat * (upper ? 1.0 : -0.8) + flare * (upper ? 0.36 : -0.26);
        w.rotation.set(flare * (upper ? -0.14 : 0.14), side * -spreadY, side * liftZ);
      }

      for (let i = 0; i < this.seraphRibbons.length; i++) {
        const rib = this.seraphRibbons[i];
        rib.rotation.set(
          -0.24 - this.trailLagX * 0.55 + Math.sin(time * 4.8 + i * 1.5) * 0.14,
          0,
          this.trailLagZ * 0.45 + Math.cos(time * 3.8 + i) * 0.10,
        );
      }

      const prismK = (0.94 + 0.12 * Math.sin(time * 7.2)) * glowBoost;
      setClampedRGB(this.prismCoreMat.color, 1.34 * prismK, 0.98 * prismK, 1.96 * prismK);
      setClampedRGB(this.prismHeartMat.color, 1.76 * prismK, 1.50 * prismK, 2.10 * prismK);
      setClampedRGB(this.prismNodeMat.color, 0.65 * prismK, 1.78 * prismK, 2.06 * prismK);
      setClampedRGB(this.seraphWingMatA.color, 1.52 * prismK, 0.84 * prismK, 2.00 * prismK);
      setClampedRGB(this.seraphWingMatB.color, 0.58 * prismK, 1.66 * prismK, 2.02 * prismK);
    } else {
      // Sundered-Moon Echo (`cleft_moon_echo`)
      this.moonBody.rotation.set(
        Math.sin(time * 1.4) * 0.12,
        time * 0.85,
        0.28 + Math.cos(time * 1.7) * 0.06,
      );

      // Split gap breathes gently and widens dramatically on pulse()
      this.moonRiftPhase += step * (1.8 + flare * 3.8);
      const splitGap = 0.044 + Math.sin(time * 3.6) * 0.012 + flare * 0.042;
      this.moonHalfL.position.x = -splitGap;
      this.moonHalfR.position.x = splitGap;
      this.moonCleftCore.rotation.x = this.moonRiftPhase;
      this.moonCleftCore.scale.set(
        1 + flare * 0.58,
        1 + Math.sin(time * 7.0) * 0.08 + flare * 0.18,
        1 + Math.cos(time * 6.0) * 0.08 + flare * 0.18,
      );

      // Mini astrolabe ring precessing around the sundered lunar relic
      this.moonAstrolabe.rotation.set(
        0.92 + Math.sin(time * 1.3) * 0.14,
        -this.moonRiftPhase * 0.85,
        0.38 + this.moonRiftPhase * 0.32,
      );

      const riftK = (0.92 + 0.14 * Math.sin(time * 9.5)) * glowBoost;
      setClampedRGB(this.moonRiftMat.color, 1.94 * riftK, 0.30 * riftK, 0.92 * riftK);
      setClampedRGB(this.moonAuraMat.color, 2.04 * riftK, 0.40 * riftK, 1.14 * riftK);
      setClampedRGB(this.swordEdgeMat.color, 2.02 * glowBoost, 0.44 * glowBoost, 1.20 * glowBoost);
      setClampedRGB(this.swordHaloMat.color, 2.08 * glowBoost, 1.32 * glowBoost, 1.82 * glowBoost);

      // 2 sculpted curved mini-Odachi blades orbiting in opposing inclined planes
      this.swordOrbitPhase += step * (3.25 + flare * 7.8 + speedNorm * 1.1);
      for (let i = 0; i < this.crescentSwords.length; i++) {
        const a = this.swordOrbitPhase + i * Math.PI;
        const rad = 0.34 + flare * 0.085;
        const incline = i === 0 ? 0.48 : -0.48;
        const sw = this.crescentSwords[i];
        sw.position.set(
          Math.cos(a) * rad,
          Math.sin(a) * rad * incline,
          Math.sin(a) * rad * 0.88,
        );
        sw.rotation.set(
          0.35 + Math.sin(a) * 0.45 + time * 2.8 + i * Math.PI,
          -a + Math.PI * 0.5,
          incline * 1.15 + Math.cos(a) * 0.32,
        );
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._activeEcho = null;
    this.hasPos = false;
    this.pulseTime = 0;
    this.bankPitch = 0;
    this.bankRoll = 0;
    this.trailLagX = 0;
    this.trailLagZ = 0;
    this.smoothSpeed = 0;
    this.group.visible = false;
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
