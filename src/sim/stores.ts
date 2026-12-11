// Stores (docs/rpg/DESIGN.md 9): fitted stones, store chests, the stores job (rooms entered, the Sunk Store's flooding,
// the long bridge's rays, loosened stones setting again) and the nests' rules inside stores.
import { DAY_LENGTH } from '../core/constants';
import { tx } from '../core/text';
import { B, BLOCKS, T_SOLID } from '../data/blocks';
import { GREAT_REMAINS } from '../data/harm';
import { ITEMS, item, rollModifier, type Item } from '../data/items';
import { LOOT } from '../data/loot';
import { BRIDGE_EVERY, BRIDGE_FAR, BRIDGE_MAX, BRIDGE_RAY_R, LOOSE_S, NEST_FAST, NEST_SLOW, STORES_NEAR, storeKeyOf } from '../data/stores';
import { skyColumn } from '../world/gen/sky';
import { STORE_KINDS, STORE_MARK, roomAt, storePlan, type StorePlan } from '../world/gen/stores';
import { regionsNear, structRow } from '../world/gen/structures';
import { toMail } from './loot';
import { type SimPlayer, active, gainXp } from './player';
import type { Realm } from './realm';
import * as rules from './rules';
import type { Sim } from './sim';
import { recordBountyStore } from './townProgression';
import type { BlockEnt } from './voxels';

const GREAT = new Set(GREAT_REMAINS);
/** Remains that loosen a fitted stone (9.2): any older animal's raw remains, or any great remains. */
export const isKey = (k: string | undefined): boolean => !!k && (GREAT.has(k) || !!item(k).tags?.includes('elder'));
const now = (sim: Sim): number => sim.shared.clock * DAY_LENGTH;
const tell = (sim: Sim, p: SimPlayer, text: string, color = '#d8c8a0'): void => sim.sink.emit({ p: p.slot }, ['t', text, color]);

// ---- plans, kept per world ------------------------------------------------------------------------

const PLANS = new WeakMap<Sim, Map<string, StorePlan | null>>();
function planOf(sim: Sim, kind: string, rx: number, rz: number): StorePlan | null {
  let m = PLANS.get(sim);
  if (!m) PLANS.set(sim, (m = new Map()));
  const key = storeKeyOf(kind, rx, rz);
  if (!m.has(key)) { if (m.size > 2000) m.clear(); m.set(key, storePlan(kind, rx, rz, sim.seed, sim.climate, sim.gen)); }
  return m.get(key)!;
}
/** Every store of the realm whose origin lies within `d` of (x, z). */
export function storesNear(sim: Sim, dim: number, x: number, z: number, d: number): { key: string; plan: StorePlan }[] {
  const out: { key: string; plan: StorePlan }[] = [];
  for (const kind of STORE_KINDS) {
    const t = structRow(kind);
    if (!t || t.dim !== dim) continue;
    regionsNear(t, x, z, d, (rx, rz) => {
      const plan = planOf(sim, kind, rx, rz);
      if (plan && (plan.origin[0] - x) ** 2 + (plan.origin[2] - z) ** 2 <= d * d) out.push({ key: storeKeyOf(kind, rx, rz), plan });
      return false;
    });
  }
  return out;
}
/** The store whose plan holds a chest or a nest at this cell. A Quarry Store's chest lies 59 strides from its origin, the
 *  farthest of any kind's, so the search reaches as far as the stores job does. */
function storeOfCell(sim: Sim, dim: number, x: number, y: number, z: number, what: 'chests' | 'nests'): { key: string; plan: StorePlan } | null {
  return storesNear(sim, dim, x, z, STORES_NEAR).find((s) => s.plan[what].some((c) => c[0] === x && c[1] === y && c[2] === z)) ?? null;
}
function entry(sim: Sim, key: string): { r: number; o: 0 | 1; f?: number } {
  const all = (sim.shared.stores ??= {});
  return (all[key] ??= { r: 0, o: 0 });
}
/** The `stores` mirror changed: everyone is told, and a solo tab saves it soon. */
function told(sim: Sim): void {
  sim.rpgRev++;
  sim.sink.broadcast({ t: 'stores', l: Object.entries(sim.shared.stores ?? {}).map(([k, v]) => [k, v.r, v.o]) });
}

// ---- the hub, listened to once per world ----------------------------------------------------------

