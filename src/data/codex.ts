// What the crew knows (plan D): the bestiary, an entry for every creature and for each of the eight, and the codex, an
// entry for each place, country, site, matter, people, old thing and working of the ground. A step of a subject is the
// shared flag `cx:<subject>.<step>`; its text is `beast.<step>:<key>`, `eight.<step>:<key>` or `codex.<step>:<subject>`
// in docs/world/play/text/. Host and client read the same table.
import { BIOMES } from './biomes';
import { BLOCKS } from './blocks';
import { DIMS } from './dims';
import { ITEMS, item, TIERS } from './items';
import { BOSSES, MOB_LIST } from './mobs';

export type Step = 'sight' | 'kill' | 'habit' | 'once' | 'loss' | 'said' | 'seen' | 'read' | 'born' | 'sand';
export interface Subject {
  /** The subject as its flag writes it: a creature key, or `<kind>:<key>`. */
  key: string;
  list: 'beast' | 'codex';
  /** The steps in the order the window shows them. */
  steps: Step[];
  /** The heading (D.5), a name from docs/world/names.json. */
  name: string;
  /** The text id of each step. */
  text(step: Step): string;
}

export const BEAST_STEPS: Step[] = ['sight', 'kill', 'habit', 'once'];
export const EIGHT_STEPS: Step[] = ['sight', 'kill', 'loss', 'habit', 'once', 'said', 'born'];
/** An older animal's two steps (docs/rpg/DESIGN.md 0.9). */
export const ELDER_STEPS: Step[] = ['sight', 'kill'];
const SR: Step[] = ['seen', 'read'], SRB: Step[] = ['seen', 'read', 'born'], ALL4: Step[] = ['seen', 'read', 'born', 'sand'];

/** The names section I of the plan adds to names.json, by codex subject (and the two labels of the page). */
export const CODEX_NAMES: Record<string, string> = {
  codex: 'Known', bestiary: 'Creatures',
  'site:crossing': 'Stone Crossing', 'site:pan': 'Salt Pan', 'site:fold': 'Fold Corner', 'site:lone_tree': 'Island Tree', 'site:prints': 'Prints',
  'site:fire_ring': 'Sand-country Fire', 'site:burned_hearths': 'Burned Hearths', 'site:tree_floor': 'Tree Floor', 'site:quarry': 'Quarry',
  'site:column': 'Stone Column', 'site:lamp_row': 'Lamp Row', 'site:stump': 'Crystal Stump', 'site:shaft': 'Shaft', 'site:hearth': 'Hearthstone',
  'ground:floor': 'The Floor', 'ground:set': 'Set Ground', 'ground:way': 'The Way', 'ground:light': 'Light', 'ground:moon': 'The Moon',
  'ground:ward': 'House Ward', 'ground:hosts': 'Hosts', 'ground:mouth': 'The Mouth',
  'matter:lees': 'Lees', 'matter:salt': 'Salt', 'matter:remains': 'Raw Remains', 'matter:great_remains': 'Great Remains',
  'old:made_bait': 'Made Bait', 'old:old_bed': 'Old Bedroll',
  // step 5 (docs/rpg/DESIGN.md 0.9)
  'ground:rework': 'Rework', 'ground:settle': 'Leave It to Lie', 'ground:draw': 'What Draws', 'ground:held': 'A Held Stone', 'ground:grown': 'Gathering Again',
};
/** The structures the generator had before step 4, by the name names.json gives the kind; a killing floor goes by the
 *  name of its stone, so that the eight are told apart. */
const STRUCT_NAMES: Record<string, string> = { village: 'Village', ruin: 'Broken Store', dungeon: 'Sealed Store', cache1: 'Vault', cache2: 'Island Store',
  sand_store: 'Sand Store', sea_store: 'Sunk Store', mud_store: 'Mud Store', quarry_store: 'Quarry Store', air_store: 'Hung Store' };
/** The three peoples, by the names names.json gives them. */
const PEOPLE_NAMES: Record<string, string> = { 'people:peopls': 'Peopls', 'people:householders': 'Householders', 'people:sand': 'sand-country people' };

const blockName = (key: string): string => BLOCKS.find((b) => b.key === key)!.name;

