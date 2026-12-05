// Fitted stone (docs/rpg/DESIGN.md 9.2, 9.13): the key, the loosening, the setting again and the break times.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DAY_LENGTH } from '../../src/core/constants';
import { B, BLOCK_BY_KEY } from '../../src/data/blocks';
import { onUse } from '../../src/sim/actions';
import { breakTimeMin } from '../../src/sim/rules';
import { storesTick } from '../../src/sim/stores';
import { GROUND, hold, learn, rig } from './storelib';

const X = 2, Y = GROUND, Z = 0;
function wall() {
  const r = rig(), p = r.join('a', 0.5, GROUND, 0.5);
  for (let y = Y; y <= Y + 2; y++) r.store.setBlock(X, y, Z, B.fitted_stone);
  return { ...r, p };
}
const use = (r: ReturnType<typeof wall>, seq: number): boolean => onUse(r.sim, r.p, { t: 'use', seq, x: X, y: Y, z: Z, id: r.store.getBlock(X, Y, Z) });

test('a fitted stone takes a Mahatam Remains, a Spire Crystal and a heartroot alike, and refuses thorn', () => {
  for (const k of ['elder_shade_remains', 'elder_shard_remains', 'heartroot']) {
    const r = wall();
    hold(r.p, k, 2);
    assert.equal(use(r, 1), true, k);
    assert.equal(r.store.getBlock(X, Y, Z), B.loose_stone, `${k}: the stone gives`);
    assert.equal(r.store.getBlock(X, Y + 1, Z), B.loose_stone, `${k}: and the one over it`);
    assert.equal(r.store.getBlock(X, Y + 2, Z), B.fitted_stone, `${k}: no more than two`);
    assert.equal(r.p.inv.held()?.n, 1, `${k}: one remains is spent`);
  }
  const r = wall();
  hold(r.p, 'thorn', 3);
  assert.equal(use(r, 1), false);
  assert.equal(r.store.getBlock(X, Y, Z), B.fitted_stone);
  assert.equal(r.p.inv.held()?.n, 3, 'nothing spent');
  assert.ok(r.toasts(r.p).some((t) => /remains/i.test(t)), 'told why');
});

test('a pick breaks a loose stone at once; unbroken for 60 s it sets again, also in a chunk that comes back after its time', () => {
  const r = wall(), { sim, p, store } = r;
  hold(p, 'elder_gnawer_remains');
  use(r, 1);
  hold(p, 'stone_pickaxe');
  assert.ok(breakTimeMin(B.loose_stone, p.inv, p.stats, p.modes) <= 0.35, 'at once');
  // a minute less a second: still loose
  sim.shared.clock += (59 / DAY_LENGTH);
  storesTick(sim);
  assert.equal(store.getBlock(X, Y, Z), B.loose_stone);
  sim.shared.clock += (2 / DAY_LENGTH);
  storesTick(sim);
  assert.equal(store.getBlock(X, Y, Z), B.fitted_stone, 'set again');
  assert.equal(store.getBlock(X, Y + 1, Z), B.fitted_stone);
  assert.equal(store.getEnt(X, Y, Z), null);
  // loosened again, the chunk unloaded past the time, then loaded: it sets on the first pass
  hold(p, 'elder_gnawer_remains');
  use(r, 2);
  store.unloaded.add(`${X >> 4},${Z >> 4}`);
  sim.shared.clock += (120 / DAY_LENGTH);
  storesTick(sim);
  store.unloaded.clear();
  storesTick(sim);
  assert.equal(store.getBlock(X, Y, Z), B.fitted_stone, 'loaded after its time, it is set');
});

test('a fitted stone breaks in 30 s to an iron pick, 18 s to a Jalit pick, 3.6 s with Through dressed stone, and drops nothing', () => {
  const r = wall(), { p } = r;
  const t = (k: string): number => { hold(p, k); return breakTimeMin(B.fitted_stone, p.inv, p.stats, p.modes); };
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
  assert.ok(near(t('stone_pickaxe'), 45), `stone ${t('stone_pickaxe')}`);
  assert.ok(near(t('iron_pickaxe'), 30), `iron ${t('iron_pickaxe')}`);
  assert.ok(near(t('cinder_pickaxe'), 18), `Jalit ${t('cinder_pickaxe')}`);
  learn(p, 'k6b');
  assert.ok(near(t('cinder_pickaxe'), 3.6), `Jalit with k6b ${t('cinder_pickaxe')}`);
  assert.deepEqual(BLOCK_BY_KEY.get('fitted_stone')!.drops, []);
  assert.deepEqual(BLOCK_BY_KEY.get('loose_stone')!.drops, []);
});
