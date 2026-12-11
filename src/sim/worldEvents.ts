// Dynamic World Events simulation engine — pure deterministic sim.
// Drives Blood-Eclipse Surge, Solar-Flare Tempest, and Astral Rift Convergence:
// sky/atmosphere sync, escalated packs, mini-boss wave leaders, event combat buffs/bleed DoT, and reward drops.
import { tx } from '../core/text';
import { ITEMS } from '../data/items';
import { MS_BURN } from '../data/states';
import {
  WORLD_EVENTS,
  WORLD_EVENT_TEXT_KEYS,
  type WorldEventCombatBuffs,
  type WorldEventDef,
  type WorldEventId,
  rollWorldEventDrops,
  worldEventOf,
} from '../data/worldEvents';
import { BURST } from './fx';
import type { Mob } from './mobs';
import { active, gainXp, type SimPlayer } from './player';
import type { Realm } from './realm';
import { standSpot } from './rules';
import type { Sim } from './sim';
import { apply as applyState } from './states';
import { gainResonance } from './ultimates';

export { WORLD_EVENT_TEXT_KEYS };

const TAU = Math.PI * 2;
const SYNC_INTERVAL_SEC = 1.0;
const AMBIENT_INTERVAL_SEC = 0.5;
const BLEED_TICK_SEC = 0.5;
const AUTO_ROLL_CHANCE = 0.002;
const INITIAL_SPAWN_CD = 1.5;

type WorldEventSim = Sim & { worldEvent?: WorldEventState | null };

let tickingBleed = false;

export interface WorldEventBleed {
  mobId: number;
  dim: number;
  byId: string | null;
  dps: number;
  rem: number;
  acc: number;
}

export interface WorldEventState {
  id: WorldEventId;
  active: boolean;
  dim: number;
  elapsed: number;
  duration: number;
  kills: number;
  goal: number;
  wave: number;
  spawnCd: number;
  syncT: number;
  ambientT: number;
  leaderSpawned: boolean;
  leaderId: number;
  mobIds: number[];
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  colorHex: number;
  bleeds: WorldEventBleed[];
}

function onlinePlayersOf(realm: Realm): SimPlayer[] {
  const out: SimPlayer[] = [];
  for (let i = 0; i < realm.players.length; i++) {
    const p = realm.players[i];
    if (p.online && !p.parked) out.push(p);
  }
  return out;
}

function activePlayersOf(realm: Realm): SimPlayer[] {
  const out: SimPlayer[] = [];
  for (let i = 0; i < realm.players.length; i++) {
    const p = realm.players[i];
    if (active(p) && !p.stats.dead) out.push(p);
  }
  return out;
}

function spawnCoordsAround(
  sim: Sim,
  realm: Realm,
  target: SimPlayer,
  minR: number,
  maxR: number,
): [number, number, number] {
  const span = Math.max(1, maxR - minR);
  const ang = sim.rnd() * TAU;
  const dist = minR + sim.rnd() * span;
  const sx = target.body.x + Math.cos(ang) * dist;
  const sz = target.body.z + Math.sin(ang) * dist;
  const bx = Math.floor(sx);
  const bz = Math.floor(sz);
  let sy = Math.max(2, target.body.y + 1);
  if (realm.ready(bx, bz)) {
    const top = realm.topY(bx, bz);
    const spot = standSpot(realm, bx, Math.max(2, top + 1), bz);
    sy = Math.max(2, spot[1] + 0.2);
  }
  return [sx, sy, sz];
}

function pickScrollKey(def: WorldEventDef, rnd: () => number): string | null {
  const valid: string[] = [];
  for (let i = 0; i < def.scrollPool.length; i++) {
    const k = def.scrollPool[i];
    if (ITEMS.has(k)) valid.push(k);
  }
  if (valid.length === 0) return null;
  return valid[Math.floor(rnd() * valid.length)];
}

