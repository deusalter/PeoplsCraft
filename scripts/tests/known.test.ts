// The crew's known cells (docs/rpg/DESIGN.md 10.2, 10.4, 10.10).
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { GEN } from '../../src/core/constants';
import { CELL, REGION, SEE_R } from '../../src/data/map';
import type { S2C } from '../../src/net/protocol';
import { KnownSet, knownTick } from '../../src/sim/known';
import { rpgWelcome } from '../../src/sim/rpgstate';
import { Inventory } from '../../src/sim/inventory';
import { Sim } from '../../src/sim/sim';
import { mapModel, placesPending } from '../../src/ui/models/map';
import { Climate } from '../../src/world/gen/climate';
import { STRUCTS, structAt } from '../../src/world/gen/structures';
import { play, rig } from './codexlib';

/** Every message broadcast from now on. */
function heard(sim: Sim): S2C[] {
  const l: S2C[] = [];
  (sim.sink as { broadcast(m: S2C): void }).broadcast = (m) => { l.push(m); };
  return l;
}
/** The cells whose centre lies within the sight radius of (x, z). */
function within(x: number, z: number): Set<string> {
  const out = new Set<string>();
  for (let cz = -20; cz <= 60; cz++) for (let cx = -20; cx <= 60; cx++) if (Math.hypot((cx + 0.5) * CELL - x, (cz + 0.5) * CELL - z) <= SEE_R) out.add(cx + ',' + cz);
  return out;
}

test('a player at (100, 70, 100) makes known every cell whose centre is within 56 strides, and no other', () => {
  const r = rig(); play(r, 'a', 100, 70, 100);
  knownTick(r.sim);
  const want = within(100, 100);
  for (let cz = -20; cz <= 60; cz++) for (let cx = -20; cx <= 60; cx++) assert.equal(r.sim.known.has(0, cx, cz), want.has(cx + ',' + cz), `cell ${cx},${cz}`);
  assert.ok(want.size >= 9, `${want.size} cells`);
  assert.equal(r.sim.known.has(1, 3, 3), false, 'another realm knows nothing');
});

test('a second player 1,000 strides off adds the cells round them to the same set', () => {
  const r = rig(); play(r, 'a', 100, 70, 100); play(r, 'b', 1100, 70, 100);
  knownTick(r.sim);
  for (const c of within(100, 100)) assert.ok(r.sim.known.has(0, ...(c.split(',').map(Number) as [number, number])));
  for (let cx = 30; cx <= 36; cx++) for (let cz = 1; cz <= 5; cz++) {
    const near = Math.hypot((cx + 0.5) * CELL - 1100, (cz + 0.5) * CELL - 100) <= SEE_R;
    assert.equal(r.sim.known.has(0, cx, cz), near, `cell ${cx},${cz} by b`);
  }
});

