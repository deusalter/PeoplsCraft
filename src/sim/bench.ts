// Benches and settling (docs/rpg/DESIGN.md 3): the work op, what a bench's slots take, and gear left to lie.
import { tx } from '../core/text';
import { hashInt, mulberry32 } from '../core/noise';
import { cxFlag } from '../data/codex';
import { type Item, MODIFIERS, MOD_BY_KEY, TIERS, item, matches } from '../data/items';
import { BENCH_REMAINS, BENCH_TIER, LADDER, type QuenchKey, SETTLE_MAX, SETTLE_ROUND, WORKINGS, quench } from '../data/rework';
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';
import type { BlockEnt } from './voxels';

/** Slots of a bench: the piece, the bars, the fuel, the quench. */
export const BENCH_SLOTS = 4;
/** A chest's slots, each with its own settling clock. */
const CHEST_SLOTS = 27;

const isOld = (k: string): boolean => (item(k).tags ?? []).includes('old');
/** 'weapon' for a weapon that is not a tool, 'armor', 'acc' for a trinket; null for anything else. */
export function gearKind(k: string): 'weapon' | 'armor' | 'acc' | null {
  const d = item(k);
  return d.weapon && !d.tool ? 'weapon' : d.armor ? 'armor' : d.acc ? 'acc' : null;
}
/** A piece a bench reworks: a weapon that is not a tool, or armour, not an old thing. */
const reworkable = (k: string): boolean => { const g = gearKind(k); return (g === 'weapon' || g === 'armor') && !isOld(k); };
const TIER_MATS = TIERS.map((t) => t.mat);
const isMat = (k: string): boolean => TIER_MATS.some((m) => matches(m, k));
/** Bars a piece of tier `t` wants (3.2). */
export const barsFor = (t: number): number => 1 + Math.floor(t / 3);
/** What kind of quench item `k` is, or null for none a bench takes; `piece` names the piece for a second bar. */
export function quenchOf(k: string | null, piece: string | null): QuenchKey | null {
  if (!k) return 'none';
  const tags = item(k).tags ?? [];
  if (k === 'spent_charge') return 'charge';
  if (tags.includes('elder')) return 'elder';
  if (tags.includes('remains')) return 'remains';
  if (k === 'mana_crystal') return 'crystal';
  if (isMat(k)) { const t = piece ? item(piece).tier : undefined; return t === undefined || matches(TIERS[t].mat, k) ? 'bar' : null; }
  return null;
}
/** May `it` go into slot `i` of a bench? */
export function benchAccepts(i: number, it: Item): boolean {
  if (i === 0) return reworkable(it.k);
  if (i === 1) return isMat(it.k);
  if (i === 2) return (item(it.k).fuel ?? 0) >= 80;
  if (i === 3) return quenchOf(it.k, null) !== null && quenchOf(it.k, null) !== 'none';
  return false;
}
/** Why not, for a toast. */
export function benchRefusal(i: number, it: Item): string {
  if (i === 0) return tx(isOld(it.k) ? 'rework.ui:old' : 'rework.ui:not_piece');
  if (i === 1) return tx('rework.ui:no_bars');
  if (i === 2) return tx('rework.ui:no_fuel');
  return tx('rework.ui:not_quench');
}
/** The hardest tier the bench block `key` reworks, 0 for none. */
export function benchTier(key: string): number { return BENCH_TIER[key] ?? 0; }

