// Nāga-Śīta, The Frost-Reign Sovereign — pure deterministic sim encounter controller.
// PeoplsCraft's 4th bespoke Domain-Shift Boss: a lethal, hyper-telegraphed, zero-minion-spam
// glacial halberd-lance sovereign who freezes the horizon into the Glacial Abyssal Spire (`['dm', 4, ...]`).
import { ITEMS } from '../data/items';
import { BURST, type Fx } from './fx';
import type { Mob } from './mobs';
import { moveBody } from './physics';
import { hurtPlayer, type SimPlayer } from './player';
import type { Realm } from './realm';
import { standSpot } from './rules';
import type { Sim } from './sim';

export const FROST_HP = 7800;
export const FROST_PHASE2_RATIO = 0.52;
export const FROST_TRANSITION_SEC = 5.4;

const PHASE2_CD_MUL = 0.65; // 35% faster attack cadence in Phase 2
const ENCOUNTER_TIMEOUT = 300;
const SYNC_INTERVAL = 0.1;

// Brief frostbite chill slow applied by frost-wake & glacial impacts
export const FROST_CHILL_DUR = 2.0;
export const FROST_CHILL_MOVE_MUL = 0.62;

// Attack 0 (atkState 1): Glacial Thrust Dash
const THRUST_WINDUP = 0.52;
const THRUST_DIST = 15;
const THRUST_SPEED = 38;
const THRUST_WAKE_COUNT = 4;

// Attack 1 (atkState 2): Permafrost Crescent Sweep
const SWEEP_WINDUP = 0.48;
const SWEEP_CLEAVE_REACH = 5.4;
const SWEEP_BLADE_COUNT = 6;
const SWEEP_RING_INNER = 3.5;
const SWEEP_RING_RADIUS = 7.5;

// Attack 2 (atkState 3): Absolute Zero Hail-Spears
const HAIL_HEIGHT = 7.5;
const HAIL_RISE_DUR = 0.28;
const HAIL_HOVER_DUR = 0.42;
const HAIL_SPEAR_COUNT = 7;
const HAIL_TELEGRAPH_SEC = 0.65;

// Attack 3 (atkState 5, Phase 2): Glacial Crown Cataclysm
const CATACLYSM_CHANNEL = 0.68;
const CATACLYSM_LANCE_COUNT = 8;
const CATACLYSM_WAVE1_RADIUS = 9.0;
const CATACLYSM_WAVE2_INNER = 4.0;
const CATACLYSM_WAVE2_RADIUS = 13.5;
const CATACLYSM_SAFE_JUMP_H = 1.85;

export interface FrostHazard {
  x: number;
  y: number;
  z: number;
  timer: number;
  radius: number;
  innerRadius: number;
  maxHeight: number;
  dmg: number;
  kind: 'frost_wake' | 'frost_ring' | 'glacier_spear' | 'frost_nova';
}

export interface FrostChillEntry {
  timer: number;
  restoreMult: number;
}

export interface FrostBossState {
  dim: number;
  mobId: number;
  originX: number;
  originY: number;
  originZ: number;
  phase: 1 | 2;
  /** Invulnerable Glacial Abyssal Spire Domain-Shift transition hold remaining seconds (5.4s on Phase 2 entry). */
  transitionT: number;
  /**
   * 0 stalk/neutral,
   * 1 Glacial Thrust Dash,
   * 2 Permafrost Crescent Sweep,
   * 3 Absolute Zero Hail-Spears,
   * 4 Phase 2 Frost Ascension Domain-Shift transition,
   * 5 Glacial Crown Cataclysm (Phase 2).
   */
  atkState: 0 | 1 | 2 | 3 | 4 | 5;
  atkTimer: number;
  atkCd: number;
  atkSeq: number;
  syncAcc: number;
  timeout: number;
  maxHp: number;
  /** Internal deterministic attack runner fields. */
  activeAtk: -1 | 0 | 1 | 2 | 3;
  atkStep: number;
  dashX: number;
  dashZ: number;
  dashRem: number;
  thrustHit: boolean;
  wakeDropped: number;
  hoverBaseY: number;
  hoverApexY: number;
  hazards: FrostHazard[];
  /** Active brief chill slow timers keyed by SimPlayer record id. */
  chilled: Record<string, FrostChillEntry>;
  lastX: number;
  lastY: number;
  lastZ: number;
}

function emitFrs(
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
    ['frs', mobId, phase, atkState, x, y, z, yaw, hp, maxHp] as unknown as Fx,
  );
}

function fireFrostProj(
  realm: Realm,
  m: Mob,
  kind: 'prismray' | 'aetherbolt',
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
    pr.el = 'frost';
  }
}

function groundAt(realm: Realm, x: number, refY: number, z: number): number {
  return realm.ready(Math.floor(x), Math.floor(z))
    ? standSpot(realm, Math.floor(x), Math.floor(refY + 1), Math.floor(z))[1]
    : refY;
}

