// What a player does to the world: break, place, use, eat, strike, shoot, throw away.
// Effects the acting client has already played for itself (the break burst and sound, a placement
// sound, its bow) go to everyone else: they are emitted with `not` set to the actor's slot.
import { BUILD_MAX } from '../core/constants';
import { tx, txLines } from '../core/text';
import { B, BLOCKS, T_LIQUID, T_OPAQUE, T_REPLACE, T_SOLID } from '../data/blocks';
import { hashInt, mulberry32 } from '../core/noise';
import type { Slot } from './inventory';
import { ITEMS, type Item, article, item } from '../data/items';
import { archetypeOf } from '../data/archetypes';
import { BOSSES } from '../data/mobs';
import { benchWire, chestWire, forgeWire, invWire, shopWire } from '../net/invsync';
import { type BoxWire, type C2SOf, DIG_R, type S2COf } from '../net/protocol';
import { BURST } from './fx';
import { OLD, inSight } from './codex';
import type { BlockEnt } from './voxels';
import { bossSummoned } from './boss';
import { collapseGate, placeGate } from './gates';
import { type InvOp, type OpResult, type OpState, applyOp } from './invops';
import { mobDist } from './mobhit';
import { defIndex } from './mobs';
import { npcOf } from './npcs';
import { folkOccasion } from '../data/npcs';
import { type SimPlayer, active, recall, useBed } from './player';
import { benchEnt, benchPlaced, benchRenew, benchTier, settle, settleClock } from './bench';
import { chestHeld, fittedUse, storeChest } from './stores';
import { burnLees, fireNight, fireTalk, fireTell } from './standing';
import { armMul, drank, torchWound } from './states';
import { turnLine } from './turn';
import { altarUse, baitRefused } from './stones';
import { pedestalBroken, pylonBroken, pylonPlaced, useBlink, usePedestal, usePylon, useSeamBeacon, useWhetstone } from './arena';
import { useTrialAltar } from './trials';
import { activeWorldEventBuffs, applyWorldEventHit } from './worldEvents';
import { activeSetProc, evalAstralSiphon, evalBastionShock, evalGaleSurge, evalPackBlitz } from './setBonuses';
import { gainResonance } from './ultimates';
import { getSkillState, learnActiveSkill } from './activeSkills';
import { elementOfWeapon } from '../data/synergy';
import { applyElementalMark, gainConcerto, onWeaponSwap } from './synergy';
import { awakeningBonusesOf } from './awakening';
import { ZIPLINE_SPEED, startZiplineRide, ziplineBroken, ziplinePlaced } from './zipline';
import { oreExtra, placeReach } from './skills';
import { keepAmmo, meleeAfter, meleeBlow, minionFormed, overdrive, pitch, shotMods, skillMult } from './skills';
import { weaponHarm } from '../data/harm';
import { oldUse } from './old';
import type { Realm } from './realm';
import * as rules from './rules';
import type { Sim } from './sim';
import { deploySentryTotem, fireRefractorBeam } from './weaponTech';
import { summonWarband } from './worldEvolution';

export const DIG_SURPLUS = 1.0, ACT_SURPLUS = 0.5;
/** Use kinds that open a crafting station, and which. */
export const STATIONS: Record<string, string> = { workbench: 'workbench', anvil: 'anvil', runeloom: 'runeloom', tinker: 'tinker' };
/** A block and the face of it that was touched. */
export interface BlockHit { x: number; y: number; z: number; nx: number; ny: number; nz: number; id: number }

const dirOf = (p: SimPlayer): [number, number, number] => { const b = p.body, cp = Math.cos(b.pitch); return [-Math.sin(b.yaw) * cp, Math.sin(b.pitch), -Math.cos(b.yaw) * cp]; };
const tell = (sim: Sim, p: SimPlayer, text: string, color: string): void => sim.sink.emit({ p: p.slot }, ['t', text, color]);

/** Throw a stack out in front of the player, from the eye. */
export function dropItem(sim: Sim, p: SimPlayer, it: Item): void {
  const b = p.body, [dx, dy, dz] = dirOf(p);
  sim.realms[p.dim].drops.spawn(b.x + dx * 0.4, b.y + b.eye - 0.3, b.z + dz * 0.4, it, dx * 5, dy * 5 + 1.5, dz * 5, 1.2);
  sim.fires.dropped(p, it.k);
  sim.hub.emit('dropped', p, it);
}
/** One inventory or container op of this player, carried out on the state the simulation holds.
 *  `seq` is the op's place in the player's stream; it seeds the op's own random draws. An op that reaches into the open
 *  window finds that window again first (5.2): if it is gone the window ends as op `close` ends it and the op is refused. */
export function invOp(sim: Sim, p: SimPlayer, seq: number, op: InvOp): OpResult {
  const w = p.window, realm = sim.realms[p.dim], wire = op !== null && typeof op === 'object' && typeof op.o === 'string' && op.o[0] !== '_';
  if (wire && w && !w.covered && touches(op, w) && !resolve(sim, p)) {
    endWindow(sim, p);
    p.ackSeq = seq; p.invDirty = true;
    return { ok: false };
  }
  // a container is named by its cell and looked up again for every op
  let ent = w && !w.covered && (w.mode === 'chest' || w.mode === 'forge' || w.mode === 'bench') ? realm.getEnt(w.x!, w.y!, w.z!) : null;
  if (ent && (ent.kind !== w!.mode || !ent.data.s)) ent = null;
  let rnd: (() => number) | null = null;
  const st: OpState = { inv: p.inv, stats: p.stats, window: w,
    box: ent ? { kind: ent.kind as 'chest' | 'forge' | 'bench', s: ent.data.s, level: ent.data.level, u: ent.data.u, tier: ent.kind === 'bench' ? benchTier(BLOCKS[realm.getBlock(ent.x, ent.y, ent.z)].key) : undefined } : null };
  const before = wire ? opWatch(p, ent, op) : null;
  const was = ent && ent.kind === 'chest' ? (ent.data.s as Slot[]).slice() : null, coins = p.inv.coins;
  const r = wire ? applyOp(st, op, {
    seq, flags: sim.flags, creative: p.modes.creative,
    rnd: () => (rnd ??= mulberry32(hashInt(p.rngSeed, seq, 40503, 0)))(),
    drop: (it) => dropItem(sim, p, it), flag: (f) => sim.addFlag(f),
    // docs/rpg/DESIGN.md 3.5, 5.5: the host's own draw, the live asks, and an ask met within the op's step
    secretRnd: sim.rnd, asks: sim.shared.asks ?? [], paid: (a) => sim.hub.emit('askPaid', p, a),
    night: sim.shared.clock % 1 >= 0.5 && sim.shared.clock % 1 < 0.98,
  }) : { ok: false as const };
  if (r.ok && op.o === 'buy' && p.inv.coins < coins) sim.hub.emit('buy', p, coins - p.inv.coins);
  // docs/rpg/DESIGN.md 6.6: a fuel trade or a night inside a fire's light (`give` 8, 9): the host's half, a dealing at a fire, `p.fireNight` and `fed`
  if (r.ok && op.o === 'give' && op.a >= 8) fireNight(sim, p, op.a);
  if (r.ok && op.o === 'work' && ent) ent.data.u = st.box?.u ?? ent.data.u;
  if (r.ok && was && ent) settleClock(sim, realm, ent.x, ent.y, ent.z, was, ent);
  p.ackSeq = seq; p.invDirty = true;
  if (before && r.ok) opSeen(sim, p, ent, op, before);
  if (w && !st.window) { leaveViewers(sim, p, w); p.window = null; }
  if (r.ok) {
    // anything done with a container open may have moved items into it: its chunk is saved, a forge window redraws,
    // and every other player looking into it is sent the new contents
    if (ent) {
      if (ent.kind === 'forge') ent.data.rev++;
      realm.touchEnt(ent);
      const v = realm.viewers.get(`${ent.x},${ent.y},${ent.z}`);
      if (v) for (const q of v) q.invDirty = true;
    }
    // the dig is held to the fastest break the hand has had since it started
    const d = p.dig;
    if (d) d.bt = Math.min(d.bt, rules.breakTimeMin(d.id, p.inv, p.stats, p.modes, realm.isLoose(d.x, d.y, d.z)));
  }
  return r;
}
/** What the codex needs from before an op (plan D.4): the stacks an old chest's roll made in the open chest, and the
 *  count in the pack of each such kind, of jars and of tokens. */
