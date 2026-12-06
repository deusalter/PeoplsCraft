// Asks: bounties and side tasks (docs/rpg/DESIGN.md 5). One list for the crew in `shared.asks`, at most one ask for
// each townsperson; things to bring leave one pack by the op `give`, everything else is met by the act itself on the host.
import {
  ALTAR2_DAYS, ASKS, BOUNTY_ELDERS, ELDER_R, FIXED_COUNT, FLOOR_R, FUEL_N, FUEL_R, GROUND_ALTARS, LAPSED, MET, NEST_R, OPEN,
  RUST_GRADE, SAND_R, STOCK_ALONE, STOCK_FOOD, STOCK_MAX, STOCK_MIN, STOCK_TORCH, TOLD, type AskTemplate, askXp, elderCoins,
  grownCoins, grownCount,
} from '../data/asks';
import { B } from '../data/blocks';
import { item, itemRarity, TIERS } from '../data/items';
import { MOBS, type MobDef } from '../data/mobs';
import { NPCS } from '../data/npcs';
import { SMELTS } from '../data/recipes';
import { tx } from '../core/text';
import { hashInt, mulberry32 } from '../core/noise';
import type { AskWire } from '../net/protocol';
import { elderSites, ruinNest } from '../world/gen/elders';
import { dungeonRooms, locate, regionsNear, structAt, structRow, villageHouses } from '../world/gen/structures';
import { INV_SIZE } from './inventory';
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import { seenFires } from './known';
import { owe, toMail } from './loot';
import { active, gainXp, type SimPlayer } from './player';
import type { Ask } from './rpgstate';
import type { Sim } from './sim';
import { askMove } from './standing';
import { storesNear } from './stores';

type Place = { dim: number; x: number; y: number; z: number; item?: string; n?: number; c?: number };
type Home = { x: number; y: number; z: number };

const day = (sim: Sim): number => Math.floor(sim.shared.clock);
const npcIndex = (key: string): number => NPCS.findIndex((n) => n.key === key);
const tpl = (a: Ask): AskTemplate => ASKS[a.t];
const list = (sim: Sim): Ask[] => (sim.shared.asks ??= []);
const homeOf = (sim: Sim, npc: string): Home | null => sim.shared.homes.find((h) => h.npc === npc) ?? null;
const d2 = (ax: number, az: number, bx: number, bz: number): number => (ax - bx) ** 2 + (az - bz) ** 2;
const same = (a: { x: number; y: number; z: number }, x: number, y: number, z: number): boolean => a.x === x && a.y === y && a.z === z;

// ---- the op `give` (5.5): pure over the pack and the open asks, the same on host and client

/** The open ask of asker `a` (an index into NPCS) in `ctx.asks`, which holds the host's `Ask` records or the client's
 *  `AskWire` mirror. */
function askOf(asks: readonly unknown[] | undefined, a: number): { t: number; st: number; n: number; c: number; item: string } | null {
  for (const v of asks ?? []) {
    if (Array.isArray(v)) { const w = v as AskWire; if (w[0] === a) return { t: w[1], st: w[2], n: w[7], c: w[8], item: w[6] }; }
    else if (v && typeof v === 'object') { const o = v as Ask; if (o.a === NPCS[a]?.key) return { t: o.t, st: o.st, n: o.n, c: o.c, item: o.item ?? '' }; }
  }
  return null;
}
/** What a bring ask takes: [item, count][], or for `rust` the slot of the trinket it takes. */
export function bringList(t: AskTemplate, n: number, it: string): [string, number][] {
  if (t.id === 'ore') return [[it, n]];
  return (t.bring ?? []).map(([k]) => [k, n]);
}
/** The first trinket of grade 2 or more in the pack, which `rust` takes. */
export function rustSlot(s: OpState): number {
  for (let i = 0; i < INV_SIZE; i++) { const it = s.inv.slots[i]; if (it && item(it.k).acc && itemRarity(it) >= RUST_GRADE) return i; }
  return -1;
}
const no = (): OpResult => ({ ok: false, snd: 'error' });
/** The op `give` for askers 0..7 (5.5). */
export function giveOp(s: OpState, op: Extract<InvOp, { o: 'give' }>, ctx: OpCtx): OpResult {
  const npc = NPCS[op.a];
  if (!npc || s.window?.mode !== 'shop' || s.window.npc !== npc.key || s.window.covered) return no();
  const a = askOf(ctx.asks, op.a), t = a ? ASKS[a.t] : undefined;
  if (!a || !t || t.kind !== 'bring' || a.st !== OPEN) return no();
  const inv = s.inv;
  if (t.id === 'rust') {
    const i = rustSlot(s);
    if (i < 0) return no();
    inv.slots[i] = null;
  } else {
    const want = bringList(t, a.n, a.item);
    if (want.some(([k, n]) => !k || inv.count(k) < n)) return no();
    for (const [k, n] of want) inv.remove(k, n);
  }
  inv.coins += a.c; inv.touch();
  ctx.paid?.(op.a);
  return { ok: true, snd: 'buy' };
}

