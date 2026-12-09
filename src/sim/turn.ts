// The turn in the middle of the world (docs/rpg/DESIGN.md 7): what draws near the beds, gates that draw, the far kinds
// near gates, unsupplied nights, raids on the dark night and marches that go for what draws.
import { BLOCKS, B } from '../data/blocks';
import { creatureHarm } from '../data/harm';
import { GREAT_REMAINS } from '../data/harm';
import { item } from '../data/items';
import type { MobDef } from '../data/mobs';
import { NPCS } from '../data/npcs';
import { tx } from '../core/text';
import { type BlockHit, breakNatural } from './actions';
import { BURST } from './fx';
import { DARK_MOON_DAY } from './clock';
import type { Mob } from './mobs';
import { perCreature } from './percreature';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';
import type { BlockEnt } from './voxels';

/** What a source near the beds is worth to the dusk count (7.2), and the most it counts. */
const NEAR_BED = 64, D_MAX = 12;
/** A march fighter goes for what lies within this of a bed, deals with it standing this close for `MARCH_DWELL` ticks, and
 *  takes one target every `MARCH_EVERY` ticks at most. */
const MARCH_R = 48, MARCH_AT = 1.5, MARCH_DWELL = 180, MARCH_EVERY = 360;
/** A gate frame draws within this, and adds this to the near count and to the hostile cap (7.2). */
const GATE_R = 48, GATE_NEAR = 0.5, GATE_CAP = 4;

const GREAT = new Set<string>(GREAT_REMAINS);
/** An item that draws: raw remains, great remains (the Spent Charge among them), a Sealed Jar (7.2 Marches). */
export const draws = (k: string): boolean => GREAT.has(k) || k === 'lees_jar' || (item(k).tags ?? []).includes('remains');
const day = (sim: Sim): number => Math.floor(sim.shared.clock);
const isForge = (id: number): boolean => { const u = BLOCKS[id]?.use; return !!u && u.startsWith('forge') && +u.slice(5) >= 2; };
const isBench = (id: number): boolean => !!BLOCKS[id]?.use?.startsWith('bench');
const isFrame = (id: number): boolean => id === B.hollow_frame || id === B.rift_frame;

/** Cells a crew built in one chunk, with their block: the chunk's edit map in play; a store of the caller's own (a test) may
 *  give them through `edited`. */
type Edited = { edited?(cx: number, cz: number): Iterable<[number, number, number, number]> | null };
function eachBuilt(realm: Realm, cx: number, cz: number, fn: (x: number, y: number, z: number, id: number) => void): void {
  const own = (realm.store as unknown as Edited).edited;
  if (own) { const l = own.call(realm.store, cx, cz); if (l) for (const [x, y, z, id] of l) fn(x, y, z, id); return; }
  const cells = realm.chunks.chunk(cx, cz)?.edits?.cells;
  if (cells) for (const [i, id] of cells) if (id) fn(cx * 16 + ((i >> 8) & 15), i & 255, cz * 16 + ((i >> 12) & 15), id);
}
/** The beds the crew sleeps at: the players' near ends on the living ground and the occupied guest beds, each once. */
export function bedsOf(sim: Sim): [number, number, number][] {
  const l: [number, number, number][] = [], seen = new Set<string>();
  const add = (x: number, y: number, z: number): void => { const k = `${x},${y},${z}`; if (!seen.has(k)) { seen.add(k); l.push([x, y, z]); } };
  for (const p of sim.players.values()) if (p.bed) add(p.bed[0], p.bed[1], p.bed[2]);
  for (const h of sim.shared.homes) if (h.npc) add(h.x, h.y, h.z);
  return l;
}
const nearAny = (beds: readonly [number, number, number][], x: number, z: number, r: number): boolean => beds.some((b) => Math.hypot(b[0] + 0.5 - x, b[2] + 0.5 - z) <= r);
/** The chunks within `r` of any bed, each once. */
function chunksNear(beds: readonly [number, number, number][], r: number): [number, number][] {
  const l: [number, number][] = [], seen = new Set<string>();
  for (const [bx, , bz] of beds) for (let cz = (bz - r) >> 4; cz <= (bz + r) >> 4; cz++) for (let cx = (bx - r) >> 4; cx <= (bx + r) >> 4; cx++) {
    const k = cx + ',' + cz;
    if (!seen.has(k)) { seen.add(k); l.push([cx, cz]); }
  }
  return l;
}
const chestDraws = (e: BlockEnt | null, test: (k: string) => boolean): boolean => !!e && e.kind === 'chest' && Array.isArray(e.data?.s) && (e.data.s as ({ k: string } | null)[]).some((it) => !!it && test(it.k));

