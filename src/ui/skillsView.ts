// The Practice tab (docs/rpg/DESIGN.md 1.10): the crew's seats, the points, and the five trees in four rows each.
import { tx } from '../core/text';
import type { WireOp } from '../net/protocol';
import { nodeIndex } from '../data/skills';
import { el } from './hud';
import type { SkillsModel } from './models/skills';

export function drawSkills(root: HTMLElement, m: SkillsModel, send: (op: WireOp) => void, choose?: (seat: number) => void): void {
  root.innerHTML = '';
  if (m.seats.length > 1) {
    const seats = el('div', 'wrow', root); seats.style.gap = '4px'; seats.style.flexWrap = 'wrap';
    for (const s of m.seats) {
      const b = el('button', 'btn chip' + (s.seat === m.viewing ? ' on' : ''), seats, s.main ? `${s.name}: ${tx('skill.tree:' + s.main)}` : s.name);
      if (choose) b.onclick = () => choose(s.seat);
    }
  }
  el('div', 'ln', root, m.mine ? `${tx('skill.ui:points')}: ${m.points}` : tx('skill.ui:read_only'));
  if (m.lettingGo) el('div', 'ln dim', root, `${tx('skill.ui:back_at_dawn')}: ${m.lettingGo}`);
  for (const t of m.trees) {
    el('div', 'ttl', root, `${t.name} ${t.ranks}`);
    for (let row = 1; row <= 4; row++) {
      const r = el('div', 'wrow', root); r.style.gap = '4px';
      for (const n of t.nodes) {
        if (n.row !== row) continue;
        const c = el('div', 'sknode ' + n.shape + (n.rank ? ' on' : ''), r);
        c.style.flex = '1'; c.style.padding = '2px 4px'; c.style.border = '1px solid #555';
        el('div', 'skname', c, `${n.name} ${n.rank}/${n.max}`);
        c.dataset.tip = n.does + (n.why ? `\n${n.why}` : '');
        const act = (label: string, o: 'learn' | 'letgo' | 'keep'): void => { const b = el('button', 'btn chip', c, label); b.onclick = () => send({ o, n: nodeIndex(n.id) } as WireOp); };
        if (n.take) act(tx('skill.ui:take'), 'learn');
        if (n.letgo) act(tx('skill.ui:letgo'), 'letgo');
        if (n.keep) act(tx('skill.ui:keep'), 'keep');
      }
    }
  }
}
