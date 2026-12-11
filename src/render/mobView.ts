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

/** A boss's body language, now and one tick ago (and `segs` in psegs): drawing blends between the two, as it does for position. */
export interface BossView {
  phase: number; kind: string; wind: number; strike: number; pose: number; aim: number; rage: number; pitch: number; roll: number; spin: number;
  ax: number; ay: number; az: number; fxm: number; segs: Float32Array | null;
  ppose: number; pwind: number; pstrike: number; paim: number; ppitch: number; proll: number; pspin: number; psegs: Float32Array | null;
}
export class MobView {
  active = false; def!: MobDef; id = 0;
  x = 0; y = 0; z = 0; vy = 0; px = 0; py = 0; pz = 0;
  hw = 0.3; h = 1; onGround = false; yaw = 0; hp = 1; maxHp = 1; hurt = 0; anim = 0; atk = 0; moving = 0;
  age = 0; flee = 0; noclip = false; scale = 1; open = 0; sq = 0; tpn = 0;
  /** How far an idle Kaddam on mud has drawn itself down, 0 to 1 (plan D.3). */
  sunk = 0;
  boss: BossView | null = null;
  /** `open` one tick ago, and on a corpse how far a dying flyer may fall before it reaches the floor. */
  popen = 0; drop = 0;
  /** Eased world light (sky, block; ls < 0 = not sampled yet) and the drawn yaw now and one tick ago. */
  ls = -1; lb = 0; ry = 0; pry = 0;
}

export interface MobHost { world: World; particles: Particles; audio: GameAudio; player: { x: number; y: number; z: number; shake(a: number): void }; gfx: { dayAmt: number }; paused: boolean; time: number }

