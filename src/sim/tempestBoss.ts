// Vajra-Jīmūt, The Tempest-Spear Sovereign — pure deterministic sim encounter controller.
// PeoplsCraft's 2nd bespoke Domain-Shift Boss: a skill-testing, zero-minion-spam lightning-halberd
// duelist who drags Phase 2 into the Tempest Eye Dimension (`['dm', 2, ...]`).
import { ITEMS } from '../data/items';
import { BURST, type Fx } from './fx';
import type { Mob } from './mobs';
import { moveBody } from './physics';
import { hurtPlayer, type SimPlayer } from './player';
import type { Realm } from './realm';
import { standSpot } from './rules';
import type { Sim } from './sim';

export const TEMPEST_HP = 6800;
export const TEMPEST_PHASE2_RATIO = 0.55;

const TRANSITION_SEC = 5.2;
const PHASE2_CD_MUL = 0.65; // 35% faster attack cadence in Phase 2
const ENCOUNTER_TIMEOUT = 300;
const SYNC_INTERVAL = 0.1;

const JOUST_WINDUP = 0.45;
const JOUST_DIST = 14;
const JOUST_SPEED = 35;

const VAULT_HEIGHT = 9;
const VAULT_RISE_DUR = 0.3;
const VAULT_HOVER_DUR = 0.45;
const VAULT_RING_RADIUS = 8;

const JUDGEMENT_BLINK_DIST = 12;
const JUDGEMENT_CHANNEL = 0.6;

export interface TempestHazard {
  x: number;
  y: number;
  z: number;
  timer: number;
  radius: number;
  dmg: number;
  kind: 'joust_burst' | 'storm_pillar';
}

