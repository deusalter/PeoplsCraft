// The client's picture of everything that moves: one view per creature, other player, projectile and
// drop, holding what drawing needs (the previous tick for blending, eased light, meshes).
//
// Creatures and other players come from the host's snapshots and are drawn a little in the past, between the two
// snapshots around that moment; projectiles and drops come from their start and end events and are flown here in the
// present, with the same rules the host flies them by.
import * as THREE from 'three';
import { DIMS } from '../data/dims';
import { MOB_LIST, type MobDef, type ProjDef, PROJECTILES } from '../data/mobs';
import { BLOCKS, T_LAYER } from '../data/blocks';
import { BOSS_KINDS, EXTRAPOLATE, GHOST_SECONDS, INTERP_LOCAL, INTERP_MAX, INTERP_MIN, MF_ATK, MF_FLEE, MF_FRESH, MF_GROUND, MF_HURT, MF_TP, PF_DEAD, PF_DIG, PF_GROUND, PF_HURT,
  PF_SLEEP, PF_SNEAK, PF_SWING_MASK, PF_SWING_SHIFT, PF_TP, PF_WATER, type PlayerInfo, SNAP_EVERY, SNAP_KEEP } from '../net/protocol';
import { decodeSnapshot, type SnapBoss, type Snapshot } from '../net/snapshot';
import type { BoxBatch } from '../render/batches';
import type { DeathFxApi } from '../render/deathFx';
import { DropRender, DropView } from '../render/dropView';
import type { ItemModels } from '../render/itemModel';
import { type BossView, type MobHost, MobRender, MobView } from '../render/mobView';
import { CHIP_T, HURT_T, PlayerRender, PlayerView, SWING_T } from '../render/playerView';
import { ProjView, renderProjs } from '../render/projView';
import { FXM, floorNear, groundY } from '../sim/boss';
import { STEP } from '../sim/clock';
import type { Fx } from '../sim/fx';
import { followSegs } from '../sim/mobhit';
import { moveBody, newRayHit, raycast } from '../sim/physics';
import { PROJ_KEYS } from '../sim/projectiles';
import type { Bodies, Ghosts } from './api';
import { type BossVfxApi, tintOf } from './fxplay';
import type { Session } from './session';

/** Colour of the motes that gather round a boss while it winds up, by attack kind. */
const TELEGRAPH: Record<string, number> = {
  charge: 0xff5a3a, slam: 0xffb03a, volley: 0x9ad0ff, spiral: 0xd0a0ff, rain: 0xff5a3a, ring: 0xffe06a, summon: 0x9aff6a, teleport: 0xffffff, beam: 0xff6af0,
  vortex: 0xffc84a, lanceWall: 0x6af4ff, crossGrid: 0xffe06a, gravityWell: 0xd82a7a, voidRifts: 0xd82a7a, judgementPillars: 0xffd24a, solarOrbital: 0xffe478,
};

/** Boss-themed windup mote colour for signature arena attacks, falling back to generic TELEGRAPH by attack kind. */
const telegraphColor = (kind: string, key: string): number => {
  if (kind === 'vortex') return key === 'b_maw' ? 0xff8c24 : key === 'b_regent' ? 0xfff0a0 : key === 'b_harrier' ? 0xffc64a : (BOSS_BOLT_COL[key] ?? 0xffc84a);
  if (kind === 'gravityWell') return key === 'b_sporemother' ? 0x4ae6b8 : key === 'b_abyssal' ? 0xd82a7a : (BOSS_BOLT_COL[key] ?? 0xd82a7a);
  if (kind === 'voidRifts') return key === 'b_hart' ? 0xc864f8 : key === 'b_abyssal' ? 0xd82a7a : (BOSS_BOLT_COL[key] ?? 0xd82a7a);
  if (kind === 'judgementPillars' || kind === 'solarOrbital') return key === 'b_sovereign' ? 0xffd27a : (TELEGRAPH[kind] ?? 0xffd24a);
  if (kind === 'lanceWall' || kind === 'crossGrid') return BOSS_BOLT_COL[key] ?? TELEGRAPH[kind] ?? 0x6af4ff;
  return TELEGRAPH[kind] ?? 0xffffff;
};

const BOSS_PROJS: ReadonlySet<ProjDef> = new Set([
  PROJECTILES.rootspike, PROJECTILES.sandball, PROJECTILES.wardenorb, PROJECTILES.sporebomb,
  PROJECTILES.lightning, PROJECTILES.prismray, PROJECTILES.moonblade, PROJECTILES.cairnstar,
]);
const BRIGHT_PROJS: ReadonlySet<ProjDef> = new Set([
  PROJECTILES.lightning, PROJECTILES.prismray, PROJECTILES.moonblade, PROJECTILES.cairnstar,
]);

/** Beam palette [outerEnergy, accentEnergy, sightline] by boss key. */
const beamPalette = (key: string): readonly [number, number, number] =>
  key === 'b_arbiter' ? [0xffb82e, 0xfff8d6, 0xffe066]
    : key === 'b_seraph' ? [0x5ef6ff, 0xff62d8, 0x8af8ff]
      : key === 'b_abyssal' ? [0xe8245c, 0x8a28ff, 0xff3068]
        : key === 'b_sovereign' ? [0xffc84a, 0xfff0a0, 0xffe06a]
          : key === 'b_luminarch' ? [0xf65af0, 0x5ef0ff, 0xff5ad0]
            : [0xff5a6a, 0xffb03a, 0xff4a6a];

/** Beam count by boss phase and boss key:
 *  - b_arbiter: Phase 0 = 2, Phase 1 = 4, Phase 2+ = 6 simultaneous rotating solar judgement beams (0..300 deg)
 *  - b_seraph / b_abyssal: Phase 0 = 2, Phase 1+ = 4 rotating X-Beams
 *  - b_luminarch / b_sovereign / default: Phase 0 = 1, Phase 1 = 2, Phase 2+ = 4 rotating X-Cross */
const beamCount = (phase: number, key: string): number =>
  key === 'b_arbiter' ? (phase >= 2 ? 6 : phase === 1 ? 4 : 2)
    : key === 'b_seraph' || key === 'b_abyssal' ? (phase >= 1 ? 4 : 2)
      : (phase >= 2 ? 4 : phase === 1 ? 2 : 1);

/** Sky-to-ground lightning bolt / judgement pillar color by boss key. */
const BOSS_BOLT_COL: Record<string, number> = {
  b_regent: 0xfff0a0,
  b_sovereign: 0xffd27a,
  b_luminarch: 0xf680ff,
  b_warden: 0x6ab8f6,
  b_hart: 0xd86af6,
  b_sporemother: 0x4ae6b8,
  b_colossus: 0x6ae05a,
  b_maw: 0xff8a2a,
  b_harrier: 0xffc84a,
  b_seraph: 0x6af4ff,
  b_abyssal: 0xe02868,
  b_arbiter: 0xffe478,
};

const vBeamPos = new THREE.Vector3(), vBeamDir = new THREE.Vector3(), vBeamScale = new THREE.Vector3();
const vAxisZ = new THREE.Vector3(0, 0, 1), vAxisY = new THREE.Vector3(0, 1, 0);
const qBeam = new THREE.Quaternion(), qSpin = new THREE.Quaternion(), qPart = new THREE.Quaternion();
const eBeam = new THREE.Euler(), mBeam = new THREE.Matrix4();
const beamRay = newRayHit();

export interface EntityHost extends MobHost {
  dim: number;
  deathFx?: DeathFxApi;
  gfx: MobHost['gfx'] & {
    bossVfx?: BossVfxApi;
    pulseEffect?(flash: number, chroma?: number): void;
  };
}
export { PlayerView };

/** Blocks a walking body covers per footstep, as the local body's stride counts them. */
const STEP_LEN = 2.2;

const TAU = Math.PI * 2;
/** Snapshot ticks per millisecond of the client's clock. */
const TPMS = 1 / (STEP * 1000);
/** The window over which arrivals are judged (ms). */
const WINDOW_MS = 2000;
/** How long a picked-up drop flies to its picker (seconds). */
const FLY_SECONDS = 0.15;
const ray = newRayHit();
const wrap = (a: number): number => a - Math.round(a / TAU) * TAU;

/** The last SNAP_KEEP snapshots of one creature or player, keyed by tick, newest at `i`. */
class Track {
  n = 0; i = -1;
  readonly t = new Float64Array(SNAP_KEEP); readonly x = new Float64Array(SNAP_KEEP); readonly y = new Float64Array(SNAP_KEEP); readonly z = new Float64Array(SNAP_KEEP);
  readonly yaw = new Float64Array(SNAP_KEEP); readonly pitch = new Float64Array(SNAP_KEEP);
  readonly f = new Uint16Array(SNAP_KEEP); readonly hp = new Float32Array(SNAP_KEEP); readonly dig = new Float32Array(SNAP_KEEP);
  readonly boss: (SnapBoss | null)[] = new Array<SnapBoss | null>(SNAP_KEEP).fill(null);
  /** Tick of the last snapshot that held it, and how many snapshots since have not. */
  seen = 0; miss = 0;
  /** An `md` came for it: removed once the moment drawn reaches `at`. */
  dying: { how: number; at: number } | null = null;
  /** Flags of the sample last applied to the view, and whether a sample has been applied yet. */
  lf = 0; placed = false;
  constructor(readonly tpBit: number) {}
  /** The index `k` samples before the newest. */
  back(k: number): number { return (this.i - k + SNAP_KEEP) % SNAP_KEEP; }
  push(tick: number, x: number, y: number, z: number, yaw: number, pitch: number, f: number, hp: number, dig: number, boss: SnapBoss | null): void {
    this.seen = tick; this.miss = 0;
    if (this.n && tick <= this.t[this.i]) return;
    const i = this.i = (this.i + 1) % SNAP_KEEP;
    if (this.n < SNAP_KEEP) this.n++;
    this.t[i] = tick; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.yaw[i] = yaw; this.pitch[i] = pitch; this.f[i] = f; this.hp[i] = hp; this.dig[i] = dig; this.boss[i] = boss;
  }
}
class MobTrack extends Track { constructor(readonly v: MobView) { super(MF_TP); } }
class PlayerTrack extends Track { constructor(readonly v: PlayerView) { super(PF_TP); } }

/** Where a track puts its entity at one moment: position, velocity (blocks per second), look, and the samples it came from
 *  (`a` the one at or before the moment, `b` the one after it or -1, `k` the fraction between them). */
interface Pose { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; a: number; b: number; k: number }
const pose: Pose = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, a: 0, b: -1, k: 0 };

