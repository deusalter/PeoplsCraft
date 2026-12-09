// The Sealed Jar opened anywhere but at a stone (docs/rpg/DESIGN.md 4.5): its pack comes up where the crew can meet it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { T_SOLID } from '../../src/data/blocks';
import { onItem } from '../../src/sim/actions';
import { play, rig } from './codexlib';
import { Ground as GenGround } from './sitelib';

test('the Sealed Jar opened in the Hollow brings its pack up inside the cave, not on the bedrock roof', () => {
  const r = rig({ clock: 0.6 }), hollow = r.sim.realms[1];
  const store = (hollow as unknown as { store: { real: GenGround | null; topY: (x: number, z: number) => number } }).store;
  const g = new GenGround(7, 1, GEN);
  store.real = g;
  // the column top as src/sim/voxels.ts reckons it: the highest cell that is not air below CH - 1
  store.topY = (x, z) => { for (let y = 254; y > 0; y--) if (g.get(x, y, z)) return y; return 0; };
  let at: [number, number, number] | null = null;
  for (let x = 0; x < 200 && !at; x++) for (let y = 40; y < 170; y++) if (T_SOLID[g.get(x, y - 1, 0)] && !g.get(x, y, 0) && !g.get(x, y + 1, 0)) { at = [x + 0.5, y, 0.5]; break; }
  assert.ok(at, 'a cave floor');
  const a = play(r, 'a', at![0], at![1], at![2], 1);
  a.inv.slots[0] = { k: 'lees_jar', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.useCredit = 10;
  onItem(r.sim, a, { t: 'item', seq: 1, slot: 0 });
  assert.equal(a.inv.count('lees_jar'), 0, 'the jar is spent');
  const got: Array<[number, number, number]> = [];
  hollow.mobs.count((m) => { got.push([m.x, m.y, m.z]); return true; });
  assert.ok(got.length >= 4, `most of the pack came (${got.length} of 8)`);
  for (const [x, y, z] of got) {
    assert.ok(y < 178, `under the roof (y 178-180): ${y}`);
    const [bx, by, bz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    assert.ok(T_SOLID[g.get(bx, by - 1, bz)] && !T_SOLID[g.get(bx, by, bz)] && !T_SOLID[g.get(bx, by + 1, bz)], `standing room at ${bx},${by},${bz}`);
    assert.ok(Math.abs(y - at![1]) <= 12, `near the opener's level (${y} against ${at![1]})`);
  }
});
