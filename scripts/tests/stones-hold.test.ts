// docs/rpg/DESIGN.md 11.2, 11.3: a charge holds an altar when it is strong enough and a sitter is seated; inside the reach
// the kinds it turns do not come up; the roads open by the players in the reach, the packs come every 24 s and wait as a
// count (to 12 a road) until a player comes near; the hand falls by 0.08 + 0.01 n + 0.02 press + 0.5 c a second from 0.52.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import { creatureHarm } from '../../src/data/harm';
import { REACH } from '../../src/data/stones';
import { trySpawn } from '../../src/sim/spawn';
import { useBed } from '../../src/sim/player';
import { altarUse, handDrop, sitterBody, sitting, turnedBy } from '../../src/sim/stones';
import { stripLines } from '../../src/ui/models/stones';
import { altarOf, charge, GROUND, type StoneRig, sitRig } from './stoneslib';

const held = (r: StoneRig) => r.sim.shared.night?.held ?? [];
/** To 0.52 and the first second of the night, with no raid or moon the dusk roll may have given. */
function nightfall(r: StoneRig): void {
  r.to(0.5199); r.second(); quiet(r);
  r.to(0.52); r.second();
}
function quiet(r: StoneRig): void {
  r.sim.shared.events.a = null; r.sim.realms[0].mobs.pressure = 0;
  for (const m of r.sim.realms[0].mobs.list) if (m.active && m.event) r.sim.realms[0].mobs.remove(m);
}

test('a heartroot holds a stone of the first kind; the least charge rises with growth; a stronger replaces, never a weaker', () => {
  const { r, a } = sitRig([1]);
  assert.equal(charge(r, a, 1, 'heartroot'), true);
  const [x, y, z] = altarOf(r, 1);
  assert.deepEqual(held(r).map((h) => [h.n, h.x, h.y, h.z, h.k, h.H]), [[1, x, y, z, 1, 100]], 'held with charge 1 and a full hand');
  assert.equal(a.inv.held(), null, 'the heartroot is spent');
  assert.equal(r.sim.codex.has('ground:held', 'seen'), true, 'the codex opens on the held stone');
  assert.equal(charge(r, a, 1, 'heartroot'), true);
  assert.ok(r.said(a).includes(tx('stone.ui:already_held')), 'an equal charge is refused');
  assert.equal(a.inv.held()?.k, 'heartroot', 'and kept');
  assert.equal(charge(r, a, 1, 'warden_sigil'), true);
  assert.equal(held(r)[0].k, 3, 'a stronger charge replaces it');
  assert.equal(held(r).length, 1, 'still one hold');

  const t = sitRig([3]);
  assert.equal(charge(t.r, t.a, 3, 'heartroot'), true);
  assert.equal(held(t.r).length, 0, 'a heartroot does not hold a stone of the third kind');
  assert.ok(t.r.said(t.a).includes(tx('stone.ui:too_weak')), 'it is refused as too weak');
  assert.equal(t.a.inv.held()?.k, 'heartroot', 'and kept');

  const g = sitRig([1]);
  g.r.sim.shared.stones = { 1: { g: 2, held: 0, killed: 0 } };
  assert.equal(charge(g.r, g.a, 1, 'heartroot'), true);
  assert.equal(held(g.r).length, 0, 'grown two steps, the first kind takes no heartroot');
  assert.equal(g.a.inv.held()?.k, 'heartroot');
  assert.equal(charge(g.r, g.a, 1, 'warden_sigil'), true);
  assert.equal(held(g.r)[0]?.k, 3, 'a warden sigil holds it');
});

test('two charges laid in one step: the stronger holds and the weaker is refused', () => {
  const { r, a } = sitRig([1]);
  const b = r.join('b', a.body.x + 1, a.body.z);
  charge(r, a, 1, 'scorched_core');
  b.inv.slots[0] = { k: 'heartroot', n: 1 }; b.inv.sel = 0; b.inv.touch();
  // both in the same step: the core was first
  assert.equal(charge(r, b, 1, 'heartroot'), true);
  assert.equal(held(r)[0].k, 2);
  assert.equal(b.inv.held()?.k, 'heartroot', 'Bea keeps her heartroot');
});

test('no charge without a seated sitter, nor outside the evening, nor on a kind not killed', () => {
  const { r, a } = sitRig([1]);
  const [x, y, z] = altarOf(r, 1);
  r.to(0.45);
  a.inv.slots[0] = { k: 'heartroot', n: 1 }; a.inv.sel = 0; a.inv.touch();
  // nobody asked: the stone has no sitter
  assert.equal(altarUse(r.sim, a, 1, x, y, z), true);
  assert.equal(held(r).length, 0, 'no sitter, no hold');
  assert.ok(r.said(a).includes(tx('stone.ui:no_sitter')), 'Ada is told nobody sits there');
  r.to(0.3);
  assert.equal(altarUse(r.sim, a, 1, x, y, z), false, 'by day the altar takes nothing');
  r.to(0.51);
  assert.equal(altarUse(r.sim, a, 1, x, y, z), false, 'after dusk the window is shut');
  assert.equal(altarUse(r.sim, a, 2, x, y, z), false, 'a kind the crew has not killed');
});