/** Start a dynamic world event in `dim`, announcing banner/sound/FX and raising realm pressure. */
export function startWorldEvent(
  sim: Sim,
  id: WorldEventId,
  dim = 0,
  durationSec?: number,
): WorldEventState {
  const def = worldEventOf(id) ?? WORLD_EVENTS[0];
  const realm = sim.realms[dim];
  const act = realm ? activePlayersOf(realm) : [];
  const online = realm ? onlinePlayersOf(realm) : [];
  const anchor = act[0] ?? online[0];

  let anchorX = sim.shared.worldSpawn[0] + 0.5;
  let anchorZ = sim.shared.worldSpawn[1] + 0.5;
  let anchorY = 68;
  if (anchor) {
    anchorX = anchor.body.x;
    anchorY = anchor.body.y;
    anchorZ = anchor.body.z;
  } else if (realm && realm.ready(Math.floor(anchorX), Math.floor(anchorZ))) {
    anchorY = Math.max(2, realm.topY(Math.floor(anchorX), Math.floor(anchorZ)) + 1);
  }

  if (realm) realm.mobs.pressure = 1;

  sim.sink.emit({ dim }, ['n', tx(def.bannerStartKey), tx(def.bannerSubKey), def.bannerColor]);
  sim.sink.emit({ dim }, ['s', def.startSound, 1, 1]);
  sim.sink.emit({ dim }, ['wev', def.id, 0.01, anchorX, anchorY, anchorZ, def.colorHex]);

  return {
    id: def.id,
    active: true,
    dim,
    elapsed: 0,
    duration: Math.max(10, durationSec ?? def.durationSec),
    kills: 0,
    goal: def.killGoal,
    wave: 0,
    spawnCd: INITIAL_SPAWN_CD,
    syncT: SYNC_INTERVAL_SEC,
    ambientT: AMBIENT_INTERVAL_SEC,
    leaderSpawned: false,
    leaderId: 0,
    mobIds: [],
    anchorX,
    anchorY,
    anchorZ,
    colorHex: def.colorHex,
    bleeds: [],
  };
}

/** Stop an active dynamic world event, clearing tracked non-boss mobs, resetting pressure, and paying completion rewards. */
export function stopWorldEvent(
  sim: Sim,
  st: WorldEventState | null,
  completed = false,
  silent = false,
): null {
  if (!st) return null;
  st.active = false;

  const realm = sim.realms[st.dim];
  const def = worldEventOf(st.id);

  if (realm) {
    for (let i = 0; i < st.mobIds.length; i++) {
      const m = realm.mobs.byId(st.mobIds[i]);
      if (m && m.active && m.event && !m.boss) realm.mobs.remove(m, 0);
    }
    if (st.leaderId !== 0) {
      const leader = realm.mobs.byId(st.leaderId);
      if (leader && leader.active && leader.event && !leader.boss) realm.mobs.remove(leader, 0);
    }
    if (sim.events.active === null) realm.mobs.pressure = 0;
  }

  st.mobIds.length = 0;
  st.bleeds.length = 0;

  sim.sink.emit({ dim: st.dim }, ['wev', '', 0, st.anchorX, st.anchorY, st.anchorZ, 0]);

  if (completed && def) {
    const diff = sim.difficulty();
    const coins = 50 + diff * 25;
    const xp = 80 + diff * 35;
    const recipients = realm ? onlinePlayersOf(realm) : [];
    for (let i = 0; i < recipients.length; i++) {
      const p = recipients[i];
      p.inv.coins += coins;
      p.inv.touch();
      p.invDirty = true;
      gainXp(sim, p, xp);

      const scrollKey = pickScrollKey(def, sim.rnd);
      if (scrollKey) {
        const left = p.inv.add({ k: scrollKey, n: 1 });
        if (left > 0 && realm) {
          realm.drops.spawn(
            p.body.x,
            p.body.y + 0.8,
            p.body.z,
            { k: scrollKey, n: left },
            0,
            2.2,
            0,
            0.25,
            p.id,
          );
        }
      }
      sim.sink.emit({ p: p.slot }, ['t', tx('toast:wev_complete', { coins }), def.bannerColor]);
    }
    sim.sink.emit({ dim: st.dim }, ['s', 'levelup', 1, 1]);
    sim.sink.emit({ dim: st.dim }, ['n', tx(def.bannerEndKey), tx(def.bannerEndSubKey), def.bannerColor]);
  } else if (!silent && def) {
    sim.sink.emit({ dim: st.dim }, ['n', tx(def.bannerEndKey), tx(def.bannerEndSubKey), '#c8d0e8']);
  }

  return null;
}

