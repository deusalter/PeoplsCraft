// Other players as drawn: the view of one (what the snapshots say, plus the walk, the swing, the flash and the fall that
// only drawing needs), a sculpted multi-joint articulated 3D body (pelvis -> torso -> neck/head, shoulders -> elbows,
// hips -> knees -> shins/boots) built with `buildLoftedArmorGeo`, worn armor/wings/cape/trinkets riding the exact same
// articulated joints through the creatures' batch, and the held item in its fist.
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise';
import { T_BOX, T_LIQUID, T_OPAQUE, T_SOLID, texLayer } from '../data/blocks';
import { item } from '../data/items';
import { type Part, rigOf } from '../data/mobs';
import { HAND, HIP, PLAYER_PARTS, capeParts, trinketParts, wingParts } from '../data/playerModel';
import { wingOf } from '../data/mobility';
import { PF_AWAY, PF_DIG, PF_FLY, PF_GLIDE, PF_GROUND, PF_SLEEP, PF_SNEAK, PF_SPRINT, PF_USING, type PlayerInfo } from '../net/protocol';
import type { World } from '../world/world';
import { armorPartsFor } from './armorModels';
import { type BoxBatch, type ShadowBatch, makeItemMaterial } from './batches';
import { buildCurvedPlateGeo, buildLoftedArmorGeo, strikeSnapCurve, type RGB } from './bossRig';
import { U } from './gfx';
import type { ItemModels } from './itemModel';
import { createWingRig, isWingKey, type WingFlightMode, type WingRig } from './wingModels';

/** Seconds of one swing of the arm (2.5), of the hurt flash, of the topple of a death before the body is hidden. */
export const SWING_T = 0.24, HURT_T = 0.22, TOPPLE_T = 0.6, DEAD_HIDE = 1.4;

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
/** Tiny non-zero box scale for base anatomy placeholders so tests read exact articulated centers while sculpted meshes render cleanly. */
const HIDDEN_BOX_SCALE = 1e-4;

const mBase = new THREE.Matrix4(), mPart = new THREE.Matrix4(), mRot = new THREE.Matrix4(), mTmp = new THREE.Matrix4(), mBox = new THREE.Matrix4();
const mPelvis = new THREE.Matrix4(), mPelvisBase = new THREE.Matrix4();
const mKneeA = new THREE.Matrix4(), mKneeB = new THREE.Matrix4();
const mKneeCapA = new THREE.Matrix4(), mKneeCapB = new THREE.Matrix4();
const mWingOffset = new THREE.Matrix4().makeTranslation(0, 9.8 * PU, -2.15 * PU);
const eul = new THREE.Euler(), vS = new THREE.Vector3();

/** Held-item meshes: one per player in view, eight at most (2.5). */
const MAX_HELD = 8;
/** Pooled sculpted 3rd-person player rigs. */
const MAX_RIGS = 16;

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

const RIM_COOL: RGB = [0.24, 0.34, 0.48];
const RIM_WARM: RGB = [0.40, 0.28, 0.18];
const RIM_GOLD: RGB = [0.56, 0.44, 0.20];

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
  torso: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shin: THREE.BufferGeometry;
}

let sharedBodyGeos: PlayerBodyGeos | null = null;

