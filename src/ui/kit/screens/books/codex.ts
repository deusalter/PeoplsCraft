// Known, the codex and bestiary (section 6, Codex and bestiary; docs/ui/WIRING.md 3.3): what the crew has met, shared by
// everyone on the server. The left page is a grid of entries sunk in the page; the right tells the chosen one, step by
// step of what is known. The view carries every word; the screen only lays it out.
import { SLOT } from '../../art/slot';
import { SMALL } from '../../font/face';
import { centreX, measure, rightX } from '../../font/measure';
import { box, cut } from '../../font/wrap';
import type { KeyEv, Live, Node, Screen, Tip, Ui } from '../../node';
import type { Colour } from '../../palette';
import { type Section as BookSection, BOOK_H, BOOK_TABS, BOOK_W, PAGE_BOTTOM, PAGE_TEXT, book, pageHeading } from '../../parts/book';
import { ring, sunk } from '../../parts/common';
import { centred } from '../../scale';
import type { Surface } from '../../surface';
import { firstFocus, inkLine } from '../books-common';

/** A fact of an entry: "Found: anywhere", a label in grey and its value in ink or its own colour. */
export interface KnownFact { label: string; text: string; c?: Colour }
/** A thing of the world on a page: its icon in a slot, its name and more for a tooltip. */
export interface KnownThing { icon: string; tip: Tip }
export interface KnownEntry {
  key: string;
  name: string;
  icon: string;
  seen: boolean;
  /** Whose word its name is, as a sentence; null where the name is the plain word. */
  word: string | null;
  facts: KnownFact[];
  /** What it leaves, shown as the thing in a slot under the facts, with its label. */
  drop: { label: string; thing: KnownThing } | null;
  /** Grids of things on the page ("Used in", "Made from"): a title over up to two lines of slots. */
  grids: { title: string; things: KnownThing[] }[];
  /** The steps known, a paragraph each, in their order. */
  steps: string[];
  /** "Two more to learn", faded, while any step is not known. */
  more: string | null;
  /** Lines after the steps, faded: what a creature yields to and turns. */
  notes: string[];
  /** Not yet met but seen by someone in the crew: one line of where, on its page. */
  hint: string | null;
}
export interface KnownSpread { id: string; heading: string; tally: string; blurb: string; entries: KnownEntry[] }
export interface KnownSection { key: string; name: string; icon: string; spreads: KnownSpread[] }
export interface KnownWords { notMet: string; notFound: string; moreAbove: string; moreBelow: string }

export interface KnownView {
  sections: KnownSection[];
  section: number;
  spread: number;
  chosen: number;
  words: KnownWords;
  onSection(i: number): void;
  onSpread(i: number): void;
  /** A page arrow that crosses into another section: to its spread `spread`. */
  onTurn(section: number, spread: number): void;
  onChoose(i: number): void;
  /** The kit page's own close; the game leaves it out and K or Esc closes the window by the host. */
  onClose?(): void;
}

const PW = 126, COLS = 7, CELLS = 49;
/** The picture well: a parchment hollow sunk in the page, the 16 by 16 picture in its middle. */
const WELL = 24;
/** A short chapter, eight entries or fewer, is a list of two columns: a slot and the name beside it. */
const SHORT = 8;
const layoutFor = (n: number) => (n <= SHORT ? { cols: 2, dx: 63, dy: 20 } : { cols: COLS, dx: 18, dy: 18 });

/**
 * An entry slot sunk in the page (X3): the clay slot with a floor of `clay.sh`, `clay.face` under the pointer. A kind
 * not yet seen shows its flat mask in `clay.dk`, a hollow below the floor, as any missing thing in a slot is drawn.
 */
function paintEntry(s: Surface, e: KnownEntry | undefined, live: Live, chosen: boolean): void {
  s.nine(SLOT, 0, 0, 18, 18, 'clay');
  const hot = !!e && live.hover;
  s.fill(1, 1, 16, 16, hot ? 'clay.face' : 'clay.sh');
  if (!e) return;
  if (live.focus && !chosen) ring(s, 1, 1, 16, 16, 'salt');
  if (e.seen) s.icon(e.icon, 1, 1);
  else s.silhouette(e.icon, 1, 1, 'clay.dk', 'clay.dk');
}

