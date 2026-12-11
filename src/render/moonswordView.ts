// Live In-Combat 3D Armored Eclipse Swordmaster (`b_moonsword` — Khanda-Candra, The Cleft-Moon Duelist):
// High-craft sculpted 3.85-block V-tapered obsidian-indigo & gilded boss built with multi-ring lofted armor,
// curved overlapping pauldrons, pointed gothic greathelm with swept lunar horns, 3-segment velocity-whipped
// tattered cape, rotating sculpted astrolabe halo, colossal 5.2-block crescent Odachi greatsword with live
// world-space dark-core HDR slash trail ribbon, and full multi-joint skeletal choreography (6 combat states).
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

// Sculpted eclipse palette with crisp dark-armor / pale-gold / crimson-violet contrast
const OBSIDIAN: RGB = [0.105, 0.088, 0.21];
const OBSIDIAN_DARK: RGB = [0.058, 0.048, 0.125];
const SLATE_STEEL: RGB = [0.23, 0.20, 0.36];
const GILDED: RGB = [0.88, 0.68, 0.30];
const CRIMSON_VELVET: RGB = [0.22, 0.045, 0.13];

const RIM_MOON: RGB = [0.40, 0.24, 0.64];
const RIM_GOLD: RGB = [0.56, 0.42, 0.18];
const RIM_CRIMSON: RGB = [0.52, 0.14, 0.32];

const TRAIL_CORE_P1: RGB = [0.04, 0.02, 0.13];
const TRAIL_RIM_P1: RGB = [1.46, 0.42, 1.78];
const TRAIL_CORE_P2: RGB = [0.13, 0.015, 0.05];
const TRAIL_RIM_P2: RGB = [1.78, 0.26, 0.56];

const MOONSWORD_PROPS: BossProportions = {
  pelvisY: 1.68,
  hipX: 0.21,
  thighLen: 0.72,
  shinLen: 0.72,
  spineLen: 0.36,
  chestLen: 0.78,
  shoulderX: 0.58,
  shoulderY: 0.62,
  upperArmLen: 0.56,
  forearmLen: 0.54,
  neckY: 0.76,
  capeY: 0.70,
  capeZ: -0.24,
  capeSegLen: 0.74,
};

/**
 * Sculpted 4.24-block curved crescent Odachi blade core with dark obsidian spine,
 * beveled indigo-silver fuller flats, and dramatic swept crescent kissaki tip.
 */
