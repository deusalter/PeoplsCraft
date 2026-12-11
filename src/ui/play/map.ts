// The world map (lane C, docs/ui/WIRING.md 2.1, 3.9): the kit's map fed from `mapModel`. The chart's ground is a kept
// picture worked out a strip at a time within 4 ms of a frame and drawn again only when what it shows changes (a realm,
// a zoom, a pan, ground newly known); the marks over it are the screen's. A left press on the chart sends `mark`, a
// right press `unmark`, Travel `travel`: what the old web map sent.
import { tx } from '../../core/text';
import { BIOMES } from '../../data/biomes';
import { DIMS } from '../../data/dims';
import { CELL } from '../../data/map';
import { clock } from '../kit/font/measure';
import type { KeyEv } from '../kit/node';
import { type GroundSource, type GroundTone, KeptPicture, type StorePlanView, chartUnit, groundJob, storeJob } from '../kit/parts/chart';
import { CHART_H, CHART_W, type ChartThing, type MapRow, type MapView, type PlaceGlyph, mapScreen } from '../kit/screens/play/mapview';
import { type MapFastTravel, type MapModel, type MapPlace, placesPending } from '../models/map';
import {
  type MapLandmarkFilters,
  type MapLandmarkGroup,
  defaultLandmarkFilters,
  mapLandmarksInViewport,
} from '../models/mapLandmarks';
import type { PlayGame } from './game';
import { type PlayWindow, makeHost, sendClosed } from './host';

/** Strides to the unit on the living ground and the other realms (DIRECTION, World map). At 1 a known part of a cell
 *  (8 strides) is 8 units square: coarse, but the ground of a crew's first evening is a patch of 60 strides, which at 4
 *  was a tenth of the chart's width. */
const ZOOMS = [8, 4, 2, 1] as const;
/** The model's scale for a zoom: it knows 8, 4 and 2. */
const scaleOf = (z: number): 8 | 4 | 2 => (z >= 8 ? 8 : z >= 4 ? 4 : 2);
/** The rooms of a store the crew knows: entered, or seen fitted shut. */
const knownRooms = (m: MapModel) => m.plan?.rooms.filter((r) => r.entered || r.fitted) ?? [];

/** A sealed store's three steps, each half the last, the closest the one where what is known of it, with three strides
 *  round it, fills the well but for 4 units at each side (DIRECTION, World map, First), on a whole number of units to the stride so that a room's edges
 *  stay sharp. The direction's 4, 2 and 1.5 were for the mock's rooms of 40 to 70 strides; the game's rooms are 9, and
 *  a fit rounded up to an eighth of a stride left one room a fifth of the well. */
function storeZooms(m: MapModel): number[] {
  const rooms = knownRooms(m);
  if (!rooms.length) return [4, 2, 1];
  const ext = Math.max(Math.max(...rooms.map((r) => r.x + r.w)) - Math.min(...rooms.map((r) => r.x)), Math.max(...rooms.map((r) => r.z + r.d)) - Math.min(...rooms.map((r) => r.z))) + 6;
  const fit = 1 / Math.max(1, Math.min(8, Math.floor((CHART_W - 8) / ext)));
  return [fit * 4, fit * 2, fit];
}

/** The middle of what is known of a store, where its chart is centred until it is panned. */
function storeCentre(m: MapModel): { x: number; z: number } | null {
  const rooms = knownRooms(m);
  if (!rooms.length) return null;
  const x0 = Math.min(...rooms.map((r) => r.x)), x1 = Math.max(...rooms.map((r) => r.x + r.w));
  const z0 = Math.min(...rooms.map((r) => r.z)), z1 = Math.max(...rooms.map((r) => r.z + r.d));
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
}
/** The interface's clock in milliseconds: the page's, or the game's own time in a world stepped by its script. */
const now = (): number => (typeof document === 'undefined' ? performance.now() : makeHost().root.t * 1000);
/** The model is asked again this often while the map is open: friends move, pings come and go. */
const MODEL_MS = 250;
/** Of each frame, at most this many milliseconds go to working out the chart's ground (map 5, fault 8). */
const BUDGET_MS = 4;
/** The rows the list shows over the kinds of mark (W6: 96 tall, rows of 11). */
const LIST_ROWS = 8;

const g8 = (k: string): GroundTone['marks'] => k as GroundTone['marks'];
/** Strides from where Travel would take one within which one already stands there. */
const AT_END = 6;
/** Each realm's kinds of ground (src/data/map.ts GROUND_KINDS) in the chart's fixed palette (W2): face, lit, edge,
 *  how high it stands, the marks its plain face carries. */
