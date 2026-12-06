// docs/rpg/DESIGN.md 7.2, 7.10: a march fighter with no player within 24 goes for what draws within 48 of a bed: it opens
// a chest and carries off the remains, great remains and jars in it, leaving the rest; it breaks a bedroll, and the near
// end of its player goes back to the mouth; it never goes for an occupied guest bed nor for a chest far from every bed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import type { Mob } from '../../src/sim/mobs';
import { GROUND, type StoneRig, stoneRig } from './stoneslib';

const Y = GROUND;
const slots = (...it: { k: string; n: number }[]): ({ k: string; n: number } | null)[] => [...it, ...new Array(27 - it.length).fill(null)];
function chest(r: StoneRig, x: number, z: number, s: ({ k: string; n: number } | null)[]): void { r.ground.setBlock(x, Y, z, B.chest); r.ground.setEnt(x, Y, z, 'chest', { s }); }
function march(r: StoneRig, x: number, z: number): Mob {
  r.sim.shared.events = { a: 'ashen', k: 0, g: 100, l: 1 };
  const m = r.sim.realms[0].mobs.spawn('ashen_raider', x, Y + 0.05, z)!;
  m.event = true;
  return m;
}
const kinds = (r: StoneRig, x: number, z: number): string[] => ((r.ground.getEnt(x, Y, z)?.data.s ?? []) as ({ k: string } | null)[]).filter(Boolean).map((i) => i!.k);

test('a raider opens a chest near a bed and carries off what draws; then breaks the bedroll', () => {
  const r = stoneRig({ flags: ['boss:2'], clock: 0.1, homes: [{ x: -20, y: Y, z: -6, npc: 'wayfinder' }] });
  const a = r.join('a', 20.5, 45.5);
  r.ground.setBlock(0, Y, 0, B.bedroll); a.bed = [0, Y, 0];
  chest(r, 20, 0, slots({ k: 'lees_jar', n: 1 }, { k: 'lees_jar', n: 1 }, { k: 'lees_jar', n: 1 }, { k: 'scorched_core', n: 1 }, { k: 'thorn', n: 12 }, { k: 'long_pike', n: 1 }));
  chest(r, 6, 6, slots({ k: 'oak_log', n: 20 }));
  chest(r, 60, 40, slots({ k: 'lees_jar', n: 1 }));
  const m = march(r, 26.5, 0.5);
  let t = 0;
  for (; t < 20 * 60 && kinds(r, 20, 0).length > 1; t++) r.run(1);
  assert.deepEqual(kinds(r, 20, 0), ['long_pike'], 'the jars, the core and the thorn are gone, the pike is left');
  assert.equal(r.ground.getBlock(20, Y, 0), B.chest, 'the chest stands');
  assert.ok(t >= 180, `it stood at the chest 3 s (${t} ticks)`);
  assert.ok(r.ev.some(([, e]) => e[0] === 'n' && e[1] === 'banner:march_breaks' || (e[0] === 'n' && String(e[1]).includes('chests'))), 'everyone is told they are at the chests');
  for (let i = 0; i < 40 * 60 && r.ground.getBlock(0, Y, 0) === B.bedroll; i++) r.run(1);
  assert.equal(r.ground.getBlock(0, Y, 0), 0, 'the bedroll is broken');
  r.run(70);
  assert.equal(a.bed, null, 'Ada\'s near end is the mouth again');
  assert.deepEqual(kinds(r, 6, 6), ['oak_log'], 'a chest holding nothing that draws is passed over');
  assert.deepEqual(kinds(r, 60, 40), ['lees_jar'], 'a chest 60 strides from every bed is not touched');
  for (let i = 0; i < 30 * 60; i++) r.run(1);
  assert.equal(r.ground.getBlock(-20, Y, -6), B.guest_bed_held, 'the occupied guest bed is never broken');
  assert.ok(m.active, 'the raider is still up');
});

test('with a player within 24 the raider goes for the player, not the chest', () => {
  const r = stoneRig({ flags: ['boss:2'], clock: 0.1 });
  const a = r.join('a', 10.5, 0.5);
  a.modes.god = true;
  r.ground.setBlock(0, Y, 0, B.bedroll); a.bed = [0, Y, 0];
  chest(r, 20, 0, slots({ k: 'lees_jar', n: 1 }));
  march(r, 26.5, 0.5);
  r.run(15 * 60);
  assert.deepEqual(kinds(r, 20, 0), ['lees_jar'], 'the chest keeps its jar');
});

test('before boss:2 a march goes for nothing', () => {
  const r = stoneRig({ flags: [], clock: 0.1 });
  const a = r.join('a', 20.5, 45.5);
  r.ground.setBlock(0, Y, 0, B.bedroll); a.bed = [0, Y, 0];
  chest(r, 20, 0, slots({ k: 'lees_jar', n: 1 }));
  march(r, 26.5, 0.5);
  r.run(15 * 60);
  assert.deepEqual(kinds(r, 20, 0), ['lees_jar']);
});
