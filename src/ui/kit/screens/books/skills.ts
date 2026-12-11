// The skill tree (section 6, Skill tree; docs/ui/WIRING.md 3.10): a stone slab with a tab for each tree along its top
// and a tab for each of the crew down its left, a field of nodes on the ground tile, the readout of a node under it, and
// "Take", "Take back" and "Let go". The view carries every word; the screen only lays it out.
import { measure, rightX } from '../../font/measure';
import { type Box, box, cut } from '../../font/wrap';
import type { KeyEv, Node, Screen, Tip } from '../../node';
import { NODE_FOOT, type NodeShape, type NodeState } from '../../art/tree';
import type { Colour } from '../../palette';
import { button } from '../../parts/button';
import { ring, sunk } from '../../parts/common';
import { tabbedSlab } from '../../parts/tabs';
import { LATTICE, LATTICE_Y, NODE, panTo, tree } from '../../parts/tree';
import type { Surface } from '../../surface';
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

export type DeckElement = 'ember' | 'storm' | 'rift' | 'frost';

export interface SkillDeckReactionView {
  partner: DeckElement;
  partnerName: string;
  name: string;
  line: string;
}

export interface SkillDeckItemView {
  key: string;
  name: string;
  scrollName: string;
  element: DeckElement;
  elementName: string;
  meta: string;
  shortMeta: string;
  desc: string;
  status: 'equipped' | 'learned' | 'pack' | 'undiscovered';
  learned: boolean;
  equipped: boolean;
  reactions: SkillDeckReactionView[];
}

export interface SkillDeckGroupView {
  element: DeckElement;
  name: string;
  learnedCount: number;
  undiscoveredCount: number;
  total: number;
  skills: SkillDeckItemView[];
}

export interface SkillDeckWords {
  title: string;
  head: string;
  status: Record<'equipped' | 'learned' | 'pack' | 'undiscovered', string>;
  synergy: string;
  scrollLabel: string;
  equip: string;
  equipped: string;
  cycle: string;
  hint: string;
}

export interface SkillDeckView {
  activeDeck: boolean;
  icon: string;
  tabName: string;
  element: DeckElement;
  chosen: string;
  learnedCount: number;
  undiscoveredCount: number;
  total: number;
  groups: SkillDeckGroupView[];
  words: SkillDeckWords;
  onDeckMode(on: boolean): void;
  onElement(el: DeckElement): void;
  onChoose(key: string): void;
  onEquip(key: string): void;
  onCycle(dir: -1 | 1): void;
}

export interface SkillsView {
  trees: SkillTreeView[];
  tree: number;
  /** Optional 6th tab: interactive 36-Skill Scroll Deck & Elemental Synergy Browser. */
  deck?: SkillDeckView;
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

const DECK_PIP_DARK: Record<DeckElement, Colour> = {
  ember: 'ember',
  storm: 'arm.lt',
  rift: 'violet.lt',
  frost: 'cyan.lt',
};

const DECK_PIP_LIGHT: Record<DeckElement, Colour> = {
  ember: 'ember',
  storm: 'arm.lt',
  rift: 'violet.dk',
  frost: 'cyan.dk',
};

const DECK_OPEN_MARK = ['#####', '#...#', '#...#', '#...#', '#####'];

function paintDeckPip(s: Surface, el: DeckElement, x: number, y: number, onDark: boolean): void {
  s.fill(x, y, 5, 7, 'root.0');
  s.fill(x + 1, y + 1, 3, 5, onDark ? DECK_PIP_DARK[el] : DECK_PIP_LIGHT[el]);
}

function paintDeckOpen(s: Surface, x: number, y: number, c: Colour): void {
  DECK_OPEN_MARK.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) if (r[i] === '#') s.fill(x + i, y + j, 1, 1, c);
  });
}