function tickBleeds(sim: Sim, st: WorldEventState, dt: number): void {
  for (let i = st.bleeds.length - 1; i >= 0; i--) {
    const bleed = st.bleeds[i];
    const realm = sim.realms[bleed.dim];
    const m = realm ? realm.mobs.byId(bleed.mobId) : null;
    if (!realm || !m || !m.active) {
      st.bleeds.splice(i, 1);
      continue;
    }

    bleed.rem -= dt;
    bleed.acc += dt;
    while (bleed.acc >= BLEED_TICK_SEC && m.active) {
      bleed.acc -= BLEED_TICK_SEC;
      const dmg = Math.max(1, Math.round(bleed.dps * BLEED_TICK_SEC));
      const by = bleed.byId ? sim.players.get(bleed.byId) ?? null : null;

      realm.burst(BURST.puff, m.x, m.y + m.h * 0.55, m.z, 6, 0xd82848);
      if (m.hp > dmg) {
        m.hp -= dmg;
        m.hurt = Math.max(m.hurt, 0.16);
        if (by) {
          m.hitBy.set(by.id, (m.hitBy.get(by.id) ?? 0) + dmg);
          m.hitAt.set(by.id, sim.tick);
          if (m.boss) {
            m.boss.parts.add(by.id);
            m.boss.hitAt.set(by.id, sim.tick);
          }
        }
        realm.floater(m.x, m.y + m.h + 0.25, m.z, String(dmg), '#ff4268', false);
      } else {
        tickingBleed = true;
        try {
          const lethal = Math.max(dmg * 2, m.hp * 2 + m.def.def + 4);
          realm.mobs.hurt(m, lethal, 0, 0, 0, false, by, null, 'edge');
        } finally {
          tickingBleed = false;
        }
        if (!st.active) return;
      }
    }

    if (!m.active || bleed.rem <= 0) {
      st.bleeds.splice(i, 1);
    }
  }
}

function spawnEventPack(sim: Sim, realm: Realm, st: WorldEventState, def: WorldEventDef, players: SimPlayer[]): void {
  const room = def.maxActiveMobs - st.mobIds.length;
  if (room <= 0 || players.length === 0 || def.packMobs.length === 0) return;

  const diff = sim.difficulty();
  const target = players[Math.floor(sim.rnd() * players.length)];
  const count = Math.min(room, 2 + Math.floor(sim.rnd() * 2));

  for (let i = 0; i < count; i++) {
    const mobKey = def.packMobs[Math.floor(sim.rnd() * def.packMobs.length)];
    const [sx, sy, sz] = spawnCoordsAround(sim, realm, target, 16, 26);
    const m = realm.mobs.spawn(mobKey, sx, sy, sz);
    if (!m) continue;

    if (m.def.ai === 'flyer') m.y += 2.2;
    m.event = true;
    m.maxHp = Math.max(10, Math.round(m.maxHp * def.packHpMult * (1 + diff * 0.35)));
    m.hp = m.maxHp;
    m.dmgMul *= def.packDmgMult * (1 + diff * 0.25);
    m.tp = target;
    m.tpT = 18;

    st.mobIds.push(m.id);
    realm.burst(BURST.summoned, m.x, m.y + 0.6, m.z, def.colorHex);
  }
  st.wave++;
}

function spawnEventLeader(sim: Sim, realm: Realm, st: WorldEventState, def: WorldEventDef, players: SimPlayer[]): void {
  if (st.leaderSpawned || players.length === 0) return;

  const diff = sim.difficulty();
  const target = players[Math.floor(sim.rnd() * players.length)];
  const [lx, ly, lz] = spawnCoordsAround(sim, realm, target, 16, 24);
  const leader = realm.mobs.spawn(def.leaderMob, lx, ly, lz);
  if (!leader) return;

  if (leader.def.ai === 'flyer') leader.y += 2.2;
  leader.event = true;
  leader.scale = Math.max(leader.scale, 1.35);
  leader.maxHp = Math.max(25, Math.round(leader.maxHp * def.leaderHpMult * (1 + diff * 0.4)));
  leader.hp = leader.maxHp;
  leader.dmgMul *= def.leaderDmgMult * (1 + diff * 0.25);
  leader.tp = target;
  leader.tpT = 24;

  st.leaderSpawned = true;
  st.leaderId = leader.id;
  st.mobIds.push(leader.id);

  sim.sink.emit({ dim: st.dim }, ['t', tx('toast:wev_leader'), def.bannerColor]);
  sim.sink.emit({ dim: st.dim }, ['s', 'horn', 1, 0.88]);
  realm.burst(BURST.slamRing, leader.x, leader.y + 0.2, leader.z, 6, 0);
  realm.burst(BURST.puff, leader.x, leader.y + leader.h * 0.6, leader.z, 28, def.colorHex);
}