/** Why `work` cannot be done on this bench now (a text id), or null; with what the piece wants. */
export function workCheck(s: readonly (Item | null)[], u: number, tier: number): { why: string | null; need: number; q: QuenchKey | null } {
  const [piece, bar, fuel, qi] = s, q = quenchOf(qi?.k ?? null, piece?.k ?? null);
  if (u <= 0) return { why: 'rework.ui:spent', need: 0, q };
  if (!piece) return { why: 'rework.ui:not_piece', need: 0, q };
  if (isOld(piece.k)) return { why: 'rework.ui:old', need: 0, q };
  const t = item(piece.k).tier ?? 0, need = barsFor(t);
  if (!reworkable(piece.k) || t > tier) return { why: 'rework.ui:too_hard', need, q };
  if (!bar || !matches(TIERS[t].mat, bar.k) || bar.n < need) return { why: 'rework.ui:no_bars', need, q };
  if (!fuel || (item(fuel.k).fuel ?? 0) < 80) return { why: 'rework.ui:no_fuel', need, q };
  if (q === null) return { why: 'rework.ui:not_quench', need, q };
  return { why: null, need, q };
}
/** One draw of a setting for `piece` under quench `q` (3.2). Undefined is plain. */
export function drawSetting(piece: string, q: QuenchKey, rnd: () => number): string | undefined {
  const qq = quench(q), kind = gearKind(piece) === 'armor' ? 'armor' : 'weapon';
  const one = (): string | undefined => {
    const r = rnd();
    if (r < qq.hazard) return kind === 'weapon' ? 'dull' : 'brittle';
    if (r < qq.hazard + qq.plain) return undefined;
    const mul = kind === 'armor' && qq.armor ? qq.armor : qq.mul;
    const pool = MODIFIERS.filter((m) => (m.on === kind || m.on === 'any') && m.key !== 'dull' && m.key !== 'brittle');
    const w = pool.map((m) => m.weight * (mul[m.key] ?? 1)), total = w.reduce((a, b) => a + b, 0);
    let x = rnd() * total;
    for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x <= 0) return pool[i].key; }
    return pool[pool.length - 1].key;
  };
  const a = one();
  if (qq.draws < 2) return a;
  const b = one(), ra = a ? MOD_BY_KEY.get(a)!.rar : 0, rb = b ? MOD_BY_KEY.get(b)!.rar : 0;
  return rb > ra ? b : a;
}
/** The op `work` (3.5): the inputs are taken on both sides; the setting is drawn on the host alone (`secretRnd`). */
export function workOp(s: OpState, _op: Extract<InvOp, { o: 'work' }>, ctx: OpCtx): OpResult {
  const box = s.box, w = s.window;
  if (!box || box.kind !== 'bench' || !w || w.mode !== 'bench' || w.covered) return { ok: false };
  const sl = box.s, u = box.u ?? 0, { why, need, q } = workCheck(sl, u, box.tier ?? 0);
  if (why) return { ok: false, snd: 'error', msg: tx(why) };
  const piece = sl[0]!, take = (i: number, n: number): void => { const it = sl[i]!; it.n -= n; if (it.n <= 0) sl[i] = null; };
  take(1, need); take(2, 1); if (sl[3]) take(3, 1);
  box.u = u - 1;
  if (ctx.secretRnd) { const m = drawSetting(piece.k, q!, ctx.secretRnd); if (m) piece.m = m; else delete piece.m; }
  ctx.flag(cxFlag('ground:rework', 'seen'));
  return { ok: true, snd: 'anvil', msg: box.u === 0 ? tx('toast:bench_spent') : undefined };
}
/** A bench block placed: its entity is made. */
export function benchPlaced(realm: Realm, x: number, y: number, z: number, _key: string): void {
  realm.setEnt(x, y, z, 'bench', { s: [null, null, null, null], u: WORKINGS });
}
/** The entity of the bench at a cell: a Sealed Bench the generator laid has none until it is first used, and is then made
 *  with its twelve workings, as a generated chest's entity is made at its first opening. */
export function benchEnt(realm: Realm, x: number, y: number, z: number, key: string): BlockEnt | null {
  const e = realm.getEnt(x, y, z);
  if (e || key !== 'sealed_bench') return e;
  const made = realm.setEnt(x, y, z, 'bench', { s: [null, null, null, null], u: WORKINGS });
  if (made) realm.touchEnt(made);
  return made;
}
/** `use` on a spent bench with its own great remains in hand: twelve more workings. True when it took them. */
export function benchRenew(sim: Sim, p: SimPlayer, realm: Realm, e: BlockEnt, key: string): boolean {
  const h = p.inv.held(), want = BENCH_REMAINS[key];
  if (!h || !want || h.k !== want || (e.data.u ?? 0) > 0) return false;
  if (--h.n <= 0) p.inv.slots[p.inv.sel] = null;
  p.inv.touch(); p.invDirty = true;
  e.data.u = WORKINGS; realm.touchEnt(e);
  sim.sink.emit({ dim: realm.dim, x: e.x, y: e.y, z: e.z, r: 24 }, ['s', 'anvil', 1, 1, e.x + 0.5, e.y + 0.5, e.z + 0.5]);
  return true;
}

