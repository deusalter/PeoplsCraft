// Making by pattern, as the pack, the Workbench, the Anvil, the Line Frame and the Joining Bench share it: the recipe
// panel fastened to the right with its tabs, search, "Can make" and cells. What the cells are, what a press on one does
// and every word come from a `MakingSource`: the game's recipes, or the mock's sample (making-mock.ts).
import type { Node, PointerEv, Tip, Ui } from '../../node';
import { type Colour, type Ramp, tone } from '../../palette';
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { box } from '../../font/wrap';
import { checkbox, field } from '../../parts/controls';
import { paintMakes } from '../../parts/slot';
import { slab } from '../../parts/slab';
import { tabbedSlab } from '../../parts/tabs';
import { TRACK_W, paintThumb } from '../../parts/well';
import { ring, sunk } from '../../parts/common';
import type { Surface } from '../../surface';
import type { CraftFilterKey } from '../../../models/craftFilter';
import { type Bench, inkRight } from './common';

/** What the recipe panel remembers between builds. */
export interface PanelState { search: string; canMake: boolean; tab: number; filter?: CraftFilterKey }

/** One craft category filter chip shown above the pattern well. */
export interface CraftFilterChip {
  readonly key: CraftFilterKey;
  readonly label: string;
  readonly count: number;
  readonly active: boolean;
  readonly tip: string;
}

/** One pattern's cell. */
export interface PatternCell {
  id: string;
  icon: string;
  /** How many one making gives. */
  n: number;
  /** The pack can afford it, or the grid already holds it. */
  makeable: boolean;
  /** The grid holds this pattern now. */
  laid: boolean;
  /** The recipe is currently pinned to the HUD craft tracker. */
  pinned?: boolean;
  tip(): Tip | null;
  /** A press on the cell: left lays it out, right or Shift makes. False when it was refused. */
  press(e: PointerEv): boolean;
}

export interface PanelTab { id: string; icon: string; name: string; off?: boolean; why?: string }

export interface MakingWords {
  search: string; canMake: string; layOut: string; make: string;
  /** "3 of 25": how many the pack can make of those listed, right of "Can make". */
  of?: (n: number, all: number) => string;
  /** Said in the well's first row when the search or "Can make" leaves no pattern. */
  noneMatch?: string;
}

/** What a recipe panel lists and does, from the game or the sample. */
export interface MakingSource {
  /** The cells of the tab chosen, after the search and "Can make". */
  cells(st: PanelState): PatternCell[];
  /** Optional smart category filter chips shown between Can make and the pattern well. */
  filters?: (st: PanelState) => readonly CraftFilterChip[];
  /** Called when the player selects one of the filter chips. */
  onFilter?: (st: PanelState, key: CraftFilterKey) => void;
  /** The tab row; none, or one tab, means the panel has no row of its own. */
  tabs: PanelTab[];
  /** Which of `tabs` stands chosen for the panel's state. */
  chosen(st: PanelState): number;
  /** A press on tab i: false when its patterns are not read here. */
  choose(st: PanelState, i: number): boolean;
  title(st: PanelState): string;
  words: MakingWords;
}

export interface PanelOpts {
  b: Bench;
  st: PanelState;
  x: number; y: number; h: number;
  ramp: Ramp;
  /** The well's height: five by 6 cells in the pack, five by 5 at a station. */
  wellH: number;
  hintY: number;
  id: string;
  src: MakingSource;
  /** Under 400 units: "Can make" beside the kind button and the well under them, as wide as the slab allows. */
  compact?: boolean;
  wellW?: number;
  /** Where the search and Can make stand when they are not at the panel's left, and the search's width there. */
  controlsX?: number;
  searchW?: number;
}

const PANEL_W = 116;
/** The recipe panel's width, for screens that fasten it. */
export const RECIPE_W = PANEL_W;

/**
 * A cell of the pattern list, sunk in the dark well like a slot on a dark plate: `root.0` along its top and left,
 * `root.3` along its bottom and right, a floor of `root.2`, or `root.3` under the pointer. On the well's own `root.1`
 * a dark thing outlined in `root.0` (a ring, boots, a lantern) lost its silhouette. A place still to fill keeps the
 * well's floor and a dimmer lower edge, so the filled cells stand forward of it.
 */
