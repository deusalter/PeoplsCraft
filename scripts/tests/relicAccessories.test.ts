// Unit tests for the 8 build-defining endgame relic accessories:
// item definitions & unique icons, 5 grid-valid (<= 9 cell) crafting recipes,
// dungeon/vault/rift/hollow loot table reachability, and PlayerStats.recompute() stacking.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { ITEMS, type StatKey, item, matches } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { RECIPES } from '../../src/data/recipes';
import { sourceOf } from '../../src/data/sources';
import { Inventory, fillGrid, matchRecipe, needs, recipeFits, takeCraft } from '../../src/sim/inventory';
import { accepts } from '../../src/sim/rules';
import { PlayerStats } from '../../src/sim/stats';

interface RelicSpec {
  key: string;
  name: string;
  rarity: number;
  requiredStats: StatKey[];
  craftable: boolean;
}

const RELICS: readonly RelicSpec[] = [
  { key: 'blood_chalice', name: 'Crimson Chalice', rarity: 4, requiredStats: ['melee', 'crit', 'hp'], craftable: true },
  { key: 'storm_capacitor', name: 'Storm Capacitor', rarity: 4, requiredStats: ['atkSpeed', 'speed', 'crit'], craftable: true },
  { key: 'frost_lens', name: 'Glacial Prism Lens', rarity: 4, requiredStats: ['magic', 'crit', 'manaRegen'], craftable: true },
  { key: 'rift_compass', name: 'Astral Way-Compass', rarity: 5, requiredStats: ['summon', 'speed', 'mana'], craftable: false },
  { key: 'sun_sigil', name: 'Solar Crucible Sigil', rarity: 5, requiredStats: ['def', 'hp', 'dmg'], craftable: false },
  { key: 'nightlord_signet', name: 'Nightlord Signet', rarity: 6, requiredStats: ['dmg', 'crit', 'mana', 'def'], craftable: false },
  { key: 'wind_band', name: 'Zephyr Stride Band', rarity: 3, requiredStats: ['speed', 'ranged', 'crit'], craftable: true },
  { key: 'seam_heart', name: 'Heart of the Seam', rarity: 5, requiredStats: ['hp', 'def', 'dmg', 'manaRegen'], craftable: true },
];

const ENDGAME_LOOT_TABLES = new Set([
  'dungeon',
  'hollow',
  'rift',
  'sea_inner',
  'sand',
  'air_inner',
  'dungeon_catacomb',
  'dungeon_reliquary',
  'dungeon_sanctum',
  'dungeon_citadel',
]);

test('all 8 endgame relic accessories exist with distinct stats, rarities, unique icons, and crew-note descriptions', () => {
  const iconTemplates = new Set<string>();
  const iconSpecs = new Set<string>();

  for (const spec of RELICS) {
    const def = item(spec.key);
    assert.equal(def.name, spec.name, `${spec.key}: unexpected name`);
    assert.equal(def.rarity, spec.rarity, `${spec.key}: unexpected rarity`);
    assert.equal(def.acc, true, `${spec.key}: must be an equippable accessory`);
    assert.equal(def.stack, 1, `${spec.key}: accessories must not stack`);
    assert.ok(def.icon, `${spec.key}: must define an icon`);

    iconTemplates.add(def.icon.t);
    iconSpecs.add(`${def.icon.t}:${def.icon.a}:${def.icon.b ?? ''}:${def.icon.c ?? ''}`);

    assert.ok(def.stats, `${spec.key}: must define stats`);
    for (const sk of spec.requiredStats) {
      const val = def.stats[sk];
      assert.ok(typeof val === 'number' && Number.isFinite(val) && val > 0, `${spec.key}: expected positive stat ${sk}`);
    }

    assert.ok(def.desc && def.desc.length > 0 && def.desc.length <= 120, `${spec.key}: desc must be 1..120 chars`);
    assert.equal(def.desc, tx('item.desc:' + spec.key), `${spec.key}: desc must come from item.desc surface`);
    const emptyAcc = [null, null, null, null, null];
    assert.equal(accepts('acc', 0, { k: spec.key, n: 1 }, emptyAcc, 0), true, `${spec.key}: must be accepted in accessory slot`);
    assert.equal(accepts('armor', 0, { k: spec.key, n: 1 }, emptyAcc, 0), false, `${spec.key}: must be rejected in armor slot`);
  }

  assert.equal(iconTemplates.size, RELICS.length, 'each of the 8 relic accessories must use a distinct icon template');
  assert.equal(iconSpecs.size, RELICS.length, 'each of the 8 relic accessories must have a unique icon spec');
});

