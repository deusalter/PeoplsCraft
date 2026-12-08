// docs/rpg/DESIGN.md 11.2 Grown animals: at the dusk of each dark night, each of the eight killed and not killed in the 8
// days before grows a step, to 4; the stone of its kind then takes a charge one stronger, its altar's reach is quieter for
// its host and the lower, the animal is harder and pays more; a kill sets it back to 0 and deals its great remains out.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BIOME } from '../../src/data/biomes';
import { creatureHarm } from '../../src/data/harm';
import { BOSSES } from '../../src/data/mobs';
import { REACH } from '../../src/data/stones';
import { bossSummoned } from '../../src/sim/boss';
import { trySpawn } from '../../src/sim/spawn';
import { altarNear, duskPack, grownXp, growthOf, least, quietMul } from '../../src/sim/stones';
import type { SimPlayer } from '../../src/sim/player';
import { GROUND, stoneRig } from './stoneslib';

const dusk = (r: ReturnType<typeof stoneRig>, day: number, held: number[] = []): void => {
  r.sim.shared.clock = day + 0.5;
  if (held.length) {
    r.sim.shared.night = { day, uns: false, overrun: [], held: held.map((n) => {
      const [x, y, z] = altarNear(r.sim, n, 0, 0)!;
      return { n, x, y, z, k: 0, H: 0, npc: 'smith', roads: [], pending: [], start: day + 0.45, kills: {} };
    }) };
  }
  duskPack(r.sim);
};

test('growth at the dark night\'s dusk: a step for each kind left 8 days, also on a night its stone is held, a world from before counts from its first dark night, to 4', () => {
  const r = stoneRig({ flags: ['boss:1', 'boss:2', 'boss:3'] });
  r.join('a', 0.5);
  r.sim.shared.stones = { 1: { g: 0, held: 0, killed: 0 }, 3: { g: 4, held: 0, killed: 0 } };
  dusk(r, 6);
  assert.equal(growthOf(r.sim, 1), 0, 'not on another night');
  dusk(r, 7);
  assert.equal(growthOf(r.sim, 1), 0, 'killed 7 days before the dark night: not yet');
  assert.deepEqual(r.sim.shared.stones![2], { g: 0, held: 0, killed: 7 }, 'a kind with no record counts from this dark night');
  assert.equal(r.sim.codex.has('ground:grown', 'seen'), false);
  dusk(r, 15, [2]);
  assert.equal(growthOf(r.sim, 1), 1, 'left 15 days: a step');
  assert.equal(growthOf(r.sim, 2), 1, 'left 8 days since its count began: a step, its stone held that night');
  assert.equal(growthOf(r.sim, 3), 4, 'never past 4');
  assert.equal(r.sim.codex.has('ground:grown', 'seen'), true, 'the codex opens on the first step');
  r.sim.shared.stones![1].killed = 20;
  dusk(r, 23, [2]);
  assert.equal(growthOf(r.sim, 1), 1, 'killed 3 days before: no step');
  assert.equal(growthOf(r.sim, 2), 2, 'held again, and a step again');
  assert.equal(growthOf(r.sim, 4), 0, 'a kind not killed never grows');
});

test('the least charge, and the quiet near a grown kind\'s altar', () => {
  const r = stoneRig({ flags: ['boss:1', 'boss:3', 'boss:8'] });
  r.sim.shared.stones = { 1: { g: 2, held: 0, killed: 0 }, 8: { g: 3, held: 0, killed: 0 } };
  assert.equal(least(r.sim, 1), 3, 'the first kind two steps grown takes a warden sigil');
  assert.equal(least(r.sim, 3), 3);
  assert.equal(least(r.sim, 8), 8, 'never more than a cairn heart');
  const realm = r.sim.realms[0];
  r.sim.shared.stones = { 3: { g: 2, held: 0, killed: 0 } };
  const [x, , z] = altarNear(r.sim, 3, 0, 0)!;
  assert.ok(Math.abs(quietMul(realm, x + 0.5, z + 0.5, 3) - 0.6) < 1e-9, 'its own host: 1 - 0.2 x 2');
  assert.ok(Math.abs(quietMul(realm, x + 0.5, z + 0.5, 1) - 0.6) < 1e-9, 'a lower host too');
  assert.equal(quietMul(realm, x + 0.5, z + 0.5, 5), 1, 'not a higher one');
  const px = x + 0.5 + REACH[3] + 30, o = altarNear(r.sim, 3, px, z + 0.5)!;
  assert.ok(Math.hypot(o[0] + 0.5 - px, o[2] - z) > REACH[3], 'no other altar of the kind reaches there');
  assert.equal(quietMul(realm, px, z + 0.5, 3), 1, 'not past the reach');
});

