// Plan D.3, the bestiary: what opens each step of every creature and of the eight, with the plan's own numbers, on one
// Sim with two players. A step is a flag of the world, so what one player's kill or find opens is open for the crew.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { cxFlag } from '../../src/data/codex';
import { mob } from '../../src/data/mobs';
import { STEP } from '../../src/sim/clock';
import { CAVE, crew, kill, open, pick, play, put, rig, tick, toasts } from './codexlib';

const TOP = SEA + 10;

test('sight: a creature within 16 strides and in clear sight of an active player; not at 17, not behind stone', () => {
  const r = crew();
  put(r, 'gelcap', 0.5, TOP, 17.9);
  tick(r);
  assert.ok(!open(r, 'gelcap', 'sight'), 'too far');
  const r2 = crew();
  for (let y = TOP; y < TOP + 4; y++) for (let x = -3; x <= 6; x++) r2.store.setBlock(x, y, 6, B.stone);
  put(r2, 'gelcap', 0.5, TOP, 10.5);
  tick(r2);
  assert.ok(!open(r2, 'gelcap', 'sight'), 'behind a wall');
  const r3 = crew();
  put(r3, 'gelcap', 0.5, TOP, 15.5);
  tick(r3);
  assert.ok(open(r3, 'gelcap', 'sight'));
  assert.ok(r3.sim.flags.has('cx:gelcap.sight'), 'the flag of the plan');
  const kinva = (): number => toasts(r3).filter((t) => t === 'New in Known: Kinva').length;
  assert.equal(kinva(), 1, 'everyone is told, once');
  tick(r3);
  assert.equal(kinva(), 1);
});

test('kill: one dies of harm a player did; the sun opens nothing; both players have it', () => {
  const r = crew({ clock: 0.25 });
  const m = put(r, 'gloomshade', 0.5, TOP, 30.5);
  m.hp = 0.01; m.burn = true;
  for (let i = 0; i < 20 && m.active; i++) r.realm.mobs.tick(STEP);
  assert.ok(!m.active);
  assert.ok(!open(r, 'gloomshade', 'kill'), 'undone by the sun is no kill');
  kill(r, put(r, 'gloomshade', 0.5, TOP, 30.5), r.b);
  assert.ok(open(r, 'gloomshade', 'kill'));
  assert.equal(r.sim.shared.kills!.gloomshade, 1);
});

test('habit: 12 for the kinds of packs and attacks, 3 for the two beside the eight, 6 for the other feeders and the five animals', () => {
  for (const [k, n] of [['gloomshade', 12], ['thornling', 12], ['gelcap', 12], ['cave_skitter', 12], ['stonegnawer', 12], ['sporeling', 12], ['moonspawn', 12], ['sproutling', 3], ['dune_mite', 3],
    ['frost_stalker', 6], ['cinder_wisp', 6], ['crag_bat', 6], ['rustbound', 6], ['mycelid_knight', 6], ['glowmaw', 6], ['shardling', 6], ['woolback', 6], ['glimmerfin', 6]] as const) {
    const r = crew();
    for (let i = 1; i < n; i++) kill(r, put(r, k, 0.5, TOP, 40.5), i % 2 ? r.a : r.b);
    assert.ok(!open(r, k, 'habit'), `${k} at ${n - 1}`);
    kill(r, put(r, k, 0.5, TOP, 40.5), r.a);
    assert.ok(open(r, k, 'habit'), `${k} at ${n}`);
  }
});

test('nobody counts the dead people: no count for the three fighters, and no habit opens on their dead', () => {
  const r = crew();
  for (const k of ['ashen_raider', 'ashen_hexer', 'siege_brute']) for (let i = 0; i < 20; i++) kill(r, put(r, k, 0.5, TOP, 40.5), r.a);
  for (const k of ['ashen_raider', 'ashen_hexer', 'siege_brute']) { assert.equal(r.sim.shared.kills?.[k], undefined); assert.ok(open(r, k, 'kill')); assert.ok(!open(r, k, 'habit')); }
});

