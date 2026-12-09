// docs/rpg/DESIGN.md 5.2, 5.5: the asks met by an act on the host. A nest broken, a stone stood at, an older animal killed
// by two players, the lines of a stone touched with a bare hand, fuel left at a seen fire by two players; and what the
// bounty and the fuel never name.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SEA } from '../../src/core/constants';
import { tx } from '../../src/core/text';
import { ASKS, BOUNTY_ELDERS, MET, OPEN, TOLD, elderCoins } from '../../src/data/asks';
import { B } from '../../src/data/blocks';
import { MOBS } from '../../src/data/mobs';
import { dropItem, useBlock } from '../../src/sim/actions';
import { askTalk, offer } from '../../src/sim/asks';
import { elderSites } from '../../src/world/gen/elders';
import { locate } from '../../src/world/gen/structures';
import { type Home, force, rig, run, stand } from './askrig';

const H = (npc: string): Home => ({ x: 40, y: SEA, z: 40, npc });
const idOf = (t: number): string => ASKS[t].id;
const hit = (x: number, y: number, z: number, id: number): { x: number; y: number; z: number; nx: number; ny: number; nz: number; id: number } => ({ x, y, z, nx: 0, ny: 1, nz: 0, id });

test('nest: breaking the broken store\'s nest meets it and pays the breaker; broken with nobody, the next to talk to Desik is paid', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:wayfinder'], [H('wayfinder')]), sim = r.sim;
  r.store.unready = (x, z) => Math.hypot(x - 40, z - 40) > 8;
  const a = force(sim, 'wayfinder', 'nest'), p = stand(sim, 'a', a.x + 2, a.z), c0 = p.inv.coins, h0 = sim.shared.standing!.h;
  sim.hub.emit('broke', p, B.brood_nest, a.x, a.y, a.z);
  assert.equal(a.st, MET);
  assert.equal(p.inv.coins - c0, 30, 'the breaker is paid 30');
  assert.equal(sim.shared.standing!.h - h0, 25 + 0, 'h +25 for the ask (and the nest itself moves only the sand people)');
  const b = force(sim, 'wayfinder', 'nest'), q = stand(sim, 'b', 40, 42), c1 = q.inv.coins;
  sim.hub.emit('broke', null, B.brood_nest, b.x, b.y, b.z);
  assert.equal(b.st, TOLD, 'a fire\'s walker broke it: met, and nobody paid yet');
  askTalk(sim, 'b', 'wayfinder');
  assert.equal(b.st, MET); assert.equal(q.inv.coins - c1, 30, 'the one who told Desik is paid');
});

test('floor: standing within 12 of the stone meets it', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:wayfinder'], [H('wayfinder')]), sim = r.sim;
  const a = force(sim, 'wayfinder', 'floor');
  assert.equal(a.item, 'altar1', 'the lowest stone not yet killed at');
  const far = stand(sim, 'far', a.x + 30, a.z, a.y);
  run(sim, 61);
  assert.equal(a.st, OPEN, '30 strides off is not there');
  const p = stand(sim, 'a', a.x + 8, a.z, a.y), c0 = p.inv.coins;
  run(sim, 61);
  assert.equal(a.st, MET);
  assert.equal(p.inv.coins - c0, 20); void far;
});