/** The draw count `D` now (7.2): each source within 64 of a bed counted once, at most 12. */
export function countDraw(sim: Sim): number {
  const realm = sim.realms[0], beds = bedsOf(sim);
  if (!beds.length) return 0;
  let d = 0;
  const seen = new Set<string>();
  const add = (x: number, y: number, z: number, n: number): void => { const k = `${x},${y},${z}`; if (seen.has(k) || !nearAny(beds, x + 0.5, z + 0.5, NEAR_BED)) return; seen.add(k); d += n; };
  for (const g of livingGates(sim)) add(g.x, g.y, g.z, 1);
  for (const [cx, cz] of chunksNear(beds, NEAR_BED)) {
    if (!realm.ready(cx * 16, cz * 16)) continue;
    const ents = realm.store.chunkEnts(cx, cz);
    if (ents) for (const e of ents) {
      const id = realm.getBlock(e.x, e.y, e.z);
      if (e.kind === 'chest' && chestDraws(e, (k) => GREAT.has(k))) add(e.x, e.y, e.z, 1);
      else if (e.kind === 'bench' && isBench(id)) add(e.x, e.y, e.z, (e.data?.u ?? 0) > 0 ? 2 : 0);
      else if (isForge(id)) add(e.x, e.y, e.z, 1);
    }
    eachBuilt(realm, cx, cz, (x, y, z, id) => {
      // a bench made before its entity counts as one with every working left
      if (isForge(id)) add(x, y, z, 1);
      else if (isBench(id) && !realm.getEnt(x, y, z)) add(x, y, z, 2);
    });
  }
  for (const p of realm.players) if (p.stats.draw && active(p) && nearAny(beds, p.body.x, p.body.z, NEAR_BED)) add(Math.floor(p.body.x), -1 - p.slot, Math.floor(p.body.z), 1);
  return Math.min(D_MAX, d);
}

/** What the turn keeps of the day in memory: the last dusk's count and the lines already said. */
interface TurnDay { duskDay: number; d: number; saidDay: number; said: Set<string> }
const days = new WeakMap<Sim, TurnDay>();
function today(sim: Sim): TurnDay {
  let t = days.get(sim);
  if (!t) days.set(sim, (t = { duskDay: -1, d: 0, saidDay: -1, said: new Set() }));
  return t;
}
/** The draw count `D` at dusk (7.2): counted once in the dusk tick and kept until the next. */
export function drawSources(sim: Sim): number {
  const t = today(sim);
  if (t.duskDay !== day(sim)) { t.duskDay = day(sim); t.d = countDraw(sim); }
  return t.d;
}
/** The dusk of the turn (7.2), called once in the dusk tick before the roll: the draw counted (and the codex subject it
 *  opens), and whether tonight's hearths are supplied. */