export const TONES: readonly (readonly GroundTone[])[] = [
  [
    { face: 'arm.dk', lit: 'arm', edge: 'arm.dk', height: 0, marks: g8('water'), water: true },
    { face: 'timber.hi', lit: 'salt', edge: 'timber.face', height: 1, marks: g8('sand') },
    { face: 'growth', lit: 'growth.lt', edge: 'growth.dk', height: 2, marks: g8('grass') },
    { face: 'growth.dk', lit: 'growth', edge: 'root.1', height: 3, marks: g8('forest') },
    { face: 'stone.lt', lit: 'stone.hi', edge: 'stone.sh', height: 4, marks: g8('cold') },
    { face: 'stone.face', lit: 'stone.lt', edge: 'stone.sh', height: 5, marks: g8('stone') },
    { face: 'clay.dk', lit: 'clay.sh', edge: 'clay.pit', height: 2 },
    { face: 'salt', lit: 'salt', edge: 'stone.lt', height: 6, marks: g8('snow') },
  ],
  [
    { face: 'stone.dk', lit: 'stone.sh', edge: 'root.1', height: 3 },
    { face: 'cyan.dk', lit: 'cyan.lt', edge: 'root.1', height: 1 },
    { face: 'violet.dk', lit: 'violet.lt', edge: 'root.1', height: 2 },
    { face: 'arm.dk', lit: 'arm', edge: 'arm.dk', height: 0, marks: g8('water'), water: true },
  ],
  [
    { face: 'growth', lit: 'growth.lt', edge: 'growth.dk', height: 1, marks: g8('grass') },
    { face: 'root.2', lit: 'root.3', edge: 'root.1', height: 0 },
  ],
];
const TAB_ICONS = ['grass', 'gloomcap_teal', 'skyturf'];

const seatOf = (slot: number): number => (slot % 8) + 1;
const WINDS = ['realm:dir.e', 'realm:dir.se', 'realm:dir.s', 'realm:dir.sw', 'realm:dir.w', 'realm:dir.nw', 'realm:dir.n', 'realm:dir.ne'];
/** How far and which way, "213 m north-east". */
function way(fx: number, fz: number, x: number, z: number): string {
  const dx = x - fx, dz = z - fz;
  return tx('ui.crew:way', { n: Math.round(Math.hypot(dx, dz)), dir: tx(WINDS[((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) % 8) + 8) % 8]) });
}
/** One's own arrow by the way one faces: north, east, south, west (the game faces -z at a yaw of 0). */
const facing = (yaw: number): number => ((Math.round(-yaw / (Math.PI / 2)) % 4) + 4) % 4;

function glyphOf(p: MapPlace): PlaceGlyph {
  if (p.category === 'town' || p.kind === 'town') return 'town';
  if (p.category === 'waystone' || p.kind === 'waystone') return 'waystone';
  if (p.category === 'seam' || p.kind === 'seam') return 'seam';
  if (p.category === 'landmark') return 'landmark';
  if (p.kind === 'village') return 'village';
  if (p.kind.startsWith('arena')) return p.defeated ? 'altar_done' : 'altar';
  if (p.kind === 'elder') return 'elder';
  if (/store|dungeon/.test(p.kind)) return 'store';
  return 'site';
}