/** 4.4: linear between the two samples around `rt`; past the newest, on the last velocity for at most EXTRAPOLATE ticks, then
 *  held; before the oldest, held. Yaw takes the shorter way round. Across a change of the teleport bit nothing is blended:
 *  the entity stays where it was until the moment of the sample that moved it. */
function sample(tr: Track, rt: number, o: Pose): Pose {
  const n = tr.i, tn = tr.t[n];
  o.vx = o.vy = o.vz = 0; o.b = -1; o.k = 0;
  if (rt >= tn) {
    let e = 0;
    if (tr.n > 1) {
      const q = tr.back(1), dt = tn - tr.t[q];
      if (dt > 0 && ((tr.f[q] ^ tr.f[n]) & tr.tpBit) === 0) {
        e = Math.min(rt - tn, EXTRAPOLATE);
        o.vx = (tr.x[n] - tr.x[q]) / dt; o.vy = (tr.y[n] - tr.y[q]) / dt; o.vz = (tr.z[n] - tr.z[q]) / dt;
      }
    }
    o.x = tr.x[n] + o.vx * e; o.y = tr.y[n] + o.vy * e; o.z = tr.z[n] + o.vz * e; o.yaw = tr.yaw[n]; o.pitch = tr.pitch[n]; o.a = n;
    if (rt - tn >= EXTRAPOLATE) o.vx = o.vy = o.vz = 0;
    o.vx /= STEP; o.vy /= STEP; o.vz /= STEP;
    return o;
  }
  let j = 0, a = n;
  while (j < tr.n - 1 && tr.t[a] > rt) a = tr.back(++j);
  o.a = a;
  if (tr.t[a] > rt || ((tr.f[a] ^ tr.f[tr.back(j - 1)]) & tr.tpBit) !== 0) {
    o.x = tr.x[a]; o.y = tr.y[a]; o.z = tr.z[a]; o.yaw = tr.yaw[a]; o.pitch = tr.pitch[a];
    return o;
  }
  const b = tr.back(j - 1), span = tr.t[b] - tr.t[a], k = (rt - tr.t[a]) / span;
  o.b = b; o.k = k;
  o.x = tr.x[a] + (tr.x[b] - tr.x[a]) * k; o.y = tr.y[a] + (tr.y[b] - tr.y[a]) * k; o.z = tr.z[a] + (tr.z[b] - tr.z[a]) * k;
  o.yaw = tr.yaw[a] + wrap(tr.yaw[b] - tr.yaw[a]) * k; o.pitch = tr.pitch[a] + (tr.pitch[b] - tr.pitch[a]) * k;
  o.vx = (tr.x[b] - tr.x[a]) / span / STEP; o.vy = (tr.y[b] - tr.y[a]) / span / STEP; o.vz = (tr.z[b] - tr.z[a]) / span / STEP;
  return o;
}

/** What the store keeps of a connection: who it is, the host's clock as estimated here, and the entities by wire id. */
class Net {
  slot = 0; dim = 0;
  /** Newest snapshot tick, and the header of that snapshot. */
  last = -1; head: Snapshot | null = null;
  /** Estimate of the host's tick, never lowered; and the moment drawn, set by each netTick. */
  est = 0; rt = 0;
  /** Arrivals of the last 2 s: when, at which tick, and how far each was off the spacing of the ticks. */
  readonly offs: { ms: number; off: number }[] = []; readonly devs: { ms: number; dev: number }[] = [];
  prevMs = -1; prevTick = -1;
  /** Half the measured round trip, in ticks. */
  half = 0;
  readonly mobs = new Map<number, MobTrack>(); readonly players = new Map<number, PlayerTrack>();
  readonly projs = new Map<number, ProjView>(); readonly drops = new Map<number, DropView>();
  /** The block each other player digs, by slot, from `dg`: kept apart from the tracks, since the event can come before the body. */
  readonly digs = new Map<number, { x: number; y: number; z: number }>();
  constructor(readonly local: boolean) {}
}

export class EntityStore implements Bodies, Ghosts {
  readonly mobs: MobView[] = [];
  /** Other players, filled from snapshots once connected. */
  readonly players: PlayerView[] = [];
  readonly projs: ProjView[] = [];
  readonly drops: DropView[] = [];
  readonly mobRender: MobRender;
  readonly dropRender: DropRender;
  readonly playerRender: PlayerRender;
  /** What the roster says of a slot: name, held item, armour. Set by whoever keeps the roster; without it bodies are bare. */
  info: (slot: number) => PlayerInfo | undefined = () => undefined;
  /** The client's clock in milliseconds: what snapshot arrivals and round trips are timed with. */
  clock: () => number = () => performance.now();
  private net: Net | null = null;
  /** Places a boss has marked for a strike: owner id, x, z, seconds left, initial duration, and whether it arrived during this tick. */
  private marks: { id: number; x: number; z: number; t: number; t0: number; fresh: boolean }[] = [];
  private beamRingT = 0;
  private diveBoltT = 0;
  private lanceRingT = 0;

  constructor(private g: EntityHost, models: ItemModels) {
    this.mobRender = new MobRender(g); this.dropRender = new DropRender(models); this.playerRender = new PlayerRender(models);
  }
  /** The view of the player in `slot`, while one is in view. */
  player(slot: number): PlayerView | null { const tr = this.net?.players.get(slot); return tr ? tr.v : null; }
  /** A creature in view, by its id. */
  mob(id: number): MobView | null { const tr = this.net?.mobs.get(id); return tr ? tr.v : null; }

  /** The first boss in view, for the boss bar and the music. */
  /** One of the eight in view: a creature with the boss extension whose def is one of them (docs/rpg/DESIGN.md 8.2). */
  boss(): MobView | null { for (const m of this.mobs) if (m.active && m.boss && m.def.boss) return m; return null; }
  /** Older animals in view (8.2, Its bar). */
  elder(): MobView[] { const l: MobView[] = []; for (const m of this.mobs) if (m.active && m.def.elder) l.push(m); return l; }
  /** A creature left view (the step 5 mirrors forget its states). */
  onGone: ((id: number) => void) | null = null;
  get mobCount(): number { let n = 0; for (const m of this.mobs) if (m.active) n++; return n; }
  get projCount(): number { let n = 0; for (const p of this.projs) if (p.active) n++; return n; }
  get dropCount(): number { let n = 0; for (const d of this.drops) if (d.active) n++; return n; }