/** The codex subjects other than countries and hardnesses, with their steps (`CODEX` of docs/world/play/surfaces.mjs). */
const CODEX: [string, Step[]][] = [
  ['place:0', SRB], ['place:1', SRB], ['place:2', SR],
  ['site:village', SRB], ['site:ruin', ALL4], ['site:dungeon', ALL4], ['site:cache1', SR], ['site:cache2', SR],
  ['site:arena1', ALL4], ['site:arena2', ALL4], ['site:arena3', SR], ['site:arena4', SR], ['site:arena5', SR], ['site:arena6', SR], ['site:arena7', SRB], ['site:arena8', ALL4],
  ['site:crossing', SR], ['site:pan', SR], ['site:fold', SR], ['site:lone_tree', SR], ['site:prints', SR], ['site:fire_ring', ALL4], ['site:burned_hearths', ['seen', 'born', 'sand']],
  ['site:tree_floor', SR], ['site:quarry', SR], ['site:column', SR], ['site:lamp_row', SR], ['site:stump', SR], ['site:shaft', SR], ['site:hearth', SRB],
  ['matter:gold', SR], ['matter:lees', ALL4], ['matter:crystal', ALL4], ['matter:salt', SR], ['matter:remains', ALL4], ['matter:great_remains', ALL4],
  ['people:householders', ['seen', 'read', 'sand']], ['people:sand', ALL4], ['people:peopls', ['read', 'born', 'sand']],
  ['old:cutter_saw', SR], ['old:ward_core', SR], ['old:pot_crystal', SR], ['old:made_bait', ALL4], ['old:old_bed', SRB], ['old:recall_stone', SRB], ['old:token', ['seen', 'read', 'sand']],
  ['ground:floor', SR], ['ground:set', SR], ['ground:way', ALL4], ['ground:light', SR], ['ground:moon', SRB], ['ground:ward', ALL4], ['ground:hosts', ALL4], ['ground:mouth', SRB],
  // step 5 (docs/rpg/DESIGN.md 0.9): a subject named by a thing a later part adds stands in the list once that thing exists
  ['ground:rework', ['seen']], ['ground:settle', ['seen']],
  ['old:hunter_harness', ['seen']], ['old:long_pike', ['seen']], ['old:stone_staff', ['seen']], ['old:flier_net', ['seen']], ['old:lees_jar', ['seen']],
  ['site:sand_store', ['seen', 'sand']], ['site:sea_store', ['seen']], ['site:mud_store', ['seen']], ['site:quarry_store', ['seen']], ['site:air_store', ['seen']],
  ['block:fitted_stone', ['seen']], ['ground:draw', ['seen']], ['ground:held', ['seen']], ['ground:grown', ['seen']],
];
/** Hardnesses householders dispute (6.2): these have a born step. */
const MATERIAL_BORN = new Set(['lumenite', 'cinder', 'umbrite']);

function codexName(key: string): string {
  if (CODEX_NAMES[key]) return CODEX_NAMES[key];
  if (PEOPLE_NAMES[key]) return PEOPLE_NAMES[key];
  const [kind, k] = key.split(':') as [string, string];
  if (kind === 'place') return DIMS[+k].name;
  if (kind === 'country') return BIOMES.find((b) => b.key === k)!.name;
  if (kind === 'material') return TIERS.find((t) => t.key === k)!.name;
  if (kind === 'site') return STRUCT_NAMES[k] ?? blockName('altar' + k.slice(5));
  if (key === 'matter:gold') return item('gold_bar').name;
  if (key === 'matter:crystal') return item('mana_crystal').name;
  if (key === 'old:ward_core') return blockName('ward_core');
  if (key === 'old:token') return item('ash_token').name;
  if (kind === 'old') return item(k).name;
  if (kind === 'block') return blockName(k);
  throw new Error(key);
}
/** Whether the thing a subject is named by is in the tables yet (an old thing of part 4, the fitted stone of part 8). */
const named = (key: string): boolean => {
  const [kind, k] = key.split(':') as [string, string];
  return kind === 'old' ? ITEMS.has(k) || k === 'ward_core' || k === 'token' || key in CODEX_NAMES : kind === 'block' ? BLOCKS.some((b) => b.key === k) : true;
};

const beast = (key: string, name: string, steps: Step[], pre: string): Subject => ({ key, list: 'beast', steps, name, text: (s) => pre + s + ':' + key });
const codex = (key: string, steps: Step[]): Subject => ({ key, list: 'codex', steps, name: codexName(key), text: (s) => 'codex.' + s + ':' + key });

/** Every subject, the bestiary first: the creatures in the order of the creature table, then the eight in their order. */
export const SUBJECTS: Subject[] = [
  ...MOB_LIST.filter((m) => m.ai !== 'npc' && m.ai !== 'boss').map((m) => beast(m.key, m.name, m.elder ? ELDER_STEPS : BEAST_STEPS, 'beast.')),
  ...BOSSES.map((m) => beast(m.key, m.name, EIGHT_STEPS, 'eight.')),
  ...CODEX.slice(0, 3).map(([k, s]) => codex(k, s)),
  ...BIOMES.map((b) => codex('country:' + b.key, SR)),
  ...CODEX.slice(3).filter(([k]) => named(k)).map(([k, s]) => codex(k, s)),
  ...TIERS.map((t) => codex('material:' + t.key, MATERIAL_BORN.has(t.key) ? SRB : SR)),
];
export const SUBJECT = new Map(SUBJECTS.map((s) => [s.key, s]));

/** The flag of a step. */
export const cxFlag = (subject: string, step: Step): string => 'cx:' + subject + '.' + step;