// ---- where an ask is, from the seed

/** The origin of the nearest row `key` to (x, z), with its region, within `r`. */
function nearestRow(sim: Sim, key: string, x: number, z: number, r: number, ok: (o: [number, number, number], rx: number, rz: number) => boolean = () => true): { o: [number, number, number]; rx: number; rz: number } | null {
  const t = structRow(key);
  if (!t) return null;
  let best: { o: [number, number, number]; rx: number; rz: number } | null = null, bd = r * r;
  regionsNear(t, x, z, r, (rx, rz) => {
    const o = structAt(t, rx, rz, sim.seed, sim.climate, sim.gen);
    if (!o) return false;
    const d = d2(o[0], o[2], x, z);
    if (d <= bd && ok(o, rx, rz)) { bd = d; best = { o, rx, rz }; }
    return false;
  });
  return best;
}
/** The cell of the nest a ruin of region (rx, rz) laid, or null where it laid none. */
export function ruinNestCell(o: [number, number, number], rx: number, rz: number, seed: number, gen: number): [number, number, number] | null {
  return ruinNest(rx, rz, seed) ? [o[0] + 2, gen >= 2 ? o[1] - 1 : o[1] + 1, o[2] + 2] : null;
}
/** The nests a sealed store of region (rx, rz) laid, as its build lays them. */
export function storeNestCells(o: [number, number, number], rx: number, rz: number, seed: number, gen: number): [number, number, number][] {
  const t = structRow('dungeon')!, mids = dungeonRooms(o[0], o[2], mulberry32(hashInt(rx, t.salt, rz, seed))), n = mids.length, out: [number, number, number][] = [];
  mids.forEach(([cx, cz], i) => {
    if (i === n - 1 || (gen >= 3 && i === n - 2)) return;
    if (i > 0 || n < (gen >= 2 ? 5 : 4)) out.push([cx, o[1], cz]);
  });
  return out;
}
/** A nest still stands at the cell, as far as the host can tell: an unloaded chunk is taken as built. */
const nestStands = (sim: Sim, c: [number, number, number]): boolean => !sim.realms[0].ready(c[0], c[2]) || sim.realms[0].getBlock(c[0], c[1], c[2]) === B.brood_nest;
/** The nearest nest to home within `NEST_R` that still stands: in a ruin, or for `stores` also in a sealed store. */
function nearestNest(sim: Sim, h: Home, stores: boolean): [number, number, number] | null {
  let best: [number, number, number] | null = null, bd = NEST_R * NEST_R;
  const take = (c: [number, number, number] | null): void => { if (c && d2(c[0], c[2], h.x, h.z) <= bd && nestStands(sim, c)) { bd = d2(c[0], c[2], h.x, h.z); best = c; } };
  for (const key of stores ? ['ruin', 'dungeon'] : ['ruin']) {
    const t = structRow(key);
    if (!t) continue;
    regionsNear(t, h.x, h.z, NEST_R, (rx, rz) => {
      const o = structAt(t, rx, rz, sim.seed, sim.climate, sim.gen);
      if (!o) return false;
      if (key === 'ruin') take(ruinNestCell(o, rx, rz, sim.seed, sim.gen));
      else for (const c of storeNestCells(o, rx, rz, sim.seed, sim.gen)) take(c);
      return false;
    });
  }
  return best;
}
/** The altar of the living ground of kind `n` nearest (x, z): its row's origin. */
function altarNear(sim: Sim, n: number, x: number, z: number): Place | null {
  const o = locate('arena' + n, x, z, sim.seed, sim.climate, sim.gen);
  return o ? { dim: 0, x: o[0], y: o[1], z: o[2], item: 'altar' + n } : null;
}
/** The seen fire (5.2) nearest (x, z): [x, z] of its ring's origin. */
function seenFire(sim: Sim, x: number, z: number): [number, number] | null {
  let best: [number, number] | null = null, bd = Infinity;
  for (const f of seenFires(sim.known, sim.seed, sim.climate, sim.gen)) { const d = d2(f[0], f[1], x, z); if (d < bd) { bd = d; best = f; } }
  return best;
}
/** The Sand Store nearest the fire at (fx, fz) whose chest the crew has not opened: the cell of its first chest. */
function sandStore(sim: Sim, fx: number, fz: number): Place | null {
  let best: Place | null = null, bd = Infinity;
  for (const s of storesNear(sim, 0, fx, fz, SAND_R)) {
    if (s.plan.kind !== 'sand_store' || !s.plan.chests.length || sim.shared.stores?.[s.key]?.o === 1) continue;
    const c = s.plan.chests[0], d = d2(c[0], c[2], fx, fz);
    if (d < bd) { bd = d; best = { dim: 0, x: c[0], y: c[1], z: c[2] }; }
  }
  return best;
}
/** The site key of an older animal's site at (x, z). */
function siteAt(sim: Sim, kind: string, x: number, z: number): string | null {
  return elderSites(kind, 0, x, z, 2, sim.seed, sim.climate, sim.gen).find((s) => s[0] === x && s[2] === z)?.[3] ?? null;
}

