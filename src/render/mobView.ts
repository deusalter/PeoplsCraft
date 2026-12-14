// Creatures as drawn: the view of one creature (what the simulation says about it plus what only
// drawing needs: the previous tick to blend from, eased light), box-model rendering, contact shadows,
// and the corpses that play a death after the creature itself is gone.
import * as THREE from 'three';
import type { GameAudio } from '../audio/audio';
import { B, T_LIQUID, T_OPAQUE, T_SOLID } from '../data/blocks';
import { MAX_PARTS, MobDef, type Part, rigOf } from '../data/mobs';
import { segK } from '../sim/mobhit';
import type { World } from '../world/world';
import { type BoxBatch, type Particles, ShadowBatch } from './batches';
import { easeInBack, easeOutBack, easeOutExpo } from './bossRig';
import { RaptorView } from './raptorView';
import { TitanView } from './titanView';
import { BossMotion } from './bossMotion';
import { hasWildSculpt, WildBossView } from './wildBossView';

/** The Eight Story Bosses ("The Eight") featured in the main PeoplsCraft progression. */
export const STORY_BOSS_KEYS = [
  'b_colossus',
  'b_maw',
  'b_warden',
  'b_sporemother',
  'b_regent',
  'b_luminarch',
  'b_hart',
  'b_sovereign',
] as const;

/** A boss's body language, now and one tick ago (and `segs` in psegs): drawing blends between the two, as it does for position. */
export interface BossView {
  phase: number; kind: string; wind: number; strike: number; pose: number; aim: number; rage: number; pitch: number; roll: number; spin: number;
  ax: number; ay: number; az: number; fxm: number; segs: Float32Array | null;
  ppose: number; pwind: number; pstrike: number; paim: number; ppitch: number; proll: number; pspin: number; psegs: Float32Array | null;
  stagger?: number;
}
export class MobView {
  active = false; def!: MobDef; id = 0;
  x = 0; y = 0; z = 0; vy = 0; px = 0; py = 0; pz = 0;
  hw = 0.3; h = 1; onGround = false; yaw = 0; hp = 1; maxHp = 1; hurt = 0; anim = 0; atk = 0; moving = 0;
  age = 0; flee = 0; noclip = false; scale = 1; open = 0; sq = 0; tpn = 0;
  /** Optional boss posture-break / stagger (0..1) and stun remaining (s), default 0 for full backward compatibility. */
  stagger = 0; stun = 0;
  /** How far an idle Kaddam on mud has drawn itself down, 0 to 1 (plan D.3). */
  sunk = 0;
  boss: BossView | null = null;
  /** Integrated flight cycle so changing attack speed never jumps to another wing pose. */
  wingPhase?: number;
  motion?: BossMotion;
  /** `open` one tick ago, and on a corpse how far a dying flyer may fall before it reaches the floor. */
  popen = 0; drop = 0;
  /** Eased world light (sky, block; ls < 0 = not sampled yet) and the drawn yaw now and one tick ago. */
  ls = -1; lb = 0; ry = 0; pry = 0;
  /** Highest boss phase whose outer armor plates have been shattered off this view (0 = intact, 1 = Phase 2, 2 = Phase 3). */
  shatteredPhase = 0;
  /** Per-boss frame-delta accumulator for throttling windup inward suction sparks. */
  suctionAcc = 0;
}

export interface MobHost { world: World; particles: Particles; audio: GameAudio; player: { x: number; y: number; z: number; shake(a: number): void }; gfx: { dayAmt: number; scene?: THREE.Scene }; paused: boolean; time: number }

const mBase = new THREE.Matrix4(), mPart = new THREE.Matrix4(), mRot = new THREE.Matrix4(), mTmp = new THREE.Matrix4(), mBox = new THREE.Matrix4(), eul = new THREE.Euler(), eulB = new THREE.Euler(0, 0, 0, 'YXZ'), vS = new THREE.Vector3();
const vPos = new THREE.Vector3(), vScale = new THREE.Vector3(), vDir = new THREE.Vector3(), vZAxis = new THREE.Vector3(0, 0, 1), qTmp = new THREE.Quaternion(), qStep = new THREE.Quaternion();
/** Boss body language per attack kind: [0] armA rx, [1] armB rx, [2] arm spread, [3] elbow bend, [4] arm rx added at the strike,
 *  waist lean [5] in the wind-up, [6] at the strike and [7] while a charge is under way, [8] head and [9] neck rx while the pose is held,
 *  [10] kinetic torso twist ry (coils opposite on wind-up, whips through on strike), [11] vertical anticipation crouch (<0) or rise (>0). */
const POSE: Record<string, readonly number[]> = {
  slam: [-2.9, -2.9, 0.25, 0.3, 2.2, -0.3, 0.5, 0, -0.3, -0.2, 0.24, 0.26],
  volley: [-1.5, -0.35, 0.1, 0.6, -0.2, -0.12, 0.16, 0, 0, 0, 0.32, -0.1],
  ring: [-0.3, -0.3, 1.4, 0.2, 0, -0.1, 0.12, 0, -0.15, 0, 0.16, 0.18],
  spiral: [-1.0, -1.0, 1.15, 0.35, 0, -0.08, 0, 0, -0.1, 0, 0.36, 0.12],
  rain: [-3.0, -3.0, 0.4, 0.15, 1.3, -0.18, 0.2, 0, -0.35, -0.25, 0.14, 0.32],
  beam: [-1.55, -1.55, -0.22, 0.1, 0, -0.1, 0.1, 0, 0.1, 0.1, 0.08, 0.22],
  summon: [-0.9, -0.9, 0.8, 1.0, -0.5, -0.1, 0.1, 0, -0.2, -0.1, 0.18, 0.24],
  charge: [0.75, 0.75, 0.3, 0.5, 0, -0.2, 0, 0.35, 0.35, 0.85, 0.22, -0.24],
  teleport: [-0.5, -0.5, -0.3, 1.7, 0, 0, 0, 0, 0.3, 0.2, 0.28, -0.16],
  burrow: [0.6, 0.6, 0.45, 0.7, 0.5, -0.25, 0.45, 0.4, 0.35, 0.45, 0.2, -0.28],
  rise: [-2.6, -2.6, 0.5, 0.4, 2.4, -0.38, 0.55, 0, -0.4, -0.3, 0.22, 0.34],
  vortex: [-0.5, -0.5, 1.55, 0.2, 0.35, -0.32, 0.28, 0.25, -0.42, -0.48, 0.42, 0.28],
  lanceWall: [-2.05, -0.95, 0.68, 0.32, 0.95, -0.24, 0.3, 0, -0.22, -0.12, 0.36, 0.36],
  crossGrid: [-0.28, -0.28, 1.82, 0.12, 0.42, -0.34, 0.32, 0, -0.38, -0.22, 0.2, 0.44],
  gravityWell: [-0.95, -0.95, -0.52, 1.48, 1.35, 0.34, -0.42, 0, 0.36, 0.24, 0.18, -0.48],
  voidRifts: [-2.35, -0.58, 0.46, 0.68, 2.25, -0.36, 0.48, 0, -0.18, -0.1, 0.58, 0.26],
  judgementPillars: [-3.18, -3.18, 0.64, 0.14, 2.45, -0.36, 0.44, 0, -0.46, -0.3, 0.24, 0.54],
  solarOrbital: [-2.45, -1.15, 1.18, 0.28, 0.75, -0.24, 0.28, 0, -0.26, -0.14, 0.42, 0.38],
};
/** Per-boss tailored choreography overrides keyed by MobDef.key, falling back to POSE. */
const BOSS_POSE: Record<string, Record<string, readonly number[]>> = {
  b_colossus: {
    slam: [-2.95, -2.55, 0.62, 0.44, 3.15, -0.52, 0.88, 0, -0.34, -0.24, 0.46, -0.38],
    charge: [1.28, 1.28, 0.58, 0.88, 0.28, -0.44, 0.24, 0.68, 0.54, 0.68, 0.32, -0.38],
    volley: [-2.25, -0.78, 0.34, 0.72, 1.45, -0.34, 0.42, 0, -0.22, -0.14, 0.56, -0.26],
    rain: [-3.12, -1.55, 0.66, 0.26, 2.35, -0.44, 0.52, 0, -0.42, -0.3, 0.44, -0.28],
    ring: [-0.42, -0.42, 1.62, 0.36, 1.15, -0.38, 0.48, 0, -0.36, -0.22, 0.34, -0.34],
    summon: [-1.32, -1.32, 1.32, 1.24, -0.6, -0.28, 0.34, 0, 0.28, 0.2, 0.26, -0.24],
  },
  b_maw: {
    burrow: [0.75, 0.75, 0.55, 0.65, 0.45, -0.34, 0.58, 0.52, 0.6, 0.65, 0.28, -0.34],
    charge: [0.9, 0.9, 0.4, 0.5, 0.15, -0.26, 0.22, 0.46, 0.3, 0.36, 0.4, -0.24],
    vortex: [-0.5, -0.5, 1.6, 0.25, 0.4, -0.42, 0.34, 0.32, -0.52, -0.58, 0.56, 0.36],
    volley: [-1.25, -1.25, 0.4, 0.42, 0.35, -0.42, 0.36, 0, -0.48, -0.4, 0.4, 0.26],
    ring: [-0.3, -0.3, 1.5, 0.22, 0.3, -0.46, 0.42, 0, -0.52, -0.42, 0.36, 0.34],
    summon: [-1.05, -1.05, 0.95, 0.85, -0.45, -0.48, 0.24, 0, -0.54, -0.4, 0.3, 0.34],
  },
  b_warden: {
    volley: [-2.12, -0.62, 0.24, 0.88, -0.38, -0.18, 0.24, 0, 0.2, 0.12, 0.44, -0.1],
    ring: [-0.52, -0.52, 1.65, 0.24, 0.15, -0.26, 0.26, 0, -0.28, -0.14, 0.24, 0.28],
    spiral: [-1.72, -0.62, 1.42, 0.48, 0, -0.14, 0.12, 0, -0.18, -0.06, 0.46, 0.2],
    rain: [-3.18, -3.18, 0.58, 0.1, 1.62, -0.26, 0.28, 0, -0.48, -0.32, 0.22, 0.36],
    teleport: [-0.88, -0.88, -0.52, 1.9, 0, 0.12, 0, 0, 0.48, 0.28, 0.34, -0.22],
    summon: [-1.4, -1.4, 1.12, 0.98, -0.68, -0.2, 0.2, 0, -0.32, -0.18, 0.26, 0.32],
    crossGrid: [-0.24, -0.24, 1.92, 0.12, 0.48, -0.38, 0.36, 0, -0.44, -0.26, 0.26, 0.46],
    lanceWall: [-2.18, -0.82, 0.78, 0.3, 1.12, -0.28, 0.36, 0, -0.24, -0.14, 0.48, 0.38],
  },
  b_sporemother: {
    rain: [-2.9, -2.9, 0.78, 0.25, 1.62, -0.28, 0.36, 0, -0.38, -0.24, 0.26, -0.34],
    ring: [-0.18, -0.18, 1.72, 0.15, 0.2, -0.24, 0.28, 0, -0.22, -0.12, 0.34, -0.3],
    spiral: [-1.38, -0.82, 1.42, 0.55, 0, -0.14, 0.1, 0, -0.14, 0, 0.46, -0.16],
    summon: [-1.08, -1.08, 1.0, 1.28, -0.72, -0.18, 0.22, 0, -0.26, -0.14, 0.24, -0.28],
    charge: [1.2, 1.2, 0.58, 0.35, 0.15, -0.28, 0.16, 0.52, 0.34, 0.42, 0.28, -0.26],
    slam: [-3.08, -3.08, 0.54, 0.35, 2.8, -0.38, 0.64, 0, -0.38, -0.26, 0.32, 0.4],
    gravityWell: [-1.02, -1.02, -0.58, 1.54, 1.58, 0.4, -0.5, 0, 0.38, 0.26, 0.24, -0.54],
  },
  b_regent: {
    charge: [1.12, 1.12, 0.15, 0.32, 0.18, -0.26, 0.32, 0.58, 0.78, 1.12, 0.14, -0.28],
    volley: [-1.58, -1.58, 0.54, 0.38, -0.34, -0.28, 0.3, 0, -0.34, -0.5, 0.26, 0.26],
    rain: [-2.92, -2.92, 0.76, 0.18, 1.32, -0.34, 0.26, 0, -0.52, -0.62, 0.2, 0.38],
    ring: [-0.35, -0.35, 1.66, 0.18, 0.18, -0.36, 0.34, 0, -0.38, -0.28, 0.3, 0.28],
    spiral: [-1.22, -1.22, 1.36, 0.28, 0, -0.16, 0.14, 0, -0.2, 0.28, 0.42, 0.2],
    vortex: [-0.48, -0.48, 1.76, 0.18, 0.42, -0.38, 0.34, 0.28, -0.52, -0.62, 0.48, 0.36],
  },
  b_luminarch: {
    beam: [-1.72, -1.72, -0.38, 0.05, 0, -0.2, 0.18, 0, 0.2, 0.16, 0.12, 0.34],
    volley: [-1.68, -0.52, 0.28, 0.42, -0.38, -0.16, 0.24, 0, -0.12, 0, 0.38, 0.18],
    spiral: [-1.18, -1.18, 1.54, 0.2, 0, -0.12, 0.1, 0, -0.2, 0, 0.44, 0.22],
    ring: [-0.2, -0.2, 1.74, 0.1, 0.18, -0.2, 0.22, 0, -0.28, -0.12, 0.22, 0.32],
    rain: [-3.16, -3.16, 0.62, 0.06, 1.32, -0.28, 0.28, 0, -0.48, -0.32, 0.18, 0.38],
    teleport: [-0.7, -0.7, -0.54, 1.9, 0, 0.1, 0, 0, 0.4, 0.28, 0.32, -0.22],
    summon: [-1.08, -1.08, 1.2, 0.84, -0.6, -0.18, 0.2, 0, -0.3, -0.16, 0.24, 0.32],
    lanceWall: [-2.1, -0.9, 0.72, 0.28, 1.05, -0.24, 0.32, 0, -0.22, -0.12, 0.42, 0.38],
    crossGrid: [-0.22, -0.22, 1.88, 0.1, 0.46, -0.34, 0.34, 0, -0.4, -0.22, 0.24, 0.46],
  },
  b_hart: {
    charge: [0.92, 0.92, 0.34, 0.42, 0.15, -0.26, 0.22, 0.46, 0.36, 0.58, 0.24, -0.28],
    slam: [-2.92, -2.92, 0.4, 0.32, 2.55, -0.42, 0.58, 0, 0.32, 0.18, 0.3, 0.24],
    volley: [-1.48, -0.62, 0.24, 0.5, -0.24, -0.22, 0.26, 0, 0.12, -0.14, 0.38, -0.12],
    ring: [-0.35, -0.35, 1.42, 0.25, 0.18, -0.24, 0.22, 0, 0.24, 0.12, 0.28, 0.22],
    rain: [-2.98, -2.98, 0.5, 0.2, 1.42, -0.32, 0.24, 0, 0.26, 0.1, 0.22, 0.28],
    spiral: [-1.08, -1.08, 1.22, 0.3, 0, -0.14, 0.1, 0, 0.12, -0.1, 0.36, 0.14],
    teleport: [-0.55, -0.55, -0.28, 1.65, 0, 0.2, 0, 0, 0.28, 0.24, 0.3, -0.2],
    summon: [-1.0, -1.0, 0.9, 0.92, -0.45, -0.28, 0.18, 0, 0.22, 0.1, 0.24, 0.22],
    voidRifts: [-2.42, -0.54, 0.52, 0.68, 2.45, -0.4, 0.54, 0, 0.28, 0.16, 0.58, 0.28],
  },
  b_sovereign: {
    slam: [-3.38, -3.38, 0.44, 0.2, 3.25, -0.46, 0.74, 0, -0.42, -0.28, 0.46, 0.54],
    volley: [-1.92, -0.58, 0.32, 0.56, -0.38, -0.18, 0.24, 0, -0.1, 0, 0.44, 0.18],
    ring: [-0.18, -0.18, 1.76, 0.14, 0.2, -0.2, 0.22, 0, -0.26, -0.14, 0.26, 0.36],
    spiral: [-1.52, -0.78, 1.44, 0.34, 0, -0.12, 0.1, 0, -0.16, 0, 0.46, 0.24],
    beam: [-1.72, -1.72, -0.36, 0.06, 0, -0.2, 0.2, 0, 0.16, 0.12, 0.14, 0.42],
    rain: [-3.22, -3.22, 0.66, 0.1, 1.62, -0.26, 0.28, 0, -0.46, -0.3, 0.24, 0.46],
    charge: [1.24, 1.24, 0.52, 0.34, 0.2, -0.28, 0.2, 0.52, 0.38, 0.56, 0.34, -0.28],
    teleport: [-0.8, -0.8, -0.54, 1.88, 0, 0.08, 0, 0, 0.38, 0.22, 0.34, -0.24],
    summon: [-1.32, -1.32, 1.22, 0.96, -0.68, -0.2, 0.22, 0, -0.3, -0.16, 0.26, 0.42],
    judgementPillars: [-3.26, -3.26, 0.72, 0.14, 2.68, -0.4, 0.5, 0, -0.48, -0.32, 0.28, 0.6],
    solarOrbital: [-2.52, -1.12, 1.28, 0.26, 0.88, -0.28, 0.32, 0, -0.28, -0.16, 0.46, 0.48],
  },
  // Vāyuha (Desert Harrier): sweeping supersonic dive-bomb, wing-tuck lunge & banked cyclone vortex
  b_harrier: {
    charge: [1.15, 1.15, 0.14, 0.32, 0.18, -0.28, 0.34, 0.62, 0.82, 1.18, 0.14, -0.28],
    vortex: [-0.45, -0.45, 1.72, 0.18, 0.4, -0.38, 0.34, 0.28, -0.52, -0.62, 0.48, 0.34],
    volley: [-1.65, -1.65, 0.58, 0.38, -0.38, -0.32, 0.34, 0, -0.38, -0.56, 0.26, 0.28],
    rain: [-2.95, -2.95, 0.78, 0.18, 1.35, -0.34, 0.26, 0, -0.52, -0.64, 0.2, 0.36],
    ring: [-0.35, -0.35, 1.65, 0.18, 0, -0.38, 0.36, 0, -0.38, -0.28, 0.3, 0.28],
    spiral: [-1.25, -1.25, 1.35, 0.28, 0, -0.16, 0.14, 0, -0.2, 0.28, 0.4, 0.18],
    slam: [-3.1, -3.1, 0.45, 0.25, 2.75, -0.4, 0.65, 0, -0.45, -0.35, 0.28, 0.36],
  },
  // Marīci (Prism Seraph): majestic hovering 6-wing spread, crescent lance-wall & prism X-beam arch
  b_seraph: {
    lanceWall: [-2.08, -0.92, 0.76, 0.28, 1.05, -0.26, 0.34, 0, -0.24, -0.14, 0.38, 0.4],
    crossGrid: [-0.22, -0.22, 1.88, 0.1, 0.46, -0.36, 0.36, 0, -0.42, -0.24, 0.22, 0.48],
    beam: [-1.72, -1.72, -0.36, 0.06, 0, -0.22, 0.2, 0, 0.18, 0.14, 0.12, 0.36],
    volley: [-1.75, -0.6, 0.32, 0.42, -0.38, -0.16, 0.24, 0, -0.12, 0, 0.36, 0.2],
    ring: [-0.15, -0.15, 1.78, 0.12, 0, -0.24, 0.26, 0, -0.3, -0.16, 0.2, 0.36],
    spiral: [-1.2, -1.2, 1.65, 0.2, 0, -0.14, 0.12, 0, -0.2, 0, 0.42, 0.24],
    rain: [-3.2, -3.2, 0.68, 0.08, 1.35, -0.28, 0.3, 0, -0.48, -0.32, 0.18, 0.42],
    teleport: [-0.7, -0.7, -0.58, 1.92, 0, 0.12, 0, 0, 0.42, 0.28, 0.34, -0.24],
    summon: [-1.15, -1.15, 1.25, 0.85, -0.6, -0.2, 0.22, 0, -0.32, -0.18, 0.24, 0.36],
  },
  // Kālarātri (Eclipse Weaver): predatory rearing scythe-blitz, singularity crouch & void floor-hazard slam
  b_abyssal: {
    gravityWell: [-1.05, -1.05, -0.56, 1.56, 1.55, 0.38, -0.48, 0, 0.4, 0.26, 0.22, -0.52],
    voidRifts: [-2.42, -0.52, 0.54, 0.72, 2.48, -0.38, 0.54, 0, -0.22, -0.12, 0.62, 0.32],
    slam: [-3.42, -3.42, 0.52, 0.34, 3.35, -0.52, 0.82, 0, -0.48, -0.32, 0.3, 0.54],
    charge: [1.32, 1.32, 0.68, 0.48, 0.22, -0.32, 0.24, 0.62, 0.46, 0.62, 0.36, -0.32],
    beam: [-1.62, -1.62, -0.28, 0.12, 0, -0.22, 0.24, 0, 0.22, 0.16, 0.14, 0.26],
    volley: [-1.95, -0.65, 0.26, 0.72, -0.4, -0.18, 0.26, 0, 0.16, 0.08, 0.42, -0.14],
    ring: [-0.35, -0.35, 1.68, 0.22, 0, -0.24, 0.26, 0, -0.3, -0.16, 0.26, 0.3],
    spiral: [-1.55, -0.7, 1.42, 0.45, 0, -0.14, 0.12, 0, -0.16, -0.06, 0.46, 0.2],
    rain: [-3.15, -3.15, 0.62, 0.14, 1.65, -0.28, 0.32, 0, -0.48, -0.32, 0.22, 0.38],
    teleport: [-0.88, -0.88, -0.55, 1.92, 0, 0.12, 0, 0, 0.46, 0.28, 0.36, -0.26],
    summon: [-1.4, -1.4, 1.2, 1.05, -0.7, -0.2, 0.22, 0, -0.32, -0.18, 0.26, 0.34],
  },
  // Sūryānt (Solar Arbiter): towering judgement beam spread, solar pillar decree & apocalyptic greatsword slam
  b_arbiter: {
    judgementPillars: [-3.22, -3.22, 0.68, 0.14, 2.58, -0.38, 0.48, 0, -0.48, -0.32, 0.26, 0.56],
    solarOrbital: [-2.48, -1.12, 1.24, 0.26, 0.82, -0.26, 0.3, 0, -0.28, -0.16, 0.44, 0.44],
    beam: [-1.72, -1.72, -0.36, 0.06, 0, -0.24, 0.22, 0, 0.16, 0.12, 0.12, 0.46],
    slam: [-3.46, -3.46, 0.48, 0.22, 3.38, -0.48, 0.78, 0, -0.44, -0.28, 0.38, 0.6],
    charge: [1.28, 1.28, 0.58, 0.34, 0.2, -0.3, 0.22, 0.56, 0.4, 0.58, 0.32, -0.28],
    volley: [-1.9, -0.58, 0.32, 0.52, -0.38, -0.16, 0.24, 0, -0.1, 0, 0.4, 0.22],
    ring: [-0.15, -0.15, 1.78, 0.14, 0, -0.2, 0.24, 0, -0.26, -0.14, 0.22, 0.38],
    spiral: [-1.5, -0.78, 1.48, 0.32, 0, -0.12, 0.1, 0, -0.16, 0, 0.44, 0.24],
    rain: [-3.22, -3.22, 0.66, 0.08, 1.62, -0.26, 0.28, 0, -0.46, -0.3, 0.2, 0.48],
    teleport: [-0.78, -0.78, -0.52, 1.88, 0, 0.08, 0, 0, 0.38, 0.22, 0.34, -0.22],
    summon: [-1.32, -1.32, 1.24, 0.98, -0.68, -0.2, 0.22, 0, -0.3, -0.16, 0.26, 0.42],
  },
};
/** Boss-themed ambient & telegraph particle accents: [primaryColor, accentColor, gravity, riseSpeed]. */
const BOSS_FX: Record<string, readonly [number, number, number, number]> = {
  b_colossus: [0x88ff64, 0x4ce042, -1.0, 0.9],
  b_maw: [0xff8c24, 0xff4618, 2.2, 0.7],
  b_warden: [0x6ab8f6, 0xd8b44a, -1.4, 1.0],
  b_sporemother: [0x8efae0, 0xe2b2ff, -0.6, 0.75],
  b_regent: [0xfff3a8, 0x8ba4e2, -1.6, 1.3],
  b_luminarch: [0xf06ce2, 0x5ab8ff, -0.9, 1.05],
  b_hart: [0xfff0d4, 0xc864f8, -1.3, 1.0],
  b_sovereign: [0xffd27a, 0xffffff, -1.4, 1.2],
  b_harrier: [0xffc64a, 0xffe896, -1.2, 1.25],
  b_seraph: [0x66f6ff, 0xff74dc, -0.85, 1.1],
  b_abyssal: [0xe02868, 0x8c2cff, -1.35, 1.15],
  b_arbiter: [0xffc83c, 0xfffbe0, -1.55, 1.35],
};
const POSE0: readonly number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
/** Non-linear anticipation curve: brief pullback tension (easeInBack) accelerating into full windup coil; Phase-2 fury tightens pullback. */
function windCurve(w: number, fury = 0): number {
  if (w <= 0) return 0;
  if (w >= 1) return 1;
  const f = fury > 0 ? (fury < 1 ? fury : 1) : 0;
  const backW = 0.45 + f * 0.16;
  const backAmt = 0.85 + f * 0.55;
  return easeInBack(w, backAmt) * backW + w * w * (3 - 2 * w) * (1 - backW);
}
/** Explosive snap -> overshoot (1.12..1.24 with Phase-2 fury) -> weighted impact hold -> damped settle for boss strike decay (s: 1 -> 0). */
function strikeCurve(s: number, fury = 0): number {
  if (s <= 0) return 0;
  const f = fury > 0 ? (fury < 1 ? fury : 1) : 0;
  const peak = 1.12 + f * 0.12;
  if (s >= 1) return peak;
  const snapPt = 0.56 - f * 0.06;
  const hold = 0.96 + f * 0.04;
  if (s > snapPt) {
    const u = (s - snapPt) / (1 - snapPt);
    return hold + (peak - hold) * u + Math.sin(u * Math.PI) * (0.16 + f * 0.07);
  }
  return (1 - easeOutBack(1 - s / snapPt, 1.15 + f * 0.35)) * hold;
}
/** Snappy melee curve: coiled anticipation wind-back -> explosive easeOutExpo snap + overshoot -> damped settle. */
function atkCurve(rem: number): number {
  if (rem <= 0) return 0;
  const t = 1 - Math.min(1, rem / 0.3);
  if (t < 0.24) { const u = t / 0.24; return -0.36 * (0.4 * easeInBack(u, 0.7) + 0.6 * Math.sin(u * 1.5708)); }
  if (t < 0.44) { const p = (t - 0.24) / 0.2; return -0.36 + 1.58 * easeOutExpo(p) + Math.sin(p * Math.PI) * 0.08; }
  return 1.22 * (1 - easeOutBack((t - 0.44) / 0.56, 0.95));
}
// pose of the creature being drawn, set once by draw() and read by boxes() for every box list of that creature
let cAmp = 0, cMv = 0, cAtk = 0, cPose = 0, cLook = 0, cWind = 0, cRawWind = 0, cStrike = 0, cStrikeP = 0, cRage = 0, cAim = 0, cJaw = 0, cOpen = 0, cSpin = 0, cGal = 0, cGalFreq = 0.6, cFlinch = 0, cFlinchX = 0, cFlinchZ = 0, cFlTier = 1, cTurn = 0, cFq = 16, cFa = 0.75, cBob = 0, cSky = 1, cBlk = 0, cFlash = 0, cEmul = 1, cGlow = 0, cPhz = 0;
let cKey = '', cKind = '', cRaptor = false, cSeraphic = false, cWingedFlyer = false, cGlide = 0, cElder = false, cElderThreat = 0, cFocus = 0, cRear = 0, cRearStrike = 0, cTwist = 0, cCrouch = 0, cWingSpread = 0;
let cStagger = 0, cStaggerTremor = 0, cFury = 0, cFuryActive = 0;
let cNpc = false, cNpcNear = 0, cWarband = false;
// Zero-allocation scratch offsets computed once per draw for townsfolk idle/talk & warband combat guard
let cArmARx = 0, cArmARy = 0, cArmARz = 0, cArmBRx = 0, cArmBRy = 0, cArmBRz = 0, cForeARx = 0, cForeBRx = 0;
let cTorsoRx = 0, cTorsoRy = 0, cTorsoRz = 0, cTorsoOy = 0, cHeadRx = 0, cHeadRy = 0, cHeadRz = 0;
let cLiveBoss = false, cPrevShatter = 0, cNewShatter = 0, cCoreX = 0, cCoreY = 0, cCoreZ = 0, cSuctionCol0 = 0xffd27a, cSuctionCol1 = 0xffffff;
let cBodyMinX = 1e9, cBodyMaxX = -1e9, cBodyMaxY = -1e9, cBodyMinZ = 1e9, cBodyMaxZ = -1e9;
let cP: readonly number[] = POSE0;

