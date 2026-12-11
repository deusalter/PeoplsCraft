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
import { TURNING_FLAG, chunkHasPostTurningSeam } from '../../sim/worldEvolution';
import type { Climate } from '../../world/gen/climate';
import { elderSites } from '../../world/gen/elders';
import { LANDMARK_KINDS, LANDMARK_SINCE_GEN, LANDMARK_SPECS, type LandmarkKind, landmarkAt } from '../../world/gen/landmarks';
import { storePlan } from '../../world/gen/stores';
import { STRUCTS, type StructType, structAt, structRow } from '../../world/gen/structures';

export interface MapFastTravel {
  kind: 'town' | 'waystone';
  dim: number;
  x: number;
  y: number;
  z: number;
}
export type MapCategory = 'waystone' | 'town' | 'altar' | 'landmark' | 'seam' | 'store' | 'elder' | 'site';
export interface MapPlace {
  id: string;
  kind: string;
  name: string;
  icon: string;
  x: number;
  z: number;
  killed: boolean;
  defeated?: boolean;
  fastTravel?: MapFastTravel;
  category?: MapCategory;
  detail?: string;
}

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
  places: MapPlace[];
  /** Additional biome landmarks discovered deterministically in known regions, deduplicated against `places`. */
  landmarks?: MapPlace[];
  marks: { id: number; icon: number; x: number; z: number; by: number | null }[];
  gates: { kind: 1 | 2; x: number; z: number; far: string }[];
  store: { rooms: { x: number; z: number; w: number; d: number; entered: boolean; fitted: boolean }[] } | null;
  bed: { x: number; z: number } | null; fall: { x: number; z: number } | null;
  nearEnds: { seat: number; name: string; x: number; z: number; mine: boolean }[];
  travel: { can: boolean; cooling: number; why: string | null; charges?: number; freeCharges?: number; hasRecall?: boolean };
  /** The held great stones of the realm shown (11.9): the altar, its reach, and its four roads' points with what each
   *  has pending; `here` a road with the player within ROAD_NEAR of its point. */
  held: { x: number; z: number; r: number; roads: { x: number; z: number; pending: number; here: boolean }[]; name: string }[];
  /** A store's tab: every room of its plan, entered or not, and the passages between rooms entered, for the chart. */
  plan: { rooms: { x: number; z: number; w: number; d: number; entered: boolean; fitted: boolean }[]; halls: { x: number; z: number; w: number; d: number }[] } | null;
}
type Place = MapPlace;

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

/** Localised `ui.crew` display key for each procedural biome landmark kind. */
const LANDMARK_TEXT: Record<LandmarkKind, string> = {
  briar_shrine: 'ui.crew:lm_briar_shrine',
  sun_obelisk: 'ui.crew:lm_sun_obelisk',
  frost_watchtower: 'ui.crew:lm_frost_watchtower',
  mycelial_cathedral: 'ui.crew:lm_mycelial_cathedral',
  skyrift_astrolabe: 'ui.crew:lm_skyrift_astrolabe',
  seam_wayshrine: 'ui.crew:lm_seam_wayshrine',
  tide_temple: 'ui.crew:lm_tide_temple',
  cinder_foundry: 'ui.crew:lm_cinder_foundry',
  whispering_barrows: 'ui.crew:lm_whispering_barrows',
  crystal_sanctum: 'ui.crew:lm_crystal_sanctum',
  eclipse_monolith: 'ui.crew:lm_eclipse_monolith',
  tempest_citadel: 'ui.crew:lm_tempest_citadel',
};
function landmarkName(kind: string): string {
  const key = LANDMARK_TEXT[kind as LandmarkKind];
  return key ? tx(key) : kind;
}
function surfaceY(d: number, x: number, z: number, cl: Climate | null): number {
  if (d === 0 && cl && typeof cl.heightAt === 'function') return Math.max(65, cl.heightAt(x, z) + 1);
  return d === 1 ? 64 : d === 2 ? 148 : 65;
}

