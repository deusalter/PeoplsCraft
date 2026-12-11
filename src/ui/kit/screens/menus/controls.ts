// Controls (section 6, Controls): a clay slab that shows every key as a drawn cap in two columns. A row is a button:
// pressed, it waits for the key (or mouse button) that is to do its work, cap by cap. Done is the menus' stone button.
import { GROUND } from '../../art/ground';
import { SMALL } from '../../font/face';
import { centreX, measure, rightX } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { KeyEv, Node, Screen, Tip } from '../../node';
import type { Colour } from '../../palette';
import { button } from '../../parts/button';
import { ring, sunk } from '../../parts/common';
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

export interface ControlsCategoryTab {
  readonly id: string;
  readonly label: string;
  readonly count?: number;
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
  /** Optional move-list category pills shown along the top of the slab. */
  categories?: readonly ControlsCategoryTab[];
  activeCategory?: string;
  onCategory?(id: string): void;
  /** Default move-list footer line shown when no binding row is hovered. */
  categoryBanner?: string;
}

const ROW = 16, LEGACY_ROWS_Y = 20, CAT_ROWS_Y = 39, PAD = 8, GAP = 12, AFTER_CAP = 6;
const CAT_Y = 20, CAT_H = 14, CAT_GAP = 4, DETAIL_H = 24;

function smallSafe(text: string): string {
  return text
    .replace(/\|/g, '/')
    .replace(/;/g, ',')
    .replace(/[Āā]/g, 'A')
    .replace(/[Īī]/g, 'I')
    .replace(/[Ūū]/g, 'U');
}

function cutSmall(text: string, maxW: number): string {
  const clean = smallSafe(text);
  if (measure(clean, SMALL) <= maxW) return clean;
  const dots = '...';
  const dotsW = measure(dots, SMALL);
  let out = clean;
  while (out.length > 0 && measure(out.trimEnd(), SMALL) + dotsW > maxW) out = out.slice(0, -1);
  return out.trimEnd().replace(/[,;:\s]+$/, '') + dots;
}

function wrapSmall(text: string, maxW: number, maxLines: number): string[] {
  const clean = smallSafe(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next, SMALL) <= maxW) {
      cur = next;
    } else {
      if (lines.length === maxLines - 1) {
        const rest = cur ? `${cur} ${words.slice(i).join(' ')}` : words.slice(i).join(' ');
        lines.push(cutSmall(rest, maxW));
        return lines;
      }
      if (cur) lines.push(cur);
      cur = measure(w, SMALL) <= maxW ? w : cutSmall(w, maxW);
    }
  }
  if (cur) lines.push(lines.length >= maxLines - 1 ? cutSmall(cur, maxW) : cur);
  return lines.slice(0, maxLines);
}

/** Hovered move-list detail line for the recessed footer strip. */
let hoveredDetail: { cat: string; text: string } | null = null;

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
  if (!rows.length) return 24;
  return Math.max(...rows.map((b) => b.caps.length === 1 ? capW(b.caps[0], b.fixed) : b.caps.length * Math.max(...b.caps.map((c) => capW(c, b.fixed))) - (b.caps.length - 1)));
}

/** The width of each of `n` caps sharing outline columns so that together they are `run` wide. */
const eachW = (run: number, n: number) => Math.floor((run + n - 1) / n);

function same(a: Cap, b: Cap): boolean {
  return typeof a === 'string' ? typeof b === 'string' && a === b : typeof b !== 'string' && a.mouse === b.mouse;
}


interface Column { rows: Binding[]; x: number; run: number; textX: number; w: number; textMaxW: number }

function column(rows: Binding[], x: number, run: number): Column {
  const textX = run + AFTER_CAP;
  const maxText = rows.length ? Math.max(...rows.map((b) => measure(b.does))) : 0;
  return { rows, x, run, textX, w: textX + maxText, textMaxW: maxText };
}