test('a feeder killed by a small feeder of a totem counts twice; ten such kills open the look\'s habit; its first kill opens its kill', () => {
  const r = crew();
  const t = put(r, 'm_thornling', 0.5, TOP + 2, 0.5);
  t.owner = 'a';
  r.sim.codex.formed(t);
  assert.ok(open(r, 'm_thornling', 'sight'), 'the first time one forms');
  for (let i = 1; i < 10; i++) kill(r, put(r, 'gelcap', 0.5, TOP, 40.5), r.a, r.realm, t);
  assert.ok(open(r, 'm_thornling', 'kill'));
  assert.equal(r.sim.shared.kills!.m_thornling, 9); assert.equal(r.sim.shared.kills!.gelcap, 9);
  assert.ok(!open(r, 'm_thornling', 'habit'));
  kill(r, put(r, 'gelcap', 0.5, TOP, 40.5), r.a, r.realm, t);
  assert.ok(open(r, 'm_thornling', 'habit'));
});

test('the fighters\' habit: the first march that ends on which one of the kind was seen', () => {
  const r = crew({ flags: ['boss:2'] });
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('ashen');
  const m = put(r, 'ashen_hexer', 0.5, TOP, 8.5); m.event = true;
  tick(r);
  assert.ok(open(r, 'ashen_hexer', 'sight'));
  assert.ok(!open(r, 'ashen_hexer', 'habit'));
  r.sim.events.end(false);
  assert.ok(open(r, 'ashen_hexer', 'habit'), 'turned for home');
  assert.ok(!open(r, 'ashen_raider', 'habit'), 'none of that kind was seen');
});

test('the fighters\' habit: a fighter in sight only between two once-a-second looks counts for its march', () => {
  const r = crew({ flags: ['boss:2'] });
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('ashen');
  const m = put(r, 'ashen_hexer', 0.5, TOP, 14.5); m.event = true;
  r.sim.codex.step();
  assert.ok(open(r, 'ashen_hexer', 'sight'), 'seen at a step');
  r.realm.mobs.remove(m);
  tick(r);
  r.sim.events.end(false);
  assert.ok(open(r, 'ashen_hexer', 'habit'), 'the march it was seen on ended');
});

test('once, by flags: the first arrow, the first bait, the kite', () => {
  const r = crew();
  for (const [f, k] of [['craft:arrow', 'gobblet'], ['had:idol', 'gelcap'], ['had:kite', 'umbral_moth']]) {
    assert.ok(!open(r, k, 'once')); r.sim.addFlag(f); tick(r); assert.ok(open(r, k, 'once'), k);
  }
});

test('once, by a drop of the kind picked up; the same item from anywhere else opens nothing', () => {
  for (const [kind, k] of [['rustbound', 'barbed_arrow'], ['rustbound', 'iron_bar'], ['sporeling', 'glowshroom'], ['glowmaw', 'noctrium_ore'], ['shardling', 'prismite_ore'], ['aether_wisp', 'rift_scale'], ['ashen_hexer', 'mana_crystal']]) {
    const r = crew();
    pick(r, r.b, k, null);
    assert.ok(!open(r, kind, 'once'), `${k} off no creature`);
    pick(r, r.b, k, 'gelcap');
    assert.ok(!open(r, kind, 'once'), `${k} off another kind`);
    pick(r, r.b, k, kind);
    assert.ok(open(r, kind, 'once'), `${k} off ${kind}`);
  }
  const r = crew();
  pick(r, r.a, 'bog_pearl', null);
  assert.ok(open(r, 'bog_lurker', 'once'), 'any lees lump');
});