function getPlayerBodyGeos(): PlayerBodyGeos {
  if (sharedBodyGeos) return sharedBodyGeos;

  // 1. Sculpted pelvis: hip core + flared tunic skirt hem + leather waist belt & brass clasp
  const pelvis = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -1.65 * PU, rx: 2.35 * PU, rz: 1.48 * PU },
          { y: -0.95 * PU, rx: 3.45 * PU, rz: 1.88 * PU },
          { y: -0.15 * PU, rx: 3.88 * PU, rz: 2.02 * PU, frontCrest: 0.08 * PU, backCrest: 0.06 * PU },
          { y: 0.85 * PU, rx: 3.62 * PU, rz: 1.92 * PU },
          { y: 1.45 * PU, rx: 3.30 * PU, rz: 1.78 * PU },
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
          { y: -0.75 * PU, rx: 4.18 * PU, rz: 2.18 * PU, frontCrest: 0.12 * PU, backCrest: 0.10 * PU, sideFlare: 0.04 },
          { y: 0.15 * PU, rx: 3.96 * PU, rz: 2.08 * PU, frontCrest: 0.08 * PU },
          { y: 1.15 * PU, rx: 3.68 * PU, rz: 1.96 * PU },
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
          { y: 1.05 * PU, rx: 3.82 * PU, rz: 2.08 * PU },
          { y: 1.55 * PU, rx: 3.92 * PU, rz: 2.15 * PU, frontCrest: 0.08 * PU },
          { y: 2.08 * PU, rx: 3.78 * PU, rz: 2.05 * PU },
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
          { y: 1.12 * PU, rx: 0.88 * PU, rz: 0.34 * PU },
          { y: 1.58 * PU, rx: 0.98 * PU, rz: 0.42 * PU, frontCrest: 0.08 * PU },
          { y: 2.04 * PU, rx: 0.88 * PU, rz: 0.34 * PU },
        ],
        6,
        C_BUCKLE,
        RIM_GOLD,
        { aoStrength: 0.14, metallicSpec: 0.36 },
      ),
      pos: [0, 0, 2.05 * PU],
    },
  ]);

  // 2. Sculpted V-tapered athletic tunic cuirass + sternum lapel + gorget collar + tapered neck
  const torso = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 1.15 * PU, rx: 3.30 * PU, rz: 1.76 * PU },
          { y: 3.00 * PU, rx: 3.42 * PU, rz: 1.86 * PU, frontCrest: 0.06 * PU },
          { y: 5.45 * PU, rx: 3.86 * PU, rz: 2.04 * PU, zOff: 0.06 * PU, frontCrest: 0.14 * PU, backCrest: 0.08 * PU },
          { y: 8.20 * PU, rx: 4.24 * PU, rz: 2.20 * PU, zOff: 0.14 * PU, frontCrest: 0.22 * PU, backCrest: 0.14 * PU, sideFlare: 0.06 },
          { y: 10.45 * PU, rx: 4.30 * PU, rz: 2.06 * PU, zOff: 0.04 * PU, frontCrest: 0.14 * PU, backCrest: 0.16 * PU, sideFlare: 0.05 },
          { y: 11.45 * PU, rx: 3.12 * PU, rz: 1.76 * PU },
          { y: 11.95 * PU, rx: 2.05 * PU, rz: 1.60 * PU },
        ],
        8,
        C_TUNIC,
        RIM_COOL,
        { aoStrength: 0.24, metallicSpec: 0.18 },
      ),
    },
    // Sculpted sternum lapel / tunic seam chevron
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 2.6 * PU, rx: 0.62 * PU, rz: 0.28 * PU },
          { y: 5.6 * PU, rx: 0.86 * PU, rz: 0.34 * PU, frontCrest: 0.08 * PU },
          { y: 8.6 * PU, rx: 1.48 * PU, rz: 0.38 * PU, frontCrest: 0.10 * PU },
          { y: 10.9 * PU, rx: 2.05 * PU, rz: 0.32 * PU },
        ],
        6,
        C_TUNIC_LIGHT,
        RIM_COOL,
        { aoStrength: 0.16, metallicSpec: 0.22 },
      ),
      pos: [0, 0, 2.08 * PU],
    },
    // Structured collar rim around neck base
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 11.05 * PU, rx: 2.42 * PU, rz: 1.92 * PU },
          { y: 11.85 * PU, rx: 2.24 * PU, rz: 1.82 * PU, frontCrest: 0.10 * PU, backCrest: 0.14 * PU },
          { y: 12.25 * PU, rx: 1.95 * PU, rz: 1.65 * PU },
        ],
        8,
        C_TUNIC_DARK,
        RIM_COOL,
        { aoStrength: 0.20, metallicSpec: 0.18 },
      ),
    },
    // Tapered sculpted neck bridging torso to head cleanly during look/glide/attack
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 11.55 * PU, rx: 1.65 * PU, rz: 1.55 * PU },
          { y: 12.35 * PU, rx: 1.46 * PU, rz: 1.40 * PU },
          { y: 13.05 * PU, rx: 1.38 * PU, rz: 1.35 * PU },
        ],
        6,
        C_SKIN,
        RIM_WARM,
        { aoStrength: 0.26, metallicSpec: 0.08 },
      ),
    },
  ]);

  // 3. Sculpted faceted head + brow/eyes + swept hair crown (fits cleanly under every helmet in armorModels.ts)
  const head = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 0.15 * PU, rx: 2.45 * PU, rz: 2.75 * PU, zOff: 0.24 * PU, frontCrest: 0.20 * PU },
          { y: 1.55 * PU, rx: 3.40 * PU, rz: 3.48 * PU, zOff: 0.14 * PU, frontCrest: 0.16 * PU },
          { y: 3.65 * PU, rx: 3.78 * PU, rz: 3.78 * PU, zOff: 0.04 * PU, frontCrest: 0.18 * PU },
          { y: 5.35 * PU, rx: 3.82 * PU, rz: 3.86 * PU, frontCrest: 0.22 * PU },
          { y: 6.85 * PU, rx: 3.52 * PU, rz: 3.60 * PU, zOff: -0.08 * PU },
          { y: 7.72 * PU, rx: 2.25 * PU, rz: 2.32 * PU, zOff: -0.14 * PU },
        ],
        8,
        C_SKIN,
        RIM_WARM,
        { aoStrength: 0.20, metallicSpec: 0.10 },
      ),
    },
    // Sculpted swept hair crown
    {
      geo: buildLoftedArmorGeo(
        [
          { y: 5.45 * PU, rx: 4.00 * PU, rz: 3.98 * PU, zOff: -0.18 * PU },
          { y: 6.65 * PU, rx: 4.06 * PU, rz: 4.06 * PU, zOff: -0.16 * PU, frontCrest: 0.16 * PU, backCrest: 0.14 * PU },
          { y: 7.68 * PU, rx: 3.42 * PU, rz: 3.56 * PU, zOff: -0.12 * PU, frontCrest: 0.20 * PU },
          { y: 8.12 * PU, rx: 2.10 * PU, rz: 2.35 * PU, zOff: -0.08 * PU },
        ],
        8,
        C_HAIR,
        RIM_WARM,
        { aoStrength: 0.22, metallicSpec: 0.16 },
      ),
    },
    // Layered back hair nape drape
    {
      geo: buildCurvedPlateGeo(7.5 * PU, 4.7 * PU, 0.95 * PU, 0.55 * PU, C_HAIR, RIM_WARM, {
        taperBot: 0.78,
        flareOut: 0.06,
        notchBot: 0.35 * PU,
      }),
      pos: [0, 6.2 * PU, -3.55 * PU],
      rot: [0.06, Math.PI, 0],
    },
    // Expressive eyes & brow accents on the front face
    ...([-1, 1] as const).flatMap((s): SculptPiece[] => [
      {
        geo: buildLoftedArmorGeo(
          [
            { y: -0.45 * PU, rx: 0.85 * PU, rz: 0.16 * PU },
            { y: 0.0, rx: 0.92 * PU, rz: 0.18 * PU },
            { y: 0.45 * PU, rx: 0.82 * PU, rz: 0.15 * PU },
          ],
          6,
          C_EYE_WHITE,
          RIM_COOL,
          { aoStrength: 0.06, metallicSpec: 0.12 },
        ),
        pos: [s * 1.48 * PU, 4.25 * PU, 3.68 * PU],
        rot: [0, s * 0.18, 0],
      },
      {
        geo: buildLoftedArmorGeo(
          [
            { y: -0.36 * PU, rx: 0.48 * PU, rz: 0.18 * PU },
            { y: 0.0, rx: 0.52 * PU, rz: 0.20 * PU },
            { y: 0.36 * PU, rx: 0.45 * PU, rz: 0.16 * PU },
          ],
          6,
          C_EYE,
          RIM_COOL,
          { aoStrength: 0.10, metallicSpec: 0.24 },
        ),
        pos: [s * 1.38 * PU, 4.24 * PU, 3.74 * PU],
        rot: [0, s * 0.16, 0],
      },
      {
        geo: buildLoftedArmorGeo(
          [
            { y: -0.18 * PU, rx: 1.05 * PU, rz: 0.20 * PU },
            { y: 0.18 * PU, rx: 1.08 * PU, rz: 0.22 * PU },
          ],
          6,
          C_HAIR,
          RIM_WARM,
          { aoStrength: 0.14, metallicSpec: 0.12 },
        ),
        pos: [s * 1.46 * PU, 4.98 * PU, 3.72 * PU],
        rot: [0, s * 0.18, s * 0.08],
      },
    ]),
  ]);

  // 4. Sculpted tapered upper arm (deltoid cap -> bicep -> tapered elbow, fits under pauldrons)
  const upperArm = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -5.35 * PU, rx: 1.34 * PU, rz: 1.34 * PU },
          { y: -4.15 * PU, rx: 1.54 * PU, rz: 1.56 * PU },
          { y: -2.05 * PU, rx: 1.76 * PU, rz: 1.80 * PU, frontCrest: 0.08 * PU },
          { y: 0.15 * PU, rx: 1.90 * PU, rz: 1.88 * PU, sideFlare: 0.06 },
          { y: 1.20 * PU, rx: 1.58 * PU, rz: 1.58 * PU },
          { y: 1.68 * PU, rx: 0.92 * PU, rz: 0.92 * PU },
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
          { y: -4.65 * PU, rx: 0.34 * PU, rz: 0.22 * PU },
          { y: -2.0 * PU, rx: 0.42 * PU, rz: 0.26 * PU },
          { y: 0.75 * PU, rx: 0.36 * PU, rz: 0.22 * PU },
        ],
        6,
        C_TUNIC_LIGHT,
        RIM_COOL,
        { aoStrength: 0.14, metallicSpec: 0.20 },
      ),
      pos: [0, 0, 1.72 * PU],
    },
  ]);

  // 5. Sculpted forearm: elbow cap + lower sleeve + flared leather bracer + dark strap + sculpted fist
  const forearm = mergeSculptGeos([
    // Elbow joint cap so sharp bends never expose gaps
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -0.60 * PU, rx: 1.48 * PU, rz: 1.50 * PU },
          { y: 0.0, rx: 1.50 * PU, rz: 1.52 * PU, backCrest: 0.10 * PU },
          { y: 0.56 * PU, rx: 1.24 * PU, rz: 1.24 * PU },
        ],
        6,
        C_TUNIC_DARK,
        RIM_COOL,
        { aoStrength: 0.26, metallicSpec: 0.14 },
      ),
    },
    // Tapered lower sleeve
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -1.75 * PU, rx: 1.62 * PU, rz: 1.64 * PU },
          { y: -0.95 * PU, rx: 1.58 * PU, rz: 1.60 * PU },
          { y: -0.25 * PU, rx: 1.48 * PU, rz: 1.50 * PU },
        ],
        8,
        C_TUNIC,
        RIM_COOL,
        { aoStrength: 0.22, metallicSpec: 0.15 },
      ),
    },
    // Flared sculpted leather bracer gauntlet
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -3.72 * PU, rx: 1.48 * PU, rz: 1.50 * PU },
          { y: -3.05 * PU, rx: 1.74 * PU, rz: 1.78 * PU, sideFlare: 0.06 },
          { y: -2.20 * PU, rx: 1.86 * PU, rz: 1.88 * PU, frontCrest: 0.10 * PU, sideFlare: 0.08 },
          { y: -1.58 * PU, rx: 1.82 * PU, rz: 1.84 * PU },
        ],
        8,
        C_LEATHER,
        RIM_WARM,
        { aoStrength: 0.22, metallicSpec: 0.22 },
      ),
    },
    // Dark leather bracer cinch strap
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -3.12 * PU, rx: 1.84 * PU, rz: 1.86 * PU },
          { y: -2.84 * PU, rx: 1.92 * PU, rz: 1.94 * PU, frontCrest: 0.06 * PU },
          { y: -2.56 * PU, rx: 1.86 * PU, rz: 1.88 * PU },
        ],
        8,
        C_STRAP,
        RIM_WARM,
        { aoStrength: 0.20, metallicSpec: 0.18 },
      ),
    },
    // Sculpted wrist & faceted fist centered at HAND = [0, -4.8*PU, 0]
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -5.92 * PU, rx: 1.24 * PU, rz: 1.32 * PU, zOff: 0.08 * PU },
          { y: -5.25 * PU, rx: 1.58 * PU, rz: 1.62 * PU, zOff: 0.12 * PU, frontCrest: 0.12 * PU },
          { y: -4.45 * PU, rx: 1.54 * PU, rz: 1.56 * PU, zOff: 0.06 * PU },
          { y: -3.62 * PU, rx: 1.32 * PU, rz: 1.34 * PU },
        ],
        6,
        C_SKIN,
        RIM_WARM,
        { aoStrength: 0.20, metallicSpec: 0.10 },
      ),
    },
    // Knuckle ridge
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -5.60 * PU, rx: 1.42 * PU, rz: 0.42 * PU },
          { y: -5.28 * PU, rx: 1.50 * PU, rz: 0.50 * PU, frontCrest: 0.08 * PU },
          { y: -4.96 * PU, rx: 1.40 * PU, rz: 0.40 * PU },
        ],
        6,
        C_KNUCKLE,
        RIM_WARM,
        { aoStrength: 0.18, metallicSpec: 0.12 },
      ),
      pos: [0, 0, 1.35 * PU],
    },
  ]);

  // 6. Sculpted tapered athletic thigh (hip to knee at y = -6*PU, fits inside thigh armor)
  const thigh = mergeSculptGeos([
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -6.18 * PU, rx: 1.44 * PU, rz: 1.48 * PU },
          { y: -4.90 * PU, rx: 1.66 * PU, rz: 1.72 * PU, frontCrest: 0.10 * PU },
          { y: -2.85 * PU, rx: 1.94 * PU, rz: 2.02 * PU, zOff: 0.08 * PU, frontCrest: 0.14 * PU },
          { y: -0.90 * PU, rx: 2.04 * PU, rz: 2.06 * PU, zOff: 0.04 * PU },
          { y: 0.52 * PU, rx: 1.70 * PU, rz: 1.74 * PU },
        ],
        8,
        C_TROUSER,
        RIM_COOL,
        { aoStrength: 0.25, metallicSpec: 0.14 },
      ),
    },
  ]);

  // 7. Sculpted articulated knee cap + tapered shin greave + cuffed leather boot (knee at y = 0, sole at y = -6*PU)
  const shin = mergeSculptGeos([
    // Sculpted knee joint cop (seals knee cleanly through 90°+ flexion)
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -0.58 * PU, rx: 1.54 * PU, rz: 1.62 * PU, frontCrest: 0.14 * PU },
          { y: 0.04 * PU, rx: 1.58 * PU, rz: 1.66 * PU, frontCrest: 0.22 * PU },
          { y: 0.62 * PU, rx: 1.32 * PU, rz: 1.36 * PU, frontCrest: 0.10 * PU },
        ],
        6,
        C_STRAP,
        RIM_WARM,
        { aoStrength: 0.22, metallicSpec: 0.20 },
      ),
    },
    // Sculpted tapered calf/shin greave with anatomical calf swell & front shin ridge
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -3.75 * PU, rx: 1.44 * PU, rz: 1.50 * PU },
          { y: -2.45 * PU, rx: 1.64 * PU, rz: 1.78 * PU, zOff: -0.14 * PU, frontCrest: 0.14 * PU },
          { y: -1.25 * PU, rx: 1.76 * PU, rz: 1.88 * PU, zOff: -0.14 * PU, frontCrest: 0.18 * PU },
          { y: -0.35 * PU, rx: 1.62 * PU, rz: 1.70 * PU, frontCrest: 0.12 * PU },
        ],
        8,
        C_TROUSER,
        RIM_COOL,
        { aoStrength: 0.25, metallicSpec: 0.15 },
      ),
    },
    // Cuffed sculpted adventurer boot with angled armored toe-cap
    {
      geo: buildLoftedArmorGeo(
        [
          { y: -6.00 * PU, rx: 1.94 * PU, rz: 2.46 * PU, zOff: 0.34 * PU },
          { y: -5.42 * PU, rx: 2.02 * PU, rz: 2.50 * PU, zOff: 0.36 * PU, frontCrest: 0.18 * PU },
          { y: -4.60 * PU, rx: 1.86 * PU, rz: 2.16 * PU, zOff: 0.18 * PU, frontCrest: 0.16 * PU },
          { y: -3.80 * PU, rx: 1.80 * PU, rz: 1.86 * PU },
          { y: -3.18 * PU, rx: 1.96 * PU, rz: 2.02 * PU, frontCrest: 0.10 * PU, sideFlare: 0.06 },
        ],
        8,
        C_BOOT,
        RIM_WARM,
        { aoStrength: 0.24, metallicSpec: 0.22 },
      ),
    },
  ]);

  sharedBodyGeos = { pelvis, torso, head, upperArm, forearm, thigh, shin };
  return sharedBodyGeos;
}

