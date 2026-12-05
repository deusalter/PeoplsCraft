// The HUD's older animal bar (docs/rpg/DESIGN.md 8.9).
import { tx } from '../../core/text';
import type { MobView } from '../../render/mobView';

export interface ElderBar { name: string; life: number; most: number; seat: null }
/** The bar shows for an older animal within BAR_R; it counts as after the crew within AFTER_R, or struck within STRUCK_S. */
export const BAR_R = 32, AFTER_R = 24, STRUCK_S = 20;

/** When each older animal in view last lost life, by creature id, and the life it had: the client sees blows only as life falling. */
const struck = new Map<number, { hp: number; at: number }>();

/** The older animal whose bar shows: the nearest within BAR_R that is after a crew member (within its reach of the player)
 *  or was struck in the last 20 s. */
export function elderShown(elders: readonly MobView[], px: number, pz: number, now = 0): MobView | null {
  let best: MobView | null = null, bd = BAR_R;
  for (const m of elders) {
    const s = struck.get(m.id);
    if (!s || m.hp < s.hp) struck.set(m.id, { hp: m.hp, at: s ? now : -1e9 });
    else s.hp = m.hp;
    const d = Math.hypot(m.x - px, m.z - pz);
    if (d > bd) continue;
    const hit = now - (struck.get(m.id)!.at) <= STRUCK_S * 1000;
    if (d <= AFTER_R || hit) { bd = d; best = m; }
  }
  if (struck.size > 64) for (const id of struck.keys()) if (!elders.some((m) => m.id === id)) struck.delete(id);
  return best;
}
/** The bar of the nearest older animal in view that is after a crew member or was struck lately, or null. */
export function elderBar(elders: readonly MobView[], px: number, pz: number, now = 0): ElderBar | null {
  const m = elderShown(elders, px, pz, now);
  return m ? { name: m.def.name, life: Math.max(0, m.hp), most: m.maxHp, seat: null } : null;
}
/** The `elder.up` line of the older animal whose bar has just first shown, for the HUD to put under the compass once. */
export function elderUp(elders: readonly MobView[], px: number, pz: number, now = 0): string | null {
  const m = elderShown(elders, px, pz, now);
  return m ? tx('elder.up:' + m.def.key) : null;
}
