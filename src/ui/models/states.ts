// The pack's States tab and the HUD's state frames (docs/rpg/DESIGN.md 2.11).
import type { RpgMirror } from '../../client/rpg';
import { hasText, tx } from '../../core/text';
import { MULT, creatureHarm, harmMult, type HarmKind } from '../../data/harm';
import { PSTATES } from '../../data/states';
import { BUFFS } from '../../sim/stats';

export interface StateRow { key: string; name: string; icon: string; does: string; ends: string; stacks: number | null; seconds: number | null; bad: boolean }
/** What the model reads of the player: the buffs of `stats` and the step 5 mirror's `ps`; `now` the performance time
 *  the end ticks are counted against (the mirror's own clock when left out). */
export interface StatsView { buffs: ReadonlyMap<string, number>; rpg: RpgMirror; now?: number }
const STACKED = new Set(['spore', 'overdrive']);
export function statesModel(v: StatsView): StateRow[] {
  const ps = new Map(v.rpg.ps.map((e) => [e[0], e]));
  const t = v.rpg.nowTick(v.now ?? v.rpg.tickAt);
  const rows: StateRow[] = [];
  for (const s of PSTATES) {
    if (s.bad) {
      const e = ps.get(s.key);
      if (!e) continue;
      const left = e[2] > 0 ? Math.max(0, (e[2] - t) / 60) : null;
      rows.push({ key: s.key, name: tx(s.name), icon: s.icon, does: tx(s.does, { n: e[1] }), ends: tx(s.ends), stacks: STACKED.has(s.key) ? e[1] : null, seconds: s.key === 'spore' ? null : left, bad: true });
    } else {
      const secs = v.buffs.get(s.key);
      if (secs === undefined || secs <= 0) continue;
      rows.push({ key: s.key, name: BUFFS[s.key]?.name ?? s.key, icon: s.icon, does: '', ends: '', stacks: null, seconds: secs, bad: false });
    }
  }
  return rows;
}
const KINDS: readonly HarmKind[] = ['edge', 'weight', 'fire', 'loose'];
/** A creature's lines in Known after its kill step (2.11): "Yields to: ..." (kinds of multiplier 1.25 or more, with the
 *  tool), "Turns: ..." (0.75 or less) and its `beast.matter` note. */
export function beastNotes(key: string): string[] {
  const m = creatureHarm(key).matter, out: string[] = [];
  // a kind yields with the tool that strikes it, where that tool takes the matter (2.2.1): an axe is an edge, a pick and a
  // shovel are weight
  const best = (k: HarmKind): number => Math.max(MULT[k][m], k === 'edge' ? harmMult(k, m, 'axe') : k === 'weight' ? Math.max(harmMult(k, m, 'pick'), harmMult(k, m, 'shovel')) : 0);
  const yields = KINDS.filter((k) => best(k) >= 1.25).map((k) => tx('harm.name:' + k));
  const turns = KINDS.filter((k) => MULT[k][m] <= 0.75).map((k) => tx('harm.name:' + k));
  if (yields.length) out.push(`${tx('tip:yields')}: ${yields.join(', ')}`);
  if (turns.length) out.push(`${tx('tip:turns')}: ${turns.join(', ')}`);
  const note = 'beast.matter:' + key;
  if (hasText(note)) out.push(tx(note));
  return out;
}
