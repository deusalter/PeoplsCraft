// The skill tree (section 6, Skill tree; docs/ui/WIRING.md 3.10): a stone slab with a tab for each tree along its top
// and a tab for each of the crew down its left, a field of nodes on the ground tile, the readout of a node under it, and
// "Take", "Take back" and "Let go". The view carries every word; the screen only lays it out.
import { measure, rightX } from '../../font/measure';
import { type Box, box, cut } from '../../font/wrap';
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
  /** The crew's side tabs: their head and the tab's tooltip; the first is oneself. `slot` is the unique player slot, `seat` its 1..8 palette colour. */
  crew: { slot?: number; seat: number; name: string }[];
  /** Whose tree is open: an index into `crew`. Another's tree is read, not changed. */
  whose: number;
  /** K2: the points to spend on one's own tree, or whose it is. */
  head: { text: string; c: Colour };
  /** How many ranks let go come back at dawn, over the buttons; absent while none is let go. */
  back?: string;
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

// The field is as large as the largest tree of the window and its margin, no larger, so that the boards never stand empty
// round a small tree; wide, the readout stands beside it as a column of wrapped lines, narrow, under it.
const MAX_W = 400, NARROW_W = 260, FIELD_Y = 17, FIELD_MAX_H = 156, PAD = 10;
/** Wide, the readout's column. */
const SIDE_W = 124;
const BTN_W = 44;

/** The field's own pan rest, as the part lays it: a tree narrower than the field stands centred in it. */
function base(span: number, view: number): number { return Math.max(4, Math.floor((view - span) / 2)); }

/**
 * Hollow pips for the ranks let go (3.10): over the field, where the part's strip of ranks sets each cell, an outline of
 * `blood.lt` round a pit of `root.0`. The tree part draws only held and empty ranks.
 */
function gonePips(nodes: SkillNodeView[], x: number, y: number, fw: number, fh: number, ly: number): Node {
  const cols = Math.max(0, ...nodes.map((n) => n.col)), rows = Math.max(0, ...nodes.map((n) => n.row));
  const bx = base(cols * LATTICE + NODE, fw), by = base(rows * ly + NODE, fh);
  return {
    x: x + 1, y: y + 1, w: fw, h: fh, takes: false,
    paint: (s) => {
      for (const n of nodes) {
        if (!n.gone) continue;
        const w = n.max * 4 + 1, x = bx + n.col * LATTICE + (n.state === 'locked' ? 4 : Math.floor((NODE - w) / 2)), y = by + n.row * ly + NODE_FOOT[n.shape] - 4;
        for (let i = n.rank; i < Math.min(n.max, n.rank + n.gone); i++) {
          s.fill(x + 1 + i * 4, y + 1, 3, 3, 'blood.lt');
          s.fill(x + 2 + i * 4, y + 2, 1, 1, 'root.0');
        }
      }
    },
  };
}

/** A node's readout as wrapped boxes in a column `w` wide: name and kind, what a rank does, then the third line. */
function readout(n: SkillNodeView, w: number): { does: Box; third: Box; h: number } {
  const does = box(n.does, w), third = box(n.third.text, w);
  return { does, third, h: 22 + does.h + 4 + third.h };
}

/** The last press on a node and when, for the double press that takes a rank. */
const lastPress = { id: '', t: -1 };

