// The skill tree (section 6, Skill tree; docs/ui/WIRING.md 3.10): a stone slab with a tab for each tree along its top
// and a tab for each of the crew down its left, a field of nodes on the ground tile, the readout of a node under it, and
// "Take", "Take back" and "Let go". The view carries every word; the screen only lays it out.
import { measure, rightX } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { KeyEv, Node, Screen, Tip } from '../../node';
import { NODE_FOOT, type NodeShape, type NodeState } from '../../art/tree';
import type { Colour } from '../../palette';
import { button } from '../../parts/button';
import { tabbedSlab } from '../../parts/tabs';
import { LATTICE, LATTICE_Y, NODE, panTo, tree } from '../../parts/tree';
import { firstFocus, placeWindow } from '../books-common';

export interface SkillNodeView {
  id: string;
  /** Place on the lattice of 40 by 30. */
  col: number; row: number;
  shape: NodeShape;
  state: NodeState;
  icon: string;
  name: string;
  /** What a rank of it does. */
  does: string;
  rank: number; max: number;
  /** Ranks let go tonight: hollow pips after the ranks held. */
  gone: number;
  /** "Own skill, 1 of 3": its kind and rank, right-aligned on the readout's first line. */
  kindRank: string;
  /** The readout's third line: why Take is not there, what opens it, or what was let go. */
  third: { text: string; c: Colour };
  tip: Tip;
  take: boolean; keep: boolean; letgo: boolean;
}
export interface SkillTreeView { key: string; name: string; icon: string; nodes: SkillNodeView[]; links: [string, string][] }
export interface SkillsWords { take: string; keep: string; letgo: string }

export interface SkillsView {
  trees: SkillTreeView[];
  tree: number;
  /** The crew's side tabs: their head and the tab's tooltip; the first is oneself. */
  crew: { seat: number; name: string }[];
  /** Whose tree is open: an index into `crew`. Another's tree is read, not changed. */
  whose: number;
  /** K2: the points to spend on one's own tree, or whose it is. */
  head: { text: string; c: Colour };
  chosen: string;
  words: SkillsWords;
  onTree(i: number): void;
  onWhose(i: number): void;
  onChoose(id: string): void;
  onTake(id: string): void;
  onKeep(id: string): void;
  onLetGo(id: string): void;
  /** The kit page's own close; the game leaves it out and Esc closes the window by the host. */
  onClose?(): void;
}

// Wide, the field shows a tree whole; narrow, it keeps the old width.
const WIDE_W = 320, NARROW_W = 260, H = 212;
const FIELD_Y = 17, FIELD_H = 156;
const BTN_W = 44;

/** The field's own pan rest, as the part lays it: a tree narrower than the field stands centred in it. */
function base(span: number, view: number): number { return Math.max(4, Math.floor((view - span) / 2)); }

/**
 * Hollow pips for the ranks let go (3.10): over the field, where the part's strip of ranks sets each cell, an outline of
 * `blood.lt` round a pit of `root.0`. The tree part draws only held and empty ranks.
 */
function gonePips(nodes: SkillNodeView[], fw: number, fh: number): Node {
  const cols = Math.max(0, ...nodes.map((n) => n.col)), rows = Math.max(0, ...nodes.map((n) => n.row));
  const bx = base(cols * LATTICE + NODE, fw), by = base(rows * LATTICE_Y + NODE, fh);
  return {
    x: 9, y: FIELD_Y + 1, w: fw, h: fh, takes: false,
    paint: (s) => {
      for (const n of nodes) {
        if (!n.gone) continue;
        const w = n.max * 4 + 1, x = bx + n.col * LATTICE + (n.state === 'locked' ? 4 : Math.floor((NODE - w) / 2)), y = by + n.row * LATTICE_Y + NODE_FOOT[n.shape] - 4;
        for (let i = n.rank; i < Math.min(n.max, n.rank + n.gone); i++) {
          s.fill(x + 1 + i * 4, y + 1, 3, 3, 'blood.lt');
          s.fill(x + 2 + i * 4, y + 2, 1, 1, 'root.0');
        }
      }
    },
  };
}

