// The world map (section 6, World map; docs/ui/WIRING.md 3.9): a stone slab with a tab for each realm and each sealed
// store the crew stands in, the chart in a well that pans and zooms by whole steps, the known places and the crew in a
// list, the eight kinds of mark, and Travel to one's own near end. The chart's ground is a kept picture the feeder works
// out a strip at a time (parts/chart.ts); this screen lays it down and draws the marks over it.
import { ALTAR_MARK, CENTER_MARK, GATE_MARK, MOUTH_MARK, OWN_ARROW } from '../../art/chart';
import { HEADS } from '../../art/heads';
import { COMPASS_MARKS, PING, ROAD_MARK } from '../../art/marks';
import { SMALL } from '../../font/face';
import { measure } from '../../font/measure';
import { box, cut } from '../../font/wrap';
import type { KeyEv, Node, Screen, Tip } from '../../node';
import { type Colour, SEATS } from '../../palette';
import type { PixelMap } from '../../pixmap';
import { button, iconButton } from '../../parts/button';
import { head } from '../../parts/plates';
import {
  ALTAR_DONE_MARK,
  BED_MARK,
  CAVERN_FUNGAL_MARK,
  CAVERN_MAGMA_MARK,
  CAVERN_QUARTZ_MARK,
  DUNGEON_MARK,
  ELDER_GONE,
  type KeptPicture,
  LANDMARK_MARK,
  MARK_KINDS,
  PLACE_MARKS,
  SEAM_MARK,
  SKY_ISLAND_MARK,
  TOWN_MARK,
  TRIAL_ALTAR_MARK,
  WAYSTONE_MARK,
  chartUnit,
  chartWorld,
} from '../../parts/chart';
import { frameWell, type RowSpec, well } from '../../parts/well';
import { tabbedSlab } from '../../parts/tabs';
import type { Surface } from '../../surface';
import type { MapLandmarkFilters, MapLandmarkGroup } from '../../../models/mapLandmarks';
import { firstFocus, placeWindow } from '../books-common';

/** What the chart draws at a place: one's own arrow, a friend's head, a ping, a mark, a place, a bed, the fall, a held
 *  road, the stair up or a locked door of a store. */
export type ThingKind = 'me' | 'friend' | 'ping' | 'mark' | 'place' | 'bed' | 'fall' | 'road' | 'stair' | 'door';
export type PlaceGlyph =
  | 'altar' | 'altar_done' | 'gate' | 'mouth' | 'village' | 'elder' | 'store' | 'site'
  | 'waystone' | 'town' | 'landmark' | 'seam'
  | 'dungeon' | 'cavern_quartz' | 'cavern_magma' | 'cavern_fungal' | 'sky_island' | 'trial_altar';

export interface ChartThing {
  kind: ThingKind;
  /** In strides, x east and z south. */
  x: number; z: number;
  /** Said under the pointer (W3) and on its row of the list. */
  name: string;
  /** A friend's head, a ping, the setter of a mark, a friend's bed; one's own arrow. */
  seat?: number;
  /** A mark's kind, 0 to 7. */
  icon?: number;
  glyph?: PlaceGlyph;
  /** An older animal killed and not yet back. */
  grey?: boolean;
  /** One's own arrow: north, east, south, west. */
  facing?: number;
  /** A road's pending count, and whether one stands at it. */
  count?: number; here?: boolean;
  /** A road's way out from its stone, in radians on the chart (0 east, a quarter south): its count stands on that side,
   *  outside the ring, clear of what heaps in the middle. */
  away?: number;
  /** A mark's id, for a right press. */
  id?: number;
  /** One's own bed, in growth.lt. */
  mine?: boolean;
  /** A friend who has fallen: the skull in their head's frame, as on the HUD's crew. */
  fallen?: boolean;
  /** Secondary line shown inside the floating hover tooltip plate. */
  detail?: string;
  /** True when this chart pin supports click-to-fast-travel. */
  fastTravel?: boolean;
  /** Destination key passed to `onFastTravel` when clicked on the chart. */
  travelKey?: string;
}

export interface MapRow {
  id: string;
  name: string;
  /** A player's name in their colour; salt else. */
  colour?: Colour;
  /** After the name in root.4: "Killed". */
  note?: string;
  /** Compact distance readout right-aligned in SMALL root.4, e.g. "48m". */
  dist?: string;
  /** Section category for the subtle left rail. */
  group?: 'place' | 'crew' | 'mark';
  /** The glyph or head the chart draws for it. */
  thing?: ChartThing;
  /** Where choosing it centres the chart; null for a row on another chart. */
  at?: { x: number; z: number } | null;
  /** The last place before the crew: a rule of root.3 on its bottom row. */
  rule?: boolean;
  /** "4 more places", which lists them all. */
  more?: boolean;
  /** A header that cannot be chosen. */
  head?: boolean;
}

export interface MapWords {
  pointAt: string; farther: string; farthest: string; closer: string; closest: string;
  /** W10's two words, after the left and the right mouse marks. */
  mark: string; remove: string;
  /** The eight kinds of mark, for their buttons' tooltips. */
  kinds: readonly string[];
  /** Tooltip label for the recenter button. */
  center?: string;
  /** Localized tooltip names for the 4 procedural landmark filter groups. */
  landmarkNames?: Partial<Record<MapLandmarkGroup, string>>;
}