/** Cached per-model locomotion & anatomy metadata computed once per Part[] (zero per-frame allocations). */
interface CreatureRigMeta {
  isQuadruped: boolean;
  hasWings: boolean;
  hasArms: boolean;
  hasTail: boolean;
  hasBody: boolean;
}
const CREATURE_META = new WeakMap<Part[], CreatureRigMeta>();
function creatureMetaOf(parts: Part[]): CreatureRigMeta {
  const cached = CREATURE_META.get(parts);
  if (cached) return cached;
  let hasForeLeg = false, hasHindLeg = false, hasCrawler = false;
  let hasWings = false, hasArms = false, hasTail = false, hasBody = false;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], a = p.a;
    if (!a) continue;
    if (a === 'legA' || a === 'legB') {
      if (p.p[2] > 0.05) hasForeLeg = true;
      else if (p.p[2] < -0.05) hasHindLeg = true;
    } else if (a === 'crawlerA' || a === 'crawlerB') {
      hasCrawler = true;
    } else if (a === 'wingA' || a === 'wingB') {
      hasWings = true;
    } else if (a === 'armA' || a === 'armB') {
      hasArms = true;
    } else if (a === 'tail' || a === 'tail2') {
      hasTail = true;
    } else if (a === 'body') {
      hasBody = true;
    }
  }
  const meta: CreatureRigMeta = {
    isQuadruped: hasForeLeg && hasHindLeg && !hasCrawler,
    hasWings,
    hasArms,
    hasTail,
    hasBody,
  };
  CREATURE_META.set(parts, meta);
  return meta;
}
let cMeta: CreatureRigMeta = { isQuadruped: false, hasWings: false, hasArms: false, hasTail: false, hasBody: false };

/** Evaluate role-specific living craft/talk gestures for townsfolk and coiled guard stances for sand-country warband fighters (zero heap allocations). */
function evalLivingPose(time: number, id: number, npcIdle: number, npcWork: number, npcTalk: number, npcShift: number, wbIdle: number, wbBob: number): void {
  cArmARx = 0; cArmARy = 0; cArmARz = 0; cArmBRx = 0; cArmBRy = 0; cArmBRz = 0; cForeARx = 0; cForeBRx = 0;
  cTorsoRx = 0; cTorsoRy = 0; cTorsoRz = 0; cTorsoOy = 0; cHeadRx = 0; cHeadRy = 0; cHeadRz = 0;
  if (npcIdle > 0) {
    cTorsoRx = Math.sin(time * 1.85 + id) * 0.022 * npcIdle;
    cTorsoRy = cLook * 0.32 * npcTalk;
    cTorsoRz = (npcShift - 0.5) * 0.055 * npcIdle;
    cTorsoOy = -0.014 * npcIdle;
    cHeadRx = Math.sin(time * 3.1 + id) * 0.07 * npcTalk;
    cHeadRy = Math.sin(time * 0.72 + id * 1.7) * 0.16 * npcWork;
    cHeadRz = Math.sin(time * 1.15 + id * 2.1) * 0.065 * npcTalk + (npcShift - 0.5) * 0.035 * npcWork;
    let aRx = -0.18, aRy = 0.06, aRz = -0.06, bRx = -0.18, bRy = -0.06, bRz = 0.06, fA = -0.36, fB = -0.36;
    switch (cKey) {
      case 'n_smith': {
        // rhythmic forging hammer cadence on right arm; steady iron tongs forward in left hand
        const w = Math.sin(time * 3.8 + id) * 0.5 + 0.5;
        const beat = Math.pow(w, 4), lift = Math.pow(1 - w, 2);
        aRx = -0.34 - lift * 0.36 + beat * 0.34; aRy = 0.14; aRz = -0.08 - lift * 0.06; fA = -0.72 + beat * 0.34 - lift * 0.14;
        bRx = -0.45 + beat * 0.03; bRy = -0.16; bRz = 0.06; fB = -0.62 - beat * 0.04;
        cTorsoRx += (0.04 + beat * 0.06) * npcWork;
        cTorsoRy += (-0.05 + beat * 0.09) * npcWork;
        cTorsoOy -= beat * 0.014 * npcWork;
        cHeadRx += (0.11 + beat * 0.03) * npcWork;
        break;
      }
      case 'n_wayfinder': {
        // left hand raised checking compass/map; right arm relaxed with horizon-gesture sway
        const sway = Math.sin(time * 1.15 + id) * 0.08;
        aRx = -0.14 + sway; aRy = -0.06 + Math.cos(time * 0.8 + id) * 0.05; aRz = -0.08; fA = -0.35 + Math.sin(time * 1.15 + id - 0.6) * 0.08;
        bRx = -0.52 + Math.sin(time * 1.4 + id) * 0.04; bRy = -0.24; bRz = 0.08; fB = -0.75 + Math.cos(time * 1.4 + id) * 0.05;
        cTorsoRy += (-0.07 + Math.sin(time * 0.65 + id) * 0.05) * npcWork;
        cHeadRx += -0.05 * npcWork;
        cHeadRy += Math.sin(time * 0.52 + id * 1.3) * 0.08 * npcWork;
        break;
      }
      case 'n_provisioner': {
        // jovial open-hand weighing & welcoming merchant gesture
        const wA = Math.sin(time * 2.1 + id), wB = Math.sin(time * 2.1 + id + 2.4);
        aRx = -0.30 + wA * 0.10; aRy = -0.10; aRz = -0.16 - Math.max(0, wA) * 0.08; fA = -0.60 + wA * 0.16;
        bRx = -0.28 + wB * 0.10; bRy = 0.10; bRz = 0.16 + Math.max(0, wB) * 0.08; fB = -0.58 + wB * 0.16;
        cTorsoRx += -0.02 * npcWork;
        cTorsoRy += Math.sin(time * 1.2 + id) * 0.05 * npcWork;
        break;
      }
      case 'n_apothecary': {
        // careful herbal mixing & vial-inspecting out-of-phase swirl
        const sA = Math.sin(time * 2.5 + id), sC = Math.cos(time * 2.5 + id);
        aRx = -0.48 + sA * 0.07; aRy = 0.22 + sC * 0.09; aRz = -0.06 + sC * 0.04; fA = -0.72 + sC * 0.10;
        bRx = -0.48 - sA * 0.06; bRy = -0.22 - sC * 0.06; bRz = 0.06; fB = -0.72 - sA * 0.08;
        cTorsoRx += 0.045 * npcWork;
        cTorsoRz += Math.sin(time * 1.5 + id) * 0.025 * npcWork;
        cHeadRx += 0.12 * npcWork;
        break;
      }
      case 'n_tinker': {
        // precision tinkering with fine rhythmic micro-adjustments before chest
        const t1 = Math.sin(time * 4.6 + id), t2 = Math.cos(time * 3.1 + id * 1.3);
        aRx = -0.46 + t2 * 0.04; aRy = 0.28 + t1 * 0.05; aRz = -0.04; fA = -0.78 + t1 * 0.11;
        bRx = -0.44 - t2 * 0.03; bRy = -0.28 - t2 * 0.04; bRz = 0.04; fB = -0.74 + t2 * 0.09;
        cTorsoRx += 0.065 * npcWork;
        cHeadRx += 0.14 * npcWork;
        break;
      }
      case 'n_runescribe': {
        // graceful figure-eight rune-tracing arc with right arm; left hand poised with scroll
        const rp = time * 1.45 + id;
        aRx = -0.62 + Math.sin(rp) * 0.12; aRy = 0.10 + Math.sin(rp) * 0.22; aRz = -0.14 + Math.sin(rp * 2) * 0.10; fA = -0.64 + Math.cos(rp) * 0.14;
        bRx = -0.42 + Math.sin(rp * 0.5) * 0.04; bRy = -0.22; bRz = 0.08; fB = -0.68 + Math.cos(rp * 0.5) * 0.04;
        cTorsoRx += -0.02 * npcIdle;
        cTorsoRy += Math.sin(time * 0.9 + id) * 0.06 * npcWork;
        cTorsoOy += Math.sin(time * 1.3 + id) * 0.014 * npcIdle;
        cHeadRx += 0.04 * npcWork;
        break;
      }
      case 'n_beastcaller': {
        // alert scout poise: right hand poised near belt knife, left arm balanced
        const sc = Math.sin(time * 1.2 + id);
        aRx = -0.10 + sc * 0.04; aRy = 0.12; aRz = -0.14; fA = -0.52 + sc * 0.05;
        bRx = -0.22 - sc * 0.06; bRy = -0.08 + sc * 0.06; bRz = 0.16; fB = -0.44 - sc * 0.06;
        cTorsoRx += 0.06 * npcWork;
        cTorsoRy += Math.sin(time * 0.75 + id) * 0.07 * npcWork;
        cTorsoOy -= 0.018 * npcWork;
        cHeadRy += Math.sin(time * 1.05 + id * 1.7) * 0.08 * npcWork;
        break;
      }
      case 'n_deserter': {
        // watchful desert veteran guard braced asymmetrically across torso
        const vg = Math.sin(time * 1.35 + id);
        aRx = -0.34 + vg * 0.04; aRy = 0.20; aRz = -0.12; fA = -0.76 + vg * 0.04;
        bRx = -0.26 - vg * 0.03; bRy = -0.24; bRz = 0.10; fB = -0.64 - vg * 0.04;
        cTorsoRx += 0.03 * npcWork;
        cTorsoRy += 0.10 * npcWork;
        cHeadRy += Math.sin(time * 0.95 + id * 1.9) * 0.08 * npcWork;
        break;
      }
      case 'n_walker': {
        // steady burdened traveler balancing clay pot & stone slab on back
        const wl = Math.sin(time * 1.3 + id);
        aRx = -0.22 + wl * 0.05; aRy = 0.12; aRz = -0.08; fA = -0.52 + Math.sin(time * 1.3 + id + 0.5) * 0.06;
        bRx = -0.24 - wl * 0.05; bRy = -0.12; bRz = 0.08; fB = -0.54 - Math.sin(time * 1.3 + id + 0.5) * 0.06;
        cTorsoRx += (0.085 - cNpcNear * 0.03) * npcIdle;
        break;
      }
    }
    // Smooth blend from role craft-work (npcWork) into warm conversational gestures (talkW = npcTalk * 0.72, so npcWork + talkW === npcIdle)
    const talkW = npcTalk * 0.72;
    const tSin = Math.sin(time * 2.8 + id), tCos = Math.cos(time * 2.8 + id);
    cArmARx = aRx * npcWork + (-0.35 + tSin * 0.18) * talkW;
    cArmARy = aRy * npcWork + (0.10 + Math.cos(time * 1.9 + id) * 0.08) * talkW;
    cArmARz = aRz * npcWork + (-0.14 - Math.sin(time * 2.2 + id) * 0.06) * talkW;
    cForeARx = fA * npcWork + (-0.68 + tCos * 0.16) * talkW;
    cArmBRx = bRx * npcWork + (-0.22 + Math.sin(time * 2.1 + id + 1.4) * 0.06) * talkW;
    cArmBRy = bRy * npcWork - 0.08 * talkW;
    cArmBRz = bRz * npcWork + 0.10 * talkW;
    cForeBRx = fB * npcWork + (-0.45 + Math.cos(time * 2.1 + id + 1.4) * 0.06) * talkW;
  } else if (wbIdle > 0) {
    cTorsoRx = (0.06 + wbBob * 0.02) * wbIdle;
    cTorsoRy = 0.16 * wbIdle;
    cTorsoOy = -(0.02 + wbBob * 0.008) * wbIdle;
    cHeadRx = 0.05 * wbIdle;
    cHeadRy = -0.06 * wbIdle;
    if (cKey === 'ashen_raider') {
      // scimitar cocked forward-outward in desert duelist's guard; buckler braced high across chest
      cArmARx = (-0.42 + wbBob * 0.04) * wbIdle; cArmARy = -0.10 * wbIdle; cArmARz = (-0.16 - wbBob * 0.03) * wbIdle; cForeARx = (-0.58 + wbBob * 0.04) * wbIdle;
      cArmBRx = (-0.55 - wbBob * 0.03) * wbIdle; cArmBRy = -0.28 * wbIdle; cArmBRz = (0.24 + wbBob * 0.02) * wbIdle; cForeBRx = (-0.78 - wbBob * 0.03) * wbIdle;
    } else if (cKey === 'ashen_hexer') {
      // ash-staff poised forward; off-hand raised in mystic channeling weave
      const hw = Math.sin(time * 2.4 + id), hc = Math.cos(time * 2.4 + id);
      cArmARx = (-0.46 + wbBob * 0.03) * wbIdle; cArmARy = 0.06 * wbIdle; cArmARz = -0.08 * wbIdle; cForeARx = (-0.64 + wbBob * 0.03) * wbIdle;
      cArmBRx = (-0.52 + hw * 0.12) * wbIdle; cArmBRy = (-0.12 + hc * 0.14) * wbIdle; cArmBRz = (0.16 + Math.cos(time * 1.8 + id) * 0.08) * wbIdle; cForeBRx = (-0.72 + hc * 0.10) * wbIdle;
    } else {
      // siege_brute: heavy menacing maul guard
      cArmARx = (-0.34 + wbBob * 0.03) * wbIdle; cArmARy = 0.08 * wbIdle; cArmARz = (-0.18 - wbBob * 0.02) * wbIdle; cForeARx = (-0.48 + wbBob * 0.03) * wbIdle;
      cArmBRx = (-0.24 - wbBob * 0.03) * wbIdle; cArmBRy = -0.14 * wbIdle; cArmBRz = (0.18 + wbBob * 0.02) * wbIdle; cForeBRx = (-0.42 - wbBob * 0.03) * wbIdle;
    }
  }
}
/** World matrix of every box's joint in the model being drawn, so `par` children can ride on it. */
const joints: THREE.Matrix4[] = [];
for (let i = 0; i < MAX_PARTS + 1; i++) joints.push(new THREE.Matrix4());
/** Pre-allocated live striking-limb world anchor buffers (zero per-frame allocations). */
const MAX_LIMB_ANCHORS = 4;
const limbAnchors = new Float32Array(MAX_LIMB_ANCHORS * 3);
let limbAnchorCount = 0;
const trailAnchors = new Float32Array(2 * 3);
let trailAnchorMask = 0;
/** Telegraph shader pulse part masks. */
const TELE_CRYSTAL = 1, TELE_EMBER = 2, TELE_RUNE = 4, TELE_LIMB = 8, TELE_TIP = 16;
const CORE_ANAT = new Set([
  'head', 'body', 'neck', 'neck2', 'breath',
  'legA', 'legB', 'shinA', 'shinB', 'footA', 'footB',
  'armA', 'armB', 'foreA', 'foreB',
  'wingA', 'wingB', 'wingA2', 'wingB2', 'wingA3', 'wingB3',
  'jawA', 'jawB', 'mandA', 'mandB', 'crawlerA', 'crawlerB',
]);
const STRIKE_LIMB_A = new Set([
  'armA', 'armB', 'foreA', 'foreB',
  'wingA', 'wingB', 'wingA2', 'wingB2', 'wingA3', 'wingB3',
  'head', 'jawA', 'jawB', 'mandA', 'mandB', 'claw', 'tendril', 'tendril2',
]);
const PRIMARY_STRIKE_A = new Set([
  'foreA', 'foreB', 'armA', 'armB',
  'wingA3', 'wingB3', 'wingA2', 'wingB2', 'wingA', 'wingB',
  'mandA', 'mandB',
]);
const SECONDARY_STRIKE_A = new Set(['jawA', 'jawB', 'head', 'claw', 'arch']);
const PERIPH_A = new Set([
  'orbitX', 'orbitY', 'orbitZ', 'halo', 'float', 'drift', 'seal',
  'spin', 'spin2', 'spinx', 'spinz', 'bloom',
]);
const WEAPON_NAME_RE = /weapon|blade|sword|scythe|spear|lance|staff|mace|axe|fore|arm|hand|claw|wing|jaw|mand|head/i;
interface BossPartMeta {
  /** 0 = never shatters, 1 = shatters at Phase 2 (phase >= 1), 2 = shatters at Phase 3 (phase >= 2). */
  shatterPhase: Uint8Array;
  /** Bitmask of TELE_* categories for sequential windup glow pulses. */
  teleMask: Uint8Array;
  /** Normalized 0..1 wave distance from core (0) to outer limb/facet tip (1). */
  wavePos: Float32Array;
  /** Up to 4 prime non-shattering striking-limb tip indices used to anchor suction sparks. */
  suctionIdx: Int16Array;
  /** Up to 2 prioritized non-peripheral striking-limb tip indices (left/right pair) for live combat motion-trail ribbons. */
  trailIdx: Int16Array;
  /** Maximum radial reach of non-phase-gated parts (for colossal ribbon width scaling). */
  maxReach: number;
}
const BOSS_META = new WeakMap<Part[], BossPartMeta>();
/** Precompute deterministic outer armor shatter plates, telegraph masks, wave progression, and suction/trail anchors once per boss model. */
function bossMetaOf(parts: Part[]): BossPartMeta {
  const cached = BOSS_META.get(parts);
  if (cached) return cached;
  const n = parts.length, rig = rigOf(parts);
  const shatterPhase = new Uint8Array(n), teleMask = new Uint8Array(n), wavePos = new Float32Array(n);
  const hasChild = new Uint8Array(n), headAnc = new Uint8Array(n), limbAnc = new Uint8Array(n), depth = new Uint8Array(n);
  const primaryLimbAnc = new Uint8Array(n), secondaryLimbAnc = new Uint8Array(n), periphAnc = new Uint8Array(n);
  const wx = new Float32Array(n), wy = new Float32Array(n), wz = new Float32Array(n);
  if (rig) for (let i = 0; i < n; i++) if (rig[i] >= 0) hasChild[rig[i]] = 1;
  let sumY = 0, minY = 1e9, maxY = -1e9, maxReach = 1.2;
  for (let i = 0; i < n; i++) {
    const p = parts[i], par = rig ? rig[i] : -1;
    const px = (par >= 0 ? wx[par] : 0) + p.p[0];
    const py = (par >= 0 ? wy[par] : 0) + p.p[1];
    const pz = (par >= 0 ? wz[par] : 0) + p.p[2];
    wx[i] = px; wy[i] = py; wz[i] = pz;
    depth[i] = par >= 0 ? Math.min(12, depth[par] + 1) : 0;
    if (p.a === 'head' || p.n === 'head' || (par >= 0 && headAnc[par])) headAnc[i] = 1;
    if ((p.a !== undefined && PERIPH_A.has(p.a)) || (par >= 0 && periphAnc[par] !== 0)) periphAnc[i] = 1;
    const isPrim = (p.a !== undefined && PRIMARY_STRIKE_A.has(p.a)) || (par >= 0 && primaryLimbAnc[par] !== 0);
    if (isPrim) primaryLimbAnc[i] = 1;
    const isSec = (p.a !== undefined && SECONDARY_STRIKE_A.has(p.a)) || (par >= 0 && secondaryLimbAnc[par] !== 0);
    if (isSec) secondaryLimbAnc[i] = 1;
    const isLimb = (p.a !== undefined && STRIKE_LIMB_A.has(p.a))
      || (p.n !== undefined && WEAPON_NAME_RE.test(p.n))
      || (p.par !== undefined && WEAPON_NAME_RE.test(p.par))
      || (par >= 0 && limbAnc[par] !== 0);
    if (isLimb) limbAnc[i] = 1;
    const cx = px + (p.o ? p.o[0] : 0), cy = py + (p.o ? p.o[1] : 0), cz = pz + (p.o ? p.o[2] : 0);
    if (!p.ph) {
      const reach = Math.hypot(cx, cz) + Math.max(p.s[0], p.s[2]) * 0.5;
      if (reach > maxReach) maxReach = reach;
    }
    sumY += cy;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
  }
  const coreY = n > 0 ? sumY / n : 0, spanY = Math.max(1, maxY - minY);
  const rawWave = new Float32Array(n);
  let minW = 1e9, maxW = -1e9;
  for (let i = 0; i < n; i++) {
    const p = parts[i];
    const cx = wx[i] + (p.o ? p.o[0] : 0), cy = wy[i] + (p.o ? p.o[1] : 0), cz = wz[i] + (p.o ? p.o[2] : 0);
    const rw = Math.hypot(cx, (cy - coreY) * 0.85, cz) + depth[i] * 0.48;
    rawWave[i] = rw;
    if (rw < minW) minW = rw;
    if (rw > maxW) maxW = rw;
    let mask = 0;
    const t = p.t ?? 0;
    if (t === 8) mask |= TELE_CRYSTAL;
    if (t === 9) mask |= TELE_EMBER;
    if (t === 10 || t === 4) mask |= TELE_RUNE;
    if (limbAnc[i]) mask |= TELE_LIMB;
    teleMask[i] = mask;
  }
  const invW = 1 / Math.max(0.001, maxW - minW);
  for (let i = 0; i < n; i++) {
    const wp = Math.max(0, Math.min(1, (rawWave[i] - minW) * invW));
    wavePos[i] = wp;
    if ((teleMask[i] & TELE_LIMB) && wp >= 0.62) teleMask[i] |= TELE_TIP;
  }
  // deterministic outer decorative armor/shell plate selection (7 for Phase 2 + 7 for Phase 3; skips core/head/eyes/parent joints)
  const cands: { i: number; sc: number; cx: number; cy: number; cz: number }[] = [];
  for (let i = 0; i < n; i++) {
    const p = parts[i];
    if (hasChild[i] || p.n || p.ph || headAnc[i]) continue;
    if (p.a && CORE_ANAT.has(p.a)) continue;
    const cx = wx[i] + (p.o ? p.o[0] : 0), cy = wy[i] + (p.o ? p.o[1] : 0), cz = wz[i] + (p.o ? p.o[2] : 0);
    const vol = p.s[0] * p.s[1] * p.s[2], maxD = Math.max(p.s[0], p.s[1], p.s[2]), rXZ = Math.hypot(cx, cz);
    if (vol < 0.015 || maxD < 0.16) continue;
    if (rXZ < 0.14 && vol > 1.2) continue;
    const t = p.t ?? 0, e = p.e ?? 0;
    let sc = Math.min(2.6, rXZ * 0.9) + Math.min(1.6, Math.cbrt(vol) * 1.1);
    if (t === 6 || t === 12 || t === 3 || t === 5) sc += 2.4;
    else if (t === 8 || t === 9 || t === 10 || t === 7 || t === 2) sc += 1.7;
    else if (t === 11) sc += 0.7;
    if (e <= 0.15) sc += 1.4;
    else if (e <= 0.5) sc += 0.5;
    else sc -= 0.6;
    if (Math.abs(cy - coreY) < spanY * 0.45) sc += 0.35;
    if (vol > 4.0) sc -= 1.2;
    cands.push({ i, sc, cx, cy, cz });
  }
  cands.sort((a, b) => b.sc - a.sc || a.i - b.i);
  const poolLen = Math.min(cands.length, 48);
  const picked: typeof cands = [];
  const used = new Uint8Array(poolLen);
  const want = Math.min(14, poolLen);
  while (picked.length < want) {
    let best = -1, bestV = -1e9;
    for (let k = 0; k < poolLen; k++) {
      if (used[k]) continue;
      const c = cands[k];
      let minD = 99;
      for (let j = 0; j < picked.length; j++) {
        const q = picked[j];
        const d = Math.hypot(c.cx - q.cx, (c.cy - q.cy) * 0.8, c.cz - q.cz);
        if (d < minD) minD = d;
      }
      const v = c.sc + (picked.length ? Math.min(2.2, minD * 0.9) : 0);
      if (v > bestV) { bestV = v; best = k; }
    }
    if (best < 0) break;
    used[best] = 1;
    picked.push(cands[best]);
  }
  const p1Count = Math.min(7, Math.ceil(picked.length / 2));
  for (let k = 0; k < picked.length; k++) shatterPhase[picked[k].i] = k < p1Count ? 1 : 2;
  // pick up to 4 non-shattering distal striking-limb/crystal/ember anchors for live suction spark targets
  // deprioritize distant peripheral orbit/float/halo/seal nodes when articulated strike limbs exist
  let hasArticulatedStrike = false;
  for (let i = 0; i < n; i++) {
    if (shatterPhase[i] > 0 || parts[i].ph || periphAnc[i]) continue;
    if (primaryLimbAnc[i] || secondaryLimbAnc[i]) { hasArticulatedStrike = true; break; }
  }
  const sCands: { i: number; sc: number; cx: number; cy: number; cz: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (shatterPhase[i] > 0 || parts[i].ph) continue;
    const tm = teleMask[i];
    if ((tm & (TELE_LIMB | TELE_CRYSTAL | TELE_EMBER)) === 0) continue;
    const p = parts[i];
    const cx = wx[i] + (p.o ? p.o[0] : 0), cy = wy[i] + (p.o ? p.o[1] : 0), cz = wz[i] + (p.o ? p.o[2] : 0);
    const periphPen = periphAnc[i] && hasArticulatedStrike ? -3.2 : 0;
    const sc = wavePos[i] * 2.2 + ((tm & TELE_LIMB) ? 1.4 : 0) + ((tm & TELE_TIP) ? 0.8 : 0) + ((p.e ?? 0) > 0 ? 0.35 : 0) + periphPen;
    sCands.push({ i, sc, cx, cy, cz });
  }
  sCands.sort((a, b) => b.sc - a.sc || a.i - b.i);
  const sPool = Math.min(sCands.length, 24);
  const sUsed = new Uint8Array(sPool);
  const sPick: typeof sCands = [];
  while (sPick.length < MAX_LIMB_ANCHORS && sPick.length < sPool) {
    let best = -1, bestV = -1e9;
    for (let k = 0; k < sPool; k++) {
      if (sUsed[k]) continue;
      const c = sCands[k];
      let minD = 99;
      for (let j = 0; j < sPick.length; j++) {
        const q = sPick[j];
        const d = Math.hypot(c.cx - q.cx, c.cy - q.cy, c.cz - q.cz);
        if (d < minD) minD = d;
      }
      const v = c.sc + (sPick.length ? Math.min(1.8, minD * 0.7) : 0);
      if (v > bestV) { bestV = v; best = k; }
    }
    if (best < 0) break;
    sUsed[best] = 1;
    sPick.push(sCands[best]);
  }
  const suctionIdx = new Int16Array(sPick.length);
  for (let k = 0; k < sPick.length; k++) suctionIdx[k] = sPick[k].i;

  // Dedicated 2-tip live combat motion-trail anchor selector:
  // Tier 1: articulated arms/forearms, wings, or outer mandibles (excludes peripheral orbit/float/halo/seal nodes)
  // Tier 2: outer head/antlers, jaws, claws, or crystal wing-arches when no Tier 1 limbs exist
  // Tier 3: fallback to non-peripheral (or penalized peripheral) telegraph parts
  const tTier1: { i: number; sc: number; cx: number; cy: number; cz: number }[] = [];
  const tTier2: { i: number; sc: number; cx: number; cy: number; cz: number }[] = [];
  const tTier3: { i: number; sc: number; cx: number; cy: number; cz: number }[] = [];
  for (let i = 0; i < n; i++) {
    const p = parts[i];
    if (shatterPhase[i] > 0 || p.ph) continue;
    const cx = wx[i] + (p.o ? p.o[0] : 0), cy = wy[i] + (p.o ? p.o[1] : 0), cz = wz[i] + (p.o ? p.o[2] : 0);
    const outDist = Math.hypot(cx, (cy - coreY) * 0.55, cz);
    const fwdBonus = cz > 0 ? Math.min(1.8, cz * 0.52) : 0;
    const latBonus = Math.min(1.5, Math.abs(cx) * 0.42);
    const isDistalJoint = p.a === 'foreA' || p.a === 'foreB' || p.a === 'wingA3' || p.a === 'wingB3' || p.a === 'mandA' || p.a === 'mandB'
      || (p.par !== undefined && /^(fore|tip|mand)/i.test(p.par));
    const sc = outDist * 0.85 + depth[i] * 0.55 + fwdBonus + latBonus + (isDistalJoint ? 1.4 : 0) + (hasChild[i] ? -0.25 : 0.2);
    if (!periphAnc[i] && primaryLimbAnc[i]) {
      tTier1.push({ i, sc, cx, cy, cz });
    } else if (!periphAnc[i] && secondaryLimbAnc[i]) {
      tTier2.push({ i, sc, cx, cy, cz });
    } else if ((teleMask[i] & (TELE_LIMB | TELE_CRYSTAL | TELE_EMBER)) !== 0) {
      tTier3.push({ i, sc: sc + (periphAnc[i] ? -3.5 : 0), cx, cy, cz });
    }
  }
  const tSrc = tTier1.length >= 2 ? tTier1 : (tTier1.length + tTier2.length >= 2 ? [...tTier1, ...tTier2] : [...tTier1, ...tTier2, ...tTier3]);
  tSrc.sort((a, b) => b.sc - a.sc || a.i - b.i);
  const tPool = Math.min(tSrc.length, 32);
  const tUsed = new Uint8Array(tPool);
  const tPick: typeof tSrc = [];
  while (tPick.length < TRAIL_TIPS && tPick.length < tPool) {
    let best = -1, bestV = -1e9;
    for (let k = 0; k < tPool; k++) {
      if (tUsed[k]) continue;
      const c = tSrc[k];
      let bonus = 0;
      if (tPick.length > 0) {
        const q = tPick[0];
        const d = Math.hypot(c.cx - q.cx, c.cy - q.cy, c.cz - q.cz);
        const oppSide = c.cx * q.cx < -0.04 ? 2.6 : 0;
        bonus = oppSide + Math.min(2.4, d * 0.75);
      }
      const v = c.sc + bonus;
      if (v > bestV) { bestV = v; best = k; }
    }
    if (best < 0) break;
    tUsed[best] = 1;
    tPick.push(tSrc[best]);
  }
  const trailIdx = new Int16Array(tPick.length);
  for (let k = 0; k < tPick.length; k++) trailIdx[k] = tPick[k].i;

  const meta: BossPartMeta = { shatterPhase, teleMask, wavePos, suctionIdx, trailIdx, maxReach };
  BOSS_META.set(parts, meta);
  return meta;
}
/** Pre-allocated destructible boss armor debris pool (zero per-frame allocations). */
const MAX_SHARDS = 64;
const SHARD_LIFE = 3.6;
interface ArmorShard {
  active: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  qx: number; qy: number; qz: number; qw: number;
  avx: number; avy: number; avz: number;
  sx: number; sy: number; sz: number;
  rsx: number; rsy: number; rsz: number;
  c: number; pat: number; e: number; sky: number; blk: number; sparkCol: number;
  age: number; maxAge: number; bounces: number; sparkAcc: number;
}
function newArmorShard(): ArmorShard {
  return {
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    qx: 0, qy: 0, qz: 0, qw: 1, avx: 0, avy: 0, avz: 0,
    sx: 1, sy: 1, sz: 1, rsx: 1, rsy: 1, rsz: 1,
    c: 0xffffff, pat: 0, e: 0, sky: 1, blk: 0, sparkCol: 0xffd27a,
    age: 0, maxAge: SHARD_LIFE, bounces: 0, sparkAcc: 0,
  };
}
/** Pre-allocated live world-space active combat motion-trail pool (zero per-frame allocations). */
const MAX_TRAIL_BOSSES = 8;
const TRAIL_TIPS = 2;
const TRAIL_SAMPLES = 8;
const TRAIL_LIFE = 0.26;
interface TrailTip {
  xs: Float32Array;
  ys: Float32Array;
  zs: Float32Array;
  ages: Float32Array;
  count: number;
}
interface BossTrailSlot {
  bossId: number;
  col0: number;
  col1: number;
  sky: number;
  blk: number;
  width: number;
  tips: [TrailTip, TrailTip];
}
function newTrailTip(): TrailTip {
  return {
    xs: new Float32Array(TRAIL_SAMPLES),
    ys: new Float32Array(TRAIL_SAMPLES),
    zs: new Float32Array(TRAIL_SAMPLES),
    ages: new Float32Array(TRAIL_SAMPLES),
    count: 0,
  };
}
function newBossTrailSlot(): BossTrailSlot {
  return {
    bossId: -1,
    col0: 0xffd27a,
    col1: 0xffffff,
    sky: 1,
    blk: 0,
    width: 0.16,
    tips: [newTrailTip(), newTrailTip()],
  };
}
/** Dying creatures stay visible for a moment in a small pool of frozen copies. */
const CORPSES = 12;

