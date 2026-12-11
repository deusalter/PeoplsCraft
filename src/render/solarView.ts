// Live In-Combat 3D Solar Crucible Juggernaut (`Sūrya-Kund`):
// Colossal 4.3-block hunched volcanic obsidian-and-gold Forge Juggernaut built with zero raw BoxGeometry:
// lofted V-tapered furnace carapace with recessed molten magma core behind forged iron rib-bars,
// massive asymmetric tiered curved volcanic pauldrons with curved basalt-gold shoulder horns,
// crowned molten solar greathelm with sweeping curved crown-spikes & blazing white-gold T-visor,
// dual hovering counter-rotating molten forge-chain halos, 3-segment velocity-whipped cinder-mantle,
// true multi-joint articulated skeleton (pelvis -> spine -> chest -> neck -> head, shoulder -> elbow -> wrist,
// hip -> knee -> ankle, pauldrons, tassets, cape), and a colossal 5.4-block Twin-Headed Sculpted Obsidian &
// Magma Crucible Warhammer with live dark-core + HDR-rim WeaponTrailRibbon across 6 weighty combat states.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  applyBossPose,
  bakeSculptedGeo,
  buildClothSegmentGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  createBossSkeleton,
  createNeutralPose,
  easeInOutCubic,
  easeOutBack,
  lerpAngle,
  setClampedRGB,
  strikeSnapCurve,
  WeaponTrailRibbon,
  type BossProportions,
  type BossSkeleton,
  type RGB,
} from './bossRig';

/** 4-point diamond solar flare glint for the crucible warhammer windup & overdrive. */
function buildSolarGlintGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5;
  const hw = wid * 0.5;
  const pos = new Float32Array([0, 0, 0, -hl, 0, 0, 0, hw, 0, hl, 0, 0, 0, -hw, 0]);
  const col = new Float32Array([
    1, 1, 1,
    0.72, 0.24, 0.04,
    1.0, 0.80, 0.34,
    0.72, 0.24, 0.04,
    1.0, 0.80, 0.34,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

/**
 * Sculpted Twin-Headed Obsidian & Forge-Bronze Crucible Warhammer Anvil Head oriented along Z (-halfLen..+halfLen).
 * Built from a 9-ring 8-sided beveled lofted silhouette (pinched central forge-waist flaring into colossal
 * chamfered twin impact faces with top/bottom forge crests), rotated to Z and vertex-shaded in hammer space.
 */
function buildCrucibleAnvilHeadGeo(
  halfLenZ: number,
  maxRx: number,
  maxRy: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const rings = [
    { y: -halfLenZ, rx: maxRx * 0.78, rz: maxRy * 0.78, frontCrest: 0.04, backCrest: 0.04 },
    { y: -halfLenZ * 0.90, rx: maxRx * 1.06, rz: maxRy * 1.08, frontCrest: 0.09, backCrest: 0.08, sideFlare: 0.10 },
    { y: -halfLenZ * 0.62, rx: maxRx * 0.98, rz: maxRy * 1.02, frontCrest: 0.07, backCrest: 0.06, sideFlare: 0.06 },
    { y: -halfLenZ * 0.28, rx: maxRx * 0.76, rz: maxRy * 0.82, frontCrest: 0.04, backCrest: 0.04 },
    { y: 0, rx: maxRx * 0.72, rz: maxRy * 0.78, frontCrest: 0.05, backCrest: 0.05 },
    { y: halfLenZ * 0.28, rx: maxRx * 0.76, rz: maxRy * 0.82, frontCrest: 0.04, backCrest: 0.04 },
    { y: halfLenZ * 0.62, rx: maxRx * 0.98, rz: maxRy * 1.02, frontCrest: 0.07, backCrest: 0.06, sideFlare: 0.06 },
    { y: halfLenZ * 0.90, rx: maxRx * 1.06, rz: maxRy * 1.08, frontCrest: 0.09, backCrest: 0.08, sideFlare: 0.10 },
    { y: halfLenZ, rx: maxRx * 0.78, rz: maxRy * 0.78, frontCrest: 0.04, backCrest: 0.04 },
  ];
  const geo = buildLoftedArmorGeo(rings, 8, base, rim, { aoStrength: 0.28, metallicSpec: 0.30 });
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.28, metallicSpec: 0.30 });
}

/** Sculpted beveled 6-sided magma slit/vein strip (zero BoxGeometry). */
function buildMagmaBarGeo(rx: number, halfH: number, rz: number): THREE.BufferGeometry {
  const rings = [
    { y: -halfH, rx: rx * 0.65, rz: rz * 0.65 },
    { y: -halfH * 0.75, rx, rz },
    { y: halfH * 0.75, rx, rz },
    { y: halfH, rx: rx * 0.65, rz: rz * 0.65 },
  ];
  return buildLoftedArmorGeo(rings, 6, [1, 1, 1], [1, 1, 1], { aoStrength: 0, metallicSpec: 0 });
}

const SOLAR_PROPS: BossProportions = {
  pelvisY: 1.62,
  hipX: 0.44,
  thighLen: 0.78,
  shinLen: 0.68,
  spineLen: 0.48,
  chestLen: 1.18,
  shoulderX: 1.04,
  shoulderY: 0.96,
  upperArmLen: 0.74,
  forearmLen: 0.68,
  neckY: 1.16,
  capeY: 1.06,
  capeZ: -0.48,
  capeSegLen: 0.76,
};

