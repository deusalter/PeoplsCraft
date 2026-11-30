// Plan A.3 `burned_hearths` and its row of K.1, at 300 houses and more of burned villages, on the ground the real
// generator makes, set beside the same houses as the generator before step 4 built them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { STRUCTS, regionsNear, structAt, villageHouses } from '../../src/world/gen/structures';
import { Faults, Ground, SEEDS } from './sitelib';

test('burned hearths: what its lines name stands in every house of a burned village', () => {
  const f = new Faults();
  let houses = 0, burned = 0, whole = 0;
  const seeds = new Set<number>();
  for (const seed of SEEDS) {
    if (houses >= 300 && seeds.size >= 8) break;
    const g = new Ground(seed), old = new Ground(seed, 0, 1);
    for (let ring = 0; ring <= 30; ring++) for (let rz = -ring; rz <= ring; rz++) for (let rx = -ring; rx <= ring; rx++) {
      if (Math.max(Math.abs(rx), Math.abs(rz)) !== ring) continue;
      const v = villageHouses(rx, rz, seed, g.cl, GEN);
      if (!v) continue;
      // before step 4 killing floors were stamped over one another and over villages; where a floor of then stands
      // over this village, the old build is no measure of it (plan B keeps the floors apart from step 4 on)
      if (STRUCTS.some((u) => u.key.startsWith('arena') && u.dim === 0 && regionsNear(u, v.x, v.z, 32 + u.radius, (ux, uz) => { const a = structAt(u, ux, uz, seed, g.cl, 1); return !!a && Math.hypot(a[0] - v.x, a[2] - v.z) < 32 + u.radius + 1; }))) continue;
      const q = { seed, rx, rz, o: [v.x, v.y, v.z] as [number, number, number], g }, ok = f.at(q);
      if (v.burned) { burned++; seeds.add(seed); ok(g.cl.biomeAt(v.x, v.z) === BIOME.savanna, 'a burned village stands in savanna'); }
      else if (whole > 40) continue;
      else whole++;
      const round = new Set<string>();
      for (const h of v.houses) {
        const [hx, hy, hz] = h.hearth;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) round.add(`${hx + dx},${hy},${hz + dz}`);
        if (v.burned) houses++;
        // the house against the same house built before step 4: only the burned floor, the hearthstone with the cell
        // under it, and the furnishing moved off the line from the door to the stone differ (plan A.5)
        const fx = h.face < 2 ? h.hx : h.hx + 1, fz = h.face < 2 ? h.hz + 1 : h.hz;
        const ox = h.hx - (h.face === 0 ? 1 : h.face === 1 ? -1 : 0), oz = h.hz - (h.face === 2 ? 1 : h.face === 3 ? -1 : 0);
        const hearthDiff = (cx: number, y: number, cz: number): boolean =>
          (cx === hx && cz === hz && (y === hy || y === hy - 1)) || (y === hy + 1 && ((cx === fx && cz === fz) || (cx === ox && cz === oz)));
        for (let dz = -h.hd - 1; dz <= h.hd + 1; dz++) for (let dx = -h.hw - 1; dx <= h.hw + 1; dx++) for (let y = h.hy - 5; y <= h.hy + 6; y++) {
          const cx = h.hx + dx, cz = h.hz + dz, now = g.get(cx, y, cz), was = old.get(cx, y, cz);
          const inRound = v.burned && y === hy && Math.abs(cx - hx) <= 1 && Math.abs(cz - hz) <= 1 && (cx !== hx || cz !== hz);
          if (inRound) ok(now === B.charred_planks && was === B.oak_planks, `the floor round the hearth at ${cx - hx},${cz - hz} is burned black`);
          // from step 4 on a path stops a stride short of every house (K.1 of the village)
          else if (now !== was && !hearthDiff(cx, y, cz) && was !== B.path && old.get(cx, y - 1, cz) !== B.path) ok(false, `the house at ${h.hx},${h.hz} is as an unburned one at ${dx},${y - h.hy},${dz}: ${g.key(cx, y, cz)} for ${old.key(cx, y, cz)}`);
        }
        const sx = h.face === 0 ? 1 : h.face === 1 ? -1 : 0, sz = h.face === 2 ? 1 : h.face === 3 ? -1 : 0;
        const cx = h.hx - sx * (h.hw - 1) - (sx === 0 ? h.hw - 1 : 0), cz = h.hz - sz * (h.hd - 1) - (sz === 0 ? h.hd - 1 : 0), e = g.ent(cx, h.hy + 1, cz);
        ok(g.get(cx, h.hy + 1, cz) === B.crate && e?.kind === 'crate' && e.data === 'village', 'the house has its stocked crate');
      }
      for (let dz = -32; dz <= 32; dz++) for (let dx = -32; dx <= 32; dx++) for (let y = 1; y < 250; y++) {
        if (g.get(v.x + dx, y, v.z + dz) === B.charred_planks && !round.has(`${v.x + dx},${y},${v.z + dz}`)) ok(false, `burned planks away from a hearth at ${dx},${y},${dz}`);
      }
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(houses >= 300 && seeds.size >= 8 && whole > 0, `${houses} houses of ${burned} burned villages over ${seeds.size} seeds, ${whole} unburned villages`);
});
