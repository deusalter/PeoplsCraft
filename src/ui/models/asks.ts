// The journal's Asked list and the ask of a shop (docs/rpg/DESIGN.md 5.9), from the `asks` mirror and the player's own pack.
import type { RpgMirror } from '../../client/rpg';
import { tx } from '../../core/text';
import { ASKS, LAPSED, MET, OPEN, RUST_GRADE, TOLD } from '../../data/asks';
import { B, BLOCKS } from '../../data/blocks';
import { item, itemRarity } from '../../data/items';
import { MOBS } from '../../data/mobs';
import { NPCS } from '../../data/npcs';
import type { AskWire } from '../../net/protocol';
import type { Inventory } from '../../sim/inventory';

export interface AskedRow {
  asker: string; seat: null; title: string; said: string;
  where: { dim: number; x: number; z: number } | null;
  pay: string;
  carry: { item: string; have: number; need: number }[];
  /** The item key of the first thing it wants carried, for its slot in the journal; null for an ask that sends one
   *  somewhere (docs/ui/WIRING.md 3.2). */
  icon: string | null;
  state: 'open' | 'met' | 'lapsed';
  /** The word for the state (5.8 `ask.ui`): met, told (met with nobody yet paid, who is paid by talking to the asker),
   *  lapsed; null while open. */
  line: string | null;
}
/** The title of an ask, its numbers and names filled in. */
function title(w: AskWire): string {
  const t = ASKS[w[1]], it = w[6], n = w[7];
  switch (t.id) {
    case 'floor': case 'lines': return tx('ask.title:' + t.id, { stone: BLOCKS[B[it]]?.name ?? '' });
    case 'elder': return tx('ask.title:elder', { name: MOBS.get(it)?.name ?? '' });
    case 'ore': return tx('ask.title:ore', { n, item: it ? item(it).name : '' });
    case 'hide': case 'coal': case 'caps': case 'fuel': return tx('ask.title:' + t.id, { n });
    default: return tx('ask.title:' + t.id);
  }
}
/** What a bring ask wants, and how much of it this pack holds. */
function carryOf(w: AskWire, inv: Inventory): AskedRow['carry'] {
  const t = ASKS[w[1]];
  if (t.kind !== 'bring') return [];
  if (t.id === 'rust') {
    const it = inv.slots.find((s) => s && item(s.k).acc && itemRarity(s) >= RUST_GRADE);
    return [{ item: it ? item(it.k).name : '', have: it ? 1 : 0, need: 1 }];
  }
  const keys = t.id === 'ore' ? [w[6]] : (t.bring ?? []).map(([k]) => k);
  return keys.filter((k) => !!k).map((k) => ({ item: item(k).name, have: inv.count(k), need: w[7] }));
}
/** The item key a bring ask shows in its slot: the ore or the first thing it names. */
function iconOf(w: AskWire): string | null {
  const t = ASKS[w[1]];
  if (t.kind !== 'bring' || t.id === 'rust') return null;
  return (t.id === 'ore' ? w[6] : t.bring?.[0]?.[0]) || null;
}
function row(w: AskWire, inv: Inventory): AskedRow {
  const t = ASKS[w[1]], npc = NPCS[w[0]], st = w[2];
  return {
    asker: npc?.name ?? '', seat: null, title: title(w), said: tx('ask.said:' + t.id),
    where: t.kind === 'bring' ? null : { dim: w[3], x: w[4], z: w[5] },
    pay: t.tokens ? `${w[8]} ${item('ash_token').name}` : tx('ask.ui:pay', { n: w[8] }),
    // what is carried matters only while the ask is open
    carry: st === OPEN ? carryOf(w, inv) : [],
    icon: iconOf(w),
    state: st === OPEN ? 'open' : st === LAPSED ? 'lapsed' : 'met',
    line: st === MET ? tx('ask.ui:met') : st === TOLD ? tx('ask.ui:told') : st === LAPSED ? tx('ask.ui:lapsed') : null,
  };
}
/** The places of the crew's open asks in realm `dim`, drawn as compass pips (5.9 `AskedRow.where`). */
export function askPips(m: RpgMirror, dim: number): { x: number; z: number }[] {
  return m.asks.filter((w) => w[2] === OPEN && w[3] === dim && ASKS[w[1]]?.kind !== 'bring').map((w) => ({ x: w[4] + 0.5, z: w[5] + 0.5 }));
}
const valid = (m: RpgMirror): AskWire[] => m.asks.filter((w) => ASKS[w[1]] && NPCS[w[0]]);
export function asksModel(m: RpgMirror, inv: Inventory): AskedRow[] { return valid(m).map((w) => row(w, inv)); }
/** The ask of the townsperson whose shop is open, and whether `give` can be pressed. */
export function shopAsk(m: RpgMirror, inv: Inventory, npc: string): { ask: AskedRow | null; give: boolean } {
  const w = m.asks.find((q) => NPCS[q[0]]?.key === npc);
  if (!w || !ASKS[w[1]]) return { ask: null, give: false };
  const a = row(w, inv);
  return { ask: a, give: ASKS[w[1]].kind === 'bring' && w[2] === OPEN && a.carry.length > 0 && a.carry.every((c) => c.have >= c.need) };
}
/** "You carry 5 of 12", with the thing's name where an ask wants more than one kind. */
export function carryLine(a: AskedRow, c: AskedRow['carry'][number]): string {
  const l = tx('ask.ui:you_carry', { n: c.have, m: c.need });
  return a.carry.length > 1 && c.item ? `${c.item}: ${l}` : l;
}
export const NONE_YET = (): string => tx('ask.ui:none_yet');
export const GIVE = (): string => tx('ask.ui:give');
