// The shop (section 6, "Shop"; its Asked and Sit tabs in docs/ui/WIRING.md 3.5) as a pure screen of a view: what one
// householder sells under Buy, what was sold to them to buy back under Sell, what they asked under Asked, the stones
// they will sit at under Sit, each over the pack to sell from. The well of rows is shared with the fire's window
// (play/fireview.ts). The mock (screens/shop.ts) fills the view from sample stores, the game from the open shop
// (src/ui/play/shop.ts).
import { carryStrip } from '../books/journal';
import { measure, rightX } from '../../font/measure';
import { box, cut } from '../../font/wrap';
import type { Node, Tip, Ui } from '../../node';
import type { Colour } from '../../palette';
import { button } from '../../parts/button';
import { ring, sunk } from '../../parts/common';
import { type TabSpec, tabbedSlab } from '../../parts/tabs';
import { PRICE_IN, ROW_H, TRACK_W, paintPrice, paintThumb } from '../../parts/well';
import { type Bench, type PackWords, type StackSlotOpts, overWorld, packRows, place } from './common';

/** A row of the shop's well: a good, a thing sold to buy back, a stone to sit at, a fire's trade. */
export interface ShopRow {
  id: string;
  icon: string;
  name: string;
  colour: Colour;
  /** How many one press brings, after the name in root.4: "×8". */
  tail?: string;
  /** A price, right-aligned 6 from the track, its figure and coin mark; `back` leads it with the turned arrow. */
  price?: { figure: string; mark: string; can: boolean; back?: boolean };
  /** Words right-aligned in its place where there is no price: "212 m", "16 {right} 1". */
  right?: { text: string; c: Colour };
  /** A row that cannot be used: its icon flat in root.4 and its words in root.4 (5.8). */
  off?: boolean;
  tip(): Tip | null;
  /** A press: Shift with it, or Enter. False when refused, and the row takes the refusal frame. */
  press(shift: boolean): boolean;
}

