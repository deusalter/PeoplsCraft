// Where the crew comes on a site (plan A.1, D.2, D.4). Once a second the host works out, from the seed and the climate
// alone, which site each active player stands at, so the host and the ground cannot disagree. The first time any
// player comes on a kind of site the crew's flag `cx:site:<key>.seen` is set; a client that gets the flag while it
// stands there shows the site's line under the compass.
import { B } from '../data/blocks';
import { dungeonRoomAt, houseAt, sightNear, sightRows } from '../world/gen/structures';
import { active } from './player';
import type { Sim } from './sim';

const seen = (key: string): string => 'cx:site:' + key + '.seen';
/** The sites whose `read` is the site seen in a second place: at an origin of another region than its `at` flag (D.4). */
const SECOND = new Set(['crossing', 'fold', 'prints', 'lamp_row', 'stump']);

/** The crew has come on a site of `key`. A site opened by a distance from its sight point also keeps the region of the
 *  origin first seen, `cx:site:<key>.at:<rx>,<rz>`, once. */
export function cameOn(sim: Sim, key: string, at?: [number, number]): void {
  if (sim.flags.has(seen(key))) return;
  sim.addFlag(seen(key));
  if (at) sim.addFlag('cx:site:' + key + '.at:' + at[0] + ',' + at[1]);
}

export function tickSites(sim: Sim): void {
  for (const p of sim.players.values()) {
    if (!active(p)) continue;
    const b = p.body, cl = p.dim === 0 ? sim.climate : null;
    for (const t of sightRows(p.dim, sim.gen)) {
      const was = sim.flags.has(seen(t.key));
      if (was && (!SECOND.has(t.key) || sim.codex.has('site:' + t.key, 'read'))) continue;
      const h = sightNear(t, b.x, b.y, b.z, sim.seed, cl, sim.gen);
      if (!h) continue;
      if (!was) { cameOn(sim, t.key, [h.rx, h.rz]); continue; }
      const at = 'cx:site:' + t.key + '.at:';
      if (!sim.flags.has(at + h.rx + ',' + h.rz) && [...sim.flags].some((f) => f.startsWith(at))) sim.codex.evidence('site:' + t.key);
    }
    if (p.dim !== 0) continue;
    if (!sim.flags.has(seen('dungeon')) && dungeonRoomAt(b.x, b.y, b.z, sim.seed, sim.climate, sim.gen)) cameOn(sim, 'dungeon');
    if (sim.flags.has(seen('hearth')) && sim.flags.has(seen('burned_hearths'))) continue;
    const at = houseAt(b.x, b.y, b.z, sim.seed, sim.climate, sim.gen);
    if (!at) continue;
    // a house built before the hearthstone was laid has a plank there, and opens neither
    const [hx, hy, hz] = at.h.hearth, realm = sim.realms[0];
    if (!realm.ready(hx, hz) || realm.getBlock(hx, hy, hz) !== B.wardstone) continue;
    if (Math.floor(b.x) === hx && Math.floor(b.y) === hy + 1 && Math.floor(b.z) === hz) cameOn(sim, 'hearth');
    if (at.v.burned) cameOn(sim, 'burned_hearths');
  }
}
