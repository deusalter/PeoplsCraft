// uilint: pending integrator
// The tooltip's drawing (docs/rpg/DESIGN.md 4.9): HTML from `tipModel`, as the window has always drawn it. The kit draws
// every tooltip of a kit window from the same model (src/ui/play/stack.ts); this stays only for the web windows still
// standing (web/shell.ts, web/containers.ts) and goes with the last of them, with the shell (WIRING 4.1).
import { tx } from '../core/text';
import type { TipModel, TipRow } from './models/tip';

export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export const rowsHtml = (rows: readonly TipRow[]): string => rows.map((r) => `<div class="${r.cls}"${r.style ? ` style="${r.style}"` : ''}>${esc(r.text)}</div>`).join('');
export function drawTip(m: TipModel): string {
  const head = `<div class="nm" style="color:${m.color}">${esc(m.name)}</div><div class="ty">${esc(tx('tip:kind', { grade: m.grade, kind: m.kind }))}</div>` + rowsHtml(m.rows);
  // a named old thing is drawn in its own frame (4.9)
  return (m.note ? `<div class="oldfr">${head}</div>` : head) + m.compare + m.after;
}
