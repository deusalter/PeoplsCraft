// Plan D.4, the reads of sites that open on the site seen in a second place (`crossing`, `fold`, `prints`, `lamp_row`,
// `stump`: an origin of another region than the flag `cx:site:<key>.at:<rx>,<rz>`), and the reads of the killing floors,
// which open on the stone's first kill.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { tickSites } from '../../src/sim/sites';
import { STRUCTS, structAt } from '../../src/world/gen/structures';
import { crew, open, play, tick } from './codexlib';

const point = (key: string, seed: number, cl: Parameters<typeof structAt>[4]): [number, number, number][] => {
  const t = STRUCTS.find((q) => q.key === key)!, out: [number, number, number][] = [];
  for (let r = 0; r < 14 && out.length < 2; r++) for (let rz = -r; rz <= r && out.length < 2; rz++) for (let rx = -r; rx <= r && out.length < 2; rx++) {
    if (Math.max(Math.abs(rx), Math.abs(rz)) !== r) continue;
    const o = structAt(t, rx, rz, seed, cl, GEN), p = o && (t.sight!.point ? t.sight!.point(o, cl, seed, GEN) : o);
    if (p) out.push([p[0], p[1], p[2]]);
  }
  return out;
};

for (const [key, dim] of [['fold', 0], ['prints', 0], ['crossing', 0], ['lamp_row', 1], ['stump', 2]] as const) {
  test(`site:${key}: read opens when the site is come on in a second region, not in the first`, () => {
    const seed = 11, r = crew({ seed }), cl = dim === 0 ? r.sim.climate : null;
    const [p, q] = point(key, seed, cl);
    assert.ok(p && q, `two origins of ${key} for seed ${seed}`);
    const c = play(r, 'c', p[0] + 0.5, p[1], p[2] + 0.5, dim);
    tickSites(r.sim);
    assert.ok(open(r, 'site:' + key, 'seen'), 'seen at the first');
    const at = [...r.sim.flags].filter((f) => f.startsWith(`cx:site:${key}.at:`));
    assert.equal(at.length, 1, 'its region kept');
    tickSites(r.sim);
    assert.ok(!open(r, 'site:' + key, 'read'), 'the same place again opens nothing');
    c.body.teleport(q[0] + 0.5, q[1], q[2] + 0.5);
    tickSites(r.sim);
    assert.ok(open(r, 'site:' + key, 'read'), 'read at the second');
    assert.deepEqual([...r.sim.flags].filter((f) => f.startsWith(`cx:site:${key}.at:`)), at, 'the first region is never changed');
  });
}

test('the killing floors: read opens on the stone\'s first kill, once the floor is seen', () => {
  const r = crew();
  r.sim.addFlag('boss:3'); tick(r);
  assert.ok(!open(r, 'site:arena3', 'read'), 'not before it is seen');
  r.sim.codex.open('site:arena3', 'seen'); tick(r);
  assert.ok(open(r, 'site:arena3', 'read'));
  r.sim.codex.open('site:arena5', 'seen'); tick(r);
  assert.ok(!open(r, 'site:arena5', 'read'), 'no kill at that stone');
  r.sim.addFlag('boss:5'); tick(r);
  assert.ok(open(r, 'site:arena5', 'read'));
});

test('a ruin, the two vaults and a shaft: read opens when an old chest of one is opened, now or once it is seen', () => {
  for (const k of ['ruin', 'cache1', 'cache2', 'shaft']) {
    const r = crew();
    r.sim.codex.chestOpened(k); tick(r);
    assert.ok(!open(r, 'site:' + k, 'read'), k + ' not seen yet');
    r.sim.codex.open('site:' + k, 'seen'); tick(r);
    assert.ok(open(r, 'site:' + k, 'read'), k + ': the chest opened before it was seen counts once it is');
  }
  const r = crew();
  r.sim.codex.open('site:dungeon', 'seen'); r.sim.codex.chestOpened('dungeon'); tick(r);
  assert.ok(!open(r, 'site:dungeon', 'read'), 'a dungeon\'s read is a bait or a recall stone out of its chest');
});
