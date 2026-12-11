// Kāla-Nāśa, Void-Rift Sovereign — pure deterministic sim encounter controller.
// PeoplsCraft's 5th Endgame Domain-Shift Boss: a hard, fair, zero-minion-spam astral duelist
// with full posture/stagger mechanics, crisp parry windows, seeded AI, and Phase-2 Domain Shift
// into The Astral Singularity (`['dm', 5, ...]`).
import { tx } from '../core/text';
import { ITEMS } from '../data/items';
import { floorNear } from './boss';
import { BURST, type Fx } from './fx';
import type { Mob } from './mobs';
import { moveBody } from './physics';
import { active, hurtPlayer, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

export const VOID_BOSS_ID = 'b_void_sovereign' as const;
export const VOID_BOSS_NAME = tx('banner:void_sovereign');
export const VOID_DOMAIN_ID = 5 as const;
export const VOID_DOMAIN_NAME = tx('banner:void_domain');
export const VOID_FX_TAG = 'vdb' as const;

export const VOID_HP = 9200;
export const VOID_PHASE2_RATIO = 0.55;
export const VOID_TRANSITION_SEC = 5.4;
export const VOID_PHASE2_CD_MUL = 0.62; // 38% faster combo cadence in Phase 2

export const VOID_MAX_POSTURE = 100;
export const VOID_POSTURE_DECAY_PER_SEC = 6;
export const VOID_POSTURE_DECAY_DELAY = 2.5;
export const VOID_PARRY_POSTURE_GAIN = 34;
export const VOID_CASCADE_PARRY_POSTURE_GAIN = 36;
export const VOID_STAGGER_SEC = 2.8;
export const VOID_RIPOSTE_BONUS_MUL = 0.35;

export const VOID_GRAVITY_SAFE_JUMP_H = 1.85;

/** Deterministic telegraph & parry-window durations (seconds) shared by sim, tests, and views. */
export const VOID_TELEGRAPHS = {
  riftStepBlinkP1: 0.48,
  riftStepBlinkP2: 0.38,
  riftStepParryWindow: 0.26,
  gravityWellPullP1: 0.95,
  gravityWellPullP2: 0.82,
  gravityWellDetonate: 0.35,
  dimensionSeveranceWindupP1: 0.62,
  dimensionSeveranceWindupP2: 0.5,
  dimensionSeveranceSweepP1: 0.78,
  dimensionSeveranceSweepP2: 0.72,
  cascadeStrikeTelegraphP1: 0.42,
  cascadeStrikeTelegraphP2: 0.34,
  cascadeStrikeRecoveryP1: 0.2,
  cascadeStrikeRecoveryP2: 0.16,
  cascadeParryWindow: 0.26,
  riftEchoDelay: 0.44,
} as const;

const ENCOUNTER_TIMEOUT = 300;
const SYNC_INTERVAL = 0.1;

// Attack 0 (atkState 1): Rift-Step Cross-Cleave
const RIFT_BLINK_DIST = 4.2;
const RIFT_CLEAVE_REACH = 5.2;

// Attack 1 (atkState 2): Gravity Well Implosion
const GRAVITY_PULL_RADIUS_P1 = 12.5;
const GRAVITY_PULL_RADIUS_P2 = 14.5;
const GRAVITY_PULL_FORCE_P1 = 14.0;
const GRAVITY_PULL_FORCE_P2 = 17.5;
const GRAVITY_DETONATE_RADIUS_P1 = 8.5;
const GRAVITY_DETONATE_RADIUS_P2 = 9.8;

// Attack 2 (atkState 3): Dimension Severance
const SEVER_RANGE_P1 = 18;
const SEVER_RANGE_P2 = 21;
const SEVER_ARC_P1 = 1.65;
const SEVER_ARC_P2 = 2.05;
const SEVER_BEAM_HALF_WIDTH = 1.25;
const SEVER_BEAM_SAFE_JUMP_H = 2.2;

// Attack 3 (atkState 4): Shattered Horizon Cascade
const CASCADE_STRIKES = 3;
const CASCADE_BLINK_DIST = 3.6;
const CASCADE_STRIKE_REACH = 4.8;

export type VoidAtkState = 0 | 1 | 2 | 3 | 4 | 5;

export interface VoidHazard {
  x: number;
  y: number;
  z: number;
  timer: number;
  radius: number;
  innerRadius: number;
  maxHeight: number;
  dmg: number;
  /** True when jumping above `maxHeight` or gliding with wings cleanly avoids detonation. */
  airborneDodgeable: boolean;
  kind: 'gravity_implosion' | 'rift_echo' | 'void_ring';
}

export interface VoidLaserArc {
  active: boolean;
  ox: number;
  oy: number;
  oz: number;
  yaw: number;
  startYaw: number;
  sweepArc: number;
  sweepDir: 1 | -1;
  range: number;
  progress: number;
}

export interface VoidBossState {
  readonly id: typeof VOID_BOSS_ID;
  readonly domainId: typeof VOID_DOMAIN_ID;
  dim: number;
  mobId: number;
  originX: number;
  originY: number;
  originZ: number;
  phase: 1 | 2;
  /** True while Domain 5 (*The Astral Singularity*) is active. */
  domainActive: boolean;
  /** Invulnerable Astral Singularity Domain-Shift transition hold remaining seconds (5.4s on Phase 2 entry). */
  transitionT: number;
  /**
   * 0 stalk/neutral (or staggered when `staggerT > 0`),
   * 1 Rift-Step Cross-Cleave,
   * 2 Gravity Well Implosion,
   * 3 Dimension Severance (crimson-violet laser arc),
   * 4 Shattered Horizon Cascade (3 sequential teleport strikes),
   * 5 Phase-2 Domain Shift Trigger (`domainId = 5`, The Astral Singularity).
   */
  atkState: VoidAtkState;
  atkTimer: number;
  atkCd: number;
  atkSeq: number;
  syncAcc: number;
  timeout: number;
  maxHp: number;
  /** Stance / posture gauge (0..maxPosture). Reaching maxPosture triggers a Stagger window. */
  posture: number;
  maxPosture: number;
  /** Grace delay before passive posture decay resumes after taking stance pressure. */
  postureDelay: number;
  /** Remaining posture-break stagger seconds (> 0 halts attacks and grants riposte vulnerability). */
  staggerT: number;
  /** Remaining seconds in the current crisp parry telegraph window (> 0 means parry glint is live). */
  parryWindowT: number;
  /** Telemetry counters for parries, cascade parries, and full posture breaks. */
  parryCount: number;
  cascadeParries: number;
  staggerCount: number;
  /** Deterministic local mulberry32 PRNG state for seeded AI selection & flank angles. */
  aiSeed: number;
  /** Deterministic shuffled attack bag guaranteeing full moveset rotation without spam. */
  atkBag: (0 | 1 | 2 | 3)[];
  lastAtk: -1 | 0 | 1 | 2 | 3;
  /** Internal deterministic attack runner fields. */
  activeAtk: -1 | 0 | 1 | 2 | 3;
  atkStep: number;
  cascadeStrike: number;
  glintEmitted: boolean;
  blinkX: number;
  blinkY: number;
  blinkZ: number;
  wellX: number;
  wellY: number;
  wellZ: number;
  laser: VoidLaserArc;
  sweepHitIds: string[];
  hazards: VoidHazard[];
  lastX: number;
  lastY: number;
  lastZ: number;
  lastObservedHp: number;
}

export interface VoidBossSnapshot {
  id: typeof VOID_BOSS_ID;
  name: typeof VOID_BOSS_NAME;
  domainId: typeof VOID_DOMAIN_ID;
  domainName: typeof VOID_DOMAIN_NAME;
  mobId: number;
  phase: 1 | 2;
  domainActive: boolean;
  atkState: VoidAtkState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  staggered: boolean;
  staggerT: number;
  parryWindowOpen: boolean;
  parryWindowT: number;
  transitionT: number;
  laser: {
    active: boolean;
    ox: number;
    oy: number;
    oz: number;
    yaw: number;
    range: number;
    progress: number;
  };
  hazardCount: number;
}

function nextVoidRnd(st: VoidBossState): number {
  let t = (st.aiSeed = (st.aiSeed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function refillAttackBag(st: VoidBossState): void {
  const bag: (0 | 1 | 2 | 3)[] = [0, 1, 2, 3];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(nextVoidRnd(st) * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  // Avoid repeating the exact same move across a bag refill boundary
  if (st.lastAtk !== -1 && bag[0] === st.lastAtk) {
    const swapIdx = 1 + Math.floor(nextVoidRnd(st) * 3);
    const tmp = bag[0];
    bag[0] = bag[swapIdx];
    bag[swapIdx] = tmp;
  }
  st.atkBag = bag;
}

function pickNextAttack(st: VoidBossState): 0 | 1 | 2 | 3 {
  if (!st.atkBag.length) refillAttackBag(st);
  const next = st.atkBag.shift()!;
  st.lastAtk = next;
  return next;
}

function emitVdb(
  sim: Sim,
  dim: number,
  mobId: number,
  phase: number,
  atkState: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  hp: number,
  maxHp: number,
): void {
  sim.sink.emit(
    { dim },
    [VOID_FX_TAG, mobId, phase, atkState, x, y, z, yaw, hp, maxHp] as unknown as Fx,
  );
}

function fireVoidProj(
  realm: Realm,
  m: Mob,
  kind: 'moonblade' | 'prismray',
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  dmg: number,
  speed: number,
): void {
  const pr = realm.proj.fire(kind, ox, oy, oz, dx, dy, dz, dmg, null, 0, speed);
  if (pr) {
    pr.src = m.id;
    pr.of = m.def.key;
    pr.el = 'rift';
  }
}

function groundAt(realm: Realm, x: number, refY: number, z: number): number {
  return realm.ready(Math.floor(x), Math.floor(z)) ? floorNear(realm, x, z, refY) : refY;
}

function emptyLaser(): VoidLaserArc {
  return {
    active: false,
    ox: 0,
    oy: 0,
    oz: 0,
    yaw: 0,
    startYaw: 0,
    sweepArc: SEVER_ARC_P1,
    sweepDir: 1,
    range: SEVER_RANGE_P1,
    progress: 0,
  };
}

function queueRiftEcho(
  sim: Sim,
  realm: Realm,
  st: VoidBossState,
  m: Mob,
  x: number,
  y: number,
  z: number,
  delay = VOID_TELEGRAPHS.riftEchoDelay,
  dmg = 44,
): void {
  const ey = groundAt(realm, x, y, z);
  st.hazards.push({
    x,
    y: ey,
    z,
    timer: delay,
    radius: 3.6,
    innerRadius: 0,
    maxHeight: 2.8,
    dmg,
    airborneDodgeable: false,
    kind: 'rift_echo',
  });
  sim.sink.emit({ dim: st.dim }, ['mk', m.id, x, z, delay]);
  realm.burst(BURST.puff, x, ey + 0.65, z, 14, 0xc83cff);
}

/** Add stance/posture pressure to Kāla-Nāśa; returns true when posture breaks and enters Stagger. */
export function applyVoidBossPostureDamage(
  sim: Sim,
  st: VoidBossState,
  amount: number,
  by: SimPlayer | null = null,
): boolean {
  if (amount <= 0 || st.transitionT > 0 || st.staggerT > 0) return false;
  const realm = sim.realms[st.dim];
  const m = realm?.mobs.byId(st.mobId);
  if (!realm || !m || !m.active) return false;

  const postureMul = by ? 1 + by.stats.trophyAura.postureBreakMul : 1;
  st.posture = Math.min(st.maxPosture, st.posture + amount * postureMul);
  st.postureDelay = VOID_POSTURE_DECAY_DELAY;

  if (st.posture >= st.maxPosture) {
    st.posture = st.maxPosture;
    st.staggerT = VOID_STAGGER_SEC;
    st.staggerCount++;
    st.activeAtk = -1;
    st.atkState = 0;
    st.atkTimer = 0;
    st.atkStep = 0;
    st.cascadeStrike = 0;
    st.parryWindowT = 0;
    st.glintEmitted = false;
    st.laser.active = false;
    st.sweepHitIds.length = 0;
    m.vx = 0;
    m.vy = 0;
    m.vz = 0;

    realm.burst(BURST.slamRing, m.x, m.y + 0.35, m.z, 6, 0);
    realm.burst(BURST.puff, m.x, m.y + 1.9, m.z, 34, 0xffe27a);
    realm.floater(m.x, m.y + m.h + 0.5, m.z, tx('toast:void_stance'), '#ffe27a', true);
    realm.sound('parry_clang', 1.0, 0.72, m.x, m.y + 1.6, m.z);
    sim.sink.emit({ dim: st.dim }, ['k', 0.42]);
    if (by) {
      sim.sink.emit({ p: by.slot }, ['t', tx('toast:void_staggered'), '#ffe27a']);
    }
    emitVdb(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    return true;
  }
  return false;
}

/** Register a successful player parry against Kāla-Nāśa, applying posture damage and stagger checks. */
export function registerVoidBossParry(
  sim: Sim,
  st: VoidBossState,
  p: SimPlayer,
  postureGain = VOID_PARRY_POSTURE_GAIN,
): { parried: boolean; postureBroken: boolean; posture: number; staggerT: number } {
  if (st.transitionT > 0) {
    return { parried: false, postureBroken: false, posture: st.posture, staggerT: st.staggerT };
  }
  const realm = sim.realms[st.dim];
  const m = realm?.mobs.byId(st.mobId);
  if (!realm || !m || !m.active) {
    return { parried: false, postureBroken: false, posture: st.posture, staggerT: st.staggerT };
  }

  st.parryCount++;
  const broken = applyVoidBossPostureDamage(sim, st, postureGain, p);
  if (!broken) {
    realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 18, 0xffe27a);
    realm.sound('parry_clang', 0.96, 1.18, m.x, m.y + 1.5, m.z);
  }
  return {
    parried: true,
    postureBroken: broken,
    posture: st.posture,
    staggerT: st.staggerT,
  };
}

function strikePlayerParryable(
  sim: Sim,
  st: VoidBossState,
  m: Mob,
  q: SimPlayer,
  dmg: number,
  fx: number,
  fz: number,
  knock: number,
  kind: 'edge' | 'loose' | 'fire',
  postureGain: number,
): { dealt: number; parried: boolean; postureBroken: boolean } {
  const wasParrying =
    sim.tick <= q.parryTick && !q.modes.god && !q.modes.creative && !q.stats.dead && active(q);
  const dealt = hurtPlayer(sim, q, dmg, fx, fz, VOID_BOSS_NAME, m, knock, kind);
  const parried = wasParrying && dealt === 0 && q.parryTick < sim.tick;
  if (parried) {
    const res = registerVoidBossParry(sim, st, q, postureGain);
    return { dealt: 0, parried: true, postureBroken: res.postureBroken };
  }
  return { dealt, parried: false, postureBroken: false };
}

function tickHazards(sim: Sim, realm: Realm, st: VoidBossState, m: Mob, dt: number): void {
  for (let i = st.hazards.length - 1; i >= 0; i--) {
    const h = st.hazards[i];
    h.timer -= dt;
    if (h.timer > 0) continue;

    st.hazards.splice(i, 1);

    if (h.kind === 'gravity_implosion') {
      // Lethal void singularity detonation — cleanly dodgeable by jumping high or deploying wings!
      realm.burst(BURST.slamRing, h.x, h.y + 0.25, h.z, Math.round(h.radius), 0);
      realm.burst(BURST.puff, h.x, h.y + 1.0, h.z, 42, 0x9b2eff);
      realm.burst(BURST.puff, h.x, h.y + 1.8, h.z, 28, 0xff2e84);
      realm.sound('slam', 1.0, 0.78, h.x, h.y + 0.8, h.z);
      sim.sink.emit({ dim: st.dim }, ['k', 0.48]);

      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        const relY = q.body.y - h.y;
        const airborneSafe =
          h.airborneDodgeable && (relY >= h.maxHeight || q.gliding || q.body.gliding > 0);
        if (!airborneSafe && qd >= h.innerRadius && qd <= h.radius && relY >= -1.2) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, VOID_BOSS_NAME, m, 12, 'loose');
        }
      }
    } else if (h.kind === 'void_ring') {
      // Phase-2 outer expanding Astral Singularity shock-ring (also jump/wing-dodgeable)
      realm.burst(BURST.slamRing, h.x, h.y + 0.22, h.z, Math.round(h.radius), 0);
      realm.burst(BURST.puff, h.x, h.y + 0.9, h.z, 30, 0xc83cff);
      realm.sound('slam', 0.94, 1.08, h.x, h.y + 0.5, h.z);
      sim.sink.emit({ dim: st.dim }, ['k', 0.34]);

      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        const relY = q.body.y - h.y;
        const airborneSafe =
          h.airborneDodgeable && (relY >= h.maxHeight || q.gliding || q.body.gliding > 0);
        if (!airborneSafe && qd >= h.innerRadius && qd <= h.radius && relY >= -1.2) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, VOID_BOSS_NAME, m, 10, 'loose');
        }
      }
    } else {
      // Phase-2 Rift-Echo delayed void detonation
      realm.burst(BURST.puff, h.x, h.y + 1.0, h.z, 24, 0xd84cff);
      realm.burst(BURST.puff, h.x, h.y + 1.7, h.z, 16, 0xff4088);
      realm.burst(BURST.slamRing, h.x, h.y + 0.2, h.z, Math.round(h.radius), 0);
      realm.sound('blink_snap', 0.9, 1.24, h.x, h.y + 1.0, h.z);

      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd <= h.radius && Math.abs(q.body.y - h.y) < h.maxHeight) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, VOID_BOSS_NAME, m, 8, 'edge');
        }
      }
    }
  }
}