function paintCell(s: Surface, hover: boolean, empty = false, chosen = false): void {
  s.fill(0, 0, 17, 1, 'root.0');
  s.fill(0, 1, 1, 16, 'root.0');
  s.fill(1, 17, 17, 1, empty ? 'root.2' : 'root.3');
  s.fill(17, 1, 1, 16, empty ? 'root.2' : 'root.3');
  s.fill(17, 0, 1, 1, 'root.1');
  s.fill(0, 17, 1, 1, 'root.1');
  s.fill(1, 1, 16, 16, empty ? 'root.1' : chosen || hover ? 'root.3' : 'root.2');
}

/** Normalize text to the exact glyph set supported by SMALL (ASCII + basic punctuation, zero tofu). */
function cleanSmall(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/=/g, '-')
    .replace(/…/g, '...')
    .replace(/[^A-Za-z0-9 :.,\-+/%x'()!?]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Truncate text for SMALL font using pure ASCII `...` (SMALL has no Unicode ellipsis glyph). */
function cutSmall(text: string, maxW: number): string {
  const clean = cleanSmall(text);
  if (measure(clean, SMALL) <= maxW) return clean;
  const dots = '...';
  const dotsW = measure(dots, SMALL);
  if (dotsW > maxW) return '';
  let out = clean;
  while (out.length > 0 && measure(out.trimEnd(), SMALL) + dotsW > maxW) out = out.slice(0, -1);
  return out.trimEnd() + dots;
}

/** The cells of the patterns in a dark well, five to a row, moving by whole rows, with a track when they do not fit. */
function cellWell(o: PanelOpts, given: PatternCell[], ui: Ui, wellY = o.compact ? 32 : 52, wellH = o.wellH): Node {
  const list = [...given.filter((p) => p.makeable), ...given.filter((p) => !p.makeable)];
  const { b } = o;
  const w = o.wellW ?? 98, h = wellH, fh = h - 2;
  const cols = Math.floor((w - 2 - TRACK_W) / 18);
  // what the pack can make first, then from the next row those it cannot: the row left short between them is the rule
  // between the two, so a lock on every cell no longer has to say which is which
  const can = list.filter((p) => p.makeable).length;
  const at = (i: number): number => (i < can || can % cols === 0 ? i : i + cols - (can % cols));
  const places = list.length ? at(list.length - 1) + 1 : 0;
  const rows = Math.ceil(places / cols), visible = Math.floor(fh / 18);
  const sid = `${o.id}.cells`;
  const maxTop = Math.max(0, rows - visible);
  const top = Math.min(maxTop, Math.max(0, ui.scroll(sid)));
  const setTop = (v: number) => ui.setScroll(sid, Math.min(maxTop, Math.max(0, v)));
  // The pattern the grid now holds is chosen: a lighter floor in a root.4 frame, since a salt frame means the keys.
  const kids: Node[] = list.map((p, i): Node => {
    const r = Math.floor(at(i) / cols) - top, c = at(i) % cols;
    const id = p.id;
    return {
      id, x: c * 18, y: r * 18, w: 18, h: 18, takes: true, focus: true,
      anim: b.refused(id),
      paint: (s, live) => {
        paintCell(s, live.hover, false, p.laid);
        if (p.laid && !live.focus) ring(s, 1, 1, 16, 16, 'root.4');
        else if (p.pinned && !live.focus && !b.refused(id)) ring(s, 1, 1, 16, 16, 'ember');
        if (b.refused(id)) ring(s, 1, 1, 16, 16, 'blood');
        else if (live.focus) ring(s, 1, 1, 16, 16, 'salt');
        // A pattern the pack cannot afford is its icon in three greys, after the rule: under a half wash it differed from
        // a makeable one only a little in brightness, flat in one grey every block was the same hexagon, and a lock on
        // each of twenty cells made the well a field of locks in which stone bricks, plates and tools were one grey.
        if (p.makeable) { s.icon(p.icon, 1, 1); paintMakes(s, p.n); }
        else s.icon(p.icon, 1, 1, 'dull');
        if (p.pinned) {
          s.fill(13, 2, 3, 3, 'ember');
          s.fill(14, 2, 2, 2, 'ember.hi');
          s.fill(13, 4, 1, 1, 'root.0');
        }
      },
      tip: () => p.tip(),
      on: {
        down: (e) => {
          if (!p.press(e)) b.refuse(id);
          b.after();
        },
        wheel: (e) => { setTop(top + e.notches); return true; },
      },
    };
  });
  const fit = rows <= visible;
  // Between the two a rule of clay.sh runs across the well on the first row of what cannot be made, and the places
  // left in the short row above it are bare floor: standing as empty cells they read as things missing, not as a break.
  if (can > 0 && can < list.length) {
    const ry = (Math.floor(at(can) / cols) - top) * 18;
    kids.push({ x: 0, y: ry, w: cols * 18, h: 1, paint: (s) => s.fill(0, 0, cols * 18, 1, 'clay.sh') });
  }
  // A list shorter than the well leaves the rest of its page as empty cells, so the well reads as a page of a book
  // with places still to fill and not as a few icons on a black field.
  // With nothing left by the search, "Can make", or a category filter, the first row says so instead of standing as empty places.
  let noneRows = 0;
  const hasFilter = !!o.st.filter && o.st.filter !== 'all';
  const none = !list.length && !!o.src.words.noneMatch && (o.st.search.trim() !== '' || o.st.canMake || hasFilter);
  if (none) {
    // at most `visible` rows (capped at 2), so that the line never overflows a 1-row narrow well
    const maxNoneRows = Math.max(1, Math.min(2, visible));
    const t = o.src.words.noneMatch!, tw = cols * 18 - 6, bx = box(t, tw, maxNoneRows), rowsUsed = bx.lines.length > 1 ? 2 : 1;
    kids.push({ x: 3, y: rowsUsed === 1 ? 4 : 6, w: tw, h: bx.h, read: { text: t }, paint: (s) => { for (const l of bx.lines) s.text(l.text, 0, l.y, 'root.4'); } });
    noneRows = rowsUsed;
  }
  if (fit) {
    for (let i = Math.max(places, noneRows * cols); i < visible * cols; i++) {
      kids.push({ x: (i % cols) * 18, y: Math.floor(i / cols) * 18, w: 18, h: 18, paint: (s) => paintCell(s, false, true) });
    }
  }
  if (!fit) {
    const trackH = fh;
    const thumbH = Math.max(12, Math.floor((trackH * visible) / rows));
    const thumbY = maxTop ? Math.round(((trackH - thumbH) * top) / maxTop) : 0;
    let from = top;
    kids.push({
      id: `${o.id}.track`, x: cols * 18, y: 0, w: TRACK_W, h: trackH, takes: true,
      paint: (s, live) => { s.fill(0, 0, TRACK_W, trackH, 'root.0'); paintThumb(s, 0, thumbY, thumbH, live.hover || live.down); },
      on: {
        down: (e) => { from = top; if (e.y < thumbY) setTop(top - visible); else if (e.y >= thumbY + thumbH) setTop(top + visible); },
        drag: (e) => { if (e.phase !== 'end' && trackH > thumbH) setTop(from + Math.round((e.dy * maxTop) / (trackH - thumbH))); },
        wheel: (e) => { setTop(top + e.notches); return true; },
      },
    });
  }
  return {
    id: `${o.id}.well`, x: 8, y: wellY, w, h,
    paint: (s) => sunk(s, 0, 0, w, h, o.ramp),
    on: { wheel: (e) => { setTop(top + e.notches); return true; } },
    kids: [{ x: 1, y: 1, w: w - 2, h: fh, clip: true, kids }],
  };
}

/** One compact 9px filter chip button for craft category filtering. */
function filterChipNode(
  o: PanelOpts,
  chip: CraftFilterChip,
  x: number,
  y: number,
  w: number,
  ui: Ui,
): Node {
  const { st, src } = o;
  const label = cutSmall(chip.label, Math.max(8, w - 4));
  const activeTrim: Colour = chip.key === 'ready' ? 'growth.lt' : 'ember';
  const activeInk: Colour = chip.key === 'ready' ? 'growth.lt' : 'ember.hi';
  return {
    id: `${o.id}.cf.${chip.key}`,
    x,
    y,
    w,
    h: 9,
    takes: true,
    focus: true,
    read: { label: chip.label, on: chip.active },
    tip: () => ({ lines: [{ text: chip.tip, c: 'salt' }], delay: 0.35 }),
    on: {
      click: () => {
        src.onFilter?.(st, chip.key);
        ui.setScroll(`${o.id}.cells`, 0);
        ui.cue('tab');
        ui.invalidate();
      },
    },
    paint: (s, live) => {
      s.fill(0, 0, w, 9, 'root.0');
      if (chip.active) {
        s.fill(1, 1, w - 2, 7, 'root.1');
        s.fill(1, 1, w - 2, 1, activeTrim);
        if (label) s.text(label, centreX(label, 0, w, SMALL), 2, activeInk, false, SMALL);
      } else {
        s.fill(1, 1, w - 2, 7, live.hover ? tone(o.ramp, 'hi') : tone(o.ramp, 'lt'));
        s.fill(1, 1, w - 2, 1, tone(o.ramp, 'hi'));
        s.fill(1, 7, w - 2, 1, tone(o.ramp, 'dk'));
        if (label) s.text(label, centreX(label, 0, w, SMALL), 2, chip.count > 0 ? 'ink' : 'ink.faded', false, SMALL);
      }
      if (live.focus) ring(s, 1, 1, w - 2, 7, 'salt');
    },
  };
}

/**
 * "{lmb} lay out  {rmb} make" in faded ink, the face's mouse marks as the shop's and every window's legend writes them.
 * A mouse 9 by 11 in the slab's ramp with its button in ember read as a pictogram key beside the cells, and the face's
 * marks are 9 wide now, their hollow 2 by 2, so the two buttons are told apart.
 */
function mouseHint(x: number, y: number, a: string, b: string): Node {
  const t = `{lmb} ${a}  {rmb} ${b}`;
  return { x, y, w: measure(t), h: 10, read: { text: t }, paint: (s) => { s.text(t, 0, 0, 'ink.faded'); } };
}

/**
 * The panel's controls from its top left: search, "Can make", optional filter chips, the cells, and the line of what
 * the mouse does. Beside the grid (the narrow pack's Making tab, `controlsX`) the field stands under the title row's
 * Sort button, so it comes down to 19, 3 clear of the button's foot: at 16 the two touched.
 */
export function recipeControls(o: PanelOpts): Node[] {
  const { b, st, src } = o;
  const ui = b.ui;
  const filterChips = src.filters?.(st) ?? null;
  const hasFilters = !!(filterChips && filterChips.length > 0);
  const chipNodes: Node[] = [];

  let searchX = o.controlsX ?? 8;
  let searchY = o.controlsX !== undefined ? 19 : 16;
  let searchW = o.compact ? 100 : o.searchW ?? o.wellW ?? 98;
  let canX = o.compact ? 112 : o.controlsX ?? 8;
  let canY = o.compact ? 17 : o.controlsX !== undefined ? 38 : 35;
  let wellY = o.compact ? 32 : 52;
  let wellH = o.wellH;

  if (hasFilters) {
    if (!o.compact && o.controlsX === undefined) {
      // Wide panel (x = 8..106, width 98): 2 compact rows of filter chips, 4 visible rows in the well (ends at 139)
      searchX = 8;
      searchY = 16;
      canX = 8;
      canY = 31;
      const row1W = [22, 24, 24, 22];
      const row2W = [31, 32, 31];
      let cx = 8;
      for (let i = 0; i < Math.min(4, filterChips.length); i++) {
        const cw = row1W[i] ?? 22;
        chipNodes.push(filterChipNode(o, filterChips[i], cx, 44, cw, ui));
        cx += cw + 2;
      }
      cx = 8;
      for (let i = 4; i < Math.min(7, filterChips.length); i++) {
        const cw = row2W[i - 4] ?? 31;
        chipNodes.push(filterChipNode(o, filterChips[i], cx, 54, cw, ui));
        cx += cw + 2;
      }
      wellY = 65;
      wellH = Math.min(o.wellH, 74);
    } else if (o.compact) {
      // Station narrow / compact (wellW = 152 at x = 8..160): single row of 7 chips + 1-row well (ends at 60)
      searchX = 8;
      searchY = 15;
      searchW = 96;
      canX = 108;
      canY = 16;
      for (let i = 0; i < Math.min(7, filterChips.length); i++) {
        chipNodes.push(filterChipNode(o, filterChips[i], 8 + i * 22, 30, 20, ui));
      }
      wellY = 40;
      wellH = 20;
    } else {
      // Pack narrow Making tab (controlsX defined, wellW = 160 at x = 8..168, h = 92): single row of 7 chips + 1-row well (ends at 83)
      searchX = o.controlsX!;
      searchY = 19;
      canX = o.controlsX!;
      canY = 36;
      for (let i = 0; i < Math.min(7, filterChips.length); i++) {
        chipNodes.push(filterChipNode(o, filterChips[i], 8 + i * 23, 53, 21, ui));
      }
      wellY = 63;
      wellH = 20;
    }
  }

  const out: Node[] = [
    field({
      id: 'field:search', x: searchX, y: searchY, w: searchW, value: st.search, placeholder: src.words.search, limit: 24, host: o.ramp, clears: true, ui,
      onText: (v) => { st.search = v; ui.setScroll(`${o.id}.cells`, 0); ui.invalidate(); },
    }),
    checkbox({ id: 'field:can-make', x: canX, y: canY, on: st.canMake, label: src.words.canMake, host: o.ramp, onToggle: (v) => { st.canMake = v; ui.setScroll(`${o.id}.cells`, 0); ui.invalidate(); } }),
    ...chipNodes,
    cellWell(o, src.cells(st), ui, wellY, wellH),
  ];
  // how many of the patterns the search leaves the pack can make, right-aligned on the well's edge in the title's row:
  // said once here, where a lock on every cell said it twenty times; beside "Can make" it ran into the label
  // (where search and "Can make" share a row with other parts there is no room, and the cells' order says it alone)
  if (src.words.of && !o.compact && o.controlsX === undefined) {
    const all = st.canMake ? src.cells({ ...st, canMake: false }) : src.cells(st);
    out.push(inkRight(8 + (o.wellW ?? 98), 6, src.words.of(all.filter((p) => p.makeable).length, all.length), 'ink.faded'));
  }
  if (o.hintY + 10 <= o.h) out.push(mouseHint(8, o.hintY, src.words.layOut, src.words.make));
  return out;
}

/** The recipe panel (section 6): fastened to the right of its main slab, with a tab for each station whose patterns may be read. */
export function recipePanel(o: PanelOpts): Node {
  const { b, st, src } = o;
  const ui = b.ui;
  const title = src.title(st);
  // With one station there is nothing to choose between, and the panel carries no tab row of its own.
  if (src.tabs.length <= 1) return slab({ x: o.x, y: o.y, w: PANEL_W, h: o.h, ramp: o.ramp, title, kids: recipeControls(o) });
  // All five stations stand in one order on every screen; one whose patterns cannot be read here is drawn flat.
  return tabbedSlab({
    id: o.id, x: o.x, y: o.y, w: PANEL_W, h: o.h, ramp: o.ramp, title, edge: 'top',
    tabs: src.tabs,
    chosen: src.chosen(st),
    onTab: (i) => {
      if (!src.choose(st, i)) return;
      ui.setScroll(`${o.id}.cells`, 0); ui.cue('tab'); ui.invalidate();
    },
    kids: recipeControls(o),
  });
}
