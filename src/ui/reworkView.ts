// The bench window (docs/rpg/DESIGN.md 3.9): the workings left, the cost, the quench's odds and "Work it".
import { tx } from '../core/text';
import { item } from '../data/items';
import type { WireOp } from '../net/protocol';
import { el } from './hud';
import type { ReworkModel } from './models/rework';

export function drawRework(root: HTMLElement, m: ReworkModel, send: (op: WireOp) => void): void {
  el('div', 'ttl', root, `${m.bench} (${m.left})`);
  if (m.barKey && m.needBars) el('div', 'ln', root, tx('rework.ui:costs', { n: m.needBars, bar: item(m.barKey).name, fuel: item('coal').name }));
  el('div', 'ln', root, tx('rework.ui:quench_' + m.quenchKind));
  el('div', 'ln dim', root, `${Math.round(m.odds.hazard * 100)}% / ${Math.round(m.odds.plain * 100)}% / ${m.odds.likely.join(', ')}`);
  if (m.why) el('div', 'ln bad', root, m.why);
  const b = el('button', 'btn' + (m.can ? '' : ' off'), root, tx('rework.ui:work')) as HTMLButtonElement;
  b.disabled = !m.can;
  b.onclick = () => { if (m.can) send({ o: 'work' } as WireOp); };
}
