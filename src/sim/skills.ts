// Skill trees on the host and in the client's prediction (docs/rpg/DESIGN.md 1.2, 1.3, 1.6): ranks, points, the ops,
// and each node's effect where the shared files ask for it.
import { tx } from '../core/text';
import { B, BLOCKS } from '../data/blocks';
import { TOOL_TAKES, creatureHarm } from '../data/harm';
import { item, type StatKey } from '../data/items';
import { LETGO_MAX, LEVEL_POINTS, NODES, POINTS_MAX, ROW_NEED, SK_ZERO, nodeIndex, type TreeKey } from '../data/skills';
import { MS_DOWN, MS_GRIP, MS_LOOSE, MS_PIN } from '../data/states';
import { breakNatural } from './actions';
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import type { Inventory } from './inventory';
import type { Mob } from './mobs';
import { active, onDeath, type SimPlayer } from './player';
import type { Proj } from './projectiles';
import type { Realm } from './realm';
import type { Sim } from './sim';
import type { PlayerStats } from './stats';
import { apply as applyState, MOB_LOOSE_S, overdrive as overdriveStep } from './states';
import { heldWards } from './stones';
import { unsupplied } from './turn';

/** The rank a player holds in node `i` (0..39): the digit of `stats.sk`. */
export const rank = (st: PlayerStats, i: number): number => st.sk.charCodeAt(i) - 48 || 0;
const gone = (st: PlayerStats, i: number): number => st.sl.charCodeAt(i) - 48 || 0;
/** The rank held in the node named `id`. */
export const rankOf = (st: PlayerStats, id: string): number => rank(st, nodeIndex(id));
const I = Object.fromEntries(NODES.map((n, i) => [n.id, i])) as Record<string, number>;
const R = (st: PlayerStats, id: string): number => rank(st, I[id]);
const sum = (s: string): number => { let n = 0; for (let i = 0; i < s.length; i++) n += s.charCodeAt(i) - 48; return n; };
const put = (s: string, i: number, d: number): string => s.slice(0, i) + String(d) + s.slice(i + 1);
const bits = (n: number): number => { let c = 0; for (; n; n &= n - 1) c++; return c; };