/** Advance an active dynamic world event: duration, FX sync, bleeds, ambient player buffs, packs, and leader. */
export function tickWorldEvent(sim: Sim, st: WorldEventState | null, dt: number): WorldEventState | null {
  if (!st || !st.active) return null;
  const realm = sim.realms[st.dim];
  const def = worldEventOf(st.id);
  if (!realm || !def) return stopWorldEvent(sim, st, false, true);

  const online = onlinePlayersOf(realm);
  if (online.length === 0) return stopWorldEvent(sim, st, false, true);

  const step = Math.max(0, dt);
  st.elapsed += step;
  if (st.elapsed >= st.duration) return stopWorldEvent(sim, st, false);

  // Prune dead or despawned mob ids so active pack count stays accurate.
  for (let i = st.mobIds.length - 1; i >= 0; i--) {
    const m = realm.mobs.byId(st.mobIds[i]);
    if (!m || !m.active) st.mobIds.splice(i, 1);
  }

  const act = activePlayersOf(realm);
  const follow = act[0] ?? online[0];
  if (follow) {
    const k = Math.min(1, step * 3.5);
    st.anchorX += (follow.body.x - st.anchorX) * k;
    st.anchorY += (follow.body.y - st.anchorY) * k;
    st.anchorZ += (follow.body.z - st.anchorZ) * k;
  }

  st.syncT -= step;
  if (st.syncT <= 0) {
    st.syncT += SYNC_INTERVAL_SEC;
    const progress = Math.max(0.01, Math.min(1, st.elapsed / Math.max(1, st.duration)));
    sim.sink.emit({ dim: st.dim }, ['wev', st.id, progress, st.anchorX, st.anchorY, st.anchorZ, st.colorHex]);
  }

  if (st.bleeds.length > 0) {
    tickBleeds(sim, st, step);
    if (!st.active) return null;
  }

  st.ambientT -= step;
  if (st.ambientT <= 0) {
    st.ambientT += AMBIENT_INTERVAL_SEC;
    const buffs = def.buffs;
    for (let i = 0; i < act.length; i++) {
      const p = act[i];
      if (st.id === 'solar_flare' && buffs.aerialEnergyRate > 0) {
        const maxFuel = (p.stats.wing?.time ?? 2.5) + 1.5;
        p.wingFuel = Math.min(maxFuel, p.wingFuel + buffs.aerialEnergyRate * AMBIENT_INTERVAL_SEC);
        if (sim.rnd() < 0.35) {
          realm.burst(
            BURST.puff,
            p.body.x + (sim.rnd() - 0.5) * 2.4,
            p.body.y + 0.8 + sim.rnd() * 1.4,
            p.body.z + (sim.rnd() - 0.5) * 2.4,
            5,
            def.colorHex,
          );
        }
      }
      if (st.id === 'astral_convergence' && buffs.ambientResPerSec > 0) {
        const prev = p.resCharge;
        const res = gainResonance(prev, buffs.ambientResPerSec * AMBIENT_INTERVAL_SEC);
        if (res.next !== prev) {
          p.resCharge = res.next;
          sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
        }
      }
    }
  }

  st.spawnCd -= step;
  if (st.spawnCd <= 0) {
    st.spawnCd = def.spawnIntervalSec;
    if (act.length > 0 && st.mobIds.length < def.maxActiveMobs) {
      spawnEventPack(sim, realm, st, def, act);
    }
    if (!st.leaderSpawned && act.length > 0 && (st.kills >= Math.floor(st.goal * 0.45) || st.wave >= 2)) {
      spawnEventLeader(sim, realm, st, def, act);
    }
  }

  return st.active ? st : null;
}

/** Deterministic periodic roll to naturally trigger a dynamic Overworld world event. */
export function maybeAutoWorldEvent(sim: Sim, st: WorldEventState | null): WorldEventState | null {
  if (st && st.active) return st;
  if (sim.events.active) return null;
  if (sim.shared.night?.held?.length) return null;
  const realm = sim.realms[0];
  if (!realm || realm.mobs.boss()) return null;
  if (onlinePlayersOf(realm).length === 0) return null;

  const pool: WorldEventId[] = [];
  if (sim.isNight() && sim.flags.has('boss:1')) pool.push('blood_eclipse');
  if (!sim.isNight() && sim.flags.has('boss:2')) pool.push('solar_flare');
  if (sim.flags.has('boss:3')) pool.push('astral_convergence');
  if (pool.length === 0) return null;

  if (sim.rnd() < AUTO_ROLL_CHANCE) {
    const pick = pool[Math.floor(sim.rnd() * pool.length)];
    return startWorldEvent(sim, pick, 0);
  }
  return null;
}

