// uilint: pending books
// The Practice tab (docs/rpg/DESIGN.md 1.10): the crew's seats, the points, and one of the five trees at a time as four
// rows of two nodes, each with its ranks as pips and what can be done with it.
import { tx } from '../core/text';
import type { WireOp } from '../net/protocol';
import { nodeIndex } from '../data/skills';
import { el } from './web/el';
import type { SkillsModel, TreeKey } from './models/skills';

/** The tree last shown, kept while the pack is closed and opened again. */
let shown: TreeKey | null = null;

export function drawSkills(root: HTMLElement, m: SkillsModel, send: (op: WireOp) => void, choose?: (seat: number) => void): void {
  root.innerHTML = '';
  // no taller than the attributes it stands in for, so the pack below keeps its place
  root.style.maxHeight = '300px'; root.style.overflowY = 'auto';
  if (m.seats.length > 1) {
    const seats = el('div', 'skseats', root);
    for (const s of m.seats) {
      const b = el('button', 'btn chip' + (s.seat === m.viewing ? ' on' : ''), seats, s.name);
      if (s.main) b.dataset.tip = `${tx('skill.ui:main_tree')}: ${tx('skill.tree:' + s.main)}`;
      if (choose) b.onmousedown = (e) => { e.stopPropagation(); choose(s.seat); };
    }
  }
  const head = el('div', 'skhead', root);
  if (m.mine) { el('span', '', head, tx('skill.ui:points')); el('b', m.points > 0 ? 'gold' : '', head, String(m.points)); }
  else el('span', 'dim', head, tx('skill.ui:read_only'));
  if (m.lettingGo) { const g = el('div', 'skhead dim', root); el('span', '', g, tx('skill.ui:back_at_dawn')); el('b', '', g, String(m.lettingGo)); }
  // the tree opened first is the one with the most ranks, so another's main work shows when it is read
  if (!shown || !m.trees.some((t) => t.key === shown)) shown = [...m.trees].sort((a, b) => b.ranks - a.ranks)[0]?.key ?? 'melee';
  const tabs = el('div', 'sktabs', root);
  for (const t of m.trees) {
    const b = el('button', 'btn chip' + (t.key === shown ? ' on' : ''), tabs, `${t.name} ${t.ranks}`);
    b.onmousedown = (e) => { e.stopPropagation(); shown = t.key; drawSkills(root, m, send, choose); };
  }
  const tree = m.trees.find((t) => t.key === shown)!;
  const grid = el('div', 'skgrid', root);
  for (const n of [...tree.nodes].sort((a, b) => a.row - b.row || a.col - b.col)) {
    const shut = !n.rank && !n.gone && !n.take && (n.why === tx('skill.ui:needs_row') || n.why === tx('skill.ui:fork_taken'));
    const c = el('div', `sknode ${n.shape}${n.rank ? ' on' : ''}${shut ? ' shut' : ''}`, grid);
    c.dataset.tip = n.does + (n.why && !n.rank ? `\n${n.why}` : '');
    el('div', 'skname', c, n.name);
    const line = el('div', 'skline', c), pips = el('div', 'skpips', line);
    for (let i = 0; i < n.max; i++) el('i', i < n.rank ? 'on' : i < n.rank + n.gone ? 'gone' : '', pips);
    const acts = el('div', 'skacts', line);
    const act = (label: string, o: 'learn' | 'letgo' | 'keep'): void => {
      const b = el('button', 'btn sm' + (o === 'learn' ? ' gold' : ''), acts, label);
      b.onmousedown = (e) => { e.stopPropagation(); send({ o, n: nodeIndex(n.id) } as WireOp); };
    };
    if (n.take) act(tx('skill.ui:take'), 'learn');
    if (n.keep) act(tx('skill.ui:keep'), 'keep');
    if (n.letgo) act(tx('skill.ui:letgo'), 'letgo');
  }
}
