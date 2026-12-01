// The tables of kinds of harm and matter (docs/rpg/DESIGN.md 2.2, 2.12): every creature and projectile has its row, every
// attack primitive maps, and no multiplier leaves the band the design gives.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ATTACK_HARM, CREATURE_HARM, TOOL_MUL, harmMult, GREAT_REMAINS, HARM_KINDS, MATTERS, MULT, PROJ_HARM, SET, TOOL_TAKES, weaponHarm } from '../../src/data/harm';
import { ITEMS, item } from '../../src/data/items';
import { MOB_LIST, PROJECTILES } from '../../src/data/mobs';
import { BOSS_KINDS } from '../../src/net/protocol';

const ELDERS = ['elder_shade', 'elder_lurker', 'elder_gnawer', 'elder_knight', 'elder_stalker', 'elder_thorn', 'elder_bat', 'elder_ray', 'elder_shard'];

test('every creature kind, the nine older animals among them, has a row of matter and harm', () => {
  for (const d of MOB_LIST) assert.ok(CREATURE_HARM[d.key], `${d.key} has a row`);
  for (const k of ELDERS) assert.ok(CREATURE_HARM[k], `${k} has a row before its creature exists`);
  for (const [k, r] of Object.entries(CREATURE_HARM)) {
    assert.ok(MATTERS.includes(r.matter), `${k}: ${r.matter} is a matter`);
    assert.ok(HARM_KINDS.includes(r.harm), `${k}: ${r.harm} is a kind`);
    assert.ok(r.host >= 0 && r.host <= 8, `${k}: host rank`);
    if (r.spore !== undefined) assert.ok(r.spore > 0 && r.spore <= 1, `${k}: spore chance`);
  }
});

test('every projectile has a kind, and every attack primitive maps to one or to its projectile', () => {
  for (const k of Object.keys(PROJECTILES)) assert.ok(HARM_KINDS.includes(PROJ_HARM[k]), `${k} has a kind`);
  for (const k of BOSS_KINDS) if (k) assert.ok(k in ATTACK_HARM, `${k} maps`);
  assert.equal(ATTACK_HARM.beam, 'loose');
  for (const i of [2, 3, 7, 10]) assert.equal(PROJ_HARM['bolt' + i], 'loose', 'a staff throw loosens');
});

test('MULT has 72 entries, none above 1.5 or below 0; set matter is stone, crystal, lees and pale', () => {
  let n = 0;
  for (const k of HARM_KINDS) for (const m of MATTERS) { const v = MULT[k][m]; n++; assert.ok(v >= 0 && v <= 1.5, `${k} on ${m}: ${v}`); }
  assert.equal(n, 72);
  assert.deepEqual([...SET].sort(), ['crystal', 'lees', 'pale', 'stone']);
  assert.deepEqual(TOOL_TAKES.pick, ['stone', 'crystal']);
  assert.equal(MULT.fire.stone, 0);
  assert.equal(MULT.weight.stone, 1.5);
});

test('a weapon\'s kind follows from what it is: picks and shovels weight, other melee and bows edge, staffs loosening', () => {
  assert.equal(weaponHarm(item('iron_pickaxe')), 'weight');
  assert.equal(weaponHarm(item('iron_shovel')), 'weight');
  assert.equal(weaponHarm(item('iron_axe')), 'edge');
  assert.equal(weaponHarm(item('iron_sword')), 'edge');
  assert.equal(weaponHarm(item('iron_bow')), 'edge');
  assert.equal(weaponHarm(item('iron_staff')), 'loose');
  assert.equal(weaponHarm(null), 'edge');
});

test('the drawing state\'s nine items are items, the Spent Charge among them', () => {
  assert.equal(GREAT_REMAINS.length, 9);
  for (const k of GREAT_REMAINS) assert.ok(ITEMS.has(k), k);
});

// The design's table of 2.2, cell for cell (edge, weight, fire, loosening), written out here and not read from the code.
const TABLE: Record<string, [number, number, number, number]> = {
  growth: [1.25, 0.6, 1.5, 0.75], jelly: [1, 0.6, 1, 0.75], fungus: [1.25, 0.6, 1.5, 1], shade: [1, 1, 1, 0.75],
  hide: [1.25, 1, 1.5, 1], stone: [0.6, 1.5, 0, 1.5], crystal: [0.6, 1.5, 0, 1.5], coal: [0.75, 1, 0, 1],
  grit: [0.6, 1, 0, 0.75], lees: [0.75, 1.25, 1, 1.5], pale: [1, 1, 1, 1], flesh: [1, 1, 1, 1],
};

test('every cell of MULT is the design\'s table of 2.2; fall and sun ignore matter', () => {
  assert.deepEqual([...MATTERS].sort(), Object.keys(TABLE).sort());
  for (const m of MATTERS) {
    const [e, w, f, l] = TABLE[m];
    assert.equal(MULT.edge[m], e, `edge on ${m}`); assert.equal(MULT.weight[m], w, `weight on ${m}`);
    assert.equal(MULT.fire[m], f, `fire on ${m}`); assert.equal(MULT.loose[m], l, `loosening on ${m}`);
    assert.equal(MULT.fall[m], 1, `fall on ${m}`); assert.equal(MULT.sun[m], 1, `sun on ${m}`);
  }
});