export interface TempestBossState {
  dim: number;
  mobId: number;
  originX: number;
  originY: number;
  originZ: number;
  phase: 1 | 2;
  /** Invulnerable Tempest Eye Domain-Shift transition hold remaining seconds (5.2s on Phase 2 entry). */
  transitionT: number;
  /**
   * 0 stalk/neutral,
   * 1 Lightning Joust Dash,
   * 2 Halberd Sweep & Forked Bolts,
   * 3 Sky-Vault Spear Drop,
   * 4 Phase 2 Tempest Eye Domain-Shift transition,
   * 5 Eye of the Storm Judgement (Phase 2).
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
  joustHit: boolean;
  joustBurstsDropped: number;
  vaultBaseY: number;
  vaultApexY: number;
  aimX: number;
  aimY: number;
  aimZ: number;
  hazards: TempestHazard[];
  lastX: number;
  lastY: number;
  lastZ: number;
}

function emitTmp(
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
    ['tmp', mobId, phase, atkState, x, y, z, yaw, hp, maxHp] as unknown as Fx,
  );
}

function fireLightning(
  realm: Realm,
  m: Mob,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  dmg: number,
  speed: number,
): void {
  const pr = realm.proj.fire('lightning', ox, oy, oz, dx, dy, dz, dmg, null, 0, speed);
  if (pr) {
    pr.src = m.id;
    pr.of = m.def.key;
  }
}

function fireLightningSpread(
  realm: Realm,
  m: Mob,
  target: SimPlayer,
  count: number,
  spread: number,
  dmg: number,
  speed: number,
): void {
  const oy = m.y + m.h * 0.56;
  const dx = target.body.x - m.x;
  const dz = target.body.z - m.z;
  const dist = Math.hypot(dx, dz) || 1;
  const dy = target.body.y + 0.9 - oy;
  const ay = dy / (Math.hypot(dist, dy) || 1);
  const clampedAy = Math.max(-0.85, Math.min(0.85, ay));
  const ch = Math.cos(Math.asin(clampedAy));
  const base = Math.atan2(dx, dz);
  for (let i = 0; i < count; i++) {
    const ang = base + (count === 1 ? 0 : (i / (count - 1) - 0.5) * spread * 2);
    const ux = Math.sin(ang);
    const uz = Math.cos(ang);
    fireLightning(realm, m, m.x + ux * 0.75, oy, m.z + uz * 0.75, ux * ch, clampedAy, uz * ch, dmg, speed);
  }
}

function queueJoustBurst(
  sim: Sim,
  realm: Realm,
  st: TempestBossState,
  m: Mob,
  x: number,
  y: number,
  z: number,
  idx: number,
  isP2: boolean,
): void {
  const timer = 0.5 + idx * 0.16;
  st.hazards.push({
    x,
    y,
    z,
    timer,
    radius: 3.2,
    dmg: isP2 ? 44 : 36,
    kind: 'joust_burst',
  });
  sim.sink.emit({ dim: st.dim }, ['mk', m.id, x, z, timer]);
  realm.burst(BURST.puff, x, y + 0.6, z, 10, 0x6ce8ff);
}

function tickHazards(sim: Sim, realm: Realm, st: TempestBossState, m: Mob, dt: number): void {
  for (let i = st.hazards.length - 1; i >= 0; i--) {
    const h = st.hazards[i];
    h.timer -= dt;
    if (h.timer > 0) continue;

    st.hazards.splice(i, 1);
    if (h.kind === 'joust_burst') {
      realm.burst(BURST.puff, h.x, h.y + 1.0, h.z, 20, 0x6ce8ff);
      realm.burst(BURST.puff, h.x, h.y + 1.6, h.z, 12, 0xfff0a0);
      realm.burst(BURST.slamRing, h.x, h.y + 0.2, h.z, Math.round(h.radius), 0);
      realm.sound('tempest_strike', 0.88, 1.25, h.x, h.y + 1.0, h.z);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd < h.radius && Math.abs(q.body.y - h.y) < 3.0) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 7, 'edge');
        }
      }
    } else {
      // Tall radial storm-pillar strike (forces lateral dodge, parry, or high vertical wing-flight)
      realm.burst(BURST.puff, h.x, h.y + 1.2, h.z, 28, 0xfff0a0);
      realm.burst(BURST.puff, h.x, h.y + 3.8, h.z, 24, 0x68d4ff);
      realm.burst(BURST.slamRing, h.x, h.y + 0.2, h.z, Math.round(h.radius), 0);
      realm.sound('tempest_strike', 0.95, 1.05, h.x, h.y + 1.0, h.z);
      sim.sink.emit({ dim: st.dim }, ['k', 0.3]);
      for (const q of realm.targets()) {
        const qd = Math.hypot(q.body.x - h.x, q.body.z - h.z);
        if (qd < h.radius && Math.abs(q.body.y - h.y) < 5.2) {
          hurtPlayer(sim, q, h.dmg, h.x, h.z, m.def.name, m, 10, 'weight');
        }
      }
    }
  }
}

function concludeTempestVictory(sim: Sim, st: TempestBossState): null {
  const realm = sim.realms[st.dim];
  sim.addFlag('domain:tempest');
  if (st.phase === 2) {
    sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
  }
  emitTmp(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);

  const lx = st.lastX;
  const ly = st.lastY + 1.2;
  const lz = st.lastZ;

  // Guaranteed Boss Signature Weapon drop: sculpted 3D Vajra Stormspear
  if (ITEMS.has('vajra_stormspear')) {
    realm.drops.spawn(lx - 0.35, ly + 0.1, lz + 0.25, { k: 'vajra_stormspear', n: 1 });
  }
  // Guaranteed Boss Trophy: Vajra-Jīmūt
  if (ITEMS.has('trophy_tempest')) {
    realm.drops.spawn(lx + 0.35, ly + 0.25, lz + 0.45, { k: 'trophy_tempest', n: 1 });
  }
  // Guaranteed sculpted 3D lightning halberd if registered in ITEMS
  if (ITEMS.has('tempest_halberd')) {
    realm.drops.spawn(lx, ly, lz, { k: 'tempest_halberd', n: 1 });
  }
  // 5-7 Seam Essence
  const ess = 5 + Math.floor(sim.rnd() * 3);
  if (ITEMS.has('seam_essence')) {
    realm.drops.spawn(lx + 0.55, ly + 0.15, lz + 0.35, { k: 'seam_essence', n: ess });
  }
  // Guaranteed Active Skill Scroll: scroll_sky_breaker or scroll_tempest_spear
  const primaryScroll = sim.rnd() < 0.5 ? 'scroll_sky_breaker' : 'scroll_tempest_spear';
  const altScroll = primaryScroll === 'scroll_sky_breaker' ? 'scroll_tempest_spear' : 'scroll_sky_breaker';
  const scrollKey = ITEMS.has(primaryScroll) ? primaryScroll : ITEMS.has(altScroll) ? altScroll : '';
  if (scrollKey) {
    realm.drops.spawn(lx - 0.55, ly + 0.2, lz - 0.35, { k: scrollKey, n: 1 });
  }
  // 40% bonus drop: Tempest Owl 3D Echo Companion
  if (ITEMS.has('storm_owl_echo') && sim.rnd() < 0.4) {
    realm.drops.spawn(lx, ly + 0.4, lz + 0.5, { k: 'storm_owl_echo', n: 1 });
  }

  realm.burst(BURST.puff, lx, ly, lz, 54, 0x6ce8ff);
  realm.burst(BURST.puff, lx, ly + 0.6, lz, 32, 0xfff0a0);
  realm.burst(BURST.slamRing, lx, Math.max(0.2, st.lastY + 0.2), lz, 9, 0);
  sim.sink.emit({ dim: st.dim }, ['s', 'levelup', 1, 1]);
  return null;
}

/** Summon Vajra-Jīmūt, The Tempest-Spear Sovereign in Phase 1 at `(x + 0.5, y + 1.2, z + 6.0)`. */
export function startTempestBoss(sim: Sim, p: SimPlayer, x: number, y: number, z: number): TempestBossState | null {
  const realm = sim.realms[p.dim];
  const sx = x + 0.5;
  const sz = z + 6.0;
  const sy = realm.ready(Math.floor(sx), Math.floor(sz))
    ? Math.max(y + 1.2, standSpot(realm, Math.floor(sx), Math.floor(y + 1), Math.floor(sz))[1])
    : y + 1.2;

  const m = realm.mobs.spawn('shardling', sx, sy, sz);
  if (!m) return null;

  m.hp = TEMPEST_HP;
  m.maxHp = TEMPEST_HP;
  m.hw = 0.8;
  m.h = 3.4;
  m.dmgMul = 1.4;
  m.event = true;
  m.yaw = Math.atan2(p.body.x - m.x, p.body.z - m.z);
  m.ry = m.yaw;
  m.tp = p;
  m.tpT = 30;

  sim.sink.emit({ dim: p.dim }, ['s', 'roar', 1.0, 0.78]);
  sim.sink.emit({ dim: p.dim }, ['s', 'bell', 0.9, 1.15]);
  sim.sink.emit({ dim: p.dim }, ['k', 0.45]);
  realm.burst(BURST.puff, m.x, m.y + 1.8, m.z, 40, 0x6ce8ff);
  realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 7, 0);
  emitTmp(sim, p.dim, m.id, 1, 0, m.x, m.y, m.z, m.yaw, m.hp, m.maxHp);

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
    atkCd: 1.1,
    atkSeq: 0,
    syncAcc: 0,
    timeout: ENCOUNTER_TIMEOUT,
    maxHp: TEMPEST_HP,
    activeAtk: -1,
    atkStep: 0,
    dashX: 0,
    dashZ: 1,
    dashRem: 0,
    joustHit: false,
    joustBurstsDropped: 0,
    vaultBaseY: m.y,
    vaultApexY: m.y + VAULT_HEIGHT,
    aimX: p.body.x,
    aimY: p.body.y,
    aimZ: p.body.z,
    hazards: [],
    lastX: m.x,
    lastY: m.y,
    lastZ: m.z,
  };
}

