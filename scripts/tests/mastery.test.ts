// Weapon Tempering & Star-Forged Mastery (+1 to +5 Awakened) unit tests:
// tier catalog, material validity, deterministic bonuses, style-matched capstones,
// atomic temper operations, stat descriptions, and inventory/wire serialization compatibility.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../../src/core/noise';
import { ITEMS, type Item, type Style, itemName } from '../../src/data/items';
import {
  AWAKENED_CAPSTONES,
  MAX_TEMPER_LEVEL,
  TEMPER_TIERS,
  capstoneForStyle,
  temperTierOf,
} from '../../src/data/mastery';
import { slotWire, wireSlot } from '../../src/net/protocol';
import { Inventory } from '../../src/sim/inventory';
import { type OpState, applyOp } from '../../src/sim/invops';
import {
  canTemper,
  checkTemper,
  describeMasteryStats,
  getTemperLevel,
  isTemperableWeapon,
  masteryBonusesOf,
  nextTemperTierOf,
  temperItem,
} from '../../src/sim/mastery';
import { PlayerStats } from '../../src/sim/stats';

function stockTierMaterials(inv: Inventory, level: 1 | 2 | 3 | 4 | 5): void {
  const tier = temperTierOf(level)!;
  for (const [k, count] of tier.costs) {
    assert.equal(inv.add({ k, n: count }), 0, `inventory had room for ${k} x${count}`);
  }
}

test('mastery catalog defines 5 escalating tiers with real ITEMS keys and 4 style capstones', () => {
  assert.equal(MAX_TEMPER_LEVEL, 5);
  assert.equal(TEMPER_TIERS.length, 5);

  const expectedNames = ['Honed', 'Tempered', 'Resonant', 'Ascended', 'Star-Forged'];
  const expectedLabels = ['+1 Honed', '+2 Tempered', '+3 Resonant', '+4 Ascended', '+5 Star-Forged'];

  let prevDmg = 0;
  let prevRes = 0;
  let prevCrit = 0;

  TEMPER_TIERS.forEach((tier, idx) => {
    const level = idx + 1;
    assert.equal(tier.level, level);
    assert.equal(tier.name, expectedNames[idx]);
    assert.equal(tier.label, expectedLabels[idx]);
    assert.equal(temperTierOf(level), tier);

    // Strictly escalating deterministic bonuses
    assert.ok(tier.damageMul > prevDmg, `tier +${level} damageMul must increase`);
    assert.ok(tier.resonanceGainMul > prevRes, `tier +${level} resonanceGainMul must increase`);
    assert.ok(tier.critBonus > prevCrit, `tier +${level} critBonus must increase`);
    prevDmg = tier.damageMul;
    prevRes = tier.resonanceGainMul;
    prevCrit = tier.critBonus;

    // Only +5 Star-Forged unlocks the Awakened Capstone Perk
    assert.equal(tier.unlocksCapstone, level === 5);

    // Every material key must exist in ITEMS with count >= 1
    assert.ok(tier.costs.length >= 2, `tier +${level} must have material costs`);
    for (const [key, count] of tier.costs) {
      const def = ITEMS.get(key);
      assert.ok(def, `tempering cost item missing from ITEMS: ${key}`);
      assert.ok(!def.weapon, `tempering material should not be a weapon: ${key}`);
      assert.ok(Number.isInteger(count) && count >= 1, `invalid count for ${key}: ${count}`);
    }
  });

  // Exact target endpoints specified by design
  assert.equal(TEMPER_TIERS[0].damageMul, 0.08);
  assert.equal(TEMPER_TIERS[4].damageMul, 0.48);
  assert.equal(TEMPER_TIERS[0].resonanceGainMul, 0.06);
  assert.equal(TEMPER_TIERS[4].resonanceGainMul, 0.35);
  assert.equal(TEMPER_TIERS[0].critBonus, 0.02);
  assert.equal(TEMPER_TIERS[4].critBonus, 0.12);

  // Invalid levels resolve to null
  for (const bad of [-1, 0, 6, 1.5, NaN, Infinity]) {
    assert.equal(temperTierOf(bad), null);
  }

  // Four distinct Awakened Capstone Perks matched to weapon styles
  assert.equal(capstoneForStyle('melee').name, 'Sunder Edge');
  assert.equal(capstoneForStyle('melee').key, 'sunder_edge');
  assert.equal(capstoneForStyle('magic').name, 'Astral Echo');
  assert.equal(capstoneForStyle('magic').key, 'astral_echo');
  assert.equal(capstoneForStyle('ranged').name, 'Pierce Cascade');
  assert.equal(capstoneForStyle('ranged').key, 'pierce_cascade');
  assert.equal(capstoneForStyle('summon').name, 'Twin Spirit');
  assert.equal(capstoneForStyle('summon').key, 'twin_spirit');
  assert.equal(Object.keys(AWAKENED_CAPSTONES).length, 4);
});