/** Each template's condition (5.2, the column "Offered when"): where the ask is, or null when it is not offered. */
const OFFERED: Record<string, (sim: Sim, h: Home) => Place | null> = {
  always: (_sim, h) => ({ dim: 0, x: h.x, y: h.y, z: h.z }),
  stock(sim, h) {
    const lone = (x: number, z: number): boolean => !sim.shared.homes.some((q) => q.npc && d2(q.x, q.z, x, z) <= STOCK_ALONE * STOCK_ALONE);
    const v = nearestRow(sim, 'village', h.x, h.z, STOCK_MAX, (o) => d2(o[0], o[2], h.x, h.z) >= STOCK_MIN * STOCK_MIN && lone(o[0], o[2]));
    return v ? { dim: 0, x: v.o[0], y: v.o[1], z: v.o[2] } : null;
  },
  nest(sim, h) { const c = nearestNest(sim, h, false); return c ? { dim: 0, x: c[0], y: c[1], z: c[2] } : null; },
  floor(sim, h) {
    const n = GROUND_ALTARS.find((k) => !sim.flags.has('boss:' + k));
    return n === undefined ? null : altarNear(sim, n, h.x, h.z);
  },
  elder(sim, h) {
    let best: Place | null = null, bd = Infinity;
    for (const k of BOUNTY_ELDERS) {
      const d = MOBS.get(k), e = d?.elder;
      if (!d || !e || (e.need && !sim.flags.has(e.need))) continue;
      for (const [x, y, z, site] of elderSites(k, 0, h.x, h.z, ELDER_R, sim.seed, sim.climate, sim.gen)) {
        // Mahakaddam's site in the Mud Store is in a store, where no born person goes
        if (k === 'elder_lurker' && site.endsWith('s')) continue;
        if (sim.elders.isGone(site, e.sort)) continue;
        const q = d2(x, z, h.x, h.z);
        if (q < bd) { bd = q; best = { dim: 0, x, y, z, item: k, c: elderCoins(sim.difficulty()) }; }
      }
    }
    return best;
  },
  ore(sim) {
    for (let i = TIERS.length - 1; i >= 4; i--) {
      if (!sim.flags.has('smelt:' + TIERS[i].mat)) continue;
      const s = SMELTS.find((r) => r.out === TIERS[i].mat);
      if (s) return { dim: 0, x: 0, y: 0, z: 0, item: s.in, n: 8, c: 25 * i };
    }
    return null;
  },
  fresh(sim, h) {
    const k = sim.shared.stones?.[1]?.killed;
    return k !== undefined && k >= day(sim) - 1 ? OFFERED.always(sim, h) : null;
  },
  caps: (sim, h) => (sim.flags.has('dim:1') ? OFFERED.always(sim, h) : null),
  lines(sim, h) {
    const n = GROUND_ALTARS.find((k) => !sim.flags.has('ask:lines.' + k));
    return n === undefined ? null : altarNear(sim, n, h.x, h.z);
  },
  breed(sim, h) { const c = nearestNest(sim, h, true); return c ? { dim: 0, x: c[0], y: c[1], z: c[2] } : null; },
  sandstore(sim, h) {
    if (!sim.flags.has('notch:s.3')) return null;
    const f = seenFire(sim, h.x, h.z);
    return f ? sandStore(sim, f[0], f[1]) : null;
  },
  altar2: (sim, h) => (sim.flags.has('boss:2') ? altarNear(sim, 2, h.x, h.z) : null),
  fuel(sim, h) {
    const f = seenFire(sim, h.x, h.z);
    if (!f) return null;
    return { dim: 0, x: f[0], y: sim.climate.heightAt(f[0], f[1]) + 1, z: f[1], n: FUEL_N };
  },
};

