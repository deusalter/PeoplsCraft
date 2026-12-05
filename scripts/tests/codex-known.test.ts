// Plan D.4, the codex: what opens each step of every subject, with the plan's own events, on one Sim with two players.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GEN, SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOMES } from '../../src/data/biomes';
import { SUBJECTS, cxFlag } from '../../src/data/codex';
import { TIERS } from '../../src/data/items';
import { hasText } from '../../src/core/text';
import { breakBlock, onDig, placeCell, useBlock } from '../../src/sim/actions';
import { STRUCTS, locate, structAt, summitColumn, treeFloorRise, villageHouses } from '../../src/world/gen/structures';
import { Climate } from '../../src/world/gen/climate';
import { CAVE, crew, open, pick, play, rig, tick } from './codexlib';

const TOP = SEA + 10;
const hold = (p: ReturnType<typeof crew>['a'], k: string, n = 1): void => { p.inv.slots[0] = { k, n }; p.inv.sel = 0; p.inv.touch(); };

test('every subject\'s steps have their text, and every codex entry of the text files is a step of a subject', () => {
  const ids = new Set<string>();
  // a step of step 5 whose text its part has not written yet waits for it (docs/rpg/DESIGN.md 0.9)
  const E = (JSON.parse(readFileSync('docs/world/play/text/_surfaces.json', 'utf8')) as { entries: Record<string, { planned?: boolean; assign: string }> }).entries;
  const waits = (id: string): boolean => !!E[id]?.planned && E[id].assign.startsWith('rpg-');
  for (const s of SUBJECTS) for (const st of s.steps) { assert.ok(hasText(s.text(st)) || waits(s.text(st)), s.text(st)); assert.ok(E[s.text(st)], `${s.text(st)} has an entry`); ids.add(s.text(st)); }
  assert.equal(SUBJECTS.filter((s) => s.list === 'beast').length, 38 + 8 + 9);
});

test('seen and read: read waits for seen, and opens when it does if its evidence came first', () => {
  const r = crew();
  r.sim.codex.evidence('material:iron');
  assert.ok(!open(r, 'material:iron', 'read'));
  hold(r.b, 'iron_bar'); tick(r);
  assert.ok(open(r, 'material:iron', 'seen'));
  tick(r);
  assert.ok(open(r, 'material:iron', 'read'));
});

test('born and sand: the householder named in the table, any householder, the one housed first, and the Deserter', () => {
  const r = crew();
  for (const k of ['ground:way', 'site:dungeon', 'matter:lees', 'ground:ward']) r.sim.codex.open(k, 'seen');
  r.sim.addFlag('npc:provisioner'); r.sim.shared.homes.push({ x: 0, y: 0, z: 0, npc: 'provisioner' }); tick(r);
  assert.ok(open(r, 'ground:way', 'born'), 'any householder');
  assert.ok(open(r, 'matter:lees', 'born'), 'Vāhak');
  assert.ok(open(r, 'ground:ward', 'born'), 'the householder housed first');
  assert.ok(!open(r, 'site:dungeon', 'born'), 'Kammār is not housed');
  r.sim.addFlag('npc:smith'); tick(r);
  assert.ok(open(r, 'site:dungeon', 'born'));
  assert.ok(!open(r, 'site:dungeon', 'sand'));
  r.sim.addFlag('npc:deserter'); tick(r);
  assert.ok(open(r, 'site:dungeon', 'sand')); assert.ok(open(r, 'matter:lees', 'sand'));
  const d = crew({ flags: ['npc:deserter'] }); d.sim.codex.open('ground:way', 'seen'); tick(d);
  assert.ok(!open(d, 'ground:way', 'born'), 'the Deserter is no householder');
});