export interface MapView {
  /** W1: the place's name. */
  title: string;
  tabs: { id: string; icon: string; name: string }[];
  tab: number;
  /** Strides to the unit, and the steps the chart has. */
  zoom: number; zooms: readonly number[];
  /** The place at the middle of the chart, in strides. */
  centre: { x: number; z: number };
  /** The ground, kept between frames and worked out by the feeder. */
  picture: KeptPicture;
  things: ChartThing[];
  /** A held stone's reach, as a ring of dots. */
  rings: { x: number; z: number; r: number }[];
  /** The pings are drawn this beat of their blink. */
  blink: boolean;
  rows: MapRow[];
  chosen: number;
  /** The kind of mark a press on the chart sets, or null where none can be set (a store's plan). */
  kind: number | null;
  travel: { label: string; disabled: boolean; line: string; refused: boolean; way: string | null };
  /** In a store's tab, what is known of it, under the list: the rooms entered and those seen fitted shut. */
  store?: string[] | null;
  /** Visibility toggles for procedural Dungeons, Caverns, Sky-Islands, and Crucible Trials. */
  landmarkFilters?: MapLandmarkFilters;
  /** Visible landmark counts per group inside the current chart viewport. */
  landmarkCounts?: Partial<Record<MapLandmarkGroup, number>>;
  /** What a world point under the pointer is (W3), given the thing drawn there if any. */
  under(x: number, z: number, thing: ChartThing | null): string;
  words: MapWords;
  /** Where a drag began and whether it has moved, kept by the feeder: the screen is built again at every step of a pan. */
  grab: { x: number; z: number; panned: boolean; hover?: { x: number; z: number; on: boolean; thing: ChartThing | null; text: string } };
  onTab(i: number): void;
  onPan(x: number, z: number): void;
  onZoom(d: number): void;
  onCenter?(): void;
  onChoose(row: number): void;
  onKind(k: number): void;
  onMark(x: number, z: number): void;
  onUnmark(id: number): void;
  onToggleLandmark?(group: MapLandmarkGroup): void;
  onFastTravel?(travelKey: string): void;
  onTravel(): void;
  onClose(): void;
}

// The chart is 168 square so that the list beside it is 120 wide and a handle of sixteen is not cut.
export const MAP_W = 312, MAP_H = 212, CHART_W = 168, CHART_H = 168;
const W = MAP_W, H = MAP_H, CW = CHART_W, CH = CHART_H, LIST_X = 184, LIST_W = 120;
/** The zoom and recenter buttons, 16 square, the last ending at the chart well's right edge. */
const ZB = 16, ZOOM_Y = 191, ZOOM_IN_X = 8 + CW + 2 - ZB, ZOOM_OUT_X = ZOOM_IN_X - ZB - 2, CENTER_X = ZOOM_OUT_X - ZB - 2;
/** List rows 11 tall: eight show over the kinds of mark (90 tall), seven when the landmark filter strip is shown (78 tall), eleven in a store's tab. */
const ROW = 11, LIST_H = 90, LIST_H_LM = 78, LIST_H_STORE = 130;

const LANDMARK_CHIPS: readonly {
  group: MapLandmarkGroup;
  mark: PixelMap;
  tag: string;
  accent: Colour;
}[] = [
  { group: 'dungeon', mark: DUNGEON_MARK, tag: 'DN', accent: 'ember.lt' },
  { group: 'cavern', mark: CAVERN_QUARTZ_MARK, tag: 'CV', accent: 'cyan.lt' },
  { group: 'sky_island', mark: SKY_ISLAND_MARK, tag: 'SK', accent: 'arm.lt' },
  { group: 'trial', mark: TRIAL_ALTAR_MARK, tag: 'TR', accent: 'violet.lt' },
];
/** A press nearer than this many units to a thing is on it. */
const NEAR = 6, NEAR_MARK = 6;
/** Clean round distances in strides (meters) used to pick the chart scale bar length. */
const SCALE_STEPS = [1, 2, 4, 8, 16, 32, 64, 128, 256] as const;

const unitOf = (v: MapView, x: number, z: number): [number, number] => chartUnit(CW, CH, v.zoom, v.centre.x, v.centre.z, x, z);

const placeMark = (t: ChartThing): PixelMap | null => {
  switch (t.glyph) {
    case 'altar': return ALTAR_MARK;
    case 'altar_done': return ALTAR_DONE_MARK;
    case 'gate': return GATE_MARK;
    case 'mouth': return MOUTH_MARK;
    case 'waystone': return WAYSTONE_MARK;
    case 'town': return TOWN_MARK;
    case 'landmark': return LANDMARK_MARK;
    case 'seam': return SEAM_MARK;
    case 'dungeon': return DUNGEON_MARK;
    case 'cavern_quartz': return CAVERN_QUARTZ_MARK;
    case 'cavern_magma': return CAVERN_MAGMA_MARK;
    case 'cavern_fungal': return CAVERN_FUNGAL_MARK;
    case 'sky_island': return SKY_ISLAND_MARK;
    case 'trial_altar': return TRIAL_ALTAR_MARK;
    case 'elder': return t.grey ? ELDER_GONE : PLACE_MARKS.elder;
    case 'village': case 'store': case 'site': return PLACE_MARKS[t.glyph];
    default: return null;
  }
};