/** The share of each settling step's chance where the chest stands (3.2 Where). */
export function settleShare(dim: number, y: number): number {
  if (dim === 1) return 1;
  if (dim !== 0) return 0;
  return y <= 16 ? 1 : y <= 40 ? 0.5 : 0;
}
const settles = (it: Item | null): it is Item => !!it && it.n === 1 && !!gearKind(it.k) && !isOld(it.k);
/** A chest is opened: what lay long enough in it settles (3.2), before the window opens. */
export function settle(sim: Sim, p: SimPlayer, realm: Realm, x: number, y: number, z: number, ent: BlockEnt): void {
  const ls = ent.data.ls as (number | null)[] | undefined, s = ent.data.s as (Item | null)[] | null;
  if (!ls || !s) return;
  const today = Math.floor(sim.shared.clock), share = settleShare(realm.dim, y);
  let moved = false, touched = false;
  for (let i = 0; i < CHEST_SLOTS; i++) {
    const day = ls[i], it = s[i];
    if (day === null || day === undefined || !settles(it)) continue;
    const passed = Math.floor((today - day) / SETTLE_ROUND), rounds = Math.min(SETTLE_MAX, passed);
    if (rounds <= 0) continue;
    const kind = gearKind(it.k)!;
    for (let r = 0; r < rounds; r++) {
      const rnd = mulberry32(hashInt(x, y, z, i * 4096 + day + r));
      const rung = LADDER[kind].find((g) => g.from.includes(it.m ?? ''));
      if (!rung || rnd() >= rung.chance * share) continue;
      const total = rung.to.reduce((a, t) => a + t[1], 0);
      let pick = rnd() * total, to = rung.to[0][0];
      for (const [k, wt] of rung.to) { pick -= wt; if (pick <= 0) { to = k; break; } }
      if (to) it.m = to; else delete it.m;
      moved = true;
    }
    // every whole round passed is spent, so rounds past the cap are lost rather than kept for the next opening
    ls[i] = day + passed * SETTLE_ROUND; touched = true;
  }
  if (touched) realm.touchEnt(ent);
  if (moved) {
    sim.sink.emit({ p: p.slot }, ['t', tx('toast:settled'), '#b8f070']);
    sim.addFlag(cxFlag('ground:settle', 'seen'));
  }
}
/** After an op on an open chest: each slot's settling clock (3.2). A piece put in, or a different one, starts its slot's
 *  clock; a slot emptied, or holding no gear, has none. */
export function settleClock(sim: Sim, realm: Realm, _x: number, _y: number, _z: number, before: readonly (Item | null)[], ent: BlockEnt): void {
  if (ent.kind !== 'chest') return;
  const s = ent.data.s as (Item | null)[] | null;
  if (!s) return;
  const today = Math.floor(sim.shared.clock);
  let ls = ent.data.ls as (number | null)[] | undefined, changed = false;
  for (let i = 0; i < CHEST_SLOTS; i++) {
    const now = s[i] ?? null, was = before[i] ?? null;
    if (settles(now)) {
      if (!was || was.k !== now.k || was.m !== now.m) { ls ??= new Array(CHEST_SLOTS).fill(null); if (ls[i] !== today) { ls[i] = today; changed = true; } }
    } else if (ls && ls[i] !== null && ls[i] !== undefined) { ls[i] = null; changed = true; }
  }
  if (changed) { ent.data.ls = ls; realm.touchEnt(ent); }
}
