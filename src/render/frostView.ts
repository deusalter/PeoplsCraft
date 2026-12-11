// Live In-Combat 3D Frost-Reign Sovereign (`Nāga-Śīta`):
// Regal 4.1-block dark-fantasy glacial sovereign built on the high-craft sculpted multi-joint
// skeletal rig (`bossRig.ts`, zero raw box-men): deep abyssal glacial-navy & frost-silver V-tapered
// cuirass with faceted ice-crystal rib plates and glowing frost-heart sternum gem, soaring antlered
// glacial-crystal crown + angled cheek-guards + icy-cyan V-visor slit, 6 floating sculpted faceted
// ice-crystal wing-blades fanned behind her shoulders + counter-rotating frost-snowflake astrolabe
// ring, layered jagged glacier-shard pauldrons, tapered greaves with ice-spurs, articulated hip
// tassets, 3-segment velocity-whipped frost-veiled royal cape, and a 5.4-block fluted Glacial
// Halberd-Scythe with sweeping curved translucent-ice crescent blade, reverse war-pick spike,
// spinning snowflake guard, and live dark-core + HDR cyan-diamond `WeaponTrailRibbon`.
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

// ~4.1-block regal sovereign proportions (sole-to-antler-crown tip ~4.10 blocks)
const FROST_PROPS: BossProportions = {
  pelvisY: 1.48,
  hipX: 0.24,
  thighLen: 0.70,
  shinLen: 0.66,
  spineLen: 0.36,
  chestLen: 0.86,
  shoulderX: 0.58,
  shoulderY: 0.72,
  upperArmLen: 0.56,
  forearmLen: 0.54,
  neckY: 0.84,
  capeY: 0.78,
  capeZ: -0.26,
  capeSegLen: 0.78,
};

interface WingBladeSlot {
  group: THREE.Group;
  side: -1 | 1;
  tier: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRotZ: number;
  baseRotY: number;
  baseRotX: number;
}

