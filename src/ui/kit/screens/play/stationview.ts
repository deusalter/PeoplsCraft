// The Workbench, the Anvil, the Line Frame and the Joining Bench (section 6) as one pure screen of a view: the grid, or
// the Joining Bench's chain of two pieces and the remains, the arrow and the large result over the pack, with the recipe
// panel fastened to the right. Under 400 units the panel is a side tab on the slab's left edge. The mocks
// (screens/workbench.ts, screens/joining.ts) fill the view from sample stores, the game from its open station
// (src/ui/play/containers.ts).
import type { Node, PointerEv, Tip, Ui } from '../../node';
import type { Colour, Ramp } from '../../palette';
import { progressArrow } from '../../parts/gauges';
import { line } from '../../parts/menu';
import { slab } from '../../parts/slab';
import { tabbedSlab } from '../../parts/tabs';
import { type Bench, type PackWords, ink, overWorld, packRows, place, stackGrid, stackSlot } from './common';
import { type MakingSource, type PanelState, recipeControls, recipePanel } from './making';
import type { Stack } from './port';

export interface StationWords extends PackWords {
  /** The narrow side tab of the patterns, and the slab's title while it is chosen: "Workbench: patterns". */
  patterns: string; patternsTitle: string;
}

/** The grid as the screen draws it: its store, the kinds a laid pattern still wants, and what it makes. */
export interface StationGrid {
  store: string;
  ghost: (string | null)[];
  result: Stack | null;
  matched: boolean;
  resultTip(): Tip | null;
  /** Takes the result: into the hand, or with Shift as many as the pack takes. False when refused. */
  take(shift: boolean): boolean;
}

/** The Joining Bench's own parts: the remains built into it and what it says under the chain. */
export interface JoiningParts {
  remains: string;
  said: { text: string; c: 'ink' | 'blood.dk' | 'ink.faded' };
}

export interface StationView {
  b: Bench;
  /** The screen's name, for its ids: `workbench`, `anvil`, `lineframe`, `joining`. */
  id: string;
  title: string;
  /** The station's item, drawn on its narrow side tab. */
  icon: string;
  ramp: Ramp;
  /** The arrow's fill: ember, or arm blue at the Line Frame. */
  arrow: Colour;
  words: StationWords;
  grid: StationGrid;
  /** The refusal under the arrow while pieces lie on the grid and make nothing; null otherwise. */
  why: string | null;
  /** Set at the Joining Bench: two pieces against the remains in place of the grid. */
  joining: JoiningParts | null;
  making: { src: MakingSource; st: PanelState };
  /** The narrow side tab chosen: 0 the station, 1 its patterns. */
  side: number;
  onSide(i: number): void;
  sortPack(): void;
  outside(): void;
}

function resultSlot(v: StationView, x: number, y: number): Node {
  const g = v.grid, b = v.b;
  return stackSlot(b, { store: `${g.store}.out`, i: 0 }, {
    x, y, ramp: v.ramp, large: true, show: g.result,
    tip: () => g.resultTip(),
    press: (e: PointerEv) => { if (e.button === 0 && !g.take(e.shift)) b.refuse(`${g.store}.out.0`); return true; },
  });
}

/** A cut line from a piece to the remains; lit in ember while the two pieces make something. */
export function joinLine(x: number, y: number, w: number, lit: boolean): Node {
  return {
    x, y, w, h: 2,
    paint: (s) => { s.fill(0, 0, w, 1, lit ? 'ember' : 'timber.pit'); s.fill(0, 1, w, 1, lit ? 'ember.dk' : 'timber.hi'); },
  };
}

/** The upper half of the station slab: the three by three grid (B2 to B4) and the refusal under the arrow. The grid
 *  stands on the slab's margin over the pack's left edge: set in at 30, the two blocks did not share a left edge. */