export function turnDusk(sim: Sim): void {
  const d = drawSources(sim);
  if (d >= 3) sim.codex.open('ground:draw', 'seen');
  const n = night(sim);
  if (!sim.flags.has('boss:3') || n.uns) return;
  const online = [...sim.players.values()].filter((p) => p.online);
  if (!online.length || online.some((p) => p.dim === 0 && active(p))) return;
  n.uns = true; sim.rpgRev++;
  const housed = sim.shared.homes.filter((h) => h.npc && h.npc !== 'deserter').length;
  if (housed) sim.hub.emit('unsupplied', housed);
}
/** Tonight's record, a fresh one on a new day. */
export function night(sim: Sim): NonNullable<Sim['shared']['night']> {
  const d = day(sim);
  let n = sim.shared.night;
  if (!n || n.day !== d) n = sim.shared.night = { day: d, uns: false, overrun: [] };
  return n;
}
/** Tonight's hearths not supplied (7.2), decided at dusk and kept for the night. */
export function unsupplied(sim: Sim): boolean { const n = sim.shared.night; return !!n && n.uns && n.day === day(sim); }

/** A line of the house's said when a townsperson's trade opens (7.2, 7.5): once a day each. */
export function turnLine(sim: Sim, npc: string): string | null {
  const t = today(sim), n = sim.shared.night, d = day(sim);
  if (t.saidDay !== d) { t.saidDay = d; t.said.clear(); }
  // the night before, or tonight once it was judged, went unsupplied
  if (n && n.uns && (n.day === d - 1 || (n.day === d && sim.shared.clock % 1 >= 0.5)) && npc !== 'deserter' && NPCS.some((q) => q.key === npc) && !t.said.has('u:' + npc)) {
    t.said.add('u:' + npc);
    return 'folk.unsupplied:' + npc;
  }
  if (npc === 'wayfinder' && t.d >= 3 && !t.said.has('draw')) { t.said.add('draw'); return 'folk.draw:wayfinder'; }
  return null;
}
/** Raids fall on the dark night too (from `boss:7`, 7.2). */
export function darkRaids(sim: Sim): boolean { return sim.flags.has('boss:7'); }
const darkNight = (sim: Sim): boolean => day(sim) % 8 === DARK_MOON_DAY && sim.flags.has('boss:3');
/** Whether a spawn rule's `event` holds now: the running event, or the dark night's moon rules during a raid (7.2). */
export function eventOn(sim: Sim, ev: string): boolean {
  const a = sim.shared.events.a;
  return a === ev || (ev === 'moon' && a === 'raid' && darkNight(sim));
}

/** A gate on the living ground, by the cell under its first sheet cell (as `shared.gates` keeps a gate). */
interface LivingGate { kind: number; x: number; y: number; z: number }
const gateList = new WeakMap<Sim, { sec: number; l: LivingGate[] }>();
/** The gates on the living ground (7.2), made at most once a second: those `land()` raised there (`shared.gates`), and
 *  the gates a crew set with a kit, which no registry keeps: a lit sheet's first cell among the cells built within 64
 *  of a player or a bed. */
