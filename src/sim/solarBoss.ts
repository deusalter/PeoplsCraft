// Sūrya-Kund, The Solar Crucible Juggernaut — pure deterministic sim encounter controller.
// PeoplsCraft's 3rd bespoke Domain-Shift Boss: a brutal, hyper-telegraphed, zero-minion-spam
// molten-warhammer titan who shatters the sun into the Solar Crucible Dimension (`['dm', 3, ...]`).
import { ITEMS } from '../data/items';
import { BURST, type Fx } from './fx';
import type { Mob } from './mobs';
import { moveBody } from './physics';
import { hurtPlayer, type SimPlayer } from './player';
import type { Realm } from './realm';
import { standSpot } from './rules';
import type { Sim } from './sim';

export const SOLAR_HP = 7400;
export const SOLAR_PHASE2_RATIO = 0.55;
export const SOLAR_TRANSITION_SEC = 5.4;

const PHASE2_CD_MUL = 0.65; // 35% faster attack cadence in Phase 2
const ENCOUNTER_TIMEOUT = 300;
const SYNC_INTERVAL = 0.1;

// Attack 0: Molten Hammer Sweep & Fissure Line
const SWEEP_WINDUP = 0.5;
const SWEEP_REACH = 5.5;
const FISSURE_COUNT = 4;
const FISSURE_RANGE = 16;

// Attack 1: Crucible Chain Leap-Slam
const LEAP_HEIGHT = 8;
const LEAP_RISE_DUR = 0.35;
const LEAP_HANG_DUR = 0.4;
const INNER_RING_RADIUS = 4.5;
const OUTER_RING_INNER = 7.5;
const OUTER_RING_OUTER = 11.0;

// Attack 2: Forge Anvil Barrage
const ANVIL_WINDUP = 0.42;
const BOULDER_COUNT = 5;
const ANVIL_BOLT_COUNT = 6;

// Attack 3 (Phase 2): Shattered Corona Judgement
const CORONA_CHANNEL = 0.65;
const CORONA_WAVES = 3;
const CORONA_WAVE_COUNT = 10;
const CORONA_PILLAR_COUNT = 4;

export interface SolarHazard {
  x: number;
  y: number;
  z: number;
  timer: number;
  radius: number;
  innerRadius: number;
  dmg: number;
  kind: 'fissure' | 'outer_ring' | 'boulder' | 'magma_pillar';
}

