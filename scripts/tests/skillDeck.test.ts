// Interactive 36-Skill Scroll Deck, Elemental Synergy Browser, Direct Skill Equip,
// and Playstyle Loadout & Set-Bonus Summary tests.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ACTIVE_SKILLS } from '../../src/data/activeSkills';
import { B } from '../../src/data/blocks';
import { HEAVY_ARTS } from '../../src/data/heavyArts';
import { ELEMENTS, REACTIONS, reactionFor } from '../../src/data/synergy';
import type { S2C } from '../../src/net/protocol';
import { checkC2S } from '../../src/net/validate';
import { learnActiveSkill } from '../../src/sim/activeSkills';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import { Inventory } from '../../src/sim/inventory';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { PlayerStats } from '../../src/sim/stats';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import {
  HERO_SETS,
  armorSetName,
  echoRoleParts,
  loadoutModel,
} from '../../src/ui/models/loadout';
import {
  equipableSkillsOf,
  nextEquipSkill,
  skillDeckModel,
} from '../../src/ui/models/skillDeck';

const GROUND = 64;
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  getBlock(x: number, y: number, z: number): number {
    return this.cells.get(`${x},${y},${z}`) ?? (y >= 0 && y < GROUND ? B.stone : 0);
  }
  ready(): boolean { return true; }
  topY(): number { return GROUND - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean {
    this.cells.set(`${x},${y},${z}`, id);
    return true;
  }
  getEnt(x: number, y: number, z: number): BlockEnt | null {
    return this.ents.get(`${x},${y},${z}`) ?? null;
  }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt {
    const e = { x, y, z, kind, data };
    this.ents.set(`${x},${y},${z}`, e);
    return e;
  }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}

const worldRecord = (): WorldRecord => ({
  format: 2,
  id: 'deck-test',
  name: 'SkillDeckTest',
  seed: 101,
  seedText: '101',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 60,
    rnd: 13579,
    flags: [],
    quest: 0,
    events: { a: null, k: 0, g: 0, l: -10 },
    homes: [],
    worldSpawn: [0, 0],
    gates: [],
    summons: [],
    owed: {},
  },
});

function makeSim(): { sim: Sim; p: ReturnType<Sim['join']>; sent: S2C[]; fx: Fx[] } {
  const store = new Flat();
  const sent: S2C[] = [];
  const fx: Fx[] = [];
  const sink: Sink = {
    send(_slot, m) { sent.push(m); },
    broadcast(m) { sent.push(m); },
    emit(_scope: Scope, ev: Fx) { fx.push(ev); },
  };
  const sim = new Sim(
    worldRecord(),
    { cheats: true, maxPlayers: 4, solo: true, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => store,
      log: () => {},
      requestSave: () => {},
    },
  );
  const p = sim.join('deck-tester', 'DeckTester', null, true);
  p.loading = false;
  p.arriving = -1;
  p.body.teleport(0.5, GROUND, 0.5);
  p.stats.recompute(p.inv);
  return { sim, p, sent, fx };
}

