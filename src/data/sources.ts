// Where an item comes from, derived from the other tables (smelting, recipes, block and creature drops,
// traders, loot), so tooltips can say how to get a missing ingredient. Built on first use.
import { BLOCKS } from './blocks';
import { ITEMS, item } from './items';
import { LOOT } from './loot';
import { MOB_LIST } from './mobs';
import { NPCS } from './npcs';
import { RECIPES, SMELTS, STATION_NAMES } from './recipes';
import { joined, tx } from '../core/text';

/** The words for a kind of ingredient (a `#` key of the recipes), which fill `{tag}`. */
const TAG_NAMES: Record<string, string> = { log: 'tag.name:log', planks: 'tag.name:planks' };
export const tagName = (tag: string): string => tx(TAG_NAMES[tag] ?? '');

let map: Map<string, string[]> | null = null;

function build(): Map<string, string[]> {
  const m = new Map<string, string[]>();
  const put = (k: string, src: string): void => { let l = m.get(k); if (!l) m.set(k, (l = [])); if (l.length < 2 && !l.includes(src)) l.push(src); };
  const nameOf = (want: string): string => (want[0] === '#' ? tx('tip:src.any_in', { tag: tagName(want.slice(1)) }) : item(want).name);
  for (const s of SMELTS) put(s.out, tx('tip:src.smelt', { item: nameOf(s.in) }));
  for (const r of RECIPES) put(r.out, r.station === 'hand' ? tx('tip:src.hand') : tx('tip:src.station', { station: STATION_NAMES[r.station] }));
  const natural: string[] = [];
  for (const b of BLOCKS) for (const d of b.drops) if (ITEMS.has(d[0])) { if (d[0] === b.key) natural.push(d[0]); else put(d[0], tx('tip:src.mine', { block: b.name })); }
  for (const mb of MOB_LIST) for (const k of [...mb.drops.map((d) => d[0]), ...(mb.elder?.remains ? [mb.elder.remains] : [])]) put(k, tx(mb.boss ? 'tip:src.dropped_great' : 'tip:src.dropped', { name: mb.name }));
  for (const n of NPCS) for (const g of n.goods) put(g[0], tx('tip:src.sold', { name: n.name }));
  for (const t of Object.values(LOOT)) for (const e of [...t.entries, ...(t.always ?? [])]) put(e[0], tx('tip:src.chests'));
  // a block that only drops itself: say so only when nothing better is known (crafted blocks drop themselves too)
  for (const k of natural) if (!m.has(k)) put(k, tx('tip:src.world'));
  return m;
}

/** One line naming up to two ways to get an item ('' when none is known). */
export function sourceOf(key: string): string {
  if (key[0] === '#') return tx('tip:src.any', { tag: tagName(key.slice(1)) });
  if (!map) map = build();
  return joined(...(map.get(key) ?? []));
}