/** Apply a brief deterministic frostbite chill slow to a player who actually took frost damage. */
function applyChillSlow(realm: Realm, st: FrostBossState, q: SimPlayer, dur = FROST_CHILL_DUR): void {
  const existing = st.chilled[q.id];
  if (!existing) {
    st.chilled[q.id] = { timer: dur, restoreMult: q.body.moveMult };
  } else {
    existing.timer = Math.max(existing.timer, dur);
  }
  q.body.moveMult = Math.min(q.body.moveMult, FROST_CHILL_MOVE_MUL);
  q.body.vx *= 0.5;
  q.body.vz *= 0.5;
  realm.burst(BURST.puff, q.body.x, q.body.y + 0.9, q.body.z, 12, 0x9cf0ff);
}

function tickChills(sim: Sim, st: FrostBossState, dt: number): void {
  for (const id of Object.keys(st.chilled)) {
    const entry = st.chilled[id];
    const p = sim.players.get(id);
    entry.timer -= dt;
    if (!p || entry.timer <= 0) {
      if (p) p.body.moveMult = entry.restoreMult;
      delete st.chilled[id];
    } else {
      p.body.moveMult = Math.min(p.body.moveMult, FROST_CHILL_MOVE_MUL);
    }
  }
}

function clearAllChills(sim: Sim, st: FrostBossState): void {
  for (const id of Object.keys(st.chilled)) {
    const entry = st.chilled[id];
    const p = sim.players.get(id);
    if (p) p.body.moveMult = entry.restoreMult;
    delete st.chilled[id];
  }
}

function queueFrostWake(
  sim: Sim,
  realm: Realm,
  st: FrostBossState,
  m: Mob,
  x: number,
  y: number,
  z: number,
  idx: number,
  isP2: boolean,
): void {
  const timer = 0.48 + idx * 0.16;
  const wy = groundAt(realm, x, y, z);
  st.hazards.push({
    x,
    y: wy,
    z,
    timer,
    radius: 3.2,
    innerRadius: 0,
    maxHeight: 3.0,
    dmg: isP2 ? 46 : 38,
    kind: 'frost_wake',
  });
  sim.sink.emit({ dim: st.dim }, ['mk', m.id, x, z, timer]);
  realm.burst(BURST.puff, x, wy + 0.55, z, 10, 0x8cf4ff);
}

function tickHazards(sim: Sim, realm: Realm, st: FrostBossState, m: Mob, dt: number): void {
  for (let i = st.hazards.length - 1; i >= 0; i--) {
    const h = st.hazards[i];
    h.timer -= dt;
    if (h.timer > 0) continue;

    st.hazards.splice(i, 1);
    if (h.kind === 'frost_wake') {
      // Delayed crystalline frost-spike burst along Glacial Thrust Dash wake
      realm.burst(BURST.puff, h.x, h.y + 0.9, h.z, 22, 0x7ceeff);
      realm.burst(BURST.puff, h.x, h.y + 2.1, h.z, 14, 0xe8fbff);
      realm.burst(BURST.slamRing, h.x, h.y + 0.2, h.z, Math.round(h.radius), 0);
      realm.sound('slam', 0.86, 1.24, h.x, h.y + 0.9, h.z);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd < h.radius && Math.abs(q.body.y - h.y) < h.maxHeight) {
          const dealt = hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 8, 'loose');
          if (dealt > 0) applyChillSlow(realm, st, q);
        }
      }
    } else if (h.kind === 'frost_ring') {
      // Expanding 7.5-block Permafrost frost ring (jump, wings, or parry to clear cleanly)
      realm.burst(BURST.slamRing, h.x, h.y + 0.25, h.z, Math.round(h.radius), 0);
      realm.burst(BURST.puff, h.x, h.y + 0.85, h.z, 32, 0x6ce8ff);
      realm.burst(BURST.puff, h.x, h.y + 1.4, h.z, 20, 0xffffff);
      realm.sound('slam', 0.92, 1.15, h.x, h.y + 0.4, h.z);
      sim.sink.emit({ dim: st.dim }, ['k', 0.3]);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd >= h.innerRadius && qd <= h.radius && Math.abs(q.body.y - h.y) < h.maxHeight) {
          const dealt = hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 9, 'loose');
          if (dealt > 0) applyChillSlow(realm, st, q);
        }
      }
    } else if (h.kind === 'glacier_spear') {
      // Telegraphed crystalline glacier spear sky-to-ground detonation
      realm.burst(BURST.puff, h.x, h.y + 0.9, h.z, 22, 0x8ef2ff);
      realm.burst(BURST.puff, h.x, h.y + 2.8, h.z, 18, 0xeefbff);
      realm.burst(BURST.slamRing, h.x, h.y + 0.2, h.z, Math.round(h.radius), 0);
      realm.sound('slam', 0.88, 1.32, h.x, h.y + 1.0, h.z);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd < h.radius && Math.abs(q.body.y - h.y) < h.maxHeight) {
          const dealt = hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 8, 'loose');
          if (dealt > 0) applyChillSlow(realm, st, q);
        }
      }
    } else {
      // Sweeping low-altitude Glacial Crown Cataclysm frost nova wave (safe to jump/airborne-dodge over!)
      realm.burst(BURST.slamRing, h.x, h.y + 0.22, h.z, Math.round(h.radius), 0);
      realm.burst(BURST.puff, h.x, h.y + 0.8, h.z, 36, 0x72e8ff);
      realm.burst(BURST.puff, h.x, h.y + 1.5, h.z, 24, 0xf0fcff);
      realm.sound('slam', 0.98, 0.96, h.x, h.y + 0.6, h.z);
      sim.sink.emit({ dim: st.dim }, ['k', 0.38]);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        const relY = q.body.y - h.y;
        if (qd >= h.innerRadius && qd <= h.radius && relY >= -1.2 && relY < h.maxHeight) {
          const dealt = hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 11, 'loose');
          if (dealt > 0) applyChillSlow(realm, st, q);
        }
      }
    }
  }
}