export class MobRender {
  private readonly sculpts = new Map<number, RaptorView | TitanView | WildBossView>();
  private corpses: MobView[] = []; private corpseT = new Float32Array(CORPSES); private corpseDur = new Float32Array(CORPSES); private corpseTime = new Float32Array(CORPSES);
  private shards: ArmorShard[] = [];
  private trails: BossTrailSlot[] = [];
  private _activeTrailSegments = 0;
  private disposed = false;
  /** Pixelated contact shadows under creatures, drawn after the terrain. */
  readonly shadows = new ShadowBatch();

  constructor(private g: MobHost) {
    for (let i = 0; i < CORPSES; i++) this.corpses.push(new MobView());
    for (let i = 0; i < MAX_SHARDS; i++) this.shards.push(newArmorShard());
    for (let i = 0; i < MAX_TRAIL_BOSSES; i++) this.trails.push(newBossTrailSlot());
  }

  /** Number of currently active spinning boss armor debris shards in the pool. */
  get activeShards(): number {
    let n = 0;
    for (let i = 0; i < MAX_SHARDS; i++) if (this.shards[i].active) n++;
    return n;
  }

  /** Number of live world-space active combat motion-trail segments emitted in the most recent render pass. */
  get activeTrailSegments(): number {
    let count = this._activeTrailSegments;
    for (const view of this.sculpts.values()) count += view.activeTrailSegments;
    return count;
  }

  private clearTrails(): void {
    this._activeTrailSegments = 0;
    for (let i = 0; i < MAX_TRAIL_BOSSES; i++) {
      const slot = this.trails[i];
      slot.bossId = -1;
      slot.tips[0].count = 0;
      slot.tips[1].count = 0;
    }
  }

  private clearBossTrail(bossId: number): void {
    for (let i = 0; i < MAX_TRAIL_BOSSES; i++) {
      const slot = this.trails[i];
      if (slot.bossId === bossId) {
        slot.bossId = -1;
        slot.tips[0].count = 0;
        slot.tips[1].count = 0;
        return;
      }
    }
  }

  clearCorpses(): void {
    for (const view of this.sculpts.values()) view.dispose();
    this.sculpts.clear();
    this.corpseT.fill(0); this.corpseDur.fill(0); this.lastTime = -1;
    for (let i = 0; i < MAX_SHARDS; i++) this.shards[i].active = false;
    this.clearTrails();
  }

  /** Idempotently release corpses, active boss motion trails, and contact shadow GPU resources. */
  dispose(): void {
    this.clearCorpses();
    if (this.disposed) return;
    this.disposed = true;
    this.shadows.mesh.geometry.dispose();
    (this.shadows.mesh.material as THREE.Material).dispose();
  }

  /** Leave a frozen copy of `m` (already inactive) to play its death: topple or fall for creatures, shudder and shatter for bosses. */
  corpse(m: MobView): void {
    let ci = 0;
    for (let i = 0; i < CORPSES; i++) { if (this.corpseT[i] >= this.corpseDur[i]) { ci = i; break; } if (this.corpseT[i] > this.corpseT[ci]) ci = i; }
    const c = this.corpses[ci];
    Object.assign(c, m); c.active = false;
    // frozen where it died: nothing left for the renderer to blend from
    c.px = c.x; c.py = c.y; c.pz = c.z; c.pry = c.ry;
    // a dying flyer falls no further than the floor under it
    if (!m.boss && (m.noclip || m.def.ai === 'flyer' || m.def.ai === 'fish')) {
      const w = this.g.world, bx = Math.floor(m.x), bz = Math.floor(m.z);
      c.drop = 4;
      for (let i = 0, by = Math.floor(m.y); i < 3; i++, by--) if (T_SOLID[w.getBlock(bx, by, bz)]) { c.drop = Math.max(0, m.y - (by + 1)); break; }
    }
    this.corpseT[ci] = 0; this.corpseDur[ci] = m.boss ? 2.4 : 0.65; this.corpseTime[ci] = this.g.time;
  }
  /** Pieces that fly off a corpse: a few random part colours around its body. */
  private debris(c: MobView, n: number, spd: number, life: number, size: number, glow: number, grav: number): void {
    const g = this.g, ps = c.def.parts, s = c.scale;
    for (let i = 0; i < n; i++) g.particles.spawn(c.x + (Math.random() - 0.5) * c.hw * 2 * s, c.y + Math.random() * c.h * s, c.z + (Math.random() - 0.5) * c.hw * 2 * s,
      (Math.random() - 0.5) * spd, Math.random() * spd, (Math.random() - 0.5) * spd, life, size, ps[(Math.random() * ps.length) | 0].c, glow, grav, -1, true);
  }
  tickCorpses(dt: number): void {
    for (let i = 0; i < CORPSES; i++) {
      const t0 = this.corpseT[i], dur = this.corpseDur[i];
      if (t0 >= dur) continue;
      const c = this.corpses[i], t = t0 + dt;
      this.corpseT[i] = t;
      if (c.boss) {
        const k0 = t0 / dur, k = t / dur, fx = BOSS_FX[c.def.key];
        const c0 = fx ? fx[0] : 0xffd27a, c1 = fx ? fx[1] : 0xffffff, s = c.scale, cy = c.y + c.h * 0.55 * s;
        if (k < 0.6) {
          const prog = k / 0.6;
          this.debris(c, prog > 0.65 ? 3 : 2, 3 + prog * 3.5, 0.85, 0.18 + prog * 0.06, 1, -2);
          if (Math.floor(t / 0.055) !== Math.floor(t0 / 0.055)) {
            const cnt = 2 + Math.floor(prog * 2.5), base = t * 9.5 + c.id;
            for (let j = 0; j < cnt; j++) {
              const ang = base + j * (6.2832 / cnt) + (Math.random() - 0.5) * 0.22;
              const el = (Math.random() - 0.35) * 1.1, ce = Math.cos(el), sp = 4.5 + prog * 7.5 + Math.random() * 2;
              const col = j === 0 && prog > 0.5 ? 0xffffff : (j % 2 ? c1 : c0);
              this.g.particles.spawn(c.x, cy, c.z, Math.cos(ang) * ce * sp, Math.sin(el) * sp + 1.2, Math.sin(ang) * ce * sp, 0.42 + prog * 0.28, 0.16 + prog * 0.11, col, 1, -1.6);
            }
          }
          if (Math.floor(t / 0.24) !== Math.floor(t0 / 0.24)) this.g.player.shake(0.14 + prog * 0.24);
        } else if (k0 < 0.6) {
          this.g.audio.play('slam', 1, 0.8, [c.x, c.y, c.z]);
          this.g.player.shake(0.85);
          this.debris(c, 90, 16, 1.55, 0.28, 0.85, 8);
          // equatorial shatter shockwave ring
          for (let j = 0; j < 16; j++) {
            const ang = (j / 16) * 6.2832, sp = 9.5 + (j % 2) * 3.2;
            this.g.particles.spawn(c.x, cy, c.z, Math.cos(ang) * sp, 0.6 + (Math.random() - 0.5) * 1.4, Math.sin(ang) * sp, 0.72, 0.26, j % 2 ? c1 : c0, 1, 1.4);
          }
          // rising bright victory motes
          for (let j = 0; j < 28; j++) {
            const ang = Math.random() * 6.2832, rad = Math.random() * Math.max(1.2, c.hw * 1.9 * s);
            const col = j % 3 === 0 ? 0xfff6d2 : (j % 3 === 1 ? c0 : c1);
            this.g.particles.spawn(c.x + Math.cos(ang) * rad, c.y + Math.random() * c.h * s, c.z + Math.sin(ang) * rad, Math.cos(ang) * (1.2 + Math.random() * 2.2), 2.4 + Math.random() * 3.8, Math.sin(ang) * (1.2 + Math.random() * 2.2), 1.85 + Math.random() * 0.95, 0.18 + Math.random() * 0.1, col, 1, -2.2);
          }
        }
      } else if (t >= dur) this.debris(c, 16 * Math.min(4, c.def.hw * 3), 5, 0.7, 0.14, c.def.glow ? 0.6 : 0, 12);
    }
  }
  /** Ease the drawn light toward the light around `m` (k = 1 snaps). Noclip bosses sit inside terrain, whose cells hold no
   *  light, so the first non-opaque cell of body centre, just above the head and higher still is used. */
  sampleLight(m: MobView, k: number): void {
    const w = this.g.world, bx = Math.floor(m.x), bz = Math.floor(m.z);
    let by = Math.floor(m.y + m.h * 0.5);
    if (T_OPAQUE[w.getBlock(bx, by, bz)]) { by = Math.floor(m.y + m.h + 0.5); if (T_OPAQUE[w.getBlock(bx, by, bz)]) { by = Math.floor(m.y + m.h + 2.5); if (T_OPAQUE[w.getBlock(bx, by, bz)]) return; } }
    const l = w.getLight(bx, by, bz), sky = (l >> 4) / 15, blk = (l & 15) / 15;
    if (m.ls < 0 || k >= 1) { m.ls = sky; m.lb = blk; } else { m.ls += (sky - m.ls) * k; m.lb += (blk - m.lb) * k; }
  }