const WIRED = new WeakSet<Sim>();
function wire(sim: Sim): void {
  if (WIRED.has(sim)) return;
  WIRED.add(sim);
  // a fire's walkers break nests with no player (`walkTick`), and walk only the living ground
  sim.hub.on('broke', (p: SimPlayer | null, id: number, x: number, y: number, z: number) => {
    if (id === B.fitted_stone) sim.codex.open('block:fitted_stone', 'seen');
    if (id === B.brood_nest) nestBroken(sim, p ? p.dim : 0, x, y, z);
  });
}

// ---- fitted stone (9.2) --------------------------------------------------------------------------

/** `use` on a fitted stone (`useBlock` case `fitted`): with an older animal's or great remains in hand, the stone and the
 *  fitted stone over it turn loose and one remains is spent. */
export function fittedUse(sim: Sim, p: SimPlayer, x: number, y: number, z: number): boolean {
  wire(sim);
  const realm = sim.realms[p.dim], h = p.inv.held();
  if (!h || !isKey(h.k)) { tell(sim, p, tx('toast:fitted_weak')); return false; }
  if (--h.n <= 0) p.inv.slots[p.inv.sel] = null;
  p.inv.touch();
  const until = now(sim) + LOOSE_S;
  for (const cy of [y, y + 1]) {
    if (cy !== y && realm.getBlock(x, cy, z) !== B.fitted_stone) break;
    realm.setBlock(x, cy, z, B.loose_stone);
    realm.setEnt(x, cy, z, 'loose', { until });
  }
  realm.sound('break_stone', 0.8, 0.7, x + 0.5, y + 0.5, z + 0.5);
  tell(sim, p, tx('toast:fitted_loose'));
  sim.codex.open('block:fitted_stone', 'seen');
  return true;
}
/** Loosened stones past their time set again; the near ones are checked once a second, so a chunk that comes back after
 *  the time sets at once. */