/** Hostile creatures come up in 6,000 attempts, one a tick at night, around a player at (x, z) on ground of `bio`, with
 *  kind 2 grown `g` steps: by kind, each removed as it is counted so no cap fills. */
function spawned(bio: string, g: number, x: number, z: number): Record<string, number> {
  const r = stoneRig({ flags: ['boss:1', 'boss:2'], clock: 0.75 });
  r.ground.biome = BIOME[bio];
  r.sim.shared.stones = { 2: { g, held: 0, killed: 0 } };
  const a = r.join('a', x, z), realm = r.sim.realms[0], n: Record<string, number> = {};
  realm.mobs.hostileCap = 8;
  for (let t = 0; t < 6000; t++) {
    trySpawn(realm, a);
    for (const m of realm.mobs.list) if (m.active) { if (m.def.hostile) n[m.def.key] = (n[m.def.key] ?? 0) + 1; realm.mobs.remove(m); }
  }
  return n;
}

test('within an altar2\'s reach at g 4 the sand host\'s and woodland kinds come up a fifth as often, a higher host as usual; outside it all as usual', () => {
  const r = stoneRig({ flags: ['boss:1', 'boss:2'] }), [x, , z] = altarNear(r.sim, 2, 0, 0)!;
  const ax = x + 0.5, az = z + 0.5, ox = ax - 1200, oz = az + 560;
  r.sim.shared.stones = { 2: { g: 4, held: 0, killed: 0 } };
  // every point an attempt can land on (22 to 52 strides out) is inside the reach at the altar and outside it far off
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    for (const d of [22, 52]) {
      assert.ok(Math.abs(quietMul(r.sim.realms[0], ax + Math.cos(a) * d, az + Math.sin(a) * d, 2) - 0.2) < 1e-9);
      assert.equal(quietMul(r.sim.realms[0], ox + Math.cos(a) * d, oz + Math.sin(a) * d, 2), 1);
    }
  }
  for (const [bio, low] of [['desert', ['cinder_wisp']], ['forest', ['gelcap', 'thornling']]] as const) {
    const was = spawned(bio, 0, ax, az), now = spawned(bio, 4, ax, az);
    for (const k of low) {
      assert.equal(creatureHarm(k).host <= 2, true);
      assert.ok(was[k] > 300, `${bio}: ${k} comes up ungrown (${was[k]})`);
      const f = (now[k] ?? 0) / was[k];
      assert.ok(f > 0.15 && f < 0.25, `${bio}: ${k} a fifth as often (${now[k]} of ${was[k]})`);
    }
    const f = now.gloomshade / was.gloomshade;
    assert.equal(creatureHarm('gloomshade').host, 3);
    assert.ok(f > 0.9 && f < 1.1, `${bio}: a host 3 kind as usual, the quiet's share not given to it (${now.gloomshade} of ${was.gloomshade})`);
    assert.deepEqual(spawned(bio, 4, ox, oz), spawned(bio, 0, ox, oz), `${bio}: outside the reach, the same creatures from the same draws`);
  }
});

/** What player `id` holds of `k`: in the pack and lying as its own drop. */
const owns = (r: ReturnType<typeof stoneRig>, p: SimPlayer, k: string): number =>
  p.inv.count(k) + r.sim.realms[0].drops.list.filter((d) => d.active && d.owner === p.id && d.it.k === k).reduce((s, d) => s + d.it.n, 0);

