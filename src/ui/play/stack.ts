// A stack and its tooltip as the kit draws them, from the real item (docs/ui/WIRING.md 2.1, DIRECTION 5.12): the name in
// its grade's colour, the grade and kind in grey, the lines of `tipModel` in theirs, what it changes against what is
// worn or held, its price at an open shop, and what the mouse does here.
import { joined, tx } from '../../core/text';
import { type Item, MOD_BY_KEY, RARITY, type Stats, item, itemName, itemRarity, matches, setBonus } from '../../data/items';
import { type Recipe, STATION_NAMES } from '../../data/recipes';
import { sourceOf, tagName } from '../../data/sources';
import { type Slot, type Inventory, needs } from '../../sim/inventory';
import { sellPrice, smeltable } from '../../sim/rules';
import type { PlayerStats } from '../../sim/stats';
import type { Tip, TipLine } from '../kit/node';
import { GRADES } from '../kit/palette';
import type { Stack } from '../kit/screens/play/port';
import { type GearCompareModel, gearCompareModel } from '../models/gearCompare';
import { STAT_TEXT, type TipModel, tipModel } from '../models/tip';

/** Where a stack stands, as the tooltip's hints and comparisons need to know. */
export type PlaceKind = 'inv' | 'armor' | 'acc' | 'craft' | 'out' | 'box' | 'fin' | 'ffuel' | 'fout' | 'bench' | 'none';

export interface TipCtx {
  inv: Inventory;
  stats: PlayerStats;
  flags: ReadonlySet<string>;
  /** Where the stack stands, and its index there. */
  kind: PlaceKind;
  i: number;
  /** The open window: a shop buys what is Shift-pressed; a chest or a furnace takes it. */
  shop?: boolean; chest?: boolean; forgeLevel?: number;
  /** A precious thing's first Shift at a shop was refused: the next sells it. */
  again?: boolean;
}

export const toItem = (s: Stack): Item => ({ k: s.key, n: s.n, ...(s.mod ? { m: s.mod } : {}) });
export const toStack = (it: Slot): Stack | null => (it ? { key: it.k, n: it.n, ...(it.m ? { mod: it.m } : {}) } : null);

const SA: Record<string, number> = {}, SB: Record<string, number> = {};
/** An item's own stats and its modifier's, summed into `out` (cleared first). */
function gearStats(it: Item, out: Record<string, number>): void {
  for (const k in out) out[k] = 0;
  const add = (st?: Stats): void => { if (st) for (const k in st) out[k] = (out[k] ?? 0) + (st as Record<string, number>)[k]; };
  add(item(it.k).stats); if (it.m) add(MOD_BY_KEY.get(it.m)?.stats);
}

/** The held weapon's modifier is already folded into the player's totals: taken out to judge another weapon. */
function heldMod(inv: Inventory, key: string): number {
  const h = inv.held();
  if (!h || !h.m || !item(h.k).weapon) return 0;
  return (MOD_BY_KEY.get(h.m)?.stats as Record<string, number> | undefined)?.[key] ?? 0;
}

/** Harm a hit and harm a second for a weapon stack as if it were held. */
export function weaponNums(inv: Inventory, stats: PlayerStats, s: Item): [number, number] {
  const wpn = item(s.k).weapon!, d = stats.d as Record<string, number>, ms = (s.m ? MOD_BY_KEY.get(s.m)?.stats : undefined) as Record<string, number> | undefined;
  const mult = 1 + d[wpn.style] + d.dmg - heldMod(inv, wpn.style) - heldMod(inv, 'dmg') + (ms?.[wpn.style] ?? 0) + (ms?.dmg ?? 0);
  const rate = wpn.rate * (1 + d.atkSpeed - heldMod(inv, 'atkSpeed') + (ms?.atkSpeed ?? 0));
  return [Math.round(wpn.dmg * mult), Math.round(wpn.dmg * mult * rate)];
}

/** A price as the kit draws one: the jar mark and the figure, with no word to agree with it. */
export const price = (n: number): string => `{lees} ${n}`;

const ARMOUR_SLOTS = ['win:slot.head', 'win:slot.body', 'win:slot.legs'];
const sign = (x: number): string => (x > 0 ? '+' : '');

/** Verdict header + color-coded stat-delta chips from `gearCompareModel`, formatted for dark tooltip plates. */
function gearDeltaLines(cmp: GearCompareModel): TipLine[] {
  const out: TipLine[] = [{ text: cmp.verdictLabel.toUpperCase(), c: cmp.verdictTone, rule: true }];
  if (cmp.verdict === 'equipped') return out;
  const changed = cmp.deltas.filter((r) => r.delta !== 0);
  const picks = (changed.length ? changed : cmp.deltas).slice(0, 4);
  for (const row of picks) {
    out.push({ text: `${row.label} ${row.formatted}`, c: row.tone });
  }
  return out;
}