test('inside the reach the kinds the charge turns do not come up at night', () => {
  const { r, a } = sitRig([1]);
  charge(r, a, 1, 'heartroot');
  nightfall(r);
  const [x, , z] = altarOf(r, 1), realm = r.sim.realms[0];
  a.modes.god = true;
  assert.equal(turnedBy(realm, x + 0.5, z + 0.5), 1, 'the altar turns charge 1');
  assert.equal(turnedBy(realm, x + 0.5 + REACH[1] + 2, z + 0.5), 0, 'not past the edge');
  realm.mobs.hostileCap = 400;
  let inside = 0, any = 0;
  for (let i = 0; i < 3000; i++) {
    trySpawn(realm, a);
    for (const m of realm.mobs.list) {
      if (!m.active || !m.def.hostile || m.def.ai === 'npc') continue;
      any++;
      const c = creatureHarm(m.def.key);
      if (!c.air && c.host <= 1 && Math.hypot(m.x - x - 0.5, m.z - z - 0.5) <= REACH[1] - 2) inside++;
      realm.mobs.remove(m);
    }
  }
  assert.ok(any > 0, `something came up (${any})`);
  assert.equal(inside, 0, 'nothing of host 1 inside the reach');
});

test('roads, packs and the count: two roads for one player, four for three; a pack each 24 s; to 12 a road; bodies when a player comes', () => {
  const one = sitRig([1]);
  charge(one.r, one.a, 1, 'heartroot');
  nightfall(one.r);
  const h1 = held(one.r)[0];
  assert.deepEqual(h1.pending, [1, 1, 0, 0], 'one player in the reach: two roads, a pack of one each');
  for (let i = 0; i < 24; i++) one.r.second();
  assert.deepEqual(h1.pending, [2, 2, 0, 0], 'the next pack 24 s on');
  for (let i = 0; i < 24 * 12; i++) one.r.second();
  assert.deepEqual(h1.pending, [12, 12, 0, 0], 'a road with nobody near holds at most 12');

  const three = sitRig([1]);
  charge(three.r, three.a, 1, 'heartroot');
  three.r.join('b', three.a.body.x + 1, three.a.body.z); three.r.join('c', three.a.body.x + 2, three.a.body.z);
  nightfall(three.r);
  assert.deepEqual(held(three.r)[0].pending, [2, 2, 2, 2], 'three players: four roads, packs of two');

  // Bea walks out to the first road: its count comes up as bodies just outside the edge
  const h = held(three.r)[0], [x, , z] = altarOf(three.r, 1), a0 = (h.roads[0] * Math.PI) / 180;
  const b = three.r.sim.players.get('b')!;
  b.modes.god = true;
  b.body.teleport(x + 0.5 + Math.sin(a0) * (REACH[1] - 20), b.body.y, z + 0.5 + Math.cos(a0) * (REACH[1] - 20));
  three.r.second();
  assert.equal(h.pending[0], 0, 'the count of the road Bea came near is raised');
  const realm = three.r.sim.realms[0];
  const [rx, rz] = [x + 0.5 + Math.sin(a0) * REACH[1], z + 0.5 + Math.cos(a0) * REACH[1]];
  const up = realm.mobs.list.filter((m) => m.active && m.def.hostile && Math.hypot(m.x - rx, m.z - rz) < 12);
  assert.ok(up.length >= 2, `bodies came up (${up.length})`);
  for (const m of up) {
    const d = Math.hypot(m.x - x - 0.5, m.z - z - 0.5);
    assert.ok(d >= REACH[1] && d <= REACH[1] + 10, `outside the edge, 2 to 6 strides (${d.toFixed(1)})`);
  }
});

