// Live In-Combat 3D Tempest-Spear Sovereign (`Vajra-Jīmūt`):
// Predatory 3.9-block storm-valkyrie / thunder-lancer sovereign built on the high-craft sculpted
// multi-joint skeletal rig (`bossRig.ts`, zero raw box-men): V-tapered indigo & brushed-silver storm
// cuirass with glowing cyan lightning sternum conduit, swept curved lightning-fin pauldrons with
// twin thunder-coils, sculpted energy-wing storm vanes + counter-rotating electric Vajra back-halo,
// sleek crowned thunder-helm with sweeping Valkyrie horns & curved cyan-white HDR visor slit,
// articulated raptor-spurred lancer legs & clawed lightning gauntlets, 3-segment velocity-whipped
// tattered storm-cloak, and a colossal 5.5-block sculpted Vajra Lightning Halberd driving a live
// dark-core + HDR-rimmed `WeaponTrailRibbon`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type BossPoseTarget,
  type BossProportions,
  type BossSkeleton,
  type RGB,
  WeaponTrailRibbon,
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
} from './bossRig';

const TEMPEST_PROPS: BossProportions = {
  pelvisY: 1.40,
  hipX: 0.25,
  thighLen: 0.66,
  shinLen: 0.62,
  spineLen: 0.34,
  chestLen: 0.84,
  shoulderX: 0.60,
  shoulderY: 0.70,
  upperArmLen: 0.54,
  forearmLen: 0.52,
  neckY: 0.82,
  capeY: 0.76,
  capeZ: -0.26,
  capeSegLen: 0.74,
};