/** Whether asker `npc` asks anything now (5.2 Opens): householders from `notch:h.2`, the Deserter from his moving in. */
const opens = (sim: Sim, npc: string): boolean => (npc === 'deserter' ? sim.flags.has('npc:deserter') : sim.flags.has('notch:h.2'));

/** The next ask of `npc` (5.2 Which), or null when none of its templates holds. Counts it in `askN`. */
export function offer(sim: Sim, npc: string): Ask | null {
  const h = homeOf(sim, npc), ai = npcIndex(npc);
  if (!h || ai < 0) return null;
  const held: [number, Place][] = [];
  ASKS.forEach((t, i) => { if (t.asker !== npc) return; const p = OFFERED[t.offered]?.(sim, h); if (p) held.push([i, p]); });
  if (!held.length) return null;
  const counts = (sim.shared.askN ??= {}), k = counts[npc] ?? 0;
  const [ti, p] = held[hashInt(sim.seed, ai, k, 61) % held.length], t = ASKS[ti], diff = sim.difficulty();
  counts[npc] = k + 1;
  let n = p.n ?? 0, c = typeof t.coins === 'number' ? t.coins : p.c ?? 0;
  if (t.kind === 'bring') {
    n = p.n ?? (t.bring?.[0]?.[1] ?? 1);
    if (!FIXED_COUNT.has(t.id)) n = grownCount(n, diff);
    if (t.coins !== 'ore') c = grownCoins(c, diff);
  }
  if (t.tokens) c = t.tokens;
  const a: Ask = { a: npc, t: ti, n, c, st: OPEN, dim: p.dim, x: p.x, y: p.y, z: p.z, day: day(sim) };
  if (p.item) a.item = p.item;
  if (t.id === 'breed') a.by = [];
  if (t.id === 'fuel') a.got = 0;
  return a;
}

// ---- telling and paying

/** The `asks` mirror changed: everyone is told, and a solo tab saves it soon. */
function changed(sim: Sim): void {
  sim.rpgRev++;
  sim.sink.broadcast({ t: 'asks', l: asksWire(sim) });
}
const nameOf = (npc: string): string => NPCS.find((n) => n.key === npc)?.name ?? npc;
/** An ask met: the asker's line to the one paid, word to everyone, standing to the crew and the step's experience to
 *  every online player. `coins`: the coins or tokens are put in the pack here (a `give` has already paid them). */