interface OpBefore { marked: [i: number, it: Item, site: string][]; counts: Map<string, number> }
const packCount = (p: SimPlayer, k: string): number => p.inv.count(k) + (p.inv.cursor?.k === k ? p.inv.cursor.n : 0);
function opWatch(p: SimPlayer, ent: BlockEnt | null, op: InvOp): OpBefore | null {
  const marked: OpBefore['marked'] = [];
  if (ent && ent.kind === 'chest') (ent.data.s as Slot[]).forEach((it, i) => { const site = it ? OLD.get(it) : undefined; if (it && site) marked.push([i, it, site]); });
  const counts = new Map<string, number>();
  for (const [, it] of marked) counts.set(it.k, packCount(p, it.k));
  if (op.o === 'out' || op.o === 'book') counts.set('pot_crystal', packCount(p, 'pot_crystal') + p.inv.craft.reduce((n, s) => n + (s && s.k === 'pot_crystal' ? s.n : 0), 0));
  if (op.o === 'buy' && p.window?.npc === 'deserter') counts.set('ash_token', packCount(p, 'ash_token'));
  return marked.length || counts.size ? { marked, counts } : null;
}
function opSeen(sim: Sim, p: SimPlayer, ent: BlockEnt | null, op: InvOp, b: OpBefore): void {
  for (const [i, it, site] of b.marked) {
    const now = (ent!.data.s as Slot[])[i];
    if (now === it && it.n > 0) continue;
    // the mark goes with the stack's slot; the stack counts as taken only where the pack holds more of its kind than before
    OLD.delete(it);
    if (packCount(p, it.k) > (b.counts.get(it.k) ?? 0)) sim.codex.taken(p, it.k, site);
  }
  if ((op.o === 'out' || op.o === 'book') && b.counts.has('pot_crystal')) {
    const n = packCount(p, 'pot_crystal') + p.inv.craft.reduce((m, s) => m + (s && s.k === 'pot_crystal' ? s.n : 0), 0);
    if (n < b.counts.get('pot_crystal')!) sim.codex.jarBroken();
  }
  if (op.o === 'buy' && b.counts.has('ash_token') && packCount(p, 'ash_token') < b.counts.get('ash_token')!) sim.codex.tokenSpent();
}
/** Does the op reach into the open window: its container, its grid at a station, its recipes, its shelf? */
function touches(op: InvOp, w: NonNullable<SimPlayer['window']>): boolean {
  switch (op.o) {
    case 'click': case 'place': case 'quick': case 'hotkey': case 'dropSlot': {
      const c = Array.isArray(op.v) ? op.v[0] : -1;
      // from the pack, a shift-click loads the container or sells to the shop
      return c === 4 || (c === 3 && w.mode === 'station') || (op.o === 'quick' && c === 0 && w.mode !== 'station');
    }
    case 'gather': return w.mode === 'chest';
    case 'out': case 'lay': case 'book': return w.mode === 'station';
    case 'sort': return op.w === 1;
    case 'takeAll': case 'stash': return true;
    // a `give` is checked against the townsperson of the window found again (docs/rpg/DESIGN.md 5.5)
    case 'buy': case 'buyBack': case 'give': return w.mode === 'shop';
    default: return false;
  }
}
const eyeOf = (p: SimPlayer): [number, number, number] => { const b = p.body; return [b.x, b.y + b.eye, b.z]; };
/** From a point to the nearest point of a block cell. */
function cellDist(x: number, y: number, z: number, px: number, py: number, pz: number): number {
  const dx = Math.max(x - px, 0, px - x - 1), dy = Math.max(y - py, 0, py - y - 1), dz = Math.max(z - pz, 0, pz - z - 1);
  return Math.hypot(dx, dy, dz);
}
const inReach = (p: SimPlayer, x: number, y: number, z: number, extra: number): boolean => { const [ex, ey, ez] = eyeOf(p); return cellDist(x, y, z, ex, ey, ez) <= rules.reach(p.stats, p.modes) + extra; };
/** A shop stays open while its townsperson is alive and this near. */
const SHOP_R = 7, TALK_R = 5;
/** Seconds a townsperson stands still and faces the player after a `talk`, renewed while its shop is open. */
const TALK_HOLD = 6;
/** Is the open window still there (5.2)? A ready chunk, the block with its use, the entity of its kind, the player within
 *  reach + 2; for a shop the townsperson alive and within 7 blocks. */
export function resolve(sim: Sim, p: SimPlayer): boolean {
  const w = p.window;
  if (!w) return true;
  const realm = sim.realms[p.dim], [ex, ey, ez] = eyeOf(p);
  if (w.mode === 'shop') {
    const m = w.mob !== undefined ? realm.mobs.byId(w.mob) : null;
    return !!m && (w.npc === 'fire' ? !!m.camp : npcOf(m.def.key)?.key === w.npc) && mobDist(m, ex, ey, ez) <= SHOP_R;
  }
  const { x, y, z } = w;
  if (x === undefined || y === undefined || z === undefined || !realm.ready(x, z)) return false;
  const use = BLOCKS[realm.getBlock(x, y, z)]?.use ?? '';
  if (w.mode === 'station' ? STATIONS[use] !== w.station : w.mode === 'chest' ? use !== 'chest' : w.mode === 'bench' ? !use.startsWith('bench') : !use.startsWith('forge')) return false;
  if (w.mode !== 'station') { const e = realm.getEnt(x, y, z); if (!e || e.kind !== w.mode || !e.data.s) return false; }
  return cellDist(x, y, z, ex, ey, ez) <= rules.reach(p.stats, p.modes) + 2;
}
/** The once-a-second check of an open window: one that is gone ends as op `close` ends it, and an `st` with `box: null` is due. */
export function revalidate(sim: Sim, p: SimPlayer): boolean {
  const w = p.window;
  if (!w) return true;
  if (resolve(sim, p)) {
    // a townsperson stands to trade for as long as a shop of theirs is open, so that it is the player who ends it
    if (w.mode === 'shop') sim.realms[p.dim].mobs.byId(w.mob!)!.talk = TALK_HOLD;
    return true;
  }
  endWindow(sim, p);
  return false;
}
/** End the player's window as op `close` does (grid and cursor back to the pack, out of the viewers), under the sequence
 *  number the player is at. The next `st` says `box: null`. */
export function endWindow(sim: Sim, p: SimPlayer): void { invOp(sim, p, p.ackSeq, { o: 'close' }); }
function leaveViewers(sim: Sim, p: SimPlayer, w: NonNullable<SimPlayer['window']>): void {
  if (w.x === undefined || w.mode === 'shop') return;
  const realm = sim.realms[p.dim], k = `${w.x},${w.y},${w.z}`, v = realm.viewers.get(k);
  if (v && v.delete(p) && !v.size) realm.viewers.delete(k);
}
/** Open a window on the sim. A station, chest or forge makes the player one of its cell's viewers. */
function setWindow(sim: Sim, p: SimPlayer, w: NonNullable<SimPlayer['window']>): void {
  if (p.window) leaveViewers(sim, p, p.window);
  p.window = w;
  if (w.x === undefined || w.mode === 'shop') return;
  const realm = sim.realms[p.dim], k = `${w.x},${w.y},${w.z}`, v = realm.viewers.get(k);
  if (v) v.add(p); else realm.viewers.set(k, new Set([p]));
}

// ---- the inventory snapshot ----------------------------------------------------------------------

/** What the client was last sent: the inventory and the box as JSON ('' nothing open, 'station' a station, 'closed' let go by
 *  a `close` op), and the ack. */
const SENT = new WeakMap<SimPlayer, { inv: string; box: string; ack: number }>();
/** The open container as it travels; null for a station, for no window, and for a container that is gone. */
export function boxOf(sim: Sim, p: SimPlayer): BoxWire | null {
  const w = p.window;
  if (!w) return null;
  if (w.mode === 'shop') return shopWire(w.npc ?? '', w.sold);
  if (w.mode === 'station' || w.x === undefined) return null;
  const e = sim.realms[p.dim].getEnt(w.x, w.y!, w.z!);
  if (!e || e.kind !== w.mode || !e.data.s) return null;
  return e.kind === 'chest' ? chestWire(e.x, e.y, e.z, e.data.s) : e.kind === 'bench' ? benchWire(e.x, e.y, e.z, e.data, benchTier(BLOCKS[sim.realms[p.dim].getBlock(e.x, e.y, e.z)].key)) : forgeWire(e.x, e.y, e.z, e.data);
}
/** The `st` due for this player (`invDirty`, which it clears): the ack, and the inventory and the box where they changed
 *  since the last one built. Null when there is nothing the client has not been told. `all`: the first after a bind. */
export function stOf(sim: Sim, p: SimPlayer, all = false): S2COf<'st'> | null {
  p.invDirty = false;
  let s = SENT.get(p);
  if (!s || all) SENT.set(p, (s = { inv: '', box: '', ack: -1 }));
  const m: S2COf<'st'> = { t: 'st', ack: p.ackSeq };
  const iw = invWire(p.inv, p.stats, p.rngSeed), ij = JSON.stringify(iw);
  if (ij !== s.inv) { m.inv = iw; s.inv = ij; }
  const bw = boxOf(sim, p), bj = bw ? JSON.stringify(bw) : p.window ? 'station' : '';
  if (bj !== s.box) {
    if (bw) m.box = bw;
    // a station has no box: the client opened it itself, and a null would close it
    else if (!p.window) m.box = null;
    s.box = bj;
  }
  if (!all && !m.inv && m.box === undefined && m.ack === s.ack) return null;
  s.ack = m.ack;
  return m;
}
/** The window opened: the client is told what is in it, then that it is open. */
function announce(sim: Sim, p: SimPlayer, m: S2COf<'open'>): void {
  const st = stOf(sim, p);
  if (st) sim.sink.send(p.slot, st);
  sim.sink.send(p.slot, m);
}

/** Roll a loot table for the player who opened or broke its container; the coins are theirs. */
function rollLoot(sim: Sim, p: SimPlayer, table: string): Item[] {
  const { items, coins } = rules.rollLoot(table, sim.rnd);
  if (coins) { p.inv.coins += coins; p.inv.touch(); tell(sim, p, tx('toast:coins', { n: coins }), '#f2c14e'); }
  return items;
}

