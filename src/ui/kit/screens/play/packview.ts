// The pack (section 6) as a pure screen of a view: the body panel fastened to the left, the main slab with what is worn,
// the two by two grid and the pack, and the recipe panel of what two hands can make fastened to the right. Under 400
// units of width the panels leave the sides and the main slab carries three side tabs: Pack, Body, Making. The mock
// (screens/pack.ts) fills the view from sample data; the game from its stores (src/ui/play/pack.ts).
import { FRAMED_PLATE } from '../../art/slab';
import { measure, rightX } from '../../font/measure';
import { SMALL } from '../../font/face';
import { cut, wrap } from '../../font/wrap';
import type { Node, Tip, Ui } from '../../node';
import type { Colour } from '../../palette';
import { frameWell } from '../../parts/well';
import { progressArrow } from '../../parts/gauges';
import { plusButton } from '../../parts/button';
import { strip } from '../../parts/hud';
import { slab } from '../../parts/slab';
import { TAB_PITCH, tabbedSlab } from '../../parts/tabs';
import { type Bench, cutLine, ink, inkRight, overWorld, place, small, stackGrid, stackSlot } from './common';
import { FIGURE_SIZE, type Part, type Tones, figure, floor } from './figure';
import { type MakingSource, type PanelState, RECIPE_W, recipeControls, recipePanel } from './making';
import type { Stack } from './port';

export const WEAR_SLOTS: Part[] = ['head', 'body', 'legs'];

export interface PackWords {
  pack: string; sort: string; body: string; states: string; making: string; skills: string;
  /** The two pages the pack opens, also on G and K. */
  guide: string; known: string;
  /** The tooltip of the lees figure. */
  lees: string;
  /** The place things are thrown away into: its name, what it does (its tooltip while empty), and the line under a
   *  thing that lies in it. */
  trash: string; trashDoes: string; trashKept: string;
}

export interface AttrRow {
  name: string;
  /** The figure as it stands, and with a "+" under the pointer what it would become. */
  value: string; next: string | null;
  tip: Tip;
  /** Spends a point; absent with none to spend. */
  plus: (() => void) | null;
}

export interface StateRowView { id: string; icon: string; name: string; does: string; time: string; good: boolean; low: boolean; tip: Tip }

export interface LoadoutCellView {
  tag: string;
  value: string;
  accent: Colour;
  tone: Colour;
  tip: Tip;
}

export interface PackLoadoutView {
  set: LoadoutCellView;
  wing: LoadoutCellView;
  echo: LoadoutCellView;
  weapon: LoadoutCellView;
}

export interface PackCompareChip {
  readonly label: string;
  readonly formatted: string;
  readonly sign: 'up' | 'down' | 'same';
}

export interface PackCompareCard {
  readonly name: string;
  readonly verdict: string;
  readonly verdictTone: Colour;
  readonly chips: readonly PackCompareChip[];
}

export interface PackView {
  b: Bench;
  words: PackWords;
  /** The player's handle, cut to the panel, and the whole of it with the level for the title's tooltip. */
  name: string; nameTip: Tip;
  level: string;
  practice: { f: number; figures: string; tip: Tip };
  attrs: AttrRow[];
  /** "3 to spend", or null. */
  toSpend: string | null;
  /** The attribute whose "+" is under the pointer: the totals below show what a point there would change. */
  preview: number | null;
  setPreview(i: number | null): void;
  /** The seven totals: the word, the figure now, and the figure after the point previewed. */
  totals: [string, string, string][];
  /** A total's tooltip, for what its row has no room to say (how many small feeders the Totem figure goes with). */
  totalTips: (Tip | null)[];
  /** The bonus of a whole set worn, in `arm.dk` on the row under the attributes while no point waits there. */
  setBonus: string | null;
  setTip: Tip | null;
  openGuide(): void;
  openKnown(): void;
  /** The tones of each worn piece on the figure, and the seat whose face it wears. */
  worn: Record<Part, Tones>;
  seat: number;
  lees: string;
  /** 0 Body, 1 States, 2 Making; 3 is the skill tree's tab and leaves the pack. */
  tab: number;
  onTab(i: number): void;
  narrowTab: number;
  onNarrowTab(i: number): void;
  statesTitle: string;
  states: StateRowView[];
  /** Shown on the States tab with no state. */
  noStates: string;
  /** Under the last row the panel has room for: how many more states stand, and that the HUD shows them all. */
  moreStates: (n: number) => string;
  grid: { store: string; ghost: (string | null)[]; result: Stack | null; matched: boolean; resultTip(): Tip | null; take(shift: boolean): boolean };
  making: { src: MakingSource; st: PanelState };
  outside(): void;
  /** "Sort": merges and orders the pack. */
  sort(): void;
  /** Compact 4-cell playstyle loadout strip (Set, Wing, Echo, Weapon/Art) fastened below the main slab. */
  loadout?: PackLoadoutView;
  /** Optional compact gear stat-delta comparison plate shown when inspecting/comparing gear. */
  compareCard?: PackCompareCard | null;
}