/** Points of practice earned: a point a level from level 2 to 32, and one for each of the eight paid for (1.2). */
export function earned(st: PlayerStats): number { return Math.min(POINTS_MAX, Math.max(0, Math.min(st.level - 1, LEVEL_POINTS)) + bits(st.sb)); }
/** Points of practice free to spend. */
export function free(st: PlayerStats): number { return Math.max(0, earned(st) - sum(st.sk) - sum(st.sl)); }
/** Ranks let go and not yet back. */
export const lettingGo = (st: PlayerStats): number => sum(st.sl);
/** Active ranks in `tree` in rows above `row`: what opens that row. */
function above(sk: string, tree: TreeKey, row: number): number {
  let n = 0;
  for (let i = 0; i < NODES.length; i++) if (NODES[i].tree === tree && NODES[i].row < row) n += sk.charCodeAt(i) - 48;
  return n;
}
/** Active ranks in `tree`. */
export function treeRanks(st: PlayerStats, tree: TreeKey): number { return above(st.sk, tree, 5); }
const pairOf = (i: number): number => { const n = NODES[i]; return NODES.findIndex((q) => q.tree === n.tree && q.row === n.row && q.col !== n.col); };
/** Why a rank of node `i` cannot be taken now (a text id), or null. With `keeping`, a let-go rank taken back for nothing. */
export function canTake(st: PlayerStats, i: number, keeping = false): string | null {
  const n = NODES[i];
  if (!n) return 'skill.ui:full';
  if (rank(st, i) >= n.max) return 'skill.ui:full';
  if (above(st.sk, n.tree, n.row) < ROW_NEED[n.row]) return 'skill.ui:needs_row';
  if (n.fork && rank(st, pairOf(i)) > 0) return 'skill.ui:fork_taken';
  if (!keeping && free(st) <= 0) return 'skill.ui:no_points';
  return null;
}
/** Why a rank of node `i` cannot be let go now, or null: no rank stands on a row it no longer opens, and 13 at most. */
export function canLetGo(st: PlayerStats, i: number): string | null {
  const n = NODES[i];
  if (!n || rank(st, i) <= 0) return 'skill.ui:full';
  if (sum(st.sl) >= LETGO_MAX) return 'skill.ui:too_many';
  const sk = put(st.sk, i, rank(st, i) - 1);
  for (let j = 0; j < NODES.length; j++) if (NODES[j].tree === n.tree && sk.charCodeAt(j) > 48 && above(sk, n.tree, NODES[j].row) < ROW_NEED[NODES[j].row]) return 'skill.ui:deeper_first';
  return null;
}
const refuse = (why: string): OpResult => ({ ok: false, snd: 'error', msg: tx(why) });
/** The ops `learn`, `letgo` and `keep` (1.5): pure over the stats, the same on both sides. */
export function skillOp(s: OpState, op: Extract<InvOp, { o: 'learn' | 'letgo' | 'keep' }>, _ctx: OpCtx): OpResult {
  const st = s.stats, i = op.n;
  if (op.o === 'learn') {
    const why = canTake(st, i);
    if (why) return refuse(why);
    st.sk = put(st.sk, i, rank(st, i) + 1);
  } else if (op.o === 'letgo') {
    const why = canLetGo(st, i);
    if (why) return refuse(why);
    st.sk = put(st.sk, i, rank(st, i) - 1); st.sl = put(st.sl, i, gone(st, i) + 1);
  } else {
    if (gone(st, i) <= 0) return refuse('skill.ui:full');
    const why = canTake(st, i, true);
    if (why) return refuse(why);
    st.sk = put(st.sk, i, rank(st, i) + 1); st.sl = put(st.sl, i, gone(st, i) - 1);
  }
  st.recompute(s.inv);
  s.inv.touch();
  return { ok: true, snd: 'click' };
}
/** `m1`, `k1`, `t3a`: what ranks add to the totals of `PlayerStats.recompute`. */
export function skillStats(st: PlayerStats, d: Record<StatKey, number>): void {
  if (st.sk === SK_ZERO) return;
  d.knockRes += 0.2 * R(st, 'm1');
  d.mining += 0.12 * R(st, 'k1');
  d.minions += R(st, 't3a');
}
const OPENED = MS_LOOSE | MS_DOWN | MS_PIN | MS_GRIP;
const feeder = (m: Mob): boolean => m.def.hostile && !m.def.boss && !m.def.elder && m.def.ai !== 'npc' && m.def.ai !== 'minion';
/** `m2`, `k4`: the multiplier of a melee blow's raw harm on `m`. */
export function skillMult(p: SimPlayer, m: Mob): number {
  const st = p.stats;
  let k = 1;
  const m2 = R(st, 'm2'), k4 = R(st, 'k4');
  if (m2 && m.st & OPENED) k *= 1 + 0.15 * m2;
  if (k4) { const t = p.inv.held(), tool = t ? item(t.k).tool : undefined; if (tool && TOOL_TAKES[tool.kind]?.includes(creatureHarm(m.def.key).matter)) k *= 1 + 0.15 * k4; }
  return k;
}
/** The tick before which Break the blow does not end an older animal's wind-up again (`m3b`: once per 6 s each). */
const brokeAt = new WeakMap<Mob, number>();
/** `m3b`: before a melee blow lands, a feeder about to strike has its stroke reset; an older animal winding up an attack
 *  loses it (the attack is dropped, so its runner starts the next from nothing), once per 6 s for each. */