/** Draws a thing with its middle at u, w. */
function paintThing(s: Surface, t: ChartThing, u: number, w: number): void {
  const seat = SEATS[(Math.max(1, t.seat ?? 1) - 1) % SEATS.length];
  switch (t.kind) {
    // one's own wedge is salt whatever the seat: in the seat's green it was the Danger mark's shape and colour
    case 'me': s.draw(OWN_ARROW[(t.facing ?? 0) & 3], u - 3, w - 3, { tint: 'salt' }); return;
    case 'friend': head(s, (Math.max(1, t.seat ?? 1) - 1) % HEADS.length + 1, u - 5, w - 5, t.fallen); return;
    case 'ping': s.draw(PING, u - 4, w - 6, { tint: seat }); return;
    case 'mark': s.draw(MARK_KINDS[t.icon ?? 0] ?? MARK_KINDS[0], u - 3, w - 3, { tint: t.seat ? seat : 'ember.lt' }); return;
    case 'bed': s.draw(BED_MARK, u - 3, w - 3, { tint: t.mine ? 'growth.lt' : seat }); return;
    case 'fall': s.map(COMPASS_MARKS.fell, u - 3, w - 3); return;
    case 'place': {
      const m = placeMark(t);
      if (m) s.map(m, u - 3, w - 3);
      if (t.fastTravel) {
        const pip: Colour = t.glyph === 'town' ? 'growth.lt' : 'cyan.lt';
        s.fill(u + 2, w - 4, 3, 3, 'root.0');
        s.fill(u + 3, w - 3, 1, 1, pip);
      }
      return;
    }
    case 'road': {
      if (t.here) { s.fill(u - 5, w - 5, 11, 1, 'salt'); s.fill(u - 5, w + 5, 11, 1, 'salt'); s.fill(u - 5, w - 4, 1, 9, 'salt'); s.fill(u + 5, w - 4, 1, 9, 'salt'); }
      s.map(ROAD_MARK, u - 3, w - 3);
      if (t.count === undefined) return;
      const n = String(t.count), nw = measure(n, SMALL);
      // the count outside the ring on the road's own side; set right of every mark, the west road's stood inside the
      // ring over the heads heaped at its middle
      const a = t.away ?? 0, cx = Math.cos(a), cy = Math.sin(a);
      const [nx, ny] = Math.abs(cx) >= Math.abs(cy) ? (cx >= 0 ? [u + 6, w - 2] : [u - 5 - nw, w - 2]) : cy < 0 ? [u - Math.floor(nw / 2), w - 11] : [u - Math.floor(nw / 2), w + 6];
      // the count ringed in root.0, as the level's figure is
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) s.text(n, nx + dx, ny + dy, 'root.0', false, SMALL);
      s.text(n, nx, ny, 'salt', false, SMALL);
      return;
    }
    case 'stair':
      s.fill(u - 4, w - 4, 9, 9, 'root.0');
      for (let k = 0; k < 4; k++) { s.fill(u - 3, w - 3 + k * 2, 7, 1, 'stone.hi'); s.fill(u - 3, w - 2 + k * 2, 7, 1, k === 3 ? 'stone.dk' : 'stone.sh'); }
      return;
    case 'door': return;
  }
}

/** The order of drawing: places under marks under beds and the fall, pings over those, heads, and one's own arrow last. */
const LAYER: Record<ThingKind, number> = { place: 0, door: 0, stair: 0, road: 1, mark: 2, bed: 3, fall: 3, ping: 4, friend: 5, me: 6 };

/** A held stone's reach: a dot 2 by 2 of ember.lt in a root.0 frame every 6 units along the ring, no line. */
function paintRing(s: Surface, u: number, w: number, r: number): void {
  const n = Math.max(8, Math.round((2 * Math.PI * r) / 6));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.round(u + Math.cos(a) * r), y = Math.round(w + Math.sin(a) * r);
    s.fill(x - 2, y - 2, 4, 4, 'root.0');
    s.fill(x - 1, y - 1, 2, 2, 'ember.lt');
  }
}

/** Accent colour for a chart thing's hover tag and directory rail. */
function thingAccent(t: ChartThing): Colour {
  const seat = SEATS[(Math.max(1, t.seat ?? 1) - 1) % SEATS.length];
  switch (t.kind) {
    case 'me': return 'salt';
    case 'friend': return seat;
    case 'bed': return t.mine ? 'growth.lt' : seat;
    case 'mark': return t.seat ? seat : 'ember.lt';
    case 'fall': return 'blood.lt';
    case 'road': return 'ember.lt';
    case 'place':
      if (t.glyph === 'waystone') return 'cyan.lt';
      if (t.glyph === 'town') return 'growth.lt';
      if (t.glyph === 'altar_done') return 'growth.lt';
      if (t.glyph === 'altar') return 'ember.hi';
      if (t.glyph === 'landmark') return 'clay.lt';
      if (t.glyph === 'seam') return 'violet.lt';
      if (t.glyph === 'dungeon') return 'ember.lt';
      if (t.glyph === 'cavern_quartz') return 'cyan.lt';
      if (t.glyph === 'cavern_magma') return 'blood.lt';
      if (t.glyph === 'cavern_fungal') return 'growth.lt';
      if (t.glyph === 'sky_island') return 'arm.lt';
      if (t.glyph === 'trial_altar') return 'violet.lt';
      if (t.glyph === 'elder') return t.grey ? 'root.4' : 'blood.lt';
      if (t.glyph === 'gate') return 'violet.lt';
      if (t.glyph === 'village') return 'ember.lt';
      return 'stone.hi';
    default: return 'ember.lt';
  }
}

