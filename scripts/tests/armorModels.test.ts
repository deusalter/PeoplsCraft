// Unit & integration tests for sculpted 3D voxel armor silhouettes (`src/render/armorModels.ts`)
// and `PlayerRender.model(...)` wiring (`src/render/playerView.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ITEMS, TIERS } from '../../src/data/items';
import { MAX_PARTS, rigOf } from '../../src/data/mobs';
import { PLAYER_PARTS } from '../../src/data/playerModel';
import { PF_FLY, PF_GLIDE, PF_GROUND, PF_SPRINT, type PlayerInfo } from '../../src/net/protocol';
import type { World } from '../../src/world/world';
import {
  armorArchetypeOf,
  armorPartsFor,
  gauntletColorsOf,
  type ArmorArchetype,
} from '../../src/render/armorModels';
import type { BoxBatch } from '../../src/render/batches';
import type { ItemModels } from '../../src/render/itemModel';
import { PlayerRender, PlayerView, SWING_T } from '../../src/render/playerView';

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

test('PlayerRender builds sculpted lofted anatomy and articulates pelvis, torso, elbows, and knees across poses', () => {
  const dummyItems = { isCube: () => false, get: () => new THREE.BufferGeometry() } as unknown as ItemModels;
  const dummyWorld = { getBlock: () => 0, getLight: () => 0xf0 } as unknown as World;
  const renderer = new PlayerRender(dummyItems);
  const fullInfo: PlayerInfo = {
    slot: 1,
    name: 'Hero',
    dim: 0,
    held: 'iron_sword',
    armor: ['skydancer_0', 'skydancer_1', 'skydancer_2'],
    level: 10,
    sk: '',
    bed: null,
    wings: 'solar_cairn_wings',
    trinket: 'sovereign_light',
    cape: 'prism_blink',
  };

  const renderPose = (patch: Partial<PlayerView>, time = 1.2): { rig: THREE.Group; boxCount: number } => {
    const v = Object.assign(new PlayerView(), {
      active: true,
      slot: 1,
      x: 0,
      y: 10,
      z: 0,
      px: 0,
      py: 10,
      pz: 0,
      flags: PF_GROUND,
      ...patch,
    });
    let boxCount = 0;
    const batch = {
      add(m: THREE.Matrix4) {
        boxCount++;
        for (const el of m.elements) assert.ok(Number.isFinite(el), 'finite matrix element');
      },
    } as unknown as BoxBatch;
    renderer.render(batch, [v], 1, time, () => fullInfo, dummyWorld, null, 1);
    const rig = renderer.group.children.find((c) => c.name === 'player_rig') as THREE.Group;
    assert.ok(rig, 'sculpted player_rig group created in PlayerRender.group');
    return { rig, boxCount };
  };

  const relAngle = (parent: THREE.Object3D, child: THREE.Object3D): number => {
    const qP = new THREE.Quaternion().setFromRotationMatrix(parent.matrix);
    const qC = new THREE.Quaternion().setFromRotationMatrix(child.matrix);
    return qP.angleTo(qC);
  };
  const bone = (rig: THREE.Group, name: string): THREE.Mesh => {
    const m = rig.children.find((c) => c.name === name) as THREE.Mesh;
    assert.ok(m, `missing articulated bone '${name}'`);
    return m;
  };

  // 1. Sculpted lofted geometry check + relaxed combat idle stance
  const idle = renderPose({});
  assert.ok(idle.boxCount > PLAYER_PARTS.length + 20, 'renders full armor + wings + trinket + cape alongside sculpted rig');
  for (const name of ['pelvis', 'torso', 'head', 'armA', 'foreA', 'armB', 'foreB', 'legA', 'kneeA', 'legB', 'kneeB']) {
    const mesh = bone(idle.rig, name);
    const pos = mesh.geometry.attributes.position;
    const col = mesh.geometry.attributes.color;
    assert.ok(pos && pos.count > 72, `${name} uses sculpted multi-ring lofted geometry (got ${pos?.count} verts)`);
    assert.ok(col && col.count === pos.count, `${name} has baked directional/rim vertex colors`);
  }
  const idleKneeA = relAngle(bone(idle.rig, 'legA'), bone(idle.rig, 'kneeA'));
  const idleKneeB = relAngle(bone(idle.rig, 'legB'), bone(idle.rig, 'kneeB'));
  const idleElbA = relAngle(bone(idle.rig, 'armA'), bone(idle.rig, 'foreA'));
  assert.ok(idleKneeA > 0.1 && idleKneeB > 0.1, `idle stance bends knees (${idleKneeA.toFixed(2)}, ${idleKneeB.toFixed(2)})`);
  assert.ok(idleElbA > 0.2, `idle stance bends weapon elbow (${idleElbA.toFixed(2)})`);
  assert.equal(renderer.heldCount.shown, 1, 'held weapon stays mounted in right fist');

  // 2. Running bends knees strongly on swing-through and leans torso forward
  const run = renderPose({ moving: 6, anim: 2.7, flags: PF_GROUND | PF_SPRINT });
  const runKneeA = relAngle(bone(run.rig, 'legA'), bone(run.rig, 'kneeA'));
  const runTorsoLean = relAngle(bone(run.rig, 'pelvis'), bone(run.rig, 'torso'));
  assert.ok(runKneeA > 0.7, `running flexes knee on swing-through (${runKneeA.toFixed(2)} rad)`);
  assert.ok(runTorsoLean > 0.15, `running leans torso forward (${runTorsoLean.toFixed(2)} rad)`);

  // 3. Gliding & flying arch forward with tucked knees
  const glide = renderPose({ flags: PF_GLIDE, moving: 9 });
  const glideKneeB = relAngle(bone(glide.rig, 'legB'), bone(glide.rig, 'kneeB'));
  assert.ok(glideKneeB > 0.75, `gliding tucks lead knee cleanly (${glideKneeB.toFixed(2)} rad)`);

  const fly = renderPose({ flags: PF_FLY, moving: 5 });
  const flyKneeB = relAngle(bone(fly.rig, 'legB'), bone(fly.rig, 'kneeB'));
  assert.ok(flyKneeB > 0.65, `flying/hovering tucks knee (${flyKneeB.toFixed(2)} rad)`);

  // 4. Attacking coils on windup, snaps torso & elbow through strike
  const wind = renderPose({ swing: SWING_T * 0.8 });
  const windElb = relAngle(bone(wind.rig, 'armA'), bone(wind.rig, 'foreA'));
  const windTorsoM = bone(wind.rig, 'torso').matrix.clone();
  const snap = renderPose({ swing: SWING_T * 0.45 });
  const snapTorsoM = bone(snap.rig, 'torso').matrix.clone();
  const qW = new THREE.Quaternion().setFromRotationMatrix(windTorsoM);
  const qS = new THREE.Quaternion().setFromRotationMatrix(snapTorsoM);
  assert.ok(windElb > 0.55, `attack windup cocks weapon elbow (${windElb.toFixed(2)} rad)`);
  assert.ok(qW.angleTo(qS) > 0.45, `attack snaps torso from windup into strike (${qW.angleTo(qS).toFixed(2)} rad)`);
});