interface PlayerSculptRig {
  root: THREE.Group;
  pelvis: THREE.Mesh;
  torso: THREE.Mesh;
  head: THREE.Mesh;
  armA: THREE.Mesh;
  foreA: THREE.Mesh;
  armB: THREE.Mesh;
  foreB: THREE.Mesh;
  legA: THREE.Mesh;
  kneeA: THREE.Mesh;
  legB: THREE.Mesh;
  kneeB: THREE.Mesh;
  wingAnchor: THREE.Group;
  wingRig: WingRig | null;
  wingKey: string;
  slot: number;
  prevBy: number;
  hasPrevBy: boolean;
  light: THREE.Vector4;
  used: boolean;
}

function makeSculptBone(name: string, geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial, light: THREE.Vector4): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (_r, _s, _c, _g, material) => {
    (material as THREE.ShaderMaterial).uniforms.uObj.value.copy(light);
    (material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
  };
  return mesh;
}

function createSculptRig(geos: PlayerBodyGeos, mat: THREE.ShaderMaterial): PlayerSculptRig {
  const root = new THREE.Group();
  root.name = 'player_rig';
  const light = new THREE.Vector4(1, 0, 0, 0);
  const pelvis = makeSculptBone('pelvis', geos.pelvis, mat, light);
  const torso = makeSculptBone('torso', geos.torso, mat, light);
  const head = makeSculptBone('head', geos.head, mat, light);
  const armA = makeSculptBone('armA', geos.upperArm, mat, light);
  const foreA = makeSculptBone('foreA', geos.forearm, mat, light);
  const armB = makeSculptBone('armB', geos.upperArm, mat, light);
  const foreB = makeSculptBone('foreB', geos.forearm, mat, light);
  const legA = makeSculptBone('legA', geos.thigh, mat, light);
  const kneeA = makeSculptBone('kneeA', geos.shin, mat, light);
  const legB = makeSculptBone('legB', geos.thigh, mat, light);
  const kneeB = makeSculptBone('kneeB', geos.shin, mat, light);
  const wingAnchor = new THREE.Group();
  wingAnchor.name = 'wing_anchor';
  wingAnchor.matrixAutoUpdate = false;
  wingAnchor.visible = false;
  root.add(pelvis, torso, head, armA, foreA, armB, foreB, legA, kneeA, legB, kneeB, wingAnchor);
  return {
    root, pelvis, torso, head, armA, foreA, armB, foreB, legA, kneeA, legB, kneeB,
    wingAnchor, wingRig: null, wingKey: '', slot: -1, prevBy: 0, hasPrevBy: false,
    light, used: false,
  };
}

