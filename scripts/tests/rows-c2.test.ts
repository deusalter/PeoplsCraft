// Plan C.2, the rows marked for step 4 that change what the sim does: 10 (the sun undoes the howler), 11 (the deep
// kind's strongest goes back down at first light), 12 (no moonspawn comes to the eighth by day) and 19 (the spawns the
// first kills of boss:5 and boss:8 let in). On one Sim with two players, so each holds for the crew from the flag.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SEA } from '../../src/core/constants';
import { B, BLOCKS } from '../../src/data/blocks';
import { mob } from '../../src/data/mobs';
import { breakBlock } from '../../src/sim/actions';
import { tx } from '../../src/core/text';
import { STEP } from '../../src/sim/clock';
import { crew, put } from './codexlib';

const TOP = SEA + 10, NOON = 0.25, MIDNIGHT = 0.75;

test('row 10: a howler in the open is undone by the sun as the shade and the moonspawn are, and not at night', () => {
  for (const [clock, gone] of [[NOON, true], [MIDNIGHT, false]] as const) {
    const r = crew({ clock });
    const m = put(r, 'lunar_howler', 0.5, TOP + 6, 40.5);
    // the sim's step count staggers the look at the light; it is moved on here as a step would
    for (let i = 0; i < 60 * 30 && m.active; i++) { r.sim.tick++; r.realm.mobs.tick(STEP); }
    assert.equal(!m.active, gone, `at ${clock}`);
  }
});

test('row 11: the strongest of the deep kind goes back down at first light, with its line, and opens its step seen once', () => {
  const r = crew({ clock: MIDNIGHT, flags: ['started'] });
  r.sim.handle(r.a, { t: 'cmd', id: 1, text: 'boss 7' });
  const m = r.realm.mobs.boss();
  assert.ok(m && m.def.key === 'b_hart');
  for (let i = 0; i < 60; i++) r.realm.mobs.tick(STEP);
  assert.ok(m!.active, 'it stays by night');
  r.sim.shared.clock = 0.99;
  r.realm.mobs.tick(STEP);
  assert.ok(!m!.active, 'gone at first light');
  const said = r.ev.filter(([, e]) => e[0] === 't').map(([, e]) => e[1]);
  assert.ok(said.includes(tx('eight.line:dawn_down', { name: mob('b_hart').name })));
  assert.ok(!said.includes(tx('eight.line:withdraws', { name: mob('b_hart').name })));
  assert.ok(r.sim.flags.has('cx:b_hart.once'));
});

test('row 12: the eighth brings up no moonspawn by day, and does by night', () => {
  for (const [clock, any] of [[NOON, false], [MIDNIGHT, true]] as const) {
    const r = crew({ clock, flags: ['started'] });
    r.sim.handle(r.a, { t: 'cmd', id: 1, text: 'boss 8' });
    const m = r.realm.mobs.boss()!, spec = m.def.boss!;
    const ph = spec.phases.findIndex((p) => p.enter?.t === 'summon' && p.enter.mob === 'moonspawn');
    assert.ok(ph >= 0, 'a phase of the eighth opens with moonspawn');
    const at = spec.phases[ph].enter!;
    let up = 0;
    for (let k = 0; k < 6; k++) {
      m.hp = m.maxHp * Math.min(1, spec.phases[ph].below); m.boss!.phase = ph; m.boss!.atk = at; m.boss!.t = 0; m.boss!.step = 0;
      for (let i = 0; i < 60 && m.boss!.atk; i++) r.realm.mobs.tick(STEP);
      up = Math.max(up, r.realm.mobs.count((q) => q.def.key === 'moonspawn'));
      if (!m.active) break;
    }
    assert.equal(up > 0, any, `at ${clock}`);
  }
});