test('getTemperLevel and isTemperableWeapon classify and clamp stacks safely', () => {
  assert.equal(getTemperLevel(null), 0);
  assert.equal(getTemperLevel(undefined), 0);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1 }), 0);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1, t: 0 }), 0);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1, t: 3 }), 3);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1, t: 5 }), 5);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1, t: -4 }), 0);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1, t: 99 }), 5);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1, t: 2.9 }), 2);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1, t: Number.NaN }), 0);
  assert.equal(getTemperLevel({ k: 'iron_sword', n: 1, t: Number.POSITIVE_INFINITY }), 0);

  // Valid combat weapons across all 4 styles (including apex / 'old' weapons)
  for (const k of ['iron_sword', 'iron_bow', 'iron_staff', 'iron_totem', 'ashen_katana', 'cairn_edge', 'eclipse_cleaver', 'astral_codex', 'seraph_prismbow', 'cairn_totem']) {
    assert.equal(isTemperableWeapon({ k, n: 1 }), true, `expected weapon ${k} to be temperable`);
  }

  // Non-weapons and mining/chopping tools are rejected
  for (const k of ['iron_pickaxe', 'iron_axe', 'iron_shovel', 'cutter_saw', 'iron_melee_0', 'leaf_glider', 'iron_bar', 'salve', 'cobble', 'nonexistent_item']) {
    assert.equal(isTemperableWeapon({ k, n: 1 }), false, `expected ${k} not to be temperable`);
  }
  assert.equal(isTemperableWeapon(null), false);
  assert.equal(isTemperableWeapon(undefined), false);
});

test('temperItem progresses +0 -> +5 Star-Forged, consumes exact materials, and preserves modifier metadata', () => {
  const inv = new Inventory();
  inv.slots[0] = { k: 'eclipse_cleaver', n: 1, m: 'blessed' };
  // Add surplus iron_bar to confirm only exact cost is consumed
  inv.add({ k: 'iron_bar', n: 3 });

  assert.equal(getTemperLevel(inv.slots[0]), 0);
  assert.equal(nextTemperTierOf(inv.slots[0])?.level, 1);
  assert.equal(canTemper(inv, inv.slots[0]), false);

  for (let lv = 1; lv <= 5; lv++) {
    const level = lv as 1 | 2 | 3 | 4 | 5;
    stockTierMaterials(inv, level);
    assert.equal(canTemper(inv, inv.slots[0]), true, `should be able to temper to +${level}`);

    const revBefore = inv.rev;
    const res = temperItem(inv, 0);
    assert.equal(res.ok, true, `tempering to +${level} should succeed`);
    assert.equal(res.level, level);
    assert.equal(res.tier?.level, level);
    assert.equal(getTemperLevel(inv.slots[0]), level);
    assert.equal(inv.slots[0]?.m, 'blessed', 'random modifier must be preserved across tempering');
    assert.ok(inv.rev > revBefore, 'inventory revision must advance on temper');

    const expectedTier = temperTierOf(level)!;
    assert.equal(res.bonuses.damageMul, expectedTier.damageMul);
    assert.equal(res.bonuses.resonanceGainMul, expectedTier.resonanceGainMul);
    assert.equal(res.bonuses.critBonus, expectedTier.critBonus);
    assert.equal(res.bonuses.style, 'melee');
    if (level < 5) {
      assert.equal(res.bonuses.capstone, null);
    } else {
      assert.equal(res.bonuses.capstone?.key, 'sunder_edge');
      assert.equal(res.bonuses.capstone?.name, 'Sunder Edge');
    }
  }

  // Exact surplus remains; all other tier materials fully consumed
  assert.equal(inv.count('iron_bar'), 3);
  assert.equal(inv.count('mana_crystal'), 0);
  assert.equal(inv.count('cinder_bar'), 0);
  assert.equal(inv.count('umbrite_bar'), 0);
  assert.equal(inv.count('aether_bar'), 0);
  assert.equal(inv.count('eclipse_bar'), 0);
  assert.equal(inv.count('star_shard'), 0);
  assert.equal(inv.count('seam_essence'), 0);
  assert.equal(inv.count('moon_sliver'), 0);

  // Attempting to temper past +5 fails cleanly without mutating
  assert.equal(nextTemperTierOf(inv.slots[0]), null);
  assert.equal(canTemper(inv, inv.slots[0]), false);
  const revAtMax = inv.rev;
  const over = temperItem(inv, 0);
  assert.equal(over.ok, false);
  assert.equal(over.reason, 'max_level');
  assert.equal(over.level, 5);
  assert.equal(inv.rev, revAtMax);
  assert.equal(getTemperLevel(inv.slots[0]), 5);
});