export function livingGates(sim: Sim): LivingGate[] {
  const sec = Math.floor(sim.tick / 60), c = gateList.get(sim);
  if (c && c.sec === sec) return c.l;
  const realm = sim.realms[0], l: LivingGate[] = [], seen = new Set<string>();
  const add = (kind: number, x: number, y: number, z: number): void => { const k = `${x},${y},${z}`; if (!seen.has(k)) { seen.add(k); l.push({ kind, x, y, z }); } };
  for (const g of sim.shared.gates) if (g.dim === 0) add(g.kind, g.x, g.y, g.z);
  const at: [number, number, number][] = [...bedsOf(sim)];
  for (const p of realm.players) if (active(p)) at.push([Math.floor(p.body.x), 0, Math.floor(p.body.z)]);
  // the edit maps of the chunks in memory are enough: a gate on ground nobody simulates draws nothing near anyone
  for (const [cx, cz] of chunksNear(at, NEAR_BED)) {
    eachBuilt(realm, cx, cz, (x, y, z, id) => {
      if (id !== B.hollow_portal && id !== B.rift_portal) return;
      const frame = id === B.hollow_portal ? B.hollow_frame : B.rift_frame, kind = id === B.hollow_portal ? 1 : 2;
      if (realm.getBlock(x, y - 1, z) !== frame) return;
      if (realm.getBlock(x - 1, y, z) === frame || realm.getBlock(x, y, z - 1) === frame) add(kind, x, y - 1, z);
    });
  }
  gateList.set(sim, { sec, l });
  return l;
}
/** A gate frame of `kind` within `r` of (x, z) on the living ground (7.2). */
export function nearGate(realm: Realm, x: number, z: number, kind: number, r: number): boolean {
  if (realm.dim !== 0) return false;
  for (const g of livingGates(realm.sim)) if (g.kind === kind && Math.hypot(g.x + 0.5 - x, g.z + 0.5 - z) <= r) return true;
  return false;
}
/** A player within 48 of any gate frame on the living ground at night, from `boss:3`. */
function byGate(realm: Realm, p: SimPlayer): boolean {
  const sim = realm.sim;
  if (realm.dim !== 0 || !sim.flags.has('boss:3') || !sim.isNight()) return false;
  for (const g of livingGates(sim)) if (Math.hypot(g.x + 0.5 - p.body.x, g.z + 0.5 - p.body.z) <= GATE_R) return true;
  return false;
}
/** Gates draw: the players a spawn attempt near a frame counts more, and the hostile cap added (7.2). */
export function gateNear(realm: Realm, p: SimPlayer): number { return byGate(realm, p) ? GATE_NEAR : 0; }
export function gateCap(realm: Realm, p: SimPlayer): number { return byGate(realm, p) ? GATE_CAP : 0; }
/** A held house ward's spawn rule covers creature kind `d` (7.2: the island ray never lands, so no ward covers it). */
export function homeHolds(d: MobDef): boolean { return !(d.key === 'rift_ray' && creatureHarm(d.key).air); }

// ---- marches go for what draws (7.2) ----

interface MarchGoal { x: number; y: number; z: number; id: number; at: number; dwell: number }
const goals = perCreature(new WeakMap<Mob, MarchGoal>());
const nextAct = perCreature(new WeakMap<Mob, number>());
/** The march's candidates near the beds, made once a second for the realm. */
const listOf = new WeakMap<Realm, { tick: number; l: [number, number, number, number][] }>();
/** The march whose first raided chest was told (`banner:march_breaks`), by its start day. */
const told = new WeakMap<Sim, number>();