/** North compass badge in the top-left corner of the chart well. */
function paintCompass(s: Surface): void {
  const x = 4, y = 4, w = 13, h = 17;
  s.fill(x, y, w, h, 'root.0');
  s.fill(x + 1, y + 1, w - 2, h - 2, 'root.1');
  // crisp upward chevron arrow
  s.fill(x + 6, y + 2, 1, 1, 'ember.hi');
  s.fill(x + 5, y + 3, 2, 1, 'ember.lt'); s.fill(x + 7, y + 3, 1, 1, 'ember');
  s.fill(x + 4, y + 4, 3, 1, 'ember.lt'); s.fill(x + 7, y + 4, 2, 1, 'ember');
  s.fill(x + 5, y + 5, 1, 1, 'ember.lt'); s.fill(x + 7, y + 5, 1, 1, 'ember');
  s.text('N', x + 4, y + 6, 'salt', true);
}

/** Dynamic cartographic scale bar in the bottom-left corner of the chart well, matching `zoom`. */
function paintScaleBar(s: Surface, zoom: number): void {
  let meters: number = SCALE_STEPS[0];
  for (const m of SCALE_STEPS) if (Math.round(m / zoom) <= 32) meters = m;
  const barW = Math.max(10, Math.round(meters / zoom));
  const label = `${meters}m`;
  const lw = measure(label, SMALL);
  const pw = Math.max(barW, lw) + 6, ph = 13;
  const x = 4, y = CH - ph - 3;
  s.fill(x, y, pw, ph, 'root.0');
  s.fill(x + 1, y + 1, pw - 2, ph - 2, 'root.1');
  s.text(label, x + Math.floor((pw - lw) / 2), y + 2, 'salt', false, SMALL);
  const bx = x + Math.floor((pw - barW) / 2), by = y + 8, half = Math.floor(barW / 2);
  s.fill(bx, by, 1, 3, 'salt');
  s.fill(bx + barW - 1, by, 1, 3, 'salt');
  s.fill(bx + 1, by + 1, Math.max(1, half - 1), 2, 'salt');
  s.fill(bx + half, by + 1, Math.max(1, barW - half - 1), 2, 'ember.lt');
}

/** A row of the list, in its 11: subtle left category rail, glyph/head, name, optional note, right-aligned distance,
 *  and crisp section divider when `rule` is set. */
function paintRow(s: Surface, r: MapRow, w: number, h: number): void {
  if (r.head) { s.text(cut(r.name, w - 6), 3, 0, 'root.4', true); return; }
  const t = r.thing;
  if (r.group) {
    const rail: Colour = t ? thingAccent(t) : r.group === 'place' ? 'ember' : 'root.3';
    s.fill(0, 1, 1, h - (r.rule ? 3 : 2), rail);
  }
  if (t) {
    if (t.kind === 'friend' || t.kind === 'me') head(s, (Math.max(1, t.seat ?? 1) - 1) % HEADS.length + 1, 2, 0, t.fallen);
    else paintThing(s, t.kind === 'road' ? { ...t, here: false, count: undefined } : t, 7, 5);
  }
  let right = w - 2;
  if (r.dist) {
    const dw = measure(r.dist, SMALL);
    const dx = right - dw;
    s.text(r.dist, dx, 3, 'root.4', true, SMALL);
    right = dx - 4;
  }
  const room = Math.max(12, right - 14);
  const note = r.note ? ` ${r.note}` : '';
  const name = cut(r.name, Math.max(12, room - (note ? measure(note) : 0)));
  const end = s.text(name, 14, 0, r.more ? 'root.4' : r.colour ?? 'salt', true);
  if (note) s.text(note, 14 + end, 0, 'root.4', true);
  if (r.rule) s.fill(0, h - 1, w, 1, 'root.4');
}

/** Heads nearer than this many units on the chart are fanned out round where they stand. */
const MEET = 10;

/**
 * Where each head is drawn: a friend's head stands on its spot, but heads that meet (or meet one's own arrow) are set on
 * a ring round the middle of the heap, one's own arrow kept at its spot in the middle, each with a leader line back to
 * where it stands. Six friends within 30 strides were one heap of heads, and no one could be told where.
 */