/** Advance Vajra-Jīmūt's encounter state machine, Tempest Eye Phase 2 transition, attacks, and victory loot. */
export function tickTempestBoss(sim: Sim, st: TempestBossState | null, dt: number): TempestBossState | null {
  if (!st) return null;
  const realm = sim.realms[st.dim];
  if (!realm) return null;

  const m = realm.mobs.byId(st.mobId);
  const phase2Floor = Math.floor(st.maxHp * TEMPEST_PHASE2_RATIO);

  // Victory check when backing mob is gone/inactive, or defeated outside the invulnerable transition hold
  if (!m || !m.active) return concludeTempestVictory(sim, st);
  if (st.transitionT <= 0 && m.hp <= 0) {
    realm.mobs.remove(m, 1);
    return concludeTempestVictory(sim, st);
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
    emitTmp(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    return null;
  }

  const target = realm.nearest(m.x, m.y, m.z, 96);

  // Phase 2 Transition: crossing <= 55% HP triggers the 5.2s Tempest Eye Dimension cutscene
  if (st.phase === 1 && m.hp / st.maxHp <= TEMPEST_PHASE2_RATIO) {
    st.phase = 2;
    st.transitionT = TRANSITION_SEC;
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

    // Broadcast 5.2s Tempest Eye Dimension-Shift (Domain ID 2)
    sim.sink.emit({ dim: st.dim }, ['dm', 2, m.x, m.y + 1.4, m.z, faceYaw, 240]);
    emitTmp(sim, st.dim, m.id, 2, 4, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    realm.burst(BURST.puff, m.x, m.y + 2.0, m.z, 46, 0x6ce8ff);
    realm.burst(BURST.puff, m.x, m.y + 2.6, m.z, 34, 0xfff0a0);
    sim.sink.emit({ dim: st.dim }, ['s', 'roar', 1.0, 0.62]);
    sim.sink.emit({ dim: st.dim }, ['k', 0.5]);
    return st;
  }

  // Invulnerable 5.2s Tempest Eye Cutscene Hold (zero minion spawning!)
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
      sim.sink.emit({ dim: st.dim }, ['k', 0.48]);
      sim.sink.emit({ dim: st.dim }, ['s', 'horn', 0.95, 1.05]);
      realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 9, 0);
      realm.burst(BURST.puff, m.x, m.y + 2.0, m.z, 36, 0x6ce8ff);
      emitTmp(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
      return st;
    }

    st.syncAcc += dt;
    if (st.syncAcc >= SYNC_INTERVAL) {
      st.syncAcc = 0;
      emitTmp(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    }
    return st;
  }

  // Advance pending delayed lightning bursts & radial storm-pillar strikes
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
          st.dashRem = JOUST_DIST;
          st.joustHit = false;
          st.joustBurstsDropped = 0;
          realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 18, 0x6ce8ff);
          realm.sound('magic', 0.85, 1.35, m.x, m.y + 1.4, m.z);
        } else if (pick === 1) {
          st.atkState = 2;
          realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 14, 0x68d4ff);
          realm.sound('swing', 0.85, 0.9, m.x, m.y + 1.2, m.z);
        } else if (pick === 2) {
          st.atkState = 3;
          st.vaultBaseY = m.y;
          st.vaultApexY = m.y + VAULT_HEIGHT;
          st.aimX = target.body.x;
          st.aimY = target.body.y;
          st.aimZ = target.body.z;
          realm.burst(BURST.puff, m.x, m.y + 0.4, m.z, 22, 0x6ce8ff);
          realm.sound('teleport', 0.9, 1.3, m.x, m.y + 1.0, m.z);
        } else {
          st.atkState = 5;
          realm.sound('roar', 0.9, 1.05, m.x, m.y + 1.6, m.z);
        }
      }
    } else {
      st.atkTimer += dt;
      switch (st.activeAtk) {
        case 0: {
          // Attack 0: Lightning Joust Dash (0.45s crackling wind-up -> 14-block dash + 3 delayed bursts)
          st.atkState = 1;
          if (st.atkTimer < JOUST_WINDUP) {
            st.dashX = dx / dist;
            st.dashZ = dz / dist;
            m.yaw = Math.atan2(dx, dz);
            m.vx = 0;
            m.vz = 0;
            if (st.atkStep === 0 && st.atkTimer >= 0.22) {
              st.atkStep = 1;
              realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 16, 0xfff0a0);
              realm.sound('bell', 0.75, 1.4, m.x, m.y + 1.4, m.z);
              realm.sound('boss_telegraph', 0.9, 1.15, m.x, m.y + 1.4, m.z);
            }
          } else {
            if (st.atkStep < 2) {
              st.atkStep = 2;
              st.dashRem = JOUST_DIST;
              st.joustHit = false;
              st.joustBurstsDropped = 0;
              realm.burst(BURST.puff, m.x, m.y + 1.4, m.z, 24, 0xfff0a0);
              realm.sound('blink_snap', 0.95, 1.25, m.x, m.y + 1.2, m.z);
              realm.sound('slash_finisher', 0.9, isP2 ? 1.2 : 1.05, m.x, m.y + 1.2, m.z);
              sim.sink.emit({ dim: st.dim }, ['k', 0.24]);
            }
            if (st.dashRem > 0.001) {
              const step = Math.min(st.dashRem, JOUST_SPEED * dt);
              moveBody(realm, m, st.dashX * step, 0, st.dashZ * step);
              st.dashRem = Math.max(0, st.dashRem - step);
              m.vx = st.dashX * JOUST_SPEED;
              m.vz = st.dashZ * JOUST_SPEED;
              m.yaw = Math.atan2(st.dashX, st.dashZ);

              const traveled = JOUST_DIST - st.dashRem;
              while (st.joustBurstsDropped < 3 && traveled >= (st.joustBurstsDropped + 1) * 3.8) {
                queueJoustBurst(sim, realm, st, m, m.x, m.y, m.z, st.joustBurstsDropped, isP2);
                st.joustBurstsDropped++;
              }

              if (!st.joustHit) {
                for (const q of realm.targets()) {
                  const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
                  if (qd < m.hw + 2.1 && Math.abs(q.body.y - m.y) < 2.6) {
                    hurtPlayer(sim, q, isP2 ? 52 : 42, m.x, m.z, m.def.name, m, 9, 'edge');
                    st.joustHit = true;
                    break;
                  }
                }
              }
            }
            if (st.dashRem <= 0.001 || st.atkTimer >= 0.92) {
              while (st.joustBurstsDropped < 3) {
                queueJoustBurst(sim, realm, st, m, m.x, m.y, m.z, st.joustBurstsDropped, isP2);
                st.joustBurstsDropped++;
              }
              st.activeAtk = -1;
              st.atkState = 0;
              st.atkTimer = 0;
              st.atkStep = 0;
              st.atkCd = 1.45 * cdMul;
              m.vx = 0;
              m.vz = 0;
            }
          }
          break;
        }
        case 1: {
          // Attack 1: Halberd Sweep & Forked Bolts (wide spinning cleave + 5-bolt lightning spread)
          st.atkState = 2;
          m.yaw = Math.atan2(dx, dz);
          m.vx = 0;
          m.vz = 0;
          if (st.atkTimer >= 0.32 && st.atkStep === 0) {
            st.atkStep = 1;
            // Wide spinning spear cleave
            for (const q of realm.targets()) {
              const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
              if (qd < 5.2 && Math.abs(q.body.y - m.y) < 2.8) {
                hurtPlayer(sim, q, isP2 ? 48 : 38, m.x, m.z, m.def.name, m, 9, 'edge');
              }
            }
            // 5-bolt spread of high-speed lightning projectiles
            fireLightningSpread(realm, m, target, 5, isP2 ? 0.54 : 0.48, isP2 ? 44 : 34, isP2 ? 32 : 28);
            realm.burst(BURST.slamRing, m.x, m.y + 0.3, m.z, 5, 0);
            realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 24, 0xfff0a0);
            realm.sound('slash_finisher', 0.95, isP2 ? 1.2 : 1.0, m.x, m.y + 1.2, m.z);
            realm.sound('tempest_throw', 0.9, isP2 ? 1.15 : 1.0, m.x, m.y + 1.2, m.z);
          } else if (isP2 && st.atkTimer >= 0.56 && st.atkStep === 1) {
            st.atkStep = 2;
            fireLightningSpread(realm, m, target, 3, 0.22, 40, 34);
            realm.sound('slash_finisher', 0.9, 1.3, m.x, m.y + 1.2, m.z);
          }
          if (st.atkTimer >= (isP2 ? 0.78 : 0.68)) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = 1.4 * cdMul;
          }
          break;
        }
        case 2: {
          // Attack 2: Sky-Vault Spear Drop (9-block leap -> 0.45s hover tracking -> sky-to-ground spear + 8-block storm ring)
          st.atkState = 3;
          m.yaw = Math.atan2(dx, dz);
          const hoverEnd = VAULT_RISE_DUR + VAULT_HOVER_DUR; // 0.75s

          if (st.atkTimer < VAULT_RISE_DUR) {
            const riseStep = Math.min(Math.max(0, st.vaultApexY - m.y), (VAULT_HEIGHT / VAULT_RISE_DUR + 4) * dt);
            if (riseStep > 0) moveBody(realm, m, 0, riseStep, 0);
            m.vx = 0;
            m.vy = 0;
            m.vz = 0;
            st.aimX = target.body.x;
            st.aimY = target.body.y;
            st.aimZ = target.body.z;
          } else if (st.atkTimer < hoverEnd) {
            // Hold apex altitude for 0.45s hover
            const holdLift = st.vaultApexY - m.y;
            if (holdLift > 0.05) moveBody(realm, m, 0, Math.min(holdLift, 24 * dt), 0);
            m.vx = 0;
            m.vy = 0;
            m.vz = 0;

            if (st.atkStep === 0) {
              st.atkStep = 1;
              st.aimX = target.body.x;
              st.aimY = target.body.y;
              st.aimZ = target.body.z;
              sim.sink.emit({ dim: st.dim }, ['mk', m.id, st.aimX, st.aimZ, VAULT_HOVER_DUR]);
              realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 18, 0x6ce8ff);
            }
            // Track player during first 0.25s of hover, then lock for fair dodge/glide/parry window
            if (st.atkTimer < VAULT_RISE_DUR + 0.25) {
              st.aimX = target.body.x;
              st.aimY = target.body.y;
              st.aimZ = target.body.z;
            } else if (st.atkStep === 1) {
              st.atkStep = 2;
              sim.sink.emit({ dim: st.dim }, ['mk', m.id, st.aimX, st.aimZ, 0.22]);
              realm.sound('bell', 0.9, 1.35, st.aimX, st.aimY + 0.5, st.aimZ);
              realm.sound('boss_telegraph', 0.95, 1.1, st.aimX, st.aimY + 0.5, st.aimZ);
            }
          } else {
            if (st.atkStep < 3) {
              st.atkStep = 3;
              const impactY = realm.ready(Math.floor(st.aimX), Math.floor(st.aimZ))
                ? standSpot(realm, Math.floor(st.aimX), Math.floor(st.aimY + 1), Math.floor(st.aimZ))[1]
                : st.aimY;

              // Hurl sky-to-ground lightning spear projectile
              const oy = m.y + 1.2;
              const sdx = st.aimX - m.x;
              const sdy = impactY + 0.3 - oy;
              const sdz = st.aimZ - m.z;
              const slen = Math.hypot(sdx, sdy, sdz) || 1;
              fireLightning(realm, m, m.x, oy, m.z, sdx / slen, sdy / slen, sdz / slen, isP2 ? 52 : 44, 38);

              // Blast 8-block storm ring at impact spot
              realm.burst(BURST.slamRing, st.aimX, impactY + 0.2, st.aimZ, VAULT_RING_RADIUS, 0);
              realm.burst(BURST.puff, st.aimX, impactY + 1.2, st.aimZ, 38, 0xfff0a0);
              realm.burst(BURST.puff, st.aimX, impactY + 2.8, st.aimZ, 26, 0x68d4ff);
              realm.sound('tempest_throw', 0.88, 1.05, m.x, oy, m.z);
              realm.sound('tempest_strike', 1.0, 0.92, st.aimX, impactY + 0.4, st.aimZ);
              sim.sink.emit({ dim: st.dim }, ['k', 0.45]);

              for (const q of realm.targets()) {
                const qd = Math.hypot(q.body.x - st.aimX, q.body.z - st.aimZ);
                if (qd < VAULT_RING_RADIUS && Math.abs(q.body.y - impactY) < 3.2) {
                  hurtPlayer(sim, q, isP2 ? 58 : 48, st.aimX, st.aimZ, m.def.name, m, 11, 'weight');
                }
              }
            }

            // Descend cleanly back to arena floor
            moveBody(realm, m, 0, -36 * dt, 0);
            if ((m.onGround || m.y <= st.vaultBaseY + 0.05) && st.atkTimer >= hoverEnd + 0.15) {
              st.activeAtk = -1;
              st.atkState = 0;
              st.atkTimer = 0;
              st.atkStep = 0;
              st.atkCd = 1.5 * cdMul;
              m.vx = 0;
              m.vy = 0;
              m.vz = 0;
            } else if (st.atkTimer >= hoverEnd + 0.38) {
              st.activeAtk = -1;
              st.atkState = 0;
              st.atkTimer = 0;
              st.atkStep = 0;
              st.atkCd = 1.5 * cdMul;
              m.vx = 0;
              m.vy = 0;
              m.vz = 0;
            }
          }
          break;
        }
        case 3: {
          // Attack 3 (Phase 2 only): Eye of the Storm Judgement
          // Blink 12 blocks away -> 0.6s channel -> 3 sequential radial storm-pillar strikes + 12-bolt lightning ring
          st.atkState = 5;
          if (st.atkStep === 0) {
            st.atkStep = 1;
            const awayBase = Math.atan2(m.x - target.body.x, m.z - target.body.z);
            const side = (st.atkSeq & 1) ? 0.75 : -0.75;
            const blinkAng = awayBase + side;
            const bx = target.body.x + Math.sin(blinkAng) * JUDGEMENT_BLINK_DIST;
            const bz = target.body.z + Math.cos(blinkAng) * JUDGEMENT_BLINK_DIST;
            if (realm.ready(Math.floor(bx), Math.floor(bz))) {
              realm.burst(BURST.teleport, m.x, m.y + 1.2, m.z, m.h);
              const [nx, ny, nz] = standSpot(realm, Math.floor(bx), Math.floor(target.body.y + 1), Math.floor(bz));
              m.x = nx;
              m.y = ny;
              m.z = nz;
              m.tpn++;
              m.vx = 0;
              m.vy = 0;
              m.vz = 0;
            }
            m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);
            realm.burst(BURST.puff, m.x, m.y + 1.8, m.z, 30, 0x6ce8ff);
            realm.sound('blink_snap', 0.95, 1.15, m.x, m.y + 1.2, m.z);
          }

          m.vx = 0;
          m.vy = 0;
          m.vz = 0;
          m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);

          if (st.atkTimer >= 0.3 && st.atkStep === 1) {
            st.atkStep = 2;
            realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 22, 0xfff0a0);
            realm.sound('bell', 0.9, 1.25, m.x, m.y + 1.8, m.z);
            realm.sound('boss_telegraph', 0.95, 1.2, m.x, m.y + 1.8, m.z);
          }

          if (st.atkTimer >= JUDGEMENT_CHANNEL && st.atkStep < 3) {
            st.atkStep = 3;
            const baseAng = Math.atan2(target.body.x - m.x, target.body.z - m.z);
            const marks: number[] = [];

            // 3 sequential radial storm-pillar strikes around target
            for (let i = 0; i < 3; i++) {
              const ang = baseAng + (i * Math.PI * 2) / 3;
              const rad = i === 0 ? 0 : 4.5;
              const px = target.body.x + Math.sin(ang) * rad;
              const pz = target.body.z + Math.cos(ang) * rad;
              const py = realm.ready(Math.floor(px), Math.floor(pz))
                ? standSpot(realm, Math.floor(px), Math.floor(target.body.y + 1), Math.floor(pz))[1]
                : target.body.y;
              const delay = 0.2 + i * 0.35;
              st.hazards.push({
                x: px,
                y: py,
                z: pz,
                timer: delay,
                radius: 4.2,
                dmg: 54,
                kind: 'storm_pillar',
              });
              marks.push(px, pz, delay);
            }
            sim.sink.emit({ dim: st.dim }, ['mk', m.id, ...marks]);

            // 12-bolt radial lightning ring
            for (let i = 0; i < 12; i++) {
              const ang = (i / 12) * Math.PI * 2 + st.atkSeq * 0.25;
              const ux = Math.cos(ang);
              const uz = Math.sin(ang);
              fireLightning(realm, m, m.x + ux * 0.8, m.y + 1.2, m.z + uz * 0.8, ux, 0, uz, 46, 28);
            }

            realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 10, 0);
            realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 36, 0xfff0a0);
            realm.sound('slam', 1.0, 0.85, m.x, m.y + 1.0, m.z);
            sim.sink.emit({ dim: st.dim }, ['k', 0.45]);
          }

          if (st.atkTimer >= 1.15) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = 1.45 * cdMul;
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
    emitTmp(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
  }

  return st;
}