function setAgain(sim: Sim, realm: Realm): void {
  const seen = new Set<string>(), t = now(sim);
  for (const p of realm.players) {
    if (!active(p)) continue;
    const cx = Math.floor(p.body.x) >> 4, cz = Math.floor(p.body.z) >> 4;
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const k = `${cx + dx},${cz + dz}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const ents = realm.store.chunkEnts(cx + dx, cz + dz);
      if (!ents) continue;
      const due: BlockEnt[] = [];
      for (const e of ents) if (e.kind === 'loose' && (e.data.until <= t || realm.getBlock(e.x, e.y, e.z) !== B.loose_stone)) due.push(e);
      for (const e of due) {
        if (realm.getBlock(e.x, e.y, e.z) !== B.loose_stone) { realm.removeEnt(e.x, e.y, e.z); continue; }
        realm.setBlock(e.x, e.y, e.z, B.fitted_stone);
        realm.removeEnt(e.x, e.y, e.z);
        for (const q of realm.players) if (active(q) && Math.hypot(q.body.x - e.x, q.body.y - e.y, q.body.z - e.z) < 16) tell(sim, q, tx('toast:fitted_sets'));
      }
    }
  }
}

// ---- store chests (9.5) --------------------------------------------------------------------------

/** A chest whose generator mark has not been read yet becomes a store chest's entity. */
function storeEnt(e: BlockEnt): boolean {
  const d = e.data;
  if (e.kind !== 'chest' || !d) return false;
  if (typeof d.loot === 'string' && d.loot.startsWith(STORE_MARK) && !d.per) { d.loot = d.loot.slice(STORE_MARK.length); d.per = 1; d.took = []; d.one = 1; d.s = null; }
  return !!d.per;
}
/** The roll of a store chest's table for one opener: the small pieces always, the `always` rows and the coins only for the
 *  first (One thing, once). */
function rollShare(table: string, rnd: () => number, first: boolean): { items: Item[]; coins: number; jar: boolean } {
  const t = LOOT[table], jar = !!t?.always?.some((a) => a[0] === 'lees_jar');
  if (!t) return { items: [], coins: 0, jar };
  if (first) return { ...rules.rollLoot(table, rnd), jar };
  // the weighted rolls of `rules.rollLoot`, without its `always` rows and its coins
  const items: Item[] = [], total = t.entries.reduce((s, e) => s + e[1], 0);
  const rolls = t.rolls[0] + Math.floor(rnd() * (t.rolls[1] - t.rolls[0] + 1));
  for (let i = 0; i < rolls; i++) {
    let r = rnd() * total;
    for (const e of t.entries) { r -= e[1]; if (r <= 0) { if (ITEMS.has(e[0])) items.push({ k: e[0], n: e[2] + Math.floor(rnd() * (e[3] - e[2] + 1)), m: rollModifier(e[0], rnd, t.mod) }); break; } }
  }
  return { items, coins: 0, jar };
}
/** A chest opened: a store chest's share for this player (9.5), sending `storeOpened` on `sim.hub` at the chest's first open.
 *  True when it was a store chest and was dealt with. */
export function storeChest(sim: Sim, p: SimPlayer, realm: Realm, x: number, y: number, z: number, e: BlockEnt): boolean {
  wire(sim);
  if (!storeEnt(e)) return false;
  const d = e.data, took: string[] = d.took;
  if (!d.s) d.s = new Array(27).fill(null);
  if (took.includes(p.id)) return true;
  const first = !!d.one, { items, coins, jar } = rollShare(d.loot, sim.rnd, first);
  // the share and `took` are written in this one step, with the chunk marked to be saved
  for (const it of items) { const left = p.inv.add(it); if (left > 0) toMail(p, { ...it, n: left }); }
  if (coins) p.inv.coins += coins;
  p.inv.touch();
  took.push(p.id);
  d.one = 0;
  realm.touchEnt(e);
  // a share is a transfer into a pack, as an offering is: committed within the second, not at the next 60 s save
  sim.deps.requestSave();
  const names = items.map((it) => (it.n > 1 ? `${it.n} ${item(it.k).name}` : item(it.k).name)).join(', ');
  if (names) tell(sim, p, tx('toast:share', { items: names }), '#f2c14e');
  if (coins) tell(sim, p, tx('toast:lees_taken', { n: coins }), '#f2c14e');
  if (!first && jar) tell(sim, p, tx('toast:jar_gone'));
  const s = storeOfCell(sim, p.dim, x, y, z, 'chests');
  if (took.length === 1) {
    if (s) {
      entry(sim, s.key).o = 1;
      told(sim);
      const kind = s.key.split('@')[0];
      if (kind) recordBountyStore(sim, kind);
    }
    sim.hub.emit('storeOpened', p, x, y, z);
  }
  sim.rpgRev++;
  return true;
}
/** A chest that may not be broken while its shares are open (9.5). */
export function chestHeld(e: BlockEnt | null | undefined): boolean {
  return !!e && e.kind === 'chest' && !!e.data && (!!e.data.per || (typeof e.data.loot === 'string' && e.data.loot.startsWith(STORE_MARK)));
}

// ---- nests in stores (9.4) -----------------------------------------------------------------------

const LIQ = BLOCKS.map((b) => b.liquid === 1);
const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
/** A `brood_nest` that puts out nothing this time (9.4: water in one of its six neighbours). */
export function nestQuiet(realm: Realm, e: BlockEnt): boolean {
  for (const [a, b, c] of SIX) if (LIQ[realm.getBlock(e.x + a, e.y + b, e.z + c)]) return true;
  return false;
}
const NEST_STORE = new WeakMap<BlockEnt, { key: string; plan: StorePlan } | null>();
/** Seconds to a nest's next creature (9.4: 4 in a Sealed Store while a player is in its fitted room, else 7). */
export function nestEvery(realm: Realm, e: BlockEnt): number {
  if (realm.dim !== 0) return NEST_SLOW;
  let s = NEST_STORE.get(e);
  if (s === undefined) { s = storeOfCell(realm.sim, 0, e.x, e.y, e.z, 'nests'); s = s && s.plan.kind === 'dungeon' ? s : null; NEST_STORE.set(e, s); }
  const q = s?.plan.rooms.find((r) => r.fitted);
  if (!q) return NEST_SLOW;
  for (const p of realm.players) {
    if (!active(p)) continue;
    const b = p.body, x = Math.floor(b.x), y = Math.floor(b.y), z = Math.floor(b.z);
    if (x >= q.x && x < q.x + q.w && z >= q.z && z < q.z + q.d && y >= q.y && y < q.y + q.h) return NEST_FAST;
  }
  return NEST_SLOW;
}
/** A nest broken: when it was the last of its store, each player inside the store's rooms is paid (9.4). */
function nestBroken(sim: Sim, dim: number, x: number, y: number, z: number): void {
  const realm = sim.realms[dim], s = storeOfCell(sim, dim, x, y, z, 'nests');
  if (!s) return;
  if (s.plan.nests.some(([nx, ny, nz]) => realm.getBlock(nx, ny, nz) === B.brood_nest || !realm.ready(nx, nz))) return;
  const xp = 40 + 30 * sim.difficulty();
  for (const p of realm.players) {
    if (!active(p) || p.stats.dead) continue;
    if (roomAt(s.plan, Math.floor(p.body.x), Math.floor(p.body.y), Math.floor(p.body.z)) < 0) continue;
    gainXp(sim, p, xp);
    tell(sim, p, tx('toast:store_quiet', { n: xp }), '#c8f58a');
  }
}

// ---- the stores job (offset 55) ------------------------------------------------------------------

const RAY_AT = new WeakMap<SimPlayer, number>();
/** Once a second (offset 55): rooms entered, flooding, the long bridge, loosened stones setting again. */
export function storesTick(sim: Sim): void {
  wire(sim);
  let changed = false;
  const flooding = new Set<string>();
  for (const p of sim.players.values()) {
    if (!active(p) || p.stats.dead) continue;
    const b = p.body, realm = sim.realms[p.dim], fx = Math.floor(b.x), fy = Math.floor(b.y), fz = Math.floor(b.z);
    for (const { key, plan } of storesNear(sim, p.dim, b.x, b.z, STORES_NEAR)) {
      const i = roomAt(plan, fx, fy, fz);
      if (i >= 0) {
        const en = entry(sim, key);
        if (!(en.r & (1 << i))) { en.r |= 1 << i; changed = true; }
        if (plan.kind !== 'dungeon') sim.codex.open('site:' + plan.kind, 'seen');
      }
      if (plan.kind === 'sea_store') flooding.add(key);
      if (plan.kind === 'air_store') bridge(sim, realm, p);
    }
  }
  for (const key of flooding) if (flood(sim, key)) changed = true;
  if (changed) told(sim);
  for (const realm of sim.realms) if (realm.players.length) setAgain(sim, realm);
}
/** The long bridge (9.4): a player standing more than 16 strides from any island top draws a ray every 20 s. */
function bridge(sim: Sim, realm: Realm, p: SimPlayer): void {
  const b = p.body;
  if (!b.onGround) return;
  const last = RAY_AT.get(p) ?? -Infinity;
  if (sim.tick - last < BRIDGE_EVERY * 60) return;
  for (let dz = -BRIDGE_FAR; dz <= BRIDGE_FAR; dz += 4) for (let dx = -BRIDGE_FAR; dx <= BRIDGE_FAR; dx += 4) {
    if (dx * dx + dz * dz <= BRIDGE_FAR * BRIDGE_FAR && skyColumn(sim.seed, Math.floor(b.x) + dx, Math.floor(b.z) + dz).top >= 0) return;
  }
  if (realm.mobs.count((m) => m.def.key === 'rift_ray' && Math.hypot(m.x - b.x, m.z - b.z) < 64) >= BRIDGE_MAX) return;
  const a = sim.rnd() * Math.PI * 2, r = 16 + sim.rnd() * (BRIDGE_RAY_R - 16);
  if (realm.mobs.spawn('rift_ray', b.x + Math.cos(a) * r, b.y - 6, b.z + Math.sin(a) * r)) RAY_AT.set(p, sim.tick);
}
/** The way floods (9.4): while room 0's roof is open to water, the next room of the plan fills each second. */
function flood(sim: Sim, key: string): boolean {
  const realm = sim.realms[0], m = /@(-?\d+),(-?\d+)$/.exec(key)!, plan = planOf(sim, 'sea_store', +m[1], +m[2]);
  if (!plan || !plan.roof) return false;
  const en = sim.shared.stores?.[key], f = en?.f ?? 0;
  if (f >= plan.rooms.length) return false;
  const open = plan.roof.some(([x, y, z]) => realm.ready(x, z) && !T_SOLID[realm.getBlock(x, y, z)] && (LIQ[realm.getBlock(x, y, z)] || LIQ[realm.getBlock(x, y + 1, z)]));
  if (!open) return false;
  const q = plan.rooms[f], cells: [number, number, number][] = [];
  for (let y = q.y; y < q.y + q.h; y++) for (let z = q.z; z < q.z + q.d; z++) for (let x = q.x; x < q.x + q.w; x++) cells.push([x, y, z]);
  const h = f > 0 ? plan.halls[f - 1] : null;
  if (h) for (let y = h.y0; y <= h.y1; y++) for (let z = h.z0; z <= h.z1; z++) for (let x = h.x0; x <= h.x1; x++) cells.push([x, y, z]);
  for (const [x, y, z] of cells) if (realm.ready(x, z) && realm.getBlock(x, y, z) === 0) realm.setBlock(x, y, z, B.water, true);
  const e = entry(sim, key);
  e.f = f + 1;
  if (f === 0) {
    const [ox, oy, oz] = plan.origin;
    sim.sink.emit({ dim: 0, x: ox, y: oy, z: oz, r: STORES_NEAR }, ['n', tx('banner:flood'), '', '#8fd0ff']);
  }
  return true;
}