function deckFilterButton(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  group: SkillDeckGroupView,
  active: boolean,
  onPress: () => void,
): Node {
  const label = `${group.name} ${group.learnedCount}/${group.total}`;
  return {
    id, x, y, w, h, takes: true, focus: true,
    read: { label, on: active },
    on: { click: () => onPress() },
    paint: (s, live) => {
      const focused = live.focus && !live.hover;
      s.fill(0, 0, w, h, focused ? 'salt' : 'root.0');
      if (active) {
        s.fill(1, 1, w - 2, h - 2, 'root.2');
        s.fill(1, 1, w - 2, 1, 'root.1');
        s.fill(1, h - 2, w - 2, 1, DECK_PIP_DARK[group.element]);
      } else {
        s.fill(1, 1, w - 2, h - 2, live.hover ? 'stone.lt' : 'stone.face');
        s.fill(1, 1, w - 3, 1, 'stone.hi');
        s.fill(1, 2, 1, h - 4, 'stone.hi');
        s.fill(2, h - 2, w - 3, 1, 'stone.dk');
        s.fill(w - 2, 2, 1, h - 4, 'stone.dk');
      }
      const pipY = Math.floor((h - 7) / 2);
      const ty = Math.floor((h - 9) / 2);
      paintDeckPip(s, group.element, 3, pipY, active);
      const t = cut(label, w - 13);
      s.text(t, 10, ty, active ? 'salt' : 'ink', active);
    },
  };
}