function concludeVoidVictory(sim: Sim, st: VoidBossState): null {
  const realm = sim.realms[st.dim];
  sim.addFlag('domain:void');
  if (st.phase === 2 || st.domainActive) {
    sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
  }
  emitVdb(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);

  const lx = st.lastX;
  const ly = st.lastY + 1.2;
  const lz = st.lastZ;

  // Guaranteed Mythic Kāla-Nāsa Sculpted Relics
  if (ITEMS.has('nightlord_greatsword')) {
    realm.drops.spawn(lx - 0.45, ly + 0.1, lz + 0.35, { k: 'nightlord_greatsword', n: 1 });
  }
  if (ITEMS.has('night_tear_orb')) {
    realm.drops.spawn(lx + 0.45, ly + 0.1, lz + 0.35, { k: 'night_tear_orb', n: 1 });
  }
  // Guaranteed Boss Trophy: Kāla-Nāsa
  if (ITEMS.has('trophy_void')) {
    realm.drops.spawn(lx + 0.35, ly + 0.25, lz + 0.45, { k: 'trophy_void', n: 1 });
  }

  // Guaranteed Endgame Signature Weapon drop
  const primaryWpn = sim.rnd() < 0.5 ? 'abyssal_twinblades' : 'veil_odachi';
  const altWpn = primaryWpn === 'abyssal_twinblades' ? 'veil_odachi' : 'abyssal_twinblades';
  const wpnKey = ITEMS.has(primaryWpn) ? primaryWpn : ITEMS.has(altWpn) ? altWpn : '';
  if (wpnKey) {
    realm.drops.spawn(lx - 0.35, ly + 0.12, lz + 0.25, { k: wpnKey, n: 1 });
  }

  // Guaranteed Abyssal Heart trophy material (1-2)
  const hearts = 1 + (sim.rnd() < 0.5 ? 1 : 0);
  if (ITEMS.has('abyssal_heart')) {
    realm.drops.spawn(lx + 0.35, ly + 0.14, lz + 0.25, { k: 'abyssal_heart', n: hearts });
  }

  // Guaranteed 4-7 Gahan Bars (eclipse_bar)
  const bars = 4 + Math.floor(sim.rnd() * 4);
  if (ITEMS.has('eclipse_bar')) {
    realm.drops.spawn(lx + 0.5, ly + 0.18, lz - 0.3, { k: 'eclipse_bar', n: bars });
  }

  // Guaranteed 5-8 Fallen Star Shards (star_shard)
  const shards = 5 + Math.floor(sim.rnd() * 4);
  if (ITEMS.has('star_shard')) {
    realm.drops.spawn(lx - 0.5, ly + 0.2, lz + 0.35, { k: 'star_shard', n: shards });
  }

  // Guaranteed 6-9 Seam Essence (seam_essence)
  const ess = 6 + Math.floor(sim.rnd() * 4);
  if (ITEMS.has('seam_essence')) {
    realm.drops.spawn(lx + 0.25, ly + 0.22, lz - 0.45, { k: 'seam_essence', n: ess });
  }

  // Guaranteed Void / Astral Active Skill Scroll
  const scrolls = ['scroll_void_rift_cut', 'scroll_gravity_well', 'scroll_abyssal_crown'] as const;
  const pickedScroll = scrolls[Math.floor(sim.rnd() * scrolls.length)];
  if (ITEMS.has(pickedScroll)) {
    realm.drops.spawn(lx - 0.4, ly + 0.26, lz - 0.4, { k: pickedScroll, n: 1 });
  }

  // 45% bonus Echo Companion drop
  if (sim.rnd() < 0.45) {
    const echoKey = sim.rnd() < 0.5 ? 'cleft_moon_echo' : 'prism_seraph_echo';
    if (ITEMS.has(echoKey)) {
      realm.drops.spawn(lx, ly + 0.44, lz + 0.5, { k: echoKey, n: 1 });
    }
  }

  realm.burst(BURST.puff, lx, ly, lz, 64, 0xc83cff);
  realm.burst(BURST.puff, lx, ly + 0.9, lz, 42, 0xff3c88);
  realm.burst(BURST.slamRing, lx, Math.max(0.2, st.lastY + 0.2), lz, 11, 0);
  sim.sink.emit({ dim: st.dim }, ['s', 'levelup', 1, 1]);
  return null;
}

