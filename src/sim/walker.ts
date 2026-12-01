// A householder on the road (plan C row 18). While a village's well stands in a ready chunk and no townsperson of the
// crew is housed within 64 strides of it, one is present from dusk to dawn. At dusk it sits beside the well under the
// lamp. When night falls it goes into the nearest house that passes the room check and in which no player has set a
// bedroll as their place, shuts the door and sits at the hearthstone until first light: a held house ward, so no
// hostile creature comes up within 28 strides of that house while it sits there, except while a raid or a march lasts.
// With no such house it stays at the well and holds nothing. It does not trade and is gone at dawn.
import { B } from '../data/blocks';
import { STRUCTS, regionsNear, villageHouses, type House, type Village } from '../world/gen/structures';
import type { Mob } from './mobs';
import { active } from './player';
import { standSpot } from './rules';
import type { Sim } from './sim';

const KEY = 'n_walker';
/** Strides round a player within which a village's walker is looked after; within the 64 a townsperson keeps clear. */
const LOOK_R = 96, KEEP_R = 64;
/** The hour of the clock from which it is present: dusk, as the `time dusk` command and the sky put it. */
export const DUSK = 0.49;
const OPEN: Record<number, number> = {};
OPEN[B.door_x_open] = B.door_x; OPEN[B.door_z_open] = B.door_z;

interface Walker { m: Mob; v: Village; house: House | null }

export class WalkerSim {
  private walkers = new Map<string, Walker>();
  constructor(private sim: Sim) {}

  /** The cells of the hearthstones a walker holds now: no hostile creature comes up within 28 strides of each. */
  zones(): [number, number, number][] {
    const z: [number, number, number][] = [];
    for (const w of this.walkers.values()) if (w.house && w.m.active) z.push([w.house.hearth[0], w.house.hearth[1], w.house.hearth[2]]);
    return z;
  }
  /** The walker of the village whose well is at (x, z), if one is up. */
  at(x: number, z: number): Mob | null { for (const w of this.walkers.values()) if (w.v.x === x && w.v.z === z && w.m.active) return w.m; return null; }

  /** Once a second. */
  tick(): void {
    const sim = this.sim, realm = sim.realms[0], t = sim.shared.clock % 1, out = t >= DUSK && t < 0.98, night = sim.isNight();
    const want = new Set<string>();
    if (out && sim.gen >= 2) {
      const vt = STRUCTS.find((q) => q.key === 'village')!;
      for (const p of realm.players) {
        if (!active(p)) continue;
        regionsNear(vt, p.body.x, p.body.z, LOOK_R, (rx, rz) => {
          const k = rx + ',' + rz;
          if (want.has(k)) return false;
          const v = villageHouses(rx, rz, sim.seed, sim.climate, sim.gen);
          if (!v || !realm.ready(v.x, v.z) || sim.shared.homes.some((h) => h.npc && Math.hypot(h.x - v.x, h.z - v.z) <= KEEP_R)) return false;
          want.add(k);
          this.keep(k, v, night);
          return false;
        });
      }
    }
    for (const [k, w] of this.walkers) {
      if (want.has(k) && w.m.active) continue;
      // first light ends a night it held: seen, if a player stands within 64 strides of its hearth (docs/rpg/DESIGN.md 6.2)
      if (!out && w.house && w.m.active && this.seen(w.house)) sim.hub.emit('walkerSeen', w.m);
      if (w.m.active) realm.mobs.remove(w.m);
      this.walkers.delete(k);
    }
  }
  private keep(k: string, v: Village, night: boolean): void {
    const realm = this.sim.realms[0];
    let w = this.walkers.get(k);
    if (!w || !w.m.active) {
      const q = this.well(v), m = realm.mobs.spawn(KEY, q[0], q[1], q[2]);
      if (!m) return;
      w = { m, v, house: null };
      this.walkers.set(k, w);
      this.seat(w, q);
    }
    if (night && !w.house) {
      const h = this.house(v);
      if (h) { w.house = h; this.seat(w, [h.hearth[0] + 0.5, h.hearth[1] + 1, h.hearth[2] + 0.5]); this.shut(h); }
    }
    if (!night && w.house) { w.house = null; this.seat(w, this.well(v)); }
    // it sits where it was set: anything that moved it puts it back
    const s = w.m.home!;
    if (Math.hypot(w.m.x - s[0] - 0.5, w.m.z - s[2] - 0.5) > 1.2) this.seat(w, [s[0] + 0.5, s[1], s[2] + 0.5]);
    if (w.house) this.shut(w.house);
  }
  private seen(h: House): boolean {
    for (const p of this.sim.realms[0].players) if (active(p) && Math.hypot(p.body.x - h.hearth[0] - 0.5, p.body.z - h.hearth[2] - 0.5) <= KEEP_R) return true;
    return false;
  }
  /** The cell beside the well under its lamp, on the side away from the houses' first door. */
  private well(v: Village): [number, number, number] {
    const q = standSpot(this.sim.realms[0], v.x + 3, v.y + 1, v.z);
    return [q[0], q[1], q[2]];
  }
  private seat(w: Walker, at: [number, number, number]): void {
    const m = w.m;
    m.x = at[0]; m.y = at[1]; m.z = at[2]; m.vx = m.vy = m.vz = 0; m.tpn++;
    m.home = [Math.floor(at[0]), Math.floor(at[1]), Math.floor(at[2])];
  }
  /** The nearest house of the village to the well whose room passes the check and holds no player's place. */
  private house(v: Village): House | null {
    const sim = this.sim, realm = sim.realms[0];
    const free = (h: House): boolean => {
      for (const p of sim.players.values()) {
        const b = p.bed;
        if (b && Math.abs(b[0] - h.hx) < h.hw && Math.abs(b[2] - h.hz) < h.hd && b[1] > h.hy && b[1] <= h.hy + 3 && realm.getBlock(b[0], b[1], b[2]) === B.bedroll) return false;
      }
      return true;
    };
    const byR = [...v.houses].sort((a, b) => a.R - b.R);
    for (const h of byR) {
      if (!realm.ready(h.hx, h.hz) || realm.getBlock(h.hearth[0], h.hearth[1], h.hearth[2]) !== B.wardstone || !free(h)) continue;
      if (sim.npcs.check(h.hearth[0], h.hearth[1] + 1, h.hearth[2]) === null) return h;
    }
    return null;
  }
  /** Shut the door of the house: both cells of a door the build set, if a player left it open. */
  private shut(h: House): void {
    const realm = this.sim.realms[0], dx = h.face === 0 ? h.hw : h.face === 1 ? -h.hw : 0, dz = h.face === 2 ? h.hd : h.face === 3 ? -h.hd : 0;
    for (const y of [h.hy + 1, h.hy + 2]) { const id = realm.getBlock(h.hx + dx, y, h.hz + dz), to = OPEN[id]; if (to !== undefined) realm.setBlock(h.hx + dx, y, h.hz + dz, to); }
  }
}