function deckScreen(v: SkillsView, ui: Parameters<Screen<SkillsView>>[1]): Node {
  const deck = v.deck!;
  firstFocus(ui, 'skills', null);
  const wide = ui.w >= 400;
  const crewH = 14 + v.crew.length * 23 + 4;
  const W = wide ? Math.min(MAX_W, ui.w - 27, 376) : Math.min(288, ui.w - 27);
  const H = Math.min(ui.h - 27, Math.max(wide ? 210 : 213, crewH));
  const innerW = W - 16;
  const group = deck.groups.find((g) => g.element === deck.element) ?? deck.groups[0];
  const skills = group?.skills ?? [];
  const chosen = skills.find((s) => s.key === deck.chosen) ?? skills[0] ?? null;

  const headW = Math.min(136, measure(deck.words.head));
  const kids: Node[] = [
    {
      x: W - 8 - headW, y: 6, w: headW, h: 10,
      paint: (s) => {
        const t = cut(deck.words.head, headW);
        s.text(t, rightX(t, headW), 0, deck.learnedCount > 0 ? 'growth.dk' : 'ink.faded');
      },
    },
  ];

  // 4 Element filter buttons across the top of the slab body
  const filterY = 18;
  const filterH = wide ? 16 : 14;
  const gap = 4;
  const btnW = Math.floor((innerW - gap * 3) / 4);
  deck.groups.forEach((g, i) => {
    const bx = 8 + i * (btnW + gap);
    const bw = i === deck.groups.length - 1 ? W - 8 - bx : btnW;
    kids.push(deckFilterButton(
      `sk.deck.el.${g.element}`, bx, filterY, bw, filterH, g, g.element === group.element,
      () => { ui.cue('tab'); deck.onElement(g.element); },
    ));
  });

  const statusTone = (st: SkillDeckItemView['status']): Colour => (
    st === 'equipped' ? 'ember.dk' : st === 'learned' ? 'growth.dk' : st === 'pack' ? 'arm.dk' : 'ink.faded'
  );
  const paintRowBody = (s: Surface, sk: SkillDeckItemView, rw: number, rh: number, isChosen: boolean, hover: boolean, focus: boolean) => {
    if (isChosen) s.fill(0, 0, rw, rh, 'root.3');
    else if (hover) s.fill(0, 0, rw, rh, 'root.2');
    if (focus) ring(s, 0, 0, rw, rh, 'salt');
    const pipY = Math.floor((rh - 7) / 2);
    const ty = Math.floor((rh - 9) / 2);
    paintDeckPip(s, sk.element, 2, pipY, true);
    if (sk.status === 'equipped') s.text('{step}', 9, ty, 'ember.hi', true);
    else if (sk.status === 'learned') s.text('{check}', 8, ty, 'growth.lt', true);
    else if (sk.status === 'pack') paintDeckOpen(s, 9, Math.floor((rh - 5) / 2), 'arm.lt');
    else s.fill(11, Math.floor(rh / 2) - 1, 2, 2, 'root.4');
    const metaW = measure(sk.shortMeta);
    const nameX = 18;
    const nameMax = Math.max(20, rw - nameX - metaW - 6);
    const nameC: Colour = sk.learned ? 'salt' : 'root.4';
    s.text(cut(sk.name, nameMax), nameX, ty, nameC, true);
    s.text(sk.shortMeta, rw - 3 - metaW, ty, sk.equipped ? 'ember.hi' : 'root.4', true);
  };

  const equipLabel = chosen?.equipped ? deck.words.equipped : deck.words.equip;
  const canEquip = Boolean(chosen && chosen.learned && !chosen.equipped);
  const canCycle = deck.learnedCount >= 2;
  const eqW = Math.max(48, measure(equipLabel) + 12);
  const cyW = Math.max(44, measure(deck.words.cycle) + 12);

  if (wide) {
    const bodyY = filterY + filterH + 4;
    const bodyH = H - 8 - bodyY;
    const listW = Math.min(180, Math.floor((innerW - 8) / 2));
    const rowH = Math.max(14, Math.floor((bodyH - 2) / 9));
    const wellH = rowH * 9 + 2;

    kids.push({
      x: 8, y: bodyY, w: listW, h: wellH,
      paint: (s) => sunk(s, 0, 0, listW, wellH, 'stone'),
    });
    skills.forEach((sk, i) => {
      const rx = 9;
      const ry = bodyY + 1 + i * rowH;
      const rw = listW - 2;
      kids.push({
        id: `sk.deck.row.${i}`, x: rx, y: ry, w: rw, h: rowH,
        takes: true, focus: true,
        read: { text: sk.name, on: sk.key === chosen?.key },
        on: {
          click: () => {
            if (chosen?.key === sk.key && sk.learned && !sk.equipped) deck.onEquip(sk.key);
            else deck.onChoose(sk.key);
          },
        },
        paint: (s, live) => paintRowBody(s, sk, rw, rowH, sk.key === chosen?.key, live.hover, live.focus),
      });
    });

    const rx = 8 + listW + 8;
    const rw = W - 8 - rx;
    const btnY = H - 8 - 16;
    if (chosen) {
      const descBox = box(chosen.desc, rw, 3);
      const readH = btnY - 4 - bodyY;
      kids.push({
        x: rx, y: bodyY, w: rw, h: readH,
        paint: (s) => {
          s.text(cut(chosen.name, rw), 0, 0, chosen.learned ? 'ink' : 'ink.faded');
          const stText = deck.words.status[chosen.status];
          const stW = measure(stText);
          s.text(stText, 0, 11, statusTone(chosen.status));
          s.text(cut(chosen.meta, Math.max(20, rw - stW - 4)), rightX(cut(chosen.meta, Math.max(20, rw - stW - 4)), rw), 11, 'ink.faded');
          for (const l of descBox.lines) s.text(l.text, 0, 24 + l.y, 'ink');
          const divY = 24 + Math.max(20, descBox.h) + 4;
          if (divY + 46 <= readH) {
            s.fill(0, divY, rw, 1, 'stone.sh');
            s.text(cut(deck.words.synergy, rw), 0, divY + 3, 'ink.faded');
            chosen.reactions.slice(0, 3).forEach((rxn, k) => {
              const ly = divY + 14 + k * 11;
              if (ly + 9 <= readH) {
                paintDeckPip(s, rxn.partner, 0, ly + 1, false);
                s.text(cut(rxn.line, rw - 8), 8, ly, 'ink');
              }
            });
          }
          const footY = readH - 20;
          if (footY >= divY + 48) {
            s.text(cut(`${deck.words.scrollLabel}: ${chosen.scrollName}`, rw), 0, footY, 'ink.faded');
            s.text(cut(deck.words.hint, rw), 0, footY + 10, 'ink.faded');
          } else if (readH - 10 >= divY + 48) {
            s.text(cut(deck.words.hint, rw), 0, readH - 10, 'ink.faded');
          }
        },
      });
    }
    kids.push(button({
      id: 'sk.deck.cycle', x: W - 8 - eqW - 4 - cyW, y: btnY, w: cyW, h: 16, ramp: 'stone',
      label: deck.words.cycle, disabled: !canCycle,
      onPress: () => { ui.cue('press'); deck.onCycle(1); },
    }));
    kids.push(button({
      id: 'sk.deck.equip', x: W - 8 - eqW, y: btnY, w: eqW, h: 16, ramp: 'stone',
      label: equipLabel, disabled: !canEquip,
      onPress: () => { if (chosen) { ui.cue('press'); deck.onEquip(chosen.key); } },
    }));
  } else {
    // Narrow (320x240): 2-column compact 9-skill grid above full-width readout & action bar
    const gridY = filterY + filterH + 3;
    const cellH = 14;
    const wellH = cellH * 5 + 2;
    const colGap = 2;
    const colW = Math.floor((innerW - 2 - colGap) / 2);

    kids.push({
      x: 8, y: gridY, w: innerW, h: wellH,
      paint: (s) => sunk(s, 0, 0, innerW, wellH, 'stone'),
    });
    skills.forEach((sk, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = 9 + col * (colW + colGap);
      const cw = col === 1 ? (8 + innerW - 1) - cx : colW;
      const cy = gridY + 1 + row * cellH;
      kids.push({
        id: `sk.deck.row.${i}`, x: cx, y: cy, w: cw, h: cellH,
        takes: true, focus: true,
        read: { text: sk.name, on: sk.key === chosen?.key },
        on: {
          click: () => {
            if (chosen?.key === sk.key && sk.learned && !sk.equipped) deck.onEquip(sk.key);
            else deck.onChoose(sk.key);
          },
        },
        paint: (s, live) => paintRowBody(s, sk, cw, cellH, sk.key === chosen?.key, live.hover, live.focus),
      });
    });

    const readY = gridY + wellH + 3;
    const btnY = H - 8 - 16;
    const readH = Math.max(10, btnY - 2 - readY);
    if (chosen) {
      const descBox = box(chosen.desc, innerW, 2);
      kids.push({
        x: 8, y: readY, w: innerW, h: readH,
        paint: (s) => {
          const stText = deck.words.status[chosen.status];
          const stW = measure(stText);
          s.text(cut(chosen.name, Math.max(20, innerW - stW - 6)), 0, 0, chosen.learned ? 'ink' : 'ink.faded');
          s.text(stText, rightX(stText, innerW), 0, statusTone(chosen.status));
          const metaT = cut(chosen.meta, Math.floor(innerW * 0.48));
          s.text(metaT, 0, 10, 'ink.faded');
          const srcT = cut(chosen.scrollName, innerW - measure(metaT) - 6);
          s.text(srcT, rightX(srcT, innerW), 10, 'ink.faded');
          for (const l of descBox.lines) s.text(l.text, 0, 21 + l.y, 'ink');
          const synY = 21 + Math.max(10, descBox.h) + 3;
          if (synY + 11 <= readH) {
            s.fill(0, synY - 2, innerW, 1, 'stone.sh');
            chosen.reactions.slice(0, 3).forEach((rxn, k) => {
              const ly = synY + k * 10;
              if (ly + 9 <= readH) {
                paintDeckPip(s, rxn.partner, 0, ly + 1, false);
                s.text(cut(rxn.line, innerW - 8), 8, ly, 'ink');
              }
            });
          }
        },
      });
    }
    const hintW = Math.max(0, W - 8 - eqW - 4 - cyW - 12);
    if (hintW > 20) {
      kids.push({
        x: 8, y: btnY + 3, w: hintW, h: 10,
        paint: (s) => s.text(cut(deck.words.hint, hintW), 0, 0, 'ink.faded'),
      });
    }
    kids.push(button({
      id: 'sk.deck.cycle', x: W - 8 - eqW - 4 - cyW, y: btnY, w: cyW, h: 16, ramp: 'stone',
      label: deck.words.cycle, disabled: !canCycle,
      onPress: () => { ui.cue('press'); deck.onCycle(1); },
    }));
    kids.push(button({
      id: 'sk.deck.equip', x: W - 8 - eqW, y: btnY, w: eqW, h: 16, ramp: 'stone',
      label: equipLabel, disabled: !canEquip,
      onPress: () => { if (chosen) { ui.cue('press'); deck.onEquip(chosen.key); } },
    }));
  }

  const at = placeWindow(ui, W, H, 21, 21);
  const totalTabs = v.trees.length + 1;
  const top = tabbedSlab({
    id: 'sk.slab', x: at.x, y: at.y, w: W, h: H, ramp: 'stone', title: deck.words.title, titleRoom: W - 16 - headW - 8, edge: 'top',
    tabs: [
      ...v.trees.map((t) => ({ id: `sk.tree.${t.key}`, icon: t.icon, name: t.name })),
      { id: 'sk.tree.deck', icon: deck.icon, name: deck.tabName },
    ],
    chosen: v.trees.length,
    onTab: (i) => {
      ui.cue('tab');
      if (i === v.trees.length) deck.onDeckMode(true);
      else { deck.onDeckMode(false); v.onTree(i); }
    },
    kids,
  });
  const side = tabbedSlab({
    id: 'sk.crew', x: at.x, y: at.y, w: W, h: H, ramp: 'stone', edge: 'left',
    tabs: v.crew.map((m) => ({ id: `sk.who.${m.slot ?? m.seat}`, icon: `head:${m.seat}`, name: m.name })),
    chosen: v.whose, onTab: (i) => { ui.cue('tab'); v.onWhose(i); },
  });
  const sideTabs = (side.kids ?? []).filter((k) => k.w !== W).map((k) => ({ ...k, y: k.y + 14 }));
  const sideChosen = sideTabs.pop()!;
  const topKids = top.kids ?? [];
  const body = topKids.findIndex((k) => k.w === W);
  const slab: Node = { ...top, kids: [...sideTabs, ...topKids.slice(0, body + 1), sideChosen, ...topKids.slice(body + 1)] };

  const curIdx = chosen ? skills.findIndex((s) => s.key === chosen.key) : 0;
  const moveSkill = (delta: number): boolean => {
    if (!skills.length) return true;
    const next = Math.max(0, Math.min(skills.length - 1, curIdx + delta));
    deck.onChoose(skills[next].key);
    ui.focusOn(`sk.deck.row.${next}`, true);
    return true;
  };
  const stepEl = (delta: number): boolean => {
    const ei = deck.groups.findIndex((g) => g.element === group.element);
    if (ei < 0) return true;
    const next = deck.groups[(ei + delta + deck.groups.length) % deck.groups.length];
    if (next) deck.onElement(next.element);
    return true;
  };

  return {
    id: 'skills', x: 0, y: 0, w: ui.w, h: ui.h,
    paint: (s) => s.wash(0, 0, ui.w, ui.h, 'root.0', 2),
    kids: [slab],
    on: {
      key: (e: KeyEv) => {
        if (e.key === 'Escape' && v.onClose) { v.onClose(); return true; }
        if (e.key === 'q' || e.key === 'Q') {
          const prev = (v.trees.length + totalTabs - 1) % totalTabs;
          deck.onDeckMode(false);
          v.onTree(prev);
          return true;
        }
        if (e.key === 'e' || e.key === 'E') {
          deck.onDeckMode(false);
          v.onTree(0);
          return true;
        }
        if (e.key === 'ArrowUp') return moveSkill(wide ? -1 : -2);
        if (e.key === 'ArrowDown') return moveSkill(wide ? 1 : 2);
        if (e.key === 'ArrowLeft') return wide ? stepEl(-1) : moveSkill(-1);
        if (e.key === 'ArrowRight') return wide ? stepEl(1) : moveSkill(1);
        if (e.key === 'Enter' && chosen && chosen.learned && !chosen.equipped) {
          deck.onEquip(chosen.key);
          return true;
        }
      },
    },
  };
}

