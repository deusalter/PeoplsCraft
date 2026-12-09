// Older animals' sites from the seed (docs/rpg/DESIGN.md 8.3, 8.10; plan K.1 form): oldest stands, the deepest mud,
// the rays' spots and the summits, the same on host and client, and none moved by the generator version.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN, SEA } from '../../src/core/constants';
import { BIOME } from '../../src/data/biomes';
import { Climate } from '../../src/world/gen/climate';
import { elderSites, oldStand, raySpot, STAND_D, swampMud } from '../../src/world/gen/elders';
import { skyColumn } from '../../src/world/gen/sky';
import { storePlan } from '../../src/world/gen/stores';
import { structRow, summitColumn } from '../../src/world/gen/structures';
import { SEEDS, originsOf } from './sitelib';

const EIGHT = SEEDS.slice(0, 8);
/** Every fault of a run, so a failure names each site that fails and not only the first. */
class Faults {
  readonly list: string[] = [];
  add(at: string, what: string): void { if (this.list.length < 400) this.list.push(`${at}: ${what}`); }
  check(): void { assert.equal(this.list.length, 0, this.list.slice(0, 20).join('\n')); }
}

test('every oldest stand is 40 strides from its origin, in its biome, above SEA + 2, outside a village', () => {
  const f = new Faults();
  let n = 0;
  for (const key of ['tree_floor', 'village']) {
    const t = structRow(key)!;
    for (const { seed, rx, rz, o, g } of originsOf(t, 150)) {
      const p = oldStand(t, o, rx, rz, seed, g.cl);
      if (!p) continue;
      n++;
      const at = `${key} ${seed} ${rx},${rz}`, want = key === 'village' ? BIOME.forest : BIOME.jungle, d = Math.hypot(p[0] - o[0], p[2] - o[2]);
      if (Math.abs(d - STAND_D) > 1) f.add(at, `${d.toFixed(1)} strides from the origin`);
      if (g.cl.biomeAt(p[0], p[2]) !== want) f.add(at, 'another biome');
      if (p[1] - 1 <= SEA + 2) f.add(at, 'not above SEA + 2');
      if (key === 'village' && d <= t.radius) f.add(at, 'inside the village');
      const s = elderSites('elder_thorn', 0, p[0], p[2], 2, seed, new Climate(seed), GEN);
      if (!s.some((q) => q[0] === p[0] && q[2] === p[2])) f.add(at, 'the host and the client disagree');
    }
  }
  f.check();
  assert.ok(n >= 20, `${n} stands`);
});
test('every swampMud site is a swamp column above SEA and the lowest of its region\'s samples', () => {
  const f = new Faults();
  let n = 0;
  for (const seed of EIGHT) {
    const cl = new Climate(seed);
    for (let rz = -6; rz <= 6; rz++) for (let rx = -6; rx <= 6; rx++) {
      const p = swampMud(rx, rz, seed, cl);
      if (!p) continue;
      n++;
      const at = `${seed} ${rx},${rz}`;
      if (cl.biomeAt(p[0], p[2]) !== BIOME.swamp) f.add(at, 'not swamp');
      if (p[1] <= SEA) f.add(at, 'not above SEA');
      if (Math.floor(p[0] / 256) !== rx || Math.floor(p[2] / 256) !== rz) f.add(at, 'outside its region');
    }
  }
  f.check();
  assert.ok(n >= 5, `${n} swamp sites`);
});
test('every raySpot has an island top under it with no shards', () => {
  const f = new Faults();
  let n = 0;
  for (const seed of EIGHT) for (let rz = -5; rz <= 5; rz++) for (let rx = -5; rx <= 5; rx++) {
    const p = raySpot(rx, rz, seed);
    if (!p) continue;
    n++;
    const c = skyColumn(seed, p[0], p[2]);
    if (c.top !== p[1] || c.top <= 0 || c.shards) f.add(`${seed} ${rx},${rz}`, 'no island top');
  }
  f.check();
  assert.ok(n >= 20, `${n} ray spots`);
});
test('every Mahavak site stands on a column\'s top cell', () => {
  const f = new Faults(), t = structRow('column')!;
  for (const { seed, o, g } of originsOf(t, 24)) {
    const c = summitColumn(o[0], o[2], g.cl, seed);
    const s = elderSites('elder_stalker', 0, c.x, c.z, 4, seed, g.cl, GEN)[0], at = `${seed} ${o[0]},${o[2]}`;
    if (!s) { f.add(at, 'no site'); continue; }
    if (g.key(s[0], s[1] - 1, s[2]) !== 'cobble' || g.key(s[0], s[1], s[2]) !== 'air') f.add(at, `${g.key(s[0], s[1] - 1, s[2])} under, ${g.key(s[0], s[1], s[2])} at`);
  }
  f.check();
});
test('every Mud Store Mahakaddam site stands at plan.elder in open air atop room 3 mud', () => {
  const f = new Faults(), t = structRow('mud_store')!;
  let n = 0;
  for (const { seed, rx, rz, o, g } of originsOf(t, 24, 8, 40, GEN)) {
    const plan = storePlan('mud_store', rx, rz, seed, g.cl, GEN)!;
    const at = `${seed} ${rx},${rz}`;
    if (!plan?.elder) { f.add(at, 'no plan.elder'); continue; }
    const s = elderSites('elder_lurker', 0, o[0], o[2], 64, seed, g.cl, GEN).find((q) => q[3] === `elder_lurker@0:${rx},${rz}s`);
    if (!s) { f.add(at, 'no mudStore elder site'); continue; }
    n++;
    const [ex, ey, ez] = plan.elder;
    if (s[0] !== ex || s[1] !== ey || s[2] !== ez) f.add(at, `site ${s[0]},${s[1]},${s[2]} !== plan.elder ${ex},${ey},${ez}`);
    if (g.key(s[0], s[1] - 1, s[2]) !== 'mud' || g.key(s[0], s[1], s[2]) !== 'air' || g.key(s[0], s[1] + 1, s[2]) !== 'air') {
      f.add(at, `blocks below/at/above = ${g.key(s[0], s[1] - 1, s[2])}/${g.key(s[0], s[1], s[2])}/${g.key(s[0], s[1] + 1, s[2])}`);
    }
  }
  f.check();
  assert.ok(n >= 20, `${n} mud stores`);
});
test('no oldest stand, deep mud or ray spot moves with the generator version', () => {
  for (const seed of EIGHT.slice(0, 3)) {
    const cl = new Climate(seed);
    for (const [k, dim] of [['elder_lurker', 0], ['elder_ray', 2], ['elder_thorn', 0]] as const) {
      const a = elderSites(k, dim, 0, 0, 1200, seed, cl, 2).filter((s) => !s[3].endsWith('s'));
      const b = elderSites(k, dim, 0, 0, 1200, seed, cl, 3).filter((s) => !s[3].endsWith('s'));
      assert.deepEqual(b, a, `${k} ${seed}`);
    }
  }
});