test('temperItem fails atomically on missing materials, invalid slots, and non-weapons', () => {
  const inv = new Inventory();
  inv.slots[0] = { k: 'iron_staff', n: 1 };
  inv.slots[1] = { k: 'iron_pickaxe', n: 1 };
  inv.slots[2] = { k: 'iron_melee_0', n: 1 };
  // Provide iron_bar (enough) but short 1 mana_crystal for +1
  inv.add({ k: 'iron_bar', n: 4 });
  inv.add({ k: 'mana_crystal', n: 1 });

  const check = checkTemper(inv, inv.slots[0]);
  assert.equal(check.ok, false);
  assert.equal(check.reason, 'insufficient_materials');
  assert.deepEqual(check.missing, [{ itemKey: 'mana_crystal', need: 2, have: 1 }]);

  const revBefore = inv.rev;
  const failMat = temperItem(inv, 0);
  assert.equal(failMat.ok, false);
  assert.equal(failMat.reason, 'insufficient_materials');
  assert.deepEqual(failMat.missing, [{ itemKey: 'mana_crystal', need: 2, have: 1 }]);
  // Zero materials consumed on failure!
  assert.equal(inv.count('iron_bar'), 4);
  assert.equal(inv.count('mana_crystal'), 1);
  assert.equal(getTemperLevel(inv.slots[0]), 0);
  assert.equal(inv.rev, revBefore);

  // Materials split across multiple slots still satisfy tempering
  inv.slots[10] = { k: 'mana_crystal', n: 1 };
  assert.equal(canTemper(inv, inv.slots[0]), true);
  assert.equal(temperItem(inv, 0).ok, true);
  assert.equal(getTemperLevel(inv.slots[0]), 1);
  assert.equal(inv.count('iron_bar'), 0);
  assert.equal(inv.count('mana_crystal'), 0);

  // Stock materials and test non-weapon / empty / out-of-bounds slots
  stockTierMaterials(inv, 1);
  const rev2 = inv.rev;

  const toolRes = temperItem(inv, 1);
  assert.equal(toolRes.ok, false);
  assert.equal(toolRes.reason, 'not_weapon');

  const armorRes = temperItem(inv, 2);
  assert.equal(armorRes.ok, false);
  assert.equal(armorRes.reason, 'not_weapon');

  const emptyRes = temperItem(inv, 5);
  assert.equal(emptyRes.ok, false);
  assert.equal(emptyRes.reason, 'empty_slot');

  for (const badIdx of [-1, 36, 99, 1.5, Number.NaN]) {
    const badRes = temperItem(inv, badIdx);
    assert.equal(badRes.ok, false);
    assert.equal(badRes.reason, 'invalid_slot');
  }

  // None of those failures touched inventory materials or revision
  assert.equal(inv.count('iron_bar'), 4);
  assert.equal(inv.count('mana_crystal'), 2);
  assert.equal(inv.rev, rev2);
});