/** What a candidate changes against what is worn or held, as lines. */
function compare(s: Item, c: TipCtx): TipLine[] {
  const inv = c.inv, d = item(s.k), out: TipLine[] = [];
  const sameSlot = c.kind === 'armor' || c.kind === 'acc' || (c.kind === 'inv' && c.i === inv.sel && !!d.weapon);
  const cmp = gearCompareModel(s, inv, { sameSlot });
  const deltaBlock = cmp ? gearDeltaLines(cmp) : [];
  let other: Slot = null;
  if (d.armor && c.kind !== 'armor') {
    other = inv.armor[d.armor.slot];
    if (!other) return [...deltaBlock, { text: tx('tip:slot_empty', { slot: tx(ARMOUR_SLOTS[d.armor.slot]) }), c: 'root.4' }];
    const set = d.armor.set, os = item(other.k).armor?.set;
    let worn = 0; for (const a of inv.armor) if (a && item(a.k).armor?.set === set) worn++;
    const after = worn - (os === set ? 1 : 0) + 1;
    if (worn < 3 && after >= 3) out.push({ text: tx('tip:set_completes', { bonus: setBonus(set)?.text ?? '' }), c: 'arm.lt' });
    if (os && os !== set && c.stats.sets.includes(os)) out.push({ text: tx('tip:set_breaks', { bonus: setBonus(os)?.text ?? '' }), c: 'blood.lt' });
  } else if (d.weapon && !d.weapon.minion && !d.tool) {
    const held = inv.held();
    const here = c.kind === 'inv' ? inv.slots[c.i] : null;
    if (held && held !== here && item(held.k).weapon?.style === d.weapon.style) {
      other = held;
      const a = weaponNums(inv, c.stats, s), b = weaponNums(inv, c.stats, held), dd = a[0] - b[0], dp = a[1] - b[1];
      if (dd) out.push({ text: tx('tip:cmp_damage', { n: sign(dd) + dd }), c: dd > 0 ? 'growth.lt' : 'blood.lt' });
      if (dp) out.push({ text: tx('tip:cmp_dps', { n: sign(dp) + dp }), c: dp > 0 ? 'growth.lt' : 'blood.lt' });
    }
  } else if (d.acc && c.kind !== 'acc') {
    for (const a of inv.acc) if (a && a.k === s.k) return [...deltaBlock, { text: tx('tip:worn'), c: 'blood.lt' }];
    return deltaBlock;
  }
  if (!other) return [...deltaBlock, ...out];
  gearStats(s, SA); gearStats(other, SB);
  for (const k in STAT_TEXT) {
    const x = (SA[k] ?? 0) - (SB[k] ?? 0);
    if (Math.abs(x) < 1e-6) continue;
    const t = STAT_TEXT[k], txt = t[1] ? `${sign(x)}${Math.round(x * 100)}%` : `${sign(x)}${Math.round(x * 10) / 10}`;
    out.push({ text: `${txt} ${tx(t[0])}`, c: x > 0 ? 'growth.lt' : 'blood.lt' });
  }
  return [...deltaBlock, { text: tx('tip:compared', { name: itemName(other) }), c: 'root.4' }, ...(out.length ? out : [{ text: tx('tip:no_difference'), c: 'salt' as const }])];
}

/** What Shift and the right button do on this slot now, as the tooltip's last line. */
function clickHint(s: Item, c: TipCtx): string {
  const d = item(s.k);
  let sh = '';
  if (c.kind === 'inv') {
    if (c.shop) sh = c.again ? tx('ui.core:sell_again') : tx('tip:sell_stack', { n: sellPrice(s.k, c.flags) * s.n });
    else if (c.chest) sh = tx('tip:to_chest');
    else if (c.forgeLevel !== undefined) sh = smeltable(s.k, c.forgeLevel) || d.fuel ? tx('tip:to_forge') : '';
    else if (d.armor || d.acc) sh = tx('tip:equip');
    else sh = c.i < 9 ? tx('tip:to_pack') : tx('tip:to_hotbar');
  } else if (c.kind !== 'out' && c.kind !== 'none') sh = tx('tip:take');
  return joined(sh, s.n > 1 && c.kind !== 'fout' && c.kind !== 'out' && c.kind !== 'none' && tx('tip:take_half'));
}

/** The tooltip of a stack where it stands. */
/**
 * The model's lines with an old thing's note set off (5.12): a rule over it, its own warm ink, its first line always
 * and the rest while Shift is held, a line saying so while it is not. The note is the model's last rows.
 */