test('skillDeckModel groups all 36 active skills across 4 elements (9 each) with valid synergy pairings', () => {
  const model = skillDeckModel([], null);
  assert.equal(ACTIVE_SKILLS.length, 36);
  assert.equal(model.total, 36);
  assert.equal(model.learnedCount, 0);
  assert.equal(model.undiscoveredCount, 36);
  assert.equal(model.equipped, null);
  assert.equal(model.groups.length, 4);

  const seenKeys = new Set<string>();
  for (let i = 0; i < ELEMENTS.length; i++) {
    const el = ELEMENTS[i];
    const group = model.groups[i];
    assert.equal(group.element, el);
    assert.equal(group.total, 9, `element ${el} must have 9 skills`);
    assert.equal(group.learnedCount, 0);
    assert.equal(group.undiscoveredCount, 9);
    assert.ok(group.name.length > 0);

    // Sorted by tier ascending within each element
    for (let j = 1; j < group.skills.length; j++) {
      assert.ok(group.skills[j].tier >= group.skills[j - 1].tier);
    }

    for (const sk of group.skills) {
      assert.ok(!seenKeys.has(sk.key), `duplicate skill key ${sk.key}`);
      seenKeys.add(sk.key);
      assert.equal(sk.element, el);
      assert.equal(sk.status, 'undiscovered');
      assert.ok(sk.name.length > 0 && !sk.name.endsWith('Scroll'));
      assert.ok(sk.scrollName.length > 0);
      assert.ok(sk.desc.length > 10 && !sk.desc.includes('ui.books:'), `missing desc for ${sk.key}`);
      assert.ok(sk.cd > 0);
      assert.ok(sk.cost > 0);
      assert.equal(sk.reactions.length, 3, `element ${el} must pair with 3 partner elements`);
      const partners = new Set(sk.reactions.map((r) => r.partner));
      assert.equal(partners.size, 3);
      assert.ok(!partners.has(el));
      for (const rx of sk.reactions) {
        const expected = reactionFor(el, rx.partner);
        assert.ok(expected);
        assert.equal(rx.key, expected.kind);
        assert.equal(rx.dmgMul, REACTIONS[expected.kind].dmgMul);
        assert.ok(rx.name.length > 0 && !rx.name.includes('ui.books:'));
        assert.ok(rx.desc.length > 10 && !rx.desc.includes('ui.books:'));
      }
    }
  }
  assert.equal(seenKeys.size, 36);
});

test('skillDeckModel tracks equipped, learned, scroll-in-pack, and undiscovered states cleanly', () => {
  const inv = new Inventory();
  inv.add({ k: 'scroll_frost_ring', n: 1 });
  inv.add({ k: 'scroll_ember_brand', n: 1 }); // already learned below -> must stay learned, not pack

  const model = skillDeckModel(
    ['ember_brand', 'root_snare', 'lunar_rift'],
    'root_snare',
    inv,
  );
  assert.equal(model.learnedCount, 3);
  assert.equal(model.undiscoveredCount, 33);
  assert.equal(model.equipped, 'root_snare');

  const byKey = new Map(model.all.map((s) => [s.key, s]));
  assert.equal(byKey.get('root_snare')?.status, 'equipped');
  assert.equal(byKey.get('ember_brand')?.status, 'learned');
  assert.equal(byKey.get('ember_brand')?.inPack, false);
  assert.equal(byKey.get('lunar_rift')?.status, 'learned');
  assert.equal(byKey.get('frost_ring')?.status, 'pack');
  assert.equal(byKey.get('frost_ring')?.inPack, true);
  assert.equal(byKey.get('solar_pillar')?.status, 'undiscovered');

  const emberGroup = model.groups.find((g) => g.element === 'ember')!;
  const stormGroup = model.groups.find((g) => g.element === 'storm')!;
  const riftGroup = model.groups.find((g) => g.element === 'rift')!;
  const frostGroup = model.groups.find((g) => g.element === 'frost')!;
  assert.equal(emberGroup.learnedCount, 1);
  assert.equal(emberGroup.undiscoveredCount, 8);
  assert.equal(stormGroup.learnedCount, 1);
  assert.equal(riftGroup.learnedCount, 1);
  assert.equal(frostGroup.learnedCount, 0);

  // Unlearned equipped key is ignored
  const badEquip = skillDeckModel(['ember_brand'], 'lunar_rift');
  assert.equal(badEquip.equipped, null);
  assert.equal(badEquip.all.find((s) => s.key === 'lunar_rift')?.equipped, false);
});