const mBase = new THREE.Matrix4(), mPart = new THREE.Matrix4(), mRot = new THREE.Matrix4(), mTmp = new THREE.Matrix4(), mBox = new THREE.Matrix4(), eul = new THREE.Euler(), eulB = new THREE.Euler(0, 0, 0, 'YXZ'), vS = new THREE.Vector3();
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
    slam: [-3.38, -3.38, 0.48, 0.28, 3.25, -0.58, 0.88, 0, -0.48, -0.35, 0.42, -0.38],
    charge: [1.25, 1.25, 0.55, 0.85, 0.25, -0.42, 0.22, 0.62, 0.52, 0.65, 0.28, -0.34],
    rain: [-3.22, -1.45, 0.62, 0.22, 2.15, -0.42, 0.44, 0, -0.52, -0.36, 0.38, -0.24],
    summon: [-1.25, -1.25, 1.25, 1.2, -0.55, -0.24, 0.3, 0, 0.26, 0.18, 0.22, -0.2],
  },
  b_maw: {
    burrow: [0.7, 0.7, 0.5, 0.6, 0.4, -0.28, 0.5, 0.45, 0.55, 0.6, 0.22, -0.3],
    volley: [-1.2, -1.2, 0.35, 0.4, 0.3, -0.36, 0.28, 0, -0.42, -0.35, 0.34, 0.22],
    summon: [-1.0, -1.0, 0.9, 0.8, -0.4, -0.45, 0.2, 0, -0.5, -0.35, 0.24, 0.3],
    charge: [0.85, 0.85, 0.35, 0.5, 0, -0.2, 0.1, 0.38, 0.25, 0.3, 0.32, -0.2],
  },
  b_warden: {
    volley: [-2.05, -0.65, 0.22, 0.85, -0.35, -0.14, 0.2, 0, 0.18, 0.1, 0.38, -0.1],
    ring: [-0.55, -0.55, 1.55, 0.25, 0, -0.22, 0.22, 0, -0.25, -0.12, 0.2, 0.24],
    spiral: [-1.65, -0.65, 1.35, 0.45, 0, -0.1, 0.08, 0, -0.15, -0.05, 0.42, 0.16],
    rain: [-3.1, -3.1, 0.55, 0.1, 1.5, -0.22, 0.24, 0, -0.45, -0.3, 0.18, 0.32],
    teleport: [-0.85, -0.85, -0.48, 1.85, 0, 0.08, 0, 0, 0.45, 0.25, 0.3, -0.18],
    summon: [-1.35, -1.35, 1.05, 0.95, -0.65, -0.16, 0.16, 0, -0.28, -0.15, 0.22, 0.28],
  },
  b_sporemother: {
    rain: [-2.85, -2.85, 0.75, 0.25, 1.55, -0.26, 0.34, 0, -0.35, -0.22, 0.24, -0.32],
    ring: [-0.2, -0.2, 1.65, 0.15, 0, -0.22, 0.25, 0, -0.2, -0.1, 0.32, -0.28],
    spiral: [-1.35, -0.85, 1.35, 0.55, 0, -0.12, 0.08, 0, -0.12, 0, 0.42, -0.14],
    summon: [-1.05, -1.05, 0.95, 1.25, -0.7, -0.16, 0.2, 0, -0.24, -0.12, 0.2, -0.26],
    charge: [1.15, 1.15, 0.55, 0.35, 0, -0.24, 0.12, 0.46, 0.32, 0.4, 0.26, -0.22],
    slam: [-3.0, -3.0, 0.5, 0.35, 2.65, -0.35, 0.6, 0, -0.35, -0.25, 0.28, 0.36],
  },
  b_regent: {
    charge: [0.9, 0.9, 0.2, 0.4, 0, -0.18, 0.25, 0.45, 0.65, 0.95, 0.12, -0.22],
    volley: [-1.4, -1.4, 0.45, 0.4, -0.25, -0.22, 0.24, 0, -0.28, -0.42, 0.22, 0.22],
    rain: [-2.8, -2.8, 0.7, 0.2, 1.2, -0.3, 0.22, 0, -0.48, -0.58, 0.18, 0.34],
    ring: [-0.4, -0.4, 1.55, 0.2, 0, -0.34, 0.32, 0, -0.35, -0.25, 0.28, 0.24],
    spiral: [-1.1, -1.1, 1.25, 0.3, 0, -0.12, 0.1, 0, -0.15, 0.25, 0.36, 0.16],
  },
  b_luminarch: {
    beam: [-1.65, -1.65, -0.35, 0.05, 0, -0.16, 0.14, 0, 0.18, 0.14, 0.1, 0.28],
    volley: [-1.6, -0.5, 0.25, 0.4, -0.35, -0.14, 0.22, 0, -0.1, 0, 0.36, 0.14],
    spiral: [-1.1, -1.1, 1.45, 0.2, 0, -0.1, 0.08, 0, -0.18, 0, 0.4, 0.18],
    ring: [-0.25, -0.25, 1.65, 0.1, 0, -0.16, 0.18, 0, -0.25, 0, 0.18, 0.26],
    rain: [-3.1, -3.1, 0.55, 0.05, 1.2, -0.25, 0.25, 0, -0.45, -0.3, 0.16, 0.34],
    teleport: [-0.65, -0.65, -0.45, 1.85, 0, 0, 0, 0, 0.35, 0.25, 0.28, -0.18],
    summon: [-1.0, -1.0, 1.1, 0.8, -0.55, -0.16, 0.18, 0, -0.28, -0.15, 0.22, 0.28],
  },
  b_hart: {
    charge: [0.85, 0.85, 0.3, 0.4, 0, -0.22, 0.18, 0.38, 0.58, 1.24, 0.2, -0.24],
    slam: [-2.8, -2.8, 0.35, 0.3, 2.3, -0.42, 0.55, 0, -0.62, -0.78, 0.26, 0.2],
    volley: [-1.4, -0.6, 0.2, 0.5, -0.2, -0.18, 0.22, 0, -0.25, -0.38, 0.32, -0.1],
    ring: [-0.35, -0.35, 1.35, 0.25, 0, -0.2, 0.18, 0, -0.48, -0.62, 0.24, 0.18],
    rain: [-2.9, -2.9, 0.45, 0.2, 1.3, -0.28, 0.2, 0, -0.62, -0.74, 0.18, 0.24],
    spiral: [-1.0, -1.0, 1.15, 0.3, 0, -0.12, 0.08, 0, -0.18, -0.22, 0.3, 0.12],
    teleport: [-0.5, -0.5, -0.25, 1.6, 0, 0.18, 0, 0, 0.38, 0.45, 0.26, -0.16],
    summon: [-0.95, -0.95, 0.85, 0.9, -0.4, -0.24, 0.16, 0, -0.58, -0.66, 0.2, 0.18],
  },
  b_sovereign: {
    slam: [-3.2, -3.2, 0.35, 0.2, 2.85, -0.38, 0.62, 0, -0.35, -0.25, 0.44, 0.44],
    volley: [-1.85, -0.55, 0.28, 0.55, -0.35, -0.15, 0.22, 0, -0.08, 0, 0.42, 0.14],
    ring: [-0.2, -0.2, 1.65, 0.15, 0, -0.16, 0.18, 0, -0.22, -0.1, 0.24, 0.3],
    spiral: [-1.45, -0.75, 1.35, 0.35, 0, -0.1, 0.08, 0, -0.14, 0, 0.42, 0.2],
    beam: [-1.65, -1.65, -0.32, 0.08, 0, -0.14, 0.16, 0, 0.12, 0.1, 0.12, 0.36],
    rain: [-3.15, -3.15, 0.6, 0.1, 1.5, -0.24, 0.26, 0, -0.42, -0.28, 0.22, 0.42],
    charge: [1.15, 1.15, 0.45, 0.35, 0, -0.25, 0.15, 0.45, 0.35, 0.55, 0.3, -0.24],
    teleport: [-0.75, -0.75, -0.5, 1.85, 0, 0.06, 0, 0, 0.35, 0.2, 0.32, -0.2],
    summon: [-1.25, -1.25, 1.15, 0.95, -0.65, -0.18, 0.2, 0, -0.28, -0.15, 0.24, 0.38],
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
/** Non-linear anticipation curve: brief pullback tension (easeInBack) accelerating into full windup coil. */
function windCurve(w: number): number {
  if (w <= 0) return 0;
  if (w >= 1) return 1;
  return easeInBack(w, 0.85) * 0.45 + w * w * (3 - 2 * w) * 0.55;
}
/** Explosive snap -> overshoot (~1.20) -> weighted impact hold -> damped settle for boss strike decay (s: 1 -> 0). */
function strikeCurve(s: number): number {
  if (s <= 0) return 0;
  if (s >= 1) return 1.12;
  if (s > 0.56) {
    const u = (s - 0.56) / 0.44;
    return 0.96 + 0.16 * u + Math.sin(u * Math.PI) * 0.16;
  }
  return (1 - easeOutBack(1 - s / 0.56, 1.15)) * 0.96;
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
let cAmp = 0, cMv = 0, cAtk = 0, cPose = 0, cLook = 0, cWind = 0, cStrike = 0, cStrikeP = 0, cRage = 0, cAim = 0, cJaw = 0, cOpen = 0, cSpin = 0, cGal = 0, cFlinch = 0, cFlinchX = 0, cFlinchZ = 0, cTurn = 0, cFq = 16, cFa = 0.75, cBob = 0, cSky = 1, cBlk = 0, cFlash = 0, cEmul = 1, cGlow = 0, cPhz = 0;
let cKey = '', cKind = '', cRaptor = false, cSeraphic = false, cFocus = 0, cRear = 0, cRearStrike = 0, cTwist = 0, cCrouch = 0, cWingSpread = 0;
let cP: readonly number[] = POSE0;
/** World matrix of every box's joint in the model being drawn, so `par` children can ride on it. */
const joints: THREE.Matrix4[] = [];
for (let i = 0; i < MAX_PARTS + 1; i++) joints.push(new THREE.Matrix4());
/** Dying creatures stay visible for a moment in a small pool of frozen copies. */
const CORPSES = 12;

export class MobRender {
  private corpses: MobView[] = []; private corpseT = new Float32Array(CORPSES); private corpseDur = new Float32Array(CORPSES); private corpseTime = new Float32Array(CORPSES);
  /** Pixelated contact shadows under creatures, drawn after the terrain. */
  readonly shadows = new ShadowBatch();

  constructor(private g: MobHost) { for (let i = 0; i < CORPSES; i++) this.corpses.push(new MobView()); }

  clearCorpses(): void { this.corpseT.fill(0); this.corpseDur.fill(0); this.spinAcc.clear(); this.lastTime = 0; }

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
  /** Smoothly integrated per-boss visual angular acceleration for seals & orbital rings (purely visual). */
  private spinAcc = new Map<number, number>(); private lastTime = 0; private frameDt = 0;
  render(batch: BoxBatch, list: readonly MobView[], alpha: number, time: number, hiddenIds?: ReadonlySet<number>): void {
    this.frameDt = !this.g.paused && this.lastTime > 0 && time > this.lastTime ? Math.min(0.05, time - this.lastTime) : 0;
    this.lastTime = time;
    if (this.spinAcc.size > 16) this.spinAcc.clear();
    this.emitFx = !this.g.paused && (time - this.fxClock >= 0.055 || time < this.fxClock);
    if (this.emitFx) this.fxClock = time;
    this.shadows.begin();
    for (const m of list) if (m.active && (!hiddenIds || !hiddenIds.has(m.id))) this.draw(batch, m, alpha, time, -1);
    for (let i = 0; i < CORPSES; i++) if (this.corpseT[i] < this.corpseDur[i]) this.draw(batch, this.corpses[i], alpha, this.corpseTime[i], i);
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
    let bWind = 0, bStrike = 0, bPitch = 0, bRoll = 0;
    if (b) { bWind = b.pwind + (b.wind - b.pwind) * al; bStrike = b.pstrike + (b.strike - b.pstrike) * al; bPitch = b.ppitch + (b.pitch - b.ppitch) * al; bRoll = b.proll + (b.roll - b.proll) * al; }
    cOpen = m.popen + (m.open - m.popen) * al;
    const sky = m.ls < 0 ? 1 : m.ls, blk = m.ls < 0 ? 0 : m.lb;
    const hurtK = Math.min(1, Math.max(0, m.hurt / 0.22));
    // damped spring flinch on hit: sharp directional recoil followed by elastic recovery settle
    cFlinch = ci < 0 && hurtK > 0 ? Math.cos((1 - hurtK) * 4.4) * hurtK * Math.sqrt(hurtK) : 0;
    if (cFlinch !== 0) {
      const hdx = x - g.player.x, hdz = z - g.player.z;
      if (hdx * hdx + hdz * hdz > 0.0004) {
        const ha = Math.atan2(hdx, hdz) - yaw;
        cFlinchX = -Math.cos(ha) * cFlinch;
        cFlinchZ = Math.sin(ha) * cFlinch;
      } else { cFlinchX = cFlinch; cFlinchZ = 0; }
    } else { cFlinchX = 0; cFlinchZ = 0; }
    let dyaw = m.ry - m.pry; dyaw -= Math.round(dyaw / 6.2832) * 6.2832;
    cTurn = ci < 0 ? Math.max(-1, Math.min(1, dyaw * 6.5)) : 0;
    let flash = hurtK, s = m.scale, emul = 1, glowAdd = 0, fall = 0, topple = 0, shake = 0, u = 0;
    // spawn: creatures scale up from their feet in 0.2 s, bosses grow in over 1.4 s (while paused, e.g. the dev showcase, at full size)
    if (ci < 0 && !g.paused) {
      const age = m.age + alpha / 60;
      if (b) { const k = Math.min(1, age / 1.4); s *= Math.max(0.02, k * k * (3 - 2 * k)); } else s *= Math.min(1, 0.15 + age * 4.25);
    }
    if (ci >= 0) {
      const dur = this.corpseDur[ci], t = Math.min(dur, this.corpseT[ci] + (g.paused ? 0 : alpha / 60)), k = t / dur;
      if (b) {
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
    const amp = Math.min(1, m.moving / 2.5) * 0.7;
    cAtk = atkCurve(m.atk);
    // stretch and squash: non-linear wind-up anticipation crouch -> explosive strike overshoot -> weighted settle
    let q = 1 - Math.abs(cFlinch) * (b ? 0.05 : 0.12), lift = 0, mPitch = 0, mRoll = 0;
    cGal = 0; cKey = d.key; cKind = b ? b.kind : '';
    cSeraphic = !!(b && (d.key === 'b_seraph' || d.key === 'b_arbiter'));
    cRaptor = !!(b && spec && !cSeraphic && (spec.move === 'fly' || d.key === 'b_regent' || d.key === 'b_harrier'));
    cRear = 0; cRearStrike = 0; cTwist = 0; cCrouch = 0; cWingSpread = 0;
    const windC = b ? windCurve(bWind) : 0;
    const strikeC = b ? strikeCurve(bStrike) : 0;
    const strikeP = strikeC > 0 ? strikeC : 0;
    const hasBody = d.key === 'b_colossus' || d.key === 'b_seraph' || d.key === 'b_abyssal';
    if (b && spec) {
      cP = BOSS_POSE[d.key]?.[b.kind] ?? POSE[b.kind] ?? POSE0;
      const slashSide = (d.key === 'b_abyssal' && b.kind === 'voidRifts') || (d.key === 'b_seraph' && b.kind === 'lanceWall')
        ? ((b.ax * Math.cos(yaw) - b.az * Math.sin(yaw)) >= 0 ? 1 : -1)
        : 1;
      cTwist = (cP[10] ?? 0) * slashSide;
      cCrouch = cP[11] ?? 0;
      // wide majestic wing-spread choreography for 6-winged seraphs & sky raptors during signature casts
      if (cSeraphic) {
        if (b.kind === 'crossGrid' || b.kind === 'beam' || b.kind === 'judgementPillars' || b.kind === 'ring') cWingSpread = windC * 0.92 + strikeP * 0.48;
        else if (b.kind === 'lanceWall' || b.kind === 'solarOrbital' || b.kind === 'rain' || b.kind === 'summon' || b.kind === 'slam') cWingSpread = windC * 0.72 + strikeP * 0.42;
        else if (b.kind === 'teleport') cWingSpread = -windC * 0.85 + strikeP * 0.55;
      } else if (cRaptor) {
        if (b.kind === 'vortex' || b.kind === 'ring' || b.kind === 'rain') cWingSpread = windC * 0.85 + strikeP * 0.35;
        else if (b.kind === 'volley') cWingSpread = windC * 0.62 + strikeP * 0.28;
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
        q *= 1 - windC * 0.08 - imp * 0.18 + reb * 0.28;
      } else {
        q *= 1 + windC * 0.055 - strikeP * 0.115 + (spec.move === 'hover' ? Math.min(0.12, Math.abs(m.vy) * 0.005) : 0);
      }
      // living idle breathing & hover undulation
      if (ci < 0) {
        const breath = Math.sin(time * (2.0 + b.rage * 1.5) + m.id);
        q *= 1 + breath * (0.016 + b.rage * 0.01);
        if (spec.move === 'hover') {
          lift += b.rage * 0.16 + Math.sin(time * (cSeraphic ? 1.65 + b.rage * 1.1 : 1.9 + b.rage * 1.6) + m.id) * (cSeraphic ? 0.12 + b.rage * 0.06 : 0.06 + b.rage * 0.05);
          mRoll += -cTurn * (cSeraphic ? 0.18 : 0.24) + Math.sin(time * 1.15 + m.id) * 0.032;
        }
      }
      // majestic raptor body heave synchronized with power downstroke (damped during falcon dive)
      if (cRaptor && ci < 0) {
        const rFreq = d.key === 'b_harrier' && b.kind === 'vortex' ? 7.2 : 5.2;
        const rp = time * rFreq + m.id - 0.45;
        lift += (Math.sin(rp) - 0.2 * Math.sin(2 * rp)) * (0.24 + b.rage * 0.07) * (1 - 0.82 * cOpen);
        mRoll += -cTurn * (d.key === 'b_harrier' ? 0.42 : 0.3);
        if (d.key === 'b_harrier' && b.kind === 'vortex') {
          mRoll += (0.44 * windC + Math.sin(time * 4.8 + m.id) * 0.12) * (1 - cOpen * 0.5);
          mPitch += 0.18 * windC - 0.12 * strikeC;
        } else if (d.key === 'b_harrier' && b.kind === 'volley') {
          mPitch += 0.24 * windC - 0.22 * strikeC;
        }
      }
      if (spec.gallop) {
        cGal = Math.max(0, Math.min(1, (m.moving - 7.5) / 5));
        lift += cGal * Math.abs(Math.sin(m.anim * 0.6 + 1.1)) * 0.34;
        mPitch += Math.cos(m.anim * 0.6 + 0.8) * 0.13 * cGal;
      }
      // Kuranga rearing stag pitch during windup of slam/ring/rain/summon, crashing down on strike
      if (d.key === 'b_hart' && (b.kind === 'slam' || b.kind === 'ring' || b.kind === 'rain' || b.kind === 'summon')) {
        cRear = windC; cRearStrike = strikeC;
        const rearAng = cRear * 0.6 - cRearStrike * 0.18;
        mPitch += rearAng;
        if (rearAng > 0) lift += 1.08 * Math.sin(rearAng);
        q *= 1 - strikeP * strikeP * 0.11;
      }
      // Kālarātri predatory rearing pitch on slam/voidRifts & hunching singularity crouch on gravityWell
      if (d.key === 'b_abyssal') {
        if (b.kind === 'slam' || b.kind === 'voidRifts') mPitch += windC * 0.24 - strikeC * 0.22;
        else if (b.kind === 'gravityWell') mPitch += -windC * 0.22 + strikeC * 0.26;
      }
      // Bosses without a separate `body` torso joint get whole-body kinetic coil/whip twist & attack lean
      if (!hasBody && ci < 0) {
        const lockYaw = (spec.move === 'burrow' && b.kind === 'burrow') || (cRaptor && b.kind === 'charge' && cOpen > 0.35);
        if (!lockYaw && cTwist !== 0) yaw += (-cTwist * windC + cTwist * 1.25 * strikeC) * 0.72;
        if (!(d.key === 'b_hart' && cRear > 0) && !(spec.move === 'burrow' && b.kind === 'burrow')) {
          mPitch += -(cP[5] * windC + cP[6] * strikeC + cP[7] * cOpen) * 0.54;
        }
      }
    } else if (ci < 0) {
      cP = POSE0;
      // living idle breathing micro-pulse for all wildlife & realm creatures
      q *= 1 + Math.sin(time * (2.3 + Math.min(2.2, m.moving * 0.4)) + m.id) * 0.018;
      // melee anticipation crouch -> explosive forward lunge for regular hostile creatures
      if (cAtk !== 0) {
        if (cAtk < 0) { q *= 1 + cAtk * 0.22; mPitch += -cAtk * 0.24; }
        else { q *= 1 + Math.min(0.1, cAtk * 0.065); mPitch += -cAtk * 0.18; }
      }
      if (d.ai === 'flyer') {
        mPitch += Math.max(-0.46, Math.min(0.46, m.vy * 0.09 - Math.min(0.2, m.moving * 0.04)));
        mRoll = Math.max(-0.58, Math.min(0.58, -dyaw * 4.4 + Math.sin(time * 2.4 + m.id) * 0.07));
        lift += Math.sin(time * 3.4 + m.id) * 0.065;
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
    if (cFlinchZ !== 0) yaw += cFlinchZ * (b ? 0.06 : 0.16);
    const totPitch = (b ? bPitch + mPitch : mPitch) + cFlinchX * (b ? 0.11 : 0.26);
    const totRoll = (b ? bRoll + mRoll : mRoll) - cFlinchZ * (b ? 0.09 : 0.22);
    if (!topple && (totPitch || totRoll)) {
      // nose up or down and bank; airborne/aquatic bodies pivot about their centre, grounded bodies about their feet
      const c = m.noclip || d.ai === 'flyer' || d.ai === 'fish' ? m.h * 0.5 * s : 0;
      eulB.set(-totPitch, yaw, totRoll); mBase.makeRotationFromEuler(eulB);
      const e = mBase.elements;
      mBase.setPosition(x + shake - c * e[4], y - fall + lift * s + c - c * e[5], z - c * e[6]);
    } else {
      mBase.makeRotationY(yaw);
      if (topple) {
        // fall onto the left flank, pivoting on its lower edge rather than the centre of the feet
        const a = m.hw; mRot.makeRotationZ(topple); mRot.setPosition(a * (Math.cos(topple) - 1), a * Math.sin(topple), 0); mBase.multiply(mRot);
      }
      mBase.setPosition(x + shake, y - fall + lift * s, z);
    }
    if (s !== 1 || q !== 1) { const w = s / Math.sqrt(Math.max(0.25, q)); mBase.scale(vS.set(w, s * q, w)); }
    this.shatter = u; this.scx = x; this.scy = y + m.h * 0.5 * s; this.scz = z;
    cAmp = amp; cMv = Math.min(0.35, m.moving * 0.05);
    cSky = sky; cBlk = blk; cFlash = flash; cGlow = glowAdd;
    cFq = cSeraphic
      ? 3.2 + (b ? b.rage * 1.05 + bWind * 1.35 : 0)
      : cRaptor
        ? (d.key === 'b_harrier' && b && b.kind === 'vortex' ? 7.2 : 5.2 + (b ? b.rage * 0.65 + bWind * 1.1 : 0))
        : 16 / (1 + m.hw);
    cFa = cSeraphic
      ? 0.42 + (b ? b.rage * 0.1 + bWind * 0.15 : 0)
      : cRaptor
        ? 0.8 + (b ? b.rage * 0.12 + bWind * 0.2 : 0)
        : 0.75 / (1 + m.hw * 0.4);
    if (b) {
      const rawPose = b.ppose + (b.pose - b.ppose) * al;
      cPose = rawPose * rawPose * (3 - 2 * rawPose);
      cWind = windC; cStrike = strikeC; cStrikeP = strikeP; cRage = b.rage; cAim = b.paim + (b.aim - b.paim) * al; cPhz = Math.max(0, b.phase);
      // integrate smooth visual angular acceleration for seals & orbital rings during windup/strike/rage
      let acc = this.spinAcc.get(m.id) ?? 0;
      if (ci < 0 && this.frameDt > 0) {
        const boost = d.key === 'b_warden' || d.key === 'b_abyssal' || d.key === 'b_arbiter'
          ? (bWind * 5.2 + bStrike * 8.6 + b.rage * 2.4)
          : (bWind * 3.6 + bStrike * 6.0 + b.rage * 1.5);
        acc += this.frameDt * boost;
        this.spinAcc.set(m.id, acc);
      }
      cSpin = b.pspin + (b.spin - b.pspin) * al + acc;
      cFocus = d.key === 'b_luminarch' || d.key === 'b_seraph' || (d.key === 'b_abyssal' && b.kind === 'gravityWell') || (d.key === 'b_arbiter' && (b.kind === 'beam' || b.kind === 'solarOrbital'))
        ? Math.min(1, Math.max(cAim * 0.92, bWind * 0.98)) * (1 - bStrike * 0.68)
        : cAim;
      cJaw = Math.max(cOpen, windC * 0.75, strikeP); cBob = 0;
      // the whole body flares as an attack gathers, surges brightly right before release, and pulses hotter in later phases
      const surgeEm = windSurge > 0 ? (windSurge / 0.22) * (windSurge / 0.22) * 1.45 : 0;
      emul *= 1 + bWind * 1.2 + surgeEm + bStrike * (d.key === 'b_sovereign' || d.key === 'b_arbiter' ? 0.95 : 0.55) + cRear * 0.35 + b.rage * (0.42 + 0.1 * Math.sin(time * 5 + m.id));
      // throttled boss aura, charge trails & telegraph particles (capped at ~18 Hz)
      if (this.emitFx && ci < 0) {
        const fx = BOSS_FX[d.key];
        if (fx) {
          const cy = y + (spec?.cast ?? m.h * 0.55) * s, rad = Math.max(1.3, m.hw * 1.55 * s);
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
            const walk = spec?.move === 'walk', dLat = (Math.random() - 0.5) * wSpread * 1.4;
            const dsp = 2.4 + Math.random() * 2.0;
            g.particles.spawn(x - dx * m.hw * 0.55 * s + rx * dLat, y + (walk ? 0.18 : m.h * 0.22 * s) + Math.random() * 0.35, z - dz * m.hw * 0.55 * s + rz * dLat, -dx * dsp + (Math.random() - 0.5) * 1.2, (walk ? 1.5 : -dy * 1.5) + Math.random() * 1.1, -dz * dsp + (Math.random() - 0.5) * 1.2, 0.42, 0.14, Math.random() < 0.55 ? fx[0] : 0xfff4d6, 0.85, walk ? 5.5 : fx[2] * 0.35);
          }
          if (bWind > 0.35) {
            const cnt = bWind > 0.72 ? 2 : 1, baseAng = time * 7.2 + m.id;
            for (let i = 0; i < cnt; i++) {
              const ang = baseAng + i * 3.1416 + (Math.random() - 0.5) * 0.55, r = rad * (1.05 + (1 - bWind) * 0.65 + Math.random() * 0.3);
              const dy = (Math.random() - 0.5) * m.h * 0.65 * s;
              const ox = Math.cos(ang) * r, oz = Math.sin(ang) * r;
              const px = x + ox, py = cy + dy, pz = z + oz;
              const pull = 1.9 + bWind * 0.9, swirl = 1.65;
              g.particles.spawn(px, py, pz, -ox * pull - oz * swirl, (cy - py) * 1.5 + fx[3] * 0.35, -oz * pull + ox * swirl, 0.42, 0.14 + bWind * 0.07, i ? fx[1] : fx[0], 1, fx[2] * 0.2);
            }
          } else if (bStrike > 0.72) {
            const baseAng = time * 12 + m.id, sp = 5.4 + bStrike * 3.0, ringR = Math.max(0.65, m.hw * 0.65 * s);
            for (let i = 0; i < 4; i++) {
              const ang = baseAng + i * 1.5708, ca = Math.cos(ang), sa = Math.sin(ang);
              g.particles.spawn(x + ca * ringR, cy, z + sa * ringR, ca * sp, (i % 2 ? 0.55 : -0.15) + fx[3] * 0.55, sa * sp, 0.44, 0.19 + bStrike * 0.06, i % 2 ? fx[1] : fx[0], 1, fx[2] * 0.35);
            }
          } else if (!charging && b.rage > 0.35 && Math.random() < 0.38) {
            const ang = Math.random() * 6.2832, r = rad * (0.45 + Math.random() * 0.65);
            g.particles.spawn(x + Math.cos(ang) * r, y + Math.random() * m.h * 0.8 * s, z + Math.sin(ang) * r, -Math.sin(ang) * 0.7, fx[3] * 1.05, Math.cos(ang) * 0.7, 0.72, 0.13, Math.random() < 0.55 ? fx[0] : fx[1], 0.9, fx[2] * 0.28);
          }
        }
      }
    } else {
      cPose = 0; cWind = 0; cStrike = 0; cStrikeP = 0; cRage = 0; cAim = 0; cFocus = 0; cSpin = time * 2.2; cPhz = 0; cP = POSE0; cJaw = cOpen;
      // walkers dip a little with every step
      cBob = d.ai === 'minion' || d.ai === 'flyer' || d.ai === 'fish' || d.ai === 'hopper' ? 0 : -Math.abs(Math.sin(m.anim)) * amp * 0.07 * Math.min(1, m.h);
    }
    cEmul = emul;
    // grazing animals and townsfolk glance at a nearby player; hostiles subtly track within 10 blocks
    cLook = 0;
    if (ci < 0 && m.flee <= 0) {
      if (d.ai === 'npc' || d.ai === 'passive') {
        const dx = g.player.x - x, dz = g.player.z - z, dist = Math.hypot(dx, dz);
        if (dist < 7) { let a = Math.atan2(dx, dz) - yaw; a -= Math.round(a / 6.2832) * 6.2832; cLook = Math.max(-0.8, Math.min(0.8, a)) * Math.min(1, (7 - dist) / 3); }
      } else if (d.hostile) {
        const dx = g.player.x - x, dz = g.player.z - z, dist = Math.hypot(dx, dz);
        if (dist < 10) {
          let a = Math.atan2(dx, dz) - yaw; a -= Math.round(a / 6.2832) * 6.2832;
          const wt = b ? 0.55 * (1 - cPose * 0.6) : 0.75;
          cLook = Math.max(-0.65, Math.min(0.65, a)) * Math.min(1, (10 - dist) / 3) * wt;
        }
      }
    }
    this.boxes(batch, m, parts, time, 0, 0);
    const sg = b ? b.segs : null, pg = b ? b.psegs : null, sp = spec ? spec.seg : undefined;
    if (sg && pg && sp) {
      // body segments: each is the `seg` box list, tapering, turned toward the link ahead of it, with serpentine slither undulation
      const n = sg.length / 3, cyo = m.h * 0.5, ss = s < 1 ? s : 1;
      const slBase = 1 + cRage * 0.65 + bWind * 0.55 + bStrike * 0.4;
      let lx = x, ly = y, lz = z;
      for (let i = 0; i < n; i++) {
        const o = i * 3, k = segK(i, n) * ss;
        if (sg[o] === 0 && sg[o + 1] === 0 && sg[o + 2] === 0) continue;
        const gx = pg[o] + (sg[o] - pg[o]) * al, gy = pg[o + 1] + (sg[o + 1] - pg[o + 1]) * al, gz = pg[o + 2] + (sg[o + 2] - pg[o + 2]) * al;
        const ex = lx - gx, ey = ly - gy, ez = lz - gz;
        const segYaw = Math.atan2(ex, ez), wph = time * 5.0 - i * 0.45 + m.id;
        const slAmp = slBase * Math.min(1, 0.32 + i * 0.15);
        const sRoll = Math.sin(wph) * 0.24 * slAmp, sYaw = Math.cos(wph) * 0.15 * slAmp, lat = Math.sin(wph) * 0.22 * slAmp * k;
        eulB.set(-Math.atan2(ey, Math.hypot(ex, ez)), segYaw + sYaw, sRoll); mBase.makeRotationFromEuler(eulB);
        mBase.setPosition(gx + Math.cos(segYaw) * lat + shake, gy + cyo * ss - fall, gz - Math.sin(segYaw) * lat); mBase.scale(vS.set(k, k, k));
        this.boxes(batch, m, sp, time, i * 0.7, parts.length + i * sp.length);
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
  private boxes(batch: BoxBatch, m: MobView, parts: Part[], time: number, apAdd: number, i0: number): void {
    const rig = rigOf(parts), b = m.boss, id = m.id, amp = cAmp, P = cP, open = cOpen;
    // non-linear boss pose drive: coils through curved wind-up, snaps with overshoot on strike, locks on charge
    const poseK = cPose * (0.34 + 0.66 * Math.min(1.06, Math.max(cWind, cStrikeP, open)));
    // grounded knee-flex coil during anticipation windup, melee pullback, or hit stagger
    const crouchFlex = Math.min(1, (cCrouch < 0 ? cWind * -cCrouch * 1.4 : 0) + Math.max(0, -cAtk) * 1.1 + Math.max(0, cFlinch) * 0.35);
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i], ap = (part.ap ?? 0) + apAdd, ph = time + id + ap, pp = part.p, par = rig ? rig[i] : -1;
      let rx = 0, ry = 0, rz = 0, ox = 0, oy = par < 0 ? cBob : 0, oz = 0, sy = 1, ps = 1, pe = 1, os = 1, js = 1, jsy = 1;
      switch (part.a) {
        // legs trot in diagonal pairs; with `gallop` the fore pair and the hind pair each strike together; Kuranga rears & paws on casts
        case 'legA':
          rx = Math.sin(m.anim + ap) * amp - crouchFlex * 0.22;
          if (cGal) rx += (Math.sin(m.anim * 0.6 + (pp[2] > 0 ? 0.3 : 2.5) + ap) * 0.98 - rx) * cGal;
          if (cRear || cRearStrike) rx += pp[2] > 0 ? -cRear * (0.95 + Math.sin(time * 9 + id) * 0.36) + cRearStrike * 0.46 : cRear * 0.52;
          oy = 0; break;
        case 'legB':
          rx = -Math.sin(m.anim + ap) * amp - crouchFlex * 0.22;
          if (cGal) rx += (Math.sin(m.anim * 0.6 + (pp[2] > 0 ? 0 : 2.2) + ap) * 0.98 - rx) * cGal;
          if (cRear || cRearStrike) rx += pp[2] > 0 ? -cRear * (0.95 + Math.sin(time * 9 + id + 2.6) * 0.36) + cRearStrike * 0.46 : cRear * 0.52;
          oy = 0; break;
        // the knee folds while its leg swings forward or coils into anticipation crouch
        case 'shinA': {
          const fore = par >= 0 && parts[par].p[2] > 0;
          rx = Math.max(0, -Math.cos(m.anim + ap)) * amp * 1.3 + crouchFlex * 0.44;
          if (cGal) rx += (Math.max(0, -Math.cos(m.anim * 0.6 + (fore ? 0.3 : 2.5) + ap)) * 1.25 - rx) * cGal;
          if (cRear) rx += fore ? cRear * (0.92 + Math.max(0, Math.cos(time * 9 + id)) * 0.45) : cRear * 0.24;
          break;
        }
        case 'shinB': {
          const fore = par >= 0 && parts[par].p[2] > 0;
          rx = Math.max(0, Math.cos(m.anim + ap)) * amp * 1.3 + crouchFlex * 0.44;
          if (cGal) rx += (Math.max(0, -Math.cos(m.anim * 0.6 + (fore ? 0 : 2.2) + ap)) * 1.25 - rx) * cGal;
          if (cRear) rx += fore ? cRear * (0.92 + Math.max(0, Math.cos(time * 9 + id + 2.6)) * 0.45) : cRear * 0.24;
          break;
        }
        // floating bosses drift organically; grounded mobs swing & coil with curved anticipation -> explosive strike overshoot
        case 'armA':
          rx = (m.noclip ? Math.sin(ph * 1.35) * 0.09 + cMv : -Math.sin(m.anim + ap) * amp * 0.8 + Math.sin(ph * 1.45) * 0.05) - cAtk * 1.75 + P[0] * poseK + P[4] * cStrike * cPose - cFlinchX * 0.22;
          ry = cTwist * (-0.34 * cWind + 0.48 * cStrike) + cFlinchZ * 0.18;
          rz = -P[2] * poseK + (cKey === 'b_colossus' || cKey === 'b_abyssal' || cKey === 'b_arbiter' ? cStrike * 0.32 : 0) - Math.max(0, cFlinch) * 0.24; break;
        case 'armB':
          rx = (m.noclip ? -Math.sin(ph * 1.35) * 0.09 + cMv : Math.sin(m.anim + ap) * amp * 0.8 - Math.sin(ph * 1.45) * 0.05) + P[1] * poseK + P[4] * cStrike * cPose - cFlinchX * 0.22;
          ry = cTwist * (-0.34 * cWind + 0.48 * cStrike) + cFlinchZ * 0.18;
          rz = P[2] * poseK - (cKey === 'b_colossus' || cKey === 'b_abyssal' || cKey === 'b_arbiter' ? cStrike * 0.32 : 0) + Math.max(0, cFlinch) * 0.24; break;
        case 'foreA': case 'foreB':
          rx = -(0.18 + P[3] * poseK * (1 - (cKey === 'b_colossus' || cKey === 'b_abyssal' || cKey === 'b_arbiter' ? 0.88 : 0.72) * cStrikeP) + cAtk * 0.56); break;
        case 'body': {
          const bFreq = 1.7 + cRage * 1.3;
          rx = P[5] * cWind + P[6] * cStrike + P[7] * open + Math.sin(time * bFreq + id) * (0.028 + cRage * 0.018) + cAtk * 0.22 - cFlinchX * (b ? 0.14 : 0.24);
          rz = Math.sin(m.anim) * amp * (cKey === 'b_colossus' ? 0.12 : 0.065) + Math.cos(time * (bFreq * 0.55) + id) * 0.02 + cFlinchZ * (b ? 0.08 : 0.14);
          ry = Math.sin(m.anim) * amp * (cKey === 'b_colossus' ? 0.15 : 0.06) + cTwist * (-cWind + 1.25 * cStrike) + cAtk * 0.44 + cFlinchZ * (b ? 0.14 : 0.24);
          if (cKey === 'b_colossus') {
            oy += cWind * 0.14 - cStrikeP * cStrikeP * 0.34;
          } else if (b) {
            oy += Math.sin(time * bFreq + id) * 0.025 + cCrouch * (cWind * 0.16 - cStrike * 0.18);
          } else {
            oy += Math.min(0, cAtk) * 0.1;
          }
          break;
        }
        case 'head':
          rx = Math.sin(time * (1.45 + cRage * 0.9) + id + ap) * 0.065 - cAtk * 0.34 + P[8] * poseK - cStrike * 0.22 - cFlinchX * (b ? 0.24 : 0.34) - (cGal ? Math.sin(m.anim * 0.6 + 0.5) * 0.12 * cGal : 0);
          ry = cLook + cTurn * 0.22 + cTwist * (-0.2 * cWind + 0.28 * cStrike);
          rz = cFlinchZ * (b ? 0.16 : 0.26) - cTurn * 0.08; break;
        case 'neck':
          rx = Math.sin(time * (1.25 + cRage * 0.8) + id + ap) * 0.05 + P[9] * poseK - cFlinchX * 0.16 + (cGal ? Math.sin(m.anim * 0.6 + 0.5) * 0.22 * cGal : 0) + (cKey === 'b_regent' || cKey === 'b_harrier' ? open * 0.34 : 0);
          ry = cLook * 0.52 + cTurn * 0.18;
          rz = cFlinchZ * 0.12; break;
        case 'neck2':
          rx = Math.sin(time * (1.4 + cRage * 0.8) + id + ap - 0.6) * 0.065 + P[9] * 0.68 * poseK - cWind * 0.32 + cStrike * 0.48 + open * 0.26 - cAtk * 0.26 - cFlinchX * 0.2 + (cGal ? Math.sin(m.anim * 0.6 + 0.1) * 0.16 * cGal : 0);
          ry = cLook * 0.48 + cTurn * 0.22;
          rz = cFlinchZ * 0.14; break;
        case 'breath': {
          const mv = Math.min(1, m.moving * 0.25), bf = 2.2 + cRage * 2.4 + mv * 1.4, ba = 1 + cRage * 0.8 + mv * 0.45;
          const bw = Math.sin(time * bf + id + ap), kk = part.k ?? 1;
          if (cKey === 'b_sporemother') {
            const sp = Math.sin(time * 2.2 + id) * (0.065 + cRage * 0.045) - cWind * 0.14 + cStrike * 0.22;
            oy += -sp * 0.36; rx = bw * 0.028 * ba - cFlinchX * 0.12;
            ps = 1 + sp; sy = 1 - sp * 0.85;
          } else {
            oy += bw * 0.028 * ba; rx = bw * 0.025 * ba - cFlinchX * 0.1;
            ps = 1 + bw * 0.026 * ba * kk; sy = 1 + bw * 0.02 * ba * kk;
          }
          break;
        }
        case 'tail': {
          const tf = 3.8 + Math.min(2.2, m.moving * 0.3) + cRage * 1.4;
          ry = Math.sin(time * tf + id + ap) * (0.45 + cMv * 0.35) - cTurn * 0.45 + cTwist * (-0.28 * cWind + 0.42 * cStrike);
          rx = Math.sin(time * (tf * 0.5) + id + ap) * 0.09 + cAtk * 0.18;
          if (cKey === 'b_regent' || cKey === 'b_harrier') {
            const har = cKey === 'b_harrier';
            rx = -(har ? 0.88 : 0.78) * open - (har ? 0.76 : 0.68) * cStrike + 0.36 * cWind;
            ps = 1 + open * 0.15 + cStrikeP * 0.2;
          }
          break;
        }
        case 'tail2': {
          const tf = 4 + Math.min(2.5, m.moving * 0.35) + cRage * 1.5;
          ry = Math.sin(time * tf + id + ap - 1.15) * (0.68 + cMv * 0.6 + cStrikeP * 0.38) - cTurn * 0.62 + cTwist * (-0.35 * cWind + 0.55 * cStrike);
          rx = Math.sin(time * (tf * 0.5) + id + ap - 0.7) * 0.18 - cWind * 0.14 + cStrike * 0.24 - (cKey === 'b_regent' || cKey === 'b_harrier' ? open * 0.62 + cStrike * 0.5 : 0);
          break;
        }
        case 'earA': {
          const idle = Math.max(0, 1 - m.moving * 0.5 - Math.max(0, cAtk) - cPose);
          const tw = Math.pow(Math.max(0, Math.sin(time * 2.1 + id * 1.7 + ap)), 12) * 0.32 * idle;
          const sw = Math.min(0.65, m.moving * 0.12 + Math.max(0, cAtk) * 0.45 + cWind * 0.35 + cStrike * 0.45 + open * 0.4 + Math.max(0, cFlinch) * 0.5);
          rx = -sw; rz = tw + sw * 0.35;
          break;
        }
        case 'earB': {
          const idle = Math.max(0, 1 - m.moving * 0.5 - Math.max(0, cAtk) - cPose);
          const tw = Math.pow(Math.max(0, Math.sin(time * 2.1 + id * 1.7 + ap + 1.3)), 12) * 0.32 * idle;
          const sw = Math.min(0.65, m.moving * 0.12 + Math.max(0, cAtk) * 0.45 + cWind * 0.35 + cStrike * 0.45 + open * 0.4 + Math.max(0, cFlinch) * 0.5);
          rx = -sw; rz = -(tw + sw * 0.35);
          break;
        }
        case 'footA': {
          const gpar = par >= 0 && rig ? rig[par] : -1, fz = gpar >= 0 ? parts[gpar].p[2] : par >= 0 ? parts[par].p[2] : pp[2];
          rx = -Math.max(0, -Math.cos(m.anim + ap)) * amp * 0.65 + Math.max(0, Math.sin(m.anim + ap - 0.5)) * amp * 0.35;
          if (cGal) {
            const gp = m.anim * 0.6 + (fz > 0 ? 0.3 : 2.5) + ap;
            rx += (-Math.max(0, -Math.cos(gp)) * 0.6 + Math.max(0, Math.sin(gp - 0.5)) * 0.35 - rx) * cGal;
          }
          if (cRear && fz > 0) rx += cRear * 0.45;
          break;
        }
        case 'footB': {
          const gpar = par >= 0 && rig ? rig[par] : -1, fz = gpar >= 0 ? parts[gpar].p[2] : par >= 0 ? parts[par].p[2] : pp[2];
          rx = -Math.max(0, Math.cos(m.anim + ap)) * amp * 0.65 + Math.max(0, -Math.sin(m.anim + ap - 0.5)) * amp * 0.35;
          if (cGal) {
            const gp = m.anim * 0.6 + (fz > 0 ? 0 : 2.2) + ap;
            rx += (-Math.max(0, -Math.cos(gp)) * 0.6 + Math.max(0, Math.sin(gp - 0.5)) * 0.35 - rx) * cGal;
          }
          if (cRear && fz > 0) rx += cRear * 0.45;
          break;
        }
        case 'crawlerA': {
          if (cKey === 'b_abyssal') {
            const sp = time * (2.6 + cRage * 1.3) + id + ap;
            const rear = (cKind === 'slam' || cKind === 'voidRifts') ? cWind * 0.55 - cStrike * 0.48 : 0;
            const hunk = cKind === 'gravityWell' ? -cWind * 0.32 + cStrike * 0.42 : 0;
            ry = Math.sin(sp) * (0.14 + cMv * 0.6) - open * 0.42 + cTwist * (-0.22 * cWind + 0.3 * cStrike);
            rz = Math.sin(sp * 0.85 + 0.6) * 0.12 - rear - hunk + open * 0.28 + cFlinch * 0.14;
          } else {
            const ca = m.anim * 1.45 + ap;
            ry = Math.sin(ca) * amp * 0.55;
            rz = -Math.max(0, Math.cos(ca)) * amp * 0.55 - Math.sin(ph * 2.0) * 0.045 - Math.max(0, cFlinch) * 0.18;
          }
          break;
        }
        case 'crawlerB': {
          if (cKey === 'b_abyssal') {
            const sp = time * (2.6 + cRage * 1.3) + id + ap;
            const rear = (cKind === 'slam' || cKind === 'voidRifts') ? cWind * 0.55 - cStrike * 0.48 : 0;
            const hunk = cKind === 'gravityWell' ? -cWind * 0.32 + cStrike * 0.42 : 0;
            ry = Math.sin(sp) * (0.14 + cMv * 0.6) + open * 0.42 + cTwist * (-0.22 * cWind + 0.3 * cStrike);
            rz = -Math.sin(sp * 0.85 + 0.6) * 0.12 + rear + hunk - open * 0.28 - cFlinch * 0.14;
          } else {
            const ca = m.anim * 1.45 + ap;
            ry = Math.sin(ca) * amp * 0.55;
            rz = Math.max(0, -Math.cos(ca)) * amp * 0.55 + Math.sin(ph * 2.0) * 0.045 + Math.max(0, cFlinch) * 0.18;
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
          const ta = 0.22 + cWind * 0.35 + cStrikeP * 0.55 + cRage * 0.25;
          if (cKey === 'b_sporemother') {
            const rl = Math.hypot(pp[0], pp[2]);
            const fl = Math.sin(time * 2.2 + id - 0.5) * 0.16 - cWind * 0.32 + cStrike * 0.92 + cRage * 0.2;
            rx = Math.sin(tp) * (ta * 0.85) + (rl > 0.05 ? -(pp[2] / rl) * fl : fl);
            rz = Math.cos(tp * 0.83 + 0.7) * (ta * 0.85) + (rl > 0.05 ? (pp[0] / rl) * fl : 0);
          } else {
            rx = Math.sin(tp) * ta + cStrike * 0.36 - cWind * 0.22;
            rz = Math.cos(tp * 0.83 + 0.7) * ta * 0.85 - cTurn * 0.25;
          }
          break;
        }
        case 'tendril2': {
          const tp = b ? cSpin * 2.1 + id + ap : time * 2.4 + id + ap;
          const ta = 0.22 + cWind * 0.35 + cStrikeP * 0.55 + cRage * 0.25;
          if (cKey === 'b_sporemother') {
            const pr = par >= 0 ? parts[par].p : pp, rl = Math.hypot(pr[0], pr[2]);
            const fl = Math.sin(time * 2.2 + id - 1.2) * 0.22 - cWind * 0.26 + cStrike * 0.76 + cRage * 0.18;
            rx = Math.sin(tp - 1.1) * (ta * 1.2) + (rl > 0.05 ? -(pr[2] / rl) * fl : fl);
            rz = Math.cos(tp * 0.83 - 0.4) * (ta * 1.1) + (rl > 0.05 ? (pr[0] / rl) * fl : 0);
          } else {
            rx = Math.sin(tp - 1.1) * (ta * 1.45) + cStrike * 0.5 - cWind * 0.25;
            rz = Math.cos(tp * 0.83 - 0.4) * (ta * 1.25) - cTurn * 0.35;
          }
          break;
        }
        case 'cape':
          rx = 0.14 + Math.min(1, m.moving / 3) * 0.58 + Math.sin(time * 2.6 + id + ap) * 0.06 + Math.max(0, cAtk) * 0.22;
          rz = -cTurn * 0.38 + Math.sin(time * 1.8 + id + ap) * 0.05; break;
        // wings: 6-winged seraphic gods unfurl in grand cathedral waves, sky raptors drive asymmetric power strokes & stoop dives, wild flyers beat organically
        case 'wingA': {
          const p = time * cFq + id + ap, fl = Math.max(0, cFlinch) * 0.24;
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = w * cFa * (1 - 0.65 * open) - 0.34 * cWingSpread + 0.26 * cStrike * (1 - open) - 0.28 * open - fl;
            ry = -0.1 * Math.cos(p) * (1 - open) - 0.42 * cWingSpread - 0.72 * open + cTurn * 0.14;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            const tuck = cKey === 'b_harrier' ? 0.96 : 0.82;
            rz = w * cFa * (1 - 0.88 * open) + (cRaptor ? -0.1 * (1 - open) - 0.24 * cWingSpread + 0.32 * cStrike * (1 - open) - 0.38 * open : -0.5 * open) - cTurn * 0.14 - fl;
            ry = (cRaptor ? -0.12 * Math.cos(p) * (1 - open) - 0.28 * cWingSpread - tuck * open : -0.55 * open);
          }
          break;
        }
        case 'wingB': {
          const p = time * cFq + id + ap, fl = Math.max(0, cFlinch) * 0.24;
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = -(w * cFa * (1 - 0.65 * open) - 0.34 * cWingSpread + 0.26 * cStrike * (1 - open) - 0.28 * open - fl);
            ry = -(-0.1 * Math.cos(p) * (1 - open) - 0.42 * cWingSpread - 0.72 * open) + cTurn * 0.14;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            const tuck = cKey === 'b_harrier' ? 0.96 : 0.82;
            rz = -(w * cFa * (1 - 0.88 * open) + (cRaptor ? -0.1 * (1 - open) - 0.24 * cWingSpread + 0.32 * cStrike * (1 - open) - 0.38 * open : -0.5 * open) - fl) - cTurn * 0.14;
            ry = -(cRaptor ? -0.12 * Math.cos(p) * (1 - open) - 0.28 * cWingSpread - tuck * open : -0.55 * open);
          }
          break;
        }
        case 'wingA2': {
          const p = time * cFq + id + ap - (cSeraphic ? 0.65 : cRaptor ? 0.75 : 1);
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = w * cFa * 0.75 * (1 - 0.65 * open) - 0.22 * cWingSpread + 0.18 * cStrike + 0.22 * open;
            ry = -0.26 * cWingSpread - 0.56 * open;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            const tuck = cKey === 'b_harrier' ? 0.74 : 0.62;
            rz = w * cFa * (cRaptor ? 0.74 : 0.8) * (1 - 0.88 * open) + (cRaptor ? 0.1 * (1 - open) - 0.16 * cWingSpread + 0.28 * open : 0.12 + 0.28 * open);
            ry = cRaptor ? -0.18 * cWingSpread - tuck * open : -0.45 * open;
          }
          break;
        }
        case 'wingB2': {
          const p = time * cFq + id + ap - (cSeraphic ? 0.65 : cRaptor ? 0.75 : 1);
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = -(w * cFa * 0.75 * (1 - 0.65 * open) - 0.22 * cWingSpread + 0.18 * cStrike + 0.22 * open);
            ry = 0.26 * cWingSpread + 0.56 * open;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            const tuck = cKey === 'b_harrier' ? 0.74 : 0.62;
            rz = -(w * cFa * (cRaptor ? 0.74 : 0.8) * (1 - 0.88 * open) + (cRaptor ? 0.1 * (1 - open) - 0.16 * cWingSpread + 0.28 * open : 0.12 + 0.28 * open));
            ry = cRaptor ? 0.18 * cWingSpread + tuck * open : 0.45 * open;
          }
          break;
        }
        case 'wingA3': {
          const p = time * cFq + id + ap - (cSeraphic ? 1.3 : cRaptor ? 1.45 : 2.0);
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = w * cFa * 0.62 * (1 - 0.7 * open) - 0.16 * cWingSpread + 0.15 * cStrike + 0.14 * open;
            ry = -0.18 * cWingSpread - 0.34 * open;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            rz = w * cFa * (cRaptor ? 0.6 : 0.65) * (1 - 0.88 * open) + (cRaptor ? -0.06 * (1 - open) - 0.12 * cWingSpread + 0.18 * open : 0.08 + 0.18 * open);
            ry = cRaptor ? -0.12 * cWingSpread - (cKey === 'b_harrier' ? 0.32 : 0.22) * open : -0.35 * open;
          }
          break;
        }
        case 'wingB3': {
          const p = time * cFq + id + ap - (cSeraphic ? 1.3 : cRaptor ? 1.45 : 2.0);
          if (cSeraphic) {
            const w = Math.sin(p) + 0.14 * Math.sin(2 * p);
            rz = -(w * cFa * 0.62 * (1 - 0.7 * open) - 0.16 * cWingSpread + 0.15 * cStrike + 0.14 * open);
            ry = 0.18 * cWingSpread + 0.34 * open;
          } else {
            const w = cRaptor ? Math.sin(p) + 0.28 * Math.sin(2 * p) : Math.sin(p) + 0.18 * Math.sin(2 * p);
            rz = -(w * cFa * (cRaptor ? 0.6 : 0.65) * (1 - 0.88 * open) + (cRaptor ? -0.06 * (1 - open) - 0.12 * cWingSpread + 0.18 * open : 0.08 + 0.18 * open));
            ry = cRaptor ? 0.12 * cWingSpread + (cKey === 'b_harrier' ? 0.32 : 0.22) * open : 0.35 * open;
          }
          break;
        }
        case 'orbitX': {
          const foc = cKey === 'b_luminarch' || cKey === 'b_seraph' || cKey === 'b_abyssal' || cKey === 'b_arbiter';
          const rs = foc ? 1 - 0.36 * cFocus + cStrikeP * cStrikeP * 0.4 : 1 - 0.42 * cAim;
          rx = cSpin + ap; rz = Math.sin(cSpin * 0.5 + ap) * 0.25 * (1 - cFocus);
          if (part.n) js = jsy = rs; else os = rs;
          break;
        }
        case 'orbitY': {
          const foc = cKey === 'b_luminarch' || cKey === 'b_seraph' || cKey === 'b_abyssal' || cKey === 'b_arbiter';
          const rs = foc ? 1 - 0.36 * cFocus + cStrikeP * cStrikeP * 0.4 : 1 - 0.42 * cAim;
          ry = cSpin + ap; rx = Math.sin(cSpin * 0.4 + ap) * 0.2 * (1 - cFocus);
          if (part.n) js = jsy = rs; else os = rs;
          break;
        }
        case 'orbitZ': {
          const foc = cKey === 'b_luminarch' || cKey === 'b_seraph' || cKey === 'b_abyssal' || cKey === 'b_arbiter';
          const rs = foc ? 1 - 0.36 * cFocus + cStrikeP * cStrikeP * 0.4 : 1 - 0.42 * cAim;
          rz = cSpin + ap; ry = Math.cos(cSpin * 0.5 + ap) * 0.25 * (1 - cFocus);
          if (part.n) js = jsy = rs; else os = rs;
          break;
        }
        case 'bloom': {
          const o = part.o;
          if (cKey === 'b_luminarch' || cKey === 'b_seraph' || (cKey === 'b_abyssal' && cKind === 'gravityWell')) {
            const rec = cStrikeP * cStrikeP, bl = -cFocus * 0.55 + rec * 1.2 + cRage * 0.26 + Math.sin(ph * 2.2) * 0.04;
            os = Math.max(0.55, 1 + bl * 0.55 * (part.k ?? 1));
            if (o) {
              const ol = Math.hypot(o[0], o[2]);
              if (ol > 0.01) { rx = (o[2] / ol) * bl * 0.52; rz = -(o[0] / ol) * bl * 0.52; } else rx = bl * 0.45;
            } else rx = bl * 0.45;
          } else {
            const mul = cKey === 'b_sporemother' ? 1.55 : cKey === 'b_abyssal' || cKey === 'b_arbiter' ? 1.25 : 1;
            const bl = (cWind * 0.42 + cStrikeP * 0.72 + cRage * 0.28) * mul + Math.sin(ph * 2.2) * 0.05;
            os = 1 + bl * 0.55 * (part.k ?? 1);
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
          const sh = 0.008 + cWind * 0.088 + cRage * 0.032 + Math.max(0, cFlinch) * 0.065;
          ox = Math.sin(time * 47 + id * 3.1 + ap) * sh;
          oy += Math.cos(time * 53 + id * 2.3 + ap) * sh * 0.75;
          oz = Math.sin(time * 41 + id * 4.7 + ap) * sh;
          rz = Math.sin(time * 37 + id + ap) * sh * 1.4;
          break;
        }
        case 'claw': rx = 1.25 - open * (cKey === 'b_harrier' ? 2.45 : 2.15) - cStrike * 0.62 + cWind * 0.28; break;
        case 'bob':
          if (cKey === 'b_sporemother') {
            const jPump = Math.sin(time * 2.2 + id) * (0.065 + cRage * 0.045) - cWind * 0.16 + cStrike * 0.26;
            js = 1 + jPump; jsy = 1 - jPump * 0.85;
            oy += Math.sin(time * 2.2 + id - 0.6) * (0.18 + cRage * 0.08) + cWind * 0.46 - cStrike * 0.42;
          } else {
            oy += Math.sin(time * 2.2 + id + ap) * 0.12;
          }
          break;
        case 'drift': oy += Math.sin(ph * 1.1) * 0.18; ox = Math.sin(ph * 0.7 + 1.3) * 0.12; oz = Math.cos(ph * 0.6) * 0.12; break;
        case 'spin': ry = time * 2.2 + id + ap; oy += Math.sin(time * 3 + id) * 0.06; break;
        case 'spin2':
          if (cKey === 'b_luminarch' || cKey === 'b_seraph') {
            const rs = 1 - 0.34 * cFocus + cStrikeP * cStrikeP * 0.38;
            ry = -cSpin * 1.15 + ap;
            if (part.n) js = jsy = rs; else os = rs;
          } else ry = -time * 1.3 + ap;
          break;
        case 'spinx': rx = time * 1.6 + ap; break;
        case 'spinz': rz = time * 1.6 + ap; break;
        case 'halo':
          if (cKey === 'b_luminarch' || cKey === 'b_seraph' || cKey === 'b_arbiter') {
            const rec = cStrikeP * cStrikeP;
            ry = cSpin + ap;
            rx = Math.max(cAim, cWind * (cKey === 'b_arbiter' ? 0.45 : 0.72)) * (cKey === 'b_arbiter' ? 1.1 : 1.5708);
            os = Math.max(0.38, 1 - 0.56 * cFocus + rec * 0.44);
            oz = cFocus * 0.24 - rec * 0.44;
            oy += Math.sin(time * 3 + id + ap) * 0.06;
          } else {
            ry = cSpin + ap; rx = cAim * 1.5708; os = 1 - 0.55 * cAim; oy += Math.sin(time * 3 + id + ap) * 0.06;
          }
          break;
        case 'float': {
          const dir = (Math.round(pp[1]) & 1) ? 1 : -1;
          const invK = part.k ? 1 / part.k : 1;
          const tierBoost = cKey === 'b_arbiter' ? 1 + cPhz * 0.16 : 1;
          const slamComp = cKey === 'b_arbiter' && (cKind === 'slam' || cKind === 'judgementPillars') ? cStrikeP * 0.14 : 0;
          const sep = (cRage * 0.13 + cWind * 0.26 - cStrikeP * cStrikeP * 0.08 - slamComp) * tierBoost;
          oy += Math.sin(time * 1.35 + pp[1] * 1.6 + id) * 0.09 + pp[1] * sep * invK;
          ry = dir * (Math.sin(time * 0.7 + pp[1] * 1.4 + id) * (0.14 + 0.22 * cRage) + cWind * (0.52 + 0.26 * cRage) - cStrike * 0.28) * tierBoost + cTwist * (-0.42 * cWind + 0.55 * cStrike);
          pe = 1 + cStrikeP * (cKey === 'b_arbiter' ? 0.92 : 0.68);
          break;
        }
        case 'arch':
          oy += Math.sin(time * 1.2 + id) * 0.08 + cWind * 0.24 - cStrikeP * cStrikeP * 0.18;
          ry = Math.sin(time * 0.55 + id) * (0.2 + cRage * 0.14) + cTwist * (-0.25 * cWind + 0.35 * cStrike);
          os = 1 + 0.3 * cRage * cRage - (cKey === 'b_luminarch' || cKey === 'b_seraph' ? cFocus * 0.14 - cStrikeP * cStrikeP * 0.28 : 0);
          break;
        case 'robe':
          rx = -Math.min(0.32, m.moving * 0.055) + Math.sin(time * 1.5 + id) * 0.05 - cWind * 0.28 + cStrike * 0.38;
          rz = Math.sin(time * 1.35 + id) * (0.065 + cRage * 0.05) + cWind * 0.22 + Math.sin(cStrikeP * 10.5 + id) * 0.34 * cStrikeP - cTurn * 0.32;
          break;
        case 'clap':
          rx = Math.sin(time * 2.4 + id) * (0.18 + cRage * 0.12) - cWind * 0.34 + Math.cos(cStrikeP * 11.5) * 0.66 * cStrikeP;
          rz = Math.sin(time * 1.9 + id) * (0.14 + cRage * 0.1) - cWind * 0.4 - Math.sin(cStrikeP * 13.0 + id) * 0.72 * cStrikeP - cTurn * 0.25;
          break;
        case 'seal': rz = cSpin + ap; break;
        case 'sway': {
          const col = cKey === 'b_colossus';
          const whip = col ? -cWind * 0.92 + Math.sin(cStrikeP * 4.7) * cStrikeP * 1.7 + cStrike * 0.98 : -cWind * 0.38 + cStrike * 0.7;
          rx = Math.sin(ph * 1.7) * (0.2 + cRage * 0.12) + whip + Math.cos(m.anim - 0.5) * amp * (col ? 0.52 : 0.18);
          rz = Math.sin(ph * 1.3 + 0.9) * (0.16 + cRage * 0.1) + Math.sin(m.anim - 0.65) * amp * (col ? 0.68 : 0.22) + Math.sin(cStrikeP * 11 + ap) * cStrikeP * (col ? 0.48 : 0.22) - cTurn * 0.24;
          break;
        }
        case 'squash': sy = Math.max(0.6, 1 + Math.max(-0.25, Math.min(0.35, m.vy * 0.03)) + Math.sin(time * 3 + id + ap) * 0.035 - 0.3 * m.sq); break;
        case 'pulse': { const q = Math.sin(ph * 4) * 0.5 + 0.5; ps = 0.94 + q * 0.12; pe = 0.75 + q * 0.5; break; }
        case 'jawA': {
          const j = cKey === 'b_maw' || cKey === 'b_abyssal' || cKey === 'b_harrier' ? Math.min(1.6, cJaw * 1.15 + cWind * 0.48 + cStrikeP * 0.58 + cRage * 0.15) : cJaw;
          rx = -(0.15 + j * 0.64 + cAtk * 0.52); break;
        }
        case 'jawB': {
          const j = cKey === 'b_maw' || cKey === 'b_abyssal' || cKey === 'b_harrier' ? Math.min(1.6, cJaw * 1.15 + cWind * 0.48 + cStrikeP * 0.58 + cRage * 0.15) : cJaw;
          rx = 0.15 + j * 0.64 + cAtk * 0.52; break;
        }
        case 'mandA': {
          const j = cKey === 'b_maw' || cKey === 'b_abyssal' ? Math.min(1.65, cJaw * 1.15 + cWind * 0.5 + cStrikeP * 0.62 + cRage * 0.16) : cJaw;
          ry = -(0.12 + j * 0.76); if (cKey === 'b_maw' || cKey === 'b_abyssal') rz = (cWind + cStrikeP) * 0.18; break;
        }
        case 'mandB': {
          const j = cKey === 'b_maw' || cKey === 'b_abyssal' ? Math.min(1.65, cJaw * 1.15 + cWind * 0.5 + cStrikeP * 0.62 + cRage * 0.16) : cJaw;
          ry = 0.12 + j * 0.76; if (cKey === 'b_maw' || cKey === 'b_abyssal') rz = -(cWind + cStrikeP) * 0.18; break;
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
      const r = part.r, sz = part.s, o = part.o;
      if (r) { eul.set(r[0], r[1], r[2]); mTmp.makeRotationFromEuler(eul); } else mTmp.identity();
      mTmp.scale(vS.set(sz[0] * ps, sz[1] * sy * ps, sz[2] * ps));
      if (o) mTmp.setPosition(o[0] * os, o[1] * os, o[2] * os);
      mBox.multiplyMatrices(J, mTmp);
      this.put(batch, i0 + i, part.c, cSky, cBlk, cFlash, (part.e ?? 0) * pe * cEmul + cGlow, part.t ?? 0, sz[0], sz[1], sz[2]);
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
