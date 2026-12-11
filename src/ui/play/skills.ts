// The skill tree (docs/ui/WIRING.md 2.1, 3.10): the five trees of the player shown, own or another's, from skillsModel,
// and the three ops the old Practice tab sent: learn, letgo, keep.
import { tx } from '../../core/text';
import { NODES, ROW_NEED, type TreeKey, nodeIndex } from '../../data/skills';
import type { ElementKind } from '../../data/synergy';
import { cut } from '../kit/font/wrap';
import type { Node, Ui } from '../kit/node';
import type { NodeShape, NodeState } from '../kit/art/tree';
import type { Colour } from '../kit/palette';
import {
  type SkillDeckGroupView,
  type SkillDeckView,
  type SkillNodeView,
  type SkillTreeView,
  type SkillsView,
  skillsScreen,
} from '../kit/screens/books/skills';
import { skillDeckModel } from '../models/skillDeck';
import { type SkillsModel, skillsModel } from '../models/skills';
import type { PlayGame } from './game';
import { type PlayWindow, sendClosed } from './host';

/** The thing each tree's tab and each node is drawn with: an item of the world that does the work it names. */
export const TREE_ICON: Record<TreeKey, string> = { melee: 'iron_sword', ranged: 'wood_bow', magic: 'stone_staff', summon: 'iron_totem', cut: 'iron_pickaxe' };
const NODE_ICON: Record<string, string> = {
  m1: 'mark:stand', m2: 'iron_sword', m3a: 'raw_meat', m3b: 'bone', m4: 'mark:brace', m5: 'mark:shoulder', m6a: 'torch', m6b: 'umbrite_sword',
  r1: 'wood_bow', r2: 'feather', r3a: 'iron_bow', r3b: 'arrow', r4: 'fiber', r5: 'barbed_arrow', r6a: 'ember_arrow', r6b: 'prism_arrow',
  c1: 'stone_staff', c2: 'shade_essence', c3a: 'iron_staff', c3b: 'mana_crystal', c4: 'salve', c5: 'umbrite_staff', c6a: 'iron_ore', c6b: 'aether_staff',
  t1: 'iron_totem', t2: 'binders_whistle', t3a: 'bone', t3b: 'cooked_meat', t4: 'spore_sac', t5: 'flier_net', t6a: 'hide', t6b: 'chitin',
  k1: 'stone_pickaxe', k2: 'iron_ore', k3a: 'coal', k3b: 'iron_bar', k4: 'iron_pickaxe', k5: 'coal', k6a: 'lumenite_pickaxe', k6b: 'lumenite',
};
const SHAPE: Record<'square' | 'cut' | 'spike', NodeShape> = { square: 'square', cut: 'cut', spike: 'spiked' };

type ModelNode = SkillsModel['trees'][number]['nodes'][number];

/** Locked: a node with no rank whose row the tree has not opened, or whose pair of the fork is taken. */
function stateOf(n: ModelNode, nodes: ModelNode[]): NodeState {
  if (n.rank > 0 || n.gone > 0) return 'earned';
  const above = nodes.filter((m) => m.row < n.row).reduce((a, m) => a + m.rank, 0);
  const pair = nodes.find((m) => m.row === n.row && m.id !== n.id && (n.row === 2 || n.row === 4));
  return above < ROW_NEED[n.row] || (pair && pair.rank > 0) ? 'locked' : 'open';
}

function nodeView(m: SkillsModel, tree: SkillsModel['trees'][number], n: ModelNode): SkillNodeView {
  const state = stateOf(n, tree.nodes), shape = SHAPE[n.shape];
  const kind = tx('ui.books:sk_kind.' + n.shape);
  // the third line says first why Take is not there, then what opens the node. What was let go is the one line over
  // the buttons and the hollow pips on the node: said here as well, the readout said it twice.
  const cross = (why: string): { text: string; c: Colour } => ({ text: `{cross} ${why}`, c: 'blood.dk' });
  const third = n.rank >= n.max ? { text: tx('ui.books:sk_full'), c: 'growth.dk' as Colour }
    : state === 'locked' ? cross(n.row > 1 && tree.nodes.some((q) => q.row === n.row && q.id !== n.id && q.rank > 0) && n.row % 2 === 0 ? tx('skill.ui:fork_taken') : tx('ui.books:sk_opens', { n: ROW_NEED[n.row] }))
    : m.mine && n.why ? cross(n.why)
    : { text: n.row === 1 ? tx('ui.books:sk_first') : tx('ui.books:sk_opened', { n: ROW_NEED[n.row] }), c: 'ink.faded' as Colour };
  return {
    id: n.id, col: n.row - 1, row: n.col, shape, state, icon: NODE_ICON[n.id] ?? TREE_ICON[tree.key],
    name: n.name, does: n.does, rank: n.rank, max: n.max, gone: n.gone,
    kindRank: tx('ui.books:sk_rank', { kind, n: n.rank, of: n.max }), third,
    tip: { lines: [
      { text: n.name, c: state === 'locked' ? 'root.4' : 'salt' },
      { text: tx('ui.books:sk_tip.' + n.shape, { tree: tree.name }), c: 'root.4' },
      { text: n.does, c: 'salt' },
      { text: tx('ui.books:sk_rank_tip', { n: n.rank, of: n.max }), c: 'root.4' },
      ...(third.c === 'blood.dk' ? [{ text: third.text.slice(8), c: 'blood.lt' as const }] : []),
    ], delay: 0.2 },
    take: n.take, keep: n.keep, letgo: n.letgo,
  };
}

