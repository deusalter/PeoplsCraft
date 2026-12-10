// Real-time in-engine 3D Cutscene Director.
// Runs choreographed Catmull-Rom / cubic camera rails directly inside the live voxel world with
// 2.39:1 widescreen letterbox bars, chromatic shockwaves, bloom surges, synthesized WebAudio stingers,
// 3D shockwave rings, and seamless eye-to-rail-to-eye transitions. Purely client-side (multiplayer-safe).
import * as THREE from 'three';
import type { GameAudio } from '../audio/audio';
import { clamp, lerp, smoothstep } from '../core/noise';
import { MOB_LIST } from '../data/mobs';
import type { Particles } from './batches';
import type { Gfx } from './gfx';
import type { SlashView } from './slashView';

export interface CineKey {
  /** Normalized progress 0..1 along the cutscene timeline. */
  t: number;
  /** Camera position offset from anchor in anchor-local frame (x = right, y = up, z = forward toward player). */
  eye: readonly [number, number, number];
  /** Look-at target offset from anchor. */
  look: readonly [number, number, number];
  /** Field of view in degrees. */
  fov: number;
  /** Dutch camera roll in radians. */
  roll: number;
}

export interface CineBeat {
  /** Time in seconds when this beat triggers. */
  at: number;
  sound?: readonly [name: string, vol: number, pitch?: number];
  chroma?: number;
  bloom?: number;
  shake?: number;
  ring?: readonly [colorA: number, colorB: number, r0: number, r1: number, dur: number, yOff?: number];
  dome?: readonly [maxRadius: number, color: number, dur: number, coreColor?: number];
  bolts?: readonly [count: number, radius: number, color: number, height: number, width: number, dur: number];
  fissures?: readonly [color: number, accent: number, lines: number, length: number];
  burst?: readonly [kind: 'pillar' | 'vortex' | 'burst' | 'rain', count: number, colorA: number, colorB: number];
  banner?: readonly [title: string, sub: string, color: string];
}

export interface CutsceneSpec {
  id: string;
  duration: number;
  keys: readonly CineKey[];
  beats: readonly CineBeat[];
}

export interface CutsceneHost {
  readonly gfx: Gfx;
  readonly audio: GameAudio;
  readonly particles: Particles;
  readonly slash: SlashView;
  banner(title: string, sub: string, color: string): void;
  /** Live anchor tracker for a boss cutscene, if the boss entity is currently active in the view. */
  bossPos(bossKey: string): { x: number; y: number; z: number; h: number } | null;
}

/** Catmull-Rom scalar interpolation across four control values. */
function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

const BOSS_KEYS = ['b_colossus', 'b_maw', 'b_warden', 'b_sporemother', 'b_regent', 'b_luminarch', 'b_hart', 'b_sovereign'] as const;

const BOSS_META: Record<string, { title: string; sub: string; color: string; cA: number; cB: number }> = {
  b_colossus: { title: 'VANAHAR', sub: 'Strongest of the Woodland Host', color: '#7fd66b', cA: 0x88ff64, cB: 0x3da844 },
  b_maw: { title: 'MARUHAR', sub: 'Burrower Beneath the Sand', color: '#ffa13c', cA: 0xffa638, cB: 0xff4618 },
  b_warden: { title: 'KANKAL', sub: 'Pale Matter of the Deep Rock', color: '#5aa9ff', cA: 0x6ab8f6, cB: 0xd8b44a },
  b_sporemother: { title: 'GUHAMAT', sub: 'Canopy of the Gloomroot Hollows', color: '#7fd66b', cA: 0x8efae0, cB: 0xc07bff },
  b_regent: { title: 'JIMUT', sub: 'Ruler of the High Air', color: '#5aa9ff', cA: 0xfff3a8, cB: 0x7aa4f6 },
  b_luminarch: { title: 'RATAN', sub: 'Densest Crystal on the Root', color: '#ff5f8a', cA: 0xf66ce2, cB: 0x5ab8ff },
  b_hart: { title: 'KURANGA', sub: 'Deep-Kind of the Dark Night', color: '#c07bff', cA: 0xd86af6, cB: 0xfff0d4 },
  b_sovereign: { title: 'NIHAN', sub: 'What Lies in the Eighth Base', color: '#ffe27a', cA: 0xffd27a, cB: 0xffffff },
};