  /** The view work of one tick: corpses, continuous emitters, mark flicker, trails, drop light. */
  private effects(dt: number): void {
    const g = this.g, w = g.world, ps = g.particles, R = Math.random;
    if (this.beamRingT > 0) this.beamRingT -= dt;
    if (this.diveBoltT > 0) this.diveBoltT -= dt;
    if (this.lanceRingT > 0) this.lanceRingT -= dt;
    this.mobRender.tickCorpses(dt);
    for (const v of this.mobs) {
      if (!v.active) continue;
      const d = v.def, b = v.boss;
      if (b && d.boss && w.ready(Math.floor(v.px), Math.floor(v.pz))) {
        // entrance: dust kicks up round a walking or burrowing boss while it grows in
        if (v.age < 1.4 && d.boss.move !== 'hover' && d.boss.move !== 'fly') for (let i = 0; i < 4; i++) { const an = R() * 6.283, r = v.hw * (0.6 + R() * 0.8); ps.spawn(v.px + Math.cos(an) * r, v.py + 0.1, v.pz + Math.sin(an) * r, Math.cos(an) * 2, 1 + R() * 2, Math.sin(an) * 2, 0.8, 0.22, 0xc8b89a, 0, 3); }
        const f = b.fxm, cx = v.px, cz = v.pz;
        if (f & FXM.weaveDust) { const gy = groundY(w, cx, cz, g.player.y + 10); if (R() < dt * 14) ps.spawn(cx, gy + 0.1, cz, (R() - 0.5) * 3, 2 + R() * 2, (R() - 0.5) * 3, 0.6, 0.16, 0xe4d39a, 0, 10); }
        if (f & FXM.telegraph && (ps.alive ?? 0) < 2500 && R() < dt * 40) { const an = R() * 6.283, r = v.hw + 1.5; ps.spawn(cx + Math.cos(an) * r, v.py + R() * v.h, cz + Math.sin(an) * r, -Math.cos(an) * 3, 0.5, -Math.sin(an) * 3, 0.4, 0.14, telegraphColor(b.kind, d.key), 1, 0); }
        // 3D charge dash-corridor telegraph runway (hugs floor for grounded bosses, aims true 3D dive vector for flyers/hoverers)
        if (b.kind === 'charge' && b.wind > 0.05 && b.pose > 0.25 && v.open < 0.45) {
          const spec = d.boss;
          let dx = b.ax, dy = b.ay, dz = b.az;
          if (Math.hypot(dx, dy, dz) < 0.05) { dx = Math.sin(v.ry); dy = 0; dz = Math.cos(v.ry); }
          const laneLen = spec?.move === 'fly' ? 32 : 24;
          const laneW = Math.max(2.4, v.hw * 2.1);
          const laneCol = BOSS_BOLT_COL[d.key] ?? 0xff5a3a;
          if (spec?.move === 'walk') {
            if (Math.hypot(dx, dz) < 0.05) { dx = Math.sin(v.ry); dz = Math.cos(v.ry); }
            const gy = floorNear(w, v.x, v.z, v.y);
            g.gfx.bossVfx?.dashLane?.(v.x, gy, v.z, dx, 0, dz, laneLen, laneW, laneCol, b.wind);
          } else {
            g.gfx.bossVfx?.dashLane?.(v.x, v.y + v.h * 0.45, v.z, dx, dy, dz, laneLen, laneW, laneCol, b.wind);
          }
        }
        // 3D slam landing-zone reticle with expanding inner fill-disc synced to impact windup
        if (b.kind === 'slam' && b.wind > 0.05 && b.pose > 0.25) {
          const lx = v.x + b.ax * 24, lz = v.z + b.az * 24;
          const rad = b.ay > 0.05 ? b.ay * 16 : Math.max(6, v.hw * 4);
          const gy = floorNear(w, lx, lz, g.player.y);
          g.gfx.bossVfx?.slamZone?.(lx, gy, lz, rad, BOSS_BOLT_COL[d.key] ?? 0xffb03a, b.wind);
        }
        // Cyclone / sandstorm sinkhole / lightning tempest vortex funnel + boss-themed inward-swirling particles
        if (b.kind === 'vortex' && b.pose > 0.2) {
          const gy = floorNear(w, v.x, v.z, g.player.y);
          const vRad = Math.max(10, b.ay * 24);
          const isMaw = d.key === 'b_maw', isRegent = d.key === 'b_regent', isHarrier = d.key === 'b_harrier';
          const vCol = isMaw ? 0xff8c24 : isRegent ? 0xfff0a0 : isHarrier ? 0xffc64a : (BOSS_BOLT_COL[d.key] ?? 0xffb84a);
          const vAcc = isMaw ? 0xe4c686 : isRegent ? 0x7aa4f6 : 0xe4c686;
          g.gfx.bossVfx?.vortex?.(v.x, gy, v.z, vRad, vCol, Math.max(b.wind, 0.35));
          const alive = ps.alive ?? 0;
          if (alive < 2500) {
            const cnt = alive < 1800 ? 4 : 2;
            for (let i = 0; i < cnt; i++) {
              if (R() > dt * 52) continue;
              const an = R() * TAU;
              const rr = vRad * (0.35 + R() * 0.65);
              const ex = v.x + Math.cos(an) * rr, ez = v.z + Math.sin(an) * rr;
              const ey = gy + (isMaw ? 0.18 + R() * 3.8 : 0.3 + R() * 6.5);
              const swirl = (isRegent ? 11.0 : 9.5) + R() * 5.5, pull = (isMaw ? 5.6 : 4.2) + R() * 3.0;
              const vx = -Math.sin(an) * swirl - Math.cos(an) * pull;
              const vz = Math.cos(an) * swirl - Math.sin(an) * pull;
              const vy = isMaw ? 1.4 + R() * 3.2 : 3.2 + R() * 5.2;
              const bright = R() < (isRegent ? 0.55 : 0.45);
              const glow = isRegent ? 1 : bright ? 1 : 0.25;
              ps.spawn(ex, ey, ez, vx, vy, vz, 0.55 + R() * 0.35, 0.16 + R() * 0.10, bright ? vCol : vAcc, glow, isMaw ? 0.8 : -1.2);
            }
            if (isMaw && alive < 2300) {
              // crisp ground-hugging magma-amber swirl sparks skimming the desert floor into Maruhar's burrow sinkhole
              const sCnt = alive < 1800 ? 2 : 1;
              for (let i = 0; i < sCnt; i++) {
                if (R() > dt * 44) continue;
                const an = R() * TAU;
                const rr = vRad * (0.22 + R() * 0.72);
                const sx = v.x + Math.cos(an) * rr, sz = v.z + Math.sin(an) * rr;
                const sgy = floorNear(w, sx, sz, gy);
                const swirl = 12.0 + R() * 6.0, pull = 6.5 + R() * 4.0;
                ps.spawn(sx, sgy + 0.15 + R() * 0.55, sz, -Math.sin(an) * swirl - Math.cos(an) * pull, 0.5 + R() * 1.4, Math.cos(an) * swirl - Math.sin(an) * pull, 0.36 + R() * 0.22, 0.12 + R() * 0.06, R() < 0.62 ? 0xff8c24 : 0xe4c686, 1, 1.4);
              }
            } else if (isRegent && alive < 2300) {
              // crisp electric arc crackle particles snapping across Jīmūt's lightning tempest funnel
              const aCnt = alive < 1800 ? 2 : 1;
              for (let i = 0; i < aCnt; i++) {
                if (R() > dt * 46) continue;
                const an = R() * TAU;
                const hFrac = R();
                const rr = vRad * (0.24 + hFrac * 0.46);
                const ax = v.x + Math.cos(an) * rr, az = v.z + Math.sin(an) * rr;
                const ay = gy + 0.6 + hFrac * 8.2;
                const arcSpd = 14 + R() * 10;
                const col = R() < 0.28 ? 0xffffff : R() < 0.66 ? 0xfff0a0 : 0x7aa4f6;
                ps.spawn(ax, ay, az, -Math.sin(an) * arcSpd + (R() - 0.5) * 6, (R() - 0.42) * 8.5, Math.cos(an) * arcSpd + (R() - 0.5) * 6, 0.16 + R() * 0.12, 0.11 + R() * 0.05, col, 1, 0);
              }
            }
          }
        }
        // Gravitational singularity black hole / mycelial spore-inhalation well + high-speed inward-sucking streaks
        if (b.kind === 'gravityWell' && b.pose > 0.2 && b.wind > 0.05) {
          const isSpore = d.key === 'b_sporemother';
          const sCol = isSpore ? 0x4ae6b8 : d.key === 'b_abyssal' ? 0xd82a7a : (BOSS_BOLT_COL[d.key] ?? 0xd82a7a);
          const sAcc = isSpore ? 0xc07bff : 0x8c2cff;
          const sHot = isSpore ? 0xd8fff2 : 0xffe4ff;
          const coreY = v.y + v.h * 0.5;
          g.gfx.bossVfx?.singularity?.(v.x, coreY, v.z, 2.2 + b.wind * 1.4, sCol, b.wind);
          const alive = ps.alive ?? 0;
          if (alive < 2500) {
            const streaks = alive < 1800 ? 4 : 2;
            for (let i = 0; i < streaks; i++) {
              if (R() > dt * 56) continue;
              const an = R() * TAU, el = (R() - 0.32) * 1.15, ce = Math.cos(el);
              const r = 12.0 + R() * 3.2;
              const ox = Math.cos(an) * ce * r, oy = Math.sin(el) * r * 0.65, oz = Math.sin(an) * ce * r;
              const len = Math.hypot(ox, oy, oz) || 1;
              const spd = 24 + b.wind * 16;
              const col = R() < 0.22 ? sHot : R() < 0.6 ? sCol : sAcc;
              ps.spawn(v.x + ox, coreY + oy, v.z + oz, (-ox / len) * spd, (-oy / len) * spd, (-oz / len) * spd, 0.38 + R() * 0.14, 0.15 + R() * 0.08, col, 1, 0);
            }
          }
        }
        // Void Rifts / nocturnal eclipse-crescent tears: jagged 3D dimensional tear slash-plane anchored on the player along slash yaw
        if (b.kind === 'voidRifts' && b.pose > 0.2 && b.wind > 0.05) {
          const isHart = d.key === 'b_hart';
          const rCol = isHart ? 0xc864f8 : d.key === 'b_abyssal' ? 0xd82a7a : (BOSS_BOLT_COL[d.key] ?? 0xd82a7a);
          const rAcc = isHart ? 0xfff0d4 : 0xffe0ff;
          const yaw = Math.atan2(b.ax, b.az);
          const rgy = floorNear(w, g.player.x, g.player.z, g.player.y);
          g.gfx.bossVfx?.rift?.(g.player.x, rgy, g.player.z, yaw, 14, rCol, b.wind);
          if ((ps.alive ?? 0) < 2500 && R() < dt * 42) {
            const sOff = (R() - 0.5) * 13 * (0.25 + b.wind * 0.75);
            const sx = g.player.x + Math.sin(yaw) * sOff, sz = g.player.z + Math.cos(yaw) * sOff;
            ps.spawn(sx, rgy + 1.4 + R() * 1.8, sz, (R() - 0.5) * 3.5, (R() - 0.5) * 3.0, (R() - 0.5) * 3.5, 0.26 + R() * 0.14, 0.12 + R() * 0.06, R() < 0.4 ? rAcc : rCol, 1, 0);
          }
        }
        // Lance Wall: boss-themed floating lance-spawn sparkles in an overhead crescent arc around the player + subtle ring
        if (b.kind === 'lanceWall' && b.wind > 0.05 && b.pose > 0.2) {
          const lCol = BOSS_BOLT_COL[d.key] ?? 0x6af4ff;
          const lAcc = d.key === 'b_warden' ? 0xd8b44a : d.key === 'b_luminarch' ? 0x5ab8ff : 0xffe680;
          if (this.lanceRingT <= 0) {
            this.lanceRingT = 0.38;
            g.gfx.bossVfx?.ring?.(g.player.x, g.player.y + 4.2, g.player.z, 7.5 + b.wind * 2.5, lCol, 0.36);
          }
          const alive = ps.alive ?? 0;
          if (alive < 2500) {
            const baseYaw = Math.atan2(v.x - g.player.x, v.z - g.player.z);
            const sparks = alive < 1800 ? 3 : 2;
            for (let i = 0; i < sparks; i++) {
              if (R() > dt * 48) continue;
              const arc = baseYaw + (R() - 0.5) * 2.35;
              const r = 5.5 + R() * 3.2;
              const sx = g.player.x + Math.sin(arc) * r, sy = g.player.y + 3.4 + R() * 2.4, sz = g.player.z + Math.cos(arc) * r;
              const col = R() < 0.38 ? lAcc : R() < 0.78 ? lCol : 0xffffff;
              ps.spawn(sx, sy, sz, (R() - 0.5) * 1.4, -0.6 + R() * 1.8, (R() - 0.5) * 1.4, 0.34 + R() * 0.18, 0.14 + R() * 0.07, col, 1, -0.6);
            }
          }
        }
        // Cross Grid: crisp geometric lattice focus sparks around the casting boss
        if (b.kind === 'crossGrid' && b.wind > 0.05 && b.pose > 0.2 && (ps.alive ?? 0) < 2500 && R() < dt * 36) {
          const gCol = BOSS_BOLT_COL[d.key] ?? 0x6af4ff;
          const gAcc = d.key === 'b_warden' ? 0xd8b44a : d.key === 'b_luminarch' ? 0x5ab8ff : 0xfff4c0;
          const axis = (R() * 4) | 0, dist = 2.0 + R() * 5.0;
          const gx = cx + (axis === 0 ? dist : axis === 1 ? -dist : 0);
          const gz = cz + (axis === 2 ? dist : axis === 3 ? -dist : 0);
          ps.spawn(gx, v.py + v.h * 0.55 + (R() - 0.5) * 1.2, gz, (cx - gx) * 0.8, 0.6 + R() * 1.2, (cz - gz) * 0.8, 0.32, 0.13, R() < 0.42 ? gAcc : gCol, 1, 0);
        }
        // Judgement Pillars & Solar Orbital: blazing solar flares (Sūryānt) or regal kept-light flares from monolith arms & crown ring (Nihān)
        if ((b.kind === 'judgementPillars' || b.kind === 'solarOrbital') && b.pose > 0.2 && (ps.alive ?? 0) < 2500) {
          const isSov = d.key === 'b_sovereign';
          const rx = Math.cos(v.ry), rz = -Math.sin(v.ry);
          const armSpan = Math.max(isSov ? 1.35 : 1.2, v.hw * (isSov ? 1.28 : 1.15) * v.scale);
          const armY = v.py + v.h * (isSov ? 0.78 : 0.88) * v.scale;
          const haloY = v.py + v.h * (isSov ? 1.06 : 1.14) * v.scale;
          const haloR = Math.max(isSov ? 1.45 : 1.3, v.hw * (isSov ? 1.45 : 1.35) * v.scale);
          const fHot = isSov ? 0xfff6d2 : 0xfffbe0;
          const fMid = isSov ? 0xffd27a : 0xffc83c;
          const fDeep = isSov ? 0xe8a838 : 0xff7a18;
          const sparks = (ps.alive ?? 0) < 1800 ? 4 : 2;
          for (let i = 0; i < sparks; i++) {
            if (R() > dt * 54) continue;
            const col = R() < 0.36 ? fHot : R() < 0.78 ? fMid : fDeep;
            if (i < 2) {
              const side = i === 0 ? 1 : -1;
              const px = cx + rx * armSpan * side + (R() - 0.5) * 0.5;
              const pz = cz + rz * armSpan * side + (R() - 0.5) * 0.5;
              ps.spawn(px, armY + (R() - 0.5) * 0.5, pz, rx * side * (1.8 + R() * 2.4) + (R() - 0.5) * 1.8, 3.8 + R() * 6.5, rz * side * (1.8 + R() * 2.4) + (R() - 0.5) * 1.8, 0.42 + R() * 0.22, 0.16 + R() * 0.08, col, 1, -2.0);
            } else {
              const an = R() * TAU;
              const px = cx + Math.cos(an) * haloR, pz = cz + Math.sin(an) * haloR;
              ps.spawn(px, haloY + (R() - 0.5) * 0.4, pz, Math.cos(an) * (2.6 + R() * 3.4), 2.5 + R() * 5.2, Math.sin(an) * (2.6 + R() * 3.4), 0.48 + R() * 0.24, 0.17 + R() * 0.08, col, 1, -1.6);
            }
          }
        }
        if (f & FXM.chargeDust && R() < dt * 40) ps.spawn(cx, v.py + 0.2, cz, (R() - 0.5) * 4, 2, (R() - 0.5) * 4, 0.5, 0.18, 0xc8c0b0, 0, 8);
        // Jīmūt & Vāyuha supersonic dive: periodic sky-to-ground 3D lightning / golden sand-lightning bolts cracking behind their wake
        if ((d.key === 'b_regent' || d.key === 'b_harrier') && b.kind === 'charge' && v.open > 0.55 && this.diveBoltT <= 0) {
          this.diveBoltT = d.key === 'b_harrier' ? 0.18 : 0.22;
          const wLen = Math.hypot(b.ax, b.az) || 1;
          const wx = cx - (b.ax / wLen) * 1.4 + (R() - 0.5) * 1.2;
          const wz = cz - (b.az / wLen) * 1.4 + (R() - 0.5) * 1.2;
          const wgy = floorNear(w, wx, wz, g.player.y);
          const wakeCol = BOSS_BOLT_COL[d.key] ?? 0xfff0a0;
          g.gfx.bossVfx?.bolt(wx, wgy, wz, wakeCol, 30, 0.72, 0.36);
          g.gfx.bossVfx?.ring(wx, wgy + 0.15, wz, 3.2, wakeCol, 0.32);
        }
        // Arena floor-hazard sync (FXM.floorHazard bit 32): sustained 22-block glowing floor-lava / seam-light / void-rift disc + rising warning embers
        if (f & FXM.floorHazard) {
          const gy = floorNear(w, v.x, v.z, g.player.y);
          const hCol = d.key === 'b_abyssal' ? 0xd82a6a : d.key === 'b_sovereign' ? 0xffc84a : 0xff8a1a;
          const hAcc = d.key === 'b_abyssal' ? 0x7a1aff : d.key === 'b_sovereign' ? 0xfff4c8 : 0xfff0a0;
          g.gfx.bossVfx?.hazard?.(v.x, gy, v.z, 22, hCol, hAcc);
          const alive = ps.alive ?? 0;
          if (alive < 2500) {
            const embers = alive < 1800 ? 4 : 2;
            for (let i = 0; i < embers; i++) {
              if (R() > dt * 50) continue;
              const an = R() * TAU;
              const rr = R() < 0.25 ? 20.5 + R() * 1.6 : Math.sqrt(R()) * 21.4;
              const ex = v.x + Math.cos(an) * rr, ez = v.z + Math.sin(an) * rr;
              const egy = floorNear(w, ex, ez, gy);
              ps.spawn(ex, egy + 0.15, ez, (R() - 0.5) * 1.4, 2.8 + R() * 4.8, (R() - 0.5) * 1.4, 0.55 + R() * 0.4, 0.16 + R() * 0.1, R() < 0.36 ? hAcc : hCol, 1, -1.8);
            }
          }
        }
        if (f & FXM.sight) {
          const cy = v.py + (d.boss.cast ?? v.h * 0.6);
          const [, , sightCol] = beamPalette(d.key);
          const count = beamCount(b.phase, d.key);
          const dl = Math.hypot(b.ax, b.ay, b.az) || 1;
          const bx = b.ax / dl, by = b.ay / dl, bz = b.az / dl;
          const rate = count >= 6 ? 6 : count >= 4 ? 8 : count === 2 ? 12 : 16;
          for (let bi = 0; bi < count; bi++) {
            const ang = (bi / count) * TAU, ca = Math.cos(ang), sa = Math.sin(ang);
            const dx = bx * ca - bz * sa, dz = bx * sa + bz * ca;
            for (let i = 1; i < 12; i++) if (R() < dt * rate) ps.spawn(cx + dx * i * 1.8, cy + by * i * 1.8, cz + dz * i * 1.8, 0, 0, 0, 0.22, 0.11, sightCol, 1, 0);
          }
          if (R() < dt * 45) {
            const an = R() * TAU, el = (R() - 0.5) * 2.2, r = 1.6 + R() * 1.0;
            ps.spawn(cx + Math.cos(an) * r, cy + el, cz + Math.sin(an) * r, -Math.cos(an) * 4.5, -el * 2.8, -Math.sin(an) * 4.5, 0.28, 0.13, sightCol, 1, 0);
          }
        }
        // active 3D laser beam sizzling impact sparks, muzzle crackle & periodic BossVfx energy ring
        if (b.kind === 'beam' && b.wind >= 0.92 && b.pose > 0.4 && !(f & FXM.sight)) {
          const cy = v.py + (d.boss.cast ?? v.h * 0.6);
          const [outerCol, accentCol] = beamPalette(d.key);
          if (this.beamRingT <= 0) {
            this.beamRingT = 0.35;
            g.gfx.bossVfx?.ring(cx, cy, cz, 4.4 + b.phase * 1.1, outerCol, 0.38);
          }
          if ((ps.alive ?? 0) < 2500) {
            const count = beamCount(b.phase, d.key);
            const dl = Math.hypot(b.ax, b.ay, b.az) || 1;
            const bx = b.ax / dl, by = b.ay / dl, bz = b.az / dl;
            for (let bi = 0; bi < count; bi++) {
              const ang = (bi / count) * TAU, ca = Math.cos(ang), sa = Math.sin(ang);
              const dx = bx * ca - bz * sa, dy = by, dz = bx * sa + bz * ca;
              raycast(w, cx, cy, cz, dx, dy, dz, 38, beamRay, false, true);
              const len = beamRay.hit ? beamRay.dist : 38;
              const ex = cx + dx * len, ey = cy + dy * len, ez = cz + dz * len;
              const sparks = beamRay.hit ? (count >= 4 ? 2 : 4) : (count >= 4 ? 1 : 2);
              for (let i = 0; i < sparks; i++) {
                const col = i === 0 ? 0xffffff : i === 1 ? outerCol : accentCol;
                ps.spawn(ex + (R() - 0.5) * 0.4, ey + (R() - 0.5) * 0.4, ez + (R() - 0.5) * 0.4,
                  -dx * (2 + R() * 4) + (R() - 0.5) * 7, 2.5 + R() * 6, -dz * (2 + R() * 4) + (R() - 0.5) * 7,
                  0.3 + R() * 0.22, 0.13 + R() * 0.06, col, 1, 10);
              }
              if (R() < dt * (count >= 6 ? 12 : count >= 4 ? 16 : 36)) ps.spawn(cx + (R() - 0.5) * 0.6, cy + (R() - 0.5) * 0.6, cz + (R() - 0.5) * 0.6, dx * 6 + (R() - 0.5) * 3, dy * 6 + (R() - 0.5) * 3, dz * 6 + (R() - 0.5) * 3, 0.25, 0.14, outerCol, 1, 0);
            }
          }
        }
        if (f & FXM.burrowDust) { const gy = groundY(w, cx, cz, g.player.y + 10); if (R() < dt * 60) ps.spawn(cx + (R() - 0.5) * 2, gy + 0.1, cz + (R() - 0.5) * 2, 0, 3, 0, 0.5, 0.2, 0xe4d39a, 0, 9); }
      }
      // shades come apart in direct sun
      if ((d.key === 'gloomshade' || d.key === 'moonspawn') && v.hurt > 0 && g.gfx.dayAmt > 0.75 && DIMS[g.dim].hasSky && (w.getLight(Math.floor(v.x), Math.floor(v.y + 1), Math.floor(v.z)) >> 4) >= 14 && R() < dt * 20) ps.spawn(v.x, v.y + R() * v.h, v.z, 0, 1.5, 0, 0.6, 0.12, 0x5a4a8a, 0.3, -1);
    }
    // marked ground flickers until its strike falls, intensifying as impact nears and detonating a sky-to-ground 3D bolt
    for (let i = 0; i < this.marks.length; i++) {
      const k = this.marks[i];
      if (k.fresh) { k.fresh = false; continue; }
      k.t -= dt;
      const u = 1 - Math.max(0, Math.min(1, k.t / k.t0));
      const gy = floorNear(w, k.x, k.z, g.player.y);
      if ((ps.alive ?? 0) < 2500 && R() < dt * (26 + 44 * u)) {
        ps.spawn(k.x + (R() - 0.5) * 1.2, gy + 0.12, k.z + (R() - 0.5) * 1.2, 0, 3.2 + u * 5.5, 0, 0.36, 0.12 + 0.05 * u, u > 0.7 ? 0xffe870 : 0xff4a2a, 1, -1);
      }
      if (k.t <= 0) {
        const ownerKey = this.mob(k.id)?.def.key ?? this.boss()?.def.key;
        const boltCol = (ownerKey && BOSS_BOLT_COL[ownerKey]) || 0xffe870;
        g.gfx.bossVfx?.bolt(k.x, gy, k.z, boltCol, 34, 0.85, 0.45);
        g.gfx.bossVfx?.ring(k.x, gy + 0.15, k.z, 3.8, boltCol, 0.38);
        this.marks.splice(i, 1);
        i--;
      }
    }
    // projectile trails: richer glowing sparkles/ribbons for boss shots, capped cleanly for locked 60 fps
    for (const p of this.projs) {
      if (!p.active) continue;
      const d = p.def, tr = d.trail;
      if (tr === undefined) continue;
      if (BOSS_PROJS.has(d)) {
        const alive = ps.alive ?? 0;
        if (alive >= 2500) continue;
        const rate = alive < 1800 ? 60 : 30;
        if (R() < dt * rate) {
          const rx = p.x - p.vx * 0.018, ry = p.y - p.vy * 0.018, rz = p.z - p.vz * 0.018;
          ps.spawn(rx + (R() - 0.5) * 0.16, ry + (R() - 0.5) * 0.16, rz + (R() - 0.5) * 0.16,
            (R() - 0.5) * 1.2, (R() - 0.5) * 1.2, (R() - 0.5) * 1.2,
            0.34 + R() * 0.14, d.size * (0.44 + R() * 0.24), tr, Math.max(0.85, d.glow), 0);
          if (alive < 2100 && (BRIGHT_PROJS.has(d) ? R() < 0.65 : R() < 0.38)) {
            ps.spawn(p.x + (R() - 0.5) * 0.22, p.y + (R() - 0.5) * 0.22, p.z + (R() - 0.5) * 0.22,
              (R() - 0.5) * 1.8, (R() - 0.5) * 1.8, (R() - 0.5) * 1.8,
              0.24 + R() * 0.12, d.size * 0.34, R() < 0.4 ? 0xffffff : d.color, 1, 0);
          }
        }
      } else if (R() < dt * 30) {
        ps.spawn(p.x, p.y, p.z, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6, 0.35, d.size * 0.5, tr, d.glow, 0);
      }
    }
    for (const v of this.drops) {
      if (!v.active) continue;
      const l = w.getLight(Math.floor(v.x), Math.floor(v.y + 0.3), Math.floor(v.z));
      v.light.set((l >> 4) / 15, (l & 15) / 15, 0, 0);
    }
  }