/** Build a pure serializable snapshot of Kāla-Nāśa's live combat, posture, and laser state. */
export function snapshotVoidBoss(sim: Sim, st: VoidBossState | null): VoidBossSnapshot | null {
  if (!st) return null;
  const realm = sim.realms[st.dim];
  const m = realm?.mobs.byId(st.mobId);
  const x = m && m.active ? m.x : st.lastX;
  const y = m && m.active ? m.y : st.lastY;
  const z = m && m.active ? m.z : st.lastZ;
  const yaw = m && m.active ? m.yaw : 0;
  const hp = m && m.active ? m.hp : 0;

  return {
    id: st.id,
    name: VOID_BOSS_NAME,
    domainId: st.domainId,
    domainName: VOID_DOMAIN_NAME,
    mobId: st.mobId,
    phase: st.phase,
    domainActive: st.domainActive,
    atkState: st.atkState,
    x,
    y,
    z,
    yaw,
    hp,
    maxHp: st.maxHp,
    posture: st.posture,
    maxPosture: st.maxPosture,
    staggered: st.staggerT > 0,
    staggerT: st.staggerT,
    parryWindowOpen: st.parryWindowT > 0,
    parryWindowT: st.parryWindowT,
    transitionT: st.transitionT,
    laser: {
      active: st.laser.active,
      ox: st.laser.ox,
      oy: st.laser.oy,
      oz: st.laser.oz,
      yaw: st.laser.yaw,
      range: st.laser.range,
      progress: st.laser.progress,
    },
    hazardCount: st.hazards.length,
  };
}

