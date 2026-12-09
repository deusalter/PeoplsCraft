// Every sentence the game shows, from the text files of docs/world/play/text/, bundled into the build. The host,
// the solo worker and the client read the same table, so a toast made in src/sim is written in the words the client
// would use. An id is "<surface>:<key>", as docs/world/play/text/_surfaces.json lists it.
import creatures from '../../docs/world/play/text/creatures.json';
import itemsA from '../../docs/world/play/text/items-a.json';
import itemsB from '../../docs/world/play/text/items-b.json';
import people from '../../docs/world/play/text/people.json';
import sites from '../../docs/world/play/text/sites.json';
import system from '../../docs/world/play/text/system.json';
import rpgHarm from '../../docs/world/play/text/rpg-harm.json';
import rpgSkills from '../../docs/world/play/text/rpg-skills.json';
import rpgGear from '../../docs/world/play/text/rpg-gear.json';
import rpgStanding from '../../docs/world/play/text/rpg-standing.json';
import rpgAsks from '../../docs/world/play/text/rpg-asks.json';
import rpgElders from '../../docs/world/play/text/rpg-elders.json';
import rpgStores from '../../docs/world/play/text/rpg-stores.json';
import rpgMap from '../../docs/world/play/text/rpg-map.json';
import rpgTurn from '../../docs/world/play/text/rpg-turn.json';
import rpgStones from '../../docs/world/play/text/rpg-stones.json';
import uiCore from '../../docs/world/play/text/ui-core.json';
import uiBenches from '../../docs/world/play/text/ui-benches.json';
import uiBooks from '../../docs/world/play/text/ui-books.json';
import uiCrew from '../../docs/world/play/text/ui-crew.json';
import uiMenus from '../../docs/world/play/text/ui-menus.json';
import { GAME_TITLE } from './constants';

type Value = string | string[];
// the six files of step 4, the ten of step 5 (docs/rpg/DESIGN.md 0.8), one for each part, and the five of step 6, one for
// each builder of the drawn interface (docs/ui/WIRING.md 1.8)
const TEXT: Record<string, Value> = Object.assign({}, itemsA, itemsB, creatures, people, sites, system,
  rpgHarm, rpgSkills, rpgGear, rpgStanding, rpgAsks, rpgElders, rpgStores, rpgMap, rpgTurn, rpgStones,
  uiCore, uiBenches, uiBooks, uiCrew, uiMenus) as Record<string, Value>;

export type Slots = Record<string, string | number>;

const fill = (s: string, slots?: Slots): string => (slots ? s.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in slots ? String(slots[k]) : m)) : s);

/** Whether the files have text for `id`. */
export const hasText = (id: string): boolean => typeof TEXT[id] === 'string' || Array.isArray(TEXT[id]);

/** The text of `id` with its slots filled; the first line where the entry is a list. An id with no text gives '',
 *  never the id itself. */
export function tx(id: string, slots?: Slots): string {
  const v = TEXT[id];
  return fill(typeof v === 'string' ? v : Array.isArray(v) ? (v[0] ?? '') : '', slots);
}

/** The lines of a list entry (a single string is a list of one). */
export function txLines(id: string, slots?: Slots): string[] {
  const v = TEXT[id];
  return (typeof v === 'string' ? [v] : Array.isArray(v) ? v : []).map((s) => fill(s, slots));
}

/** Every id the files hold, for the tests. */
export const textIds = (): string[] => Object.keys(TEXT);

/** The name of the game, in capitals, as headings write it (`menu:game_name`). */
export const gameName = (): string => tx('menu:game_name', { title: GAME_TITLE.toUpperCase() });

/** `{a}, {b}` for the pieces code joins, where the font has no middle dot. */
export const joined = (...parts: (string | null | undefined | false)[]): string => parts.filter((p): p is string => !!p).join(', ');

/** The names of the three places by number, where a line says where a player is or goes (`{place}`). */
export const PLACES = ['realm:place.0', 'realm:place.1', 'realm:place.2'] as const;