/** What a chest, forge or bench at this cell holds goes on the ground and its entity goes: a block the world itself
 *  breaks or builds over takes no stack with it. A loot roll nobody opened yet is rolled here, its coins with nobody to
 *  pay. */
export function spillEnt(realm: Realm, x: number, y: number, z: number): void {
  const e = realm.getEnt(x, y, z);
  if (!e) return;
  realm.closeViewers(x, y, z);
  const s: Slot[] = Array.isArray(e.data?.s) ? e.data.s : e.data?.loot ? rules.rollLoot(e.data.loot, realm.sim.rnd).items : [];
  for (const it of s) if (it) realm.drops.spawn(x + 0.5, y + 0.5, z + 0.5, it);
  realm.removeEnt(x, y, z);
}
/** Break a block as the world would (no tool check): pops plants, torches and the like, and spills what it held. */
export function breakNatural(realm: Realm, x: number, y: number, z: number): void {
  const id = realm.getBlock(x, y, z), rnd = realm.sim.rnd;
  if (!id) return;
  spillEnt(realm, x, y, z);
  realm.setBlock(x, y, z, 0);
  for (const [k, c, a, b] of BLOCKS[id].drops) if (rnd() < c) realm.drops.spawn(x + 0.5, y + 0.3, z + 0.5, { k, n: a + Math.floor(rnd() * (b - a + 1)) });
}
/** The player finished mining the block `id` at this cell. */
export function breakBlock(sim: Sim, p: SimPlayer, x: number, y: number, z: number, id: number): boolean {
  const w = sim.realms[p.dim], rnd = sim.rnd, b = BLOCKS[id], harvest = rules.canHarvest(id, p.inv, p.stats) && !p.modes.creative;
  const e = w.getEnt(x, y, z);
  // docs/rpg/DESIGN.md 9.5: a store chest stands until every share of it is open
  if (chestHeld(e)) return false;
  // nobody may still be looking into a container whose stacks are about to lie on the ground
  if (e) w.closeViewers(x, y, z);
  if (e) {
    // a stack an old chest's roll made keeps its mark on the drop (plan D.4)
    const old = e.kind === 'chest' ? sim.codex.oldChest(w, x, y, z, e.data.s ? null : e.data.loot) : null;
    const rolled = e.kind === 'chest' && !e.data.s && !!e.data.loot;
    const s: Slot[] = e.kind === 'crate' ? rollLoot(sim, p, e.data.loot) : e.data.s || (e.data.loot ? rollLoot(sim, p, e.data.loot) : []);
    for (const it of s) if (it) w.drops.spawn(x + 0.5, y + 0.5, z + 0.5, it, undefined, undefined, undefined, undefined, null, null, rolled || OLD.has(it) ? old : null);
    w.removeEnt(x, y, z);
  }
  if (b.use === 'guestbed' && p.dim === 0) sim.npcs.removeBed(x, y, z);
  if (id === B.town_pylon) pylonBroken(sim, p.dim, x, y, z);
  if (id === B.relic_pedestal) pedestalBroken(sim, p.dim, x, y, z);
  if (id === B.zipline_post && sim.shared.ziplines && ziplineBroken(sim.shared.ziplines, p.dim, x, y, z)) sim.sink.emit({ dim: p.dim }, ['zl', 0, x, y, z]);
  if (b.door) { for (const dy of [-1, 1]) if (w.getBlock(x, y + dy, z) === id) w.setBlock(x, y + dy, z, 0); }
  w.setBlock(x, y, z, 0);
  if ((id === B.hollow_frame && p.dim !== 1) || (id === B.rift_frame && p.dim !== 2)) collapseGate(w, p, x, y, z, id === B.hollow_frame ? 1 : 2);
  sim.sink.emit({ dim: p.dim, x, y, z, r: 64, not: p.slot }, ['p', BURST.block, x, y, z, id, 0]);
  sim.sink.emit({ dim: p.dim, x, y, z, r: 40, not: p.slot }, ['s', 'break_' + b.sound, 0.9, 1, x + 0.5, y + 0.5, z + 0.5]);
  p.stats.exhaustion += 0.02;
  sim.addFlag('mine:' + b.key);
  const got: string[] = [];
  if (harvest) for (const [k, c, lo, hi] of b.drops) if (rnd() < c) { got.push(k); w.drops.spawn(x + 0.5, y + 0.4, z + 0.5, { k, n: lo + Math.floor(rnd() * (hi - lo + 1)) + (k.endsWith('_ore') ? oreExtra(sim, p, id) : 0) }, undefined, undefined, undefined, 0.25); }
  sim.codex.broke(p, x, y, z, id, got);
  sim.hub.emit('broke', p, id, x, y, z, got);
  return true;
}

export const placeSound = (id: number): string => { const s = BLOCKS[id].sound; return s === 'stone' || s === 'metal' ? 'place' : 'dig_' + s; };

/** Right-click on a block that does something. False when this block does nothing. A door has been toggled by the
 *  client that asks, which played its sound, so only the others hear it. */