/** Bespoke camera choreography + beat sheets for every boss awakening, The Turning, realms, and beacons. */
function buildSpecs(): Record<string, CutsceneSpec> {
  const m = BOSS_META;
  return {
    // 1. Vanahar (Mossheart Colossus): low ground rush -> crane up past ancient oaks -> dutch hero silhouette
    b_colossus: {
      id: 'b_colossus', duration: 3.6,
      keys: [
        { t: 0.0, eye: [2.5, 1.2, 13.5], look: [0, 1.8, 0], fov: 68, roll: 0.04 },
        { t: 0.38, eye: [-4.5, 1.5, 8.2], look: [0, 3.2, 0], fov: 56, roll: -0.09 },
        { t: 0.72, eye: [-6.8, 5.8, 6.2], look: [0, 3.6, 0], fov: 48, roll: -0.05 },
        { t: 1.0, eye: [-2.0, 3.4, 9.5], look: [0, 2.8, 0], fov: 64, roll: 0 },
      ],
      beats: [
        { at: 0.08, sound: ['cine_rise', 0.9, 0.85], burst: ['pillar', 28, m.b_colossus.cA, m.b_colossus.cB] },
        { at: 0.95, sound: ['cine_impact', 1.0, 0.75], chroma: 0.55, bloom: 0.7, shake: 0.45, ring: [m.b_colossus.cA, m.b_colossus.cB, 1.0, 12, 0.7, 0.3], fissures: [0x4c7c32, m.b_colossus.cA, 6, 15], banner: [m.b_colossus.title, m.b_colossus.sub, m.b_colossus.color] },
        { at: 1.65, sound: ['cine_drop', 0.95, 0.9], chroma: 0.45, bloom: 0.85, shake: 0.6, dome: [14, m.b_colossus.cA, 0.8, 0xd8ff9a], burst: ['burst', 44, m.b_colossus.cA, 0xffe27a] },
      ],
    },
    // 2. Maruhar (Dune Maw): rim sweep -> drop low into trembling sand -> explosive vertical breach tilt
    b_maw: {
      id: 'b_maw', duration: 3.7,
      keys: [
        { t: 0.0, eye: [8.5, 4.5, 11.0], look: [0, 0.5, 0], fov: 70, roll: -0.04 },
        { t: 0.34, eye: [4.2, 1.1, 7.6], look: [0, 0.8, 0], fov: 62, roll: 0.07 },
        { t: 0.66, eye: [-3.8, 2.2, 8.8], look: [0, 6.4, 0], fov: 50, roll: 0.11 },
        { t: 1.0, eye: [-6.5, 5.2, 10.5], look: [0, 3.5, 0], fov: 66, roll: 0 },
      ],
      beats: [
        { at: 0.05, sound: ['cine_rise', 0.95, 0.78], shake: 0.25, burst: ['vortex', 32, m.b_maw.cA, m.b_maw.cB] },
        { at: 1.15, sound: ['cine_drop', 1.0, 0.82], chroma: 0.75, bloom: 0.95, shake: 0.75, ring: [m.b_maw.cA, m.b_maw.cB, 1.2, 14, 0.65, 0.4], dome: [15, m.b_maw.cB, 0.75, 0xffe27a], fissures: [0xd4a448, m.b_maw.cB, 6, 16], burst: ['pillar', 52, m.b_maw.cA, 0xffe27a], banner: [m.b_maw.title, m.b_maw.sub, m.b_maw.color] },
        { at: 2.1, sound: ['roar', 0.9, 0.85], chroma: 0.4, shake: 0.45 },
      ],
    },
    // 3. Kankal (Pale Warden): eerie low pillar orbit -> tilt straight into sky -> dolly zoom on faceless body
    b_warden: {
      id: 'b_warden', duration: 3.9,
      keys: [
        { t: 0.0, eye: [-9.0, 2.2, 10.0], look: [0, 4.5, 0], fov: 64, roll: -0.06 },
        { t: 0.4, eye: [0.0, 1.6, 11.5], look: [0, 5.5, 0], fov: 50, roll: 0.05 },
        { t: 0.74, eye: [7.5, 4.8, 6.2], look: [0, 4.2, 0], fov: 44, roll: 0.08 },
        { t: 1.0, eye: [3.2, 3.0, 9.8], look: [0, 3.8, 0], fov: 62, roll: 0 },
      ],
      beats: [
        { at: 0.08, sound: ['cine_shimmer', 0.85, 0.72], burst: ['vortex', 28, m.b_warden.cA, m.b_warden.cB] },
        { at: 1.1, sound: ['cine_impact', 1.0, 0.95], chroma: 0.8, bloom: 1.0, shake: 0.5, ring: [m.b_warden.cA, 0xffffff, 0.8, 13, 0.7, 3.5], bolts: [1, 0, m.b_warden.cA, 38, 1.1, 0.65], banner: [m.b_warden.title, m.b_warden.sub, m.b_warden.color] },
        { at: 2.0, sound: ['cine_drop', 0.95, 0.86], chroma: 0.5, bloom: 0.8, dome: [16, m.b_warden.cA, 0.8, 0xffffff], burst: ['burst', 40, m.b_warden.cA, m.b_warden.cB] },
      ],
    },
    // 4. Guhamat (Sporemother): cavern floor -> upward spiral crane -> canopy split & bioluminescent spore rain
    b_sporemother: {
      id: 'b_sporemother', duration: 3.8,
      keys: [
        { t: 0.0, eye: [6.0, 1.4, 11.0], look: [0, 5.0, 0], fov: 68, roll: 0.03 },
        { t: 0.42, eye: [-6.5, 4.0, 8.0], look: [0, 5.8, 0], fov: 54, roll: -0.09 },
        { t: 0.76, eye: [-4.0, 8.2, -5.5], look: [0, 5.2, 0], fov: 48, roll: 0.06 },
        { t: 1.0, eye: [3.5, 4.2, 8.5], look: [0, 4.8, 0], fov: 64, roll: 0 },
      ],
      beats: [
        { at: 0.1, sound: ['cine_rise', 0.9, 0.75], burst: ['rain', 36, m.b_sporemother.cA, m.b_sporemother.cB] },
        { at: 1.15, sound: ['cine_drop', 1.0, 0.8], chroma: 0.65, bloom: 1.05, shake: 0.55, ring: [m.b_sporemother.cA, m.b_sporemother.cB, 1.0, 15, 0.75, 4.5], banner: [m.b_sporemother.title, m.b_sporemother.sub, m.b_sporemother.color] },
        { at: 2.1, sound: ['cine_shimmer', 0.8, 0.85], burst: ['rain', 42, m.b_sporemother.cB, m.b_sporemother.cA] },
      ],
    },
    // 5. Jimut (Storm Regent): sky-mast climb -> wide aerial pan -> lightning flash chromatic split
    b_regent: {
      id: 'b_regent', duration: 3.9,
      keys: [
        { t: 0.0, eye: [5.0, 2.5, 13.0], look: [0, 7.5, 0], fov: 74, roll: -0.05 },
        { t: 0.36, eye: [11.0, 10.5, 6.0], look: [0, 8.5, 0], fov: 62, roll: -0.12 },
        { t: 0.72, eye: [-9.0, 12.0, 5.5], look: [0, 7.8, 0], fov: 52, roll: 0.11 },
        { t: 1.0, eye: [-3.5, 5.5, 11.0], look: [0, 6.5, 0], fov: 68, roll: 0 },
      ],
      beats: [
        { at: 0.08, sound: ['cine_rise', 0.95, 1.1], burst: ['vortex', 32, m.b_regent.cA, m.b_regent.cB] },
        { at: 1.05, sound: ['thunder', 1.0, 1.0], chroma: 0.9, bloom: 1.2, shake: 0.7, ring: [m.b_regent.cA, m.b_regent.cB, 1.5, 18, 0.65, 6.0], bolts: [4, 7.5, m.b_regent.cA, 40, 1.0, 0.6], banner: [m.b_regent.title, m.b_regent.sub, m.b_regent.color] },
        { at: 1.95, sound: ['cine_drop', 1.0, 1.05], chroma: 0.55, bloom: 0.9, dome: [18, m.b_regent.cB, 0.75, 0xffffff], bolts: [2, 5.0, 0xffffff, 38, 0.9, 0.5], burst: ['burst', 48, m.b_regent.cA, 0xffffff] },
      ],
    },
    // 6. Ratan (Luminarch): 240-deg prismatic orbit -> push straight through crystal halo -> blinding bloom core
    b_luminarch: {
      id: 'b_luminarch', duration: 4.1,
      keys: [
        { t: 0.0, eye: [12.0, 4.5, 9.0], look: [0, 4.2, 0], fov: 66, roll: 0.04 },
        { t: 0.35, eye: [1.5, 6.8, -11.5], look: [0, 4.5, 0], fov: 54, roll: -0.08 },
        { t: 0.68, eye: [-9.5, 3.2, 3.5], look: [0, 4.4, 0], fov: 44, roll: 0.09 },
        { t: 1.0, eye: [-2.5, 3.6, 10.2], look: [0, 4.0, 0], fov: 62, roll: 0 },
      ],
      beats: [
        { at: 0.1, sound: ['cine_shimmer', 1.0, 1.15], burst: ['vortex', 36, m.b_luminarch.cA, m.b_luminarch.cB] },
        { at: 1.2, sound: ['cine_impact', 1.0, 1.2], chroma: 0.95, bloom: 1.35, shake: 0.5, ring: [m.b_luminarch.cA, m.b_luminarch.cB, 0.8, 16, 0.7, 3.8], dome: [17, m.b_luminarch.cA, 0.85, m.b_luminarch.cB], banner: [m.b_luminarch.title, m.b_luminarch.sub, m.b_luminarch.color] },
        { at: 2.35, sound: ['cine_drop', 1.0, 1.0], chroma: 0.7, bloom: 1.1, ring: [0xffffff, m.b_luminarch.cA, 1.0, 14, 0.6, 4.0], burst: ['burst', 56, m.b_luminarch.cA, m.b_luminarch.cB] },
      ],
    },
    // 7. Kuranga (Eclipse Hart): moonlit low silhouette stalk -> rearing stag close-up -> violet flood
    b_hart: {
      id: 'b_hart', duration: 4.0,
      keys: [
        { t: 0.0, eye: [-10.0, 1.3, 10.5], look: [0, 3.0, 0], fov: 62, roll: -0.05 },
        { t: 0.4, eye: [-2.2, 1.2, 7.2], look: [0, 4.4, 0], fov: 48, roll: 0.08 },
        { t: 0.74, eye: [6.8, 3.6, 6.8], look: [0, 3.4, 0], fov: 46, roll: -0.06 },
        { t: 1.0, eye: [2.5, 2.8, 10.0], look: [0, 2.8, 0], fov: 64, roll: 0 },
      ],
      beats: [
        { at: 0.08, sound: ['cine_rise', 0.95, 0.72], burst: ['pillar', 30, m.b_hart.cA, m.b_hart.cB] },
        { at: 1.15, sound: ['cine_drop', 1.0, 0.76], chroma: 0.85, bloom: 1.15, shake: 0.65, ring: [m.b_hart.cA, m.b_hart.cB, 1.0, 16, 0.75, 0.5], dome: [18, m.b_hart.cA, 0.85, 0xffffff], fissures: [0x3b1866, m.b_hart.cA, 6, 17], banner: [m.b_hart.title, m.b_hart.sub, m.b_hart.color] },
        { at: 2.3, sound: ['cine_impact', 0.95, 0.85], chroma: 0.55, burst: ['burst', 48, m.b_hart.cA, 0xffffff] },
      ],
    },
    // 8. Nihan (Cairn Sovereign): grand 4.6s climax! Push on wardstone base -> double earth-shatter -> orbital solar crane
    b_sovereign: {
      id: 'b_sovereign', duration: 4.6,
      keys: [
        { t: 0.0, eye: [0.0, 2.2, 15.5], look: [0, 2.6, 0], fov: 64, roll: 0 },
        { t: 0.3, eye: [6.2, 1.8, 9.2], look: [0, 4.2, 0], fov: 50, roll: -0.08 },
        { t: 0.6, eye: [10.5, 8.8, -4.5], look: [0, 4.8, 0], fov: 46, roll: 0.07 },
        { t: 0.84, eye: [-8.5, 6.2, 8.0], look: [0, 4.5, 0], fov: 52, roll: -0.05 },
        { t: 1.0, eye: [-2.0, 3.6, 12.0], look: [0, 3.8, 0], fov: 66, roll: 0 },
      ],
      beats: [
        { at: 0.1, sound: ['cine_rise', 1.0, 0.8], burst: ['pillar', 40, m.b_sovereign.cA, 0xffffff] },
        { at: 0.95, sound: ['cine_impact', 1.0, 0.85], chroma: 0.75, bloom: 1.1, shake: 0.65, ring: [m.b_sovereign.cA, 0xffffff, 1.2, 16, 0.7, 1.0], fissures: [0x5d6578, m.b_sovereign.cA, 8, 18] },
        { at: 1.55, sound: ['cine_shimmer', 1.0, 1.0], bolts: [1, 0, m.b_sovereign.cA, 48, 1.6, 0.95], banner: [m.b_sovereign.title, m.b_sovereign.sub, m.b_sovereign.color] },
        { at: 2.15, sound: ['cine_drop', 1.0, 0.85], chroma: 1.0, bloom: 1.5, shake: 0.85, dome: [24, m.b_sovereign.cA, 1.0, 0xffffff], ring: [0xffffff, m.b_sovereign.cA, 1.0, 22, 0.85, 3.6], burst: ['burst', 72, m.b_sovereign.cA, 0xffffff] },
        { at: 3.1, sound: ['cine_impact', 0.9, 1.1], chroma: 0.5, bloom: 0.95, ring: [m.b_sovereign.cA, 0xff9a3a, 1.4, 18, 0.65, 2.2] },
      ],
    },
    // THE TURNING (Hardmode World-Fracture after boss:3): camera rockets 38 blocks skyward as violet-blue seams erupt!
    fracture: {
      id: 'fracture', duration: 5.2,
      keys: [
        { t: 0.0, eye: [4.0, 3.0, 10.0], look: [0, 6.0, 0], fov: 68, roll: 0 },
        { t: 0.35, eye: [14.0, 22.0, 16.0], look: [0, 18.0, 0], fov: 78, roll: -0.07 },
        { t: 0.68, eye: [-12.0, 38.0, 12.0], look: [0, 48.0, -24.0], fov: 86, roll: 0.08 },
        { t: 1.0, eye: [-4.0, 14.0, 10.0], look: [0, 4.0, 0], fov: 72, roll: 0 },
      ],
      beats: [
        { at: 0.1, sound: ['cine_rise', 1.0, 0.72], burst: ['pillar', 55, 0x6ab8f6, 0xc07bff] },
        { at: 1.4, sound: ['cine_drop', 1.0, 0.7], chroma: 1.1, bloom: 1.45, shake: 0.9, dome: [30, 0xc07bff, 1.15, 0x6ab8f6], bolts: [5, 14, 0x6ab8f6, 55, 1.4, 1.0], ring: [0x6ab8f6, 0xc07bff, 2.0, 34, 1.1, 6.0], banner: ['THE TURNING', 'The deep seams open across the land', '#c07bff'] },
        { at: 2.6, sound: ['cine_impact', 1.0, 0.9], chroma: 0.85, bloom: 1.2, shake: 0.65, burst: ['vortex', 64, 0xc07bff, 0x5aa9ff], ring: [0xc07bff, 0xffffff, 2.0, 40, 1.2, 14.0] },
        { at: 3.6, sound: ['cine_shimmer', 0.9, 0.8], bloom: 0.8 },
      ],
    },
    // Realm-Entry Aerial Fly-Through: Gloomroot Hollows (dim 1)
    dim1: {
      id: 'dim1', duration: 4.2,
      keys: [
        { t: 0.0, eye: [16.0, 12.0, 18.0], look: [0, 2.0, 0], fov: 78, roll: -0.05 },
        { t: 0.45, eye: [4.0, 8.5, 11.0], look: [0, 1.8, 0], fov: 72, roll: 0.04 },
        { t: 0.82, eye: [-4.0, 3.8, 5.5], look: [0, 1.6, 0], fov: 68, roll: 0.01 },
        { t: 1.0, eye: [0, 1.8, 2.5], look: [0, 1.6, 0], fov: 74, roll: 0 },
      ],
      beats: [
        { at: 0.1, sound: ['cine_realm', 0.95, 0.82], burst: ['rain', 36, 0x8efae0, 0xc07bff] },
        { at: 0.85, sound: ['cine_shimmer', 0.8, 0.78], bloom: 0.65, banner: ['GLOOMROOT HOLLOWS', 'Beneath the living ground', '#8efae0'] },
      ],
    },
    // Realm-Entry Aerial Fly-Through: The Skyrift (dim 2)
    dim2: {
      id: 'dim2', duration: 4.4,
      keys: [
        { t: 0.0, eye: [-20.0, 16.0, 20.0], look: [0, 2.5, 0], fov: 82, roll: 0.06 },
        { t: 0.48, eye: [-6.0, 10.0, 12.0], look: [0, 2.0, 0], fov: 74, roll: -0.05 },
        { t: 0.82, eye: [4.5, 4.2, 6.0], look: [0, 1.7, 0], fov: 68, roll: -0.02 },
        { t: 1.0, eye: [0, 1.8, 2.5], look: [0, 1.6, 0], fov: 74, roll: 0 },
      ],
      beats: [
        { at: 0.1, sound: ['cine_realm', 0.95, 1.12], burst: ['vortex', 40, 0x9ab6ff, 0xf6a0f0] },
        { at: 0.9, sound: ['cine_shimmer', 0.95, 1.18], bloom: 0.85, chroma: 0.35, banner: ['THE SKYRIFT', 'Shards of an earlier sky', '#ffe27a'] },
      ],
    },
    // Great Stone Sky-Beacon Ignition (Endgame Dawn Victory)
    beacon: {
      id: 'beacon', duration: 4.5,
      keys: [
        { t: 0.0, eye: [6.0, 2.0, 9.0], look: [0, 3.0, 0], fov: 66, roll: 0 },
        { t: 0.4, eye: [10.0, 14.0, 10.0], look: [0, 16.0, 0], fov: 72, roll: -0.05 },
        { t: 0.75, eye: [-10.0, 28.0, 8.0], look: [0, 24.0, 0], fov: 78, roll: 0.05 },
        { t: 1.0, eye: [-3.0, 8.0, 10.0], look: [0, 6.0, 0], fov: 72, roll: 0 },
      ],
      beats: [
        { at: 0.1, sound: ['cine_rise', 0.95, 1.1], burst: ['pillar', 60, 0xffd27a, 0xffffff] },
        { at: 1.1, sound: ['cine_shimmer', 1.0, 1.0], chroma: 0.7, bloom: 1.4, shake: 0.5, bolts: [1, 0, 0xffd27a, 64, 2.0, 1.8], dome: [22, 0xffd27a, 1.0, 0xffffff], ring: [0xffd27a, 0xffffff, 1.0, 26, 0.9, 1.5], banner: ['FIRST LIGHT', 'The great stone holds against the dark', '#ffe27a'] },
        { at: 2.3, sound: ['cine_drop', 0.95, 1.15], bloom: 1.25, burst: ['pillar', 70, 0xffffff, 0xffd27a], ring: [0xffffff, 0xffd27a, 1.5, 32, 1.0, 14.0] },
      ],
    },
  };
}