/** Pose state for the body currently being drawn, computed once in draw() and applied across all joints. */
const P = {
  walk: 0, amp: 0, sprint: 0,
  swingA: 0, swingB: 0, atkWind: 0, atkStrike: 0, isAtk: 0,
  use: 0, crouch: 0, headX: 0, headY: 0, idle: 0,
  fly: 0, glide: 0, away: 0, stance: 0,
  pelvisDrop: 0, pelvisRx: 0, pelvisRy: 0, pelvisRz: 0,
  bodyRx: 0, bodyRy: 0, bodyRz: 0,
  legARx: 0, legARy: 0, legARz: 0, kneeARx: 0,
  legBRx: 0, legBRy: 0, legBRz: 0, kneeBRx: 0,
};

export class PlayerRender {
  readonly group = new THREE.Group();
  private mat = makeItemMaterial(false);
  private bodyMat = makeItemMaterial(false);
  private rigs: PlayerSculptRig[] = [];
  private held: { mesh: THREE.Mesh; key: string; light: THREE.Vector4; used: boolean }[] = [];
  private cracks: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }[] = [];
  private crack0 = texLayer('crack0');
  private models = new Map<string, Part[]>();
  /** Joint matrices of the model being drawn, one per box. */
  private joints: THREE.Matrix4[] = [];
  private lastTime = -1;

  constructor(private items: ItemModels) {
    this.mat.side = THREE.DoubleSide;
  }

  /** The box list of a body wearing `armor` (three item keys, '' for none), optional `wings`, `trinket`, and `cape`. */
  model(armor: readonly string[], wings = '', trinket = '', cape = ''): Part[] {
    const key = armor.join('|') + '|' + wings + '|' + trinket + '|' + cape;
    let m = this.models.get(key);
    if (m) return m;
    m = [...PLAYER_PARTS, ...armorPartsFor(armor)];
    const ws = wings ? wingOf(wings) : null;
    if (ws) m.push(...wingParts(ws));
    if (trinket) m.push(...trinketParts(trinket));
    if (cape) m.push(...capeParts(cape));
    this.models.set(key, m);
    while (this.joints.length < m.length) this.joints.push(new THREE.Matrix4());
    return m;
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
      this.draw(batch, v, alpha, time, dt, pi ? pi.armor : EMPTY, pi ? pi.held : '', pi?.wings ?? '', pi?.trinket ?? '', pi?.cape ?? '');
      if (shadows && v.deadT < 0 && !(v.flags & PF_FLY)) this.contact(w, shadows, v, alpha, dayAmt);
    }
    for (const r of this.rigs) if (!r.used && r.root.visible) { r.root.visible = false; r.hasPrevBy = false; }
    for (const h of this.held) if (!h.used && h.mesh.visible) h.mesh.visible = false;
    let ci = 0;
    for (const v of list) if (v.active && v.deadT < 0 && v.dgy >= 0 && v.dig > 0 && ci < MAX_CRACKS) {
      const id = w.getBlock(v.dgx, v.dgy, v.dgz);
      if (id) this.crack(ci++, v, id);
    }
    for (; ci < this.cracks.length; ci++) this.cracks[ci].mesh.visible = false;
  }

  /** Crack `i` over the block `v` digs, at the stage its dig progress has reached, sized to the block's box. */
  private crack(i: number, v: PlayerView, id: number): void {
    let c = this.cracks[i];
    if (!c) {
      const mat = new THREE.ShaderMaterial({ vertexShader: CRACK_VERT, fragmentShader: CRACK_FRAG, transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uAtlas: U.uAtlas, uLayer: { value: 0 } } });
      const mesh = new THREE.Mesh(CRACK_BOX, mat);
      mesh.renderOrder = 3; mesh.frustumCulled = false;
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

  private acquireRig(slot: number): PlayerSculptRig | null {
    let rig = this.rigs.find((r) => !r.used && r.slot === slot) ?? this.rigs.find((r) => !r.used);
    if (!rig) {
      if (this.rigs.length >= MAX_RIGS) return null;
      rig = createSculptRig(getPlayerBodyGeos(), this.bodyMat);
      this.rigs.push(rig);
      this.group.add(rig.root);
    }
    if (rig.slot !== slot) {
      rig.slot = slot;
      rig.hasPrevBy = false;
    }
    rig.used = true;
    rig.root.visible = true;
    return rig;
  }

  /** Releases pooled sculpted wing rigs and custom materials when tearing down a renderer. */
  dispose(): void {
    for (const r of this.rigs) {
      if (r.wingRig) {
        r.wingAnchor.remove(r.wingRig.root);
        r.wingRig.dispose();
        r.wingRig = null;
        r.wingKey = '';
      }
    }
  }

  private draw(batch: BoxBatch, v: PlayerView, alpha: number, time: number, dt: number, armor: readonly string[], held: string, wings = '', trinket = '', cape = ''): void {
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

    // Combat swing (anticipation -> explosive snap -> weighted follow-through) vs rhythmic digging loop
    const isAttack = v.swing > 0;
    const isDig = !isAttack && !!(f & PF_DIG);
    const swAtk = isAttack ? clamp(1 - v.swing / SWING_T, 0, 1) : -1;
    const swDig = isDig ? (time * 4.2) % 1 : -1;
    const atkCurve = isAttack ? strikeSnapCurve(swAtk, 0.24, 0.58, 0.15) : null;

    P.isAtk = isAttack ? 1 : 0;
    P.atkWind = atkCurve ? atkCurve.windup : 0;
    P.atkStrike = atkCurve ? atkCurve.strike : 0;
    P.swingA = isDig ? Math.sin(swDig * Math.PI) : (isAttack ? Math.sin(swAtk * Math.PI) : 0);
    P.swingB = isDig ? Math.sin(swDig * Math.PI * 2) * 0.5 : (isAttack ? Math.sin(swAtk * Math.PI * 2) * 0.5 : 0);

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
    const breath = Math.sin(P.idle * 1.85);

    // ---- Articulated Pelvis & Lower-Body Kinematics (hips -> knees -> shins) ----
    // Idle has a subtle relaxed combat stance (coiled knees, staggered footing, slight hip turn);
    // Running drives full stride with biomechanically timed swing-through knee flexion & heel-strike extension;
    // Gliding/flying/hoverboarding arches cleanly forward with tucked asymmetric knees.
    const strideBob = (Math.abs(Math.sin(P.walk)) * 0.048 - 0.022) * P.amp * (1 - air);
    const flyHover = Math.sin(P.idle * 2.6) * 0.042 * flyOnly;
    const atkCrouch = P.isAtk ? -(P.atkWind * (1 - P.atkStrike * 0.5) * 0.032) : 0;
    P.pelvisDrop = -0.008 * stance + strideBob + flyHover + atkCrouch;

    P.pelvisRx = P.glide * 0.42 + flyOnly * (0.14 + P.amp * 0.22);
    P.pelvisRy = 0.08 * stance
      + Math.sin(P.walk) * P.amp * 0.14 * (1 - air)
      + flyOnly * 0.18
      + (P.isAtk ? lerp(0.16 * P.atkWind, -0.22, clamp(P.atkStrike, 0, 1.15)) : 0);
    P.pelvisRz = Math.cos(P.walk) * P.amp * 0.04 * (1 - air) + P.glide * Math.sin(P.idle * 1.9) * 0.04;

    // Right leg (legA / kneeA, -X side)
    const phA = P.walk;
    const tuckA = Math.pow(Math.max(0, Math.sin(phA - 1.15)), 1.35);
    const cushionA = Math.max(0, Math.cos(phA + 0.25)) * 0.18;
    const walkHipA = Math.sin(phA) * P.amp * 1.24 * (1 - air);
    const walkKneeA = (0.09 + tuckA * (0.94 + P.sprint * 0.26) + cushionA) * runBlend;

    P.legARx = 0.05 * stance + walkHipA + P.glide * 0.26 + flyOnly * 0.18;
    P.legARy = -0.04 * stance;
    P.legARz = -0.045 * stance - P.glide * 0.05;
    P.kneeARx = 0.14 * stance + walkKneeA + P.glide * 0.62 + flyOnly * 0.42 + (P.isAtk ? P.atkWind * 0.14 : 0);

    // Left leg (legB / kneeB, +X side)
    const phB = P.walk + Math.PI;
    const tuckB = Math.pow(Math.max(0, Math.sin(phB - 1.15)), 1.35);
    const cushionB = Math.max(0, Math.cos(phB + 0.25)) * 0.18;
    const walkHipB = Math.sin(phB) * P.amp * 1.24 * (1 - air);
    const walkKneeB = (0.09 + tuckB * (0.94 + P.sprint * 0.26) + cushionB) * runBlend;

    P.legBRx = -0.11 * stance + walkHipB - P.glide * 0.12 - flyOnly * 0.24;
    P.legBRy = 0.07 * stance;
    P.legBRz = 0.045 * stance + P.glide * 0.05;
    P.kneeBRx = 0.18 * stance + walkKneeB + P.glide * 0.90 + flyOnly * 0.78 + (P.isAtk ? P.atkWind * 0.18 : 0);

    // ---- Articulated Torso (spine/chest lean, combat twist, breathing) ----
    const atkBodyRy = P.isAtk
      ? lerp(0.32 * P.atkWind, -0.48, clamp(P.atkStrike, 0, 1.15))
      : (-P.swingA * 0.28 + P.swingB * 0.18);
    const atkBodyRx = P.isAtk
      ? (-0.08 * P.atkWind * (1 - clamp(P.atkStrike, 0, 1)) + 0.18 * clamp(P.atkStrike, 0, 1.12))
      : (P.swingA * 0.08);

    P.bodyRx = crouch * 0.45
      + (0.04 + breath * 0.014) * stance
      + P.amp * (0.18 + P.sprint * 0.12) * (1 - air)
      + P.glide * 0.26
      + flyOnly * (0.10 + P.amp * 0.16)
      + atkBodyRx;
    P.bodyRy = 0.07 * stance
      - Math.sin(P.walk) * P.amp * 0.22 * (1 - air)
      + atkBodyRy;
    P.bodyRz = -Math.cos(P.walk) * P.amp * 0.035 * (1 - air)
      + (P.isAtk ? -0.10 * clamp(P.atkStrike, 0, 1) : 0);

    // Head look compensates smoothly for idle/glide torso orientation so gaze stays on target
    P.headX = lie > 0 ? 0 : clamp(-pitch, -1.2, 1.2) - crouch * 0.45 + P.away * 0.55 - P.glide * 0.48 - flyOnly * 0.16;
    P.headY = lie > 0 ? 0 : clamp(wrap(look - by) - (P.pelvisRy + P.bodyRy) * 0.65, -1.1, 1.1);

    // Build pelvis world transform and pelvis-relative base matrix for HIP-anchored parts
    mPart.makeTranslation(0, HIP + P.pelvisDrop, 0);
    if (P.pelvisRx || P.pelvisRy || P.pelvisRz) {
      eul.set(P.pelvisRx, P.pelvisRy, P.pelvisRz, 'YXZ');
      mRot.makeRotationFromEuler(eul);
      mPart.multiply(mRot);
    }
    mPelvis.multiplyMatrices(mBase, mPart);
    mTmp.makeTranslation(0, -HIP, 0);
    mPelvisBase.multiplyMatrices(mPelvis, mTmp);

    const parts = this.model(armor, wings, trinket, cape), rig = rigOf(parts), J = this.joints;
    let hand = -1;
    let idxBody = -1, idxHead = -1, idxArmA = -1, idxForeA = -1, idxArmB = -1, idxForeB = -1, idxLegA = -1, idxLegB = -1;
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
        case 'armA': {
          // Weapon arm (-X right): crisp attack anticipation-snap-followthrough, periodic dig stroke, glide sweep, or relaxed combat poise
          const walkArmA = -Math.sin(P.walk) * P.amp * 1.05 * (1 - air);
          const atkArmRx = P.isAtk
            ? lerp(-2.22 * P.atkWind, -0.22, clamp(P.atkStrike, 0, 1.15))
            : (-P.swingA * 2.02);
          const atkArmRy = P.isAtk
            ? lerp(-0.18 * P.atkWind, 0.56, clamp(P.atkStrike, 0, 1.15))
            : (P.swingA * 0.34);
          const atkArmRz = P.isAtk
            ? lerp(-0.34 * P.atkWind, 0.28, clamp(P.atkStrike, 0, 1.15))
            : (-P.swingB * 0.40);
          const idleArmMask = (1 - P.use) * (1 - P.swingA) * (1 - P.isAtk);
          rx = walkArmA
            + atkArmRx
            - P.use * 1.28
            - 0.09 * stance * idleArmMask
            + P.glide * 0.42
            + flyOnly * (0.14 + P.amp * 0.22)
            + Math.sin(P.idle * 1.1) * 0.03 * (1 - P.away);
          ry = atkArmRy + P.use * 0.30 - 0.06 * stance * idleArmMask;
          rz = -0.09 * stance * (1 - P.isAtk)
            - 0.05 * (1 - stance) * (1 - P.isAtk)
            + atkArmRz
            - P.glide * 0.44
            - flyOnly * (0.26 + P.amp * 0.12)
            + Math.sin(P.idle * 0.9) * 0.025;
          break;
        }
        case 'armB': {
          // Off-hand arm (+X left): counter-balances strides, attacks, and aerial sweeps
          const walkArmB = Math.sin(P.walk) * P.amp * 1.05 * (1 - air);
          const atkOffRx = P.isAtk
            ? lerp(-0.36 * P.atkWind, 0.44, clamp(P.atkStrike, 0, 1.12))
            : (P.swingA * 0.36);
          rx = walkArmB
            + atkOffRx
            - 0.11 * stance * (1 - P.isAtk)
            + P.glide * 0.42
            + flyOnly * (0.10 + P.amp * 0.22)
            + Math.sin(P.idle * 1.1 + 1) * 0.03 * (1 - P.away);
          ry = 0.08 * stance + (P.isAtk ? -0.22 * clamp(P.atkStrike, 0, 1) : 0);
          rz = 0.10 * stance
            + 0.06 * (1 - stance)
            + P.glide * 0.44
            + flyOnly * (0.28 + P.amp * 0.12)
            + (P.isAtk ? 0.18 * clamp(P.atkStrike, 0, 1) : 0)
            - Math.sin(P.idle * 0.9) * 0.025;
          break;
        }
        case 'foreA': {
          // Right elbow bend: deeper on forward stride pump, crisp cock/extend/followthrough on swing
          const pumpA = Math.max(0, -Math.sin(P.walk)) * P.amp * (0.72 + P.sprint * 0.32) * (1 - air);
          const atkElbA = P.isAtk
            ? lerp(-0.74 * P.atkWind, -0.24, clamp(P.atkStrike, 0, 1.15))
            : (-P.swingA * 0.36);
          const idleElbMask = (1 - P.use) * (1 - P.swingA) * (1 - P.isAtk);
          rx = -0.12
            - 0.18 * stance * idleElbMask
            - pumpA
            + atkElbA
            - P.use * 1.22
            - P.glide * 0.22
            - flyOnly * 0.24;
          if (hand < 0) hand = i;
          break;
        }
        case 'foreB': {
          const pumpB = Math.max(0, Math.sin(P.walk)) * P.amp * (0.72 + P.sprint * 0.32) * (1 - air);
          const atkElbB = P.isAtk
            ? (-0.42 * P.atkWind - 0.18 * clamp(P.atkStrike, 0, 1))
            : (-P.swingA * 0.24);
          rx = -0.14
            - 0.24 * stance * (1 - P.isAtk)
            - pumpB
            + atkElbB
            - P.glide * 0.22
            - flyOnly * 0.28;
          break;
        }
        case 'head':
          rx = P.headX;
          ry = P.headY + (P.isAtk ? 0.16 * clamp(P.atkStrike, 0, 1) : P.swingA * 0.14);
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
          const atkWhip = P.isAtk ? clamp(P.atkStrike, 0, 1) * 0.26 : 0;
          rx = 0.16 + P.amp * (0.72 + P.sprint * 0.22) + P.glide * 0.68 + flyOnly * (0.48 + P.amp * 0.24) + atkWhip + Math.sin(P.idle * 3.2) * (0.06 + P.glide * 0.05);
          rz = (P.isAtk ? -0.14 * clamp(P.atkStrike, 0, 1) : 0) + Math.sin(P.walk) * P.amp * 0.06;
          break;
        }
        case 'capeB': {
          const atkWhipB = P.isAtk ? clamp(P.atkStrike, 0, 1) * 0.22 : 0;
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

      // Capture primary skeletal joint matrices (and compute articulated knee matrices immediately after legA/legB)
      if (i < PLAYER_PARTS.length) {
        if (part.a === 'legA' && idxLegA < 0) {
          idxLegA = i;
          mPart.makeTranslation(0, -KNEE_DROP, 0);
          if (P.kneeARx) { mRot.makeRotationX(P.kneeARx); mPart.multiply(mRot); }
          mKneeA.multiplyMatrices(J[i], mPart);
          mPart.makeTranslation(0, -KNEE_CAP_DROP, 0);
          if (P.kneeARx) { mRot.makeRotationX(P.kneeARx * 0.5); mPart.multiply(mRot); }
          mKneeCapA.multiplyMatrices(J[i], mPart);
          hasKneeA = true;
        } else if (part.a === 'legB' && idxLegB < 0) {
          idxLegB = i;
          mPart.makeTranslation(0, -KNEE_DROP, 0);
          if (P.kneeBRx) { mRot.makeRotationX(P.kneeBRx); mPart.multiply(mRot); }
          mKneeB.multiplyMatrices(J[i], mPart);
          mPart.makeTranslation(0, -KNEE_CAP_DROP, 0);
          if (P.kneeBRx) { mRot.makeRotationX(P.kneeBRx * 0.5); mPart.multiply(mRot); }
          mKneeCapB.multiplyMatrices(J[i], mPart);
          hasKneeB = true;
        } else if (part.a === 'body' && idxBody < 0) idxBody = i;
        else if (part.a === 'head' && idxHead < 0) idxHead = i;
        else if (part.a === 'armA' && idxArmA < 0) idxArmA = i;
        else if (part.a === 'foreA' && idxForeA < 0) idxForeA = i;
        else if (part.a === 'armB' && idxArmB < 0) idxArmB = i;
        else if (part.a === 'foreB' && idxForeB < 0) idxForeB = i;
      }

      const r = part.r, s = part.s, o = part.o;
      if (r) { eul.set(r[0], r[1], r[2], 'XYZ'); mTmp.makeRotationFromEuler(eul); } else mTmp.identity();
      // Base PLAYER_PARTS anatomy and sculpted WingRig tiers are rendered by bespoke non-box 3D meshes in `this.group`;
      // emit invisible micro-scale placeholders in BoxBatch at the articulated centers so tests remain 100% compatible.
      const isSculptWingPart = (part.a === 'wingL' || part.a === 'wingR') && !!wings && isWingKey(wings);
      if (i < PLAYER_PARTS.length || isSculptWingPart) {
        mTmp.scale(vS.set(HIDDEN_BOX_SCALE, HIDDEN_BOX_SCALE, HIDDEN_BOX_SCALE));
      } else {
        mTmp.scale(vS.set(s[0], s[1], s[2]));
      }
      if (o) mTmp.setPosition(o[0], o[1] + kneeOffsetY, o[2]);
      mBox.multiplyMatrices(J[i], mTmp);
      batch.add(mBox, part.c, sky, blk, flash, part.e ?? 0, part.t ?? 0, s[0], s[1], s[2]);
    }

    // Update sculpted articulated 3D body & bespoke WingRig directly on the computed joint matrices
    const sculpt = this.acquireRig(v.slot);
    if (sculpt) {
      sculpt.light.set(sky, blk, flash * 0.72, 0);
      sculpt.pelvis.matrix.copy(mPelvis);
      sculpt.pelvis.matrixWorldNeedsUpdate = true;
      if (idxBody >= 0) { sculpt.torso.matrix.copy(J[idxBody]); sculpt.torso.matrixWorldNeedsUpdate = true; }
      if (idxHead >= 0) { sculpt.head.matrix.copy(J[idxHead]); sculpt.head.matrixWorldNeedsUpdate = true; }
      if (idxArmA >= 0) { sculpt.armA.matrix.copy(J[idxArmA]); sculpt.armA.matrixWorldNeedsUpdate = true; }
      if (idxForeA >= 0) { sculpt.foreA.matrix.copy(J[idxForeA]); sculpt.foreA.matrixWorldNeedsUpdate = true; }
      if (idxArmB >= 0) { sculpt.armB.matrix.copy(J[idxArmB]); sculpt.armB.matrixWorldNeedsUpdate = true; }
      if (idxForeB >= 0) { sculpt.foreB.matrix.copy(J[idxForeB]); sculpt.foreB.matrixWorldNeedsUpdate = true; }
      if (idxLegA >= 0) { sculpt.legA.matrix.copy(J[idxLegA]); sculpt.legA.matrixWorldNeedsUpdate = true; }
      if (hasKneeA) { sculpt.kneeA.matrix.copy(mKneeA); sculpt.kneeA.matrixWorldNeedsUpdate = true; }
      if (idxLegB >= 0) { sculpt.legB.matrix.copy(J[idxLegB]); sculpt.legB.matrixWorldNeedsUpdate = true; }
      if (hasKneeB) { sculpt.kneeB.matrix.copy(mKneeB); sculpt.kneeB.matrixWorldNeedsUpdate = true; }

      if (wings && isWingKey(wings) && idxBody >= 0) {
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
          sculpt.wingAnchor.matrix.multiplyMatrices(J[idxBody], mWingOffset);
          sculpt.wingAnchor.matrixWorldNeedsUpdate = true;
          sculpt.wingAnchor.visible = true;

          const vy = (v.y - v.py) * 60;
          const dYaw = sculpt.hasPrevBy ? wrap(by - sculpt.prevBy) : 0;
          const bank = clamp((dYaw / Math.max(dt, 1 / 120)) * 0.28, -1, 1);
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
          sculpt.wingRig.update(dt, P.idle, {
            mode,
            speed: v.moving,
            vy,
            bank,
            pitch,
            skyLight: sky,
            blockLight: blk,
            hurtFlash: flash,
          });
        }
      } else {
        sculpt.wingAnchor.visible = false;
      }
      sculpt.prevBy = by;
      sculpt.hasPrevBy = true;
    }

    if (held && hand >= 0) this.hold(J[hand], held, sky, blk);
  }

  /** The held item in the right fist: a block as a small cube, anything else as its sprite standing out ahead of the fist. */
  private hold(J: THREE.Matrix4, key: string, sky: number, blk: number): void {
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
    const d = item(key), cube = this.items.isCube(key), tool = !!d.tool || !!d.weapon;
    mTmp.makeTranslation(HAND[0], HAND[1], HAND[2]);
    if (cube) { mRot.makeScale(0.24, 0.24, 0.24); mRot.setPosition(0, -0.04, 0.1); }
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
const CRACK_BOX = new THREE.BoxGeometry(1, 1, 1);