export function useBlock(sim: Sim, p: SimPlayer, hit: BlockHit, use: string): boolean {
  const w = sim.realms[p.dim], { x, y, z } = hit, b = p.body, own = { p: p.slot };
  if (STATIONS[use]) { setWindow(sim, p, { mode: 'station', station: STATIONS[use], x, y, z, sold: [] }); return true; }
  if (use.startsWith('forge')) {
    let e = w.getEnt(x, y, z);
    if (!e) e = w.setEnt(x, y, z, 'forge', { s: [null, null, null], burn: 0, burnMax: 0, prog: 0, need: 0, level: +use.slice(5), rev: 0 });
    if (e) { setWindow(sim, p, { mode: 'forge', x, y, z, sold: [] }); announce(sim, p, { t: 'open', mode: 'forge' }); }
    return true;
  }
  if (use.startsWith('bench')) {
    // docs/rpg/DESIGN.md 3.2: the entity is made when the bench is placed, or at the first use of a Sealed Bench the generator laid
    const e = benchEnt(w, x, y, z, BLOCKS[w.getBlock(x, y, z)].key);
    // a spent bench takes its own great remains for twelve more workings
    if (e && e.kind === 'bench' && benchRenew(sim, p, w, e, BLOCKS[w.getBlock(x, y, z)].key)) return true;
    if (e && e.kind === 'bench' && e.data.s) { setWindow(sim, p, { mode: 'bench', x, y, z, sold: [] }); announce(sim, p, { t: 'open', mode: 'bench' }); }
    return true;
  }
  if (use === 'fitted') return fittedUse(sim, p, x, y, z);
  // docs/rpg/DESIGN.md 6.6, 5.5: an empty hand on a fire burns lees there; on a nest or an altar it is what an ask listens for
  const bare = !p.inv.held();
  if (use === 'burn') return bare && burnLees(sim, p, x, y, z);
  if (bare && (use === 'nest' || use.startsWith('altar'))) sim.hub.emit('bareUse', p, use, x, y, z);
  if (use === 'nest') return bare;
  if (use === 'chest') {
    let e = w.getEnt(x, y, z);
    if (!e) e = w.setEnt(x, y, z, 'chest', { s: null, loot: null });
    if (!e) return true;
    // docs/rpg/DESIGN.md 9.5, 3.2: a store chest deals this opener's share; what lay long in it settles
    storeChest(sim, p, w, x, y, z, e);
    settle(sim, p, w, x, y, z, e);
    const old = sim.codex.oldChest(w, x, y, z, e.data.s ? null : e.data.loot);
    if (!e.data.s) { e.data.s = new Array(27).fill(null); if (e.data.loot) rollLoot(sim, p, e.data.loot).forEach((it, i) => { e!.data.s[(i * 5 + 3) % 27] = it; if (old) OLD.set(it, old); }); e.data.loot = null; }
    if (old) sim.codex.chestOpened(old);
    w.touchEnt(e);
    setWindow(sim, p, { mode: 'chest', x, y, z, sold: [] }); announce(sim, p, { t: 'open', mode: 'chest' });
    return true;
  }
  if (use === 'crate') { breakBlock(sim, p, x, y, z, hit.id); return true; }
  if (use === 'bed') { useBed(sim, p, x, y, z); return true; }
  if (use === 'guestbed') { tell(sim, p, sim.npcs.status(x, y, z, p.dim), '#8fd0ff'); return true; }
  if (use === 'door') {
    const swap: Record<string, string> = { door_x: 'door_x_open', door_x_open: 'door_x', door_z: 'door_z_open', door_z_open: 'door_z' }, to = B[swap[BLOCKS[hit.id].key]];
    for (const dy of [-1, 1]) if (w.getBlock(x, y + dy, z) === hit.id) w.setBlock(x, y + dy, z, to, true);
    w.setBlock(x, y, z, to, true);
    sim.sink.emit({ dim: p.dim, x, y, z, r: 40, not: p.slot }, ['s', 'door', 1, 1, x + 0.5, y + 0.5, z + 0.5]);
    return true;
  }
  if (use === 'berries') {
    w.setBlock(x, y, z, B.berry_bush_empty); w.drops.spawn(x + 0.5, y + 0.6, z + 0.5, { k: 'berries', n: 1 + Math.floor(sim.rnd() * 3) }); sim.sink.emit(own, ['s', 'dig_leaf', 1, 1]);
    return true;
  }
  if (use === 'whetstone') return useWhetstone(sim, p, x, y, z);
  if (use === 'pylon') return usePylon(sim, p, x, y, z);
  if (use === 'pedestal') return usePedestal(sim, p, x, y, z);
  if (use === 'seam_beacon') return useSeamBeacon(sim, p, x, y, z);
  if (use === 'trial_altar') return useTrialAltar(sim, p, x, y, z);
  if (use === 'zipline') {
    const posts = (sim.shared.ziplines ??= []);
    ziplinePlaced(posts, p.dim, x, y, z);
    const ride = startZiplineRide(posts, p.dim, x, y, z, -Math.sin(p.body.yaw), -Math.cos(p.body.yaw));
    if (!ride) return false;
    p.zipEndTick = sim.tick + Math.ceil((ride.len / ZIPLINE_SPEED) * 60) + 45;
    p.speedBudget = Math.max(p.speedBudget, ZIPLINE_SPEED * 1.5);
    p.fallPeak = ride.by;
    sim.sink.emit({ p: p.slot }, ['zr', ride.ax, ride.ay, ride.az, ride.bx, ride.by, ride.bz]);
    w.burst(BURST.puff, x + 0.5, y + 1.35, z + 0.5, 14, 0x6ce8ff);
    w.sound('zipline_latch', 0.85, 1, x + 0.5, y + 1.35, z + 0.5);
    return true;
  }
  if (use.startsWith('altar')) { if (!altarUse(sim, p, +use.slice(5), x, y, z)) trySummon(sim, p, +use.slice(5), x, y, z); return true; }
  return false;
}
/** Offer the held summoning item at altar `n`. */
export function trySummon(sim: Sim, p: SimPlayer, n: number, x: number, y: number, z: number): void {
  const w = sim.realms[p.dim], boss = BOSSES[n - 1], it = p.inv.held(), all = { dim: p.dim };
  if (w.mobs.boss()) return;
  // docs/rpg/DESIGN.md 11.2: no bait at a held altar
  if (baitRefused(w, x, y, z)) return;
  if (!it || item(it.k).use !== 'summon' + n) { const need = [...ITEMS.values()].find((q) => q.use === 'summon' + n); const name = need?.name ?? 'summoning item'; tell(sim, p, tx('eight.line:altar_waits', { a: article(name), item: name }), '#ffd9a0'); return; }
  if (n === 7 && !sim.isNight()) { tell(sim, p, tx('eight.line:night_only'), '#ffd9a0'); return; }
  if (p.dim === 0 && sim.events.active) sim.events.end(false);
  const offering = it.k;
  // a full creature pool refuses the animal, and then the offering stays in the hand
  const m = w.mobs.spawn(boss.key, x + 0.5, y + (boss.boss!.move === 'walk' ? 1.2 : 5), z + 6.5);
  if (!m) return;
  p.inv.consumeHeld();
  sim.hub.emit('bait', p, n);
  m.boss!.altar = [x, y, z];
  bossSummoned(w, m, p, offering);
  if (boss.key === 'b_regent') for (const q of w.players) { const h = q.inv.held(); if (active(q) && h?.k === 'storm_plume' && Math.hypot(q.body.x - x - 0.5, q.body.y - y - 1.2, q.body.z - z - 0.5) <= 16 && inSight(w, q, x + 0.5, y + 1.2, z + 0.5)) { sim.codex.eightOnce('b_regent'); break; } }
  sim.sink.emit(all, ['n', boss.name, boss.boss!.intro, '#ffb86a']);
  sim.sink.emit(all, ['s', 'roar', 1, boss.voice ?? 0.3]); sim.sink.emit(all, ['s', 'bell', 0.7, 1]); sim.sink.emit(all, ['k', 0.5]);
  w.burst(BURST.bossSummon, x + 0.5, y + 1.2, z + 0.5, defIndex(boss));
}
/** Right-click on a townsperson: open their shop. */
export function talk(sim: Sim, p: SimPlayer, mobId: number): boolean {
  const m = sim.realms[p.dim].mobs.byId(mobId), n = m ? npcOf(m.def.key) : undefined;
  if (!m || !n) return false;
  m.talk = TALK_HOLD;
  // a line said once for the crew is marked as said and sent with the shop, since the flag reaches the clients only at the step's end
  const said = folkOccasion(n.key, sim.flags, sim.shared.events.a, sim.isNight());
  setWindow(sim, p, { mode: 'shop', npc: n.key, mob: m.id, sold: [] });
  announce(sim, p, said?.told ? { t: 'open', mode: 'shop', npc: n.key, said: said.id } : { t: 'open', mode: 'shop', npc: n.key });
  if (said?.told) sim.addFlag(said.told);
  // docs/rpg/DESIGN.md 7.2, 7.5: what the house says of an unsupplied night or of the draw near the beds, as speech
  const tl = turnLine(sim, n.key);
  if (tl) tell(sim, p, tx(tl), '#d8c8a0');
  return true;
}

/** Eat, drink or apply the consumable in `slot`. 0: nothing happened, 1: a salve is still on cooldown, 2: used. */
export function consume(sim: Sim, p: SimPlayer, slot: number): number {
  const inv = p.inv, st = p.stats, b = p.body, it = inv.slots[slot], d = it ? item(it.k) : null;
  if (!it || !d) return 0;
  const [dx, , dz] = dirOf(p), arm = st.mana, prevMaxHp = st.maxHp;
  if (d.heal && !d.food) { if (st.salveCd > 0) return 1; st.salveCd = 9; }
  else if (d.food && st.hunger >= 20 && !d.heal && !d.restoreMana) return 0;
  if (d.food) { st.hunger = Math.min(20, st.hunger + d.food); if (d.food >= 8) st.buffs.set('fed', 120); }
  if (d.heal) { st.heal(d.heal); sim.sink.emit({ p: p.slot }, ['f', b.x + dx, b.y + 1.6, b.z + dz, '+' + d.heal, '#7fd66b', false]); }
  if (d.restoreMana) st.mana = Math.min(st.maxMana, st.mana + d.restoreMana);
  if (d.buff) st.buffs.set(d.buff[0], d.buff[1]);
  // docs/rpg/DESIGN.md 2.3: a tonic drunk under half arm overdrives it; a Greater Salve clears spore
  drank(sim, p, it.k, arm);
  if (--it.n <= 0) inv.slots[slot] = null;
  inv.touch(); st.recompute(inv);
  if (d.buff && st.maxHp > prevMaxHp) st.hp = Math.min(st.maxHp, st.hp + (st.maxHp - prevMaxHp));
  sim.sink.emit({ dim: p.dim, x: b.x, y: b.y, z: b.z, r: 40, not: p.slot }, ['s', d.food ? 'eat' : 'drink', 1, 1, b.x, b.y + b.eye, b.z]);
  return 2;
}