export function meleeBlow(sim: Sim, p: SimPlayer, m: Mob): void {
  if (!R(p.stats, 'm3b')) return;
  if (feeder(m)) { if (m.atkCd <= 0.3) m.atkCd = m.def.rate ?? 1; return; }
  const es = m.es;
  if (!m.def.elder || !es || !es.atk || !('windup' in es.atk) || es.t >= es.atk.windup || (brokeAt.get(m) ?? -1) > sim.tick) return;
  es.atk = null; es.wind = 0; es.t = 0; es.step = 0;
  brokeAt.set(m, sim.tick + 360);
}
/** `m6b`: after a melee blow landed, a feeder under 15% of its life is finished. */
export function meleeAfter(sim: Sim, p: SimPlayer, m: Mob): void {
  if (!R(p.stats, 'm6b') || !feeder(m) || !m.active || m.hp >= m.maxHp * 0.15) return;
  sim.realms[p.dim].mobs.hurt(m, m.hp * 4 + 10, 0, 0, 0, false, p, null, 'edge');
}
const meleeHeld = (p: SimPlayer): boolean => { const h = p.inv.held(), w = h ? item(h.k).weapon : undefined; return !!w && w.style === 'melee'; };
const bowHeld = (p: SimPlayer): boolean => { const h = p.inv.held(), w = h ? item(h.k).weapon : undefined; return !!w && w.style === 'ranged'; };
/** Whether player `p` stands within `r` of a held ward tonight (1.2: guest beds at night, householders at a hearth, stones). */
export function nearWard(sim: Sim, p: SimPlayer, r: number): boolean {
  if (p.dim !== 0 || !sim.isNight()) return false;
  const b = p.body, realm = sim.realms[0];
  for (const h of unsupplied(sim) ? [] : realm.mobs.safeZones) if (Math.hypot(h[0] + 0.5 - b.x, h[2] + 0.5 - b.z) <= r) return true;
  for (const h of sim.walkers.zones()) if (Math.hypot(h[0] + 0.5 - b.x, h[2] + 0.5 - b.z) <= r) return true;
  for (const w of heldWards(realm)) if (Math.hypot(w.x - b.x, w.z - b.z) <= r) return true;
  return false;
}
/** `m4`, `m6a`, `r3a`'s stillness: the share of harm a player takes, and of the knock. */
export function takenMul(sim: Sim, p: SimPlayer): number {
  const st = p.stats;
  if (st.sk === SK_ZERO) return 1;
  let k = 1;
  const m4 = R(st, 'm4');
  if (m4 && p.stillT >= 0.5 && meleeHeld(p)) k *= 1 - 0.08 * m4;
  if (R(st, 'm6a') && nearWard(sim, p, 10)) k *= 0.75;
  return k;
}
export function knockMul(sim: Sim, p: SimPlayer): number { return R(p.stats, 'm6a') && nearWard(sim, p, 10) ? 0.5 : 1; }
/** The tick of each player's last Shoulder (`m5`), once per 3 s. */
const shoulderAt = new WeakMap<SimPlayer, number>();
/** Where each player's stillness count started, and how far the body may stray from it and still stand still. */
const stillAt = new WeakMap<SimPlayer, { x: number; z: number }>(), STILL_R = 0.05;
/** `m5` and the stillness count, each step of an active player. */
export function tickSkills(sim: Sim, p: SimPlayer, dt: number): void {
  const b = p.body;
  // stillness from the host's own positions: the body has not left a spot 0.05 across in the count (speed under 0.1
  // for the half second), since the velocity a client states is not checked
  let at = stillAt.get(p);
  if (!at) stillAt.set(p, at = { x: b.x, z: b.z });
  if (Math.hypot(b.x - at.x, b.z - at.z) < STILL_R) p.stillT += dt;
  else { at.x = b.x; at.z = b.z; p.stillT = 0; }
  const m5 = R(p.stats, 'm5');
  if (!m5 || !b.sprinting || !active(p) || (shoulderAt.get(p) ?? -1e9) + 180 > sim.tick) return;
  const mobs = sim.realms[p.dim].mobs;
  for (let i = 0; i < mobs.hi; i++) {
    const m = mobs.list[i];
    if (!m.active || !feeder(m)) continue;
    if (Math.abs(m.x - b.x) > m.hw + b.hw + 0.6 || Math.abs(m.z - b.z) > m.hw + b.hw + 0.6 || m.y > b.y + b.h || m.y + m.h < b.y) continue;
    mobs.knock(m, m.x - b.x, m.z - b.z, m5 >= 2 ? 6 : 4);
    m.atkCd = m.def.rate ?? 1;
    shoulderAt.set(p, sim.tick);
    return;
  }
}
/** `r1`, `r3a`, `r3b`, `c1`, `c3a`: a shot's harm, speed, drop and life, and the arm a throw costs. */
export interface ShotMods { dmg: number; speed: number; grav: number; life: number; mana: number }
export function shotMods(p: SimPlayer, style: 'ranged' | 'magic'): ShotMods { return shotModsOf(p.stats, p.stillT, style); }
/** The same from the stats alone, as the client's prediction has them; `stillT` the seconds stood still (`r3a`). */
export function shotModsOf(st: PlayerStats, stillT: number, style: 'ranged' | 'magic'): ShotMods {
  const o: ShotMods = { dmg: 1, speed: 1, grav: 1, life: 1, mana: 1 };
  if (st.sk === SK_ZERO) return o;
  if (style === 'ranged') {
    const r1 = R(st, 'r1');
    o.speed += 0.1 * r1; o.grav -= 0.1 * r1;
    if (R(st, 'r3a') && stillT >= 0.5) o.dmg *= 1.25;
    if (R(st, 'r3b')) o.dmg *= 0.9;
  } else {
    o.mana -= 0.08 * R(st, 'c1');
    if (R(st, 'c3a')) { o.speed *= 1.4; o.life *= 1.5; }
  }
  return o;
}
/** `r4`: the arrow is not used. Draws only for a player with the rank. */
export function keepAmmo(sim: Sim, p: SimPlayer): boolean { const r = R(p.stats, 'r4'); return r > 0 && sim.rnd() < 0.2 * r; }
/** Arrows loosed with Pitch since the last coal (`r6a`: one coal every 8). */
const pitched = new WeakMap<SimPlayer, number>();
/** `r6a`: the burn a shot carries from coal in the pack (its `ammoDmg`), 0 for none. */
export function pitch(_sim: Sim, p: SimPlayer, ammo: number): number {
  if (!R(p.stats, 'r6a') || p.inv.count('coal') <= 0) return 0;
  const n = (pitched.get(p) ?? 0) + 1;
  if (n >= 8) { p.inv.remove('coal', 1); p.inv.touch(); pitched.set(p, 0); } else pitched.set(p, n);
  return Math.max(1, ammo);
}
/** Throws paid in life since the last step of overdrive (`c4`: every fifth). */
const driven = new WeakMap<SimPlayer, number>();
/** `c4`: a throw with the arm too spent. True when the throw is made all the same (life paid). */
export function overdrive(sim: Sim, p: SimPlayer, _cost: number): boolean {
  const c4 = R(p.stats, 'c4'), st = p.stats;
  if (!c4 || st.dead) return false;
  const life = c4 >= 2 ? 3 : 4;
  if (!p.modes.god && !p.modes.creative) {
    st.hp -= life;
    sim.sink.send(p.slot, { t: 'hurt', dmg: life, fx: p.body.x, fz: p.body.z, knock: 0, cause: 'arm', k: 0 });
    if (st.hp <= 0) { st.hp = 0; st.dead = true; onDeath(sim, p, 'arm'); return false; }
  }
  const n = (driven.get(p) ?? 0) + 1;
  if (n >= 5) { driven.set(p, 0); overdriveStep(sim, p); } else driven.set(p, n);
  p.statsDirty = true;
  return true;
}
/** `c4`: whether a throw with the arm too spent is made all the same, paid in life (the client's guess of `overdrive`). */
export const drives = (st: PlayerStats): boolean => R(st, 'c4') > 0;
/** `r3b`: the multiplier of `attackRate` (shared with the client) with a bow held. */
export function rateMul(inv: Inventory, st: PlayerStats): number {
  if (!R(st, 'r3b')) return 1;
  const h = inv.held(), w = h ? item(h.k).weapon : undefined;
  return w && w.style === 'ranged' ? 1.25 : 1;
}
/** The blocks `c6a` loosens: picks break them in a third of the time while loose. */
export const LOOSENS: ReadonlySet<number> = new Set(BLOCKS.map((b, i) => (b.key === 'wardstone' || b.key === 'fitted_stone' || b.key === 'rough_block' || b.key === 'sandstone_bricks' || b.key.endsWith('_ore') ? i : -1)).filter((i) => i >= 0));
const FITTED = BLOCKS.findIndex((b) => b.key === 'fitted_stone');
/** Tool power one short of what `id` needs, with the right kind of tool held: Hard edge forces it (`k6a`). */
function oneShort(id: number, inv: Inventory): boolean {
  const b = BLOCKS[id], h = inv.held(), t = h ? item(h.k).tool : undefined;
  return !!t && b.power > 0 && t.kind === b.tool && t.power + 1 === b.power;
}
/** `c6a`, `k6a`, `k6b`: the multiplier of `breakTime`; `loose`: the cell is loosened (2.6). */
export function breakMul(id: number, inv: Inventory, st: PlayerStats, loose: boolean): number {
  let k = 1;
  const h = inv.held(), t = h ? item(h.k).tool : undefined;
  if (loose && LOOSENS.has(id) && t && t.kind === 'pick') k /= 3;
  // docs/rpg/DESIGN.md 1.2, 9.2: a fitted stone takes a cutter's pick four times dressed stone's time, not twenty
  if (id === FITTED && t && t.kind === 'pick' && R(st, 'k6b')) k /= 5;
  if (R(st, 'k6a') && oneShort(id, inv)) k *= 4;
  return k;
}
/** `k6a`: tool power the player's ranks add for `canHarvest`. */
export function harvestUp(id: number, inv: Inventory, st: PlayerStats | null): number { return st && R(st, 'k6a') && oneShort(id, inv) ? 1 : 0; }
/** Per creature: the tick before which Wing shot, Pin and In the jaws do not take it again. */
const again = new WeakMap<Mob, { down: number; pin: number; grip: number; mouths: [number, number][] }>();
const timesOf = (m: Mob): { down: number; pin: number; grip: number; mouths: [number, number][] } => { let t = again.get(m); if (!t) again.set(m, (t = { down: -1e9, pin: -1e9, grip: -1e9, mouths: [] })); return t; };
/** `r2`, `r5`, `r6b`, `c2`, `c3b`, `c6b`: a player's shot hit creature `m`. */
export function projHit(realm: Realm, proj: Proj, m: Mob, by: SimPlayer | null): void {
  if (!by || by.stats.sk === SK_ZERO) return;
  const st = by.stats, sim = realm.sim, t = timesOf(m);
  if (proj.style === 'ranged') {
    const r2 = R(st, 'r2'), r5 = R(st, 'r5');
    const flies = m.def.ai === 'flyer' || (!!m.def.elder && !!m.def.elder.air);
    if (r2 && flies && t.down <= sim.tick) { if (applyState(realm, m, MS_DOWN, m.def.elder ? 1 : 0.6 * r2, { by, whole: false })) t.down = sim.tick + 300; }
    if (r5 && !flies && feeder(m) && t.pin <= sim.tick) { if (applyState(realm, m, MS_PIN, 0.4 * r5, { by })) t.pin = sim.tick + 240; }
    if (R(st, 'r6b') && m.active) sim.sink.emit({ dim: realm.dim, x: m.x, y: m.y, z: m.z, r: 64 }, ['sp', m.id, 8]);
  } else if (proj.style === 'magic' && proj.harm === 'loose') {
    const secs = MOB_LOOSE_S + 1.5 * R(st, 'c2'), whole = R(st, 'c6b') > 0, loose = proj.loose;
    applyState(realm, m, MS_LOOSE, secs, { by, whole, loose });
    if (R(st, 'c3b')) for (let i = 0; i < realm.mobs.hi; i++) {
      const q = realm.mobs.list[i];
      if (q !== m && q.active && Math.hypot(q.x - m.x, q.y - m.y, q.z - m.z) <= 3) applyState(realm, q, MS_LOOSE, secs, { by, whole, loose });
    }
  }
}
/** How long a block loosened by `c6a` stays loose, in ticks. */
export const LOOSE_TICKS = 600;
/** `c6a`: a player's shot struck a block. */
export function projBlock(realm: Realm, proj: Proj, x: number, y: number, z: number): void {
  if (proj.style !== 'magic' || !proj.by) return;
  const p = realm.sim.players.get(proj.by);
  if (!p || !R(p.stats, 'c6a') || !LOOSENS.has(realm.getBlock(x, y, z))) return;
  realm.looseCells.set(`${x},${y},${z}`, realm.sim.tick + LOOSE_TICKS);
  realm.sim.sink.emit({ dim: realm.dim, x, y, z, r: 40 }, ['lb', x, y, z, LOOSE_TICKS / 60]);
}
/** Whether player `q` carries raw remains with Carry the draw within 12 of `m`. */
const drawsFar = (q: SimPlayer, m: Mob): boolean => q.stats.carry > 0 && R(q.stats, 'm3a') > 0 && Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z) <= 12;
/** `m3a`: one of the eight or an older animal choosing a target takes a carrier with the node within 12 with chance 0.8,
 *  in place of its own rule; the other 0.2 it takes the nearest of the rest. Null when no such carrier is near. */
