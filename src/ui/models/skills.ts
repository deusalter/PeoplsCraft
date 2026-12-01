// The Practice tab (docs/rpg/DESIGN.md 1.10). Part 3 fills it.
import type { PlayerInfo } from '../../net/protocol';
import type { Inventory } from '../../sim/inventory';
import type { PlayerStats } from '../../sim/stats';

export type TreeKey = 'melee' | 'ranged' | 'magic' | 'summon' | 'cut';
export interface SkillsModel {
  seats: { seat: number; name: string; main: TreeKey | null }[];
  viewing: number; mine: boolean;
  points: number; lettingGo: number;
  trees: { key: TreeKey; name: string; ranks: number; nodes: {
    id: string; row: number; col: number; shape: 'square' | 'cut' | 'spike';
    name: string; does: string; rank: number; max: number; gone: number;
    take: boolean; letgo: boolean; keep: boolean; why: string | null }[] }[];
}
export function skillsModel(_inv: Inventory, _stats: PlayerStats, _roster: readonly PlayerInfo[], seat: number): SkillsModel {
  return { seats: [], viewing: seat, mine: true, points: 0, lettingGo: 0, trees: [] };
}
