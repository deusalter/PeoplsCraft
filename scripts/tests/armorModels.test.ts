// Unit & integration tests for sculpted 3D voxel armor silhouettes (`src/render/armorModels.ts`)
// and `PlayerRender.model(...)` wiring (`src/render/playerView.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, TIERS } from '../../src/data/items';
import { MAX_PARTS, rigOf } from '../../src/data/mobs';
import { PLAYER_PARTS } from '../../src/data/playerModel';
import {
  armorArchetypeOf,
  armorPartsFor,
  gauntletColorsOf,
  type ArmorArchetype,
} from '../../src/render/armorModels';
import type { ItemModels } from '../../src/render/itemModel';
import { PlayerRender } from '../../src/render/playerView';

const U = 1.8 / 32;
const VALID_TAGS = new Set(['head', 'body', 'armA', 'armB', 'foreA', 'foreB', 'legA', 'legB']);

test('armorArchetypeOf classifies all hero, tiered, special, and fallback keys', () => {
  const cases: [string, ArmorArchetype][] = [
    ['skydancer_0', 'skydancer'],
    ['skydancer_1', 'skydancer'],
    ['skydancer_2', 'skydancer'],
    ['duelist_0', 'duelist'],
    ['duelist_helm', 'duelist'],
    ['stormcaller_1', 'stormcaller'],
    ['crucible_2', 'crucible'],
    ['iron_melee_0', 'melee'],
    ['eclipse_melee_1', 'melee'],
    ['lumenite_ranged_0', 'ranged'],
    ['prism_magic_1', 'magic'],
    ['noctrium_summon_2', 'summon'],
    ['hunter_harness', 'melee'],
    ['hide_0', 'hide'],
    ['hide_1', 'hide'],
    ['hide_2', 'hide'],
    ['', 'hide'],
    ['unknown_vest', 'hide'],
  ];
  for (const [key, expected] of cases) {
    assert.equal(armorArchetypeOf(key), expected, `archetype of ${key || '<empty>'}`);
  }
});

test('armorPartsFor returns empty array when bare and valid rigged Parts for every archetype', () => {
  assert.deepEqual(armorPartsFor(['', '', '']), []);
  assert.deepEqual(armorPartsFor([]), []);

  const fullSets: [string, [string, string, string]][] = [
    ['skydancer', ['skydancer_0', 'skydancer_1', 'skydancer_2']],
    ['duelist', ['duelist_0', 'duelist_1', 'duelist_2']],
    ['stormcaller', ['stormcaller_0', 'stormcaller_1', 'stormcaller_2']],
    ['crucible', ['crucible_0', 'crucible_1', 'crucible_2']],
    ['melee_low', ['iron_melee_0', 'iron_melee_1', 'iron_melee_2']],
    ['melee_high', ['eclipse_melee_0', 'eclipse_melee_1', 'eclipse_melee_2']],
    ['ranged', ['aether_ranged_0', 'aether_ranged_1', 'aether_ranged_2']],
    ['magic', ['prism_magic_0', 'prism_magic_1', 'prism_magic_2']],
    ['summon', ['noctrium_summon_0', 'noctrium_summon_1', 'noctrium_summon_2']],
    ['hide', ['hide_0', 'hide_1', 'hide_2']],
  ];

  for (const [label, set] of fullSets) {
    const parts = armorPartsFor(set);
    assert.ok(parts.length >= 12, `${label} should produce multi-part sculpted armor (got ${parts.length})`);

    // Validate every part's geometry, color, and joint tag
    for (const q of parts) {
      assert.ok(q.s.every((v) => Number.isFinite(v) && v > 0), `${label} positive finite size`);
      assert.ok(q.p.every((v) => Number.isFinite(v)), `${label} finite pivot`);
      if (q.o) assert.ok(q.o.every((v) => Number.isFinite(v)), `${label} finite offset`);
      assert.ok(q.c >= 0 && q.c <= 0xffffff, `${label} valid 24-bit color`);
      assert.ok(q.a && VALID_TAGS.has(q.a), `${label} valid animation tag: ${q.a}`);
    }

    // Validate rig resolution when mounted onto PLAYER_PARTS
    const combined = [...PLAYER_PARTS, ...parts];
    assert.ok(combined.length <= MAX_PARTS, `${label} combined parts ${combined.length} <= MAX_PARTS`);
    const rig = rigOf(combined);
    assert.ok(rig !== null, `${label} rig should resolve parent links`);
    for (let i = PLAYER_PARTS.length; i < combined.length; i++) {
      const part = combined[i];
      if (part.par) {
        assert.ok(rig[i] >= 0 && rig[i] < PLAYER_PARTS.length, `${label} part ${i} parent '${part.par}' must bind to PLAYER_PARTS`);
      } else {
        assert.equal(rig[i], -1, `${label} root-attached part ${i} has no parent`);
      }
    }
  }
});