export function drawTarget(realm: Realm, m: Mob, l: readonly SimPlayer[]): SimPlayer | null {
  let best: SimPlayer | null = null, bd = Infinity;
  for (const q of l) if (drawsFar(q, m)) { const d = Math.hypot(q.body.x - m.x, q.body.z - m.z); if (d < bd) { bd = d; best = q; } }
  if (!best) return null;
  if (realm.sim.rnd() < 0.8) return best;
  let other: SimPlayer | null = null, od = Infinity;
  for (const q of l) if (q !== best) { const d = Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z); if (d < od) { od = d; other = q; } }
  return other ?? best;
}
/** `m3a`: how far a carrier of raw remains draws feeders (2.3: 6, 12 with the node), read by `drawFirst` of
 *  `src/sim/states.ts`; and what the carrier adds to a spawn attempt's count of players (0.25, 0.5 with it), read by `nearAdd`. */
export function carryReach(st: PlayerStats): number { return R(st, 'm3a') ? 12 : 6; }
export function carryNear(st: PlayerStats): number { return R(st, 'm3a') ? 0.5 : 0.25; }
/** Let-go points come back (1.4): player `p` slept the night through, called with `sleptStates` of `src/sim/states.ts`. */
export function dawnPoints(sim: Sim, p: SimPlayer): void {
  const n = sum(p.stats.sl);
  if (!n) return;
  p.stats.sl = SK_ZERO; p.invDirty = true; p.inv.touch(); sim.rpgRev++;
  sim.sink.emit({ p: p.slot }, ['t', tx('toast:practice_back', { n }), '#b8f070']);
}
/** Per feeder: the small feeder it goes for and until when, and the tick it may be drawn off again (`t5`). */
const bait = new WeakMap<Mob, { t: Mob; until: number; next: number }>();
const ownerOf = (realm: Realm, t: Mob): SimPlayer | null => (t.owner ? realm.sim.players.get(t.owner) ?? null : null);
/** `t5`: the small feeder creature `m` goes for now (within 4 strides, 1.5 s, once per creature per 8 s), or null. Called
 *  on each target pass of `MobSim.aim`; the result is kept in `Mob.tm`. */