test('masteryBonusesOf matches +5 Awakened Capstone Perks across all 4 weapon styles and ignores forged non-weapons', () => {
  const cases: [itemKey: string, style: Style, capKey: string, capName: string][] = [
    ['iron_sword', 'melee', 'sunder_edge', 'Sunder Edge'],
    ['astral_codex', 'magic', 'astral_echo', 'Astral Echo'],
    ['seraph_prismbow', 'ranged', 'pierce_cascade', 'Pierce Cascade'],
    ['cairn_totem', 'summon', 'twin_spirit', 'Twin Spirit'],
  ];

  for (const [k, style, capKey, capName] of cases) {
    // At +0..+4, capstone is locked
    for (let lv = 0; lv <= 4; lv++) {
      const stack: Item = lv === 0 ? { k, n: 1 } : { k, n: 1, t: lv };
      const b = masteryBonusesOf(stack);
      assert.equal(b.level, lv);
      assert.equal(b.style, style);
      assert.equal(b.capstone, null);
    }
    // At +5 Star-Forged, capstone unlocks for exact weapon style
    const maxB = masteryBonusesOf({ k, n: 1, t: 5 });
    assert.equal(maxB.level, 5);
    assert.equal(maxB.tierKey, 'star_forged');
    assert.equal(maxB.tierName, 'Star-Forged');
    assert.equal(maxB.damageMul, 0.48);
    assert.equal(maxB.resonanceGainMul, 0.35);
    assert.equal(maxB.critBonus, 0.12);
    assert.equal(maxB.style, style);
    assert.equal(maxB.capstone?.key, capKey);
    assert.equal(maxB.capstone?.name, capName);
  }

  // Forged temper level on a non-weapon or tool grants zero mastery bonuses
  for (const forged of [{ k: 'iron_bar', n: 5, t: 5 }, { k: 'iron_pickaxe', n: 1, t: 5 }, null, undefined]) {
    const b = masteryBonusesOf(forged);
    assert.equal(b.level, 0);
    assert.equal(b.damageMul, 0);
    assert.equal(b.resonanceGainMul, 0);
    assert.equal(b.critBonus, 0);
    assert.equal(b.capstone, null);
  }
});

test('describeMasteryStats formats untempered, +1..+5 tiers, and style-matched capstones', () => {
  assert.equal(describeMasteryStats(0), 'Untempered (+0)');
  assert.equal(describeMasteryStats(-2), 'Untempered (+0)');
  assert.equal(describeMasteryStats(Number.NaN), 'Untempered (+0)');

  assert.equal(describeMasteryStats(1), '+1 Honed: +8% Damage, +6% Resonance Gain, +2% Crit');
  assert.equal(describeMasteryStats(2), '+2 Tempered: +16% Damage, +12% Resonance Gain, +4% Crit');
  assert.equal(describeMasteryStats(3), '+3 Resonant: +25% Damage, +19% Resonance Gain, +6% Crit');
  assert.equal(describeMasteryStats(4), '+4 Ascended: +36% Damage, +27% Resonance Gain, +9% Crit');
  assert.equal(describeMasteryStats(5), '+5 Star-Forged: +48% Damage, +35% Resonance Gain, +12% Crit | Awakened Capstone');
  assert.equal(describeMasteryStats(9), describeMasteryStats(5));

  assert.ok(describeMasteryStats(5, 'melee').includes('Capstone: Sunder Edge'));
  assert.ok(describeMasteryStats(5, 'magic').includes('Capstone: Astral Echo'));
  assert.ok(describeMasteryStats(5, 'ranged').includes('Capstone: Pierce Cascade'));
  assert.ok(describeMasteryStats(5, 'summon').includes('Capstone: Twin Spirit'));
});