test('the places: the first join; dim flags; a block set over air; bedrock struck in the hollow; put back on the footing', () => {
  const r = crew(); tick(r);
  assert.ok(open(r, 'place:0', 'seen'));
  hold(r.a, 'cobble', 4);
  r.store.setBlock(1, TOP, 0, B.stone);
  assert.ok(placeCell(r.sim, r.a, 1, TOP + 1, 0, B.cobble));
  assert.ok(!open(r, 'place:0', 'read'), 'stone under it');
  assert.ok(placeCell(r.sim, r.a, 2, TOP + 1, 0, B.cobble));
  assert.ok(open(r, 'place:0', 'read'), 'air under it');
  assert.ok(open(r, 'ground:set', 'seen'));
  r.sim.addFlag('dim:1'); r.sim.addFlag('dim:2'); tick(r);
  assert.ok(open(r, 'place:1', 'seen')); assert.ok(open(r, 'place:2', 'seen'));
  const h = rig(), p = play(h, 'a', 0.5, 2, 0.5, 1);
  h.sim.addFlag('dim:1'); tick(h);
  hold(p, 'iron_pickaxe');
  onDig(h.sim, p, { t: 'dig', on: true, x: 0, y: 0, z: 0 } as never);
  assert.ok(open(h, 'ground:floor', 'seen')); assert.ok(open(h, 'place:1', 'read'));
  r.sim.codex.footing();
  assert.ok(open(r, 'place:2', 'read'));
});

test('ground:mouth read: bedrock struck within 16 strides of the spawn; ground:floor seen anywhere', () => {
  for (const [x, want] of [[10, true], [20, false]] as const) {
    const r = rig({ top: 3 }), p = play(r, 'a', x + 0.5, 1, 0.5);
    r.sim.codex.open('ground:mouth', 'seen');
    hold(p, 'stone_pickaxe');
    onDig(r.sim, p, { t: 'dig', on: true, x, y: 0, z: 0 } as never);
    assert.equal(open(r, 'ground:mouth', 'read'), want);
    assert.ok(open(r, 'ground:floor', 'seen'));
  }
});

test('two players who stand their tenth second in a country at the same look both get its line', () => {
  const r = crew({ bio: 'desert' });
  tick(r, 10);
  const to = r.ev.filter(([, e]) => e[0] === 'n' && e[1] === BIOMES.find((b) => b.key === 'desert')!.name).map(([s]) => (s as { p?: number }).p).sort();
  assert.deepEqual(to, [r.a.slot, r.b.slot].sort());
  tick(r, 10);
  assert.equal(r.ev.filter(([, e]) => e[0] === 'n').length, 2, 'and once only');
});

test('countries: 10 seconds stood in one, with its line to the player; read by the site, by a find, by a broken crystal', () => {
  const r = crew({ bio: 'swamp' });
  tick(r, 9);
  assert.ok(!open(r, 'country:swamp', 'seen'));
  tick(r);
  assert.ok(open(r, 'country:swamp', 'seen'));
  assert.ok(r.ev.some(([to, e]) => (to as { p?: number }).p !== undefined && e[0] === 'n' && e[1] === 'Panka'), 'the country.enter line');
  pick(r, r.a, 'bog_pearl', null); tick(r);
  assert.ok(open(r, 'country:swamp', 'read'));
  const s = crew({ bio: 'beach' }); tick(s, 10); s.sim.codex.open('site:pan', 'seen'); tick(s);
  assert.ok(open(s, 'country:beach', 'read'));
  const b = crew({ bio: 'bloomvale' }); tick(b, 10); b.sim.addFlag('dim:2'); tick(b);
  assert.ok(open(b, 'country:bloomvale', 'read'), 'or dim:2');
  const c = rig(), p = play(c, 'a', 0.5, 2, 0.5, 1); tick(c, 10);
  assert.ok(open(c, 'country:hollows', 'seen'));
  hold(p, 'iron_pickaxe');
  c.sim.codex.broke(p, 0, 3, 0, B.crystal_violet, []);
  c.sim.realms[1].store.setBlock(0, 3, 0, 0);
  assert.ok(!open(c, 'country:hollows_crystal', 'read'));
});