test('the tool rule of 2.2.1: axe growth, pick stone and crystal, shovel grit, each 1.5 more', () => {
  assert.equal(TOOL_MUL, 1.5);
  assert.deepEqual(TOOL_TAKES, { axe: ['growth'], pick: ['stone', 'crystal'], shovel: ['grit'], none: [] });
  assert.equal(harmMult('weight', 'stone', 'pick'), 1.5 * 1.5);
  assert.equal(harmMult('edge', 'growth', 'axe'), 1.25 * 1.5);
  assert.equal(harmMult('edge', 'growth', 'pick'), 1.25);
  assert.equal(harmMult('weight', 'grit', 'shovel'), 1.5);
});

// 2.2.4, row for row: matter, the kind of the touch or shot, spore chance and host rank (null: none given).
const ROWS: [string, string, string, number | null, number | null][] = [
  ['gloomshade', 'shade', 'loose', null, 3], ['thornling', 'growth', 'edge', null, 1], ['gelcap', 'jelly', 'weight', null, 1],
  ['bog_lurker', 'growth', 'weight', null, 1], ['frost_stalker', 'hide', 'edge', null, 1], ['cinder_wisp', 'coal', 'fire', null, 2],
  ['stonegnawer', 'stone', 'edge', null, 8], ['cave_skitter', 'hide', 'edge', null, 1], ['crag_bat', 'hide', 'edge', null, 5],
  ['rustbound', 'stone', 'weight', null, 1], ['sporeling', 'fungus', 'edge', 0.5, 4], ['mycelid_knight', 'fungus', 'edge', 0.5, 4],
  ['umbral_moth', 'fungus', 'edge', 0.5, 5], ['glowmaw', 'fungus', 'edge', 0.5, 4], ['rift_ray', 'pale', 'edge', null, 5],
  ['shardling', 'crystal', 'weight', null, 6], ['aether_wisp', 'crystal', 'weight', null, 5], ['ashen_raider', 'flesh', 'edge', null, null],
  ['ashen_hexer', 'flesh', 'fire', null, null], ['siege_brute', 'flesh', 'weight', null, null], ['moonspawn', 'lees', 'loose', null, 7],
  ['lunar_howler', 'lees', 'edge', null, 7], ['sproutling', 'growth', 'edge', null, 1], ['dune_mite', 'grit', 'edge', null, 2],
  ['b_colossus', 'growth', 'weight', null, null], ['b_maw', 'stone', 'weight', null, null], ['b_warden', 'shade', 'loose', null, null],
  ['b_sporemother', 'fungus', 'weight', 1, null], ['b_regent', 'pale', 'weight', null, null], ['b_luminarch', 'crystal', 'weight', null, null],
  ['b_hart', 'lees', 'weight', null, null], ['b_sovereign', 'stone', 'weight', null, null],
];

test('each creature row of 2.2.4 has the design\'s matter, kind, spore and host; plate, air and fixed where it says', () => {
  for (const [k, matter, harm, spore, host] of ROWS) {
    const r = CREATURE_HARM[k];
    assert.equal(r.matter, matter, `${k} matter`); assert.equal(r.harm, harm, `${k} kind`);
    assert.equal(r.spore, spore ?? undefined, `${k} spore`);
    if (host !== null) assert.equal(r.host, host, `${k} host`);
  }
  for (const k of ['woolback', 'gobblet', 'burrowhog', 'dune_skipper', 'glimmerfin']) { assert.equal(CREATURE_HARM[k].matter, 'flesh', k); assert.equal(CREATURE_HARM[k].host, 0, k); }
  for (const [k] of ROWS) assert.equal(!!CREATURE_HARM[k].air, ['umbral_moth', 'rift_ray', 'aether_wisp', 'lunar_howler'].includes(k), `${k} air`);
  assert.ok(CREATURE_HARM.mycelid_knight.plate, 'the Asikavak is plated');
  assert.ok(CREATURE_HARM.b_warden.fixed, 'Kankal is never loosened');
  assert.equal(PROJ_HARM.arrow, 'edge'); assert.equal(PROJ_HARM.ember, 'fire'); assert.equal(PROJ_HARM.rustbolt, 'weight');
  assert.equal(PROJ_HARM.mothdust, 'edge'); assert.equal(PROJ_HARM.aetherbolt, 'weight'); assert.equal(PROJ_HARM.hex, 'fire');
  assert.equal(PROJ_HARM.rootspike, 'edge'); assert.equal(PROJ_HARM.sandball, 'weight'); assert.equal(PROJ_HARM.wardenorb, 'loose');
  assert.equal(PROJ_HARM.sporebomb, 'edge'); assert.equal(PROJ_HARM.lightning, 'edge'); assert.equal(PROJ_HARM.prismray, 'loose');
  assert.equal(PROJ_HARM.moonblade, 'edge'); assert.equal(PROJ_HARM.cairnstar, 'weight');
  for (const k of ['charge', 'slam', 'burrow']) assert.equal(ATTACK_HARM[k], 'weight', k);
});