function fanned(v: MapView): Map<ChartThing, { u: number; w: number; at: [number, number] }> {
  const heads = v.things.filter((t) => t.kind === 'friend' || t.kind === 'me');
  const at = heads.map((t) => unitOf(v, t.x, t.z));
  const group = heads.map((_, i) => i);
  const top = (i: number): number => (group[i] === i ? i : (group[i] = top(group[i])));
  for (let i = 0; i < heads.length; i++)
    for (let j = i + 1; j < heads.length; j++)
      if (Math.abs(at[i][0] - at[j][0]) < MEET && Math.abs(at[i][1] - at[j][1]) < MEET) group[top(i)] = top(j);
  const out = new Map<ChartThing, { u: number; w: number; at: [number, number] }>();
  const sets = new Map<number, number[]>();
  heads.forEach((_, i) => { const k = top(i); sets.set(k, [...(sets.get(k) ?? []), i]); });
  for (const set of sets.values()) {
    const me = set.find((i) => heads[i].kind === 'me');
    const ring = set.filter((i) => i !== me);
    if (set.length < 2) { for (const i of set) out.set(heads[i], { u: at[i][0], w: at[i][1], at: at[i] }); continue; }
    const cu = me !== undefined ? at[me][0] : Math.round(set.reduce((a, i) => a + at[i][0], 0) / set.length);
    const cw = me !== undefined ? at[me][1] : Math.round(set.reduce((a, i) => a + at[i][1], 0) / set.length);
    if (me !== undefined) out.set(heads[me], { u: cu, w: cw, at: at[me] });
    // heads 10 wide with a clear unit between them round the ring, in the order of the way each stands from the middle
    // and turned so that the first lies the way it stands, so that a head lies near the side of the heap its owner does
    // at least 14 out, so that 4 units of the leader line show between one's arrow and the head: at 9 the head stood
    // against the arrow with no line between, and a friend at one's own spot read as standing 9 away
    const n = ring.length, r = Math.max(14, Math.ceil(11 / (2 * Math.sin(Math.PI / Math.max(2, n)))));
    ring.sort((a, b) => Math.atan2(at[a][1] - cw, at[a][0] - cu) - Math.atan2(at[b][1] - cw, at[b][0] - cu));
    const a0 = n ? Math.atan2(at[ring[0]][1] - cw, at[ring[0]][0] - cu) : 0;
    ring.forEach((i, k) => {
      const a = a0 + (k / n) * Math.PI * 2;
      out.set(heads[i], { u: cu + Math.round(Math.cos(a) * r), w: cw + Math.round(Math.sin(a) * r), at: at[i] });
    });
  }
  return out;
}

/** A line of single units from (x0, y0) to (x1, y1). */
function line(s: Surface, x0: number, y0: number, x1: number, y1: number, c: Colour, keep: (x: number, y: number) => boolean = () => true): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / Math.max(1, n)), y = Math.round(y0 + ((y1 - y0) * k) / Math.max(1, n));
    if (keep(x, y)) s.fill(x, y, 1, 1, c);
  }
}

/** A zoom button's tooltip. */
const zoomTip = (text: string) => (live: { hover: boolean }): Tip | null => (live.hover ? { lines: [{ text, c: 'salt' }], delay: 0.4 } : null);