function candidates(realm: Realm): [number, number, number, number][] {
  const sim = realm.sim, c = listOf.get(realm), sec = Math.floor(sim.tick / 60);
  if (c && c.tick === sec) return c.l;
  const l: [number, number, number, number][] = [], beds = bedsOf(sim), seen = new Set<string>();
  const add = (x: number, y: number, z: number, id: number): void => { const k = `${x},${y},${z}`; if (!seen.has(k) && nearAny(beds, x + 0.5, z + 0.5, MARCH_R)) { seen.add(k); l.push([x, y, z, id]); } };
  if (beds.length) for (const [cx, cz] of chunksNear(beds, MARCH_R)) {
    if (!realm.ready(cx * 16, cz * 16)) continue;
    const ents = realm.store.chunkEnts(cx, cz);
    if (ents) for (const e of ents) if (e.kind === 'chest' && chestDraws(e, draws)) add(e.x, e.y, e.z, B.chest);
    eachBuilt(realm, cx, cz, (x, y, z, id) => {
      const b = BLOCKS[id];
      // never a guest bed: a householder's seat for the night
      if (b.door || isForge(id) || isBench(id) || isFrame(id) || b.use === 'bed') add(x, y, z, id);
    });
  }
  listOf.set(realm, { tick: sec, l });
  return l;
}
/** A march fighter with no player near: what it goes for (7.2), and, standing at it, what it does there. */
export function marchTarget(realm: Realm, m: Mob): BlockHit | null {
  const sim = realm.sim;
  if (realm.dim !== 0 || sim.shared.events.a !== 'ashen' || !sim.flags.has('boss:2')) return null;
  let g = goals.get(m);
  const sec = (sim.tick + m.id) % 60 === 0;
  if (g && (sec || g.at < 0) && realm.getBlock(g.x, g.y, g.z) !== g.id) g = undefined;
  if (g && g.id === B.chest && sec && !chestDraws(realm.getEnt(g.x, g.y, g.z), draws)) g = undefined;
  if (!g && (sec || !goals.has(m))) {
    let best: [number, number, number, number] | null = null, bd = Infinity;
    for (const c of candidates(realm)) { const d = Math.hypot(c[0] + 0.5 - m.x, c[1] - m.y, c[2] + 0.5 - m.z); if (d < bd) { bd = d; best = c; } }
    if (best) g = { x: best[0], y: best[1], z: best[2], id: best[3], at: sim.tick, dwell: 0 };
  }
  if (!g) { goals.delete(m); return null; }
  goals.set(m, g);
  if (Math.hypot(g.x + 0.5 - m.x, g.z + 0.5 - m.z) <= MARCH_AT && Math.abs(g.y - m.y) <= 3) {
    g.dwell++;
    if (g.dwell >= MARCH_DWELL && sim.tick >= (nextAct.get(m) ?? 0)) { nextAct.set(m, sim.tick + MARCH_EVERY); marchAct(realm, g); goals.delete(m); }
  } else g.dwell = 0;
  return { x: g.x, y: g.y, z: g.z, nx: 0, ny: 1, nz: 0, id: g.id };
}
/** A march at its target: a chest is opened and what draws is carried off; anything else is broken. */
function marchAct(realm: Realm, g: MarchGoal): void {
  const sim = realm.sim, { x, y, z } = g;
  if (g.id === B.chest) {
    const e = realm.getEnt(x, y, z);
    if (!e || !Array.isArray(e.data?.s)) return;
    realm.closeViewers(x, y, z);
    const s = e.data.s as ({ k: string } | null)[];
    for (let i = 0; i < s.length; i++) if (s[i] && draws(s[i]!.k)) s[i] = null;
    realm.touchEnt(e);
    realm.sound('break_wood', 0.8, 0.8, x + 0.5, y + 0.5, z + 0.5);
    if (told.get(sim) !== sim.shared.events.l) { told.set(sim, sim.shared.events.l); sim.sink.emit({ dim: 0 }, ['n', tx('banner:march_breaks'), '', '#ffb86a']); }
    return;
  }
  const id = realm.getBlock(x, y, z), b = BLOCKS[id];
  if (b.door) for (const dy of [-1, 1]) if (realm.getBlock(x, y + dy, z) === id) realm.setBlock(x, y + dy, z, 0);
  breakNatural(realm, x, y, z);
  if (isFrame(id)) darken(realm, x, y, z, id === B.hollow_frame ? B.hollow_portal : B.rift_portal);
  sim.sink.emit({ dim: 0, x, y, z, r: 64 }, ['p', BURST.block, x, y, z, id, 0]);
  realm.sound('break_' + b.sound, 0.9, 0.8, x + 0.5, y + 0.5, z + 0.5);
}
/** A frame broken by a march: the sheet it held goes out (as `collapseGate`, with nobody to pay or blame). */
function darken(realm: Realm, x: number, y: number, z: number, portal: number): void {
  const st = [x, y, z];
  let n = 0;
  while (st.length && n < 16) {
    const cz = st.pop()!, cy = st.pop()!, cx = st.pop()!;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (realm.getBlock(cx + dx, cy + dy, cz + dz) !== portal) continue;
      realm.setBlock(cx + dx, cy + dy, cz + dz, 0); st.push(cx + dx, cy + dy, cz + dz); n++;
    }
  }
}