test('a grown animal is harder from its first step and pays more; a repeat kill by four sets it back and deals the remains out', () => {
  const r = stoneRig({ flags: ['boss:1'] });
  const ps = ['a', 'b', 'c', 'd'].map((id, i) => r.join(id, 0.5 + 2 * i, 0.5));
  for (const p of ps) p.modes.god = true;
  const [a, b, c, d] = ps;
  r.sim.shared.stones = { 1: { g: 2, held: 0, killed: 0 } };
  r.second();
  const realm = r.sim.realms[0], m = realm.mobs.spawn(BOSSES[0].key, 0.5, GROUND, 6.5)!;
  m.boss!.altar = [0, GROUND - 1, 0];
  bossSummoned(realm, m, a, 'verdant_idol');
  assert.equal(m.maxHp, Math.round(m.def.hp * 1.5), 'life x(1 + 0.25 g)');
  assert.ok(Math.abs(m.dmgMul - 1.4 * 1.2) < 1e-9, 'harm x(1 + 0.1 g)');
  realm.mobs.hurt(m, 30, 0, 1, 0, false, b);
  realm.mobs.hurt(m, 60, 0, 1, 0, false, c);
  realm.mobs.hurt(m, 90, 0, 1, 0, false, d);
  realm.mobs.hurt(m, 1e6, 0, 1, 0, false, a);
  r.run(2);
  assert.equal(m.active, false, 'killed');
  assert.equal(growthOf(r.sim, 1), 0, 'the kill sets it back');
  assert.equal(grownXp(m), 1.5, 'and paid at the growth it was killed at');
  const lying = realm.drops.list.filter((q) => q.active && q.it.k === 'heartroot').reduce((s, q) => s + q.it.n, 0);
  assert.equal(lying, 0, 'no heartroot rolled for each striker');
  const got = [a, d, c, b].map((p) => p.inv.count('heartroot')), sum = got.reduce((s, v) => s + v, 0);
  assert.ok(sum >= 6 && sum <= 9, `one roll, 6 to 9 (${got.join(' + ')})`);
  for (let i = 1; i < got.length; i++) assert.ok(got[i - 1] >= got[i], `dealt round them in order of harm (${got.join(', ')})`);
  assert.ok(got[0] - got[3] <= 1, 'in turn, one at a time');
});

test('a second kill of Nihān gives its one cairn heart to the striker who did most harm; a first kill pays each striker', () => {
  const kill = (flags: string[]): { r: ReturnType<typeof stoneRig>; a: SimPlayer; b: SimPlayer } => {
    const r = stoneRig({ flags });
    const a = r.join('a', 0.5, 0.5), b = r.join('b', 2.5, 0.5);
    a.modes.god = true; b.modes.god = true;
    r.second();
    const realm = r.sim.realms[0], m = realm.mobs.spawn(BOSSES[7].key, 0.5, GROUND, 8.5)!;
    m.boss!.altar = [0, GROUND - 1, 0];
    bossSummoned(realm, m, a, 'sovereign_seal');
    realm.mobs.hurt(m, 100, 0, 1, 0, false, b);
    realm.mobs.hurt(m, 1e7, 0, 1, 0, false, a);
    r.run(2);
    assert.equal(m.active, false, 'killed');
    return { r, a, b };
  };
  const s = kill(['boss:1', 'boss:2', 'boss:3', 'boss:4', 'boss:5', 'boss:6', 'boss:7', 'boss:8']);
  assert.equal(owns(s.r, s.a, 'cairn_heart'), 1, 'the striker who did most harm has the one cairn heart');
  assert.equal(owns(s.r, s.b, 'cairn_heart'), 0, 'the other none');
  const f = kill(['boss:1', 'boss:2', 'boss:3', 'boss:4', 'boss:5', 'boss:6', 'boss:7']);
  assert.equal(owns(f.r, f.a, 'cairn_heart'), 1, 'a first kill pays Ada a cairn heart');
  assert.equal(owns(f.r, f.b, 'cairn_heart'), 1, 'and Bea one of her own');
});
