// Text states what play shows (text/README.md, plan H): no line may give a creature, a march or a place a habit the
// game does not have. Each test pairs the lines about one habit with what the sim does.
import assert from 'node:assert/strict';
import test from 'node:test';
import { txLines } from '../../src/core/text';
import { crew } from './codexlib';

const lines = (id: string): string[] => txLines(id);

// A raid wave or a march wave comes up round a player in play, wherever that player is, and every creature of it aims
// only at players (src/sim/events.ts, aim() in src/sim/mobs.ts): none goes to a house, a store or a bed, or breaks one.
const ATTACK_LINES = [
  'banner.sub:raid.start', 'banner.sub:ashen.start', 'eight.loss:b_colossus', 'beast.once:thornling', 'beast.once:ashen_raider',
  'beast.sight:ashen_raider', 'beast.sight:siege_brute', 'beast.once:ashen_hexer', 'beast.once:siege_brute', 'codex.seen:ground:hosts',
  'codex.sand:matter:lees', 'codex.seen:people:sand', 'folk.attack:provisioner', 'folk.attack:smith', 'folk.attack:tinker',
  'folk.dark:provisioner', 'walker.say:raid', 'march.say:march',
];
const PLACES = /\b(stores?|stored|chests?|houses?|beds?|anvil|forges?|doors?|walls)\b/i;

test('no line about a raid or a march has it come for a house, a store, a chest, a bed or a forge', () => {
  for (const id of ATTACK_LINES) for (const l of lines(id)) assert.doesNotMatch(l, PLACES, `${id}: ${l}`);
});

test('a raid comes up round the players, far from any house', () => {
  const r = crew({ flags: ['started', 'boss:1', 'npc:provisioner'] }), top = r.store.top;
  r.sim.shared.homes.push({ x: 0, y: top, z: 0, npc: 'provisioner' });
  r.a.body.teleport(300.5, top, 300.5); r.b.body.teleport(304.5, top, 300.5);
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('raid');
  for (let i = 0; i < 40; i++) r.sim.events.tick(0.25);
  const wave = r.realm.mobs.list.filter((m) => m.active && m.event);
  assert.ok(wave.length >= 2, 'a wave came up');
  for (const m of wave) {
    assert.ok(Math.hypot(m.x - 302.5, m.z - 300.5) < 32, 'round the players');
    assert.ok(Math.hypot(m.x, m.z) > 250, 'nowhere near the house');
  }
});
