// uilint: pending books
// The pack's States tab (docs/rpg/DESIGN.md 2.11): each state the player is in, what it does and what ends it.
import { el } from './web/el';
import type { StateRow } from './models/states';

export function drawStates(root: HTMLElement, rows: readonly StateRow[]): void {
  root.innerHTML = '';
  // no taller than the attributes it stands in for, so the pack below keeps its place
  root.style.maxHeight = '260px'; root.style.overflowY = 'auto';
  for (const r of rows) {
    const row = el('div', 'strow' + (r.bad ? ' bad' : ''), root);
    el('div', 'stname', row, r.name);
    el('div', 'stval', row, r.stacks !== null ? String(r.stacks) : r.seconds !== null ? `${Math.ceil(r.seconds)}s` : '');
    if (r.does) el('div', 'stdoes', row, r.does);
    if (r.ends) el('div', 'stends', row, r.ends);
  }
}
