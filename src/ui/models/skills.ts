// The Practice tab (docs/rpg/DESIGN.md 1.10): the five trees of the player shown, own or another's, with what each node
// does and whether it can be taken, let go or taken back.
import { tx } from '../../core/text';
import { NODES, TREES, type TreeKey } from '../../data/skills';
import type { PlayerInfo } from '../../net/protocol';
import type { Inventory } from '../../sim/inventory';
import { canLetGo, canTake, free, lettingGo } from '../../sim/skills';
import { type PlayerStats } from '../../sim/stats';

export type { TreeKey };
export interface SkillsModel {
  seats: { seat: number; name: string; main: TreeKey | null }[];
  viewing: number; mine: boolean;
  points: number; lettingGo: number;
  trees: { key: TreeKey; name: string; ranks: number; nodes: {
    id: string; row: number; col: number; shape: 'square' | 'cut' | 'spike';
    name: string; does: string; rank: number; max: number; gone: number;
    take: boolean; letgo: boolean; keep: boolean; why: string | null }[] }[];
}
const digit = (s: string, i: number): number => (s.charCodeAt(i) - 48) || 0;
/** The tree with the most ranks in `sk`, or null for none. */
export function mainTree(sk: string): TreeKey | null {
  let best: TreeKey | null = null, bn = 0;
  for (const t of TREES) { let n = 0; NODES.forEach((q, i) => { if (q.tree === t) n += digit(sk, i); }); if (n > bn) { bn = n; best = t; } }
  return best;
}
/** `seat` is the crew member shown; the player's own is changed through it, another's only read. */
export function skillsModel(_inv: Inventory, stats: PlayerStats, roster: readonly PlayerInfo[], seat: number, own = seat): SkillsModel {
  const shown = roster.find((q) => q.slot === seat), mine = seat === own || !shown;
  const sk = mine ? stats.sk : shown!.sk, sl = mine ? stats.sl : '0'.repeat(NODES.length);
  const trees: SkillsModel['trees'] = TREES.map((key) => ({ key, name: tx('skill.tree:' + key), ranks: 0, nodes: [] }));
  NODES.forEach((n, i) => {
    const t = trees[TREES.indexOf(n.tree)], rank = digit(sk, i), gone = digit(sl, i);
    t.ranks += rank;
    const why = mine ? canTake(stats, i) : 'skill.ui:read_only';
    const keepWhy = mine && gone > 0 ? canTake(stats, i, true) : 'x';
    t.nodes.push({ id: n.id, row: n.row, col: n.col, shape: n.row === 4 ? 'spike' : n.fork ? 'cut' : 'square', name: tx('skill.name:' + n.id), does: tx('skill.does:' + n.id),
      rank, max: n.max, gone, take: mine && !why, letgo: mine && !canLetGo(stats, i), keep: mine && !keepWhy, why: why ? tx(why) : null });
  });
  return {
    seats: roster.map((q) => ({ seat: q.slot, name: q.name, main: mainTree(q.slot === own ? stats.sk : q.sk) })),
    viewing: seat, mine, points: mine ? free(stats) : 0, lettingGo: mine ? lettingGo(stats) : 0, trees,
  };
}