/** Work on places' origins stops after this many milliseconds of a call and goes on at the next (10.11). */
const PLACES_MS = 2;
/** Cap on deterministic post-Turning seam outcrops sampled around the player per map update. */
const MAX_SEAM_PINS = 24;
const SEAM_SCAN_R = 24;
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
/** Biome landmark placements over a region's cells, cached and budgeted identically to `scan`. */
const lmScans = new Map<string, { sz: number; list: Place[] }>();
function landmarkScan(id: string, kind: LandmarkKind, sx0: number, sx1: number, sz0: number, sz1: number, v: MapInput, cl: Climate | null): Place[] {
  let s = lmScans.get(id);
  if (!s) { if (lmScans.size > 20000) lmScans.clear(); lmScans.set(id, (s = { sz: sz0, list: [] })); }
  while (s.sz <= sz1) {
    if (performance.now() > until) { short = true; break; }
    for (let sx = sx0; sx <= sx1; sx++) {
      const p = landmarkAt(kind, sx, s.sz, v.seed, cl, v.gen);
      if (p) s.list.push({ id: 'lm:' + kind + `@${sx},${s.sz}`, kind, name: landmarkName(kind), icon: 'site:' + kind, x: p.x, z: p.z, killed: false, category: 'landmark', detail: tx('ui.crew:landmark_detail') });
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
let placesMemo: { key: string; list: Place[]; landmarks: Place[]; short: boolean } | null = null;
/** True while the last places asked for were cut short by their budget: the map asks again at its next frame. */
export const placesPending = (): boolean => !!placesMemo?.short;
function placesOf(v: MapInput, d: number): { list: Place[]; landmarks: Place[] } {
  const r = v.rpg, k = r.known;
  const turning = d === 0 && (v.flags.has(TURNING_FLAG) || v.flags.has('boss:3'));
  const seamPos = turning ? `${Math.floor(v.me.x / 64)},${Math.floor(v.me.z / 64)}` : '';
  const memoKey = `${v.seed},${v.gen},${d},${k.rev},${r.rev.stores},${r.rev.elders},${r.rev.town},${r.rev.pylons},${r.rev.landmarks},${r.rev.seamVeins},${v.flags.size},${seamPos}`;
  if (placesMemo?.key === memoKey && !placesMemo.short) return { list: placesMemo.list, landmarks: placesMemo.landmarks };
  until = performance.now() + PLACES_MS; short = false;
  const out: Place[] = [], extraLandmarks: Place[] = [], seen = new Set<string>(), lmSeenIds = new Set<string>(), base = `${v.seed},${v.gen},${d}`;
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
      for (const p of l) if (known(p.x, p.z)) {
        if (t.key.startsWith('arena')) {
          const defeated = v.flags.has('boss:' + t.key.slice(5));
          put({ ...p, defeated, category: 'altar', detail: tx(defeated ? 'ui.crew:altar_done' : 'ui.crew:altar_live') });
        } else {
          put(p);
        }
        if (t.key === 'fire_ring') fires.push([p.x, p.z]);
      }
    }
    // older animals' sites, once a crew member has seen the animal (10.2)
    for (const m of MOB_LIST) {
      if (!m.elder || !v.flags.has(cxFlag(m.key, 'sight'))) continue;
      const l = sitesOf(`${base},${rx},${rz},${m.key}`, m.key, d, x0 + REGION / 2, z0 + REGION / 2, v);
      for (const [x, z, site] of l ?? []) if (known(x, z)) put({ id: 'elder:' + site, kind: 'elder', name: m.name, icon: 'beast:' + m.key, x, z, killed: r.elders.has(site), category: 'elder' });
    }
  }
  // the stores the crew has entered, and the Sand Stores the fire people told of (sand notch 3)
  for (const [key, rooms] of r.stores) {
    const s = storeKey(key), t = s && structRow(s.kind);
    if (!s || !t || t.dim !== d || !rooms) continue;
    const o = structAt(t, s.rx, s.rz, v.seed, v.climate, v.gen);
    if (o) put({ id: key, kind: s.kind, name: nameOf('site:' + s.kind, s.kind), icon: 'site:' + s.kind, x: o[0], z: o[2], killed: false, category: 'store' });
  }
  const sand = structRow('sand_store');
  if (d === 0 && sand && v.flags.has('notch:s.3')) {
    const size = sand.cell * 16;
    for (const [fx, fz] of fires) {
      const near = (o: [number, number, number]): boolean => (o[0] - fx) ** 2 + (o[2] - fz) ** 2 <= SAND_R * SAND_R;
      for (const p of scan(`${base},${sand.key}@${fx},${fz}`, sand, Math.floor((fx - SAND_R) / size), Math.floor((fx + SAND_R) / size), Math.floor((fz - SAND_R) / size), Math.floor((fz + SAND_R) / size), v, d, near)) put({ ...p, category: 'store' });
    }
  }
  // Living Town Hub pin (Overworld) with Rank & housed count detail + fast-travel target
  if (d === 0 && (r.town?.hub || (r.town?.housed ?? 0) > 0)) {
    const hub = r.town.hub ?? (v.bed ? [v.bed[0], v.bed[1], v.bed[2]] : [0, 64, 0]);
    const hx = Math.round(hub[0]), hy = Math.round(hub[1]), hz = Math.round(hub[2]);
    put({
      id: 'town:hub', kind: 'town', name: tx('ui.crew:town_hub'), icon: 'site:town', x: hx, z: hz, killed: false,
      category: 'town', fastTravel: { kind: 'town', dim: 0, x: hx, y: hy, z: hz },
      detail: tx('ui.crew:town_detail', { rank: r.town.rank ?? 1, n: r.town.housed ?? 0 }),
    });
  }
  // Placed Waystone Pylons matching this realm
  for (const [pd, px, py, pz] of r.pylons ?? []) {
    if (pd !== d) continue;
    const ix = Math.round(px), iy = Math.round(py), iz = Math.round(pz);
    put({
      id: 'waystone:' + `${pd},${ix},${iy},${iz}`, kind: 'waystone', name: tx('ui.crew:waystone'), icon: 'site:waystone',
      x: ix, z: iz, killed: false, category: 'waystone',
      fastTravel: { kind: 'waystone', dim: pd, x: ix, y: iy, z: iz },
      detail: tx('ui.crew:waystone_tip'),
    });
  }
  // Discovered biome landmarks mirrored from host (seam_wayshrine promotes to an unlocked fast-travel Waystone)
  const lmPos: [string, number, number][] = [];
  const hasLmNear = (kind: string, x: number, z: number): boolean => lmPos.some(([lk, lx, lz]) => lk === kind && (lx - x) ** 2 + (lz - z) ** 2 <= 400);
  const cl = d === 0 && v.climate && typeof v.climate.heightAt === 'function' ? v.climate : null;
  for (const [kind, ld, lx, lz] of r.landmarks ?? []) {
    if (ld !== d) continue;
    const ix = Math.round(lx), iz = Math.round(lz);
    if (hasLmNear(kind, ix, iz)) continue;
    lmPos.push([kind, ix, iz]);
    const lmName = landmarkName(kind);
    if (kind === 'seam_wayshrine') {
      const iy = surfaceY(d, ix, iz, cl);
      put({
        id: 'wayshrine:' + `${d},${ix},${iz}`, kind: 'waystone', name: lmName, icon: 'site:waystone',
        x: ix, z: iz, killed: false, category: 'waystone',
        fastTravel: { kind: 'waystone', dim: d, x: ix, y: iy, z: iz },
        detail: tx('ui.crew:waystone_tip'),
      });
    } else {
      put({
        id: 'landmark:' + kind + `@${ix},${iz}`, kind, name: lmName, icon: 'site:' + kind,
        x: ix, z: iz, killed: false, category: 'landmark', detail: tx('ui.crew:landmark_detail'),
      });
    }
  }
  // Additional biome landmarks found deterministically inside known regions (cached & budgeted within PLACES_MS)
  if (v.gen >= LANDMARK_SINCE_GEN && (d !== 0 || cl !== null)) {
    const dimLandmarks = LANDMARK_KINDS.filter((kind) => LANDMARK_SPECS[kind].dim === d);
    for (const [rx, rz] of regions) {
      const x0 = rx * REGION, z0 = rz * REGION;
      for (const kind of dimLandmarks) {
        const size = LANDMARK_SPECS[kind].cell * 16;
        const l = landmarkScan(`${base},${rx},${rz},${kind}`, kind, Math.floor(x0 / size), Math.floor((x0 + REGION - 1) / size), Math.floor(z0 / size), Math.floor((z0 + REGION - 1) / size), v, cl);
        for (const p of l) {
          if (!known(p.x, p.z) || lmSeenIds.has(p.id) || hasLmNear(p.kind, p.x, p.z)) continue;
          lmSeenIds.add(p.id);
          lmPos.push([p.kind, p.x, p.z]);
          extraLandmarks.push(p);
        }
      }
    }
  }
  // Era-II Turning Seam Veins in Overworld: recorded fissures + sparse deterministic nearest known seam chunks
  if (turning) {
    const seamChunks = new Set<string>();
    for (const [sx, sz] of r.seamVeins ?? []) {
      const ix = Math.round(sx), iz = Math.round(sz);
      seamChunks.add(`${Math.floor(ix / 16)},${Math.floor(iz / 16)}`);
      put({
        id: 'seam:' + `${ix},${iz}`, kind: 'seam', name: tx('ui.crew:seam_vein'), icon: 'site:seam',
        x: ix, z: iz, killed: false, category: 'seam', detail: tx('ui.crew:seam_detail'),
      });
    }
    const pcx = Math.floor(v.me.x / 16), pcz = Math.floor(v.me.z / 16);
    let added = 0;
    for (let rad = 0; rad <= SEAM_SCAN_R && added < MAX_SEAM_PINS; rad++) {
      if (performance.now() > until) break;
      for (let dz = -rad; dz <= rad && added < MAX_SEAM_PINS; dz++) {
        for (let dx = -rad; dx <= rad && added < MAX_SEAM_PINS; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== rad) continue;
          const chx = pcx + dx, chz = pcz + dz;
          const wx = chx * 16 + 8, wz = chz * 16 + 8;
          if (!known(wx, wz)) continue;
          const ck = `${chx},${chz}`;
          if (seamChunks.has(ck) || !chunkHasPostTurningSeam(v.seed, chx, chz)) continue;
          seamChunks.add(ck);
          put({
            id: 'seam_c:' + `${chx},${chz}`, kind: 'seam', name: tx('ui.crew:seam_vein'), icon: 'site:seam',
            x: wx, z: wz, killed: false, category: 'seam', detail: tx('ui.crew:seam_detail'),
          });
          added++;
        }
      }
    }
  }
  placesMemo = { key: memoKey, list: out, landmarks: extraLandmarks, short };
  return { list: out, landmarks: extraLandmarks };
}
function placeOf(t: StructType, rx: number, rz: number, x: number, z: number): Place {
  const category: MapCategory = t.key.startsWith('arena') ? 'altar' : STORE_ROWS.has(t.key) ? 'store' : 'site';
  return { id: `${t.key}@${rx},${rz}`, kind: t.key, name: nameOf('site:' + t.key, t.key), icon: 'site:' + t.key, x, z, killed: false, category };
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
  const found = isStore ? { list: [], landmarks: [] } : placesOf(v, d);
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
    places: found.list,
    landmarks: found.landmarks,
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
/** Travel to the near end, Town Hub, or an unlocked Waystone (10.2): a Recall Stone, Waystone Charges, or free Town charges, and cold. */
function travelOf(v: MapInput): MapModel['travel'] {
  const cooling = Math.max(0, Math.ceil(v.recallT));
  const hasRecall = v.inv.count('recall_stone') > 0;
  const freeCharges = Math.max(0, v.rpg.town?.freeCharges ?? 0);
  const charges = v.inv.count('waystone_charge');
  if (!hasRecall && freeCharges <= 0 && charges <= 0) return { can: false, cooling, why: tx('map.ui:no_stone'), charges, freeCharges, hasRecall };
  if (cooling > 0) return { can: false, cooling, why: tx('map.ui:cooling', { s: cooling }), charges, freeCharges, hasRecall };
  return { can: true, cooling: 0, why: null, charges, freeCharges, hasRecall };
}