function concludeFrostVictory(sim: Sim, st: FrostBossState): null {
  const realm = sim.realms[st.dim];
  clearAllChills(sim, st);
  sim.addFlag('domain:frost');
  if (st.phase === 2) {
    sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
  }
  emitFrs(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);

  const lx = st.lastX;
  const ly = st.lastY + 1.2;
  const lz = st.lastZ;

  // Guaranteed Boss Signature Weapon drop: sculpted 3D Glacial Halberd
  if (ITEMS.has('glacial_halberd')) {
    realm.drops.spawn(lx - 0.35, ly + 0.1, lz + 0.25, { k: 'glacial_halberd', n: 1 });
  }
  // Guaranteed Boss Trophy: Glacies Frost-Crown
  if (ITEMS.has('trophy_glacies')) {
    realm.drops.spawn(lx + 0.35, ly + 0.25, lz + 0.45, { k: 'trophy_glacies', n: 1 });
  }

  // Guaranteed glacial endgame weapon drop (valid keys from src/data/items.ts)
  const primaryGear = sim.rnd() < 0.5 ? 'seam_reaper' : 'prism_raillance';
  const altGear = primaryGear === 'seam_reaper' ? 'prism_raillance' : 'seam_reaper';
  const gearKey = ITEMS.has(primaryGear) ? primaryGear : ITEMS.has(altGear) ? altGear : '';
  if (gearKey) {
    realm.drops.spawn(lx, ly, lz, { k: gearKey, n: 1 });
  }

  // Guaranteed 3-5 Gahan Bars (eclipse_bar)
  const bars = 3 + Math.floor(sim.rnd() * 3);
  if (ITEMS.has('eclipse_bar')) {
    realm.drops.spawn(lx + 0.5, ly + 0.15, lz + 0.3, { k: 'eclipse_bar', n: bars });
  }

  // Guaranteed 4-7 Fallen Star Shards (star_shard)
  const shards = 4 + Math.floor(sim.rnd() * 4);
  if (ITEMS.has('star_shard')) {
    realm.drops.spawn(lx - 0.5, ly + 0.18, lz + 0.35, { k: 'star_shard', n: shards });
  }

  // Guaranteed 5-8 Seam Essence (seam_essence)
  const ess = 5 + Math.floor(sim.rnd() * 4);
  if (ITEMS.has('seam_essence')) {
    realm.drops.spawn(lx + 0.35, ly + 0.22, lz - 0.45, { k: 'seam_essence', n: ess });
  }

  // Guaranteed Active Skill Scroll: scroll_frost_ring or scroll_gloom_chains
  const primaryScroll = sim.rnd() < 0.5 ? 'scroll_frost_ring' : 'scroll_gloom_chains';
  const altScroll = primaryScroll === 'scroll_frost_ring' ? 'scroll_gloom_chains' : 'scroll_frost_ring';
  const scrollKey = ITEMS.has(primaryScroll) ? primaryScroll : ITEMS.has(altScroll) ? altScroll : '';
  if (scrollKey) {
    realm.drops.spawn(lx - 0.45, ly + 0.24, lz - 0.4, { k: scrollKey, n: 1 });
  }

  // 40% bonus Echo Companion drop: prism_seraph_echo or cleft_moon_echo
  if (sim.rnd() < 0.4) {
    const primaryEcho = sim.rnd() < 0.5 ? 'prism_seraph_echo' : 'cleft_moon_echo';
    const altEcho = primaryEcho === 'prism_seraph_echo' ? 'cleft_moon_echo' : 'prism_seraph_echo';
    const echoKey = ITEMS.has(primaryEcho) ? primaryEcho : ITEMS.has(altEcho) ? altEcho : '';
    if (echoKey) {
      realm.drops.spawn(lx, ly + 0.42, lz + 0.5, { k: echoKey, n: 1 });
    }
  }

  realm.burst(BURST.puff, lx, ly, lz, 60, 0x7ceeff);
  realm.burst(BURST.puff, lx, ly + 0.8, lz, 38, 0xf0fcff);
  realm.burst(BURST.slamRing, lx, Math.max(0.2, st.lastY + 0.2), lz, 10, 0);
  sim.sink.emit({ dim: st.dim }, ['s', 'levelup', 1, 1]);
  return null;
}