/** Summon Kāla-Nāśa, Void-Rift Sovereign in Phase 1 at `(x + 0.5, y + 1.2, z + 6.5)`. */
export function startVoidBoss(
  sim: Sim,
  p: SimPlayer,
  x: number,
  y: number,
  z: number,
  seed?: number,
): VoidBossState | null {
  const realm = sim.realms[p.dim];
  const sx = x + 0.5;
  const sz = z + 6.5;
  const sy = realm.ready(Math.floor(sx), Math.floor(sz))
    ? Math.max(y, floorNear(realm, sx, sz, y))
    : y;

  const m = realm.mobs.spawn('moonspawn', sx, sy, sz);
  if (!m) return null;

  m.hp = VOID_HP;
  m.maxHp = VOID_HP;
  m.hw = 0.86;
  m.h = 3.9;
  m.dmgMul = 1.6;
  m.event = true;
  m.yaw = Math.atan2(p.body.x - m.x, p.body.z - m.z);
  m.ry = m.yaw;
  m.tp = p;
  m.tpT = 30;

  sim.sink.emit({ dim: p.dim }, ['s', 'roar', 1.0, 0.64]);
  sim.sink.emit({ dim: p.dim }, ['s', 'bell', 0.94, 0.92]);
  sim.sink.emit({ dim: p.dim }, ['k', 0.48]);
  realm.burst(BURST.puff, m.x, m.y + 1.9, m.z, 48, 0xc83cff);
  realm.burst(BURST.puff, m.x, m.y + 2.4, m.z, 26, 0xff2e84);
  realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 8, 0);
  emitVdb(sim, p.dim, m.id, 1, 0, m.x, m.y, m.z, m.yaw, m.hp, m.maxHp);

  const initialSeed =
    seed !== undefined
      ? seed | 0
      : (sim.seed ^ (sim.shared.rnd | 0) ^ Math.imul(m.id, 2654435761)) | 0;

  const st: VoidBossState = {
    id: VOID_BOSS_ID,
    domainId: VOID_DOMAIN_ID,
    dim: p.dim,
    mobId: m.id,
    originX: x + 0.5,
    originY: y,
    originZ: z + 0.5,
    phase: 1,
    domainActive: false,
    transitionT: 0,
    atkState: 0,
    atkTimer: 0,
    atkCd: 1.05,
    atkSeq: 0,
    syncAcc: 0,
    timeout: ENCOUNTER_TIMEOUT,
    maxHp: VOID_HP,
    posture: 0,
    maxPosture: VOID_MAX_POSTURE,
    postureDelay: 0,
    staggerT: 0,
    parryWindowT: 0,
    parryCount: 0,
    cascadeParries: 0,
    staggerCount: 0,
    aiSeed: initialSeed,
    atkBag: [],
    lastAtk: -1,
    activeAtk: -1,
    atkStep: 0,
    cascadeStrike: 0,
    glintEmitted: false,
    blinkX: m.x,
    blinkY: m.y,
    blinkZ: m.z,
    wellX: m.x,
    wellY: m.y,
    wellZ: m.z,
    laser: emptyLaser(),
    sweepHitIds: [],
    hazards: [],
    lastX: m.x,
    lastY: m.y,
    lastZ: m.z,
    lastObservedHp: VOID_HP,
  };
  refillAttackBag(st);
  return st;
}

