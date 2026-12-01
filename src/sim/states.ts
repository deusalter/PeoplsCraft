// States of a body on players and creatures (docs/rpg/DESIGN.md 2.3, 2.6, 2.7): applying, ticking and ending them,
// and what each sends. Part 1 writes the machinery and the five creature states loosened, burning, downed, pinned and
// gripped, with the player's burning and loosened of the harm path (2.2.3); part 2 writes spore, overdrive, the draw,
// carrying raw remains, burned kills and turned.
import { B, T_LIQUID } from '../data/blocks';
import { MULT, SET, creatureHarm } from '../data/harm';
import { item } from '../data/items';
import type { Drop } from '../data/blocks';
import { MS_BURN, MS_DOWN, MS_GRIP, MS_LOOSE, MS_PIN, MS_TURNED, msIndex } from '../data/states';
import { STEP } from './clock';
import type { Mob } from './mobs';
import { laterCmd } from './later';
import { oldLoose } from './old';
import { active, onDeath, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

/** Creature states reach the connections within this of the creature (`MOB_R_OUT`). */
export const MS_R = 88;
/** Seconds of each player state a hit leaves (2.2.3). */
export const BURN_S = 3, LOOSE_S = 3;
/** Creature loosening, base seconds (2.3; `c2` adds to it in part 3). */
export const MOB_LOOSE_S = 2;
/** Life a burning player loses each second, armour not counting. */
const PLAYER_BURN = 2;

const great = (m: Mob): boolean => !!m.def.boss || !!m.def.elder;

/** Whether creature `m` can take state `bit` at all (the columns On the eight and On older animals of 2.3). */
export function canTake(m: Mob, bit: number): boolean {
  const ch = creatureHarm(m.def.key), d = m.def;
  if (d.ai === 'npc' || d.ai === 'minion' || d.ai === 'passive' || d.ai === 'fish') return false;
  switch (bit) {
    case MS_LOOSE: return !ch.fixed && (SET.has(ch.matter) || !!ch.plate);
    case MS_BURN: return MULT.fire[ch.matter] > 0;
    case MS_DOWN: return d.ai === 'flyer' || (!!d.boss && d.key === 'b_regent') || (!!d.elder && !!d.elder.air) || d.key === 'elder_bat';
    case MS_PIN: return !great(m);
    case MS_GRIP: return !d.boss;
    case MS_TURNED: return !great(m) && !ch.air && !m.event && d.hostile;
  }
  return false;
}

export interface ApplyOpts {
  /** The player whose blow or working it was. */
  by?: SimPlayer | null;
  /** Burning on one of the eight or an older animal: life each second before the fire multiplier (2.3). */
  flat?: number;
  /** The eight and older animals take the whole time, not half (`c6b`). */
  whole?: boolean;
}

/** Put state `bit` on creature `m` for `secs` seconds (the longer of what it has and this). False when it cannot take it. */
export function apply(realm: Realm, m: Mob, bit: number, secs: number, o: ApplyOpts = {}): boolean {
  if (!m.active || !canTake(m, bit) || secs <= 0) return false;
  if (bit === MS_LOOSE && o.by) secs *= oldLoose(o.by);
  if (great(m) && (bit === MS_LOOSE || bit === MS_DOWN || bit === MS_GRIP) && !o.whole) secs *= 0.5;
  const i = msIndex(bit);
  m.stT[i] = Math.max(m.stT[i], secs);
  if (bit === MS_BURN) {
    const mul = MULT.fire[creatureHarm(m.def.key).matter];
    const rate = great(m) ? (o.flat ?? 5) * mul : m.maxHp * 0.03 * mul;
    m.burnRate = Math.max(rate, m.st & MS_BURN ? m.burnRate : 0);
    if (o.by) m.burnBy = o.by.id;
  }
  setMask(realm, m, m.st | bit);
  return true;
}
/** Take state `bit` off creature `m`. */
export function end(realm: Realm, m: Mob, bit: number): void {
  if (!(m.st & bit)) return;
  m.stT[msIndex(bit)] = 0;
  if (bit === MS_BURN) { m.burnRate = 0; m.burnAcc = 0; }
  setMask(realm, m, m.st & ~bit);
}
function setMask(realm: Realm, m: Mob, mask: number): void {
  if (mask === m.st) return;
  if (!m.st && mask) realm.mobs.stateList.push(m);
  m.st = mask;
  realm.sim.sink.emit({ dim: realm.dim, x: m.x, y: m.y, z: m.z, r: MS_R }, ['ms', m.id, mask]);
}

/** One step of the creatures with a state: timers, burning, and water putting fire out. */
export function tickMobStates(realm: Realm, dt: number): void {
  const l = realm.mobs.stateList;
  for (let i = l.length - 1; i >= 0; i--) {
    const m = l[i];
    if (!m.active || !m.st) { l.splice(i, 1); continue; }
    for (let b = 0; b < 6; b++) {
      const bit = 1 << b;
      if (!(m.st & bit) || bit === MS_TURNED) continue;
      if ((m.stT[b] -= dt) <= 0) end(realm, m, bit);
    }
    if (m.st & MS_BURN) {
      if (T_LIQUID[realm.getBlock(Math.floor(m.x), Math.floor(m.y + m.h * 0.4), Math.floor(m.z))] === 1) { end(realm, m, MS_BURN); continue; }
      m.burnAcc += dt;
      if (m.burnAcc >= 1) {
        m.burnAcc -= 1;
        const by = m.burnBy ? realm.sim.players.get(m.burnBy) ?? null : null;
        realm.mobs.burnTick(m, m.burnRate, by);
      }
    }
    if (!m.active) l.splice(i, 1);
  }
}

/** Once a second (offset 5): creatures standing in lava or a great fire catch fire. Part 2 adds the player sweep. */
export function sweep(sim: Sim): void {
  for (const realm of sim.realms) {
    if (!realm.players.length) continue;
    for (let i = 0, l = realm.mobs.list; i < realm.mobs.hi; i++) {
      const m = l[i];
      if (!m.active || m.def.ai === 'npc' || m.def.ai === 'minion') continue;
      const id = realm.getBlock(Math.floor(m.x), Math.floor(m.y + 0.2), Math.floor(m.z));
      if (T_LIQUID[id] === 2 || id === B.great_fire) apply(realm, m, MS_BURN, BURN_S, { flat: 5 });
    }
  }
}

/** The drop rows a burned kill still rolls (2.3, A burned kill): every row but those tagged `remains`, unless also
 *  tagged `elder`. Written whole by part 1 as machinery. */
export function burnedRows(rows: readonly Drop[]): Drop[] {
  return rows.filter((r) => { const t = item(r[0]).tags ?? []; return !t.includes('remains') || t.includes('elder'); });
}
/** Whether creature `m`, now dying, is a burned kill. Part 2 fills it. */
export function burnedKill(_m: Mob): boolean { return false; }

/** The player a feeder choosing a target takes first (2.3: the drawing state within 24, a carrier of raw remains within
 *  `carryReach(p.stats)` of `src/sim/skills.ts`, 6 or 12 with `m3a`), or null for its own rule. Part 2 fills it. */
export function drawFirst(_realm: Realm, _m: Mob): SimPlayer | null { return null; }
/** What a player adds to the count of players a spawn attempt near them makes (2.3: drawing 1, carrying
 *  `carryNear(p.stats)` of `src/sim/skills.ts`, 0.25 or 0.5 with `m3a`). */
export function nearAdd(_p: SimPlayer): number { return 0; }
/** The multiplier of the hostile cap near a player (2.3: 1.5 while drawing). */
export function capMul(_p: SimPlayer): number { return 1; }

// ---- players ----

/** Put burning or loosened on player `p` (2.2.3). Spore, overdrive and the draw are part 2's. */
export function applyPlayer(sim: Sim, p: SimPlayer, key: 'burn' | 'loose', secs: number): void {
  const st = p.stats;
  if (key === 'burn') { if (st.burnT <= 0) st.burnAcc = 0; st.burnT = Math.max(st.burnT, secs); }
  else st.looseT = Math.max(st.looseT, secs);
  p.statsDirty = true;
}
/** One step of an active player's states: burning takes life each second and ends in water; loosened runs out. */
export function tickPlayerStates(sim: Sim, p: SimPlayer, dt: number): void {
  const st = p.stats;
  if (st.looseT > 0 && (st.looseT -= dt) <= 0) { st.looseT = 0; p.statsDirty = true; }
  if (st.burnT > 0) {
    if (p.body.inWater || st.dead) { st.burnT = 0; p.statsDirty = true; return; }
    st.burnAcc += dt;
    if (st.burnAcc >= 1 && !p.modes.god && !p.modes.creative && active(p)) {
      st.burnAcc -= 1;
      st.hurtT = 0;
      const took = st.damage(PLAYER_BURN, sim.rnd, true);
      if (took > 0) {
        const b = p.body;
        p.hurtTick = sim.tick;
        sim.sink.send(p.slot, { t: 'hurt', dmg: took, fx: b.x, fz: b.z, knock: 0, cause: 'burning', k: 2 });
        if (st.dead) onDeath(sim, p, 'burning');
      }
    }
    if ((st.burnT -= dt) <= 0) { st.burnT = 0; p.statsDirty = true; }
  }
}
/** A blow of creature `from` harmed player `p` (`hurtPlayer`): spore, at the creature's `spore` chance. Part 2 fills it. */
export function sporeHit(_sim: Sim, _p: SimPlayer, _from: Mob): void {}
/** Natural healing stops (spore of 3 stacks or more); `PlayerStats.tick` is told by `tickPlayer`. Part 2 fills it. */
export function healStops(_p: SimPlayer): boolean { return false; }
/** Player `p` drank or applied item `key` (`consume`), with the arm it had before: a tonic under half arm overdrives it,
 *  a Greater Salve clears spore. Part 2 fills it. */
export function drank(_sim: Sim, _p: SimPlayer, _key: string, _arm: number): void {}
/** `item` with a lit torch while sneaking (2.3): spore burnt out for 6 life and the torch. True when it was. Part 2 fills it. */
export function torchWound(_sim: Sim, _p: SimPlayer, _slot: number): boolean { return false; }
/** The multiplier of the arm a working costs (2.3: 20% more for each step of overdrive). Part 2 fills it. */
export function armMul(_p: SimPlayer): number { return 1; }
/** Player `p` slept the night through (the clock passed first light while they slept, or the night was jumped with them
 *  asleep): overdrive ends. Part 2 fills it; it is called beside `dawnPoints` (`src/sim/skills.ts`). */
export function sleptStates(_sim: Sim, _p: SimPlayer): void {}
/** The armour share a loosened player keeps (2.2.3: half for every kind until it ends). */
export const looseDef = (p: SimPlayer): number => (p.stats.looseT > 0 ? 0.5 : 1);

/** The player's states as `stats.ps` sends them: [key, value, end tick] (2.7). An end of 0 is none. */
export function psOf(sim: Sim, p: SimPlayer): [string, number, number][] {
  const st = p.stats, t = sim.tick, l: [string, number, number][] = [];
  const at = (s: number): number => t + Math.round(s / STEP);
  if (st.draw) l.push(['draw', 1, 0]);
  if (st.spore > 0) l.push(['spore', st.spore, at(st.sporeT)]);
  if (st.od > 0) l.push(['overdrive', st.od, 0]);
  if (st.burnT > 0) l.push(['burn', 1, at(st.burnT)]);
  if (st.looseT > 0) l.push(['loose', 1, at(st.looseT)]);
  return l;
}

/** The cheat `harmtest` (2.12, scenario `harm`): the scene of the spore half, such as a spore chance of 1. Its reply. */
export function harmTest(_sim: Sim, _p: SimPlayer, _a: readonly string[]): string { return laterCmd(); }
