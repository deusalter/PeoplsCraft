// The tooltip of an item as a model (docs/rpg/DESIGN.md 4.9): no DOM, read by the kit's tooltip (src/ui/play/stack.ts) and the web shell's `drawTip` (src/ui/web/shell.ts). Part 1 moved
// today's tooltip here unchanged; part 4 adds the harm line of 2.11 and the old things' notes.
import { hasText, tx, txLines } from '../../core/text';
import { BLOCKS } from '../../data/blocks';
import { type Item, MOD_BY_KEY, RARITY, STYLE_INFO, type Stats, item, itemName, itemRarity, setBonus } from '../../data/items';
import { sourceOf } from '../../data/sources';
import { weaponHarm } from '../../data/harm';
import type { Slot } from '../../sim/inventory';
import { type Colour, GRADES } from '../kit/palette';

/** One line of a tooltip: its class in the window's style sheet and its text. */
export interface TipRow { cls: string; text: string; style?: string }
export interface TipModel {
  name: string; color: string; grade: string; kind: string;
  /** Lines made from numbers, the lines of what it does, and an old thing's note (null for any other item). */
  numbers: string[]; does: string[]; note: string[] | null;
  /** Every line under the heading, in the order drawn. */
  rows: TipRow[];
  /** Drawn after the rows, as the window gives them: the comparison with what is worn or held, the price and the hint. */
  compare: string; after: string;
  /** The same tooltip in the palette, for the drawn interface (docs/ui/DIRECTION.md 5.12): the name's colour (the
   *  grade's), the frame's, a named old thing's second frame, and every line under the name with its colour. */
  nameC: Colour; frame: Colour; named: boolean; lines: { text: string; c: Colour }[];
}
/** The palette colour of each class of line: numbers and what it does in salt, better and worse, the set line in arm
 *  blue (grey while the set is not complete), the telling and where a thing is found in grey. */