/** Curved predatory V-chevron visor slit hugging the contoured front face of the thunder-helm. */
function buildCurvedVisorGeo(width: number, height: number, curveZ: number, vDrop: number): THREE.BufferGeometry {
  const segs = 8;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const sx = (u - 0.5) * 2; // -1..1
    const absX = Math.abs(sx);
    const x = sx * width * 0.5;
    const z = Math.cos(sx * Math.PI * 0.5) * curveZ;
    const yCenter = -vDrop * (1 - absX);
    const halfH = height * 0.5 * (0.45 + 0.55 * (1 - absX * 0.55));

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = x;
    pos[i0 * 3 + 1] = yCenter - halfH;
    pos[i0 * 3 + 2] = z;
    pos[i1 * 3] = x;
    pos[i1 * 3 + 1] = yCenter + halfH;
    pos[i1 * 3 + 2] = z;

    if (i < segs) {
      idx.push(i0, i0 + 2, i1, i1, i0 + 2, i1 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

/** Swept sculpted storm-pinion energy wing vane extending outward along `sideX`, upward & back. */
function buildStormWingBladeGeo(
  sideX: -1 | 1,
  length: number,
  maxWidth: number,
  sweepY: number,
  sweepZ: number,
): THREE.BufferGeometry {
  const segs = 10;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const arch = Math.sin(u * Math.PI * 0.78);
    const x = sideX * (u * length);
    const y = u * sweepY + arch * 0.14;
    const z = u * sweepZ - Math.pow(u, 1.8) * 0.16;
    const w = maxWidth * Math.sin(Math.pow(u, 0.72) * Math.PI) * (1.12 - u * 0.32);

    const i0 = i * 2;
    const i1 = i0 + 1;
    // Leading razor spar edge
    pos[i0 * 3] = x;
    pos[i0 * 3 + 1] = y + w * 0.28;
    pos[i0 * 3 + 2] = z + 0.025;
    // Trailing storm-energy feather edge
    pos[i1 * 3] = x - sideX * w * 0.24;
    pos[i1 * 3 + 1] = y - w * 0.82;
    pos[i1 * 3 + 2] = z - w * 0.34;

    const tipBright = 0.58 + 0.42 * u;
    col[i0 * 3] = 0.72 * tipBright;
    col[i0 * 3 + 1] = 0.96 * tipBright;
    col[i0 * 3 + 2] = 1.0 * tipBright;

    col[i1 * 3] = 0.14 + u * 0.28;
    col[i1 * 3 + 1] = 0.56 + u * 0.32;
    col[i1 * 3 + 2] = 0.88 + u * 0.12;

    if (i < segs) {
      idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Sculpted curved Vajra halberd prong blade extending along +Y and flaring outward along sideZ (-1 | 1). */
function buildVajraProngGeo(sideZ: -1 | 1, length: number, spread: number, width: number, thickness: number): THREE.BufferGeometry {
  const segs = 16;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    // Sweeps outward into a storm-halberd crescent belly, then hooks slightly inward to a razor tip
    const zCurve = sideZ * (Math.sin(u * Math.PI * 0.86) * spread + u * 0.15 - Math.pow(u, 3.0) * spread * 0.28);
    const wProfile = u < 0.58
      ? lerp(0.52, 1.22, Math.sin((u / 0.58) * Math.PI * 0.62))
      : Math.pow(Math.max(0, 1 - (u - 0.58) / 0.42), 0.76) * 1.22;
    const w = width * wProfile;
    const th = thickness * Math.pow(1 - u * 0.84, 0.62);

    const innerZ = zCurve - sideZ * w * 0.36;
    const midZ = zCurve + sideZ * w * 0.06;
    const outerZ = zCurve + sideZ * w * 0.66;

    const base = i * ringVerts;
    // 0: inner lightning channel face
    pos[base * 3] = 0; pos[base * 3 + 1] = y; pos[base * 3 + 2] = innerZ;
    col[base * 3] = 0.10; col[base * 3 + 1] = 0.38; col[base * 3 + 2] = 0.66;
    // 1: right brushed-gunmetal bevel (+X)
    pos[(base + 1) * 3] = th; pos[(base + 1) * 3 + 1] = y; pos[(base + 1) * 3 + 2] = midZ;
    col[(base + 1) * 3] = 0.28 + u * 0.16; col[(base + 1) * 3 + 1] = 0.36 + u * 0.16; col[(base + 1) * 3 + 2] = 0.52 + u * 0.14;
    // 2: outer storm-obsidian/cyan cutting edge
    pos[(base + 2) * 3] = 0; pos[(base + 2) * 3 + 1] = y; pos[(base + 2) * 3 + 2] = outerZ;
    col[(base + 2) * 3] = 0.10 + u * 0.18; col[(base + 2) * 3 + 1] = 0.36 + u * 0.26; col[(base + 2) * 3 + 2] = 0.66 + u * 0.20;
    // 3: left shadowed obsidian bevel (-X)
    pos[(base + 3) * 3] = -th; pos[(base + 3) * 3 + 1] = y; pos[(base + 3) * 3 + 2] = midZ;
    col[(base + 3) * 3] = 0.10 + u * 0.08; col[(base + 3) * 3 + 1] = 0.16 + u * 0.10; col[(base + 3) * 3 + 2] = 0.30 + u * 0.12;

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

/** Glowing HDR outer razor edge strip hugging a Vajra halberd prong. */
function buildVajraProngEdgeGeo(sideZ: -1 | 1, length: number, spread: number, width: number): THREE.BufferGeometry {
  const segs = 16;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const zCurve = sideZ * (Math.sin(u * Math.PI * 0.86) * spread + u * 0.15 - Math.pow(u, 3.0) * spread * 0.28);
    const wProfile = u < 0.58
      ? lerp(0.52, 1.22, Math.sin((u / 0.58) * Math.PI * 0.62))
      : Math.pow(Math.max(0, 1 - (u - 0.58) / 0.42), 0.76) * 1.22;
    const w = width * wProfile;
    const zIn = zCurve + sideZ * w * 0.42;
    const zOut = zCurve + sideZ * (w * 0.86 + (1 - u) * 0.045);
    const bright = 0.58 + 0.42 * Math.sin(u * Math.PI);

    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = 0; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = zIn;
    pos[i1 * 3] = 0; pos[i1 * 3 + 1] = y + (u > 0.9 ? 0.06 : 0); pos[i1 * 3 + 2] = zOut;
    col[i0 * 3] = 0.35 * bright; col[i0 * 3 + 1] = 0.82 * bright; col[i0 * 3 + 2] = 1.0 * bright;
    col[i1 * 3] = 0.96 * bright; col[i1 * 3 + 1] = 1.0 * bright; col[i1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Crackling jagged lightning ribbon running vertically with deterministic zigzags. */
function buildCrackleArcGeo(length: number, width: number, ampZ: number, phase: number): THREE.BufferGeometry {
  const segs = 10;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const env = Math.sin(u * Math.PI);
    const y = u * length;
    const jagZ = Math.sin(u * Math.PI * 5 + phase) * ampZ * env;
    const jagX = Math.cos(u * Math.PI * 4 + phase * 1.3) * ampZ * 0.45 * env;
    const hw = width * 0.5 * (0.45 + 0.55 * env);

    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = jagX - hw; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = jagZ;
    pos[i1 * 3] = jagX + hw; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = jagZ;
    const b = 0.6 + 0.4 * env;
    col[i0 * 3] = 0.85 * b; col[i0 * 3 + 1] = 0.96 * b; col[i0 * 3 + 2] = 1.0 * b;
    col[i1 * 3] = 1.0 * b; col[i1 * 3 + 1] = 0.94 * b; col[i1 * 3 + 2] = 0.72 * b;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** 4-point diamond flare beam for the halberd lightning glint. */
function buildStormGlintGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5, hw = wid * 0.5;
  const pos = new Float32Array([0, 0, 0, -hl, 0, 0, 0, hw, 0, hl, 0, 0, 0, -hw, 0]);
  const col = new Float32Array([1, 1, 1, 0.12, 0.42, 0.65, 0.55, 0.92, 1.0, 0.12, 0.42, 0.65, 0.55, 0.92, 1.0]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

export class TempestView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Multi-joint articulated boss skeleton (pelvis -> spine -> chest -> neck -> head; shoulders/elbows/wrists; hips/knees/ankles; 3-seg cape)
  private readonly skel: BossSkeleton;
  private readonly pose: BossPoseTarget = createNeutralPose();

  // Bespoke articulated ornaments & weapon markers
  private readonly stormWingL = new THREE.Group();
  private readonly stormWingR = new THREE.Group();
  private readonly backHalo = new THREE.Group();
  private readonly backHaloInner = new THREE.Group();
  private readonly staggerFractureHalo = new THREE.Group();
  private readonly staggerFractureShards = new THREE.Group();
  private readonly halberdGroup = new THREE.Group();
  private readonly inductorRing: THREE.Mesh;
  private readonly halberdArcs: THREE.Mesh[] = [];
  private readonly halberdGlint = new THREE.Group();
  private readonly trailBase = new THREE.Object3D();
  private readonly trailTip = new THREE.Object3D();
  private readonly trail: WeaponTrailRibbon;

  // Animated HDR materials (strictly clamped <= 1.8, zero AdditiveBlending)
  private readonly visorMat: THREE.MeshBasicMaterial;
  private readonly chestCoreMat: THREE.MeshBasicMaterial;
  private readonly coilGlowMat: THREE.MeshBasicMaterial;
  private readonly wingEnergyMat: THREE.MeshBasicMaterial;
  private readonly haloSegMat: THREE.MeshBasicMaterial;
  private readonly haloGoldMat: THREE.MeshBasicMaterial;
  private readonly prongEdgeMat: THREE.MeshBasicMaterial;
  private readonly spearCoreMat: THREE.MeshBasicMaterial;
  private readonly crackleMat: THREE.MeshBasicMaterial;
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

    // Deep obsidian-indigo & brushed-silver storm armor palette for razor contrast against electric cyan-white HDR
    const STORM_INDIGO: RGB = [0.036, 0.056, 0.126];
    const STORM_DARK: RGB = [0.016, 0.026, 0.064];
    const STORM_RIM: RGB = [0.10, 0.30, 0.56];
    const SILVER: RGB = [0.40, 0.49, 0.62];
    const SILVER_RIM: RGB = [0.18, 0.42, 0.68];
    const VAJRA_GOLD: RGB = [0.74, 0.54, 0.18];
    const GOLD_RIM: RGB = [0.34, 0.22, 0.06];
    const CLOAK_BASE: RGB = [0.016, 0.028, 0.070];
    const CLOAK_TRIM: RGB = [0.10, 0.44, 0.72];

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const prongCoreMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const cloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // Controlled HDR emissive materials (`toneMapped: false`, strictly clamped <= 1.8, NormalBlending)
    this.visorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }));
    setClampedRGB(this.visorMat.color, 0.36, 1.38, 1.72, 1.8);

    this.chestCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.chestCoreMat.color, 0.24, 1.28, 1.70, 1.8);

    this.coilGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.coilGlowMat.color, 0.24, 1.26, 1.68, 1.8);

    this.wingEnergyMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.84, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.wingEnergyMat.color, 0.26, 1.28, 1.70, 1.8);

    this.haloSegMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.haloSegMat.color, 0.22, 1.24, 1.68, 1.8);

    this.haloGoldMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.haloGoldMat.color, 1.56, 1.16, 0.28, 1.8);

    this.prongEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.prongEdgeMat.color, 0.26, 1.30, 1.72, 1.8);

    this.spearCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.spearCoreMat.color, 1.58, 1.20, 0.30, 1.8);

    this.crackleMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.84, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.crackleMat.color, 0.34, 1.32, 1.72, 1.8);

    this.glintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.glintMat.color, 0.48, 1.52, 1.78, 1.8);

    this.staggerGoldMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.staggerGoldMat.color, 1.76, 1.36, 0.28, 1.8);

    // ---- Build Multi-Joint Articulated Skeleton ----
    this.skel = createBossSkeleton(TEMPEST_PROPS);
    const s = this.skel;
    s.rig.name = 'rig';
    s.pelvis.name = 'pelvis';
    s.spine.name = 'spine';
    s.chest.name = 'chest';
    s.neck.name = 'neck';
    s.head.name = 'head';
    s.pauldronL.name = 'pauldronL';
    s.pauldronR.name = 'pauldronR';
    s.shoulderL.name = 'shoulderL';
    s.elbowL.name = 'elbowL';
    s.wristL.name = 'wristL';
    s.shoulderR.name = 'shoulderR';
    s.elbowR.name = 'elbowR';
    s.wristR.name = 'wristR';
    s.weaponMount.name = 'weaponMount';
    s.hipL.name = 'hipL';
    s.kneeL.name = 'kneeL';
    s.ankleL.name = 'ankleL';
    s.hipR.name = 'hipR';
    s.kneeR.name = 'kneeR';
    s.ankleR.name = 'ankleR';
    s.tassetL.name = 'tassetL';
    s.tassetR.name = 'tassetR';
    s.tassetFront.name = 'tassetFront';
    s.cape1.name = 'cape1';
    s.cape2.name = 'cape2';
    s.cape3.name = 'cape3';

    // ---- 1. Sculpted Agile Lancer Legs (Thighs, Raptor Knee-Spurs, Fluted Greaves, Pointed Sabatons) ----
    const thighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.68, rx: 0.135, rz: 0.145, frontCrest: 0.03 },
      { y: -0.52, rx: 0.155, rz: 0.165, frontCrest: 0.04 },
      { y: -0.34, rx: 0.182, rz: 0.195, zOff: 0.015, frontCrest: 0.045, sideFlare: 0.08 },
      { y: -0.16, rx: 0.192, rz: 0.205, zOff: 0.01, frontCrest: 0.035, sideFlare: 0.10 },
      { y: 0.02, rx: 0.165, rz: 0.175 },
    ], 8, STORM_INDIGO, STORM_RIM, { metallicSpec: 0.26 }));

    const thighPlateGeo = trackGeo(buildCurvedPlateGeo(0.28, 0.44, 0.09, 0.035, SILVER, SILVER_RIM, {
      taperBot: 0.62, flareOut: 0.16, notchBot: 0.07,
    }));

    const kneeCapGeo = trackGeo(buildCurvedPlateGeo(0.23, 0.24, 0.11, 0.04, SILVER, SILVER_RIM, {
      taperBot: 0.68, flareOut: 0.10, notchBot: 0.06,
    }));
    const kneeSpurGeo = trackGeo(buildCurvedHornGeo(0.29, 0.044, 0, 0.04, 0.11, 6, 5, VAJRA_GOLD, GOLD_RIM));

    const greaveGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.64, rx: 0.102, rz: 0.115, frontCrest: 0.03 },
      { y: -0.48, rx: 0.125, rz: 0.142, zOff: -0.01, frontCrest: 0.048, backCrest: 0.035 },
      { y: -0.28, rx: 0.156, rz: 0.178, zOff: -0.02, frontCrest: 0.068, backCrest: 0.055, sideFlare: 0.08 },
      { y: -0.10, rx: 0.148, rz: 0.164, zOff: -0.01, frontCrest: 0.055, backCrest: 0.03 },
      { y: 0.02, rx: 0.128, rz: 0.138, frontCrest: 0.03 },
    ], 8, STORM_DARK, STORM_RIM, { metallicSpec: 0.28 }));

    const shinCrestGeo = trackGeo(buildCurvedPlateGeo(0.14, 0.52, 0.058, 0.032, SILVER, SILVER_RIM, {
      taperBot: 0.56, flareOut: 0.08, notchBot: 0.07,
    }));
    const heelSpurGeo = trackGeo(buildCurvedHornGeo(0.32, 0.042, 0, 0.03, -0.24, 6, 5, VAJRA_GOLD, GOLD_RIM));

    // Sleek pointed armored sabaton lofted along +Y then rotated forward (+Z); -Z becomes arched instep (+Y), +Z becomes flat sole (-Y)
    const sabatonGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.14, rx: 0.105, rz: 0.068, zOff: -0.01 },
      { y: 0.00, rx: 0.132, rz: 0.075, zOff: -0.015, backCrest: 0.032 },
      { y: 0.16, rx: 0.126, rz: 0.068, zOff: -0.01, backCrest: 0.036 },
      { y: 0.30, rx: 0.080, rz: 0.048, zOff: 0.01, backCrest: 0.022 },
      { y: 0.40, rx: 0.026, rz: 0.020, zOff: 0.028 },
    ], 6, STORM_DARK, STORM_RIM, { metallicSpec: 0.30 }));
    sabatonGeo.rotateX(Math.PI * 0.5);

    const toeCapGeo = trackGeo(buildCurvedPlateGeo(0.18, 0.22, 0.06, 0.026, SILVER, SILVER_RIM, {
      taperBot: 0.38, flareOut: 0.04, notchBot: 0.04,
    }));

    const populateLeg = (hip: THREE.Group, knee: THREE.Group, ankle: THREE.Group, side: -1 | 1): void => {
      hip.add(new THREE.Mesh(thighGeo, shadedMat));

      const sidePlate = new THREE.Mesh(thighPlateGeo, shadedMat);
      sidePlate.position.set(side * 0.16, -0.06, 0.01);
      sidePlate.rotation.y = side * Math.PI * 0.5;
      sidePlate.rotation.z = side * 0.10;
      hip.add(sidePlate);

      // Articulated knee poleyn + upward raptor knee-spur
      const kCap = new THREE.Mesh(kneeCapGeo, shadedMat);
      kCap.position.set(0, 0.11, 0.13);
      kCap.rotation.x = -0.14;
      const kSpur = new THREE.Mesh(kneeSpurGeo, shadedMat);
      kSpur.position.set(0, 0.05, 0.19);
      kSpur.rotation.x = 0.26;
      knee.add(kCap, kSpur);

      // Fluted greave + silver shin ridge + swept golden ankle spur
      knee.add(new THREE.Mesh(greaveGeo, shadedMat));
      const sRidge = new THREE.Mesh(shinCrestGeo, shadedMat);
      sRidge.position.set(0, -0.06, 0.15);
      const hSpur = new THREE.Mesh(heelSpurGeo, shadedMat);
      hSpur.position.set(side * 0.11, -0.48, -0.10);
      hSpur.rotation.y = side * 0.24;
      hSpur.rotation.x = -0.58;
      knee.add(sRidge, hSpur);

      // Pointed armored sabaton (flat sole rests flush at y = -0.12 relative to ankle -> y = 0.00 ground)
      const boot = new THREE.Mesh(sabatonGeo, shadedMat);
      boot.position.set(0, -0.055, 0.02);
      const toeCap = new THREE.Mesh(toeCapGeo, shadedMat);
      toeCap.position.set(0, 0.025, 0.17);
      toeCap.rotation.x = -1.16;
      ankle.add(boot, toeCap);
    };
    populateLeg(s.hipL, s.kneeL, s.ankleL, 1);
    populateLeg(s.hipR, s.kneeR, s.ankleR, -1);

    // ---- 2. Sculpted Pelvis, Articulated Tassets, Lean Midriff & V-Tapered Storm Cuirass ----
    const pelvisArmorGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.16, rx: 0.16, rz: 0.18, frontCrest: 0.06 },
      { y: -0.04, rx: 0.30, rz: 0.24, frontCrest: 0.07, sideFlare: 0.08 },
      { y: 0.08, rx: 0.35, rz: 0.26, frontCrest: 0.06, sideFlare: 0.10 },
      { y: 0.18, rx: 0.32, rz: 0.24, frontCrest: 0.04 },
    ], 8, STORM_DARK, STORM_RIM, { metallicSpec: 0.24 }));

    const beltGirdleGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.04, rx: 0.36, rz: 0.27, frontCrest: 0.05 },
      { y: 0.12, rx: 0.39, rz: 0.29, frontCrest: 0.07, sideFlare: 0.10 },
      { y: 0.20, rx: 0.35, rz: 0.26, frontCrest: 0.04 },
    ], 8, SILVER, SILVER_RIM, { metallicSpec: 0.34 }));

    const buckleGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.11, 0), VAJRA_GOLD, GOLD_RIM));
    const buckleGemGeo = trackGeo(new THREE.OctahedronGeometry(0.055, 0));

    s.pelvis.add(new THREE.Mesh(pelvisArmorGeo, shadedMat));
    s.pelvis.add(new THREE.Mesh(beltGirdleGeo, shadedMat));
    const buckle = new THREE.Mesh(buckleGeo, shadedMat);
    buckle.position.set(0, 0.12, 0.32);
    buckle.scale.set(0.85, 1.15, 0.55);
    const buckleGem = new THREE.Mesh(buckleGemGeo, this.chestCoreMat);
    buckleGem.position.set(0, 0.12, 0.36);
    s.pelvis.add(buckle, buckleGem);

    // Articulated hip tassets (`tassetL`, `tassetR`, `tassetFront`)
    const sideTassetGeo = trackGeo(buildCurvedPlateGeo(0.42, 0.62, 0.14, 0.044, STORM_INDIGO, STORM_RIM, {
      taperBot: 0.58, flareOut: 0.24, notchBot: 0.11,
    }));
    const sideTassetUpperGeo = trackGeo(buildCurvedPlateGeo(0.45, 0.24, 0.16, 0.04, SILVER, SILVER_RIM, {
      taperBot: 0.84, flareOut: 0.14, notchBot: 0.05,
    }));
    for (const side of [1, -1] as const) {
      const grp = side > 0 ? s.tassetL : s.tassetR;
      const lower = new THREE.Mesh(sideTassetGeo, shadedMat);
      lower.rotation.y = side * Math.PI * 0.5;
      const upper = new THREE.Mesh(sideTassetUpperGeo, shadedMat);
      upper.position.set(side * 0.02, 0.04, 0);
      upper.rotation.y = side * Math.PI * 0.5;
      grp.add(lower, upper);
    }

    const frontLameGeo = trackGeo(buildCurvedPlateGeo(0.28, 0.26, 0.08, 0.036, SILVER, SILVER_RIM, {
      taperBot: 0.52, flareOut: 0.06, notchBot: 0.08,
    }));
    const frontTabardGeo = trackGeo(buildClothSegmentGeo(0.24, 0.17, 0.66, CLOAK_BASE, CLOAK_TRIM, {
      tattered: true, pleatDepth: 0.024, hemGlow: true,
    }));
    s.tassetFront.add(new THREE.Mesh(frontLameGeo, shadedMat));
    const tabard = new THREE.Mesh(frontTabardGeo, cloakMat);
    tabard.position.set(0, -0.06, 0.06);
    s.tassetFront.add(tabard);

    // Sculpted lean armored spine/midriff (`skel.spine`)
    const midriffGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.29, rz: 0.22, frontCrest: 0.04 },
      { y: 0.10, rx: 0.28, rz: 0.21, frontCrest: 0.045, backCrest: 0.03 },
      { y: 0.24, rx: 0.32, rz: 0.24, zOff: 0.01, frontCrest: 0.05, backCrest: 0.04 },
      { y: 0.40, rx: 0.37, rz: 0.26, zOff: 0.015, frontCrest: 0.055, backCrest: 0.045 },
    ], 8, STORM_DARK, STORM_RIM, { metallicSpec: 0.24 }));
    const ribLameGeo = trackGeo(buildCurvedPlateGeo(0.48, 0.16, 0.10, 0.032, SILVER, SILVER_RIM, {
      taperBot: 0.78, flareOut: 0.04, notchBot: 0.06,
    }));
    s.spine.add(new THREE.Mesh(midriffGeo, shadedMat));
    for (let i = 0; i < 2; i++) {
      const lame = new THREE.Mesh(ribLameGeo, shadedMat);
      lame.position.set(0, 0.20 + i * 0.14, 0.19);
      lame.scale.set(0.92 + i * 0.10, 1, 1);
      s.spine.add(lame);
    }

    // Heroic V-tapered deep-indigo & brushed-silver storm cuirass (`skel.chest`)
    const cuirassGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.34, rz: 0.23, frontCrest: 0.035, backCrest: 0.03 },
      { y: 0.14, rx: 0.40, rz: 0.27, zOff: 0.01, frontCrest: 0.055, backCrest: 0.04, sideFlare: 0.06 },
      { y: 0.34, rx: 0.49, rz: 0.32, zOff: 0.025, frontCrest: 0.085, backCrest: 0.055, sideFlare: 0.10 },
      { y: 0.56, rx: 0.57, rz: 0.34, zOff: 0.03, frontCrest: 0.105, backCrest: 0.065, sideFlare: 0.14 },
      { y: 0.72, rx: 0.52, rz: 0.30, zOff: 0.01, frontCrest: 0.065, backCrest: 0.055 },
      { y: 0.84, rx: 0.31, rz: 0.22, frontCrest: 0.03 },
    ], 8, STORM_INDIGO, STORM_RIM, { metallicSpec: 0.28 }));
    s.chest.add(new THREE.Mesh(cuirassGeo, shadedMat));

    // Angled brushed-silver chest pectoral & lateral rib plates framing the recessed cyan sternum conduit
    const pecPlateGeo = trackGeo(buildCurvedPlateGeo(0.36, 0.44, 0.11, 0.042, SILVER, SILVER_RIM, {
      taperBot: 0.62, flareOut: 0.12, notchBot: 0.07,
    }));
    const ribFinGeo = trackGeo(buildCurvedHornGeo(0.30, 0.038, 0.16, 0.02, -0.10, 6, 5, SILVER, SILVER_RIM));
    for (const side of [1, -1] as const) {
      const pec = new THREE.Mesh(pecPlateGeo, shadedMat);
      pec.position.set(side * 0.25, 0.72, 0.28);
      pec.rotation.y = side * 0.34;
      pec.rotation.z = -side * 0.14;
      s.chest.add(pec);

      for (let r = 0; r < 2; r++) {
        const rib = new THREE.Mesh(ribFinGeo, shadedMat);
        rib.position.set(side * (0.36 + r * 0.05), 0.14 + r * 0.18, 0.14);
        rib.scale.x = side;
        rib.rotation.z = -side * 0.48;
        s.chest.add(rib);
      }
    }

    // Recessed glowing cyan-white lightning sternum conduit
    const coreDiamondGeo = trackGeo(new THREE.OctahedronGeometry(0.14, 0));
    const coreRingGeo = trackGeo(new THREE.TorusGeometry(0.20, 0.026, 6, 20));
    const conduitBarGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.011, 0.46, 5));

    const coreDiamond = new THREE.Mesh(coreDiamondGeo, this.chestCoreMat);
    coreDiamond.position.set(0, 0.50, 0.42);
    coreDiamond.scale.set(0.72, 1.55, 0.42);
    const coreRing = new THREE.Mesh(coreRingGeo, this.coilGlowMat);
    coreRing.position.set(0, 0.50, 0.41);
    const conduitMid = new THREE.Mesh(conduitBarGeo, this.chestCoreMat);
    conduitMid.position.set(0, 0.26, 0.37);
    s.chest.add(coreDiamond, coreRing, conduitMid);

    // High swept Valkyrie storm gorget collar
    const gorgetGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.74, rx: 0.36, rz: 0.26, frontCrest: 0.05 },
      { y: 0.84, rx: 0.31, rz: 0.24, frontCrest: 0.06, backCrest: 0.05 },
      { y: 0.94, rx: 0.36, rz: 0.27, frontCrest: 0.04, backCrest: 0.08 },
    ], 8, SILVER, SILVER_RIM, { metallicSpec: 0.34 }));
    s.chest.add(new THREE.Mesh(gorgetGeo, shadedMat));

    // ---- 3. Swept-Back Curved Lightning-Fin Pauldrons + Twin Thunder-Coils (`pauldronL`, `pauldronR`) ----
    const pauldronShellGeo = trackGeo(buildCurvedPlateGeo(0.60, 0.48, 0.23, 0.055, STORM_INDIGO, STORM_RIM, {
      taperBot: 0.72, flareOut: 0.24, notchBot: 0.09,
    }));
    const pauldronFinGeo = trackGeo(buildCurvedPlateGeo(0.68, 0.24, 0.20, 0.042, SILVER, SILVER_RIM, {
      taperBot: 0.86, flareOut: 0.30, notchBot: 0.06,
    }));
    const coilRingGeo = trackGeo(new THREE.TorusGeometry(0.14, 0.025, 6, 16));

    const populatePauldron = (grp: THREE.Group, side: -1 | 1): void => {
      const shell = new THREE.Mesh(pauldronShellGeo, shadedMat);
      shell.position.set(side * 0.02, 0.14, 0);
      shell.rotation.y = side * Math.PI * 0.5;
      shell.rotation.x = -0.14;
      shell.rotation.z = side * 0.28;
      grp.add(shell);

      const upperFin = new THREE.Mesh(pauldronFinGeo, shadedMat);
      upperFin.position.set(side * 0.08, 0.26, -0.02);
      upperFin.rotation.y = side * Math.PI * 0.5;
      upperFin.rotation.x = -0.22;
      upperFin.rotation.z = side * 0.52;
      grp.add(upperFin);

      // Twin curved swept-back thunder-coils & lightning-rod horns
      const primaryHornGeo = trackGeo(buildCurvedHornGeo(0.64, 0.056, side * 0.38, 0.08, -0.34, 8, 6, VAJRA_GOLD, GOLD_RIM));
      const secondaryHornGeo = trackGeo(buildCurvedHornGeo(0.44, 0.042, side * 0.26, 0.04, -0.24, 7, 5, SILVER, SILVER_RIM));

      const hornA = new THREE.Mesh(primaryHornGeo, shadedMat);
      hornA.position.set(side * 0.16, 0.16, -0.04);
      const hornB = new THREE.Mesh(secondaryHornGeo, shadedMat);
      hornB.position.set(side * 0.08, 0.14, 0.10);
      grp.add(hornA, hornB);

      // Glowing cyan conductor rings wrapped around the primary thunder-coil
      const coilA = new THREE.Mesh(coilRingGeo, this.coilGlowMat);
      coilA.position.set(side * 0.27, 0.34, -0.12);
      coilA.rotation.set(Math.PI * 0.42, side * 0.44, 0);
      const coilB = new THREE.Mesh(coilRingGeo, this.coilGlowMat);
      coilB.scale.setScalar(0.76);
      coilB.position.set(side * 0.36, 0.50, -0.20);
      coilB.rotation.set(Math.PI * 0.42, side * 0.44, 0);
      grp.add(coilA, coilB);
    };
    populatePauldron(s.pauldronL, 1);
    populatePauldron(s.pauldronR, -1);

    // ---- 4. Sleek Predatory Crowned Thunder-Helm + Sweeping Valkyrie Horns + Curved Cyan-White Visor ----
    const neckGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.02, rx: 0.15, rz: 0.15 },
      { y: 0.08, rx: 0.13, rz: 0.13 },
      { y: 0.18, rx: 0.14, rz: 0.14 },
    ], 6, STORM_DARK, STORM_RIM));
    s.neck.add(new THREE.Mesh(neckGeo, shadedMat));

    const helmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.02, rx: 0.12, rz: 0.18, zOff: 0.05, frontCrest: 0.09 },
      { y: 0.10, rx: 0.20, rz: 0.23, zOff: 0.03, frontCrest: 0.085, backCrest: 0.03 },
      { y: 0.24, rx: 0.24, rz: 0.26, zOff: 0.01, frontCrest: 0.065, backCrest: 0.08, sideFlare: 0.08 },
      { y: 0.38, rx: 0.22, rz: 0.26, zOff: -0.02, frontCrest: 0.06, backCrest: 0.13 },
      { y: 0.50, rx: 0.14, rz: 0.20, zOff: -0.05, frontCrest: 0.04, backCrest: 0.14 },
      { y: 0.58, rx: 0.06, rz: 0.11, zOff: -0.07, backCrest: 0.10 },
    ], 8, STORM_INDIGO, STORM_RIM, { metallicSpec: 0.30 }));

    const browCrestGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.14, 0.14, 0.036, SILVER, SILVER_RIM, {
      taperBot: 0.72, flareOut: 0.10, notchBot: 0.08,
    }));
    const visorSlitGeo = trackGeo(buildCurvedVisorGeo(0.36, 0.052, 0.10, 0.052));
    const visorInnerGeo = trackGeo(buildCurvedVisorGeo(0.42, 0.022, 0.105, 0.052));
    const crownSpireGeo = trackGeo(buildCurvedHornGeo(0.52, 0.054, 0, 0.02, -0.18, 7, 5, VAJRA_GOLD, GOLD_RIM));
    const crownGemGeo = trackGeo(new THREE.OctahedronGeometry(0.072, 0));

    s.head.add(new THREE.Mesh(helmGeo, shadedMat));

    const brow = new THREE.Mesh(browCrestGeo, shadedMat);
    brow.position.set(0, 0.37, 0.17);
    const visorSlit = new THREE.Mesh(visorSlitGeo, this.visorMat);
    visorSlit.position.set(0, 0.24, 0.23);
    const visorInner = new THREE.Mesh(visorInnerGeo, this.visorMat);
    visorInner.position.set(0, 0.24, 0.24);

    // Sweeping Valkyrie / dragon thunder-horns reaching ~3.90 blocks total height
    for (const side of [1, -1] as const) {
      const mainHornGeo = trackGeo(buildCurvedHornGeo(0.70, 0.066, side * 0.46, 0.06, -0.42, 9, 6, SILVER, SILVER_RIM));
      const cheekWingGeo = trackGeo(buildCurvedHornGeo(0.46, 0.042, side * 0.34, -0.04, -0.32, 7, 5, VAJRA_GOLD, GOLD_RIM));

      const mainHorn = new THREE.Mesh(mainHornGeo, shadedMat);
      mainHorn.position.set(side * 0.18, 0.36, 0.02);
      const cheekWing = new THREE.Mesh(cheekWingGeo, shadedMat);
      cheekWing.position.set(side * 0.21, 0.18, 0.02);
      s.head.add(mainHorn, cheekWing);
    }

    const crownSpire = new THREE.Mesh(crownSpireGeo, shadedMat);
    crownSpire.position.set(0, 0.44, 0.10);
    const crownGem = new THREE.Mesh(crownGemGeo, this.visorMat);
    crownGem.position.set(0, 0.46, 0.22);
    s.head.add(brow, visorSlit, visorInner, crownSpire, crownGem);

    // ---- 5. Twin Swept-Back Sculpted Energy-Wing Storm Vanes + Counter-Rotating Vajra Back-Halo (`backMount`) ----
    const populateStormWing = (wingGrp: THREE.Group, side: -1 | 1): void => {
      wingGrp.position.set(side * 0.26, 0.12, 0.08);
      const sparGeo = trackGeo(buildCurvedHornGeo(0.56, 0.056, side * 1.05, 0.22, -0.48, 8, 6, STORM_INDIGO, STORM_RIM));
      const silverRidgeGeo = trackGeo(buildCurvedHornGeo(0.42, 0.038, side * 0.80, 0.18, -0.36, 7, 5, SILVER, SILVER_RIM));
      wingGrp.add(new THREE.Mesh(sparGeo, shadedMat));
      const ridge = new THREE.Mesh(silverRidgeGeo, shadedMat);
      ridge.position.set(side * 0.06, 0.08, 0.02);
      wingGrp.add(ridge);

      // 3 tiered sculpted glowing storm-energy pinion blades
      const bladeSpecs: ReadonlyArray<[number, number, number, number, number, number]> = [
        [1.55, 0.34, 0.56, -0.52, 0.16, 0.04],
        [1.26, 0.28, 0.24, -0.44, 0.02, -0.02],
        [0.94, 0.24, -0.08, -0.36, -0.12, -0.06],
      ];
      for (const [len, wid, sy, sz, yOff, zOff] of bladeSpecs) {
        const bGeo = trackGeo(buildStormWingBladeGeo(side, len, wid, sy, sz));
        const blade = new THREE.Mesh(bGeo, this.wingEnergyMat);
        blade.position.set(side * 0.14, yOff, zOff);
        wingGrp.add(blade);
      }
    };
    populateStormWing(this.stormWingL, 1);
    populateStormWing(this.stormWingR, -1);
    s.backMount.add(this.stormWingL, this.stormWingR);

    // Counter-rotating 8-segment HDR electric Vajra back-halo (zero BoxGeometry!)
    this.backHalo.position.set(0, 0.16, -0.22);
    const haloArcGeo = trackGeo(new THREE.TorusGeometry(1.32, 0.054, 6, 12, (Math.PI * 2) / 8 - 0.16));
    const haloNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
    const haloSpokeGeo = trackGeo(new THREE.ConeGeometry(0.032, 0.34, 4));
    const innerCoilGeo = trackGeo(new THREE.TorusGeometry(0.90, 0.034, 6, 32));

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const seg = new THREE.Mesh(haloArcGeo, i % 2 === 0 ? this.haloSegMat : this.haloGoldMat);
      seg.rotation.z = a + 0.08;
      this.backHalo.add(seg);

      const node = new THREE.Mesh(haloNodeGeo, i % 2 === 0 ? this.haloGoldMat : this.haloSegMat);
      node.position.set(Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0);
      node.rotation.z = a;
      node.scale.set(0.75, 1.38, 0.75);
      this.backHalo.add(node);

      const spoke = new THREE.Mesh(haloSpokeGeo, this.haloSegMat);
      spoke.position.set(Math.cos(a) * 1.10, Math.sin(a) * 1.10, 0);
      spoke.rotation.z = a - Math.PI * 0.5;
      this.backHalo.add(spoke);
    }

    this.backHaloInner.add(new THREE.Mesh(innerCoilGeo, this.haloGoldMat));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pip = new THREE.Mesh(haloNodeGeo, this.haloSegMat);
      pip.scale.setScalar(0.72);
      pip.position.set(Math.cos(a) * 0.90, Math.sin(a) * 0.90, 0);
      this.backHaloInner.add(pip);
    }
    this.backHalo.add(this.backHaloInner);
    s.backMount.add(this.backHalo);

    // ---- 6. 3-Segment Velocity-Whipped Jagged Tattered Storm-Cloak (`cape1 -> cape2 -> cape3`) ----
    const cape1Geo = trackGeo(buildClothSegmentGeo(0.96, 1.22, 0.78, CLOAK_BASE, CLOAK_TRIM, {
      tattered: false, pleatDepth: 0.048, hemGlow: false,
    }));
    const cape2Geo = trackGeo(buildClothSegmentGeo(1.22, 1.50, 0.78, CLOAK_BASE, CLOAK_TRIM, {
      tattered: false, pleatDepth: 0.062, hemGlow: false,
    }));
    const cape3Geo = trackGeo(buildClothSegmentGeo(1.50, 1.88, 0.88, CLOAK_BASE, CLOAK_TRIM, {
      tattered: true, pleatDepth: 0.076, hemGlow: true,
    }));
    s.cape1.add(new THREE.Mesh(cape1Geo, cloakMat));
    s.cape2.add(new THREE.Mesh(cape2Geo, cloakMat));
    s.cape3.add(new THREE.Mesh(cape3Geo, cloakMat));

    // ---- 7. Articulated Arms & Clawed Lightning Gauntlets (`shoulder -> elbow -> wrist`) ----
    const upperArmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.54, rx: 0.105, rz: 0.112 },
      { y: -0.36, rx: 0.128, rz: 0.136, frontCrest: 0.025 },
      { y: -0.16, rx: 0.145, rz: 0.152, sideFlare: 0.08 },
      { y: 0.02, rx: 0.125, rz: 0.130 },
    ], 8, STORM_INDIGO, STORM_RIM, { metallicSpec: 0.25 }));

    const forearmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.52, rx: 0.095, rz: 0.102, frontCrest: 0.02 },
      { y: -0.34, rx: 0.122, rz: 0.132, frontCrest: 0.032, backCrest: 0.035 },
      { y: -0.14, rx: 0.142, rz: 0.152, frontCrest: 0.028, backCrest: 0.045, sideFlare: 0.10 },
      { y: 0.02, rx: 0.112, rz: 0.118 },
    ], 8, STORM_DARK, STORM_RIM, { metallicSpec: 0.28 }));

    const elbowCapGeo = trackGeo(buildCurvedPlateGeo(0.22, 0.22, 0.09, 0.034, SILVER, SILVER_RIM, {
      taperBot: 0.65, flareOut: 0.12, notchBot: 0.06,
    }));
    const elbowBladeGeo = trackGeo(buildCurvedHornGeo(0.28, 0.038, 0, 0.02, -0.22, 6, 5, VAJRA_GOLD, GOLD_RIM));
    const gauntletConduitGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.011, 0.34, 5));
    const handGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.16, rx: 0.078, rz: 0.062 },
      { y: -0.07, rx: 0.096, rz: 0.082, frontCrest: 0.02 },
      { y: 0.02, rx: 0.088, rz: 0.078 },
    ], 6, SILVER, SILVER_RIM, { metallicSpec: 0.32 }));

    const populateArm = (
      shoulder: THREE.Group,
      elbow: THREE.Group,
      wrist: THREE.Group,
      side: -1 | 1,
    ): void => {
      shoulder.add(new THREE.Mesh(upperArmGeo, shadedMat));

      elbow.add(new THREE.Mesh(forearmGeo, shadedMat));
      const eCap = new THREE.Mesh(elbowCapGeo, shadedMat);
      eCap.position.set(side * 0.08, 0.04, -0.06);
      eCap.rotation.y = side * Math.PI * 0.72;
      const eBlade = new THREE.Mesh(elbowBladeGeo, shadedMat);
      eBlade.position.set(side * 0.06, -0.02, -0.12);
      eBlade.rotation.x = -0.35;
      const conduit = new THREE.Mesh(gauntletConduitGeo, this.coilGlowMat);
      conduit.position.set(side * 0.125, -0.26, 0.02);
      elbow.add(eCap, eBlade, conduit);

      wrist.add(new THREE.Mesh(handGeo, shadedMat));
    };
    populateArm(s.shoulderL, s.elbowL, s.wristL, 1);
    populateArm(s.shoulderR, s.elbowR, s.wristR, -1);

    // Off-hand clawed lightning gauntlet talons & palm arc (`offhandMount`)
    const clawGeo = trackGeo(buildCurvedHornGeo(0.24, 0.024, 0, -0.02, 0.09, 5, 4, VAJRA_GOLD, GOLD_RIM));
    for (let i = -1; i <= 1; i++) {
      const claw = new THREE.Mesh(clawGeo, shadedMat);
      claw.position.set(i * 0.042, -0.14, 0.02);
      claw.rotation.x = Math.PI + 0.25;
      s.offhandMount.add(claw);
    }
    const palmSpark = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.068, 0)), this.coilGlowMat);
    palmSpark.position.set(0, -0.16, 0.08);
    s.offhandMount.add(palmSpark);

    // ---- 8. Colossal 5.5-Block Sculpted Twin-Pronged Vajra Lightning Halberd (`weaponMount`) ----
    // Lower butt-spike (-1.65..-1.10) + fluted storm haft (-1.10..+2.10) + inductor (+2.10) + twin-pronged head (+2.10..+3.85) = 5.50 blocks!
    this.halberdGroup.position.set(0, -0.08, 0.06);

    const shaftGeo = trackGeo(buildLoftedArmorGeo([
      { y: -1.10, rx: 0.072, rz: 0.072 },
      { y: -0.25, rx: 0.064, rz: 0.064 },
      { y: 0.65, rx: 0.068, rz: 0.068 },
      { y: 1.55, rx: 0.074, rz: 0.074 },
      { y: 2.10, rx: 0.096, rz: 0.096, frontCrest: 0.02, backCrest: 0.02 },
    ], 8, STORM_DARK, STORM_RIM, { metallicSpec: 0.26 }));

    const gripRingGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.092, 0.022, 6, 12), SILVER, SILVER_RIM));
    const buttCapGeo = trackGeo(bakeSculptedGeo(new THREE.ConeGeometry(0.115, 0.55, 5), VAJRA_GOLD, GOLD_RIM));
    const collarGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.24, 0), VAJRA_GOLD, GOLD_RIM));
    const crossFangGeo = trackGeo(buildCurvedHornGeo(0.46, 0.048, 0, -0.06, 0.24, 7, 5, SILVER, SILVER_RIM));
    const inductorRingGeo = trackGeo(new THREE.TorusGeometry(0.39, 0.038, 6, 24));
    const spearSpireGeo = trackGeo(new THREE.ConeGeometry(0.115, 1.75, 6));
    const prongFwdGeo = trackGeo(buildVajraProngGeo(1, 1.72, 0.46, 0.34, 0.080));
    const prongBackGeo = trackGeo(buildVajraProngGeo(-1, 1.72, 0.46, 0.34, 0.080));
    const prongEdgeFwdGeo = trackGeo(buildVajraProngEdgeGeo(1, 1.72, 0.46, 0.34));
    const prongEdgeBackGeo = trackGeo(buildVajraProngEdgeGeo(-1, 1.72, 0.46, 0.34));
    const haftConduitGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 1.40, 5));

    this.halberdGroup.add(new THREE.Mesh(shaftGeo, shadedMat));

    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(gripRingGeo, shadedMat);
      ring.position.set(0, -0.82 + i * 0.88, 0);
      ring.rotation.x = Math.PI * 0.5;
      this.halberdGroup.add(ring);
    }
    for (const side of [1, -1] as const) {
      const hCond = new THREE.Mesh(haftConduitGeo, this.coilGlowMat);
      hCond.position.set(0, 1.25, side * 0.072);
      this.halberdGroup.add(hCond);

      const fang = new THREE.Mesh(crossFangGeo, shadedMat);
      fang.position.set(0, 2.02, side * 0.06);
      fang.rotation.y = side > 0 ? 0 : Math.PI;
      fang.rotation.x = 0.62;
      this.halberdGroup.add(fang);
    }

    const buttSpike = new THREE.Mesh(buttCapGeo, shadedMat);
    buttSpike.position.set(0, -1.375, 0);
    buttSpike.rotation.x = Math.PI;

    const collar = new THREE.Mesh(collarGeo, shadedMat);
    collar.position.set(0, 2.10, 0);

    this.inductorRing = new THREE.Mesh(inductorRingGeo, this.coilGlowMat);
    this.inductorRing.position.set(0, 2.10, 0);
    this.inductorRing.rotation.y = Math.PI * 0.5;

    // Central blazing cyan-gold spear core spire (+2.10..+3.85)
    const spearCore = new THREE.Mesh(spearSpireGeo, this.spearCoreMat);
    spearCore.position.set(0, 2.975, 0);

    // Twin curved Vajra lightning prongs flanking the core (+2.10..+3.82)
    const prongFwd = new THREE.Mesh(prongFwdGeo, prongCoreMat);
    prongFwd.position.set(0, 2.10, 0);
    const prongBack = new THREE.Mesh(prongBackGeo, prongCoreMat);
    prongBack.position.set(0, 2.10, 0);
    const prongEdgeFwd = new THREE.Mesh(prongEdgeFwdGeo, this.prongEdgeMat);
    prongEdgeFwd.position.set(0, 2.10, 0);
    const prongEdgeBack = new THREE.Mesh(prongEdgeBackGeo, this.prongEdgeMat);
    prongEdgeBack.position.set(0, 2.10, 0);

    // Crackling lightning arcs bridging the twin prongs and central spire
    for (let i = 0; i < 3; i++) {
      const arcGeo = trackGeo(buildCrackleArcGeo(1.62, 0.09, 0.26, i * 2.1));
      const arc = new THREE.Mesh(arcGeo, this.crackleMat);
      arc.position.set(0, 2.15, 0);
      arc.rotation.y = (i / 3) * Math.PI;
      this.halberdGroup.add(arc);
      this.halberdArcs.push(arc);
    }

    // 4-point HDR storm glint flare at the inductor collar
    const gH = new THREE.Mesh(trackGeo(buildStormGlintGeo(2.9, 0.28)), this.glintMat);
    const gV = new THREE.Mesh(trackGeo(buildStormGlintGeo(2.4, 0.24)), this.glintMat);
    gV.rotation.z = Math.PI * 0.5;
    this.halberdGlint.add(gH, gV);
    this.halberdGlint.position.set(0, 2.20, 0.16);
    this.halberdGlint.scale.setScalar(0.001);
    this.halberdGlint.visible = false;

    // World-space weapon trail markers spanning the twin-pronged Vajra halberd blade
    this.trailBase.position.set(0, 1.85, 0);
    this.trailTip.position.set(0, 3.85, 0);

    this.halberdGroup.add(
      buttSpike, collar, this.inductorRing, spearCore,
      prongFwd, prongBack, prongEdgeFwd, prongEdgeBack, this.halberdGlint,
      this.trailBase, this.trailTip,
    );
    s.weaponMount.add(this.halberdGroup);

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
    this.staggerFractureHalo.position.set(0, 0.96, 0.44);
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
    s.chest.add(this.staggerFractureHalo);

    // Live world-space dark-indigo core + electric cyan-white HDR rim weapon trail ribbon (strictly <= 1.8)
    this.trail = new WeaponTrailRibbon(scene, [0.03, 0.14, 0.36], [0.34, 1.46, 1.78], 24, 0.28);

    // Mount rig as children[0] of `this.group`
    this.group.add(s.rig);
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
    this._active = false;
    this._mobId = -1;
    this._atkState = 0;
    this._stagger = 0;
    this.staggerBlend = 0;
    this.atkTimer = 0;
    this.moveSpeed = 0;
    this.spinAngle = 0;
    this.staggerFractureHalo.visible = false;
    this.trail.clear();
    this.group.visible = false;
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
      if (atkState !== 2) this.spinAngle = 0;
    }

    if (!wasActive) {
      this.curX = x;
      this.curY = y;
      this.curZ = z;
      this.curYaw = yaw;
      this.group.position.set(x, y, z);
      this.group.rotation.y = yaw;
      this.phase2Blend = phase >= 2 ? 1 : 0;
      this.trail.clear();
    }

    this.group.visible = true;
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
      return;
    }

    const step = Math.max(0, Math.min(0.1, dt));
    this.atkTimer += step;

    const tx = typeof follow?.x === 'number' ? follow.x : this.syncedX;
    const ty = typeof follow?.y === 'number' ? follow.y : this.syncedY;
    const tz = typeof follow?.z === 'number' ? follow.z : this.syncedZ;
    const tyaw = typeof follow?.yaw === 'number' ? follow.yaw : this.syncedYaw;

    // Stagger-break / posture-broken resolution
    let rawStagger = this._stagger;
    if (this._atkState === 6) rawStagger = 1;
    if (follow) {
      if (typeof follow.stagger === 'number') rawStagger = Math.max(rawStagger, clamp(follow.stagger, 0, 1));
      if (typeof follow.stun === 'number') rawStagger = Math.max(rawStagger, clamp(follow.stun, 0, 1));
      if (follow.staggered || follow.postureBroken) rawStagger = 1;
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
    this.stridePhase += step * (3.2 + speedK * 7.8);

    this.group.visible = true;
    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.y = this.curYaw;

    // Smooth Phase-2 storm overdrive blend (0 = Phase 1 cyan-silver, 1 = Phase 2 Tempest Eye cyan-gold overdrive)
    const p2Target = this._phase >= 2 ? 1 : 0;
    this.phase2Blend = lerp(this.phase2Blend, p2Target, step > 0 ? 1 - Math.exp(-5 * step) : 1);
    const p2 = this.phase2Blend;
    const lowHpRage = clamp(1 - this._hp / this._maxHp, 0, 1);

    const p = this.pose;
    const breath = Math.sin(time * 2.8);
    const stride = Math.sin(this.stridePhase);
    const strideCos = Math.cos(this.stridePhase);

    // ---- Default Pose (`atkState = 0`): Predatory Crouched Spear-Guard + Athletic Running Stride ----
    p.directRigRy = false;
    p.rigY = 0.04 + Math.abs(stride) * speedK * 0.09 + p2 * 0.14 + breath * 0.025;
    p.rigRx = 0.04 + speedK * 0.16;
    p.rigRy = 0;
    p.rigRz = -stride * speedK * 0.05;

    p.pelvisDrop = -0.07 - speedK * 0.04 + breath * 0.015;
    p.pelvisRx = 0.08 + speedK * 0.10;
    p.pelvisRy = -0.24 + stride * speedK * 0.16;
    p.pelvisRz = 0.03;

    p.spineRx = 0.10 + speedK * 0.08 + breath * 0.02;
    p.spineRy = -0.14 - stride * speedK * 0.10;
    p.spineRz = -0.03;

    p.chestRx = 0.08 + speedK * 0.06 - breath * 0.025;
    p.chestRy = -0.20 - stride * speedK * 0.14;
    p.chestRz = 0.02;

    p.headRx = -0.18 - speedK * 0.10 + breath * 0.03;
    p.headRy = 0.42;
    p.headRz = -0.04;

    // Weapon hand: halberd gripped diagonally forward-low with visibly bent elbow (elRRx < -0.60)
    p.shRRx = -0.16 + stride * speedK * 0.24 + breath * 0.04;
    p.shRRy = -0.18;
    p.shRRz = -0.28 - speedK * 0.12;
    p.elRRx = -0.78 - breath * 0.04 - speedK * 0.14;
    p.elRRz = 0.14;
    p.wrRRx = 0.08;
    p.wrRRy = -0.12;
    p.wrRRz = 0.06;
    p.weaponRx = 2.15 + breath * 0.03;
    p.weaponRy = 0.12;
    p.weaponRz = 0.24;

    // Off-hand: coiled near chest ready to parry or cast lightning
    p.shLRx = -0.42 - stride * speedK * 0.34 - breath * 0.05;
    p.shLRy = 0.32;
    p.shLRz = 0.34 + speedK * 0.14;
    p.elLRx = -0.96 + stride * speedK * 0.22;
    p.elLRz = -0.22;
    p.wrLRx = -0.18;
    p.wrLRy = -0.24;
    p.wrLRz = 0.14;

    // Staggered wide athletic spear-guard footing -> knee-driven sprint stride when moving
    const runHipL = -0.34 + stride * 0.68;
    const runKneeL = 0.44 + Math.max(0, -strideCos) * 0.68 + Math.max(0, stride) * 0.16;
    const runHipR = 0.18 - stride * 0.68;
    const runKneeR = 0.34 + Math.max(0, strideCos) * 0.68 + Math.max(0, -stride) * 0.16;

    p.hipLRx = lerp(-0.34, runHipL, speedK);
    p.hipLRy = 0.18 * (1 - speedK * 0.6);
    p.hipLRz = 0.14 * (1 - speedK * 0.4);
    p.kneeLRx = lerp(0.44, runKneeL, speedK);
    p.ankleLRx = lerp(-0.12, -0.10 + Math.max(0, -stride) * 0.34, speedK);

    p.hipRRx = lerp(0.18, runHipR, speedK);
    p.hipRRy = -0.22 * (1 - speedK * 0.6);
    p.hipRRz = -0.12 * (1 - speedK * 0.4);
    p.kneeRRx = lerp(0.34, runKneeR, speedK);
    p.ankleRRx = lerp(-0.24, -0.10 + Math.max(0, stride) * 0.34, speedK);

    p.capeLift = 0.28 + speedK * 0.54 + p2 * 0.18;
    p.capeWaveAmp = 0.09 + speedK * 0.09 + p2 * 0.05;

    let stiffness = 18;
    let energyBoost = 1.0 + p2 * 0.30 + lowHpRage * 0.14;
    let haloSpeed = 1.5 + p2 * 1.9;
    let haloScale = 1.0 + p2 * 0.22 + Math.sin(time * (2.8 + p2 * 2.6)) * (0.04 + p2 * 0.05);
    let wingFlare = 0.14 + p2 * 0.28 + speedK * 0.16 + breath * 0.05;
    let showGlint = false;
    let glintScale = 1.0;
    let emitTrail = false;

    if (rawStagger > 0.05 || this._atkState === 6) {
      // Articulated Stagger-Break / Posture-Broken Kneel Pose with high-frequency micro-tremor
      const tremor = Math.sin(time * 34) * 0.045 + Math.sin(time * 53) * 0.03;
      const lateralTremor = Math.cos(time * 43) * 0.032;
      p.directRigRy = false;
      p.rigY = 0;
      p.rigRx = 0.04;
      p.rigRy = 0;
      p.rigRz = 0;
      p.pelvisDrop = -0.38;
      p.pelvisRx = 0.22;
      p.pelvisRy = -0.08;
      p.pelvisRz = 0;
      p.spineRx = 0.36 + tremor;
      p.spineRy = 0;
      p.spineRz = lateralTremor;
      p.chestRx = 0.42 + tremor * 0.85;
      p.chestRy = -0.06;
      p.chestRz = -lateralTremor * 0.8;
      p.headRx = 0.44 + tremor * 1.15;
      p.headRy = lateralTremor * 1.4;
      p.headRz = 0;

      // Grounded asymmetric kneel legs: planted left boot & floor-kissing right knee
      p.hipLRx = -1.44;
      p.hipLRy = 0.16;
      p.hipLRz = 0.14;
      p.kneeLRx = 1.20;
      p.ankleLRx = -0.02;

      p.hipRRx = 0.24;
      p.hipRRy = -0.14;
      p.hipRRz = -0.12;
      p.kneeRRx = 1.26;
      p.ankleRRx = 0.50;

      // Heavy Vajra Halberd splayed diagonally outward/back above the arena floor (zero floor clipping)
      p.shRRx = 0.10 + tremor * 0.9;
      p.shRRy = -0.30;
      p.shRRz = -0.46;
      p.elRRx = -0.78;
      p.elRRz = 0.10;
      p.wrRRx = -0.06;
      p.wrRRy = 0;
      p.wrRRz = 0.08;
      p.weaponRx = -0.72;
      p.weaponRy = 0.16;
      p.weaponRz = 1.54;

      p.shLRx = 0.14 - tremor * 0.9;
      p.shLRy = 0.20;
      p.shLRz = 0.28;
      p.elLRx = -0.92;
      p.elLRz = -0.14;
      p.wrLRx = 0.10;
      p.wrLRy = 0;
      p.wrLRz = 0;

      p.capeLift = 0.10;
      p.capeWaveAmp = 0.035;
      wingFlare = -0.18;
      haloSpeed = 0.4;
      haloScale = 0.92;
      showGlint = false;
      emitTrail = false;
      stiffness = 24;
    } else switch (this._atkState) {
      case 1: {
        // 1 = Lightning Joust Dash: deep crouched sprinter coil -> explosive forward lancer thrust + live trail!
        const dur = 0.88;
        const c = strikeSnapCurve(clamp(this.atkTimer / dur, 0, 1), 0.42, 0.72, 0.14);
        const w = c.windup;
        const sSnap = c.strike;
        stiffness = c.isSwinging ? 28 : 20;

        p.rigY = lerp(0.02, 0.28 + p2 * 0.12, clamp(sSnap, 0, 1));
        p.rigRx = lerp(0.14 * w, 0.40, clamp(sSnap, 0, 1));
        p.pelvisDrop = lerp(-0.24 * w, -0.10, clamp(sSnap, 0, 1));
        p.pelvisRx = lerp(0.24 * w, 0.28, clamp(sSnap, 0, 1));
        p.pelvisRy = lerp(-0.56 * w, 0.36, clamp(sSnap, 0, 1));
        p.spineRx = lerp(0.22 * w, 0.18, clamp(sSnap, 0, 1));
        p.spineRy = lerp(-0.34 * w, 0.24, clamp(sSnap, 0, 1));
        p.chestRx = lerp(0.18 * w, 0.16, clamp(sSnap, 0, 1));
        p.chestRy = lerp(-0.48 * w, 0.34, clamp(sSnap, 0, 1));
        p.headRx = lerp(-0.32 * w, -0.42, clamp(sSnap, 0, 1));
        p.headRy = lerp(0.84 * w, -0.52, clamp(sSnap, 0, 1));

        // Pull halberd way back beside right hip -> snap straight forward into lethal lancer lunge
        p.shRRx = lerp(0.68 * w, -1.38, sSnap);
        p.shRRy = lerp(-0.28 * w, 0.12, clamp(sSnap, 0, 1));
        p.shRRz = lerp(-0.48 * w, -0.10, clamp(sSnap, 0, 1));
        p.elRRx = lerp(-1.14 * w, -0.16, clamp(sSnap, 0, 1));
        p.weaponRx = lerp(1.94, 3.08, clamp(sSnap, 0, 1));
        p.weaponRz = lerp(0.18, 0.0, clamp(sSnap, 0, 1));

        // Off-hand braces low forward during windup, whips backward for aerodynamic balance on lunge
        p.shLRx = lerp(-0.68 * w, 0.92, clamp(sSnap, 0, 1));
        p.shLRz = lerp(0.42, 0.68, clamp(sSnap, 0, 1));
        p.elLRx = lerp(-1.12, -0.44, clamp(sSnap, 0, 1));

        // Coiled sprinter legs -> extended explosive forward lunge
        p.hipLRx = lerp(-0.68 * w, -0.58, clamp(sSnap, 0, 1));
        p.kneeLRx = lerp(0.82 * w + 0.35 * (1 - w), 0.74, clamp(sSnap, 0, 1));
        p.ankleLRx = lerp(-0.18, -0.12, clamp(sSnap, 0, 1));
        p.hipRRx = lerp(0.32 * w, 0.78, clamp(sSnap, 0, 1));
        p.kneeRRx = lerp(0.88 * w + 0.30 * (1 - w), 0.24, clamp(sSnap, 0, 1));
        p.ankleRRx = lerp(-0.22, 0.42, clamp(sSnap, 0, 1));

        p.capeLift = lerp(0.45, 1.24, clamp(sSnap, 0, 1));
        p.capeWaveAmp = 0.18;
        wingFlare = lerp(0.26, 0.68, clamp(sSnap, 0, 1));
        energyBoost = 1.55 + w * 0.25 + c.impactPulse * 0.40;
        haloSpeed = 3.8 + p2 * 2.4;
        showGlint = w > 0.35 && sSnap < 0.88;
        glintScale = 0.95 + w * 0.55 + c.impactPulse * 0.45;
        emitTrail = c.isSwinging || (this.atkTimer >= 0.34 && this.atkTimer <= 0.86);
        break;
      }
      case 2: {
        // 2 = Spinning Halberd Sweep & Forked Bolts: anticipation coil (`strikeSnapCurve`) into violent cyclone halberd whip + live trail!
        const c = strikeSnapCurve(clamp(this.atkTimer / 0.68, 0, 1), 0.16, 0.84, 0.12);
        const w = c.windup;
        const sSnap = c.strike;
        const spinRate = this.atkTimer < 0.10 ? -3.2 : (16.5 + p2 * 4.5);
        this.spinAngle += step * spinRate;
        stiffness = 28;

        p.directRigRy = true;
        p.rigY = lerp(0.10, 0.36 + p2 * 0.14, clamp(sSnap, 0, 1));
        p.rigRx = 0.18;
        p.rigRy = this.spinAngle;
        p.rigRz = lerp(-0.14 * w, 0.20, clamp(sSnap, 0, 1));

        p.pelvisDrop = -0.14;
        p.pelvisRx = 0.18;
        p.pelvisRy = lerp(-0.55 * w, 0.48, clamp(sSnap, 0, 1));
        p.spineRx = 0.14;
        p.spineRy = lerp(-0.38 * w, 0.36, clamp(sSnap, 0, 1));
        p.chestRx = 0.16;
        p.chestRy = lerp(-0.54 * w, 0.52, clamp(sSnap, 0, 1));
        p.headRx = -0.16;
        p.headRy = -0.26;

        // Wide extended horizontal halberd whip carving a blistering 360-degree storm arc
        p.shRRx = lerp(-0.42, -1.16, clamp(sSnap, 0, 1));
        p.shRRy = lerp(-0.45, 0.36, clamp(sSnap, 0, 1));
        p.shRRz = lerp(-0.72, -1.32, clamp(sSnap, 0, 1));
        p.elRRx = lerp(-0.98, -0.34, clamp(sSnap, 0, 1));
        p.weaponRx = lerp(1.92, 2.52, clamp(sSnap, 0, 1));
        p.weaponRz = -0.44;

        p.shLRx = -0.84;
        p.shLRz = 1.12;
        p.elLRx = -0.56;

        // Driving cyclone legs with clearly bent knees
        p.hipLRx = -0.44;
        p.kneeLRx = 0.68;
        p.ankleLRx = -0.10;
        p.hipRRx = 0.28;
        p.kneeRRx = 0.56;
        p.ankleRRx = 0.18;

        p.capeLift = 1.18;
        p.capeWaveAmp = 0.22;
        wingFlare = 0.72;
        energyBoost = 1.65 + p2 * 0.32;
        haloSpeed = 5.0 + p2 * 2.5;
        showGlint = this.atkTimer < 0.26;
        glintScale = 1.05 + w * 0.45;
        emitTrail = this.atkTimer >= 0.08;
        break;
      }
      case 3: {
        // 3 = Sky-Vault Spear Drop: high airborne vault curling into overhead lightning spear hurl -> landing crouch + live trail!
        const riseU = smoothstep(0, 1, clamp(this.atkTimer / 0.32, 0, 1));
        const diveC = strikeSnapCurve(clamp((this.atkTimer - 0.58) / 0.45, 0, 1), 0.28, 0.68, 0.14);
        const isDiving = this.atkTimer >= 0.58;
        const pulse = 0.5 + 0.5 * Math.sin(time * 20);
        stiffness = isDiving ? 26 : 20;

        const apexY = lerp(0.54, 1.24, riseU) + p2 * 0.14;
        p.rigY = isDiving ? lerp(apexY, 0.04, clamp(diveC.strike, 0, 1)) : apexY;
        p.rigRx = isDiving ? lerp(-0.16, 0.34, clamp(diveC.strike, 0, 1)) : lerp(0.0, -0.16, riseU);

        p.pelvisDrop = isDiving ? lerp(-0.04, -0.26, clamp(diveC.strike, 0, 1)) : -0.04;
        p.pelvisRx = isDiving ? lerp(-0.10, 0.26, clamp(diveC.strike, 0, 1)) : -0.08 * riseU;
        p.pelvisRy = isDiving ? lerp(-0.36, 0.34, clamp(diveC.strike, 0, 1)) : -0.34 * riseU;
        p.spineRx = isDiving ? lerp(-0.16, 0.22, clamp(diveC.strike, 0, 1)) : -0.18 * riseU;
        p.chestRx = isDiving ? lerp(-0.20, 0.24, clamp(diveC.strike, 0, 1)) : -0.22 * riseU;
        p.chestRy = isDiving ? lerp(-0.62, 0.44, clamp(diveC.strike, 0, 1)) : -0.58 * riseU;
        p.headRx = isDiving ? lerp(-0.06, -0.26, clamp(diveC.strike, 0, 1)) : 0.12;
        p.headRy = isDiving ? lerp(0.76, -0.45, clamp(diveC.strike, 0, 1)) : 0.72 * riseU;

        // Cock halberd high behind shoulder like a thunderbolt -> whip violently downward
        p.shRRx = isDiving ? lerp(-2.34, -0.94, diveC.strike) : lerp(-0.65, -2.34, riseU);
        p.shRRy = -0.24;
        p.shRRz = isDiving ? lerp(-0.46, -0.18, clamp(diveC.strike, 0, 1)) : -0.46;
        p.elRRx = isDiving ? lerp(-0.86, -0.24, clamp(diveC.strike, 0, 1)) : lerp(-0.78, -0.86, riseU);
        p.weaponRx = isDiving ? lerp(3.34, 3.68, clamp(diveC.strike, 0, 1)) : lerp(2.25, 3.34, riseU);
        p.weaponRz = 0.10;

        // Left arm sights down at target then counter-swings on spear drop
        p.shLRx = isDiving ? lerp(-1.18, 0.64, clamp(diveC.strike, 0, 1)) : lerp(-0.42, -1.18, riseU);
        p.shLRz = 0.40;
        p.elLRx = isDiving ? lerp(-0.46, -0.88, clamp(diveC.strike, 0, 1)) : -0.48;

        // Mid-air tucked predator legs -> deep shock-absorbing landing crouch
        p.hipLRx = isDiving ? lerp(-0.84, -0.66, clamp(diveC.strike, 0, 1)) : lerp(-0.34, -0.84, riseU);
        p.kneeLRx = isDiving ? lerp(1.26, 0.92, clamp(diveC.strike, 0, 1)) : lerp(0.44, 1.26, riseU);
        p.ankleLRx = isDiving ? lerp(0.38, -0.18, clamp(diveC.strike, 0, 1)) : 0.36 * riseU;

        p.hipRRx = isDiving ? lerp(0.24, -0.42, clamp(diveC.strike, 0, 1)) : lerp(0.18, 0.24, riseU);
        p.kneeRRx = isDiving ? lerp(0.68, 0.84, clamp(diveC.strike, 0, 1)) : lerp(0.34, 0.68, riseU);
        p.ankleRRx = isDiving ? lerp(0.34, -0.14, clamp(diveC.strike, 0, 1)) : 0.34 * riseU;

        p.capeLift = 0.78 + riseU * 0.42;
        p.capeWaveAmp = 0.18;
        wingFlare = 0.56 + riseU * 0.28;
        energyBoost = 1.58 + riseU * 0.46;
        haloSpeed = 3.4 + riseU * 2.6;
        showGlint = !isDiving || diveC.strike < 0.65;
        glintScale = 0.90 + riseU * 0.72 + pulse * 0.22;
        emitTrail = isDiving && (diveC.isSwinging || diveC.strike > 0.08);
        break;
      }
      case 4: {
        // 4 = Cinematic 3-Phase Phase-2 Tempest Awakening Roar (Anticipation -> Skyward Roar -> Weighted Drop + Javelin Surge)
        const floatBob = Math.sin(time * 3.2);
        if (this.atkTimer < 0.24) {
          // Phase A (0.00..0.24s): Coiled Anticipation Crouch
          const uA = easeInOutCubic(clamp(this.atkTimer / 0.24, 0, 1));
          p.rigY = 0;
          p.rigRx = lerp(0.06, 0.16, uA);
          p.rigRz = 0;
          p.pelvisDrop = lerp(-0.10, -0.54, uA);
          p.pelvisRx = lerp(0.08, 0.24, uA);
          p.pelvisRy = lerp(-0.20, -0.08, uA);
          p.spineRx = lerp(0.10, 0.28, uA);
          p.spineRy = 0;
          p.chestRx = lerp(0.10, 0.36, uA);
          p.chestRy = 0;
          p.headRx = lerp(-0.10, 0.22, uA);
          p.headRy = lerp(0.32, 0.06, uA);

          p.hipLRx = lerp(-0.34, -0.78, uA);
          p.hipLRz = 0.14;
          p.kneeLRx = lerp(0.44, 1.12, uA);
          p.ankleLRx = lerp(-0.12, -0.34, uA);

          p.hipRRx = lerp(0.18, -0.64, uA);
          p.hipRRz = -0.14;
          p.kneeRRx = lerp(0.34, 1.12, uA);
          p.ankleRRx = lerp(-0.24, -0.38, uA);

          // Pull halberd & off-hand tightly inward
          p.shRRx = lerp(-0.16, -0.78, uA);
          p.shRRy = lerp(-0.18, 0.36, uA);
          p.shRRz = lerp(-0.28, 0.24, uA);
          p.elRRx = lerp(-0.78, -1.24, uA);
          p.weaponRx = lerp(2.15, 2.52, uA);
          p.weaponRz = 0.18;

          p.shLRx = lerp(-0.42, -0.84, uA);
          p.shLRy = lerp(0.32, -0.32, uA);
          p.shLRz = lerp(0.34, -0.22, uA);
          p.elLRx = lerp(-0.96, -1.28, uA);

          p.capeLift = lerp(0.28, 0.10, uA);
          p.capeWaveAmp = 0.06;
          wingFlare = lerp(0.20, -0.12, uA);
          energyBoost = 1.45 + uA * 0.30;
          haloSpeed = 2.8 + uA * 2.2;
          haloScale = lerp(1.0, 0.88, uA);
          showGlint = true;
          glintScale = 0.90 + uA * 0.45;
          emitTrail = false;
          stiffness = 26;
        } else if (this.atkTimer <= 1.35) {
          // Phase B (0.24..1.35s): Explosive Chest-Flared Skyward Roar with Overshoot
          const surge = easeOutBack(clamp((this.atkTimer - 0.24) / 0.34, 0, 1), 1.9);
          const surgeC = clamp(surge, 0, 1);
          const roarVib = Math.sin(time * 42) * 0.045 * smoothstep(0.26, 0.44, this.atkTimer);
          p.rigY = lerp(0.0, 1.56, surge) + floatBob * 0.09 * surgeC;
          p.rigRx = lerp(0.16, -0.14, surgeC);
          p.rigRz = -0.05 * surgeC;

          p.pelvisDrop = lerp(-0.54, 0.02, surgeC);
          p.pelvisRx = lerp(0.24, -0.14, surgeC);
          p.pelvisRy = 0.16 * surgeC;
          p.spineRx = lerp(0.28, -0.26, surge);
          p.spineRy = -0.14 * surgeC;
          p.chestRx = lerp(0.36, -0.40, surge) + roarVib * 0.55;
          p.chestRy = -0.24 * surgeC;
          p.headRx = lerp(0.22, -0.54, surge) + roarVib;
          p.headRy = 0.18 * surgeC + Math.sin(time * 31) * 0.03;

          // Iconic asymmetric tucked left knee (> 1.0) & trailing right leg
          p.hipLRx = lerp(-0.78, -0.90, surgeC) + Math.sin(time * 2.8) * 0.05;
          p.hipLRz = 0.14;
          p.kneeLRx = lerp(1.12, 1.36, surgeC);
          p.ankleLRx = lerp(-0.34, 0.44, surgeC);

          p.hipRRx = lerp(-0.64, 0.28, surgeC) - Math.sin(time * 2.8) * 0.05;
          p.hipRRz = -0.10;
          p.kneeRRx = lerp(1.12, 0.30, surgeC);
          p.ankleRRx = lerp(-0.38, 0.40, surgeC);

          // Arms flung wide skyward with athletic bent elbows (<= -0.50, zero T-pose)
          p.shRRx = lerp(-0.78, -2.42, surgeC);
          p.shRRy = lerp(0.36, -0.18, surgeC);
          p.shRRz = lerp(0.24, -0.58, surgeC);
          p.elRRx = lerp(-1.24, -0.68, surgeC);
          p.weaponRx = lerp(2.52, 3.16, surgeC);
          p.weaponRz = -0.12;

          p.shLRx = lerp(-0.84, -2.08, surgeC) + Math.sin(time * 3.8) * 0.06;
          p.shLRy = lerp(-0.32, 0.26, surgeC);
          p.shLRz = lerp(-0.22, 0.72, surgeC);
          p.elLRx = lerp(-1.28, -0.56, surgeC);
          p.elLRz = -0.18;

          p.capeLift = lerp(0.10, 1.12, surgeC) + Math.sin(time * 8.5) * 0.12;
          p.capeWaveAmp = 0.22;
          wingFlare = lerp(-0.12, 0.96, surgeC) + Math.sin(time * 6.4) * 0.08;
          energyBoost = 1.95;
          haloSpeed = 5.8;
          haloScale = 1.44 + Math.sin(time * 7.2) * 0.10;
          showGlint = true;
          glintScale = 1.32 + Math.sin(time * 14) * 0.24;
          emitTrail = false;
          stiffness = 22;
        } else {
          // Phase C (> 1.35s): Weighted Drop into Phase-2 Combat Hover/Stance + optional 1.85..2.75s javelin-hurl surge
          const settleU = smoothstep(1.35, 1.90, this.atkTimer);
          const hurlSnap = strikeSnapCurve(clamp((this.atkTimer - 1.85) / 0.65, 0, 1), 0.42, 0.78, 0.14);
          const hurlActive = this.atkTimer >= 1.85 && this.atkTimer <= 2.75;
          const hurlK = hurlActive ? clamp(hurlSnap.strike, 0, 1) : 0;

          p.rigY = lerp(1.56, 0.42, settleU) + floatBob * 0.07 + hurlK * 0.24;
          p.rigRx = lerp(-0.14, 0.06, settleU);
          p.rigRz = lerp(-0.05, 0, settleU);

          p.pelvisDrop = lerp(0.02, -0.18, settleU);
          p.pelvisRx = lerp(-0.14, 0.08, settleU);
          p.pelvisRy = lerp(0.16, -0.22, settleU);
          p.spineRx = lerp(-0.26, 0.08, settleU);
          p.spineRy = lerp(-0.14, -0.14, settleU);
          p.chestRx = lerp(-0.40, 0.06, settleU) - hurlK * 0.10;
          p.chestRy = lerp(-0.24, -0.20, settleU) + hurlK * 0.38;
          p.headRx = lerp(-0.54, -0.16, settleU);
          p.headRy = lerp(0.18, 0.36, settleU);

          p.hipLRx = lerp(-0.90, -0.44, settleU);
          p.hipLRz = 0.14;
          p.kneeLRx = lerp(1.36, 0.56, settleU);
          p.ankleLRx = lerp(0.44, -0.10, settleU);

          p.hipRRx = lerp(0.28, 0.20, settleU);
          p.hipRRz = -0.12;
          p.kneeRRx = lerp(0.30, 0.44, settleU);
          p.ankleRRx = lerp(0.40, -0.20, settleU);

          p.shRRx = lerp(-2.42, -0.46, settleU) - hurlK * 1.42;
          p.shRRy = -0.18;
          p.shRRz = lerp(-0.58, -0.34, settleU);
          p.elRRx = lerp(-0.68, -0.80, settleU) + hurlK * 0.26;
          p.weaponRx = lerp(3.16, 2.38, settleU) + hurlK * 0.72;
          p.weaponRz = lerp(-0.12, 0.18, settleU);

          p.shLRx = lerp(-2.08, -0.58, settleU);
          p.shLRy = 0.28;
          p.shLRz = lerp(0.72, 0.38, settleU);
          p.elLRx = lerp(-0.56, -0.92, settleU);
          p.elLRz = -0.20;

          p.capeLift = lerp(1.12, 0.54, settleU) + hurlK * 0.32;
          p.capeWaveAmp = lerp(0.22, 0.14, settleU);
          wingFlare = lerp(0.96, 0.52, settleU) + hurlK * 0.34;
          energyBoost = lerp(1.95, 1.55, settleU) + hurlK * 0.35;
          haloSpeed = lerp(5.8, 3.6, settleU);
          haloScale = lerp(1.44, 1.24, settleU) + Math.sin(time * 5.2) * 0.06;
          showGlint = settleU < 0.75 || hurlActive;
          glintScale = lerp(1.30, 0.90, settleU) + hurlK * 0.35;
          emitTrail = hurlActive && hurlSnap.isSwinging;
          stiffness = hurlActive ? 24 : 18;
        }
        break;
      }
      case 5: {
        // 5 = Eye of the Storm Judgement (Phase 2): levitating storm-caller coil -> explosive radial lightning slash + live trail!
        const surge = 0.5 + 0.5 * Math.sin(time * 12);
        const rel = strikeSnapCurve(clamp((this.atkTimer - 0.35) / 0.72, 0, 1), 0.36, 0.70, 0.14);
        const releasing = this.atkTimer >= 0.35;
        stiffness = releasing && rel.isSwinging ? 26 : 18;

        p.rigY = 0.94 + Math.sin(time * 4.2) * 0.10 + p2 * 0.16;
        p.rigRx = releasing ? lerp(-0.10, 0.22, clamp(rel.strike, 0, 1)) : -0.10;

        p.pelvisDrop = 0;
        p.pelvisRx = -0.08;
        p.pelvisRy = releasing ? lerp(-0.34, 0.38, clamp(rel.strike, 0, 1)) : -0.26;
        p.spineRx = releasing ? lerp(-0.14, 0.18, clamp(rel.strike, 0, 1)) : -0.14;
        p.chestRx = releasing ? lerp(-0.18, 0.22, clamp(rel.strike, 0, 1)) : -0.18;
        p.chestRy = releasing ? lerp(-0.46, 0.48, clamp(rel.strike, 0, 1)) : -0.34;
        p.headRx = -0.20;
        p.headRy = releasing ? lerp(0.55, -0.36, clamp(rel.strike, 0, 1)) : 0.38;

        // Coiled storm-caller arms -> explosive sweeping judgement strike
        p.shRRx = releasing ? lerp(-1.52, -0.78, rel.strike) : -1.48;
        p.shRRy = releasing ? lerp(-0.34, 0.32, clamp(rel.strike, 0, 1)) : -0.32;
        p.shRRz = releasing ? lerp(-0.98, -0.44, clamp(rel.strike, 0, 1)) : -0.96;
        p.elRRx = releasing ? lerp(-0.76, -0.32, clamp(rel.strike, 0, 1)) : -0.74;
        p.weaponRx = releasing ? lerp(2.62, 3.04, clamp(rel.strike, 0, 1)) : 2.62;
        p.weaponRz = -0.28;

        p.shLRx = releasing ? lerp(-0.88, -0.36, clamp(rel.strike, 0, 1)) : -0.86;
        p.shLRz = releasing ? lerp(0.84, 1.24, clamp(rel.strike, 0, 1)) : 0.88;
        p.elLRx = -0.62;

        // Asymmetric levitating hover knees
        p.hipLRx = -0.58 + Math.sin(time * 3.4) * 0.06;
        p.kneeLRx = 0.96;
        p.ankleLRx = 0.36;
        p.hipRRx = 0.22 - Math.sin(time * 3.4) * 0.06;
        p.kneeRRx = 0.44;
        p.ankleRRx = 0.32;

        p.capeLift = 1.02 + surge * 0.16;
        p.capeWaveAmp = 0.20;
        wingFlare = 0.78 + surge * 0.16;
        energyBoost = 1.88 + surge * 0.28;
        haloSpeed = 5.4 + p2 * 2.0;
        haloScale = 1.34 + surge * 0.12;
        showGlint = true;
        glintScale = 1.15 + surge * 0.32;
        emitTrail = releasing && rel.isSwinging;
        break;
      }
      default:
        break;
    }

    // Apply full multi-joint skeletal pose + spring-driven pauldron, tasset, and 3-segment cape physics
    applyBossPose(this.skel, p, step, time, this.curYaw, this.moveSpeed, stiffness);

    // Sculpted energy-wing storm vane breathing & combat flare
    const wingK = step > 0 ? 1 - Math.exp(-12 * step) : 1;
    this.stormWingL.rotation.y = lerp(this.stormWingL.rotation.y, -0.18 - wingFlare * 0.42, wingK);
    this.stormWingL.rotation.z = lerp(this.stormWingL.rotation.z, 0.08 + wingFlare * 0.24, wingK);
    this.stormWingR.rotation.y = lerp(this.stormWingR.rotation.y, 0.18 + wingFlare * 0.42, wingK);
    this.stormWingR.rotation.z = lerp(this.stormWingR.rotation.z, -0.08 - wingFlare * 0.24, wingK);
    const wingScale = 1.0 + p2 * 0.16 + wingFlare * 0.10;
    this.stormWingL.scale.setScalar(wingScale);
    this.stormWingR.scale.setScalar(wingScale);

    // Rotating 8-segment HDR electric back-halo & counter-rotating inner gold coil
    this.backHalo.rotation.z += step * haloSpeed;
    this.backHalo.rotation.y = Math.sin(time * 1.6) * 0.16;
    this.backHalo.scale.setScalar(haloScale);
    this.backHaloInner.rotation.z -= step * (haloSpeed * 1.45);

    // Halberd inductor ring spin & crackling prong arcs
    this.inductorRing.rotation.x += step * (3.4 + p2 * 3.8);
    for (let i = 0; i < this.halberdArcs.length; i++) {
      const arc = this.halberdArcs[i];
      arc.rotation.y = time * (5.2 + i * 1.7) + i * 2.1;
      const flicker = 0.72 + 0.42 * Math.sin(time * (19 + i * 7) + i * 1.9);
      arc.scale.set(flicker, 1.0, flicker);
    }

    // Stagger vulnerability golden fracture halo animation
    if (this.staggerBlend > 0.02) {
      this.staggerFractureHalo.visible = true;
      const sPulse = 1 + Math.sin(time * 10.5) * 0.055;
      this.staggerFractureHalo.scale.setScalar(lerp(0.62, 1.00, this.staggerBlend) * sPulse);
      this.staggerFractureHalo.rotation.x = -1.04;
      this.staggerFractureShards.rotation.z -= step * 3.35;
      const gPulse = 0.94 + Math.sin(time * 14) * 0.08;
      setClampedRGB(this.staggerGoldMat.color, 1.76 * gPulse, 1.36 * gPulse, 0.28 * gPulse, 1.8);
    } else {
      this.staggerFractureHalo.visible = false;
    }

    // Phase-1 electric cyan-silver -> Phase-2 Tempest Eye crisp cyan-gold HDR (strictly clamped <= 1.8)
    const boostK = 0.96 + clamp(energyBoost - 1.0, 0, 1.2) * 0.14;
    setClampedRGB(
      this.prongEdgeMat.color,
      lerp(0.24, 0.38, p2) * boostK,
      lerp(1.26, 1.52, p2) * boostK,
      lerp(1.64, 1.78, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.spearCoreMat.color,
      lerp(1.56, 1.76, p2) * boostK,
      lerp(1.18, 1.38, p2) * boostK,
      lerp(0.30, 0.34, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.crackleMat.color,
      lerp(0.32, 0.44, p2) * boostK,
      lerp(1.30, 1.54, p2) * boostK,
      lerp(1.66, 1.78, p2) * boostK,
      1.8,
    );

    setClampedRGB(
      this.wingEnergyMat.color,
      lerp(0.24, 0.38, p2) * boostK,
      lerp(1.26, 1.52, p2) * boostK,
      lerp(1.64, 1.78, p2) * boostK,
      1.8,
    );

    setClampedRGB(this.haloSegMat.color, lerp(0.22, 0.38, p2), lerp(1.24, 1.52, p2), lerp(1.66, 1.78, p2), 1.8);
    setClampedRGB(this.haloGoldMat.color, lerp(1.54, 1.76, p2), lerp(1.14, 1.38, p2), lerp(0.28, 0.34, p2), 1.8);
    setClampedRGB(this.coilGlowMat.color, lerp(0.24, 0.40, p2), lerp(1.26, 1.52, p2), lerp(1.64, 1.78, p2), 1.8);

    const corePulse = 0.94 + Math.sin(time * (4.2 + p2 * 3.6)) * 0.08 + p2 * 0.10;
    setClampedRGB(
      this.chestCoreMat.color,
      lerp(0.24, 0.38, p2) * corePulse,
      lerp(1.28, 1.52, p2) * corePulse,
      lerp(1.66, 1.78, p2) * corePulse,
      1.8,
    );

    const visorPulse = 0.94 + p2 * 0.10 + (showGlint ? 0.06 : 0);
    setClampedRGB(
      this.visorMat.color,
      lerp(0.34, 0.46, p2) * visorPulse,
      lerp(1.34, 1.54, p2) * visorPulse,
      lerp(1.66, 1.78, p2) * visorPulse,
      1.8,
    );

    // 4-point HDR storm glint flare
    this.halberdGlint.visible = showGlint;
    if (showGlint) {
      this.halberdGlint.scale.setScalar(glintScale);
      this.halberdGlint.rotation.z = time * 2.8;
      this.glintMat.opacity = 0.88;
    } else {
      this.halberdGlint.scale.setScalar(0.001);
      this.glintMat.opacity = 0;
    }

    // Update live world-space dark-indigo + HDR cyan-white Vajra halberd slash ribbon (strictly <= 1.8)
    this.trail.setColors(
      [0.03, lerp(0.14, 0.18, p2), lerp(0.36, 0.46, p2)],
      [lerp(0.34, 0.46, p2), lerp(1.46, 1.58, p2), lerp(1.74, 1.80, p2)],
    );
    this.group.updateMatrixWorld(true);
    this.trail.update(step, time, this.trailBase, this.trailTip, emitTrail);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hide();
    this.trail.dispose(this.scene);
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