function noted(m: TipModel, s: Item): TipLine[] {
  const n = m.note?.length ?? 0;
  let head: TipLine[], note: string[];
  if (n) { head = m.lines.slice(0, m.lines.length - n); note = m.lines.slice(m.lines.length - n).map((l) => l.text); }
  else {
    // An old thing with no note of its own (the Cairn's five) tells its history in its description: that is its note,
    // a sentence a line. Left as a description it ran on in faded grey straight after the numbers, where the Wire Net's
    // stood under a rule in the note's ink.
    const d = item(s.k), at = d.tags?.includes('old') && d.desc ? m.lines.findIndex((l) => l.text === d.desc) : -1;
    if (at < 0) return m.lines;
    head = m.lines.filter((_, i) => i !== at);
    note = d.desc!.match(/[^.!?]+[.!?]+(?=\s|$)/g)?.map((t) => t.trim()) ?? [d.desc!];
  }
  return [
    ...head,
    ...note.map((text, i): TipLine => ({ text, c: 'clay.sh', rule: i === 0, shift: i === 0 ? undefined : 'held' })),
    ...(note.length > 1 ? [{ text: tx('ui.core:note_more'), c: 'root.4' as const, shift: 'up' as const }] : []),
  ];
}

export function itemTip(s: Item, c: TipCtx, extra: TipLine[] = []): Tip {
  const m = tipModel(s, c.kind === 'none' ? 'buy' : 'slot', { armor: c.inv.armor, weaponNums: item(s.k).weapon ? weaponNums(c.inv, c.stats, s) : [0, 0], compare: '', after: '' });
  // The lines that compare stand after what it does and before its telling and its note (5.12): after the note and
  // "(shift) the rest of the note", "Body: nothing worn" was read as part of the note.
  const told = new Set(m.rows.filter((r) => r.cls === 'ds' || r.cls === 'src').map((r) => r.text));
  const body = noted(m, s);
  let at = body.findIndex((l, i) => i > 0 && (l.c === 'clay.sh' || told.has(l.text)));
  if (at < 0) at = body.length;
  const lines: TipLine[] = [{ text: s.n > 1 ? tx('tip:stack', { item: m.name, n: s.n }) : m.name, c: m.nameC }, ...body.slice(0, at), ...compare(s, c), ...body.slice(at), ...extra];
  if (c.shop && c.kind === 'inv') {
    const p = sellPrice(s.k, c.flags);
    lines.push({ text: s.n > 1 ? tx('ui.core:sells_stack', { price: price(p), total: price(p * s.n) }) : tx('ui.core:sells_for', { price: price(p) }), c: 'root.4' });
  }
  const hint = clickHint(s, c);
  if (hint) lines.push({ text: hint, c: c.again ? 'ember.lt' : 'root.4' });
  return { lines, frame: m.frame, named: m.named };
}

/** How many of a kind the pack and the grid hold, for a pattern's needs: the two are counted together for what can be
 *  made and written apart, as "40 in the pack" with 8 of them on the grid was not true of the pack. */
function haveOf(inv: Inventory, want: string): { pack: number; grid: number } {
  let grid = 0;
  for (const s of inv.craft) if (s && matches(want, s.k)) grid += s.n;
  return { pack: inv.count(want), grid };
}

/** The tooltip of a pattern's cell: what it makes, where, what it needs against what the pack holds, how many can be
 *  made, then the thing's own lines. `here`: it can be made at the window open; else where it is made, in blood. */
export function recipeTip(r: Recipe, inv: Inventory, stats: PlayerStats, flags: ReadonlySet<string>, here: boolean): Tip {
  const d = item(r.out), g = GRADES[Math.max(0, Math.min(6, itemRarity({ k: r.out, n: 1 })))];
  const lines: TipLine[] = [
    { text: r.n > 1 ? tx('tip:stack', { item: d.name, n: r.n }) : d.name, c: g.dark },
    { text: r.station === 'hand' ? tx('tip:craft_anywhere') : tx('tip:made_at', { station: STATION_NAMES[r.station] }), c: here ? 'root.4' : 'blood.lt' },
  ];
  let most = Infinity;
  for (const [want, n] of needs(r)) {
    const h = haveOf(inv, want), have = h.pack + h.grid;
    const name = want[0] === '#' ? tx('tip:src.any_in', { tag: tagName(want.slice(1)) }) : item(want).name;
    const text = h.grid ? tx('ui.benches:needs_grid', { n, item: name, pack: h.pack, grid: h.grid }) : tx('tip:needs_n', { n, item: name, have });
    lines.push({ text, c: have >= n ? 'growth.lt' : 'blood.lt' });
    if (have < n) { const src = sourceOf(want); if (src) lines.push({ text: src, c: 'root.4' }); }
    most = Math.min(most, Math.floor(have / n));
  }
  if (most > 0 && most < Infinity) lines.push({ text: tx('tip:makes', { n: most * r.n }), c: 'salt' });
  const candidate = { k: r.out, n: 1 };
  const m = tipModel(candidate, 'recipe', { armor: inv.armor, weaponNums: d.weapon ? weaponNums(inv, stats, candidate) : [0, 0], compare: '', after: '' });
  lines.push(...noted(m, candidate).slice(1));
  const cmp = gearCompareModel(candidate, inv, { sameSlot: false });
  if (cmp) lines.push(...gearDeltaLines(cmp));
  if (here) lines.push({ text: tx('win:book.keys'), c: 'root.4' });
  void flags;
  return { lines, frame: g.frame, named: m.named };
}

export { RARITY };