/** Each row's two nodes are joined to both of the row after: a row opens by the ranks of the rows before it. */
function linksOf(tree: SkillsModel['trees'][number]): [string, string][] {
  const out: [string, string][] = [];
  for (const a of tree.nodes) for (const b of tree.nodes) if (b.row === a.row + 1) out.push([a.id, b.id]);
  return out;
}

export function skillsWindow(g: PlayGame): PlayWindow {
  let seat = g.social.slot, tree: TreeKey | null = null, chosen: string | null = null, local = 0;
  let deckMode = false, deckEl: ElementKind = 'ember', deckKey: string | null = null;
  const bump = (ui: Ui): void => { local++; ui.invalidate(); };
  const send = (ui: Ui, o: 'learn' | 'letgo' | 'keep', id: string): void => {
    const r = g.invc.send({ o, n: nodeIndex(id) });
    ui.cue(r.ok ? 'press' : 'refuse');
    if (!r.ok && r.msg) g.toast(r.msg);
    bump(ui);
  };

  const view = (ui: Ui): SkillsView => {
    const roster = g.social.list(), own = g.social.slot;
    if (!roster.some((q) => q.slot === seat)) seat = own;
    const m = skillsModel(g.inv, g.stats, roster, seat, own);
    // the tree opened first is the one with the most ranks, so another's main work shows when it is read
    if (!tree || !m.trees.some((t) => t.key === tree)) tree = [...m.trees].sort((a, b) => b.ranks - a.ranks)[0]?.key ?? 'melee';
    const ti = m.trees.findIndex((t) => t.key === tree);
    const trees: SkillTreeView[] = m.trees.map((t) => ({ key: t.key, name: t.name, icon: TREE_ICON[t.key], nodes: t.nodes.map((n) => nodeView(m, t, n)), links: linksOf(t) }));
    const nodes = trees[ti].nodes;
    if (!chosen || !nodes.some((n) => n.id === chosen)) chosen = [...nodes].reverse().find((n) => n.rank > 0)?.id ?? nodes[0].id;
    // oneself first, then the rest as the roster lists them
    const crew = (roster.length ? roster : [{ slot: own, name: '', level: g.stats.level, sk: g.stats.sk }]).map((q) => {
      const main = m.seats.find((s) => s.seat === q.slot)?.main;
      const name = tx(q.slot === own ? 'ui.books:sk_tab_you' : 'ui.books:sk_tab', { name: q.name, n: q.slot === own ? g.stats.level : q.level });
      return { slot: q.slot, seat: (q.slot % 8) + 1, name: main ? `${name}. ${tx('skill.ui:main_tree')}: ${tx('skill.tree:' + main)}` : name };
    });
    const whose = Math.max(0, crew.findIndex((c) => c.slot === seat));
    const shown = roster.find((q) => q.slot === seat);
    const head = m.mine
      ? { text: tx('ui.books:sk_to_spend', { n: m.points }), c: (m.points > 0 ? 'growth.dk' : 'ink.faded') as Colour }
      : { text: tx('ui.books:sk_read_only', { name: cut(shown?.name ?? '', 90) }), c: 'ink.faded' as Colour };

    const dm = skillDeckModel(g.rpg.progress.skills, g.rpg.progress.equipped, g.inv);
    const groups: SkillDeckGroupView[] = dm.groups.map((gr) => ({
      element: gr.element,
      name: gr.name,
      learnedCount: gr.learnedCount,
      undiscoveredCount: gr.undiscoveredCount,
      total: gr.total,
      skills: gr.skills.map((s) => ({
        key: s.key,
        name: s.name,
        scrollName: s.scrollName,
        element: s.element,
        elementName: s.elementName,
        meta: tx('ui.books:deck_meta', { tier: s.tier, cost: s.cost, cd: s.cd }),
        shortMeta: tx('ui.books:deck_short', { tier: s.tier, cd: s.cd }),
        desc: s.desc,
        status: s.status,
        learned: s.learned,
        equipped: s.equipped,
        reactions: s.reactions.map((rx) => ({
          partner: rx.partner,
          partnerName: rx.partnerName,
          name: rx.name,
          line: tx('ui.books:deck_rxn_pair', { partner: rx.partnerName, rxn: rx.name }),
        })),
      })),
    }));
    const activeGroup = groups.find((gr) => gr.element === deckEl) ?? groups[0];
    if (!deckKey || !activeGroup.skills.some((s) => s.key === deckKey)) {
      deckKey = activeGroup.skills.find((s) => s.equipped)?.key
        ?? activeGroup.skills.find((s) => s.learned)?.key
        ?? activeGroup.skills[0]?.key
        ?? '';
    }
    const deck: SkillDeckView = {
      activeDeck: deckMode,
      icon: 'mark:patterns',
      tabName: tx('ui.books:deck_tab'),
      element: activeGroup.element,
      chosen: deckKey,
      learnedCount: dm.learnedCount,
      undiscoveredCount: dm.undiscoveredCount,
      total: dm.total,
      groups,
      words: {
        title: tx('ui.books:deck_tab'),
        head: tx('ui.books:deck_head', { n: dm.learnedCount, of: dm.total }),
        status: {
          equipped: tx('ui.books:awk_sk_eq'),
          learned: tx('ui.books:awk_sk_ok'),
          pack: tx('ui.books:awk_sk_pack'),
          undiscovered: tx('ui.books:deck_unseen'),
        },
        synergy: tx('ui.books:deck_synergy'),
        scrollLabel: tx('ui.books:awk_scroll'),
        equip: tx('ui.books:deck_equip'),
        equipped: tx('ui.books:deck_equipped'),
        cycle: tx('ui.books:deck_cycle'),
        hint: tx('ui.books:deck_hint'),
      },
      onDeckMode: (on) => {
        deckMode = on;
        if (on && dm.equipped) {
          const eqEntry = dm.all.find((s) => s.key === dm.equipped);
          if (eqEntry) { deckEl = eqEntry.element; deckKey = eqEntry.key; }
        }
        bump(ui);
      },
      onElement: (el) => {
        deckEl = el;
        const gr = groups.find((x) => x.element === el);
        deckKey = gr?.skills.find((s) => s.equipped)?.key ?? gr?.skills.find((s) => s.learned)?.key ?? gr?.skills[0]?.key ?? null;
        bump(ui);
      },
      onChoose: (k) => { deckKey = k; bump(ui); },
      onEquip: (k) => { g.session?.send({ t: 'artCycle', dir: 1, key: k }); bump(ui); },
      onCycle: (dir) => { g.session?.send({ t: 'artCycle', dir }); bump(ui); },
    };

    return {
      trees, tree: ti, deck, crew, whose, head, chosen,
      back: m.mine && m.lettingGo ? tx('ui.books:sk_back', { n: m.lettingGo }) : undefined,
      words: { take: tx('skill.ui:take'), keep: tx('skill.ui:keep'), letgo: tx('skill.ui:letgo') },
      onTree: (i) => { deckMode = false; tree = m.trees[i].key; chosen = null; bump(ui); },
      onWhose: (i) => { seat = crew[i].slot; tree = null; chosen = null; bump(ui); },
      onChoose: (id) => { chosen = id; bump(ui); },
      onTake: (id) => send(ui, 'learn', id),
      onKeep: (id) => send(ui, 'keep', id),
      onLetGo: (id) => send(ui, 'letgo', id),
    };
  };

  const w: PlayWindow = {
    name: 'skills',
    build: (ui: Ui): Node => skillsScreen(view(ui), ui),
    rev: () => `${g.inv.rev}|${g.stats.sk}|${g.stats.sl}|${g.stats.level}|${g.social.rosterRev}|${g.rpg.rev.progress}|${local}`,
    closed: sendClosed((op) => g.invc.send(op)),
  };
  return w;
}

/** The node index the ops name, kept beside the view's ids for scripts. */
export const skillIndex = (id: string): number => NODES.findIndex((n) => n.id === id);