/** `p`: the player paid, or the record id of one not in memory, whose pay goes into `shared.owed`. */
function pay(sim: Sim, a: Ask, p: SimPlayer | string, coins: boolean): void {
  const t = tpl(a);
  if (coins) payCoins(sim, a, p);
  a.st = MET;
  sim.sink.emit({ all: true }, ['t', tx('toast:ask_met', { name: nameOf(a.a) }), '#b8f070']);
  if (typeof p !== 'string') sim.sink.emit({ p: p.slot }, ['t', nameOf(a.a) + ': ' + tx('ask.met:' + t.id), '#d8c8a0']);
  askMove(sim, t.standing[0] === 'h' ? t.standing[1] : 0, t.standing[0] === 's' ? t.standing[1] : 0);
  const xp = askXp(sim.difficulty());
  for (const q of sim.players.values()) if (q.online) gainXp(sim, q, xp);
  changed(sim);
  sim.deps.requestSave();
}
function payCoins(sim: Sim, a: Ask, p: SimPlayer | string): void {
  if (!a.c) return;
  if (typeof p === 'string') { if (tpl(a).tokens) owe(sim.shared, p, 0, 0, [{ k: 'ash_token', n: a.c }]); else owe(sim.shared, p, 0, a.c, []); return; }
  if (tpl(a).tokens) { const left = p.inv.add({ k: 'ash_token', n: a.c }); if (left) toMail(p, { k: 'ash_token', n: left }); }
  else { p.inv.coins += a.c; sim.sink.emit({ p: p.slot }, ['t', tx('toast:coins', { n: a.c }), '#f2c14e']); }
  p.inv.touch(); p.invDirty = true;
}
/** Met with nobody to pay yet: the next player who talks to the asker is paid. */
function told(sim: Sim, a: Ask): void {
  a.st = TOLD;
  sim.sink.emit({ all: true }, ['t', tx('toast:ask_met', { name: nameOf(a.a) }), '#b8f070']);
  changed(sim);
}
const openOf = (sim: Sim, id: string): Ask[] => list(sim).filter((a) => a.st === OPEN && tpl(a).id === id);

/** Called once by the sim: hub listeners. */
export function initAsks(sim: Sim): void {
  const hub = sim.hub;
  hub.on('askPaid', (p: SimPlayer, ai: number) => {
    const a = list(sim).find((q) => q.a === NPCS[ai]?.key && q.st === OPEN);
    if (a) pay(sim, a, p, false);
  });
  hub.on('broke', (p: SimPlayer | null, id: number, x: number, y: number, z: number) => {
    if (id !== B.brood_nest) return;
    for (const a of openOf(sim, 'nest')) if (same(a, x, y, z)) { if (p) pay(sim, a, p, true); else told(sim, a); }
    for (const a of openOf(sim, 'breed')) if (same(a, x, y, z)) { a.st = LAPSED; changed(sim); }
  });
  hub.on('bareUse', (p: SimPlayer, use: string, x: number, y: number, z: number) => {
    if (use === 'nest') for (const a of openOf(sim, 'breed')) if (same(a, x, y, z) && !(a.by ??= []).includes(p.id)) { a.by.push(p.id); sim.rpgRev++; }
    for (const a of openOf(sim, 'lines')) {
      if (use !== a.item || d2(x, z, a.x, a.z) > 8 * 8) continue;
      sim.addFlag('ask:lines.' + use.slice(5));
      pay(sim, a, p, true);
    }
  });
  hub.on('storeOpened', (p: SimPlayer, x: number, y: number, z: number) => {
    for (const a of openOf(sim, 'sandstore')) {
      const s = storesNear(sim, 0, a.x, a.z, SAND_R).find((q) => q.plan.chests.some((c) => same(a, c[0], c[1], c[2])));
      if (s && s.plan.chests.some((c) => c[0] === x && c[1] === y && c[2] === z)) pay(sim, a, p, true);
    }
  });
  hub.on('bait', (_p: SimPlayer, n: number) => {
    if (n !== 2) return;
    for (const a of openOf(sim, 'altar2')) { a.day = day(sim); changed(sim); }
  });
  hub.on('dropped', (p: SimPlayer, it: { k: string; n: number }) => {
    if (p.dim !== 0 || !item(it.k).fuel) return;
    for (const a of openOf(sim, 'fuel')) {
      if (d2(p.body.x, p.body.z, a.x + 0.5, a.z + 0.5) > FUEL_R * FUEL_R) continue;
      a.got = (a.got ?? 0) + it.n;
      if (a.got >= a.n) pay(sim, a, p, true); else changed(sim);
      break;
    }
  });
  hub.on('paid', (p: SimPlayer | string, d: MobDef) => {
    if (!d.elder) return;
    for (const a of list(sim)) {
      if (tpl(a).id !== 'elder' || a.item !== d.key || (a.st !== OPEN && a.st !== MET)) continue;
      const site = siteAt(sim, d.key, a.x, a.z), m = site ? sim.elders.bodies.get(site) : undefined;
      // every share of this one kill is paid before the job forgets the body
      if (!m || m.active) continue;
      if (a.st === OPEN) pay(sim, a, p, true);
      else { payCoins(sim, a, p); sim.rpgRev++; }
    }
  });
  // killed with nobody paid (a fire's walkers, fire): met, and the next player who talks to Desik is paid, as for `nest`
  hub.on('elderKilled', (site: string, key: string) => {
    for (const a of openOf(sim, 'elder')) if (a.item === key && siteAt(sim, key, a.x, a.z) === site) told(sim, a);
  });
}

