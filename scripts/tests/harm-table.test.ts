// The tables of kinds of harm and matter (docs/rpg/DESIGN.md 2.2, 2.12): every creature and projectile has its row, every
// attack primitive maps, and no multiplier leaves the band the design gives.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ATTACK_HARM, CREATURE_HARM, GREAT_REMAINS, HARM_KINDS, MATTERS, MULT, PROJ_HARM, SET, TOOL_TAKES, weaponHarm } from '../../src/data/harm';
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