  /** Take creatures and players from the session's snapshots, and projectiles and drops from its `fx`. The store is
   *  then filled by netTick, once a tick. */
  connect(s: Session): void {
    const net = this.net = new Net(s.local);
    s.onSnapshot((b) => { const snap = decodeSnapshot(b); if (snap) this.onSnapshot(snap); });
    // the welcome's tick starts the estimate; only snapshot arrivals move it, since the welcome may have waited for storage
    s.on('welcome', (m) => { this.clearNet(); net.slot = m.you.slot; net.dim = m.dim; net.last = -1; net.head = null; net.offs.length = net.devs.length = 0; net.prevMs = -1; net.est = m.tick; });
    s.on('tp', (m) => { if (m.dim !== net.dim) { this.clearNet(); net.dim = m.dim; } });
    s.on('pl', (m) => { if (m.del) for (const slot of m.del) { net.digs.delete(slot); const tr = net.players.get(slot); if (tr) { tr.v.active = false; net.players.delete(slot); } } });
    s.on('rtt', (m) => { const rt = this.clock() - m.c; if (rt >= 0 && rt < 10000) net.half = net.half ? net.half + (rt * TPMS / 2 - net.half) * 0.25 : rt * TPMS / 2; });
    s.on('fx', (m) => { for (const ev of m.l) this.onWireFx(ev); });
  }

