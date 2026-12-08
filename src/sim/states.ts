// States of a body on players and creatures (docs/rpg/DESIGN.md 2.3, 2.6, 2.7): applying, ticking and ending them,
// and what each sends. Part 1 writes the machinery and the five creature states loosened, burning, downed, pinned and
// gripped, with the player's burning and loosened of the harm path (2.2.3); part 2 writes spore, overdrive, the draw,
// carrying raw remains, burned kills and turned.
import { B, T_LIQUID } from '../data/blocks';
import { GREAT_REMAINS, MULT, SET, creatureHarm } from '../data/harm';
import { tx } from '../core/text';
import { carryNear, carryReach } from './skills';
import { item } from '../data/items';
import type { Drop } from '../data/blocks';
import { MS_BURN, MS_DOWN, MS_GRIP, MS_LOOSE, MS_PIN, MS_TURNED, msIndex, odMul } from '../data/states';
import { STEP, dayAmount } from './clock';
import type { Mob } from './mobs';
import { laterCmd } from './later';
import { oldLoose } from './old';
import { active, onDeath, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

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
    // a host rank of 0 is people (the sand-country fighters), whom no ward turns (2.4)
    case MS_TURNED: return !great(m) && !ch.air && !m.event && d.hostile && ch.host > 0;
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
  /** The loosening multiplier of the throw that did it (`Proj.loose`); without it, what `by` holds now. */
  loose?: number;
}

/** Put state `bit` on creature `m` for `secs` seconds (the longer of what it has and this). False when it cannot take it. */
export function apply(realm: Realm, m: Mob, bit: number, secs: number, o: ApplyOpts = {}): boolean {
  if (!m.active || !canTake(m, bit) || secs <= 0) return false;
  if (bit === MS_LOOSE && o.by) secs *= o.loose ?? oldLoose(o.by);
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
  if (bit === MS_BURN) { m.burnRate = 0; m.burnAcc = 0; m.burnRest = 0; }
  setMask(realm, m, m.st & ~bit);
}
function setMask(realm: Realm, m: Mob, mask: number): void {
  if (mask === m.st) return;
  if (!m.st && mask) realm.mobs.stateList.push(m);
  m.st = mask;
  // the host's interest sends it to every connection that has the creature in view, which for one of the eight or an older
  // animal reaches out to BOSS_R (2.7)
  realm.sim.sink.emit({ dim: realm.dim }, ['ms', m.id, mask]);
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
        const n = m.burnRate + m.burnRest, whole = Math.floor(n);
        m.burnRest = n - whole;
        if (whole > 0) realm.mobs.burnTick(m, whole, by);
      }
    }
    if (!m.active) l.splice(i, 1);
  }
}

/** Once a second (offset 5): creatures standing in lava or a great fire catch fire; each player's draw, carrying and spore. */
export function sweep(sim: Sim): void {
  for (const p of sim.players.values()) playerSecond(sim, p);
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
/** Whether creature `m`, now dying, is a burned kill: it dies burning, or its last blow was fire (2.3). */
export function burnedKill(m: Mob): boolean { return (m.st & MS_BURN) !== 0 || m.lastKind === 'fire'; }

/** How far a drawing player draws every feeder choosing a target (2.3). */
export const DRAW_R = 24;
const feeder = (m: Mob): boolean => m.def.hostile && !m.def.boss && !m.def.elder && !m.camp && m.def.ai !== 'npc' && m.def.ai !== 'minion';
/** The player a feeder choosing a target takes first (2.3: the drawing state within 24, a carrier of raw remains within
 *  `carryReach(p.stats)` of `src/sim/skills.ts`, 6 or 12 with `m3a`), or null for its own rule. */
export function drawFirst(realm: Realm, m: Mob): SimPlayer | null {
  if (!feeder(m)) return null;
  let best: SimPlayer | null = null, bd = Infinity, carrier: SimPlayer | null = null, cd = Infinity;
  for (const q of realm.players) {
    if (!(q.stats.draw || q.stats.carry) || !realm.mobs.isTarget(q)) continue;
    const d = Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z);
    if (q.stats.draw && d <= DRAW_R && d < bd) { bd = d; best = q; }
    else if (q.stats.carry && d <= carryReach(q.stats) && d < cd) { cd = d; carrier = q; }
  }
  return best ?? carrier;
}
/** What a player adds to the count of players a spawn attempt near them makes (2.3: drawing 1, carrying
 *  `carryNear(p.stats)` of `src/sim/skills.ts`, 0.25 or 0.5 with `m3a`). */