export function mapWindow(g: PlayGame, close: () => void): PlayWindow {
  const pic = new KeptPicture(CHART_W, CHART_H), grab = { x: 0, z: 0, panned: false };
  let tab: 0 | 1 | 2 | string = g.dim as 0 | 1 | 2;
  const zoomI = { ground: 1, store: 2 };
  /** Where the chart is centred on a realm's tab until it is panned: the middle of the known ground and the crew. */
  let home: { x: number; z: number } | null = null;
  /** Where the chart is centred when it was panned or a row chosen; null follows the player (or the store's plan). */
  let pan: { x: number; z: number } | null = null;
  let chosenId: string | null = null, kind = 0, allPlaces = false;
  let landmarkFilters: MapLandmarkFilters = defaultLandmarkFilters();
  let landmarkCounts: Record<MapLandmarkGroup, number> = { dungeon: 0, cavern: 0, sky_island: 0, trial: 0 };
  let m: MapModel = g.mapInput(tab, 4), modelAt = now(), stamp = 0, sig = '', lastRpgSig = '';
  let ui: { invalidate(): void } | null = null;
  let travelTargets = new Map<string, MapFastTravel>();
  tab = m.tab;
  const rpgRevSig = (): string => `${g.rpg.rev.town}|${g.rpg.rev.pylons}|${g.rpg.rev.landmarks}|${g.rpg.rev.seamVeins}|${g.flags?.size ?? 0}`;
  const filterRevSig = (): string => `${+landmarkFilters.dungeon}${+landmarkFilters.cavern}${+landmarkFilters.sky_island}${+landmarkFilters.trial}`;

  const isStore = (): boolean => typeof m.tab === 'string';
  const zooms = (): readonly number[] => (isStore() ? storeZooms(m) : ZOOMS);
  const zoom = (): number => (isStore() ? storeZooms(m)[zoomI.store] : ZOOMS[zoomI.ground]);
  const realm = (): number => (typeof m.tab === 'number' ? m.tab : -1);
  const centre = (): { x: number; z: number } => { const c = pan ?? (isStore() ? storeCentre(m) : home) ?? m.centre; return { x: Math.round(c.x), z: Math.round(c.z) }; };

  /**
   * The zoom and centre a realm's chart opens at (DIRECTION, World map, First): the closest zoom at which the ground
   * walked round oneself and the friends in the realm, with them, fills the well but for 4 units at each side, centred
   * on its middle. The ground taken is the known cells joined to where they stand, a gap of two cells or less still
   * joining: a patch walked far off (an older animal's site seen once) left the crew's ground a heap at the farthest
   * zoom, 95 of every 100 units of the well bare parchment. With nobody in the realm, all it knows within reach.
   */
  function fit(): void {
    home = null;
    if (isStore()) return;
    const d = realm(), c = m.centre, reach = (CHART_W / 2) * ZOOMS[0];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const take = (x: number, z: number): void => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
    const cx0 = Math.floor((c.x - reach) / CELL), cx1 = Math.floor((c.x + reach) / CELL);
    const cz0 = Math.floor((c.z - reach) / CELL), cz1 = Math.floor((c.z + reach) / CELL);
    const gw = cx1 - cx0 + 1, gh = cz1 - cz0 + 1;
    // 0: unknown, 1: known, 2: joined to the crew
    const grid = new Uint8Array(gw * gh);
    let anyKnown = false;
    for (let cz = cz0; cz <= cz1; cz++) {
      const row = (cz - cz0) * gw;
      for (let cx = cx0; cx <= cx1; cx++) if (g.rpg.known.has(d, cx, cz)) { grid[row + (cx - cx0)] = 1; anyKnown = true; }
    }
    const crew: [number, number][] = [];
    if (m.me && realm() === g.dim) crew.push([m.me.x, m.me.z]);
    for (const f of m.friends) if (Math.abs(f.x - c.x) <= reach && Math.abs(f.z - c.z) <= reach) crew.push([f.x, f.z]);
    if (anyKnown) {
      const todo: number[] = [];
      for (const [x, z] of crew) {
        const px = Math.floor(x / CELL) - cx0, pz = Math.floor(z / CELL) - cz0;
        const xA = Math.max(0, px - 3), xB = Math.min(gw - 1, px + 3);
        const zA = Math.max(0, pz - 3), zB = Math.min(gh - 1, pz + 3);
        for (let lz = zA; lz <= zB; lz++) {
          const row = lz * gw;
          for (let lx = xA; lx <= xB; lx++) {
            const k = row + lx;
            if (grid[k] === 1) { grid[k] = 2; todo.push(k); }
          }
        }
      }
      if (todo.length) {
        let head = 0;
        while (head < todo.length) {
          const k = todo[head++];
          const lx = k % gw, lz = (k - lx) / gw;
          const cx = cx0 + lx, cz = cz0 + lz;
          take(cx * CELL, cz * CELL); take((cx + 1) * CELL, (cz + 1) * CELL);
          const xA = Math.max(0, lx - 3), xB = Math.min(gw - 1, lx + 3);
          const zA = Math.max(0, lz - 3), zB = Math.min(gh - 1, lz + 3);
          for (let nz = zA; nz <= zB; nz++) {
            const row = nz * gw;
            for (let nx = xA; nx <= xB; nx++) {
              const nk = row + nx;
              if (grid[nk] === 1) { grid[nk] = 2; todo.push(nk); }
            }
          }
        }
      } else {
        for (let lz = 0; lz < gh; lz++) {
          const row = lz * gw, cz = cz0 + lz;
          for (let lx = 0; lx < gw; lx++) if (grid[row + lx] === 1) {
            const cx = cx0 + lx;
            take(cx * CELL, cz * CELL); take((cx + 1) * CELL, (cz + 1) * CELL);
          }
        }
      }
    }
    for (const [x, z] of crew) take(x, z);
    if (x0 > x1) return;
    const half = Math.max(x1 - x0, z1 - z0) / 2, room = CHART_W / 2 - 4;
    let i = ZOOMS.length - 1;
    while (i > 0 && half > room * ZOOMS[i]) i--;
    zoomI.ground = i;
    home = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  }

  function refresh(): void {
    m = g.mapInput(tab, isStore() ? 2 : scaleOf(ZOOMS[zoomI.ground]));
    tab = m.tab; modelAt = now(); lastRpgSig = rpgRevSig();
    const z = zoom(), u = (v: number): number => Math.round(v / z);
    const next = JSON.stringify([m.tabs.map((t) => t.key), m.tab, m.me && [u(m.me.x), u(m.me.z), facing(m.me.yaw)], m.friends.map((f) => [f.seat, u(f.x), u(f.z)]),
      m.marks.map((k) => [k.id, k.by]), m.pings.map((p) => [p.seat, u(p.x), u(p.z)]), m.travel, m.places.length, m.places.filter((p) => p.killed).length,
      m.places.filter((p) => p.defeated).length, m.landmarks?.length ?? 0, lastRpgSig,
      m.nearEnds.map((n) => [n.seat, u(n.x), u(n.z)]), m.fall, m.held.map((h) => h.roads.map((r) => [r.pending, r.here])), m.plan?.rooms.map((r) => r.entered)]);
    if (next !== sig) { sig = next; stamp++; }
  }

  fit();
  refresh();

  /** The ground of the realm shown, for the picture: its kind at a point, -1 where nobody has walked. */
  const ground = (d: number): GroundSource => ({
    tones: TONES[d] ?? TONES[0],
    kindAt: (x, z, work) => {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      if (!g.rpg.known.has(d, cx, cz)) return -1;
      const sub = m.sub(cx, cz, work);
      if (!sub) return undefined;
      return sub[Math.min(3, Math.floor((z - cz * CELL) / (CELL / 4))) * 4 + Math.min(3, Math.floor((x - cx * CELL) / (CELL / 4)))];
    },
  });

  function planView(): StorePlanView {
    const p = m.plan ?? { rooms: [], halls: [] };
    return {
      rooms: p.rooms.filter((r) => r.entered || r.fitted).map((r) => ({ x: r.x, z: r.z, w: r.w, d: r.d, sealed: !r.entered })),
      halls: p.halls,
    };
  }

  /** The picture is of the realm or store, zoom and centre shown, and of the ground known; worked a strip at a time. */
  function work(): void {
    const c = centre(), z = zoom(), d = realm();
    const key = `${String(m.tab)}|${z}|${c.x}|${c.z}|${d >= 0 ? g.rpg.known.rev : g.rpg.rev.stores}`;
    pic.begin(key, () => (d < 0 ? storeJob(planView(), CHART_W, CHART_H, z, ...chartUnit(CHART_W, CHART_H, z, c.x, c.z, 0, 0)) : groundJob(ground(d), CHART_W, CHART_H, z, c.x, c.z)));
    if (!pic.done) pic.step(BUDGET_MS);
  }

  function things(): ChartThing[] {
    const out: ChartThing[] = [];
    const targets = new Map<string, MapFastTravel>();
    const self = g.social.list().find((f) => f.self);
    const seenPlace = new Set<string>();
    const allPlacesList = m.landmarks?.length ? [...m.places, ...m.landmarks] : m.places;
    for (const p of allPlacesList) {
      if (seenPlace.has(p.id)) continue;
      seenPlace.add(p.id);
      const hasFt = !!p.fastTravel;
      if (p.fastTravel) targets.set(p.id, p.fastTravel);
      out.push({
        kind: 'place', x: p.x, z: p.z,
        name: p.killed ? `${p.name} ${tx('map.ui:killed')}` : p.name,
        glyph: glyphOf(p), grey: p.killed,
        detail: p.detail, fastTravel: hasFt, travelKey: hasFt ? p.id : undefined,
      });
    }
    travelTargets = targets;
    const counts: Record<MapLandmarkGroup, number> = { dungeon: 0, cavern: 0, sky_island: 0, trial: 0 };
    if (!isStore() && realm() >= 0) {
      const c = centre(), z = zoom(), d = realm();
      const halfW = (CHART_W / 2 + 16) * z;
      const halfH = (CHART_H / 2 + 16) * z;
      const viewportLandmarks = mapLandmarksInViewport({
        dim: d,
        seed: g.seed,
        gen: g.gen,
        climate: d === 0 ? g.climate : null,
        minX: c.x - halfW,
        minZ: c.z - halfH,
        maxX: c.x + halfW,
        maxZ: c.z + halfH,
      });
      for (const lm of viewportLandmarks) counts[lm.group]++;
      for (const lm of viewportLandmarks) {
        if (!landmarkFilters[lm.group] || seenPlace.has(lm.id)) continue;
        seenPlace.add(lm.id);
        out.push({
          kind: 'place',
          x: lm.x,
          z: lm.z,
          name: lm.name,
          glyph: lm.glyph,
          detail: lm.detail,
        });
      }
    }
    landmarkCounts = counts;
    for (const q of m.gates) out.push({ kind: 'place', x: q.x, z: q.z, name: q.far, glyph: 'gate' });
    for (const h of m.held) for (const r of h.roads) out.push({ kind: 'road', x: r.x, z: r.z, name: tx('ui.crew:road', { n: r.pending }), count: r.pending, here: r.here, away: Math.atan2(r.z - h.z, r.x - h.x) });
    for (const k of m.marks) out.push({ kind: 'mark', x: k.x, z: k.z, name: tx(`mark.name:${['point', 'house', 'danger', 'store', 'stone', 'gate', 'ore', 'path'][k.icon] ?? 'point'}`), icon: k.icon, seat: k.by === null ? undefined : seatOf(k.by), id: k.id });
    for (const n of m.nearEnds) out.push({ kind: 'bed', x: n.x, z: n.z, name: n.mine ? tx('map.ui:bed') : tx('map.ui:near_end', { name: n.name }), seat: seatOf(n.seat), mine: n.mine });
    if (m.bed && !m.nearEnds.some((n) => n.mine)) out.push({ kind: 'bed', x: m.bed.x, z: m.bed.z, name: tx('map.ui:bed'), mine: true });
    if (m.fall) out.push({ kind: 'fall', x: m.fall.x, z: m.fall.z, name: tx('map.ui:fall') });
    for (const p of m.pings) out.push({ kind: 'ping', x: p.x, z: p.z, name: '', seat: seatOf(p.seat) });
    const crew = g.social.list();
    for (const f of m.friends) {
      const who = crew.find((c) => c.slot === f.seat);
      out.push({ kind: 'friend', x: f.x, z: f.z, name: f.name, seat: seatOf(f.seat), id: f.seat, fallen: !!who && g.social.state(who) === 'fallen' });
    }
    if (m.me) out.push({ kind: 'me', x: m.me.x, z: m.me.z, name: self?.name ?? '', seat: seatOf(self?.slot ?? 0), facing: facing(m.me.yaw) });
    return out;
  }

  /** Whether a point stands in a room or passage of the store shown. */
  const inPlan = (x: number, z: number): boolean => !!m.plan?.rooms.some((r) => r.entered && x >= r.x - 2 && x <= r.x + r.w + 2 && z >= r.z - 2 && z <= r.z + r.d + 2);

  function rows(list: ChartThing[]): MapRow[] {
    const distOf = (x: number, z: number): string | undefined => {
      if (!m.me || (!isStore() && realm() !== g.dim)) return undefined;
      return `${Math.round(Math.hypot(x - m.me.x, z - m.me.z))}m`;
    };
    const crew = list.filter((t) => (t.kind === 'me' || t.kind === 'friend') && (!isStore() || inPlan(t.x, t.z)))
      .sort((a, b) => Number(b.kind === 'me') - Number(a.kind === 'me'));
    const crewRows: MapRow[] = crew.map((t) => ({
      id: `row:map.${t.kind === 'me' ? 'self' : 'friend.' + (t.id ?? t.seat)}`, name: t.name, colour: undefined,
      dist: t.kind === 'me' ? undefined : distOf(t.x, t.z), group: 'crew', thing: t, at: { x: t.x, z: t.z },
    }));
    if (isStore()) return crewRows;
    // places: beds first, then fast-travel destinations (Town Hub, Waystones), fall, altars, gates, landmarks, seams, and the rest
    const rankOf = (t: ChartThing): number => {
      if (t.kind === 'bed') return 0;
      if (t.glyph === 'town') return 1;
      if (t.glyph === 'waystone') return 2;
      if (t.kind === 'fall') return 3;
      if (t.glyph === 'altar' || t.glyph === 'altar_done') return 4;
      if (t.glyph === 'gate') return 5;
      if (t.glyph === 'dungeon' || t.glyph === 'trial_altar') return 6;
      if (t.glyph === 'sky_island' || t.glyph === 'cavern_quartz' || t.glyph === 'cavern_magma' || t.glyph === 'cavern_fungal') return 7;
      if (t.glyph === 'landmark') return 8;
      if (t.glyph === 'seam') return 9;
      return 10;
    };
    const places = list.filter((t) => t.kind === 'bed' || t.kind === 'fall' || t.kind === 'place')
      .sort((a, b) => rankOf(a) - rankOf(b) || Number(b.mine ?? 0) - Number(a.mine ?? 0));
    const placeRows: MapRow[] = places.map((t, i) => ({
      id: t.travelKey ? 'row:map.ft.' + t.travelKey : 'row:map.' + t.kind + '.' + i,
      name: t.kind === 'place' && t.grey ? t.name.replace(` ${tx('map.ui:killed')}`, '') : t.name,
      note: t.grey ? tx('map.ui:killed') : t.glyph === 'altar_done' ? tx('ui.crew:altar_tag') : undefined,
      dist: distOf(t.x, t.z), group: 'place', thing: t, at: { x: t.x, z: t.z },
    }));
    // each held stone heads the places, with the road's mark, saying how many are still to come by its roads: the
    // numbers on the chart's road marks had nothing that said what they counted
    const heldRows: MapRow[] = m.held.map((h, i) => ({
      id: `row:map.held.${i}`, name: tx('ui.crew:held_row', { n: h.roads.reduce((a, r) => a + r.pending, 0) }),
      dist: distOf(h.x, h.z), group: 'place', thing: { kind: 'road', x: h.x, z: h.z, name: h.name }, at: { x: h.x, z: h.z },
    }));
    placeRows.unshift(...heldRows);
    // the marks set on this chart, after the crew, each with the mark the chart draws, so that one can be found again
    const markRows: MapRow[] = list.filter((t) => t.kind === 'mark').map((t) => ({
      id: `row:map.mark.${t.id}`, name: t.name, dist: distOf(t.x, t.z), group: 'mark', thing: t, at: { x: t.x, z: t.z },
    }));
    const room = Math.max(1, LIST_ROWS - crewRows.length - markRows.length);
    let shown = placeRows;
    if (!allPlaces && placeRows.length > room) {
      shown = placeRows.slice(0, room - 1);
      shown.push({ id: 'row:map.more', name: tx('ui.crew:more_places', { n: placeRows.length - shown.length }), group: 'place', more: true });
    }
    if (shown.length && (crewRows.length || markRows.length)) shown[shown.length - 1] = { ...shown[shown.length - 1], rule: true };
    if (markRows.length && crewRows.length) crewRows[crewRows.length - 1] = { ...crewRows[crewRows.length - 1], rule: true };
    return [...shown, ...crewRows, ...markRows];
  }

  const atTarget = (target: MapFastTravel): boolean =>
    g.dim === target.dim && Math.hypot(g.player.x - (target.x + 0.5), g.player.z - (target.z + 0.5)) < AT_END;

  const nearPylon = (): boolean =>
    (g.rpg.pylons ?? []).some(([d, px, py, pz]) => d === g.dim && Math.hypot(px + 0.5 - g.player.x, py - g.player.y, pz + 0.5 - g.player.z) <= 8);

  const fastTravelState = () => {
    const t = m.travel;
    const hasRecall = t.hasRecall ?? g.inv.count('recall_stone') > 0;
    const freeCharges = t.freeCharges ?? g.rpg.town?.freeCharges ?? 0;
    const charges = t.charges ?? g.inv.count('waystone_charge');
    return { t, hasRecall, freeCharges, charges, linked: nearPylon() };
  };

  const canFastTravelTo = (target: MapFastTravel): boolean => {
    const { t, hasRecall, freeCharges, charges, linked } = fastTravelState();
    if (t.cooling > 0 || atTarget(target)) return false;
    if (target.kind === 'town') return hasRecall || freeCharges > 0 || charges > 0;
    return linked || freeCharges > 0 || charges > 0;
  };

  const sendFastTravel = (target: MapFastTravel): void => {
    g.session.send({
      t: 'travel',
      to: {
        kind: target.kind,
        dim: Math.round(target.dim),
        x: Math.round(target.x),
        y: Math.round(target.y),
        z: Math.round(target.z),
      },
    });
    close();
  };

  function travel(chosenRow: MapRow | undefined): MapView['travel'] {
    const { t, hasRecall, freeCharges, charges, linked } = fastTravelState();
    const target = chosenRow?.thing?.fastTravel && chosenRow.thing.travelKey ? travelTargets.get(chosenRow.thing.travelKey) : undefined;
    if (target) {
      const distWay = g.dim === target.dim ? way(g.player.x, g.player.z, target.x, target.z) : null;
      if (target.kind === 'town') {
        const hasWay = hasRecall || freeCharges > 0 || charges > 0;
        const label = t.cooling > 0 && hasWay ? tx('ui.crew:cooling', { s: clock(t.cooling) }) : tx('ui.crew:travel_town');
        if (!hasWay) return { label, disabled: true, line: tx('ui.crew:no_charges'), refused: true, way: distWay };
        if (atTarget(target)) return { label, disabled: true, line: tx('ui.crew:travel_here'), refused: true, way: null };
        const line = hasRecall
          ? tx('ui.crew:town_recall')
          : freeCharges > 0
            ? tx('ui.crew:town_free_charges', { n: freeCharges })
            : tx('ui.crew:waystone_charges', { n: charges });
        return { label, disabled: t.cooling > 0, line, refused: false, way: distWay };
      }
      const hasWay = linked || freeCharges > 0 || charges > 0;
      const label = t.cooling > 0 && hasWay ? tx('ui.crew:cooling', { s: clock(t.cooling) }) : tx('ui.crew:travel_waystone');
      if (!hasWay) return { label, disabled: true, line: tx('ui.crew:no_waystone_charge'), refused: true, way: distWay };
      if (atTarget(target)) return { label, disabled: true, line: tx('ui.crew:travel_here'), refused: true, way: null };
      const line = linked
        ? tx('ui.crew:waystone_linked')
        : freeCharges > 0
          ? tx('ui.crew:waystone_free', { n: freeCharges })
          : tx('ui.crew:waystone_charges', { n: charges });
      return { label, disabled: t.cooling > 0, line, refused: false, way: distWay };
    }
    const label = t.can && hasRecall ? tx('map.ui:travel') : t.cooling > 0 && hasRecall ? tx('ui.crew:cooling', { s: clock(t.cooling) }) : tx('map.ui:travel');
    if (!hasRecall) return { label, disabled: true, line: tx('ui.crew:no_stone'), refused: true, way: null };
    const bed = m.nearEnds.find((n) => n.mine) ?? m.bed;
    const here = !isStore() && realm() === 0 && g.dim === 0 && bed;
    // Standing where the stone would take one, Travel is disabled and says so: pressed there, it closed the map, spent
    // the stone's cooling and moved the player nowhere, with no word.
    const to = bed ? [bed.x + 0.5, bed.z + 0.5] : [g.worldSpawn[0] + 0.5, g.worldSpawn[1] + 0.5];
    if (g.dim === 0 && Math.hypot(g.player.x - to[0], g.player.z - to[1]) < AT_END) return { label, disabled: true, line: tx('ui.crew:recall_here'), refused: true, way: null };
    return { label, disabled: !t.can, line: tx(bed ? 'ui.crew:recall_bed' : 'ui.crew:recall_spawn'), refused: false, way: here && bed ? way(g.player.x, g.player.z, bed.x, bed.z) : null };
  }

  function under(x: number, z: number, t: ChartThing | null): string {
    if (t?.name) return t.name;
    if (isStore()) {
      const r = m.plan?.rooms.find((q) => x >= q.x && x < q.x + q.w && z >= q.z && z < q.z + q.d && (q.entered || q.fitted));
      return tx(!r ? 'ui.crew:room_none' : r.entered ? 'ui.crew:room' : 'ui.crew:room_shut');
    }
    const d = realm();
    // the dotted ring is a held stone's reach: named where the pointer is within two units of it
    const ring = m.held.find((h) => Math.abs(Math.hypot(x - h.x, z - h.z) - h.r) <= 2 * zoom());
    if (ring) return tx('ui.crew:reach', { stone: ring.name });
    if (!g.rpg.known.has(d, Math.floor(x / CELL), Math.floor(z / CELL))) return tx('ui.crew:at_unwalked', { x, z });
    const country = d === 0 ? BIOMES[g.climate.biomeAt(x, z)]?.name ?? DIMS[0].name : DIMS[d].name;
    return tx('ui.crew:at', { x, z, country });
  }

  const choose = (r: MapRow | undefined): void => {
    if (!r || r.head) return;
    if (r.more) { allPlaces = true; ui?.invalidate(); return; }
    chosenId = r.id;
    if (r.at) pan = { x: r.at.x, z: r.at.z };
    ui?.invalidate();
  };
  const setTab = (key: 0 | 1 | 2 | string): void => { if (key === tab) return; tab = key; pan = null; chosenId = null; allPlaces = false; refresh(); fit(); refresh(); ui?.invalidate(); };
  const zoomBy = (d: number): void => {
    const k = isStore() ? 'store' : 'ground', n = Math.max(0, Math.min(zooms().length - 1, zoomI[k] + d));
    if (n === zoomI[k]) return;
    zoomI[k] = n; refresh(); ui?.invalidate();
  };
  const recenter = (): void => {
    if (m.me && (isStore() || realm() === g.dim)) {
      pan = { x: Math.round(m.me.x), z: Math.round(m.me.z) };
      chosenId = 'row:map.self';
    } else {
      pan = null; home = null; fit();
    }
    ui?.invalidate();
  };
  const keyed = (e: KeyEv): boolean => {
    if (e.code === 'KeyM') { close(); return true; }
    if (e.key === '+' || e.key === '=') { zoomBy(1); return true; }
    if (e.key === '-') { zoomBy(-1); return true; }
    if (e.code === 'KeyC' || e.code === 'Space') { recenter(); return true; }
    const n = Number(e.key);
    if (n >= 1 && n <= 8 && !isStore()) { kind = n - 1; ui?.invalidate(); return true; }
    const d: Record<string, [number, number]> = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
    if (d[e.key]) { const c = centre(); pan = { x: c.x + d[e.key][0] * zoom(), z: c.z + d[e.key][1] * zoom() }; ui?.invalidate(); return true; }
    return false;
  };

  let builtRev = 0;
  return {
    name: 'map',
    build: (u) => {
      ui = u;
      const list = things(), rs = rows(list);
      let chosen = rs.findIndex((r) => r.id === chosenId);
      // first: the bed chosen (DIRECTION, World map, First), else the first row
      if (chosen < 0) chosen = Math.max(0, rs.findIndex((r) => r.thing?.kind === 'bed' && r.thing.mine));
      const z = zoom(), c = centre();
      const realmTitle = realm() >= 0 ? DIMS[realm()].name : '';
      const country = realm() === 0 && m.me ? BIOMES[g.climate.biomeAt(m.me.x, m.me.z)]?.name : '';
      // The three grounds always stand first in their order, one no one of the crew has been to flat with the reason
      // under its name (T1): with only the Living Ground's tab drawn, the chart did not say there were others.
      const shownTabs: { key: 0 | 1 | 2 | string | null; icon: string; name: string }[] = [];
      for (const d of [0, 1, 2] as const) shownTabs.push({ key: m.tabs.some((t) => t.key === d) ? d : null, icon: TAB_ICONS[d], name: DIMS[d].name });
      for (const t of m.tabs) if (typeof t.key !== 'number') shownTabs.push({ key: t.key, icon: 'stone_bricks', name: t.name });
      const chosenRow = rs[chosen];
      const view: MapView = {
        title: isStore() ? m.tabs.find((t) => t.key === m.tab)?.name ?? '' : country ? `${realmTitle}, ${country}` : realmTitle,
        tabs: shownTabs.map((t, i) => t.key === null ? { id: `tab:map.${i}`, icon: t.icon, name: t.name, off: true, why: tx('ui.crew:ground_unvisited') } : { id: `tab:map.${String(t.key)}`, icon: t.icon, name: t.name }),
        tab: Math.max(0, shownTabs.findIndex((t) => t.key === m.tab)),
        zoom: z, zooms: zooms(), centre: c, picture: pic, things: list, rings: m.held.map((h) => ({ x: h.x, z: h.z, r: h.r })),
        blink: (Math.floor(now() / 300) & 1) === 0,
        grab, rows: rs, chosen, kind: isStore() ? null : kind, travel: travel(chosenRow), under,
        landmarkFilters: isStore() ? undefined : landmarkFilters,
        landmarkCounts: isStore() ? undefined : landmarkCounts,
        store: isStore() ? [
          tx('ui.crew:rooms_entered', { n: m.plan?.rooms.filter((r) => r.entered).length ?? 0 }),
          tx('ui.crew:rooms_shut', { n: m.plan?.rooms.filter((r) => !r.entered && r.fitted).length ?? 0 }),
        ] : null,
        words: {
          pointAt: !isStore() && m.me && realm() === g.dim ? under(Math.round(m.me.x), Math.round(m.me.z), null) : tx('ui.crew:point_at'), farther: tx('ui.crew:farther'), farthest: tx('ui.crew:farthest'), closer: tx('ui.crew:closer'), closest: tx('ui.crew:closest'),
          mark: tx('ui.crew:mark'), remove: tx('ui.crew:remove'), kinds: ['point', 'house', 'danger', 'store', 'stone', 'gate', 'ore', 'path'].map((k) => tx(`mark.name:${k}`)),
          center: g.social.list().find((f) => f.self)?.name || tx('ui.crew:roster_where'),
          landmarkNames: {
            dungeon: tx('ui.crew:filter_dungeon'),
            cavern: tx('ui.crew:filter_cavern'),
            sky_island: tx('ui.crew:filter_sky'),
            trial: tx('ui.crew:filter_trial'),
          },
        },
        onTab: (i) => { const t = shownTabs[i]; if (t && t.key !== null) setTab(t.key); },
        onPan: (x, zz) => { pan = { x: Math.round(x), z: Math.round(zz) }; u.invalidate(); },
        onZoom: zoomBy,
        onCenter: recenter,
        onChoose: (k) => choose(rs[k]),
        onKind: (k) => { kind = k; u.invalidate(); },
        onMark: (x, zz) => { const d = realm(); if (d >= 0) g.session.send({ t: 'mark', d, x, z: zz, i: kind }); },
        onUnmark: (id) => g.session.send({ t: 'unmark', id }),
        onToggleLandmark: isStore() ? undefined : (group) => {
          landmarkFilters = { ...landmarkFilters, [group]: !landmarkFilters[group] };
          builtRev++;
          u.invalidate();
        },
        onFastTravel: (travelKey) => {
          const target = travelTargets.get(travelKey);
          if (!target) return;
          if (canFastTravelTo(target)) {
            sendFastTravel(target);
          } else {
            chosenId = `row:map.ft.${travelKey}`;
            pan = { x: target.x, z: target.z };
            u.invalidate();
          }
        },
        onTravel: () => {
          const target = chosenRow?.thing?.fastTravel && chosenRow.thing.travelKey ? travelTargets.get(chosenRow.thing.travelKey) : undefined;
          if (target) {
            if (canFastTravelTo(target)) sendFastTravel(target);
            return;
          }
          if (m.travel.can && g.inv.count('recall_stone') > 0) { g.session.send({ t: 'travel' }); close(); }
        },
        onClose: close,
      };
      return mapScreen(view, u);
    },
    rev: () => {
      // places left unworked by the last model (placesPending) or live town/pylon/landmark/seam/flag updates refresh immediately
      const rSig = rpgRevSig();
      if (now() - modelAt > MODEL_MS || placesPending() || rSig !== lastRpgSig) refresh();
      work();
      const blink = m.pings.length ? Math.floor(now() / 300) & 1 : 0;
      return `${pic.rev}|${stamp}|${blink}|${builtRev}|${rSig}|${filterRevSig()}`;
    },
    key: keyed,
    opened: () => { builtRev++; },
    closed: sendClosed((op) => g.invc.send(op)),
  };
}
