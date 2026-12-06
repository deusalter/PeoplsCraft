// Turned (docs/rpg/DESIGN.md 2.4, 2.12): at night a feeder will not step inside a held ward whose charge is at least its
// host's rank; it walks the edge with bit 32 set.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MS_TURNED } from '../../src/data/states';
import type { Mob } from '../../src/sim/mobs';
import { crew, put } from './codexlib';

/** Runs `secs` of the realm with a home held at (0, 0) and the player standing by it; the creature's least distance to it. */
function walkIn(key: string, o: { clock?: number; flags?: string[]; event?: boolean; from?: number } = {}): { m: Mob; least: number; last: number } {
  const r = crew({ clock: o.clock ?? 0.6, flags: o.flags ?? [] });
  r.realm.mobs.safeZones = [[0, r.store.top, 0]];
  r.a.body.teleport(0.5, r.store.top, 0.5); r.b.body.teleport(2.5, r.store.top, 0.5);
  r.a.modes.god = true; r.b.modes.god = true;
  const m = put(r, key, o.from ?? 40.5, r.store.top + (key === 'rift_ray' || key === 'crag_bat' ? 3 : 0), 0.5);
  m.event = !!o.event;
  // it has the player in mind already, as one struck from afar would (the target is held, not chosen by sight)
  m.tp = r.a; m.tpT = 1e9;
  let least = Infinity;
  for (let i = 0; i < 60 * 20; i++) { r.realm.tick(1 / 60); least = Math.min(least, Math.hypot(m.x - 0.5, m.z - 0.5)); if (!m.active) break; }
  return { m, least, last: Math.hypot(m.x - 0.5, m.z - 0.5) };
}

test('with boss:1 at night a thornling stops at the edge of a held home and is turned', () => {
  const { m, least } = walkIn('thornling', { flags: ['boss:1'] });
  assert.ok(least >= 28, `came to ${least}`);
  assert.equal(m.st & MS_TURNED, MS_TURNED);
});
test('with no kill of the eight the thornling walks in', () => {
  assert.ok(walkIn('thornling').least < 20);
});
test('a gloomshade (host 3) walks in at charge 2 and stops at 3', () => {
  assert.ok(walkIn('gloomshade', { flags: ['boss:1', 'boss:2'] }).least < 20);
  assert.ok(walkIn('gloomshade', { flags: ['boss:1', 'boss:2', 'boss:3'] }).least >= 28);
});
test('a rift_ray and a raid wave\'s thornling walk in; by day nothing is turned', () => {
  assert.ok(walkIn('rift_ray', { flags: ['boss:1', 'boss:2', 'boss:3', 'boss:4', 'boss:5'] }).least < 20);
  assert.ok(walkIn('thornling', { flags: ['boss:1'], event: true }).least < 20);
  const day = walkIn('thornling', { flags: ['boss:1'], clock: 0.25 });
  assert.equal(day.m.st & MS_TURNED, 0);
});
test('a fire\'s fighter is people and walks in; a feeder inside when the ward begins is driven out to the edge', () => {
  assert.ok(walkIn('ashen_raider', { flags: ['boss:1'] }).least < 20);
  const inside = walkIn('thornling', { flags: ['boss:1'], from: 12.5 });
  assert.ok(inside.last >= 28, `it ended ${inside.last.toFixed(1)} from the bed`);
  assert.equal(inside.m.st & MS_TURNED, MS_TURNED);
});