test('elder: killing the older animal pays each player it counts as a striker 60 + 10d', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:wayfinder', 'boss:1'], [H('wayfinder')]), sim = r.sim;
  const a = force(sim, 'wayfinder', 'elder'), d = MOBS.get(a.item!)!, pay = elderCoins(1);
  assert.equal(a.c, pay);
  const p = stand(sim, 'a', a.x + 3, a.z, a.y), q = stand(sim, 'b', a.x - 3, a.z, a.y);
  const site = (sim.elders as unknown as { bodies: Map<string, unknown> }).bodies;
  const s = elderSites(d.key, 0, a.x, a.z, 2, sim.seed, sim.climate, sim.gen).find((e) => e[0] === a.x && e[2] === a.z)!;
  const m = sim.elders.spawnAt(sim.realms[0], d, a.x, a.y, a.z, s[3])!;
  assert.ok(m && site.get(s[3]) === m, 'the body stands at the named site');
  m.hitBy.set('b', 10); m.hitAt.set('b', sim.tick);
  r.toasts.length = 0;
  sim.realms[0].mobs.hurt(m, 1e9, 0, 0, 0, false, p);
  assert.equal(a.st, MET);
  assert.equal(r.toasts.filter((t) => t === tx('toast:coins', { n: pay })).length, 2, 'both strikers are paid the bounty');
  void q;
});
test('elder: a striker no longer in memory when it dies is owed the bounty with its share', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:wayfinder', 'boss:1'], [H('wayfinder')]), sim = r.sim;
  const a = force(sim, 'wayfinder', 'elder'), d = MOBS.get(a.item!)!, pay = elderCoins(1);
  const p = stand(sim, 'a', a.x + 3, a.z, a.y);
  const s = elderSites(d.key, 0, a.x, a.z, 2, sim.seed, sim.climate, sim.gen).find((e) => e[0] === a.x && e[2] === a.z)!;
  const m = sim.elders.spawnAt(sim.realms[0], d, a.x, a.y, a.z, s[3])!;
  // b struck it, left, and was dropped from memory after the save
  m.hitBy.set('b', 10); m.hitAt.set('b', sim.tick);
  assert.equal(sim.players.get('b'), undefined);
  const c0 = p.inv.coins;
  sim.realms[0].mobs.hurt(m, 1e9, 0, 0, 0, false, p);
  assert.equal(a.st, MET);
  assert.equal(p.inv.coins - c0 >= pay, true, 'the killer is paid the bounty');
  const owed = sim.shared.owed.b;
  assert.ok(owed, 'b is owed a share');
  const kill = owed.coins - pay;
  assert.ok(kill >= d.coins[0] && kill <= d.coins[1], `the bounty of ${pay} is owed beside the kill's ${d.coins[0]} to ${d.coins[1]} coins (owed ${owed.coins})`);
  const b = sim.join('b', 'B', null, false), cb = b.inv.coins;
  assert.equal(cb, owed.coins, 'paid at the join');
});
test('elder: killed by no player (a fire\'s walker), it is met with nobody paid, and the next to talk to Desik is paid', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:wayfinder', 'boss:1'], [H('wayfinder')]), sim = r.sim;
  const a = force(sim, 'wayfinder', 'elder'), d = MOBS.get(a.item!)!, pay = elderCoins(1);
  const p = stand(sim, 'a', a.x + 40, a.z, a.y), c0 = p.inv.coins;
  const s = elderSites(d.key, 0, a.x, a.z, 2, sim.seed, sim.climate, sim.gen).find((e) => e[0] === a.x && e[2] === a.z)!;
  const m = sim.elders.spawnAt(sim.realms[0], d, a.x, a.y, a.z, s[3])!;
  sim.realms[0].mobs.hurt(m, 1e9, 0, 0, 0, false, null, m);
  assert.ok(!m.active && sim.elders.isGone(s[3], d.elder!.sort));
  assert.equal(a.st, TOLD, 'met, and nobody paid yet');
  askTalk(sim, 'a', 'wayfinder');
  assert.equal(a.st, MET); assert.equal(p.inv.coins - c0, pay, 'the one who told Desik is paid');
});

test('no elder ask ever names a Store Silahādak, Vault Asikavak, Rim Vihanga or Spire Sakal, nor the Mud Store\'s Mahakaddam', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:wayfinder', 'boss:1', 'boss:2', 'boss:3', 'boss:4', 'boss:5', 'boss:6', 'boss:7', 'boss:8'], []), sim = r.sim;
  const seen = new Set<string>();
  for (const [x, z] of [[40, 40], [900, -300], [-1500, 700], [2400, 2400], [-3000, -2000], [5000, 100]]) {
    sim.shared.homes = [{ x, y: SEA, z, npc: 'wayfinder' }];
    for (let k = 0; k < 24; k++) {
      (sim.shared.askN ??= {}).wayfinder = k;
      const a = offer(sim, 'wayfinder');
      if (!a || idOf(a.t) !== 'elder') continue;
      seen.add(a.item!);
      assert.ok((BOUNTY_ELDERS as readonly string[]).includes(a.item!), `${a.item} is one of the five`);
    }
  }
  assert.ok(seen.size > 0, 'the bounty is asked somewhere');
  for (const k of ['elder_gnawer', 'elder_knight', 'elder_ray', 'elder_shard']) assert.ok(!seen.has(k));
});

test('lines: an empty hand on the stone meets it and sets ask:lines.<n>', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:runescribe'], [H('runescribe')]), sim = r.sim;
  const a = force(sim, 'runescribe', 'lines');
  assert.equal(a.item, 'altar1');
  const y = a.y + 2;
  r.store.setBlock(a.x, y, a.z, B.altar1);
  const p = stand(sim, 'a', a.x + 2, a.z, y), c0 = p.inv.coins;
  useBlock(sim, p, hit(a.x, y, a.z, B.altar1), 'altar1');
  assert.equal(a.st, MET);
  assert.ok(sim.flags.has('ask:lines.1'));
  assert.equal(p.inv.coins - c0, 30);
  const b = force(sim, 'runescribe', 'lines');
  assert.equal(b.item, 'altar2', 'the next asks after the next stone');
});

