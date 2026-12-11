// Live In-Combat 3D Void-Rift Sovereign (`Kāla-Nāśa` — Nightlord / Shape of Night Silhouette):
// Tall, gaunt ~4.3-block asymmetrical gothic knight-wraith built on the high-craft sculpted multi-joint
// skeletal rig (`bossRig.ts`, zero raw BoxGeometry, all HDR strictly clamped <= 1.8, zero additive whiteout):
//   - Tarnished blackened-silver & charcoal-obsidian fluted gothic plate, ribbed cuirass with a recessed
//     hollow astral-void chest fissure, asymmetrical layered jagged cathedral pauldrons, gaunt articulated
//     limbs with gothic knee-cops & clawed gauntlets.
//   - Three-Arm Eldritch Regal Silhouette:
//     1) Primary right arm wielding a colossal ~5.5-block chipped & rune-engraved Night-Greatsword
//        (tarnished pale-steel core with glowing astral-indigo -> crimson-violet fracture veins + live
//        dark-core HDR `WeaponTrailRibbon`).
//     2) Primary left arm wielding a Shattered Night-Blade / Runic Dagger & glowing Gothic Singularity
//        Reliquary for cross-cleaves and gravity implosion casts.
//     3) Articulated third gaunt skeletal-armored arm emerging beneath the tattered left shoulder mantle
//        (`thirdShoulder -> thirdElbow -> thirdWrist`), gripping/channeling an orbiting Fractured
//        Night-Tear Orb that gestures and whips during casts and Phase-2 rifts.
//   - Deep sculpted gothic cowl/hood shadowing a hollow faceplate with two faint piercing astral eye-slits
//     beneath a crooked shattered silver-obsidian crown; billowing multi-panel tattered cloak with dark
//     obsidian outer weave and a starry cosmic-void dark-core inner GLSL shader that whips with velocity.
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

// Tall, gaunt, regal Nightlord gothic knight-wraith proportions (sole-to-crooked-crown ~4.30 blocks)
const VOID_PROPS: BossProportions = {
  pelvisY: 1.60,
  hipX: 0.22,
  thighLen: 0.78,
  shinLen: 0.74,
  spineLen: 0.42,
  chestLen: 0.90,
  shoulderX: 0.56,
  shoulderY: 0.76,
  upperArmLen: 0.64,
  forearmLen: 0.60,
  neckY: 0.88,
  capeY: 0.82,
  capeZ: -0.25,
  capeSegLen: 0.88,
};

// ============================================================================
// Starry Cosmic-Void Inner Cloak GLSL Shader (Dark-Core + Twinkling Stars)
// ============================================================================

