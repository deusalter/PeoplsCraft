// What the site tests of the stores (docs/rpg/DESIGN.md 9.13) share: the plan K.1 form at origins the real generator
// makes in worlds of version 3, with the assertions every store's plan makes of its ground.
import { B, BLOCKS } from '../../src/data/blocks';
import { STORE_SPECS } from '../../src/data/stores';
import { STORE_MARK, storePlan, type StorePlan } from '../../src/world/gen/stores';
import { STRUCTS, structAt } from '../../src/world/gen/structures';
import { Faults, type Origin, originsOf } from './sitelib';

const OLD = STRUCTS.filter((u) => u.key === 'village' || u.key === 'ruin' || u.key.startsWith('arena'));
export interface Checked { f: Faults; all: Origin[]; plans: number }
/** The common assertions at `want` origins of `kind`; `more` adds a row's own. */
export function checkStores(kind: string, want: number, maxRing: number, more?: (q: Origin, plan: StorePlan, ok: (c: boolean, what: string) => void) => void): Checked {
  const t = STRUCTS.find((u) => u.key === kind)!, all = originsOf(t, want, 8, maxRing, 3), f = new Faults();
  let plans = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, plan = storePlan(kind, q.rx, q.rz, q.seed, g.cl, 3);
    if (!plan) { ok(false, 'no plan'); continue; }
    plans++;
    const inside = (x: number, y: number, z: number): boolean => plan.rooms.some((r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d && y >= r.y && y < r.y + r.h)
      || plan.halls.some((h) => x >= h.x0 && x <= h.x1 && z >= h.z0 && z <= h.z1 && y <= h.y1 && y >= (h.floor ? h.floor(x, z) : h.y0))
      || plan.cut.some((c) => c[0] === x && c[1] === y && c[2] === z);
    // every room is inside its shell: each face of its box is solid wherever it is not a way into a passage
    plan.rooms.forEach((r, i) => {
      let open = 0;
      for (let z = r.z - 1; z <= r.z + r.d; z++) for (let x = r.x - 1; x <= r.x + r.w; x++) for (let y = r.y - 1; y <= r.y + r.h; y++) {
        const face = x === r.x - 1 || x === r.x + r.w || z === r.z - 1 || z === r.z + r.d || y === r.y - 1 || y === r.y + r.h;
        if (!face || inside(x, y, z)) continue;
        const id = g.get(x, y, z);
        if (!BLOCKS[id].solid) open++;
        if (r.fitted && id !== B.fitted_stone) ok(false, `the fitted room ${i}'s shell at ${x - r.x},${y - r.y},${z - r.z} is ${g.key(x, y, z)}`);
      }
      if (r.fitted) {
        // nothing breakable in the fitted shell, a passage's end included
        for (let z = r.z - 1; z <= r.z + r.d; z++) for (let x = r.x - 1; x <= r.x + r.w; x++) for (const y of [r.y - 1, r.y + r.h]) if (g.get(x, y, z) !== B.fitted_stone) ok(false, `the fitted room ${i}'s floor or roof at ${x - r.x},${z - r.z}: ${g.key(x, y, z)}`);
      }
      ok(open === 0, `room ${i} is shut in its shell: ${open} open cells`);
    });
    // every room of a step 5 store is open: nothing stands in it but what the plan puts there (a Sealed Store's rooms keep
    // the old build's furnishing)
    if (kind !== 'dungeon') {
      const placed = new Set([...plan.extra, ...plan.chests, ...plan.nests].map(([x, y, z]) => `${x},${y},${z}`));
      plan.rooms.forEach((r, i) => {
        const fill = STORE_SPECS[kind as keyof typeof STORE_SPECS]?.fill.find((u) => u[0] === i);
        let solid = 0;
        for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) {
          const id = g.get(x, y, z);
          if (id !== 0 && !placed.has(`${x},${y},${z}`) && !(fill && id === B[fill[1]])) solid++;
        }
        ok(solid === 0, `room ${i}${r.fitted ? ' (fitted)' : ''} has ${solid} cells of ground left in it`);
      });
    }
    for (const [x, y, z, table] of plan.chests) {
      const e = g.ent(x, y, z);
      ok(g.get(x, y, z) === B.chest && e?.kind === 'chest' && e.data === STORE_MARK + table, `the store chest ${table} at ${x},${y},${z}: ${g.key(x, y, z)} ${e?.data}`);
      ok(plan.rooms.some((r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d && y >= r.y && y < r.y + r.h), `the chest ${table} stands in a room`);
    }
    for (const [x, y, z, mob] of plan.nests) {
      const e = g.ent(x, y, z);
      ok(g.get(x, y, z) === B.brood_nest && e?.kind === 'nest' && e.data === mob, `the nest of ${mob} at ${x},${y},${z}: ${g.key(x, y, z)}`);
      ok(plan.rooms.some((r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d && y >= r.y && y < r.y + r.h), `the nest of ${mob} stands in a room`);
    }
    // no cell of a new row within the round of a village, a ruin or a floor
    if (kind !== 'dungeon') for (const u of OLD) {
      if (u.dim !== t.dim) continue;
      const size = u.cell * 16;
      for (let rz = Math.floor((q.o[2] - 120) / size); rz <= Math.floor((q.o[2] + 120) / size); rz++) for (let rx = Math.floor((q.o[0] - 120) / size); rx <= Math.floor((q.o[0] + 120) / size); rx++) {
        const o = structAt(u, rx, rz, q.seed, u.dim === 0 ? g.cl : null, 3);
        if (!o) continue;
        for (const r of plan.rooms) {
          const dx = Math.max(r.x - 1 - o[0], 0, o[0] - (r.x + r.w)), dz = Math.max(r.z - 1 - o[2], 0, o[2] - (r.z + r.d));
          if (dx * dx + dz * dz <= u.radius * u.radius) ok(false, `a room within the radius of the ${u.key} at ${o[0]},${o[2]}`);
        }
      }
    }
    if (more) more(q, plan, ok);
  }
  return { f, all, plans };
}
