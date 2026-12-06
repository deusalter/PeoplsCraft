// uilint: pending benches
// The bench window (docs/rpg/DESIGN.md 3.9): the workings left, the cost, the quench's odds and "Work it".
import { tx } from '../core/text';
import { item } from '../data/items';
import type { WireOp } from '../net/protocol';
import { el } from './web/el';
import type { ReworkModel } from './models/rework';

export function drawRework(root: HTMLElement, m: ReworkModel, send: (op: WireOp) => void): void {
  root.className = 'rework';
  el('div', 'ln', root, `${m.bench}: ${tx('rework.ui:left', { n: m.left })}`);
  if (m.barKey && m.needBars) el('div', 'ln dim', root, tx('rework.ui:costs', { n: m.needBars, bar: item(m.barKey).name, fuel: item('coal').name }));
  // with nothing on the bench, what to lay on it; the quench and its odds once there is a piece
  if (!m.piece) el('div', 'ln dim', root, tx('rework.ui:not_piece'));
  else {
    el('div', 'ln', root, tx('rework.ui:quench_' + m.quenchKind));
    el('div', 'ln dim', root, tx('rework.ui:odds', { hazard: Math.round(m.odds.hazard * 100), plain: Math.round(m.odds.plain * 100) }));
    if (m.odds.likely.length) el('div', 'ln dim', root, tx('rework.ui:likely', { list: m.odds.likely.join(', ') }));
  }
  if (m.why) el('div', 'ln bad', root, m.why);
  const b = el('button', 'btn gold', root, tx('rework.ui:work')) as HTMLButtonElement;
  b.disabled = !m.can;
  b.onclick = () => { if (m.can) send({ o: 'work' } as WireOp); };
}