/** A melee blow on creature `mobId`, struck along (dx, dz). */
export function attack(sim: Sim, p: SimPlayer, mobId: number, dx: number, dz: number): boolean {
  const realm = sim.realms[p.dim], mobs = realm.mobs, m = mobs.byId(mobId), st = p.stats, it = p.inv.held(), wpn = it ? item(it.k).weapon : undefined;
  if (!m || st.dead) { sim.refused.atk++; return false; }
  p.swingSeq++;
  // 3-hit melee combo cadence: consecutive strikes within 1.4s (84 ticks) build to a 1.25x finisher on beat 3
  const step = sim.tick - p.comboTick <= 84 ? ((p.comboStep + 1) % 3) as 0 | 1 | 2 : 0;
  p.comboStep = step; p.comboTick = sim.tick;
  const finisher = step === 2 && !!wpn;
  const wev = activeWorldEventBuffs(sim, p.dim);
  const el = it ? elementOfWeapon(it.k) : null;
  const isEmberOrAerial = el === 'ember' || !p.grounded || p.gliding;
  const crit = sim.rnd() < st.d.crit + (wev?.critChanceBonus ?? 0);
  const def = it ? item(it.k) : null;
  const critMul = crit ? 2 * (wev?.critDmgMult ?? 1) * st.flasks.critDmgMul : 1;
  const emberAirMul = isEmberOrAerial && wev ? wev.emberDmgMult : 1;
  const airFlaskMul = !p.grounded || p.gliding ? st.flasks.airDmgMul : 1;
  const dmg = (wpn?.dmg ?? 2) * st.dmgMult('melee') * critMul * emberAirMul * airFlaskMul * (finisher ? 1.25 : 1) * (0.92 + sim.rnd() * 0.16) * skillMult(p, m);
  const knock = (wpn?.knock ?? 3) * (finisher ? 1.35 : 1);
  meleeBlow(sim, p, m);
  const harm = weaponHarm(def), tool = def?.tool?.kind ?? null;
  mobs.hurt(m, dmg, dx, dz, knock, crit, p, null, harm, tool);
  const leech = st.leechRate(0.06);
  if (leech > 0 && !st.dead) { st.heal(Math.max(1, Math.min(st.lifesteal && st.trophyAura.lifeLeech > 0 ? 8 : 6, Math.round(dmg * leech)))); p.statsDirty = true; }
  if (finisher) {
    realm.burst(BURST.puff, m.x, m.y + m.h * 0.6, m.z, 10, 0xffe27a);
    realm.sound('slash_finisher', 0.85, 1.05, m.x, m.y + m.h * 0.6, m.z);
    // Armor Set Active Proc: Melee Plate Bastion Shockwave on Beat-3 Finisher
    if (sim.tick >= p.setProcCdTick) {
      const sp = activeSetProc(st.sets);
      if (sp?.kind === 'bastion_shock') {
        const ev = evalBastionShock(sp, (wpn?.dmg ?? 12) * st.dmgMult('melee'), st.d.def, 'finisher');
        p.setProcCdTick = sim.tick + Math.round(ev.cd * 60);
        for (let i = 0; i < mobs.hi; i++) {
          const q = mobs.list[i];
          if (!q.active || q === m || !q.def.hostile) continue;
          const qx = q.x - m.x, qz = q.z - m.z;
          if (Math.hypot(qx, q.y - m.y, qz) <= ev.radius) mobs.hurt(q, ev.dmg, qx || 0.1, qz, ev.knock, false, p, null, 'weight');
        }
        st.buffs.set('fortify', Math.max(st.buffs.get('fortify') ?? 0, ev.fortifySec));
        st.recompute(p.inv); p.statsDirty = true;
        realm.burst(BURST.puff, m.x, m.y + m.h * 0.5, m.z, 20, 0xffc864);
        realm.sound('set_proc', 0.8, 1.05, m.x, m.y + m.h * 0.5, m.z);
      }
    }
  }
  if (m.active) meleeAfter(sim, p, m);
  const arch = archetypeOf(it?.k);
  if (arch) {
    // Melee cleave: arcs around the struck target hitting nearby hostiles
    if (arch.cleaveR && arch.cleaveMul && arch.cleaveMax) {
      let extra = 0;
      for (let i = 0; i < mobs.hi && extra < arch.cleaveMax; i++) {
        const q = mobs.list[i];
        if (!q.active || q === m || !q.def.hostile) continue;
        if (Math.hypot(q.x - m.x, q.y - m.y, q.z - m.z) <= arch.cleaveR) {
          mobs.hurt(q, dmg * arch.cleaveMul, dx, dz, (wpn?.knock ?? 3) * 0.7, crit, p, null, harm, tool);
          extra++;
        }
      }
    }
    // Summoner command whip mark: focuses all active minions onto the struck foe with bonus damage
    if (arch.mark && m.active && m.def.hostile) {
      m.markBy = p.id; m.markT = arch.mark.sec; m.markBonus = arch.mark.bonus;
      if (arch.mark.heal) { st.heal(arch.mark.heal); p.statsDirty = true; }
      realm.burst(BURST.puff, m.x, m.y + m.h * 0.65, m.z, 12, arch.mark.color);
      realm.sound('whip', 0.85, 1.05, m.x, m.y + m.h * 0.6, m.z);
      // Armor Set Active Proc: Summon Harness Pack Blitz on command whip strike
      if (sim.tick >= p.setProcCdTick) {
        const sp = activeSetProc(st.sets);
        if (sp?.kind === 'pack_blitz') {
          let count = 0;
          for (let i = 0; i < mobs.hi; i++) {
            const q = mobs.list[i];
            if (q.active && q.def.ai === 'minion' && q.owner === p.id) count++;
          }
          const ev = evalPackBlitz(sp, count);
          if (ev.trigger) {
            p.setProcCdTick = sim.tick + Math.round(ev.cd * 60);
            if (ev.healHp > 0) { st.heal(ev.healHp); p.statsDirty = true; }
            for (let i = 0; i < mobs.hi; i++) {
              const q = mobs.list[i];
              if (!q.active || q.def.ai !== 'minion' || q.owner !== p.id) continue;
              const ddx = m.x - q.x, ddz = m.z - q.z, dl = Math.hypot(ddx, ddz) || 1;
              q.vx = (ddx / dl) * 7.5 * ev.speedMult;
              q.vz = (ddz / dl) * 7.5 * ev.speedMult;
              realm.burst(BURST.puff, q.x, q.y + 0.5, q.z, 8, 0x8ef8b0);
            }
            m.markBonus = Math.max(m.markBonus, ev.minionDmgMult - 1);
            realm.sound('set_proc', 0.8, 1.25, m.x, m.y + m.h * 0.6, m.z);
          }
        }
      }
    }
    // Signature melee wave (splinters, Seam-Breaker fissure orb, Solstice twin solar stars)
    if (arch.wave && !realm.proj.full) {
      const wv = arch.wave, b = p.body, [lx, ly, lz] = dirOf(p);
      const baseYaw = Math.atan2(lx, lz), n = wv.count;
      for (let i = 0; i < n; i++) {
        const off = n > 1 ? ((i / (n - 1)) - 0.5) * wv.spread : 0;
        const ay = baseYaw + off, cp = Math.cos(b.pitch);
        const vx = Math.sin(ay) * cp, vy = ly * 0.65, vz = Math.cos(ay) * cp;
        realm.proj.fire(wv.proj, b.x + vx * 0.6, b.y + 0.85, b.z + vz * 0.6, vx, vy, vz, dmg * wv.dmgMul, p, 0, wv.speed, 'melee', (wpn?.knock ?? 3) * 0.6, crit, 0, 0, 0.3, 1, { looseSec: wv.loose, pierce: wv.pierce, el: it ? elementOfWeapon(it.k) : null });
      }
    }
  }
  sim.sink.emit({ p: p.slot }, ['h', crit]); sim.sink.emit({ p: p.slot }, ['k', crit ? 0.22 : 0.12]);
  if (el && m.active) applyElementalMark(sim, p, m, el, dmg);
  if (wev && m.active) applyWorldEventHit(sim, p, m, dmg, crit, isEmberOrAerial);
  gainConcerto(sim, p, finisher ? 22 : 14);
  const resMul = (1 + awakeningBonusesOf(p).resRate) * (wev?.resonanceGainMult ?? 1) * st.resGainMul();
  const rg = gainResonance(p.resCharge, (finisher ? 20 : 12) * resMul);
  p.resCharge = rg.next;
  sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
  if (rg.justReady) sim.sink.emit({ p: p.slot }, ['s', 'ult_ready', 0.9, 1]);
  st.exhaustion += 0.03;
  return true;
}

/** Rotate a unit direction vector around Y by `ang` radians for multi-shot fan spreads. */
function yawRot(dx: number, dy: number, dz: number, ang: number): [number, number, number] {
  if (ang === 0) return [dx, dy, dz];
  const c = Math.cos(ang), s = Math.sin(ang);
  return [dx * c + dz * s, dy, -dx * s + dz * c];
}

/** Use the held bow, staff or totem from the eye at (ox, oy, oz) along (dx, dy, dz).
 *  0: not a weapon that fires, 1: done, 2: no arrows, 3: not enough mana, 4: the realm's projectile pool is full. */
