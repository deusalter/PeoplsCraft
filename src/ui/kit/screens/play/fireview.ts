// The fire's window (docs/ui/WIRING.md 3.4) as a pure screen of a view: the shop's family with no goods. A well of up
// to three rows says what a fire of the sand country trades for and whether two of its people will walk with the
// player by day; the pack under it shows the fuel carried and the tokens. The mock (screens/fire.ts) fills the view
// from sample data, the game from the open fire (src/ui/play/shop.ts).
import { measure, rightX } from '../../font/measure';
import type { Node, Tip, Ui } from '../../node';
import { slab } from '../../parts/slab';
import { type Bench, type PackWords, overWorld, packRows, place } from './common';
import { type ShopRow, clayLine, rowWell } from './shopview';

export interface FireView {
  b: Bench;
  /** The fire's name; its tooltip what they said on opening. */
  title: string;
  titleTip(): Tip | null;
  /** The tokens carried, "3 ash tokens". */
  tokens: string;
  words: PackWords;
  rows: ShopRow[];
  /** What the well says with no row open. */
  empty: string;
  /** F4: what a press does, with the mouse mark. */
  legend: string;
  sortPack(): void;
  outside(): void;
}

export const FIRE_W = 176, FIRE_H = 193;

export function fireScreen(v: FireView, ui: Ui): Node {
  const b = v.b;
  const kids: Node[] = [
    { id: 'fire.name', x: 8, y: 6, w: Math.min(96, measure(v.title)) + 1, h: 10, takes: true, tip: () => v.titleTip() },
    { id: 'fire.tokens', x: rightX(v.tokens, 168), y: 6, w: measure(v.tokens), h: 10, read: { text: v.tokens }, paint: (s) => { s.text(v.tokens, 0, 0, 'ink'); } },
    rowWell(b, ui, 'fire.well', 8, 18, 160, 3, v.rows, v.empty, false),
    clayLine('fire.legend', 8, 79, 160, v.legend, 'ink.faded'),
    ...packRows(b, 'clay', 98, 109, v.words, () => { b.ui.cue('press'); v.sortPack(); b.after(); }),
  ];
  const win = place(ui, FIRE_W, FIRE_H);
  return overWorld(ui, win, [slab({ x: 0, y: 0, w: FIRE_W, h: FIRE_H, ramp: 'clay', title: v.title, titleRoom: measure(v.tokens) + 8, kids })], {
    outside: () => { v.outside(); b.after(); },
  });
}