test('row 19: a bat rule over every country of the living ground at night from boss:5, a gnawer on the surface at night from boss:8', () => {
  const bat = mob('crag_bat').spawn!.find((s) => s.flag === 'boss:5');
  assert.ok(bat && bat.dim === 0 && bat.where === 'air' && bat.time === 'night' && !bat.biomes);
  const gn = mob('stonegnawer').spawn!.find((s) => s.flag === 'boss:8');
  assert.ok(gn && gn.dim === 0 && gn.where === 'surface' && gn.time === 'night' && !gn.biomes);
});

test('row 19: in a raid one spawn in five is a gnawer once boss:8 is set, and none before', () => {
  for (const [flags, lo, hi] of [[['boss:1', 'boss:2'], 0, 0], [['boss:1', 'boss:2', 'boss:8'], 0.12, 0.3]] as const) {
    const r = crew({ clock: MIDNIGHT, flags: ['started', ...flags] });
    const seen: string[] = [];
    r.sim.events.start('raid');
    for (let k = 0; k < 400 && seen.length < 300; k++) {
      for (const m of r.realm.mobs.list) if (m.active && m.event) { seen.push(m.def.key); r.realm.mobs.remove(m); }
      r.sim.shared.events.k = 0;
      r.sim.events.tick(5);
    }
    assert.ok(seen.length >= 300, `${seen.length} spawns`);
    const f = seen.filter((k) => k === 'stonegnawer').length / seen.length;
    assert.ok(f >= lo && f <= hi, `${flags.join(' ')}: ${f}`);
  }
});

test('row 22: the fixed hour of the islands is a dusk, the sun just under the edge on the evening side', async () => {
  const { DIMS } = await import('../../src/data/dims');
  const { dayAmount } = await import('../../src/sim/clock');
  assert.equal(DIMS[2].fixedTime, 0.515);
  const a = 0.515 * Math.PI * 2;
  assert.ok(Math.sin(a) < 0 && Math.sin(a) > -0.15 && Math.cos(a) < 0, 'below the edge, on the side the sun sets');
  assert.ok(dayAmount(0, 2) < 0.1 && dayAmount(0.25, 2) === dayAmount(0, 2), 'dusk light, whatever the clock');
});

test('row 17: a guest bed takes its held look while its townsperson lives there, and gives it up when the bed is broken', () => {
  const r = crew({ flags: ['started'] }), w = r.realm, g = r.store.top, hx = 10, hz = 0;
  for (let x = hx - 3; x <= hx + 3; x++) for (let z = hz - 3; z <= hz + 3; z++) for (let y = g; y <= g + 3; y++) {
    const wall = Math.abs(x - hx) === 3 || Math.abs(z - hz) === 3 || y === g + 3;
    w.setBlock(x, y, z, wall ? B.stone : 0);
  }
  w.setBlock(hx - 3, g, hz, B.door_x); w.setBlock(hx - 3, g + 1, hz, B.door_x); w.setBlock(hx + 2, g, hz + 2, B.torch);
  w.setBlock(hx, g, hz, B.guest_bed); r.sim.npcs.addBed(hx, g, hz);
  assert.equal(r.sim.npcs.check(hx, g, hz), null, 'a valid room');
  for (let i = 0; i < 4 && !r.sim.flags.has('npc:wayfinder'); i++) r.sim.npcs.tick(5);
  assert.ok(r.sim.flags.has('npc:wayfinder'));
  assert.equal(w.getBlock(hx, g, hz), B.guest_bed_held, 'held');
  assert.equal(r.sim.npcs.check(hx, g, hz), null, 'the held bed is the same room');
  r.a.modes.creative = false;
  breakBlock(r.sim, r.a, hx, g, hz, B.guest_bed_held);
  assert.ok(!r.sim.flags.has('npc:wayfinder'), 'gone with the bed');
  assert.deepEqual(BLOCKS.find((b) => b.key === 'guest_bed_held')!.drops, [['guest_bed', 1, 1, 1]], 'it drops the bed');
});
