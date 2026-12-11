// Other players as drawn: the view of one (what the snapshots say, plus the walk, the swing, the flash and the fall that
// only drawing needs), a sculpted true multi-joint articulated 3D skeletal rig (pelvis -> spine -> chest -> neck -> head,
// shoulders -> upperArms -> elbows -> forearms -> wrists -> weaponMount, hips -> thighs -> knees -> shins -> ankles -> boots),
// sculpted 3D armor meshes mounted directly on each anatomical joint, a 3-segment velocity-reactive Hero Mantle / Cloak,
// a live dark-core + HDR-rimmed melee slash trail ribbon, and the held item in its fist.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { T_BOX, T_LIQUID, T_OPAQUE, T_SOLID, texLayer } from '../data/blocks';
import { ITEMS, TIERS } from '../data/items';
import { type Part, rigOf } from '../data/mobs';
import { HAND, HIP, PLAYER_PARTS, capeParts, trinketParts, wingParts } from '../data/playerModel';
import { wingOf } from '../data/mobility';
import { PF_AWAY, PF_DIG, PF_FLY, PF_GLIDE, PF_GROUND, PF_SLEEP, PF_SNEAK, PF_SPRINT, PF_USING, type PlayerInfo } from '../net/protocol';
import type { World } from '../world/world';
import {
  armorPartsFor,
  buildSculptedArmorBundle,
  type SculptedArmorBundle,
  type SculptedArmorPiece,
} from './armorModels';
import { type BoxBatch, type ShadowBatch, makeItemMaterial } from './batches';
import {
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  strikeSnapCurve,
  type RGB,
} from './bossRig';
import { U } from './gfx';
import type { ItemModels } from './itemModel';
import {
  OFFHAND_ARCHETYPES,
  buildOffhandModel,
  disposeOffhandModel,
  resolveOffhandArchetype,
  updateOffhandAnim,
  type OffhandArchetypeSpec,
  type OffhandKey,
} from './offhandModels';
import { createWingRig, isWingKey, type WingFlightMode, type WingRig } from './wingModels';
import { FOG_COMMON, SKY_COMMON } from './shaders';

/** Seconds of one swing of the arm (2.5), of the hurt flash, of the topple of a death before the body is hidden, and of a Heavy-Art cleave. */
export const SWING_T = 0.24, HURT_T = 0.22, TOPPLE_T = 0.6, DEAD_HIDE = 1.4, HEAVY_ART_T = 0.52;

/** High-level combat stance archetype derived from the player's currently held weapon. */
export type WeaponClass = 'unarmed' | 'blade' | 'greatsword' | 'bow' | 'staff' | 'polearm';

/** Classifies a held item key into one of the six athletic weapon-class poise archetypes. */
export function weaponClassOf(held: string): WeaponClass {
  if (!held) return 'unarmed';
  const d = ITEMS.get(held);
  const t = d?.icon?.t;
  const st = d?.weapon?.style;
  if (t === 'greatsword') return 'greatsword';
  if (t === 'halberd' || /halberd|spear|lance|glaive|pike|polearm/i.test(held)) return 'polearm';
  if (t === 'bow' || t === 'greatbow' || t === 'crossbow') return 'bow';
  if (t === 'staff' || t === 'focus' || t === 'totem' || st === 'magic' || st === 'summon') return 'staff';
  if (t === 'sword' || t === 'whip' || st === 'melee') return 'blade';
  return 'unarmed';
}

/** Another player as the snapshots show it at the moment creatures are drawn at. `flags` are the PF_ bits. Fields under the
 *  first two lines are the view's own, advanced once a tick by the entity store. */
export class PlayerView {
  active = false; slot = 0;
  x = 0; y = 0; z = 0; px = 0; py = 0; pz = 0; yaw = 0; pitch = 0;
  flags = 0; hp = 1; dig = 0;
  /** Horizontal speed, from the snapshots around the moment drawn (blocks per second). */
  moving = 0;
  hw = 0.3; h = 1.8;
  /** Walk phase; swing seconds left and the 2-bit counter it last saw; hurt flash seconds left; seconds since it fell (-1: alive). */
  anim = 0; swing = 0; swingSeq = -1; hurt = 0; deadT = -1;
  /** Drawn body yaw and look, now and one tick ago, and how far the waist has gone into a sneak (0..1) and onto its back (0..1). */
  by = 0; pby = 0; pyaw = 0; ppitch = 0; crouch = 0; pcrouch = 0; lie = 0; plie = 0;
  /** Eased world light (ls < 0: not sampled yet), and the stride count footsteps last sounded at. */
  ls = -1; lb = 0; stepN = 0;
  /** The block the host says it is digging (`dg`; dgy < 0: none), seconds to the next chips off it, to the next splash, and
   *  the speed it fell at as last placed (blocks per second). */
  dgx = 0; dgy = -1; dgz = 0; chipT = 0; splashT = 0; fallV = 0;
  /** Optional combat stance drives (100% backward-compatible defaults). */
  /** Active parry-guard / shield-deflect brace (0..1). */
  guard = 0;
  /** Parry deflect snap impulse (0..1: 0.55..1.0 backward impact recoil, 0.05..0.55 forward counter-deflect fling). */
  parryImpact = 0;
  /** Direct Heavy-Art cleave progress (0..1; 0 = inactive). */
  heavyArt = 0;
  /** Seconds remaining of `HEAVY_ART_T` Heavy-Art window. */
  heavyArtT = 0;
  /** Bow draw tension (0..1; also auto-activated when `PF_USING` is set while holding a `'bow'`). */
  bowDraw = 0;
  /** Wing fold-to-flare blend override (-1 = auto from grounded/airborne state, or 0..1 explicit override). */
  wingFlare = -1;
}

/** Seconds between the chips and dig sounds of another player's digging, as the local body's dig ticks (`Interact`). */
export const CHIP_T = 0.22;
/** Cracks drawn at once: one per player in view. */
const MAX_CRACKS = 8;
const CRACK_VERT = /* glsl */ `out vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CRACK_FRAG = /* glsl */ `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uAtlas; uniform float uLayer; in vec2 vUv;
void main() { vec4 t = texture(uAtlas, vec3(vUv, uLayer)); if (t.a < 0.05) discard; gl_FragColor = vec4(t.rgb * 0.05, t.a * 0.85); }`;
/** The crack stage (0..7) a block shows at dig progress `dig` (0..1), as the local player's own overlay picks it. */
export const crackStage = (dig: number): number => Math.min(7, Math.floor(dig * 8));

const TAU = Math.PI * 2;
const wrap = (a: number): number => a - Math.round(a / TAU) * TAU;

/** One player-rig grid unit (32 units = 1.8 blocks). */
const PU = 1.8 / 32;
/** Distance from hip joint down to knee joint (6 grid units = half the 12-unit leg). */
const KNEE_DROP = 6 * PU;
/** Distance from hip joint down to knee-guard center (5.5 grid units). */
const KNEE_CAP_DROP = 5.5 * PU;
/** Tiny non-zero scale for hidden placeholder parts so tests read exact articulated centers while sculpted meshes render cleanly. */
const HIDDEN_BOX_SCALE = 1e-4;

const mBase = new THREE.Matrix4(), mPart = new THREE.Matrix4(), mRot = new THREE.Matrix4(), mTmp = new THREE.Matrix4(), mBox = new THREE.Matrix4();
const mPelvis = new THREE.Matrix4(), mPelvisBase = new THREE.Matrix4();
const mKneeA = new THREE.Matrix4(), mKneeB = new THREE.Matrix4();
const mKneeCapA = new THREE.Matrix4(), mKneeCapB = new THREE.Matrix4();
const eul = new THREE.Euler(), vS = new THREE.Vector3(), vP = new THREE.Vector3();

/** Held-item meshes: one per player in view, eight at most (2.5). */
const MAX_HELD = 8;
/** Pooled sculpted 3rd-person player rigs. */
const MAX_RIGS = 16;

// ============================================================================
// Bespoke Unit Cube BufferGeometry (Crack Overlay — zero primitive box calls)
// ============================================================================

function buildUnitCubeGeo(): THREE.BufferGeometry {
  const faces: { n: [number, number, number]; v: [number, number, number][] }[] = [
    { n: [1, 0, 0], v: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]] },
    { n: [-1, 0, 0], v: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
    { n: [0, 1, 0], v: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
    { n: [0, -1, 0], v: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
    { n: [0, 0, 1], v: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
    { n: [0, 0, -1], v: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] },
  ];
  const pos = new Float32Array(24 * 3);
  const nrm = new Float32Array(24 * 3);
  const uv = new Float32Array(24 * 2);
  const idx = new Uint16Array(36);
  const quadUvs: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];

  for (let f = 0; f < 6; f++) {
    const face = faces[f];
    const baseV = f * 4;
    for (let k = 0; k < 4; k++) {
      const vi = baseV + k;
      pos[vi * 3] = face.v[k][0];
      pos[vi * 3 + 1] = face.v[k][1];
      pos[vi * 3 + 2] = face.v[k][2];
      nrm[vi * 3] = face.n[0];
      nrm[vi * 3 + 1] = face.n[1];
      nrm[vi * 3 + 2] = face.n[2];
      uv[vi * 2] = quadUvs[k][0];
      uv[vi * 2 + 1] = quadUvs[k][1];
    }
    const baseI = f * 6;
    idx[baseI] = baseV;
    idx[baseI + 1] = baseV + 1;
    idx[baseI + 2] = baseV + 2;
    idx[baseI + 3] = baseV;
    idx[baseI + 4] = baseV + 2;
    idx[baseI + 5] = baseV + 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

// ============================================================================
// Emissive Armor Trim Shader & Live Weapon Slash Trail (NormalBlending, <= 1.8)
// ============================================================================

const ARMOR_EMISSIVE_VERT = /* glsl */ `
in vec3 color;
out vec3 vCol;
out vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vCol = color;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const ARMOR_EMISSIVE_FRAG = /* glsl */ `
precision highp float;
uniform vec4 uObj;   // sky, block, flash, glow
uniform float uGain;
uniform vec3 uAmbient;
${SKY_COMMON}
${FOG_COMMON}
in vec3 vCol;
in vec3 vWorld;
void main() {
  float g = clamp(uGain, 0.0, 1.8);
  vec3 col = clamp(vCol * g, vec3(0.0), vec3(1.8));
  col = mix(col, vec3(1.8, 1.62, 1.48), clamp(uObj.z, 0.0, 1.0));
  col = clamp(col, vec3(0.0), vec3(1.8));
  gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
}`;

function makeArmorEmissiveMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: ARMOR_EMISSIVE_VERT,
    fragmentShader: ARMOR_EMISSIVE_FRAG,
    uniforms: {
      uZenith: U.uZenith,
      uHorizon: U.uHorizon,
      uSunDir: U.uSunDir,
      uGlowColor: U.uGlowColor,
      uFogDensity: U.uFogDensity,
      uFogStart: U.uFogStart,
      uFogEnd: U.uFogEnd,
      uCave: U.uCave,
      uUnderwater: U.uUnderwater,
      uWaterFog: U.uWaterFog,
      uMist: U.uMist,
      uAmbient: U.uAmbient,
      uObj: { value: new THREE.Vector4(1, 0, 0, 0) },
      uGain: { value: 1.0 },
    },
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

const SLASH_TRAIL_VERT = /* glsl */ `
attribute float aAge;
attribute float aEdge;
varying float vAge;
varying float vEdge;
void main() {
  vAge = aAge;
  vEdge = aEdge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SLASH_TRAIL_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform float uOpacity;
uniform float uTime;
varying float vAge;
varying float vEdge;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  float life = clamp(1.0 - vAge, 0.0, 1.0);
  if (life <= 0.01) discard;
  float edgeBand = smoothstep(0.60, 0.96, vEdge);
  float innerFade = smoothstep(0.0, 0.24, vEdge);
  float noise = hash21(vec2(floor(vAge * 24.0 - uTime * 14.0), floor(vEdge * 12.0)));
  float erosion = smoothstep(0.0, 0.52, life - noise * 0.30 * vAge);
  float alpha = life * life * innerFade * erosion * uOpacity;
  if (alpha <= 0.015) discard;

  vec3 core = clamp(uCoreColor, vec3(0.0), vec3(1.8));
  vec3 rim = clamp(uRimColor, vec3(0.0), vec3(1.8));
  vec3 col = mix(core, rim, pow(edgeBand, 1.3));
  col += rim * (0.28 * smoothstep(0.86, 1.0, vEdge) * life);
  col = clamp(col, vec3(0.0), vec3(1.8));
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}`;

class PlayerSlashTrail {
  readonly mesh: THREE.Mesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.ShaderMaterial;
  private readonly maxSegs: number;
  private readonly basePts: THREE.Vector3[];
  private readonly tipPts: THREE.Vector3[];
  private readonly ages: Float32Array;
  private readonly posArr: Float32Array;
  private readonly ageArr: Float32Array;
  private readonly vBase = new THREE.Vector3();
  private readonly vTip = new THREE.Vector3();
  private readonly fadeDur = 0.20;
  private head = 0;
  private count = 0;
  private sampleAccum = 0;