const ROW_COLOUR: Record<string, Colour> = { ln: 'salt', gd: 'growth.lt', bd: 'blood.lt', st: 'arm.lt', ds: 'root.4', src: 'root.4' };
/** A set line not yet complete is written with a second class after its own. */
export const rowColour = (cls: string): Colour => (cls.includes(' ') ? 'root.4' : ROW_COLOUR[cls] ?? 'salt');
/** The name of each bonus, and whether its number is a fraction written as a percentage. */
export const STAT_TEXT: Record<string, [string, boolean]> = {
  melee: ['stat:melee', true], ranged: ['stat:ranged', true], magic: ['stat:magic', true], summon: ['stat:summon', true], dmg: ['stat:dmg', true], crit: ['stat:crit', true],
  def: ['stat:def', false], hp: ['stat:hp', false], mana: ['stat:mana', false], manaRegen: ['stat:manaRegen', false], regen: ['stat:regen', false], speed: ['stat:speed', true],
  jump: ['stat:jump', true], minions: ['stat:minions', false], mining: ['stat:mining', true], atkSpeed: ['stat:atkSpeed', true], knockRes: ['stat:knockRes', true], pickup: ['stat:pickup', false],
  thorns: ['stat:thorns', true], dodge: ['stat:dodge', true], luck: ['stat:luck', true], swim: ['stat:swim', true], reach: ['stat:reach', false],
};
export function statRows(s: Stats | undefined, cls = 'gd'): TipRow[] {
  const out: TipRow[] = [];
  if (!s) return out;
  for (const k in s) {
    const v = (s as Record<string, number>)[k], t = STAT_TEXT[k];
    if (!t) continue;
    const txt = t[1] ? `${v > 0 ? '+' : ''}${Math.round(v * 100)}%` : `${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}`;
    out.push({ cls: v < 0 ? 'bd' : cls, text: `${txt} ${tx(t[0])}` });
  }
  return out;
}
export interface TipInput { armor: readonly Slot[]; weaponNums: [dmg: number, dps: number]; compare: string; after: string }
/** The tooltip of `s`; `ctx`: where it is shown. */
export function tipModel(s: Item, ctx: 'slot' | 'buy' | 'recipe', o: TipInput): TipModel {
  const d = item(s.k), r = itemRarity(s);
  const material = !(d.weapon || d.tool || d.armor || d.acc || d.food || d.block !== undefined || d.use);
  const kind = d.weapon && !d.tool ? tx('tip:kind.weapon', { style: STYLE_INFO[d.weapon.style].label }) : d.tool ? tx('tip:kind.tool') : d.armor ? tx('tip:kind.armour') : d.acc ? tx('tip:kind.trinket') : d.food ? tx('tip:kind.food') : d.block !== undefined ? tx('tip:kind.block') : d.use ? tx('tip:kind.usable') : tx('tip:kind.material');
  const rows: TipRow[] = [], numbers: string[] = [], does: string[] = [];
  const ln = (text: string): void => { rows.push({ cls: 'ln', text }); numbers.push(text); };
  if (d.weapon) {
    const wpn = d.weapon, [dmg, dps] = o.weaponNums;
    ln(tx('tip:damage', { n: dmg, style: STYLE_INFO[wpn.style].label.toLowerCase() }));
    if (!wpn.minion) ln(tx('tip:rate', { rate: wpn.rate.toFixed(1), dps }));
    if (wpn.mana) ln(tx('tip:uses_arm', { n: wpn.mana }));
    if (wpn.ammo) ln(tx('tip:uses_arrows'));
    // docs/rpg/DESIGN.md 2.11: the kind of harm it deals
    if (!wpn.minion) ln(tx('tip:harm_kind', { kind: tx('harm.name:' + weaponHarm(d)) }));
  }
  if (d.tool) ln(tx('tip:mining', { power: d.tool.power, speed: d.tool.speed }));
  if (d.ammoDmg) ln(tx('tip:arrow_damage', { n: d.ammoDmg }));
  // docs/rpg/DESIGN.md 2.11: the Jalit arrowhead burns (2.2)
  if (s.k === 'ember_arrow') { rows.push({ cls: 'gd', text: tx('tip:burns') }); does.push(tx('tip:burns')); }
  rows.push(...statRows(d.stats));
  if (s.m) rows.push(...statRows(MOD_BY_KEY.get(s.m)!.stats));
  if (d.armor) {
    const b = setBonus(d.armor.set), n = o.armor.filter((a) => a && item(a.k).armor?.set === d.armor!.set).length;
    if (b) rows.push({ cls: n >= 3 ? 'st' : 'st off', text: tx('tip:set', { n, bonus: b.text }) });
  }
  if (d.food) ln(tx('tip:food', { n: d.food }));
  if (d.heal) ln(tx('tip:heal', { n: d.heal }));
  if (d.restoreMana) ln(tx('tip:arm', { n: d.restoreMana }));
  if (d.fuel) ln(tx('tip:fuel', { n: d.fuel }));
  if (d.block !== undefined && BLOCKS[d.block].light) ln(tx('tip:light'));
  if (d.desc) { rows.push({ cls: 'ds', text: d.desc }); does.push(d.desc); }
  if (s.m && hasText('mod.desc:' + s.m)) rows.push({ cls: 'ds', text: tx('mod.desc:' + s.m) });
  else if (material && ctx !== 'recipe') { const src = sourceOf(s.k); if (src) rows.push({ cls: 'src', text: src, style: 'margin:4px 0 0' }); }
  // docs/rpg/DESIGN.md 4.9: an old thing carries an arrival's working note
  const note = d.tags?.includes('old') && hasText('old.note:' + s.k) ? txLines('old.note:' + s.k) : null;
  if (note) for (const l of note) rows.push({ cls: 'src', text: l });
  const g = GRADES[Math.max(0, Math.min(6, r))];
  const lines = [{ text: tx('tip:kind', { grade: RARITY[r].name, kind }), c: 'root.4' as Colour }, ...rows.map((w) => ({ text: w.text, c: rowColour(w.cls) }))];
  return { name: itemName(s), color: RARITY[r].color, grade: RARITY[r].name, kind, numbers, does, note, rows, compare: o.compare, after: o.after,
    nameC: g.dark, frame: g.frame, named: !!note, lines };
}
