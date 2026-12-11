// Where the crew comes on a site (plan A.1, D.2, D.4). Once a second the host works out, from the seed and the climate
// alone, which site each active player stands at, so the host and the ground cannot disagree. The first time any
// player comes on a kind of site the crew's flag `cx:site:<key>.seen` is set; a client that gets the flag while it
// stands there shows the site's line under the compass.
import { LANDMARK_KINDS, LANDMARK_SINCE_GEN, LANDMARK_SPECS, landmarkAt } from '../world/gen/landmarks';
import { dungeonRoomAt, hasHearthstone, houseAt, isLandmarkBlocked, sightNear, sightRows } from '../world/gen/structures';
import { active } from './player';
import { landmarksWire } from './rpgstate';
import type { Sim } from './sim';
import { recordBountyLandmark } from './townProgression';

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
    const [hx, hy, hz] = at.h.hearth, realm = sim.realms[0];
    if (!realm.ready(hx, hz) || !hasHearthstone(at, (x, y, z) => realm.getBlock(x, y, z))) continue;
    if (Math.floor(b.x) === hx && Math.floor(b.y) === hy + 1 && Math.floor(b.z) === hz) cameOn(sim, 'hearth');
    if (at.v.burned) cameOn(sim, 'burned_hearths');
  }
  tickLandmarks(sim);
}

const LANDMARK_DISCOVER_R = 40;

/** Discover biome landmarks within 40 blocks of any active online player, pinning them to the world map and notifying bounties. */
export function tickLandmarks(sim: Sim): void {
  if (sim.gen < LANDMARK_SINCE_GEN) return;
  const r2 = LANDMARK_DISCOVER_R * LANDMARK_DISCOVER_R;
  for (const p of sim.players.values()) {
    if (!active(p)) continue;
    const b = p.body, dim = p.dim, cl = dim === 0 ? sim.climate : null;
    const isBlocked = (x: number, z: number, radius: number, d: number): boolean =>
      isLandmarkBlocked(x, z, radius, d, sim.seed, cl, sim.gen);
    for (const kind of LANDMARK_KINDS) {
      const spec = LANDMARK_SPECS[kind];
      if (spec.dim !== dim) continue;
      const size = spec.cell * 16;
      const rx0 = Math.floor((b.x - LANDMARK_DISCOVER_R) / size);
      const rx1 = Math.floor((b.x + LANDMARK_DISCOVER_R) / size);
      const rz0 = Math.floor((b.z - LANDMARK_DISCOVER_R) / size);
      const rz1 = Math.floor((b.z + LANDMARK_DISCOVER_R) / size);
      for (let rz = rz0; rz <= rz1; rz++) {
        for (let rx = rx0; rx <= rx1; rx++) {
          const lm = landmarkAt(kind, rx, rz, sim.seed, cl, sim.gen, isBlocked);
          if (!lm) continue;
          const dx = lm.x - b.x, dz = lm.z - b.z;
          if (dx * dx + dz * dz > r2) continue;
          const lx = Math.round(lm.x), lz = Math.round(lm.z);
          const list = (sim.shared.landmarks ??= []);
          if (list.some((e) => e[0] === lm.kind && e[1] === dim && e[2] === lx && e[3] === lz)) continue;
          list.push([lm.kind, dim, lx, lz]);
          sim.rpgRev++;
          sim.addFlag('lm:' + lm.kind);
          sim.sink.broadcast({ t: 'landmarks', l: landmarksWire(sim) });
          sim.sink.emit({ p: p.slot }, ['s', 'landmark_discover', 0.9, 1]);
          recordBountyLandmark(sim, lm.kind);
        }
      }
    }
  }
}
