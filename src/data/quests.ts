// The guide: an ordered chain of steps. Each is complete when its check passes, and the
// current one is always on screen, so there is always a next thing to do.
import { tx } from '../core/text';

export interface Quest { key: string; chapter: string; title: string; hint: string; have?: [string, number]; flag?: string; level?: number; where?: string }
/** The seven chapters by the names names.json gives `chapter:1` to `chapter:7` (plan E.1). */
export const CHAPTER_NAMES = ['Empty Hands', 'Iron and Root', 'The Deep Stone', 'Under the World', 'Above the World', 'The Dark Night', 'After the Last'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** The numeral and the name, joined with a full stop and a space, since the font has no middle dot. */
export const CHAPTERS = CHAPTER_NAMES.map((n, i) => ROMAN[i] + '. ' + n);
const C = CHAPTERS;
export const QUESTS: Quest[] = [
  { key: 'wood', chapter: C[0], title: tx('task.title:wood'), hint: tx('task.how:wood'), have: ['#log', 4] },
  { key: 'bench', chapter: C[0], title: tx('task.title:bench'), hint: tx('task.how:bench'), flag: 'craft:workbench' },
  { key: 'woodpick', chapter: C[0], title: tx('task.title:woodpick'), hint: tx('task.how:woodpick'), flag: 'craft:wood_pickaxe' },
  { key: 'stonepick', chapter: C[0], title: tx('task.title:stonepick'), hint: tx('task.how:stonepick'), flag: 'craft:stone_pickaxe' },
  { key: 'torch', chapter: C[0], title: tx('task.title:torch'), hint: tx('task.how:torch'), flag: 'craft:torch' },
  { key: 'furnace', chapter: C[0], title: tx('task.title:furnace'), hint: tx('task.how:furnace'), flag: 'craft:furnace' },
  { key: 'iron', chapter: C[1], title: tx('task.title:iron'), hint: tx('task.how:iron'), have: ['iron_bar', 3] },
  { key: 'anvil', chapter: C[1], title: tx('task.title:anvil'), hint: tx('task.how:anvil'), flag: 'craft:anvil' },
  { key: 'ironpick', chapter: C[1], title: tx('task.title:ironpick'), hint: tx('task.how:ironpick'), flag: 'craft:iron_pickaxe' },
  { key: 'house', chapter: C[1], title: tx('task.title:house'), hint: tx('task.how:house'), flag: 'npc:wayfinder' },
  { key: 'idol', chapter: C[1], title: tx('task.title:idol'), hint: tx('task.how:idol'), have: ['verdant_idol', 1] },
  { key: 'boss1', chapter: C[1], title: tx('task.title:boss1'), hint: tx('task.how:boss1'), flag: 'boss:1', where: 'arena1' },
  { key: 'tinker', chapter: C[2], title: tx('task.title:tinker'), hint: tx('task.how:tinker'), flag: 'craft:tinker_bench' },
  { key: 'lumenite', chapter: C[2], title: tx('task.title:lumenite'), hint: tx('task.how:lumenite'), have: ['lumenite', 3] },
  { key: 'lumpick', chapter: C[2], title: tx('task.title:lumpick'), hint: tx('task.how:lumpick'), flag: 'craft:lumenite_pickaxe' },
  { key: 'lure', chapter: C[2], title: tx('task.title:lure'), hint: tx('task.how:lure'), have: ['sunken_lure', 1] },
  { key: 'boss2', chapter: C[2], title: tx('task.title:boss2'), hint: tx('task.how:boss2'), flag: 'boss:2', where: 'arena2' },
  { key: 'emberforge', chapter: C[2], title: tx('task.title:emberforge'), hint: tx('task.how:emberforge'), flag: 'craft:emberforge' },
  { key: 'cinder', chapter: C[2], title: tx('task.title:cinder'), hint: tx('task.how:cinder'), have: ['cinder_bar', 5] },
  { key: 'bell', chapter: C[2], title: tx('task.title:bell'), hint: tx('task.how:bell'), have: ['warden_bell', 1] },
  { key: 'boss3', chapter: C[2], title: tx('task.title:boss3'), hint: tx('task.how:boss3'), flag: 'boss:3', where: 'arena3' },
  { key: 'gate1', chapter: C[3], title: tx('task.title:gate1'), hint: tx('task.how:gate1'), flag: 'craft:hollow_gate_kit' },
  { key: 'dim1', chapter: C[3], title: tx('task.title:dim1'), hint: tx('task.how:dim1'), flag: 'dim:1' },
  { key: 'umbrite', chapter: C[3], title: tx('task.title:umbrite'), hint: tx('task.how:umbrite'), have: ['umbrite_bar', 5] },
  { key: 'censer', chapter: C[3], title: tx('task.title:censer'), hint: tx('task.how:censer'), have: ['spore_censer', 1] },
  { key: 'boss4', chapter: C[3], title: tx('task.title:boss4'), hint: tx('task.how:boss4'), flag: 'boss:4', where: 'arena4' },
  { key: 'voidkiln', chapter: C[3], title: tx('task.title:voidkiln'), hint: tx('task.how:voidkiln'), flag: 'craft:voidkiln' },
  { key: 'noctrium', chapter: C[3], title: tx('task.title:noctrium'), hint: tx('task.how:noctrium'), have: ['noctrium_bar', 5] },
  { key: 'kite', chapter: C[4], title: tx('task.title:kite'), hint: tx('task.how:kite'), have: ['storm_kite', 1] },
  { key: 'boss5', chapter: C[4], title: tx('task.title:boss5'), hint: tx('task.how:boss5'), flag: 'boss:5', where: 'arena5' },
  { key: 'gate2', chapter: C[4], title: tx('task.title:gate2'), hint: tx('task.how:gate2'), flag: 'craft:rift_gate_kit' },
  { key: 'dim2', chapter: C[4], title: tx('task.title:dim2'), hint: tx('task.how:dim2'), flag: 'dim:2' },
  { key: 'aether', chapter: C[4], title: tx('task.title:aether'), hint: tx('task.how:aether'), have: ['aether_bar', 5] },
  { key: 'lens', chapter: C[4], title: tx('task.title:lens'), hint: tx('task.how:lens'), have: ['prism_lens', 1] },
  { key: 'boss6', chapter: C[4], title: tx('task.title:boss6'), hint: tx('task.how:boss6'), flag: 'boss:6', where: 'arena6' },
  { key: 'crucible', chapter: C[5], title: tx('task.title:crucible'), hint: tx('task.how:crucible'), flag: 'craft:prism_crucible' },
  { key: 'prism', chapter: C[5], title: tx('task.title:prism'), hint: tx('task.how:prism'), have: ['prism_bar', 5] },
  { key: 'slivers', chapter: C[5], title: tx('task.title:slivers'), hint: tx('task.how:slivers'), have: ['moon_sliver', 3] },
  { key: 'mask', chapter: C[5], title: tx('task.title:mask'), hint: tx('task.how:mask'), have: ['eclipse_mask', 1] },
  { key: 'boss7', chapter: C[5], title: tx('task.title:boss7'), hint: tx('task.how:boss7'), flag: 'boss:7', where: 'arena7' },
  { key: 'eclforge', chapter: C[5], title: tx('task.title:eclforge'), hint: tx('task.how:eclforge'), flag: 'craft:eclipse_forge' },
  { key: 'eclipse', chapter: C[5], title: tx('task.title:eclipse'), hint: tx('task.how:eclipse'), have: ['eclipse_bar', 3] },
  { key: 'key', chapter: C[5], title: tx('task.title:key'), hint: tx('task.how:key'), have: ['cairn_key', 1] },
  { key: 'boss8', chapter: C[5], title: tx('task.title:boss8'), hint: tx('task.how:boss8'), flag: 'boss:8', where: 'arena8' },
  { key: 'end', chapter: C[6], title: tx('task.title:end'), hint: tx('task.how:end'), flag: 'never' },
];
