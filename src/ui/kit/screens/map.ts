// The world map's mock (section 6, World map): the drawn screen of screens/play/mapview.ts fed from the kit's sample
// world, a living ground the crew has walked and a sealed store one of them stands in.
import { MAP_HEIGHT, MAP_LIT, MAP_SHALLOWS, MAP_TEXTURE, MAP_TONES, type MapKind } from '../art/chart';
import { clock, count } from '../font/measure';
import type { Ui } from '../node';
import { SEATS } from '../palette';
import { type GroundSource, type GroundTone, KeptPicture, type StorePlanView, chartUnit, groundJob, storeJob } from '../parts/chart';
import { CHUNK, type Place, countryAt, FELL, groundAt, ME, PINGS, PLACES, STORE, STORE_PLACES, WALK_RADIUS, WALKED } from '../sample/map';
import { CREW } from '../sample/crew';
import type { MapLandmarkFilters, MapLandmarkGroup } from '../../models/mapLandmarks';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { CHART_H as CH, CHART_W as CW, type ChartThing, type MapRow, type PlaceGlyph, mapScreen } from './play/mapview';

// ---- the sample: the same screen fed from the kit's sample world ----

/** The sample's ground: the eight kinds of the kit's art, ground not walked as -1. */
const SAMPLE_KINDS: MapKind[] = ['water', 'sand', 'grass', 'forest', 'settlement', 'stone', 'snow'];
const SAMPLE_TONES: GroundTone[] = SAMPLE_KINDS.map((k) => ({
  face: k === 'water' ? MAP_TONES.water[0] : MAP_TONES[k][0], lit: k === 'water' ? MAP_SHALLOWS : MAP_LIT[k], edge: MAP_TONES[k][1],
  height: MAP_HEIGHT[k], marks: MAP_TEXTURE[k] ? k : undefined, water: k === 'water',
}));
const SEGS = WALKED.flatMap((w) => w.slice(1).map((p, i) => [w[i], p] as const));
const walkedMemo = new Map<number, boolean>();
function walked(px: number, pz: number): boolean {
  const cx = Math.floor(px / CHUNK), cz = Math.floor(pz / CHUNK), k = cx * 65536 + cz;
  let v = walkedMemo.get(k);
  if (v === undefined) {
    const x = (cx + 0.5) * CHUNK, z = (cz + 0.5) * CHUNK, r2 = WALK_RADIUS * WALK_RADIUS;
    v = SEGS.some(([[ax, az], [bx, bz]]) => {
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return (ax + t * dx - x) ** 2 + (az + t * dz - z) ** 2 <= r2;
    });
    walkedMemo.set(k, v);
  }
  return v;
}
const SAMPLE_GROUND: GroundSource = { tones: SAMPLE_TONES, kindAt: (x, z) => (walked(x, z) ? SAMPLE_KINDS.indexOf(groundAt(x, z)) : -1) };

/** The sample store as the chart's plan: its rooms, a passage through each open door, a leaf in each locked one. */
const SAMPLE_PLAN: StorePlanView = {
  rooms: STORE.rooms.map((r) => ({ x: r.x, z: r.z, w: r.w, d: r.h })),
  halls: STORE.doors.filter((d) => !d.locked).map((d) => (d.across ? { x: d.x, z: d.z - 8, w: 8, d: 24 } : { x: d.x - 8, z: d.z, w: 24, d: 8 })),
  leaves: STORE.doors.filter((d) => d.locked).map((d) => ({ x: d.x, z: d.z, across: d.across })),
};

const WIND = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
const sampleWay = (p: Place): string => `${count(Math.round(Math.hypot(p.x - ME.x, p.z - ME.z)))} m ${WIND[((Math.round(Math.atan2(p.z - ME.z, p.x - ME.x) / (Math.PI / 4)) % 8) + 8) % 8]}`;

function sampleThing(p: Place): ChartThing {
  switch (p.kind) {
    case 'bed': return { kind: 'bed', x: p.x, z: p.z, name: p.name, mine: true };
    case 'friend': return { kind: 'friend', x: p.x, z: p.z, name: p.name, seat: p.seat, fallen: CREW.find((c) => c.seat === p.seat)?.life === 0 };
    case 'self': return { kind: 'me', x: p.x, z: p.z, name: p.name, seat: p.seat, facing: ME.facing };
    case 'stair': return { kind: 'stair', x: p.x, z: p.z, name: p.name };
    case 'door': return { kind: 'door', x: p.x, z: p.z, name: 'A locked door: it wants a key' };
    default: return { kind: 'place', x: p.x, z: p.z, name: p.name, glyph: p.kind === 'altar' ? 'altar' : p.kind === 'gate' ? 'gate' : 'mouth' };
  }
}

