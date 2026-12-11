// What the map knows, marks and travel (docs/rpg/DESIGN.md 10). `KnownSet` is shared by host and client.
import { tx } from '../core/text';
import { CELL, FIGHT_R, FIGHT_S, GREAT_FIGHT_S, MARKS_MAX, REGION_CELLS, SEE_R } from '../data/map';
import { fromBase64, toBase64 } from '../net/codec';
import type { C2SOf } from '../net/protocol';
import type { Climate } from '../world/gen/climate';
import { structAt, structRow } from '../world/gen/structures';
import { STEP } from './clock';
import { type SimPlayer, active, recall } from './player';
import { marksWire } from './rpgstate';
import type { Sim } from './sim';
import { fastTravelTo } from './travel';

const BYTES = (REGION_CELLS * REGION_CELLS) / 8;
const regionKey = (cx: number, cz: number): string => `${Math.floor(cx / REGION_CELLS)},${Math.floor(cz / REGION_CELLS)}`;
const bitOf = (cx: number, cz: number): number => (cz - Math.floor(cz / REGION_CELLS) * REGION_CELLS) * REGION_CELLS + (cx - Math.floor(cx / REGION_CELLS) * REGION_CELLS);

/** The crew's known cells of 32 strides, by realm (10.3): per realm, a region of 16 by 16 cells is 32 bytes of bits. */
export class KnownSet {
  private regions: [Map<string, Uint8Array>, Map<string, Uint8Array>, Map<string, Uint8Array>] = [new Map(), new Map(), new Map()];
  /** Regions changed since the last `takeDirty`, by realm. */
  private dirty: [Set<string>, Set<string>, Set<string>] = [new Set(), new Set(), new Set()];
  /** Cells first known since the last `take`, by realm: pairs of cell coordinates. */
  readonly fresh: [number[], number[], number[]] = [[], [], []];
  /** A revision that changes whenever a cell is added. */
  rev = 0;

  private set(d: number, cx: number, cz: number): boolean {
    const k = regionKey(cx, cz), m = this.regions[d];
    let r = m.get(k);
    if (!r) m.set(k, (r = new Uint8Array(BYTES)));
    const i = bitOf(cx, cz), b = 1 << (i & 7);
    if (r[i >> 3] & b) return false;
    r[i >> 3] |= b; this.dirty[d].add(k); this.rev++;
    return true;
  }
  /** Make known every cell whose centre is within the sight radius of (x, z); the cells first known, as pairs. */
  mark(d: number, x: number, z: number): number[] {
    const out: number[] = [];
    for (let cz = Math.floor((z - SEE_R) / CELL); cz <= Math.floor((z + SEE_R) / CELL); cz++)
      for (let cx = Math.floor((x - SEE_R) / CELL); cx <= Math.floor((x + SEE_R) / CELL); cx++) {
        const dx = (cx + 0.5) * CELL - x, dz = (cz + 0.5) * CELL - z;
        if (dx * dx + dz * dz <= SEE_R * SEE_R && this.set(d, cx, cz)) out.push(cx, cz);
      }
    for (const v of out) this.fresh[d].push(v);
    return out;
  }
  /** Cells told by the host (pairs). */
  add(d: number, cells: readonly number[]): void {
    if (!this.regions[d]) return;
    for (let i = 0; i + 1 < cells.length; i += 2) this.set(d, cells[i], cells[i + 1]);
  }
  has(d: number, cx: number, cz: number): boolean {
    const r = this.regions[d]?.get(regionKey(cx, cz));
    if (!r) return false;
    const i = bitOf(cx, cz);
    return (r[i >> 3] & (1 << (i & 7))) !== 0;
  }
  /** The keys "rx,rz" of the regions of realm `d` holding a known cell. */
  regionKeys(d: number): string[] { return [...(this.regions[d]?.keys() ?? [])]; }
  /** The cells first known in realm `d` since the last take, emptied. */
  take(d: number): number[] { const l = this.fresh[d]; this.fresh[d] = []; return l; }
  /** The regions of realm `d` changed since the last call, as saved. */
  takeDirty(d: number): [string, string][] {
    const out: [string, string][] = [];
    for (const k of this.dirty[d]) out.push([k, toBase64(this.regions[d].get(k)!)]);
    this.dirty[d].clear();
    return out;
  }
  /** As saved and sent in `welcome`. */
  toWire(): [Record<string, string>, Record<string, string>, Record<string, string>] {
    return this.regions.map((m) => Object.fromEntries([...m].map(([k, r]) => [k, toBase64(r)]))) as [Record<string, string>, Record<string, string>, Record<string, string>];
  }
  /** Replaces everything known with what a save or a `welcome` holds; a region that does not read is left out. */
  fromWire(w: [Record<string, string>, Record<string, string>, Record<string, string>] | undefined): void {
    for (let d = 0; d < 3; d++) {
      this.regions[d].clear(); this.dirty[d].clear(); this.fresh[d] = [];
      for (const [k, s] of Object.entries(w?.[d] ?? {})) {
        const r = typeof s === 'string' ? fromBase64(s) : null;
        if (r && r.length === BYTES && /^-?\d+,-?\d+$/.test(k)) this.regions[d].set(k, r);
      }
    }
    this.rev++;
  }
}

