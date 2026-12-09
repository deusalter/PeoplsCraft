// The map (docs/rpg/DESIGN.md 10.9): the chart of what the crew has walked, who is where, places, marks, gates, the
// stores entered, beds and travel. Pure: it reads the mirrors and works the rest out from the seed and the climate.
import type { RpgMirror } from '../../client/rpg';
import type { Member, Ping } from '../../client/social';
import { tx } from '../../core/text';
import { SUBJECT, cxFlag } from '../../data/codex';
import { B, BLOCKS } from '../../data/blocks';
import { DIMS } from '../../data/dims';
import { CELL, REGION, groundKind } from '../../data/map';
import { MOB_LIST } from '../../data/mobs';
import { REACH, ROAD_NEAR } from '../../data/stones';
import type { PlayerView } from '../../render/playerView';
import type { Inventory } from '../../sim/inventory';
import type { Climate } from '../../world/gen/climate';
import { elderSites } from '../../world/gen/elders';
import { storePlan } from '../../world/gen/stores';
import { STRUCTS, type StructType, structAt, structRow } from '../../world/gen/structures';

export interface MapInput {
  seed: number; gen: number; climate: Climate; rpg: RpgMirror; members: readonly Member[]; pings: readonly Ping[];
  me: { dim: number; x: number; z: number; yaw: number }; bed: [number, number, number] | null; fall: [number, number, number, number] | null;
  flags: ReadonlySet<string>; tab: 0 | 1 | 2 | string; scale: 8 | 4 | 2;
  /** Other players in the snapshots (10.2: exact within 160 strides), the pack (a `recall_stone` anywhere in it) and the stone's warmth. */
  players: readonly PlayerView[]; inv: Inventory; recallT: number;
}
export interface MapModel {
  tabs: { key: 0 | 1 | 2 | string; name: string }[]; tab: 0 | 1 | 2 | string;
  scale: 8 | 4 | 2;
  centre: { x: number; z: number };
  cells(x0: number, z0: number, x1: number, z1: number): { cx: number; cz: number; kind: number }[];
  /** The kinds of a known cell's 4 by 4 samples of 8 strides, row by row; null until worked out, which `work` asks for. */
  sub(cx: number, cz: number, work: boolean): Uint8Array | null;
  me: { x: number; z: number; yaw: number } | null;
  friends: { seat: number; name: string; x: number; z: number; exact: boolean }[];
  pings: { seat: number; x: number; z: number; age: number }[];
  places: { id: string; kind: string; name: string; icon: string; x: number; z: number; killed: boolean }[];
  marks: { id: number; icon: number; x: number; z: number; by: number | null }[];
  gates: { kind: 1 | 2; x: number; z: number; far: string }[];
  store: { rooms: { x: number; z: number; w: number; d: number; entered: boolean; fitted: boolean }[] } | null;
  bed: { x: number; z: number } | null; fall: { x: number; z: number } | null;
  nearEnds: { seat: number; name: string; x: number; z: number; mine: boolean }[];
  travel: { can: boolean; cooling: number; why: string | null };
  /** The held great stones of the realm shown (11.9): the altar, its reach, and its four roads' points with what each
   *  has pending; `here` a road with the player within ROAD_NEAR of its point. */
  held: { x: number; z: number; r: number; roads: { x: number; z: number; pending: number; here: boolean }[]; name: string }[];
  /** A store's tab: every room of its plan, entered or not, and the passages between rooms entered, for the chart. */
  plan: { rooms: { x: number; z: number; w: number; d: number; entered: boolean; fitted: boolean }[]; halls: { x: number; z: number; w: number; d: number }[] } | null;
}
type Place = MapModel['places'][number];

/** Friends in the snapshots are placed exactly out to this many strides (10.2). */
const EXACT_R = 160;
/** A Sand Store is shown within this many strides of a seen fire, once the fire people have told where they lie (10.2). */
const SAND_R = 1200;
/** Rows drawn as places once their cell is walked: every row of the realm but the stores, which show only once entered. */
const STORE_ROWS = new Set(['dungeon', 'sand_store', 'sea_store', 'mud_store', 'quarry_store', 'air_store']);

/** The kind of each known cell, worked out once for each cell of each world. */
const kinds = new Map<string, number>();
function cellKind(d: number, seed: number, cl: Climate, cx: number, cz: number): number {
  const k = `${seed},${d},${cx},${cz}`;
  let v = kinds.get(k);
  if (v === undefined) { if (kinds.size > 200000) kinds.clear(); v = groundKind(d, seed, cl, (cx + 0.5) * CELL, (cz + 0.5) * CELL); kinds.set(k, v); }
  return v;
}

