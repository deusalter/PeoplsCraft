// Khanda-Candra, The Cleft-Moon Duelist — pure deterministic sim encounter controller.
// Summoned by the Cleft-Moon Obelisk (`seam_beacon`) or `/moonsword` command.
// Phase 1 fights as a swift moon-blade swordsman; dropping to <= 55% HP triggers the
// 5.4-second Split-Moon Domain-Shift cutscene (`dm`), enters Phase 2 with shadow shades
// and Sundered Rift Plunge slams, and dissolves the domain with mythic loot on defeat.
import { ITEMS } from '../data/items';
import { BURST } from './fx';
import type { Mob } from './mobs';
import { moveBody } from './physics';
import { hurtPlayer, type SimPlayer } from './player';
import type { Realm } from './realm';
import { standSpot } from './rules';
import type { Sim } from './sim';

export const MOONSWORD_HP = 6200;
export const MOONSWORD_PHASE2_RATIO = 0.55;

const TRANSITION_SEC = 5.4;
const ENCOUNTER_TIMEOUT = 300;
const SYNC_INTERVAL = 0.1;
const MOONSWORD_RELICS = [
  'blink_shard',
  'halo_scepter',
  'seeker_harp',
  'splitter_glaive',
  'ember_flail',
  'void_harpoon',
  'vampire_fang',
  'berserk_heart',
] as const;

export interface MoonswordState {
  dim: number;
  mobId: number;
  originX: number;
  originY: number;
  originZ: number;
  phase: 1 | 2;
  /** Invulnerable Split-Moon cutscene hold remaining seconds (5.4s on Phase 2 entry). */
  transitionT: number;
  /** 0 stalk, 1 windup, 2 dash-cleave / shadow-step, 3 cross-slash volley, 4 domain-shift levitation, 5 rift plunge slam. */
  atkState: 0 | 1 | 2 | 3 | 4 | 5;
  atkTimer: number;
  atkCd: number;
  atkSeq: number;
  summonedShades: boolean;
  syncAcc: number;
  timeout: number;
  maxHp: number;
  /** Internal deterministic attack runner fields. */
  activeAtk: -1 | 0 | 1 | 2 | 3;
  atkStep: number;
  dashX: number;
  dashZ: number;
  lastX: number;
  lastY: number;
  lastZ: number;
}

function emitMsw(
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
  sim.sink.emit({ dim }, ['msw', mobId, phase, atkState, x, y, z, yaw, hp, maxHp]);
}

function fireMoonblade(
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
  const pr = realm.proj.fire('moonblade', ox, oy, oz, dx, dy, dz, dmg, null, 0, speed);
  if (pr) {
    pr.src = m.id;
    pr.of = m.def.key;
  }
}

function fireMoonbladeFan(
  realm: Realm,
  m: Mob,
  target: SimPlayer,
  count: number,
  spread: number,
  dmg: number,
  speed: number,
): void {
  const oy = m.y + m.h * 0.58;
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
    fireMoonblade(realm, m, m.x + ux * 0.65, oy, m.z + uz * 0.65, ux * ch, clampedAy, uz * ch, dmg, speed);
  }
}

