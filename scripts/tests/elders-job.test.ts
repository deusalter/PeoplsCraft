// The elder job (docs/rpg/DESIGN.md 8.2, 8.10): where and when an older animal stands, the sun, removal and return.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { mob } from '../../src/data/mobs';
import { elderSites, ruinNest } from '../../src/world/gen/elders';
import { structAt, structRow } from '../../src/world/gen/structures';
import { crew, rig, play, type Rig } from './codexlib';

const NIGHT = 0.6, NOON = 0.25;
/** A ruin of seed `seed` whose build made (or did not make) its nest, nearest the spawn. */
function ruin(r: Rig, nest: boolean): [number, number, number, number, number] {
  const t = structRow('ruin')!;
  for (let d = 0; d < 12; d++) for (let rz = -d; rz <= d; rz++) for (let rx = -d; rx <= d; rx++) {
    if (Math.max(Math.abs(rx), Math.abs(rz)) !== d) continue;
    const o = structAt(t, rx, rz, r.sim.seed, r.sim.climate, r.sim.gen);
    if (o && ruinNest(rx, rz, r.sim.seed) === nest) return [o[0], o[1], o[2], rx, rz];
  }
  throw new Error('no ruin');
}
const bodies = (r: Rig, key: string): number => r.realm.mobs.count((m) => m.def.key === key && !!m.elder);