test('breed: an empty hand on the nest, then a word with Posak, pays the one who looked', () => {
  const r = rig(0.3, ['notch:h.2', 'npc:beastcaller', 'boss:3'], [H('beastcaller')]), sim = r.sim;
  r.store.unready = (x, z) => Math.hypot(x - 40, z - 40) > 8;
  const a = force(sim, 'beastcaller', 'breed');
  r.store.unready = () => false;
  r.store.setBlock(a.x, a.y, a.z, B.brood_nest);
  const p = stand(sim, 'a', a.x + 2, a.z, a.y + 1), q = stand(sim, 'b', 40, 42), c0 = p.inv.coins;
  useBlock(sim, p, hit(a.x, a.y, a.z, B.brood_nest), 'nest');
  assert.deepEqual(a.by, ['a']);
  askTalk(sim, 'b', 'beastcaller');
  assert.equal(a.st, OPEN, 'one who did not look tells nothing');
  askTalk(sim, 'a', 'beastcaller');
  assert.equal(a.st, MET); assert.equal(p.inv.coins - c0, 30); void q;
});

test('fuel: 24 coal dropped by two players within 16 of a seen fire meets it; an unseen fire is never named', () => {
  const r = rig(0.3, ['npc:deserter'], [H('deserter')]), sim = r.sim;
  assert.equal(offer(sim, 'deserter'), null, 'no fire in a known cell: nothing to ask');
  const sp = sim.climate.spawn, o = locate('fire_ring', sp[0], sp[1], sim.seed, sim.climate, sim.gen)!;
  sim.known.mark(0, o[0], o[2]);
  const a = force(sim, 'deserter', 'fuel');
  assert.deepEqual([a.x, a.z, a.n], [o[0], o[2], 24]);
  const p = stand(sim, 'a', o[0] + 5, o[2]), q = stand(sim, 'b', o[0] - 5, o[2]);
  dropItem(sim, p, { k: 'coal', n: 12 });
  assert.equal(a.st, OPEN); assert.equal(a.got, 12);
  const t0 = q.inv.count('ash_token'), s0 = sim.shared.standing?.s ?? 0;
  dropItem(sim, q, { k: 'coal', n: 12 });
  assert.equal(a.st, MET);
  assert.equal(q.inv.count('ash_token') - t0, 2, 'the one whose fuel made the count is paid 2 Mūda');
  assert.ok((sim.shared.standing?.s ?? 0) - s0 >= 30, 's +30 for the ask');
});

test('fuel: the ask counts only what the fire took in; a throw that folds into a stack burned that step is burned too', () => {
  const r = rig(0.3, ['npc:deserter'], [H('deserter')]), sim = r.sim;
  const sp = sim.climate.spawn, o = locate('fire_ring', sp[0], sp[1], sim.seed, sim.climate, sim.gen)!;
  sim.known.mark(0, o[0], o[2]);
  const a = force(sim, 'deserter', 'fuel');
  const p = stand(sim, 'a', o[0] + 5, o[2]);
  run(sim, 2);
  p.inv.add({ k: 'coal', n: 24 });
  const coal0 = p.inv.count('coal');
  // two drop ops between the same two steps: the second lands where the first was burned
  p.inv.remove('coal', 1); dropItem(sim, p, { k: 'coal', n: 1 });
  p.inv.remove('coal', 23); dropItem(sim, p, { k: 'coal', n: 23 });
  const f = sim.shared.fireFuel!;
  assert.equal(f.n + f.s * 4, 24, 'the fire took in all 24');
  assert.equal(a.st, MET);
  run(sim, 40);
  assert.equal(sim.realms[0].drops.list.filter((q) => q.active && q.it.k === 'coal').length, 0, 'no coal lies on the ground');
  assert.equal(p.inv.count('coal'), coal0 - 24);
});

test('fuel: a throw that folds into an older stack the fire never took in is not counted', () => {
  const r = rig(0.3, ['npc:deserter'], [H('deserter')]), sim = r.sim;
  const sp = sim.climate.spawn, o = locate('fire_ring', sp[0], sp[1], sim.seed, sim.climate, sim.gen)!;
  sim.known.mark(0, o[0], o[2]);
  const a = force(sim, 'deserter', 'fuel');
  const p = stand(sim, 'a', o[0] + 5, o[2]);
  run(sim, 2);
  dropItem(sim, p, { k: 'coal', n: 1 });
  assert.equal(a.got, 1);
  // as if that coal had lain there unburned for a while (thrown before the fire was seen, say)
  const d = sim.realms[0].drops.list.find((q) => q.active && q.it.k === 'coal')!;
  d.age = 5;
  const f = sim.shared.fireFuel!, took = f.n + f.s * 4;
  dropItem(sim, p, { k: 'coal', n: 23 });
  assert.equal(d.it.n, 24, 'it folded in');
  assert.equal(f.n + f.s * 4, took, 'the fire took nothing in');
  assert.equal(a.st, OPEN); assert.equal(a.got, 1, 'and the ask counted nothing');
});