test('a creature\'s drops carry its kind, and fold only into a stack of the same kind', () => {
  const r = crew();
  const m = put(r, 'sporeling', 0.5, TOP, 6.5);
  m.def = { ...mob('sporeling'), drops: [['glowshroom', 1, 1, 1]] };
  kill(r, m, r.a);
  const d = r.realm.drops.list.find((q) => q.active && q.it.k === 'glowshroom')!;
  assert.equal(d.src, 'sporeling');
  r.realm.drops.spawn(d.x, d.y, d.z, { k: 'glowshroom', n: 1 }, 0, 0, 0, 0, d.owner);
  assert.equal(r.realm.drops.list.filter((q) => q.active && q.it.k === 'glowshroom').length, 2, 'a drop from elsewhere lies apart');
});

test('once, by where a creature dies: during a raid, by a dungeon nest, on mycel, under the night sky of the crags', () => {
  {
    const r = crew({ flags: ['boss:1'] });
    r.realm.mobs.hostileCap = 0; r.sim.events.start('raid');
    kill(r, put(r, 'thornling', 0.5, TOP, 30.5), r.a);
    kill(r, put(r, 'ashen_raider', 0.5, TOP, 30.5), r.a);
    assert.ok(open(r, 'thornling', 'once')); assert.ok(open(r, 'ashen_raider', 'once'));
  }
  {
    const r = crew();
    r.store.setBlock(20, TOP - 1, 20, B.brood_nest); r.store.setEnt(20, TOP - 1, 20, 'nest', { mob: 'stonegnawer', t: 9 });
    kill(r, put(r, 'stonegnawer', 20.5, TOP, 33.5), r.a);
    assert.ok(!open(r, 'stonegnawer', 'once'), '13 strides');
    kill(r, put(r, 'stonegnawer', 20.5, TOP, 31.5), r.a);
    assert.ok(open(r, 'stonegnawer', 'once'), '11 strides');
    r.store.setBlock(-20, TOP - 1, 20, B.brood_nest); r.store.setEnt(-20, TOP - 1, 20, 'nest', { mob: 'mycelid_knight', t: 9 });
    kill(r, put(r, 'mycelid_knight', -20.5, TOP, 25.5), r.a);
    assert.ok(open(r, 'mycelid_knight', 'once'));
  }
  {
    const r = crew();
    r.store.setBlock(10, TOP - 1, 10, B.mycel);
    kill(r, put(r, 'cave_skitter', 10.5, TOP, 11.5), r.a);
    assert.ok(!open(r, 'cave_skitter', 'once'));
    kill(r, put(r, 'cave_skitter', 10.5, TOP, 10.5), r.a);
    assert.ok(open(r, 'cave_skitter', 'once'));
  }
  for (const [bio, night, want] of [['crags', true, true], ['peaks', true, true], ['crags', false, false], ['plains', true, false]] as const) {
    const r = crew({ bio, clock: night ? 0.7 : 0.2 });
    kill(r, put(r, 'crag_bat', 4.5, TOP + 3, 4.5), r.a);
    assert.equal(open(r, 'crag_bat', 'once'), want, `${bio} ${night ? 'night' : 'day'}`);
    const u = crew({ bio, clock: 0.7 });
    u.store.setBlock(4, TOP + 6, 4, B.stone);
    kill(u, put(u, 'crag_bat', 4.5, TOP + 3, 4.5), u.a);
    assert.ok(!open(u, 'crag_bat', 'once'), 'under a roof');
  }
});