/** A small arrow head in ink on the page, 9 wide and 5 tall, pointing up (-1) or down (1): it steps the steps by a row. */
function pageArrow(id: string, x: number, y: number, d: -1 | 1, says: string, onPress: () => void): Node {
  return {
    id, x, y, w: 11, h: 10, takes: true, focus: true,
    tip: (live) => (live.hover ? { lines: [{ text: says, c: 'salt' }], delay: 0.4 } : null),
    on: { click: () => onPress() },
    paint: (s, live) => {
      if (live.hover || live.focus) s.fill(0, 0, 11, 10, 'clay.face');
      for (let k = 0; k < 5; k++) { const w = d > 0 ? 9 - k * 2 : 1 + k * 2; s.fill(1 + (9 - w) / 2, 2 + k, w, 1, 'ink'); }
    },
  };
}

/**
 * The steps known as paragraphs to the page's foot, then the line of how many are left, then the notes, faded. What
 * does not fit runs on below and is wheeled up by rows, or stepped by the two small arrows at the page's right edge:
 * cut at the foot with `…`, an entry lost the end of a step and every step after it.
 */
function steps(e: KnownEntry, top: number, ui: Ui, w: KnownWords): Node[] {
  const H = PAGE_BOTTOM - PAGE_TEXT.top - top;
  const lines: { text: string; y: number; c: Colour }[] = [];
  let y = 0;
  const para = (t: string, c: Colour, gap: number) => {
    y += y ? gap : 0;
    const b = box(t, PW - 14);
    for (const l of b.lines) lines.push({ text: l.text, y: y + l.y, c });
    y += b.h;
  };
  // a step to a paragraph, 3 apart, so that what was learned at each step reads as its own
  for (const t of e.steps) para(t, 'ink', 3);
  if (e.more) para(e.more, 'ink.faded', 4);
  for (const n of e.notes) para(n, 'ink.faded', e.notes[0] === n ? 4 : 0);
  if (y <= H) return [{ x: 0, y: top, w: PW, h: H, paint: (s) => { for (const l of lines) s.text(l.text, 0, l.y, l.c); } }];
  // run on a line at a time, the line at the top whole, the last line ending at or above the foot
  const rows = Math.floor(H / 10), view = rows * 10, sid = `cx.steps.${e.name}`;
  let maxTop = 0;
  while (maxTop < lines.length - 1 && y - lines[maxTop].y > view) maxTop++;
  const at = Math.min(maxTop, Math.max(0, ui.scroll(sid)));
  const set = (v: number) => { ui.setScroll(sid, Math.min(maxTop, Math.max(0, v))); ui.invalidate(); };
  const off = lines[at].y;
  return [
    {
      id: 'cx.steps', x: 0, y: top, w: PW - 14, h: view, clip: true, takes: true,
      on: { wheel: (ev) => { set(at + (ev.notches > 0 ? 1 : -1)); return true; } },
      paint: (s) => { for (const l of lines) { const ly = l.y - off; if (ly >= 0 && ly + 10 <= view) s.text(l.text, 0, ly, l.c); } },
    },
    ...(at > 0 ? [pageArrow('cx.steps.up', PW - 11, top, -1, w.moreAbove, () => set(at - 1))] : []),
    ...(at < maxTop ? [pageArrow('cx.steps.down', PW - 11, top + view - 10, 1, w.moreBelow, () => set(at + 1))] : []),
  ];
}

/** Cells of a page's grid of things: seven to a line, two lines at most. */
const GRID_COLS = 7, GRID_LINES = 2;
const gridH = (n: number) => Math.min(GRID_LINES, Math.ceil(n / GRID_COLS)) * 18;

/**
 * Things on a page as a grid of slots with no gap, seven to a line and wrapping, each with its tooltip. Past two lines
 * the last cell says how many more in the small face ("+5") and names them in its tooltip.
 */
function slotGrid(y: number, things: KnownThing[]): Node[] {
  const room = GRID_COLS * GRID_LINES;
  const over = things.length > room;
  const shown = over ? things.slice(0, room - 1) : things;
  const cell = (i: number) => ({ x: (i % GRID_COLS) * 18, y: y + Math.floor(i / GRID_COLS) * 18, w: 18, h: 18, takes: true });
  const floor = (s: Surface, live: Live) => { s.nine(SLOT, 0, 0, 18, 18, 'clay'); s.fill(1, 1, 16, 16, live.hover ? 'clay.face' : 'clay.sh'); };
  const out: Node[] = shown.map((t, i) => ({ ...cell(i), tip: () => t.tip, paint: (s: Surface, live: Live) => { floor(s, live); s.icon(t.icon, 1, 1); } }));
  if (over) {
    const rest = things.slice(room - 1);
    const label = `+${rest.length}`;
    out.push({
      ...cell(room - 1),
      tip: () => ({ lines: rest.slice(0, 8).map((t) => ({ text: t.tip.lines[0]?.text ?? '', c: 'root.4' as const })) }),
      paint: (s: Surface, live: Live) => { floor(s, live); s.text(label, centreX(label, 1, 16, SMALL), 7, 'ink', false, SMALL); },
    });
  }
  return out;
}

