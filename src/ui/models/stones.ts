// The held-stone strips, the shop's sit list and the journal's Tonight (docs/rpg/DESIGN.md 11.9).
import type { RpgMirror } from '../../client/rpg';
import { tx } from '../../core/text';
import { B, BLOCKS } from '../../data/blocks';
import { item } from '../../data/items';
import { BOSSES } from '../../data/mobs';
import { NPCS } from '../../data/npcs';
import { ASK_FROM, CHARGE_ORDER, EVENING, HOLDABLE, REACH, ROAD_NEAR, SIT_FAR } from '../../data/stones';
import type { Climate } from '../../world/gen/climate';
import { locate } from '../../world/gen/structures';

const stoneName = (n: number): string => BLOCKS[B['altar' + n]]?.name ?? '';
const sitterName = (i: number): string => NPCS[i]?.name ?? '';

export interface HeldStrip { stone: string; hand: number; roads: { bearing: number; pending: number; here: boolean }[]; sitter: string }
/** At most two strips, the nearest held stones first; `here` is a road with the player within 64 of its point. */
export function heldStrips(m: RpgMirror, px: number, pz: number): HeldStrip[] {
  return [...m.held].sort((a, b) => Math.hypot(a[1] - px, a[2] - pz) - Math.hypot(b[1] - px, b[2] - pz)).slice(0, 2).map((h) => {
    const [n, x, z, , H, npc, b0] = h, r = REACH[n] ?? 0;
    const roads = [0, 1, 2, 3].map((i) => {
      const bearing = (b0 + 90 * i) % 360, a = (bearing * Math.PI) / 180;
      return { bearing, pending: h[7 + i], here: Math.hypot(x + 0.5 + Math.sin(a) * r - px, z + 0.5 + Math.cos(a) * r - pz) <= ROAD_NEAR };
    });
    return { stone: stoneName(n), hand: H, roads, sitter: sitterName(npc) };
  });
}
export interface SitChoice { n: number; name: string; distance: number; least: string; x: number; z: number }
/** Where the asker stands, and what the seed lays there: the sit list needs the altars near. */
export interface SitAt { seed: number; gen: number; climate: Climate; x: number; z: number; clock: number }
/** The weakest great remains that holds a stone of kind `n` grown `g` steps. */
export const leastItem = (n: number, g: number): string => item(CHARGE_ORDER[Math.min(8, n + g) - 1]).name;
/** The stones a townsperson can be asked to sit at tonight, null where the ask is not open: by day, with notch 4, a housed
 *  townsperson who is not the Deserter, the nearest altar of each kind the crew has killed within 1000 strides. */
export function sitList(m: RpgMirror, flags: ReadonlySet<string>, npc: string, at?: SitAt): SitChoice[] | null {
  if (!at || npc === 'deserter' || !flags.has('notch:h.4') || !flags.has('npc:' + npc)) return null;
  const t = at.clock % 1;
  if (t < ASK_FROM || t >= EVENING) return null;
  const l: SitChoice[] = [];
  for (const n of HOLDABLE) {
    if (!flags.has('boss:' + n)) continue;
    const o = locate('arena' + n, at.x, at.z, at.seed, at.climate, at.gen);
    if (!o) continue;
    const distance = Math.round(Math.hypot(o[0] - at.x, o[2] - at.z));
    if (distance > SIT_FAR) continue;
    l.push({ n, name: stoneName(n), distance, least: tx('stone.ui:least', { item: leastItem(n, m.stones.get(n) ?? 0) }), x: o[0], z: o[2] });
  }
  return l;
}
/** The growth `g` of the one of the eight whose bar shows (`key` its creature key), 0..4 marks beside its name (11.2 Shown). */
export function bossMarks(m: RpgMirror, key: string | null): number {
  const b = key ? BOSSES.find((q) => q.key === key) : undefined;
  return b ? m.stones.get(b.boss!.n) ?? 0 : 0;
}
export function stonesTonight(m: RpgMirror): { stone: string; sitter: string }[] {
  return m.held.map((h) => ({ stone: stoneName(h[0]), sitter: sitterName(h[5]) }));
}
/** The words of a strip as the plain drawing shows them: the stone and its title, then the hand and the roads. */
export function stripLines(s: HeldStrip): [string, string] {
  return [`${s.stone}: ${tx('stone.ui:held_title')}`, `${tx('stone.ui:hand')} ${Math.max(0, Math.round(s.hand))}, ${s.sitter}. ${tx('stone.ui:roads')} ${s.roads.map((r) => (r.here ? `[${r.pending}]` : String(r.pending))).join(' ')}`];
}