// ---- the job

/** What the job last saw, per sim: the clock. */
const seen = new WeakMap<Sim, { clock: number }>();

/** At dawn (5.2 A new ask): a `fresh` ask still open lapses; a met or lapsed ask, or none, gives way to the asker's next;
 *  an asker no longer housed asks nothing. */
export function asksDawn(sim: Sim): void {
  const l = list(sim);
  let dirty = false;
  for (let i = l.length - 1; i >= 0; i--) {
    const a = l[i];
    if (!homeOf(sim, a.a)) { l.splice(i, 1); dirty = true; continue; }
    if (a.st === OPEN && tpl(a).id === 'fresh' && a.day < day(sim)) { a.st = LAPSED; dirty = true; continue; }
    if (a.st === MET || a.st === LAPSED) { l.splice(i, 1); dirty = true; }
  }
  for (const n of NPCS) {
    if (!opens(sim, n.key) || !homeOf(sim, n.key) || l.some((a) => a.a === n.key)) continue;
    const a = offer(sim, n.key);
    if (!a) continue;
    l.push(a); dirty = true;
    sim.sink.emit({ all: true }, ['t', tx('toast:ask_new', { name: n.name }), '#d8c8a0']);
  }
  // the list is kept in the order of NPCS, so it reads the same on every client and after a restart
  l.sort((p, q) => npcIndex(p.a) - npcIndex(q.a));
  if (dirty) { changed(sim); sim.deps.requestSave(); }
}
/** A stocked house (`stock`): a chest in a house of the village holding 8 food and 4 torches. Takes them out and says
 *  true when found. */