/** The 4 by 4 samples of each known cell, kept like the cells' kinds. */
const subs = new Map<string, Uint8Array>();
const SUB = CELL / 4;
function cellSub(d: number, seed: number, cl: Climate, cx: number, cz: number, work: boolean): Uint8Array | null {
  const k = `${seed},${d},${cx},${cz}`;
  let v = subs.get(k);
  if (v || !work) return v ?? null;
  if (subs.size > 50000) subs.clear();
  v = new Uint8Array(16);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) v[j * 4 + i] = groundKind(d, seed, cl, cx * CELL + (i + 0.5) * SUB, cz * CELL + (j + 0.5) * SUB);
  subs.set(k, v);
  return v;
}

/** A store's mirror key, "kind@rx,rz" (9.7). */
export function storeKey(key: string): { kind: string; rx: number; rz: number } | null {
  const m = /^([a-z_]+)@(-?\d+),(-?\d+)$/.exec(key);
  return m ? { kind: m[1], rx: +m[2], rz: +m[3] } : null;
}
const nameOf = (subject: string, fallback: string): string => SUBJECT.get(subject)?.name ?? fallback;

/** Work on places' origins stops after this many milliseconds of a call and goes on at the next (10.11). */
const PLACES_MS = 2;
let until = 0, short = false;
/** A row's origins over a block of its cells, found a strip of cells at a time; kept per world, realm and area, so a
 *  newly known cell costs a look through what was found and nothing of the generator. */
const scans = new Map<string, { sz: number; list: Place[] }>();
function scan(id: string, t: StructType, sx0: number, sx1: number, sz0: number, sz1: number, v: MapInput, d: number, keep?: (o: [number, number, number]) => boolean): Place[] {
  let s = scans.get(id);
  if (!s) { if (scans.size > 20000) scans.clear(); scans.set(id, (s = { sz: sz0, list: [] })); }
  while (s.sz <= sz1) {
    if (performance.now() > until) { short = true; break; }
    for (let sx = sx0; sx <= sx1; sx++) {
      const o = structAt(t, sx, s.sz, v.seed, d === 0 ? v.climate : null, v.gen);
      if (o && (!keep || keep(o))) s.list.push(placeOf(t, sx, s.sz, o[0], o[2]));
    }
    s.sz++;
  }
  return s.list;
}
/** An older kind's sites about a region, kept like the scans. */
const sites = new Map<string, [number, number, string][]>();
function sitesOf(id: string, kind: string, d: number, x: number, z: number, v: MapInput): [number, number, string][] | null {
  let l = sites.get(id);
  if (l) return l;
  if (performance.now() > until) { short = true; return null; }
  if (sites.size > 20000) sites.clear();
  l = elderSites(kind, d, x, z, REGION * 0.75, v.seed, v.climate, v.gen).map(([sx, , sz, site]) => [sx, sz, site]);
  sites.set(id, l);
  return l;
}

/** The places of a realm whose origins lie in known cells, kept until what they are worked out from changes. */
let placesMemo: { key: string; list: Place[]; short: boolean } | null = null;
/** True while the last places asked for were cut short by their budget: the map asks again at its next frame. */
export const placesPending = (): boolean => !!placesMemo?.short;
function placesOf(v: MapInput, d: number): Place[] {
  const r = v.rpg, k = r.known;
  const memoKey = `${v.seed},${v.gen},${d},${k.rev},${r.rev.stores},${r.rev.elders},${v.flags.size}`;
  if (placesMemo?.key === memoKey && !placesMemo.short) return placesMemo.list;
  until = performance.now() + PLACES_MS; short = false;
  const out: Place[] = [], seen = new Set<string>(), base = `${v.seed},${v.gen},${d}`;
  const put = (p: Place): void => { if (!seen.has(p.id)) { seen.add(p.id); out.push(p); } };
  const known = (x: number, z: number): boolean => k.has(d, Math.floor(x / CELL), Math.floor(z / CELL));
  const regions = k.regionKeys(d).map((s) => s.split(',').map(Number) as [number, number]);
  const rows = STRUCTS.filter((t) => t.dim === d && !STORE_ROWS.has(t.key) && (t.since ?? 1) <= v.gen);
  const fires: [number, number][] = [];
  for (const [rx, rz] of regions) {
    const x0 = rx * REGION, z0 = rz * REGION;
    for (const t of rows) {
      const size = t.cell * 16;
      const l = scan(`${base},${rx},${rz},${t.key}`, t, Math.floor(x0 / size), Math.floor((x0 + REGION - 1) / size), Math.floor(z0 / size), Math.floor((z0 + REGION - 1) / size), v, d);
      for (const p of l) if (known(p.x, p.z)) { put(p); if (t.key === 'fire_ring') fires.push([p.x, p.z]); }
    }
    // older animals' sites, once a crew member has seen the animal (10.2)
    for (const m of MOB_LIST) {
      if (!m.elder || !v.flags.has(cxFlag(m.key, 'sight'))) continue;
      const l = sitesOf(`${base},${rx},${rz},${m.key}`, m.key, d, x0 + REGION / 2, z0 + REGION / 2, v);
      for (const [x, z, site] of l ?? []) if (known(x, z)) put({ id: 'elder:' + site, kind: 'elder', name: m.name, icon: 'beast:' + m.key, x, z, killed: r.elders.has(site) });
    }
  }
  // the stores the crew has entered, and the Sand Stores the fire people told of (sand notch 3)
  for (const [key, rooms] of r.stores) {
    const s = storeKey(key), t = s && structRow(s.kind);
    if (!s || !t || t.dim !== d || !rooms) continue;
    const o = structAt(t, s.rx, s.rz, v.seed, v.climate, v.gen);
    if (o) put({ id: key, kind: s.kind, name: nameOf('site:' + s.kind, s.kind), icon: 'site:' + s.kind, x: o[0], z: o[2], killed: false });
  }
  const sand = structRow('sand_store');
  if (d === 0 && sand && v.flags.has('notch:s.3')) {
    const size = sand.cell * 16;
    for (const [fx, fz] of fires) {
      const near = (o: [number, number, number]): boolean => (o[0] - fx) ** 2 + (o[2] - fz) ** 2 <= SAND_R * SAND_R;
      for (const p of scan(`${base},${sand.key}@${fx},${fz}`, sand, Math.floor((fx - SAND_R) / size), Math.floor((fx + SAND_R) / size), Math.floor((fz - SAND_R) / size), Math.floor((fz + SAND_R) / size), v, d, near)) put(p);
    }
  }
  placesMemo = { key: memoKey, list: out, short };
  return out;
}
function placeOf(t: StructType, rx: number, rz: number, x: number, z: number): Place {
  return { id: `${t.key}@${rx},${rz}`, kind: t.key, name: nameOf('site:' + t.key, t.key), icon: 'site:' + t.key, x, z, killed: false };
}