/** Summon Kāla-Nāśa (if not already active) and immediately trigger the Phase-2 Astral Singularity cutscene (`['dm', 5, ...]`). */
export function triggerVoidCutscene(
  sim: Sim,
  p: SimPlayer,
  cur: VoidBossState | null = null,
): VoidBossState | null {
  const b = p.body;
  let st = cur;
  if (!st || st.dim !== p.dim) {
    st = startVoidBoss(sim, p, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
  }
  if (!st) return null;
  const realm = sim.realms[st.dim];
  const m = realm.mobs.byId(st.mobId);
  if (m && m.active && st.phase === 1) {
    m.hp = Math.min(m.hp, Math.floor(st.maxHp * VOID_PHASE2_RATIO));
    st = tickVoidBoss(sim, st, 0.016);
  } else if (m && m.active) {
    const faceYaw = Math.atan2(m.x - b.x, m.z - b.z);
    sim.sink.emit({ dim: st.dim }, ['dm', VOID_DOMAIN_ID, m.x, m.y + 1.5, m.z, faceYaw, 260]);
  }
  return st;
}

/** Advance Kāla-Nāśa's encounter state machine, posture/stagger gauge, Astral Singularity Phase 2 shift, attacks, and victory loot. */
export function tickVoidBoss(sim: Sim, st: VoidBossState | null, dt: number): VoidBossState | null {
  if (!st) return null;
  const realm = sim.realms[st.dim];
  if (!realm) return null;

  const m = realm.mobs.byId(st.mobId);
  const phase2Floor = Math.floor(st.maxHp * VOID_PHASE2_RATIO);

  // Victory check when backing mob is gone/inactive or defeated outside the invulnerable transition hold
  if (!m || !m.active) return concludeVoidVictory(sim, st);
  if (st.transitionT <= 0 && m.hp <= 0) {
    realm.mobs.remove(m, 1);
    return concludeVoidVictory(sim, st);
  }

  st.lastX = m.x;
  st.lastY = m.y;
  st.lastZ = m.z;
  // Prevent generic MobSim age-based despawning while the encounter is active
  m.age = 0;

  // Timeout or empty realm withdraws cleanly with zero victory loot
  st.timeout -= dt;
  if (st.timeout <= 0 || !realm.players.length) {
    realm.mobs.remove(m, 2);
    if (st.phase === 2 || st.domainActive) {
      sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
    }
    emitVdb(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    return null;
  }

  const target = realm.nearest(m.x, m.y, m.z, 96);

  // Track organic combat hits for passive posture pressure & stagger riposte bonus
  if (st.transitionT <= 0 && m.hp < st.lastObservedHp) {
    const hpDelta = st.lastObservedHp - m.hp;
    if (st.staggerT > 0 && hpDelta > 0 && hpDelta <= 1200 && m.hp > 0) {
      const bonus = Math.round(hpDelta * VOID_RIPOSTE_BONUS_MUL);
      const minFloor = st.phase === 1 ? phase2Floor : 0;
      m.hp = Math.max(minFloor, m.hp - bonus);
    } else if (st.staggerT <= 0 && hpDelta > 0 && hpDelta <= 400 && m.hp > 0) {
      applyVoidBossPostureDamage(sim, st, Math.min(8, hpDelta * 0.04));
    }
  }
  st.lastObservedHp = m.hp;

  // Phase 2 Domain Shift Trigger (atkState 5): crossing <= 55% HP shifts into Domain 5 (The Astral Singularity) ONCE
  if (st.phase === 1 && m.hp / st.maxHp <= VOID_PHASE2_RATIO) {
    st.phase = 2;
    st.domainActive = true;
    st.transitionT = VOID_TRANSITION_SEC;
    st.atkState = 5;
    st.activeAtk = -1;
    st.atkTimer = 0;
    st.atkStep = 0;
    st.cascadeStrike = 0;
    st.staggerT = 0;
    st.parryWindowT = 0;
    st.glintEmitted = false;
    st.laser.active = false;
    st.sweepHitIds.length = 0;
    st.hazards.length = 0;
    st.syncAcc = 0;

    m.vx = 0;
    m.vy = 0;
    m.vz = 0;
    m.kbx = 0;
    m.kbz = 0;
    m.hp = Math.max(m.hp, phase2Floor);
    st.lastObservedHp = m.hp;

    const faceYaw = target ? Math.atan2(m.x - target.body.x, m.z - target.body.z) : m.yaw;
    if (target) m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);

    // Broadcast 5.4s Astral Singularity Domain-Shift (Domain ID 5)
    sim.sink.emit({ dim: st.dim }, ['dm', VOID_DOMAIN_ID, m.x, m.y + 1.5, m.z, faceYaw, 260]);
    sim.sink.emit({ dim: st.dim }, ['n', VOID_DOMAIN_NAME, VOID_BOSS_NAME, '#d84cff']);
    emitVdb(sim, st.dim, m.id, 2, 5, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 56, 0xc83cff);
    realm.burst(BURST.puff, m.x, m.y + 2.9, m.z, 40, 0xff2e84);
    sim.sink.emit({ dim: st.dim }, ['s', 'roar', 1.0, 0.56]);
    sim.sink.emit({ dim: st.dim }, ['k', 0.58]);
    return st;
  }

  // Invulnerable 5.4s Astral Singularity Cutscene Hold (ZERO minion spawning!)
  if (st.transitionT > 0) {
    st.transitionT -= dt;
    if (m.hp < phase2Floor) m.hp = phase2Floor;
    st.lastObservedHp = m.hp;
    m.vx = 0;
    m.vy = 0;
    m.vz = 0;
    m.kbx = 0;
    m.kbz = 0;
    if (target) m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);

    if (st.transitionT <= 0) {
      st.transitionT = 0;
      st.atkState = 0;
      st.atkCd = 0.45;
      st.posture = Math.min(st.posture, 40);
      st.syncAcc = 0;
      sim.sink.emit({ dim: st.dim }, ['k', 0.52]);
      sim.sink.emit({ dim: st.dim }, ['s', 'horn', 0.98, 0.96]);
      realm.burst(BURST.slamRing, m.x, m.y + 0.25, m.z, 11, 0);
      realm.burst(BURST.puff, m.x, m.y + 2.1, m.z, 44, 0xd84cff);
      emitVdb(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
      return st;
    }

    st.syncAcc += dt;
    if (st.syncAcc >= SYNC_INTERVAL) {
      st.syncAcc = 0;
      emitVdb(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    }
    return st;
  }

  // Advance pending telegraphed gravity implosions, outer void rings, and Phase-2 rift echoes
  if (st.hazards.length) {
    tickHazards(sim, realm, st, m, dt);
  }

  const isP2 = st.phase === 2;
  const cdMul = isP2 ? VOID_PHASE2_CD_MUL : 1;

  // Posture-break Stagger window: boss kneels, halts attacks, and resets posture on recovery
  if (st.staggerT > 0) {
    st.staggerT -= dt;
    st.atkState = 0;
    st.activeAtk = -1;
    st.parryWindowT = 0;
    st.laser.active = false;
    m.vx = 0;
    m.vy = 0;
    m.vz = 0;

    if (st.staggerT <= 0) {
      st.staggerT = 0;
      st.posture = 0;
      st.postureDelay = 0;
      st.atkCd = 0.55 * cdMul;
      realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 20, 0xc83cff);
      realm.sound('swing', 0.85, 0.92, m.x, m.y + 1.4, m.z);
    }

    st.syncAcc += dt;
    if (st.syncAcc >= SYNC_INTERVAL) {
      st.syncAcc = 0;
      emitVdb(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    }
    return st;
  }

  // Passive posture recovery after grace delay when not being pressured
  if (st.posture > 0) {
    if (st.postureDelay > 0) {
      st.postureDelay = Math.max(0, st.postureDelay - dt);
    } else {
      st.posture = Math.max(0, st.posture - VOID_POSTURE_DECAY_PER_SEC * dt);
    }
  }

  // Active Duel Combat AI (Deterministic seeded bag cycling all 4 moves; Phase 2 accelerates cadence + rift-echoes)
  if (target) {
    const dx = target.body.x - m.x;
    const dz = target.body.z - m.z;
    const dist = Math.hypot(dx, dz) || 1;
    m.tp = target;
    m.tpT = 10;

    if (st.activeAtk === -1) {
      st.atkState = 0;
      st.parryWindowT = 0;
      st.laser.active = false;
      m.yaw = Math.atan2(dx, dz);
      st.atkCd -= dt;

      if (st.atkCd <= 0) {
        const pick = pickNextAttack(st);
        st.atkSeq++;
        st.activeAtk = pick;
        st.atkTimer = 0;
        st.atkStep = 0;
        st.cascadeStrike = 0;
        st.glintEmitted = false;
        st.parryWindowT = 0;
        st.sweepHitIds.length = 0;

        if (pick === 0) {
          // Attack 0 (atkState 1): Rift-Step Cross-Cleave
          st.atkState = 1;
          const flankSide = nextVoidRnd(st) < 0.5 ? -1 : 1;
          const flankYaw = Math.atan2(-dx, -dz) + flankSide * (0.75 + nextVoidRnd(st) * 0.45);
          st.blinkX = target.body.x + Math.sin(flankYaw) * RIFT_BLINK_DIST;
          st.blinkZ = target.body.z + Math.cos(flankYaw) * RIFT_BLINK_DIST;
          st.blinkY = groundAt(realm, st.blinkX, target.body.y, st.blinkZ);
          const blinkTele = isP2 ? VOID_TELEGRAPHS.riftStepBlinkP2 : VOID_TELEGRAPHS.riftStepBlinkP1;
          sim.sink.emit({ dim: st.dim }, ['mk', m.id, st.blinkX, st.blinkZ, blinkTele]);
          realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 20, 0xc83cff);
          realm.sound('boss_telegraph', 0.92, 1.15, m.x, m.y + 1.5, m.z);
        } else if (pick === 1) {
          // Attack 1 (atkState 2): Gravity Well Implosion
          st.atkState = 2;
          st.wellX = m.x;
          st.wellY = groundAt(realm, m.x, m.y, m.z);
          st.wellZ = m.z;
          const pullDur = isP2 ? VOID_TELEGRAPHS.gravityWellPullP2 : VOID_TELEGRAPHS.gravityWellPullP1;
          sim.sink.emit(
            { dim: st.dim },
            ['mk', m.id, st.wellX, st.wellZ, pullDur + VOID_TELEGRAPHS.gravityWellDetonate],
          );
          realm.burst(BURST.puff, st.wellX, st.wellY + 1.5, st.wellZ, 26, 0x8c3cff);
          realm.sound('portal', 0.96, 0.62, st.wellX, st.wellY + 1.4, st.wellZ);
          realm.sound('boss_telegraph', 0.94, 0.92, st.wellX, st.wellY + 1.4, st.wellZ);
        } else if (pick === 2) {
          // Attack 2 (atkState 3): Dimension Severance
          st.atkState = 3;
          const targetYaw = Math.atan2(dx, dz);
          const sweepDir: 1 | -1 = nextVoidRnd(st) < 0.5 ? 1 : -1;
          const sweepArc = isP2 ? SEVER_ARC_P2 : SEVER_ARC_P1;
          const range = isP2 ? SEVER_RANGE_P2 : SEVER_RANGE_P1;
          const startYaw = targetYaw - sweepArc * 0.5 * sweepDir;
          st.laser = {
            active: false,
            ox: m.x,
            oy: m.y + 1.5,
            oz: m.z,
            yaw: startYaw,
            startYaw,
            sweepArc,
            sweepDir,
            range,
            progress: 0,
          };
          const windup = isP2
            ? VOID_TELEGRAPHS.dimensionSeveranceWindupP2
            : VOID_TELEGRAPHS.dimensionSeveranceWindupP1;
          const tx1 = m.x + Math.sin(startYaw) * (range * 0.55);
          const tz1 = m.z + Math.cos(startYaw) * (range * 0.55);
          sim.sink.emit({ dim: st.dim }, ['mk', m.id, tx1, tz1, windup]);
          sim.sink.emit(
            { dim: st.dim },
            ['pbm', m.x, m.y + 1.5, m.z, m.x + Math.sin(startYaw) * range, m.y + 1.5, m.z + Math.cos(startYaw) * range, 0xd83cff, 0],
          );
          realm.burst(BURST.puff, m.x, m.y + 1.7, m.z, 24, 0xff2e84);
          realm.sound('boss_telegraph', 0.96, 1.06, m.x, m.y + 1.6, m.z);
          realm.sound('bell', 0.88, 1.24, m.x, m.y + 1.6, m.z);
        } else {
          // Attack 3 (atkState 4): Shattered Horizon Cascade (3 sequential teleport strikes)
          st.atkState = 4;
          st.cascadeStrike = 0;
          realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 22, 0xff3c88);
          realm.sound('boss_telegraph', 0.94, 1.28, m.x, m.y + 1.5, m.z);
        }
      }
    } else {
      st.atkTimer += dt;
      switch (st.activeAtk) {
        case 0: {
          // atkState 1: Rift-Step Cross-Cleave (telegraph blink -> dual X-cleave shockwave + P2 rift-echo)
          st.atkState = 1;
          m.vx = 0;
          m.vz = 0;
          const blinkTele = isP2 ? VOID_TELEGRAPHS.riftStepBlinkP2 : VOID_TELEGRAPHS.riftStepBlinkP1;

          if (st.atkTimer < blinkTele) {
            m.yaw = Math.atan2(dx, dz);
            const rem = blinkTele - st.atkTimer;
            if (rem <= VOID_TELEGRAPHS.riftStepParryWindow) {
              st.parryWindowT = rem;
              if (!st.glintEmitted) {
                st.glintEmitted = true;
                realm.sound('bell', 0.88, 1.44, m.x, m.y + 1.6, m.z);
                realm.burst(BURST.puff, st.blinkX, st.blinkY + 1.2, st.blinkZ, 16, 0xffe27a);
              }
            }
          } else if (st.atkStep === 0) {
            st.atkStep = 1;
            st.parryWindowT = 0;
            const departX = m.x;
            const departY = m.y;
            const departZ = m.z;

            // Blink to telegraphed flank spot
            if (realm.ready(Math.floor(st.blinkX), Math.floor(st.blinkZ))) {
              realm.burst(BURST.teleport, m.x, m.y + 1.4, m.z, m.h);
              m.x = st.blinkX;
              m.y = groundAt(realm, st.blinkX, st.blinkY, st.blinkZ);
              m.z = st.blinkZ;
              m.tpn++;
              m.vx = 0;
              m.vy = 0;
              m.vz = 0;
            }

            const ndx = target.body.x - m.x;
            const ndz = target.body.z - m.z;
            const baseYaw = Math.atan2(ndx, ndz);
            m.yaw = baseYaw;

            // Melee X-cleave check (parryable!)
            let broke = false;
            for (const q of realm.targets()) {
              const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
              if (qd <= RIFT_CLEAVE_REACH && Math.abs(q.body.y - m.y) < 2.8) {
                const res = strikePlayerParryable(
                  sim,
                  st,
                  m,
                  q,
                  isP2 ? 56 : 46,
                  m.x,
                  m.z,
                  9,
                  'edge',
                  VOID_PARRY_POSTURE_GAIN,
                );
                if (res.postureBroken) {
                  broke = true;
                  break;
                }
              }
            }
            if (broke) break;

            // Dual X-cleave shockwave projectiles (4 crossing rift moonblades forming an X)
            const oy = m.y + m.h * 0.52;
            const px = Math.cos(baseYaw);
            const pz = -Math.sin(baseYaw);
            const spd = isP2 ? 28 : 23;
            const projDmg = isP2 ? 48 : 38;
            const angles = [-0.36, -0.14, 0.14, 0.36];
            for (let i = 0; i < angles.length; i++) {
              const ang = baseYaw + angles[i];
              const ux = Math.sin(ang);
              const uz = Math.cos(ang);
              const sideOff = i < 2 ? -0.75 : 0.75;
              const yOff = i % 2 === 0 ? 0.28 : -0.22;
              fireVoidProj(
                realm,
                m,
                'moonblade',
                m.x + px * sideOff,
                oy + yOff,
                m.z + pz * sideOff,
                ux,
                0,
                uz,
                projDmg,
                spd,
              );
            }

            realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 28, 0xd84cff);
            realm.burst(BURST.slamRing, m.x, m.y + 0.25, m.z, 5, 0);
            realm.sound('blink_snap', 0.96, isP2 ? 1.24 : 1.08, m.x, m.y + 1.4, m.z);
            realm.sound('slash_finisher', 0.94, isP2 ? 1.2 : 1.04, m.x, m.y + 1.4, m.z);
            sim.sink.emit({ dim: st.dim }, ['k', 0.3]);

            // Phase 2 (*The Astral Singularity*): Rift-Echo followup at departure point
            if (isP2) {
              queueRiftEcho(sim, realm, st, m, departX, departY, departZ, VOID_TELEGRAPHS.riftEchoDelay, 48);
            }
          }

          if (st.atkTimer >= (isP2 ? 0.78 : 0.96)) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.parryWindowT = 0;
            st.glintEmitted = false;
            st.atkCd = 1.45 * cdMul;
          }
          break;
        }

        case 1: {
          // atkState 2: Gravity Well Implosion (inward pull ring -> delayed lethal void detonation, dodgeable by jump/wings)
          st.atkState = 2;
          m.yaw = Math.atan2(dx, dz);
          m.vx = 0;
          m.vz = 0;

          const pullDur = isP2 ? VOID_TELEGRAPHS.gravityWellPullP2 : VOID_TELEGRAPHS.gravityWellPullP1;
          const pullRadius = isP2 ? GRAVITY_PULL_RADIUS_P2 : GRAVITY_PULL_RADIUS_P1;
          const pullForce = isP2 ? GRAVITY_PULL_FORCE_P2 : GRAVITY_PULL_FORCE_P1;

          if (st.atkTimer < pullDur) {
            const prog = st.atkTimer / pullDur;
            for (const q of realm.targets()) {
              const qb = q.body;
              const qdx = st.wellX - qb.x;
              const qdz = st.wellZ - qb.z;
              const qd = Math.hypot(qdx, qdz);
              if (qd > 0.85 && qd < pullRadius) {
                const falloff = (1 - qd / pullRadius) * 0.55 + 0.45;
                const ramp = 0.65 + 0.7 * prog;
                const airResist = q.gliding || qb.gliding > 0 || qb.y - st.wellY >= VOID_GRAVITY_SAFE_JUMP_H ? 0.45 : 1.0;
                const pullStep = pullForce * falloff * ramp * airResist * dt;
                const ux = qdx / qd;
                const uz = qdz / qd;
                qb.kbx += ux * pullStep;
                qb.kbz += uz * pullStep;
                moveBody(realm, qb, ux * Math.min(qd - 0.8, pullStep * 0.28), 0, uz * Math.min(qd - 0.8, pullStep * 0.28));
                q.speedBudget = Math.max(q.speedBudget, Math.min(q.speedBudget + pullStep * 0.5, 18));
              }
            }
            if (st.atkStep === 0 && st.atkTimer >= pullDur * 0.5) {
              st.atkStep = 1;
              realm.burst(BURST.slamRing, st.wellX, st.wellY + 0.22, st.wellZ, Math.round(pullRadius * 0.65), 0);
              realm.sound('bell', 0.9, 0.84, st.wellX, st.wellY + 1.4, st.wellZ);
            }
          } else if (st.atkStep < 2) {
            st.atkStep = 2;
            const detRadius = isP2 ? GRAVITY_DETONATE_RADIUS_P2 : GRAVITY_DETONATE_RADIUS_P1;
            const detDelay = VOID_TELEGRAPHS.gravityWellDetonate;
            st.hazards.push({
              x: st.wellX,
              y: st.wellY,
              z: st.wellZ,
              timer: detDelay,
              radius: detRadius,
              innerRadius: 0,
              maxHeight: VOID_GRAVITY_SAFE_JUMP_H,
              dmg: isP2 ? 88 : 74,
              airborneDodgeable: true,
              kind: 'gravity_implosion',
            });
            sim.sink.emit({ dim: st.dim }, ['mk', m.id, st.wellX, st.wellZ, detDelay]);
            realm.burst(BURST.puff, st.wellX, st.wellY + 1.5, st.wellZ, 32, 0xff2e84);
            realm.sound('boss_telegraph', 0.98, 1.32, st.wellX, st.wellY + 1.4, st.wellZ);

            // Phase 2 (*The Astral Singularity*): outer expanding void-ring echo followup (also jump/wing-dodgeable)
            if (isP2) {
              const ringDelay = detDelay + 0.48;
              st.hazards.push({
                x: st.wellX,
                y: st.wellY,
                z: st.wellZ,
                timer: ringDelay,
                radius: 12.2,
                innerRadius: 5.5,
                maxHeight: VOID_GRAVITY_SAFE_JUMP_H,
                dmg: 58,
                airborneDodgeable: true,
                kind: 'void_ring',
              });
              sim.sink.emit({ dim: st.dim }, ['mk', m.id, st.wellX, st.wellZ, ringDelay]);
            }
          }

          if (st.atkTimer >= pullDur + VOID_TELEGRAPHS.gravityWellDetonate + 0.2) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = 1.6 * cdMul;
          }
          break;
        }

        case 2: {
          // atkState 3: Dimension Severance (telegraphed sweeping crimson-violet laser arc)
          st.atkState = 3;
          m.vx = 0;
          m.vz = 0;

          const windup = isP2
            ? VOID_TELEGRAPHS.dimensionSeveranceWindupP2
            : VOID_TELEGRAPHS.dimensionSeveranceWindupP1;
          const sweepDur = isP2
            ? VOID_TELEGRAPHS.dimensionSeveranceSweepP2
            : VOID_TELEGRAPHS.dimensionSeveranceSweepP1;

          st.laser.ox = m.x;
          st.laser.oy = m.y + 1.5;
          st.laser.oz = m.z;

          if (st.atkTimer < windup) {
            st.laser.active = false;
            st.laser.yaw = st.laser.startYaw;
            st.laser.progress = 0;
            m.yaw = st.laser.startYaw;
          } else if (st.atkTimer <= windup + sweepDur) {
            const prog = Math.min(1, (st.atkTimer - windup) / sweepDur);
            const curYaw = st.laser.startYaw + st.laser.sweepArc * st.laser.sweepDir * prog;
            st.laser.active = true;
            st.laser.yaw = curYaw;
            st.laser.progress = prog;
            m.yaw = curYaw;

            const dirX = Math.sin(curYaw);
            const dirZ = Math.cos(curYaw);
            const ex = st.laser.ox + dirX * st.laser.range;
            const ez = st.laser.oz + dirZ * st.laser.range;

            if (st.atkStep === 0) {
              st.atkStep = 1;
              realm.sound('slash_finisher', 0.98, 0.82, m.x, m.y + 1.5, m.z);
              sim.sink.emit({ dim: st.dim }, ['k', 0.36]);
            }

            // Broadcast crimson-violet laser beam segment along the sweep
            sim.sink.emit(
              { dim: st.dim },
              ['pbm', st.laser.ox, st.laser.oy, st.laser.oz, ex, st.laser.oy, ez, 0xe82888, isP2 ? 2 : 1],
            );

            // Emit crimson-violet rift-ray pulses at 3 points during sweep
            const pulseIdx = Math.floor(prog * 3) + 1;
            if (pulseIdx > st.atkStep) {
              st.atkStep = pulseIdx;
              fireVoidProj(
                realm,
                m,
                'prismray',
                st.laser.ox + dirX * 1.1,
                st.laser.oy,
                st.laser.oz + dirZ * 1.1,
                dirX,
                0,
                dirZ,
                isP2 ? 46 : 38,
                isP2 ? 32 : 27,
              );
              // Phase 2 (*The Astral Singularity*): leave delayed rift-echo detonations along the severed arc
              if (isP2) {
                const echoDist = Math.min(st.laser.range * 0.6, Math.max(5.5, dist));
                queueRiftEcho(
                  sim,
                  realm,
                  st,
                  m,
                  st.laser.ox + dirX * echoDist,
                  m.y,
                  st.laser.oz + dirZ * echoDist,
                  VOID_TELEGRAPHS.riftEchoDelay,
                  46,
                );
              }
            }

            // Sweeping beam hit-test (once per target per sweep; dodgeable by jumping high, wings, dash i-frames, or flanking)
            const beamFloorY = groundAt(realm, m.x, m.y, m.z);
            for (const q of realm.targets()) {
              if (st.sweepHitIds.includes(q.id)) continue;
              const rx = q.body.x - st.laser.ox;
              const rz = q.body.z - st.laser.oz;
              const along = rx * dirX + rz * dirZ;
              if (along >= 0.5 && along <= st.laser.range) {
                const perp = Math.abs(rx * dirZ - rz * dirX);
                const relY = q.body.y - beamFloorY;
                const highSafe = relY >= SEVER_BEAM_SAFE_JUMP_H || q.gliding || q.body.gliding > 0;
                if (!highSafe && perp <= SEVER_BEAM_HALF_WIDTH && relY >= -1.2) {
                  st.sweepHitIds.push(q.id);
                  hurtPlayer(
                    sim,
                    q,
                    isP2 ? 64 : 52,
                    st.laser.ox + dirX * along,
                    st.laser.oz + dirZ * along,
                    VOID_BOSS_NAME,
                    m,
                    9,
                    'fire',
                  );
                }
              }
            }
          } else {
            st.laser.active = false;
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.sweepHitIds.length = 0;
            st.atkCd = 1.55 * cdMul;
          }
          break;
        }

        case 3: {
          // atkState 4: Shattered Horizon Cascade (3 sequential teleport strikes with crisp parry windows)
          st.atkState = 4;
          m.vx = 0;
          m.vz = 0;

          const strikeTele = isP2
            ? VOID_TELEGRAPHS.cascadeStrikeTelegraphP2
            : VOID_TELEGRAPHS.cascadeStrikeTelegraphP1;
          const strikeRec = isP2
            ? VOID_TELEGRAPHS.cascadeStrikeRecoveryP2
            : VOID_TELEGRAPHS.cascadeStrikeRecoveryP1;
          const slotDur = strikeTele + strikeRec;
          const strikeIdx = Math.min(CASCADE_STRIKES - 1, Math.floor(st.atkStep / 2));
          const localT = st.atkTimer - strikeIdx * slotDur;

          // Step A: Blink to flanking position for strike `strikeIdx` once its slot begins
          if (st.atkStep === strikeIdx * 2 && localT >= 0) {
            st.atkStep = strikeIdx * 2 + 1;
            st.cascadeStrike = strikeIdx + 1;
            st.glintEmitted = false;
            st.parryWindowT = 0;

            const baseAng =
              Math.atan2(m.x - target.body.x, m.z - target.body.z) +
              (strikeIdx === 0 ? 0.6 : 2.094) +
              (nextVoidRnd(st) - 0.5) * 0.3;
            const bx = target.body.x + Math.sin(baseAng) * CASCADE_BLINK_DIST;
            const bz = target.body.z + Math.cos(baseAng) * CASCADE_BLINK_DIST;
            if (realm.ready(Math.floor(bx), Math.floor(bz))) {
              realm.burst(BURST.teleport, m.x, m.y + 1.4, m.z, m.h);
              m.x = bx;
              m.y = groundAt(realm, bx, target.body.y, bz);
              m.z = bz;
              m.tpn++;
            }
            m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);
            sim.sink.emit({ dim: st.dim }, ['mk', m.id, m.x, m.z, strikeTele]);
            realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 18, 0xd84cff);
            realm.sound('blink_snap', 0.92, 1.15 + strikeIdx * 0.1, m.x, m.y + 1.4, m.z);
          }

          // Step B: Crisp parry window glint before strike impact
          if (st.atkStep === strikeIdx * 2 + 1 && localT < strikeTele) {
            m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);
            const rem = strikeTele - localT;
            if (rem <= VOID_TELEGRAPHS.cascadeParryWindow) {
              st.parryWindowT = rem;
              if (!st.glintEmitted) {
                st.glintEmitted = true;
                realm.sound('bell', 0.92, 1.42 + strikeIdx * 0.12, m.x, m.y + 1.6, m.z);
                realm.burst(BURST.puff, m.x, m.y + 1.8, m.z, 14, 0xffe27a);
              }
            }
          }

          // Step C: Execute teleport strike impact (crisp parry window check + rift projectiles + P2 echo)
          if (st.atkStep === strikeIdx * 2 + 1 && localT >= strikeTele) {
            st.atkStep = strikeIdx * 2 + 2;
            st.parryWindowT = 0;

            const sdx = target.body.x - m.x;
            const sdz = target.body.z - m.z;
            const strikeYaw = Math.atan2(sdx, sdz);
            m.yaw = strikeYaw;

            let broke = false;
            for (const q of realm.targets()) {
              const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
              if (qd <= CASCADE_STRIKE_REACH && Math.abs(q.body.y - m.y) < 2.8) {
                const res = strikePlayerParryable(
                  sim,
                  st,
                  m,
                  q,
                  (isP2 ? 48 : 40) + strikeIdx * 4,
                  m.x,
                  m.z,
                  8,
                  'edge',
                  VOID_CASCADE_PARRY_POSTURE_GAIN,
                );
                if (res.parried) {
                  st.cascadeParries++;
                }
                if (res.postureBroken) {
                  broke = true;
                  break;
                }
              }
            }
            if (broke) break;

            // Twin tight crossing slash waves on each cascade strike
            const oy = m.y + m.h * 0.5;
            const spd = isP2 ? 27 : 23;
            for (const off of [-0.18, 0.18]) {
              const ang = strikeYaw + off;
              fireVoidProj(
                realm,
                m,
                'moonblade',
                m.x + Math.sin(ang) * 0.7,
                oy,
                m.z + Math.cos(ang) * 0.7,
                Math.sin(ang),
                0,
                Math.cos(ang),
                isP2 ? 42 : 34,
                spd,
              );
            }

            realm.burst(BURST.puff, m.x, m.y + 1.4, m.z, 22, 0xff3c88);
            realm.sound('slash_finisher', 0.94, 1.08 + strikeIdx * 0.1, m.x, m.y + 1.3, m.z);
            sim.sink.emit({ dim: st.dim }, ['k', 0.24]);

            // Phase 2 (*The Astral Singularity*): leave a delayed rift-echo at each cascade strike
            if (isP2) {
              queueRiftEcho(sim, realm, st, m, m.x, m.y, m.z, VOID_TELEGRAPHS.riftEchoDelay, 42);
            }
          }

          if (st.atkStep >= CASCADE_STRIKES * 2 && st.atkTimer >= CASCADE_STRIKES * slotDur) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.cascadeStrike = 0;
            st.parryWindowT = 0;
            st.glintEmitted = false;
            st.atkCd = 1.65 * cdMul;
          }
          break;
        }
      }
    }
  } else {
    st.atkState = 0;
    st.activeAtk = -1;
    st.parryWindowT = 0;
    st.laser.active = false;
  }

  // Periodic 3D Void Sovereign state sync every 0.1s
  st.syncAcc += dt;
  if (st.syncAcc >= SYNC_INTERVAL) {
    st.syncAcc = 0;
    emitVdb(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
  }

  return st;
}