export interface SolarBossState {
  dim: number;
  mobId: number;
  originX: number;
  originY: number;
  originZ: number;
  phase: 1 | 2;
  /** Invulnerable Solar Crucible Domain-Shift transition hold remaining seconds (5.4s on Phase 2 entry). */
  transitionT: number;
  /**
   * 0 stalk/neutral,
   * 1 Molten Hammer Sweep & Fissure Line,
   * 2 Crucible Chain Leap-Slam,
   * 3 Forge Anvil Barrage,
   * 4 Phase 2 Shattered Sun Domain-Shift transition,
   * 5 Shattered Corona Judgement (Phase 2).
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
  dirX: number;
  dirZ: number;
  leapBaseY: number;
  leapApexY: number;
  leapStartX: number;
  leapStartZ: number;
  aimX: number;
  aimY: number;
  aimZ: number;
  coronaWavesFired: number;
  hazards: SolarHazard[];
  lastX: number;
  lastY: number;
  lastZ: number;
}

function emitSol(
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
    ['sol', mobId, phase, atkState, x, y, z, yaw, hp, maxHp] as unknown as Fx,
  );
}

function fireMoltenProj(
  realm: Realm,
  m: Mob,
  kind: 'ember' | 'cairnstar',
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
  }
}

function groundAt(realm: Realm, x: number, refY: number, z: number): number {
  return realm.ready(Math.floor(x), Math.floor(z))
    ? standSpot(realm, Math.floor(x), Math.floor(refY + 1), Math.floor(z))[1]
    : refY;
}

function tickHazards(sim: Sim, realm: Realm, st: SolarBossState, m: Mob, dt: number): void {
  for (let i = st.hazards.length - 1; i >= 0; i--) {
    const h = st.hazards[i];
    h.timer -= dt;
    if (h.timer > 0) continue;

    st.hazards.splice(i, 1);
    if (h.kind === 'fissure') {
      realm.burst(BURST.puff, h.x, h.y + 0.8, h.z, 22, 0xff7a22);
      realm.burst(BURST.puff, h.x, h.y + 2.0, h.z, 14, 0xffd26a);
      realm.burst(BURST.slamRing, h.x, h.y + 0.2, h.z, Math.round(h.radius), 0);
      realm.sound('slam', 0.88, 1.08, h.x, h.y + 0.8, h.z);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd < h.radius && Math.abs(q.body.y - h.y) < 3.0) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 9, 'fire');
        }
      }
    } else if (h.kind === 'outer_ring') {
      // Expanding outer fire-shockwave ring (7.5..11 blocks) forcing jump, wings, or parry
      realm.burst(BURST.slamRing, h.x, h.y + 0.25, h.z, Math.round(h.radius), 0);
      realm.burst(BURST.puff, h.x, h.y + 0.9, h.z, 34, 0xff6a18);
      realm.burst(BURST.puff, h.x, h.y + 1.5, h.z, 22, 0xffe07a);
      realm.sound('solar_shatter', 0.94, 0.9, h.x, h.y + 0.4, h.z);
      sim.sink.emit({ dim: st.dim }, ['k', 0.36]);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd >= h.innerRadius && qd <= h.radius && Math.abs(q.body.y - h.y) < 2.4) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 11, 'fire');
        }
      }
    } else if (h.kind === 'boulder') {
      // Arcing molten forge-boulder crater detonation
      realm.burst(BURST.puff, h.x, h.y + 0.9, h.z, 24, 0xff8424);
      realm.burst(BURST.puff, h.x, h.y + 1.8, h.z, 14, 0xfff0a0);
      realm.burst(BURST.slamRing, h.x, h.y + 0.2, h.z, Math.round(h.radius), 0);
      realm.sound('slam', 0.85, 0.95, h.x, h.y + 0.8, h.z);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd < h.radius && Math.abs(q.body.y - h.y) < 3.0) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 8, 'weight');
        }
      }
    } else {
      // Tall molten magma pillar eruption (Shattered Corona Judgement)
      realm.burst(BURST.puff, h.x, h.y + 1.2, h.z, 28, 0xffd26a);
      realm.burst(BURST.puff, h.x, h.y + 3.8, h.z, 26, 0xff5a16);
      realm.burst(BURST.slamRing, h.x, h.y + 0.2, h.z, Math.round(h.radius), 0);
      realm.sound('solar_slam', 0.95, 0.96, h.x, h.y + 1.2, h.z);
      sim.sink.emit({ dim: st.dim }, ['k', 0.34]);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd < h.radius && Math.abs(q.body.y - h.y) < 5.5) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 11, 'fire');
        }
      }
    }
  }
}

function concludeSolarVictory(sim: Sim, st: SolarBossState): null {
  const realm = sim.realms[st.dim];
  sim.addFlag('domain:solar');
  if (st.phase === 2) {
    sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
  }
  emitSol(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);

  const lx = st.lastX;
  const ly = st.lastY + 1.2;
  const lz = st.lastZ;

  // Guaranteed Boss Signature Weapon drop: sculpted 3D Crucible Maul
  if (ITEMS.has('crucible_maul')) {
    realm.drops.spawn(lx - 0.35, ly + 0.1, lz + 0.25, { k: 'crucible_maul', n: 1 });
  }
  // Guaranteed Boss Trophy: Ignis Solar-Forge
  if (ITEMS.has('trophy_ignis')) {
    realm.drops.spawn(lx + 0.35, ly + 0.25, lz + 0.45, { k: 'trophy_ignis', n: 1 });
  }

  // Guaranteed signature crucible drop: crucible_1 or solstice_lance
  const primaryGear = sim.rnd() < 0.5 ? 'crucible_1' : 'solstice_lance';
  const altGear = primaryGear === 'crucible_1' ? 'solstice_lance' : 'crucible_1';
  const gearKey = ITEMS.has(primaryGear) ? primaryGear : ITEMS.has(altGear) ? altGear : '';
  if (gearKey) {
    realm.drops.spawn(lx, ly, lz, { k: gearKey, n: 1 });
  }

  // 5-8 Seam Essence
  const ess = 5 + Math.floor(sim.rnd() * 4);
  if (ITEMS.has('seam_essence')) {
    realm.drops.spawn(lx + 0.55, ly + 0.15, lz + 0.35, { k: 'seam_essence', n: ess });
  }

  // Guaranteed Active Skill Scroll: scroll_solar_aegis or scroll_iron_meteor
  const primaryScroll = sim.rnd() < 0.5 ? 'scroll_solar_aegis' : 'scroll_iron_meteor';
  const altScroll = primaryScroll === 'scroll_solar_aegis' ? 'scroll_iron_meteor' : 'scroll_solar_aegis';
  const scrollKey = ITEMS.has(primaryScroll) ? primaryScroll : ITEMS.has(altScroll) ? altScroll : '';
  if (scrollKey) {
    realm.drops.spawn(lx - 0.55, ly + 0.2, lz - 0.35, { k: scrollKey, n: 1 });
  }

  // 40% bonus drop: cleft_moon_echo or wisp_lantern_echo
  if (sim.rnd() < 0.4) {
    const primaryEcho = sim.rnd() < 0.5 ? 'cleft_moon_echo' : 'wisp_lantern_echo';
    const altEcho = primaryEcho === 'cleft_moon_echo' ? 'wisp_lantern_echo' : 'cleft_moon_echo';
    const echoKey = ITEMS.has(primaryEcho) ? primaryEcho : ITEMS.has(altEcho) ? altEcho : '';
    if (echoKey) {
      realm.drops.spawn(lx, ly + 0.4, lz + 0.5, { k: echoKey, n: 1 });
    }
  }

  realm.burst(BURST.puff, lx, ly, lz, 58, 0xff8a24);
  realm.burst(BURST.puff, lx, ly + 0.7, lz, 36, 0xffe48a);
  realm.burst(BURST.slamRing, lx, Math.max(0.2, st.lastY + 0.2), lz, 10, 0);
  sim.sink.emit({ dim: st.dim }, ['s', 'levelup', 1, 1]);
  return null;
}

/** Summon Sūrya-Kund, The Solar Crucible Juggernaut in Phase 1 at `(x + 0.5, y + 1.2, z + 6.0)`. */
export function startSolarBoss(sim: Sim, p: SimPlayer, x: number, y: number, z: number): SolarBossState | null {
  const realm = sim.realms[p.dim];
  const sx = x + 0.5;
  const sz = z + 6.0;
  const sy = realm.ready(Math.floor(sx), Math.floor(sz))
    ? Math.max(y + 1.2, standSpot(realm, Math.floor(sx), Math.floor(y + 1), Math.floor(sz))[1])
    : y + 1.2;

  const m = realm.mobs.spawn('shardling', sx, sy, sz);
  if (!m) return null;

  m.hp = SOLAR_HP;
  m.maxHp = SOLAR_HP;
  m.hw = 0.95;
  m.h = 4.0;
  m.dmgMul = 1.45;
  m.event = true;
  m.yaw = Math.atan2(p.body.x - m.x, p.body.z - m.z);
  m.ry = m.yaw;
  m.tp = p;
  m.tpT = 30;

  sim.sink.emit({ dim: p.dim }, ['s', 'roar', 1.0, 0.68]);
  sim.sink.emit({ dim: p.dim }, ['s', 'slam', 0.95, 0.75]);
  sim.sink.emit({ dim: p.dim }, ['k', 0.48]);
  realm.burst(BURST.puff, m.x, m.y + 1.8, m.z, 44, 0xff8822);
  realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 7, 0);
  emitSol(sim, p.dim, m.id, 1, 0, m.x, m.y, m.z, m.yaw, m.hp, m.maxHp);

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
    maxHp: SOLAR_HP,
    activeAtk: -1,
    atkStep: 0,
    dirX: 0,
    dirZ: 1,
    leapBaseY: m.y,
    leapApexY: m.y + LEAP_HEIGHT,
    leapStartX: m.x,
    leapStartZ: m.z,
    aimX: p.body.x,
    aimY: p.body.y,
    aimZ: p.body.z,
    coronaWavesFired: 0,
    hazards: [],
    lastX: m.x,
    lastY: m.y,
    lastZ: m.z,
  };
}