const SPECS = buildSpecs();
const vEye = new THREE.Vector3(), vLook = new THREE.Vector3(), vFromEye = new THREE.Vector3(), vFromLook = new THREE.Vector3();
const vPlayerEye = new THREE.Vector3(), vPlayerLook = new THREE.Vector3();
const mLook = new THREE.Matrix4(), qLook = new THREE.Quaternion(), eCam = new THREE.Euler(0, 0, 0, 'YXZ');

export class CutsceneDirector {
  private spec: CutsceneSpec | null = null;
  private t = 0;
  private beatIdx = 0;
  private ax = 0; private ay = 0; private az = 0;
  /** Orientation angle around Y pointing from anchor toward the player when the cutscene began. */
  private basisYaw = 0;
  private trackBoss: string | null = null;
  private startEye = new THREE.Vector3();
  private startLook = new THREE.Vector3();
  private startFov = 75;
  private skipping = false;
  private skipT = 0;

  // Decaying post-FX channels (also usable for non-hijacking finale pulses like boss deaths!)
  private bar = 0;
  private chroma = 0;
  private bloom = 0;
  private vig = 0;
  private shakeAmt = 0;
  private pulseBarT = 0;

  constructor(private host: CutsceneHost) {}

  get active(): boolean { return this.spec !== null; }