  constructor(maxSegs = 18) {
    this.maxSegs = maxSegs;
    this.basePts = Array.from({ length: maxSegs }, () => new THREE.Vector3());
    this.tipPts = Array.from({ length: maxSegs }, () => new THREE.Vector3());
    this.ages = new Float32Array(maxSegs);

    const vertCount = maxSegs * 2;
    this.posArr = new Float32Array(vertCount * 3);
    this.ageArr = new Float32Array(vertCount);
    const edgeArr = new Float32Array(vertCount);
    const indices: number[] = [];

    for (let i = 0; i < maxSegs; i++) {
      edgeArr[i * 2] = 0;
      edgeArr[i * 2 + 1] = 1;
      if (i < maxSegs - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.posArr, 3));
    this.geo.setAttribute('aAge', new THREE.BufferAttribute(this.ageArr, 1));
    this.geo.setAttribute('aEdge', new THREE.BufferAttribute(edgeArr, 1));
    this.geo.setIndex(indices);
    this.geo.setDrawRange(0, 0);

    this.mat = new THREE.ShaderMaterial({
      vertexShader: SLASH_TRAIL_VERT,
      fragmentShader: SLASH_TRAIL_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color(0.05, 0.08, 0.14) },
        uRimColor: { value: new THREE.Color(0.55, 1.32, 1.72) },
        uOpacity: { value: 0.90 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.name = 'player_slash_trail';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  setColors(core: RGB, rim: RGB): void {
    (this.mat.uniforms.uCoreColor.value as THREE.Color).setRGB(
      clamp(core[0], 0, 1.8),
      clamp(core[1], 0, 1.8),
      clamp(core[2], 0, 1.8),
    );
    (this.mat.uniforms.uRimColor.value as THREE.Color).setRGB(
      clamp(rim[0], 0, 1.8),
      clamp(rim[1], 0, 1.8),
      clamp(rim[2], 0, 1.8),
    );
  }

  clear(): void {
    this.count = 0;
    this.head = 0;
    this.sampleAccum = 0;
    this.geo.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  update(dt: number, time: number, baseMarker: THREE.Object3D, tipMarker: THREE.Object3D, emitting: boolean): void {
    this.mat.uniforms.uTime.value = time;

    const stepDt = dt > 0 ? dt : 0;
    if (stepDt > 0) {
      for (let i = 0; i < this.count; i++) {
        const idx = (this.head - 1 - i + this.maxSegs) % this.maxSegs;
        this.ages[idx] += stepDt / this.fadeDur;
      }
    }

    if (emitting) {
      this.sampleAccum += stepDt;
      if (this.count === 0 || this.sampleAccum >= 0.011 || stepDt === 0) {
        this.sampleAccum = 0;
        baseMarker.getWorldPosition(this.vBase);
        tipMarker.getWorldPosition(this.vTip);
        const prevIdx = (this.head - 1 + this.maxSegs) % this.maxSegs;
        if (this.count === 0 || this.tipPts[prevIdx].distanceToSquared(this.vTip) > 1e-5) {
          this.basePts[this.head].copy(this.vBase);
          this.tipPts[this.head].copy(this.vTip);
          this.ages[this.head] = 0;
          this.head = (this.head + 1) % this.maxSegs;
          if (this.count < this.maxSegs) this.count++;
        }
      }
    } else {
      this.sampleAccum = 0;
    }

    let alive = 0;
    for (let i = 0; i < this.count; i++) {
      const idx = (this.head - 1 - i + this.maxSegs) % this.maxSegs;
      if (this.ages[idx] < 1.0) alive = i + 1;
    }
    this.count = alive;

    if (this.count < 2) {
      this.mesh.visible = false;
      this.geo.setDrawRange(0, 0);
      return;
    }

    for (let i = 0; i < this.count; i++) {
      const idx = (this.head - 1 - i + this.maxSegs) % this.maxSegs;
      const bp = this.basePts[idx];
      const tp = this.tipPts[idx];
      const age = clamp(this.ages[idx], 0, 1);

      const v0 = i * 2;
      const v1 = v0 + 1;
      this.posArr[v0 * 3] = bp.x;
      this.posArr[v0 * 3 + 1] = bp.y;
      this.posArr[v0 * 3 + 2] = bp.z;
      this.posArr[v1 * 3] = tp.x;
      this.posArr[v1 * 3 + 1] = tp.y;
      this.posArr[v1 * 3 + 2] = tp.z;
      this.ageArr[v0] = age;
      this.ageArr[v1] = age;
    }

    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aAge as THREE.BufferAttribute).needsUpdate = true;
    this.geo.setDrawRange(0, (this.count - 1) * 6);
    this.mesh.visible = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ============================================================================
// Sculpted 3rd-Person Player Anatomy (`buildLoftedArmorGeo` + `buildCurvedPlateGeo`)
// ============================================================================

const rgbOf = (hex: number, boost = 1.15): RGB => [
  Math.min(1, ((hex >> 16) & 255) / 255 * boost),
  Math.min(1, ((hex >> 8) & 255) / 255 * boost),
  Math.min(1, (hex & 255) / 255 * boost),
];

const C_TUNIC = rgbOf(0x4a6a82, 1.16);
const C_TUNIC_DARK = rgbOf(0x365266, 1.14);
const C_TUNIC_LIGHT = rgbOf(0x6389a3, 1.14);
const C_LEATHER = rgbOf(0x9a6b3c, 1.14);
const C_STRAP = rgbOf(0x5c3e22, 1.14);
const C_BUCKLE = rgbOf(0xdcb860, 1.10);
const C_TROUSER = rgbOf(0x3e3a36, 1.18);
const C_BOOT = rgbOf(0x4e3420, 1.18);
const C_SKIN = rgbOf(0xdba27a, 1.10);
const C_KNUCKLE = rgbOf(0xc48e68, 1.10);
const C_HAIR = rgbOf(0x3a2a1e, 1.18);
const C_EYE: RGB = [0.14, 0.17, 0.24];
const C_EYE_WHITE: RGB = [0.92, 0.94, 0.98];

const OFFHAND_SPEC_BY_KEY = new Map<OffhandKey, OffhandArchetypeSpec>(
  OFFHAND_ARCHETYPES.map((a) => [a.key, a]),
);

interface PlayerOffhandSlotPlan {
  wristKey: OffhandKey | '';
  wristCategory: 'shield' | 'focus' | '';
  backKey: OffhandKey | '';
}

function resolvePlayerOffhandSlots(
  held: string,
  wClass: WeaponClass,
  armor: readonly string[],
  trinket: string,
): PlayerOffhandSlotPlan {
  const armorHint = armor.filter(Boolean).join(' ');
  const primaryKey = resolveOffhandArchetype(held || null, armorHint || null, trinket || null);
  const primarySpec = OFFHAND_SPEC_BY_KEY.get(primaryKey) ?? OFFHAND_ARCHETYPES[0];

  // Bows occupy wristL via leftWeaponMount -> hide wristL offhand and show sculpted back-gear quiver.
  if (wClass === 'bow') {
    return {
      wristKey: '',
      wristCategory: '',
      backKey: primarySpec.category === 'backgear' ? primaryKey : 'ranger_quiver',
    };
  }

  // Explicit arcane focus or caster staff/wand/totem -> sculpted arcane focus hovering near wristL.
  if (primarySpec.category === 'focus') {
    return {
      wristKey: primaryKey,
      wristCategory: 'focus',
      backKey: '',
    };
  }
  if (wClass === 'staff') {
    const focusKey = resolveOffhandArchetype(`${held}_focus`, armorHint || null, trinket || null);
    const focusSpec = OFFHAND_SPEC_BY_KEY.get(focusKey);
    if (focusSpec?.category === 'focus') {
      return {
        wristKey: focusKey,
        wristCategory: 'focus',
        backKey: '',
      };
    }
  }

  // Back-gear (e.g. greatsword/polearm -> sovereign_scabbard) also resolves a tier-matched parry shield for active guard.
  if (primarySpec.category === 'backgear') {
    const shieldFallback = resolveOffhandArchetype('sword', armorHint || null, null);
    const shieldSpec = OFFHAND_SPEC_BY_KEY.get(shieldFallback);
    return {
      wristKey: shieldSpec?.category === 'shield' ? shieldFallback : 'iron_kite_shield',
      wristCategory: 'shield',
      backKey: primaryKey,
    };
  }

  // Standard melee / default -> tiered sculpted shield or parry buckler on wristL.
  return {
    wristKey: primaryKey,
    wristCategory: 'shield',
    backKey: '',
  };
}

const RIM_COOL: RGB = [0.24, 0.34, 0.48];
const RIM_WARM: RGB = [0.40, 0.28, 0.18];
const RIM_GOLD: RGB = [0.56, 0.44, 0.20];

interface MantleStyle {
  base: RGB;
  trim: RGB;
  tattered: boolean;
  emissive: number;
}

const CAPE_MANTLES: Record<string, MantleStyle> = {
  shadow_cloak: { base: rgbOf(0x2a2040, 1.15), trim: rgbOf(0x9a5af0, 1.18), tattered: true, emissive: 0.22 },
  eclipse_veil: { base: rgbOf(0x241638, 1.15), trim: rgbOf(0xc07bff, 1.18), tattered: true, emissive: 0.36 },
  prism_blink: { base: rgbOf(0x4aa8f0, 1.12), trim: rgbOf(0xf6a0f0, 1.15), tattered: false, emissive: 0.40 },
  house_ward_charm: { base: rgbOf(0x365c96, 1.15), trim: rgbOf(0xf4cb3a, 1.14), tattered: false, emissive: 0.26 },
};

const DEFAULT_MANTLE: MantleStyle = {
  base: C_TUNIC_DARK,
  trim: C_LEATHER,
  tattered: false,
  emissive: 0,
};

interface SculptPiece {
  geo: THREE.BufferGeometry;
  pos?: readonly [number, number, number];
  rot?: readonly [number, number, number];
}

function mergeSculptGeos(pieces: readonly SculptPiece[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  let totalVerts = 0;
  for (const p of pieces) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    if (g !== p.geo) p.geo.dispose();
    if (p.rot) {
      if (p.rot[0]) g.rotateX(p.rot[0]);
      if (p.rot[1]) g.rotateY(p.rot[1]);
      if (p.rot[2]) g.rotateZ(p.rot[2]);
    }
    if (p.pos) g.translate(p.pos[0], p.pos[1], p.pos[2]);
    if (!g.attributes.normal) g.computeVertexNormals();
    totalVerts += g.attributes.position.count;
    prepared.push(g);
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  let off = 0;
  for (const g of prepared) {
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const cAttr = g.attributes.color as THREE.BufferAttribute;
    const cnt = pAttr.count;
    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    col.set(cAttr.array as Float32Array, off * 3);
    off += cnt;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

interface PlayerBodyGeos {
  pelvis: THREE.BufferGeometry;
  spine: THREE.BufferGeometry;
  chest: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  wrist: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  kneeCap: THREE.BufferGeometry;
  shin: THREE.BufferGeometry;
  boot: THREE.BufferGeometry;
  empty: THREE.BufferGeometry;
}

function buildPlayerBodyGeos(): PlayerBodyGeos {
  // 1. Pelvis: hip core + flared lower tunic skirt hem + leather waist belt & brass clasp
  const pelvis = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -1.60 * PU, rx: 2.30 * PU, rz: 1.46 * PU },
          { y: -0.92 * PU, rx: 3.38 * PU, rz: 1.84 * PU },
          { y: -0.15 * PU, rx: 3.78 * PU, rz: 1.98 * PU, frontCrest: 0.08 * PU, backCrest: 0.06 * PU },
          { y: 0.85 * PU, rx: 3.55 * PU, rz: 1.88 * PU },
          { y: 1.55 * PU, rx: 3.24 * PU, rz: 1.74 * PU },
        ],
        8,
        C_TROUSER,
        RIM_COOL,
        { aoStrength: 0.26, metallicSpec: 0.12 },
      ),
    },
    // Flared lower tunic hem over the hips
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -0.72 * PU, rx: 4.05 * PU, rz: 2.10 * PU, frontCrest: 0.10 * PU, backCrest: 0.08 * PU, sideFlare: 0.04 },
          { y: 0.18 * PU, rx: 3.86 * PU, rz: 2.02 * PU, frontCrest: 0.08 * PU },
          { y: 1.15 * PU, rx: 3.60 * PU, rz: 1.92 * PU },
        ],
        8,
        C_TUNIC_DARK,
        RIM_COOL,
        { aoStrength: 0.24, metallicSpec: 0.14 },
      ),
    },
    // Sculpted leather waist belt
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 1.02 * PU, rx: 3.74 * PU, rz: 2.02 * PU },
          { y: 1.52 * PU, rx: 3.84 * PU, rz: 2.08 * PU, frontCrest: 0.08 * PU },
          { y: 2.00 * PU, rx: 3.68 * PU, rz: 1.98 * PU },
        ],
        8,
        C_STRAP,
        RIM_WARM,
        { aoStrength: 0.20, metallicSpec: 0.20 },
      ),
    },
    // Brass belt buckle
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 1.10 * PU, rx: 0.86 * PU, rz: 0.32 * PU },
          { y: 1.54 * PU, rx: 0.94 * PU, rz: 0.40 * PU, frontCrest: 0.08 * PU },
          { y: 1.98 * PU, rx: 0.86 * PU, rz: 0.32 * PU },
        ],
        6,
        C_BUCKLE,
        RIM_GOLD,
        { aoStrength: 0.14, metallicSpec: 0.36 },
      ),
      pos: [0, 0, 1.98 * PU],
    },
  ]);

  // 2. Spine (mounted at pelvis + 1.5*PU): lower torso / athletic obliques bridging waist cleanly into ribcage
  const spine = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -0.35 * PU, rx: 3.22 * PU, rz: 1.72 * PU },
          { y: 0.85 * PU, rx: 3.30 * PU, rz: 1.78 * PU, frontCrest: 0.05 * PU },
          { y: 2.15 * PU, rx: 3.50 * PU, rz: 1.88 * PU, zOff: 0.04 * PU, frontCrest: 0.08 * PU, backCrest: 0.06 * PU },
          { y: 3.35 * PU, rx: 3.74 * PU, rz: 1.98 * PU, zOff: 0.06 * PU, frontCrest: 0.12 * PU, backCrest: 0.08 * PU },
          { y: 4.05 * PU, rx: 3.82 * PU, rz: 2.00 * PU, zOff: 0.06 * PU },
        ],
        8,
        C_TUNIC,
        RIM_COOL,
        { aoStrength: 0.24, metallicSpec: 0.16 },
      ),
    },
    // Lower sternum seam continuation
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 0.65 * PU, rx: 0.54 * PU, rz: 0.24 * PU },
          { y: 2.25 * PU, rx: 0.68 * PU, rz: 0.28 * PU, frontCrest: 0.06 * PU },
          { y: 3.85 * PU, rx: 0.84 * PU, rz: 0.32 * PU, frontCrest: 0.08 * PU },
        ],
        6,
        C_TUNIC_LIGHT,
        RIM_COOL,
        { aoStrength: 0.16, metallicSpec: 0.20 },
      ),
      pos: [0, 0, 1.90 * PU],
    },
  ]);

  // 3. Chest (mounted at spine + 3.5*PU, i.e., 5.0*PU above HIP): V-tapered athletic chest, sternum lapel & collar
  const chest = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -0.45 * PU, rx: 3.68 * PU, rz: 1.92 * PU, zOff: 0.04 * PU },
          { y: 0.85 * PU, rx: 3.92 * PU, rz: 2.06 * PU, zOff: 0.08 * PU, frontCrest: 0.14 * PU, backCrest: 0.08 * PU },
          { y: 3.20 * PU, rx: 4.24 * PU, rz: 2.18 * PU, zOff: 0.14 * PU, frontCrest: 0.22 * PU, backCrest: 0.14 * PU, sideFlare: 0.06 },
          { y: 5.40 * PU, rx: 4.28 * PU, rz: 2.04 * PU, zOff: 0.04 * PU, frontCrest: 0.14 * PU, backCrest: 0.16 * PU, sideFlare: 0.05 },
          { y: 6.40 * PU, rx: 3.10 * PU, rz: 1.74 * PU },
          { y: 6.90 * PU, rx: 2.04 * PU, rz: 1.58 * PU },
        ],
        8,
        C_TUNIC,
        RIM_COOL,
        { aoStrength: 0.24, metallicSpec: 0.18 },
      ),
    },
    // Sculpted upper sternum lapel / V-chevron
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 0.45 * PU, rx: 0.82 * PU, rz: 0.30 * PU, frontCrest: 0.06 * PU },
          { y: 3.45 * PU, rx: 1.46 * PU, rz: 0.36 * PU, frontCrest: 0.10 * PU },
          { y: 5.85 * PU, rx: 2.02 * PU, rz: 0.30 * PU },
        ],
        6,
        C_TUNIC_LIGHT,
        RIM_COOL,
        { aoStrength: 0.16, metallicSpec: 0.22 },
      ),
      pos: [0, 0, 2.06 * PU],
    },
    // Structured dark gorget collar rim at neck base
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 6.02 * PU, rx: 2.38 * PU, rz: 1.90 * PU },
          { y: 6.80 * PU, rx: 2.22 * PU, rz: 1.80 * PU, frontCrest: 0.10 * PU, backCrest: 0.14 * PU },
          { y: 7.18 * PU, rx: 1.92 * PU, rz: 1.62 * PU },
        ],
        8,
        C_TUNIC_DARK,
        RIM_COOL,
        { aoStrength: 0.20, metallicSpec: 0.18 },
      ),
    },
  ]);

  // 4. Neck (mounted at chest + 6.6*PU, i.e., 11.6*PU above HIP): tapered organic neck bridging collar & head
  const neck = buildLoftedArmorGeo(
    [
      { y: -0.25 * PU, rx: 1.64 * PU, rz: 1.54 * PU },
      { y: 0.45 * PU, rx: 1.46 * PU, rz: 1.40 * PU },
      { y: 1.25 * PU, rx: 1.38 * PU, rz: 1.34 * PU },
    ],
    6,
    C_SKIN,
    RIM_WARM,
    { aoStrength: 0.26, metallicSpec: 0.08 },
  );

  // 5. Head (mounted at neck + 0.4*PU = 12.0*PU above HIP): faceted head + swept hair + eyes/brows
  //    Strict radius envelope (rx <= 3.82*PU, rz <= 3.86*PU) so every helmet wraps cleanly with zero clipping.
  const head = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 0.15 * PU, rx: 2.42 * PU, rz: 2.70 * PU, zOff: 0.22 * PU, frontCrest: 0.18 * PU },
          { y: 1.55 * PU, rx: 3.34 * PU, rz: 3.44 * PU, zOff: 0.12 * PU, frontCrest: 0.16 * PU },
          { y: 3.65 * PU, rx: 3.72 * PU, rz: 3.74 * PU, zOff: 0.04 * PU, frontCrest: 0.16 * PU },
          { y: 5.35 * PU, rx: 3.76 * PU, rz: 3.80 * PU, frontCrest: 0.18 * PU },
          { y: 6.85 * PU, rx: 3.46 * PU, rz: 3.54 * PU, zOff: -0.06 * PU },
          { y: 7.70 * PU, rx: 2.22 * PU, rz: 2.28 * PU, zOff: -0.10 * PU },
        ],
        8,
        C_SKIN,
        RIM_WARM,
        { aoStrength: 0.20, metallicSpec: 0.10 },
      ),
    },
    // Sculpted swept hair crown (compact envelope <= 3.82*PU x 3.86*PU)
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 5.45 * PU, rx: 3.80 * PU, rz: 3.82 * PU, zOff: -0.10 * PU },
          { y: 6.65 * PU, rx: 3.82 * PU, rz: 3.86 * PU, zOff: -0.08 * PU, frontCrest: 0.12 * PU, backCrest: 0.10 * PU },
          { y: 7.65 * PU, rx: 3.30 * PU, rz: 3.44 * PU, zOff: -0.08 * PU, frontCrest: 0.16 * PU },
          { y: 8.05 * PU, rx: 2.02 * PU, rz: 2.26 * PU, zOff: -0.06 * PU },
        ],
        8,
        C_HAIR,
        RIM_WARM,
        { aoStrength: 0.22, metallicSpec: 0.16 },
      ),
    },
    // Contoured back hair nape wrap tucking tightly along the occipital skull
    {
      geo: buildCurvedPlateGeo(6.4 * PU, 2.9 * PU, 0.36 * PU, 0.28 * PU, C_HAIR, RIM_WARM, {
        taperBot: 0.72,
        flareOut: 0.0,
        notchBot: 0.20 * PU,
      }),
      pos: [0, 5.75 * PU, -2.96 * PU],
      rot: [0.10, Math.PI, 0],
    },
    // Expressive eyes & brow accents on the front face
    ...([-1, 1] as const).flatMap((s): SculptPiece[] => [
      {
        geo: buildLoftedArmorGeo(
          [
            { y: -0.42 * PU, rx: 0.82 * PU, rz: 0.14 * PU },
            { y: 0.0, rx: 0.88 * PU, rz: 0.16 * PU },
            { y: 0.42 * PU, rx: 0.78 * PU, rz: 0.14 * PU },
          ],
          6,
          C_EYE_WHITE,
          RIM_COOL,
          { aoStrength: 0.06, metallicSpec: 0.12 },
        ),
        pos: [s * 1.44 * PU, 4.24 * PU, 3.64 * PU],
        rot: [0, s * 0.18, 0],
      },
      {
        geo: buildLoftedArmorGeo(
          [
            { y: -0.34 * PU, rx: 0.46 * PU, rz: 0.16 * PU },
            { y: 0.0, rx: 0.50 * PU, rz: 0.18 * PU },
            { y: 0.34 * PU, rx: 0.44 * PU, rz: 0.15 * PU },
          ],
          6,
          C_EYE,
          RIM_COOL,
          { aoStrength: 0.10, metallicSpec: 0.24 },
        ),
        pos: [s * 1.35 * PU, 4.23 * PU, 3.69 * PU],
        rot: [0, s * 0.16, 0],
      },
      {
        geo: buildLoftedArmorGeo(
          [
            { y: -0.17 * PU, rx: 1.00 * PU, rz: 0.18 * PU },
            { y: 0.17 * PU, rx: 1.04 * PU, rz: 0.20 * PU },
          ],
          6,
          C_HAIR,
          RIM_WARM,
          { aoStrength: 0.14, metallicSpec: 0.12 },
        ),
        pos: [s * 1.42 * PU, 4.96 * PU, 3.68 * PU],
        rot: [0, s * 0.18, s * 0.08],
      },
    ]),
  ]);

  // 6. Upper arm (y: +1.5*PU .. -5.3*PU, radius <= 1.85*PU): deltoid cap -> bicep -> tapered elbow
  const upperArm = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -5.30 * PU, rx: 1.30 * PU, rz: 1.30 * PU },
          { y: -4.05 * PU, rx: 1.50 * PU, rz: 1.52 * PU },
          { y: -2.00 * PU, rx: 1.70 * PU, rz: 1.74 * PU, frontCrest: 0.07 * PU },
          { y: 0.12 * PU, rx: 1.82 * PU, rz: 1.82 * PU, sideFlare: 0.04 },
          { y: 1.10 * PU, rx: 1.52 * PU, rz: 1.52 * PU },
          { y: 1.50 * PU, rx: 0.88 * PU, rz: 0.88 * PU },
        ],
        8,
        C_TUNIC,
        RIM_COOL,
        { aoStrength: 0.24, metallicSpec: 0.16 },
      ),
    },
    // Raised sleeve seam along +Z
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -4.55 * PU, rx: 0.30 * PU, rz: 0.18 * PU },
          { y: -2.00 * PU, rx: 0.38 * PU, rz: 0.22 * PU },
          { y: 0.65 * PU, rx: 0.32 * PU, rz: 0.18 * PU },
        ],
        6,
        C_TUNIC_LIGHT,
        RIM_COOL,
        { aoStrength: 0.14, metallicSpec: 0.20 },
      ),
      pos: [0, 0, 1.62 * PU],
    },
  ]);

  // 7. Forearm (y: +0.5*PU .. -4.2*PU, radius <= 1.75*PU): elbow cap + sleeve + leather bracer + strap
  const forearm = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -0.58 * PU, rx: 1.44 * PU, rz: 1.46 * PU },
          { y: 0.0, rx: 1.46 * PU, rz: 1.48 * PU, backCrest: 0.08 * PU },
          { y: 0.50 * PU, rx: 1.20 * PU, rz: 1.20 * PU },
        ],
        6,
        C_TUNIC_DARK,
        RIM_COOL,
        { aoStrength: 0.26, metallicSpec: 0.14 },
      ),
    },
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -1.72 * PU, rx: 1.56 * PU, rz: 1.58 * PU },
          { y: -0.95 * PU, rx: 1.52 * PU, rz: 1.54 * PU },
          { y: -0.25 * PU, rx: 1.44 * PU, rz: 1.46 * PU },
        ],
        8,
        C_TUNIC,
        RIM_COOL,
        { aoStrength: 0.22, metallicSpec: 0.15 },
      ),
    },
    // Flared sculpted leather bracer (strictly <= 1.74*PU so gauntlets wrap cleanly)
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -4.18 * PU, rx: 1.36 * PU, rz: 1.38 * PU },
          { y: -3.20 * PU, rx: 1.62 * PU, rz: 1.64 * PU, sideFlare: 0.04 },
          { y: -2.25 * PU, rx: 1.70 * PU, rz: 1.72 * PU, frontCrest: 0.08 * PU, sideFlare: 0.05 },
          { y: -1.58 * PU, rx: 1.66 * PU, rz: 1.68 * PU },
        ],
        8,
        C_LEATHER,
        RIM_WARM,
        { aoStrength: 0.22, metallicSpec: 0.22 },
      ),
    },
    // Dark leather cinch strap
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -3.14 * PU, rx: 1.68 * PU, rz: 1.70 * PU },
          { y: -2.84 * PU, rx: 1.74 * PU, rz: 1.75 * PU, frontCrest: 0.05 * PU },
          { y: -2.56 * PU, rx: 1.68 * PU, rz: 1.70 * PU },
        ],
        8,
        C_STRAP,
        RIM_WARM,
        { aoStrength: 0.20, metallicSpec: 0.18 },
      ),
    },
  ]);

  // 8. Wrist & sculpted faceted fist (mounted at elbow + (0, -4.2*PU, 0), spans y: +0.3*PU .. -1.7*PU)
  const wrist = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -1.68 * PU, rx: 1.22 * PU, rz: 1.30 * PU, zOff: 0.08 * PU },
          { y: -1.04 * PU, rx: 1.54 * PU, rz: 1.58 * PU, zOff: 0.12 * PU, frontCrest: 0.12 * PU },
          { y: -0.28 * PU, rx: 1.48 * PU, rz: 1.50 * PU, zOff: 0.06 * PU },
          { y: 0.30 * PU, rx: 1.26 * PU, rz: 1.28 * PU },
        ],
        6,
        C_SKIN,
        RIM_WARM,
        { aoStrength: 0.20, metallicSpec: 0.10 },
      ),
    },
    // Sculpted knuckle ridge
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -1.38 * PU, rx: 1.38 * PU, rz: 0.40 * PU },
          { y: -1.06 * PU, rx: 1.46 * PU, rz: 0.48 * PU, frontCrest: 0.08 * PU },
          { y: -0.74 * PU, rx: 1.36 * PU, rz: 0.38 * PU },
        ],
        6,
        C_KNUCKLE,
        RIM_WARM,
        { aoStrength: 0.18, metallicSpec: 0.12 },
      ),
      pos: [0, 0, 1.30 * PU],
    },
  ]);

  // 9. Thigh (y: +0.5*PU .. -6.1*PU, radius <= 2.0*PU): athletic quad & hamstring taper
  const thigh = buildLoftedArmorGeo(
    [
      { y: -6.10 * PU, rx: 1.42 * PU, rz: 1.46 * PU },
      { y: -4.85 * PU, rx: 1.62 * PU, rz: 1.68 * PU, frontCrest: 0.10 * PU },
      { y: -2.85 * PU, rx: 1.88 * PU, rz: 1.94 * PU, zOff: 0.08 * PU, frontCrest: 0.12 * PU },
      { y: -0.90 * PU, rx: 1.96 * PU, rz: 1.98 * PU, zOff: 0.04 * PU },
      { y: 0.50 * PU, rx: 1.66 * PU, rz: 1.70 * PU },
    ],
    8,
    C_TROUSER,
    RIM_COOL,
    { aoStrength: 0.25, metallicSpec: 0.14 },
  );

  // 10. Sculpted articulated knee cop (rides half knee-flex angle on kneeCapR/L)
  const kneeCap = buildLoftedArmorGeo(
    [
      { y: -0.55 * PU, rx: 1.48 * PU, rz: 1.56 * PU, frontCrest: 0.14 * PU },
      { y: 0.04 * PU, rx: 1.54 * PU, rz: 1.62 * PU, frontCrest: 0.20 * PU },
      { y: 0.56 * PU, rx: 1.28 * PU, rz: 1.32 * PU, frontCrest: 0.10 * PU },
    ],
    6,
    C_STRAP,
    RIM_WARM,
    { aoStrength: 0.22, metallicSpec: 0.20 },
  );

  // 11. Shin / Calf (y: +0.4*PU .. -4.4*PU, radius <= 1.80*PU): anatomical calf swell & shin ridge
  const shin = buildLoftedArmorGeo(
    [
      { y: -4.40 * PU, rx: 1.38 * PU, rz: 1.44 * PU },
      { y: -3.25 * PU, rx: 1.52 * PU, rz: 1.62 * PU, zOff: -0.10 * PU, frontCrest: 0.10 * PU },
      { y: -2.05 * PU, rx: 1.68 * PU, rz: 1.76 * PU, zOff: -0.14 * PU, frontCrest: 0.14 * PU },
      { y: -0.95 * PU, rx: 1.72 * PU, rz: 1.78 * PU, zOff: -0.12 * PU, frontCrest: 0.16 * PU },
      { y: 0.40 * PU, rx: 1.50 * PU, rz: 1.56 * PU, frontCrest: 0.10 * PU },
    ],
    8,
    C_TROUSER,
    RIM_COOL,
    { aoStrength: 0.25, metallicSpec: 0.15 },
  );

  // 12. Cuffed sculpted boot (mounted at ankle = knee - 4.2*PU; y: +0.8*PU .. -1.8*PU, sole at -1.8*PU = ground!)
  const boot = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -1.80 * PU, rx: 1.86 * PU, rz: 2.34 * PU, zOff: 0.34 * PU },
          { y: -1.25 * PU, rx: 1.92 * PU, rz: 2.38 * PU, zOff: 0.36 * PU, frontCrest: 0.16 * PU },
          { y: -0.45 * PU, rx: 1.78 * PU, rz: 2.04 * PU, zOff: 0.18 * PU, frontCrest: 0.14 * PU },
          { y: 0.25 * PU, rx: 1.72 * PU, rz: 1.76 * PU },
          { y: 0.80 * PU, rx: 1.84 * PU, rz: 1.88 * PU, frontCrest: 0.10 * PU, sideFlare: 0.05 },
        ],
        8,
        C_BOOT,
        RIM_WARM,
        { aoStrength: 0.24, metallicSpec: 0.22 },
      ),
    },
    // Boot ankle strap accent
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -0.10 * PU, rx: 1.82 * PU, rz: 1.94 * PU, zOff: 0.08 * PU },
          { y: 0.16 * PU, rx: 1.86 * PU, rz: 1.98 * PU, zOff: 0.08 * PU, frontCrest: 0.06 * PU },
          { y: 0.38 * PU, rx: 1.80 * PU, rz: 1.90 * PU, zOff: 0.06 * PU },
        ],
        8,
        C_STRAP,
        RIM_WARM,
        { aoStrength: 0.18, metallicSpec: 0.20 },
      ),
    },
  ]);

  return {
    pelvis,
    spine,
    chest,
    neck,
    head,
    upperArm,
    forearm,
    wrist,
    thigh,
    kneeCap,
    shin,
    boot,
    empty: new THREE.BufferGeometry(),
  };
}

