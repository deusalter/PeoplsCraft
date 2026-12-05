// docs/rpg/DESIGN.md 7.2, 7.10: gates draw. Far kinds come up near a gate frame on the living ground once their strongest
// is dead, the island ray even by a held home, and from boss:3 a frame counts half a player more for spawning near it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { trySpawn } from '../../src/sim/spawn';
import { buildGate } from '../../src/sim/gates';
import { gateCap, gateNear, livingGates, nearGate } from '../../src/sim/turn';
import { GROUND, stoneRig } from './stoneslib';

const Y = GROUND;
/** `n` spawn attempts round a player at (0, 0); the creatures of `key` that came up, as [x, z]. */
function attempts(flags: string[], gate: { kind: 1 | 2; x: number }, clock: number, key: string, n = 3000, home = false): [number, number][] {
  const r = stoneRig({ flags, clock, homes: home ? [{ x: 0, y: Y, z: 0, npc: 'wayfinder' }] : [] });
  const p = r.join('a', 0.5, 0.5), realm = r.sim.realms[0];
  realm.mobs.hostileCap = 400;
  r.sim.shared.gates.push({ kind: gate.kind, dim: 0, x: gate.x, y: Y, z: 0, alongX: true });
  // the bed's wards as the home rule reads them
  realm.mobs.safeZones = home ? [[0, Y, 0]] : [];
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    trySpawn(realm, p);
    for (const m of realm.mobs.list) if (m.active) { if (m.def.key === key) out.push([m.x, m.z]); realm.mobs.remove(m); }
  }
  return out;
}

test('with boss:4 the hollow kinds come up at night near a hollow frame, and not 60 strides off', () => {
  const near = attempts(['boss:4'], { kind: 1, x: 0 }, 0.7, 'sporeling');
  assert.ok(near.length > 0, `sporelings near a frame at the player (${near.length})`);
  assert.ok(near.every(([x, z]) => Math.hypot(x, z) <= 48 + 3), "each within 48 of the frame (a group scatters 1.5 about its point)");
  // a frame 100 strides off: no attempt point (22 to 52 from the player) is within 48 of it
  assert.equal(attempts(['boss:4'], { kind: 1, x: 100 }, 0.7, 'sporeling').length, 0, 'none 60 strides from the frame');
  assert.equal(attempts(['boss:3'], { kind: 1, x: 0 }, 0.7, 'sporeling').length, 0, 'none before boss:4');
  assert.equal(attempts(['boss:4'], { kind: 1, x: 0 }, 0.25, 'sporeling').length, 0, 'none by day');
});

test('with boss:5 the island ray comes up near an island frame at noon, inside a held home\'s 28', () => {
  const rays = attempts(['boss:5'], { kind: 2, x: 0 }, 0.25, 'rift_ray', 4000, true);
  assert.ok(rays.length > 0, `rays at noon (${rays.length})`);
  assert.ok(rays.some(([x, z]) => Math.hypot(x, z) < 28), 'one within 28 of the occupied guest bed');
  assert.equal(attempts(['boss:5'], { kind: 1, x: 0 }, 0.25, 'rift_ray').length, 0, 'not near a hollow frame');
});

test('a frame near a player counts half a player more and four more hostiles, at night from boss:3', () => {
  const at = (flags: string[], clock: number, x: number): [number, number] => {
    const r = stoneRig({ flags, clock }), p = r.join('a', 0.5, 0.5), realm = r.sim.realms[0];
    r.sim.shared.gates.push({ kind: 1, dim: 0, x, y: Y, z: 0, alongX: true });
    r.ground.setBlock(x, Y, 0, B.hollow_frame);
    return [gateNear(realm, p), gateCap(realm, p)];
  };
  assert.deepEqual(at(['boss:3'], 0.7, 40), [0.5, 4], 'boss:3, night, 40 strides');
  assert.deepEqual(at([], 0.7, 40), [0, 0], 'before boss:3');
  assert.deepEqual(at(['boss:3'], 0.25, 40), [0, 0], 'by day');
  assert.deepEqual(at(['boss:3'], 0.7, 60), [0, 0], '60 strides off');
});

test('a gate a crew set with a kit, which no registry keeps, draws as one land() raised does', () => {
  const r = stoneRig({ flags: ['boss:3', 'boss:4'], clock: 0.7 }), p = r.join('a', 0.5, 0.5), realm = r.sim.realms[0];
  buildGate(realm, 1, 20, Y, 0, true);
  assert.equal(r.sim.shared.gates.length, 0, 'not in the registry');
  assert.deepEqual(livingGates(r.sim).map((g) => [g.kind, g.x, g.y, g.z]), [[1, 20, Y, 0]], 'found by its sheet');
  assert.deepEqual([gateNear(realm, p), gateCap(realm, p)], [0.5, 4], 'it thickens the night near it');
  assert.equal(nearGate(realm, 30, 10, 1, 48), true);
  r.ground.setBlock(20, Y + 1, 0, 0); r.ground.setBlock(21, Y + 1, 0, 0);
  r.run(60);
  assert.equal(livingGates(r.sim).length, 0, 'a sheet gone dark is no gate');
});