/** Handle a mob kill during an active dynamic world event: progress kills, spawn bonus drops, and check completion. */
export function onWorldEventKill(sim: Sim, m: Mob, dim: number): void {
  const wSim = sim as WorldEventSim;
  const st = wSim.worldEvent;
  if (!st || !st.active || st.dim !== dim) return;

  const isLeader = st.leaderId !== 0 && m.id === st.leaderId;
  const idx = st.mobIds.indexOf(m.id);
  if (idx < 0 && !isLeader && !m.event) return;

  if (idx >= 0) st.mobIds.splice(idx, 1);
  st.kills++;

  const def = worldEventOf(st.id);
  const realm = sim.realms[dim];
  if (def && realm) {
    let bestLuck = 0;
    for (const pid of m.hitBy.keys()) {
      const p = sim.players.get(pid);
      if (p) bestLuck = Math.max(bestLuck, p.stats.d.luck ?? 0);
    }
    const luck = 1 + Math.max(0, bestLuck);
    const drops = rollWorldEventDrops(def, isLeader, sim.rnd, luck);
    const dy = m.y + m.h * 0.5;
    for (let i = 0; i < drops.length; i++) {
      const it = drops[i];
      realm.drops.spawn(
        m.x,
        dy,
        m.z,
        it,
        (sim.rnd() - 0.5) * 1.6,
        2.6 + sim.rnd() * 1.1,
        (sim.rnd() - 0.5) * 1.6,
        0.3,
      );
    }
    realm.burst(BURST.puff, m.x, dy, m.z, isLeader ? 32 : 14, def.colorHex);

    const leaderAlive =
      st.leaderSpawned &&
      st.leaderId !== 0 &&
      st.leaderId !== m.id &&
      !!realm.mobs.byId(st.leaderId);
    if (st.kills >= st.goal && !leaderAlive) {
      wSim.worldEvent = stopWorldEvent(sim, st, true);
    }
  }
}

/** Return combat buffs for the currently active dynamic world event in `dim`, or null. */
export function activeWorldEventBuffs(sim: Sim, dim: number): WorldEventCombatBuffs | null {
  const st = (sim as WorldEventSim).worldEvent;
  if (!st || !st.active || st.dim !== dim) return null;
  return worldEventOf(st.id)?.buffs ?? null;
}

/** Apply active dynamic world event on-hit combat effects (crimson bleed, solar burn/wing refill, astral resonance). */
export function applyWorldEventHit(
  sim: Sim,
  p: SimPlayer,
  m: Mob,
  dmg: number,
  crit: boolean,
  isEmberOrAerial: boolean,
): void {
  if (tickingBleed || !m.active || !m.def.hostile) return;
  const st = (sim as WorldEventSim).worldEvent;
  if (!st || !st.active || st.dim !== p.dim) return;

  const def = worldEventOf(st.id);
  const realm = sim.realms[p.dim];
  if (!def || !realm) return;

  const buffs = def.buffs;
  if (st.id === 'blood_eclipse') {
    const dps = Math.max(2, dmg * buffs.bleedIntensity * (crit ? 1.4 : 1));
    let existing: WorldEventBleed | null = null;
    for (let i = 0; i < st.bleeds.length; i++) {
      const b = st.bleeds[i];
      if (b.mobId === m.id && b.dim === p.dim) {
        existing = b;
        break;
      }
    }
    if (existing) {
      existing.dps = Math.max(existing.dps, dps);
      existing.rem = 3.0;
      existing.byId = p.id;
    } else {
      st.bleeds.push({ mobId: m.id, dim: p.dim, byId: p.id, dps, rem: 3.0, acc: 0 });
    }
    realm.burst(BURST.puff, m.x, m.y + m.h * 0.55, m.z, crit ? 12 : 7, def.colorHex);
  } else if (st.id === 'solar_flare') {
    if (isEmberOrAerial || crit) {
      applyState(realm, m, MS_BURN, 3.5, { by: p });
      const maxFuel = (p.stats.wing?.time ?? 2.5) + 1.5;
      p.wingFuel = Math.min(maxFuel, p.wingFuel + 0.35);
    }
  } else if (st.id === 'astral_convergence') {
    const prev = p.resCharge;
    const res = gainResonance(prev, 4 * buffs.resonanceGainMult);
    if (res.next !== prev) {
      p.resCharge = res.next;
      sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
    }
  }
}