function concludeVictory(sim: Sim, st: MoonswordState): null {
  const realm = sim.realms[st.dim];
  sim.addFlag('domain:moonsword');
  if (st.phase === 2) {
    sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
  }
  emitMsw(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);

  const lx = st.lastX;
  const ly = st.lastY + 1.2;
  const lz = st.lastZ;

  // Guaranteed Cleft-Moon Greatsword if registered in ITEMS
  if (ITEMS.has('eclipse_cleaver')) {
    realm.drops.spawn(lx, ly, lz, { k: 'eclipse_cleaver', n: 1 });
  }
  // Guaranteed Boss Trophy: Veiled Eclipse
  if (ITEMS.has('trophy_eclipse')) {
    realm.drops.spawn(lx + 0.35, ly + 0.25, lz + 0.45, { k: 'trophy_eclipse', n: 1 });
  }
  // 4-6 Seam Essence
  const ess = 4 + Math.floor(sim.rnd() * 3);
  if (ITEMS.has('seam_essence')) {
    realm.drops.spawn(lx + 0.55, ly + 0.15, lz + 0.35, { k: 'seam_essence', n: ess });
  }
  // 1 deterministic random mythic deep-vault relic
  const relic = MOONSWORD_RELICS[Math.floor(sim.rnd() * MOONSWORD_RELICS.length)];
  if (ITEMS.has(relic)) {
    realm.drops.spawn(lx - 0.55, ly + 0.2, lz - 0.35, { k: relic, n: 1 });
  }
  // 35% bonus drop: Sundered-Moon Echo Companion
  if (ITEMS.has('cleft_moon_echo') && sim.rnd() < 0.35) {
    realm.drops.spawn(lx, ly + 0.4, lz + 0.5, { k: 'cleft_moon_echo', n: 1 });
  }
  // Guaranteed Lunar Rift-Step Active Skill Scroll
  if (ITEMS.has('scroll_lunar_rift')) {
    realm.drops.spawn(lx + 0.25, ly + 0.35, lz - 0.5, { k: 'scroll_lunar_rift', n: 1 });
  }

  realm.burst(BURST.puff, lx, ly, lz, 52, 0xffe27a);
  realm.burst(BURST.slamRing, lx, Math.max(0.2, st.lastY + 0.2), lz, 8, 0);
  sim.sink.emit({ dim: st.dim }, ['s', 'levelup', 1, 1]);
  return null;
}

/** Summon Khanda-Candra, The Cleft-Moon Duelist in Phase 1 at `(x + 0.5, y + 1.2, z + 5.5)`. */
export function startMoonsword(sim: Sim, p: SimPlayer, x: number, y: number, z: number): MoonswordState | null {
  const realm = sim.realms[p.dim];
  const sx = x + 0.5;
  const sz = z + 5.5;
  const sy = realm.ready(Math.floor(sx), Math.floor(sz))
    ? Math.max(y + 1.2, standSpot(realm, Math.floor(sx), Math.floor(y + 1), Math.floor(sz))[1])
    : y + 1.2;

  const m = realm.mobs.spawn('moonspawn', sx, sy, sz);
  if (!m) return null;

  m.hp = MOONSWORD_HP;
  m.maxHp = MOONSWORD_HP;
  m.hw = 0.75;
  m.h = 3.2;
  m.dmgMul = 1.35;
  m.event = true;
  m.yaw = Math.atan2(p.body.x - m.x, p.body.z - m.z);
  m.ry = m.yaw;
  m.tp = p;
  m.tpT = 30;

  sim.sink.emit({ dim: p.dim }, ['s', 'roar', 1.0, 0.72]);
  sim.sink.emit({ dim: p.dim }, ['s', 'bell', 0.85, 0.8]);
  sim.sink.emit({ dim: p.dim }, ['k', 0.45]);
  realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 36, 0xff5ce0);
  realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 6, 0);
  emitMsw(sim, p.dim, m.id, 1, 0, m.x, m.y, m.z, m.yaw, m.hp, m.maxHp);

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
    atkCd: 1.2,
    atkSeq: 0,
    summonedShades: false,
    syncAcc: 0,
    timeout: ENCOUNTER_TIMEOUT,
    maxHp: MOONSWORD_HP,
    activeAtk: -1,
    atkStep: 0,
    dashX: 0,
    dashZ: 1,
    lastX: m.x,
    lastY: m.y,
    lastZ: m.z,
  };
}