  /** Start a named cutscene anchored at `(x, y, z)`, oriented relative to the viewer at `(px, py, pz)`. */
  play(
    id: string,
    ax: number, ay: number, az: number,
    px: number, py: number, pz: number,
    cam: THREE.PerspectiveCamera,
    trackBossKey: string | null = null,
  ): boolean {
    const spec = SPECS[id];
    if (!spec) return false;
    this.spec = spec;
    this.t = 0;
    this.beatIdx = 0;
    this.ax = ax; this.ay = ay; this.az = az;
    const dx = px - ax, dz = pz - az;
    this.basisYaw = Math.hypot(dx, dz) > 0.5 ? Math.atan2(dx, dz) : cam.rotation.y;
    this.trackBoss = trackBossKey;
    this.startEye.copy(cam.position);
    cam.getWorldDirection(this.startLook).multiplyScalar(8).add(cam.position);
    this.startFov = cam.fov;
    this.skipping = false;
    this.skipT = 0;
    return true;
  }

  /** Play the awakening cutscene for a boss index in MOB_LIST (triggered by BURST.bossSummon). */
  playBossByIndex(mobIdx: number, ax: number, ay: number, az: number, px: number, py: number, pz: number, cam: THREE.PerspectiveCamera): boolean {
    const def = MOB_LIST[mobIdx];
    if (!def) return false;
    return this.play(def.key, ax, ay, az, px, py, pz, cam, def.key);
  }