  /** Ticks the drawn moment lies behind the host's (4.4): fixed on a local transport, else twice the snapshot spacing plus the
   *  95th percentile of how far arrivals have strayed from it over the last 2 s, within INTERP_MIN..INTERP_MAX. */
  get delay(): number {
    const net = this.net;
    if (!net || net.local) return INTERP_LOCAL;
    const d = net.devs.map((q) => q.dev).sort((a, b) => a - b), j = d.length ? d[Math.max(0, Math.ceil(d.length * 0.95) - 1)] : 0;
    return Math.min(INTERP_MAX, Math.max(INTERP_MIN, 2 * SNAP_EVERY + j));
  }
  /** The host's tick as estimated now: from the least delayed arrival of the last 2 s and half the round trip; never lower than before. */
  serverTick(now = this.clock()): number {
    const net = this.net;
    if (!net) return 0;
    let off = -Infinity;
    for (const q of net.offs) if (q.off > off) off = q.off;
    if (off > -Infinity) net.est = Math.max(net.est, now * TPMS + off + net.half);
    return net.est;
  }
  /** The moment creatures and players were last placed at, in host ticks. */
  get renderTick(): number { return this.net ? this.net.rt : 0; }
  /** The receiver's own state from the newest snapshot. */
  get head(): Snapshot | null { return this.net ? this.net.head : null; }

  private onSnapshot(s: Snapshot): void {
    const net = this.net!, now = this.clock();
    if (s.tick < net.last) return;
    if (s.tick === net.last) {
      // the host's clock stands still (a solo world behind a loading screen): its tick is this one now, whatever the
      // estimate had run on to, and the arrivals before this one say nothing of when it will move again
      net.offs.length = 0; net.offs.push({ ms: now, off: s.tick - now * TPMS });
      net.devs.length = 0; net.prevMs = now; net.prevTick = s.tick;
      net.est = s.tick; net.head = s;
      return;
    }
    // timing: the arrival's offset from the host's clock, and its spacing against the spacing of the ticks
    net.offs.push({ ms: now, off: s.tick - now * TPMS });
    if (net.prevMs >= 0) net.devs.push({ ms: now, dev: Math.abs((now - net.prevMs) * TPMS - (s.tick - net.prevTick)) });
    net.prevMs = now; net.prevTick = s.tick;
    while (net.offs.length > 1 && net.offs[0].ms < now - WINDOW_MS) net.offs.shift();
    while (net.devs.length && net.devs[0].ms < now - WINDOW_MS) net.devs.shift();
    net.last = s.tick; net.head = s;
    for (const q of s.players) {
      if (q.slot === net.slot) continue;
      let tr = net.players.get(q.slot);
      if (!tr) { tr = new PlayerTrack(this.freePlayer()); Object.assign(tr.v, new PlayerView()); tr.v.active = true; tr.v.slot = q.slot; net.players.set(q.slot, tr); }
      tr.push(s.tick, q.x, q.y, q.z, q.yaw, q.pitch, q.flags, q.hp, q.dig, null);
      // a tick's fx come before its snapshot, so an unflagged digger has stopped, though the `dg` off reaches only DIG_R
      if (!(q.flags & PF_DIG)) net.digs.delete(q.slot);
    }
    for (const q of s.mobs) {
      const def = MOB_LIST[q.def];
      if (!def) continue;
      let tr = net.mobs.get(q.id);
      // an id can come back as something else once its creature is gone
      if (tr && tr.v.def !== def) { tr.v.active = false; net.mobs.delete(q.id); this.onGone?.(q.id); tr = undefined; }
      if (!tr) { tr = new MobTrack(this.freeMob()); this.initMob(tr.v, q.id, def, q.flags, q.boss); net.mobs.set(q.id, tr); }
      tr.push(s.tick, q.x, q.y, q.z, q.yaw, 0, q.flags, q.boss ? q.boss.hp : 0, 0, q.boss);
    }
    // gone from two snapshots in a row: out of view, with no corpse (a death comes as `md`)
    for (const [slot, tr] of net.players) if (tr.seen !== s.tick && ++tr.miss >= 2) { tr.v.active = false; net.players.delete(slot); }
    for (const [id, tr] of net.mobs) if (tr.seen !== s.tick && !tr.dying && ++tr.miss >= 2) { tr.v.active = false; net.mobs.delete(id); this.onGone?.(id); }
  }

  private freeMob(): MobView { for (const v of this.mobs) if (!v.active) return v; const v = new MobView(); this.mobs.push(v); return v; }
  private freePlayer(): PlayerView { for (const v of this.players) if (!v.active) return v; const v = new PlayerView(); this.players.push(v); return v; }
  private freeProj(): ProjView { for (const v of this.projs) if (!v.active) return v; const v = new ProjView(); this.projs.push(v); return v; }
  private freeDrop(): DropView { for (const v of this.drops) if (!v.active) return v; const v = new DropView(); this.drops.push(v); return v; }

  private initMob(v: MobView, id: number, def: MobDef, flags: number, b: SnapBoss | null): void {
    Object.assign(v, new MobView());
    v.active = true; v.id = id; v.def = def; v.hw = def.hw; v.h = def.h; v.hp = v.maxHp = def.hp;
    v.noclip = def.ai === 'minion' || (!!def.boss && def.boss.move !== 'walk');
    // a creature first seen when it is no longer new does not grow in again
    v.age = b ? b.age : flags & MF_FRESH ? 0 : 10;
  }

  /** Once a client tick: creatures and players placed at the moment drawn, projectiles and drops flown, effects. */
  netTick(dt: number): void {
    const net = this.net;
    if (!net) return;
    const rt = net.rt = this.serverTick() - this.delay;
    for (const [id, tr] of net.mobs) {
      if (tr.n) this.placeMob(tr, rt, dt);
      const d = tr.dying;
      if (d && rt >= d.at) {
        // the creature as it is drawn at the moment it died
        if (d.how === 1) {
          this.mobRender.corpse(tr.v);
          this.g.deathFx?.spawnFromMob(tr.v, this.g.dim);
        }
        tr.v.active = false; net.mobs.delete(id);
      }
    }
    for (const tr of net.players.values()) if (tr.n) this.placePlayer(tr, rt, dt);
    this.flyProjs(dt);
    this.flyDrops(dt);
    this.effects(dt);
  }