/** The entered store a player stands over, by its footprint of rooms (9.3); the plan of each entered store is kept. */
const plans = new Map<string, ReturnType<typeof storePlan>>();
function planOf(v: MapInput, key: string): ReturnType<typeof storePlan> {
  const id = `${v.seed},${v.gen},${key}`;
  if (!plans.has(id)) { const s = storeKey(key); plans.set(id, s ? storePlan(s.kind, s.rx, s.rz, v.seed, v.climate, v.gen) : null); }
  return plans.get(id)!;
}
const over = (plan: NonNullable<ReturnType<typeof storePlan>>, x: number, z: number): boolean =>
  plan.rooms.some((q) => x >= q.x - 2 && x <= q.x + q.w + 2 && z >= q.z - 2 && z <= q.z + q.d + 2);

export function mapModel(v: MapInput): MapModel {
  const r = v.rpg, me = v.me;
  const tabs: MapModel['tabs'] = [{ key: 0, name: DIMS[0].name }];
  for (const d of [1, 2] as const) if (v.flags.has('dim:' + d) || me.dim === d) tabs.push({ key: d, name: DIMS[d].name });
  // a tab for each entered store someone of the crew stands in (10.1)
  const crew = [{ dim: me.dim, x: me.x, z: me.z }, ...v.members.filter((m) => !m.self && m.placed)];
  for (const [key, rooms] of r.stores) {
    const plan = rooms ? planOf(v, key) : null, s = storeKey(key), t = s && structRow(s.kind);
    if (!plan || !t || !crew.some((c) => c.dim === t.dim && over(plan, c.x, c.z))) continue;
    tabs.push({ key, name: nameOf('site:' + s!.kind, s!.kind) });
  }
  const tab = tabs.some((t) => t.key === v.tab) ? v.tab : tabs.some((t) => t.key === me.dim) ? (me.dim as 0 | 1 | 2) : 0;
  const isStore = typeof tab === 'string', d = isStore ? structRow(storeKey(tab)!.kind)!.dim : tab, here = d === me.dim;
  const travel = travelOf(v);
  const exact = new Map<number, PlayerView>();
  for (const q of v.players) if (q.active && here && (q.x - me.x) ** 2 + (q.z - me.z) ** 2 <= EXACT_R * EXACT_R) exact.set(q.slot, q);
  const friends: MapModel['friends'] = [];
  for (const m of v.members) {
    if (m.self) continue;
    const q = exact.get(m.slot);
    if (q) friends.push({ seat: m.slot, name: m.name, x: q.x, z: q.z, exact: true });
    else if (m.placed && m.dim === d) friends.push({ seat: m.slot, name: m.name, x: m.x, z: m.z, exact: false });
  }
  let store: MapModel['store'] = null, planned: MapModel['plan'] = null;
  if (isStore) {
    const plan = planOf(v, tab), mask = r.stores.find(([k]) => k === tab)?.[1] ?? 0;
    const all = (plan?.rooms ?? []).map((q, i) => ({ x: q.x, z: q.z, w: q.w, d: q.d, entered: (mask & (1 << i)) !== 0, fitted: q.fitted }));
    store = { rooms: all.filter((q) => q.entered) };
    const inRoom = (x: number, z: number): boolean => all.some((q) => q.entered && x >= q.x - 1 && x <= q.x + q.w && z >= q.z - 1 && z <= q.z + q.d);
    // a passage is drawn once a room at either end of it has been entered
    const halls = (plan?.halls ?? []).filter((h) => inRoom(h.x0, h.z0) || inRoom(h.x1, h.z1)).map((h) => ({ x: h.x0, z: h.z0, w: h.x1 - h.x0 + 1, d: h.z1 - h.z0 + 1 }));
    planned = { rooms: all, halls };
  }
  const centre = isStore && store?.rooms.length
    ? { x: store.rooms.reduce((a, q) => a + q.x + q.w / 2, 0) / store.rooms.length, z: store.rooms.reduce((a, q) => a + q.z + q.d / 2, 0) / store.rooms.length }
    : { x: me.x, z: me.z };
  return {
    tabs, tab, scale: v.scale, centre,
    cells: (x0, z0, x1, z1) => {
      const out: { cx: number; cz: number; kind: number }[] = [];
      if (isStore) return out;
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++)
        for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
          if (r.known.has(d, cx, cz)) out.push({ cx, cz, kind: cellKind(d, v.seed, v.climate, cx, cz) });
      return out;
    },
    sub: (cx, cz, work) => (isStore || !r.known.has(d, cx, cz) ? null : cellSub(d, v.seed, v.climate, cx, cz, work)),
    me: here ? { x: me.x, z: me.z, yaw: me.yaw } : null,
    friends,
    pings: here ? v.pings.map((p) => ({ seat: p.slot, x: p.x, z: p.z, age: p.t })) : [],
    places: isStore ? [] : placesOf(v, d),
    marks: r.marks.filter((m) => m[1] === d).map((m) => ({ id: m[0], icon: m[4], x: m[2], z: m[3], by: m[5] && v.members.some((q) => q.slot === m[5]) ? m[5] : null })),
    gates: r.gates.filter((g) => g[1] === d).map((g) => ({ kind: g[0] as 1 | 2, x: g[2], z: g[4], far: DIMS[d === 0 ? g[0] : 0].name })),
    store,
    bed: d === 0 && v.bed ? { x: v.bed[0], z: v.bed[2] } : null,
    fall: v.fall && v.fall[0] === d ? { x: v.fall[1], z: v.fall[3] } : null,
    nearEnds: d === 0 ? nearEndsOf(v) : [],
    travel,
    held: d === 0 && !isStore ? heldOf(v) : [],
    plan: planned,
  };
}
/** Each held stone's reach and roads (11.9), as the HUD's strip works them out. */
function heldOf(v: MapInput): MapModel['held'] {
  return v.rpg.held.map((h) => {
    const [n, x, z, , , , b0] = h, r = REACH[n] ?? 0;
    const roads = [0, 1, 2, 3].map((i) => {
      const a = (((b0 + 90 * i) % 360) * Math.PI) / 180, rx = x + 0.5 + Math.sin(a) * r, rz = z + 0.5 + Math.cos(a) * r;
      return { x: rx, z: rz, pending: h[7 + i], here: v.me.dim === 0 && Math.hypot(rx - v.me.x, rz - v.me.z) <= ROAD_NEAR };
    });
    return { x: x + 0.5, z: z + 0.5, r, roads, name: BLOCKS[B['altar' + n]]?.name ?? '' };
  });
}
/** Every crew member's near end from the roster; one's own from one's own stats, which a lone player's roster is not sent. */
function nearEndsOf(v: MapInput): MapModel['nearEnds'] {
  const out: MapModel['nearEnds'] = [], self = v.members.find((m) => m.self);
  for (const m of v.members) if (!m.self && m.bed) out.push({ seat: m.slot, name: m.name, x: m.bed[0], z: m.bed[2], mine: false });
  if (v.bed) out.push({ seat: self?.slot ?? 1, name: self?.name ?? '', x: v.bed[0], z: v.bed[2], mine: true });
  return out;
}
/** Travel to the near end (10.2): a Recall Stone anywhere in the pack, and cold. The fight rule is the host's to judge. */
function travelOf(v: MapInput): MapModel['travel'] {
  const cooling = Math.max(0, Math.ceil(v.recallT));
  if (v.inv.count('recall_stone') <= 0) return { can: false, cooling, why: tx('map.ui:no_stone') };
  if (cooling > 0) return { can: false, cooling, why: tx('map.ui:cooling', { s: cooling }) };
  return { can: true, cooling: 0, why: null };
}