  // ---- rendering ----
  private fxClock = 0; private emitFx = false;
  private lastTime = -1; private frameDt = 0;
  render(batch: BoxBatch, list: readonly MobView[], alpha: number, time: number, hiddenIds?: ReadonlySet<number>): void {
    this.frameDt = !this.g.paused && this.lastTime >= 0 && time > this.lastTime ? Math.min(0.05, time - this.lastTime) : 0;
    this.lastTime = time;
    this.emitFx = !this.g.paused && (time - this.fxClock >= 0.055 || time < this.fxClock);
    if (this.emitFx) this.fxClock = time;
    this.ageTrails(this.frameDt);
    for (const view of this.sculpts.values()) view.root.visible = false;
    this.shadows.begin();
    for (const m of list) if (m.active && (!hiddenIds || !hiddenIds.has(m.id))) this.draw(batch, m, alpha, time, -1);
    for (let i = 0; i < CORPSES; i++) if (this.corpseT[i] < this.corpseDur[i]) this.draw(batch, this.corpses[i], alpha, this.corpseTime[i], i);
    for (const [id, view] of this.sculpts) {
      if (view.root.visible) continue;
      view.dispose();
      this.sculpts.delete(id);
    }
    this.stepAndRenderShards(batch, this.frameDt);
    this.renderTrails(batch);
    this.shadows.end();
  }
  // explosion of a shattering boss, read by put(): progress (0 = intact) and the centre the pieces fly from
  private shatter = 0; private scx = 0; private scy = 0; private scz = 0;
  /** One creature (ci < 0) or corpse ci. Box matrix = Base * [parent joint] * T(p) * Ranim * T(o) * Rstatic * S (see Part). */
  private draw(batch: BoxBatch, m: MobView, alpha: number, time: number, ci: number): void {
    const g = this.g, d = m.def, b = m.boss, parts = d.parts, spec = d.boss;
    const x = m.px + (m.x - m.px) * alpha, y = m.py + (m.y - m.py) * alpha, z = m.pz + (m.z - m.pz) * alpha;
    // a spawner may set yaw directly before the first tick (dev showcase, scripted spawns)
    if (m.age === 0) m.ry = m.pry = m.yaw;
    let yaw = m.pry + (m.ry - m.pry) * alpha;
    // boss body language is blended between ticks like position; a corpse shares its boss state, which is never ticked again
    const al = ci >= 0 ? 1 : alpha;
    let bWind = 0, bStrike = 0, bPitch = 0, bRoll = 0, bPoseSmooth = 0;
    if (b) {
      bWind = b.pwind + (b.wind - b.pwind) * al;
      bStrike = b.pstrike + (b.strike - b.pstrike) * al;
      bPitch = b.ppitch + (b.pitch - b.ppitch) * al;
      bRoll = b.proll + (b.roll - b.proll) * al;
      const rawPose = b.ppose + (b.pose - b.ppose) * al;
      bPoseSmooth = rawPose * rawPose * (3 - 2 * rawPose);
    }
    cOpen = m.popen + (m.open - m.popen) * al;
    const sky = m.ls < 0 ? 1 : m.ls, blk = m.ls < 0 ? 0 : m.lb;
    cMeta = creatureMetaOf(parts);
    cElder = ci < 0 && !!d.elder;
    const hurtK = Math.min(1, Math.max(0, m.hurt / 0.22));
    // asymmetric fast-kick -> damped-elastic-return flinch curve: sharp snap away from strike vector with organic rebound
    if (ci < 0 && hurtK > 0) {
      const elapsed = 1 - hurtK;
      const env = Math.pow(hurtK, 1.35);
      const spring = Math.cos(elapsed * 4.9) + 0.24 * Math.sin(elapsed * 2.45);
      cFlinch = Math.max(-0.35, Math.min(1.15, spring * env * 1.12));
    } else {
      cFlinch = 0;
    }
    let hnx = 0, hnz = 0;
    if (cFlinch !== 0) {
      const hdx = x - g.player.x, hdz = z - g.player.z, hd2 = hdx * hdx + hdz * hdz;
      if (hd2 > 0.0004) {
        const invHd = 1 / Math.sqrt(hd2);
        hnx = hdx * invHd; hnz = hdz * invHd;
        const ha = Math.atan2(hdx, hdz) - yaw;
        cFlinchX = -Math.cos(ha) * cFlinch;
        cFlinchZ = Math.sin(ha) * cFlinch;
      } else {
        hnx = -Math.sin(yaw); hnz = -Math.cos(yaw);
        cFlinchX = cFlinch; cFlinchZ = 0;
      }
    } else { cFlinchX = 0; cFlinchZ = 0; }
    // weight-tier recoil scaling: weighty bosses (0.42x damped in windup), imposing elders (0.68x), snappy agile fauna (1.15x)
    cFlTier = spec
      ? 0.42 * (1 - Math.max(bWind, bStrike) * 0.42)
      : cElder
        ? 0.68 * (1 - Math.max(bWind, bStrike) * 0.35)
        : 1.15;
    let dyaw = m.ry - m.pry; dyaw -= Math.round(dyaw / 6.2832) * 6.2832;
    cTurn = ci < 0 ? Math.max(-1, Math.min(1, dyaw * 6.5)) : 0;
    // two-stage hit-flash curve: bright immediate impact peak (hurtK > 0.65) tapering smoothly with a subtle resonant tail
    let flash = 0;
    if (hurtK > 0) {
      if (hurtK > 0.65) {
        const t = (hurtK - 0.65) / 0.35;
        flash = 0.84 + 0.16 * (1 - (1 - t) * (1 - t));
      } else {
        const t = hurtK / 0.65;
        flash = t * (0.42 + 0.42 * t) + Math.sin(t * Math.PI) * 0.08 * t;
      }
    }
    let s = m.scale, emul = 1, glowAdd = ci < 0 && !spec && hurtK > 0 ? hurtK * hurtK * 0.18 : 0, fall = 0, topple = 0, shake = 0, u = 0;
    // spawn: creatures scale up from their feet in 0.2 s, bosses grow in over 1.4 s (while paused, e.g. the dev showcase, at full size)
    if (ci < 0 && !g.paused) {
      const age = m.age + alpha / 60;
      if (b && spec) { const k = Math.min(1, age / 1.4); s *= Math.max(0.02, k * k * (3 - 2 * k)); } else s *= Math.min(1, 0.15 + age * 4.25);
    }
    if (ci >= 0) {
      const dur = this.corpseDur[ci], t = Math.min(dur, this.corpseT[ci] + (g.paused ? 0 : alpha / 60)), k = t / dur;
      if (b && spec) {
        if (k < 0.6) { shake = Math.sin(t * 70) * (0.06 + 0.08 * (k / 0.6)); flash = (Math.sin(t * 30) * 0.5 + 0.5) * k; emul = 1 + 4.5 * k; glowAdd = k * 0.35; }
        else { u = (k - 0.6) / 0.4; flash = 0; emul = 2; glowAdd = 0.12 * (1 - u); }
      } else {
        flash = 1 - k; s *= 1 - Math.max(0, k - 0.7) / 0.3;
        if (m.noclip || d.ai === 'flyer' || d.ai === 'fish') fall = Math.min(4 * t * t, m.drop); else topple = Math.min(1, k * 1.6) ** 2 * 1.5708;
      }
    }
    if (s <= 0.001) return;
    if (d.key === 'bog_lurker' && ci < 0) {
      // idle on mud it is drawn sunk to the head; it comes up as soon as it moves
      const mud = this.g.world.getBlock(Math.floor(x), Math.floor(y - 0.1), Math.floor(z)) === B.mud || this.g.world.getBlock(Math.floor(x), Math.floor(y + 0.1), Math.floor(z)) === B.mud;
      const want = mud && m.moving < 0.3 && m.atk <= 0 ? 1 : 0, rate = g.paused ? 0 : alpha > 0 ? 1 / 60 : 0;
      m.sunk += Math.sign(want - m.sunk) * Math.min(Math.abs(want - m.sunk), rate * (want ? 0.8 : 4));
      fall += m.sunk * (m.h - 0.45) * s;
    }
    let amp = Math.min(1, m.moving / 2.5) * 0.7;
    let interrupted = false;
    const motion = b && spec ? (m.motion ??= new BossMotion()) : undefined;
    cAtk = atkCurve(m.atk);
    // stretch and squash: non-linear wind-up anticipation crouch -> explosive strike overshoot -> weighted settle
    let q = 1 - Math.abs(cFlinch * cFlTier) * (spec ? 0.05 : cElder ? 0.08 : 0.11), lift = 0, mPitch = 0, mRoll = 0;
    cGal = 0; cGalFreq = 0.6; cGlide = 0; cElderThreat = 0; cKey = d.key; cKind = b ? b.kind : '';
    cNpc = ci < 0 && d.ai === 'npc';
    cWarband = ci < 0 && (d.key === 'ashen_raider' || d.key === 'ashen_hexer' || d.key === 'siege_brute');
    cSeraphic = !!(b && spec && (d.key === 'b_seraph' || d.key === 'b_arbiter'));
    cRaptor = !!(b && spec && !cSeraphic && (spec.move === 'fly' || d.key === 'b_regent' || d.key === 'b_harrier'));
    cWingedFlyer = ci < 0 && !spec && cMeta.hasWings && (d.ai === 'flyer' || (!m.onGround && d.ai !== 'passive'));
    cRear = 0; cRearStrike = 0; cTwist = 0; cCrouch = 0; cWingSpread = 0;
    if (b && spec && ci < 0) {
      cStagger = Math.max(
        0,
        Math.min(
          1,
          Math.max(
            m.stagger,
            m.stun > 0 ? Math.min(1, m.stun) : 0,
            b.stagger ?? 0,
            b.kind === 'stagger' ? 1 : 0,
            m.hurt >= 0.42 ? (m.hurt - 0.32) / 0.25 : 0,
          ),
        ),
      );
      interrupted = cStagger >= 0.25;
      if (motion) {
        motion.sample(this.frameDt, yaw, amp, cStagger, b.pspin + (b.spin - b.pspin) * al, bWind);
        if (g.gfx.scene) {
          cTurn = motion.turn;
          cStagger = motion.stagger;
          amp = motion.walk * (1 - cStagger);
        }
      }
      cStaggerTremor = cStagger > 0
        ? (Math.sin(time * 38 + m.id) * 0.62 + Math.sin(time * 63 + m.id * 1.7) * 0.38) * cStagger
        : 0;
      const hpRatio = m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) : 1;
      const hpFury = hpRatio <= 0.60 ? Math.min(1, (0.60 - hpRatio) / 0.20) : 0;
      const phaseFury = b.phase >= 1 ? Math.min(1, 0.72 + (b.phase - 1) * 0.28) : 0;
      cFury = Math.max(phaseFury, hpFury, Math.min(1, b.rage));
      cFuryActive = cFury * (1 - cStagger * 0.85);
    } else {
      cStagger = 0; cStaggerTremor = 0; cFury = 0; cFuryActive = 0;
    }
    // Interpolating the countdown up from zero would replay the recovery backwards.
    const strikeLeft = b && b.strike > b.pstrike ? b.strike : bStrike;
    let windC = b ? windCurve(bWind, cFuryActive) : 0;
    let strikeC = b ? strikeCurve(bStrike, cFuryActive) : 0;
    let wild: WildBossView | undefined;
    if (b && g.gfx.scene && !u && hasWildSculpt(d.key)) {
      const cached = this.sculpts.get(m.id);
      if (cached instanceof WildBossView && cached.key === d.key) wild = cached;
      else {
        cached?.dispose();
        wild = new WildBossView(g.gfx.scene, d.key, spec?.segments);
        this.sculpts.set(m.id, wild);
      }
      wild.sampleAttack(strikeLeft, windC, strikeCurve(strikeLeft, cFuryActive), cStagger);
      windC = wild.wind;
      strikeC = wild.strike;
    } else if (motion && g.gfx.scene && !u &&
        (d.key === 'b_regent' || d.key === 'b_harrier' || d.key === 'b_warden')) {
      motion.release(strikeLeft, windC, strikeCurve(strikeLeft, cFuryActive));
      windC = motion.wind;
      strikeC = motion.strike;
    }
    const strikeP = strikeC > 0 ? strikeC : 0;
    const hasBody = d.key === 'b_colossus' || d.key === 'b_warden' || d.key === 'b_seraph' || d.key === 'b_abyssal'
      || (wild && d.key === 'b_arbiter');
    const pDist = Math.hypot(g.player.x - x, g.player.z - z);
    if (cElder) cElderThreat = 0.35 + 0.65 * Math.max(0, Math.min(1, (18 - pDist) / 14));
    if (b && spec) {
      cP = BOSS_POSE[d.key]?.[b.kind] ?? POSE[b.kind] ?? POSE0;
      const slashSide = (d.key === 'b_abyssal' && b.kind === 'voidRifts')
        || (d.key === 'b_hart' && b.kind === 'voidRifts')
        || ((d.key === 'b_seraph' || d.key === 'b_warden' || d.key === 'b_luminarch') && b.kind === 'lanceWall')
        ? ((b.ax * Math.cos(yaw) - b.az * Math.sin(yaw)) >= 0 ? 1 : -1)
        : 1;
      cTwist = (cP[10] ?? 0) * slashSide * (1 + 0.28 * cFuryActive) * (1 - cStagger * 0.8);
      cCrouch = cP[11] ?? 0;
      // wide majestic wing-spread choreography for 6-winged seraphs & sky raptors during signature casts
      if (cSeraphic) {
        if (b.kind === 'crossGrid' || b.kind === 'beam' || b.kind === 'judgementPillars' || b.kind === 'ring') cWingSpread = windC * 0.92 + strikeP * 0.48;
        else if (b.kind === 'lanceWall' || b.kind === 'solarOrbital' || b.kind === 'rain' || b.kind === 'summon' || b.kind === 'slam') cWingSpread = windC * 0.72 + strikeP * 0.42;
        else if (b.kind === 'teleport') cWingSpread = -windC * 0.85 + strikeP * 0.55;
      } else if (cRaptor) {
        if (b.kind === 'vortex') cWingSpread = windC * 0.94 + strikeP * 0.42;
        else if (b.kind === 'ring' || b.kind === 'rain') cWingSpread = windC * 0.85 + strikeP * 0.36;
        else if (b.kind === 'volley') cWingSpread = windC * 0.66 + strikeP * 0.3;
      }
      // vertical anticipation crouch (<0) or rearing ascent (>0) + explosive strike spring/impact
      if (cCrouch < 0) {
        lift += cCrouch * windC * 0.55 - cCrouch * strikeC * 0.42;
        q *= 1 + cCrouch * 0.18 * windC - cCrouch * 0.14 * strikeP;
      } else if (cCrouch > 0) {
        lift += cCrouch * windC * 0.65 - cCrouch * strikeC * 0.48;
        q *= 1 + cCrouch * 0.12 * windC - cCrouch * 0.16 * strikeP;
      }
      if (d.key === 'b_colossus') {
        const imp = strikeP * strikeP, reb = bStrike * (1 - bStrike) * (1 - bStrike);
        q *= 1 - windC * 0.09 - imp * 0.19 + reb * 0.3;
      } else if (d.key === 'b_sporemother' && b.kind === 'gravityWell') {
        // deep jellyfish inhalation compression -> explosive radial detonation expansion
        q *= 1 - windC * 0.16 + strikeP * 0.18;
        mPitch += -windC * 0.18 + strikeC * 0.22;
      } else {
        q *= 1 + windC * 0.055 - strikeP * 0.115 + (spec.move === 'hover' ? Math.min(0.12, Math.abs(m.vy) * 0.005) : 0);
      }
      // living idle breathing, Phase-2 enrage elevation & hover undulation
      if (ci < 0 && motion) {
        motion.breath += this.frameDt * (2 + b.rage * 1.5 + cFuryActive * 1.4);
        const breath = Math.sin(motion.breath + m.id);
        q *= 1 + breath * (0.016 + b.rage * 0.01) * (1 + 0.45 * cFuryActive);
        if (spec.move === 'hover') {
          const stately = cSeraphic || d.key === 'b_warden' || d.key === 'b_sovereign';
          motion.hover += this.frameDt * (stately ? 1.65 + b.rage * 1.1 + cFuryActive * 0.85 : 1.9 + b.rage * 1.6 + cFuryActive * 0.95);
          lift += b.rage * 0.16 + 0.26 * cFuryActive + Math.sin(motion.hover + m.id) * (stately ? 0.12 + b.rage * 0.06 + cFuryActive * 0.05 : 0.06 + b.rage * 0.05 + cFuryActive * 0.04);
          mRoll += -cTurn * (stately ? 0.18 : 0.24) + Math.sin(time * 1.15 + m.id) * 0.032;
        }
      }
      // majestic raptor body heave synchronized with power downstroke (damped during falcon stoop dive)
      if (cRaptor && ci < 0) {
        const har = d.key === 'b_harrier';
        const rFreq = ((har || d.key === 'b_regent') && b.kind === 'vortex' ? (har ? 7.2 : 6.8) : 5.2) + cFuryActive * 0.95;
        if (har || d.key === 'b_regent') {
          m.wingPhase = m.wingPhase === undefined ? time * rFreq :
            m.wingPhase + this.frameDt * (rFreq + bWind * 1.1 + b.rage * 0.65);
        }
        const rp = (m.wingPhase ?? time * rFreq) + m.id - 0.45;
        lift += 0.26 * cFuryActive + (Math.sin(rp) - 0.2 * Math.sin(2 * rp)) * (0.24 + b.rage * 0.07 + cFuryActive * 0.08) * (1 - 0.82 * cOpen);
        mRoll += -cTurn * (har ? 0.42 : 0.36);
        if ((har || d.key === 'b_regent') && b.kind === 'vortex') {
          mRoll += ((har ? 0.44 : 0.4) * windC + Math.sin(time * (har ? 4.8 : 4.5) + m.id) * 0.12) * (1 - cOpen * 0.5);
          mPitch += (har ? 0.18 : 0.2) * windC - (har ? 0.12 : 0.14) * strikeC;
        } else if ((har || d.key === 'b_regent') && b.kind === 'volley') {
          mPitch += (har ? 0.24 : 0.22) * windC - (har ? 0.22 : 0.2) * strikeC;
        } else if (d.key === 'b_regent' && b.kind === 'charge') {
          mPitch += -0.18 * cOpen + 0.16 * windC;
        }
      }
      // Maruhar serpentine coil pitch, Phase-2 cresting & swirling cyclone bank during vortex/ring/burrow
      if (d.key === 'b_maw' && ci < 0) {
        if (cFuryActive > 0) {
          lift += 0.16 * cFuryActive * (1 - cOpen * 0.5);
          mPitch += 0.10 * cFuryActive;
        }
        if (b.kind === 'vortex') {
          mRoll += (0.36 * windC + Math.sin(time * 5.2 + m.id) * 0.16) * (1 - cOpen * 0.4);
          mPitch += 0.24 * windC - 0.18 * strikeC;
        } else if (b.kind === 'ring' || b.kind === 'volley') {
          mPitch += 0.26 * windC - 0.28 * strikeC;
        }
      }
      if (spec.gallop) {
        cGal = Math.max(0, Math.min(1, (m.moving - 7.5) / 5));
        lift += cGal * Math.abs(Math.sin(m.anim * 0.6 + 1.1)) * 0.34;
        mPitch += Math.cos(m.anim * 0.6 + 0.8) * 0.13 * cGal;
      }
      // Kuranga rearing stag pitch during windup of slam/voidRifts/ring/rain/summon, crashing down on strike
      if (d.key === 'b_hart' && (b.kind === 'slam' || b.kind === 'voidRifts' || b.kind === 'ring' || b.kind === 'rain' || b.kind === 'summon')) {
        cRear = windC; cRearStrike = strikeC;
        const rearScale = b.kind === 'voidRifts' ? 0.66 : b.kind === 'slam' ? 0.64 : 0.58;
        const rawRear = cRear * rearScale - cRearStrike * (b.kind === 'voidRifts' ? 0.24 : 0.2);
        const rearAng = !m.noclip ? Math.max(-0.02, rawRear) : rawRear;
        mPitch += rearAng;
        if (rearAng > 0) lift += 1.08 * Math.sin(rearAng);
        else if (rearAng < 0) lift += Math.sin(-rearAng) * 4.8;
        if (b.kind === 'voidRifts') {
          const rRoll = cTwist * (-0.16 * windC + 0.24 * strikeC);
          mRoll += rRoll;
          if (!m.noclip) lift += Math.abs(Math.sin(rRoll)) * 0.52;
        }
        q *= 1 - strikeP * strikeP * 0.12;
      }
      // Kālarātri predatory rearing pitch on slam/voidRifts & hunching singularity crouch on gravityWell
      if (d.key === 'b_abyssal') {
        const lean = wild ? 0.38 : 1;
        if (b.kind === 'slam' || b.kind === 'voidRifts') mPitch += (windC * 0.24 - strikeC * 0.22) * lean;
        else if (b.kind === 'gravityWell') mPitch += (-windC * 0.22 + strikeC * 0.26) * lean;
      }
      // Bosses without a separate `body` torso joint get whole-body kinetic coil/whip twist & attack lean
      if (!hasBody && ci < 0) {
        const lockYaw = (spec.move === 'burrow' && b.kind === 'burrow') || (cRaptor && b.kind === 'charge' && cOpen > 0.35);
        if (!lockYaw && cTwist !== 0) yaw += (-cTwist * windC + cTwist * 1.25 * strikeC) * 0.72;
        if (!(d.key === 'b_hart' && (cRear > 0 || cRearStrike !== 0)) && !(spec.move === 'burrow' && b.kind === 'burrow')) {
          // The suspended sanctuary also bends at the axis and vault.
          const lean = d.key === 'b_sovereign' && g.gfx.scene && !u ? 0.29 : 0.54;
          mPitch += -(cP[5] * windC + cP[6] * strikeC + cP[7] * cOpen) * lean;
        }
      }
      // Keep grounded Kuranga's fore-hooves & sweeping forward neck/antlers cleanly above terrain across all active strikes
      if (d.key === 'b_hart' && !m.noclip && ci < 0) {
        if (mPitch < -0.02) {
          lift += Math.sin(-mPitch) * 1.45;
          mPitch = Math.max(-0.05, mPitch * 0.28);
        }
        if (mPitch > 0) lift = Math.max(lift, 1.08 * Math.sin(mPitch));
        if (lift < -0.04) lift = -0.04;
      }
      // Dramatic Boss Stagger / Posture-Broken Recoil Pose (root & whole-body articulation)
      if (cStagger > 0.01 && ci < 0) {
        const groundedLegged = d.key === 'b_colossus' || d.key === 'b_hart';
        cRear *= 1 - cStagger;
        cRearStrike *= 1 - cStagger;
        cGal *= 1 - cStagger;
        cWingSpread *= 1 - cStagger;
        shake += cStaggerTremor * 0.055;
        q *= 1 - 0.06 * cStagger;
        if (groundedLegged) {
          // Grounded legged bosses stay planted on the ground while legs/body articulate a deep asymmetric kneel
          const colPad = d.key === 'b_colossus' ? 0.10 * cStagger : 0;
          lift = Math.max(-0.04, lift * (1 - cStagger)) + colPad;
          mRoll += 0.04 * cStagger + cStaggerTremor * 0.02;
        } else {
          // Hovering / serpentine / avian bosses slump heavily with forward vulnerability hunch & erratic list
          const slumpDrop = d.key === 'b_maw' ? 0.22 : 0.48;
          const minLift = d.key === 'b_maw' ? -0.24 : -0.52;
          lift = Math.max(minLift, lift * (1 - cStagger * 0.7) - slumpDrop * cStagger);
          mPitch -= 0.36 * cStagger;
          mRoll += 0.14 * cStagger + cStaggerTremor * 0.045;
        }
      }
    } else if (ci < 0) {
      cP = POSE0;
      // living idle breathing micro-pulse for all wildlife, townsfolk, elders & realm creatures
      if (cElder) {
        const eBrFreq = 1.75 + 0.45 * cElderThreat + Math.min(1.4, m.moving * 0.25);
        q *= 1 + Math.sin(time * eBrFreq + m.id) * (0.022 + 0.016 * cElderThreat);
        emul *= 1 + 0.08 * cElderThreat * (0.5 + 0.5 * Math.sin(time * 3.4 + m.id));
      } else {
        const brFreq = cNpc ? 1.85 + Math.min(1.6, m.moving * 0.35) : 2.3 + Math.min(2.2, m.moving * 0.4);
        q *= 1 + Math.sin(time * brFreq + m.id) * (cNpc ? 0.015 : 0.018);
      }
      if (cNpc) {
        // gentle pelvis settle into relaxed contrapposto idle stance
        lift -= 0.008 * Math.max(0, 1 - amp * 2.2);
      } else if (cWarband) {
        // subtle coiled battle-ready bob when settled in combat guard
        const wbSettle = Math.max(0, 1 - amp * 1.8 - Math.min(1, Math.abs(cAtk)));
        lift += (-0.016 + Math.sin(time * 2.6 + m.id) * 0.007) * wbSettle;
      }
      // Quadruped galloping spine flex for all living, realm, and elder quadrupeds
      if (cMeta.isQuadruped) {
        cGalFreq = 0.65;
        const gLo = m.flee > 0 ? 1.2 : 2.2;
        cGal = Math.max(0, Math.min(1, (m.moving - gLo) / 2.0));
        if (cGal > 0) {
          lift += cGal * Math.abs(Math.sin(m.anim * 0.65 + 1.0)) * 0.16 * Math.min(1.5, m.h);
          mPitch += Math.cos(m.anim * 0.65 + 0.75) * 0.14 * cGal;
        }
        mRoll += -cTurn * 0.22 * (0.35 + 0.65 * cGal);
      }
      // Elder Threat Posture: weighty coiled stance, subtle territorial prowl sway & looming carriage
      if (cElder) {
        if (d.ai !== 'flyer') {
          const groundWeight = (1 - Math.min(1, cGal)) * (1 - bPoseSmooth * 0.55);
          lift -= 0.045 * cElderThreat * groundWeight * Math.min(1.5, m.h * 0.35);
          mPitch -= 0.05 * cElderThreat * (1 - bPoseSmooth * 0.7);
          mRoll += Math.sin(time * 1.65 + m.id) * 0.032 * cElderThreat;
        } else {
          mPitch -= 0.055 * cElderThreat * (1 - bPoseSmooth * 0.6);
        }
        // Elder attack choreography when ElderState (`m.boss`) is actively winding up / striking / posing
        if (b && (bPoseSmooth > 0.001 || bWind > 0.001 || bStrike > 0.001)) {
          cP = POSE[b.kind] ?? POSE0;
          cTwist = cP[10] ?? 0;
          cCrouch = cP[11] ?? 0;
          if (cCrouch < 0) {
            lift += cCrouch * windC * 0.44 - cCrouch * strikeC * 0.34;
            q *= 1 + cCrouch * 0.16 * windC - cCrouch * 0.12 * strikeP;
          } else if (cCrouch > 0) {
            lift += cCrouch * windC * 0.50 - cCrouch * strikeC * 0.38;
            q *= 1 + cCrouch * 0.11 * windC - cCrouch * 0.14 * strikeP;
          }
          if (b.kind === 'rise') lift += windC * 0.22 - strikeC * 0.18;
          if (cWingedFlyer && (b.kind === 'rain' || b.kind === 'ring' || b.kind === 'volley')) {
            cWingSpread = windC * 0.72 + strikeP * 0.34;
          }
          if (!cMeta.hasBody) {
            if (cTwist !== 0) yaw += (-cTwist * windC + cTwist * 1.25 * strikeC) * 0.65;
            mPitch += -(cP[5] * windC + cP[6] * strikeC + cP[7] * cOpen) * 0.52;
          }
        }
      }
      // melee anticipation crouch -> explosive forward lunge for regular hostile creatures
      if (cAtk !== 0) {
        if (cAtk < 0) { q *= 1 + cAtk * 0.22; mPitch += -cAtk * 0.24; }
        else { q *= 1 + Math.min(0.1, cAtk * 0.065); mPitch += -cAtk * 0.18; }
      }
      if (d.ai === 'flyer' || cWingedFlyer) {
        // Winged flyer deterministic wingbeat <-> thermal-glide cycle (~3.5s: ~65% power-flap bursts, ~35% outstretched soaring glide)
        if (cWingedFlyer) {
          const cyc = (((time + m.id * 1.37) % 3.5) + 3.5) % 3.5 / 3.5;
          let rawGlide = 0;
          if (cyc > 0.62 && cyc < 0.97) {
            const uIn = Math.min(1, (cyc - 0.62) / 0.07);
            const uOut = Math.min(1, (0.97 - cyc) / 0.07);
            rawGlide = (uIn * uIn * (3 - 2 * uIn)) * (uOut * uOut * (3 - 2 * uOut));
          }
          const climbSuppress = m.vy > 0.8 ? Math.max(0, 1 - (m.vy - 0.8) / 1.2) : 1;
          const combatSuppress = (m.atk > 0 || hurtK > 0 || bWind > 0.1 || bStrike > 0.1 || cOpen > 0.25) ? 0 : 1;
          cGlide = rawGlide * climbSuppress * combatSuppress;
          const flyFq = 16 / (1 + m.hw);
          const fp = time * flyFq + m.id - 0.5;
          const flapHeave = (Math.sin(fp) - 0.2 * Math.sin(2 * fp)) * 0.085 * (1 - cGlide);
          const glideDrift = Math.sin(time * 1.9 + m.id) * 0.045 * cGlide;
          lift += flapHeave + glideDrift;
          if (cAtk > 0) mPitch -= cAtk * 0.22;
        } else {
          lift += Math.sin(time * 3.4 + m.id) * 0.065;
        }
        mPitch += Math.max(-0.48, Math.min(0.48, m.vy * 0.095 - Math.min(0.24, m.moving * (0.042 + 0.018 * cGlide))));
        const bankGain = 1 + 0.35 * cGlide;
        mRoll = Math.max(-0.72, Math.min(0.72, (-cTurn * 0.58 - dyaw * 2.4) * bankGain + Math.sin(time * 2.2 + m.id) * (0.07 - 0.03 * cGlide)));
      } else if (d.ai === 'fish') {
        const sf = 5.5 + Math.min(6, m.moving * 2.2), sa = 0.08 + Math.min(0.14, m.moving * 0.05);
        yaw += Math.sin(time * sf + m.id) * sa;
        mPitch += Math.max(-0.38, Math.min(0.38, m.vy * 0.14));
        mRoll = Math.sin(time * sf + m.id - 0.8) * sa * 0.7 - cTurn * 0.22;
      } else if (d.ai === 'hopper') {
        if (!m.onGround) {
          q *= 1 + Math.min(0.28, Math.abs(m.vy) * 0.044);
          mPitch += Math.max(-0.34, Math.min(0.34, m.vy * 0.058));
        } else {
          q *= Math.max(0.7, 1 - m.sq * 0.25 - Math.sin(time * 5 + m.id) * 0.035 * Math.min(1, m.moving));
        }
      }
    } else {
      cP = POSE0;
    }
    // pre-release power surge shudder & ambient glow right before windup release
    const windSurge = ci < 0 && b && bWind > 0.78 ? bWind - 0.78 : 0;
    if (windSurge > 0) {
      const sk = windSurge / 0.22;
      shake += Math.sin(time * 75) * 0.045 * windSurge;
      glowAdd += sk * sk * 0.14;
    }
    const flRoot = cFlTier;
    if (cFlinchZ !== 0) yaw += cFlinchZ * flRoot * 0.18;
    const totPitch = (b ? bPitch + mPitch : mPitch) + cFlinchX * flRoot * 0.30;
    const totRoll = (b ? bRoll + mRoll : mRoll) - cFlinchZ * flRoot * 0.26;
    // crisp micro-displacement kick along the hit axis (strictly <= 0.14 blocks) so melee strikes visibly rock the target back
    const kickAmt = cFlinch !== 0 ? Math.max(-0.04, Math.min(0.14, cFlinch * flRoot * 0.115)) : 0;
    const knockX = hnx * kickAmt, knockZ = hnz * kickAmt;
    if (!topple && (totPitch || totRoll)) {
      // nose up or down and bank; airborne/aquatic bodies pivot about their centre, grounded bodies about their feet
      const c = m.noclip || d.ai === 'flyer' || d.ai === 'fish' ? m.h * 0.5 * s : 0;
      // Maruhar now rears from its neck. Leave room for the underslung jaw.
      const tilt = wild?.spine ? 0.21 : 1;
      eulB.set(-totPitch * tilt, yaw, totRoll * tilt); mBase.makeRotationFromEuler(eulB);
      const e = mBase.elements;
      mBase.setPosition(x + shake + knockX - c * e[4], y - fall + lift * s + c - c * e[5], z + knockZ - c * e[6]);
    } else {
      mBase.makeRotationY(yaw);
      if (topple) {
        // fall onto the left flank, pivoting on its lower edge rather than the centre of the feet
        const a = m.hw; mRot.makeRotationZ(topple); mRot.setPosition(a * (Math.cos(topple) - 1), a * Math.sin(topple), 0); mBase.multiply(mRot);
      }
      mBase.setPosition(x + shake + knockX, y - fall + lift * s, z + knockZ);
    }
    if (s !== 1 || q !== 1) { const w = s / Math.sqrt(Math.max(0.25, q)); mBase.scale(vS.set(w, s * q, w)); }
    this.shatter = u; this.scx = x; this.scy = y + m.h * 0.5 * s; this.scz = z;
    cAmp = amp; cMv = Math.min(0.35, m.moving * 0.05);
    cSky = sky; cBlk = blk; cFlash = flash; cGlow = glowAdd;
    cFq = cSeraphic
      ? 3.2 + (b ? b.rage * 1.05 + bWind * 1.35 + cFuryActive * 0.85 : 0)
      : cRaptor
        ? (((d.key === 'b_harrier' || d.key === 'b_regent') && b && b.kind === 'vortex'
            ? (d.key === 'b_harrier' ? 7.2 : 6.8)
            : 5.2 + (b ? b.rage * 0.65 + bWind * 1.1 : 0)) + cFuryActive * 0.95)
        : 16 / (1 + m.hw);
    cFa = cSeraphic
      ? 0.42 + (b ? b.rage * 0.1 + bWind * 0.15 + cFuryActive * 0.09 : 0)
      : cRaptor
        ? 0.48 + (b ? b.rage * 0.08 + bWind * 0.12 + cFuryActive * 0.1 : 0)
        : 0.75 / (1 + m.hw * 0.4);
    if (b) {
      cPose = bPoseSmooth;
      cWind = windC; cRawWind = Math.max(0, Math.min(1, bWind)); cStrike = strikeC; cStrikeP = strikeP; cRage = b.rage; cAim = b.paim + (b.aim - b.paim) * al; cPhz = Math.max(0, b.phase);
      cLiveBoss = ci < 0 && !!spec;
      if (spec && motion) {
        const fx = BOSS_FX[d.key];
        cSuctionCol0 = fx ? fx[0] : 0xffd27a;
        cSuctionCol1 = fx ? fx[1] : 0xffffff;
        cCoreX = x; cCoreY = y + (spec.cast ?? m.h * 0.55) * s; cCoreZ = z;
        const targetPhase = Math.min(2, cPhz);
        if (ci < 0) {
          if (targetPhase < m.shatteredPhase) m.shatteredPhase = targetPhase;
          cPrevShatter = m.shatteredPhase;
          cNewShatter = targetPhase;
        } else {
          cPrevShatter = m.shatteredPhase;
          cNewShatter = m.shatteredPhase;
        }
        // integrate smooth visual angular acceleration for seals & orbital rings during windup/strike/rage/fury (damped on stagger)
        const spinDamp = 1 - 0.72 * cStagger;
        if (ci < 0 && this.frameDt > 0) {
          const sigCast = (d.key === 'b_warden' && (b.kind === 'crossGrid' || b.kind === 'lanceWall'))
            || (d.key === 'b_sovereign' && (b.kind === 'judgementPillars' || b.kind === 'solarOrbital' || b.kind === 'beam'))
            || (d.key === 'b_luminarch' && (b.kind === 'crossGrid' || b.kind === 'lanceWall' || b.kind === 'beam'));
          const highSpin = d.key === 'b_warden' || d.key === 'b_sovereign' || d.key === 'b_luminarch' || d.key === 'b_abyssal' || d.key === 'b_arbiter';
          const boost = ((highSpin
            ? (bWind * 5.2 + bStrike * 8.6 + b.rage * 2.4)
            : (bWind * 3.6 + bStrike * 6.0 + b.rage * 1.5)) + (sigCast ? bWind * 2.8 + bStrike * 3.6 : 0) + cFuryActive * 2.4) * spinDamp;
          motion.spin += this.frameDt * (boost + cFuryActive * 1.15 * spinDamp);
        }
        cSpin = motion.spin;
        cFocus = d.key === 'b_luminarch' || d.key === 'b_seraph'
          || ((d.key === 'b_sporemother' || d.key === 'b_abyssal') && b.kind === 'gravityWell')
          || ((d.key === 'b_arbiter' || d.key === 'b_sovereign') && (b.kind === 'beam' || b.kind === 'solarOrbital'))
          ? Math.min(1, Math.max(cAim * 0.92, bWind * 0.98)) * (1 - bStrike * 0.68)
          : cAim;
        cJaw = Math.max(cOpen, windC * 0.75, strikeP); cBob = 0;
        // the whole body flares cleanly as an attack gathers, without washing sculpted armor silhouettes into whiteout bloom
        const surgeEm = windSurge > 0 ? (windSurge / 0.22) * (windSurge / 0.22) * 0.55 : 0;
        emul *= 1 + bWind * 0.35 + surgeEm + bStrike * (d.key === 'b_sovereign' || d.key === 'b_arbiter' ? 0.36 : 0.24) + cRear * 0.14 + b.rage * (0.16 + 0.06 * Math.sin(time * 5 + m.id));
        // throttled boss aura, charge trails & strike ring particles (capped at ~18 Hz; windup suction sparks run post-boxes on live limb tips)
        if (this.emitFx && ci < 0) {
          if (fx) {
            const cy = cCoreY, rad = Math.max(1.3, m.hw * 1.55 * s);
            const charging = b.kind === 'charge' && cOpen > 0.45;
            if (charging) {
              const vdx = m.x - m.px, vdy = m.y - m.py, vdz = m.z - m.pz, vl = Math.hypot(vdx, vdy, vdz);
              const dx = vl > 0.005 ? vdx / vl : Math.sin(yaw), dy = vl > 0.005 ? vdy / vl : 0, dz = vl > 0.005 ? vdz / vl : Math.cos(yaw);
              const hl = Math.hypot(dx, dz) || 1, rx = -dz / hl, rz = dx / hl, wSpread = Math.max(0.7, m.hw * 1.15 * s);
              for (let i = 0; i < 3; i++) {
                const lat = (i - 1) * wSpread * (0.75 + Math.random() * 0.3), back = m.hw * 0.72 * s + Math.random() * 0.45;
                const px = x - dx * back + rx * lat, py = y + m.h * (i === 1 ? 0.58 : 0.4 + (Math.random() - 0.5) * 0.18) * s, pz = z - dz * back + rz * lat;
                const tsp = 3.4 + Math.random() * 2.4;
                g.particles.spawn(px, py, pz, -dx * tsp + rx * lat * 0.45, -dy * tsp * 0.6 + fx[3] * 0.45 + (Math.random() - 0.3) * 0.7, -dz * tsp + rz * lat * 0.45, 0.36 + Math.random() * 0.14, i === 1 ? 0.22 : 0.17, i === 1 ? fx[1] : fx[0], 1, fx[2] * 0.18);
              }
              const walk = spec.move === 'walk', dLat = (Math.random() - 0.5) * wSpread * 1.4;
              const dsp = 2.4 + Math.random() * 2.0;
              g.particles.spawn(x - dx * m.hw * 0.55 * s + rx * dLat, y + (walk ? 0.18 : m.h * 0.22 * s) + Math.random() * 0.35, z - dz * m.hw * 0.55 * s + rz * dLat, -dx * dsp + (Math.random() - 0.5) * 1.2, (walk ? 1.5 : -dy * 1.5) + Math.random() * 1.1, -dz * dsp + (Math.random() - 0.5) * 1.2, 0.42, 0.14, Math.random() < 0.55 ? fx[0] : 0xfff4d6, 0.85, walk ? 5.5 : fx[2] * 0.35);
            }
            if (bStrike > 0.72) {
              const baseAng = time * 12 + m.id, sp = 5.4 + bStrike * 3.0, ringR = Math.max(0.65, m.hw * 0.65 * s);
              for (let i = 0; i < 4; i++) {
                const ang = baseAng + i * 1.5708, ca = Math.cos(ang), sa = Math.sin(ang);
                g.particles.spawn(x + ca * ringR, cy, z + sa * ringR, ca * sp, (i % 2 ? 0.55 : -0.15) + fx[3] * 0.55, sa * sp, 0.44, 0.19 + bStrike * 0.06, i % 2 ? fx[1] : fx[0], 1, fx[2] * 0.35);
              }
            } else if (!charging && bWind <= 0.04 && b.rage > 0.35 && Math.random() < 0.38) {
              const ang = Math.random() * 6.2832, r = rad * (0.45 + Math.random() * 0.65);
              g.particles.spawn(x + Math.cos(ang) * r, y + Math.random() * m.h * 0.8 * s, z + Math.sin(ang) * r, -Math.sin(ang) * 0.7, fx[3] * 1.05, Math.cos(ang) * 0.7, 0.72, 0.13, Math.random() < 0.55 ? fx[0] : fx[1], 0.9, fx[2] * 0.28);
            }
          }
        }
      } else {
        // Elder with active ElderState (`m.boss`) attack state
        cPrevShatter = 0; cNewShatter = 0;
        cSpin = b.pspin + (b.spin - b.pspin) * al + time * (2.4 + 0.5 * cElderThreat);
        cFocus = cAim;
        cJaw = Math.max(cOpen, windC * 0.65, strikeP * 0.85);
        cBob = d.ai === 'minion' || d.ai === 'flyer' || d.ai === 'fish' || d.ai === 'hopper' ? 0 : -Math.abs(Math.sin(m.anim)) * amp * 0.07 * Math.min(1, m.h);
        emul *= 1 + bWind * 0.22 + bStrike * 0.16;
      }
    } else {
      cPose = 0; cWind = 0; cRawWind = 0; cStrike = 0; cStrikeP = 0; cRage = 0; cAim = 0; cFocus = 0;
      cSpin = time * (cElder ? 2.4 + 0.5 * cElderThreat : 2.2);
      cPhz = 0; cP = POSE0; cJaw = cOpen;
      cLiveBoss = false; cPrevShatter = 0; cNewShatter = 0;
      // walkers dip a little with every step
      cBob = d.ai === 'minion' || d.ai === 'flyer' || d.ai === 'fish' || d.ai === 'hopper' ? 0 : -Math.abs(Math.sin(m.anim)) * amp * 0.07 * Math.min(1, m.h);
    }
    cEmul = emul;
    // grazing animals and townsfolk glance at a nearby player; hostiles subtly track within 10 blocks (14 blocks for elders!)
    cLook = 0;
    cNpcNear = 0;
    if (ci < 0 && m.flee <= 0) {
      if (d.ai === 'npc' || d.ai === 'passive') {
        const dx = g.player.x - x, dz = g.player.z - z;
        if (pDist < 7) { let a = Math.atan2(dx, dz) - yaw; a -= Math.round(a / 6.2832) * 6.2832; cLook = Math.max(-0.8, Math.min(0.8, a)) * Math.min(1, (7 - pDist) / 3); }
        if (cNpc) cNpcNear = Math.max(0, Math.min(1, (5.5 - pDist) / 3.0));
      } else if (d.hostile) {
        const dx = g.player.x - x, dz = g.player.z - z;
        const lookRange = cElder ? 14 : 10;
        if (pDist < lookRange) {
          let a = Math.atan2(dx, dz) - yaw; a -= Math.round(a / 6.2832) * 6.2832;
          const wt = spec ? 0.55 * (1 - cPose * 0.6) : cElder ? 0.92 * (1 - cPose * 0.45) : 0.75;
          const maxAng = cElder ? 0.82 : 0.65;
          cLook = Math.max(-maxAng, Math.min(maxAng, a)) * Math.min(1, (lookRange - pDist) / 3.5) * wt;
        }
      }
    }
    limbAnchorCount = 0;
    trailAnchorMask = 0;
    cBodyMinX = 1e9; cBodyMaxX = -1e9; cBodyMaxY = -1e9; cBodyMinZ = 1e9; cBodyMaxZ = -1e9;
    // The named joint matrices also drive the sculpted flight meshes. Keep the
    // part transforms for telegraphs, phase debris and the final death shatter.
    const titan = d.key === 'b_warden' || d.key === 'b_colossus';
    const sculpt = !!(g.gfx.scene && b && !u && (titan || wild || d.key === 'b_regent' || d.key === 'b_harrier'));
    this.boxes(batch, m, parts, time, 0, 0, sculpt);
    if (sculpt && g.gfx.scene && b) {
      let view = this.sculpts.get(m.id);
      if (!view || view.key !== d.key) {
        view?.dispose();
        if (titan) view = new TitanView(g.gfx.scene, d.key);
        else view = new RaptorView(g.gfx.scene, d.key, parts);
        this.sculpts.set(m.id, view);
      }
      if (!(view instanceof RaptorView)) {
        view.update(mBase, {
          time, dt: this.frameDt, phase: cPhz, wind: cWind, kind: cKind, open: cOpen,
          strikeLeft, vy: m.vy, focus: cAim,
          stagger: cStagger, flash, light: 0.46 + 0.54 * Math.max(sky * g.gfx.dayAmt, blk), live: ci < 0 && !interrupted,
          aim: cLook, turn: cTurn, spin: cSpin, stride: m.anim, walk: amp, air: !m.onGround,
          ground: y - fall, scale: s, yaw,
        }, limbAnchors);
        limbAnchorCount = wild?.anchorCount ?? 2;
        if (cStagger > 0.05) cBodyMaxY = view.crownHeight;
      } else view.update(joints, {
        time, dt: this.frameDt, phase: cPhz, wind: cWind, strike: cStrike, dive: cOpen,
        stagger: cStagger, flash, light: 0.46 + 0.54 * Math.max(sky * g.gfx.dayAmt, blk),
        live: ci < 0 && !interrupted, swinging: bStrike > 0.08 || (b.kind === 'charge' && cOpen > 0.35),
      });
    }
    if (b && spec && ci < 0) {
      if (cNewShatter > cPrevShatter) {
        if (!g.paused) {
          g.audio.play('slam', 0.8, 1.25, [x, y, z]);
          g.player.shake(0.18);
        }
        m.shatteredPhase = cNewShatter;
      }
      // Glowing golden fracture-ring pulse when posture-broken / staggered
      if (cStagger > 0.05) {
        this.emitStaggerFractureRing(batch, m, x, y, z, yaw, s, sky, blk, time);
      }
      // Live world-space active combat motion trails tracked to primary strike tips (cleared immediately on stagger)
      if (cStagger >= 0.25) {
        this.clearBossTrail(m.id);
      } else if (!sculpt && (bStrike > 0.08 || (b.kind === 'charge' && cOpen > 0.35)) && (trailAnchorMask !== 0 || limbAnchorCount > 0)) {
        this.recordBossTrail(m, sky, blk, s);
      }
      // frame-delta-throttled inward suction sparks converging toward the boss's core & live striking limbs during windup
      if (cRawWind > 0.04) {
        if (!g.paused && this.frameDt > 0) {
          m.suctionAcc += this.frameDt;
          const interval = 0.068 - cRawWind * 0.036;
          if (m.suctionAcc >= interval) {
            m.suctionAcc = Math.min(interval, m.suctionAcc - interval);
            this.emitWindupSuction(m, cRawWind, time, s);
          }
        }
      } else {
        m.suctionAcc = 0;
      }
    }
    const sg = b ? b.segs : null, pg = b ? b.psegs : null, sp = spec ? spec.seg : undefined;
    const spine = wild?.spine;
    const wFreq = (d.key === 'b_maw' && b && b.kind === 'vortex' ? 6.8 : 5.0) + cFuryActive * 1.1;
    spine?.begin(this.frameDt, wFreq);
    if (sg && pg && sp) {
      // body segments: each is the `seg` box list, tapering, turned toward the link ahead of it, with serpentine slither undulation
      const n = sg.length / 3, cyo = m.h * 0.5, ss = s < 1 ? s : 1;
      const mawWhip = d.key === 'b_maw' && b && (b.kind === 'vortex' || b.kind === 'ring' || b.kind === 'charge') ? 0.52 * (bWind + bStrike + cOpen * 0.6) : 0;
      const slBase = (1 + cRage * 0.65 + cFuryActive * 0.48 + bWind * 0.58 + bStrike * 0.48 + mawWhip) * (1 - 0.72 * cStagger);
      let lx = x, ly = y, lz = z;
      for (let i = 0; i < n; i++) {
        const o = i * 3, k = segK(i, n) * ss;
        if (sg[o] === 0 && sg[o + 1] === 0 && sg[o + 2] === 0) continue;
        const gx = pg[o] + (sg[o] - pg[o]) * al, gy = pg[o + 1] + (sg[o + 1] - pg[o + 1]) * al, gz = pg[o + 2] + (sg[o + 2] - pg[o + 2]) * al;
        const ex = lx - gx, ey = ly - gy, ez = lz - gz;
        // On spawn the unswept tail knots coincide. Unroll as the head moves.
        if (spine && ex * ex + ey * ey + ez * ez < 0.01 * k * k) continue;
        const segYaw = Math.atan2(ex, ez), wph = (spine?.phase ?? time * wFreq) - i * 0.46 + m.id;
        const slAmp = slBase * Math.min(1, 0.32 + i * 0.15);
        const sRoll = Math.sin(wph) * 0.25 * slAmp + cStaggerTremor * 0.08, sYaw = Math.cos(wph) * 0.16 * slAmp, lat = Math.sin(wph) * 0.23 * slAmp * k;
        eulB.set(-Math.atan2(ey, Math.hypot(ex, ez)), segYaw + sYaw, sRoll); mBase.makeRotationFromEuler(eulB);
        mBase.setPosition(gx + Math.cos(segYaw) * lat + shake, gy + cyo * ss - fall, gz - Math.sin(segYaw) * lat); mBase.scale(vS.set(k, k, k));
        if (spine) spine.place(i, mBase);
        else this.boxes(batch, m, sp, time, i * 0.7, parts.length + i * sp.length);
        if (u === 0) this.contact(gx, gy + 0.1, gz, m.hw * 0.7 * k, sky, true);
        lx = gx; ly = gy; lz = gz;
      }
    }
    // contact shadow: not for minions, small wisps or far-away creatures
    if (u === 0 && d.ai !== 'minion' && !(d.glow && d.hw < 0.35)) {
      const dx = g.player.x - x, dz = g.player.z - z;
      if (dx * dx + dz * dz < 28 * 28) this.contact(x, y - fall, z, Math.min(2.6, m.hw * 1.4 * s) * (1 - topple * 0.2), sky, m.noclip || !m.onGround || ci >= 0);
    }
  }
  /** Draw one box list on the base matrix in mBase, in the pose draw() has set up. `apAdd` shifts every oscillator (body segments
   *  ripple), `i0` numbers the boxes for the shatter. */
  private boxes(batch: BoxBatch, m: MobView, parts: Part[], time: number, apAdd: number, i0: number, sculpt = false): void {
    const rig = rigOf(parts), b = m.boss, spec = m.def.boss, id = m.id, amp = cAmp, P = cP, open = cOpen;
    const isMainBoss = !!(b && spec && i0 === 0);
    const meta = b && spec ? bossMetaOf(parts) : null;
    const suct = isMainBoss && cLiveBoss && (cRawWind > 0.04 || cStrikeP > 0.05 || (cKind === 'charge' && open > 0.30)) && meta ? meta.suctionIdx : null;
    const trailIdx = isMainBoss && cLiveBoss && (cStrikeP > 0.05 || (cKind === 'charge' && open > 0.30)) && meta ? meta.trailIdx : null;
    // non-linear boss/elder pose drive: coils through curved wind-up, snaps with overshoot on strike, locks on charge (damped on stagger)
    const poseK = cPose * (0.34 + 0.66 * Math.min(1.06, Math.max(cWind, cStrikeP, open))) * (1 - cStagger * 0.85);
    // grounded knee-flex coil during anticipation windup, melee pullback, elder predatory stance, Phase-2 fury, or hit stagger
    const elderCrouch = cElder && m.def.ai !== 'flyer' ? cElderThreat * 0.22 * (1 - amp * 0.7) * (1 - cGal) : 0;
    const furyCrouch = isMainBoss && cKey !== 'b_colossus' ? cFuryActive * 0.14 * (1 - amp * 0.5) : 0;
    const crouchFlex = Math.min(1, (cCrouch < 0 ? cWind * -cCrouch * 1.4 : 0) + Math.max(0, -cAtk) * 1.1 + elderCrouch + furyCrouch + Math.max(0, cFlinch * cFlTier) * 0.36);
    // coiled athletic idle stance factor for bosses (fades out cleanly into stride, gallop, attack poses, or stagger)
    const idleStance = b && spec ? Math.max(0, 1 - amp * 1.6 - cPose * 1.15 - cGal - cStagger) : 0;
    // living townsfolk idle/craft/talk & sand-country warband combat guard weights
    const npcIdle = cNpc && !b ? Math.max(0, 1 - amp * 2.2) : 0;
    const npcTalk = npcIdle * cNpcNear;
    const npcWork = npcIdle * (1 - cNpcNear * 0.72);
    const wbIdle = cWarband && !b ? Math.max(0, 1 - amp * 1.8 - Math.min(1, Math.abs(cAtk))) : 0;
    const liveBlend = Math.min(1, npcIdle + wbIdle);
    const npcShift = npcIdle > 0 ? Math.sin(time * 0.85 + id) * 0.5 + 0.5 : 0;
    const wbBob = wbIdle > 0 ? Math.sin(time * 2.6 + id) : 0;
    if (liveBlend > 0) evalLivingPose(time, id, npcIdle, npcWork, npcTalk, npcShift, wbIdle, wbBob);
    else {
      cArmARx = 0; cArmARy = 0; cArmARz = 0; cArmBRx = 0; cArmBRy = 0; cArmBRz = 0; cForeARx = 0; cForeBRx = 0;
      cTorsoRx = 0; cTorsoRy = 0; cTorsoRz = 0; cTorsoOy = 0; cHeadRx = 0; cHeadRy = 0; cHeadRz = 0;
    }
    const scoutKnee = npcWork > 0 && cKey === 'n_beastcaller' ? npcWork : 0;
    // weight-tiered hit-stagger recoil (0.42x bosses damped in windup, 0.68x elders, 1.15x agile fauna)
    const fl = cFlinch * cFlTier, flX = cFlinchX * cFlTier, flZ = cFlinchZ * cFlTier;
    const elderIdle = cElder ? Math.max(0, 1 - amp * 1.3 - cPose * 0.8 - cGal) * cElderThreat : 0;
    const swoopTuck = cWingedFlyer ? Math.min(1, open + Math.max(0, cAtk) * 0.65) : open;
    const beat = m.wingPhase ?? time * cFq;
    // Lift into the telegraph, then cut down through the first third of the
    // strike. Blend back into the uninterrupted flight cycle during recovery.
    const stroke = m.motion?.stroke ?? 0;
    const strokeMix = sculpt ? (m.motion?.strokeMix ?? 0) * (1 - cStagger) : 0;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i], ap = (part.ap ?? 0) + apAdd, ph = time + id + ap, pp = part.p, par = rig ? rig[i] : -1;
      let rx = 0, ry = 0, rz = 0, ox = 0, oy = par < 0 ? cBob : 0, oz = 0, sy = 1, ps = 1, pe = 1, os = 1, js = 1, jsy = 1;
      switch (part.a) {
        // legs trot in diagonal pairs; with `gallop` the fore pair and the hind pair each strike together; Kuranga rears & paws on casts
        case 'legA':
          rx = Math.sin(m.anim + ap) * amp - crouchFlex * 0.22;
          if (idleStance > 0) {
            if (cKey === 'b_colossus') rx += (-0.09 - 0.05 * cFuryActive + Math.sin(time * (1.2 + cFuryActive) + id) * 0.015) * idleStance;
            else if (cKey === 'b_hart') rx += ((pp[2] > 0 ? -0.05 - 0.08 * cFuryActive : 0.04 + 0.06 * cFuryActive) + Math.sin(time * (1.35 + cFuryActive) + id) * 0.014) * idleStance;
          }
          if (isMainBoss && cFuryActive > 0) rz += (pp[0] >= 0 ? 0.06 : -0.06) * cFuryActive;
          if (npcIdle > 0) rx += (-0.08 - npcShift * 0.04) * npcIdle - scoutKnee * 0.04;
          else if (wbIdle > 0) rx += (-0.14 - wbBob * 0.02) * wbIdle;
          else if (elderIdle > 0) rx += ((pp[2] > 0.05 ? -0.06 : pp[2] < -0.05 ? 0.05 : -0.09) + Math.sin(time * 1.5 + id) * 0.015) * elderIdle;
          if (cGal) rx += (Math.sin(m.anim * cGalFreq + (pp[2] > 0 ? 0.3 : 2.5) + ap) * 0.98 - rx) * cGal;
          else if (m.onGround && fl !== 0) rx += -flX * 0.16 - Math.max(0, fl) * 0.08;
          if (cRear || cRearStrike) rx += pp[2] > 0 ? -cRear * (0.95 + Math.sin(time * 9 + id) * 0.36) + cRearStrike * 0.46 : cRear * 0.52;
          if (isMainBoss && cStagger > 0) {
            rx = rx * (1 - cStagger) + (-0.54 + cStaggerTremor * 0.04) * cStagger;
            rz += (pp[0] >= 0 ? 0.08 : -0.08) * cStagger;
          }
          oy = 0; break;
        case 'legB':
          rx = -Math.sin(m.anim + ap) * amp - crouchFlex * 0.22;
          if (idleStance > 0) {
            if (cKey === 'b_colossus') rx += (0.04 + 0.05 * cFuryActive - Math.sin(time * (1.2 + cFuryActive) + id) * 0.015) * idleStance;
            else if (cKey === 'b_hart') rx += ((pp[2] > 0 ? 0.03 - 0.06 * cFuryActive : -0.04 + 0.08 * cFuryActive) - Math.sin(time * (1.35 + cFuryActive) + id) * 0.014) * idleStance;
          }
          if (isMainBoss && cFuryActive > 0) rz += (pp[0] >= 0 ? 0.06 : -0.06) * cFuryActive;
          if (npcIdle > 0) rx += (0.04 + (1 - npcShift) * 0.03) * npcIdle;
          else if (wbIdle > 0) rx += (0.08 + wbBob * 0.015) * wbIdle;
          else if (elderIdle > 0) rx += ((pp[2] > 0.05 ? 0.04 : pp[2] < -0.05 ? -0.05 : 0.06) - Math.sin(time * 1.5 + id) * 0.015) * elderIdle;
          if (cGal) rx += (Math.sin(m.anim * cGalFreq + (pp[2] > 0 ? 0 : 2.2) + ap) * 0.98 - rx) * cGal;
          else if (m.onGround && fl !== 0) rx += flX * 0.14 + Math.max(0, fl) * 0.06;
          if (cRear || cRearStrike) rx += pp[2] > 0 ? -cRear * (0.95 + Math.sin(time * 9 + id + 2.6) * 0.36) + cRearStrike * 0.46 : cRear * 0.52;
          if (isMainBoss && cStagger > 0) {
            rx = rx * (1 - cStagger) + (0.16 - cStaggerTremor * 0.04) * cStagger;
            rz += (pp[0] >= 0 ? 0.08 : -0.08) * cStagger;
          }
          oy = 0; break;
        // the knee folds while its leg swings forward or coils into anticipation crouch
        case 'shinA': {
          const fore = par >= 0 && parts[par].p[2] > 0;
          rx = Math.max(0, -Math.cos(m.anim + ap)) * amp * 1.3 + crouchFlex * 0.44;
          if (idleStance > 0) {
            if (cKey === 'b_colossus') rx += (0.17 + 0.08 * cFuryActive) * idleStance;
            else if (cKey === 'b_hart') rx += ((fore ? 0.08 : 0.06) + 0.12 * cFuryActive) * idleStance;
          }
          if (npcIdle > 0) rx += (0.14 + npcShift * 0.05) * npcIdle + scoutKnee * 0.06;
          else if (wbIdle > 0) rx += (0.24 + wbBob * 0.03) * wbIdle;
          else if (elderIdle > 0) rx += (fore ? 0.10 : 0.08) * elderIdle;
          if (cGal) rx += (Math.max(0, -Math.cos(m.anim * cGalFreq + (fore ? 0.3 : 2.5) + ap)) * 1.25 - rx) * cGal;
          if (cRear) rx += fore ? cRear * (0.92 + Math.max(0, Math.cos(time * 9 + id)) * 0.45) : cRear * 0.24;
          if (isMainBoss && cStagger > 0) rx = rx * (1 - cStagger) + 0.90 * cStagger;
          break;
        }
        case 'shinB': {
          const fore = par >= 0 && parts[par].p[2] > 0;
          rx = Math.max(0, Math.cos(m.anim + ap)) * amp * 1.3 + crouchFlex * 0.44;
          if (idleStance > 0) {
            if (cKey === 'b_colossus') rx += (0.09 + 0.07 * cFuryActive) * idleStance;
            else if (cKey === 'b_hart') rx += ((fore ? 0.06 : 0.08) + 0.12 * cFuryActive) * idleStance;
          }
          if (npcIdle > 0) rx += (0.07 + (1 - npcShift) * 0.04) * npcIdle + scoutKnee * 0.05;
          else if (wbIdle > 0) rx += (0.12 + wbBob * 0.02) * wbIdle;
          else if (elderIdle > 0) rx += (fore ? 0.08 : 0.10) * elderIdle;
          if (cGal) rx += (Math.max(0, -Math.cos(m.anim * cGalFreq + (fore ? 0 : 2.2) + ap)) * 1.25 - rx) * cGal;
          if (cRear) rx += fore ? cRear * (0.92 + Math.max(0, Math.cos(time * 9 + id + 2.6)) * 0.45) : cRear * 0.24;
          if (isMainBoss && cStagger > 0) rx = rx * (1 - cStagger) + 0.78 * cStagger;
          break;
        }
        // floating bosses drift organically; grounded mobs swing & coil with curved anticipation -> explosive strike overshoot
        case 'armA': {
          const heavySnap = cKey === 'b_colossus' || cKey === 'b_warden' || cKey === 'b_sovereign' || cKey === 'b_abyssal' || cKey === 'b_arbiter';
          const idleRx = idleStance > 0 ? (cKey === 'b_colossus' ? -0.16 - 0.22 * cFuryActive : cKey === 'b_warden' ? -0.14 - 0.18 * cFuryActive : cKey === 'b_sovereign' ? -0.12 - 0.20 * cFuryActive : -0.14 * cFuryActive) * idleStance : 0;
          const idleRz = idleStance > 0 ? (cKey === 'b_colossus' ? -0.12 - 0.22 * cFuryActive : cKey === 'b_warden' ? -0.14 - 0.20 * cFuryActive : cKey === 'b_sovereign' ? -0.16 - 0.24 * cFuryActive : -0.18 * cFuryActive) * idleStance : 0;
          const eRx = cElder ? -0.14 * cElderThreat * (1 - poseK * 0.5) : 0;
          const eRz = cElder ? -0.18 * cElderThreat * (1 - poseK * 0.5) : 0;
          const wardenSpread = cKey === 'b_warden' && cKind === 'crossGrid' ? -0.16 * (cWind + cStrikeP * 0.5) : 0;
          const furyFollow = isMainBoss ? cFuryActive * (cStrike * 0.26 - cWind * 0.14) : 0;
          rx = (m.noclip ? Math.sin(ph * 1.35) * 0.09 + cMv : -Math.sin(m.anim + ap) * amp * 0.8 + Math.sin(ph * 1.45) * 0.05 * (1 - liveBlend * 0.7)) + idleRx + eRx + cArmARx - cAtk * 1.75 + P[0] * poseK + (P[4] * cStrike * cPose + furyFollow) * (1 - cStagger * 0.85) - flX * 0.32;
          ry = cTwist * (-0.38 * cWind + 0.54 * cStrike) + cArmARy + flZ * 0.26;
          rz = -P[2] * poseK + idleRz + eRz + cArmARz + wardenSpread + (heavySnap ? cStrike * (0.32 + 0.14 * cFuryActive) : 0) - Math.max(0, fl) * 0.38;
          if (isMainBoss && cStagger > 0) {
            rx = rx * (1 - cStagger) + (0.52 + cStaggerTremor * 0.09) * cStagger;
            rz = rz * (1 - cStagger) + (-0.28 + cStaggerTremor * 0.06) * cStagger;
          }
          break;
        }
        case 'armB': {
          const heavySnap = cKey === 'b_colossus' || cKey === 'b_warden' || cKey === 'b_sovereign' || cKey === 'b_abyssal' || cKey === 'b_arbiter';
          const idleRx = idleStance > 0 ? (cKey === 'b_colossus' ? 0.08 - 0.18 * cFuryActive : cKey === 'b_warden' ? -0.14 - 0.18 * cFuryActive : cKey === 'b_sovereign' ? -0.12 - 0.20 * cFuryActive : -0.14 * cFuryActive) * idleStance : 0;
          const idleRz = idleStance > 0 ? (cKey === 'b_colossus' ? 0.14 + 0.22 * cFuryActive : cKey === 'b_warden' ? 0.14 + 0.20 * cFuryActive : cKey === 'b_sovereign' ? 0.16 + 0.24 * cFuryActive : 0.18 * cFuryActive) * idleStance : 0;
          const eRx = cElder ? -0.09 * cElderThreat * (1 - poseK * 0.5) : 0;
          const eRz = cElder ? 0.18 * cElderThreat * (1 - poseK * 0.5) : 0;
          const wardenSpread = cKey === 'b_warden' && cKind === 'crossGrid' ? 0.16 * (cWind + cStrikeP * 0.5) : 0;
          const furyFollow = isMainBoss ? cFuryActive * (cStrike * 0.26 - cWind * 0.14) : 0;
          rx = (m.noclip ? -Math.sin(ph * 1.35) * 0.09 + cMv : Math.sin(m.anim + ap) * amp * 0.8 - Math.sin(ph * 1.45) * 0.05 * (1 - liveBlend * 0.7)) + idleRx + eRx + cArmBRx + P[1] * poseK + (P[4] * cStrike * cPose + furyFollow) * (1 - cStagger * 0.85) - flX * 0.32;
          ry = cTwist * (-0.38 * cWind + 0.54 * cStrike) + cArmBRy + flZ * 0.26;
          rz = P[2] * poseK + idleRz + eRz + cArmBRz + wardenSpread - (heavySnap ? cStrike * (0.32 + 0.14 * cFuryActive) : 0) + Math.max(0, fl) * 0.38;
          if (isMainBoss && cStagger > 0) {
            rx = rx * (1 - cStagger) + (0.56 - cStaggerTremor * 0.09) * cStagger;
            rz = rz * (1 - cStagger) + (0.28 - cStaggerTremor * 0.06) * cStagger;
          }
          break;
        }
        case 'foreA': case 'foreB': {
          const heavySnap = cKey === 'b_colossus' || cKey === 'b_warden' || cKey === 'b_sovereign' || cKey === 'b_abyssal' || cKey === 'b_arbiter';
          const idleBend = idleStance > 0 ? (cKey === 'b_colossus' ? 0.26 + 0.16 * cFuryActive : cKey === 'b_warden' ? 0.28 + 0.14 * cFuryActive : cKey === 'b_sovereign' ? 0.24 + 0.14 * cFuryActive : 0.12 * cFuryActive) * idleStance : 0;
          rx = -(0.18 * (1 - liveBlend) + idleBend + P[3] * poseK * (1 - (heavySnap ? 0.88 : 0.72) * cStrikeP) + cAtk * 0.56 + Math.max(0, fl) * 0.22) + (part.a === 'foreA' ? cForeARx : cForeBRx);
          if (isMainBoss && cStagger > 0) rx = rx * (1 - cStagger) + (-0.38 + cStaggerTremor * 0.05) * cStagger;
          break;
        }
        case 'body': {
          const bFreq = 1.7 + cRage * 1.3 + cFuryActive * 1.4;
          const colIdleRx = cKey === 'b_colossus' ? (0.06 + 0.12 * cFuryActive) * idleStance : (isMainBoss ? -0.06 * cFuryActive * idleStance : 0);
          const colIdleRy = cKey === 'b_colossus' ? (0.09 + 0.08 * cFuryActive + Math.sin(time * (1.1 + cFuryActive) + id) * 0.04) * idleStance : 0;
          const quadFlexRx = !spec && cGal > 0 ? Math.sin(m.anim * 0.65 + 0.4) * 0.15 * cGal : 0;
          const elderRx = cElder ? 0.05 * cElderThreat * (1 - poseK * 0.6) : 0;
          const elderRy = cElder ? Math.sin(time * 1.4 + id) * 0.06 * cElderThreat : 0;
          rx = (P[5] * cWind + P[6] * cStrike + P[7] * open) * (1 - cStagger * 0.85) + colIdleRx + elderRx + quadFlexRx + cTorsoRx + Math.sin(time * bFreq + id) * (0.028 + cRage * 0.018 + cFuryActive * 0.016) + cAtk * 0.22 - flX * 0.28;
          rz = Math.sin(m.anim) * amp * (cKey === 'b_colossus' ? 0.12 : 0.065) + Math.cos(time * (bFreq * 0.55) + id) * (cKey === 'b_warden' ? 0.032 : 0.024) + cTorsoRz + flZ * 0.18;
          ry = Math.sin(m.anim) * amp * (cKey === 'b_colossus' ? 0.15 : 0.06) + colIdleRy + elderRy + cTorsoRy + cTwist * (-cWind + 1.25 * cStrike) + cAtk * 0.44 + flZ * 0.26;
          if (cKey === 'b_colossus') {
            oy += Math.sin(time * bFreq + id) * (0.03 + 0.025 * cFuryActive) * idleStance + 0.08 * cFuryActive * idleStance + cWind * 0.14 - cStrikeP * cStrikeP * 0.16;
          } else if (cKey === 'b_warden') {
            const crossRise = cKind === 'crossGrid' ? cWind * 0.26 - cStrike * 0.14 : 0;
            oy += Math.sin(time * (bFreq * 0.85) + id) * (0.045 + 0.03 * cFuryActive) + 0.12 * cFuryActive + cCrouch * (cWind * 0.16 - cStrike * 0.16) + crossRise;
          } else if (b && spec) {
            oy += Math.sin(time * bFreq + id) * (0.025 + 0.02 * cFuryActive) + cCrouch * (cWind * 0.16 - cStrike * 0.18);
          } else {
            oy += Math.min(0, cAtk) * 0.1 + cTorsoOy + (cGal > 0 ? Math.sin(m.anim * 0.65 + 0.9) * 0.045 * cGal : 0) + (cElder && b ? cCrouch * (cWind * 0.14 - cStrike * 0.14) : 0);
          }
          if (isMainBoss && cStagger > 0) {
            rx += 0.44 * cStagger + cStaggerTremor * 0.05;
            rz += cStaggerTremor * 0.075;
            oy -= (cKey === 'b_colossus' ? 0.34 : 0.40) * cStagger;
          }
          break;
        }
        case 'head': {
          const idleHeadRx = idleStance > 0 ? (cKey === 'b_colossus' ? 0.05 - 0.14 * cFuryActive : cKey === 'b_hart' ? 0.08 - 0.16 * cFuryActive : -0.10 * cFuryActive) * idleStance : 0;
          const idleHeadRy = idleStance > 0 ? (cKey === 'b_colossus' ? Math.sin(time * 0.85 + id) * 0.08 : cKey === 'b_hart' ? Math.sin(time * 0.9 + id) * 0.07 : 0) * idleStance : 0;
          const elderHeadRx = cElder ? 0.065 * cElderThreat * (1 - poseK * 0.6) : 0;
          const elderHeadRy = cElder ? Math.sin(time * 1.1 + id) * 0.06 * cElderThreat : 0;
          const antlerSweep = cKey === 'b_hart' && cKind === 'voidRifts' ? cTwist * (-0.36 * cWind + 0.54 * cStrike) : 0;
          const galHeadRx = cGal ? Math.sin(m.anim * cGalFreq + (spec ? 0.5 : 0.65)) * (spec ? 0.12 : 0.16) * cGal : 0;
          rx = Math.sin(time * (1.45 + cRage * 0.9 + cFuryActive * 0.8) + id + ap) * 0.065 + idleHeadRx + elderHeadRx + cHeadRx - cAtk * 0.34 + P[8] * poseK - cStrike * 0.22 * (1 - cStagger) - flX * 0.40 - galHeadRx;
          ry = cLook + idleHeadRy + elderHeadRy + cHeadRy + cTurn * 0.22 + cTwist * (-0.2 * cWind + 0.28 * cStrike) + antlerSweep;
          rz = flZ * 0.30 + cHeadRz - cTurn * 0.08;
          if (!spec && cGal > 0) oy += Math.cos(m.anim * 0.65 + 0.5) * 0.025 * cGal;
          if (isMainBoss && cStagger > 0) {
            rx += 0.56 * cStagger + cStaggerTremor * 0.06;
            ry += cStaggerTremor * 0.11;
            rz += cStaggerTremor * 0.085;
          }
          break;
        }
        case 'neck': {
          const hartIdle = cKey === 'b_hart' ? (-0.06 - 0.18 * cFuryActive) * idleStance : (isMainBoss ? -0.14 * cFuryActive * idleStance : 0);
          const elderNeckRx = cElder ? 0.05 * cElderThreat * (1 - poseK * 0.6) : 0;
          const antlerSweep = cKey === 'b_hart' && cKind === 'voidRifts' ? cTwist * (-0.22 * cWind + 0.34 * cStrike) : 0;
          rx = Math.sin(time * (1.25 + cRage * 0.8 + cFuryActive * 0.7) + id + ap) * 0.05 + hartIdle + elderNeckRx + cHeadRx * 0.4 + P[9] * poseK - flX * 0.26 + (cGal ? Math.sin(m.anim * cGalFreq + 0.5) * 0.22 * cGal : 0) + (cKey === 'b_regent' || cKey === 'b_harrier' ? open * 0.36 : 0);
          ry = cLook * 0.52 + cHeadRy * 0.45 + cTurn * 0.18 + antlerSweep + (cKey === 'b_hart' ? Math.sin(time * 0.9 + id) * 0.04 * idleStance : 0);
          rz = flZ * 0.20 + cHeadRz * 0.4;
          if (isMainBoss && cStagger > 0) {
            rx += 0.42 * cStagger + cStaggerTremor * 0.05;
            ry += cStaggerTremor * 0.07;
            rz += cStaggerTremor * 0.06;
          }
          break;
        }
        case 'neck2': {
          const antlerSweep = cKey === 'b_hart' && cKind === 'voidRifts' ? cTwist * (-0.26 * cWind + 0.42 * cStrike) : 0;
          const furyLift = isMainBoss ? -0.14 * cFuryActive * idleStance : 0;
          rx = Math.sin(time * (1.4 + cRage * 0.8 + cFuryActive * 0.7) + id + ap - 0.6) * 0.065 + furyLift + P[9] * 0.68 * poseK + (-cWind * 0.32 + cStrike * 0.48) * (1 - cStagger) + open * 0.28 - cAtk * 0.26 - flX * 0.30 + (cGal ? Math.sin(m.anim * cGalFreq + 0.1) * 0.16 * cGal : 0);
          ry = cLook * 0.48 + cTurn * 0.22 + antlerSweep;
          rz = flZ * 0.22;
          if (isMainBoss && cStagger > 0) {
            rx += 0.44 * cStagger + cStaggerTremor * 0.06;
            ry += cStaggerTremor * 0.08;
            rz += cStaggerTremor * 0.065;
          }
          break;
        }
        case 'breath': {
          const mv = Math.min(1, m.moving * 0.25), bf = 2.2 + cRage * 2.4 + cFuryActive * 1.4 + mv * 1.4, ba = (1 + cRage * 0.8 + cFuryActive * 0.45 + mv * 0.45) * (1 + cElderThreat * 0.45);
          const bw = Math.sin(time * bf + id + ap), kk = part.k ?? 1;
          if (cKey === 'b_sporemother') {
            const gWell = cKind === 'gravityWell';
            const sp = Math.sin(time * (2.2 + cFuryActive * 1.2) + id) * (0.065 + cRage * 0.045 + cFuryActive * 0.035) - cWind * (gWell ? 0.28 : 0.14) + cStrike * (gWell ? 0.38 : 0.22);
            oy += -sp * (gWell ? 0.52 : 0.36) + 0.14 * cFuryActive; rx = bw * 0.028 * ba - flX * 0.18;
            ps = Math.max(0.68, 1 + sp + 0.06 * cFuryActive); sy = Math.max(0.7, 1 - sp * (gWell ? 0.92 : 0.85));
          } else {
            oy += bw * 0.028 * ba; rx = bw * 0.025 * ba - flX * 0.18;
            if (!spec && cGal > 0) {
              rx += Math.sin(m.anim * 0.65 + 0.4) * 0.15 * cGal;
              oy += Math.sin(m.anim * 0.65 + 0.9) * 0.04 * cGal;
            }
            if (npcIdle > 0) {
              rx += Math.sin(time * 1.85 + id + ap) * 0.014 * npcIdle;
              ry += cLook * 0.16 * npcTalk;
            } else if (wbIdle > 0) {
              rx += (0.03 + wbBob * 0.015) * wbIdle;
              ry += 0.08 * wbIdle;
            }
            ps = 1 + bw * 0.026 * ba * kk + (isMainBoss ? 0.04 * cFuryActive : 0); sy = 1 + bw * 0.02 * ba * kk;
          }
          if (isMainBoss && cStagger > 0) {
            oy -= (cKey === 'b_hart' ? 0.24 : 0.32) * cStagger;
            rx += 0.30 * cStagger + cStaggerTremor * 0.045;
            sy *= 1 - 0.12 * cStagger;
          }
          break;
        }
        case 'tail': {
          const tf = 3.8 + Math.min(2.2, m.moving * 0.3) + cRage * 1.4 + cFuryActive * 1.2;
          ry = Math.sin(time * tf + id + ap) * (0.45 + cMv * 0.35 + cFuryActive * 0.16) - cTurn * 0.45 + cTwist * (-0.34 * cWind + 0.52 * cStrike);
          rx = Math.sin(time * (tf * 0.5) + id + ap) * 0.09 + cAtk * 0.18 + (cGal > 0 ? Math.sin(m.anim * cGalFreq - 0.35 + ap) * 0.34 * cGal : 0);
          if (cKey === 'b_regent' || cKey === 'b_harrier') {
            const har = cKey === 'b_harrier';
            rx = -(har ? 0.88 : 0.84) * open - (har ? 0.76 : 0.72) * cStrike + 0.38 * cWind - 0.18 * cFuryActive;
            ps = 1 + open * 0.15 + cStrikeP * 0.22 + cFuryActive * 0.12;
          }
          if (isMainBoss && cStagger > 0) {
            rx += 0.42 * cStagger;
            ry = ry * (1 - cStagger * 0.7) + cStaggerTremor * 0.14;
          }
          break;
        }
        case 'tail2': {
          const tf = 4 + Math.min(2.5, m.moving * 0.35) + cRage * 1.5 + cFuryActive * 1.2;
          ry = Math.sin(time * tf + id + ap - 1.15) * (0.68 + cMv * 0.6 + cStrikeP * 0.38 + cFuryActive * 0.2) - cTurn * 0.62 + cTwist * (-0.42 * cWind + 0.66 * cStrike);
          rx = Math.sin(time * (tf * 0.5) + id + ap - 0.7) * 0.18 - cWind * 0.14 + cStrike * 0.24 + (cGal > 0 ? Math.sin(m.anim * cGalFreq - 1.15 + ap) * 0.44 * cGal : 0) - (cKey === 'b_regent' || cKey === 'b_harrier' ? open * 0.65 + cStrike * 0.52 : 0);
          if (isMainBoss && cStagger > 0) {
            rx += 0.48 * cStagger;
            ry = ry * (1 - cStagger * 0.7) + cStaggerTremor * 0.18;
          }
          break;
        }
        case 'earA': {
          const idle = Math.max(0, 1 - m.moving * 0.5 - Math.max(0, cAtk) - cPose);
          const tw = Math.pow(Math.max(0, Math.sin(time * 2.1 + id * 1.7 + ap)), 12) * 0.32 * idle;
          const sw = Math.min(0.65, m.moving * 0.12 + Math.max(0, cAtk) * 0.45 + cWind * 0.35 + cStrike * 0.45 + open * 0.4 + Math.max(0, fl) * 0.5);
          rx = -sw; rz = tw + sw * 0.35;
          break;
        }
        case 'earB': {
          const idle = Math.max(0, 1 - m.moving * 0.5 - Math.max(0, cAtk) - cPose);
          const tw = Math.pow(Math.max(0, Math.sin(time * 2.1 + id * 1.7 + ap + 1.3)), 12) * 0.32 * idle;
          const sw = Math.min(0.65, m.moving * 0.12 + Math.max(0, cAtk) * 0.45 + cWind * 0.35 + cStrike * 0.45 + open * 0.4 + Math.max(0, fl) * 0.5);
          rx = -sw; rz = -(tw + sw * 0.35);
          break;
        }
        case 'footA': {
          const gpar = par >= 0 && rig ? rig[par] : -1, fz = gpar >= 0 ? parts[gpar].p[2] : par >= 0 ? parts[par].p[2] : pp[2];
          rx = -Math.max(0, -Math.cos(m.anim + ap)) * amp * 0.65 + Math.max(0, Math.sin(m.anim + ap - 0.5)) * amp * 0.35;
          if (idleStance > 0) {
            if (cKey === 'b_colossus') rx += -0.08 * idleStance;
            else if (cKey === 'b_hart') rx += (fz > 0 ? -0.03 : -0.1) * idleStance;
          }
          if (npcIdle > 0) rx += (-0.06 - npcShift * 0.02) * npcIdle;
          else if (wbIdle > 0) rx += (-0.10 - wbBob * 0.01) * wbIdle;
          if (cGal) {
            const gp = m.anim * cGalFreq + (fz > 0 ? 0.3 : 2.5) + ap;
            rx += (-Math.max(0, -Math.cos(gp)) * 0.6 + Math.max(0, Math.sin(gp - 0.5)) * 0.35 - rx) * cGal;
          }
          if (cRear && fz > 0) rx += cRear * 0.45;
          if (isMainBoss && cStagger > 0) rx = rx * (1 - cStagger) - 0.34 * cStagger;
          break;
        }
        case 'footB': {
          const gpar = par >= 0 && rig ? rig[par] : -1, fz = gpar >= 0 ? parts[gpar].p[2] : par >= 0 ? parts[par].p[2] : pp[2];
          rx = -Math.max(0, Math.cos(m.anim + ap)) * amp * 0.65 + Math.max(0, -Math.sin(m.anim + ap - 0.5)) * amp * 0.35;
          if (idleStance > 0) {
            if (cKey === 'b_colossus') rx += -0.13 * idleStance;
            else if (cKey === 'b_hart') rx += (fz > 0 ? -0.09 : -0.04) * idleStance;
          }
          if (npcIdle > 0) rx += (-0.08 - (1 - npcShift) * 0.02) * npcIdle;
          else if (wbIdle > 0) rx += (-0.16 - wbBob * 0.015) * wbIdle;
          if (cGal) {
            const gp = m.anim * cGalFreq + (fz > 0 ? 0 : 2.2) + ap;
            rx += (-Math.max(0, -Math.cos(gp)) * 0.6 + Math.max(0, Math.sin(gp - 0.5)) * 0.35 - rx) * cGal;
          }
          if (cRear && fz > 0) rx += cRear * 0.45;
          if (isMainBoss && cStagger > 0) rx = rx * (1 - cStagger) - 0.52 * cStagger;
          break;
        }
        case 'crawlerA': {
          if (cKey === 'b_abyssal') {
            const sp = time * (2.6 + cRage * 1.3) + id + ap;
            const rear = (cKind === 'slam' || cKind === 'voidRifts') ? cWind * 0.55 - cStrike * 0.48 : 0;
            const hunk = cKind === 'gravityWell' ? -cWind * 0.32 + cStrike * 0.42 : 0;
            ry = Math.sin(sp) * (0.14 + cMv * 0.6) - open * 0.42 + cTwist * (-0.22 * cWind + 0.3 * cStrike);
            rz = Math.sin(sp * 0.85 + 0.6) * 0.12 - rear - hunk + open * 0.28 + fl * 0.16;
          } else {
            const ca = m.anim * 1.45 + ap;
            ry = Math.sin(ca) * amp * 0.55;
            rz = -Math.max(0, Math.cos(ca)) * amp * 0.55 - Math.sin(ph * 2.0) * 0.045 - Math.max(0, fl) * 0.18;
          }
          break;
        }
        case 'crawlerB': {
          if (cKey === 'b_abyssal') {
            const sp = time * (2.6 + cRage * 1.3) + id + ap;
            const rear = (cKind === 'slam' || cKind === 'voidRifts') ? cWind * 0.55 - cStrike * 0.48 : 0;
            const hunk = cKind === 'gravityWell' ? -cWind * 0.32 + cStrike * 0.42 : 0;
            ry = Math.sin(sp) * (0.14 + cMv * 0.6) + open * 0.42 + cTwist * (-0.22 * cWind + 0.3 * cStrike);
            rz = -Math.sin(sp * 0.85 + 0.6) * 0.12 + rear + hunk - open * 0.28 - fl * 0.16;
          } else {
            const ca = m.anim * 1.45 + ap;
            ry = Math.sin(ca) * amp * 0.55;
            rz = Math.max(0, -Math.cos(ca)) * amp * 0.55 + Math.sin(ph * 2.0) * 0.045 + Math.max(0, fl) * 0.18;
          }
          break;
        }
        case 'finA': {
          const ff = 4.2 + Math.min(8, m.moving * 2.8), fa = 0.22 + Math.min(0.45, m.moving * 0.14) + (b ? cRage * 0.18 + cWind * 0.22 + cStrikeP * 0.32 : 0);
          rz = Math.sin(time * ff + id + ap) * fa; ry = Math.cos(time * ff + id + ap) * fa * 0.65 - cTurn * 0.22;
          break;
        }
        case 'finB': {
          const ff = 4.2 + Math.min(8, m.moving * 2.8), fa = 0.22 + Math.min(0.45, m.moving * 0.14) + (b ? cRage * 0.18 + cWind * 0.22 + cStrikeP * 0.32 : 0);
          rz = -Math.sin(time * ff + id + ap) * fa; ry = -Math.cos(time * ff + id + ap) * fa * 0.65 - cTurn * 0.22;
          break;
        }
        case 'tendril': {
          const tp = b ? cSpin * 2.1 + id + ap : time * 2.4 + id + ap;
          const ta = (0.22 + cWind * 0.35 + cStrikeP * 0.55 + cRage * 0.25 + cFuryActive * 0.16) * (1 - cStagger * 0.65);
          if (cKey === 'b_sporemother') {
            const gWell = cKind === 'gravityWell';
            const rl = Math.hypot(pp[0], pp[2]);
            const flR = Math.sin(time * (2.2 + cFuryActive) + id - 0.5) * 0.16 - cWind * (gWell ? 0.62 : 0.32) + cStrike * (gWell ? 1.32 : 0.92) + cRage * 0.2 + cFuryActive * 0.24 - cStagger * 0.45;
            rx = Math.sin(tp) * (ta * 0.85) + (rl > 0.05 ? -(pp[2] / rl) * flR : flR) + cStaggerTremor * 0.08;
            rz = Math.cos(tp * 0.83 + 0.7) * (ta * 0.85) + (rl > 0.05 ? (pp[0] / rl) * flR : 0) - cStaggerTremor * 0.06;
          } else {
            rx = Math.sin(tp) * ta + cStrike * 0.36 - cWind * 0.22 + cStagger * 0.34 + cStaggerTremor * 0.08;
            rz = Math.cos(tp * 0.83 + 0.7) * ta * 0.85 - cTurn * 0.25 + cTwist * (-0.24 * cWind + 0.34 * cStrike);
          }
          break;
        }
        case 'tendril2': {
          const tp = b ? cSpin * 2.1 + id + ap : time * 2.4 + id + ap;
          const ta = (0.22 + cWind * 0.35 + cStrikeP * 0.55 + cRage * 0.25 + cFuryActive * 0.18) * (1 - cStagger * 0.65);
          if (cKey === 'b_sporemother') {
            const gWell = cKind === 'gravityWell';
            const pr = par >= 0 ? parts[par].p : pp, rl = Math.hypot(pr[0], pr[2]);
            const flR = Math.sin(time * (2.2 + cFuryActive) + id - 1.2) * 0.22 - cWind * (gWell ? 0.5 : 0.26) + cStrike * (gWell ? 1.15 : 0.76) + cRage * 0.18 + cFuryActive * 0.22 - cStagger * 0.42;
            rx = Math.sin(tp - 1.1) * (ta * 1.2) + (rl > 0.05 ? -(pr[2] / rl) * flR : flR) + cStaggerTremor * 0.10;
            rz = Math.cos(tp * 0.83 - 0.4) * (ta * 1.1) + (rl > 0.05 ? (pr[0] / rl) * flR : 0) - cStaggerTremor * 0.08;
          } else {
            rx = Math.sin(tp - 1.1) * (ta * 1.45) + cStrike * 0.5 - cWind * 0.25 + cStagger * 0.38 + cStaggerTremor * 0.10;
            rz = Math.cos(tp * 0.83 - 0.4) * (ta * 1.25) - cTurn * 0.35 + cTwist * (-0.30 * cWind + 0.42 * cStrike);
          }
          break;
        }
        case 'cape':
          rx = 0.14 + Math.min(1, m.moving / 3) * 0.58 + Math.sin(time * (2.6 + cFuryActive) + id + ap) * 0.06 + Math.max(0, cAtk) * 0.22 + cFuryActive * 0.18 - cStagger * 0.16;
          rz = -cTurn * 0.38 - cTwist * (cStrike - cWind) * 0.28 + Math.sin(time * 1.8 + id + ap) * 0.05 + cStaggerTremor * 0.07; break;
        // wings: 6-winged seraphic gods unfurl in grand cathedral waves, sky raptors drive asymmetric power strokes & stoop dives, wild/realm/elder flyers alternate power-flaps & soaring V-dihedral glides
        case 'wingA': {
          const p = beat + id + ap, wfl = Math.max(0, fl) * 0.38, stDamp = 1 - 0.85 * cStagger;
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = (w * cFa * (1 - 0.65 * open) - 0.34 * cWingSpread + 0.26 * cStrike * (1 - open) - 0.28 * open - wfl) * stDamp - 0.18 * cFuryActive + 0.52 * cStagger + cStaggerTremor * 0.06;
            ry = (-0.1 * Math.cos(p) * (1 - open) - 0.42 * cWingSpread - 0.72 * open) * stDamp - 0.16 * cFuryActive + cTurn * 0.14;
          } else if (cWingedFlyer) {
            const w = Math.sin(p) + 0.24 * Math.sin(2 * p);
            const flapMul = 1 - cGlide * 0.92;
            const flutter = Math.sin(time * 5.2 + id + ap) * 0.025 * cGlide;
            const eDisp = cElder ? cElderThreat * 0.14 * (1 - swoopTuck * 0.6) : 0;
            rz = w * cFa * flapMul * (1 - 0.85 * swoopTuck) - 0.15 * cGlide + flutter - 0.42 * swoopTuck - eDisp - 0.18 * cWingSpread - cTurn * 0.16 - wfl;
            ry = -0.08 * Math.cos(p) * flapMul * (1 - swoopTuck) - 0.14 * cGlide - 0.58 * swoopTuck - eDisp * 0.4 - 0.22 * cWingSpread;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            const tuck = cKey === 'b_harrier' ? 0.96 : cKey === 'b_regent' ? 0.92 : 0.82;
            rz = (w * cFa * (1 - 0.88 * open) + (cRaptor ? -0.08 * (1 - open) - 0.14 * cWingSpread + 0.24 * cStrike * (1 - open) - 0.38 * open : -0.5 * open) - wfl) * stDamp - 0.22 * cFuryActive + 0.56 * cStagger + cStaggerTremor * 0.06 - cTurn * 0.14;
            ry = (cRaptor ? (-0.1 * Math.cos(p) * (1 - open) - 0.24 * cWingSpread - tuck * open) * stDamp - 0.18 * cFuryActive + 0.28 * cStagger : -0.55 * open);
          }
          break;
        }
        case 'wingB': {
          const p = beat + id + ap, wfl = Math.max(0, fl) * 0.38, stDamp = 1 - 0.85 * cStagger;
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = -((w * cFa * (1 - 0.65 * open) - 0.34 * cWingSpread + 0.26 * cStrike * (1 - open) - 0.28 * open - wfl) * stDamp - 0.18 * cFuryActive + 0.52 * cStagger) - cStaggerTremor * 0.06;
            ry = -((-0.1 * Math.cos(p) * (1 - open) - 0.42 * cWingSpread - 0.72 * open) * stDamp - 0.16 * cFuryActive) + cTurn * 0.14;
          } else if (cWingedFlyer) {
            const w = Math.sin(p) + 0.24 * Math.sin(2 * p);
            const flapMul = 1 - cGlide * 0.92;
            const flutter = Math.sin(time * 5.2 + id + ap) * 0.025 * cGlide;
            const eDisp = cElder ? cElderThreat * 0.14 * (1 - swoopTuck * 0.6) : 0;
            rz = -(w * cFa * flapMul * (1 - 0.85 * swoopTuck) - 0.15 * cGlide + flutter - 0.42 * swoopTuck - eDisp - 0.18 * cWingSpread - wfl) - cTurn * 0.16;
            ry = -(-0.08 * Math.cos(p) * flapMul * (1 - swoopTuck) - 0.14 * cGlide - 0.58 * swoopTuck - eDisp * 0.4 - 0.22 * cWingSpread);
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            const tuck = cKey === 'b_harrier' ? 0.96 : cKey === 'b_regent' ? 0.92 : 0.82;
            rz = -((w * cFa * (1 - 0.88 * open) + (cRaptor ? -0.08 * (1 - open) - 0.14 * cWingSpread + 0.24 * cStrike * (1 - open) - 0.38 * open : -0.5 * open) - wfl) * stDamp - 0.22 * cFuryActive + 0.56 * cStagger) - cStaggerTremor * 0.06 - cTurn * 0.14;
            ry = -(cRaptor ? (-0.1 * Math.cos(p) * (1 - open) - 0.24 * cWingSpread - tuck * open) * stDamp - 0.18 * cFuryActive + 0.28 * cStagger : -0.55 * open);
          }
          break;
        }
        case 'wingA2': {
          const p = beat + id + ap - (cSeraphic ? 0.65 : cRaptor ? 0.75 : cWingedFlyer ? 0.85 : 1), wfl = Math.max(0, fl) * 0.24, stDamp = 1 - 0.85 * cStagger;
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = (w * cFa * 0.75 * (1 - 0.65 * open) - 0.22 * cWingSpread + 0.18 * cStrike + 0.22 * open - wfl) * stDamp - 0.12 * cFuryActive + 0.42 * cStagger;
            ry = (-0.26 * cWingSpread - 0.56 * open) * stDamp - 0.12 * cFuryActive;
          } else if (cWingedFlyer) {
            const w = Math.sin(p) + 0.24 * Math.sin(2 * p);
            const flapMul = 1 - cGlide * 0.92;
            const flutter = Math.sin(time * 5.2 + id + ap - 0.7) * 0.02 * cGlide;
            rz = w * cFa * 0.78 * flapMul * (1 - 0.85 * swoopTuck) + 0.11 * (1 - cGlide) - 0.04 * cGlide + flutter + 0.24 * swoopTuck - 0.08 * cWingSpread - wfl;
            ry = -0.24 * cGlide - 0.48 * swoopTuck - 0.14 * cWingSpread;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            const tuck = cKey === 'b_harrier' ? 0.74 : cKey === 'b_regent' ? 0.7 : 0.62;
            rz = (w * cFa * (cRaptor ? 0.55 : 0.8) * (1 - 0.88 * open) + (cRaptor ? 0.12 * (1 - open) + 0.08 * cWingSpread + 0.28 * open : 0.12 + 0.28 * open) - wfl) * stDamp - 0.12 * cFuryActive + 0.44 * cStagger;
            ry = cRaptor ? (-0.14 * cWingSpread - tuck * open) * stDamp - 0.12 * cFuryActive + 0.22 * cStagger : -0.45 * open;
          }
          break;
        }
        case 'wingB2': {
          const p = beat + id + ap - (cSeraphic ? 0.65 : cRaptor ? 0.75 : cWingedFlyer ? 0.85 : 1), wfl = Math.max(0, fl) * 0.24, stDamp = 1 - 0.85 * cStagger;
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = -((w * cFa * 0.75 * (1 - 0.65 * open) - 0.22 * cWingSpread + 0.18 * cStrike + 0.22 * open - wfl) * stDamp - 0.12 * cFuryActive + 0.42 * cStagger);
            ry = (0.26 * cWingSpread + 0.56 * open) * stDamp + 0.12 * cFuryActive;
          } else if (cWingedFlyer) {
            const w = Math.sin(p) + 0.24 * Math.sin(2 * p);
            const flapMul = 1 - cGlide * 0.92;
            const flutter = Math.sin(time * 5.2 + id + ap - 0.7) * 0.02 * cGlide;
            rz = -(w * cFa * 0.78 * flapMul * (1 - 0.85 * swoopTuck) + 0.11 * (1 - cGlide) - 0.04 * cGlide + flutter + 0.24 * swoopTuck - 0.08 * cWingSpread - wfl);
            ry = 0.24 * cGlide + 0.48 * swoopTuck + 0.14 * cWingSpread;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            const tuck = cKey === 'b_harrier' ? 0.74 : cKey === 'b_regent' ? 0.7 : 0.62;
            rz = -((w * cFa * (cRaptor ? 0.55 : 0.8) * (1 - 0.88 * open) + (cRaptor ? 0.12 * (1 - open) + 0.08 * cWingSpread + 0.28 * open : 0.12 + 0.28 * open) - wfl) * stDamp - 0.12 * cFuryActive + 0.44 * cStagger);
            ry = cRaptor ? (0.14 * cWingSpread + tuck * open) * stDamp + 0.12 * cFuryActive - 0.22 * cStagger : 0.45 * open;
          }
          break;
        }
        case 'wingA3': {
          const p = beat + id + ap - (cSeraphic ? 1.3 : cRaptor ? 1.45 : cWingedFlyer ? 1.65 : 2.0), wfl = Math.max(0, fl) * 0.14, stDamp = 1 - 0.85 * cStagger;
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = (w * cFa * 0.62 * (1 - 0.7 * open) - 0.16 * cWingSpread + 0.15 * cStrike + 0.14 * open) * stDamp + 0.34 * cStagger;
            ry = (-0.18 * cWingSpread - 0.34 * open) * stDamp;
          } else if (cWingedFlyer) {
            const w = Math.sin(p) + 0.24 * Math.sin(2 * p);
            const flapMul = 1 - cGlide * 0.92;
            const flutter = Math.sin(time * 5.2 + id + ap - 1.3) * 0.018 * cGlide;
            rz = w * cFa * 0.62 * flapMul * (1 - 0.85 * swoopTuck) + 0.07 * (1 - cGlide) - 0.03 * cGlide + flutter + 0.16 * swoopTuck - wfl;
            ry = -0.20 * cGlide - 0.36 * swoopTuck - 0.10 * cWingSpread;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            rz = (w * cFa * (cRaptor ? 0.42 : 0.65) * (1 - 0.88 * open) + (cRaptor ? 0.04 * (1 - open) + 0.06 * cWingSpread + 0.18 * open : 0.08 + 0.18 * open)) * stDamp + 0.36 * cStagger;
            ry = cRaptor ? (-0.1 * cWingSpread - (cKey === 'b_harrier' ? 0.32 : cKey === 'b_regent' ? 0.28 : 0.22) * open) * stDamp : -0.35 * open;
          }
          break;
        }
        case 'wingB3': {
          const p = beat + id + ap - (cSeraphic ? 1.3 : cRaptor ? 1.45 : cWingedFlyer ? 1.65 : 2.0), wfl = Math.max(0, fl) * 0.14, stDamp = 1 - 0.85 * cStagger;
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = -((w * cFa * 0.62 * (1 - 0.7 * open) - 0.16 * cWingSpread + 0.15 * cStrike + 0.14 * open) * stDamp + 0.34 * cStagger);
            ry = (0.18 * cWingSpread + 0.34 * open) * stDamp;
          } else if (cWingedFlyer) {
            const w = Math.sin(p) + 0.24 * Math.sin(2 * p);
            const flapMul = 1 - cGlide * 0.92;
            const flutter = Math.sin(time * 5.2 + id + ap - 1.3) * 0.018 * cGlide;
            rz = -(w * cFa * 0.62 * flapMul * (1 - 0.85 * swoopTuck) + 0.07 * (1 - cGlide) - 0.03 * cGlide + flutter + 0.16 * swoopTuck - wfl);
            ry = 0.20 * cGlide + 0.36 * swoopTuck + 0.10 * cWingSpread;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            rz = -((w * cFa * (cRaptor ? 0.42 : 0.65) * (1 - 0.88 * open) + (cRaptor ? 0.04 * (1 - open) + 0.06 * cWingSpread + 0.18 * open : 0.08 + 0.18 * open)) * stDamp + 0.36 * cStagger);
            ry = cRaptor ? (0.1 * cWingSpread + (cKey === 'b_harrier' ? 0.32 : cKey === 'b_regent' ? 0.28 : 0.22) * open) * stDamp : 0.35 * open;
          }
          break;
        }
        case 'orbitX': {
          const foc = cKey === 'b_luminarch' || cKey === 'b_seraph' || cKey === 'b_abyssal' || cKey === 'b_arbiter' || cKey === 'b_sovereign';
          const rs = (foc ? 1 - 0.36 * cFocus + cStrikeP * cStrikeP * 0.4 : 1 - 0.42 * cAim) + 0.18 * cFuryActive - 0.16 * cStagger;
          rx = cSpin + ap + cStaggerTremor * 0.08; rz = Math.sin(cSpin * 0.5 + ap) * 0.25 * (1 - cFocus) + 0.24 * cStagger;
          if (part.n) js = jsy = rs; else os = rs;
          break;
        }
        case 'orbitY': {
          const foc = cKey === 'b_luminarch' || cKey === 'b_seraph' || cKey === 'b_abyssal' || cKey === 'b_arbiter' || cKey === 'b_sovereign' || (cKey === 'b_sporemother' && cKind === 'gravityWell');
          const rs = (foc ? 1 - 0.36 * cFocus + cStrikeP * cStrikeP * 0.44 : 1 - 0.42 * cAim) + 0.18 * cFuryActive - 0.16 * cStagger;
          ry = cSpin + ap; rx = Math.sin(cSpin * 0.4 + ap) * 0.2 * (1 - cFocus) + 0.24 * cStagger + cStaggerTremor * 0.08;
          if (part.n) js = jsy = rs; else os = rs;
          break;
        }
        case 'orbitZ': {
          const foc = cKey === 'b_luminarch' || cKey === 'b_seraph' || cKey === 'b_abyssal' || cKey === 'b_arbiter' || cKey === 'b_sovereign';
          const rs = (foc ? 1 - 0.36 * cFocus + cStrikeP * cStrikeP * 0.4 : 1 - 0.42 * cAim) + 0.18 * cFuryActive - 0.16 * cStagger;
          rz = cSpin + ap; ry = Math.cos(cSpin * 0.5 + ap) * 0.25 * (1 - cFocus) + cStaggerTremor * 0.08;
          rx += 0.22 * cStagger;
          if (part.n) js = jsy = rs; else os = rs;
          break;
        }
        case 'bloom': {
          const o = part.o;
          const isLumCross = cKey === 'b_luminarch' && cKind === 'crossGrid';
          const contractBloom = !isLumCross && (cKey === 'b_luminarch' || cKey === 'b_seraph' || ((cKey === 'b_sporemother' || cKey === 'b_abyssal') && cKind === 'gravityWell'));
          if (contractBloom) {
            const rec = cStrikeP * cStrikeP, spWell = cKey === 'b_sporemother' && cKind === 'gravityWell';
            const bl = -cFocus * (spWell ? 0.68 : 0.55) + rec * (spWell ? 1.48 : 1.2) + cRage * 0.26 + cFuryActive * 0.36 - cStagger * 0.34 + Math.sin(ph * 2.2) * 0.04;
            os = Math.max(0.52, 1 + bl * 0.55 * (part.k ?? 1));
            if (o) {
              const ol = Math.hypot(o[0], o[2]);
              if (ol > 0.01) { rx = (o[2] / ol) * bl * 0.52; rz = -(o[0] / ol) * bl * 0.52; } else rx = bl * 0.45;
            } else rx = bl * 0.45;
          } else {
            const mul = cKey === 'b_sporemother' ? 1.55 : isLumCross ? 1.42 : (cKey === 'b_sovereign' || cKey === 'b_abyssal' || cKey === 'b_arbiter') ? 1.28 : 1;
            const bl = (cWind * 0.42 + cStrikeP * 0.72 + cRage * 0.28 + cFuryActive * 0.38 - cStagger * 0.36) * mul + Math.sin(ph * 2.2) * 0.05;
            os = Math.max(0.58, 1 + bl * 0.55 * (part.k ?? 1));
            if (o) {
              const ol = Math.hypot(o[0], o[2]);
              if (ol > 0.01) { rx = (o[2] / ol) * bl * 0.55; rz = -(o[0] / ol) * bl * 0.55; } else rx = bl * 0.45;
            } else rx = bl * 0.45;
          }
          break;
        }
        case 'recoil': {
          const imp = cAtk * 0.55 + cStrike * 0.8 - cWind * 0.35;
          oz = imp * 0.34; rx = -imp * 0.24;
          break;
        }
        case 'shudder': {
          const sh = 0.008 + cWind * 0.088 + cRage * 0.032 + cFuryActive * 0.036 + cStagger * 0.085 + Math.max(0, fl) * 0.065;
          ox = Math.sin(time * 47 + id * 3.1 + ap) * sh;
          oy += Math.cos(time * 53 + id * 2.3 + ap) * sh * 0.75;
          oz = Math.sin(time * 41 + id * 4.7 + ap) * sh;
          rz = Math.sin(time * 37 + id + ap) * sh * 1.4;
          break;
        }
        case 'claw': rx = 1.25 - open * (cKey === 'b_harrier' ? 2.45 : cKey === 'b_regent' ? 2.32 : 2.15) - cStrike * 0.62 + cWind * 0.28 - cFuryActive * 0.22 + cStagger * 0.46; break;
        case 'bob':
          if (cKey === 'b_sporemother') {
            const gWell = cKind === 'gravityWell';
            const jPump = Math.sin(time * (2.2 + cFuryActive * 1.1) + id) * (0.065 + cRage * 0.045 + cFuryActive * 0.035) - cWind * (gWell ? 0.3 : 0.16) + cStrike * (gWell ? 0.42 : 0.26);
            js = Math.max(0.68, 1 + jPump + 0.06 * cFuryActive); jsy = Math.max(0.7, 1 - jPump * (gWell ? 0.92 : 0.85) - 0.12 * cStagger);
            oy += Math.sin(time * 2.2 + id - 0.6) * (0.18 + cRage * 0.08) + 0.16 * cFuryActive - 0.34 * cStagger + (gWell ? -cWind * 0.54 + cStrike * 0.58 : cWind * 0.46 - cStrike * 0.42);
          } else {
            oy += Math.sin(time * (2.2 + cFuryActive) + id + ap) * (0.12 + 0.05 * cFuryActive) + 0.14 * cFuryActive - 0.32 * cStagger;
          }
          if (isMainBoss && cStagger > 0) rx += 0.28 * cStagger + cStaggerTremor * 0.05;
          break;
        case 'drift': oy += Math.sin(ph * 1.1) * 0.18 + 0.12 * cFuryActive - 0.26 * cStagger; ox = Math.sin(ph * 0.7 + 1.3) * 0.12; oz = Math.cos(ph * 0.6) * 0.12; break;
        case 'spin': ry = time * 2.2 + id + ap; oy += Math.sin(time * 3 + id) * 0.06; break;
        case 'spin2':
          if (cKey === 'b_luminarch' || cKey === 'b_seraph') {
            const rs = 1 - 0.34 * cFocus + cStrikeP * cStrikeP * 0.38 + 0.16 * cFuryActive - 0.16 * cStagger;
            ry = -cSpin * 1.15 + ap;
            if (part.n) js = jsy = rs; else os = rs;
          } else ry = -time * 1.3 + ap;
          break;
        case 'spinx': rx = time * 1.6 + ap; break;
        case 'spinz': rz = time * 1.6 + ap; break;
        case 'halo':
          if (cKey === 'b_luminarch' || cKey === 'b_seraph' || cKey === 'b_arbiter' || cKey === 'b_sovereign') {
            const rec = cStrikeP * cStrikeP;
            const lumBarrel = cKey === 'b_luminarch' && (cKind === 'beam' || cKind === 'lanceWall');
            const lumCross = cKey === 'b_luminarch' && cKind === 'crossGrid';
            const mon = cKey === 'b_arbiter' || cKey === 'b_sovereign';
            ry = cSpin + ap;
            rx = (lumCross
              ? cWind * 0.25 - cStrikeP * 0.2
              : Math.max(cAim, cWind * (lumBarrel ? 0.88 : mon ? 0.48 : 0.72)) * (mon ? 1.15 : 1.5708)) + 0.28 * cStagger + cStaggerTremor * 0.09;
            os = (lumCross
              ? 1 + cWind * 0.22 + rec * 0.34
              : Math.max(0.36, 1 - (lumBarrel ? 0.64 : 0.56) * cFocus + rec * 0.44)) + 0.18 * cFuryActive - 0.16 * cStagger;
            oz = lumCross ? 0 : cFocus * (lumBarrel ? 0.36 : 0.24) - rec * 0.44;
            oy += Math.sin(time * 3 + id + ap) * 0.06 + 0.10 * cFuryActive - 0.26 * cStagger;
          } else if (cKey === 'b_sporemother' && cKind === 'gravityWell') {
            const rec = cStrikeP * cStrikeP;
            ry = cSpin + ap;
            os = Math.max(0.45, 1 - 0.52 * cFocus + rec * 0.52) + 0.14 * cFuryActive - 0.14 * cStagger;
            oy += Math.sin(time * 3 + id + ap) * 0.06 - cWind * 0.22 + rec * 0.32 - 0.24 * cStagger;
          } else {
            ry = cSpin + ap; rx = cAim * 1.5708 + 0.24 * cStagger + cStaggerTremor * 0.08; os = 1 - 0.55 * cAim + 0.16 * cFuryActive - 0.14 * cStagger + (cElder ? 0.08 * cElderThreat + cWind * 0.14 : 0); oy += Math.sin(time * 3 + id + ap) * 0.06 - 0.20 * cStagger;
          }
          break;
        case 'float': {
          const dir = (Math.round(pp[1]) & 1) ? 1 : -1;
          const invK = part.k ? 1 / part.k : 1;
          const isMon = cKey === 'b_arbiter' || cKey === 'b_sovereign';
          const isDecree = cKind === 'judgementPillars' || cKind === 'solarOrbital';
          const tierBoost = isMon ? 1 + cPhz * 0.16 + cFuryActive * 0.24 + (isDecree ? cWind * 0.28 : 0) : 1;
          const slamComp = isMon && (cKind === 'slam' || cKind === 'judgementPillars') ? cStrikeP * (cKind === 'slam' ? 0.2 : 0.15) : 0;
          const sep = (cRage * 0.13 + cFuryActive * 0.18 + cWind * (isMon && isDecree ? 0.34 : 0.26) - cStrikeP * cStrikeP * 0.09 - slamComp) * tierBoost * (1 - cStagger * 0.8);
          oy += Math.sin(time * (1.35 + cFuryActive * 0.8) + pp[1] * 1.6 + id) * 0.09 + pp[1] * sep * invK - 0.34 * cStagger;
          ry = dir * (Math.sin(time * 0.7 + pp[1] * 1.4 + id) * (0.14 + 0.22 * cRage + 0.16 * cFuryActive) + cWind * ((isMon && isDecree ? 0.74 : 0.52) + 0.26 * cRage) - cStrike * 0.3) * tierBoost * (1 - cStagger * 0.7) + cTwist * (-0.42 * cWind + 0.55 * cStrike);
          if (isMainBoss && cStagger > 0) {
            rx += 0.22 * cStagger * dir + cStaggerTremor * 0.07;
            rz += 0.16 * cStagger * dir;
          }
          pe = 1 + cStrikeP * (isMon ? 0.92 : 0.68);
          break;
        }
        case 'arch': {
          const lumCross = cKey === 'b_luminarch' && cKind === 'crossGrid';
          const lumBarrel = cKey === 'b_luminarch' && (cKind === 'beam' || cKind === 'lanceWall');
          oy += Math.sin(time * (1.2 + cFuryActive * 0.8) + id) * 0.08 + 0.16 * cFuryActive - 0.32 * cStagger + cWind * (lumCross ? 0.36 : 0.24) - cStrikeP * cStrikeP * 0.18;
          ry = Math.sin(time * 0.55 + id) * (0.2 + cRage * 0.14 + cFuryActive * 0.16) * (1 - cStagger * 0.7) + cTwist * (-0.25 * cWind + 0.35 * cStrike);
          os = (lumCross
            ? 1 + 0.3 * cRage * cRage + cWind * 0.26 + cStrikeP * cStrikeP * 0.32
            : 1 + 0.3 * cRage * cRage - (cKey === 'b_luminarch' || cKey === 'b_seraph' ? cFocus * (lumBarrel ? 0.2 : 0.14) - cStrikeP * cStrikeP * 0.28 : 0)) + 0.22 * cFuryActive - 0.24 * cStagger;
          if (isMainBoss && cStagger > 0) {
            rx += 0.24 * cStagger + cStaggerTremor * 0.06;
            rz += cStaggerTremor * 0.06;
          }
          break;
        }
        case 'robe': {
          const wCast = cKey === 'b_warden' && (cKind === 'crossGrid' || cKind === 'lanceWall');
          rx = -Math.min(0.32, m.moving * 0.055) + Math.sin(time * (1.5 + cFuryActive) + id) * 0.05 - cWind * (wCast ? 0.36 : 0.28) + cStrike * (wCast ? 0.46 : 0.38) + flX * 0.16 + 0.24 * cStagger;
          rz = Math.sin(time * 1.35 + id) * (0.065 + cRage * 0.05 + cFuryActive * 0.06) + cWind * (wCast ? 0.28 : 0.22) - cTwist * (cStrike - cWind) * 0.24 + Math.sin(cStrikeP * 10.5 + id) * (wCast ? 0.42 : 0.34) * cStrikeP - cTurn * 0.32 - flZ * 0.16 + cStaggerTremor * 0.07;
          break;
        }
        case 'clap': {
          const wCast = cKey === 'b_warden' && (cKind === 'crossGrid' || cKind === 'lanceWall' || cKind === 'ring' || cKind === 'rain');
          rx = Math.sin(time * (2.4 + cFuryActive) + id) * (0.18 + cRage * 0.12 + cFuryActive * 0.12) - cWind * (wCast ? 0.48 : 0.34) + Math.cos(cStrikeP * 11.5) * (wCast ? 0.84 : 0.66) * cStrikeP + flX * 0.24 + 0.28 * cStagger;
          rz = Math.sin(time * 1.9 + id) * (0.14 + cRage * 0.1 + cFuryActive * 0.1) - cWind * (wCast ? 0.56 : 0.4) - cTwist * (cStrike - cWind) * 0.28 - Math.sin(cStrikeP * 13.0 + id) * (wCast ? 0.92 : 0.72) * cStrikeP - cTurn * 0.28 - flZ * 0.24 + cStaggerTremor * 0.08;
          break;
        }
        case 'seal': rz = cSpin + ap; rx += 0.22 * cStagger + cStaggerTremor * 0.07; break;
        case 'sway': {
          const col = cKey === 'b_colossus';
          const whip = col ? -cWind * 0.92 + Math.sin(cStrikeP * 4.7) * cStrikeP * 1.7 + cStrike * 0.98 : -cWind * 0.38 + cStrike * 0.7;
          rx = Math.sin(ph * (1.7 + cFuryActive * 0.6)) * (0.2 + cRage * 0.12 + cFuryActive * 0.12) + whip * (1 - cStagger * 0.75) + Math.cos(m.anim - 0.5) * amp * (col ? 0.52 : 0.18) + 0.32 * cStagger;
          rz = Math.sin(ph * 1.3 + 0.9) * (0.16 + cRage * 0.1 + cFuryActive * 0.1) + Math.sin(m.anim - 0.65) * amp * (col ? 0.68 : 0.22) + Math.sin(cStrikeP * 11 + ap) * cStrikeP * (col ? 0.48 : 0.22) - cTurn * 0.24 - cTwist * (cStrike - cWind) * 0.25 + cStaggerTremor * 0.09;
          break;
        }
        case 'squash': sy = Math.max(0.6, 1 + Math.max(-0.25, Math.min(0.35, m.vy * 0.03)) + Math.sin(time * 3 + id + ap) * 0.035 - 0.3 * m.sq); break;
        case 'pulse': { const q = Math.sin(ph * 4) * 0.5 + 0.5; ps = 0.94 + q * 0.12; pe = 0.75 + q * 0.5; break; }
        case 'jawA': {
          const mawFlare = cKey === 'b_maw' && (cKind === 'vortex' || cKind === 'ring' || cKind === 'burrow') ? 0.22 : 0;
          const j = cKey === 'b_maw' || cKey === 'b_abyssal' || cKey === 'b_harrier' ? Math.min(1.75, cJaw * 1.18 + cWind * (0.5 + mawFlare) + cStrikeP * 0.62 + cRage * 0.15 + cFuryActive * 0.32) : cJaw + (cElder ? 0.14 * cElderThreat : 0);
          rx = -(0.15 + j * 0.64 + cAtk * 0.52 + cStagger * 0.36) + cStaggerTremor * 0.09; break;
        }
        case 'jawB': {
          const mawFlare = cKey === 'b_maw' && (cKind === 'vortex' || cKind === 'ring' || cKind === 'burrow') ? 0.22 : 0;
          const j = cKey === 'b_maw' || cKey === 'b_abyssal' || cKey === 'b_harrier' ? Math.min(1.75, cJaw * 1.18 + cWind * (0.5 + mawFlare) + cStrikeP * 0.62 + cRage * 0.15 + cFuryActive * 0.32) : cJaw + (cElder ? 0.14 * cElderThreat : 0);
          rx = 0.15 + j * 0.64 + cAtk * 0.52 + cStagger * 0.36 - cStaggerTremor * 0.09; break;
        }
        case 'mandA': {
          const mawFlare = cKey === 'b_maw' && (cKind === 'vortex' || cKind === 'ring' || cKind === 'burrow') ? 0.24 : 0;
          const j = cKey === 'b_maw' || cKey === 'b_abyssal' ? Math.min(1.8, cJaw * 1.18 + cWind * (0.52 + mawFlare) + cStrikeP * 0.66 + cRage * 0.16 + cFuryActive * 0.34) : cJaw + (cElder ? 0.18 * cElderThreat : 0);
          ry = -(0.12 + j * 0.78 + cStagger * 0.28) + cStaggerTremor * 0.10; if (cKey === 'b_maw' || cKey === 'b_abyssal') rz = (cWind + cStrikeP + cFuryActive * 0.4) * (0.2 + mawFlare * 0.35); break;
        }
        case 'mandB': {
          const mawFlare = cKey === 'b_maw' && (cKind === 'vortex' || cKind === 'ring' || cKind === 'burrow') ? 0.24 : 0;
          const j = cKey === 'b_maw' || cKey === 'b_abyssal' ? Math.min(1.8, cJaw * 1.18 + cWind * (0.52 + mawFlare) + cStrikeP * 0.66 + cRage * 0.16 + cFuryActive * 0.34) : cJaw + (cElder ? 0.18 * cElderThreat : 0);
          ry = 0.12 + j * 0.78 + cStagger * 0.28 - cStaggerTremor * 0.10; if (cKey === 'b_maw' || cKey === 'b_abyssal') rz = -(cWind + cStrikeP + cFuryActive * 0.4) * (0.2 + mawFlare * 0.35); break;
        }
      }
      // The old raptor pose adds most of the attack pitch at each of three
      // consecutive pivots. Let the neck extend, then counter-pitch the skull
      // so the bird keeps sight of its target throughout a stoop.
      if (sculpt && cRaptor) {
        const reach = Math.max(cStrikeP, open) * (1 - cStagger);
        switch (part.a) {
          case 'wingA':
          case 'wingB': {
            // A lower, swept-back second wing pair separates the Harrier's two fans.
            const side = Math.sign(pp[0]);
            if (part.n === 'rw1' || part.n === "rw1'") {
              rz = rz * 0.52 - side * (0.35 + cWind * 0.14);
              ry += side * 0.27;
            } else {
              rz += (side * (0.64 - 1.11 * stroke) - rz) * strokeMix;
            }
            break;
          }
          case 'neck':
            rx = 0.05 * Math.sin(time * 2 + id) - 0.22 * cWind + 0.36 * reach + 0.17 * cStagger;
            break;
          case 'neck2':
            rx = 0.04 * Math.sin(time * 2 + id - 0.4) + 0.14 * cWind + 0.11 * reach + 0.1 * cStagger;
            break;
          case 'head':
            rx = 0.09 + 0.06 * Math.sin(time * 1.8 + id) + 0.1 * cWind - 0.31 * reach - 0.28 * flX;
            break;
          case 'claw':
            rx = 0.68 + 0.18 * cWind - 1.47 * reach + 0.13 * Math.sin(time * 3 + id + pp[0]);
            break;
        }
      }
      const k = part.k;
      if (k !== undefined) { rx *= k; ry *= k; rz *= k; ox *= k; oy *= k; oz *= k; }
      const J = joints[i];
      mPart.makeTranslation(pp[0] + ox, pp[1] * sy + oy, pp[2] + oz);
      if (rx || ry || rz) { eul.set(rx, ry, rz); mRot.makeRotationFromEuler(eul); mPart.multiply(mRot); }
      if (js !== 1 || jsy !== 1) mPart.scale(vS.set(js, jsy, js));
      J.multiplyMatrices(par >= 0 ? joints[par] : mBase, mPart);
      // a phase-gated box is skipped, but its joint above still carries any children
      if (part.ph && b && (cPhz < part.ph[0] || cPhz > part.ph[1])) continue;
      // destructible boss armor: skip already-shattered outer plates (safe: never have children)
      const sp = isMainBoss && meta ? meta.shatterPhase[i] : 0;
      if (sp > 0 && sp <= cPrevShatter) continue;
      const r = part.r, sz = part.s, o = part.o;
      if (r) { eul.set(r[0], r[1], r[2]); mTmp.makeRotationFromEuler(eul); } else mTmp.identity();
      mTmp.scale(vS.set(sz[0] * ps, sz[1] * sy * ps, sz[2] * ps));
      if (o) mTmp.setPosition(o[0] * os, o[1] * os, o[2] * os);
      mBox.multiplyMatrices(J, mTmp);
      // phase break just happened: launch this exact outer plate from its live world transform into the debris pool and hide it
      if (sp > 0 && sp <= cNewShatter) {
        if (cLiveBoss && !this.g.paused) this.spawnShard(mBox, part, sz[0], sz[1], sz[2], cSky, cBlk, i);
        continue;
      }
      // track live staggered body bounds so the overhead golden fracture halo clears the crown with zero overlap
      if (isMainBoss && cStagger > 0.05) {
        const el = mBox.elements;
        const hx = 0.5 * (Math.abs(el[0]) + Math.abs(el[4]) + Math.abs(el[8]));
        const hy = 0.5 * (Math.abs(el[1]) + Math.abs(el[5]) + Math.abs(el[9]));
        const hz = 0.5 * (Math.abs(el[2]) + Math.abs(el[6]) + Math.abs(el[10]));
        const x0 = el[12] - hx, x1 = el[12] + hx, y1 = el[13] + hy, z0 = el[14] - hz, z1 = el[14] + hz;
        if (x0 < cBodyMinX) cBodyMinX = x0;
        if (x1 > cBodyMaxX) cBodyMaxX = x1;
        if (y1 > cBodyMaxY) cBodyMaxY = y1;
        if (z0 < cBodyMinZ) cBodyMinZ = z0;
        if (z1 > cBodyMaxZ) cBodyMaxZ = z1;
      }
      // capture prioritized non-peripheral striking-limb tips in exact slot order for live combat motion-trail ribbons
      if (trailIdx) {
        for (let t = 0; t < trailIdx.length; t++) {
          if (trailIdx[t] === i) {
            const el = mBox.elements, ao = t * 3;
            trailAnchors[ao] = el[12]; trailAnchors[ao + 1] = el[13]; trailAnchors[ao + 2] = el[14];
            trailAnchorMask |= (1 << t);
            break;
          }
        }
      }
      // capture live world-space striking-limb tips for converging windup suction sparks
      if (suct && limbAnchorCount < MAX_LIMB_ANCHORS) {
        for (let s = 0; s < suct.length; s++) {
          if (suct[s] === i) {
            const el = mBox.elements, ao = limbAnchorCount * 3;
            limbAnchors[ao] = el[12]; limbAnchors[ao + 1] = el[13]; limbAnchors[ao + 2] = el[14];
            limbAnchorCount++;
            break;
          }
        }
      }
      if (sculpt) continue;
      let em = (part.e ?? 0) * pe * cEmul + cGlow;
      // sequential telegraph shader pulse while winding up: traveling energy wave surges core -> crystal/ember/striking limb tip
      if (cLiveBoss && cRawWind > 0.001 && meta) {
        const tm = meta.teleMask[i];
        if (tm !== 0) {
          const w = cRawWind;
          const wp = i0 === 0 ? meta.wavePos[i] : Math.min(1, meta.wavePos[i] * 0.45 + (apAdd / 8.5) * 0.55);
          const front = w * 1.12;
          const bandRaw = Math.max(0, 1 - Math.abs(wp - front) * 2.9);
          const band = bandRaw * bandRaw;
          const ripRaw = Math.sin(time * 13.5 - wp * 6.8 + w * 4.5) * 0.5 + 0.5;
          const rip = ripRaw * ripRaw;
          const trail = wp <= front ? Math.min(1, (front - wp) * 2.4) * 0.28 : 0;
          const tipU = (tm & TELE_TIP) && w > 0.55 ? (w - 0.55) / 0.45 : 0;
          const tip = tipU * tipU * 0.72;
          let pulse = 0;
          if (tm & TELE_EMBER) pulse = Math.max(pulse, (band * 0.42 + rip * 0.16 * w + trail * 0.4) * w);
          if (tm & TELE_CRYSTAL) pulse = Math.max(pulse, (band * 0.36 + rip * 0.14 * w + trail * 0.35) * w);
          if (tm & TELE_LIMB) pulse = Math.max(pulse, (band * 0.34 + rip * 0.12 * w + trail * 0.3 + tip * 0.38) * w);
          else if (tm & TELE_RUNE) pulse = Math.max(pulse, (band * 0.24 + rip * 0.1 * w) * w);
          em += Math.min(0.48, pulse);
        }
      }
      // keep live boss emissive strictly clamped <= 0.95 and elder <= 1.15 so silhouettes stay crisp and never wash out
      if (cLiveBoss && em > 0.95) em = 0.95;
      else if (cElder && em > 1.15) em = 1.15;
      else if (!cLiveBoss && !cElder && cGlow > 0 && em > 1.35) em = 1.35;
      this.put(batch, i0 + i, part.c, cSky, cBlk, cFlash, em, part.t ?? 0, sz[0], sz[1], sz[2]);
    }
  }
  /** Emit an unobstructed tilted overhead dark-core + molten-gold 24-piece vulnerability fracture halo above a staggered boss's crown. */
  private emitStaggerFractureRing(
    batch: BoxBatch,
    m: MobView,
    x: number,
    y: number,
    z: number,
    yaw: number,
    s: number,
    sky: number,
    blk: number,
    time: number,
  ): void {
    const st = cStagger;
    const pulse = 0.5 + 0.5 * Math.sin(time * 13.5 + m.id);
    const scale = (0.76 + 0.28 * st) * (0.95 + 0.06 * pulse);
    const rad = Math.max(1.05, Math.min(2.25, m.hw * 0.84 * s + 0.42)) * scale;
    // Tilted overhead riposte halo (~24.6 deg toward viewer/forward, matching 5-Domain staggerFractureHalo)
    const tilt = 0.43;
    const rx = -Math.PI * 0.5 + tilt + cStaggerTremor * 0.04;
    const rz = cStaggerTremor * 0.05;

    // Guarantee lowest tilted shard corner clears the boss's actual staggered bounding crown (maxBodyY + 0.45+)
    const maxR = rad * 1.15 + 0.28 * scale;
    const tiltDrop = maxR * Math.sin(tilt + 0.07) + 0.16 * scale;
    const crownY = cBodyMaxY > -1e8 ? cBodyMaxY : y + m.h * s;
    const cy = crownY + 0.50 + tiltDrop;
    const cx = cBodyMinX < 1e8 ? (cBodyMinX + cBodyMaxX) * 0.5 : x;
    const cz = cBodyMinZ < 1e8 ? (cBodyMinZ + cBodyMaxZ) * 0.5 : z;

    eulB.set(rx, yaw, rz);
    mBase.makeRotationFromEuler(eulB);
    mBase.setPosition(cx, cy, cz);

    const spinOuter = time * 1.45 + m.id;
    const spinInner = -time * 2.65 + m.id * 0.7;
    const emGold = Math.min(0.95, 0.82 + 0.12 * pulse);
    const emShard = Math.min(0.95, 0.86 + 0.08 * pulse);
    const segLen = rad * 0.76;

    // 8 dark-obsidian core fracture ring segments
    for (let i = 0; i < 8; i++) {
      const ang = spinOuter + (i / 8) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      eul.set(0, 0, ang);
      mTmp.makeRotationFromEuler(eul);
      mTmp.scale(vS.set(0.135 * scale, segLen, 0.135 * scale));
      mTmp.setPosition(ca * rad, sa * rad, -0.025);
      mBox.multiplyMatrices(mBase, mTmp);
      batch.add(mBox, 0x161220, sky, blk, 0, 0.12, 6, 0.135, segLen, 0.135);
    }

    // 8 glowing golden inner vulnerability fracture arcs
    const rIn = rad * 0.88;
    const arcLen = rIn * 0.68;
    for (let i = 0; i < 8; i++) {
      const ang = spinInner + (i / 8) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      eul.set(0, 0, ang + 0.08);
      mTmp.makeRotationFromEuler(eul);
      mTmp.scale(vS.set(0.092 * scale, arcLen, 0.092 * scale));
      mTmp.setPosition(ca * rIn, sa * rIn, 0.04);
      mBox.multiplyMatrices(mBase, mTmp);
      batch.add(mBox, 0xffcf3c, sky, blk, 0, emGold, 8, 0.092, arcLen, 0.092);
    }

    // 8 radiating jagged golden vulnerability fracture shards
    const rShard = rad * 1.15;
    for (let i = 0; i < 8; i++) {
      const ang = spinInner * 1.15 + ((i + 0.5) / 8) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const sLen = (i % 2 === 0 ? 0.48 : 0.33) * scale;
      eul.set(0, 0, ang - Math.PI * 0.5);
      mTmp.makeRotationFromEuler(eul);
      mTmp.scale(vS.set(0.088 * scale, sLen, 0.075 * scale));
      mTmp.setPosition(ca * rShard, sa * rShard, (i % 2 === 0 ? 0.055 : 0.015));
      mBox.multiplyMatrices(mBase, mTmp);
      batch.add(mBox, 0xffe680, sky, blk, 0, emShard, 8, 0.088, sLen, 0.075);
    }

    // Throttled golden vulnerability sparks along the tilted overhead halo plane
    if (this.emitFx && !this.g.paused && (this.g.particles.alive ?? 0) < 2400) {
      const el = mBase.elements;
      for (let k = 0; k < 2; k++) {
        const a = time * 5.2 + m.id + k * 3.14;
        const r = rad * (0.75 + Math.random() * 0.45);
        const lx = Math.cos(a) * r, ly = Math.sin(a) * r;
        this.g.particles.spawn(
          el[12] + el[0] * lx + el[4] * ly,
          el[13] + el[1] * lx + el[5] * ly,
          el[14] + el[2] * lx + el[6] * ly,
          (Math.random() - 0.5) * 1.4,
          0.9 + Math.random() * 1.1,
          (Math.random() - 0.5) * 1.4,
          0.34,
          0.11,
          k === 0 ? 0xffcf3c : 0xffe680,
          0.92,
          -1.2,
        );
      }
    }
  }
  /** Age all live boss combat motion-trail samples and trim expired tail nodes. */
  private ageTrails(dt: number): void {
    if (dt <= 0) return;
    for (let i = 0; i < MAX_TRAIL_BOSSES; i++) {
      const slot = this.trails[i];
      if (slot.bossId < 0) continue;
      let anyAlive = false;
      for (let ti = 0; ti < TRAIL_TIPS; ti++) {
        const tip = slot.tips[ti];
        let keep = 0;
        for (let k = 0; k < tip.count; k++) {
          const na = tip.ages[k] + dt;
          if (na < TRAIL_LIFE) {
            if (keep !== k) {
              tip.xs[keep] = tip.xs[k];
              tip.ys[keep] = tip.ys[k];
              tip.zs[keep] = tip.zs[k];
            }
            tip.ages[keep] = na;
            keep++;
          }
        }
        tip.count = keep;
        if (keep > 0) anyAlive = true;
      }
      if (!anyAlive) slot.bossId = -1;
    }
  }
  /** Record live world-space primary striking-limb tip positions into the zero-GC boss trail pool. */
  private recordBossTrail(m: MobView, sky: number, blk: number, s: number): void {
    let slot: BossTrailSlot | null = null;
    let freeSlot: BossTrailSlot | null = null;
    for (let i = 0; i < MAX_TRAIL_BOSSES; i++) {
      const sl = this.trails[i];
      if (sl.bossId === m.id) { slot = sl; break; }
      if (!freeSlot && sl.bossId < 0) freeSlot = sl;
    }
    if (!slot) {
      slot = freeSlot ?? this.trails[0];
      slot.bossId = m.id;
      slot.tips[0].count = 0;
      slot.tips[1].count = 0;
    }
    const fx = BOSS_FX[m.def.key];
    slot.col0 = fx ? fx[0] : 0xffd27a;
    slot.col1 = fx ? fx[1] : 0xffffff;
    slot.sky = sky;
    slot.blk = blk;
    const meta = bossMetaOf(m.def.parts);
    const spanScale = Math.max(m.hw, meta.maxReach * 0.32);
    slot.width = Math.max(0.20, Math.min(0.46, spanScale * 0.22 * s));

    const useDedicated = trailAnchorMask !== 0;
    const nTips = useDedicated ? TRAIL_TIPS : Math.min(TRAIL_TIPS, limbAnchorCount);
    for (let ti = 0; ti < nTips; ti++) {
      if (useDedicated && (trailAnchorMask & (1 << ti)) === 0) continue;
      const ao = ti * 3;
      const buf = useDedicated ? trailAnchors : limbAnchors;
      const px = buf[ao], py = buf[ao + 1], pz = buf[ao + 2];
      if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) continue;
      const tip = slot.tips[ti];
      if (tip.count > 0) {
        const last = tip.count - 1;
        const dist = Math.hypot(px - tip.xs[last], py - tip.ys[last], pz - tip.zs[last]);
        if (dist < 0.03) continue;
      }
      if (tip.count >= TRAIL_SAMPLES) {
        for (let k = 1; k < TRAIL_SAMPLES; k++) {
          tip.xs[k - 1] = tip.xs[k];
          tip.ys[k - 1] = tip.ys[k];
          tip.zs[k - 1] = tip.zs[k];
          tip.ages[k - 1] = tip.ages[k];
        }
        tip.count = TRAIL_SAMPLES - 1;
      }
      const idx = tip.count++;
      tip.xs[idx] = px;
      tip.ys[idx] = py;
      tip.zs[idx] = pz;
      tip.ages[idx] = 0;
    }
  }
  /** Emit sleek tapered dark-core + HDR-rimmed active combat motion-trail segments into the shared BoxBatch. */
  private renderTrails(batch: BoxBatch): void {
    let segCount = 0;
    for (let i = 0; i < MAX_TRAIL_BOSSES; i++) {
      const slot = this.trails[i];
      if (slot.bossId < 0) continue;
      for (let ti = 0; ti < TRAIL_TIPS; ti++) {
        const tip = slot.tips[ti];
        if (tip.count < 2) continue;
        for (let k = 1; k < tip.count; k++) {
          const ax = tip.xs[k - 1], ay = tip.ys[k - 1], az = tip.zs[k - 1];
          const bx = tip.xs[k], by = tip.ys[k], bz = tip.zs[k];
          const dx = bx - ax, dy = by - ay, dz = bz - az;
          const len = Math.hypot(dx, dy, dz);
          if (len < 0.025 || len > 4.4) continue;
          const life = Math.max(0, 1 - tip.ages[k] / TRAIL_LIFE);
          const taper = (k / (tip.count - 1)) * life;
          if (taper < 0.08) continue;

          vDir.set(dx / len, dy / len, dz / len);
          qTmp.setFromUnitVectors(vZAxis, vDir);
          const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
          const wCore = slot.width * (0.48 + 0.68 * taper);
          const hCore = wCore * 0.44;
          const segL = len * 1.18;

          // Dark obsidian inner motion-trail core
          vPos.set(mx, my, mz);
          vS.set(wCore * 1.24, hCore, segL);
          mBox.compose(vPos, qTmp, vS);
          batch.add(mBox, 0x110d1b, slot.sky, slot.blk, 0, 0.08, 6, wCore, hCore, segL);

          // Glowing boss-accent HDR outer cutting rim (strictly clamped <= 0.95)
          const em = Math.min(0.95, 0.62 + 0.33 * taper);
          vPos.set(mx, my + hCore * 0.56, mz);
          vS.set(wCore * 0.84, hCore * 0.68, segL * 1.06);
          mBox.compose(vPos, qTmp, vS);
          batch.add(mBox, ti === 0 ? slot.col0 : slot.col1, slot.sky, slot.blk, 0, em, 8, wCore * 0.84, hCore * 0.68, segL);
          segCount++;
        }
      }
    }
    this._activeTrailSegments = segCount;
  }
  /** Emit crisp inward suction sparks converging toward the boss's core and live striking limbs during windup. */
  private emitWindupSuction(m: MobView, w: number, time: number, s: number): void {
    const ps = this.g.particles;
    if ((ps.alive ?? 0) >= 2400) return;
    const rad = Math.max(1.25, m.hw * 1.5 * s);
    const cnt = w > 0.72 ? 3 : w > 0.35 ? 2 : 1;
    const baseAng = time * 8.5 + m.id;
    for (let j = 0; j < cnt; j++) {
      const useLimb = limbAnchorCount > 0 && ((j & 1) === 0 || w > 0.65);
      let tx = cCoreX, ty = cCoreY, tz = cCoreZ;
      if (useLimb) {
        const ai = ((Math.floor(time * 20) + j + m.id) % limbAnchorCount) * 3;
        tx = limbAnchors[ai]; ty = limbAnchors[ai + 1]; tz = limbAnchors[ai + 2];
      }
      const r = (useLimb ? 1.05 + (1 - w) * 1.1 : rad * (0.95 + (1 - w) * 0.7)) * (0.8 + Math.random() * 0.4);
      const ang = baseAng + j * 2.0944 + (Math.random() - 0.5) * 0.5;
      const el = (Math.random() - 0.5) * 1.35, ce = Math.cos(el);
      const ox = Math.cos(ang) * ce * r, oy = Math.sin(el) * r * 0.8, oz = Math.sin(ang) * ce * r;
      const life = 0.24 + (1 - w) * 0.16;
      const pull = 1.35 / life, swirl = 1.35 + w * 1.15;
      const col = w > 0.82 && j === 0 ? 0xfff8dc : (j & 1 ? cSuctionCol1 : cSuctionCol0);
      ps.spawn(tx + ox, ty + oy, tz + oz, -ox * pull - oz * swirl, -oy * pull, -oz * pull + ox * swirl, life, 0.09 + w * 0.07, col, 1, 0);
    }
  }
  /** Launch a detached boss armor plate from its live world-space transform into the pre-allocated debris pool. */
  private spawnShard(m: THREE.Matrix4, part: Part, rsx: number, rsy: number, rsz: number, sky: number, blk: number, partIdx: number): void {
    m.decompose(vPos, qTmp, vScale);
    if (!Number.isFinite(vPos.x) || !Number.isFinite(vPos.y) || !Number.isFinite(vPos.z) || !Number.isFinite(vScale.x)) return;
    if (Math.abs(vScale.x) < 0.005 || Math.abs(vScale.y) < 0.005 || Math.abs(vScale.z) < 0.005) return;
    // pick first free slot, or recycle the oldest active shard if pool is full
    let slot = -1, oldest = 0, oldestAge = -1;
    for (let i = 0; i < MAX_SHARDS; i++) {
      const sh = this.shards[i];
      if (!sh.active) { slot = i; break; }
      if (sh.age > oldestAge) { oldestAge = sh.age; oldest = i; }
    }
    const sh = this.shards[slot >= 0 ? slot : oldest];
    let dx = vPos.x - cCoreX, dy = vPos.y - cCoreY, dz = vPos.z - cCoreZ;
    const dl = Math.hypot(dx, dy, dz);
    if (dl > 0.05) { dx /= dl; dy /= dl; dz /= dl; }
    else { const a = partIdx * 2.39996; dx = Math.cos(a); dy = 0.45; dz = Math.sin(a); }
    const h1 = ((partIdx * 73 + 19) % 100) / 100;
    const h2 = ((partIdx * 41 + 37) % 100) / 100;
    const h3 = ((partIdx * 29 + 53) % 100) / 100;
    const spd = 4.6 + h1 * 4.2;
    sh.active = true;
    sh.x = vPos.x; sh.y = vPos.y; sh.z = vPos.z;
    sh.vx = dx * spd + (h2 - 0.5) * 1.8;
    sh.vy = Math.max(2.6, dy * spd + 3.6 + h3 * 2.4);
    sh.vz = dz * spd + (h3 - 0.5) * 1.8;
    qTmp.normalize();
    sh.qx = qTmp.x; sh.qy = qTmp.y; sh.qz = qTmp.z; sh.qw = qTmp.w;
    sh.avx = (h1 < 0.5 ? -1 : 1) * (3.8 + h2 * 5.8);
    sh.avy = (h2 < 0.5 ? -1 : 1) * (3.4 + h3 * 5.4);
    sh.avz = (h3 < 0.5 ? -1 : 1) * (3.2 + h1 * 5.2);
    sh.sx = vScale.x; sh.sy = vScale.y; sh.sz = vScale.z;
    sh.rsx = rsx; sh.rsy = rsy; sh.rsz = rsz;
    sh.c = part.c; sh.pat = part.t ?? 0; sh.e = Math.min(1.3, part.e ?? 0);
    sh.sky = sky; sh.blk = blk; sh.sparkCol = cSuctionCol0;
    sh.age = 0; sh.maxAge = SHARD_LIFE + (h1 - 0.5) * 0.4; sh.bounces = 0; sh.sparkAcc = 0;
    // crisp fracture spark burst at detach point
    const ps = this.g.particles;
    if ((ps.alive ?? 0) < 2500) {
      for (let k = 0; k < 3; k++) {
        const ka = partIdx * 1.7 + k * 2.094;
        ps.spawn(sh.x, sh.y, sh.z, sh.vx * 0.5 + Math.cos(ka) * 2.8, sh.vy * 0.5 + 1.4 + k * 0.6, sh.vz * 0.5 + Math.sin(ka) * 2.8,
          0.32 + k * 0.08, 0.13, k === 0 ? 0xfff4d2 : cSuctionCol0, 1, 9);
      }
    }
  }
  /** Advance spinning voxel armor debris (gravity, ground bounce, sparks, scale-out fade) and render into shared BoxBatch. */
  private stepAndRenderShards(batch: BoxBatch, dt: number): void {
    const w = this.g.world, ps = this.g.particles;
    for (let i = 0; i < MAX_SHARDS; i++) {
      const sh = this.shards[i];
      if (!sh.active) continue;
      if (dt > 0) {
        sh.age += dt;
        if (sh.age >= sh.maxAge) { sh.active = false; continue; }
        sh.vy -= 22.0 * dt;
        const drag = Math.max(0, 1 - 0.35 * dt);
        sh.vx *= drag; sh.vz *= drag;
        let nx = sh.x + sh.vx * dt, ny = sh.y + sh.vy * dt, nz = sh.z + sh.vz * dt;
        const halfH = Math.max(0.08, Math.min(Math.abs(sh.sx), Math.abs(sh.sy), Math.abs(sh.sz)) * 0.45);
        // horizontal block deflection (skip while escaping solid ground, e.g. burrowing bosses)
        const inSolid = T_SOLID[w.getBlock(Math.floor(sh.x), Math.floor(sh.y), Math.floor(sh.z))];
        if (!inSolid) {
          if (T_SOLID[w.getBlock(Math.floor(nx), Math.floor(sh.y), Math.floor(sh.z))]) { sh.vx = -sh.vx * 0.4; nx = sh.x; }
          if (T_SOLID[w.getBlock(Math.floor(nx), Math.floor(sh.y), Math.floor(nz))]) { sh.vz = -sh.vz * 0.4; nz = sh.z; }
        }
        // ground collision & bounce
        const by = Math.floor(ny - halfH);
        if (sh.vy < 0 && T_SOLID[w.getBlock(Math.floor(nx), by, Math.floor(nz))]) {
          ny = by + 1 + halfH;
          if (Math.abs(sh.vy) > 1.8 && sh.bounces < 4) {
            sh.vy = -sh.vy * 0.44;
            sh.vx *= 0.68; sh.vz *= 0.68;
            sh.avx *= 0.72; sh.avy *= 0.72; sh.avz *= 0.72;
            sh.bounces++;
            if ((ps.alive ?? 0) < 2400) {
              ps.spawn(nx, by + 1.05, nz, sh.vx * 0.4 + 1.4, 2.4, sh.vz * 0.4 - 1.1, 0.28, 0.11, sh.sparkCol, 1, 10);
              ps.spawn(nx, by + 1.05, nz, sh.vx * 0.4 - 1.2, 2.0, sh.vz * 0.4 + 1.3, 0.24, 0.09, 0xfff4d2, 1, 10);
            }
          } else {
            sh.vy = 0;
            const grFric = Math.max(0, 1 - 10 * dt), spDamp = Math.max(0, 1 - 9 * dt);
            sh.vx *= grFric; sh.vz *= grFric;
            sh.avx *= spDamp; sh.avy *= spDamp; sh.avz *= spDamp;
          }
        }
        sh.x = nx; sh.y = ny; sh.z = nz;
        // exact 3D quaternion spin integration
        const angSpd = Math.hypot(sh.avx, sh.avy, sh.avz);
        if (angSpd > 1e-4) {
          const ha = angSpd * dt * 0.5, sn = Math.sin(ha) / angSpd, cs = Math.cos(ha);
          qStep.set(sh.avx * sn, sh.avy * sn, sh.avz * sn, cs);
          qTmp.set(sh.qx, sh.qy, sh.qz, sh.qw).premultiply(qStep).normalize();
          sh.qx = qTmp.x; sh.qy = qTmp.y; sh.qz = qTmp.z; sh.qw = qTmp.w;
        }
        // brief trailing fracture embers while flying fast
        sh.sparkAcc += dt;
        if (sh.age < 1.2 && sh.sparkAcc >= 0.08 && (sh.vx * sh.vx + sh.vy * sh.vy + sh.vz * sh.vz) > 4) {
          sh.sparkAcc = 0;
          if ((ps.alive ?? 0) < 2300) {
            ps.spawn(sh.x, sh.y, sh.z, -sh.vx * 0.15, 0.6, -sh.vz * 0.15, 0.24, 0.09, sh.sparkCol, 1, 3);
          }
        }
      }
      // smooth scale-out fade near end of ~3.5s life
      const fadeStart = sh.maxAge - 0.85;
      const fade = sh.age > fadeStart ? Math.max(0, 1 - (sh.age - fadeStart) / 0.85) : 1;
      const sc = fade * fade * (3 - 2 * fade);
      if (sc <= 0.005) continue;
      const heat = Math.max(0, 1 - sh.age / 0.75);
      const em = Math.min(0.95, sh.e + heat * heat * 0.45);
      vPos.set(sh.x, sh.y, sh.z);
      qTmp.set(sh.qx, sh.qy, sh.qz, sh.qw);
      vS.set(sh.sx * sc, sh.sy * sc, sh.sz * sc);
      mBox.compose(vPos, qTmp, vS);
      batch.add(mBox, sh.c, sh.sky, sh.blk, heat * 0.35, em, sh.pat, sh.rsx, sh.rsy, sh.rsz);
    }
  }
  /** Add the box in mBox, first throwing it outward when a boss is shattering. */
  private put(batch: BoxBatch, i: number, c: number, sky: number, blk: number, flash: number, e: number, pat: number, sx: number, sy: number, sz: number): void {
    const u = this.shatter;
    if (u > 0) {
      const el = mBox.elements, bx = el[12], by = el[13], bz = el[14], ex = bx - this.scx, ey = by - this.scy, ez = bz - this.scz, l = Math.hypot(ex, ey, ez) || 1, f = u * u * 5;
      el[12] = 0; el[13] = 0; el[14] = 0;
      // tumble about the box's own centre, shrinking as it flies
      eul.set(u * 3 * ((i % 3) - 1), u * 2 * (((i + 1) % 3) - 1), u * 1.5 * (((i + 2) % 3) - 1)); mRot.makeRotationFromEuler(eul);
      mBox.premultiply(mRot); mTmp.makeScale(1 - u, 1 - u, 1 - u); mBox.premultiply(mTmp);
      el[12] = bx + (ex / l) * f; el[13] = by + (ey / l) * f + u * 2 - u * u * 8; el[14] = bz + (ez / l) * f;
      if (u >= 1) return;
    }
    batch.add(mBox, c, sky, blk, flash, e, pat, sx, sy, sz);
  }
  /** Contact shadow of radius `rad` centred on (cx, cz) for a body whose feet are at `y`: one quad per block column, on the
   *  first solid top below the feet (a short search for walkers, a long one for anything airborne), none over liquid. */
  private contact(cx: number, y: number, cz: number, rad: number, sky: number, air: boolean): void {
    const w = this.g.world, sh = this.shadows, yy = Math.floor(y + 0.3), reach = air ? 12 : 3;
    if (rad < 0.05 || T_LIQUID[w.getBlock(Math.floor(cx), Math.floor(y + 0.1), Math.floor(cz))]) return;
    const day = 0.4 + 0.6 * this.g.gfx.dayAmt;
    for (let bx = Math.floor(cx - rad); bx <= Math.floor(cx + rad); bx++) for (let bz = Math.floor(cz - rad); bz <= Math.floor(cz + rad); bz++) {
      if (T_SOLID[w.getBlock(bx, yy, bz)]) continue;
      for (let by = yy - 1; by >= yy - reach; by--) {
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
