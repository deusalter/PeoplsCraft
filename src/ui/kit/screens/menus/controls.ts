// Controls (section 6, Controls): a clay slab that shows every key as a drawn cap in two columns. A row is a button:
// pressed, it waits for the key (or mouse button) that is to do its work, cap by cap. Done is the menus' stone button.
import { GROUND } from '../../art/ground';
import { measure, rightX } from '../../font/measure';
import type { KeyEv, Node, Screen, Tip } from '../../node';
import type { Colour } from '../../palette';
import { button } from '../../parts/button';
import { ring } from '../../parts/common';
import { keycap } from '../../parts/keycap';
import { slab } from '../../parts/slab';
import { firstFocus, placeWindow } from '../books-common';

export type Mouse = 'left' | 'right' | 'middle';

/** A cap's label, or one of the three mouse buttons drawn as a mouse with that button pressed. */
export type Cap = string | { mouse: Mouse };

export interface Binding {
  caps: Cap[];
  does: string;
  /** Not to be changed: the number row and the key that leaves every window. */
  fixed?: boolean;
  /** Where the keys are shown and not changed: the keys as words, the row's tooltip under what it does. */
  tip?: string;
}

/** The row waiting for a key, and which of its caps it waits for. */
export interface Listen { side: 0 | 1; row: number; cap: number }

export interface ControlsWords {
  title: string; done: string;
  /** The words on a mouse button's cap, after its mark. */
  mouse: Record<Mouse, string>;
  /** Only where keys may be changed: */
  hint?: string; waitFor?(does: string): string; fixed?: string; shares?(does: string): string; change?: string;
}

export interface ControlsView {
  words: ControlsWords;
  /** The keys are shown and cannot be changed: a row is no button, and no cap carries a lock. */
  still?: boolean;
  left: Binding[];
  right: Binding[];
  over: 'ground' | 'world';
  listen: Listen | null;
  onListen(l: Listen | null): void;
  onSet(l: Listen, cap: Cap): void;
  onDone(): void;
  /** Where keys may be changed: the cap a key press makes, null for a key that cannot be bound. */
  capOf?(e: KeyEv): string | null;
  /** The key of the screen's opening, so that each opening gives Done the focus again. */
  opening?: number;
}

const ROW = 16, ROWS_Y = 20, PAD = 8, GAP = 12, AFTER_CAP = 6;

const MOUSE_BUTTONS: Mouse[] = ['left', 'middle', 'right'];
/**
 * A mouse button's label on its cap: the mouse with that button filled, then its word, both in ink. Drawn as a grey
 * mouse and a grey word with no cap round them, the three mouse rows looked disabled beside the keys.
 */
const MOUSE_MARK: Record<Mouse, string> = { left: '{lmb}', right: '{rmb}', middle: '{mmb}' };

/** The words each mouse button's cap carries after its mark, set by the screen being built. */
let mouseWords: Record<Mouse, string> = { left: '', right: '', middle: '' };

/** The label a cap carries. */
const label = (c: Cap) => (typeof c === 'string' ? c : `${MOUSE_MARK[c.mouse]} ${mouseWords[c.mouse]}`);

/** The least width a cap needs: its label plus 6, and 7 more for the lock of a key that cannot be changed. */
function capW(c: Cap, fixed = false): number { return measure(label(c)) + 6 + (fixed ? 7 : 0); }

/**
 * The one width of a row's run of caps on this screen, so that every cap stands left-aligned at the same width and the
 * words after them start in one column: the widest single cap, or a run of several caps (Move) at the width of its
 * widest, sharing outline columns, whichever is more. Caps each as wide as their label left the column ragged.
 */
function runW(rows: Binding[]): number {
  return Math.max(...rows.map((b) => b.caps.length === 1 ? capW(b.caps[0], b.fixed) : b.caps.length * Math.max(...b.caps.map((c) => capW(c, b.fixed))) - (b.caps.length - 1)));
}

/** The width of each of `n` caps sharing outline columns so that together they are `run` wide. */
const eachW = (run: number, n: number) => Math.floor((run + n - 1) / n);

function same(a: Cap, b: Cap): boolean {
  return typeof a === 'string' ? typeof b === 'string' && a === b : typeof b !== 'string' && a.mouse === b.mouse;
}


interface Column { rows: Binding[]; x: number; run: number; textX: number; w: number }

function column(rows: Binding[], x: number, run: number): Column {
  const textX = run + AFTER_CAP;
  return { rows, x, run, textX, w: textX + Math.max(...rows.map((b) => measure(b.does))) };
}