test('5 relic crafting recipes exist with valid inputs and fit within a 9-cell 3x3 crafting grid', () => {
  const craftableRelics = RELICS.filter((r) => r.craftable);
  const uncraftableRelics = RELICS.filter((r) => !r.craftable);
  assert.equal(craftableRelics.length, 5, 'expected exactly 5 craftable relic accessories');

  for (const spec of uncraftableRelics) {
    assert.equal(RECIPES.some((r) => r.out === spec.key), false, `${spec.key}: expected chase drop without recipe`);
  }

  for (const spec of craftableRelics) {
    const matchesOut = RECIPES.filter((r) => r.out === spec.key);
    assert.equal(matchesOut.length, 1, `${spec.key}: expected exactly one crafting recipe`);
    const r = matchesOut[0];
    assert.equal(r.n, 1, `${spec.key}: recipe output quantity must be 1`);
    assert.ok(['workbench', 'anvil', 'runeloom', 'tinker'].includes(r.station), `${spec.key}: invalid station ${r.station}`);

    const reqs = needs(r);
    assert.ok(reqs.length > 0, `${spec.key}: recipe must list ingredients`);
    let totalCells = 0;
    for (const [want, count] of reqs) {
      assert.ok(Number.isInteger(count) && count > 0, `${spec.key}: invalid ingredient count for ${want}`);
      totalCells += count;
      if (want.startsWith('#')) {
        assert.ok([...ITEMS.keys()].some((k) => matches(want, k)), `${spec.key}: tag ${want} matches no item`);
      } else {
        assert.ok(ITEMS.has(want), `${spec.key}: ingredient ${want} is not a real item`);
      }
    }
    assert.ok(totalCells <= 9, `${spec.key}: recipe uses ${totalCells} grid cells, exceeding max 9`);
    assert.equal(recipeFits(r, r.station, 3), true, `${spec.key}: recipe must fit in a 3x3 station grid`);

    // End-to-end 3x3 crafting grid execution
    const inv = new Inventory();
    for (const [want, count] of reqs) {
      const k = want.startsWith('#') ? [...ITEMS.keys()].find((id) => matches(want, id))! : want;
      assert.equal(inv.add({ k, n: count }), 0, `${spec.key}: failed to load ${k} x${count} into inventory`);
    }
    assert.equal(fillGrid(inv, r, inv.craft, 3), true, `${spec.key}: fillGrid must succeed on 3x3 grid`);
    const matched = matchRecipe(inv.craft, 3, r.station);
    assert.equal(matched, r, `${spec.key}: matchRecipe must match its own laid-out grid`);
    const crafted = takeCraft(r, inv.craft, () => 0.99);
    assert.equal(crafted.k, spec.key, `${spec.key}: takeCraft must return crafted relic`);
    assert.equal(crafted.n, 1);
    assert.equal(inv.craft.every((s) => s === null), true, `${spec.key}: crafting grid must empty after craft`);
  }
});

test('all 8 relic accessories are reachable from dungeon, vault, rift, or hollow loot tables', () => {
  for (const spec of RELICS) {
    const tables: string[] = [];
    for (const [tableKey, table] of Object.entries(LOOT)) {
      const hit = table.entries.find(([k]) => k === spec.key);
      if (hit) {
        assert.ok(hit[1] > 0, `${spec.key} in ${tableKey}: weight must be > 0`);
        assert.equal(hit[2], 1, `${spec.key} in ${tableKey}: min quantity must be 1`);
        assert.equal(hit[3], 1, `${spec.key} in ${tableKey}: max quantity must be 1`);
        tables.push(tableKey);
      }
    }
    assert.ok(tables.length >= 2, `${spec.key}: expected relic in at least 2 loot tables (found ${tables.join(', ')})`);
    assert.ok(
      tables.some((t) => ENDGAME_LOOT_TABLES.has(t)),
      `${spec.key}: must be reachable in dungeon/vault/rift/hollow loot tables (found ${tables.join(', ')})`,
    );
    assert.ok(sourceOf(spec.key).length > 0, `${spec.key}: sourceOf() must report how to obtain it`);
  }
});

