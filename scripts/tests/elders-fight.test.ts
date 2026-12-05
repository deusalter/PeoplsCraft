// Fighting an older animal (docs/rpg/DESIGN.md 8.2, 8.10): more players, the pay, the base lives, the target rule.
import assert from 'node:assert/strict';
import test from 'node:test';
import { creatureHarm, harmMult, type HarmKind } from '../../src/data/harm';
import { INV_SIZE } from '../../src/sim/inventory';
import { item } from '../../src/data/items';
import { mob } from '../../src/data/mobs';
import { sweep } from '../../src/sim/states';
import type { Mob } from '../../src/sim/mobs';
import type { SimPlayer } from '../../src/sim/player';
import { B } from '../../src/data/blocks';
import { trySummon } from '../../src/sim/actions';
import { crew } from './codexlib';
import { ranks } from './skillslib';

type Crew = ReturnType<typeof crew>;
function elder(r: Crew, key: string, x = 0): Mob { return r.sim.elders.spawnAt(r.realm, mob(key), x, r.store.top, 0, `${key}@0:7,7`)!; }
const strike = (r: Crew, m: Mob, p: SimPlayer, n: number): void => { r.realm.mobs.hurt(m, n, 0, 0, 0, false, p); };
const live = (r: Crew): number => r.realm.drops.list.filter((d) => d.active).length;