export function nearAdd(p: SimPlayer): number { return (p.stats.draw ? 1 : 0) + (p.stats.carry ? carryNear(p.stats) : 0); }
/** The multiplier of the hostile cap near a player (2.3: 1.5 while drawing). */
export function capMul(p: SimPlayer): number { return p.stats.draw ? 1.5 : 1; }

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
/** Spore (2.3): most stacks, seconds between its bites, between a growth in darkness and a loss in daylight. */
export const SPORE_MAX = 5, SPORE_BITE = 5, SPORE_GROW = 90, SPORE_LOSE = 6;
/** Overdrive's most steps. */
export const OD_MAX = 3;
/** What the torch held to a wound costs in life (2.3). */
export const TORCH_COST = 6;
/** The spore chance the cheat `harmtest spore <chance>` sets for every carrier, for the scenario `harm` and tests; -1 is none. */
const sporeOverride = new WeakMap<Sim, number>();

/** A blow or a shot of the creature of kind `key` harmed player `p`: spore, at the creature's `spore` chance. */
export function sporeHit(sim: Sim, p: SimPlayer, key: string): void {
  const base = creatureHarm(key).spore ?? 0;
  if (!base) return;
  const o = sporeOverride.get(sim), chance = o !== undefined && o >= 0 ? o : base;
  if (sim.rnd() >= chance) return;
  addSpore(sim, p, 1);
}
/** Put `n` stacks of spore on player `p`. */
export function addSpore(sim: Sim, p: SimPlayer, n: number): void {
  const st = p.stats, was = st.spore;
  st.spore = Math.min(SPORE_MAX, st.spore + n);
  if (st.spore === was) return;
  if (!was) { st.sporeAcc = 0; st.sporeMode = sporeMode(sim, p); st.sporeT = st.sporeMode < 0 ? SPORE_LOSE : SPORE_GROW; sim.sink.emit({ p: p.slot }, ['t', tx('toast:spore_first'), '#c8b46a']); }
  p.statsDirty = true; sim.rpgRev++;
}
function clearSpore(sim: Sim, p: SimPlayer): void {
  const st = p.stats;
  if (!st.spore) return;
  st.spore = 0; st.sporeT = 0; st.sporeAcc = 0; st.sporeMode = 0;
  p.statsDirty = true; sim.rpgRev++;
}
/** Natural healing stops (spore of 3 stacks or more); `PlayerStats.tick` is told by `tickPlayer`. */
export function healStops(p: SimPlayer): boolean { return p.stats.spore >= 3; }
const TONICS = new Set(['tonic', 'greater_tonic']);
/** Player `p` drank or applied item `key` (`consume`), with the arm it had before: a tonic under half arm overdrives it,
 *  a Greater Salve clears spore. */
export function drank(sim: Sim, p: SimPlayer, key: string, arm: number): void {
  if (TONICS.has(key) && arm < p.stats.maxMana * 0.5) overdrive(sim, p);
  if (key === 'greater_salve') clearSpore(sim, p);
}
/** One step of overdrive on player `p` (a tonic under half arm; every fifth throw of `c4`). */
export function overdrive(sim: Sim, p: SimPlayer): void {
  const st = p.stats;
  if (st.od >= OD_MAX) return;
  st.od++; p.statsDirty = true; sim.rpgRev++;
}
/** `item` with a lit torch while sneaking (2.3): spore burnt out for 6 life and the torch. True when it was. */
export function torchWound(sim: Sim, p: SimPlayer, slot: number): boolean {
  const st = p.stats, it = p.inv.slots[slot];
  if (!st.spore || !p.body.sneaking || !it || it.k !== 'torch' || st.dead) return false;
  st.hp = Math.max(1, st.hp - TORCH_COST);
  if (--it.n <= 0) p.inv.slots[slot] = null;
  p.inv.touch();
  clearSpore(sim, p);
  const b = p.body;
  sim.sink.send(p.slot, { t: 'hurt', dmg: TORCH_COST, fx: b.x, fz: b.z, knock: 0, cause: 'burning', k: 2 });
  return true;
}
/** The multiplier of the arm a working costs (2.3: 20% more for each step of overdrive). */
export function armMul(p: SimPlayer): number { return odMul(p.stats.od); }
/** Player `p` slept the night through (the clock passed first light while they slept, or the night was jumped with them
 *  asleep): overdrive ends. Called beside `dawnPoints` (`src/sim/skills.ts`). */
export function sleptStates(sim: Sim, p: SimPlayer): void {
  if (!p.stats.od) return;
  p.stats.od = 0; p.statsDirty = true; sim.rpgRev++;
}

/** Whether item `k` is one of the great remains the drawing state names. */
const GREAT = new Set(GREAT_REMAINS);
const RAW = (k: string): boolean => !GREAT.has(k) && (item(k).tags ?? []).includes('remains');
/** Of the items in `list`: 2 when great remains are among them, 1 when raw remains are. */
function remainsHeld(list: readonly ({ k: string } | null)[]): number {
  let n = 0;
  for (const it of list) if (it) n |= GREAT.has(it.k) ? 2 : RAW(it.k) ? 1 : 0;
  return n;
}
/** Whether spore wanes now (-1: daylight on the living ground at the head), grows (1: darkness, light under 7 with sky
 *  light counted only by day) or neither (0). */