test('PlayerStats.recompute() applies each relic accurately, stacks 5 distinct relics, and deduplicates identical relics', () => {
  const baseInv = new Inventory();
  const baseStats = new PlayerStats();
  baseStats.recompute(baseInv);

  // 1. Individual stat verification for each of the 8 relics
  for (const spec of RELICS) {
    const inv = new Inventory();
    const st = new PlayerStats();
    inv.acc[0] = { k: spec.key, n: 1 };
    st.recompute(inv);

    const expected = item(spec.key).stats!;
    for (const [statKey, delta] of Object.entries(expected) as [StatKey, number][]) {
      const gotDelta = st.d[statKey] - baseStats.d[statKey];
      assert.ok(
        Math.abs(gotDelta - delta) < 1e-9,
        `${spec.key}: stat ${statKey} delta expected ${delta}, got ${gotDelta}`,
      );
    }
    assert.equal(st.maxHp, Math.round(100 + (expected.hp ?? 0)), `${spec.key}: maxHp mismatch`);
    assert.equal(st.maxMana, Math.round(40 + (expected.mana ?? 0)), `${spec.key}: maxMana mismatch`);
  }

  // 2. Full 5-slot accessory stacking test (endgame loadout)
  const loadout = ['blood_chalice', 'storm_capacitor', 'frost_lens', 'sun_sigil', 'nightlord_signet'] as const;
  const inv5 = new Inventory();
  const st5 = new PlayerStats();
  loadout.forEach((k, i) => { inv5.acc[i] = { k, n: 1 }; });
  st5.recompute(inv5);

  const sum: Partial<Record<StatKey, number>> = {};
  for (const k of loadout) {
    for (const [sk, v] of Object.entries(item(k).stats!) as [StatKey, number][]) {
      sum[sk] = (sum[sk] ?? 0) + v;
    }
  }
  for (const [sk, expectedDelta] of Object.entries(sum) as [StatKey, number][]) {
    const gotDelta = st5.d[sk] - baseStats.d[sk];
    assert.ok(
      Math.abs(gotDelta - expectedDelta) < 1e-9,
      `5-relic stack: stat ${sk} delta expected ${expectedDelta}, got ${gotDelta}`,
    );
  }
  assert.equal(st5.maxHp, Math.round(100 + (sum.hp ?? 0)), '5-relic stack: maxHp must sum all hp bonuses');
  assert.equal(st5.maxMana, Math.round(40 + (sum.mana ?? 0)), '5-relic stack: maxMana must sum all mana bonuses');
  assert.ok(
    Math.abs(st5.dmgMult('melee') - (1 + (sum.melee ?? 0) + (sum.dmg ?? 0))) < 1e-9,
    '5-relic stack: melee dmgMult must combine melee + dmg bonuses',
  );
  assert.ok(
    Math.abs(st5.dmgMult('magic') - (1 + (sum.magic ?? 0) + (sum.dmg ?? 0))) < 1e-9,
    '5-relic stack: magic dmgMult must combine magic + dmg bonuses',
  );

  // 3. Second loadout covering the remaining 3 relics (rift_compass, wind_band, seam_heart)
  const loadout2 = ['rift_compass', 'wind_band', 'seam_heart'] as const;
  const inv3 = new Inventory();
  const st3 = new PlayerStats();
  loadout2.forEach((k, i) => { inv3.acc[i] = { k, n: 1 }; });
  st3.recompute(inv3);
  assert.ok(Math.abs(st3.dmgMult('summon') - (1 + 0.18 + 0.12)) < 1e-9, 'summon dmgMult must stack rift_compass + seam_heart');
  assert.ok(Math.abs(st3.dmgMult('ranged') - (1 + 0.12 + 0.12)) < 1e-9, 'ranged dmgMult must stack wind_band + seam_heart');
  assert.equal(st3.maxHp, 150, 'seam_heart must raise maxHp to 150');
  assert.equal(st3.maxMana, 85, 'rift_compass must raise maxMana to 85');

  // 4. Duplicate relic deduplication: equipping two Nightlord Signets only counts once
  const invDup = new Inventory();
  const stDup = new PlayerStats();
  invDup.acc[0] = { k: 'nightlord_signet', n: 1 };
  invDup.acc[1] = { k: 'nightlord_signet', n: 1 };
  stDup.recompute(invDup);
  const single = item('nightlord_signet').stats!;
  assert.ok(Math.abs(stDup.d.dmg - single.dmg!) < 1e-9, 'duplicate nightlord_signet must not double-stack dmg');
  assert.equal(stDup.d.def, single.def, 'duplicate nightlord_signet must not double-stack def');
});