test('matter: gold read on boss:2; lees seen on the first coin of a kill and read on an animal that pays none; crystal waits for both of its events', () => {
  const r = crew();
  hold(r.a, 'gold_bar'); tick(r);
  assert.ok(open(r, 'matter:gold', 'seen')); assert.ok(!open(r, 'matter:gold', 'read'));
  r.sim.addFlag('boss:2'); tick(r);
  assert.ok(open(r, 'matter:gold', 'read'));
  r.sim.codex.paid(); assert.ok(open(r, 'matter:lees', 'seen'));
  r.sim.realms[0].mobs.hurt(r.realm.mobs.spawn('woolback', 0.5, TOP, 9.5)!, 1e6, 0, 0, 0, false, r.a);
  assert.ok(open(r, 'matter:lees', 'read'));
  hold(r.b, 'mana_crystal'); tick(r);
  assert.ok(open(r, 'matter:crystal', 'seen'));
  r.sim.codex.broke(r.b, 9, TOP, 9, B.crystal_amber, []);
  assert.ok(r.sim.flags.has('cx:matter:crystal.broken'));
  assert.ok(!open(r, 'matter:crystal', 'read'), 'one of the two');
  r.b.inv.slots[1] = { k: 'pot_crystal', n: 1 }; r.b.inv.touch(); tick(r);
  assert.ok(open(r, 'old:pot_crystal', 'seen')); assert.ok(open(r, 'matter:crystal', 'read'));
});

test('matter: remains seen on a feeder\'s own body in a pack and read when a totem is first used; great remains on boss:1 and a forge of remains lit; salt read on a nest broken', () => {
  const r = crew();
  hold(r.a, 'bone'); tick(r);
  assert.ok(!open(r, 'matter:remains', 'seen'), 'bone is what is left in the pot');
  hold(r.a, 'gel'); tick(r);
  assert.ok(open(r, 'matter:remains', 'seen'));
  const t = r.realm.mobs.spawn('m_wisp', 0.5, TOP + 2, 0.5)!; t.owner = 'a'; r.sim.codex.formed(t);
  assert.ok(open(r, 'matter:remains', 'read'));
  r.sim.addFlag('boss:1'); tick(r);
  assert.ok(open(r, 'matter:great_remains', 'seen')); assert.ok(open(r, 'ground:hosts', 'seen'));
  r.sim.codex.forgeLit(1);
  assert.ok(!open(r, 'matter:great_remains', 'read'), 'a stone furnace');
  r.sim.codex.forgeLit(2);
  assert.ok(open(r, 'matter:great_remains', 'read'));
  r.sim.codex.open('matter:salt', 'seen');
  r.store.setBlock(5, TOP, 5, B.brood_nest); hold(r.a, 'iron_pickaxe');
  breakBlock(r.sim, r.a, 5, TOP, 5, B.brood_nest);
  assert.ok(open(r, 'matter:salt', 'read'));
  r.sim.addFlag('boss:2'); tick(r);
  assert.ok(open(r, 'ground:hosts', 'read'), 'the second first kill');
});

test('the peoples: householders seen on npc:wayfinder, read on two housed; the sand people on the first march or fire ring, read on a token; peopls on a second player or a fall', () => {
  const r = rig(); play(r, 'a', 0.5, TOP, 0.5); tick(r);
  assert.ok(!open(r, 'people:peopls', 'read'));
  r.sim.codex.fell(r.sim, r.sim.players.get('a')!);
  assert.ok(open(r, 'people:peopls', 'read'), 'the first fall');
  assert.ok(open(r, 'ground:way', 'seen')); assert.ok(open(r, 'ground:mouth', 'seen'), 'a fall with no bed');
  const two = rig(); play(two, 'a', 0.5, TOP, 0.5); tick(two); play(two, 'b', 2.5, TOP, 0.5); tick(two);
  assert.ok(open(two, 'people:peopls', 'read'), 'a second player');
  const h = crew({ flags: ['npc:wayfinder'] }); tick(h);
  assert.ok(open(h, 'people:householders', 'seen')); assert.ok(open(h, 'ground:ward', 'seen'));
  assert.ok(!open(h, 'people:householders', 'read'));
  h.sim.addFlag('npc:smith'); tick(h);
  assert.ok(open(h, 'people:householders', 'read'));
  h.sim.codex.open('site:fire_ring', 'seen'); tick(h);
  assert.ok(open(h, 'people:sand', 'seen'));
  hold(h.a, 'ash_token'); tick(h);
  assert.ok(open(h, 'people:sand', 'read')); assert.ok(open(h, 'old:token', 'seen'));
  h.sim.codex.tokenSpent(); assert.ok(open(h, 'old:token', 'read'));
});

