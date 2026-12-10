// Diegetic 3D arena-craft proximity auras (`hearth_brazier`, `resonance_pylon`) and
// Whetstone Post (`whetstone_post`) edge-dressing interaction. Pure simulation module.
import { B } from '../data/blocks';
import { BURST } from './fx';
import { active, type SimPlayer } from './player';
import type { Sim } from './sim';

/** Horizontal and vertical radius of arena structure auras (blocks). */
export const ARENA_R = 11, ARENA_Y_DOWN = 4, ARENA_Y_UP = 5;
/** Seconds an aura buff lingers after leaving the structure's range. */
const AURA_HOLD = 5;
/** Seconds the Whetstone Post `honed` buff lasts. */
export const HONED_S = 180;

/** Once-per-second scan around each active player for nearby Hearth Braziers and Resonance Pylons. */
export function arenaTick(sim: Sim): void {
  const hearthId = B.hearth_brazier, pylonId = B.resonance_pylon;
  for (const p of sim.players.values()) {
    if (!active(p) || p.stats.dead) continue;
    const realm = sim.realms[p.dim];
    const bx = Math.floor(p.body.x), by = Math.floor(p.body.y), bz = Math.floor(p.body.z);
    if (!realm.ready(bx, bz)) continue;
    let hasHearth = false, hasPylon = false;
    const y0 = Math.max(1, by - ARENA_Y_DOWN), y1 = by + ARENA_Y_UP;
    for (let dy = y0; dy <= y1 && !(hasHearth && hasPylon); dy++) {
      for (let dz = -ARENA_R; dz <= ARENA_R && !(hasHearth && hasPylon); dz++) {
        for (let dx = -ARENA_R; dx <= ARENA_R; dx++) {
          const id = realm.getBlock(bx + dx, dy, bz + dz);
          if (id === hearthId) hasHearth = true;
          else if (id === pylonId) hasPylon = true;
          if (hasHearth && hasPylon) break;
        }
      }
    }
    let changed = false;
    if (hasHearth) {
      if (!p.stats.buffs.has('hearth')) changed = true;
      p.stats.buffs.set('hearth', AURA_HOLD);
    }
    if (hasPylon) {
      if (!p.stats.buffs.has('resonance')) changed = true;
      p.stats.buffs.set('resonance', AURA_HOLD);
    }
    if (changed) {
      p.stats.recompute(p.inv);
      p.statsDirty = true;
    }
  }
}

/** Right-click a Whetstone Post to dress melee and ranged edges for HONED_S seconds. */
export function useWhetstone(sim: Sim, p: SimPlayer, x: number, y: number, z: number): boolean {
  p.stats.buffs.set('honed', HONED_S);
  p.stats.recompute(p.inv);
  p.statsDirty = true;
  const realm = sim.realms[p.dim];
  realm.burst(BURST.puff, x + 0.5, y + 0.95, z + 0.5, 14, 0xffd27a);
  realm.sound('dig_metal', 0.9, 1.15, x + 0.5, y + 0.8, z + 0.5);
  return true;
}