/**
 * Player-scale flowing cloth segment (PU-calibrated curvature & pleats so seg1 -> seg2 -> seg3
 * join into one seamless billowing Hero Cloak without world-meter stairstep drift).
 */
function buildPlayerCapeSegGeo(
  topW: number,
  botW: number,
  height: number,
  clothBase: RGB,
  trimCol: RGB,
  opts: {
    tattered?: boolean;
    pleatDepth?: number;
    hemGlow?: boolean;
    overlapTop?: number;
    pleatTopScale?: number;
    pleatBotScale?: number;
  } = {},
): THREE.BufferGeometry {
  const segX = 12;
  const segY = 6;
  const tattered = opts.tattered ?? false;
  const pleatDepth = opts.pleatDepth ?? 0.20 * PU;
  const hemGlow = opts.hemGlow ?? false;
  const overlapTop = opts.overlapTop ?? 0;
  const pleatTopScale = opts.pleatTopScale ?? 0.35;
  const pleatBotScale = opts.pleatBotScale ?? 1.0;

  const pos = new Float32Array((segX + 1) * (segY + 1) * 3);
  const col = new Float32Array((segX + 1) * (segY + 1) * 3);
  const idx: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const w = lerp(topW, botW, v);
    const pScale = lerp(pleatTopScale, pleatBotScale, v);
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const sx = (u - 0.5) * 2;
      const tatter = tattered && v > 0.55
        ? Math.abs(Math.sin(u * Math.PI * 5.0 + 0.4)) * height * 0.34 * ((v - 0.55) / 0.45)
        : 0;
      const pleat = Math.sin(u * Math.PI * 6.0) * pleatDepth * pScale;
      const x = sx * w * 0.5;
      const y = overlapTop * (1 - v) - v * height + tatter;
      // Gentle PU-scaled arch wrapping cleanly around the back with zero stairstep drift
      const z = -Math.cos(sx * Math.PI * 0.5) * (0.34 * PU) + pleat;

      const i = iy * (segX + 1) + ix;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      const foldShade = 0.80 + 0.24 * Math.sin(u * Math.PI * 6.0);
      const edgeTrim = Math.pow(Math.abs(sx), 3.2) * 0.68 + (hemGlow ? Math.pow(v, 2.4) * 0.74 : 0);
      col[i * 3] = clamp(clothBase[0] * foldShade + trimCol[0] * edgeTrim, 0, 1.65);
      col[i * 3 + 1] = clamp(clothBase[1] * foldShade + trimCol[1] * edgeTrim, 0, 1.65);
      col[i * 3 + 2] = clamp(clothBase[2] * foldShade + trimCol[2] * edgeTrim, 0, 1.65);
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

function buildPlayerMantleGeos(style: MantleStyle): [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry] {
  const seg1 = buildPlayerCapeSegGeo(7.6 * PU, 8.8 * PU, 4.5 * PU, style.base, style.trim, {
    tattered: false,
    pleatDepth: 0.22 * PU,
    hemGlow: false,
    overlapTop: 0,
    pleatTopScale: 0.25,
    pleatBotScale: 0.55,
  });

  const seg2 = buildPlayerCapeSegGeo(8.8 * PU, 10.2 * PU, 4.5 * PU, style.base, style.trim, {
    tattered: false,
    pleatDepth: 0.22 * PU,
    hemGlow: false,
    overlapTop: 0.42 * PU,
    pleatTopScale: 0.55,
    pleatBotScale: 0.80,
  });

  const seg3 = buildPlayerCapeSegGeo(10.2 * PU, 11.6 * PU, 4.4 * PU, style.base, style.trim, {
    tattered: style.tattered,
    pleatDepth: 0.22 * PU,
    hemGlow: true,
    overlapTop: 0.42 * PU,
    pleatTopScale: 0.80,
    pleatBotScale: 1.0,
  });

  return [seg1, seg2, seg3];
}

// ============================================================================
// True Nested Multi-Joint Articulated Player Rig
// ============================================================================

interface ArmorSlotMount {
  group: THREE.Group;
  opaque: THREE.Mesh;
  emissive: THREE.Mesh;
  emissiveGain: number;
}

type ArmorSlotKey =
  | 'head'
  | 'chest'
  | 'pelvis'
  | 'pauldronR'
  | 'pauldronL'
  | 'gauntletR'
  | 'gauntletL'
  | 'thighR'
  | 'thighL'
  | 'kneeR'
  | 'kneeL'
  | 'shinR'
  | 'shinL'
  | 'bootR'
  | 'bootL';

interface PlayerSculptRig {
  slot: number;
  wingAnchor: THREE.Group;
  wingRig: WingRig | null;
  wingKey: string;
  used: boolean;
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;

  shoulderR: THREE.Group;
  pauldronMountR: THREE.Group;
  upperArmR: THREE.Group;
  elbowR: THREE.Group;
  forearmR: THREE.Group;
  wristR: THREE.Group;
  weaponMount: THREE.Group;
  trailBase: THREE.Object3D;
  trailTip: THREE.Object3D;

  shoulderL: THREE.Group;
  pauldronMountL: THREE.Group;
  upperArmL: THREE.Group;
  elbowL: THREE.Group;
  forearmL: THREE.Group;
  wristL: THREE.Group;
  leftWeaponMount: THREE.Group;
  parryBuckler: THREE.Group;
  offhandFocusMount: THREE.Group;
  backGearMount: THREE.Group;
  hipGearMount: THREE.Group;
  wristOffhandKey: OffhandKey | '';
  wristOffhandGroup: THREE.Group | null;
  backOffhandKey: OffhandKey | '';
  backOffhandGroup: THREE.Group | null;

  capeRoot: THREE.Group;
  capeSeg1: THREE.Group;
  capeSeg2: THREE.Group;
  capeSeg3: THREE.Group;
  capeMesh1: THREE.Mesh;
  capeMesh2: THREE.Mesh;
  capeMesh3: THREE.Mesh;

  hipR: THREE.Group;
  thighR: THREE.Group;
  kneeR: THREE.Group;
  kneeCapR: THREE.Group;
  shinR: THREE.Group;
  ankleR: THREE.Group;
  bootR: THREE.Group;

  hipL: THREE.Group;
  thighL: THREE.Group;
  kneeL: THREE.Group;
  kneeCapL: THREE.Group;
  shinL: THREE.Group;
  ankleL: THREE.Group;
  bootL: THREE.Group;

  armorMounts: Record<ArmorSlotKey, ArmorSlotMount>;
  armorKey: string;
  mantleKey: string;
  mantleEmissive: number;

  light: THREE.Vector4;
  clothLight: THREE.Vector4;
  slashTrail: PlayerSlashTrail;

  // Secondary physics & trail tracking state
  _hasTime: boolean;
  _prevTime: number;
  _prevYaw: number;
  _prevX: number;
  _prevY: number;
  _prevZ: number;
  _yawVel: number;
  _capeWhipX: number;
  _capeWhipZ: number;
  _wingFlareBlend: number;
}

function makeJoint(name: string, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.rotation.order = 'YXZ';
  if (x || y || z) g.position.set(x, y, z);
  return g;
}

function makeBodyMesh(name: string, geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial, light: THREE.Vector4): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (_r, _s, _c, _g, material) => {
    (material as THREE.ShaderMaterial).uniforms.uObj.value.copy(light);
    (material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
  };
  return mesh;
}

function makeArmorSlotMount(
  name: string,
  emptyGeo: THREE.BufferGeometry,
  opaqueMat: THREE.ShaderMaterial,
  emissiveMat: THREE.ShaderMaterial,
  light: THREE.Vector4,
): ArmorSlotMount {
  const group = new THREE.Group();
  group.name = name;

  const opaque = new THREE.Mesh(emptyGeo, opaqueMat);
  opaque.name = `${name}_opaque`;
  opaque.frustumCulled = false;
  opaque.visible = false;
  opaque.onBeforeRender = (_r, _s, _c, _g, material) => {
    (material as THREE.ShaderMaterial).uniforms.uObj.value.copy(light);
    (material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
  };

  const mount: ArmorSlotMount = {
    group,
    opaque,
    emissive: new THREE.Mesh(emptyGeo, emissiveMat),
    emissiveGain: 0,
  };
  mount.emissive.name = `${name}_emissive`;
  mount.emissive.frustumCulled = false;
  mount.emissive.visible = false;
  mount.emissive.onBeforeRender = (_r, _s, _c, _g, material) => {
    const sm = material as THREE.ShaderMaterial;
    sm.uniforms.uObj.value.copy(light);
    sm.uniforms.uGain.value = clamp(mount.emissiveGain, 0, 1.8);
    sm.uniformsNeedUpdate = true;
  };

  group.add(opaque, mount.emissive);
  return mount;
}

function createSculptRig(
  geos: PlayerBodyGeos,
  bodyMat: THREE.ShaderMaterial,
  clothMat: THREE.ShaderMaterial,
  emissiveMat: THREE.ShaderMaterial,
): PlayerSculptRig {
  const light = new THREE.Vector4(1, 0, 0, 0);
  const clothLight = new THREE.Vector4(1, 0, 0, 0);

  const root = makeJoint('player_rig');
  const pelvis = makeJoint('pelvis', 0, HIP, 0);
  root.add(pelvis);

  const spine = makeJoint('spine', 0, 1.5 * PU, 0);
  pelvis.add(spine);

  const chest = makeJoint('chest', 0, 3.5 * PU, 0);
  spine.add(chest);

  const wingAnchor = makeJoint('wing_anchor', 0, 4.8 * PU, -2.15 * PU);
  wingAnchor.visible = false;
  chest.add(wingAnchor);

  const neck = makeJoint('neck', 0, 6.6 * PU, 0);
  chest.add(neck);

  const head = makeJoint('head', 0, 0.4 * PU, 0);
  neck.add(head);

  // Right arm chain (-X side, weapon hand facing +Z)
  const shoulderR = makeJoint('shoulderR', -5.6 * PU, 5.6 * PU, 0);
  chest.add(shoulderR);
  const pauldronMountR = makeJoint('pauldronMountR');
  shoulderR.add(pauldronMountR);
  const upperArmR = makeJoint('upperArmR');
  shoulderR.add(upperArmR);
  const elbowR = makeJoint('elbowR', 0, -5.1 * PU, 0);
  upperArmR.add(elbowR);
  const forearmR = makeJoint('forearmR');
  elbowR.add(forearmR);
  const wristR = makeJoint('wristR', 0, -4.2 * PU, 0);
  forearmR.add(wristR);
  const weaponMount = makeJoint('weaponMount', 0, -0.6 * PU, 0);
  wristR.add(weaponMount);

  const trailBase = new THREE.Object3D();
  trailBase.name = 'trailBase';
  trailBase.position.set(0, -0.02, 0.12);
  const trailTip = new THREE.Object3D();
  trailTip.name = 'trailTip';
  trailTip.position.set(0, 0.36, 0.56);
  weaponMount.add(trailBase, trailTip);

  // Left arm chain (+X side)
  const shoulderL = makeJoint('shoulderL', 5.6 * PU, 5.6 * PU, 0);
  chest.add(shoulderL);
  const pauldronMountL = makeJoint('pauldronMountL');
  shoulderL.add(pauldronMountL);
  const upperArmL = makeJoint('upperArmL');
  shoulderL.add(upperArmL);
  const elbowL = makeJoint('elbowL', 0, -5.1 * PU, 0);
  upperArmL.add(elbowL);
  const forearmL = makeJoint('forearmL');
  elbowL.add(forearmL);
  const wristL = makeJoint('wristL', 0, -4.2 * PU, 0);
  forearmL.add(wristL);
  // Left-hand weapon mount for vertical bows/crossbows held in the extended bow arm (+Y up, +Z aim forward)
  const leftWeaponMount = makeJoint('leftWeaponMount', 0, -0.6 * PU, 0);
  leftWeaponMount.rotation.set(Math.PI / 2, 0.68, 0, 'XYZ');
  wristL.add(leftWeaponMount);

  // Dynamic tiered sculpted offhand shield/buckler mount on wristL (descendant of forearmL; visible during active guard/parry)
  const parryBuckler = makeJoint('parryBuckler', 2.45 * PU, 1.85 * PU, 0.25 * PU);
  parryBuckler.rotation.set(0, Math.PI / 2, 0, 'YXZ');
  parryBuckler.visible = false;
  wristL.add(parryBuckler);

  // Dynamic sculpted arcane focus mount hovering cleanly near wristL for caster staves/wands/relics
  const offhandFocusMount = makeJoint('offhandFocusMount', 1.35 * PU, -1.65 * PU, 2.25 * PU);
  offhandFocusMount.rotation.set(Math.PI / 2, 0, 0, 'YXZ');
  offhandFocusMount.visible = false;
  wristL.add(offhandFocusMount);

  // Dynamic sculpted back-gear mount on upper chest back (ranger_quiver & sovereign_scabbard, clear of armor/cape/wings)
  const backGearMount = makeJoint('backGearMount', -1.85 * PU, 3.35 * PU, -5.05 * PU);
  backGearMount.rotation.set(-0.14, Math.PI, 0, 'YXZ');
  backGearMount.visible = false;
  chest.add(backGearMount);

  // Dynamic sculpted hip-carry scabbard mount on pelvis when wings are equipped (zero wing overlap)
  const hipGearMount = makeJoint('hipGearMount', 5.05 * PU, -0.35 * PU, -0.85 * PU);
  hipGearMount.rotation.set(0.46, Math.PI / 2, 0.16, 'YXZ');
  hipGearMount.visible = false;
  pelvis.add(hipGearMount);

  // 3-segment velocity-reactive Hero Mantle / Cloak
  const capeRoot = makeJoint('capeRoot', 0, 5.85 * PU, -2.70 * PU);
  chest.add(capeRoot);
  const capeSeg1 = makeJoint('capeSeg1', 0, 0, 0);
  capeRoot.add(capeSeg1);
  const capeSeg2 = makeJoint('capeSeg2', 0, -4.35 * PU, 0);
  capeSeg1.add(capeSeg2);
  const capeSeg3 = makeJoint('capeSeg3', 0, -4.35 * PU, 0);
  capeSeg2.add(capeSeg3);

  const capeMesh1 = makeBodyMesh('capeSeg1_cloth', geos.empty, clothMat, clothLight);
  const capeMesh2 = makeBodyMesh('capeSeg2_cloth', geos.empty, clothMat, clothLight);
  const capeMesh3 = makeBodyMesh('capeSeg3_cloth', geos.empty, clothMat, clothLight);
  capeSeg1.add(capeMesh1);
  capeSeg2.add(capeMesh2);
  capeSeg3.add(capeMesh3);

  // Right leg chain (-X side)
  const hipR = makeJoint('hipR', -2.0 * PU, 0, 0);
  pelvis.add(hipR);
  const thighR = makeJoint('thighR');
  hipR.add(thighR);
  const kneeR = makeJoint('kneeR', 0, -6.0 * PU, 0);
  thighR.add(kneeR);
  const kneeCapR = makeJoint('kneeCapR');
  kneeR.add(kneeCapR);
  const shinR = makeJoint('shinR');
  kneeR.add(shinR);
  const ankleR = makeJoint('ankleR', 0, -4.2 * PU, 0);
  shinR.add(ankleR);
  const bootR = makeJoint('bootR');
  ankleR.add(bootR);

  // Left leg chain (+X side)
  const hipL = makeJoint('hipL', 2.0 * PU, 0, 0);
  pelvis.add(hipL);
  const thighL = makeJoint('thighL');
  hipL.add(thighL);
  const kneeL = makeJoint('kneeL', 0, -6.0 * PU, 0);
  thighL.add(kneeL);
  const kneeCapL = makeJoint('kneeCapL');
  kneeL.add(kneeCapL);
  const shinL = makeJoint('shinL');
  kneeL.add(shinL);
  const ankleL = makeJoint('ankleL', 0, -4.2 * PU, 0);
  shinL.add(ankleL);
  const bootL = makeJoint('bootL');
  ankleL.add(bootL);

  // Attach sculpted body anatomy meshes to their true skeletal joints
  pelvis.add(makeBodyMesh('pelvis_body', geos.pelvis, bodyMat, light));
  spine.add(makeBodyMesh('spine_body', geos.spine, bodyMat, light));
  chest.add(makeBodyMesh('chest_body', geos.chest, bodyMat, light));
  neck.add(makeBodyMesh('neck_body', geos.neck, bodyMat, light));
  head.add(makeBodyMesh('head_body', geos.head, bodyMat, light));

  upperArmR.add(makeBodyMesh('upperArmR_body', geos.upperArm, bodyMat, light));
  forearmR.add(makeBodyMesh('forearmR_body', geos.forearm, bodyMat, light));
  wristR.add(makeBodyMesh('wristR_body', geos.wrist, bodyMat, light));

  upperArmL.add(makeBodyMesh('upperArmL_body', geos.upperArm, bodyMat, light));
  forearmL.add(makeBodyMesh('forearmL_body', geos.forearm, bodyMat, light));
  wristL.add(makeBodyMesh('wristL_body', geos.wrist, bodyMat, light));

  thighR.add(makeBodyMesh('thighR_body', geos.thigh, bodyMat, light));
  kneeCapR.add(makeBodyMesh('kneeCapR_body', geos.kneeCap, bodyMat, light));
  shinR.add(makeBodyMesh('shinR_body', geos.shin, bodyMat, light));
  bootR.add(makeBodyMesh('bootR_body', geos.boot, bodyMat, light));

  thighL.add(makeBodyMesh('thighL_body', geos.thigh, bodyMat, light));
  kneeCapL.add(makeBodyMesh('kneeCapL_body', geos.kneeCap, bodyMat, light));
  shinL.add(makeBodyMesh('shinL_body', geos.shin, bodyMat, light));
  bootL.add(makeBodyMesh('bootL_body', geos.boot, bodyMat, light));

  // Mount all 15 sculpted armor slot groups directly on their anatomical joints
  const armorMounts: Record<ArmorSlotKey, ArmorSlotMount> = {
    head: makeArmorSlotMount('armor_head', geos.empty, bodyMat, emissiveMat, light),
    chest: makeArmorSlotMount('armor_chest', geos.empty, bodyMat, emissiveMat, light),
    pelvis: makeArmorSlotMount('armor_pelvis', geos.empty, bodyMat, emissiveMat, light),
    pauldronR: makeArmorSlotMount('armor_pauldronR', geos.empty, bodyMat, emissiveMat, light),
    pauldronL: makeArmorSlotMount('armor_pauldronL', geos.empty, bodyMat, emissiveMat, light),
    gauntletR: makeArmorSlotMount('armor_gauntletR', geos.empty, bodyMat, emissiveMat, light),
    gauntletL: makeArmorSlotMount('armor_gauntletL', geos.empty, bodyMat, emissiveMat, light),
    thighR: makeArmorSlotMount('armor_thighR', geos.empty, bodyMat, emissiveMat, light),
    thighL: makeArmorSlotMount('armor_thighL', geos.empty, bodyMat, emissiveMat, light),
    kneeR: makeArmorSlotMount('armor_kneeR', geos.empty, bodyMat, emissiveMat, light),
    kneeL: makeArmorSlotMount('armor_kneeL', geos.empty, bodyMat, emissiveMat, light),
    shinR: makeArmorSlotMount('armor_shinR', geos.empty, bodyMat, emissiveMat, light),
    shinL: makeArmorSlotMount('armor_shinL', geos.empty, bodyMat, emissiveMat, light),
    bootR: makeArmorSlotMount('armor_bootR', geos.empty, bodyMat, emissiveMat, light),
    bootL: makeArmorSlotMount('armor_bootL', geos.empty, bodyMat, emissiveMat, light),
  };

  head.add(armorMounts.head.group);
  chest.add(armorMounts.chest.group);
  pelvis.add(armorMounts.pelvis.group);
  pauldronMountR.add(armorMounts.pauldronR.group);
  pauldronMountL.add(armorMounts.pauldronL.group);
  forearmR.add(armorMounts.gauntletR.group);
  forearmL.add(armorMounts.gauntletL.group);
  thighR.add(armorMounts.thighR.group);
  thighL.add(armorMounts.thighL.group);
  kneeCapR.add(armorMounts.kneeR.group);
  kneeCapL.add(armorMounts.kneeL.group);
  shinR.add(armorMounts.shinR.group);
  shinL.add(armorMounts.shinL.group);
  bootR.add(armorMounts.bootR.group);
  bootL.add(armorMounts.bootL.group);

  const rigObj: PlayerSculptRig = {
    slot: -1,
    used: false,
    root,
    pelvis,
    spine,
    chest,
    neck,
    head,
    shoulderR,
    pauldronMountR,
    upperArmR,
    elbowR,
    forearmR,
    wristR,
    weaponMount,
    trailBase,
    trailTip,
    shoulderL,
    pauldronMountL,
    upperArmL,
    elbowL,
    forearmL,
    wristL,
    leftWeaponMount,
    parryBuckler,
    offhandFocusMount,
    backGearMount,
    hipGearMount,
    wristOffhandKey: '',
    wristOffhandGroup: null,
    backOffhandKey: '',
    backOffhandGroup: null,
    capeRoot,
    capeSeg1,
    capeSeg2,
    capeSeg3,
    capeMesh1,
    capeMesh2,
    capeMesh3,
    hipR,
    thighR,
    kneeR,
    kneeCapR,
    shinR,
    ankleR,
    bootR,
    hipL,
    thighL,
    kneeL,
    kneeCapL,
    shinL,
    ankleL,
    bootL,
    wingAnchor,
    wingRig: null,
    wingKey: '',
    armorMounts,
    armorKey: '',
    mantleKey: '',
    mantleEmissive: 0,
    light,
    clothLight,
    slashTrail: new PlayerSlashTrail(18),
    _hasTime: false,
    _prevTime: 0,
    _prevYaw: 0,
    _prevX: 0,
    _prevY: 0,
    _prevZ: 0,
    _yawVel: 0,
    _capeWhipX: 0.16,
    _capeWhipZ: 0,
    _wingFlareBlend: 0,
  };

  return rigObj;
}

const ARMOR_SLOT_KEYS: readonly ArmorSlotKey[] = [
  'head',
  'chest',
  'pelvis',
  'pauldronR',
  'pauldronL',
  'gauntletR',
  'gauntletL',
  'thighR',
  'thighL',
  'kneeR',
  'kneeL',
  'shinR',
  'shinL',
  'bootR',
  'bootL',
];

function applyArmorSlot(mount: ArmorSlotMount, piece: SculptedArmorPiece | null, emptyGeo: THREE.BufferGeometry): void {
  if (piece?.opaque) {
    mount.opaque.geometry = piece.opaque;
    mount.opaque.visible = true;
  } else {
    mount.opaque.geometry = emptyGeo;
    mount.opaque.visible = false;
  }
  if (piece?.emissive) {
    mount.emissive.geometry = piece.emissive;
    mount.emissive.visible = true;
    mount.emissiveGain = clamp(piece.emissiveGain, 0, 1.8);
  } else {
    mount.emissive.geometry = emptyGeo;
    mount.emissive.visible = false;
    mount.emissiveGain = 0;
  }
}

function slashTrailPalette(held: string, mantle: MantleStyle): { core: RGB; rim: RGB } {
  if (held) {
    const d = ITEMS.get(held);
    if (d && d.tier !== undefined && TIERS[d.tier]) {
      const hex = TIERS[d.tier].color;
      const r = ((hex >> 16) & 255) / 255;
      const g = ((hex >> 8) & 255) / 255;
      const b = (hex & 255) / 255;
      return {
        core: [r * 0.14, g * 0.14, b * 0.18],
        rim: [clamp(r * 1.55 + 0.15, 0, 1.8), clamp(g * 1.55 + 0.15, 0, 1.8), clamp(b * 1.55 + 0.2, 0, 1.8)],
      };
    }
  }
  if (mantle.emissive > 0) {
    return {
      core: [mantle.base[0] * 0.22, mantle.base[1] * 0.22, mantle.base[2] * 0.26],
      rim: [
        clamp(mantle.trim[0] * 1.65, 0, 1.8),
        clamp(mantle.trim[1] * 1.65, 0, 1.8),
        clamp(mantle.trim[2] * 1.65, 0, 1.8),
      ],
    };
  }
  return {
    core: [0.05, 0.08, 0.14],
    rim: [0.58, 1.34, 1.72],
  };
}

/** Vertical reach from hip joint down to lowest boot sole point for grounded stance contact seating. */
function groundedLegReach(hipRx: number, hipRz: number, kneeRx: number, ankleRx: number): number {
  const shinPitch = hipRx + kneeRx;
  const bootPitch = shinPitch + ankleRx;
  const hipToAnkle = (6.0 * PU * Math.cos(hipRx) + 4.2 * PU * Math.cos(shinPitch)) * Math.cos(hipRz);
  const soleDrop = 1.88 * PU * Math.cos(bootPitch) + 2.35 * PU * Math.abs(Math.sin(bootPitch));
  return hipToAnkle + soleDrop;
}

/** Pose state for the body currently being drawn, computed once in draw() and applied across all joints. */
const P = {
  walk: 0, amp: 0, sprint: 0,
  swingA: 0, swingB: 0, atkWind: 0, atkStrike: 0, atkFade: 0, isAtk: 0, isSwinging: false,
  isHeavy: 0, heavyStrike: 0, heavyFade: 0, guardK: 0,
  use: 0, crouch: 0, headX: 0, headY: 0, idle: 0,
  fly: 0, glide: 0, away: 0, stance: 0,
  pelvisDrop: 0, pelvisRx: 0, pelvisRy: 0, pelvisRz: 0,
  spineRx: 0, spineRy: 0, spineRz: 0,
  chestRx: 0, chestRy: 0, chestRz: 0,
  bodyRx: 0, bodyRy: 0, bodyRz: 0,
  legARx: 0, legARy: 0, legARz: 0, kneeARx: 0, ankleARx: 0,
  legBRx: 0, legBRy: 0, legBRz: 0, kneeBRx: 0, ankleBRx: 0,
  shRRx: 0, shRRy: 0, shRRz: 0, elRRx: 0, wrRRx: 0, wrRRz: 0,
  shLRx: 0, shLRy: 0, shLRz: 0, elLRx: 0, wrLRx: 0,
};

interface CachedModelMeta {
  parts: Part[];
  armorEnd: number;
  capeStart: number;
}

export class PlayerRender {
  readonly group = new THREE.Group();
  private mat = makeItemMaterial(false);
  private bodyMat = makeItemMaterial(false);
  private clothMat = makeItemMaterial(false);
  private emissiveMat = makeArmorEmissiveMaterial();
  private bodyGeos: PlayerBodyGeos | null = null;
  private crackGeo: THREE.BufferGeometry | null = null;
  private armorBundles = new Map<string, SculptedArmorBundle>();
  private mantleGeos = new Map<string, [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry]>();
  private rigs: PlayerSculptRig[] = [];
  private held: { mesh: THREE.Mesh; key: string; light: THREE.Vector4; used: boolean }[] = [];
  private cracks: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }[] = [];
  private crack0 = texLayer('crack0');
  private models = new Map<string, CachedModelMeta>();
  /** Joint matrices of the model being drawn, one per part. */
  private joints: THREE.Matrix4[] = [];
  private lastTime = -1;

  constructor(private items: ItemModels) {
    this.mat.side = THREE.DoubleSide;
    this.bodyMat.blending = THREE.NormalBlending;
    this.clothMat.side = THREE.DoubleSide;
    this.clothMat.blending = THREE.NormalBlending;
  }

  private getModelMeta(armor: readonly string[], wings = '', trinket = '', cape = ''): CachedModelMeta {
    const key = armor.join('|') + '|' + wings + '|' + trinket + '|' + cape;
    let meta = this.models.get(key);
    if (meta) return meta;
    const armorParts = armorPartsFor(armor);
    const parts: Part[] = [...PLAYER_PARTS, ...armorParts];
    const armorEnd = parts.length;
    const ws = wings ? wingOf(wings) : null;
    if (ws) parts.push(...wingParts(ws));
    if (trinket) parts.push(...trinketParts(trinket));
    const capeStart = parts.length;
    if (cape) parts.push(...capeParts(cape));
    meta = { parts, armorEnd, capeStart };
    this.models.set(key, meta);
    while (this.joints.length < parts.length) this.joints.push(new THREE.Matrix4());
    return meta;
  }

  /** The part list of a body wearing `armor` (three item keys, '' for none), optional `wings`, `trinket`, and `cape`. */
  model(armor: readonly string[], wings = '', trinket = '', cape = ''): Part[] {
    return this.getModelMeta(armor, wings, trinket, cape).parts;
  }

  /** Ease the drawn light toward the light around `v` (k = 1 snaps). */
  sampleLight(w: World, v: PlayerView, k: number): void {
    const bx = Math.floor(v.x), bz = Math.floor(v.z);
    let by = Math.floor(v.y + 1.2);
    if (T_OPAQUE[w.getBlock(bx, by, bz)]) by++;
    const l = w.getLight(bx, by, bz), sky = (l >> 4) / 15, blk = (l & 15) / 15;
    if (v.ls < 0 || k >= 1) { v.ls = sky; v.lb = blk; } else { v.ls += (sky - v.ls) * k; v.lb += (blk - v.lb) * k; }
  }

  /** Every active view, blended `alpha` of the way from the last tick to this one. `info` is the roster's word on a slot. */
  render(batch: BoxBatch, list: readonly PlayerView[], alpha: number, time: number, info: (slot: number) => PlayerInfo | undefined, w: World, shadows: ShadowBatch | null, dayAmt: number): void {
    const dt = this.lastTime >= 0 && time > this.lastTime ? clamp(time - this.lastTime, 1 / 240, 0.1) : 1 / 60;
    this.lastTime = time;
    for (const r of this.rigs) r.used = false;
    for (const h of this.held) h.used = false;
    for (const v of list) {
      if (!v.active || (v.deadT >= DEAD_HIDE)) continue;
      const pi = info(v.slot);
      this.draw(batch, v, alpha, time, pi ? pi.armor : EMPTY, pi ? pi.held : '', pi?.wings ?? '', pi?.trinket ?? '', pi?.cape ?? '');
      if (shadows && v.deadT < 0 && !(v.flags & PF_FLY)) this.contact(w, shadows, v, alpha, dayAmt);
    }
    for (const r of this.rigs) {
      if (!r.used) {
        if (r.root.visible) r.root.visible = false;
        r.parryBuckler.visible = false;
        r.offhandFocusMount.visible = false;
        r.backGearMount.visible = false;
        r.hipGearMount.visible = false;
        r._wingFlareBlend = 0;
        r.slashTrail.clear();
        r._hasTime = false;
      }
    }
    for (const h of this.held) if (!h.used && h.mesh.visible) h.mesh.visible = false;
    let ci = 0;
    for (const v of list) if (v.active && v.deadT < 0 && v.dgy >= 0 && v.dig > 0 && ci < MAX_CRACKS) {
      const id = w.getBlock(v.dgx, v.dgy, v.dgz);
      if (id) this.crack(ci++, v, id);
    }
    for (; ci < this.cracks.length; ci++) this.cracks[ci].mesh.visible = false;
  }

  /** Crack `i` over the block `v` digs, at the stage its dig progress has reached, sized to the block's bounds. */
  private crack(i: number, v: PlayerView, id: number): void {
    let c = this.cracks[i];
    if (!c) {
      if (!this.crackGeo) this.crackGeo = buildUnitCubeGeo();
      const mat = new THREE.ShaderMaterial({
        vertexShader: CRACK_VERT,
        fragmentShader: CRACK_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: { uAtlas: U.uAtlas, uLayer: { value: 0 } },
      });
      const mesh = new THREE.Mesh(this.crackGeo, mat);
      mesh.renderOrder = 3;
      mesh.frustumCulled = false;
      c = this.cracks[i] = { mesh, mat };
      this.group.add(mesh);
    }
    const o = id * 6, x0 = T_BOX[o] / 16, y0 = T_BOX[o + 1] / 16, z0 = T_BOX[o + 2] / 16, x1 = T_BOX[o + 3] / 16, y1 = T_BOX[o + 4] / 16, z1 = T_BOX[o + 5] / 16;
    c.mesh.position.set(v.dgx + (x0 + x1) / 2, v.dgy + (y0 + y1) / 2, v.dgz + (z0 + z1) / 2);
    c.mesh.scale.set(x1 - x0 + 0.004, y1 - y0 + 0.004, z1 - z0 + 0.004);
    c.mat.uniforms.uLayer.value = this.crack0 + crackStage(v.dig);
    c.mesh.visible = true;
  }

  /** The cracks drawn last frame: where, and at which atlas layer (read by the tests). */
  shownCracks(): { x: number; y: number; z: number; layer: number }[] {
    return this.cracks.filter((c) => c.mesh.visible).map((c) => ({ x: c.mesh.position.x, y: c.mesh.position.y, z: c.mesh.position.z, layer: c.mat.uniforms.uLayer.value as number - this.crack0 }));
  }

  /** Held-item meshes made so far, and how many of them show. */
  get heldCount(): { made: number; shown: number } { let shown = 0; for (const h of this.held) if (h.mesh.visible) shown++; return { made: this.held.length, shown }; }

  private ensureBodyGeos(): PlayerBodyGeos {
    if (!this.bodyGeos) this.bodyGeos = buildPlayerBodyGeos();
    return this.bodyGeos;
  }

  private getArmorBundle(armor: readonly string[]): SculptedArmorBundle {
    const key = `${armor[0] ?? ''}|${armor[1] ?? ''}|${armor[2] ?? ''}`;
    let bundle = this.armorBundles.get(key);
    if (!bundle) {
      bundle = buildSculptedArmorBundle(armor);
      this.armorBundles.set(key, bundle);
    }
    return bundle;
  }

  private getMantleGeos(style: MantleStyle): { key: string; geos: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry] } {
    const key = `${style.base[0].toFixed(3)},${style.base[1].toFixed(3)},${style.base[2].toFixed(3)}|${style.trim[0].toFixed(3)},${style.trim[1].toFixed(3)},${style.trim[2].toFixed(3)}|${style.tattered ? 1 : 0}`;
    let geos = this.mantleGeos.get(key);
    if (!geos) {
      geos = buildPlayerMantleGeos(style);
      this.mantleGeos.set(key, geos);
    }
    return { key, geos };
  }

  private acquireRig(slot: number): PlayerSculptRig | null {
    let rig = this.rigs.find((r) => !r.used && r.slot === slot) ?? this.rigs.find((r) => !r.used);
    if (!rig) {
      if (this.rigs.length >= MAX_RIGS) return null;
      rig = createSculptRig(this.ensureBodyGeos(), this.bodyMat, this.clothMat, this.emissiveMat);
      this.rigs.push(rig);
      this.group.add(rig.root);
      this.group.add(rig.slashTrail.mesh);
    }
    if (rig.slot !== slot) {
      rig.slot = slot;
      rig._hasTime = false;
      rig._yawVel = 0;
      rig._capeWhipX = 0.16;
      rig._capeWhipZ = 0;
      rig._wingFlareBlend = 0;
      rig.parryBuckler.visible = false;
      rig.offhandFocusMount.visible = false;
      rig.backGearMount.visible = false;
      rig.hipGearMount.visible = false;
      rig.slashTrail.clear();
    }
    rig.used = true;
    rig.root.visible = true;
    return rig;
  }

  /** Cleanly disposes all sculpted geometries, wing rigs, armor bundles, cloth segments, trails, materials, and clears `this.group`. */
  dispose(): void {
    for (const r of this.rigs) {
      if (r.wingRig) {
        r.wingAnchor.remove(r.wingRig.root);
        r.wingRig.dispose();
        r.wingRig = null;
        r.wingKey = '';
      }
      if (r.wristOffhandGroup) {
        disposeOffhandModel(r.wristOffhandGroup);
        r.wristOffhandGroup = null;
        r.wristOffhandKey = '';
      }
      if (r.backOffhandGroup) {
        disposeOffhandModel(r.backOffhandGroup);
        r.backOffhandGroup = null;
        r.backOffhandKey = '';
      }
      r.slashTrail.dispose();
    }
    this.rigs.length = 0;

    for (const bundle of this.armorBundles.values()) {
      bundle.dispose();
    }
    this.armorBundles.clear();

    for (const [g1, g2, g3] of this.mantleGeos.values()) {
      g1.dispose();
      g2.dispose();
      g3.dispose();
    }
    this.mantleGeos.clear();

    if (this.bodyGeos) {
      this.bodyGeos.pelvis.dispose();
      this.bodyGeos.spine.dispose();
      this.bodyGeos.chest.dispose();
      this.bodyGeos.neck.dispose();
      this.bodyGeos.head.dispose();
      this.bodyGeos.upperArm.dispose();
      this.bodyGeos.forearm.dispose();
      this.bodyGeos.wrist.dispose();
      this.bodyGeos.thigh.dispose();
      this.bodyGeos.kneeCap.dispose();
      this.bodyGeos.shin.dispose();
      this.bodyGeos.boot.dispose();
      this.bodyGeos.empty.dispose();
      this.bodyGeos = null;
    }

    if (this.crackGeo) {
      this.crackGeo.dispose();
      this.crackGeo = null;
    }
    for (const c of this.cracks) {
      c.mat.dispose();
    }
    this.cracks.length = 0;
    this.held.length = 0;
    this.models.clear();
    this.joints.length = 0;

    this.mat.dispose();
    this.bodyMat.dispose();
    this.clothMat.dispose();
    this.emissiveMat.dispose();
    this.group.clear();
  }

  private draw(batch: BoxBatch, v: PlayerView, alpha: number, time: number, armor: readonly string[], held: string, wings = '', trinket = '', cape = ''): void {
    const x = v.px + (v.x - v.px) * alpha, y = v.py + (v.y - v.py) * alpha, z = v.pz + (v.z - v.pz) * alpha;
    const by = v.pby + wrap(v.by - v.pby) * alpha, look = v.pyaw + wrap(v.yaw - v.pyaw) * alpha, pitch = v.ppitch + (v.pitch - v.ppitch) * alpha;
    const crouch = v.pcrouch + (v.crouch - v.pcrouch) * alpha, lie = v.plie + (v.lie - v.plie) * alpha;
    const f = v.flags, sky = v.ls < 0 ? 1 : v.ls, blk = v.ls < 0 ? 0 : v.lb;
    const flash = Math.min(1, Math.max(0, v.hurt / HURT_T));
    const alive = v.deadT < 0 ? 1 : 0;

    // the model faces +z; a body at yaw 0 looks toward -z
    mBase.makeRotationY(by + Math.PI);
    mBase.setPosition(x, y - crouch * 0.06, z);
    if (lie > 0) {
      // onto its back, pivoting at the heels, the head away from where it looked
      mRot.makeRotationX(-lie * Math.PI / 2); mRot.setPosition(0, lie * 0.16, 0); mBase.multiply(mRot);
    }
    if (v.deadT >= 0) {
      const k = Math.min(1, v.deadT / TOPPLE_T);
      mRot.makeRotationZ(k * k * Math.PI / 2); mRot.setPosition(0.3 * (Math.cos(k * k * Math.PI / 2) - 1), 0.3 * Math.sin(k * k * Math.PI / 2), 0); mBase.multiply(mRot);
    }

    // Combat swing (anticipation -> explosive snap -> weighted follow-through & recovery), Heavy-Art cleave, parry-guard & weapon poise
    const heavyU = v.heavyArt > 0
      ? clamp(v.heavyArt, 0, 1)
      : (v.heavyArtT > 0 ? clamp(1 - v.heavyArtT / HEAVY_ART_T, 0, 1) : -1);
    const isHeavy = heavyU >= 0 && alive > 0 && lie <= 0;
    const hCurve = isHeavy ? strikeSnapCurve(heavyU, 0.36, 0.66, 0.22) : null;
    const hFade = isHeavy ? (heavyU > 0.78 ? 1 - smoothstep(0.78, 1.0, heavyU) : 1) : 0;
    const hS = hCurve ? clamp(hCurve.strike, 0, 1.24) : 0;
    const hWind = hCurve ? hCurve.windup : 0;
    const hBlend = isHeavy ? hFade * clamp(Math.max(hWind, hS), 0, 1) : 0;

    const guardK = alive * (1 - lie) * clamp(Math.max(v.guard, v.parryImpact > 0.02 ? 1 : 0), 0, 1);
    const pImp = alive * (1 - lie) * clamp(v.parryImpact, 0, 1);

    const isAttack = !isHeavy && v.swing > 0;
    const isDig = !isHeavy && !isAttack && !!(f & PF_DIG);
    const swAtk = isAttack ? clamp(1 - v.swing / SWING_T, 0, 1) : -1;
    const swDig = isDig ? (time * 4.2) % 1 : -1;
    const atkCurve = isAttack ? strikeSnapCurve(swAtk, 0.24, 0.58, 0.15) : null;
    const atkFade = isAttack ? (swAtk > 0.74 ? 1 - smoothstep(0.74, 1.0, swAtk) : 1) : 0;

    P.isAtk = isAttack ? 1 : 0;
    P.atkWind = atkCurve ? atkCurve.windup : 0;
    P.atkStrike = atkCurve ? atkCurve.strike : 0;
    P.atkFade = atkFade;
    P.isHeavy = isHeavy ? 1 : 0;
    P.heavyStrike = hS;
    P.heavyFade = hFade;
    P.guardK = guardK;
    P.isSwinging = isHeavy ? !!(hCurve?.isSwinging && alive) : !!(atkCurve?.isSwinging && alive);
    P.swingA = isDig ? Math.sin(swDig * Math.PI) : (isAttack ? Math.sin(swAtk * Math.PI) : 0);
    P.swingB = isDig ? Math.sin(swDig * Math.PI * 2) * 0.5 : (isAttack ? Math.sin(swAtk * Math.PI * 2) * 0.5 : 0);

    const wClass = weaponClassOf(held);
    const drawK = wClass === 'bow' ? clamp(Math.max(v.bowDraw, (f & PF_USING) ? 1 : 0), 0, 1) : 0;
    const useArm = wClass === 'bow' ? 0 : (f & PF_USING ? 1 : 0);

    P.use = f & PF_USING ? 1 : 0;
    P.amp = lie > 0 || !alive ? 0 : Math.min(0.8, v.moving * 0.14) * (f & PF_SNEAK ? 0.6 : 1);
    P.sprint = (f & PF_SPRINT) && P.amp > 0.2 ? 1 : 0;
    P.walk = v.anim;
    P.crouch = crouch;
    P.fly = f & PF_FLY ? 1 : 0;
    P.glide = f & PF_GLIDE ? 1 : 0;
    P.away = f & PF_AWAY && !(f & PF_SLEEP) ? 1 : 0;
    P.idle = time + v.slot * 1.7;

    const air = Math.max(P.glide, P.fly);
    const flyOnly = P.fly * (1 - P.glide);
    const runBlend = clamp(P.amp * 1.75, 0, 1) * (1 - air);
    const stance = clamp(1 - P.amp * 3.5, 0, 1) * (1 - air) * (1 - lie) * alive;
    P.stance = stance;
    const combatSuppress = clamp(Math.max(P.isAtk ? atkFade : 0, hBlend, guardK), 0, 1);
    const poiseW = stance * (1 - combatSuppress);
    const bowUpperW = wClass === 'bow'
      ? Math.max(poiseW, drawK * alive * (1 - lie) * (1 - air) * (1 - combatSuppress))
      : 0;
    const breath = Math.sin(P.idle * 1.85);
    const atkS = clamp(P.atkStrike, 0, 1.15);

    // ---- Articulated Pelvis & Lower-Body Kinematics (hips -> knees -> shins -> ankles) ----
    const strideBob = (Math.abs(Math.sin(P.walk)) * 0.048 - 0.022) * P.amp * (1 - air);
    const flyHover = Math.sin(P.idle * 2.6) * 0.044 * flyOnly + Math.sin(P.idle * 3.4) * 0.022 * P.glide;
    const atkCrouch = P.isAtk ? -(P.atkWind * (1 - clamp(P.atkStrike, 0, 1) * 0.5) * 0.036) * atkFade : 0;
    P.pelvisDrop = -0.012 * stance + strideBob + flyHover + atkCrouch;

    P.pelvisRx = P.glide * 0.44 + flyOnly * (0.15 + P.amp * 0.22);
    P.pelvisRy = 0.08 * stance
      + Math.sin(P.walk) * P.amp * 0.15 * (1 - air)
      + flyOnly * 0.18
      + (P.isAtk ? lerp(0.18 * P.atkWind, -0.24, atkS) * atkFade : 0);
    P.pelvisRz = Math.cos(P.walk) * P.amp * 0.04 * (1 - air) + P.glide * Math.sin(P.idle * 1.9) * 0.045;

    // Right leg (hipR -> kneeR -> ankleR, -X side)
    const phA = P.walk;
    const tuckA = Math.pow(Math.max(0, Math.sin(phA - 1.15)), 1.35);
    const cushionA = Math.max(0, Math.cos(phA + 0.25)) * 0.18;
    const walkHipA = Math.sin(phA) * P.amp * 1.24 * (1 - air);
    const walkKneeA = (0.10 + tuckA * (0.98 + P.sprint * 0.28) + cushionA) * runBlend;
    const toeOffA = Math.max(0, -Math.sin(phA - 0.35)) * 0.42;
    const heelStrikeA = -Math.max(0, Math.sin(phA + 0.45)) * 0.26;

    P.legARx = 0.06 * stance + walkHipA + P.glide * 0.28 + flyOnly * 0.18;
    P.legARy = -0.05 * stance;
    P.legARz = -0.048 * stance - P.glide * 0.05;
    P.kneeARx = 0.16 * stance + walkKneeA + P.glide * 0.64 + flyOnly * 0.46 + (P.isAtk ? P.atkWind * 0.16 * atkFade : 0);

    // Left leg (hipL -> kneeL -> ankleL, +X side)
    const phB = P.walk + Math.PI;
    const tuckB = Math.pow(Math.max(0, Math.sin(phB - 1.15)), 1.35);
    const cushionB = Math.max(0, Math.cos(phB + 0.25)) * 0.18;
    const walkHipB = Math.sin(phB) * P.amp * 1.24 * (1 - air);
    const walkKneeB = (0.10 + tuckB * (0.98 + P.sprint * 0.28) + cushionB) * runBlend;
    const toeOffB = Math.max(0, -Math.sin(phB - 0.35)) * 0.42;
    const heelStrikeB = -Math.max(0, Math.sin(phB + 0.45)) * 0.26;

    P.legBRx = -0.12 * stance + walkHipB - P.glide * 0.12 - flyOnly * 0.24;
    P.legBRy = 0.08 * stance;
    P.legBRz = 0.048 * stance + P.glide * 0.05;
    P.kneeBRx = 0.21 * stance + walkKneeB + P.glide * 0.94 + flyOnly * 0.82 + (P.isAtk ? P.atkWind * 0.20 * atkFade : 0);

    // ---- Articulated Torso (independent spine + chest bend, counter-coil & kinetic whip) ----
    const atkSpineRy = P.isAtk
      ? lerp(0.14 * P.atkWind, -0.20, atkS) * atkFade
      : (-P.swingA * 0.11 + P.swingB * 0.07);
    const atkChestRy = P.isAtk
      ? lerp(0.22 * P.atkWind, -0.32, atkS) * atkFade
      : (-P.swingA * 0.17 + P.swingB * 0.11);
    const atkTorsoRx = P.isAtk
      ? (-0.09 * P.atkWind * (1 - clamp(P.atkStrike, 0, 1)) + 0.19 * clamp(P.atkStrike, 0, 1.12)) * atkFade
      : (P.swingA * 0.08);

    P.spineRx = crouch * 0.22
      + (0.022 + breath * 0.008) * stance
      + P.amp * (0.09 + P.sprint * 0.07) * (1 - air)
      + P.glide * 0.13
      + flyOnly * (0.05 + P.amp * 0.08)
      + atkTorsoRx * 0.42;
    P.spineRy = 0.03 * stance
      - Math.sin(P.walk) * P.amp * 0.09 * (1 - air)
      + atkSpineRy;
    P.spineRz = -Math.cos(P.walk) * P.amp * 0.016 * (1 - air)
      + (P.isAtk ? -0.045 * clamp(P.atkStrike, 0, 1) * atkFade : 0);

    P.chestRx = crouch * 0.23
      + (0.024 + breath * 0.012) * stance
      + P.amp * (0.11 + P.sprint * 0.08) * (1 - air)
      + P.glide * 0.15
      + flyOnly * (0.06 + P.amp * 0.09)
      + atkTorsoRx * 0.58;
    P.chestRy = 0.05 * stance
      - Math.sin(P.walk) * P.amp * 0.14 * (1 - air)
      + atkChestRy;
    P.chestRz = -Math.cos(P.walk) * P.amp * 0.022 * (1 - air)
      + (P.isAtk ? -0.065 * clamp(P.atkStrike, 0, 1) * atkFade : 0);

    // ---- Articulated Arms (shoulder -> elbow -> wrist kinetic whip) ----
    const walkArmA = -Math.sin(P.walk) * P.amp * 1.05 * (1 - air);
    const atkArmRx = P.isAtk
      ? lerp(-2.25 * P.atkWind, -0.20, atkS) * atkFade
      : (-P.swingA * 2.02);
    const atkArmRy = P.isAtk
      ? lerp(-0.20 * P.atkWind, 0.60, atkS) * atkFade
      : (P.swingA * 0.34);
    const atkArmRz = P.isAtk
      ? lerp(-0.36 * P.atkWind, 0.30, atkS) * atkFade
      : (-P.swingB * 0.40);
    const idleArmMask = (1 - useArm) * (1 - P.swingA) * (1 - P.isAtk) * (1 - P.isHeavy);
    const idleSwayR = Math.sin(P.idle * 1.1) * 0.03 * (1 - P.away);
    const idleSwayZ = Math.sin(P.idle * 0.9) * 0.025;
    const idleSwayL = Math.sin(P.idle * 1.1 + 1) * 0.03 * (1 - P.away);

    P.shRRx = walkArmA
      + atkArmRx
      - useArm * 1.32
      - 0.10 * stance * idleArmMask
      + P.glide * 0.46
      + flyOnly * (0.16 + P.amp * 0.22)
      + idleSwayR;
    P.shRRy = atkArmRy + useArm * 0.26 - 0.06 * stance * idleArmMask;
    P.shRRz = -0.10 * stance * (1 - P.isAtk)
      - 0.05 * (1 - stance) * (1 - P.isAtk)
      + atkArmRz
      - P.glide * 0.46
      - flyOnly * (0.28 + P.amp * 0.12)
      + idleSwayZ;

    const pumpA = Math.max(0, -Math.sin(P.walk)) * P.amp * (0.78 + P.sprint * 0.36) * (1 - air);
    const atkElbA = P.isAtk
      ? lerp(-0.82 * P.atkWind, -0.22, atkS) * atkFade
      : (-P.swingA * 0.36);
    const idleElbMask = (1 - useArm) * (1 - P.swingA) * (1 - P.isAtk) * (1 - P.isHeavy);
    P.elRRx = -0.12
      - 0.20 * stance * idleElbMask
      - pumpA
      + atkElbA
      - useArm * 1.06
      - P.glide * 0.28
      - flyOnly * 0.26;
    P.wrRRx = -0.06 * stance * idleElbMask
      + (P.isAtk ? lerp(-0.42 * P.atkWind, 0.48, atkS) * atkFade : 0);
    P.wrRRz = P.isAtk ? lerp(-0.18 * P.atkWind, 0.24, atkS) * atkFade : 0;

    const walkArmB = Math.sin(P.walk) * P.amp * 1.05 * (1 - air);
    const atkOffRx = P.isAtk
      ? lerp(-0.38 * P.atkWind, 0.46, clamp(P.atkStrike, 0, 1.12)) * atkFade
      : (P.swingA * 0.36);
    P.shLRx = walkArmB
      + atkOffRx
      - 0.12 * stance * (1 - P.isAtk)
      + P.glide * 0.46
      + flyOnly * (0.12 + P.amp * 0.22)
      + idleSwayL;
    P.shLRy = 0.08 * stance + (P.isAtk ? -0.24 * clamp(P.atkStrike, 0, 1) * atkFade : 0);
    P.shLRz = 0.11 * stance
      + 0.06 * (1 - stance)
      + P.glide * 0.46
      + flyOnly * (0.30 + P.amp * 0.12)
      + (P.isAtk ? 0.20 * clamp(P.atkStrike, 0, 1) * atkFade : 0)
      - idleSwayZ;

    const pumpB = Math.max(0, Math.sin(P.walk)) * P.amp * (0.78 + P.sprint * 0.36) * (1 - air);
    const atkElbB = P.isAtk
      ? (-0.44 * P.atkWind - 0.18 * clamp(P.atkStrike, 0, 1)) * atkFade
      : (-P.swingA * 0.24);
    P.elLRx = -0.14
      - 0.24 * stance * (1 - P.isAtk)
      - pumpB
      + atkElbB
      - P.glide * 0.28
      - flyOnly * 0.30;
    P.wrLRx = -0.04 * stance;

    // ---- Athletic Weapon-Class Poise (distinct coiled combat stances per weapon archetype) ----
    if (poiseW > 1e-4 || bowUpperW > 1e-4) {
      switch (wClass) {
        case 'blade':
          P.pelvisRy = lerp(P.pelvisRy, 0.14, poiseW);
          P.spineRy = lerp(P.spineRy, 0.08, poiseW);
          P.chestRy = lerp(P.chestRy, 0.10, poiseW);
          P.kneeARx = lerp(P.kneeARx, 0.18, poiseW);
          P.kneeBRx = lerp(P.kneeBRx, 0.23, poiseW);
          P.shRRx = lerp(P.shRRx, -0.34 + idleSwayR, poiseW);
          P.shRRz = lerp(P.shRRz, -0.14 + idleSwayZ, poiseW);
          P.elRRx = lerp(P.elRRx, -0.46, poiseW);
          P.wrRRx = lerp(P.wrRRx, -0.14, poiseW);
          P.shLRx = lerp(P.shLRx, -0.28 + idleSwayL, poiseW);
          P.elLRx = lerp(P.elLRx, -0.44, poiseW);
          break;
        case 'greatsword':
          P.pelvisDrop -= 0.022 * poiseW;
          P.legARx = lerp(P.legARx, 0.14, poiseW);
          P.legBRx = lerp(P.legBRx, -0.26, poiseW);
          P.legARz = lerp(P.legARz, -0.09, poiseW);
          P.legBRz = lerp(P.legBRz, 0.09, poiseW);
          P.kneeARx = lerp(P.kneeARx, 0.34, poiseW);
          P.kneeBRx = lerp(P.kneeBRx, 0.44, poiseW);
          P.pelvisRy = lerp(P.pelvisRy, 0.24, poiseW);
          P.spineRy = lerp(P.spineRy, 0.12, poiseW);
          P.chestRy = lerp(P.chestRy, 0.18, poiseW);
          P.shRRx = lerp(P.shRRx, -0.68 + idleSwayR * 0.6, poiseW);
          P.shRRz = lerp(P.shRRz, -0.24 + idleSwayZ * 0.5, poiseW);
          P.elRRx = lerp(P.elRRx, -0.78, poiseW);
          P.wrRRx = lerp(P.wrRRx, -0.18, poiseW);
          P.shLRx = lerp(P.shLRx, -0.58 + idleSwayL * 0.6, poiseW);
          P.shLRy = lerp(P.shLRy, -0.42, poiseW);
          P.shLRz = lerp(P.shLRz, -0.18, poiseW);
          P.elLRx = lerp(P.elLRx, -0.66, poiseW);
          break;
        case 'bow': {
          const bw = bowUpperW;
          P.pelvisRy = lerp(P.pelvisRy, lerp(-0.42, -0.56, drawK), bw);
          P.spineRy = lerp(P.spineRy, lerp(-0.18, -0.22, drawK), bw);
          P.chestRy = lerp(P.chestRy, lerp(-0.28, -0.36, drawK), bw);
          P.legARx = lerp(P.legARx, 0.16, poiseW);
          P.legBRx = lerp(P.legBRx, -0.22, poiseW);
          P.kneeARx = lerp(P.kneeARx, 0.20 + drawK * 0.06, poiseW);
          P.kneeBRx = lerp(P.kneeBRx, 0.24 + drawK * 0.06, poiseW);
          P.shLRx = lerp(P.shLRx, lerp(-0.78, -1.34, drawK), bw);
          P.shLRy = lerp(P.shLRy, lerp(0.24, 0.34, drawK), bw);
          P.shLRz = lerp(P.shLRz, lerp(0.10, 0.12, drawK), bw);
          P.elLRx = lerp(P.elLRx, lerp(-0.34, -0.14, drawK), bw);
          P.shRRx = lerp(P.shRRx, lerp(-0.64, -1.38, drawK), bw);
          P.shRRy = lerp(P.shRRy, lerp(-0.26, -0.54, drawK), bw);
          P.shRRz = lerp(P.shRRz, lerp(-0.18, -0.42, drawK), bw);
          P.elRRx = lerp(P.elRRx, lerp(-0.74, -1.32, drawK), bw);
          break;
        }
        case 'staff':
          P.pelvisRy = lerp(P.pelvisRy, -0.16, poiseW);
          P.spineRy = lerp(P.spineRy, -0.06, poiseW);
          P.chestRy = lerp(P.chestRy, -0.12, poiseW);
          P.shRRx = lerp(P.shRRx, -0.86 + idleSwayR * 0.7, poiseW);
          P.shRRz = lerp(P.shRRz, -0.16 + idleSwayZ * 0.6, poiseW);
          P.elRRx = lerp(P.elRRx, -0.60, poiseW);
          P.wrRRx = lerp(P.wrRRx, 0.26, poiseW);
          P.shLRx = lerp(P.shLRx, -0.64 + Math.sin(P.idle * 2.1) * 0.06, poiseW);
          P.shLRy = lerp(P.shLRy, -0.24, poiseW);
          P.shLRz = lerp(P.shLRz, 0.22, poiseW);
          P.elLRx = lerp(P.elLRx, -0.84, poiseW);
          break;
        case 'polearm':
          P.pelvisDrop -= 0.024 * poiseW;
          P.kneeARx = lerp(P.kneeARx, 0.34, poiseW);
          P.kneeBRx = lerp(P.kneeBRx, 0.46, poiseW);
          P.legARx = lerp(P.legARx, 0.18, poiseW);
          P.legBRx = lerp(P.legBRx, -0.28, poiseW);
          P.legARz = lerp(P.legARz, -0.09, poiseW);
          P.legBRz = lerp(P.legBRz, 0.09, poiseW);
          P.pelvisRy = lerp(P.pelvisRy, 0.30, poiseW);
          P.spineRy = lerp(P.spineRy, 0.14, poiseW);
          P.chestRy = lerp(P.chestRy, 0.20, poiseW);
          P.shRRx = lerp(P.shRRx, 0.24 + idleSwayR * 0.5, poiseW);
          P.shRRz = lerp(P.shRRz, -0.24, poiseW);
          P.elRRx = lerp(P.elRRx, -0.86, poiseW);
          P.wrRRx = lerp(P.wrRRx, 0.14, poiseW);
          P.shLRx = lerp(P.shLRx, -0.94 + idleSwayL * 0.5, poiseW);
          P.shLRy = lerp(P.shLRy, -0.36, poiseW);
          P.shLRz = lerp(P.shLRz, -0.12, poiseW);
          P.elLRx = lerp(P.elLRx, -0.58, poiseW);
          break;
        default:
          break;
      }
    }

    // ---- Active Parry-Guard & Shield-Deflect Brace + Impact Recoil / Counter-Deflect Snap ----
    if (guardK > 0.01) {
      const guardGround = guardK * (1 - air);
      P.pelvisDrop -= 0.056 * guardGround;
      P.legARx = lerp(P.legARx, 0.24, guardGround);
      P.legBRx = lerp(P.legBRx, -0.58, guardGround);
      P.kneeARx = lerp(P.kneeARx, 0.50, guardGround);
      P.kneeBRx = lerp(P.kneeBRx, 0.88, guardGround);
      P.legARz = lerp(P.legARz, -0.11, guardGround);
      P.legBRz = lerp(P.legBRz, 0.11, guardGround);

      P.pelvisRy -= 0.30 * guardK;
      P.spineRy -= 0.18 * guardK;
      P.chestRy -= 0.28 * guardK;
      P.spineRx += 0.12 * guardK;
      P.chestRx += 0.14 * guardK;

      P.shLRx = lerp(P.shLRx, -1.18, guardK);
      P.shLRy = lerp(P.shLRy, -0.58, guardK);
      P.shLRz = lerp(P.shLRz, -0.22, guardK);
      P.elLRx = lerp(P.elLRx, -1.24, guardK);
      P.wrLRx = lerp(P.wrLRx, 0.22, guardK);

      P.shRRx = lerp(P.shRRx, -0.58, guardK);
      P.shRRy = lerp(P.shRRy, -0.24, guardK);
      P.shRRz = lerp(P.shRRz, -0.34, guardK);
      P.elRRx = lerp(P.elRRx, -0.92, guardK);
      P.wrRRx = lerp(P.wrRRx, -0.14, guardK);
    }

    if (pImp > 0.02) {
      if (pImp >= 0.55) {
        const recoil = (pImp - 0.55) / 0.45;
        P.chestRx -= 0.26 * recoil;
        P.chestRy += 0.34 * recoil;
        P.shLRx += 0.30 * recoil;
        P.elLRx -= 0.18 * recoil;
        P.pelvisDrop -= 0.018 * recoil * (1 - air);
        P.legBRx -= 0.10 * recoil * (1 - air);
        P.kneeARx += 0.14 * recoil * (1 - air);
        P.kneeBRx += 0.16 * recoil * (1 - air);
      } else {
        const deflect = Math.sin((pImp / 0.55) * Math.PI);
        P.chestRx += 0.24 * deflect;
        P.chestRy -= 0.42 * deflect;
        P.shLRx -= 0.36 * deflect;
        P.shLRz += 0.58 * deflect;
        P.elLRx += 0.44 * deflect;
      }
    }

    // ---- Heavy-Art Windup -> Explosive Strike -> Overshoot -> Weighted Follow-Through ----
    if (isHeavy && hBlend > 1e-4) {
      const hGround = 1 - air;
      const hS01 = clamp(hS, 0, 1);
      const hYawS = clamp(hS, 0, 1.05);
      P.pelvisDrop += (-0.072 * hWind * (1 - hS01 * 0.25) - 0.058 * hS01) * hFade * hGround;
      P.legARx = lerp(P.legARx, lerp(0.34, -0.60, hS01), hBlend * hGround);
      P.legBRx = lerp(P.legBRx, lerp(-0.70, 0.28, hS01), hBlend * hGround);
      P.kneeARx = lerp(P.kneeARx, lerp(0.64, 0.90, hS01), hBlend * hGround);
      P.kneeBRx = lerp(P.kneeBRx, lerp(1.04, 0.52, hS01), hBlend * hGround);
      P.legARz = lerp(P.legARz, -0.10, hBlend * hGround);
      P.legBRz = lerp(P.legBRz, 0.10, hBlend * hGround);

      P.pelvisRy = lerp(P.pelvisRy, lerp(0.32, -0.38, hYawS), hBlend);
      P.spineRy = lerp(P.spineRy, lerp(0.22, -0.26, hYawS), hBlend);
      P.chestRy = lerp(P.chestRy, lerp(0.34, -0.44, hYawS), hBlend);
      const heavyPitch = lerp(-0.22 * hWind, 0.36, hS) * hFade;
      P.spineRx += heavyPitch * 0.44;
      P.chestRx += heavyPitch * 0.56;
      P.spineRz += -0.10 * hS * hFade;
      P.chestRz += -0.14 * hS * hFade;

      P.shRRx = lerp(P.shRRx, lerp(-2.68, 0.42, hS), hBlend);
      P.shRRy = lerp(P.shRRy, lerp(-0.34, 0.86, hS), hBlend);
      P.shRRz = lerp(P.shRRz, lerp(-0.44, 0.42, hS), hBlend);
      P.elRRx = lerp(P.elRRx, lerp(-1.16, -0.18, hS), hBlend);
      P.wrRRx = lerp(P.wrRRx, lerp(-0.48, 0.62, hS), hBlend);
      P.wrRRz = lerp(P.wrRRz, lerp(-0.26, 0.34, hS), hBlend);

      // Off-hand drives forward during coil and whips back for counterbalance on strike
      P.shLRx = lerp(P.shLRx, lerp(-0.92, 0.78, hS), hBlend);
      P.shLRy = lerp(P.shLRy, lerp(-0.32, -0.42, hS), hBlend);
      P.shLRz = lerp(P.shLRz, lerp(-0.14, 0.52, hS), hBlend);
      P.elLRx = lerp(P.elLRx, lerp(-0.88, -0.36, hS), hBlend);
    }

    // Counter-plant grounded ankles after all stance/guard/Heavy-Art leg angles are finalized
    const plantK = clamp(Math.max(stance, guardK, hBlend), 0, 1) * (1 - air) * (1 - lie) * alive;
    P.ankleARx = -(P.legARx + P.kneeARx) * 0.94 * plantK
      + (toeOffA + heelStrikeA) * runBlend
      + P.glide * 0.48
      + flyOnly * 0.42;
    P.ankleBRx = -(P.legBRx + P.kneeBRx) * 0.94 * plantK
      + (toeOffB + heelStrikeB) * runBlend
      + P.glide * 0.54
      + flyOnly * 0.46;

    // Analytical hip-height contact seating so grounded stances never sink boots into the floor or hover
    if (plantK > 1e-4) {
      const maxReach = Math.max(
        groundedLegReach(P.legARx, P.legARz, P.kneeARx, P.ankleARx),
        groundedLegReach(P.legBRx, P.legBRz, P.kneeBRx, P.ankleBRx),
      );
      const groundSeatDrop = maxReach - HIP + 0.006;
      if (P.pelvisDrop < groundSeatDrop - 0.012) {
        P.pelvisDrop = lerp(P.pelvisDrop, groundSeatDrop - 0.002, plantK);
      } else if (P.pelvisDrop > groundSeatDrop + 0.018) {
        P.pelvisDrop = lerp(P.pelvisDrop, groundSeatDrop + 0.006, plantK);
      }
    }

    // Finalize combined torso angles & gaze-stabilized head tracking
    P.bodyRx = P.spineRx + P.chestRx;
    P.bodyRy = P.spineRy + P.chestRy;
    P.bodyRz = P.spineRz + P.chestRz;

    const gazeLock = clamp(Math.max(guardK, bowUpperW), 0, 1);
    const headYawComp = lerp(0.65, 0.96, gazeLock);
    P.headX = lie > 0 ? 0 : clamp(-pitch, -1.2, 1.2) - crouch * 0.45 + P.away * 0.55 - P.glide * 0.52 - flyOnly * 0.18 - guardK * 0.16;
    P.headY = lie > 0 ? 0 : clamp(wrap(look - by) - (P.pelvisRy + P.bodyRy) * headYawComp, -1.25, 1.25);

    // Build pelvis world transform and pelvis-relative base matrix for BoxBatch compatibility
    mPart.makeTranslation(0, HIP + P.pelvisDrop, 0);
    if (P.pelvisRx || P.pelvisRy || P.pelvisRz) {
      eul.set(P.pelvisRx, P.pelvisRy, P.pelvisRz, 'YXZ');
      mRot.makeRotationFromEuler(eul);
      mPart.multiply(mRot);
    }
    mPelvis.multiplyMatrices(mBase, mPart);
    mTmp.makeTranslation(0, -HIP, 0);
    mPelvisBase.multiplyMatrices(mPelvis, mTmp);

    const meta = this.getModelMeta(armor, wings, trinket, cape);
    const parts = meta.parts;
    const rig = rigOf(parts);
    const J = this.joints;
    let hand = -1;
    let hasKneeA = false, hasKneeB = false;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i], pp = part.p, par = rig ? rig[i] : -1;
      let rx = 0, ry = 0, rz = 0;
      let useKneeMat: THREE.Matrix4 | null = null;
      let kneeOffsetY = 0;

      switch (part.a) {
        case 'legA': {
          rx = P.legARx; ry = P.legARy; rz = P.legARz;
          const oy = part.o?.[1] ?? 0;
          if (hasKneeA && oy < -5.8 * PU) {
            useKneeMat = mKneeA; kneeOffsetY = KNEE_DROP;
          } else if (hasKneeA && oy <= -4.9 * PU && oy >= -5.8 * PU) {
            useKneeMat = mKneeCapA; kneeOffsetY = KNEE_CAP_DROP;
          }
          break;
        }
        case 'legB': {
          rx = P.legBRx; ry = P.legBRy; rz = P.legBRz;
          const oy = part.o?.[1] ?? 0;
          if (hasKneeB && oy < -5.8 * PU) {
            useKneeMat = mKneeB; kneeOffsetY = KNEE_DROP;
          } else if (hasKneeB && oy <= -4.9 * PU && oy >= -5.8 * PU) {
            useKneeMat = mKneeCapB; kneeOffsetY = KNEE_CAP_DROP;
          }
          break;
        }
        case 'body':
          rx = P.bodyRx; ry = P.bodyRy; rz = P.bodyRz;
          break;
        case 'armA':
          rx = P.shRRx; ry = P.shRRy; rz = P.shRRz;
          break;
        case 'armB':
          rx = P.shLRx; ry = P.shLRy; rz = P.shLRz;
          break;
        case 'foreA':
          rx = P.elRRx;
          if (hand < 0) hand = i;
          break;
        case 'foreB':
          rx = P.elLRx;
          break;
        case 'head':
          rx = P.headX;
          ry = P.headY + (P.isAtk ? 0.16 * clamp(P.atkStrike, 0, 1) * atkFade : P.swingA * 0.14);
          break;
        case 'wingL':
        case 'wingR': {
          const sgn = part.a === 'wingL' ? 1 : -1;
          const active = P.glide || P.fly;
          const flap = active ? Math.sin(P.idle * 12.2) * 0.62 : Math.sin(P.idle * 1.8) * 0.06;
          ry = sgn * (active ? -0.16 + flap * 0.68 : -0.82 + flap);
          rz = sgn * (active ? 0.20 + flap * 0.58 : -0.14);
          rx = active ? -0.26 : 0.08;
          break;
        }
        case 'orbA':
          ry = P.idle * 2.1; rx = Math.sin(P.idle * 3.1) * 0.22; rz = 0.25; break;
        case 'orbB':
          ry = P.idle * 2.1 + Math.PI; rx = Math.cos(P.idle * 3.1) * 0.22; rz = -0.25; break;
        case 'capeA': {
          const atkWhip = P.isAtk ? clamp(P.atkStrike, 0, 1) * 0.26 * atkFade : 0;
          rx = 0.16 + P.amp * (0.72 + P.sprint * 0.22) + P.glide * 0.68 + flyOnly * (0.48 + P.amp * 0.24) + atkWhip + Math.sin(P.idle * 3.2) * (0.06 + P.glide * 0.05);
          rz = (P.isAtk ? -0.14 * clamp(P.atkStrike, 0, 1) * atkFade : 0) + Math.sin(P.walk) * P.amp * 0.06;
          break;
        }
        case 'capeB': {
          const atkWhipB = P.isAtk ? clamp(P.atkStrike, 0, 1) * 0.22 * atkFade : 0;
          rx = 0.10 + P.amp * (0.38 + P.sprint * 0.18) + P.glide * 0.34 + flyOnly * 0.24 + atkWhipB + Math.sin(P.idle * 4.6 - 0.9) * (0.09 + P.amp * 0.14 + P.glide * 0.08);
          break;
        }
      }

      if (useKneeMat) {
        J[i].copy(useKneeMat);
      } else {
        mPart.makeTranslation(pp[0], pp[1], pp[2]);
        if (rx || ry || rz) { eul.set(rx, ry, rz, 'YXZ'); mRot.makeRotationFromEuler(eul); mPart.multiply(mRot); }
        J[i].multiplyMatrices(par >= 0 ? J[par] : mPelvisBase, mPart);
      }

      if (i < PLAYER_PARTS.length) {
        if (part.a === 'legA' && !hasKneeA) {
          mPart.makeTranslation(0, -KNEE_DROP, 0);
          if (P.kneeARx) { mRot.makeRotationX(P.kneeARx); mPart.multiply(mRot); }
          mKneeA.multiplyMatrices(J[i], mPart);
          mPart.makeTranslation(0, -KNEE_CAP_DROP, 0);
          if (P.kneeARx) { mRot.makeRotationX(P.kneeARx * 0.5); mPart.multiply(mRot); }
          mKneeCapA.multiplyMatrices(J[i], mPart);
          hasKneeA = true;
        } else if (part.a === 'legB' && !hasKneeB) {
          mPart.makeTranslation(0, -KNEE_DROP, 0);
          if (P.kneeBRx) { mRot.makeRotationX(P.kneeBRx); mPart.multiply(mRot); }
          mKneeB.multiplyMatrices(J[i], mPart);
          mPart.makeTranslation(0, -KNEE_CAP_DROP, 0);
          if (P.kneeBRx) { mRot.makeRotationX(P.kneeBRx * 0.5); mPart.multiply(mRot); }
          mKneeCapB.multiplyMatrices(J[i], mPart);
          hasKneeB = true;
        }
      }

      const r = part.r, s = part.s, o = part.o;
      if (r) { eul.set(r[0], r[1], r[2], 'XYZ'); mTmp.makeRotationFromEuler(eul); } else mTmp.identity();
      // Base PLAYER_PARTS, worn armorPartsFor, capeParts, and sculpted WingRig tiers are rendered by the high-craft
      // sculpted 3D rig, sculpted armor meshes, 3-segment Hero Mantle, and WingRig in `this.group`.
      const isSculptWingPart = (part.a === 'wingL' || part.a === 'wingR') && !!wings && isWingKey(wings);
      const isHiddenInBatch = i < meta.armorEnd || i >= meta.capeStart || isSculptWingPart;
      if (isHiddenInBatch) {
        mTmp.scale(vS.set(HIDDEN_BOX_SCALE, HIDDEN_BOX_SCALE, HIDDEN_BOX_SCALE));
      } else {
        mTmp.scale(vS.set(s[0], s[1], s[2]));
      }
      if (o) mTmp.setPosition(o[0], o[1] + kneeOffsetY, o[2]);
      mBox.multiplyMatrices(J[i], mTmp);
      batch.add(mBox, part.c, sky, blk, flash, part.e ?? 0, part.t ?? 0, s[0], s[1], s[2]);
    }

    // ---- Drive True Nested Multi-Joint Sculpted Skeletal Rig ----
    const sculpt = this.acquireRig(v.slot);
    if (sculpt) {
      const geos = this.ensureBodyGeos();

      // Sync sculpted armor bundle cleanly when loadout changes (cached, zero per-frame allocations)
      const curArmorKey = `${armor[0] ?? ''}|${armor[1] ?? ''}|${armor[2] ?? ''}`;
      const bundle = this.getArmorBundle(armor);
      if (sculpt.armorKey !== curArmorKey) {
        sculpt.armorKey = curArmorKey;
        for (const slotKey of ARMOR_SLOT_KEYS) {
          applyArmorSlot(sculpt.armorMounts[slotKey], bundle[slotKey], geos.empty);
        }
      }

      // Sync 3-segment Hero Mantle / Cloak palette (equipped cape > armor bundle mantle > sleek adventurer mantle)
      const mantleStyle: MantleStyle = (cape && CAPE_MANTLES[cape])
        ? CAPE_MANTLES[cape]
        : bundle.mantle
          ? {
            base: bundle.mantle.base,
            trim: bundle.mantle.trim,
            tattered: bundle.mantle.tattered,
            emissive: clamp(bundle.mantle.emissive, 0, 0.45),
          }
          : DEFAULT_MANTLE;

      const { key: curMantleKey, geos: mGeos } = this.getMantleGeos(mantleStyle);
      if (sculpt.mantleKey !== curMantleKey) {
        sculpt.mantleKey = curMantleKey;
        sculpt.capeMesh1.geometry = mGeos[0];
        sculpt.capeMesh2.geometry = mGeos[1];
        sculpt.capeMesh3.geometry = mGeos[2];
      }
      sculpt.mantleEmissive = clamp(mantleStyle.emissive, 0, 0.45);

      // Update per-rig lighting uniforms
      sculpt.light.set(sky, blk, flash * 0.72, 0);
      sculpt.clothLight.set(sky, blk, flash * 0.72, sculpt.mantleEmissive);

      // Compute frame dt & yaw angular velocity for secondary cloth whip & trail updates
      const rawDt = sculpt._hasTime ? time - sculpt._prevTime : 0;
      const dt = rawDt > 0 && rawDt < 0.25 ? rawDt : 0;
      const movedSq = sculpt._hasTime
        ? (x - sculpt._prevX) ** 2 + (y - sculpt._prevY) ** 2 + (z - sculpt._prevZ) ** 2
        : 0;
      if (movedSq > 6.25 || v.deadT >= 0) {
        sculpt.slashTrail.clear();
      }
      if (dt > 1e-4) {
        const dyaw = wrap(by - sculpt._prevYaw);
        sculpt._yawVel = lerp(sculpt._yawVel, clamp(dyaw / dt, -14, 14), 1 - Math.exp(-10 * dt));
      } else if (!sculpt._hasTime) {
        sculpt._yawVel = 0;
      }
      sculpt._hasTime = true;
      sculpt._prevTime = time;
      sculpt._prevYaw = by;
      sculpt._prevX = x;
      sculpt._prevY = y;
      sculpt._prevZ = z;

      // Apply root transform matching mBase (position + YXZ rotation, including sleep/lie & death topple)
      if (lie > 0 || v.deadT >= 0) {
        vP.setFromMatrixPosition(mBase);
        eul.setFromRotationMatrix(mBase, 'YXZ');
        sculpt.root.position.copy(vP);
        sculpt.root.rotation.copy(eul);
      } else {
        sculpt.root.position.set(x, y - crouch * 0.06, z);
        sculpt.root.rotation.set(0, by + Math.PI, 0, 'YXZ');
      }

      // Pelvis -> Spine -> Chest -> Neck -> Head
      sculpt.pelvis.position.set(0, HIP + P.pelvisDrop, 0);
      sculpt.pelvis.rotation.set(P.pelvisRx, P.pelvisRy, P.pelvisRz, 'YXZ');

      sculpt.spine.rotation.set(P.spineRx, P.spineRy, P.spineRz, 'YXZ');
      sculpt.chest.rotation.set(P.chestRx, P.chestRy, P.chestRz, 'YXZ');

      const totalHeadY = P.headY + (P.isAtk ? 0.16 * clamp(P.atkStrike, 0, 1) * atkFade : P.swingA * 0.14);
      sculpt.neck.rotation.set(P.headX * 0.35, totalHeadY * 0.35, 0, 'YXZ');
      sculpt.head.rotation.set(P.headX * 0.65, totalHeadY * 0.65, 0, 'YXZ');

      // Right arm: shoulderR -> pauldronMountR / upperArmR -> elbowR -> forearmR -> wristR -> weaponMount
      sculpt.shoulderR.rotation.set(P.shRRx, P.shRRy, P.shRRz, 'YXZ');
      const liftR = clamp(-P.shRRx * 0.20 + Math.max(0, -P.shRRz) * 0.28, -0.06, 0.40);
      sculpt.pauldronMountR.rotation.set(-P.shRRx * 0.14, 0, -liftR * 0.36, 'YXZ');
      sculpt.elbowR.rotation.set(P.elRRx, 0, 0, 'YXZ');
      sculpt.wristR.rotation.set(P.wrRRx, 0, P.wrRRz, 'YXZ');

      // Left arm: shoulderL -> pauldronMountL / upperArmL -> elbowL -> forearmL -> wristL (+ sculpted parryBuckler)
      sculpt.shoulderL.rotation.set(P.shLRx, P.shLRy, P.shLRz, 'YXZ');
      const liftL = clamp(-P.shLRx * 0.20 + Math.max(0, P.shLRz) * 0.28, -0.06, 0.40);
      sculpt.pauldronMountL.rotation.set(-P.shLRx * 0.14, 0, liftL * 0.36, 'YXZ');
      sculpt.elbowL.rotation.set(P.elLRx, 0, 0, 'YXZ');
      sculpt.wristL.rotation.set(P.wrLRx, 0, 0, 'YXZ');

      // Dynamic Tiered Sculpted Offhand Shields, Parry Bucklers, Arcane Focuses & Back-Gear Props
      const hasSculptWings = !!wings && isWingKey(wings);
      const offhandPlan = resolvePlayerOffhandSlots(held, wClass, armor, trinket);
      const channelK = clamp(Math.max(P.use, P.isAtk ? atkFade : 0, isHeavy ? hFade : 0), 0, 1);

      // Sync cached wristL offhand model (tiered shield/buckler on parryBuckler OR arcane focus on offhandFocusMount)
      if (sculpt.wristOffhandKey !== offhandPlan.wristKey) {
        if (sculpt.wristOffhandGroup) {
          disposeOffhandModel(sculpt.wristOffhandGroup);
          sculpt.wristOffhandGroup = null;
        }
        sculpt.wristOffhandKey = offhandPlan.wristKey;
        if (offhandPlan.wristKey) {
          const built = buildOffhandModel(offhandPlan.wristKey);
          if (offhandPlan.wristCategory === 'focus') {
            sculpt.offhandFocusMount.add(built);
          } else {
            sculpt.parryBuckler.add(built);
          }
          sculpt.wristOffhandGroup = built;
        }
      }

      const showBuckler = offhandPlan.wristCategory === 'shield' && wClass !== 'bow' && (guardK > 0.08 || pImp > 0.05);
      const showFocus = offhandPlan.wristCategory === 'focus' && wClass !== 'bow' && alive > 0 && lie <= 0;

      sculpt.parryBuckler.visible = showBuckler && !!sculpt.wristOffhandGroup;
      sculpt.parryBuckler.userData.offhandKey = offhandPlan.wristCategory === 'shield' ? sculpt.wristOffhandKey : '';
      if (sculpt.parryBuckler.visible && sculpt.wristOffhandGroup) {
        const bScale = 0.62 * (0.90 + 0.10 * clamp(guardK + pImp * 0.45, 0, 1));
        sculpt.parryBuckler.scale.setScalar(bScale);
        updateOffhandAnim(sculpt.wristOffhandGroup, P.idle, guardK, pImp, channelK);
      }

      sculpt.offhandFocusMount.visible = showFocus && !!sculpt.wristOffhandGroup;
      sculpt.offhandFocusMount.userData.offhandKey = offhandPlan.wristCategory === 'focus' ? sculpt.wristOffhandKey : '';
      if (sculpt.offhandFocusMount.visible && sculpt.wristOffhandGroup) {
        const fScale = 0.62 * (1 + channelK * 0.06 + guardK * 0.04);
        sculpt.offhandFocusMount.scale.setScalar(fScale);
        updateOffhandAnim(sculpt.wristOffhandGroup, P.idle, guardK, pImp, channelK);
      }

      // Sync cached back-gear prop (ranger_quiver on chest back for bows; sovereign_scabbard on back or hip if wings equipped)
      if (sculpt.backOffhandKey !== offhandPlan.backKey) {
        if (sculpt.backOffhandGroup) {
          disposeOffhandModel(sculpt.backOffhandGroup);
          sculpt.backOffhandGroup = null;
        }
        sculpt.backOffhandKey = offhandPlan.backKey;
        if (offhandPlan.backKey) {
          const built = buildOffhandModel(offhandPlan.backKey);
          const targetMount = (offhandPlan.backKey === 'sovereign_scabbard' && hasSculptWings)
            ? sculpt.hipGearMount
            : sculpt.backGearMount;
          targetMount.add(built);
          sculpt.backOffhandGroup = built;
        }
      }

      if (sculpt.backOffhandGroup && sculpt.backOffhandKey && alive > 0 && lie <= 0) {
        const useHipMount = sculpt.backOffhandKey === 'sovereign_scabbard' && hasSculptWings;
        const activeMount = useHipMount ? sculpt.hipGearMount : sculpt.backGearMount;
        if (sculpt.backOffhandGroup.parent !== activeMount) {
          activeMount.add(sculpt.backOffhandGroup);
        }
        if (useHipMount) {
          sculpt.backGearMount.visible = false;
          sculpt.backGearMount.userData.offhandKey = '';
          sculpt.hipGearMount.visible = true;
          sculpt.hipGearMount.userData.offhandKey = sculpt.backOffhandKey;
          sculpt.hipGearMount.scale.setScalar(0.60);
        } else {
          sculpt.hipGearMount.visible = false;
          sculpt.hipGearMount.userData.offhandKey = '';
          sculpt.backGearMount.visible = true;
          sculpt.backGearMount.userData.offhandKey = sculpt.backOffhandKey;
          if (sculpt.backOffhandKey === 'ranger_quiver') {
            if (hasSculptWings) {
              sculpt.backGearMount.position.set(-2.55 * PU, 2.35 * PU, -5.15 * PU);
            } else {
              sculpt.backGearMount.position.set(-1.85 * PU, 3.35 * PU, -5.05 * PU);
            }
            sculpt.backGearMount.rotation.set(-0.14, Math.PI, 0, 'YXZ');
            sculpt.backGearMount.scale.setScalar(0.72);
          } else {
            sculpt.backGearMount.position.set(0.45 * PU, 3.25 * PU, -5.15 * PU);
            sculpt.backGearMount.rotation.set(-0.14, Math.PI, -0.46, 'YXZ');
            sculpt.backGearMount.scale.setScalar(0.70);
          }
        }
        const backChannel = sculpt.backOffhandKey === 'ranger_quiver' ? drawK : channelK;
        updateOffhandAnim(sculpt.backOffhandGroup, P.idle, guardK, pImp, backChannel);
      } else {
        sculpt.backGearMount.visible = false;
        sculpt.backGearMount.userData.offhandKey = '';
        sculpt.hipGearMount.visible = false;
        sculpt.hipGearMount.userData.offhandKey = '';
      }

      // Right leg: hipR -> thighR -> kneeR (kneeCapR at half angle) -> shinR -> ankleR -> bootR
      sculpt.hipR.rotation.set(P.legARx, P.legARy, P.legARz, 'YXZ');
      sculpt.kneeR.rotation.set(P.kneeARx, 0, 0, 'YXZ');
      sculpt.kneeCapR.rotation.set(-P.kneeARx * 0.5, 0, 0, 'YXZ');
      sculpt.ankleR.rotation.set(P.ankleARx, 0, 0, 'YXZ');

      // Left leg: hipL -> thighL -> kneeL (kneeCapL at half angle) -> shinL -> ankleL -> bootL
      sculpt.hipL.rotation.set(P.legBRx, P.legBRy, P.legBRz, 'YXZ');
      sculpt.kneeL.rotation.set(P.kneeBRx, 0, 0, 'YXZ');
      sculpt.kneeCapL.rotation.set(-P.kneeBRx * 0.5, 0, 0, 'YXZ');
      sculpt.ankleL.rotation.set(P.ankleBRx, 0, 0, 'YXZ');

      // 3-segment velocity-reactive Hero Mantle / Cloak with traveling sine waves & angular-velocity sway
      const heavyWhip = P.isHeavy ? clamp(P.heavyStrike, 0, 1.0) * 0.78 * P.heavyFade : 0;
      const atkWhip = Math.max(
        P.isAtk ? clamp(P.atkStrike, 0, 1.15) * 0.42 * atkFade : P.swingA * 0.16,
        heavyWhip,
      );
      const targetWhipX = clamp(
        0.14
        + P.amp * (0.68 + P.sprint * 0.28) * (1 - air)
        + P.glide * 0.88
        + flyOnly * (0.56 + P.amp * 0.26)
        + atkWhip
        + Math.abs(sculpt._yawVel) * 0.06,
        0.08,
        1.48,
      );
      const targetWhipZ = clamp(
        -sculpt._yawVel * 0.12
        - (P.chestRy + P.spineRy + P.pelvisRy) * (P.isHeavy ? 0.42 : 0.24)
        + Math.sin(P.walk) * P.amp * 0.08 * (1 - air),
        -0.78,
        0.78,
      );
      const kCape = dt > 0 ? 1 - Math.exp(-9.0 * dt) : 1;
      sculpt._capeWhipX = lerp(sculpt._capeWhipX, targetWhipX, kCape);
      sculpt._capeWhipZ = lerp(sculpt._capeWhipZ, targetWhipZ, kCape);

      const waveAmp = 0.055 + P.amp * 0.095 + P.sprint * 0.05 + P.glide * 0.075 + flyOnly * 0.05;
      const w1 = Math.sin(P.idle * 3.8) * waveAmp;
      const w2 = Math.sin(P.idle * 4.4 - 1.1) * waveAmp * 1.45;
      const w3 = Math.sin(P.idle * 5.0 - 2.2) * waveAmp * 1.95;

      sculpt.capeSeg1.rotation.set(sculpt._capeWhipX * 0.58 + w1, 0, sculpt._capeWhipZ * 0.45, 'YXZ');
      sculpt.capeSeg2.rotation.set(sculpt._capeWhipX * 0.36 + w2, 0, sculpt._capeWhipZ * 0.62, 'YXZ');
      sculpt.capeSeg3.rotation.set(sculpt._capeWhipX * 0.24 + w3, 0, sculpt._capeWhipZ * 0.78, 'YXZ');

      // Update sculpted articulated 6-tier WingRig mounted cleanly on the upper chest/shoulder blades
      if (wings && isWingKey(wings)) {
        if (sculpt.wingKey !== wings || !sculpt.wingRig) {
          if (sculpt.wingRig) {
            sculpt.wingAnchor.remove(sculpt.wingRig.root);
            sculpt.wingRig.dispose();
            sculpt.wingRig = null;
          }
          const next = createWingRig(wings);
          sculpt.wingRig = next;
          sculpt.wingKey = next ? wings : '';
          if (next) sculpt.wingAnchor.add(next.root);
        }
        if (sculpt.wingRig) {
          sculpt.wingAnchor.visible = true;
          const vy = (v.y - v.py) * 60;
          const bank = clamp(sculpt._yawVel * 0.28, -1, 1);
          const isAirborne = P.glide > 0 || P.fly > 0 || !(f & PF_GROUND) || Math.abs(vy) > 0.6 || v.fallV > 0.8;

          const isSteepDive =
            (P.glide > 0 && (vy < -6.5 || v.fallV > 8.0 || (pitch < -0.65 && vy < -2.5))) ||
            (!(f & PF_GROUND) && !P.glide && !P.fly && (v.fallV > 7.5 || vy < -8.5));

          let targetFlare: number;
          if (v.wingFlare >= 0) {
            targetFlare = clamp(v.wingFlare, 0, 1);
          } else if (isSteepDive) {
            // Steep dive-slam plunges fold & sweep wings sleekly aft rather than flaring open
            targetFlare = 0.0;
          } else if (P.glide || P.fly) {
            targetFlare = 1.0;
          } else if (!(f & PF_GROUND) || isAirborne) {
            targetFlare = 0.90;
          } else {
            targetFlare = clamp(P.sprint * 0.22 + P.amp * 0.10, 0, 0.24);
          }

          sculpt._wingFlareBlend = dt > 0
            ? lerp(sculpt._wingFlareBlend, targetFlare, 1 - Math.exp(-8.5 * dt))
            : targetFlare;

          let mode: WingFlightMode = 'idle';
          if (P.glide) {
            if (vy > 0.35) mode = 'flap';
            else if (vy < -6.5 || v.fallV > 8.0 || (pitch < -0.65 && vy < -2.5)) mode = 'dive';
            else mode = 'glide';
          } else if (P.fly) {
            mode = v.moving > 7.5 && vy <= 0.2 ? 'glide' : 'flap';
          } else if (!(f & PF_GROUND) && (v.fallV > 7.5 || vy < -8.5)) {
            mode = 'dive';
          }
          if (targetFlare >= 0.75 && mode === 'idle') {
            mode = vy < -5.5 ? 'dive' : (vy > 0.35 || !(f & PF_GROUND) ? 'flap' : 'glide');
          }

          sculpt.wingRig.update(dt > 0 ? dt : 1 / 60, P.idle, {
            mode,
            speed: v.moving,
            vy,
            bank,
            pitch,
            skyLight: sky,
            blockLight: blk,
            hurtFlash: flash,
          });

          // Smooth grounded wing fold vs airborne flare modulation (with extra aft tuck during dive-slam)
          const flareK = clamp(sculpt._wingFlareBlend, 0, 1);
          const foldK = 1 - flareK;
          const diveTuck = mode === 'dive' ? 0.22 : 0;
          sculpt.wingRig.shoulderL.rotation.y += 0.42 * foldK - 0.22 * flareK + diveTuck;
          sculpt.wingRig.shoulderR.rotation.y += -0.42 * foldK + 0.22 * flareK - diveTuck;
          sculpt.wingRig.shoulderL.rotation.z += -0.22 * foldK + 0.18 * flareK;
          sculpt.wingRig.shoulderR.rotation.z += 0.22 * foldK - 0.18 * flareK;
          sculpt.wingRig.elbowL.rotation.y += 0.34 * foldK + diveTuck * 0.8;
          sculpt.wingRig.elbowR.rotation.y -= 0.34 * foldK + diveTuck * 0.8;

          sculpt.wingAnchor.userData.wingFlare = sculpt._wingFlareBlend;
        }
      } else {
        sculpt.wingAnchor.visible = false;
        sculpt._wingFlareBlend = 0;
        sculpt.wingAnchor.userData.wingFlare = 0;
      }

      // Recompute full nested world matrices so weaponMount & trail anchors are exact this frame
      sculpt.root.updateMatrixWorld(true);

      // Update live world-space weapon slash trail ribbon during active swing frames
      const pal = slashTrailPalette(held, mantleStyle);
      sculpt.slashTrail.setColors(pal.core, pal.rim);
      sculpt.slashTrail.update(dt, time, sculpt.trailBase, sculpt.trailTip, P.isSwinging);

      if (held) {
        const isBow = wClass === 'bow';
        this.hold((isBow ? sculpt.leftWeaponMount : sculpt.weaponMount).matrixWorld, held, sky, blk, true, isBow);
      }
    } else if (held && hand >= 0) {
      this.hold(J[hand], held, sky, blk, false, false);
    }
  }

  /** The held item in the active weapon fist: blocks as small cubes, bows vertical in the extended bow hand, tools/weapons ahead of the right fist. */
  private hold(J: THREE.Matrix4, key: string, sky: number, blk: number, fromWeaponMount: boolean, isBow = false): void {
    let h = this.held.find((q) => !q.used && q.key === key) ?? this.held.find((q) => !q.used);
    if (!h) {
      if (this.held.length >= MAX_HELD) return;
      const light = new THREE.Vector4(1, 0, 0, 0), mesh = new THREE.Mesh(this.items.get(key), this.mat);
      mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
      mesh.onBeforeRender = (_r, _s, _c, _g, material) => { (material as THREE.ShaderMaterial).uniforms.uObj.value.copy(light); (material as THREE.ShaderMaterial).uniformsNeedUpdate = true; };
      h = { mesh, key, light, used: false };
      this.held.push(h); this.group.add(mesh);
    }
    if (h.key !== key) { h.key = key; h.mesh.geometry = this.items.get(key); }
    h.used = true; h.mesh.visible = true;
    const d = ITEMS.get(key), cube = this.items.isCube(key), tool = !!d?.tool || !!d?.weapon;
    if (fromWeaponMount) {
      mTmp.identity();
    } else {
      mTmp.makeTranslation(HAND[0], HAND[1], HAND[2]);
    }
    if (cube) { mRot.makeScale(0.24, 0.24, 0.24); mRot.setPosition(0, -0.04, 0.1); }
    else if (isBow) {
      // Bows & crossbows are authored along +45 deg in XY (aim +X/+Y, upper limb -X/+Y, grip at +0.16,+0.14):
      // align aim -> +Z and upper limb -> +Y in leftWeaponMount space so the riser sits directly in the extended left fist.
      eul.set(0, -Math.PI / 2, -Math.PI / 4, 'YXZ'); mRot.makeRotationFromEuler(eul);
      const s = 0.66;
      mRot.scale(vS.set(s, s, s));
      mRot.setPosition(0, 0.01, -0.11);
    }
    else {
      // the sprite's plane along the arm's forward line, its upper right corner (a blade's tip) pointing ahead and up
      eul.set(tool ? -Math.PI / 4 - 0.35 : -0.3, -Math.PI / 2, 0, 'YXZ'); mRot.makeRotationFromEuler(eul);
      const s = tool ? 0.62 : 0.42;
      mRot.scale(vS.set(s, s, s));
      mRot.setPosition(0, tool ? 0.02 : -0.04, tool ? 0.18 : 0.12);
    }
    mTmp.multiply(mRot);
    h.mesh.matrix.multiplyMatrices(J, mTmp);
    h.mesh.matrixWorldNeedsUpdate = true;
    h.light.set(sky, blk, 0, 0);
  }

  /** A soft dark patch on the ground under the feet, as the creatures have. */
  private contact(w: World, sh: ShadowBatch, v: PlayerView, alpha: number, dayAmt: number): void {
    const cx = v.px + (v.x - v.px) * alpha, cz = v.pz + (v.z - v.pz) * alpha, y = v.py + (v.y - v.py) * alpha, rad = 0.42, yy = Math.floor(y + 0.3);
    if (T_LIQUID[w.getBlock(Math.floor(cx), Math.floor(y + 0.1), Math.floor(cz))]) return;
    const day = 0.4 + 0.6 * dayAmt, sky = v.ls < 0 ? 1 : v.ls;
    for (let bx = Math.floor(cx - rad); bx <= Math.floor(cx + rad); bx++) for (let bz = Math.floor(cz - rad); bz <= Math.floor(cz + rad); bz++) {
      if (T_SOLID[w.getBlock(bx, yy, bz)]) continue;
      for (let by = yy - 1; by >= yy - 4; by--) {
        const id = w.getBlock(bx, by, bz);
        if (T_LIQUID[id]) break;
        if (!T_SOLID[id]) continue;
        const hgt = Math.max(0, y - (by + 1));
        sh.add(bx, by + 1, bz, cx, cz, rad * (1 + hgt * 0.05), 0.6 * Math.max(0, 1 - hgt / 12) * (0.35 + 0.65 * sky * day));
        break;
      }
    }
  }
}

const EMPTY: readonly string[] = ['', '', ''];