test('sculpted hero and tiered armor silhouettes feature angled multi-layer detail, balanced HDR, and MAX_PARTS headroom', () => {
  const dummyItems = {} as unknown as ItemModels;
  const renderer = new PlayerRender(dummyItems);

  // 1. Skydancer: 6-tier angled Valkyrie cheek-wing plumes per side (12 total), V-chevron chest, winged ankle-spurs
  const skyHelm = armorPartsFor(['skydancer_0', '', '']);
  const skyPlumes = skyHelm.filter((q) => Math.abs(q.o?.[0] ?? 0) > 5.0 * U && q.r !== undefined);
  assert.ok(skyPlumes.length >= 12, `skydancer helm has 6 angled plume tiers per cheek-wing (got ${skyPlumes.length})`);
  const skyLegs = armorPartsFor(['', '', 'skydancer_2']);
  const skySpurs = skyLegs.filter((q) => (q.a === 'legA' || q.a === 'legB') && (q.o?.[1] ?? 0) < -7 * U && (q.o?.[2] ?? 0) < -1 * U && q.r !== undefined);
  assert.ok(skySpurs.length >= 6, `skydancer legs have multi-feather winged ankle-spurs (got ${skySpurs.length})`);

  // 2. Duelist: 4-segment curved demonic horns per side (8 rotated segments rising > 13U) + V-angled crimson visor
  const dueHelm = armorPartsFor(['duelist_0', '', '']);
  const dueHornSegs = dueHelm.filter((q) => Math.abs(q.o?.[0] ?? 0) >= 3.0 * U && (q.o?.[1] ?? 0) >= 7.0 * U && q.r !== undefined);
  assert.ok(dueHornSegs.length >= 8, `duelist helm has 4 curved horn segments per side (got ${dueHornSegs.length})`);
  assert.ok(dueHelm.some((q) => (q.o?.[1] ?? 0) > 13 * U), 'duelist horn tips sweep above 13U');
  const dueVisor = dueHelm.filter((q) => (q.e ?? 0) >= 1.4 && q.r !== undefined && Math.abs(q.r[2]) > 0.15);
  assert.equal(dueVisor.length, 2, 'duelist helm has twin V-angled crimson visor slits');

  // 3. Storm-Caller: 12+ dorsal halo segments & angled conductor pauldrons
  const stmChest = armorPartsFor(['', 'stormcaller_1', '']);
  const stmHalo = stmChest.filter((q) => q.a === 'body' && (q.o?.[2] ?? 0) < -4.0 * U && q.r !== undefined);
  assert.ok(stmHalo.length >= 12, `stormcaller chest has multi-segment dorsal storm-halo (got ${stmHalo.length})`);

  // 4. Solar Crucible: 7-ray sun-crown, forged furnace grate bars, and spiked articulated knee-guards
  const cruHelm = armorPartsFor(['crucible_0', '', '']);
  const cruRays = cruHelm.filter((q) => (q.o?.[1] ?? 0) > 9.5 * U && q.r !== undefined);
  assert.ok(cruRays.length >= 7, `crucible helm has 7 radial sun-crown spikes (got ${cruRays.length})`);
  const cruChest = armorPartsFor(['', 'crucible_1', '']);
  const cruGrate = cruChest.filter((q) => q.a === 'body' && (q.o?.[2] ?? 0) > 3.0 * U && (q.e ?? 0) === 0);
  assert.ok(cruGrate.length >= 4, `crucible furnace core has forged horizontal + vertical grate bars (got ${cruGrate.length})`);
  const cruLegs = armorPartsFor(['', '', 'crucible_2']);
  const cruKneeCops = cruLegs.filter((q) => (q.a === 'legA' || q.a === 'legB') && (q.o?.[1] ?? 0) <= -4.9 * U && (q.o?.[1] ?? 0) >= -5.8 * U);
  assert.ok(cruKneeCops.length >= 6, `crucible legs have multi-part articulated spiked magma knee-guards (got ${cruKneeCops.length})`);

  // 5. All 4 hero sets + wings + trinket + cape fit comfortably within MAX_PARTS & keep balanced HDR (<= 1.65)
  for (const hero of ['skydancer', 'duelist', 'stormcaller', 'crucible'] as const) {
    const loadout: [string, string, string] = [`${hero}_0`, `${hero}_1`, `${hero}_2`];
    const parts = armorPartsFor(loadout);
    assert.ok(parts.every((q) => (q.e ?? 0) <= 1.65), `${hero} keeps emissives balanced (<= 1.65)`);
    assert.ok(parts.filter((q) => q.r !== undefined).length >= 35, `${hero} uses rich angled sculpted silhouettes`);
    const combined = renderer.model(loadout, 'solar_cairn_wings', 'sovereign_light', 'prism_blink');
    assert.ok(combined.length <= MAX_PARTS, `${hero} full loadout + mobility gear (${combined.length}) <= MAX_PARTS (${MAX_PARTS})`);
  }

  // 6. Tiered archetypes feature angled bevels, layered shoulder lames, and articulated knee-cops
  for (const tierSet of [
    ['iron_melee_0', 'iron_melee_1', 'iron_melee_2'],
    ['aether_ranged_0', 'aether_ranged_1', 'aether_ranged_2'],
    ['prism_magic_0', 'prism_magic_1', 'prism_magic_2'],
    ['noctrium_summon_0', 'noctrium_summon_1', 'noctrium_summon_2'],
    ['hide_0', 'hide_1', 'hide_2'],
  ] as const) {
    const parts = armorPartsFor(tierSet);
    assert.ok(parts.filter((q) => q.r !== undefined).length >= 8, `${tierSet[0]} set uses angled sculpted parts`);
    const knees = parts.filter((q) => (q.a === 'legA' || q.a === 'legB') && (q.o?.[1] ?? 0) <= -4.9 * U && (q.o?.[1] ?? 0) >= -5.8 * U);
    assert.ok(knees.length >= 2, `${tierSet[2]} has articulated knee-cops`);
  }
});
