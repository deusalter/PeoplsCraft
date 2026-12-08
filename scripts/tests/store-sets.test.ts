// The set pieces of the stores (docs/rpg/DESIGN.md 9.4, 9.13): nests by water, the way floods, the faster nests of a
// fitted room, the long bridge's rays, and the quiet when the last nest is broken.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { breakBlock, onUse } from '../../src/sim/actions';
import { nestEvery, nestQuiet, storesTick } from '../../src/sim/stores';
import type { BlockEnt } from '../../src/sim/voxels';
import { Climate } from '../../src/world/gen/climate';
import { STORE_MARK, type StorePlan, storePlan } from '../../src/world/gen/stores';
import { rig, worldRecord } from './storelib';

/** The first store of `kind` found near the zero region of a seed. */
function find(kind: string): { seed: number; plan: StorePlan } {
  for (let seed = 1; seed < 400; seed++) {
    const cl = new Climate(seed);
    for (let rz = -3; rz <= 3; rz++) for (let rx = -3; rx <= 3; rx++) { const plan = storePlan(kind, rx, rz, seed, cl, 3); if (plan) return { seed, plan }; }
  }
  throw new Error('no ' + kind);
}
const second = (sim: { tick: number }, run: () => void): void => { sim.tick += 60; run(); };

test('a nest with water beside it puts out nothing', () => {
  const r = rig(), e: BlockEnt = { x: 5, y: 70, z: 5, kind: 'nest', data: { mob: 'stonegnawer', t: 0 } };
  r.store.setBlock(5, 70, 5, B.brood_nest);
  assert.equal(nestQuiet(r.sim.realms[0], e), false);
  r.store.setBlock(5, 70, 6, B.water);
  assert.equal(nestQuiet(r.sim.realms[0], e), true);
});

test('the way floods: an opened roof under water fills room 0 in 1 s, room 1 in 2 s, all six in 6 s; a block in the hole stops it', () => {
  const { seed, plan } = find('sea_store');
  const water = (q: StorePlan['rooms'][number], s: ReturnType<typeof rig>['store']): boolean => s.getBlock(q.x + 4, q.y + 1, q.z + 4) === B.water;
  for (const stop of [false, true]) {
    const r = rig(worldRecord(seed)), [ox, oy, oz] = plan.origin, store = r.store;
    // the store as built: rooms of air in rock, and the sea over the bed
    for (const q of plan.rooms) for (let y = q.y - 1; y <= q.y + q.h; y++) for (let z = q.z - 1; z <= q.z + q.d; z++) for (let x = q.x - 1; x <= q.x + q.w; x++) store.setBlock(x, y, z, x < q.x || x >= q.x + q.w || z < q.z || z >= q.z + q.d || y < q.y || y >= q.y + q.h ? B.wardstone : 0);
    for (const h of plan.halls) for (let y = h.y0; y <= h.y1; y++) for (let z = h.z0; z <= h.z1; z++) for (let x = h.x0; x <= h.x1; x++) store.setBlock(x, y, z, 0);
    const p = r.join('a', ox + 0.5, oy + 40, oz + 0.5);
    storesTick(r.sim);
    assert.equal(water(plan.rooms[0], store), false, 'shut, nothing comes in');
    // the roof cell broken, with the sea standing over it
    const [hx, hy, hz] = plan.roof![40];
    store.setBlock(hx, hy, hz, 0); store.setBlock(hx, hy + 1, hz, B.water);
    second(r.sim, () => storesTick(r.sim));
    assert.ok(water(plan.rooms[0], store), 'room 0 within 1 s');
    assert.equal(water(plan.rooms[1], store), false);
    if (stop) {
      store.setBlock(hx, hy, hz, B.wardstone); store.setBlock(hx, hy + 1, hz, B.wardstone);
      for (let i = 0; i < 6; i++) second(r.sim, () => storesTick(r.sim));
      assert.equal(water(plan.rooms[1], store), false, 'a block in the hole stops it before room 1');
      continue;
    }
    second(r.sim, () => storesTick(r.sim));
    assert.ok(water(plan.rooms[1], store), 'room 1 within 2 s');
    for (let i = 0; i < 4; i++) second(r.sim, () => storesTick(r.sim));
    assert.ok(plan.rooms.every((q) => water(q, store)), 'all six within 6 s');
    assert.equal(r.sim.shared.stores![`sea_store@${plan.rx},${plan.rz}`].f, 6);
    assert.ok(r.ev.some(([, e]) => e[0] === 'n' && /sea is coming in/.test(String(e[1]))), 'the banner');
    void p;
  }
});