  private placeMob(tr: MobTrack, rt: number, dt: number): void {
    const v = tr.v, o = sample(tr, rt, pose), f = tr.f[o.a], vb0 = v.boss;
    const jump = !tr.placed || ((f ^ tr.lf) & MF_TP) !== 0;
    v.px = v.x; v.py = v.y; v.pz = v.z; v.pry = v.ry; v.popen = v.open;
    v.x = o.x; v.y = o.y; v.z = o.z; v.yaw = o.yaw;
    const fell = v.vy;
    v.vy = o.vy; v.moving = Math.hypot(o.vx, o.vz); v.anim += v.moving * dt * (vb0 || v.def.boss ? 0.9 : 2.4);
    v.ry += wrap(v.yaw - v.ry) * Math.min(1, dt * (v.def.boss ? 6 : 12));
    v.onGround = (f & MF_GROUND) !== 0;
    v.hurt = f & MF_HURT && !(tr.lf & MF_HURT) ? 0.22 : Math.max(0, v.hurt - dt);
    v.atk = f & MF_ATK && !(tr.lf & MF_ATK) ? 0.3 : Math.max(0, v.atk - dt);
    v.flee = f & MF_FLEE ? 1 : 0;
    v.age += dt;
    if (v.sq > 0) v.sq = Math.max(0, v.sq - dt * 6);
    if (fell < -4 && v.onGround) v.sq = 1;
    const b = tr.boss[o.a], bb = o.b >= 0 ? tr.boss[o.b] : null, k = o.k;
    if (b) {
      const mix = (key: 'wind' | 'strike' | 'pose' | 'aim' | 'rage' | 'open' | 'scale' | 'pitch' | 'roll'): number => (bb ? b[key] + (bb[key] - b[key]) * k : b[key]);
      const spec = v.def.boss;
      let vb = vb0;
      if (!vb) {
        const seg = spec?.segments ?? 0, segs = seg ? new Float32Array(seg * 3) : null;
        vb = v.boss = { phase: 0, kind: '', wind: 0, strike: 0, pose: 0, aim: 0, rage: 0, pitch: 0, roll: 0, spin: 0, ax: 0, ay: 0, az: 1, fxm: 0, segs, ppose: 0, pwind: 0, pstrike: 0, paim: 0, ppitch: 0, proll: 0, pspin: 0, psegs: segs ? new Float32Array(segs.length) : null };
      }
      vb.ppose = vb.pose; vb.pwind = vb.wind; vb.pstrike = vb.strike; vb.paim = vb.aim; vb.ppitch = vb.pitch; vb.proll = vb.roll; vb.pspin = vb.spin;
      if (vb.segs && vb.psegs) vb.psegs.set(vb.segs);
      vb.phase = b.phase; vb.kind = BOSS_KINDS[b.kind] ?? ''; vb.fxm = b.fxm; vb.ax = b.ax; vb.ay = b.ay; vb.az = b.az;
      // Strike counts DOWN from release. Interpolating up to the next pulse
      // would play recovery backwards and retrigger the swing on every tick.
      const beforeRelease = spec && bb && bb.strike > b.strike;
      vb.wind = beforeRelease ? b.wind : mix('wind');
      vb.strike = beforeRelease ? b.strike : mix('strike');
      vb.pose = beforeRelease ? b.pose : mix('pose');
      vb.aim = mix('aim'); vb.rage = mix('rage'); vb.pitch = mix('pitch'); vb.roll = mix('roll');
      vb.spin += dt * (spec?.spin ? spec.spin[0] + spec.spin[1] * vb.rage : 1);
      v.open = mix('open'); v.scale = mix('scale'); v.hp = b.hp; v.maxHp = b.maxHp;
      if (vb.segs) {
        followSegs(vb.segs, v.x, v.y, v.z);
        // a segment that has just been placed has nowhere to blend from
        if (vb.psegs) for (let i = 0; i < vb.segs.length; i += 3) if (vb.psegs[i] === 0 && vb.psegs[i + 1] === 0 && vb.psegs[i + 2] === 0) { vb.psegs[i] = vb.segs[i]; vb.psegs[i + 1] = vb.segs[i + 1]; vb.psegs[i + 2] = vb.segs[i + 2]; }
      }
    }
    if (jump) { v.px = v.x; v.py = v.y; v.pz = v.z; v.ry = v.pry = v.yaw; v.popen = v.open; if (v.boss && v.boss.segs && v.boss.psegs) v.boss.psegs.set(v.boss.segs); }
    tr.lf = f; tr.placed = true;
    if (this.g.world.ready(Math.floor(v.x), Math.floor(v.z))) this.mobRender.sampleLight(v, jump && v.ls < 0 ? 1 : Math.min(1, dt * 10));
  }

  private placePlayer(tr: PlayerTrack, rt: number, dt: number): void {
    const v = tr.v, o = sample(tr, rt, pose), f = tr.f[o.a], lf = tr.lf;
    const jump = !tr.placed || ((f ^ lf) & PF_TP) !== 0;
    v.px = v.x; v.py = v.y; v.pz = v.z; v.pyaw = v.yaw; v.ppitch = v.pitch; v.pby = v.by; v.pcrouch = v.crouch; v.plie = v.lie;
    v.x = o.x; v.y = o.y; v.z = o.z; v.yaw = o.yaw; v.pitch = o.pitch; v.moving = Math.hypot(o.vx, o.vz);
    v.flags = f; v.hp = tr.hp[o.a]; v.dig = tr.dig[o.a];
    v.anim += v.moving * dt * 2.0;
    // the body turns after the head: at once while walking, else only once the head has turned past 50 degrees
    const d = wrap(v.yaw - v.by), lim = v.moving > 0.4 ? 0 : 0.87;
    if (Math.abs(d) > lim) v.by += (d - Math.sign(d) * lim) * Math.min(1, dt * (v.moving > 0.4 ? 10 : 6));
    const seq = (f & PF_SWING_MASK) >> PF_SWING_SHIFT;
    if (v.swingSeq >= 0 && seq !== v.swingSeq) v.swing = SWING_T; else v.swing = Math.max(0, v.swing - dt);
    v.swingSeq = seq;
    v.hurt = f & PF_HURT && tr.placed && !(lf & PF_HURT) ? HURT_T : Math.max(0, v.hurt - dt);
    v.crouch += ((f & PF_SNEAK ? 1 : 0) - v.crouch) * Math.min(1, dt * 14);
    v.lie += ((f & PF_SLEEP ? 1 : 0) - v.lie) * Math.min(1, dt * 6);
    // the ease never reaches 0 by itself, and the pose holds the head and legs still while any lie is left
    if (!(f & PF_SLEEP) && v.lie < 1e-3) v.lie = 0;
    v.deadT = f & PF_DEAD ? (v.deadT < 0 ? 0 : v.deadT + dt) : -1;
    const dg = v.deadT < 0 && f & PF_DIG ? this.net!.digs.get(v.slot) : undefined;
    if (dg) { v.dgx = dg.x; v.dgy = dg.y; v.dgz = dg.z; } else { v.dgy = -1; v.chipT = 0; }
    // the sample that sets the water bit is where the fall into it ends, so the speed it came in at is the one before
    const fall = Math.max(-o.vy, v.fallV);
    v.fallV = -o.vy;
    if (jump) { v.px = v.x; v.py = v.y; v.pz = v.z; v.pyaw = v.yaw; v.ppitch = v.pitch; v.by = v.pby = v.yaw; v.crouch = v.pcrouch = f & PF_SNEAK ? 1 : 0; v.lie = v.plie = f & PF_SLEEP ? 1 : 0; }
    tr.lf = f; tr.placed = true;
    const w = this.g.world;
    if (!w.ready(Math.floor(v.x), Math.floor(v.z))) return;
    this.playerRender.sampleLight(w, v, jump && v.ls < 0 ? 1 : Math.min(1, dt * 10));
    if (v.dgy >= 0 && (v.chipT -= dt) <= 0) { v.chipT = CHIP_T; this.chips(v); }
    // into water falling: the splash the local body makes, scaled the same way by how hard it hit
    if (v.splashT > 0) v.splashT -= dt;
    if (f & PF_WATER && !(lf & PF_WATER) && !jump && fall > 3 && v.splashT <= 0) { v.splashT = 0.6; this.splash(v, fall); }
    // footsteps, once a stride, as the local body sounds its own
    const sn = Math.floor(v.anim / (STEP_LEN * 2.0) + 0.5);
    if (sn !== v.stepN) {
      v.stepN = sn;
      if (f & PF_GROUND && !(f & PF_WATER) && v.moving > 0.4 && !jump) {
        const below = w.getBlock(Math.floor(v.x), Math.floor(v.y - 0.2), Math.floor(v.z)), b = BLOCKS[below];
        if (below && b) this.g.audio.play('step_' + b.sound, f & PF_SNEAK ? 0.15 : 0.4, 1, [v.x, v.y, v.z]);
      }
    }
  }

  /** One dig tick of another player: its dig sound and three chips off the face of the block toward the digger. */
  private chips(v: PlayerView): void {
    const g = this.g, w = g.world, x = v.dgx, y = v.dgy, z = v.dgz, id = w.getBlock(x, y, z), b = BLOCKS[id];
    if (!id || !b) return;
    const ex = v.x - (x + 0.5), ey = v.y + 1.5 - (y + 0.5), ez = v.z - (z + 0.5), ax = Math.abs(ex), ay = Math.abs(ey), az = Math.abs(ez);
    const nx = ax >= ay && ax >= az ? Math.sign(ex) : 0, ny = !nx && ay >= az ? Math.sign(ey) : 0, nz = !nx && !ny ? Math.sign(ez) || 1 : 0;
    const l = w.getLight(x + nx, y + ny, z + nz), R = Math.random;
    g.audio.play('dig_' + b.sound, 0.5, 1, [x + 0.5, y + 0.5, z + 0.5]);
    for (let i = 0; i < 3; i++) g.particles.spawn(x + 0.5 + nx * 0.55 + (R() - 0.5) * 0.5, y + 0.5 + ny * 0.55 + (R() - 0.5) * 0.5, z + 0.5 + nz * 0.55 + (R() - 0.5) * 0.5,
      nx * 1.5 + (R() - 0.5) * 2, ny * 1.5 + R() * 2, nz * 1.5 + (R() - 0.5) * 2, 0.5, 0.12, tintOf(id), 0, 14, T_LAYER[id * 6], true, (l >> 4) / 15, (l & 15) / 15);
  }
  /** Another player landing in water at `fall` blocks per second. */
  private splash(v: PlayerView, fall: number): void {
    const g = this.g, w = g.world, R = Math.random, hard = Math.min(1, 0.25 + fall * 0.05), sy = Math.floor(v.y + 0.4) + 0.9, n = 6 + Math.round(hard * 10);
    const l = w.getLight(Math.floor(v.x), Math.floor(sy) + 1, Math.floor(v.z));
    g.audio.play('splash', hard, 1, [v.x, sy, v.z]);
    for (let i = 0; i < n; i++) g.particles.spawn(v.x + (R() - 0.5) * 0.6, sy, v.z + (R() - 0.5) * 0.6, (R() - 0.5) * 2.5, 1.5 + R() * 2.5, (R() - 0.5) * 2.5, 0.5, 0.09, 0xbfe4ff, 0, 14, -1, false, (l >> 4) / 15, (l & 15) / 15);
  }