test('two players strike the Silahādak: n is 2 and life 1.6 times; both are paid in full, a Dressed Plate each, nothing at the body', () => {
  const r = crew(), m = elder(r, 'elder_gnawer');
  for (const p of [r.a, r.b]) { p.stats.level = 60; p.stats.xp = 0; }
  const most = m.maxHp;
  strike(r, m, r.a, 30); strike(r, m, r.b, 30);
  r.sim.elders.tick();
  assert.equal(m.es!.n, 2);
  assert.equal(m.maxHp, Math.round(most * 1.6));
  const coins = [r.a.inv.coins, r.b.inv.coins];
  r.realm.mobs.hurt(m, 1e7, 0, 0, 0, false, r.a);
  assert.ok(!m.active);
  for (const p of [r.a, r.b]) assert.equal(p.inv.count('elder_gnawer_remains'), 1, p.id + ' has a Dressed Plate');
  assert.equal(r.a.stats.xp, r.b.stats.xp, 'the same experience');
  assert.ok(r.a.stats.xp >= mob('elder_gnawer').xp, 'the full experience');
  assert.ok(r.a.inv.coins > coins[0] && r.b.inv.coins > coins[1], 'coins for each');
  assert.equal(live(r), 0, 'nothing spawned at the body');
});
test('a Rim Vihanga killed over the void puts its Broad Scale in the pack, and a full pack sends it to the mail', () => {
  const r = crew(), m = elder(r, 'elder_ray');
  m.y = -15;
  r.realm.mobs.hurt(m, 1e7, 0, 0, 0, false, r.a);
  assert.equal(r.a.inv.count('elder_ray_remains'), 1);
  const s = crew(), n = elder(s, 'elder_ray');
  for (let i = 0; i < INV_SIZE; i++) s.a.inv.slots[i] = { k: 'cobble', n: 64 };
  s.a.inv.touch();
  s.realm.mobs.hurt(n, 1e7, 0, 0, 0, false, s.a);
  assert.ok(s.a.mail.some((it) => it.k === 'elder_ray_remains'), 'in the mail');
  assert.equal(live(s), 0);
});
test('a burning Mahakantak killed by two players pays each striker its remains and no coins', () => {
  const r = crew({ flags: ['boss:1'] }), m = elder(r, 'elder_thorn');
  strike(r, m, r.a, 20); strike(r, m, r.b, 20);
  const coins = [r.a.inv.coins, r.b.inv.coins];
  r.realm.mobs.burnTick(m, 1e7, r.a);
  assert.ok(!m.active);
  assert.equal(r.a.inv.count('elder_thorn_remains'), 1); assert.equal(r.b.inv.count('elder_thorn_remains'), 1);
  assert.deepEqual([r.a.inv.coins, r.b.inv.coins], coins);
});
test('each base life is 8.2\'s rule computed from the item and creature tables', () => {
  const round50 = (v: number): number => Math.round(v / 50) * 50;
  const life = (key: string, d: number, weapon: string, arrow: string | null): number => {
    const w = item(weapon), def = mob(key), c = creatureHarm(key), tool = w.tool?.kind ?? null;
    const kind: HarmKind = tool === 'pick' ? 'weight' : 'edge';
    const raw = w.weapon!.dmg + (arrow ? item(arrow).ammoDmg! : 0);
    const blow = raw * 1.2 * harmMult(kind, c.matter, tool) - def.def * 0.5;
    return round50((75 * blow * w.weapon!.rate) / (1 + 0.15 * d));
  };
  const rows: [string, number, string, string | null, number][] = [
    ['elder_shade', 0, 'iron_sword', null, 1700], ['elder_gnawer', 0, 'iron_pickaxe', null, 850], ['elder_lurker', 2, 'cinder_sword', null, 3300],
    ['elder_stalker', 2, 'cinder_sword', null, 3400], ['elder_knight', 3, 'umbrite_sword', null, 3450], ['elder_thorn', 3, 'umbrite_sword', null, 4150],
    ['elder_bat', 5, 'aether_bow', 'void_arrow', 4550], ['elder_ray', 5, 'aether_bow', 'void_arrow', 3300], ['elder_shard', 6, 'prism_pickaxe', null, 4350],
  ];
  for (const [key, d, w, a, want] of rows) {
    assert.equal(mob(key).hp, want, key + ' row');
    assert.equal(life(key, d, w, a), want, key + ' from the tables');
  }
});
test('it is not one of the eight: no boss in the realm, no event stopped', () => {
  const r = crew(), m = elder(r, 'elder_knight', 5);
  r.sim.shared.events.a = 'raid';
  for (let i = 0; i < 60; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
  r.sim.elders.tick();
  assert.ok(m.active);
  assert.equal(r.realm.mobs.bosses().length, 0);
  assert.equal(r.sim.shared.events.a, 'raid');
  // an offering laid at an altar of the same realm with the older animal up still calls the first of the eight
  const top = r.store.top;
  r.store.setBlock(20, top, 0, B.altar1);
  r.a.inv.slots[0] = { k: 'verdant_idol', n: 1 }; r.a.inv.sel = 0; r.a.inv.touch();
  trySummon(r.sim, r.a, 1, 20, top, 0);
  assert.ok(m.active, 'the older animal is still up');
  assert.equal(r.realm.mobs.bosses().length, 1, 'the summon is not blocked');
  assert.equal(r.realm.mobs.boss()?.def.key, 'b_colossus');
  assert.equal(r.a.inv.count('verdant_idol'), 0, 'the offering was taken');
});
test('Mahatam chooses the player with more coins', () => {
  const r = crew({ clock: 0.6 }), m = elder(r, 'elder_shade');
  r.a.inv.coins = 10; r.b.inv.coins = 50;
  assert.equal(r.sim.elders.choose(r.realm, m)?.id, 'b');
  r.a.inv.coins = 90;
  assert.equal(r.sim.elders.choose(r.realm, m)?.id, 'a');
});
test('the Silahādak turns on b after b does more harm over 4 s, and back to a carrying with Carry the draw 0.8 of the time', () => {
  const r = crew(), top = r.store.top, m = elder(r, 'elder_gnawer');
  r.a.body.teleport(-3.5, top, 0.5); r.b.body.teleport(4.5, top, 0.5);
  strike(r, m, r.a, 40); r.sim.elders.tick();
  assert.equal(r.sim.elders.choose(r.realm, m)?.id, 'a');
  strike(r, m, r.b, 120); r.sim.elders.tick();
  assert.equal(r.sim.elders.choose(r.realm, m)?.id, 'b');
  r.a.inv.slots[0] = { k: 'thorn', n: 1 }; r.a.inv.touch(); ranks(r.a, { m3a: 1 }); sweep(r.sim);
  r.a.body.teleport(-9.5, top, 0.5);
  let n = 0;
  for (let i = 0; i < 1000; i++) if (r.sim.elders.choose(r.realm, m) === r.a) n++;
  assert.ok(Math.abs(n / 1000 - 0.8) <= 0.03, `a chosen ${n} of 1000`);
});
