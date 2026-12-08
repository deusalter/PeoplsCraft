// The journal's Standing tab and a fire's window (docs/rpg/DESIGN.md 6.10).
import type { RpgMirror } from '../../client/rpg';
import { tx, txLines } from '../../core/text';
import { SUBJECT } from '../../data/codex';
import { item } from '../../data/items';
import { FUEL_PER_TOKEN, H_NOTCH, S_NOTCH, WALK_REFUSED } from '../../data/standing';
import type { Inventory } from '../../sim/inventory';

export interface PeopleView {
  key: 'h' | 's'; name: string; holds: string; notches: number; notch: number; toward: number;
  rises: string[]; falls: string[]; opens: { notch: number; text: string; open: boolean }[];
}
const nf = (k: 'h' | 's', i: number): string => 'notch:' + k + '.' + i;
const PEOPLE = { h: 'people:householders', s: 'people:sand' } as const;
const firstSentence = (s: string): string => { const i = s.indexOf('. '); return i < 0 ? s : s.slice(0, i + 1); };

export function standingModel(m: RpgMirror, flags: ReadonlySet<string>): PeopleView[] {
  return (['h', 's'] as const).map((k) => {
    const th: readonly number[] = k === 'h' ? H_NOTCH : S_NOTCH, v = m.standing[k];
    let notch = 0;
    for (let i = 1; i <= th.length; i++) if (flags.has(nf(k, i))) notch = i;
    const lo = notch ? th[notch - 1] : 0, hi = th[notch];
    return {
      key: k, name: SUBJECT.get(PEOPLE[k])?.name ?? '',
      holds: firstSentence(tx('codex.read:' + PEOPLE[k])),
      notches: th.length, notch,
      toward: hi === undefined ? 1 : Math.max(0, Math.min(1, (v - lo) / (hi - lo))),
      rises: txLines('standing.rise:' + k), falls: txLines('standing.fall:' + k),
      opens: th.map((_, i) => ({ notch: i + 1, text: tx('standing.' + nf(k, i + 1)), open: flags.has(nf(k, i + 1)) })),
    };
  });
}

/** The three buttons of a fire's window, null where the shop is not a fire's. */
export interface FireShop {
  fuel: { have: number; per: number } | null; night: boolean; walk: boolean; why: string | null;
  /** The buttons' words, and the creature id of the fire's body the player talks to (for `walk`). */
  labels: { fuel: string; night: string; walk: string }; walkId: number | null;
}
/** What the client sees round a fire's window that the mirrors do not hold: the clock, the nearest of the fire's
 *  bodies, whether a small feeder of the player's own is out (the host's `SELF_FEEDER`), and whether a staff is in hand. */
export interface FireAt { clock: number; walkId: number | null; feeder: boolean; staff: boolean }

export function fireShop(_m: RpgMirror, inv: Inventory, flags: ReadonlySet<string>, npc: string, at?: FireAt): FireShop | null {
  if (npc !== 'fire') return null;
  let have = 0;
  for (const s of inv.slots) if (s && item(s.k).fuel) have += s.n;
  const t = at ? at.clock % 1 : 0.25, trade = flags.has('notch:s.2');
  // the host tests the feeder first (`walkRefusal`), so the window names the same cause
  const why = !at ? null : at.feeder ? 'feeder' : at.staff ? 'staff' : null, refused = why !== null;
  return {
    fuel: trade ? { have, per: FUEL_PER_TOKEN } : null,
    night: trade && t >= 0.5 && t < 0.98 && inv.count('ash_token') >= 1,
    walk: flags.has('notch:s.4') && t >= 0.02 && t < 0.5 && !refused && !!at?.walkId,
    why: flags.has('notch:s.4') && why ? txLines('fire.say:walk_refused')[WALK_REFUSED[why]] ?? null : null,
    labels: { fuel: tx('fire.ui:fuel'), night: tx('fire.ui:night'), walk: tx('fire.ui:walk') },
    walkId: at?.walkId ?? null,
  };
}
/** The client's `FireAt` from what it draws: the player's place and held item, whether the host says a small feeder of
 *  the player's own is out (a creature in view does not say whose it is), and the creatures in view. */
export function fireAt(clock: number, px: number, pz: number, held: string | null, feeder: boolean, mobs: readonly { active: boolean; id: number; x: number; z: number; def: { key: string; ai: string } }[]): FireAt {
  let walkId: number | null = null, bd = 5;
  for (const m of mobs) {
    if (!m.active) continue;
    const d = Math.hypot(m.x - px, m.z - pz);
    if (m.def.key === 'ashen_raider' && d < bd) { bd = d; walkId = m.id; }
  }
  return { clock, walkId, feeder, staff: !!held && item(held).weapon?.style === 'magic' };
}