/** Summon Nāga-Śīta, The Frost-Reign Sovereign in Phase 1 at `(x + 0.5, y + 1.2, z + 6.0)`. */
export function startFrostBoss(sim: Sim, p: SimPlayer, x: number, y: number, z: number): FrostBossState | null {
  const realm = sim.realms[p.dim];
  const sx = x + 0.5;
  const sz = z + 6.0;
  const sy = realm.ready(Math.floor(sx), Math.floor(sz))
    ? Math.max(y + 1.2, standSpot(realm, Math.floor(sx), Math.floor(y + 1), Math.floor(sz))[1])
    : y + 1.2;

  const m = realm.mobs.spawn('shardling', sx, sy, sz);
  if (!m) return null;

  m.hp = FROST_HP;
  m.maxHp = FROST_HP;
  m.hw = 0.88;
  m.h = 3.8;
  m.dmgMul = 1.5;
  m.event = true;
  m.yaw = Math.atan2(p.body.x - m.x, p.body.z - m.z);
  m.ry = m.yaw;
  m.tp = p;
  m.tpT = 30;

  sim.sink.emit({ dim: p.dim }, ['s', 'roar', 1.0, 0.72]);
  sim.sink.emit({ dim: p.dim }, ['s', 'bell', 0.92, 1.32]);
  sim.sink.emit({ dim: p.dim }, ['k', 0.46]);
  realm.burst(BURST.puff, m.x, m.y + 1.9, m.z, 46, 0x7ceeff);
  realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 7, 0);
  emitFrs(sim, p.dim, m.id, 1, 0, m.x, m.y, m.z, m.yaw, m.hp, m.maxHp);

  return {
    dim: p.dim,
    mobId: m.id,
    originX: x + 0.5,
    originY: y,
    originZ: z + 0.5,
    phase: 1,
    transitionT: 0,
    atkState: 0,
    atkTimer: 0,
    atkCd: 1.15,
    atkSeq: 0,
    syncAcc: 0,
    timeout: ENCOUNTER_TIMEOUT,
    maxHp: FROST_HP,
    activeAtk: -1,
    atkStep: 0,
    dashX: 0,
    dashZ: 1,
    dashRem: 0,
    thrustHit: false,
    wakeDropped: 0,
    hoverBaseY: m.y,
    hoverApexY: m.y + HAIL_HEIGHT,
    hazards: [],
    chilled: {},
    lastX: m.x,
    lastY: m.y,
    lastZ: m.z,
  };
}

