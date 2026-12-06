// What townsfolk ask of a crew (docs/rpg/DESIGN.md 5.2, 5.3): one row for each thing one of them can ask. The index of a
// row is its wire form, so rows are only ever added at the end.
import { type Item, item, itemRarity } from './items';
import { NPCS } from './npcs';
export type AskKind = 'do' | 'bring' | 'tell';
export interface AskTemplate {
  id: string; asker: string;                 // NpcDef key
  kind: AskKind;
  bring?: [item: string, n: number][];       // for 'bring'; 'ore' fills its item at offer time
  coins: number | 'elder' | 'ore'; tokens?: number;
  standing: ['h' | 's', number];
  offered: string;                           // name of a condition function in src/sim/asks.ts
}
export const ASKS: readonly AskTemplate[] = [
  { id: 'stock', asker: 'wayfinder', kind: 'do', coins: 40, standing: ['h', 30], offered: 'stock' },
  { id: 'nest', asker: 'wayfinder', kind: 'do', coins: 30, standing: ['h', 25], offered: 'nest' },
  { id: 'floor', asker: 'wayfinder', kind: 'do', coins: 20, standing: ['h', 20], offered: 'floor' },
  { id: 'elder', asker: 'wayfinder', kind: 'do', coins: 'elder', standing: ['h', 30], offered: 'elder' },
  { id: 'hide', asker: 'provisioner', kind: 'bring', bring: [['hide', 12], ['raw_meat', 12]], coins: 50, standing: ['h', 15], offered: 'always' },
  { id: 'coal', asker: 'provisioner', kind: 'bring', bring: [['coal', 32]], coins: 40, standing: ['h', 15], offered: 'always' },
  { id: 'ore', asker: 'smith', kind: 'bring', bring: [['', 8]], coins: 'ore', standing: ['h', 20], offered: 'ore' },
  { id: 'fresh', asker: 'apothecary', kind: 'bring', bring: [['heartroot', 1]], coins: 45, standing: ['h', 15], offered: 'fresh' },
  { id: 'caps', asker: 'apothecary', kind: 'bring', bring: [['glowshroom', 12]], coins: 60, standing: ['h', 20], offered: 'caps' },
  { id: 'rust', asker: 'tinker', kind: 'bring', coins: 50, standing: ['h', 15], offered: 'always' },
  { id: 'lines', asker: 'runescribe', kind: 'do', coins: 30, standing: ['h', 20], offered: 'lines' },
  { id: 'breed', asker: 'beastcaller', kind: 'tell', coins: 30, standing: ['h', 20], offered: 'breed' },
  { id: 'sandstore', asker: 'deserter', kind: 'do', coins: 0, tokens: 4, standing: ['s', 30], offered: 'sandstore' },
  { id: 'altar2', asker: 'deserter', kind: 'do', coins: 0, tokens: 2, standing: ['s', 20], offered: 'altar2' },
  { id: 'fuel', asker: 'deserter', kind: 'do', coins: 0, tokens: 2, standing: ['s', 30], offered: 'fuel' },
];
export const ASK_INDEX = new Map(ASKS.map((t, i) => [t.id, i]));

/** The states of an open ask (`Ask.st`, 5.4): offered; met and paid; lapsed; met with nobody yet paid, who is paid by
 *  talking to the asker. A met or lapsed ask stands in the list until the next dawn brings the asker's next. */
export const OPEN = 0, MET = 1, LAPSED = 2, TOLD = 3;
/** Strides: how far from home a village (`stock`) may lie, how near another housed townsperson may be to it; how far a
 *  nest (`nest`, `breed`), an older animal (`elder`), a sand store (`sandstore`) is looked for. */
export const STOCK_MIN = 96, STOCK_MAX = 800, STOCK_ALONE = 64, NEST_R = 600, ELDER_R = 800, SAND_R = 1200;
/** What a stocked house holds (`stock`): 8 food items and 4 torches in one chest. */
export const STOCK_FOOD = 8, STOCK_TORCH = 4;
/** `floor`: a player within this of the altar. `fuel`: items within this of the fire, and how many. `altar2`: days. */
export const FLOOR_R = 12, FUEL_R = 16, FUEL_N = 24, ALTAR2_DAYS = 8;
/** The altars of the living ground an ask may name (5.2), in the order the lowest is taken. */
export const GROUND_ALTARS = [1, 2, 3, 5, 7, 8] as const;
/** The five older animals of the living ground's surface that the bounty names (5.2); never the four of a sealed store,
 *  the hollow or the islands. Mahakaddam only at its swamp sites, never in the Mud Store. */
export const BOUNTY_ELDERS = ['elder_shade', 'elder_lurker', 'elder_stalker', 'elder_thorn', 'elder_bat'] as const;
/** The trinket `rust` takes: of this grade or more. */
export const RUST_GRADE = 2;
/** Whether `rust` takes this stack: a trinket of `RUST_GRADE` or more that the tinker does not sell herself (5.2). */
export function rustTakes(it: Item): boolean {
  if (!item(it.k).acc || itemRarity(it) < RUST_GRADE) return false;
  return !NPCS.find((n) => n.key === 'tinker')!.goods.some((g) => g[0] === it.k);
}
/** Pay of the bounty: `60 + 10 * difficulty()` to each player paid for the kill. */
export const elderCoins = (d: number): number => 60 + 10 * d;
/** Experience to every online player when an ask is paid (the Guide's step pay). */
export const askXp = (d: number): number => 15 + 6 * d;
/** A bring ask's coins and counts as the world has hardened (5.2), fixed when it is offered. `fresh` and `rust` bring one
 *  piece, and `ore` keeps its count and its price. */
export function grownCoins(c: number, d: number): number { return Math.round(c * (1 + 0.5 * d)); }
export function grownCount(n: number, d: number): number { return Math.ceil(n * (1 + 0.25 * d)); }
export const FIXED_COUNT = new Set(['ore', 'fresh', 'rust']);