/** The well of rows (H4, F3): rows 18 tall in a dark well, a scroll track at its right when they do not fit. */
export function rowWell(b: Bench, ui: Ui, id: string, x: number, y: number, w: number, rowsShown: number, rows: ShopRow[], empty: string, track = true): Node {
  const h = rowsShown * ROW_H + 2, fw = w - 2, fh = h - 2;
  const fits = rows.length * ROW_H <= fh;
  const rw = fits || !track ? fw : fw - TRACK_W;
  const visible = Math.floor(fh / ROW_H);
  const maxTop = Math.max(0, rows.length - visible);
  const top = Math.min(maxTop, Math.max(0, ui.scroll(id)));
  const setTop = (v: number) => ui.setScroll(id, Math.min(maxTop, Math.max(0, v)));
  const kids: Node[] = rows.map((r, i): Node => {
    const yy = (i - top) * ROW_H;
    const press = (shift: boolean): void => { if (!r.press(shift)) b.refuse(r.id); else ui.cue('take'); b.after(); };
    return {
      id: r.id, x: 0, y: yy, w: rw, h: ROW_H, takes: true, focus: true,
      read: { text: r.name, disabled: !!r.off },
      anim: b.refused(r.id),
      paint: (s, live) => {
        if (b.refused(r.id)) ring(s, 0, 0, rw, ROW_H, 'blood');
        else if (live.hover && !r.off) s.fill(0, 0, rw, ROW_H, 'root.2');
        if (live.focus) ring(s, 0, 0, rw, ROW_H, 'salt');
        if (r.off) s.icon(r.icon, 1, 1, 'flat', 'root.4'); else s.icon(r.icon, 1, 1);
        let end = rw - PRICE_IN;
        if (r.price) {
          const figure = (r.price.back ? '{back} ' : '') + r.price.figure;
          end = rightX(`${figure} ${r.price.mark}`, rw - PRICE_IN);
          paintPrice(s, figure, r.price.mark, rw - PRICE_IN, 4, r.price.can);
        } else if (r.right) {
          end = rightX(r.right.text, rw - PRICE_IN);
          s.text(r.right.text, end, 4, r.off ? 'root.4' : r.right.c, true);
        }
        const tail = r.tail ?? '';
        const name = cut(r.name, end - 5 - 20 - measure(tail));
        s.text(name, 20, 4, r.off ? 'root.4' : r.colour, true);
        if (tail) s.text(tail, 20 + measure(name), 4, 'root.4', true);
      },
      tip: () => r.tip(),
      on: {
        down: (e) => { if (e.button === 0) press(e.shift); },
        key: (e) => { if (e.key === 'Enter') { press(false); return true; } return false; },
        wheel: (e) => { setTop(top + e.notches); return true; },
      },
    };
  });
  if (!fits && track) {
    const thumbH = Math.max(12, Math.floor((fh * visible) / rows.length));
    const thumbY = maxTop ? Math.round(((fh - thumbH) * top) / maxTop) : 0;
    let from = top;
    kids.push({
      id: `${id}.track`, x: rw, y: 0, w: TRACK_W, h: fh, takes: true,
      paint: (s, live) => { s.fill(0, 0, TRACK_W, fh, 'root.0'); paintThumb(s, 0, thumbY, thumbH, live.hover || live.down); },
      on: {
        down: (e) => { from = top; if (e.y < thumbY) setTop(top - visible); else if (e.y >= thumbY + thumbH) setTop(top + visible); },
        drag: (e) => { if (e.phase !== 'end' && fh > thumbH) setTop(from + Math.round((e.dy * maxTop) / (fh - thumbH))); },
        wheel: (e) => { setTop(top + e.notches); return true; },
      },
    });
  }
  if (!rows.length) {
    const t = box(empty, fw - 12, 3);
    kids.push({ x: 0, y: 0, w: fw, h: fh, read: { text: empty }, paint: (s) => { for (const l of t.lines) s.text(l.text, 6, 5 + l.y, 'root.4', true); } });
  }
  return {
    id, x, y, w, h,
    paint: (s) => sunk(s, 0, 0, w, h, 'clay'),
    on: { wheel: (e) => { setTop(top + e.notches); return true; } },
    kids: [{ x: 1, y: 1, w: fw, h: fh, clip: true, kids }],
  };
}

/** As many whole sentences of `text` as `lines` lines `w` wide hold; the text itself when even the first does not. */
export function wholeSentences(text: string, w: number, lines: number): string {
  const sentences = text.match(/[^.!?]+[.!?]+\s*/g) ?? [text];
  let kept = text;
  for (let n = sentences.length; n > 1 && box(kept, w, lines + 1).lines.length > lines; n--) kept = sentences.slice(0, n - 1).join('').trim();
  return kept;
}

/** A line of text on the clay, cut at `w` with its whole self as the tooltip when cut. */
export function clayLine(id: string | undefined, x: number, y: number, w: number, text: string, c: Colour, tip?: () => Tip | null): Node {
  const t = cut(text, w);
  const whole = t !== text ? (): Tip => ({ lines: [{ text, c: 'salt' }], delay: 0.4 }) : undefined;
  return { ...(id ? { id } : {}), x, y, w: Math.max(1, measure(t)), h: 10, takes: !!(tip || whole), read: { text: t }, paint: (s) => { s.text(t, 0, 0, c); }, ...(tip || whole ? { tip: tip ?? whole } : {}) };
}

/** The Asked page (K1 to K7): the ask written on the clay where the well stands under the other tabs. */
export interface AskPage {
  title: string;
  said: string;
  /** Up to two carried kinds: "You carry 5 of 12", and how many are carried of how many asked. */
  carry: { line: string; have: number; need: number }[];
  /** "Pays 40 {lees}", or the state's word for a met or lapsed ask, in ink.faded. */
  pay: string; payFaded: boolean;
  /** "Give" while it can be pressed. */
  give: (() => void) | null;
  /** While the ask stands and too little is carried, Give drawn disabled with what is still short as its tooltip, a
   *  line a kind ("Bring 3 more Iron Ore"); null once the ask is met or lapsed, when no Give is drawn. */
  giveWhy: string[] | null;
  /** Under it, where to go for what is asked; null when the ask says nothing of where. */
  how: string | null;
}