/** The height the steps, the line of how many are left and the notes take on the page. */
function stepsH(e: KnownEntry): number {
  let y = 0;
  for (const t of e.steps) y += (y ? 3 : 0) + box(t, PW, 99).h;
  if (e.more) y += (y ? 4 : 0) + 10;
  for (const n of e.notes) y += box(n, PW, 99).h;
  return y;
}

/**
 * The right page (X5 to X9; E5 to E10): the name, whose word it is, the picture well with the facts beside it, what it
 * leaves in a slot, grids of things, and the steps at the page's full width to its foot.
 */
function rightPage(e: KnownEntry | undefined, creature: boolean, w: KnownWords, ui: Ui): Node[] {
  if (!e) return [];
  const kids: Node[] = [];
  const known = e.seen;
  kids.push(inkLine(0, 0, PW, known ? e.name : creature ? w.notMet : w.notFound, known ? 'ink' : 'ink.faded'));
  let y = 12;
  if (known && e.word) {
    const b = box(e.word, PW, 2);
    kids.push({ x: 0, y: 10, w: PW, h: b.h, paint: (s) => { for (const l of b.lines) s.text(l.text, 0, l.y, 'ink.faded'); } });
    y = 10 + b.h + 2;
  }
  kids.push({
    x: 0, y, w: WELL, h: WELL,
    paint: (s) => {
      sunk(s, 0, 0, WELL, WELL, 'clay', 'clay.face');
      s.fill(0, 0, WELL - 1, 1, 'clay.dk'); s.fill(0, 1, 1, WELL - 2, 'clay.dk');
      if (known) s.icon(e.icon, 4, 4); else s.silhouette(e.icon, 4, 4, 'clay.sh', 'clay.sh');
    },
  });
  let fy = 0;
  if (known) {
    const FX = WELL + 4, FW = PW - FX;
    for (const f of e.facts.slice(0, 3)) {
      const label = `${f.label}: `, lw = measure(label);
      const value = cut(f.text, FW - lw);
      const at = fy;
      kids.push({ x: FX, y: y + at, w: FW, h: 10, paint: (s) => { s.text(label, 0, 0, 'ink.faded'); s.text(value, lw, 0, f.c ?? 'ink'); } });
      fy += 10;
    }
  }
  y += Math.max(WELL, fy) + 4;
  if (!known && e.hint) kids.push(inkLine(0, y, PW, e.hint, 'ink.faded'));
  // What it leaves stands in a slot only where the steps still fit whole under it: a slot that cut the last thing
  // learned off cost more than it gave.
  const H = PAGE_BOTTOM - PAGE_TEXT.top;
  if (known && e.drop && y + 11 + 18 + 4 + stepsH(e) <= H) {
    kids.push(inkLine(0, y, PW, e.drop.label, 'ink.faded'));
    y += 11;
    kids.push(...slotGrid(y, [e.drop.thing]));
    y += 18 + 4;
  }
  if (known) {
    for (const g of e.grids) {
      kids.push(inkLine(0, y, PW, g.title, 'ink.faded'));
      y += 11;
      if (g.things.length) { kids.push(...slotGrid(y, g.things)); y += gridH(g.things.length) + 4; } else y += 3;
    }
    kids.push(...steps(e, y, ui, w));
  }
  return kids;
}