test('hero armor sets feature signature 3D silhouettes and HDR emissive visors/cores/halos', () => {
  // 1. Skydancer: cheek-wings extending past |x| > 5.5U, glowing visor, gauntlets, shin wings
  const skyHelm = armorPartsFor(['skydancer_0', '', '']);
  assert.ok(skyHelm.some((q) => (q.e ?? 0) >= 1.2), 'skydancer helm has HDR glowing visor');
  assert.ok(skyHelm.some((q) => Math.abs(q.o?.[0] ?? 0) > 5.5 * U), 'skydancer helm has protruding cheek-wings');
  const skyChest = armorPartsFor(['', 'skydancer_1', '']);
  assert.ok(skyChest.some((q) => q.a === 'body' && (q.e ?? 0) >= 1.2), 'skydancer chest has glowing wind-core');
  assert.ok(skyChest.some((q) => q.a === 'foreA') && skyChest.some((q) => q.a === 'foreB'), 'skydancer chest has gauntlets');
  const skyLegs = armorPartsFor(['', '', 'skydancer_2']);
  assert.ok(skyLegs.some((q) => (q.a === 'legA' || q.a === 'legB') && Math.abs(q.o?.[0] ?? 0) > 2.2 * U), 'skydancer legs have shin wings');

  // 2. Duelist: tall curved horns rising above 11U, HDR visor >= 1.4, asymmetric pauldrons, glowing knees
  const dueHelm = armorPartsFor(['duelist_0', '', '']);
  assert.ok(dueHelm.some((q) => (q.e ?? 0) >= 1.4), 'duelist helm has blazing HDR visor');
  assert.ok(dueHelm.some((q) => (q.o?.[1] ?? 0) > 11 * U), 'duelist helm has tall sweeping horns');
  const dueChest = armorPartsFor(['', 'duelist_1', '']);
  const dueArmL = dueChest.filter((q) => q.a === 'armB').length;
  const dueArmR = dueChest.filter((q) => q.a === 'armA').length;
  assert.ok(dueArmL > dueArmR, `duelist pauldrons should be asymmetric (L=${dueArmL}, R=${dueArmR})`);
  assert.ok(dueChest.some((q) => q.a === 'body' && (q.e ?? 0) >= 1.35), 'duelist chest has glowing fracture core');
  const dueLegs = armorPartsFor(['', '', 'duelist_2']);
  assert.ok(dueLegs.some((q) => q.a === 'legA' && (q.e ?? 0) >= 1.3), 'duelist legs have glowing knee-guards');

  // 3. Stormcaller: lightning crown prongs, floating back storm-halo ring (e >= 1.4), ankle-spurs
  const stmHelm = armorPartsFor(['stormcaller_0', '', '']);
  assert.ok(stmHelm.some((q) => (q.e ?? 0) >= 1.35 && (q.o?.[1] ?? 0) > 10 * U), 'stormcaller helm has glowing lightning crown');
  const stmChest = armorPartsFor(['', 'stormcaller_1', '']);
  const haloParts = stmChest.filter((q) => q.a === 'body' && (q.o?.[2] ?? 0) < -3.5 * U && (q.e ?? 0) >= 1.1);
  assert.ok(haloParts.length >= 6, `stormcaller chest has floating back storm-halo ring (got ${haloParts.length} segments)`);
  assert.ok(haloParts.some((q) => (q.e ?? 0) >= 1.45), 'stormcaller storm-halo has HDR glow');
  const stmLegs = armorPartsFor(['', '', 'stormcaller_2']);
  assert.ok(stmLegs.some((q) => (q.a === 'legA' || q.a === 'legB') && (q.o?.[2] ?? 0) < -2 * U && (q.e ?? 0) >= 1.2), 'stormcaller legs have electric ankle-spurs');

  // 4. Crucible: blazing T-visor (e >= 1.5), sun-ray crest, molten furnace core (e >= 1.5), magma knees
  const cruHelm = armorPartsFor(['crucible_0', '', '']);
  assert.ok(cruHelm.filter((q) => (q.e ?? 0) >= 1.5).length >= 2, 'crucible helm has blazing horizontal + vertical T-visor');
  assert.ok(cruHelm.filter((q) => (q.o?.[1] ?? 0) > 9 * U).length >= 5, 'crucible helm has 5-ray sun crest');
  const cruChest = armorPartsFor(['', 'crucible_1', '']);
  assert.ok(cruChest.some((q) => q.a === 'body' && (q.e ?? 0) >= 1.5), 'crucible chest has molten furnace core');
  assert.ok(cruChest.filter((q) => q.a === 'armA').length >= 4, 'crucible chest has multi-part spiked pauldrons');
  const cruLegs = armorPartsFor(['', '', 'crucible_2']);
  assert.ok(cruLegs.some((q) => q.a === 'legA' && (q.e ?? 0) >= 1.4), 'crucible legs have glowing magma knee-plates');
});