/** Summon Nāga-Śīta (if not already active) and immediately trigger the Phase 2 Glacial Abyssal Spire cutscene (`['dm', 4, ...]`). */
export function triggerFrostCutscene(
  sim: Sim,
  p: SimPlayer,
  cur: FrostBossState | null = null,
): FrostBossState | null {
  const b = p.body;
  let st = cur;
  if (!st || st.dim !== p.dim) {
    st = startFrostBoss(sim, p, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
  }
  if (!st) return null;
  const realm = sim.realms[st.dim];
  const m = realm.mobs.byId(st.mobId);
  if (m && m.active && st.phase === 1) {
    m.hp = Math.min(m.hp, Math.floor(st.maxHp * FROST_PHASE2_RATIO));
    st = tickFrostBoss(sim, st, 0.016);
  } else if (m && m.active) {
    const faceYaw = Math.atan2(m.x - b.x, m.z - b.z);
    sim.sink.emit({ dim: st.dim }, ['dm', 4, m.x, m.y + 1.4, m.z, faceYaw, 240]);
  }
  return st;
}

/** Advance Nāga-Śīta's encounter state machine, Glacial Abyssal Spire Phase 2 transition, attacks, and victory loot. */
export function tickFrostBoss(sim: Sim, st: FrostBossState | null, dt: number): FrostBossState | null {
  if (!st) return null;
  const realm = sim.realms[st.dim];
  if (!realm) return null;

  const m = realm.mobs.byId(st.mobId);
  const phase2Floor = Math.floor(st.maxHp * FROST_PHASE2_RATIO);

  // Victory check when backing mob is gone/inactive, or defeated outside the invulnerable transition hold
  if (!m || !m.active) return concludeFrostVictory(sim, st);
  if (st.transitionT <= 0 && m.hp <= 0) {
    realm.mobs.remove(m, 1);
    return concludeFrostVictory(sim, st);
  }

  st.lastX = m.x;
  st.lastY = m.y;
  st.lastZ = m.z;
  // Prevent generic MobSim age-based despawning while the encounter is active
  m.age = 0;

  // Advance brief player chill timers cleanly
  tickChills(sim, st, dt);

  // Timeout or empty realm withdraws the boss cleanly with zero victory loot
  st.timeout -= dt;
  if (st.timeout <= 0 || !realm.players.length) {
    clearAllChills(sim, st);
    realm.mobs.remove(m, 2);
    if (st.phase === 2) {
      sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
    }
    emitFrs(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    return null;
  }

  const target = realm.nearest(m.x, m.y, m.z, 96);

  // Phase 2 Transition: crossing <= 52% HP triggers the 5.4s Glacial Abyssal Spire cutscene ONCE
  if (st.phase === 1 && m.hp / st.maxHp <= FROST_PHASE2_RATIO) {
    st.phase = 2;
    st.transitionT = FROST_TRANSITION_SEC;
    st.atkState = 4;
    st.activeAtk = -1;
    st.atkTimer = 0;
    st.atkStep = 0;
    st.hazards.length = 0;
    st.syncAcc = 0;

    m.vx = 0;
    m.vy = 0;
    m.vz = 0;
    m.kbx = 0;
    m.kbz = 0;
    m.hp = Math.max(m.hp, phase2Floor);

    const faceYaw = target ? Math.atan2(m.x - target.body.x, m.z - target.body.z) : m.yaw;
    if (target) m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);

    // Broadcast 5.4s Glacial Abyssal Spire Dimension-Shift (Domain ID 4)
    sim.sink.emit({ dim: st.dim }, ['dm', 4, m.x, m.y + 1.4, m.z, faceYaw, 240]);
    emitFrs(sim, st.dim, m.id, 2, 4, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 52, 0x72e8ff);
    realm.burst(BURST.puff, m.x, m.y + 2.9, m.z, 38, 0xf0fcff);
    sim.sink.emit({ dim: st.dim }, ['s', 'roar', 1.0, 0.58]);
    sim.sink.emit({ dim: st.dim }, ['k', 0.54]);
    return st;
  }

  // Invulnerable 5.4s Frost Ascension Cutscene Hold (ZERO minion spawning!)
  if (st.transitionT > 0) {
    st.transitionT -= dt;
    if (m.hp < phase2Floor) m.hp = phase2Floor;
    m.vx = 0;
    m.vy = 0;
    m.vz = 0;
    m.kbx = 0;
    m.kbz = 0;
    if (target) m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);

    if (st.transitionT <= 0) {
      st.transitionT = 0;
      st.atkState = 0;
      st.atkCd = 0.55;
      st.syncAcc = 0;
      sim.sink.emit({ dim: st.dim }, ['k', 0.5]);
      sim.sink.emit({ dim: st.dim }, ['s', 'horn', 0.98, 1.08]);
      realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 10, 0);
      realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 42, 0x8ef2ff);
      emitFrs(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
      return st;
    }

    st.syncAcc += dt;
    if (st.syncAcc >= SYNC_INTERVAL) {
      st.syncAcc = 0;
      emitFrs(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    }
    return st;
  }

  // Advance pending telegraphed frost-wake spikes, frost rings, glacier spears, and cataclysm novas
  if (st.hazards.length) {
    tickHazards(sim, realm, st, m, dt);
  }

  // Active Duel Combat AI (Phase 1: 3-move rotation, Phase 2: 4-move rotation + 35% faster cadence)
  const isP2 = st.phase === 2;
  const cdMul = isP2 ? PHASE2_CD_MUL : 1;

  if (target) {
    const dx = target.body.x - m.x;
    const dz = target.body.z - m.z;
    const dist = Math.hypot(dx, dz) || 1;
    m.tp = target;
    m.tpT = 10;

    if (st.activeAtk === -1) {
      st.atkState = 0;
      m.yaw = Math.atan2(dx, dz);
      st.atkCd -= dt;
      if (st.atkCd <= 0) {
        const mod = isP2 ? 4 : 3;
        const pick = (st.atkSeq % mod) as 0 | 1 | 2 | 3;
        st.atkSeq++;
        st.activeAtk = pick;
        st.atkTimer = 0;
        st.atkStep = 0;

        if (pick === 0) {
          st.atkState = 1;
          st.dashX = dx / dist;
          st.dashZ = dz / dist;
          st.dashRem = THRUST_DIST;
          st.thrustHit = false;
          st.wakeDropped = 0;
          realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 20, 0x8ef2ff);
          realm.sound('magic', 0.88, 1.38, m.x, m.y + 1.4, m.z);
        } else if (pick === 1) {
          st.atkState = 2;
          realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 18, 0x6ce8ff);
          realm.sound('swing', 0.88, 0.86, m.x, m.y + 1.3, m.z);
        } else if (pick === 2) {
          st.atkState = 3;
          st.hoverBaseY = m.y;
          st.hoverApexY = m.y + HAIL_HEIGHT;
          realm.burst(BURST.puff, m.x, m.y + 0.5, m.z, 22, 0x8ef2ff);
          realm.sound('teleport', 0.9, 1.35, m.x, m.y + 1.1, m.z);
        } else {
          st.atkState = 5;
          st.hoverBaseY = m.y;
          st.hoverApexY = m.y + 1.6;
          realm.burst(BURST.puff, m.x, m.y + 2.5, m.z, 28, 0xc4f8ff);
          realm.sound('roar', 0.96, 0.74, m.x, m.y + 2.0, m.z);
        }
      }
    } else {
      st.atkTimer += dt;
      switch (st.activeAtk) {
        case 0: {
          // Attack 0 (atkState 1): Glacial Thrust Dash
          // 0.52s crouched frost-lance telegraph -> supersonic 15-block piercing ice-dash + 4 delayed frost-spike bursts
          st.atkState = 1;
          if (st.atkTimer < THRUST_WINDUP) {
            if (st.atkTimer < 0.34) {
              st.dashX = dx / dist;
              st.dashZ = dz / dist;
              m.yaw = Math.atan2(dx, dz);
            }
            m.vx = 0;
            m.vz = 0;
            if (st.atkStep === 0 && st.atkTimer >= 0.28) {
              st.atkStep = 1;
              realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 18, 0xe8fbff);
              realm.sound('bell', 0.82, 1.42, m.x, m.y + 1.4, m.z);
              realm.sound('boss_telegraph', 0.92, 1.18, m.x, m.y + 1.4, m.z);
            }
          } else {
            if (st.atkStep < 2) {
              st.atkStep = 2;
              st.dashRem = THRUST_DIST;
              st.thrustHit = false;
              st.wakeDropped = 0;
              realm.burst(BURST.puff, m.x, m.y + 1.4, m.z, 26, 0x9cf0ff);
              realm.sound('blink_snap', 0.96, 1.3, m.x, m.y + 1.2, m.z);
              realm.sound('slash_finisher', 0.92, isP2 ? 1.24 : 1.08, m.x, m.y + 1.2, m.z);
              sim.sink.emit({ dim: st.dim }, ['k', 0.26]);
            }

            if (st.dashRem > 0.001) {
              const step = Math.min(st.dashRem, THRUST_SPEED * dt);
              moveBody(realm, m, st.dashX * step, 0, st.dashZ * step);
              st.dashRem = Math.max(0, st.dashRem - step);
              m.vx = st.dashX * THRUST_SPEED;
              m.vz = st.dashZ * THRUST_SPEED;
              m.yaw = Math.atan2(st.dashX, st.dashZ);

              const traveled = THRUST_DIST - st.dashRem;
              while (st.wakeDropped < THRUST_WAKE_COUNT && traveled >= (st.wakeDropped + 1) * 3.4) {
                queueFrostWake(sim, realm, st, m, m.x, m.y, m.z, st.wakeDropped, isP2);
                st.wakeDropped++;
              }

              if (!st.thrustHit) {
                for (const q of realm.targets()) {
                  const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
                  if (qd < m.hw + 2.2 && Math.abs(q.body.y - m.y) < 2.6) {
                    const dealt = hurtPlayer(sim, q, isP2 ? 56 : 46, m.x, m.z, m.def.name, m, 10, 'loose');
                    if (dealt > 0) applyChillSlow(realm, st, q);
                    st.thrustHit = true;
                    break;
                  }
                }
              }
            }

            if (st.dashRem <= 0.001 || st.atkTimer >= THRUST_WINDUP + 0.5) {
              while (st.wakeDropped < THRUST_WAKE_COUNT) {
                queueFrostWake(sim, realm, st, m, m.x, m.y, m.z, st.wakeDropped, isP2);
                st.wakeDropped++;
              }
              st.activeAtk = -1;
              st.atkState = 0;
              st.atkTimer = 0;
              st.atkStep = 0;
              st.atkCd = 1.5 * cdMul;
              m.vx = 0;
              m.vz = 0;
            }
          }
          break;
        }

        case 1: {
          // Attack 1 (atkState 2): Permafrost Crescent Sweep
          // 0.48s coiled windup -> 360° glacial halberd-scythe cleave + 6 radial frost-blade projectiles + expanding 7.5-block frost ring
          st.atkState = 2;
          m.yaw = Math.atan2(dx, dz);
          m.vx = 0;
          m.vz = 0;

          if (st.atkStep === 0 && st.atkTimer >= 0.24 && st.atkTimer < SWEEP_WINDUP) {
            st.atkStep = 1;
            realm.burst(BURST.puff, m.x, m.y + 1.8, m.z, 18, 0xe8fbff);
            realm.sound('bell', 0.84, 1.25, m.x, m.y + 1.5, m.z);
            realm.sound('boss_telegraph', 0.9, 1.08, m.x, m.y + 1.5, m.z);
          }

          if (st.atkTimer >= SWEEP_WINDUP && st.atkStep < 2) {
            st.atkStep = 2;
            const cy = groundAt(realm, m.x, m.y, m.z);

            // Sweeping 360° glacial halberd-scythe cleave
            for (const q of realm.targets()) {
              const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
              if (qd < SWEEP_CLEAVE_REACH && Math.abs(q.body.y - m.y) < 2.8) {
                const dealt = hurtPlayer(sim, q, isP2 ? 52 : 42, m.x, m.z, m.def.name, m, 10, 'edge');
                if (dealt > 0) applyChillSlow(realm, st, q);
              }
            }

            // 6 radial frost-blade projectiles evenly spaced 360°
            const baseAng = Math.atan2(dx, dz);
            const oy = m.y + m.h * 0.48;
            for (let i = 0; i < SWEEP_BLADE_COUNT; i++) {
              const ang = baseAng + (i / SWEEP_BLADE_COUNT) * Math.PI * 2;
              const ux = Math.sin(ang);
              const uz = Math.cos(ang);
              fireFrostProj(
                realm,
                m,
                'prismray',
                m.x + ux * 0.9,
                oy,
                m.z + uz * 0.9,
                ux,
                0,
                uz,
                isP2 ? 46 : 36,
                isP2 ? 28 : 24,
              );
            }

            // Expanding 7.5-block frost ring
            const ringDelay = isP2 ? 0.3 : 0.36;
            st.hazards.push({
              x: m.x,
              y: cy,
              z: m.z,
              timer: ringDelay,
              radius: SWEEP_RING_RADIUS,
              innerRadius: SWEEP_RING_INNER,
              maxHeight: 2.3,
              dmg: isP2 ? 48 : 38,
              kind: 'frost_ring',
            });
            sim.sink.emit({ dim: st.dim }, ['mk', m.id, m.x, m.z, ringDelay]);

            realm.burst(BURST.slamRing, m.x, cy + 0.25, m.z, 5, 0);
            realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 28, 0x8ef2ff);
            realm.sound('slash_finisher', 0.96, isP2 ? 1.18 : 1.02, m.x, m.y + 1.3, m.z);
            sim.sink.emit({ dim: st.dim }, ['k', 0.32]);
          }

          if (st.atkTimer >= (isP2 ? 0.84 : 0.92)) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = 1.45 * cdMul;
          }
          break;
        }

        case 2: {
          // Attack 2 (atkState 3): Absolute Zero Hail-Spears
          // Leaps/hovers briefly -> rains 7 telegraphed crystalline glacier spears around player's predicted path (0.65s landing telegraphs)
          st.atkState = 3;
          m.yaw = Math.atan2(dx, dz);
          const hoverEnd = HAIL_RISE_DUR + HAIL_HOVER_DUR;

          if (st.atkTimer < HAIL_RISE_DUR) {
            const riseStep = Math.min(Math.max(0, st.hoverApexY - m.y), (HAIL_HEIGHT / HAIL_RISE_DUR + 4) * dt);
            if (riseStep > 0) moveBody(realm, m, 0, riseStep, 0);
            m.vx = 0;
            m.vy = 0;
            m.vz = 0;
          } else if (st.atkTimer < hoverEnd) {
            const holdLift = st.hoverApexY - m.y;
            if (holdLift > 0.05) moveBody(realm, m, 0, Math.min(holdLift, 24 * dt), 0);
            m.vx = 0;
            m.vy = 0;
            m.vz = 0;

            if (st.atkStep === 0) {
              st.atkStep = 1;
              const predX = target.body.x + target.body.vx * 0.5;
              const predZ = target.body.z + target.body.vz * 0.5;
              const baseAng = Math.atan2(dx, dz);
              const marks: number[] = [];

              for (let i = 0; i < HAIL_SPEAR_COUNT; i++) {
                const ringR = i === 0 ? 0 : 3.4 + (i % 2) * 1.8;
                const ang = baseAng + ((i - 1) * Math.PI * 2) / (HAIL_SPEAR_COUNT - 1) + st.atkSeq * 0.28;
                const sx = predX + (i === 0 ? 0 : Math.sin(ang) * ringR);
                const sz = predZ + (i === 0 ? 0 : Math.cos(ang) * ringR);
                const sy = groundAt(realm, sx, target.body.y, sz);
                const delay = HAIL_TELEGRAPH_SEC + i * 0.11;
                st.hazards.push({
                  x: sx,
                  y: sy,
                  z: sz,
                  timer: delay,
                  radius: 2.9,
                  innerRadius: 0,
                  maxHeight: 3.4,
                  dmg: isP2 ? 50 : 40,
                  kind: 'glacier_spear',
                });
                marks.push(sx, sz, delay);

                // Visual crystalline glacier lance descending from high altitude toward the telegraphed mark
                const dropY = sy + 14;
                fireFrostProj(realm, m, 'aetherbolt', sx, dropY, sz, 0, -1, 0, isP2 ? 42 : 34, 22);
              }

              sim.sink.emit({ dim: st.dim }, ['mk', m.id, ...marks]);
              realm.burst(BURST.puff, m.x, m.y + 1.8, m.z, 26, 0x9cf0ff);
              realm.sound('bell', 0.92, 1.38, m.x, m.y + 1.5, m.z);
              realm.sound('boss_telegraph', 0.95, 1.15, predX, target.body.y + 0.6, predZ);
            }
          } else {
            // Descend cleanly back to the arena floor
            moveBody(realm, m, 0, -34 * dt, 0);
            if ((m.onGround || m.y <= st.hoverBaseY + 0.08) && st.atkTimer >= hoverEnd + 0.14) {
              st.activeAtk = -1;
              st.atkState = 0;
              st.atkTimer = 0;
              st.atkStep = 0;
              st.atkCd = 1.55 * cdMul;
              m.vx = 0;
              m.vy = 0;
              m.vz = 0;
            } else if (st.atkTimer >= hoverEnd + 0.36) {
              st.activeAtk = -1;
              st.atkState = 0;
              st.atkTimer = 0;
              st.atkStep = 0;
              st.atkCd = 1.55 * cdMul;
              m.vx = 0;
              m.vy = 0;
              m.vz = 0;
            }
          }
          break;
        }

        case 3: {
          // Attack 3 (atkState 5, Phase 2 only): Glacial Crown Cataclysm
          // Channels icy spires overhead -> 2-wave frost nova with safe-jump/airborne dodge rhythm + 8 radial frost-blade lances
          st.atkState = 5;
          m.yaw = Math.atan2(dx, dz);
          m.vx = 0;
          m.vz = 0;

          // Subtle hover lift while channeling overhead icy spires
          if (st.atkTimer < CATACLYSM_CHANNEL + 0.35) {
            const lift = st.hoverApexY - m.y;
            if (lift > 0.04) moveBody(realm, m, 0, Math.min(lift, 10 * dt), 0);
            m.vy = 0;
          } else {
            moveBody(realm, m, 0, -24 * dt, 0);
          }

          if (st.atkStep === 0 && st.atkTimer >= 0.32) {
            st.atkStep = 1;
            realm.burst(BURST.puff, m.x, m.y + 3.0, m.z, 28, 0xe8fbff);
            realm.sound('bell', 0.95, 1.18, m.x, m.y + 2.4, m.z);
            realm.sound('boss_telegraph', 0.96, 1.08, m.x, m.y + 2.4, m.z);
          }

          if (st.atkTimer >= CATACLYSM_CHANNEL && st.atkStep < 2) {
            st.atkStep = 2;
            const cy = groundAt(realm, m.x, st.hoverBaseY, m.z);

            // Sweeping 2-wave ground-hugging frost nova with clear safe-jump / airborne dodge rhythm
            const wave1Delay = 0.36;
            const wave2Delay = 0.96;
            st.hazards.push(
              {
                x: m.x,
                y: cy,
                z: m.z,
                timer: wave1Delay,
                radius: CATACLYSM_WAVE1_RADIUS,
                innerRadius: 0,
                maxHeight: CATACLYSM_SAFE_JUMP_H,
                dmg: 54,
                kind: 'frost_nova',
              },
              {
                x: m.x,
                y: cy,
                z: m.z,
                timer: wave2Delay,
                radius: CATACLYSM_WAVE2_RADIUS,
                innerRadius: CATACLYSM_WAVE2_INNER,
                maxHeight: CATACLYSM_SAFE_JUMP_H,
                dmg: 58,
                kind: 'frost_nova',
              },
            );
            sim.sink.emit({ dim: st.dim }, ['mk', m.id, m.x, m.z, wave1Delay, m.x, m.z, wave2Delay]);

            // 8 radial frost-blade lances evenly spaced 360°
            const rotOff = st.atkSeq * 0.22;
            const oy = m.y + 1.5;
            for (let i = 0; i < CATACLYSM_LANCE_COUNT; i++) {
              const ang = (i / CATACLYSM_LANCE_COUNT) * Math.PI * 2 + rotOff;
              const ux = Math.cos(ang);
              const uz = Math.sin(ang);
              fireFrostProj(realm, m, 'prismray', m.x + ux * 0.95, oy, m.z + uz * 0.95, ux, 0, uz, 50, 29);
            }

            realm.burst(BURST.slamRing, m.x, cy + 0.25, m.z, 10, 0);
            realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 38, 0x9cf0ff);
            realm.sound('slam', 1.0, 0.88, m.x, m.y + 1.4, m.z);
            sim.sink.emit({ dim: st.dim }, ['k', 0.46]);
          }

          if (st.atkTimer >= 1.46) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = 1.55 * cdMul;
            m.vx = 0;
            m.vy = 0;
            m.vz = 0;
          }
          break;
        }
      }
    }
  } else {
    st.atkState = 0;
    st.activeAtk = -1;
  }

  // Periodic 3D sovereign state sync every 0.1s
  st.syncAcc += dt;
  if (st.syncAcc >= SYNC_INTERVAL) {
    st.syncAcc = 0;
    emitFrs(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
  }

  return st;
}