test('once, by what is seen: grazing at a well, a boar on snow, a hare on the sand before boss:2, a stalker by day, a ray under a rim', () => {
  {
    const r = crew({ bio: 'tundra' });
    r.store.setBlock(3, TOP - 1, 6, B.snow);
    put(r, 'burrowhog', 3.5, TOP, 6.5);
    tick(r);
    assert.ok(open(r, 'burrowhog', 'once'));
    const p = crew({ bio: 'plains' }); p.store.setBlock(3, TOP - 1, 6, B.snow); put(p, 'burrowhog', 3.5, TOP, 6.5); tick(p);
    assert.ok(!open(p, 'burrowhog', 'once'), 'not in tundra or peaks');
  }
  for (const [f, want] of [[[], true], [['boss:2'], false]] as const) {
    const r = crew({ bio: 'desert', flags: [...f] });
    put(r, 'dune_skipper', 3.5, TOP, 6.5); tick(r);
    assert.equal(open(r, 'dune_skipper', 'once'), want);
  }
  for (const [clock, want] of [[0.2, true], [0.7, false]] as const) {
    const r = crew({ clock, bio: 'tundra' });
    put(r, 'frost_stalker', 0.5, TOP, 20.5); tick(r);
    assert.equal(open(r, 'frost_stalker', 'once'), want, 'within 24 by day');
    assert.ok(!open(r, 'frost_stalker', 'sight'), 'but more than 16 off');
  }
  for (const [dy, want] of [[-6, true], [-4, false]] as const) {
    const r = rig({ top: 60 }), p = play(r, 'a', 0.5, 80, 0.5, 2);
    play(r, 'b', 0.5, 80, 3.5, 2);
    put(r, 'rift_ray', 0.5, 80 + dy, 8.5, r.sim.realms[2]); tick(r);
    assert.equal(open(r, 'rift_ray', 'once'), want, `${dy} pieces`);
    assert.ok(p);
  }
});

test('once, a fish: a player in water with a feeder after it within 10 strides', () => {
  const r = crew();
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = TOP; y < TOP + 2; y++) r.store.setBlock(x, y, z, B.water);
  r.a.body.inWater = true;
  const m = put(r, 'gloomshade', 0.5, TOP, 9.5);
  tick(r);
  assert.ok(!open(r, 'glimmerfin', 'once'), 'it is after nobody');
  m.tp = r.a; tick(r);
  assert.ok(open(r, 'glimmerfin', 'once'));
});

test('once, the sun: a shade of a nest within 32 strides of a player, a moonspawn within 32, any howler', () => {
  for (const [k, nest, z, want] of [['gloomshade', true, 30.5, true], ['gloomshade', false, 30.5, false], ['gloomshade', true, 40.5, false], ['moonspawn', false, 30.5, true], ['moonspawn', false, 40.5, false]] as const) {
    const r = crew({ clock: 0.25 });
    const m = put(r, k, 0.5, TOP, z);
    if (nest) m.nest = [0, TOP - 1, 50];
    r.sim.codex.undone(r.realm, m);
    assert.equal(open(r, k, 'once'), want, `${k} ${nest} ${z}`);
  }
  const r = crew();
  r.sim.codex.undone(r.realm, put(r, 'lunar_howler', 0.5, TOP + 10, 200.5));
  assert.ok(open(r, 'lunar_howler', 'once'));
});

test('once, a wisp within 8 strides of molten rock with a player within 20', () => {
  const r = crew();
  r.store.setBlock(0, TOP, 18, B.lava);
  put(r, 'cinder_wisp', 0.5, TOP + 2, 12.5); tick(r);
  assert.ok(open(r, 'cinder_wisp', 'once'));
  const f = crew(); f.store.setBlock(0, TOP, 40, B.lava); put(f, 'cinder_wisp', 0.5, TOP + 2, 30.5); tick(f);
  assert.ok(!open(f, 'cinder_wisp', 'once'), 'the player is 30 off');
});

test('once, beside the eight: the woodland strongest withdraws while a Paroha is up; the burrower while a Kīta is', () => {
  const r = crew();
  const b = put(r, 'b_colossus', 0.5, TOP, 20.5);
  b.boss!.altar = [0, TOP - 1, 14];
  put(r, 'sproutling', 4.5, TOP, 20.5);
  r.sim.codex.bossGone(r.realm, b);
  assert.ok(open(r, 'sproutling', 'once'));
  assert.ok(!open(r, 'dune_mite', 'once'));
});