export function fire(sim: Sim, p: SimPlayer, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, cseq = 0, lead = 0): number {
  const w = sim.realms[p.dim], inv = p.inv, st = p.stats, b = p.body, it = inv.held(), wpn = it ? item(it.k).weapon : undefined, style = wpn?.style ?? 'melee';
  if (!wpn || style === 'melee' || st.dead) { sim.refused.fire++; return 0; }
  // checked before anything is paid: a shot the pool cannot hold would spend its arrow or arm on nothing
  if (style !== 'summon' && it?.k !== 'prism_refractor' && w.proj.full) return 4;
  const wev = activeWorldEventBuffs(sim, p.dim);
  const crit = sim.rnd() < st.d.crit + (wev?.critChanceBonus ?? 0), others = { dim: p.dim, x: b.x, y: b.y, z: b.z, r: 40, not: p.slot };
  const arch = archetypeOf(it?.k);
  const wpnEl = it ? elementOfWeapon(it.k) : null;
  const wevShotMul = (crit ? (wev?.critDmgMult ?? 1) * st.flasks.critDmgMul : 1) * ((wpnEl === 'ember' || !p.grounded || p.gliding) && wev ? wev.emberDmgMult : 1) * (!p.grounded || p.gliding ? st.flasks.airDmgMul : 1);
  const pArch = arch || wpnEl ? { bounces: arch?.bounces, bounceMul: arch?.bounceMul, bounceBoom: arch?.bounceBoom, retT: arch?.boomerang, homing: arch?.homing, split: arch?.split, yank: arch?.yank, vortex: arch?.vortex, chain: arch?.chain, el: wpnEl } : undefined;
  if (style === 'ranged') {
    let extra = 0, burn = 0;
    const mod = shotMods(p, 'ranged');
    if (wpn.ammo !== false) {
      const slot = inv.findTagged('arrow');
      if (slot < 0) return 2;
      const a = inv.slots[slot]!;
      extra = item(a.k).ammoDmg ?? 0;
      // a Jalit arrow burns what it strikes (6.7); Pitch sets any arrow burning with coal from the pack (1.2 r6a)
      burn = a.k === 'ember_arrow' ? extra : pitch(sim, p, extra);
      if (!keepAmmo(sim, p)) { if (--a.n <= 0) inv.slots[slot] = null; inv.touch(); }
    }
    const kind = wpn.proj ?? 'arrow';
    const baseDmg = (wpn.dmg + extra) * st.dmgMult('ranged') * (crit ? 2 : 1) * mod.dmg * wevShotMul;
    const speed = wpn.projSpeed === undefined ? undefined : wpn.projSpeed * mod.speed;
    const grav = arch?.boomerang || arch?.homing ? 0 : mod.grav;
    const fan = arch?.fan, count = fan ? fan.count : 1, dMul = fan ? fan.dmgMul : 1;
    for (let i = 0; i < count; i++) {
      const ang = count > 1 ? ((i / (count - 1)) - 0.5) * fan!.spread : 0;
      const [rx, ry, rz] = yawRot(dx, dy + (arch?.boomerang ? 0 : 0.02), dz, ang);
      w.proj.fire(kind, ox + rx * 0.4, oy - 0.12 + ry * 0.4, oz + rz * 0.4, rx, ry, rz, baseDmg * dMul, p, i === 0 ? cseq : 0, speed, 'ranged', wpn.knock, crit, lead, burn, grav, mod.life, pArch);
    }
    if (it?.k === 'prism_raillance') {
      fireRefractorBeam(sim, p, ox, oy - 0.12, oz, dx, dy, dz, baseDmg * 0.5, { color: 0xf6a0f0 });
    }
    // Armor Set Active Proc: Ranged Leather Gale Surge (haste + bonus volley arrow on crit/cadence)
    p.setHitN++;
    const spR = activeSetProc(st.sets);
    if (spR?.kind === 'gale_surge' && sim.tick >= p.setProcCdTick) {
      const ev = evalGaleSurge(spR, crit, p.setHitN);
      if (ev.trigger) {
        p.setProcCdTick = sim.tick + Math.round(ev.cd * 60);
        st.buffs.set('haste', Math.max(st.buffs.get('haste') ?? 0, ev.buffSec));
        st.recompute(inv); p.statsDirty = true;
        if (ev.twinVolley && !w.proj.full) {
          const [rx, ry, rz] = yawRot(dx, dy + 0.02, dz, 0.045);
          w.proj.fire(kind, ox + rx * 0.4, oy - 0.1 + ry * 0.4, oz + rz * 0.4, rx, ry, rz, baseDmg * 0.65, p, 0, speed, 'ranged', wpn.knock * 0.5, crit, lead, burn, grav, mod.life, pArch);
        }
        w.burst(BURST.puff, b.x, b.y + 1.1, b.z, 10, 0x9cf0ff);
        sim.sink.emit({ p: p.slot }, ['s', 'set_proc', 0.75, 1.3]);
      }
    }
    sim.sink.emit(others, ['s', 'bow', 1, arch?.boomerang ? 1.35 : 1, ox, oy, oz]);
    const rg = gainResonance(p.resCharge, 10 * (1 + awakeningBonusesOf(p).resRate) * (wev?.resonanceGainMult ?? 1) * st.resGainMul());
    p.resCharge = rg.next;
    sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
    if (rg.justReady) sim.sink.emit({ p: p.slot }, ['s', 'ult_ready', 0.9, 1]);
    p.swingSeq++;
    return 1;
  }
  // 2.3: every working costs more arm for each step of overdrive
  const mod = style === 'magic' ? shotMods(p, 'magic') : null, cost = (wpn.mana ?? 0) * (mod ? mod.mana : 1) * armMul(p);
  // Overdrive (1.2 c4): with the arm too spent, the throw may be paid in life
  if (st.mana < cost && !(style === 'magic' && overdrive(sim, p, cost))) return 3;
  if (st.mana >= cost) st.mana -= cost;
  if (style === 'magic') {
    st.lastThrowT = 0;
    const baseDmg = wpn.dmg * st.dmgMult('magic') * (crit ? 2 : 1) * mod!.dmg * wevShotMul;
    const speed = wpn.projSpeed === undefined ? undefined : wpn.projSpeed * mod!.speed;
    const fan = arch?.fan, count = fan ? fan.count : 1, dMul = fan ? fan.dmgMul : 1;
    if (it?.k === 'prism_refractor') {
      fireRefractorBeam(sim, p, ox, oy - 0.12, oz, dx, dy, dz, baseDmg, { color: 0x6ce8ff });
    } else {
      for (let i = 0; i < count; i++) {
        const ang = count > 1 ? ((i / (count - 1)) - 0.5) * fan!.spread : 0;
        const [rx, ry, rz] = yawRot(dx, dy, dz, ang);
        w.proj.fire(wpn.proj!, ox + rx * 0.5, oy - 0.15 + ry * 0.5, oz + rz * 0.5, rx, ry, rz, baseDmg * dMul, p, i === 0 ? cseq : 0, speed, 'magic', wpn.knock, crit, lead, 0, arch?.homing ? 0 : mod!.grav, mod!.life, pArch);
      }
      if (it?.k === 'prism_star_focus') {
        fireRefractorBeam(sim, p, ox, oy - 0.12, oz, dx, dy, dz, baseDmg * 0.5, { color: 0xffd27a });
      }
    }
    // Starlight Halo Scepter: activates an 8s orbiting 3D crystal blade halo around the caster
    if (arch?.halo) {
      p.haloT = arch.halo.sec; p.haloDmg = baseDmg * arch.halo.dmgMul; p.haloColor = arch.halo.color; p.haloAcc = 0.35;
      w.burst(BURST.puff, b.x, b.y + 1.1, b.z, 18, arch.halo.color);
    }
    // Armor Set Active Proc: Magic Cloth Astral Siphon (Arm restore + bonus seeking star-bolt)
    p.setCastN++;
    const spM = activeSetProc(st.sets);
    if (spM?.kind === 'astral_siphon' && sim.tick >= p.setProcCdTick) {
      const ev = evalAstralSiphon(spM, wpn.dmg * st.dmgMult('magic'), p.setCastN);
      if (ev.trigger) {
        p.setProcCdTick = sim.tick + Math.round(ev.cd * 60);
        st.mana = Math.min(st.maxMana, st.mana + ev.armRestore);
        p.statsDirty = true;
        if (!w.proj.full) {
          w.proj.fire('bolt7', ox + dx * 0.5, oy + 0.15, oz + dz * 0.5, dx, dy + 0.12, dz, ev.seekDmg, p, 0, ev.seekBoltSpeed, 'magic', 2, false, 0, 0, 0, 1.4, { homing: 7.5 });
        }
        w.burst(BURST.puff, b.x, b.y + 1.25, b.z, 12, 0xd8a8ff);
        sim.sink.emit({ p: p.slot }, ['s', 'set_proc', 0.75, 1.45]);
      }
    }
    sim.sink.emit(others, ['s', 'magic', 1, 1, ox, oy, oz]);
  } else {
    const mine = w.mobs.list.filter((m) => m.active && m.def.ai === 'minion' && m.owner === p.id);
    if (mine.length >= st.d.minions) mine.sort((q, r) => q.id - r.id).splice(0, 1).forEach((q) => w.mobs.remove(q));
    const m = w.mobs.spawn(wpn.minion!, b.x + dx, b.y + 1.5, b.z + dz);
    // one fed well at a time: the new one is fed when none still out is, so a summon at the cap keeps it
    if (m) { m.minionDmg = wpn.dmg; m.owner = p.id; minionFormed(p, m, !mine.some((q) => q.fed)); sim.codex.formed(m); sim.sink.emit({ p: p.slot }, ['s', 'summon', 1, 1]); w.burst(BURST.puff, m.x, m.y + 0.3, m.z, 14, m.def.parts[0].c); }
  }
  p.swingSeq++;
  const rgM = gainResonance(p.resCharge, 10 * (1 + awakeningBonusesOf(p).resRate) * (wev?.resonanceGainMult ?? 1) * st.resGainMul());
  p.resCharge = rgM.next;
  sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
  if (rgM.justReady) sim.sink.emit({ p: p.slot }, ['s', 'ult_ready', 0.9, 1]);
  return 1;
}

// ---- what a player's messages ask for (4.3, 4.7, 7.3) ------------------------------------------
// Each handler is given a message `checkC2S` has passed and whose `seq` the host has found in order. A sequenced
// message moves `ackSeq` whatever comes of it, and an `st` follows in the same tick; `edit` and `use` are answered
// with `rej` when they did not take effect.

/** Seconds of cooldown a consumable costs, and a summon (today's `useCd` and the `atkCd` after a summon). */
export const USE_COST = 0.35, SUMMON_COST = 0.6;
/** The cooldown the next swing, shot, cast or summon with the held item sets. */
export function actCost(p: SimPlayer): number {
  const h = p.inv.held(), wpn = h ? item(h.k).weapon : undefined;
  return wpn?.style === 'summon' ? SUMMON_COST : 1 / rules.attackRate(p.inv, p.stats);
}
/** Seconds of digging a break of `bt` must have banked: a little under the break time, for a dig held back on the way. */
export const digNeed = (bt: number): number => Math.max(0, 0.8 * bt - 0.1);
/** One step of an active player's credits: each fills with sim time, up to its surplus over what the next use costs. */
export function tickCredits(p: SimPlayer, dt: number): void {
  p.actCredit = Math.min(p.actCredit + dt, ACT_SURPLUS + actCost(p));
  p.useCredit = Math.min(p.useCredit + dt, ACT_SURPLUS + USE_COST);
  p.digCredit = Math.min(p.digCredit + dt, DIG_SURPLUS + (p.dig ? digNeed(p.dig.bt) : 0));
}
/** A player coming into play holds what one who stood idle would: its client starts with no cooldown, and the time
 *  spent loading is time it could not act in. */