/** Advance Khanda-Candra's encounter state machine, Phase 2 Split-Moon transition, attacks, and victory loot. */
export function tickMoonsword(sim: Sim, st: MoonswordState | null, dt: number): MoonswordState | null {
  if (!st) return null;
  const realm = sim.realms[st.dim];
  if (!realm) return null;

  const m = realm.mobs.byId(st.mobId);
  const phase2Floor = Math.floor(st.maxHp * MOONSWORD_PHASE2_RATIO);

  // Victory check when backing mob is gone/inactive, or dead outside the invulnerable cutscene hold
  if (!m || !m.active) return concludeVictory(sim, st);
  if (st.transitionT <= 0 && m.hp <= 0) {
    realm.mobs.remove(m, 1);
    return concludeVictory(sim, st);
  }

  st.lastX = m.x;
  st.lastY = m.y;
  st.lastZ = m.z;
  // Prevent generic MobSim age-based despawning while the boss encounter is active
  m.age = 0;

  // Timeout or empty realm withdraws the boss cleanly
  st.timeout -= dt;
  if (st.timeout <= 0 || !realm.players.length) {
    realm.mobs.remove(m, 2);
    if (st.phase === 2) {
      sim.sink.emit({ dim: st.dim }, ['dm', 0, st.originX, st.originY, st.originZ, 0]);
    }
    emitMsw(sim, st.dim, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    return null;
  }

  const target = realm.nearest(m.x, m.y, m.z, 96);

  // Phase 2 Transition: crossing <= 55% HP triggers the 5.4s Split-Moon Cutscene
  if (st.phase === 1 && m.hp / st.maxHp <= MOONSWORD_PHASE2_RATIO) {
    st.phase = 2;
    st.transitionT = TRANSITION_SEC;
    st.atkState = 4;
    st.activeAtk = -1;
    st.atkTimer = 0;
    st.atkStep = 0;
    st.syncAcc = 0;

    m.vx = 0;
    m.vy = 0;
    m.vz = 0;
    m.kbx = 0;
    m.kbz = 0;
    m.hp = Math.max(m.hp, phase2Floor);

    const faceYaw = target ? Math.atan2(m.x - target.body.x, m.z - target.body.z) : m.yaw;
    if (target) m.yaw = Math.atan2(target.body.x - m.x, target.body.z - m.z);

    // Broadcast 5.4s Split-Moon Sword-Cleave Cutscene & Sundered Moon Domain
    sim.sink.emit({ dim: st.dim }, ['dm', 1, m.x, m.y + 1.2, m.z, faceYaw, 240]);
    emitMsw(sim, st.dim, m.id, 2, 4, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    realm.burst(BURST.puff, m.x, m.y + 1.8, m.z, 44, 0xff4080);
    realm.burst(BURST.puff, m.x, m.y + 2.2, m.z, 32, 0xb048ff);
    sim.sink.emit({ dim: st.dim }, ['s', 'roar', 1.0, 0.58]);
    sim.sink.emit({ dim: st.dim }, ['k', 0.5]);
    return st;
  }

  // Invulnerable 5.4s Split-Moon Cutscene Hold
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
      st.atkCd = 0.6;
      st.syncAcc = 0;
      sim.sink.emit({ dim: st.dim }, ['k', 0.45]);
      sim.sink.emit({ dim: st.dim }, ['s', 'horn', 0.95, 0.92]);
      realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 7, 0);

      if (!st.summonedShades) {
        st.summonedShades = true;
        for (let i = 0; i < 2; i++) {
          const ang = m.yaw + (i === 0 ? -1.1 : 1.1);
          const sx = m.x + Math.cos(ang) * 4.5;
          const sz = m.z + Math.sin(ang) * 4.5;
          const sy = realm.ready(Math.floor(sx), Math.floor(sz))
            ? standSpot(realm, Math.floor(sx), Math.floor(m.y + 1), Math.floor(sz))[1]
            : m.y;
          const shade = realm.mobs.spawn('moonspawn', sx, sy + 0.3, sz);
          if (shade) {
            shade.of = m.id;
            if (target) {
              shade.tp = target;
              shade.tpT = 20;
            }
            realm.burst(BURST.summoned, sx, sy + 1.0, sz, 0xd86af6);
          }
        }
      }
      emitMsw(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
      return st;
    }

    st.syncAcc += dt;
    if (st.syncAcc >= SYNC_INTERVAL) {
      st.syncAcc = 0;
      emitMsw(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
    }
    return st;
  }

  // Active Duel Combat AI (Phase 1: 3-move rotation, Phase 2: 4-move rotation + faster pacing)
  const isP2 = st.phase === 2;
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
          realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 12, 0xff4080);
          realm.sound('swing', 0.75, 0.8, m.x, m.y + 1.2, m.z);
        } else if (pick === 1) {
          st.atkState = 3;
          realm.sound('swing', 0.75, 1.05, m.x, m.y + 1.2, m.z);
        } else if (pick === 2) {
          st.atkState = 2;
        } else {
          st.atkState = 5;
          realm.sound('roar', 0.85, 0.9, m.x, m.y + 1.5, m.z);
        }
      }
    } else {
      st.atkTimer += dt;
      switch (st.activeAtk) {
        case 0: {
          // Attack 0: Eclipse Dash-Cleave (0.45s windup -> rapid lunge + crescent moonblade arc)
          if (st.atkTimer < 0.45) {
            st.atkState = 1;
            st.dashX = dx / dist;
            st.dashZ = dz / dist;
            m.yaw = Math.atan2(dx, dz);
            m.vx = 0;
            m.vz = 0;
          } else if (st.atkTimer < 0.9) {
            st.atkState = 2;
            const dashSpeed = isP2 ? 22 : 16;
            if (st.atkStep === 0) {
              st.atkStep = 1;
              fireMoonbladeFan(realm, m, target, isP2 ? 5 : 3, 0.52, isP2 ? 46 : 36, isP2 ? 25 : 21);
              realm.burst(BURST.puff, m.x, m.y + 1.4, m.z, 22, 0xff3864);
              realm.sound('slash_finisher', 0.95, isP2 ? 1.15 : 0.95, m.x, m.y + 1.2, m.z);
              realm.sound('swing', 0.85, isP2 ? 1.25 : 1.05, m.x, m.y + 1.2, m.z);
            }
            moveBody(realm, m, st.dashX * dashSpeed * dt, 0, st.dashZ * dashSpeed * dt);
            m.vx = st.dashX * dashSpeed;
            m.vz = st.dashZ * dashSpeed;
            m.yaw = Math.atan2(st.dashX, st.dashZ);
            if (st.atkStep === 1) {
              for (const q of realm.targets()) {
                const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
                if (qd < m.hw + 2.2 && Math.abs(q.body.y - m.y) < 2.6) {
                  hurtPlayer(sim, q, isP2 ? 48 : 38, m.x, m.z, m.def.name, m, 8, 'edge');
                  st.atkStep = 2;
                  break;
                }
              }
            }
          } else {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = isP2 ? 0.9 : 1.5;
            m.vx = 0;
            m.vz = 0;
          }
          break;
        }
        case 1: {
          // Attack 1: Crescent Moonblade Volley (3 in P1, 5 + follow-up 3 in P2)
          st.atkState = 3;
          m.yaw = Math.atan2(dx, dz);
          if (st.atkTimer >= 0.32 && st.atkStep === 0) {
            st.atkStep = 1;
            fireMoonbladeFan(realm, m, target, isP2 ? 5 : 3, isP2 ? 0.56 : 0.42, isP2 ? 44 : 34, isP2 ? 26 : 21);
            realm.burst(BURST.puff, m.x, m.y + 1.6, m.z, 20, 0xd86af6);
            realm.sound('swing', 0.9, isP2 ? 1.2 : 1.0, m.x, m.y + 1.2, m.z);
          } else if (isP2 && st.atkTimer >= 0.58 && st.atkStep === 1) {
            st.atkStep = 2;
            fireMoonbladeFan(realm, m, target, 3, 0.24, 42, 28);
            realm.sound('slash_finisher', 0.9, 1.25, m.x, m.y + 1.2, m.z);
          }
          if (st.atkTimer >= (isP2 ? 0.82 : 0.68)) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = isP2 ? 0.85 : 1.45;
          }
          break;
        }
        case 2: {
          // Attack 2: Shadow-Step Cross-Slash (blink beside/behind target + crossing moonblades)
          st.atkState = 2;
          if (st.atkTimer >= 0.18 && st.atkStep === 0) {
            st.atkStep = 1;
            const side = (st.atkSeq & 1) ? 1 : -1;
            const stepYaw = target.body.yaw + Math.PI + side * 0.55;
            const bx = target.body.x + Math.sin(stepYaw) * 4.0;
            const bz = target.body.z + Math.cos(stepYaw) * 4.0;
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
            const ndx = target.body.x - m.x;
            const ndz = target.body.z - m.z;
            const ndist = Math.hypot(ndx, ndz) || 1;
            const base = Math.atan2(ndx, ndz);
            const oy = m.y + m.h * 0.55;
            const ay = (target.body.y + 0.9 - oy) / (Math.hypot(ndist, target.body.y + 0.9 - oy) || 1);
            const clampedAy = Math.max(-0.85, Math.min(0.85, ay));
            const ch = Math.cos(Math.asin(clampedAy));
            const px = Math.cos(base);
            const pz = -Math.sin(base);
            const dmg = isP2 ? 46 : 36;
            const spd = isP2 ? 26 : 22;

            // Twin crossing moonblade slashes (+ center cleave in Phase 2)
            const angL = base + 0.16;
            const angR = base - 0.16;
            fireMoonblade(realm, m, m.x - px * 0.85, oy + 0.3, m.z - pz * 0.85, Math.sin(angL) * ch, clampedAy, Math.cos(angL) * ch, dmg, spd);
            fireMoonblade(realm, m, m.x + px * 0.85, oy - 0.2, m.z + pz * 0.85, Math.sin(angR) * ch, clampedAy, Math.cos(angR) * ch, dmg, spd);
            if (isP2) {
              fireMoonblade(realm, m, m.x, oy, m.z, Math.sin(base) * ch, clampedAy, Math.cos(base) * ch, dmg, spd + 2);
            }

            m.yaw = base;
            realm.burst(BURST.puff, m.x, m.y + 1.5, m.z, 26, 0xb048ff);
            realm.sound('blink_snap', 0.95, isP2 ? 1.2 : 1.0, m.x, m.y + 1.2, m.z);
            realm.sound('slash_finisher', 0.85, 1.1, m.x, m.y + 1.2, m.z);
          }
          if (st.atkTimer >= 0.62) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = isP2 ? 0.8 : 1.4;
          }
          break;
        }
        case 3: {
          // Attack 3 (Phase 2 only): Sundered Rift Plunge (leap upward -> slam down -> 12-bolt radial ring)
          st.atkState = 5;
          m.yaw = Math.atan2(dx, dz);
          if (st.atkTimer < 0.42) {
            if (st.atkStep === 0) {
              st.atkStep = 1;
              realm.burst(BURST.puff, m.x, m.y + 0.4, m.z, 20, 0xd86af6);
            }
            moveBody(realm, m, (dx / dist) * 7 * dt, 9.5 * dt, (dz / dist) * 7 * dt);
            m.vy = 0;
          } else if (st.atkStep === 1) {
            moveBody(realm, m, (dx / dist) * 4 * dt, -24 * dt, (dz / dist) * 4 * dt);
            if (m.onGround || st.atkTimer >= 0.72) {
              st.atkStep = 2;
              for (let i = 0; i < 12; i++) {
                const ang = (i / 12) * Math.PI * 2 + st.atkSeq * 0.25;
                const ux = Math.cos(ang);
                const uz = Math.sin(ang);
                fireMoonblade(realm, m, m.x + ux * 0.7, m.y + 1.1, m.z + uz * 0.7, ux, 0, uz, 44, 22);
              }
              realm.burst(BURST.slamRing, m.x, m.y + 0.2, m.z, 9, 0);
              realm.burst(BURST.puff, m.x, m.y + 0.8, m.z, 34, 0xff4080);
              realm.sound('slam', 1.0, 0.82, m.x, m.y, m.z);
              sim.sink.emit({ dim: st.dim }, ['k', 0.42]);
              for (const q of realm.targets()) {
                const qd = Math.hypot(q.body.x - m.x, q.body.z - m.z);
                if (qd < 8.5 && Math.abs(q.body.y - m.y) < 3.0) {
                  hurtPlayer(sim, q, 54, m.x, m.z, m.def.name, m, 11, 'weight');
                }
              }
            }
          }
          if (st.atkTimer >= 1.02) {
            st.activeAtk = -1;
            st.atkState = 0;
            st.atkTimer = 0;
            st.atkStep = 0;
            st.atkCd = 0.95;
          }
          break;
        }
      }
    }
  } else {
    st.atkState = 0;
    st.activeAtk = -1;
  }

  // Periodic 3D swordsman state sync every 0.1s
  st.syncAcc += dt;
  if (st.syncAcc >= SYNC_INTERVAL) {
    st.syncAcc = 0;
    emitMsw(sim, st.dim, m.id, st.phase, st.atkState, m.x, m.y, m.z, m.yaw, m.hp, st.maxHp);
  }

  return st;
}