  /** Non-hijacking cinematic finale pulse (e.g. boss shatter death): brief letterbox kiss, chromatic shockwave, rings & bloom. */
  pulseFinale(x: number, y: number, z: number, mobIdx: number): void {
    const def = MOB_LIST[mobIdx];
    const meta = def ? BOSS_META[def.key] : null;
    const cA = meta?.cA ?? 0xffd27a, cB = meta?.cB ?? 0xffffff;
    this.pulseBarT = 1.6;
    this.chroma = Math.max(this.chroma, 0.95);
    this.bloom = Math.max(this.bloom, 1.35);
    this.vig = Math.max(this.vig, 0.35);
    this.host.audio.play('cine_drop', 0.95, 0.92);
    this.host.slash.spawnRing(x, y + 1.2, z, cA, cB, 1.2, 22, 0.95);
    this.host.slash.spawnRing(x, y + 2.4, z, 0xffffff, cA, 0.8, 16, 0.72, 0.55, 0.4);
  }

  /** Request a smooth rapid return to first-person control (`Space` or `Esc`). */
  skip(): void {
    if (!this.spec || this.skipping) return;
    this.skipping = true;
    this.skipT = 0;
  }

  /** Cancel immediately (e.g., on teleport, world reload, or death). */
  stop(): void {
    this.spec = null;
    this.skipping = false;
    this.bar = this.chroma = this.bloom = this.vig = this.shakeAmt = this.pulseBarT = 0;
    this.applyPost();
  }

