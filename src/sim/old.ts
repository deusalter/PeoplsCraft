// The named old things' behaviours (docs/rpg/DESIGN.md 4), each a function the shared files call.
import { BIOMES } from '../data/biomes';
import { ITEMS, type Item, item } from '../data/items';
import { MOB_LIST, PROJECTILES } from '../data/mobs';
import { MS_DOWN } from '../data/states';
import type { Inventory } from './inventory';
import { laterCmd } from './later';
import { active, type SimPlayer } from './player';
import type { Proj } from './projectiles';
import type { Realm } from './realm';
import type { Sim } from './sim';
import { apply as applyState } from './states';
import type { PlayerStats } from './stats';

const tagsOf = (k: string | undefined): readonly string[] => (k ? item(k).tags ?? [] : []);
/** The net downs fliers within this of where it strikes or lands, for this long (4.2). */
export const NET_R = 2.5, NET_S = 4;

/** `use: 'net'` and `use: 'jar'` from `onItem`. True when used. */
export function oldUse(sim: Sim, p: SimPlayer, it: Item): boolean {
  if (!active(p) || p.stats.dead) return false;
  const b = p.body, realm = sim.realms[p.dim], d = item(it.k);
  const take = (): void => { if (--it.n <= 0) { const i = p.inv.slots.indexOf(it); if (i >= 0) p.inv.slots[i] = null; } p.inv.touch(); p.invDirty = true; };
  if (d.use === 'net') {
    const cp = Math.cos(b.pitch), dx = -Math.sin(b.yaw) * cp, dy = Math.sin(b.pitch), dz = -Math.cos(b.yaw) * cp;
    const pr = realm.proj.fire('net', b.x + dx * 0.4, b.y + b.eye + dy * 0.4, b.z + dz * 0.4, dx, dy, dz, 0, p, 0, undefined, 'ranged', 0);
    if (!pr) return false;
    take();
    return true;
  }
  if (d.use === 'jar') {
    let n = 0;
    for (const q of realm.players) if (active(q) && Math.hypot(q.body.x - b.x, q.body.z - b.z) <= 32) n++;
    const kinds = nightKinds(realm, Math.floor(b.x), Math.floor(b.z));
    take();
    sim.events.wave(realm, b.x, b.y, b.z, kinds, 6 + 2 * n);
    return true;
  }
  return false;
}
/** The hostile kinds of the night table where the jar was opened. */
function nightKinds(realm: Realm, x: number, z: number): string[] {
  const bio = BIOMES[realm.biomeAt(x, z)]?.key, out: string[] = [];
  for (const d of MOB_LIST) {
    if (!d.hostile || d.boss || d.elder || !d.spawn) continue;
    if (d.spawn.some((s) => s.dim === realm.dim && s.time !== 'day' && !s.event && !s.flag && (!s.biomes || (bio && s.biomes.includes(bio))))) out.push(d.key);
  }
  return out.length ? out : ['thornling'];
}
/** Sprint allowed, and the speed multiplier (`nosprint`, `slow10`). */
export interface Gait { sprint: boolean; mul: number }
export function oldGait(st: PlayerStats): Gait { return st.old; }
/** A knock leaves the body on the ground (`planted`). */
export function oldPlanted(st: PlayerStats): boolean { return st.old.planted; }
/** The `hunter` set rule: counts of set pieces as `recompute` makes them, changed in place; and what the old things worn
 *  or held do to the body, kept on the stats. */
export function oldSet(inv: Inventory, counts: Map<string, number>, st?: PlayerStats): void {
  const body = inv.armor[1], helm = inv.armor[0], legs = inv.armor[2];
  if (body && item(body.k).armor?.set === 'hunter') {
    counts.delete('hunter');
    const hs = helm ? item(helm.k).armor?.set : undefined, ls = legs ? item(legs.k).armor?.set : undefined;
    if (hs && hs === ls && hs.endsWith('_melee')) counts.set(hs, (counts.get(hs) ?? 0) + 1);
  }
  if (!st) return;
  const worn = inv.armor.flatMap((s) => tagsOf(s?.k)), held = tagsOf(inv.held()?.k);
  st.old = { sprint: !worn.includes('nosprint'), mul: held.includes('slow10') ? 0.9 : 1, planted: worn.includes('planted'), loose: held.includes('loose2') ? 2 : 1 };
}
/** A player's projectile ended (`how`: 0 its time ran out, 1 it struck a block, 2 it struck a creature), where it stopped:
 *  the Wire Net downs the fliers near it and lies there as a drop. */
export function oldProjEnd(realm: Realm, proj: Proj, _how: number): void {
  if (proj.def !== PROJECTILES.net) return;
  const by = proj.by ? realm.sim.players.get(proj.by) ?? null : null;
  for (let i = 0; i < realm.mobs.hi; i++) {
    const m = realm.mobs.list[i];
    if (!m.active || Math.hypot(m.x - proj.x, m.y + m.h * 0.5 - proj.y, m.z - proj.z) > NET_R) continue;
    if (m.def.ai !== 'flyer' && !(m.def.elder && m.def.elder.air) && m.def.key !== 'b_regent') continue;
    if (m.def.key === 'b_regent') { if ((netAt.get(m) ?? -1e9) + 1200 > realm.sim.tick) continue; netAt.set(m, realm.sim.tick); applyState(realm, m, MS_DOWN, 3, { by }); continue; }
    applyState(realm, m, MS_DOWN, NET_S, { by });
  }
  realm.drops.spawn(proj.x, proj.y, proj.z, { k: 'flier_net', n: 1 }, 0, 0, 0, 0.35);
}
/** When Jīmūt was last netted: once per 20 s (4.2), for 1.5 s (half of 3: the great take half). */
const netAt = new WeakMap<object, number>();
/** The multiplier of the loosening a player's throw leaves (`loose2`). */
export function oldLoose(p: SimPlayer): number { return p.stats.old.loose; }

/** The next old thing a creature drops, forced by `droptest` (scenario `old`): the item key, for the next share. */
const forced = new WeakMap<Sim, string>();
/** Whether the next share of `key` from a creature is forced; the force is spent when read for that key. */
export function forcedDrop(sim: Sim, key: string): boolean { if (forced.get(sim) !== key) return false; return true; }
/** The cheat `droptest <item>` (4.10, scenario `old`): every drop row of that old thing falls until `droptest off`. */
export function dropTest(sim: Sim, _p: SimPlayer, a: readonly string[]): string {
  const k = a[1];
  if (k === 'off') { forced.delete(sim); return `droptest ${k}`; }
  if (!k || !ITEMS.has(k) || !tagsOf(k).includes('old')) return laterCmd();
  forced.set(sim, k);
  return `droptest ${k}`;
}