test('tiered archetypes have distinct silhouettes, tier-scaled visors, and cover every registered armor item', () => {
  // Melee: high-tier >= 5 glows, low-tier iron does not
  const ironHelm = armorPartsFor(['iron_melee_0', '', '']);
  const umbriteHelm = armorPartsFor(['umbrite_melee_0', '', '']);
  assert.equal(ironHelm.filter((q) => (q.e ?? 0) > 0).length, 0, 'iron melee helm has non-glowing visor');
  assert.ok(umbriteHelm.some((q) => (q.e ?? 0) >= 1.0), 'high-tier melee helm (tier >= 5) has glowing visor');

  // Ranged: glowing monocle + asymmetric archer pauldron
  const rangedHelm = armorPartsFor(['iron_ranged_0', '', '']);
  assert.ok(rangedHelm.some((q) => (q.e ?? 0) >= 1.0), 'ranged hood has glowing rangefinder monocle');
  const rangedChest = armorPartsFor(['', 'iron_ranged_1', '']);
  assert.ok(
    rangedChest.filter((q) => q.a === 'armB').length > rangedChest.filter((q) => q.a === 'armA').length,
    'ranged chest has asymmetric archer pauldron',
  );

  // Magic: floating glowing brow crystal + glowing rune cuffs
  const magicHelm = armorPartsFor(['iron_magic_0', '', '']);
  assert.ok(magicHelm.some((q) => (q.e ?? 0) >= 1.2 && (q.o?.[2] ?? 0) > 4.6 * U), 'magic circlet has floating brow crystal');
  const magicChest = armorPartsFor(['', 'iron_magic_1', '']);
  assert.ok(magicChest.some((q) => q.a === 'foreA' && (q.e ?? 0) > 0), 'magic chest has glowing rune cuffs');

  // Summon: horned mask + glowing spirit eye + hanging waist talismans
  const summonHelm = armorPartsFor(['iron_summon_0', '', '']);
  assert.ok(summonHelm.some((q) => (q.e ?? 0) >= 1.2), 'summon mask has glowing spirit eye');
  const summonLegs = armorPartsFor(['', '', 'iron_summon_2']);
  assert.ok(summonLegs.filter((q) => q.a === 'body' && (q.o?.[1] ?? 0) < 0).length >= 3, 'summon legs have hanging waist talismans');

  // Hide: clean non-glowing leather
  const hideAll = armorPartsFor(['hide_0', 'hide_1', 'hide_2']);
  assert.equal(hideAll.filter((q) => (q.e ?? 0) > 0).length, 0, 'hide set has no glowing parts');

  // Every armor item in ITEMS builds cleanly without throwing
  let armorItemCount = 0;
  for (const def of ITEMS.values()) {
    if (!def.armor) continue;
    armorItemCount++;
    const slots: [string, string, string] = ['', '', ''];
    slots[def.armor.slot] = def.key;
    const parts = armorPartsFor(slots);
    assert.ok(parts.length >= 3, `registered item ${def.key} builds sculpted parts`);
    const ti = def.tier;
    const isHero = ['skydancer', 'duelist', 'stormcaller', 'crucible'].includes(armorArchetypeOf(def.key));
    if (!isHero && ti !== undefined && TIERS[ti]) {
      assert.ok(parts.some((q) => q.c === TIERS[ti].color), `${def.key} carries its tier color`);
    }
  }
  assert.ok(armorItemCount > 30, `verified all ${armorItemCount} registered armor items`);
});