export const skillsScreen: Screen<SkillsView> = (v, ui) => {
  const tr = v.trees[v.tree];
  const me = v.whose === 0;
  const chosen = tr.nodes.find((n) => n.id === v.chosen) ?? tr.nodes[0];
  // The readout describes the node under the pointer, and the chosen one when the pointer is on none.
  const node = tr.nodes.find((n) => n.id === hovered.id) ?? chosen;
  firstFocus(ui, 'skills', null);

  // the largest tree of the window sets the field, so that Q and E do not change the window's size
  const all = v.trees.flatMap((t) => t.nodes);
  const spanX = Math.max(0, ...all.map((n) => n.col)) * LATTICE + NODE, spanY = Math.max(0, ...all.map((n) => n.row)) * LATTICE_Y + NODE;
  const wide = ui.w >= 400;
  const roomW = Math.min(MAX_W, ui.w - 27);
  // narrow, the slab is as wide as the tree, the tabs over it and the title beside the points need, never over 260
  const headW = Math.min(150, measure(v.head.text));
  const narrowW = Math.min(NARROW_W, Math.max(8 + spanX + 2 + PAD * 2 + 8, v.trees.length * 23 + 9,
    8 + Math.max(...v.trees.map((t) => measure(t.name))) + 8 + headW + 8));
  const W = wide ? Math.min(roomW, 8 + spanX + 2 + PAD * 2 + 8 + SIDE_W + 8) : narrowW;
  const fieldW = wide ? W - 24 - SIDE_W : W - 16;
  const fieldFitH = Math.min(FIELD_MAX_H, spanY + 2 + PAD * 2);
  const textX = wide ? 8 + fieldW + 8 : 8, textW = wide ? SIDE_W : W - 16;
  // the readout's room is the most any node of the open tree needs, so that the window does not grow under the pointer
  const need = Math.max(...tr.nodes.map((n) => readout(n, textW).h));
  const crewH = 14 + v.crew.length * 23 + 4;
  // 44 wide, or wider where the word needs it ("Take back" did not fit 44)
  const bw = (label: string): number => Math.max(BTN_W, measure(label) + 12);
  // The buttons stand in one row under the readout, or in two where all three would not fit its column; the room for
  // the row or rows and for the line of ranks back at dawn over them is kept whether or not they show, so that the slab
  // does not grow as a rank is let go.
  const rows = [v.words.take, v.words.keep, v.words.letgo].reduce((a, l) => a + bw(l) + 4, -4) > textW ? 2 : 1;
  const foot = 20 * rows + 12 + 4;
  const H = Math.min(ui.h - 27, wide
    ? Math.max(FIELD_Y + fieldFitH + 8, FIELD_Y + need + foot, crewH)
    : Math.max(FIELD_Y + fieldFitH + 4 + need + foot, crewH));
  // Wide, the field runs down to the slab's margin beside the readout and the buttons, so that no bare stone stands
  // under its boards; narrow, it keeps its fitted height and the readout stands under it.
  const fieldH = wide ? H - FIELD_Y - 8 : fieldFitH;
  const textY = wide ? FIELD_Y : FIELD_Y + fieldH + 4;
  // Where the field is taller than the largest tree needs, its rows spread to fill it, up to the step between columns,
  // so that a tree of two rows does not stand as a small block amid bare boards and its links run long enough to read.
  const rowsMax = Math.max(0, ...all.map((n) => n.row));
  const ly = rowsMax ? Math.max(LATTICE_Y, Math.min(LATTICE, Math.floor((fieldH - 2 - 16 - NODE) / rowsMax))) : LATTICE_Y;
  const specs = tr.nodes.map((n) => ({
    id: n.id, col: n.col, row: n.row, shape: n.shape, state: n.state, icon: n.icon,
    // no tooltip over a node: the readout beside the field already says its name and all the rest, word for word
    ranks: n.max > 1 || n.gone ? [n.rank, n.max] as [number, number] : undefined,
  }));
  const panId = ['sk', 'field', tr.key, v.crew[v.whose]?.slot ?? v.crew[v.whose]?.seat ?? 0, 'pan'].join('.');
  if (!panned.has(panId)) {
    panned.add(panId);
    const earned = tr.nodes.filter((n) => n.rank > 0);
    ui.setScroll(panId, panTo(specs, fieldW, fieldH, (earned[earned.length - 1] ?? tr.nodes[0]).id, ly));
  }
  const field = tree({
    id: panId.slice(0, -4), x: 8, y: FIELD_Y, w: fieldW, h: fieldH, host: 'stone', ui, chosen: chosen.id, described: node.id, ly,
    onHover: (id) => { if (hovered.id !== id) { hovered.id = id; ui.invalidate(); } },
    nodes: specs,
    links: tr.links,
    // A press only chooses. A point is spent by Take, by Enter on the focused node, or by a second press on the same
    // node within 0.3 s: spent on the press of a node already chosen, the first node, chosen when the window opened,
    // lost a point to a player who pressed it to read it.
    onChoose: (id) => {
      const n = tr.nodes.find((m) => m.id === id), twice = lastPress.id === id && ui.t - lastPress.t <= 0.3;
      lastPress.id = twice ? '' : id; lastPress.t = ui.t;
      if (twice && n?.take) v.onTake(id); else v.onChoose(id);
    },
    onEnter: (id) => { const n = tr.nodes.find((m) => m.id === id); if (n?.take) v.onTake(id); else v.onChoose(id); },
  });

  const right = W - 8;
  // From the right: Take, then Take back, then Let go, 4 apart, each drawn only where it can be pressed. Take spends a
  // point and Take back does not, so a node that can do both shows both (the old Practice tab did).
  const main = chosen.take ? { press: () => v.onTake(chosen.id) } : chosen.keep ? { press: () => v.onKeep(chosen.id) } : null;
  const btns: Node[] = [];
  let bx = right, by = H - 20;
  const put = (id: string, label: string, onPress: () => void): void => {
    const w = bw(label);
    if (bx - w < right - textW) { bx = right; by -= 20; }
    bx -= w;
    btns.push(button({ id, x: bx, y: by, w, h: 16, ramp: 'stone', label, onPress }));
    bx -= 4;
  };
  if (chosen.take) put('sk.take', v.words.take, () => v.onTake(chosen.id));
  if (chosen.keep) put('sk.keep', v.words.keep, () => v.onKeep(chosen.id));
  if (chosen.letgo) put('sk.letgo', v.words.letgo, () => v.onLetGo(chosen.id));
  // a node nothing can be done to (locked, or every rank taken) keeps Take in its place, disabled: with the row gone a
  // band 18 tall stood bare at the slab's foot
  if (!btns.length) btns.push(button({ id: 'sk.take', x: right - bw(v.words.take), y: by, w: bw(v.words.take), h: 16, ramp: 'stone', label: v.words.take, disabled: true, onPress: () => {} }));
  const r = readout(node, textW);
  const kids: Node[] = [
    field,
    gonePips(tr.nodes, 8, FIELD_Y, fieldW - 2, fieldH - 2, ly),
    { x: right - headW, y: 6, w: headW, h: 10, paint: (s) => { const t = cut(v.head.text, headW); s.text(t, rightX(t, headW), 0, v.head.c); } },
    {
      // name, then its kind and rank under it in faded ink; what a rank does, then the third line, each wrapped whole
      x: textX, y: textY, w: textW, h: H - foot - textY,
      paint: (s) => {
        s.text(cut(node.name, textW), 0, 0, node.state === 'locked' ? 'ink.faded' : 'ink');
        s.text(cut(node.kindRank, textW), 0, 11, 'ink.faded');
        for (const l of r.does.lines) s.text(l.text, 0, 22 + l.y, 'ink');
        for (const l of r.third.lines) s.text(l.text, 0, 26 + r.does.h + l.y, node.third.c);
      },
    },
    ...btns,
  ];
  if (v.back) {
    // over the top row of buttons standing, or where the row stands when none does
    const t = cut(v.back, textW), y = (btns.length ? by : H - 20) - 14;
    kids.push({ x: textX, y, w: textW, h: 10, paint: (s) => s.text(t, 0, 0, 'ink.faded') });
  }
  const at = placeWindow(ui, W, H, 21, 21);
  const top = tabbedSlab({
    id: 'sk.slab', x: at.x, y: at.y, w: W, h: H, ramp: 'stone', title: tr.name, titleRoom: W - 16 - headW - 8, edge: 'top',
    tabs: v.trees.map((t) => ({ id: `sk.tree.${t.key}`, icon: t.icon, name: t.name })), chosen: v.tree,
    onTab: (i) => { ui.cue('tab'); v.onTree(i); }, kids,
  });
  const side = tabbedSlab({
    id: 'sk.crew', x: at.x, y: at.y, w: W, h: H, ramp: 'stone', edge: 'left',
    tabs: v.crew.map((m) => ({ id: `sk.who.${m.slot ?? m.seat}`, icon: `head:${m.seat}`, name: m.name })),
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