function sporeMode(sim: Sim, p: SimPlayer): number {
  const realm = sim.realms[p.dim], b = p.body, x = Math.floor(b.x), y = Math.floor(b.y + b.eye), z = Math.floor(b.z);
  const day = dayAmount(sim.shared.clock, p.dim), sky = realm.light.sky(x, y, z), lit = Math.max(realm.light.block(x, y, z), day > 0.5 ? sky : 0);
  return p.dim === 0 && sky >= 12 && day > 0.5 ? -1 : lit < 7 ? 1 : 0;
}
/** Once a second: drawing and carrying from the pack (with the cursor and the craft grid), and spore's growth, loss and bite. */
function playerSecond(sim: Sim, p: SimPlayer): void {
  const st = p.stats;
  // the cursor and the craft grid are the player's too, so remains moved there out of the pack still draw and carry
  const inv = p.inv, held = remainsHeld(inv.slots) | remainsHeld(inv.craft) | (inv.cursor ? remainsHeld([inv.cursor]) : 0);
  const draw = held & 2 ? 1 : 0, carry = held & 1;
  if (draw !== st.draw) { if (draw && active(p)) sim.sink.emit({ p: p.slot }, ['t', tx('toast:draw_on'), '#e0a060']); st.draw = draw; p.statsDirty = true; }
  if (carry !== st.carry) { st.carry = carry; p.statsDirty = true; }
  if (!st.spore || st.dead || !active(p)) return;
  const b = p.body, mode = sporeMode(sim, p);
  if (mode !== st.sporeMode) { st.sporeMode = mode; st.sporeT = mode < 0 ? SPORE_LOSE : mode > 0 ? SPORE_GROW : 0; p.statsDirty = true; }
  else if (mode && --st.sporeT <= 0) {
    if (mode < 0) { st.spore--; if (!st.spore) { clearSpore(sim, p); return; } }
    else st.spore = Math.min(SPORE_MAX, st.spore + 1);
    st.sporeT = mode < 0 ? SPORE_LOSE : SPORE_GROW; p.statsDirty = true; sim.rpgRev++;
  }
  if (++st.sporeAcc >= SPORE_BITE) {
    st.sporeAcc = 0;
    const took = Math.min(st.spore, st.hp - 1);
    if (took > 0 && !p.modes.god && !p.modes.creative) {
      st.hp -= took; p.hurtTick = sim.tick;
      sim.sink.send(p.slot, { t: 'hurt', dmg: took, fx: b.x, fz: b.z, knock: 0, cause: 'spore', k: 0 });
    }
  }
}
/** The armour share a loosened player keeps (2.2.3: half for every kind until it ends). */
export const looseDef = (p: SimPlayer): number => (p.stats.looseT > 0 ? 0.5 : 1);

/** The player's states as `stats.ps` sends them: [key, value, end tick] (2.7). An end of 0 is none. */
export function psOf(sim: Sim, p: SimPlayer): [string, number, number][] {
  const st = p.stats, t = sim.tick, l: [string, number, number][] = [];
  const at = (s: number): number => t + Math.round(s / STEP);
  if (st.draw) l.push(['draw', 1, 0]);
  if (st.spore > 0) l.push(['spore', st.spore, st.sporeMode ? at(st.sporeT) : 0]);
  if (st.od > 0) l.push(['overdrive', st.od, 0]);
  if (st.burnT > 0) l.push(['burn', 1, at(st.burnT)]);
  if (st.looseT > 0) l.push(['loose', 1, at(st.looseT)]);
  if (st.carry) l.push(['carry', 1, 0]);
  return l;
}

/** The cheat `harmtest` (2.12, scenario `harm`): `spore <chance>` sets the spore chance of every carrier (-1 back to the
 *  table's); `spore+ <n>` puts stacks on the player; `od <n>` sets overdrive steps. Its reply. */
export function harmTest(sim: Sim, p: SimPlayer, a: readonly string[]): string {
  const v = Number(a[2]);
  switch (a[1]) {
    case 'spore': if (!Number.isFinite(v)) break; sporeOverride.set(sim, v); return `spore ${v}`;
    case 'spore+': if (!(v > 0)) break; addSpore(sim, p, v); return `spore ${p.stats.spore}`;
    case 'od': if (!(v >= 0)) break; p.stats.od = Math.min(OD_MAX, v); p.statsDirty = true; sim.rpgRev++; return `od ${p.stats.od}`;
  }
  return laterCmd();
}