  /** Available cutscene IDs for dev/preview commands. */
  static names(): string[] { return Object.keys(SPECS); }

  /** Resolve a friendly alias (`boss1`..`boss8`, `fracture`, `dim1`, `dim2`, `beacon`) to a spec ID. */
  static resolve(name: string): string | null {
    const k = name.trim().toLowerCase();
    if (SPECS[k]) return k;
    const m = /^boss([1-8])$/.exec(k);
    if (m) return BOSS_KEYS[+m[1] - 1];
    return null;
  }

  /** Handle a client-side `/cutscene <name>` command. Returns a reply string if handled, or null if not a cutscene command. */
  handleCommand(
    text: string,
    px: number, py: number, pz: number,
    fx: number, fz: number,
    cam: THREE.PerspectiveCamera,
    liveBoss: { x: number; y: number; z: number; key: string } | null,
  ): string | null {
    const t = text.trim();
    if (!/^\/?cutscene\b/i.test(t)) return null;
    const arg = t.replace(/^\/?cutscene\s*/i, '').trim();
    if (!arg || arg === 'list') return 'Cutscenes: boss1..boss8, fracture, dim1, dim2, beacon, stop';
    if (arg === 'stop') { this.stop(); return 'Cutscene stopped.'; }
    const resolved = CutsceneDirector.resolve(arg);
    if (!resolved) return 'Unknown cutscene. Try: boss1..boss8, fracture, dim1, dim2, beacon';
    const ax = liveBoss ? liveBoss.x : px + fx * 12;
    const ay = liveBoss ? liveBoss.y : py - 1.6;
    const az = liveBoss ? liveBoss.z : pz + fz * 12;
    this.play(resolved, ax, ay, az, px, py, pz, cam, liveBoss?.key ?? null);
    return `Playing cutscene: ${resolved}`;
  }