  /** The entity events of a connection's `fx` (the rest are FxPlay's): projectiles and drops start, change and end here,
   *  a creature's removal waits for the moment drawn to reach it, and a boss's marks are kept to flicker. */
  onWireFx(ev: Fx): void {
    const net = this.net, g = this.g;
    if (!net) return;
    switch (ev[0]) {
      case 'ps': {
        const [, id, kind, x, y, z, vx, vy, vz, life, , cseq, grav] = ev;
        let v: ProjView | null = null;
        // the shooter's own shot takes the place of the stand-in it flew for that `fire`
        if (cseq) for (const q of this.projs) if (q.active && q.ghost === cseq) { v = q; break; }
        v = v ?? net.projs.get(id) ?? this.freeProj();
        v.active = true; v.id = id; v.ghost = 0; v.def = PROJECTILES[PROJ_KEYS[kind]] ?? PROJECTILES.arrow;
        v.x = v.px = x; v.y = v.py = y; v.z = v.pz = z; v.vx = vx; v.vy = vy; v.vz = vz; v.life = life; v.grav = grav ?? 1;
        net.projs.set(id, v);
        break;
      }
      case 'pe': {
        const v = net.projs.get(ev[1]);
        // one that has already ended here by itself has nothing left to show
        if (!v) return;
        net.projs.delete(ev[1]);
        if (ev[5]) this.impact(v, ev[2], ev[3], ev[4]);
        v.active = false;
        break;
      }
      case 'da': {
        const [, id, k, n, m, x, y, z, vx, vy, vz, delay] = ev;
        let v = net.drops.get(id);
        if (!v || v.k !== k) {
          if (v) this.dropRender.hide(v);
          v = this.freeDrop();
          this.dropRender.show(v, k);
          v.age = 0; v.fly = 0; v.onGround = false;
        }
        v.active = true; v.id = id; v.k = k; v.n = n; v.m = m; v.x = v.px = x; v.y = v.py = y; v.z = v.pz = z; v.vx = vx; v.vy = vy; v.vz = vz; v.delay = delay;
        const l = g.world.getLight(Math.floor(x), Math.floor(y + 0.3), Math.floor(z));
        v.light.set((l >> 4) / 15, (l & 15) / 15, 0, 0);
        net.drops.set(id, v);
        break;
      }
      case 'dn': { const v = net.drops.get(ev[1]); if (v) v.n = ev[2]; break; }
      case 'dd': {
        const v = net.drops.get(ev[1]);
        if (!v) return;
        net.drops.delete(ev[1]);
        if (ev[2]) { v.fly = ev[2]; v.flyT = FLY_SECONDS; } else this.dropRender.hide(v);
        break;
      }
      case 'md': {
        const tr = net.mobs.get(ev[1]);
        this.marks = this.marks.filter((q) => q.id !== ev[1]);
        // the host's now is ahead of the moment drawn: the creature goes when that moment gets there
        if (tr) tr.dying = { how: ev[2], at: net.last };
        break;
      }
      case 'dg': { const [, slot, on, x, y, z] = ev; if (on) net.digs.set(slot, { x, y, z }); else net.digs.delete(slot); break; }
      case 'mk': for (let i = 2; i + 2 < ev.length; i += 3) { const dur = ev[i + 2] as number; this.marks.push({ id: ev[1], x: ev[i] as number, z: ev[i + 1] as number, t: dur, t0: Math.max(0.1, dur), fresh: true }); } break;
    }
  }

  /** Ghosts: a shooter's shot, flown at once, until the host's `ps` for it arrives or GHOST_SECONDS pass without one. */
  ghost(seq: number, kind: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, speed?: number, grav = 1): void {
    const d = PROJECTILES[kind] ?? PROJECTILES.arrow, sp = speed || d.speed, l = Math.hypot(dx, dy, dz) || 1, v = this.freeProj();
    v.active = true; v.id = 0; v.ghost = seq; v.def = d; v.life = GHOST_SECONDS; v.grav = grav;
    v.x = v.px = x; v.y = v.py = y; v.z = v.pz = z; v.vx = (dx / l) * sp; v.vy = (dy / l) * sp; v.vz = (dz / l) * sp;
  }

  /** Bodies: a creature that is not a minion, or another player, overlaps the block cell as this client sees them now. */
  blocked(x: number, y: number, z: number): boolean {
    const E = 1e-4, over = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean =>
      x1 > x + E && x0 < x + 1 - E && y1 > y + E && y0 < y + 1 - E && z1 > z + E && z0 < z + 1 - E;
    for (const m of this.mobs) if (m.active && m.def.ai !== 'minion' && over(m.x - m.hw, m.y, m.z - m.hw, m.x + m.hw, m.y + m.h, m.z + m.hw)) return true;
    for (const p of this.players) if (p.active && over(p.x - p.hw, p.y, p.z - p.hw, p.x + p.hw, p.y + p.h, p.z + p.hw)) return true;
    return false;
  }

  /** One tick of every projectile flown here: gravity, the ground, the end of its life (4.6: the host's flight, without the hits). */
  private flyProjs(dt: number): void {
    const w = this.g.world;
    for (const v of this.projs) {
      if (!v.active) continue;
      v.px = v.x; v.py = v.y; v.pz = v.z;
      v.life -= dt;
      if (v.life <= 0) { this.endProj(v); continue; }
      v.vy -= v.def.gravity * v.grav * dt;
      const sx = v.vx * dt, sy = v.vy * dt, sz = v.vz * dt, len = Math.hypot(sx, sy, sz) || 1e-6;
      raycast(w, v.x, v.y, v.z, sx / len, sy / len, sz / len, len, ray, false, true);
      const t = ray.hit ? ray.dist : len;
      v.x += (sx / len) * t; v.y += (sy / len) * t; v.z += (sz / len) * t;
      if (ray.hit) { this.impact(v, v.x, v.y, v.z); this.endProj(v); }
    }
  }
  private endProj(v: ProjView): void { v.active = false; if (!v.ghost && this.net) this.net.projs.delete(v.id); }
  /** The puff where a shot stops. */
  private impact(v: ProjView, x: number, y: number, z: number): void {
    const ps = this.g.particles, R = Math.random, d = v.def;
    if (BOSS_PROJS.has(d)) {
      const n = (ps.alive ?? 0) < 2200 ? 9 : 5;
      for (let i = 0; i < n; i++) {
        const col = i < 2 ? 0xffffff : i < 5 ? d.color : (d.trail ?? d.color);
        ps.spawn(x, y, z, (R() - 0.5) * 6.5, 1.2 + R() * 4.5, (R() - 0.5) * 6.5, 0.36 + R() * 0.16, d.size * (0.42 + R() * 0.2), col, Math.max(0.85, d.glow), 10);
      }
      return;
    }
    if (d.trail !== undefined && R() < (1 / 60) * 30) ps.spawn(x, y, z, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6, 0.35, d.size * 0.5, d.trail, d.glow, 0);
    for (let i = 0; i < 5; i++) ps.spawn(x, y, z, (R() - 0.5) * 4, R() * 3, (R() - 0.5) * 4, 0.35, d.size * 0.45, d.color, d.glow, 9);
  }

  /** One tick of every drop: it falls and comes to rest as the host's does, or flies to the player who took it. */
  private flyDrops(dt: number): void {
    const net = this.net!, g = this.g, w = g.world;
    for (const v of this.drops) {
      if (!v.active) continue;
      v.px = v.x; v.py = v.y; v.pz = v.z;
      v.age += dt;
      if (v.fly) {
        const to = v.fly === net.slot ? g.player : net.players.get(v.fly)?.v, k = Math.min(1, dt / Math.max(dt, v.flyT));
        v.flyT -= dt;
        if (!to || v.flyT <= 0) { this.dropRender.hide(v); continue; }
        v.x += (to.x - v.x) * k; v.y += (to.y + 0.8 - v.y) * k; v.z += (to.z - v.z) * k;
        continue;
      }
      if (v.delay > 0) v.delay -= dt;
      if (!w.ready(Math.floor(v.x), Math.floor(v.z))) continue;
      v.vy = Math.max(v.vy - 26 * dt, -40);
      moveBody(w, v, v.vx * dt, v.vy * dt, v.vz * dt);
      if (v.onGround) { v.vx *= Math.max(0, 1 - 10 * dt); v.vz *= Math.max(0, 1 - 10 * dt); }
    }
  }

  /** Everything forgotten: a new connection, or another realm. */
  private clearNet(): void {
    const net = this.net;
    this.marks.length = 0; this.beamRingT = 0; this.diveBoltT = 0; this.lanceRingT = 0; this.mobRender.clearCorpses();
    this.g.deathFx?.clear?.();
    for (const v of this.mobs) v.active = false;
    for (const v of this.players) v.active = false;
    for (const v of this.projs) v.active = false;
    for (const v of this.drops) this.dropRender.hide(v);
    if (net) { net.mobs.clear(); net.players.clear(); net.projs.clear(); net.drops.clear(); net.digs.clear(); }
  }