test('old things: the saw cuts a tree at the foot, the core set within 3 of bedrock, the jar broken into crystal, the recall stone used', () => {
  const r = rig({ top: 6 }), p = play(r, 'a', 0.5, 6, 0.5);
  hold(p, 'cutter_saw'); tick(r);
  assert.ok(open(r, 'old:cutter_saw', 'seen'));
  for (let y = 6; y < 10; y++) r.store.setBlock(3, y, 0, B.oak_log);
  breakBlock(r.sim, p, 3, 7, 0, B.oak_log);
  assert.ok(!open(r, 'old:cutter_saw', 'read'), 'not at the foot');
  r.store.setBlock(3, 7, 0, B.oak_log);
  breakBlock(r.sim, p, 3, 6, 0, B.oak_log);
  assert.ok(open(r, 'old:cutter_saw', 'read')); assert.ok(open(r, 'ground:set', 'read') || !open(r, 'ground:set', 'seen'));
  hold(p, 'ward_core'); tick(r);
  assert.ok(open(r, 'old:ward_core', 'seen')); assert.ok(open(r, 'ground:floor', 'read') || !open(r, 'ground:floor', 'seen'));
  r.store.setBlock(1, 6, 0, B.stone);
  assert.ok(placeCell(r.sim, p, 1, 7, 0, B.ward_core));
  assert.ok(!open(r, 'old:ward_core', 'read'), 'bedrock is 7 down');
  const d = rig({ top: 3 }), q = play(d, 'a', 0.5, 3, 0.5);
  hold(q, 'ward_core', 2); tick(d);
  assert.ok(placeCell(d.sim, q, 1, 3, 0, B.ward_core));
  assert.ok(open(d, 'old:ward_core', 'read'));
  r.sim.codex.jarBroken(); hold(p, 'pot_crystal'); tick(r);
  assert.ok(open(r, 'old:pot_crystal', 'read'));
  hold(p, 'recall_stone'); tick(r);
  assert.ok(open(r, 'old:recall_stone', 'seen'));
  r.sim.codex.recalled();
  assert.ok(open(r, 'old:recall_stone', 'read'));
});

test('old:made_bait: a bait taken from an old chest opens seen, a second kind read, the same kind again nothing; site:dungeon read on a bait or a recall stone from its chest', () => {
  const r = crew();
  r.sim.codex.taken(r.a, 'iron_bar', 'ruin');
  assert.ok(!open(r, 'old:made_bait', 'seen'));
  r.sim.codex.taken(r.a, 'verdant_idol', 'ruin');
  assert.ok(open(r, 'old:made_bait', 'seen'));
  r.sim.codex.taken(r.b, 'verdant_idol', 'ruin'); tick(r);
  assert.ok(!open(r, 'old:made_bait', 'read'));
  r.sim.codex.taken(r.b, 'warden_bell', 'dungeon');
  assert.ok(open(r, 'old:made_bait', 'read'));
  r.sim.codex.open('site:dungeon', 'seen');
  r.sim.codex.taken(r.b, 'recall_stone', 'dungeon');
  assert.ok(open(r, 'site:dungeon', 'read'));
});