test('once, a march: Bedaga comes up after half its fighters have', () => {
  const r = crew({ flags: ['boss:2'] });
  r.sim.codex.marchUp('siege_brute', 10, 20);
  assert.ok(!open(r, 'siege_brute', 'once'));
  r.sim.codex.marchUp('siege_brute', 11, 20);
  assert.ok(open(r, 'siege_brute', 'once'));
});

test('once, a totem: the bearer goes down while one of that look is out', () => {
  const r = crew();
  const t = put(r, 'm_wisp', 0.5, TOP + 2, 0.5); t.owner = 'a';
  r.a.stats.hp = 1;
  r.sim.codex.fell(r.sim, r.b);
  assert.ok(!open(r, 'm_wisp', 'once'), 'another player fell');
  r.sim.codex.fell(r.sim, r.a);
  assert.ok(open(r, 'm_wisp', 'once'));
});

test('the eight: sight when it comes up, kill and said by flags, habit at the third kill, loss by the rule of each', () => {
  const r = crew({ flags: ['boss:1'] });
  const m = put(r, 'b_colossus', 0.5, TOP, 20.5);
  r.sim.codex.bossUp(m);
  assert.ok(open(r, 'b_colossus', 'sight'));
  tick(r);
  assert.ok(open(r, 'b_colossus', 'kill')); assert.ok(!open(r, 'b_colossus', 'said'));
  r.sim.addFlag('npc:wayfinder'); tick(r);
  assert.ok(open(r, 'b_colossus', 'said'));
  r.sim.shared.kills = { b_colossus: 2 }; tick(r);
  assert.ok(!open(r, 'b_colossus', 'habit'));
  r.sim.shared.kills.b_colossus = 3; tick(r);
  assert.ok(open(r, 'b_colossus', 'habit'));
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('raid');
  assert.ok(open(r, 'b_colossus', 'loss'), 'the first raid after boss:1');
  const s = crew({ flags: ['boss:2'] }); s.realm.mobs.hostileCap = 0; s.sim.events.start('ashen');
  assert.ok(open(s, 'b_maw', 'loss'), 'the first march');
  assert.ok(open(s, 'people:sand', 'seen'));
});

test('the eight: the loss of boss:3 opens at the dawn that ends the first moon', () => {
  const r = crew({ flags: ['boss:3'], clock: 7.9 });
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('moon'); tick(r);
  assert.ok(!open(r, 'b_warden', 'loss'));
  r.sim.shared.clock = 8.01; r.sim.events.end(false); tick(r);
  assert.ok(open(r, 'b_warden', 'loss'));
  assert.ok(open(r, 'ground:moon', 'read') || !open(r, 'ground:moon', 'seen'));
});

/** The same world started again from its save, with nobody online: its first step ends a running attack. */
function restarted(r: ReturnType<typeof crew>): ReturnType<typeof rig> {
  const st = r.sim.exportShared(), q = rig({ flags: st.flags, clock: st.clock });
  Object.assign(q.sim.shared, structuredClone(st));
  q.sim.step();
  return q;
}

test('a restart while the moon runs, or after it ended and before dawn, keeps the loss of boss:3 for that dawn', () => {
  for (const endedFirst of [false, true]) {
    const r = crew({ flags: ['boss:3'], clock: 7.6 });
    r.realm.mobs.hostileCap = 0;
    r.sim.events.start('moon');
    if (endedFirst) r.sim.events.end(false);
    const q = restarted(r);
    assert.equal(q.sim.shared.events.a, null, 'nobody online: the first step ends the moon');
    tick(q);
    assert.ok(!open(q, 'b_warden', 'loss'), 'not before dawn');
    q.sim.shared.clock = 8.01; tick(q);
    assert.ok(open(q, 'b_warden', 'loss'), endedFirst ? 'the moon ended before the restart' : 'the restart ended the moon');
  }
});