export function fillCredits(p: SimPlayer): void {
  p.actCredit = Math.max(p.actCredit, ACT_SURPLUS + actCost(p));
  p.useCredit = Math.max(p.useCredit, ACT_SURPLUS + USE_COST);
  p.digCredit = Math.max(p.digCredit, DIG_SURPLUS);
}
// what the action did to `stats` (a bed, a buff, a cooldown) goes out right after the `st` that acknowledges it
const acked = (p: SimPlayer, seq: number): void => { p.ackSeq = seq; p.invDirty = true; p.statsDirty = true; };
const live = (p: SimPlayer): boolean => active(p) && !p.stats.dead;
/** The cells as they are, flat (x, y, z, id): what a refused edit sends back. */
function truth(realm: Realm, cells: readonly (readonly [number, number, number])[]): number[] {
  const out: number[] = [];
  for (const [x, y, z] of cells) out.push(x, y, z, realm.getBlock(x, y, z));
  return out;
}
const SIDES: readonly (readonly [number, number, number])[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
/** Does a body's box, drawn in by `s` on every side, overlap the block cell? */
const overlaps = (o: SimPlayer['body'], s: number, x: number, y: number, z: number): boolean =>
  x + 1 > o.x - o.hw + s && x < o.x + o.hw - s && y + 1 > o.y + s && y < o.y + o.h - s && z + 1 > o.z - o.hw + s && z < o.z + o.hw - s;

/** Is a body of the realm (the placer's own box drawn in by BODY_SHRINK, every other by 0.1) or a creature other than
 *  a minion in the block cell? */
function occupied(w: Realm, p: SimPlayer, x: number, y: number, z: number): boolean {
  for (const q of w.players) if (overlaps(q.body, q === p ? rules.BODY_SHRINK : 0.1, x, y, z)) return true;
  for (let i = 0; i < w.mobs.hi; i++) {
    const m = w.mobs.list[i];
    if (m.active && m.def.ai !== 'minion' && x + 1 > m.x - m.hw && x < m.x + m.hw && y + 1 > m.y && y < m.y + m.h && z + 1 > m.z - m.hw && z < m.z + m.hw) return true;
  }
  return false;
}
/** Put the held block into the cell a client named (4.7): the held item makes it; the cell takes it and touches something
 *  that holds it up; no body of the realm is in the way, whatever that player's state (the placer's own box drawn in by
 *  BODY_SHRINK, every other by 0.1); and today's rules for support and for creatures. */
export function placeCell(sim: Sim, p: SimPlayer, x: number, y: number, z: number, id: number): boolean {
  const w = sim.realms[p.dim], b = BLOCKS[id], h = p.inv.held();
  if (!b || !h || item(h.k).block !== id || y < 1 || y > BUILD_MAX) return false;
  const cur = w.getBlock(x, y, z);
  if (!T_REPLACE[cur]) return false;
  // without this a refused placement and an accepted one on top of it would leave a block hanging in the air
  if (cur === 0 || T_LIQUID[cur]) { let held = false; for (const [dx, dy, dz] of SIDES) if (!T_REPLACE[w.getBlock(x + dx, y + dy, z + dz)]) { held = true; break; } if (!held) return false; }
  if (b.support && !(T_SOLID[w.getBlock(x, y - 1, z)] && T_OPAQUE[w.getBlock(x, y - 1, z)])) return false;
  if (b.solid && occupied(w, p, x, y, z)) return false;
  if (!w.setBlock(x, y, z, id)) return false;
  if (!p.modes.creative) p.inv.consumeHeld();
  if (b.use === 'guestbed') { if (p.dim === 0) sim.npcs.addBed(x, y, z); else tell(sim, p, tx('toast:folk_ground'), '#ff9a8a'); }
  if (b.use?.startsWith('bench')) benchPlaced(w, x, y, z, b.key);
  if (id === B.town_pylon) pylonPlaced(sim, p.dim, x, y, z);
  if (id === B.zipline_post) {
    if (ziplinePlaced((sim.shared.ziplines ??= []), p.dim, x, y, z)) sim.sink.emit({ dim: p.dim }, ['zl', 1, x, y, z]);
  }
  sim.addFlag('place:' + b.key);
  sim.fires.placed(p, x, z, id);
  sim.codex.placed(p, x, y, z, id);
  sim.sink.emit({ dim: p.dim, x, y, z, r: 40, not: p.slot }, ['s', placeSound(id), 0.8, 0.9, x + 0.5, y + 0.5, z + 0.5]);
  return true;
}
/** Stand the held door with its foot in the cell, as the block `id` the client chose from where it looked. */
export function placeDoorCell(sim: Sim, p: SimPlayer, x: number, y: number, z: number, id: number): boolean {
  const w = sim.realms[p.dim], h = p.inv.held();
  if (!h || item(h.k).use !== 'door' || (id !== B.door_x && id !== B.door_z) || y < 1 || y + 1 > BUILD_MAX) return false;
  if (!T_REPLACE[w.getBlock(x, y, z)] || !T_REPLACE[w.getBlock(x, y + 1, z)] || !T_SOLID[w.getBlock(x, y - 1, z)]) return false;
  if (occupied(w, p, x, y, z) || occupied(w, p, x, y + 1, z)) return false;
  w.setBlock(x, y, z, id); w.setBlock(x, y + 1, z, id);
  p.inv.consumeHeld(); sim.addFlag('place:door');
  sim.sink.emit({ dim: p.dim, x, y, z, r: 40, not: p.slot }, ['s', 'door', 1, 1, x + 0.5, y + 0.5, z + 0.5]);
  return true;
}

/** `dig`: mining starts on a block, moves to another, or stops. Others within DIG_R hear of it. */
export function onDig(sim: Sim, p: SimPlayer, m: C2SOf<'dig'>): void {
  // a client sends its stop once, and it may arrive after the player went out of play
  if (m.on && !live(p)) return;
  const { x, y, z } = m;
  if (m.on) {
    const id = sim.realms[p.dim].getBlock(x, y, z); p.dig = { x, y, z, id, bt: rules.breakTimeMin(id, p.inv, p.stats, p.modes, sim.realms[p.dim].isLoose(x, y, z)), t0: sim.tick };
    const h = p.inv.held();
    if (id === B.bedrock && h && item(h.k).tool?.kind === 'pick' && inReach(p, x, y, z, 1.5)) sim.codex.struck(p, x, z);
  }
  else p.dig = null;
  sim.sink.emit({ dim: p.dim, x: x + 0.5, y: y + 0.5, z: z + 0.5, r: DIG_R, not: p.slot }, ['dg', p.slot, m.on, x, y, z]);
}
/** The dig the host holds for the player, if any, is over (a stop, death, a lost connection, a journey), and those who
 *  heard it start hear it stop. Called while `p.dim` is still the realm of the dig. */
export function endDig(sim: Sim, p: SimPlayer): void {
  const d = p.dig;
  if (!d) return;
  p.dig = null;
  sim.sink.emit({ dim: p.dim, x: d.x + 0.5, y: d.y + 0.5, z: d.z + 0.5, r: DIG_R, not: p.slot }, ['dg', p.slot, false, d.x, d.y, d.z]);
}
/** `edit`: a break, placement or door the client has already shown. True when it took effect; else `rej` has been sent. */
export function onEdit(sim: Sim, p: SimPlayer, m: C2SOf<'edit'>): boolean {
  acked(p, m.seq);
  const realm = sim.realms[p.dim], { x, y, z, k, id } = m;
  const refuse = (cells: number[]): boolean => { sim.refused.edit++; sim.sink.send(p.slot, { t: 'rej', seq: m.seq, cells }); return false; };
  // the host has no array to read the truth from, or may not act for this player now
  if (!live(p) || y < 1 || y > BUILD_MAX || !realm.ready(x, z)) return refuse([]);
  const door = k === 2 || (k === 0 && !!BLOCKS[id]?.door);
  const cells: [number, number, number][] = k === 2 ? [[x, y, z], [x, y + 1, z]] : door ? [[x, y - 1, z], [x, y, z], [x, y + 1, z]] : [[x, y, z]];
  // docs/rpg/DESIGN.md 1.2 k3b: Quick setting reaches farther for placing
  if (!inReach(p, x, y, z, 1.5 + (k === 1 ? placeReach(p.stats) : 0))) return refuse(truth(realm, cells));
  let done = false;
  if (k === 0) {
    const cur = realm.getBlock(x, y, z), b = BLOCKS[cur];
    if (cur && cur === id && (b.hard >= 0 || p.modes.creative)) {
      let bt = rules.breakTimeMin(id, p.inv, p.stats, p.modes, realm.isLoose(x, y, z));
      const d = p.dig;
      if (d && d.x === x && d.y === y && d.z === z) bt = Math.min(bt, d.bt);
      const need = digNeed(bt);
      if (p.digCredit >= need) { p.digCredit -= need; p.dig = null; done = breakBlock(sim, p, x, y, z, id); }
    }
  } else done = k === 1 ? placeCell(sim, p, x, y, z, id) : placeDoorCell(sim, p, x, y, z, id);
  return done || refuse(truth(realm, cells));
}
/** `use`: a right-click on a block that does something. True when it did; else `rej` has been sent. */
export function onUse(sim: Sim, p: SimPlayer, m: C2SOf<'use'>): boolean {
  acked(p, m.seq);
  const realm = sim.realms[p.dim], { x, y, z } = m;
  const refuse = (cells: number[]): boolean => { sim.sink.send(p.slot, { t: 'rej', seq: m.seq, cells }); return false; };
  if (!live(p) || !realm.ready(x, z)) return refuse([]);
  const cur = realm.getBlock(x, y, z), use = BLOCKS[cur]?.use;
  const cells: [number, number, number][] = BLOCKS[m.id]?.door ? [[x, y - 1, z], [x, y, z], [x, y + 1, z]] : [[x, y, z]];
  if (cur !== m.id || !use || !inReach(p, x, y, z, 1.5) || !useBlock(sim, p, { x, y, z, nx: 0, ny: 0, nz: 0, id: cur }, use)) return refuse(truth(realm, cells));
  return true;
}
/** More than 4 marks on one base character of a chat line; 4 hold any script's vowel signs and accents. */
const CHAT_STACK = /(\p{M}{4})\p{M}+/gu;
/** `chat`: the line as everyone is told it, on one line and no taller than text, or null when nothing is left to say. */
export function chatLine(text: string): string | null {
  const t = text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').replace(CHAT_STACK, '$1').trim();
  return t ? t : null;
}
/** `talk`: open the shop of a townsperson within reach of the eye. */
export function onTalk(sim: Sim, p: SimPlayer, m: C2SOf<'talk'>): boolean {
  if (!live(p)) return false;
  const mob = sim.realms[p.dim].mobs.byId(m.id), [ex, ey, ez] = eyeOf(p);
  if (!mob || mobDist(mob, ex, ey, ez) > TALK_R) return false;
  // a householder on the road does not trade: it says one line of the hour (plan C row 18)
  if (mob.def.key === 'n_walker') {
    const ev = sim.shared.events.a, id = ev === 'raid' || ev === 'ashen' ? 'walker.say:raid' : ev === 'moon' ? 'walker.say:dark' : 'walker.say:dusk', l = txLines(id);
    mob.talk = TALK_HOLD; tell(sim, p, l[Math.floor(sim.rnd() * l.length)], '#d8c8a0');
    return true;
  }
  // docs/rpg/DESIGN.md 6.6: one of a fire's people opens the fire's window, with no goods
  if (mob.camp) {
    if (!fireTalk(sim, p, mob)) return false;
    mob.talk = TALK_HOLD;
    setWindow(sim, p, { mode: 'shop', npc: 'fire', mob: mob.id, sold: [] }); announce(sim, p, { t: 'open', mode: 'shop', npc: 'fire' });
    fireTell(sim, mob);
    return true;
  }
  if (!npcOf(mob.def.key)) return false;
  return talk(sim, p, m.id);
}
/** `item`: a consumable, the recall stone, or a gate kit set on the cell `at`. 0 nothing happened, 1 refused with a reason
 *  the client already knows (a salve still cooling), 2 used. */
export function onItem(sim: Sim, p: SimPlayer, m: C2SOf<'item'>): number {
  acked(p, m.seq);
  if (!live(p)) return 0;
  const it = p.inv.slots[m.slot], d = it ? item(it.k) : null;
  if (!d) return 0;
  if (d.use === 'gate1' || d.use === 'gate2') {
    const at = m.at;
    if (!at || m.slot !== p.inv.sel || !inReach(p, at[0], at[1], at[2], 1.5)) return 0;
    return placeGate(sim, p, at[0], at[1], at[2], !!m.ax) ? 2 : 0;
  }
  if (d.use === 'recall') return recall(sim, p) ? 2 : 0;
  if (d.use === 'blink') { if (m.slot !== p.inv.sel || p.useCredit < USE_COST || !useBlink(sim, p)) return 0; p.useCredit -= USE_COST; return 2; }
  if (d.use === 'warband') {
    if (m.slot !== p.inv.sel || p.useCredit < USE_COST || !summonWarband(sim, p)) return 0;
    p.useCredit -= USE_COST;
    return 2;
  }
  if (d.use === 'sentry' || (d.weapon?.style === 'summon' && m.at)) {
    if (m.slot !== p.inv.sel || p.useCredit < USE_COST) return 0;
    let sx: number, sy: number, sz: number;
    if (m.at) {
      if (!inReach(p, m.at[0], m.at[1], m.at[2], 2.5)) return 0;
      sx = m.at[0] + 0.5; sy = m.at[1]; sz = m.at[2] + 0.5;
    } else {
      const [dx, , dz] = dirOf(p), len = Math.hypot(dx, dz) || 1;
      sx = p.body.x + (dx / len) * 2.5; sy = p.body.y; sz = p.body.z + (dz / len) * 2.5;
    }
    deploySentryTotem(sim, p, sx, sy, sz, { color: d.icon?.a ?? 0x72f0ff });
    p.useCredit -= USE_COST;
    return 2;
  }
  if (d.use === 'skill_scroll') {
    if (p.useCredit < USE_COST) return 0;
    const res = learnActiveSkill(sim, p, it!.k);
    if (!res.ok) return 0;
    p.useCredit -= USE_COST;
    if (!res.already) { it!.n--; if (it!.n <= 0) p.inv.slots[m.slot] = null; p.inv.touch(); }
    const sk = getSkillState(p);
    sim.sink.emit({ p: p.slot }, ['sks', sk.equipped, sk.learned.length, sk.cd]);
    return 2;
  }
  // docs/rpg/DESIGN.md 4.5: the Wire Net and the Sealed Jar, within the use credit
  if (d.use === 'net' || d.use === 'jar') { if (m.slot !== p.inv.sel || p.useCredit < USE_COST || !oldUse(sim, p, it!)) return 0; p.useCredit -= USE_COST; return 2; }
  // docs/rpg/DESIGN.md 2.3: a lit torch held to the wound while sneaking burns spore out
  if (it!.k === 'torch') { if (p.useCredit < USE_COST || !torchWound(sim, p, m.slot)) return 0; p.useCredit -= USE_COST; return 2; }
  if (!(d.food || d.heal || d.restoreMana || d.buff) || p.useCredit < USE_COST) return 0;
  const r = consume(sim, p, m.slot);
  if (r === 2) p.useCredit -= USE_COST;
  return r;
}
/** `atk`: a melee blow the client's ray landed (7.3). Within the action credit and the reach of the blow, judged from the
 *  eye the client just sent; a refusal sends nothing. */
export function onAtk(sim: Sim, p: SimPlayer, m: C2SOf<'atk'>): boolean {
  const refuse = (): boolean => { sim.refused.atk++; return false; };
  if (!live(p)) return refuse();
  const h = p.inv.held(), wpn = h ? item(h.k).weapon : undefined, mob = sim.realms[p.dim].mobs.byId(m.id);
  if ((wpn && wpn.style !== 'melee') || !mob || mob.def.ai === 'npc' || mob.def.ai === 'minion') return refuse();
  const cost = actCost(p), [ex, ey, ez] = eyeOf(p);
  if (p.actCredit < cost) return refuse();
  const v = Math.min(20, Math.max(Math.hypot(mob.vx, mob.vy, mob.vz), mob.def.speed));
  if (mobDist(mob, ex, ey, ez) > (wpn?.reach ?? 3.3) + p.stats.d.reach * 0.5 + 1.0 + v * (p.rtt / 2 + 0.15)) return refuse();
  p.actCredit -= cost;
  return attack(sim, p, m.id, m.d[0], m.d[2]);
}
/** `fire`: a shot, cast or summon with the held weapon (7.3). From the client's eye when that is within 2 blocks of the
 *  stored one, flown ahead by half the round trip. Returns as `fire` does; 0 also for a refusal. */
export function onFire(sim: Sim, p: SimPlayer, m: C2SOf<'fire'>): number {
  acked(p, m.seq);
  const refuse = (): number => { sim.refused.fire++; return 0; };
  if (!live(p)) return refuse();
  const h = p.inv.held(), wpn = h ? item(h.k).weapon : undefined;
  if (!wpn || wpn.style === 'melee') return refuse();
  const cost = actCost(p), [dx, dy, dz] = m.d, l = Math.hypot(dx, dy, dz), e = eyeOf(p), o = m.o;
  if (p.actCredit < cost || l < 0.5) return refuse();
  const at = Math.hypot(o[0] - e[0], o[1] - e[1], o[2] - e[2]) <= 2 ? o : e;
  const r = fire(sim, p, at[0], at[1], at[2], dx / l, dy / l, dz / l, m.seq, Math.min(p.rtt / 2, 0.15));
  if (r === 1) p.actCredit -= cost; else sim.refused.fire++;
  return r;
}
/** `op`: its fields beside `t` and `seq` are the op. */
export function onOp(sim: Sim, p: SimPlayer, m: C2SOf<'op'>): OpResult {
  const { t: _t, seq, ...op } = m;
  // the client lets its box go when this close is acknowledged, so a window opened again after it is news, whatever it holds
  if (op.o === 'close') { const s = SENT.get(p); if (s) s.box = 'closed'; }
  const res = invOp(sim, p, seq, op as InvOp);
  if (op.o === 'sel' && live(p)) {
    const held = p.inv.held();
    if (held && item(held.k).weapon) {
      const [dx, dy, dz] = dirOf(p);
      onWeaponSwap(sim, p, held.k, dx, dy, dz);
    }
  }
  return res;
}