/** The width and height of the body panel when wide: narrower and shorter than the main slab, fastened at its top left. */
const BODY_W = 136, BODY_H = 166;
/** Height of the loadout summary strip fastened below the main slab (overlapping its bottom 1px outline). */
const LOADOUT_H = 30;
/** Height of the compact gear stat-delta comparison plate. */
const COMPARE_H = 22;

/** Truncate text for SMALL font using pure ASCII `...` (SMALL has no Unicode ellipsis glyph). */
function cutSmall(text: string, maxW: number): string {
  const clean = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/=/g, '-').replace(/[^A-Za-z0-9 :.,\-+/%'()]/g, ' ').replace(/ {2,}/g, ' ').trim();
  if (measure(clean, SMALL) <= maxW) return clean;
  const dots = '...';
  const dotsW = measure(dots, SMALL);
  if (dotsW > maxW) return '';
  let out = clean;
  while (out.length > 0 && measure(out.trimEnd(), SMALL) + dotsW > maxW) out = out.slice(0, -1);
  return out.trimEnd() + dots;
}

const isDarkInk = (c: Colour): boolean => c.endsWith('.dk') || c === 'ink' || c === 'ink.faded';

/**
 * The body panel's own parts, from its top left, as the wide pack and the narrow Body tab both lay them. The level, its
 * practice strip and the practice in figures share one row, the figures in the small face ending on the panel's right
 * column and the strip stopping 3 short of them (narrow, see below); the words are the strip's tooltip. Figures hung under the strip stood
 * on the Strength row's "+" with no unit between them. Every figure of the panel ends on one column, F, and the "+"
 * buttons stand in a column of their own, 4 clear of it, kept whether there are points or not, so the figures never
 * move or hang mid-panel and a focused "+"'s outline never meets a digit.
 */
function bodyParts(v: PackView, narrow: boolean): Node[] {
  const out: Node[] = [];
  const R = narrow ? 96 : BODY_W - 8, F = R - 15;
  // A handle too long for the panel is cut and given whole in the title's tooltip; the panel has no row to spare for
  // a second line above the level.
  const title = ink(8, 6, v.name, 'ink', R - 8);
  out.push(measure(v.name) > R - 8 ? { ...title, id: 'body.name', takes: true, tip: () => v.nameTip } : title);
  out.push(ink(8, 17, v.level));
  const sx = 8 + measure(v.level) + 6;
  // The small face has no lower case, so the figures are joined by a slash and not by "of", which it would set in capitals.
  const figs = v.practice.figures, fw = measure(figs, SMALL);
  // Where that would leave the strip under 24 units (the narrow Body tab), strip and figures end on F instead, the
  // figures under the strip's end, clear of the "+" column below them.
  const beside = R - fw - 3 - sx >= 24;
  const sw = beside ? R - fw - 3 - sx : F + 1 - sx;
  out.push({ ...strip({ x: sx, y: 17, w: sw, f: v.practice.f, tones: ['growth.lt', 'growth', 'growth.dk'], segments: Math.max(1, Math.round(sw / 8)), thin: true }), id: 'body.practice', takes: true, tip: () => v.practice.tip });
  out.push(beside ? inkRight(R, 17, figs, 'ink.faded', SMALL) : inkRight(F, 23, figs, 'ink.faded', SMALL));
  v.attrs.forEach((a, i) => {
    const y = 29 + i * 12;
    // The name is the hover target for what a point raises, so a word like "Arm" is never left unexplained.
    out.push({ ...ink(8, y + 1, a.name), id: `body.attr.${i}`, takes: true, tip: () => a.tip });
    if (a.next !== null && v.preview === i) {
      const to = ` {right} ${a.next}`;
      out.push(inkRight(F - measure(to), y + 1, a.value), inkRight(F, y + 1, to, 'growth.dk'));
    } else out.push(inkRight(F, y + 1, a.value));
    if (a.plus) {
      const press = a.plus;
      const plus = plusButton({ id: `btn:spend-${i}`, x: R - 10, y, size: 10, ramp: 'clay', onPress: press });
      plus.on = { ...plus.on, enter: () => v.setPreview(i), leave: () => { if (v.preview === i) v.setPreview(null); } };
      out.push(plus);
    }
  });
  // S5's row: the points to spend while there are any; else a whole set's bonus, so that what the set gives is read
  // from the body and not only from an armour piece's tooltip. Cut to the row, it is whole in its tooltip.
  // With neither, the rule and the totals rise into the row, so that no empty row stands under Arm.
  const lift = v.toSpend || v.setBonus ? 0 : 11;
  if (v.toSpend) out.push(ink(8, 78, v.toSpend));
  else if (v.setBonus) {
    const line = ink(8, 78, v.setBonus, 'arm.dk', R - 8);
    out.push({ ...line, id: 'body.set', takes: true, tip: () => v.setTip });
  }
  // A total the body raises is written in ink, word and figure; one that stands at nothing ("+0%") is faded whole, so
  // that what the attributes and the worn things give is read at a glance from what they do not.
  const total = (x: number, y: number, w: number, i: number, k: string, now: string, after: string, right: number): void => {
    const none = /^\+?0(\.0+)?%?$/.test(after);
    const label = ink(x, y, k, none ? 'ink.faded' : 'ink', w - measure(after) - 4), tip = v.totalTips[i];
    out.push(tip ? { ...label, id: `body.total.${i}`, takes: true, tip: () => tip } : label);
    out.push(inkRight(right, y, after, after !== now ? 'growth.dk' : none ? 'ink.faded' : 'ink'));
  };
  if (narrow) {
    v.totals.forEach(([k, now, after], i) => total(100, 16 + i * 10, 68, i, k, now, after, 168));
  } else {
    out.push(cutLine(8, 89 - lift, R - 8, 'clay'));
    v.totals.forEach(([k, now, after], i) => total(8, 92 - lift + i * 10, F - 8, i, k, now, after, F));
  }
  return out;
}

/**
 * The States tab: its title, then from 18 under it one row to each state the HUD shows, in the HUD's order: its framed
 * icon, its name on the first line in the colour of what it does to the body and the time left right-aligned on that
 * line; under the name, in faded ink, what it does, every line hung from the name's left edge, never back under the
 * icon (a wrapped line that came back to the margin broke the column). Every state stands: where all of them whole do
 * not fit above the panel's foot, what each does is cut to its first line, and where even that does not fit, each is a
 * row of its name and time alone, what it does in its tooltip. Rows left to the HUD for want of room hid six of nine
 * states and left a quarter of the panel bare. The last ten seconds are blood.dk on a harm and ember.dk on a help:
 * refusal red on a help said it was harming.
 */
function statesParts(v: PackView, w = BODY_W, foot = BODY_H, top = 24): Node[] {
  const rw = w - 16, tw = rw - 22;
  // the narrow tab's slab carries the title in its own title row
  const out: Node[] = top === 24 ? [ink(8, 6, v.statesTitle)] : [];
  if (!v.states.length) out.push(ink(8, top, v.noStates, 'ink.faded', rw));
  const room = foot - 4 - top;
  const linesOf = (s: PackView['states'][number], most: number): string[] => {
    if (!s.does || most <= 0) return [];
    const l = wrap(s.does, tw).map((q) => q.text);
    return l.length <= most ? l : [cut(l.slice(0, most).join(' '), tw)];
  };
  // bare rows close up to the frames' own 18 when 20 apart they do not all stand
  let bare = 20;
  const height = (n: number): number => (n ? 12 + n * 10 : bare);
  const fits = (most: number): boolean => v.states.reduce((h, s) => h + height(linesOf(s, most).length), 0) <= room;
  const most = fits(9) ? 9 : fits(1) ? 1 : 0;
  if (!most && !fits(0)) bare = 18;
  // what is left past the foot is counted in one last row, "+3", as the HUD folds its frames
  const shown = fits(most) ? v.states.length : Math.floor(room / bare) - 1;
  let y = top;
  for (const s of v.states.slice(0, shown)) {
    const does = linesOf(s, most), h = height(does.length);
    out.push({
      id: s.id, x: 8, y, w: rw, h, takes: true,
      paint: (sf) => {
        const fy = h === 18 ? 0 : 1;
        sf.nine(FRAMED_PLATE, 0, fy, 18, 18, { tint: s.good ? 'growth' : 'blood' });
        sf.icon(s.icon, 1, fy + 1);
        const tx = s.time ? rightX(s.time, rw) : rw;
        sf.text(cut(s.name, tx - 22 - 4), 22, 1, s.good ? 'growth.dk' : 'blood.dk');
        if (s.time) sf.text(s.time, tx, 1, s.low ? (s.good ? 'ember.dk' : 'blood.dk') : 'ink.faded');
        does.forEach((l, i) => sf.text(l, 22, 11 + i * 10, 'ink.faded'));
      },
      tip: () => s.tip,
    });
    y += h;
  }
  // a bare "+2" said nothing of what was left out or where it could be read
  if (shown < v.states.length) out.push(ink(8, y + 4, v.moreStates(v.states.length - shown), 'ink.faded', rw));
  return out;
}

/** The body as worn, 50 by 54 beside the worn slots: the figure standing on a course of the ground tile. */
function figureWell(v: PackView, x: number, y: number): Node {
  const iw = 48, ih = 52, ground = 8, fig = FIGURE_SIZE.small;
  const fx = Math.floor((iw - fig.w) / 2), fy = ih - ground - fig.h + 1;
  return frameWell({
    x, y, w: 50, h: 54, host: 'clay', floor: 'clay.sh',
    kids: [floor(0, ih - ground, iw, ground, fx + Math.floor(fig.w / 2)), figure(fx, fy, 'small', v.worn, v.seat)],
  });
}

function resultSlot(v: PackView, x: number, y: number): Node {
  const g = v.grid, b = v.b;
  return stackSlot(b, { store: `${g.store}.out`, i: 0 }, {
    x, y, ramp: 'clay', show: g.result,
    tip: () => g.resultTip(),
    press: (e) => { if (e.button === 0 && !g.take(e.shift)) b.refuse(`${g.store}.out.0`); return true; },
  });
}

/** The main slab's parts from its top left: worn, figure, grid, trinkets, lees, pack. */
/** The small buttons of the main slab's title row, from the right: Sort, then the two pages, 2 apart. The narrow
 *  Body and Making tabs have no room for the pages, whose parts stand from y 16 under them; G and K still open them. */
function titleButtons(v: PackView, pages = true): { nodes: Node[]; room: number } {
  const b = v.b, w = v.words;
  const width = (t: string): number => Math.max(30, measure(t) + 10);
  const sw = width(w.sort), kw = width(w.known), gw = width(w.guide);
  const sx = 168 - sw, kx = sx - 2 - kw, gx = kx - 2 - gw;
  return {
    nodes: [
      ...(pages ? [
        small('btn:guide', gx, 3, gw, w.guide, () => { b.ui.cue('press'); v.openGuide(); }, 'clay'),
        small('btn:known', kx, 3, kw, w.known, () => { b.ui.cue('press'); v.openKnown(); }, 'clay'),
      ] : []),
      small('btn:sort-pack', sx, 3, sw, w.sort, () => { b.ui.cue('press'); v.sort(); }, 'clay'),
    ],
    // the title is cut 4 short of the first button
    room: 176 - 8 - (pages ? gx : sx) + 4,
  };
}

function mainParts(v: PackView, upper: boolean, pages = true): Node[] {
  const b = v.b, g = v.grid;
  const out: Node[] = [...titleButtons(v, pages).nodes];
  if (upper) {
    out.push(
      stackGrid(b, { store: 'wear', x: 8, y: 16, cols: 1, rows: 3, ramp: 'clay', each: (i) => ({ silhouette: WEAR_SLOTS[i], showAccepts: true }) }),
      figureWell(v, 28, 16),
      stackGrid(b, { store: g.store, x: 84, y: 25, cols: 2, rows: 2, ramp: 'clay', each: (i) => ({ missing: g.ghost[i] ?? undefined, tipPlace: 'left' }) }),
      progressArrow({ x: 124, y: 37, f: g.matched ? 1 : 0, ramp: 'clay' }),
      resultSlot(v, 150, 34),
      stackGrid(b, { store: 'trinket', x: 8, y: 74, cols: 5, rows: 1, ramp: 'clay', each: () => ({ silhouette: 'trinket', showAccepts: true }) }),
    );
    // Thrown away: the last cell of the trinkets' row, at the slab's right edge over the pack's last column. The lees
    // figure stands against it.
    const w = v.words, thrown = b.hand.get({ store: 'trash', i: 0 });
    out.push(stackSlot(b, { store: 'trash', i: 0 }, {
      x: 152, y: 74, ramp: 'clay', silhouette: 'trash', showAccepts: true, tipPlace: 'above', extra: [{ text: w.trashKept, c: 'root.4' }],
      ...(thrown ? {} : { tip: () => ({ lines: [{ text: w.trash, c: 'salt' }, { text: w.trashDoes, c: 'root.4' }], delay: 0.2 }) }),
    }));
    const lees = v.lees;
    out.push({ id: 'pack.lees', x: rightX(lees, 148), y: 78, w: measure(lees), h: 10, paint: (s) => { s.text(lees, 0, 0, 'ink'); }, tip: () => ({ lines: [{ text: v.words.lees, c: 'salt' }], delay: 0.4 }) });
  }
  out.push(
    stackGrid(b, { store: 'pack', x: 8, y: 98, cols: 9, rows: 3, ramp: 'clay' }),
    // The cell in hand is not marked here: a thin salt frame on it read as a hover, and the HUD's heavy selector is
    // the HUD's own; the tradition's pack shows the hotbar row plain.
    stackGrid(b, { store: 'bar', x: 8, y: 156, cols: 9, rows: 1, ramp: 'clay' }),
  );
  return out;
}

/** Compact 2x2 playstyle loadout strip fastened directly beneath the main pack slab: Set, Wing, Art, Echo. */
function loadoutStrip(lo: PackLoadoutView, x: number, y: number): Node {
  // Left column (89w) carries Set and Heavy Art names; right column (75w) carries Wing Tier/Flight and Echo badges.
  const LX = 5, LW = 89, RX = 97, RW = 74;
  const cells: [string, number, number, number, LoadoutCellView][] = [
    ['pack.lo.set', LX, 4, LW, lo.set],
    ['pack.lo.wing', RX, 4, RW, lo.wing],
    ['pack.lo.weapon', LX, 16, LW, lo.weapon],
    ['pack.lo.echo', RX, 16, RW, lo.echo],
  ];
  const kids: Node[] = [
    cutLine(LX, 14, LW, 'clay'),
    cutLine(RX, 14, RW, 'clay'),
    { x: 94, y: 4, w: 2, h: 22, paint: (s) => { s.fill(0, 0, 1, 22, 'clay.pit'); s.fill(1, 0, 1, 22, 'salt'); } },
    ...cells.map(([id, cx, cy, cw, cell]): Node => ({
      id, x: cx, y: cy, w: cw, h: 10, takes: true,
      read: { text: `${cell.tag}: ${cell.value}` },
      paint: (s, live) => {
        if (live.hover) s.fill(0, 0, cw, 10, 'clay.lt');
        s.fill(1, 1, 2, 8, cell.accent);
        const tagW = measure(cell.tag);
        s.text(cell.tag, 4, 0, 'ink.faded');
        const vx = 4 + tagW + 2;
        const room = cw - vx;
        if (room > 0) s.text(cut(cell.value, room), vx, 0, cell.tone);
      },
      tip: () => cell.tip,
    })),
  ];
  return slab({ id: 'pack.loadout', x, y, w: 176, h: LOADOUT_H, ramp: 'clay', kids });
}

/** Compact non-overlapping gear stat-delta comparison plate rendered strictly clear of slots, tabs, and loadout strip. */
function comparePlate(card: PackCompareCard, x: number, y: number, w: number, h = COMPARE_H): Node {
  const verdictTxt = cutSmall(card.verdict, Math.max(24, Math.floor(w * 0.36)));
  const vw = verdictTxt ? measure(verdictTxt, SMALL) + 4 : 0;
  const vx = w - 4 - vw;
  const nameTxt = cutSmall(card.name, Math.max(12, vx - 7));
  const darkPill = !isDarkInk(card.verdictTone);
  const chipSpecs = card.chips.map((c) => ({
    text: cutSmall(`${c.label} ${c.formatted}`, 56),
    col: (c.sign === 'up' ? 'growth.dk' : c.sign === 'down' ? 'blood.dk' : 'ink.faded') as Colour,
  }));
  const readText = [card.name, card.verdict, ...card.chips.map((c) => `${c.label} ${c.formatted}`)].filter(Boolean).join(' ');
  const kids: Node[] = [{
    x: 0, y: 0, w, h,
    read: { text: readText },
    paint: (s) => {
      if (nameTxt) s.text(nameTxt, 4, 4, 'ink', false, SMALL);
      if (verdictTxt) {
        s.fill(vx, 3, vw, 7, darkPill ? 'root.0' : 'clay.dk');
        s.fill(vx + 1, 4, vw - 2, 5, darkPill ? 'root.1' : 'clay.lt');
        s.text(verdictTxt, vx + 2, 4, card.verdictTone, false, SMALL);
      }
      let cx = 4;
      const maxX = w - 4;
      for (const ch of chipSpecs) {
        if (!ch.text) continue;
        const cw = measure(ch.text, SMALL) + 4;
        if (cx + cw > maxX) break;
        s.fill(cx, 11, cw, 8, 'clay.dk');
        s.fill(cx + 1, 12, cw - 2, 6, 'clay.lt');
        s.text(ch.text, cx + 2, 13, ch.col, false, SMALL);
        cx += cw + 2;
      }
    },
  }];
  return { ...slab({ id: 'pack.compare', x, y, w, h, ramp: 'clay', kids }), read: { text: readText } };
}

/**
 * Wide: the pack is the main slab, centred, with one row of tabs. The tab chosen fastens one panel to it: the body
 * panel or the states, narrower and shorter, at its top left; or the patterns that two hands can make at its right,
 * which are closed until asked for. Skills leaves for the tree.
 */
function wide(v: PackView, ui: Ui): Node {
  const making = v.tab === 2;
  const left = making ? 0 : BODY_W - 1, right = making ? RECIPE_W - 1 : 0;
  // The pack stands still whichever panel is fastened to it: midway between the leftmost place that leaves the body
  // panel room at its left and the rightmost that leaves the patterns room at its right, so that a tab changes only
  // the panel. Centring each pair on its own moved the pack 125 units under the pointer when the patterns opened. Where
  // the screen is too narrow for both, each panel moves the pack only the few units it must.
  const lo = 3 + BODY_W - 1, hi = ui.w - 3 - 176 - (RECIPE_W - 1);
  const mx = Math.min(Math.max(3 + left, Math.floor((lo + hi) / 2)), ui.w - 3 - 176 - right);
  const baseH = v.loadout ? 181 + LOADOUT_H : 182;
  const compareBelow = !!v.compareCard && baseH + COMPARE_H + 27 <= ui.h;
  const totalH = compareBelow ? baseH + COMPARE_H : baseH;
  const at = place(ui, 176, totalH, 21);
  const win = { x: mx - left, y: at.y, w: left + 176 + right, h: totalH };
  const w = v.words;
  const main = tabbedSlab({
    id: 'pack.main', x: left, y: 0, w: 176, h: 182, ramp: 'clay', edge: 'top', title: w.pack, titleRoom: titleButtons(v).room,
    tabs: [
      { id: 'tab:body', icon: 'mark:body', name: w.body }, { id: 'tab:states', icon: 'mark:states', name: w.states },
      { id: 'tab:making', icon: 'mark:patterns', name: w.making }, { id: 'tab:skills', icon: 'mark:skills', name: w.skills },
    ],
    chosen: v.tab,
    onTab: (i) => v.onTab(i),
    kids: mainParts(v, true),
  });
  const kids: Node[] = [];
  let sideH = BODY_H;
  if (making) kids.push(recipePanel({ b: v.b, st: v.making.st, src: v.making.src, id: 'pack.recipes', x: left + 175, y: 0, h: BODY_H, ramp: 'clay', wellH: 96, hintY: 152 }));
  else {
    // The States panel is as tall as its rows and the slab's 6 under them, never taller than the body panel: at the
    // body's height two states left the panel's lower half bare.
    const parts = v.tab === 1 ? statesParts(v) : bodyParts(v, false);
    sideH = v.tab === 1 ? Math.min(BODY_H, Math.max(48, ...parts.map((n) => n.y + n.h + 6))) : BODY_H;
    // painted first, under the main slab's left outline, but walked by Tab after the main slab (DIRECTION 7, Focus)
    kids.push({ ...slab({ x: 0, y: 0, w: BODY_W, h: sideH, ramp: 'clay', kids: parts }), walk: 1 });
  }
  if (v.loadout) kids.push(loadoutStrip(v.loadout, left, 181));
  if (v.compareCard) {
    if (compareBelow) kids.push(comparePlate(v.compareCard, left, baseH, 176, COMPARE_H));
    else if (making) kids.push(comparePlate(v.compareCard, left + 177, BODY_H + 1, RECIPE_W - 2, COMPARE_H));
    else kids.push(comparePlate(v.compareCard, 0, sideH + 1, BODY_W - 2, COMPARE_H));
  }
  kids.push(main);
  return overWorld(ui, win, kids, { outside: () => v.outside() });
}

/**
 * Under 400 units of width: the main slab alone with four side tabs, Pack, Body, States and Making. Body and Making
 * replace its upper 92 units; States, which has nothing to do with the pack, takes the whole slab (as tall as its rows), so that at 640 the
 * states can still be read in full somewhere other than the HUD's frames. In Making the two hands' grid, the arrow and
 * the result stand at the upper left in the wide slab's order, and the search and Can make beside them, over a well as
 * wide as the slab: with the grid at the right there was no room for the arrow between it and the result.
 */
function narrow(v: PackView, ui: Ui): Node {
  const tab = v.narrowTab, w = v.words;
  const showLoadout = !!v.loadout && tab !== 2;
  const upper: Node[] = [];
  if (tab === 1) upper.push(...bodyParts(v, true).filter((n) => n.y < 92));
  if (tab === 3) {
    const g = v.grid;
    upper.push(
      stackGrid(v.b, { store: g.store, x: 8, y: 16, cols: 2, rows: 2, ramp: 'clay', each: (i) => ({ missing: g.ghost[i] ?? undefined, tipPlace: 'left' }) }),
      progressArrow({ x: 48, y: 28, f: g.matched ? 1 : 0, ramp: 'clay' }),
      resultSlot(v, 74, 25),
      ...recipeControls({ b: v.b, st: v.making.st, src: v.making.src, id: 'pack.recipes', x: 0, y: 0, h: 92, ramp: 'clay', wellH: 38, hintY: 92, wellW: 160, controlsX: 98, searchW: 70 }),
    );
  }
  const title = [w.pack, v.name, w.states, w.making][tab] ?? w.pack;
  // The States tab is as tall as its rows and the slab's 6 under them, as the wide States panel is, never shorter than
  // its column of tabs and 8: the window keeps its top, so the tabs do not move. At the full 182 one line, "No states
  // are on you", stood over 150 units of bare clay.
  const states = tab === 2 ? statesParts(v, 176, 182, 18) : null;
  const h = states ? Math.min(182, Math.max(4 * TAB_PITCH + 9, ...states.map((n) => n.y + n.h + 6))) : 182;
  const main = tabbedSlab({
    id: 'pack.narrow', x: 21, y: 0, w: 176, h, ramp: 'clay', edge: 'left',
    title, titleRoom: titleButtons(v, tab === 0).room,
    tabs: [{ id: 'tab:pack', icon: 'mark:pack', name: w.pack }, { id: 'tab:body', icon: 'mark:body', name: w.body },
      { id: 'tab:states', icon: 'mark:states', name: w.states }, { id: 'tab:making', icon: 'mark:patterns', name: w.making }],
    chosen: tab,
    onTab: (i) => v.onNarrowTab(i),
    kids: states ?? [...mainParts(v, tab === 0, tab === 0), ...upper],
  });
  const baseH = showLoadout ? h - 1 + LOADOUT_H : h;
  const showCompare = !!v.compareCard && baseH + COMPARE_H + 6 <= ui.h;
  const totalH = showCompare ? baseH + COMPARE_H : baseH;
  const win = place(ui, 176 + 21, totalH);
  const kids: Node[] = [];
  if (showLoadout && v.loadout) kids.push(loadoutStrip(v.loadout, 21, h - 1));
  if (showCompare && v.compareCard) kids.push(comparePlate(v.compareCard, 21, baseH, 176, COMPARE_H));
  kids.push(main);
  return overWorld(ui, { ...win, h: totalH }, kids, { outside: () => v.outside() });
}

export function packScreen(v: PackView, ui: Ui): Node { return ui.layout.wide ? wide(v, ui) : narrow(v, ui); }
