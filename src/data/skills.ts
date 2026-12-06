// The five trees of practice (docs/rpg/DESIGN.md 1.2, 1.3). A node's index in NODES is its place in every wire string and
// every record, so the order is fixed for ever; a later node goes on the end.
export type TreeKey = 'melee' | 'ranged' | 'magic' | 'summon' | 'cut';
export const TREES: readonly TreeKey[] = ['melee', 'ranged', 'magic', 'summon', 'cut'];
export interface SkillNode {
  id: string;
  tree: TreeKey;
  row: 1 | 2 | 3 | 4;
  col: 0 | 1;
  max: number;
  /** Rows 2 and 4: the pair excludes each other. */
  fork: boolean;
  /** The numbers of the node's row in 1.2, by rank or by field, read by src/sim/skills.ts and shown in its line. */
  per: number[];
}
const N = (id: string, tree: TreeKey, row: SkillNode['row'], col: SkillNode['col'], max: number, per: number[]): SkillNode => ({ id, tree, row, col, max, fork: row === 2 || row === 4, per });
export const NODES: readonly SkillNode[] = [
  N('m1', 'melee', 1, 0, 3, [0.2]), N('m2', 'melee', 1, 1, 3, [0.15]), N('m3a', 'melee', 2, 0, 1, [12, 0.8, 0.5]), N('m3b', 'melee', 2, 1, 1, [0.3, 6]),
  N('m4', 'melee', 3, 0, 3, [0.08, 0.5]), N('m5', 'melee', 3, 1, 2, [4, 6, 3]), N('m6a', 'melee', 4, 0, 1, [10, 0.25, 0.5]), N('m6b', 'melee', 4, 1, 1, [0.15]),
  N('r1', 'ranged', 1, 0, 3, [0.1, 0.1]), N('r2', 'ranged', 1, 1, 3, [0.6, 5, 0.5]), N('r3a', 'ranged', 2, 0, 1, [0.5, 0.25]), N('r3b', 'ranged', 2, 1, 1, [0.25, 0.1]),
  N('r4', 'ranged', 3, 0, 2, [0.2]), N('r5', 'ranged', 3, 1, 3, [0.4, 4]), N('r6a', 'ranged', 4, 0, 1, [3, 8]), N('r6b', 'ranged', 4, 1, 1, [8, 64]),
  N('c1', 'magic', 1, 0, 3, [0.08]), N('c2', 'magic', 1, 1, 3, [1.5]), N('c3a', 'magic', 2, 0, 1, [0.4, 0.5]), N('c3b', 'magic', 2, 1, 1, [3]),
  N('c4', 'magic', 3, 0, 2, [4, 3, 5]), N('c5', 'magic', 3, 1, 3, [0.12, 2]), N('c6a', 'magic', 4, 0, 1, [10, 3]), N('c6b', 'magic', 4, 1, 1, []),
  N('t1', 'summon', 1, 0, 3, [10, 0.1, 3]), N('t2', 'summon', 1, 1, 3, [18, 4]), N('t3a', 'summon', 2, 0, 1, [1]), N('t3b', 'summon', 2, 1, 1, [1, 1.5]),
  N('t4', 'summon', 3, 0, 2, [6, 3]), N('t5', 'summon', 3, 1, 3, [0.2, 4, 1.5, 8]), N('t6a', 'summon', 4, 0, 1, [1, 0.8, 0.4, 6]), N('t6b', 'summon', 4, 1, 1, [10]),
  N('k1', 'cut', 1, 0, 3, [0.12]), N('k2', 'cut', 1, 1, 3, [0.08]), N('k3a', 'cut', 2, 0, 1, [2, 6, 24]), N('k3b', 'cut', 2, 1, 1, [0.5, 1.5]),
  N('k4', 'cut', 3, 0, 3, [0.15]), N('k5', 'cut', 3, 1, 2, [0.2, 6]), N('k6a', 'cut', 4, 0, 1, [4]), N('k6b', 'cut', 4, 1, 1, [4]),
];
/** Ranks in a tree that open rows 1..4. */
export const ROW_NEED = [0, 0, 3, 5, 10] as const;
export const TREE_MAX = 13, LETGO_MAX = 13;
/** Points from levels stop at level 32; the eight add one each. */
export const LEVEL_POINTS = 31, POINTS_MAX = 39;
const INDEX = new Map(NODES.map((n, i) => [n.id, i]));
export const nodeIndex = (id: string): number => { const i = INDEX.get(id); if (i === undefined) throw new Error('no skill node ' + id); return i; };
/** The forty digits of no ranks. */
export const SK_ZERO = '0'.repeat(NODES.length);