export const controlsScreen: Screen<ControlsView> = (v, ui) => {
  firstFocus(ui, 'controls:' + (v.opening ?? 0), 'btn:done');
  mouseWords = v.words.mouse;
  const wd = v.words, still = !!v.still;
  const run = runW([...v.left, ...v.right]);
  const left = column(v.left, PAD, run);
  const right = column(v.right, PAD + left.w + GAP, run);
  const W = Math.max(216, right.x + right.w + PAD);
  const rowsH = Math.max(v.left.length, v.right.length) * ROW;
  const doneY = ROWS_Y + rowsH + 6;
  const H = doneY + 16 + 8;
  const all = [...v.left, ...v.right];
  const clashes = (b: Binding) => all.filter((o) => o !== b && o.caps.some((c) => b.caps.some((d) => same(c, d))));
  /** Gives the waiting cap its key and waits for the row's next cap, or stops after its last. */
  const put = (cap: Cap) => {
    const l = v.listen;
    if (!l) return;
    v.onSet(l, cap);
    v.onListen(l.cap + 1 < (l.side ? v.right : v.left)[l.row].caps.length ? { ...l, cap: l.cap + 1 } : null);
    ui.cue('press');
    ui.invalidate();
  };

  const rowNode = (col: Column, side: 0 | 1, i: number): Node => {
    const b = col.rows[i];
    const y = ROWS_Y + i * ROW;
    const listening = v.listen && v.listen.side === side && v.listen.row === i ? v.listen : null;
    const clash = clashes(b);
    const kids: Node[] = [];
    let at = 2;
    const cw = eachW(col.run, b.caps.length);
    b.caps.forEach((c, k) => {
      // The cap being waited for reads "?" until a key is pressed.
      const shown: Cap = listening && listening.cap === k ? '?' : c;
      kids.push(keycap({ x: at, y: 1, label: label(shown), w: cw, locked: b.fixed && !still }));
      at += cw - 1;
    });
    // A key that cannot be changed is told by the lock on its cap; what it does stays in ink, as every other row's.
    const doesC: Colour = clash.length && !still ? 'blood.dk' : 'ink';
    const tip = (): Tip | null => {
      if (still) return b.tip ? { lines: [{ text: b.does, c: 'salt' }, { text: b.tip, c: 'root.4' }], delay: 0.4 } : null;
      if (listening) return null;
      if (b.fixed) return { lines: [{ text: b.does, c: 'salt' }, { text: wd.fixed ?? '', c: 'root.4' }], delay: 0.4 };
      const lines = [{ text: b.does, c: 'salt' as Colour }];
      for (const o of clash) lines.push({ text: wd.shares?.(o.does) ?? '', c: 'blood.lt' });
      lines.push({ text: wd.change ?? '', c: 'root.4' });
      return { lines, delay: 0.4 };
    };
    if (still) {
      return {
        id: 'ctl.' + side + '.' + i, x: col.x - 2, y, w: col.w + 4, h: ROW, read: { text: b.does }, takes: !!b.tip, tip,
        paint: (s) => { s.text(b.does, col.textX + 2, 3, doesC); }, kids,
      };
    }
    return {
      id: 'ctl.' + side + '.' + i, x: col.x - 2, y, w: col.w + 4, h: ROW, read: { text: b.does },
      takes: true, focus: !b.fixed,
      paint: (s, live) => {
        if (listening) { s.fill(0, 0, col.w + 4, ROW, 'clay.lt'); ring(s, 0, 0, col.w + 4, ROW, 'ink'); }
        else if (live.hover && !b.fixed) s.fill(0, 0, col.w + 4, ROW, 'clay.lt');
        if (live.focus && !listening) ring(s, 0, 0, col.w + 4, ROW, 'salt');
        s.text(b.does, col.textX + 2, 3, doesC);
      },
      tip,
      kids,
      on: b.fixed ? undefined : {
        down: (e) => {
          if (listening) { put({ mouse: MOUSE_BUTTONS[e.button] ?? 'left' }); return; }
          v.onListen({ side, row: i, cap: 0 });
          ui.cue('press');
          ui.invalidate();
        },
        key: (e) => {
          if (listening || e.key !== 'Enter') return;
          v.onListen({ side, row: i, cap: 0 });
          ui.invalidate();
          return true;
        },
      },
    };
  };

  const kids: Node[] = [];
  v.left.forEach((_, i) => kids.push(rowNode(left, 0, i)));
  v.right.forEach((_, i) => kids.push(rowNode(right, 1, i)));
  const l = v.listen;
  const hint = still ? '' : l ? wd.waitFor?.((l.side ? v.right : v.left)[l.row].does) ?? '' : wd.hint ?? '';
  if (hint) kids.push({ x: 0, y: 6, w: W - PAD, h: 10, paint: (s) => { s.text(hint, rightX(hint, W - PAD - 1), 0, 'ink.faded'); } });
  kids.push(button({ id: 'btn:done', x: Math.floor((W - 200) / 2), y: doneY, w: 200, h: 16, ramp: 'clay', label: wd.done, onPress: v.onDone }));
  const at = placeWindow(ui, W, H);
  return {
    id: 'controls', x: 0, y: 0, w: ui.w, h: ui.h,
    paint: (s) => { if (v.over === 'ground') s.tile(GROUND, 0, 0, ui.w, ui.h); else s.wash(0, 0, ui.w, ui.h, 'root.0', 2); },
    kids: [slab({ id: 'ctl.slab', x: at.x, y: at.y, w: W, h: H, ramp: 'clay', title: wd.title, kids })],
    on: {
      key: (e) => {
        if (v.listen && !still) {
          // While a row waits, every key is for it; Esc leaves it as it was.
          if (e.key === 'Escape') { v.onListen(null); ui.invalidate(); return true; }
          const cap = v.capOf?.(e) ?? null;
          if (cap) put(cap);
          return true;
        }
        if (e.key === 'Escape') { v.onDone(); return true; }
      },
    },
  };
};