const STAR_CLOAK_VERT = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vVertColor;
void main() {
  vLocalPos = position;
  vVertColor = color;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const STAR_CLOAK_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase2;
varying vec3 vLocalPos;
varying vec3 vVertColor;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

void main() {
  // Deep pitch-black cosmic void core inside the billowing tattered mantle
  vec2 uv = vec2(vLocalPos.x * 3.8, vLocalPos.y * 3.2 - uTime * 0.14);
  vec2 cell = floor(uv * 5.2);
  vec2 f = fract(uv * 5.2) - 0.5;
  float rnd = hash21(cell);
  float starMask = step(0.84, rnd);
  vec2 offset = vec2(hash21(cell + 7.1) - 0.5, hash21(cell + 19.3) - 0.5) * 0.62;
  float dist = length(f - offset);
  float twinkle = 0.58 + 0.42 * sin(uTime * (2.6 + rnd * 4.5) + rnd * 42.0);
  float star = starMask * smoothstep(0.16, 0.02, dist) * twinkle;

  // Fine secondary cosmic dust stars
  vec2 cell2 = floor(uv * 11.5);
  vec2 f2 = fract(uv * 11.5) - 0.5;
  float rnd2 = hash21(cell2 + 53.7);
  float microStar = step(0.90, rnd2) * smoothstep(0.18, 0.03, length(f2)) * (0.55 + 0.45 * cos(uTime * 3.8 + rnd2 * 31.0));

  // Subtle dark cosmic nebula drift (indigo -> crimson-violet in Phase 2)
  float neb = 0.5 + 0.5 * sin(vLocalPos.x * 4.5 + vLocalPos.y * 2.8 - uTime * 0.75)
            * cos(vLocalPos.y * 4.1 - vLocalPos.x * 3.2 + uTime * 0.55);
  vec3 voidBase = vec3(0.012, 0.010, 0.032);
  vec3 nebCol = mix(vec3(0.09, 0.06, 0.24), vec3(0.22, 0.04, 0.24), uPhase2) * neb * 0.65;
  vec3 starCol = mix(vec3(0.72, 0.86, 1.05), vec3(1.18, 0.56, 1.08), step(0.93, rnd) * (0.4 + 0.6 * uPhase2));

  // Luminous moonlight-violet / crimson-violet torn hem rim carried by baked cloth vertex colors
  vec3 rimTint = mix(vec3(0.55, 0.48, 0.96), vec3(1.18, 0.26, 0.88), uPhase2);
  float edgeAmt = clamp((vVertColor.r + vVertColor.b) * 0.68, 0.0, 1.0);
  vec3 col = voidBase + nebCol + starCol * (star * 1.45 + microStar * 0.75) + rimTint * edgeAmt * 0.52;
  col = clamp(col, 0.0, 1.95);
  gl_FragColor = vec4(col, 1.0);
}
`;

// ============================================================================
// Bespoke Nightlord Sculpted Geometry Builders (Zero BoxGeometry)
// ============================================================================

/**
 * Colossal chipped & battle-worn Night-Greatsword blade extending from y = 0 (ricasso) to y = length.
 * Features asymmetrical battle-chipped edge notches, deep central fuller, and tarnished pale-steel shading.
 */
function buildNightGreatswordGeo(
  length: number,
  baseWidth: number,
  thickness: number,
): THREE.BufferGeometry {
  const segs = 28;
  // 6-point hexagonal fuller cross-section: +X edge, +X/+Z ridge, -X/+Z ridge, -X edge, -X/-Z ridge, +X/-Z ridge
  const ringVerts = 6;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;

    // Slight gothic broad-taper with sharp executioner tip
    const baseProf = u < 0.14
      ? lerp(0.84, 1.04, u / 0.14)
      : u < 0.76
        ? lerp(1.04, 0.72, (u - 0.14) / 0.62)
        : Math.pow(Math.max(0, 1 - (u - 0.76) / 0.24), 0.72) * 0.72;

    // Authentic battle-chipped notches carved into right (+X) and left (-X) edges!
    const chipR = (Math.abs(u - 0.28) < 0.036 ? 0.30 : 0)
      + (Math.abs(u - 0.56) < 0.028 ? 0.24 : 0)
      + (Math.abs(u - 0.71) < 0.022 ? 0.18 : 0);
    const chipL = (Math.abs(u - 0.41) < 0.034 ? 0.28 : 0)
      + (Math.abs(u - 0.64) < 0.026 ? 0.22 : 0);

    const hwR = Math.max(0.008, baseWidth * 0.5 * baseProf * (1 - chipR));
    const hwL = Math.max(0.008, baseWidth * 0.5 * baseProf * (1 - chipL));
    const ridgeX = Math.max(0.004, baseWidth * 0.22 * baseProf);
    const th = Math.max(0.005, thickness * 0.5 * Math.pow(1 - u * 0.82, 0.62));
    // Subtle dark gothic fuller groove along center
    const fuller = th * 0.72;

    const b = i * ringVerts;
    // 0: +X chipped pale-steel cutting edge
    pos[b * 3] = hwR; pos[b * 3 + 1] = y; pos[b * 3 + 2] = 0;
    col[b * 3] = 0.56 + u * 0.14; col[b * 3 + 1] = 0.60 + u * 0.14; col[b * 3 + 2] = 0.74 + u * 0.14;
    // 1: +X/+Z beveled fuller ridge
    pos[(b + 1) * 3] = ridgeX; pos[(b + 1) * 3 + 1] = y; pos[(b + 1) * 3 + 2] = th;
    col[(b + 1) * 3] = 0.34 + u * 0.10; col[(b + 1) * 3 + 1] = 0.36 + u * 0.10; col[(b + 1) * 3 + 2] = 0.48 + u * 0.12;
    // 2: -X/+Z recessed shadowed fuller ridge
    pos[(b + 2) * 3] = -ridgeX; pos[(b + 2) * 3 + 1] = y; pos[(b + 2) * 3 + 2] = fuller;
    col[(b + 2) * 3] = 0.16 + u * 0.06; col[(b + 2) * 3 + 1] = 0.18 + u * 0.06; col[(b + 2) * 3 + 2] = 0.28 + u * 0.08;
    // 3: -X chipped tarnished steel edge
    pos[(b + 3) * 3] = -hwL; pos[(b + 3) * 3 + 1] = y; pos[(b + 3) * 3 + 2] = 0;
    col[(b + 3) * 3] = 0.42 + u * 0.14; col[(b + 3) * 3 + 1] = 0.46 + u * 0.14; col[(b + 3) * 3 + 2] = 0.62 + u * 0.14;
    // 4: -X/-Z dark charcoal-obsidian back bevel
    pos[(b + 4) * 3] = -ridgeX; pos[(b + 4) * 3 + 1] = y; pos[(b + 4) * 3 + 2] = -th;
    col[(b + 4) * 3] = 0.06; col[(b + 4) * 3 + 1] = 0.065; col[(b + 4) * 3 + 2] = 0.11;
    // 5: +X/-Z dark shadowed fuller back ridge
    pos[(b + 5) * 3] = ridgeX; pos[(b + 5) * 3 + 1] = y; pos[(b + 5) * 3 + 2] = -fuller;
    col[(b + 5) * 3] = 0.11; col[(b + 5) * 3 + 1] = 0.12; col[(b + 5) * 3 + 2] = 0.20;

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

/**
 * Glowing jagged rune-fracture vein running along both faces of the colossal Night-Greatsword.
 * Flares from astral-indigo into crimson-violet during Phase-2 overdrive.
 */
function buildNightGreatswordVeinGeo(length: number, ampX: number, zOff: number): THREE.BufferGeometry {
  const segs = 26;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = lerp(0.06, length * 0.94, u);
    const zig = Math.sin(u * Math.PI * 11.0) * ampX + Math.cos(u * Math.PI * 19.0 + 0.6) * ampX * 0.45;
    const w = lerp(0.036, 0.008, u) * (0.72 + 0.28 * Math.sin(u * Math.PI * 7.0));
    const bright = 0.62 + 0.38 * Math.sin(u * Math.PI);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = zig - w; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = zOff;
    pos[i1 * 3] = zig + w; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = zOff;

    col[i0 * 3] = 0.72 * bright; col[i0 * 3 + 1] = 0.56 * bright; col[i0 * 3 + 2] = 1.0 * bright;
    col[i1 * 3] = 0.96 * bright; col[i1 * 3 + 1] = 0.78 * bright; col[i1 * 3 + 2] = 1.0 * bright;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Razor glowing edge aura along the chipped flank of the Night-Greatsword. */
function buildNightGreatswordEdgeGeo(length: number, baseWidth: number, sideX: -1 | 1): THREE.BufferGeometry {
  const segs = 24;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const baseProf = u < 0.14
      ? lerp(0.84, 1.04, u / 0.14)
      : u < 0.76
        ? lerp(1.04, 0.72, (u - 0.14) / 0.62)
        : Math.pow(Math.max(0, 1 - (u - 0.76) / 0.24), 0.72) * 0.72;
    const hw = baseWidth * 0.5 * baseProf;
    const bright = 0.54 + 0.46 * Math.sin(u * Math.PI);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = sideX * hw * 0.74; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0;
    pos[i1 * 3] = sideX * (hw * 1.12 + (1 - u) * 0.016); pos[i1 * 3 + 1] = y + (u > 0.94 ? 0.04 : 0); pos[i1 * 3 + 2] = 0;

    col[i0 * 3] = 0.56 * bright; col[i0 * 3 + 1] = 0.36 * bright; col[i0 * 3 + 2] = 0.96 * bright;
    col[i1 * 3] = 0.96 * bright; col[i1 * 3 + 1] = 0.76 * bright; col[i1 * 3 + 2] = 1.0 * bright;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** 4-point HDR star-glint beam for telegraph flares & Phase-2 ascension. */
function buildVoidGlintGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5;
  const hw = wid * 0.5;
  const pos = new Float32Array([0, 0, 0, -hl, 0, 0, 0, hw, 0, hl, 0, 0, 0, -hw, 0]);
  const col = new Float32Array([
    1.0, 0.88, 1.0,
    0.42, 0.16, 0.82,
    0.88, 0.52, 0.98,
    0.42, 0.16, 0.82,
    0.88, 0.52, 0.98,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

export class VoidView {
  readonly group = new THREE.Group();
  readonly skel: BossSkeleton;

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly pose: BossPoseTarget = createNeutralPose();

  // Third gaunt skeletal-armored arm hierarchy emerging beneath the left tattered shoulder mantle
  private readonly thirdShoulder = new THREE.Group();
  private readonly thirdElbow = new THREE.Group();
  private readonly thirdWrist = new THREE.Group();
  private readonly nightTearOrb = new THREE.Group();
  private readonly nightTearRingA: THREE.Mesh;
  private readonly nightTearRingB: THREE.Mesh;

  // Off-hand Shattered Night-Blade / Runic Dagger & Gothic Singularity Reliquary
  private readonly shatteredDagger = new THREE.Group();
  private readonly shatteredTipShard = new THREE.Group();
  private readonly singularityReliquary = new THREE.Group();
  private readonly reliquaryRingA: THREE.Mesh;
  private readonly reliquaryRingB: THREE.Mesh;

  // Dorsal subtle broken night-halo & colossal chipped Night-Greatsword
  private readonly nightHaloGroup = new THREE.Group();
  private readonly fracturedCrown = new THREE.Group();
  private readonly greatswordGroup = new THREE.Group();
  private readonly swordHiltRing: THREE.Mesh;
  private readonly voidGlint = new THREE.Group();
  private readonly trailBase = new THREE.Object3D();
  private readonly trailTip = new THREE.Object3D();
  private readonly trail: WeaponTrailRibbon;
  private readonly staggerFractureHalo = new THREE.Group();
  private readonly staggerRuneRing = new THREE.Group();
  private readonly staggerShardGroup = new THREE.Group();

  // Starry cosmic-void inner cloak shader + clamped HDR materials (ALL strictly <= 1.80, zero additive whiteout)
  private readonly starCloakMat: THREE.ShaderMaterial;
  private readonly eyeSlitMat: THREE.MeshBasicMaterial;
  private readonly chestFissureMat: THREE.MeshBasicMaterial;
  private readonly swordVeinMat: THREE.MeshBasicMaterial;
  private readonly swordEdgeMat: THREE.MeshBasicMaterial;
  private readonly orbCrackMat: THREE.MeshBasicMaterial;
  private readonly reliquaryGlowMat: THREE.MeshBasicMaterial;
  private readonly haloMat: THREE.MeshBasicMaterial;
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

    // Nightlord / Heolstor Tarnished Blackened-Silver & Charcoal-Obsidian Gothic Plate Palette
    const CHARCOAL_PLATE: RGB = [0.044, 0.046, 0.062];
    const ABYSS_IRON: RGB = [0.022, 0.024, 0.036];
    const TARNISHED_SILVER: RGB = [0.42, 0.45, 0.54];
    const PALE_BONE_STEEL: RGB = [0.56, 0.58, 0.68];
    const MOONLIT_RIM: RGB = [0.44, 0.58, 0.84];
    const VOID_RIM: RGB = [0.42, 0.24, 0.78];
    const MANTLE_OUTER: RGB = [0.026, 0.024, 0.042];
    const MANTLE_EDGE: RGB = [0.36, 0.38, 0.54];
    const MANTLE_INNER_BASE: RGB = [0.015, 0.012, 0.038];
    const MANTLE_INNER_RIM: RGB = [0.64, 0.34, 0.94];

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const voidCoreMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x04020a }));
    const cloakOuterMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

    // Custom dark-core starry cosmic-void shader for the inner lining of the tattered mantle
    this.starCloakMat = trackMat(new THREE.ShaderMaterial({
      vertexShader: STAR_CLOAK_VERT,
      fragmentShader: STAR_CLOAK_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPhase2: { value: 0 },
      },
      vertexColors: true,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));

    // Clamped HDR astral-indigo / moonlight-cyan / crimson-violet accents (ALL <= 1.80, zero additive whiteout)
    this.eyeSlitMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }));
    setClampedRGB(this.eyeSlitMat.color, 0.94, 1.36, 1.72, 1.8);

    this.chestFissureMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }));
    setClampedRGB(this.chestFissureMat.color, 0.84, 0.46, 1.66, 1.8);

    this.swordVeinMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.swordVeinMat.color, 0.92, 0.54, 1.68, 1.8);

    this.swordEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.swordEdgeMat.color, 0.78, 0.60, 1.64, 1.8);

    this.orbCrackMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.orbCrackMat.color, 1.24, 0.34, 1.68, 1.8);

    this.reliquaryGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.reliquaryGlowMat.color, 0.68, 1.20, 1.70, 1.8);

    this.haloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.84, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.haloMat.color, 0.90, 0.48, 1.64, 1.8);

    this.glintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.glintMat.color, 1.44, 0.72, 1.76, 1.8);

    this.staggerCoreMat = trackMat(new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.staggerCoreMat.color.setRGB(0.04, 0.03, 0.06);

    this.staggerHaloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.staggerHaloMat.color, 1.76, 1.36, 0.28, 1.8);

    // ---- Build Multi-Joint Articulated Skeleton ----
    this.skel = createBossSkeleton(VOID_PROPS);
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

    // ---- 1. Gaunt Fluted Gothic Legs (Cuisses, Pointed Gothic Knee-Cops, Flared Greaves, Needle Sabatons) ----
    const thighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.79, rx: 0.104, rz: 0.114, frontCrest: 0.036 },
      { y: -0.58, rx: 0.124, rz: 0.136, frontCrest: 0.048 },
      { y: -0.37, rx: 0.146, rz: 0.158, zOff: 0.012, frontCrest: 0.056, sideFlare: 0.10 },
      { y: -0.17, rx: 0.156, rz: 0.166, zOff: 0.008, frontCrest: 0.044, sideFlare: 0.12 },
      { y: 0.02, rx: 0.136, rz: 0.144 },
    ], 8, CHARCOAL_PLATE, MOONLIT_RIM, { metallicSpec: 0.34 }));

    const cuisseFluteGeo = trackGeo(buildCurvedPlateGeo(0.24, 0.52, 0.088, 0.030, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.52, flareOut: 0.16, notchBot: 0.10,
    }));

    const kneeCopGeo = trackGeo(buildCurvedPlateGeo(0.22, 0.28, 0.118, 0.036, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.44, flareOut: 0.16, notchBot: 0.10,
    }));
    const kneeSpurGeo = trackGeo(buildCurvedHornGeo(0.36, 0.036, 0, 0.06, 0.15, 6, 5, PALE_BONE_STEEL, MOONLIT_RIM));

    const greaveGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.76, rx: 0.082, rz: 0.094, frontCrest: 0.038 },
      { y: -0.54, rx: 0.106, rz: 0.122, zOff: -0.008, frontCrest: 0.062, backCrest: 0.042 },
      { y: -0.32, rx: 0.132, rz: 0.154, zOff: -0.018, frontCrest: 0.082, backCrest: 0.058, sideFlare: 0.12 },
      { y: -0.11, rx: 0.124, rz: 0.140, zOff: -0.010, frontCrest: 0.064, backCrest: 0.034 },
      { y: 0.02, rx: 0.108, rz: 0.118, frontCrest: 0.034 },
    ], 8, ABYSS_IRON, MOONLIT_RIM, { metallicSpec: 0.36 }));

    const shinKeelGeo = trackGeo(buildCurvedPlateGeo(0.13, 0.62, 0.068, 0.030, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.42, flareOut: 0.10, notchBot: 0.11,
    }));
    const calfSpikeGeo = trackGeo(buildCurvedHornGeo(0.38, 0.034, 0, 0.05, -0.26, 7, 5, TARNISHED_SILVER, MOONLIT_RIM));

    const sabatonGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.14, rx: 0.086, rz: 0.058, zOff: -0.010 },
      { y: 0.00, rx: 0.108, rz: 0.066, zOff: -0.012, backCrest: 0.034 },
      { y: 0.18, rx: 0.102, rz: 0.058, zOff: -0.006, backCrest: 0.038 },
      { y: 0.34, rx: 0.062, rz: 0.042, zOff: 0.012, backCrest: 0.024 },
      { y: 0.48, rx: 0.016, rz: 0.014, zOff: 0.034 },
    ], 6, ABYSS_IRON, MOONLIT_RIM, { metallicSpec: 0.38 }));
    sabatonGeo.rotateX(Math.PI * 0.5);

    const toePikeGeo = trackGeo(buildCurvedPlateGeo(0.16, 0.28, 0.056, 0.024, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.26, flareOut: 0.04, notchBot: 0.07,
    }));

    const populateLeg = (hip: THREE.Group, knee: THREE.Group, ankle: THREE.Group, side: -1 | 1): void => {
      hip.add(new THREE.Mesh(thighGeo, shadedMat));
      const sideFlute = new THREE.Mesh(cuisseFluteGeo, shadedMat);
      sideFlute.position.set(side * 0.135, -0.06, 0.01);
      sideFlute.rotation.y = side * Math.PI * 0.5;
      sideFlute.rotation.z = side * 0.09;
      hip.add(sideFlute);

      const kCop = new THREE.Mesh(kneeCopGeo, shadedMat);
      kCop.position.set(0, 0.12, 0.12);
      kCop.rotation.x = -0.16;
      const kSpur = new THREE.Mesh(kneeSpurGeo, shadedMat);
      kSpur.position.set(0, 0.05, 0.175);
      kSpur.rotation.x = 0.26;
      knee.add(kCop, kSpur);

      knee.add(new THREE.Mesh(greaveGeo, shadedMat));
      const sKeel = new THREE.Mesh(shinKeelGeo, shadedMat);
      sKeel.position.set(0, -0.06, 0.135);
      const heelSpk = new THREE.Mesh(calfSpikeGeo, shadedMat);
      heelSpk.position.set(side * 0.09, -0.56, -0.10);
      heelSpk.rotation.y = side * 0.20;
      heelSpk.rotation.x = -0.54;
      knee.add(sKeel, heelSpk);

      const boot = new THREE.Mesh(sabatonGeo, shadedMat);
      boot.position.set(0, -0.055, 0.02);
      const pike = new THREE.Mesh(toePikeGeo, shadedMat);
      pike.position.set(0, 0.024, 0.19);
      pike.rotation.x = -1.18;
      ankle.add(boot, pike);
    };
    populateLeg(s.hipL, s.kneeL, s.ankleL, 1);
    populateLeg(s.hipR, s.kneeR, s.ankleR, -1);

    // ---- 2. Lean Gothic Pelvis, Tattered Faulds, Gaunt Ribbed Spine & Hollow-Fissure Cuirass ----
    const pelvisGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.17, rx: 0.14, rz: 0.16, frontCrest: 0.056 },
      { y: -0.04, rx: 0.26, rz: 0.22, frontCrest: 0.070, sideFlare: 0.10 },
      { y: 0.08, rx: 0.31, rz: 0.24, frontCrest: 0.062, sideFlare: 0.12 },
      { y: 0.20, rx: 0.26, rz: 0.21, frontCrest: 0.044 },
    ], 8, ABYSS_IRON, MOONLIT_RIM, { metallicSpec: 0.32 }));

    const gothicBeltGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.04, rx: 0.32, rz: 0.25, frontCrest: 0.060 },
      { y: 0.13, rx: 0.35, rz: 0.27, frontCrest: 0.084, sideFlare: 0.14 },
      { y: 0.21, rx: 0.30, rz: 0.23, frontCrest: 0.048 },
    ], 8, TARNISHED_SILVER, MOONLIT_RIM, { metallicSpec: 0.40 }));

    s.pelvis.add(new THREE.Mesh(pelvisGeo, shadedMat), new THREE.Mesh(gothicBeltGeo, shadedMat));

    // Articulated layered fluted gothic hip tassets + tattered star-lined loin-tabard
    const sideTassetGeo = trackGeo(buildCurvedPlateGeo(0.42, 0.78, 0.14, 0.038, CHARCOAL_PLATE, MOONLIT_RIM, {
      taperBot: 0.44, flareOut: 0.26, notchBot: 0.16,
    }));
    const sideTassetSilverGeo = trackGeo(buildCurvedPlateGeo(0.44, 0.26, 0.16, 0.034, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.76, flareOut: 0.18, notchBot: 0.08,
    }));
    for (const side of [1, -1] as const) {
      const grp = side > 0 ? s.tassetL : s.tassetR;
      const lower = new THREE.Mesh(sideTassetGeo, shadedMat);
      lower.rotation.y = side * Math.PI * 0.5;
      const upper = new THREE.Mesh(sideTassetSilverGeo, shadedMat);
      upper.position.set(side * 0.02, 0.04, 0);
      upper.rotation.y = side * Math.PI * 0.5;
      grp.add(lower, upper);
    }

    const frontTabardOuterGeo = trackGeo(buildClothSegmentGeo(0.26, 0.16, 0.88, MANTLE_OUTER, MANTLE_EDGE, {
      tattered: true, pleatDepth: 0.028, hemGlow: false,
    }));
    const frontTabardInnerGeo = trackGeo(buildClothSegmentGeo(0.22, 0.14, 0.86, MANTLE_INNER_BASE, MANTLE_INNER_RIM, {
      tattered: true, pleatDepth: 0.022, hemGlow: true,
    }));
    const frontTabardOuter = new THREE.Mesh(frontTabardOuterGeo, cloakOuterMat);
    frontTabardOuter.position.set(0, -0.04, 0.07);
    const frontTabardInner = new THREE.Mesh(frontTabardInnerGeo, this.starCloakMat);
    frontTabardInner.position.set(0, -0.04, 0.04);
    s.tassetFront.add(frontTabardOuter, frontTabardInner);

    // Gaunt ribbed gothic waist/midriff (`skel.spine`)
    const midriffGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.23, rz: 0.19, frontCrest: 0.046 },
      { y: 0.13, rx: 0.205, rz: 0.175, frontCrest: 0.052, backCrest: 0.042 },
      { y: 0.29, rx: 0.255, rz: 0.205, zOff: 0.012, frontCrest: 0.062, backCrest: 0.052 },
      { y: 0.46, rx: 0.32, rz: 0.24, zOff: 0.018, frontCrest: 0.070, backCrest: 0.058 },
    ], 8, ABYSS_IRON, VOID_RIM, { metallicSpec: 0.30 }));
    const waistFluteGeo = trackGeo(buildCurvedPlateGeo(0.42, 0.14, 0.095, 0.028, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.72, flareOut: 0.06, notchBot: 0.08,
    }));
    s.spine.add(new THREE.Mesh(midriffGeo, shadedMat));
    for (let i = 0; i < 3; i++) {
      const lame = new THREE.Mesh(waistFluteGeo, shadedMat);
      lame.position.set(0, 0.14 + i * 0.135, 0.18);
      lame.scale.set(0.84 + i * 0.11, 1, 1);
      s.spine.add(lame);
    }

    // Tall Ribbed Fluted Gothic Cuirass with Hollow Astral-Void Chest Fissure (`skel.chest`)
    const cuirassGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.29, rz: 0.21, frontCrest: 0.042, backCrest: 0.040 },
      { y: 0.18, rx: 0.37, rz: 0.25, zOff: 0.012, frontCrest: 0.066, backCrest: 0.054, sideFlare: 0.08 },
      { y: 0.42, rx: 0.48, rz: 0.30, zOff: 0.026, frontCrest: 0.096, backCrest: 0.068, sideFlare: 0.14 },
      { y: 0.64, rx: 0.56, rz: 0.32, zOff: 0.032, frontCrest: 0.112, backCrest: 0.076, sideFlare: 0.18 },
      { y: 0.80, rx: 0.48, rz: 0.28, zOff: 0.010, frontCrest: 0.068, backCrest: 0.062 },
      { y: 0.92, rx: 0.28, rz: 0.20, frontCrest: 0.034 },
    ], 8, CHARCOAL_PLATE, MOONLIT_RIM, { metallicSpec: 0.34 }));
    s.chest.add(new THREE.Mesh(cuirassGeo, shadedMat));

    // Fluted gothic rib-cage lames parting around the hollow astral-void chest fissure
    const ribPlateGeo = trackGeo(buildCurvedPlateGeo(0.32, 0.50, 0.11, 0.038, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.50, flareOut: 0.16, notchBot: 0.11,
    }));
    const ribSpikeGeo = trackGeo(buildCurvedHornGeo(0.36, 0.038, 0.18, 0.04, -0.09, 6, 4, PALE_BONE_STEEL, MOONLIT_RIM));
    for (const side of [1, -1] as const) {
      const pec = new THREE.Mesh(ribPlateGeo, shadedMat);
      pec.position.set(side * 0.26, 0.78, 0.27);
      pec.rotation.y = side * 0.38;
      pec.rotation.z = -side * 0.16;
      s.chest.add(pec);

      for (let r = 0; r < 4; r++) {
        const rib = new THREE.Mesh(ribSpikeGeo, shadedMat);
        rib.position.set(side * (0.31 + r * 0.050), 0.10 + r * 0.155, 0.165 - r * 0.018);
        rib.scale.set(side * (0.80 + r * 0.10), 0.86 + r * 0.08, 0.82 + r * 0.08);
        rib.rotation.z = -side * (0.62 - r * 0.06);
        s.chest.add(rib);
      }
    }

    // Recessed Hollow Astral-Void Chest Fissure (dark-core vertical chasm + jagged glowing astral crack)
    const fissureDarkGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.32, rx: 0.025, rz: 0.03 },
      { y: -0.10, rx: 0.115, rz: 0.06 },
      { y: 0.12, rx: 0.135, rz: 0.065 },
      { y: 0.30, rx: 0.032, rz: 0.03 },
    ], 6, [0.008, 0.006, 0.018], [0.02, 0.01, 0.05]));
    const fissureDark = new THREE.Mesh(fissureDarkGeo, voidCoreMat);
    fissureDark.position.set(0, 0.48, 0.39);
    const fissureCrackGeo = trackGeo(buildNightGreatswordVeinGeo(0.58, 0.032, 0.01));
    const fissureCrack = new THREE.Mesh(fissureCrackGeo, this.chestFissureMat);
    fissureCrack.position.set(0, 0.19, 0.44);
    const fissureCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.068, 0)), this.chestFissureMat);
    fissureCore.position.set(0, 0.50, 0.435);
    fissureCore.scale.set(0.45, 1.95, 0.35);
    s.chest.add(fissureDark, fissureCrack, fissureCore);

    // High gothic fluted gorget collar
    const gorgetGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.80, rx: 0.34, rz: 0.24, frontCrest: 0.055 },
      { y: 0.90, rx: 0.30, rz: 0.23, frontCrest: 0.065, backCrest: 0.068 },
      { y: 1.03, rx: 0.38, rz: 0.28, frontCrest: 0.045, backCrest: 0.135 },
    ], 8, TARNISHED_SILVER, MOONLIT_RIM, { metallicSpec: 0.38 }));
    s.chest.add(new THREE.Mesh(gorgetGeo, shadedMat));

    // ---- 3. Asymmetrical Layered Jagged Gothic Pauldrons (`pauldronL` Towering Cathedral vs `pauldronR` Duelist) ----
    // Left Pauldron (+X): Massive asymmetrical tiered gothic cathedral shoulder-guard shrouding the 3rd arm origin!
    const paulLBaseGeo = trackGeo(buildCurvedPlateGeo(0.72, 0.60, 0.28, 0.052, CHARCOAL_PLATE, MOONLIT_RIM, {
      taperBot: 0.60, flareOut: 0.34, notchBot: 0.16,
    }));
    const paulLTierGeo = trackGeo(buildCurvedPlateGeo(0.76, 0.32, 0.26, 0.044, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.78, flareOut: 0.38, notchBot: 0.10,
    }));
    const paulLSpireTall = trackGeo(buildCurvedHornGeo(0.84, 0.054, 0.38, 0.14, -0.22, 8, 5, PALE_BONE_STEEL, MOONLIT_RIM));
    const paulLSpireMid = trackGeo(buildCurvedHornGeo(0.56, 0.042, 0.34, 0.04, 0.06, 7, 5, TARNISHED_SILVER, MOONLIT_RIM));
    const paulLMantleGeo = trackGeo(buildClothSegmentGeo(0.58, 0.82, 0.78, MANTLE_OUTER, MANTLE_EDGE, {
      tattered: true, pleatDepth: 0.045, hemGlow: false,
    }));
    const pLShell = new THREE.Mesh(paulLBaseGeo, shadedMat);
    pLShell.position.set(0.04, 0.18, 0);
    pLShell.rotation.set(-0.14, Math.PI * 0.5, 0.30);
    const pLTier = new THREE.Mesh(paulLTierGeo, shadedMat);
    pLTier.position.set(0.11, 0.32, -0.02);
    pLTier.rotation.set(-0.24, Math.PI * 0.5, 0.52);
    const pLSp1 = new THREE.Mesh(paulLSpireTall, shadedMat);
    pLSp1.position.set(0.16, 0.22, -0.06);
    const pLSp2 = new THREE.Mesh(paulLSpireMid, shadedMat);
    pLSp2.position.set(0.14, 0.16, 0.08);
    const pLShroud = new THREE.Mesh(paulLMantleGeo, cloakOuterMat);
    pLShroud.position.set(0.24, 0.06, -0.04);
    pLShroud.rotation.set(0.08, 0.42, 0.22);
    s.pauldronL.add(pLShell, pLTier, pLSp1, pLSp2, pLShroud);

    // Right Pauldron (-X): Sleeker, chipped duelist gothic plate with swept ridge for colossal greatsword swings
    const paulRBaseGeo = trackGeo(buildCurvedPlateGeo(0.54, 0.44, 0.21, 0.046, CHARCOAL_PLATE, MOONLIT_RIM, {
      taperBot: 0.64, flareOut: 0.24, notchBot: 0.12,
    }));
    const paulRTrimGeo = trackGeo(buildCurvedPlateGeo(0.58, 0.20, 0.20, 0.036, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.80, flareOut: 0.26, notchBot: 0.07,
    }));
    const paulRSpurGeo = trackGeo(buildCurvedHornGeo(0.46, 0.040, -0.28, 0.04, -0.22, 7, 5, TARNISHED_SILVER, MOONLIT_RIM));
    const pRShell = new THREE.Mesh(paulRBaseGeo, shadedMat);
    pRShell.position.set(-0.02, 0.12, 0);
    pRShell.rotation.set(-0.12, -Math.PI * 0.5, -0.24);
    const pRTrim = new THREE.Mesh(paulRTrimGeo, shadedMat);
    pRTrim.position.set(-0.07, 0.22, -0.02);
    pRTrim.rotation.set(-0.18, -Math.PI * 0.5, -0.44);
    const pRSpur = new THREE.Mesh(paulRSpurGeo, shadedMat);
    pRSpur.position.set(-0.12, 0.14, -0.06);
    s.pauldronR.add(pRShell, pRTrim, pRSpur);

    // ---- 4. Deep Sculpted Gothic Cowl/Hood, Hollow Faceplate w/ Two Astral Eye-Slits & Crooked Shattered Crown ----
    const neckGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.02, rx: 0.132, rz: 0.132 },
      { y: 0.09, rx: 0.118, rz: 0.118 },
      { y: 0.20, rx: 0.128, rz: 0.128 },
    ], 6, ABYSS_IRON, MOONLIT_RIM));
    s.neck.add(new THREE.Mesh(neckGeo, shadedMat));

    // Deep sculpted gothic cowl/hood shadowing the hollow faceplate
    const cowlHoodGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.25, rz: 0.26, zOff: -0.04, backCrest: 0.12 },
      { y: 0.12, rx: 0.28, rz: 0.30, zOff: -0.02, frontCrest: 0.04, backCrest: 0.16, sideFlare: 0.08 },
      { y: 0.28, rx: 0.30, rz: 0.33, zOff: -0.01, frontCrest: 0.08, backCrest: 0.20, sideFlare: 0.10 },
      { y: 0.44, rx: 0.26, rz: 0.31, zOff: -0.03, frontCrest: 0.12, backCrest: 0.22 },
      { y: 0.56, rx: 0.16, rz: 0.24, zOff: -0.08, backCrest: 0.24 },
      { y: 0.66, rx: 0.05, rz: 0.12, zOff: -0.14, backCrest: 0.18 },
    ], 8, MANTLE_OUTER, VOID_RIM, { metallicSpec: 0.14 }));

    // Hollow darkened knight faceplate recessed inside the shadowed cowl
    const hollowFaceGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.02, rx: 0.11, rz: 0.14, zOff: 0.06, frontCrest: 0.06 },
      { y: 0.18, rx: 0.17, rz: 0.18, zOff: 0.05, frontCrest: 0.05 },
      { y: 0.34, rx: 0.18, rz: 0.19, zOff: 0.04, frontCrest: 0.04 },
      { y: 0.44, rx: 0.12, rz: 0.14, zOff: 0.02 },
    ], 7, [0.008, 0.008, 0.016], [0.03, 0.03, 0.06]));

    // Tarnished silver gaunt cheek-plates framing the hollow void face
    const cheekFrameGeo = trackGeo(buildCurvedPlateGeo(0.16, 0.30, 0.08, 0.026, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.42, flareOut: 0.10, notchBot: 0.08,
    }));
    // Two faint piercing astral eye-slits gleaming out from beneath the cowl
    const eyeSlitGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));

    s.head.add(new THREE.Mesh(cowlHoodGeo, shadedMat), new THREE.Mesh(hollowFaceGeo, voidCoreMat));

    for (const side of [1, -1] as const) {
      const cheek = new THREE.Mesh(cheekFrameGeo, shadedMat);
      cheek.position.set(side * 0.17, 0.28, 0.15);
      cheek.rotation.y = side * 0.72;
      cheek.rotation.z = -side * 0.14;
      s.head.add(cheek);

      const eye = new THREE.Mesh(eyeSlitGeo, this.eyeSlitMat);
      eye.name = side > 0 ? 'eyeSlitL' : 'eyeSlitR';
      eye.position.set(side * 0.072, 0.25, 0.255);
      eye.scale.set(1.65, 0.42, 0.45);
      eye.rotation.z = -side * 0.22;
      s.head.add(eye);
    }

    // Crooked Shattered Silver-Obsidian Crown tilted asymmetrically across the gothic hood (`fracturedCrown`)
    // Reaches ~4.30 blocks standing height!
    this.fracturedCrown.name = 'fracturedCrown';
    this.fracturedCrown.position.set(0.01, 0.46, 0.02);
    this.fracturedCrown.rotation.set(0.08, 0.04, -0.14); // signature crooked tilt!

    const crownBandGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.25, 0.032, 6, 18, Math.PI * 1.72), TARNISHED_SILVER, MOONLIT_RIM));
    const crownBand = new THREE.Mesh(crownBandGeo, shadedMat);
    crownBand.rotation.x = Math.PI * 0.5;
    crownBand.rotation.z = 0.22;
    this.fracturedCrown.add(crownBand);

    // Jagged asymmetrical broken crown spires + floating shattered crown splinters
    const crownSpireSpecs = [
      { ang: 0.0, len: 0.78, rad: 0.044, cx: 0.02, cz: -0.06, broken: false },
      { ang: 0.52, len: 0.56, rad: 0.038, cx: 0.14, cz: -0.08, broken: true },
      { ang: -0.58, len: 0.68, rad: 0.042, cx: -0.16, cz: -0.10, broken: false },
      { ang: 1.18, len: 0.44, rad: 0.034, cx: 0.22, cz: -0.14, broken: false },
      { ang: -1.24, len: 0.38, rad: 0.032, cx: -0.20, cz: -0.14, broken: true },
      { ang: 2.35, len: 0.46, rad: 0.034, cx: 0.12, cz: -0.24, broken: false },
      { ang: -2.30, len: 0.42, rad: 0.034, cx: -0.12, cz: -0.24, broken: false },
    ];
    const floatSplinterGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.056, 0), PALE_BONE_STEEL, MOONLIT_RIM));
    for (let i = 0; i < crownSpireSpecs.length; i++) {
      const sp = crownSpireSpecs[i];
      const spGeo = trackGeo(buildCurvedHornGeo(sp.len, sp.rad, sp.cx, 0.06, sp.cz, 7, 5, i % 2 === 0 ? TARNISHED_SILVER : CHARCOAL_PLATE, MOONLIT_RIM));
      const spire = new THREE.Mesh(spGeo, shadedMat);
      spire.position.set(Math.sin(sp.ang) * 0.24, 0.0, Math.cos(sp.ang) * 0.24);
      this.fracturedCrown.add(spire);

      if (sp.broken) {
        const splinter = new THREE.Mesh(floatSplinterGeo, shadedMat);
        splinter.position.set(Math.sin(sp.ang) * 0.28 + sp.cx * 0.65, sp.len + 0.14, Math.cos(sp.ang) * 0.24 + sp.cz * 0.6);
        splinter.scale.set(0.55, 1.75, 0.55);
        splinter.rotation.set(0.24, sp.ang, -0.18);
        this.fracturedCrown.add(splinter);
      }
    }
    s.head.add(this.fracturedCrown);

    // Subtle Fractured Night-Eclipse Dorsal Halo (`backMount`) framing the cowl silhouette
    this.nightHaloGroup.name = 'nightHaloGroup';
    this.nightHaloGroup.position.set(0, 0.42, -0.30);
    const haloArcGeo = trackGeo(new THREE.TorusGeometry(1.18, 0.026, 6, 18, Math.PI * 0.68));
    for (let i = 0; i < 3; i++) {
      const arc = new THREE.Mesh(haloArcGeo, this.haloMat);
      arc.rotation.z = (i / 3) * Math.PI * 2 + 0.18;
      this.nightHaloGroup.add(arc);
    }
    s.backMount.add(this.nightHaloGroup);

    // ---- 5. Billowing Multi-Panel Tattered Cloak (Dark Obsidian Outer + Starry Cosmic-Void GLSL Inner) ----
    const cape1OutGeo = trackGeo(buildClothSegmentGeo(1.06, 1.40, 0.90, MANTLE_OUTER, MANTLE_EDGE, {
      tattered: true, pleatDepth: 0.062, hemGlow: false,
    }));
    const cape2OutGeo = trackGeo(buildClothSegmentGeo(1.40, 1.84, 0.92, MANTLE_OUTER, MANTLE_EDGE, {
      tattered: true, pleatDepth: 0.080, hemGlow: false,
    }));
    const cape3OutGeo = trackGeo(buildClothSegmentGeo(1.84, 2.38, 1.06, MANTLE_OUTER, MANTLE_EDGE, {
      tattered: true, pleatDepth: 0.096, hemGlow: false,
    }));
    const cape1StarGeo = trackGeo(buildClothSegmentGeo(0.94, 1.26, 0.88, MANTLE_INNER_BASE, MANTLE_INNER_RIM, {
      tattered: true, pleatDepth: 0.052, hemGlow: true,
    }));
    const cape2StarGeo = trackGeo(buildClothSegmentGeo(1.26, 1.68, 0.90, MANTLE_INNER_BASE, MANTLE_INNER_RIM, {
      tattered: true, pleatDepth: 0.068, hemGlow: true,
    }));
    const cape3StarGeo = trackGeo(buildClothSegmentGeo(1.68, 2.20, 1.04, MANTLE_INNER_BASE, MANTLE_INNER_RIM, {
      tattered: true, pleatDepth: 0.084, hemGlow: true,
    }));

    const c1Star = new THREE.Mesh(cape1StarGeo, this.starCloakMat);
    c1Star.position.z = 0.025;
    const c2Star = new THREE.Mesh(cape2StarGeo, this.starCloakMat);
    c2Star.position.z = 0.028;
    const c3Star = new THREE.Mesh(cape3StarGeo, this.starCloakMat);
    c3Star.position.z = 0.032;

    s.cape1.add(new THREE.Mesh(cape1OutGeo, cloakOuterMat), c1Star);
    s.cape2.add(new THREE.Mesh(cape2OutGeo, cloakOuterMat), c2Star);
    s.cape3.add(new THREE.Mesh(cape3OutGeo, cloakOuterMat), c3Star);

    // ---- 6. Gaunt Articulated Primary Arms & Clawed Gothic Gauntlets (`shoulder -> elbow -> wrist`) ----
    const upperArmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.64, rx: 0.088, rz: 0.096 },
      { y: -0.42, rx: 0.110, rz: 0.118, frontCrest: 0.026 },
      { y: -0.20, rx: 0.126, rz: 0.134, sideFlare: 0.10 },
      { y: 0.02, rx: 0.112, rz: 0.118 },
    ], 8, CHARCOAL_PLATE, MOONLIT_RIM, { metallicSpec: 0.34 }));

    const forearmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.60, rx: 0.078, rz: 0.086, frontCrest: 0.028 },
      { y: -0.39, rx: 0.106, rz: 0.116, frontCrest: 0.040, backCrest: 0.042 },
      { y: -0.17, rx: 0.124, rz: 0.134, frontCrest: 0.036, backCrest: 0.054, sideFlare: 0.12 },
      { y: 0.02, rx: 0.098, rz: 0.104 },
    ], 8, ABYSS_IRON, MOONLIT_RIM, { metallicSpec: 0.36 }));

    const couterGeo = trackGeo(buildCurvedPlateGeo(0.20, 0.24, 0.096, 0.032, TARNISHED_SILVER, MOONLIT_RIM, {
      taperBot: 0.48, flareOut: 0.16, notchBot: 0.10,
    }));
    const elbowFinGeo = trackGeo(buildCurvedHornGeo(0.36, 0.034, 0, 0.04, -0.26, 6, 4, PALE_BONE_STEEL, MOONLIT_RIM));
    const gauntletHandGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.16, rx: 0.068, rz: 0.054 },
      { y: -0.07, rx: 0.086, rz: 0.074, frontCrest: 0.024 },
      { y: 0.02, rx: 0.078, rz: 0.070 },
    ], 6, TARNISHED_SILVER, MOONLIT_RIM, { metallicSpec: 0.40 }));
    const clawGeo = trackGeo(buildCurvedHornGeo(0.24, 0.020, 0, -0.02, 0.10, 5, 4, PALE_BONE_STEEL, MOONLIT_RIM));

    const populateArm = (shoulder: THREE.Group, elbow: THREE.Group, wrist: THREE.Group, side: -1 | 1): void => {
      shoulder.add(new THREE.Mesh(upperArmGeo, shadedMat));
      elbow.add(new THREE.Mesh(forearmGeo, shadedMat));
      const eCop = new THREE.Mesh(couterGeo, shadedMat);
      eCop.position.set(side * 0.075, 0.04, -0.06);
      eCop.rotation.y = side * Math.PI * 0.72;
      const eFin = new THREE.Mesh(elbowFinGeo, shadedMat);
      eFin.position.set(side * 0.06, -0.02, -0.11);
      eFin.rotation.x = -0.36;
      elbow.add(eCop, eFin);
      wrist.add(new THREE.Mesh(gauntletHandGeo, shadedMat));
      for (let i = -1; i <= 1; i++) {
        const cl = new THREE.Mesh(clawGeo, shadedMat);
        cl.position.set(i * 0.036, -0.14, 0.02);
        cl.rotation.x = Math.PI + 0.24;
        wrist.add(cl);
      }
    };
    populateArm(s.shoulderL, s.elbowL, s.wristL, 1);
    populateArm(s.shoulderR, s.elbowR, s.wristR, -1);

    // ---- 7. Primary Left Arm Equipment: Shattered Night-Blade / Runic Dagger & Glowing Singularity Reliquary ----
    this.shatteredDagger.name = 'shatteredNightDagger';
    this.shatteredDagger.position.set(0, -0.12, 0.06);
    this.shatteredDagger.rotation.set(Math.PI * 0.56, 0, 0);

    const dagGripGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.32, rx: 0.034, rz: 0.034 },
      { y: 0.0, rx: 0.040, rz: 0.040 },
    ], 6, ABYSS_IRON, MOONLIT_RIM));
    const dagGuardGeo = trackGeo(buildCurvedHornGeo(0.28, 0.030, 0.16, 0.04, 0, 5, 4, TARNISHED_SILVER, MOONLIT_RIM));
    // Lower jagged broken half of the Shattered Night-Blade
    const dagBaseBladeGeo = trackGeo(buildNightGreatswordGeo(0.92, 0.18, 0.042));
    const dagBaseVeinGeo = trackGeo(buildNightGreatswordVeinGeo(0.86, 0.018, 0.024));
    // Floating shattered tip shard suspended ahead of the break!
    const dagTipGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.0, rx: 0.072, rz: 0.022 },
      { y: 0.18, rx: 0.056, rz: 0.018, frontCrest: 0.010 },
      { y: 0.52, rx: 0.006, rz: 0.006 },
    ], 5, PALE_BONE_STEEL, MOONLIT_RIM));
    const dagTipGlowGeo = trackGeo(new THREE.OctahedronGeometry(0.052, 0));

    this.shatteredDagger.add(
      new THREE.Mesh(dagGripGeo, shadedMat),
      new THREE.Mesh(dagBaseBladeGeo, shadedMat),
      new THREE.Mesh(dagBaseVeinGeo, this.swordVeinMat),
    );
    for (const gs of [1, -1] as const) {
      const q = new THREE.Mesh(dagGuardGeo, shadedMat);
      q.scale.x = gs;
      q.rotation.z = -gs * 1.12;
      this.shatteredDagger.add(q);
    }
    this.shatteredTipShard.position.set(0, 1.06, 0);
    this.shatteredTipShard.add(
      new THREE.Mesh(dagTipGeo, shadedMat),
      new THREE.Mesh(dagTipGlowGeo, this.reliquaryGlowMat),
    );
    this.shatteredDagger.add(this.shatteredTipShard);

    // Ornate Gothic Singularity Reliquary hovering off the left wrist
    this.singularityReliquary.name = 'singularityReliquary';
    this.singularityReliquary.position.set(0.20, -0.06, 0.14);
    const relCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 12, 10)), voidCoreMat);
    this.reliquaryRingA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.20, 0.020, 6, 20)), this.reliquaryGlowMat);
    this.reliquaryRingB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.25, 0.015, 5, 18)), this.orbCrackMat);
    this.reliquaryRingB.rotation.set(Math.PI * 0.42, 0.34, 0);
    this.singularityReliquary.add(relCore, this.reliquaryRingA, this.reliquaryRingB);

    s.offhandMount.add(this.shatteredDagger, this.singularityReliquary);

    // ---- 8. Third Gaunt Skeletal-Armored Arm (`thirdShoulder -> thirdElbow -> thirdWrist -> nightTearOrb`) ----
    // Emerges organically from beneath the towering tattered left shoulder mantle on `skel.chest`!
    this.thirdShoulder.name = 'thirdShoulder';
    this.thirdElbow.name = 'thirdElbow';
    this.thirdWrist.name = 'thirdWrist';
    this.nightTearOrb.name = 'nightTearOrb';

    this.thirdShoulder.position.set(0.46, 0.44, -0.06);
    this.thirdElbow.position.set(0, -0.58, 0);
    this.thirdWrist.position.set(0, -0.54, 0);
    this.thirdShoulder.add(this.thirdElbow);
    this.thirdElbow.add(this.thirdWrist);
    s.chest.add(this.thirdShoulder);

    const thirdUpperGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.58, rx: 0.066, rz: 0.072 },
      { y: -0.36, rx: 0.082, rz: 0.088, frontCrest: 0.022 },
      { y: -0.14, rx: 0.096, rz: 0.102, sideFlare: 0.10 },
      { y: 0.02, rx: 0.084, rz: 0.090 },
    ], 7, ABYSS_IRON, VOID_RIM, { metallicSpec: 0.34 }));
    const thirdForeGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.54, rx: 0.058, rz: 0.064, frontCrest: 0.024 },
      { y: -0.32, rx: 0.080, rz: 0.088, frontCrest: 0.032, backCrest: 0.036 },
      { y: -0.12, rx: 0.092, rz: 0.100, backCrest: 0.044 },
      { y: 0.02, rx: 0.072, rz: 0.078 },
    ], 7, CHARCOAL_PLATE, MOONLIT_RIM, { metallicSpec: 0.38 }));
    const thirdElbowSpikeGeo = trackGeo(buildCurvedHornGeo(0.28, 0.026, 0, 0.03, -0.22, 6, 4, PALE_BONE_STEEL, MOONLIT_RIM));
    const thirdPalmGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.14, rx: 0.056, rz: 0.044 },
      { y: -0.06, rx: 0.072, rz: 0.062 },
      { y: 0.02, rx: 0.064, rz: 0.056 },
    ], 6, PALE_BONE_STEEL, MOONLIT_RIM));
    const thirdClawGeo = trackGeo(buildCurvedHornGeo(0.26, 0.016, 0, -0.02, 0.12, 5, 4, PALE_BONE_STEEL, MOONLIT_RIM));

    this.thirdShoulder.add(new THREE.Mesh(thirdUpperGeo, shadedMat));
    this.thirdElbow.add(new THREE.Mesh(thirdForeGeo, shadedMat));
    const tElSp = new THREE.Mesh(thirdElbowSpikeGeo, shadedMat);
    tElSp.position.set(0.04, 0.0, -0.08);
    this.thirdElbow.add(tElSp);
    this.thirdWrist.add(new THREE.Mesh(thirdPalmGeo, shadedMat));
    for (let i = -2; i <= 2; i++) {
      const fClaw = new THREE.Mesh(thirdClawGeo, shadedMat);
      fClaw.position.set(i * 0.024, -0.12, 0.02);
      fClaw.rotation.x = Math.PI + 0.34;
      fClaw.rotation.z = -i * 0.10;
      this.thirdWrist.add(fClaw);
    }

    // Orbiting Fractured Night-Tear Orb gripped/channeled by the 3rd skeletal-armored hand!
    this.nightTearOrb.position.set(0, -0.32, 0.16);
    const orbCoreMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 14, 12)), voidCoreMat);
    const orbCrackMesh = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.188, 0.020, 6, 20)), this.orbCrackMat);
    orbCrackMesh.rotation.set(0.32, -0.26, 0);
    this.nightTearRingA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.30, 0.022, 6, 24)), this.orbCrackMat);
    this.nightTearRingB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.38, 0.016, 5, 22)), this.reliquaryGlowMat);
    this.nightTearRingB.rotation.set(Math.PI * 0.38, 0.45, 0);
    const orbShardGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.054, 0), PALE_BONE_STEEL, MOONLIT_RIM));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sh = new THREE.Mesh(orbShardGeo, shadedMat);
      sh.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0);
      sh.rotation.z = a;
      this.nightTearRingA.add(sh);
    }
    this.nightTearOrb.add(orbCoreMesh, orbCrackMesh, this.nightTearRingA, this.nightTearRingB);
    this.thirdWrist.add(this.nightTearOrb);

    // ---- 9. Primary Right Arm Weapon: Colossal ~5.5-Block Chipped & Rune-Engraved Night-Greatsword (`weaponMount`) ----
    // Pommel (-1.35..-1.00) + two-handed wrapped grip (-1.00..+0.08) + crooked gothic crossguard (+0.08)
    // + colossal chipped rune-engraved blade (+0.08..+4.18) = 5.53 blocks total span!
    this.greatswordGroup.name = 'nightGreatsword';
    this.greatswordGroup.position.set(0, -0.06, 0.06);

    const gripGeo = trackGeo(buildLoftedArmorGeo([
      { y: -1.04, rx: 0.056, rz: 0.052 },
      { y: -0.52, rx: 0.050, rz: 0.048 },
      { y: 0.08, rx: 0.066, rz: 0.060, frontCrest: 0.020 },
    ], 8, ABYSS_IRON, MOONLIT_RIM, { metallicSpec: 0.30 }));
    const gripBandGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.066, 0.016, 6, 12), TARNISHED_SILVER, MOONLIT_RIM));
    const pommelGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.145, 0), TARNISHED_SILVER, MOONLIT_RIM));
    const pommelSpikeGeo = trackGeo(bakeSculptedGeo(new THREE.ConeGeometry(0.062, 0.34, 5), PALE_BONE_STEEL, MOONLIT_RIM));
    const quillonGeo = trackGeo(buildCurvedHornGeo(0.76, 0.062, 0.38, 0.14, 0.06, 8, 5, TARNISHED_SILVER, MOONLIT_RIM));
    const guardCollarGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(0.24, 0), CHARCOAL_PLATE, MOONLIT_RIM));

    const bladeGeo = trackGeo(buildNightGreatswordGeo(4.10, 0.54, 0.125));
    const veinFrontGeo = trackGeo(buildNightGreatswordVeinGeo(4.02, 0.055, 0.068));
    const veinBackGeo = trackGeo(buildNightGreatswordVeinGeo(4.02, -0.055, -0.068));
    const edgeRGeo = trackGeo(buildNightGreatswordEdgeGeo(4.10, 0.54, 1));
    const edgeLGeo = trackGeo(buildNightGreatswordEdgeGeo(4.10, 0.54, -1));

    this.greatswordGroup.add(new THREE.Mesh(gripGeo, shadedMat));
    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(gripBandGeo, shadedMat);
      band.position.set(0, -0.92 + i * 0.28, 0);
      band.rotation.x = Math.PI * 0.5;
      this.greatswordGroup.add(band);
    }
    const pommel = new THREE.Mesh(pommelGeo, shadedMat);
    pommel.position.set(0, -1.08, 0);
    pommel.scale.set(0.84, 1.25, 0.84);
    const pommelSpk = new THREE.Mesh(pommelSpikeGeo, shadedMat);
    pommelSpk.position.set(0, -1.26, 0);
    pommelSpk.rotation.x = Math.PI;

    const guardCollar = new THREE.Mesh(guardCollarGeo, shadedMat);
    guardCollar.position.set(0, 0.08, 0);
    guardCollar.scale.set(1.35, 0.88, 0.72);
    for (const gs of [1, -1] as const) {
      const q = new THREE.Mesh(quillonGeo, shadedMat);
      q.position.set(gs * 0.12, 0.08, 0);
      q.scale.x = gs;
      q.rotation.z = -gs * 1.18;
      this.greatswordGroup.add(q);
    }

    // Hollow dark-core void ring orbiting the gothic crossguard ricasso
    this.swordHiltRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.026, 6, 22)), this.swordVeinMat);
    this.swordHiltRing.position.set(0, 0.14, 0);

    const bladeMesh = new THREE.Mesh(bladeGeo, shadedMat);
    bladeMesh.position.set(0, 0.08, 0);
    const veinFront = new THREE.Mesh(veinFrontGeo, this.swordVeinMat);
    veinFront.position.set(0, 0.08, 0);
    const veinBack = new THREE.Mesh(veinBackGeo, this.swordVeinMat);
    veinBack.position.set(0, 0.08, 0);
    const edgeR = new THREE.Mesh(edgeRGeo, this.swordEdgeMat);
    edgeR.position.set(0, 0.08, 0);
    const edgeL = new THREE.Mesh(edgeLGeo, this.swordEdgeMat);
    edgeL.position.set(0, 0.08, 0);

    // 4-point HDR astral star-glint at the ricasso during telegraphs & Phase-2 ascension
    const gH = new THREE.Mesh(trackGeo(buildVoidGlintGeo(2.9, 0.26)), this.glintMat);
    const gV = new THREE.Mesh(trackGeo(buildVoidGlintGeo(2.4, 0.22)), this.glintMat);
    gV.rotation.z = Math.PI * 0.5;
    this.voidGlint.add(gH, gV);
    this.voidGlint.position.set(0, 0.22, 0.20);
    this.voidGlint.scale.setScalar(0.001);
    this.voidGlint.visible = false;

    // Live world-space trail markers spanning from ricasso to colossal Night-Greatsword tip
    this.trailBase.position.set(0, 0.45, 0);
    this.trailTip.position.set(0, 4.16, 0);

    this.greatswordGroup.add(
      pommel, pommelSpk, guardCollar, this.swordHiltRing,
      bladeMesh, veinFront, veinBack, edgeR, edgeL,
      this.voidGlint, this.trailBase, this.trailTip,
    );
    s.weaponMount.add(this.greatswordGroup);

    // ---- Golden Vulnerability Fracture Halo (posture-broken / stagger-break indicator on chest) ----
    this.staggerFractureHalo.name = 'staggerFractureHalo';
    this.staggerFractureHalo.position.set(0, 1.02, 0.44);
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

    // Live world-space pitch-black obsidian core + astral-indigo/crimson-violet HDR rim trail ribbon (<= 1.8)
    this.trail = new WeaponTrailRibbon(scene, [0.02, 0.01, 0.06], [1.04, 0.50, 1.74], 28, 0.34);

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
    const speedK = clamp(this.moveSpeed / 5.4, 0, 1);
    this.stridePhase += step * (2.4 + speedK * 6.4);

    this.group.visible = true;
    this.group.position.set(this.curX, this.curY, this.curZ);
    this.group.rotation.y = this.curYaw;

    const p2Target = this._phase >= 2 ? 1 : 0;
    this.phase2Blend = lerp(this.phase2Blend, p2Target, step > 0 ? 1 - Math.exp(-5 * step) : 1);
    const p2 = this.phase2Blend;
    const lowHpRage = clamp(1 - this._hp / this._maxHp, 0, 1);

    const p = this.pose;
    const breath = Math.sin(time * 2.1);
    const stride = Math.sin(this.stridePhase);
    const strideCos = Math.cos(this.stridePhase);

    // ---- Default Pose (`atkState = 0`): Gaunt Coiled Nightlord Gothic Wraith Poise ----
    p.directRigRy = false;
    p.rigY = 0.05 + Math.abs(stride) * speedK * 0.08 + p2 * 0.24 + breath * 0.028;
    p.rigRx = 0.05 + speedK * 0.14;
    p.rigRy = 0;
    p.rigRz = -stride * speedK * 0.06;

    p.pelvisDrop = -0.10 - speedK * 0.05 + breath * 0.015;
    p.pelvisRx = 0.08 + speedK * 0.09;
    p.pelvisRy = -0.24 + stride * speedK * 0.20;
    p.pelvisRz = 0.04 - stride * speedK * 0.05;

    p.spineRx = 0.11 + speedK * 0.07 + breath * 0.022;
    p.spineRy = -0.15 - stride * speedK * 0.12;
    p.spineRz = -0.03;

    p.chestRx = 0.09 + speedK * 0.05 - breath * 0.025;
    p.chestRy = -0.26 - stride * speedK * 0.14;
    p.chestRz = 0.03;

    p.headRx = -0.14 - speedK * 0.08 + breath * 0.026;
    p.headRy = 0.44;
    p.headRz = -0.05;

    // Primary Right Arm: Colossal Night-Greatsword poised diagonally across right flank with bent elbow
    p.shRRx = -0.24 + stride * speedK * 0.18 + breath * 0.04;
    p.shRRy = -0.24;
    p.shRRz = -0.34 - speedK * 0.10;
    p.elRRx = -0.84 - breath * 0.04 - speedK * 0.08;
    p.elRRz = 0.16;
    p.wrRRx = 0.12;
    p.wrRRy = -0.14;
    p.wrRRz = 0.16;
    p.weaponRx = 2.02 + breath * 0.03;
    p.weaponRy = 0.12;
    p.weaponRz = 0.34;

    // Primary Left Arm: Shattered Night-Blade & Singularity Reliquary held in guarded wraith poise
    p.shLRx = -0.48 - stride * speedK * 0.24 - breath * 0.05;
    p.shLRy = 0.36;
    p.shLRz = 0.38 + speedK * 0.16;
    p.elLRx = -0.92 + stride * speedK * 0.16;
    p.elLRz = -0.24;
    p.wrLRx = -0.16;
    p.wrLRy = -0.18;
    p.wrLRz = 0.18;

    // Gaunt staggered footing -> gliding gothic stride
    const strideHipL = -0.34 + stride * 0.64;
    const strideKneeL = 0.44 + Math.max(0, -strideCos) * 0.56 + Math.max(0, stride) * 0.18;
    const strideHipR = 0.18 - stride * 0.64;
    const strideKneeR = 0.36 + Math.max(0, strideCos) * 0.56 + Math.max(0, -stride) * 0.18;

    p.hipLRx = lerp(-0.36, strideHipL, speedK);
    p.hipLRy = 0.20 * (1 - speedK * 0.5);
    p.hipLRz = 0.14 + Math.max(0, stride) * speedK * 0.10;
    p.kneeLRx = lerp(0.50, strideKneeL, speedK);
    p.ankleLRx = lerp(-0.14, -0.06 + Math.max(0, -stride) * 0.32, speedK);

    p.hipRRx = lerp(0.18, strideHipR, speedK);
    p.hipRRy = -0.22 * (1 - speedK * 0.5);
    p.hipRRz = -0.12 - Math.max(0, -stride) * speedK * 0.10;
    p.kneeRRx = lerp(0.38, strideKneeR, speedK);
    p.ankleRRx = lerp(-0.22, -0.06 + Math.max(0, stride) * 0.32, speedK);

    p.capeLift = 0.32 + speedK * 0.58 + p2 * 0.24;
    p.capeWaveAmp = 0.11 + speedK * 0.12 + p2 * 0.06;

    // Default 3rd skeletal-armored arm pose: poised sinuously forward beneath the tattered mantle cradling the Night-Tear Orb
    let thirdShRx = -0.62 + Math.sin(time * 2.2) * 0.08;
    let thirdShRy = 0.24 + Math.cos(time * 1.8) * 0.08;
    let thirdShRz = 0.48 + p2 * 0.14;
    let thirdElRx = -1.04 + Math.sin(time * 2.5) * 0.06;
    let thirdWrRx = -0.22;
    let orbScale = 1.0 + p2 * 0.26 + Math.sin(time * 3.4) * 0.05;

    let stiffness = 18;
    let energyBoost = 1.0 + p2 * 0.38 + lowHpRage * 0.16;
    let haloSpeed = 1.1 + p2 * 1.8;
    let orbSpinSpeed = 2.4 + p2 * 2.8;
    let showGlint = false;
    let glintScale = 1.0;
    let emitTrail = false;

    switch (this._atkState) {
      case 1: {
        // 1 = Night-Cleaver Lunge: deep coiled windup -> explosive Night-Greatsword thrust/cleave + 3rd-arm orb flare!
        const dur = 0.88;
        const c = strikeSnapCurve(clamp(this.atkTimer / dur, 0, 1), 0.36, 0.70, 0.15);
        const w = c.windup;
        const sSnap = c.strike;
        stiffness = c.isSwinging ? 28 : 20;

        p.rigY = lerp(0.04, 0.30 + p2 * 0.14, clamp(sSnap, 0, 1));
        p.rigRx = lerp(0.16 * w, 0.44, clamp(sSnap, 0, 1));
        p.pelvisDrop = lerp(-0.28 * w, -0.12, clamp(sSnap, 0, 1));
        p.pelvisRx = lerp(0.24 * w, 0.30, clamp(sSnap, 0, 1));
        p.pelvisRy = lerp(-0.62 * w, 0.42, clamp(sSnap, 0, 1));
        p.spineRx = lerp(0.24 * w, 0.20, clamp(sSnap, 0, 1));
        p.spineRy = lerp(-0.40 * w, 0.28, clamp(sSnap, 0, 1));
        p.chestRx = lerp(0.20 * w, 0.18, clamp(sSnap, 0, 1));
        p.chestRy = lerp(-0.54 * w, 0.40, clamp(sSnap, 0, 1));
        p.headRx = lerp(-0.32 * w, -0.42, clamp(sSnap, 0, 1));
        p.headRy = lerp(0.86 * w, -0.52, clamp(sSnap, 0, 1));

        p.shRRx = lerp(0.74 * w, -1.48, sSnap);
        p.shRRy = lerp(-0.34 * w, 0.20, clamp(sSnap, 0, 1));
        p.shRRz = lerp(-0.50 * w, -0.12, clamp(sSnap, 0, 1));
        p.elRRx = lerp(-1.18 * w, -0.20, clamp(sSnap, 0, 1));
        p.weaponRx = lerp(1.90, 3.12, clamp(sSnap, 0, 1));
        p.weaponRz = lerp(0.22, -0.06, clamp(sSnap, 0, 1));

        p.shLRx = lerp(-0.74 * w, 0.96, clamp(sSnap, 0, 1));
        p.shLRz = lerp(0.44, 0.78, clamp(sSnap, 0, 1));
        p.elLRx = lerp(-1.12, -0.46, clamp(sSnap, 0, 1));

        // 3rd skeletal arm thrusts the Night-Tear Orb forward on snap
        thirdShRx = lerp(-0.36, -1.62, clamp(sSnap, 0, 1));
        thirdShRz = lerp(0.42, 0.94, clamp(sSnap, 0, 1));
        thirdElRx = lerp(-1.26, -0.42, clamp(sSnap, 0, 1));
        orbScale = 1.18 + c.impactPulse * 0.36;

        p.hipLRx = lerp(-0.74 * w, -0.62, clamp(sSnap, 0, 1));
        p.kneeLRx = lerp(0.90 * w + 0.38 * (1 - w), 0.78, clamp(sSnap, 0, 1));
        p.ankleLRx = lerp(-0.20, -0.14, clamp(sSnap, 0, 1));
        p.hipRRx = lerp(0.32 * w, 0.84, clamp(sSnap, 0, 1));
        p.kneeRRx = lerp(0.88 * w + 0.32 * (1 - w), 0.26, clamp(sSnap, 0, 1));
        p.ankleRRx = lerp(-0.24, 0.44, clamp(sSnap, 0, 1));

        p.capeLift = lerp(0.52, 1.32, clamp(sSnap, 0, 1));
        p.capeWaveAmp = 0.22;
        energyBoost = 1.56 + w * 0.28 + c.impactPulse * 0.40;
        haloSpeed = 3.4 + p2 * 2.2;
        orbSpinSpeed = 6.8 + p2 * 3.2;
        showGlint = w > 0.28 && sSnap < 0.88;
        glintScale = 0.96 + w * 0.58 + c.impactPulse * 0.44;
        emitTrail = c.isSwinging || (this.atkTimer >= 0.28 && this.atkTimer <= 0.84);
        break;
      }
      case 2: {
        // 2 = Abyssal Twin-Blade Cyclone: 360-deg greatsword + shattered night-blade spin + live circular trail
        const c = strikeSnapCurve(clamp(this.atkTimer / 0.72, 0, 1), 0.14, 0.84, 0.13);
        const w = c.windup;
        const sSnap = c.strike;
        const spinRate = this.atkTimer < 0.09 ? -3.2 : (17.2 + p2 * 4.6);
        this.spinAngle += step * spinRate;
        stiffness = 28;

        p.directRigRy = true;
        p.rigY = lerp(0.12, 0.42 + p2 * 0.16, clamp(sSnap, 0, 1));
        p.rigRx = 0.16;
        p.rigRy = this.spinAngle;
        p.rigRz = lerp(-0.15 * w, 0.24, clamp(sSnap, 0, 1));

        p.pelvisDrop = -0.14;
        p.pelvisRx = 0.16;
        p.pelvisRy = lerp(-0.58 * w, 0.50, clamp(sSnap, 0, 1));
        p.spineRx = 0.14;
        p.spineRy = lerp(-0.42 * w, 0.38, clamp(sSnap, 0, 1));
        p.chestRx = 0.16;
        p.chestRy = lerp(-0.58 * w, 0.56, clamp(sSnap, 0, 1));
        p.headRx = -0.16;
        p.headRy = -0.28;

        p.shRRx = lerp(-0.42, -1.16, clamp(sSnap, 0, 1));
        p.shRRy = lerp(-0.48, 0.40, clamp(sSnap, 0, 1));
        p.shRRz = lerp(-0.76, -1.36, clamp(sSnap, 0, 1));
        p.elRRx = lerp(-0.98, -0.32, clamp(sSnap, 0, 1));
        p.weaponRx = lerp(1.96, 2.62, clamp(sSnap, 0, 1));
        p.weaponRz = -0.50;

        // Left arm sweeps shattered night-blade wide in counter-arc
        p.shLRx = -0.96;
        p.shLRz = 1.24;
        p.elLRx = -0.44;

        // 3rd arm flares outward aloft centering the gravity well during cyclone
        thirdShRx = -1.86;
        thirdShRz = 0.88;
        thirdElRx = -0.52;
        orbScale = 1.28 + p2 * 0.24;

        p.hipLRx = -0.48;
        p.kneeLRx = 0.72;
        p.ankleLRx = -0.10;
        p.hipRRx = 0.28;
        p.kneeRRx = 0.60;
        p.ankleRRx = 0.18;

        p.capeLift = 1.26;
        p.capeWaveAmp = 0.26;
        energyBoost = 1.72 + p2 * 0.34;
        haloSpeed = 5.4 + p2 * 2.6;
        orbSpinSpeed = 9.2 + p2 * 4.0;
        showGlint = this.atkTimer < 0.28;
        glintScale = 1.08 + w * 0.48;
        emitTrail = this.atkTimer >= 0.08;
        break;
      }
      case 3: {
        // 3 = Gravity Implosion / Sky-Rend Leap: aerial vault arching spine back while 3rd arm thrusts Night-Tear Orb skyward -> plunge slam!
        const riseU = smoothstep(0, 1, clamp(this.atkTimer / 0.32, 0, 1));
        const descC = strikeSnapCurve(clamp((this.atkTimer - 0.68) / 0.46, 0, 1), 0.22, 0.72, 0.14);
        const descending = this.atkTimer >= 0.68;
        const pulse = 0.5 + 0.5 * Math.sin(time * 18);
        stiffness = descending ? 26 : 20;

        const apexY = lerp(0.48, 1.34, riseU) + p2 * 0.18;
        p.rigY = descending ? lerp(apexY, 0.06, clamp(descC.strike, 0, 1)) : apexY;
        p.rigRx = descending ? lerp(-0.20, 0.28, clamp(descC.strike, 0, 1)) : lerp(0.0, -0.20, riseU);

        p.pelvisDrop = descending ? lerp(-0.04, -0.28, clamp(descC.strike, 0, 1)) : -0.04;
        p.pelvisRx = descending ? lerp(-0.16, 0.24, clamp(descC.strike, 0, 1)) : -0.16 * riseU;
        p.pelvisRy = descending ? lerp(-0.26, 0.34, clamp(descC.strike, 0, 1)) : -0.26 * riseU;
        p.spineRx = descending ? lerp(-0.22, 0.22, clamp(descC.strike, 0, 1)) : -0.22 * riseU;
        p.chestRx = descending ? lerp(-0.28, 0.24, clamp(descC.strike, 0, 1)) : -0.28 * riseU;
        p.chestRy = descending ? lerp(-0.42, 0.38, clamp(descC.strike, 0, 1)) : -0.42 * riseU;
        p.headRx = descending ? lerp(-0.24, -0.16, clamp(descC.strike, 0, 1)) : -0.28 * riseU;
        p.headRy = descending ? lerp(0.44, -0.32, clamp(descC.strike, 0, 1)) : 0.44 * riseU;

        p.shRRx = descending ? lerp(-2.72, -0.48, descC.strike) : lerp(-0.62, -2.72, riseU);
        p.shRRy = -0.20;
        p.shRRz = descending ? lerp(-0.34, -0.18, clamp(descC.strike, 0, 1)) : -0.34;
        p.elRRx = descending ? lerp(-0.58, -0.26, clamp(descC.strike, 0, 1)) : lerp(-0.84, -0.58, riseU);
        p.weaponRx = descending ? lerp(3.16, 3.48, clamp(descC.strike, 0, 1)) : lerp(2.12, 3.16, riseU);
        p.weaponRz = 0.08;

        p.shLRx = descending ? lerp(-1.90, -0.44, clamp(descC.strike, 0, 1)) : lerp(-0.48, -1.90, riseU);
        p.shLRz = lerp(0.42, 0.98, riseU);
        p.elLRx = -0.60;

        // 3rd skeletal arm lifts the Fractured Night-Tear Orb high overhead to invoke gravity collapse
        thirdShRx = descending ? lerp(-2.58, -0.82, clamp(descC.strike, 0, 1)) : lerp(-0.68, -2.58, riseU);
        thirdShRz = lerp(0.48, 0.84, riseU);
        thirdElRx = descending ? lerp(-0.42, -0.78, clamp(descC.strike, 0, 1)) : lerp(-1.04, -0.42, riseU);
        orbScale = 1.24 + riseU * 0.44 + pulse * 0.14;

        p.hipLRx = descending ? lerp(-0.88, -0.66, clamp(descC.strike, 0, 1)) : lerp(-0.36, -0.88, riseU);
        p.kneeLRx = descending ? lerp(1.30, 0.96, clamp(descC.strike, 0, 1)) : lerp(0.50, 1.30, riseU);
        p.ankleLRx = descending ? lerp(0.42, -0.18, clamp(descC.strike, 0, 1)) : 0.42 * riseU;

        p.hipRRx = descending ? lerp(0.28, -0.42, clamp(descC.strike, 0, 1)) : lerp(0.18, 0.28, riseU);
        p.kneeRRx = descending ? lerp(0.58, 0.86, clamp(descC.strike, 0, 1)) : lerp(0.38, 0.58, riseU);
        p.ankleRRx = descending ? lerp(0.38, -0.16, clamp(descC.strike, 0, 1)) : 0.38 * riseU;

        p.capeLift = 0.90 + riseU * 0.44;
        p.capeWaveAmp = 0.22;
        energyBoost = 1.66 + riseU * 0.46;
        haloSpeed = 3.8 + riseU * 3.0;
        orbSpinSpeed = 8.4 + riseU * 4.2;
        showGlint = !descending || descC.strike < 0.65;
        glintScale = 1.02 + riseU * 0.70 + pulse * 0.22;
        emitTrail = (this.atkTimer >= 0.14 && this.atkTimer <= 0.44) || (descending && descC.isSwinging);
        break;
      }
      case 4: {
        // 4 = Cinematic 3-Phase Phase-2 Shape of Night Awakening Roar:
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

          // Arms pulled tight inward coiling astral-void energy
          p.shRRx = lerp(-0.30, -0.56, crouchU);
          p.shRRy = -0.34;
          p.shRRz = lerp(-0.34, -0.14, crouchU);
          p.elRRx = lerp(-0.86, -1.22, crouchU);
          p.weaponRx = 1.92;
          p.weaponRz = 0.42;

          p.shLRx = lerp(-0.48, -0.76, crouchU);
          p.shLRy = 0.46;
          p.shLRz = lerp(0.36, 0.14, crouchU);
          p.elLRx = lerp(-0.90, -1.26, crouchU);
          p.elLRz = -0.28;

          // 3rd skeletal arm curled tight inward hugging Night-Tear Orb before eruption
          thirdShRx = lerp(-0.32, 0.14, crouchU);
          thirdShRy = lerp(0.24, -0.22, crouchU);
          thirdShRz = lerp(0.46, 0.18, crouchU);
          thirdElRx = lerp(-0.88, -1.30, crouchU);
          thirdWrRx = 0.14;
          orbScale = lerp(1.0, 0.86, crouchU);

          // Deeply coiled crouch knees
          p.hipLRx = lerp(-0.48, -0.82, crouchU);
          p.hipLRz = 0.16;
          p.kneeLRx = lerp(0.56, 1.14, crouchU);
          p.ankleLRx = -0.26;
          p.hipRRx = lerp(-0.32, -0.74, crouchU);
          p.hipRRz = -0.14;
          p.kneeRRx = lerp(0.48, 1.10, crouchU);
          p.ankleRRx = -0.24;

          p.capeLift = 0.20;
          p.capeWaveAmp = 0.12;
          energyBoost = 1.48 + crouchU * 0.42;
          haloSpeed = 3.2 + crouchU * 2.4;
          orbSpinSpeed = 6.2;
          showGlint = true;
          glintScale = 0.74 + crouchU * 0.48;
          emitTrail = false;
        } else if (this.atkTimer <= 1.35) {
          const roarU = clamp((this.atkTimer - 0.24) / 0.34, 0, 1);
          const surge = easeOutBack(roarU, 1.9);
          const roarTremor = Math.sin(time * 42) * 0.032 + Math.sin(time * 63) * 0.018;
          stiffness = roarU < 0.9 ? 28 : 22;

          p.rigY = Math.max(0.2, surge * 1.62) + Math.sin(time * 3.0) * 0.09;
          p.rigRx = lerp(0.22, -0.14, clamp(surge, 0, 1.15));
          p.rigRz = -0.05;

          p.pelvisDrop = lerp(-0.54, 0, clamp(surge, 0, 1));
          p.pelvisRx = lerp(0.24, -0.16, clamp(surge, 0, 1.12));
          p.pelvisRy = 0.20;
          p.spineRx = lerp(0.28, -0.26, clamp(surge, 0, 1.12)) + roarTremor * 0.6;
          p.spineRy = -0.18;
          p.chestRx = lerp(0.36, -0.40, clamp(surge, 0, 1.14)) + roarTremor;
          p.chestRy = -0.26;
          p.headRx = lerp(0.22, -0.54, clamp(surge, 0, 1.15)) + roarTremor * 1.35;
          p.headRy = 0.18 + roarTremor * 0.5;

          // Arms flung wide/skyward with bent athletic elbows (zero T-pose!)
          p.shRRx = lerp(-0.56, -2.56, clamp(surge, 0, 1.12));
          p.shRRy = -0.20;
          p.shRRz = lerp(-0.14, -0.56, clamp(surge, 0, 1.10));
          p.elRRx = lerp(-1.22, -0.66, clamp(surge, 0, 1));
          p.weaponRx = lerp(1.92, 3.06, clamp(surge, 0, 1));
          p.weaponRz = -0.24;

          p.shLRx = lerp(-0.76, -2.08, clamp(surge, 0, 1.12)) + Math.sin(time * 3.6) * 0.07;
          p.shLRy = 0.30;
          p.shLRz = lerp(0.14, 0.72, clamp(surge, 0, 1.10));
          p.elLRx = lerp(-1.26, -0.64, clamp(surge, 0, 1));
          p.elLRz = -0.22;

          // 3rd skeletal arm flung skyward unleashing the surging Night-Tear Orb!
          thirdShRx = lerp(0.14, -1.96, clamp(surge, 0, 1.10)) + Math.sin(time * 4.4) * 0.10;
          thirdShRy = 0.44;
          thirdShRz = lerp(0.18, 0.94, clamp(surge, 0, 1.08));
          thirdElRx = lerp(-1.30, -0.56, clamp(surge, 0, 1));
          thirdWrRx = -0.38;
          orbScale = lerp(0.86, 1.62, clamp(surge, 0, 1.08)) + Math.sin(time * 6.8) * 0.12;

          // Iconic hovering Nightlord legs: left knee tucked sharply high, right leg extended
          p.hipLRx = lerp(-0.82, -0.96, clamp(surge, 0, 1.06));
          p.hipLRz = 0.16;
          p.kneeLRx = lerp(1.14, 1.44, clamp(surge, 0, 1.04));
          p.ankleLRx = 0.48;

          p.hipRRx = lerp(-0.74, 0.28, clamp(surge, 0, 1.08));
          p.hipRRz = -0.10;
          p.kneeRRx = lerp(1.10, 0.29, clamp(surge, 0, 1));
          p.ankleRRx = 0.42;

          p.capeLift = lerp(0.20, 1.26, clamp(surge, 0, 1)) + Math.sin(time * 8.6) * 0.18;
          p.capeWaveAmp = 0.28;
          energyBoost = 2.02 + roarU * 0.16;
          haloSpeed = 5.8;
          orbSpinSpeed = 11.2;
          showGlint = true;
          glintScale = 1.44 + Math.sin(time * 14) * 0.22;
          emitTrail = false;
        } else {
          const settleU = easeInOutCubic(smoothstep(1.35, 1.90, this.atkTimer));
          const surgeSnap = strikeSnapCurve(clamp((this.atkTimer - 1.72) / 0.68, 0, 1), 0.36, 0.78, 0.15);
          const surgeActive = this.atkTimer >= 1.72 && this.atkTimer <= 2.75;
          stiffness = 20;

          p.rigY = lerp(1.62, 0.46, settleU) + Math.sin(time * 2.8) * 0.08 + (surgeActive ? surgeSnap.strike * 0.18 : 0);
          p.rigRx = lerp(-0.14, 0.06, settleU);
          p.rigRz = -0.04;

          p.pelvisDrop = lerp(0, -0.14, settleU);
          p.pelvisRx = lerp(-0.16, 0.08, settleU);
          p.pelvisRy = lerp(0.20, -0.22, settleU);
          p.spineRx = lerp(-0.26, 0.08, settleU);
          p.spineRy = -0.16;
          p.chestRx = lerp(-0.40, 0.08, settleU) - (surgeActive ? surgeSnap.strike * 0.09 : 0);
          p.chestRy = lerp(-0.26, -0.26, settleU) + (surgeActive ? surgeSnap.strike * 0.36 : 0);
          p.headRx = lerp(-0.54, -0.16, settleU);
          p.headRy = lerp(0.18, 0.36, settleU);

          p.shRRx = lerp(-2.56, -0.58, settleU) - (surgeActive ? surgeSnap.strike * 0.36 : 0);
          p.shRRy = -0.22;
          p.shRRz = lerp(-0.56, -0.40, settleU);
          p.elRRx = lerp(-0.66, -0.78, settleU);
          p.weaponRx = lerp(3.06, 2.24, settleU);
          p.weaponRz = lerp(-0.24, 0.26, settleU);

          p.shLRx = lerp(-2.08, -0.70, settleU) + Math.sin(time * 3.2) * 0.06;
          p.shLRy = 0.34;
          p.shLRz = lerp(0.72, 0.48, settleU);
          p.elLRx = lerp(-0.64, -0.82, settleU);
          p.elLRz = -0.22;

          thirdShRx = lerp(-1.96, -0.78, settleU) + Math.sin(time * 3.6) * 0.08;
          thirdShRy = lerp(0.44, 0.32, settleU);
          thirdShRz = lerp(0.94, 0.64, settleU);
          thirdElRx = lerp(-0.56, -0.82, settleU);
          thirdWrRx = lerp(-0.38, -0.20, settleU);
          orbScale = lerp(1.62, 1.24, settleU);

          p.hipLRx = lerp(-0.96, -0.48, settleU);
          p.hipLRz = 0.15;
          p.kneeLRx = lerp(1.44, 0.68, settleU);
          p.ankleLRx = lerp(0.48, 0.08, settleU);

          p.hipRRx = lerp(0.28, 0.18, settleU);
          p.hipRRz = -0.11;
          p.kneeRRx = lerp(0.29, 0.44, settleU);
          p.ankleRRx = lerp(0.42, 0.06, settleU);

          p.capeLift = lerp(1.24, 0.64, settleU) + Math.sin(time * 7.2) * 0.10;
          p.capeWaveAmp = 0.18;
          energyBoost = lerp(1.98, 1.56, settleU);
          haloSpeed = lerp(5.8, 3.6, settleU);
          orbSpinSpeed = lerp(11.0, 6.8, settleU);
          showGlint = settleU < 0.65 || surgeActive;
          glintScale = lerp(1.34, 0.96, settleU);
          emitTrail = surgeActive && surgeSnap.isSwinging;
        }
        break;
      }
      case 5: {
        // 5 = Heolstor Sky-Rift Cataclysm: levitating coil -> twin-arc greatsword & shattered-blade X-cleave + 3rd arm rift gesture
        const surge = 0.5 + 0.5 * Math.sin(time * 12);
        const slash1Active = this.atkTimer >= 0.30 && this.atkTimer < 0.76;
        const slash2Active = this.atkTimer >= 0.76;
        const arc1 = strikeSnapCurve(clamp((this.atkTimer - 0.30) / 0.46, 0, 1), 0.22, 0.74, 0.15);
        const arc2 = strikeSnapCurve(clamp((this.atkTimer - 0.76) / 0.48, 0, 1), 0.20, 0.74, 0.16);
        stiffness = (slash1Active && arc1.isSwinging) || (slash2Active && arc2.isSwinging) ? 28 : 20;

        p.rigY = 1.04 + Math.sin(time * 4.0) * 0.10 + p2 * 0.18;
        p.rigRx = slash2Active
          ? lerp(0.18, 0.28, clamp(arc2.strike, 0, 1))
          : slash1Active
            ? lerp(-0.14, 0.22, clamp(arc1.strike, 0, 1))
            : -0.14;

        p.pelvisDrop = 0;
        p.pelvisRx = -0.06;
        p.pelvisRy = slash2Active
          ? lerp(0.46, -0.52, clamp(arc2.strike, 0, 1))
          : slash1Active
            ? lerp(-0.48, 0.46, clamp(arc1.strike, 0, 1))
            : -0.36;
        p.spineRx = slash1Active || slash2Active ? 0.18 : -0.15;
        p.chestRx = slash1Active || slash2Active ? 0.22 : -0.20;
        p.chestRy = slash2Active
          ? lerp(0.58, -0.62, clamp(arc2.strike, 0, 1))
          : slash1Active
            ? lerp(-0.58, 0.58, clamp(arc1.strike, 0, 1))
            : -0.44;
        p.headRx = -0.22;
        p.headRy = slash2Active
          ? lerp(-0.44, 0.48, clamp(arc2.strike, 0, 1))
          : slash1Active
            ? lerp(0.56, -0.44, clamp(arc1.strike, 0, 1))
            : 0.42;

        if (!slash1Active && !slash2Active) {
          p.shRRx = -1.62;
          p.shRRy = -0.38;
          p.shRRz = -1.06;
          p.elRRx = -0.86;
          p.weaponRx = 2.56;
          p.weaponRz = -0.34;
        } else if (slash1Active) {
          p.shRRx = lerp(-1.62, -0.72, arc1.strike);
          p.shRRy = lerp(-0.38, 0.48, clamp(arc1.strike, 0, 1));
          p.shRRz = lerp(-1.06, -0.34, clamp(arc1.strike, 0, 1));
          p.elRRx = lerp(-0.86, -0.28, clamp(arc1.strike, 0, 1));
          p.weaponRx = lerp(2.56, 3.12, clamp(arc1.strike, 0, 1));
          p.weaponRz = lerp(-0.34, 0.44, clamp(arc1.strike, 0, 1));
        } else {
          p.shRRx = lerp(-0.72, -1.72, arc2.strike);
          p.shRRy = lerp(0.48, -0.44, clamp(arc2.strike, 0, 1));
          p.shRRz = lerp(-0.34, -1.18, clamp(arc2.strike, 0, 1));
          p.elRRx = lerp(-0.32, -0.44, clamp(arc2.strike, 0, 1));
          p.weaponRx = lerp(3.12, 2.48, clamp(arc2.strike, 0, 1));
          p.weaponRz = lerp(0.44, -0.54, clamp(arc2.strike, 0, 1));
        }

        // Left arm slashes crosswise with the Shattered Night-Blade & Reliquary
        p.shLRx = slash2Active ? lerp(-1.42, -0.46, clamp(arc2.strike, 0, 1)) : -0.94;
        p.shLRz = slash1Active || slash2Active ? 1.24 : 0.84;
        p.elLRx = -0.64;

        // 3rd skeletal arm whips the Fractured Night-Tear Orb across the twin slash plane!
        thirdShRx = slash2Active ? -1.92 : slash1Active ? -1.24 : -0.82;
        thirdShRy = slash2Active ? -0.32 : 0.46;
        thirdShRz = 0.96;
        thirdElRx = -0.52;
        orbScale = 1.44 + surge * 0.20;

        p.hipLRx = -0.62 + Math.sin(time * 3.4) * 0.06;
        p.kneeLRx = 1.02;
        p.ankleLRx = 0.38;
        p.hipRRx = 0.22 - Math.sin(time * 3.4) * 0.06;
        p.kneeRRx = 0.46;
        p.ankleRRx = 0.36;

        p.capeLift = 1.10 + surge * 0.16;
        p.capeWaveAmp = 0.25;
        energyBoost = 1.94 + surge * 0.28;
        haloSpeed = 5.4 + p2 * 2.2;
        orbSpinSpeed = 10.2 + p2 * 3.2;
        showGlint = true;
        glintScale = 1.22 + surge * 0.30;
        emitTrail = (slash1Active && arc1.isSwinging) || (slash2Active && arc2.isSwinging)
          || (this.atkTimer >= 0.36 && this.atkTimer <= 1.18);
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

      p.pelvisDrop = lerp(p.pelvisDrop, -0.42, sk);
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

      // Heavy Night-Greatsword splayed diagonally outward/back above the arena floor & off-hand dagger braced clear
      p.shRRx = lerp(p.shRRx, 0.12 + shiver * 0.9, sk);
      p.shRRy = lerp(p.shRRy, -0.30, sk);
      p.shRRz = lerp(p.shRRz, -0.46 + shiver2 * 0.5, sk);
      p.elRRx = lerp(p.elRRx, -0.78, sk);
      p.elRRz = lerp(p.elRRz, 0.10, sk);
      p.wrRRx = lerp(p.wrRRx, -0.06, sk);
      p.weaponRx = lerp(p.weaponRx, -0.74, sk);
      p.weaponRy = lerp(p.weaponRy, 0.18, sk);
      p.weaponRz = lerp(p.weaponRz, 1.50, sk);

      p.shLRx = lerp(p.shLRx, -0.18 - shiver * 0.9, sk);
      p.shLRy = lerp(p.shLRy, 0.28, sk);
      p.shLRz = lerp(p.shLRz, 0.36 - shiver2 * 0.5, sk);
      p.elLRx = lerp(p.elLRx, -1.16, sk);
      p.elLRz = lerp(p.elLRz, -0.18, sk);
      p.wrLRx = lerp(p.wrLRx, -0.24, sk);

      // Droop 3rd skeletal arm inward cradling a dimmed shivering Night-Tear Orb!
      thirdShRx = lerp(thirdShRx, 0.24 + shiver * 1.1, sk);
      thirdShRy = lerp(thirdShRy, -0.32 + shiver2 * 0.5, sk);
      thirdShRz = lerp(thirdShRz, 0.18 + shiver2 * 0.6, sk);
      thirdElRx = lerp(thirdElRx, -1.32, sk);
      thirdWrRx = lerp(thirdWrRx, 0.22, sk);
      orbScale = lerp(orbScale, 0.68 + Math.sin(time * 38) * 0.04, sk);
      orbSpinSpeed = lerp(orbSpinSpeed, 0.55, sk);

      // Grounded asymmetric kneel legs: planted left boot & floor-kissing right knee
      p.hipLRx = lerp(p.hipLRx, -1.44, sk);
      p.hipLRy = lerp(p.hipLRy, 0.14, sk);
      p.hipLRz = lerp(p.hipLRz, 0.12, sk);
      p.kneeLRx = lerp(p.kneeLRx, 1.20, sk);
      p.ankleLRx = lerp(p.ankleLRx, -0.02, sk);

      p.hipRRx = lerp(p.hipRRx, 0.36, sk);
      p.hipRRy = lerp(p.hipRRy, -0.12, sk);
      p.hipRRz = lerp(p.hipRRz, -0.10, sk);
      p.kneeRRx = lerp(p.kneeRRx, 1.24, sk);
      p.ankleRRx = lerp(p.ankleRRx, 0.48, sk);

      p.capeLift = lerp(p.capeLift, 0.06, sk);
      p.capeWaveAmp = lerp(p.capeWaveAmp, 0.04, sk);

      energyBoost = lerp(energyBoost, 0.58, sk);
      haloSpeed = lerp(haloSpeed, 0.35, sk);
      showGlint = false;
      emitTrail = false;
      stiffness = Math.max(stiffness, 24);
    }

    // Apply full multi-joint skeletal pose + spring-driven pauldron, tasset, and 3-segment velocity-lagged cape whip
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

    // Smoothly articulate the 3rd gaunt skeletal-armored arm & Fractured Night-Tear Orb
    const k3 = step > 0 ? 1 - Math.exp(-16 * step) : 1;
    this.thirdShoulder.rotation.x = lerp(this.thirdShoulder.rotation.x, thirdShRx, k3);
    this.thirdShoulder.rotation.y = lerp(this.thirdShoulder.rotation.y, thirdShRy, k3);
    this.thirdShoulder.rotation.z = lerp(this.thirdShoulder.rotation.z, thirdShRz, k3);
    this.thirdElbow.rotation.x = lerp(this.thirdElbow.rotation.x, thirdElRx, k3);
    this.thirdWrist.rotation.x = lerp(this.thirdWrist.rotation.x, thirdWrRx, k3);

    this.nightTearOrb.scale.setScalar(lerp(this.nightTearOrb.scale.x, orbScale, k3));
    this.nightTearRingA.rotation.z += step * orbSpinSpeed;
    this.nightTearRingA.rotation.x = 0.24 + Math.sin(time * 2.2) * 0.18;
    this.nightTearRingB.rotation.z -= step * (orbSpinSpeed * 1.45);

    // Animate off-hand Shattered Night-Blade floating tip shard & Singularity Reliquary
    this.shatteredTipShard.position.y = 1.06 + Math.sin(time * 5.2) * 0.04;
    this.shatteredTipShard.rotation.y = Math.sin(time * 3.1) * 0.14;
    this.reliquaryRingA.rotation.z += step * (2.6 + p2 * 2.6);
    this.reliquaryRingB.rotation.z -= step * (3.6 + p2 * 3.0);

    // Dorsal broken night-halo & ricasso void ring
    this.nightHaloGroup.rotation.z += step * haloSpeed;
    this.nightHaloGroup.scale.setScalar(1.0 + p2 * 0.22 + Math.sin(time * 2.4) * 0.04);
    this.swordHiltRing.rotation.z -= step * (3.0 + p2 * 3.6);

    // Update Starry Cosmic-Void Inner Mantle Shader uniforms
    this.starCloakMat.uniforms.uTime.value = time;
    this.starCloakMat.uniforms.uPhase2.value = p2;

    // Clamped HDR Nightlord accents: astral-indigo & pale moonlight-cyan -> crimson-violet Phase-2 overdrive (ALL <= 1.80!)
    const boostK = 0.92 + clamp(energyBoost - 1.0, -0.35, 1.1) * 0.12;
    const orbDim = lerp(1.0, 0.42, this.staggerBlend);
    setClampedRGB(
      this.swordVeinMat.color,
      lerp(0.92, 1.76, p2) * boostK,
      lerp(0.54, 0.24, p2) * boostK,
      lerp(1.66, 1.30, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.swordEdgeMat.color,
      lerp(0.76, 1.74, p2) * boostK,
      lerp(0.62, 0.26, p2) * boostK,
      lerp(1.64, 1.28, p2) * boostK,
      1.8,
    );
    setClampedRGB(
      this.orbCrackMat.color,
      lerp(1.22, 1.78, p2) * boostK * orbDim,
      lerp(0.34, 0.24, p2) * boostK * orbDim,
      lerp(1.66, 1.32, p2) * boostK * orbDim,
      1.8,
    );
    setClampedRGB(
      this.reliquaryGlowMat.color,
      lerp(0.68, 1.62, p2),
      lerp(1.20, 0.44, p2),
      lerp(1.70, 1.58, p2),
      1.8,
    );
    setClampedRGB(
      this.haloMat.color,
      lerp(0.90, 1.68, p2),
      lerp(0.48, 0.24, p2),
      lerp(1.64, 1.28, p2),
      1.8,
    );

    const fissurePulse = 0.92 + Math.sin(time * (3.6 + p2 * 3.4)) * 0.08 + p2 * 0.08;
    setClampedRGB(
      this.chestFissureMat.color,
      lerp(0.84, 1.76, p2) * fissurePulse,
      lerp(0.46, 0.22, p2) * fissurePulse,
      lerp(1.66, 1.24, p2) * fissurePulse,
      1.8,
    );

    const eyePulse = 0.94 + p2 * 0.08 + (showGlint ? 0.06 : 0);
    setClampedRGB(
      this.eyeSlitMat.color,
      lerp(0.94, 1.76, p2) * eyePulse,
      lerp(1.36, 0.34, p2) * eyePulse,
      lerp(1.72, 1.32, p2) * eyePulse,
      1.8,
    );

    // 4-point astral glint flare
    this.voidGlint.visible = showGlint;
    if (showGlint) {
      this.voidGlint.scale.setScalar(glintScale);
      this.voidGlint.rotation.z = time * 2.6;
      this.glintMat.opacity = 0.90;
    } else {
      this.voidGlint.scale.setScalar(0.001);
      this.glintMat.opacity = 0;
    }

    // Live world-space pitch-black obsidian core + astral-indigo -> crimson-violet HDR rim greatsword trail ribbon (<= 1.80)
    this.trail.setColors(
      [lerp(0.02, 0.07, p2), 0.01, lerp(0.08, 0.06, p2)],
      [lerp(1.02, 1.78, p2), lerp(0.52, 0.24, p2), lerp(1.72, 1.30, p2)],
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