test('a restart during a march ends it with the kinds seen on it', () => {
  const r = crew({ flags: ['boss:2'] });
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('ashen');
  const m = put(r, 'ashen_raider', 0.5, TOP, 8.5); m.event = true;
  tick(r);
  assert.ok(open(r, 'ashen_raider', 'sight'));
  const q = restarted(r);
  assert.equal(q.sim.shared.events.a, null, 'nobody online: the first step ends the march');
  assert.ok(open(q, 'ashen_raider', 'habit'), 'turned for home');
  assert.ok(!open(q, 'ashen_hexer', 'habit'));
});

test('the eight: the loss of boss:4 to boss:8 at the first step the clock reaches the day of the kill plus 8, read from its flag', () => {
  const r = crew({ clock: 3.7 });
  const m = put(r, 'b_sporemother', 0.5, TOP, 20.5);
  m.boss!.altar = [0, TOP - 1, 20];
  kill(r, m, r.a);
  assert.ok(r.sim.flags.has('boss:4'));
  assert.ok(r.sim.flags.has('bossday:4:3'), [...r.sim.flags].join(' '));
  r.sim.shared.clock = 10.99; tick(r);
  assert.ok(!open(r, 'b_sporemother', 'loss'));
  // a restart between: the day is read back from the flag
  const s = crew({ clock: 11.0, flags: [...r.sim.flags] }); tick(s);
  assert.ok(open(s, 'b_sporemother', 'loss'));
  // a second kill keeps the first day
  const again = put(r, 'b_sporemother', 0.5, TOP, 20.5); again.boss!.altar = [0, TOP - 1, 20];
  r.sim.shared.clock = 9.5; kill(r, again, r.a);
  assert.ok(!r.sim.flags.has('bossday:4:9'));
  assert.equal(r.sim.shared.kills!.b_sporemother, 2);
});

test('the eight: a world saved before the day of a kill was kept still opens the loss of boss:4 to boss:8, eight dawns after this build first looks', () => {
  const r = crew({ clock: 20.4, flags: ['boss:4', 'boss:5', 'boss:6', 'boss:7', 'boss:8'] });
  tick(r);
  for (const n of [4, 5, 6, 7, 8]) assert.ok(r.sim.flags.has(`bossday:${n}:20`), [...r.sim.flags].join(' '));
  r.sim.shared.clock = 27.99; tick(r);
  assert.ok(!open(r, 'b_regent', 'loss'));
  const s = crew({ clock: 28.0, flags: [...r.sim.flags] }); tick(s);
  for (const k of ['b_sporemother', 'b_regent', 'b_luminarch', 'b_hart', 'b_sovereign']) assert.ok(open(s, k, 'loss'), k);
  // a later kill of one of them changes no day
  const m = put(s, 'b_regent', 0.5, TOP, 20.5); m.boss!.altar = [0, TOP - 1, 20];
  kill(s, m, s.a);
  assert.deepEqual([...s.sim.flags].filter((f) => f.startsWith('bossday:5:')), ['bossday:5:20']);
});

test('eight.once: Kankāl killed while a Tama it brought up is still active; Maruhar and its Kīta', () => {
  const r = crew();
  const m = put(r, 'b_warden', 0.5, TOP, 20.5); m.boss!.altar = [0, TOP - 1, 20];
  const s = put(r, 'gloomshade', 4.5, TOP, 20.5);
  kill(r, m, r.a);
  assert.ok(!open(r, 'b_warden', 'once'), 'that shade came up of itself');
  const q = crew(), w = put(q, 'b_warden', 0.5, TOP, 20.5); w.boss!.altar = [0, TOP - 1, 20];
  put(q, 'gloomshade', 4.5, TOP, 20.5).of = w.id;
  kill(q, w, q.a);
  assert.ok(open(q, 'b_warden', 'once'));
  assert.ok(s);
  const z = crew(), maw = put(z, 'b_maw', 0.5, TOP, 20.5);
  assert.ok(!z.sim.codex.broughtUp(z.realm, maw, 'dune_mite'));
  put(z, 'dune_mite', 2.5, TOP, 20.5).of = maw.id;
  assert.ok(z.sim.codex.broughtUp(z.realm, maw, 'dune_mite'));
});