function buildOdachiBladeGeo(length: number, maxWidth: number, thickness: number): THREE.BufferGeometry {
  const segs = 22;
  const ringVerts = 6;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    // Authentic sweeping Odachi sori curve sweeping back then forward near the crescent belly
    const curveZ = Math.sin(u * Math.PI * 0.92) * 0.38 - u * u * 0.24;
    const widthProfile = u < 0.74
      ? lerp(0.68, 1.24, Math.sin((u / 0.74) * Math.PI * 0.68))
      : Math.pow(Math.max(0, 1 - (u - 0.74) / 0.26), 0.72) * 1.24;
    const w = maxWidth * widthProfile;
    const th = thickness * Math.pow(1 - u * 0.84, 0.65);

    const spineZ = curveZ - w * 0.34;
    const fullerZ = curveZ - w * 0.04;
    const bevelZ = curveZ + w * 0.28;
    const edgeZ = curveZ + w * 0.66;

    const base = i * ringVerts;
    // 0: dark obsidian mune (back spine)
    pos[base * 3] = 0; pos[base * 3 + 1] = y; pos[base * 3 + 2] = spineZ;
    col[base * 3] = 0.045; col[base * 3 + 1] = 0.038; col[base * 3 + 2] = 0.11;

    // 1: right fuller ridge (+X)
    pos[(base + 1) * 3] = th; pos[(base + 1) * 3 + 1] = y; pos[(base + 1) * 3 + 2] = fullerZ;
    col[(base + 1) * 3] = 0.20 + u * 0.12; col[(base + 1) * 3 + 1] = 0.17 + u * 0.10; col[(base + 1) * 3 + 2] = 0.42 + u * 0.18;

    // 2: right bevel shinogi (+X)
    pos[(base + 2) * 3] = th * 0.56; pos[(base + 2) * 3 + 1] = y; pos[(base + 2) * 3 + 2] = bevelZ;
    col[(base + 2) * 3] = 0.40 + u * 0.16; col[(base + 2) * 3 + 1] = 0.28 + u * 0.10; col[(base + 2) * 3 + 2] = 0.62 + u * 0.18;

    // 3: razor cutting belly (+Z forward)
    pos[(base + 3) * 3] = 0; pos[(base + 3) * 3 + 1] = y; pos[(base + 3) * 3 + 2] = edgeZ;
    col[(base + 3) * 3] = 0.78; col[(base + 3) * 3 + 1] = 0.36; col[(base + 3) * 3 + 2] = 0.74;

    // 4: left bevel shinogi (-X)
    pos[(base + 4) * 3] = -th * 0.56; pos[(base + 4) * 3 + 1] = y; pos[(base + 4) * 3 + 2] = bevelZ;
    col[(base + 4) * 3] = 0.26 + u * 0.12; col[(base + 4) * 3 + 1] = 0.18 + u * 0.08; col[(base + 4) * 3 + 2] = 0.46 + u * 0.14;

    // 5: left fuller ridge (-X)
    pos[(base + 5) * 3] = -th; pos[(base + 5) * 3 + 1] = y; pos[(base + 5) * 3 + 2] = fullerZ;
    col[(base + 5) * 3] = 0.13 + u * 0.08; col[(base + 5) * 3 + 1] = 0.11 + u * 0.06; col[(base + 5) * 3 + 2] = 0.30 + u * 0.12;

    if (i < segs) {
      const next = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(base + k, base + k2, next + k, base + k2, next + k2, next + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Razor-sharp HDR cutting-edge aura hugging the forward crescent belly of the Odachi. */
function buildOdachiEdgeGeo(length: number, maxWidth: number): THREE.BufferGeometry {
  const segs = 22;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const curveZ = Math.sin(u * Math.PI * 0.92) * 0.38 - u * u * 0.24;
    const widthProfile = u < 0.74
      ? lerp(0.68, 1.24, Math.sin((u / 0.74) * Math.PI * 0.68))
      : Math.pow(Math.max(0, 1 - (u - 0.74) / 0.26), 0.72) * 1.24;
    const w = maxWidth * widthProfile;
    const edgeIn = curveZ + w * 0.48;
    const edgeOut = curveZ + w * 0.80 + (1 - u) * 0.04;
    const bright = 0.58 + 0.42 * Math.sin(u * Math.PI);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = 0; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = edgeIn;
    pos[i1 * 3] = 0; pos[i1 * 3 + 1] = y + (u > 0.93 ? 0.08 : 0); pos[i1 * 3 + 2] = edgeOut;
    col[i0 * 3] = 0.55 * bright; col[i0 * 3 + 1] = 0.34 * bright; col[i0 * 3 + 2] = 0.68 * bright;
    col[i1 * 3] = 1.0 * bright; col[i1 * 3 + 1] = 0.92 * bright; col[i1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Recessed luminous fuller rune vein running along both flanks of the Odachi blade. */
function buildOdachiFullerVeinGeo(length: number, maxWidth: number, thickness: number): THREE.BufferGeometry {
  const segs = 16;
  const pos: number[] = [];
  const idx: number[] = [];

  for (const side of [-1, 1]) {
    const baseVert = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const u = 0.06 + (i / segs) * 0.68;
      const y = u * length;
      const curveZ = Math.sin(u * Math.PI * 0.92) * 0.38 - u * u * 0.24;
      const widthProfile = lerp(0.68, 1.24, Math.sin((u / 0.74) * Math.PI * 0.68));
      const w = maxWidth * widthProfile;
      const th = thickness * Math.pow(1 - u * 0.84, 0.65) + 0.008;
      const zMid = curveZ + w * 0.04;
      const halfSpan = 0.022 * Math.sin((i / segs) * Math.PI);

      pos.push(side * th, y, zMid - halfSpan);
      pos.push(side * th, y, zMid + halfSpan);
      if (i < segs) {
        const a = baseVert + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

/** Razor-sharp V-angled sculpted visor slit for the gothic greathelm (zero BoxGeometry). */
function buildVisorSlitGeo(): THREE.BufferGeometry {
  const pos = new Float32Array([
    // Left angled slit wedge (+X)
    0.02, 0.000, 0.015,
    0.16, 0.044, -0.022,
    0.18, 0.022, -0.032,
    0.02, -0.022, 0.012,
    // Right angled slit wedge (-X)
    -0.02, 0.000, 0.015,
    -0.16, 0.044, -0.022,
    -0.18, 0.022, -0.032,
    -0.02, -0.022, 0.012,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex([
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
  ]);
  return geo;
}

/** Elongated 4-point diamond flare beam for the sword crossguard star-glint. */
function buildGlintDiamondGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5;
  const hw = wid * 0.5;
  const pos = new Float32Array([0, 0, 0, -hl, 0, 0, 0, hw, 0, hl, 0, 0, 0, -hw, 0]);
  const col = new Float32Array([
    1, 1, 1,
    0.18, 0.05, 0.14,
    0.72, 0.42, 0.62,
    0.18, 0.05, 0.14,
    0.72, 0.42, 0.62,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

/** Sculpted pointed gothic sabaton (armored boot extending forward along +Z, sole at y = -0.16). */
function buildSabatonGeo(): THREE.BufferGeometry {
  // Build along Y via lofted armor then rotate +90° around X so tip extends forward along +Z
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.14, rx: 0.11, rz: 0.09, zOff: -0.01, backCrest: 0.04 }, // armored heel
      { y: -0.02, rx: 0.135, rz: 0.105, zOff: 0.01 },                 // ankle instep
      { y: 0.12, rx: 0.13, rz: 0.095, zOff: 0.02, frontCrest: 0.03 }, // midfoot arch
      { y: 0.26, rx: 0.105, rz: 0.072, zOff: 0.03, frontCrest: 0.04 },// toe taper
      { y: 0.37, rx: 0.032, rz: 0.030, zOff: 0.045 },                 // razor gothic sabaton point
    ],
    8,
    OBSIDIAN_DARK,
    RIM_MOON,
    { aoStrength: 0.30, metallicSpec: 0.28 },
  );
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, -0.07, 0.04);
  return geo;
}

export class MoonswordView {
  readonly group = new THREE.Group();
  readonly skel: BossSkeleton;

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Animated sub-assemblies
  private readonly backHaloOuter = new THREE.Group();
  private readonly backHaloInner = new THREE.Group();
  private readonly staggerFractureHalo = new THREE.Group();
  private readonly staggerFractureShards = new THREE.Group();
  private readonly guardMoonRing: THREE.Mesh;
  private readonly swordGlint = new THREE.Group();
  private readonly trailBase = new THREE.Object3D();
  private readonly trailTip = new THREE.Object3D();
  private readonly trail: WeaponTrailRibbon;

  // Clamped HDR materials (strictly <= 1.8 RGB via setClampedRGB, zero AdditiveBlending)
  private readonly coreSigilMat: THREE.MeshBasicMaterial;
  private readonly visorEyeMat: THREE.MeshBasicMaterial;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly haloInnerMat: THREE.MeshBasicMaterial;
  private readonly bladeEdgeMat: THREE.MeshBasicMaterial;
  private readonly bladeRuneMat: THREE.MeshBasicMaterial;
  private readonly guardRingMat: THREE.MeshBasicMaterial;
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
  private walkPhase = 0;
  private atkTimer = 0;
  private spinAngle = 0;
  private phase2Blend = 0;
  private staggerBlend = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    this.skel = createBossSkeleton(MOONSWORD_PROPS);
    this.skel.rig.name = 'moonswordRig';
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
    this.skel.offhandMount.name = 'offhandMount';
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
    this.group.add(this.skel.rig);

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const bladeCoreMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const capeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // Clamped HDR emissive materials (<= 1.8 RGB, NormalBlending so bloom stays crisp without whiteout)
    this.coreSigilMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }));
    setClampedRGB(this.coreSigilMat.color, 1.56, 0.28, 0.78, 1.8);

    this.visorEyeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }));
    setClampedRGB(this.visorEyeMat.color, 1.72, 0.24, 0.72, 1.8);

    this.haloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.haloMat.color, 1.28, 0.56, 1.76, 1.8);

    this.haloInnerMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.82, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.haloInnerMat.color, 1.58, 0.34, 1.32, 1.8);

    this.bladeEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.bladeEdgeMat.color, 1.48, 0.76, 1.78, 1.8);

    this.bladeRuneMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.bladeRuneMat.color, 1.46, 0.28, 1.18, 1.8);

    this.guardRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.guardRingMat.color, 1.50, 0.54, 1.74, 1.8);

    this.glintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.glintMat.color, 1.78, 0.48, 0.98, 1.8);

    this.staggerGoldMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.staggerGoldMat.color, 1.76, 1.36, 0.28, 1.8);

    // =========================================================================
    // 1. Sculpted Pelvis, Gilded Gothic Belt & Articulated Hip Tassets
    // =========================================================================
    const pelvisGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.14, rx: 0.17, rz: 0.15, frontCrest: 0.05 },
        { y: -0.06, rx: 0.26, rz: 0.21, frontCrest: 0.07, backCrest: 0.04 },
        { y: 0.04, rx: 0.32, rz: 0.24, frontCrest: 0.06, sideFlare: 0.14 },
        { y: 0.13, rx: 0.29, rz: 0.22, frontCrest: 0.04 },
      ],
      8,
      OBSIDIAN_DARK,
      RIM_MOON,
    ));
    const beltGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: 0.02, rx: 0.34, rz: 0.26, frontCrest: 0.08, sideFlare: 0.10 },
        { y: 0.08, rx: 0.35, rz: 0.27, frontCrest: 0.10, sideFlare: 0.12 },
        { y: 0.14, rx: 0.32, rz: 0.24, frontCrest: 0.06 },
      ],
      8,
      GILDED,
      RIM_GOLD,
      { metallicSpec: 0.36 },
    ));
    const buckleGemGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));
    const buckleGem = new THREE.Mesh(buckleGemGeo, this.coreSigilMat);
    buckleGem.position.set(0, 0.08, 0.34);
    buckleGem.scale.set(0.85, 1.35, 0.45);
    this.skel.pelvis.add(new THREE.Mesh(pelvisGeo, shadedMat), new THREE.Mesh(beltGeo, shadedMat), buckleGem);

    // Dual-layered curved side tassets (obsidian armor shell + gilded scalloped trim)
    const tassetMainGeo = trackGeo(buildCurvedPlateGeo(0.42, 0.64, 0.14, 0.045, OBSIDIAN, RIM_MOON, {
      taperBot: 0.62, flareOut: 0.22, notchBot: 0.12,
    }));
    const tassetTrimGeo = trackGeo(buildCurvedPlateGeo(0.44, 0.22, 0.15, 0.052, GILDED, RIM_GOLD, {
      taperBot: 0.88, flareOut: 0.12, notchBot: 0.05,
    }));
    const populateTasset = (group: THREE.Group, sign: number): void => {
      const holder = new THREE.Group();
      holder.rotation.y = sign * Math.PI * 0.5;
      holder.add(new THREE.Mesh(tassetMainGeo, shadedMat));
      const trim = new THREE.Mesh(tassetTrimGeo, shadedMat);
      trim.position.set(0, 0.02, 0.015);
      holder.add(trim);
      group.add(holder);
    };
    populateTasset(this.skel.tassetL, 1);
    populateTasset(this.skel.tassetR, -1);

    // Front loin fauld + crimson-trimmed battle tabard
    const frontFauldGeo = trackGeo(buildCurvedPlateGeo(0.32, 0.28, 0.08, 0.04, GILDED, RIM_GOLD, {
      taperBot: 0.58, flareOut: 0.08, notchBot: 0.09,
    }));
    const frontTabardGeo = trackGeo(buildClothSegmentGeo(0.26, 0.34, 0.72, OBSIDIAN_DARK, CRIMSON_VELVET, {
      tattered: true, pleatDepth: 0.03, hemGlow: true,
    }));
    const frontTabard = new THREE.Mesh(frontTabardGeo, capeMat);
    frontTabard.position.set(0, -0.06, 0.05);
    this.skel.tassetFront.add(new THREE.Mesh(frontFauldGeo, shadedMat), frontTabard);

    // =========================================================================
    // 2. Narrow Armored Waist (`spine`) & Flared V-Tapered Breastplate (`chest`)
    // =========================================================================
    const waistGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.02, rx: 0.27, rz: 0.21, frontCrest: 0.04, backCrest: 0.03 },
        { y: 0.10, rx: 0.24, rz: 0.19, frontCrest: 0.05, backCrest: 0.04 }, // narrow duelist waist!
        { y: 0.22, rx: 0.27, rz: 0.21, frontCrest: 0.06, backCrest: 0.05 },
        { y: 0.36, rx: 0.32, rz: 0.23, frontCrest: 0.07, backCrest: 0.05 },
      ],
      8,
      OBSIDIAN_DARK,
      RIM_MOON,
    ));
    const waistRibGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.13, 0.12, 0.032, SLATE_STEEL, RIM_MOON, {
      taperBot: 0.86, flareOut: 0.04, notchBot: 0.04,
    }));
    const waistRib1 = new THREE.Mesh(waistRibGeo, shadedMat);
    waistRib1.position.set(0, 0.22, 0.12);
    const waistRib2 = new THREE.Mesh(waistRibGeo, shadedMat);
    waistRib2.position.set(0, 0.11, 0.11);
    waistRib2.scale.set(0.88, 0.9, 0.9);
    this.skel.spine.add(new THREE.Mesh(waistGeo, shadedMat), waistRib1, waistRib2);

    // Heroic V-tapered gothic cuirass (narrow waist -> broad flared sculpted shoulders)
    const cuirassGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.04, rx: 0.31, rz: 0.23, frontCrest: 0.06, backCrest: 0.05 },
        { y: 0.14, rx: 0.39, rz: 0.27, zOff: 0.02, frontCrest: 0.10, backCrest: 0.07, sideFlare: 0.08 },
        { y: 0.34, rx: 0.50, rz: 0.31, zOff: 0.04, frontCrest: 0.14, backCrest: 0.09, sideFlare: 0.14 },
        { y: 0.54, rx: 0.56, rz: 0.30, zOff: 0.02, frontCrest: 0.11, backCrest: 0.08, sideFlare: 0.18 },
        { y: 0.68, rx: 0.46, rz: 0.25, zOff: 0.00, frontCrest: 0.05, backCrest: 0.05 },
        { y: 0.77, rx: 0.26, rz: 0.20, zOff: 0.00 },
      ],
      8,
      OBSIDIAN,
      RIM_MOON,
      { aoStrength: 0.28, metallicSpec: 0.26 },
    ));
    this.skel.chest.add(new THREE.Mesh(cuirassGeo, shadedMat));

    // Sculpted flanking pectoral plates framing the recessed glowing crescent core
    const pecPlateGeo = trackGeo(buildCurvedPlateGeo(0.32, 0.44, 0.10, 0.042, SLATE_STEEL, RIM_MOON, {
      taperBot: 0.68, flareOut: 0.10, notchBot: 0.06,
    }));
    const pecL = new THREE.Mesh(pecPlateGeo, shadedMat);
    pecL.position.set(0.24, 0.60, 0.24);
    pecL.rotation.set(-0.08, 0.32, -0.14);
    const pecR = new THREE.Mesh(pecPlateGeo, shadedMat);
    pecR.position.set(-0.24, 0.60, 0.24);
    pecR.rotation.set(-0.08, -0.32, 0.14);
    this.skel.chest.add(pecL, pecR);

    // Gilded rib-filigree arcs sweeping across the dark cuirass
    const ribFiligreeGeoL = trackGeo(buildCurvedHornGeo(0.34, 0.028, 0.20, 0.04, -0.12, 7, 5, GILDED, RIM_GOLD));
    const ribFiligreeGeoR = trackGeo(buildCurvedHornGeo(0.34, 0.028, -0.20, 0.04, -0.12, 7, 5, GILDED, RIM_GOLD));
    for (let i = 0; i < 3; i++) {
      const yOff = 0.14 + i * 0.15;
      const sc = 0.82 + i * 0.14;
      const fL = new THREE.Mesh(ribFiligreeGeoL, shadedMat);
      fL.position.set(0.08, yOff, 0.34 - i * 0.01);
      fL.rotation.set(0.18, 0.12, -1.18);
      fL.scale.setScalar(sc);
      const fR = new THREE.Mesh(ribFiligreeGeoR, shadedMat);
      fR.position.set(-0.08, yOff, 0.34 - i * 0.01);
      fR.rotation.set(0.18, -0.12, 1.18);
      fR.scale.setScalar(sc);
      this.skel.chest.add(fL, fR);
    }

    // Recessed glowing crescent core sigil in sternum cavity (clamped <= 2.1)
    const coreCavityGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.14, rx: 0.14, rz: 0.06 },
        { y: 0.0, rx: 0.18, rz: 0.07 },
        { y: 0.14, rx: 0.14, rz: 0.06 },
      ],
      6,
      OBSIDIAN_DARK,
      RIM_CRIMSON,
    ));
    const coreCavity = new THREE.Mesh(coreCavityGeo, shadedMat);
    coreCavity.position.set(0, 0.44, 0.33);
    const coreCrescentGeo = trackGeo(new THREE.TorusGeometry(0.13, 0.026, 6, 20, Math.PI * 1.42));
    const coreCrescent = new THREE.Mesh(coreCrescentGeo, this.coreSigilMat);
    coreCrescent.position.set(0, 0.44, 0.38);
    coreCrescent.rotation.z = -Math.PI * 0.22;
    const coreDiamondGeo = trackGeo(new THREE.OctahedronGeometry(0.075, 0));
    const coreDiamond = new THREE.Mesh(coreDiamondGeo, this.coreSigilMat);
    coreDiamond.position.set(0, 0.44, 0.39);
    coreDiamond.scale.set(0.75, 1.45, 0.40);
    this.skel.chest.add(coreCavity, coreCrescent, coreDiamond);

    // High gothic spiked armored gorget / collar
    const gorgetGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: 0.66, rx: 0.34, rz: 0.25, frontCrest: 0.08 },
        { y: 0.77, rx: 0.30, rz: 0.24, frontCrest: 0.09, backCrest: 0.08 },
        { y: 0.87, rx: 0.26, rz: 0.23, frontCrest: 0.05, backCrest: 0.12 },
      ],
      8,
      GILDED,
      RIM_GOLD,
      { metallicSpec: 0.34 },
    ));
    const collarWingGeo = trackGeo(buildCurvedPlateGeo(0.24, 0.26, 0.08, 0.032, OBSIDIAN, RIM_MOON, {
      taperBot: 0.65, flareOut: 0.18, notchBot: 0.04,
    }));
    const colWingL = new THREE.Mesh(collarWingGeo, shadedMat);
    colWingL.position.set(0.25, 0.90, -0.04);
    colWingL.rotation.set(0.12, 1.25, -0.26);
    const colWingR = new THREE.Mesh(collarWingGeo, shadedMat);
    colWingR.position.set(-0.25, 0.90, -0.04);
    colWingR.rotation.set(0.12, -1.25, 0.26);
    this.skel.chest.add(new THREE.Mesh(gorgetGeo, shadedMat), colWingL, colWingR);

    // =========================================================================
    // 3. Layered 3-Tier Asymmetric Curved Pauldrons (`pauldronL`, `pauldronR`)
    // =========================================================================
    // Left Pauldron (+X): Larger imposing 3-tier spiked lunar-crest shield pauldron
    const pL1Geo = trackGeo(buildCurvedPlateGeo(0.56, 0.32, 0.18, 0.048, OBSIDIAN, RIM_MOON, {
      taperBot: 0.86, flareOut: 0.24, notchBot: 0.06,
    }));
    const pL2Geo = trackGeo(buildCurvedPlateGeo(0.60, 0.24, 0.19, 0.042, SLATE_STEEL, RIM_MOON, {
      taperBot: 0.78, flareOut: 0.26, notchBot: 0.08,
    }));
    const pL3Geo = trackGeo(buildCurvedPlateGeo(0.50, 0.14, 0.17, 0.046, GILDED, RIM_GOLD, {
      taperBot: 0.92, flareOut: 0.16, notchBot: 0.04,
    }));
    const pLHornMainGeo = trackGeo(buildCurvedHornGeo(0.62, 0.068, 0.28, 0.08, -0.18, 9, 6, GILDED, RIM_GOLD));
    const pLHornSubGeo = trackGeo(buildCurvedHornGeo(0.40, 0.052, 0.22, -0.02, -0.24, 7, 5, OBSIDIAN, RIM_MOON));

    const pLHolder = new THREE.Group();
    pLHolder.rotation.y = Math.PI * 0.5;
    pLHolder.position.set(0.06, 0.16, 0);
    const pL1 = new THREE.Mesh(pL1Geo, shadedMat);
    const pL2 = new THREE.Mesh(pL2Geo, shadedMat);
    pL2.position.set(0, -0.16, 0.045);
    pL2.rotation.x = -0.12;
    const pL3 = new THREE.Mesh(pL3Geo, shadedMat);
    pL3.position.set(0, 0.06, 0.035);
    pL3.rotation.x = 0.10;
    const pLHornMain = new THREE.Mesh(pLHornMainGeo, shadedMat);
    pLHornMain.position.set(0.06, 0.06, 0.10);
    pLHornMain.rotation.set(0.16, -Math.PI * 0.5, -0.22);
    const pLHornSub = new THREE.Mesh(pLHornSubGeo, shadedMat);
    pLHornSub.position.set(-0.14, -0.04, 0.08);
    pLHornSub.rotation.set(-0.24, -Math.PI * 0.5, -0.42);
    const pLStud = new THREE.Mesh(coreDiamondGeo, this.coreSigilMat);
    pLStud.position.set(0, -0.08, 0.22);
    pLStud.scale.set(0.8, 1.15, 0.45);
    pLHolder.add(pL1, pL2, pL3, pLHornMain, pLHornSub, pLStud);
    this.skel.pauldronL.add(pLHolder);

    // Right Pauldron (-X): Sleek, agile 3-tier layered sword-arm duelist pauldron
    const pR1Geo = trackGeo(buildCurvedPlateGeo(0.46, 0.26, 0.15, 0.042, OBSIDIAN, RIM_MOON, {
      taperBot: 0.80, flareOut: 0.18, notchBot: 0.05,
    }));
    const pR2Geo = trackGeo(buildCurvedPlateGeo(0.48, 0.20, 0.16, 0.038, SLATE_STEEL, RIM_MOON, {
      taperBot: 0.72, flareOut: 0.20, notchBot: 0.07,
    }));
    const pR3Geo = trackGeo(buildCurvedPlateGeo(0.42, 0.12, 0.15, 0.040, GILDED, RIM_GOLD, {
      taperBot: 0.88, flareOut: 0.12, notchBot: 0.03,
    }));
    const pRFinGeo = trackGeo(buildCurvedHornGeo(0.36, 0.048, -0.18, 0.06, -0.22, 7, 5, GILDED, RIM_GOLD));

    const pRHolder = new THREE.Group();
    pRHolder.rotation.y = -Math.PI * 0.5;
    pRHolder.position.set(-0.04, 0.14, 0);
    const pR1 = new THREE.Mesh(pR1Geo, shadedMat);
    const pR2 = new THREE.Mesh(pR2Geo, shadedMat);
    pR2.position.set(0, -0.14, 0.035);
    pR2.rotation.x = -0.10;
    const pR3 = new THREE.Mesh(pR3Geo, shadedMat);
    pR3.position.set(0, 0.05, 0.025);
    pR3.rotation.x = 0.08;
    const pRFin = new THREE.Mesh(pRFinGeo, shadedMat);
    pRFin.position.set(0, 0.04, 0.09);
    pRFin.rotation.set(0.14, Math.PI * 0.5, 0.24);
    pRHolder.add(pR1, pR2, pR3, pRFin);
    this.skel.pauldronR.add(pRHolder);

    // =========================================================================
    // 4. Sculpted Pointed Gothic Greathelm, Cheek-Guards & Curved Lunar Horns
    // =========================================================================
    const neckGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.02, rx: 0.16, rz: 0.15 },
        { y: 0.08, rx: 0.135, rz: 0.13 },
        { y: 0.18, rx: 0.14, rz: 0.135 },
      ],
      8,
      OBSIDIAN_DARK,
      RIM_MOON,
    ));
    this.skel.neck.add(new THREE.Mesh(neckGeo, shadedMat));

    // Pointed gothic armet/greathelm silhouette (zero BoxGeometry!)
    const helmGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.02, rx: 0.14, rz: 0.17, zOff: 0.04, frontCrest: 0.09 },
        { y: 0.09, rx: 0.19, rz: 0.23, zOff: 0.03, frontCrest: 0.11, backCrest: 0.05 },
        { y: 0.21, rx: 0.21, rz: 0.24, zOff: 0.01, frontCrest: 0.06, backCrest: 0.08 },
        { y: 0.33, rx: 0.22, rz: 0.25, zOff: -0.01, frontCrest: 0.10, backCrest: 0.10, sideFlare: 0.08 },
        { y: 0.44, rx: 0.16, rz: 0.20, zOff: -0.03, frontCrest: 0.07, backCrest: 0.12 },
        { y: 0.54, rx: 0.06, rz: 0.09, zOff: -0.05, frontCrest: 0.03, backCrest: 0.06 },
      ],
      8,
      OBSIDIAN,
      RIM_MOON,
      { aoStrength: 0.22, metallicSpec: 0.30 },
    ));
    // Sculpted gilded gothic brow diadem & pointed sagittal crest
    const browCrownGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: 0.29, rx: 0.235, rz: 0.265, zOff: 0.01, frontCrest: 0.12, sideFlare: 0.10 },
        { y: 0.35, rx: 0.245, rz: 0.270, zOff: 0.00, frontCrest: 0.14, sideFlare: 0.12 },
        { y: 0.39, rx: 0.215, rz: 0.240, zOff: -0.01, frontCrest: 0.08 },
      ],
      8,
      GILDED,
      RIM_GOLD,
      { metallicSpec: 0.38 },
    ));
    // Angled armored cheek-guards framing the recessed visor slit
    const cheekGuardGeo = trackGeo(buildCurvedPlateGeo(0.20, 0.26, 0.08, 0.032, SLATE_STEEL, RIM_MOON, {
      taperBot: 0.52, flareOut: 0.10, notchBot: 0.06,
    }));
    const cheekL = new THREE.Mesh(cheekGuardGeo, shadedMat);
    cheekL.position.set(0.14, 0.23, 0.20);
    cheekL.rotation.set(-0.08, 0.58, -0.12);
    const cheekR = new THREE.Mesh(cheekGuardGeo, shadedMat);
    cheekR.position.set(-0.14, 0.23, 0.20);
    cheekR.rotation.set(-0.08, -0.58, 0.12);

    // Gilded sagittal nasal ridge crest down the brow
    const nasalCrestGeo = trackGeo(buildCurvedHornGeo(0.24, 0.032, 0, -0.02, 0.08, 6, 5, GILDED, RIM_GOLD));
    const nasalCrest = new THREE.Mesh(nasalCrestGeo, shadedMat);
    nasalCrest.position.set(0, 0.40, 0.22);
    nasalCrest.rotation.x = Math.PI - 0.14;

    // Razor-sharp crimson-magenta visor slit (strictly clamped <= 2.2)
    const visorSlit = new THREE.Mesh(trackGeo(buildVisorSlitGeo()), this.visorEyeMat);
    visorSlit.position.set(0, 0.235, 0.275);

    // Swept-back curved twin lunar horns (`buildCurvedHornGeo` -> ~3.86-block apex)
    const helmHornLGeo = trackGeo(buildCurvedHornGeo(0.64, 0.066, 0.28, 0.06, -0.32, 10, 6, GILDED, RIM_GOLD));
    const helmHornRGeo = trackGeo(buildCurvedHornGeo(0.64, 0.066, -0.28, 0.06, -0.32, 10, 6, GILDED, RIM_GOLD));
    const helmInnerHornLGeo = trackGeo(buildCurvedHornGeo(0.38, 0.042, 0.12, 0.08, -0.20, 7, 5, OBSIDIAN, RIM_MOON));
    const helmInnerHornRGeo = trackGeo(buildCurvedHornGeo(0.38, 0.042, -0.12, 0.08, -0.20, 7, 5, OBSIDIAN, RIM_MOON));

    const helmHornL = new THREE.Mesh(helmHornLGeo, shadedMat);
    helmHornL.position.set(0.16, 0.34, 0.06);
    helmHornL.rotation.set(-0.18, 0.10, -0.22);
    const helmHornR = new THREE.Mesh(helmHornRGeo, shadedMat);
    helmHornR.position.set(-0.16, 0.34, 0.06);
    helmHornR.rotation.set(-0.18, -0.10, 0.22);

    const helmInnerL = new THREE.Mesh(helmInnerHornLGeo, shadedMat);
    helmInnerL.position.set(0.11, 0.42, -0.02);
    helmInnerL.rotation.set(-0.28, 0.08, -0.12);
    const helmInnerR = new THREE.Mesh(helmInnerHornRGeo, shadedMat);
    helmInnerR.position.set(-0.11, 0.42, -0.02);
    helmInnerR.rotation.set(-0.28, -0.08, 0.12);

    // Floating crimson eclipse crest gem above brow
    const crownGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.072, 0)), this.coreSigilMat);
    crownGem.position.set(0, 0.62, 0.14);
    crownGem.scale.set(0.75, 1.45, 0.48);

    this.skel.head.add(
      new THREE.Mesh(helmGeo, shadedMat),
      new THREE.Mesh(browCrownGeo, shadedMat),
      cheekL, cheekR, nasalCrest, visorSlit,
      helmHornL, helmHornR, helmInnerL, helmInnerR, crownGem,
    );

    // =========================================================================
    // 5. Sculpted Multi-Joint Legs (`hip -> knee -> ankle` + Sabatons)
    // =========================================================================
    const thighGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.72, rx: 0.125, rz: 0.135, zOff: -0.01 },
        { y: -0.54, rx: 0.155, rz: 0.165, frontCrest: 0.04 },
        { y: -0.34, rx: 0.185, rz: 0.195, zOff: 0.01, frontCrest: 0.055, sideFlare: 0.08 },
        { y: -0.14, rx: 0.20, rz: 0.205, zOff: 0.01, frontCrest: 0.04, sideFlare: 0.08 },
        { y: 0.04, rx: 0.17, rz: 0.17 },
      ],
      8,
      OBSIDIAN,
      RIM_MOON,
    ));
    const thighTrimGeo = trackGeo(buildCurvedPlateGeo(0.22, 0.48, 0.07, 0.032, GILDED, RIM_GOLD, {
      taperBot: 0.65, flareOut: 0.06, notchBot: 0.06,
    }));
    const kneeCopGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.11, rx: 0.13, rz: 0.12, zOff: 0.04, frontCrest: 0.07 },
        { y: 0.00, rx: 0.155, rz: 0.14, zOff: 0.06, frontCrest: 0.11, sideFlare: 0.12 },
        { y: 0.12, rx: 0.125, rz: 0.11, zOff: 0.05, frontCrest: 0.08 },
      ],
      6,
      GILDED,
      RIM_GOLD,
      { metallicSpec: 0.38 },
    ));
    const kneeSpurGeo = trackGeo(buildCurvedHornGeo(0.22, 0.036, 0, 0.02, 0.10, 6, 5, GILDED, RIM_GOLD));

    const greaveGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.72, rx: 0.095, rz: 0.105, zOff: -0.01, frontCrest: 0.03 },
        { y: -0.54, rx: 0.125, rz: 0.14, zOff: -0.02, frontCrest: 0.06, backCrest: 0.04 },
        { y: -0.32, rx: 0.155, rz: 0.17, zOff: -0.03, frontCrest: 0.085, backCrest: 0.06, sideFlare: 0.08 },
        { y: -0.13, rx: 0.15, rz: 0.155, zOff: -0.01, frontCrest: 0.075 },
        { y: 0.02, rx: 0.13, rz: 0.13 },
      ],
      8,
      OBSIDIAN_DARK,
      RIM_MOON,
      { aoStrength: 0.28, metallicSpec: 0.26 },
    ));
    const shinRidgeGeo = trackGeo(buildCurvedPlateGeo(0.14, 0.62, 0.06, 0.034, GILDED, RIM_GOLD, {
      taperBot: 0.56, flareOut: 0.05, notchBot: 0.08,
    }));
    const sabatonGeo = trackGeo(buildSabatonGeo());
    const instepLameGeo = trackGeo(buildCurvedPlateGeo(0.18, 0.22, 0.06, 0.026, GILDED, RIM_GOLD, {
      taperBot: 0.55, flareOut: 0.04, notchBot: 0.04,
    }));
    const heelSpurGeo = trackGeo(buildCurvedHornGeo(0.16, 0.028, 0, -0.02, -0.12, 5, 4, SLATE_STEEL, RIM_MOON));

    const populateLeg = (hip: THREE.Group, knee: THREE.Group, ankle: THREE.Group, sign: number): void => {
      hip.add(new THREE.Mesh(thighGeo, shadedMat));
      const tTrim = new THREE.Mesh(thighTrimGeo, shadedMat);
      tTrim.position.set(sign * 0.13, -0.14, 0.04);
      tTrim.rotation.y = sign * 1.15;
      hip.add(tTrim);

      knee.add(new THREE.Mesh(kneeCopGeo, shadedMat), new THREE.Mesh(greaveGeo, shadedMat));
      const kSpur = new THREE.Mesh(kneeSpurGeo, shadedMat);
      kSpur.position.set(0, 0.04, 0.15);
      kSpur.rotation.x = 0.28;
      const sRidge = new THREE.Mesh(shinRidgeGeo, shadedMat);
      sRidge.position.set(0, -0.10, 0.13);
      knee.add(kSpur, sRidge);

      ankle.add(new THREE.Mesh(sabatonGeo, shadedMat));
      const instep = new THREE.Mesh(instepLameGeo, shadedMat);
      instep.position.set(0, 0.00, 0.12);
      instep.rotation.x = -0.92;
      const hSpur = new THREE.Mesh(heelSpurGeo, shadedMat);
      hSpur.position.set(0, -0.08, -0.11);
      hSpur.rotation.x = -Math.PI * 0.45;
      ankle.add(instep, hSpur);
    };
    populateLeg(this.skel.hipL, this.skel.kneeL, this.skel.ankleL, 1);
    populateLeg(this.skel.hipR, this.skel.kneeR, this.skel.ankleR, -1);

    // =========================================================================
    // 6. Sculpted Multi-Joint Arms & Clawed Armored Gauntlets
    // =========================================================================
    const upperArmGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.56, rx: 0.105, rz: 0.11 },
        { y: -0.36, rx: 0.13, rz: 0.135, sideFlare: 0.08 },
        { y: -0.14, rx: 0.15, rz: 0.155, sideFlare: 0.10 },
        { y: 0.04, rx: 0.13, rz: 0.135 },
      ],
      8,
      OBSIDIAN,
      RIM_MOON,
    ));
    const couterGeo = trackGeo(buildCurvedPlateGeo(0.22, 0.22, 0.09, 0.036, GILDED, RIM_GOLD, {
      taperBot: 0.72, flareOut: 0.10, notchBot: 0.05,
    }));
    const elbowBladeGeo = trackGeo(buildCurvedHornGeo(0.28, 0.036, 0, -0.04, -0.16, 6, 5, SLATE_STEEL, RIM_MOON));

    const vambraceGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.54, rx: 0.095, rz: 0.10, frontCrest: 0.03 },
        { y: -0.36, rx: 0.125, rz: 0.13, frontCrest: 0.05, sideFlare: 0.10 },
        { y: -0.14, rx: 0.14, rz: 0.145, frontCrest: 0.055, sideFlare: 0.12 },
        { y: 0.02, rx: 0.11, rz: 0.115 },
      ],
      8,
      OBSIDIAN_DARK,
      RIM_MOON,
      { metallicSpec: 0.28 },
    ));
    const vambraceFinGeo = trackGeo(buildCurvedPlateGeo(0.14, 0.42, 0.06, 0.032, GILDED, RIM_GOLD, {
      taperBot: 0.54, flareOut: 0.10, notchBot: 0.06,
    }));
    const gauntletHandGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.18, rx: 0.075, rz: 0.085, frontCrest: 0.03 },
        { y: -0.08, rx: 0.095, rz: 0.105, frontCrest: 0.04 },
        { y: 0.01, rx: 0.088, rz: 0.095 },
      ],
      6,
      SLATE_STEEL,
      RIM_MOON,
      { metallicSpec: 0.34 },
    ));
    const clawGeo = trackGeo(buildCurvedHornGeo(0.16, 0.020, 0, -0.02, 0.06, 5, 4, GILDED, RIM_GOLD));

    const populateArm = (
      shoulder: THREE.Group,
      elbow: THREE.Group,
      wrist: THREE.Group,
      sign: number,
      splayClaws: boolean,
    ): void => {
      shoulder.add(new THREE.Mesh(upperArmGeo, shadedMat));

      elbow.add(new THREE.Mesh(vambraceGeo, shadedMat));
      const couter = new THREE.Mesh(couterGeo, shadedMat);
      couter.position.set(sign * 0.08, 0.09, -0.06);
      couter.rotation.y = sign * 2.1;
      const eBlade = new THREE.Mesh(elbowBladeGeo, shadedMat);
      eBlade.position.set(sign * 0.06, 0.02, -0.10);
      eBlade.rotation.set(-2.25, 0, sign * 0.18);
      const vFin = new THREE.Mesh(vambraceFinGeo, shadedMat);
      vFin.position.set(sign * 0.11, -0.08, 0.0);
      vFin.rotation.y = sign * Math.PI * 0.5;
      elbow.add(couter, eBlade, vFin);

      wrist.add(new THREE.Mesh(gauntletHandGeo, shadedMat));
      for (let f = 0; f < 4; f++) {
        const claw = new THREE.Mesh(clawGeo, shadedMat);
        const fNorm = (f - 1.5) / 1.5;
        claw.position.set(fNorm * 0.048, -0.15, 0.045);
        claw.rotation.set(splayClaws ? Math.PI - 0.35 : Math.PI - 0.85, 0, fNorm * (splayClaws ? 0.24 : 0.08));
        wrist.add(claw);
      }
    };
    populateArm(this.skel.shoulderL, this.skel.elbowL, this.skel.wristL, 1, true);
    populateArm(this.skel.shoulderR, this.skel.elbowR, this.skel.wristR, -1, false);

    // =========================================================================
    // 7. 3-Segment Velocity-Whipped Tattered Eclipse Cape (`cape1 -> cape2 -> cape3`)
    // =========================================================================
    const cape1Geo = trackGeo(buildClothSegmentGeo(1.06, 1.24, 0.78, OBSIDIAN_DARK, CRIMSON_VELVET, {
      tattered: false, pleatDepth: 0.055, hemGlow: false,
    }));
    const cape2Geo = trackGeo(buildClothSegmentGeo(1.22, 1.48, 0.78, OBSIDIAN_DARK, [0.34, 0.09, 0.26], {
      tattered: false, pleatDepth: 0.072, hemGlow: false,
    }));
    const cape3Geo = trackGeo(buildClothSegmentGeo(1.46, 1.86, 0.86, OBSIDIAN_DARK, [0.56, 0.14, 0.38], {
      tattered: true, pleatDepth: 0.090, hemGlow: true,
    }));
    const mantleCowlGeo = trackGeo(buildCurvedPlateGeo(0.92, 0.24, 0.14, 0.036, CRIMSON_VELVET, RIM_CRIMSON, {
      taperBot: 1.12, flareOut: 0.14, notchBot: 0.08,
    }));
    const mantleCowl = new THREE.Mesh(mantleCowlGeo, shadedMat);
    mantleCowl.position.set(0, 0.06, -0.02);
    mantleCowl.rotation.y = Math.PI;
    this.skel.cape1.add(new THREE.Mesh(cape1Geo, capeMat), mantleCowl);
    this.skel.cape2.add(new THREE.Mesh(cape2Geo, capeMat));
    this.skel.cape3.add(new THREE.Mesh(cape3Geo, capeMat));

    // =========================================================================
    // 8. Rotating Sculpted Crescent Astrolabe Halo (`skel.backMount`, clamped <= 2.1)
    // =========================================================================
    this.skel.backMount.position.set(0, MOONSWORD_PROPS.chestLen * 0.74, -0.52);

    const outerCrescentGeo = trackGeo(new THREE.TorusGeometry(1.26, 0.046, 8, 44, Math.PI * 1.54));
    const outerFrameGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(1.32, 0.022, 6, 36, Math.PI * 1.44),
      GILDED,
      RIM_GOLD,
      { metallicSpec: 0.40 },
    ));
    const innerAstroGeo = trackGeo(new THREE.TorusGeometry(0.88, 0.030, 6, 36, Math.PI * 1.72));
    const innerFrameGeo = trackGeo(bakeSculptedGeo(
      new THREE.TorusGeometry(0.76, 0.018, 6, 30),
      GILDED,
      RIM_GOLD,
      { metallicSpec: 0.38 },
    ));
    const haloSpikeGeo = trackGeo(buildCurvedHornGeo(0.32, 0.036, 0.04, 0, 0, 5, 4, GILDED, RIM_GOLD));
    const haloPipGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));

    const outerCrescent = new THREE.Mesh(outerCrescentGeo, this.haloMat);
    outerCrescent.rotation.z = -Math.PI * 0.27;
    const outerFrame = new THREE.Mesh(outerFrameGeo, shadedMat);
    outerFrame.rotation.z = -Math.PI * 0.22;
    this.backHaloOuter.add(outerCrescent, outerFrame);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(haloSpikeGeo, shadedMat);
      spike.position.set(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0);
      spike.rotation.z = a - Math.PI * 0.5;
      spike.scale.setScalar(i % 2 === 0 ? 1.0 : 0.65);
      this.backHaloOuter.add(spike);

      if (i % 2 === 0) {
        const pip = new THREE.Mesh(haloPipGeo, this.haloMat);
        pip.position.set(Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0);
        pip.rotation.z = a;
        pip.scale.set(0.55, 1.35, 0.55);
        this.backHaloOuter.add(pip);
      }
    }

    const innerAstro = new THREE.Mesh(innerAstroGeo, this.haloInnerMat);
    innerAstro.rotation.z = Math.PI * 0.14;
    const innerFrame = new THREE.Mesh(innerFrameGeo, shadedMat);
    this.backHaloInner.add(innerAstro, innerFrame);
    this.skel.backMount.add(this.backHaloOuter, this.backHaloInner);

    // =========================================================================
    // 9. Colossal 5.2-Block Sculpted Crescent Odachi Greatsword + Trail Markers
    //    Pommel (-0.96..-0.82) + Tsuka Hilt (-0.82..0) + Blade (0..4.24) = 5.20 blocks!
    // =========================================================================
    this.skel.weaponMount.position.set(0, -0.14, 0.06);

    const bladeGeo = trackGeo(buildOdachiBladeGeo(4.24, 0.54, 0.105));
    const edgeGeo = trackGeo(buildOdachiEdgeGeo(4.24, 0.54));
    const fullerVeinGeo = trackGeo(buildOdachiFullerVeinGeo(4.24, 0.54, 0.105));

    const hiltGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.82, rx: 0.056, rz: 0.072 },
        { y: -0.62, rx: 0.048, rz: 0.062 },
        { y: -0.38, rx: 0.052, rz: 0.066 },
        { y: -0.14, rx: 0.058, rz: 0.074 },
        { y: 0.02, rx: 0.074, rz: 0.092 },
      ],
      8,
      OBSIDIAN_DARK,
      RIM_MOON,
    ));
    const pommelGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.96, rx: 0.024, rz: 0.024 },
        { y: -0.89, rx: 0.088, rz: 0.105, frontCrest: 0.04, backCrest: 0.04 },
        { y: -0.81, rx: 0.058, rz: 0.072 },
      ],
      6,
      GILDED,
      RIM_GOLD,
      { metallicSpec: 0.40 },
    ));
    const pommelHookGeo = trackGeo(buildCurvedHornGeo(0.24, 0.036, 0, -0.02, -0.14, 6, 5, GILDED, RIM_GOLD));

    // Winged sculpted lunar crescent crossguard (zero BoxGeometry!)
    const guardWingFwdGeo = trackGeo(buildCurvedHornGeo(0.56, 0.068, 0, 0.12, 0.24, 8, 6, GILDED, RIM_GOLD));
    const guardWingBackGeo = trackGeo(buildCurvedHornGeo(0.48, 0.062, 0, 0.10, -0.22, 8, 6, GILDED, RIM_GOLD));
    const guardCoreGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.16, 0), GILDED, RIM_GOLD, { metallicSpec: 0.42 }));
    const guardRingGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.028, 6, 28));

    const guardFwd = new THREE.Mesh(guardWingFwdGeo, shadedMat);
    guardFwd.position.set(0, 0.02, 0.08);
    guardFwd.rotation.x = 1.08;
    const guardBack = new THREE.Mesh(guardWingBackGeo, shadedMat);
    guardBack.position.set(0, 0.02, -0.08);
    guardBack.rotation.x = -1.08;
    const guardCore = new THREE.Mesh(guardCoreGeo, shadedMat);
    guardCore.position.set(0, 0.02, 0.0);
    guardCore.scale.set(0.75, 1.05, 1.25);
    const guardJewel = new THREE.Mesh(coreDiamondGeo, this.coreSigilMat);
    guardJewel.position.set(0, 0.02, 0.15);
    guardJewel.scale.set(0.65, 1.10, 0.65);

    const pommelHook = new THREE.Mesh(pommelHookGeo, shadedMat);
    pommelHook.position.set(0, -0.88, -0.04);
    pommelHook.rotation.x = Math.PI + 0.35;

    this.guardMoonRing = new THREE.Mesh(guardRingGeo, this.guardRingMat);
    this.guardMoonRing.position.set(0, 0.04, 0.02);
    this.guardMoonRing.rotation.y = Math.PI * 0.5;

    // Crossguard 4-point HDR star-glint (flashes crisply during windup & levitation)
    const gH = new THREE.Mesh(trackGeo(buildGlintDiamondGeo(2.3, 0.20)), this.glintMat);
    const gV = new THREE.Mesh(trackGeo(buildGlintDiamondGeo(1.9, 0.17)), this.glintMat);
    gV.rotation.z = Math.PI * 0.5;
    this.swordGlint.add(gH, gV);
    this.swordGlint.position.set(0, 0.10, 0.24);
    this.swordGlint.scale.setScalar(0.001);
    this.swordGlint.visible = false;

    // Live WeaponTrailRibbon markers anchored along the Odachi blade edge
    this.trailBase.position.set(0, 0.52, 0.20);
    this.trailTip.position.set(0, 4.24, 0.16);

    this.skel.weaponMount.add(
      new THREE.Mesh(bladeGeo, bladeCoreMat),
      new THREE.Mesh(edgeGeo, this.bladeEdgeMat),
      new THREE.Mesh(fullerVeinGeo, this.bladeRuneMat),
      new THREE.Mesh(hiltGeo, shadedMat),
      new THREE.Mesh(pommelGeo, shadedMat),
      pommelHook,
      guardFwd,
      guardBack,
      guardCore,
      guardJewel,
      this.guardMoonRing,
      this.swordGlint,
      this.trailBase,
      this.trailTip,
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
    const staggerDarkRingGeo = trackGeo(new THREE.TorusGeometry(0.74, 0.056, 6, 18));
    const staggerRuneRingGeo = trackGeo(new THREE.TorusGeometry(0.74, 0.022, 6, 24));
    const staggerShardGeo = trackGeo(new THREE.ConeGeometry(0.068, 0.26, 4));
    this.staggerFractureHalo.name = 'staggerFractureHalo';
    this.staggerFractureHalo.position.set(0, 0.96, 0.46);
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
      shard.position.set(Math.cos(ang) * 0.80, Math.sin(ang) * 0.80, (i % 2 === 0 ? 0.03 : -0.03));
      shard.rotation.z = ang - Math.PI * 0.5;
      shard.scale.set(1, i % 2 === 0 ? 1.08 : 0.82, 0.72);
      this.staggerFractureShards.add(shard);
    }
    this.skel.chest.add(this.staggerFractureHalo);

    // World-space dark-core + HDR-rim slash ribbon
    this.trail = new WeaponTrailRibbon(scene, TRAIL_CORE_P1, TRAIL_RIM_P1, 26, 0.30);

    // Initialize into coiled iaijutsu combat stance immediately
    applyBossPose(this.skel, this.buildIdlePose(0, 0, 0), 0, 0, 0, 0, 100);

    this.group.traverse((obj) => { obj.frustumCulled = false; });
    this.scene.add(this.group);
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
    if (this.disposed) return;
    this._active = false;
    this._mobId = -1;
    this._atkState = 0;
    this._stagger = 0;
    this.staggerBlend = 0;
    this.atkTimer = 0;
    this.moveSpeed = 0;
    this.spinAngle = 0;
    this.staggerFractureHalo.visible = false;
    this.group.visible = false;
    this.trail.clear();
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

    this._active = true;
    this._mobId = mobId;
    if (stagger !== undefined) {
      this._stagger = clamp(stagger, 0, 1);
    }

    if (atkState !== this._atkState) {
      this._atkState = atkState;
      this.atkTimer = 0;
      if (atkState !== 3) this.spinAngle = 0;
      this.trail.clear();
    }

    if (!wasActive) {
      this.curX = x;
      this.curY = y;
      this.curZ = z;
      this.curYaw = yaw;
      this.skel._prevYaw = yaw;
      this.group.position.set(x, y, z);
      this.group.rotation.y = yaw;
      this.phase2Blend = phase >= 2 ? 1 : 0;
      this.trail.clear();
    }

    this.group.visible = true;
  }

  private buildIdlePose(time: number, speedK: number, p2: number) {
    const p = createNeutralPose();
    const breathe = Math.sin(time * 2.4);
    const gazeScan = Math.sin(time * 1.15) * 0.11;
    const runK = smoothstep(0.08, 0.85, speedK);

    // Coiled low iaijutsu combat stance transitioning fluidly into forward predator sprint
    p.rigY = p2 * 0.12 + (1 - runK) * breathe * 0.018 + runK * Math.abs(Math.sin(this.walkPhase)) * 0.08;
    p.pelvisDrop = lerp(-0.14 + breathe * 0.015, -0.18 + Math.cos(this.walkPhase * 2) * 0.06, runK);
    p.pelvisRx = lerp(0.06, 0.16, runK);
    p.pelvisRy = lerp(-0.22, Math.sin(this.walkPhase) * 0.18, runK);
    p.pelvisRz = lerp(-0.04, -Math.sin(this.walkPhase) * 0.06, runK);

    p.spineRx = lerp(0.10, 0.18, runK);
    p.spineRy = lerp(-0.12, -Math.sin(this.walkPhase) * 0.14, runK);
    p.chestRx = lerp(0.08 + breathe * 0.032, 0.16, runK);
    p.chestRy = lerp(-0.16, -0.10 - Math.sin(this.walkPhase) * 0.16, runK);

    // Head locks gaze aggressively over front shoulder
    p.headRx = lerp(-0.08 - breathe * 0.025, -0.22, runK);
    p.headRy = lerp(0.42 + gazeScan, 0.12 + gazeScan * 0.4, runK);
    p.headRz = lerp(-0.04, 0, runK);

    // Staggered coiled legs in idle -> full multi-joint knee-bending sprint stride when moving
    const strideSin = Math.sin(this.walkPhase);
    const strideCos = Math.cos(this.walkPhase);
    const runHipL = -strideSin * 0.68;
    const runHipR = strideSin * 0.68;
    const runKneeL = 0.24 + Math.max(0, strideCos) * 0.78 + Math.max(0, strideSin) * 0.22;
    const runKneeR = 0.24 + Math.max(0, -strideCos) * 0.78 + Math.max(0, -strideSin) * 0.22;

    p.hipLRx = lerp(-0.30, runHipL, runK);
    p.hipLRy = lerp(0.18, 0.06, runK);
    p.hipLRz = lerp(0.10, 0.05, runK);
    p.kneeLRx = lerp(0.38, runKneeL, runK);
    p.ankleLRx = lerp(-0.08, -(runHipL + runKneeL) * 0.45, runK);

    p.hipRRx = lerp(0.14, runHipR, runK);
    p.hipRRy = lerp(-0.22, -0.06, runK);
    p.hipRRz = lerp(-0.12, -0.05, runK);
    p.kneeRRx = lerp(0.28, runKneeR, runK);
    p.ankleRRx = lerp(-0.32, -(runHipR + runKneeR) * 0.45, runK);

    // Sword arm (R): poised diagonally across/flank with clearly bent elbow (elRRx < -0.55)
    p.shRRx = lerp(0.22 + breathe * 0.04, 0.56 + strideSin * 0.16, runK);
    p.shRRy = lerp(-0.24, -0.18, runK);
    p.shRRz = lerp(-0.26, -0.34, runK);
    p.elRRx = lerp(-0.78 + breathe * 0.03, -0.62, runK);
    p.wrRRx = lerp(0.16, 0.24, runK);
    p.wrRRz = lerp(-0.18, -0.24, runK);
    p.weaponRx = lerp(1.06, 1.28, runK);
    p.weaponRz = lerp(-0.26, -0.32, runK);

    // Off-hand (L): raised martial guard in idle, counter-pumping during sprint
    p.shLRx = lerp(-0.68 + breathe * 0.04, -0.46 + strideSin * 0.52, runK);
    p.shLRy = lerp(0.22, 0.10, runK);
    p.shLRz = lerp(0.28, 0.34, runK);
    p.elLRx = lerp(-0.94, -0.84, runK);
    p.wrLRx = -0.18;
    p.wrLRz = 0.24;

    p.capeLift = 0.24 + runK * 0.48 + p2 * 0.16;
    p.capeWaveAmp = 0.075 + runK * 0.075 + p2 * 0.03;
    return p;
  }

  update(
    dt: number,
    time: number,
    trackedPos?: {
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
      return;
    }

    const step = Math.max(0, Math.min(0.1, dt));
    this.atkTimer += step;

    // Target transform: prefer live interpolated mob position if client supplied it
    const tx = typeof trackedPos?.x === 'number' ? trackedPos.x : this.syncedX;
    const ty = typeof trackedPos?.y === 'number' ? trackedPos.y : this.syncedY;
    const tz = typeof trackedPos?.z === 'number' ? trackedPos.z : this.syncedZ;
    const tyaw = typeof trackedPos?.yaw === 'number' ? trackedPos.yaw : this.syncedYaw;

    // Stagger-break / posture-broken state resolution
    let rawStagger = this._stagger;
    if (this._atkState === 6) rawStagger = 1;
    if (trackedPos) {
      if (typeof trackedPos.stagger === 'number') rawStagger = Math.max(rawStagger, clamp(trackedPos.stagger, 0, 1));
      if (typeof trackedPos.stun === 'number') rawStagger = Math.max(rawStagger, clamp(trackedPos.stun, 0, 1));
      if (trackedPos.staggered || trackedPos.postureBroken) rawStagger = 1;
    }
    this.staggerBlend = lerp(this.staggerBlend, rawStagger, step > 0 ? 1 - Math.exp(-14 * step) : 1);

    const posAlpha = step > 0 ? 1 - Math.exp(-16 * step) : 1;
    const yawAlpha = step > 0 ? 1 - Math.exp(-14 * step) : 1;
    const prevX = this.curX;
    const prevZ = this.curZ;
    this.curX = lerp(this.curX, tx, posAlpha);
    this.curY = lerp(this.curY, ty, posAlpha);
    this.curZ = lerp(this.curZ, tz, posAlpha);
    this.curYaw = lerpAngle(this.curYaw, tyaw, yawAlpha);

    const instSpeed = step > 1e-4 ? Math.hypot(this.curX - prevX, this.curZ - prevZ) / step : 0;
    this.moveSpeed = lerp(this.moveSpeed, instSpeed, step > 0 ? 1 - Math.exp(-10 * step) : 1);
    const speedK = clamp(this.moveSpeed / 5.5, 0, 1);
    this.walkPhase += step * (3.4 + speedK * 7.2);

    this.group.visible = true;
    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.y = this.curYaw;

    // Smooth Phase-2 overdrive blend (0 = Phase 1 eclipse violet, 1 = Phase 2 crimson overdrive)
    const p2Target = this._phase >= 2 ? 1 : 0;
    this.phase2Blend = lerp(this.phase2Blend, p2Target, step > 0 ? 1 - Math.exp(-5 * step) : 1);
    const p2 = this.phase2Blend;
    const lowHpRage = clamp(1 - this._hp / this._maxHp, 0, 1);

    let pose = this.buildIdlePose(time, speedK, p2);
    let stiffness = 18;
    let trailEmitting = false;
    let edgeBoost = 1.0 + p2 * 0.22 + lowHpRage * 0.10;
    let haloSpeed = 1.25 + p2 * 1.65;
    let haloScale = 1.0 + p2 * 0.16 + Math.sin(time * (2.6 + p2 * 2.4)) * (0.035 + p2 * 0.045);
    let showGlint = false;
    let glintScale = 1.0;

    if (rawStagger > 0.05 || this._atkState === 6) {
      // Articulated Stagger-Break / Posture-Broken Kneel Pose with micro-tremor shiver
      const tremor = Math.sin(time * 34) * 0.045 + Math.sin(time * 53) * 0.03;
      const lateralTremor = Math.cos(time * 43) * 0.032;
      pose = createNeutralPose();
      pose.rigY = 0;
      pose.rigRx = 0.04;
      pose.pelvisDrop = -0.56;
      pose.pelvisRx = 0.22;
      pose.pelvisRy = -0.10;
      pose.spineRx = 0.36 + tremor;
      pose.spineRz = lateralTremor;
      pose.chestRx = 0.42 + tremor * 0.85;
      pose.chestRy = -0.08;
      pose.chestRz = -lateralTremor * 0.8;
      pose.headRx = 0.44 + tremor * 1.15;
      pose.headRy = lateralTremor * 1.4;

      // Grounded asymmetric kneel legs: planted left boot & floor-kissing right knee
      pose.hipLRx = -1.66;
      pose.hipLRy = 0.16;
      pose.hipLRz = 0.14;
      pose.kneeLRx = 1.42;
      pose.ankleLRx = -0.02;

      pose.hipRRx = -0.04;
      pose.hipRRy = -0.14;
      pose.hipRRz = -0.12;
      pose.kneeRRx = 1.38;
      pose.ankleRRx = 0.50;

      // Heavy Odachi splayed diagonally outward/back above the arena floor (zero floor clipping)
      pose.shRRx = 0.16 + tremor * 0.9;
      pose.shRRy = -0.32;
      pose.shRRz = -0.46;
      pose.elRRx = -0.78;
      pose.wrRRx = -0.06;
      pose.weaponRx = -0.72;
      pose.weaponRy = 0.18;
      pose.weaponRz = 1.48;

      pose.shLRx = 0.12 - tremor * 0.9;
      pose.shLRy = 0.22;
      pose.shLRz = 0.28;
      pose.elLRx = -0.92;
      pose.wrLRx = 0.12;

      pose.capeLift = 0.12;
      pose.capeWaveAmp = 0.035;
      trailEmitting = false;
      showGlint = false;
      haloSpeed = 0.35;
      haloScale = 0.92;
      stiffness = 24;
    } else switch (this._atkState) {
      case 1: {
        // 1 = Windup Raise: deep anticipation crouch + coiled spine + high cocked Odachi + star-glint
        const charge = easeInOutCubic(clamp(this.atkTimer / 0.42, 0, 1));
        const pulse = 0.5 + 0.5 * Math.sin(time * 18);
        pose = createNeutralPose();
        pose.rigY = p2 * 0.14;
        pose.pelvisDrop = lerp(-0.14, -0.34, charge);
        pose.pelvisRx = lerp(0.06, 0.18, charge);
        pose.pelvisRy = lerp(-0.22, -0.54, charge);
        pose.spineRx = lerp(0.10, -0.14, charge);
        pose.spineRy = lerp(-0.12, -0.26, charge);
        pose.chestRx = lerp(0.08, -0.18, charge);
        pose.chestRy = lerp(-0.16, -0.52, charge);
        pose.headRx = lerp(-0.08, 0.08, charge);
        pose.headRy = lerp(0.42, 0.92, charge);

        // Deeply bent coiled anticipation knees
        pose.hipLRx = lerp(-0.30, -0.62, charge);
        pose.hipLRy = 0.22;
        pose.hipLRz = 0.14;
        pose.kneeLRx = lerp(0.38, 0.90, charge);
        pose.ankleLRx = lerp(-0.08, -0.28, charge);

        pose.hipRRx = lerp(0.14, 0.28, charge);
        pose.hipRRy = -0.26;
        pose.hipRRz = -0.16;
        pose.kneeRRx = lerp(0.28, 0.70, charge);
        pose.ankleRRx = lerp(-0.32, -0.68, charge);

        // Cocked high sword arm with bent elbow + off-hand guard
        pose.shRRx = lerp(0.22, -2.32, charge);
        pose.shRRy = lerp(-0.24, -0.32, charge);
        pose.shRRz = lerp(-0.26, -0.54, charge);
        pose.elRRx = lerp(-0.78, -1.16, charge);
        pose.wrRRx = lerp(0.16, -0.22, charge);
        pose.weaponRx = lerp(1.06, 0.36, charge);
        pose.weaponRz = lerp(-0.26, 0.24, charge);

        pose.shLRx = lerp(-0.68, -1.36, charge);
        pose.shLRy = 0.36;
        pose.shLRz = lerp(0.28, -0.22, charge);
        pose.elLRx = lerp(-0.94, -1.04, charge);

        pose.capeLift = 0.56 + charge * 0.28;
        pose.capeWaveAmp = 0.12;
        edgeBoost = 1.18 + charge * 0.18;
        showGlint = true;
        glintScale = 0.72 + charge * 0.72 + pulse * 0.24;
        stiffness = 22;
        break;
      }
      case 2: {
        // 2 = Diagonal Cleave Dash: strikeSnapCurve anticipation -> explosive whip -> follow-through + trail!
        const u = clamp(this.atkTimer / 0.42, 0, 1);
        const sc = strikeSnapCurve(u, 0.16, 0.58, 0.14);
        const sw = sc.strike;
        pose = createNeutralPose();
        pose.rigY = 0.06 + p2 * 0.12;
        pose.rigRx = lerp(-0.08, 0.28, sw);
        pose.pelvisDrop = lerp(-0.32, -0.28, sw);
        pose.pelvisRx = lerp(0.16, 0.24, sw);
        pose.pelvisRy = lerp(-0.56, 0.58, sw);
        pose.spineRx = lerp(-0.12, 0.18, sw);
        pose.spineRy = lerp(-0.26, 0.34, sw);
        pose.chestRx = lerp(-0.18, 0.30, sw);
        pose.chestRy = lerp(-0.54, 0.68, sw);
        pose.headRx = lerp(0.06, -0.24, sw);
        pose.headRy = lerp(0.88, -0.68, sw);

        // Ferocious forward lunge driving deep through front knee
        pose.hipLRx = lerp(-0.56, -0.74, sw);
        pose.hipLRy = 0.18;
        pose.hipLRz = 0.12;
        pose.kneeLRx = lerp(0.84, 0.94, sw);
        pose.ankleLRx = -0.22;

        pose.hipRRx = lerp(0.24, 0.58, sw);
        pose.hipRRy = -0.22;
        pose.hipRRz = -0.14;
        pose.kneeRRx = lerp(0.68, 0.36, sw);
        pose.ankleRRx = -0.58;

        // Explosive overhead-right to low-left diagonal whip with elbow extension snap
        pose.shRRx = lerp(-2.36, 0.66, sw);
        pose.shRRy = lerp(-0.34, 0.62, sw);
        pose.shRRz = lerp(-0.54, 0.86, sw);
        pose.elRRx = lerp(-1.16, -0.28, sw);
        pose.wrRRx = lerp(-0.20, 0.32, sw);
        pose.weaponRx = lerp(0.36, 1.34, sw);
        pose.weaponRz = lerp(0.24, -0.54, sw);

        pose.shLRx = lerp(-1.32, 0.72, sw);
        pose.shLRz = lerp(-0.18, 0.64, sw);
        pose.elLRx = lerp(-1.02, -0.62, sw);

        pose.capeLift = 0.96 + (1 - u) * 0.22;
        pose.capeWaveAmp = 0.14;
        trailEmitting = sc.isSwinging;
        edgeBoost = 1.24 + sc.impactPulse * 0.18;
        haloSpeed = 3.2 + p2 * 2.2;
        stiffness = 30;
        break;
      }
      case 3: {
        // 3 = Horizontal Cross-Slash Spin: leaning 360° whirlwind cleave + full circular trail!
        this.spinAngle += step * (14.5 + p2 * 4.5);
        pose = createNeutralPose();
        pose.rigY = 0.26 + p2 * 0.14;
        pose.rigRx = 0.20;
        pose.rigRy = this.spinAngle;
        pose.rigRz = 0.16;
        pose.directRigRy = true;

        pose.pelvisDrop = -0.20;
        pose.pelvisRx = 0.14;
        pose.pelvisRy = 0.26;
        pose.spineRx = 0.14;
        pose.chestRx = 0.18;
        pose.chestRy = 0.32;
        pose.headRx = -0.18;
        pose.headRy = -0.28;

        // Coiled centrifugal bent-knee stance
        pose.hipLRx = -0.46;
        pose.hipLRz = 0.18;
        pose.kneeLRx = 0.76;
        pose.ankleLRx = 0.24;

        pose.hipRRx = 0.34;
        pose.hipRRz = -0.18;
        pose.kneeRRx = 0.58;
        pose.ankleRRx = 0.28;

        // Wide horizontal sweep with bent elbow & extended Odachi arc
        pose.shRRx = -1.46;
        pose.shRRy = 0.28;
        pose.shRRz = -1.14;
        pose.elRRx = -0.38;
        pose.wrRRx = 0.16;
        pose.weaponRx = 1.28;
        pose.weaponRz = 0.32;

        pose.shLRx = -0.92;
        pose.shLRz = 1.02;
        pose.elLRx = -0.74;

        pose.capeLift = 1.08;
        pose.capeWaveAmp = 0.16;
        trailEmitting = true;
        edgeBoost = 1.25 + p2 * 0.15;
        haloSpeed = 4.6 + p2 * 2.4;
        stiffness = 26;
        break;
      }
      case 4: {
        // 4 = Cinematic 3-Phase Phase-2 Awakening Roar Choreography (Anticipation -> Skyward Roar -> Weighted Drop)
        const floatBob = Math.sin(time * 2.8);
        pose = createNeutralPose();
        if (this.atkTimer < 0.24) {
          // Phase A (0.00..0.24s): Coiled Anticipation Crouch
          const uA = easeInOutCubic(clamp(this.atkTimer / 0.24, 0, 1));
          pose.rigY = 0;
          pose.pelvisDrop = lerp(-0.16, -0.54, uA);
          pose.pelvisRx = lerp(0.08, 0.24, uA);
          pose.pelvisRy = lerp(-0.20, -0.12, uA);
          pose.spineRx = lerp(0.10, 0.28, uA);
          pose.chestRx = lerp(0.10, 0.36, uA);
          pose.headRx = lerp(-0.04, 0.22, uA);

          pose.hipLRx = lerp(-0.34, -0.78, uA);
          pose.hipLRy = 0.16;
          pose.hipLRz = 0.14;
          pose.kneeLRx = lerp(0.42, 1.12, uA);
          pose.ankleLRx = lerp(-0.10, -0.34, uA);

          pose.hipRRx = lerp(0.14, -0.64, uA);
          pose.hipRRy = -0.16;
          pose.hipRRz = -0.14;
          pose.kneeRRx = lerp(0.32, 1.12, uA);
          pose.ankleRRx = lerp(-0.26, -0.38, uA);

          // Arms & Odachi pulled tightly inward across chest
          pose.shRRx = lerp(0.18, -0.76, uA);
          pose.shRRy = lerp(-0.20, 0.42, uA);
          pose.shRRz = lerp(-0.24, 0.32, uA);
          pose.elRRx = lerp(-0.78, -1.24, uA);
          pose.weaponRx = lerp(1.06, 0.62, uA);
          pose.weaponRz = lerp(-0.22, 0.36, uA);

          pose.shLRx = lerp(-0.62, -0.88, uA);
          pose.shLRy = lerp(0.22, -0.38, uA);
          pose.shLRz = lerp(0.28, -0.24, uA);
          pose.elLRx = lerp(-0.92, -1.28, uA);

          pose.capeLift = lerp(0.24, 0.10, uA);
          pose.capeWaveAmp = 0.06;
          edgeBoost = 1.10 + uA * 0.16;
          haloSpeed = 2.6 + uA * 2.2;
          haloScale = lerp(1.0, 0.88, uA);
          showGlint = true;
          glintScale = 0.85 + uA * 0.45;
          stiffness = 26;
        } else if (this.atkTimer <= 1.35) {
          // Phase B (0.24..1.35s): Explosive Chest-Flared Skyward Roar with Overshoot
          const surge = easeOutBack(clamp((this.atkTimer - 0.24) / 0.34, 0, 1), 1.9);
          const surgeC = clamp(surge, 0, 1);
          const roarVib = Math.sin(time * 42) * 0.045 * smoothstep(0.26, 0.44, this.atkTimer);
          pose.rigY = lerp(0.0, 1.54, surge) + floatBob * 0.08 * surgeC;
          pose.rigRx = lerp(0.10, -0.14, surgeC);
          pose.pelvisDrop = lerp(-0.54, 0.04, surgeC);
          pose.pelvisRx = lerp(0.24, -0.14, surgeC);
          pose.pelvisRy = -0.22 * surgeC;
          pose.spineRx = lerp(0.28, -0.26, surge);
          pose.spineRy = -0.08 * surgeC;
          pose.chestRx = lerp(0.36, -0.40, surge) + roarVib * 0.55;
          pose.chestRy = -0.16 * surgeC;
          pose.headRx = lerp(0.22, -0.54, surge) + roarVib;
          pose.headRy = 0.20 * surgeC + Math.sin(time * 31) * 0.03;

          // Iconic asymmetric tucked left knee (> 1.0) & trailing right leg
          pose.hipLRx = lerp(-0.78, -0.86, surgeC) + floatBob * 0.05;
          pose.hipLRy = 0.18;
          pose.hipLRz = 0.16;
          pose.kneeLRx = lerp(1.12, 1.36, surgeC) - floatBob * 0.05;
          pose.ankleLRx = lerp(-0.34, 0.44, surgeC);

          pose.hipRRx = lerp(-0.64, 0.24, surgeC) - floatBob * 0.04;
          pose.hipRRy = -0.16;
          pose.hipRRz = -0.12;
          pose.kneeRRx = lerp(1.12, 0.30, surgeC) + floatBob * 0.04;
          pose.ankleRRx = lerp(-0.38, 0.48, surgeC);

          // Arms flung wide skyward with athletic bent elbows (<= -0.50, zero T-pose)
          pose.shRRx = lerp(-0.76, -2.18, surgeC) + floatBob * 0.05;
          pose.shRRy = lerp(0.42, 0.30, surgeC);
          pose.shRRz = lerp(0.32, -0.68, surgeC);
          pose.elRRx = lerp(-1.24, -0.66, surgeC);
          pose.wrRRz = -0.24;
          pose.weaponRx = lerp(0.62, 0.84, surgeC);
          pose.weaponRz = lerp(0.36, 0.34, surgeC);

          pose.shLRx = lerp(-0.88, -1.24, surgeC) - floatBob * 0.05;
          pose.shLRy = lerp(-0.38, 0.34, surgeC);
          pose.shLRz = lerp(-0.24, 0.78, surgeC);
          pose.elLRx = lerp(-1.28, -0.58, surgeC);
          pose.wrLRx = -0.34;

          pose.capeLift = lerp(0.10, 1.08, surgeC);
          pose.capeWaveAmp = 0.20;
          edgeBoost = 1.32;
          haloSpeed = 5.6;
          haloScale = 1.34 + Math.sin(time * 6.4) * 0.08;
          showGlint = true;
          glintScale = 1.24 + Math.sin(time * 12) * 0.22;
          stiffness = 22;
        } else {
          // Phase C (> 1.35s): Weighted Drop into Phase-2 Combat Hover/Stance
          const settleU = smoothstep(1.35, 1.90, this.atkTimer);
          pose.rigY = lerp(1.54, 0.42, settleU) + floatBob * 0.06;
          pose.rigRx = lerp(-0.14, 0.04, settleU);
          pose.pelvisDrop = lerp(0.04, -0.22, settleU);
          pose.pelvisRx = lerp(-0.14, 0.10, settleU);
          pose.pelvisRy = lerp(-0.22, -0.28, settleU);
          pose.spineRx = lerp(-0.26, 0.08, settleU);
          pose.spineRy = lerp(-0.08, -0.14, settleU);
          pose.chestRx = lerp(-0.40, 0.08, settleU);
          pose.chestRy = lerp(-0.16, -0.20, settleU);
          pose.headRx = lerp(-0.54, -0.10, settleU);
          pose.headRy = lerp(0.20, 0.42, settleU);

          pose.hipLRx = lerp(-0.86, -0.44, settleU);
          pose.hipLRy = 0.18;
          pose.hipLRz = 0.14;
          pose.kneeLRx = lerp(1.36, 0.58, settleU);
          pose.ankleLRx = lerp(0.44, -0.12, settleU);

          pose.hipRRx = lerp(0.24, 0.18, settleU);
          pose.hipRRy = -0.18;
          pose.hipRRz = -0.12;
          pose.kneeRRx = lerp(0.30, 0.44, settleU);
          pose.ankleRRx = lerp(0.48, -0.26, settleU);

          pose.shRRx = lerp(-2.18, -0.28, settleU);
          pose.shRRy = lerp(0.30, -0.24, settleU);
          pose.shRRz = lerp(-0.68, -0.32, settleU);
          pose.elRRx = lerp(-0.66, -0.82, settleU);
          pose.wrRRz = -0.20;
          pose.weaponRx = lerp(0.84, 1.08, settleU);
          pose.weaponRz = lerp(0.34, -0.22, settleU);

          pose.shLRx = lerp(-1.24, -0.78, settleU);
          pose.shLRy = lerp(0.34, 0.24, settleU);
          pose.shLRz = lerp(0.78, 0.36, settleU);
          pose.elLRx = lerp(-0.58, -0.92, settleU);
          pose.wrLRx = -0.24;

          pose.capeLift = lerp(1.08, 0.48, settleU);
          pose.capeWaveAmp = lerp(0.20, 0.12, settleU);
          edgeBoost = lerp(1.32, 1.20, settleU);
          haloSpeed = lerp(5.6, 3.2, settleU);
          haloScale = lerp(1.34, 1.16, settleU) + Math.sin(time * 4.8) * 0.05;
          showGlint = settleU < 0.7;
          glintScale = lerp(1.18, 0.72, settleU);
          stiffness = 18;
        }
        break;
      }
      case 5: {
        // 5 = Plunge Slam: high airborne coil -> diving vertical strike with trail -> deep knee-absorbing landing crouch
        const u = clamp(this.atkTimer / 0.48, 0, 1);
        const sc = strikeSnapCurve(u, 0.28, 0.68, 0.14);
        const dive = sc.strike;
        pose = createNeutralPose();

        pose.rigY = u < 0.28
          ? lerp(0.72, 1.18, easeInOutCubic(u / 0.28))
          : lerp(1.18, 0.0, smoothstep(0.28, 0.64, u));
        pose.rigRx = lerp(-0.18, 0.26, dive);
        pose.pelvisDrop = lerp(0.02, -0.44, dive);
        pose.pelvisRx = lerp(-0.14, 0.28, dive);
        pose.pelvisRy = lerp(-0.20, 0.16, dive);
        pose.spineRx = lerp(-0.18, 0.28, dive);
        pose.chestRx = lerp(-0.28, 0.42, dive);
        pose.chestRy = lerp(-0.22, 0.24, dive);
        pose.headRx = lerp(-0.24, 0.18, dive);

        // Airborne tight tuck -> deep shock-absorbing landing crouch
        pose.hipLRx = lerp(-0.76, -0.84, dive);
        pose.hipLRz = 0.18;
        pose.kneeLRx = lerp(1.26, 1.28, dive);
        pose.ankleLRx = lerp(0.42, -0.44, dive);

        pose.hipRRx = lerp(-0.42, 0.42, dive);
        pose.hipRRz = -0.18;
        pose.kneeRRx = lerp(1.04, 0.92, dive);
        pose.ankleRRx = lerp(0.38, -0.72, dive);

        // Overhead two-handed coil -> vertical earth-splitting slam
        pose.shRRx = lerp(-2.72, 0.44, dive);
        pose.shRRy = lerp(-0.16, 0.26, dive);
        pose.shRRz = lerp(-0.24, 0.22, dive);
        pose.elRRx = lerp(-1.10, -0.34, dive);
        pose.weaponRx = lerp(0.24, 1.48, dive);
        pose.weaponRz = lerp(0.10, -0.12, dive);

        pose.shLRx = lerp(-2.22, 0.56, dive);
        pose.shLRz = lerp(0.18, 0.44, dive);
        pose.elLRx = lerp(-0.98, -0.58, dive);

        pose.capeLift = lerp(1.18, 0.84, dive);
        pose.capeWaveAmp = 0.16;
        trailEmitting = sc.isSwinging;
        edgeBoost = 1.28 + sc.impactPulse * 0.16;
        haloSpeed = 3.6 + p2 * 2.2;
        stiffness = 28;
        break;
      }
      default:
        break;
    }

    // Apply multi-joint pose + automatic secondary physics (pauldrons, tassets, 3-segment cape whip)
    applyBossPose(this.skel, pose, step, time, this.curYaw, this.moveSpeed, stiffness);

    // Counter-rotating sculpted astrolabe halo & crossguard lunar ring
    this.backHaloOuter.rotation.z += step * haloSpeed;
    this.backHaloOuter.rotation.y = Math.sin(time * 1.35) * 0.16;
    this.backHaloInner.rotation.z -= step * haloSpeed * 1.45;
    this.skel.backMount.scale.setScalar(haloScale);

    this.guardMoonRing.rotation.x += step * (2.8 + p2 * 3.4);

    // Stagger vulnerability golden fracture halo animation
    if (this.staggerBlend > 0.02) {
      this.staggerFractureHalo.visible = true;
      const haloPulse = 1 + Math.sin(time * 10.5) * 0.055;
      this.staggerFractureHalo.scale.setScalar(lerp(0.62, 1.00, this.staggerBlend) * haloPulse);
      this.staggerFractureHalo.rotation.x = -1.04;
      this.staggerFractureShards.rotation.z -= step * 3.35;
      const gPulse = 0.94 + Math.sin(time * 14) * 0.08;
      setClampedRGB(this.staggerGoldMat.color, 1.76 * gPulse, 1.36 * gPulse, 0.28 * gPulse, 1.8);
    } else {
      this.staggerFractureHalo.visible = false;
    }

    // Update live world-space WeaponTrailRibbon (ensure world matrices are current first!)
    this.trail.setColors(
      [
        lerp(TRAIL_CORE_P1[0], TRAIL_CORE_P2[0], p2),
        lerp(TRAIL_CORE_P1[1], TRAIL_CORE_P2[1], p2),
        lerp(TRAIL_CORE_P1[2], TRAIL_CORE_P2[2], p2),
      ],
      [
        lerp(TRAIL_RIM_P1[0], TRAIL_RIM_P2[0], p2),
        lerp(TRAIL_RIM_P1[1], TRAIL_RIM_P2[1], p2),
        lerp(TRAIL_RIM_P1[2], TRAIL_RIM_P2[2], p2),
      ],
    );
    this.group.updateMatrixWorld(true);
    this.trail.update(step, time, this.trailBase, this.trailTip, trailEmitting);

    // Phase-1 lunar violet-silver -> Phase-2 vivid crimson overdrive [1.80, 0.24, 0.44] (ALL strictly clamped <= 1.8!)
    setClampedRGB(
      this.bladeEdgeMat.color,
      lerp(1.42, 1.80, p2) * edgeBoost,
      lerp(0.76, 0.24, p2) * edgeBoost,
      lerp(1.76, 0.44, p2) * edgeBoost,
      1.8,
    );
    setClampedRGB(
      this.bladeRuneMat.color,
      lerp(1.42, 1.78, p2),
      lerp(0.28, 0.22, p2),
      lerp(1.36, 0.42, p2),
      1.8,
    );
    setClampedRGB(
      this.haloMat.color,
      lerp(1.26, 1.80, p2),
      lerp(0.56, 0.24, p2),
      lerp(1.76, 0.44, p2),
      1.8,
    );
    setClampedRGB(
      this.haloInnerMat.color,
      lerp(1.52, 1.78, p2),
      lerp(0.34, 0.26, p2),
      lerp(1.38, 0.48, p2),
      1.8,
    );
    setClampedRGB(
      this.guardRingMat.color,
      lerp(1.48, 1.80, p2),
      lerp(0.56, 0.24, p2),
      lerp(1.74, 0.44, p2),
      1.8,
    );

    const sigilPulse = 0.92 + Math.sin(time * (3.6 + p2 * 3.4)) * 0.12 + p2 * 0.14;
    setClampedRGB(
      this.coreSigilMat.color,
      lerp(1.54, 1.80, p2) * sigilPulse,
      lerp(0.28, 0.24, p2) * sigilPulse,
      lerp(0.84, 0.44, p2) * sigilPulse,
      1.8,
    );
    const eyePulse = 0.94 + p2 * 0.12 + (showGlint ? 0.10 : 0);
    setClampedRGB(
      this.visorEyeMat.color,
      lerp(1.66, 1.80, p2) * eyePulse,
      lerp(0.26, 0.24, p2) * eyePulse,
      lerp(0.78, 0.44, p2) * eyePulse,
      1.8,
    );

    // Crossguard 4-point star-glint visibility & shimmer (strictly clamped <= 1.8)
    this.swordGlint.visible = showGlint;
    if (showGlint) {
      this.swordGlint.scale.setScalar(glintScale);
      this.swordGlint.rotation.z = time * 2.2;
      this.glintMat.opacity = 0.88;
      setClampedRGB(
        this.glintMat.color,
        lerp(1.68, 1.80, p2),
        lerp(0.62, 0.28, p2),
        lerp(1.36, 0.48, p2),
        1.8,
      );
    } else {
      this.swordGlint.scale.setScalar(0.001);
      this.glintMat.opacity = 0;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._active = false;
    this._mobId = -1;
    this.group.visible = false;
    this.trail.dispose(this.scene);
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