export interface ShopWords extends PackWords { give: string }

export interface ShopView {
  b: Bench;
  /** The tabs shown (Buy, Sell, and Asked and Sit while the townsperson has them), and which is chosen. */
  tabs: TabSpec[];
  tab: number;
  onTab(i: number): void;
  /** "Kammār, buy"; its tooltip what they said. */
  title: string;
  /** The keeper's head, an icon key ("face:n_smith"), leading the title. */
  face?: string;
  titleTip(): Tip | null;
  /** The one coin this keeper takes, "12 {lees}", and its tooltip. */
  purse: string;
  purseTip(): Tip | null;
  words: ShopWords;
  /** Under Buy, Sell and Sit: the well's rows and what it says empty. */
  rows: ShopRow[];
  empty: string;
  /** Under Asked: the ask. */
  ask: AskPage | null;
  /** H3: what a press does here. */
  legend: string;
  /** What they said last, while it is fresh: in ink in the two rows under the well, whole in its tooltip. */
  said: string | null;
  /** What they said last once it is stale: in the same rows in ink.faded, so that the rows are never bare. */
  saidBefore?: string;
  /** What a press on the pack does here, beside the pack's label: "{shift} {lmb} in the pack sells". */
  packLegend?: string;
  sortPack(): void;
  outside(): void;
  /** What a pack slot does beyond the hand's own (the mock sells there itself). */
  packEach?: (store: string, i: number) => Partial<StackSlotOpts>;
}

export const SHOP_W = 176, SHOP_H = 227;

/** The foot of the upper part, over the pack's label at 132: what the keeper said stands in the three rows above it. */
const UPPER_FOOT = 128;

function askParts(b: Bench, a: AskPage, words: ShopWords): Node[] {
  const out: Node[] = [clayLine('ask.title', 8, 18, 160, a.title, 'ink')];
  // three lines at most, of whole sentences: what does not fit is left to the tooltip
  const kept = wholeSentences(a.said, 160, 3);
  const said = box(kept, 160, 3);
  out.push({
    id: 'ask.said', x: 8, y: 30, w: 160, h: Math.max(10, said.h), takes: kept !== a.said, read: { text: said.lines.map((l) => l.text).join(' ') },
    paint: (s) => { for (const l of said.lines) s.text(l.text, 0, l.y, 'ink.faded'); },
    ...(kept !== a.said ? { tip: (): Tip => ({ lines: [{ text: a.said, c: 'salt' }], delay: 0.4 }) } : {}),
  });
  // The rows follow one another on the rhythm of 8 between groups: the ask, what is carried, the pay with Give beside
  // it, then what to do. Pinned to fixed rows they left two bands of 25 empty clay between them.
  let y = 30 + Math.max(10, said.h) + 8;
  a.carry.slice(0, 2).forEach((c, i) => {
    // the one strip of a carried count, as the journal's Asked page draws it (A9b): its line and channel 18 tall, 4 clear
    out.push(...carryStrip(8, y, 160, c.line, c.have, c.need).map((n, k) => (k ? n : { ...n, id: `ask.carry.${i}` })));
    y += 22;
  });
  // Give stands on the pay's row at the right margin whenever the ask stands, disabled with its reason while too little
  // is carried: drawn only once it could be pressed, the hint "then Give" named a button that was nowhere.
  const shown = !!a.give || !!a.giveWhy;
  out.push(clayLine('ask.pay', 8, y + 2, shown ? 108 : 160, a.pay, a.payFaded ? 'ink.faded' : 'ink'));
  if (shown) {
    const give = a.give, why = a.giveWhy;
    out.push({
      ...button({ id: 'btn:give', x: 122, y, w: 46, h: 14, ramp: 'clay', label: words.give, disabled: !give, onPress: () => { if (give) { give(); b.after(); } } }),
      ...(why && !give ? { tip: (): Tip => ({ lines: why.map((text) => ({ text, c: 'salt' as const })), delay: 0.2 }) } : {}),
    });
  }
  y += 14 + 8;
  if (a.how) {
    const how = box(a.how, 160, Math.max(1, Math.floor((UPPER_FOOT - y) / 10)));
    out.push({ id: 'shop.legend', x: 8, y, w: 160, h: Math.max(10, how.h), read: { text: a.how }, paint: (s) => { for (const l of how.lines) s.text(l.text, 0, l.y, 'ink.faded'); } });
  }
  return out;
}