function gridParts(v: StationView): Node[] {
  const b = v.b, g = v.grid;
  // A laid pattern's empty cells: the missing thing's silhouette in a frame of blood, while pieces lie on the grid.
  const out: Node[] = [
    stackGrid(b, { store: g.store, x: 8, y: 17, cols: 3, rows: 3, ramp: v.ramp, each: (i) => ({ missing: g.ghost[i] ?? undefined, mark: v.why && g.ghost[i] ? 'wanting' : undefined, tipPlace: 'left' }) }),
    progressArrow({ x: 70, y: 34, f: g.matched ? 1 : 0, ramp: v.ramp, colour: v.arrow }),
    resultSlot(v, 100, 29),
  ];
  // The arrow and the result stand 2 above the grid's middle so that 3 clear units lie between the line's descenders
  // and Sort pack: at 59 a "y" stood on the button's outline and the line read as its label spilling over.
  if (v.why) out.push(ink(70, 56, v.why, 'blood.dk', 168 - 70));
  return out;
}

/** The Joining Bench's chain (J2 to J8a), on one centre line at y 30 under the title. */
function joiningParts(v: StationView, j: JoiningParts): Node[] {
  const b = v.b, g = v.grid, lit = g.matched;
  return [
    stackSlot(b, { store: g.store, i: 0 }, { x: 26, y: 21, ramp: 'timber', silhouette: 'trinket', showAccepts: true, missing: g.ghost[0] ?? undefined }),
    joinLine(44, 29, 12, lit),
    stackSlot(b, { store: 'remains', i: 0 }, { x: 56, y: 21, ramp: 'timber', locked: { key: j.remains, n: 1 }, noLock: true }),
    joinLine(74, 29, 12, lit),
    stackSlot(b, { store: g.store, i: 1 }, { x: 86, y: 21, ramp: 'timber', silhouette: 'trinket', showAccepts: true, missing: g.ghost[1] ?? undefined }),
    progressArrow({ x: 108, y: 23, f: lit ? 1 : 0, ramp: 'timber' }),
    { ...resultSlot(v, 136, 17) },
    line({ x: 8, y: 46, w: 160, text: j.said.text, c: j.said.c, shadow: false }),
  ];
}

export function stationScreen(v: StationView, ui: Ui): Node {
  const b = v.b, w = v.words;
  const upper = v.joining ? joiningParts(v, v.joining) : gridParts(v);
  const pack = packRows(b, v.ramp, 73, 84, w, () => { b.ui.cue('press'); v.sortPack(); b.after(); });
  const outside = () => { v.outside(); b.after(); };
  const panelId = `${v.id}.recipes`;
  if (!ui.layout.wide) {
    const win = place(ui, 176 + 21, 166);
    const top = v.side === 0 ? upper : recipeControls({
      b, st: v.making.st, src: v.making.src, id: panelId, x: 0, y: 0, h: 70, ramp: v.ramp, wellH: 38, hintY: 70, compact: true, wellW: 152,
    });
    return overWorld(ui, win, [tabbedSlab({
      id: `${v.id}.narrow`, x: 21, y: 0, w: 176, h: 166, ramp: v.ramp, edge: 'left',
      title: v.side === 0 ? v.title : w.patternsTitle,
      tabs: [{ id: `${v.id}.side.0`, icon: v.icon, name: v.title }, { id: `${v.id}.side.1`, icon: 'mark:patterns', name: w.patterns }],
      chosen: v.side,
      onTab: (i) => { v.onSide(i); ui.cue('tab'); ui.invalidate(); },
      kids: [...top, ...pack],
    })], { outside });
  }
  const win = place(ui, 291, 166, 21);
  return overWorld(ui, win, [
    slab({ x: 0, y: 0, w: 176, h: 166, ramp: v.ramp, title: v.title, kids: [...upper, ...pack] }),
    recipePanel({ b, st: v.making.st, src: v.making.src, id: panelId, x: 175, y: 0, h: 166, ramp: v.ramp, wellH: 92, hintY: 148 }),
  ], { outside });
}