/** Summon Sūrya-Kund (if not already active) and immediately trigger the Phase 2 Shattered Sun cutscene (`['dm', 3, ...]`). */
export function triggerSolarCutscene(sim: Sim, p: SimPlayer): SolarBossState | null {
  const b = p.body;
  let st = sim.solar;
  if (!st || st.dim !== p.dim) {
    st = startSolarBoss(sim, p, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
  }
  if (!st) return null;
  const realm = sim.realms[st.dim];
  const m = realm.mobs.byId(st.mobId);
  if (m && m.active && st.phase === 1) {
    m.hp = Math.min(m.hp, Math.floor(st.maxHp * SOLAR_PHASE2_RATIO));
    st = tickSolarBoss(sim, st, 0.016);
  } else if (m && m.active) {
    const faceYaw = Math.atan2(m.x - b.x, m.z - b.z);
    sim.sink.emit({ dim: st.dim }, ['dm', 3, m.x, m.y + 1.4, m.z, faceYaw, 240]);
  }
  return st;
}

/** Advance Sūrya-Kund's encounter state machine, Shattered Sun Phase 2 transition, attacks, and victory loot. */
export function tickSolarBoss(sim: Sim, st: SolarBossState | null, dt: number): SolarBossState | null {
  if (!st) return null;
  const realm = sim.realms[st.dim];
  if (!realm) return null;

  const m = realm.mobs.byId(st.mobId);
  const phase2Floor = Math.floor(st.maxHp * SOLAR_PHASE2_RATIO);

  // Victory check when backing mob is gone/inactive, or defeated outside the invulnerable transition hold
  if (!m || !m.active) return concludeSolarVictory(sim, st);
  if (st.transitionT <= 0 && m.hp <= 0) {
    realm.mobs.remove(m, 1);
    return concludeSolarVictory(sim, st);
  }

  st.lastX = m.x;
  st.lastY = m.y;
  st.lastZ = m.z;
  // Prevent generic MobSim age-based despawning while the encounter is active
  m.age = 0;

  // Timeout or empty realm withdraws the boss cleanly
  st.timeout -= dt;
  if (st.timeout <= 0 || !realm.players.length) {
    realm.mobs.remove(m, 2);
    if (st.phase === 2) {
      sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
    }
    emitSol(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    return null;
  }

  const target = realm.nearest(m.x, m.y, m.z, 96);

  // Phase 2 Transition: crossing <= 55% HP triggers the 5.4s Shattered Sun Dimension cutscene
  if (st.phase === 1 && m.hp / st.maxHp <= SOLAR_PHASE2_RATIO) {
    st.phase = 2;
    st.transitionT = SOLAR_TRANSITION_SEC;
    st.atkState = 4;
    st.activeAtk = -1;
    st.atkTimer = 0;
    st.atkStep = 0;
    st.coronaWavesFired = 0;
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

    // Broadcast 5.4s Solar Crucible Shattered Sun Dimension-Shift (Domain ID 3)
    sim.sink.emit({ dim: st.dim }, ['dm', 3, m.x, m.y + 1.4, m.z, faceYaw, 240]);
    emitSol(sim, st.dim, m.id, 2, 4, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 50, 0xff7a18);
    realm.burst(BURST.puff, m.x, m.y + 2.8, m.z, 38, 0xffe484);
    sim.sink.emit({ dim: st.dim }, ['s', 'roar', 1.0, 0.56]);
    sim.sink.emit({ dim: st.dim }, ['k', 0.54]);
    return st;
  }

  // Invulnerable 5.4s Shattered Sun Cutscene Hold (zero minion spawning!)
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
      sim.sink.emit({ dim: st.dim }, ['k', 0.52]);
      sim.sink.emit({ dim: st.dim }, ['s', 'horn', 0.98, 0.88]);
      realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 10, 0);
      realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 40, 0xff9a28);
      emitSol(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
      return st;
    }

    st.syncAcc += dt;
    if (st.syncAcc >= SYNC_INTERVAL) {
      st.syncAcc = 0;
      emitSol(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    }
    return st;
  }

  // Advance pending telegraphed fissures, outer fire rings, boulders, and magma pillars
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
          st.dirX = dx / dist;
          st.dirZ = dz / dist;
          realm.burst(BURST.puff, m.x, m.y + 1.8, m.z, 20, 0xff8a22);
          realm.sound('swing', 0.9, 0.72, m.x, m.y + 1.4, m.z);
        } else if (pick === 1) {
          st.atkState = 2;
          st.leapBaseY = m.y;
          st.leapApexY = m.y + LEAP_HEIGHT;
          st.leapStartX = m.x;
          st.leapStartZ = m.z;
          st.aimX = target.body.x;
          st.aimY = target.body.y;
          st.aimZ = target.body.z;
          realm.burst(BURST.puff, m.x, m.y + 0.5, m.z, 24, 0xff7a22);
          realm.sound('roar', 0.85, 0.82, m.x, m.y + 1.2, m.z);
        } else if (pick === 2) {
          st.atkState = 3;
          realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 18, 0xffaa30);
          realm.sound('bell', 0.9, 0.76, m.x, m.y + 1.4, m.z);
        } else {
          st.atkState = 5;
          st.coronaWavesFired = 0;
          realm.burst(BURST.puff, m.x, m.y + 2.4, m.z, 26, 0xffe07a);
          realm.sound('roar', 0.95, 0.68, m.x, m.y + 2.0, m.z);
        }
      }
    } else {
      st.atkTimer += dt;
      switch (st.activeAtk) {
        case 0: {
          // Attack 0: Molten Hammer Sweep & Fissure Line
          // 0.5s glowing wind-up -> heavy 5.5-block knockback sweep + 4 staggered magma fissures over 16 blocks
          st.atkState = 1;
          m.vx = 0;
          m.vz = 0;
          if (st.atkTimer < SWEEP_WINDUP) {
            if (st.atkTimer < 0.34) {
              st.dirX = dx / dist;
              st.dirZ = dz / dist;
              m.yaw = Math.atan2(dx, dz);
            }
            if (st.atkStep === 0 && st.atkTimer >= 0.26) {
              st.atkStep = 1;
              realm.burst(BURST.puff, m.x, m.y + 2.0, m.z, 18, 0xffe07a);
              realm.sound('bell', 0.82, 0.92, m.x, m.y + 1.6, m.z);
              realm.sound('boss_telegraph', 0.9, 0.95, m.x, m.y + 1.6, m.z);
            }
          } else {
            if (st.atkStep < 2) {
              st.atkStep = 2;
              m.yaw = Math.atan2(st.dirX, st.dirZ);

              // Heavy 5.5-block knockback warhammer sweep
              for (const q of realm.targets()) {
                const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
                if (qd < SWEEP_REACH && Math.abs(q.body.y - m.y) < 3.0) {
                  hurtPlayer(sim, q, isP2 ? 54 : 44, m.x, m.z, m.def.name, m, 12, 'weight');
                }
              }

              // Forward line of 4 staggered ground-telegraphed magma fissure eruptions over 16 blocks
              const marks: number[] = [];
              for (let i = 0; i < FISSURE_COUNT; i++) {
                const stepDist = ((i + 1) / FISSURE_COUNT) * FISSURE_RANGE; // 4, 8, 12, 16 blocks
                const fx = m.x + st.dirX * stepDist;
                const fz = m.z + st.dirZ * stepDist;
                const fy = groundAt(realm, fx, m.y, fz);
                const delay = 0.32 + i * 0.2;
                st.hazards.push({
                  x: fx,
                  y: fy,
                  z: fz,
                  timer: delay,
                  radius: 3.3,
                  innerRadius: 0,
                  dmg: isP2 ? 48 : 38,
                  kind: 'fissure',
                });
                marks.push(fx, fz, delay);
              }
              sim.sink.emit({ dim: st.dim }, ['mk', m.id, ...marks]);
              realm.burst(BURST.slamRing, m.x, m.y + 0.25, m.z, 6, 0);
              realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 28, 0xff7a22);
              realm.sound('solar_slam', 0.98, isP2 ? 1.05 : 0.95, m.x, m.y + 1.2, m.z);
              sim.sink.emit({ dim: st.dim }, ['k', 0.34]);
            }

            if (st.atkTimer >= (isP2 ? 0.88 : 0.94)) {
              st.activeAtk = -1;
              st.atkState = 0;
              st.atkTimer = 0;
              st.atkStep = 0;
              st.atkCd = 1.5 * cdMul;
            }
          }
          break;
        }
        case 1: {
          // Attack 1: Crucible Chain Leap-Slam
          // Leaps 8 blocks high toward player -> hangs 0.4s with ground target ring -> slams down with 2 expanding rings
          st.atkState = 2;
          m.yaw = Math.atan2(dx, dz);
          const hangEnd = LEAP_RISE_DUR + LEAP_HANG_DUR; // 0.75s

          if (st.atkTimer < LEAP_RISE_DUR) {
            // Leap 8 blocks high while gliding horizontally toward player
            const riseStep = Math.min(Math.max(0, st.leapApexY - m.y), (LEAP_HEIGHT / LEAP_RISE_DUR + 4) * dt);
            const htx = target.body.x - m.x;
            const htz = target.body.z - m.z;
            const hd = Math.hypot(htx, htz);
            const hStep = hd > 1.5 ? Math.min(hd * 0.45, 16 * dt) : 0;
            const mx = hd > 0.01 ? (htx / hd) * hStep : 0;
            const mz = hd > 0.01 ? (htz / hd) * hStep : 0;
            moveBody(realm, m, mx, riseStep, mz);
            m.vx = 0;
            m.vy = 0;
            m.vz = 0;
            st.aimX = target.body.x;
            st.aimY = target.body.y;
            st.aimZ = target.body.z;
          } else if (st.atkTimer < hangEnd) {
            // Hang 0.4s at apex with ground target ring telegraph
            const holdLift = st.leapApexY - m.y;
            if (holdLift > 0.05) moveBody(realm, m, 0, Math.min(holdLift, 24 * dt), 0);
            m.vx = 0;
            m.vy = 0;
            m.vz = 0;

            if (st.atkStep === 0) {
              st.atkStep = 1;
              st.aimX = target.body.x;
              st.aimY = target.body.y;
              st.aimZ = target.body.z;
              sim.sink.emit({ dim: st.dim }, ['mk', m.id, st.aimX, st.aimZ, LEAP_HANG_DUR]);
              realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 20, 0xffe07a);
            }
            if (st.atkTimer < LEAP_RISE_DUR + 0.2) {
              st.aimX = target.body.x;
              st.aimY = target.body.y;
              st.aimZ = target.body.z;
            } else if (st.atkStep === 1) {
              st.atkStep = 2;
              sim.sink.emit({ dim: st.dim }, ['mk', m.id, st.aimX, st.aimZ, 0.2]);
              realm.sound('bell', 0.92, 1.15, st.aimX, st.aimY + 0.5, st.aimZ);
              realm.sound('boss_telegraph', 0.95, 1.0, st.aimX, st.aimY + 0.5, st.aimZ);
            }
          } else {
            // Plunge toward aim spot and unleash 2 sequential expanding fire-shockwave rings
            const remX = st.aimX - m.x;
            const remZ = st.aimZ - m.z;
            const remD = Math.hypot(remX, remZ);
            const plungeH = remD > 0.2 ? Math.min(remD, 32 * dt) : 0;
            moveBody(
              realm,
              m,
              remD > 0.01 ? (remX / remD) * plungeH : 0,
              -42 * dt,
              remD > 0.01 ? (remZ / remD) * plungeH : 0,
            );

            if (st.atkStep < 3 && (m.onGround || m.y <= st.leapBaseY + 0.25 || st.atkTimer >= hangEnd + 0.22)) {
              st.atkStep = 3;
              const ix = m.x;
              const iz = m.z;
              const iy = groundAt(realm, ix, m.y, iz);

              // Ring 1: Immediate inner fire-shockwave (0..4.5 blocks)
              realm.burst(BURST.slamRing, ix, iy + 0.2, iz, Math.round(INNER_RING_RADIUS), 0);
              realm.burst(BURST.puff, ix, iy + 1.2, iz, 38, 0xff7a1e);
              realm.burst(BURST.puff, ix, iy + 2.2, iz, 24, 0xffe48a);
              realm.sound('solar_slam', 1.0, 0.86, ix, iy + 0.5, iz);
              sim.sink.emit({ dim: st.dim }, ['k', 0.5]);

              for (const q of realm.targets()) {
                const qd = Math.hypot(q.body.x - ix, q.body.z - iz);
                if (qd < INNER_RING_RADIUS && Math.abs(q.body.y - iy) < 2.8) {
                  hurtPlayer(sim, q, isP2 ? 58 : 48, ix, iz, m.def.name, m, 12, 'weight');
                }
              }

              // Ring 2: Delayed outer expanding fire-shockwave ring (7.5..11 blocks — jump/wings/parry!)
              const outerDelay = isP2 ? 0.32 : 0.38;
              st.hazards.push({
                x: ix,
                y: iy,
                z: iz,
                timer: outerDelay,
                radius: OUTER_RING_OUTER,
                innerRadius: OUTER_RING_INNER,
                dmg: isP2 ? 54 : 44,
                kind: 'outer_ring',
              });
              sim.sink.emit({ dim: st.dim }, ['mk', m.id, ix, iz, outerDelay]);
            }

            if (st.atkStep >= 3 && st.atkTimer >= hangEnd + 0.36) {
              st.activeAtk = -1;
              st.atkState = 0;
              st.atkTimer = 0;
              st.atkStep = 0;
              st.atkCd = 1.6 * cdMul;
              m.vx = 0;
              m.vy = 0;
              m.vz = 0;
            }
          }
          break;
        }
        case 2: {
          // Attack 2: Forge Anvil Barrage
          // Slams anvil pose -> 5 telegraphed molten boulders onto predicted spots + 6-bolt fiery radial spread
          st.atkState = 3;
          m.yaw = Math.atan2(dx, dz);
          m.vx = 0;
          m.vz = 0;

          if (st.atkTimer >= ANVIL_WINDUP && st.atkStep === 0) {
            st.atkStep = 1;
            const predX = target.body.x + target.body.vx * 0.45;
            const predZ = target.body.z + target.body.vz * 0.45;
            const baseAng = Math.atan2(dx, dz);
            const marks: number[] = [];

            // 5 telegraphed molten boulders arcing onto predicted spots
            for (let i = 0; i < BOULDER_COUNT; i++) {
              const ringR = i === 0 ? 0 : 4.2 + (i % 2) * 1.4;
              const ang = baseAng + ((i - 1) * Math.PI * 2) / (BOULDER_COUNT - 1) + st.atkSeq * 0.3;
              const bx = predX + (i === 0 ? 0 : Math.sin(ang) * ringR);
              const bz = predZ + (i === 0 ? 0 : Math.cos(ang) * ringR);
              const by = groundAt(realm, bx, target.body.y, bz);
              const delay = 0.5 + i * 0.16;
              st.hazards.push({
                x: bx,
                y: by,
                z: bz,
                timer: delay,
                radius: 3.1,
                innerRadius: 0,
                dmg: isP2 ? 48 : 38,
                kind: 'boulder',
              });
              marks.push(bx, bz, delay);
            }
            sim.sink.emit({ dim: st.dim }, ['mk', m.id, ...marks]);

            // 6-bolt fiery radial spread
            const oy = m.y + m.h * 0.48;
            for (let i = 0; i < ANVIL_BOLT_COUNT; i++) {
              const ang = baseAng + (i / ANVIL_BOLT_COUNT) * Math.PI * 2;
              const ux = Math.sin(ang);
              const uz = Math.cos(ang);
              fireMoltenProj(
                realm,
                m,
                'ember',
                m.x + ux * 0.9,
                oy,
                m.z + uz * 0.9,
                ux,
                0,
                uz,
                isP2 ? 44 : 34,
                isP2 ? 26 : 22,
              );
            }

            realm.burst(BURST.slamRing, m.x, m.y + 0.25, m.z, 6, 0);
            realm.burst(BURST.puff, m.x, m.y + 1.4, m.z, 30, 0xff8822);
            realm.sound('solar_slam', 0.95, 0.92, m.x, m.y + 1.0, m.z);
            sim.sink.emit({ dim: st.dim }, ['k', 0.34]);
          }

          if (st.atkTimer >= (isP2 ? 0.84 : 0.92)) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = 1.5 * cdMul;
          }
          break;
        }
        case 3: {
          // Attack 3 (Phase 2 only): Shattered Corona Judgement
          // Channels 0.65s raising warhammer skyward -> 3 rotating waves of 10 molten cairnstar projectiles + 4 magma pillars
          st.atkState = 5;
          m.vx = 0;
          m.vy = 0;
          m.vz = 0;
          m.yaw = Math.atan2(dx, dz);

          if (st.atkTimer >= 0.32 && st.atkStep === 0) {
            st.atkStep = 1;
            realm.burst(BURST.puff, m.x, m.y + 3.0, m.z, 26, 0xffe48a);
            realm.sound('bell', 0.95, 1.05, m.x, m.y + 2.4, m.z);
            realm.sound('boss_telegraph', 0.95, 1.05, m.x, m.y + 2.4, m.z);
          }

          // Queue 4 telegraphed magma pillar strikes on channel completion (0.65s)
          if (st.atkTimer >= CORONA_CHANNEL && st.atkStep < 2) {
            st.atkStep = 2;
            const baseAng = Math.atan2(target.body.x - m.x, target.body.z - m.z);
            const marks: number[] = [];
            for (let i = 0; i < CORONA_PILLAR_COUNT; i++) {
              const ang = baseAng + (i * Math.PI * 2) / CORONA_PILLAR_COUNT + st.atkSeq * 0.2;
              const rad = i === 0 ? 0 : 5.2;
              const px = target.body.x + (i === 0 ? 0 : Math.sin(ang) * rad);
              const pz = target.body.z + (i === 0 ? 0 : Math.cos(ang) * rad);
              const py = groundAt(realm, px, target.body.y, pz);
              const delay = 0.3 + i * 0.28;
              st.hazards.push({
                x: px,
                y: py,
                z: pz,
                timer: delay,
                radius: 4.0,
                innerRadius: 0,
                dmg: 56,
                kind: 'magma_pillar',
              });
              marks.push(px, pz, delay);
            }
            sim.sink.emit({ dim: st.dim }, ['mk', m.id, ...marks]);
            realm.burst(BURST.slamRing, m.x, m.y + 0.25, m.z, 10, 0);
            realm.sound('solar_shatter', 1.0, 0.92, m.x, m.y + 1.2, m.z);
            sim.sink.emit({ dim: st.dim }, ['k', 0.46]);
          }

          // 3 rotating waves of 10 molten cairnstar projectiles (at 0.65s, 0.95s, 1.25s)
          while (
            st.coronaWavesFired < CORONA_WAVES &&
            st.atkTimer >= CORONA_CHANNEL + st.coronaWavesFired * 0.3
          ) {
            const waveIdx = st.coronaWavesFired;
            st.coronaWavesFired++;
            const rotOff = waveIdx * 0.26 + st.atkSeq * 0.18;
            const oy = m.y + 1.6;
            for (let i = 0; i < CORONA_WAVE_COUNT; i++) {
              const ang = (i / CORONA_WAVE_COUNT) * Math.PI * 2 + rotOff;
              const ux = Math.cos(ang);
              const uz = Math.sin(ang);
              fireMoltenProj(realm, m, 'cairnstar', m.x + ux * 0.95, oy, m.z + uz * 0.95, ux, 0, uz, 48, 25);
            }
            realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 24, 0xffd26a);
            realm.sound('magic', 0.92, 0.92 + waveIdx * 0.12, m.x, m.y + 1.8, m.z);
          }

          if (st.atkTimer >= 1.55) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = 1.55 * cdMul;
          }
          break;
        }
      }
    }
  } else {
    st.atkState = 0;
    st.activeAtk = -1;
  }

  // Periodic 3D juggernaut state sync every 0.1s
  st.syncAcc += dt;
  if (st.syncAcc >= SYNC_INTERVAL) {
    st.syncAcc = 0;
    emitSol(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
  }

  return st;
}