export class SolarView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // True multi-joint articulated skeleton (standing on y = 0, facing +Z, ~4.3 blocks hunched titan height)
  private readonly skel: BossSkeleton;
  private readonly chainRingL = new THREE.Group();
  private readonly chainRingR = new THREE.Group();
  private readonly centerHalo = new THREE.Group();
  private readonly staggerFractureHalo = new THREE.Group();
  private readonly staggerFractureShards = new THREE.Group();
  private readonly hammerCoreRing: THREE.Mesh;
  private readonly hammerGlint = new THREE.Group();
  private readonly trailBase = new THREE.Object3D();
  private readonly trailTip = new THREE.Object3D();
  private readonly weaponTrail: WeaponTrailRibbon;

  // Animated HDR emissive materials (strictly clamped <= 1.8, zero AdditiveBlending)
  private readonly visorMat: THREE.MeshBasicMaterial;
  private readonly furnaceCoreMat: THREE.MeshBasicMaterial;
  private readonly magmaSeamMat: THREE.MeshBasicMaterial;
  private readonly chainGlowMat: THREE.MeshBasicMaterial;
  private readonly hammerMagmaMat: THREE.MeshBasicMaterial;
  private readonly hammerCoreMat: THREE.MeshBasicMaterial;
  private readonly glintMat: THREE.MeshBasicMaterial;
  private readonly staggerGoldMat: THREE.MeshBasicMaterial;

  // Synced boss state
  private _active = false;
  private _mobId = -1;
  private _phase = 1;
  private _atkState = 0;
  private _stagger = 0;
  private _hp = 1;
  private _maxHp = 1;
  private syncedX = 0;
  private syncedY = 0;
  private syncedZ = 0;
  private syncedYaw = 0;

  // Interpolated transform & animation accumulators
  private curX = 0;
  private curY = 0;
  private curZ = 0;
  private curYaw = 0;
  private moveSpeed = 0;
  private stridePhase = 0;
  private atkTimer = 0;
  private coronaSpin = 0;
  private phase2Blend = 0;
  private staggerBlend = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    // Volcanic Forge-Titan palette: deep obsidian & forged iron contrasted with molten-rim gold & bronze
    const OBSIDIAN: RGB = [0.044, 0.030, 0.035];
    const BASALT_DARK: RGB = [0.024, 0.018, 0.022];
    const FORGED_IRON: RGB = [0.092, 0.068, 0.064];
    const BRONZE: RGB = [0.34, 0.19, 0.08];
    const SOLAR_GOLD: RGB = [0.84, 0.58, 0.15];
    const EMBER_RIM: RGB = [0.58, 0.20, 0.04];
    const GOLD_RIM: RGB = [0.54, 0.26, 0.05];
    const MANTLE_CLOTH: RGB = [0.085, 0.026, 0.018];
    const MANTLE_TRIM: RGB = [0.90, 0.44, 0.09];

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const clothMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // Controlled HDR emissive materials (`toneMapped: false`, strictly clamped <= 1.8, NormalBlending)
    this.visorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }));
    setClampedRGB(this.visorMat.color, 1.68, 1.22, 0.34, 1.8);

    this.furnaceCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.furnaceCoreMat.color, 1.62, 0.72, 0.12, 1.8);

    this.magmaSeamMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.magmaSeamMat.color, 1.54, 0.54, 0.09, 1.8);

    this.chainGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.84, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.chainGlowMat.color, 1.56, 0.62, 0.11, 1.8);

    this.hammerMagmaMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.hammerMagmaMat.color, 1.64, 0.64, 0.10, 1.8);

    this.hammerCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.hammerCoreMat.color, 1.70, 1.12, 0.26, 1.8);

    this.glintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.glintMat.color, 1.78, 1.28, 0.30, 1.8);

    this.staggerGoldMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.staggerGoldMat.color, 1.76, 1.36, 0.28, 1.8);

    // ---- Build True Multi-Joint Skeleton ----
    this.skel = createBossSkeleton(SOLAR_PROPS);
    // Hunched juggernaut neck sits slightly forward out of the dorsal furnace carapace
    this.skel.neck.position.set(0, SOLAR_PROPS.neckY, 0.12);
    this.skel.head.position.set(0, 0.12, 0.04);
    this.skel.backMount.position.set(0, SOLAR_PROPS.chestLen * 0.62, -0.52);

    // Name skeleton joints for clean hierarchy inspection & automated verification
    this.skel.rig.name = 'rig';
    this.skel.pelvis.name = 'pelvis';
    this.skel.spine.name = 'spine';
    this.skel.chest.name = 'chest';
    this.skel.neck.name = 'neck';
    this.skel.head.name = 'head';
    this.skel.backMount.name = 'backMount';
    this.skel.pauldronL.name = 'pauldronL';
    this.skel.pauldronR.name = 'pauldronR';
    this.skel.shoulderL.name = 'shoulderL';
    this.skel.elbowL.name = 'elbowL';
    this.skel.wristL.name = 'wristL';
    this.skel.shoulderR.name = 'shoulderR';
    this.skel.elbowR.name = 'elbowR';
    this.skel.wristR.name = 'wristR';
    this.skel.weaponMount.name = 'weaponMount';
    this.skel.hipL.name = 'hipL';
    this.skel.kneeL.name = 'kneeL';
    this.skel.ankleL.name = 'ankleL';
    this.skel.hipR.name = 'hipR';
    this.skel.kneeR.name = 'kneeR';
    this.skel.ankleR.name = 'ankleR';
    this.skel.tassetL.name = 'tassetL';
    this.skel.tassetR.name = 'tassetR';
    this.skel.tassetFront.name = 'tassetFront';
    this.skel.cape1.name = 'cape1';
    this.skel.cape2.name = 'cape2';
    this.skel.cape3.name = 'cape3';

    // ========================================================================
    // 1. PELVIS, FORGE-GIRDLE & CURVED HIP TASSETS
    // ========================================================================
    const pelvisGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.26, rx: 0.24, rz: 0.24, frontCrest: 0.10, backCrest: 0.06 },
      { y: -0.10, rx: 0.48, rz: 0.36, frontCrest: 0.12, backCrest: 0.08, sideFlare: 0.08 },
      { y: 0.08, rx: 0.56, rz: 0.40, frontCrest: 0.10, backCrest: 0.08, sideFlare: 0.12 },
      { y: 0.22, rx: 0.52, rz: 0.38, frontCrest: 0.06, backCrest: 0.06 },
    ], 8, OBSIDIAN, EMBER_RIM, { aoStrength: 0.28, metallicSpec: 0.24 }));
    this.skel.pelvis.add(new THREE.Mesh(pelvisGeo, shadedMat));

    // Heavy gilded forge-belt + molten crucible buckle + curved waist fangs
    const beltGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.04, rx: 0.60, rz: 0.44, frontCrest: 0.08, sideFlare: 0.10 },
      { y: 0.14, rx: 0.64, rz: 0.47, frontCrest: 0.11, sideFlare: 0.12 },
      { y: 0.22, rx: 0.58, rz: 0.43, frontCrest: 0.07, sideFlare: 0.08 },
    ], 8, SOLAR_GOLD, GOLD_RIM, { metallicSpec: 0.36 }));
    this.skel.pelvis.add(new THREE.Mesh(beltGeo, shadedMat));

    const buckleCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.16, 0));
    const buckleCore = new THREE.Mesh(buckleCoreGeo, this.furnaceCoreMat);
    buckleCore.position.set(0, 0.13, 0.52);
    buckleCore.scale.set(1.15, 1.25, 0.52);
    const buckleFrameGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.17, 0.042, 6, 8), OBSIDIAN, EMBER_RIM));
    const buckleFrame = new THREE.Mesh(buckleFrameGeo, shadedMat);
    buckleFrame.position.set(0, 0.13, 0.51);
    this.skel.pelvis.add(buckleCore, buckleFrame);

    // Heavy curved side hip tassets (2-tier overlapping obsidian + gold plates)
    const tassetUpperGeo = trackGeo(buildCurvedPlateGeo(0.56, 0.52, 0.18, 0.065, OBSIDIAN, EMBER_RIM, { taperBot: 0.84, flareOut: 0.22, notchBot: 0.10 }));
    const tassetLowerGeo = trackGeo(buildCurvedPlateGeo(0.50, 0.42, 0.15, 0.055, BRONZE, GOLD_RIM, { taperBot: 0.70, flareOut: 0.18, notchBot: 0.12 }));
    const tassetTrimHornGeo = trackGeo(buildCurvedHornGeo(0.32, 0.052, 0.08, -0.06, 0.06, 5, 5, SOLAR_GOLD, GOLD_RIM));

    const populateSideTasset = (grp: THREE.Group, side: -1 | 1): void => {
      const upper = new THREE.Mesh(tassetUpperGeo, shadedMat);
      upper.rotation.y = side * Math.PI * 0.46;
      const lower = new THREE.Mesh(tassetLowerGeo, shadedMat);
      lower.position.set(side * 0.05, -0.34, 0.01);
      lower.rotation.y = side * Math.PI * 0.46;
      const spike = new THREE.Mesh(tassetTrimHornGeo, shadedMat);
      spike.position.set(side * 0.16, -0.08, 0.04);
      spike.rotation.z = -side * 1.15;
      grp.add(upper, lower, spike);
    };
    populateSideTasset(this.skel.tassetL, 1);
    populateSideTasset(this.skel.tassetR, -1);

    // Front armored loin-fauld + scorched gold-trimmed chain-tabard
    const frontFauldGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.44, 0.13, 0.055, BRONZE, GOLD_RIM, { taperBot: 0.64, flareOut: 0.06, notchBot: 0.14 }));
    const frontTabardGeo = trackGeo(buildClothSegmentGeo(0.40, 0.52, 0.86, MANTLE_CLOTH, MANTLE_TRIM, { tattered: true, pleatDepth: 0.04, hemGlow: true }));
    const frontFauld = new THREE.Mesh(frontFauldGeo, shadedMat);
    frontFauld.position.set(0, 0.02, 0.12);
    const frontTabard = new THREE.Mesh(frontTabardGeo, clothMat);
    frontTabard.position.set(0, -0.18, 0.22);
    frontTabard.rotation.y = Math.PI; // face forward pleats cleanly
    this.skel.tassetFront.add(frontFauld, frontTabard);

    // ========================================================================
    // 2. SPINE, BARREL-CHESTED V-TAPERED FURNACE CARAPACE & MAGMA RIB-CORE
    // ========================================================================
    const abdomenGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.06, rx: 0.48, rz: 0.36, frontCrest: 0.08, backCrest: 0.08 },
      { y: 0.14, rx: 0.52, rz: 0.40, frontCrest: 0.12, backCrest: 0.10, sideFlare: 0.08 },
      { y: 0.36, rx: 0.62, rz: 0.46, zOff: 0.04, frontCrest: 0.15, backCrest: 0.12, sideFlare: 0.12 },
      { y: 0.54, rx: 0.72, rz: 0.52, zOff: 0.06, frontCrest: 0.14, backCrest: 0.14, sideFlare: 0.14 },
    ], 8, BASALT_DARK, EMBER_RIM, { aoStrength: 0.30, metallicSpec: 0.22 }));
    this.skel.spine.add(new THREE.Mesh(abdomenGeo, shadedMat));

    // Segmented abdominal bronze rib-lames
    const abLameGeo = trackGeo(buildCurvedPlateGeo(0.74, 0.22, 0.18, 0.05, BRONZE, GOLD_RIM, { taperBot: 0.86, flareOut: 0.04, notchBot: 0.06 }));
    for (let i = 0; i < 2; i++) {
      const lame = new THREE.Mesh(abLameGeo, shadedMat);
      lame.position.set(0, 0.22 + i * 0.20, 0.30 + i * 0.04);
      this.skel.spine.add(lame);
    }

    // Colossal hunched barrel-chested V-tapered obsidian furnace carapace (`chest`)
    const carapaceGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.06, rx: 0.66, rz: 0.48, zOff: 0.04, frontCrest: 0.14, backCrest: 0.14, sideFlare: 0.12 },
      { y: 0.24, rx: 0.84, rz: 0.58, zOff: 0.08, frontCrest: 0.22, backCrest: 0.20, sideFlare: 0.16 },
      { y: 0.58, rx: 1.00, rz: 0.66, zOff: 0.10, frontCrest: 0.26, backCrest: 0.28, sideFlare: 0.18 },
      { y: 0.90, rx: 1.06, rz: 0.64, zOff: 0.08, frontCrest: 0.20, backCrest: 0.34, sideFlare: 0.16 },
      { y: 1.12, rx: 0.88, rz: 0.54, zOff: 0.04, frontCrest: 0.10, backCrest: 0.28, sideFlare: 0.10 },
      { y: 1.24, rx: 0.56, rz: 0.42, zOff: 0.02, backCrest: 0.14 },
    ], 8, OBSIDIAN, EMBER_RIM, { aoStrength: 0.28, metallicSpec: 0.28 }));
    this.skel.chest.add(new THREE.Mesh(carapaceGeo, shadedMat));

    // Twin sweeping curved pectoral bronze-and-gold prow plates framing the furnace chest cavity
    const pecPlateGeo = trackGeo(buildCurvedPlateGeo(0.58, 0.72, 0.20, 0.065, BRONZE, GOLD_RIM, { taperBot: 0.74, flareOut: 0.10, notchBot: 0.08 }));
    const pecL = new THREE.Mesh(pecPlateGeo, shadedMat);
    pecL.position.set(0.42, 0.96, 0.54);
    pecL.rotation.set(-0.14, 0.32, -0.14);
    const pecR = new THREE.Mesh(pecPlateGeo, shadedMat);
    pecR.position.set(-0.42, 0.96, 0.54);
    pecR.rotation.set(-0.14, -0.32, 0.14);
    this.skel.chest.add(pecL, pecR);

    // Recessed glowing molten magma furnace core behind forged iron rib-bars
    const furnaceCavityGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.36, 0.078, 7, 12), FORGED_IRON, EMBER_RIM));
    const furnaceCavity = new THREE.Mesh(furnaceCavityGeo, shadedMat);
    furnaceCavity.position.set(0, 0.58, 0.76);
    furnaceCavity.scale.set(1.06, 1.18, 0.75);

    const furnaceCoreGeo = trackGeo(new THREE.IcosahedronGeometry(0.30, 1));
    const furnaceCore = new THREE.Mesh(furnaceCoreGeo, this.furnaceCoreMat);
    furnaceCore.position.set(0, 0.58, 0.72);
    furnaceCore.scale.set(0.96, 1.12, 0.50);

    const furnaceInnerRingGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.042, 6, 20));
    const furnaceInnerRing = new THREE.Mesh(furnaceInnerRingGeo, this.magmaSeamMat);
    furnaceInnerRing.position.set(0, 0.58, 0.79);
    furnaceInnerRing.scale.set(1.04, 1.14, 1);
    this.skel.chest.add(furnaceCavity, furnaceCore, furnaceInnerRing);

    // 5 curved forged iron rib-bars arching across the glowing magma furnace cavity
    const ribBarGeo = trackGeo(buildCurvedHornGeo(0.74, 0.044, 0, -0.02, 0.14, 6, 5, FORGED_IRON, EMBER_RIM));
    for (let i = -2; i <= 2; i++) {
      const bar = new THREE.Mesh(ribBarGeo, shadedMat);
      bar.position.set(i * 0.13, 0.22, 0.78 - Math.abs(i) * 0.028);
      bar.rotation.z = -i * 0.06;
      this.skel.chest.add(bar);
    }

    // Glowing side magma furnace vents embedded under the pectoral ribs
    const sideVentGeo = trackGeo(buildMagmaBarGeo(0.05, 0.26, 0.05));
    for (const s of [-1, 1] as const) {
      const vent = new THREE.Mesh(sideVentGeo, this.magmaSeamMat);
      vent.position.set(s * 0.74, 0.44, 0.44);
      vent.rotation.set(0.18, s * 0.52, -s * 0.28);
      this.skel.chest.add(vent);
    }

    // Hunched dorsal furnace exhaust chimneys & volcanic spine-ridge horns
    const chimneyGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0, rx: 0.20, rz: 0.20 },
      { y: 0.30, rx: 0.17, rz: 0.17 },
      { y: 0.56, rx: 0.14, rz: 0.14 },
      { y: 0.66, rx: 0.19, rz: 0.19, frontCrest: 0.04, backCrest: 0.04 },
    ], 6, BASALT_DARK, EMBER_RIM, { metallicSpec: 0.25 }));
    const chimneyGlowGeo = trackGeo(new THREE.OctahedronGeometry(0.12, 0));
    const dorsalHornGeo = trackGeo(buildCurvedHornGeo(0.62, 0.085, 0, 0.06, -0.24, 6, 5, OBSIDIAN, EMBER_RIM));

    for (const s of [-1, 1] as const) {
      const chimney = new THREE.Mesh(chimneyGeo, shadedMat);
      chimney.position.set(s * 0.42, 0.94, -0.44);
      chimney.rotation.set(-0.42, 0, -s * 0.26);
      const glow = new THREE.Mesh(chimneyGlowGeo, this.furnaceCoreMat);
      glow.position.set(0, 0.64, 0);
      chimney.add(glow);
      this.skel.chest.add(chimney);
    }
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(dorsalHornGeo, shadedMat);
      sp.position.set(0, 0.34 + i * 0.32, -0.64 - (i === 1 ? 0.08 : 0));
      sp.rotation.x = -0.82 + i * 0.14;
      sp.scale.setScalar(0.75 + i * 0.18);
      this.skel.chest.add(sp);
    }

    // Forged scalloped solar-gold gorget collar rising around the hunched neck
    const gorgetGeo = trackGeo(buildLoftedArmorGeo([
      { y: 1.00, rx: 0.56, rz: 0.48, zOff: 0.06, frontCrest: 0.08, backCrest: 0.14 },
      { y: 1.18, rx: 0.50, rz: 0.44, zOff: 0.08, frontCrest: 0.10, backCrest: 0.18 },
      { y: 1.32, rx: 0.58, rz: 0.50, zOff: 0.08, frontCrest: 0.06, backCrest: 0.22 },
    ], 8, SOLAR_GOLD, GOLD_RIM, { capTop: false, metallicSpec: 0.36 }));
    this.skel.chest.add(new THREE.Mesh(gorgetGeo, shadedMat));

    // ========================================================================
    // 3. MASSIVE ASYMMETRIC TIERED CURVED VOLCANIC PAULDRONS
    // ========================================================================
    // Left Pauldron (+X guard side): Colossal 3-tier volcanic bastion + 3 jagged basalt-gold horns + furnace stacks
    const pauldronLTopGeo = trackGeo(buildCurvedPlateGeo(1.06, 0.68, 0.42, 0.085, OBSIDIAN, EMBER_RIM, { taperBot: 0.94, flareOut: 0.26, notchBot: 0.08 }));
    const pauldronLMidGeo = trackGeo(buildCurvedPlateGeo(0.98, 0.44, 0.34, 0.072, BRONZE, GOLD_RIM, { taperBot: 0.86, flareOut: 0.22, notchBot: 0.10 }));
    const pauldronLTrimGeo = trackGeo(buildCurvedPlateGeo(1.10, 0.22, 0.44, 0.065, SOLAR_GOLD, GOLD_RIM, { taperBot: 0.96, flareOut: 0.16, notchBot: 0.06 }));
    const pauldronMainHornGeo = trackGeo(buildCurvedHornGeo(0.92, 0.135, 0.34, 0.12, -0.22, 7, 6, OBSIDIAN, EMBER_RIM));
    const pauldronGoldTuskGeo = trackGeo(buildCurvedHornGeo(0.66, 0.095, 0.28, 0.08, 0.14, 6, 5, SOLAR_GOLD, GOLD_RIM));

    const pLTop = new THREE.Mesh(pauldronLTopGeo, shadedMat);
    pLTop.position.set(0.06, 0.34, 0);
    pLTop.rotation.set(0, Math.PI * 0.5, 0.24);
    const pLMid = new THREE.Mesh(pauldronLMidGeo, shadedMat);
    pLMid.position.set(0.24, -0.14, 0);
    pLMid.rotation.set(0, Math.PI * 0.5, 0.32);
    const pLTrim = new THREE.Mesh(pauldronLTrimGeo, shadedMat);
    pLTrim.position.set(0.04, 0.38, 0);
    pLTrim.rotation.set(0, Math.PI * 0.5, 0.20);
    const pLSeam = new THREE.Mesh(trackGeo(buildMagmaBarGeo(0.055, 0.40, 0.055)), this.magmaSeamMat);
    pLSeam.position.set(0.50, 0.04, 0);
    pLSeam.rotation.x = Math.PI * 0.5;

    const pLHorn1 = new THREE.Mesh(pauldronMainHornGeo, shadedMat);
    pLHorn1.position.set(0.24, 0.26, -0.06);
    pLHorn1.rotation.set(-0.18, 0, -0.44);
    const pLHorn2 = new THREE.Mesh(pauldronGoldTuskGeo, shadedMat);
    pLHorn2.position.set(0.42, 0.10, 0.22);
    pLHorn2.rotation.set(0.26, 0, -0.96);
    const pLHorn3 = new THREE.Mesh(pauldronGoldTuskGeo, shadedMat);
    pLHorn3.scale.setScalar(0.84);
    pLHorn3.position.set(0.38, 0.14, -0.24);
    pLHorn3.rotation.set(-0.34, 0, -0.88);
    this.skel.pauldronL.add(pLTop, pLMid, pLTrim, pLSeam, pLHorn1, pLHorn2, pLHorn3);

    // Right Pauldron (-X weapon-swing side): Aggressive swept 2-tier forge-dome + sweeping backward horns
    const pauldronRTopGeo = trackGeo(buildCurvedPlateGeo(0.92, 0.58, 0.36, 0.080, OBSIDIAN, EMBER_RIM, { taperBot: 0.88, flareOut: 0.22, notchBot: 0.10 }));
    const pauldronRTrimGeo = trackGeo(buildCurvedPlateGeo(0.96, 0.24, 0.38, 0.062, SOLAR_GOLD, GOLD_RIM, { taperBot: 0.92, flareOut: 0.16, notchBot: 0.06 }));
    const pRTop = new THREE.Mesh(pauldronRTopGeo, shadedMat);
    pRTop.position.set(-0.04, 0.30, 0);
    pRTop.rotation.set(0, -Math.PI * 0.5, -0.24);
    const pRTrim = new THREE.Mesh(pauldronRTrimGeo, shadedMat);
    pRTrim.position.set(-0.02, 0.34, 0);
    pRTrim.rotation.set(0, -Math.PI * 0.5, -0.20);
    const pRSeam = new THREE.Mesh(trackGeo(buildMagmaBarGeo(0.05, 0.34, 0.05)), this.magmaSeamMat);
    pRSeam.position.set(-0.44, 0.02, 0);
    pRSeam.rotation.x = Math.PI * 0.5;

    const pRHorn1 = new THREE.Mesh(pauldronGoldTuskGeo, shadedMat);
    pRHorn1.position.set(-0.24, 0.24, -0.06);
    pRHorn1.rotation.set(-0.24, Math.PI, -0.52);
    const pRHorn2 = new THREE.Mesh(pauldronGoldTuskGeo, shadedMat);
    pRHorn2.scale.setScalar(0.88);
    pRHorn2.position.set(-0.36, 0.06, 0.12);
    pRHorn2.rotation.set(0.14, Math.PI, -1.04);
    this.skel.pauldronR.add(pRTop, pRTrim, pRSeam, pRHorn1, pRHorn2);

    // ========================================================================
    // 4. CROWNED MOLTEN SOLAR GREATHELM + SWEEPING CROWN-SPIKES + T-VISOR
    // ========================================================================
    const neckColGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.28, rz: 0.26 },
      { y: 0.12, rx: 0.24, rz: 0.24 },
      { y: 0.22, rx: 0.26, rz: 0.25 },
    ], 8, BASALT_DARK, EMBER_RIM));
    this.skel.neck.add(new THREE.Mesh(neckColGeo, shadedMat));

    const helmDomeGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.00, rx: 0.24, rz: 0.28, frontCrest: 0.10, backCrest: 0.06 },
      { y: 0.16, rx: 0.30, rz: 0.34, frontCrest: 0.14, backCrest: 0.08, sideFlare: 0.08 },
      { y: 0.34, rx: 0.32, rz: 0.35, frontCrest: 0.15, backCrest: 0.10, sideFlare: 0.10 },
      { y: 0.50, rx: 0.30, rz: 0.33, frontCrest: 0.10, backCrest: 0.12 },
      { y: 0.62, rx: 0.22, rz: 0.26, frontCrest: 0.05, backCrest: 0.08 },
      { y: 0.68, rx: 0.10, rz: 0.14 },
    ], 8, OBSIDIAN, EMBER_RIM, { aoStrength: 0.24, metallicSpec: 0.30 }));

    const crownDiademGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.44, rx: 0.34, rz: 0.37, frontCrest: 0.14, backCrest: 0.10, sideFlare: 0.10 },
      { y: 0.56, rx: 0.37, rz: 0.40, frontCrest: 0.16, backCrest: 0.12, sideFlare: 0.12 },
      { y: 0.61, rx: 0.33, rz: 0.36, frontCrest: 0.11, backCrest: 0.09 },
    ], 8, SOLAR_GOLD, GOLD_RIM, { metallicSpec: 0.38 }));

    const cheekPlateGeo = trackGeo(buildCurvedPlateGeo(0.28, 0.34, 0.10, 0.045, FORGED_IRON, EMBER_RIM, { taperBot: 0.68, flareOut: 0.06, notchBot: 0.06 }));
    const cheekL = new THREE.Mesh(cheekPlateGeo, shadedMat);
    cheekL.position.set(0.22, 0.38, 0.16);
    cheekL.rotation.set(0, 0.72, -0.06);
    const cheekR = new THREE.Mesh(cheekPlateGeo, shadedMat);
    cheekR.position.set(-0.22, 0.38, 0.16);
    cheekR.rotation.set(0, -0.72, 0.06);

    // Blazing white-gold vertical T-visor slit (+Z forward, zero BoxGeometry)
    const visorHGeo = trackGeo(buildMagmaBarGeo(0.036, 0.20, 0.042));
    visorHGeo.rotateZ(Math.PI * 0.5);
    const visorH = new THREE.Mesh(visorHGeo, this.visorMat);
    visorH.position.set(0, 0.36, 0.46);
    const visorVGeo = trackGeo(buildMagmaBarGeo(0.038, 0.18, 0.042));
    const visorV = new THREE.Mesh(visorVGeo, this.visorMat);
    visorV.position.set(0, 0.22, 0.46);

    // Sweeping curved solar crown-spikes (reaching ~4.32 blocks total titan height!)
    const crownCenterHornGeo = trackGeo(buildCurvedHornGeo(0.62, 0.072, 0, 0.06, -0.18, 6, 5, SOLAR_GOLD, GOLD_RIM));
    const crownSideHornGeo = trackGeo(buildCurvedHornGeo(0.56, 0.064, 0.22, 0.04, -0.22, 6, 5, SOLAR_GOLD, GOLD_RIM));
    const crownRearHornGeo = trackGeo(buildCurvedHornGeo(0.46, 0.056, 0.16, 0.02, -0.28, 5, 5, BRONZE, GOLD_RIM));

    const crownCenter = new THREE.Mesh(crownCenterHornGeo, shadedMat);
    crownCenter.position.set(0, 0.54, 0.28);
    crownCenter.rotation.x = 0.18;

    const crownBrowL = new THREE.Mesh(crownSideHornGeo, shadedMat);
    crownBrowL.position.set(0.24, 0.50, 0.20);
    crownBrowL.rotation.set(0.08, 0, -0.26);
    const crownBrowR = new THREE.Mesh(crownSideHornGeo, shadedMat);
    crownBrowR.scale.x = -1;
    crownBrowR.position.set(-0.24, 0.50, 0.20);
    crownBrowR.rotation.set(0.08, 0, 0.26);

    const crownBackL = new THREE.Mesh(crownRearHornGeo, shadedMat);
    crownBackL.position.set(0.26, 0.48, -0.10);
    crownBackL.rotation.set(-0.20, 0, -0.34);
    const crownBackR = new THREE.Mesh(crownRearHornGeo, shadedMat);
    crownBackR.scale.x = -1;
    crownBackR.position.set(-0.26, 0.48, -0.10);
    crownBackR.rotation.set(-0.20, 0, 0.34);

    this.skel.head.add(
      new THREE.Mesh(helmDomeGeo, shadedMat),
      new THREE.Mesh(crownDiademGeo, shadedMat),
      cheekL, cheekR, visorH, visorV,
      crownCenter, crownBrowL, crownBrowR, crownBackL, crownBackR,
    );

    // ========================================================================
    // 5. DUAL HOVERING COUNTER-ROTATING MOLTEN FORGE-CHAIN HALOS (`backMount`)
    // ========================================================================
    const chainMainRingGeo = trackGeo(new THREE.TorusGeometry(1.04, 0.058, 6, 30));
    const chainOuterFrameGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(1.16, 0.036, 5, 24), OBSIDIAN, EMBER_RIM));
    const chainLinkGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.17, 0.048, 5, 10), FORGED_IRON, EMBER_RIM));
    const chainEmberGeo = trackGeo(new THREE.OctahedronGeometry(0.10, 0));
    const haloTalonGeo = trackGeo(buildCurvedHornGeo(0.38, 0.055, 0.06, 0.04, 0.04, 5, 5, SOLAR_GOLD, GOLD_RIM));

    const populateChainRing = (ringGrp: THREE.Group, xOff: number, yOff: number, zOff: number, tiltZ: number): void => {
      ringGrp.position.set(xOff, yOff, zOff);
      ringGrp.rotation.set(0.24, xOff > 0 ? -0.34 : 0.34, tiltZ);
      ringGrp.add(new THREE.Mesh(chainMainRingGeo, this.chainGlowMat));
      ringGrp.add(new THREE.Mesh(chainOuterFrameGeo, shadedMat));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const cx = Math.cos(a) * 1.04;
        const cy = Math.sin(a) * 1.04;
        const link = new THREE.Mesh(chainLinkGeo, shadedMat);
        link.position.set(cx, cy, 0);
        link.rotation.set(i % 2 === 0 ? 0 : Math.PI * 0.5, 0, a);
        ringGrp.add(link);
        if (i % 2 === 0) {
          const gem = new THREE.Mesh(chainEmberGeo, this.furnaceCoreMat);
          gem.position.set(cx, cy, 0.04);
          ringGrp.add(gem);
        }
        if (i % 3 === 0) {
          const talon = new THREE.Mesh(haloTalonGeo, shadedMat);
          talon.position.set(Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0);
          talon.rotation.z = a - Math.PI * 0.5;
          ringGrp.add(talon);
        }
      }
    };
    populateChainRing(this.chainRingL, 0.96, 0.54, -0.32, 0.24);
    populateChainRing(this.chainRingR, -0.96, 0.54, -0.32, -0.24);

    // Central high solar-forge halo arc behind the greathelm (flares brightly in Phase 2)
    const centerRingGeo = trackGeo(new THREE.TorusGeometry(0.76, 0.036, 6, 24));
    this.centerHalo.position.set(0, 0.92, -0.26);
    this.centerHalo.add(new THREE.Mesh(centerRingGeo, this.chainGlowMat));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const ray = new THREE.Mesh(haloTalonGeo, shadedMat);
      ray.scale.setScalar(0.82);
      ray.position.set(Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0);
      ray.rotation.z = a - Math.PI * 0.5;
      this.centerHalo.add(ray);
    }
    this.skel.backMount.add(this.chainRingL, this.chainRingR, this.centerHalo);

    // ========================================================================
    // 6. HEAVY SCORCHED GOLD-TRIMMED CINDER-MANTLE (`cape1 -> cape2 -> cape3`)
    // ========================================================================
    const capeSeg1Geo = trackGeo(buildClothSegmentGeo(1.26, 1.48, 0.80, MANTLE_CLOTH, MANTLE_TRIM, { tattered: false, pleatDepth: 0.075, hemGlow: false }));
    const capeSeg2Geo = trackGeo(buildClothSegmentGeo(1.46, 1.68, 0.78, MANTLE_CLOTH, MANTLE_TRIM, { tattered: false, pleatDepth: 0.085, hemGlow: false }));
    const capeSeg3Geo = trackGeo(buildClothSegmentGeo(1.66, 1.92, 0.84, MANTLE_CLOTH, MANTLE_TRIM, { tattered: true, pleatDepth: 0.095, hemGlow: true }));
    const mantleClaspGeo = trackGeo(buildCurvedPlateGeo(1.32, 0.22, 0.16, 0.055, SOLAR_GOLD, GOLD_RIM, { taperBot: 0.92, flareOut: 0.06, notchBot: 0.04 }));
    const mantleClasp = new THREE.Mesh(mantleClaspGeo, shadedMat);
    mantleClasp.rotation.y = Math.PI;
    mantleClasp.position.set(0, 0.08, -0.06);

    this.skel.cape1.add(mantleClasp, new THREE.Mesh(capeSeg1Geo, clothMat));
    this.skel.cape2.add(new THREE.Mesh(capeSeg2Geo, clothMat));
    this.skel.cape3.add(new THREE.Mesh(capeSeg3Geo, clothMat));

    // ========================================================================
    // 7. THICK POWERFUL TAPERED JUGGERNAUT LEGS (`hip -> knee -> ankle`)
    // ========================================================================
    const thighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -SOLAR_PROPS.thighLen, rx: 0.22, rz: 0.24, frontCrest: 0.06 },
      { y: -SOLAR_PROPS.thighLen * 0.70, rx: 0.28, rz: 0.30, frontCrest: 0.08, sideFlare: 0.08 },
      { y: -SOLAR_PROPS.thighLen * 0.36, rx: 0.34, rz: 0.36, frontCrest: 0.10, backCrest: 0.06, sideFlare: 0.12 },
      { y: -SOLAR_PROPS.thighLen * 0.08, rx: 0.32, rz: 0.34, frontCrest: 0.06 },
      { y: 0.06, rx: 0.24, rz: 0.26 },
    ], 8, OBSIDIAN, EMBER_RIM, { aoStrength: 0.28, metallicSpec: 0.24 }));

    const thighPlateGeo = trackGeo(buildCurvedPlateGeo(0.42, 0.56, 0.15, 0.055, BRONZE, GOLD_RIM, { taperBot: 0.72, flareOut: 0.10, notchBot: 0.08 }));
    const kneeCopGeo = trackGeo(buildCurvedPlateGeo(0.38, 0.34, 0.16, 0.06, SOLAR_GOLD, GOLD_RIM, { taperBot: 0.76, flareOut: 0.08, notchBot: 0.08 }));
    const kneeFangGeo = trackGeo(buildCurvedHornGeo(0.34, 0.062, 0, 0.05, 0.16, 5, 5, SOLAR_GOLD, GOLD_RIM));

    const shinGeo = trackGeo(buildLoftedArmorGeo([
      { y: -SOLAR_PROPS.shinLen, rx: 0.20, rz: 0.24, frontCrest: 0.06 },
      { y: -SOLAR_PROPS.shinLen * 0.65, rx: 0.28, rz: 0.32, frontCrest: 0.12, backCrest: 0.08, sideFlare: 0.10 },
      { y: -SOLAR_PROPS.shinLen * 0.28, rx: 0.30, rz: 0.34, frontCrest: 0.14, backCrest: 0.10, sideFlare: 0.12 },
      { y: -0.02, rx: 0.24, rz: 0.26, frontCrest: 0.08 },
      { y: 0.08, rx: 0.20, rz: 0.22 },
    ], 8, BASALT_DARK, EMBER_RIM, { aoStrength: 0.28, metallicSpec: 0.26 }));

    const greaveShieldGeo = trackGeo(buildCurvedPlateGeo(0.36, 0.58, 0.14, 0.055, FORGED_IRON, GOLD_RIM, { taperBot: 0.74, flareOut: 0.12, notchBot: 0.08 }));
    const greaveSeamGeo = trackGeo(buildMagmaBarGeo(0.032, 0.22, 0.032));

    // Clawed War-Sabaton (sloped armored boot + curved instep + 3 gilded claws + heel spur)
    const sabatonGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.22, rx: 0.26, rz: 0.38, zOff: 0.14, frontCrest: 0.12, backCrest: 0.08, sideFlare: 0.08 },
      { y: -0.10, rx: 0.24, rz: 0.34, zOff: 0.12, frontCrest: 0.10, backCrest: 0.06 },
      { y: 0.02, rx: 0.20, rz: 0.24, zOff: 0.04, frontCrest: 0.06 },
    ], 8, OBSIDIAN, EMBER_RIM, { aoStrength: 0.30, metallicSpec: 0.28 }));
    const sabatonInstepGeo = trackGeo(buildCurvedPlateGeo(0.34, 0.26, 0.12, 0.05, SOLAR_GOLD, GOLD_RIM, { taperBot: 0.82, flareOut: 0.06, notchBot: 0.04 }));
    const toeClawGeo = trackGeo(buildCurvedHornGeo(0.24, 0.045, 0, -0.04, 0.14, 4, 4, SOLAR_GOLD, GOLD_RIM));

    const buildLeg = (hip: THREE.Group, knee: THREE.Group, ankle: THREE.Group, side: -1 | 1): void => {
      hip.add(new THREE.Mesh(thighGeo, shadedMat));
      const tPlate = new THREE.Mesh(thighPlateGeo, shadedMat);
      tPlate.position.set(side * 0.18, -0.10, 0.12);
      tPlate.rotation.y = side * 0.88;
      hip.add(tPlate);

      knee.add(new THREE.Mesh(shinGeo, shadedMat));
      const kCop = new THREE.Mesh(kneeCopGeo, shadedMat);
      kCop.position.set(0, 0.16, 0.22);
      const kFang = new THREE.Mesh(kneeFangGeo, shadedMat);
      kFang.position.set(0, 0.04, 0.30);
      kFang.rotation.x = 0.62;
      const gShield = new THREE.Mesh(greaveShieldGeo, shadedMat);
      gShield.position.set(0, -0.08, 0.22);
      const gSeam = new THREE.Mesh(greaveSeamGeo, this.magmaSeamMat);
      gSeam.position.set(0, -0.34, 0.34);
      knee.add(kCop, kFang, gShield, gSeam);

      ankle.add(new THREE.Mesh(sabatonGeo, shadedMat));
      const instep = new THREE.Mesh(sabatonInstepGeo, shadedMat);
      instep.position.set(0, 0.02, 0.24);
      instep.rotation.x = -0.78;
      ankle.add(instep);
      for (const cx of [-0.14, 0, 0.14]) {
        const claw = new THREE.Mesh(toeClawGeo, shadedMat);
        claw.position.set(cx, -0.14, 0.44 - Math.abs(cx) * 0.35);
        claw.rotation.set(Math.PI * 0.44, cx * 0.9, 0);
        ankle.add(claw);
      }
      const heelSpur = new THREE.Mesh(toeClawGeo, shadedMat);
      heelSpur.scale.setScalar(0.80);
      heelSpur.position.set(0, -0.12, -0.22);
      heelSpur.rotation.x = -Math.PI * 0.48;
      ankle.add(heelSpur);
    };
    buildLeg(this.skel.hipL, this.skel.kneeL, this.skel.ankleL, 1);
    buildLeg(this.skel.hipR, this.skel.kneeR, this.skel.ankleR, -1);

    // ========================================================================
    // 8. THICK TAPERED GAUNTLETED ARMS (`shoulder -> elbow -> wrist`)
    // ========================================================================
    const upperArmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -SOLAR_PROPS.upperArmLen, rx: 0.20, rz: 0.22 },
      { y: -SOLAR_PROPS.upperArmLen * 0.56, rx: 0.28, rz: 0.30, sideFlare: 0.10 },
      { y: -SOLAR_PROPS.upperArmLen * 0.16, rx: 0.30, rz: 0.31, sideFlare: 0.12 },
      { y: 0.08, rx: 0.24, rz: 0.24 },
    ], 8, OBSIDIAN, EMBER_RIM, { aoStrength: 0.28, metallicSpec: 0.24 }));

    const forearmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -SOLAR_PROPS.forearmLen, rx: 0.22, rz: 0.24, frontCrest: 0.06 },
      { y: -SOLAR_PROPS.forearmLen * 0.60, rx: 0.30, rz: 0.32, frontCrest: 0.08, backCrest: 0.08, sideFlare: 0.14 },
      { y: -SOLAR_PROPS.forearmLen * 0.20, rx: 0.28, rz: 0.30, backCrest: 0.08, sideFlare: 0.12 },
      { y: 0.06, rx: 0.22, rz: 0.24 },
    ], 8, FORGED_IRON, EMBER_RIM, { aoStrength: 0.28, metallicSpec: 0.28 }));

    const elbowCopGeo = trackGeo(buildCurvedPlateGeo(0.34, 0.28, 0.14, 0.055, SOLAR_GOLD, GOLD_RIM, { taperBot: 0.74, flareOut: 0.08, notchBot: 0.08 }));
    const elbowSpurGeo = trackGeo(buildCurvedHornGeo(0.38, 0.062, 0, 0.04, -0.18, 5, 5, SOLAR_GOLD, GOLD_RIM));
    const vambraceShieldGeo = trackGeo(buildCurvedPlateGeo(0.36, 0.52, 0.15, 0.055, BRONZE, GOLD_RIM, { taperBot: 0.80, flareOut: 0.14, notchBot: 0.08 }));
    const wristCuffGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.06, rx: 0.25, rz: 0.27, sideFlare: 0.10 },
      { y: 0.06, rx: 0.28, rz: 0.30, sideFlare: 0.12 },
    ], 8, SOLAR_GOLD, GOLD_RIM, { metallicSpec: 0.36 }));
    const fistGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.24, rx: 0.18, rz: 0.20, frontCrest: 0.06 },
      { y: -0.12, rx: 0.22, rz: 0.24, frontCrest: 0.08, sideFlare: 0.08 },
      { y: 0.00, rx: 0.19, rz: 0.20 },
    ], 8, OBSIDIAN, EMBER_RIM, { aoStrength: 0.26, metallicSpec: 0.26 }));
    const knuckleSpikeGeo = trackGeo(buildCurvedHornGeo(0.18, 0.036, 0, -0.02, 0.08, 4, 4, SOLAR_GOLD, GOLD_RIM));

    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, wrist: THREE.Group, side: -1 | 1): void => {
      shoulder.add(new THREE.Mesh(upperArmGeo, shadedMat));

      elbow.add(new THREE.Mesh(forearmGeo, shadedMat));
      const eCop = new THREE.Mesh(elbowCopGeo, shadedMat);
      eCop.position.set(0, 0.12, -0.22);
      eCop.rotation.y = Math.PI;
      const eSpur = new THREE.Mesh(elbowSpurGeo, shadedMat);
      eSpur.position.set(0, 0.02, -0.26);
      eSpur.rotation.x = -0.92;
      const vShield = new THREE.Mesh(vambraceShieldGeo, shadedMat);
      vShield.position.set(side * 0.22, -0.10, 0);
      vShield.rotation.y = side * Math.PI * 0.5;
      const vSeam = new THREE.Mesh(trackGeo(buildMagmaBarGeo(0.030, 0.22, 0.030)), this.magmaSeamMat);
      vSeam.position.set(side * 0.34, -0.34, 0.04);
      elbow.add(eCop, eSpur, vShield, vSeam);

      wrist.add(new THREE.Mesh(wristCuffGeo, shadedMat));
      wrist.add(new THREE.Mesh(fistGeo, shadedMat));
      for (const kz of [-0.08, 0.08]) {
        const kSpike = new THREE.Mesh(knuckleSpikeGeo, shadedMat);
        kSpike.position.set(side * 0.20, -0.14, kz);
        kSpike.rotation.z = -side * Math.PI * 0.5;
        wrist.add(kSpike);
      }
    };
    buildArm(this.skel.shoulderL, this.skel.elbowL, this.skel.wristL, 1);
    buildArm(this.skel.shoulderR, this.skel.elbowR, this.skel.wristR, -1);

    // ========================================================================
    // 9. COLOSSAL 5.4-BLOCK TWIN-HEADED SCULPTED OBSIDIAN & MAGMA WARHAMMER
    // ========================================================================
    // Pommel spike (-1.65..-1.15) + forged haft (-1.15..+2.35) + twin anvil head (+2.35..+3.25) + crown pike (+3.25..+3.75) = 5.40 blocks!
    this.skel.weaponMount.position.set(0, -0.14, 0.08);

    const shaftGeo = trackGeo(buildLoftedArmorGeo([
      { y: -1.16, rx: 0.115, rz: 0.115 },
      { y: -0.60, rx: 0.095, rz: 0.095 },
      { y: 0.10, rx: 0.105, rz: 0.105 },
      { y: 1.00, rx: 0.100, rz: 0.100 },
      { y: 1.80, rx: 0.125, rz: 0.130, frontCrest: 0.03, backCrest: 0.03 },
      { y: 2.38, rx: 0.175, rz: 0.200, frontCrest: 0.06, backCrest: 0.06 },
    ], 8, BASALT_DARK, EMBER_RIM, { aoStrength: 0.24, metallicSpec: 0.28 }));

    const gripCollarGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.138, 0.034, 6, 12), SOLAR_GOLD, GOLD_RIM));
    const pommelBellGeo = trackGeo(buildLoftedArmorGeo([
      { y: -1.32, rx: 0.12, rz: 0.12 },
      { y: -1.18, rx: 0.19, rz: 0.19, sideFlare: 0.10 },
      { y: -1.08, rx: 0.14, rz: 0.14 },
    ], 8, SOLAR_GOLD, GOLD_RIM, { metallicSpec: 0.36 }));
    const pommelSpikeGeo = trackGeo(buildCurvedHornGeo(0.40, 0.095, 0, -0.02, 0.04, 5, 5, SOLAR_GOLD, GOLD_RIM));

    const hammerHeadGeo = trackGeo(buildCrucibleAnvilHeadGeo(1.02, 0.44, 0.50, OBSIDIAN, EMBER_RIM));
    const forgeClampGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.10, rx: 0.49, rz: 0.55, frontCrest: 0.06, backCrest: 0.06, sideFlare: 0.08 },
      { y: 0.00, rx: 0.52, rz: 0.58, frontCrest: 0.08, backCrest: 0.08, sideFlare: 0.10 },
      { y: 0.10, rx: 0.49, rz: 0.55, frontCrest: 0.06, backCrest: 0.06, sideFlare: 0.08 },
    ], 8, SOLAR_GOLD, GOLD_RIM, { metallicSpec: 0.38 }));
    forgeClampGeo.rotateX(Math.PI * 0.5);
    forgeClampGeo.computeVertexNormals();
    bakeSculptedGeo(forgeClampGeo, SOLAR_GOLD, GOLD_RIM, { metallicSpec: 0.38 });

    const anvilFangGeo = trackGeo(buildCurvedHornGeo(0.56, 0.082, 0, 0.04, 0.20, 6, 5, SOLAR_GOLD, GOLD_RIM));

    // Recessed molten magma impact faces (octagonal beveled slabs, zero BoxGeometry)
    const magmaFaceGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.03, rx: 0.34, rz: 0.38 },
      { y: 0.03, rx: 0.28, rz: 0.32 },
    ], 8, [1, 1, 1], [1, 1, 1], { aoStrength: 0, metallicSpec: 0 }));
    magmaFaceGeo.rotateX(Math.PI * 0.5);

    const magmaVeinGeo = trackGeo(buildMagmaBarGeo(0.47, 0.88, 0.075));
    magmaVeinGeo.rotateX(Math.PI * 0.5);
    const haftConduitGeo = trackGeo(buildMagmaBarGeo(0.036, 0.62, 0.036));
    const headCoreRingGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.056, 6, 24));
    const coreNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.095, 0));

    const crownPikeGeo = trackGeo(buildLoftedArmorGeo([
      { y: 3.16, rx: 0.24, rz: 0.32, frontCrest: 0.08, backCrest: 0.08 },
      { y: 3.40, rx: 0.16, rz: 0.22, frontCrest: 0.06, backCrest: 0.06 },
      { y: 3.76, rx: 0.02, rz: 0.03 },
    ], 6, SOLAR_GOLD, GOLD_RIM, { metallicSpec: 0.40 }));

    this.skel.weaponMount.add(new THREE.Mesh(shaftGeo, shadedMat));
    for (let i = 0; i < 4; i++) {
      const collar = new THREE.Mesh(gripCollarGeo, shadedMat);
      collar.position.set(0, -0.84 + i * 0.96, 0);
      collar.rotation.x = Math.PI * 0.5;
      this.skel.weaponMount.add(collar);
    }
    const haftConduit = new THREE.Mesh(haftConduitGeo, this.hammerMagmaMat);
    haftConduit.position.set(0, 1.56, 0.13);
    this.skel.weaponMount.add(haftConduit);

    this.skel.weaponMount.add(new THREE.Mesh(pommelBellGeo, shadedMat));
    const pommelSpike = new THREE.Mesh(pommelSpikeGeo, shadedMat);
    pommelSpike.position.set(0, -1.26, 0);
    pommelSpike.rotation.x = Math.PI;
    this.skel.weaponMount.add(pommelSpike);

    const headCenterY = 2.80;
    const headBlock = new THREE.Mesh(hammerHeadGeo, shadedMat);
    headBlock.position.set(0, headCenterY, 0);
    const clampFwd = new THREE.Mesh(forgeClampGeo, shadedMat);
    clampFwd.position.set(0, headCenterY, 0.58);
    const clampBack = new THREE.Mesh(forgeClampGeo, shadedMat);
    clampBack.position.set(0, headCenterY, -0.58);

    // 4 curved anvil-fangs framing the twin crucible heads
    for (const sz of [-1, 1] as const) {
      const fangTop = new THREE.Mesh(anvilFangGeo, shadedMat);
      fangTop.position.set(0, headCenterY + 0.42, sz * 0.64);
      fangTop.rotation.x = sz * 0.64;
      const fangBot = new THREE.Mesh(anvilFangGeo, shadedMat);
      fangBot.scale.setScalar(0.84);
      fangBot.position.set(0, headCenterY - 0.40, sz * 0.62);
      fangBot.rotation.x = Math.PI - sz * 0.68;
      this.skel.weaponMount.add(fangTop, fangBot);
    }

    const magmaFaceFwd = new THREE.Mesh(magmaFaceGeo, this.hammerMagmaMat);
    magmaFaceFwd.position.set(0, headCenterY, 1.03);
    const magmaFaceBack = new THREE.Mesh(magmaFaceGeo, this.hammerMagmaMat);
    magmaFaceBack.position.set(0, headCenterY, -1.03);
    magmaFaceBack.rotation.y = Math.PI;
    const magmaVein = new THREE.Mesh(magmaVeinGeo, this.hammerMagmaMat);
    magmaVein.position.set(0, headCenterY, 0);

    // Spinning molten crucible containment ring around warhammer core
    this.hammerCoreRing = new THREE.Mesh(headCoreRingGeo, this.hammerCoreMat);
    this.hammerCoreRing.position.set(0, headCenterY, 0);
    this.hammerCoreRing.rotation.y = Math.PI * 0.5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const node = new THREE.Mesh(coreNodeGeo, this.furnaceCoreMat);
      node.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0);
      this.hammerCoreRing.add(node);
    }

    const crownPike = new THREE.Mesh(crownPikeGeo, shadedMat);

    // 4-point HDR solar flare glint at the crucible core
    const gH = new THREE.Mesh(trackGeo(buildSolarGlintGeo(3.2, 0.32)), this.glintMat);
    const gV = new THREE.Mesh(trackGeo(buildSolarGlintGeo(2.6, 0.26)), this.glintMat);
    gV.rotation.z = Math.PI * 0.5;
    this.hammerGlint.add(gH, gV);
    this.hammerGlint.position.set(0, headCenterY, 0.56);
    this.hammerGlint.scale.setScalar(0.001);
    this.hammerGlint.visible = false;

    // Live world-space WeaponTrailRibbon anchors spanning the massive crucible anvil head
    this.trailBase.position.set(0, 1.85, 0.28);
    this.trailTip.position.set(0, 3.68, 0.86);

    this.skel.weaponMount.add(
      headBlock, clampFwd, clampBack, magmaFaceFwd, magmaFaceBack,
      magmaVein, this.hammerCoreRing, crownPike, this.hammerGlint,
      this.trailBase, this.trailTip,
    );

    // Sculpted Golden Vulnerability Fracture Halo attached to chest (shown during stagger-break kneel)
    const staggerDarkMat = trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.04, 0.03, 0.06),
      transparent: true,
      opacity: 0.88,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    const staggerDarkRingGeo = trackGeo(new THREE.TorusGeometry(0.76, 0.058, 6, 18));
    const staggerRuneRingGeo = trackGeo(new THREE.TorusGeometry(0.76, 0.022, 6, 24));
    const staggerShardGeo = trackGeo(new THREE.ConeGeometry(0.072, 0.28, 4));
    this.staggerFractureHalo.name = 'staggerFractureHalo';
    this.staggerFractureHalo.position.set(0, 1.44, 0.78);
    this.staggerFractureHalo.rotation.x = -1.04;
    this.staggerFractureHalo.visible = false;
    this.staggerFractureHalo.add(
      new THREE.Mesh(staggerDarkRingGeo, staggerDarkMat),
      new THREE.Mesh(staggerRuneRingGeo, this.staggerGoldMat),
      this.staggerFractureShards,
    );
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const shard = new THREE.Mesh(staggerShardGeo, this.staggerGoldMat);
      shard.position.set(Math.cos(ang) * 0.82, Math.sin(ang) * 0.82, (i % 2 === 0 ? 0.03 : -0.03));
      shard.rotation.z = ang - Math.PI * 0.5;
      shard.scale.set(1, i % 2 === 0 ? 1.08 : 0.82, 0.72);
      this.staggerFractureShards.add(shard);
    }
    this.skel.chest.add(this.staggerFractureHalo);

    // Dark charred obsidian-ember core + blazing molten solar-gold HDR rim ribbon (strictly <= 1.8)
    this.weaponTrail = new WeaponTrailRibbon(
      scene,
      [0.06, 0.015, 0.008],
      [1.68, 0.72, 0.14],
      24,
      0.26,
    );

    // Mount rig as first child of `this.group`
    this.group.add(this.skel.rig);
    this.group.traverse((obj) => { obj.frustumCulled = false; });
    this.scene.add(this.group);

    // Snap immediately into weighty combat idle pose so first visible frame is never T-posed
    applyBossPose(this.skel, this.buildIdlePose(0, 0, 0), 0, 0, 0, 0);
  }

  get mobId(): number {
    return this._mobId;
  }

  get active(): boolean {
    return this._active;
  }

  get phase(): number {
    return this._phase;
  }

  get atkState(): number {
    return this._atkState;
  }

  get stagger(): number {
    return this._stagger;
  }

  setStagger(amount: number): void {
    this._stagger = clamp(amount, 0, 1);
    if (this._stagger <= 0 && this._atkState !== 6) {
      this.staggerBlend = 0;
      this.staggerFractureHalo.visible = false;
    }
  }

  hide(): void {
    this._active = false;
    this._mobId = -1;
    this._atkState = 0;
    this._stagger = 0;
    this.staggerBlend = 0;
    this.atkTimer = 0;
    this.moveSpeed = 0;
    this.coronaSpin = 0;
    this.staggerFractureHalo.visible = false;
    this.group.visible = false;
    this.weaponTrail.clear();
  }

  sync(
    active: boolean,
    mobId: number,
    phase: number,
    atkState: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    hp: number,
    maxHp: number,
    stagger?: number,
  ): void {
    if (this.disposed) return;

    const wasActive = this._active;
    this._active = active;
    this._mobId = active ? mobId : -1;
    this._phase = phase;
    this._hp = hp;
    this._maxHp = Math.max(1, maxHp);
    this.syncedX = x;
    this.syncedY = y;
    this.syncedZ = z;
    this.syncedYaw = yaw;

    if (!active) {
      this.hide();
      return;
    }

    if (stagger !== undefined) {
      this._stagger = clamp(stagger, 0, 1);
    }

    if (atkState !== this._atkState) {
      this._atkState = atkState;
      this.atkTimer = 0;
      if (atkState !== 5) this.coronaSpin = 0;
    }

    if (!wasActive) {
      this.curX = x;
      this.curY = y;
      this.curZ = z;
      this.curYaw = yaw;
      this.group.position.set(x, y, z);
      this.group.rotation.y = yaw;
      this.phase2Blend = phase >= 2 ? 1 : 0;
      this.weaponTrail.clear();
    }

    this.group.visible = true;
  }

  /** Builds the heavy, menacing wide-legged warlord idle & stomping march pose. */
  private buildIdlePose(time: number, speedK: number, p2: number) {
    const pose = createNeutralPose();
    const breath = Math.sin(time * (1.85 + p2 * 0.75));
    const s = Math.sin(this.stridePhase);
    const c = Math.cos(this.stridePhase);

    // Heavy stomping stride knee lifts & grounded weight transfer
    const liftL = Math.max(0, s) * speedK;
    const liftR = Math.max(0, -s) * speedK;
    const stompBob = Math.abs(s) * 0.09 * speedK;

    pose.rigY = 0.02 + stompBob + p2 * 0.08;
    pose.rigRx = 0.04 + speedK * 0.08;
    pose.pelvisDrop = -0.06 - (1 - Math.abs(s)) * 0.05 * speedK + breath * 0.02;
    pose.pelvisRx = 0.04 + speedK * 0.05;
    pose.pelvisRy = -0.10 + s * 0.14 * speedK;
    pose.pelvisRz = c * 0.06 * speedK;

    // Hunched heavy volcanic furnace torso breathing + stride counter-roll
    pose.spineRx = 0.10 + breath * 0.024 + speedK * 0.05;
    pose.spineRy = -0.06 - s * 0.09 * speedK;
    pose.spineRz = -c * 0.05 * speedK;

    pose.chestRx = 0.12 + breath * 0.036;
    pose.chestRy = -0.14 - s * 0.12 * speedK;
    pose.chestRz = -c * 0.04 * speedK;

    // Menacing lowered brow glaring forward
    pose.headRx = -0.16 - breath * 0.03;
    pose.headRy = 0.22 + Math.sin(time * 0.85) * 0.08;

    // Wide-legged heavy warlord stance with solid bent knees
    pose.hipLRx = -0.22 + s * 0.44 * speedK - liftL * 0.22;
    pose.hipLRy = 0.18;
    pose.hipLRz = 0.14;
    pose.kneeLRx = 0.34 + liftL * 0.56 + Math.max(0, -s) * 0.10 * speedK;
    pose.ankleLRx = -(pose.hipLRx + pose.kneeLRx) * 0.65;

    pose.hipRRx = -0.08 - s * 0.44 * speedK - liftR * 0.22;
    pose.hipRRy = -0.22;
    pose.hipRRz = -0.16;
    pose.kneeRRx = 0.32 + liftR * 0.56 + Math.max(0, s) * 0.10 * speedK;
    pose.ankleRRx = -(pose.hipRRx + pose.kneeRRx) * 0.65;

    // Right arm: braced low-ready / diagonal poise gripping the colossal 5.4-block warhammer
    pose.shRRx = -0.22 + breath * 0.04 + s * 0.18 * speedK;
    pose.shRRy = -0.18;
    pose.shRRz = -0.26;
    pose.elRRx = -0.68 - breath * 0.04;
    pose.elRRz = 0.10;
    pose.wrRRx = 0.16;
    pose.wrRRz = -0.12;
    pose.weaponRx = 0.78 + breath * 0.03;
    pose.weaponRy = 0.08;
    pose.weaponRz = -0.24;

    // Left armored gauntlet: coiled battle-guard
    pose.shLRx = -0.32 - s * 0.34 * speedK;
    pose.shLRy = 0.16;
    pose.shLRz = 0.28;
    pose.elLRx = -0.78 - Math.max(0, -s) * 0.20 * speedK;
    pose.elLRz = -0.14;
    pose.wrLRy = -0.24;

    pose.capeLift = 0.24 + p2 * 0.14;
    pose.capeWaveAmp = 0.07 + p2 * 0.04;
    return pose;
  }

  update(
    dt: number,
    time: number,
    follow?: {
      x?: number;
      y?: number;
      z?: number;
      yaw?: number;
      stagger?: number;
      staggered?: boolean;
      stun?: number;
      postureBroken?: boolean;
    } | null,
  ): void {
    if (this.disposed || !this._active) {
      if (this.group.visible) this.group.visible = false;
      this.weaponTrail.clear();
      return;
    }

    const step = Math.max(0, Math.min(0.1, dt));
    this.atkTimer += step;

    const tx = typeof follow?.x === 'number' ? follow.x : this.syncedX;
    const ty = typeof follow?.y === 'number' ? follow.y : this.syncedY;
    const tz = typeof follow?.z === 'number' ? follow.z : this.syncedZ;
    const tyaw = typeof follow?.yaw === 'number' ? follow.yaw : this.syncedYaw;

    // Stagger-break / posture-broken state resolution
    let rawStagger = this._stagger;
    if (this._atkState === 6) rawStagger = 1;
    if (follow) {
      if (typeof follow.stagger === 'number') rawStagger = Math.max(rawStagger, clamp(follow.stagger, 0, 1));
      if (typeof follow.stun === 'number') rawStagger = Math.max(rawStagger, clamp(follow.stun, 0, 1));
      if (follow.staggered || follow.postureBroken) rawStagger = 1;
    }
    this.staggerBlend = lerp(this.staggerBlend, rawStagger, step > 0 ? 1 - Math.exp(-14 * step) : 1);

    const posAlpha = step > 0 ? 1 - Math.exp(-15 * step) : 1;
    const yawAlpha = step > 0 ? 1 - Math.exp(-13 * step) : 1;
    const prevX = this.curX;
    const prevZ = this.curZ;
    this.curX = lerp(this.curX, tx, posAlpha);
    this.curY = lerp(this.curY, ty, posAlpha);
    this.curZ = lerp(this.curZ, tz, posAlpha);
    this.curYaw = lerpAngle(this.curYaw, tyaw, yawAlpha);

    const instSpeed = step > 1e-4 ? Math.hypot(this.curX - prevX, this.curZ - prevZ) / step : 0;
    this.moveSpeed = lerp(this.moveSpeed, instSpeed, step > 0 ? 1 - Math.exp(-10 * step) : 1);
    const speedK = clamp(this.moveSpeed / 5.2, 0, 1);
    this.stridePhase += step * (2.0 + speedK * 4.4);

    this.group.visible = true;
    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.y = this.curYaw;

    // Smooth Phase-2 blazing solar overdrive blend
    const p2Target = this._phase >= 2 ? 1 : 0;
    this.phase2Blend = lerp(this.phase2Blend, p2Target, step > 0 ? 1 - Math.exp(-5 * step) : 1);
    const p2 = this.phase2Blend;
    const lowHpRage = clamp(1 - this._hp / this._maxHp, 0, 1);

    let pose = this.buildIdlePose(time, speedK, p2);
    let stiffness = 17;
    let energyBoost = 1.0 + p2 * 0.38 + lowHpRage * 0.15;
    let chainSpeed = 1.35 + p2 * 2.2;
    let chainScale = 1.0 + p2 * 0.22 + Math.sin(time * (2.6 + p2 * 2.4)) * 0.05;
    let showGlint = false;
    let glintScale = 1.0;
    let trailEmitting = false;

    if (rawStagger > 0.05 || this._atkState === 6) {
      // Articulated Stagger-Break / Posture-Broken Kneel Pose with high-frequency micro-tremor
      const tremor = Math.sin(time * 34) * 0.045 + Math.sin(time * 53) * 0.03;
      const lateralTremor = Math.cos(time * 43) * 0.032;
      pose = createNeutralPose();
      pose.rigY = 0;
      pose.rigRx = 0.04;
      pose.pelvisDrop = -0.36;
      pose.pelvisRx = 0.22;
      pose.pelvisRy = -0.08;
      pose.spineRx = 0.36 + tremor;
      pose.spineRz = lateralTremor;
      pose.chestRx = 0.42 + tremor * 0.85;
      pose.chestRy = -0.06;
      pose.chestRz = -lateralTremor * 0.8;
      pose.headRx = 0.44 + tremor * 1.15;
      pose.headRy = lateralTremor * 1.4;

      // Grounded asymmetric kneel legs: planted left boot & floor-kissing right knee
      pose.hipLRx = -1.60;
      pose.hipLRy = 0.16;
      pose.hipLRz = 0.16;
      pose.kneeLRx = 1.36;
      pose.ankleLRx = -0.02;

      pose.hipRRx = 0.50;
      pose.hipRRy = -0.16;
      pose.hipRRz = -0.14;
      pose.kneeRRx = 1.18;
      pose.ankleRRx = 0.46;

      // Colossal Crucible Warhammer splayed diagonally outward/back above the arena floor (zero floor clipping)
      pose.shRRx = 0.12 + tremor * 0.9;
      pose.shRRy = -0.28;
      pose.shRRz = -0.46;
      pose.elRRx = -0.78;
      pose.wrRRx = -0.06;
      pose.weaponRx = -0.72;
      pose.weaponRy = 0.18;
      pose.weaponRz = 1.48;

      pose.shLRx = 0.14 - tremor * 0.9;
      pose.shLRy = 0.18;
      pose.shLRz = 0.30;
      pose.elLRx = -0.92;
      pose.wrLRy = -0.14;

      pose.capeLift = 0.10;
      pose.capeWaveAmp = 0.035;
      chainSpeed = 0.4;
      chainScale = 0.92;
      showGlint = false;
      trailEmitting = false;
      stiffness = 24;
    } else switch (this._atkState) {
      case 1: {
        // 1 = Molten Cleave Haymaker: 60°+ hip/spine/chest coil -> earth-shaking horizontal warhammer swing!
        const c = strikeSnapCurve(this.atkTimer / 0.90, 0.54, 0.80, 0.16);
        const w = c.windup;
        const s = c.strike;
        stiffness = c.isSwinging ? 28 : 18;

        // Kinetic chain: hips lead slightly ahead of chest during explosive whip
        const hipWhip = clamp(s * 1.12, 0, 1.18);
        const chestWhip = s;
        const armWhip = clamp(s * 1.05, 0, 1.20);

        pose.rigY = lerp(0.02, 0.06, w) - clamp(s, 0, 1) * 0.05;
        pose.pelvisDrop = lerp(-0.06, -0.24, w) - Math.sin(clamp(s, 0, 1) * Math.PI) * 0.08;
        pose.pelvisRx = lerp(0.04, 0.12, w) + clamp(s, 0, 1) * 0.10;
        pose.pelvisRy = lerp(lerp(-0.10, -0.40, w), 0.44, hipWhip);
        pose.pelvisRz = lerp(0, -0.10, w) + clamp(s, 0, 1) * 0.16;

        pose.spineRx = lerp(0.10, -0.06, w) + clamp(s, 0, 1) * 0.22;
        pose.spineRy = lerp(lerp(-0.06, -0.36, w), 0.38, chestWhip);
        pose.chestRx = lerp(0.12, -0.16, w) + clamp(s, 0, 1) * 0.34;
        pose.chestRy = lerp(lerp(-0.14, -0.46, w), 0.62, chestWhip);
        pose.headRx = lerp(-0.14, -0.18, w) + clamp(s, 0, 1) * 0.12;
        pose.headRy = -(pose.pelvisRy + pose.spineRy + pose.chestRy) * 0.45;

        // Deep coiled legs shifting explosively into front left knee brace
        pose.hipLRx = lerp(lerp(-0.22, -0.34, w), -0.52, hipWhip);
        pose.hipLRz = 0.22;
        pose.kneeLRx = lerp(lerp(0.34, 0.64, w), 0.72, hipWhip);
        pose.ankleLRx = -(pose.hipLRx + pose.kneeLRx) * 0.70;

        pose.hipRRx = lerp(lerp(-0.08, -0.22, w), 0.34, hipWhip);
        pose.hipRRz = -0.22;
        pose.kneeRRx = lerp(lerp(0.32, 0.62, w), 0.30, hipWhip);
        pose.ankleRRx = -(pose.hipRRx + pose.kneeRRx) * 0.65;

        // Right weapon arm: drawn far back behind shoulder -> explosive horizontal haymaker across body
        pose.shRRx = lerp(lerp(-0.22, 0.36, w), -1.32, armWhip);
        pose.shRRy = lerp(lerp(-0.18, -0.62, w), 0.78, armWhip);
        pose.shRRz = lerp(lerp(-0.26, -1.16, w), 0.56, armWhip);
        pose.elRRx = lerp(lerp(-0.68, -0.88, w), -0.30, armWhip);
        pose.wrRRx = lerp(0.16, -0.18, w) + clamp(s, 0, 1) * 0.32;
        pose.weaponRx = lerp(lerp(0.78, 1.32, w), 1.56, armWhip);
        pose.weaponRz = lerp(lerp(-0.24, -0.52, w), 0.68, armWhip);

        // Left counterbalance gauntlet pulls back as right haymaker drives forward
        pose.shLRx = lerp(lerp(-0.32, -0.86, w), 0.48, chestWhip);
        pose.shLRz = lerp(0.28, 0.54, w) + clamp(s, 0, 1) * 0.38;
        pose.elLRx = lerp(-0.78, -0.64, w) - clamp(s, 0, 1) * 0.36;

        pose.capeLift = 0.36 + (c.isSwinging ? 0.55 : w * 0.20);
        pose.capeWaveAmp = 0.12 + (c.isSwinging ? 0.14 : 0);

        trailEmitting = c.isSwinging;
        energyBoost = 1.48 + w * 0.45 + c.impactPulse * 0.45;
        chainSpeed = 3.0 + w * 2.2 + (c.isSwinging ? 2.4 : 0);
        showGlint = (w > 0.48 && s < 0.12) || c.impactPulse > 0.2;
        glintScale = 0.90 + w * 0.55 + c.impactPulse * 0.35;
        break;
      }
      case 2: {
        // 2 = Crucible Chain Leap-Slam: deep preparatory squat -> towering aerial vault -> ferocious anvil-smash & landing crouch!
        if (this.atkTimer < 0.18) {
          // Deep coiled jump anticipation squat
          const sq = smoothstep(0, 0.18, this.atkTimer);
          stiffness = 24;
          pose.rigY = lerp(0.02, -0.02, sq);
          pose.pelvisDrop = lerp(-0.06, -0.36, sq);
          pose.spineRx = lerp(0.10, 0.28, sq);
          pose.chestRx = lerp(0.12, 0.26, sq);
          pose.headRx = -0.26;
          pose.hipLRx = lerp(-0.22, -0.58, sq);
          pose.kneeLRx = lerp(0.34, 1.06, sq);
          pose.ankleLRx = -(pose.hipLRx + pose.kneeLRx) * 0.72;
          pose.hipRRx = lerp(-0.08, -0.46, sq);
          pose.kneeRRx = lerp(0.32, 0.98, sq);
          pose.ankleRRx = -(pose.hipRRx + pose.kneeRRx) * 0.72;
          pose.shRRx = lerp(-0.22, 0.28, sq);
          pose.shRRz = -0.38;
          pose.elRRx = -0.92;
          pose.shLRx = lerp(-0.32, 0.22, sq);
          pose.shLRz = 0.42;
          pose.elLRx = -0.96;
          pose.weaponRx = 0.86;
          pose.capeLift = 0.42;
          energyBoost = 1.45 + sq * 0.35;
          chainSpeed = 3.4;
        } else if (this.atkTimer < 0.75) {
          // Towering aerial vault & apex hang: two-handed warhammer hoisted high overhead, tucked asymmetric knees
          const vault = smoothstep(0.18, 0.58, this.atkTimer);
          stiffness = 19;
          pose.rigY = lerp(0.28, 1.06, vault) + p2 * 0.14;
          pose.rigRx = lerp(-0.06, -0.22, vault);
          pose.pelvisDrop = lerp(-0.18, 0.04, vault);
          pose.spineRx = lerp(0.08, -0.18, vault);
          pose.chestRx = lerp(0.06, -0.26, vault);
          pose.chestRy = 0;
          pose.headRx = -0.26;
          pose.headRy = 0;

          pose.hipLRx = lerp(-0.42, -0.56, vault);
          pose.kneeLRx = lerp(0.86, 1.18, vault);
          pose.ankleLRx = 0.22;
          pose.hipRRx = lerp(-0.18, 0.18, vault);
          pose.kneeRRx = lerp(0.66, 0.72, vault);
          pose.ankleRRx = 0.18;

          pose.shRRx = lerp(-0.85, -2.86, vault);
          pose.shRRy = 0.14;
          pose.shRRz = 0.22;
          pose.elRRx = lerp(-0.78, -0.58, vault);
          pose.shLRx = lerp(-0.78, -2.68, vault);
          pose.shLRy = -0.16;
          pose.shLRz = -0.26;
          pose.elLRx = lerp(-0.82, -0.74, vault);
          pose.weaponRx = lerp(0.45, -0.24, vault);
          pose.weaponRz = 0;

          pose.capeLift = 0.88;
          pose.capeWaveAmp = 0.18;
          energyBoost = 1.65 + vault * 0.55;
          chainSpeed = 4.2 + vault * 2.4;
          chainScale = 1.18 + vault * 0.22;
          showGlint = true;
          glintScale = 0.95 + vault * 0.65;
        } else {
          // Ferocious downward anvil-smash with live trail -> crushing deep knee-compression landing crouch!
          const slam = strikeSnapCurve((this.atkTimer - 0.75) / 0.34, 0.0, 0.52, 0.14);
          const e = slam.strike;
          stiffness = slam.isSwinging ? 32 : 20;

          pose.rigY = lerp(0.92, -0.04, clamp(e, 0, 1));
          pose.rigRx = lerp(-0.20, 0.22, clamp(e, 0, 1));
          pose.pelvisDrop = lerp(0.02, -0.40, clamp(e, 0, 1));
          pose.pelvisRx = lerp(-0.06, 0.18, clamp(e, 0, 1));
          pose.spineRx = lerp(-0.18, 0.34, e);
          pose.chestRx = lerp(-0.26, 0.44, e);
          pose.chestRy = lerp(0, 0.16, clamp(e, 0, 1));
          pose.headRx = lerp(-0.24, -0.14, clamp(e, 0, 1));

          // Crushing deep staggered landing crouch
          pose.hipLRx = lerp(-0.56, -0.66, clamp(e, 0, 1));
          pose.hipLRz = 0.24;
          pose.kneeLRx = lerp(1.14, 1.18, clamp(e, 0, 1));
          pose.ankleLRx = -(pose.hipLRx + pose.kneeLRx) * 0.72;
          pose.hipRRx = lerp(0.18, 0.30, clamp(e, 0, 1));
          pose.hipRRz = -0.24;
          pose.kneeRRx = lerp(0.72, 0.86, clamp(e, 0, 1));
          pose.ankleRRx = -(pose.hipRRx + pose.kneeRRx) * 0.65;

          pose.shRRx = lerp(-2.86, -0.58, e);
          pose.shRRz = 0.14;
          pose.elRRx = lerp(-0.58, -0.26, e);
          pose.shLRx = lerp(-2.68, -0.52, e);
          pose.shLRz = -0.14;
          pose.elLRx = lerp(-0.74, -0.46, e);
          pose.weaponRx = lerp(-0.24, 1.62, e);
          pose.weaponRz = 0.06;

          pose.capeLift = 0.74;
          pose.capeWaveAmp = 0.16;
          trailEmitting = slam.isSwinging;
          energyBoost = 1.98 + slam.impactPulse * 0.35;
          chainSpeed = 5.6;
          chainScale = 1.32;
          showGlint = slam.isSwinging || slam.impactPulse > 0.25;
          glintScale = 1.45;
        }
        break;
      }
      case 3: {
        // 3 = Forge Anvil Barrage: braced forward-lunge planting front knee deep -> crushing overhead anvil-slam!
        const c = strikeSnapCurve(this.atkTimer / 0.86, 0.48, 0.74, 0.14);
        const w = c.windup;
        const s = c.strike;
        stiffness = c.isSwinging ? 30 : 18;

        pose.rigY = lerp(0.02, 0.08, w) - clamp(s, 0, 1) * 0.08;
        pose.pelvisDrop = lerp(-0.06, -0.18, w) - clamp(s, 0, 1) * 0.16;
        pose.pelvisRy = lerp(lerp(-0.10, -0.24, w), 0.18, s);
        pose.spineRx = lerp(lerp(0.10, -0.16, w), 0.34, s);
        pose.chestRx = lerp(lerp(0.12, -0.22, w), 0.40, s);
        pose.chestRy = lerp(lerp(-0.14, -0.30, w), 0.22, s);
        pose.headRx = lerp(-0.16, -0.24, w) + clamp(s, 0, 1) * 0.14;

        // Deep front-knee forward lunge planting firmly into the volcanic earth
        pose.hipLRx = lerp(-0.22, -0.48, w) - clamp(s, 0, 1) * 0.16;
        pose.hipLRz = 0.18;
        pose.kneeLRx = lerp(0.34, 0.76, w) + clamp(s, 0, 1) * 0.22;
        pose.ankleLRx = -(pose.hipLRx + pose.kneeLRx) * 0.72;
        pose.hipRRx = lerp(-0.08, 0.38, w) + clamp(s, 0, 1) * 0.08;
        pose.hipRRz = -0.18;
        pose.kneeRRx = lerp(0.32, 0.44, w) + clamp(s, 0, 1) * 0.22;
        pose.ankleRRx = -(pose.hipRRx + pose.kneeRRx) * 0.65;

        // Coiling hammer high overhead -> slamming down hard into anvil shockwave
        pose.shRRx = lerp(lerp(-0.22, -2.54, w), -0.64, s);
        pose.shRRz = lerp(-0.26, 0.22, w);
        pose.elRRx = lerp(lerp(-0.68, -0.84, w), -0.28, s);
        pose.shLRx = lerp(lerp(-0.32, -1.92, w), -0.48, s);
        pose.shLRz = lerp(0.28, -0.26, w);
        pose.elLRx = lerp(lerp(-0.78, -0.94, w), -0.44, s);
        pose.weaponRx = lerp(lerp(0.78, 0.06, w), 1.58, s);
        pose.weaponRz = lerp(-0.24, 0.08, s);

        pose.capeLift = 0.34 + (c.isSwinging ? 0.56 : w * 0.26);
        pose.capeWaveAmp = 0.11 + (c.isSwinging ? 0.12 : 0);

        trailEmitting = c.isSwinging;
        energyBoost = 1.55 + w * 0.40 + c.impactPulse * 0.38;
        chainSpeed = 3.8 + p2 * 1.8;
        showGlint = (w > 0.42 && s < 0.22) || c.impactPulse > 0.2;
        glintScale = 1.12 + Math.sin(time * 16) * 0.18;
        break;
      }
      case 4: {
        // 4 = Cinematic 3-Phase Phase-2 Shattered Sun Awakening Roar (Anticipation -> Skyward Roar -> Weighted Drop)
        const swell = Math.sin(time * 3.0);
        pose = createNeutralPose();
        if (this.atkTimer < 0.24) {
          // Phase A (0.00..0.24s): Coiled Anticipation Crouch
          const uA = easeInOutCubic(clamp(this.atkTimer / 0.24, 0, 1));
          pose.rigY = 0;
          pose.rigRx = lerp(0.06, 0.16, uA);
          pose.pelvisDrop = lerp(-0.10, -0.54, uA);
          pose.pelvisRx = lerp(0.06, 0.24, uA);
          pose.pelvisRy = lerp(-0.10, -0.06, uA);
          pose.spineRx = lerp(0.10, 0.28, uA);
          pose.chestRx = lerp(0.12, 0.36, uA);
          pose.headRx = lerp(-0.12, 0.22, uA);

          pose.hipLRx = lerp(-0.26, -0.78, uA);
          pose.hipLRz = 0.18;
          pose.kneeLRx = lerp(0.36, 1.12, uA);
          pose.ankleLRx = lerp(-0.12, -0.34, uA);

          pose.hipRRx = lerp(-0.10, -0.64, uA);
          pose.hipRRz = -0.18;
          pose.kneeRRx = lerp(0.34, 1.12, uA);
          pose.ankleRRx = lerp(-0.22, -0.38, uA);

          // Pull warhammer & gauntlet tightly inward
          pose.shRRx = lerp(-0.22, -0.74, uA);
          pose.shRRy = lerp(-0.18, 0.36, uA);
          pose.shRRz = lerp(-0.26, 0.28, uA);
          pose.elRRx = lerp(-0.68, -1.22, uA);
          pose.weaponRx = lerp(0.78, 0.44, uA);
          pose.weaponRz = -0.18;

          pose.shLRx = lerp(-0.32, -0.82, uA);
          pose.shLRy = lerp(0.16, -0.34, uA);
          pose.shLRz = lerp(0.28, -0.24, uA);
          pose.elLRx = lerp(-0.78, -1.24, uA);

          pose.capeLift = lerp(0.24, 0.10, uA);
          pose.capeWaveAmp = 0.06;
          energyBoost = 1.45 + uA * 0.35;
          chainSpeed = 3.2 + uA * 2.2;
          chainScale = lerp(1.0, 0.90, uA);
          showGlint = true;
          glintScale = 0.90 + uA * 0.45;
          stiffness = 26;
        } else if (this.atkTimer <= 1.35) {
          // Phase B (0.24..1.35s): Explosive Chest-Flared Skyward Roar with Overshoot
          const surge = easeOutBack(clamp((this.atkTimer - 0.24) / 0.34, 0, 1), 1.9);
          const surgeC = clamp(surge, 0, 1);
          const roarVib = Math.sin(time * 42) * 0.045 * smoothstep(0.26, 0.44, this.atkTimer);
          pose.rigY = lerp(0.0, 1.54, surge) + swell * 0.09 * surgeC;
          pose.rigRx = lerp(0.16, -0.14, surgeC);
          pose.pelvisDrop = lerp(-0.54, 0.04, surgeC);
          pose.pelvisRx = lerp(0.24, -0.12, surgeC);
          pose.pelvisRy = -0.12 * surgeC;
          pose.spineRx = lerp(0.28, -0.26, surge);
          pose.chestRx = lerp(0.36, -0.40, surge) + roarVib * 0.55;
          pose.chestRy = 0.16 * surgeC;

          // Head thrown back roaring skyward with subtle roar vibration
          pose.headRx = lerp(0.22, -0.54, surge) + roarVib;
          pose.headRy = -0.06 * surgeC + Math.sin(time * 31) * 0.03;
          pose.headRz = Math.sin(time * 3.8) * 0.07 * surgeC;

          // Iconic hovering titan asymmetric tucked left knee (> 1.0) & trailing right leg
          pose.hipLRx = lerp(-0.78, -0.68, surgeC) + Math.sin(time * 2.4) * 0.05;
          pose.hipLRz = 0.18;
          pose.kneeLRx = lerp(1.12, 1.36, surgeC);
          pose.ankleLRx = lerp(-0.34, 0.28, surgeC);

          pose.hipRRx = lerp(-0.64, 0.24, surgeC) - Math.sin(time * 2.4) * 0.05;
          pose.hipRRz = -0.14;
          pose.kneeRRx = lerp(1.12, 0.30, surgeC);
          pose.ankleRRx = lerp(-0.38, 0.30, surgeC);

          // Warhammer hoisted skyward & gauntlet clawed wide with athletic bent elbows (<= -0.50, zero T-pose)
          pose.shRRx = lerp(-0.74, -2.54, surgeC) + swell * 0.05;
          pose.shRRy = lerp(0.36, -0.22, surgeC);
          pose.shRRz = lerp(0.28, -0.52, surgeC);
          pose.elRRx = lerp(-1.22, -0.58, surgeC);
          pose.wrRRz = -0.22;
          pose.weaponRx = lerp(0.44, 0.24, surgeC);
          pose.weaponRz = -0.30;

          pose.shLRx = lerp(-0.82, -1.68, surgeC) - swell * 0.05;
          pose.shLRy = lerp(-0.34, 0.26, surgeC);
          pose.shLRz = lerp(-0.24, 0.78, surgeC);
          pose.elLRx = lerp(-1.24, -0.88, surgeC);
          pose.wrLRy = -0.30;

          pose.capeLift = lerp(0.10, 1.12, surgeC);
          pose.capeWaveAmp = 0.22;
          energyBoost = 2.05;
          chainSpeed = 6.4;
          chainScale = 1.50 + Math.sin(time * 7.0) * 0.10;
          showGlint = true;
          glintScale = 1.42 + Math.sin(time * 14) * 0.24;
          stiffness = 22;
        } else {
          // Phase C (> 1.35s): Weighted Drop into Phase-2 Combat Stance
          const settleU = smoothstep(1.35, 1.90, this.atkTimer);
          pose.rigY = lerp(1.54, 0.42, settleU) + swell * 0.06;
          pose.rigRx = lerp(-0.14, 0.06, settleU);
          pose.pelvisDrop = lerp(0.04, -0.18, settleU);
          pose.pelvisRx = lerp(-0.12, 0.08, settleU);
          pose.pelvisRy = lerp(-0.12, -0.14, settleU);
          pose.spineRx = lerp(-0.26, 0.10, settleU);
          pose.chestRx = lerp(-0.40, 0.12, settleU);
          pose.chestRy = lerp(0.16, -0.14, settleU);
          pose.headRx = lerp(-0.54, -0.16, settleU);
          pose.headRy = lerp(-0.06, 0.22, settleU);

          pose.hipLRx = lerp(-0.68, -0.34, settleU);
          pose.hipLRz = 0.16;
          pose.kneeLRx = lerp(1.36, 0.52, settleU);
          pose.ankleLRx = lerp(0.28, -0.14, settleU);

          pose.hipRRx = lerp(0.24, -0.06, settleU);
          pose.hipRRz = -0.16;
          pose.kneeRRx = lerp(0.30, 0.44, settleU);
          pose.ankleRRx = lerp(0.30, -0.22, settleU);

          pose.shRRx = lerp(-2.54, -0.46, settleU);
          pose.shRRy = -0.20;
          pose.shRRz = lerp(-0.52, -0.30, settleU);
          pose.elRRx = lerp(-0.58, -0.74, settleU);
          pose.wrRRz = -0.16;
          pose.weaponRx = lerp(0.24, 0.82, settleU);
          pose.weaponRz = -0.24;

          pose.shLRx = lerp(-1.68, -0.48, settleU);
          pose.shLRy = 0.20;
          pose.shLRz = lerp(0.78, 0.36, settleU);
          pose.elLRx = lerp(-0.88, -0.82, settleU);
          pose.wrLRy = -0.24;

          pose.capeLift = lerp(1.12, 0.48, settleU);
          pose.capeWaveAmp = lerp(0.22, 0.12, settleU);
          energyBoost = lerp(2.05, 1.60, settleU);
          chainSpeed = lerp(6.4, 3.8, settleU);
          chainScale = lerp(1.50, 1.26, settleU) + Math.sin(time * 5.0) * 0.06;
          showGlint = settleU < 0.72;
          glintScale = lerp(1.36, 0.86, settleU);
          stiffness = 18;
        }
        break;
      }
      case 5: {
        // 5 = Shattered Corona Judgement (Phase 2): wide rooted skyward channel -> rotating double-arc molten fury sweeps!
        const ch = smoothstep(0, 0.65, this.atkTimer);
        const surge = 0.5 + 0.5 * Math.sin(time * 14);
        const sweeping = this.atkTimer >= 0.65;
        if (sweeping) {
          this.coronaSpin += step * 8.2;
        }
        stiffness = sweeping ? 26 : 16;

        pose.rigY = lerp(0.06, 0.76, ch) + Math.sin(time * 4.4) * 0.09;
        pose.rigRx = sweeping ? 0.06 : -0.08 * ch;
        pose.rigRy = sweeping ? Math.sin(this.coronaSpin * 0.5) * 0.42 : 0;

        // Wide rooted titan stance
        pose.pelvisDrop = sweeping ? -0.14 : -0.16 * ch;
        pose.hipLRx = -0.24 + (sweeping ? Math.sin(this.coronaSpin) * 0.16 : 0);
        pose.hipLRz = 0.24;
        pose.kneeLRx = 0.58 + (sweeping ? Math.max(0, -Math.sin(this.coronaSpin)) * 0.24 : 0);
        pose.ankleLRx = -(pose.hipLRx + pose.kneeLRx) * 0.65;
        pose.hipRRx = -0.18 - (sweeping ? Math.sin(this.coronaSpin) * 0.16 : 0);
        pose.hipRRz = -0.24;
        pose.kneeRRx = 0.56 + (sweeping ? Math.max(0, Math.sin(this.coronaSpin)) * 0.24 : 0);
        pose.ankleRRx = -(pose.hipRRx + pose.kneeRRx) * 0.65;

        if (!sweeping) {
          // Channeling skyward before unleashing rotating molten arcs
          pose.spineRx = lerp(0.10, -0.16, ch);
          pose.chestRx = lerp(0.12, -0.24, ch);
          pose.headRx = -0.32 * ch;
          pose.shRRx = lerp(-0.35, -2.74, ch);
          pose.shRRz = lerp(-0.26, -0.20, ch);
          pose.elRRx = lerp(-0.68, -0.50, ch);
          pose.shLRx = lerp(-0.32, -1.52, ch);
          pose.shLRz = lerp(0.28, 0.88, ch);
          pose.elLRx = lerp(-0.78, -0.86, ch);
          pose.weaponRx = lerp(0.78, 0.14, ch);
          pose.weaponRz = -0.18;
        } else {
          // Roaring double-arc horizontal-diagonal molten fury sweeps with active WeaponTrailRibbon!
          const sw = Math.sin(this.coronaSpin);
          const cw = Math.cos(this.coronaSpin);
          pose.pelvisRy = sw * 0.44;
          pose.spineRx = 0.08 + cw * 0.14;
          pose.spineRy = sw * 0.34;
          pose.chestRx = 0.12 + cw * 0.18;
          pose.chestRy = Math.sin(this.coronaSpin + 0.35) * 0.58;
          pose.headRx = -0.14;
          pose.headRy = -sw * 0.35;

          pose.shRRx = -1.36 + cw * 0.52;
          pose.shRRy = sw * 0.68;
          pose.shRRz = -0.34 + sw * 0.72;
          pose.elRRx = -0.42 - Math.abs(cw) * 0.34;
          pose.weaponRx = 1.44 + cw * 0.18;
          pose.weaponRz = sw * 0.58;

          pose.shLRx = -0.78 - cw * 0.42;
          pose.shLRz = 0.76 - sw * 0.34;
          pose.elLRx = -0.82;
          trailEmitting = true;
        }

        pose.capeLift = 0.76 + (sweeping ? 0.28 : 0);
        pose.capeWaveAmp = 0.18;
        energyBoost = 1.98 + surge * 0.38;
        chainSpeed = 5.8 + p2 * 2.4;
        chainScale = 1.40 + surge * 0.14;
        showGlint = true;
        glintScale = 1.28 + surge * 0.36;
        break;
      }
      default:
        break;
    }

    // Apply full multi-joint pose + secondary physics (pauldron lift, tasset flare, velocity-whipped 3-seg cape)
    applyBossPose(this.skel, pose, step, time, this.curYaw, this.moveSpeed, stiffness);

    // Stagger vulnerability golden fracture halo animation
    if (this.staggerBlend > 0.02) {
      this.staggerFractureHalo.visible = true;
      const sPulse = 1 + Math.sin(time * 10.5) * 0.055;
      this.staggerFractureHalo.scale.setScalar(lerp(0.62, 1.02, this.staggerBlend) * sPulse);
      this.staggerFractureHalo.rotation.x = -1.04;
      this.staggerFractureShards.rotation.z -= step * 3.35;
      const gPulse = 0.94 + Math.sin(time * 14) * 0.08;
      setClampedRGB(this.staggerGoldMat.color, 1.76 * gPulse, 1.36 * gPulse, 0.28 * gPulse, 1.8);
    } else {
      this.staggerFractureHalo.visible = false;
    }

    // Update world matrices & live WeaponTrailRibbon (strictly <= 1.8)
    this.group.updateMatrixWorld(true);
    this.weaponTrail.setColors(
      [lerp(0.06, 0.10, p2), lerp(0.015, 0.024, p2), 0.008],
      [lerp(1.68, 1.78, p2), lerp(0.72, 1.24, p2), lerp(0.14, 0.28, p2)],
    );
    this.weaponTrail.update(step, time, this.trailBase, this.trailTip, trailEmitting);

    // Counter-rotating hovering molten forge-chain halos behind shoulders
    this.chainRingL.rotation.z += step * chainSpeed;
    this.chainRingR.rotation.z -= step * chainSpeed * 1.14;
    this.chainRingL.scale.setScalar(chainScale);
    this.chainRingR.scale.setScalar(chainScale);

    this.centerHalo.rotation.z += step * (0.9 + p2 * 2.6);
    this.centerHalo.scale.setScalar(0.86 + p2 * 0.36 + (this._atkState === 4 ? 0.28 : 0));

    // Warhammer crucible core ring spin
    this.hammerCoreRing.rotation.x += step * (3.4 + p2 * 4.0);

    // Phase-1 forge amber -> Phase-2 rich molten solar gold (strictly clamped <= 1.8, zero white-out)
    const boostK = 0.96 + clamp(energyBoost - 1.0, 0, 1.4) * 0.12;
    const furnacePulse = 0.96 + Math.sin(time * (4.0 + p2 * 3.6)) * 0.06 + p2 * 0.08;
    setClampedRGB(
      this.furnaceCoreMat.color,
      lerp(1.58, 1.78, p2) * furnacePulse,
      lerp(0.68, 1.02, p2) * furnacePulse,
      lerp(0.10, 0.22, p2) * furnacePulse,
      1.8,
    );
    setClampedRGB(
      this.magmaSeamMat.color,
      lerp(1.48, 1.76, p2) * boostK,
      lerp(0.52, 0.86, p2) * boostK,
      lerp(0.08, 0.18, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.chainGlowMat.color,
      lerp(1.52, 1.78, p2) * boostK,
      lerp(0.60, 0.94, p2) * boostK,
      lerp(0.10, 0.20, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.hammerMagmaMat.color,
      lerp(1.58, 1.78, p2) * boostK,
      lerp(0.60, 0.96, p2) * boostK,
      lerp(0.09, 0.22, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.hammerCoreMat.color,
      lerp(1.64, 1.78, p2) * boostK,
      lerp(1.06, 1.28, p2) * boostK,
      lerp(0.24, 0.30, p2) * boostK,
      1.8,
    );

    const visorPulse = 0.96 + p2 * 0.08 + (showGlint ? 0.06 : 0);
    setClampedRGB(
      this.visorMat.color,
      lerp(1.66, 1.78, p2) * visorPulse,
      lerp(1.18, 1.32, p2) * visorPulse,
      lerp(0.32, 0.36, p2) * visorPulse,
      1.8,
    );

    // 4-point HDR solar flare glint
    this.hammerGlint.visible = showGlint;
    if (showGlint) {
      this.hammerGlint.scale.setScalar(glintScale);
      this.hammerGlint.rotation.z = time * 2.6;
      this.glintMat.opacity = 0.88;
    } else {
      this.hammerGlint.scale.setScalar(0.001);
      this.glintMat.opacity = 0;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hide();
    this.weaponTrail.dispose(this.scene);
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