test('temper metadata round-trips cleanly through Inventory serialize/load, wire codecs, itemName, and invops', () => {
  const inv = new Inventory();
  inv.slots[0] = { k: 'cairn_edge', n: 1, m: 'keen', t: 5 };
  inv.slots[1] = { k: 'iron_bow', n: 1, t: 3 };
  inv.slots[2] = { k: 'iron_sword', n: 1 };

  assert.equal(itemName(inv.slots[0]), 'Keen Cairn Sword +5');
  assert.equal(itemName(inv.slots[1]), 'Iron Bow +3');
  assert.equal(itemName(inv.slots[2]), 'Iron Sword');

  // JSON Inventory.serialize() -> Inventory.load()
  const raw = JSON.parse(JSON.stringify(inv.serialize()));
  const loaded = new Inventory();
  loaded.load(raw);
  assert.equal(getTemperLevel(loaded.slots[0]), 5);
  assert.equal(loaded.slots[0]?.m, 'keen');
  assert.equal(masteryBonusesOf(loaded.slots[0]).capstone?.key, 'sunder_edge');
  assert.equal(getTemperLevel(loaded.slots[1]), 3);
  assert.equal(loaded.slots[1]?.m, undefined);
  assert.equal(getTemperLevel(loaded.slots[2]), 0);
  assert.equal(loaded.slots[2]?.t, undefined);

  // Wire protocol slotWire -> wireSlot round-trip
  assert.deepEqual(slotWire(inv.slots[0]), ['cairn_edge', 1, 'keen', 5]);
  assert.deepEqual(wireSlot(slotWire(inv.slots[0])), { k: 'cairn_edge', n: 1, m: 'keen', t: 5 });

  assert.deepEqual(slotWire(inv.slots[1]), ['iron_bow', 1, '', 3]);
  assert.deepEqual(wireSlot(slotWire(inv.slots[1])), { k: 'iron_bow', n: 1, t: 3 });

  // Untempered stacks stay wire-identical to legacy format
  assert.deepEqual(slotWire(inv.slots[2]), ['iron_sword', 1]);
  assert.deepEqual(slotWire({ k: 'iron_sword', n: 1, m: 'keen' }), ['iron_sword', 1, 'keen']);

  // InvOps (click, place, quick-move, sort, dropSlot) preserve temper level and modifier
  const state: OpState = { inv: loaded, stats: new PlayerStats(), box: null, window: null };
  state.stats.recompute(loaded);
  const dropped: Item[] = [];
  const ctx = {
    seq: 1,
    rnd: mulberry32(101),
    flags: new Set<string>(),
    creative: false,
    drop: (it: Item) => { dropped.push(it); },
    flag: () => {},
  };

  // Move tempered sword from hotbar slot 0 -> pack via quick-move
  assert.equal(applyOp(state, { o: 'quick', v: [0, 0], e: 'cairn_edge' }, ctx).ok, true);
  assert.equal(loaded.slots[0], null);
  assert.equal(loaded.slots[9]?.k, 'cairn_edge');
  assert.equal(loaded.slots[9]?.m, 'keen');
  assert.equal(getTemperLevel(loaded.slots[9]), 5);

  // Sort pack preserves temper metadata
  assert.equal(applyOp(state, { o: 'sort', w: 0 }, ctx).ok, true);
  const found = loaded.slots.slice(9).find((s) => s?.k === 'cairn_edge');
  assert.ok(found);
  assert.equal(found.m, 'keen');
  assert.equal(getTemperLevel(found), 5);

  // Drop from slot preserves temper metadata
  const idx = loaded.slots.indexOf(found);
  assert.equal(applyOp(state, { o: 'dropSlot', v: [0, idx], all: true, e: 'cairn_edge' }, ctx).ok, true);
  assert.equal(dropped.length, 1);
  assert.equal(dropped[0].m, 'keen');
  assert.equal(getTemperLevel(dropped[0]), 5);
});