export const skillsScreen: Screen<SkillsView> = (v, ui) => {
  if (v.deck?.activeDeck) return deckScreen(v, ui);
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
  const totalTabs = v.trees.length + (v.deck ? 1 : 0);
  // narrow, the slab is as wide as the tree, the tabs over it and the title beside the points need, never over 260
  const headW = Math.min(150, measure(v.head.text));
  const narrowW = Math.min(NARROW_W, Math.max(8 + spanX + 2 + PAD * 2 + 8, totalTabs * 23 + 9,
    8 + Math.max(...v.trees.map((t) => measure(t.name)), v.deck ? measure(v.deck.tabName) : 0) + 8 + headW + 8));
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
    tabs: [
      ...v.trees.map((t) => ({ id: `sk.tree.${t.key}`, icon: t.icon, name: t.name })),
      ...(v.deck ? [{ id: 'sk.tree.deck', icon: v.deck.icon, name: v.deck.tabName }] : []),
    ],
    chosen: v.tree,
    onTab: (i) => {
      ui.cue('tab');
      if (v.deck && i === v.trees.length) v.deck.onDeckMode(true);
      else v.onTree(i);
    },
    kids,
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
        if (e.key === 'q' || e.key === 'Q') {
          const prev = (v.tree + totalTabs - 1) % totalTabs;
          if (v.deck && prev === v.trees.length) v.deck.onDeckMode(true);
          else v.onTree(prev);
          return true;
        }
        if (e.key === 'e' || e.key === 'E') {
          const next = (v.tree + 1) % totalTabs;
          if (v.deck && next === v.trees.length) v.deck.onDeckMode(true);
          else v.onTree(next);
          return true;
        }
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