/** Curved icy-cyan V-visor slit hugging the contoured glacial sovereign helm face. */
function buildCurvedVisorGeo(width: number, height: number, curveZ: number, vDrop: number): THREE.BufferGeometry {
  const segs = 8;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const sx = (u - 0.5) * 2;
    const absX = Math.abs(sx);
    const x = sx * width * 0.5;
    const z = Math.cos(sx * Math.PI * 0.5) * curveZ;
    const yCenter = -vDrop * (1 - absX);
    const halfH = height * 0.5 * (0.42 + 0.58 * (1 - absX * 0.52));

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

/** Faceted 4-ridge diamond-section sculpted ice-crystal sword blade for the 6 floating dorsal wing-blades. */
function buildGlacialSwordBladeGeo(length: number, maxWidth: number, thickness: number): THREE.BufferGeometry {
  const segs = 12;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    // Slight crystalline flare near mid-lower fuller, tapering to a needle-sharp diamond tip
    const wProfile = u < 0.22
      ? lerp(0.62, 1.0, u / 0.22)
      : u < 0.68
        ? lerp(1.0, 0.88, (u - 0.22) / 0.46)
        : Math.pow(Math.max(0, 1 - (u - 0.68) / 0.32), 0.78) * 0.88;
    const hw = maxWidth * 0.5 * wProfile;
    const ht = thickness * 0.5 * Math.pow(1 - u * 0.86, 0.65);

    const b = i * ringVerts;
    // 0: +X razor crystal edge
    pos[b * 3] = hw; pos[b * 3 + 1] = y; pos[b * 3 + 2] = 0;
    col[b * 3] = 0.68 + u * 0.24; col[b * 3 + 1] = 0.90 + u * 0.08; col[b * 3 + 2] = 1.0;
    // 1: +Z faceted pale-ice front ridge
    pos[(b + 1) * 3] = 0; pos[(b + 1) * 3 + 1] = y; pos[(b + 1) * 3 + 2] = ht;
    col[(b + 1) * 3] = 0.54 + u * 0.26; col[(b + 1) * 3 + 1] = 0.82 + u * 0.14; col[(b + 1) * 3 + 2] = 0.96;
    // 2: -X razor crystal edge
    pos[(b + 2) * 3] = -hw; pos[(b + 2) * 3 + 1] = y; pos[(b + 2) * 3 + 2] = 0;
    col[(b + 2) * 3] = 0.38 + u * 0.24; col[(b + 2) * 3 + 1] = 0.72 + u * 0.18; col[(b + 2) * 3 + 2] = 0.94;
    // 3: -Z deep glacial-navy shadowed back ridge
    pos[(b + 3) * 3] = 0; pos[(b + 3) * 3 + 1] = y; pos[(b + 3) * 3 + 2] = -ht;
    col[(b + 3) * 3] = 0.10 + u * 0.16; col[(b + 3) * 3 + 1] = 0.28 + u * 0.22; col[(b + 3) * 3 + 2] = 0.52 + u * 0.24;

    if (i < segs) {
      const next = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(b + k, next + k, b + k2, b + k2, next + k, next + k2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Luminous HDR crystalline edge ribbon hugging both flanks of a floating glacial wing-blade. */
function buildGlacialSwordEdgeGeo(length: number, maxWidth: number, sideX: -1 | 1): THREE.BufferGeometry {
  const segs = 12;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const wProfile = u < 0.22
      ? lerp(0.62, 1.0, u / 0.22)
      : u < 0.68
        ? lerp(1.0, 0.88, (u - 0.22) / 0.46)
        : Math.pow(Math.max(0, 1 - (u - 0.68) / 0.32), 0.78) * 0.88;
    const hw = maxWidth * 0.5 * wProfile;
    const xIn = sideX * hw * 0.62;
    const xOut = sideX * (hw * 1.18 + (1 - u) * 0.018);
    const bright = 0.52 + 0.48 * Math.sin(u * Math.PI);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = xIn; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0;
    pos[i1 * 3] = xOut; pos[i1 * 3 + 1] = y + (u > 0.9 ? 0.04 : 0); pos[i1 * 3 + 2] = 0;

    col[i0 * 3] = 0.34 * bright; col[i0 * 3 + 1] = 0.82 * bright; col[i0 * 3 + 2] = 1.0 * bright;
    col[i1 * 3] = 0.86 * bright; col[i1 * 3 + 1] = 0.98 * bright; col[i1 * 3 + 2] = 1.0 * bright;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/**
 * Sweeping curved translucent-ice crescent scythe-halberd blade.
 * Origin sits at the polearm head collar (`y = 0`), arcing gracefully upward (+Y), forward (+Z),
 * and hooking down into a wicked glacial crescent tip.
 */
function buildScytheCrescentGeo(
  heightSpan: number,
  reachZ: number,
  maxWidth: number,
  thickness: number,
): THREE.BufferGeometry {
  const segs = 20;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    // Parametric crescent spine: sweeps up from collar, arches forward, then hooks slightly down-forward at razor tip
    const ySpine = Math.sin(u * Math.PI * 0.72) * heightSpan * 0.94 + u * heightSpan * 0.24 - Math.pow(u, 3.2) * heightSpan * 0.38;
    const zSpine = Math.pow(u, 0.85) * reachZ + Math.sin(u * Math.PI) * 0.28;

    const wProfile = u < 0.35
      ? lerp(0.55, 1.18, smoothstep(0, 1, u / 0.35))
      : Math.pow(Math.max(0, 1 - (u - 0.35) / 0.65), 0.72) * 1.18;
    const w = maxWidth * wProfile;
    const th = thickness * Math.pow(1 - u * 0.85, 0.65);

    // Tangent-approximate inward normal for crescent width (inner edge bends toward -Y/-Z, outer toward +Y/+Z)
    const dirY = lerp(0.45, -0.78, u);
    const dirZ = lerp(-0.88, -0.45, u);
    const dLen = Math.hypot(dirY, dirZ) || 1;
    const ny = dirY / dLen;
    const nz = dirZ / dLen;

    const outerY = ySpine - ny * w * 0.42;
    const outerZ = zSpine - nz * w * 0.42;
    const innerY = ySpine + ny * w * 0.68;
    const innerZ = zSpine + nz * w * 0.68;
    const midY = ySpine + ny * w * 0.08;
    const midZ = zSpine + nz * w * 0.08;

    const b = i * ringVerts;
    // 0: outer crystalline spine edge
    pos[b * 3] = 0; pos[b * 3 + 1] = outerY; pos[b * 3 + 2] = outerZ;
    col[b * 3] = 0.62 + u * 0.28; col[b * 3 + 1] = 0.88 + u * 0.10; col[b * 3 + 2] = 1.0;
    // 1: +X pale-ice faceted bevel
    pos[(b + 1) * 3] = th; pos[(b + 1) * 3 + 1] = midY; pos[(b + 1) * 3 + 2] = midZ;
    col[(b + 1) * 3] = 0.48 + u * 0.26; col[(b + 1) * 3 + 1] = 0.78 + u * 0.16; col[(b + 1) * 3 + 2] = 0.96;
    // 2: inner predatory razor cutting edge
    pos[(b + 2) * 3] = 0; pos[(b + 2) * 3 + 1] = innerY; pos[(b + 2) * 3 + 2] = innerZ;
    col[(b + 2) * 3] = 0.74 + u * 0.22; col[(b + 2) * 3 + 1] = 0.94 + u * 0.06; col[(b + 2) * 3 + 2] = 1.0;
    // 3: -X abyssal glacial-navy shaded bevel
    pos[(b + 3) * 3] = -th; pos[(b + 3) * 3 + 1] = midY; pos[(b + 3) * 3 + 2] = midZ;
    col[(b + 3) * 3] = 0.14 + u * 0.18; col[(b + 3) * 3 + 1] = 0.36 + u * 0.24; col[(b + 3) * 3 + 2] = 0.64 + u * 0.22;

    if (i < segs) {
      const next = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(b + k, b + k2, next + k, b + k2, next + k2, next + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Razor HDR cyan-diamond glowing cutting edge hugging the inner & outer crescent of the glacial scythe. */
function buildScytheEdgeGeo(heightSpan: number, reachZ: number, maxWidth: number, innerEdge: boolean): THREE.BufferGeometry {
  const segs = 20;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ySpine = Math.sin(u * Math.PI * 0.72) * heightSpan * 0.94 + u * heightSpan * 0.24 - Math.pow(u, 3.2) * heightSpan * 0.38;
    const zSpine = Math.pow(u, 0.85) * reachZ + Math.sin(u * Math.PI) * 0.28;

    const wProfile = u < 0.35
      ? lerp(0.55, 1.18, smoothstep(0, 1, u / 0.35))
      : Math.pow(Math.max(0, 1 - (u - 0.35) / 0.65), 0.72) * 1.18;
    const w = maxWidth * wProfile;

    const dirY = lerp(0.45, -0.78, u);
    const dirZ = lerp(-0.88, -0.45, u);
    const dLen = Math.hypot(dirY, dirZ) || 1;
    const ny = dirY / dLen;
    const nz = dirZ / dLen;

    const sign = innerEdge ? 1 : -1;
    const aOff = innerEdge ? 0.44 : 0.26;
    const bOff = innerEdge ? 0.86 : 0.62;

    const y0 = ySpine + sign * ny * w * aOff;
    const z0 = zSpine + sign * nz * w * aOff;
    const y1 = ySpine + sign * ny * (w * bOff + (1 - u) * 0.04);
    const z1 = zSpine + sign * nz * (w * bOff + (1 - u) * 0.04);

    const bright = 0.56 + 0.44 * Math.sin(u * Math.PI);
    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = 0; pos[i0 * 3 + 1] = y0; pos[i0 * 3 + 2] = z0;
    pos[i1 * 3] = 0; pos[i1 * 3 + 1] = y1; pos[i1 * 3 + 2] = z1;

    col[i0 * 3] = 0.30 * bright; col[i0 * 3 + 1] = 0.82 * bright; col[i0 * 3 + 2] = 1.0 * bright;
    col[i1 * 3] = 0.92 * bright; col[i1 * 3 + 1] = 0.99 * bright; col[i1 * 3 + 2] = 1.0 * bright;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** 4-point frost-diamond flare beam for telegraph glint & Phase-2 ascension shine. */
function buildFrostGlintGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5;
  const hw = wid * 0.5;
  const pos = new Float32Array([0, 0, 0, -hl, 0, 0, 0, hw, 0, hl, 0, 0, 0, -hw, 0]);
  const col = new Float32Array([1, 1, 1, 0.14, 0.56, 0.88, 0.62, 0.95, 1.0, 0.14, 0.56, 0.88, 0.62, 0.95, 1.0]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

export class FrostView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Multi-joint articulated boss skeleton
  private readonly skel: BossSkeleton;
  private readonly pose: BossPoseTarget = createNeutralPose();

  // Bespoke glacial dorsal ornaments & weapon assemblies
  private readonly wingBlades: WingBladeSlot[] = [];
  private readonly astrolabeOuter = new THREE.Group();
  private readonly astrolabeInner = new THREE.Group();
  private readonly halberdGroup = new THREE.Group();
  private readonly snowflakeGuard = new THREE.Group();
  private readonly frostGlint = new THREE.Group();
  private readonly trailBase = new THREE.Object3D();
  private readonly trailTip = new THREE.Object3D();
  private readonly trail: WeaponTrailRibbon;
  private readonly staggerFractureHalo = new THREE.Group();
  private readonly staggerRuneRing = new THREE.Group();
  private readonly staggerShardGroup = new THREE.Group();

  // Animated HDR materials (strictly clamped <= 1.80 to preserve razor-sharp crystalline contrast)
  private readonly visorMat: THREE.MeshBasicMaterial;
  private readonly heartGemMat: THREE.MeshBasicMaterial;
  private readonly frostRuneMat: THREE.MeshBasicMaterial;
  private readonly wingEdgeMat: THREE.MeshBasicMaterial;
  private readonly astrolabeOuterMat: THREE.MeshBasicMaterial;
  private readonly astrolabeInnerMat: THREE.MeshBasicMaterial;
  private readonly scytheEdgeMat: THREE.MeshBasicMaterial;
  private readonly guardGlowMat: THREE.MeshBasicMaterial;
  private readonly glintMat: THREE.MeshBasicMaterial;
  private readonly staggerCoreMat: THREE.MeshBasicMaterial;
  private readonly staggerHaloMat: THREE.MeshBasicMaterial;

  // Synced boss state
  private _active = false;
  private _mobId = -1;
  private _phase = 1;
  private _atkState = 0;
  private _hp = 1;
  private _maxHp = 1;
  private _stagger = 0;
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

    // Deep abyssal glacial-navy & frost-silver armor palette + crystalline pale-ice highlights
    const ABYSSAL_NAVY: RGB = [0.05, 0.11, 0.20];
    const DEEP_ABYSS: RGB = [0.024, 0.058, 0.125];
    const GLACIAL_RIM: RGB = [0.18, 0.50, 0.78];
    const FROST_SILVER: RGB = [0.66, 0.82, 0.94];
    const SILVER_RIM: RGB = [0.34, 0.70, 0.96];
    const PALE_ICE: RGB = [0.76, 0.92, 0.99];
    const ICE_RIM: RGB = [0.42, 0.86, 1.0];
    const CAPE_BASE: RGB = [0.032, 0.078, 0.165];
    const CAPE_TRIM: RGB = [0.24, 0.72, 0.96];

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const translucentIceMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.88, side: THREE.DoubleSide,
    }));
    const cloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // Razor-sharp clamped HDR cyan-diamond accents (strictly <= 1.80 RGB, zero AdditiveBlending whiteout)
    this.visorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }));
    setClampedRGB(this.visorMat.color, 0.36, 1.46, 1.72, 1.8);

    this.heartGemMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false }));
    setClampedRGB(this.heartGemMat.color, 0.30, 1.42, 1.70, 1.8);

    this.frostRuneMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.84, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.frostRuneMat.color, 0.24, 1.28, 1.66, 1.8);

    this.wingEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.wingEdgeMat.color, 0.30, 1.36, 1.68, 1.8);

    this.astrolabeOuterMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.82, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.astrolabeOuterMat.color, 0.26, 1.32, 1.68, 1.8);

    this.astrolabeInnerMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.80, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.astrolabeInnerMat.color, 0.56, 1.48, 1.74, 1.8);

    this.scytheEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.scytheEdgeMat.color, 0.34, 1.42, 1.72, 1.8);

    this.guardGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.guardGlowMat.color, 0.48, 1.46, 1.74, 1.8);

    this.glintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.glintMat.color, 0.54, 1.56, 1.78, 1.8);

    this.staggerCoreMat = trackMat(new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.staggerCoreMat.color.setRGB(0.04, 0.03, 0.06);

    this.staggerHaloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.staggerHaloMat.color, 1.76, 1.36, 0.28, 1.8);

    // ---- Build Multi-Joint Articulated Skeleton ----
    this.skel = createBossSkeleton(FROST_PROPS);
    const s = this.skel;
    s.rig.name = 'rig';
    s.pelvis.name = 'pelvis';
    s.spine.name = 'spine';
    s.chest.name = 'chest';
    s.neck.name = 'neck';
    s.head.name = 'head';
    s.backMount.name = 'backMount';
    s.pauldronL.name = 'pauldronL';
    s.pauldronR.name = 'pauldronR';
    s.shoulderL.name = 'shoulderL';
    s.elbowL.name = 'elbowL';
    s.wristL.name = 'wristL';
    s.offhandMount.name = 'offhandMount';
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

    // ---- 1. Sculpted Glacial Sovereign Legs (Tapered Greaves, Ice-Spurs, Crystalline Sabatons) ----
    const thighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.72, rx: 0.128, rz: 0.138, frontCrest: 0.032 },
      { y: -0.54, rx: 0.148, rz: 0.158, frontCrest: 0.042 },
      { y: -0.35, rx: 0.174, rz: 0.186, zOff: 0.014, frontCrest: 0.048, sideFlare: 0.08 },
      { y: -0.16, rx: 0.184, rz: 0.194, zOff: 0.010, frontCrest: 0.038, sideFlare: 0.10 },
      { y: 0.02, rx: 0.158, rz: 0.168 },
    ], 8, ABYSSAL_NAVY, GLACIAL_RIM, { metallicSpec: 0.28 }));

    const thighPlateGeo = trackGeo(buildCurvedPlateGeo(0.26, 0.46, 0.085, 0.034, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.58, flareOut: 0.16, notchBot: 0.08,
    }));

    const kneeCapGeo = trackGeo(buildCurvedPlateGeo(0.22, 0.24, 0.105, 0.038, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.62, flareOut: 0.10, notchBot: 0.07,
    }));
    const kneeIceSpurGeo = trackGeo(buildCurvedHornGeo(0.32, 0.042, 0, 0.05, 0.12, 6, 5, PALE_ICE, ICE_RIM));

    const greaveGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.68, rx: 0.094, rz: 0.106, frontCrest: 0.032 },
      { y: -0.50, rx: 0.118, rz: 0.134, zOff: -0.008, frontCrest: 0.052, backCrest: 0.038 },
      { y: -0.30, rx: 0.150, rz: 0.172, zOff: -0.018, frontCrest: 0.072, backCrest: 0.056, sideFlare: 0.10 },
      { y: -0.10, rx: 0.142, rz: 0.158, zOff: -0.010, frontCrest: 0.058, backCrest: 0.032 },
      { y: 0.02, rx: 0.122, rz: 0.132, frontCrest: 0.030 },
    ], 8, DEEP_ABYSS, GLACIAL_RIM, { metallicSpec: 0.30 }));

    const shinIceCrestGeo = trackGeo(buildCurvedPlateGeo(0.14, 0.56, 0.060, 0.032, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.50, flareOut: 0.08, notchBot: 0.09,
    }));
    const calfIceSpurGeo = trackGeo(buildCurvedHornGeo(0.36, 0.040, 0, 0.04, -0.26, 7, 5, PALE_ICE, ICE_RIM));
    const ankleIceFinGeo = trackGeo(buildCurvedHornGeo(0.24, 0.030, 0.12, 0.02, -0.14, 6, 4, FROST_SILVER, SILVER_RIM));

    // Sleek pointed frosted sabaton (sole rests cleanly at y = -0.12 below ankle -> y = 0.00 ground)
    const sabatonGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.14, rx: 0.098, rz: 0.064, zOff: -0.010 },
      { y: 0.00, rx: 0.124, rz: 0.072, zOff: -0.014, backCrest: 0.034 },
      { y: 0.16, rx: 0.118, rz: 0.064, zOff: -0.008, backCrest: 0.038 },
      { y: 0.30, rx: 0.074, rz: 0.046, zOff: 0.012, backCrest: 0.024 },
      { y: 0.42, rx: 0.022, rz: 0.018, zOff: 0.030 },
    ], 6, DEEP_ABYSS, GLACIAL_RIM, { metallicSpec: 0.32 }));
    sabatonGeo.rotateX(Math.PI * 0.5);

    const toeCapGeo = trackGeo(buildCurvedPlateGeo(0.17, 0.24, 0.058, 0.026, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.34, flareOut: 0.04, notchBot: 0.05,
    }));

    const populateLeg = (hip: THREE.Group, knee: THREE.Group, ankle: THREE.Group, side: -1 | 1): void => {
      hip.add(new THREE.Mesh(thighGeo, shadedMat));

      const sidePlate = new THREE.Mesh(thighPlateGeo, shadedMat);
      sidePlate.position.set(side * 0.155, -0.06, 0.01);
      sidePlate.rotation.y = side * Math.PI * 0.5;
      sidePlate.rotation.z = side * 0.10;
      hip.add(sidePlate);

      // Articulated knee poleyn + crystalline ice-spur
      const kCap = new THREE.Mesh(kneeCapGeo, shadedMat);
      kCap.position.set(0, 0.11, 0.13);
      kCap.rotation.x = -0.14;
      const kSpur = new THREE.Mesh(kneeIceSpurGeo, shadedMat);
      kSpur.position.set(0, 0.04, 0.185);
      kSpur.rotation.x = 0.28;
      knee.add(kCap, kSpur);

      // Tapered greave + frost-silver shin crest + twin ice-spurs
      knee.add(new THREE.Mesh(greaveGeo, shadedMat));
      const sRidge = new THREE.Mesh(shinIceCrestGeo, shadedMat);
      sRidge.position.set(0, -0.06, 0.145);
      const heelSpur = new THREE.Mesh(calfIceSpurGeo, shadedMat);
      heelSpur.position.set(side * 0.10, -0.50, -0.10);
      heelSpur.rotation.y = side * 0.22;
      heelSpur.rotation.x = -0.56;
      const sideFin = new THREE.Mesh(ankleIceFinGeo, shadedMat);
      sideFin.position.set(side * 0.11, -0.26, -0.04);
      sideFin.scale.x = side;
      sideFin.rotation.x = -0.28;
      knee.add(sRidge, heelSpur, sideFin);

      const boot = new THREE.Mesh(sabatonGeo, shadedMat);
      boot.position.set(0, -0.055, 0.02);
      const toeCap = new THREE.Mesh(toeCapGeo, shadedMat);
      toeCap.position.set(0, 0.024, 0.175);
      toeCap.rotation.x = -1.18;
      ankle.add(boot, toeCap);
    };
    populateLeg(s.hipL, s.kneeL, s.ankleL, 1);
    populateLeg(s.hipR, s.kneeR, s.ankleR, -1);

    // ---- 2. Sculpted Pelvis, Articulated Hip Tassets, Lean Midriff & V-Tapered Glacial Cuirass ----
    const pelvisArmorGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.16, rx: 0.15, rz: 0.17, frontCrest: 0.055 },
      { y: -0.04, rx: 0.29, rz: 0.23, frontCrest: 0.068, sideFlare: 0.08 },
      { y: 0.08, rx: 0.34, rz: 0.25, frontCrest: 0.060, sideFlare: 0.10 },
      { y: 0.18, rx: 0.30, rz: 0.23, frontCrest: 0.042 },
    ], 8, DEEP_ABYSS, GLACIAL_RIM, { metallicSpec: 0.26 }));

    const beltGirdleGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.04, rx: 0.35, rz: 0.26, frontCrest: 0.055 },
      { y: 0.12, rx: 0.38, rz: 0.28, frontCrest: 0.075, sideFlare: 0.12 },
      { y: 0.20, rx: 0.33, rz: 0.25, frontCrest: 0.045 },
    ], 8, FROST_SILVER, SILVER_RIM, { metallicSpec: 0.36 }));

    const buckleGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.105, 0), PALE_ICE, ICE_RIM));
    const buckleGemGeo = trackGeo(new THREE.OctahedronGeometry(0.056, 0));

    s.pelvis.add(new THREE.Mesh(pelvisArmorGeo, shadedMat));
    s.pelvis.add(new THREE.Mesh(beltGirdleGeo, shadedMat));
    const buckle = new THREE.Mesh(buckleGeo, shadedMat);
    buckle.position.set(0, 0.12, 0.31);
    buckle.scale.set(0.78, 1.35, 0.52);
    const buckleGem = new THREE.Mesh(buckleGemGeo, this.heartGemMat);
    buckleGem.position.set(0, 0.12, 0.355);
    s.pelvis.add(buckle, buckleGem);

    // Articulated layered glacial hip tassets (`tassetL`, `tassetR`, `tassetFront`)
    const sideTassetGeo = trackGeo(buildCurvedPlateGeo(0.44, 0.68, 0.14, 0.042, ABYSSAL_NAVY, GLACIAL_RIM, {
      taperBot: 0.52, flareOut: 0.26, notchBot: 0.13,
    }));
    const sideTassetUpperGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.26, 0.16, 0.038, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.80, flareOut: 0.16, notchBot: 0.06,
    }));
    const tassetShardGeo = trackGeo(buildCurvedHornGeo(0.38, 0.036, 0.14, -0.06, -0.06, 6, 4, PALE_ICE, ICE_RIM));
    for (const side of [1, -1] as const) {
      const grp = side > 0 ? s.tassetL : s.tassetR;
      const lower = new THREE.Mesh(sideTassetGeo, shadedMat);
      lower.rotation.y = side * Math.PI * 0.5;
      const upper = new THREE.Mesh(sideTassetUpperGeo, shadedMat);
      upper.position.set(side * 0.02, 0.04, 0);
      upper.rotation.y = side * Math.PI * 0.5;
      const shard = new THREE.Mesh(tassetShardGeo, shadedMat);
      shard.position.set(side * 0.14, -0.18, 0.06);
      shard.scale.x = side;
      shard.rotation.x = Math.PI * 0.82;
      grp.add(lower, upper, shard);
    }

    const frontLameGeo = trackGeo(buildCurvedPlateGeo(0.28, 0.28, 0.085, 0.034, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.48, flareOut: 0.06, notchBot: 0.10,
    }));
    const frontTabardGeo = trackGeo(buildClothSegmentGeo(0.25, 0.16, 0.72, CAPE_BASE, CAPE_TRIM, {
      tattered: true, pleatDepth: 0.026, hemGlow: true,
    }));
    s.tassetFront.add(new THREE.Mesh(frontLameGeo, shadedMat));
    const tabard = new THREE.Mesh(frontTabardGeo, cloakMat);
    tabard.position.set(0, -0.06, 0.06);
    s.tassetFront.add(tabard);

    // Sculpted waist/midriff (`skel.spine`)
    const midriffGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.27, rz: 0.21, frontCrest: 0.042 },
      { y: 0.10, rx: 0.25, rz: 0.20, frontCrest: 0.048, backCrest: 0.032 },
      { y: 0.25, rx: 0.30, rz: 0.23, zOff: 0.012, frontCrest: 0.055, backCrest: 0.042 },
      { y: 0.42, rx: 0.36, rz: 0.26, zOff: 0.018, frontCrest: 0.062, backCrest: 0.048 },
    ], 8, DEEP_ABYSS, GLACIAL_RIM, { metallicSpec: 0.26 }));
    const waistLameGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.15, 0.10, 0.030, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.74, flareOut: 0.04, notchBot: 0.07,
    }));
    s.spine.add(new THREE.Mesh(midriffGeo, shadedMat));
    for (let i = 0; i < 2; i++) {
      const lame = new THREE.Mesh(waistLameGeo, shadedMat);
      lame.position.set(0, 0.20 + i * 0.15, 0.19);
      lame.scale.set(0.90 + i * 0.12, 1, 1);
      s.spine.add(lame);
    }

    // Elegant V-tapered glacial cuirass with faceted ice-crystal rib plates (`skel.chest`)
    const cuirassGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.32, rz: 0.22, frontCrest: 0.040, backCrest: 0.032 },
      { y: 0.15, rx: 0.39, rz: 0.26, zOff: 0.012, frontCrest: 0.062, backCrest: 0.044, sideFlare: 0.07 },
      { y: 0.36, rx: 0.48, rz: 0.31, zOff: 0.026, frontCrest: 0.092, backCrest: 0.058, sideFlare: 0.12 },
      { y: 0.58, rx: 0.56, rz: 0.33, zOff: 0.032, frontCrest: 0.112, backCrest: 0.068, sideFlare: 0.15 },
      { y: 0.74, rx: 0.50, rz: 0.29, zOff: 0.010, frontCrest: 0.068, backCrest: 0.056 },
      { y: 0.86, rx: 0.30, rz: 0.21, frontCrest: 0.032 },
    ], 8, ABYSSAL_NAVY, GLACIAL_RIM, { metallicSpec: 0.30 }));
    s.chest.add(new THREE.Mesh(cuirassGeo, shadedMat));

    // Faceted frost-silver pectoral plates & crystalline ice rib-plates framing the frost-heart sternum gem
    const pecPlateGeo = trackGeo(buildCurvedPlateGeo(0.35, 0.46, 0.11, 0.040, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.56, flareOut: 0.14, notchBot: 0.09,
    }));
    const iceRibCrystalGeo = trackGeo(buildCurvedHornGeo(0.34, 0.042, 0.18, 0.04, -0.08, 6, 4, PALE_ICE, ICE_RIM));
    for (const side of [1, -1] as const) {
      const pec = new THREE.Mesh(pecPlateGeo, shadedMat);
      pec.position.set(side * 0.24, 0.74, 0.27);
      pec.rotation.y = side * 0.34;
      pec.rotation.z = -side * 0.15;
      s.chest.add(pec);

      // 3 tiered faceted ice-crystal rib plates wrapping each flank
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(iceRibCrystalGeo, shadedMat);
        rib.position.set(side * (0.33 + r * 0.055), 0.12 + r * 0.16, 0.16 - r * 0.02);
        rib.scale.set(side * (0.85 + r * 0.12), 0.88 + r * 0.10, 0.85 + r * 0.10);
        rib.rotation.z = -side * (0.56 - r * 0.06);
        s.chest.add(rib);
      }
    }

    // Glowing frost-heart sternum gem + crystalline frost halo filigree
    const heartGemGeo = trackGeo(new THREE.OctahedronGeometry(0.135, 0));
    const heartHaloGeo = trackGeo(new THREE.TorusGeometry(0.20, 0.024, 6, 6));
    const heartHaloOuterGeo = trackGeo(new THREE.TorusGeometry(0.27, 0.015, 5, 6));
    const sternumVeinGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.010, 0.44, 5));

    const heartGem = new THREE.Mesh(heartGemGeo, this.heartGemMat);
    heartGem.position.set(0, 0.52, 0.415);
    heartGem.scale.set(0.74, 1.62, 0.44);
    const heartHalo = new THREE.Mesh(heartHaloGeo, this.frostRuneMat);
    heartHalo.position.set(0, 0.52, 0.40);
    const heartHaloOuter = new THREE.Mesh(heartHaloOuterGeo, this.frostRuneMat);
    heartHaloOuter.position.set(0, 0.52, 0.39);
    heartHaloOuter.rotation.z = Math.PI / 6;
    const sternumVein = new THREE.Mesh(sternumVeinGeo, this.heartGemMat);
    sternumVein.position.set(0, 0.26, 0.365);
    s.chest.add(heartGem, heartHalo, heartHaloOuter, sternumVein);

    // High crystalline sovereign gorget collar with swept ice collar-fins
    const gorgetGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.76, rx: 0.36, rz: 0.25, frontCrest: 0.05 },
      { y: 0.86, rx: 0.31, rz: 0.24, frontCrest: 0.06, backCrest: 0.06 },
      { y: 0.98, rx: 0.38, rz: 0.28, frontCrest: 0.04, backCrest: 0.11 },
    ], 8, FROST_SILVER, SILVER_RIM, { metallicSpec: 0.36 }));
    s.chest.add(new THREE.Mesh(gorgetGeo, shadedMat));
    const collarFinGeo = trackGeo(buildCurvedHornGeo(0.36, 0.038, 0.18, 0.04, -0.18, 6, 4, PALE_ICE, ICE_RIM));
    for (const side of [1, -1] as const) {
      const cFin = new THREE.Mesh(collarFinGeo, shadedMat);
      cFin.position.set(side * 0.24, 0.84, -0.12);
      cFin.scale.x = side;
      s.chest.add(cFin);
    }

    // ---- 3. Layered Jagged Glacier-Shard Pauldrons (`pauldronL`, `pauldronR`) ----
    const pauldronShellGeo = trackGeo(buildCurvedPlateGeo(0.60, 0.50, 0.22, 0.052, ABYSSAL_NAVY, GLACIAL_RIM, {
      taperBot: 0.68, flareOut: 0.26, notchBot: 0.11,
    }));
    const pauldronSilverGeo = trackGeo(buildCurvedPlateGeo(0.66, 0.25, 0.20, 0.040, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.82, flareOut: 0.32, notchBot: 0.08,
    }));
    const pauldronRuneGeo = trackGeo(new THREE.TorusGeometry(0.135, 0.020, 5, 6));

    const populatePauldron = (grp: THREE.Group, side: -1 | 1): void => {
      const shell = new THREE.Mesh(pauldronShellGeo, shadedMat);
      shell.position.set(side * 0.02, 0.14, 0);
      shell.rotation.y = side * Math.PI * 0.5;
      shell.rotation.x = -0.14;
      shell.rotation.z = side * 0.28;
      grp.add(shell);

      const upperLame = new THREE.Mesh(pauldronSilverGeo, shadedMat);
      upperLame.position.set(side * 0.08, 0.26, -0.02);
      upperLame.rotation.y = side * Math.PI * 0.5;
      upperLame.rotation.x = -0.22;
      upperLame.rotation.z = side * 0.50;
      grp.add(upperLame);

      // 3 jagged crystalline glacier-shard spikes bursting upward/outward from each pauldron
      const shardTallGeo = trackGeo(buildCurvedHornGeo(0.68, 0.054, side * 0.42, 0.08, -0.26, 8, 5, PALE_ICE, ICE_RIM));
      const shardMidGeo = trackGeo(buildCurvedHornGeo(0.48, 0.042, side * 0.34, 0.02, -0.06, 7, 5, FROST_SILVER, SILVER_RIM));
      const shardFrontGeo = trackGeo(buildCurvedHornGeo(0.36, 0.036, side * 0.22, -0.02, 0.16, 6, 4, PALE_ICE, ICE_RIM));

      const shardA = new THREE.Mesh(shardTallGeo, shadedMat);
      shardA.position.set(side * 0.15, 0.16, -0.06);
      const shardB = new THREE.Mesh(shardMidGeo, shadedMat);
      shardB.position.set(side * 0.12, 0.14, 0.04);
      const shardC = new THREE.Mesh(shardFrontGeo, shadedMat);
      shardC.position.set(side * 0.08, 0.12, 0.12);
      grp.add(shardA, shardB, shardC);

      // Glowing hexagonal frost-rune ring nestled in the glacier pauldron crest
      const runeRing = new THREE.Mesh(pauldronRuneGeo, this.frostRuneMat);
      runeRing.position.set(side * 0.26, 0.30, -0.08);
      runeRing.rotation.set(Math.PI * 0.38, side * 0.46, 0);
      grp.add(runeRing);
    };
    populatePauldron(s.pauldronL, 1);
    populatePauldron(s.pauldronR, -1);

    // ---- 4. Regal Sculpted Helm, Angled Cheek-Guards, Icy-Cyan V-Visor & Soaring Antlered Crystal Crown ----
    const neckGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.02, rx: 0.14, rz: 0.14 },
      { y: 0.08, rx: 0.125, rz: 0.125 },
      { y: 0.18, rx: 0.135, rz: 0.135 },
    ], 6, DEEP_ABYSS, GLACIAL_RIM));
    s.neck.add(new THREE.Mesh(neckGeo, shadedMat));

    const helmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.02, rx: 0.115, rz: 0.175, zOff: 0.05, frontCrest: 0.095 },
      { y: 0.10, rx: 0.195, rz: 0.225, zOff: 0.03, frontCrest: 0.088, backCrest: 0.035 },
      { y: 0.24, rx: 0.235, rz: 0.255, zOff: 0.01, frontCrest: 0.068, backCrest: 0.085, sideFlare: 0.09 },
      { y: 0.38, rx: 0.215, rz: 0.255, zOff: -0.02, frontCrest: 0.065, backCrest: 0.135 },
      { y: 0.50, rx: 0.138, rz: 0.195, zOff: -0.05, frontCrest: 0.045, backCrest: 0.145 },
      { y: 0.60, rx: 0.055, rz: 0.105, zOff: -0.07, backCrest: 0.105 },
    ], 8, ABYSSAL_NAVY, GLACIAL_RIM, { metallicSpec: 0.32 }));

    const browTiaraGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.15, 0.14, 0.034, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.66, flareOut: 0.12, notchBot: 0.09,
    }));
    const cheekGuardGeo = trackGeo(buildCurvedPlateGeo(0.18, 0.28, 0.08, 0.028, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.44, flareOut: 0.10, notchBot: 0.07,
    }));
    const visorSlitGeo = trackGeo(buildCurvedVisorGeo(0.36, 0.052, 0.105, 0.056));
    const visorCoreGeo = trackGeo(buildCurvedVisorGeo(0.42, 0.022, 0.110, 0.056));
    const crownCenterSpireGeo = trackGeo(buildCurvedHornGeo(0.68, 0.048, 0, 0.04, -0.14, 8, 5, PALE_ICE, ICE_RIM));
    const crownGemGeo = trackGeo(new THREE.OctahedronGeometry(0.076, 0));

    s.head.add(new THREE.Mesh(helmGeo, shadedMat));

    const brow = new THREE.Mesh(browTiaraGeo, shadedMat);
    brow.position.set(0, 0.38, 0.17);
    const visorSlit = new THREE.Mesh(visorSlitGeo, this.visorMat);
    visorSlit.position.set(0, 0.24, 0.228);
    const visorCore = new THREE.Mesh(visorCoreGeo, this.visorMat);
    visorCore.position.set(0, 0.24, 0.238);

    // Soaring antlered glacial-crystal crown (primary antlers + forked secondary tines + angled cheek-guards)
    // Reaches ~4.10 blocks total standing height!
    for (const side of [1, -1] as const) {
      // Angled cheek-guard framing the icy V-visor
      const cheek = new THREE.Mesh(cheekGuardGeo, shadedMat);
      cheek.position.set(side * 0.19, 0.25, 0.13);
      cheek.rotation.y = side * 0.68;
      cheek.rotation.z = -side * 0.14;
      s.head.add(cheek);

      // Primary soaring glacial antler rising high and sweeping outward/back
      const mainAntlerGeo = trackGeo(buildCurvedHornGeo(0.82, 0.058, side * 0.48, 0.10, -0.34, 9, 5, PALE_ICE, ICE_RIM));
      const mainAntler = new THREE.Mesh(mainAntlerGeo, shadedMat);
      mainAntler.position.set(side * 0.16, 0.38, 0.04);
      s.head.add(mainAntler);

      // Forked upper crystal tine branching off the primary antler
      const upperTineGeo = trackGeo(buildCurvedHornGeo(0.46, 0.036, side * 0.28, 0.06, -0.12, 7, 4, FROST_SILVER, SILVER_RIM));
      const upperTine = new THREE.Mesh(upperTineGeo, shadedMat);
      upperTine.position.set(side * 0.30, 0.68, -0.06);
      s.head.add(upperTine);

      // Swept-back lower temple ice-crest
      const lowerCrestGeo = trackGeo(buildCurvedHornGeo(0.50, 0.038, side * 0.36, -0.02, -0.36, 7, 5, FROST_SILVER, SILVER_RIM));
      const lowerCrest = new THREE.Mesh(lowerCrestGeo, shadedMat);
      lowerCrest.position.set(side * 0.21, 0.26, 0.0);
      s.head.add(lowerCrest);
    }

    const crownSpire = new THREE.Mesh(crownCenterSpireGeo, shadedMat);
    crownSpire.position.set(0, 0.45, 0.11);
    const crownGem = new THREE.Mesh(crownGemGeo, this.visorMat);
    crownGem.position.set(0, 0.47, 0.22);
    crownGem.scale.set(0.76, 1.38, 0.68);
    s.head.add(brow, visorSlit, visorCore, crownSpire, crownGem);

    // ---- 5. 6 Floating Sculpted Ice-Crystal Wing-Blades + Counter-Rotating Frost-Snowflake Astrolabe (`backMount`) ----
    const wingBladeSpecs: ReadonlyArray<{
      side: -1 | 1;
      tier: number;
      len: number;
      wid: number;
      x: number;
      y: number;
      z: number;
      rotZ: number;
      rotY: number;
      rotX: number;
    }> = [
      // Left 3 floating crystal wing-swords (upper majestic, mid wide, lower angled)
      { side: 1, tier: 0, len: 1.62, wid: 0.24, x: 0.62, y: 0.46, z: -0.10, rotZ: -0.46, rotY: -0.22, rotX: -0.12 },
      { side: 1, tier: 1, len: 1.44, wid: 0.22, x: 0.92, y: 0.16, z: -0.18, rotZ: -0.84, rotY: -0.32, rotX: -0.08 },
      { side: 1, tier: 2, len: 1.22, wid: 0.19, x: 0.86, y: -0.18, z: -0.24, rotZ: -1.24, rotY: -0.38, rotX: -0.04 },
      // Right 3 floating crystal wing-swords (mirrored regal serrated wing-halo)
      { side: -1, tier: 0, len: 1.62, wid: 0.24, x: -0.62, y: 0.46, z: -0.10, rotZ: 0.46, rotY: 0.22, rotX: -0.12 },
      { side: -1, tier: 1, len: 1.44, wid: 0.22, x: -0.92, y: 0.16, z: -0.18, rotZ: 0.84, rotY: 0.32, rotX: -0.08 },
      { side: -1, tier: 2, len: 1.22, wid: 0.19, x: -0.86, y: -0.18, z: -0.24, rotZ: 1.24, rotY: 0.38, rotX: -0.04 },
    ];

    const swordGuardWingGeo = trackGeo(buildCurvedHornGeo(0.24, 0.032, 0.14, 0.04, 0, 5, 4, FROST_SILVER, SILVER_RIM));
    const swordGemGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 0));
    const swordPommelGeo = trackGeo(bakeSculptedGeo(new THREE.ConeGeometry(0.042, 0.24, 4), FROST_SILVER, SILVER_RIM));

    for (let i = 0; i < wingBladeSpecs.length; i++) {
      const sp = wingBladeSpecs[i];
      const bladeGrp = new THREE.Group();
      bladeGrp.name = `wingBlade_${i}`;
      bladeGrp.position.set(sp.x, sp.y, sp.z);
      bladeGrp.rotation.set(sp.rotX, sp.rotY, sp.rotZ);

      const coreGeo = trackGeo(buildGlacialSwordBladeGeo(sp.len, sp.wid, 0.064));
      const edgeRGeo = trackGeo(buildGlacialSwordEdgeGeo(sp.len, sp.wid, 1));
      const edgeLGeo = trackGeo(buildGlacialSwordEdgeGeo(sp.len, sp.wid, -1));

      const coreMesh = new THREE.Mesh(coreGeo, translucentIceMat);
      const edgeR = new THREE.Mesh(edgeRGeo, this.wingEdgeMat);
      const edgeL = new THREE.Mesh(edgeLGeo, this.wingEdgeMat);
      bladeGrp.add(coreMesh, edgeR, edgeL);

      // Sculpted frost-silver crossguard & glowing crystal hilt gem
      for (const gs of [1, -1] as const) {
        const gWing = new THREE.Mesh(swordGuardWingGeo, shadedMat);
        gWing.position.set(gs * 0.04, 0.02, 0);
        gWing.scale.x = gs;
        gWing.rotation.z = -gs * 1.15;
        bladeGrp.add(gWing);
      }
      const hiltGem = new THREE.Mesh(swordGemGeo, this.heartGemMat);
      hiltGem.position.set(0, 0.0, 0.02);
      hiltGem.scale.set(0.82, 1.35, 0.65);
      const pommel = new THREE.Mesh(swordPommelGeo, shadedMat);
      pommel.position.set(0, -0.16, 0);
      pommel.rotation.x = Math.PI;
      bladeGrp.add(hiltGem, pommel);

      s.backMount.add(bladeGrp);
      this.wingBlades.push({
        group: bladeGrp,
        side: sp.side,
        tier: sp.tier,
        baseX: sp.x,
        baseY: sp.y,
        baseZ: sp.z,
        baseRotZ: sp.rotZ,
        baseRotY: sp.rotY,
        baseRotX: sp.rotX,
      });
    }

    // Counter-rotating 6-fold frost-snowflake astrolabe ring (zero BoxGeometry!)
    this.astrolabeOuter.name = 'astrolabeOuter';
    this.astrolabeInner.name = 'astrolabeInner';
    this.astrolabeOuter.position.set(0, 0.22, -0.28);

    const astroArcGeo = trackGeo(new THREE.TorusGeometry(1.38, 0.040, 6, 12, (Math.PI * 2) / 6 - 0.14));
    const astroHexRingGeo = trackGeo(new THREE.TorusGeometry(1.14, 0.024, 5, 6));
    const astroSpokeGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.42, 4));
    const astroBranchGeo = trackGeo(new THREE.ConeGeometry(0.022, 0.22, 4));
    const astroDiamondGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
    const innerRingGeo = trackGeo(new THREE.TorusGeometry(0.86, 0.030, 6, 36));
    const innerHexGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.020, 5, 6));

    this.astrolabeOuter.add(new THREE.Mesh(astroHexRingGeo, this.astrolabeInnerMat));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const arc = new THREE.Mesh(astroArcGeo, this.astrolabeOuterMat);
      arc.rotation.z = a + 0.07;
      this.astrolabeOuter.add(arc);

      const node = new THREE.Mesh(astroDiamondGeo, i % 2 === 0 ? this.astrolabeInnerMat : this.astrolabeOuterMat);
      node.position.set(Math.cos(a) * 1.38, Math.sin(a) * 1.38, 0);
      node.rotation.z = a;
      node.scale.set(0.68, 1.48, 0.68);
      this.astrolabeOuter.add(node);

      // 6 radial snowflake crystal spokes + side chevrons
      const spoke = new THREE.Mesh(astroSpokeGeo, this.astrolabeOuterMat);
      spoke.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0);
      spoke.rotation.z = a - Math.PI * 0.5;
      this.astrolabeOuter.add(spoke);

      for (const bSide of [-1, 1] as const) {
        const branch = new THREE.Mesh(astroBranchGeo, this.astrolabeInnerMat);
        branch.position.set(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0);
        branch.rotation.z = a - Math.PI * 0.5 + bSide * 0.62;
        this.astrolabeOuter.add(branch);
      }
    }

    this.astrolabeInner.add(
      new THREE.Mesh(innerRingGeo, this.astrolabeInnerMat),
      new THREE.Mesh(innerHexGeo, this.astrolabeOuterMat),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const pip = new THREE.Mesh(astroDiamondGeo, this.astrolabeOuterMat);
      pip.scale.setScalar(0.62);
      pip.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0);
      pip.rotation.z = a;
      this.astrolabeInner.add(pip);
    }
    this.astrolabeOuter.add(this.astrolabeInner);
    s.backMount.add(this.astrolabeOuter);

    // ---- 6. 3-Segment Velocity-Whipped Frost-Veiled Royal Cape (`cape1 -> cape2 -> cape3`) ----
    const cape1Geo = trackGeo(buildClothSegmentGeo(0.96, 1.26, 0.82, CAPE_BASE, CAPE_TRIM, {
      tattered: false, pleatDepth: 0.052, hemGlow: false,
    }));
    const cape2Geo = trackGeo(buildClothSegmentGeo(1.26, 1.58, 0.82, CAPE_BASE, CAPE_TRIM, {
      tattered: false, pleatDepth: 0.068, hemGlow: false,
    }));
    const cape3Geo = trackGeo(buildClothSegmentGeo(1.58, 2.02, 0.94, CAPE_BASE, CAPE_TRIM, {
      tattered: true, pleatDepth: 0.082, hemGlow: true,
    }));
    s.cape1.add(new THREE.Mesh(cape1Geo, cloakMat));
    s.cape2.add(new THREE.Mesh(cape2Geo, cloakMat));
    s.cape3.add(new THREE.Mesh(cape3Geo, cloakMat));

    // ---- 7. Articulated Arms & Frosted Sovereign Gauntlets (`shoulder -> elbow -> wrist`) ----
    const upperArmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.56, rx: 0.100, rz: 0.108 },
      { y: -0.37, rx: 0.122, rz: 0.130, frontCrest: 0.024 },
      { y: -0.17, rx: 0.138, rz: 0.146, sideFlare: 0.08 },
      { y: 0.02, rx: 0.120, rz: 0.126 },
    ], 8, ABYSSAL_NAVY, GLACIAL_RIM, { metallicSpec: 0.28 }));

    const forearmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.54, rx: 0.090, rz: 0.098, frontCrest: 0.022 },
      { y: -0.35, rx: 0.118, rz: 0.128, frontCrest: 0.034, backCrest: 0.036 },
      { y: -0.15, rx: 0.136, rz: 0.146, frontCrest: 0.030, backCrest: 0.048, sideFlare: 0.11 },
      { y: 0.02, rx: 0.108, rz: 0.114 },
    ], 8, DEEP_ABYSS, GLACIAL_RIM, { metallicSpec: 0.30 }));

    const elbowCapGeo = trackGeo(buildCurvedPlateGeo(0.21, 0.22, 0.088, 0.032, FROST_SILVER, SILVER_RIM, {
      taperBot: 0.62, flareOut: 0.12, notchBot: 0.07,
    }));
    const elbowIceFinGeo = trackGeo(buildCurvedHornGeo(0.32, 0.036, 0, 0.03, -0.24, 6, 4, PALE_ICE, ICE_RIM));
    const gauntletVeinGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.010, 0.36, 5));
    const handGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.16, rx: 0.074, rz: 0.058 },
      { y: -0.07, rx: 0.092, rz: 0.078, frontCrest: 0.022 },
      { y: 0.02, rx: 0.084, rz: 0.074 },
    ], 6, FROST_SILVER, SILVER_RIM, { metallicSpec: 0.34 }));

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
      const eFin = new THREE.Mesh(elbowIceFinGeo, shadedMat);
      eFin.position.set(side * 0.06, -0.02, -0.12);
      eFin.rotation.x = -0.36;
      const vein = new THREE.Mesh(gauntletVeinGeo, this.frostRuneMat);
      vein.position.set(side * 0.12, -0.27, 0.02);
      elbow.add(eCap, eFin, vein);

      wrist.add(new THREE.Mesh(handGeo, shadedMat));
    };
    populateArm(s.shoulderL, s.elbowL, s.wristL, 1);
    populateArm(s.shoulderR, s.elbowR, s.wristR, -1);

    // Off-hand frosted talons & crystalline palm prism (`offhandMount`)
    const frostClawGeo = trackGeo(buildCurvedHornGeo(0.24, 0.022, 0, -0.02, 0.09, 5, 4, PALE_ICE, ICE_RIM));
    for (let i = -1; i <= 1; i++) {
      const claw = new THREE.Mesh(frostClawGeo, shadedMat);
      claw.position.set(i * 0.040, -0.14, 0.02);
      claw.rotation.x = Math.PI + 0.24;
      s.offhandMount.add(claw);
    }
    const palmCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.072, 0)), this.heartGemMat);
    palmCrystal.position.set(0, -0.16, 0.08);
    palmCrystal.scale.set(0.76, 1.35, 0.76);
    s.offhandMount.add(palmCrystal);

    // ---- 8. 5.4-Block Sculpted Glacial Halberd-Scythe (`weaponMount`) ----
    // Lower crystal butt-spike (-1.55..-1.00) + fluted frost-silver polearm (-1.00..+2.25)
    // + spinning snowflake guard (+2.25) + sweeping crescent scythe blade & apex spear (+2.25..+3.85) = 5.40 blocks!
    this.halberdGroup.name = 'glacialHalberdScythe';
    this.halberdGroup.position.set(0, -0.08, 0.06);

    const shaftGeo = trackGeo(buildLoftedArmorGeo([
      { y: -1.00, rx: 0.066, rz: 0.066 },
      { y: -0.18, rx: 0.058, rz: 0.058 },
      { y: 0.68, rx: 0.062, rz: 0.062 },
      { y: 1.56, rx: 0.070, rz: 0.070 },
      { y: 2.25, rx: 0.092, rz: 0.092, frontCrest: 0.024, backCrest: 0.024 },
    ], 8, FROST_SILVER, SILVER_RIM, { metallicSpec: 0.34 }));

    const shaftWrapGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.086, 0.020, 6, 12), ABYSSAL_NAVY, GLACIAL_RIM));
    const buttSpikeGeo = trackGeo(bakeSculptedGeo(new THREE.ConeGeometry(0.102, 0.55, 5), PALE_ICE, ICE_RIM));
    const collarGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.22, 0), FROST_SILVER, SILVER_RIM));
    const haftVeinGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.55, 5));

    // Apex glacial halberd spear tip (+2.25..+3.85)
    const apexSpearGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.00, rx: 0.11, rz: 0.13, frontCrest: 0.04, backCrest: 0.03 },
      { y: 0.42, rx: 0.085, rz: 0.11, frontCrest: 0.045, backCrest: 0.03 },
      { y: 1.05, rx: 0.048, rz: 0.068, frontCrest: 0.03 },
      { y: 1.60, rx: 0.006, rz: 0.010 },
    ], 6, PALE_ICE, ICE_RIM, { metallicSpec: 0.36 }));

    // Sweeping curved translucent-ice scythe-halberd crescent blade + blazing cyan-diamond razor edges
    const scytheBladeGeo = trackGeo(buildScytheCrescentGeo(1.52, 1.74, 0.52, 0.076));
    const scytheInnerEdgeGeo = trackGeo(buildScytheEdgeGeo(1.52, 1.74, 0.52, true));
    const scytheOuterEdgeGeo = trackGeo(buildScytheEdgeGeo(1.52, 1.74, 0.52, false));
    // Sculpted frost-silver reinforcing spine along the scythe root
    const scytheSpineGeo = trackGeo(buildCurvedHornGeo(1.18, 0.056, 0, -0.14, 1.12, 9, 5, ABYSSAL_NAVY, GLACIAL_RIM));
    // Wicked reverse war-pick spike (-Z) balancing the sweeping crescent scythe
    const reverseSpikeGeo = trackGeo(buildCurvedHornGeo(0.76, 0.056, 0, -0.18, -0.78, 8, 5, FROST_SILVER, SILVER_RIM));
    const reverseSpikeCrystalGeo = trackGeo(buildCurvedHornGeo(0.56, 0.038, 0, -0.12, -0.56, 7, 4, PALE_ICE, ICE_RIM));

    this.halberdGroup.add(new THREE.Mesh(shaftGeo, shadedMat));

    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(shaftWrapGeo, shadedMat);
      ring.position.set(0, -0.76 + i * 0.92, 0);
      ring.rotation.x = Math.PI * 0.5;
      this.halberdGroup.add(ring);
    }
    for (const side of [1, -1] as const) {
      const hVein = new THREE.Mesh(haftVeinGeo, this.frostRuneMat);
      hVein.position.set(0, 1.32, side * 0.068);
      this.halberdGroup.add(hVein);
    }

    const buttSpike = new THREE.Mesh(buttSpikeGeo, shadedMat);
    buttSpike.position.set(0, -1.275, 0);
    buttSpike.rotation.x = Math.PI;

    const collar = new THREE.Mesh(collarGeo, shadedMat);
    collar.position.set(0, 2.25, 0);
    collar.scale.set(0.88, 1.24, 0.96);

    const apexSpear = new THREE.Mesh(apexSpearGeo, shadedMat);
    apexSpear.position.set(0, 2.25, 0);

    const scytheBlade = new THREE.Mesh(scytheBladeGeo, translucentIceMat);
    scytheBlade.position.set(0, 2.26, 0.04);
    const scytheInnerEdge = new THREE.Mesh(scytheInnerEdgeGeo, this.scytheEdgeMat);
    scytheInnerEdge.position.set(0, 2.26, 0.04);
    const scytheOuterEdge = new THREE.Mesh(scytheOuterEdgeGeo, this.scytheEdgeMat);
    scytheOuterEdge.position.set(0, 2.26, 0.04);

    const scytheSpine = new THREE.Mesh(scytheSpineGeo, shadedMat);
    scytheSpine.position.set(0, 2.34, 0.02);

    const reverseSpike = new THREE.Mesh(reverseSpikeGeo, shadedMat);
    reverseSpike.position.set(0, 2.26, -0.04);
    const reverseCrystal = new THREE.Mesh(reverseSpikeCrystalGeo, shadedMat);
    reverseCrystal.position.set(0, 2.40, -0.02);

    // Spinning 6-spoke crystalline snowflake guard mounted around the collar
    this.snowflakeGuard.name = 'snowflakeGuard';
    this.snowflakeGuard.position.set(0, 2.25, 0);
    const guardRingGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.028, 6, 6));
    const guardSpokeGeo = trackGeo(new THREE.ConeGeometry(0.028, 0.34, 4));
    const guardGemGeo = trackGeo(new THREE.OctahedronGeometry(0.066, 0));
    const guardRing = new THREE.Mesh(guardRingGeo, this.guardGlowMat);
    guardRing.rotation.y = Math.PI * 0.5;
    this.snowflakeGuard.add(guardRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spk = new THREE.Mesh(guardSpokeGeo, this.guardGlowMat);
      spk.position.set(0, Math.sin(a) * 0.42, Math.cos(a) * 0.42);
      spk.rotation.x = Math.PI * 0.5 - a;
      this.snowflakeGuard.add(spk);

      const gPip = new THREE.Mesh(guardGemGeo, this.heartGemMat);
      gPip.position.set(0, Math.sin(a) * 0.42, Math.cos(a) * 0.42);
      this.snowflakeGuard.add(gPip);
    }

    // 4-point HDR frost-diamond glint flare at the snowflake guard collar
    const gH = new THREE.Mesh(trackGeo(buildFrostGlintGeo(2.8, 0.26)), this.glintMat);
    const gV = new THREE.Mesh(trackGeo(buildFrostGlintGeo(2.4, 0.22)), this.glintMat);
    gV.rotation.z = Math.PI * 0.5;
    this.frostGlint.add(gH, gV);
    this.frostGlint.position.set(0, 2.30, 0.20);
    this.frostGlint.scale.setScalar(0.001);
    this.frostGlint.visible = false;

    // World-space weapon trail markers spanning from the scythe-collar root to the sweeping crescent tip
    this.trailBase.position.set(0, 2.10, 0.12);
    this.trailTip.position.set(0, 3.68, 1.62);

    this.halberdGroup.add(
      buttSpike, collar, apexSpear,
      scytheBlade, scytheInnerEdge, scytheOuterEdge, scytheSpine,
      reverseSpike, reverseCrystal, this.snowflakeGuard, this.frostGlint,
      this.trailBase, this.trailTip,
    );
    s.weaponMount.add(this.halberdGroup);

    // ---- 7. Golden Vulnerability Fracture Halo (posture-broken / stagger-break indicator on chest) ----
    this.staggerFractureHalo.name = 'staggerFractureHalo';
    this.staggerFractureHalo.position.set(0, 0.98, 0.44);
    this.staggerFractureHalo.rotation.x = -1.04;
    this.staggerFractureHalo.visible = false;

    const fractureCoreRingGeo = trackGeo(new THREE.TorusGeometry(0.74, 0.056, 6, 18));
    const fractureRuneOuterGeo = trackGeo(new THREE.TorusGeometry(0.78, 0.020, 6, 24));
    const fractureRuneInnerGeo = trackGeo(new THREE.TorusGeometry(0.64, 0.015, 5, 18));
    const fractureShardGeo = trackGeo(new THREE.ConeGeometry(0.056, 0.26, 4));
    const fractureDarkShardGeo = trackGeo(new THREE.ConeGeometry(0.042, 0.20, 4));

    const fractureCoreRing = new THREE.Mesh(fractureCoreRingGeo, this.staggerCoreMat);
    const fractureRuneOuter = new THREE.Mesh(fractureRuneOuterGeo, this.staggerHaloMat);
    const fractureRuneInner = new THREE.Mesh(fractureRuneInnerGeo, this.staggerHaloMat);
    this.staggerRuneRing.add(fractureRuneOuter, fractureRuneInner);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const shard = new THREE.Mesh(fractureShardGeo, this.staggerHaloMat);
      shard.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, (i % 2 === 0 ? 0.03 : -0.03));
      shard.rotation.z = a - Math.PI * 0.5;
      this.staggerShardGroup.add(shard);

      if (i % 2 === 0) {
        const darkSpur = new THREE.Mesh(fractureDarkShardGeo, this.staggerCoreMat);
        const da = a + Math.PI / 8;
        darkSpur.position.set(Math.cos(da) * 0.72, Math.sin(da) * 0.72, 0.02);
        darkSpur.rotation.z = da - Math.PI * 0.5;
        this.staggerShardGroup.add(darkSpur);
      }
    }
    this.staggerFractureHalo.add(fractureCoreRing, this.staggerRuneRing, this.staggerShardGroup);
    s.chest.add(this.staggerFractureHalo);

    // Live world-space deep abyssal-navy core + razor crystalline-cyan HDR rim weapon trail ribbon (<= 1.8)
    this.trail = new WeaponTrailRibbon(scene, [0.02, 0.08, 0.22], [0.34, 1.46, 1.76], 26, 0.30);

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
    if (stagger !== undefined) {
      this._stagger = clamp(stagger, 0, 1);
    }
    this.syncedX = x;
    this.syncedY = y;
    this.syncedZ = z;
    this.syncedYaw = yaw;

    if (!active) {
      this.hide();
      return;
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
      this.staggerBlend = atkState === 6 ? 1 : this._stagger;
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

    const tx = follow && follow.x !== undefined ? follow.x : this.syncedX;
    const ty = follow && follow.y !== undefined ? follow.y : this.syncedY;
    const tz = follow && follow.z !== undefined ? follow.z : this.syncedZ;
    const tyaw = follow && follow.yaw !== undefined ? follow.yaw : this.syncedYaw;

    const followStagger = follow
      ? Math.max(
        follow.stagger ?? 0,
        follow.stun ?? 0,
        follow.staggered || follow.postureBroken ? 1 : 0,
      )
      : 0;
    const rawStagger = clamp(
      Math.max(this._stagger, followStagger, this._atkState === 6 ? 1 : 0),
      0,
      1,
    );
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
    const speedK = clamp(this.moveSpeed / 5.2, 0, 1);
    // Graceful skating/gliding cadence when moving
    this.stridePhase += step * (2.6 + speedK * 6.4);

    this.group.visible = true;
    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.y = this.curYaw;

    // Smooth Phase-2 Frost Sovereign Ascension blend
    const p2Target = this._phase >= 2 ? 1 : 0;
    this.phase2Blend = lerp(this.phase2Blend, p2Target, step > 0 ? 1 - Math.exp(-5 * step) : 1);
    const p2 = this.phase2Blend;
    const lowHpRage = clamp(1 - this._hp / this._maxHp, 0, 1);

    const p = this.pose;
    const breath = Math.sin(time * 2.4);
    const glide = Math.sin(this.stridePhase);
    const glideCos = Math.cos(this.stridePhase);

    // ---- Default Pose (`atkState = 0`): Regal Crouched Ice-Dancer Combat Poise & Fluid Skating Glide ----
    p.directRigRy = false;
    p.rigY = 0.04 + Math.abs(glide) * speedK * 0.08 + p2 * 0.16 + breath * 0.024;
    p.rigRx = 0.03 + speedK * 0.14;
    p.rigRy = 0;
    p.rigRz = -glide * speedK * 0.08; // subtle ice-skater banking lean when gliding

    p.pelvisDrop = -0.08 - speedK * 0.05 + breath * 0.015;
    p.pelvisRx = 0.07 + speedK * 0.09;
    p.pelvisRy = -0.22 + glide * speedK * 0.20;
    p.pelvisRz = 0.04 - glide * speedK * 0.05;

    p.spineRx = 0.09 + speedK * 0.07 + breath * 0.02;
    p.spineRy = -0.14 - glide * speedK * 0.12;
    p.spineRz = -0.03;

    p.chestRx = 0.07 + speedK * 0.05 - breath * 0.025;
    p.chestRy = -0.22 - glide * speedK * 0.14;
    p.chestRz = 0.03;

    p.headRx = -0.14 - speedK * 0.09 + breath * 0.028;
    p.headRy = 0.40;
    p.headRz = -0.04;

    // Weapon hand: halberd-scythe held diagonally & gracefully across front with visibly bent elbow
    p.shRRx = -0.24 + glide * speedK * 0.20 + breath * 0.04;
    p.shRRy = -0.22;
    p.shRRz = -0.32 - speedK * 0.10;
    p.elRRx = -0.86 - breath * 0.04 - speedK * 0.10;
    p.elRRz = 0.16;
    p.wrRRx = 0.10;
    p.wrRRy = -0.16;
    p.wrRRz = 0.12;
    p.weaponRx = 2.02 + breath * 0.03;
    p.weaponRy = 0.16;
    p.weaponRz = 0.34;

    // Off-hand: poised gracefully across chest / counter-balancing ice-dancer stance with bent elbow
    p.shLRx = -0.46 - glide * speedK * 0.28 - breath * 0.05;
    p.shLRy = 0.36;
    p.shLRz = 0.38 + speedK * 0.16;
    p.elLRx = -0.92 + glide * speedK * 0.18;
    p.elLRz = -0.24;
    p.wrLRx = -0.16;
    p.wrLRy = -0.20;
    p.wrLRz = 0.18;

    // Staggered crouched ice-dancer footing -> fluid sweeping skating/gliding stride when moving
    const glideHipL = -0.32 + glide * 0.62;
    const glideKneeL = 0.42 + Math.max(0, -glideCos) * 0.56 + Math.max(0, glide) * 0.18;
    const glideHipR = 0.18 - glide * 0.62;
    const glideKneeR = 0.34 + Math.max(0, glideCos) * 0.56 + Math.max(0, -glide) * 0.18;

    p.hipLRx = lerp(-0.34, glideHipL, speedK);
    p.hipLRy = 0.20 * (1 - speedK * 0.5);
    p.hipLRz = 0.14 + Math.max(0, glide) * speedK * 0.10;
    p.kneeLRx = lerp(0.46, glideKneeL, speedK);
    p.ankleLRx = lerp(-0.14, -0.06 + Math.max(0, -glide) * 0.32, speedK);

    p.hipRRx = lerp(0.18, glideHipR, speedK);
    p.hipRRy = -0.22 * (1 - speedK * 0.5);
    p.hipRRz = -0.12 - Math.max(0, -glide) * speedK * 0.10;
    p.kneeRRx = lerp(0.36, glideKneeR, speedK);
    p.ankleRRx = lerp(-0.22, -0.06 + Math.max(0, glide) * 0.32, speedK);

    p.capeLift = 0.28 + speedK * 0.56 + p2 * 0.18;
    p.capeWaveAmp = 0.09 + speedK * 0.10 + p2 * 0.05;

    let stiffness = 18;
    let energyBoost = 1.0 + p2 * 0.32 + lowHpRage * 0.14;
    let astrolabeSpeed = 1.2 + p2 * 1.6;
    let astrolabeScale = 1.0 + p2 * 0.22 + Math.sin(time * (2.6 + p2 * 2.2)) * (0.04 + p2 * 0.05);
    let guardSpinSpeed = 2.6 + p2 * 3.4;
    let wingFan = 0.08 + p2 * 0.34 + speedK * 0.14 + breath * 0.04;
    let wingAimPitch = 0; // forward aim pitch for Hail-Spears volley
    let wingSpreadScale = 1.0 + p2 * 0.16;
    let showGlint = false;
    let glintScale = 1.0;
    let emitTrail = false;

    switch (this._atkState) {
      case 1: {
        // 1 = Glacial Thrust Dash: sprinter coil -> explosive forward lance-thrust lunge (`strikeSnapCurve`) + live trail!
        const dur = 0.88;
        const c = strikeSnapCurve(clamp(this.atkTimer / dur, 0, 1), 0.38, 0.72, 0.14);
        const w = c.windup;
        const sSnap = c.strike;
        stiffness = c.isSwinging ? 28 : 20;

        p.rigY = lerp(0.02, 0.26 + p2 * 0.12, clamp(sSnap, 0, 1));
        p.rigRx = lerp(0.16 * w, 0.42, clamp(sSnap, 0, 1));
        p.pelvisDrop = lerp(-0.25 * w, -0.10, clamp(sSnap, 0, 1));
        p.pelvisRx = lerp(0.24 * w, 0.28, clamp(sSnap, 0, 1));
        p.pelvisRy = lerp(-0.58 * w, 0.38, clamp(sSnap, 0, 1));
        p.spineRx = lerp(0.22 * w, 0.18, clamp(sSnap, 0, 1));
        p.spineRy = lerp(-0.36 * w, 0.24, clamp(sSnap, 0, 1));
        p.chestRx = lerp(0.18 * w, 0.16, clamp(sSnap, 0, 1));
        p.chestRy = lerp(-0.50 * w, 0.36, clamp(sSnap, 0, 1));
        p.headRx = lerp(-0.30 * w, -0.40, clamp(sSnap, 0, 1));
        p.headRy = lerp(0.84 * w, -0.50, clamp(sSnap, 0, 1));

        // Draw halberd-scythe low beside right hip -> snap straight forward into piercing glacial lance thrust
        p.shRRx = lerp(0.66 * w, -1.42, sSnap);
        p.shRRy = lerp(-0.28 * w, 0.14, clamp(sSnap, 0, 1));
        p.shRRz = lerp(-0.46 * w, -0.10, clamp(sSnap, 0, 1));
        p.elRRx = lerp(-1.16 * w, -0.18, clamp(sSnap, 0, 1));
        p.weaponRx = lerp(1.90, 3.06, clamp(sSnap, 0, 1));
        p.weaponRz = lerp(0.20, 0.0, clamp(sSnap, 0, 1));

        // Off-hand counter-balances forward in coil, sweeps back during explosive thrust
        p.shLRx = lerp(-0.70 * w, 0.94, clamp(sSnap, 0, 1));
        p.shLRz = lerp(0.42, 0.70, clamp(sSnap, 0, 1));
        p.elLRx = lerp(-1.10, -0.44, clamp(sSnap, 0, 1));

        // Sprinter coil legs -> driving forward lunge
        p.hipLRx = lerp(-0.70 * w, -0.60, clamp(sSnap, 0, 1));
        p.kneeLRx = lerp(0.86 * w + 0.36 * (1 - w), 0.76, clamp(sSnap, 0, 1));
        p.ankleLRx = lerp(-0.18, -0.12, clamp(sSnap, 0, 1));
        p.hipRRx = lerp(0.32 * w, 0.80, clamp(sSnap, 0, 1));
        p.kneeRRx = lerp(0.86 * w + 0.30 * (1 - w), 0.24, clamp(sSnap, 0, 1));
        p.ankleRRx = lerp(-0.22, 0.42, clamp(sSnap, 0, 1));

        p.capeLift = lerp(0.48, 1.26, clamp(sSnap, 0, 1));
        p.capeWaveAmp = 0.18;
        wingFan = lerp(0.24, 0.64, clamp(sSnap, 0, 1));
        wingAimPitch = lerp(-0.20, -0.52, clamp(sSnap, 0, 1));
        energyBoost = 1.54 + w * 0.26 + c.impactPulse * 0.38;
        astrolabeSpeed = 3.4 + p2 * 2.2;
        guardSpinSpeed = 7.2 + p2 * 3.5;
        showGlint = w > 0.30 && sSnap < 0.88;
        glintScale = 0.92 + w * 0.56 + c.impactPulse * 0.42;
        emitTrail = c.isSwinging || (this.atkTimer >= 0.30 && this.atkTimer <= 0.84);
        break;
      }
      case 2: {
        // 2 = Permafrost Crescent Sweep: coiled torso windup -> violent 360-deg spinning glacial scythe-cleave + circular trail!
        const c = strikeSnapCurve(clamp(this.atkTimer / 0.70, 0, 1), 0.15, 0.84, 0.12);
        const w = c.windup;
        const sSnap = c.strike;
        const spinRate = this.atkTimer < 0.09 ? -3.0 : (16.8 + p2 * 4.4);
        this.spinAngle += step * spinRate;
        stiffness = 28;

        p.directRigRy = true;
        p.rigY = lerp(0.10, 0.36 + p2 * 0.14, clamp(sSnap, 0, 1));
        p.rigRx = 0.16;
        p.rigRy = this.spinAngle;
        p.rigRz = lerp(-0.14 * w, 0.22, clamp(sSnap, 0, 1));

        p.pelvisDrop = -0.14;
        p.pelvisRx = 0.16;
        p.pelvisRy = lerp(-0.56 * w, 0.48, clamp(sSnap, 0, 1));
        p.spineRx = 0.14;
        p.spineRy = lerp(-0.40 * w, 0.36, clamp(sSnap, 0, 1));
        p.chestRx = 0.16;
        p.chestRy = lerp(-0.56 * w, 0.54, clamp(sSnap, 0, 1));
        p.headRx = -0.16;
        p.headRy = -0.26;

        // Wide extended horizontal crescent scythe sweep carving a 360-deg permafrost arc
        p.shRRx = lerp(-0.40, -1.14, clamp(sSnap, 0, 1));
        p.shRRy = lerp(-0.46, 0.38, clamp(sSnap, 0, 1));
        p.shRRz = lerp(-0.74, -1.34, clamp(sSnap, 0, 1));
        p.elRRx = lerp(-0.96, -0.32, clamp(sSnap, 0, 1));
        p.weaponRx = lerp(1.94, 2.58, clamp(sSnap, 0, 1));
        p.weaponRz = -0.48;

        p.shLRx = -0.82;
        p.shLRz = 1.14;
        p.elLRx = -0.58;

        // Driving ice-cyclone legs with clearly bent knees
        p.hipLRx = -0.46;
        p.kneeLRx = 0.70;
        p.ankleLRx = -0.10;
        p.hipRRx = 0.28;
        p.kneeRRx = 0.58;
        p.ankleRRx = 0.18;

        p.capeLift = 1.20;
        p.capeWaveAmp = 0.24;
        wingFan = 0.74;
        wingSpreadScale = 1.18 + p2 * 0.14;
        energyBoost = 1.66 + p2 * 0.32;
        astrolabeSpeed = 4.8 + p2 * 2.4;
        guardSpinSpeed = 9.5 + p2 * 4.0;
        showGlint = this.atkTimer < 0.26;
        glintScale = 1.05 + w * 0.45;
        emitTrail = this.atkTimer >= 0.08;
        break;
      }
      case 3: {
        // 3 = Absolute Zero Hail-Spears: graceful aerial leap arching back + fanning all 6 dorsal ice-blades outward while thrusting scythe skyward!
        const riseU = smoothstep(0, 1, clamp(this.atkTimer / 0.30, 0, 1));
        const descC = strikeSnapCurve(clamp((this.atkTimer - 0.72) / 0.44, 0, 1), 0.24, 0.72, 0.12);
        const descending = this.atkTimer >= 0.72;
        const pulse = 0.5 + 0.5 * Math.sin(time * 18);
        stiffness = descending ? 24 : 20;

        const apexY = lerp(0.46, 1.24, riseU) + p2 * 0.16;
        p.rigY = descending ? lerp(apexY, 0.08, clamp(descC.strike, 0, 1)) : apexY;
        p.rigRx = descending ? lerp(-0.18, 0.24, clamp(descC.strike, 0, 1)) : lerp(0.0, -0.18, riseU);

        p.pelvisDrop = descending ? lerp(-0.04, -0.22, clamp(descC.strike, 0, 1)) : -0.04;
        p.pelvisRx = descending ? lerp(-0.14, 0.20, clamp(descC.strike, 0, 1)) : -0.14 * riseU;
        p.pelvisRy = descending ? lerp(-0.24, 0.28, clamp(descC.strike, 0, 1)) : -0.24 * riseU;
        // Graceful aerial back-arch
        p.spineRx = descending ? lerp(-0.20, 0.18, clamp(descC.strike, 0, 1)) : -0.20 * riseU;
        p.chestRx = descending ? lerp(-0.26, 0.20, clamp(descC.strike, 0, 1)) : -0.26 * riseU;
        p.chestRy = descending ? lerp(-0.40, 0.34, clamp(descC.strike, 0, 1)) : -0.40 * riseU;
        p.headRx = descending ? lerp(-0.22, -0.18, clamp(descC.strike, 0, 1)) : -0.26 * riseU;
        p.headRy = descending ? lerp(0.42, -0.28, clamp(descC.strike, 0, 1)) : 0.42 * riseU;

        // Thrust glacial halberd-scythe skyward to summon hail-spears -> sweeping descent flourish
        p.shRRx = descending ? lerp(-2.64, -1.04, descC.strike) : lerp(-0.62, -2.64, riseU);
        p.shRRy = -0.18;
        p.shRRz = descending ? lerp(-0.34, -0.20, clamp(descC.strike, 0, 1)) : -0.34;
        p.elRRx = descending ? lerp(-0.56, -0.28, clamp(descC.strike, 0, 1)) : lerp(-0.82, -0.56, riseU);
        p.weaponRx = descending ? lerp(3.14, 3.42, clamp(descC.strike, 0, 1)) : lerp(2.10, 3.14, riseU);
        p.weaponRz = 0.08;

        // Off-hand opens gracefully outward commanding the floating ice-blades
        p.shLRx = descending ? lerp(-1.82, -0.46, clamp(descC.strike, 0, 1)) : lerp(-0.46, -1.82, riseU);
        p.shLRz = lerp(0.42, 0.94, riseU);
        p.elLRx = -0.58;

        // Balletic mid-air tucked predator legs -> cushioned landing crouch
        p.hipLRx = descending ? lerp(-0.86, -0.62, clamp(descC.strike, 0, 1)) : lerp(-0.34, -0.86, riseU);
        p.kneeLRx = descending ? lerp(1.28, 0.90, clamp(descC.strike, 0, 1)) : lerp(0.46, 1.28, riseU);
        p.ankleLRx = descending ? lerp(0.40, -0.16, clamp(descC.strike, 0, 1)) : 0.40 * riseU;

        p.hipRRx = descending ? lerp(0.28, -0.38, clamp(descC.strike, 0, 1)) : lerp(0.18, 0.28, riseU);
        p.kneeRRx = descending ? lerp(0.56, 0.80, clamp(descC.strike, 0, 1)) : lerp(0.36, 0.56, riseU);
        p.ankleRRx = descending ? lerp(0.36, -0.14, clamp(descC.strike, 0, 1)) : 0.36 * riseU;

        p.capeLift = 0.84 + riseU * 0.42;
        p.capeWaveAmp = 0.20;
        // Fan all 6 dorsal ice-blades wide outward & pitch them skyward/forward to rain glacier spears!
        wingFan = 0.92 * riseU + 0.16;
        wingAimPitch = 0.44 * riseU;
        wingSpreadScale = 1.24 + riseU * 0.18;
        energyBoost = 1.62 + riseU * 0.44;
        astrolabeSpeed = 3.6 + riseU * 2.8;
        astrolabeScale = 1.24 + riseU * 0.20;
        guardSpinSpeed = 8.4 + riseU * 4.2;
        showGlint = !descending || descC.strike < 0.65;
        glintScale = 0.96 + riseU * 0.68 + pulse * 0.22;
        emitTrail = (this.atkTimer >= 0.14 && this.atkTimer <= 0.42) || (descending && descC.isSwinging);
        break;
      }
      case 4: {
        // 4 = Cinematic 3-Phase Phase-2 Frost Awakening Roar:
        // Phase A (0.00..0.24s): Anticipation Crouch ->
        // Phase B (0.24..1.35s): Explosive Chest-Flared Skyward Roar with Overshoot (`easeOutBack`) ->
        // Phase C (>1.35s): Weighted Drop into Phase-2 Combat Hover Stance (zero T-pose!)
        if (this.atkTimer < 0.24) {
          const crouchU = easeInOutCubic(clamp(this.atkTimer / 0.24, 0, 1));
          stiffness = 26;

          p.rigY = 0;
          p.rigRx = lerp(0.06, 0.22, crouchU);
          p.rigRz = -0.04 * crouchU;

          p.pelvisDrop = lerp(-0.14, -0.54, crouchU);
          p.pelvisRx = lerp(0.10, 0.24, crouchU);
          p.pelvisRy = lerp(-0.14, -0.22, crouchU);
          p.spineRx = lerp(0.12, 0.28, crouchU);
          p.spineRy = -0.10;
          p.chestRx = lerp(0.12, 0.36, crouchU);
          p.chestRy = -0.16;
          p.headRx = lerp(0.04, 0.22, crouchU);
          p.headRy = 0.12;

          // Arms pulled tight inward coiling glacial power
          p.shRRx = lerp(-0.32, -0.58, crouchU);
          p.shRRy = -0.34;
          p.shRRz = lerp(-0.34, -0.14, crouchU);
          p.elRRx = lerp(-0.88, -1.24, crouchU);
          p.weaponRx = 1.88;
          p.weaponRz = 0.42;

          p.shLRx = lerp(-0.48, -0.76, crouchU);
          p.shLRy = 0.46;
          p.shLRz = lerp(0.36, 0.14, crouchU);
          p.elLRx = lerp(-0.92, -1.28, crouchU);
          p.elLRz = -0.28;

          // Deeply coiled crouch knees
          p.hipLRx = lerp(-0.48, -0.82, crouchU);
          p.hipLRz = 0.16;
          p.kneeLRx = lerp(0.56, 1.14, crouchU);
          p.ankleLRx = -0.26;
          p.hipRRx = lerp(-0.32, -0.74, crouchU);
          p.hipRRz = -0.14;
          p.kneeRRx = lerp(0.48, 1.10, crouchU);
          p.ankleRRx = -0.24;

          p.capeLift = 0.18;
          p.capeWaveAmp = 0.10;
          wingFan = lerp(0.08, -0.20, crouchU);
          wingSpreadScale = lerp(1.0, 0.90, crouchU);
          energyBoost = 1.45 + crouchU * 0.42;
          astrolabeSpeed = 3.2 + crouchU * 2.4;
          astrolabeScale = 0.92 + crouchU * 0.14;
          guardSpinSpeed = 6.2;
          showGlint = true;
          glintScale = 0.72 + crouchU * 0.48;
          emitTrail = false;
        } else if (this.atkTimer <= 1.35) {
          const roarU = clamp((this.atkTimer - 0.24) / 0.34, 0, 1);
          const surge = easeOutBack(roarU, 1.9);
          const roarTremor = Math.sin(time * 42) * 0.032 + Math.sin(time * 63) * 0.018;
          stiffness = roarU < 0.9 ? 28 : 22;

          p.rigY = Math.max(0.2, surge * 1.56) + Math.sin(time * 3.4) * 0.08;
          p.rigRx = lerp(0.22, -0.14, clamp(surge, 0, 1.15));
          p.rigRz = -0.05;

          p.pelvisDrop = lerp(-0.54, 0, clamp(surge, 0, 1));
          p.pelvisRx = lerp(0.24, -0.16, clamp(surge, 0, 1.12));
          p.pelvisRy = 0.18;
          p.spineRx = lerp(0.28, -0.26, clamp(surge, 0, 1.12)) + roarTremor * 0.6;
          p.spineRy = -0.16;
          p.chestRx = lerp(0.36, -0.40, clamp(surge, 0, 1.14)) + roarTremor;
          p.chestRy = -0.24;
          p.headRx = lerp(0.22, -0.54, clamp(surge, 0, 1.15)) + roarTremor * 1.35;
          p.headRy = 0.16 + roarTremor * 0.5;

          // Arms flung wide/skyward with bent athletic elbows (zero T-pose!)
          p.shRRx = lerp(-0.58, -2.54, clamp(surge, 0, 1.12));
          p.shRRy = -0.20;
          p.shRRz = lerp(-0.14, -0.54, clamp(surge, 0, 1.10));
          p.elRRx = lerp(-1.24, -0.64, clamp(surge, 0, 1));
          p.weaponRx = lerp(1.88, 3.04, clamp(surge, 0, 1));
          p.weaponRz = -0.24;

          p.shLRx = lerp(-0.76, -2.06, clamp(surge, 0, 1.12)) + Math.sin(time * 4.0) * 0.06;
          p.shLRy = 0.30;
          p.shLRz = lerp(0.14, 0.72, clamp(surge, 0, 1.10));
          p.elLRx = lerp(-1.28, -0.62, clamp(surge, 0, 1));
          p.elLRz = -0.22;

          // Iconic asymmetric hovering roar legs: left knee tucked sharply high, right leg extended gracefully
          p.hipLRx = lerp(-0.82, -0.96, clamp(surge, 0, 1.06));
          p.hipLRz = 0.16;
          p.kneeLRx = lerp(1.14, 1.42, clamp(surge, 0, 1.04));
          p.ankleLRx = 0.48;

          p.hipRRx = lerp(-0.74, 0.28, clamp(surge, 0, 1.08));
          p.hipRRz = -0.10;
          p.kneeRRx = lerp(1.10, 0.28, clamp(surge, 0, 1));
          p.ankleRRx = 0.42;

          p.capeLift = lerp(0.18, 1.24, clamp(surge, 0, 1)) + Math.sin(time * 9.0) * 0.16;
          p.capeWaveAmp = 0.24;
          // Grand sovereign crystal wing-halo fanned wide!
          wingFan = lerp(-0.20, 1.15, clamp(surge, 0, 1.08)) + Math.sin(time * 6.0) * 0.06;
          wingSpreadScale = lerp(0.90, 1.36, clamp(surge, 0, 1.08)) + Math.sin(time * 6.0) * 0.05;
          energyBoost = 1.98 + roarU * 0.16;
          astrolabeSpeed = 5.8;
          astrolabeScale = 1.48 + Math.sin(time * 7.2) * 0.10;
          guardSpinSpeed = 11.2;
          showGlint = true;
          glintScale = 1.42 + Math.sin(time * 15) * 0.22;
          emitTrail = false;
        } else {
          const settleU = easeInOutCubic(smoothstep(1.35, 1.90, this.atkTimer));
          const surgeSnap = strikeSnapCurve(clamp((this.atkTimer - 1.75) / 0.68, 0, 1), 0.38, 0.78, 0.14);
          const surgeActive = this.atkTimer >= 1.75 && this.atkTimer <= 2.75;
          stiffness = 20;

          p.rigY = lerp(1.58, 0.44, settleU) + Math.sin(time * 3.0) * 0.07 + (surgeActive ? surgeSnap.strike * 0.16 : 0);
          p.rigRx = lerp(-0.14, 0.06, settleU);
          p.rigRz = -0.04;

          p.pelvisDrop = lerp(0, -0.14, settleU);
          p.pelvisRx = lerp(-0.16, 0.08, settleU);
          p.pelvisRy = lerp(0.18, -0.20, settleU);
          p.spineRx = lerp(-0.26, 0.08, settleU);
          p.spineRy = -0.16;
          p.chestRx = lerp(-0.40, 0.06, settleU) - (surgeActive ? surgeSnap.strike * 0.08 : 0);
          p.chestRy = lerp(-0.24, -0.24, settleU) + (surgeActive ? surgeSnap.strike * 0.34 : 0);
          p.headRx = lerp(-0.54, -0.16, settleU);
          p.headRy = lerp(0.16, 0.34, settleU);

          p.shRRx = lerp(-2.54, -0.62, settleU) - (surgeActive ? surgeSnap.strike * 0.38 : 0);
          p.shRRy = -0.20;
          p.shRRz = lerp(-0.54, -0.38, settleU);
          p.elRRx = lerp(-0.64, -0.78, settleU);
          p.weaponRx = lerp(3.04, 2.24, settleU);
          p.weaponRz = lerp(-0.24, 0.24, settleU);

          p.shLRx = lerp(-2.06, -0.72, settleU) + Math.sin(time * 3.4) * 0.06;
          p.shLRy = 0.32;
          p.shLRz = lerp(0.72, 0.48, settleU);
          p.elLRx = lerp(-0.62, -0.82, settleU);
          p.elLRz = -0.22;

          p.hipLRx = lerp(-0.96, -0.48, settleU);
          p.hipLRz = 0.15;
          p.kneeLRx = lerp(1.42, 0.68, settleU);
          p.ankleLRx = lerp(0.48, 0.08, settleU);

          p.hipRRx = lerp(0.28, 0.18, settleU);
          p.hipRRz = -0.11;
          p.kneeRRx = lerp(0.28, 0.44, settleU);
          p.ankleRRx = lerp(0.42, 0.06, settleU);

          p.capeLift = lerp(1.20, 0.62, settleU) + Math.sin(time * 7.2) * 0.10;
          p.capeWaveAmp = 0.16;
          wingFan = lerp(1.15, 0.62, settleU) + Math.sin(time * 5.0) * 0.05;
          wingSpreadScale = lerp(1.36, 1.18, settleU);
          energyBoost = lerp(1.96, 1.56, settleU);
          astrolabeSpeed = lerp(5.8, 3.6, settleU);
          astrolabeScale = lerp(1.46, 1.26, settleU);
          guardSpinSpeed = lerp(11.0, 6.8, settleU);
          showGlint = settleU < 0.65 || surgeActive;
          glintScale = lerp(1.32, 0.96, settleU);
          emitTrail = surgeActive && surgeSnap.isSwinging;
        }
        break;
      }
      case 5: {
        // 5 = Glacial Crown Cataclysm: channeling frost nova coil -> sweeping double-arc scythe slash with blazing trail!
        const surge = 0.5 + 0.5 * Math.sin(time * 12);
        const slash1Active = this.atkTimer >= 0.32 && this.atkTimer < 0.78;
        const slash2Active = this.atkTimer >= 0.78;
        const arc1 = strikeSnapCurve(clamp((this.atkTimer - 0.32) / 0.46, 0, 1), 0.22, 0.74, 0.14);
        const arc2 = strikeSnapCurve(clamp((this.atkTimer - 0.78) / 0.48, 0, 1), 0.20, 0.74, 0.15);
        stiffness = (slash1Active && arc1.isSwinging) || (slash2Active && arc2.isSwinging) ? 28 : 20;

        p.rigY = 0.96 + Math.sin(time * 4.0) * 0.10 + p2 * 0.16;
        p.rigRx = slash2Active
          ? lerp(0.18, 0.26, clamp(arc2.strike, 0, 1))
          : slash1Active
            ? lerp(-0.12, 0.20, clamp(arc1.strike, 0, 1))
            : -0.12;

        p.pelvisDrop = 0;
        p.pelvisRx = -0.06;
        p.pelvisRy = slash2Active
          ? lerp(0.44, -0.48, clamp(arc2.strike, 0, 1))
          : slash1Active
            ? lerp(-0.46, 0.44, clamp(arc1.strike, 0, 1))
            : -0.34;
        p.spineRx = slash1Active || slash2Active ? 0.16 : -0.14;
        p.chestRx = slash1Active || slash2Active ? 0.20 : -0.18;
        p.chestRy = slash2Active
          ? lerp(0.56, -0.58, clamp(arc2.strike, 0, 1))
          : slash1Active
            ? lerp(-0.56, 0.56, clamp(arc1.strike, 0, 1))
            : -0.42;
        p.headRx = -0.20;
        p.headRy = slash2Active
          ? lerp(-0.42, 0.44, clamp(arc2.strike, 0, 1))
          : slash1Active
            ? lerp(0.54, -0.42, clamp(arc1.strike, 0, 1))
            : 0.40;

        // Frost nova coil -> Arc 1 right-to-left crescent slash -> Arc 2 explosive reverse cross-cleave!
        if (!slash1Active && !slash2Active) {
          p.shRRx = -1.56;
          p.shRRy = -0.36;
          p.shRRz = -1.02;
          p.elRRx = -0.84;
          p.weaponRx = 2.52;
          p.weaponRz = -0.32;
        } else if (slash1Active) {
          p.shRRx = lerp(-1.56, -0.74, arc1.strike);
          p.shRRy = lerp(-0.38, 0.46, clamp(arc1.strike, 0, 1));
          p.shRRz = lerp(-1.04, -0.36, clamp(arc1.strike, 0, 1));
          p.elRRx = lerp(-0.84, -0.28, clamp(arc1.strike, 0, 1));
          p.weaponRx = lerp(2.52, 3.08, clamp(arc1.strike, 0, 1));
          p.weaponRz = lerp(-0.32, 0.42, clamp(arc1.strike, 0, 1));
        } else {
          p.shRRx = lerp(-0.74, -1.68, arc2.strike);
          p.shRRy = lerp(0.46, -0.42, clamp(arc2.strike, 0, 1));
          p.shRRz = lerp(-0.36, -1.16, clamp(arc2.strike, 0, 1));
          p.elRRx = lerp(-0.32, -0.42, clamp(arc2.strike, 0, 1));
          p.weaponRx = lerp(3.08, 2.46, clamp(arc2.strike, 0, 1));
          p.weaponRz = lerp(0.42, -0.52, clamp(arc2.strike, 0, 1));
        }

        p.shLRx = slash1Active || slash2Active ? -0.52 : -0.94;
        p.shLRz = slash1Active || slash2Active ? 1.24 : 0.84;
        p.elLRx = -0.64;

        // Asymmetric levitating hover knees
        p.hipLRx = -0.60 + Math.sin(time * 3.4) * 0.06;
        p.kneeLRx = 0.98;
        p.ankleLRx = 0.36;
        p.hipRRx = 0.22 - Math.sin(time * 3.4) * 0.06;
        p.kneeRRx = 0.44;
        p.ankleRRx = 0.34;

        p.capeLift = 1.04 + surge * 0.16;
        p.capeWaveAmp = 0.22;
        wingFan = (slash1Active || slash2Active ? 0.94 : 0.38) + surge * 0.14;
        wingSpreadScale = 1.20 + (slash1Active || slash2Active ? 0.16 : 0);
        energyBoost = 1.90 + surge * 0.26;
        astrolabeSpeed = 5.2 + p2 * 2.0;
        astrolabeScale = 1.36 + surge * 0.12;
        guardSpinSpeed = 10.2 + p2 * 3.2;
        showGlint = true;
        glintScale = 1.18 + surge * 0.30;
        emitTrail = (slash1Active && arc1.isSwinging) || (slash2Active && arc2.isSwinging)
          || (this.atkTimer >= 0.40 && this.atkTimer <= 1.16);
        break;
      }
      default:
        break;
    }

    // ---- Articulated Stagger-Break / Posture-Broken Kneel Pose (rawStagger > 0.05 or atkState === 6) ----
    if (rawStagger > 0.05 || this._atkState === 6) {
      const sk = this._atkState === 6 ? 1 : smoothstep(0.05, 0.45, rawStagger);
      const shiver = (Math.sin(time * 34) * 0.045 + Math.sin(time * 53) * 0.03) * sk;
      const shiver2 = (Math.cos(time * 41) * 0.036 + Math.sin(time * 61) * 0.022) * sk;

      p.directRigRy = false;
      p.rigY = lerp(p.rigY, 0, sk);
      p.rigRx = lerp(p.rigRx, 0.04, sk);
      p.rigRy = lerp(p.rigRy, 0, sk);
      p.rigRz = lerp(p.rigRz, shiver * 0.45, sk);

      p.pelvisDrop = lerp(p.pelvisDrop, -0.40, sk);
      p.pelvisRx = lerp(p.pelvisRx, 0.22, sk);
      p.pelvisRy = lerp(p.pelvisRy, -0.10, sk);
      p.pelvisRz = lerp(p.pelvisRz, 0.05, sk);

      p.spineRx = lerp(p.spineRx, 0.36 + shiver, sk);
      p.spineRy = lerp(p.spineRy, -0.08 + shiver2 * 0.6, sk);
      p.spineRz = lerp(p.spineRz, -0.04, sk);

      p.chestRx = lerp(p.chestRx, 0.42 + shiver * 1.15, sk);
      p.chestRy = lerp(p.chestRy, -0.10 - shiver2 * 0.7, sk);
      p.chestRz = lerp(p.chestRz, 0.04 + shiver * 0.5, sk);

      p.headRx = lerp(p.headRx, 0.44 + shiver * 1.3, sk);
      p.headRy = lerp(p.headRy, 0.14 + shiver2, sk);
      p.headRz = lerp(p.headRz, -0.10 + shiver * 0.6, sk);

      // Heavy Glacial Halberd-Scythe splayed diagonally outward/back above the arena floor (zero floor clipping)
      p.shRRx = lerp(p.shRRx, 0.10 + shiver * 0.9, sk);
      p.shRRy = lerp(p.shRRy, -0.28, sk);
      p.shRRz = lerp(p.shRRz, -0.46 + shiver2 * 0.5, sk);
      p.elRRx = lerp(p.elRRx, -0.78, sk);
      p.elRRz = lerp(p.elRRz, 0.10, sk);
      p.wrRRx = lerp(p.wrRRx, -0.06, sk);
      p.weaponRx = lerp(p.weaponRx, -0.72, sk);
      p.weaponRy = lerp(p.weaponRy, 0.24, sk);
      p.weaponRz = lerp(p.weaponRz, 1.54, sk);

      p.shLRx = lerp(p.shLRx, 0.12 - shiver * 0.9, sk);
      p.shLRy = lerp(p.shLRy, 0.26, sk);
      p.shLRz = lerp(p.shLRz, 0.24 - shiver2 * 0.5, sk);
      p.elLRx = lerp(p.elLRx, -0.94, sk);
      p.elLRz = lerp(p.elLRz, -0.18, sk);
      p.wrLRx = lerp(p.wrLRx, 0.10, sk);

      // Grounded asymmetric kneel legs: planted left boot & floor-kissing right knee
      p.hipLRx = lerp(p.hipLRx, -1.42, sk);
      p.hipLRy = lerp(p.hipLRy, 0.14, sk);
      p.hipLRz = lerp(p.hipLRz, 0.12, sk);
      p.kneeLRx = lerp(p.kneeLRx, 1.18, sk);
      p.ankleLRx = lerp(p.ankleLRx, -0.02, sk);

      p.hipRRx = lerp(p.hipRRx, 0.32, sk);
      p.hipRRy = lerp(p.hipRRy, -0.12, sk);
      p.hipRRz = lerp(p.hipRRz, -0.10, sk);
      p.kneeRRx = lerp(p.kneeRRx, 1.24, sk);
      p.ankleRRx = lerp(p.ankleRRx, 0.48, sk);

      p.capeLift = lerp(p.capeLift, 0.06, sk);
      p.capeWaveAmp = lerp(p.capeWaveAmp, 0.04, sk);

      // Tuck dorsal frost wing-blades drooping downward & suppress weapon trail
      wingFan = lerp(wingFan, -0.34, sk);
      wingAimPitch = lerp(wingAimPitch, -0.52, sk);
      wingSpreadScale = lerp(wingSpreadScale, 0.84, sk);
      energyBoost = lerp(energyBoost, 0.58, sk);
      astrolabeSpeed = lerp(astrolabeSpeed, 0.35, sk);
      astrolabeScale = lerp(astrolabeScale, 0.86, sk);
      guardSpinSpeed = lerp(guardSpinSpeed, 0.45, sk);
      showGlint = false;
      emitTrail = false;
      stiffness = Math.max(stiffness, 24);
    }

    // Apply full multi-joint skeletal pose + spring-driven pauldron, tasset, and 3-segment cape physics
    applyBossPose(this.skel, p, step, time, this.curYaw, this.moveSpeed, stiffness);

    // Golden Vulnerability Fracture Halo around hunched chest when staggered
    const haloActive = this.staggerBlend > 0.02;
    this.staggerFractureHalo.visible = haloActive;
    if (haloActive) {
      const haloPulse = 0.94 + 0.08 * Math.sin(time * 9.5);
      const haloScale = (0.48 + 0.50 * this.staggerBlend) * haloPulse;
      this.staggerFractureHalo.scale.setScalar(haloScale);
      this.staggerFractureHalo.rotation.x = -1.04;
      this.staggerRuneRing.rotation.z -= step * 3.1;
      this.staggerShardGroup.rotation.z += step * 2.2;
      this.staggerCoreMat.opacity = clamp(0.90 * this.staggerBlend, 0, 0.92);
      this.staggerHaloMat.opacity = clamp(0.90 * this.staggerBlend, 0, 0.92);
      const gFlicker = 0.92 + 0.08 * Math.sin(time * 16);
      setClampedRGB(this.staggerHaloMat.color, 1.76 * gFlicker, 1.36 * gFlicker, 0.28 * gFlicker, 1.8);
    }

    // Animate 6 floating sculpted ice-crystal wing-blades (breathing, Phase-2 fan, Hail-Spears flare)
    const bladeK = step > 0 ? 1 - Math.exp(-11 * step) : 1;
    for (let i = 0; i < this.wingBlades.length; i++) {
      const slot = this.wingBlades[i];
      const bob = Math.sin(time * (2.6 + p2 * 1.4) + i * 0.95) * (0.06 + p2 * 0.04);
      const sway = Math.cos(time * 2.1 + i * 1.1) * 0.05;
      const tierMul = 1.0 + slot.tier * 0.22;

      const targetX = slot.baseX + slot.side * (wingFan * 0.42 * tierMul);
      const targetY = slot.baseY + wingFan * (0.28 - slot.tier * 0.08) + bob;
      const targetZ = slot.baseZ - wingFan * 0.12 + sway;

      const targetRotZ = slot.baseRotZ - slot.side * (wingFan * 0.32 + sway * 0.6);
      const targetRotY = slot.baseRotY - slot.side * (wingFan * 0.24);
      const targetRotX = slot.baseRotX + wingAimPitch + bob * 0.5;

      slot.group.position.x = lerp(slot.group.position.x, targetX, bladeK);
      slot.group.position.y = lerp(slot.group.position.y, targetY, bladeK);
      slot.group.position.z = lerp(slot.group.position.z, targetZ, bladeK);
      slot.group.rotation.x = lerp(slot.group.rotation.x, targetRotX, bladeK);
      slot.group.rotation.y = lerp(slot.group.rotation.y, targetRotY, bladeK);
      slot.group.rotation.z = lerp(slot.group.rotation.z, targetRotZ, bladeK);
      slot.group.scale.setScalar(lerp(slot.group.scale.x, wingSpreadScale, bladeK));
    }

    // Counter-rotating frost-snowflake astrolabe ring
    this.astrolabeOuter.rotation.z += step * astrolabeSpeed;
    this.astrolabeOuter.rotation.y = Math.sin(time * 1.5) * 0.14;
    this.astrolabeOuter.scale.setScalar(astrolabeScale);
    this.astrolabeInner.rotation.z -= step * (astrolabeSpeed * 1.55);

    // Spinning snowflake guard on the Glacial Halberd-Scythe
    this.snowflakeGuard.rotation.x += step * guardSpinSpeed;

    // Clamped HDR cyan-diamond accents (strictly <= 1.80 so crystalline frost contrast stays razor-sharp)
    const boostK = 0.90 + clamp(energyBoost - 1.0, -0.35, 1.1) * 0.14;
    setClampedRGB(
      this.scytheEdgeMat.color,
      lerp(0.32, 0.42, p2) * boostK,
      lerp(1.36, 1.58, p2) * boostK,
      lerp(1.64, 1.78, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.wingEdgeMat.color,
      lerp(0.28, 0.40, p2) * boostK,
      lerp(1.30, 1.54, p2) * boostK,
      lerp(1.60, 1.76, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.guardGlowMat.color,
      lerp(0.42, 0.56, p2) * boostK,
      lerp(1.40, 1.60, p2) * boostK,
      lerp(1.66, 1.78, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.astrolabeOuterMat.color,
      lerp(0.24, 0.40, p2),
      lerp(1.28, 1.54, p2),
      lerp(1.58, 1.76, p2),
      1.8,
    );
    setClampedRGB(
      this.astrolabeInnerMat.color,
      lerp(0.54, 0.72, p2),
      lerp(1.44, 1.64, p2),
      lerp(1.68, 1.80, p2),
      1.8,
    );
    setClampedRGB(
      this.frostRuneMat.color,
      lerp(0.22, 0.38, p2),
      lerp(1.24, 1.50, p2),
      lerp(1.56, 1.74, p2),
      1.8,
    );

    const heartPulse = 0.92 + Math.sin(time * (3.8 + p2 * 3.4)) * 0.08 + p2 * 0.08;
    setClampedRGB(
      this.heartGemMat.color,
      lerp(0.28, 0.42, p2) * heartPulse,
      lerp(1.34, 1.56, p2) * heartPulse,
      lerp(1.64, 1.78, p2) * heartPulse,
      1.8,
    );

    const visorPulse = 0.94 + p2 * 0.08 + (showGlint ? 0.06 : 0);
    setClampedRGB(
      this.visorMat.color,
      lerp(0.36, 0.50, p2) * visorPulse,
      lerp(1.44, 1.62, p2) * visorPulse,
      1.74 * visorPulse,
      1.8,
    );

    // 4-point frost-diamond glint flare
    this.frostGlint.visible = showGlint;
    if (showGlint) {
      this.frostGlint.scale.setScalar(glintScale);
      this.frostGlint.rotation.z = time * 2.6;
      this.glintMat.opacity = 0.88;
    } else {
      this.frostGlint.scale.setScalar(0.001);
      this.glintMat.opacity = 0;
    }

    // Update live world-space deep abyssal-navy + razor crystalline-cyan HDR scythe trail ribbon (<= 1.80)
    this.trail.setColors(
      [0.02, lerp(0.08, 0.14, p2), lerp(0.22, 0.34, p2)],
      [lerp(0.34, 0.52, p2), lerp(1.44, 1.62, p2), lerp(1.70, 1.80, p2)],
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
