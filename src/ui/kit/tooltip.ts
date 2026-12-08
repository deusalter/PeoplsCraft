import { FRAMED_PLATE, NAMED_PLATE } from './art/slab';
import { TEXT } from './font/face';
import { measure } from './font/measure';
import { wrap } from './font/wrap';
import type { Tip, TipLine } from './node';
import type { Surface } from './surface';

/** Lines wrap at this width (5.12). */
export const TIP_WRAP = 180;

export interface TipBox { lines: TipLine[]; w: number; h: number; named: boolean }

/** A rule's unit and the gap of 3 under it. */
const RULE_H = 4;

/**
 * A line too wide for the tip breaks after its last comma that leaves the head fitting, so that a line of two clauses
 * reads as two ("2.6 attacks per second," over "239 damage per second"); wrapped at the width, "per second" stood
 * alone on its row. A number line such as "2.6" has no sentence's stop, so the test is a stop followed by a space or
 * the end. With no such comma it wraps at the width.
 */
function tipWrap(text: string): string[] {
  if (measure(text) <= TIP_WRAP) return [text];
  // prose (a telling, a note) wraps at the width: broken at its commas it ran ragged
  if (/[.!?](\s|$)/.test(text)) return wrap(text, TIP_WRAP).map((w) => w.text);
  for (let c = text.lastIndexOf(', '); c > 0; c = text.lastIndexOf(', ', c - 1)) {
    const head = text.slice(0, c + 1);
    if (measure(head) <= TIP_WRAP) return [head, ...tipWrap(text.slice(c + 2))];
  }
  return wrap(text, TIP_WRAP).map((w) => w.text);
}

/**
 * Wraps a tip's lines and measures its plate: the widest line plus 10, 10 to the line plus 7, 2 more after the first,
 * 4 more for each rule. Lines kept for a held Shift are left out unless `shift`, and those for no Shift while it is held.
 */
export function tipBox(tip: Tip, shift = false): TipBox {
  const lines: TipLine[] = [];
  for (const l of tip.lines) {
    if (l.shift && (l.shift === 'held') !== shift) continue;
    tipWrap(l.text).forEach((t, i) => lines.push({ text: t, c: l.c, rule: i === 0 && l.rule }));
  }
  const named = !!tip.named;
  const widest = lines.reduce((m, l) => Math.max(m, measure(l.text)), 0);
  const extra = named ? 2 : 0;
  const rules = lines.filter((l, i) => i > 0 && l.rule).length * RULE_H;
  return { lines, named, w: widest + 10 + extra, h: lines.length * TEXT.height + 7 + (lines.length > 1 ? 2 : 0) + extra + rules };
}

/** Where the tip stands for a pointer at px, py (7, tooltip placement). */
export function placeTip(b: TipBox, px: number, py: number, screenW: number, screenH: number): { x: number; y: number } {
  let x = px + 10;
  if (x + b.w > screenW - 2) x = px - 6 - b.w;
  x = Math.max(2, x);
  let y = py - 4;
  // A tip whose bottom would come within 4 of the screen's foot stands above the pointer, its bottom 6 over it: held
  // inside from below, it ran down to the edge and lay over the slot pointed at. Where there is no room above either,
  // it is held 2 inside from below.
  if (y + b.h > screenH - 4) { const up = py - 6 - b.h; y = up >= 2 ? up : screenH - 2 - b.h; }
  y = Math.max(2, y);
  return { x, y };
}

/** Where a tip with a `place` stands against the part at `r`; null where the screen has no room there. */
export function placeTipBy(b: TipBox, place: 'above' | 'left', r: { x: number; y: number; w: number; h: number }, screenW: number, screenH: number, rowEnd?: number): { x: number; y: number } | null {
  if (place === 'above') {
    const y = r.y - 2 - b.h;
    if (y >= 2) return { x: Math.max(2, Math.min(screenW - 2 - b.w, r.x)), y };
    if (rowEnd === undefined) return null;
    const x = r.x + rowEnd + 2;
    return x + b.w <= screenW - 2 ? { x, y: Math.max(2, r.y) } : null;
  }
  const x = r.x - 2 - b.w;
  if (x >= 2) return { x, y: Math.max(2, Math.min(screenH - 2 - b.h, r.y)) };
  // no room at the left (the narrow pack's grid stands at the slab's left): under the part, from its left
  const y = r.y + r.h + 2;
  return y + b.h <= screenH - 2 ? { x: Math.max(2, Math.min(screenW - 2 - b.w, r.x)), y } : null;
}

export function paintTip(s: Surface, tip: Tip, b: TipBox, x: number, y: number): void {
  const frame = tip.frame ?? 'root.4';
  s.nine(b.named ? NAMED_PLATE : FRAMED_PLATE, x, y, b.w, b.h, { tint: frame });
  const tx = x + (b.named ? 6 : 5);
  let ty = y + (b.named ? 4 : 3);
  const ruleW = b.w - (b.named ? 12 : 10);
  b.lines.forEach((l, i) => {
    if (i > 0 && l.rule) { s.fill(tx, ty, ruleW, 1, 'root.3'); ty += RULE_H; }
    s.text(l.text, tx, ty, l.c, true);
    ty += TEXT.height + (i === 0 ? 2 : 0);
  });
}
