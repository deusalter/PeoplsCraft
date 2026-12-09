// docs/rpg/DESIGN.md 7.2: a march breaks a bench or a forge near a bed as the world breaks a block (`breakNatural`), and
// what the bench or forge held lies on the ground beside it as a crew's own breaking leaves it, never gone with the block.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { GROUND, type StoneRig, stoneRig } from './stoneslib';

const Y = GROUND;
type D = { active: boolean; it: { k: string; n: number } };
const lying = (r: StoneRig): string[] => ((r.sim.realms[0].drops as unknown as { list: D[] }).list).filter((d) => d.active).map((d) => d.it.k);
function march(r: StoneRig): void {
  r.sim.shared.events = { a: 'ashen', k: 0, g: 100, l: 1 };
  r.sim.realms[0].mobs.spawn('ashen_raider', 26.5, Y + 0.05, 0.5)!.event = true;
}

test('a march breaks a bench: the piece in it and the bench\'s own iron and planks lie on the ground', () => {
  const r = stoneRig({ flags: ['boss:2'], clock: 0.1 });
  const a = r.join('a', 20.5, 45.5);
  r.ground.setBlock(0, Y, 0, B.bedroll); a.bed = [0, Y, 0];
  r.ground.setBlock(20, Y, 0, B.bench2);
  r.ground.setEnt(20, Y, 0, 'bench', { s: [{ k: 'long_pike', n: 1 }, null, null, null], u: [] });
  march(r);
  for (let i = 0; i < 40 * 60 && r.ground.getBlock(20, Y, 0) === B.bench2; i++) r.run(1);
  assert.equal(r.ground.getBlock(20, Y, 0), 0, 'the bench is broken');
  assert.equal(r.ground.getEnt(20, Y, 0), null, 'its entity is gone');
  const k = lying(r);
  assert.ok(k.includes('long_pike'), 'the long pike from the bench lies on the ground: ' + k);
  assert.ok(k.includes('iron_bar') && k.includes('oak_planks'), 'the bench drops its iron and planks: ' + k);
});

test('a march breaks a forge: its ore, fuel and output lie on the ground', () => {
  const r = stoneRig({ flags: ['boss:2'], clock: 0.1 });
  const a = r.join('a', 20.5, 45.5);
  r.ground.setBlock(0, Y, 0, B.bedroll); a.bed = [0, Y, 0];
  r.ground.setBlock(20, Y, 0, B.emberforge);
  r.ground.setEnt(20, Y, 0, 'forge', { s: [{ k: 'iron_ore', n: 5 }, { k: 'coal', n: 3 }, { k: 'iron_bar', n: 2 }], burn: 0, burnMax: 0, prog: 0, need: 0, level: 2, rev: 0 });
  march(r);
  for (let i = 0; i < 40 * 60 && r.ground.getBlock(20, Y, 0) === B.emberforge; i++) r.run(1);
  const k = lying(r);
  assert.equal(r.ground.getBlock(20, Y, 0), 0, 'the forge is broken; on the ground: ' + k);
  for (const want of ['iron_ore', 'coal', 'iron_bar']) assert.ok(k.includes(want), want + ' lies on the ground: ' + k);
});
