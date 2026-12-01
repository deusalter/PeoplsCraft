// Text states what play shows (text/README.md, plan H): no line may give a creature, a march or a place a habit the
// game does not have. Each test pairs the lines about one habit with what the sim does.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { txLines } from '../../src/core/text';
import { item } from '../../src/data/items';
import { RECIPES } from '../../src/data/recipes';
import { accepts } from '../../src/sim/rules';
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

// Nothing in the game is drawn by a chest or a forge: spawning and aim() never look at one. The one draw the game has is
// the fire people's (src/sim/fires.ts DRAWS), who turn on whoever sets a chest, empty or full, inside their light. So a
// note, which states only what was seen, gives drawing as what someone says or as a guess.
const ENTRIES: Record<string, { voice: string }> = JSON.parse(readFileSync('docs/world/play/text/_surfaces.json', 'utf8')).entries;
const BOW = new Set(['gear.desc:iron_ranged_1', 'item.desc:marksman_lens']);

test('a note gives a draw only as what someone says or as a guess', () => {
  for (const [id, e] of Object.entries(ENTRIES)) {
    if (e.voice !== 'note' || BOW.has(id)) continue;
    for (const l of lines(id)) if (/\bdraws?\b/i.test(l)) assert.match(l, /\b(say|says|said|seems|would)\b/, `${id}: ${l}`);
  }
});

test('the householders do not say they sit up beside a forge of remains', () => {
  for (const l of lines('folk.housed:smith')) assert.doesNotMatch(l, /sitting up/, l);
});

// Kāru's shop sells as many of a piece as the purse holds (the op `buy` in src/sim/invops.ts keeps no count per player),
// and a second piece of a kind already worn will not go on at all (accepts() and refusal() in src/sim/rules.ts).
test('the tinker does not say a peopl is sold one of a kind, or that a second does nothing when worn', () => {
  assert.equal(accepts('acc', 1, { k: 'magnet_shell', n: 1 }, [{ k: 'magnet_shell', n: 1 }, null, null, null, null], 99), false, 'a second will not go on');
  for (const l of lines('folk.housed:tinker')) {
    assert.doesNotMatch(l, /sell one piece/, l);
    assert.doesNotMatch(l, /nothing when worn/, l);
  }
});

// The pale stuff under the islands is the block `cloud`. A description is true of a made piece and of a found one (plan
// G), so a line gives a piece that is made the stuff only where it is made from cloud, at some depth of its recipes. The
// pieces of Jimut are its body, not made, and are left out.
test('no line puts the pale stuff in a made piece that is not made from cloud', () => {
  const madeOf = (k: string, seen = new Set<string>()): Set<string> => {
    for (const r of RECIPES) {
      if (r.out !== k) continue;
      const ins = r.in ? r.in.map(([w]) => w) : Object.values(r.key ?? {});
      for (const w of ins) if (!seen.has(w)) { seen.add(w); madeOf(w, seen); }
    }
    return seen;
  };
  const made = [...new Set(RECIPES.map((r) => r.out))].filter((k) => !madeOf(k).has('cloud'));
  for (const id of Object.keys(ENTRIES)) for (const l of lines(id)) {
    if (!/pale stuff/i.test(l)) continue;
    for (const k of made) {
      assert.notEqual(id, 'item.desc:' + k, `${id}: ${l}`);
      assert.ok(!l.includes(item(k).name), `${id}: ${l}`);
    }
  }
});