test('Mahatam stands at the pit of a ruin with a nest within 1 s at night, and none by day', () => {
  const r = rig({ clock: NIGHT }), [x, y, z] = ruin(r, true);
  play(r, 'a', x + 30.5, y + 1, z + 2.5);
  r.sim.elders.tick();
  const m = r.realm.mobs.list.find((q) => q.active && q.def.key === 'elder_shade');
  assert.ok(m, 'a Mahatam came up');
  assert.equal(Math.floor(m!.x), x + 2); assert.equal(Math.floor(m!.z), z + 2);
  const d = rig({ clock: NOON }), o = ruin(d, true);
  play(d, 'a', o[0] + 30.5, o[1] + 1, o[2] + 2.5);
  d.sim.elders.tick();
  assert.equal(bodies(d, 'elder_shade'), 0);
});
test('a ruin without a nest has no Mahatam', () => {
  const r = rig({ clock: NIGHT }), [x, , z, rx, rz] = ruin(r, false);
  const sites = elderSites('elder_shade', 0, x, z, 20, r.sim.seed, r.sim.climate, r.sim.gen);
  assert.ok(!sites.some((s) => s[3] === `elder_shade@0:${rx},${rz}`));
});
test('the sun at noon takes 25% of a Mahatam\'s life a second', () => {
  const r = crew({ clock: NOON }), top = r.store.top;
  r.a.body.teleport(40.5, top, 0.5);
  const m = r.sim.elders.spawnAt(r.realm, mob('elder_shade'), 0, top, 0, 'elder_shade@0:9,9')!;
  // the light is looked at every 15 ticks: measured over a second once the first look is made
  for (let i = 0; i < 15; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
  const hp = m.hp;
  for (let i = 0; i < 60; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
  assert.ok(Math.abs((hp - m.hp) / m.maxHp - 0.25) < 0.01, `lost ${hp - m.hp} of ${m.maxHp}`);
});
test('a vault gets a Vault Asikavak only with its chunk ready', () => {
  const r = rig({ clock: NOON }), t = structRow('cache1')!;
  let o: number[] | null = null;
  for (let rx = 0; rx < 30 && !o; rx++) o = structAt(t, rx, 0, r.sim.seed, null, r.sim.gen);
  assert.ok(o, 'a vault');
  const p = play(r, 'a', o![0] + 20.5, o![1], o![2] + 0.5, 1), hollow = r.sim.realms[1];
  const store = (hollow as unknown as { store: { ready(): boolean } }).store;
  const ready = store.ready; store.ready = () => false;
  r.sim.elders.tick();
  assert.equal(hollow.mobs.count((m) => m.def.key === 'elder_knight'), 0);
  store.ready = ready;
  r.sim.elders.tick();
  assert.equal(hollow.mobs.count((m) => m.def.key === 'elder_knight'), 1);
  void p;
});
test('the job removes a body 30 s after the last player goes beyond 128', () => {
  const r = crew({ clock: NOON }), top = r.store.top;
  const m = r.sim.elders.spawnAt(r.realm, mob('elder_gnawer'), 0, top, 0, 'elder_gnawer@0:50,50')!;
  r.a.body.teleport(200.5, top, 0.5); r.b.body.teleport(210.5, top, 0.5);
  for (let s = 0; s < 29; s++) { r.sim.shared.tick += 60; r.sim.elders.tick(); }
  assert.ok(m.active, 'still there at 29 s');
  r.sim.shared.tick += 60; r.sim.elders.tick();
  r.sim.shared.tick += 60; r.sim.elders.tick();
  assert.ok(!m.active, 'gone after 30 s');
});
test('a killed Mahatam\'s site never has another; a killed Mahakantak\'s stand has one again after 8 days and not before', () => {
  const r = crew({ clock: NIGHT, flags: ['boss:1'] }), top = r.store.top, j = r.sim.elders;
  const a = j.spawnAt(r.realm, mob('elder_shade'), 0, top, 0, 'elder_shade@0:1,1')!;
  r.realm.mobs.hurt(a, 1e7, 0, 0, 0, false, r.a);
  assert.ok(!a.active);
  assert.ok(j.isGone('elder_shade@0:1,1', 1));
  const t = j.spawnAt(r.realm, mob('elder_thorn'), 10, top, 0, 'elder_thorn@0:2,2')!;
  r.realm.mobs.hurt(t, 1e7, 0, 0, 0, false, r.a);
  r.sim.shared.clock += 7; j.tick();
  assert.ok(j.isGone('elder_thorn@0:2,2', 2), 'the stand is empty after 7 days');
  r.sim.shared.clock += 1; j.tick();
  assert.ok(!j.isGone('elder_thorn@0:2,2', 2), 'back after 8');
  assert.equal(r.sim.shared.elders!['elder_thorn@0:2,2'], undefined);
  r.sim.shared.clock += 400; j.tick();
  assert.ok(j.isGone('elder_shade@0:1,1', 1), 'the first sort is gone for good');
});
test('boss:1 gates Mahakantak', () => {
  const r = rig({ clock: NIGHT, seed: 7 });
  let site: [number, number, number, string] | undefined;
  for (let i = 0; i < 40 && !site; i++) site = elderSites('elder_thorn', 0, i * 400, 0, 400, r.sim.seed, r.sim.climate, GEN)[0];
  assert.ok(site, 'an oldest stand');
  play(r, 'a', site![0] + 20.5, site![1], site![2] + 0.5);
  r.sim.elders.tick();
  assert.equal(bodies(r, 'elder_thorn'), 0);
  r.sim.addFlag('boss:1');
  r.sim.elders.tick();
  assert.equal(bodies(r, 'elder_thorn'), 1);
});
test('a Mahakaddam lies sunk and rises and slams when a player comes within 4', () => {
  const r = crew({ clock: NOON }), top = r.store.top;
  r.a.body.teleport(10.5, top, 0.5); r.b.body.teleport(60.5, top, 0.5);
  const m = r.sim.elders.spawnAt(r.realm, mob('elder_lurker'), 0, top, 0, 'elder_lurker@0:3,3')!;
  for (let i = 0; i < 120; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
  assert.equal(m.es!.atk, null, 'lies sunk with a player 10 off');
  assert.ok(Math.abs(m.x - 0.5) < 0.01);
  const hp = r.a.stats.hp;
  r.a.body.teleport(3.0, top, 0.5);
  r.sim.shared.tick++; r.realm.mobs.tick(1 / 60);
  const atk = m.es!.atk as { t: string } | null;
  assert.equal(atk?.t, 'rise');
  for (let i = 0; i < 60; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
  assert.ok(r.a.stats.hp < hp, 'the rise struck');
});
test('a sunk Mahakaddam, an unwoken Spire Sakal and Mahajat struck from beyond their reach rise or wake and go for the striker', () => {
  for (const [key, flags, dy] of [['elder_lurker', [], 0], ['elder_shard', ['boss:6'], 0], ['elder_bat', ['boss:5'], -6]] as const) {
    const r = crew({ clock: NOON, flags: [...flags] }), top = r.store.top;
    r.a.body.teleport(20.5, top, 0.5); r.b.body.teleport(60.5, top, 0.5);
    const m = r.sim.elders.spawnAt(r.realm, mob(key), 0, top - dy, 0, `${key}@0:3,3`)!;
    const b = r.sim.elders.body(m)!;
    for (let i = 0; i < 30; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
    assert.ok(b.sunk || !b.woke, key + ' lies still with a player 20 off');
    r.realm.mobs.hurt(m, 5, -1, 0, 0, false, r.a, null, 'loose');
    for (let i = 0; i < 2; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
    assert.ok(!b.sunk && b.woke, key + ' answers the blow');
    assert.equal(m.tp, r.a, key + ' goes for the striker');
  }
});
test('Mahajat roosts with 4 Jatu, which hang with it until it drops and then go for the player', () => {
  const r = crew({ clock: NOON, flags: ['boss:5'] }), top = r.store.top;
  r.a.body.teleport(30.5, top + 6, 0.5); r.b.body.teleport(60.5, top + 6, 0.5);
  const m = r.sim.elders.spawnAt(r.realm, mob('elder_bat'), 0, top + 6, 0, 'elder_bat@0:3,3q')!;
  const pack = r.realm.mobs.list.filter((q) => q.active && q.of === m.id && q.def.key === 'crag_bat');
  assert.equal(pack.length, 4, 'four roost with it');
  const at = pack.map((q) => [q.x, q.y, q.z]);
  for (let i = 0; i < 120; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
  pack.forEach((q, i) => assert.ok(Math.hypot(q.x - at[i][0], q.y - at[i][1], q.z - at[i][2]) < 0.01, 'a Jatu hangs at the roost'));
  r.a.body.teleport(8.5, top, 0.5);
  for (let i = 0; i < 2; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
  assert.ok(r.sim.elders.body(m)!.woke, 'it drops for a player below');
  assert.ok(pack.every((q) => q.tp === r.a), 'the pack goes for the same player');
});
test('a Mahakaddam struck within the last 6 s does not sink again', () => {
  const r = crew({ clock: NOON }), top = r.store.top;
  r.a.body.teleport(10.5, top, 0.5); r.b.body.teleport(60.5, top, 0.5);
  const m = r.sim.elders.spawnAt(r.realm, mob('elder_lurker'), 0, top, 0, 'elder_lurker@0:3,3')!;
  const b = r.sim.elders.body(m)!;
  for (let s = 0; s < 12; s++) {
    r.realm.mobs.hurt(m, 5, -1, 0, 0, false, r.a, null, 'loose');
    for (let i = 0; i < 60; i++) { r.a.body.teleport(10.5 + m.x, top, 0.5 + m.z); r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
    assert.ok(!b.sunk, `up at ${s + 1} s`);
  }
});

test('the site lists of the squares round a player are asked for one a step, so the job asks none on its own tick', () => {
  const r = rig({ clock: NIGHT }), el = r.sim.elders, sites = (el as unknown as { sites: Map<string, unknown> }).sites;
  while (r.sim.tick % 60 === 20) r.sim.shared.tick++;
  const p = play(r, 'a', 16.5, r.store.top, 16.5);
  const kept = (cx: number, cz: number): boolean => [-1, 0, 1].every((dz) => [-1, 0, 1].every((dx) => sites.has(`elder_shade|0|${cx + dx}|${cz + dz}`)));
  el.prefetch();
  assert.equal(sites.size, 1, 'one list a step');
  for (let i = 0; i < 81; i++) el.prefetch();
  assert.ok(kept(0, 0), 'the nine squares round the player are kept');
  p.body.teleport(48.5, r.store.top, 16.5);
  for (let i = 0; i < 81; i++) el.prefetch();
  assert.ok(kept(1, 0), 'and the nine round the square it walked into');
  const n = sites.size;
  el.tick();
  assert.equal(sites.size, n, 'the job asks the generator for nothing');
});
test('a Mahatam caught under the open sky at first light stays for the sun, which takes it without a kill', () => {
  const r = crew({ clock: 0.97 }), top = r.store.top;
  r.a.body.teleport(6.5, top, 0.5);
  const m = r.sim.elders.spawnAt(r.realm, mob('elder_shade'), 0, top, 0, 'elder_shade@0:9,9')!;
  let s = 0;
  for (; s < 120 && m.active; s++) {
    r.sim.shared.clock += 1 / 1200;
    r.sim.elders.tick();
    for (let i = 0; i < 60 && m.active; i++) { r.sim.shared.tick++; r.realm.mobs.tick(1 / 60); }
    if (r.sim.shared.clock < 0.995) assert.ok(m.active, `still up at clock ${r.sim.shared.clock.toFixed(3)}`);
  }
  assert.ok(!m.active, 'the sun took it');
  assert.ok(r.sim.shared.clock > 1 && r.sim.shared.clock < 1.04, `gone at clock ${r.sim.shared.clock.toFixed(3)}`);
  assert.equal(r.sim.shared.elders?.['elder_shade@0:9,9'], undefined, 'no kill kept');
});