  /** True continuous 3D laser beams: phase-scaled 1/2/4/6-way rotating windup sightlines + massive spinning firing beams with muzzle & impact flares. */
  private renderBeams(batch: BoxBatch, alpha: number, time: number): void {
    const w = this.g.world;
    for (const m of this.mobs) {
      if (!m.active || !m.boss || !m.def.boss) continue;
      const b = m.boss;
      const sight = (b.fxm & FXM.sight) !== 0;
      const firing = b.kind === 'beam' && b.wind >= 0.92 && b.pose > 0.4 && !sight;
      if (!sight && !firing) continue;
      const mx = m.px + (m.x - m.px) * alpha, my = m.py + (m.y - m.py) * alpha, mz = m.pz + (m.z - m.pz) * alpha;
      const ox = mx, oy = my + (m.def.boss.cast ?? m.h * 0.6), oz = mz;
      const bl = Math.hypot(b.ax, b.ay, b.az);
      const bx = bl > 1e-4 ? b.ax / bl : 0, by = bl > 1e-4 ? b.ay / bl : 0, bz = bl > 1e-4 ? b.az / bl : 1;
      const count = beamCount(b.phase, m.def.key);
      const [outerCol, accentCol, sightCol] = beamPalette(m.def.key);

      if (sight) {
        const wFrac = Math.max(0, Math.min(1, b.pwind + (b.wind - b.pwind) * alpha));
        const flick = 0.55 + 0.45 * Math.sin(time * 58 + m.id);
        const sw = (0.045 + 0.055 * wFrac) * (0.72 + 0.38 * flick);
        const lineCol = wFrac > 0.78 && flick > 0.6 ? 0xffffff : sightCol;
        const hubScale = count >= 6 ? 1.42 : count >= 4 ? 1.28 : count === 2 ? 1.14 : 1;
        // converging spinning core orb at the cast nexus
        const ms = (0.28 + 0.54 * wFrac + 0.08 * Math.sin(time * 36)) * hubScale;
        qPart.setFromEuler(eBeam.set(time * 9, time * 12, time * 7));
        mBeam.compose(vBeamPos.set(ox, oy, oz), qPart, vBeamScale.set(ms, ms, ms));
        batch.add(mBeam, outerCol, 1, 1, 0, 1.15, 8, ms, ms, ms);
        const coreMs = ms * 0.56;
        qPart.setFromEuler(eBeam.set(-time * 13, -time * 10, time * 9));
        mBeam.compose(vBeamPos.set(ox, oy, oz), qPart, vBeamScale.set(coreMs, coreMs, coreMs));
        batch.add(mBeam, 0xffffff, 1, 1, 0, 1.45, 0, coreMs, coreMs, coreMs);
        // all 1 / 2 / 4 converging laser sightlines
        for (let bi = 0; bi < count; bi++) {
          const ang = (bi / count) * TAU, ca = Math.cos(ang), sa = Math.sin(ang);
          const dx = bx * ca - bz * sa, dy = by, dz = bx * sa + bz * ca;
          vBeamDir.set(dx, dy, dz);
          raycast(w, ox, oy, oz, dx, dy, dz, 38, beamRay, false, true);
          const len = Math.max(0.5, beamRay.hit ? beamRay.dist : 38);
          const midX = ox + dx * len * 0.5, midY = oy + dy * len * 0.5, midZ = oz + dz * len * 0.5;
          qBeam.setFromUnitVectors(vAxisZ, vBeamDir);
          mBeam.compose(vBeamPos.set(midX, midY, midZ), qBeam, vBeamScale.set(sw, sw, len));
          batch.add(mBeam, lineCol, 1, 1, 0, 1.3, 0, sw, sw, len);
          if (wFrac > 0.35) {
            const ex = ox + dx * len, ey = oy + dy * len, ez = oz + dz * len;
            const tip = (0.14 + 0.18 * wFrac) * (0.75 + 0.35 * flick);
            qPart.setFromEuler(eBeam.set(time * 14 + bi, time * 11, 0));
            mBeam.compose(vBeamPos.set(ex, ey, ez), qPart, vBeamScale.set(tip, tip, tip));
            batch.add(mBeam, lineCol, 1, 1, 0, 1.38, 0, tip, tip, tip);
          }
        }
        continue;
      }

      // Active massive 3D laser beam(s) — 1-way, 2-way opposite, 4-way X-Cross, or 6-way Solar Judgement!
      const coreW = 0.26 + 0.08 * Math.sin(time * 45);
      const outerW = 0.62 + 0.12 * Math.sin(time * 32 + 1.1);
      const spin = time * 14 + m.id;
      const hubMul = count >= 6 ? 1.38 : count >= 4 ? 1.24 : count === 2 ? 1.12 : 1;
      // Central blazing spinning muzzle flare nexus at cast point
      const mf = (0.72 + 0.18 * Math.sin(time * 42)) * hubMul;
      qPart.setFromEuler(eBeam.set(time * 16, time * 11, time * 9));
      mBeam.compose(vBeamPos.set(ox, oy, oz), qPart, vBeamScale.set(mf, mf, mf));
      batch.add(mBeam, 0xffffff, 1, 1, 0, 1.5, 0, mf, mf, mf);
      const mfOut = (1.12 + 0.22 * Math.cos(time * 34)) * hubMul;
      qPart.setFromEuler(eBeam.set(-time * 12, time * 15, -time * 10));
      mBeam.compose(vBeamPos.set(ox, oy, oz), qPart, vBeamScale.set(mfOut, mfOut * 0.42, mfOut));
      batch.add(mBeam, outerCol, 1, 1, 0, 1.3, 8, mfOut, mfOut * 0.42, mfOut);

      for (let bi = 0; bi < count; bi++) {
        const ang = (bi / count) * TAU, ca = Math.cos(ang), sa = Math.sin(ang);
        const dx = bx * ca - bz * sa, dy = by, dz = bx * sa + bz * ca;
        vBeamDir.set(dx, dy, dz);
        raycast(w, ox, oy, oz, dx, dy, dz, 38, beamRay, false, true);
        const len = Math.max(0.5, beamRay.hit ? beamRay.dist : 38);
        const midX = ox + dx * len * 0.5, midY = oy + dy * len * 0.5, midZ = oz + dz * len * 0.5;
        const ex = ox + dx * len, ey = oy + dy * len, ez = oz + dz * len;
        qBeam.setFromUnitVectors(vAxisZ, vBeamDir);
        const bSpin = spin + bi * 0.785;
        // 1) Blazing white-hot inner core beam (rotated 45 deg off the outer fins so it shines brightly from all angles)
        qSpin.setFromAxisAngle(vAxisZ, bSpin + Math.PI * 0.25);
        qPart.copy(qBeam).multiply(qSpin);
        mBeam.compose(vBeamPos.set(midX, midY, midZ), qPart, vBeamScale.set(coreW, coreW, len));
        batch.add(mBeam, 0xffffff, 1, 1, 0, 1.5, 0, coreW, coreW, len);
        // 2) Spinning, pulsing colored outer energy beam (crossed wide energy blades so core stays visible inside)
        qSpin.setFromAxisAngle(vAxisZ, bSpin);
        qPart.copy(qBeam).multiply(qSpin);
        mBeam.compose(vBeamPos.set(midX, midY, midZ), qPart, vBeamScale.set(outerW, 0.12, len));
        batch.add(mBeam, outerCol, 1, 1, 0, 1.25, 8, outerW, 0.12, len);
        mBeam.compose(vBeamPos.set(midX, midY, midZ), qPart, vBeamScale.set(0.12, outerW, len));
        batch.add(mBeam, accentCol, 1, 1, 0, 1.25, 8, 0.12, outerW, len);
        // 3) High-speed surge collars zipping down the shaft from muzzle to impact
        const segLen = Math.max(2, len);
        for (let i = 0; i < 3; i++) {
          const dist = (time * 30 + (i + bi * 0.25) * (segLen / 3)) % segLen;
          const rx = ox + dx * dist, ry = oy + dy * dist, rz = oz + dz * dist;
          const rw = outerW * 1.24;
          qSpin.setFromAxisAngle(vAxisZ, -bSpin * 1.3 + i * 1.1);
          qPart.copy(qBeam).multiply(qSpin);
          mBeam.compose(vBeamPos.set(rx, ry, rz), qPart, vBeamScale.set(rw, 0.16, 0.34));
          batch.add(mBeam, i === 0 ? 0xffffff : outerCol, 1, 1, 0, 1.38, 8, rw, 0.16, 0.34);
        }
        // 4) Glowing impact flare at raycast endpoint
        const imp = 0.68 + 0.2 * Math.sin(time * 48 + bi);
        qPart.setFromEuler(eBeam.set(time * 18, -time * 14, time * 11 + bi));
        mBeam.compose(vBeamPos.set(ex, ey, ez), qPart, vBeamScale.set(imp, imp, imp));
        batch.add(mBeam, 0xffffff, 1, 1, 0, 1.5, 0, imp, imp, imp);
        const impOut = 1.14 + 0.24 * Math.sin(time * 35 + bi);
        qPart.setFromEuler(eBeam.set(-time * 13, time * 17, time * 8 + bi));
        mBeam.compose(vBeamPos.set(ex, ey, ez), qPart, vBeamScale.set(impOut, impOut * 0.45, impOut));
        batch.add(mBeam, accentCol, 1, 1, 0, 1.32, 8, impOut, impOut * 0.45, impOut);
      }
    }
  }

  /** High-visibility pulsing ground danger reticles + rising vertical warning laser streaks for incoming rain strikes. */
  private renderMarks(batch: BoxBatch, time: number): void {
    const w = this.g.world, py = this.g.player.y;
    for (const k of this.marks) {
      if (!w.ready(Math.floor(k.x), Math.floor(k.z))) continue;
      const gy = floorNear(w, k.x, k.z, py);
      const u = 1 - Math.max(0, Math.min(1, k.t / k.t0));
      const pulse = 0.5 + 0.5 * Math.sin(time * (14 + u * 28));
      const r = (1.16 - 0.28 * u) * (0.93 + 0.11 * pulse);
      const rot = time * (2.2 + u * 3.2);
      const hot = u > 0.76 && pulse > 0.42;
      const ringCol = hot ? 0xfff2a8 : u > 0.48 ? 0xff9e2c : 0xff3b24;
      const ringGlow = 1.15 + 0.35 * pulse;
      const barLen = r * 2.04;
      // 4 glowing ground ring edges forming a crisp rotating danger frame
      for (let i = 0; i < 4; i++) {
        const an = rot + i * (Math.PI * 0.5);
        const rx = k.x + Math.cos(an) * r, rz = k.z + Math.sin(an) * r;
        qPart.setFromAxisAngle(vAxisY, -an);
        mBeam.compose(vBeamPos.set(rx, gy + 0.07, rz), qPart, vBeamScale.set(0.11, 0.06, barLen));
        batch.add(mBeam, ringCol, 1, 1, 0, ringGlow, 0, 0.11, 0.06, barLen);
      }
      // 2 inner glowing ground crosshair bars
      const crossCol = u > 0.7 ? 0xffffff : 0xffe06a;
      const crossLen = r * 1.65;
      qPart.setFromAxisAngle(vAxisY, -rot + Math.PI * 0.25);
      mBeam.compose(vBeamPos.set(k.x, gy + 0.08, k.z), qPart, vBeamScale.set(crossLen, 0.05, 0.07));
      batch.add(mBeam, crossCol, 1, 1, 0, 1.32, 0, crossLen, 0.05, 0.07);
      mBeam.compose(vBeamPos.set(k.x, gy + 0.08, k.z), qPart, vBeamScale.set(0.07, 0.05, crossLen));
      batch.add(mBeam, crossCol, 1, 1, 0, 1.32, 0, 0.07, 0.05, crossLen);
      // rising vertical warning laser streak as timeLeft approaches 0
      const streakH = 1.1 + u * u * 13.5;
      const streakW = 0.055 + 0.115 * u * (0.65 + 0.55 * pulse);
      const streakCol = u > 0.72 ? 0xfff6c0 : 0xff522a;
      qPart.setFromAxisAngle(vAxisY, time * 10);
      mBeam.compose(vBeamPos.set(k.x, gy + 0.08 + streakH * 0.5, k.z), qPart, vBeamScale.set(streakW, streakH, streakW));
      batch.add(mBeam, streakCol, 1, 1, 0, 1.35 + 0.25 * u, 0, streakW, streakH, streakW);
    }
  }

  render(batch: BoxBatch, alpha: number, time: number, hiddenIds?: ReadonlySet<number>): void {
    this.mobRender.render(batch, this.mobs, alpha, time, hiddenIds);
    this.playerRender.render(batch, this.players, alpha, time, this.info, this.g.world, this.mobRender.shadows, this.g.gfx.dayAmt);
    this.mobRender.shadows.end();
    renderProjs(batch, this.projs, this.g.world, alpha, time);
    this.renderBeams(batch, alpha, time);
    this.renderMarks(batch, time);
  }
  renderDrops(alpha: number): void { this.dropRender.render(this.drops, alpha); }
}