test('gauntletColorsOf returns null when bare and valid palettes for all chest armor', () => {
  assert.equal(gauntletColorsOf(''), null);

  for (const heroChest of ['skydancer_1', 'duelist_1', 'stormcaller_1', 'crucible_1']) {
    const g = gauntletColorsOf(heroChest);
    assert.ok(g !== null, `${heroChest} returns gauntlet palette`);
    assert.ok(g.main >= 0 && g.main <= 0xffffff);
    assert.ok(g.trim >= 0 && g.trim <= 0xffffff);
    assert.ok(g.glow >= 0 && g.glow <= 0xffffff);
    assert.ok(g.em >= 1.1, `${heroChest} has HDR gauntlet glow (${g.em})`);
  }

  const hideG = gauntletColorsOf('hide_1');
  assert.ok(hideG !== null);
  assert.equal(hideG.main, 0xa8703c);
  assert.equal(hideG.em, 0);

  const harnessG = gauntletColorsOf('hunter_harness');
  assert.ok(harnessG !== null);
  assert.equal(harnessG.main, TIERS[4].color);

  const eclipseG = gauntletColorsOf('eclipse_melee_1');
  assert.ok(eclipseG !== null);
  assert.equal(eclipseG.main, TIERS[9].color);
  assert.ok(eclipseG.em > 0, 'high-tier melee gauntlet glows');

  const magicG = gauntletColorsOf('iron_magic_1');
  assert.ok(magicG !== null);
  assert.ok(magicG.em > 0, 'magic gauntlet glows');
});

test('PlayerRender.model uses sculpted armorPartsFor and caches models per loadout', () => {
  const dummyItems = {} as unknown as ItemModels;
  const renderer = new PlayerRender(dummyItems);

  const bare = renderer.model(['', '', '']);
  assert.equal(bare.length, PLAYER_PARTS.length);

  const crucible = renderer.model(['crucible_0', 'crucible_1', 'crucible_2']);
  const expectedArmor = armorPartsFor(['crucible_0', 'crucible_1', 'crucible_2']);
  assert.equal(crucible.length, PLAYER_PARTS.length + expectedArmor.length);
  assert.equal(renderer.model(['crucible_0', 'crucible_1', 'crucible_2']), crucible, 'model array is cached');

  const skydancerWithWings = renderer.model(['skydancer_0', 'skydancer_1', 'skydancer_2'], 'solar_cairn_wings', 'sovereign_light', 'prism_blink');
  assert.ok(skydancerWithWings.length > crucible.length - expectedArmor.length + armorPartsFor(['skydancer_0', 'skydancer_1', 'skydancer_2']).length);
  assert.ok(skydancerWithWings.length <= MAX_PARTS, 'full hero armor + wings + trinket + cape stays within MAX_PARTS');
});
