// Let-go points come back at a dawn slept through in the player's own bed (docs/rpg/DESIGN.md 1.2, 1.11).
import assert from 'node:assert/strict';
import test from 'node:test';
import { tickSleep, useBed } from '../../src/sim/player';
import { lettingGo } from '../../src/sim/skills';
import { crew } from './codexlib';
import { op } from './skillslib';

function letGo(r: ReturnType<typeof crew>): void {
  for (const p of [r.a, r.b]) { p.stats.level = 10; op(p, 'learn', 'k1'); op(p, 'learn', 'k1'); op(p, 'letgo', 'k1'); }
}

test('a night not slept keeps the points away; a night jumped with a asleep in its bed brings them back', () => {
  const r = crew({ clock: 0.6 }); letGo(r);
  r.sim.shared.clock = 1.1; tickSleep(r.sim);
  assert.equal(lettingGo(r.a.stats), 1, 'no sleep, no points');
  r.sim.shared.clock = 1.6;
  // b is away below, awake: the night is the Overworld's alone
  const from = r.sim.realms[0].players; from.splice(from.indexOf(r.b), 1); r.sim.realms[1].players.push(r.b); r.b.dim = 1;
  useBed(r.sim, r.a, 2, r.store.top, 2);
  assert.equal(r.a.sleeping, false, 'the night jumped');
  assert.equal(lettingGo(r.a.stats), 0, 'back for a');
  assert.equal(lettingGo(r.b.stats), 1, 'not for b, awake');
});

test('first light passing while a sleeps and b stays up brings a\'s back only', () => {
  const r = crew({ clock: 0.9 }); letGo(r);
  useBed(r.sim, r.a, 2, r.store.top, 2);
  assert.equal(r.a.sleeping, true);
  r.sim.shared.clock = 0.99; tickSleep(r.sim);
  assert.equal(lettingGo(r.a.stats), 0);
  assert.equal(lettingGo(r.b.stats), 1);
});