test('while a player is inside a Sealed Store\'s fitted room its nests put out every 4 s, every 7 s once nobody is', () => {
  const { seed, plan } = find('dungeon');
  const r = rig(worldRecord(seed)), [nx, ny, nz, mob] = plan.nests[0], fit = plan.rooms.find((q) => q.fitted)!;
  const e: BlockEnt = { x: nx, y: ny, z: nz, kind: 'nest', data: { mob, t: 0 } };
  const p = r.join('a', nx + 6.5, ny, nz + 0.5);
  assert.equal(nestEvery(r.sim.realms[0], e), 7);
  p.body.teleport(fit.x + 2.5, fit.y, fit.z + 2.5);
  assert.equal(nestEvery(r.sim.realms[0], e), 4);
  p.body.teleport(nx + 6.5, ny, nz + 0.5);
  assert.equal(nestEvery(r.sim.realms[0], e), 7);
});

test('on the long bridge a player 16 strides or more from any island top draws a ray within 20 s, never more than 3', () => {
  const { seed, plan } = find('air_store');
  const r = rig(worldRecord(seed)), [ox, oy, oz] = plan.origin, realm = r.sim.realms[2];
  const p = r.join('a', ox + 0.5, oy + 1, oz + 9.5);
  p.dim = 2; realm.players.push(p); r.sim.realms[0].players.splice(r.sim.realms[0].players.indexOf(p), 1);
  p.body.onGround = true;
  const rays = (): number => realm.mobs.count((m) => m.def.key === 'rift_ray');
  for (let s = 0; s < 20 && !rays(); s++) second(r.sim, () => storesTick(r.sim));
  assert.ok(rays() >= 1, 'a ray within 20 s');
  for (let s = 0; s < 200; s++) { second(r.sim, () => storesTick(r.sim)); p.body.onGround = true; }
  assert.ok(rays() <= 3, `never more than 3: ${rays()}`);
});

test('the last nest of a store broken pays each player inside 40 + 30d', () => {
  const { seed, plan } = find('dungeon');
  const r = rig(worldRecord(seed));
  r.sim.addFlag('boss:1'); r.sim.addFlag('boss:2');
  for (const [x, y, z, mob] of plan.nests) { r.store.setBlock(x, y, z, B.brood_nest); r.store.setEnt(x, y, z, 'nest', { mob, t: 0 }); }
  const q0 = plan.rooms[0], a = r.join('a', q0.x + 1.5, q0.y, q0.z + 1.5), b = r.join('b', q0.x + 7.5, q0.y + 40, q0.z + 7.5);
  storesTick(r.sim);
  const xa = a.stats.xp, xb = b.stats.xp;
  plan.nests.forEach(([x, y, z], i) => {
    breakBlock(r.sim, a, x, y, z, B.brood_nest);
    if (i < plan.nests.length - 1) assert.equal(a.stats.xp, xa, 'nothing until the last');
  });
  assert.equal(a.stats.xp - xa >= 100 || a.stats.level > 1, true, `paid ${a.stats.xp - xa}`);
  assert.equal(b.stats.xp, xb, 'a player outside the rooms is not paid');
});

test('a Quarry Store, whose rooms lie 45 to 59 strides from its origin: its last nest pays, its chest marks it opened', () => {
  const { seed, plan } = find('quarry_store');
  const r = rig(worldRecord(seed)), key = `quarry_store@${plan.rx},${plan.rz}`;
  r.sim.addFlag('boss:1');
  for (const [x, y, z, mob] of plan.nests) { r.store.setBlock(x, y, z, B.brood_nest); r.store.setEnt(x, y, z, 'nest', { mob, t: 0 }); }
  const q1 = plan.rooms[1], a = r.join('a', q1.x + 1.5, q1.y, q1.z + 1.5);
  storesTick(r.sim);
  const x0 = a.stats.xp, l0 = a.stats.level;
  for (const [x, y, z] of plan.nests) breakBlock(r.sim, a, x, y, z, B.brood_nest);
  assert.ok(a.stats.xp > x0 || a.stats.level > l0, 'paid for the quiet');
  assert.ok(r.toasts(a).some((t) => /quiet/i.test(t)), 'and told');
  const [cx, cy, cz, table] = plan.chests[0];
  r.store.setBlock(cx, cy, cz, B.chest);
  r.store.setEnt(cx, cy, cz, 'chest', { loot: STORE_MARK + table, s: null });
  onUse(r.sim, a, { t: 'use', seq: 1, x: cx, y: cy, z: cz, id: B.chest });
  assert.equal(r.sim.shared.stores?.[key]?.o, 1, 'opened once');
});