test('a restart mid-night keeps the night: no pack twice, and the draw bodies lost with the restart are made again', () => {
  const { r, a } = sitRig([1]);
  charge(r, a, 1, 'heartroot');
  r.join('b', a.body.x + 1, a.body.z); r.join('c', a.body.x + 2, a.body.z);
  nightfall(r);
  const h = held(r)[0], [x, , z] = altarOf(r, 1), a0 = (h.roads[0] * Math.PI) / 180, realm = r.sim.realms[0];
  const b = r.sim.players.get('b')!;
  b.modes.god = true;
  b.body.teleport(x + 0.5 + Math.sin(a0) * (REACH[1] - 20), b.body.y, z + 0.5 + Math.cos(a0) * (REACH[1] - 20));
  r.second();
  const [rx, rz] = [x + 0.5 + Math.sin(a0) * REACH[1], z + 0.5 + Math.cos(a0) * REACH[1]];
  const draw = () => realm.mobs.list.filter((m) => m.active && m.def.hostile && Math.hypot(m.x - rx, m.z - rz) < 12);
  const n0 = draw().length;
  assert.ok(n0 >= 2 && h.pending[0] === 0, `the first road's pack stands as bodies (${n0})`);
  // the restart: the record comes back as a fresh object from the save, and the creatures are not saved
  for (const m of draw()) realm.mobs.remove(m);
  r.sim.shared.night!.held = JSON.parse(JSON.stringify(held(r))) as typeof h[];
  b.body.teleport(x + 0.5, b.body.y, z + 0.5);
  r.second();
  assert.deepEqual(held(r)[0].pending, [n0, 2, 2, 2], 'the same pack index is not added again, and the lost bodies are counted again');
  b.body.teleport(x + 0.5 + Math.sin(a0) * (REACH[1] - 20), b.body.y, z + 0.5 + Math.cos(a0) * (REACH[1] - 20));
  r.second();
  assert.equal(held(r)[0].pending[0] + draw().length, n0, 'they come up again when a player comes');
});

test('a road over open water: its count leaves when a player comes near, and no body stands on the water', () => {
  const { r, a } = sitRig([1]);
  charge(r, a, 1, 'heartroot');
  nightfall(r);
  const h = held(r)[0], [x, , z] = altarOf(r, 1), a1 = (h.roads[1] * Math.PI) / 180, realm = r.sim.realms[0];
  // the sea outside the edge at the second road, where its pack comes up
  for (let d = -2; d <= 10; d++) for (let s = -6; s <= 6; s++) {
    const wx = Math.floor(x + 0.5 + Math.sin(a1) * (REACH[1] + d) + Math.cos(a1) * s), wz = Math.floor(z + 0.5 + Math.cos(a1) * (REACH[1] + d) - Math.sin(a1) * s);
    r.ground.setBlock(wx, GROUND, wz, B.water); r.ground.setBlock(wx, GROUND - 1, wz, B.water);
  }
  for (let i = 0; i < 24 * 3; i++) r.second();
  assert.equal(h.pending[1], 4, 'with nobody near, the sea road keeps its count');
  a.modes.god = true;
  a.body.teleport(x + 0.5 + Math.sin(a1) * (REACH[1] - 20), a.body.y, z + 0.5 + Math.cos(a1) * (REACH[1] - 20));
  r.second();
  assert.equal(h.pending[1], 0, 'a player near: nothing can stand there, and the count is gone');
  const [rx, rz] = [x + 0.5 + Math.sin(a1) * REACH[1], z + 0.5 + Math.cos(a1) * REACH[1]];
  assert.equal(realm.mobs.list.filter((m) => m.active && m.def.hostile && Math.hypot(m.x - rx, m.z - rz) < 12).length, 0, 'and no body came up on the water');
});

test('the hand: 50.3 left after a quiet night at the first kind; with 10 pressing it goes dark at 345 s', () => {
  let H = 100;
  for (let s = 0; s < 552; s++) H -= handDrop(1, 0, 0);
  assert.ok(Math.abs(H - 50.32) < 0.01, `a night with nothing pressing leaves ${H.toFixed(2)}`);
  H = 100;
  let s = 0;
  while (H > 0) { H -= handDrop(1, 10, 0); s++; }
  assert.equal(s, 345, 'ten pressing: dark in the 345th second');
  assert.ok(Math.abs(handDrop(3, 2, 1) - (0.08 + 0.03 + 0.04 + 0.5)) < 1e-9, 'a creature at the sitter costs 0.5 a second');
});