export function minionBait(realm: Realm, m: Mob): Mob | null {
  if (!feeder(m)) return null;
  const tick = realm.sim.tick, b = bait.get(m);
  if (b && b.until > tick && b.t.active) return b.t;
  if (b && b.next > tick) return null;
  for (let i = 0; i < realm.mobs.hi; i++) {
    const t = realm.mobs.list[i];
    if (!t.active || t.def.ai !== 'minion' || Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z) > 4) continue;
    const o = ownerOf(realm, t), r = o ? R(o.stats, 't5') : 0;
    if (!r) continue;
    bait.set(m, { t, until: tick + Math.round(1.5 * r * 60), next: tick + 480 });
    return t;
  }
  return null;
}
/** `t5`: creature `m` touched small feeder `t` (its `Mob.tm`) with its cooldown run out: the blow on a small feeder.
 *  `t6b`: one struck down forms again at once for 10 arm. */
export function minionTouched(realm: Realm, m: Mob, t: Mob): void {
  if (m.atkCd > 0 || !t.active) return;
  m.atkCd = m.def.rate ?? 1; m.atk = 0.2;
  t.hp -= Math.max(1, m.def.dmg);
  if (t.hp > 0) return;
  const o = ownerOf(realm, t);
  if (o && R(o.stats, 't6b') && o.stats.mana >= 10) { o.stats.mana -= 10; t.hp = t.maxHp; return; }
  realm.mobs.remove(t);
}
/** `c5`: the multiplier of the arm's return after 2 s without a throw. */
export function manaMul(st: PlayerStats): number { const r = R(st, 'c5'); return r && st.lastThrowT >= 2 ? 1 + 0.12 * r : 1; }
/** `k2`: more of an ore broken by `p`. Draws only for a player with the rank. */
export function oreExtra(sim: Sim, p: SimPlayer, _id: number): number { const r = R(p.stats, 'k2'); return r > 0 && sim.rnd() < 0.08 * r ? 1 : 0; }
/** `k3b`: the share of action credit a placing costs, and reach added for placing. */
export function placeCost(st: PlayerStats): number { return R(st, 'k3b') ? 0.5 : 1; }
export function placeReach(st: PlayerStats): number { return R(st, 'k3b') ? 1.5 : 0; }
/** `k5`: the multiplier of a forge's work, from the best rank within 6 of it (no sum). */
export function forgeMul(realm: Realm, x: number, y: number, z: number): number {
  let best = 0;
  for (const p of realm.players) if (active(p) && !p.stats.dead && Math.hypot(p.body.x - x - 0.5, p.body.y - y, p.body.z - z - 0.5) <= 6) best = Math.max(best, R(p.stats, 'k5'));
  return 1 + 0.2 * best;
}
/** `t2`: how far small feeders go from the bearer for feeders. */
export function minionRange(owner: SimPlayer): number { return 18 + 4 * R(owner.stats, 't2'); }
/** Kills each small feeder fed on, with its age (seconds) at each (`t1`). */
const fedOn = new WeakMap<Mob, number[]>();
const FED_S = 10;
/** `t1`, `t3b`: the multiplier of a small feeder's blow. */
export function minionMult(owner: SimPlayer, m: Mob): number {
  let k = m.fed ? 2 : 1;
  const t1 = R(owner.stats, 't1');
  if (t1) { const l = fedOn.get(m); if (l) k *= 1 + 0.1 * t1 * Math.min(3, l.filter((x) => x > m.age - FED_S).length); }
  return k;
}
/** `t1`, `t6a`: a small feeder's blow landed on `t` (alive or now dead). */
export function minionStruck(realm: Realm, owner: SimPlayer, m: Mob, t: Mob): void {
  const tick = realm.sim.tick;
  if (!t.active) {
    if (R(owner.stats, 't1')) { const l = (fedOn.get(m) ?? []).filter((x) => x > m.age - FED_S); l.push(m.age); fedOn.set(m, l); }
    return;
  }
  if (!R(owner.stats, 't6a')) return;
  const w = timesOf(t);
  // a mouth counts once however often it bites; the fed-well one (t3b) counts as two
  w.mouths = w.mouths.filter((x) => x[1] > tick - 60 && Math.abs(x[0]) !== m.id);
  w.mouths.push([m.id, tick]);
  if (m.fed && R(owner.stats, 't3b')) w.mouths.push([-m.id, tick]);
  if (w.mouths.length >= 2 && w.grip <= tick && applyState(realm, t, MS_GRIP, 0.8, { by: owner })) { w.grip = tick + 360; w.mouths.length = 0; }
}
/** Per small feeder: the nest it works at and how long it has been against it, and when it last looked for one (`t4`). */
const nestAt = new WeakMap<Mob, { x: number; y: number; z: number; t: number }>();
const nestLook = new WeakMap<Mob, number>();
/** `t4`: a small feeder with nothing to strike goes to a brood nest within reach and breaks it; true when it went. */
export function minionIdle(realm: Realm, owner: SimPlayer, m: Mob, dt: number): boolean {
  const t4 = R(owner.stats, 't4');
  if (!t4) return false;
  const tick = realm.sim.tick, reach = minionRange(owner), ob = owner.body;
  let n = nestAt.get(m);
  if (n && realm.getBlock(n.x, n.y, n.z) !== B.brood_nest) { nestAt.delete(m); n = undefined; }
  if (!n) {
    if ((nestLook.get(m) ?? -1e9) + 60 > tick) return false;
    nestLook.set(m, tick);
    let best: [number, number, number] | null = null, bd = reach;
    for (let cx = (Math.floor(ob.x - reach) >> 4); cx <= (Math.floor(ob.x + reach) >> 4); cx++) for (let cz = (Math.floor(ob.z - reach) >> 4); cz <= (Math.floor(ob.z + reach) >> 4); cz++) {
      for (const e of realm.store.chunkEnts(cx, cz) ?? []) {
        if (e.kind !== 'nest' || realm.getBlock(e.x, e.y, e.z) !== B.brood_nest) continue;
        const d = Math.hypot(e.x + 0.5 - ob.x, e.y - ob.y, e.z + 0.5 - ob.z);
        if (d < bd) { bd = d; best = [e.x, e.y, e.z]; }
      }
    }
    if (!best) return false;
    n = { x: best[0], y: best[1], z: best[2], t: 0 };
    nestAt.set(m, n);
  }
  const gx = n.x + 0.5, gy = n.y + 0.5, gz = n.z + 0.5, ex = gx - m.x, ey = gy - m.y, ez = gz - m.z, el = Math.hypot(ex, ey, ez);
  const sp = Math.min(m.def.speed, el * 5), k = Math.min(1, dt * 8);
  m.vx += ((ex / (el || 1)) * sp - m.vx) * k; m.vy += ((ey / (el || 1)) * sp - m.vy) * k; m.vz += ((ez / (el || 1)) * sp - m.vz) * k;
  m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
  if (el > 0.2) m.yaw = Math.atan2(ex, ez);
  if (el < 1.2) {
    n.t += dt;
    if (n.t >= (t4 >= 2 ? 3 : 6)) { nestAt.delete(m); breakNest(realm, owner, n.x, n.y, n.z); }
  } else n.t = 0;
  return true;
}
/** A brood nest broken by a small feeder, counted for its bearer. */
function breakNest(realm: Realm, owner: SimPlayer, x: number, y: number, z: number): void {
  const sim = realm.sim, id = realm.getBlock(x, y, z);
  breakNatural(realm, x, y, z);
  sim.codex.broke(owner, x, y, z, id, []);
  sim.hub.emit('broke', owner, id, x, y, z);
}
/** `t3b`, `t5`: a small feeder just formed; with none of the bearer's fed well (`first`) it is, and with Draw off it has life of its own. */
export function minionFormed(owner: SimPlayer, m: Mob, first: boolean): void {
  if (first && R(owner.stats, 't3b')) { m.fed = 1; m.scale = 1.5; }
  if (R(owner.stats, 't5')) { m.maxHp = Math.max(1, Math.round(owner.stats.maxHp * 0.2)); m.hp = m.maxHp; }
}