/** The crew's marks (10.2). */
export interface Mark { id: number; by: string; d: number; x: number; z: number; i: number }
/** A new mark in `l`, oldest out when the list is full, with the lowest id from 1 that no live mark holds. */
export function addMark(l: Mark[], by: string, d: number, x: number, z: number, i: number): Mark {
  while (l.length >= MARKS_MAX) l.shift();
  let id = 1;
  while (l.some((m) => m.id === id)) id++;
  const m = { id, by, d, x, z, i };
  l.push(m);
  return m;
}
const marksSent = new WeakMap<Sim, string>();
function tellMarks(sim: Sim): void { sim.rpgRev++; const l = marksWire(sim); marksSent.set(sim, JSON.stringify(l)); sim.sink.broadcast({ t: 'marks', l }); }
/** Each step: the marks again when a setter's seat has changed (they left, were parked, came back), in the step the
 *  roster changes, so no mirror names a setter by a seat that is now someone else's. */
export function marksSeats(sim: Sim): void {
  if (!sim.shared.marks?.length) return;
  const l = marksWire(sim), k = JSON.stringify(l);
  if (!marksSent.has(sim)) { marksSent.set(sim, k); return; }
  if (marksSent.get(sim) === k) return;
  marksSent.set(sim, k);
  sim.sink.broadcast({ t: 'marks', l });
}

/** C2S `mark` (10.5): any seated player sets a mark the whole crew sees; `by` is the sender. */
export function markMsg(sim: Sim, p: SimPlayer, m: C2SOf<'mark'>): boolean {
  addMark((sim.shared.marks ??= []), p.id, m.d, m.x, m.z, m.i);
  tellMarks(sim);
  return true;
}
/** C2S `unmark`: any seated player removes any mark. */
export function unmarkMsg(sim: Sim, p: SimPlayer, m: C2SOf<'unmark'>): boolean {
  const l = sim.shared.marks ?? [], i = l.findIndex((q) => q.id === m.id);
  if (i < 0) return false;
  l.splice(i, 1);
  tellMarks(sim);
  return true;
}
const refuse = (sim: Sim, p: SimPlayer, text: string): false => { sim.sink.emit({ p: p.slot }, ['t', text, '#ff9a8a']); return false; };
/** C2S `travel`: fast-travel to Home, Town Hub, or an unlocked Waystone when `m.to` is set, else Recall Stone home (10.2). */
export function travelMsg(sim: Sim, p: SimPlayer, m: C2SOf<'travel'>): boolean {
  if (m.to) return fastTravelTo(sim, p, m.to);
  if (!active(p) || p.stats.dead) return false;
  if (p.inv.count('recall_stone') <= 0) return refuse(sim, p, tx('map.ui:no_stone'));
  if (p.recallT > 0) return refuse(sim, p, tx('map.ui:cooling', { s: Math.ceil(p.recallT) }));
  return recall(sim, p);
}
/** Whether the player may not travel now, for the map and the stone in hand alike (10.2): a blow struck or taken with a
 *  creature in the last 10 s; a blow in the last 20 s on a live great feeder or older animal that counts the player
 *  among its strikers; or a hostile within 12 strides after the player. When it is so, the player is told. */
export function inFight(sim: Sim, p: SimPlayer): boolean {
  if (!fighting(sim, p)) return false;
  refuse(sim, p, tx('map.ui:fight'));
  return true;
}
export function fighting(sim: Sim, p: SimPlayer): boolean {
  const t = sim.tick, b = p.body, great = GREAT_FIGHT_S / STEP;
  if (t - p.fightT < FIGHT_S / STEP) return true;
  for (const m of sim.realms[p.dim].mobs.list) {
    if (!m.active) continue;
    if (m.boss && m.boss.parts.has(p.id) && t - (m.boss.hitAt.get(p.id) ?? -1e9) < great) return true;
    if (m.def.elder && m.hitBy.has(p.id) && t - (m.hitAt.get(p.id) ?? -1e9) < great) return true;
    if (m.def.hostile && m.tp === p && (m.x - b.x) ** 2 + (m.z - b.z) ** 2 + (m.y - b.y) ** 2 <= FIGHT_R * FIGHT_R) return true;
  }
  return false;
}
/** The `fire_ring` origins in known cells (5.2), host and client alike: [x, z] of each. */
export function seenFires(known: KnownSet, seed: number, cl: Climate, gen: number): [number, number][] {
  const t = structRow('fire_ring');
  if (!t) return [];
  const size = t.cell * 16, span = REGION_CELLS * CELL, seen = new Set<string>(), out: [number, number][] = [];
  for (const k of known.regionKeys(0)) {
    const [rx, rz] = k.split(',').map(Number), x0 = rx * span, z0 = rz * span;
    for (let fz = Math.floor(z0 / size); fz <= Math.floor((z0 + span - 1) / size); fz++)
      for (let fx = Math.floor(x0 / size); fx <= Math.floor((x0 + span - 1) / size); fx++) {
        const fk = fx + ',' + fz;
        if (seen.has(fk)) continue;
        seen.add(fk);
        const o = structAt(t, fx, fz, seed, cl, gen);
        if (o && known.has(0, Math.floor(o[0] / CELL), Math.floor(o[2] / CELL))) out.push([o[0], o[2]]);
      }
  }
  return out;
}
/** Once a second (offset 35): every cell near an active player becomes known; the cells first known go to everyone in
 *  one `known` message a realm, and the regions they changed into the shared state that a save and `welcome` hold. */
export function knownTick(sim: Sim): void {
  const k = sim.known;
  for (const p of sim.players.values()) if (active(p)) k.mark(p.dim, p.body.x, p.body.z);
  for (let d = 0; d < 3; d++) {
    const c = k.take(d);
    if (!c.length) continue;
    const s = (sim.shared.known ??= [{}, {}, {}]);
    for (const [key, v] of k.takeDirty(d)) s[d][key] = v;
    sim.rpgRev++;
    sim.sink.broadcast({ t: 'known', d, c });
  }
}