export const controlsScreen: Screen<ControlsView> = (v, ui) => {
  firstFocus(ui, 'controls:' + (v.opening ?? 0), 'btn:done');
  mouseWords = v.words.mouse;
  const wd = v.words, still = !!v.still;
  const cats = v.categories && v.categories.length > 0 ? v.categories : null;
  const hasCats = cats !== null;
  const activeCatId = hasCats ? (v.activeCategory ?? cats[0].id) : '';
  if (hoveredDetail && hoveredDetail.cat !== activeCatId) hoveredDetail = null;

  const all = [...v.left, ...v.right];
  const rawRun = runW(all);
  const natLeft = column(v.left, PAD, rawRun);
  const natRight = column(v.right, PAD + natLeft.w + GAP, rawRun);
  const rowsY = hasCats ? CAT_ROWS_Y : LEGACY_ROWS_Y;

  let W: number;
  let left: Column;
  let right: Column;
  if (hasCats) {
    const natW = natRight.x + natRight.w + PAD;
    W = Math.min(ui.w - 8, Math.max(292, Math.min(308, natW)));
    const maxColW = Math.floor((W - PAD * 2 - GAP) / 2);
    const colRun = Math.min(rawRun, Math.max(24, maxColW - AFTER_CAP - 40));
    const textMaxW = Math.max(40, maxColW - colRun - AFTER_CAP);
    left = { rows: v.left, x: PAD, run: colRun, textX: colRun + AFTER_CAP, w: maxColW, textMaxW };
    right = { rows: v.right, x: PAD + maxColW + GAP, run: colRun, textX: colRun + AFTER_CAP, w: maxColW, textMaxW };
  } else {
    left = natLeft;
    right = natRight;
    W = Math.max(216, right.x + right.w + PAD);
  }

  const rowsH = Math.max(v.left.length, v.right.length) * ROW;
  const detailY = hasCats ? Math.max(123, rowsY + rowsH + 4) : 0;
  const doneY = hasCats ? detailY + DETAIL_H + 6 : rowsY + rowsH + 6;
  const H = doneY + 16 + 8;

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
    const y = rowsY + i * ROW;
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
    const shownDoes = hasCats ? cut(b.does, col.textMaxW) : b.does;
    // A key that cannot be changed is told by the lock on its cap; what it does stays in ink, as every other row's.
    const doesC: Colour = clash.length && !still ? 'blood.dk' : 'ink';
    const detailText = b.tip ? `${b.does}: ${b.tip}` : b.does;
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
        id: 'ctl.' + side + '.' + i, x: col.x - 2, y, w: col.w + 4, h: ROW, read: { text: b.does }, takes: !!b.tip || hasCats, tip,
        paint: (s, live) => {
          if (hasCats && live.hover) s.fill(0, 0, col.w + 4, ROW, 'clay.lt');
          s.text(shownDoes, col.textX + 2, 3, doesC);
        },
        kids,
        on: hasCats ? {
          enter: () => { hoveredDetail = { cat: activeCatId, text: detailText }; ui.invalidate(); },
          leave: () => { if (hoveredDetail?.text === detailText) { hoveredDetail = null; ui.invalidate(); } },
        } : undefined,
      };
    }
    return {
      id: 'ctl.' + side + '.' + i, x: col.x - 2, y, w: col.w + 4, h: ROW, read: { text: b.does },
      takes: true, focus: !b.fixed,
      paint: (s, live) => {
        if (listening) { s.fill(0, 0, col.w + 4, ROW, 'clay.lt'); ring(s, 0, 0, col.w + 4, ROW, 'ink'); }
        else if (live.hover && !b.fixed) s.fill(0, 0, col.w + 4, ROW, 'clay.lt');
        if (live.focus && !listening) ring(s, 0, 0, col.w + 4, ROW, 'salt');
        s.text(shownDoes, col.textX + 2, 3, doesC);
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
  if (hasCats) {
    const innerW = W - PAD * 2;
    const baseW = Math.floor((innerW - CAT_GAP * (cats.length - 1)) / cats.length);
    cats.forEach((c, idx) => {
      const px = PAD + idx * (baseW + CAT_GAP);
      const pw = idx === cats.length - 1 ? W - PAD - px : baseW;
      const active = c.id === activeCatId;
      const rawLabel = c.count !== undefined ? `${c.label} (${c.count})` : c.label;
      const shownLabel = cutSmall(rawLabel, pw - 6);
      const choose = () => {
        if (active) return;
        hoveredDetail = null;
        v.onCategory?.(c.id);
        ui.cue('tab');
        ui.invalidate();
      };
      kids.push({
        id: 'ctl.cat.' + c.id,
        x: px, y: CAT_Y, w: pw, h: CAT_H,
        takes: true, focus: true,
        read: { label: rawLabel, on: active },
        paint: (s, live) => {
          if (active) {
            s.fill(0, 0, pw, CAT_H, 'clay.lt');
            ring(s, 0, 0, pw, CAT_H, 'ink');
            s.fill(1, 1, pw - 2, 1, 'salt');
          } else {
            s.fill(0, 0, pw, CAT_H, live.hover ? 'clay.face' : 'clay.sh');
            ring(s, 0, 0, pw, CAT_H, live.hover ? 'clay.dk' : 'clay.pit');
          }
          if (live.focus) ring(s, 0, 0, pw, CAT_H, 'salt');
          const tx = centreX(shownLabel, 0, pw, SMALL);
          s.text(shownLabel, tx, 4, active || live.hover ? 'ink' : 'ink.faded', false, SMALL);
        },
        on: {
          click: choose,
          key: (e) => {
            if (e.key === 'Enter' || e.key === ' ') { choose(); return true; }
          },
        },
      });
    });
  }

  v.left.forEach((_, i) => kids.push(rowNode(left, 0, i)));
  v.right.forEach((_, i) => kids.push(rowNode(right, 1, i)));

  if (hasCats) {
    const detailW = W - PAD * 2;
    const isHovered = hoveredDetail !== null && hoveredDetail.cat === activeCatId;
    const activeText = isHovered ? hoveredDetail!.text : (v.categoryBanner ?? '');
    const lines = wrapSmall(activeText, detailW - 10, 2);
    kids.push({
      id: 'ctl.detail',
      x: PAD, y: detailY, w: detailW, h: DETAIL_H,
      read: { text: activeText },
      paint: (s) => {
        sunk(s, 0, 0, detailW, DETAIL_H, 'clay', 'clay.lt');
        const col: Colour = isHovered ? 'ink' : 'ink.faded';
        if (lines.length === 1) {
          s.text(lines[0], 5, 9, col, false, SMALL);
        } else if (lines.length >= 2) {
          s.text(lines[0], 5, 4, col, false, SMALL);
          s.text(lines[1], 5, 13, col, false, SMALL);
        }
      },
    });
  }

  const l = v.listen;
  const hint = still ? '' : l ? wd.waitFor?.((l.side ? v.right : v.left)[l.row].does) ?? '' : wd.hint ?? '';
  if (hint) kids.push({ x: 0, y: 6, w: W - PAD, h: 10, paint: (s) => { s.text(hint, rightX(hint, W - PAD - 1), 0, 'ink.faded'); } });
  const doneW = hasCats ? Math.min(200, W - 24) : 200;
  kids.push(button({ id: 'btn:done', x: Math.floor((W - doneW) / 2), y: doneY, w: doneW, h: 16, ramp: 'clay', label: wd.done, onPress: v.onDone }));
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
        if (hasCats && !v.listen) {
          const idx = Math.max(0, cats.findIndex((c) => c.id === activeCatId));
          if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') {
            hoveredDetail = null;
            v.onCategory?.(cats[(idx + cats.length - 1) % cats.length].id);
            ui.cue('tab');
            return true;
          }
          if (e.key === 'e' || e.key === 'E' || e.key === 'ArrowRight') {
            hoveredDetail = null;
            v.onCategory?.(cats[(idx + 1) % cats.length].id);
            ui.cue('tab');
            return true;
          }
        }
        if (e.key === 'Escape') { v.onDone(); return true; }
      },
    },
  };
};