  /** Advance cutscene state and override `cam` when a cutscene is running. Must run after `player.applyCamera`. */
  update(dt: number, cam: THREE.PerspectiveCamera, time: number, baseFov: number): void {
    // Decay post-FX channels smoothly
    this.chroma = Math.max(0, this.chroma - dt * 1.45);
    this.bloom = Math.max(0, this.bloom - dt * 1.15);
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.8);
    if (this.pulseBarT > 0) this.pulseBarT = Math.max(0, this.pulseBarT - dt);

    const spec = this.spec;
    if (!spec) {
      const wantBar = this.pulseBarT > 0 ? 0.065 * Math.min(1, this.pulseBarT * 2.5) : 0;
      this.bar += (wantBar - this.bar) * Math.min(1, dt * 8);
      this.vig += ((this.pulseBarT > 0 ? 0.25 : 0) - this.vig) * Math.min(1, dt * 6);
      this.applyPost();
      return;
    }

    // Track live boss position smoothly if available
    if (this.trackBoss) {
      const live = this.host.bossPos(this.trackBoss);
      if (live) {
        const k = Math.min(1, dt * 6);
        this.ax += (live.x - this.ax) * k;
        this.ay += (live.y - this.ay) * k;
        this.az += (live.z - this.az) * k;
      }
    }

    // Save the real player camera pose (written by player.applyCamera just before us) for seamless return blend
    vPlayerEye.copy(cam.position);
    cam.getWorldDirection(vPlayerLook).multiplyScalar(8).add(cam.position);

    this.t += dt;
    if (this.skipping) this.skipT += dt;

    // Fire timed narrative/FX beats
    if (!this.skipping) {
      while (this.beatIdx < spec.beats.length && spec.beats[this.beatIdx].at <= this.t) {
        this.fireBeat(spec.beats[this.beatIdx++]);
      }
    }

    const p = clamp(this.t / spec.duration, 0, 1);
    const sample = this.evalSpline(spec.keys, p);

    // Blend in from player's initial eye (first 0.35s) and smoothly back into player's live eye (last 0.55s or skip)
    const inBlend = smoothstep(0, 0.35, this.t);
    const outBlend = this.skipping ? 1 - smoothstep(0, 0.28, this.skipT) : 1 - smoothstep(spec.duration - 0.58, spec.duration, this.t);

    vFromEye.lerpVectors(this.startEye, sample.eye, inBlend);
    vFromLook.lerpVectors(this.startLook, sample.look, inBlend);

    vEye.lerpVectors(vPlayerEye, vFromEye, outBlend);
    vLook.lerpVectors(vPlayerLook, vFromLook, outBlend);

    const fovIn = lerp(this.startFov, sample.fov, inBlend);
    const fov = lerp(baseFov, fovIn, outBlend);
    const roll = sample.roll * inBlend * outBlend;

    // Subtle cinematic camera tremor on impact beats
    const sh = this.shakeAmt * this.shakeAmt;
    const jx = sh * Math.sin(time * 43) * 0.16;
    const jy = sh * Math.cos(time * 37) * 0.16;