test('the shared state saves what is known; a new sim on that world loads it whole; welcome carries it', () => {
  const r = rig(); play(r, 'a', 100, 70, 100); play(r, 'b', -2000, 70, 900, 1);
  knownTick(r.sim);
  const saved = r.sim.exportShared().known!;
  assert.ok(Object.keys(saved[0]).length > 0 && Object.keys(saved[1]).length > 0, 'two realms saved');
  for (const s of Object.values(saved[0])) assert.equal(s.length, 44, 'a region is 32 bytes, 44 characters');
  const again = new KnownSet(); again.fromWire(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(again.toWire(), r.sim.known.toWire(), 'round trip');
  const r2 = rig(); r2.world.state.known = JSON.parse(JSON.stringify(saved));
  const sim2 = new Sim(r2.world, r2.sim.opt, r2.sim.deps);
  assert.deepEqual(sim2.known.toWire(), r.sim.known.toWire(), 'a sim made on the saved world knows the same');
  assert.deepEqual(rpgWelcome(r.sim).known, saved, 'welcome carries the known cells');
});

test('an old world without known loads empty, saves no known field until a cell is known, and gets one at the first second', () => {
  const r = rig();
  assert.equal(r.world.state.known, undefined);
  assert.deepEqual(r.sim.known.regionKeys(0), []);
  assert.equal('known' in r.sim.exportShared(), false, 'nothing written for a world that has walked nowhere');
  assert.deepEqual(rpgWelcome(r.sim).known, [{}, {}, {}]);
  play(r, 'a', 5, 70, 5); knownTick(r.sim);
  assert.ok(r.sim.exportShared().known && Object.keys(r.sim.exportShared().known![0]).length > 0);
});

test('the known message carries only the cells new in that second, once a second', () => {
  const r = rig(), a = play(r, 'a', 100, 70, 100), l = heard(r.sim);
  const rev0 = r.sim.rpgRev;
  knownTick(r.sim);
  const first = l.filter((m) => m.t === 'known');
  assert.equal(first.length, 1);
  const m0 = first[0] as Extract<S2C, { t: 'known' }>;
  assert.equal(m0.d, 0); assert.equal(m0.c.length / 2, within(100, 100).size);
  assert.ok(r.sim.rpgRev > rev0, 'a solo tab saves it');
  l.length = 0; knownTick(r.sim);
  assert.equal(l.filter((m) => m.t === 'known').length, 0, 'standing still tells nothing');
  a.body.teleport(140, 70, 100); knownTick(r.sim);
  const m1 = l.find((m) => m.t === 'known') as Extract<S2C, { t: 'known' }>;
  const fresh = [...within(140, 100)].filter((c) => !within(100, 100).has(c));
  assert.equal(m1.c.length / 2, fresh.length, 'only the cells first known');
  for (let i = 0; i < m1.c.length; i += 2) assert.ok(fresh.includes(m1.c[i] + ',' + m1.c[i + 1]));
  // the sim's own step makes the look on its tick 35 of each second, and only then
  l.length = 0; r.sim.shared.tick = 0;
  a.body.teleport(400, 70, 400);
  let at = -1;
  for (let i = 0; i < 60; i++) { r.sim.step(); if (at < 0 && l.some((m) => m.t === 'known')) at = r.sim.tick; }
  assert.equal(l.filter((m) => m.t === 'known').length, 1, 'one message in a second');
  assert.equal(at % 60, 35, 'on its own tick');
});

test('a client set takes the host\'s cells and answers has() for them alone', () => {
  const k = new KnownSet();
  k.add(0, [1, 2, -3, 4, -17, -33]);
  assert.ok(k.has(0, 1, 2) && k.has(0, -3, 4) && k.has(0, -17, -33));
  assert.ok(!k.has(0, 2, 1) && !k.has(1, 1, 2));
  const w = k.toWire();
  assert.deepEqual(Object.keys(w[0]).sort(), ['-1,0', '-2,-3', '0,0']);
  k.fromWire(undefined);
  assert.equal(k.has(0, 1, 2), false, 'a welcome with nothing empties it');
});

test('the map\'s places: worked out in strips of at most a few milliseconds, the same as at one go, and a newly known cell costs no new work', () => {
  const seed = 12345, climate = new Climate(seed), rpg = new RpgMirror(), k = rpg.known;
  // the crew has walked lines across 36 regions
  for (let x = 0; x < 6 * REGION; x += 40) for (let z = 0; z < 6 * REGION; z += 400) k.mark(0, x, z);
  const input = () => ({
    seed, gen: GEN, climate, rpg, members: [], pings: [], me: { dim: 0, x: 0, z: 0, yaw: 0 }, bed: null, fall: null,
    flags: new Set<string>(), tab: 0 as const, scale: 4 as const, players: [], inv: new Inventory(), recallT: 0,
  });
  let calls = 0, places = mapModel(input()).places;
  for (calls = 1; placesPending() && calls < 5000; calls++) places = mapModel(input()).places;
  assert.ok(calls > 1, `spread over ${calls} calls`);
  // the same as every row's origins in a known cell, worked out at one go
  const want = new Set<string>();
  const stores = new Set(['dungeon', 'sand_store', 'sea_store', 'mud_store', 'quarry_store', 'air_store']);
  for (const key of k.regionKeys(0)) {
    const [rx, rz] = key.split(',').map(Number), x0 = rx * REGION, z0 = rz * REGION;
    for (const t of STRUCTS) {
      if (t.dim !== 0 || stores.has(t.key) || (t.since ?? 1) > GEN) continue;
      const size = t.cell * 16;
      for (let sz = Math.floor(z0 / size); sz <= Math.floor((z0 + REGION - 1) / size); sz++)
        for (let sx = Math.floor(x0 / size); sx <= Math.floor((x0 + REGION - 1) / size); sx++) {
          const o = structAt(t, sx, sz, seed, climate, GEN);
          if (o && k.has(0, Math.floor(o[0] / CELL), Math.floor(o[2] / CELL))) want.add(`${t.key}@${sx},${sz}`);
        }
    }
  }
  assert.deepEqual(new Set(places.map((p) => p.id)), want);
  // a friend's newly known cells in a region already known: the list again, from what was found
  let best = Infinity;
  for (let i = 0; i < 6; i++) {
    const rev = k.rev;
    k.add(0, [i * 3, 9]);
    assert.ok(k.rev > rev, "a cell not known before");
    const t0 = performance.now();
    mapModel(input());
    best = Math.min(best, performance.now() - t0);
    assert.equal(placesPending(), false);
  }
  assert.ok(best < 4, `a new cell's model took ${best.toFixed(2)} ms`);
});