export const skillsScreen: Screen<SkillsView> = (v, ui) => {
  const tr = v.trees[v.tree];
  const me = v.whose === 0;
  const chosen = tr.nodes.find((n) => n.id === v.chosen) ?? tr.nodes[0];
  // The readout under the field describes the node under the pointer, and the chosen one when the pointer is on none.
  const node = tr.nodes.find((n) => n.id === hovered.id) ?? chosen;
  firstFocus(ui, 'skills', null);

  const W = ui.w >= 400 ? WIDE_W : NARROW_W;
  const fieldW = W - 16;
  const specs = tr.nodes.map((n) => ({
    id: n.id, col: n.col, row: n.row, shape: n.shape, state: n.state, icon: n.icon,
    ranks: n.max > 1 || n.gone ? [n.rank, n.max] as [number, number] : undefined, tip: () => n.tip,
  }));
  const panId = ['sk', 'field', tr.key, v.crew[v.whose]?.seat ?? 0, 'pan'].join('.');
  if (!panned.has(panId)) {
    panned.add(panId);
    const earned = tr.nodes.filter((n) => n.rank > 0);
    ui.setScroll(panId, panTo(specs, fieldW, FIELD_H, (earned[earned.length - 1] ?? tr.nodes[0]).id));
  }
  const field = tree({
    id: panId.slice(0, -4), x: 8, y: FIELD_Y, w: fieldW, h: FIELD_H, host: 'stone', ui, chosen: chosen.id, described: node.id,
    onHover: (id) => { if (hovered.id !== id) { hovered.id = id; ui.invalidate(); } },
    nodes: specs,
    links: tr.links,
    onChoose: (id) => { const n = tr.nodes.find((m) => m.id === id); if (id === v.chosen && n?.take) v.onTake(id); else v.onChoose(id); },
  });

  const right = W - 8;
  // From the right: Take, then Take back, then Let go, 4 apart, each drawn only where it can be pressed. Take spends a
  // point and Take back does not, so a node that can do both shows both (the old Practice tab did).
  const main = chosen.take ? { press: () => v.onTake(chosen.id) } : chosen.keep ? { press: () => v.onKeep(chosen.id) } : null;
  const btns: Node[] = [];
  // 44 wide, or wider where the word needs it ("Take back" did not fit 44)
  const bw = (label: string): number => Math.max(BTN_W, measure(label) + 12);
  let bx = right;
  const put = (id: string, label: string, onPress: () => void): void => {
    const w = bw(label);
    bx -= w;
    btns.push(button({ id, x: bx, y: H - 20, w, h: 16, ramp: 'stone', label, onPress }));
    bx -= 4;
  };
  if (chosen.take) put('sk.take', v.words.take, () => v.onTake(chosen.id));
  if (chosen.keep) put('sk.keep', v.words.keep, () => v.onKeep(chosen.id));
  if (chosen.letgo) put('sk.letgo', v.words.letgo, () => v.onLetGo(chosen.id));
  const textW = W - 16, room = textW - (right - bx);
  const by = FIELD_Y + FIELD_H + 2;
  const kids: Node[] = [
    field,
    gonePips(tr.nodes, fieldW - 2, FIELD_H - 2),
    { x: right - 150, y: 6, w: 150, h: 10, paint: (s) => { const t = cut(v.head.text, 150); s.text(t, rightX(t, 150), 0, v.head.c); } },
    {
      x: 8, y: by, w: textW, h: 32,
      paint: (s) => {
        s.text(node.kindRank, rightX(node.kindRank, textW), 0, 'ink.faded');
        s.text(cut(node.name, textW - measure(node.kindRank) - 6), 0, 0, node.state === 'locked' ? 'ink.faded' : 'ink');
        // only the chosen node's own lines make room for its buttons; the node under the pointer is read across them
        const r = node === chosen ? room : textW;
        s.text(cut(node.does, r), 0, 11, 'ink');
        s.text(cut(node.third.text, r), 0, 22, node.third.c);
      },
    },
    ...btns,
  ];
  const at = placeWindow(ui, W, H, 21, 21);
  const top = tabbedSlab({
    id: 'sk.slab', x: at.x, y: at.y, w: W, h: H, ramp: 'stone', title: tr.name, titleRoom: W - 166, edge: 'top',
    tabs: v.trees.map((t) => ({ id: `sk.tree.${t.key}`, icon: t.icon, name: t.name })), chosen: v.tree,
    onTab: (i) => { ui.cue('tab'); v.onTree(i); }, kids,
  });
  const side = tabbedSlab({
    id: 'sk.crew', x: at.x, y: at.y, w: W, h: H, ramp: 'stone', edge: 'left',
    tabs: v.crew.map((m) => ({ id: `sk.who.${m.seat}`, icon: `head:${m.seat}`, name: m.name })),
    chosen: v.whose, onTab: (i) => { ui.cue('tab'); v.onWhose(i); },
  });
  // The slab is drawn once: the side tabs stand 14 down so as to clear the first top tab, the chosen ones over the slab.
  const sideTabs = (side.kids ?? []).filter((k) => k.w !== W).map((k) => ({ ...k, y: k.y + 14 }));
  const sideChosen = sideTabs.pop()!;
  const topKids = top.kids ?? [];
  const body = topKids.findIndex((k) => k.w === W);
  const slab: Node = { ...top, kids: [...sideTabs, ...topKids.slice(0, body + 1), sideChosen, ...topKids.slice(body + 1)] };
  // Arrows move to the nearest node that way.
  const step = (dx: number, dy: number): boolean => {
    let best: SkillNodeView | null = null, bd = Infinity;
    for (const n of tr.nodes) {
      const ex = n.col - chosen.col, ey = n.row - chosen.row;
      if ((dx && Math.sign(ex) !== dx) || (dy && Math.sign(ey) !== dy)) continue;
      const d = (dx ? Math.abs(ex) : Math.abs(ex) * 2) + (dy ? Math.abs(ey) : Math.abs(ey) * 2);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) { v.onChoose(best.id); ui.focusOn(best.id, true); }
    return true;
  };
  return {
    id: 'skills', x: 0, y: 0, w: ui.w, h: ui.h,
    paint: (s) => s.wash(0, 0, ui.w, ui.h, 'root.0', 2),
    kids: [slab],
    on: {
      key: (e: KeyEv) => {
        if (e.key === 'Escape' && v.onClose) { v.onClose(); return true; }
        if (e.key === 'q' || e.key === 'Q') { v.onTree((v.tree + v.trees.length - 1) % v.trees.length); return true; }
        if (e.key === 'e' || e.key === 'E') { v.onTree((v.tree + 1) % v.trees.length); return true; }
        if (e.key === 'ArrowLeft') return step(-1, 0);
        if (e.key === 'ArrowRight') return step(1, 0);
        if (e.key === 'ArrowUp') return step(0, -1);
        if (e.key === 'ArrowDown') return step(0, 1);
        if (e.key === 'Enter' && main) { main.press(); return true; }
        if (e.key === 'Backspace' && chosen.letgo) { v.onLetGo(chosen.id); return true; }
      },
    },
  };
};
const panned = new Set<string>();
const hovered: { id: string | null } = { id: null };