test('eight.once: Nihān\'s base stood on after boss:8; any one rule opens nothing twice', () => {
  const r = crew();
  r.store.setBlock(0, TOP - 1, 0, B.cairn_base);
  tick(r);
  assert.ok(!open(r, 'b_sovereign', 'once'), 'before the kill');
  r.sim.addFlag('boss:8'); tick(r);
  assert.ok(open(r, 'b_sovereign', 'once'));
  const n = toasts(r).length; tick(r);
  assert.equal(toasts(r).length, n);
});

test('the flags are the plan\'s: cx:<creature>.<step>, and a step is never shown for a subject that lacks it', () => {
  const r = crew();
  assert.equal(cxFlag('gelcap', 'kill'), 'cx:gelcap.kill');
  assert.ok(!r.sim.codex.open('gelcap', 'loss'), 'a creature has no loss');
  assert.ok(!r.sim.codex.open('nobody', 'kill'));
  assert.ok(r.sim.codex.open('b_hart', 'once'));
  assert.ok(r.sim.flags.has('cx:b_hart.once'));
});

test('added habits: a Kantak stands by day until a body is 14 off; a Sakal until it has a target; a Kavak struck brings the others', () => {
  {
    const r = crew({ clock: 0.25 }), m = put(r, 'thornling', 0.5, TOP, 15.5);
    for (let i = 0; i < 120; i++) r.realm.mobs.tick(STEP);
    assert.ok(Math.hypot(m.x - 0.5, m.z - 15.5) < 0.05, 'rooted by day');
    const n = crew({ clock: 0.7 }), q = put(n, 'thornling', 0.5, TOP, 15.5);
    for (let i = 0; i < 900; i++) n.realm.mobs.tick(STEP);
    assert.ok(Math.hypot(q.x - 0.5, q.z - 15.5) > 0.2, 'it moves at night');
  }
  {
    const r = rig({ top: 60 }), realm = r.sim.realms[2];
    play(r, 'a', 0.5, 60, 0.5, 2);
    const m = put(r, 'shardling', 0.5, 60, 40.5, realm);
    for (let i = 0; i < 240; i++) realm.mobs.tick(STEP);
    assert.ok(Math.hypot(m.x - 0.5, m.z - 40.5) < 0.05, 'no target, no step');
  }
  {
    const r = crew(), s = [put(r, 'sporeling', 0.5, TOP, 30.5), put(r, 'sporeling', 8.5, TOP, 30.5), put(r, 'sporeling', 0.5, TOP, 50.5)];
    r.realm.mobs.hurt(s[0], 1, 0, 0, 0, false, r.b);
    assert.equal(s[1].tp, r.b); assert.notEqual(s[2].tp, r.b);
  }
});

test('added habits: a Nihirakka of a nest keeps within 10 strides of it; a Kinva takes the tall grass off its patch when it first moves', () => {
  const r = rig({ top: CAVE });
  play(r, 'a', 0.5, CAVE, 0.5);
  const m = put(r, 'rustbound', 0.5, CAVE, 9.5);
  m.nest = [0, CAVE - 1, 0];
  for (let i = 0; i < 600; i++) { r.realm.mobs.tick(STEP); r.sim.players.get('a')!.body.teleport(0.5, CAVE, 0.5); }
  assert.ok(Math.hypot(m.x - 0.5, m.z - 0.5) <= 10.01, `${Math.hypot(m.x - 0.5, m.z - 0.5)}`);
  const g = crew({ clock: 0.7 });
  g.store.setBlock(0, TOP, 12, B.tall_grass);
  const k = put(g, 'gelcap', 0.5, TOP, 12.5);
  for (let i = 0; i < 300 && !k.moved; i++) g.realm.mobs.tick(STEP);
  assert.ok(k.moved);
  assert.equal(g.store.getBlock(0, TOP, 12), 0);
});