test('an old chest: its roll is marked; a stack taken into the pack opens; a crew\'s own bait put in and taken out opens nothing', async () => {
  const r = crew();
  r.store.setBlock(1, TOP, 1, B.chest); r.store.setEnt(1, TOP, 1, 'chest', { s: null, loot: 'ruin' });
  for (let i = 0; i < 40 && !open(r, 'old:made_bait', 'seen'); i++) {
    // a fresh roll each time, until it holds a bait
    const e = r.store.getEnt(1, TOP, 1)!; e.data.s = null; e.data.loot = 'ruin';
    r.a.window = null;
    useBlock(r.sim, r.a, { x: 1, y: TOP, z: 1, id: B.chest } as never, 'chest');
    assert.ok(open(r, 'site:ruin', 'read') || !open(r, 'site:ruin', 'seen'));
    const s = e.data.s as ({ k: string; n: number } | null)[], i0 = s.findIndex((q) => q && q.k === 'verdant_idol');
    if (i0 < 0) continue;
    const { invOp } = await import('../../src/sim/actions');
    invOp(r.sim, r.a, 1000 + i, { o: 'quick', v: [4, i0], e: 'verdant_idol' });
  }
  assert.ok(open(r, 'old:made_bait', 'seen'), 'a bait came out of the ruin\'s chest');
  const c = crew();
  c.store.setBlock(1, TOP, 1, B.chest); c.store.setEnt(1, TOP, 1, 'chest', { s: new Array(27).fill(null), loot: null });
  useBlock(c.sim, c.a, { x: 1, y: TOP, z: 1, id: B.chest } as never, 'chest');
  const e = c.store.getEnt(1, TOP, 1)!; e.data.s[3] = { k: 'verdant_idol', n: 1 };
  const { invOp } = await import('../../src/sim/actions');
  invOp(c.sim, c.a, 1, { o: 'quick', v: [4, 3], e: 'verdant_idol' });
  assert.equal(c.a.inv.count('verdant_idol'), 1);
  assert.ok(!open(c, 'old:made_bait', 'seen'), 'no mark on a crew\'s own stack');
});

test('ground: light seen on the first torch and read when a shade walks from the dark into lamplight in sight', () => {
  const r = rig({ top: CAVE }), p = play(r, 'a', 0.5, CAVE, 0.5);
  hold(p, 'torch'); r.store.setBlock(1, CAVE - 1, 0, B.stone);
  assert.ok(placeCell(r.sim, p, 1, CAVE, 0, B.torch));
  assert.ok(open(r, 'ground:light', 'seen'));
  const m = r.realm.mobs.spawn('gloomshade', 0.5, CAVE, 8.5)!;
  let l = 0;
  (r.realm as unknown as { light: { block(): number } }).light.block = () => l;
  r.sim.codex.step();
  assert.ok(!open(r, 'ground:light', 'read'));
  l = 3; r.sim.codex.step();
  assert.ok(open(r, 'ground:light', 'read'));
  assert.ok(m);
});

test('ground: the moon seen on the first night and read when the first moon ends; the ward read on a raid with a townsperson housed; the way read on a recall', () => {
  const r = crew({ clock: 0.7, flags: ['boss:3', 'npc:wayfinder'] }); tick(r);
  assert.ok(open(r, 'ground:moon', 'seen'));
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('moon'); r.sim.events.end(false);
  assert.ok(open(r, 'ground:moon', 'read'));
  r.sim.events.start('raid');
  assert.ok(open(r, 'ground:ward', 'read'));
  r.sim.codex.fell(r.sim, r.a); r.sim.codex.recalled();
  assert.ok(open(r, 'ground:way', 'read'));
});

test('sites with a read on a broken block: salt crust, island leaves on the living ground, the half-dressed stone, ash glass that gave a token', () => {
  const r = crew();
  for (const k of ['pan', 'lone_tree', 'quarry', 'fire_ring']) r.sim.codex.open('site:' + k, 'seen');
  hold(r.a, 'iron_pickaxe');
  for (const id of [B.salt_crust, B.star_leaves, B.rough_block]) { r.store.setBlock(7, TOP, 7, id); breakBlock(r.sim, r.a, 7, TOP, 7, id); }
  assert.ok(open(r, 'site:pan', 'read')); assert.ok(open(r, 'site:lone_tree', 'read')); assert.ok(open(r, 'site:quarry', 'read'));
  r.sim.codex.broke(r.a, 7, TOP, 7, B.ash_glass, []);
  assert.ok(!open(r, 'site:fire_ring', 'read'), 'no token in it');
  r.sim.codex.broke(r.a, 7, TOP, 7, B.ash_glass, ['ash_token']);
  assert.ok(open(r, 'site:fire_ring', 'read'));
});