    cam.position.set(vEye.x + jx, vEye.y + jy, vEye.z);
    mLook.lookAt(cam.position, vLook, THREE.Object3D.DEFAULT_UP);
    qLook.setFromRotationMatrix(mLook);
    eCam.setFromQuaternion(qLook, 'YXZ');
    cam.rotation.set(eCam.x, eCam.y, eCam.z + roll, 'YXZ');
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }

    // Widescreen 2.39:1 letterbox + cinematic vignette envelope
    const barEnv = Math.min(inBlend, outBlend);
    this.bar += (barEnv * 0.115 - this.bar) * Math.min(1, dt * 12);
    this.vig += (barEnv * 0.28 - this.vig) * Math.min(1, dt * 8);
    this.applyPost();

    if (this.t >= spec.duration || (this.skipping && this.skipT >= 0.3)) {
      this.spec = null;
      this.skipping = false;
      cam.position.copy(vPlayerEye);
    }
  }

  private applyPost(): void {
    const g = this.host.gfx;
    g.cineBar = this.bar;
    g.cineChroma = this.chroma;
    g.cineBloom = this.bloom;
    g.cineVig = this.vig;
  }

  private fireBeat(b: CineBeat): void {
    if (b.sound) this.host.audio.play(b.sound[0], b.sound[1], b.sound[2] ?? 1);
    if (b.chroma) this.chroma = Math.max(this.chroma, b.chroma);
    if (b.bloom) this.bloom = Math.max(this.bloom, b.bloom);
    if (b.shake) this.shakeAmt = Math.max(this.shakeAmt, b.shake);
    if (b.banner) this.host.banner(b.banner[0], b.banner[1], b.banner[2]);
    if (b.ring) {
      const [cA, cB, r0, r1, dur, yOff = 1.2] = b.ring;
      this.host.slash.spawnRing(this.ax, this.ay + yOff, this.az, cA, cB, r0, r1, dur);
    }
    const vfx = this.host.gfx.bossVfx;
    if (b.dome) vfx.dome(this.ax, this.ay + 0.2, this.az, b.dome[0], b.dome[1], b.dome[2], b.dome[3] ?? 0xffffff);
    if (b.bolts) {
      const [n, rad, col, h, w, dur] = b.bolts;
      for (let i = 0; i < n; i++) {
        const ang = (i / Math.max(1, n)) * Math.PI * 2 + 0.35;
        const bx = this.ax + (rad > 0 ? Math.cos(ang) * rad : 0);
        const bz = this.az + (rad > 0 ? Math.sin(ang) * rad : 0);
        vfx.bolt(bx, this.ay, bz, col, h, w, dur);
      }
    }
    if (b.fissures) vfx.fissures(this.ax, this.ay, this.az, b.fissures[0], b.fissures[1], b.fissures[2], b.fissures[3]);
    if (b.burst) this.spawnParticles(b.burst[0], b.burst[1], b.burst[2], b.burst[3]);
  }

  private spawnParticles(kind: 'pillar' | 'vortex' | 'burst' | 'rain', count: number, cA: number, cB: number): void {
    const ps = this.host.particles, R = Math.random;
    for (let i = 0; i < count; i++) {
      const col = (i & 1) ? cB : cA;
      const ang = (i / count) * Math.PI * 2 + R() * 0.4;
      if (kind === 'pillar') {
        const rad = 0.6 + R() * 3.8;
        ps.spawn(this.ax + Math.cos(ang) * rad, this.ay + R() * 2, this.az + Math.sin(ang) * rad,
          Math.cos(ang) * 0.8, 7 + R() * 14, Math.sin(ang) * 0.8, 1.2 + R() * 0.9, 0.22 + R() * 0.14, col, 1, -2);
      } else if (kind === 'vortex') {
        const rad = 2.5 + R() * 7.5;
        ps.spawn(this.ax + Math.cos(ang) * rad, this.ay + 0.5 + R() * 6, this.az + Math.sin(ang) * rad,
          -Math.sin(ang) * 6, 1.5 + R() * 4, Math.cos(ang) * 6, 1.1 + R() * 0.6, 0.2, col, 1, -1);
      } else if (kind === 'rain') {
        const rad = R() * 11;
        ps.spawn(this.ax + Math.cos(ang) * rad, this.ay + 8 + R() * 8, this.az + Math.sin(ang) * rad,
          (R() - 0.5) * 1.5, -2 - R() * 3, (R() - 0.5) * 1.5, 1.4 + R() * 0.8, 0.18, col, 1, 1.5);
      } else {
        const spd = 6 + R() * 12;
        ps.spawn(this.ax, this.ay + 2.5, this.az,
          Math.cos(ang) * spd, (R() - 0.2) * spd, Math.sin(ang) * spd, 1.0 + R() * 0.6, 0.24, col, 1, 5);
      }
    }
  }

  private evalSpline(keys: readonly CineKey[], p: number): { eye: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number } {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1].t) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[Math.min(keys.length - 1, i + 1)], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const span = Math.max(1e-4, k2.t - k1.t);
    const u = clamp((p - k1.t) / span, 0, 1);
    const s = u * u * (3 - 2 * u);

    const lx = catmull(k0.eye[0], k1.eye[0], k2.eye[0], k3.eye[0], s);
    const ly = catmull(k0.eye[1], k1.eye[1], k2.eye[1], k3.eye[1], s);
    const lz = catmull(k0.eye[2], k1.eye[2], k2.eye[2], k3.eye[2], s);

    const tx = catmull(k0.look[0], k1.look[0], k2.look[0], k3.look[0], s);
    const ty = catmull(k0.look[1], k1.look[1], k2.look[1], k3.look[1], s);
    const tz = catmull(k0.look[2], k1.look[2], k2.look[2], k3.look[2], s);

    // Rotate anchor-local offsets by basisYaw so +Z faces toward where the player stood
    const c = Math.cos(this.basisYaw), sn = Math.sin(this.basisYaw);
    const ex = this.ax + lx * c + lz * sn;
    const ez = this.az - lx * sn + lz * c;
    const fx = this.ax + tx * c + tz * sn;
    const fz = this.az - tx * sn + tz * c;

    return {
      eye: vFromEye.set(ex, this.ay + ly, ez),
      look: vFromLook.set(fx, this.ay + ty, fz),
      fov: lerp(k1.fov, k2.fov, s),
      roll: lerp(k1.roll, k2.roll, s),
    };
  }
}