export const knownScreen: Screen<KnownView> = (v, ui) => {
  const sec = v.sections[v.section];
  const sp = sec.spreads[v.spread];
  const creature = sec.key === 'creatures';
  const entries = sp.entries.slice(0, CELLS);
  firstFocus(ui, 'codex', null);
  const left: Node[] = [{ ...pageHeading({ x: 0, y: 0, w: PW, text: cut(sp.heading, PW) }), id: sp.id }];
  // How many are known stands at the heading's right, where it fits beside the heading with 6 to spare.
  if (measure(sp.heading) + 6 + measure(sp.tally) <= PW) {
    left.push({ x: 0, y: 0, w: PW, h: 10, paint: (s) => { s.text(sp.tally, rightX(sp.tally, PW - 1), 0, 'ink.faded'); } });
  }
  const L = layoutFor(entries.length), cols = L.cols;
  const rows = Math.max(1, Math.ceil(entries.length / cols));
  const listed = entries.length <= SHORT;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const name = e.seen ? cut(e.name, L.dx - 21 - 2) : '?';
    left.push({
      id: ['cx', 'entry', i].join('.'), x: (i % cols) * L.dx, y: 14 + Math.floor(i / cols) * L.dy, w: listed ? L.dx - 2 : 18, h: 18,
      takes: true, focus: true,
      on: { down: () => v.onChoose(i) },
      tip: () => ({ lines: [{ text: e.seen ? e.name : creature ? v.words.notMet : v.words.notFound, c: e.seen ? 'salt' : 'root.4' }] }),
      paint: (s, live) => {
        paintEntry(s, e, live, i === v.chosen);
        if (listed) s.text(name, 21, 4, e.seen ? 'ink' : 'ink.faded');
      },
    });
  }
  // The chosen cell: a frame of ember 2 deep standing a unit out of the cell, drawn over its neighbours' edges.
  if (v.chosen >= 0 && v.chosen < entries.length) {
    const cx = (v.chosen % cols) * L.dx, cy = 14 + Math.floor(v.chosen / cols) * L.dy;
    left.push({ x: cx - 1, y: cy - 1, w: 20, h: 20, paint: (s) => { ring(s, 0, 0, 20, 20, 'ember'); ring(s, 1, 1, 18, 18, 'ember'); } });
  }
  const blurb = box(sp.blurb, PW, 2);
  left.push({ x: 0, y: 14 + (rows - 1) * L.dy + 18 + (listed ? 6 : 4), w: PW, h: blurb.h, paint: (s) => { for (const l of blurb.lines) s.text(l.text, 0, l.y, 'ink'); } });
  // Page numbers run on through the sections' spreads.
  let before = 0;
  for (let k = 0; k < v.section; k++) before += v.sections[k].spreads.length;
  const page = (before + v.spread) * 2 + 1;
  const at = centred(ui.w, ui.h, BOOK_W, BOOK_H);
  // The arrows lead on through the sections as the page numbers do: back from a section's first spread is the last
  // spread of the one before.
  const back = v.spread > 0 ? () => { ui.cue('page'); v.onSpread(v.spread - 1); }
    : v.section > 0 ? () => { ui.cue('page'); v.onTurn(v.section - 1, v.sections[v.section - 1].spreads.length - 1); } : undefined;
  const on = v.spread < sec.spreads.length - 1 ? () => { ui.cue('page'); v.onSpread(v.spread + 1); }
    : v.section < v.sections.length - 1 ? () => { ui.cue('page'); v.onTurn(v.section + 1, 0); } : undefined;
  const tabs: BookSection[] = v.sections.map((s) => ({ id: ['cx', 'rb', s.key].join('.'), name: s.name, icon: s.icon }));
  const bk = book({
    id: 'cx.book', x: at.x, y: Math.max(at.y, BOOK_TABS + 3), sections: tabs, chosen: v.section,
    onSection: (i) => { ui.cue('page'); v.onSection(i); },
    pages: [page, page + 1],
    prev: back, next: on,
    left, right: rightPage(entries[v.chosen], creature, v.words, ui),
  });
  const move = (d: number) => {
    if (!entries.length) return;
    const j = Math.min(entries.length - 1, Math.max(0, v.chosen + d));
    v.onChoose(j);
    ui.focusOn(['cx', 'entry', j].join('.'), true);
  };
  return {
    id: 'codex', x: 0, y: 0, w: ui.w, h: ui.h,
    paint: (s) => s.wash(0, 0, ui.w, ui.h, 'root.0', 2),
    kids: [bk],
    on: {
      key: (e: KeyEv) => {
        if (e.key === 'Escape' && v.onClose) { v.onClose(); return true; }
        if (e.key >= '1' && e.key <= String(v.sections.length)) { v.onSection(Number(e.key) - 1); return true; }
        if (e.key === 'PageUp' && back) { back(); return true; }
        if (e.key === 'PageDown' && on) { on(); return true; }
        const d: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
        if (d[e.key] !== undefined) { move(d[e.key]); return true; }
      },
    },
  };
};