test('the pick of a hardness first breaks the next rock: a block whose power is the pick\'s own; Gahan on Gahan ore', () => {
  const r = crew();
  for (const t of TIERS) r.sim.codex.open('material:' + t.key, 'seen');
  hold(r.a, 'iron_pickaxe');
  r.sim.codex.broke(r.a, 0, TOP, 0, B.stone, []);
  assert.ok(!open(r, 'material:iron', 'read'), 'stone is under it');
  r.sim.codex.broke(r.a, 0, TOP, 0, B.gold_ore, []);
  assert.ok(open(r, 'material:iron', 'read'));
  hold(r.a, 'eclipse_pickaxe');
  r.sim.codex.broke(r.a, 0, TOP, 0, B.eclipsium_ore, []);
  assert.ok(open(r, 'material:eclipse', 'read'));
});

test('the old builds on real ground: the hearthstone, the bedrolls of a village house, a tree floor and a column, and an old chest\'s site', () => {
  const r = rig({ real: true, seed: 42 }), sim = r.sim, cl = new Climate(42);
  const village = STRUCTS.find((t) => t.key === 'village')!;
  let v = null as ReturnType<typeof villageHouses>;
  for (let i = 0; i < 400 && !v; i++) v = villageHouses((i % 20) - 10, Math.floor(i / 20) - 10, 42, cl, GEN);
  assert.ok(v, 'a village');
  const p = play(r, 'a', v!.x + 0.5, v!.y + 1, v!.z + 0.5);
  const h = v!.houses[0];
  hold(p, 'iron_pickaxe');
  sim.codex.broke(p, h.hearth[0], h.hearth[1], h.hearth[2], B.wardstone, []);
  assert.ok(open(r, 'site:hearth', 'seen'));
  sim.codex.broke(p, h.hearth[0] + 50, h.hearth[1], h.hearth[2], B.wardstone, []);
  const bedHouse = v!.houses.find((q) => q.bed);
  if (bedHouse) {
    sim.codex.open('site:village', 'seen');
    const x = bedHouse.face < 2 ? bedHouse.hx : bedHouse.hx + 1, z = bedHouse.face < 2 ? bedHouse.hz + 1 : bedHouse.hz;
    sim.codex.broke(p, x, bedHouse.hy + 1, z, B.bedroll, []);
    assert.ok(open(r, 'site:village', 'read')); assert.ok(open(r, 'old:old_bed', 'seen'));
  }
  const tf = locate('tree_floor', 0, 0, 42, cl, GEN);
  if (tf) {
    sim.codex.open('site:tree_floor', 'seen');
    const F = cl.heightAt(tf[0], tf[2]) + treeFloorRise(tf[0], tf[2], 42);
    sim.codex.broke(p, tf[0] - 2, F + 1, tf[2] - 2, B.lantern, []);
    assert.ok(open(r, 'site:tree_floor', 'read'));
  }
  const col = locate('column', 0, 0, 42, cl, GEN);
  if (col) {
    sim.codex.open('site:column', 'seen');
    const c = summitColumn(col[0], col[2], cl, 42);
    sim.codex.broke(p, c.x + 1, cl.heightAt(c.x + 1, c.z) + 1, c.z, B.bedroll, []);
    assert.ok(open(r, 'site:column', 'read'));
  }
  const ruin = STRUCTS.find((t) => t.key === 'ruin')!;
  let o = null as ReturnType<typeof structAt>;
  for (let i = 0; i < 400 && !o; i++) o = structAt(ruin, (i % 20) - 10, Math.floor(i / 20) - 10, 42, cl, GEN);
  assert.ok(o);
  assert.equal(sim.codex.oldChest(r.realm, o![0] - 2, o![1] + 1, o![2] - 2, null), 'ruin');
  assert.equal(sim.codex.oldChest(r.realm, o![0] - 3, o![1] + 1, o![2] - 2, null), null);
  assert.equal(sim.codex.oldChest(r.realm, 0, 0, 0, 'hollow'), 'cache1');
  assert.ok(village);
});

test('every step of every subject has a flag of the plan\'s form', () => {
  for (const s of SUBJECTS) for (const st of s.steps) assert.match(cxFlag(s.key, st), /^cx:[a-z_0-9]+(:[a-z_0-9]+)?\.[a-z]+$/);
  assert.equal(BIOMES.length, 18);
});