test('equipableSkillsOf and nextEquipSkill filter learned skills and cycle cleanly', () => {
  const empty = skillDeckModel([], null);
  assert.deepEqual(equipableSkillsOf(empty), []);
  assert.equal(nextEquipSkill(empty, 1), null);
  assert.equal(nextEquipSkill(empty, -1, 'ember'), null);

  const model = skillDeckModel(
    ['ember_brand', 'solar_aegis', 'gale_vault', 'lunar_rift'],
    'ember_brand',
  );
  const allEquip = equipableSkillsOf(model);
  assert.equal(allEquip.length, 4);
  assert.deepEqual(
    equipableSkillsOf(model, 'ember').map((s) => s.key),
    ['ember_brand', 'solar_aegis'],
  );
  assert.deepEqual(
    equipableSkillsOf(model, 'storm').map((s) => s.key),
    ['gale_vault'],
  );
  assert.deepEqual(equipableSkillsOf(model, 'frost'), []);

  // Forward and backward wrap across all learned skills
  assert.equal(nextEquipSkill(model, 1), 'solar_aegis');
  assert.equal(nextEquipSkill(model, -1), 'lunar_rift');

  // Within ember only
  assert.equal(nextEquipSkill(model, 1, 'ember'), 'solar_aegis');
  assert.equal(nextEquipSkill(model, -1, 'ember'), 'solar_aegis');

  // Within an element that does not hold the equipped skill picks first/last learned in that element
  assert.equal(nextEquipSkill(model, 1, 'rift'), 'lunar_rift');
  assert.equal(nextEquipSkill(model, -1, 'rift'), 'lunar_rift');
});

test('artCycle protocol validator and Sim direct skill equip by key sync progress immediately', () => {
  assert.deepEqual(checkC2S({ t: 'artCycle', dir: 1 }), { t: 'artCycle', dir: 1 });
  assert.deepEqual(checkC2S({ t: 'artCycle', dir: -1, key: 'lunar_rift' }), { t: 'artCycle', dir: -1, key: 'lunar_rift' });
  assert.equal(checkC2S({ t: 'artCycle', dir: 1, key: '' }), null);
  assert.equal(checkC2S({ t: 'artCycle', dir: 1, key: 'Bad-Key!' }), null);
  assert.equal(checkC2S({ t: 'artCycle', dir: 0, key: 'lunar_rift' }), null);

  const { sim, p, sent, fx } = makeSim();
  learnActiveSkill(sim, p, 'scroll_ember_brand');
  learnActiveSkill(sim, p, 'scroll_lunar_rift');
  learnActiveSkill(sim, p, 'scroll_frost_ring');
  sent.length = 0;
  fx.length = 0;

  sim.handle(p, { t: 'artCycle', dir: 1, key: 'frost_ring' });
  const prog = [...sent].reverse().find((m) => m.t === 'progress');
  assert.ok(prog && prog.t === 'progress');
  assert.equal(prog.equipped, 'frost_ring');
  assert.ok(prog.skills.includes('frost_ring'));
  assert.ok(fx.some((ev) => ev[0] === 'sks' && ev[1] === 'frost_ring' && ev[2] === 3));

  // Attempting to equip an unlearned skill leaves current skill unchanged
  sim.handle(p, { t: 'artCycle', dir: 1, key: 'abyssal_crown' });
  const prog2 = [...sent].reverse().find((m) => m.t === 'progress');
  assert.ok(prog2 && prog2.t === 'progress');
  assert.equal(prog2.equipped, 'frost_ring');
});