test('at the job: no fall before 0.52; with the counts waiting, the stone goes dark near when the counts say; the sitter goes home, h -20', () => {
  const { r, a } = sitRig([1]);
  charge(r, a, 1, 'heartroot');
  r.to(0.5); r.second(); quiet(r); r.to(0.51); r.second();
  const h = held(r)[0];
  assert.equal(h.H, 100, 'no fall between the charge and 0.52');
  // what the hand should do: two roads with nobody near, a pack of one each 24 s, each count to 12
  let H = 100, at = 0;
  for (let s = 0; H > 0 && s < 552; s++) { const pend = Math.min(12, Math.floor(s / 24) + 1) * 2; H -= handDrop(1, pend, 0); at = s + 1; }
  assert.ok(H <= 0, 'the counts alone darken the first kind\'s stone');
  nightfall(r);
  const h0 = r.sim.shared.standing!.h;
  let s = 1;
  while (held(r).length && s < 600) { r.second(); s++; }
  assert.ok(Math.abs(s - at) <= 3, `dark at ${s} s, the counts say ${at}`);
  assert.equal(r.sim.shared.standing!.h - h0, -20, 'h -20');
  assert.equal(sitting(r.sim, 'smith'), false, 'the smith stood up');
  assert.equal(sitterBody(r.sim, 'smith'), null, 'and walked home');
  assert.ok(r.ev.some(([, e]) => e[0] === 'n' && e[1] === tx('banner:stone_dark') && e[2] === tx('stone.ui:dark')), 'Ada is told the stone is dark');
  assert.equal(turnedBy(r.sim.realms[0], h.x + 0.5, h.z + 0.5), 0, 'nothing is turned any more');
});

test('a moonspawn, not turned by a heartroot, goes for the sitter nearer than its player and strikes', () => {
  const { r, a } = sitRig([1], { flags: ['boss:3'] });
  charge(r, a, 1, 'heartroot');
  nightfall(r);
  a.modes.god = true;
  const s = sitterBody(r.sim, 'smith')!, realm = r.sim.realms[0];
  // on the far side of the sitter from Ada
  const dx = s.x - a.body.x, dz = s.z - a.body.z, l = Math.hypot(dx, dz) || 1;
  const m = realm.mobs.spawn('moonspawn', s.x + (dx / l) * 4, s.y + 0.05, s.z + (dz / l) * 4)!;
  assert.ok(m, 'a moonspawn stands by the stone');
  m.tp = a;
  const hp = s.hp;
  for (let i = 0; i < 20 * 60 && s.hp === hp; i++) r.run(1);
  assert.ok(s.hp < hp, `the sitter was struck (${hp} to ${s.hp})`);
  assert.ok(hp - s.hp >= 1 && hp - s.hp <= Math.max(1, Math.round(m.def.dmg * m.dmgMul - 5)) * 2, 'by the blow less the armour');
});
test('nobody sleeps a held night away: the bed is refused and the clock is not jumped', () => {
  const { r, a } = sitRig([1]);
  assert.equal(charge(r, a, 1, 'heartroot'), true);
  nightfall(r); quiet(r);
  r.to(0.53); r.second();
  assert.equal(held(r).length, 1, 'held');
  const bx = Math.floor(a.body.x) + 2, bz = Math.floor(a.body.z);
  r.ground.setBlock(bx, GROUND, bz, B.bedroll);
  const clock = r.sim.shared.clock;
  useBed(r.sim, a, bx, GROUND, bz);
  assert.equal(a.sleeping, false, 'not asleep');
  assert.ok(r.said(a).includes(tx('toast:no_rest_held')), 'told why');
  r.second();
  assert.ok(r.sim.shared.clock - clock < 0.01, 'the night was not jumped');
  assert.ok(!r.said(a).includes(tx('toast:night_paid', { n: 350 })), 'not paid');
  assert.equal(r.sim.shared.spent?.length ?? 0, 0, 'no Spent Charge');
});

test('the held-stone strip is written in lines of the text files, and names the road the player stands on', () => {
  // a road's bearing runs clockwise from +z, the compass's from north (-z): bearing 90 lies east, 0 south
  const roads = [3, 2, 0, 1].map((pending, i) => ({ bearing: 90 * i, pending, here: i === 1 }));
  const s = { stone: 'Vanahar Altar', hand: 72.6, roads, sitter: 'Vejja' };
  const want = [
    tx('stone.ui:held_title', { stone: s.stone }),
    tx('stone.ui:hand', { sitter: s.sitter, hand: 73 }),
    tx('stone.ui:roads', { n: 6 }),
    tx('stone.ui:road_here', { dir: tx('hud:compass.e') }),
  ];
  assert.deepEqual(stripLines(s), want);
  for (const [l, has] of [[want[0], s.stone], [want[1], s.sitter], [want[1], '73'], [want[2], '6'], [want[3], tx('hud:compass.e')]]) assert.ok(l.includes(has), `"${l}" shows ${has}`);
  assert.equal(stripLines({ ...s, roads: roads.map((r, i) => ({ ...r, here: i === 0 })) })[3], tx('stone.ui:road_here', { dir: tx('hud:compass.s') }));
  assert.deepEqual(stripLines({ ...s, hand: -2, roads: roads.map((r) => ({ ...r, here: false })) }),
    [want[0], tx('stone.ui:hand', { sitter: s.sitter, hand: 0 }), want[2]], 'off the roads, no line for one; the hand shows no less than 0');
});