const SAMPLE_LANDMARKS: readonly {
  group: MapLandmarkGroup;
  x: number;
  z: number;
  name: string;
  detail: string;
  glyph: PlaceGlyph;
}[] = [
  { group: 'dungeon', x: -40, z: -420, name: 'Seam Catacomb', detail: '3-room dungeon complex', glyph: 'dungeon' },
  { group: 'cavern', x: 280, z: -210, name: 'Quartz Grotto', detail: 'Underground cavern, Y 22', glyph: 'cavern_quartz' },
  { group: 'cavern', x: -140, z: -290, name: 'Magma Vault', detail: 'Underground cavern, Y 16', glyph: 'cavern_magma' },
  { group: 'cavern', x: 40, z: -140, name: 'Spore Hollow', detail: 'Underground cavern, Y 28', glyph: 'cavern_fungal' },
  { group: 'sky_island', x: 260, z: -480, name: 'Aether Observatory', detail: 'Sky-island, Y 164', glyph: 'sky_island' },
  { group: 'trial', x: -10, z: -400, name: 'Crucible Trial Altar', detail: 'Wave arena & graded vault', glyph: 'trial_altar' },
];

// The sample keeps the chart's place, zoom, chosen row and marks while the page is open.
function sample(name: string, title: string, store: boolean): NamedScreen {
  const pic = new KeptPicture(CW, CH), grab = { x: 0, z: 0, panned: false };
  const zooms = store ? [4, 2, 1.5] : [8, 4, 2];
  const st = {
    zoomI: store ? 2 : 1,
    centre: store ? { x: 92, z: 44 } : { x: ME.x, z: ME.z },
    chosen: 0,
    kind: 0,
    landmarkFilters: { dungeon: true, cavern: true, sky_island: true, trial: true } as MapLandmarkFilters,
    marks: [{ id: 1, icon: 2, x: 40, z: -240, seat: 2 }, { id: 2, icon: 6, x: 230, z: -360, seat: 1 }],
    next: 3,
    cooledFrom: 3,
    cool: 12,
  };
  const landmarkCounts: Record<MapLandmarkGroup, number> = { dungeon: 1, cavern: 3, sky_island: 1, trial: 1 };
  return {
    name, title, world: true,
    build: (ui: Ui) => {
      const zoom = zooms[st.zoomI];
      pic.begin(`${zoom},${st.centre.x},${st.centre.z}`, () => (store ? storeJob(SAMPLE_PLAN, CW, CH, zoom, ...chartUnit(CW, CH, zoom, st.centre.x, st.centre.z, 0, 0)) : groundJob(SAMPLE_GROUND, CW, CH, zoom, st.centre.x, st.centre.z)));
      // the sample has no frame loop to work in: it works the whole picture at once
      while (!pic.done) pic.step(1000);
      const list = store ? STORE_PLACES : PLACES;
      const things: ChartThing[] = list.map(sampleThing);
      if (!store) {
        things.push({ kind: 'fall', x: FELL.x, z: FELL.z, name: 'Where you fell' });
        for (const p of PINGS) things.push({ kind: 'ping', x: p.x, z: p.z, name: '', seat: p.seat });
        for (const m of st.marks) things.push({ kind: 'mark', x: m.x, z: m.z, name: ['Mark', 'House', 'Danger', 'Store', 'Stone', 'Gate', 'Ore', 'Way'][m.icon], icon: m.icon, seat: m.seat, id: m.id });
        things.push({ kind: 'place', x: -110, z: -180, name: 'Village', glyph: 'village' });
        things.push({ kind: 'place', x: 180, z: -360, name: 'Waystone', glyph: 'waystone', detail: 'Waystone - {lmb} fast travel', fastTravel: true, travelKey: 'sample.waystone' });
        things.push({ kind: 'place', x: 24, z: -90, name: 'Briar Bower', glyph: 'landmark', detail: 'Explored landmark' });
        for (const lm of SAMPLE_LANDMARKS) {
          if (!st.landmarkFilters[lm.group]) continue;
          things.push({ kind: 'place', x: lm.x, z: lm.z, name: lm.name, glyph: lm.glyph, detail: lm.detail });
        }
      } else {
        const at = STORE.at;
        things.push({ kind: 'friend', x: at.x, z: at.z, name: STORE_PLACES[0].name, seat: at.seat });
      }
      const crew = (p: Place): boolean => p.kind === 'friend' || p.kind === 'self';
      const places = list.filter((p) => !crew(p)), people = list.filter(crew);
      const rows: MapRow[] = [...places.map((p, i) => ({ id: `row:map.${p.id}`, name: p.name, thing: sampleThing(p), at: p, rule: i === places.length - 1 && people.length > 0 })),
        ...people.map((p) => ({ id: `row:map.${p.id}`, name: p.name, colour: SEATS[(p.seat ?? 1) - 1], thing: sampleThing(p), at: p }))];
      const chosen = list[Math.min(st.chosen, list.length - 1)] ?? list[0];
      const left = Math.max(0, Math.ceil(st.cool - Math.max(0, ui.t - st.cooledFrom)));
      return mapScreen({
        title: store ? STORE.name : `The Living Ground, ${countryAt(ME.x, ME.z).name}`,
        tabs: [{ id: 'tab:map.0', icon: 'turf', name: 'The Living Ground' }, { id: 'tab:map.store', icon: 'codex:place_dungeon', name: STORE.name }],
        tab: store ? 1 : 0, zoom, zooms, centre: st.centre, picture: pic, things, rings: [], blink: true,
        rows, chosen: rows.findIndex((r) => r.at === chosen), kind: store ? null : st.kind,
        travel: chosen.kind === 'bed'
          ? { label: left > 0 ? `Recall Stone cooling, ${clock(left)}` : 'Travel', disabled: left > 0, line: 'Recall Stone to your bed', refused: false, way: sampleWay(chosen) }
          : { label: 'Travel', disabled: true, line: chosen.crossing, refused: !!chosen.refused, way: crew(chosen) || store ? null : sampleWay(chosen) },
        grab,
        landmarkFilters: store ? undefined : st.landmarkFilters,
        landmarkCounts: store ? undefined : landmarkCounts,
        under: (x, z, t) => t?.name || (store ? 'Not entered yet' : `X ${x}  Z ${z}, ${walked(x, z) ? countryAt(x, z).name : 'not walked'}`),
        words: {
          pointAt: 'Point at the chart', farther: 'Farther', farthest: 'Farthest', closer: 'Closer', closest: 'Closest',
          mark: 'mark', remove: 'remove', kinds: ['Mark', 'House', 'Danger', 'Store', 'Stone', 'Gate', 'Ore', 'Way'],
          landmarkNames: { dungeon: 'Dungeons', cavern: 'Crystal Caverns', sky_island: 'Floating Sky-Islands', trial: 'Crucible Trials' },
        },
        onTab: (i) => go(i === 0 ? 'map' : 'map-store'),
        onPan: (x, z) => { st.centre = { x: Math.round(x), z: Math.round(z) }; ui.invalidate(); },
        onZoom: (d) => { st.zoomI = Math.max(0, Math.min(zooms.length - 1, st.zoomI + d)); ui.invalidate(); },
        onChoose: (k) => { const r = rows[k]; st.chosen = list.indexOf(r.at as Place); if (r.at) st.centre = { x: r.at.x, z: r.at.z }; ui.invalidate(); },
        onKind: (k) => { st.kind = k; ui.invalidate(); },
        onMark: (x, z) => { st.marks.push({ id: st.next++, icon: st.kind, x, z, seat: 1 }); ui.invalidate(); },
        onUnmark: (id) => { st.marks = st.marks.filter((m) => m.id !== id); ui.invalidate(); },
        onToggleLandmark: store ? undefined : (group) => {
          st.landmarkFilters = { ...st.landmarkFilters, [group]: !st.landmarkFilters[group] };
          ui.invalidate();
        },
        onFastTravel: () => { st.cool = 30; st.cooledFrom = ui.t; ui.invalidate(); },
        onTravel: () => { st.cool = 30; st.cooledFrom = ui.t; ui.invalidate(); },
        onClose: () => go('hud'),
      }, ui);
    },
  };
}

export const SCREENS: NamedScreen[] = [
  sample('map', 'World map: the living ground', false),
  sample('map-store', 'World map: inside a sealed store', true),
];