test('loadoutModel summarizes all 4 Hero Armor Sets, partial hero sets, wings, echoes, and weapon element/heavy art', () => {
  // Empty loadout
  const emptyInv = new Inventory();
  const emptyStats = new PlayerStats();
  emptyStats.recompute(emptyInv);
  const empty = loadoutModel(emptyInv, emptyStats);
  assert.equal(empty.set, null);
  assert.equal(empty.wing, null);
  assert.equal(empty.echo, null);
  assert.equal(empty.weapon, null);

  // Verify all 4 Hero Armor Sets (3/3 active)
  const heroCases: Array<[string, string]> = [
    ['skydancer', 'Skydancer'],
    ['stormcaller', 'Storm-Caller'],
    ['duelist', 'Eclipse Duelist'],
    ['crucible', 'Solar Crucible'],
  ];
  assert.equal(HERO_SETS.size, 4);
  for (const [key, expectedName] of heroCases) {
    assert.equal(armorSetName(key), expectedName);
    const inv = new Inventory();
    inv.armor[0] = { k: `${key}_0`, n: 1 };
    inv.armor[1] = { k: `${key}_1`, n: 1 };
    inv.armor[2] = { k: `${key}_2`, n: 1 };
    const st = new PlayerStats();
    st.recompute(inv);
    const lo = loadoutModel(inv, st);
    assert.ok(lo.set);
    assert.equal(lo.set.key, key);
    assert.equal(lo.set.name, expectedName);
    assert.equal(lo.set.hero, true);
    assert.equal(lo.set.active, true);
    assert.equal(lo.set.count, 3);
    assert.ok(lo.set.bonus.length > 4);
  }

  // Partial 2/3 Hero Armor Set
  const partInv = new Inventory();
  partInv.armor[0] = { k: 'duelist_0', n: 1 };
  partInv.armor[1] = { k: 'duelist_1', n: 1 };
  const partStats = new PlayerStats();
  partStats.recompute(partInv);
  const partLo = loadoutModel(partInv, partStats);
  assert.ok(partLo.set);
  assert.equal(partLo.set.key, 'duelist');
  assert.equal(partLo.set.active, false);
  assert.equal(partLo.set.count, 2);
  assert.equal(partLo.set.total, 3);

  // Full playstyle kit: Wings + Echo (acc beats hotbar) + Elemental Hero Weapon + Heavy Art
  const fullInv = new Inventory();
  fullInv.armor[0] = { k: 'crucible_0', n: 1 };
  fullInv.armor[1] = { k: 'crucible_1', n: 1 };
  fullInv.armor[2] = { k: 'crucible_2', n: 1 };
  fullInv.acc[0] = { k: 'solar_cairn_wings', n: 1 };
  fullInv.acc[1] = { k: 'storm_owl_echo', n: 1 };
  fullInv.slots[0] = { k: 'ashen_katana', n: 1 };
  fullInv.slots[1] = { k: 'cleft_moon_echo', n: 1 }; // hotbar echo is ignored while acc has one
  fullInv.sel = 0;

  const fullStats = new PlayerStats();
  fullStats.recompute(fullInv);
  const fullLo = loadoutModel(fullInv, fullStats);

  assert.equal(fullLo.set?.name, 'Solar Crucible');
  assert.ok(fullLo.wing);
  assert.equal(fullLo.wing.key, 'solar_cairn_wings');
  assert.equal(fullLo.wing.tier, 6);
  assert.equal(fullLo.wing.time, 5.5);
  assert.equal(fullLo.wing.hover, true);

  assert.ok(fullLo.echo);
  assert.equal(fullLo.echo.key, 'storm_owl_echo');
  assert.equal(fullLo.echo.tier, 3);
  assert.ok(echoRoleParts(fullLo.echo).length >= 2);

  assert.ok(fullLo.weapon);
  assert.equal(fullLo.weapon.key, 'ashen_katana');
  assert.equal(fullLo.weapon.element, 'ember');
  assert.equal(fullLo.weapon.art.kind, 'ember_draw');
  assert.equal(fullLo.weapon.art.dmgMul, HEAVY_ARTS.ember_draw.dmgMul);
  assert.ok(fullLo.weapon.art.name.length > 0 && !fullLo.weapon.art.name.includes('ui.core:'));

  // Removing acc echo falls back to hotbar echo
  fullInv.acc[1] = null;
  fullStats.recompute(fullInv);
  const fallbackLo = loadoutModel(fullInv, fullStats);
  assert.equal(fallbackLo.echo?.key, 'cleft_moon_echo');
  assert.equal(fallbackLo.echo?.tier, 5);
  assert.ok(echoRoleParts(fallbackLo.echo!).length >= 2);

  // Switching hotbar slot to non-weapon clears weapon summary
  fullInv.sel = 1;
  assert.equal(loadoutModel(fullInv, fullStats).weapon, null);
});
