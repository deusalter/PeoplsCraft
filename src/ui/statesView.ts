// The pack's States tab (docs/rpg/DESIGN.md 2.11): each state the player is in, what it does and what ends it.
import { el } from './hud';
import type { StateRow } from './models/states';

export function drawStates(root: HTMLElement, rows: readonly StateRow[]): void {
  root.innerHTML = '';
  for (const r of rows) {
    const row = el('div', 'strow' + (r.bad ? ' bad' : ''), root);
    const head = r.stacks !== null ? `${r.name} ${r.stacks}` : r.seconds !== null ? `${r.name} ${Math.ceil(r.seconds)}s` : r.name;
    el('div', 'stname', row, head);
    if (r.does) el('div', 'stdoes', row, r.does);
    if (r.ends) el('div', 'stends', row, r.ends);
  }
}