export function shopScreen(v: ShopView, ui: Ui): Node {
  const b = v.b, w = v.words;
  const purse: Node = {
    id: 'shop.purse', x: rightX(v.purse, 168), y: 6, w: measure(v.purse), h: 10, takes: true, read: { text: v.purse },
    paint: (s) => { s.text(v.purse, 0, 0, 'ink'); },
    // The mark is named where it is counted, so that the purse and every price can carry the mark alone.
    tip: () => v.purseTip(),
  };
  const tx0 = v.face ? 21 : 8;
  const titleTip: Node = { id: 'shop.name', x: v.face ? 8 : tx0, y: 5, w: Math.min(measure(v.title), 168 - tx0 - measure(v.purse) - 8) + 1 + tx0 - 8, h: 11, takes: true, tip: () => v.titleTip() };
  const asked = !!v.ask && v.tabs[v.tab]?.id === 'tab:asked';
  // The well shows four rows, so that the three rows under it hold what the keeper said whole: on one row it was cut
  // after a few words and could never be read.
  const upper = asked && v.ask ? askParts(b, v.ask, w) : [rowWell(b, ui, 'shop.well', 8, 18, 160, 4, v.rows, v.empty)];
  // Under the goods, what they said last, whole sentences in two rows: in ink while fresh, in ink.faded after; then the
  // legend of the well on a row of its own, 4 over the pack's label. Said in three rows in place of the legend, a line
  // of two rows left a band of 15 units bare over the pack, and the legend was never seen. On the Asked page the ask's
  // own lines fill these rows.
  const lines = (id: string, text: string, c: Colour): Node => {
    const kept = wholeSentences(text, 160, 2), bx = box(kept, 160, 2);
    return {
      id, x: 8, y: 96, w: 160, h: Math.max(10, bx.h), takes: kept !== text, read: { text: kept },
      paint: (s) => { for (const l of bx.lines) s.text(l.text, 0, l.y, c); },
      ...(kept !== text ? { tip: (): Tip => ({ lines: [{ text, c: 'salt' }], delay: 0.4 }) } : {}),
    };
  };
  const said = v.said ?? v.saidBefore;
  const under: Node[] = asked && v.ask ? [] : [
    ...(said ? [lines('shop.said', said, v.said ? 'ink' : 'ink.faded')] : []),
    clayLine('shop.legend', 8, 118, 160, v.legend, 'ink.faded'),
  ];
  // Selling is a press on the pack on every tab: its legend stands on the pack's label row, between the label and Sort.
  const packLegend: Node[] = v.packLegend ? [clayLine('shop.pack-legend', 8 + measure(w.pack) + 8, 132, 160 - measure(w.pack) - 8 - measure(w.sortPack) - 14, v.packLegend, 'ink.faded')] : [];
  const main: Node[] = [purse, titleTip, ...upper, ...under, ...packRows(b, 'clay', 132, 143, w, () => { b.ui.cue('press'); v.sortPack(); b.after(); }, v.packEach), ...packLegend];
  const win = place(ui, SHOP_W, SHOP_H);
  return overWorld(ui, win, [tabbedSlab({
    id: 'shop.slab', x: 0, y: 0, w: SHOP_W, h: SHOP_H, ramp: 'clay', title: v.title, titleIcon: v.face, titleRoom: measure(v.purse) + 8, kids: main,
    edge: 'left', tabs: v.tabs, chosen: v.tab, onTab: (i) => { v.onTab(i); ui.cue('tab'); ui.invalidate(); },
  })], {
    outside: () => { v.outside(); b.after(); },
  });
}