export const mapScreen: Screen<MapView> = (v, ui) => {
  firstFocus(ui, 'map', null);
  const store = v.kind === null;
  // kept by the feeder with the drag, so that a build in the middle of a pointing (a friend moved) keeps the line
  const hover = (v.grab.hover ??= { x: 0, z: 0, on: false, thing: null, text: '' });
  const drawn = [...v.things].filter((t) => t.kind !== 'ping' || v.blink).sort((a, b) => LAYER[a.kind] - LAYER[b.kind]);
  const fan = fanned(v);
  /** Where a thing is drawn: a fanned head where the fan set it, the rest on their spots. */
  const spot = (t: ChartThing): [number, number] => { const f = fan.get(t); return f ? [f.u, f.w] : unitOf(v, t.x, t.z); };
  /** The crew row or place row under the pointer, set as the list paints, read by the tag drawn after it. */
  let rowHot: ChartThing | null = null;
  /** The thing nearest a unit of the chart within `r`, the one drawn on top first. */
  const thingAt = (ex: number, ey: number, r: number, only?: ThingKind): ChartThing | null => {
    let best: ChartThing | null = null, bd = r * r + 1;
    for (let i = v.things.length - 1; i >= 0; i--) {
      const t = v.things[i];
      if (only ? t.kind !== only : !t.name) continue;
      const [u, w] = spot(t), d = (u - ex) ** 2 + (w - ey) ** 2;
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  };
  /** The nearest fast-travelable pin within `r` units of the chart pointer. */
  const fastAt = (ex: number, ey: number, r: number): ChartThing | null => {
    let best: ChartThing | null = null, bd = r * r + 1;
    for (let i = v.things.length - 1; i >= 0; i--) {
      const t = v.things[i];
      if (!t.fastTravel || !t.travelKey) continue;
      const [u, w] = spot(t), d = (u - ex) ** 2 + (w - ey) ** 2;
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  };
  const chart: Node = {
    id: 'map.chart', x: 0, y: 0, w: CW, h: CH, takes: true,
    read: { label: v.title },
    paint: (s) => {
      v.picture.paint(s, 0, 0);
      s.clip(0, 0, CW, CH);
      for (const r of v.rings) { const [u, w] = unitOf(v, r.x, r.z); paintRing(s, u, w, Math.round(r.r / v.zoom)); }
      // the leader lines of fanned heads first, from the head's edge to a dot of the seat's colour where they stand
      // They start outside a clear circle 6 round one's own arrow: met over it, the lines and dots made where one stands
      // the hardest thing on the chart to read.
      const self = [...fan].find(([t]) => t.kind === 'me')?.[1];
      const clear = (x: number, y: number): boolean => !self || (x - self.u) ** 2 + (y - self.w) ** 2 > 36;
      for (const [t, f] of fan) {
        if (f.u === f.at[0] && f.w === f.at[1]) continue;
        line(s, f.at[0], f.at[1], f.u, f.w, 'root.0', clear);
        if (t.kind === 'friend' && clear(f.at[0], f.at[1])) { s.fill(f.at[0] - 1, f.at[1] - 1, 3, 3, 'root.0'); s.fill(f.at[0], f.at[1], 1, 1, SEATS[(Math.max(1, t.seat ?? 1) - 1) % SEATS.length]); }
      }
      for (const t of drawn) {
        let [u, w] = spot(t);
        // one's own arrow stays at the chart's edge when one stands off it
        if (t.kind === 'me') { u = Math.max(3, Math.min(CW - 4, u)); w = Math.max(3, Math.min(CH - 4, w)); }
        else if (u < -8 || w < -8 || u > CW + 8 || w > CH + 8) continue;
        paintThing(s, t, u, w);
      }
      paintCompass(s);
      paintScaleBar(s, v.zoom);
      s.unclip();
    },
    on: {
      down: (e) => {
        v.grab.x = v.centre.x; v.grab.z = v.centre.z; v.grab.panned = false;
        if (e.button === 2) { const t = thingAt(e.x, e.y, NEAR_MARK, 'mark'); if (t?.id !== undefined) { ui.cue('take'); v.onUnmark(t.id); } }
      },
      drag: (e) => {
        if (e.button !== 0 || e.phase === 'end') return;
        if (Math.abs(e.dx) + Math.abs(e.dy) > 2) v.grab.panned = true;
        if (v.grab.panned) v.onPan(v.grab.x - e.dx * v.zoom, v.grab.z - e.dy * v.zoom);
      },
      click: (e) => {
        if (e.button !== 0 || v.grab.panned) return;
        const hit = v.onFastTravel ? fastAt(e.x, e.y, 7) : null;
        if (hit?.travelKey && v.onFastTravel) {
          ui.cue('press');
          v.onFastTravel(hit.travelKey);
          return;
        }
        if (v.kind === null) return;
        const [x, z] = chartWorld(CW, CH, v.zoom, v.centre.x, v.centre.z, e.x, e.y);
        ui.cue('put');
        v.onMark(x, z);
      },
      wheel: (e) => { v.onZoom(e.notches > 0 ? -1 : 1); return true; },
      move: (e) => {
        const [x, z] = chartWorld(CW, CH, v.zoom, v.centre.x, v.centre.z, e.x, e.y);
        const t = thingAt(e.x, e.y, NEAR);
        const text = v.under(x, z, t);
        hover.on = true; hover.x = x; hover.z = z;
        if (t !== hover.thing || text !== hover.text) { hover.thing = t; hover.text = text; ui.wake(); }
      },
      leave: () => { hover.on = false; hover.thing = null; hover.text = ''; ui.wake(); },
    },
  };
  const showLandmarks = !store && !!v.landmarkFilters && !!v.onToggleLandmark;
  const listY = showLandmarks ? 32 : 18;
  // A store's list holds the crew in it and no more: as tall as its rows, and what is known of the store under it.
  // The living ground's list is as tall as its rows, three at least and eight at most (or 78px beneath the landmark
  // filter strip), and the marks, the hint and Travel stand under it.
  const listH = store
    ? Math.min(LIST_H_STORE, Math.max(1, v.rows.length) * ROW + 2)
    : Math.min(showLandmarks ? LIST_H_LM : LIST_H, Math.max(3, v.rows.length) * ROW + 2);
  const rows: RowSpec[] = v.rows.map((r) => ({
    id: r.id, name: r.name, disabled: r.head,
    body: (s, w, h, live) => { if (live.hover && r.thing) rowHot = r.thing; paintRow(s, r, w, h); },
  }));
  const underW = (v.onCenter ? CENTER_X : ZOOM_OUT_X) - 12;
  const under: Node = {
    // W3: what is under the pointer, never the slab's title again
    id: 'map.under', x: 8, y: 194, w: underW, h: 10,
    read: { text: v.words.pointAt },
    paint: (s) => {
      const t = hover.on ? hover.text : v.words.pointAt;
      // the line changes with the pointer and not with a build: what it reads follows what it paints
      if (under.read) under.read.text = t;
      s.text(cut(t, underW), 0, 0, hover.on ? 'ink' : 'ink.faded');
    },
  };
  const landmarkChips: Node[] = showLandmarks ? LANDMARK_CHIPS.map((chip, i) => {
    const on = !!v.landmarkFilters![chip.group];
    const count = Math.max(0, v.landmarkCounts?.[chip.group] ?? 0);
    const groupName = v.words.landmarkNames?.[chip.group] ?? chip.tag;
    const badge = count > 0 ? (count > 99 ? '99' : String(count)) : chip.tag;
    const chipW = 29, chipH = 12;
    return {
      id: `btn:lm-${chip.group}`,
      x: LIST_X + i * 30,
      y: 18,
      w: chipW,
      h: chipH,
      focus: true,
      takes: true,
      read: { label: `${groupName} (${count})` },
      paint: (s, live) => {
        const edge: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
        s.fill(0, 0, chipW, chipH, edge);
        if (on) {
          s.fill(1, 1, chipW - 2, chipH - 2, live.hover ? 'root.2' : 'root.1');
          s.fill(1, 1, chipW - 3, 1, chip.accent);
          s.fill(1, 2, 1, chipH - 4, chip.accent);
          s.fill(2, chipH - 2, chipW - 3, 1, 'stone.pit');
          s.fill(chipW - 2, 2, 1, chipH - 3, 'stone.pit');
        } else {
          s.fill(1, 1, chipW - 2, chipH - 2, live.hover ? 'stone.dk' : 'stone.pit');
          s.fill(1, 1, chipW - 3, 1, 'root.0');
          s.fill(1, 2, 1, chipH - 4, 'root.0');
          s.fill(2, chipH - 2, chipW - 3, 1, 'stone.dk');
          s.fill(chipW - 2, 2, 1, chipH - 3, 'stone.dk');
        }
        s.map(chip.mark, 2, 2);
        const bw = measure(badge, SMALL);
        const bx = 11 + Math.floor((chipW - 13 - bw) / 2);
        s.text(badge, bx, 3, on ? 'salt' : 'root.4', false, SMALL);
      },
      tip: (live): Tip | null => (live.hover ? {
        lines: [
          { text: `${groupName} (${count})`, c: on ? 'salt' : 'root.4' },
        ],
        delay: 0.25,
      } : null),
      on: {
        click: () => {
          ui.cue('press');
          v.onToggleLandmark?.(chip.group);
        },
      },
    };
  }) : [];
  const kids: Node[] = [
    frameWell({ x: 8, y: 18, w: CW + 2, h: CH + 2, host: 'stone', kids: [chart] }),
    under,
    ...(v.onCenter ? [iconButton({
      id: 'btn:map-center', x: CENTER_X, y: ZOOM_Y, size: ZB, ramp: 'stone', mark: CENTER_MARK,
      name: v.words.center ?? '', says: 'C', onPress: () => v.onCenter?.(),
    })] : []),
    button({ id: 'btn:map-out', x: ZOOM_OUT_X, y: ZOOM_Y, w: ZB, h: ZB, ramp: 'stone', label: '-', disabled: v.zoom === v.zooms[0], onPress: () => v.onZoom(-1), tip: zoomTip(v.zoom === v.zooms[0] ? v.words.farthest : v.words.farther) }),
    button({ id: 'btn:map-in', x: ZOOM_IN_X, y: ZOOM_Y, w: ZB, h: ZB, ramp: 'stone', label: '+', disabled: v.zoom === v.zooms[v.zooms.length - 1], onPress: () => v.onZoom(1), tip: zoomTip(v.zoom === v.zooms[v.zooms.length - 1] ? v.words.closest : v.words.closer) }),
    ...landmarkChips,
    well({
      id: `map.places.${v.tab}`, x: LIST_X, y: listY, w: LIST_W, h: listH, rowH: ROW, host: 'stone', ui, rows, chosen: v.chosen,
      onChoose: (k) => { if (!v.rows[k]?.head) v.onChoose(k); },
    }),
  ];
  // where Travel stands: under the marks' hint on the living ground; in a store 8 under what is known of it, as a
  // store's Travel at the foot left 90 units of bare stone between the counts and the button
  const listBottom = listY + listH;
  let travelY = listBottom + (showLandmarks ? 44 : 45);
  if (store) travelY = listBottom + 6;
  if (store && v.store?.length) {
    const lines = v.store.flatMap((t) => box(t, LIST_W).lines.map((l) => l.text));
    kids.push({ id: 'map.store', x: LIST_X, y: listBottom + 6, w: LIST_W, h: lines.length * 10, read: { text: v.store.join(' ') }, paint: (s) => lines.forEach((t, i) => s.text(t, 0, i * 10, 'ink')) });
    travelY = listBottom + 6 + lines.length * 10 + 8;
  }
  if (v.kind !== null) {
    const kindY = listBottom + 3, btnY = kindY + 13;
    const activeName = v.words.kinds[v.kind] ?? '';
    const activeMark = MARK_KINDS[v.kind] ?? MARK_KINDS[0];
    // active marker readout plate above the 8 marker kind buttons
    kids.push({
      id: 'map.kind', x: LIST_X, y: kindY, w: LIST_W, h: 11,
      read: { text: activeName },
      paint: (s) => {
        s.fill(0, 0, LIST_W, 11, 'root.0');
        s.fill(1, 1, LIST_W - 2, 9, 'root.1');
        s.draw(activeMark, 3, 2, { tint: 'ember.lt' });
        const keys = '1-8', kw = measure(keys, SMALL);
        s.text(keys, LIST_W - 3 - kw, 3, 'root.4', false, SMALL);
        s.text(cut(activeName, LIST_W - 18 - kw), 13, 1, 'ember.hi', true);
      },
    });
    // subtle connector bar linking the active marker button to its name plate
    const actX = LIST_X + 15 * v.kind;
    kids.push({
      x: actX + 2, y: kindY + 11, w: 10, h: 2,
      paint: (s) => { s.fill(0, 0, 10, 2, 'root.0'); s.fill(1, 0, 8, 2, 'ember.lt'); },
    });
    // W9: the eight kinds, the one a press on the chart sets drawn pressed; W10 under them
    MARK_KINDS.forEach((m, i) => kids.push(iconButton({
      id: `btn:mark-${i}`, x: LIST_X + 15 * i, y: btnY, size: 14, ramp: 'stone', mark: m, name: v.words.kinds[i] ?? '',
      force: i === v.kind ? { down: true, hover: true } : undefined, onPress: () => v.onKind(i),
    })));
    const hint = `{lmb} ${v.words.mark}  {rmb} ${v.words.remove}`;
    kids.push({ id: 'map.hint', x: LIST_X, y: btnY + 16, w: LIST_W, h: 10, read: { text: hint }, paint: (s) => s.text(cut(hint, LIST_W), 0, 0, 'ink') });
  }
  kids.push(
    button({ id: 'btn:travel', x: LIST_X, y: travelY, w: LIST_W, h: 16, ramp: 'stone', label: cut(v.travel.label, LIST_W - 6), disabled: v.travel.disabled, onPress: () => v.onTravel() }),
    {
      // W8: where Travel takes one, or why it cannot, then how far and which way on a line of its own
      id: 'map.travel', x: LIST_X, y: travelY + 19, w: LIST_W, h: 30,
      read: { text: [v.travel.line, v.travel.way ?? ''].filter(Boolean).join(' ') },
      paint: (s) => {
        const said = v.travel.refused ? `{cross} ${v.travel.line}` : v.travel.line;
        const b = box(said, LIST_W, v.travel.way ? 2 : 3);
        for (const l of b.lines) s.text(l.text, 0, l.y, v.travel.refused ? 'blood.dk' : 'ink');
        if (v.travel.way) s.text(cut(v.travel.way, LIST_W), 0, b.lines.length * 10, 'ink');
      },
    },
    {
      // floating name pill and salt selection frame for any hovered chart thing or directory row, drawn last so neither
      // the chart's edge nor the list cuts it
      x: 0, y: 0, w: W, h: H,
      paint: (s) => {
        const hot = rowHot;
        rowHot = null;
        const f = hover.thing ?? hot;
        if (!f) return;
        let [u, w] = spot(f);
        if (f.kind === 'me') { u = Math.max(3, Math.min(CW - 4, u)); w = Math.max(3, Math.min(CH - 4, w)); }
        const r = f.kind === 'friend' ? 6 : 5;
        if (u >= 0 && w >= 0 && u < CW && w < CH) {
          s.clip(9, 19, CW, CH);
          for (const [x, y, ww, hh] of [[u - r - 1, w - r - 1, 2 * r + 3, 1], [u - r - 1, w + r + 1, 2 * r + 3, 1], [u - r - 1, w - r, 1, 2 * r + 1], [u + r + 1, w - r, 1, 2 * r + 1]] as const) {
            s.fill(9 + x - 1, 19 + y - 1, ww + 2, hh + 2, 'root.0');
          }
          for (const [x, y, ww, hh] of [[u - r - 1, w - r - 1, 2 * r + 3, 1], [u - r - 1, w + r + 1, 2 * r + 3, 1], [u - r - 1, w - r, 1, 2 * r + 1], [u + r + 1, w - r, 1, 2 * r + 1]] as const) {
            s.fill(9 + x, 19 + y, ww, hh, 'salt');
          }
          s.unclip();
        }
        if (!f.name || u < -8 || w < -8 || u > CW + 8 || w > CH + 8) return;
        const maxTextW = CW - 12;
        const label = cut(f.name, maxTextW);
        const sub = f.detail ? cut(f.detail, maxTextW) : '';
        const tw = Math.min(CW, Math.max(measure(label), sub ? measure(sub) : 0) + 12);
        const th = sub ? 23 : 13;
        const rim: Colour = f.fastTravel ? (f.glyph === 'town' ? 'growth.lt' : 'cyan.lt') : 'root.3';
        const tx = Math.max(2, Math.min(W - tw - 2, 9 + u - Math.floor(tw / 2)));
        const above = 19 + w - r - th - 4;
        const ty = above >= 3 ? above : Math.min(H - th - 3, 19 + w + r + 4);
        s.fill(tx - 1, ty - 1, tw + 2, th + 2, 'root.0');
        s.fill(tx, ty, tw, th, rim);
        s.fill(tx + 1, ty + 1, tw - 2, th - 2, 'root.1');
        s.fill(tx + 3, ty + 3, 2, th - 6, thingAccent(f));
        s.text(label, tx + 7, ty + 1, 'salt', true);
        if (sub) s.text(sub, tx + 7, ty + 11, f.fastTravel ? 'arm.lt' : 'root.4', true);
      },
    },
  );
  const at = placeWindow(ui, W, H, 21);
  const slab = tabbedSlab({
    id: 'map.slab', x: at.x, y: at.y, w: W, h: H, ramp: 'stone', edge: 'top',
    title: cut(v.title, W - 16),
    tabs: v.tabs, chosen: v.tab, onTab: (i) => { ui.cue('tab'); v.onTab(i); }, kids,
  });
  return {
    id: 'map', x: 0, y: 0, w: ui.w, h: ui.h,
    paint: (s) => s.wash(0, 0, ui.w, ui.h, 'root.0', 2),
    kids: [slab],
    on: {
      key: (e: KeyEv) => {
        if (e.key === 'Escape' || e.code === 'KeyM') { v.onClose(); return true; }
        if (e.key === '+' || e.key === '=') { v.onZoom(1); return true; }
        if (e.key === '-') { v.onZoom(-1); return true; }
        if ((e.code === 'KeyC' || e.code === 'Space') && v.onCenter) { v.onCenter(); return true; }
        // 1 to 8 pick a kind of mark (WIRING 3.9); with no marks, 1 to 3 pick a tab
        const n = Number(e.key);
        if (n >= 1 && n <= 8 && v.kind !== null && !e.ctrl) { v.onKind(n - 1); return true; }
        if (n >= 1 && n <= v.tabs.length && v.kind === null) { v.onTab(n - 1); return true; }
        const d: Record<string, [number, number]> = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
        if (d[e.key] && !ui.focused()?.startsWith('map.places') && !v.rows.some((r) => r.id === ui.focused())) {
          v.onPan(v.centre.x + d[e.key][0] * v.zoom, v.centre.z + d[e.key][1] * v.zoom); return true;
        }
      },
    },
  };
};