function stockFound(sim: Sim, a: Ask): boolean {
  const t = structRow('village')!, size = t.cell * 16, v = villageHouses(Math.floor(a.x / size), Math.floor(a.z / size), sim.seed, sim.climate, sim.gen);
  const realm = sim.realms[0];
  if (!v) return false;
  for (const h of v.houses) {
    if (!realm.ready(h.hx, h.hz)) continue;
    for (let y = h.hy + 1; y <= h.hy + 3; y++) for (let z = h.hz - h.hd + 1; z < h.hz + h.hd; z++) for (let x = h.hx - h.hw + 1; x < h.hx + h.hw; x++) {
      if (realm.getBlock(x, y, z) !== B.chest) continue;
      const e = realm.getEnt(x, y, z), s = e?.data.s as ({ k: string; n: number } | null)[] | null | undefined;
      if (!e || !s) continue;
      let food = 0, torch = 0;
      for (const it of s) if (it) { if (item(it.k).food) food += it.n; else if (it.k === 'torch') torch += it.n; }
      if (food < STOCK_FOOD || torch < STOCK_TORCH) continue;
      // householders on the road pass nights in the old houses and use what was left there (1.6)
      let f = STOCK_FOOD, tt = STOCK_TORCH;
      for (let i = 0; i < s.length; i++) {
        const it = s[i];
        if (!it) continue;
        const food1 = !!item(it.k).food, take = food1 ? Math.min(f, it.n) : it.k === 'torch' ? Math.min(tt, it.n) : 0;
        if (!take) continue;
        it.n -= take; if (food1) f -= take; else tt -= take;
        if (it.n <= 0) s[i] = null;
      }
      realm.touchEnt(e);
      const vw = realm.viewers.get(`${x},${y},${z}`);
      if (vw) for (const q of vw) q.invDirty = true;
      return true;
    }
  }
  return false;
}
/** The active player of the living ground nearest (x, z) within `r`. */
function nearest(sim: Sim, x: number, z: number, r: number, dy?: { y: number; h: number }): SimPlayer | null {
  let best: SimPlayer | null = null, bd = r * r;
  for (const p of sim.players.values()) {
    if (!active(p) || p.dim !== 0) continue;
    if (dy && Math.abs(p.body.y - dy.y) > dy.h) continue;
    const d = d2(p.body.x, p.body.z, x + 0.5, z + 0.5);
    if (d <= bd) { bd = d; best = p; }
  }
  return best;
}
/** Once a second (offset 25). */
export function asksTick(sim: Sim): void {
  let j = seen.get(sim);
  if (!j) seen.set(sim, (j = { clock: sim.shared.clock }));
  const was = j.clock, now = sim.shared.clock;
  j.clock = now;
  if (Math.floor(now) > Math.floor(was) && now > was) asksDawn(sim);
  const l = sim.shared.asks;
  if (!l?.length) return;
  const today = day(sim), five = sim.tick % 300 === 25;
  for (const a of l) {
    if (a.st !== OPEN) continue;
    const id = tpl(a).id;
    if (id === 'floor') { const p = nearest(sim, a.x, a.z, FLOOR_R, { y: a.y, h: FLOOR_R }); if (p) pay(sim, a, p, true); }
    else if (id === 'altar2' && today - a.day >= ALTAR2_DAYS) told(sim, a);
    else if (id === 'stock' && five) {
      const p = nearest(sim, a.x, a.z, STOCK_ALONE);
      if (p && stockFound(sim, a)) pay(sim, a, p, true);
    } else if ((id === 'nest' || id === 'breed') && !nestStands(sim, [a.x, a.y, a.z])) {
      // broken while nobody was there to see it, or before the ask
      if (id === 'nest') told(sim, a); else { a.st = LAPSED; changed(sim); }
    }
  }
}
/** A player talks to a townsperson (`tell` asks, and an ask met with nobody paid). */
export function askTalk(sim: Sim, pid: string, npc: string): void {
  const p = sim.players.get(pid), a = list(sim).find((q) => q.a === npc);
  if (!p || !a) return;
  if (a.st === TOLD || (a.st === OPEN && tpl(a).kind === 'tell' && a.by?.includes(pid))) pay(sim, a, p, true);
}
/** The open asks as they travel (5.5): [asker, template, state, dim, x, z, item, need, coins]. `need` is the count to
 *  bring, the fuel still wanted, or the days `altar2` still waits. */
export function asksWire(sim: Sim): AskWire[] {
  const today = day(sim);
  return (sim.shared.asks ?? []).map((a) => {
    const id = tpl(a).id, need = id === 'fuel' ? Math.max(0, a.n - (a.got ?? 0)) : id === 'altar2' ? Math.max(0, ALTAR2_DAYS - (today - a.day)) : a.n;
    return [npcIndex(a.a), a.t, a.st, a.dim, a.x, a.z, a.item ?? '', need, a.c];
  });
}
